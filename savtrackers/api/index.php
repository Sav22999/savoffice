<?php
/**
 * SavTrackers — JSON API.  api/index.php?r=<action>
 *
 * Accounts:  the ones of SavSchedules (same users, same session): auth.config, auth.me, auth.register, auth.login (and
 *            the routes of ../identity/identity.php), auth.resend, auth.verify, auth.logout, auth.password,
 *            auth.forgot, auth.reset, auth.profile, auth.export, auth.delete
 * Trackers:  trk.home, trk.prefs, trk.tracker (GET), trk.tracker.save, trk.tracker.star, trk.tracker.share,
 *            trk.tracker.trash, trk.tracker.restore, trk.tracker.delete, trk.tracker.empty_trash, trk.tracker.order
 * Items:     trk.item (GET), trk.item.save, trk.item.star, trk.item.share, trk.item.trash, trk.item.restore, trk.item.delete,
 *            trk.item.empty_trash
 * Photos:    trk.photo.put (POST, the image as the body), trk.photo.fetch (a picture of the Internet), trk.photo (GET:
 *            the image, to the owner or with a read-only link)
 * Import:    trk.import (a recipe from the address of a page)
 * Other apps: trk.cal.create (the dates of an item become an event of SavCalendar, the same account; SavSplits, SavTasks
 *            and SavDrive are asked by the browser through their own API, with the same session)
 * Reports:   report.add {kind: 'tracker' | 'item', s | si} (anyone with a read-only link), master.reports, master.report,
 *            master.suspend: the shared moderation of SavOffice (mod_route() of ../../identity/moderation.php); what is
 *            suspended opens only for its owner (who reads why) and the masters
 * Shared:    trk.shared (GET, without an account: a tracker by its read-only link, or one of its items), trk.shared.item
 *            (an item by its own read-only link)
 *
 * A tracker belongs to one account (lib/trackers.php). Every POST of a signed-in user needs the X-CSRF-Token header
 * (given at sign-in); what grows counts in the space of SavOffice of the account (../savdrive/lib/space.php).
 *
 * SavOffice Admin: master.overview, the numbers of the app (accounts, and how many of its things: never their content),
 * for the masters (master_emails) only.
 */

declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/include/maintenance-gate.php'; // SavOffice in maintenance: its page, before anything else

require __DIR__ . '/../lib/bootstrap.php';
require __DIR__ . '/../lib/trackers.php';
require_once dirname(__DIR__, 2) . '/savdrive/lib/space.php'; // one space for the whole of SavOffice

header('X-Robots-Tag: noindex');
set_exception_handler(function (Throwable $e) {
    if ($e->getMessage() === 'not_installed') fail('not_installed', 503);
    if (db_in_transaction()) db()->rollBack();
    error_log('SavTrackers API: ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
    send_json(['ok' => false, 'error' => 'server', 'detail' => config_value('debug', false) ? $e->getMessage() : null], 500);
});

$r = (string)($_GET['r'] ?? '');

if ($r === 'auth.config' && !credentials()) send_json(['ok' => true, 'installed' => false]);
if (!credentials()) fail('not_installed', 503);

if ($_SERVER['REQUEST_METHOD'] === 'POST' && $r !== 'trk.photo.put' && stripos((string)($_SERVER['CONTENT_TYPE'] ?? ''), 'application/json') !== 0) fail('bad_request', 415);
remember_app_url();

function only(string $method): void
{
    if ($_SERVER['REQUEST_METHOD'] !== $method) fail('bad_request', 405);
}

const SPACE_APP = 'savtrackers';

/** Whether the account can keep $more bytes more in its space of SavOffice (never refuses when SavDrive cannot be reached). */
function room_for(array $u, int $more): bool
{
    return savspace_allows((string)$u['email'], SPACE_APP, $more, trk_bytes((int)$u['id']));
}

function writer(bool $unverifiedOk = false): array
{
    only('POST');
    $u = require_user($unverifiedOk);
    require_csrf($u);
    // a write that would go beyond the space of SavOffice is refused; then what the app keeps is counted again
    savspace_gate($u, SPACE_APP, (string)($GLOBALS['r'] ?? ''), fn() => trk_bytes((int)$u['id']), fn() => fail('quota', 413));
    return $u;
}

function reader(): array
{
    only('GET');
    $u = require_user();
    savspace_touch($u, SPACE_APP, fn() => trk_bytes((int)$u['id']));
    return $u;
}

/** After a photo arrived: the space of SavOffice learns what the app keeps now. */
function report_space(array $u): void
{
    register_shutdown_function(static function () use ($u) {
        try {
            savspace_report((string)$u['email'], SPACE_APP, trk_bytes((int)$u['id']));
        } catch (Throwable $e) { /* never in the way */
        }
    });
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


// ---------- SavAccount: signing in and joining an account that already exists ----------

require dirname(__DIR__, 2) . '/identity/identity.php';

/** The language of the messages of the sign-in: the app sends it with every request. */
function identity_lang(): string
{
    $h = strtolower((string)($_SERVER['HTTP_X_LANG'] ?? ($_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? '')));
    return strpos($h, 'it') === 0 ? 'it' : 'en';
}

identity_setup([
    'name' => 'SavTrackers', 'cookie' => 'savtrackers', 'lang' => fn() => identity_lang(),
    'fail' => function (string $code, int $http): void {
        fail($code, $http);
    },
    'accepted' => fn(array $b) => !empty($b['acceptTerms']),
    'create' => fn(array $who, array $b) => new_user($who['name'] ?: explode('@', $who['email'])[0], $who['email'], '', null, ui_lang($b)),
    'writer' => fn() => writer(),
]);
identity_route($r);

// Reports of what a read-only link shows (a tracker, an item) and their review by the masters: the same routes in every app
require_once dirname(__DIR__, 2) . '/identity/moderation.php';
mod_setup('savtrackers', 'tracker_');
mod_route($r, [
    'kinds' => ['tracker', 'item'],
    'find' => function (array $b, ?array $u): ?array {
        // what the reporter sees: a whole tracker (s), one item of it (s + i) or an item by its own link (si)
        if (!empty($b['si'])) { [$t, $i] = shared_item($b['si']); return ['kind' => 'item', 'id' => (int)$i['id'], 'token' => null, 'owner_id' => (int)$t['owner_id']]; }
        $t = shared_tracker($b['s'] ?? '');
        if (!empty($b['i'])) { $i = need_item($t, $b['i']); return ['kind' => 'item', 'id' => (int)$i['id'], 'token' => null, 'owner_id' => (int)$t['owner_id']]; }
        return ['kind' => 'tracker', 'id' => (int)$t['id'], 'token' => null, 'owner_id' => (int)$t['owner_id']];
    },
    'describe' => function (array $x): ?array {
        if ($x['content_kind'] === 'item') {
            $i = q('SELECT i.title, i.iid, i.share_code, t.share_code ts FROM ' . t('tracker_items') . ' i JOIN ' . t('tracker_trackers') . ' t ON t.id = i.tracker_id WHERE i.id = ? AND i.deleted_at IS NULL AND t.deleted_at IS NULL', [(int)$x['content_id']])->fetch();
            if (!$i) return null;
            $look = $i['share_code'] ? '/savtrackers/#/si/' . $i['share_code'] : ($i['ts'] ? '/savtrackers/#/s/' . $i['ts'] . '/i/' . $i['iid'] : null);
            return ['title' => $i['title'] !== '' ? $i['title'] : $i['iid'], 'look' => $look];
        }
        $t = q('SELECT name, tkid, share_code FROM ' . t('tracker_trackers') . ' WHERE id = ? AND deleted_at IS NULL', [(int)$x['content_id']])->fetch();
        return $t ? ['title' => $t['name'] !== '' ? $t['name'] : $t['tkid'], 'look' => $t['share_code'] ? '/savtrackers/#/s/' . $t['share_code'] : null] : null;
    },
    'owner' => function (string $k, int $id): ?int {
        $o = $k === 'item' ? q('SELECT t.owner_id FROM ' . t('tracker_items') . ' i JOIN ' . t('tracker_trackers') . ' t ON t.id = i.tracker_id WHERE i.id = ?', [$id])->fetchColumn()
            : q('SELECT owner_id FROM ' . t('tracker_trackers') . ' WHERE id = ?', [$id])->fetchColumn();
        return $o !== false ? (int)$o : null;
    },
]);

// ---------- what the routes share ----------

/** INSERT INTO `table` (a, b…) VALUES (?, ?…); the new id. */
function insert_row(string $table, array $f): int
{
    q('INSERT INTO ' . t($table) . ' (' . implode(', ', array_map(fn($k) => "`$k`", array_keys($f))) . ') VALUES (' . implode(',', array_fill(0, count($f), '?')) . ')', array_values($f));
    return (int)db()->lastInsertId();
}

/** UPDATE `table` SET a = ?, b = ? … WHERE id = ? */
function update_row(string $table, int $id, array $f): void
{
    if (!$f) return;
    $f['updated_at'] = now_utc();
    q('UPDATE ' . t($table) . ' SET ' . implode(', ', array_map(fn($k) => "`$k` = ?", array_keys($f))) . ' WHERE id = ?', array_merge(array_values($f), [$id]));
}

function tracker_row(int $id): array
{
    return q('SELECT * FROM ' . t('tracker_trackers') . ' WHERE id = ?', [$id])->fetch();
}

/** A new code for a read-only link, or the one there is: on, new (the old one stops), off. */
function share_code(?string $now, string $mode): ?string
{
    return $mode === 'off' ? null : (($mode === 'new' || !$now) ? rid(20) : $now);
}

switch ($r) {

    // ================================================================ SavOffice Admin

    case 'master.overview':
        // the numbers of the app for SavOffice Admin (Settings), only for the masters (master_emails): counts, never the content
        if (!is_master(require_user())) fail('forbidden', 403);
        send_json(['ok' => true] + admin_numbers(['users' => 'tracker_profiles', 'trackers' => 'tracker_trackers', 'items' => 'tracker_items', 'photos' => 'tracker_photos']) + ['reports' => mod_open_count()]);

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
        // Everything SavTrackers keeps of the account, as one JSON file (the photos are in the backup of each tracker)
        $u = reader();
        header('Content-Disposition: attachment; filename="savtrackers-data.json"');
        send_json(['app' => 'SavTrackers', 'exported' => gmdate('c'), 'account' => ['name' => $u['name'], 'email' => $u['email'], 'created' => iso($u['created_at'])],
            'prefs' => profile_prefs(profile($u))] + export_of($u));

    case 'auth.delete':
        $u = writer(true);
        $b = body();
        $row = user_row($u['id']);
        if ($row['password_hash'] !== '' && !password_verify((string)($b['password'] ?? ''), $row['password_hash'])) fail('bad_password', 422);
        // the trackers go with the account (the tables reference it): first the files of their photos
        delete_files_where('tracker_id', q('SELECT id FROM ' . t('tracker_trackers') . ' WHERE owner_id = ?', [$u['id']])->fetchAll(PDO::FETCH_COLUMN));
        db()->prepare('DELETE FROM ' . t('users') . ' WHERE id = ?')->execute([$u['id']]);
        set_auth_cookie('', time() - 3600);
        send_json(['ok' => true]);

    // ================================================================ trackers

    case 'trk.home':
        // The trackers of the account, each with how many items it has and the covers of the newest
        $u = reader();
        trk_sweep();
        trk_purge((int)$u['id']); // the trash keeps a tracker or an item TRASH_DAYS, then it goes for good
        send_json(['ok' => true, 'trackers' => home_of($u), 'prefs' => (object)profile_prefs(profile($u))]);

    case 'trk.prefs':
        // Settings of SavTrackers (look, maps): read by the app
        $u = writer();
        profile($u);
        $p = json_out((object)(is_array(body()['prefs'] ?? null) ? body()['prefs'] : []));
        if (strlen($p) > 16000) fail('bad_request', 413);
        q('UPDATE ' . t('tracker_profiles') . ' SET prefs = ? WHERE user_id = ?', [$p, $u['id']]);
        send_json(['ok' => true]);

    case 'trk.tracker':
        // A tracker of the account with all its items (the tracks thinned: the whole of an item comes with trk.item; full=1 all of it, for a backup)
        $u = reader();
        $t = need_tracker($u, $_GET['t'] ?? '');
        trk_purge(null, (int)$t['id']); // its items in the trash for more than TRASH_DAYS go for good
        send_json(['ok' => true] + tracker_page($t, true, !empty($_GET['full'])));

    case 'trk.tracker.save':
        // A new tracker (no id) or what is sent of one of the account: name, icon, color, fields, settings
        $u = writer();
        $b = body();
        $f = [];
        if (array_key_exists('name', $b)) {
            $f['name'] = str_of($b['name'], 120);
            if ($f['name'] === '') fail('name_required', 422);
        }
        if (array_key_exists('icon', $b)) $f['icon'] = icon_of($b['icon']);
        if (array_key_exists('color', $b)) $f['color'] = color_of($b['color']);
        if (array_key_exists('fields', $b)) $f['fields'] = json_out(clean_fields($b['fields']));
        if (array_key_exists('settings', $b)) $f['settings'] = json_out(clean_settings($b['settings']));
        if (!empty($b['id'])) {
            $t = need_tracker($u, $b['id']);
            update_row('tracker_trackers', (int)$t['id'], $f);
            send_json(['ok' => true, 'tracker' => out_tracker(tracker_row((int)$t['id']))]);
        }
        if (!isset($f['name'])) fail('name_required', 422);
        if ((int)q('SELECT COUNT(*) FROM ' . t('tracker_trackers') . ' WHERE owner_id = ?', [$u['id']])->fetchColumn() >= MAX_TRACKERS) fail('too_many_trackers', 422);
        profile($u);
        $f += ['fields' => '[]', 'settings' => json_out(clean_settings([]))];
        $id = insert_row('tracker_trackers', $f + ['tkid' => rid(12), 'owner_id' => $u['id'], 'template' => preg_match('/^[a-z]{0,20}$/', (string)($b['template'] ?? '')) ? (string)($b['template'] ?? '') : '',
                'position' => (int)q('SELECT COALESCE(MAX(position), -1) + 1 FROM ' . t('tracker_trackers') . ' WHERE owner_id = ?', [$u['id']])->fetchColumn(), 'created_at' => now_utc(), 'updated_at' => now_utc()]);
        send_json(['ok' => true, 'tracker' => out_tracker(tracker_row($id))]);

    case 'trk.tracker.star':
        $u = writer();
        $t = need_tracker($u, body()['id'] ?? '');
        q('UPDATE ' . t('tracker_trackers') . ' SET starred = ? WHERE id = ?', [empty(body()['on']) ? 0 : 1, $t['id']]);
        send_json(['ok' => true]);

    case 'trk.tracker.order':
        // The trackers of the home in the order given (their ids)
        $u = writer();
        foreach (array_values(array_filter(array_map(fn($x) => id_of($x, 16), is_array(body()['ids'] ?? null) ? body()['ids'] : []))) as $i => $tkid) {
            q('UPDATE ' . t('tracker_trackers') . ' SET position = ? WHERE tkid = ? AND owner_id = ?', [$i, $tkid, $u['id']]);
        }
        send_json(['ok' => true]);

    case 'trk.tracker.share':
        // The read-only link of the whole tracker: on (a new link, or the one it has), new (the old one stops), off
        $u = writer();
        $b = body();
        $t = need_tracker($u, $b['id'] ?? '');
        $code = share_code($t['share_code'], (string)($b['mode'] ?? 'on'));
        q('UPDATE ' . t('tracker_trackers') . ' SET share_code = ? WHERE id = ?', [$code, $t['id']]);
        send_json(['ok' => true, 'share' => $code]);

    case 'trk.tracker.trash':
    case 'trk.tracker.restore':
        // To the trash (its read-only links stop working, it leaves the lists, SavCalendar and the counts; its items and
        // photos are kept) and back. After TRASH_DAYS in the trash it goes for good (trk_purge)
        $u = writer();
        $t = need_tracker($u, body()['id'] ?? '', true);
        q('UPDATE ' . t('tracker_trackers') . ' SET deleted_at = ? WHERE id = ?', [$r === 'trk.tracker.trash' ? now_utc() : null, $t['id']]);
        send_json(['ok' => true]);

    case 'trk.tracker.delete':
        // A tracker, for good (from the trash, or right away): its items, its photos and their files
        $u = writer();
        $t = need_tracker($u, body()['id'] ?? '', true);
        delete_files_where('tracker_id', [(int)$t['id']]);
        q('DELETE FROM ' . t('tracker_trackers') . ' WHERE id = ?', [$t['id']]);
        send_json(['ok' => true]);

    case 'trk.tracker.empty_trash':
        // Every tracker in the trash of the account, for good
        $u = writer();
        $ids = q('SELECT id FROM ' . t('tracker_trackers') . ' WHERE owner_id = ? AND deleted_at IS NOT NULL', [$u['id']])->fetchAll(PDO::FETCH_COLUMN);
        if ($ids) {
            delete_files_where('tracker_id', $ids);
            q('DELETE FROM ' . t('tracker_trackers') . ' WHERE id IN (' . implode(',', array_fill(0, count($ids), '?')) . ')', array_map('intval', $ids));
        }
        send_json(['ok' => true, 'deleted' => count($ids)]);

    // ================================================================ items

    case 'trk.item':
        // An item of a tracker of the account, whole (its tracks too)
        $u = reader();
        $t = need_tracker($u, $_GET['t'] ?? '');
        send_json(['ok' => true, 'item' => out_item(need_item($t, $_GET['i'] ?? ''), jdec($t['fields']), false)]);

    case 'trk.item.save':
        // A new item (no iid) or the title and the values of one: the values are the whole of its data, cleaned by the fields
        $u = writer();
        $b = body();
        $t = need_tracker($u, $b['tracker'] ?? '');
        $fields = jdec($t['fields']);
        $f = [];
        if (array_key_exists('title', $b)) $f['title'] = str_of($b['title'], 200);
        if (array_key_exists('data', $b)) {
            $data = clean_data($fields, $b['data']);
            $f['data'] = json_out((object)$data);
            if (strlen($f['data']) > MAX_ITEM_BYTES) fail('item_big', 413);
        }
        if (!empty($b['id'])) {
            $i = need_item($t, $b['id']);
            update_row('tracker_items', (int)$i['id'], $f);
            if (isset($data)) forget_photos($i, $fields, $data);
        } else {
            if ((int)q('SELECT COUNT(*) FROM ' . t('tracker_items') . ' WHERE tracker_id = ?', [$t['id']])->fetchColumn() >= MAX_ITEMS) fail('too_many_items', 422);
            $f += ['title' => '', 'data' => '{}'];
            $i = ['id' => insert_row('tracker_items', $f + ['iid' => rid(12), 'tracker_id' => $t['id'], 'created_at' => now_utc(), 'updated_at' => now_utc()])];
        }
        q('UPDATE ' . t('tracker_trackers') . ' SET updated_at = ? WHERE id = ?', [now_utc(), $t['id']]);
        send_json(['ok' => true, 'item' => out_item(q('SELECT * FROM ' . t('tracker_items') . ' WHERE id = ?', [$i['id']])->fetch(), $fields, false)]);

    case 'trk.item.star':
        $u = writer();
        $t = need_tracker($u, body()['tracker'] ?? '');
        $i = need_item($t, body()['id'] ?? '');
        q('UPDATE ' . t('tracker_items') . ' SET starred = ? WHERE id = ?', [empty(body()['on']) ? 0 : 1, $i['id']]);
        send_json(['ok' => true]);

    case 'trk.item.share':
        // The read-only link of one item alone: on, new, off
        $u = writer();
        $b = body();
        $t = need_tracker($u, $b['tracker'] ?? '');
        $i = need_item($t, $b['id'] ?? '');
        $code = share_code($i['share_code'], (string)($b['mode'] ?? 'on'));
        q('UPDATE ' . t('tracker_items') . ' SET share_code = ? WHERE id = ?', [$code, $i['id']]);
        send_json(['ok' => true, 'share' => $code]);

    case 'trk.item.trash':
    case 'trk.item.restore':
        // Items to the trash of their tracker (out of every list, count, map and statistic; their own links stop working)
        // and back (ids: a list). After TRASH_DAYS there they go for good (trk_purge)
        $u = writer();
        $b = body();
        $t = need_tracker($u, $b['tracker'] ?? '');
        $iids = array_values(array_filter(array_map(fn($x) => id_of($x, 16), is_array($b['ids'] ?? null) ? $b['ids'] : [$b['id'] ?? ''])));
        if (!$iids) fail('not_found', 404);
        $n = q('UPDATE ' . t('tracker_items') . ' SET deleted_at = ? WHERE tracker_id = ? AND iid IN (' . implode(',', array_fill(0, count($iids), '?')) . ')',
            array_merge([$r === 'trk.item.trash' ? now_utc() : null, $t['id']], $iids))->rowCount();
        q('UPDATE ' . t('tracker_trackers') . ' SET updated_at = ? WHERE id = ?', [now_utc(), $t['id']]);
        send_json(['ok' => true, 'changed' => $n]);

    case 'trk.item.empty_trash':
        // Every item in the trash of a tracker, for good, with their photos
        $u = writer();
        $t = need_tracker($u, body()['tracker'] ?? '');
        $ids = q('SELECT id FROM ' . t('tracker_items') . ' WHERE tracker_id = ? AND deleted_at IS NOT NULL', [$t['id']])->fetchAll(PDO::FETCH_COLUMN);
        if ($ids) {
            delete_files_where('item_id', $ids);
            q('DELETE FROM ' . t('tracker_items') . ' WHERE id IN (' . implode(',', array_fill(0, count($ids), '?')) . ')', array_map('intval', $ids));
        }
        send_json(['ok' => true, 'deleted' => count($ids)]);

    case 'trk.item.delete':
        // Items, for good (from the trash, or right away), with their photos (ids: a list)
        $u = writer();
        $b = body();
        $t = need_tracker($u, $b['tracker'] ?? '');
        $iids = array_values(array_filter(array_map(fn($x) => id_of($x, 16), is_array($b['ids'] ?? null) ? $b['ids'] : [$b['id'] ?? ''])));
        if (!$iids) fail('not_found', 404);
        $ids = q('SELECT id FROM ' . t('tracker_items') . ' WHERE tracker_id = ? AND iid IN (' . implode(',', array_fill(0, count($iids), '?')) . ')', array_merge([$t['id']], $iids))->fetchAll(PDO::FETCH_COLUMN);
        if ($ids) {
            delete_files_where('item_id', $ids);
            q('DELETE FROM ' . t('tracker_items') . ' WHERE id IN (' . implode(',', array_fill(0, count($ids), '?')) . ')', $ids);
        }
        send_json(['ok' => true, 'deleted' => count($ids)]);

    // ================================================================ photos

    case 'trk.photo.put':
        // A photo for an item: the body is the image itself (at most MAX_PHOTO_BYTES). The item shows it once its data names it.
        only('POST');
        $u = require_user();
        require_csrf($u);
        if (too_many_attempts('trk_photo', 400, 60)) fail('rate_limited', 429);
        record_attempt('trk_photo');
        $t = need_tracker($u, $_GET['t'] ?? '');
        $i = need_item($t, $_GET['i'] ?? '');
        if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0) > MAX_PHOTO_BYTES) fail('photo_big', 413);
        $bytes = (string)file_get_contents('php://input', false, null, 0, MAX_PHOTO_BYTES + 1);
        if (strlen($bytes) > MAX_PHOTO_BYTES) fail('photo_big', 413);
        if ($bytes === '') fail('photo_type', 422);
        $photo = store_photo($t, $i, $bytes, fn(int $n) => room_for($u, $n));
        report_space($u);
        send_json(['ok' => true, 'photo' => $photo]);

    case 'trk.photo.fetch':
        // A picture of the Internet (the one of an imported recipe) kept as a photo of an item
        $u = writer();
        $b = body();
        if (too_many_attempts('trk_import', 60, 60)) fail('rate_limited', 429);
        record_attempt('trk_import');
        $t = need_tracker($u, $b['tracker'] ?? '');
        $i = need_item($t, $b['id'] ?? '');
        require __DIR__ . '/../lib/import.php';
        $photo = store_photo($t, $i, fetch_image((string)($b['url'] ?? '')), fn(int $n) => room_for($u, $n));
        report_space($u);
        send_json(['ok' => true, 'photo' => $photo]);

    case 'trk.photo':
        // A photo: to the owner (t=<tracker>), with the read-only link of the tracker (s=<code>) or of the item (si=<code>); small=1 a thumbnail
        only('GET');
        $pid = valid_pid($_GET['p'] ?? '');
        if (!empty($_GET['s']) || !empty($_GET['si'])) {
            if (too_many_attempts('trk_shared', 3000, 10)) fail('rate_limited', 429);
            if (!empty($_GET['si'])) serve_photo($pid, null, (int)shared_item($_GET['si'])[1]['id'], !empty($_GET['small']));
            serve_photo($pid, (int)shared_tracker($_GET['s'])['id'], null, !empty($_GET['small']));
        }
        serve_photo($pid, (int)need_tracker(require_user(), $_GET['t'] ?? '')['id'], null, !empty($_GET['small']));

    // ================================================================ a recipe from the Internet

    case 'trk.import':
        // The draft of a recipe read from the address of a page (schema.org Recipe): the browser makes the item of it
        $u = writer();
        if (too_many_attempts('trk_import', 60, 60)) fail('rate_limited', 429);
        record_attempt('trk_import');
        require __DIR__ . '/../lib/import.php';
        send_json(['ok' => true, 'recipe' => import_recipe((string)(body()['url'] ?? ''))]);

    // ================================================================ other apps of SavOffice

    case 'trk.cal.create':
        // The dates of an item (a day, or from s to e) become an event of a whole day in one's own calendar of
        // SavCalendar, with a link back to the item
        $u = writer();
        $b = body();
        $t = need_tracker($u, $b['tracker'] ?? '');
        $i = need_item($t, $b['id'] ?? '');
        $s = day_of($b['s'] ?? '');
        $e = day_of($b['e'] ?? '') ?: $s;
        if (!$s || $e < $s) fail('bad_time', 422);
        require __DIR__ . '/../lib/apps.php';
        [$eid, $calName] = item_to_event($u, $t, $i, $s, $e, (string)($b['tz'] ?? 'UTC'));
        send_json(['ok' => true, 'event' => $eid, 'calendar' => $calName, 'link' => rtrim(dirname(rtrim(app_url(), '/')), '/') . '/savcalendar/#/day/' . $s]);

    // ================================================================ read-only links

    case 'trk.shared':
        // A tracker by its read-only link, without an account: the tracker and its items (i=<iid>: one item, whole)
        only('GET');
        if (too_many_attempts('trk_shared', 3000, 10)) fail('rate_limited', 429);
        $t = shared_tracker($_GET['s'] ?? '');
        $owner = user_row((int)$t['owner_id']);
        if (!empty($_GET['i'])) {
            $i = need_item($t, $_GET['i']);
            trk_not_suspended('item', (int)$i['id']); // an item the administrators suspended does not open through the tracker either
            send_json(['ok' => true, 'by' => (string)($owner['name'] ?? ''), 'tracker' => out_tracker($t, false), 'item' => out_item($i, jdec($t['fields']), false, false)]);
        }
        send_json(['ok' => true, 'by' => (string)($owner['name'] ?? '')] + tracker_page($t, false));

    case 'trk.shared.item':
        // One item by its own read-only link, without an account, with the fields of its tracker
        only('GET');
        if (too_many_attempts('trk_shared', 3000, 10)) fail('rate_limited', 429);
        [$t, $i] = shared_item($_GET['si'] ?? '');
        $owner = user_row((int)$t['owner_id']);
        send_json(['ok' => true, 'by' => (string)($owner['name'] ?? ''), 'tracker' => out_tracker($t, false), 'item' => out_item($i, jdec($t['fields']), false, false)]);

    default:
        fail('not_found', 404);
}
