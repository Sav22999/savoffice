<?php
/**
 * Backups of the site: every database and every file of SavOffice, encrypted. See README.md («Backups») and
 * backup-lib.php, which holds how they are made.
 *
 * Every day from backup_hour (03:00, Rome time) a new backup starts: the databases, then the files (a full copy every
 * backup_full_days, otherwise only the files new or changed). It works for at most backup_seconds per call, then asks
 * for the next call at once (backup_chain), no faster than backup_mbps, and only until backup_until (02:00, an hour
 * before the next one): what is left goes on the next night. It is one of the jobs of savoffice-checks.php (every 30
 * minutes, which also takes it up again if a call is lost): nothing else to schedule. Once a backup is complete, what it
 * made is checked at once by itself, call after call (once: decrypted and read to its end, as Check in the portal does);
 * the older backups not checked yet are checked in the same hours. The admin portal
 * (/admin/) shows them, checks them and restores them.
 *
 *   URL:          https://www.savoffice.eu/cron/backup.php?key=SECRET_KEY  (&force=1: start a new backup now, at any hour;
 *                 &full=1: with a full copy of the files; a backup in progress calls itself again, &chain=N, until it
 *                 is complete: see backup_chain)
 *   Command line: php backup.php [--force] [--full]
 *
 * cron/credentials.php: backup_password (required, at least 16 characters: without it nothing is backed up; lose it and
 * the backups cannot be opened), backup_dir (default cron/backups/; better a folder outside the site), backup_keep (7
 * database backups), backup_files (true: the files too), backup_full_days (7), backup_full_keep (2 chains),
 * backup_hour (3), backup_until (2; null: no limit), backup_seconds (200), backup_mbps (20; 0: no limit).
 */

declare(strict_types=1);

require_once __DIR__ . '/backup-lib.php';
require_once __DIR__ . '/backup-restore.php'; // auto_check: every new backup is checked by itself

header('Content-Type: application/json');
header('X-Robots-Tag: noindex, nofollow');
date_default_timezone_set('Europe/Rome');

function finish_backup(int $status, array $body): void
{
    http_response_code($status);
    echo json_encode($body, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES) . "\n";
    exit($status === 200 ? 0 : 1);
}

$cfg = backup_config();
if (PHP_SAPI !== 'cli') {
    $key = (string)($cfg['cron']['cron_key'] ?? '');
    if (strlen($key) < 32) finish_backup(503, ['error' => 'cron_key is not configured']);
    if (!hash_equals($key, (string)($_GET['key'] ?? ''))) finish_backup(403, ['error' => 'forbidden']);
}
if ($problem = backup_problem($cfg)) finish_backup(503, ['error' => $problem]);
$cli = PHP_SAPI === 'cli';
$force = $cli ? in_array('--force', $argv ?? [], true) : !empty($_GET['force']);
$full = $cli ? in_array('--full', $argv ?? [], true) : !empty($_GET['full']);
$chain = $cli ? 0 : max(0, (int)($_GET['chain'] ?? 0)); // the call in a row of a backup in progress (backup_chain)

@set_time_limit(0);
ignore_user_abort(true);
$seconds = $cfg['seconds'];
$limit = (int)ini_get('max_execution_time');
if ($limit > 0) $seconds = min($seconds, max(10, $limit - 10)); // when the hosting does not let the limit go
backup_deadline($seconds);

try {
    $work = backup_folders($cfg);
} catch (Throwable $e) {
    finish_backup(500, ['error' => $e->getMessage()]);
}
$lock = backup_lock($work);
if (!$lock) finish_backup(200, ['ok' => true, 'skipped' => 'still running']);

try {
    $r = backup_run($cfg, $work, $force, $full, true);
} catch (Throwable $e) {
    error_log('Backup failed: ' . $e->getMessage());
    finish_backup(500, ['ok' => false, 'error' => $e->getMessage()]);
}
if (isset($r['skipped'])) finish_backup(200, $r);
if (in_array($r['phase'] ?? '', ['db', 'files', 'checking'], true)) {
    flock($lock, LOCK_UN); // the next call can take it at once
    backup_chain($cfg, $work, $chain); // it (or the check of what it made) goes on at once, not at the next run of the cron
    finish_backup(200, $r);
}

$s = load_state($work);
$have = list_backups($cfg['dir']);
$mb = static fn(array $sizes) => round(array_sum($sizes) / 1048576, 1);
finish_backup(empty($r['ok']) ? 500 : 200, $r + [
    'last' => ['db' => $s['last_db'] ? date('Y-m-d H:i', (int)$s['last_db']) : null, 'files' => $s['last_files'] ? date('Y-m-d H:i', (int)$s['last_files']) : null],
    'next' => date('Y-m-d H:i', backup_next($cfg, $s)),
    'kept' => ['db' => array_keys($have['db']), 'files' => array_map(fn($b) => $b['file'], array_values($have['files']))],
    'mb' => ['db' => $mb(array_map('array_sum', $have['db'])), 'files' => $mb(array_column($have['files'], 'bytes'))],
]);
