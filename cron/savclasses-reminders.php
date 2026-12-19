<?php
/**
 * SavClasses — the reminder of the day before: see README.md. Run by savoffice-checks.php every 30 minutes.
 *
 * An assignment due in the next 24 hours gets its reminder once (cls_posts.reminded_at): each student of its class who
 * has not handed it in gets an email (the assignments of one student that fall in the same run go together). An
 * assignment given less than 20 hours before its due moment gets none (the email of the new assignment was enough), nor
 * one due within the hour; archived classes are skipped. Who switched the emails of SavClasses, or only the reminders,
 * off in the settings, has not confirmed the email or is blocked, gets nothing. Changing the due moment of an assignment
 * lets its reminder leave again (api cls.post).
 *
 * URL:          https://www.savoffice.eu/cron/savclasses-reminders.php?key=SECRET_KEY
 * Command line: php savclasses-reminders.php (no key needed)
 */

declare(strict_types=1);

require __DIR__ . '/../savclasses/lib/bootstrap.php';
require __DIR__ . '/../savclasses/lib/classes.php';

header('Content-Type: application/json');
header('X-Robots-Tag: noindex, nofollow');

function finish_class_reminders(int $status, array $body): void
{
    http_response_code($status);
    echo json_encode($body, JSON_PRETTY_PRINT) . "\n";
    exit($status === 200 ? 0 : 1);
}

if (PHP_SAPI !== 'cli') {
    $cron = is_file(__DIR__ . '/credentials.php') ? require __DIR__ . '/credentials.php' : [];
    $secret = (string)($cron['cron_key'] ?? '');
    if (strlen($secret) < 32) finish_class_reminders(503, ['error' => 'cron_key is not configured']);
    if (!hash_equals($secret, (string)($_GET['key'] ?? ''))) finish_class_reminders(403, ['error' => 'forbidden']);
}

function send_class_reminders(): array
{
    $now = time();
    $posts = q('SELECT p.*, c.name AS class_name FROM ' . t('cls_posts') . ' p JOIN ' . t('cls_classes') . " c ON c.id = p.class_id
        WHERE p.kind = 'work' AND p.reminded_at IS NULL AND p.due_at IS NOT NULL AND p.due_at <= ? AND c.archived_at IS NULL ORDER BY p.due_at LIMIT 500",
        [gmdate('Y-m-d H:i:s', $now + 86400)])->fetchAll();
    $by = [];
    $skipped = 0;
    foreach ($posts as $p) {
        q('UPDATE ' . t('cls_posts') . ' SET reminded_at = ? WHERE id = ?', [gmdate('Y-m-d H:i:s', $now), $p['id']]);
        $due = strtotime($p['due_at'] . ' UTC');
        if ($due < $now + 3600 || strtotime($p['created_at'] . ' UTC') > $due - 20 * 3600) { $skipped++; continue; }
        $late = q('SELECT u.* FROM ' . t('cls_members') . ' m JOIN ' . t('users') . ' u ON u.id = m.user_id LEFT JOIN ' . t('cls_submissions') . " s ON s.post_id = ? AND s.student_id = u.id
            WHERE m.class_id = ? AND m.role = 'student' AND (s.id IS NULL OR s.state = 'draft') AND u.status = 'active' AND u.email_verified_at IS NOT NULL", [$p['id'], $p['class_id']])->fetchAll();
        foreach ($late as $u) {
            $prefs = person_prefs((int)$u['id']);
            if (($prefs['mail'] ?? true) === false || ($prefs['remind'] ?? true) === false) { $skipped++; continue; }
            $by[(int)$u['id']] ??= ['user' => $u, 'lang' => $u['ui_lang'] === 'it' ? 'it' : 'en', 'tz' => person_tz($prefs), 'items' => []];
            $by[(int)$u['id']]['items'][] = ['title' => $p['title'], 'class' => $p['class_name'], 'due' => $p['due_at'], 'url' => app_url() . '#/w/' . $p['pid']];
        }
    }
    $messages = [];
    foreach ($by as $x) $messages[] = reminder_message($x['user'], $x['lang'], $x['tz'], array_slice($x['items'], 0, 30));
    $sent = 0;
    if ($messages && mail_settings()) {
        foreach (smtp_send_all(mail_settings(), $messages, null, 150) as $i => $res) {
            if ($res['ok']) $sent++;
            else error_log('SavClasses reminder #' . $i . ' not sent: ' . $res['error']);
        }
    } elseif ($messages && config_value('debug', false)) {
        foreach ($messages as $m) error_log('SavClasses reminder (no SMTP) to ' . $m['to'] . ': ' . $m['subject'] . "\n" . $m['text']);
    }
    return ['assignments' => count($posts), 'students' => count($messages), 'sent' => $sent, 'skipped' => $skipped];
}

try {
    if (!credentials()) throw new RuntimeException('savschedules/credentials.php not found');
    finish_class_reminders(200, ['ok' => true] + send_class_reminders());
} catch (Throwable $e) {
    error_log('SavClasses reminders failed: ' . $e->getMessage());
    finish_class_reminders(500, ['ok' => false, 'error' => 'failed: ' . ($e instanceof PDOException ? 'SQLSTATE ' . $e->getCode() : 'see the log')]);
}
