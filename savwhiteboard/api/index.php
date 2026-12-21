<?php
/**
 * SavWhiteboard — JSON API.  api/index.php?r=<action>
 *
 * Accounts:     the ones of SavSchedules (same users, same session): auth.config, auth.me, auth.register, auth.login
 *               (and the routes of ../identity/identity.php), auth.resend, auth.verify, auth.logout, auth.password, auth.forgot,
 *               auth.reset, auth.profile, auth.export, auth.delete
 * Boards:       wb.init, wb.prefs, wb.get, wb.create, wb.save, wb.duplicate, wb.star, wb.trash, wb.restore, wb.delete, wb.empty_trash,
 *               wb.share.list, wb.share, wb.share.window (owner: who else may edit or look at a board, from and until when),
 *               wb.share.visibility (owner: private, or anyone with the link as viewer or editor; without an account only to
 *               look), wb.invite.create, wb.invite.remove (owner: single-use links), wb.invite.accept (who opens one, signed in),
 *               wb.poll (news of a board open: its version, who is on it, a stamp of its comments; also without an account,
 *               for a board open by link)
 * Comments:     comment.list (whoever can open the board, signed in), comment.add (Comment, Write, the owner), comment.edit
 *               (its writer), comment.delete (its writer, the owner), comment.resolve (who started the thread, Write, the owner)
 * Reports:      report.add {kind: 'board', id} (whoever can open a board that is not theirs), master.reports, master.report,
 *               master.suspend: the shared moderation of SavOffice (mod_route() of ../../identity/moderation.php); a suspended
 *               board opens only for its owner (only to look, with why) and the masters, its pictures are not served to others
 * Pictures:     media (public by its random id), media.upload, media.list, media.delete, search, search.thumb, media.import
 *
 * Every POST of a signed-in user needs the X-CSRF-Token header (given at sign-in).
 *
 * SavOffice Admin: master.overview, the numbers of the app (accounts, and how many of its things: never their content),
 * for the masters (master_emails) only; Settings of /admin/ asks it.
 */

declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/include/maintenance-gate.php'; // SavOffice in maintenance: its page, before anything else

require __DIR__ . '/../lib/bootstrap.php';
require __DIR__ . '/../lib/boards.php';
require __DIR__ . '/../lib/media.php';

header('X-Robots-Tag: noindex');
set_exception_handler(function (Throwable $e) {
    if ($e->getMessage() === 'not_installed') fail('not_installed', 503);
    if (db_in_transaction()) db()->rollBack();
    error_log('SavWhiteboard API: ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
    send_json(['ok' => false, 'error' => 'server', 'detail' => config_value('debug', false) ? $e->getMessage() : null], 500);
});

$r = (string)($_GET['r'] ?? '');

if ($r === 'auth.config' && !credentials()) send_json(['ok' => true, 'installed' => false]);
if (!credentials()) fail('not_installed', 503);

// a picture travels as itself (the body is the file); everything else is JSON
if ($_SERVER['REQUEST_METHOD'] === 'POST' && $r !== 'media.upload' && stripos((string)($_SERVER['CONTENT_TYPE'] ?? ''), 'application/json') !== 0) fail('bad_request', 415);
// the reports and the suspended boards of the app (../../identity/moderation.php): before the pictures, which a suspended board keeps for itself
require_once dirname(__DIR__, 2) . '/identity/moderation.php';
mod_setup('savwhiteboard', 'wb_');
if ($r === 'media') serve_media((string)($_GET['id'] ?? ''));
remember_app_url();
// boards shared on a schedule: whose start has come get in, whose end has come go (lib/boards.php)
share_tick();

function only(string $method): void
{
    if ($_SERVER['REQUEST_METHOD'] !== $method) fail('bad_request', 405);
}


// ---------- One space for the whole of SavOffice: the space of SavDrive (../savdrive/lib/space.php)

require_once dirname(__DIR__, 2) . '/savdrive/lib/space.php';
const SPACE_APP = 'savwhiteboard';

/** What a person keeps in SavWhiteboard: boards and their pictures. It counts in their space of SavOffice. */
function space_bytes(array $u): int
{
    $q = function (string $sql) use ($u): int { $st = db()->prepare($sql); $st->execute([$u['id']]); return (int)$st->fetchColumn(); };
    return $q('SELECT COALESCE(SUM(bytes),0) FROM ' . t('wb_boards') . ' WHERE user_id = ?')
        + $q('SELECT COALESCE(SUM(bytes),0) FROM ' . t('wb_media') . ' WHERE user_id = ?');
}

/**
 * What this app keeps for the person, listed in SavDrive (a folder of the app in My drive): its folders and its
 * items with the address that opens them here ({@see savspace_catalog_save} in ../savdrive/lib/space.php).
 */
function office_catalog(array $u): array
{
    $all = function (string $sql, array $args = []) use ($u): array { $st = db()->prepare($sql); $st->execute($args ?: [$u['id']]); return $st->fetchAll(); };
    return ['folders' => [], 'items' => array_map(fn($b) => [$b['bid'], $b['title'], null, (int)$b['bytes'], $b['updated_at'], '#/b/' . $b['bid']],
        $all('SELECT bid, title, bytes, updated_at FROM ' . t('wb_boards') . ' WHERE user_id = ? AND trashed_at IS NULL ORDER BY updated_at DESC LIMIT 3000'))];
}

/** Whether the account $uid (the owner of what grows, also when someone else is writing) can keep $more bytes more. */
function space_allows_id(int $uid, int $more): bool
{
    $st = db()->prepare('SELECT * FROM ' . t('users') . ' WHERE id = ?');
    $st->execute([$uid]);
    $o = $st->fetch();
    return !$o || savspace_allows((string)$o['email'], SPACE_APP, $more, space_bytes($o));
}

/** The space the app shows: the one of SavOffice (used in every app, out of the space of SavDrive); without SavDrive, its old limit. */
function space_out(array $u, int $used, int $quota): array
{
    $i = savspace_info((string)$u['email']);
    return $i ? ['used' => $i['used'], 'quota' => $i['quota'], 'unlimited' => $i['unlimited'], 'spaceApps' => (object)$i['apps']] : ['used' => $used, 'quota' => $quota];
}

function writer(bool $unverifiedOk = false): array
{
    only('POST');
    $u = require_user($unverifiedOk);
    require_csrf($u);
    // a write that would go beyond the space of SavOffice is refused; then what the app keeps is counted again
    savspace_gate($u, SPACE_APP, (string)($GLOBALS['r'] ?? ''), fn() => space_bytes($u), fn() => fail('quota', 413), fn() => office_catalog($u));
    return $u;
}

function reader(): array
{
    only('GET');
    $u = require_user();
    savspace_touch($u, SPACE_APP, fn() => space_bytes($u), fn() => office_catalog($u));
    return $u;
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

function require_master(): array
{
    $u = require_user();
    if (!is_master($u)) fail('forbidden', 403);
    return $u;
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
    'name' => 'SavWhiteboard', 'cookie' => 'savwhiteboard', 'lang' => fn() => identity_lang(),
    'fail' => function (string $code, int $http): void {
        fail($code, $http);
    },
    'accepted' => fn(array $b) => !empty($b['acceptTerms']),
    'create' => fn(array $who, array $b) => new_user($who['name'] ?: explode('@', $who['email'])[0], $who['email'], '', null, ui_lang($b)),
    'writer' => fn() => writer(),
]);
identity_route($r);

// Reports of a board (whoever can open one that is not theirs) and their review by the masters: the same routes in every app
mod_route($r, [
    'kinds' => ['board'],
    'find' => function (array $b, ?array $u): ?array {
        $row = board_for($u, $b['id'] ?? '');
        return $row['role'] === 'owner' ? null : ['kind' => 'board', 'id' => (int)$row['id'], 'token' => null, 'owner_id' => (int)$row['user_id']];
    },
    'describe' => function (array $x): ?array {
        $b = q('SELECT bid, title FROM ' . t('wb_boards') . ' WHERE id = ?', [(int)$x['content_id']])->fetch();
        return $b ? ['title' => $b['title'] !== '' ? $b['title'] : $b['bid'], 'look' => '/savwhiteboard/#/b/' . $b['bid']] : null;
    },
    'owner' => fn(string $k, int $id) => ($o = q('SELECT user_id FROM ' . t('wb_boards') . ' WHERE id = ?', [$id])->fetchColumn()) !== false ? (int)$o : null,
]);

/** Who is signed in with a confirmed account, or null (a board open by its link can be looked at without one). */
function visitor(): ?array
{
    $u = current_user();
    return $u && $u['status'] === 'active' && !empty($u['email_verified_at']) ? $u : null;
}

/** The board for its page: what it is, the role of this person, the people (with their addresses only for its owner). */
function board_page(array $b, ?array $u): array
{
    $own = $b['role'] === 'owner';
    return out_board($b) + ['role' => $b['role'], 'people' => board_people($b, $own), 'me' => $u ? (int)$u['id'] : 0, 'suspended' => $b['suspended'] ?? null, 'review' => !empty($b['review'])]
        + ($own ? board_access($b) : []);
}

switch ($r) {

    // ================================================================ SavOffice Admin

    case 'master.overview':
        // the numbers of the app for SavOffice Admin (Settings), only for the masters (master_emails): counts, never the content
        if (!is_master(require_user())) fail('forbidden', 403);
        send_json(['ok' => true] + admin_numbers(['users' => 'wb_profiles', 'boards' => 'wb_boards', 'media' => 'wb_media']) + ['reports' => mod_open_count()]);

    // ================================================================ accounts

    case 'auth.config':
        send_json(['ok' => true, 'installed' => true, 'savAccount' => sav_enabled(), 'mailReady' => mail_settings() !== null, 'sources' => search_sources(), 'maxUpload' => MAX_UPLOAD_BYTES]);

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
        // Everything the boards keep of the account, as one JSON file (polls, slots and calendars are exported by their apps)
        $u = reader();
        $p = profile($u);
        $boards = array_map(fn($b) => out_board($b), q('SELECT * FROM ' . t('wb_boards') . ' WHERE user_id = ? ORDER BY created_at', [$u['id']])->fetchAll());
        foreach ($boards as &$b) unset($b['thumb']);
        unset($b);
        header('Content-Disposition: attachment; filename="savwhiteboard-data.json"');
        send_json(['app' => 'SavWhiteboard', 'exported' => gmdate('c'), 'account' => ['name' => $u['name'], 'email' => $u['email'], 'created' => iso($u['created_at'])],
            'prefs' => profile_prefs($p), 'boards' => $boards,
            'pictures' => array_map(fn($m) => media_out($m) + ['url' => app_url() . 'api/?r=media&id=' . $m['id']], q('SELECT * FROM ' . t('wb_media') . ' WHERE user_id = ? ORDER BY created_at', [$u['id']])->fetchAll())]);

    case 'auth.delete':
        $u = writer(true);
        $b = body();
        $row = user_row($u['id']);
        if ($row['password_hash'] !== '' && !password_verify((string)($b['password'] ?? ''), $row['password_hash'])) fail('bad_password', 422);
        // the pictures of the account are files: they go too (their rows go with the account)
        $files = q('SELECT id FROM ' . t('wb_media') . ' WHERE user_id = ?', [$u['id']])->fetchAll(PDO::FETCH_COLUMN);
        db()->prepare('DELETE FROM ' . t('users') . ' WHERE id = ?')->execute([$u['id']]);
        delete_media_files($files);
        set_auth_cookie('', time() - 3600);
        send_json(['ok' => true]);

    // ================================================================ boards

    case 'wb.init':
        // Everything the home needs: the settings and the boards (without their items)
        $u = reader();
        $p = profile($u);
        $stars = starred_boards((int)$u['id']);
        $star = fn($b) => $b + ['starred' => isset($stars[$b['id']])];
        $mine = boards_of($u['id']);
        $sus = array_flip(mod_suspended_ids('board', array_column($mine, 'id'))); // suspended by the administrators: a mark in the home
        send_json(['ok' => true, 'prefs' => (object)profile_prefs($p), 'boards' => array_map(fn($b) => $star(out_board_card($b)) + (isset($sus[(int)$b['id']]) ? ['suspended' => true] : []), $mine), 'shared' => array_map($star, boards_shared_with((int)$u['id'])), 'trashDays' => TRASH_DAYS]);

    case 'wb.share.list':
        // ?id=: the people of a board (its owner)
        $u = reader();
        $b = own_board($u, $_GET['id'] ?? '');
        send_json(['ok' => true, 'people' => board_people($b)] + board_access($b));

    case 'wb.share.visibility':
        // {id, visibility: private | link, role: viewer | commenter | editor}: who else opens the board, besides the people
        // added. By link without an account only to look at it; to comment or edit, an account is needed (as in SavDocuments)
        $u = writer();
        $b = body();
        $row = own_board_free($u, $b['id'] ?? '');
        $v = $b['visibility'] ?? '';
        if (!in_array($v, ['private', 'link'], true)) fail('bad_request', 422);
        q('UPDATE ' . t('wb_boards') . ' SET visibility = ?, link_role = ? WHERE id = ?', [$v, wb_share_role($b['role'] ?? ''), $row['id']]);
        $row = own_board($u, $b['id']);
        send_json(['ok' => true, 'people' => board_people($row)] + board_access($row));

    case 'wb.invite.create':
        // {id, role, hours, label}: a single-use link. Whoever opens it first, signed in, gets the board with that role;
        // it lasts 1 hour, 1 day, 7 or 30 days; a name (who it is for) is optional. Used and expired ones stay listed 30 days
        $u = writer();
        $b = body();
        $row = own_board_free($u, $b['id'] ?? '');
        if (too_many_attempts('wb_invite', 60, 60)) fail('rate_limited', 429);
        record_attempt('wb_invite');
        $hours = (int)($b['hours'] ?? 168);
        if (!in_array($hours, [1, 24, 168, 720], true)) $hours = 168;
        if ((int)q('SELECT COUNT(*) FROM ' . t('wb_invites') . ' WHERE board_id = ? AND used_at IS NULL AND expires_at > ?', [$row['id'], now_utc()])->fetchColumn() >= 50) fail('too_many', 422);
        $token = bin2hex(random_bytes(20));
        q('DELETE FROM ' . t('wb_invites') . ' WHERE COALESCE(used_at, expires_at) < ?', [gmdate('Y-m-d H:i:s', time() - 30 * 86400)]);
        q('INSERT INTO ' . t('wb_invites') . ' (board_id, token_hash, role, label, created_at, expires_at) VALUES (?,?,?,?,?,?)',
            [$row['id'], hash('sha256', $token), wb_share_role($b['role'] ?? ''), s($b, 'label', 60) ?: null, now_utc(), gmdate('Y-m-d H:i:s', time() + $hours * 3600)]);
        send_json(['ok' => true, 'url' => app_url() . '#/invite/' . $token, 'people' => board_people($row)] + board_access($row));

    case 'wb.invite.remove':
        // {id, invite}: a single-use link taken back (or forgotten, once used)
        $u = writer();
        $b = body();
        $row = own_board($u, $b['id'] ?? '');
        q('DELETE FROM ' . t('wb_invites') . ' WHERE id = ? AND board_id = ?', [(int)($b['invite'] ?? 0), $row['id']]);
        send_json(['ok' => true, 'people' => board_people($row)] + board_access($row));

    case 'wb.invite.accept':
        // {token}: who opens a single-use link, signed in, gets the board (a stronger role than one they had; never a weaker one)
        $u = writer();
        if (too_many_attempts('wb_invite_use', 30, 15)) fail('rate_limited', 429);
        db()->beginTransaction();
        $i = q('SELECT i.*, b.bid, b.user_id AS owner_id, b.trashed_at FROM ' . t('wb_invites') . ' i JOIN ' . t('wb_boards') . ' b ON b.id = i.board_id WHERE i.token_hash = ? AND i.used_at IS NULL AND i.expires_at > ? FOR UPDATE',
            [hash('sha256', (string)(body()['token'] ?? '')), now_utc()])->fetch();
        if (!$i || $i['trashed_at']) {
            db()->rollBack();
            record_attempt('wb_invite_use');
            fail('token_invalid', 410);
        }
        if (board_suspension((int)$i['board_id'])) { db()->rollBack(); fail('suspended', 403); }
        if ((int)$i['owner_id'] !== (int)$u['id']) {
            $old = q('SELECT role FROM ' . t('wb_shares') . ' WHERE board_id = ? AND user_id = ?', [$i['board_id'], $u['id']])->fetchColumn();
            if ($old === false) q('INSERT INTO ' . t('wb_shares') . ' (board_id, user_id, role, created_at) VALUES (?,?,?,?)', [$i['board_id'], $u['id'], $i['role'], now_utc()]);
            elseif (wb_rank(wb_share_role($i['role'])) > wb_rank(wb_share_role($old, 'editor'))) q('UPDATE ' . t('wb_shares') . ' SET role = ? WHERE board_id = ? AND user_id = ?', [wb_share_role($i['role']), $i['board_id'], $u['id']]);
            q('UPDATE ' . t('wb_invites') . ' SET used_by = ?, used_at = ? WHERE id = ?', [$u['id'], now_utc(), $i['id']]);
        }
        db()->commit();
        send_json(['ok' => true, 'board' => $i['bid']]);

    case 'wb.share':
        // {id, email, role, notify, starts, ends}: the board shared with an account of SavOffice (role: editor | commenter | viewer),
        // or its role changed; notify: an email to them; on a schedule from a time (they wait, the email leaves at the start)
        // and/or until a time. {id, user, remove: true}: no longer shared with them. {id, plan, role | remove}: who waits
        // for the start. Only its owner.
        $u = writer();
        $b = body();
        $row = own_board($u, $b['id'] ?? '');
        if (empty($b['remove']) && board_suspension((int)$row['id'])) fail('suspended', 403); // taking people off stays possible
        if (isset($b['plan'])) {
            if (!empty($b['remove'])) share_plan_remove(t('wb_share_plans'), (string)$row['id'], (int)$b['plan']);
            else share_plan_role(t('wb_share_plans'), (string)$row['id'], (int)$b['plan'], wb_share_role($b['role'] ?? '', 'editor'));
            send_json(['ok' => true, 'people' => board_people($row)]);
        }
        if (!empty($b['remove'])) {
            q('DELETE FROM ' . t('wb_shares') . ' WHERE board_id = ? AND user_id = ?', [$row['id'], (int)($b['user'] ?? 0)]);
            q('DELETE FROM ' . t('wb_here') . ' WHERE board_id = ? AND user_id = ?', [$row['id'], (int)($b['user'] ?? 0)]);
        } else {
            $email = mb_strtolower(trim((string)($b['email'] ?? '')));
            $role = wb_share_role($b['role'] ?? '', 'editor');
            $p = $email !== '' ? q('SELECT id FROM ' . t('users') . " WHERE email = ? AND status = 'active'", [$email])->fetch() : null;
            if (!$p) fail('no_account', 404);
            if ((int)$p['id'] === (int)$u['id']) fail('share_self', 422);
            [$starts, $ends] = share_window($b);
            $have = q('SELECT ends_at FROM ' . t('wb_shares') . ' WHERE board_id = ? AND user_id = ?', [$row['id'], $p['id']])->fetch();
            if (!$have && (int)q('SELECT COUNT(*) FROM ' . t('wb_shares') . ' WHERE board_id = ?', [$row['id']])->fetchColumn() + count(share_plans_of(t('wb_share_plans'), (string)$row['id'])) >= 50) fail('too_many', 422);
            if ($starts !== null) {
                // who already has it keeps it as it is: their end can be changed, a start to come would take it away now
                if ($have) fail('already_shared', 409);
                share_plan_put(t('wb_share_plans'), (string)$row['id'], $email, $role, null, !empty($b['notify']), $starts, $ends, (int)$u['id']);
            } else {
                // a change of permission only (no ends sent) keeps the end the person had
                grant_board($row, $u, $email, $role, array_key_exists('ends', $b) ? $ends : ($have['ends_at'] ?? null), !empty($b['notify']));
            }
        }
        send_json(['ok' => true, 'people' => board_people($row)]);

    case 'wb.share.window':
        // {id, user | plan, starts, ends}: when a share starts (who waits: a start now shares at once, the email too if
        // chosen) and ends (a share already made: only its end, '' = no end)
        $u = writer();
        $b = body();
        $row = own_board($u, $b['id'] ?? '');
        [$starts, $ends] = share_window($b);
        if (isset($b['plan'])) share_plan_window(t('wb_share_plans'), (string)$row['id'], (int)$b['plan'], $starts, $ends, 'grant_board_planned');
        else q('UPDATE ' . t('wb_shares') . ' SET ends_at = ? WHERE board_id = ? AND user_id = ?', [$ends, $row['id'], (int)($b['user'] ?? 0)]);
        send_json(['ok' => true, 'people' => board_people($row)]);

    case 'wb.poll':
        // {id, client}: the news of a board open — its version (the browser reads it again when it changed), who is on it now
        // (the ones who asked in the last 20 seconds) and how many windows are open on it, the person's own other devices
        // included (writing on a tablet and looking at a computer: the computer follows). Asked every few seconds.
        // Without an account (a board open by its link): the news only, nobody is counted on it
        only('POST');
        $u = visitor();
        // signed in without its token (a page opened before signing in, or elsewhere): the news of who has no account
        if ($u && !hash_equals((string)$u['csrf_token'], (string)($_SERVER['HTTP_X_CSRF_TOKEN'] ?? ''))) $u = null;
        $row = board_for($u, body()['id'] ?? '');
        $client = preg_match('/^[A-Za-z0-9]{8,16}$/', (string)(body()['client'] ?? '')) ? (string)body()['client'] : 'x';
        if ($u && !$row['review']) q('INSERT INTO ' . t('wb_here') . ' (board_id, user_id, client, seen_at) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE seen_at = VALUES(seen_at)', [$row['id'], $u['id'], $client, now_utc()]);
        $since = gmdate('Y-m-d H:i:s', time() - 20);
        if (random_int(1, 50) === 1) q('DELETE FROM ' . t('wb_here') . ' WHERE seen_at < ?', [gmdate('Y-m-d H:i:s', time() - 3600)]);
        $rows = q('SELECT u.id, u.name, MAX(p.seen_at) AS seen, COUNT(*) AS n FROM ' . t('wb_here') . ' p JOIN ' . t('users') . ' u ON u.id = p.user_id WHERE p.board_id = ? AND p.seen_at > ? GROUP BY u.id, u.name ORDER BY seen DESC', [$row['id'], $since])->fetchAll();
        send_json(['ok' => true, 'version' => (int)$row['version'], 'role' => $row['role'], 'suspended' => $row['suspended'] !== null, 'windows' => array_sum(array_map(fn($p) => (int)$p['n'], $rows)),
            'comments' => $u ? wb_comments_stamp($row) : '', // the comments are read again when it changes
            'here' => array_map(fn($p) => ['id' => (int)$p['id'], 'name' => $p['name']], $rows)]);

    // ================================================================ comments (as in SavPresentations)
    // everybody signed in who can open the board reads them; Comment and Write (and the owner) add them and answer; their
    // writer edits them; the writer of a thread and Write resolve it; the writer and the owner delete them. A thread is
    // pinned to a point of the board (wb_comment_anchor) or is on the whole board

    case 'comment.list':
        $u = reader();
        $row = board_for($u, $_GET['id'] ?? '');
        send_json(['ok' => true, 'comments' => wb_comments($row), 'stamp' => wb_comments_stamp($row)]);

    case 'comment.add':
        // {id, body, a: the point | parent: the thread answered}
        $u = writer();
        $b = body();
        $row = board_for($u, $b['id'] ?? '', 'commenter');
        if (too_many_attempts('comment', 60, 10)) fail('rate_limited', 429);
        $text = wb_comment_text($b);
        if ($text === '') fail('text_required', 422);
        $parent = null;
        $starter = 0;
        $anchor = '';
        if (!empty($b['parent'])) {
            $th = q('SELECT id, user_id, anchor FROM ' . t('wb_comments') . ' WHERE id = ? AND board_id = ? AND parent_id IS NULL', [(int)$b['parent'], $row['id']])->fetch();
            if (!$th) fail('comment_not_found', 404);
            [$parent, $starter, $anchor] = [(int)$th['id'], (int)$th['user_id'], (string)$th['anchor']];
        } else $anchor = wb_comment_anchor($b['a'] ?? '');
        if ((int)q('SELECT COUNT(*) FROM ' . t('wb_comments') . ' WHERE board_id = ?', [$row['id']])->fetchColumn() >= 2000) fail('too_many_comments', 422);
        record_attempt('comment');
        q('INSERT INTO ' . t('wb_comments') . ' (board_id, parent_id, user_id, anchor, body, created_at) VALUES (?,?,?,?,?,?)', [$row['id'], $parent, $u['id'], $anchor, $text, now_utc()]);
        $cid = (int)db()->lastInsertId();
        wb_comment_mail($row, $u, $text, $starter, $anchor);
        send_json(['ok' => true, 'id' => $cid, 'comments' => wb_comments($row), 'stamp' => wb_comments_stamp($row)]);

    case 'comment.edit':
    case 'comment.delete':
    case 'comment.resolve':
        // {id, cid, body (edit) | on (resolve)}
        $u = writer();
        $b = body();
        $row = board_for($u, $b['id'] ?? '', 'commenter');
        $c = q('SELECT * FROM ' . t('wb_comments') . ' WHERE id = ? AND board_id = ?', [(int)($b['cid'] ?? 0), $row['id']])->fetch();
        if (!$c) fail('comment_not_found', 404);
        $own = (int)$c['user_id'] === (int)$u['id'];
        if ($r === 'comment.edit') {
            if (!$own) fail('forbidden', 403);
            $text = wb_comment_text($b);
            if ($text === '') fail('text_required', 422);
            q('UPDATE ' . t('wb_comments') . ' SET body = ?, edited_at = ? WHERE id = ?', [$text, now_utc(), $c['id']]);
        } elseif ($r === 'comment.delete') {
            if (!$own && $row['role'] !== 'owner') fail('forbidden', 403);
            q('DELETE FROM ' . t('wb_comments') . ' WHERE id = ?', [$c['id']]);
        } else {
            if ($c['parent_id'] !== null) fail('bad_request', 422);
            if (!$own && wb_rank($row['role']) < wb_rank('editor')) fail('forbidden', 403);
            q('UPDATE ' . t('wb_comments') . ' SET resolved_at = ? WHERE id = ?', [empty($b['on']) ? null : now_utc(), $c['id']]);
        }
        send_json(['ok' => true, 'comments' => wb_comments($row), 'stamp' => wb_comments_stamp($row)]);

    case 'wb.prefs':
        // Settings of the boards (tools, colours, sizes, theme, home view…): read only by the app
        $u = writer();
        profile($u);
        $p = json_out((object)(is_array(body()['prefs'] ?? null) ? body()['prefs'] : []));
        if (strlen($p) > 6000) fail('bad_request', 413);
        q('UPDATE ' . t('wb_profiles') . ' SET prefs = ? WHERE user_id = ?', [$p, $u['id']]);
        send_json(['ok' => true]);

    case 'wb.get':
        // the owner opens it even in the bin; the people it is shared with, while it is not there; anybody, signed in or
        // not, a board open to whoever has its link; a master, a board with a report waiting (written in the log)
        only('GET');
        $u = visitor();
        if ($u) savspace_touch($u, SPACE_APP, fn() => space_bytes($u), fn() => office_catalog($u));
        $mine = $u ? q('SELECT id FROM ' . t('wb_boards') . ' WHERE bid = ? AND user_id = ?', [valid_code($_GET['id'] ?? ''), $u['id']])->fetchColumn() : false;
        if ($mine) { $b = own_board($u, $_GET['id'] ?? '', true); $b += ['role' => 'owner', 'suspended' => board_suspension((int)$b['id'])]; }
        else $b = board_for($u, $_GET['id'] ?? '');
        if (!empty($b['review']) && empty($_GET['quiet'])) {
            admin_log('savwhiteboard', $u, 'view', 'board #' . $b['id'], (string)$b['title']);
            q('UPDATE ' . mod_t('reports') . " SET seen_at = ? WHERE content_kind = 'board' AND content_id = ? AND status = 'open'", [now_utc(), $b['id']]);
        }
        if (empty($_GET['quiet']) && $b['role'] === 'owner') q('UPDATE ' . t('wb_boards') . ' SET opened_at = ? WHERE id = ?', [now_utc(), $b['id']]);
        send_json(['ok' => true, 'board' => board_page($b, $u)]);

    case 'wb.create':
        // A new board: empty, from a ready-made start, or opened from a .savwhi file (the items come cleaned)
        $u = writer();
        $b = body();
        $lang = ui_lang($b);
        $board = create_board($u, clean_title($b['title'] ?? '', $lang), is_array($b['settings'] ?? null) ? $b['settings'] : [], clean_items($b['items'] ?? []), (string)clean_thumb($b['thumb'] ?? ''));
        send_json(['ok' => true, 'board' => out_board($board)]);

    case 'wb.save':
        // The changes of the editor: put (items new or changed), del (ids), order (ids), title, settings, thumb.
        // base: the version the browser had; when another tab saved in between, stale tells it to read the board again.
        $u = writer();
        $b = body();
        db()->beginTransaction();
        $row = board_for($u, $b['id'] ?? '', 'editor', true); // the owner, or someone it may edit (shared, or by its link)
        $stale = (int)($b['base'] ?? 0) !== (int)$row['version'];
        $sets = [];
        $args = [];
        // the version of each item the browser changed (v: 0 for one it made): a change over an older one is refused
        $okId = fn($x) => is_string($x) && preg_match('/^[A-Za-z0-9_-]{1,24}$/', $x);
        $base = [];
        foreach (is_array($b['put'] ?? null) ? $b['put'] : [] as $p) if (is_array($p) && $okId($p['id'] ?? null) && is_int($p['v'] ?? null)) $base[$p['id']] = $p['v'];
        $delBase = [];
        foreach (is_array($b['delv'] ?? null) ? $b['delv'] : [] as $k => $v) if ($okId((string)$k) && is_int($v)) $delBase[(string)$k] = $v;
        $put = clean_items($b['put'] ?? []);
        $del = array_values(array_filter(is_array($b['del'] ?? null) ? $b['del'] : [], $okId));
        $order = is_array($b['order'] ?? null) ? array_slice($b['order'], 0, WB_MAX_ITEMS) : null;
        $refused = [];
        $vs = [];
        if ($put || $del || $order) {
            $old = json_decode((string)$row['items'], true) ?: [];
            [$items, $refused, $vs] = apply_item_changes($old, $put, $del, $order, $base, $delBase);
            if (count($items) > WB_MAX_ITEMS) fail('board_big', 413);
            if ($items !== $old) {
                $json = json_out($items);
                if (strlen($json) > MAX_BOARD_BYTES) fail('board_big', 413);
                array_push($sets, 'items = ?', 'n_items = ?', 'bytes = ?');
                array_push($args, $json, count($items), strlen($json));
            }
        }
        $more = ['refused' => $refused, 'vs' => (object)$vs];
        if (array_key_exists('title', $b)) { $sets[] = 'title = ?'; $args[] = clean_title($b['title'], ui_lang($b)); }
        if (is_array($b['settings'] ?? null)) { $sets[] = 'settings = ?'; $args[] = json_out(clean_settings($b['settings'])); }
        $thumb = clean_thumb($b['thumb'] ?? null);
        if ($thumb !== null) { $sets[] = 'thumb = ?'; $args[] = $thumb; }
        if (!$sets) { db()->commit(); send_json(['ok' => true, 'version' => (int)$row['version'], 'stale' => $stale] + $more); }
        // the view alone (where the board was looked at) is not a change: the board keeps its place in the home
        $onlyView = count($sets) === 1 && $sets[0] === 'settings = ?' && array_diff_key(clean_settings($b['settings']), ['view' => 1]) == array_diff_key(clean_settings(json_decode((string)$row['settings'], true)), ['view' => 1]);
        if (!$onlyView) { $sets[] = 'updated_at = ?'; $args[] = now_utc(); }
        $sets[] = 'version = version + 1';
        $args[] = $row['id'];
        q('UPDATE ' . t('wb_boards') . ' SET ' . implode(', ', $sets) . ' WHERE id = ?', $args);
        db()->commit();
        send_json(['ok' => true, 'version' => (int)$row['version'] + 1, 'stale' => $stale, 'updated' => $onlyView ? iso($row['updated_at']) : gmdate('Y-m-d\TH:i:s\Z')] + $more);

    case 'wb.duplicate':
        $u = writer();
        $b = body();
        $src = board_for($u, $b['id'] ?? ''); // a copy, of one's own or of a board shared with them
        if ($src['suspended'] || $src['review']) fail('suspended', 403); // what the administrators suspended is not copied out
        $title = s($b, 'title', 160) ?: mb_substr((ui_lang($b) === 'it' ? 'Copia di ' : 'Copy of ') . $src['title'], 0, 160);
        $board = create_board($u, $title, json_decode((string)$src['settings'], true) ?: [], json_decode((string)$src['items'], true) ?: [], (string)$src['thumb']);
        send_json(['ok' => true, 'board' => out_board_card($board)]);

    case 'wb.star':
        // {id, on}: the star of a board for this account (as in SavDocuments), its own or one shared with it. Not a change of
        // the board: it keeps its place in the home and its version
        $u = writer();
        $b = body();
        $row = board_for($u, $b['id'] ?? '');
        if (!empty($b['on'])) q('INSERT IGNORE INTO ' . t('wb_stars') . ' (user_id, board_id, created_at) VALUES (?,?,?)', [$u['id'], $row['id'], now_utc()]);
        else q('DELETE FROM ' . t('wb_stars') . ' WHERE user_id = ? AND board_id = ?', [$u['id'], $row['id']]);
        send_json(['ok' => true]);

    case 'wb.trash':
    case 'wb.restore':
    case 'wb.delete':
        // Several boards at once (ids). Deleting for good: only from the trash.
        $u = writer();
        $ids = array_values(array_filter(array_map('valid_code', is_array(body()['ids'] ?? null) ? array_slice(body()['ids'], 0, 500) : [])));
        if (!$ids) fail('bad_request', 422);
        $in = implode(',', array_fill(0, count($ids), '?'));
        if ($r === 'wb.trash') q('UPDATE ' . t('wb_boards') . " SET trashed_at = ? WHERE user_id = ? AND trashed_at IS NULL AND bid IN ($in)", array_merge([now_utc(), $u['id']], $ids));
        elseif ($r === 'wb.restore') q('UPDATE ' . t('wb_boards') . " SET trashed_at = NULL WHERE user_id = ? AND bid IN ($in)", array_merge([$u['id']], $ids));
        else q('DELETE FROM ' . t('wb_boards') . " WHERE user_id = ? AND trashed_at IS NOT NULL AND bid IN ($in)", array_merge([$u['id']], $ids));
        send_json(['ok' => true]);

    case 'wb.empty_trash':
        $u = writer();
        q('DELETE FROM ' . t('wb_boards') . ' WHERE user_id = ? AND trashed_at IS NOT NULL', [$u['id']]);
        send_json(['ok' => true]);

    // ================================================================ pictures and search (as in SavPresentations)

    case 'media.upload':
        $u = writer();
        if (too_many_attempts('upload', 200, 60)) fail('rate_limited', 429);
        record_attempt('upload');
        if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0) > MAX_UPLOAD_BYTES) fail('image_big', 413);
        $bytes = (string)file_get_contents('php://input', false, null, 0, MAX_UPLOAD_BYTES + 1);
        if (strlen($bytes) > MAX_UPLOAD_BYTES) fail('image_big', 413);
        if ($bytes === '') fail('image_type', 422);
        send_json(['ok' => true, 'media' => store_picture((int)$u['id'], $bytes, s($_GET, 'name', 120))]);

    case 'media.list':
        $u = reader();
        $rows = q('SELECT * FROM ' . t('wb_media') . ' WHERE user_id = ? ORDER BY created_at DESC LIMIT 300', [$u['id']])->fetchAll();
        send_json(['ok' => true, 'media' => array_map('media_out', $rows), ] + space_out($u, media_used((int)$u['id']), (int)config_value('quota')));

    case 'media.delete':
        // boards that use it show an empty frame where it was
        $u = writer();
        $id = (string)(body()['id'] ?? '');
        $st = db()->prepare('DELETE FROM ' . t('wb_media') . ' WHERE id = ? AND user_id = ?');
        $st->execute([$id, $u['id']]);
        if ($st->rowCount()) delete_media_files([$id]);
        send_json(['ok' => true]);

    case 'search':
        reader();
        if (too_many_attempts('search', 300, 10)) fail('rate_limited', 429);
        record_attempt('search');
        $q = s($_GET, 'q', 100);
        if (mb_strlen($q) < 2) fail('text_required', 422);
        $res = search_media('image', (string)($_GET['source'] ?? ''), $q, max(1, min(20, (int)($_GET['page'] ?? 1))), !empty($_GET['free']));
        if (!$res) fail('search_failed', 502);
        send_json(['ok' => true] + search_public($res));

    case 'search.thumb':
        // the previews go through the server too
        only('GET');
        if (!current_user()) fail('unauthenticated', 401);
        $i = search_item((string)($_GET['k'] ?? ''), (int)($_GET['n'] ?? -1));
        $bytes = $i ? http_get($i['thumb'], 3000000) : null;
        $size = $bytes ? @getimagesizefromstring($bytes) : null;
        if (!$size || !in_array($size['mime'], ['image/jpeg', 'image/png', 'image/webp', 'image/gif'], true)) {
            http_response_code(404);
            exit;
        }
        header('Content-Type: ' . $size['mime']);
        header('X-Content-Type-Options: nosniff');
        header('Cache-Control: private, max-age=43200');
        header("Content-Security-Policy: default-src 'none'");
        echo $bytes;
        exit;

    case 'media.import':
        $u = writer();
        if (too_many_attempts('upload', 200, 60)) fail('rate_limited', 429);
        record_attempt('upload');
        $b = body();
        $i = search_item((string)($b['k'] ?? ''), (int)($b['n'] ?? -1));
        if (!$i) fail('search_expired', 410);
        $bytes = http_get($i['url'], 25000000, [], 25) ?? http_get($i['thumb'], 5000000);
        if (!$bytes) fail('import_failed', 502);
        $credit = trim(($i['title'] ? '“' . mb_substr($i['title'], 0, 80) . '” ' : '') . ($i['author'] ? '© ' . $i['author'] . ' · ' : '') . $i['license']);
        send_json(['ok' => true, 'media' => store_picture((int)$u['id'], $bytes, mb_substr($i['title'], 0, 120), $credit), 'credit' => $credit, 'page' => $i['page'], 'needsCredit' => !empty($i['needsCredit'])]);

    default:
        fail('not_found', 404);
}
