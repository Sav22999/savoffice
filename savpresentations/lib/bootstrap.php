<?php
/**
 * SavPresentations — shared bootstrap (API, public pages and the daily clean-up).
 *
 * Errors are sent as codes: the app translates them (see err_* in assets/i18n.js).
 * Accounts: email + password (the address must be confirmed before the app opens) or SavAccount (../identity/). No
 * Google sign-in: SavOffice is an independent European alternative. The email of an account is unique and can never be changed.
 */

declare(strict_types=1);

require_once dirname(__DIR__, 2) . '/identity/suite.php'; // one account for all the apps of SavOffice
require_once dirname(__DIR__, 2) . '/identity/storage.php'; // the files are kept in the storage folder of SavDrive

const APP_NAME = 'SavPresentations';
const AUTH_COOKIE = SUITE_COOKIE; // the session of the whole suite (../identity/suite.php)
const SCHEMA_VERSION = 9; // 2: versions, 3: page_rules, 4: videos (media.poster), 5: typefaces from file · 6: the accounts of the suite (../identity/suite.php) · 7: members/invites.write_until (writing for a time) · 8: share_plans, members/invites.ends_at (access on a schedule) · 9: share_plans.ended_at (who had access, «Expired»)
const LANGS = ['en', 'it'];
// What a person can do on a presentation, from the weakest: each role can do everything the ones before it can
const ROLES = ['viewer', 'commenter', 'editor', 'owner'];
const BLOCK_REASONS = ['spam', 'phishing', 'abuse', 'illegal', 'copyright', 'other'];
const MAX_SLIDE_BYTES = 400000;
const MAX_SLIDES = 400;
const MAX_UPLOAD_BYTES = 15 * 1048576; // what can be sent, per picture
const MAX_VIDEO_BYTES = 150 * 1048576; // a video is sent in pieces, kept as it is
const VIDEO_PIECE = 4 * 1048576;
const MAX_FONT_BYTES = 5242880; // one typeface from file (5 MB)
const MAX_USER_FONTS = 30;
const MAX_IMAGE_BYTES = 8000000; // what is kept of it, after it has been made smaller

// ---------- Configuration ----------

function credentials_file(): string
{
    $env = getenv('SAVPRESENTATIONS_CREDENTIALS');
    return $env ?: dirname(__DIR__) . '/credentials.php';
}

/** Reads credentials.php (see credentials-sample.php). Null when the app is not installed yet. */
function credentials(): ?array
{
    static $cfg = false;
    if ($cfg !== false) return $cfg;
    $file = credentials_file();
    if (!is_file($file)) return $cfg = null;
    $localhost_db = $username_db = $password_db = $database_name = null;
    $table_prefix = 'sp_';
    $debug = false;
    $savaccount_client_id = $savaccount_client_secret = '';
    $mail_config = null;
    $master_emails = [];
    $pexels_key = $pixabay_key = '';
    $quota_mb = 500;
    $storage_dir = '';
    $http_user_agent = '';
    require $file;
    if (!$localhost_db || !$username_db || !$database_name) return $cfg = null;
    return $cfg = [
        'host' => (string)$localhost_db,
        'user' => (string)$username_db,
        'pass' => (string)$password_db,
        'name' => (string)$database_name,
        'prefix' => (string)($table_prefix ?: 'sp_'),
        'debug' => (bool)$debug,
        'savaccount_client_id' => trim((string)$savaccount_client_id),
        'savaccount_client_secret' => trim((string)$savaccount_client_secret),
        'mail' => $mail_config === false ? false : (is_array($mail_config) ? $mail_config : null),
        'master_emails' => array_values(array_filter(array_map(fn($e) => mb_strtolower(trim((string)$e)), (array)$master_emails))),
        'pexels_key' => trim((string)$pexels_key),
        'pixabay_key' => trim((string)$pixabay_key),
        'quota' => max(10, (int)$quota_mb) * 1048576,
        // pictures, videos and fonts: in <storage of SavDrive>/apps/savpresentations unless credentials.php chose a folder
        'storage' => suite_storage_app('savpresentations', (string)$storage_dir),
        'storage_legacy' => suite_storage_legacy('savpresentations', (string)$storage_dir), // savpresentations/storage, still being emptied
        'user_agent' => trim((string)$http_user_agent) ?: 'presentation-editor/1.0',
    ];
}

function config_value(string $key, $default = null)
{
    $c = credentials();
    return $c[$key] ?? $default;
}

/** Table name with prefix, already quoted: t('documents') -> `sp_documents`; t('users') -> the accounts of the suite. */
function t(string $name): string
{
    // the accounts, sessions and email links are the ones of the whole suite (../identity/suite.php)
    if (in_array($name, SUITE_TABLES, true)) return suite_table($name, (string)(credentials()['name'] ?? ''));
    $prefix = (string)config_value('prefix', 'sp_');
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

/** Folder of the app (e.g. "/savpresentations/"), used as the cookie path. */
function app_base_path(): string
{
    $dir = dirname(str_replace('\\', '/', (string)($_SERVER['SCRIPT_NAME'] ?? '/')));
    if (basename($dir) === 'api') $dir = dirname($dir);
    $dir = rtrim($dir, '/');
    return $dir === '' ? '/' : $dir . '/';
}

/**
 * Absolute URL of the app (e.g. https://www.savoffice.eu/savpresentations/).
 * The cron scripts have no request: they use the address saved by the last web request (meta app_url).
 */
function app_url(): string
{
    static $url = null;
    if ($url !== null) return $url;
    if (PHP_SAPI === 'cli' || !isset($_SERVER['HTTP_HOST']) || basename(dirname((string)($_SERVER['SCRIPT_NAME'] ?? ''))) === 'cron') {
        $saved = '';
        try {
            $saved = (string)db()->query('SELECT v FROM ' . t('meta') . " WHERE k = 'app_url'")->fetchColumn();
        } catch (Throwable $e) { /* not installed yet */
        }
        return $url = $saved ?: 'https://www.savoffice.eu/savpresentations/';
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
        $st = db()->query('SELECT v FROM ' . t('meta') . " WHERE k = 'app_url'");
        if ((string)$st->fetchColumn() !== $url) {
            db()->prepare('INSERT INTO ' . t('meta') . " (k, v) VALUES ('app_url', ?) ON DUPLICATE KEY UPDATE v = VALUES(v)")->execute([$url]);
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

function set_auth_cookie(string $value, int $expires): void
{
    suite_set_cookie($value, $expires, app_base_path(), is_https()); // on every app of the suite: signed in once, signed in everywhere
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
        'color' => user_color((int)$u['id']),
        'settings' => json_decode((string)$u['settings'], true) ?: new stdClass(),
        'hasPassword' => ($u['password_hash'] ?? '') !== '',
        'savLinked' => !empty($u['sav_sub']),
        'verified' => !empty($u['email_verified_at']),
        'master' => is_master($u),
        'mailReady' => mail_settings() !== null,
    ];
}

/** The colour of a person in avatars, cursors and selections. */
function user_color(int $id): string
{
    $c = ['#7048E8', '#D9480F', '#0E8F80', '#C2255C', '#1971C2', '#5C940D', '#9C36B5', '#B7791F', '#2B6CB0', '#A61E4D'];
    return $c[$id % count($c)];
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
    if ($v < SCHEMA_VERSION) {
        require_once __DIR__ . '/schema.php';
        install_schema(db(), $c['prefix']);
    }
}

/** $unverifiedOk: the few calls an account can make before confirming its email (resend the link, delete itself). */
function require_user(bool $unverifiedOk = false): array
{
    $u = current_user();
    if (!$u) fail('unauthenticated', 401);
    if ($u['status'] !== 'active') fail('blocked', 403);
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


/** A UTC datetime of the database as ISO 8601 for the browser. */
function iso(?string $utc): ?string
{
    return $utc ? gmdate('Y-m-d\TH:i:s\Z', strtotime($utc . ' UTC')) : null;
}

require_once __DIR__ . '/mail.php';
