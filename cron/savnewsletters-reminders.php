<?php
/**
 * SavNewsletters — reminders: see README.md. Run every 30 minutes, like savnewsletters-schedule.php (or hourly).
 * When a newsletter waiting for approval is less than 24 hours from its proposed slot, the publishers of its group
 * (and the admins and owner) get one email reminding them to approve or reject it. At most one reminder per proposal.
 *
 * URL:          https://www.savoffice.eu/cron/savnewsletters-reminders.php?key=SECRET_KEY
 * Command line: php savnewsletters-reminders.php (no key needed)
 */

declare(strict_types=1);

require __DIR__ . '/../savnewsletters/lib/bootstrap.php';
require __DIR__ . '/../savnewsletters/lib/newsletters.php';

header('Content-Type: application/json');
header('X-Robots-Tag: noindex, nofollow');

function finish_on_reminders(int $status, array $body): void
{
    http_response_code($status);
    echo json_encode($body, JSON_PRETTY_PRINT) . "\n";
    exit($status === 200 ? 0 : 1);
}

if (PHP_SAPI !== 'cli') {
    $cron = is_file(__DIR__ . '/credentials.php') ? require __DIR__ . '/credentials.php' : [];
    $secret = (string)($cron['cron_key'] ?? '');
    if (strlen($secret) < 32) finish_on_reminders(503, ['error' => 'cron_key is not configured']);
    if (!hash_equals($secret, (string)($_GET['key'] ?? ''))) finish_on_reminders(403, ['error' => 'forbidden']);
}

try {
    if (!credentials()) throw new RuntimeException('savnewsletters/credentials.php not found');
    finish_on_reminders(200, ['ok' => true, 'reminded' => remind_pending()]);
} catch (Throwable $e) {
    error_log('SavNewsletters reminders failed: ' . $e->getMessage());
    finish_on_reminders(500, ['ok' => false, 'error' => 'failed: ' . ($e instanceof PDOException ? 'SQLSTATE ' . $e->getCode() : 'see the log')]);
}
