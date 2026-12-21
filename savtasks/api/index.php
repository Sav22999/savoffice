<?php
/**
 * SavTasks — JSON API.  api/index.php?r=<action>
 *
 * Accounts:     the ones of SavSchedules (same users, same session): auth.config, auth.me, auth.register, auth.login
 *               (and the routes of ../identity/identity.php), auth.resend, auth.verify, auth.logout, auth.password, auth.forgot,
 *               auth.reset, auth.profile, auth.export, auth.delete
 * Tasks:        tasks.init, tasks.prefs, tasks.all, tasks.list.save, tasks.list.trash, tasks.list.restore, tasks.list.delete,
 *               tasks.list.order, tasks.list.export, tasks.import, tasks.task.save, tasks.task.done, tasks.task.trash,
 *               tasks.task.restore, tasks.task.delete, tasks.task.move, tasks.task.order, tasks.done.clear, tasks.empty_trash,
 *               tasks.habit.mark, tasks.calendars
 * Together:     tasks.sync (what the others changed since a revision, who has the list open), tasks.list.open (a list of
 *               someone else, by its link), tasks.list.leave; share.get, share.visibility, share.add, share.role, share.until,
 *               share.window, share.remove, invite.create, invite.remove, invite.accept (only the owner, as in SavDocuments;
 *               lib/share.php). A change of a task carries `base` (the fields as the app saw them): a field changed by
 *               somebody else meanwhile is refused with 409 conflict and the task as it is now (`force` writes it anyway)
 * Comments:     comment.list, comment.add, comment.edit, comment.delete, comment.resolve: threads on a task of a shared list
 *               or on the whole list, with replies (as in SavPresentations; lib/share.php). Everybody who opens the list
 *               reads them; commenter, editor and owner write them; tasks.sync gives a stamp of them for each list
 * Reports:      report.add {kind: 'list', id} (who opens a list of someone else), master.reports, master.report,
 *               master.suspend: the shared moderation of SavOffice (../../identity/moderation.php); a suspended list opens
 *               only for its owner (who reads why) and for a master while a report on it is open (logged)
 * Time tracked: tasks.time.list, tasks.time.start, tasks.time.stop, tasks.time.save, tasks.time.delete (lib/track.php)
 * Other apps:   tasks.cal.create (a task becomes an event of SavCalendar), tasks.sch.create (a task becomes a poll of
 *               SavSchedules), tasks.schedules (what SavSchedules asks of the account)
 *
 * Every POST of a signed-in user needs the X-CSRF-Token header (given at sign-in).
 *
 * SavOffice Admin: master.overview, the numbers of the app (accounts, and how many of its things: never their content),
 * for the masters (master_emails) only; Settings of /admin/ asks it.
 */

declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/include/maintenance-gate.php'; // SavOffice in maintenance: its page, before anything else

require __DIR__ . '/../lib/bootstrap.php';
// what a schedule is: the library of SavSchedules itself, so the apps never disagree
require dirname(__DIR__, 2) . '/savschedules/lib/sched.php';
require __DIR__ . '/../lib/tasks.php';
require __DIR__ . '/../lib/track.php';

header('X-Robots-Tag: noindex');
set_exception_handler(function (Throwable $e) {
    if ($e->getMessage() === 'not_installed') fail('not_installed', 503);
    if (db_in_transaction()) db()->rollBack();
    error_log('SavTasks API: ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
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


// ---------- One space for the whole of SavOffice: the space of SavDrive (../savdrive/lib/space.php)

require_once dirname(__DIR__, 2) . '/savdrive/lib/space.php';
const SPACE_APP = 'savtasks';

/** What a person keeps in SavTasks: lists, tasks and the time tracked. It counts in their space of SavOffice. */
function space_bytes(array $u): int
{
    $q = function (string $sql) use ($u): int { $st = db()->prepare($sql); $st->execute([$u['id']]); return (int)$st->fetchColumn(); };
    return $q('SELECT COALESCE(SUM(COALESCE(LENGTH(i.notes),0) + COALESCE(LENGTH(i.checklist),0) + COALESCE(LENGTH(i.log),0) + 256),0) FROM ' . t('task_items') . ' i JOIN ' . t('task_lists') . ' l ON l.id = i.list_id WHERE l.user_id = ?')
        + $q('SELECT COALESCE(SUM(COALESCE(LENGTH(`columns`),0) + 256),0) FROM ' . t('task_lists') . ' WHERE user_id = ?')
        + $q('SELECT COALESCE(SUM(LENGTH(note) + LENGTH(title) + 96),0) FROM ' . t('task_time') . ' WHERE user_id = ?');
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
    savspace_gate($u, SPACE_APP, (string)($GLOBALS['r'] ?? ''), fn() => space_bytes($u), fn() => fail('quota', 413));
    return $u;
}

function reader(): array
{
    only('GET');
    $u = require_user();
    savspace_touch($u, SPACE_APP, fn() => space_bytes($u));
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
    'name' => 'SavTasks', 'cookie' => 'savtasks', 'lang' => fn() => identity_lang(),
    'fail' => function (string $code, int $http): void {
        fail($code, $http);
    },
    'accepted' => fn(array $b) => !empty($b['acceptTerms']),
    'create' => fn(array $who, array $b) => new_user($who['name'] ?: explode('@', $who['email'])[0], $who['email'], '', null, ui_lang($b)),
    'writer' => fn() => writer(),
]);
identity_route($r);

// Reports of a list shared with somebody (people, a link) and their review by the masters: the same routes in every app
require_once dirname(__DIR__, 2) . '/identity/moderation.php';
mod_setup('savtasks', 'task_');
mod_route($r, [
    'kinds' => ['list'],
    // what the reporter sees: a list of someone else that the account opens (never its own)
    'find' => function (array $b, ?array $u): ?array {
        if (!$u) return null;
        $l = list_access($u, $b['id'] ?? '');
        return $l && $l['_role'] !== 'owner' ? ['kind' => 'list', 'id' => (int)$l['id'], 'token' => null, 'owner_id' => (int)$l['user_id']] : null;
    },
    'describe' => function (array $x): ?array {
        $l = q('SELECT name, lid FROM ' . t('task_lists') . ' WHERE id = ?', [(int)$x['content_id']])->fetch();
        return $l ? ['title' => $l['name'], 'look' => '/savtasks/#/l/' . $l['lid']] : null;
    },
    'owner' => function (string $k, int $id): ?int {
        $o = q('SELECT user_id FROM ' . t('task_lists') . ' WHERE id = ?', [$id])->fetchColumn();
        return $o !== false ? (int)$o : null;
    },
]);

// the access on a schedule: who starts gets it, who ends loses it (also from cron/savoffice-shares.php)
share_tick();

/** The body of a request with a list: its id under `list` (the routes of sharing) or `id`. */
function list_param(): string
{
    $b = $_SERVER['REQUEST_METHOD'] === 'POST' ? body() : $_GET;
    return (string)($b['list'] ?? ($b['id'] ?? ''));
}

/** The own list being shared, or the error: not_found, forbidden (not the owner), not_shareable (the inbox, habits). */
function share_list(array $u): array
{
    $l = need_list($u, list_param(), 'owner');
    if (!shareable($l)) fail('not_shareable', 422);
    return $l;
}

/** A refused change: somebody else changed the same fields meanwhile. The task as it is now, and who changed it last. */
function conflict(array $row, array $l, array $fields): void
{
    $by = $row['updated_by'] ? (string)q('SELECT name FROM ' . t('users') . ' WHERE id = ?', [$row['updated_by']])->fetchColumn() : '';
    send_json(['ok' => false, 'error' => 'conflict', 'fields' => $fields, 'task' => out_task($row, $l), 'by' => $by], 409);
}

/** Space: what grows in the list of someone else counts in the space of its owner. */
function owner_space(array $l, array $u, int $more): void
{
    if ((int)$l['user_id'] !== (int)$u['id'] && !space_allows_id((int)$l['user_id'], $more)) fail('quota_owner', 413);
}

switch ($r) {

    // ================================================================ SavOffice Admin

    case 'master.overview':
        // the numbers of the app for SavOffice Admin (Settings), only for the masters (master_emails): counts, never the content
        if (!is_master(require_user())) fail('forbidden', 403);
        send_json(['ok' => true] + admin_numbers(['users' => 'task_profiles', 'lists' => 'task_lists', 'tasks' => 'task_items']) + ['reports' => mod_open_count()]);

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
        // Everything SavTasks keeps of the account, as one JSON file (calendar and schedules are exported by their apps)
        $u = reader();
        $p = profile($u);
        $lists = [];
        foreach (lists_of($u['id']) as $l) {
            $x = out_list($l);
            $x['tasks'] = array_map(fn($i) => out_task($i, $l), q('SELECT * FROM ' . t('task_items') . ' WHERE list_id = ? AND deleted_at IS NULL ORDER BY done_at IS NOT NULL, position, id', [$l['id']])->fetchAll());
            $lists[] = $x;
        }
        $time = array_map('out_time', q(time_select() . ' WHERE e.user_id = ? ORDER BY e.day, e.start_at, e.id', [$u['id']])->fetchAll());
        header('Content-Disposition: attachment; filename="savtasks-data.json"');
        send_json(['app' => 'SavTasks', 'exported' => gmdate('c'), 'account' => ['name' => $u['name'], 'email' => $u['email'], 'created' => iso($u['created_at'])],
            'prefs' => profile_prefs($p), 'lists' => $lists, 'time' => $time]);

    case 'auth.delete':
        $u = writer(true);
        $b = body();
        $row = user_row($u['id']);
        if ($row['password_hash'] !== '' && !password_verify((string)($b['password'] ?? ''), $row['password_hash'])) fail('bad_password', 422);
        db()->prepare('DELETE FROM ' . t('users') . ' WHERE id = ?')->execute([$u['id']]);
        set_auth_cookie('', time() - 3600);
        send_json(['ok' => true]);


    // ================================================================ tasks

    case 'tasks.init':
        // What the app needs to start: settings and the addresses of the other apps (the inbox is made the first time)
        $u = reader();
        $p = profile($u, (string)($_GET['tz'] ?? 'UTC'));
        $base = rtrim(dirname(rtrim(app_url(), '/')), '/') . '/';
        send_json(['ok' => true, 'prefs' => (object)profile_prefs($p), 'schedules' => $base . 'savschedules/', 'calendar' => $base . 'savcalendar/']);

    case 'tasks.prefs':
        // Settings of SavTasks (default list, what to show, reminders by email…): read only by the app and by the reminders
        $u = writer();
        profile($u);
        $p = json_out((object)(is_array(body()['prefs'] ?? null) ? body()['prefs'] : []));
        if (strlen($p) > 4000) fail('bad_request', 413);
        q('UPDATE ' . t('task_profiles') . ' SET prefs = ? WHERE user_id = ?', [$p, $u['id']]);
        send_json(['ok' => true]);

    case 'tasks.all':
        // The lists and their tasks (open, and done in the last 60 days), with what the other apps say about them; and the
        // Trash apart (trash_of): what is in it is in no list, count or view, and gets no reminder
        $u = reader();
        profile($u);
        task_purge((int)$u['id']); // the trash keeps a list or a task TRASH_DAYS, then it goes for good
        claim_shares($u);
        $lists = lists_of($u['id']);
        $others = shared_lists_of($u); // the lists of others shared with the account, or opened by their link
        $tasks = tasks_of(array_merge($lists, $others));
        $prefs = profile_prefs(profile($u));
        $run = running_time($u);
        send_json(['ok' => true, 'lists' => all_lists_out($u, $lists, $others), 'tasks' => $tasks, 'trash' => trash_of($u),
            'comments' => (object)lists_comments_info(array_merge($lists, $others)), // the lists with comments: their open threads by task 'timer' => $run ? out_time($run) : null, 'timeTotals' => (object)time_totals($u),
            'schedules' => ($prefs['schedules'] ?? true) !== false ? schedule_todos($u) : [],
            'classes' => ($prefs['classes'] ?? true) !== false ? class_todos($u) : null,
            'linked' => ['events' => (object)linked_events($u, array_column($tasks, 'calEvent')), 'schedules' => (object)linked_schedules(array_column($tasks, 'schedule'))]]);

    case 'tasks.list.save':
        // A new list, or its name, colour, icon, way of showing (list or board), columns, archive and hourly rate (the
        // list as a project or a client of the time tracked)
        $u = writer();
        $b = body();
        // a list of someone else: who can write changes only the columns of its board; the rest is of its owner
        $l = isset($b['id']) ? need_list($u, $b['id'], 'editor') : null;
        if ($l && $l['_role'] !== 'owner') $b = array_intersect_key($b, ['id' => 1, 'columns' => 1, 'ver' => 1]);
        // the columns changed on what is no longer there (somebody else changed them meanwhile): refused, with the list as it is
        if ($l && isset($b['columns'], $b['ver']) && (int)$b['ver'] !== (int)$l['ver']) send_json(['ok' => false, 'error' => 'conflict', 'list' => list_out($l)], 409);
        $name = s($b, 'name', 120);
        $lang = ($u['ui_lang'] ?? '') === 'it' ? 'it' : 'en';
        $icon = in_array($b['icon'] ?? null, LIST_ICONS, true) ? $b['icon'] : null;
        $view = in_array($b['view'] ?? '', ['list', 'board', 'gantt', 'table', 'habits'], true) ? $b['view'] : null;
        if (!$l) {
            if ($name === '') fail('name_required', 422);
            if (count(lists_of($u['id'])) >= MAX_LISTS) fail('too_many_lists', 422);
            q('INSERT INTO ' . t('task_lists') . ' (lid, user_id, name, color, icon, view, columns, position, rate, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
                [new_code('task_lists', 'lid'), $u['id'], $name, valid_color($b['color'] ?? '', LIST_COLORS[array_rand(LIST_COLORS)]), $icon ?? '', $view ?? 'list',
                    json_out(isset($b['columns']) ? clean_columns($b['columns'], $lang) : default_columns($lang)), 100, clean_rate($b['rate'] ?? null), now_utc(), now_utc()]);
            $l = list_row((int)db()->lastInsertId());
        } else {
            db()->beginTransaction();
            $role = $l['_role'];
            $cols = isset($b['columns']) ? clean_columns($b['columns'], $lang) : columns_of($l);
            q('UPDATE ' . t('task_lists') . ' SET name = ?, color = ?, icon = ?, view = ?, columns = ?, archived = ?, rate = ?, updated_at = ? WHERE id = ?', [$name !== '' ? $name : $l['name'], valid_color($b['color'] ?? '', $l['color']),
                $icon ?? $l['icon'], $view ?? $l['view'], json_out($cols), array_key_exists('archived', $b) && !$l['inbox'] ? (!empty($b['archived']) ? 1 : 0) : $l['archived'],
                array_key_exists('rate', $b) ? clean_rate($b['rate']) : $l['rate'], now_utc(), $l['id']]);
            $moved = [];
            if (isset($b['columns'])) {
                // the tasks of a column that went move to the first one (or to the column of done tasks, when they are done)
                $l = list_row((int)$l['id']);
                $ids = array_column($cols, 'id');
                $in = implode(',', array_fill(0, count($ids), '?'));
                $moved = q('SELECT tid FROM ' . t('task_items') . " WHERE list_id = ? AND col NOT IN ($in)", array_merge([$l['id']], $ids))->fetchAll(PDO::FETCH_COLUMN);
                q('UPDATE ' . t('task_items') . " SET col = ? WHERE list_id = ? AND done_at IS NULL AND col NOT IN ($in)", array_merge([first_col($l), $l['id']], $ids));
                q('UPDATE ' . t('task_items') . " SET col = ? WHERE list_id = ? AND done_at IS NOT NULL AND col NOT IN ($in)", array_merge([done_col($l) ?: first_col($l), $l['id']], $ids));
            }
            q('UPDATE ' . t('task_lists') . ' SET ver = ver + 1 WHERE id = ?', [$l['id']]);
            touch_list((int)$l['id'], [], (int)$u['id']);
            if ($moved) touch_list((int)$l['id'], $moved, (int)$u['id']);
            db()->commit();
            $l = list_row((int)$l['id']);
            $l['_role'] = $role;
        }
        send_json(['ok' => true, 'list' => list_out($l)]);

    case 'tasks.list.trash':
    case 'tasks.list.restore':
        // A list to the trash with all its tasks (out of every view, count, reminder and SavCalendar; never ticked or
        // repeated there) and back with them (the inbox stays). After TRASH_DAYS in the trash it goes for good (task_purge)
        $u = writer();
        $l = list_of($u, body()['id'] ?? '', true);
        if (!$l) fail('not_found', 404);
        if ($l['inbox']) fail('inbox_stays', 422);
        q('UPDATE ' . t('task_lists') . ' SET deleted_at = ? WHERE id = ?', [$r === 'tasks.list.trash' ? now_utc() : null, $l['id']]);
        touch_list_only($l, (int)$u['id']); // the people it is shared with lose it (and find it again when it comes back)
        send_json(['ok' => true, 'list' => list_out(list_row((int)$l['id']), 'owner')]);

    case 'tasks.list.delete':
        // A list and its tasks, for good (from the trash, or right away; the inbox stays)
        $u = writer();
        $l = list_of($u, body()['id'] ?? '', true);
        if (!$l) fail('not_found', 404);
        if ($l['inbox']) fail('inbox_stays', 422);
        delete_lists([$l['id']]);
        send_json(['ok' => true]);

    case 'tasks.empty_trash':
        // Everything in the trash of the account, for good: its lists with their tasks, and its tasks
        $u = writer();
        $lists = delete_lists(q('SELECT id FROM ' . t('task_lists') . ' WHERE user_id = ? AND deleted_at IS NOT NULL', [$u['id']])->fetchAll(PDO::FETCH_COLUMN));
        $tasks = delete_tasks(q('SELECT i.id FROM ' . t('task_items') . ' i JOIN ' . t('task_lists') . ' l ON l.id = i.list_id WHERE l.user_id = ? AND i.deleted_at IS NOT NULL', [$u['id']])->fetchAll(PDO::FETCH_COLUMN));
        send_json(['ok' => true, 'lists' => $lists, 'tasks' => $tasks]);

    case 'tasks.list.order':
        $u = writer();
        foreach (array_values((array)(body()['ids'] ?? [])) as $i => $lid) q('UPDATE ' . t('task_lists') . ' SET position = ? WHERE lid = ? AND user_id = ?', [$i + 1, valid_code($lid), $u['id']]);
        send_json(['ok' => true]);

    case 'tasks.list.export':
        // A whole list with all its tasks, done ones too (for the .savtas, .csv and .md files, built by the app)
        $u = reader();
        $l = need_list($u, $_GET['id'] ?? ''); // who only reads a list can download it too
        send_json(['ok' => true, 'list' => list_out($l), 'tasks' => array_map(fn($i) => out_task($i, $l), q('SELECT * FROM ' . t('task_items') . ' WHERE list_id = ? AND deleted_at IS NULL ORDER BY done_at IS NOT NULL, position, id', [$l['id']])->fetchAll())]);

    case 'tasks.import':
        // A .savtas (a list of SavTasks, read by the app) becomes a new list; lines of text (a checklist, a Markdown list)
        // become tasks of a list that exists or of a new one
        $u = writer();
        $b = body();
        $tz = valid_tz($b['tz'] ?? '', 'UTC');
        $lang = ($u['ui_lang'] ?? '') === 'it' ? 'it' : 'en';
        db()->beginTransaction();
        $l = !empty($b['id']) ? need_list($u, $b['id'], 'editor') : null;
        $src = is_array($b['savtas'] ?? null) ? $b['savtas'] : null;
        if (!$l) {
            if (count(lists_of($u['id'])) >= MAX_LISTS) fail('too_many_lists', 422);
            $name = mb_substr(trim((string)($src['name'] ?? '')), 0, 120) ?: (s($b, 'name', 120) ?: ($lang === 'it' ? 'Lista importata' : 'Imported list'));
            q('INSERT INTO ' . t('task_lists') . ' (lid, user_id, name, color, icon, view, columns, position, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)',
                [new_code('task_lists', 'lid'), $u['id'], $name, valid_color($src['color'] ?? '', LIST_COLORS[array_rand(LIST_COLORS)]), in_array($src['icon'] ?? '', LIST_ICONS, true) ? (string)($src['icon'] ?? '') : '',
                    in_array($src['view'] ?? '', ['board', 'gantt', 'table', 'habits'], true) ? $src['view'] : 'list', json_out(clean_columns($src['columns'] ?? null, $lang)), 100, now_utc(), now_utc()]);
            $l = list_row((int)db()->lastInsertId());
        } else owner_space($l, $u, 20000);
        $left = MAX_TASKS - (int)q('SELECT COUNT(*) FROM ' . t('task_items') . ' WHERE list_id = ?', [$l['id']])->fetchColumn();
        $added = 0;
        $new = [];
        $items = $src ? (is_array($src['tasks'] ?? null) ? $src['tasks'] : []) : array_map(fn($line) => is_array($line) ? $line : ['title' => (string)$line], is_array($b['lines'] ?? null) ? $b['lines'] : []);
        $pos = (int)q('SELECT COALESCE(MAX(position), 0) FROM ' . t('task_items') . ' WHERE list_id = ?', [$l['id']])->fetchColumn();
        foreach (array_slice($items, 0, MAX_TASKS) as $it) {
            if (!is_array($it) || $left-- <= 0) break;
            $x = clean_task($it, $l, $tz);
            if (isset($it['log'])) $x['log'] = json_out(clean_log($it['log'], $tz));
            if ($x['title'] === '') continue;
            if (!empty($it['done'])) {
                $x['done_at'] = utc_time($it['done']) ?? now_utc();
                // a done task without a column of its own goes to the column of done tasks
                if (done_col($l) !== '' && !in_array($it['col'] ?? null, array_column(columns_of($l), 'id'), true)) $x['col'] = done_col($l);
            }
            if ($x['remind_at'] && $x['remind_at'] < now_utc()) $x['reminded_at'] = now_utc(); // no emails for the past
            $new[] = insert_task((int)$l['id'], $x, $pos += 10, (int)$u['id']);
            $added++;
        }
        if ($new) touch_list((int)$l['id'], $new, (int)$u['id']);
        db()->commit();
        send_json(['ok' => true, 'list' => list_out(list_row((int)$l['id']), $l['_role'] ?? 'owner'), 'added' => $added]);

    case 'tasks.task.save':
        // A new task (in a list of one's own; at the top, or at the bottom with "end"), or a change to one: only the fields
        // sent change
        $u = writer();
        $b = body();
        $tz = valid_tz($b['tz'] ?? '', 'UTC');
        db()->beginTransaction();
        if (empty($b['id'])) {
            // in a list of one's own, or of someone else where the account can write
            $l = !empty($b['list']) ? need_list($u, $b['list'], 'editor') : inbox_of($u);
            owner_space($l, $u, 4000);
            if ((int)q('SELECT COUNT(*) FROM ' . t('task_items') . ' WHERE list_id = ?', [$l['id']])->fetchColumn() >= MAX_TASKS) fail('too_many_tasks', 422);
            $x = clean_task($b, $l, $tz);
            if ($x['title'] === '') fail('title_required', 422);
            if (array_key_exists('assignee', $b)) $x['assignee_id'] = clean_assignee($l, $b['assignee']);
            $pos = !empty($b['end']) ? (int)q('SELECT COALESCE(MAX(position), 0) + 10 FROM ' . t('task_items') . ' WHERE list_id = ?', [$l['id']])->fetchColumn() : null;
            $tid = insert_task((int)$l['id'], $x, $pos, (int)$u['id']);
        } else {
            $old = need_task($u, $b['id'], 'editor', true);
            $l = list_row((int)$old['list_id']);
            owner_space($l, $u, strlen((string)($b['notes'] ?? '')) + 2000);
            // what the person saw (base) against the task as it is now: the fields nobody else changed are written, subtasks
            // and labels are merged, a field changed by somebody else in another way is refused (unless force)
            [$b, $clash] = merge_task_change($b, out_task($old, $l));
            if ($clash && empty($b['force'])) {
                db()->rollBack();
                conflict($old, $l, $clash);
            }
            $x = clean_task($b, $l, $tz, $old);
            if ($x['title'] === '' && array_key_exists('title', $b)) fail('title_required', 422);
            if (array_key_exists('assignee', $b)) $x['assignee_id'] = clean_assignee($l, $b['assignee']);
            update_task((int)$old['id'], $x);
            $tid = $old['tid'];
        }
        touch_list((int)$l['id'], [$tid], (int)$u['id']);
        db()->commit();
        $row = q('SELECT * FROM ' . t('task_items') . ' WHERE tid = ?', [$tid])->fetch();
        send_json(['ok' => true, 'task' => out_task($row, list_row((int)$row['list_id']))]);

    case 'tasks.task.done':
        // Ticks a task or takes the tick away; a repeating task that is ticked plans the next one (`next`)
        $u = writer();
        $b = body();
        db()->beginTransaction();
        $x = need_task($u, $b['id'] ?? '', 'editor', true);
        $nextTid = set_done($x, !empty($b['done']), valid_tz($b['tz'] ?? '', 'UTC'), (int)$u['id']);
        touch_list((int)$x['list_id'], [$x['tid'], $nextTid ?? ''], (int)$u['id']);
        db()->commit();
        $row = q('SELECT * FROM ' . t('task_items') . ' WHERE id = ?', [$x['id']])->fetch();
        $l = list_row((int)$row['list_id']);
        $next = $nextTid ? q('SELECT * FROM ' . t('task_items') . ' WHERE tid = ?', [$nextTid])->fetch() : null;
        send_json(['ok' => true, 'task' => out_task($row, $l), 'next' => $next ? out_task($next, $l) : null]);

    case 'tasks.task.trash':
    case 'tasks.task.restore':
        // Tasks to the trash, with their subtasks (out of every view, count, reminder and SavCalendar; never ticked or
        // repeated there), and back (id, or ids: a list). After TRASH_DAYS in the trash they go for good (task_purge)
        $u = writer();
        $b = body();
        $n = 0;
        $by = [];
        db()->beginTransaction();
        foreach (array_slice(is_array($b['ids'] ?? null) ? $b['ids'] : [$b['id'] ?? ''], 0, MAX_TASKS) as $tid) {
            $x = task_of($u, $tid, false, true);
            if ($x && q('UPDATE ' . t('task_items') . ' SET deleted_at = ? WHERE id = ?', [$r === 'tasks.task.trash' ? now_utc() : null, $x['id']])->rowCount()) {
                $n++;
                $by[(int)$x['list_id']][] = $x['tid'];
            }
        }
        foreach ($by as $listId => $tids) touch_list($listId, $tids, (int)$u['id']);
        db()->commit();
        if (!$n && empty($b['ids'])) fail('not_found', 404);
        send_json(['ok' => true, 'changed' => $n]);

    case 'tasks.task.delete':
        // A task, for good (from the trash, or right away: the next repetition taken back with Undo)
        $u = writer();
        $x = need_task($u, body()['id'] ?? '', 'editor', false, true);
        // in a list of someone else, only what the account itself added in the last hour (the next repetition taken back
        // with Undo); the rest goes for good only from the Trash of the owner
        if ($x['_role'] !== 'owner' && ((int)$x['created_by'] !== (int)$u['id'] || $x['created_at'] < gmdate('Y-m-d H:i:s', time() - 3600))) fail('forbidden', 403);
        db()->beginTransaction();
        delete_tasks([$x['id']]);
        touch_list((int)$x['list_id'], [$x['tid']], (int)$u['id']);
        db()->commit();
        send_json(['ok' => true]);

    case 'tasks.task.move':
        // A task to another list and/or another column of a board; `order`: the tasks of the place where it lands, in
        // their new order (it included). A task moved into the column of done tasks is ticked, and the other way round
        $u = writer();
        $b = body();
        db()->beginTransaction();
        $x = need_task($u, $b['id'] ?? '', 'editor', true);
        // to another list where the account writes too (its own, or one of someone else)
        $to = !empty($b['list']) ? need_list($u, $b['list'], 'editor') : list_row((int)$x['list_id']);
        if ((int)$to['id'] !== (int)$x['list_id']) owner_space($to, $u, 4000);
        if ((int)$to['id'] !== (int)$x['list_id'] && (int)q('SELECT COUNT(*) FROM ' . t('task_items') . ' WHERE list_id = ?', [$to['id']])->fetchColumn() >= MAX_TASKS) fail('too_many_tasks', 422);
        $ids = array_column(columns_of($to), 'id');
        $col = in_array($b['col'] ?? null, $ids, true) ? $b['col'] : (in_array($x['col'], $ids, true) && (int)$to['id'] === (int)$x['list_id'] ? $x['col'] : ($x['done_at'] && done_col($to) ? done_col($to) : first_col($to)));
        q('UPDATE ' . t('task_items') . ' SET list_id = ?, col = ?, updated_at = ? WHERE id = ?', [$to['id'], $col, now_utc(), $x['id']]);
        // a habit moved out of a list of habits has no due day to repeat on
        if ($to['view'] !== 'habits' && !$x['due_date'] && $x['rrule'] !== '') q('UPDATE ' . t('task_items') . " SET rrule = '' WHERE id = ?", [$x['id']]);
        $nextTid = null;
        if (array_key_exists('col', $b) && done_col($to) !== '') {
            $x['list_id'] = $to['id'];
            $x['col'] = $col;
            if ($col === done_col($to) && !$x['done_at']) $nextTid = set_done($x, true, valid_tz($b['tz'] ?? '', 'UTC'), (int)$u['id']);
            elseif ($col !== done_col($to) && $x['done_at']) {
                q('UPDATE ' . t('task_items') . ' SET done_at = NULL WHERE id = ?', [$x['id']]);
            }
        }
        $order = array_values(array_filter(array_map('valid_code', (array)($b['order'] ?? []))));
        foreach ($order as $i => $tid) q('UPDATE ' . t('task_items') . ' SET position = ? WHERE tid = ? AND list_id = ?', [($i + 1) * 10, $tid, $to['id']]);
        // in another list, the person it was given to may not be there: then it is given to nobody
        if ((int)$to['id'] !== (int)$x['list_id'] && $x['assignee_id'] !== null && !in_array((int)$x['assignee_id'], array_column(list_people($to), 'id'), true)) q('UPDATE ' . t('task_items') . ' SET assignee_id = NULL WHERE id = ?', [$x['id']]);
        if ((int)$to['id'] !== (int)$x['list_id']) touch_list((int)$x['list_id'], [$x['tid']], (int)$u['id']);
        touch_list((int)$to['id'], array_merge([$x['tid'], $nextTid ?? ''], $order), (int)$u['id']);
        db()->commit();
        $row = q('SELECT * FROM ' . t('task_items') . ' WHERE id = ?', [$x['id']])->fetch();
        $next = $nextTid ? q('SELECT * FROM ' . t('task_items') . ' WHERE tid = ?', [$nextTid])->fetch() : null;
        send_json(['ok' => true, 'task' => out_task($row, $to), 'next' => $next ? out_task($next, $to) : null]);

    case 'tasks.habit.mark':
        // A day of a habit done, or not done after all (today or a day before: never a day to come)
        $u = writer();
        $b = body();
        db()->beginTransaction();
        $x = need_task($u, $b['id'] ?? '', 'editor', true);
        $day = valid_day($b['day'] ?? null);
        $tz = valid_tz($b['tz'] ?? '', $x['tz'] ?: 'UTC');
        if (!$day || clean_log([$day], $tz) === []) fail('bad_time', 422);
        $log = json_decode((string)($x['log'] ?? '[]'), true) ?: [];
        $log = !empty($b['done']) ? array_merge($log, [$day]) : array_values(array_diff($log, [$day]));
        q('UPDATE ' . t('task_items') . ' SET log = ?, updated_at = ? WHERE id = ?', [json_out(clean_log($log, $tz)), now_utc(), $x['id']]);
        touch_list((int)$x['list_id'], [$x['tid']], (int)$u['id']);
        db()->commit();
        $row = q('SELECT * FROM ' . t('task_items') . ' WHERE id = ?', [$x['id']])->fetch();
        send_json(['ok' => true, 'task' => out_task($row, list_row((int)$row['list_id']))]);

    case 'tasks.task.order':
        // The tasks of a list (or of a column of its board) in their new order
        $u = writer();
        $b = body();
        $l = need_list($u, $b['list'] ?? '', 'editor');
        $ids = array_values(array_filter(array_map('valid_code', (array)($b['ids'] ?? []))));
        db()->beginTransaction();
        foreach ($ids as $i => $tid) q('UPDATE ' . t('task_items') . ' SET position = ? WHERE tid = ? AND list_id = ?', [($i + 1) * 10, $tid, $l['id']]);
        if ($ids) touch_list((int)$l['id'], $ids, (int)$u['id']);
        db()->commit();
        send_json(['ok' => true]);

    case 'tasks.done.clear':
        // The done tasks of a list go to the trash (ids: which, for Undo)
        $u = writer();
        $l = need_list($u, body()['list'] ?? '', 'editor');
        db()->beginTransaction();
        $ids = q('SELECT tid FROM ' . t('task_items') . ' WHERE list_id = ? AND done_at IS NOT NULL AND deleted_at IS NULL FOR UPDATE', [$l['id']])->fetchAll(PDO::FETCH_COLUMN);
        $n = q('UPDATE ' . t('task_items') . ' SET deleted_at = ? WHERE list_id = ? AND done_at IS NOT NULL AND deleted_at IS NULL', [now_utc(), $l['id']])->rowCount();
        if ($ids) touch_list((int)$l['id'], $ids, (int)$u['id']);
        db()->commit();
        send_json(['ok' => true, 'removed' => $n, 'ids' => $ids]);

    // ================================================================ together (lib/share.php)

    case 'tasks.sync':
        // What the others changed in the lists the app has ({revs: {list: revision}}) since those revisions, and who else
        // has the list on screen open (list, task: the one open, client: this window). Asked every few seconds while a
        // list with other people is on screen, less often otherwise. `lists`: the lists of others the account opens now
        // (a new one: the app reads everything again)
        only('POST');
        $u = require_user();
        require_csrf($u);
        $b = body();
        $out = sync_lists($u, is_array($b['revs'] ?? null) ? $b['revs'] : []);
        $out['people'] = [];
        if (!empty($b['list']) && ($l = list_access($u, $b['list']))) $out['people'] = presence_of($l, $u, client_id($b['client'] ?? ''), valid_code($b['task'] ?? ''));
        $out['others'] = array_map(fn($l) => $l['lid'], shared_lists_of($u));
        send_json(['ok' => true] + $out);

    case 'tasks.list.open':
        // A list of someone else by its address: shared with the account, or open to anyone with the link (then it stays
        // in the app of the account). A master looks at a list reported to the administrators (logged), read-only
        $u = reader();
        $l = q('SELECT * FROM ' . t('task_lists') . ' WHERE lid = ?', [valid_code($_GET['id'] ?? '')])->fetch();
        if (!$l) fail('not_found', 404);
        $role = list_role($l, $u);
        if (!$role && is_master($u) && list_reported((int)$l['id'])) {
            admin_log('savtasks', $u, 'view', $l['lid']);
            send_json(['ok' => true, 'review' => true, 'list' => list_out($l, 'viewer') + ['owner' => (string)q('SELECT name FROM ' . t('users') . ' WHERE id = ?', [$l['user_id']])->fetchColumn()], 'tasks' => tasks_of([$l])]);
        }
        if (!$role) fail(list_suspended((int)$l['id']) && !$l['deleted_at'] ? 'list_suspended' : 'not_found', $u ? 404 : 401);
        if ($role !== 'owner' && $l['visibility'] === 'link') q('INSERT INTO ' . t('task_visits') . ' (user_id, list_id, opened_at) VALUES (?,?,?) ON DUPLICATE KEY UPDATE opened_at = VALUES(opened_at)', [$u['id'], $l['id'], now_utc()]);
        $l['_role'] = $role;
        send_json(['ok' => true, 'list' => list_out($l), 'tasks' => tasks_of([$l]), 'comments' => (object)lists_comments_info([$l])]);

    case 'tasks.list.leave':
        // A list of someone else goes away from the own app (the people added: their access with it; the link: until opened again)
        $u = writer();
        $l = need_list($u, body()['id'] ?? '');
        if ($l['_role'] === 'owner') fail('bad_request', 422);
        db()->beginTransaction();
        q('DELETE FROM ' . t('task_shares') . ' WHERE list_id = ? AND user_id = ?', [$l['id'], $u['id']]);
        q('DELETE FROM ' . t('task_visits') . ' WHERE list_id = ? AND user_id = ?', [$l['id'], $u['id']]);
        share_gone((int)$l['id'], (int)$u['id'], (int)$u['id']);
        touch_list_only($l, (int)$u['id']);
        db()->commit();
        send_json(['ok' => true]);

    // ---------------------------------------------------------------- comments (as in SavPresentations and SavNotebooks)
    // everybody who opens the list reads them; Comment, Write and the owner add them and answer; their writer edits
    // them; the writer of a thread, Write and the owner resolve it; the writer and the owner delete them

    case 'comment.list':
        $u = reader();
        $l = need_list($u, $_GET['id'] ?? '');
        send_json(['ok' => true, 'comments' => list_comments($l), 'stamp' => list_comments_stamp($l)]);

    case 'comment.add':
        $u = writer();
        $b = body();
        $l = need_list($u, $b['id'] ?? '', 'commenter');
        if (too_many_attempts('comment', 60, 10)) fail('rate_limited', 429);
        $text = comment_text($b);
        if ($text === '') fail('text_required', 422);
        $parent = null;
        $starter = 0;
        $anchor = '';
        if (!empty($b['parent'])) {
            // a reply: on the task of its thread
            $th = q('SELECT id, user_id, anchor FROM ' . t('task_comments') . ' WHERE id = ? AND list_id = ? AND parent_id IS NULL', [(int)$b['parent'], $l['id']])->fetch();
            if (!$th) fail('comment_not_found', 404);
            [$parent, $starter, $anchor] = [(int)$th['id'], (int)$th['user_id'], (string)$th['anchor']];
        } elseif (is_string($b['a'] ?? null) && $b['a'] !== '') {
            // on a task: one of this list (not in the trash)
            $anchor = valid_code($b['a']);
            if ($anchor === '' || !q('SELECT 1 FROM ' . t('task_items') . ' WHERE tid = ? AND list_id = ? AND deleted_at IS NULL', [$anchor, $l['id']])->fetchColumn()) fail('not_found', 404);
        }
        if ((int)q('SELECT COUNT(*) FROM ' . t('task_comments') . ' WHERE list_id = ?', [$l['id']])->fetchColumn() >= 2000) fail('too_many_comments', 422);
        record_attempt('comment');
        q('INSERT INTO ' . t('task_comments') . ' (list_id, parent_id, user_id, anchor, body, created_at) VALUES (?,?,?,?,?,?)', [$l['id'], $parent, $u['id'], $anchor, $text, now_utc()]);
        $cid = (int)db()->lastInsertId();
        comment_mail($l, $u, $text, $starter, $anchor);
        send_json(['ok' => true, 'id' => $cid, 'comments' => list_comments($l), 'stamp' => list_comments_stamp($l)]);

    case 'comment.edit':
    case 'comment.delete':
    case 'comment.resolve':
        $u = writer();
        $b = body();
        $l = need_list($u, $b['id'] ?? '', 'commenter');
        $c = q('SELECT * FROM ' . t('task_comments') . ' WHERE id = ? AND list_id = ?', [(int)($b['cid'] ?? 0), $l['id']])->fetch();
        if (!$c) fail('comment_not_found', 404);
        $own = (int)$c['user_id'] === (int)$u['id'];
        if ($r === 'comment.edit') {
            if (!$own) fail('forbidden', 403);
            $text = comment_text($b);
            if ($text === '') fail('text_required', 422);
            q('UPDATE ' . t('task_comments') . ' SET body = ?, edited_at = ? WHERE id = ?', [$text, now_utc(), $c['id']]);
        } elseif ($r === 'comment.delete') {
            if (!$own && $l['_role'] !== 'owner') fail('forbidden', 403);
            q('DELETE FROM ' . t('task_comments') . ' WHERE id = ?', [$c['id']]);
        } else {
            if ($c['parent_id'] !== null) fail('bad_request', 422);
            if (!$own && role_rank($l['_role']) < role_rank('editor')) fail('forbidden', 403);
            q('UPDATE ' . t('task_comments') . ' SET resolved_at = ? WHERE id = ?', [empty($b['on']) ? null : now_utc(), $c['id']]);
        }
        send_json(['ok' => true, 'comments' => list_comments($l), 'stamp' => list_comments_stamp($l)]);

    // ---------------------------------------------------------------- sharing (only the owner; as SavDocuments)

    case 'share.get':
        $u = reader();
        send_json(out_share(share_list($u)));

    case 'share.visibility':
        $u = writer();
        $l = share_list($u);
        $v = body()['visibility'] ?? '';
        if (!in_array($v, ['private', 'link'], true)) fail('bad_request', 422);
        db()->beginTransaction();
        q('UPDATE ' . t('task_lists') . ' SET visibility = ?, link_role = ? WHERE id = ?', [$v, share_role(body()['role'] ?? 'viewer'), $l['id']]);
        touch_list_only($l, (int)$u['id']);
        db()->commit();
        send_json(out_share(list_row((int)$l['id'])));

    case 'share.add':
        $u = writer();
        $l = share_list($u);
        if (too_many_attempts('share', 60, 60)) fail('rate_limited', 429);
        $b = body();
        $email = mb_strtolower(s($b, 'email', 190));
        valid_email($email);
        $role = share_role($b['role'] ?? '');
        $until = $role === 'editor' ? clean_until($b['until'] ?? '') : null;
        // on a schedule: from a time (then the person waits, and the email leaves at the start) and/or until a time
        [$starts, $ends] = share_window($b);
        if ($email === mb_strtolower((string)$u['email'])) fail('share_self', 422);
        $n = (int)q('SELECT (SELECT COUNT(*) FROM ' . t('task_shares') . ' WHERE list_id = ?) + (SELECT COUNT(*) FROM ' . t('task_share_plans') . ' WHERE item = ?)', [$l['id'], (string)$l['id']])->fetchColumn();
        if ($n >= MAX_LIST_PEOPLE) fail('too_many_people', 422);
        record_attempt('share');
        db()->beginTransaction();
        if ($starts !== null) {
            // who already has access keeps it as it is: their end can be changed, a start to come would take it away now
            if (q('SELECT 1 FROM ' . t('task_shares') . ' WHERE list_id = ? AND email = ?', [$l['id'], $email])->fetchColumn()) fail('already_shared', 409);
            share_plan_put(t('task_share_plans'), (string)$l['id'], $email, $role, $until ? ['until' => $until] : null, !empty($b['notify']), $starts, $ends, (int)$u['id']);
        } else {
            grant_share($l, $u, $email, $role, $until, $ends, !empty($b['notify']));
        }
        db()->commit();
        send_json(out_share($l));

    case 'share.role':
        $u = writer();
        $l = share_list($u);
        db()->beginTransaction();
        // another permission: an end of the writing set before no longer holds
        if (!empty(body()['plan'])) share_plan_role(t('task_share_plans'), (string)$l['id'], (int)(body()['id'] ?? 0), share_role(body()['role'] ?? ''), []);
        else q('UPDATE ' . t('task_shares') . ' SET role = ?, write_until = NULL WHERE id = ? AND list_id = ?', [share_role(body()['role'] ?? ''), (int)(body()['id'] ?? 0), $l['id']]);
        touch_list_only($l, (int)$u['id']);
        db()->commit();
        send_json(out_share($l));

    case 'share.until':
        // Writing for a time: the end of the writing of a person who can write ('' = no end)
        $u = writer();
        $l = share_list($u);
        $until = clean_until(body()['until'] ?? '');
        if (!empty(body()['plan'])) {
            $p = share_plan_get(t('task_share_plans'), (string)$l['id'], (int)(body()['id'] ?? 0));
            if ($p && $p['role'] === 'editor') share_plan_role(t('task_share_plans'), (string)$l['id'], (int)$p['id'], 'editor', $until ? ['until' => $until] : []);
        } else {
            q('UPDATE ' . t('task_shares') . ' SET write_until = ? WHERE id = ? AND list_id = ? AND role = \'editor\'', [$until, (int)(body()['id'] ?? 0), $l['id']]);
        }
        touch_list_only($l, (int)$u['id']);
        send_json(out_share($l));

    case 'share.window':
        // Access on a schedule: {id, plan, starts, ends}. For who waits, a start now gives the access at once (email
        // included, if chosen); for who is in, only the end ('' = no end)
        $u = writer();
        $l = share_list($u);
        [$starts, $ends] = share_window(body());
        $id = (int)(body()['id'] ?? 0);
        db()->beginTransaction();
        if (!empty(body()['plan'])) share_plan_window(t('task_share_plans'), (string)$l['id'], $id, $starts, $ends, 'grant_planned');
        else q('UPDATE ' . t('task_shares') . ' SET ends_at = ? WHERE id = ? AND list_id = ?', [$ends, $id, $l['id']]);
        db()->commit();
        send_json(out_share($l));

    case 'share.remove':
        $u = writer();
        $l = share_list($u);
        db()->beginTransaction();
        if (!empty(body()['plan'])) share_plan_remove(t('task_share_plans'), (string)$l['id'], (int)(body()['id'] ?? 0));
        else {
            $who = q('SELECT user_id FROM ' . t('task_shares') . ' WHERE id = ? AND list_id = ?', [(int)(body()['id'] ?? 0), $l['id']])->fetchColumn();
            q('DELETE FROM ' . t('task_shares') . ' WHERE id = ? AND list_id = ?', [(int)(body()['id'] ?? 0), $l['id']]);
            // the tasks given to them go back to nobody (no more reminders for them)
            share_gone((int)$l['id'], $who ? (int)$who : null, (int)$u['id']);
        }
        touch_list_only($l, (int)$u['id']);
        db()->commit();
        send_json(out_share($l));

    case 'invite.create':
        // A single-use link: whoever opens it first, signed in, gets access. A name (who it is for) is optional; it lasts
        // 1 hour, 1 day, 7 or 30 days. Used and expired links stay listed for 30 days.
        $u = writer();
        $l = share_list($u);
        if (too_many_attempts('share', 60, 60)) fail('rate_limited', 429);
        record_attempt('share');
        $b = body();
        $hours = (int)($b['hours'] ?? 168);
        if (!in_array($hours, [1, 24, 168, 720], true)) $hours = 168;
        $token = bin2hex(random_bytes(20));
        q('DELETE FROM ' . t('task_invites') . ' WHERE COALESCE(used_at, expires_at) < ?', [gmdate('Y-m-d H:i:s', time() - 30 * 86400)]);
        q('INSERT INTO ' . t('task_invites') . ' (list_id, token_hash, role, label, created_at, expires_at) VALUES (?,?,?,?,?,?)',
            [$l['id'], hash('sha256', $token), share_role($b['role'] ?? ''), s($b, 'label', 60) ?: null, now_utc(), gmdate('Y-m-d H:i:s', time() + $hours * 3600)]);
        send_json(['ok' => true, 'url' => app_url() . '#/invite/' . $token] + out_share($l));

    case 'invite.remove':
        $u = writer();
        $l = share_list($u);
        q('DELETE FROM ' . t('task_invites') . ' WHERE id = ? AND list_id = ?', [(int)(body()['id'] ?? 0), $l['id']]);
        send_json(out_share($l));

    case 'invite.accept':
        $u = writer();
        if (too_many_attempts('invite', 30, 15)) fail('rate_limited', 429);
        $hash = hash('sha256', (string)(body()['token'] ?? ''));
        db()->beginTransaction();
        $i = q('SELECT i.*, l.lid, l.user_id owner_id FROM ' . t('task_invites') . ' i JOIN ' . t('task_lists') . ' l ON l.id = i.list_id WHERE i.token_hash = ? AND i.expires_at > ? AND i.used_at IS NULL AND l.deleted_at IS NULL FOR UPDATE', [$hash, now_utc()])->fetch();
        if (!$i) {
            db()->rollBack();
            record_attempt('invite');
            fail('token_invalid', 410);
        }
        if ((int)$i['owner_id'] !== (int)$u['id']) {
            $old = q('SELECT role FROM ' . t('task_shares') . ' WHERE list_id = ? AND email = ?', [$i['list_id'], mb_strtolower((string)$u['email'])])->fetchColumn();
            if (!$old || role_rank($i['role']) > role_rank((string)$old))
                q('INSERT INTO ' . t('task_shares') . ' (list_id, user_id, email, role, created_at) VALUES (?,?,?,?,?) ON DUPLICATE KEY UPDATE role = VALUES(role), write_until = NULL, user_id = VALUES(user_id)', [$i['list_id'], $u['id'], mb_strtolower((string)$u['email']), $i['role'], now_utc()]);
            q('UPDATE ' . t('task_invites') . ' SET used_by = ?, used_at = ? WHERE id = ?', [$u['id'], now_utc(), $i['id']]);
            touch_list_only(list_row((int)$i['list_id']), (int)$u['id']);
        }
        db()->commit();
        send_json(['ok' => true, 'list' => $i['lid']]);

    // ================================================================ time tracked (lib/track.php)

    case 'tasks.time.list':
        // The spans of the days from–to (the reports), or all those of a task (its detail); and the timer
        $u = reader();
        if (!empty($_GET['task'])) {
            $x = task_of($u, $_GET['task'], false, false, 'viewer');
            if (!$x) fail('not_found', 404);
            $rows = q(time_select() . ' WHERE e.user_id = ? AND e.task_id = ? ORDER BY e.day DESC, e.start_at DESC, e.id DESC LIMIT 1000', [$u['id'], $x['id']])->fetchAll();
        } else {
            $from = valid_day($_GET['from'] ?? null);
            $to = valid_day($_GET['to'] ?? null);
            if (!$from || !$to || $to < $from) fail('bad_time', 422);
            $rows = q(time_select() . ' WHERE e.user_id = ? AND e.day BETWEEN ? AND ? ORDER BY e.day DESC, e.start_at DESC, e.id DESC LIMIT 20000', [$u['id'], $from, $to])->fetchAll();
        }
        $run = running_time($u);
        send_json(['ok' => true, 'entries' => array_map('out_time', $rows), 'timer' => $run ? out_time($run) : null]);

    case 'tasks.time.start':
        // The timer starts on a task (or a list, or nothing): the one running stops first (one at a time, on every
        // device). Billable when its list has an hourly rate
        $u = writer();
        $b = body();
        $tz = valid_tz($b['tz'] ?? '', 'UTC');
        db()->beginTransaction();
        lock_account($u);
        [$x, $l] = time_target($u, $b);
        $stopped = stop_running($u);
        if (time_count($u) >= MAX_TIME) fail('too_many_times', 422);
        $now = now_utc();
        $eid = new_code('task_time', 'eid');
        q('INSERT INTO ' . t('task_time') . ' (eid, user_id, list_id, task_id, title, note, day, start_at, seconds, running, billable, tz, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,0,1,?,?,?,?)',
            [$eid, $u['id'], $l['id'] ?? null, $x['id'] ?? null, $x['title'] ?? '', s($b, 'note', 500), utc_day($now, $tz), $now, $l && $l['rate'] !== null && (int)$l['user_id'] === (int)$u['id'] ? 1 : 0, $tz, $now, $now]);
        db()->commit();
        $st = $stopped ? time_row($stopped) : null;
        send_json(['ok' => true, 'timer' => out_time(time_of($u, $eid)), 'stopped' => $st ? out_time($st) : null]);

    case 'tasks.time.stop':
        // The timer stops: it becomes a span of its length
        $u = writer();
        db()->beginTransaction();
        lock_account($u);
        $id = stop_running($u);
        db()->commit();
        $e = $id ? time_row($id) : null;
        send_json(['ok' => true, 'entry' => $e ? out_time($e) : null]);

    case 'tasks.time.save':
        // A span written by hand, or a change to one: the day and from–to (an end before the start is the next day) or a
        // length in minutes, the task or list, the note, billable. The timer that runs can change all but its end, and
        // the moment it started (never later than now)
        $u = writer();
        $b = body();
        db()->beginTransaction();
        lock_account($u);
        $old = !empty($b['id']) ? time_of($u, $b['id']) : null;
        if (!empty($b['id']) && !$old) fail('not_found', 404);
        if (!$old && time_count($u) >= MAX_TIME) fail('too_many_times', 422);
        $tz = valid_tz($b['tz'] ?? '', $old['tz'] ?? 'UTC');
        if ($old && !array_key_exists('task', $b) && !array_key_exists('list', $b)) [$taskId, $listId, $title] = [$old['task_id'], $old['list_id'], $old['title']];
        else {
            [$x, $l] = time_target($u, $b);
            [$taskId, $listId, $title] = [$x['id'] ?? null, $l['id'] ?? null, $x['title'] ?? ''];
        }
        $note = array_key_exists('note', $b) ? s($b, 'note', 500) : (string)($old['note'] ?? '');
        $billable = array_key_exists('billable', $b) ? (!empty($b['billable']) ? 1 : 0) : (int)($old['billable'] ?? 0);
        $now = now_utc();
        if ($old && $old['running']) {
            $start = $old['start_at'];
            $day = valid_day($b['day'] ?? null);
            $clock = valid_clock($b['start'] ?? null);
            if ($day && $clock) {
                $start = wall_to_utc($day, $clock, $tz);
                if (!$start || $start > $now) fail('bad_time', 422);
            }
            q('UPDATE ' . t('task_time') . ' SET task_id = ?, list_id = ?, title = ?, note = ?, billable = ?, start_at = ?, day = ?, tz = ?, updated_at = ? WHERE id = ?',
                [$taskId, $listId, $title, $note, $billable, $start, utc_day($start, $tz), $tz, $now, $old['id']]);
            $id = (int)$old['id'];
        } else {
            $day = valid_day($b['day'] ?? null);
            if (!$day) fail('bad_time', 422);
            $from = valid_clock($b['start'] ?? null);
            $to = valid_clock($b['end'] ?? null);
            if ($from && $to) {
                $startAt = wall_to_utc($day, $from, $tz);
                $endAt = wall_to_utc($day, $to, $tz);
                if (!$startAt || !$endAt) fail('bad_time', 422);
                if ($endAt <= $startAt) $endAt = gmdate('Y-m-d H:i:s', strtotime($endAt . ' UTC') + 86400); // past midnight
                $sec = strtotime($endAt . ' UTC') - strtotime($startAt . ' UTC');
            } else {
                $startAt = $endAt = null;
                $sec = (int)round((float)($b['minutes'] ?? 0) * 60);
            }
            if ($sec < ($old ? 1 : 60) || $sec > max(86400, (int)($old['seconds'] ?? 0))) fail('bad_length', 422);
            if ($old) {
                q('UPDATE ' . t('task_time') . ' SET task_id = ?, list_id = ?, title = ?, note = ?, billable = ?, day = ?, start_at = ?, end_at = ?, seconds = ?, tz = ?, updated_at = ? WHERE id = ?',
                    [$taskId, $listId, $title, $note, $billable, $day, $startAt, $endAt, $sec, $tz, $now, $old['id']]);
                $id = (int)$old['id'];
            } else {
                q('INSERT INTO ' . t('task_time') . ' (eid, user_id, list_id, task_id, title, note, day, start_at, end_at, seconds, running, billable, tz, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,0,?,?,?,?)',
                    [new_code('task_time', 'eid'), $u['id'], $listId, $taskId, $title, $note, $day, $startAt, $endAt, $sec, $billable, $tz, $now, $now]);
                $id = (int)db()->lastInsertId();
            }
        }
        db()->commit();
        send_json(['ok' => true, 'entry' => out_time(time_row($id))]);

    case 'tasks.time.delete':
        $u = writer();
        $e = time_of($u, body()['id'] ?? '');
        if (!$e) fail('not_found', 404);
        q('DELETE FROM ' . t('task_time') . ' WHERE id = ?', [$e['id']]);
        send_json(['ok' => true]);

    case 'tasks.schedules':
        $u = reader();
        send_json(['ok' => true, 'schedules' => schedule_todos($u), 'classes' => (profile_prefs(profile($u))['classes'] ?? true) !== false ? class_todos($u) : null]);

    // ================================================================ the other apps of SavOffice

    case 'tasks.calendars':
        // The calendars of one's own in SavCalendar, for "add to calendar" (the first one is made if there is none)
        $u = reader();
        $cals = own_calendars($u, valid_tz($_GET['tz'] ?? '', 'UTC'));
        $p = q('SELECT prefs FROM ' . t('cal_profiles') . ' WHERE user_id = ?', [$u['id']])->fetchColumn();
        send_json(['ok' => true, 'calendars' => array_map(fn($c) => ['id' => $c['cid'], 'name' => $c['name'], 'color' => $c['color']], $cals), 'default' => (json_decode((string)$p, true) ?: [])['defaultCal'] ?? null]);

    case 'tasks.cal.create':
        // A task becomes an event in SavCalendar (the same account): on its due day, or at the day and time chosen
        $u = writer();
        $b = body();
        db()->beginTransaction();
        $x = need_task($u, $b['id'] ?? '', 'editor', true);
        [$eid, $day, $calName] = task_to_event($u, $x, $b);
        q('UPDATE ' . t('task_items') . ' SET cal_eid = ?, updated_at = ? WHERE id = ?', [$eid, now_utc(), $x['id']]);
        touch_list((int)$x['list_id'], [$x['tid']], (int)$u['id']);
        db()->commit();
        send_json(['ok' => true, 'event' => $eid, 'calendar' => $calName, 'link' => rtrim(dirname(rtrim(app_url(), '/')), '/') . '/savcalendar/#/day/' . $day]);

    case 'tasks.sch.create':
        // A task that needs other people becomes a date poll in SavSchedules (the same account): the app then opens it in
        // the editor of SavSchedules, where everything else is set. The task remembers it and shows the date once chosen
        $u = writer();
        $b = body();
        if ((int)q('SELECT COUNT(*) FROM ' . t('schedules') . ' WHERE owner_id = ?', [$u['id']])->fetchColumn() >= MAX_USER_SCHEDULES) fail('too_many_schedules', 422);
        db()->beginTransaction();
        $x = need_task($u, $b['id'] ?? '', 'editor', true);
        $kind = in_array($b['kind'] ?? '', KINDS, true) ? $b['kind'] : 'poll';
        $title = s($b, 'title', 160) ?: mb_substr($x['title'], 0, 160);
        if ($title === '') fail('title_required', 422);
        $set = clean_settings(array_merge(['tz' => valid_tz($b['tz'] ?? '', 'UTC'), 'color' => 'teal'], is_array($b['settings'] ?? null) ? $b['settings'] : []), $kind);
        $opts = clean_options($b['options'] ?? [], $kind);
        if (!$opts) fail('nothing_chosen', 422);
        $pid = new_pid();
        q('INSERT INTO ' . t('schedules') . ' (pid, owner_id, kind, title, descr, place, settings, created_at, updated_at, seen_at) VALUES (?,?,?,?,?,?,?,?,?,?)',
            [$pid, $u['id'], $kind, $title, multiline($b, 'descr', 4000) ?: mb_substr((string)$x['notes'], 0, 4000), s($b, 'place', 200), json_out($set), now_utc(), now_utc(), now_utc()]);
        save_options((int)db()->lastInsertId(), $opts);
        q('UPDATE ' . t('task_items') . ' SET sch_pid = ?, updated_at = ? WHERE id = ?', [$pid, now_utc(), $x['id']]);
        touch_list((int)$x['list_id'], [$x['tid']], (int)$u['id']);
        db()->commit();
        send_json(['ok' => true, 'id' => $pid, 'edit' => rtrim(dirname(rtrim(app_url(), '/')), '/') . '/savschedules/#/e/' . $pid]);

    default:
        fail('not_found', 404);
}
