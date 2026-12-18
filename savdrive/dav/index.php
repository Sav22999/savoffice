<?php
/**
 * SavDrive — WebDAV: My drive as a drive of Finder (Go › Connect to Server, or "Show in Finder" in SavOffice for Mac),
 * of Windows (Map network drive) and of the file managers of Linux and phones.
 *
 *   https://www.savoffice.eu/savdrive/dav/SavDrive/   (the last part is the name of the drive in Finder)
 *
 * - Who: the email of the account and a WebDAV password made in the settings of SavDrive (one per device, shown once,
 *   kept as a SHA-256: lib/schema.php, dav_keys). Never the password of the account. Wrong passwords are counted by IP.
 * - What: the files and folders of My drive of this account, as they are (the same names, the same content, the same
 *   space). Not the folders shared with this person, not the Vault (encrypted in the browser), not the trash.
 * - Deleting a file or folder puts it in the trash of SavDrive (TRASH_DAYS), as the app does: it can be restored.
 * - What a WebDAV client writes only for itself (._name and .DS_Store of macOS, names with control characters) is kept
 *   aside (dav_junk): it never shows in the drive and does not count in the space.
 * - Locks are given but not enforced (Finder writes only with them; one person, one drive).
 * - No free space for Finder on macOS 15.4 and later: with the quota properties its WebDAV client (WebDAVFS) waits 90
 *   seconds before the drive shows up (a bug of macOS, the same that Cryptomator works around); the space is in the app.
 * - Only over HTTPS (the password travels with every request), except on this computer.
 *
 * Methods: OPTIONS, PROPFIND (Depth 0 or 1), PROPPATCH (accepted, nothing kept), GET, HEAD, PUT, DELETE, MKCOL, COPY,
 * MOVE, LOCK, UNLOCK. Compatible with PHP 7.4+.
 */

declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/include/maintenance-gate.php'; // SavOffice in maintenance: its page, before anything else

require __DIR__ . '/../lib/bootstrap.php';

const DAV_ROOT = 'SavDrive';          // the one folder at the address of WebDAV: My drive (the name Finder gives the drive)
const DAV_JUNK_MAX = 4194304;         // a file kept aside, at most (._name files are a few KB)
const DAV_FAILS = 30;                 // wrong passwords from one IP in DAV_FAILS_MIN minutes, then a pause
const DAV_FAILS_MIN = 15;

header('X-Robots-Tag: noindex');
header('X-Content-Type-Options: nosniff');

set_exception_handler(function (Throwable $e) {
    error_log('SavDrive WebDAV: ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
    if (!headers_sent()) dav_end(500);
    exit;
});

/** Ends the answer: a status, its headers, a body (XML when it starts with "<?xml"). */
function dav_end(int $code, string $body = '', array $headers = []): void
{
    while (ob_get_level()) ob_end_clean();
    http_response_code($code);
    foreach ($headers as $k => $v) header("$k: $v");
    if ($body !== '') {
        if (strncmp($body, '<?xml', 5) === 0) header('Content-Type: application/xml; charset=utf-8');
        elseif (!isset($headers['Content-Type'])) header('Content-Type: text/plain; charset=utf-8');
        header('Content-Length: ' . strlen($body));
        if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'HEAD') echo $body;
    } else header('Content-Length: 0');
    exit;
}

function x(string $s): string
{
    return htmlspecialchars($s, ENT_XML1 | ENT_QUOTES, 'UTF-8');
}

function dav_date(?string $utc): string
{
    return gmdate('D, d M Y H:i:s', $utc ? (int)strtotime($utc . ' UTC') : time()) . ' GMT';
}

function dav_iso(?string $utc): string
{
    return gmdate('Y-m-d\TH:i:s\Z', $utc ? (int)strtotime($utc . ' UTC') : time());
}

// ---------------------------------------------------------------- where the request points

$method = strtoupper((string)($_SERVER['REQUEST_METHOD'] ?? 'GET'));
$BASE = rtrim(dirname(str_replace('\\', '/', (string)($_SERVER['SCRIPT_NAME'] ?? '/dav/index.php'))), '/') . '/'; // "/savdrive/dav/"

/** The names of a path of this address, decoded ("/savdrive/dav/SavDrive/A%20b/c.txt" -> ["SavDrive", "A b", "c.txt"]). */
function dav_segments(string $uriPath): ?array
{
    global $BASE;
    if (strncmp($uriPath, $BASE, strlen($BASE)) !== 0) return rtrim($uriPath, '/') . '/' === $BASE ? [] : null;
    $rest = substr($uriPath, strlen($BASE));
    if (strncmp($rest, 'index.php', 9) === 0) $rest = (string)substr($rest, 9);
    $out = [];
    foreach (explode('/', $rest) as $p) {
        if ($p === '') continue;
        $p = rawurldecode($p);
        // one form for accented letters: macOS may send "e" + accent where the browser sent "è" (two names that look the same)
        if (class_exists('Normalizer') && mb_check_encoding($p, 'UTF-8')) $p = (string)Normalizer::normalize($p, Normalizer::FORM_C);
        if ($p === '.' || $p === '..' || strpos($p, '/') !== false || strpos($p, "\0") !== false || !mb_check_encoding($p, 'UTF-8') || mb_strlen($p) > 255) return null;
        $out[] = $p;
    }
    return $out;
}

/** The address of a path, for the answers. */
function dav_href(array $segs, bool $folder): string
{
    global $BASE;
    return $BASE . implode('/', array_map('rawurlencode', $segs)) . ($folder && $segs ? '/' : '');
}

// only over HTTPS: the password travels with every request (this computer is the exception, for trying it out)
$hostName = strtolower((string)preg_replace('/:\d+$/', '', (string)($_SERVER['HTTP_HOST'] ?? '')));
if (!is_https() && !preg_match('/^(localhost|127\.0\.0\.1|\[::1\])$/', $hostName)) dav_end(403, "WebDAV of SavDrive works only over HTTPS.\n");

$segs = dav_segments((string)parse_url((string)($_SERVER['REQUEST_URI'] ?? '/'), PHP_URL_PATH));
if ($segs === null) dav_end(400);

const DAV_ALLOW = 'OPTIONS, PROPFIND, PROPPATCH, GET, HEAD, PUT, DELETE, MKCOL, COPY, MOVE, LOCK, UNLOCK';
// what this server is: before the password (clients ask it first)
if ($method === 'OPTIONS') dav_end(200, '', ['DAV' => '1, 2', 'MS-Author-Via' => 'DAV', 'Allow' => DAV_ALLOW, 'Accept-Ranges' => 'bytes']);

// ---------------------------------------------------------------- who

/** The account of the email and WebDAV password sent (Basic), or the question for them. */
function dav_user(): array
{
    $user = $_SERVER['PHP_AUTH_USER'] ?? null;
    $pass = $_SERVER['PHP_AUTH_PW'] ?? null;
    if ($user === null) {
        $h = (string)($_SERVER['HTTP_AUTHORIZATION'] ?? ($_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? ''));
        if (stripos($h, 'basic ') === 0) {
            $d = (string)base64_decode(substr($h, 6), true);
            if (strpos($d, ':') !== false) [$user, $pass] = explode(':', $d, 2);
        }
    }
    $ask = ['WWW-Authenticate' => 'Basic realm="SavDrive", charset="UTF-8"'];
    if ($user === null || $user === '' || (string)$pass === '') dav_end(401, "Sign in with your email and a WebDAV password of SavDrive (Settings › Finder and other apps).\n", $ask);
    if (too_many_attempts('dav', DAV_FAILS, DAV_FAILS_MIN)) dav_end(429, "Too many wrong passwords: try again later.\n", ['Retry-After' => (string)(DAV_FAILS_MIN * 60)]);
    // the passwords are random (never chosen), so a SHA-256 of them is enough, and fast for the many requests of a client
    $key = strtolower(trim((string)$pass));
    $st = db()->prepare('SELECT u.*, k.id AS dav_key, k.used_at AS dav_used FROM ' . t('dav_keys') . ' k JOIN ' . t('users') . ' u ON u.id = k.user_id WHERE k.hash = ? AND LOWER(u.email) = LOWER(?)');
    $st->execute([hash('sha256', $key), trim((string)$user)]);
    $u = $st->fetch();
    if (!$u) {
        record_attempt('dav');
        dav_end(401, "Wrong email or WebDAV password.\n", $ask);
    }
    $u['id'] = (int)$u['id'];
    if ($u['status'] !== 'active' || empty($u['email_verified_at']) || !is_activated($u)) dav_end(403, "This account cannot use SavDrive now.\n");
    if (!$u['dav_used'] || strtotime($u['dav_used'] . ' UTC') < time() - 300) db()->prepare('UPDATE ' . t('dav_keys') . ' SET used_at = ? WHERE id = ?')->execute([now_utc(), $u['dav_key']]);
    return $u;
}

$U = dav_user();
$UID = (int)$U['id'];

// ---------------------------------------------------------------- the drive

/** What a client writes only for itself: kept aside, never a file of the drive. */
function dav_is_junk(string $name): bool
{
    return strncmp($name, '._', 2) === 0 || in_array($name, ['.DS_Store', '.localized', '.Trashes', '.fseventsd', '.Spotlight-V100', '.TemporaryItems', '.apdisk', 'desktop.ini', 'Thumbs.db'], true)
        || preg_match('/[\x00-\x1F\x7F\\\\]/u', $name);
}

/** A child of a folder (null = My drive) by name: the same name first, then the same but for upper and lower case. */
function dav_child(?int $parent, string $name): ?array
{
    global $UID;
    $st = db()->prepare('SELECT * FROM ' . t('nodes') . ' WHERE user_id = ? AND parent_id ' . ($parent === null ? 'IS NULL' : '= ' . $parent) . ' AND trashed_at IS NULL AND name = ? LIMIT 20');
    $st->execute([$UID, $name]);
    $rows = $st->fetchAll();
    foreach ($rows as $r) if ($r['name'] === $name) return $r;
    foreach ($rows as $r) if (mb_strtolower($r['name']) === mb_strtolower($name)) return $r; // the collation also joins "e" and "é": not those
    return null;
}

/**
 * What a path is: ['kind' => 'top'] (the address itself), ['kind' => 'root'] (My drive), a node, ['kind' => 'junk'],
 * or null (nothing there). $parentOut: the folder it is in (a node, or null for My drive), when that folder exists.
 */
function dav_resolve(array $segs, &$parentOut = false)
{
    $parentOut = false;
    if (!$segs) return ['kind' => 'top'];
    if (strcasecmp($segs[0], DAV_ROOT) !== 0) return null;
    $parentOut = ['kind' => 'top'];
    if (count($segs) === 1) return ['kind' => 'root'];
    $parent = null;
    $n = ['kind' => 'root'];
    $last = count($segs) - 1;
    for ($i = 1; $i <= $last; $i++) {
        $parentOut = $n;
        if ($i === $last && dav_is_junk($segs[$i])) return dav_junk_get($segs) ? ['kind' => 'junk'] : null;
        $n = dav_child($parent, $segs[$i]);
        if (!$n) { if ($i < $last) $parentOut = false; return null; }
        if ($i < $last && $n['kind'] !== 'folder') { $parentOut = false; return null; }
        $parent = (int)$n['id'];
    }
    return $n;
}

/** The id of a folder for the queries: null for My drive. */
function dav_pid($n): ?int
{
    return isset($n['id']) ? (int)$n['id'] : null;
}

function dav_is_folder($n): bool
{
    return $n && in_array($n['kind'], ['top', 'root', 'folder'], true);
}

// what is kept aside, by path (lower case: Finder may change the case of a name)
function dav_junk_key(array $segs): string
{
    return hash('sha256', mb_strtolower(implode('/', array_slice($segs, 1))));
}
function dav_junk_get(array $segs): ?array
{
    global $UID;
    $st = db()->prepare('SELECT size, data, updated_at FROM ' . t('dav_junk') . ' WHERE user_id = ? AND phash = ?');
    $st->execute([$UID, dav_junk_key($segs)]);
    return $st->fetch() ?: null;
}
function dav_junk_put(array $segs, string $data): void
{
    global $UID;
    db()->prepare('REPLACE INTO ' . t('dav_junk') . ' (user_id, phash, path, size, data, updated_at) VALUES (?,?,?,?,?,?)')
        ->execute([$UID, dav_junk_key($segs), mb_strtolower(implode('/', array_slice($segs, 1))), strlen($data), $data, now_utc()]);
}
/** What was kept aside at a path and, for a folder, inside it. */
function dav_junk_drop(array $segs): void
{
    global $UID;
    $p = mb_strtolower(implode('/', array_slice($segs, 1)));
    db()->prepare('DELETE FROM ' . t('dav_junk') . ' WHERE user_id = ? AND (phash = ? OR path LIKE ?)')->execute([$UID, hash('sha256', $p), addcslashes($p, '%_\\') . '/%']);
}

function dav_space(): array
{
    global $U, $UID;
    static $memo = null; // once per request: a PROPFIND of a folder asks it for every folder inside
    if ($memo !== null) return $memo;
    $q = user_quota($U);
    $used = user_used($UID, true);
    return $memo = [$used, is_unlimited($q) ? 1125899906842624 : max(0, $q - $used)];
}

/**
 * The WebDAV client of macOS 15.4 or later (Darwin 24.4+): given the free space (quota-available-bytes), it mounts the
 * drive only after 90 seconds, so it never gets the quota properties. An unknown version counts as a new one.
 */
function dav_slow_quota_client(): bool
{
    $ua = (string)($_SERVER['HTTP_USER_AGENT'] ?? '');
    if (!preg_match('/^WebDAV(FS|Lib)\//', $ua)) return false;
    if (!preg_match('/Darwin\/(\d+)\.(\d+)/', $ua, $m)) return true;
    return (int)$m[1] > 24 || ((int)$m[1] === 24 && (int)$m[2] >= 4);
}

/** Into the trash of SavDrive with everything inside, as node.trash does (it can be restored for TRASH_DAYS). */
function dav_trash(array $n): void
{
    global $UID;
    $ids = implode(',', subtree_ids($UID, (int)$n['id']));
    db()->beginTransaction();
    db()->prepare('UPDATE ' . t('nodes') . " SET trashed_at = ?, trash_root = 0, share_token = NULL WHERE user_id = ? AND id IN ($ids) AND trashed_at IS NULL")->execute([now_utc(), $UID]);
    db()->prepare('UPDATE ' . t('nodes') . ' SET trash_root = 1 WHERE id = ?')->execute([$n['id']]);
    db()->commit();
}

function dav_depth_of(?array $folder): int
{
    return $folder && isset($folder['id']) ? count(node_path($folder)) : 0;
}

/** The body of the request read into a file of the storage: [path, bytes]; stops when the space would be over. */
function dav_body_to_file(int $allowed): array
{
    $part = storage_dir($GLOBALS['UID']) . '/dav-' . new_key() . '.part';
    $in = fopen('php://input', 'rb');
    $out = fopen($part, 'wb');
    if (!$in || !$out) throw new RuntimeException('storage not writable');
    @set_time_limit(0);
    $n = 0;
    while (!feof($in)) {
        $buf = fread($in, 1048576);
        if ($buf === false) break;
        $n += strlen($buf);
        if ($n > $allowed) { fclose($in); fclose($out); @unlink($part); dav_end(507, "Not enough space in SavDrive.\n"); }
        fwrite($out, $buf);
    }
    fclose($in);
    fclose($out);
    // Finder sends files in chunks and says the real size apart: a server in between that drops chunked bodies leaves an
    // empty file, which must never replace a good one
    $expected = $_SERVER['HTTP_X_EXPECTED_ENTITY_LENGTH'] ?? null;
    if ($expected !== null && ctype_digit((string)$expected) && (int)$expected !== $n) { @unlink($part); dav_end(400, "The file did not arrive whole.\n"); }
    return [$part, $n];
}

/** The properties of a path: [[namespace, name] => inner XML]. */
function dav_props(array $segs, array $n): array
{
    $folder = dav_is_folder($n);
    $name = $segs ? end($segs) : 'SavDrive';
    $p = [];
    $d = 'DAV:';
    $p["$d displayname"] = x($name);
    $p["$d resourcetype"] = $folder ? '<d:collection/>' : '';
    $p["$d supportedlock"] = '<d:lockentry><d:lockscope><d:exclusive/></d:lockscope><d:locktype><d:write/></d:locktype></d:lockentry><d:lockentry><d:lockscope><d:shared/></d:lockscope><d:locktype><d:write/></d:locktype></d:lockentry>';
    $p["$d lockdiscovery"] = '';
    if ($n['kind'] === 'junk') {
        $j = dav_junk_get($segs);
        $p["$d getcontentlength"] = (string)(int)$j['size'];
        $p["$d getcontenttype"] = 'application/octet-stream';
        $p["$d getlastmodified"] = dav_date($j['updated_at']);
        $p["$d creationdate"] = dav_iso($j['updated_at']);
        $p["$d getetag"] = '"j' . substr(hash('sha256', (string)$j['data']), 0, 24) . '"';
        return $p;
    }
    if (isset($n['id'])) {
        $when = $n['kind'] === 'file' ? ($n['modified_at'] ?: $n['updated_at']) : $n['updated_at'];
        $p["$d getlastmodified"] = dav_date($when);
        $p["$d creationdate"] = dav_iso($n['created_at']);
        $p["$d getetag"] = '"' . ($n['bkey'] ?: $n['uid']) . '-' . (int)$n['size'] . '"';
    } else {
        $p["$d getlastmodified"] = dav_date(null);
    }
    if (!$folder) {
        $p["$d getcontentlength"] = (string)(int)$n['size'];
        $p["$d getcontenttype"] = x((string)($n['mime'] ?: 'application/octet-stream'));
    } elseif (!dav_slow_quota_client()) {
        [$used, $free] = dav_space();
        $p["$d quota-used-bytes"] = (string)$used;
        $p["$d quota-available-bytes"] = (string)$free;
    }
    return $p;
}

/** The properties asked in the body of a PROPFIND: null = all of them; ['names' => true] = only their names. */
function dav_asked(): ?array
{
    $body = (string)file_get_contents('php://input');
    if (trim($body) === '') return null;
    $doc = new DOMDocument();
    if (!@$doc->loadXML($body, LIBXML_NONET)) dav_end(400);
    $root = $doc->documentElement;
    foreach ($root->childNodes as $c) {
        if (!($c instanceof DOMElement)) continue;
        if ($c->localName === 'allprop') return null;
        if ($c->localName === 'propname') return ['names' => true];
        if ($c->localName === 'prop') {
            $out = [];
            foreach ($c->childNodes as $pp) if ($pp instanceof DOMElement) $out[] = [(string)$pp->namespaceURI, $pp->localName];
            return $out;
        }
    }
    return null;
}

/** One <d:response> of a multistatus. */
function dav_response(array $segs, array $n, ?array $asked): string
{
    $props = dav_props($segs, $n);
    $ok = '';
    $missing = '';
    $el = function (string $ns, string $name, string $inner): string {
        if ($ns === 'DAV:') return $inner === '' ? "<d:$name/>" : "<d:$name>$inner</d:$name>";
        $ns = x($ns);
        return $inner === '' ? "<x:$name xmlns:x=\"$ns\"/>" : "<x:$name xmlns:x=\"$ns\">$inner</x:$name>";
    };
    if ($asked === null || isset($asked['names'])) {
        foreach ($props as $k => $v) $ok .= $el('DAV:', substr($k, 5), isset($asked['names']) ? '' : $v);
    } else {
        foreach ($asked as [$ns, $name]) {
            $k = "$ns $name";
            if ($ns === 'DAV:' && array_key_exists($k, $props)) $ok .= $el($ns, $name, $props[$k]);
            else $missing .= $el($ns, $name, '');
        }
    }
    $out = '<d:response><d:href>' . x(dav_href($segs, dav_is_folder($n))) . '</d:href>';
    if ($ok !== '' || $missing === '') $out .= "<d:propstat><d:prop>$ok</d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat>";
    if ($missing !== '') $out .= "<d:propstat><d:prop>$missing</d:prop><d:status>HTTP/1.1 404 Not Found</d:status></d:propstat>";
    return $out . '</d:response>';
}

function dav_multistatus(string $inner): void
{
    dav_end(207, '<?xml version="1.0" encoding="utf-8"?>' . "\n" . '<d:multistatus xmlns:d="DAV:">' . $inner . '</d:multistatus>');
}

/** The children of a folder of the drive (null = My drive), without the ones in the trash. */
function dav_children(?int $pid): array
{
    global $UID;
    $st = db()->prepare('SELECT * FROM ' . t('nodes') . ' WHERE user_id = ? AND parent_id ' . ($pid === null ? 'IS NULL' : '= ' . $pid) . ' AND trashed_at IS NULL ORDER BY name');
    $st->execute([$UID]);
    return $st->fetchAll();
}

/** A copy of a file or of a folder with everything inside, into a folder (null = My drive), with this name. */
function dav_copy(array $src, ?int $to, string $name, bool $deep): void
{
    global $UID;
    $uid = new_uid();
    if ($src['kind'] === 'file') {
        $key = null;
        if ($src['bkey']) {
            $key = new_key();
            if (!@copy(blob_path($UID, (string)$src['bkey']), blob_path($UID, $key))) throw new RuntimeException('copy failed');
        }
        db()->prepare('INSERT INTO ' . t('nodes') . " (uid, user_id, parent_id, kind, name, mime, size, bkey, created_by, modified_at, created_at, updated_at) VALUES (?,?,?,'file',?,?,?,?,?,?,?,?)")
            ->execute([$uid, $UID, $to, $name, $src['mime'], $src['size'], $key, $UID, $src['modified_at'], now_utc(), now_utc()]);
        return;
    }
    db()->prepare('INSERT INTO ' . t('nodes') . " (uid, user_id, parent_id, kind, name, created_by, created_at, updated_at) VALUES (?,?,?,'folder',?,?,?,?)")
        ->execute([$uid, $UID, $to, $name, $UID, now_utc(), now_utc()]);
    if (!$deep) return;
    $id = (int)node_by_uid($uid)['id'];
    foreach (dav_children((int)$src['id']) as $c) dav_copy($c, $id, (string)$c['name'], true);
}

/** Bytes and number of the files and folders of a node with everything inside. */
function dav_weight(array $n): array
{
    global $UID;
    if ($n['kind'] === 'file') return [(int)$n['size'], 1];
    $ids = implode(',', subtree_ids($UID, (int)$n['id']));
    $st = db()->prepare('SELECT COALESCE(SUM(size), 0), COUNT(*) FROM ' . t('nodes') . " WHERE user_id = ? AND id IN ($ids) AND trashed_at IS NULL");
    $st->execute([$UID]);
    $r = $st->fetch(PDO::FETCH_NUM);
    return [(int)$r[0], (int)$r[1]];
}

/** The path of the Destination header (COPY, MOVE), on this same server. */
function dav_destination(): array
{
    $dest = (string)($_SERVER['HTTP_DESTINATION'] ?? '');
    if ($dest === '') dav_end(400);
    $host = parse_url($dest, PHP_URL_HOST);
    if ($host !== null && strcasecmp(preg_replace('/:\d+$/', '', (string)$_SERVER['HTTP_HOST']), (string)$host) !== 0) dav_end(502);
    $d = dav_segments((string)parse_url($dest, PHP_URL_PATH));
    if ($d === null || count($d) < 2 || strcasecmp($d[0], DAV_ROOT) !== 0) dav_end(403);
    return $d;
}

/** A name the drive can keep as it is (what a client writes for itself is kept aside, never here). */
function dav_name_ok(string $name): bool
{
    return trim($name) !== '' && !preg_match('/[\x00-\x1F\x7F\/\\\\]/u', $name) && mb_strlen($name) <= 255;
}

// ---------------------------------------------------------------- the methods

$node = dav_resolve($segs, $parent);
$name = $segs ? end($segs) : '';
$junk = count($segs) > 1 && dav_is_junk($name);

switch ($method) {
    case 'PROPFIND':
        if (!$node) dav_end(404);
        $asked = dav_asked();
        $depth = (string)($_SERVER['HTTP_DEPTH'] ?? '1') === '0' ? 0 : 1;
        $out = dav_response($segs, $node, $asked);
        if ($depth === 1 && dav_is_folder($node)) {
            if ($node['kind'] === 'top') $out .= dav_response([DAV_ROOT], ['kind' => 'root'], $asked);
            else foreach (dav_children(dav_pid($node)) as $c) $out .= dav_response(array_merge($segs, [(string)$c['name']]), $c, $asked);
        }
        dav_multistatus($out);

    case 'PROPPATCH':
        // accepted, nothing kept (the dates and the attributes of the files are the ones of SavDrive)
        if (!$node) dav_end(404);
        $names = '';
        $doc = new DOMDocument();
        if (@$doc->loadXML((string)file_get_contents('php://input'), LIBXML_NONET)) {
            foreach ($doc->getElementsByTagNameNS('DAV:', 'prop') as $prop) foreach ($prop->childNodes as $c) {
                if (!($c instanceof DOMElement)) continue;
                $names .= $c->namespaceURI === 'DAV:' ? '<d:' . $c->localName . '/>' : '<x:' . $c->localName . ' xmlns:x="' . x((string)$c->namespaceURI) . '"/>';
            }
        }
        dav_multistatus('<d:response><d:href>' . x(dav_href($segs, dav_is_folder($node))) . "</d:href><d:propstat><d:prop>$names</d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response>");

    case 'GET':
    case 'HEAD':
        if (!$node) dav_end(404);
        if ($node['kind'] === 'junk') {
            $j = dav_junk_get($segs);
            dav_end(200, (string)$j['data'], ['Content-Type' => 'application/octet-stream', 'Last-Modified' => dav_date($j['updated_at'])]);
        }
        if (dav_is_folder($node)) {
            // a browser at this address: what is in the folder, as links (nothing of the page can run)
            $rows = $node['kind'] === 'top' ? [['kind' => 'folder', 'name' => DAV_ROOT]] : dav_children(dav_pid($node));
            $li = '';
            foreach ($rows as $c) $li .= '<li><a href="' . x(dav_href(array_merge($segs, [(string)$c['name']]), $c['kind'] === 'folder')) . '">' . x((string)$c['name']) . ($c['kind'] === 'folder' ? '/' : '') . '</a></li>';
            header("Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'");
            dav_end(200, '<!doctype html><meta charset="utf-8"><title>SavDrive</title><body style="font:15px system-ui;margin:2rem"><h1>' . x($segs ? end($segs) : 'SavDrive') . '</h1><p>WebDAV of SavDrive: open this address in Finder (Go › Connect to Server) or another WebDAV app.</p><ul>' . $li . '</ul>', ['Content-Type' => 'text/html; charset=utf-8']);
        }
        if (!$node['bkey']) dav_end(200, '', ['Content-Type' => 'application/octet-stream']);
        header('ETag: "' . $node['bkey'] . '-' . (int)$node['size'] . '"');
        header('Last-Modified: ' . dav_date($node['modified_at'] ?: $node['updated_at']));
        // as a download (never shown as a page of this site), with the ranges a client asks
        stream_file(blob_path($UID, (string)$node['bkey']), (string)$node['name'], (string)$node['mime'], false);
        exit;

    case 'PUT':
        if ($parent === false || !dav_is_folder($parent) || ($parent['kind'] ?? '') === 'top') dav_end(409);
        if ($junk) {
            $data = (string)file_get_contents('php://input', false, null, 0, DAV_JUNK_MAX + 1);
            if (strlen($data) > DAV_JUNK_MAX) dav_end(507);
            dav_junk_put($segs, $data);
            dav_end($node ? 204 : 201);
        }
        if (!dav_name_ok($name)) dav_end(403);
        if ($node && $node['kind'] !== 'file') dav_end(405);
        [$used, $free] = dav_space();
        // the content it had stays as a version (lib/versions.php), unless saves close together only replace it
        $old = $node && version_folds($node, $UID, false) ? (int)$node['size'] : 0;
        $len = $_SERVER['HTTP_X_EXPECTED_ENTITY_LENGTH'] ?? ($_SERVER['CONTENT_LENGTH'] ?? null);
        if ($len !== null && ctype_digit((string)$len) && (int)$len > $free + $old) dav_end(507, "Not enough space in SavDrive.\n");
        $pid = dav_pid($parent);
        if (!$node && count_nodes($UID) >= MAX_NODES) dav_end(507, "Too many files in SavDrive.\n");
        [$part, $size] = dav_body_to_file($free + $old);
        $key = new_key();
        if (!@rename($part, blob_path($UID, $key))) { @unlink($part); throw new RuntimeException('cannot store the file'); }
        if ($node) {
            // the new content of the file: same id, name, folder, star and link (as an app of SavOffice saving back); the
            // content it had stays as a version (lib/versions.php)
            db()->beginTransaction();
            $st = db()->prepare('SELECT * FROM ' . t('nodes') . ' WHERE id = ? FOR UPDATE');
            $st->execute([$node['id']]);
            $gone = version_replace($st->fetch() ?: $node, $key, $size, $UID, false, ['mime' => guess_mime((string)$node['name'], (string)$node['mime']), 'modified_at' => null]);
            db()->commit();
            version_forget($UID, $gone);
            dav_end(204, '', ['ETag' => "\"$key-$size\""]);
        }
        if (($parent['kind'] ?? '') === 'folder' && dav_depth_of($parent) >= MAX_DEPTH + 1) { @unlink(blob_path($UID, $key)); dav_end(403); }
        db()->prepare('INSERT INTO ' . t('nodes') . " (uid, user_id, parent_id, kind, name, mime, size, bkey, created_by, created_at, updated_at) VALUES (?,?,?,'file',?,?,?,?,?,?,?)")
            ->execute([new_uid(), $UID, $pid, $name, guess_mime($name, ''), $size, $key, $UID, now_utc(), now_utc()]);
        dav_end(201, '', ['ETag' => "\"$key-$size\""]);

    case 'MKCOL':
        if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 0) dav_end(415);
        if ($node) dav_end(405);
        if ($parent === false || !dav_is_folder($parent) || $parent['kind'] === 'top') dav_end(409);
        if ($junk || !dav_name_ok($name)) dav_end(403);
        if (dav_depth_of($parent['kind'] === 'folder' ? $parent : null) >= MAX_DEPTH) dav_end(403);
        if (count_nodes($UID) >= MAX_NODES) dav_end(507);
        db()->prepare('INSERT INTO ' . t('nodes') . " (uid, user_id, parent_id, kind, name, created_by, created_at, updated_at) VALUES (?,?,?,'folder',?,?,?,?)")
            ->execute([new_uid(), $UID, dav_pid($parent), $name, $UID, now_utc(), now_utc()]);
        dav_end(201);

    case 'DELETE':
        if (!$node) { if ($junk) dav_end(204); dav_end(404); }
        if (in_array($node['kind'], ['top', 'root'], true)) dav_end(403);
        if ($node['kind'] === 'junk') { dav_junk_drop($segs); dav_end(204); }
        dav_trash($node);
        dav_junk_drop($segs);
        dav_end(204);

    case 'COPY':
    case 'MOVE':
        if (!$node) dav_end(404);
        if (in_array($node['kind'], ['top', 'root'], true)) dav_end(403);
        $dsegs = dav_destination();
        $dname = end($dsegs);
        $dnode = dav_resolve($dsegs, $dparent);
        if ($dparent === false || !dav_is_folder($dparent) || $dparent['kind'] === 'top') dav_end(409);
        $overwrite = strtoupper((string)($_SERVER['HTTP_OVERWRITE'] ?? 'T')) !== 'F';
        // what a client keeps for itself goes with it, aside
        if ($node['kind'] === 'junk') {
            if (!dav_is_junk($dname)) dav_end(403);
            if ($dnode && !$overwrite) dav_end(412);
            dav_junk_put($dsegs, (string)dav_junk_get($segs)['data']);
            if ($method === 'MOVE') dav_junk_drop($segs);
            dav_end($dnode ? 204 : 201);
        }
        if (dav_is_junk($dname) || !dav_name_ok($dname)) dav_end(403);
        $same = $dnode && isset($dnode['id']) && (int)$dnode['id'] === (int)$node['id']; // the same file with another case
        if ($dnode && !$same) {
            if (!$overwrite) dav_end(412);
            if (!isset($dnode['id'])) dav_end(403);
        }
        $toId = dav_pid($dparent);
        if ($node['kind'] === 'folder' && $toId !== null && in_array($toId, subtree_ids($UID, (int)$node['id']), true)) dav_end(403); // into itself
        if ($method === 'COPY') {
            [$bytes, $count] = dav_weight($node);
            [$used, $free] = dav_space();
            if ($bytes > $free) dav_end(507, "Not enough space in SavDrive.\n");
            if (count_nodes($UID) + $count > MAX_NODES) dav_end(507);
            if ($dnode && !$same) dav_trash($dnode);
            dav_copy($node, $toId, $dname, (string)($_SERVER['HTTP_DEPTH'] ?? 'infinity') !== '0');
        } else {
            if ($node['kind'] === 'folder' && dav_depth_of($dparent['kind'] === 'folder' ? $dparent : null) + 1 > MAX_DEPTH) dav_end(403);
            if ($dnode && !$same) dav_trash($dnode);
            db()->prepare('UPDATE ' . t('nodes') . ' SET parent_id = ?, name = ?, mime = ?, updated_at = ? WHERE id = ?')
                ->execute([$toId, $dname, $node['kind'] === 'file' ? guess_mime($dname, (string)$node['mime']) : '', now_utc(), $node['id']]);
            dav_junk_drop($segs);
        }
        dav_end($dnode && !$same ? 204 : 201);

    case 'LOCK':
        // given, never enforced: Finder writes only to what it locked; an address with nothing there becomes an empty file
        $created = false;
        if (!$node) {
            if ($parent === false || !dav_is_folder($parent) || $parent['kind'] === 'top') dav_end(409);
            if ($junk) dav_junk_put($segs, '');
            elseif (dav_name_ok($name)) db()->prepare('INSERT INTO ' . t('nodes') . " (uid, user_id, parent_id, kind, name, mime, size, bkey, created_by, created_at, updated_at) VALUES (?,?,?,'file',?,?,0,NULL,?,?,?)")
                ->execute([new_uid(), $UID, dav_pid($parent), $name, guess_mime($name, ''), $UID, now_utc(), now_utc()]);
            else dav_end(403);
            $created = true;
        }
        $owner = '';
        $body = (string)file_get_contents('php://input');
        $token = '';
        if (trim($body) !== '') {
            $doc = new DOMDocument();
            if (@$doc->loadXML($body, LIBXML_NONET)) foreach ($doc->getElementsByTagNameNS('DAV:', 'owner') as $o) foreach ($o->childNodes as $c) $owner .= $doc->saveXML($c);
        } elseif (preg_match('/<(opaquelocktoken:[^>]+)>/', (string)($_SERVER['HTTP_IF'] ?? ''), $m)) {
            $token = $m[1]; // a lock made longer: the same token
        }
        if ($token === '') {
            $h = bin2hex(random_bytes(16));
            $token = 'opaquelocktoken:' . substr($h, 0, 8) . '-' . substr($h, 8, 4) . '-' . substr($h, 12, 4) . '-' . substr($h, 16, 4) . '-' . substr($h, 20, 12);
        }
        $xml = '<?xml version="1.0" encoding="utf-8"?>' . "\n" . '<d:prop xmlns:d="DAV:"><d:lockdiscovery><d:activelock><d:locktype><d:write/></d:locktype><d:lockscope><d:exclusive/></d:lockscope>'
            . '<d:depth>' . ((string)($_SERVER['HTTP_DEPTH'] ?? '') === '0' ? '0' : 'infinity') . '</d:depth>' . ($owner !== '' ? "<d:owner>$owner</d:owner>" : '')
            . '<d:timeout>Second-3600</d:timeout><d:locktoken><d:href>' . x($token) . '</d:href></d:locktoken><d:lockroot><d:href>' . x(dav_href($segs, dav_is_folder($node))) . '</d:href></d:lockroot></d:activelock></d:lockdiscovery></d:prop>';
        dav_end($created ? 201 : 200, $xml, ['Lock-Token' => "<$token>"]);

    case 'UNLOCK':
        dav_end(204);

    default:
        dav_end(405, '', ['Allow' => DAV_ALLOW]);
}
