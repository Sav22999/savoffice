<?php
/**
 * SavDiagrams — JSON API.  api/index.php?r=<action>
 *
 * Accounts:     the ones of SavSchedules (same users, same session): auth.config, auth.me, auth.register, auth.login
 *               (and the routes of ../identity/identity.php), auth.resend, auth.verify, auth.logout, auth.password, auth.forgot,
 *               auth.reset, auth.profile, auth.export, auth.delete
 * Diagrams:     dg.init, dg.prefs, dg.get, dg.create, dg.sync, dg.rename, dg.save (the pages opened before dg.sync), dg.duplicate,
 *               dg.star, dg.leave, dg.trash, dg.restore, dg.delete, dg.empty_trash
 * Sharing:      share.get, share.visibility, share.add, share.role, share.until, share.window, share.remove, invite.create,
 *               invite.remove, invite.accept, as in SavDocuments (roles: viewer, commenter, editor, owner; a person can get access from a
 *               time and/or until a time; anyone with the link, without an account too, can look)
 * Working together: dg.sync, the operations of each browser on the items, with the version of each (lib/diagrams.php)
 * Comments:     comment.list, comment.add, comment.edit, comment.delete, comment.resolve (as in SavPresentations): threads on
 *               a shape or a connector, or on the whole diagram; dg.sync says when they changed (comments: their stamp)
 * Abuse:        report.add, master.reports, master.report, master.suspend: the shared moderation of SavOffice (mod_route()
 *               of ../../identity/moderation.php); a suspended diagram opens only for its owner (who reads why) and the masters
 *
 * SavDocuments and SavPresentations read dg.init and dg.get from their own pages ("Insert a diagram"): same site, and the
 * cookie of the session goes with every request to /savdiagrams/.
 *
 * Every POST of a signed-in user needs the X-CSRF-Token header (given at sign-in).
 *
 * SavOffice Admin: master.overview, the numbers of the app (accounts, and how many of its things: never their content),
 * for the masters (master_emails) only; Settings of /admin/ asks it.
 */

declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/include/maintenance-gate.php'; // SavOffice in maintenance: its page, before anything else

require __DIR__ . '/../lib/bootstrap.php';
require __DIR__ . '/../lib/diagrams.php';

header('X-Robots-Tag: noindex');
set_exception_handler(function (Throwable $e) {
    if ($e->getMessage() === 'not_installed') fail('not_installed', 503);
    if (db_in_transaction()) db()->rollBack();
    error_log('SavDiagrams API: ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
    send_json(['ok' => false, 'error' => 'server', 'detail' => config_value('debug', false) ? $e->getMessage() : null], 500);
});

$r = (string)($_GET['r'] ?? '');

if ($r === 'auth.config' && !credentials()) send_json(['ok' => true, 'installed' => false]);
if (!credentials()) fail('not_installed', 503);

if ($_SERVER['REQUEST_METHOD'] === 'POST' && stripos((string)($_SERVER['CONTENT_TYPE'] ?? ''), 'application/json') !== 0) fail('bad_request', 415);
remember_app_url();
require_once dirname(__DIR__, 2) . '/identity/moderation.php';
mod_setup('savdiagrams', 'dg_'); // its tables: sch_dg_reports, sch_dg_suspended (the routes are further down, mod_route())
// access on a schedule: the people whose start has come get in, those whose end has come go (../../identity/share-plans.php)
share_tick();

function only(string $method): void
{
    if ($_SERVER['REQUEST_METHOD'] !== $method) fail('bad_request', 405);
}


// ---------- One space for the whole of SavOffice: the space of SavDrive (../savdrive/lib/space.php)

require_once dirname(__DIR__, 2) . '/savdrive/lib/space.php';
const SPACE_APP = 'savdiagrams';

/** What a person keeps in SavDiagrams: the diagrams. It counts in their space of SavOffice. */
function space_bytes(array $u): int
{
    $st = db()->prepare('SELECT COALESCE(SUM(bytes),0) FROM ' . t('dg_diagrams') . ' WHERE user_id = ?');
    $st->execute([$u['id']]);
    return (int)$st->fetchColumn();
}

/**
 * What this app keeps for the person, listed in SavDrive (a folder of the app in My drive): its folders and its
 * items with the address that opens them here ({@see savspace_catalog_save} in ../savdrive/lib/space.php).
 */
function office_catalog(array $u): array
{
    $all = function (string $sql, array $args = []) use ($u): array { $st = db()->prepare($sql); $st->execute($args ?: [$u['id']]); return $st->fetchAll(); };
    return ['folders' => [], 'items' => array_map(fn($b) => [$b['did'], $b['title'], null, (int)$b['bytes'], $b['updated_at'], '#/d/' . $b['did']],
        $all('SELECT did, title, bytes, updated_at FROM ' . t('dg_diagrams') . ' WHERE user_id = ? AND trashed_at IS NULL ORDER BY updated_at DESC LIMIT 3000'))];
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

/** The permission a person is given (viewer, commenter or editor); anything else is a bad request. */
function dg_share_role($v): string
{
    if (!in_array($v, ['viewer', 'commenter', 'editor'], true)) fail('bad_request', 422);
    return $v;
}

/** The window of sharing of the owner: general access, people (and who waits for a start), single-use links. */
function dg_out_share(array $b): array
{
    $st = db()->prepare('SELECT s.id, s.email, s.role, s.write_until, s.ends_at, s.user_id, u.name FROM ' . t('dg_shares') . ' s LEFT JOIN ' . t('users') . ' u ON u.id = s.user_id WHERE s.diagram_id = ? ORDER BY s.id');
    $st->execute([$b['id']]);
    // until: the end of the writing (only for who can change it); ended: it is past, they now only look; ends: the end of the access
    $people = array_map(fn($p) => ['id' => (int)$p['id'], 'email' => $p['email'], 'name' => $p['name'], 'role' => $p['role'], 'pending' => $p['user_id'] === null,
        'until' => $p['role'] === 'editor' ? iso($p['write_until']) : null, 'ended' => dg_write_role((string)$p['role'], $p['write_until']) !== $p['role'], 'ends' => iso($p['ends_at'])], $st->fetchAll());
    foreach (share_plans_of(t('dg_share_plans'), (string)$b['id']) as $p) {
        $st = db()->prepare('SELECT name FROM ' . t('users') . ' WHERE email = ? AND email_verified_at IS NOT NULL');
        $st->execute([$p['email']]);
        $people[] = ['id' => $p['id'], 'plan' => true, 'scheduled' => !$p['ended'], 'expired' => $p['ended'] !== null, 'email' => $p['email'], 'name' => $st->fetchColumn() ?: null, 'role' => $p['role'], 'pending' => false,
            'until' => $p['role'] === 'editor' && !empty($p['extra']['until']) ? iso($p['extra']['until']) : null, 'ended' => false, 'starts' => $p['starts'], 'ends' => $p['ends'], 'notify' => $p['notify']];
    }
    $o = user_row((int)$b['user_id']);
    $st = db()->prepare('SELECT i.id, i.role, i.label, i.expires_at, i.used_at, u.name FROM ' . t('dg_invites') . ' i LEFT JOIN ' . t('users') . ' u ON u.id = i.used_by WHERE i.diagram_id = ? ORDER BY i.id DESC LIMIT 50');
    $st->execute([$b['id']]);
    $links = array_map(fn($l) => ['id' => (int)$l['id'], 'role' => $l['role'], 'label' => $l['label'] ?? '', 'expires' => iso($l['expires_at']), 'used' => $l['used_at'] ? iso($l['used_at']) : null, 'by' => $l['name']], $st->fetchAll());
    return ['ok' => true, 'visibility' => $b['visibility'], 'linkRole' => $b['link_role'], 'owner' => ['name' => $o['name'], 'email' => $o['email']], 'people' => $people, 'links' => $links];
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
    'name' => 'SavDiagrams', 'cookie' => 'savdiagrams', 'lang' => fn() => identity_lang(),
    'fail' => function (string $code, int $http): void {
        fail($code, $http);
    },
    'accepted' => fn(array $b) => !empty($b['acceptTerms']),
    'create' => fn(array $who, array $b) => new_user($who['name'] ?: explode('@', $who['email'])[0], $who['email'], '', null, ui_lang($b)),
    'after' => function (int $uid, array $b): void {
        dg_claim_shares(user_row($uid));
    },
    'writer' => fn() => writer(),
]);
identity_route($r);

// Reports of a diagram by whoever can open it and is not its owner (shared, or its link), and their review by the
// masters: the same routes in every app (../../identity/moderation.php). Suspended: only its owner opens it, and reads why.
mod_route($r, [
    'kinds' => ['diagram'],
    'find' => function (array $b, ?array $u): ?array {
        $d = diagram_by_did($b['id'] ?? '');
        $role = $d ? dg_role($d, $u) : null;
        return $d && $role !== null && $role !== 'owner' ? ['kind' => 'diagram', 'id' => (int)$d['id'], 'token' => null, 'owner_id' => (int)$d['user_id']] : null;
    },
    'describe' => function (array $x): ?array {
        $d = q('SELECT title, did FROM ' . t('dg_diagrams') . ' WHERE id = ?', [(int)$x['content_id']])->fetch();
        return $d ? ['title' => $d['title'], 'look' => '/savdiagrams/#/d/' . $d['did'] . '/review'] : null;
    },
    'owner' => fn(string $k, int $id) => ($o = q('SELECT user_id FROM ' . t('dg_diagrams') . ' WHERE id = ?', [$id])->fetchColumn()) !== false ? (int)$o : null,
]);

switch ($r) {

    // ================================================================ SavOffice Admin

    case 'master.overview':
        // the numbers of the app for SavOffice Admin (Settings), only for the masters (master_emails): counts, never the content
        if (!is_master(require_user())) fail('forbidden', 403);
        send_json(['ok' => true] + admin_numbers(['users' => 'dg_profiles', 'diagrams' => 'dg_diagrams']) + ['reports' => mod_open_count()]);

    // ================================================================ accounts

    case 'auth.config':
        send_json(['ok' => true, 'installed' => true, 'savAccount' => sav_enabled(), 'mailReady' => mail_settings() !== null]);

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
        // Everything the diagrams keep of the account, as one JSON file (polls, slots and calendars are exported by their apps)
        $u = reader();
        $p = profile($u);
        $diagrams = array_map(fn($b) => out_diagram($b), q('SELECT * FROM ' . t('dg_diagrams') . ' WHERE user_id = ? ORDER BY created_at', [$u['id']])->fetchAll());
        foreach ($diagrams as &$b) unset($b['thumb']);
        unset($b);
        header('Content-Disposition: attachment; filename="savdiagrams-data.json"');
        send_json(['app' => 'SavDiagrams', 'exported' => gmdate('c'), 'account' => ['name' => $u['name'], 'email' => $u['email'], 'created' => iso($u['created_at'])],
            'prefs' => profile_prefs($p), 'diagrams' => $diagrams]);

    case 'auth.delete':
        $u = writer(true);
        $b = body();
        $row = user_row($u['id']);
        if ($row['password_hash'] !== '' && !password_verify((string)($b['password'] ?? ''), $row['password_hash'])) fail('bad_password', 422);
        db()->prepare('DELETE FROM ' . t('users') . ' WHERE id = ?')->execute([$u['id']]);
        set_auth_cookie('', time() - 3600);
        send_json(['ok' => true]);

    // ================================================================ diagrams

    case 'dg.init':
        // Everything the home needs: the settings, the own diagrams (without their items) and the ones of other people
        // this account can open (shared with it, or opened from their link)
        $u = reader();
        $p = profile($u);
        dg_claim_shares($u);
        $stars = starred_diagrams((int)$u['id']);
        $own = diagrams_of($u['id']);
        $sus = array_flip(mod_suspended_ids('diagram', array_column($own, 'id')));
        $list = array_map(fn($b) => out_diagram_card($b) + ['starred' => isset($stars[(int)$b['id']]), 'mine' => true, 'role' => 'owner', 'people' => (int)$b['people'], 'suspended' => isset($sus[(int)$b['id']])], $own);
        foreach (shared_diagrams_of($u) as $b) $list[] = out_diagram_card($b) + ['starred' => isset($stars[(int)$b['id']]), 'mine' => false, 'role' => dg_role($b, $u), 'owner' => $b['owner_name']];
        send_json(['ok' => true, 'prefs' => (object)profile_prefs($p), 'diagrams' => $list, 'trashDays' => TRASH_DAYS]);

    case 'dg.prefs':
        // Settings of the diagrams (last shape, styles, theme, home view…): read only by the app
        $u = writer();
        profile($u);
        $p = json_out((object)(is_array(body()['prefs'] ?? null) ? body()['prefs'] : []));
        if (strlen($p) > 6000) fail('bad_request', 413);
        q('UPDATE ' . t('dg_profiles') . ' SET prefs = ? WHERE user_id = ?', [$p, $u['id']]);
        send_json(['ok' => true]);

    case 'dg.get':
        // A diagram, for whoever can open it: its owner, the people it is shared with, anyone with its link (without an
        // account too, only to look). role: owner | editor | viewer. A master looks at one with an open report (or
        // suspended): ?review=1, written in the log of the administrators
        only('GET');
        $u = current_user();
        if ($u && $u['status'] !== 'active') $u = null;
        $b = diagram_by_did($_GET['id'] ?? '');
        if ($b && $u && is_master($u) && isset($_GET['review']) && (dg_has_report((int)$b['id']) || dg_suspension($b))) {
            admin_log('savdiagrams', $u, 'view', $b['did']);
            send_json(['ok' => true, 'diagram' => out_diagram($b) + ['role' => 'viewer', 'mine' => false, 'review' => true, 'owner' => dg_names_of([$b['user_id']])[(int)$b['user_id']] ?? '', 'suspended' => dg_suspension($b)]]);
        }
        [$b, $role] = require_diagram($u, $_GET['id'] ?? '', 'viewer', false, true);
        $mine = $role === 'owner';
        if ($u) savspace_touch($u, SPACE_APP, fn() => space_bytes($u), fn() => office_catalog($u));
        $view = null;
        if ($u && !$mine) {
            if (empty($_GET['quiet'])) q('INSERT INTO ' . t('dg_visits') . ' (user_id, diagram_id, opened_at) VALUES (?,?,?) ON DUPLICATE KEY UPDATE opened_at = VALUES(opened_at)', [$u['id'], $b['id'], now_utc()]);
            $view = json_decode((string)q('SELECT view FROM ' . t('dg_visits') . ' WHERE user_id = ? AND diagram_id = ?', [$u['id'], $b['id']])->fetchColumn(), true);
        } elseif ($mine && empty($_GET['quiet'])) q('UPDATE ' . t('dg_diagrams') . ' SET opened_at = ? WHERE id = ?', [now_utc(), $b['id']]);
        $out = out_diagram($b);
        // where each person was looking is their own: the one of the owner stays in the settings of the diagram
        if (!$mine) { unset($out['settings']['view']); if (is_array($view)) $out['settings']['view'] = clean_settings(['view' => $view])['view']; }
        $starred = $u ? (bool)q('SELECT 1 FROM ' . t('dg_stars') . ' WHERE user_id = ? AND diagram_id = ?', [$u['id'], $b['id']])->fetchColumn() : false;
        $people = $mine ? (int)q('SELECT COUNT(*) FROM ' . t('dg_shares') . ' WHERE diagram_id = ?', [$b['id']])->fetchColumn() : 0;
        send_json(['ok' => true, 'diagram' => $out + ['role' => $role, 'mine' => $mine, 'owner' => $mine ? (string)$u['name'] : (dg_names_of([$b['user_id']])[(int)$b['user_id']] ?? ''), 'starred' => $starred, 'people' => $people,
            'suspended' => $mine ? dg_suspension($b) : null, 'signedIn' => (bool)$u]]);

    case 'dg.create':
        // A new diagram: empty, from a template, or opened from a .savdia or .drawio file (the items come cleaned)
        $u = writer();
        $b = body();
        $lang = ui_lang($b);
        $diagram = create_diagram($u, clean_title($b['title'] ?? '', $lang), is_array($b['settings'] ?? null) ? $b['settings'] : [], clean_items($b['items'] ?? []), (string)clean_thumb($b['thumb'] ?? ''));
        send_json(['ok' => true, 'diagram' => out_diagram($diagram) + ['role' => 'owner', 'mine' => true]]);

    case 'dg.sync':
        // Working together (as doc.sync of SavDocuments): sends the own operations (if any, see dg_apply_ops in
        // lib/diagrams.php) and receives what happened since `rev`, in order: log [{mine, ops}] (mine: sent by this browser,
        // already on its screen). Polled every few seconds; also the small picture of the home (thumb), where the person
        // was looking (view) and what they selected (sel, shown to the others).
        only('POST');
        $u = current_user();
        // signed in, the account counts only with its CSRF token; without it the request is the one of anybody (who can
        // only look, at a diagram with a link)
        if ($u && ($u['status'] !== 'active' || !hash_equals((string)$u['csrf_token'], (string)($_SERVER['HTTP_X_CSRF_TOKEN'] ?? '')))) $u = null;
        $b = body();
        $ops = is_array($b['ops'] ?? null) ? $b['ops'] : [];
        $client = is_string($b['client'] ?? null) && preg_match('/^[a-z0-9]{12}$/', $b['client']) ? $b['client'] : '';
        $since = (int)($b['rev'] ?? 0);
        $refused = [];
        if ($ops) {
            if (!$u) fail('unauthenticated', 401);
            if ($client === '') fail('bad_request', 422);
            db()->beginTransaction();
            [$row] = require_diagram($u, $b['id'] ?? '', 'editor', true);
            $items = json_decode((string)$row['items'], true) ?: [];
            $vers = dg_vers($row);
            $title = (string)$row['title'];
            $settings = clean_settings(json_decode((string)$row['settings'], true));
            [$done, $refused] = dg_apply_ops($items, $vers, $title, $settings, $ops, ui_lang($b));
            if ($done) {
                // a diagram that grows counts in the space of its owner, also when someone else is drawing
                $more = strlen(json_out($items)) - (int)$row['bytes'];
                if ($more > 0 && !space_allows_id((int)$row['user_id'], $more)) fail('quota', 413);
                dg_save_ops($row, $items, $vers, $title, $settings, $done, $client, (int)$u['id']);
            }
            db()->commit();
        }
        [$row, $role] = require_diagram($u, $b['id'] ?? '', 'viewer');
        if ($u && dg_rank($role) >= dg_rank('editor') && !dg_suspension($row) && ($thumb = clean_thumb($b['thumb'] ?? null)) !== null) q('UPDATE ' . t('dg_diagrams') . ' SET thumb = ? WHERE id = ?', [$thumb, $row['id']]);
        if ($u && is_array($b['view'] ?? null)) {
            $view = clean_settings(['view' => $b['view']])['view'];
            if ($role === 'owner') {
                $s = clean_settings(json_decode((string)$row['settings'], true));
                $s['view'] = $view;
                q('UPDATE ' . t('dg_diagrams') . ' SET settings = ? WHERE id = ?', [json_out($s), $row['id']]);
            } else q('INSERT INTO ' . t('dg_visits') . ' (user_id, diagram_id, view) VALUES (?,?,?) ON DUPLICATE KEY UPDATE view = VALUES(view)', [$u['id'], $row['id'], json_out($view)]);
        }
        $news = q('SELECT rev, client, ops FROM ' . t('dg_ops') . ' WHERE diagram_id = ? AND rev > ? ORDER BY rev', [$row['id'], $since])->fetchAll();
        // (someone may have saved between the two reads: then the revision is the last one read, and the count of the
        // items, which the browser compares with its own, is left out)
        $last = $news ? (int)$news[count($news) - 1]['rev'] : 0;
        $rev = max((int)$row['version'], $last);
        $people = dg_presence($row, $u, $client, is_array($b['sel'] ?? null) ? $b['sel'] : []);
        // a gap (saved by an older page, old operations already deleted): the browser reads the diagram again
        // the comments (only for an account): when their stamp changes, the browser reads them again (comment.list)
        $cm = $u ? dg_comments_stamp($row) : null;
        if ($since < $rev && count($news) < $rev - $since) send_json(['ok' => true, 'reload' => true, 'rev' => $rev, 'refused' => $refused, 'role' => $role, 'people' => $people, 'comments' => $cm]);
        $log = array_map(fn($n) => ['mine' => $client !== '' && $n['client'] === $client, 'ops' => json_decode($n['ops'], true) ?: []], $news);
        send_json(['ok' => true, 'rev' => $rev, 'log' => $log, 'refused' => $refused, 'role' => $role, 'people' => $people, 'comments' => $cm, 'n' => $last > (int)$row['version'] ? null : (int)$row['n_items']]);

    case 'dg.rename':
        // The title, from the home (who can change the diagram): the people who have it open see it at once
        $u = writer();
        $b = body();
        db()->beginTransaction();
        [$row] = require_diagram($u, $b['id'] ?? '', 'editor', true);
        $items = json_decode((string)$row['items'], true) ?: [];
        $vers = dg_vers($row);
        $title = (string)$row['title'];
        $settings = clean_settings(json_decode((string)$row['settings'], true));
        [$done] = dg_apply_ops($items, $vers, $title, $settings, [['t' => 'title', 'title' => $b['title'] ?? '']], ui_lang($b));
        $rev = $done ? dg_save_ops($row, $items, $vers, $title, $settings, $done, '', (int)$u['id']) : (int)$row['version'];
        db()->commit();
        send_json(['ok' => true, 'version' => $rev, 'title' => $title]);

    case 'dg.save':
        // The saving of the pages opened before working together (put, del, order, title, settings, thumb): whatever
        // they send is written over, and the pages open on the diagram read it all again (the operation 'reload')
        $u = writer();
        $b = body();
        db()->beginTransaction();
        [$row, $role] = require_diagram($u, $b['id'] ?? '', 'editor', true);
        $items = json_decode((string)$row['items'], true) ?: [];
        $vers = dg_vers($row);
        $put = clean_items($b['put'] ?? []);
        $del = array_values(array_filter(is_array($b['del'] ?? null) ? $b['del'] : [], fn($x) => dg_id($x) !== ''));
        $order = is_array($b['order'] ?? null) ? array_slice($b['order'], 0, DG_MAX_ITEMS) : null;
        $changed = $put || $del || $order;
        if ($changed) {
            $items = apply_changes($items, $put, $del, $order);
            if (count($items) > DG_MAX_ITEMS) fail('diagram_big', 413);
            foreach ($put as $p) $vers[$p['id']] = (int)($vers[$p['id']] ?? 0) + 1;
        }
        $title = array_key_exists('title', $b) ? clean_title($b['title'], ui_lang($b)) : (string)$row['title'];
        $settings = clean_settings(json_decode((string)$row['settings'], true));
        if (is_array($b['settings'] ?? null)) {
            $s = clean_settings($b['settings']);
            if ($role !== 'owner') { unset($s['view']); if (isset($settings['view'])) $s['view'] = $settings['view']; }
            $changed = $changed || array_diff_key($s, ['view' => 1]) != array_diff_key($settings, ['view' => 1]);
            $settings = $s;
        }
        $changed = $changed || $title !== (string)$row['title'];
        $thumb = clean_thumb($b['thumb'] ?? null);
        if ($thumb !== null) q('UPDATE ' . t('dg_diagrams') . ' SET thumb = ? WHERE id = ?', [$thumb, $row['id']]);
        if (!$changed) {
            q('UPDATE ' . t('dg_diagrams') . ' SET settings = ? WHERE id = ?', [json_out($settings), $row['id']]);
            db()->commit();
            send_json(['ok' => true, 'version' => (int)$row['version'], 'stale' => false, 'updated' => iso($row['updated_at'])]);
        }
        $rev = dg_save_ops($row, $items, $vers, $title, $settings, [['t' => 'reload']], '', (int)$u['id']);
        db()->commit();
        send_json(['ok' => true, 'version' => $rev, 'stale' => false, 'updated' => gmdate('Y-m-d\TH:i:s\Z')]);

    case 'dg.duplicate':
        // A copy of its own, for whoever can open the diagram
        $u = writer();
        $b = body();
        [$src] = require_diagram($u, $b['id'] ?? '', 'viewer');
        $title = s($b, 'title', 160) ?: mb_substr((ui_lang($b) === 'it' ? 'Copia di ' : 'Copy of ') . $src['title'], 0, 160);
        $s = json_decode((string)$src['settings'], true) ?: [];
        if ((int)$src['user_id'] !== (int)$u['id']) unset($s['view']);
        $diagram = create_diagram($u, $title, $s, json_decode((string)$src['items'], true) ?: [], (string)$src['thumb']);
        send_json(['ok' => true, 'diagram' => out_diagram_card($diagram) + ['mine' => true, 'role' => 'owner', 'starred' => false]]);

    case 'dg.star':
        // {id, on}: the star of a diagram, for this account (as in SavDocuments). Not a change of the diagram: it keeps its
        // place in the home and its version
        $u = writer();
        $b = body();
        [$row] = require_diagram($u, $b['id'] ?? '', 'viewer');
        if (!empty($b['on'])) q('INSERT IGNORE INTO ' . t('dg_stars') . ' (user_id, diagram_id, created_at) VALUES (?,?,?)', [$u['id'], $row['id'], now_utc()]);
        else q('DELETE FROM ' . t('dg_stars') . ' WHERE user_id = ? AND diagram_id = ?', [$u['id'], $row['id']]);
        send_json(['ok' => true]);

    case 'dg.leave':
        // A diagram of someone else goes away from the own home (shared by name: the access goes too)
        $u = writer();
        $row = diagram_by_did(body()['id'] ?? '');
        if (!$row || (int)$row['user_id'] === (int)$u['id']) fail('not_found', 404);
        q('DELETE FROM ' . t('dg_shares') . ' WHERE diagram_id = ? AND user_id = ?', [$row['id'], $u['id']]);
        q('DELETE FROM ' . t('dg_visits') . ' WHERE diagram_id = ? AND user_id = ?', [$row['id'], $u['id']]);
        q('DELETE FROM ' . t('dg_stars') . ' WHERE diagram_id = ? AND user_id = ?', [$row['id'], $u['id']]);
        send_json(['ok' => true]);

    case 'dg.trash':
    case 'dg.restore':
    case 'dg.delete':
        // Several diagrams at once (ids: their did). Deleting for good: only from the trash.
        $u = writer();
        $ids = array_values(array_filter(array_map('valid_code', is_array(body()['ids'] ?? null) ? array_slice(body()['ids'], 0, 500) : [])));
        if (!$ids) fail('bad_request', 422);
        $in = implode(',', array_fill(0, count($ids), '?'));
        if ($r === 'dg.trash') q('UPDATE ' . t('dg_diagrams') . " SET trashed_at = ? WHERE user_id = ? AND trashed_at IS NULL AND did IN ($in)", array_merge([now_utc(), $u['id']], $ids));
        elseif ($r === 'dg.restore') q('UPDATE ' . t('dg_diagrams') . " SET trashed_at = NULL WHERE user_id = ? AND did IN ($in)", array_merge([$u['id']], $ids));
        else q('DELETE FROM ' . t('dg_diagrams') . " WHERE user_id = ? AND trashed_at IS NOT NULL AND did IN ($in)", array_merge([$u['id']], $ids));
        send_json(['ok' => true]);

    case 'dg.empty_trash':
        $u = writer();
        q('DELETE FROM ' . t('dg_diagrams') . ' WHERE user_id = ? AND trashed_at IS NOT NULL', [$u['id']]);
        send_json(['ok' => true]);

    // ================================================================ comments (as in SavPresentations)
    // everybody who can open the diagram with an account reads them; Comment and Write add them and answer; their writer
    // edits them; the writer of a thread and Write resolve it; the writer and the owner delete them. anchor: the id of a
    // shape or a connector ('' = the whole diagram); a comment stays when its item is deleted (the panel says so)

    case 'comment.list':
        $u = reader();
        [$row] = require_diagram($u, $_GET['id'] ?? '', 'viewer');
        send_json(['ok' => true, 'comments' => dg_comments($row), 'stamp' => dg_comments_stamp($row)]);

    case 'comment.add':
        $u = writer();
        $b = body();
        [$row] = require_diagram($u, $b['id'] ?? '', 'commenter');
        if (too_many_attempts('comment', 60, 10)) fail('rate_limited', 429);
        $text = dg_comment_text($b);
        if ($text === '') fail('text_required', 422);
        $parent = null;
        $starter = 0;
        $anchor = '';
        if (!empty($b['parent'])) {
            $th = q('SELECT id, user_id, anchor FROM ' . t('dg_comments') . ' WHERE id = ? AND diagram_id = ? AND parent_id IS NULL', [(int)$b['parent'], $row['id']])->fetch();
            if (!$th) fail('comment_not_found', 404);
            [$parent, $starter, $anchor] = [(int)$th['id'], (int)$th['user_id'], (string)$th['anchor']];
        } elseif (is_string($b['a'] ?? null)) $anchor = dg_id($b['a']);
        if ((int)q('SELECT COUNT(*) FROM ' . t('dg_comments') . ' WHERE diagram_id = ?', [$row['id']])->fetchColumn() >= 2000) fail('too_many_comments', 422);
        record_attempt('comment');
        q('INSERT INTO ' . t('dg_comments') . ' (diagram_id, parent_id, user_id, anchor, body, created_at) VALUES (?,?,?,?,?,?)', [$row['id'], $parent, $u['id'], $anchor, $text, now_utc()]);
        $cid = (int)db()->lastInsertId();
        dg_comment_mail($row, $u, $text, $starter, $anchor);
        send_json(['ok' => true, 'id' => $cid, 'comments' => dg_comments($row), 'stamp' => dg_comments_stamp($row)]);

    case 'comment.edit':
    case 'comment.delete':
    case 'comment.resolve':
        $u = writer();
        $b = body();
        [$row, $role] = require_diagram($u, $b['id'] ?? '', 'commenter');
        $c = q('SELECT * FROM ' . t('dg_comments') . ' WHERE id = ? AND diagram_id = ?', [(int)($b['cid'] ?? 0), $row['id']])->fetch();
        if (!$c) fail('comment_not_found', 404);
        $own = (int)$c['user_id'] === (int)$u['id'];
        if ($r === 'comment.edit') {
            if (!$own) fail('forbidden', 403);
            $text = dg_comment_text($b);
            if ($text === '') fail('text_required', 422);
            q('UPDATE ' . t('dg_comments') . ' SET body = ?, edited_at = ? WHERE id = ?', [$text, now_utc(), $c['id']]);
        } elseif ($r === 'comment.delete') {
            if (!$own && $role !== 'owner') fail('forbidden', 403);
            q('DELETE FROM ' . t('dg_comments') . ' WHERE id = ?', [$c['id']]);
        } else {
            if ($c['parent_id'] !== null) fail('bad_request', 422);
            if (!$own && dg_rank($role) < dg_rank('editor')) fail('forbidden', 403);
            q('UPDATE ' . t('dg_comments') . ' SET resolved_at = ? WHERE id = ?', [empty($b['on']) ? null : now_utc(), $c['id']]);
        }
        send_json(['ok' => true, 'comments' => dg_comments($row), 'stamp' => dg_comments_stamp($row)]);

    // ================================================================ sharing (only the owner), as in SavDocuments

    case 'share.get':
        $u = reader();
        [$row] = require_diagram($u, $_GET['id'] ?? '', 'owner');
        send_json(dg_out_share($row));

    case 'share.visibility':
        $u = writer();
        [$row] = require_diagram($u, body()['id'] ?? '', 'owner');
        $v = body()['visibility'] ?? '';
        if (!in_array($v, ['private', 'link'], true)) fail('bad_request', 422);
        q('UPDATE ' . t('dg_diagrams') . ' SET visibility = ?, link_role = ? WHERE id = ?', [$v, dg_share_role(body()['role'] ?? 'viewer'), $row['id']]);
        send_json(dg_out_share(diagram_by_did($row['did'])));

    case 'share.add':
        $u = writer();
        [$row] = require_diagram($u, body()['id'] ?? '', 'owner');
        if (too_many_attempts('share', 60, 60)) fail('rate_limited', 429);
        $b = body();
        $email = mb_strtolower(s($b, 'email', 190));
        valid_email($email);
        $role = dg_share_role($b['role'] ?? '');
        $until = $role === 'editor' ? dg_clean_until($b['until'] ?? '') : null;
        // on a schedule: from a time (then the person waits, and the email leaves at the start) and/or until a time
        [$starts, $ends] = share_window($b);
        if ($email === mb_strtolower((string)$u['email'])) fail('share_self', 422);
        if ((int)q('SELECT (SELECT COUNT(*) FROM ' . t('dg_shares') . ' WHERE diagram_id = ?) + (SELECT COUNT(*) FROM ' . t('dg_share_plans') . ' WHERE item = ?)', [$row['id'], (string)$row['id']])->fetchColumn() >= 200) fail('too_many_people', 422);
        record_attempt('share');
        if ($starts !== null) {
            // who already has access keeps it as it is: their end can be changed, a start to come would take it away now
            if (q('SELECT 1 FROM ' . t('dg_shares') . ' WHERE diagram_id = ? AND email = ?', [$row['id'], $email])->fetchColumn()) fail('already_shared', 409);
            share_plan_put(t('dg_share_plans'), (string)$row['id'], $email, $role, $until ? ['until' => $until] : null, !empty($b['notify']), $starts, $ends, (int)$u['id']);
        } else dg_grant_share($row, $u, $email, $role, $until, $ends, !empty($b['notify']));
        send_json(dg_out_share($row));

    case 'share.role':
        $u = writer();
        [$row] = require_diagram($u, body()['id'] ?? '', 'owner');
        // another permission: an end of the writing set before no longer holds
        $role = dg_share_role(body()['role'] ?? '');
        if (!empty(body()['plan'])) share_plan_role(t('dg_share_plans'), (string)$row['id'], (int)(body()['person'] ?? 0), $role, []);
        else q('UPDATE ' . t('dg_shares') . ' SET role = ?, write_until = NULL WHERE id = ? AND diagram_id = ?', [$role, (int)(body()['person'] ?? 0), $row['id']]);
        send_json(dg_out_share($row));

    case 'share.until':
        // Writing for a time: the end of the writing of a person who can change the diagram ('' = no end)
        $u = writer();
        [$row] = require_diagram($u, body()['id'] ?? '', 'owner');
        $until = dg_clean_until(body()['until'] ?? '');
        $pid = (int)(body()['person'] ?? 0);
        if (!empty(body()['plan'])) {
            $p = share_plan_get(t('dg_share_plans'), (string)$row['id'], $pid);
            if ($p && $p['role'] === 'editor') share_plan_role(t('dg_share_plans'), (string)$row['id'], (int)$p['id'], 'editor', $until ? ['until' => $until] : []);
        } else q('UPDATE ' . t('dg_shares') . ' SET write_until = ? WHERE id = ? AND diagram_id = ? AND role = \'editor\'', [$until, $pid, $row['id']]);
        send_json(dg_out_share($row));

    case 'share.window':
        // Access on a schedule: {person, plan, starts, ends}. For who waits, a start now gives the access at once (email
        // included, if chosen); for who is in, only the end ('' = no end)
        $u = writer();
        [$row] = require_diagram($u, body()['id'] ?? '', 'owner');
        [$starts, $ends] = share_window(body());
        $pid = (int)(body()['person'] ?? 0);
        if (!empty(body()['plan'])) share_plan_window(t('dg_share_plans'), (string)$row['id'], $pid, $starts, $ends, 'dg_grant_planned');
        else q('UPDATE ' . t('dg_shares') . ' SET ends_at = ? WHERE id = ? AND diagram_id = ?', [$ends, $pid, $row['id']]);
        send_json(dg_out_share($row));

    case 'share.remove':
        $u = writer();
        [$row] = require_diagram($u, body()['id'] ?? '', 'owner');
        if (!empty(body()['plan'])) share_plan_remove(t('dg_share_plans'), (string)$row['id'], (int)(body()['person'] ?? 0));
        else q('DELETE FROM ' . t('dg_shares') . ' WHERE id = ? AND diagram_id = ?', [(int)(body()['person'] ?? 0), $row['id']]);
        send_json(dg_out_share($row));

    case 'invite.create':
        // A single-use link: whoever opens it first, signed in, gets access. A name (who it is for) is optional; it lasts
        // 1 hour, 1 day, 7 or 30 days. Used and expired links stay listed for 30 days.
        $u = writer();
        [$row] = require_diagram($u, body()['id'] ?? '', 'owner');
        if (too_many_attempts('share', 60, 60)) fail('rate_limited', 429);
        record_attempt('share');
        $b = body();
        $hours = (int)($b['hours'] ?? 168);
        if (!in_array($hours, [1, 24, 168, 720], true)) $hours = 168;
        $token = bin2hex(random_bytes(20));
        q('DELETE FROM ' . t('dg_invites') . ' WHERE COALESCE(used_at, expires_at) < ?', [gmdate('Y-m-d H:i:s', time() - 30 * 86400)]);
        q('INSERT INTO ' . t('dg_invites') . ' (diagram_id, token_hash, role, label, created_at, expires_at) VALUES (?,?,?,?,?,?)',
            [$row['id'], hash('sha256', $token), dg_share_role($b['role'] ?? ''), mb_substr(s($b, 'label', 60), 0, 60) ?: null, now_utc(), gmdate('Y-m-d H:i:s', time() + $hours * 3600)]);
        send_json(['url' => app_url() . '#/invite/' . $token] + dg_out_share($row));

    case 'invite.remove':
        $u = writer();
        [$row] = require_diagram($u, body()['id'] ?? '', 'owner');
        q('DELETE FROM ' . t('dg_invites') . ' WHERE id = ? AND diagram_id = ?', [(int)(body()['link'] ?? 0), $row['id']]);
        send_json(dg_out_share($row));

    case 'invite.accept':
        $u = writer();
        if (too_many_attempts('invite', 30, 15)) fail('rate_limited', 429);
        $hash = hash('sha256', (string)(body()['token'] ?? ''));
        db()->beginTransaction();
        $i = q('SELECT i.*, d.did, d.user_id owner_id FROM ' . t('dg_invites') . ' i JOIN ' . t('dg_diagrams') . ' d ON d.id = i.diagram_id WHERE i.token_hash = ? AND i.expires_at > ? AND i.used_at IS NULL FOR UPDATE', [$hash, now_utc()])->fetch();
        if (!$i) {
            db()->rollBack();
            record_attempt('invite');
            fail('token_invalid', 410);
        }
        if ((int)$i['owner_id'] !== (int)$u['id']) {
            $old = q('SELECT role FROM ' . t('dg_shares') . ' WHERE diagram_id = ? AND email = ?', [$i['diagram_id'], $u['email']])->fetchColumn();
            if (!$old || dg_rank($i['role']) > dg_rank((string)$old))
                q('INSERT INTO ' . t('dg_shares') . ' (diagram_id, user_id, email, role, created_at) VALUES (?,?,?,?,?) ON DUPLICATE KEY UPDATE role = VALUES(role), write_until = NULL, user_id = VALUES(user_id)', [$i['diagram_id'], $u['id'], $u['email'], $i['role'], now_utc()]);
            q('UPDATE ' . t('dg_invites') . ' SET used_by = ?, used_at = ? WHERE id = ?', [$u['id'], now_utc(), $i['id']]);
        }
        db()->commit();
        send_json(['ok' => true, 'diagram' => $i['did']]);

    default:
        fail('not_found', 404);
}
