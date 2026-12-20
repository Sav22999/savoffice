<?php
/**
 * Shared moderation for the SavOffice apps (Digital Services Act). Each app includes this file and gets, with the same code
 * everywhere: a table of reports of public content, an admin audit log, and helpers to act on a report and to block an
 * account. Blocking is suite-wide: it sets status = 'blocked' on the shared accounts table (../identity/suite.php), so a
 * blocked account cannot use any app.
 *
 * How an app wires it:
 *   - schema.php: merge moderation_schema($prefix) into its CREATE statements (two tables, <prefix>reports and <prefix>audit);
 *   - a PUBLIC endpoint (no account, rate-limited) that turns its own public token/link into the content it points to and
 *     calls mod_report(); the reports table is content-agnostic (content_kind + content_id + token + owner_id), so every app
 *     stores reports the same way and turns them back into its own content when a master reviews or acts on one;
 *   - MASTER endpoints that call mod_reports_list / mod_report_get / mod_report_seen / mod_report_resolve and, to act on the
 *     account behind a report, mod_block_account / mod_unblock_account; every such action is written to the audit log.
 *
 * It uses db(), t(), now_utc() and is_master() from the app's bootstrap, and t('users') from the suite: include it after
 * bootstrap. It never sends email itself (the texts live in each app's mail.php); the app sends the notice after acting.
 */

declare(strict_types=1);

// What a visitor can pick when reporting public content; the exact one is kept, the app's UI shows the labels.
const REPORT_REASONS = ['illegal', 'csam', 'copyright', 'malware', 'privacy', 'abuse', 'spam', 'phishing', 'other'];
// Why an account is blocked (suite-wide). Matches the block_reason column of the shared accounts table.
const MOD_BLOCK_REASONS = ['spam', 'phishing', 'abuse', 'illegal', 'copyright', 'csam', 'other'];

/**
 * Which app is speaking, and where its moderation tables are. SavDrive keeps them as <prefix>reports (the default). The
 * apps that live in the database of SavSchedules (prefix sch_, which already has a reports table of its own) call
 * mod_setup('savforms', 'form_') first: their tables are sch_form_reports and sch_form_suspended, created when first needed.
 */
function mod_setup(?string $app = null, ?string $tables = null): array
{
    static $s = [null, ''];
    if ($app !== null) $s = [$app, (string)$tables];
    return $s;
}
function mod_app(): ?string { return mod_setup()[0]; }
function mod_t(string $name): string { return t(mod_setup()[1] . $name); }

/** Runs $q; if a moderation table is missing (a host where this app never had a report), creates them and runs it again. */
function mod_tables(callable $q)
{
    try {
        return $q();
    } catch (PDOException $e) {
        if (($e->errorInfo[1] ?? 0) !== 1146 && $e->getCode() !== '42S02') throw $e;
        mod_install();
        return $q();
    }
}

/** The reports table and the table of the suspended content of this app (mod_setup()), if they are not there yet. */
function mod_install(): void
{
    $e = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
    [$reports] = moderation_schema('');
    db()->exec(str_replace('CREATE TABLE IF NOT EXISTS `reports`', 'CREATE TABLE IF NOT EXISTS ' . mod_t('reports'), $reports));
    db()->exec('CREATE TABLE IF NOT EXISTS ' . mod_t('suspended') . " (
        `kind` VARCHAR(20) NOT NULL,
        `content_id` INT UNSIGNED NOT NULL,
        `note` VARCHAR(500) NOT NULL DEFAULT '',
        `by_id` INT UNSIGNED NULL,
        `created_at` DATETIME NOT NULL,
        PRIMARY KEY (`kind`, `content_id`)
    ) $e");
}

/** The two tables an app adds to its own schema (prefixed like the rest): reports of public content and the admin audit log. */
function moderation_schema(string $p): array
{
    $e = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
    return [
        "CREATE TABLE IF NOT EXISTS `{$p}reports` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `content_kind` VARCHAR(20) NOT NULL,
            `content_id` INT UNSIGNED NULL,
            `token` CHAR(32) NULL,
            `owner_id` INT UNSIGNED NULL,
            `reason` VARCHAR(20) NOT NULL DEFAULT 'other',
            `note` VARCHAR(1000) NOT NULL DEFAULT '',
            `reporter_email` VARCHAR(190) NULL,
            `reporter_ip` VARCHAR(45) NULL,
            `status` ENUM('open','closed') NOT NULL DEFAULT 'open',
            `action` VARCHAR(60) NOT NULL DEFAULT '',
            `resolution` VARCHAR(1000) NOT NULL DEFAULT '',
            `resolved_by` INT UNSIGNED NULL,
            `resolved_at` DATETIME NULL,
            `seen_at` DATETIME NULL,
            `created_at` DATETIME NOT NULL,
            KEY `ix_status` (`status`, `created_at`),
            KEY `ix_token` (`token`),
            KEY `ix_owner` (`owner_id`)
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}audit` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `admin_id` INT UNSIGNED NULL,
            `action` VARCHAR(30) NOT NULL,
            `target` VARCHAR(190) NOT NULL DEFAULT '',
            `note` VARCHAR(500) NOT NULL DEFAULT '',
            `created_at` DATETIME NOT NULL,
            KEY `ix_time` (`created_at`)
        ) $e",
    ];
}

/**
 * Write a line to the log of the administrators of every app (admin_log() in suite.php, kept ADMIN_LOG_DAYS). $admin is the
 * master's account row. A block or an unblock is about the account, so it goes under the accounts ('users', the page Users);
 * the rest under the app that acts: ADMIN_LOG_APP when the script defines it, SavDrive otherwise. The <prefix>audit table
 * of moderation_schema() is not written any more: what it had moves to the shared log (admin_log_adopt()).
 */
function mod_audit(array $admin, string $action, string $target = '', string $note = ''): void
{
    $app = in_array($action, ['block', 'unblock'], true) ? 'users' : (mod_app() ?? (defined('ADMIN_LOG_APP') ? ADMIN_LOG_APP : 'savdrive'));
    admin_log($app, $admin, $action, $target, $note);
}

/**
 * Record a report of public content. $content: ['kind' => string, 'id' => int|null, 'token' => string|null,
 * 'owner_id' => int|null]. Returns the new report id.
 */
function mod_report(array $content, string $reason, string $note = '', ?string $email = null, ?string $ip = null): int
{
    $reason = in_array($reason, REPORT_REASONS, true) ? $reason : 'other';
    mod_tables(fn() => db()->prepare('INSERT INTO ' . mod_t('reports') . ' (content_kind, content_id, token, owner_id, reason, note, reporter_email, reporter_ip, status, created_at)
        VALUES (?,?,?,?,?,?,?,?,\'open\',?)')
        ->execute([(string)($content['kind'] ?? ''), $content['id'] ?? null, $content['token'] ?? null, $content['owner_id'] ?? null,
            $reason, mb_substr($note, 0, 1000), ($email !== null && $email !== '') ? $email : null, $ip, now_utc()]));
    return (int)db()->lastInsertId();
}

function mod_report_get(int $id): ?array
{
    try {
        $st = db()->prepare('SELECT * FROM ' . mod_t('reports') . ' WHERE id = ?');
        $st->execute([$id]);
        return $st->fetch() ?: null;
    } catch (Throwable $e) { // the moderation tables may not be installed on this host
        return null;
    }
}

/** Note that a master looked at the content of a reported item (the privacy notices promise this is logged). */
function mod_report_seen(int $id): void
{
    db()->prepare('UPDATE ' . mod_t('reports') . ' SET seen_at = ? WHERE id = ?')->execute([now_utc(), $id]);
}

/** How many reports are waiting for review (for the admin badge and the overview). 0 if the table is not installed. */
function mod_open_count(): int
{
    try {
        return (int)db()->query('SELECT COUNT(*) FROM ' . mod_t('reports') . " WHERE status = 'open'")->fetchColumn();
    } catch (Throwable $e) {
        return 0;
    }
}

/** The reports to review (open | resolved | all), newest first, as raw rows. Empty if the table is not installed. */
function mod_reports(string $show = 'open', int $limit = 500): array
{
    $where = $show === 'open' ? "WHERE status = 'open'" : ($show === 'resolved' ? "WHERE status <> 'open'" : '');
    try {
        return db()->query('SELECT * FROM ' . mod_t('reports') . ' ' . $where . " ORDER BY status = 'open' DESC, created_at DESC LIMIT " . (int)$limit)->fetchAll();
    } catch (Throwable $e) {
        return [];
    }
}

/** Close a report with the decision taken. $action is a short machine summary of what was done; $resolution the reason. */
function mod_report_resolve(array $admin, int $id, string $action, string $resolution = ''): void
{
    db()->prepare('UPDATE ' . mod_t('reports') . " SET status = 'closed', action = ?, resolution = ?, resolved_by = ?, resolved_at = ? WHERE id = ?")
        ->execute([mb_substr($action, 0, 60), mb_substr($resolution, 0, 1000), $admin['id'] ?? null, now_utc(), $id]);
    mod_audit($admin, 'report_close', 'report #' . $id, $action . ($resolution !== '' ? ': ' . $resolution : ''));
}

/**
 * Block an account across the whole suite (the shared accounts table). Signs it out everywhere and audits it. Returns false
 * for a master or a missing account (never block a master). The app sends the notice email after, if the account wants one.
 */
function mod_block_account(array $admin, array $row, string $reason, string $note = ''): bool
{
    if (!$row || is_master($row)) return false;
    $reason = in_array($reason, MOD_BLOCK_REASONS, true) ? $reason : 'other';
    db()->prepare('UPDATE ' . t('users') . " SET status = 'blocked', block_reason = ?, block_note = ?, blocked_at = ? WHERE id = ?")
        ->execute([$reason, mb_substr($note, 0, 500), now_utc(), $row['id']]);
    db()->prepare('DELETE FROM ' . t('auth_tokens') . ' WHERE user_id = ?')->execute([$row['id']]);
    mod_audit($admin, 'block', (string)($row['email'] ?? ('user #' . $row['id'])), $reason . ($note !== '' ? ': ' . $note : ''));
    return true;
}

function mod_unblock_account(array $admin, array $row): bool
{
    if (!$row) return false;
    db()->prepare('UPDATE ' . t('users') . " SET status = 'active', block_reason = '', block_note = '', blocked_at = NULL WHERE id = ?")->execute([$row['id']]);
    mod_audit($admin, 'unblock', (string)($row['email'] ?? ('user #' . $row['id'])));
    return true;
}

// ---------------------------------------------------------------- suspended content (the apps of mod_route())

/** Whether a master suspended this content ($kind: the app's own word, e.g. 'form'). False where the table is not there yet. */
function mod_is_suspended(string $kind, int $id): bool
{
    return mod_suspension($kind, $id) !== null;
}

/** The suspension of a content: ['note' => why, 'at' => when] or null. The owner is shown the note (DSA art. 17). */
function mod_suspension(string $kind, int $id): ?array
{
    try {
        $st = db()->prepare('SELECT note, created_at FROM ' . mod_t('suspended') . ' WHERE kind = ? AND content_id = ?');
        $st->execute([$kind, $id]);
        $r = $st->fetch();
        return $r ? ['note' => (string)$r['note'], 'at' => iso($r['created_at'])] : null;
    } catch (PDOException $e) {
        return null;
    }
}

/** The ids, among $ids, of the suspended content of a kind (for lists). */
function mod_suspended_ids(string $kind, array $ids): array
{
    $ids = array_values(array_unique(array_map('intval', $ids)));
    if (!$ids) return [];
    try {
        $st = db()->prepare('SELECT content_id FROM ' . mod_t('suspended') . ' WHERE kind = ? AND content_id IN (' . implode(',', array_fill(0, count($ids), '?')) . ')');
        $st->execute(array_merge([$kind], $ids));
        return array_map('intval', $st->fetchAll(PDO::FETCH_COLUMN));
    } catch (PDOException $e) {
        return [];
    }
}

function mod_suspend(array $admin, string $kind, int $id, bool $on, string $note = ''): void
{
    if ($on) mod_tables(fn() => db()->prepare('INSERT INTO ' . mod_t('suspended') . ' (kind, content_id, note, by_id, created_at) VALUES (?,?,?,?,?)
        ON DUPLICATE KEY UPDATE note = VALUES(note), by_id = VALUES(by_id), created_at = VALUES(created_at)')->execute([$kind, $id, mb_substr($note, 0, 500), $admin['id'] ?? null, now_utc()]));
    else mod_tables(fn() => db()->prepare('DELETE FROM ' . mod_t('suspended') . ' WHERE kind = ? AND content_id = ?')->execute([$kind, $id]));
    mod_audit($admin, $on ? 'suspend' : 'unsuspend', $kind . ' #' . $id, $note);
}

/**
 * The routes of moderation, the same in every app that calls it before its own switch (after mod_setup()):
 *
 *   report.add      POST {kind, id | token, reason, note, email}: anyone who can see the content (a public link, a page to
 *                   answer, something shared with them); signed in, the CSRF header and the account's email
 *   master.reports  GET ?show=open|resolved|all: the reports, each with what it points to (title, owner, a link to look)
 *   master.report   POST {id, closed}: decided (closed: true) or open again
 *   master.suspend  POST {kind, id, on, note}: the content suspended (nobody else can open it, the owner sees why) or back
 *
 * $o: kinds   the kinds of content of the app (['form'], ['event', 'post'], …)
 *     find    fn(array $body, ?array $user): ?array  the content the reporter sees: ['kind','id','token','owner_id'] or null
 *     describe fn(array $report): ?array  ['title' => …, 'look' => address for the master or null] (null: gone)
 *     owner   fn(string $kind, int $id): ?int  the owner of a content (for master.suspend; optional)
 *     suspended fn(string $kind, int $id): bool, suspend fn(array $admin, string $kind, int $id, bool $on, string $note)
 *             an app that already has a suspension of its own (SavNewsletters: the status of a group) uses it instead of
 *             the shared table (both optional, together)
 * Returns only when $r is none of these routes.
 */
function mod_route(string $r, array $o): void
{
    if (!in_array($r, ['report.add', 'master.reports', 'master.report', 'master.suspend'], true)) return;
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    if ($r === 'report.add') {
        if ($method !== 'POST') fail('method_not_allowed', 405);
        // the attempts are counted by address for the whole suite (the apps of SavSchedules share the table): 10 an hour
        if (too_many_attempts('report', 10, 60)) fail('rate_limited', 429);
        $u = current_user();
        if ($u && $u['status'] !== 'active') $u = null;
        // signed in, the account is the reporter only with its CSRF token (a page elsewhere cannot report in its name); a
        // public page without the token (a plain form) reports as anybody
        if ($u && !hash_equals((string)$u['csrf_token'], (string)($_SERVER['HTTP_X_CSRF_TOKEN'] ?? ''))) $u = null;
        $b = body();
        $c = ($o['find'])($b, $u);
        if (!$c || !in_array($c['kind'] ?? '', $o['kinds'], true)) fail('not_found', 404);
        $reason = (string)($b['reason'] ?? '');
        if (!in_array($reason, REPORT_REASONS, true)) fail('bad_request', 422);
        $email = $u ? (string)$u['email'] : mb_strtolower(trim((string)($b['email'] ?? '')));
        if ($email !== '' && (!filter_var($email, FILTER_VALIDATE_EMAIL) || mb_strlen($email) > 190)) fail('email_invalid', 422);
        record_attempt('report');
        $note = trim(mb_substr(str_replace("\r", '', (string)($b['note'] ?? '')), 0, 1000));
        mod_report($c, $reason, $note, $email !== '' ? $email : null, client_ip());
        send_json(['ok' => true]);
    }
    $u = current_user();
    if (!$u || $u['status'] !== 'active' || !is_master($u)) fail('forbidden', 403);
    if ($r === 'master.reports') {
        if ($method !== 'GET') fail('method_not_allowed', 405);
        $rows = mod_reports((string)($_GET['show'] ?? 'all'));
        $owners = [];
        $ids = array_values(array_unique(array_filter(array_map(fn($x) => (int)$x['owner_id'], $rows))));
        if ($ids) {
            $st = db()->prepare('SELECT id, name, email FROM ' . t('users') . ' WHERE id IN (' . implode(',', array_fill(0, count($ids), '?')) . ')');
            $st->execute($ids);
            foreach ($st->fetchAll() as $x) $owners[(int)$x['id']] = $x;
        }
        $out = [];
        foreach ($rows as $x) {
            $d = ($o['describe'])($x);
            $own = $owners[(int)$x['owner_id']] ?? null;
            $out[] = ['id' => (int)$x['id'], 'kind' => $x['content_kind'], 'cid' => $x['content_id'] !== null ? (int)$x['content_id'] : null, 'open' => $x['status'] === 'open',
                'at' => iso($x['created_at']), 'reason' => $x['reason'], 'note' => $x['note'], 'by' => (string)($x['reporter_email'] ?? ''),
                'title' => $d['title'] ?? '—', 'look' => $d['look'] ?? null, 'gone' => $d === null,
                'suspended' => $x['content_id'] !== null && (isset($o['suspended']) ? ($o['suspended'])((string)$x['content_kind'], (int)$x['content_id']) : mod_is_suspended((string)$x['content_kind'], (int)$x['content_id'])),
                'owner' => $own['name'] ?? null, 'email' => $own['email'] ?? null, 'decided' => (string)$x['action']];
        }
        send_json(['ok' => true, 'reports' => $out]);
    }
    if ($method !== 'POST') fail('method_not_allowed', 405);
    require_csrf($u);
    $b = body();
    if ($r === 'master.report') {
        $id = (int)($b['id'] ?? 0);
        if (!mod_report_get($id)) fail('not_found', 404);
        if (!empty($b['closed'])) mod_report_resolve($u, $id, mb_substr((string)($b['action'] ?? 'decided'), 0, 60), (string)($b['note'] ?? ''));
        else {
            db()->prepare('UPDATE ' . mod_t('reports') . " SET status = 'open', action = '', resolution = '', resolved_by = NULL, resolved_at = NULL WHERE id = ?")->execute([$id]);
            mod_audit($u, 'report_open', 'report #' . $id);
        }
        send_json(['ok' => true]);
    }
    // master.suspend
    $kind = (string)($b['kind'] ?? '');
    $id = (int)($b['id'] ?? 0);
    if (!in_array($kind, $o['kinds'], true) || $id <= 0) fail('bad_request', 422);
    if (isset($o['owner']) && ($o['owner'])($kind, $id) === null) fail('not_found', 404);
    $note = trim(mb_substr((string)($b['note'] ?? ''), 0, 500));
    if (isset($o['suspend'])) ($o['suspend'])($u, $kind, $id, !empty($b['on']), $note);
    else mod_suspend($u, $kind, $id, !empty($b['on']), $note);
    send_json(['ok' => true]);
}
