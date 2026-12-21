<?php
/**
 * SavChats — JSON API.  api/index.php?r=<action>
 *
 * Accounts:     the ones of SavSchedules (same users, same session): auth.config, auth.me, auth.register, auth.login (and
 *               the routes of ../identity/identity.php), auth.resend, auth.verify, auth.logout, auth.password,
 *               auth.forgot, auth.reset, auth.profile, auth.export, auth.delete
 * Archive:      ch.init, ch.setup, ch.put, ch.msgs, ch.get, ch.drop, ch.clear, ch.read, ch.forget
 * Messages:     ch.send, ch.poll, ch.ack, ch.lookup
 * Files:        ch.file.new, ch.file.part (the encrypted bytes of a piece), ch.file (GET: a piece), ch.file.unref
 * Invitations:  ch.invite.new, ch.invites, ch.invite.drop, ch.invite.use (a link that starts a chat, for a while)
 * Reports:      report.add, master.reports, master.report, master.suspend (mod_route() of ../../identity/moderation.php)
 *
 * Nothing here can be read by the server. The archive of an account (its settings, contacts, chats, messages) comes here
 * encrypted with a key the browser derives from the master key of the Vault of SavDrive (the same PIN,
 * ../savdrive/lib/vault.php). A message goes from one browser to another in an envelope encrypted end to end: the key is
 * made by the two browsers alone (ECDH of the private key of one and the public key of the other, P-256), so this server
 * knows who writes to whom and when, never what. The private key itself is kept here only encrypted with the key of the
 * Vault (ch_profiles.keybox). Every change needs the X-Auth-Proof header, a value only that key gives (proof_ok()): a
 * stolen session alone can read the blocks, never write, send or delete in the name of the account (ch.forget asks for
 * the password of the account).
 * The ch.* routes answer only the master admins while EXPERIMENT_MASTERS_ONLY is on (lib/bootstrap.php; not_admin otherwise).
 * Every POST of a signed-in user needs the X-CSRF-Token header (given at sign-in).
 *
 * SavOffice Admin: master.overview, the numbers of the app (accounts, and how many of its things: never their content),
 * for the masters (master_emails) only; Settings of /admin/ asks it.
 *
 * Reports: nobody but the people of a chat can read it, so a report carries only what the person who reports chose to
 * show: the messages their browser opened and they ticked, as plain text, with the names of files and (if they chose)
 * the small previews of pictures (ch_disclosed). The window says so before anything is sent. Messages are franked
 * (assets/crypto.js frankBody): ch.send keeps the commitment cm beside the envelope, ch.poll signs it with FRANK key of
 * this server, who sent it, who got it and when (fr.tag); a reported message whose body, key and signed commitment check
 * is shown to the master as verified, the others (an older SavChats, a changed body) as not verifiable. A master reads that and only
 * that (../review.php), can block the account in every app (Admin) and stop it from writing to who reported it (the
 * «suspension» of the shared moderation here: ch_stops). Blocking somebody without reporting stays in the browser (the
 * contact, sealed in the archive): the server never knows.
 */


declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/include/maintenance-gate.php'; // SavOffice in maintenance: its page, before anything else

require __DIR__ . '/../lib/bootstrap.php';

header('X-Robots-Tag: noindex');
set_exception_handler(function (Throwable $e) {
    if ($e->getMessage() === 'not_installed') fail('not_installed', 503);
    if (db_in_transaction()) db()->rollBack();
    error_log('SavChats API: ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
    send_json(['ok' => false, 'error' => 'server', 'detail' => config_value('debug', false) ? $e->getMessage() : null], 500);
});

$r = (string)($_GET['r'] ?? '');

if ($r === 'auth.config' && !credentials()) send_json(['ok' => true, 'installed' => false]);
if (!credentials()) fail('not_installed', 503);

// every POST is JSON, but the pieces of a file (ch.file.part: the encrypted bytes as they are)
if ($_SERVER['REQUEST_METHOD'] === 'POST' && $r !== 'ch.file.part' && stripos((string)($_SERVER['CONTENT_TYPE'] ?? ''), 'application/json') !== 0) fail('bad_request', 415);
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
    'name' => 'SavChats', 'cookie' => 'savchats', 'lang' => fn() => identity_lang(),
    'fail' => function (string $code, int $http): void {
        fail($code, $http);
    },
    'accepted' => fn(array $b) => !empty($b['acceptTerms']),
    'create' => fn(array $who, array $b) => new_user($who['name'] ?: explode('@', $who['email'])[0], $who['email'], '', null, ui_lang($b)),
    'writer' => fn() => writer(),
]);
identity_route($r);

// ---------- chats: helpers ----------

/** The SavChats profile of an account (created the first time, still without ID nor keys). */
function profile(array $u): array
{
    $p = q('SELECT * FROM ' . t('ch_profiles') . ' WHERE user_id = ?', [$u['id']])->fetch();
    if (!$p) {
        q('INSERT IGNORE INTO ' . t('ch_profiles') . ' (user_id, created_at) VALUES (?,?)', [$u['id'], now_utc()]);
        $p = q('SELECT * FROM ' . t('ch_profiles') . ' WHERE user_id = ?', [$u['id']])->fetch();
    }
    return $p;
}

/** While EXPERIMENT_MASTERS_ONLY is on, only the master admins of the platform use it (the app shows the others a page that says so). */
function member(array $u): array
{
    if (EXPERIMENT_MASTERS_ONLY && !is_master($u)) fail('not_admin', 403);
    return $u;
}

/**
 * Every change of the archive and every envelope sent needs the proof: a value only the key of the Vault gives (the browser
 * derives it from the master key of the Vault of SavDrive, so it has it only while the Vault is open). Only its SHA-256 is
 * kept (ch_profiles.proof).
 */
function proof_ok(array $u): array
{
    $p = profile($u);
    if (empty($p['proof'])) fail('ch_setup', 409);
    $sent = (string)($_SERVER['HTTP_X_AUTH_PROOF'] ?? '');
    if (!preg_match('/^[a-f0-9]{64}$/', $sent) || !hash_equals((string)$p['proof'], hash('sha256', $sent))) fail('ch_locked', 403);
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

function uids_of($v, int $max = 500): array
{
    return array_values(array_unique(array_filter(array_map('uid_of', array_slice(is_array($v) ? $v : [], 0, $max)))));
}

/** A SavChats ID: 8 capital letters and digits, without the ones that look alike (0 O 1 I). */
const CHAT_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function chat_id_of($v): string
{
    $s = strtoupper(preg_replace('/[\s-]/', '', is_string($v) ? $v : ''));
    return preg_match('/^[A-HJ-NP-Z2-9]{8}$/', $s) ? $s : '';
}

function new_chat_id(): string
{
    for ($i = 0; $i < 40; $i++) {
        $id = '';
        for ($j = 0; $j < 8; $j++) $id .= CHAT_ALPHABET[random_int(0, strlen(CHAT_ALPHABET) - 1)];
        if (!q('SELECT 1 FROM ' . t('ch_profiles') . ' WHERE chat_id = ?', [$id])->fetchColumn()) return $id;
    }
    throw new RuntimeException('no free SavChats ID');
}

/** A public key as the browser sends it: SPKI of P-256, in base64 (91 bytes). */
function pub_of($v): string
{
    $s = is_string($v) ? $v : '';
    $raw = preg_match('#^[A-Za-z0-9+/]{100,200}={0,2}$#', $s) ? base64_decode($s, true) : false;
    return $raw !== false && strlen($raw) === 91 ? $s : '';
}

/** In clause for a list of values, on a column. */
function in_list(array $ids, string $col = 'uid'): string
{
    return $col . ' IN (' . implode(',', array_fill(0, count($ids), '?')) . ')';
}

/** Items deleted for good, noted for a day (ch_gone): the other sessions of the account follow (ch.poll). */
function gone_note(int $uid, array $rows): void
{
    $seq = seq_now();
    foreach ($rows as $r) q('INSERT INTO ' . t('ch_gone') . ' (user_id, uid, kind, conv, seq) VALUES (?,?,?,?,?)', [$uid, $r['uid'], $r['kind'], $r['conv'] ?: null, $seq]);
    if (random_int(1, 50) === 1) q('DELETE FROM ' . t('ch_gone') . ' WHERE seq < ?', [$seq - 86400 * 1000000]);
}

/** The order of the writes of the items: microseconds (ch_items.seq). */
function seq_now(): int
{
    return (int)floor(microtime(true) * 1000000);
}

function out_item(array $x): array
{
    $o = ['id' => (int)$x['id'], 'seq' => (int)($x['seq'] ?? 0), 'uid' => $x['uid'], 'kind' => $x['kind'], 'data' => $x['data'], 'rev' => (int)$x['rev'], 'created' => iso($x['created_at']), 'updated' => iso($x['updated_at'])];
    if ($x['kind'] === 'm') $o['conv'] = $x['conv'];
    if ($x['kind'] === 'c') $o['mark'] = (int)$x['mark'];
    return $o;
}

function item_row(int $uid, string $id): ?array
{
    return q('SELECT * FROM ' . t('ch_items') . ' WHERE user_id = ? AND uid = ?', [$uid, $id])->fetch() ?: null;
}

function items_count(int $uid): int
{
    return (int)q('SELECT COUNT(*) FROM ' . t('ch_items') . ' WHERE user_id = ?', [$uid])->fetchColumn();
}

/**
 * Items of the archive written ({uid, kind, conv, data, rev}): a new one (no rev) or a change of one (rev: the one the browser
 * started from). One changed meanwhile on another device, or already there when it was sent as new (another device kept the
 * same message), is not written: it comes back in conflicts as it is now, and the browser decides.
 */
function put_items(int $uid, $list): array
{
    $list = array_slice(is_array($list) ? $list : [], 0, 300);
    $done = $conflicts = [];
    $room = MAX_ITEMS - items_count($uid);
    foreach ($list as $it) {
        if (!is_array($it)) continue;
        $id = uid_of($it['uid'] ?? '');
        $kind = (string)($it['kind'] ?? '');
        if ($id === '' || !in_array($kind, ['s', 'k', 'c', 'm'], true)) fail('bad_request', 422);
        $conv = $kind === 'm' ? uid_of($it['conv'] ?? '') : null;
        if ($kind === 'm' && $conv === '') fail('bad_request', 422);
        $data = data_of($it['data'] ?? '');
        $x = item_row($uid, $id);
        $rev = isset($it['rev']) ? (int)$it['rev'] : 0;
        if (!$x) {
            if ($rev) { $conflicts[] = ['uid' => $id, 'gone' => true]; continue; }
            if ($room-- <= 0) fail('ch_full', 409);
            q('INSERT INTO ' . t('ch_items') . ' (user_id, uid, kind, conv, data, rev, seq, created_at, updated_at) VALUES (?,?,?,?,?,1,?,?,?)', [$uid, $id, $kind, $conv, $data, seq_now(), now_utc(), now_utc()]);
        } elseif ($x['kind'] !== $kind || $rev !== (int)$x['rev']) {
            $conflicts[] = out_item($x);
            continue;
        } else {
            q('UPDATE ' . t('ch_items') . ' SET data = ?, rev = rev + 1, seq = ?, updated_at = ? WHERE id = ?', [$data, seq_now(), now_utc(), $x['id']]);
        }
        $done[] = $id;
    }
    $rows = $done ? q('SELECT * FROM ' . t('ch_items') . ' WHERE user_id = ? AND ' . in_list($done), array_merge([$uid], $done))->fetchAll() : [];
    return ['items' => array_map('out_item', $rows), 'conflicts' => $conflicts];
}

/** The accounts behind some SavChats IDs (that set up SavChats): ID -> [user_id, pub]. */
function accounts_of(array $ids): array
{
    $ids = array_values(array_unique(array_filter(array_map('chat_id_of', $ids))));
    if (!$ids) return [];
    $out = [];
    foreach (q('SELECT user_id, chat_id, pub FROM ' . t('ch_profiles') . ' WHERE pub IS NOT NULL AND ' . in_list($ids, 'chat_id'), $ids)->fetchAll() as $x) $out[$x['chat_id']] = [(int)$x['user_id'], $x['pub']];
    return $out;
}

/** The bytes of the files an account sent that are still kept: the limit of FILES_SPACE. */
function files_bytes(int $uid): int
{
    // a file still on its way counts as big as its pieces can be
    return (int)q('SELECT COALESCE(SUM(IF(done = 1, bytes, parts * ' . PART_MAX . ')), 0) FROM ' . t('ch_files') . ' WHERE owner = ?', [$uid])->fetchColumn();
}

function space_of(int $uid): array
{
    return ['used' => files_bytes($uid), 'total' => FILES_SPACE];
}

function file_row(string $id): ?array
{
    return q('SELECT * FROM ' . t('ch_files') . ' WHERE uid = ?', [$id])->fetch() ?: null;
}

/** Files that nobody may fetch any more, and the ones never finished after a day, deleted (their pieces with them). */
function files_gone(int $owner = 0): void
{
    q('DELETE f FROM ' . t('ch_files') . ' f LEFT JOIN ' . t('ch_file_refs') . ' r ON r.file_id = f.id WHERE r.file_id IS NULL' . ($owner ? ' AND f.owner = ' . $owner : ''));
    q('DELETE FROM ' . t('ch_files') . ' WHERE done = 0 AND created_at < ?' . ($owner ? ' AND owner = ' . $owner : ''), [gmdate('Y-m-d H:i:s', time() - 86400)]);
}

/** The envelopes nobody fetched in time, gone (a few times an hour at most: a cheap check of the meta table first). */
function inbox_due(): void
{
    $k = 'ch_swept';
    $last = (int)q('SELECT v FROM ' . t('meta') . ' WHERE k = ?', [$k])->fetchColumn();
    if ($last > time() - 600) return;
    q('INSERT INTO ' . t('meta') . ' (k, v) VALUES (?, ?) ON DUPLICATE KEY UPDATE v = VALUES(v)', [$k, (string)time()]);
    q('DELETE FROM ' . t('ch_inbox') . ' WHERE created_at < ?', [gmdate('Y-m-d H:i:s', time() - ENV_DAYS * 86400)]);
    q('DELETE FROM ' . t('ch_inbox') . ' WHERE eph = 1 AND created_at < ?', [gmdate('Y-m-d H:i:s', time() - EPH_SECONDS)]);
    q('DELETE FROM ' . t('ch_invites') . ' WHERE expires_at < ?', [gmdate('Y-m-d H:i:s', time() - 30 * 86400)]);
    // the messages shown with a report, REPORT_KEEP_DAYS after it was closed: only the decision stays (ch_reports)
    try {
        q('UPDATE ' . t('ch_disclosed') . ' d JOIN ' . mod_t('reports') . " r ON r.content_id = d.id AND r.content_kind = d.kind SET d.data = '' WHERE r.status = 'closed' AND r.resolved_at < ? AND d.data <> ''",
            [gmdate('Y-m-d H:i:s', time() - REPORT_KEEP_DAYS * 86400)]);
    } catch (PDOException $e) { /* no report here yet */ }
}

/** Everything SavChats keeps of an account (the export of its data): the archive stays encrypted, as it is here. */
function export_of(array $u): array
{
    $p = profile($u);
    return ['note' => 'Everything SavChats keeps is encrypted in the browser with the key of the Vault of SavDrive (the archive and the private key), or end to end between two people (the messages on their way): this server cannot read it.',
        'profile' => ['id' => $p['chat_id'], 'publicKey' => $p['pub'], 'privateKeyEncrypted' => $p['keybox']],
        'archive' => array_map(function ($x) { $o = out_item($x); unset($o['rev'], $o['id']); return $o; }, q('SELECT * FROM ' . t('ch_items') . ' WHERE user_id = ? ORDER BY id', [$u['id']])->fetchAll()),
        'invitationLinks' => invites_of((int)$u['id']),
        'reportsSent' => array_map(fn($x) => ['at' => iso($x['created_at']), 'kind' => $x['kind'], 'shown' => json_decode((string)$x['data'], true)], q('SELECT * FROM ' . t('ch_disclosed') . ' WHERE reporter = ? ORDER BY id', [$u['id']])->fetchAll())];
}

// ---------- reports (the shared moderation of SavOffice) ----------

require dirname(__DIR__, 2) . '/identity/moderation.php';

/** A line of text a report shows: no control characters but new lines and tabs, at most $max characters. */
function report_text($v, int $max): string
{
    $s = is_string($v) ? $v : '';
    return mb_substr(preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', str_replace("\r", '', $s)) ?? '', 0, $max);
}

/** A file named in a reported message: name, kind, size and, only when sent, its small preview (a picture as a data: URL). */
function report_file($f): ?array
{
    if (!is_array($f)) return null;
    $o = ['name' => report_text($f['name'] ?? '', 200), 'mime' => preg_match('#^[\w.+-]+/[\w.+-]+$#', (string)($f['mime'] ?? '')) ? (string)$f['mime'] : '', 'size' => max(0, (int)($f['size'] ?? 0))];
    $th = (string)($f['thumb'] ?? '');
    if ($th !== '' && strlen($th) <= 120000 && preg_match('#^data:image/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$#', $th)) $o['thumb'] = $th;
    return $o['name'] !== '' || $o['mime'] !== '' ? $o : null;
}

/**
 * What a report shows the administrators, as the browser of who reports sent it, cleaned: {v, kind, group, members, me (the
 * ID of who reports), who (the ID reported), names {ID: the name who reports sees}, msgs [{from, at, text, edited, files}]}.
 * Nothing in it can be checked here (the chat is encrypted end to end): the review page says so.
 */
function disclosure_of(array $b, string $kind, string $me, string $who, int $reporter): string
{
    $msgs = [];
    foreach (array_slice(is_array($b['msgs'] ?? null) ? $b['msgs'] : [], 0, REPORT_MSGS) as $m) {
        if (!is_array($m)) continue;
        $x = ['from' => chat_id_of($m['from'] ?? ''), 'at' => max(0, (int)($m['at'] ?? 0)), 'text' => report_text($m['text'] ?? '', 20000)];
        if (!empty($m['edited'])) $x['edited'] = 1;
        $files = array_values(array_filter(array_map('report_file', array_slice(is_array($m['files'] ?? null) ? $m['files'] : [], 0, 20))));
        // franked: the message as its sender sent it (ok), with only the previews whose SHA-256 it names; otherwise what the
        // browser of who reports shows (not verifiable: an older SavChats, or a body that does not check)
        $v = $x['from'] !== $me ? frank_check($m['fr'] ?? null, $reporter, $me) : null;
        if ($v) {
            $fb = $v['b'];
            $x['ok'] = 1;
            $x['from'] = chat_id_of($fb['from']);
            $x['sent'] = max(0, (int)($fb['at'] ?? 0));
            $x['ts'] = $v['ts'];
            $x['t'] = report_text($fb['t'] ?? '', 10);
            $shown = $x['text'];
            $x['text'] = report_text($fb['text'] ?? '', 20000);
            if ($x['t'] === 'text' && $shown !== '' && $shown !== $x['text']) $x['shown'] = $shown; // edited since, or as the app words it: not verifiable
            foreach (['poll', 'loc', 'card', 'inv'] as $k) if (isset($fb[$k])) $x[$k] = $fb[$k];
            $vf = [];
            foreach (array_slice(is_array($fb['files'] ?? null) ? $fb['files'] : [], 0, 20) as $i => $f) {
                $o = report_file(['name' => $f['name'] ?? '', 'mime' => $f['mime'] ?? '', 'size' => $f['size'] ?? 0]) ?? ['name' => '', 'mime' => '', 'size' => 0];
                $th = $files[$i]['thumb'] ?? '';
                if ($th !== '' && ($f['th'] ?? '') !== '' && hash_equals((string)$f['th'], b64u(hash('sha256', $th, true)))) $o['thumb'] = $th;
                $vf[] = $o;
            }
            $files = $vf;
            if (isset($x['poll'])) $x['poll'] = ['q' => report_text($x['poll']['q'] ?? '', 300), 'opts' => array_map(fn($o) => report_text($o, 100), array_slice(is_array($x['poll']['opts'] ?? null) ? $x['poll']['opts'] : [], 0, 12))];
            if (isset($x['loc'])) $x['loc'] = ['lat' => (float)($x['loc']['lat'] ?? 0), 'lon' => (float)($x['loc']['lon'] ?? 0), 'name' => report_text($x['loc']['name'] ?? '', 120)];
            foreach (['card', 'inv'] as $k) if (isset($x[$k])) $x[$k] = report_text($x[$k], 160);
        } else $x['ok'] = 0;
        if ($files) $x['files'] = $files;
        if ($x['from'] === '' || ($x['text'] === '' && !$files && empty($x['poll']) && empty($x['loc']) && empty($x['card']) && empty($x['inv']))) continue;
        $msgs[] = $x;
    }
    $names = [];
    foreach (array_slice(is_array($b['names'] ?? null) ? $b['names'] : [], 0, GROUP_MAX, true) as $id => $n) {
        $id = chat_id_of((string)$id);
        $n = report_text($n, 60);
        if ($id !== '' && $n !== '') $names[$id] = $n;
    }
    $d = ['v' => 1, 'kind' => $kind, 'group' => $kind === 'group' ? report_text($b['group'] ?? '', 80) : null, 'members' => $kind === 'group' ? min(GROUP_MAX, max(0, (int)($b['members'] ?? 0))) : 2,
        'me' => $me, 'who' => $who, 'names' => (object)$names, 'msgs' => $msgs];
    $json = json_encode($d, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    if ($json === false || strlen($json) > REPORT_BYTES) fail('ch_report_big', 413);
    return $json;
}

function b64u(string $raw): string
{
    return rtrim(strtr(base64_encode($raw), '+/', '-_'), '=');
}

/** The secret this server signs the commitments of franked messages with (made once, kept in the meta table). */
function frank_secret(): string
{
    static $k = null;
    if ($k !== null) return $k;
    $v = (string)q('SELECT v FROM ' . t('meta') . " WHERE k = 'ch_frank_key'")->fetchColumn();
    if (!preg_match('/^[a-f0-9]{64}$/', $v)) {
        q('INSERT IGNORE INTO ' . t('meta') . " (k, v) VALUES ('ch_frank_key', ?)", [bin2hex(random_bytes(32))]);
        $v = (string)q('SELECT v FROM ' . t('meta') . " WHERE k = 'ch_frank_key'")->fetchColumn();
    }
    return $k = hex2bin($v);
}

/** The signature of a commitment: this server delivered cm from one account to another at that time ('Y-m-d H:i:s'). */
function frank_tag(string $cm, int $from, int $to, string $ts): string
{
    return b64u(hash_hmac('sha256', "savchats-frank-v1|$cm|$from|$to|$ts", frank_secret(), true));
}

/**
 * A reported message checked: {body, fk, cm, tag, ts} as the browser of who reports kept it. The body (frankBody of
 * assets/crypto.js) gives the message back as it was sent, only when the key gives the commitment, the commitment carries
 * this server's signature for that sender, this account and that time, and the body names them. null: not verifiable.
 */
function frank_check($fr, int $reporter, string $me): ?array
{
    if (!is_array($fr)) return null;
    $body = (string)($fr['body'] ?? '');
    $fk = (string)($fr['fk'] ?? '');
    $cm = (string)($fr['cm'] ?? '');
    $tag = (string)($fr['tag'] ?? '');
    $ts = (string)($fr['ts'] ?? '');
    if ($body === '' || strlen($body) > 60000 || !preg_match('/^[\w-]{43}$/', $fk) || !preg_match('/^[\w-]{43}$/', $cm) || !preg_match('/^[\w-]{43}$/', $tag)
        || !preg_match('/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/', $ts)) return null;
    $b = json_decode($body, true);
    if (!is_array($b) || ($b['to'] ?? '') !== $me) return null;
    $from = chat_id_of($b['from'] ?? '');
    $sender = $from !== '' ? (int)q('SELECT user_id FROM ' . t('ch_profiles') . ' WHERE chat_id = ?', [$from])->fetchColumn() : 0;
    if (!$sender) return null;
    $key = base64_decode(strtr($fk, '-_', '+/'), true);
    if ($key === false || !hash_equals(b64u(hash_hmac('sha256', $body, $key, true)), $cm)) return null;
    if (!hash_equals(frank_tag($cm, $sender, $reporter, $ts), $tag)) return null;
    return ['b' => $b, 'ts' => $ts];
}

function disclosed_row(int $id): ?array
{
    return q('SELECT * FROM ' . t('ch_disclosed') . ' WHERE id = ?', [$id])->fetch() ?: null;
}

mod_setup('savchats', 'ch_');
mod_route($r, [
    'kinds' => ['chat', 'group'],
    // {kind: chat | group, who: the SavChats ID reported (in a group: who wrote, or its owner), msgs, names, group, members,
    // reason, note}: only an account of SavChats, with its Vault open (the proof), reports; never itself
    'find' => function (array $b, ?array $u): ?array {
        if (!$u) fail('unauthorized', 401);
        member($u);
        $p = proof_ok($u);
        if (!in_array((string)($b['reason'] ?? ''), REPORT_REASONS, true)) fail('bad_request', 422);
        $kind = in_array($b['kind'] ?? '', ['chat', 'group'], true) ? (string)$b['kind'] : '';
        $acc = accounts_of([(string)($b['who'] ?? '')]);
        if ($kind === '' || !$acc) return null;
        $who = array_key_first($acc);
        $whoUser = $acc[$who][0];
        if ($whoUser === (int)$u['id']) fail('bad_request', 422);
        $data = disclosure_of($b, $kind, (string)$p['chat_id'], $who, (int)$u['id']);
        q('INSERT INTO ' . t('ch_disclosed') . ' (reporter, reported, kind, data, created_at) VALUES (?,?,?,?,?)', [$u['id'], $whoUser, $kind, $data, now_utc()]);
        return ['kind' => $kind, 'id' => (int)db()->lastInsertId(), 'token' => null, 'owner_id' => $whoUser];
    },
    'describe' => function (array $x): ?array {
        $d = $x['content_id'] !== null ? disclosed_row((int)$x['content_id']) : null;
        if (!$d) return null;
        $o = json_decode((string)$d['data'], true);
        if (!is_array($o)) return ['title' => 'SavChats · —', 'look' => null];
        $id = (string)($o['who'] ?? '');
        $n = count($o['msgs'] ?? []);
        $ok = count(array_filter($o['msgs'] ?? [], fn($m) => !empty($m['ok'])));
        return ['title' => 'SavChats ' . substr($id, 0, 4) . ' ' . substr($id, 4) . (!empty($o['group']) ? ' · «' . $o['group'] . '»' : '') . ' · ' . $n . ' ✉' . ($n ? ' (' . $ok . ' ✓)' : ''),
            'look' => '/' . OWN_FOLDER . '/review.php?id=' . (int)$x['id']];
    },
    'owner' => function (string $kind, int $id): ?int {
        $d = disclosed_row($id);
        return $d && $d['reported'] !== null ? (int)$d['reported'] : null;
    },
    // the «suspension» of a report of SavChats: the account reported can no longer write to who reported it
    'suspended' => function (string $kind, int $id): bool {
        $d = disclosed_row($id);
        return $d && $d['reported'] !== null && $d['reporter'] !== null
            && (bool)q('SELECT 1 FROM ' . t('ch_stops') . ' WHERE from_user = ? AND to_user = ?', [$d['reported'], $d['reporter']])->fetchColumn();
    },
    'suspend' => function (array $admin, string $kind, int $id, bool $on, string $note): void {
        $d = disclosed_row($id);
        if (!$d || $d['reported'] === null || $d['reporter'] === null) fail('not_found', 404);
        if ($on) q('INSERT IGNORE INTO ' . t('ch_stops') . ' (from_user, to_user, disclosed, created_at) VALUES (?,?,?,?)', [$d['reported'], $d['reporter'], $id, now_utc()]);
        else q('DELETE FROM ' . t('ch_stops') . ' WHERE from_user = ? AND to_user = ?', [$d['reported'], $d['reporter']]);
        mod_audit($admin, $on ? 'suspend' : 'unsuspend', 'SavChats: user #' . $d['reported'] . ' → user #' . $d['reporter'] . ' (' . $kind . ' #' . $id . ')', $note);
    },
]);

// ---------- invitation links ----------

/** The invitation links of an account, as the app lists them (never their secret: only the browser that made one knows it). */
function invites_of(int $uid): array
{
    return array_map(fn($x) => ['id' => (int)$x['id'], 'max' => (int)$x['max_uses'], 'uses' => (int)$x['uses'], 'expires' => iso($x['expires_at']), 'created' => iso($x['created_at']),
        'live' => $x['expires_at'] > now_utc() && (!(int)$x['max_uses'] || (int)$x['uses'] < (int)$x['max_uses'])],
        q('SELECT * FROM ' . t('ch_invites') . ' WHERE user_id = ? ORDER BY id DESC', [$uid])->fetchAll());
}

switch ($r) {

    // ================================================================ SavOffice Admin

    case 'master.overview':
        // the numbers of the app for SavOffice Admin (Settings), only for the masters (master_emails): counts, never the content
        if (!is_master(require_user())) fail('forbidden', 403);
        send_json(['ok' => true] + admin_numbers(['users' => 'ch_profiles', 'items' => 'ch_items', 'envelopes' => 'ch_inbox', 'files' => 'ch_files']) + ['reports' => mod_open_count()]);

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
        // Everything SavChats keeps of the account, as one JSON file (encrypted, as it is kept here)
        $u = reader();
        header('Content-Disposition: attachment; filename="savchats-data.json"');
        send_json(['app' => 'SavChats', 'exported' => gmdate('c'), 'account' => ['name' => $u['name'], 'email' => $u['email'], 'created' => iso($u['created_at'])]] + export_of($u));

    case 'auth.delete':
        $u = writer(true);
        $b = body();
        $row = user_row($u['id']);
        if ($row['password_hash'] !== '' && !password_verify((string)($b['password'] ?? ''), $row['password_hash'])) fail('bad_password', 422);
        db()->prepare('DELETE FROM ' . t('users') . ' WHERE id = ?')->execute([$u['id']]);
        set_auth_cookie('', time() - 3600);
        send_json(['ok' => true]);

    // ================================================================ the archive

    case 'ch.init':
        // Everything the app needs to start: the profile (ID, public key, private key encrypted), the settings, the
        // contacts and the chats (encrypted), the last message of every chat and how many are unread, the limits
        $u = member(reader());
        inbox_due();
        files_gone($u['id']);
        $p = profile($u);
        $rows = q('SELECT * FROM ' . t('ch_items') . " WHERE user_id = ? AND kind IN ('s','k','c') ORDER BY id", [$u['id']])->fetchAll();
        $unread = $lastIds = [];
        foreach (q('SELECT c.uid, (SELECT COUNT(*) FROM ' . t('ch_items') . ' m WHERE m.user_id = c.user_id AND m.conv = c.uid AND m.id > c.mark) AS n,
                (SELECT MAX(m.id) FROM ' . t('ch_items') . ' m WHERE m.user_id = c.user_id AND m.conv = c.uid) AS last
                FROM ' . t('ch_items') . " c WHERE c.user_id = ? AND c.kind = 'c'", [$u['id']])->fetchAll() as $x) {
            if ((int)$x['n']) $unread[$x['uid']] = (int)$x['n'];
            if ($x['last']) $lastIds[] = (int)$x['last'];
        }
        $last = $lastIds ? q('SELECT * FROM ' . t('ch_items') . ' WHERE user_id = ? AND ' . in_list($lastIds, 'id'), array_merge([$u['id']], $lastIds))->fetchAll() : [];
        send_json(['ok' => true, 'setup' => !empty($p['proof']) && !empty($p['pub']), 'me' => ['id' => $p['chat_id'], 'pub' => $p['pub'], 'keybox' => $p['keybox']],
            'items' => array_map('out_item', $rows), 'last' => array_map('out_item', $last), 'unread' => (object)$unread, 'top' => (int)q('SELECT MAX(id) FROM ' . t('ch_items') . ' WHERE user_id = ?', [$u['id']])->fetchColumn(), 'seq' => seq_now(),
            'limits' => ['group' => GROUP_MAX, 'file' => FILE_MAX, 'part' => PART_MAX, 'items' => MAX_ITEMS], 'space' => space_of($u['id']), 'now' => (int)round(microtime(true) * 1000)]);

    case 'ch.setup':
        // {proof, pub, keybox}: the first time the Vault is opened here, the browser makes the keys of the account: the
        // public key (in clear), the private key encrypted with the key of the Vault, the proof. The ID is given now and
        // stays. Again only when the archive is empty (it would stay closed to the new key); otherwise ch.forget first
        $u = member(writer());
        $p = profile($u);
        $b = body();
        $proof = (string)($b['proof'] ?? '');
        $pub = pub_of($b['pub'] ?? '');
        $box = data_of($b['keybox'] ?? '', 4000);
        if (!preg_match('/^[a-f0-9]{64}$/', $proof) || $pub === '') fail('bad_request', 422);
        if (!empty($p['proof']) && items_count($u['id']) > 0) fail('ch_exists', 409);
        $id = $p['chat_id'] ?: new_chat_id();
        q('UPDATE ' . t('ch_profiles') . ' SET chat_id = ?, pub = ?, keybox = ?, proof = ?, updated_at = ? WHERE user_id = ?', [$id, $pub, $box, hash('sha256', $proof), now_utc(), $u['id']]);
        send_json(['ok' => true, 'me' => ['id' => $id, 'pub' => $pub, 'keybox' => $box]]);

    case 'ch.put':
        // {items: [{uid, kind, conv, data, rev}]}: items of the archive written (see put_items)
        $u = member(writer());
        proof_ok($u);
        send_json(['ok' => true] + put_items($u['id'], body()['items'] ?? []));

    case 'ch.msgs':
        // ?conv=…&before=<id>&limit=: the messages of a chat, the newest first, in pages (encrypted)
        $u = member(reader());
        $conv = uid_of($_GET['conv'] ?? '');
        if ($conv === '') fail('bad_request', 422);
        $before = max(0, (int)($_GET['before'] ?? 0));
        $limit = min(200, max(1, (int)($_GET['limit'] ?? 60)));
        $rows = q('SELECT * FROM ' . t('ch_items') . ' WHERE user_id = ? AND conv = ?' . ($before ? ' AND id < ' . $before : '') . ' ORDER BY id DESC LIMIT ' . ($limit + 1), [$u['id'], $conv])->fetchAll();
        $more = count($rows) > $limit;
        send_json(['ok' => true, 'items' => array_map('out_item', array_reverse(array_slice($rows, 0, $limit))), 'more' => $more]);

    case 'ch.get':
        // ?uids=a,b,…: some items of the archive (a message a receipt or a reaction speaks of, not loaded yet)
        $u = member(reader());
        $ids = uids_of(explode(',', (string)($_GET['uids'] ?? '')), 100);
        $rows = $ids ? q('SELECT * FROM ' . t('ch_items') . ' WHERE user_id = ? AND ' . in_list($ids), array_merge([$u['id']], $ids))->fetchAll() : [];
        send_json(['ok' => true, 'items' => array_map('out_item', $rows)]);

    case 'ch.drop':
        // {uids}: items of the archive deleted for good; a chat takes its messages with it
        $u = member(writer());
        proof_ok($u);
        $ids = uids_of(body()['uids'] ?? []);
        if ($ids) {
            $convs = q('SELECT uid FROM ' . t('ch_items') . " WHERE user_id = ? AND kind = 'c' AND " . in_list($ids), array_merge([$u['id']], $ids))->fetchAll(PDO::FETCH_COLUMN);
            gone_note($u['id'], q('SELECT uid, kind, conv FROM ' . t('ch_items') . ' WHERE user_id = ? AND ' . in_list($ids), array_merge([$u['id']], $ids))->fetchAll());
            if ($convs) q('DELETE FROM ' . t('ch_items') . ' WHERE user_id = ? AND ' . in_list($convs, 'conv'), array_merge([$u['id']], $convs));
            q('DELETE FROM ' . t('ch_items') . ' WHERE user_id = ? AND ' . in_list($ids), array_merge([$u['id']], $ids));
        }
        send_json(['ok' => true]);

    case 'ch.clear':
        // {conv}: every message of a chat deleted, the chat stays
        $u = member(writer());
        proof_ok($u);
        $conv = uid_of(body()['conv'] ?? '');
        if ($conv === '') fail('bad_request', 422);
        q('DELETE FROM ' . t('ch_items') . ' WHERE user_id = ? AND conv = ?', [$u['id'], $conv]);
        gone_note($u['id'], [['uid' => $conv, 'kind' => 'x', 'conv' => $conv]]); // x: the messages of the chat
        send_json(['ok' => true]);

    case 'ch.read':
        // {conv, mark}: read up to that message (the id of its row); never back
        $u = member(writer());
        proof_ok($u);
        $conv = uid_of(body()['conv'] ?? '');
        if ($conv === '') fail('bad_request', 422);
        q('UPDATE ' . t('ch_items') . " SET mark = GREATEST(mark, ?) WHERE user_id = ? AND uid = ? AND kind = 'c'", [max(0, (int)(body()['mark'] ?? 0)), $u['id'], $conv]);
        send_json(['ok' => true]);

    case 'ch.forget':
        // {password}: the archive, the keys and the envelopes on their way deleted, without the Vault: for an archive made
        // with a Vault that no longer exists (deleted or reset in SavDrive), which nobody can open any more. The ID stays.
        $u = member(writer());
        $row = user_row($u['id']);
        if ($row['password_hash'] !== '' && !password_verify((string)(body()['password'] ?? ''), $row['password_hash'])) fail('bad_password', 422);
        q('DELETE FROM ' . t('ch_items') . ' WHERE user_id = ?', [$u['id']]);
        q('DELETE FROM ' . t('ch_inbox') . ' WHERE to_user = ?', [$u['id']]);
        q('DELETE FROM ' . t('ch_file_refs') . ' WHERE user_id = ?', [$u['id']]);
        files_gone();
        profile($u);
        q('UPDATE ' . t('ch_profiles') . ' SET pub = NULL, keybox = NULL, proof = NULL, updated_at = ? WHERE user_id = ?', [now_utc(), $u['id']]);
        send_json(['ok' => true]);

    // ================================================================ messages between people

    case 'ch.lookup':
        // ?id=XXXXXXXX or ?ids=A,B,…: the public key of SavChats IDs (only of the accounts that set up SavChats). A few an
        // hour from one browser, so nobody can walk through every ID
        $u = member(reader());
        if (too_many_attempts('ch_lookup', LOOKUPS_PER_HOUR, 60)) fail('rate_limited', 429);
        record_attempt('ch_lookup');
        $want = isset($_GET['ids']) ? array_slice(explode(',', (string)$_GET['ids']), 0, GROUP_MAX) : [(string)($_GET['id'] ?? '')];
        $found = [];
        foreach (accounts_of($want) as $id => [$uid, $pub]) $found[] = ['id' => $id, 'pub' => $pub, 'me' => $uid === $u['id']];
        if (!isset($_GET['ids']) && !$found) fail('ch_unknown', 404);
        send_json(['ok' => true, 'found' => $found]);

    case 'ch.send':
        // {env: [{to, data, eph}], items, files}: envelopes for other accounts (to: their SavChats ID; data encrypted end to
        // end; eph: of the moment, somebody is typing), with the items of the archive of who sends (the message as it is
        // kept, see put_items) and the files the message carries (who gets it may fetch them: ch_file_refs).
        // missing: the IDs that do not exist (any more)
        $u = member(writer());
        $p = proof_ok($u);
        $b = body();
        $env = array_slice(is_array($b['env'] ?? null) ? $b['env'] : [], 0, GROUP_MAX * 2);
        $sent = (int)q('SELECT COUNT(*) FROM ' . t('ch_inbox') . ' WHERE from_user = ? AND created_at > ?', [$u['id'], gmdate('Y-m-d H:i:s', time() - 60)])->fetchColumn();
        if ($sent + count($env) > SEND_PER_MINUTE) fail('rate_limited', 429);
        $acc = accounts_of(array_map(fn($e) => is_array($e) ? (string)($e['to'] ?? '') : '', $env));
        // who a master stopped this account from writing to (it reported it): its envelopes for them go nowhere, as if sent
        $stop = array_flip(array_map('intval', q('SELECT to_user FROM ' . t('ch_stops') . ' WHERE from_user = ?', [$u['id']])->fetchAll(PDO::FETCH_COLUMN)));
        $missing = $to = [];
        db()->beginTransaction();
        foreach ($env as $e) {
            if (!is_array($e)) continue;
            $id = chat_id_of($e['to'] ?? '');
            if ($id === '' || !isset($acc[$id])) { if ($id !== '') $missing[] = $id; continue; }
            if (isset($stop[$acc[$id][0]])) continue;
            $data = data_of($e['data'] ?? '', ENV_MAX);
            $cm = is_string($e['cm'] ?? null) && preg_match('/^[\w-]{43}$/', $e['cm']) ? $e['cm'] : null; // a franked message (see frank_check)
            q('INSERT INTO ' . t('ch_inbox') . ' (to_user, from_user, data, eph, cm, created_at) VALUES (?,?,?,?,?,?)', [$acc[$id][0], $u['id'], $data, empty($e['eph']) ? 0 : 1, $cm, now_utc()]);
            $to[$acc[$id][0]] = true;
        }
        $fids = uids_of($b['files'] ?? [], 20);
        if ($fids && $to) {
            foreach (q('SELECT id FROM ' . t('ch_files') . ' WHERE owner = ? AND done = 1 AND ' . in_list($fids), array_merge([$u['id']], $fids))->fetchAll(PDO::FETCH_COLUMN) as $fid) {
                foreach (array_keys($to) as $uid) q('INSERT IGNORE INTO ' . t('ch_file_refs') . ' (file_id, user_id) VALUES (?,?)', [$fid, $uid]);
            }
        }
        $put = isset($b['items']) ? put_items($u['id'], $b['items']) : ['items' => [], 'conflicts' => []];
        db()->commit();
        send_json(['ok' => true, 'missing' => array_values(array_unique($missing))] + $put);

    case 'ch.poll':
        // (a POST from the app, so the service worker never hands back an old answer kept for offline use)
        // The envelopes waiting for this account, the oldest first, with the ID and the public key of who sent each
        // (the browser checks the key against the one it knows). They stay until ch.ack
        $u = member(writer());
        q('DELETE FROM ' . t('ch_inbox') . ' WHERE to_user = ? AND eph = 1 AND created_at < ?', [$u['id'], gmdate('Y-m-d H:i:s', time() - EPH_SECONDS)]);
        $rows = q('SELECT x.id, x.data, x.eph, x.cm, x.from_user, x.created_at, p.chat_id, p.pub FROM ' . t('ch_inbox') . ' x JOIN ' . t('ch_profiles') . ' p ON p.user_id = x.from_user
            WHERE x.to_user = ? ORDER BY x.id LIMIT 201', [$u['id']])->fetchAll();
        $more = count($rows) > 200;
        // {since}: what another session of this account wrote after it (another tab, the phone: an envelope goes to the
        // first that asks), and how far each chat was read, so every open session follows (SavChats sync.js catchUp)
        // {seq}: also what was changed (a reaction, an edit, a tick): every write after it, 5 seconds back for writes still
        // being committed (the browser skips what it already has, by rev). {since} alone: SavChats 1.16.3, new items only
        $since = (int)(body()['since'] ?? 0);
        $seq = (int)(body()['seq'] ?? 0);
        $news = $marks = [];
        if ($seq > 0 || $since > 0) {
            $news = array_map('out_item', $seq > 0
                ? q('SELECT * FROM ' . t('ch_items') . ' WHERE user_id = ? AND seq > ? ORDER BY seq LIMIT 300', [$u['id'], max(0, $seq - 5000000)])->fetchAll()
                : q('SELECT * FROM ' . t('ch_items') . ' WHERE id > ? AND user_id = ? ORDER BY id LIMIT 300', [$since, $u['id']])->fetchAll());
            foreach (q('SELECT uid, mark FROM ' . t('ch_items') . " WHERE user_id = ? AND kind = 'c'", [$u['id']])->fetchAll() as $x) if ((int)$x['mark']) $marks[$x['uid']] = (int)$x['mark'];
        }
        $gone = $seq > 0 ? array_map(fn($x) => ['uid' => $x['uid'], 'kind' => $x['kind'], 'conv' => $x['conv'], 'seq' => (int)$x['seq']],
            q('SELECT uid, kind, conv, seq FROM ' . t('ch_gone') . ' WHERE user_id = ? AND seq > ? ORDER BY seq LIMIT 500', [$u['id'], max(0, $seq - 5000000)])->fetchAll()) : [];
        send_json(['ok' => true, 'items' => $news, 'marks' => (object)$marks, 'gone' => $gone, 'env' => array_map(fn($x) => ['id' => (int)$x['id'], 'from' => $x['chat_id'], 'pub' => $x['pub'], 'data' => $x['data'], 'eph' => (bool)$x['eph'], 'at' => iso($x['created_at'])]
                // franked: the commitment, signed with who sent it, who gets it and when (frank_tag), kept by the browser for a report
                + ($x['cm'] ? ['fr' => ['cm' => $x['cm'], 'tag' => frank_tag($x['cm'], (int)$x['from_user'], (int)$u['id'], $x['created_at']), 'ts' => $x['created_at']]] : []), array_slice($rows, 0, 200)),
            'more' => $more, 'now' => (int)round(microtime(true) * 1000)]);

    case 'ch.ack':
        // {ids}: envelopes kept by the browser (or not wanted): gone from the server
        $u = member(writer());
        proof_ok($u);
        $ids = array_values(array_unique(array_filter(array_map('intval', array_slice(is_array(body()['ids'] ?? null) ? body()['ids'] : [], 0, 500)))));
        if ($ids) q('DELETE FROM ' . t('ch_inbox') . ' WHERE to_user = ? AND ' . in_list($ids, 'id'), array_merge([$u['id']], $ids));
        send_json(['ok' => true]);

    // ================================================================ invitation links

    case 'ch.invites':
        // the invitation links of this account (without their secret)
        $u = member(reader());
        send_json(['ok' => true, 'invites' => invites_of((int)$u['id'])]);

    case 'ch.invite.new':
        // {days: 1 | 7 | 30, uses: 1 | 10 | 0 (no limit)}: a link that starts a chat with this account, for a while. The secret
        // is given once, here: only its SHA-256 is kept (the browser keeps the link in the archive, sealed)
        $u = member(writer());
        proof_ok($u);
        $b = body();
        $days = in_array((int)($b['days'] ?? 0), [1, 7, 30], true) ? (int)$b['days'] : 7;
        $uses = in_array((int)($b['uses'] ?? -1), [0, 1, 10], true) ? (int)$b['uses'] : 1;
        $live = (int)q('SELECT COUNT(*) FROM ' . t('ch_invites') . ' WHERE user_id = ? AND expires_at > ?', [$u['id'], now_utc()])->fetchColumn();
        if ($live >= INVITES_MAX) fail('ch_invites_full', 409);
        $token = rtrim(strtr(base64_encode(random_bytes(18)), '+/', '-_'), '=');
        q('INSERT INTO ' . t('ch_invites') . ' (user_id, token_hash, max_uses, uses, expires_at, created_at) VALUES (?,?,?,0,?,?)',
            [$u['id'], hash('sha256', $token), $uses, gmdate('Y-m-d H:i:s', time() + $days * 86400), now_utc()]);
        $id = (int)db()->lastInsertId();
        send_json(['ok' => true, 'token' => $token, 'id' => $id, 'invites' => invites_of((int)$u['id'])]);

    case 'ch.invite.drop':
        // {id}: a link that stops working now
        $u = member(writer());
        proof_ok($u);
        q('DELETE FROM ' . t('ch_invites') . ' WHERE id = ? AND user_id = ?', [(int)(body()['id'] ?? 0), $u['id']]);
        send_json(['ok' => true, 'invites' => invites_of((int)$u['id'])]);

    case 'ch.invite.use':
        // {token}: the link of somebody opened: their SavChats ID and public key (the browser checks the key against the
        // hash the link carries), one use counted. Counted with the IDs looked up, so nobody can try secrets without end
        $u = member(writer());
        if (too_many_attempts('ch_lookup', LOOKUPS_PER_HOUR, 60)) fail('rate_limited', 429);
        record_attempt('ch_lookup');
        $token = (string)(body()['token'] ?? '');
        if (!preg_match('/^[A-Za-z0-9_-]{16,64}$/', $token)) fail('ch_invite_gone', 410);
        db()->beginTransaction();
        $x = q('SELECT v.*, p.chat_id, p.pub FROM ' . t('ch_invites') . ' v JOIN ' . t('ch_profiles') . ' p ON p.user_id = v.user_id WHERE v.token_hash = ? FOR UPDATE', [hash('sha256', $token)])->fetch();
        if (!$x || $x['expires_at'] <= now_utc() || ((int)$x['max_uses'] && (int)$x['uses'] >= (int)$x['max_uses']) || empty($x['pub'])) { db()->rollBack(); fail('ch_invite_gone', 410); }
        $self = (int)$x['user_id'] === (int)$u['id'];
        if (!$self) q('UPDATE ' . t('ch_invites') . ' SET uses = uses + 1 WHERE id = ?', [$x['id']]);
        db()->commit();
        send_json(['ok' => true, 'id' => $x['chat_id'], 'pub' => $x['pub'], 'me' => $self]);

    // ================================================================ files

    case 'ch.file.new':
        // {uid, parts}: a file about to be sent in pieces (encrypted in the browser with a key only the message knows)
        $u = member(writer());
        proof_ok($u);
        $b = body();
        $id = uid_of($b['uid'] ?? '');
        $parts = (int)($b['parts'] ?? 0);
        if ($id === '' || $parts < 1 || $parts > (int)ceil(FILE_MAX / (PART_MAX - 1024)) + 1) fail('bad_request', 422);
        if (file_row($id)) fail('bad_request', 409);
        files_gone($u['id']);
        if (files_bytes($u['id']) + $parts * PART_MAX > FILES_SPACE + PART_MAX) fail('ch_space', 409);
        q('INSERT INTO ' . t('ch_files') . ' (uid, owner, parts, created_at) VALUES (?,?,?,?)', [$id, $u['id'], $parts, now_utc()]);
        q('INSERT INTO ' . t('ch_file_refs') . ' (file_id, user_id) VALUES (?,?)', [(int)db()->lastInsertId(), $u['id']]);
        send_json(['ok' => true]);

    case 'ch.file.part':
        // ?uid=…&n=…, the body: the encrypted bytes of piece n. The last one in finishes the file
        $u = member(writer());
        proof_ok($u);
        $f = file_row(uid_of($_GET['uid'] ?? ''));
        $n = (int)($_GET['n'] ?? -1);
        if (!$f || (int)$f['owner'] !== $u['id'] || (int)$f['done'] || $n < 0 || $n >= (int)$f['parts']) fail('bad_request', 422);
        $bin = file_get_contents('php://input');
        if ($bin === false || strlen($bin) < 28 || strlen($bin) > PART_MAX) fail('bad_request', 413);
        q('REPLACE INTO ' . t('ch_file_parts') . ' (file_id, n, data) VALUES (?,?,?)', [$f['id'], $n, $bin]);
        $have = q('SELECT COUNT(*) AS c, COALESCE(SUM(LENGTH(data)), 0) AS b FROM ' . t('ch_file_parts') . ' WHERE file_id = ?', [$f['id']])->fetch();
        $done = (int)$have['c'] >= (int)$f['parts'];
        if ((int)$have['b'] > FILE_MAX) { q('DELETE FROM ' . t('ch_files') . ' WHERE id = ?', [$f['id']]); fail('ch_file_big', 413); }
        if ($done) q('UPDATE ' . t('ch_files') . ' SET done = 1, bytes = ? WHERE id = ?', [(int)$have['b'], $f['id']]);
        send_json(['ok' => true, 'done' => $done, 'space' => space_of($u['id'])]);

    case 'ch.link':
        // {url}: the preview of a link, for a message being written (lib/links.php); nothing is kept
        $u = member(writer());
        if (too_many_attempts('link', 60, 10)) fail('rate_limited', 429);
        record_attempt('link');
        require_once __DIR__ . '/../lib/links.php';
        $url = (string)(body()['url'] ?? '');
        if ($url === '' || strlen($url) > 2000) fail('bad_request', 400);
        send_json(link_preview($url));

    case 'ch.file':
        // ?uid=…&n=…: piece n of a file, for who sent it or got it (encrypted: opened in the browser). They never change
        $u = member(reader());
        $f = file_row(uid_of($_GET['uid'] ?? ''));
        $n = (int)($_GET['n'] ?? 0);
        if (!$f || !(int)$f['done'] || !q('SELECT 1 FROM ' . t('ch_file_refs') . ' WHERE file_id = ? AND user_id = ?', [$f['id'], $u['id']])->fetchColumn()) fail('ch_file_gone', 404);
        $bin = q('SELECT data FROM ' . t('ch_file_parts') . ' WHERE file_id = ? AND n = ?', [$f['id'], $n])->fetchColumn();
        if ($bin === false) fail('ch_file_gone', 404);
        header('Content-Type: application/octet-stream');
        header('Content-Length: ' . strlen((string)$bin));
        header('X-Parts: ' . (int)$f['parts']);
        header('Cache-Control: private, max-age=31536000, immutable');
        echo $bin;
        exit;

    case 'ch.file.unref':
        // {uids}: files this account no longer keeps (the message deleted): when nobody keeps them, they go
        $u = member(writer());
        proof_ok($u);
        $ids = uids_of(body()['uids'] ?? [], 200);
        if ($ids) {
            q('DELETE r FROM ' . t('ch_file_refs') . ' r JOIN ' . t('ch_files') . ' f ON f.id = r.file_id WHERE r.user_id = ? AND ' . in_list($ids, 'f.uid'), array_merge([$u['id']], $ids));
            files_gone();
        }
        send_json(['ok' => true, 'space' => space_of($u['id'])]);

    default:
        fail('not_found', 404);
}
