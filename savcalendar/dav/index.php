<?php
/**
 * SavCalendar — CalDAV (RFC 4791 on WebDAV, RFC 4918), the minimum phones and mail programs need to keep the calendars
 * in sync both ways: iOS and macOS Calendar, DAVx⁵ on Android, Thunderbird. As SavContacts does for the contacts
 * (savcontacts/dav/index.php).
 *
 *   dav/                                       the root: who is signed in (current-user-principal)
 *   dav/principals/<id>/                       the account: where its calendars are (calendar-home-set)
 *   dav/calendars/<id>/                        its calendars: the ones of its own and the ones shared with it (read-only
 *                                              when shared to see; subscriptions and what comes from the other apps of
 *                                              SavOffice stay out: the private link of the feed shows them)
 *   dav/calendars/<id>/<cid>/                  a calendar: PROPFIND (getctag), PROPPATCH (name and colour), REPORT
 *                                              (calendar-multiget, calendar-query)
 *   dav/calendars/<id>/<cid>/<name>            one event as an iCalendar object: GET, PUT (If-Match / If-None-Match), DELETE
 *
 * Signing in: HTTP Basic, the email of the account and a password for the device made in the settings of SavCalendar
 * (cal_app_passwords: accounts made with SavAccount have no password of their own, and a phone should never hold it).
 * No session cookie, no CSRF: nothing here is reachable without those credentials.
 *
 * An event of CalDAV is one UID: the series and its changed occurrences (rows of cal_events with the same uid). Its name
 * is its UID + ".ics", or the name a client gave it when it made it (dav_name). Its ETag is a hash of its rows, its
 * calendar's CTag a hash of all of them: nothing else has to change when the app writes. What a client sends that the
 * calendar does not keep (attachments…) is not kept; its alarms are (alarms), so its reminders come back. Its attendees
 * are the guests of the event (cal_guests): the server sends the invitations, updates and cancellations by email
 * (lib/people.php), as when they are added in the app; an event organized by somebody else (an invitation received
 * and put in this calendar) only keeps its times: its attendees are never written to.
 * No sync-collection: the clients compare the CTag and the ETags.
 */

declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/include/maintenance-gate.php'; // SavOffice in maintenance: its page, before anything else

require __DIR__ . '/../lib/bootstrap.php';
require dirname(__DIR__, 2) . '/savschedules/lib/sched.php';
require __DIR__ . '/../lib/ics.php';
require __DIR__ . '/../lib/cal.php';
require_once dirname(__DIR__, 2) . '/savdrive/lib/space.php';

const NS_D = 'DAV:';
const NS_C = 'urn:ietf:params:xml:ns:caldav';
const NS_CS = 'http://calendarserver.org/ns/';
const NS_IC = 'http://apple.com/ns/ical/';
const MAX_OBJECT_BYTES = 1048576;
const DAV_HEADER = '1, 3, calendar-access';
const DAV_ALLOW = 'OPTIONS, GET, HEAD, PUT, DELETE, PROPFIND, PROPPATCH, REPORT';

header('X-Robots-Tag: noindex');
header('X-Content-Type-Options: nosniff');
set_exception_handler(function (Throwable $e) {
    if (db_in_transaction()) db()->rollBack();
    error_log('SavCalendar DAV: ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
    plain(500, $e->getMessage() === 'not_installed' ? 'Not installed' : 'Server error');
});

function plain(int $code, string $text = '', array $headers = []): void
{
    http_response_code($code);
    foreach ($headers as $k => $v) header("$k: $v");
    if ($text !== '') { header('Content-Type: text/plain; charset=utf-8'); echo $text; }
    exit;
}

function x(string $s): string
{
    return htmlspecialchars($s, ENT_XML1 | ENT_QUOTES, 'UTF-8');
}

// ---------------------------------------------------------------- where we are

$base = rtrim(str_replace('\\', '/', dirname((string)($_SERVER['SCRIPT_NAME'] ?? '/savcalendar/dav/index.php'))), '/') . '/';
$path = (string)parse_url((string)($_SERVER['REQUEST_URI'] ?? '/'), PHP_URL_PATH);
$rel = strpos($path, $base) === 0 ? substr($path, strlen($base)) : (rtrim($path, '/') . '/' === $base ? '' : ltrim($path, '/'));
$method = strtoupper((string)($_SERVER['REQUEST_METHOD'] ?? 'GET'));

if ($method === 'OPTIONS') plain(200, '', ['DAV' => DAV_HEADER, 'Allow' => DAV_ALLOW, 'Content-Length' => '0']);
if (!credentials()) plain(503, 'Not installed');
share_tick(); // calendars shared on a schedule: whose start has come appear, whose end has come go (lib/people.php)
ensure_schema();

// ---------------------------------------------------------------- signing in: the email and a password of a device

function dav_user(): array
{
    $user = $_SERVER['PHP_AUTH_USER'] ?? null;
    $pass = $_SERVER['PHP_AUTH_PW'] ?? null;
    if ($user === null) {
        // FastCGI / CGI: the header comes through the rewrite of dav/.htaccess
        $h = (string)($_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '');
        if (stripos($h, 'basic ') === 0) { $d = base64_decode(substr($h, 6), true); if ($d !== false && strpos($d, ':') !== false) [$user, $pass] = explode(':', $d, 2); }
    }
    // the test of the settings asks without the challenge, so that the browser shows no sign-in window of its own
    $ask = fn() => plain(401, 'Sign in with the email of your account and a password for this device, made in the settings of SavCalendar.', empty($_SERVER['HTTP_X_SAVCALENDAR_TEST']) ? ['WWW-Authenticate' => 'Basic realm="SavCalendar", charset="UTF-8"'] : []);
    if ($user === null || $pass === null || $user === '' || $pass === '') $ask();
    if (too_many_attempts('cal_dav_login', 30, 15)) plain(429, 'Too many attempts', ['Retry-After' => '900']);
    $u = q('SELECT * FROM ' . t('users') . ' WHERE email = ?', [mb_strtolower(trim((string)$user))])->fetch();
    $ok = false;
    $pw = strtolower(preg_replace('/\s+/', '', (string)$pass) ?? '');
    if ($u) {
        foreach (q('SELECT id, hash FROM ' . t('cal_app_passwords') . ' WHERE user_id = ?', [$u['id']])->fetchAll() as $p) {
            if (password_verify($pw, $p['hash'])) {
                $ok = true;
                q('UPDATE ' . t('cal_app_passwords') . ' SET last_used_at = ? WHERE id = ? AND (last_used_at IS NULL OR last_used_at < ?)', [now_utc(), $p['id'], gmdate('Y-m-d H:i:s', time() - 300)]);
                break;
            }
        }
    } else password_verify($pw, '$2y$12$GY4ONTARfNk7dPOEkul8SOodmL07a3kCRwOLFR8i/3pP8.Y5z9rMq'); // about the same time for an unknown address
    if (!$ok) { record_attempt('cal_dav_login'); $ask(); }
    if ($u['status'] !== 'active' || empty($u['email_verified_at'])) plain(403, 'This account cannot sync.');
    $u['id'] = (int)$u['id'];
    return $u;
}

$u = dav_user();
$uid = $u['id'];
cal_actor($uid); // the events keep who made them and who changed them last (as in the app)
profile($u);

$P = [
    'root' => $base,
    'principal' => $base . 'principals/' . $uid . '/',
    'home' => $base . 'calendars/' . $uid . '/',
];
$parts = array_values(array_filter(explode('/', $rel), 'strlen'));
// which resource: root | principals | principal | home | cal | object
$kind = null;
$cal = null;
$objName = null;
if (!$parts) $kind = 'root';
elseif ($parts[0] === 'principals') $kind = count($parts) === 1 ? 'principals' : ((string)$uid === ($parts[1] ?? '') && count($parts) === 2 ? 'principal' : null);
elseif ($parts[0] === 'calendars') {
    if (count($parts) >= 2 && $parts[1] !== (string)$uid) plain(403, 'Not your calendar');
    if (count($parts) === 1) $kind = 'principals'; // a client that walks up gets pointed to the principal
    elseif (count($parts) === 2) $kind = 'home';
    elseif (count($parts) <= 4) {
        $cal = own_calendar($uid, $parts[2]);
        if (!$cal) plain(404, 'No such calendar');
        $kind = count($parts) === 3 ? 'cal' : 'object';
        if ($kind === 'object') $objName = rawurldecode($parts[3]);
    }
}
if ($kind === null) plain(404, 'Not found');

// ---------------------------------------------------------------- calendars and events

/**
 * A calendar of one's own (not a subscription) or shared with the account, by its code: 'access' says what the account
 * may do (owner, edit, view). A shared one shows the colour its person chose, and whose it is.
 */
function own_calendar(int $uid, string $cid): ?array
{
    $c = calendar_access(['id' => $uid], $cid);
    return $c && $c['kind'] === 'local' ? dav_cal($c) : null;
}
function own_calendars(int $uid): array
{
    $own = q('SELECT * FROM ' . t('cal_calendars') . " WHERE user_id = ? AND kind = 'local' ORDER BY position, id", [$uid])->fetchAll();
    return array_merge(array_map(fn($c) => $c + ['access' => 'owner'], $own), array_map(fn($c) => dav_cal($c + ['access' => $c['share_role']]), shared_with($uid)));
}
function dav_cal(array $c): array
{
    if (!isset($c['share_role'])) return $c;
    $c['color'] = $c['share_color'] ?: $c['color'];
    $c['name'] .= ' (' . ($c['owner_name'] ?: $c['owner_email']) . ')';
    $c['position'] = 1000 + (int)$c['position'];
    return $c;
}
function can_write(array $c): bool
{
    return ($c['access'] ?? 'owner') !== 'view' && !cal_suspension('calendar', (int)$c['id']);
}
/** «Add only»: an event that exists can be changed or deleted only by who made it. */
function may_touch(array $c, ?array $o): bool
{
    if (!$o || ($c['access'] ?? 'owner') !== 'add') return true;
    foreach ($o['rows'] as $r) if ((int)($r['created_by'] ?? 0) !== (int)$GLOBALS['uid']) return false;
    return true;
}
function cal_href(array $c): string
{
    return $GLOBALS['P']['home'] . $c['cid'] . '/';
}

// what tells a change of a row: its code, when it changed and a checksum of what it says
const ROW_SUM = "CRC32(CONCAT_WS('|', title, descr, place, url, all_day, starts_at, ends_at, tz, rrule, exdates, status, busy, color, alarms, recur_id, dav_name, uid))";
const ROW_COLS = 'id, eid, uid, dav_name, recur_id, all_day, starts_at, ends_at, rrule, rrule_until, updated_at, version, created_by, ' . ROW_SUM . ' AS sm';

/**
 * The events of a calendar: [name => ['name', 'uid', 'rows' => light rows, 'updated']]. The rows of one uid are one
 * event; a uid that a client wrote under a name of its own keeps that name.
 */
function objects(array $c): array
{
    $out = [];
    // an event the administrators suspended: only its owner syncs it
    $hidden = ($c['access'] ?? 'owner') === 'owner' ? [] : cal_hidden_events([(int)$c['id']]);
    foreach (q('SELECT ' . ROW_COLS . ' FROM ' . t('cal_events') . ' WHERE calendar_id = ? ORDER BY id', [$c['id']])->fetchAll() as $r) {
        if (isset($hidden[$c['id'] . ' ' . $r['uid']])) continue;
        $k = $r['uid'];
        if (!isset($out[$k])) $out[$k] = ['uid' => $r['uid'], 'name' => '', 'rows' => [], 'updated' => $r['updated_at']];
        $out[$k]['rows'][] = $r;
        if ((string)$r['dav_name'] !== '') $out[$k]['name'] = $r['dav_name'];
        if ($r['updated_at'] > $out[$k]['updated']) $out[$k]['updated'] = $r['updated_at'];
    }
    $byName = [];
    foreach ($out as $o) {
        if ($o['name'] === '') $o['name'] = $o['uid'] . '.ics';
        $byName[$o['name']] = $o;
    }
    return $byName;
}
/** One event by its name (null when there is none). */
function object_of(array $c, string $name): ?array
{
    $uidOf = preg_replace('/\.ics$/i', '', $name);
    $rows = q('SELECT ' . ROW_COLS . ' FROM ' . t('cal_events') . ' WHERE calendar_id = ? AND dav_name = ? ORDER BY id', [$c['id'], $name])->fetchAll();
    if (!$rows) $rows = q('SELECT ' . ROW_COLS . ' FROM ' . t('cal_events') . ' WHERE calendar_id = ? AND uid = ? AND (dav_name IS NULL OR dav_name = \'\') ORDER BY id', [$c['id'], $uidOf])->fetchAll();
    if (!$rows) return null;
    if (($c['access'] ?? 'owner') !== 'owner' && cal_event_suspended((int)$c['id'], (string)$rows[0]['uid'])) return null;
    return ['uid' => $rows[0]['uid'], 'name' => $name, 'rows' => $rows, 'updated' => max(array_column($rows, 'updated_at'))];
}
function obj_href(array $c, array $o): string
{
    return cal_href($c) . rawurlencode($o['name']);
}
function etag(array $o): string
{
    // the version of each row too: a change made in the app (or by another device) always gives another ETag, so an
    // If-Match of a device that read it before is refused (412) instead of writing over it
    return '"' . md5(implode('#', array_map(fn($r) => $r['eid'] . ':' . $r['updated_at'] . ':' . ($r['version'] ?? 1) . ':' . $r['sm'], $o['rows']))) . '"';
}
/** The CTag of a calendar: changes whenever one of its events is added, changed or deleted, or its name or colour. */
function ctag(array $c): string
{
    $a = q('SELECT COUNT(*) n, COALESCE(SUM(CRC32(CONCAT(eid, updated_at))), 0) s, COALESCE(SUM(' . ROW_SUM . '), 0) m FROM ' . t('cal_events') . ' WHERE calendar_id = ?', [$c['id']])->fetch();
    return md5($a['n'] . '|' . $a['s'] . '|' . $a['m'] . '|' . $c['name'] . '|' . $c['color'] . '|' . $c['updated_at']);
}
/** The event as an iCalendar object: the series first, then its changed occurrences. */
function ical_of(array $c, array $o): string
{
    $ids = implode(',', array_map(fn($r) => (int)$r['id'], $o['rows']));
    $rows = q('SELECT * FROM ' . t('cal_events') . " WHERE id IN ($ids) ORDER BY recur_id IS NOT NULL, recur_id, id")->fetchAll();
    foreach ($rows as &$r) $r['exdates'] = json_decode((string)($r['exdates'] ?? '[]'), true) ?: [];
    $guests = guests_of((int)$c['id'], $o['uid']);
    if (!$guests) return ics_write($c['name'], $c['tz'], $rows, true);
    $owner = owner_of($c);
    return ics_write($c['name'], $c['tz'], $rows, true, ['organizer' => [$owner['email'], $owner['name']], 'guests' => array_map(fn($g) => [$g['email'], $g['name'], $g['status']], $guests)]);
}
/** What the account keeps in SavCalendar, as api/index.php counts it for the space of SavOffice. */
function cal_bytes(int $uid): int
{
    return (int)q('SELECT COALESCE(SUM(COALESCE(LENGTH(e.descr),0) + COALESCE(LENGTH(e.exdates),0) + 256),0) FROM ' . t('cal_events') . ' e JOIN ' . t('cal_calendars') . ' c ON c.id = e.calendar_id WHERE c.user_id = ?', [$uid])->fetchColumn();
}

// ---------------------------------------------------------------- the request body

/** The body as XML (null when empty), or 400. */
function xml_body(): ?DOMXPath
{
    $raw = (string)file_get_contents('php://input', false, null, 0, 2 * MAX_OBJECT_BYTES);
    if (trim($raw) === '') return null;
    $doc = new DOMDocument();
    $prev = libxml_use_internal_errors(true);
    $ok = $doc->loadXML($raw, LIBXML_NONET | LIBXML_NOCDATA);
    libxml_use_internal_errors($prev);
    if (!$ok) plain(400, 'Bad XML');
    $xp = new DOMXPath($doc);
    $xp->registerNamespace('d', NS_D);
    $xp->registerNamespace('c', NS_C);
    $xp->registerNamespace('cs', NS_CS);
    $xp->registerNamespace('ic', NS_IC);
    return $xp;
}
/** The properties asked ({ns}name), or null for all of them (allprop, or no body). */
function asked(?DOMXPath $xp): ?array
{
    if (!$xp) return null;
    $prop = $xp->query('/*/d:prop')->item(0) ?: $xp->query('//d:prop')->item(0);
    if (!$prop) return null;
    $out = [];
    foreach ($prop->childNodes as $n) if ($n instanceof DOMElement) $out[] = '{' . $n->namespaceURI . '}' . $n->localName;
    return $out;
}

// ---------------------------------------------------------------- answers: 207 Multi-Status

function prefix_of(string $ns): string
{
    return [NS_D => 'd', NS_C => 'cal', NS_CS => 'cs', NS_IC => 'ic'][$ns] ?? 'x';
}
/** One <response>: the properties found (200) and the ones asked and not there (404). $props: {ns}name => inner XML. */
function response(string $href, array $props, ?array $asked): string
{
    $found = $missing = '';
    $list = $asked ?? array_keys($props);
    foreach ($list as $k) {
        if (!preg_match('/^\{(.*)\}(.+)$/', $k, $m)) continue;
        $p = prefix_of($m[1]);
        $ns = $p === 'x' ? ' xmlns:x="' . x($m[1]) . '"' : '';
        if (array_key_exists($k, $props)) $found .= $props[$k] === '' ? "<$p:{$m[2]}$ns/>" : "<$p:{$m[2]}$ns>{$props[$k]}</$p:{$m[2]}>";
        else $missing .= "<$p:{$m[2]}$ns/>";
    }
    $out = '<d:response><d:href>' . x($href) . '</d:href>';
    if ($found !== '') $out .= '<d:propstat><d:prop>' . $found . '</d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat>';
    if ($missing !== '') $out .= '<d:propstat><d:prop>' . $missing . '</d:prop><d:status>HTTP/1.1 404 Not Found</d:status></d:propstat>';
    return $out . '</d:response>';
}
function multistatus(string $inner): void
{
    http_response_code(207);
    header('Content-Type: application/xml; charset=utf-8');
    header('DAV: ' . DAV_HEADER);
    echo '<?xml version="1.0" encoding="utf-8"?>' . "\n" . '<d:multistatus xmlns:d="DAV:" xmlns:cal="' . NS_C . '" xmlns:cs="' . NS_CS . '" xmlns:ic="' . NS_IC . '">' . $inner . '</d:multistatus>';
    exit;
}

// ---------------------------------------------------------------- the properties of each resource

function common(): array
{
    $P = $GLOBALS['P'];
    return [
        '{DAV:}current-user-principal' => '<d:href>' . x($P['principal']) . '</d:href>',
        '{DAV:}principal-collection-set' => '<d:href>' . x($P['root'] . 'principals/') . '</d:href>',
        '{DAV:}owner' => '<d:href>' . x($P['principal']) . '</d:href>',
        '{DAV:}supported-report-set' => '',
    ];
}
function privileges(bool $write): string
{
    $p = ['read', 'read-acl', 'read-current-user-privilege-set'];
    if ($write) $p = array_merge($p, ['write', 'write-content', 'write-properties', 'bind', 'unbind']);
    return implode('', array_map(fn($x) => "<d:privilege><d:$x/></d:privilege>", $p));
}
function props_of(string $kind, array $u, ?array $c = null, ?array $o = null, ?string $ical = null): array
{
    $P = $GLOBALS['P'];
    $base = common();
    if ($kind === 'root' || $kind === 'principals') return $base + ['{DAV:}resourcetype' => '<d:collection/>', '{DAV:}displayname' => 'SavCalendar', '{DAV:}current-user-privilege-set' => privileges(false)];
    if ($kind === 'principal') return $base + [
        '{DAV:}resourcetype' => '<d:collection/><d:principal/>', '{DAV:}displayname' => x((string)$u['name']), '{DAV:}principal-URL' => '<d:href>' . x($P['principal']) . '</d:href>',
        '{' . NS_C . '}calendar-home-set' => '<d:href>' . x($P['home']) . '</d:href>',
        '{' . NS_C . '}calendar-user-address-set' => '<d:href>mailto:' . x((string)$u['email']) . '</d:href><d:href>' . x($P['principal']) . '</d:href>',
        '{' . NS_CS . '}email-address-set' => '<cs:email-address>' . x((string)$u['email']) . '</cs:email-address>',
        '{DAV:}current-user-privilege-set' => privileges(false),
    ];
    if ($kind === 'home') return $base + ['{DAV:}resourcetype' => '<d:collection/>', '{DAV:}displayname' => 'SavCalendar', '{DAV:}current-user-privilege-set' => privileges(false)];
    if ($kind === 'cal') return array_merge($base, [
        '{DAV:}resourcetype' => '<d:collection/><cal:calendar/>', '{DAV:}displayname' => x((string)$c['name']),
        '{' . NS_C . '}calendar-description' => x((string)$c['descr']),
        '{' . NS_IC . '}calendar-color' => x(strtoupper((string)$c['color']) . 'FF'),
        '{' . NS_IC . '}calendar-order' => (string)((int)$c['position'] + 1),
        '{' . NS_C . '}calendar-timezone' => x(implode("\r\n", array_merge(['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SavOffice//SavCalendar//EN'], $c['tz'] !== 'UTC' ? ics_vtimezone((string)$c['tz'], (int)gmdate('Y') - 1, (int)gmdate('Y') + 2) : [], ['END:VCALENDAR'])) . "\r\n"),
        '{' . NS_C . '}supported-calendar-component-set' => '<cal:comp name="VEVENT"/>',
        '{' . NS_C . '}supported-calendar-data' => '<cal:calendar-data content-type="text/calendar" version="2.0"/>',
        '{' . NS_C . '}max-resource-size' => (string)MAX_OBJECT_BYTES,
        '{' . NS_CS . '}getctag' => x(ctag($c)),
        '{DAV:}supported-report-set' => '<d:supported-report><d:report><cal:calendar-multiget/></d:report></d:supported-report><d:supported-report><d:report><cal:calendar-query/></d:report></d:supported-report>',
        '{DAV:}current-user-privilege-set' => privileges(can_write($c)),
        '{DAV:}getcontenttype' => 'text/calendar; charset=utf-8',
    ]);
    // an event
    $out = ['{DAV:}resourcetype' => '', '{DAV:}getetag' => x(etag($o)), '{DAV:}getcontenttype' => 'text/calendar; charset=utf-8; component=VEVENT',
        '{DAV:}getlastmodified' => gmdate('D, d M Y H:i:s', strtotime($o['updated'] . ' UTC')) . ' GMT', '{DAV:}current-user-privilege-set' => privileges(can_write($c))];
    if ($ical !== null) { $out['{' . NS_C . '}calendar-data'] = x($ical); $out['{DAV:}getcontentlength'] = (string)strlen($ical); }
    return $out;
}

/** The responses of some events, with their iCalendar when calendar-data is asked. */
function object_responses(array $c, array $objs, ?array $asked): string
{
    $wantData = $asked !== null && in_array('{' . NS_C . '}calendar-data', $asked, true);
    $out = '';
    foreach ($objs as $o) $out .= response(obj_href($c, $o), props_of('object', $GLOBALS['u'], $c, $o, $wantData ? ical_of($c, $o) : null), $asked ?? ['{DAV:}resourcetype', '{DAV:}getetag', '{DAV:}getcontenttype']);
    return $out;
}

/**
 * The time range of a calendar-query (null when it has none): [from, to) as UTC times of the database. An event is in it
 * when one of its rows may touch it, as events_between() of lib/cal.php reads them for the app.
 */
function query_range(DOMXPath $xp): ?array
{
    $tr = $xp->query('//c:comp-filter[@name="VEVENT"]/c:time-range')->item(0);
    if (!$tr instanceof DOMElement) return null;
    $t = fn(string $v, string $def) => preg_match('/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/', $v, $m) ? "$m[1]-$m[2]-$m[3] $m[4]:$m[5]:$m[6]" : $def;
    return [$t($tr->getAttribute('start'), '1000-01-01 00:00:00'), $t($tr->getAttribute('end'), '9999-12-31 00:00:00')];
}
function touches(array $o, array $range): bool
{
    [$from, $to] = $range;
    foreach ($o['rows'] as $r) {
        if ($r['rrule'] !== '' && $r['starts_at'] < $to && ($r['rrule_until'] === null || $r['rrule_until'] >= $from)) return true;
        if ($r['starts_at'] < $to && ($r['ends_at'] > $from || ($r['starts_at'] === $r['ends_at'] && $r['starts_at'] >= $from))) return true;
        if ($r['recur_id'] !== null && $r['recur_id'] < $to && $r['recur_id'] >= gmdate('Y-m-d H:i:s', strtotime($from . ' UTC') - 2 * 86400)) return true;
    }
    return false;
}

// ---------------------------------------------------------------- the methods

$depth = strtolower(trim((string)($_SERVER['HTTP_DEPTH'] ?? ($method === 'PROPFIND' ? '1' : '0'))));

switch ($method) {
    case 'PROPFIND':
        $xp = xml_body();
        $ask = asked($xp);
        if ($kind === 'object') {
            $o = object_of($cal, (string)$objName);
            if (!$o) plain(404, 'Not found');
            multistatus(object_responses($cal, [$o], $ask));
        }
        $here = ['root' => $P['root'], 'principals' => $P['root'] . 'principals/', 'principal' => $P['principal'], 'home' => $P['home'], 'cal' => $cal ? cal_href($cal) : ''][$kind];
        $out = response($here, props_of($kind, $u, $cal), $ask);
        if ($depth !== '0') {
            if ($kind === 'root' || $kind === 'principals') $out .= response($P['principal'], props_of('principal', $u), $ask);
            if ($kind === 'home') foreach (own_calendars($uid) as $c) $out .= response(cal_href($c), props_of('cal', $u, $c), $ask);
            if ($kind === 'cal') $out .= object_responses($cal, array_values(objects($cal)), $ask);
        }
        multistatus($out);

    case 'PROPPATCH':
        // the name and the colour of a calendar can be changed from a device; everything else is refused, politely
        $xp = xml_body();
        $ok = $no = '';
        $set = [];
        foreach ($xp ? $xp->query('//d:set/d:prop/* | //d:remove/d:prop/*') : [] as $n) {
            $p = prefix_of((string)$n->namespaceURI);
            $tag = $p === 'x' ? '<x:' . $n->localName . ' xmlns:x="' . x((string)$n->namespaceURI) . '"/>' : "<$p:{$n->localName}/>";
            $isSet = $n->parentNode->parentNode->localName === 'set';
            $key = '{' . $n->namespaceURI . '}' . $n->localName;
            if ($kind === 'cal' && $isSet && $key === '{DAV:}displayname' && trim($n->textContent) !== '') { $set['name'] = mb_substr(trim($n->textContent), 0, 120); $ok .= $tag; }
            elseif ($kind === 'cal' && $isSet && $key === '{' . NS_IC . '}calendar-color' && preg_match('/^#([0-9a-f]{6})([0-9a-f]{2})?$/i', trim($n->textContent), $m)) { $set['color'] = '#' . strtolower($m[1]); $ok .= $tag; }
            elseif ($kind === 'cal' && $key === '{' . NS_IC . '}calendar-order') $ok .= $tag; // the order is the one of the app: accepted, not kept
            else $no .= $tag;
        }
        // RFC 4918: all or nothing. With one property refused, none is changed (424 for the others)
        if ($no === '' && $set && isset($cal['share_id'])) {
            // a shared calendar: the colour is the person's own, the name stays its owner's
            if (isset($set['color'])) q('UPDATE ' . t('cal_shares') . ' SET color = ? WHERE id = ?', [$set['color'], $cal['share_id']]);
        } elseif ($no === '' && $set) {
            $cols = implode(', ', array_map(fn($k) => "$k = ?", array_keys($set)));
            q('UPDATE ' . t('cal_calendars') . " SET $cols, updated_at = ? WHERE id = ?", array_merge(array_values($set), [now_utc(), $cal['id']]));
        }
        $here = $kind === 'object' ? cal_href($cal) . rawurlencode((string)$objName) : ($kind === 'cal' ? cal_href($cal) : ($P[$kind] ?? $P['root']));
        $out = '<d:response><d:href>' . x($here) . '</d:href>';
        if ($ok !== '') $out .= '<d:propstat><d:prop>' . $ok . '</d:prop><d:status>HTTP/1.1 ' . ($no === '' ? '200 OK' : '424 Failed Dependency') . '</d:status></d:propstat>';
        if ($no !== '') $out .= '<d:propstat><d:prop>' . $no . '</d:prop><d:status>HTTP/1.1 403 Forbidden</d:status></d:propstat>';
        multistatus($out . '</d:response>');

    case 'REPORT':
        if ($kind !== 'cal' && $kind !== 'object') plain(403, 'Reports are answered by a calendar');
        $xp = xml_body();
        if (!$xp) plain(400, 'Empty report');
        $root = $xp->document->documentElement;
        $ask = asked($xp);
        $name = $root->localName;
        if ($name === 'calendar-multiget') {
            $out = '';
            foreach ($xp->query('/*/d:href') as $hr) {
                $href = trim($hr->textContent);
                $o = object_of($cal, rawurldecode(basename((string)parse_url($href, PHP_URL_PATH))));
                $out .= $o ? object_responses($cal, [$o], $ask) : '<d:response><d:href>' . x($href) . '</d:href><d:status>HTTP/1.1 404 Not Found</d:status></d:response>';
            }
            multistatus($out);
        }
        if ($name === 'calendar-query') {
            // only events here: a query for tasks or journals finds nothing; a time range is applied, other filters are not
            $comp = $xp->query('/*/c:filter/c:comp-filter/c:comp-filter')->item(0);
            if ($comp instanceof DOMElement && strtoupper($comp->getAttribute('name')) !== 'VEVENT') multistatus('');
            $objs = array_values($kind === 'object' ? array_filter([object_of($cal, (string)$objName)]) : objects($cal));
            if ($range = query_range($xp)) $objs = array_values(array_filter($objs, fn($o) => touches($o, $range)));
            multistatus(object_responses($cal, $objs, $ask));
        }
        http_response_code(403);
        header('Content-Type: application/xml; charset=utf-8');
        echo '<?xml version="1.0" encoding="utf-8"?><d:error xmlns:d="DAV:"><d:supported-report/></d:error>';
        exit;

    case 'GET':
    case 'HEAD':
        if ($kind !== 'object') plain(200, "SavCalendar CalDAV\n", ['DAV' => DAV_HEADER]);
        $o = object_of($cal, (string)$objName);
        if (!$o) plain(404, 'Not found');
        $ical = ical_of($cal, $o);
        header('Content-Type: text/calendar; charset=utf-8');
        header('ETag: ' . etag($o));
        header('Last-Modified: ' . gmdate('D, d M Y H:i:s', strtotime($o['updated'] . ' UTC')) . ' GMT');
        header('Content-Length: ' . strlen($ical));
        if ($method === 'GET') echo $ical;
        exit;

    case 'PUT':
        if ($kind !== 'object') plain(405, 'Only events can be written', ['Allow' => 'OPTIONS, PROPFIND, PROPPATCH, REPORT']);
        if (!can_write($cal)) plain(403, 'This calendar is shared with you to see it only');
        $name = (string)$objName;
        if ($name === '' || strlen($name) > 190 || preg_match('/[\x00-\x1F\/\\\\]/', $name)) plain(400, 'Bad name');
        if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0) > MAX_OBJECT_BYTES) plain(413, 'The event is too big');
        $text = (string)file_get_contents('php://input', false, null, 0, MAX_OBJECT_BYTES + 1);
        if (strlen($text) > MAX_OBJECT_BYTES) plain(413, 'The event is too big');
        try {
            $ics = ics_parse($text, (string)$cal['tz'], 1000);
        } catch (RuntimeException $e) {
            plain(415, 'An iCalendar object is expected');
        }
        $events = $ics['events'];
        if (!$events) plain(stripos($text, 'BEGIN:VTODO') !== false || stripos($text, 'BEGIN:VJOURNAL') !== false ? 415 : 400, 'Only events (VEVENT) are kept here');
        $evUid = $events[0]['uid'];
        foreach ($events as $e) if ($e['uid'] !== $evUid) plain(400, 'One event (one UID) per object');
        $old = object_of($cal, $name);
        $ifMatch = trim((string)($_SERVER['HTTP_IF_MATCH'] ?? ''));
        $ifNone = trim((string)($_SERVER['HTTP_IF_NONE_MATCH'] ?? ''));
        if ($ifNone === '*' && $old) plain(412, 'It exists already');
        if ($ifMatch !== '' && ($ifMatch === '*' ? !$old : (!$old || !in_array(etag($old), array_map('trim', explode(',', $ifMatch)), true)))) plain(412, 'It changed meanwhile');
        if (!may_touch($cal, $old)) plain(403, 'You can add events to this calendar, not change the ones of others');
        if ($old && cal_event_suspended((int)$cal['id'], (string)$old['uid'])) plain(403, 'This event was suspended by the administrators');
        // the same UID under another name of this calendar: the same event (the client may have lost track of its name)
        if (!$old) {
            $rows = q('SELECT ' . ROW_COLS . ' FROM ' . t('cal_events') . ' WHERE calendar_id = ? AND uid = ? ORDER BY id', [$cal['id'], $evUid])->fetchAll();
            if ($rows) $old = ['uid' => $evUid, 'name' => $name, 'rows' => $rows, 'updated' => max(array_column($rows, 'updated_at'))];
        }
        $have = (int)q('SELECT COUNT(*) FROM ' . t('cal_events') . ' WHERE calendar_id = ?', [$cal['id']])->fetchColumn();
        if ($have - ($old ? count($old['rows']) : 0) + count($events) > MAX_EVENTS) plain(507, 'The calendar is full');
        if (!savspace_allows((string)$u['email'], 'savcalendar', strlen($text), cal_bytes($uid))) plain(507, 'The space of SavOffice is full');
        $davName = $name === $evUid . '.ics' ? null : $name;
        $before = $old ? series_rows((int)$cal['id'], $evUid) : [];
        // the attendees: the guests of the event, when it is organized here (no organizer, or the owner of the calendar)
        $owner = owner_of($cal);
        $org = '';
        $att = [];
        foreach ($events as $e) {
            if ($e['organizer'] !== '') $org = $e['organizer'];
            foreach ($e['attendees'] as $a) if (!isset($att[$a['email']])) $att[$a['email']] = $a;
        }
        $ours = $org === '' || $org === strtolower((string)$owner['email']) || $org === strtolower((string)$u['email']);
        $wanted = null;
        if ($ours && ($att || ($old && guests_of((int)$cal['id'], $evUid)))) {
            if (count($att) > MAX_GUESTS + 1) plain(507, 'Too many guests');
            $wanted = clean_guests(array_values($att), (string)$owner['email']);
        }
        db()->beginTransaction();
        // the rows are matched by the occurrence they change ('' for the series): the codes of the app stay the same
        $byRid = [];
        $colors = [];
        if ($old) {
            $full = q('SELECT id, recur_id, color FROM ' . t('cal_events') . ' WHERE id IN (' . implode(',', array_map(fn($r) => (int)$r['id'], $old['rows'])) . ') FOR UPDATE')->fetchAll();
            // the If-Match again, now that the rows are locked: a change that came in between (the app, another device) wins
            if ($ifMatch !== '' && $ifMatch !== '*') {
                $rows = q('SELECT ' . ROW_COLS . ' FROM ' . t('cal_events') . ' WHERE id IN (' . implode(',', array_map(fn($r) => (int)$r['id'], $old['rows'])) . ') ORDER BY id')->fetchAll();
                $now = ['rows' => $rows];
                if (!in_array(etag($now), array_map('trim', explode(',', $ifMatch)), true)) { db()->rollBack(); plain(412, 'It changed meanwhile'); }
            }
            foreach ($full as $r) { $byRid[(string)$r['recur_id']] = (int)$r['id']; $colors[(string)$r['recur_id']] = $r['color']; }
        }
        $kept = [];
        foreach ($events as $e) {
            $key = (string)$e['recur_id'];
            if (isset($kept[$key])) continue; // the same occurrence twice: the first one counts
            $e['color'] = $colors[$key] ?? ($colors[''] ?? ''); // the colour chosen in the app is not something a device knows
            if (isset($byRid[$key])) {
                update_event($byRid[$key], $e);
                $id = $byRid[$key];
            } else {
                $eid = insert_event((int)$cal['id'], $e, $evUid, $e['recur_id']);
                $id = (int)q('SELECT id FROM ' . t('cal_events') . ' WHERE eid = ?', [$eid])->fetchColumn();
            }
            q('UPDATE ' . t('cal_events') . ' SET uid = ?, dav_name = ?, alarms = ? WHERE id = ?', [$evUid, $davName, $e['alarms'] !== '' ? $e['alarms'] : null, $id]);
            $kept[$key] = $id;
        }
        $gone = array_diff(array_values($byRid), array_values($kept));
        if ($gone) q('DELETE FROM ' . t('cal_events') . ' WHERE id IN (' . implode(',', array_map('intval', $gone)) . ')');
        db()->commit();
        if ($gone) cal_comments_prune((int)$cal['id']); // the comments of the occurrences that went (lib/people.php)
        if ($wanted !== null) {
            set_guests($cal, $evUid, $wanted, $before, false); // beyond the invitations of a day, the others wait for a next save
        }
        // no ETag: what is kept is not byte for byte what was sent, so the client reads it again (RFC 4791, 5.3.4)
        plain($old ? 204 : 201);

    case 'DELETE':
        if ($kind !== 'object') plain(403, 'Calendars are deleted in SavCalendar');
        $o = object_of($cal, (string)$objName);
        if (!$o) plain(404, 'Not found');
        $ifMatch = trim((string)($_SERVER['HTTP_IF_MATCH'] ?? ''));
        if (!can_write($cal) || !may_touch($cal, $o)) plain(403, 'This calendar is shared with you to see it only');
        $before = series_rows((int)$cal['id'], $o['uid']);
        // checked with the rows locked: a change that came in between is not deleted without the device seeing it first
        db()->beginTransaction();
        q('SELECT id FROM ' . t('cal_events') . ' WHERE id IN (' . implode(',', array_map(fn($r) => (int)$r['id'], $o['rows'])) . ') FOR UPDATE');
        $now = object_of($cal, (string)$objName);
        if (!$now) { db()->rollBack(); plain(404, 'Not found'); }
        if ($ifMatch !== '' && $ifMatch !== '*' && !in_array(etag($now), array_map('trim', explode(',', $ifMatch)), true)) { db()->rollBack(); plain(412, 'It changed meanwhile'); }
        q('DELETE FROM ' . t('cal_events') . ' WHERE id IN (' . implode(',', array_map(fn($r) => (int)$r['id'], $now['rows'])) . ')');
        db()->commit();
        cal_comments_prune((int)$cal['id']); // and its comments
        // the guests: a cancellation (or an update, when other rows of the event stay)
        if (series_rows((int)$cal['id'], $o['uid'])) set_guests($cal, $o['uid'], null, $before);
        else cancel_guests($cal, $o['uid'], $before);
        plain(204);

    case 'MKCALENDAR':
    case 'MKCOL':
    case 'MOVE':
    case 'COPY':
    case 'LOCK':
    case 'UNLOCK':
        plain(403, 'Not allowed: calendars are made and moved in SavCalendar');

    default:
        plain(405, 'Method not allowed', ['Allow' => DAV_ALLOW]);
}
