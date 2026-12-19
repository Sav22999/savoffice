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
 * An assignment that opens later (cls_posts.opens_at) waits: no reminder before it opens, and the email of the new
 * assignment (notify_pending) leaves in the run after it opens; one closed (by its time or by hand) gets no reminder.
 *
 * URL:          https://www.savoffice.eu/cron/savclasses-reminders.php?key=SECRET_KEY
 * Command line: php savclasses-reminders.php (no key needed)
 */

declare(strict_types=1);

require __DIR__ . '/../savclasses/lib/bootstrap.php';
require __DIR__ . '/../savclasses/lib/classes.php';
require __DIR__ . '/../savclasses/lib/drive.php';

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

/** The emails of the new assignments that were waiting for them to open (opened by their time; by hand: api cls.state). */
function send_opened_posts(): int
{
    $posts = q('SELECT p.* FROM ' . t('cls_posts') . ' p JOIN ' . t('cls_classes') . " c ON c.id = p.class_id
        WHERE p.notify_pending = 1 AND c.archived_at IS NULL ORDER BY p.opens_at LIMIT 200")->fetchAll();
    $n = 0;
    foreach ($posts as $p) {
        if (post_state($p) !== 'open') continue;
        q('UPDATE ' . t('cls_posts') . ' SET notify_pending = 0 WHERE id = ?', [$p['id']]);
        $c = q('SELECT * FROM ' . t('cls_classes') . ' WHERE id = ?', [$p['class_id']])->fetch();
        $by = $p['author_id'] ? q('SELECT * FROM ' . t('users') . ' WHERE id = ?', [$p['author_id']])->fetch() : false;
        notify_post($c, $p, $by ?: ['name' => '']);
        $n++;
    }
    return $n;
}

/**
 * The copies of the students (lib/classes.php copy_levels) of the assignments closed by their time: only to read, or
 * taken away when the assignment is hidden once closed.
 */
function lock_closed_copies(): void
{
    $subs = q('SELECT DISTINCT f.sub_id FROM ' . t('cls_files') . ' f JOIN ' . t('cls_submissions') . ' s ON s.id = f.sub_id JOIN ' . t('cls_posts') . " p ON p.id = s.post_id
        WHERE f.copy_of IS NOT NULL AND p.force_state IS NULL AND p.closes_at <= UTC_TIMESTAMP() AND (f.level = 'write' OR (f.level = 'read' AND p.after_close = 'hidden')) LIMIT 5000")->fetchAll(PDO::FETCH_COLUMN);
    copy_levels(array_map('intval', $subs));
}

function send_class_reminders(): array
{
    $now = time();
    $opened = send_opened_posts();
    lock_closed_copies();
    $posts = q('SELECT p.*, c.name AS class_name FROM ' . t('cls_posts') . ' p JOIN ' . t('cls_classes') . " c ON c.id = p.class_id
        WHERE p.kind = 'work' AND p.reminded_at IS NULL AND p.due_at IS NOT NULL AND p.due_at <= ? AND c.archived_at IS NULL
            AND NOT (p.force_state IS NULL AND p.opens_at IS NOT NULL AND p.opens_at > UTC_TIMESTAMP()) ORDER BY p.due_at LIMIT 500",
        [gmdate('Y-m-d H:i:s', $now + 86400)])->fetchAll();
    $by = [];
    $skipped = 0;
    foreach ($posts as $p) {
        q('UPDATE ' . t('cls_posts') . ' SET reminded_at = ? WHERE id = ?', [gmdate('Y-m-d H:i:s', $now), $p['id']]);
        $due = strtotime($p['due_at'] . ' UTC');
        // given (or opened) less than 20 hours before, due within the hour, or closed already: none
        $given = strtotime(($p['opens_at'] ?? $p['created_at']) . ' UTC');
        if ($due < $now + 3600 || $given > $due - 20 * 3600 || post_state($p) !== 'open') { $skipped++; continue; }
        $late = q('SELECT u.* FROM ' . t('cls_members') . ' m JOIN ' . t('users') . ' u ON u.id = m.user_id LEFT JOIN ' . t('cls_submissions') . " s ON s.post_id = ? AND s.student_id = u.id
            WHERE m.class_id = ? AND m.role = 'student' AND (s.id IS NULL OR s.state = 'draft') AND u.status = 'active' AND u.email_verified_at IS NOT NULL", [$p['id'], $p['class_id']])->fetchAll();
        foreach ($late as $u) {
            $prefs = person_prefs((int)$u['id']);
            if (($prefs['mail'] ?? true) === false || ($prefs['remind'] ?? true) === false) { $skipped++; continue; }
            $by[(int)$u['id']] ??= ['user' => $u, 'lang' => $u['ui_lang'] === 'it' ? 'it' : 'en', 'tz' => person_tz($prefs), 'items' => []];
            $by[(int)$u['id']]['items'][] = ['title' => $p['title'], 'class' => $p['class_name'], 'due' => $p['due_at'], 'url' => app_url() . '#/w/' . $p['pid'], 'wtype' => $p['wtype']];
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
    return ['opened' => $opened, 'assignments' => count($posts), 'students' => count($messages), 'sent' => $sent, 'skipped' => $skipped];
}

try {
    if (!credentials()) throw new RuntimeException('savschedules/credentials.php not found');
    finish_class_reminders(200, ['ok' => true] + send_class_reminders());
} catch (Throwable $e) {
    error_log('SavClasses reminders failed: ' . $e->getMessage());
    finish_class_reminders(500, ['ok' => false, 'error' => 'failed: ' . ($e instanceof PDOException ? 'SQLSTATE ' . $e->getCode() : 'see the log')]);
}
