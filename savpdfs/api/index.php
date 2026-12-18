<?php
/**
 * SavPdfs — JSON API.  api/index.php?r=<action>
 *
 * Accounts:   the ones of SavSchedules (same users, same session): auth.config, auth.me, auth.register, auth.login (and the
 *             routes of ../identity/identity.php), auth.resend, auth.verify, auth.logout, auth.password, auth.forgot,
 *             auth.reset, auth.profile, auth.export, auth.delete
 * Files:      pdf.init, pdf.prefs, pdf.files, pdf.open, pdf.get, pdf.update, pdf.trash, pdf.delete, pdf.empty_trash,
 *             pdf.remove, pdf.clear (old), pdf.thumb (GET: the little picture of a file, as an image)
 * Bookmarks:  pdf.bookmarks, pdf.bm.add, pdf.bm.rename, pdf.bm.delete
 *
 * The PDFs never come here: only what is needed to list them (name, size, pages, where the reading got to, the star, the
 * bookmarks, a small picture of the first page, the trash). The file itself lives in SavDrive (drive_id).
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
    error_log('SavPdfs API: ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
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
    'name' => 'SavPdfs', 'cookie' => 'savpdfs', 'lang' => fn() => identity_lang(),
    'fail' => function (string $code, int $http): void {
        fail($code, $http);
    },
    'accepted' => fn(array $b) => !empty($b['acceptTerms']),
    'create' => fn(array $who, array $b) => new_user($who['name'] ?: explode('@', $who['email'])[0], $who['email'], '', null, ui_lang($b)),
    'writer' => fn() => writer(),
]);
identity_route($r);

// ---------- files: helpers ----------

/** The settings of SavPdfs of an account (created the first time). */
function profile(array $u): array
{
    $p = q('SELECT * FROM ' . t('pdf_profiles') . ' WHERE user_id = ?', [$u['id']])->fetch();
    if (!$p) {
        q('INSERT IGNORE INTO ' . t('pdf_profiles') . ' (user_id, prefs, created_at) VALUES (?,?,?)', [$u['id'], '{}', now_utc()]);
        $p = q('SELECT * FROM ' . t('pdf_profiles') . ' WHERE user_id = ?', [$u['id']])->fetch();
    }
    return $p;
}

function profile_prefs(array $p): array
{
    $x = json_decode((string)($p['prefs'] ?? ''), true);
    return is_array($x) ? $x : [];
}

function id_of($v): int
{
    return is_numeric($v) && (int)$v > 0 && (int)$v < 4294967295 ? (int)$v : 0;
}

function ids_of($v, int $max = 500): array
{
    return array_values(array_unique(array_filter(array_map('id_of', is_array($v) ? array_slice($v, 0, $max) : []))));
}

function in_list(array $ids): string
{
    return implode(',', array_fill(0, count($ids), '?'));
}

/** Which file it is: the SHA-256 of its bytes cut to 40 hex characters, or "drive:<id of SavDrive>". */
function file_key($v): string
{
    $k = is_string($v) ? $v : '';
    if (preg_match('/^[a-f0-9]{40}$/', $k) || preg_match('/^drive:[A-Za-z0-9]{1,32}$/', $k)) return $k;
    fail('bad_request', 422);
    return '';
}

/** How the document is shown (kept for the next time): scroll, zoom, one page at a time, full screen. */
function clean_view($v): string
{
    if (!is_array($v)) return '';
    $out = [];
    if (in_array($v['dir'] ?? '', ['ttb', 'btt', 'ltr', 'rtl'], true)) $out['dir'] = $v['dir'];
    $z = $v['zoom'] ?? null;
    if (in_array($z, ['auto', 'width', 'page'], true)) $out['zoom'] = $z;
    elseif (is_numeric($z)) $out['zoom'] = max(10, min(500, (int)round((float)$z)));
    if (isset($v['single'])) $out['single'] = (bool)$v['single'];
    return $out ? json_out($out) : '';
}

/** A data: address of a small JPEG or PNG picture, or ''. */
function clean_thumb($v): string
{
    $s = is_string($v) ? $v : '';
    if ($s === '' || strlen($s) > MAX_THUMB || !preg_match('#^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$#', $s)) return '';
    return $s;
}

function out_file(array $f): array
{
    $view = json_decode((string)$f['view'], true);
    return [
        'id' => (int)$f['id'], 'key' => $f['fkey'], 'name' => $f['name'], 'size' => (int)$f['size'], 'pages' => (int)$f['pages'], 'page' => max(1, (int)$f['page']),
        'view' => is_array($view) ? $view : new stdClass(), 'source' => $f['source'], 'driveId' => $f['drive_id'] ?: null,
        'thumb' => ($f['has_thumb'] ?? ($f['thumb'] ?? '') !== '') ? true : false, 'starred' => (bool)$f['starred'], 'recent' => (bool)$f['in_recents'],
        'trashed' => !empty($f['trashed_at']) ? iso($f['trashed_at']) : null,
        'bookmarks' => isset($f['n_bm']) ? (int)$f['n_bm'] : null,
        'added' => iso($f['added_at']), 'opened' => iso($f['opened_at']), 'updated' => iso($f['updated_at']),
    ];
}

/** The columns of a list (the picture itself is asked apart: pdf.thumb). */
function file_select(): string
{
    return 'SELECT f.id, f.fkey, f.name, f.size, f.pages, f.page, f.view, f.source, f.drive_id, f.starred, f.in_recents, f.trashed_at, f.added_at, f.opened_at, f.updated_at, (f.thumb IS NOT NULL AND f.thumb <> \'\') AS has_thumb,
        (SELECT COUNT(*) FROM ' . t('pdf_bookmarks') . ' b WHERE b.file_id = f.id) AS n_bm FROM ' . t('pdf_files') . ' f';
}

function file_of(array $u, $id): array
{
    $f = q(file_select() . ' WHERE f.id = ? AND f.user_id = ?', [id_of($id), $u['id']])->fetch();
    if (!$f) fail('not_found', 404);
    return $f;
}

function bookmarks_of(int $fid): array
{
    return array_map(fn($b) => ['id' => (int)$b['id'], 'page' => (int)$b['page'], 'label' => $b['label'], 'created' => iso($b['created_at'])],
        q('SELECT * FROM ' . t('pdf_bookmarks') . ' WHERE file_id = ? ORDER BY page', [$fid])->fetchAll());
}

/** The counts of the places on the side: every PDF (mine; recent is the same list by date), the favourites, the trash, the bookmarks. */
/** The space of SavOffice (one for every app, the space of SavDrive: ../savdrive/lib/space.php), shown at the side as in SavDocuments. */
function space_of(array $u): ?array
{
    require_once dirname(__DIR__, 2) . '/savdrive/lib/space.php';
    $i = savspace_info((string)($u['email'] ?? ''));
    return $i ? ['used' => $i['used'], 'quota' => $i['quota'], 'unlimited' => $i['unlimited']] : null;
}

function counts_of(int $uid): array
{
    $c = q('SELECT SUM(trashed_at IS NULL) AS mine, SUM(starred = 1 AND trashed_at IS NULL) AS starred, SUM(trashed_at IS NOT NULL) AS trash FROM ' . t('pdf_files') . ' WHERE user_id = ?', [$uid])->fetch();
    return ['mine' => (int)$c['mine'], 'recent' => (int)$c['mine'], 'starred' => (int)$c['starred'], 'trash' => (int)$c['trash'],
        'bookmarks' => (int)q('SELECT COUNT(*) FROM ' . t('pdf_bookmarks') . ' b JOIN ' . t('pdf_files') . ' f ON f.id = b.file_id WHERE b.user_id = ? AND f.trashed_at IS NULL', [$uid])->fetchColumn()];
}

/**
 * Takes files out of the recent ones: a favourite, or a file with bookmarks, stays (only out of the list); any other is
 * forgotten. $where/$args choose them (always of one account).
 */
function out_of_recents(string $where, array $args): void
{
    q('UPDATE ' . t('pdf_files') . ' f SET f.in_recents = 0 WHERE ' . $where . ' AND (f.starred = 1 OR EXISTS (SELECT 1 FROM ' . t('pdf_bookmarks') . ' b WHERE b.file_id = f.id))', $args);
    q('DELETE f FROM ' . t('pdf_files') . ' f WHERE ' . $where . ' AND f.starred = 0 AND NOT EXISTS (SELECT 1 FROM ' . t('pdf_bookmarks') . ' b WHERE b.file_id = f.id)', $args);
}

/** (Old: the recent files used to leave the list after a time chosen in the settings. Every PDF now stays until it is trashed.) */
function expire_recents(array $u, array $prefs): void
{
}

/** Everything SavPdfs keeps of an account (the export of its data). */
function export_of(array $u): array
{
    $bm = [];
    foreach (q('SELECT * FROM ' . t('pdf_bookmarks') . ' WHERE user_id = ? ORDER BY file_id, page', [$u['id']])->fetchAll() as $b) $bm[(int)$b['file_id']][] = ['page' => (int)$b['page'], 'label' => $b['label'], 'created' => iso($b['created_at'])];
    $files = [];
    foreach (q('SELECT * FROM ' . t('pdf_files') . ' WHERE user_id = ? ORDER BY opened_at DESC', [$u['id']])->fetchAll() as $f) {
        $o = out_file($f);
        unset($o['id'], $o['thumb']);
        $o['bookmarks'] = $bm[(int)$f['id']] ?? [];
        $files[] = $o;
    }
    return ['files' => $files];
}

switch ($r) {

    // ================================================================ SavOffice Admin

    case 'master.overview':
        // the numbers of the app for SavOffice Admin (Settings), only for the masters (master_emails): counts, never the content
        if (!is_master(require_user())) fail('forbidden', 403);
        send_json(['ok' => true] + admin_numbers(['users' => 'pdf_profiles', 'pdfs' => 'pdf_files']));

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
        // Everything SavPdfs keeps of the account, as one JSON file (the PDFs themselves are on the devices and in SavDrive)
        $u = reader();
        header('Content-Disposition: attachment; filename="savpdfs-data.json"');
        send_json(['app' => 'SavPdfs', 'exported' => gmdate('c'), 'account' => ['name' => $u['name'], 'email' => $u['email'], 'created' => iso($u['created_at'])],
            'prefs' => profile_prefs(profile($u))] + export_of($u));

    case 'auth.delete':
        $u = writer(true);
        $b = body();
        $row = user_row($u['id']);
        if ($row['password_hash'] !== '' && !password_verify((string)($b['password'] ?? ''), $row['password_hash'])) fail('bad_password', 422);
        db()->prepare('DELETE FROM ' . t('users') . ' WHERE id = ?')->execute([$u['id']]);
        set_auth_cookie('', time() - 3600);
        send_json(['ok' => true]);

    // ================================================================ files

    case 'pdf.init':
        // Everything the app needs to start: its settings and the counts of the places
        $u = reader();
        $prefs = profile_prefs(profile($u));
        expire_recents($u, $prefs);
        send_json(['ok' => true, 'prefs' => (object)$prefs, 'counts' => counts_of($u['id']), 'space' => space_of($u)]);

    case 'pdf.prefs':
        // Settings of SavPdfs (how a document opens, the dark filter, the night light, the recent files…): read only by the app
        $u = writer();
        profile($u);
        $p = json_out((object)(is_array(body()['prefs'] ?? null) ? body()['prefs'] : []));
        if (strlen($p) > 6000) fail('bad_request', 413);
        q('UPDATE ' . t('pdf_profiles') . ' SET prefs = ? WHERE user_id = ?', [$p, $u['id']]);
        send_json(['ok' => true]);

    case 'pdf.files':
        // view: mine (every PDF of the account) | recent (the same, the newest opened first, at most 60) | starred | trash
        // · at most 1000; the app sorts them as the person chooses
        $u = reader();
        $view = (string)($_GET['view'] ?? 'mine');
        $where = $view === 'starred' ? 'f.starred = 1 AND f.trashed_at IS NULL' : ($view === 'trash' ? 'f.trashed_at IS NOT NULL' : 'f.trashed_at IS NULL');
        $limit = $view === 'recent' ? 60 : 1000;
        $rows = q(file_select() . ' WHERE f.user_id = ? AND ' . $where . ' ORDER BY ' . ($view === 'trash' ? 'f.trashed_at' : 'f.opened_at') . ' DESC LIMIT ' . $limit, [$u['id']])->fetchAll();
        send_json(['ok' => true, 'files' => array_map('out_file', $rows), 'counts' => counts_of($u['id']), 'space' => space_of($u)]);

    case 'pdf.open':
        // A PDF opened (from the device, from SavDrive, made new): one of the PDFs of the account, or found again with where
        // the reading got to (opened again, it leaves the trash)
        $u = writer();
        $b = body();
        $key = file_key($b['key'] ?? '');
        $name = s($b, 'name', 255) ?: 'document.pdf';
        $source = in_array($b['source'] ?? '', ['device', 'drive', 'new'], true) ? $b['source'] : 'device';
        $drive = preg_match('/^[A-Za-z0-9]{1,32}$/', (string)($b['driveId'] ?? '')) ? (string)$b['driveId'] : '';
        $size = max(0, min(PHP_INT_MAX, (int)($b['size'] ?? 0)));
        $pages = max(0, min(1000000, (int)($b['pages'] ?? 0)));
        $recent = true; // every PDF opened is listed (the old setting that turned the recent files off is gone)
        $old = q('SELECT id FROM ' . t('pdf_files') . ' WHERE user_id = ? AND fkey = ?', [$u['id'], $key])->fetchColumn();
        // a file of SavDrive already among the PDFs under another key (opened from the device and kept in SavDrive, or
        // changed in SavDrive since): the same PDF, not a second one (its key stays: the copy of the browser goes with it)
        if (!$old && $drive !== '') $old = q('SELECT id FROM ' . t('pdf_files') . ' WHERE user_id = ? AND drive_id = ? ORDER BY trashed_at IS NOT NULL, opened_at DESC LIMIT 1', [$u['id'], $drive])->fetchColumn();
        if ($old) {
            q('UPDATE ' . t('pdf_files') . ' SET name = ?, size = ?, pages = IF(? > 0, ?, pages), source = ?, drive_id = IF(? <> \'\', ?, drive_id), in_recents = IF(?, 1, in_recents), trashed_at = NULL, opened_at = ?, updated_at = ? WHERE id = ?',
                [$name, $size, $pages, $pages, $source, $drive, $drive, $recent ? 1 : 0, now_utc(), now_utc(), $old]);
            $id = (int)$old;
        } else {
            if ((int)q('SELECT COUNT(*) FROM ' . t('pdf_files') . ' WHERE user_id = ?', [$u['id']])->fetchColumn() >= MAX_FILES) {
                // the oldest recent file that is neither a favourite nor bookmarked makes room
                // (a DELETE with ORDER BY and LIMIT names one table only, without an alias)
                q('DELETE FROM ' . t('pdf_files') . ' WHERE user_id = ? AND starred = 0 AND NOT EXISTS (SELECT 1 FROM ' . t('pdf_bookmarks') . ' b WHERE b.file_id = ' . t('pdf_files') . '.id) ORDER BY opened_at LIMIT 1', [$u['id']]);
                if ((int)q('SELECT COUNT(*) FROM ' . t('pdf_files') . ' WHERE user_id = ?', [$u['id']])->fetchColumn() >= MAX_FILES) fail('too_many_files', 422);
            }
            q('INSERT INTO ' . t('pdf_files') . ' (user_id, fkey, name, size, pages, page, view, source, drive_id, starred, in_recents, added_at, opened_at, updated_at) VALUES (?,?,?,?,?,1,\'\',?,?,0,?,?,?,?)',
                [$u['id'], $key, $name, $size, $pages, $source, $drive, $recent ? 1 : 0, now_utc(), now_utc(), now_utc()]);
            $id = (int)db()->lastInsertId();
        }
        $f = file_of($u, $id);
        send_json(['ok' => true, 'file' => out_file($f), 'bookmarks' => bookmarks_of($id), 'counts' => counts_of($u['id'])]);

    case 'pdf.get':
        $u = reader();
        $f = file_of($u, $_GET['id'] ?? 0);
        send_json(['ok' => true, 'file' => out_file($f), 'bookmarks' => bookmarks_of((int)$f['id'])]);

    case 'pdf.update':
        // page, view, starred, name, pages, thumb, recent: what changed of one file
        $u = writer();
        $b = body();
        $f = file_of($u, $b['id'] ?? 0);
        $set = [];
        $args = [];
        if (isset($b['page'])) { $set[] = 'page = ?'; $args[] = max(1, min(1000000, (int)$b['page'])); }
        if (array_key_exists('view', $b)) { $set[] = 'view = ?'; $args[] = clean_view($b['view']); }
        if (isset($b['starred'])) { $set[] = 'starred = ?'; $args[] = $b['starred'] ? 1 : 0; }
        if (isset($b['name']) && s($b, 'name', 255) !== '') { $set[] = 'name = ?'; $args[] = s($b, 'name', 255); }
        if (isset($b['pages'])) { $set[] = 'pages = ?'; $args[] = max(0, min(1000000, (int)$b['pages'])); }
        if (isset($b['size'])) { $set[] = 'size = ?'; $args[] = max(0, (int)$b['size']); }
        if (array_key_exists('thumb', $b)) { $set[] = 'thumb = ?'; $args[] = clean_thumb($b['thumb']); }
        if (isset($b['recent'])) { $set[] = 'in_recents = ?'; $args[] = $b['recent'] ? 1 : 0; }
        // the file of SavDrive it lives in (kept there by the viewer when it was opened from the device)
        if (array_key_exists('driveId', $b) && preg_match('/^[A-Za-z0-9]{0,32}$/', (string)$b['driveId'])) { $set[] = 'drive_id = ?'; $args[] = (string)$b['driveId']; }
        if (isset($b['trash'])) { $set[] = 'trashed_at = ' . ($b['trash'] ? 'COALESCE(trashed_at, ?)' : 'NULL'); if ($b['trash']) $args[] = now_utc(); }
        if ($set) q('UPDATE ' . t('pdf_files') . ' SET ' . implode(', ', $set) . ', updated_at = ? WHERE id = ?', [...$args, now_utc(), $f['id']]);
        $row = q(file_select() . ' WHERE f.id = ?', [$f['id']])->fetch();
        send_json(['ok' => true, 'file' => $row ? out_file($row) : null, 'counts' => counts_of($u['id'])]);

    case 'pdf.trash':
        // Into the trash (on: true) or back (false), by ids or by key (the file of SavDrive went to its trash: savoffice.js)
        $u = writer();
        $b = body();
        $on = ($b['on'] ?? true) !== false;
        $ids = ids_of($b['ids'] ?? []);
        // drives: the files of SavDrive that went to its trash or came back (any device): the PDFs that live in them
        if (!$ids && is_array($b['drives'] ?? null)) {
            $dr = array_values(array_filter(array_slice($b['drives'], 0, 2000), fn($x) => is_string($x) && preg_match('/^[A-Za-z0-9]{16}$/', $x)));
            if ($dr) $ids = array_map('intval', q('SELECT id FROM ' . t('pdf_files') . ' WHERE user_id = ? AND drive_id IN (' . implode(',', array_fill(0, count($dr), '?')) . ')', [$u['id'], ...$dr])->fetchAll(PDO::FETCH_COLUMN));
        }
        if (!$ids && isset($b['key'])) { $id = (int)q('SELECT id FROM ' . t('pdf_files') . ' WHERE user_id = ? AND fkey = ?', [$u['id'], file_key($b['key'])])->fetchColumn(); if ($id) $ids = [$id]; }
        if ($ids) q('UPDATE ' . t('pdf_files') . ' SET trashed_at = ' . ($on ? 'COALESCE(trashed_at, ?)' : 'NULL') . ', updated_at = ? WHERE user_id = ? AND id IN (' . in_list($ids) . ')', $on ? [now_utc(), now_utc(), $u['id'], ...$ids] : [now_utc(), $u['id'], ...$ids]);
        send_json(['ok' => true, 'counts' => counts_of($u['id'])]);

    case 'pdf.delete':
        // Deleted for good (out of the trash): what SavPdfs knows of them goes, the bookmarks too (the file of SavDrive stays in its trash)
        $u = writer();
        $ids = ids_of(body()['ids'] ?? []);
        if ($ids) q('DELETE FROM ' . t('pdf_files') . ' WHERE user_id = ? AND trashed_at IS NOT NULL AND id IN (' . in_list($ids) . ')', [$u['id'], ...$ids]);
        send_json(['ok' => true, 'counts' => counts_of($u['id'])]);

    case 'pdf.empty_trash':
        $u = writer();
        q('DELETE FROM ' . t('pdf_files') . ' WHERE user_id = ? AND trashed_at IS NOT NULL', [$u['id']]);
        send_json(['ok' => true, 'counts' => counts_of($u['id'])]);

    case 'pdf.remove':
        // Out of the recent files (a favourite or a bookmarked file stays where it is)
        $u = writer();
        $ids = ids_of(body()['ids'] ?? []);
        if ($ids) out_of_recents('f.user_id = ? AND f.id IN (' . in_list($ids) . ')', [$u['id'], ...$ids]);
        send_json(['ok' => true, 'counts' => counts_of($u['id'])]);

    case 'pdf.clear':
        // Every recent file out of the list (the favourites and the bookmarks stay)
        $u = writer();
        out_of_recents('f.user_id = ? AND f.in_recents = 1', [$u['id']]);
        send_json(['ok' => true, 'counts' => counts_of($u['id'])]);

    case 'pdf.thumb':
        // The little picture of the first page, as an image (cached by the browser: its address changes with the file)
        $u = reader();
        $t = (string)q('SELECT thumb FROM ' . t('pdf_files') . ' WHERE id = ? AND user_id = ?', [id_of($_GET['id'] ?? 0), $u['id']])->fetchColumn();
        if (!preg_match('#^data:(image/(?:jpeg|png|webp));base64,(.+)$#', $t, $m)) fail('not_found', 404);
        header('Content-Type: ' . $m[1]);
        header('Cache-Control: private, max-age=604800');
        header('X-Content-Type-Options: nosniff');
        echo base64_decode($m[2]);
        exit;

    // ================================================================ bookmarks

    case 'pdf.bookmarks':
        // Every bookmark of the account, newest first, with the name of its file
        $u = reader();
        $rows = q('SELECT b.*, f.name, f.pages, f.fkey FROM ' . t('pdf_bookmarks') . ' b JOIN ' . t('pdf_files') . ' f ON f.id = b.file_id WHERE b.user_id = ? ORDER BY b.created_at DESC LIMIT 2000', [$u['id']])->fetchAll();
        send_json(['ok' => true, 'bookmarks' => array_map(fn($b) => ['id' => (int)$b['id'], 'file' => (int)$b['file_id'], 'name' => $b['name'], 'pages' => (int)$b['pages'], 'page' => (int)$b['page'], 'label' => $b['label'], 'created' => iso($b['created_at'])], $rows)]);

    case 'pdf.bm.add':
        $u = writer();
        $b = body();
        $f = file_of($u, $b['file'] ?? 0);
        $page = max(1, min(1000000, (int)($b['page'] ?? 1)));
        if ((int)q('SELECT COUNT(*) FROM ' . t('pdf_bookmarks') . ' WHERE file_id = ?', [$f['id']])->fetchColumn() >= MAX_BOOKMARKS) fail('too_many_bookmarks', 422);
        q('INSERT INTO ' . t('pdf_bookmarks') . ' (user_id, file_id, page, label, created_at) VALUES (?,?,?,?,?) ON DUPLICATE KEY UPDATE label = IF(VALUES(label) <> \'\', VALUES(label), label)',
            [$u['id'], $f['id'], $page, s($b, 'label', 200), now_utc()]);
        send_json(['ok' => true, 'bookmarks' => bookmarks_of((int)$f['id']), 'counts' => counts_of($u['id'])]);

    case 'pdf.bm.rename':
        $u = writer();
        $b = body();
        q('UPDATE ' . t('pdf_bookmarks') . ' SET label = ? WHERE id = ? AND user_id = ?', [s($b, 'label', 200), id_of($b['id'] ?? 0), $u['id']]);
        $fid = (int)q('SELECT file_id FROM ' . t('pdf_bookmarks') . ' WHERE id = ? AND user_id = ?', [id_of($b['id'] ?? 0), $u['id']])->fetchColumn();
        send_json(['ok' => true, 'bookmarks' => $fid ? bookmarks_of($fid) : []]);

    case 'pdf.bm.delete':
        // by id, or by file and page (the bookmark of the page shown)
        $u = writer();
        $b = body();
        if (id_of($b['id'] ?? 0)) {
            $fid = (int)q('SELECT file_id FROM ' . t('pdf_bookmarks') . ' WHERE id = ? AND user_id = ?', [id_of($b['id']), $u['id']])->fetchColumn();
            q('DELETE FROM ' . t('pdf_bookmarks') . ' WHERE id = ? AND user_id = ?', [id_of($b['id']), $u['id']]);
        } else {
            $fid = (int)file_of($u, $b['file'] ?? 0)['id'];
            q('DELETE FROM ' . t('pdf_bookmarks') . ' WHERE file_id = ? AND page = ? AND user_id = ?', [$fid, max(1, (int)($b['page'] ?? 0)), $u['id']]);
        }
        send_json(['ok' => true, 'bookmarks' => $fid ? bookmarks_of($fid) : [], 'counts' => counts_of($u['id'])]);

    default:
        fail('not_found', 404);
}
