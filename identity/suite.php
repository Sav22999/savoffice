<?php
/**
 * SavOffice — ONE account for all the apps of the suite. An account made in any app (email and password, or SavAccount)
 * is the account of every app; signing in or out in one app does it in all of them.
 *
 *   - The accounts are the tables of SavSchedules (its credentials.php, prefix "sch_"): users, auth_tokens (the sessions),
 *     email_tokens (links to confirm the address and to reset the password). Every app reads and writes them through t():
 *     t('users') is always these tables, whatever the prefix of the app (suite_table()).
 *   - One session cookie, SUITE_COOKIE, set on the path of every app (suite_paths()): HttpOnly, never on the rest of the site.
 *   - What belongs to one app stays in its own tables, with its own prefix (sd_documents, dr_nodes…), tied to the account by a
 *     foreign key on users.id: deleting the account deletes what it had in every app of the same database. The settings of
 *     an app live in its own table (sd_profiles, nb_profiles…), never in users.prefs, which SavSchedules and the apps that
 *     always shared its accounts use.
 *   - A few columns on the account belong to one app and are added by suite_install(): blocks by the admins (block_reason,
 *     block_note, blocked_at), the settings of SavPresentations (settings), the space and activation of SavDrive (quota,
 *     activated, activated_at), the favourite templates of SavNewsletters (fav_templates), the order of the apps chosen by the
 *     account (app_order: the grid of every app and SavOffice for Mac; suite_order_get()), the sections of the home of each
 *     app (home_layout: suite_home_get()), what the checker of the texts marks (spell: suite_spell_get()).
 *   - The accounts may live in another database of the same server (SavNewsletters): the tables are then named with their
 *     database (`db`.`sch_users`), and the same MySQL user must be able to reach both.
 *
 * Once only (the suite was in testing, 2026-11): an app that still had accounts of its own drops all its tables the first
 * time it runs with this file (suite_reset_app()), and starts again on the shared accounts.
 */
declare(strict_types=1);

if (defined('SUITE_COOKIE')) return;

const SUITE_COOKIE = 'savoffice_auth';
const SUITE_APPS = ['savauthenticator', 'savbooks', 'savcalendar', 'savchats', 'savclasses', 'savcompresser', 'savcontacts', 'savconverter',
    'savdiagrams', 'savdiary', 'savdocuments', 'savdrive', 'savforms', 'savinvites', 'savmail', 'savnewsletters', 'savnotes', 'savpdfs', 'savphotos',
    'savpodcasts', 'savpresentations', 'savreads', 'savschedules', 'savscores', 'savsplits', 'savspreadsheets', 'savtasks', 'savtrackers',
    'savwhiteboard'];
const SUITE_TABLES = ['users', 'auth_tokens', 'email_tokens'];
/** Other places of the site that need to know who is signed in: the guide of SavOffice (its ratings and admin area), and the
 * apps still in experiment, which share the session before they join SUITE_APPS. */
const SUITE_COOKIE_ALSO = ['help'];

/** Where the accounts are: the database and the prefix of SavSchedules. Null when SavSchedules has no credentials.php. */
function suite_accounts(): ?array
{
    static $c = false;
    if ($c !== false) return $c;
    $file = (getenv('SAVOFFICE_CREDENTIALS') ?: getenv('SAVSCHEDULES_CREDENTIALS')) ?: dirname(__DIR__) . '/savschedules/credentials.php';
    if (!is_file($file)) return $c = null;
    $read = static function (string $file): array {
        $localhost_db = $username_db = $password_db = $database_name = null;
        $table_prefix = 'sch_';
        require $file;
        return [(string)$database_name, (string)($table_prefix ?: 'sch_')];
    };
    [$db, $prefix] = $read($file);
    if (!preg_match('/^[A-Za-z0-9_]{1,20}$/', $prefix) || !preg_match('/^[A-Za-z0-9_$-]{1,64}$/', $db)) return $c = null;
    return $c = ['db' => $db, 'prefix' => $prefix];
}

/** An account table seen from an app whose own database is $appDb: `sch_users`, or `db`.`sch_users` in another database. */
function suite_table(string $name, string $appDb): string
{
    $a = suite_accounts();
    if (!$a) throw new RuntimeException('SavOffice: the accounts need savschedules/credentials.php');
    $t = '`' . $a['prefix'] . $name . '`';
    return $appDb !== '' && $a['db'] !== $appDb ? '`' . $a['db'] . '`.' . $t : $t;
}

/** [database or null for the current one, table] of a name made by suite_table() or t(), for information_schema. */
function suite_table_parts(string $quoted): array
{
    $parts = array_map(fn($x) => trim($x, '`'), explode('`.`', $quoted));
    return count($parts) === 2 ? [$parts[0], $parts[1]] : [null, $parts[0]];
}

/** The paths of the session cookie: every app of the suite, next to the one asking ("/savdocuments/", "/savtasks/"…), and the guide. */
function suite_paths(string $appBase): array
{
    $parent = rtrim(dirname(rtrim($appBase, '/')), '/');
    return array_map(fn($a) => $parent . '/' . $a . '/', array_merge(SUITE_APPS, SUITE_COOKIE_ALSO));
}

/** The cookie of the session on every app of the suite. */
function suite_set_cookie(string $value, int $expires, string $appBase, bool $secure): void
{
    foreach (suite_paths($appBase) as $path) setcookie(SUITE_COOKIE, $value, ['expires' => $expires, 'path' => $path, 'secure' => $secure, 'httponly' => true, 'samesite' => 'Lax']);
}

/**
 * The account tables, when no app made them yet (the same as SavSchedules makes them), and the columns some apps keep on
 * the account. Cheap when everything is there: one read of information_schema.
 */
function suite_install(PDO $pdo, string $appDb): void
{
    $a = suite_accounts();
    if (!$a) throw new RuntimeException('SavOffice: the accounts need savschedules/credentials.php');
    $p = $a['prefix'];
    $u = suite_table('users', $appDb);
    $e = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
    $pdo->exec("CREATE TABLE IF NOT EXISTS $u (
        `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        `name` VARCHAR(80) NOT NULL,
        `email` VARCHAR(190) NOT NULL,
        `email_verified_at` DATETIME NULL,
        `password_hash` VARCHAR(255) NOT NULL DEFAULT '',
        `google_sub` VARCHAR(64) NULL,
        `ui_lang` VARCHAR(5) NOT NULL DEFAULT 'en',
        `prefs` TEXT NULL,
        `status` ENUM('active','disabled','blocked') NOT NULL DEFAULT 'active',
        `created_at` DATETIME NOT NULL,
        `last_login_at` DATETIME NULL,
        UNIQUE KEY `uq_email` (`email`),
        UNIQUE KEY `uq_google` (`google_sub`)
    ) $e");
    $pdo->exec('CREATE TABLE IF NOT EXISTS ' . suite_table('auth_tokens', $appDb) . " (
        `token_hash` CHAR(64) NOT NULL PRIMARY KEY,
        `user_id` INT UNSIGNED NOT NULL,
        `csrf_token` CHAR(48) NOT NULL,
        `created_at` DATETIME NOT NULL,
        `last_seen_at` DATETIME NOT NULL,
        `expires_at` DATETIME NOT NULL,
        KEY `ix_user` (`user_id`),
        CONSTRAINT `fk_{$p}tok_user` FOREIGN KEY (`user_id`) REFERENCES $u (`id`) ON DELETE CASCADE
    ) $e");
    $pdo->exec('CREATE TABLE IF NOT EXISTS ' . suite_table('email_tokens', $appDb) . " (
        `token_hash` CHAR(64) NOT NULL PRIMARY KEY,
        `user_id` INT UNSIGNED NOT NULL,
        `purpose` VARCHAR(10) NOT NULL DEFAULT 'verify',
        `created_at` DATETIME NOT NULL,
        `expires_at` DATETIME NOT NULL,
        KEY `ix_user` (`user_id`),
        CONSTRAINT `fk_{$p}etok_user` FOREIGN KEY (`user_id`) REFERENCES $u (`id`) ON DELETE CASCADE
    ) $e");
    // the columns of single apps, and the "blocked" status of SavPresentations
    [$db, $table] = suite_table_parts($u);
    $st = $pdo->prepare('SELECT column_name, column_type FROM information_schema.columns WHERE table_schema = COALESCE(?, DATABASE()) AND table_name = ?');
    $st->execute([$db, $table]);
    $have = [];
    foreach ($st->fetchAll(PDO::FETCH_NUM) as [$name, $type]) $have[strtolower($name)] = strtolower($type);
    $want = [
        'block_reason' => "VARCHAR(20) NOT NULL DEFAULT ''",
        'block_note' => "VARCHAR(500) NOT NULL DEFAULT ''",
        'blocked_at' => 'DATETIME NULL',
        'settings' => 'TEXT NULL',
        'activated' => 'TINYINT(1) NULL',
        'activated_at' => 'DATETIME NULL',
        'quota' => 'BIGINT UNSIGNED NULL',
        'fav_templates' => "VARCHAR(1000) NOT NULL DEFAULT '[]'",
        'app_order' => SUITE_ORDER_COLUMN,
        'home_layout' => SUITE_HOME_COLUMN,
        'spell' => SUITE_SPELL_COLUMN,
    ];
    $add = [];
    foreach ($want as $name => $def) if (!isset($have[$name])) $add[] = "ADD COLUMN `$name` $def";
    if (isset($have['status']) && strpos($have['status'], "'blocked'") === false) $add[] = "MODIFY `status` ENUM('active','disabled','blocked') NOT NULL DEFAULT 'active'";
    if ($add) $pdo->exec("ALTER TABLE $u " . implode(', ', $add));
}

// ---------- the order of the apps

const SUITE_ORDER_COLUMN = "VARCHAR(400) NOT NULL DEFAULT ''";

/**
 * The order of the apps chosen by the account: the same in the grid of every app (../assets/savoffice/savoffice.js) and in
 * SavOffice for Mac (the Toolbox, the menus), where the apps not installed are skipped. A list of slugs of SUITE_APPS, kept
 * as text with commas in users.app_order; an app missing from it (a new app of the suite) goes after the others, in
 * alphabetical order. Empty: alphabetical. SavSchedules, the owner of the accounts, gives it (suite.order, suite.order.set).
 * The column is added the first time it is needed, whichever app made the accounts.
 */
function suite_order_clean($list): array
{
    if (!is_array($list)) return [];
    $out = [];
    foreach ($list as $x) if (is_string($x) && in_array($x, SUITE_APPS, true) && !in_array($x, $out, true)) $out[] = $x;
    return $out;
}

function suite_order_run(callable $q)
{
    try {
        return $q();
    } catch (PDOException $e) {
        if (($e->errorInfo[1] ?? 0) !== 1054) throw $e; // unknown column: the accounts were made before the order existed
        db()->exec('ALTER TABLE ' . t('users') . ' ADD COLUMN `app_order` ' . SUITE_ORDER_COLUMN);
        return $q();
    }
}

function suite_order_get(int $uid): array
{
    $v = suite_order_run(function () use ($uid) {
        $st = db()->prepare('SELECT app_order FROM ' . t('users') . ' WHERE id = ?');
        $st->execute([$uid]);
        return (string)$st->fetchColumn();
    });
    return suite_order_clean($v === '' ? [] : explode(',', $v));
}

function suite_order_set(int $uid, $list): array
{
    $list = suite_order_clean($list);
    suite_order_run(fn() => db()->prepare('UPDATE ' . t('users') . ' SET app_order = ? WHERE id = ?')->execute([implode(',', $list), $uid]));
    return $list;
}

// ---------- the log of the administrators

/** How long a line of the log of the administrators is kept. */
const ADMIN_LOG_DAYS = 7;

/**
 * The log of the administrators of every app (SavOffice Admin, Settings > <app> > Log): who looked at, suspended, decided,
 * blocked what, and when. One table next to the accounts (`db`.`<prefix>admin_log`, whatever the database of the app),
 * made the first time it is needed; a line older than ADMIN_LOG_DAYS is deleted at each write and each read. Writing never
 * stops the action it notes: a failure only goes to the error log of PHP.
 */
function admin_log_table(): string
{
    $a = suite_accounts();
    if (!$a) throw new RuntimeException('SavOffice: the accounts need savschedules/credentials.php');
    return '`' . $a['db'] . '`.`' . $a['prefix'] . 'admin_log`';
}

function admin_log_run(callable $q)
{
    try {
        return $q();
    } catch (PDOException $e) {
        if (($e->errorInfo[1] ?? 0) !== 1146) throw $e; // no table yet
        db()->exec('CREATE TABLE IF NOT EXISTS ' . admin_log_table() . ' (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `app` VARCHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
            `admin_id` INT UNSIGNED NULL,
            `admin_name` VARCHAR(190) NOT NULL DEFAULT \'\',
            `admin_email` VARCHAR(190) NOT NULL DEFAULT \'\',
            `action` VARCHAR(40) NOT NULL,
            `target` VARCHAR(190) NOT NULL DEFAULT \'\',
            `note` VARCHAR(500) NOT NULL DEFAULT \'\',
            `created_at` DATETIME NOT NULL,
            KEY `ix_app` (`app`, `created_at`),
            KEY `ix_time` (`created_at`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci');
        return $q();
    }
}

/** The oldest time a line may have (UTC, as the table keeps it). */
function admin_log_cutoff(): string
{
    return gmdate('Y-m-d H:i:s', time() - ADMIN_LOG_DAYS * 86400);
}

/** Deletes the lines older than ADMIN_LOG_DAYS. */
function admin_log_purge(): void
{
    admin_log_run(fn() => db()->prepare('DELETE FROM ' . admin_log_table() . ' WHERE created_at < ?')->execute([admin_log_cutoff()]));
}

/** A line of the log: $app one of SUITE_APPS or 'users' (the accounts), $admin the account row of the administrator. */
function admin_log(string $app, array $admin, string $action, string $target = '', string $note = '', ?string $at = null): void
{
    try {
        admin_log_run(fn() => db()->prepare('INSERT INTO ' . admin_log_table() . ' (app, admin_id, admin_name, admin_email, action, target, note, created_at) VALUES (?,?,?,?,?,?,?,?)')
            ->execute([substr($app, 0, 24), isset($admin['id']) ? (int)$admin['id'] : null, mb_substr((string)($admin['name'] ?? ''), 0, 190), mb_substr((string)($admin['email'] ?? ''), 0, 190),
                substr($action, 0, 40), mb_substr($target, 0, 190), mb_substr($note, 0, 500), $at ?? gmdate('Y-m-d H:i:s')]));
        admin_log_purge();
    } catch (Throwable $e) {
        error_log('SavOffice: the log of the administrators cannot be written: ' . $e->getMessage());
    }
}

/** The lines of one app (null: every app), newest first. */
function admin_log_read(?string $app, int $limit = 300): array
{
    admin_log_purge();
    return admin_log_run(function () use ($app, $limit) {
        $st = db()->prepare('SELECT app, admin_name, admin_email, action, target, note, created_at FROM ' . admin_log_table() . ($app !== null ? ' WHERE app = ?' : '')
            . ' ORDER BY id DESC LIMIT ' . max(1, min(1000, $limit)));
        $st->execute($app !== null ? [$app] : []);
        return $st->fetchAll(PDO::FETCH_ASSOC);
    });
}

/**
 * Once: the old log of an app (its <prefix>audit table: admin_id, action, target, note, created_at) moves here, its last
 * ADMIN_LOG_DAYS only, and the old table is emptied. $users: the accounts table as the app names it; $appOf(action): the app
 * of a line. Nothing happens when the old table is missing or empty.
 */
function admin_log_adopt(string $legacy, string $users, callable $appOf): void
{
    try {
        $max = (int)db()->query("SELECT COALESCE(MAX(id), 0) FROM $legacy")->fetchColumn();
        if (!$max) return;
        $st = db()->prepare("SELECT a.action, a.target, a.note, a.created_at, a.admin_id, u.name, u.email FROM $legacy a LEFT JOIN $users u ON u.id = a.admin_id WHERE a.id <= ? AND a.created_at >= ? ORDER BY a.id");
        $st->execute([$max, admin_log_cutoff()]);
        $rows = $st->fetchAll(PDO::FETCH_ASSOC);
        $del = db()->prepare("DELETE FROM $legacy WHERE id <= ?");
        $del->execute([$max]);
        if (!$del->rowCount()) return; // another request moved them
        foreach ($rows as $x) admin_log($appOf((string)$x['action']), ['id' => $x['admin_id'], 'name' => $x['name'] ?? '', 'email' => $x['email'] ?? ''], (string)$x['action'], (string)$x['target'], (string)$x['note'], (string)$x['created_at']);
    } catch (Throwable $e) {
        if (!($e instanceof PDOException && ($e->errorInfo[1] ?? 0) === 1146)) error_log('SavOffice: the old log cannot be moved: ' . $e->getMessage());
    }
}

/**
 * The numbers of an app for SavOffice Admin (Settings > <app> > Overview): ['name' => table as t() takes it], each the count of
 * its rows; a table missing (the app never ran) counts 0. Never the content.
 */
function admin_numbers(array $tables): array
{
    $out = [];
    foreach ($tables as $k => $tab) {
        try {
            $out[$k] = (int)db()->query('SELECT COUNT(*) FROM ' . t($tab))->fetchColumn();
        } catch (PDOException $e) {
            if (($e->errorInfo[1] ?? 0) !== 1146) throw $e;
            $out[$k] = 0;
        }
    }
    return $out;
}

// ---------- the sections of the home of each app

const SUITE_HOME_COLUMN = 'TEXT NULL';

/**
 * The sections of the home of each app chosen by the account (../assets/savoffice/savoffice.js, SavOffice.home): which are
 * pinned in the side menu and in which order. JSON in users.home_layout: {"savdrive": {"o": [ids in order], "h": [ids not
 * pinned], "s": [ids pinned that an app leaves out at first]}, …}; an app missing: its own sections. The ids are the app's,
 * not checked here beyond their shape. Read and written through suite.home and suite.home.set (savschedules/api, next to
 * suite.order); the column is added the first time it is needed, whichever app made the accounts.
 */
function suite_home_clean($all): array
{
    $ids = function ($l): array {
        if (!is_array($l)) return [];
        $out = [];
        foreach ($l as $x) if (is_string($x) && preg_match('/^[a-z0-9_-]{1,24}$/', $x) && !in_array($x, $out, true) && count($out) < 40) $out[] = $x;
        return $out;
    };
    $out = [];
    if (is_array($all)) foreach ($all as $app => $x) {
        if (is_string($app) && in_array($app, SUITE_APPS, true) && is_array($x)) $out[$app] = ['o' => $ids($x['o'] ?? []), 'h' => $ids($x['h'] ?? []), 's' => $ids($x['s'] ?? [])];
    }
    return $out;
}

function suite_home_run(callable $q)
{
    try {
        return $q();
    } catch (PDOException $e) {
        if (($e->errorInfo[1] ?? 0) !== 1054) throw $e; // unknown column: the accounts were made before the home could be chosen
        db()->exec('ALTER TABLE ' . t('users') . ' ADD COLUMN `home_layout` ' . SUITE_HOME_COLUMN);
        return $q();
    }
}

function suite_home_get(int $uid): array
{
    $v = suite_home_run(function () use ($uid) {
        $st = db()->prepare('SELECT home_layout FROM ' . t('users') . ' WHERE id = ?');
        $st->execute([$uid]);
        return (string)$st->fetchColumn();
    });
    return suite_home_clean($v === '' ? [] : json_decode($v, true));
}

/** The choice of one app (null: back to its own sections); the other apps keep theirs. */
function suite_home_set(int $uid, string $app, $home): array
{
    if (!in_array($app, SUITE_APPS, true)) return suite_home_get($uid);
    $all = suite_home_get($uid);
    $one = is_array($home) ? (suite_home_clean([$app => $home])[$app] ?? null) : null;
    if ($one) $all[$app] = $one; else unset($all[$app]);
    $json = $all ? json_encode($all, JSON_UNESCAPED_SLASHES) : null;
    suite_home_run(fn() => db()->prepare('UPDATE ' . t('users') . ' SET home_layout = ? WHERE id = ?')->execute([$json, $uid]));
    return $all;
}

// ---------- the checker of the texts

const SUITE_SPELL_COLUMN = 'MEDIUMTEXT NULL';
const SUITE_SPELL_LANGS = ['it', 'en', 'fr', 'de', 'es', 'pt', 'nl', 'pl', 'ro'];

/**
 * What the checker of the texts marks (../assets/savoffice/spell/spell.js, SavOffice.spell): which mistakes, in which languages,
 * and the words the person added to their dictionary; the same in every app. JSON in users.spell; empty: all of it, in the
 * language of the app and English. Read and written through suite.spell and suite.spell.set (savschedules/api, next to
 * suite.home); the column is added the first time it is needed, whichever app made the accounts.
 */
function suite_spell_clean($x): array
{
    if (!is_array($x) || !$x) return [];
    $out = [];
    foreach (['on', 'spelling', 'grammar', 'style', 'ai'] as $k) $out[$k] = ($x[$k] ?? true) !== false;
    $out['langs'] = is_array($x['langs'] ?? null) ? array_values(array_intersect(SUITE_SPELL_LANGS, array_filter($x['langs'], 'is_string'))) : null;
    $words = [];
    foreach (is_array($x['words'] ?? null) ? $x['words'] : [] as $w) if (is_string($w) && count($words) < 2000 && preg_match('/^[\p{L}\p{M}\p{N}\'’.\-]{1,60}$/u', $w)) $words[$w] = true;
    $out['words'] = array_map('strval', array_keys($words));
    return $out;
}

function suite_spell_run(callable $q)
{
    try {
        return $q();
    } catch (PDOException $e) {
        if (($e->errorInfo[1] ?? 0) !== 1054) throw $e; // unknown column: the accounts were made before the checker
        db()->exec('ALTER TABLE ' . t('users') . ' ADD COLUMN `spell` ' . SUITE_SPELL_COLUMN);
        return $q();
    }
}

function suite_spell_get(int $uid): array
{
    $v = suite_spell_run(function () use ($uid) {
        $st = db()->prepare('SELECT spell FROM ' . t('users') . ' WHERE id = ?');
        $st->execute([$uid]);
        return (string)$st->fetchColumn();
    });
    return suite_spell_clean($v === '' ? [] : json_decode($v, true));
}

function suite_spell_set(int $uid, $spell): array
{
    $now = suite_spell_clean($spell);
    $json = $now ? json_encode($now, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) : null;
    suite_spell_run(fn() => db()->prepare('UPDATE ' . t('users') . ' SET spell = ? WHERE id = ?')->execute([$json, $uid]));
    return $now;
}

// ---------- what is out of the lists of each app

/**
 * The items an account took out of the lists of an app (My documents, My PDFs…) without deleting them
 * (../assets/savoffice/savoffice.js, SavOffice.lists): always = 1 hidden for good, 0 only until it is opened again. The ids are
 * the app's, not checked here beyond their shape. Read and written through suite.hidden and suite.hidden.set
 * (savschedules/api, next to suite.home); the table, next to the one of the accounts, is made the first time it is needed.
 */
const SUITE_HIDDEN_MAX = 5000; // of one account in one app

function suite_hidden_run(callable $q)
{
    try {
        return $q();
    } catch (PDOException $e) {
        if (($e->errorInfo[1] ?? 0) !== 1146) throw $e; // no table yet
        db()->exec('CREATE TABLE IF NOT EXISTS ' . t('hidden_items') . ' (
            `user_id` INT UNSIGNED NOT NULL,
            `app` VARCHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
            `item` VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
            `always` TINYINT(1) NOT NULL DEFAULT 0,
            PRIMARY KEY (`user_id`, `app`, `item`),
            FOREIGN KEY (`user_id`) REFERENCES ' . t('users') . ' (`id`) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci');
        return $q();
    }
}

/** {"savpdfs": {"12": 1, …}, …}, objects also when empty. */
function suite_hidden_get(int $uid): object
{
    $rows = suite_hidden_run(function () use ($uid) {
        $st = db()->prepare('SELECT app, item, always FROM ' . t('hidden_items') . ' WHERE user_id = ?');
        $st->execute([$uid]);
        return $st->fetchAll(PDO::FETCH_NUM);
    });
    $out = new stdClass();
    foreach ($rows as [$app, $item, $always]) {
        $out->$app ??= new stdClass();
        $out->$app->{(string)$item} = (int)$always;
    }
    return $out;
}

/** The changes of one app: {"<id>": 0 | 1 | null (back in the lists)}. */
function suite_hidden_set(int $uid, string $app, $items): void
{
    if (!in_array($app, SUITE_APPS, true) || !is_array($items)) return;
    $add = suite_hidden_run(fn() => db()->prepare('INSERT INTO ' . t('hidden_items') . ' (user_id, app, item, always) SELECT ?, ?, ?, ? FROM DUAL
        WHERE (SELECT COUNT(*) FROM ' . t('hidden_items') . ' x WHERE x.user_id = ? AND x.app = ?) < ' . SUITE_HIDDEN_MAX . ' ON DUPLICATE KEY UPDATE always = VALUES(always)'));
    foreach (array_slice($items, 0, 500, true) as $id => $x) {
        $id = (string)$id;
        if (!preg_match('/^[A-Za-z0-9_-]{1,64}$/', $id)) continue;
        if ($x === null) suite_hidden_run(fn() => db()->prepare('DELETE FROM ' . t('hidden_items') . ' WHERE user_id = ? AND app = ? AND item = ?')->execute([$uid, $app, $id]));
        else suite_hidden_run(fn() => $add->execute([$uid, $app, $id, $x ? 1 : 0, $uid, $app]));
    }
}

/**
 * Once only: an app that still has accounts of its own (its table "<prefix>users") drops ALL its tables, the accounts and
 * everything they had, so that it starts again on the shared accounts. True when it did.
 */
function suite_reset_app(PDO $pdo, string $prefix): bool
{
    $a = suite_accounts();
    if (!$a || $prefix === '' || $prefix === $a['prefix'] || !preg_match('/^[A-Za-z0-9_]{1,20}$/', $prefix)) return false;
    $like = $pdo->quote(addcslashes($prefix, '_%\\') . '%');
    if (!$pdo->query('SHOW TABLES LIKE ' . $pdo->quote(addcslashes($prefix, '_%\\') . 'users'))->fetchColumn()) return false;
    $tables = $pdo->query("SHOW TABLES LIKE $like")->fetchAll(PDO::FETCH_COLUMN);
    $pdo->exec('SET FOREIGN_KEY_CHECKS = 0');
    try {
        foreach ($tables as $t) if (strpos((string)$t, $prefix) === 0) $pdo->exec('DROP TABLE IF EXISTS `' . str_replace('`', '', (string)$t) . '`');
    } finally {
        $pdo->exec('SET FOREIGN_KEY_CHECKS = 1');
    }
    error_log("SavOffice: the tables $prefix* were dropped, the app now uses the accounts of the suite");
    return true;
}

/* ---------- an address that was never confirmed ----------
 *
 * Anyone can register an address they do not own: the account stays unconfirmed, with the password they chose. If the
 * real owner then confirmed it (registering in turn, or pressing the link of an email), the stranger's password and
 * sessions stayed valid on a confirmed account. So:
 *   - registering again an unconfirmed address gives the account to who registers NOW: their name and password replace
 *     the old ones and every session opened before ends (suite_register_again(), called by auth.register of each app);
 *   - an address registered more than once is contended: the password counts only for the browser that chose it. That
 *     browser gets a cookie (SUITE_REG_COOKIE) whose hash is kept on the account (users.reg_hash); if the link of the
 *     email is opened anywhere else, the address is confirmed and whoever opened it is signed in, but the account is
 *     left WITHOUT a password (one is set from the account settings or with "forgot password");
 *   - the first confirmation of an address ends the sessions opened before it (suite_first_verify(), auth.verify).
 * An address registered once keeps its password wherever the link is opened (the usual case: the link read on a phone).
 * They use db(), t(), app_base_path() and is_https() of the app that calls them.
 */
const SUITE_REG_COOKIE = 'savoffice_reg';

/** users.reg_hash, added the first time it is needed (the accounts may have been made before it existed). */
function suite_reg_query(string $sql, array $args): PDOStatement
{
    try {
        $st = db()->prepare($sql);
        $st->execute($args);
        return $st;
    } catch (PDOException $e) {
        if ($e->getCode() !== '42S22') throw $e;
        db()->exec('ALTER TABLE ' . t('users') . ' ADD COLUMN `reg_hash` CHAR(64) NULL');
        $st = db()->prepare($sql);
        $st->execute($args);
        return $st;
    }
}

/** True when the account now has the name and password of this registration, and a new link has to be sent. */
function suite_register_again(array $row, string $name, string $password): bool
{
    if (!empty($row['email_verified_at'])) return false;
    $reg = bin2hex(random_bytes(32));
    $st = suite_reg_query('UPDATE ' . t('users') . ' SET name = ?, password_hash = ?, reg_hash = ? WHERE id = ? AND email_verified_at IS NULL',
        [$name, password_hash($password, PASSWORD_DEFAULT), hash('sha256', $reg), $row['id']]);
    if ($st->rowCount() !== 1) return false;
    db()->prepare('DELETE FROM ' . t('auth_tokens') . ' WHERE user_id = ?')->execute([$row['id']]);
    setcookie(SUITE_REG_COOKIE, $reg, ['expires' => time() + 8 * 86400, 'path' => app_base_path(), 'secure' => is_https(), 'httponly' => true, 'samesite' => 'Lax']);
    return true;
}

/** Called by auth.verify before the address is marked as confirmed: see above. Nothing for an address already confirmed. */
function suite_first_verify(int $uid): void
{
    $u = suite_reg_query('SELECT email_verified_at, reg_hash FROM ' . t('users') . ' WHERE id = ?', [$uid])->fetch();
    if (!$u || $u['email_verified_at'] !== null) return;
    db()->prepare('DELETE FROM ' . t('auth_tokens') . ' WHERE user_id = ?')->execute([$uid]);
    if ($u['reg_hash'] === null) return;
    $reg = $_COOKIE[SUITE_REG_COOKIE] ?? '';
    $mine = is_string($reg) && preg_match('/^[a-f0-9]{64}$/', $reg) && hash_equals((string)$u['reg_hash'], hash('sha256', $reg));
    db()->prepare('UPDATE ' . t('users') . ' SET reg_hash = NULL' . ($mine ? '' : ", password_hash = ''") . ' WHERE id = ?')->execute([$uid]);
    setcookie(SUITE_REG_COOKIE, '', ['expires' => time() - 3600, 'path' => app_base_path(), 'secure' => is_https(), 'httponly' => true, 'samesite' => 'Lax']);
}

/* ---------- SavOffice for Mac: signing in in the browser, the session back to the app ----------
 *
 * Passkeys (Touch ID, the iCloud Keychain) work only in the browsers Apple allows, not inside SavOffice for Mac. So the
 * app can sign in in the browser and get the session back:
 *   1. the app opens  /signin.php?n=<nonce>  in the browser (the nonce: random, known only to it), which goes on to
 *      <SavSchedules>/api/?r=auth.handoff&n=<nonce>  (older apps open that one directly);
 *   2. signed in there already: a code for one use (SUITE_HANDOFF_MINUTES) is made and the browser goes back to
 *      /signin.php?handoff=ready, which opens  savoffice://signed-in?code=…&n=…  (the app); not signed in: off to SavAccount,
 *      and back here when it is done (a new account, or one to join to SavAccount, is confirmed on the way on that same page);
 *   3. the app sends the code and its nonce to  auth.handoff.redeem  and gets a session of its own (its own cookie).
 * The session itself never travels: only the code, which works once, for minutes, with the nonce of who asked for it. It
 * goes to ../signin.php in a cookie of that page alone (SUITE_HANDOFF_DONE), never in an address. Every page the browser
 * shows is a page of SavOffice (../signin.php), never one of SavSchedules, which only keeps the accounts.
 * Called by the API of SavSchedules (the owner of the accounts): it uses its db(), t(), current_user(), body()…
 */
const SUITE_HANDOFF_COOKIE = 'savoffice_handoff';
const SUITE_HANDOFF_DONE = 'savoffice_handoff_done'; // "<code>.<nonce>", read once by ../signin.php
const SUITE_HANDOFF_MINUTES = 3;

/** The page of SavOffice for signing in in the browser: /signin.php, next to the folders of the apps. */
function suite_signin_page(): string
{
    return rtrim(dirname(rtrim(app_base_path(), '/')), '/') . '/signin.php';
}

function suite_handoff_install(): void
{
    $a = suite_accounts();
    $p = $a ? $a['prefix'] : 'sch_';
    db()->exec('CREATE TABLE IF NOT EXISTS ' . t('handoffs') . " (
        `code_hash` CHAR(64) NOT NULL PRIMARY KEY,
        `user_id` INT UNSIGNED NOT NULL,
        `nonce` CHAR(64) NOT NULL,
        `created_at` DATETIME NOT NULL,
        `expires_at` DATETIME NOT NULL,
        KEY `ix_expires` (`expires_at`),
        CONSTRAINT `fk_{$p}hand_user` FOREIGN KEY (`user_id`) REFERENCES " . t('users') . ' (`id`) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci');
    db()->exec('DELETE FROM ' . t('handoffs') . ' WHERE expires_at < UTC_TIMESTAMP()');
}

/** GET auth.handoff (in the browser). $savStart(): the address of SavAccount to sign in, coming back here. */
function suite_handoff(callable $savStart, bool $savEnabled): void
{
    $n = (string)($_GET['n'] ?? ($_COOKIE[SUITE_HANDOFF_COOKIE] ?? ''));
    if (!preg_match('/^[a-f0-9]{32,64}$/', $n)) suite_handoff_page('expired');
    $cookie = fn(string $v, int $exp) => setcookie(SUITE_HANDOFF_COOKIE, $v, ['expires' => $exp, 'path' => app_base_path(), 'secure' => is_https(), 'httponly' => true, 'samesite' => 'Lax']);
    $cookie($n, time() + 15 * 60); // remembered while SavAccount asks who you are
    $u = current_user();
    if ($u && $u['status'] === 'active' && !empty($u['email_verified_at'])) {
        suite_handoff_install();
        $code = bin2hex(random_bytes(32));
        db()->prepare('INSERT INTO ' . t('handoffs') . ' (code_hash, user_id, nonce, created_at, expires_at) VALUES (?,?,?,?,?)')
            ->execute([hash('sha256', $code), (int)$u['id'], $n, now_utc(), gmdate('Y-m-d H:i:s', time() + SUITE_HANDOFF_MINUTES * 60)]);
        $cookie('', time() - 3600);
        setcookie(SUITE_HANDOFF_DONE, $code . '.' . $n, ['expires' => time() + SUITE_HANDOFF_MINUTES * 60, 'path' => suite_signin_page(), 'secure' => is_https(), 'httponly' => true, 'samesite' => 'Lax']);
        suite_handoff_page('ready');
    }
    $sav = (string)($_GET['sav'] ?? '');
    if ($sav === 'signup' || $sav === 'link') {
        // a new account, or one to join: the question is asked on a page of SavOffice (../signin.php), never inside
        // one app (it used to open SavSchedules, as if the sign-in had led there); once answered it comes back here
        header('Cache-Control: no-store');
        header('Location: ' . suite_signin_page() . '?sav=' . $sav, true, 302);
        exit;
    }
    if ($sav !== '' && $sav !== 'in') suite_handoff_page($sav === 'cancelled' ? 'cancelled' : 'failed');
    if (!$savEnabled) suite_handoff_page('failed');
    header('Cache-Control: no-store');
    header('Location: ' . $savStart(), true, 302);
    exit;
}

/** POST auth.handoff.redeem {code, n} (from the app): a session of its own, once. */
function suite_handoff_redeem(): void
{
    if (too_many_attempts('handoff', 20, 15)) fail('rate_limited', 429);
    record_attempt('handoff');
    $b = body();
    $code = (string)($b['code'] ?? '');
    $n = (string)($b['n'] ?? '');
    if (!preg_match('/^[a-f0-9]{64}$/', $code) || !preg_match('/^[a-f0-9]{32,64}$/', $n)) fail('expired', 410);
    suite_handoff_install();
    $st = db()->prepare('SELECT h.user_id, h.nonce, u.status FROM ' . t('handoffs') . ' h JOIN ' . t('users') . ' u ON u.id = h.user_id WHERE h.code_hash = ? AND h.expires_at > UTC_TIMESTAMP()');
    $st->execute([hash('sha256', $code)]);
    $row = $st->fetch();
    db()->prepare('DELETE FROM ' . t('handoffs') . ' WHERE code_hash = ?')->execute([hash('sha256', $code)]); // once, right or wrong
    if (!$row || !hash_equals((string)$row['nonce'], $n)) fail('expired', 410);
    if ($row['status'] !== 'active') fail('disabled', 403);
    $csrf = create_auth_session((int)$row['user_id']);
    send_json(['ok' => true, 'csrf' => $csrf]);
}

/** How it went, on the page of SavOffice (../signin.php): ready (it opens SavOffice), cancelled, expired or failed. */
function suite_handoff_page(string $state): void
{
    header('Cache-Control: no-store');
    header('Referrer-Policy: no-referrer');
    header('Location: ' . suite_signin_page() . '?handoff=' . (in_array($state, ['ready', 'cancelled', 'expired', 'failed'], true) ? $state : 'failed'), true, 302);
    exit;
}

// ---------------------------------------------------------------- emails of the account

/**
 * The account belongs to SavOffice, not to the app it was made in: the emails that confirm the address and reset the
 * password say SavOffice, with its name and icon, whatever app sent them. Each app only builds the link (its own page reads
 * the token) and puts the message in its queue: [$subject, $html, $text] = suite_account_mail(…); queue_mail(…).
 */
const SUITE_MAIL_TEXT = [
    'en' => [
        'footer' => 'Automatic email sent by SavOffice. Please do not reply to this message.',
        'hello' => 'Hi {name},', 'hello_plain' => 'Hi,',
        'verify_subject' => 'Confirm your email for SavOffice', 'verify_title' => 'Welcome to SavOffice',
        'verify_body' => 'Confirm that this address is yours: one account opens every app of SavOffice.', 'verify_button' => 'Confirm my email',
        'verify_expires' => 'The link works for 48 hours. If you didn’t create an account, you can ignore this email.',
        'reset_subject' => 'A new password for SavOffice', 'reset_title' => 'Choose a new password',
        'reset_body' => 'Use this link to choose a new password. It is the password of every app of SavOffice.', 'reset_button' => 'Choose a password',
        'reset_expires' => 'The link works for 2 hours and only once. If you didn’t ask for it, ignore this email: your password stays the same.',
    ],
    'it' => [
        'footer' => 'Email automatica inviata da SavOffice. Non rispondere a questo messaggio.',
        'hello' => 'Ciao {name},', 'hello_plain' => 'Ciao,',
        'verify_subject' => 'Conferma la tua email per SavOffice', 'verify_title' => 'Ecco il tuo account SavOffice',
        'verify_body' => 'Conferma che questo indirizzo è tuo: con un solo account usi tutte le app di SavOffice.', 'verify_button' => 'Conferma la mia email',
        'verify_expires' => 'Il link vale 48 ore. Se non hai creato un account, puoi ignorare questa email.',
        'reset_subject' => 'Una nuova password per SavOffice', 'reset_title' => 'Scegli una nuova password',
        'reset_body' => 'Usa questo link per scegliere una nuova password: è la password di tutte le app di SavOffice.', 'reset_button' => 'Scegli la password',
        'reset_expires' => 'Il link vale 2 ore e si usa una volta sola. Se non l’hai chiesto tu, ignora questa email: la password resta la stessa.',
    ],
];

/**
 * The icons of the emails travel inside them, as inline parts (multipart/related, cid:), never loaded from the site: Gmail
 * and the other clients keep a picture by its address, so a redrawn icon would never reach the mailboxes, and many of them
 * hide pictures from the web until asked. A layout writes <img src="<?= suite_mail_logo('savdocuments') ?>">; the SMTP
 * client of each app passes the message through suite_mail_related(), which adds the parts its HTML asks for.
 */
const SUITE_MAIL_LOGO_PX = 72; // twice the 36 px of the layouts, for sharp screens

/** The src of the icon of an app of the suite (its folder: 'savdocuments'), or of SavOffice ('savoffice'), in an email. */
function suite_mail_logo(string $folder): string
{
    return 'cid:logo.' . $folder . '@savoffice';
}

/** The icon of an app, as a small PNG for an email (its icons/icon-192.png, reduced when GD is there); null if missing. */
function suite_mail_logo_png(string $folder): ?string
{
    static $cache = [];
    if (array_key_exists($folder, $cache)) return $cache[$folder];
    $file = dirname(__DIR__) . ($folder === 'savoffice' ? '' : '/' . $folder) . '/icons/icon-192.png';
    if (($folder !== 'savoffice' && !in_array($folder, SUITE_APPS, true)) || !is_file($file)) return $cache[$folder] = null;
    $png = (string)file_get_contents($file);
    if (function_exists('imagecreatefromstring') && ($src = @imagecreatefromstring($png))) {
        $n = SUITE_MAIL_LOGO_PX;
        $dst = imagecreatetruecolor($n, $n);
        imagealphablending($dst, false);
        imagesavealpha($dst, true);
        imagefill($dst, 0, 0, imagecolorallocatealpha($dst, 0, 0, 0, 127));
        imagecopyresampled($dst, $src, 0, 0, 0, 0, $n, $n, imagesx($src), imagesy($src));
        ob_start();
        imagepng($dst, null, 9);
        $small = (string)ob_get_clean();
        if ($small !== '') $png = $small;
    }
    return $cache[$folder] = $png;
}

/**
 * The body of a message ready for SMTP. $altType and $altBody are its multipart/alternative (text, HTML…), closing boundary
 * included. When the HTML shows icons of suite_mail_logo(), the result is a multipart/related that carries them after the
 * alternative; otherwise the alternative stays as it is. Returns [the value of Content-Type, the body].
 */
function suite_mail_related(string $altType, string $altBody, string $html): array
{
    // the icons (logo.<folder>) and the files with icon and name (lockup.<folder>: suite_mail_brand)
    preg_match_all('/cid:(logo|lockup)\.([a-z]+)@savoffice/', $html, $m, PREG_SET_ORDER);
    $parts = [];
    foreach (array_unique(array_map(fn($x) => $x[1] . '.' . $x[2], $m)) as $id) {
        [$kind, $folder] = explode('.', $id);
        $png = $kind === 'lockup' ? suite_mail_lockup_png($folder) : suite_mail_logo_png($folder);
        if ($png === null) continue;
        $parts[] = "Content-Type: image/png; name=\"$id.png\"\r\nContent-Transfer-Encoding: base64\r\n"
            . "Content-ID: <$id@savoffice>\r\nContent-Disposition: inline; filename=\"$id.png\"\r\n\r\n"
            . rtrim(chunk_split(base64_encode($png), 76, "\r\n")) . "\r\n";
    }
    if (!$parts) return [$altType, $altBody];
    $r = 'rel-' . bin2hex(random_bytes(12));
    $body = '--' . $r . "\r\nContent-Type: " . $altType . "\r\n\r\n" . $altBody;
    foreach ($parts as $p) $body .= '--' . $r . "\r\n" . $p;
    return ['multipart/related; type="multipart/alternative"; boundary="' . $r . '"', $body . '--' . $r . "--\r\n"];
}

/**
 * The top of an email of the suite: the logo of SavOffice and, after it, the one of the app that writes (the files of
 * /logos/ with icon and name, never the names typed by hand), each with its free space around it (a quarter of the height
 * of the icon) and over 20 px of icon. $folder 'savoffice': SavOffice alone. $name: the name of the app, for who does not see
 * pictures.
 */
const SUITE_MAIL_LOCKUP_H = 30; // the height of the files with icon and name in an email (their icon: about 24 px)

function suite_mail_brand(string $folder = 'savoffice', string $name = ''): string
{
    $img = function (string $f, string $alt): string {
        $size = @getimagesize(suite_mail_lockup_file($f) ?? '');
        $w = $size ? (int)round($size[0] * SUITE_MAIL_LOCKUP_H / $size[1]) : SUITE_MAIL_LOCKUP_H * 4;
        return '<img src="cid:lockup.' . $f . '@savoffice" width="' . $w . '" height="' . SUITE_MAIL_LOCKUP_H . '" alt="' . htmlspecialchars($alt, ENT_QUOTES, 'UTF-8') . '" style="display:block;border:0;outline:none">';
    };
    $cells = '<td style="padding:0">' . $img('savoffice', 'SavOffice') . '</td>';
    if ($folder !== 'savoffice' && suite_mail_lockup_file($folder)) {
        // a thin line between the two, out of the free space of both
        $cells .= '<td style="padding:0 16px"><div style="width:1px;height:' . SUITE_MAIL_LOCKUP_H . 'px;background:#C9CED6;font-size:0;line-height:0">&nbsp;</div></td>'
            . '<td style="padding:0">' . $img($folder, $name !== '' ? $name : $folder) . '</td>';
    }
    return '<table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr>' . $cells . '</tr></table>';
}

/** The file with icon and name of SavOffice, or of an app of the suite, for light backgrounds (assets/brand/); null if missing. */
function suite_mail_lockup_file(string $folder): ?string
{
    if ($folder !== 'savoffice' && !in_array($folder, SUITE_APPS, true)) return null;
    $file = dirname(__DIR__) . '/assets/brand/' . ($folder === 'savoffice' ? 'savoffice-lockup.png' : "savoffice-apps/$folder-lockup.png");
    return is_file($file) ? $file : null;
}

/** That file as a PNG twice as tall as it is shown (sharp screens, a small email); null if missing. */
function suite_mail_lockup_png(string $folder): ?string
{
    static $cache = [];
    if (array_key_exists($folder, $cache)) return $cache[$folder];
    $file = suite_mail_lockup_file($folder);
    if (!$file) return $cache[$folder] = null;
    $png = (string)file_get_contents($file);
    if (function_exists('imagecreatefromstring') && ($src = @imagecreatefromstring($png))) {
        $h = SUITE_MAIL_LOCKUP_H * 2;
        $w = (int)round(imagesx($src) * $h / imagesy($src));
        $dst = imagecreatetruecolor($w, $h);
        imagealphablending($dst, false);
        imagesavealpha($dst, true);
        imagefill($dst, 0, 0, imagecolorallocatealpha($dst, 0, 0, 0, 127));
        imagecopyresampled($dst, $src, 0, 0, 0, 0, $w, $h, imagesx($src), imagesy($src));
        ob_start();
        imagepng($dst, null, 9);
        $small = (string)ob_get_clean();
        if ($small !== '') $png = $small;
    }
    return $cache[$folder] = $png;
}

/** The foot of an email of the suite: its words (sent by SavOffice, do not reply…), then whose project SavOffice is. */
function suite_mail_foot(string $lang, string $text): string
{
    $h = fn(string $s): string => htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $it = str_starts_with($lang, 'it');
    $link = fn(string $url, string $label): string => '<a href="' . $url . '" style="color:inherit;text-decoration:underline">' . $label . '</a>';
    return $h($text) . '<br>' . ($it ? 'SavOffice è un progetto di ' : 'SavOffice is a project by ') . $link('https://www.saveriomorelli.com/', 'Saverio Morelli')
        . ' · ' . $link('https://www.savoffice.eu/', 'savoffice.eu');
}

/** An email of the account ('verify' or 'reset'): [subject, html, text]. */
function suite_account_mail(string $lang, string $purpose, string $name, string $url): array
{
    $T = SUITE_MAIL_TEXT[$lang] ?? SUITE_MAIL_TEXT['en'];
    $lang = isset(SUITE_MAIL_TEXT[$lang]) ? $lang : 'en';
    $h = fn(string $s): string => htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $name = trim($name);
    $paragraphs = [$name !== '' ? str_replace('{name}', $name, $T['hello']) : $T['hello_plain'], $T[$purpose . '_body'], $T[$purpose . '_expires']];
    $title = $T[$purpose . '_title'];
    // the colours of the pages of SavOffice (index.php): warm grey, near-black text, the main button in the colour of the text
    $html = '<!DOCTYPE html><html lang="' . $h($lang) . '"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>' . $h($title) . '</title></head>'
        . '<body style="margin:0;padding:0;background:#f6f5f3;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif;color:#1d1d22">'
        . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f5f3"><tr><td align="center" style="padding:32px 16px">'
        . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">'
        . '<tr><td style="padding:0 4px 18px">' . suite_mail_brand('savoffice') . '</td></tr>'
        . '<tr><td style="background:#ffffff;border-radius:18px;padding:28px 28px 26px;border:1px solid #e4e2de;font-size:15px;line-height:1.55">'
        . '<h1 style="margin:0 0 16px;font-size:22px;line-height:1.25;letter-spacing:-.02em">' . $h($title) . '</h1>'
        . implode('', array_map(fn($p) => '<p style="margin:0 0 14px">' . $h($p) . '</p>', $paragraphs))
        . '<div style="padding-top:6px"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="border-radius:999px;background:#1d1d22">'
        . '<a href="' . $h($url) . '" style="display:inline-block;padding:12px 26px;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px">' . $h($T[$purpose . '_button']) . '</a></td></tr></table></div>'
        . '</td></tr><tr><td style="padding:16px 4px 0;font-size:12px;line-height:1.6;color:#5e5e68">' . suite_mail_foot($lang, $T['footer']) . '</td></tr>'
        . '</table></td></tr></table></body></html>';
    return [$T[$purpose . '_subject'], $html, implode("\n\n", $paragraphs) . "\n\n" . $url];
}
