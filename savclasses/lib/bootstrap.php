<?php
/**
 * SavClasses — bootstrap of the API. SavClasses, SavSchedules, SavCalendar, SavTasks, SavForms and the other apps with the
 * shared account are one service with several faces: the same database, the same accounts (the tables of SavSchedules,
 * prefix "sch_") and the same session, whose cookie is set on the paths of all the apps (sign in once, use all). The
 * classes keep their own tables next to them: sch_cls_* (lib/schema.php), and the files handed in or attached are kept
 * on disk, in the storage folder of SavDrive (<storage>/apps/savclasses, ../identity/storage.php).
 *
 * While it is an experiment it is not among SUITE_APPS but in SUITE_COOKIE_ALSO (../identity/suite.php), and
 * CREATE_MASTERS_ONLY keeps the making of classes to the master admins of the platform (is_master(): the emails listed
 * in credentials.php); everybody with an account can join a class with its code.
 */

declare(strict_types=1);

require_once dirname(__DIR__, 2) . '/identity/suite.php'; // one account for all the apps of SavOffice
require_once dirname(__DIR__, 2) . '/identity/storage.php'; // the storage folder of the suite (the one of SavDrive)

const APP_NAME = 'SavClasses';
const AUTH_COOKIE = SUITE_COOKIE; // the session of the whole suite (../identity/suite.php)
// every app of SavOffice shares the session (../identity/suite.php), and its
// own folder is always among the paths it sets itself (shared_paths) too
const SHARED_APPS = SUITE_APPS;
const OWN_FOLDER = 'savclasses';
const SCHEMA_VERSION = 1;              // of the tables of SavSchedules (created here only if SavSchedules never ran)
const CLS_SCHEMA_VERSION = 1;           // of the tables of SavClasses
const LANGS = ['en', 'it'];
const MAX_CLASSES = 200;              // classes an account teaches (archived included)
const MAX_JOINED = 300;               // classes an account belongs to, as a student or a teacher
const MAX_MEMBERS = 400;              // people of one class
const MAX_POSTS = 3000;               // announcements, assignments and materials of one class
const MAX_LINKS = 20;                 // links of a post or of a piece of work
const MAX_FILES = 20;                 // files of a post or of a piece of work
const FILE_MAX = 26214400;            // bytes of one file (25 MB)
const CLASS_SPACE = 2147483648;       // bytes of files of one class (2 GB)
const LOOSE_HOURS = 24;               // a file uploaded and never attached goes after this
const CREATE_MASTERS_ONLY = true;     // true: only the master admins make classes (everybody joins with a code), while it is an experiment


// ---------- Configuration ----------

/** The credentials of SavSchedules: same database, same accounts. */
function credentials_file(): string
{
    $env = getenv('SAVOFFICE_CREDENTIALS') ?: getenv('SAVSCHEDULES_CREDENTIALS'); // the old name still works
    return $env ?: dirname(__DIR__, 2) . '/savschedules/credentials.php';
}

/**
 * Reads the credentials of SavSchedules, then savclasses/credentials.php when it is there (optional, see
 * credentials-sample.php): it may give SavClasses its own SavAccount service.
 * Null when nothing is installed yet.
 */
function credentials(): ?array
{
    static $cfg = false;
    if ($cfg !== false) return $cfg;
    $file = credentials_file();
    if (!is_file($file)) return $cfg = null;
    $localhost_db = $username_db = $password_db = $database_name = null;
    $table_prefix = 'sch_';
    $debug = false;
    $mail_config = null;
    $savaccount_client_id = $savaccount_client_secret = '';
    $classes_storage_dir = '';
    $master_emails = [];
    require $file;
    $own = dirname(__DIR__) . '/credentials.php';
    if (is_file($own)) require $own;
    if (!$localhost_db || !$username_db || !$database_name) return $cfg = null;
    return $cfg = [
        'host' => (string)$localhost_db,
        'user' => (string)$username_db,
        'pass' => (string)$password_db,
        'name' => (string)$database_name,
        'prefix' => (string)($table_prefix ?: 'sch_'),
        'debug' => (bool)$debug,
        'savaccount_client_id' => trim((string)$savaccount_client_id),
        'savaccount_client_secret' => trim((string)$savaccount_client_secret),
        'mail' => $mail_config === false ? false : (is_array($mail_config) ? $mail_config : null),
        'storage' => suite_storage_app('savclasses', (string)$classes_storage_dir),
        'master_emails' => array_values(array_filter(array_map(fn($e) => mb_strtolower(trim((string)$e)), (array)$master_emails))),
    ];
}

function config_value(string $key, $default = null)
{
    $c = credentials();
    return $c[$key] ?? $default;
}

/** Table name with prefix, already quoted: t('users') -> `sch_users`. */
function t(string $name): string
{
    $prefix = (string)config_value('prefix', 'sch_');
    if (!preg_match('/^[A-Za-z0-9_]{0,20}$/', $prefix)) throw new RuntimeException('Invalid table prefix');
    return '`' . $prefix . $name . '`';
}

function pdo_connect(string $host, string $user, string $pass, string $name): PDO
{
    $port = 3306;
    if (preg_match('/^(.+):(\d+)$/', $host, $m)) {
        $host = $m[1];
        $port = (int)$m[2];
    }
    $pdo = new PDO(sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $host, $port, $name), $user, $pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
        PDO::ATTR_TIMEOUT => 10,
    ]);
    $pdo->exec("SET time_zone = '+00:00'");
    return $pdo;
}

function db(?PDO $set = null): PDO
{
    static $pdo = null;
    if ($set) return $pdo = $set;
    if ($pdo === null) {
        $c = credentials();
        if (!$c) throw new RuntimeException('not_installed');
        $pdo = pdo_connect($c['host'], $c['user'], $c['pass'], $c['name']);
        ensure_schema();
    }
    return $pdo;
}

function now_utc(): string
{
    return gmdate('Y-m-d H:i:s');
}

function is_https(): bool
{
    if (!empty($_SERVER['HTTPS']) && strtolower((string)$_SERVER['HTTPS']) !== 'off') return true;
    if (($_SERVER['SERVER_PORT'] ?? '') === '443') return true;
    return strtolower((string)($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '')) === 'https';
}

function client_ip(): string
{
    return substr((string)($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0'), 0, 45);
}

/** Folder of the app (e.g. "/savclasses/"). */
function app_base_path(): string
{
    $dir = dirname(str_replace('\\', '/', (string)($_SERVER['SCRIPT_NAME'] ?? '/')));
    if (basename($dir) === 'api') $dir = dirname($dir);
    $dir = rtrim($dir, '/');
    return $dir === '' ? '/' : $dir . '/';
}

/**
 * Absolute URL of the app (e.g. https://www.savoffice.eu/savclasses/).
 * The cron scripts have no request: they use the address saved by the last web request (meta dy_app_url).
 */
function app_url(): string
{
    static $url = null;
    if ($url !== null) return $url;
    if (PHP_SAPI === 'cli' || !isset($_SERVER['HTTP_HOST']) || basename(dirname((string)($_SERVER['SCRIPT_NAME'] ?? ''))) === 'cron') {
        $saved = '';
        try {
            $saved = (string)db()->query('SELECT v FROM ' . t('meta') . " WHERE k = 'cls_app_url'")->fetchColumn();
        } catch (Throwable $e) { /* not installed yet */
        }
        return $url = $saved ?: 'https://www.savoffice.eu/savclasses/';
    }
    $host = preg_replace('/[^a-z0-9.:-]/i', '', (string)$_SERVER['HTTP_HOST']);
    // Only a host of this site. This address goes into the links of the emails (password reset, confirmations) and is
    // saved for the cron scripts: with a made-up Host header those links would lead to somebody else's server.
    // Another domain of yours: the environment variable SAVOFFICE_HOSTS (names separated by commas).
    $name = strtolower((string)preg_replace('/:\d+$/', '', $host));
    $own = array_merge(['www.savoffice.eu', 'savoffice.eu'], array_filter(array_map('trim', explode(',', strtolower((string)getenv('SAVOFFICE_HOSTS'))))));
    if (!in_array($name, $own, true) && !preg_match('/^(localhost|127\.0\.0\.1|[a-z0-9-]+(\.[a-z0-9-]+)*\.(localhost|test))$/', $name)) $host = 'www.savoffice.eu';
    $url = (is_https() ? 'https://' : 'http://') . $host . app_base_path();
    return $url;
}

/** Remembers the public address of the app for the cron scripts (one write a day at most). */
function remember_app_url(): void
{
    if (PHP_SAPI === 'cli' || !isset($_SERVER['HTTP_HOST'])) return;
    $url = app_url();
    try {
        $st = db()->query('SELECT v FROM ' . t('meta') . " WHERE k = 'cls_app_url'");
        if ((string)$st->fetchColumn() !== $url) {
            db()->prepare('INSERT INTO ' . t('meta') . " (k, v) VALUES ('cls_app_url', ?) ON DUPLICATE KEY UPDATE v = VALUES(v)")->execute([$url]);
        }
    } catch (Throwable $e) { /* not important */
    }
}

// ---------- JSON helpers ----------

function send_json($data, int $code = 200): void
{
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function fail(string $errorCode, int $code = 400): void
{
    if (db_in_transaction()) db()->rollBack();
    send_json(['ok' => false, 'error' => $errorCode], $code);
}

function db_in_transaction(): bool
{
    try {
        return credentials() !== null && db()->inTransaction();
    } catch (Throwable $e) {
        return false;
    }
}

function body(): array
{
    static $b = null;
    if ($b !== null) return $b;
    $raw = file_get_contents('php://input');
    if ($raw === '' || $raw === false) return $b = [];
    $d = json_decode($raw, true);
    if (!is_array($d)) fail('bad_request', 400);
    return $b = $d;
}

/** Trimmed string from the request, without control characters, cut at $max characters. */
function s(array $src, string $key, int $max = 255): string
{
    $v = $src[$key] ?? '';
    if (!is_string($v) && !is_numeric($v)) $v = '';
    $v = trim(preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', (string)$v) ?? '');
    return mb_substr($v, 0, $max);
}

/** Like s() but keeps the line breaks (longer texts: terms, page intro). */
function multiline(array $src, string $key, int $max = 5000): string
{
    $v = $src[$key] ?? '';
    if (!is_string($v)) $v = '';
    $v = str_replace(["\r\n", "\r"], "\n", $v);
    $v = trim(preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $v) ?? '');
    return mb_substr($v, 0, $max);
}

function json_out($v): string
{
    return json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
}

function e(string $s): string
{
    return htmlspecialchars($s, ENT_QUOTES, 'UTF-8');
}

// ---------- Sessions (HttpOnly cookie, only the SHA-256 of the token is stored) ----------

/** The folders that share the session, as cookie paths ("/savschedules/", "/savcalendar/", "/savclasses/"). */
function shared_paths(): array
{
    $parent = rtrim(dirname(rtrim(app_base_path(), '/')), '/');
    return array_map(fn($a) => $parent . '/' . $a . '/', array_values(array_unique(array_merge(SHARED_APPS, SUITE_COOKIE_ALSO, [OWN_FOLDER])))); // and the guide (../identity/suite.php)
}

/** The session cookie on the path of each app that shares it: signing in or out here does it in all. */
function set_auth_cookie(string $value, int $expires): void
{
    foreach (shared_paths() as $path) setcookie(AUTH_COOKIE, $value, ['expires' => $expires, 'path' => $path, 'secure' => is_https(), 'httponly' => true, 'samesite' => 'Lax']);
}

function create_auth_session(int $userId): string
{
    $token = bin2hex(random_bytes(32));
    $csrf = bin2hex(random_bytes(24));
    $expires = time() + 60 * 60 * 24 * 30; // 30 days
    db()->prepare('DELETE FROM ' . t('auth_tokens') . ' WHERE expires_at < UTC_TIMESTAMP()')->execute();
    db()->prepare('INSERT INTO ' . t('auth_tokens') . ' (token_hash, user_id, csrf_token, created_at, last_seen_at, expires_at) VALUES (?,?,?,?,?,?)')
        ->execute([hash('sha256', $token), $userId, $csrf, now_utc(), now_utc(), gmdate('Y-m-d H:i:s', $expires)]);
    set_auth_cookie($token, $expires);
    return $csrf;
}

function destroy_auth_session(): void
{
    $token = $_COOKIE[AUTH_COOKIE] ?? '';
    if (is_string($token) && $token !== '') db()->prepare('DELETE FROM ' . t('auth_tokens') . ' WHERE token_hash = ?')->execute([hash('sha256', $token)]);
    set_auth_cookie('', time() - 3600);
}

function current_user(): ?array
{
    static $cached = false;
    if ($cached !== false) return $cached;
    $token = $_COOKIE[AUTH_COOKIE] ?? '';
    if (!is_string($token) || !preg_match('/^[a-f0-9]{64}$/', $token)) return $cached = null;
    $st = db()->prepare('SELECT u.*, a.csrf_token, a.last_seen_at AS token_seen, a.token_hash FROM ' . t('auth_tokens') . ' a
        JOIN ' . t('users') . ' u ON u.id = a.user_id WHERE a.token_hash = ? AND a.expires_at > UTC_TIMESTAMP()');
    $st->execute([hash('sha256', $token)]);
    $u = $st->fetch();
    if (!$u) return $cached = null;
    if (strtotime($u['token_seen'] . ' UTC') < time() - 300) {
        db()->prepare('UPDATE ' . t('auth_tokens') . ' SET last_seen_at = ? WHERE token_hash = ?')->execute([now_utc(), $u['token_hash']]);
    }
    unset($u['token_hash'], $u['token_seen']);
    $u['id'] = (int)$u['id'];
    return $cached = $u;
}

/** Master admin of the whole platform: a confirmed account whose email is listed in credentials.php. */
function is_master(array $u): bool
{
    return !empty($u['email_verified_at']) && in_array(mb_strtolower((string)$u['email']), (array)config_value('master_emails', []), true);
}

function public_user(array $u): array
{
    return [
        'id' => (int)$u['id'],
        'name' => $u['name'],
        'email' => $u['email'],
        'picture' => function_exists('ident_picture') ? ident_picture($u) : null, // the profile picture of SavAccount (../identity/identity.php)
        'lang' => $u['ui_lang'] ?: 'en',
        'prefs' => json_decode((string)($u['prefs'] ?? ''), true) ?: new stdClass(),
        'hasPassword' => ($u['password_hash'] ?? '') !== '',
        'savLinked' => !empty($u['sav_sub']),
        'verified' => !empty($u['email_verified_at']),
        'master' => is_master($u),
        'mailReady' => mail_settings() !== null,
    ];
}

/** Applies the database changes of newer versions (one cheap read of the meta table per request). */
function ensure_schema(): void
{
    static $done = false;
    if ($done) return;
    $done = true;
    $c = credentials();
    if (!$c) return;
    try {
        $v = (int)db()->query('SELECT v FROM ' . t('meta') . " WHERE k = 'schema_version'")->fetchColumn();
    } catch (PDOException $e) {
        if ($e->getCode() !== '42S02') throw $e;
        $v = 0; // credentials.php is there but the tables are not: they are created now
    }
    if ($v < 1) {
        // SavSchedules never ran on this database: its tables (the accounts) are created first, by its own schema
        require_once dirname(__DIR__, 2) . '/savschedules/lib/schema.php';
        install_schema(db(), $c['prefix']);
    }
    $wv = (int)db()->query('SELECT v FROM ' . t('meta') . " WHERE k = 'cls_schema_version'")->fetchColumn();
    if ($wv < CLS_SCHEMA_VERSION) {
        require_once __DIR__ . '/schema.php';
        install_cls_schema(db(), $c['prefix']);
    }
}

/** $unverifiedOk: the few calls an account can make before confirming its email (resend the link, delete itself). */
function require_user(bool $unverifiedOk = false): array
{
    $u = current_user();
    if (!$u) fail('unauthenticated', 401);
    if ($u['status'] !== 'active') fail('disabled', 403);
    if (!$unverifiedOk && empty($u['email_verified_at'])) fail('email_unverified', 403);
    return $u;
}

function require_csrf(array $u): void
{
    $sent = (string)($_SERVER['HTTP_X_CSRF_TOKEN'] ?? '');
    if ($sent === '' || !hash_equals((string)$u['csrf_token'], $sent)) fail('csrf', 403);
}

// ---------- Rate limiting ----------

function too_many_attempts(string $kind, int $max, int $minutes): bool
{
    $st = db()->prepare('SELECT COUNT(*) FROM ' . t('attempts') . ' WHERE kind = ? AND ip = ? AND created_at > ?');
    $st->execute([$kind, client_ip(), gmdate('Y-m-d H:i:s', time() - $minutes * 60)]);
    return (int)$st->fetchColumn() >= $max;
}

function record_attempt(string $kind): void
{
    db()->prepare('INSERT INTO ' . t('attempts') . ' (kind, ip, created_at) VALUES (?,?,?)')->execute([$kind, client_ip(), now_utc()]);
}

function clear_attempts(string $kind): void
{
    db()->prepare('DELETE FROM ' . t('attempts') . ' WHERE kind = ? AND ip = ?')->execute([$kind, client_ip()]);
}


// ---------- Small helpers ----------

/** A UTC datetime of the database as ISO 8601 for the browser. */
function iso(?string $utc): ?string
{
    return $utc ? gmdate('Y-m-d\TH:i:s\Z', strtotime($utc . ' UTC')) : null;
}

require_once __DIR__ . '/mail.php';
