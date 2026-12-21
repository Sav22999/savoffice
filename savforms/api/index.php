<?php
/**
 * SavForms — JSON API.  api/index.php?r=<action>
 *
 * Accounts:     the ones of SavSchedules (same users, same session): auth.config, auth.me, auth.register, auth.login
 *               (and the routes of ../identity/identity.php), auth.resend, auth.verify, auth.logout, auth.password, auth.forgot,
 *               auth.reset, auth.profile, auth.export, auth.delete
 * Forms:        forms.init, forms.prefs, forms.list, forms.get, forms.create, forms.save, forms.duplicate, forms.trash,
 *               forms.restore, forms.delete, forms.empty_trash, forms.export, forms.import, forms.mark (star, archive),
 *               forms.leave (a form shared with me out of my list)
 * Together:     forms.sync (the own changes as operations, those of the others since a revision, who is there: see
 *               lib/collab.php; forms.save sends whole parts and is turned into operations too)
 * Sharing:      share.get, share.add, share.role, share.until, share.window, share.remove, share.link (the link for
 *               collaborators: off, viewer, commenter, editor; renew: a new key), invite.create, invite.remove,
 *               invite.accept, link.open (the owner only, except the last two). Roles: viewer (the form and its answers, to
 *               look at), commenter (also comments), editor (changes the form, manages the answers), owner (also shares,
 *               trashes, deletes)
 * Comments:     comment.list, comment.add, comment.edit, comment.delete, comment.resolve: the people who work on the form
 *               only (never who answers it); forms.sync gives their stamp, so new ones arrive by themselves
 * Answers:      forms.summary (the charts), forms.answers (one by one), forms.answers.delete, forms.csv
 * Answering:    pub.form, pub.submit, pub.summary (no account needed, unless the form asks for one)
 * Reports:      report.add {kind: 'form', id} (anyone who has the link), master.reports, master.report, master.suspend: the
 *               shared moderation of SavOffice (mod_route() of ../../identity/moderation.php); a suspended form takes no
 *               answers and shows to nobody but its owner (who reads why) and the masters: its collaborators lose access
 *
 * Every POST of a signed-in user needs the X-CSRF-Token header (given at sign-in). The deadlines of the forms show in
 * SavCalendar, which reads these tables itself (savcalendar/lib/cal.php, form_items()).
 *
 * SavOffice Admin: master.overview, the numbers of the app (accounts, and how many of its things: never their content),
 * for the masters (master_emails) only; Settings of /admin/ asks it.
 */

declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/include/maintenance-gate.php'; // SavOffice in maintenance: its page, before anything else

require __DIR__ . '/../lib/bootstrap.php';
require __DIR__ . '/../lib/forms.php';
require __DIR__ . '/../lib/collab.php';

header('X-Robots-Tag: noindex');
set_exception_handler(function (Throwable $e) {
    if ($e->getMessage() === 'not_installed') fail('not_installed', 503);
    if (db_in_transaction()) db()->rollBack();
    error_log('SavForms API: ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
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
const SPACE_APP = 'savforms';

/** What a person keeps in SavForms: forms and their answers. It counts in their space of SavOffice. */
function space_bytes(array $u): int
{
    $q = function (string $sql) use ($u): int { $st = db()->prepare($sql); $st->execute([$u['id']]); return (int)$st->fetchColumn(); };
    return $q('SELECT COALESCE(SUM(COALESCE(LENGTH(descr),0) + COALESCE(LENGTH(content),0) + COALESCE(LENGTH(theme),0) + COALESCE(LENGTH(settings),0)),0) FROM ' . t('form_forms') . ' WHERE user_id = ?')
        + $q('SELECT COALESCE(SUM(COALESCE(LENGTH(r.answers),0)),0) FROM ' . t('form_responses') . ' r JOIN ' . t('form_forms') . ' f ON f.id = r.form_id WHERE f.user_id = ?');
}

/**
 * What this app keeps for the person, listed in SavDrive (a folder of the app in My drive): its folders and its
 * items with the address that opens them here ({@see savspace_catalog_save} in ../savdrive/lib/space.php).
 */
function office_catalog(array $u): array
{
    $all = function (string $sql, array $args = []) use ($u): array { $st = db()->prepare($sql); $st->execute($args ?: [$u['id']]); return $st->fetchAll(); };
    return ['folders' => [], 'items' => array_map(fn($f) => [$f['fid'], $f['title'], null, (int)$f['bytes'], $f['updated_at'], '#/e/' . $f['fid']],
        $all('SELECT f.fid, f.title, f.updated_at, COALESCE(LENGTH(f.descr),0) + COALESCE(LENGTH(f.content),0) + COALESCE(LENGTH(f.theme),0) + COALESCE(LENGTH(f.settings),0)
            + (SELECT COALESCE(SUM(LENGTH(r.answers)),0) FROM ' . t('form_responses') . ' r WHERE r.form_id = f.id) bytes FROM ' . t('form_forms') . ' f WHERE f.user_id = ? AND f.deleted_at IS NULL ORDER BY f.updated_at DESC LIMIT 3000'))];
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
    claim_form_shares(user_row($uid));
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
    'name' => 'SavForms', 'cookie' => 'savforms', 'lang' => fn() => identity_lang(),
    'fail' => function (string $code, int $http): void {
        fail($code, $http);
    },
    'accepted' => fn(array $b) => !empty($b['acceptTerms']),
    'create' => fn(array $who, array $b) => new_user($who['name'] ?: explode('@', $who['email'])[0], $who['email'], '', null, ui_lang($b)),
    'after' => function (int $uid, array $b): void {
        claim_form_shares(user_row($uid));
    },
    'writer' => fn() => writer(),
]);
identity_route($r);

// Reports of a form (anyone with its link) and their review by the masters: the same routes in every app
require_once dirname(__DIR__, 2) . '/identity/moderation.php';
mod_setup('savforms', 'form_');
mod_route($r, [
    'kinds' => ['form'],
    'find' => function (array $b, ?array $u): ?array {
        $f = form_by_fid($b['id'] ?? '');
        return $f ? ['kind' => 'form', 'id' => (int)$f['id'], 'token' => null, 'owner_id' => (int)$f['user_id']] : null;
    },
    'describe' => function (array $x): ?array {
        $f = q('SELECT fid, title FROM ' . t('form_forms') . ' WHERE id = ? AND deleted_at IS NULL', [(int)$x['content_id']])->fetch();
        return $f ? ['title' => $f['title'] !== '' ? $f['title'] : $f['fid'], 'look' => '/savforms/#/f/' . $f['fid']] : null;
    },
    'owner' => fn(string $k, int $id) => ($o = q('SELECT user_id FROM ' . t('form_forms') . ' WHERE id = ?', [$id])->fetchColumn()) !== false ? (int)$o : null,
]);

/** The id of a browser (12 hex digits), for its own changes and its presence. */
function client_id($v): string
{
    return is_string($v) && preg_match('/^[a-f0-9]{12}$/', $v) ? $v : '';
}

/** A form of the editor with what the person may do and their own marks: role, mine, owner, starred (theirs). */
function out_mine(array $f, string $role, array $u): array
{
    $x = out_form($f) + ['role' => $role, 'mine' => $role === 'owner'];
    if ($role !== 'owner') {
        $x['owner'] = (string)q('SELECT name FROM ' . t('users') . ' WHERE id = ?', [$f['user_id']])->fetchColumn();
        $x['starred'] = (bool)q('SELECT starred FROM ' . t('form_visits') . ' WHERE form_id = ? AND user_id = ?', [$f['id'], $u['id']])->fetchColumn();
        $x['archived'] = false;
        $x['inCalendar'] = false;
        unset($x['suspended']);
    } else $x['people'] = share_count((int)$f['id']) + ($f['link_role'] ? 1 : 0);
    return $x;
}

/** The marks of a person on a form: the star (the owner's on the form, anyone else's their own), archived (the owner's). */
function mark_form(array $u, array $f, string $role, array $b): void
{
    if (array_key_exists('starred', $b)) {
        if ($role === 'owner') q('UPDATE ' . t('form_forms') . ' SET starred = ? WHERE id = ?', [!empty($b['starred']) ? 1 : 0, $f['id']]);
        else visit((int)$f['id'], (int)$u['id'], ['starred' => !empty($b['starred']) ? 1 : 0]);
    }
    if (array_key_exists('archived', $b) && $role === 'owner') q('UPDATE ' . t('form_forms') . ' SET archived = ? WHERE id = ?', [!empty($b['archived']) ? 1 : 0, $f['id']]);
}

/** A suspended form: only its owner and the masters see it, nobody answers it. */
function not_suspended(array $f, ?array $u, bool $look = true): void
{
    if (!mod_is_suspended('form', (int)$f['id'])) return;
    if ($look && $u && ((int)$u['id'] === (int)$f['user_id'] || is_master($u))) return;
    fail('suspended', 403);
}

switch ($r) {

    // ================================================================ SavOffice Admin

    case 'master.overview':
        // the numbers of the app for SavOffice Admin (Settings), only for the masters (master_emails): counts, never the content
        if (!is_master(require_user())) fail('forbidden', 403);
        send_json(['ok' => true] + admin_numbers(['users' => 'form_profiles', 'forms' => 'form_forms', 'responses' => 'form_responses']) + ['reports' => mod_open_count()]);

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
        // Everything SavForms keeps of the account, as one JSON file: its forms with their answers
        $u = reader();
        $p = profile($u);
        $forms = [];
        foreach (q('SELECT * FROM ' . t('form_forms') . ' WHERE user_id = ? AND deleted_at IS NULL ORDER BY id', [$u['id']])->fetchAll() as $f) {
            $x = out_form($f);
            $x['answers'] = [];
            each_response((int)$f['id'], function ($r) use (&$x) {
                $x['answers'][] = out_response($r);
            });
            $forms[] = $x;
        }
        $mine = q('SELECT f.fid, f.title, r.created_at FROM ' . t('form_responses') . ' r JOIN ' . t('form_forms') . ' f ON f.id = r.form_id WHERE r.user_id = ? ORDER BY r.id', [$u['id']])->fetchAll();
        header('Content-Disposition: attachment; filename="savforms-data.json"');
        send_json(['app' => 'SavForms', 'exported' => gmdate('c'), 'account' => ['name' => $u['name'], 'email' => $u['email'], 'created' => iso($u['created_at'])],
            'prefs' => profile_prefs($p), 'forms' => $forms, 'answeredWithAccount' => array_map(fn($r) => ['form' => $r['fid'], 'title' => $r['title'], 'when' => iso($r['created_at'])], $mine)]);

    case 'auth.delete':
        $u = writer(true);
        $b = body();
        $row = user_row($u['id']);
        if ($row['password_hash'] !== '' && !password_verify((string)($b['password'] ?? ''), $row['password_hash'])) fail('bad_password', 422);
        db()->prepare('DELETE FROM ' . t('users') . ' WHERE id = ?')->execute([$u['id']]);
        set_auth_cookie('', time() - 3600);
        send_json(['ok' => true]);


    // ================================================================ forms of the account

    case 'forms.init':
        // What the app needs to start: settings and the addresses of the other apps
        $u = reader();
        $p = profile($u, (string)($_GET['tz'] ?? 'UTC'));
        $base = rtrim(dirname(rtrim(app_url(), '/')), '/') . '/';
        send_json(['ok' => true, 'prefs' => (object)profile_prefs($p), 'calendar' => $base . 'savcalendar/', 'schedules' => $base . 'savschedules/', 'app' => app_url()]);

    case 'forms.prefs':
        $u = writer();
        profile($u);
        $p = json_out((object)(is_array(body()['prefs'] ?? null) ? body()['prefs'] : []));
        if (strlen($p) > 4000) fail('bad_request', 413);
        q('UPDATE ' . t('form_profiles') . ' SET prefs = ? WHERE user_id = ?', [$p, $u['id']]);
        send_json(['ok' => true]);

    case 'forms.list':
        // The forms of the account, the newest changed first, with how many answers came since the owner last looked; the
        // ones in the trash too (deleted: when they went there), which the app keeps apart for its Trash
        $u = reader();
        profile($u);
        form_purge((int)$u['id']); // the trash keeps a form TRASH_DAYS, then it goes for good with its answers
        claim_form_shares($u);
        $rows = q('SELECT f.*, (SELECT COUNT(*) FROM ' . t('form_responses') . ' r WHERE r.form_id = f.id AND r.created_at > COALESCE(f.seen_at, \'1970-01-01\')) AS fresh,
            (SELECT COUNT(*) FROM ' . t('form_shares') . ' s WHERE s.form_id = f.id) + IF(f.link_role IS NULL, 0, 1) AS people
            FROM ' . t('form_forms') . ' f WHERE f.user_id = ? ORDER BY f.updated_at DESC LIMIT ' . MAX_FORMS, [$u['id']])->fetchAll();
        $sus = array_flip(mod_suspended_ids('form', array_column($rows, 'id')));
        $out = array_map(fn($f) => out_brief($f, (int)$f['fresh']) + ['suspended' => isset($sus[(int)$f['id']]), 'role' => 'owner', 'mine' => true, 'people' => (int)$f['people']], $rows);
        // the forms shared with the account (by name, by a single-use link, or opened from the link for collaborators while
        // it is on), without the ones in the trash of their owner or suspended; the answers new since this person last looked
        $shared = q('SELECT f.*, o.name owner_name, s.role share_role, s.write_until, v.starred v_starred, v.link_key v_key,
            IF(v.seen_at IS NULL, 0, (SELECT COUNT(*) FROM ' . t('form_responses') . ' r WHERE r.form_id = f.id AND r.created_at > v.seen_at)) AS fresh
            FROM ' . t('form_forms') . ' f JOIN ' . t('users') . ' o ON o.id = f.user_id
            LEFT JOIN ' . t('form_shares') . ' s ON s.form_id = f.id AND s.user_id = ? LEFT JOIN ' . t('form_visits') . ' v ON v.form_id = f.id AND v.user_id = ?
            WHERE f.user_id <> ? AND f.deleted_at IS NULL AND o.status = \'active\' AND (s.id IS NOT NULL OR (f.link_role IS NOT NULL AND v.link_key = f.link_key))
            ORDER BY f.updated_at DESC LIMIT 500', [$u['id'], $u['id'], $u['id']])->fetchAll();
        $sus = array_flip(mod_suspended_ids('form', array_column($shared, 'id')));
        foreach ($shared as $f) {
            if (isset($sus[(int)$f['id']])) continue;
            $role = $f['share_role'] !== null ? write_role((string)$f['share_role'], $f['write_until']) : null;
            if ($f['link_role'] && $f['v_key'] === $f['link_key'] && ($role === null || form_role_rank((string)$f['link_role']) > form_role_rank($role))) $role = (string)$f['link_role'];
            $out[] = array_merge(out_brief($f, (int)$f['fresh']), ['starred' => (bool)$f['v_starred'], 'archived' => false, 'inCalendar' => false, 'role' => $role, 'mine' => false, 'owner' => $f['owner_name']]);
        }
        send_json(['ok' => true, 'forms' => $out]);

    case 'forms.get':
        $u = reader();
        [$f, $role] = require_form($u, $_GET['id'] ?? '');
        if ($role !== 'owner') visit((int)$f['id'], (int)$u['id'], ['opened_at' => now_utc()]);
        send_json(['ok' => true, 'form' => out_mine($f, $role, $u)]);

    case 'forms.create':
        // A new form: empty, from a model of the app, or from a .savfor file (both cleaned here like every save)
        $u = writer();
        $b = body();
        if ((int)q('SELECT COUNT(*) FROM ' . t('form_forms') . ' WHERE user_id = ?', [$u['id']])->fetchColumn() >= MAX_FORMS) fail('too_many_forms', 422);
        $items = clean_questions($b['items'] ?? []);
        $content = json_out($items);
        if (strlen($content) > MAX_FORM_BYTES) fail('too_big', 413);
        $fid = new_code('form_forms', 'fid');
        $theme = clean_theme($b['theme'] ?? ['color' => FORM_COLORS[array_rand(FORM_COLORS)]]);
        q('INSERT INTO ' . t('form_forms') . ' (fid, user_id, title, descr, content, theme, settings, accepting, tz, created_at, updated_at, seen_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
            [$fid, $u['id'], s($b, 'title', 200), multiline($b, 'descr', 5000), $content, json_out($theme), json_out(clean_settings($b['settings'] ?? [])), 1, valid_tz($b['tz'] ?? '', 'UTC'), now_utc(), now_utc(), now_utc()]);
        send_json(['ok' => true, 'form' => out_form(form_by_fid($fid))]);

    case 'forms.save':
        // Whole parts of a form (the menu of the home: rename, open or close; an older version of the app, which sent every
        // question at each save): they become operations (lib/collab.php) applied over what is there, which the people who
        // have the form open receive. starred and archived are the marks of the person (forms.mark)
        $u = writer();
        $b = body();
        $ops = ops_from_save(require_form($u, $b['id'] ?? '')[0], $b);
        db()->beginTransaction();
        [$f, $role] = require_form($u, $b['id'] ?? '', $ops ? 'editor' : 'viewer', true);
        if ($ops) {
            $ops = ops_from_save($f, $b); // again, on the form locked
            [$done, $refused, $cols] = apply_form_ops($f, $ops);
            foreach ($refused as $x) if (($x['error'] ?? '') === 'dates_order') fail('dates_order', 422);
            if ($done) save_form_ops($f, $cols, $done, '', (int)$u['id']);
        }
        db()->commit();
        mark_form($u, $f, $role, $b);
        [$f, $role] = require_form($u, $b['id'] ?? '');
        send_json(['ok' => true, 'form' => out_mine($f, $role, $u)]);

    case 'forms.mark':
        // The marks of the person on a form: the star (own forms and shared ones), archived (own forms)
        $u = writer();
        $b = body();
        [$f, $role] = require_form($u, $b['id'] ?? '');
        mark_form($u, $f, $role, $b);
        [$f, $role] = require_form($u, $b['id'] ?? '');
        send_json(['ok' => true, 'form' => out_mine($f, $role, $u)]);

    case 'forms.sync':
        // The own changes (if any) as operations, and those of the others since `rev`; who has the form open, and where.
        // Asked every few seconds while the editor is open. A browser too far behind (or after a restore) loads it again.
        only('POST');
        $u = require_user();
        require_csrf($u);
        $b = body();
        $ops = is_array($b['ops'] ?? null) ? array_values($b['ops']) : [];
        $client = client_id($b['client'] ?? '');
        if ($client === '') fail('bad_request', 422);
        $since = max(0, (int)($b['rev'] ?? 0));
        $applied = $refused = [];
        if ($ops) {
            db()->beginTransaction();
            [$f, $role] = require_form($u, $b['id'] ?? '', 'editor', true);
            $was = strlen((string)$f['content']);
            [$applied, $refused, $cols] = apply_form_ops($f, $ops);
            if ($applied) {
                // the form is in the space of its owner, also when someone else writes it
                $more = strlen((string)$f['content']) - $was;
                if ($more > 0 && !space_allows_id((int)$f['user_id'], $more)) fail('quota', 413);
                save_form_ops($f, $cols, $applied, $client, (int)$u['id']);
            }
            db()->commit();
        }
        [$f, $role] = require_form($u, $b['id'] ?? '');
        $rev = (int)$f['rev'];
        $news = $since < $rev ? q('SELECT rev, client, ops FROM ' . t('form_ops') . ' WHERE form_id = ? AND rev > ? ORDER BY rev', [$f['id'], $since])->fetchAll() : [];
        $item = valid_item_id($b['item'] ?? null) || ($b['item'] ?? '') === 'head' ? (string)$b['item'] : '';
        $people = form_presence($f, $u, $client, $item);
        $state = form_state($f);
        $info = ['state' => $state['state'], 'why' => $state['why'], 'responses' => (int)$f['responses'], 'updated' => iso($f['updated_at']), 'lastResponse' => iso($f['last_response_at']),
            'comments' => form_comments_stamp($f)]; // changed: the editor reads the comments again
        // a gap (the operations kept are fewer than the revisions missed): the browser loads the form again
        if ($since < $rev && (count($news) < $rev - $since || (int)$news[0]['rev'] !== $since + 1)) send_json(['ok' => true, 'reload' => true, 'rev' => $rev, 'applied' => $applied, 'refused' => $refused, 'role' => $role, 'people' => $people] + $info);
        $others = [];
        foreach ($news as $n) if ($n['client'] !== $client) foreach (json_decode((string)$n['ops'], true) ?: [] as $o) $others[] = $o;
        send_json(['ok' => true, 'rev' => $rev, 'ops' => $others, 'applied' => $applied, 'refused' => $refused, 'role' => $role, 'people' => $people,
            'order' => array_column(questions_of($f), 'id')] + $info);

    case 'forms.leave':
        // A form shared with me goes out of my list (and I lose the access I had by name or by the link for collaborators)
        $u = writer();
        $f = form_by_fid(body()['id'] ?? '');
        if ($f && (int)$f['user_id'] !== (int)$u['id']) {
            q('DELETE FROM ' . t('form_shares') . ' WHERE form_id = ? AND user_id = ?', [$f['id'], $u['id']]);
            q('DELETE FROM ' . t('form_visits') . ' WHERE form_id = ? AND user_id = ?', [$f['id'], $u['id']]);
        }
        send_json(['ok' => true]);

    case 'forms.duplicate':
        // A copy of the questions, look and settings (no answers), closed until it is opened again
        // (also of a form shared with me: the copy is mine)
        $u = writer();
        [$f] = require_form($u, body()['id'] ?? '');
        if ((int)q('SELECT COUNT(*) FROM ' . t('form_forms') . ' WHERE user_id = ?', [$u['id']])->fetchColumn() >= MAX_FORMS) fail('too_many_forms', 422);
        $fid = new_code('form_forms', 'fid');
        $copy = ($u['ui_lang'] ?? '') === 'it' ? ' (copia)' : ' (copy)';
        q('INSERT INTO ' . t('form_forms') . ' (fid, user_id, title, descr, content, theme, settings, accepting, tz, in_calendar, created_at, updated_at, seen_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',
            [$fid, $u['id'], mb_substr($f['title'] . $copy, 0, 200), $f['descr'], $f['content'], $f['theme'], $f['settings'], 1, $f['tz'], $f['in_calendar'], now_utc(), now_utc(), now_utc()]);
        send_json(['ok' => true, 'form' => out_form(form_by_fid($fid))]);

    case 'forms.trash':
    case 'forms.restore':
        // To the trash (its link to answer says not found, it leaves the lists, the counts, SavCalendar and SavDrive; its
        // answers are kept) and back. After TRASH_DAYS in the trash it goes for good (form_purge)
        $u = writer();
        [$f] = require_form($u, body()['id'] ?? '', 'owner', false, true);
        q('UPDATE ' . t('form_forms') . ' SET deleted_at = ? WHERE id = ?', [$r === 'forms.trash' ? now_utc() : null, $f['id']]);
        send_json(['ok' => true, 'form' => out_brief(form_of($u, $f['fid'], false, true))]);

    case 'forms.delete':
        // A form and all its answers, for good (from the trash, or right away)
        $u = writer();
        [$f] = require_form($u, body()['id'] ?? '', 'owner', false, true);
        delete_forms([$f['id']]);
        send_json(['ok' => true]);

    case 'forms.empty_trash':
        // Every form in the trash of the account, for good, with their answers
        $u = writer();
        $n = delete_forms(q('SELECT id FROM ' . t('form_forms') . ' WHERE user_id = ? AND deleted_at IS NOT NULL', [$u['id']])->fetchAll(PDO::FETCH_COLUMN));
        send_json(['ok' => true, 'deleted' => $n]);

    case 'forms.export':
        // A whole form for its .savfor file (built by the app), with its answers when asked
        $u = reader();
        [$f] = require_form($u, $_GET['id'] ?? '');
        $x = out_form($f);
        if (!empty($_GET['answers'])) {
            $x['answers'] = [];
            each_response((int)$f['id'], function ($r) use (&$x) {
                $a = out_response($r);
                unset($a['account']);
                $x['answers'][] = $a;
            });
        }
        send_json(['ok' => true, 'form' => $x]);

    case 'forms.import':
        // A .savfor (read by the app): a new form, and its answers when the file has them
        $u = writer();
        $b = body();
        $src = is_array($b['form'] ?? null) ? $b['form'] : null;
        if (!$src) fail('bad_file', 422);
        if ((int)q('SELECT COUNT(*) FROM ' . t('form_forms') . ' WHERE user_id = ?', [$u['id']])->fetchColumn() >= MAX_FORMS) fail('too_many_forms', 422);
        $items = clean_questions($src['items'] ?? []);
        $content = json_out($items);
        if (strlen($content) > MAX_FORM_BYTES) fail('too_big', 413);
        db()->beginTransaction();
        $fid = new_code('form_forms', 'fid');
        q('INSERT INTO ' . t('form_forms') . ' (fid, user_id, title, descr, content, theme, settings, accepting, tz, created_at, updated_at, seen_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
            [$fid, $u['id'], clean_line($src['title'] ?? '', 200), clean_text($src['descr'] ?? '', 5000), $content, json_out(clean_theme($src['theme'] ?? [])), json_out(clean_settings($src['settings'] ?? [])), 0,
                valid_tz($src['tz'] ?? '', valid_tz($b['tz'] ?? '', 'UTC')), now_utc(), now_utc(), now_utc()]);
        $f = form_by_fid($fid);
        $n = 0;
        if (!empty($b['withAnswers']) && is_array($src['answers'] ?? null)) {
            $set = settings_of($f);
            foreach (array_slice($src['answers'], 0, MAX_RESPONSES) as $r) {
                if (!is_array($r)) continue;
                // the answers of a file are checked like new ones, only without "required": a wrong one is left out
                $a = clean_answers($items, is_array($r['answers'] ?? null) ? $r['answers'] : [], true);
                [$sc, $mx] = $set['quiz'] ? score_of($items, $a) : [null, null];
                $when = utc_time($r['created'] ?? '') ?? now_utc();
                q('INSERT INTO ' . t('form_responses') . ' (rid, form_id, name, email, answers, score, max_score, seconds, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)',
                    [new_code('form_responses', 'rid'), $f['id'], clean_line($r['name'] ?? '', 80), clean_line($r['email'] ?? '', 190), json_out((object)$a), $mx ? $sc : null, $mx ?: null,
                        isset($r['seconds']) ? max(0, min(864000, (int)$r['seconds'])) : null, $when, utc_time($r['updated'] ?? '') ?? $when]);
                $n++;
            }
            recount((int)$f['id']);
        }
        db()->commit();
        send_json(['ok' => true, 'form' => out_form(form_by_fid($fid)), 'answers' => $n]);

    // ================================================================ answers, for the owner and the people the form is shared with

    case 'forms.summary':
        // The charts of the answers (see summarize()); looking at them marks the answers as seen (by each person)
        $u = reader();
        [$f, $role] = require_form($u, $_GET['id'] ?? '');
        if ($role === 'owner') q('UPDATE ' . t('form_forms') . ' SET seen_at = ? WHERE id = ?', [now_utc(), $f['id']]);
        else visit((int)$f['id'], (int)$u['id'], ['seen_at' => now_utc()]);
        send_json(['ok' => true, 'form' => out_mine($f, $role, $u), 'summary' => summarize($f)]);

    case 'forms.answers':
        // The answers one by one, the newest first: `offset`, `limit` (at most 100), `q` (a text found in them)
        $u = reader();
        [$f] = require_form($u, $_GET['id'] ?? '');
        $limit = max(1, min(100, (int)($_GET['limit'] ?? 20)));
        $offset = max(0, (int)($_GET['offset'] ?? 0));
        $where = 'form_id = ?';
        $args = [$f['id']];
        $find = trim((string)($_GET['q'] ?? ''));
        if ($find !== '') {
            $where .= ' AND (answers LIKE ? OR email LIKE ? OR name LIKE ?)';
            $like = '%' . str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], mb_substr($find, 0, 100)) . '%';
            array_push($args, $like, $like, $like);
        }
        $total = (int)q('SELECT COUNT(*) FROM ' . t('form_responses') . " WHERE $where", $args)->fetchColumn();
        $rows = q('SELECT * FROM ' . t('form_responses') . " WHERE $where ORDER BY created_at DESC, id DESC LIMIT $limit OFFSET $offset", $args)->fetchAll();
        send_json(['ok' => true, 'total' => $total, 'answers' => array_map('out_response', $rows)]);

    case 'forms.answers.delete':
        // Some answers (ids), or all of them (all: true), for good: who can change the form
        $u = writer();
        $b = body();
        [$f] = require_form($u, $b['id'] ?? '', 'editor');
        if (!empty($b['all'])) $n = q('DELETE FROM ' . t('form_responses') . ' WHERE form_id = ?', [$f['id']])->rowCount();
        else {
            $ids = array_values(array_filter(array_map('valid_code', array_slice((array)($b['ids'] ?? []), 0, 1000))));
            $n = $ids ? q('DELETE FROM ' . t('form_responses') . ' WHERE form_id = ? AND rid IN (' . implode(',', array_fill(0, count($ids), '?')) . ')', array_merge([$f['id']], $ids))->rowCount() : 0;
        }
        recount((int)$f['id']);
        send_json(['ok' => true, 'removed' => $n]);

    case 'forms.csv':
        // All the answers as a CSV file (UTF-8 with BOM, so spreadsheets read the accents): one row per answer
        $u = reader();
        [$f] = require_form($u, $_GET['id'] ?? '');
        $it = ($u['ui_lang'] ?? '') === 'it';
        $set = settings_of($f);
        $cols = csv_columns(questions_of($f));
        $name = preg_replace('/[^\p{L}\p{N} _-]+/u', '', $f['title']) ?: 'form';
        header('Content-Type: text/csv; charset=utf-8');
        header('Cache-Control: no-store');
        header("Content-Disposition: attachment; filename=\"savforms.csv\"; filename*=UTF-8''" . rawurlencode(mb_substr($name, 0, 80) . '.csv'));
        $tz = valid_tz($f['tz'], 'UTC');
        $out = fopen('php://output', 'w');
        fwrite($out, "\xEF\xBB\xBF");
        $head = [$it ? 'Data e ora' : 'Timestamp'];
        if ($set['collectEmail'] !== 'none') array_push($head, $it ? 'Nome' : 'Name', 'Email');
        if ($set['quiz']) $head[] = $it ? 'Punteggio' : 'Score';
        foreach ($cols as $c) $head[] = $c[0];
        fwrite($out, implode(',', array_map('csv_cell', $head)) . "\r\n");
        each_response((int)$f['id'], function ($r) use ($out, $cols, $set, $tz) {
            $a = json_decode((string)$r['answers'], true) ?: [];
            $d = new DateTime($r['created_at'], new DateTimeZone('UTC'));
            $d->setTimezone(new DateTimeZone($tz));
            $line = [$d->format('Y-m-d H:i:s')];
            if ($set['collectEmail'] !== 'none') array_push($line, $r['name'], $r['email']);
            if ($set['quiz']) $line[] = $r['score'] !== null ? rtrim(rtrim((string)$r['score'], '0'), '.') . '/' . rtrim(rtrim((string)$r['max_score'], '0'), '.') : '';
            foreach ($cols as $c) $line[] = $c[1]($a);
            fwrite($out, implode(',', array_map('csv_cell', $line)) . "\r\n");
        });
        fclose($out);
        exit;

    // ================================================================ comments (as in SavPresentations)
    // the people who work on the form: everybody who can open it reads them; Comment and Write add them and answer;
    // their writer edits them; the writer of a thread and Write resolve it; the writer and the owner delete them

    case 'comment.list':
        $u = reader();
        [$f] = require_form($u, $_GET['id'] ?? '');
        send_json(['ok' => true, 'comments' => form_comments($f), 'stamp' => form_comments_stamp($f)]);

    case 'comment.add':
        // on a question (a: its id) or on the whole form (a: ''), or a reply (parent: the thread)
        $u = writer();
        $b = body();
        [$f] = require_form($u, $b['id'] ?? '', 'commenter');
        if (too_many_attempts('comment', 60, 10)) fail('rate_limited', 429);
        $text = form_comment_text($b);
        if ($text === '') fail('text_required', 422);
        $parent = null;
        $starter = 0;
        $anchor = '';
        if (!empty($b['parent'])) {
            $th = q('SELECT id, user_id, anchor FROM ' . t('form_comments') . ' WHERE id = ? AND form_id = ? AND parent_id IS NULL', [(int)$b['parent'], $f['id']])->fetch();
            if (!$th) fail('comment_not_found', 404);
            [$parent, $starter, $anchor] = [(int)$th['id'], (int)$th['user_id'], (string)$th['anchor']];
        } elseif (is_string($b['a'] ?? null) && preg_match('/^[A-Za-z0-9_-]{1,24}$/', $b['a'])) $anchor = $b['a'];
        if ((int)q('SELECT COUNT(*) FROM ' . t('form_comments') . ' WHERE form_id = ?', [$f['id']])->fetchColumn() >= 2000) fail('too_many_comments', 422);
        record_attempt('comment');
        q('INSERT INTO ' . t('form_comments') . ' (form_id, parent_id, user_id, anchor, body, created_at) VALUES (?,?,?,?,?,?)', [$f['id'], $parent, $u['id'], $anchor, $text, now_utc()]);
        $cid = (int)db()->lastInsertId();
        form_comment_mail($f, $u, $text, $starter, $anchor);
        send_json(['ok' => true, 'id' => $cid, 'comments' => form_comments($f), 'stamp' => form_comments_stamp($f)]);

    case 'comment.edit':
    case 'comment.delete':
    case 'comment.resolve':
        $u = writer();
        $b = body();
        [$f, $role] = require_form($u, $b['id'] ?? '', 'commenter');
        $c = q('SELECT * FROM ' . t('form_comments') . ' WHERE id = ? AND form_id = ?', [(int)($b['cid'] ?? 0), $f['id']])->fetch();
        if (!$c) fail('comment_not_found', 404);
        $own = (int)$c['user_id'] === (int)$u['id'];
        if ($r === 'comment.edit') {
            if (!$own) fail('forbidden', 403);
            $text = form_comment_text($b);
            if ($text === '') fail('text_required', 422);
            q('UPDATE ' . t('form_comments') . ' SET body = ?, edited_at = ? WHERE id = ?', [$text, now_utc(), $c['id']]);
        } elseif ($r === 'comment.delete') {
            if (!$own && $role !== 'owner') fail('forbidden', 403);
            q('DELETE FROM ' . t('form_comments') . ' WHERE id = ?', [$c['id']]);
        } else {
            if ($c['parent_id'] !== null) fail('bad_request', 422);
            if (!$own && form_role_rank($role) < form_role_rank('editor')) fail('forbidden', 403);
            q('UPDATE ' . t('form_comments') . ' SET resolved_at = ? WHERE id = ?', [empty($b['on']) ? null : now_utc(), $c['id']]);
        }
        send_json(['ok' => true, 'comments' => form_comments($f), 'stamp' => form_comments_stamp($f)]);

    // ================================================================ sharing with people (the owner), as in SavDocuments

    case 'share.get':
        $u = reader();
        [$f] = require_form($u, $_GET['id'] ?? '', 'owner');
        send_json(out_share($f));

    case 'share.add':
        // By email, with a role; writing until a time (editors); on a schedule: from a time (the person waits, the email
        // leaves at the start) and/or until a time
        $u = writer();
        [$f] = require_form($u, body()['id'] ?? '', 'owner');
        if (too_many_attempts('share', 60, 60)) fail('rate_limited', 429);
        $b = body();
        $email = mb_strtolower(s($b, 'email', 190));
        valid_email($email);
        $role = share_role($b['role'] ?? '');
        $until = $role === 'editor' ? clean_until($b['until'] ?? '') : null;
        [$starts, $ends] = share_window($b);
        if ($email === mb_strtolower((string)$u['email'])) fail('share_self', 422);
        if (share_count((int)$f['id']) >= MAX_PEOPLE) fail('too_many_people', 422);
        record_attempt('share');
        if ($starts !== null) {
            // who already has access keeps it as it is: their end can be changed, a start to come would take it away now
            if (q('SELECT 1 FROM ' . t('form_shares') . ' WHERE form_id = ? AND email = ?', [$f['id'], $email])->fetchColumn()) fail('already_shared', 409);
            share_plan_put(t('form_share_plans'), (string)$f['id'], $email, $role, $until ? ['until' => $until] : null, !empty($b['notify']), $starts, $ends, (int)$u['id']);
        } else grant_form_share($f, $u, $email, $role, $until, $ends, !empty($b['notify']));
        send_json(out_share($f));

    case 'share.role':
        // another permission: an end of the writing set before no longer holds
        $u = writer();
        [$f] = require_form($u, body()['id'] ?? '', 'owner');
        $b = body();
        if (!empty($b['plan'])) share_plan_role(t('form_share_plans'), (string)$f['id'], (int)($b['person'] ?? 0), share_role($b['role'] ?? ''), []);
        else q('UPDATE ' . t('form_shares') . ' SET role = ?, write_until = NULL WHERE id = ? AND form_id = ?', [share_role($b['role'] ?? ''), (int)($b['person'] ?? 0), $f['id']]);
        send_json(out_share($f));

    case 'share.until':
        // Writing for a time: the end of the writing of a person who can write ('' = no end)
        $u = writer();
        [$f] = require_form($u, body()['id'] ?? '', 'owner');
        $b = body();
        $until = clean_until($b['until'] ?? '');
        if (!empty($b['plan'])) {
            $p = share_plan_get(t('form_share_plans'), (string)$f['id'], (int)($b['person'] ?? 0));
            if ($p && $p['role'] === 'editor') share_plan_role(t('form_share_plans'), (string)$f['id'], (int)$p['id'], 'editor', $until ? ['until' => $until] : []);
        } else q('UPDATE ' . t('form_shares') . ' SET write_until = ? WHERE id = ? AND form_id = ? AND role = \'editor\'', [$until, (int)($b['person'] ?? 0), $f['id']]);
        send_json(out_share($f));

    case 'share.window':
        // Access on a schedule: {person, plan, starts, ends}. For who waits, a start now gives the access at once (email
        // included, if chosen); for who is in, only the end ('' = no end)
        $u = writer();
        [$f] = require_form($u, body()['id'] ?? '', 'owner');
        $b = body();
        [$starts, $ends] = share_window($b);
        if (!empty($b['plan'])) share_plan_window(t('form_share_plans'), (string)$f['id'], (int)($b['person'] ?? 0), $starts, $ends, 'grant_form_planned');
        else q('UPDATE ' . t('form_shares') . ' SET ends_at = ? WHERE id = ? AND form_id = ?', [$ends, (int)($b['person'] ?? 0), $f['id']]);
        send_json(out_share($f));

    case 'share.remove':
        $u = writer();
        [$f] = require_form($u, body()['id'] ?? '', 'owner');
        $b = body();
        if (!empty($b['plan'])) share_plan_remove(t('form_share_plans'), (string)$f['id'], (int)($b['person'] ?? 0));
        else q('DELETE FROM ' . t('form_shares') . ' WHERE id = ? AND form_id = ?', [(int)($b['person'] ?? 0), $f['id']]);
        send_json(out_share($f));

    case 'share.link':
        // The link for collaborators (apart from the link to answer): role null = off (who opened it loses that access),
        // viewer or editor; renew: a new key, the old link stops working
        $u = writer();
        [$f] = require_form($u, body()['id'] ?? '', 'owner');
        $b = body();
        $role = $b['role'] ?? null;
        if ($role === null || $role === '') q('UPDATE ' . t('form_forms') . ' SET link_role = NULL WHERE id = ?', [$f['id']]);
        else {
            $key = !$f['link_key'] || !empty($b['renew']) ? bin2hex(random_bytes(12)) : $f['link_key'];
            q('UPDATE ' . t('form_forms') . ' SET link_role = ?, link_key = ? WHERE id = ?', [share_role($role), $key, $f['id']]);
        }
        send_json(out_share(form_by_fid($f['fid'])));

    case 'invite.create':
        // A single-use link: whoever opens it first, signed in, gets access. A name (who it is for) is optional; it lasts
        // 1 hour, 1 day, 7 or 30 days. Used and expired links stay listed for 30 days.
        $u = writer();
        [$f] = require_form($u, body()['id'] ?? '', 'owner');
        if (too_many_attempts('share', 60, 60)) fail('rate_limited', 429);
        record_attempt('share');
        $b = body();
        $hours = (int)($b['hours'] ?? 168);
        if (!in_array($hours, [1, 24, 168, 720], true)) $hours = 168;
        $token = bin2hex(random_bytes(20));
        q('DELETE FROM ' . t('form_invites') . ' WHERE COALESCE(used_at, expires_at) < ?', [gmdate('Y-m-d H:i:s', time() - 30 * 86400)]);
        q('INSERT INTO ' . t('form_invites') . ' (form_id, token_hash, role, label, created_at, expires_at) VALUES (?,?,?,?,?,?)',
            [$f['id'], hash('sha256', $token), share_role($b['role'] ?? ''), mb_substr(s($b, 'label', 60), 0, 60) ?: null, now_utc(), gmdate('Y-m-d H:i:s', time() + $hours * 3600)]);
        send_json(['url' => app_url() . '#/invite/' . $token] + out_share($f));

    case 'invite.remove':
        $u = writer();
        [$f] = require_form($u, body()['id'] ?? '', 'owner');
        q('DELETE FROM ' . t('form_invites') . ' WHERE id = ? AND form_id = ?', [(int)(body()['invite'] ?? 0), $f['id']]);
        send_json(out_share($f));

    case 'invite.accept':
        $u = writer();
        if (too_many_attempts('invite', 30, 15)) fail('rate_limited', 429);
        db()->beginTransaction();
        $i = q('SELECT i.*, f.fid, f.user_id owner_id FROM ' . t('form_invites') . ' i JOIN ' . t('form_forms') . ' f ON f.id = i.form_id WHERE i.token_hash = ? AND i.expires_at > ? AND i.used_at IS NULL AND f.deleted_at IS NULL FOR UPDATE',
            [hash('sha256', (string)(body()['token'] ?? '')), now_utc()])->fetch();
        if (!$i) {
            db()->rollBack();
            record_attempt('invite');
            fail('token_invalid', 410);
        }
        if ((int)$i['owner_id'] !== (int)$u['id']) {
            $old = q('SELECT role FROM ' . t('form_shares') . ' WHERE form_id = ? AND email = ?', [$i['form_id'], mb_strtolower((string)$u['email'])])->fetchColumn();
            if (!$old || form_role_rank($i['role']) > form_role_rank((string)$old))
                q('INSERT INTO ' . t('form_shares') . ' (form_id, user_id, email, role, created_at) VALUES (?,?,?,?,?) ON DUPLICATE KEY UPDATE role = VALUES(role), write_until = NULL, user_id = VALUES(user_id)',
                    [$i['form_id'], $u['id'], mb_strtolower((string)$u['email']), $i['role'], now_utc()]);
            q('UPDATE ' . t('form_invites') . ' SET used_by = ?, used_at = ? WHERE id = ?', [$u['id'], now_utc(), $i['id']]);
        }
        db()->commit();
        send_json(['ok' => true, 'form' => $i['fid']]);

    case 'link.open':
        // The link for collaborators (#/c/<key>): while it is on, whoever opens it signed in gets its role (until it is
        // turned off or renewed); the form joins their list
        $u = writer();
        if (too_many_attempts('invite', 30, 15)) fail('rate_limited', 429);
        $key = (string)(body()['key'] ?? '');
        $f = preg_match('/^[a-f0-9]{24}$/', $key) ? q('SELECT * FROM ' . t('form_forms') . ' WHERE link_key = ? AND link_role IS NOT NULL AND deleted_at IS NULL', [$key])->fetch() : null;
        if (!$f) {
            record_attempt('invite');
            fail('token_invalid', 410);
        }
        if ((int)$f['user_id'] !== (int)$u['id']) visit((int)$f['id'], (int)$u['id'], ['link_key' => $key, 'opened_at' => now_utc()]);
        require_form($u, $f['fid']); // suspended: says so
        send_json(['ok' => true, 'form' => $f['fid']]);

    // ================================================================ answering (anybody with the link)

    case 'pub.form':
        // A form to answer. With `edit` (the secret given after answering, when the form allows it) also those answers;
        // signed in, and the form keeps one answer per person: whether it was already given (and the answers, to change them)
        only('GET');
        $f = form_by_fid($_GET['id'] ?? '');
        if (!$f) fail('not_found', 404);
        $u = current_user();
        if ($u && $u['status'] !== 'active') $u = null;
        not_suspended($f, $u);
        $set = settings_of($f);
        $mine = null;
        $edit = (string)($_GET['edit'] ?? '');
        if ($set['allowEdit'] && preg_match('/^[a-f0-9]{48}$/', $edit)) $mine = q('SELECT * FROM ' . t('form_responses') . ' WHERE form_id = ? AND edit_hash = ?', [$f['id'], hash('sha256', $edit)])->fetch() ?: null;
        if (!$mine && $u && ($set['onePerPerson'] || $set['requireSignin'])) $mine = q('SELECT * FROM ' . t('form_responses') . ' WHERE form_id = ? AND user_id = ? ORDER BY id DESC LIMIT 1', [$f['id'], $u['id']])->fetch() ?: null;
        $x = public_form($f);
        $x['isOwner'] = $u && (int)$u['id'] === (int)$f['user_id'];
        $x['collab'] = $u ? form_role($f, $u) : null; // the people it is shared with: «Edit form», no Report
        $x['suspended'] = mod_is_suspended('form', (int)$f['id']); // only the owner or a master gets here then: they look, nobody answers
        send_json(['ok' => true, 'form' => $x, 'me' => $u ? ['name' => $u['name'], 'email' => $u['email'], 'verified' => !empty($u['email_verified_at'])] : null,
            'mine' => $mine ? ['id' => $mine['rid'], 'answers' => $set['allowEdit'] ? (object)(json_decode((string)$mine['answers'], true) ?: []) : null, 'when' => iso($mine['created_at']), 'email' => $mine['email'], 'name' => $mine['name']] : null]);

    case 'pub.submit':
        // Answers to a form. No account needed, unless the form asks for one. Checked against the questions; a quiz is scored
        only('POST');
        $b = body();
        $f = form_by_fid($b['id'] ?? '');
        if (!$f) fail('not_found', 404);
        // the hidden field of the page: only machines fill it in. They are told it went well
        if (s($b, 'website', 100) !== '') send_json(['ok' => true, 'id' => 'xxxxxxxxxx']);
        if (too_many_attempts('form_submit', 30, 10)) fail('rate_limited', 429);
        $set = settings_of($f);
        $u = current_user();
        if ($u && $u['status'] !== 'active') $u = null;
        not_suspended($f, $u, false);
        if ($u) require_csrf($u); // signed in: the answers may carry the account, so a page elsewhere cannot send them
        if ($set['requireSignin'] && (!$u || empty($u['email_verified_at']))) fail('signin_required', 401);
        $items = questions_of($f);
        try {
            $answers = clean_answers($items, $b['answers'] ?? []);
        } catch (AnswerError $e) {
            answer_fail($e->getMessage(), $e->qid);
        }
        db()->beginTransaction();
        $f = q('SELECT * FROM ' . t('form_forms') . ' WHERE id = ? FOR UPDATE', [$f['id']])->fetch();
        // changing answers already given: with the secret, or as the same account when the form keeps one per person
        $old = null;
        $edit = (string)($b['edit'] ?? '');
        if ($set['allowEdit'] && preg_match('/^[a-f0-9]{48}$/', $edit)) $old = q('SELECT * FROM ' . t('form_responses') . ' WHERE form_id = ? AND edit_hash = ? FOR UPDATE', [$f['id'], hash('sha256', $edit)])->fetch() ?: null;
        if (!$old && $u && $set['onePerPerson']) {
            $old = q('SELECT * FROM ' . t('form_responses') . ' WHERE form_id = ? AND user_id = ? ORDER BY id DESC LIMIT 1 FOR UPDATE', [$f['id'], $u['id']])->fetch() ?: null;
            if ($old && !$set['allowEdit']) fail('already_answered', 409);
        }
        $state = form_state($f, $set);
        if ($state['state'] !== 'open' && !($old && $state['state'] === 'full')) fail('form_' . $state['state'], 409);
        // who answered: the account (when the form asks for it), or the address written
        $email = '';
        $name = '';
        if ($set['collectEmail'] === 'account' && $u) {
            $email = (string)$u['email'];
            $name = (string)$u['name'];
        } elseif ($set['collectEmail'] === 'ask') {
            $email = mb_strtolower(s($b, 'email', 190));
            if (!filter_var($email, FILTER_VALIDATE_EMAIL)) answer_fail('answer_email', '_email');
            $name = s($b, 'name', 80);
        }
        [$score, $max] = $set['quiz'] ? score_of($items, $answers) : [0, 0];
        $seconds = isset($b['seconds']) ? max(0, min(864000, (int)$b['seconds'])) : null;
        $token = null;
        if ($old) {
            q('UPDATE ' . t('form_responses') . ' SET answers = ?, email = IF(? = \'\', email, ?), name = IF(? = \'\', name, ?), score = ?, max_score = ?, updated_at = ? WHERE id = ?',
                [json_out((object)$answers), $email, $email, $name, $name, $max ? $score : null, $max ?: null, now_utc(), $old['id']]);
            $rid = $old['rid'];
            if ($set['allowEdit']) $token = preg_match('/^[a-f0-9]{48}$/', $edit) && $old['edit_hash'] === hash('sha256', $edit) ? $edit : null;
        } else {
            if ($set['allowEdit']) $token = bin2hex(random_bytes(24));
            $rid = new_code('form_responses', 'rid');
            q('INSERT INTO ' . t('form_responses') . ' (rid, form_id, user_id, name, email, answers, score, max_score, seconds, edit_hash, ip_hash, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',
                [$rid, $f['id'], $u && ($set['requireSignin'] || $set['onePerPerson'] || $set['collectEmail'] === 'account') ? $u['id'] : null, $name, $email, json_out((object)$answers), $max ? $score : null, $max ?: null, $seconds,
                    $token ? hash('sha256', $token) : null, hash('sha256', client_ip() . '|' . gmdate('Y-m-d') . '|' . $f['fid']), now_utc(), now_utc()]);
            q('UPDATE ' . t('form_forms') . ' SET responses = responses + 1, last_response_at = ? WHERE id = ?', [now_utc(), $f['id']]);
        }
        record_attempt('form_submit');
        db()->commit();
        if (!$old && $set['notify']) {
            // one email per answer, at most 50 a day for one form
            $today = (int)q('SELECT COUNT(*) FROM ' . t('form_responses') . ' WHERE form_id = ? AND created_at > ?', [$f['id'], gmdate('Y-m-d H:i:s', time() - 86400)])->fetchColumn();
            $owner = user_row((int)$f['user_id']);
            if ($today <= 50 && $owner && !empty($owner['email_verified_at'])) send_response_notice($owner, $f, (int)$f['responses'] + 1, $name ?: $email);
        }
        send_json(['ok' => true, 'id' => $rid, 'edit' => $token, 'changed' => (bool)$old, 'confirm' => $set['confirm'], 'quiz' => quiz_feedback($f, $answers), 'summary' => $set['showSummary']]);

    case 'pub.summary':
        // The charts of the answers for who answered, when the owner chose to show them (never the answers one by one)
        only('GET');
        $f = form_by_fid($_GET['id'] ?? '');
        if (!$f) fail('not_found', 404);
        $u = current_user();
        not_suspended($f, $u);
        if (!settings_of($f)['showSummary'] && !($u && form_role($f, $u) !== null)) fail('forbidden', 403);
        $sum = summarize($f);
        // texts written by people stay private: only the counts of the choices, scales and numbers are shown
        foreach ($sum['items'] as &$it) unset($it['texts'], $it['same'], $it['others']);
        unset($it);
        send_json(['ok' => true, 'form' => public_form($f), 'summary' => $sum]);

    default:
        fail('not_found', 404);
}
