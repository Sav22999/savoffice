<?php
/**
 * SavConverter — JSON API.  api/index.php?r=<action>
 *
 * Accounts:     the ones of SavSchedules (same users, same session): auth.config, auth.me, auth.register, auth.login (and
 *               the routes of ../identity/identity.php), auth.resend, auth.verify, auth.logout, auth.password,
 *               auth.forgot, auth.reset, auth.profile, auth.export, auth.delete
 * Conversions:  cv.init, cv.prefs, cv.jobs, cv.job.add, cv.job.remove, cv.jobs.clear
 *
 * The files never come here: they are converted in the browser (pdf.js, ffmpeg.wasm, the converters of the other apps
 * of SavOffice), then downloaded or saved in SavDrive. Only the list of the conversions is kept (names, formats, sizes,
 * where the result went), so the person finds them again.
 * EXPERIMENTAL: the cv.* routes answer only the master admins of the platform (not_admin otherwise).
 * Every POST of a signed-in user needs the X-CSRF-Token header (given at sign-in).
 *
 * SavOffice Admin: master.overview, the numbers of the app (accounts, and how many of its things: never their content),
 * for the masters (master_emails) only; Settings of /admin/ asks it.
 */

declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/include/maintenance-gate.php'; // SavOffice in maintenance: its page, before anything else

require __DIR__ . '/../lib/bootstrap.php';

header('X-Robots-Tag: noindex');
set_exception_handler(function (Throwable $e) {
    if ($e->getMessage() === 'not_installed') fail('not_installed', 503);
    if (db_in_transaction()) db()->rollBack();
    error_log('SavConverter API: ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
    send_json(['ok' => false, 'error' => 'server', 'detail' => config_value('debug', false) ? $e->getMessage() : null], 500);
});

$r = (string)($_GET['r'] ?? '');

if ($r === 'auth.config' && !credentials()) send_json(['ok' => true, 'installed' => false]);
if (!credentials()) fail('not_installed', 503);

if ($_SERVER['REQUEST_METHOD'] === 'POST' && stripos((string)($_SERVER['CONTENT_TYPE'] ?? ''), 'application/json') !== 0) fail('bad_request', 415);
remember_app_url();

function only(string $method): void
{
    if ($_SERVER['REQUEST_METHOD'] !== $method) fail('bad_request', 405);
}

function writer(bool $unverifiedOk = false): array
{
    only('POST');
    $u = require_user($unverifiedOk);
    require_csrf($u);
    return $u;
}

function reader(): array
{
    only('GET');
    return require_user();
}

function validate_password(string $pw): void
{
    if (mb_strlen($pw) < 8) fail('password_short', 422);
    if (mb_strlen($pw) > 200) fail('password_long', 422);
}

function ui_lang(array $b): string
{
    $l = (string)($b['lang'] ?? '');
    return in_array($l, LANGS, true) ? $l : 'en';
}

function valid_email(string $email): void
{
    if (!filter_var($email, FILTER_VALIDATE_EMAIL) || mb_strlen($email) > 190) fail('email_invalid', 422);
}

function user_row(int $id): array
{
    $st = db()->prepare('SELECT * FROM ' . t('users') . ' WHERE id = ?');
    $st->execute([$id]);
    return $st->fetch() ?: [];
}

function new_user(string $name, string $email, string $hash, ?string $googleSub, string $lang): int
{
    db()->prepare('INSERT INTO ' . t('users') . ' (name, email, password_hash, google_sub, ui_lang, created_at, last_login_at) VALUES (?,?,?,?,?,?,?)')
        ->execute([$name, $email, $hash, $googleSub, $lang, now_utc(), now_utc()]);
    return (int)db()->lastInsertId();
}

function signed_in(int $uid): void
{
    two_step_ask($uid); // the second step, when the account has one: it answers and ends here (../../identity/twostep.php)
    db()->prepare('UPDATE ' . t('users') . ' SET last_login_at = ? WHERE id = ?')->execute([now_utc(), $uid]);
    $csrf = create_auth_session($uid);
    send_json(['ok' => true, 'user' => public_user(user_row($uid)), 'csrf' => $csrf]);
}

/** A prepared statement, run. */
function q(string $sql, array $args = []): PDOStatement
{
    $st = db()->prepare($sql);
    $st->execute($args);
    return $st;
}

// ---------- SavAccount: signing in and joining an account that already exists ----------

require dirname(__DIR__, 2) . '/identity/identity.php';

/** The language of the messages of the sign-in: the app sends it with every request. */
function identity_lang(): string
{
    $h = strtolower((string)($_SERVER['HTTP_X_LANG'] ?? ($_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? '')));
    return strpos($h, 'it') === 0 ? 'it' : 'en';
}

identity_setup([
    'name' => 'SavConverter', 'cookie' => 'savconverter', 'lang' => fn() => identity_lang(),
    'fail' => function (string $code, int $http): void {
        fail($code, $http);
    },
    'accepted' => fn(array $b) => !empty($b['acceptTerms']),
    'create' => fn(array $who, array $b) => new_user($who['name'] ?: explode('@', $who['email'])[0], $who['email'], '', null, ui_lang($b)),
    'writer' => fn() => writer(),
]);
identity_route($r);

// ---------- files: helpers ----------

// ---------- conversions: helpers ----------

/** The settings of SavConverter of an account (created the first time). */
function profile(array $u): array
{
    $p = q('SELECT * FROM ' . t('cv_profiles') . ' WHERE user_id = ?', [$u['id']])->fetch();
    if (!$p) {
        q('INSERT IGNORE INTO ' . t('cv_profiles') . ' (user_id, prefs, created_at) VALUES (?,?,?)', [$u['id'], '{}', now_utc()]);
        $p = q('SELECT * FROM ' . t('cv_profiles') . ' WHERE user_id = ?', [$u['id']])->fetch();
    }
    return $p;
}

function profile_prefs(array $p): array
{
    $x = json_decode((string)($p['prefs'] ?? ''), true);
    return is_array($x) ? $x : [];
}

function id_of($v): int
{
    return is_numeric($v) && (int)$v > 0 && (int)$v < 4294967295 ? (int)$v : 0;
}

/** Experimental app: only the master admins of the platform use it (the app shows the others a page that says so). */
function member(array $u): array
{
    if (EXPERIMENT_MASTERS_ONLY && !is_master($u)) fail('not_admin', 403);
    return $u;
}

/** The space of SavOffice (one for every app, the space of SavDrive: ../savdrive/lib/space.php), shown at the side. */
function space_of(array $u): ?array
{
    require_once dirname(__DIR__, 2) . '/savdrive/lib/space.php';
    $i = savspace_info((string)($u['email'] ?? ''));
    return $i ? ['used' => $i['used'], 'quota' => $i['quota'], 'unlimited' => $i['unlimited']] : null;
}

/** How many conversions of each kind the account has in its list (the counts of the side). */
function counts_of(int $uid): array
{
    $out = ['all' => 0, 'document' => 0, 'image' => 0, 'video' => 0, 'audio' => 0];
    foreach (q('SELECT kind, COUNT(*) AS n FROM ' . t('cv_jobs') . ' WHERE user_id = ? GROUP BY kind', [$uid])->fetchAll() as $r) {
        if (isset($out[$r['kind']])) $out[$r['kind']] = (int)$r['n'];
        $out['all'] += (int)$r['n'];
    }
    return $out;
}

/** A format as the app names it: a few lowercase letters and digits ("pdf", "savdoc", "mp4", "m4a"). */
function fmt_of($v): string
{
    $s = strtolower(is_string($v) ? $v : '');
    return preg_match('/^[a-z0-9]{1,16}$/', $s) ? $s : '';
}

function out_job(array $j): array
{
    return [
        'id' => (int)$j['id'], 'kind' => $j['kind'],
        'src' => ['name' => $j['src_name'], 'fmt' => $j['src_fmt'], 'size' => (int)$j['src_size']],
        'out' => ['name' => $j['out_name'], 'fmt' => $j['out_fmt'], 'size' => (int)$j['out_size']],
        'dest' => $j['dest'], 'driveId' => $j['drive_id'] ?: null, 'ms' => (int)$j['ms'], 'created' => iso($j['created_at']),
    ];
}

/** Everything SavConverter keeps of an account (the export of its data). */
function export_of(array $u): array
{
    return ['conversions' => array_map(function ($j) { $o = out_job($j); unset($o['id']); return $o; },
        q('SELECT * FROM ' . t('cv_jobs') . ' WHERE user_id = ? ORDER BY created_at DESC', [$u['id']])->fetchAll())];
}

switch ($r) {

    // ================================================================ SavOffice Admin

    case 'master.overview':
        // the numbers of the app for SavOffice Admin (Settings), only for the masters (master_emails): counts, never the content
        if (!is_master(require_user())) fail('forbidden', 403);
        send_json(['ok' => true] + admin_numbers(['users' => 'cv_profiles', 'jobs' => 'cv_jobs']));

    // ================================================================ accounts

    case 'auth.config':
        send_json(['ok' => true, 'installed' => true, 'savAccount' => sav_enabled(), 'mailReady' => mail_settings() !== null, 'mastersOnly' => EXPERIMENT_MASTERS_ONLY]);

    case 'auth.me':
        only('GET');
        $u = current_user();
        if (!$u || $u['status'] !== 'active') send_json(['ok' => true, 'user' => null]);
        send_json(['ok' => true, 'user' => public_user(user_row($u['id'])), 'csrf' => $u['csrf_token']]);

    case 'auth.register':
        only('POST');
        if (too_many_attempts('register', 5, 60)) fail('rate_limited', 429);
        $b = body();
        $name = s($b, 'name', 80);
        $email = mb_strtolower(s($b, 'email', 190));
        $pw = (string)($b['password'] ?? '');
        if (mb_strlen($name) < 2) fail('name_required', 422);
        valid_email($email);
        validate_password($pw);
        if (empty($b['acceptTerms'])) fail('terms_required', 422);
        // The same answer whether the address is new or already registered, so nobody can find out who has an account
        $st = db()->prepare('SELECT * FROM ' . t('users') . ' WHERE email = ?');
        $st->execute([$email]);
        $row = $st->fetch();
        record_attempt('register');
        if (!$row) send_account_link(user_row(new_user($name, $email, password_hash($pw, PASSWORD_DEFAULT), null, ui_lang($b))), ui_lang($b), 'verify');
        elseif (empty($row['email_verified_at']) && $row['status'] === 'active' && !too_many_attempts('verify_mail', 3, 60) && suite_register_again($row, $name, $pw)) {
            record_attempt('verify_mail');
            send_account_link($row, ui_lang($b), 'verify');
        }
        send_json(['ok' => true, 'checkEmail' => true]);

    case 'auth.login':
        only('POST');
        if (too_many_attempts('login', 10, 15)) fail('rate_limited', 429);
        $b = body();
        $email = mb_strtolower(s($b, 'email', 190));
        $pw = (string)($b['password'] ?? '');
        $st = db()->prepare('SELECT * FROM ' . t('users') . ' WHERE email = ?');
        $st->execute([$email]);
        $row = $st->fetch();
        // One answer for an unknown address, a wrong password and an account without a password, in about the same time
        $ok = $row && $row['password_hash'] !== '' ? password_verify($pw, $row['password_hash']) : password_hash($pw, PASSWORD_DEFAULT) === '';
        if (!$ok) {
            record_attempt('login');
            fail('bad_credentials', 401);
        }
        if ($row['status'] !== 'active') fail('disabled', 403);
        // (the failed attempts of this address stay counted until they expire: clearing them at every sign-in let
        // anybody start again after one sign-in to an account of their own, and try passwords without end)
        if (password_needs_rehash($row['password_hash'], PASSWORD_DEFAULT)) db()->prepare('UPDATE ' . t('users') . ' SET password_hash = ? WHERE id = ?')->execute([password_hash($pw, PASSWORD_DEFAULT), $row['id']]);
        signed_in((int)$row['id']);

    case 'auth.resend':
        $u = writer(true);
        if (!empty($u['email_verified_at'])) send_json(['ok' => true, 'user' => public_user(user_row((int)$u['id']))]);
        if (too_many_attempts('verify_mail', 3, 60)) fail('rate_limited', 429);
        record_attempt('verify_mail');
        send_account_link(user_row((int)$u['id']), ui_lang(body()), 'verify');
        send_json(['ok' => true]);

    case 'auth.verify':
        // The link of the email opens the app, which asks for this with a button: mail scanners that open links do nothing
        only('POST');
        if (too_many_attempts('verify', 20, 15)) fail('rate_limited', 429);
        $token = (string)(body()['token'] ?? '');
        $st = db()->prepare('SELECT user_id FROM ' . t('email_tokens') . ' WHERE token_hash = ? AND purpose = \'verify\' AND expires_at > ?');
        $st->execute([hash('sha256', $token), now_utc()]);
        $uid = (int)$st->fetchColumn();
        if (!$uid) {
            record_attempt('verify');
            fail('token_invalid', 410);
        }
        suite_first_verify($uid); // sessions opened before the address was confirmed end here
        db()->prepare('UPDATE ' . t('users') . ' SET email_verified_at = COALESCE(email_verified_at, ?) WHERE id = ?')->execute([now_utc(), $uid]);
        db()->prepare('DELETE FROM ' . t('email_tokens') . ' WHERE user_id = ? AND purpose = \'verify\'')->execute([$uid]);
        if (user_row($uid)['status'] !== 'active') fail('disabled', 403);
        signed_in($uid);

    case 'auth.logout':
        only('POST');
        $u = current_user();
        if ($u) require_csrf($u);
        destroy_auth_session();
        send_json(['ok' => true]);

    case 'auth.password':
        $u = writer();
        $b = body();
        $row = user_row($u['id']);
        if ($row['password_hash'] !== '' && !password_verify((string)($b['current'] ?? ''), $row['password_hash'])) fail('bad_password', 422);
        $pw = (string)($b['password'] ?? '');
        validate_password($pw);
        db()->prepare('UPDATE ' . t('users') . ' SET password_hash = ? WHERE id = ?')->execute([password_hash($pw, PASSWORD_DEFAULT), $u['id']]);
        send_json(['ok' => true, 'user' => public_user(user_row($u['id']))]);

    case 'auth.forgot':
        // The same answer whether the address has an account or not
        only('POST');
        if (too_many_attempts('forgot', 5, 60)) fail('rate_limited', 429);
        record_attempt('forgot');
        $b = body();
        $st = db()->prepare('SELECT * FROM ' . t('users') . " WHERE email = ? AND status = 'active'");
        $st->execute([mb_strtolower(s($b, 'email', 190))]);
        $row = $st->fetch();
        if ($row) send_account_link($row, ui_lang($b), 'reset');
        send_json(['ok' => true]);

    case 'auth.reset':
        // The link proves the address too. Every other session of the account ends.
        only('POST');
        if (too_many_attempts('verify', 20, 15)) fail('rate_limited', 429);
        $b = body();
        $pw = (string)($b['password'] ?? '');
        validate_password($pw);
        $st = db()->prepare('SELECT user_id FROM ' . t('email_tokens') . " WHERE token_hash = ? AND purpose = 'reset' AND expires_at > ?");
        $st->execute([hash('sha256', (string)($b['token'] ?? '')), now_utc()]);
        $uid = (int)$st->fetchColumn();
        if (!$uid) {
            record_attempt('verify');
            fail('token_invalid', 410);
        }
        if (user_row($uid)['status'] !== 'active') fail('disabled', 403);
        db()->prepare('UPDATE ' . t('users') . ' SET password_hash = ?, email_verified_at = COALESCE(email_verified_at, ?) WHERE id = ?')->execute([password_hash($pw, PASSWORD_DEFAULT), now_utc(), $uid]);
        db()->prepare('DELETE FROM ' . t('email_tokens') . ' WHERE user_id = ?')->execute([$uid]);
        db()->prepare('DELETE FROM ' . t('auth_tokens') . ' WHERE user_id = ?')->execute([$uid]);
        signed_in($uid);

    case 'auth.profile':
        // Name and language of the app (also the language of the platform's emails). The email never changes.
        $u = writer(true);
        $b = body();
        $name = s($b, 'name', 80);
        if ($name !== '' && mb_strlen($name) < 2) fail('name_required', 422);
        db()->prepare('UPDATE ' . t('users') . ' SET name = IF(? = \'\', name, ?), ui_lang = ? WHERE id = ?')->execute([$name, $name, ui_lang($b), $u['id']]);
        send_json(['ok' => true, 'user' => public_user(user_row($u['id']))]);

    case 'auth.export':
        // Everything SavConverter keeps of the account, as one JSON file (the files themselves are on the devices and in SavDrive)
        $u = reader();
        header('Content-Disposition: attachment; filename="savconverter-data.json"');
        send_json(['app' => 'SavConverter', 'exported' => gmdate('c'), 'account' => ['name' => $u['name'], 'email' => $u['email'], 'created' => iso($u['created_at'])],
            'prefs' => profile_prefs(profile($u))] + export_of($u));

    case 'auth.delete':
        $u = writer(true);
        $b = body();
        $row = user_row($u['id']);
        if ($row['password_hash'] !== '' && !password_verify((string)($b['password'] ?? ''), $row['password_hash'])) fail('bad_password', 422);
        db()->prepare('DELETE FROM ' . t('users') . ' WHERE id = ?')->execute([$u['id']]);
        set_auth_cookie('', time() - 3600);
        send_json(['ok' => true]);

    // ================================================================ conversions

    case 'cv.init':
        // Everything the app needs to start: its settings, the counts of the side and the space of SavDrive
        $u = member(reader());
        send_json(['ok' => true, 'prefs' => (object)profile_prefs(profile($u)), 'counts' => counts_of($u['id']), 'space' => space_of($u)]);

    case 'cv.prefs':
        // Settings of SavConverter (the formats chosen last, where the results go, the quality…): read only by the app
        $u = member(writer());
        profile($u);
        $p = json_out((object)(is_array(body()['prefs'] ?? null) ? body()['prefs'] : []));
        if (strlen($p) > 6000) fail('bad_request', 413);
        q('UPDATE ' . t('cv_profiles') . ' SET prefs = ? WHERE user_id = ?', [$p, $u['id']]);
        send_json(['ok' => true]);

    case 'cv.jobs':
        // kind: all | document | image | video | audio — the newest first, at most 500 (the app sorts and filters them)
        $u = member(reader());
        $kind = (string)($_GET['kind'] ?? 'all');
        $args = [$u['id']];
        $where = 'user_id = ?';
        if (in_array($kind, ['document', 'image', 'video', 'audio'], true)) { $where .= ' AND kind = ?'; $args[] = $kind; }
        $rows = q('SELECT * FROM ' . t('cv_jobs') . ' WHERE ' . $where . ' ORDER BY created_at DESC, id DESC LIMIT ' . MAX_JOBS, $args)->fetchAll();
        send_json(['ok' => true, 'jobs' => array_map('out_job', $rows), 'counts' => counts_of($u['id']), 'space' => space_of($u)]);

    case 'cv.job.add':
        // A conversion just done: remembered in the list (the oldest leave once there are more than MAX_JOBS)
        $u = member(writer());
        $b = body();
        $kind = in_array($b['kind'] ?? '', ['document', 'image', 'video', 'audio'], true) ? $b['kind'] : 'document';
        $src = is_array($b['src'] ?? null) ? $b['src'] : [];
        $out = is_array($b['out'] ?? null) ? $b['out'] : [];
        $dest = in_array($b['dest'] ?? '', ['download', 'drive', 'both'], true) ? $b['dest'] : 'download';
        $drive = preg_match('/^[A-Za-z0-9]{1,32}$/', (string)($b['driveId'] ?? '')) ? (string)$b['driveId'] : '';
        $size = fn($v) => is_numeric($v) ? max(0, min(1e15, (int)$v)) : 0;
        q('INSERT INTO ' . t('cv_jobs') . ' (user_id, kind, src_name, src_fmt, src_size, out_name, out_fmt, out_size, dest, drive_id, ms, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
            [$u['id'], $kind, s($src, 'name', 255), fmt_of($src['fmt'] ?? ''), $size($src['size'] ?? 0), s($out, 'name', 255), fmt_of($out['fmt'] ?? ''), $size($out['size'] ?? 0), $dest, $drive, max(0, min(86400000, (int)($b['ms'] ?? 0))), now_utc()]);
        $id = (int)db()->lastInsertId();
        $n = (int)q('SELECT COUNT(*) FROM ' . t('cv_jobs') . ' WHERE user_id = ?', [$u['id']])->fetchColumn();
        if ($n > MAX_JOBS) q('DELETE FROM ' . t('cv_jobs') . ' WHERE user_id = ? ORDER BY created_at ASC, id ASC LIMIT ' . ($n - MAX_JOBS), [$u['id']]);
        $j = q('SELECT * FROM ' . t('cv_jobs') . ' WHERE id = ? AND user_id = ?', [$id, $u['id']])->fetch();
        send_json(['ok' => true, 'job' => $j ? out_job($j) : null, 'counts' => counts_of($u['id'])]);

    case 'cv.job.remove':
        // Out of the list (the result itself stays where it went: on the device, in SavDrive)
        $u = member(writer());
        $ids = array_values(array_filter(array_map('id_of', array_slice((array)(body()['ids'] ?? []), 0, 500))));
        if ($ids) q('DELETE FROM ' . t('cv_jobs') . ' WHERE user_id = ? AND id IN (' . implode(',', array_fill(0, count($ids), '?')) . ')', array_merge([$u['id']], $ids));
        send_json(['ok' => true, 'counts' => counts_of($u['id'])]);

    case 'cv.jobs.clear':
        $u = member(writer());
        q('DELETE FROM ' . t('cv_jobs') . ' WHERE user_id = ?', [$u['id']]);
        send_json(['ok' => true, 'counts' => counts_of($u['id'])]);

    default:
        fail('not_found', 404);
}
