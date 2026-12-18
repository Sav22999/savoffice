<?php
/**
 * SavDiary — JSON API.  api/index.php?r=<action>
 *
 * Accounts:     the ones of SavSchedules (same users, same session): auth.config, auth.me, auth.register, auth.login (and
 *               the routes of ../identity/identity.php), auth.resend, auth.verify, auth.logout, auth.password,
 *               auth.forgot, auth.reset, auth.profile, auth.export, auth.delete
 * Diary:        dy.init, dy.prefs, dy.setup, dy.put, dy.import, dy.trash, dy.delete, dy.empty, dy.forget
 * Photos:       dy.photo.put, dy.photo (GET: the encrypted bytes), dy.photo.drop
 *
 * The pages of the diary come here only encrypted: the browser encrypts each one (day, text, mood, emotions, colour,
 * body, energy, sleep, places, people, tags, weather, the names of its photos) and each photo with a key it derives
 * from the master key of the Vault of SavDrive (the same PIN, ../savdrive/lib/vault.php), and this server keeps blocks it
 * cannot read. Every change needs the X-Auth-Proof header, a value only that key gives (proof_ok()): a stolen session
 * alone can read the blocks, never change or delete them (dy.forget asks for the password of the account).
 * The dy.* routes answer only the master admins while EXPERIMENT_MASTERS_ONLY is on (lib/bootstrap.php; not_admin otherwise).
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
    error_log('SavDiary API: ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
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
    'name' => 'SavDiary', 'cookie' => 'savdiary', 'lang' => fn() => identity_lang(),
    'fail' => function (string $code, int $http): void {
        fail($code, $http);
    },
    'accepted' => fn(array $b) => !empty($b['acceptTerms']),
    'create' => fn(array $who, array $b) => new_user($who['name'] ?: explode('@', $who['email'])[0], $who['email'], '', null, ui_lang($b)),
    'writer' => fn() => writer(),
]);
identity_route($r);

// ---------- diary: helpers ----------

/** The settings of SavDiary of an account (created the first time). */
function profile(array $u): array
{
    $p = q('SELECT * FROM ' . t('dy_profiles') . ' WHERE user_id = ?', [$u['id']])->fetch();
    if (!$p) {
        q('INSERT IGNORE INTO ' . t('dy_profiles') . ' (user_id, prefs, created_at) VALUES (?,?,?)', [$u['id'], '{}', now_utc()]);
        $p = q('SELECT * FROM ' . t('dy_profiles') . ' WHERE user_id = ?', [$u['id']])->fetch();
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
 * Every change of the diary needs the proof: a value only the key of the diary gives (the browser derives it from the
 * master key of the Vault of SavDrive, so it has it only while the Vault is open). Only its SHA-256 is kept
 * (dy_profiles.proof).
 */
function proof_ok(array $u): array
{
    $p = profile($u);
    if (empty($p['proof'])) fail('dy_setup', 409);
    $sent = (string)($_SERVER['HTTP_X_AUTH_PROOF'] ?? '');
    if (!preg_match('/^[a-f0-9]{64}$/', $sent) || !hash_equals((string)$p['proof'], hash('sha256', $sent))) fail('dy_locked', 403);
    return $p;
}

/** A uid made by the browser: 8 to 24 letters, digits, - or _. */
function uid_of($v): string
{
    $s = is_string($v) ? $v : '';
    return preg_match('/^[A-Za-z0-9_-]{8,24}$/', $s) ? $s : '';
}

/** Encrypted bytes as the browser sent them: base64, at most $max characters. */
function data_of($v, int $max = ITEM_MAX): string
{
    $s = is_string($v) ? $v : '';
    if ($s === '' || strlen($s) > $max || !preg_match('#^[A-Za-z0-9+/]+={0,2}$#', $s)) fail('bad_request', 422);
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
    return q('SELECT * FROM ' . t('dy_items') . ' WHERE user_id = ? AND uid = ?', [$uid, $id])->fetch() ?: null;
}

/** How many pages the account keeps (the trash included): the limit of MAX_ITEMS. */
function items_count(int $uid): int
{
    return (int)q('SELECT COUNT(*) FROM ' . t('dy_items') . ' WHERE user_id = ?', [$uid])->fetchColumn();
}

/** The bytes of photos the account keeps: the limit of PHOTOS_SPACE. */
function photos_bytes(int $uid): int
{
    return (int)q('SELECT COALESCE(SUM(bytes), 0) FROM ' . t('dy_photos') . ' WHERE user_id = ?', [$uid])->fetchColumn();
}

/** In clause for a list of uids, on a column. */
function in_uids(array $ids, string $col = 'uid'): string
{
    return $col . ' IN (' . implode(',', array_fill(0, count($ids), '?')) . ')';
}

/** The photos of pages that are no longer there, deleted with them. */
function photos_of_gone(int $uid): void
{
    q('DELETE p FROM ' . t('dy_photos') . ' p LEFT JOIN ' . t('dy_items') . ' i ON i.user_id = p.user_id AND i.uid = p.item_uid
        WHERE p.user_id = ? AND i.id IS NULL AND p.created_at < ?', [$uid, gmdate('Y-m-d H:i:s', time() - 86400)]);
}

/**
 * The pages in the trash for longer than TRASH_DAYS go for good, with their photos; and the photos sent for a page that was
 * never saved (the page closed before it), after a day.
 */
function trash_due(int $uid): void
{
    $old = gmdate('Y-m-d H:i:s', time() - TRASH_DAYS * 86400);
    $gone = q('SELECT uid FROM ' . t('dy_items') . ' WHERE user_id = ? AND trashed_at IS NOT NULL AND trashed_at < ?', [$uid, $old])->fetchAll(PDO::FETCH_COLUMN);
    if ($gone) drop_items($uid, $gone);
    photos_of_gone($uid);
}

/** Pages deleted for good, with every photo of theirs. */
function drop_items(int $uid, array $ids): void
{
    if (!$ids) return;
    q('DELETE FROM ' . t('dy_photos') . ' WHERE user_id = ? AND ' . in_uids($ids, 'item_uid'), array_merge([$uid], $ids));
    q('DELETE FROM ' . t('dy_items') . ' WHERE user_id = ? AND ' . in_uids($ids), array_merge([$uid], $ids));
}

/**
 * The photos a page lists now ({uid…} in "photos" of the request, the browser tells which, since the page is encrypted):
 * those of the page it no longer lists go, those sent for it before it was saved stay. The ones listed must belong to it.
 */
function keep_photos(int $uid, string $item, $list): void
{
    $keep = uids_of(is_array($list) ? array_slice($list, 0, PHOTOS_PER_ITEM) : []);
    $args = [$uid, $item];
    $not = $keep ? ' AND NOT ' . in_uids($keep) : '';
    q('DELETE FROM ' . t('dy_photos') . ' WHERE user_id = ? AND item_uid = ?' . $not, array_merge($args, $keep));
}

function space_of(int $uid): array
{
    return ['used' => photos_bytes($uid), 'total' => PHOTOS_SPACE];
}

/** Everything SavDiary keeps of an account (the export of its data): the pages and the photos stay encrypted, as they are here. */
function export_of(array $u): array
{
    return ['note' => 'The pages and the photos of the diary are encrypted in the browser with the key of the Vault of SavDrive: this server cannot read them. To take them elsewhere, use Settings › Backup in SavDiary.',
        'pages' => array_map(function ($x) { $o = out_item($x); unset($o['rev']); return $o; }, q('SELECT * FROM ' . t('dy_items') . ' WHERE user_id = ? ORDER BY created_at', [$u['id']])->fetchAll()),
        'photos' => array_map(fn($x) => ['uid' => $x['uid'], 'page' => $x['item_uid'], 'data' => base64_encode((string)$x['data']), 'thumb' => base64_encode((string)$x['thumb'])],
            q('SELECT uid, item_uid, data, thumb FROM ' . t('dy_photos') . ' WHERE user_id = ? ORDER BY id', [$u['id']])->fetchAll())];
}

switch ($r) {

    // ================================================================ SavOffice Admin

    case 'master.overview':
        // the numbers of the app for SavOffice Admin (Settings), only for the masters (master_emails): counts, never the content
        if (!is_master(require_user())) fail('forbidden', 403);
        send_json(['ok' => true] + admin_numbers(['users' => 'dy_profiles', 'entries' => 'dy_items', 'photos' => 'dy_photos']));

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
        // Everything SavDiary keeps of the account, as one JSON file (the pages and photos encrypted, as they are kept here)
        $u = reader();
        header('Content-Disposition: attachment; filename="savdiary-data.json"');
        send_json(['app' => 'SavDiary', 'exported' => gmdate('c'), 'account' => ['name' => $u['name'], 'email' => $u['email'], 'created' => iso($u['created_at'])],
            'prefs' => profile_prefs(profile($u))] + export_of($u));

    case 'auth.delete':
        $u = writer(true);
        $b = body();
        $row = user_row($u['id']);
        if ($row['password_hash'] !== '' && !password_verify((string)($b['password'] ?? ''), $row['password_hash'])) fail('bad_password', 422);
        db()->prepare('DELETE FROM ' . t('users') . ' WHERE id = ?')->execute([$u['id']]);
        set_auth_cookie('', time() - 3600);
        send_json(['ok' => true]);

    // ================================================================ the diary

    case 'dy.init':
        // Everything the app needs: its settings, whether the key of the diary is set, every page (encrypted) and the space
        // of the photos
        $u = member(reader());
        trash_due($u['id']);
        $p = profile($u);
        $rows = q('SELECT * FROM ' . t('dy_items') . ' WHERE user_id = ? ORDER BY created_at, id', [$u['id']])->fetchAll();
        send_json(['ok' => true, 'prefs' => (object)profile_prefs($p), 'setup' => !empty($p['proof']), 'items' => array_map('out_item', $rows),
            'trashDays' => TRASH_DAYS, 'max' => MAX_ITEMS, 'photos' => PHOTOS_PER_ITEM, 'space' => space_of($u['id'])]);

    case 'dy.prefs':
        // Settings of SavDiary (the fields of a page, the first day of the week, how long the Vault stays open…): read only by the app
        $u = member(writer());
        profile($u);
        $p = json_out((object)(is_array(body()['prefs'] ?? null) ? body()['prefs'] : []));
        if (strlen($p) > 32000) fail('bad_request', 413);
        q('UPDATE ' . t('dy_profiles') . ' SET prefs = ? WHERE user_id = ?', [$p, $u['id']]);
        send_json(['ok' => true]);

    case 'dy.setup':
        // {proof}: the first time the Vault is opened here. Again only when the account keeps no page (they would stay
        // closed to the new key); otherwise dy.forget first
        $u = member(writer());
        $p = profile($u);
        $proof = (string)(body()['proof'] ?? '');
        if (!preg_match('/^[a-f0-9]{64}$/', $proof)) fail('bad_request', 422);
        if (!empty($p['proof']) && items_count($u['id']) > 0) fail('dy_exists', 409);
        q('UPDATE ' . t('dy_profiles') . ' SET proof = ?, updated_at = ? WHERE user_id = ?', [hash('sha256', $proof), now_utc(), $u['id']]);
        send_json(['ok' => true]);

    case 'dy.put':
        // {uid, data, rev, photos}: a new page (no rev) or a change of one (rev: the one the browser started from; another
        // one means it was changed meanwhile on another device: conflict, with the page as it is now). photos: the uids
        // of the photos it has now (the others of the page go)
        $u = member(writer());
        proof_ok($u);
        $b = body();
        $id = uid_of($b['uid'] ?? '');
        if ($id === '') fail('bad_request', 422);
        $data = data_of($b['data'] ?? '');
        $x = item_row($u['id'], $id);
        if (!$x) {
            if (items_count($u['id']) >= MAX_ITEMS) fail('dy_full', 409);
            q('INSERT INTO ' . t('dy_items') . ' (user_id, uid, data, rev, created_at, updated_at) VALUES (?,?,?,1,?,?)', [$u['id'], $id, $data, now_utc(), now_utc()]);
        } else {
            if ((int)($b['rev'] ?? 0) !== (int)$x['rev']) send_json(['ok' => false, 'error' => 'conflict', 'item' => out_item($x)], 409);
            q('UPDATE ' . t('dy_items') . ' SET data = ?, rev = rev + 1, updated_at = ? WHERE id = ?', [$data, now_utc(), $x['id']]);
        }
        if (array_key_exists('photos', $b)) keep_photos($u['id'], $id, $b['photos']);
        send_json(['ok' => true, 'item' => out_item(item_row($u['id'], $id)), 'space' => space_of($u['id'])]);

    case 'dy.import':
        // {items: [{uid, data}]}: many new pages at once (a backup): those whose uid is already there are left
        $u = member(writer());
        proof_ok($u);
        $list = array_slice(is_array(body()['items'] ?? null) ? body()['items'] : [], 0, 200);
        if (count($list) > MAX_ITEMS - items_count($u['id'])) fail('dy_full', 409);
        $added = [];
        db()->beginTransaction();
        foreach ($list as $it) {
            $id = uid_of($it['uid'] ?? '');
            if ($id === '' || item_row($u['id'], $id)) continue;
            q('INSERT INTO ' . t('dy_items') . ' (user_id, uid, data, rev, created_at, updated_at) VALUES (?,?,?,1,?,?)', [$u['id'], $id, data_of($it['data'] ?? ''), now_utc(), now_utc()]);
            $added[] = $id;
        }
        db()->commit();
        $rows = $added ? q('SELECT * FROM ' . t('dy_items') . ' WHERE user_id = ? AND ' . in_uids($added), array_merge([$u['id']], $added))->fetchAll() : [];
        send_json(['ok' => true, 'items' => array_map('out_item', $rows)]);

    case 'dy.trash':
        // {uids, on}: into the trash (on) or back from it
        $u = member(writer());
        proof_ok($u);
        $ids = uids_of(body()['uids'] ?? []);
        $on = !empty(body()['on']);
        if ($ids) q('UPDATE ' . t('dy_items') . ' SET trashed_at = ?, rev = rev + 1, updated_at = ? WHERE user_id = ? AND ' . in_uids($ids), array_merge([$on ? now_utc() : null, now_utc(), $u['id']], $ids));
        $rows = $ids ? q('SELECT * FROM ' . t('dy_items') . ' WHERE user_id = ? AND ' . in_uids($ids), array_merge([$u['id']], $ids))->fetchAll() : [];
        send_json(['ok' => true, 'items' => array_map('out_item', $rows)]);

    case 'dy.delete':
        // {uids}: deleted for good, with their photos (only from the trash: a page is always in the trash first)
        $u = member(writer());
        proof_ok($u);
        $ids = uids_of(body()['uids'] ?? []);
        if ($ids) drop_items($u['id'], q('SELECT uid FROM ' . t('dy_items') . ' WHERE user_id = ? AND trashed_at IS NOT NULL AND ' . in_uids($ids), array_merge([$u['id']], $ids))->fetchAll(PDO::FETCH_COLUMN));
        send_json(['ok' => true, 'space' => space_of($u['id'])]);

    case 'dy.empty':
        // The trash emptied, with the photos of its pages
        $u = member(writer());
        proof_ok($u);
        drop_items($u['id'], q('SELECT uid FROM ' . t('dy_items') . ' WHERE user_id = ? AND trashed_at IS NOT NULL', [$u['id']])->fetchAll(PDO::FETCH_COLUMN));
        send_json(['ok' => true, 'space' => space_of($u['id'])]);

    case 'dy.forget':
        // {password}: every page, every photo and the key deleted, without the Vault: for pages made with a Vault that no
        // longer exists (deleted or reset in SavDrive), which nobody can open any more. The password of the account, when it has one.
        $u = member(writer());
        $row = user_row($u['id']);
        if ($row['password_hash'] !== '' && !password_verify((string)(body()['password'] ?? ''), $row['password_hash'])) fail('bad_password', 422);
        q('DELETE FROM ' . t('dy_photos') . ' WHERE user_id = ?', [$u['id']]);
        q('DELETE FROM ' . t('dy_items') . ' WHERE user_id = ?', [$u['id']]);
        profile($u);
        q('UPDATE ' . t('dy_profiles') . ' SET proof = NULL, updated_at = ? WHERE user_id = ?', [now_utc(), $u['id']]);
        send_json(['ok' => true]);

    // ================================================================ photos

    case 'dy.photo.put':
        // {uid, item, data, thumb}: a photo of a page (the page may not be saved yet: it lists it when it is), encrypted
        // in the browser, the picture and its small copy each on its own
        $u = member(writer());
        proof_ok($u);
        $b = body();
        $id = uid_of($b['uid'] ?? '');
        $item = uid_of($b['item'] ?? '');
        if ($id === '' || $item === '') fail('bad_request', 422);
        $data = base64_decode(data_of($b['data'] ?? '', (int)ceil(PHOTO_MAX / 3) * 4), true);
        $thumb = base64_decode(data_of($b['thumb'] ?? '', (int)ceil(THUMB_MAX / 3) * 4), true);
        if ($data === false || $thumb === false || strlen($data) < 28 || strlen($thumb) < 28) fail('bad_request', 422);
        $bytes = strlen($data) + strlen($thumb);
        if ((int)q('SELECT COUNT(*) FROM ' . t('dy_photos') . ' WHERE user_id = ? AND item_uid = ?', [$u['id'], $item])->fetchColumn() >= PHOTOS_PER_ITEM) fail('dy_photos_full', 409);
        if (photos_bytes($u['id']) + $bytes > PHOTOS_SPACE) fail('dy_space', 409);
        q('INSERT INTO ' . t('dy_photos') . ' (user_id, uid, item_uid, data, thumb, bytes, created_at) VALUES (?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE uid = uid', [$u['id'], $id, $item, $data, $thumb, $bytes, now_utc()]);
        send_json(['ok' => true, 'space' => space_of($u['id'])]);

    case 'dy.photo':
        // ?uid=…&size=thumb|full: the encrypted bytes of a photo (opened in the browser). They never change: kept a year
        $u = member(reader());
        $id = uid_of($_GET['uid'] ?? '');
        if ($id === '') fail('bad_request', 422);
        $col = ($_GET['size'] ?? '') === 'thumb' ? 'thumb' : 'data';
        $bin = q("SELECT `$col` FROM " . t('dy_photos') . ' WHERE user_id = ? AND uid = ?', [$u['id'], $id])->fetchColumn();
        if ($bin === false) fail('not_found', 404);
        header('Content-Type: application/octet-stream');
        header('Content-Length: ' . strlen((string)$bin));
        header('Cache-Control: private, max-age=31536000, immutable');
        echo $bin;
        exit;

    case 'dy.photo.drop':
        // {uids}: photos taken away from a page before it was saved
        $u = member(writer());
        proof_ok($u);
        $ids = uids_of(body()['uids'] ?? []);
        if ($ids) q('DELETE FROM ' . t('dy_photos') . ' WHERE user_id = ? AND ' . in_uids($ids), array_merge([$u['id']], $ids));
        send_json(['ok' => true, 'space' => space_of($u['id'])]);

    default:
        fail('not_found', 404);
}
