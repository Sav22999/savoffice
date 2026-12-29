<?php
/**
 * SavScores — JSON API.  api/index.php?r=<action>
 *
 * Accounts:     the ones of SavSchedules (same users, same session): auth.config, auth.me, auth.register, auth.login
 *               (and the routes of ../identity/identity.php), auth.resend, auth.verify, auth.logout, auth.password, auth.forgot,
 *               auth.reset, auth.profile, auth.export, auth.delete
 * Scores:       sc.init, sc.prefs, sc.get, sc.create, sc.save, sc.duplicate, sc.star, sc.trash, sc.restore, sc.delete, sc.empty_trash
 * Catalogue:    without an account: pub.list, pub.get, pub.thumb, pub.composers, pub.cols, pub.col, pub.played;
 *               with one: pub.of, pub.publish, pub.unpublish, pub.copy, pub.like, pub.mine, pub.block, pub.blocked, col.save,
 *               col.delete, col.add, col.remove, col.order (lib/catalog.php)
 * Reports:      report.add (anybody: a score or a public collection of the Catalogue), master.reports, master.report,
 *               master.suspend: the shared moderation of SavOffice (mod_route() of ../../identity/moderation.php)
 *
 * SavDocuments, SavPresentations, SavBooks and SavNotebooks read sc.init and sc.get from their own pages ("Insert a score"):
 * same site, and the cookie of the session goes with every request to /savscores/.
 *
 * Every POST of a signed-in user needs the X-CSRF-Token header (given at sign-in).
 *
 * The external sources of the Catalogue (OpenScore, lib/external.php), for anybody: ext.search, ext.composers, ext.get, ext.file
 * (the .mxl of a score, read from GitHub at the commit of the index); for an account, ext.like (among its favourites).
 *
 * SavOffice Admin: master.overview, the numbers of the app (accounts, and how many of its things: never their content),
 * for the masters (master_emails) only; Settings of /admin/ asks it. The Catalogue: master.pubs, master.pub (suspend or
 * restore), master.library (the scores of the library of SavScores in the public domain: how many, or POST: published or updated).
 */

declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/include/maintenance-gate.php'; // SavOffice in maintenance: its page, before anything else

require __DIR__ . '/../lib/bootstrap.php';
require __DIR__ . '/../lib/scores.php';
require __DIR__ . '/../lib/catalog.php';
require __DIR__ . '/../lib/library.php';
require __DIR__ . '/../lib/external.php';

header('X-Robots-Tag: noindex');
set_exception_handler(function (Throwable $e) {
    if ($e->getMessage() === 'not_installed') fail('not_installed', 503);
    if (db_in_transaction()) db()->rollBack();
    error_log('SavScores API: ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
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
const SPACE_APP = 'savscores';

/** What a person keeps in SavScores: the scores. It counts in their space of SavOffice. */
function space_bytes(array $u): int
{
    $st = db()->prepare('SELECT COALESCE(SUM(bytes),0) FROM ' . t('sc_scores') . ' WHERE user_id = ?');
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
    return ['folders' => [], 'items' => array_map(fn($b) => [$b['sid'], $b['title'], null, (int)$b['bytes'], $b['updated_at'], '#/s/' . $b['sid']],
        $all('SELECT sid, title, bytes, updated_at FROM ' . t('sc_scores') . ' WHERE user_id = ? AND trashed_at IS NULL ORDER BY updated_at DESC LIMIT 3000'))];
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
    'name' => 'SavScores', 'cookie' => 'savscores', 'lang' => fn() => identity_lang(),
    'fail' => function (string $code, int $http): void {
        fail($code, $http);
    },
    'accepted' => fn(array $b) => !empty($b['acceptTerms']),
    'create' => fn(array $who, array $b) => new_user($who['name'] ?: explode('@', $who['email'])[0], $who['email'], '', null, ui_lang($b)),
    'after' => function (int $uid, array $b): void {
        sc_claim_shares(user_row($uid));
    },
    'writer' => fn() => writer(),
]);
identity_route($r);

// Reports of what the Catalogue shows (a published score, a public collection) and their review by the masters: the same
// routes in every app. A suspension is the status of the score or of the collection, with the note its owner reads.
require_once dirname(__DIR__, 2) . '/identity/moderation.php';
mod_setup('savscores', 'sc_');
mod_route($r, [
    'kinds' => ['score', 'collection', 'sharedscore'],
    'find' => function (array $b, ?array $u): ?array {
        $u = $u ? visitor() : null;
        // a score shared with a link (?s=<sid>): whoever has the link can report it
        if (($b['kind'] ?? '') === 'sharedscore') { $s = shared_score((string)($b['id'] ?? ''), $u); if (!$s) fail('shared_not_found', 404); return ['kind' => 'sharedscore', 'id' => (int)$s['id'], 'token' => null, 'owner_id' => (int)$s['user_id']]; }
        if (($b['kind'] ?? '') === 'collection') { $c = col_seen((string)($b['id'] ?? ''), $u); return ['kind' => 'collection', 'id' => (int)$c['id'], 'token' => null, 'owner_id' => (int)$c['user_id']]; }
        $p = pub_seen((string)($b['id'] ?? ''), $u);
        return ['kind' => 'score', 'id' => (int)$p['id'], 'token' => null, 'owner_id' => (int)$p['user_id']];
    },
    'describe' => function (array $x): ?array {
        if ($x['content_kind'] === 'sharedscore') {
            $s = q('SELECT sid, title, trashed_at FROM ' . t('sc_scores') . ' WHERE id = ?', [(int)$x['content_id']])->fetch();
            return $s && !$s['trashed_at'] ? ['title' => $s['title'], 'look' => '/savscores/?s=' . $s['sid']] : null;
        }
        if ($x['content_kind'] === 'collection') {
            $c = q('SELECT cid, title FROM ' . t('sc_cols') . ' WHERE id = ?', [(int)$x['content_id']])->fetch();
            return $c ? ['title' => $c['title'], 'look' => '/savscores/?collection=' . $c['cid']] : null;
        }
        $p = q('SELECT pid, title, composer FROM ' . t('sc_pubs') . ' WHERE id = ?', [(int)$x['content_id']])->fetch();
        return $p ? ['title' => $p['title'] . ($p['composer'] !== '' ? ' – ' . $p['composer'] : ''), 'look' => '/savscores/?c=' . $p['pid']] : null;
    },
    'owner' => function (string $k, int $id): ?int {
        $o = q('SELECT user_id FROM ' . t($k === 'collection' ? 'sc_cols' : ($k === 'sharedscore' ? 'sc_scores' : 'sc_pubs')) . ' WHERE id = ?', [$id])->fetchColumn();
        return $o !== false ? (int)$o : null;
    },
    // a shared score is suspended in the shared table of SavOffice (its link stops working; the score stays its owner's)
    'suspended' => fn(string $k, int $id) => $k === 'sharedscore' ? mod_is_suspended($k, $id) : q('SELECT status FROM ' . t($k === 'collection' ? 'sc_cols' : 'sc_pubs') . ' WHERE id = ?', [$id])->fetchColumn() === 'suspended',
    'suspend' => fn(array $admin, string $k, int $id, bool $on, string $note) => $k === 'sharedscore' ? mod_suspend($admin, $k, $id, $on, $note) : pub_suspend($admin, $k, $id, $on, $note),
]);

switch ($r) {

    // ================================================================ SavOffice Admin

    case 'master.overview':
        // the numbers of the app for SavOffice Admin (Settings), only for the masters (master_emails): counts, never the content
        if (!is_master(require_user())) fail('forbidden', 403);
        $one = fn(string $sql) => (int)db()->query($sql)->fetchColumn();
        send_json(['ok' => true] + admin_numbers(['users' => 'sc_profiles', 'scores' => 'sc_scores', 'published' => 'sc_pubs', 'collections' => 'sc_cols', 'likes' => 'sc_likes'])
            + ['suspended' => $one('SELECT COUNT(*) FROM ' . t('sc_pubs') . " WHERE status = 'suspended'"), 'reports' => mod_open_count(),
                'copies' => $one('SELECT COALESCE(SUM(copies),0) FROM ' . t('sc_pubs')), 'plays' => $one('SELECT COALESCE(SUM(plays),0) FROM ' . t('sc_pubs'))]);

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
        // Everything the scores keep of the account, as one JSON file (polls, slots and calendars are exported by their apps)
        $u = reader();
        $p = profile($u);
        $scores = array_map(fn($b) => out_score($b), q('SELECT * FROM ' . t('sc_scores') . ' WHERE user_id = ? ORDER BY created_at', [$u['id']])->fetchAll());
        foreach ($scores as &$b) unset($b['thumb']);
        unset($b);
        header('Content-Disposition: attachment; filename="savscores-data.json"');
        $pubs = array_map(fn($x) => pub_card($x, false, true) + ['about' => $x['about']], q('SELECT ' . PUB_CARD_COLS . ' FROM ' . t('sc_pubs') . ' p WHERE p.user_id = ? ORDER BY p.published_at', [$u['id']])->fetchAll());
        foreach ($pubs as &$x) unset($x['thumb'], $x['score']);
        unset($x);
        $cols = array_map(fn($c) => ['title' => $c['title'], 'about' => $c['about'], 'by' => $c['byname'], 'public' => (bool)(int)$c['public'], 'created' => iso($c['created_at']),
            'scores' => q('SELECT p.pid FROM ' . t('sc_col_items') . ' i JOIN ' . t('sc_pubs') . ' p ON p.id = i.pub_id WHERE i.col_id = ? ORDER BY i.pos', [$c['id']])->fetchAll(PDO::FETCH_COLUMN)], q('SELECT * FROM ' . t('sc_cols') . ' WHERE user_id = ?', [$u['id']])->fetchAll());
        $likes = q('SELECT p.pid FROM ' . t('sc_likes') . ' l JOIN ' . t('sc_pubs') . ' p ON p.id = l.pub_id WHERE l.user_id = ?', [$u['id']])->fetchAll(PDO::FETCH_COLUMN);
        $likes = array_merge($likes, array_map(fn($x) => 'x:' . $x, q('SELECT ext_id FROM ' . t('sc_ext_likes') . ' WHERE user_id = ?', [$u['id']])->fetchAll(PDO::FETCH_COLUMN)));
        send_json(['app' => 'SavScores', 'exported' => gmdate('c'), 'account' => ['name' => $u['name'], 'email' => $u['email'], 'created' => iso($u['created_at'])],
            'prefs' => profile_prefs($p), 'scores' => $scores, 'catalogue' => ['published' => $pubs, 'collections' => $cols, 'likes' => $likes, 'blocked' => q('SELECT byname FROM ' . t('sc_blocks') . ' WHERE user_id = ?', [$u['id']])->fetchAll(PDO::FETCH_COLUMN)]]);

    case 'auth.delete':
        $u = writer(true);
        $b = body();
        $row = user_row($u['id']);
        if ($row['password_hash'] !== '' && !password_verify((string)($b['password'] ?? ''), $row['password_hash'])) fail('bad_password', 422);
        db()->prepare('DELETE FROM ' . t('users') . ' WHERE id = ?')->execute([$u['id']]);
        set_auth_cookie('', time() - 3600);
        send_json(['ok' => true]);

    // ================================================================ scores

    case 'sc.init':
        // Everything the home needs: the settings, the own scores (without their items) and the ones of other people
        // shared with this account (mine: false, role: editor | viewer, owner: their name)
        $u = reader();
        $p = profile($u);
        sc_claim_shares($u);
        $stars = starred_scores((int)$u['id']);
        $list = array_map(fn($b) => out_score_card($b) + ['starred' => isset($stars[(int)$b['id']]), 'mine' => true, 'role' => 'owner', 'people' => (int)$b['people']], scores_of($u['id']));
        foreach (shared_scores_of($u) as $b) $list[] = out_score_card($b) + ['starred' => isset($stars[(int)$b['id']]), 'mine' => false, 'role' => sc_write_role((string)$b['role'], $b['write_until']), 'owner' => $b['owner_name']];
        send_json(['ok' => true, 'prefs' => (object)profile_prefs($p), 'scores' => $list, 'trashDays' => TRASH_DAYS]);

    case 'sc.prefs':
        // Settings of the scores (note names, sound, theme, home view…): read only by the app
        $u = writer();
        profile($u);
        $p = json_out((object)(is_array(body()['prefs'] ?? null) ? body()['prefs'] : []));
        if (strlen($p) > 6000) fail('bad_request', 413);
        q('UPDATE ' . t('sc_profiles') . ' SET prefs = ? WHERE user_id = ?', [$p, $u['id']]);
        send_json(['ok' => true]);

    case 'sc.get':
        // A score, for its owner (also in the bin) and the people it is shared with. role: owner | editor | viewer (who
        // can only look opens its page, ?s=); people: how many it is shared with (its owner)
        $u = reader();
        $b = score_by_sid($_GET['id'] ?? '');
        if ($b && (int)$b['user_id'] === (int)$u['id']) $role = 'owner';
        else [$b, $role] = require_score($u, $_GET['id'] ?? '', 'viewer');
        $mine = $role === 'owner';
        if (empty($_GET['quiet'])) {
            if ($mine) q('UPDATE ' . t('sc_scores') . ' SET opened_at = ? WHERE id = ?', [now_utc(), $b['id']]);
            else q('UPDATE ' . t('sc_shares') . ' SET opened_at = ? WHERE score_id = ? AND user_id = ?', [now_utc(), $b['id'], $u['id']]);
        }
        $people = $mine ? (int)q('SELECT COUNT(*) FROM ' . t('sc_shares') . ' WHERE score_id = ?', [$b['id']])->fetchColumn() : 0;
        send_json(['ok' => true, 'score' => out_score($b) + ['role' => $role, 'mine' => $mine, 'owner' => (string)$b['owner'], 'people' => $people, 'listed' => sc_listed($b, $u)]]);

    case 'sc.poll':
        // Working together: every few seconds while a score is open, its version (newer: what the others saved, to read
        // again) and who else has it open now, at which measure (mi). {id, client, mi}
        only('POST');
        $u = writer();
        $b = body();
        [$row, $role] = require_score($u, $b['id'] ?? '', 'viewer');
        send_json(['ok' => true, 'version' => (int)$row['version'], 'role' => $role, 'comments' => sc_comments_stamp($row), 'title' => $row['title'], 'here' => sc_presence($row, $u, (string)($b['client'] ?? ''), (int)($b['mi'] ?? -1))]);

    case 'sc.create':
        // A new score: empty, from a template, or opened from a .savsco or MusicXML file (the items come cleaned)
        $u = writer();
        $b = body();
        $lang = ui_lang($b);
        $score = create_score($u, clean_title($b['title'] ?? '', $lang), is_array($b['settings'] ?? null) ? $b['settings'] : [], clean_items($b['items'] ?? []), (string)clean_thumb($b['thumb'] ?? ''));
        send_json(['ok' => true, 'score' => out_score($score)]);

    case 'sc.save':
        // The changes of the editor: put (items new or changed), del (ids), order (ids), title, settings, thumb.
        // base: the version the browser had; when another tab saved in between, stale tells it to read the score again.
        // The people with Write save into it too: each change is of whole measures, so two people on different measures
        // never undo each other (on the same measure the last one saved stays)
        $u = writer();
        $b = body();
        db()->beginTransaction();
        [$row] = require_score($u, $b['id'] ?? '', 'editor', true);
        $stale = (int)($b['base'] ?? 0) !== (int)$row['version'];
        $sets = [];
        $args = [];
        $put = clean_items($b['put'] ?? []);
        $del = array_values(array_filter(is_array($b['del'] ?? null) ? $b['del'] : [], fn($x) => is_string($x) && preg_match('/^[A-Za-z0-9_-]{1,24}$/', $x)));
        $order = is_array($b['order'] ?? null) ? array_slice($b['order'], 0, SC_MAX_ITEMS) : null;
        if ($put || $del || $order) {
            $items = apply_changes(json_decode((string)$row['items'], true) ?: [], $put, $del, $order);
            if (count($items) > SC_MAX_ITEMS) fail('score_big', 413);
            $json = json_out($items);
            if (strlen($json) > MAX_SCORE_BYTES) fail('score_big', 413);
            array_push($sets, 'items = ?', 'n_measures = ?', 'bytes = ?');
            array_push($args, $json, count_measures($items), strlen($json));
        }
        if (array_key_exists('title', $b)) { $sets[] = 'title = ?'; $args[] = clean_title($b['title'], ui_lang($b)); }
        if (is_array($b['settings'] ?? null)) { $sets[] = 'settings = ?'; $args[] = json_out(clean_settings($b['settings'])); }
        $thumb = clean_thumb($b['thumb'] ?? null);
        if ($thumb !== null) { $sets[] = 'thumb = ?'; $args[] = $thumb; }
        if (!$sets) { db()->commit(); send_json(['ok' => true, 'version' => (int)$row['version'], 'stale' => $stale]); }
        // the view alone (where the score was looked at) is not a change: the score keeps its place in the home
        $onlyView = count($sets) === 1 && $sets[0] === 'settings = ?' && !$put && !$del && !$order && array_diff_key(clean_settings($b['settings']), ['view' => 1]) == array_diff_key(clean_settings(json_decode((string)$row['settings'], true)), ['view' => 1]);
        if (!$onlyView) { $sets[] = 'updated_at = ?'; $args[] = now_utc(); }
        $sets[] = 'version = version + 1';
        $args[] = $row['id'];
        q('UPDATE ' . t('sc_scores') . ' SET ' . implode(', ', $sets) . ' WHERE id = ?', $args);
        db()->commit();
        send_json(['ok' => true, 'version' => (int)$row['version'] + 1, 'stale' => $stale, 'updated' => $onlyView ? iso($row['updated_at']) : gmdate('Y-m-d\TH:i:s\Z')]);

    case 'sc.duplicate':
        $u = writer();
        $b = body();
        $src = own_score($u, $b['id'] ?? '');
        $title = s($b, 'title', 160) ?: mb_substr((ui_lang($b) === 'it' ? 'Copia di ' : 'Copy of ') . $src['title'], 0, 160);
        $score = create_score($u, $title, json_decode((string)$src['settings'], true) ?: [], json_decode((string)$src['items'], true) ?: [], (string)$src['thumb']);
        send_json(['ok' => true, 'score' => out_score_card($score)]);

    case 'sc.share':
        // {id, on}: anybody with the link (?s=<sid>) may look at the score, play it, download it and copy it, or nobody
        // any more. Its address does not change: turned on again, the same link works again. {id} alone: how it is now
        // (with the note of the administrators when they suspended the link after a report)
        $u = writer();
        $b = body();
        $row = own_score($u, $b['id'] ?? '');
        $on = array_key_exists('on', $b) ? !empty($b['on']) : $row['visibility'] === 'link';
        if (array_key_exists('on', $b)) q('UPDATE ' . t('sc_scores') . ' SET visibility = ? WHERE id = ?', [$on ? 'link' : 'private', $row['id']]);
        send_json(sc_out_share(score_by_sid($row['sid'])));

    // ---- the people (only the owner), as in SavDiagrams: Read only or Write, writing until a time, access on a
    // schedule, an email to whoever gets it; single-use links

    // ---- comments (as in SavPresentations): everybody who can open the score reads them; Comment and Write add them
    // and answer; their writer edits them; the writer of a thread and Write resolve it; the writer and the owner delete

    case 'comment.list':
        $u = reader();
        [$row, $role] = require_score($u, $_GET['id'] ?? '', 'viewer');
        // who reaches the score only through its link does not read what the people say in it
        if (!sc_listed($row, $u)) send_json(['ok' => true, 'comments' => [], 'stamp' => '']);
        send_json(['ok' => true, 'comments' => sc_comments($row), 'stamp' => sc_comments_stamp($row)]);

    case 'comment.add':
        only('POST');
        $u = writer();
        $b = body();
        [$row] = require_score($u, $b['id'] ?? '', 'commenter');
        if (too_many_attempts('comment', 60, 10)) fail('rate_limited', 429);
        $text = sc_comment_text($b);
        if ($text === '') fail('text_required', 422);
        $parent = null;
        $starter = 0;
        $anchor = '';
        if (!empty($b['parent'])) {
            $th = q('SELECT id, user_id, anchor FROM ' . t('sc_comments') . ' WHERE id = ? AND score_id = ? AND parent_id IS NULL', [(int)$b['parent'], $row['id']])->fetch();
            if (!$th) fail('comment_not_found', 404);
            [$parent, $starter, $anchor] = [(int)$th['id'], (int)$th['user_id'], (string)$th['anchor']];
        } elseif (is_string($b['a'] ?? null) && preg_match('/^[A-Za-z0-9_-]{1,24}$/', $b['a'])) $anchor = $b['a'];
        if ((int)q('SELECT COUNT(*) FROM ' . t('sc_comments') . ' WHERE score_id = ?', [$row['id']])->fetchColumn() >= 2000) fail('too_many_comments', 422);
        record_attempt('comment');
        q('INSERT INTO ' . t('sc_comments') . ' (score_id, parent_id, user_id, anchor, body, created_at) VALUES (?,?,?,?,?,?)', [$row['id'], $parent, $u['id'], $anchor, $text, now_utc()]);
        $cid = (int)db()->lastInsertId();
        sc_comment_mail($row, $u, $text, $starter, $anchor);
        send_json(['ok' => true, 'id' => $cid, 'comments' => sc_comments($row), 'stamp' => sc_comments_stamp($row)]);

    case 'comment.edit':
    case 'comment.delete':
    case 'comment.resolve':
        only('POST');
        $u = writer();
        $b = body();
        [$row, $role] = require_score($u, $b['id'] ?? '', 'commenter');
        $c = q('SELECT * FROM ' . t('sc_comments') . ' WHERE id = ? AND score_id = ?', [(int)($b['cid'] ?? 0), $row['id']])->fetch();
        if (!$c) fail('comment_not_found', 404);
        $own = (int)$c['user_id'] === (int)$u['id'];
        if ($r === 'comment.edit') {
            if (!$own) fail('forbidden', 403);
            $text = sc_comment_text($b);
            if ($text === '') fail('text_required', 422);
            q('UPDATE ' . t('sc_comments') . ' SET body = ?, edited_at = ? WHERE id = ?', [$text, now_utc(), $c['id']]);
        } elseif ($r === 'comment.delete') {
            if (!$own && $role !== 'owner') fail('forbidden', 403);
            q('DELETE FROM ' . t('sc_comments') . ' WHERE id = ?', [$c['id']]);
        } else {
            if ($c['parent_id'] !== null) fail('bad_request', 422);
            if (!$own && sc_rank($role) < sc_rank('editor')) fail('forbidden', 403);
            q('UPDATE ' . t('sc_comments') . ' SET resolved_at = ? WHERE id = ?', [empty($b['on']) ? null : now_utc(), $c['id']]);
        }
        send_json(['ok' => true, 'comments' => sc_comments($row), 'stamp' => sc_comments_stamp($row)]);

    case 'share.add':
        $u = writer();
        [$row] = require_score($u, body()['id'] ?? '', 'owner');
        if (too_many_attempts('share', 60, 60)) fail('rate_limited', 429);
        $b = body();
        $email = mb_strtolower(s($b, 'email', 190));
        valid_email($email);
        $role = sc_share_role($b['role'] ?? '');
        $until = $role === 'editor' ? sc_clean_until($b['until'] ?? '') : null;
        require_once dirname(__DIR__, 2) . '/identity/share-plans.php';
        [$starts, $ends] = share_window($b);
        if ($email === mb_strtolower((string)$u['email'])) fail('share_self', 422);
        if ((int)q('SELECT (SELECT COUNT(*) FROM ' . t('sc_shares') . ' WHERE score_id = ?) + (SELECT COUNT(*) FROM ' . t('sc_share_plans') . ' WHERE item = ?)', [$row['id'], (string)$row['id']])->fetchColumn() >= 200) fail('too_many_people', 422);
        record_attempt('share');
        if ($starts !== null) {
            if (q('SELECT 1 FROM ' . t('sc_shares') . ' WHERE score_id = ? AND email = ?', [$row['id'], $email])->fetchColumn()) fail('already_shared', 409);
            share_plan_put(t('sc_share_plans'), (string)$row['id'], $email, $role, $until ? ['until' => $until] : null, !empty($b['notify']), $starts, $ends, (int)$u['id']);
        } else sc_grant_share($row, $u, $email, $role, $until, $ends, !empty($b['notify']));
        send_json(sc_out_share($row));

    case 'share.role':
        $u = writer();
        [$row] = require_score($u, body()['id'] ?? '', 'owner');
        require_once dirname(__DIR__, 2) . '/identity/share-plans.php';
        $role = sc_share_role(body()['role'] ?? '');
        if (!empty(body()['plan'])) share_plan_role(t('sc_share_plans'), (string)$row['id'], (int)(body()['person'] ?? 0), $role, []);
        else q('UPDATE ' . t('sc_shares') . ' SET role = ?, write_until = NULL WHERE id = ? AND score_id = ?', [$role, (int)(body()['person'] ?? 0), $row['id']]);
        send_json(sc_out_share($row));

    case 'share.until':
        // Writing for a time: the end of the writing of a person who can change the score ('' = no end)
        $u = writer();
        [$row] = require_score($u, body()['id'] ?? '', 'owner');
        require_once dirname(__DIR__, 2) . '/identity/share-plans.php';
        $until = sc_clean_until(body()['until'] ?? '');
        $pid = (int)(body()['person'] ?? 0);
        if (!empty(body()['plan'])) {
            $p = share_plan_get(t('sc_share_plans'), (string)$row['id'], $pid);
            if ($p && $p['role'] === 'editor') share_plan_role(t('sc_share_plans'), (string)$row['id'], (int)$p['id'], 'editor', $until ? ['until' => $until] : []);
        } else q('UPDATE ' . t('sc_shares') . " SET write_until = ? WHERE id = ? AND score_id = ? AND role = 'editor'", [$until, $pid, $row['id']]);
        send_json(sc_out_share($row));

    case 'share.window':
        // Access on a schedule: {person, plan, starts, ends}
        $u = writer();
        [$row] = require_score($u, body()['id'] ?? '', 'owner');
        require_once dirname(__DIR__, 2) . '/identity/share-plans.php';
        [$starts, $ends] = share_window(body());
        $pid = (int)(body()['person'] ?? 0);
        if (!empty(body()['plan'])) share_plan_window(t('sc_share_plans'), (string)$row['id'], $pid, $starts, $ends, 'sc_grant_planned');
        else q('UPDATE ' . t('sc_shares') . ' SET ends_at = ? WHERE id = ? AND score_id = ?', [$ends, $pid, $row['id']]);
        send_json(sc_out_share($row));

    case 'share.remove':
        $u = writer();
        [$row] = require_score($u, body()['id'] ?? '', 'owner');
        require_once dirname(__DIR__, 2) . '/identity/share-plans.php';
        if (!empty(body()['plan'])) share_plan_remove(t('sc_share_plans'), (string)$row['id'], (int)(body()['person'] ?? 0));
        else q('DELETE FROM ' . t('sc_shares') . ' WHERE id = ? AND score_id = ?', [(int)(body()['person'] ?? 0), $row['id']]);
        send_json(sc_out_share($row));

    case 'invite.create':
        // A single-use link: whoever opens it first, signed in, gets access. It lasts 1 hour, 1 day, 7 or 30 days
        $u = writer();
        [$row] = require_score($u, body()['id'] ?? '', 'owner');
        if (too_many_attempts('share', 60, 60)) fail('rate_limited', 429);
        record_attempt('share');
        $b = body();
        $hours = (int)($b['hours'] ?? 168);
        if (!in_array($hours, [1, 24, 168, 720], true)) $hours = 168;
        $token = bin2hex(random_bytes(20));
        q('DELETE FROM ' . t('sc_invites') . ' WHERE COALESCE(used_at, expires_at) < ?', [gmdate('Y-m-d H:i:s', time() - 30 * 86400)]);
        q('INSERT INTO ' . t('sc_invites') . ' (score_id, token_hash, role, label, created_at, expires_at) VALUES (?,?,?,?,?,?)',
            [$row['id'], hash('sha256', $token), sc_share_role($b['role'] ?? ''), mb_substr(s($b, 'label', 60), 0, 60) ?: null, now_utc(), gmdate('Y-m-d H:i:s', time() + $hours * 3600)]);
        send_json(['url' => app_url() . '#/invite/' . $token] + sc_out_share($row));

    case 'invite.remove':
        $u = writer();
        [$row] = require_score($u, body()['id'] ?? '', 'owner');
        q('DELETE FROM ' . t('sc_invites') . ' WHERE id = ? AND score_id = ?', [(int)(body()['link'] ?? 0), $row['id']]);
        send_json(sc_out_share($row));

    case 'invite.accept':
        $u = writer();
        if (too_many_attempts('invite', 30, 15)) fail('rate_limited', 429);
        $hash = hash('sha256', (string)(body()['token'] ?? ''));
        db()->beginTransaction();
        $i = q('SELECT i.*, s.sid, s.user_id owner_id FROM ' . t('sc_invites') . ' i JOIN ' . t('sc_scores') . ' s ON s.id = i.score_id WHERE i.token_hash = ? AND i.expires_at > ? AND i.used_at IS NULL FOR UPDATE', [$hash, now_utc()])->fetch();
        if (!$i) {
            db()->rollBack();
            record_attempt('invite');
            fail('token_invalid', 410);
        }
        if ((int)$i['owner_id'] !== (int)$u['id']) {
            $old = q('SELECT role FROM ' . t('sc_shares') . ' WHERE score_id = ? AND email = ?', [$i['score_id'], $u['email']])->fetchColumn();
            if (!$old || sc_rank($i['role']) > sc_rank((string)$old))
                q('INSERT INTO ' . t('sc_shares') . ' (score_id, user_id, email, role, created_at) VALUES (?,?,?,?,?) ON DUPLICATE KEY UPDATE role = VALUES(role), write_until = NULL, user_id = VALUES(user_id)', [$i['score_id'], $u['id'], $u['email'], $i['role'], now_utc()]);
            q('UPDATE ' . t('sc_invites') . ' SET used_by = ?, used_at = ? WHERE id = ?', [$u['id'], now_utc(), $i['id']]);
        }
        db()->commit();
        send_json(['ok' => true, 'score' => $i['sid']]);

    case 'shared.get':
        // anybody with the link: a shared score, to look at, play, download and copy (its owner and the masters also when
        // it is private or suspended). Never says whether a score exists that is not shared
        only('GET');
        $u = visitor();
        $s = shared_score((string)($_GET['id'] ?? ''), $u);
        if (!$s) fail('shared_not_found', 404);
        send_json(['ok' => true, 'score' => out_shared($s, $u)]);

    case 'shared.copy':
        // {id}: a copy of a shared score among the scores of the account
        $u = writer();
        $s = shared_score((string)(body()['id'] ?? ''), $u);
        if (!$s) fail('shared_not_found', 404);
        $score = create_score($u, (string)$s['title'], json_decode((string)$s['settings'], true) ?: [], json_decode((string)$s['items'], true) ?: [], (string)$s['thumb']);
        send_json(['ok' => true, 'score' => out_score_card($score)]);

    case 'sc.star':
        // {id, on}: the star of a score, for this account (as in SavDocuments). Not a change of the score: it keeps its
        // place in the home and its version
        $u = writer();
        $b = body();
        [$row] = require_score($u, $b['id'] ?? '', 'viewer');
        if (!empty($b['on'])) q('INSERT IGNORE INTO ' . t('sc_stars') . ' (user_id, score_id, created_at) VALUES (?,?,?)', [$u['id'], $row['id'], now_utc()]);
        else q('DELETE FROM ' . t('sc_stars') . ' WHERE user_id = ? AND score_id = ?', [$u['id'], $row['id']]);
        send_json(['ok' => true]);

    case 'sc.trash':
    case 'sc.restore':
    case 'sc.delete':
        // Several scores at once (ids: their sid). Deleting for good: only from the trash.
        $u = writer();
        $ids = array_values(array_filter(array_map('valid_code', is_array(body()['ids'] ?? null) ? array_slice(body()['ids'], 0, 500) : [])));
        if (!$ids) fail('bad_request', 422);
        $in = implode(',', array_fill(0, count($ids), '?'));
        if ($r === 'sc.trash') q('UPDATE ' . t('sc_scores') . " SET trashed_at = ? WHERE user_id = ? AND trashed_at IS NULL AND sid IN ($in)", array_merge([now_utc(), $u['id']], $ids));
        elseif ($r === 'sc.restore') q('UPDATE ' . t('sc_scores') . " SET trashed_at = NULL WHERE user_id = ? AND sid IN ($in)", array_merge([$u['id']], $ids));
        else q('DELETE FROM ' . t('sc_scores') . " WHERE user_id = ? AND trashed_at IS NOT NULL AND sid IN ($in)", array_merge([$u['id']], $ids));
        send_json(['ok' => true]);

    case 'sc.empty_trash':
        $u = writer();
        q('DELETE FROM ' . t('sc_scores') . ' WHERE user_id = ? AND trashed_at IS NOT NULL', [$u['id']]);
        send_json(['ok' => true]);

    // ================================================================ the Catalogue (lib/catalog.php)

    case 'pub.list':
        // anybody: the published scores, with the filters of the Catalogue
        only('GET');
        library_ensure(); // the library of SavScores, there from the start (lib/library.php)
        $u = visitor();
        [$rows, $more] = pub_search($_GET, $u);
        send_json(['ok' => true, 'scores' => pub_cards($rows, $u), 'more' => $more]);

    case 'pub.get':
        // anybody: a published score, to look at, play, download and copy. Its owner and the masters see it also when suspended
        only('GET');
        $u = visitor();
        $p = pub_seen((string)($_GET['id'] ?? ''), $u, true);
        $own = $u && (int)$p['user_id'] === (int)$u['id'];
        $origin = $p['origin'] ? q('SELECT pid, title, byname FROM ' . t('sc_pubs') . " WHERE id = ? AND status = 'active'", [$p['origin']])->fetch() : null;
        $score = $own && $p['score_id'] ? q('SELECT sid FROM ' . t('sc_scores') . ' WHERE id = ? AND trashed_at IS NULL', [$p['score_id']])->fetchColumn() : null;
        $out = pub_card($p, $u ? (bool)liked_set($u, [(int)$p['id']]) : false, $own || ($u && is_master($u))) + ['about' => $p['about'], 'settings' => clean_settings(json_decode((string)$p['settings'], true)), 'list' => json_decode((string)$p['items'], true) ?: [],
            'origin' => $origin ? ['id' => $origin['pid'], 'title' => $origin['title'], 'by' => $origin['byname']] : null, 'mine' => $own, 'blocked' => !$own && is_blocked($u, $p)];
        $out['score'] = $score ?: null; // the score it was published from, for its owner (to change it and publish it again)
        if (!empty($_GET['peek'])) {
            // the picture of a card: its first measures only (a quartet is more than a megabyte)
            $first = [];
            foreach ($out['list'] as $it) { if (($it['t'] ?? '') !== 'm') continue; $first[] = $it; if (count($first) >= 24) break; }
            $out['list'] = $first;
            send_json(['ok' => true, 'score' => $out, 'cols' => []]);
        }
        // the collections of the account, and which hold this score: for «Add to a collection»
        $cols = $u ? array_map(fn($c) => ['id' => $c['cid'], 'title' => $c['title'], 'has' => (bool)(int)$c['has']], q('SELECT c.cid, c.title, EXISTS(SELECT 1 FROM ' . t('sc_col_items') . ' i WHERE i.col_id = c.id AND i.pub_id = ?) AS has FROM ' . t('sc_cols') . ' c WHERE c.user_id = ? ORDER BY c.updated_at DESC', [$p['id'], $u['id']])->fetchAll()) : [];
        send_json(['ok' => true, 'score' => $out, 'cols' => $cols]);

    case 'pub.thumb':
        // anybody: the small picture of a published score (the cards, the preview of a shared link)
        only('GET');
        $p = q('SELECT thumb, updated_at, status FROM ' . t('sc_pubs') . ' WHERE pid = ?', [valid_code($_GET['id'] ?? '')])->fetch();
        if (!$p || $p['status'] !== 'active' || !preg_match('#^data:(image/(?:png|jpeg|webp));base64,(.+)$#', (string)$p['thumb'], $m)) { http_response_code(404); exit; }
        header('Content-Type: ' . $m[1]);
        header('Cache-Control: public, max-age=604800');
        header('X-Content-Type-Options: nosniff');
        header_remove('X-Robots-Tag');
        echo base64_decode($m[2]);
        exit;

    case 'pub.composers':
        // anybody: the composers of the Catalogue, with how many scores each
        only('GET');
        library_ensure();
        send_json(['ok' => true, 'composers' => array_map(fn($x) => ['name' => $x['composer'], 'n' => (int)$x['n']], q('SELECT composer, COUNT(*) n FROM ' . t('sc_pubs') . " WHERE status = 'active' AND composer <> '' GROUP BY composer ORDER BY composer LIMIT 2000")->fetchAll())]);

    case 'ext.search':
        // anybody: the scores of the external sources of the Catalogue (OpenScore, lib/external.php) for a search
        only('GET');
        send_json(['ok' => true] + ext_search($_GET));

    case 'ext.composers':
        only('GET');
        send_json(['ok' => true, 'composers' => ext_composers()]);

    case 'ext.get':
        // anybody: a score of an external source, what it is and where it comes from (its file: ext.file)
        only('GET');
        $s = ext_find((string)($_GET['id'] ?? ''));
        if (!$s) fail('pub_not_found', 404);
        $me = current_user();
        $liked = $me && (bool)q('SELECT 1 FROM ' . t('sc_ext_likes') . ' WHERE user_id = ? AND ext_id = ?', [$me['id'], $s['id']])->fetchColumn();
        send_json(['ok' => true, 'score' => ext_card($s) + ['liked' => $liked]]);

    case 'ext.like':
        // {id, on}: the account likes a score of an external source (among its favourites with the others), or not any more
        $u = writer();
        $b = body();
        $s = ext_find((string)($b['id'] ?? ''));
        if (!$s) fail('pub_not_found', 404);
        if (!empty($b['on'])) q('INSERT IGNORE INTO ' . t('sc_ext_likes') . ' (user_id, ext_id, created_at) VALUES (?,?,?)', [$u['id'], $s['id'], now_utc()]);
        else q('DELETE FROM ' . t('sc_ext_likes') . ' WHERE user_id = ? AND ext_id = ?', [$u['id'], $s['id']]);
        send_json(['ok' => true, 'liked' => !empty($b['on'])]);

    case 'ext.file':
        // anybody: the .mxl of a score of an external source, as the source has it (the browser imports it)
        only('GET');
        $s = ext_find((string)($_GET['id'] ?? ''));
        $bin = $s ? ext_file($s) : null;
        if ($bin === null) fail($s ? 'ext_unreachable' : 'pub_not_found', $s ? 502 : 404);
        header('Content-Type: application/vnd.recordare.musicxml');
        header('Content-Disposition: attachment; filename="' . $s['id'] . '.mxl"');
        header('Cache-Control: public, max-age=2592000');
        header('X-Content-Type-Options: nosniff');
        header_remove('X-Robots-Tag');
        echo $bin;
        exit;

    case 'pub.played':
        // anybody: a score of the Catalogue was played (once a page; a few hundred an hour from one address at most)
        only('POST');
        if (too_many_attempts('play', 200, 60)) send_json(['ok' => true]);
        record_attempt('play');
        q('UPDATE ' . t('sc_pubs') . " SET plays = plays + 1 WHERE pid = ? AND status = 'active'", [valid_code(body()['id'] ?? '')]);
        send_json(['ok' => true]);

    case 'pub.of':
        // the publication of a score of the account (the window «Publish to the Catalogue» of the editor), or null
        $u = reader();
        $sc = own_score($u, $_GET['id'] ?? '');
        $p = q('SELECT ' . PUB_CARD_COLS . ' FROM ' . t('sc_pubs') . ' p WHERE p.score_id = ?', [$sc['id']])->fetch();
        send_json(['ok' => true, 'pub' => $p ? pub_card($p, false, true) + ['about' => $p['about']] : null, 'name' => $u['name']]);

    case 'pub.publish':
        // {id: the score, title, composer, era, byname, kind, genre, level, about, agree}: published, or published again (the
        // copy in the Catalogue becomes the score as it is now; its address stays)
        $u = writer();
        $b = body();
        if (empty($b['agree'])) fail('agree_required', 422);
        $sc = own_score($u, $b['id'] ?? '');
        $f = pub_fields($b, ui_lang($b));
        $items = json_decode((string)$sc['items'], true) ?: [];
        if (!pub_has_notes($items)) fail('pub_empty', 422);
        $settings = clean_settings(json_decode((string)$sc['settings'], true));
        [$key, $time] = pub_start($items);
        $ins = implode(',', pub_instruments($settings));
        $was = q('SELECT id, pid, status FROM ' . t('sc_pubs') . ' WHERE score_id = ?', [$sc['id']])->fetch();
        if ($was && $was['status'] !== 'active') fail('pub_suspended', 403);
        $origin = $sc['origin'] ? (int)q('SELECT id FROM ' . t('sc_pubs') . ' WHERE id = ?', [$sc['origin']])->fetchColumn() : 0;
        if ($was && $origin === (int)$was['id']) $origin = 0;
        $vals = [$f['title'], $f['composer'], $f['era'], $f['byname'], $f['kind'], $f['genre'], $f['level'], $f['about'], $ins, $key, $time, json_out($settings), (string)$sc['items'], (string)$sc['thumb'], (int)$sc['n_measures'], (int)$sc['bytes'], $origin ?: null, now_utc()];
        if ($was) {
            q('UPDATE ' . t('sc_pubs') . ' SET title = ?, composer = ?, era = ?, byname = ?, kind = ?, genre = ?, level = ?, about = ?, ins = ?, key_sig = ?, time_sig = ?, settings = ?, items = ?, thumb = ?, n_measures = ?, bytes = ?, origin = ?, updated_at = ? WHERE id = ?', array_merge($vals, [$was['id']]));
            $pid = $was['pid'];
        } else {
            if ((int)q('SELECT COUNT(*) FROM ' . t('sc_pubs') . ' WHERE user_id = ?', [$u['id']])->fetchColumn() >= PUB_MAX) fail('pub_limit', 422);
            if ((int)q('SELECT COUNT(*) FROM ' . t('sc_pubs') . ' WHERE user_id = ? AND published_at > ?', [$u['id'], gmdate('Y-m-d H:i:s', time() - 86400)])->fetchColumn() >= PUB_PER_DAY) fail('pub_today', 429);
            $pid = new_code('sc_pubs', 'pid');
            q('INSERT INTO ' . t('sc_pubs') . ' (title, composer, era, byname, kind, genre, level, about, ins, key_sig, time_sig, settings, items, thumb, n_measures, bytes, origin, updated_at, pid, user_id, score_id, published_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
                array_merge($vals, [$pid, $u['id'], $sc['id'], now_utc()]));
        }
        $p = pub_row($pid);
        send_json(['ok' => true, 'pub' => pub_card($p, false, true) + ['about' => $p['about']], 'url' => pub_url($pid)]);

    case 'pub.unpublish':
        // {id}: out of the Catalogue (its likes, its places in collections and its reports go with it). The copies others
        // made stay theirs (CC0)
        $u = writer();
        $p = q('SELECT id FROM ' . t('sc_pubs') . ' WHERE pid = ? AND user_id = ?', [valid_code(body()['id'] ?? ''), $u['id']])->fetch();
        if (!$p) fail('pub_not_found', 404);
        q('DELETE FROM ' . t('sc_pubs') . ' WHERE id = ?', [$p['id']]);
        send_json(['ok' => true]);

    case 'pub.copy':
        // {id}: a copy of a published score among the scores of the account (it remembers where it comes from)
        $u = writer();
        $p = pub_seen((string)(body()['id'] ?? ''), $u, true);
        $score = create_score($u, (string)$p['title'], json_decode((string)$p['settings'], true) ?: [], json_decode((string)$p['items'], true) ?: [], (string)$p['thumb']);
        q('UPDATE ' . t('sc_scores') . ' SET origin = ? WHERE id = ?', [$p['id'], $score['id']]);
        if ((int)$p['user_id'] !== (int)$u['id']) q('UPDATE ' . t('sc_pubs') . ' SET copies = copies + 1 WHERE id = ?', [$p['id']]);
        send_json(['ok' => true, 'score' => out_score_card($score)]);

    case 'pub.like':
        // {id, on}: the account likes a published score, or not any more
        $u = writer();
        $b = body();
        $p = pub_seen((string)($b['id'] ?? ''), $u);
        if (!empty($b['on'])) q('INSERT IGNORE INTO ' . t('sc_likes') . ' (user_id, pub_id, created_at) VALUES (?,?,?)', [$u['id'], $p['id'], now_utc()]);
        else q('DELETE FROM ' . t('sc_likes') . ' WHERE user_id = ? AND pub_id = ?', [$u['id'], $p['id']]);
        q('UPDATE ' . t('sc_pubs') . ' SET likes = (SELECT COUNT(*) FROM ' . t('sc_likes') . ' WHERE pub_id = ?) WHERE id = ?', [$p['id'], $p['id']]);
        send_json(['ok' => true, 'likes' => (int)q('SELECT likes FROM ' . t('sc_pubs') . ' WHERE id = ?', [$p['id']])->fetchColumn()]);

    case 'pub.block':
        // {id: a published score | col: a public collection}: the account sees no more, in the Catalogue, what its author
        // publishes; {off: id}: again (its id in pub.blocked). The author is not told
        $u = writer();
        $b = body();
        if (!empty($b['off'])) {
            q('DELETE FROM ' . t('sc_blocks') . ' WHERE id = ? AND user_id = ?', [(int)$b['off'], $u['id']]);
            send_json(['ok' => true]);
        }
        $x = !empty($b['col']) ? col_seen((string)$b['col'], $u) : pub_seen((string)($b['id'] ?? ''), $u);
        if ((int)$x['user_id'] === (int)$u['id'] || ($x['kind'] ?? '') === 'sys') fail('forbidden', 403);
        q('INSERT IGNORE INTO ' . t('sc_blocks') . ' (user_id, author_id, byname, created_at) VALUES (?,?,?,?)', [$u['id'], $x['user_id'], $x['byname'], now_utc()]);
        send_json(['ok' => true]);

    case 'pub.blocked':
        // the authors the account blocked, newest first
        $u = reader();
        send_json(['ok' => true, 'authors' => array_map(fn($x) => ['id' => (int)$x['id'], 'name' => $x['byname'], 'at' => iso($x['created_at'])], q('SELECT id, byname, created_at FROM ' . t('sc_blocks') . ' WHERE user_id = ? ORDER BY id DESC', [$u['id']])->fetchAll())]);

    case 'pub.mine':
        // what the account has in the Catalogue: its publications (also suspended, with the note), its collections, what it likes
        $u = reader();
        $mine = q('SELECT ' . PUB_CARD_COLS . ', s.sid FROM ' . t('sc_pubs') . ' p LEFT JOIN ' . t('sc_scores') . ' s ON s.id = p.score_id AND s.trashed_at IS NULL WHERE p.user_id = ? ORDER BY p.updated_at DESC', [$u['id']])->fetchAll();
        $cards = pub_cards($mine, $u, true);
        foreach ($cards as $i => &$c) $c['score'] = $mine[$i]['sid'] ?: null;
        unset($c);
        $liked = q('SELECT ' . PUB_CARD_COLS . ' FROM ' . t('sc_likes') . ' l JOIN ' . t('sc_pubs') . " p ON p.id = l.pub_id WHERE l.user_id = ? AND p.status = 'active' ORDER BY l.created_at DESC LIMIT 500", [$u['id']])->fetchAll();
        // and the scores of external sources it likes (a source may have dropped one: then it is left out)
        $ext = [];
        foreach (q('SELECT ext_id FROM ' . t('sc_ext_likes') . ' WHERE user_id = ? ORDER BY created_at DESC LIMIT 500', [$u['id']])->fetchAll(PDO::FETCH_COLUMN) as $xid) { $s = ext_find((string)$xid); if ($s) $ext[] = ext_card($s); }
        send_json(['ok' => true, 'pubs' => $cards, 'cols' => array_map(fn($c) => col_card($c, true), q('SELECT * FROM ' . t('sc_cols') . ' WHERE user_id = ? ORDER BY updated_at DESC', [$u['id']])->fetchAll()),
            'liked' => pub_cards($liked, $u), 'liked_ext' => $ext, 'name' => $u['name']]);

    case 'pub.cols':
        // anybody: the public collections, newest first (q: in their title or description)
        only('GET');
        $page = max(0, min(200, (int)($_GET['page'] ?? 0)));
        $like = '%' . addcslashes(s($_GET, 'q', 80), '%_\\') . '%';
        [$seen, $args] = not_blocked(visitor(), 'c');
        $rows = q('SELECT c.* FROM ' . t('sc_cols') . " c WHERE c.public = 1 AND c.status = 'active' AND (c.title LIKE ? OR c.about LIKE ? OR c.byname LIKE ?) AND EXISTS (SELECT 1 FROM " . t('sc_col_items') . ' i JOIN ' . t('sc_pubs') . " p ON p.id = i.pub_id WHERE i.col_id = c.id AND p.status = 'active') AND $seen ORDER BY c.updated_at DESC LIMIT " . (PUB_PAGE + 1) . ' OFFSET ' . $page * PUB_PAGE, array_merge([$like, $like, $like], $args))->fetchAll();
        send_json(['ok' => true, 'cols' => array_map('col_card', array_slice($rows, 0, PUB_PAGE)), 'more' => count($rows) > PUB_PAGE]);

    case 'pub.col':
        // anybody: a public collection and its scores (its owner: a private one too, and every score it holds)
        only('GET');
        $u = visitor();
        $c = col_seen((string)($_GET['id'] ?? ''), $u);
        $own = $u && (int)$c['user_id'] === (int)$u['id'];
        [$seen, $args] = not_blocked($u, 'p');
        $rows = q('SELECT ' . PUB_CARD_COLS . ' FROM ' . t('sc_col_items') . ' i JOIN ' . t('sc_pubs') . ' p ON p.id = i.pub_id WHERE i.col_id = ?' . ($own ? '' : " AND p.status = 'active'") . " AND $seen ORDER BY i.pos, i.added_at", array_merge([$c['id']], $args))->fetchAll();
        send_json(['ok' => true, 'col' => col_card($c, $own || ($u && is_master($u))) + ['mine' => $own, 'blocked' => !$own && is_blocked($u, $c)], 'scores' => pub_cards($rows, $u, $own)]);

    case 'col.save':
        // {id?, title, about, byname, public, add?}: a new collection (add: a published score to put in it at once), or its words
        $u = writer();
        $b = body();
        $title = s($b, 'title', 120);
        if ($title === '') fail('col_title', 422);
        $by = s($b, 'byname', 80) ?: (string)$u['name'];
        if (!empty($b['id'])) {
            $c = own_col($u, $b['id']);
            q('UPDATE ' . t('sc_cols') . ' SET title = ?, about = ?, byname = ?, public = ?, updated_at = ? WHERE id = ?', [$title, multiline($b, 'about', 1000), $by, empty($b['public']) ? 0 : 1, now_utc(), $c['id']]);
        } else {
            if ((int)q('SELECT COUNT(*) FROM ' . t('sc_cols') . ' WHERE user_id = ?', [$u['id']])->fetchColumn() >= COL_MAX) fail('col_limit', 422);
            $cid = new_code('sc_cols', 'cid');
            q('INSERT INTO ' . t('sc_cols') . ' (cid, user_id, title, about, byname, public, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)', [$cid, $u['id'], $title, multiline($b, 'about', 1000), $by, empty($b['public']) ? 0 : 1, now_utc(), now_utc()]);
            $c = own_col($u, $cid);
            if (!empty($b['add'])) { $p = pub_seen((string)$b['add'], $u); q('INSERT IGNORE INTO ' . t('sc_col_items') . ' (col_id, pub_id, pos, added_at) VALUES (?,?,0,?)', [$c['id'], $p['id'], now_utc()]); }
        }
        send_json(['ok' => true, 'col' => col_card(own_col($u, $c['cid']), true)]);

    case 'col.delete':
        $u = writer();
        $c = own_col($u, body()['id'] ?? '');
        q('DELETE FROM ' . t('sc_cols') . ' WHERE id = ?', [$c['id']]);
        send_json(['ok' => true]);

    case 'col.add':
    case 'col.remove':
        // {id: the collection, pub: the published score}
        $u = writer();
        $b = body();
        $c = own_col($u, $b['id'] ?? '');
        $p = pub_row((string)($b['pub'] ?? ''));
        if (!$p) fail('pub_not_found', 404);
        if ($r === 'col.add') {
            if ($p['status'] !== 'active' && (int)$p['user_id'] !== (int)$u['id']) fail('pub_not_found', 404);
            if ((int)q('SELECT COUNT(*) FROM ' . t('sc_col_items') . ' WHERE col_id = ?', [$c['id']])->fetchColumn() >= COL_ITEMS_MAX) fail('col_full', 422);
            $pos = (int)q('SELECT COALESCE(MAX(pos), 0) + 1 FROM ' . t('sc_col_items') . ' WHERE col_id = ?', [$c['id']])->fetchColumn();
            q('INSERT IGNORE INTO ' . t('sc_col_items') . ' (col_id, pub_id, pos, added_at) VALUES (?,?,?,?)', [$c['id'], $p['id'], $pos, now_utc()]);
        } else q('DELETE FROM ' . t('sc_col_items') . ' WHERE col_id = ? AND pub_id = ?', [$c['id'], $p['id']]);
        q('UPDATE ' . t('sc_cols') . ' SET updated_at = ? WHERE id = ?', [now_utc(), $c['id']]);
        send_json(['ok' => true]);

    case 'col.order':
        // {id, pubs: [ids in the new order]}
        $u = writer();
        $b = body();
        $c = own_col($u, $b['id'] ?? '');
        $n = 0;
        foreach (array_slice(is_array($b['pubs'] ?? null) ? $b['pubs'] : [], 0, COL_ITEMS_MAX) as $pid) {
            $p = pub_row((string)$pid);
            if ($p) q('UPDATE ' . t('sc_col_items') . ' SET pos = ? WHERE col_id = ? AND pub_id = ?', [++$n, $c['id'], $p['id']]);
        }
        send_json(['ok' => true]);

    // ================================================================ SavOffice Admin: the Catalogue

    case 'master.pubs':
        // the published scores (q: title, composer, name shown, owner, address; f: '' | reported | suspended), 50 a page
        require_master();
        $q2 = s($_GET, 'q', 80);
        $like = '%' . addcslashes($q2, '%_\\') . '%';
        $f = (string)($_GET['f'] ?? '');
        $open = '(SELECT COUNT(*) FROM ' . mod_t('reports') . " r WHERE r.content_kind = 'score' AND r.content_id = p.id AND r.status = 'open')";
        $where = $f === 'suspended' ? " AND p.status = 'suspended'" : ($f === 'reported' ? " AND $open > 0" : '');
        $page = max(0, (int)($_GET['page'] ?? 0));
        // the reports table of the shared moderation is made with the first report: mod_tables() makes it when it is missing
        $rows = mod_tables(fn() => q('SELECT ' . PUB_CARD_COLS . ", u.name AS owner, u.email, $open AS reports FROM " . t('sc_pubs') . ' p JOIN ' . t('users') . " u ON u.id = p.user_id
            WHERE (p.title LIKE ? OR p.composer LIKE ? OR p.byname LIKE ? OR u.email LIKE ? OR p.pid = ?)$where ORDER BY p.published_at DESC LIMIT 51 OFFSET " . $page * 50, [$like, $like, $like, $like, $q2])->fetchAll());
        send_json(['ok' => true, 'more' => count($rows) > 50, 'pubs' => array_map(fn($p) => pub_card($p, false, true) + ['owner' => $p['owner'], 'email' => $p['email'], 'reports' => (int)$p['reports']], array_slice($rows, 0, 50))]);

    case 'master.library':
        // GET: how many scores the library of SavOffice has and how many are in the Catalogue; POST: all of them published
        // (the new ones) or updated (lib/library.php)
        $u = require_master();
        if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST') {
            require_csrf($u);
            [$added, $updated] = library_publish($u);
            send_json(['ok' => true, 'added' => $added, 'updated' => $updated] + library_status());
        }
        send_json(['ok' => true] + library_status());

    case 'master.pub':
        // {id | col, do: suspend | restore, note}: a published score (or a public collection) out of the Catalogue, or back
        only('POST');
        $u = require_master();
        require_csrf($u);
        $b = body();
        $on = ($b['do'] ?? '') === 'suspend';
        $note = $on ? multiline($b, 'note', 300) : '';
        if (!empty($b['col'])) {
            $id = q('SELECT id FROM ' . t('sc_cols') . ' WHERE cid = ?', [valid_code($b['col'])])->fetchColumn();
            if (!$id) fail('col_not_found', 404);
            pub_suspend($u, 'collection', (int)$id, $on, $note);
        } else {
            $p = pub_row((string)($b['id'] ?? ''));
            if (!$p) fail('pub_not_found', 404);
            pub_suspend($u, 'score', (int)$p['id'], $on, $note);
        }
        send_json(['ok' => true]);

    default:
        fail('not_found', 404);
}
