<?php
/**
 * SavNotebooks — JSON API.  api/index.php?r=<action>
 *
 * Accounts:     the ones of SavSchedules (same users, same session): auth.config, auth.me, auth.register, auth.login
 *               (and the routes of ../identity/identity.php), auth.resend, auth.verify, auth.logout, auth.password, auth.forgot,
 *               auth.reset, auth.profile, auth.export, auth.delete
 * Notebooks:    nb.init, nb.prefs, nb.get, nb.create, nb.save, nb.duplicate, nb.star, nb.trash, nb.restore, nb.delete, nb.empty_trash,
 *               nb.tags (the tags of some notebooks), nb.tags.rename, nb.tags.delete (a tag in every notebook)
 *
 * Every POST of a signed-in user needs the X-CSRF-Token header (given at sign-in).
 *
 * SavOffice Admin: master.overview, the numbers of the app (accounts, and how many of its things: never their content),
 * for the masters (master_emails) only; Settings of /admin/ asks it.
 */

declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/include/maintenance-gate.php'; // SavOffice in maintenance: its page, before anything else

require __DIR__ . '/../lib/bootstrap.php';
require __DIR__ . '/../lib/notebooks.php';

header('X-Robots-Tag: noindex');
set_exception_handler(function (Throwable $e) {
    if ($e->getMessage() === 'not_installed') fail('not_installed', 503);
    if (db_in_transaction()) db()->rollBack();
    error_log('SavNotebooks API: ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
    send_json(['ok' => false, 'error' => 'server', 'detail' => config_value('debug', false) ? $e->getMessage() : null], 500);
});

$r = (string)($_GET['r'] ?? '');

if ($r === 'auth.config' && !credentials()) send_json(['ok' => true, 'installed' => false]);
if (!credentials()) fail('not_installed', 503);

if ($_SERVER['REQUEST_METHOD'] === 'POST' && stripos((string)($_SERVER['CONTENT_TYPE'] ?? ''), 'application/json') !== 0) fail('bad_request', 415);
remember_app_url();
// access on a schedule: the people whose start has come get in, those whose end has come go (../../identity/share-plans.php)
share_tick();

function only(string $method): void
{
    if ($_SERVER['REQUEST_METHOD'] !== $method) fail('bad_request', 405);
}


// ---------- One space for the whole of SavOffice: the space of SavDrive (../savdrive/lib/space.php)

require_once dirname(__DIR__, 2) . '/savdrive/lib/space.php';
const SPACE_APP = 'savnotes';

/** What a person keeps in SavNotebooks: notebooks. It counts in their space of SavOffice. */
function space_bytes(array $u): int
{
    $q = function (string $sql) use ($u): int { $st = db()->prepare($sql); $st->execute([$u['id']]); return (int)$st->fetchColumn(); };
    return $q('SELECT COALESCE(SUM(bytes),0) FROM ' . t('nb_notebooks') . ' WHERE user_id = ?');
}

/**
 * What this app keeps for the person, listed in SavDrive (a folder of the app in My drive): its folders and its
 * items with the address that opens them here ({@see savspace_catalog_save} in ../savdrive/lib/space.php).
 */
function office_catalog(array $u): array
{
    $all = function (string $sql, array $args = []) use ($u): array { $st = db()->prepare($sql); $st->execute($args ?: [$u['id']]); return $st->fetchAll(); };
    return ['folders' => [], 'items' => array_map(fn($b) => [$b['nid'], $b['title'], null, (int)$b['bytes'], $b['updated_at'], '#/n/' . $b['nid']],
        $all('SELECT nid, title, bytes, updated_at FROM ' . t('nb_notebooks') . ' WHERE user_id = ? AND trashed_at IS NULL ORDER BY updated_at DESC LIMIT 3000'))];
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
    'name' => 'SavNotebooks', 'cookie' => 'savnotes', 'lang' => fn() => identity_lang(),
    'fail' => function (string $code, int $http): void {
        fail($code, $http);
    },
    'accepted' => fn(array $b) => !empty($b['acceptTerms']),
    'create' => fn(array $who, array $b) => new_user($who['name'] ?: explode('@', $who['email'])[0], $who['email'], '', null, ui_lang($b)),
    'after' => function (int $uid, array $b): void {
        nb_claim_shares(user_row($uid));
    },
    'writer' => fn() => writer(),
]);
identity_route($r);

switch ($r) {

    // ================================================================ SavOffice Admin

    case 'master.overview':
        // the numbers of the app for SavOffice Admin (Settings), only for the masters (master_emails): counts, never the content
        if (!is_master(require_user())) fail('forbidden', 403);
        send_json(['ok' => true] + admin_numbers(['users' => 'nb_profiles', 'notebooks' => 'nb_notebooks']));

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
        // Everything the notebooks keep of the account, as one JSON file (polls, slots and calendars are exported by their apps)
        $u = reader();
        $p = profile($u);
        $notebooks = array_map(fn($b) => out_notebook($b), q('SELECT * FROM ' . t('nb_notebooks') . ' WHERE user_id = ? ORDER BY created_at', [$u['id']])->fetchAll());
        header('Content-Disposition: attachment; filename="savnotes-data.json"');
        send_json(['app' => 'SavNotebooks', 'exported' => gmdate('c'), 'account' => ['name' => $u['name'], 'email' => $u['email'], 'created' => iso($u['created_at'])],
            'prefs' => profile_prefs($p), 'notebooks' => $notebooks]);

    case 'auth.delete':
        $u = writer(true);
        $b = body();
        $row = user_row($u['id']);
        if ($row['password_hash'] !== '' && !password_verify((string)($b['password'] ?? ''), $row['password_hash'])) fail('bad_password', 422);
        db()->prepare('DELETE FROM ' . t('users') . ' WHERE id = ?')->execute([$u['id']]);
        set_auth_cookie('', time() - 3600);
        send_json(['ok' => true]);

    // ================================================================ notebooks

    case 'nb.init':
        // Everything the home needs: the settings, the own notebooks (without their sheets) and the ones of other people
        // shared with this account (mine: false, role: editor | viewer, owner: their name)
        $u = reader();
        $p = profile($u);
        nb_claim_shares($u);
        $stars = starred_notebooks((int)$u['id']);
        $list = array_map(fn($b) => out_notebook_card($b) + ['starred' => isset($stars[(int)$b['id']]), 'mine' => true, 'role' => 'owner', 'people' => (int)$b['people']], notebooks_of($u['id']));
        foreach (shared_notebooks_of($u) as $b) $list[] = out_notebook_card($b) + ['starred' => isset($stars[(int)$b['id']]), 'mine' => false, 'role' => nb_write_role((string)$b['role'], $b['write_until']), 'owner' => $b['owner_name']];
        send_json(['ok' => true, 'prefs' => (object)profile_prefs($p), 'notebooks' => $list, 'trashDays' => TRASH_DAYS]);

    case 'nb.prefs':
        // Settings of the notebooks (tools, colours, sizes, theme, home view…): read only by the app
        $u = writer();
        profile($u);
        $p = json_out((object)(is_array(body()['prefs'] ?? null) ? body()['prefs'] : []));
        if (strlen($p) > 6000) fail('bad_request', 413);
        q('UPDATE ' . t('nb_profiles') . ' SET prefs = ? WHERE user_id = ?', [$p, $u['id']]);
        send_json(['ok' => true]);

    case 'nb.get':
        // A notebook, for its owner (also in the bin) and the people it is shared with. role: owner | editor | viewer
        // (who only looks gets it without the tools); people: how many it is shared with (its owner)
        $u = reader();
        $b = notebook_by_nid($_GET['id'] ?? '');
        if ($b && (int)$b['user_id'] === (int)$u['id']) $role = 'owner';
        else [$b, $role] = require_notebook($u, $_GET['id'] ?? '', 'viewer');
        $mine = $role === 'owner';
        if (empty($_GET['quiet'])) {
            if ($mine) q('UPDATE ' . t('nb_notebooks') . ' SET opened_at = ? WHERE id = ?', [now_utc(), $b['id']]);
            else q('UPDATE ' . t('nb_shares') . ' SET opened_at = ? WHERE notebook_id = ? AND user_id = ?', [now_utc(), $b['id'], $u['id']]);
        }
        $people = $mine ? (int)q('SELECT COUNT(*) FROM ' . t('nb_shares') . ' WHERE notebook_id = ?', [$b['id']])->fetchColumn() : 0;
        send_json(['ok' => true, 'notebook' => out_notebook($b) + ['role' => $role, 'mine' => $mine, 'owner' => (string)$b['owner'], 'people' => $people]]);

    case 'nb.poll':
        // Working together: every few seconds while a notebook is open, its version (newer: what the others saved, to
        // read again) and who else has it open now, at which sheet. {id, client, sheet}
        only('POST');
        $u = writer();
        $b = body();
        [$row, $role] = require_notebook($u, $b['id'] ?? '', 'viewer');
        send_json(['ok' => true, 'version' => (int)$row['version'], 'role' => $role, 'comments' => nb_comments_stamp($row), 'here' => nb_presence($row, $u, (string)($b['client'] ?? ''), (string)($b['sheet'] ?? ''))]);

    case 'nb.share':
        // the window «Share» (only the owner): the people, those on a schedule, the single-use links
        $u = writer();
        [$row] = require_notebook($u, body()['id'] ?? '', 'owner');
        send_json(nb_out_share($row));

    // ---- the people (only the owner), as in SavDiagrams: Read only or Write, writing until a time, access on a
    // schedule, an email to whoever gets it; single-use links

    // ---- comments (as in SavPresentations): everybody who can open the notebook reads them; Comment and Write add them
    // and answer; their writer edits them; the writer of a thread and Write resolve it; the writer and the owner delete

    case 'comment.list':
        $u = reader();
        [$row, $role] = require_notebook($u, $_GET['id'] ?? '', 'viewer');
        send_json(['ok' => true, 'comments' => nb_comments($row), 'stamp' => nb_comments_stamp($row)]);

    case 'comment.add':
        only('POST');
        $u = writer();
        $b = body();
        [$row] = require_notebook($u, $b['id'] ?? '', 'commenter');
        if (too_many_attempts('comment', 60, 10)) fail('rate_limited', 429);
        $text = nb_comment_text($b);
        if ($text === '') fail('text_required', 422);
        $parent = null;
        $starter = 0;
        $anchor = '';
        if (!empty($b['parent'])) {
            $th = q('SELECT id, user_id, anchor FROM ' . t('nb_comments') . ' WHERE id = ? AND notebook_id = ? AND parent_id IS NULL', [(int)$b['parent'], $row['id']])->fetch();
            if (!$th) fail('comment_not_found', 404);
            [$parent, $starter, $anchor] = [(int)$th['id'], (int)$th['user_id'], (string)$th['anchor']];
        } elseif (is_string($b['a'] ?? null) && preg_match('/^[A-Za-z0-9_-]{1,24}$/', $b['a'])) $anchor = $b['a'];
        if ((int)q('SELECT COUNT(*) FROM ' . t('nb_comments') . ' WHERE notebook_id = ?', [$row['id']])->fetchColumn() >= 2000) fail('too_many_comments', 422);
        record_attempt('comment');
        q('INSERT INTO ' . t('nb_comments') . ' (notebook_id, parent_id, user_id, anchor, body, created_at) VALUES (?,?,?,?,?,?)', [$row['id'], $parent, $u['id'], $anchor, $text, now_utc()]);
        $cid = (int)db()->lastInsertId();
        nb_comment_mail($row, $u, $text, $starter, $anchor);
        send_json(['ok' => true, 'id' => $cid, 'comments' => nb_comments($row), 'stamp' => nb_comments_stamp($row)]);

    case 'comment.edit':
    case 'comment.delete':
    case 'comment.resolve':
        only('POST');
        $u = writer();
        $b = body();
        [$row, $role] = require_notebook($u, $b['id'] ?? '', 'commenter');
        $c = q('SELECT * FROM ' . t('nb_comments') . ' WHERE id = ? AND notebook_id = ?', [(int)($b['cid'] ?? 0), $row['id']])->fetch();
        if (!$c) fail('comment_not_found', 404);
        $own = (int)$c['user_id'] === (int)$u['id'];
        if ($r === 'comment.edit') {
            if (!$own) fail('forbidden', 403);
            $text = nb_comment_text($b);
            if ($text === '') fail('text_required', 422);
            q('UPDATE ' . t('nb_comments') . ' SET body = ?, edited_at = ? WHERE id = ?', [$text, now_utc(), $c['id']]);
        } elseif ($r === 'comment.delete') {
            if (!$own && $role !== 'owner') fail('forbidden', 403);
            q('DELETE FROM ' . t('nb_comments') . ' WHERE id = ?', [$c['id']]);
        } else {
            if ($c['parent_id'] !== null) fail('bad_request', 422);
            if (!$own && nb_rank($role) < nb_rank('editor')) fail('forbidden', 403);
            q('UPDATE ' . t('nb_comments') . ' SET resolved_at = ? WHERE id = ?', [empty($b['on']) ? null : now_utc(), $c['id']]);
        }
        send_json(['ok' => true, 'comments' => nb_comments($row), 'stamp' => nb_comments_stamp($row)]);

    case 'share.add':
        $u = writer();
        [$row] = require_notebook($u, body()['id'] ?? '', 'owner');
        if (too_many_attempts('share', 60, 60)) fail('rate_limited', 429);
        $b = body();
        $email = mb_strtolower(s($b, 'email', 190));
        valid_email($email);
        $role = nb_share_role($b['role'] ?? '');
        $until = $role === 'editor' ? nb_clean_until($b['until'] ?? '') : null;
        require_once dirname(__DIR__, 2) . '/identity/share-plans.php';
        [$starts, $ends] = share_window($b);
        if ($email === mb_strtolower((string)$u['email'])) fail('share_self', 422);
        if ((int)q('SELECT (SELECT COUNT(*) FROM ' . t('nb_shares') . ' WHERE notebook_id = ?) + (SELECT COUNT(*) FROM ' . t('nb_share_plans') . ' WHERE item = ?)', [$row['id'], (string)$row['id']])->fetchColumn() >= 200) fail('too_many_people', 422);
        record_attempt('share');
        if ($starts !== null) {
            if (q('SELECT 1 FROM ' . t('nb_shares') . ' WHERE notebook_id = ? AND email = ?', [$row['id'], $email])->fetchColumn()) fail('already_shared', 409);
            share_plan_put(t('nb_share_plans'), (string)$row['id'], $email, $role, $until ? ['until' => $until] : null, !empty($b['notify']), $starts, $ends, (int)$u['id']);
        } else nb_grant_share($row, $u, $email, $role, $until, $ends, !empty($b['notify']));
        send_json(nb_out_share($row));

    case 'share.role':
        $u = writer();
        [$row] = require_notebook($u, body()['id'] ?? '', 'owner');
        require_once dirname(__DIR__, 2) . '/identity/share-plans.php';
        $role = nb_share_role(body()['role'] ?? '');
        if (!empty(body()['plan'])) share_plan_role(t('nb_share_plans'), (string)$row['id'], (int)(body()['person'] ?? 0), $role, []);
        else q('UPDATE ' . t('nb_shares') . ' SET role = ?, write_until = NULL WHERE id = ? AND notebook_id = ?', [$role, (int)(body()['person'] ?? 0), $row['id']]);
        send_json(nb_out_share($row));

    case 'share.until':
        // Writing for a time: the end of the writing of a person who can change the notebook ('' = no end)
        $u = writer();
        [$row] = require_notebook($u, body()['id'] ?? '', 'owner');
        require_once dirname(__DIR__, 2) . '/identity/share-plans.php';
        $until = nb_clean_until(body()['until'] ?? '');
        $pid = (int)(body()['person'] ?? 0);
        if (!empty(body()['plan'])) {
            $p = share_plan_get(t('nb_share_plans'), (string)$row['id'], $pid);
            if ($p && $p['role'] === 'editor') share_plan_role(t('nb_share_plans'), (string)$row['id'], (int)$p['id'], 'editor', $until ? ['until' => $until] : []);
        } else q('UPDATE ' . t('nb_shares') . " SET write_until = ? WHERE id = ? AND notebook_id = ? AND role = 'editor'", [$until, $pid, $row['id']]);
        send_json(nb_out_share($row));

    case 'share.window':
        // Access on a schedule: {person, plan, starts, ends}
        $u = writer();
        [$row] = require_notebook($u, body()['id'] ?? '', 'owner');
        require_once dirname(__DIR__, 2) . '/identity/share-plans.php';
        [$starts, $ends] = share_window(body());
        $pid = (int)(body()['person'] ?? 0);
        if (!empty(body()['plan'])) share_plan_window(t('nb_share_plans'), (string)$row['id'], $pid, $starts, $ends, 'nb_grant_planned');
        else q('UPDATE ' . t('nb_shares') . ' SET ends_at = ? WHERE id = ? AND notebook_id = ?', [$ends, $pid, $row['id']]);
        send_json(nb_out_share($row));

    case 'share.remove':
        $u = writer();
        [$row] = require_notebook($u, body()['id'] ?? '', 'owner');
        require_once dirname(__DIR__, 2) . '/identity/share-plans.php';
        if (!empty(body()['plan'])) share_plan_remove(t('nb_share_plans'), (string)$row['id'], (int)(body()['person'] ?? 0));
        else q('DELETE FROM ' . t('nb_shares') . ' WHERE id = ? AND notebook_id = ?', [(int)(body()['person'] ?? 0), $row['id']]);
        send_json(nb_out_share($row));

    case 'invite.create':
        // A single-use link: whoever opens it first, signed in, gets access. It lasts 1 hour, 1 day, 7 or 30 days
        $u = writer();
        [$row] = require_notebook($u, body()['id'] ?? '', 'owner');
        if (too_many_attempts('share', 60, 60)) fail('rate_limited', 429);
        record_attempt('share');
        $b = body();
        $hours = (int)($b['hours'] ?? 168);
        if (!in_array($hours, [1, 24, 168, 720], true)) $hours = 168;
        $token = bin2hex(random_bytes(20));
        q('DELETE FROM ' . t('nb_invites') . ' WHERE COALESCE(used_at, expires_at) < ?', [gmdate('Y-m-d H:i:s', time() - 30 * 86400)]);
        q('INSERT INTO ' . t('nb_invites') . ' (notebook_id, token_hash, role, label, created_at, expires_at) VALUES (?,?,?,?,?,?)',
            [$row['id'], hash('sha256', $token), nb_share_role($b['role'] ?? ''), mb_substr(s($b, 'label', 60), 0, 60) ?: null, now_utc(), gmdate('Y-m-d H:i:s', time() + $hours * 3600)]);
        send_json(['url' => app_url() . '#/invite/' . $token] + nb_out_share($row));

    case 'invite.remove':
        $u = writer();
        [$row] = require_notebook($u, body()['id'] ?? '', 'owner');
        q('DELETE FROM ' . t('nb_invites') . ' WHERE id = ? AND notebook_id = ?', [(int)(body()['link'] ?? 0), $row['id']]);
        send_json(nb_out_share($row));

    case 'invite.accept':
        $u = writer();
        if (too_many_attempts('invite', 30, 15)) fail('rate_limited', 429);
        $hash = hash('sha256', (string)(body()['token'] ?? ''));
        db()->beginTransaction();
        $i = q('SELECT i.*, s.nid, s.user_id owner_id FROM ' . t('nb_invites') . ' i JOIN ' . t('nb_notebooks') . ' s ON s.id = i.notebook_id WHERE i.token_hash = ? AND i.expires_at > ? AND i.used_at IS NULL FOR UPDATE', [$hash, now_utc()])->fetch();
        if (!$i) {
            db()->rollBack();
            record_attempt('invite');
            fail('token_invalid', 410);
        }
        if ((int)$i['owner_id'] !== (int)$u['id']) {
            $old = q('SELECT role FROM ' . t('nb_shares') . ' WHERE notebook_id = ? AND email = ?', [$i['notebook_id'], $u['email']])->fetchColumn();
            if (!$old || nb_rank($i['role']) > nb_rank((string)$old))
                q('INSERT INTO ' . t('nb_shares') . ' (notebook_id, user_id, email, role, created_at) VALUES (?,?,?,?,?) ON DUPLICATE KEY UPDATE role = VALUES(role), write_until = NULL, user_id = VALUES(user_id)', [$i['notebook_id'], $u['id'], $u['email'], $i['role'], now_utc()]);
            q('UPDATE ' . t('nb_invites') . ' SET used_by = ?, used_at = ? WHERE id = ?', [$u['id'], now_utc(), $i['id']]);
        }
        db()->commit();
        send_json(['ok' => true, 'notebook' => $i['nid']]);

    case 'nb.create':
        // A new notebook: with one empty sheet, or opened from a .savnot file (the sheets come cleaned)
        $u = writer();
        $b = body();
        $lang = ui_lang($b);
        $nb = create_notebook($u, clean_title($b['title'] ?? '', $lang), is_array($b['settings'] ?? null) ? $b['settings'] : [], clean_sheets($b['sheets'] ?? []), clean_tags($b['tags'] ?? []));
        send_json(['ok' => true, 'notebook' => out_notebook($nb)]);

    case 'nb.save':
        // The changes of the editor (see lib/notebooks.php): sheets, drop, order, put, del, iorder, title, settings.
        // base: the version the browser had; when another tab saved in between, stale tells it to read the notebook again.
        // The people with Write save into it too: each change is of single items of a sheet, so two people never undo
        // each other's strokes (on the same item the last one saved stays)
        $u = writer();
        $b = body();
        db()->beginTransaction();
        [$row] = require_notebook($u, $b['id'] ?? '', 'editor', true);
        $stale = (int)($b['base'] ?? 0) !== (int)$row['version'];
        $sets = [];
        $args = [];
        $list = fn($k, $n = 100000) => is_array($b[$k] ?? null) ? array_slice($b[$k], 0, $n) : [];
        $metas = array_values(array_filter(array_map('clean_sheet_meta', $list('sheets', NB_MAX_SHEETS))));
        $drop = array_values(array_filter($list('drop', NB_MAX_SHEETS), 'valid_id'));
        $order = is_array($b['order'] ?? null) ? array_values(array_filter(array_slice($b['order'], 0, NB_MAX_SHEETS), 'valid_id')) : null;
        $put = [];
        foreach ($list('put', 50000) as $x) { if (is_array($x) && valid_id($x[0] ?? null) && ($i = clean_item($x[1] ?? null))) $put[] = [$x[0], $i]; }
        $del = [];
        foreach ($list('del', 50000) as $x) { if (is_array($x) && valid_id($x[0] ?? null) && valid_id($x[1] ?? null)) $del[] = [$x[0], $x[1]]; }
        $iorder = [];
        foreach ($list('iorder', NB_MAX_SHEETS) as $x) { if (is_array($x) && valid_id($x[0] ?? null) && is_array($x[1] ?? null)) $iorder[] = [$x[0], array_slice($x[1], 0, NB_MAX_ITEMS)]; }
        if ($metas || $drop || $order || $put || $del || $iorder) {
            $sheets = apply_changes(json_decode((string)$row['sheets'], true) ?: [], $metas, $drop, $order, $put, $del, $iorder);
            $json = json_out($sheets);
            if (strlen($json) > MAX_NOTEBOOK_BYTES) { db()->rollBack(); fail('notebook_big', 413); }
            array_push($sets, 'sheets = ?', 'n_sheets = ?', 'bytes = ?');
            array_push($args, $json, count($sheets), strlen($json));
        }
        if (array_key_exists('title', $b)) { $sets[] = 'title = ?'; $args[] = clean_title($b['title'], ui_lang($b)); }
        if (is_array($b['settings'] ?? null)) { $sets[] = 'settings = ?'; $args[] = json_out(clean_settings($b['settings'])); }
        if (!$sets) { db()->commit(); send_json(['ok' => true, 'version' => (int)$row['version'], 'stale' => $stale]); }
        // the view alone (zoom, the sheet that was open) is not a change: the notebook keeps its place in the home
        $onlyView = count($sets) === 1 && $sets[0] === 'settings = ?' && array_diff_key(clean_settings($b['settings']), ['view' => 1]) == array_diff_key(clean_settings(json_decode((string)$row['settings'], true)), ['view' => 1]);
        if (!$onlyView) { $sets[] = 'updated_at = ?'; $args[] = now_utc(); }
        $sets[] = 'version = version + 1';
        $args[] = $row['id'];
        q('UPDATE ' . t('nb_notebooks') . ' SET ' . implode(', ', $sets) . ' WHERE id = ?', $args);
        db()->commit();
        send_json(['ok' => true, 'version' => (int)$row['version'] + 1, 'stale' => $stale, 'updated' => $onlyView ? iso($row['updated_at']) : gmdate('Y-m-d\TH:i:s\Z')]);

    case 'nb.duplicate':
        $u = writer();
        $b = body();
        $src = own_notebook($u, $b['id'] ?? '');
        $title = s($b, 'title', 160) ?: mb_substr((ui_lang($b) === 'it' ? 'Copia di ' : 'Copy of ') . $src['title'], 0, 160);
        $nb = create_notebook($u, $title, json_decode((string)$src['settings'], true) ?: [], json_decode((string)$src['sheets'], true) ?: [], tags_of($src['tags']));
        send_json(['ok' => true, 'notebook' => out_notebook_card($nb)]);

    case 'nb.star':
        // {id, on}: the star of a notebook, for this account (as in SavDocuments). Not a change of the notebook: it keeps its
        // place in the home and its version
        $u = writer();
        $b = body();
        [$row] = require_notebook($u, $b['id'] ?? '', 'viewer');
        if (!empty($b['on'])) q('INSERT IGNORE INTO ' . t('nb_stars') . ' (user_id, notebook_id, created_at) VALUES (?,?,?)', [$u['id'], $row['id'], now_utc()]);
        else q('DELETE FROM ' . t('nb_stars') . ' WHERE user_id = ? AND notebook_id = ?', [$u['id'], $row['id']]);
        send_json(['ok' => true]);

    case 'nb.trash':
    case 'nb.restore':
    case 'nb.delete':
        // Several notebooks at once (ids). Deleting for good: only from the trash.
        $u = writer();
        $ids = array_values(array_filter(array_map('valid_code', is_array(body()['ids'] ?? null) ? array_slice(body()['ids'], 0, 500) : [])));
        if (!$ids) fail('bad_request', 422);
        $in = implode(',', array_fill(0, count($ids), '?'));
        if ($r === 'nb.trash') q('UPDATE ' . t('nb_notebooks') . " SET trashed_at = ? WHERE user_id = ? AND trashed_at IS NULL AND nid IN ($in)", array_merge([now_utc(), $u['id']], $ids));
        elseif ($r === 'nb.restore') q('UPDATE ' . t('nb_notebooks') . " SET trashed_at = NULL WHERE user_id = ? AND nid IN ($in)", array_merge([$u['id']], $ids));
        else q('DELETE FROM ' . t('nb_notebooks') . " WHERE user_id = ? AND trashed_at IS NOT NULL AND nid IN ($in)", array_merge([$u['id']], $ids));
        send_json(['ok' => true]);

    case 'nb.empty_trash':
        $u = writer();
        q('DELETE FROM ' . t('nb_notebooks') . ' WHERE user_id = ? AND trashed_at IS NOT NULL', [$u['id']]);
        send_json(['ok' => true]);

    case 'nb.tags':
        // The tags of some notebooks (ids): the same list for all of them. Not a change of the notebook: it keeps its
        // place in the home and its version (an open editor is not told to read it again)
        $u = writer();
        $b = body();
        $ids = array_values(array_filter(array_map('valid_code', is_array($b['ids'] ?? null) ? array_slice($b['ids'], 0, 500) : [])));
        if (!$ids) fail('bad_request', 422);
        $col = tags_col(clean_tags($b['tags'] ?? []));
        $in = implode(',', array_fill(0, count($ids), '?'));
        q('UPDATE ' . t('nb_notebooks') . " SET tags = ? WHERE user_id = ? AND nid IN ($in)", array_merge([$col, $u['id']], $ids));
        send_json(['ok' => true, 'tags' => tags_of($col)]);

    case 'nb.tags.rename':
    case 'nb.tags.delete':
        // A tag in every notebook of the account: written again as `to` (merged when a notebook has both), or taken away
        $u = writer();
        $b = body();
        $from = clean_tags([$b['from'] ?? ''])[0] ?? '';
        $to = $r === 'nb.tags.rename' ? (clean_tags([$b['to'] ?? ''])[0] ?? '') : '';
        if ($from === '' || ($r === 'nb.tags.rename' && $to === '')) fail('bad_request', 422);
        $rows = q('SELECT id, tags FROM ' . t('nb_notebooks') . " WHERE user_id = ? AND tags LIKE ?", [$u['id'], '%,' . addcslashes($from, '%_\\') . ',%'])->fetchAll();
        foreach ($rows as $row) {
            $list = [];
            foreach (tags_of($row['tags']) as $tg) $list[] = mb_strtolower($tg) === mb_strtolower($from) ? $to : $tg;
            q('UPDATE ' . t('nb_notebooks') . ' SET tags = ? WHERE id = ?', [tags_col(clean_tags($list)), $row['id']]);
        }
        send_json(['ok' => true, 'changed' => count($rows)]);

    default:
        fail('not_found', 404);
}
