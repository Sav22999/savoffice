<?php
/**
 * The backups of the site, for the admin portal (/admin/): the masters of SavDrive (master_emails), signed in.
 * Here because the session of the suite reaches the paths of its apps; the work is in ../../cron/backup-lib.php and
 * backup-restore.php.  backups.php?r=<action>
 *
 *   GET  status         settings, the backup in progress (or the check by itself of what it made), every backup there
 *                       is (with its check), the history, the job
 *   POST backup.step    {force, full}: a step of a backup made now (force on the first call only; refused while
 *                       another one is in progress)
 *   POST backup.stop    stops the backup in progress (its unfinished files are deleted)
 *   POST backup.pause   pauses the backup in progress: nobody works on it until backup.resume (at the hour of the
 *                       next backup a paused one is discarded and the new one starts)
 *   POST backup.resume  it goes on from where it was
 *   POST verify.start   {files: [...]}: checks these backups (a job)
 *   POST restore.start  {stamp, what: db, db, safety} | {stamp, what: files, mode: repair|all}: a job (the site is in
 *                       maintenance until it ends)
 *   POST job.step       the next step of the job (also with its token alone, in X-Backup-Job: a restore of the accounts
 *                       signs everyone out)
 *   POST job.cancel     stops the job
 *   GET  maintenance.status  the maintenance alone (for Settings > Maintenance of the admin portal): its state, whether a
 *                       restore runs, its last changes
 *   POST maintenance    {on, until, note, force}: the maintenance of the site (until: when it ends by itself, Rome time;
 *                       force: off also while a restore runs)
 *   POST logout         signs out of SavOffice (here: it works during the maintenance too)
 *   POST maintenance.change   {until, note}: another end (empty: none) or message for the maintenance that runs
 *
 * POST is JSON with the X-CSRF-Token header (given by status). It passes the maintenance gate (../../include/
 * maintenance-gate.php): a restore runs with the site in maintenance.
 */

declare(strict_types=1);

require __DIR__ . '/../lib/bootstrap.php';
require_once dirname(__DIR__, 2) . '/cron/backup-lib.php';
require_once dirname(__DIR__, 2) . '/cron/backup-restore.php';
require_once dirname(__DIR__, 2) . '/identity/identity.php'; // ident_picture(): the picture of SavAccount, for the avatar of the page

header('X-Robots-Tag: noindex');
@ini_set('display_errors', '0');
date_default_timezone_set('Europe/Rome');

set_exception_handler(function (Throwable $e) {
    error_log('SavDrive backups: ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
    send_json(['ok' => false, 'error' => 'server', 'detail' => $e->getMessage()], 500); // only masters get this far
});

$r = (string)($_GET['r'] ?? '');
$cfg = backup_config();
$post = $_SERVER['REQUEST_METHOD'] === 'POST';
if ($post && stripos((string)($_SERVER['CONTENT_TYPE'] ?? ''), 'application/json') !== 0) fail('bad_request', 415);
if (!$post && !in_array($r, ['status', 'maintenance.status'], true)) fail('method_not_allowed', 405); // every change is a POST, with the CSRF token of the session

// who asks: a master signed in, or the token of the job in progress (for its steps only)
$work = null;
$byJob = false;
$token = (string)($_SERVER['HTTP_X_BACKUP_JOB'] ?? '');
if ($token !== '' && in_array($r, ['job.step', 'job.cancel'], true) && $post && !backup_problem($cfg)) {
    $work = backup_folders($cfg);
    $job = job_load($work);
    $byJob = $job && empty($job['over']) && hash_equals((string)($job['token'] ?? ''), hash('sha256', $token));
    $me = (string)($job['by'] ?? '');
}
if (!$byJob) { // the token of an older job: the session decides
    if (!credentials()) fail('not_installed', 503);
    $u = current_user();
    // signing out here, not with the API of SavDrive: that one waits while SavOffice is in maintenance, this one passes
    if ($r === 'logout' && $post) {
        if ($u) require_csrf($u);
        destroy_auth_session();
        send_json(['ok' => true]);
    }
    // nobody signed in: the page says how to sign in, which needs the key while SavOffice is in maintenance
    if (!$u || $u['status'] !== 'active') send_json(['ok' => false, 'error' => 'unauthorized', 'maintenance' => is_file(maint_flag())], 401);
    if (!is_master($u)) send_json(['ok' => false, 'error' => 'forbidden', 'me' => (string)$u['email'], 'csrf' => $u['csrf_token'] ?? null], 403); // who is signed in: to sign out
    if ($post) require_csrf($u);
    $me = (string)$u['email'];
}
if ($problem = backup_problem($cfg)) {
    if ($r === 'status' || $r === 'maintenance.status') send_json(['ok' => true, 'problem' => $problem, 'restoring' => false, 'history' => [], 'csrf' => $u['csrf_token'] ?? null, 'config' => public_config($cfg), 'maintenance' => maint_state($cfg)]);
    fail('not_configured', 503);
}
$work = $work ?? backup_folders($cfg);

/** The settings, as the page shows them. */
function public_config(array $cfg): array
{
    return ['dir' => $cfg['dir'], 'keep' => $cfg['keep'], 'files' => $cfg['files'], 'full_days' => $cfg['full_days'], 'full_keep' => $cfg['full_keep'],
        'hour' => $cfg['hour'], 'until' => $cfg['until'], 'seconds' => $cfg['seconds'], 'mbps' => $cfg['mbps'], 'password' => strlen($cfg['password']) >= 16];
}

/** How long a step may work: under the limit of the hosting, short enough for the page to show the progress. */
function step_time(float $want): void
{
    @set_time_limit(0);
    ignore_user_abort(true);
    $limit = (int)ini_get('max_execution_time');
    backup_deadline($limit > 0 ? min($want, max(5, $limit - 10)) : $want);
}

function body_json(): array
{
    $d = json_decode((string)file_get_contents('php://input'), true);
    return is_array($d) ? $d : [];
}

switch ($r) {
    case 'status':
        backup_site($work); // the address of the site, for the calls a backup makes to itself (the cron may have none)
        $s = load_state($work);
        $have = list_backups($cfg['dir']);
        $v = verified($cfg, $work);
        $meta = backup_meta($work);
        $sets = [];
        foreach ($have['db'] as $stamp => $files) {
            foreach ($files as $f => $bytes) {
                preg_match('/^db-(.*)-\d{4}-\d{2}-\d{2}-\d{4}\.sql\.gz\.enc$/', $f, $m);
                $sets[$stamp]['dbs'][] = ['name' => $m[1] ?? $f, 'file' => $f, 'bytes' => $bytes, 'check' => $v[$f] ?? null];
            }
        }
        foreach ($have['files'] as $stamp => $b) $sets[$stamp]['files'] = $b + ['check' => $v[$b['file']] ?? null, 'meta' => $meta[$b['file']] ?? null];
        // the backups that did not end (stopped, discarded, abandoned): listed too, with what of them is missing
        $ended = [];
        foreach (load_json("$work/ended.json", []) as $n) if (is_array($n) && !empty($n['stamp'])) {
            $ended[(string)$n['stamp']] = $n;
            $sets[(string)$n['stamp']] ??= [];
        }
        krsort($sets);
        $list = [];
        foreach ($sets as $stamp => $x) {
            // when it ended: the last of its files written (each one is renamed into place once complete)
            $end = 0;
            foreach ([...array_column($x['dbs'] ?? [], 'file'), ...(isset($x['files']) ? [$x['files']['file']] : [])] as $f) $end = max($end, (int)@filemtime($cfg['dir'] . "/$f"));
            $list[] = ['stamp' => $stamp, 'at' => stamp_time((string)$stamp), 'end' => $end ?: null, 'dbs' => $x['dbs'] ?? [], 'files' => $x['files'] ?? null, 'ended' => $ended[(string)$stamp] ?? null];
        }
        // the database names in the backups map back to the databases of today (for the restore)
        $names = [];
        foreach (find_databases() as $db) $names[db_file_name($db['name'])] = $db['name'];
        foreach ($list as &$x) foreach ($x['dbs'] as &$d) { $d['db'] = $names[$d['name']] ?? null; } unset($x, $d);
        $progress = static function (?array $p): ?array {
            if (!$p) return null;
            return array_intersect_key($p, array_flip(['stamp', 'since', 'moved', 'forced', 'kind', 'd', 'files_done', 'files_total', 'bytes_done', 'bytes_total', 'phase'])) + (isset($p['dbs']) ? ['of' => count($p['dbs'])] : []);
        };
        // the check by itself of the backups just made (backup_check_file): the one at work, how far, how many are left
        $checking = null;
        if (!$s['db'] && !$s['files'] && is_file(backup_check_file($work))) {
            $ac = load_json("$work/autocheck.json", []);
            $left = 0;
            foreach ($have['db'] as $files) foreach (array_keys($files) as $f) if (!isset($v[$f])) $left++;
            foreach ($have['files'] as $b) if (!isset($v[$b['file']])) $left++;
            if ($left) $checking = ['file' => $ac['file'] ?? null, 'done' => (int)($ac['done'] ?? 0), 'size' => (int)($ac['size'] ?? 0), 'left' => $left];
        }
        $free = @disk_free_space($cfg['dir']);
        send_json(['ok' => true, 'csrf' => $u['csrf_token'] ?? null, 'me' => $me, 'name' => (string)($u['name'] ?? ''), 'picture' => isset($u) ? ident_picture($u) : null, 'now' => time(),
            'config' => public_config($cfg), 'maintenance' => maint_state($cfg),
            'state' => ['db' => $progress($s['db']), 'files' => $progress($s['files']), 'last_db' => $s['last_db'], 'last_files' => $s['last_files'],
                'error' => $s['error'] ?? null, 'inside' => backup_in_window($cfg), 'next' => backup_next($cfg, $s),
                'paused' => ($s['db'] || $s['files']) && is_file(backup_pause_file($work)) ? load_json(backup_pause_file($work), []) + ['at' => 0] : null,
                'checking' => $checking],
            'backups' => $list, 'disk' => ['free' => $free === false ? null : (int)$free, 'total' => ($t = @disk_total_space($cfg['dir'])) === false ? null : (int)$t,
                'db' => array_sum(array_map('array_sum', $have['db'])), 'files' => array_sum(array_column($have['files'], 'bytes'))],
            'history' => array_slice(load_json("$work/history.json", []), 0, 30), 'job' => job_public(job_load($work))]);

    case 'backup.step':
        $b = body_json();
        step_time(20);
        $lock = backup_lock($work, 5);
        if (!$lock) send_json(['ok' => true, 'busy' => true]);
        $s = load_state($work);
        if (!empty($b['force']) && ($s['db'] || $s['files'])) send_json(['ok' => false, 'error' => 'going']); // one at a time: not a second next to it
        $res = backup_run($cfg, $work, !empty($b['force']), !empty($b['full']));
        $s = load_state($work);
        $going = (bool)($s['db'] || $s['files']);
        flock($lock, LOCK_UN);
        backup_chain($cfg, $work); // it (or the check of what it made) goes on on the server too, also once this page is closed
        send_json(['ok' => !empty($res['ok']), 'run' => $res, 'going' => $going, 'paused' => $going && is_file(backup_pause_file($work))]);

    case 'backup.stop':
        step_time(40);
        save_json(backup_stop_file($work), ['by' => $me, 'at' => time()]); // the call at work, if any, stops at its next step
        $lock = backup_lock($work, 30);
        if (!$lock) send_json(['ok' => true, 'stopped' => false]); // it is stopped by the next call
        send_json(['ok' => true, 'stopped' => backup_stop($cfg, $work, $me)]);

    case 'backup.pause':
        $s = load_state($work);
        if (!$s['db'] && !$s['files']) send_json(['ok' => true, 'paused' => false]);
        if (!is_file(backup_pause_file($work))) {
            save_json(backup_pause_file($work), ['by' => $me, 'at' => time()]); // the call at work, if any, stops at its next step
            backup_log($work, 'paused', ['by' => $me]);
        }
        send_json(['ok' => true, 'paused' => true]);

    case 'backup.resume':
        if (is_file(backup_pause_file($work))) {
            @unlink(backup_pause_file($work));
            backup_log($work, 'resumed', ['by' => $me]);
        }
        backup_chain($cfg, $work); // it moves again at once (the nightly one inside its hours)
        send_json(['ok' => true]);

    case 'verify.start':
        $b = body_json();
        $files = array_values(array_filter((array)($b['files'] ?? []), fn($f) => is_string($f) && preg_match('/^(db|files)-[A-Za-z0-9_.-]+\.(sql\.gz|tar)\.enc$/', $f) && is_file($cfg['dir'] . "/$f")));
        if (!$files) fail('not_found', 404);
        $total = array_sum(array_map(fn($f) => (int)filesize($cfg['dir'] . "/$f"), $files));
        try {
            $job = job_new($work, 'verify', ['files' => $files, 'i' => 0, 'done' => 0, 'total' => $total, 'phase' => 'verify', 'result' => []], $me);
        } catch (RuntimeException $e) {
            fail($e->getMessage() === 'busy' ? 'busy' : 'server', 409);
        }
        send_json(['ok' => true, 'job' => job_public($job)]);

    case 'restore.start':
        $b = body_json();
        if (($b['confirm'] ?? '') !== 'restore') fail('bad_request', 422);
        $lock = backup_lock($work, 5);
        if (!$lock) fail('busy', 409);
        $s = load_state($work);
        if ($s['db'] || $s['files']) {
            if (empty($b['stop_backup'])) fail('backup_running', 409);
            foreach (glob($cfg['dir'] . '/*.part') ?: [] as $f) @unlink($f); // the backup in progress gives way to the restore
            $s['db'] = $s['files'] = null;
            save_state($work, $s);
        }
        try {
            $job = restore_start($cfg, $work, $b, $me);
        } catch (RuntimeException $e) {
            $m = $e->getMessage();
            if ($m === 'busy') fail('busy', 409);
            if ($m === 'not_found') fail('not_found', 404);
            throw $e;
        }
        send_json(['ok' => true, 'job' => job_public($job)]);

    case 'job.step':
        step_time(15);
        $lock = backup_lock($work, 5);
        if (!$lock) send_json(['ok' => true, 'busy' => true, 'job' => job_public(job_load($work))]);
        $job = job_step($cfg, $work, job_load($work));
        send_json(['ok' => true, 'job' => job_public($job)]);

    case 'job.cancel':
        $lock = backup_lock($work, 20);
        if (!$lock) fail('busy', 409);
        $job = job_load($work);
        if ($job && empty($job['over'])) {
            // a file left half-way goes; what was restored stays restored
            if (!empty($job['cur']['out']['path'])) @unlink($job['cur']['out']['path'] . '.restoring');
            if (!empty($job['safety']['dbs'])) foreach ($job['safety']['dbs'] as $d) @unlink($cfg['dir'] . '/' . $d['out'] . '.part');
            backup_log($work, $job['kind'] . '_stopped', ['by' => $me]);
            job_finish($work, $job, false, 'stopped');
        }
        send_json(['ok' => true, 'job' => job_public($job)]);

    case 'maintenance.status': // the maintenance alone, for Settings > Maintenance of the admin portal (lighter than status)
        $job = job_load($work);
        $maint = array_values(array_filter(load_json("$work/history.json", []), static fn($e) => is_array($e) && str_starts_with((string)($e['what'] ?? ''), 'maintenance_')));
        send_json(['ok' => true, 'csrf' => $u['csrf_token'] ?? null, 'maintenance' => maint_state($cfg), 'history' => array_slice($maint, 0, 10),
            'restoring' => $job && empty($job['over']) && $job['kind'] === 'restore' && time() - (int)($job['seen'] ?? 0) < 3600]);

    case 'maintenance':
        $b = body_json();
        $until = null;
        if (!empty($b['on']) && !empty($b['until'])) { // a time of Rome, as the page writes it (2026-12-13T10:00)
            $until = strtotime(str_replace('T', ' ', (string)$b['until']));
            if (!$until || $until <= time() + 60) fail('until_past', 422);
        }
        $job = job_load($work);
        $restoring = $job && empty($job['over']) && $job['kind'] === 'restore' && time() - (int)($job['seen'] ?? 0) < 3600;
        // during a restore the site opens again only when asked on purpose (force): people may change what is being put back
        if (empty($b['on']) && $restoring && empty($b['force'])) fail('restore_running', 409);
        maint_set(!empty($b['on']), '', $until, (string)($b['note'] ?? ''));
        backup_log($work, !empty($b['on']) ? 'maintenance_on' : 'maintenance_off', ['by' => $me] + ($until ? ['until' => $until] : []) + (empty($b['on']) && $restoring ? ['forced' => true] : []));
        send_json(['ok' => true, 'maintenance' => maint_state($cfg)]);

    case 'maintenance.change':
        $b = body_json();
        $until = null;
        if (!empty($b['until'])) { // a time of Rome, as the page writes it (2026-12-13T10:00); empty: no end
            $until = strtotime(str_replace('T', ' ', (string)$b['until']));
            if (!$until || $until <= time() + 60) fail('until_past', 422);
        }
        if (!maint_state($cfg)['on']) fail('not_on', 409);
        $job = job_load($work);
        if ($job && empty($job['over']) && $job['kind'] === 'restore' && time() - (int)($job['seen'] ?? 0) < 3600) fail('restore_running', 409); // it ends with the restore
        maint_change($until, array_key_exists('note', $b) ? (string)$b['note'] : null);
        backup_log($work, 'maintenance_changed', ['by' => $me, 'until' => $until]);
        send_json(['ok' => true, 'maintenance' => maint_state($cfg)]);

    default:
        fail('not_found', 404);
}
