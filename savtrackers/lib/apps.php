<?php
/**
 * SavTrackers — what it writes into the other apps of SavOffice from the server (the same database, the same account):
 * an event of SavCalendar, made as SavTasks makes one from a task (../../savtasks/lib/tasks.php, task_to_event).
 */

declare(strict_types=1);

/** The tables of SavCalendar, made the first time if it never ran on this database. */
function ensure_cal_tables(): void
{
    $v = (int)db()->query('SELECT v FROM ' . t('meta') . " WHERE k = 'cal_schema_version'")->fetchColumn();
    if ($v >= 1) return;
    if (!defined('CAL_SCHEMA_VERSION')) define('CAL_SCHEMA_VERSION', 1);
    require_once dirname(__DIR__, 2) . '/savcalendar/lib/schema.php';
    install_cal_schema(db(), (string)config_value('prefix', 'sch_'));
}

/** A code of 10 letters and digits not used yet in a table of SavCalendar. */
function cal_code(string $table, string $col): string
{
    $abc = 'abcdefghijkmnpqrstuvwxyz23456789';
    do {
        $p = '';
        for ($i = 0; $i < 10; $i++) $p .= $abc[random_int(0, strlen($abc) - 1)];
    } while (q('SELECT 1 FROM ' . t($table) . " WHERE $col = ?", [$p])->fetchColumn());
    return $p;
}

/** An event of a whole day (or of several) in the default calendar of the account (the first one is made when there is none). */
function item_to_event(array $u, array $tracker, array $item, string $s, string $e, string $tz): array
{
    ensure_cal_tables();
    $tz = in_array($tz, timezone_identifiers_list(), true) ? $tz : 'UTC';
    $cals = q('SELECT id, cid, name FROM ' . t('cal_calendars') . " WHERE user_id = ? AND kind = 'local' ORDER BY position, id", [$u['id']])->fetchAll();
    if (!$cals) {
        q('INSERT IGNORE INTO ' . t('cal_profiles') . ' (user_id, prefs, created_at) VALUES (?,?,?)', [$u['id'], json_out(['tz' => $tz]), now_utc()]);
        q('INSERT INTO ' . t('cal_calendars') . ' (cid, user_id, kind, name, color, tz, position, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?)',
            [cal_code('cal_calendars', 'cid'), $u['id'], 'local', ($u['ui_lang'] ?? '') === 'it' ? 'Personale' : 'Personal', '#c93a2f', $tz, 0, now_utc(), now_utc()]);
        $cals = q('SELECT id, cid, name FROM ' . t('cal_calendars') . " WHERE user_id = ? AND kind = 'local' ORDER BY position, id", [$u['id']])->fetchAll();
    }
    $def = (json_decode((string)q('SELECT prefs FROM ' . t('cal_profiles') . ' WHERE user_id = ?', [$u['id']])->fetchColumn(), true) ?: [])['defaultCal'] ?? '';
    $cal = $cals[0];
    foreach ($cals as $c) if ($c['cid'] === $def) $cal = $c;
    $link = app_url() . '#/t/' . $tracker['tkid'] . '/i/' . $item['iid'];
    $eid = cal_code('cal_events', 'eid');
    q('INSERT INTO ' . t('cal_events') . ' (eid, calendar_id, uid, recur_id, title, descr, place, url, all_day, starts_at, ends_at, tz, rrule, rrule_until, exdates, status, busy, color, created_at, updated_at)
        VALUES (?,?,?,NULL,?,?,?,?,?,?,?,?,?,NULL,?,?,?,?,?,?)', [$eid, (int)$cal['id'], bin2hex(random_bytes(12)) . '@savtrackers', mb_substr($item['title'] !== '' ? $item['title'] : $tracker['name'], 0, 200),
        'SavTrackers · ' . $tracker['name'] . ': ' . $link, '', $link, 1, $s . ' 00:00:00', gmdate('Y-m-d', strtotime($e . ' UTC') + 86400) . ' 00:00:00', $tz, '', '[]', 'confirmed', 0, '', now_utc(), now_utc()]);
    return [$eid, $cal['name']];
}
