<?php
/**
 * SavCalendar — calendars, events, subscriptions, the feed, and what comes from SavSchedules, SavNewsletters and SavTasks.
 *
 * Who may change what: the events of one's own calendars (kind local). The events of a subscription are a copy of the
 * calendar somewhere else (read again every few hours) and the items of SavSchedules are the polls and the slots
 * themselves: both are read-only here, and the app says why and where they can be changed.
 */

declare(strict_types=1);

const CAL_COLORS = ['#c93a2f', '#c4461c', '#a16207', '#0e7b58', '#0b7685', '#1f56d1', '#6a2cf0', '#c2307a', '#4a5875', '#7a5c3e'];
const SUB_REFRESH_MINUTES = 180;       // a subscription is read again after this long (when somebody looks at it)
const SCH_COLORS = ['blue' => '#1f56d1', 'violet' => '#6a2cf0', 'green' => '#0e7b58', 'coral' => '#c4461c', 'amber' => '#a16207', 'pink' => '#c2307a', 'teal' => '#0b7685', 'slate' => '#4a5875'];

function new_code(string $table, string $col): string
{
    $abc = 'abcdefghijkmnpqrstuvwxyz23456789';
    do {
        $p = '';
        for ($i = 0; $i < 10; $i++) $p .= $abc[random_int(0, strlen($abc) - 1)];
    } while (q('SELECT 1 FROM ' . t($table) . " WHERE $col = ?", [$p])->fetchColumn());
    return $p;
}

function valid_code($v): string
{
    return is_string($v) && preg_match('/^[a-z0-9]{10}$/', $v) ? $v : '';
}

function valid_color($v, string $default = ''): string
{
    return is_string($v) && preg_match('/^#[0-9a-f]{6}$/i', $v) ? strtolower($v) : $default;
}

function valid_tz($v, string $default = 'UTC'): string
{
    return is_string($v) && in_array($v, timezone_identifiers_list(), true) ? $v : $default;
}

// ------------------------------------------------------------------ profile

/** The settings of the calendar of an account (created the first time): its own calendar comes with it. */
function profile(array $u, string $tz = 'UTC'): array
{
    $p = q('SELECT * FROM ' . t('cal_profiles') . ' WHERE user_id = ?', [$u['id']])->fetch();
    if (!$p) {
        q('INSERT IGNORE INTO ' . t('cal_profiles') . ' (user_id, prefs, created_at) VALUES (?,?,?)', [$u['id'], json_out(['tz' => valid_tz($tz)]), now_utc()]);
        if (!q('SELECT 1 FROM ' . t('cal_calendars') . ' WHERE user_id = ?', [$u['id']])->fetchColumn()) {
            q('INSERT INTO ' . t('cal_calendars') . ' (cid, user_id, kind, name, color, tz, position, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?)',
                [new_code('cal_calendars', 'cid'), $u['id'], 'local', $u['ui_lang'] === 'it' ? 'Personale' : 'Personal', CAL_COLORS[0], valid_tz($tz), 0, now_utc(), now_utc()]);
        }
        $p = q('SELECT * FROM ' . t('cal_profiles') . ' WHERE user_id = ?', [$u['id']])->fetch();
    }
    return $p;
}

function profile_prefs(array $p): array
{
    $x = json_decode((string)($p['prefs'] ?? ''), true);
    return is_array($x) ? $x : [];
}

// ------------------------------------------------------------------ calendars

function calendars_of(int $uid): array
{
    return q('SELECT * FROM ' . t('cal_calendars') . ' WHERE user_id = ? ORDER BY kind, position, id', [$uid])->fetchAll();
}

function calendar_of(array $u, $cid): ?array
{
    $cid = valid_code($cid);
    if ($cid === '') return null;
    $c = q('SELECT * FROM ' . t('cal_calendars') . ' WHERE cid = ? AND user_id = ?', [$cid, $u['id']])->fetch();
    return $c ?: null;
}

/**
 * Who is changing things in this request (the account of the API, of a device): the events keep who made them and who
 * changed them last, and «Add only» lets a person change the events they made themselves.
 */
function cal_actor(?int $set = null): ?int
{
    static $id = null;
    if ($set !== null) $id = $set;
    return $id;
}

/** The name of an account (or its address), remembered for the request. */
function user_name_of(?int $id): ?string
{
    static $memo = [];
    if (!$id) return null;
    if (!array_key_exists($id, $memo)) {
        $r = q('SELECT name, email FROM ' . t('users') . ' WHERE id = ?', [$id])->fetch();
        $memo[$id] = $r ? ($r['name'] !== '' ? $r['name'] : $r['email']) : null;
    }
    return $memo[$id];
}

function feed_url(string $token): string
{
    return app_url() . 'feed/' . $token . '.ics';
}

function out_calendar(array $c): array
{
    $n = (int)q('SELECT COUNT(*) FROM ' . t('cal_events') . ' WHERE calendar_id = ?', [$c['id']])->fetchColumn();
    if (isset($c['share_role'])) {
        // a calendar somebody shared with this account: their name, its colour and visibility as this person chose them.
        // role: view, comment (view, and the comments), add (new events, and changes to the ones this person made) or
        // edit; until: the end of the writing; cm: what the person does with the comments (lib/people.php, cal_comment_role)
        return [
            'id' => $c['cid'], 'kind' => 'shared', 'role' => ($c['share_given'] ?? '') === 'comment' ? 'comment' : $c['share_role'], 'cm' => cal_comment_role($c), 'owner' => $c['owner_name'] ?: $c['owner_email'], 'ownerEmail' => $c['owner_email'],
            'name' => $c['name'], 'color' => $c['share_color'] ?: $c['color'], 'descr' => $c['descr'], 'tz' => $c['tz'],
            'visible' => (bool)$c['share_visible'], 'events' => $n, 'url' => null, 'refreshed' => null, 'error' => null, 'feed' => null,
            'readOnly' => $c['share_role'] === 'view', 'until' => iso($c['share_until'] ?? null), 'version' => (int)($c['version'] ?? 1),
        ];
    }
    $local = $c['kind'] === 'local';
    return [
        'id' => $c['cid'], 'kind' => $c['kind'], 'name' => $c['name'], 'color' => $c['color'], 'descr' => $c['descr'], 'tz' => $c['tz'],
        'visible' => (bool)$c['visible'], 'events' => $n,
        'url' => $c['kind'] === 'sub' ? $c['url'] : null,
        'refreshed' => iso($c['refreshed_at']), 'error' => $c['fetch_error'] ?: null,
        'feed' => $c['feed_token'] ? feed_url($c['feed_token']) : null,
        'readOnly' => $c['kind'] === 'sub', 'version' => (int)($c['version'] ?? 1),
        'shares' => $shares = $local ? (int)q('SELECT COUNT(*) FROM ' . t('cal_shares') . ' WHERE calendar_id = ?', [$c['id']])->fetchColumn() : 0,
        // comments on its events: only while it is shared with somebody
        'cm' => $shares ? 'owner' : null,
        // the link of the calendar (anyone with it, with its permission) and, when the administrators suspended it, why
        'link' => $local && ($c['link_role'] ?? 'none') !== 'none' && !empty($c['link_token']) ? $c['link_role'] : null,
        'suspended' => $local ? cal_suspension('calendar', (int)$c['id']) : null,
    ];
}

// ------------------------------------------------------------------ events

/** An event as the app sees it ($guests: the people invited to it, when it has any). */
function out_event(array $e, array $c, ?array $guests = null): array
{
    // «Add only»: the events this person made can still be changed by them, the others not
    $view = $c['kind'] === 'sub' || (isset($c['share_role']) && ($c['share_role'] === 'view' || ($c['share_role'] === 'add' && (int)($e['created_by'] ?? 0) !== (int)($c['viewer_id'] ?? -1))));
    $by = isset($e['updated_by']) ? (int)$e['updated_by'] : 0;
    return [
        'id' => $e['eid'], 'cal' => $c['cid'], 'uid' => $e['uid'], 'title' => $e['title'], 'descr' => (string)$e['descr'], 'place' => $e['place'], 'url' => $e['url'],
        'allDay' => (bool)$e['all_day'],
        'start' => $e['all_day'] ? substr($e['starts_at'], 0, 10) : iso($e['starts_at']),
        'end' => $e['all_day'] ? substr($e['ends_at'], 0, 10) : iso($e['ends_at']),
        'tz' => $e['tz'], 'rrule' => $e['rrule'], 'exdates' => json_decode((string)($e['exdates'] ?? '[]'), true) ?: [],
        'recurId' => $e['recur_id'] ? ($e['all_day'] ? substr($e['recur_id'], 0, 10) : iso($e['recur_id'])) : null,
        'status' => $e['status'], 'busy' => (bool)$e['busy'], 'color' => $e['color'] ?: null,
        'readOnly' => $view, 'why' => $view ? ($c['kind'] === 'sub' ? 'sub' : (($c['share_role'] ?? '') === 'add' ? 'add' : 'shared')) : null,
        'updated' => iso($e['updated_at']),
        // the version the change of a person starts from (a change of an older one is refused), and who changed it last
        'version' => (int)($e['version'] ?? 1), 'by' => $by && $by !== (int)($c['viewer_id'] ?? $c['user_id']) ? user_name_of($by) : null,
    ] + ($guests ? ['guests' => $guests] : []) + (!empty($e['cm']) ? ['cm' => (int)$e['cm']] : []) + (!empty($e['suspended']) ? ['suspended' => $e['suspended']] : []);
}

/**
 * The events of some calendars that may touch [from, to): single events in the range, repetitions that start before
 * its end and do not end before its start, and the changed occurrences whose original time is in the range.
 */
function events_between(array $cals, string $from, string $to): array
{
    if (!$cals) return [];
    $byId = [];
    foreach ($cals as $c) $byId[(int)$c['id']] = $c;
    $in = implode(',', array_keys($byId));
    $rows = q('SELECT * FROM ' . t('cal_events') . " WHERE calendar_id IN ($in) AND (
            (rrule = '' AND starts_at < ? AND ends_at > ?) OR (rrule = '' AND starts_at = ends_at AND starts_at >= ? AND starts_at < ?)
            OR (rrule <> '' AND starts_at < ? AND (rrule_until IS NULL OR rrule_until >= ?))
            OR (recur_id IS NOT NULL AND recur_id < ? AND recur_id >= ?)
        ) ORDER BY starts_at LIMIT 8000", [$to, $from, $from, $to, $to, $from, $to, gmdate('Y-m-d H:i:s', strtotime($from . ' UTC') - 86400 * 2)])->fetchAll();
    $guests = guests_by_event(array_keys($byId));
    // an event the administrators suspended: only its owner sees it (with why); for the others it is not there
    $hidden = cal_hidden_events(array_keys($byId));
    // the threads still open on each event (the mark of the comments), in the calendars of one's own and shared ones
    $open = cal_comments_open(array_keys(array_filter($byId, fn($c) => $c['kind'] === 'local')));
    $out = [];
    foreach ($rows as $e) {
        $c = $byId[(int)$e['calendar_id']];
        $s = $hidden[$e['calendar_id'] . ' ' . $e['uid']] ?? null;
        if ($s && isset($c['share_role'])) continue;
        if ($s) $e['suspended'] = $s;
        $e['cm'] = $open[$e['calendar_id'] . ' ' . $e['eid']] ?? 0;
        $out[] = out_event($e, $c, $guests[$e['calendar_id'] . ' ' . $e['uid']] ?? null);
    }
    return $out;
}

// ------------------------------------------------------------------ reports and suspension (../../identity/moderation.php)

/** The suspension of a calendar or an event (['note', 'at']) or null; null too before the moderation tables exist. */
function cal_suspension(string $kind, int $id): ?array
{
    if (!function_exists('mod_suspension')) return null;
    return mod_suspension($kind, $id);
}

/**
 * The suspended events of some calendars: [calendar_id . ' ' . uid => ['note', 'at']]. An event is suspended by the id of
 * one of its rows (the one reported): the whole series goes with it.
 */
function cal_hidden_events(array $calIds): array
{
    if (!$calIds || !function_exists('mod_t')) return [];
    try {
        $rows = q('SELECT e.calendar_id, e.uid, s.note, s.created_at FROM ' . mod_t('suspended') . ' s JOIN ' . t('cal_events') . " e ON e.id = s.content_id
            WHERE s.kind = 'event' AND e.calendar_id IN (" . implode(',', array_map('intval', $calIds)) . ')')->fetchAll();
    } catch (PDOException $e) {
        return [];
    }
    $out = [];
    foreach ($rows as $r) $out[$r['calendar_id'] . ' ' . $r['uid']] = ['note' => (string)$r['note'], 'at' => iso($r['created_at'])];
    return $out;
}

/** Whether a series is suspended (by any of its rows). */
function cal_event_suspended(int $calId, string $uid): bool
{
    return isset(cal_hidden_events([$calId])[$calId . ' ' . $uid]);
}

/** A row of cal_events from what the app sends (null when the times are not valid). */
function clean_event(array $b, string $defTz): ?array
{
    $all = !empty($b['allDay']);
    $tz = valid_tz($b['tz'] ?? '', $defTz);
    if ($all) {
        $a = is_string($b['start'] ?? null) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $b['start']) ? $b['start'] : null;
        $z = is_string($b['end'] ?? null) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $b['end']) ? $b['end'] : null;
        if (!$a || !strtotime($a)) return null;
        if (!$z || $z <= $a) $z = gmdate('Y-m-d', strtotime($a . ' UTC') + 86400);
        $start = $a . ' 00:00:00';
        $end = $z . ' 00:00:00';
    } else {
        $start = utc_time($b['start'] ?? null);
        $end = utc_time($b['end'] ?? null);
        if (!$start) return null;
        if (!$end || $end < $start) $end = $start;
    }
    if (strtotime($end) - strtotime($start) > 366 * 86400) return null;
    $rrule = clean_rrule((string)($b['rrule'] ?? ''));
    $ex = [];
    foreach ((array)($b['exdates'] ?? []) as $x) {
        if (!is_string($x)) continue;
        if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $x)) $ex[] = $x;
        elseif ($t = utc_time($x)) $ex[] = gmdate('Y-m-d\TH:i:s\Z', strtotime($t . ' UTC'));
        if (count($ex) >= 500) break;
    }
    $url = s($b, 'url', 500);
    return [
        'title' => s($b, 'title', 255), 'descr' => multiline($b, 'descr', 8000), 'place' => s($b, 'place', 255),
        'url' => preg_match('~^https?://~i', $url) ? $url : '',
        'all_day' => $all ? 1 : 0, 'starts_at' => $start, 'ends_at' => $end, 'tz' => $tz,
        'rrule' => $rrule, 'rrule_until' => $rrule ? rrule_until($rrule, $tz) : null, 'exdates' => array_values(array_unique($ex)),
        'status' => in_array($b['status'] ?? '', ['tentative', 'cancelled'], true) ? $b['status'] : 'confirmed',
        'busy' => array_key_exists('busy', $b) ? (!empty($b['busy']) ? 1 : 0) : 1,
        'color' => valid_color($b['color'] ?? ''),
    ];
}

function insert_event(int $calId, array $e, string $uid, ?string $recurId = null): string
{
    $eid = new_code('cal_events', 'eid');
    q('INSERT INTO ' . t('cal_events') . ' (eid, calendar_id, uid, recur_id, title, descr, place, url, all_day, starts_at, ends_at, tz, rrule, rrule_until, exdates, status, busy, color, created_by, updated_by, created_at, updated_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', [$eid, $calId, $uid, $recurId, $e['title'], $e['descr'], $e['place'], $e['url'], $e['all_day'], $e['starts_at'], $e['ends_at'], $e['tz'],
        $e['rrule'], $e['rrule'] ? ($e['rrule_until'] ?? rrule_until($e['rrule'], $e['tz'])) : null, json_out($e['exdates'] ?? []), $e['status'], $e['busy'], $e['color'] ?? '', cal_actor(), cal_actor(), now_utc(), now_utc()]);
    return $eid;
}

function update_event(int $id, array $e): void
{
    // version + 1: whoever started from the old one is told, instead of writing over this change
    q('UPDATE ' . t('cal_events') . ' SET title = ?, descr = ?, place = ?, url = ?, all_day = ?, starts_at = ?, ends_at = ?, tz = ?, rrule = ?, rrule_until = ?, exdates = ?, status = ?, busy = ?, color = ?, updated_at = ?, version = version + 1, updated_by = COALESCE(?, updated_by) WHERE id = ?',
        [$e['title'], $e['descr'], $e['place'], $e['url'], $e['all_day'], $e['starts_at'], $e['ends_at'], $e['tz'], $e['rrule'], $e['rrule'] ? ($e['rrule_until'] ?? rrule_until($e['rrule'], $e['tz'])) : null,
            json_out($e['exdates'] ?? []), $e['status'], $e['busy'], $e['color'] ?? '', now_utc(), cal_actor(), $id]);
}

function new_uid(): string
{
    return bin2hex(random_bytes(12)) . '@savcalendar';
}

/**
 * Events of a file into a calendar of one's own. An event with a UID that the calendar already has is updated (the same
 * file imported twice does not double it). Returns [added, updated].
 */
function import_events(array $cal, array $events): array
{
    $added = $updated = 0;
    $left = MAX_EVENTS - (int)q('SELECT COUNT(*) FROM ' . t('cal_events') . ' WHERE calendar_id = ?', [$cal['id']])->fetchColumn();
    foreach ($events as $e) {
        $e['rrule_until'] = $e['rrule'] ? rrule_until($e['rrule'], $e['tz']) : null;
        $have = q('SELECT id FROM ' . t('cal_events') . ' WHERE calendar_id = ? AND uid = ? AND ' . ($e['recur_id'] ? 'recur_id = ?' : 'recur_id IS NULL'), array_merge([$cal['id'], $e['uid']], $e['recur_id'] ? [$e['recur_id']] : []))->fetchColumn();
        if ($have) {
            update_event((int)$have, $e);
            $updated++;
        } elseif ($left-- > 0) {
            insert_event((int)$cal['id'], $e, $e['uid'], $e['recur_id']);
            $added++;
        }
    }
    return [$added, $updated];
}

/** A subscription read again: its events are replaced by the ones of the file (in one transaction). */
function refresh_subscription(array $c, bool $force = false): array
{
    $r = fetch_calendar($c['url'], $force ? '' : $c['etag'], $force ? '' : $c['last_modified']);
    if (!$r['ok']) {
        q('UPDATE ' . t('cal_calendars') . ' SET refreshed_at = ?, fetch_error = ? WHERE id = ?', [now_utc(), $r['error'], $c['id']]);
        return ['ok' => false, 'error' => $r['error']];
    }
    if (!empty($r['same'])) {
        q('UPDATE ' . t('cal_calendars') . " SET refreshed_at = ?, fetch_error = '' WHERE id = ?", [now_utc(), $c['id']]);
        return ['ok' => true];
    }
    try {
        $ics = ics_parse($r['body'], $c['tz']);
    } catch (Throwable $e) {
        q('UPDATE ' . t('cal_calendars') . ' SET refreshed_at = ?, fetch_error = ? WHERE id = ?', [now_utc(), 'sub_not_ics', $c['id']]);
        return ['ok' => false, 'error' => 'sub_not_ics'];
    }
    db()->beginTransaction();
    q('DELETE FROM ' . t('cal_events') . ' WHERE calendar_id = ?', [$c['id']]);
    foreach ($ics['events'] as $e) {
        $e['rrule_until'] = $e['rrule'] ? rrule_until($e['rrule'], $e['tz']) : null;
        insert_event((int)$c['id'], $e, $e['uid'], $e['recur_id']);
    }
    q('UPDATE ' . t('cal_calendars') . " SET refreshed_at = ?, fetch_error = '', etag = ?, last_modified = ?, tz = ? WHERE id = ?", [now_utc(), $r['etag'], $r['modified'], valid_tz($ics['tz'], $c['tz']), $c['id']]);
    db()->commit();
    return ['ok' => true, 'name' => $ics['name'], 'count' => count($ics['events'])];
}

/** The subscriptions of an account not read for a while are read again (at most two per request, so it stays quick). */
function refresh_due(int $uid): void
{
    $due = q('SELECT * FROM ' . t('cal_calendars') . " WHERE user_id = ? AND kind = 'sub' AND (refreshed_at IS NULL OR refreshed_at < ?) ORDER BY refreshed_at LIMIT 2",
        [$uid, gmdate('Y-m-d H:i:s', time() - SUB_REFRESH_MINUTES * 60)])->fetchAll();
    foreach ($due as $c) {
        try {
            refresh_subscription($c);
        } catch (Throwable $e) {
            if (db()->inTransaction()) db()->rollBack();
            error_log('SavCalendar refresh: ' . $e->getMessage());
        }
    }
}

// ------------------------------------------------------------------ SavSchedules

/**
 * What SavSchedules puts in the calendar of an account, in [from, to):
 *   own polls: the date chosen (final) or, while they are open, the dates proposed (proposal) when $proposals;
 *   own sheets of slots: every slot, with how many places are taken (slot);
 *   answers given with the account: the places taken (booked) and the date chosen for a poll answered (gfinal), or the
 *   dates said yes to while it is open (voted) when $proposals.
 * Every item is read-only here: `why` says the reason, `link` opens it in SavSchedules.
 */
function schedule_items(array $u, string $from, string $to, bool $proposals): array
{
    $sch = rtrim(dirname(rtrim(app_url(), '/')), '/') . '/savschedules/';
    $dayFrom = substr($from, 0, 10);
    $dayTo = substr($to, 0, 10);
    $range = '((o.day IS NOT NULL AND o.day >= ? AND o.day <= ?) OR (o.starts_at < ? AND COALESCE(o.ends_at, o.starts_at) >= ?))';
    $args = [$dayFrom, $dayTo, $to, gmdate('Y-m-d H:i:s', strtotime($from . ' UTC') - 3600)];
    $out = [];
    $item = function (array $s, array $o, string $why, array $extra = []) use (&$out, $sch) {
        $set = settings_of($s);
        $day = $o['day'];
        $end = $day ? gmdate('Y-m-d', strtotime($day . ' UTC') + 86400) : iso($o['ends_at'] ?: gmdate('Y-m-d H:i:s', strtotime($o['starts_at'] . ' UTC') + 3600));
        $owner = in_array($why, ['final', 'proposal', 'slot'], true);
        $out[] = array_merge([
            'id' => 'sch-' . $s['pid'] . '-' . $o['id'], 'source' => 'schedules', 'pid' => $s['pid'], 'kind' => $s['kind'],
            'title' => $s['title'] . ($o['label'] !== '' ? ' · ' . $o['label'] : ''), 'place' => $s['place'], 'descr' => (string)$s['descr'],
            'allDay' => (bool)$day, 'start' => $day ?: iso($o['starts_at']), 'end' => $end, 'tz' => $set['tz'],
            'color' => SCH_COLORS[$set['color']] ?? valid_color($set['color'], SCH_COLORS['blue']), 'readOnly' => true, 'why' => $why,
            'status' => in_array($why, ['proposal', 'voted'], true) ? 'tentative' : 'confirmed', 'busy' => !in_array($why, ['proposal', 'slot'], true),
            'link' => $sch . ($owner ? '#/r/' : '#/s/') . $s['pid'],
            'closed' => is_closed($s),
        ], $extra);
    };
    // own schedules
    $rows = q('SELECT s.*, o.id oid, o.starts_at, o.ends_at, o.day, o.label, o.capacity,
            (SELECT COUNT(*) FROM ' . t('choices') . ' c WHERE c.option_id = o.id AND c.value = 2) yes
        FROM ' . t('schedules') . ' s JOIN ' . t('options') . ' o ON o.schedule_id = s.id
        WHERE s.owner_id = ? AND s.deleted_at IS NULL AND s.status <> \'suspended\' AND ' . $range . ' ORDER BY o.starts_at, o.day LIMIT 3000', array_merge([$u['id']], $args))->fetchAll();
    foreach ($rows as $r) {
        $o = ['id' => $r['oid'], 'starts_at' => $r['starts_at'], 'ends_at' => $r['ends_at'], 'day' => $r['day'], 'label' => $r['label']];
        if ($r['kind'] === 'slots') $item($r, $o, 'slot', ['taken' => (int)$r['yes'], 'capacity' => (int)$r['capacity'], 'busy' => (int)$r['yes'] > 0]);
        elseif ($r['final_option_id'] !== null) { if ((int)$r['final_option_id'] === (int)$r['oid']) $item($r, $o, 'final', ['yes' => (int)$r['yes']]); }
        elseif ($proposals && !is_closed($r)) $item($r, $o, 'proposal', ['yes' => (int)$r['yes']]);
    }
    // answers given with this account (to the schedules of other people)
    $rows = q('SELECT s.*, own.name owner_name, o.id oid, o.starts_at, o.ends_at, o.day, o.label, c.value
        FROM ' . t('responses') . ' r JOIN ' . t('schedules') . ' s ON s.id = r.schedule_id JOIN ' . t('users') . ' own ON own.id = s.owner_id
        JOIN ' . t('options') . ' o ON o.schedule_id = s.id LEFT JOIN ' . t('choices') . ' c ON c.response_id = r.id AND c.option_id = o.id
        WHERE r.user_id = ? AND s.owner_id <> ? AND s.deleted_at IS NULL AND s.status <> \'suspended\' AND ' . $range . ' LIMIT 3000', array_merge([$u['id'], $u['id']], $args))->fetchAll();
    foreach ($rows as $r) {
        $o = ['id' => $r['oid'], 'starts_at' => $r['starts_at'], 'ends_at' => $r['ends_at'], 'day' => $r['day'], 'label' => $r['label']];
        $v = (int)($r['value'] ?? 0);
        if ($r['kind'] === 'slots') { if ($v === 2) $item($r, $o, 'booked', ['owner' => $r['owner_name']]); }
        elseif ($r['final_option_id'] !== null) { if ((int)$r['final_option_id'] === (int)$r['oid']) $item($r, $o, 'gfinal', ['owner' => $r['owner_name'], 'mine' => $v]); }
        elseif ($proposals && $v > 0 && !is_closed($r)) $item($r, $o, 'voted', ['owner' => $r['owner_name'], 'mine' => $v]);
    }
    return $out;
}

// ------------------------------------------------------------------ SavNewsletters

/**
 * The newsletters of the groups the account belongs to in SavNewsletters (its own database: savnewsletters/lib/calendar.php
 * reads it and answers [] when it cannot). Only for a confirmed address: otherwise anyone could register the address of
 * somebody else and see their newsletters. Read-only, never in the feed (unsent newsletters are internal to the group).
 */
function newsletter_items(array $u, string $from, string $to, array $prefs): array
{
    if (($prefs['newsletters'] ?? true) === false || empty($u['email_verified_at'])) return [];
    $f = dirname(__DIR__, 2) . '/savnewsletters/lib/calendar.php';
    if (!is_file($f)) return [];
    try {
        require_once $f;
        if (!function_exists('savnewsletters_calendar_items')) return [];
        $items = savnewsletters_calendar_items((string)$u['email'], $from, $to, rtrim(dirname(rtrim(app_url(), '/')), '/') . '/savnewsletters/');
        return is_array($items) ? array_values(array_filter($items, 'is_array')) : [];
    } catch (Throwable $e) {
        error_log('SavCalendar newsletters: ' . $e->getMessage());
        return [];
    }
}

// ------------------------------------------------------------------ SavTasks

/**
 * The tasks of the account in SavTasks (the same database: its tables sch_task_*) that touch [from, to): a whole day, 30
 * minutes from its time, or every day from its start day to its due day. Done ones too (done: true). Read-only here, never in the feed: a task is something to
 * do, not a time when one is busy. The app ticks them through the API of SavTasks itself (same session). [] when SavTasks
 * never ran on this database.
 */
function task_items(array $u, string $from, string $to, array $prefs): array
{
    if (($prefs['tasks'] ?? true) === false) return [];
    $tasks = rtrim(dirname(rtrim(app_url(), '/')), '/') . '/savtasks/';
    try {
        // i.*: start_date exists from version 2 of SavTasks on (a database not migrated yet still answers)
        $rows = q('SELECT i.*, l.name list_name, l.color FROM ' . t('task_items') . ' i
            JOIN ' . t('task_lists') . ' l ON l.id = i.list_id WHERE l.user_id = ? AND l.archived = 0' . task_alive() . ' AND i.due_date IS NOT NULL AND i.due_date >= ? AND i.due_date <= ? ORDER BY i.due_date, i.due_time LIMIT 3000',
            [$u['id'], gmdate('Y-m-d', strtotime($from . ' UTC') - 86400), gmdate('Y-m-d', strtotime($to . ' UTC') + 400 * 86400)])->fetchAll();
    } catch (PDOException $e) {
        return [];
    }
    $out = [];
    foreach ($rows as $r) {
        if ($r['done_at'] !== null && ($prefs['tasksDone'] ?? true) === false) continue;
        $start = $r['start_date'] ?? null;
        $lastDay = gmdate('Y-m-d', strtotime($to . ' UTC') + 86400);
        if (($start ?? $r['due_date']) > $lastDay) continue; // starts after the range
        $timed = !$start && $r['due_time'] !== null && $r['due_at'] !== null; // a task over several days is shown as whole days
        $out[] = [
            'id' => 'task-' . $r['tid'], 'source' => 'tasks', 'tid' => $r['tid'], 'title' => $r['title'], 'descr' => (string)$r['notes'], 'place' => '', 'list' => $r['list_name'],
            'allDay' => !$timed, 'start' => $timed ? iso($r['due_at']) : ($start ?? $r['due_date']), 'end' => $timed ? iso(gmdate('Y-m-d H:i:s', strtotime($r['due_at'] . ' UTC') + 1800)) : gmdate('Y-m-d', strtotime($r['due_date'] . ' UTC') + 86400),
            'tz' => $r['tz'], 'color' => $r['color'], 'readOnly' => true, 'why' => $r['done_at'] ? 'task_done' : 'task', 'done' => $r['done_at'] !== null, 'priority' => (int)$r['priority'], 'repeats' => $r['rrule'] !== '',
            'status' => 'confirmed', 'busy' => false, 'link' => $tasks . '#/t/' . $r['tid'],
        ];
    }
    return $out;
}

/** " AND i.deleted_at IS NULL AND l.deleted_at IS NULL" once SavTasks has its trash (schema 5: tasks and lists in the trash are left out), else ''. */
function task_alive(): string
{
    static $has = null;
    if ($has === null) {
        try { $has = (bool)q('SHOW COLUMNS FROM ' . t('task_items') . " LIKE 'deleted_at'")->fetch(); } catch (PDOException $e) { $has = false; }
    }
    return $has ? ' AND i.deleted_at IS NULL AND l.deleted_at IS NULL' : '';
}

// ------------------------------------------------------------------ SavForms

/** " AND deleted_at IS NULL" once SavForms has its trash (schema 2: forms in the trash are left out), else ''. */
function form_alive(): string
{
    static $has = null;
    if ($has === null) {
        try { $has = (bool)q('SHOW COLUMNS FROM ' . t('form_forms') . " LIKE 'deleted_at'")->fetch(); } catch (PDOException $e) { $has = false; }
    }
    return $has ? ' AND deleted_at IS NULL' : '';
}

/**
 * The deadlines of the forms of the account in SavForms (the same database: its table sch_form_forms) in [from, to): 30
 * minutes from the moment the form closes, in the colour of the form. Only forms whose owner keeps the deadline in the
 * calendar (in_calendar) and not archived. Read-only here, never in the feed. [] when SavForms never ran on this database.
 */
function form_items(array $u, string $from, string $to, array $prefs): array
{
    if (($prefs['forms'] ?? true) === false) return [];
    $forms = rtrim(dirname(rtrim(app_url(), '/')), '/') . '/savforms/';
    try {
        $rows = q('SELECT fid, title, descr, closes_at, tz, theme, accepting, responses FROM ' . t('form_forms') . '
            WHERE user_id = ? AND in_calendar = 1 AND archived = 0' . form_alive() . ' AND closes_at IS NOT NULL AND closes_at >= ? AND closes_at < ? ORDER BY closes_at LIMIT 1000', [$u['id'], $from, $to])->fetchAll();
    } catch (PDOException $e) {
        return [];
    }
    $out = [];
    foreach ($rows as $r) {
        $theme = json_decode((string)$r['theme'], true) ?: [];
        $color = is_string($theme['color'] ?? null) && preg_match('/^#[0-9a-f]{6}$/i', $theme['color']) ? $theme['color'] : '#86329e';
        $out[] = [
            'id' => 'form-' . $r['fid'], 'source' => 'forms', 'fid' => $r['fid'], 'title' => $r['title'] !== '' ? $r['title'] : '…', 'descr' => mb_substr((string)$r['descr'], 0, 500), 'place' => '',
            'allDay' => false, 'start' => iso($r['closes_at']), 'end' => iso(gmdate('Y-m-d H:i:s', strtotime($r['closes_at'] . ' UTC') + 1800)), 'tz' => $r['tz'], 'color' => $color,
            'readOnly' => true, 'why' => 'form', 'answers' => (int)$r['responses'], 'accepting' => (bool)$r['accepting'], 'status' => 'confirmed', 'busy' => false, 'link' => $forms . '#/r/' . $r['fid'],
        ];
    }
    return $out;
}

// ------------------------------------------------------------------ SavClasses

/** Whether the account is in a class of SavClasses (the layer of its assignments is shown only then). */
function in_classes(int $uid): bool
{
    try {
        return (bool)q('SELECT 1 FROM ' . t('cls_members') . ' WHERE user_id = ? LIMIT 1', [$uid])->fetchColumn();
    } catch (PDOException $e) {
        return false;
    }
}

/**
 * The due moments of the assignments of the classes of the account in SavClasses (the same database: its tables
 * sch_cls_*) in [from, to): the 30 minutes up to the due moment (an assignment due at 23:59 stays on its day), in the colour of the class, for its teachers and its
 * students (a student sees whether it is handed in). Classes archived are left out. Read-only here, never in the feed.
 * [] when SavClasses never ran on this database.
 */
function class_items(array $u, string $from, string $to, array $prefs): array
{
    if (($prefs['classes'] ?? true) === false) return [];
    $classes = rtrim(dirname(rtrim(app_url(), '/')), '/') . '/savclasses/';
    // a student does not see an assignment that is not open yet, nor one closed and hidden (savclasses/lib/classes.php
    // post_hidden); before SavClasses has these columns (its schema 3), every assignment shows
    $shown = "(m.role = 'teacher' OR p.force_state = 'open' OR (p.force_state = 'closed' AND p.after_close = 'readonly')
        OR (p.force_state IS NULL AND (p.opens_at IS NULL OR p.opens_at <= UTC_TIMESTAMP()) AND (p.after_close = 'readonly' OR p.closes_at IS NULL OR p.closes_at > UTC_TIMESTAMP())))";
    $rows = null;
    foreach ([[$shown, ', p.wtype'], ['1 = 1', '']] as [$cond, $more]) {
        try {
            $rows = q('SELECT p.pid, p.title, p.body, p.due_at, p.points' . $more . ', c.name AS class_name, c.color, m.role, s.state FROM ' . t('cls_posts') . ' p
                JOIN ' . t('cls_classes') . ' c ON c.id = p.class_id JOIN ' . t('cls_members') . ' m ON m.class_id = c.id AND m.user_id = ?
                LEFT JOIN ' . t('cls_submissions') . " s ON s.post_id = p.id AND s.student_id = m.user_id
                WHERE p.kind = 'work' AND c.archived_at IS NULL AND p.due_at >= ? AND p.due_at < ? AND $cond ORDER BY p.due_at LIMIT 1000", [$u['id'], $from, $to])->fetchAll();
            break;
        } catch (PDOException $e) {
            if ($e->getCode() !== '42S22') return []; // not an unknown column: SavClasses never ran here
        }
    }
    if ($rows === null) return [];
    // a written test, an exercise, an oral test, a project: its name before the title
    $types = ($u['ui_lang'] ?? '') === 'it' ? ['test' => 'Verifica scritta', 'exercise' => 'Esercitazione', 'oral' => 'Interrogazione', 'project' => 'Progetto']
        : ['test' => 'Written test', 'exercise' => 'Exercise', 'oral' => 'Oral test', 'project' => 'Project'];
    $out = [];
    foreach ($rows as $r) {
        $color = preg_match('/^#[0-9a-f]{6}$/i', (string)$r['color']) ? $r['color'] : '#2f7a4c';
        if (isset($r['wtype'], $types[$r['wtype']])) $r['title'] = $types[$r['wtype']] . ': ' . $r['title'];
        $out[] = [
            'id' => 'class-' . $r['pid'], 'source' => 'classes', 'pid' => $r['pid'], 'title' => $r['title'] !== '' ? $r['title'] : '…', 'descr' => mb_substr((string)$r['body'], 0, 500), 'place' => '',
            'class' => $r['class_name'], 'allDay' => false, 'start' => iso(gmdate('Y-m-d H:i:s', strtotime($r['due_at'] . ' UTC') - 1800)), 'end' => iso($r['due_at']), 'color' => $color,
            'readOnly' => true, 'why' => 'class_work', 'teacher' => $r['role'] === 'teacher', 'handed' => $r['role'] === 'student' && in_array($r['state'], ['handed_in', 'returned'], true),
            'status' => 'confirmed', 'busy' => false, 'link' => $classes . '#/w/' . $r['pid'],
        ];
    }
    return $out;
}

// ------------------------------------------------------------------ SavInvites

/** Whether the account has invitations of SavInvites (its own, answered with the account, or of which it is a co-host): the layer is shown only then. */
function in_invites(int $uid): bool
{
    try {
        return (bool)q('SELECT 1 FROM ' . t('inv_events') . " WHERE user_id = ? AND status <> 'draft' AND deleted_at IS NULL LIMIT 1", [$uid])->fetchColumn()
            || (bool)q('SELECT 1 FROM ' . t('inv_guests') . ' g JOIN ' . t('inv_events') . " e ON e.id = g.event_id WHERE g.user_id = ? AND g.answer IN ('yes','maybe','wait') AND e.deleted_at IS NULL LIMIT 1", [$uid])->fetchColumn()
            || (invite_cohosts() && (bool)q('SELECT 1 FROM ' . t('inv_shares') . ' s JOIN ' . t('inv_events') . " e ON e.id = s.event_id WHERE s.user_id = ? AND e.status <> 'draft' AND e.deleted_at IS NULL LIMIT 1", [$uid])->fetchColumn());
    } catch (PDOException $e) {
        return false;
    }
}

/** Whether SavInvites has its co-hosts (its schema 4: the table inv_shares). */
function invite_cohosts(): bool
{
    static $has = null;
    if ($has === null) {
        try { q('SELECT 1 FROM ' . t('inv_shares') . ' LIMIT 0'); $has = true; } catch (PDOException $e) { $has = false; }
    }
    return $has;
}

/**
 * The events of SavInvites in [from, to) (the same database: its tables sch_inv_*): the ones the account sends (not the
 * drafts nor those in its trash, and only those it keeps in SavCalendar), the ones of which it is a co-host (not drafts;
 * not while suspended), and the ones it answered yes, maybe or from the waiting list while signed in. From the start to the end (three hours when it has none), in the colour of the invitation. Read-only here,
 * never in the feed. [] when SavInvites never ran on this database.
 */
function invite_items(array $u, string $from, string $to, array $prefs): array
{
    if (($prefs['invites'] ?? true) === false) return [];
    $app = rtrim(dirname(rtrim(app_url(), '/')), '/') . '/savinvites/';
    try {
        // a co-host (SavInvites schema 4) sees it as a host, while the access lasts and it is not suspended
        $co = invite_cohosts();
        $coSel = $co ? ', (SELECT 1 FROM ' . t('inv_shares') . ' s WHERE s.event_id = e.id AND s.user_id = ? AND (s.ends_at IS NULL OR s.ends_at > UTC_TIMESTAMP())) AS cohost' : ', NULL AS cohost';
        $rows = q('SELECT * FROM (SELECT e.eid, e.title, e.descr, e.place, e.address, e.starts_at, e.ends_at, e.theme, e.status, e.yes_n, e.heads, e.user_id, e.in_calendar, g.answer' . $coSel . ' FROM ' . t('inv_events') . ' e
            LEFT JOIN ' . t('inv_guests') . " g ON g.event_id = e.id AND g.user_id = ? AND e.user_id <> ?
            WHERE e.status <> 'draft' AND e.deleted_at IS NULL AND e.starts_at IS NOT NULL AND e.starts_at < ? AND COALESCE(e.ends_at, e.starts_at + INTERVAL 3 HOUR) > ?) x
            WHERE (x.user_id = ? AND x.in_calendar = 1) OR x.answer IN ('yes','maybe','wait') OR x.cohost = 1
            ORDER BY x.starts_at LIMIT 500", array_merge($co ? [$u['id']] : [], [$u['id'], $u['id'], $to, $from, $u['id']]))->fetchAll();
    } catch (PDOException $e) {
        return [];
    }
    // a suspended invitation is the owner's only (the table of suspensions is made when first needed)
    if (array_filter(array_column($rows, 'cohost'))) {
        try {
            $sus = array_flip(array_map('strval', q('SELECT e.eid FROM ' . t('inv_suspended') . ' x JOIN ' . t('inv_events') . " e ON e.id = x.content_id WHERE x.kind = 'event'")->fetchAll(PDO::FETCH_COLUMN)));
            $rows = array_values(array_filter($rows, fn($r) => empty($r['cohost']) || (int)$r['user_id'] === (int)$u['id'] || $r['answer'] !== null || !isset($sus[$r['eid']])));
        } catch (PDOException $e) {
        }
    }
    $out = [];
    foreach ($rows as $r) {
        $th = json_decode((string)$r['theme'], true) ?: [];
        $color = preg_match('/^#[0-9a-f]{6}$/i', (string)($th['color'] ?? '')) ? $th['color'] : '#b4566a';
        $host = (int)$r['user_id'] === (int)$u['id'] || !empty($r['cohost']);
        $end = $r['ends_at'] ?: gmdate('Y-m-d H:i:s', strtotime($r['starts_at'] . ' UTC') + 3 * 3600);
        $out[] = [
            'id' => 'invite-' . $r['eid'], 'source' => 'invites', 'eid' => $r['eid'], 'title' => ($r['status'] === 'cancelled' ? '✕ ' : '') . ($r['title'] !== '' ? $r['title'] : '…'),
            'descr' => mb_substr((string)$r['descr'], 0, 500), 'place' => trim($r['place'] . ($r['place'] !== '' && $r['address'] !== '' ? ', ' : '') . $r['address']),
            'allDay' => false, 'start' => iso($r['starts_at']), 'end' => iso($end), 'color' => $color, 'readOnly' => true, 'why' => 'invite',
            'host' => $host, 'answer' => $host ? null : $r['answer'], 'coming' => $host ? (int)$r['heads'] : null, 'cancelled' => $r['status'] === 'cancelled',
            'status' => $r['status'] === 'cancelled' ? 'cancelled' : ($host || $r['answer'] === 'yes' ? 'confirmed' : 'tentative'), 'busy' => $host || $r['answer'] === 'yes',
            'link' => $app . ($host ? '#/g/' : '#/i/') . $r['eid'],
        ];
    }
    return $out;
}

// ------------------------------------------------------------------ SavTrackers

/** Whether the account has trackers of SavTrackers with a date (the layer is shown only then). */
function in_trackers(int $uid): bool
{
    try {
        foreach (q('SELECT fields, settings FROM ' . t('tracker_trackers') . ' WHERE owner_id = ?' . trk_alive() . ' LIMIT 200', [$uid])->fetchAll() as $r) if (tracker_date_field($r)) return true;
    } catch (PDOException $e) {
    }
    return false;
}

/** " AND deleted_at IS NULL" once SavTrackers has its trash (schema 2: trackers and items in the trash are left out), else ''. */
function trk_alive(string $alias = ''): string
{
    static $has = null;
    if ($has === null) {
        try { $has = (bool)q('SHOW COLUMNS FROM ' . t('tracker_items') . " LIKE 'deleted_at'")->fetch(); } catch (PDOException $e) { $has = false; }
    }
    return $has ? ' AND ' . $alias . 'deleted_at IS NULL' : '';
}

/** The field of a tracker that dates its items: the one chosen in its settings, else its first date or period. [key, type] or null. */
function tracker_date_field(array $tr): ?array
{
    $fields = json_decode((string)$tr['fields'], true) ?: [];
    $want = (string)((json_decode((string)$tr['settings'], true) ?: [])['date'] ?? '');
    $ok = fn($f) => is_array($f) && in_array($f['type'] ?? '', ['date', 'period'], true) && preg_match('/^[A-Za-z0-9_]{1,40}$/', (string)($f['k'] ?? ''));
    foreach ($fields as $f) if ($ok($f) && $want !== '' && $f['k'] === $want) return [$f['k'], $f['type']];
    foreach ($fields as $f) if ($ok($f)) return [$f['k'], $f['type']];
    return null;
}

/**
 * The items of the trackers of the account in SavTrackers (the same database: its tables sch_tracker_*; not those in its
 * trash, nor the items of a tracker in the trash) in [from, to):
 * each on the date of its tracker (a day, or a period over its days), whole days, in the colour of the tracker. Only the
 * date is read from each item (JSON_EXTRACT; the whole item where the database cannot). Read-only here, never in the
 * feed. [] when SavTrackers never ran on this database.
 */
function tracker_items(array $u, string $from, string $to, array $prefs): array
{
    if (($prefs['trackers'] ?? true) === false) return [];
    $app = rtrim(dirname(rtrim(app_url(), '/')), '/') . '/savtrackers/';
    try {
        $trackers = q('SELECT id, tkid, name, icon, color, fields, settings FROM ' . t('tracker_trackers') . ' WHERE owner_id = ?' . trk_alive() . ' LIMIT 200', [$u['id']])->fetchAll();
    } catch (PDOException $e) {
        return [];
    }
    $f0 = substr($from, 0, 10);
    $t0 = substr($to, 0, 10);
    $out = [];
    foreach ($trackers as $tr) {
        if (!($df = tracker_date_field($tr))) continue;
        [$k, $type] = $df;
        try {
            $rows = q('SELECT iid, title, JSON_EXTRACT(data, ?) AS v FROM ' . t('tracker_items') . ' WHERE tracker_id = ?' . trk_alive() . ' AND JSON_EXTRACT(data, ?) IS NOT NULL LIMIT 5000', ['$."' . $k . '"', $tr['id'], '$."' . $k . '"'])->fetchAll();
        } catch (PDOException $e) {
            $rows = array_map(fn($r) => ['iid' => $r['iid'], 'title' => $r['title'], 'v' => json_encode((json_decode((string)$r['data'], true) ?: [])[$k] ?? null)],
                q('SELECT iid, title, data FROM ' . t('tracker_items') . ' WHERE tracker_id = ?' . trk_alive() . ' LIMIT 5000', [$tr['id']])->fetchAll());
        }
        $color = preg_match('/^#[0-9a-f]{6}$/i', (string)$tr['color']) ? $tr['color'] : '#a8284f';
        foreach ($rows as $r) {
            $v = json_decode((string)$r['v'], true);
            $s = $type === 'date' ? $v : ($v['s'] ?? null);
            $e = $type === 'date' ? $v : (($v['e'] ?? '') ?: $s);
            if (!is_string($s) || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $s) || !is_string($e) || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $e)) continue;
            if ($e < $s) $e = $s;
            if ($s >= $t0 || $e < $f0) continue;
            $out[] = [
                'id' => 'trk-' . $r['iid'], 'source' => 'trackers', 'iid' => $r['iid'], 'title' => $r['title'] !== '' ? $r['title'] : '…', 'tracker' => $tr['name'], 'descr' => '', 'place' => '',
                'allDay' => true, 'start' => $s, 'end' => gmdate('Y-m-d', strtotime($e . ' UTC') + 86400), 'color' => $color, 'readOnly' => true, 'why' => 'tracker',
                'status' => 'confirmed', 'busy' => false, 'link' => $app . '#/t/' . $tr['tkid'] . '/i/' . $r['iid'],
            ];
            if (count($out) >= 2000) return $out;
        }
    }
    return $out;
}

// ------------------------------------------------------------------ SavContacts

/**
 * The birthdays of the contacts of the account in SavContacts (the same database: its table sch_con_contacts) in
 * [from, to): whole days, every year, with the age they turn when the year of birth is known (a 29 February falls on the
 * 28th in the other years). Read-only here, never in the feed. [] when SavContacts never ran on this database.
 */
function birthday_items(array $u, string $from, string $to, array $prefs): array
{
    if (($prefs['birthdays'] ?? true) === false) return [];
    $contacts = rtrim(dirname(rtrim(app_url(), '/')), '/') . '/savcontacts/';
    try {
        $rows = q('SELECT cid, prefix, first, middle, last, suffix, nickname, company, birthday FROM ' . t('con_contacts') . " WHERE user_id = ? AND deleted_at IS NULL AND birthday <> '' LIMIT 20000", [$u['id']])->fetchAll();
    } catch (PDOException $e) {
        return [];
    }
    $f = strtotime(substr($from, 0, 10) . ' UTC');
    $l = strtotime(substr($to, 0, 10) . ' UTC');
    $out = [];
    for ($y = (int)gmdate('Y', $f); $y <= (int)gmdate('Y', $l); $y++) {
        foreach ($rows as $r) {
            $b = (string)$r['birthday'];
            $m = (int)substr($b, -5, 2);
            $d = (int)substr($b, -2);
            if ($m < 1 || $m > 12 || $d < 1) continue;
            if (!checkdate($m, $d, $y)) $d = 28;
            $day = sprintf('%04d-%02d-%02d', $y, $m, $d);
            $t = strtotime($day . ' UTC');
            if ($t < $f || $t > $l) continue;
            $name = trim(preg_replace('/\s+/u', ' ', implode(' ', [$r['prefix'], $r['first'], $r['middle'], $r['last'], $r['suffix']])) ?? '') ?: ($r['nickname'] ?: $r['company']);
            $born = $b[0] === '-' ? null : (int)substr($b, 0, 4);
            $out[] = [
                'id' => 'bday-' . $r['cid'] . '-' . $y, 'source' => 'birthdays', 'cid' => $r['cid'], 'title' => $name, 'name' => $name, 'age' => $born ? $y - $born : null, 'descr' => '', 'place' => '',
                'allDay' => true, 'start' => $day, 'end' => gmdate('Y-m-d', $t + 86400), 'color' => '#4338ca', 'readOnly' => true, 'why' => 'birthday',
                'status' => 'confirmed', 'busy' => false, 'link' => $contacts . '#/c/' . $r['cid'],
            ];
        }
    }
    return $out;
}

/** For the feed: the same items as rows of cal_events (only what keeps one busy: dates chosen, places taken). */
function schedule_rows(array $u): array
{
    $items = schedule_items($u, gmdate('Y-m-d H:i:s', time() - 400 * 86400), gmdate('Y-m-d H:i:s', time() + 3 * 366 * 86400), false);
    $rows = [];
    foreach ($items as $i) {
        if ($i['why'] === 'slot' && empty($i['taken'])) continue;
        $all = $i['allDay'];
        $rows[] = [
            'uid' => $i['id'] . '@savschedules', 'title' => $i['title'] . ($i['why'] === 'slot' ? ' (' . $i['taken'] . '/' . $i['capacity'] . ')' : ''),
            'descr' => $i['descr'], 'place' => $i['place'], 'url' => '', 'link' => $i['link'], 'all_day' => $all ? 1 : 0,
            'starts_at' => $all ? $i['start'] . ' 00:00:00' : gmdate('Y-m-d H:i:s', strtotime($i['start'])),
            'ends_at' => $all ? $i['end'] . ' 00:00:00' : gmdate('Y-m-d H:i:s', strtotime($i['end'])),
            'tz' => $i['tz'], 'rrule' => '', 'exdates' => [], 'recur_id' => null, 'status' => 'confirmed', 'busy' => 1,
        ];
    }
    return $rows;
}

/** Rows of cal_events ready for ics_write(). $owner: the owner reads them, the suspended events included. */
function feed_rows(array $calIds, bool $owner = false): array
{
    if (!$calIds) return [];
    // the cancelled occurrences go too (STATUS:CANCELLED): they take that occurrence away in the other calendar
    $rows = q('SELECT * FROM ' . t('cal_events') . ' WHERE calendar_id IN (' . implode(',', array_map('intval', $calIds)) . ') ORDER BY recur_id IS NOT NULL, starts_at LIMIT 20000')->fetchAll();
    $hidden = $owner ? [] : cal_hidden_events($calIds);
    $out = [];
    foreach ($rows as $r) {
        if (isset($hidden[$r['calendar_id'] . ' ' . $r['uid']])) continue;
        $r['exdates'] = json_decode((string)($r['exdates'] ?? '[]'), true) ?: [];
        $out[] = $r;
    }
    return $out;
}

// ------------------------------------------------------------------ devices that sync (CalDAV, dav/index.php)

/** A password for a device: four groups of four letters and digits, easy to type on a phone (about 80 bits). */
function new_app_password(): string
{
    $abc = 'abcdefghjkmnpqrstuvwxyz23456789';
    $g = [];
    for ($i = 0; $i < 4; $i++) { $w = ''; for ($j = 0; $j < 4; $j++) $w .= $abc[random_int(0, strlen($abc) - 1)]; $g[] = $w; }
    return implode('-', $g);
}

/** The passwords of the devices of an account, without the passwords: name, when made, when last used. */
function app_passwords_of(int $uid): array
{
    return array_map(fn($r) => ['id' => (int)$r['id'], 'name' => $r['name'], 'created' => iso($r['created_at']), 'used' => iso($r['last_used_at'])],
        q('SELECT id, name, created_at, last_used_at FROM ' . t('cal_app_passwords') . ' WHERE user_id = ? ORDER BY id', [$uid])->fetchAll());
}

require_once __DIR__ . '/people.php';
// reports of calendars and events, and what the administrators suspend: the shared moderation of SavOffice, in tables of
// its own (sch_cal_reports, sch_cal_suspended, created when first needed)
require_once dirname(__DIR__, 2) . '/identity/moderation.php';
mod_setup('savcalendar', 'cal_');
