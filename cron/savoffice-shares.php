<?php
/**
 * SavOffice — sharing on a schedule: see README.md. Run by savoffice-checks.php every 30 minutes, once for each app that
 * shares with people (savoffice-shares.php?app=savdocuments, or --app=savdocuments from the command line).
 *
 * The people whose access starts get it (and the email of the sharing, if it was chosen), the people whose access ends
 * lose it (../identity/share-plans.php). Each app does the same at the start of every request of its own API, so this
 * job is only for the times nobody opens the app: the emails leave at most half an hour after the start.
 *
 * URL:          https://www.savoffice.eu/cron/savoffice-shares.php?key=SECRET_KEY&app=savdocuments
 * Command line: php savoffice-shares.php --app=savdocuments (no key needed)
 */

declare(strict_types=1);

/** The apps that share with people, and the libraries each needs (paths from the folder of the app). */
const SHARE_APPS = [
    'savdocuments' => ['lib/bootstrap.php', 'lib/docs.php'],
    'savbooks' => ['lib/bootstrap.php', 'lib/docs.php'],
    'savspreadsheets' => ['lib/bootstrap.php', 'lib/docs.php'],
    'savpresentations' => ['lib/bootstrap.php', 'lib/decks.php'],
    'savdrive' => ['lib/bootstrap.php'],
    'savcalendar' => ['lib/bootstrap.php', '../savschedules/lib/sched.php', 'lib/ics.php', 'lib/cal.php'],
    'savwhiteboard' => ['lib/bootstrap.php', 'lib/boards.php'],
    'savtasks' => ['lib/bootstrap.php', '../savschedules/lib/sched.php', 'lib/tasks.php'],
    'savdiagrams' => ['lib/bootstrap.php', 'lib/diagrams.php'],
    'savscores' => ['lib/bootstrap.php', 'lib/scores.php'],
    'savnotes' => ['lib/bootstrap.php', 'lib/notebooks.php'],
    'savforms' => ['lib/bootstrap.php', 'lib/forms.php', 'lib/collab.php'],
    'savinvites' => ['lib/bootstrap.php', 'lib/invites.php', '../identity/share-plans.php', 'lib/collab.php'],
];

header('Content-Type: application/json');
header('X-Robots-Tag: noindex, nofollow');

function finish_savoffice_shares(int $status, array $body): void
{
    http_response_code($status);
    echo json_encode($body, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES) . "\n";
    exit($status === 200 ? 0 : 1);
}

if (PHP_SAPI !== 'cli') {
    $cron = is_file(__DIR__ . '/credentials.php') ? require __DIR__ . '/credentials.php' : [];
    $secret = (string)($cron['cron_key'] ?? '');
    if (strlen($secret) < 32) finish_savoffice_shares(503, ['error' => 'cron_key is not configured']);
    if (!hash_equals($secret, (string)($_GET['key'] ?? ''))) finish_savoffice_shares(403, ['error' => 'forbidden']);
    $app = (string)($_GET['app'] ?? '');
} else {
    $app = '';
    foreach (array_slice($argv, 1) as $a) if (str_starts_with($a, '--app=')) $app = substr($a, 6);
}
if (!isset(SHARE_APPS[$app])) finish_savoffice_shares(400, ['error' => 'app: one of ' . implode(', ', array_keys(SHARE_APPS))]);

$base = dirname(__DIR__) . '/' . $app . '/';
if (!is_dir($base)) finish_savoffice_shares(200, ['ok' => true, 'app' => $app, 'skipped' => 'not installed']);
foreach (SHARE_APPS[$app] as $lib) require_once $base . $lib;
if (!credentials()) finish_savoffice_shares(200, ['ok' => true, 'app' => $app, 'skipped' => 'not installed']);

try {
    [$granted, $ended] = share_tick();
} catch (Throwable $e) {
    error_log("SavOffice shares ($app): " . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
    finish_savoffice_shares(500, ['ok' => false, 'app' => $app, 'error' => 'server']);
}
finish_savoffice_shares(200, ['ok' => true, 'app' => $app, 'started' => $granted, 'ended' => $ended, 'utc' => gmdate('Y-m-d H:i')]);
