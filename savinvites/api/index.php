<?php
/**
 * SavInvites — JSON API.  api/index.php?r=<action>
 *
 * Accounts:     the ones of SavSchedules (same users, same session): auth.config, auth.me, auth.register, auth.login
 *               (and the routes of ../identity/identity.php), auth.resend, auth.verify, auth.logout, auth.password, auth.forgot,
 *               auth.reset, auth.profile, auth.export, auth.delete
 * Invitations:  inv.init, inv.prefs, inv.list, inv.get, inv.create, inv.save, inv.duplicate, inv.trash, inv.restore, inv.delete, inv.empty_trash, inv.export,
 *               inv.import, inv.geocode (places on the map)
 * Guests:       inv.guests (answers, things to bring, board), inv.guest.save (an answer written by the hosts),
 *               inv.guest.trash, inv.guest.restore, inv.guest.delete, inv.guest.empty_trash, inv.items (the things to bring), inv.post (news of the hosts, also by email),
 *               inv.post.delete, inv.remind (to who said "maybe"), inv.csv
 * Co-hosts:    share.get, share.add, share.role, share.until, share.window, share.remove (the owner shares by email, with a
 *               role: viewer, commenter or editor), invite.create, invite.remove (single-use links), invite.accept, inv.leave (lib/collab.php)
 * Together:    inv.sync {id, client, rev, ops, part}: the own operations on the parts of the invitation, and the ones of the
 *               others since `rev`, with who else has it open and the stamp of the comments (lib/collab.php)
 * Comments:    comment.list, comment.add, comment.edit, comment.delete, comment.resolve (as in SavDiagrams): threads of the
 *               hosts on a part of the invitation, or on the whole of it; never shown to the guests (their board is inv_posts)
 * Reports:     report.add {kind: 'event', id} (anyone with the link), master.reports, master.report, master.suspend: the
 *               shared moderation of SavOffice (mod_route() of ../../identity/moderation.php); a suspended invitation
 *               opens only for its hosts (who read why) and the masters, and takes no answers
 * Guests' side: pub.event, pub.rsvp, pub.claim, pub.post, pub.post.delete, pub.ics (no account needed), pub.cover (the
 *               picture of an invitation, for the previews of chats)
 *
 * Every POST of a signed-in user needs the X-CSRF-Token header (given at sign-in). The events show in SavCalendar, which
 * reads these tables itself (savcalendar/lib/cal.php).
 *
 * SavOffice Admin: master.overview, the numbers of the app (accounts, and how many of its things: never their content),
 * for the masters (master_emails) only; Settings of /admin/ asks it.
 */

declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/include/maintenance-gate.php'; // SavOffice in maintenance: its page, before anything else

require __DIR__ . '/../lib/bootstrap.php';
require __DIR__ . '/../lib/invites.php';
require_once dirname(__DIR__, 2) . '/identity/share-plans.php';
require __DIR__ . '/../lib/collab.php';

header('X-Robots-Tag: noindex');
set_exception_handler(function (Throwable $e) {
    if ($e->getMessage() === 'not_installed') fail('not_installed', 503);
    if (db_in_transaction()) db()->rollBack();
    error_log('SavInvites API: ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
    send_json(['ok' => false, 'error' => 'server', 'detail' => config_value('debug', false) ? $e->getMessage() : null], 500);
});

$r = (string)($_GET['r'] ?? '');

if ($r === 'auth.config' && !credentials()) send_json(['ok' => true, 'installed' => false]);
if (!credentials()) fail('not_installed', 503);

if ($_SERVER['REQUEST_METHOD'] === 'POST' && stripos((string)($_SERVER['CONTENT_TYPE'] ?? ''), 'application/json') !== 0) fail('bad_request', 415);
remember_app_url();
share_tick(); // co-hosts whose access starts or ends now (../../identity/share-plans.php)

function only(string $method): void
{
    if ($_SERVER['REQUEST_METHOD'] !== $method) fail('bad_request', 405);
}


// ---------- One space for the whole of SavOffice: the space of SavDrive (../savdrive/lib/space.php)

require_once dirname(__DIR__, 2) . '/savdrive/lib/space.php';
const SPACE_APP = 'savinvites';

/** What a person keeps in SavInvites: invitations, their answers and boards. It counts in their space of SavOffice. */
function space_bytes(array $u): int
{
    $q = function (string $sql) use ($u): int { $st = db()->prepare($sql); $st->execute([$u['id']]); return (int)$st->fetchColumn(); };
    return $q('SELECT COALESCE(SUM(COALESCE(LENGTH(descr),0) + COALESCE(LENGTH(theme),0) + COALESCE(LENGTH(settings),0) + COALESCE(LENGTH(parts),0)),0) FROM ' . t('inv_events') . ' WHERE user_id = ?')
        + $q('SELECT COALESCE(SUM(COALESCE(LENGTH(g.answers),0) + COALESCE(LENGTH(g.note),0) + 200),0) FROM ' . t('inv_guests') . ' g JOIN ' . t('inv_events') . ' e ON e.id = g.event_id WHERE e.user_id = ?')
        + $q('SELECT COALESCE(SUM(COALESCE(LENGTH(p.body),0)),0) FROM ' . t('inv_posts') . ' p JOIN ' . t('inv_events') . ' e ON e.id = p.event_id WHERE e.user_id = ?');
}

/** What this app keeps for the person, listed in SavDrive ({@see savspace_catalog_save} in ../savdrive/lib/space.php). */
function office_catalog(array $u): array
{
    $st = db()->prepare('SELECT eid, title, updated_at, COALESCE(LENGTH(descr),0) + COALESCE(LENGTH(theme),0) + COALESCE(LENGTH(settings),0) + COALESCE(LENGTH(parts),0) bytes FROM ' . t('inv_events') . ' WHERE user_id = ? ORDER BY updated_at DESC LIMIT 3000');
    $st->execute([$u['id']]);
    return ['folders' => [], 'items' => array_map(fn($e) => [$e['eid'], $e['title'], null, (int)$e['bytes'], $e['updated_at'], '#/e/' . $e['eid']], $st->fetchAll())];
}

/** The space the app shows: the one of SavOffice (used in every app, out of the space of SavDrive). */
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

/** The signed-in person, or null (a disabled account counts as nobody). */
function someone(): ?array
{
    $u = current_user();
    return $u && $u['status'] === 'active' ? $u : null;
}

/** The answer of a guest by the secret of their link (48 hex), or null. */
function guest_by_token(array $e, $token, bool $lock = false): ?array
{
    if (!is_string($token) || !preg_match('/^[a-f0-9]{48}$/', $token)) return null;
    // one the hosts put in the trash has no answer any more: a new one starts afresh
    return q('SELECT * FROM ' . t('inv_guests') . ' WHERE event_id = ? AND edit_hash = ? AND deleted_at IS NULL' . ($lock ? ' FOR UPDATE' : ''), [$e['id'], hash('sha256', $token)])->fetch() ?: null;
}

/** The answer of the signed-in person to an invitation, or null. */
function guest_of_user(array $e, ?array $u, bool $lock = false): ?array
{
    if (!$u) return null;
    return q('SELECT * FROM ' . t('inv_guests') . ' WHERE event_id = ? AND user_id = ? AND deleted_at IS NULL ORDER BY id DESC LIMIT 1' . ($lock ? ' FOR UPDATE' : ''), [$e['id'], $u['id']])->fetch() ?: null;
}

/** What a guest sees of their own answer. */
function out_mine(array $g): array
{
    return out_guest($g) + ['claims' => (object)array_column(q('SELECT i.iid, c.qty FROM ' . t('inv_claims') . ' c JOIN ' . t('inv_items') . ' i ON i.id = c.item_id WHERE c.guest_id = ?', [$g['id']])->fetchAll(), 'qty', 'iid')];
}

/** The invitation for its page: for the hosts also a draft; for the others only published or cancelled ones. */
function event_for_page($eid, ?array $u): array
{
    $e = event_by_eid($eid);
    if (!$e || ($e['status'] === 'draft' && !is_host($u, $e))) fail('not_found', 404);
    // suspended by the administrators after a report: only the hosts and the masters see it, and only to look at it
    if (mod_is_suspended('event', (int)$e['id']) && !(($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'GET' && $u && ((int)$u['id'] === (int)$e['user_id'] || is_master($u)))) fail('suspended', 403);
    return $e;
}

/** Everything the hosts see of the guests of an invitation. */
function guests_out(array $e): array
{
    // the trash of the guests keeps an answer 30 days, then it goes for good
    q('DELETE FROM ' . t('inv_guests') . ' WHERE event_id = ? AND deleted_at IS NOT NULL AND deleted_at < ?', [$e['id'], gmdate('Y-m-d H:i:s', time() - 30 * 86400)]);
    $rows = q('SELECT * FROM ' . t('inv_guests') . ' WHERE event_id = ? ORDER BY created_at DESC, id DESC LIMIT ' . MAX_GUESTS, [$e['id']])->fetchAll();
    return ['guests' => array_map('out_guest', $rows), 'items' => items_of((int)$e['id']), 'posts' => posts_of((int)$e['id']), 'event' => out_event($e)];
}

/** A host's new answer for somebody (a phone call, a message): the same checks of a guest's, without the places. */
function host_guest_fields(array $b, array $set): array
{
    $answer = in_array($b['answer'] ?? '', ANSWERS, true) ? $b['answer'] : 'yes';
    $name = s($b, 'name', 80);
    if ($name === '') fail('name_required', 422);
    $email = mb_strtolower(s($b, 'email', 190));
    if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) fail('email_invalid', 422);
    return [$answer, $name, $email, max(0, min(20, (int)($b['adults'] ?? 0))), max(0, min(20, (int)($b['kids'] ?? 0))), multiline($b, 'note', 1000), clean_answers($set['questions'], $b['answers'] ?? [], $answer, true)];
}

require_once dirname(__DIR__, 2) . '/identity/identity.php';

/** The language of the messages of the sign-in: the app sends it with every request. */
function identity_lang(): string
{
    $h = strtolower((string)($_SERVER['HTTP_X_LANG'] ?? ($_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? '')));
    return strpos($h, 'it') === 0 ? 'it' : 'en';
}

identity_setup([
    'name' => 'SavInvites', 'cookie' => 'savinvites', 'lang' => fn() => identity_lang(),
    'fail' => function (string $code, int $http): void {
        fail($code, $http);
    },
    'accepted' => fn(array $b) => !empty($b['acceptTerms']),
    'create' => fn(array $who, array $b) => new_user($who['name'] ?: explode('@', $who['email'])[0], $who['email'], '', null, ui_lang($b)),
    'writer' => fn() => writer(),
]);
identity_route($r);

// Reports of an invitation (anyone with its link) and their review by the masters: the same routes in every app
require_once dirname(__DIR__, 2) . '/identity/moderation.php';
mod_setup('savinvites', 'inv_');
mod_route($r, [
    'kinds' => ['event'],
    'find' => function (array $b, ?array $u): ?array {
        $e = event_by_eid($b['id'] ?? '');
        if (!$e || ($e['status'] === 'draft' && !is_host($u, $e))) return null;
        return ['kind' => 'event', 'id' => (int)$e['id'], 'token' => null, 'owner_id' => (int)$e['user_id']];
    },
    'describe' => function (array $x): ?array {
        $e = q('SELECT eid, title FROM ' . t('inv_events') . ' WHERE id = ? AND deleted_at IS NULL', [(int)$x['content_id']])->fetch();
        return $e ? ['title' => $e['title'] !== '' ? $e['title'] : $e['eid'], 'look' => '/savinvites/#/i/' . $e['eid']] : null;
    },
    'owner' => fn(string $k, int $id) => ($o = q('SELECT user_id FROM ' . t('inv_events') . ' WHERE id = ?', [$id])->fetchColumn()) !== false ? (int)$o : null,
]);

switch ($r) {

    // ================================================================ SavOffice Admin

    case 'master.overview':
        // the numbers of the app for SavOffice Admin (Settings), only for the masters (master_emails): counts, never the content
        if (!is_master(require_user())) fail('forbidden', 403);
        send_json(['ok' => true] + admin_numbers(['users' => 'inv_profiles', 'events' => 'inv_events', 'guests' => 'inv_guests']) + ['reports' => mod_open_count()]);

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
        // Everything SavInvites keeps of the account, as one JSON file: its invitations with their guests and boards
        $u = reader();
        $p = profile($u);
        $events = [];
        foreach (q('SELECT * FROM ' . t('inv_events') . ' WHERE user_id = ? ORDER BY id', [$u['id']])->fetchAll() as $e) $events[] = array_merge(out_event($e), ['guests' => guests_out($e)['guests'], 'items' => items_of((int)$e['id']), 'posts' => posts_of((int)$e['id'])]);
        $mine = q('SELECT e.eid, e.title, g.answer, g.created_at FROM ' . t('inv_guests') . ' g JOIN ' . t('inv_events') . ' e ON e.id = g.event_id WHERE g.user_id = ? ORDER BY g.id', [$u['id']])->fetchAll();
        header('Content-Disposition: attachment; filename="savinvites-data.json"');
        send_json(['app' => 'SavInvites', 'exported' => gmdate('c'), 'account' => ['name' => $u['name'], 'email' => $u['email'], 'created' => iso($u['created_at'])],
            'prefs' => profile_prefs($p), 'invitations' => $events, 'answeredWithAccount' => array_map(fn($r) => ['invitation' => $r['eid'], 'title' => $r['title'], 'answer' => $r['answer'], 'when' => iso($r['created_at'])], $mine)]);

    case 'auth.delete':
        $u = writer(true);
        $b = body();
        $row = user_row($u['id']);
        if ($row['password_hash'] !== '' && !password_verify((string)($b['password'] ?? ''), $row['password_hash'])) fail('bad_password', 422);
        db()->prepare('DELETE FROM ' . t('users') . ' WHERE id = ?')->execute([$u['id']]);
        set_auth_cookie('', time() - 3600);
        send_json(['ok' => true]);


    // ================================================================ invitations of the account

    case 'inv.init':
        // What the app needs to start: settings and the addresses of the other apps
        $u = reader();
        $p = profile($u, (string)($_GET['tz'] ?? 'UTC'));
        $base = rtrim(dirname(rtrim(app_url(), '/')), '/') . '/';
        send_json(['ok' => true, 'prefs' => (object)profile_prefs($p), 'calendar' => $base . 'savcalendar/', 'schedules' => $base . 'savschedules/', 'splits' => $base . 'savsplits/', 'mail' => $base . 'savmail/', 'app' => app_url()]);

    case 'inv.prefs':
        $u = writer();
        profile($u);
        $p = json_out((object)(is_array(body()['prefs'] ?? null) ? body()['prefs'] : []));
        if (strlen($p) > 4000) fail('bad_request', 413);
        q('UPDATE ' . t('inv_profiles') . ' SET prefs = ? WHERE user_id = ?', [$p, $u['id']]);
        send_json(['ok' => true]);

    case 'inv.list':
        // The invitations of the account, the newest changed first, with how many answers came since the owner last looked
        $u = reader();
        profile($u);
        // the trash keeps an invitation 30 days, then it goes for good
        q('DELETE FROM ' . t('inv_events') . ' WHERE user_id = ? AND deleted_at IS NOT NULL AND deleted_at < ?', [$u['id'], gmdate('Y-m-d H:i:s', time() - 30 * 86400)]);
        $rows = q('SELECT e.*, (SELECT COUNT(*) FROM ' . t('inv_guests') . ' g WHERE g.event_id = e.id AND g.updated_at > COALESCE(e.seen_at, \'1970-01-01\') AND g.by_host = 0 AND g.deleted_at IS NULL) AS fresh
            FROM ' . t('inv_events') . ' e WHERE e.user_id = ? ORDER BY e.updated_at DESC LIMIT ' . MAX_EVENTS, [$u['id']])->fetchAll();
        $sus = array_flip(mod_suspended_ids('event', array_column($rows, 'id')));
        $out = array_map(fn($e) => out_brief($e, (int)$e['fresh']) + ['suspended' => isset($sus[(int)$e['id']]), 'role' => 'owner'], $rows);
        // the invitations of others where the account is a co-host (not those in their trash, nor the suspended ones), with
        // its own star, archive and new answers
        claim_shares($u);
        $shared = q('SELECT e.*, s.role AS s_role, s.write_until AS s_until, s.starred AS s_starred, s.archived AS s_archived, o.name AS owner_name,
                (SELECT COUNT(*) FROM ' . t('inv_guests') . ' g WHERE g.event_id = e.id AND g.updated_at > COALESCE(s.seen_at, s.created_at) AND g.by_host = 0 AND g.deleted_at IS NULL) AS fresh
            FROM ' . t('inv_shares') . ' s JOIN ' . t('inv_events') . ' e ON e.id = s.event_id JOIN ' . t('users') . " o ON o.id = e.user_id AND o.status = 'active'
            WHERE s.user_id = ? AND e.deleted_at IS NULL AND (s.ends_at IS NULL OR s.ends_at > ?) ORDER BY e.updated_at DESC LIMIT " . MAX_EVENTS, [$u['id'], now_utc()])->fetchAll();
        $sus = array_flip(mod_suspended_ids('event', array_column($shared, 'id')));
        foreach ($shared as $e) if (!isset($sus[(int)$e['id']])) $out[] = array_merge(out_brief($e, (int)$e['fresh']), ['starred' => (bool)$e['s_starred'], 'archived' => (bool)$e['s_archived'],
            'role' => inv_write_role((string)$e['s_role'], $e['s_until']), 'owner' => $e['owner_name'], 'shared' => true]);
        send_json(['ok' => true, 'events' => $out]);

    case 'inv.get':
        // For every host: the role says what they can do; rev and vers are where editing together starts from
        $u = reader();
        $e = event_of($u, $_GET['id'] ?? '', false, false, 'viewer');
        if (!$e) fail('not_found', 404);
        $mine = $e['my_role'] === 'owner';
        $sh = $mine ? null : share_of($e, $u);
        $owner = $mine ? $u['name'] : (string)q('SELECT name FROM ' . t('users') . ' WHERE id = ?', [$e['user_id']])->fetchColumn();
        $more = ['role' => $e['my_role'], 'owner' => $owner, 'shared' => !$mine, 'rev' => (int)$e['rev'], 'vers' => (object)inv_versions($e),
            'people' => $mine ? (int)q('SELECT COUNT(*) FROM ' . t('inv_shares') . ' WHERE event_id = ?', [$e['id']])->fetchColumn() : 0,
            'until' => $sh && $sh['role'] === 'editor' ? iso($sh['write_until']) : null];
        if ($sh) $more += ['starred' => (bool)$sh['starred'], 'archived' => (bool)$sh['archived']];
        // suspended after a report (../../identity/moderation.php): the owner keeps it and reads why (DSA art. 17)
        send_json(['ok' => true, 'event' => array_merge(out_event($e), $more, ['suspended' => mod_suspension('event', (int)$e['id'])]), 'items' => items_of((int)$e['id'])]);

    case 'inv.sync':
        // Editing together (lib/collab.php): the own operations (editors), then those of the others since `rev`, who else
        // has it open and how it stands now. Asked every few seconds while the invitation is open.
        only('POST');
        $b = body();
        $ops = is_array($b['ops'] ?? null) ? $b['ops'] : [];
        $u = $ops ? writer() : require_user();
        if (!$ops) require_csrf($u);
        $client = client_id($b['client'] ?? '');
        $since = max(0, (int)($b['rev'] ?? 0));
        $applied = $refused = $errors = [];
        $promoted = [];
        $cancelled = false;
        $weather = false;
        if ($ops) {
            if ($client === '') fail('bad_request', 422);
            db()->beginTransaction();
            $e = event_of($u, $b['id'] ?? '', true, false, 'editor');
            if (!$e) fail('not_found', 404);
            $st = inv_state($e);
            [$done, $refused, $errors, $changed] = inv_apply_ops($st, $ops, (int)$e['id']);
            if ($done) {
                inv_save_ops($e, $st, $done, $changed, $client, (int)$u['id']);
                // places changed (a larger limit, or none): who waits and fits comes in
                if (!empty($changed['settings'])) $promoted = promote_waiting(event_by_eid($e['eid']));
                $cancelled = $st['row']['status'] === 'cancelled' && $e['status'] !== 'cancelled';
                $weather = !empty($changed['starts']) || !empty($changed['ends']) || !empty($changed['geo']) || !empty($changed['settings']);
                $applied = array_map(fn($o) => array_intersect_key($o, array_flip(['t', 'k', 'l', 'id', 'v', 'was'])), $done);
            }
            db()->commit();
            if ($done) {
                $e = event_by_eid($e['eid']) ?? $e;
                if ($promoted) send_to_guests($e, $promoted, fn($T, $g) => [fill($T['promo_subject'], ['title' => title_or($e, $T)]), $T['promo_title'], [fill($T['promo_body'], ['title' => title_or($e, $T)])], '']);
                if ($cancelled) {
                    $to = q('SELECT * FROM ' . t('inv_guests') . " WHERE event_id = ? AND answer IN ('yes','maybe','wait') AND email <> ''", [$e['id']])->fetchAll();
                    send_to_guests($e, $to, fn($T, $g) => [fill($T['cancel_subject'], ['title' => title_or($e, $T)]), $T['cancel_title'], [fill($T['cancel_body'], ['title' => title_or($e, $T)])], '']);
                }
            }
        }
        $e = event_of($u, $b['id'] ?? '', false, false, 'viewer');
        if (!$e) fail('not_found', 404);
        $rev = (int)$e['rev'];
        $news = $since < $rev ? q('SELECT rev, client, ops FROM ' . t('inv_ops') . ' WHERE event_id = ? AND rev > ? ORDER BY rev', [$e['id'], $since])->fetchAll() : [];
        // comments: when their stamp changes, the browser reads them again (comment.list)
        $out = ['ok' => true, 'rev' => $rev, 'applied' => $applied, 'refused' => $refused, 'errors' => $errors, 'role' => $e['my_role'], 'brief' => out_brief($e), 'comments' => inv_comments_stamp($e)];
        // a gap (a change made outside the operations, or operations already deleted): the browser loads it again
        if ($since < $rev && count($news) < $rev - $since) send_json($out + ['reload' => true]);
        $others = [];
        foreach ($news as $n) {
            if ($client !== '' && $n['client'] === $client) continue;
            foreach (json_decode($n['ops'], true) ?: [] as $o) {
                $others[] = $o;
                if (($o['t'] ?? '') === 'set' && in_array(explode('.', (string)($o['k'] ?? ''))[0], ['starts', 'ends', 'geo', 'settings'], true)) $weather = true;
            }
        }
        $part = is_string($b['part'] ?? null) && preg_match('/^[a-z]{0,20}$/', $b['part']) ? $b['part'] : '';
        send_json($out + ['ops' => $others, 'people' => presence($e, $u, $client, $part), 'weather' => $weather ? weather_of($e) : false]);

    case 'inv.create':
        // A new invitation: from a model of the app (title, text, look, settings, questions, things to bring) or empty; a draft
        $u = writer();
        $b = body();
        if ((int)q('SELECT COUNT(*) FROM ' . t('inv_events') . ' WHERE user_id = ?', [$u['id']])->fetchColumn() >= MAX_EVENTS) fail('too_many_events', 422);
        db()->beginTransaction();
        $eid = new_code('inv_events', 'eid');
        q('INSERT INTO ' . t('inv_events') . ' (eid, user_id, title, hosts, descr, starts_at, ends_at, tz, place, address, parts, theme, settings, status, created_at, updated_at, seen_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
            [$eid, $u['id'], s($b, 'title', 200), s($b, 'hosts', 200), multiline($b, 'descr', 5000), utc_time($b['starts'] ?? ''), utc_time($b['ends'] ?? ''), valid_tz($b['tz'] ?? '', 'UTC'),
                s($b, 'place', 200), s($b, 'address', 400), json_out(clean_parts($b['parts'] ?? [])), json_out(clean_theme($b['theme'] ?? [])), json_out(clean_settings($b['settings'] ?? [])), 'draft', now_utc(), now_utc(), now_utc()]);
        $e = event_by_eid($eid);
        if (isset($b['items'])) save_items((int)$e['id'], $b['items']);
        db()->commit();
        send_json(['ok' => true, 'event' => out_event($e), 'items' => items_of((int)$e['id'])]);

    case 'inv.save':
        // The editor saves as it goes: only the parts sent change. Publishing, cancelling (the guests who gave an address are
        // told) and putting back to draft are a change of `status`
        $u = writer();
        $b = body();
        db()->beginTransaction();
        $e = event_of($u, $b['id'] ?? '', true, false, 'viewer');
        if (!$e) fail('not_found', 404);
        // a co-host's star and archive are their own (any role); every other change needs an editor
        if ($e['my_role'] !== 'owner') {
            $mineOnly = array_intersect_key($b, ['starred' => 1, 'archived' => 1]);
            foreach ($mineOnly as $k => $v) q('UPDATE ' . t('inv_shares') . " SET $k = ? WHERE event_id = ? AND user_id = ?", [!empty($v) ? 1 : 0, $e['id'], $u['id']]);
            unset($b['starred'], $b['archived']);
            if (array_diff(array_keys($b), ['id']) && inv_rank($e['my_role']) < inv_rank('editor')) fail('forbidden', 403);
        }
        $set = [];
        $args = [];
        $line = ['title' => 200, 'hosts' => 200, 'place' => 200, 'address' => 400];
        foreach ($line as $k => $max) if (array_key_exists($k, $b)) { $set[] = "$k = ?"; $args[] = s($b, $k, $max); }
        if (array_key_exists('descr', $b)) { $set[] = 'descr = ?'; $args[] = multiline($b, 'descr', 5000); }
        if (array_key_exists('starts', $b)) { $set[] = 'starts_at = ?'; $args[] = utc_time($b['starts']); }
        if (array_key_exists('ends', $b)) { $set[] = 'ends_at = ?'; $args[] = utc_time($b['ends']); }
        if (array_key_exists('tz', $b)) { $set[] = 'tz = ?'; $args[] = valid_tz($b['tz'], $e['tz']); }
        if (array_key_exists('lat', $b) || array_key_exists('lng', $b)) {
            $lat = is_numeric($b['lat'] ?? null) && abs((float)$b['lat']) <= 90 ? round((float)$b['lat'], 6) : null;
            $lng = is_numeric($b['lng'] ?? null) && abs((float)$b['lng']) <= 180 ? round((float)$b['lng'], 6) : null;
            array_push($set, 'lat = ?', 'lng = ?');
            array_push($args, $lat !== null && $lng !== null ? $lat : null, $lat !== null && $lng !== null ? $lng : null);
        }
        if (array_key_exists('parts', $b)) { $set[] = 'parts = ?'; $args[] = json_out(clean_parts($b['parts'])); }
        if (array_key_exists('theme', $b)) {
            $th = json_out(clean_theme($b['theme']));
            if (strlen($th) > MAX_IMAGE_BYTES * 1.5) fail('too_big', 413);
            $set[] = 'theme = ?';
            $args[] = $th;
        }
        if (array_key_exists('settings', $b)) { $set[] = 'settings = ?'; $args[] = json_out(clean_settings($b['settings'])); }
        $cancelled = false;
        if (array_key_exists('status', $b)) {
            $status = in_array($b['status'], ['draft', 'published', 'cancelled'], true) ? $b['status'] : $e['status'];
            if ($status === 'published' && !$e['starts_at'] && !utc_time($b['starts'] ?? '')) fail('date_required', 422);
            $cancelled = $status === 'cancelled' && $e['status'] !== 'cancelled';
            $set[] = 'status = ?';
            $args[] = $status;
        }
        if (array_key_exists('inCalendar', $b)) { $set[] = 'in_calendar = ?'; $args[] = !empty($b['inCalendar']) ? 1 : 0; }
        if (array_key_exists('starred', $b)) { $set[] = 'starred = ?'; $args[] = !empty($b['starred']) ? 1 : 0; }
        if (array_key_exists('archived', $b)) { $set[] = 'archived = ?'; $args[] = !empty($b['archived']) ? 1 : 0; }
        if ($set) {
            // starring or archiving is not a change of the invitation: it keeps its place in the list
            $touch = array_diff(array_keys($b), ['id', 'starred', 'archived', 'items']) ? ', updated_at = ?, rev = rev + 1' : '';
            if ($touch) $args[] = now_utc();
            $args[] = $e['id'];
            q('UPDATE ' . t('inv_events') . ' SET ' . implode(', ', $set) . $touch . ' WHERE id = ?', $args);
        }
        if (array_key_exists('items', $b)) { save_items((int)$e['id'], $b['items']); inv_bump((int)$e['id']); }
        $e = event_of($u, $e['eid'], false, false, 'viewer');
        if ($e['starts_at'] && $e['ends_at'] && $e['ends_at'] <= $e['starts_at']) fail('dates_order', 422);
        // places changed (a larger limit, or none): who waits and fits comes in
        $promoted = array_key_exists('settings', $b) ? promote_waiting($e) : [];
        db()->commit();
        $e = event_of($u, $e['eid'], false, false, 'viewer');
        if ($promoted) send_to_guests($e, $promoted, fn($T, $g) => [fill($T['promo_subject'], ['title' => title_or($e, $T)]), $T['promo_title'], [fill($T['promo_body'], ['title' => title_or($e, $T)])], '']);
        if ($cancelled) {
            $to = q('SELECT * FROM ' . t('inv_guests') . " WHERE event_id = ? AND answer IN ('yes','maybe','wait') AND email <> ''", [$e['id']])->fetchAll();
            send_to_guests($e, $to, fn($T, $g) => [fill($T['cancel_subject'], ['title' => title_or($e, $T)]), $T['cancel_title'], [fill($T['cancel_body'], ['title' => title_or($e, $T)])], '']);
        }
        $x = out_event($e);
        if ($e['my_role'] !== 'owner' && ($sh = share_of($e, $u))) $x = array_merge($x, ['starred' => (bool)$sh['starred'], 'archived' => (bool)$sh['archived'], 'role' => $e['my_role'], 'shared' => true]);
        send_json(['ok' => true, 'event' => $x, 'items' => array_key_exists('items', $b) ? items_of((int)$e['id']) : null]);

    case 'inv.duplicate':
        // A copy of the text, the look, the settings and the things to bring (no guests, no board), as a draft
        $u = writer();
        $e = event_of($u, body()['id'] ?? '', false, false, 'viewer');
        if (!$e) fail('not_found', 404);
        if ((int)q('SELECT COUNT(*) FROM ' . t('inv_events') . ' WHERE user_id = ?', [$u['id']])->fetchColumn() >= MAX_EVENTS) fail('too_many_events', 422);
        db()->beginTransaction();
        $eid = new_code('inv_events', 'eid');
        $copy = ($u['ui_lang'] ?? '') === 'it' ? ' (copia)' : ' (copy)';
        q('INSERT INTO ' . t('inv_events') . ' (eid, user_id, title, hosts, descr, starts_at, ends_at, tz, place, address, lat, lng, parts, theme, settings, status, in_calendar, created_at, updated_at, seen_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
            [$eid, $u['id'], mb_substr($e['title'] . $copy, 0, 200), $e['hosts'], $e['descr'], $e['starts_at'], $e['ends_at'], $e['tz'], $e['place'], $e['address'], $e['lat'], $e['lng'], $e['parts'], $e['theme'], $e['settings'], 'draft', $e['in_calendar'], now_utc(), now_utc(), now_utc()]);
        $n = event_by_eid($eid);
        save_items((int)$n['id'], items_of((int)$e['id'], false));
        db()->commit();
        send_json(['ok' => true, 'event' => out_event($n)]);

    case 'inv.trash':
    case 'inv.restore':
        // To the trash (its link stops working, it leaves SavCalendar; its guests and answers are kept) and back
        $u = writer();
        $e = event_of($u, body()['id'] ?? '', false, true);
        if (!$e) fail('not_found', 404);
        q('UPDATE ' . t('inv_events') . ' SET deleted_at = ? WHERE id = ?', [$r === 'inv.trash' ? now_utc() : null, $e['id']]);
        send_json(['ok' => true, 'event' => out_brief(event_of($u, $e['eid'], false, true), 0)]);

    case 'inv.delete':
        // An invitation with its guests and its board, for good (from the trash, or right away)
        $u = writer();
        $e = event_of($u, body()['id'] ?? '', false, true);
        if (!$e) fail('not_found', 404);
        q('DELETE FROM ' . t('inv_events') . ' WHERE id = ?', [$e['id']]);
        send_json(['ok' => true]);

    case 'inv.empty_trash':
        $u = writer();
        $n = q('DELETE FROM ' . t('inv_events') . ' WHERE user_id = ? AND deleted_at IS NOT NULL', [$u['id']])->rowCount();
        send_json(['ok' => true, 'deleted' => $n]);

    case 'inv.export':
        // A whole invitation for its .savinv file (built by the app), with its guests when asked
        $u = reader();
        $e = event_of($u, $_GET['id'] ?? '', false, false, 'viewer');
        if (!$e) fail('not_found', 404);
        $x = out_event($e);
        unset($x['weather']);
        $x['items'] = array_map(fn($i) => ['label' => $i['label'], 'qty' => $i['qty'], 'link' => $i['link']], items_of((int)$e['id'], false));
        // the guests in the trash stay out of the file
        if (!empty($_GET['guests'])) $x['guests'] = array_values(array_map(function ($g) { unset($g['id'], $g['account'], $g['deleted']); return $g; }, array_filter(guests_out($e)['guests'], fn($g) => $g['deleted'] === null)));
        send_json(['ok' => true, 'event' => $x]);

    case 'inv.import':
        // A .savinv (read by the app): a new draft, and its guests when the file has them
        $u = writer();
        $b = body();
        $src = is_array($b['event'] ?? null) ? $b['event'] : null;
        if (!$src) fail('bad_file', 422);
        if ((int)q('SELECT COUNT(*) FROM ' . t('inv_events') . ' WHERE user_id = ?', [$u['id']])->fetchColumn() >= MAX_EVENTS) fail('too_many_events', 422);
        db()->beginTransaction();
        $eid = new_code('inv_events', 'eid');
        $set = clean_settings($src['settings'] ?? []);
        q('INSERT INTO ' . t('inv_events') . ' (eid, user_id, title, hosts, descr, starts_at, ends_at, tz, place, address, lat, lng, parts, theme, settings, status, created_at, updated_at, seen_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
            [$eid, $u['id'], clean_line($src['title'] ?? '', 200), clean_line($src['hosts'] ?? '', 200), clean_text($src['descr'] ?? '', 5000), utc_time($src['starts'] ?? ''), utc_time($src['ends'] ?? ''),
                valid_tz($src['tz'] ?? '', valid_tz($b['tz'] ?? '', 'UTC')), clean_line($src['place'] ?? '', 200), clean_line($src['address'] ?? '', 400),
                is_numeric($src['lat'] ?? null) && abs((float)$src['lat']) <= 90 ? round((float)$src['lat'], 6) : null, is_numeric($src['lng'] ?? null) && abs((float)$src['lng']) <= 180 ? round((float)$src['lng'], 6) : null,
                json_out(clean_parts($src['parts'] ?? [])), json_out(clean_theme($src['theme'] ?? [])), json_out($set), 'draft', now_utc(), now_utc(), now_utc()]);
        $e = event_by_eid($eid);
        save_items((int)$e['id'], $src['items'] ?? []);
        $n = 0;
        if (!empty($b['withGuests']) && is_array($src['guests'] ?? null)) {
            foreach (array_slice($src['guests'], 0, MAX_GUESTS) as $g) {
                if (!is_array($g) || clean_line($g['name'] ?? '', 80) === '') continue;
                $ans = in_array($g['answer'] ?? '', ANSWERS, true) ? $g['answer'] : 'yes';
                $email = mb_strtolower(clean_line($g['email'] ?? '', 190));
                $when = utc_time($g['created'] ?? '') ?? now_utc();
                q('INSERT INTO ' . t('inv_guests') . ' (gid, event_id, name, email, answer, adults, kids, note, answers, by_host, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
                    [new_code('inv_guests', 'gid'), $e['id'], clean_line($g['name'], 80), filter_var($email, FILTER_VALIDATE_EMAIL) ? $email : '', $ans, max(0, min(20, (int)($g['adults'] ?? 0))), max(0, min(20, (int)($g['kids'] ?? 0))),
                        clean_text($g['note'] ?? '', 1000), json_out((object)clean_answers($set['questions'], $g['answers'] ?? [], $ans, true)), !empty($g['byHost']) ? 1 : 0, $when, utc_time($g['updated'] ?? '') ?? $when]);
                $n++;
            }
            recount((int)$e['id']);
        }
        db()->commit();
        send_json(['ok' => true, 'event' => out_event(event_by_eid($eid)), 'guests' => $n]);

    // ================================================================ comments of the hosts (as in SavDiagrams; lib/collab.php)
    // only the owner and the co-hosts (event_of: a guest, or anyone without a share, gets not_found): all of them read them;
    // Comment and Write add them and answer; their writer edits them; the writer of a thread and Write resolve it; the
    // writer and the owner delete them. anchor: a part of the invitation (inv_comment_anchor; '' = the whole of it); a
    // comment stays when its moment, question or thing to bring is deleted (the panel says so)

    case 'comment.list':
        $u = reader();
        $e = event_of($u, $_GET['id'] ?? '', false, false, 'viewer');
        if (!$e) fail('not_found', 404);
        send_json(['ok' => true, 'comments' => inv_comments($e), 'stamp' => inv_comments_stamp($e)]);

    case 'comment.add':
        $u = writer();
        $b = body();
        $e = event_of($u, $b['id'] ?? '', false, false, 'commenter');
        if (!$e) fail('not_found', 404);
        if (too_many_attempts('comment', 60, 10)) fail('rate_limited', 429);
        $text = inv_comment_text($b);
        if ($text === '') fail('text_required', 422);
        $parent = null;
        $starter = 0;
        $anchor = '';
        if (!empty($b['parent'])) {
            $th = q('SELECT id, user_id, anchor FROM ' . t('inv_comments') . ' WHERE id = ? AND event_id = ? AND parent_id IS NULL', [(int)$b['parent'], $e['id']])->fetch();
            if (!$th) fail('comment_not_found', 404);
            [$parent, $starter, $anchor] = [(int)$th['id'], (int)$th['user_id'], (string)$th['anchor']];
        } else $anchor = inv_comment_anchor($b['a'] ?? '');
        if ((int)q('SELECT COUNT(*) FROM ' . t('inv_comments') . ' WHERE event_id = ?', [$e['id']])->fetchColumn() >= 2000) fail('too_many_comments', 422);
        record_attempt('comment');
        q('INSERT INTO ' . t('inv_comments') . ' (event_id, parent_id, user_id, anchor, body, created_at) VALUES (?,?,?,?,?,?)', [$e['id'], $parent, $u['id'], $anchor, $text, now_utc()]);
        $cid = (int)db()->lastInsertId();
        inv_comment_mail($e, $u, $text, $starter, $anchor);
        send_json(['ok' => true, 'id' => $cid, 'comments' => inv_comments($e), 'stamp' => inv_comments_stamp($e)]);

    case 'comment.edit':
    case 'comment.delete':
    case 'comment.resolve':
        $u = writer();
        $b = body();
        $e = event_of($u, $b['id'] ?? '', false, false, 'commenter');
        if (!$e) fail('not_found', 404);
        $c = q('SELECT * FROM ' . t('inv_comments') . ' WHERE id = ? AND event_id = ?', [(int)($b['cid'] ?? 0), $e['id']])->fetch();
        if (!$c) fail('comment_not_found', 404);
        $own = (int)$c['user_id'] === (int)$u['id'];
        if ($r === 'comment.edit') {
            if (!$own) fail('forbidden', 403);
            $text = inv_comment_text($b);
            if ($text === '') fail('text_required', 422);
            q('UPDATE ' . t('inv_comments') . ' SET body = ?, edited_at = ? WHERE id = ?', [$text, now_utc(), $c['id']]);
        } elseif ($r === 'comment.delete') {
            if (!$own && $e['my_role'] !== 'owner') fail('forbidden', 403);
            q('DELETE FROM ' . t('inv_comments') . ' WHERE id = ?', [$c['id']]);
        } else {
            if ($c['parent_id'] !== null) fail('bad_request', 422);
            if (!$own && inv_rank($e['my_role']) < inv_rank('editor')) fail('forbidden', 403);
            q('UPDATE ' . t('inv_comments') . ' SET resolved_at = ? WHERE id = ?', [empty($b['on']) ? null : now_utc(), $c['id']]);
        }
        send_json(['ok' => true, 'comments' => inv_comments($e), 'stamp' => inv_comments_stamp($e)]);

    // ================================================================ co-hosts (only the owner shares; lib/collab.php)

    case 'share.get':
        $u = reader();
        $e = event_of($u, $_GET['id'] ?? '');
        if (!$e) fail('not_found', 404);
        send_json(out_share($e));

    case 'share.add':
        // By email, with a role; writing until a time (editors); on a schedule (from a time: then the person waits, and the
        // email leaves at the start) and/or until a time
        $u = writer();
        $b = body();
        $e = event_of($u, $b['id'] ?? '');
        if (!$e) fail('not_found', 404);
        if (too_many_attempts('share', 60, 60)) fail('rate_limited', 429);
        $email = mb_strtolower(s($b, 'email', 190));
        valid_email($email);
        $role = share_role_of($b['role'] ?? '');
        $until = $role === 'editor' ? clean_until($b['until'] ?? '') : null;
        [$starts, $ends] = share_window($b);
        if ($email === mb_strtolower((string)$u['email'])) fail('share_self', 422);
        $n = (int)q('SELECT (SELECT COUNT(*) FROM ' . t('inv_shares') . ' WHERE event_id = ?) + (SELECT COUNT(*) FROM ' . t('inv_share_plans') . ' WHERE item = ?)', [$e['id'], (string)$e['id']])->fetchColumn();
        if ($n >= 100) fail('too_many_people', 422);
        record_attempt('share');
        if ($starts !== null) {
            // who already has access keeps it as it is: their end can be changed, a start to come would take it away now
            if (q('SELECT 1 FROM ' . t('inv_shares') . ' WHERE event_id = ? AND email = ?', [$e['id'], $email])->fetchColumn()) fail('already_shared', 409);
            share_plan_put(t('inv_share_plans'), (string)$e['id'], $email, $role, $until ? ['until' => $until] : null, !empty($b['notify']), $starts, $ends, (int)$u['id']);
        } else {
            grant_share($e, $u, $email, $role, $until, $ends, !empty($b['notify']));
        }
        send_json(out_share($e));

    case 'share.role':
        $u = writer();
        $b = body();
        $e = event_of($u, $b['id'] ?? '');
        if (!$e) fail('not_found', 404);
        // another role: an end of the writing set before no longer holds
        if (!empty($b['plan'])) share_plan_role(t('inv_share_plans'), (string)$e['id'], (int)($b['person'] ?? 0), share_role_of($b['role'] ?? ''), []);
        else q('UPDATE ' . t('inv_shares') . ' SET role = ?, write_until = NULL WHERE id = ? AND event_id = ?', [share_role_of($b['role'] ?? ''), (int)($b['person'] ?? 0), $e['id']]);
        send_json(out_share($e));

    case 'share.until':
        // Writing for a time: the end of the writing of an editor ('' = no end)
        $u = writer();
        $b = body();
        $e = event_of($u, $b['id'] ?? '');
        if (!$e) fail('not_found', 404);
        $until = clean_until($b['until'] ?? '');
        if (!empty($b['plan'])) {
            $p = share_plan_get(t('inv_share_plans'), (string)$e['id'], (int)($b['person'] ?? 0));
            if ($p && $p['role'] === 'editor') share_plan_role(t('inv_share_plans'), (string)$e['id'], (int)$p['id'], 'editor', $until ? ['until' => $until] : []);
        } else q('UPDATE ' . t('inv_shares') . " SET write_until = ? WHERE id = ? AND event_id = ? AND role = 'editor'", [$until, (int)($b['person'] ?? 0), $e['id']]);
        send_json(out_share($e));

    case 'share.window':
        // Access on a schedule: {person, plan, starts, ends}. For who waits, a start now gives the access at once (email
        // included, if chosen); for who is in, only the end ('' = no end)
        $u = writer();
        $b = body();
        $e = event_of($u, $b['id'] ?? '');
        if (!$e) fail('not_found', 404);
        [$starts, $ends] = share_window($b);
        if (!empty($b['plan'])) share_plan_window(t('inv_share_plans'), (string)$e['id'], (int)($b['person'] ?? 0), $starts, $ends, 'grant_planned');
        else q('UPDATE ' . t('inv_shares') . ' SET ends_at = ? WHERE id = ? AND event_id = ?', [$ends, (int)($b['person'] ?? 0), $e['id']]);
        send_json(out_share($e));

    case 'share.remove':
        $u = writer();
        $b = body();
        $e = event_of($u, $b['id'] ?? '');
        if (!$e) fail('not_found', 404);
        if (!empty($b['plan'])) share_plan_remove(t('inv_share_plans'), (string)$e['id'], (int)($b['person'] ?? 0));
        else q('DELETE FROM ' . t('inv_shares') . ' WHERE id = ? AND event_id = ?', [(int)($b['person'] ?? 0), $e['id']]);
        send_json(out_share($e));

    case 'invite.create':
        // A single-use link: whoever opens it first, signed in, becomes a co-host with its role. A name (who it is for) is
        // optional; it lasts 1 hour, 1 day, 7 or 30 days. Used and expired links stay listed for 30 days.
        $u = writer();
        $b = body();
        $e = event_of($u, $b['id'] ?? '');
        if (!$e) fail('not_found', 404);
        if (too_many_attempts('share', 60, 60)) fail('rate_limited', 429);
        record_attempt('share');
        $hours = (int)($b['hours'] ?? 168);
        if (!in_array($hours, [1, 24, 168, 720], true)) $hours = 168;
        $token = bin2hex(random_bytes(20));
        q('DELETE FROM ' . t('inv_invites') . ' WHERE COALESCE(used_at, expires_at) < ?', [gmdate('Y-m-d H:i:s', time() - 30 * 86400)]);
        q('INSERT INTO ' . t('inv_invites') . ' (event_id, token_hash, role, label, created_at, expires_at) VALUES (?,?,?,?,?,?)',
            [$e['id'], hash('sha256', $token), share_role_of($b['role'] ?? ''), clean_line($b['label'] ?? '', 60) ?: null, now_utc(), gmdate('Y-m-d H:i:s', time() + $hours * 3600)]);
        send_json(['url' => app_url() . '#/cohost/' . $token] + out_share($e));

    case 'invite.remove':
        $u = writer();
        $b = body();
        $e = event_of($u, $b['id'] ?? '');
        if (!$e) fail('not_found', 404);
        q('DELETE FROM ' . t('inv_invites') . ' WHERE id = ? AND event_id = ?', [(int)($b['link'] ?? 0), $e['id']]);
        send_json(out_share($e));

    case 'invite.accept':
        // The single-use link, opened signed in: the account becomes a co-host (a higher role than the one it has, or none)
        $u = writer();
        if (too_many_attempts('invite', 30, 15)) fail('rate_limited', 429);
        db()->beginTransaction();
        $i = q('SELECT i.*, e.eid, e.user_id AS owner_id FROM ' . t('inv_invites') . ' i JOIN ' . t('inv_events') . ' e ON e.id = i.event_id AND e.deleted_at IS NULL
            WHERE i.token_hash = ? AND i.expires_at > ? AND i.used_at IS NULL FOR UPDATE', [hash('sha256', (string)(body()['token'] ?? '')), now_utc()])->fetch();
        if (!$i || mod_is_suspended('event', (int)$i['event_id'])) {
            db()->rollBack();
            record_attempt('invite');
            fail('token_invalid', 410);
        }
        if ((int)$i['owner_id'] !== (int)$u['id']) {
            $email = mb_strtolower((string)$u['email']);
            $old = q('SELECT role FROM ' . t('inv_shares') . ' WHERE event_id = ? AND email = ?', [$i['event_id'], $email])->fetchColumn();
            if (!$old || inv_rank($i['role']) > inv_rank((string)$old))
                q('INSERT INTO ' . t('inv_shares') . ' (event_id, user_id, email, role, created_by, created_at) VALUES (?,?,?,?,?,?) ON DUPLICATE KEY UPDATE role = VALUES(role), write_until = NULL, user_id = VALUES(user_id)',
                    [$i['event_id'], $u['id'], $email, $i['role'], (int)$i['owner_id'], now_utc()]);
            q('UPDATE ' . t('inv_invites') . ' SET used_by = ?, used_at = ? WHERE id = ?', [$u['id'], now_utc(), $i['id']]);
        }
        db()->commit();
        send_json(['ok' => true, 'id' => $i['eid']]);

    case 'inv.leave':
        // A co-host takes an invitation of someone else away from their list
        $u = writer();
        $e = event_by_eid(body()['id'] ?? '');
        if ($e) q('DELETE FROM ' . t('inv_shares') . ' WHERE event_id = ? AND user_id = ?', [$e['id'], $u['id']]);
        send_json(['ok' => true]);

    case 'inv.geocode':
        // Places on the map for a text (OpenStreetMap), for the hosts only: a few a minute
        $u = reader();
        $text = trim(mb_substr((string)($_GET['q'] ?? ''), 0, 300));
        if (mb_strlen($text) < 3) send_json(['ok' => true, 'places' => []]);
        if (too_many_attempts('geocode', 20, 10)) fail('rate_limited', 429);
        record_attempt('geocode');
        send_json(['ok' => true, 'places' => geocode($text, ($u['ui_lang'] ?? '') === 'it' ? 'it' : 'en')]);

    // ================================================================ guests, for the hosts

    case 'inv.guests':
        // The answers, the things to bring and the board; looking at them marks the answers as seen
        $u = reader();
        $e = event_of($u, $_GET['id'] ?? '', false, false, 'viewer');
        if (!$e) fail('not_found', 404);
        if ($e['my_role'] === 'owner') q('UPDATE ' . t('inv_events') . ' SET seen_at = ? WHERE id = ?', [now_utc(), $e['id']]);
        else q('UPDATE ' . t('inv_shares') . ' SET seen_at = ? WHERE event_id = ? AND user_id = ?', [now_utc(), $e['id'], $u['id']]); // the new answers are counted for each host
        send_json(['ok' => true, 'role' => $e['my_role']] + guests_out($e));

    case 'inv.guest.save':
        // An answer written by the hosts (somebody who answered by phone), or a change to one; the places are not checked:
        // the hosts decide. A guest that goes out of "yes" frees places for who waits
        $u = writer();
        $b = body();
        db()->beginTransaction();
        $e = event_of($u, $b['id'] ?? '', true, false, 'editor');
        if (!$e) fail('not_found', 404);
        $set = settings_of($e);
        [$answer, $name, $email, $adults, $kids, $note, $answers] = host_guest_fields($b, $set);
        $gid = valid_code($b['guest'] ?? '');
        if ($gid !== '') {
            $g = q('SELECT * FROM ' . t('inv_guests') . ' WHERE event_id = ? AND gid = ? AND deleted_at IS NULL', [$e['id'], $gid])->fetch();
            if (!$g) fail('not_found', 404);
            q('UPDATE ' . t('inv_guests') . ' SET name = ?, email = ?, answer = ?, adults = ?, kids = ?, note = ?, answers = ?, updated_at = ? WHERE id = ?', [$name, $email, $answer, $adults, $kids, $note, json_out((object)$answers), now_utc(), $g['id']]);
        } else {
            if ((int)q('SELECT COUNT(*) FROM ' . t('inv_guests') . ' WHERE event_id = ?', [$e['id']])->fetchColumn() >= MAX_GUESTS) fail('too_many_guests', 422);
            q('INSERT INTO ' . t('inv_guests') . ' (gid, event_id, name, email, answer, adults, kids, note, answers, by_host, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,1,?,?)',
                [new_code('inv_guests', 'gid'), $e['id'], $name, $email, $answer, $adults, $kids, $note, json_out((object)$answers), now_utc(), now_utc()]);
        }
        recount((int)$e['id']);
        $promoted = promote_waiting(event_by_eid($e['eid']));
        db()->commit();
        $e = event_by_eid($e['eid']);
        if ($promoted) send_to_guests($e, $promoted, fn($T, $g) => [fill($T['promo_subject'], ['title' => title_or($e, $T)]), $T['promo_title'], [fill($T['promo_body'], ['title' => title_or($e, $T)])], '']);
        send_json(['ok' => true] + guests_out($e));

    case 'inv.guest.trash':
    case 'inv.guest.restore':
    case 'inv.guest.empty_trash':
        // The trash of the guests: an answer goes there (it stops counting, what it took is free again, who waits may come
        // in), comes back with the answer it had (the places are not checked: the hosts decide), or goes for good
        $u = writer();
        $b = body();
        db()->beginTransaction();
        $e = event_of($u, $b['id'] ?? '', true, false, $r === 'inv.guest.empty_trash' ? 'owner' : 'editor');
        if (!$e) fail('not_found', 404);
        $ids = array_values(array_filter(array_map('valid_code', array_slice((array)($b['guests'] ?? []), 0, 1000))));
        $in = $ids ? ' AND gid IN (' . implode(',', array_fill(0, count($ids), '?')) . ')' : '';
        if ($r === 'inv.guest.empty_trash') q('DELETE FROM ' . t('inv_guests') . ' WHERE event_id = ? AND deleted_at IS NOT NULL', [$e['id']]);
        elseif ($ids && $r === 'inv.guest.trash') q('UPDATE ' . t('inv_guests') . " SET was_answer = answer, answer = 'trash', deleted_at = ? WHERE event_id = ? AND deleted_at IS NULL" . $in, array_merge([now_utc(), $e['id']], $ids));
        elseif ($ids) q('UPDATE ' . t('inv_guests') . " SET answer = COALESCE(was_answer, 'no'), was_answer = NULL, deleted_at = NULL WHERE event_id = ? AND deleted_at IS NOT NULL" . $in, array_merge([$e['id']], $ids));
        recount((int)$e['id']);
        $promoted = promote_waiting(event_by_eid($e['eid']));
        db()->commit();
        $e = event_by_eid($e['eid']);
        if ($promoted) send_to_guests($e, $promoted, fn($T, $g) => [fill($T['promo_subject'], ['title' => title_or($e, $T)]), $T['promo_title'], [fill($T['promo_body'], ['title' => title_or($e, $T)])], '']);
        send_json(['ok' => true] + guests_out($e));

    case 'inv.guest.delete':
        $u = writer();
        $b = body();
        db()->beginTransaction();
        $e = event_of($u, $b['id'] ?? '', true);
        if (!$e) fail('not_found', 404);
        $ids = array_values(array_filter(array_map('valid_code', array_slice((array)($b['guests'] ?? []), 0, 1000))));
        if ($ids) q('DELETE FROM ' . t('inv_guests') . ' WHERE event_id = ? AND gid IN (' . implode(',', array_fill(0, count($ids), '?')) . ')', array_merge([$e['id']], $ids));
        recount((int)$e['id']);
        $promoted = promote_waiting(event_by_eid($e['eid']));
        db()->commit();
        $e = event_by_eid($e['eid']);
        if ($promoted) send_to_guests($e, $promoted, fn($T, $g) => [fill($T['promo_subject'], ['title' => title_or($e, $T)]), $T['promo_title'], [fill($T['promo_body'], ['title' => title_or($e, $T)])], '']);
        send_json(['ok' => true] + guests_out($e));

    case 'inv.items':
        // The things to bring (or gifts), as the editor has them: [{id, label, qty, link}]
        $u = writer();
        $b = body();
        db()->beginTransaction();
        $e = event_of($u, $b['id'] ?? '', true, false, 'editor');
        if (!$e) fail('not_found', 404);
        save_items((int)$e['id'], $b['items'] ?? []);
        inv_bump((int)$e['id']);
        db()->commit();
        send_json(['ok' => true, 'items' => items_of((int)$e['id'])]);

    case 'inv.post':
        // News of the hosts on the board; with `mail` also by email to the guests who come (or might) and gave an address
        $u = writer();
        $b = body();
        $e = event_of($u, $b['id'] ?? '', false, false, 'editor');
        if (!$e) fail('not_found', 404);
        $body = multiline($b, 'body', 3000);
        if ($body === '') fail('text_required', 422);
        if ((int)q('SELECT COUNT(*) FROM ' . t('inv_posts') . ' WHERE event_id = ?', [$e['id']])->fetchColumn() >= MAX_POSTS) fail('too_many_posts', 422);
        $to = [];
        if (!empty($b['mail'])) {
            // ten news by email a day at most, for one invitation
            if ((int)q('SELECT COUNT(*) FROM ' . t('inv_posts') . ' WHERE event_id = ? AND mailed > 0 AND created_at > ?', [$e['id'], gmdate('Y-m-d H:i:s', time() - 86400)])->fetchColumn() >= 10) fail('rate_limited', 429);
            $to = q('SELECT * FROM ' . t('inv_guests') . " WHERE event_id = ? AND answer IN ('yes','maybe','wait') AND email <> '' LIMIT 1000", [$e['id']])->fetchAll();
        }
        $who = s($b, 'name', 80) ?: ($e['hosts'] !== '' ? mb_substr($e['hosts'], 0, 80) : (string)$u['name']);
        q('INSERT INTO ' . t('inv_posts') . ' (pid, event_id, host, name, body, mailed, created_at) VALUES (?,?,1,?,?,?,?)', [new_code('inv_posts', 'pid'), $e['id'], $who, $body, count($to), now_utc()]);
        if ($to) send_to_guests($e, $to, fn($T, $g) => [fill($T['news_subject'], ['title' => title_or($e, $T)]), $T['news_title'], [fill($T['news_from'], ['who' => $who])], $body]);
        send_json(['ok' => true, 'posts' => posts_of((int)$e['id']), 'mailed' => count($to)]);

    case 'inv.post.delete':
        $u = writer();
        $b = body();
        $e = event_of($u, $b['id'] ?? '', false, false, 'editor');
        if (!$e) fail('not_found', 404);
        q('DELETE FROM ' . t('inv_posts') . ' WHERE event_id = ? AND pid = ?', [$e['id'], valid_code($b['post'] ?? '')]);
        send_json(['ok' => true, 'posts' => posts_of((int)$e['id'])]);

    case 'inv.remind':
        // An email to who said "maybe" and gave an address: a new link of their own (the old one stops working), once a day
        $u = writer();
        $b = body();
        $e = event_of($u, $b['id'] ?? '', false, false, 'editor');
        if (!$e) fail('not_found', 404);
        if (event_state($e) !== 'open') fail('event_' . event_state($e), 409);
        if (too_many_attempts('remind_' . $e['eid'], 1, 60 * 20)) fail('rate_limited', 429);
        $rows = q('SELECT * FROM ' . t('inv_guests') . " WHERE event_id = ? AND answer = 'maybe' AND email <> '' LIMIT 1000", [$e['id']])->fetchAll();
        $links = [];
        foreach ($rows as $g) {
            $token = bin2hex(random_bytes(24));
            q('UPDATE ' . t('inv_guests') . ' SET edit_hash = ? WHERE id = ?', [hash('sha256', $token), $g['id']]);
            $links[$g['gid']] = $token;
        }
        $set = settings_of($e);
        $lang = event_lang($e);
        $by = $set['rsvpBy'] ? when_text(gmdate('Y-m-d H:i:s', strtotime($set['rsvpBy'])), $e['tz'], $lang) : '';
        $n = send_to_guests($e, $rows, fn($T, $g) => [fill($T['remind_subject'], ['title' => title_or($e, $T)]), $T['remind_title'], [fill($T['remind_body'], ['title' => title_or($e, $T)]), $by !== '' ? fill($T['remind_by'], ['w' => $by]) : ''], ''], $links);
        if ($n) record_attempt('remind_' . $e['eid']);
        send_json(['ok' => true, 'sent' => $n]);

    case 'inv.csv':
        // The guests as a CSV file (UTF-8 with BOM, so spreadsheets read the accents): one row per answer
        $u = reader();
        $e = event_of($u, $_GET['id'] ?? '', false, false, 'viewer');
        if (!$e) fail('not_found', 404);
        $it = ($u['ui_lang'] ?? '') === 'it';
        $set = settings_of($e);
        $words = $it ? ['yes' => 'Sì', 'maybe' => 'Forse', 'no' => 'No', 'wait' => 'In attesa'] : ['yes' => 'Yes', 'maybe' => 'Maybe', 'no' => 'No', 'wait' => 'Waiting'];
        $items = items_of((int)$e['id']);
        $brings = [];
        foreach ($items as $i) foreach ($i['by'] ?? [] as $c) $brings[$c['guest']][] = ($c['qty'] > 1 ? $c['qty'] . ' × ' : '') . $i['label'];
        $name = preg_replace('/[^\p{L}\p{N} _-]+/u', '', $e['title']) ?: 'invitation';
        header('Content-Type: text/csv; charset=utf-8');
        header('Cache-Control: no-store');
        header("Content-Disposition: attachment; filename=\"savinvites.csv\"; filename*=UTF-8''" . rawurlencode(mb_substr($name, 0, 80) . '.csv'));
        $tz = valid_tz($e['tz'], 'UTC');
        $out = fopen('php://output', 'w');
        fwrite($out, "\xEF\xBB\xBF");
        $head = $it ? ['Nome', 'Email', 'Risposta', 'Adulti con lui o lei', 'Bambini', 'Persone', 'Nota', 'Porta', 'Data della risposta'] : ['Name', 'Email', 'Answer', 'Adults with them', 'Children', 'People', 'Note', 'Brings', 'Answered'];
        foreach ($set['questions'] as $qq) $head[] = $qq['title'] !== '' ? $qq['title'] : '#' . $qq['id'];
        fwrite($out, implode(',', array_map('csv_cell', $head)) . "\r\n");
        foreach (q('SELECT * FROM ' . t('inv_guests') . ' WHERE event_id = ? AND deleted_at IS NULL ORDER BY created_at, id', [$e['id']])->fetchAll() as $g) {
            $a = json_decode((string)$g['answers'], true) ?: [];
            $d = new DateTime($g['updated_at'], new DateTimeZone('UTC'));
            $d->setTimezone(new DateTimeZone($tz));
            $line = [$g['name'], $g['email'], $words[$g['answer']] ?? $g['answer'], (int)$g['adults'], (int)$g['kids'], $g['answer'] === 'yes' ? heads_of($g) : 0, (string)$g['note'], implode('; ', $brings[$g['gid']] ?? []), $d->format('Y-m-d H:i')];
            foreach ($set['questions'] as $qq) $line[] = answer_text($qq, $a);
            fwrite($out, implode(',', array_map('csv_cell', $line)) . "\r\n");
        }
        fclose($out);
        exit;

    // ================================================================ the guests (anybody with the link)

    case 'pub.event':
        // An invitation to look at and answer. With `g` (the secret of a guest's link), or signed in as somebody who
        // already answered, also their answer (to change it) and what they take of the things to bring
        only('GET');
        $u = someone();
        $e = event_for_page($_GET['id'] ?? '', $u);
        $mine = guest_by_token($e, $_GET['g'] ?? '') ?? guest_of_user($e, $u);
        $x = public_event($e);
        $x['isHost'] = is_host($u, $e);
        $x['suspended'] = mod_is_suspended('event', (int)$e['id']); // only a host or a master gets here then
        if ($mine && $x['items'] && settings_of($e)['bringHide']) $x['items'] = items_of((int)$e['id'], false, (int)$mine['id']);
        elseif ($mine && $x['items']) $x['items'] = items_of((int)$e['id'], true, (int)$mine['id']);
        send_json(['ok' => true, 'event' => $x, 'me' => $u ? ['name' => $u['name'], 'email' => $u['email']] : null, 'mine' => $mine ? out_mine($mine) : null]);

    case 'pub.rsvp':
        // The answer of a guest: yes, maybe or no, with who comes with them. No account needed. With `g` it changes the
        // answer given with that link; signed in, the one given with the account. The places are checked here
        only('POST');
        $b = body();
        $u = someone();
        if ($u) require_csrf($u); // signed in: the answer may carry the account, so a page elsewhere cannot send it
        $e = event_for_page($b['id'] ?? '', $u);
        // the hidden field of the page: only machines fill it in. They are told it went well
        if (s($b, 'website', 100) !== '') send_json(['ok' => true, 'answer' => 'yes']);
        if (too_many_attempts('rsvp', 30, 10)) fail('rate_limited', 429);
        $set = settings_of($e);
        // a cancelled, past or closed invitation says so before anything is checked
        if (in_array(event_state($e, $set), ['cancelled', 'past', 'closed'], true)) fail('event_' . event_state($e, $set), 409);
        $answer = in_array($b['answer'] ?? '', ['yes', 'maybe', 'no'], true) ? $b['answer'] : '';
        if ($answer === '' || ($answer === 'maybe' && !$set['maybe'])) answer_fail('answer_pick', '_answer');
        $name = s($b, 'name', 80);
        if (mb_strlen($name) < 1) answer_fail('answer_name', '_name');
        $email = mb_strtolower(s($b, 'email', 190));
        if ($set['askEmail'] === 'none') $email = '';
        if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) answer_fail('answer_email', '_email');
        if ($email === '' && $set['askEmail'] === 'required') answer_fail('answer_email', '_email');
        $adults = $answer === 'no' ? 0 : max(0, min($set['adults'], (int)($b['adults'] ?? 0)));
        $kids = $answer === 'no' ? 0 : max(0, min($set['kids'], (int)($b['kids'] ?? 0)));
        $note = $set['note'] ? multiline($b, 'note', 1000) : '';
        $answers = clean_answers($set['questions'], $b['answers'] ?? [], $answer);
        db()->beginTransaction();
        $e = q('SELECT * FROM ' . t('inv_events') . ' WHERE id = ? FOR UPDATE', [$e['id']])->fetch();
        $old = guest_by_token($e, $b['g'] ?? '', true) ?? guest_of_user($e, $u, true);
        $state = event_state($e, $set);
        if ($state === 'draft' && !is_host($u, $e)) fail('not_found', 404);
        if ($state !== 'open' && $state !== 'draft' && !($old && $state === 'full')) fail('event_' . $state, 409);
        // the places: who says yes takes 1 + the people with them, out of what the others left
        $heads = 1 + $adults + $kids;
        if ($answer === 'yes' && $set['capacity']) {
            $others = (int)q('SELECT COALESCE(SUM(1 + adults + kids), 0) FROM ' . t('inv_guests') . " WHERE event_id = ? AND answer = 'yes'" . ($old ? ' AND id <> ?' : ''), $old ? [$e['id'], $old['id']] : [$e['id']])->fetchColumn();
            // a guest already in keeps their place: asking for more people than there is room for is refused, not
            // moved to the waiting list; a newcomer who does not fit waits (or is refused without a waiting list)
            if ($others + $heads > $set['capacity']) {
                if ($old && $old['answer'] === 'yes') fail('no_room_more', 409);
                if (!$set['waitlist']) fail('event_full', 409);
                $answer = 'wait';
            }
        }
        $token = null;
        if ($old) {
            // a link that works: the one used, or a new one when the answer was found by the account
            $token = is_string($b['g'] ?? null) && preg_match('/^[a-f0-9]{48}$/', $b['g']) && $old['edit_hash'] === hash('sha256', $b['g']) ? $b['g'] : bin2hex(random_bytes(24));
            q('UPDATE ' . t('inv_guests') . ' SET name = ?, email = ?, answer = ?, adults = ?, kids = ?, note = ?, answers = ?, edit_hash = ?, user_id = COALESCE(user_id, ?), updated_at = ? WHERE id = ?',
                [$name, $email, $answer, $adults, $kids, $note, json_out((object)$answers), hash('sha256', $token), $u ? $u['id'] : null, now_utc(), $old['id']]);
            $gid = $old['gid'];
            if ($answer === 'no') q('DELETE FROM ' . t('inv_claims') . ' WHERE guest_id = ?', [$old['id']]); // who does not come brings nothing
        } else {
            $token = bin2hex(random_bytes(24));
            $gid = new_code('inv_guests', 'gid');
            q('INSERT INTO ' . t('inv_guests') . ' (gid, event_id, user_id, name, email, answer, adults, kids, note, answers, edit_hash, ip_hash, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
                [$gid, $e['id'], $u ? $u['id'] : null, $name, $email, $answer, $adults, $kids, $note, json_out((object)$answers), hash('sha256', $token), hash('sha256', client_ip() . '|' . gmdate('Y-m-d') . '|' . $e['eid']), now_utc(), now_utc()]);
        }
        recount((int)$e['id']);
        $promoted = $old && $old['answer'] === 'yes' && $answer !== 'yes' ? promote_waiting($e) : [];
        record_attempt('rsvp');
        db()->commit();
        $e = event_by_eid($e['eid']);
        $g = q('SELECT * FROM ' . t('inv_guests') . ' WHERE gid = ?', [$gid])->fetch();
        // emails: to the guest (their answer and their link, the first time or when the answer changes), to the hosts (one
        // per answer, at most 50 a day for one invitation), to who took a freed place
        if (!$old || $old['answer'] !== $g['answer'] || $old['email'] !== $g['email']) send_guest_answer($e, $g, guest_link($e['eid'], $token));
        if ($set['notify'] && (!$old || $old['answer'] !== $g['answer'])) {
            $today = (int)q('SELECT COUNT(*) FROM ' . t('inv_guests') . ' WHERE event_id = ? AND updated_at > ?', [$e['id'], gmdate('Y-m-d H:i:s', time() - 86400)])->fetchColumn();
            $owner = user_row((int)$e['user_id']);
            if ($today <= 50 && $owner && !empty($owner['email_verified_at']) && !is_host($u, $e)) send_host_notice($owner, $e, $g);
        }
        if ($promoted) send_to_guests($e, $promoted, fn($T, $x) => [fill($T['promo_subject'], ['title' => title_or($e, $T)]), $T['promo_title'], [fill($T['promo_body'], ['title' => title_or($e, $T)])], '']);
        send_json(['ok' => true, 'answer' => $g['answer'], 'token' => $token, 'changed' => (bool)$old, 'mine' => out_mine($g), 'event' => public_event($e)]);

    case 'pub.claim':
        // A guest who comes (or might) takes some of a thing to bring: qty 0 gives it back
        only('POST');
        $b = body();
        $u = someone();
        if ($u) require_csrf($u);
        $e = event_for_page($b['id'] ?? '', $u);
        $set = settings_of($e);
        if (!$set['bring']) fail('forbidden', 403);
        if (in_array(event_state($e, $set), ['cancelled', 'past'], true)) fail('event_' . event_state($e, $set), 409);
        db()->beginTransaction();
        $g = guest_by_token($e, $b['g'] ?? '', true) ?? guest_of_user($e, $u, true);
        if (!$g) fail('answer_first', 403);
        if ($g['answer'] === 'no') fail('answer_first', 403);
        $item = q('SELECT * FROM ' . t('inv_items') . ' WHERE event_id = ? AND iid = ? FOR UPDATE', [$e['id'], valid_code($b['item'] ?? '')])->fetch();
        if (!$item) fail('not_found', 404);
        $qty = max(0, min(999, (int)($b['qty'] ?? 1)));
        // what guests in the trash had taken is free again
        $others = (int)q('SELECT COALESCE(SUM(c.qty), 0) FROM ' . t('inv_claims') . ' c JOIN ' . t('inv_guests') . ' g ON g.id = c.guest_id AND g.deleted_at IS NULL WHERE c.item_id = ? AND c.guest_id <> ?', [$item['id'], $g['id']])->fetchColumn();
        if ($others + $qty > (int)$item['qty']) fail('item_taken', 409);
        if ($qty) q('INSERT INTO ' . t('inv_claims') . ' (item_id, guest_id, qty, created_at) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE qty = VALUES(qty)', [$item['id'], $g['id'], $qty, now_utc()]);
        else q('DELETE FROM ' . t('inv_claims') . ' WHERE item_id = ? AND guest_id = ?', [$item['id'], $g['id']]);
        db()->commit();
        send_json(['ok' => true, 'items' => items_of((int)$e['id'], !$set['bringHide'], (int)$g['id'])]);

    case 'pub.post':
        // A message of a guest on the board (when the hosts allow it): only who answered, with the name of their answer
        only('POST');
        $b = body();
        $u = someone();
        if ($u) require_csrf($u);
        $e = event_for_page($b['id'] ?? '', $u);
        if (s($b, 'website', 100) !== '') send_json(['ok' => true, 'posts' => []]);
        if (!settings_of($e)['board']) fail('forbidden', 403);
        if (event_state($e) === 'cancelled') fail('event_cancelled', 409);
        $g = guest_by_token($e, $b['g'] ?? '') ?? guest_of_user($e, $u);
        if (!$g) fail('answer_first', 403);
        $body = multiline($b, 'body', 1000);
        if ($body === '') fail('text_required', 422);
        if (too_many_attempts('post', 10, 10)) fail('rate_limited', 429);
        if ((int)q('SELECT COUNT(*) FROM ' . t('inv_posts') . ' WHERE event_id = ?', [$e['id']])->fetchColumn() >= MAX_POSTS) fail('too_many_posts', 422);
        record_attempt('post');
        q('INSERT INTO ' . t('inv_posts') . ' (pid, event_id, guest_id, host, name, body, ip_hash, created_at) VALUES (?,?,?,0,?,?,?,?)',
            [new_code('inv_posts', 'pid'), $e['id'], $g['id'], $g['name'], $body, hash('sha256', client_ip() . '|' . gmdate('Y-m-d') . '|' . $e['eid']), now_utc()]);
        send_json(['ok' => true, 'posts' => posts_of((int)$e['id'])]);

    case 'pub.post.delete':
        // A guest takes back a message of their own
        only('POST');
        $b = body();
        $u = someone();
        if ($u) require_csrf($u);
        $e = event_for_page($b['id'] ?? '', $u);
        $g = guest_by_token($e, $b['g'] ?? '') ?? guest_of_user($e, $u);
        if (!$g) fail('forbidden', 403);
        q('DELETE FROM ' . t('inv_posts') . ' WHERE event_id = ? AND pid = ? AND guest_id = ?', [$e['id'], valid_code($b['post'] ?? ''), $g['id']]);
        send_json(['ok' => true, 'posts' => posts_of((int)$e['id'])]);

    case 'pub.ics':
        // The event for any calendar (an .ics file)
        only('GET');
        $e = event_for_page($_GET['id'] ?? '', someone());
        if (!$e['starts_at']) fail('not_found', 404);
        $name = preg_replace('/[^\p{L}\p{N} _-]+/u', '', $e['title']) ?: 'invitation';
        header('Content-Type: text/calendar; charset=utf-8');
        header('Cache-Control: no-store');
        header("Content-Disposition: attachment; filename=\"invitation.ics\"; filename*=UTF-8''" . rawurlencode(mb_substr($name, 0, 80) . '.ics'));
        echo event_ics($e, share_link($e['eid']));
        exit;

    case 'pub.cover':
        // The picture of a published invitation, as an image (the previews of chats and social networks read it)
        only('GET');
        $e = event_by_eid($_GET['id'] ?? '');
        if ($e && mod_is_suspended('event', (int)$e['id'])) $e = null; // a suspended invitation shows nothing in previews either
        $th = $e && $e['status'] !== 'draft' ? theme_of($e) : null;
        if (!$th || !preg_match('#^data:(image/(?:png|jpeg|webp));base64,(.+)$#', $th['cover'], $m)) fail('not_found', 404);
        header_remove('Cache-Control');
        header('Content-Type: ' . $m[1]);
        header('Cache-Control: public, max-age=3600');
        echo base64_decode($m[2]);
        exit;

    default:
        fail('not_found', 404);
}
