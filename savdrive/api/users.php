<?php
/**
 * The accounts of SavOffice, for the admin portal (/admin/users/, and its settings, /admin/settings/): the masters of
 * SavDrive (master_emails), signed in. The accounts are the ones of the whole suite (../../identity/suite.php, t('users')); here because the session
 * of the suite reaches the paths of its apps, and SavDrive keeps the space of the whole suite (quotas, usage).
 * users.php?r=<action>
 *
 *   GET  list        ?q= name or email · ?show=all|new|unverified|blocked|waiting|masters: the counts of the whole suite,
 *                    the accounts (with their space in every app, their sessions, their state) and what the masters did
 *   GET  log         ?app=<app of the suite> | users: the log of the administrators of that app (what they looked at,
 *                    suspended, decided, blocked…), the last ADMIN_LOG_DAYS (7): older lines are deleted
 *   POST block       {id, reason, note}: blocked in every app of the suite and signed out everywhere (never a master)
 *   POST unblock     {id}: active again
 *   POST signout     {id}: every session of the account ends (in every app, on every device)
 *   POST twostep     {id}: the two-step verification of the account is turned off, for who lost the phone, the passkeys and
 *                    the recovery codes (never of a master, never one's own). Make sure who is asking first
 *   POST verify      {id}: the address counts as confirmed (the person could not open the link)
 *   POST resend      {id}: a new email with the link to confirm the address (the older link stops working); at most one
 *                    every 2 minutes for the same account
 *   POST quota       {id, quota | unlimited}: the space of the whole suite, in bytes, or null = the default one
 *   POST vault       {id, quota | whole}: the most the Vault of the account can keep, in bytes (never more than its space),
 *                    the whole space, or null = the share of the space of everybody (settings)
 *   GET  settings    the settings shared by every app (Settings of the admin portal, /admin/settings/): the space of
 *                    every account, the share of it for the Vault, the files an upload sends at once, whether new accounts
 *                    are activated at once; how the space of the server is used; the CSRF token, also for the APIs of
 *                    the apps that the same page asks (the session of the suite is one)
 *   POST settings    {defaultQuota, vaultPercent, upParallel, defaultActive}: those settings (any of them)
 *   POST activate    {id, on}: SavDrive and SavPhotos open (or not) for the account; the activation is told by email
 *   POST delete      {id, email}: the account, everything it has in the apps of the database and its files, for ever
 *                    (never a master, never oneself; email: the address typed again, as a confirmation)
 *
 * POST is JSON with the X-CSRF-Token header (given by list). Every change is written in the log of the administrators,
 * under the accounts (mod_audit() of ../../identity/moderation.php, admin_log() of ../../identity/suite.php). It passes the maintenance gate (../../include/maintenance-gate.php), like backups.php.
 */

declare(strict_types=1);

require __DIR__ . '/../lib/bootstrap.php';
require_once dirname(__DIR__, 2) . '/identity/identity.php'; // ident_picture(): the picture of SavAccount

header('X-Robots-Tag: noindex');
@ini_set('display_errors', '0');

set_exception_handler(function (Throwable $e) {
    error_log('SavDrive users: ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
    send_json(['ok' => false, 'error' => 'server', 'detail' => $e->getMessage()], 500); // only masters get this far
});

$r = (string)($_GET['r'] ?? '');
$post = $_SERVER['REQUEST_METHOD'] === 'POST';
if ($post && stripos((string)($_SERVER['CONTENT_TYPE'] ?? ''), 'application/json') !== 0) fail('bad_request', 415);
if (!$post && !in_array($r, ['list', 'settings', 'log'], true)) fail('method_not_allowed', 405); // every change is a POST, with the CSRF token of the session

if (!credentials()) fail('not_installed', 503);
ensure_schema();
$me = current_user();
if (!$me || $me['status'] !== 'active') send_json(['ok' => false, 'error' => 'unauthorized'], 401);
if (!is_master($me)) send_json(['ok' => false, 'error' => 'forbidden', 'me' => (string)$me['email'], 'csrf' => $me['csrf_token'] ?? null], 403); // who is signed in: to sign out
if ($post) require_csrf($me);

/** The actions of the masters on the accounts, as the audit log keeps them (block and unblock: moderation.php). */
/** Its changes go under the accounts in the log of the administrators (mod_audit()). */
const ADMIN_LOG_APP = 'users';

const USER_AUDIT = ['block', 'unblock', 'user_signout', 'user_twostep', 'user_verify', 'user_resend', 'user_quota', 'user_vault', 'drive_settings', 'user_activate', 'user_deactivate', 'user_delete'];

/**
 * The log of the administrators of one app (or 'users'), kept ADMIN_LOG_DAYS (../../identity/suite.php); the old log of
 * SavDrive (its audit table) moves there first, once.
 */
function admin_log_lines(string $app, int $limit = 300): array
{
    admin_log_adopt(t('audit'), t('users'), fn($a) => in_array($a, USER_AUDIT, true) ? 'users' : 'savdrive');
    return admin_log_read($app, $limit);
}

function body_json(): array
{
    static $d = null;
    if ($d === null) {
        $d = json_decode((string)file_get_contents('php://input'), true);
        if (!is_array($d)) $d = [];
    }
    return $d;
}

/** The account a POST is about (body id), or 404. */
function target(): array
{
    $st = db()->prepare('SELECT * FROM ' . t('users') . ' WHERE id = ?');
    $st->execute([(int)(body_json()['id'] ?? 0)]);
    $x = $st->fetch();
    if (!$x) fail('not_found', 404);
    $x['id'] = (int)$x['id'];
    return $x;
}

/** A time of the database (UTC) for the page, in seconds; null when there is none. */
function secs(?string $utc): ?int
{
    return $utc ? (int)strtotime($utc . ' UTC') : null;
}

/** The settings shared by every app (default space, Vault share, uploads at once, new accounts), and how the space of the server is used. */
function drive_settings(): array
{
    $n = fn(string $sql) => (int)db()->query($sql)->fetchColumn();
    $def = default_quota();
    $free = @disk_free_space(storage_dir());
    return ['defaultQuota' => $def, 'vaultPercent' => vault_percent(), 'upParallel' => up_parallel(), 'defaultActive' => default_active(),
        'stored' => $n('SELECT COALESCE(SUM(size),0) FROM ' . t('nodes') . " WHERE kind = 'file'") + $n('SELECT COALESCE(SUM(size),0) FROM ' . t('vault_nodes') . " WHERE kind = 'file' AND bkey IS NOT NULL")
            + $n('SELECT COALESCE(SUM(size),0) FROM ' . t('temp_items') . ' WHERE bkey IS NOT NULL') + $n('SELECT COALESCE(SUM(bytes),0) FROM ' . t('usage') . " WHERE app <> 'savdrive'"),
        'given' => $n('SELECT COALESCE(SUM(COALESCE(q.quota, ' . $def . ')),0) FROM ' . t('users') . ' u LEFT JOIN ' . t('quotas') . ' q ON q.email = u.email WHERE (q.quota IS NULL OR q.quota < ' . UNLIMITED . ')'),
        'unlimitedN' => $n('SELECT COUNT(*) FROM ' . t('quotas') . ' WHERE quota >= ' . UNLIMITED),
        'free' => $free === false ? null : (int)$free];
}

$masters = (array)config_value('master_emails', []);

switch ($r) {
    case 'list':
        $U = t('users');
        $T = t('auth_tokens');
        $now = gmdate('Y-m-d H:i:s');
        $month = gmdate('Y-m-d H:i:s', time() - 30 * 86400);
        $n = fn(string $sql) => (int)db()->query($sql)->fetchColumn();
        // the counts of the whole suite, whatever the filter
        $stats = [
            'total' => $n("SELECT COUNT(*) FROM $U"),
            'verified' => $n("SELECT COUNT(*) FROM $U WHERE email_verified_at IS NOT NULL"),
            'new' => $n("SELECT COUNT(*) FROM $U WHERE created_at >= '$month'"),
            'active' => $n("SELECT COUNT(*) FROM $U u WHERE u.last_login_at >= '$month' OR EXISTS (SELECT 1 FROM $T a WHERE a.user_id = u.id AND a.last_seen_at >= '$month')"),
            'online' => $n("SELECT COUNT(DISTINCT user_id) FROM $T WHERE expires_at > '$now' AND last_seen_at >= '" . gmdate('Y-m-d H:i:s', time() - 900) . "'"),
            'blocked' => $n("SELECT COUNT(*) FROM $U WHERE status <> 'active'"),
            'waiting' => $n("SELECT COUNT(*) FROM $U WHERE activated = 0"),
        ];

        $q = s($_GET, 'q', 80);
        $like = '%' . addcslashes($q, '%_\\') . '%';
        $show = (string)($_GET['show'] ?? 'all');
        $args = [$like, $like];
        $extra = '';
        if ($show === 'new') $extra = " AND u.created_at >= '$month'";
        elseif ($show === 'unverified') $extra = ' AND u.email_verified_at IS NULL';
        elseif ($show === 'blocked') $extra = " AND u.status <> 'active'";
        elseif ($show === 'waiting') $extra = ' AND u.activated = 0';
        elseif ($show === 'masters') {
            if (!$masters) $extra = ' AND 0';
            else {
                $extra = ' AND LOWER(u.email) IN (' . implode(',', array_fill(0, count($masters), '?')) . ')';
                $args = array_merge($args, $masters);
            }
        }
        $st = db()->prepare("SELECT u.*,
                (SELECT COUNT(*) FROM $T a WHERE a.user_id = u.id AND a.expires_at > '$now') sessions,
                (SELECT MAX(a.last_seen_at) FROM $T a WHERE a.user_id = u.id) seen,
                (SELECT COALESCE(SUM(x.size),0) FROM " . t('nodes') . " x WHERE x.user_id = u.id AND x.kind = 'file')
                  + (SELECT COALESCE(SUM(v.size),0) FROM " . t('vault_nodes') . " v WHERE v.user_id = u.id AND v.kind = 'file' AND v.bkey IS NOT NULL)
                  + (SELECT COALESCE(SUM(i.size),0) FROM " . t('temp_items') . " i WHERE i.user_id = u.id AND i.bkey IS NOT NULL) drive,
                (SELECT COALESCE(SUM(v.size),0) FROM " . t('vault_nodes') . " v WHERE v.user_id = u.id AND v.kind = 'file' AND v.bkey IS NOT NULL) vused,
                (SELECT COUNT(*) FROM " . t('nodes') . " x WHERE x.user_id = u.id AND x.kind = 'file') files
            FROM $U u WHERE (u.name LIKE ? OR u.email LIKE ?)$extra ORDER BY u.id DESC LIMIT 1001");
        $st->execute($args);
        $rows = $st->fetchAll();
        $more = count($rows) > 1000;
        if ($more) array_pop($rows);
        // what every person keeps in the other apps of SavOffice (by email): their space is the one of SavDrive
        $other = [];
        foreach (db()->query('SELECT email, app, bytes FROM ' . t('usage') . " WHERE bytes > 0 AND app <> 'savdrive'")->fetchAll() as $g) $other[mb_strtolower($g['email'])][$g['app']] = (int)$g['bytes'];
        $quotas = array_map('intval', array_column(db()->query('SELECT email, quota FROM ' . t('quotas'))->fetchAll(), 'quota', 'email'));
        $vaults = [];
        try {
            $vaults = array_map('intval', array_column(db()->query('SELECT email, quota FROM ' . t('vault_quotas'))->fetchAll(), 'quota', 'email'));
        } catch (PDOException $e) {
            // before the tables of version 17
        }
        $def = default_quota();
        $users = array_map(function ($x) use ($other, $quotas, $vaults, $def) {
            $e = mb_strtolower((string)$x['email']);
            $parts = array_filter(['savdrive' => (int)$x['drive']] + ($other[$e] ?? []));
            arsort($parts);
            $space = $quotas[$e] ?? $def;
            $vq = vault_limit($space, $vaults[$e] ?? null);
            return ['id' => (int)$x['id'], 'name' => (string)$x['name'], 'email' => (string)$x['email'], 'verified' => !empty($x['email_verified_at']),
                'status' => (string)$x['status'], 'reason' => (string)($x['block_reason'] ?? ''), 'note' => (string)($x['block_note'] ?? ''), 'blockedAt' => secs($x['blocked_at'] ?? null),
                'master' => is_master($x), 'activated' => is_activated($x), 'waiting' => isset($x['activated']) && $x['activated'] !== null && !(int)$x['activated'] && !is_master($x),
                'password' => (string)($x['password_hash'] ?? '') !== '', 'savAccount' => !empty($x['sav_sub']), 'google' => !empty($x['google_sub']), 'twoStep' => two_step_on((int)$x['id']), 'picture' => ident_picture($x), 'lang' => (string)($x['ui_lang'] ?? ''),
                'created' => secs($x['created_at']), 'login' => secs($x['last_login_at']), 'seen' => secs($x['seen']), 'sessions' => (int)$x['sessions'],
                'used' => array_sum($parts), 'parts' => (object)$parts, 'files' => (int)$x['files'], 'quota' => $space, 'unlimited' => is_unlimited($space), 'ownQuota' => isset($quotas[$e]),
                // the Vault: what it keeps, the most it can keep, and its limit of its own (null = the share of everybody;
                // vaultWhole = the whole space)
                'vaultUsed' => (int)$x['vused'], 'vaultQuota' => $vq, 'vaultUnlimited' => is_unlimited($vq), 'ownVault' => isset($vaults[$e]), 'vaultWhole' => isset($vaults[$e]) && is_unlimited($vaults[$e])];
        }, $rows);

        // what the masters did to the accounts (the newest first), with the name of who did it
        $audit = array_map(fn($a) => ['action' => $a['action'], 'target' => $a['target'], 'note' => $a['note'], 'at' => secs($a['created_at']), 'by' => (string)($a['admin_name'] ?: $a['admin_email'] ?: '')], admin_log_lines('users', 200));
        $drive = drive_settings();
        send_json(['ok' => true, 'csrf' => $me['csrf_token'] ?? null, 'drive' => $drive, 'me' => (string)$me['email'], 'meId' => (int)$me['id'], 'name' => (string)$me['name'], 'picture' => ident_picture($me),
            'now' => time(), 'stats' => $stats, 'defaultQuota' => $def, 'maxQuota' => MAX_QUOTA, 'reasons' => MOD_BLOCK_REASONS, 'more' => $more, 'users' => $users, 'audit' => $audit]);

    case 'log':
        // ?app=: the log of the administrators of an app of the suite, or of the accounts (users); the last ADMIN_LOG_DAYS
        $app = (string)($_GET['app'] ?? '');
        if ($app !== 'users' && !in_array($app, SUITE_APPS, true)) fail('bad_request', 422);
        send_json(['ok' => true, 'days' => ADMIN_LOG_DAYS, 'log' => array_map(fn($a) => ['action' => $a['action'], 'target' => $a['target'], 'note' => $a['note'], 'at' => secs($a['created_at']),
            'by' => (string)($a['admin_name'] ?: $a['admin_email'] ?: ''), 'email' => (string)$a['admin_email']], admin_log_lines($app))]);

    case 'block':
        $x = target();
        if (is_master($x) || $x['id'] === (int)$me['id']) fail('forbidden', 403);
        $reason = (string)(body_json()['reason'] ?? '');
        if (!in_array($reason, MOD_BLOCK_REASONS, true)) fail('bad_request', 422);
        mod_block_account($me, $x, $reason, trim(mb_substr(str_replace("\r", '', (string)(body_json()['note'] ?? '')), 0, 500)));
        send_json(['ok' => true]);

    case 'unblock':
        $x = target();
        mod_unblock_account($me, $x);
        send_json(['ok' => true]);

    case 'signout':
        $x = target();
        $st = db()->prepare('DELETE FROM ' . t('auth_tokens') . ' WHERE user_id = ?');
        $st->execute([$x['id']]);
        mod_audit($me, 'user_signout', (string)$x['email'], (string)$st->rowCount());
        send_json(['ok' => true, 'ended' => $st->rowCount()]);

    case 'twostep':
        $x = target();
        if (is_master($x) || $x['id'] === (int)$me['id']) fail('forbidden', 403);
        two_step_clear($x['id']);
        mod_audit($me, 'user_twostep', (string)$x['email']);
        send_json(['ok' => true]);

    case 'verify':
        $x = target();
        if (empty($x['email_verified_at'])) {
            db()->prepare('UPDATE ' . t('users') . ' SET email_verified_at = ? WHERE id = ? AND email_verified_at IS NULL')->execute([now_utc(), $x['id']]);
            db()->prepare('DELETE FROM ' . t('email_tokens') . " WHERE user_id = ? AND purpose = 'verify'")->execute([$x['id']]); // its link is no longer needed
            mod_audit($me, 'user_verify', (string)$x['email']);
        }
        send_json(['ok' => true]);

    case 'resend':
        // the same email as at the sign-up (SavDrive, lib/mail.php): its link opens SavDrive, which confirms the account of the suite
        $x = target();
        if (!empty($x['email_verified_at'])) fail('verified', 409);
        if ($x['status'] !== 'active') fail('forbidden', 403);
        if (!mail_settings()) fail('no_mail', 503);
        $st = db()->prepare('SELECT MAX(created_at) FROM ' . t('email_tokens') . " WHERE user_id = ? AND purpose = 'verify'");
        $st->execute([$x['id']]);
        $last = secs($st->fetchColumn() ?: null);
        if ($last && $last > time() - 120) fail('too_soon', 429);
        $L = in_array($x['ui_lang'] ?? '', LANGS, true) ? $x['ui_lang'] : 'en';
        send_account_link($x, $L, 'verify');
        mod_audit($me, 'user_resend', (string)$x['email']);
        send_json(['ok' => true]);

    case 'quota':
        // the space of the whole suite (SavDrive keeps it, by email): bytes of its own, unlimited, or null = the default one
        $x = target();
        $email = mb_strtolower((string)$x['email']);
        $b = body_json();
        $q = !empty($b['unlimited']) ? UNLIMITED : ($b['quota'] ?? null);
        if ($q !== null) {
            $q = (int)$q;
            if ($q < 1048576 || ($q > MAX_QUOTA && $q !== UNLIMITED)) fail('bad_quota', 422);
            db()->prepare('INSERT INTO ' . t('quotas') . ' (email, quota, updated_at) VALUES (?,?,?) ON DUPLICATE KEY UPDATE quota = VALUES(quota), updated_at = VALUES(updated_at)')->execute([$email, $q, now_utc()]);
        } else db()->prepare('DELETE FROM ' . t('quotas') . ' WHERE email = ?')->execute([$email]);
        db()->prepare('UPDATE ' . t('users') . ' SET quota = NULL WHERE id = ?')->execute([$x['id']]);
        $now = email_quota($email) ?? default_quota();
        mod_audit($me, 'user_quota', (string)$x['email'], $q === null ? 'default' : (is_unlimited($q) ? 'unlimited' : (string)$q));
        send_json(['ok' => true, 'quota' => $now, 'unlimited' => is_unlimited($now), 'ownQuota' => $q !== null]);

    case 'vault':
        // the most the Vault of the account can keep (by email, as SavDrive keeps it): bytes of its own, the whole space,
        // or null = the share of the space of everybody
        $x = target();
        $email = mb_strtolower((string)$x['email']);
        $b = body_json();
        $q = !empty($b['whole']) ? UNLIMITED : ($b['quota'] ?? null);
        if ($q !== null) {
            $q = (int)$q;
            if ($q < 1048576 || ($q > MAX_QUOTA && $q !== UNLIMITED)) fail('bad_quota', 422);
            db()->prepare('INSERT INTO ' . t('vault_quotas') . ' (email, quota, updated_at) VALUES (?,?,?) ON DUPLICATE KEY UPDATE quota = VALUES(quota), updated_at = VALUES(updated_at)')->execute([$email, $q, now_utc()]);
        } else db()->prepare('DELETE FROM ' . t('vault_quotas') . ' WHERE email = ?')->execute([$email]);
        mod_audit($me, 'user_vault', (string)$x['email'], $q === null ? 'default' : (is_unlimited($q) ? 'whole' : (string)$q));
        $now = vault_limit(email_quota($email) ?? default_quota(), email_vault_quota($email));
        send_json(['ok' => true, 'vaultQuota' => $now, 'vaultUnlimited' => is_unlimited($now)]);

    case 'settings':
        if (!$post) send_json(['ok' => true, 'csrf' => $me['csrf_token'] ?? null, 'me' => (string)$me['email'], 'meId' => (int)$me['id'], 'name' => (string)$me['name'], 'picture' => ident_picture($me),
            'drive' => drive_settings(), 'maxQuota' => MAX_QUOTA]);
        // the space of the accounts without one of their own, the share of it their Vault
        // can use, how many files an upload sends at the same time, whether new accounts can use SavDrive at once
        $b = body_json();
        $said = [];
        if (isset($b['defaultQuota'])) {
            $q = (int)$b['defaultQuota'];
            if ($q < 1048576 || $q > MAX_QUOTA) fail('bad_quota', 422);
            if ($q !== default_quota()) $said[] = 'space ' . $q;
            set_setting('default_quota', (string)$q);
            if (!function_exists('savspace_default_forget')) require_once dirname(__DIR__) . '/lib/space.php';
            savspace_default_forget(); // the first page of SavDrive and the site show the new space at once
        }
        if (isset($b['vaultPercent'])) {
            $p = (int)$b['vaultPercent'];
            if ($p < 1 || $p > 100) fail('bad_percent', 422);
            if ($p !== vault_percent()) $said[] = 'vault ' . $p;
            set_setting('vault_percent', (string)$p);
        }
        if (isset($b['upParallel'])) {
            $p = (int)$b['upParallel'];
            if ($p < 1 || $p > 10) fail('bad_parallel', 422);
            if ($p !== up_parallel()) $said[] = 'uploads ' . $p;
            set_setting('up_parallel', (string)$p);
        }
        if (isset($b['defaultActive'])) {
            $on = !empty($b['defaultActive']);
            if ($on !== default_active()) $said[] = 'active ' . ($on ? 1 : 0);
            set_setting('default_active', $on ? '1' : '0');
        }
        if ($said) mod_audit($me, 'drive_settings', 'SavDrive', implode(', ', $said));
        send_json(['ok' => true]);

    case 'activate':
        // SavDrive and SavPhotos for the account: activated (told by email) or not (signed out everywhere)
        $x = target();
        $on = !empty(body_json()['on']);
        if (is_master($x)) fail('forbidden', 403);
        if ((bool)$x['activated'] !== $on || $x['activated'] === null) {
            db()->prepare('UPDATE ' . t('users') . ' SET activated = ?, activated_at = ? WHERE id = ?')->execute([$on ? 1 : 0, $on ? now_utc() : null, $x['id']]);
            if (!$on) db()->prepare('DELETE FROM ' . t('auth_tokens') . ' WHERE user_id = ?')->execute([$x['id']]);
            elseif (!empty($x['email_verified_at']) && mail_settings()) {
                $L = in_array($x['ui_lang'], LANGS, true) ? $x['ui_lang'] : 'en';
                $M = mail_t($L);
                send_notice((string)$x['email'], (string)$x['name'], $L, $M['active_subject'], $M['active_title'],
                    [fill($M['hello'], ['name' => $x['name']]), fill($M['active_body'], ['quota' => human_bytes(user_quota($x))])], app_url(), $M['active_button']);
            }
            mod_audit($me, $on ? 'user_activate' : 'user_deactivate', (string)$x['email']);
        }
        send_json(['ok' => true]);

    case 'delete':
        $x = target();
        if (is_master($x) || $x['id'] === (int)$me['id']) fail('forbidden', 403); // a master is removed from credentials.php first
        if (mb_strtolower(trim((string)(body_json()['email'] ?? ''))) !== mb_strtolower((string)$x['email'])) fail('confirm', 422);
        db()->prepare('DELETE FROM ' . t('users') . ' WHERE id = ?')->execute([$x['id']]);
        delete_user_storage($x['id']);
        mod_audit($me, 'user_delete', (string)$x['email'], (string)$x['name']);
        send_json(['ok' => true]);

    default:
        fail('not_found', 404);
}
