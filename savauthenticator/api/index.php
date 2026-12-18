<?php
/**
 * SavAuthenticator — JSON API.  api/index.php?r=<action>
 *
 * Accounts:     the ones of SavSchedules (same users, same session): auth.config, auth.me, auth.register, auth.login (and
 *               the routes of ../identity/identity.php), auth.resend, auth.verify, auth.logout, auth.password,
 *               auth.forgot, auth.reset, auth.profile, auth.export, auth.delete
 * Codes:       au.init, au.prefs, au.setup, au.put, au.import, au.trash, au.delete, au.empty, au.forget
 *
 * The codes come here only encrypted: the browser encrypts each one (secret, issuer, account, settings) with a key it
 * derives from the master key of the Vault of SavDrive (the same PIN, ../savdrive/lib/vault.php), and this server keeps
 * blocks it cannot read. Every change needs the X-Auth-Proof header, a value only that key gives (proof_ok()): a stolen
 * session alone can read the blocks, never change or delete them (au.forget asks for the password of the account).
 * The au.* routes answer only the master admins while EXPERIMENT_MASTERS_ONLY is on (lib/bootstrap.php; not_admin otherwise).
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
    error_log('SavAuthenticator API: ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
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
    'name' => 'SavAuthenticator', 'cookie' => 'savauthenticator', 'lang' => fn() => identity_lang(),
    'fail' => function (string $code, int $http): void {
        fail($code, $http);
    },
    'accepted' => fn(array $b) => !empty($b['acceptTerms']),
    'create' => fn(array $who, array $b) => new_user($who['name'] ?: explode('@', $who['email'])[0], $who['email'], '', null, ui_lang($b)),
    'writer' => fn() => writer(),
]);
identity_route($r);

// ---------- codes: helpers ----------

/** The settings of SavAuthenticator of an account (created the first time). */
function profile(array $u): array
{
    $p = q('SELECT * FROM ' . t('au_profiles') . ' WHERE user_id = ?', [$u['id']])->fetch();
    if (!$p) {
        q('INSERT IGNORE INTO ' . t('au_profiles') . ' (user_id, prefs, created_at) VALUES (?,?,?)', [$u['id'], '{}', now_utc()]);
        $p = q('SELECT * FROM ' . t('au_profiles') . ' WHERE user_id = ?', [$u['id']])->fetch();
    }
    return $p;
}

function profile_prefs(array $p): array
{
    $x = json_decode((string)($p['prefs'] ?? ''), true);
    return is_array($x) ? $x : [];
}

/** Experimental app: only the master admins of the platform use it (the app shows the others a page that says so). */
function member(array $u): array
{
    if (EXPERIMENT_MASTERS_ONLY && !is_master($u)) fail('not_admin', 403);
    return $u;
}

/**
 * Every change of the codes needs the proof: a value only the key of the codes gives (the browser derives it from the master
 * key of the Vault of SavDrive, so it has it only while the Vault is open). Only its SHA-256 is kept (au_profiles.proof).
 */
function proof_ok(array $u): array
{
    $p = profile($u);
    if (empty($p['proof'])) fail('au_setup', 409);
    $sent = (string)($_SERVER['HTTP_X_AUTH_PROOF'] ?? '');
    if (!preg_match('/^[a-f0-9]{64}$/', $sent) || !hash_equals((string)$p['proof'], hash('sha256', $sent))) fail('au_locked', 403);
    return $p;
}

/** A uid made by the browser: 8 to 24 letters, digits, - or _. */
function uid_of($v): string
{
    $s = is_string($v) ? $v : '';
    return preg_match('/^[A-Za-z0-9_-]{8,24}$/', $s) ? $s : '';
}

/** An encrypted code as the browser sent it: base64, at most ITEM_MAX characters. */
function data_of($v): string
{
    $s = is_string($v) ? $v : '';
    if ($s === '' || strlen($s) > ITEM_MAX || !preg_match('#^[A-Za-z0-9+/]+={0,2}$#', $s)) fail('bad_request', 422);
    return $s;
}

function uids_of($v): array
{
    return array_values(array_unique(array_filter(array_map('uid_of', array_slice(is_array($v) ? $v : [], 0, MAX_ITEMS)))));
}

function out_item(array $x): array
{
    return ['uid' => $x['uid'], 'data' => $x['data'], 'rev' => (int)$x['rev'], 'created' => iso($x['created_at']), 'updated' => iso($x['updated_at']), 'trashed' => iso($x['trashed_at'])];
}

function item_row(int $uid, string $id): ?array
{
    return q('SELECT * FROM ' . t('au_items') . ' WHERE user_id = ? AND uid = ?', [$uid, $id])->fetch() ?: null;
}

/** How many codes the account keeps (the trash included): the limit of MAX_ITEMS. */
function items_count(int $uid): int
{
    return (int)q('SELECT COUNT(*) FROM ' . t('au_items') . ' WHERE user_id = ?', [$uid])->fetchColumn();
}

/** The codes in the trash for longer than TRASH_DAYS go for good. */
function trash_due(int $uid): void
{
    q('DELETE FROM ' . t('au_items') . ' WHERE user_id = ? AND trashed_at IS NOT NULL AND trashed_at < ?', [$uid, gmdate('Y-m-d H:i:s', time() - TRASH_DAYS * 86400)]);
}

/** In clause for a list of uids. */
function in_uids(array $ids): string
{
    return 'uid IN (' . implode(',', array_fill(0, count($ids), '?')) . ')';
}

/** Everything SavAuthenticator keeps of an account (the export of its data): the codes stay encrypted, as they are here. */
function export_of(array $u): array
{
    return ['note' => 'The codes are encrypted in the browser with the key of the Vault of SavDrive: this server cannot read them. To move them elsewhere, use Settings › Backup in SavAuthenticator.',
        'codes' => array_map(function ($x) { $o = out_item($x); unset($o['rev']); return $o; }, q('SELECT * FROM ' . t('au_items') . ' WHERE user_id = ? ORDER BY created_at', [$u['id']])->fetchAll())];
}
switch ($r) {

    // ================================================================ SavOffice Admin

    case 'master.overview':
        // the numbers of the app for SavOffice Admin (Settings), only for the masters (master_emails): counts, never the content
        if (!is_master(require_user())) fail('forbidden', 403);
        send_json(['ok' => true] + admin_numbers(['users' => 'au_profiles', 'codes' => 'au_items']));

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
        // Everything SavAuthenticator keeps of the account, as one JSON file (the codes encrypted, as they are kept here)
        $u = reader();
        header('Content-Disposition: attachment; filename="savauthenticator-data.json"');
        send_json(['app' => 'SavAuthenticator', 'exported' => gmdate('c'), 'account' => ['name' => $u['name'], 'email' => $u['email'], 'created' => iso($u['created_at'])],
            'prefs' => profile_prefs(profile($u))] + export_of($u));

    case 'auth.delete':
        $u = writer(true);
        $b = body();
        $row = user_row($u['id']);
        if ($row['password_hash'] !== '' && !password_verify((string)($b['password'] ?? ''), $row['password_hash'])) fail('bad_password', 422);
        db()->prepare('DELETE FROM ' . t('users') . ' WHERE id = ?')->execute([$u['id']]);
        set_auth_cookie('', time() - 3600);
        send_json(['ok' => true]);

    // ================================================================ codes

    case 'au.init':
        // Everything the app needs: its settings, whether the key of the codes is set, every code (encrypted), and the
        // time of the server in milliseconds (the browser corrects a clock that is off: the codes depend on the time)
        $u = member(reader());
        trash_due($u['id']);
        $p = profile($u);
        $rows = q('SELECT * FROM ' . t('au_items') . ' WHERE user_id = ? ORDER BY created_at, id', [$u['id']])->fetchAll();
        send_json(['ok' => true, 'prefs' => (object)profile_prefs($p), 'setup' => !empty($p['proof']), 'items' => array_map('out_item', $rows),
            'now' => (int)round(microtime(true) * 1000), 'trashDays' => TRASH_DAYS, 'max' => MAX_ITEMS]);

    case 'au.prefs':
        // Settings of SavAuthenticator (order, the order by hand as a list of ids, codes hidden, how long the Vault stays open…): read only by the app
        $u = member(writer());
        profile($u);
        $p = json_out((object)(is_array(body()['prefs'] ?? null) ? body()['prefs'] : []));
        if (strlen($p) > 32000) fail('bad_request', 413); // the order by hand holds the ids of up to MAX_ITEMS codes
        q('UPDATE ' . t('au_profiles') . ' SET prefs = ? WHERE user_id = ?', [$p, $u['id']]);
        send_json(['ok' => true]);

    case 'au.setup':
        // {proof}: the first time the Vault is opened here. Again only when the account keeps no codes (they would stay
        // closed to the new key); otherwise au.forget first
        $u = member(writer());
        $p = profile($u);
        $proof = (string)(body()['proof'] ?? '');
        if (!preg_match('/^[a-f0-9]{64}$/', $proof)) fail('bad_request', 422);
        if (!empty($p['proof']) && items_count($u['id']) > 0) fail('au_exists', 409);
        q('UPDATE ' . t('au_profiles') . ' SET proof = ?, updated_at = ? WHERE user_id = ?', [hash('sha256', $proof), now_utc(), $u['id']]);
        send_json(['ok' => true]);

    case 'au.put':
        // {uid, data, rev}: a new code (no rev) or a change of one (rev: the one the browser started from; another one
        // means it was changed meanwhile on another device: conflict, with the code as it is now)
        $u = member(writer());
        proof_ok($u);
        $b = body();
        $id = uid_of($b['uid'] ?? '');
        if ($id === '') fail('bad_request', 422);
        $data = data_of($b['data'] ?? '');
        $x = item_row($u['id'], $id);
        if (!$x) {
            if (items_count($u['id']) >= MAX_ITEMS) fail('au_full', 409);
            q('INSERT INTO ' . t('au_items') . ' (user_id, uid, data, rev, created_at, updated_at) VALUES (?,?,?,1,?,?)', [$u['id'], $id, $data, now_utc(), now_utc()]);
        } else {
            if ((int)($b['rev'] ?? 0) !== (int)$x['rev']) send_json(['ok' => false, 'error' => 'conflict', 'item' => out_item($x)], 409);
            q('UPDATE ' . t('au_items') . ' SET data = ?, rev = rev + 1, updated_at = ? WHERE id = ?', [$data, now_utc(), $x['id']]);
        }
        send_json(['ok' => true, 'item' => out_item(item_row($u['id'], $id))]);

    case 'au.import':
        // {items: [{uid, data}]}: many new codes at once (an import, a backup): those whose uid is already there are left
        $u = member(writer());
        proof_ok($u);
        $list = array_slice(is_array(body()['items'] ?? null) ? body()['items'] : [], 0, 500);
        $room = MAX_ITEMS - items_count($u['id']);
        if (count($list) > $room) fail('au_full', 409);
        $added = [];
        db()->beginTransaction();
        foreach ($list as $it) {
            $id = uid_of($it['uid'] ?? '');
            if ($id === '' || item_row($u['id'], $id)) continue;
            q('INSERT INTO ' . t('au_items') . ' (user_id, uid, data, rev, created_at, updated_at) VALUES (?,?,?,1,?,?)', [$u['id'], $id, data_of($it['data'] ?? ''), now_utc(), now_utc()]);
            $added[] = $id;
        }
        db()->commit();
        $rows = $added ? q('SELECT * FROM ' . t('au_items') . ' WHERE user_id = ? AND ' . in_uids($added), array_merge([$u['id']], $added))->fetchAll() : [];
        send_json(['ok' => true, 'items' => array_map('out_item', $rows)]);

    case 'au.trash':
        // {uids, on}: into the trash (on) or back from it
        $u = member(writer());
        proof_ok($u);
        $ids = uids_of(body()['uids'] ?? []);
        $on = !empty(body()['on']);
        if ($ids) q('UPDATE ' . t('au_items') . ' SET trashed_at = ?, rev = rev + 1, updated_at = ? WHERE user_id = ? AND ' . in_uids($ids), array_merge([$on ? now_utc() : null, now_utc(), $u['id']], $ids));
        $rows = $ids ? q('SELECT * FROM ' . t('au_items') . ' WHERE user_id = ? AND ' . in_uids($ids), array_merge([$u['id']], $ids))->fetchAll() : [];
        send_json(['ok' => true, 'items' => array_map('out_item', $rows)]);

    case 'au.delete':
        // {uids}: deleted for good (only from the trash: a code is always in the trash first)
        $u = member(writer());
        proof_ok($u);
        $ids = uids_of(body()['uids'] ?? []);
        if ($ids) q('DELETE FROM ' . t('au_items') . ' WHERE user_id = ? AND trashed_at IS NOT NULL AND ' . in_uids($ids), array_merge([$u['id']], $ids));
        send_json(['ok' => true]);

    case 'au.empty':
        // The trash emptied
        $u = member(writer());
        proof_ok($u);
        q('DELETE FROM ' . t('au_items') . ' WHERE user_id = ? AND trashed_at IS NOT NULL', [$u['id']]);
        send_json(['ok' => true]);

    case 'au.forget':
        // {password}: every code and the key deleted, without the Vault: for codes made with a Vault that no longer exists
        // (deleted or reset in SavDrive), which nobody can open any more. The password of the account, when it has one.
        $u = member(writer());
        $row = user_row($u['id']);
        if ($row['password_hash'] !== '' && !password_verify((string)(body()['password'] ?? ''), $row['password_hash'])) fail('bad_password', 422);
        q('DELETE FROM ' . t('au_items') . ' WHERE user_id = ?', [$u['id']]);
        profile($u);
        q('UPDATE ' . t('au_profiles') . ' SET proof = NULL, updated_at = ? WHERE user_id = ?', [now_utc(), $u['id']]);
        send_json(['ok' => true]);
    default:
        fail('not_found', 404);
}
