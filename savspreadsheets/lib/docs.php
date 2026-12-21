<?php
/** SavSpreadsheets — workbooks ("documents" in the database, as in SavDocuments): who can open them, saving, versions. How changes are applied: lib/clean.php. */

declare(strict_types=1);

require_once __DIR__ . '/clean.php';
require_once dirname(__DIR__, 2) . '/identity/share-plans.php';

function role_rank(string $r): int
{
    $i = array_search($r, ROLES, true);
    return $i === false ? -1 : (int)$i;
}

function doc_by_pid(string $pid, bool $lock = false): ?array
{
    if (!preg_match('/^[A-Za-z0-9]{20}$/', $pid)) return null;
    $st = db()->prepare('SELECT d.*, (SELECT status FROM ' . t('users') . ' o WHERE o.id = d.owner_id) AS owner_status FROM ' . t('documents') . ' d WHERE pid = ?' . ($lock ? ' FOR UPDATE' : ''));
    $st->execute([$pid]);
    $d = $st->fetch();
    return $d ?: null;
}

function new_pid(): string
{
    $abc = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
    $s = '';
    for ($i = 0; $i < 20; $i++) $s .= $abc[random_int(0, strlen($abc) - 1)];
    return $s;
}

/** Writing for a time: once write_until is past, who could change the document can only read it. */
function write_role(string $role, ?string $until): string
{
    return $role === 'editor' && $until !== null && $until <= now_utc() ? 'viewer' : $role;
}

/** The end of the writing of a person: '' or nothing = no end; otherwise a time to come (at most 5 years away), in UTC. */
function clean_until($v): ?string
{
    if (!is_string($v) || trim($v) === '') return null;
    $ts = strtotime($v);
    if ($ts === false || $ts <= time() || $ts > time() + 5 * 366 * 86400) fail('bad_until', 422);
    return gmdate('Y-m-d H:i:s', $ts);
}

/** Role of a person (null: not signed in) on a document, or null when it cannot open it. */
function doc_role(array $d, ?array $u): ?string
{
    if ($u && ($u['status'] !== 'active' || empty($u['email_verified_at']))) $u = null;
    if ($d['status'] !== 'active' || ($d['owner_status'] ?? 'active') !== 'active') return null;
    if ($u && (int)$d['owner_id'] === (int)$u['id']) return 'owner';
    if ($d['deleted_at']) return null;
    $role = null;
    if ($u) {
        $st = db()->prepare('SELECT role, write_until FROM ' . t('shares') . ' WHERE doc_id = ? AND user_id = ?');
        $st->execute([$d['id'], $u['id']]);
        $row = $st->fetch();
        $role = $row ? write_role((string)$row['role'], $row['write_until']) : null;
    }
    if ($d['visibility'] === 'link') {
        $link = $u ? (string)$d['link_role'] : 'viewer'; // commenting and editing need an account
        if ($role === null || role_rank($link) > role_rank($role)) $role = $link;
    }
    return $role;
}

/** The document and the role, or a 404 that does not say whether the document exists. */
function require_doc(?array $u, string $pid, string $min, bool $lock = false): array
{
    $d = doc_by_pid($pid, $lock);
    $role = $d ? doc_role($d, $u) : null;
    if (!$d || $role === null) {
        if ($d && $d['status'] !== 'active' && $u && (int)$d['owner_id'] === (int)$u['id']) fail('doc_suspended', 403);
        fail($u ? 'doc_not_found' : 'doc_signin', $u ? 404 : 401);
    }
    if (role_rank($role) < role_rank($min)) fail('forbidden', 403);
    return [$d, $role];
}

function doc_data(array $d): array
{
    $doc = json_decode((string)$d['doc'], true);
    return is_array($doc) && isset($doc['sheets']) ? $doc : clean_doc([]);
}

function out_meta(array $d, ?string $role, array $extra = []): array
{
    return array_merge(['id' => $d['pid'], 'title' => $d['title'], 'role' => $role, 'folder' => $d['folder_id'] !== null ? (int)$d['folder_id'] : null, 'rev' => (int)$d['rev'], 'words' => (int)$d['words'],
        'visibility' => $d['visibility'], 'linkRole' => $d['link_role'], 'deleted' => iso($d['deleted_at']), 'created' => iso($d['created_at']), 'updated' => iso($d['updated_at'])], $extra);
}

function clean_title($t): string
{
    $t = is_string($t) ? trim(preg_replace('/[\x00-\x1F\x7F]+/u', ' ', $t) ?? '') : '';
    return mb_substr($t, 0, 160);
}

function create_doc(int $uid, string $title, array $doc, ?int $folder): array
{
    $st = db()->prepare('SELECT COUNT(*) FROM ' . t('documents') . ' WHERE owner_id = ?');
    $st->execute([$uid]);
    if ((int)$st->fetchColumn() >= MAX_USER_DOCS) fail('too_many_docs', 422);
    $json = json_out($doc);
    if (strlen($json) > MAX_DOC_BYTES) fail('doc_too_big', 413);
    if ($folder !== null) own_folder($uid, $folder);
    $pid = new_pid();
    db()->prepare('INSERT INTO ' . t('documents') . ' (pid, owner_id, folder_id, title, doc, preview, words, created_at, updated_at, updated_by) VALUES (?,?,?,?,?,?,?,?,?,?)')
        ->execute([$pid, $uid, $folder, $title, $json, doc_preview($doc), doc_words($doc), now_utc(), now_utc(), $uid]);
    return doc_by_pid($pid);
}

// ---------- pictures laid over the sheets (as in SavDocuments: kept with the workbook, served only to who can open it)

function check_image_quota(int $owner, int $bytes): void
{
    // one space for the whole of SavOffice, the space of SavDrive (../savdrive/lib/space.php), of the owner of the workbook
    if (function_exists('space_allows_id')) {
        if (!space_allows_id($owner, $bytes)) fail('quota', 413);
        return;
    }
    $st = db()->prepare('SELECT COALESCE(SUM(i.bytes),0) FROM ' . t('images') . ' i JOIN ' . t('documents') . ' d ON d.id = i.doc_id WHERE d.owner_id = ?');
    $st->execute([$owner]);
    if ((int)$st->fetchColumn() + $bytes > MAX_USER_IMAGE_BYTES) fail('image_quota', 413);
}

/** Saves a real image (checked by its bytes, never by its name) and returns its id. */
function store_image(array $d, string $bin): string
{
    if ($bin === '' || strlen($bin) > MAX_IMAGE_BYTES) fail('image_too_big', 413);
    $info = @getimagesizefromstring($bin);
    $mimes = [IMAGETYPE_JPEG => 'image/jpeg', IMAGETYPE_PNG => 'image/png', IMAGETYPE_GIF => 'image/gif', IMAGETYPE_WEBP => 'image/webp'];
    if (!$info || !isset($mimes[$info[2]]) || $info[0] > 12000 || $info[1] > 12000) fail('image_invalid', 422);
    check_image_quota((int)$d['owner_id'], strlen($bin));
    $id = bin2hex(random_bytes(12));
    db()->prepare('INSERT INTO ' . t('images') . ' (id, doc_id, mime, bytes, data, created_at) VALUES (?,?,?,?,?,?)')->execute([$id, $d['id'], $mimes[$info[2]], strlen($bin), $bin, now_utc()]);
    return $id;
}

/** The pictures of a workbook copied to another one (a copy of it): the new workbook gets pictures of its own. */
function copy_images(int $fromDoc, array $to, int $owner): void
{
    $json = (string)$to['doc'];
    if (!preg_match_all('/"i":"([a-f0-9]{24})"/', $json, $m)) return;
    foreach (array_unique($m[1]) as $old) {
        $st = db()->prepare('SELECT bytes FROM ' . t('images') . ' WHERE id = ? AND doc_id = ?');
        $st->execute([$old, $fromDoc]);
        $bytes = $st->fetchColumn();
        if ($bytes === false) continue;
        check_image_quota($owner, (int)$bytes);
        $new = bin2hex(random_bytes(12));
        db()->prepare('INSERT INTO ' . t('images') . ' (id, doc_id, mime, bytes, data, created_at) SELECT ?, ?, mime, bytes, data, ? FROM ' . t('images') . ' WHERE id = ?')->execute([$new, $to['id'], now_utc(), $old]);
        $json = str_replace('"i":"' . $old . '"', '"i":"' . $new . '"', $json);
    }
    db()->prepare('UPDATE ' . t('documents') . ' SET doc = ? WHERE id = ?')->execute([$json, $to['id']]);
}

function own_folder(int $uid, int $id): array
{
    $st = db()->prepare('SELECT * FROM ' . t('folders') . ' WHERE id = ? AND user_id = ?');
    $st->execute([$id, $uid]);
    $f = $st->fetch();
    if (!$f) fail('folder_not_found', 404);
    return $f;
}

/** Writes the changed document and its operations; returns the new revision. Call inside a transaction, document locked. */
function save_ops(array $d, array $doc, string $title, array $done, string $client, int $uid): int
{
    $json = json_out($doc);
    if (strlen($json) > MAX_DOC_BYTES) fail('doc_too_big', 413);
    $rev = (int)$d['rev'] + 1;
    db()->prepare('UPDATE ' . t('documents') . ' SET doc = ?, preview = ?, title = ?, rev = ?, words = ?, updated_at = ?, updated_by = ? WHERE id = ?')->execute([$json, doc_preview($doc), $title, $rev, doc_words($doc), now_utc(), $uid, $d['id']]);
    db()->prepare('INSERT INTO ' . t('ops') . ' (doc_id, rev, client, ops, created_at) VALUES (?,?,?,?,?)')->execute([$d['id'], $rev, $client, json_out($done), now_utc()]);
    if ($rev % 50 === 0) db()->prepare('DELETE FROM ' . t('ops') . ' WHERE doc_id = ? AND rev < ?')->execute([$d['id'], $rev - KEEP_OPS]);
    return $rev;
}

/** Keeps a copy of the document as it is now. Automatic copies: at most one every 10 minutes. */
function keep_version(array $d, int $uid, string $name = ''): void
{
    if ($name === '') {
        $st = db()->prepare('SELECT MAX(created_at) FROM ' . t('versions') . ' WHERE doc_id = ?');
        $st->execute([$d['id']]);
        $last = $st->fetchColumn();
        if ($last && strtotime($last . ' UTC') > time() - 600) return;
    }
    db()->prepare('INSERT INTO ' . t('versions') . ' (doc_id, user_id, name, title, doc, words, created_at) VALUES (?,?,?,?,?,?,?)')->execute([$d['id'], $uid, $name, $d['title'], $d['doc'], $d['words'], now_utc()]);
    // the oldest automatic ones leave first
    $st = db()->prepare('SELECT id FROM ' . t('versions') . ' WHERE doc_id = ? ORDER BY (name <> \'\') DESC, id DESC LIMIT 1000 OFFSET ' . KEEP_VERSIONS);
    $st->execute([$d['id']]);
    foreach ($st->fetchAll(PDO::FETCH_COLUMN) as $id) db()->prepare('DELETE FROM ' . t('versions') . ' WHERE id = ?')->execute([$id]);
}

/**
 * A person gets access to a document now: the sharing of the window, and the start of an access on a schedule. $until:
 * the end of the writing (editors), $ends: the end of the access. $notify: the email (unless they turned it off).
 */
function grant_share(array $d, array $by, string $email, string $role, ?string $until, ?string $ends, bool $notify): void
{
    $st = db()->prepare('SELECT id, name, ui_lang FROM ' . t('users') . ' WHERE email = ? AND email_verified_at IS NOT NULL');
    $st->execute([$email]);
    $row = $st->fetch() ?: null;
    $st = db()->prepare('SELECT 1 FROM ' . t('shares') . ' WHERE doc_id = ? AND email = ?');
    $st->execute([$d['id'], $email]);
    $new = !$st->fetchColumn();
    db()->prepare('INSERT INTO ' . t('shares') . ' (doc_id, user_id, email, role, write_until, ends_at, created_at) VALUES (?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE role = VALUES(role), write_until = VALUES(write_until), ends_at = VALUES(ends_at), user_id = COALESCE(user_id, VALUES(user_id))')
        ->execute([$d['id'], $row ? $row['id'] : null, $email, $role, $until, $ends, now_utc()]);
    share_plan_drop_email(t('share_plans'), (string)$d['id'], $email);
    // who already has an account may have asked not to be told by email (settings)
    if ($new && $notify && !($row && (prefs_of((int)$row['id'])['mailShare'] ?? true) === false)) {
        $lang = $row ? (string)$row['ui_lang'] : (string)$by['ui_lang'];
        $T = mail_t($lang);
        $vars = ['by' => $by['name'], 'title' => $d['title'], 'role' => $T['roles'][$role]];
        send_notice($email, $row ? (string)$row['name'] : '', $lang, fill($T['share_subject'], $vars), $T['share_title'],
            [$row ? fill($T['hello'], ['name' => $row['name']]) : $T['hello_plain'], fill($T['share_body'], $vars), share_ends_line($ends, $lang), $row ? '' : $T['share_signup']], app_url() . '#/d/' . $d['pid'], $T['share_button']);
    }
}

/**
 * A new comment (not a personal note): an email to the owner and, for a reply, to who started the thread (never to its
 * writer; unless they turned it off in the settings). Its button opens the comments at the thread (#/d/<doc>/comments/<id>).
 */
function comment_mail(array $d, array $by, string $text, int $starter, int $thread, string $block = ''): void
{
    $sheet = explode('!', $block)[0];
    $cell = $block !== '' ? (string)(explode('!', $block)[1] ?? '') : '';
    $sheets = doc_data($d)['sheets'] ?? [];
    $sheetName = null;
    foreach ($sheets as $s) if ($s['id'] === $sheet) $sheetName = (string)$s['name'];
    // the cell only while its sheet still exists, and the sheet's name only when there is more than one
    $key = $cell === '' || $sheetName === null ? 'cm_body' : (count($sheets) > 1 ? 'cm_body_sheet' : 'cm_body_cell');
    foreach (array_unique([(int)$d['owner_id'], $starter]) as $to) {
        if (!$to || $to === (int)$by['id']) continue;
        $st = db()->prepare('SELECT * FROM ' . t('users') . ' WHERE id = ?');
        $st->execute([$to]);
        $row = $st->fetch();
        if (!$row || $row['status'] !== 'active' || empty($row['email_verified_at'])) continue;
        if ((prefs_of($to)['mailComments'] ?? true) === false) continue;
        // who can no longer see the comments is not told what is said in them
        $role = doc_role($d, $row);
        if ($role === null || role_rank($role) < role_rank('viewer')) continue;
        // nor what is said on a sheet hidden for them
        if ($sheet !== '' && in_array($sheet, hidden_sheets(doc_data($d), $role, $row), true)) continue;
        $lang = (string)($row['ui_lang'] ?: 'en');
        $T = mail_t($lang);
        $v = ['by' => $by['name'], 'title' => $d['title'], 'cell' => $cell, 'sheet' => (string)$sheetName];
        send_notice((string)$row['email'], (string)$row['name'], $lang, fill($T['cm_subject'], $v), $T['cm_title'],
            [fill($T['hello'], ['name' => $row['name']]), fill($T[$key], $v)], app_url() . '#/d/' . $d['pid'] . '/comments/' . $thread, $T['cm_button'], mb_substr($text, 0, 500));
    }
}

/** The plan of a person whose start has come: the access, as if shared now (nothing when the document is gone). */
function grant_planned(array $p): void
{
    $st = db()->prepare('SELECT * FROM ' . t('documents') . ' WHERE id = ?');
    $st->execute([(int)$p['item']]);
    $d = $st->fetch();
    if (!$d || $d['deleted_at'] || $d['status'] !== 'active') return;
    $st = db()->prepare('SELECT * FROM ' . t('users') . ' WHERE id = ?');
    $st->execute([$d['owner_id']]);
    $by = $st->fetch();
    if (!$by || $by['status'] !== 'active') return;
    $until = $p['role'] === 'editor' && !empty($p['extra']['until']) ? (string)$p['extra']['until'] : null;
    // writing for a time already over at the start: the person only reads
    $role = $until !== null && $until <= now_utc() ? 'viewer' : $p['role'];
    grant_share($d, $by, $p['email'], $role, $role === 'editor' ? $until : null, $p['ends'], $p['notify']);
}

/** What has come of the access on a schedule (../../identity/share-plans.php): at the start of every request and from cron. */
function share_tick(): array
{
    // who reaches the end of their access is kept as «Expired» (the owner sees them, can give it back or take them off)
    return share_plans_tick(t('share_plans'), t('shares'), 'grant_planned', null,
        fn(array $r) => ['item' => (string)$r['doc_id'], 'email' => $r['email'] ?: share_email_of($r['user_id'] !== null ? (int)$r['user_id'] : null), 'role' => (string)$r['role']]);
}

/** Shares and invitations sent to an address become those of the account that confirms it. */
function claim_shares(array $u): void
{
    if (empty($u['email_verified_at'])) return;
    db()->prepare('UPDATE ' . t('shares') . ' SET user_id = ? WHERE email = ? AND user_id IS NULL')->execute([$u['id'], $u['email']]);
}

function names_of(array $ids): array
{
    $ids = array_values(array_unique(array_filter(array_map('intval', $ids))));
    if (!$ids) return [];
    $st = db()->prepare('SELECT id, name FROM ' . t('users') . ' WHERE id IN (' . implode(',', array_fill(0, count($ids), '?')) . ')');
    $st->execute($ids);
    return array_column($st->fetchAll(), 'name', 'id');
}

// ---------------------------------------------------------------- what each person receives

/**
 * The workbook as a person may see it. The owner gets it whole. The others: no sheet that is hidden for them, and for
 * each sheet only what they can do on it ("my") and the protected ranges with "mine" (whether they may change them),
 * never the rules nor the emails in them.
 */
function doc_for(array $doc, string $role, ?array $u): array
{
    if ($role === 'owner') return $doc;
    $out = [];
    foreach ($doc['sheets'] as $s) {
        $sr = sheet_role($s, $role, $u);
        if ($sr === 'none') continue;
        $s['my'] = $sr;
        // whether the sheet has rules, and whether they name this person as its editor (then they can also delete it)
        $perm = (array)($s['perm'] ?? []);
        $s['ruled'] = (bool)$perm;
        $s['named'] = $u && ($perm[mb_strtolower((string)$u['email'])] ?? '') === 'editor';
        $s['protect'] = array_map(fn($x) => ['id' => $x['id'], 'r' => $x['r'], 'out' => !empty($x['out']), 'note' => $x['note'] ?? '', 'mine' => role_rank($sr) >= role_rank('editor') && !protect_binds($x, $u)], $s['protect'] ?? []);
        unset($s['perm']);
        $out[] = $s;
    }
    $doc['sheets'] = $out;
    return $doc;
}

/** The ids of the sheets that do not exist for a person. */
function hidden_sheets(array $doc, string $role, ?array $u): array
{
    if ($role === 'owner') return [];
    $out = [];
    foreach ($doc['sheets'] as $s) if (sheet_role($s, $role, $u) === 'none') $out[] = $s['id'];
    return $out;
}

/** Does any sheet have rules or protected ranges? (then the copies for the others are made on the fly) */
function has_rules(array $doc): bool
{
    foreach ($doc['sheets'] as $s) if ((array)($s['perm'] ?? []) || ($s['protect'] ?? [])) return true;
    return false;
}

/** The changes of the others, as this person may receive them. */
function ops_for(array $ops, array $doc, string $role, ?array $u): array
{
    if ($role === 'owner') return $ops;
    $hidden = array_flip(hidden_sheets($doc, $role, $u));
    $out = [];
    foreach ($ops as $o) {
        $sid = in_array($o['t'] ?? '', ['cells', 'shift', 'marks'], true) ? ($o['s'] ?? '') : ($o['id'] ?? '');
        if ($sid !== '' && isset($hidden[$sid])) continue;
        // the rules changed: everybody reads the workbook again, with what they may now see and do
        if (($o['t'] ?? '') === 'sheet' && (isset($o['p']['perm']) || isset($o['p']['protect']))) { $out[] = ['t' => 'reload']; continue; }
        if (($o['t'] ?? '') === 'addsheet') { $one = doc_for(['settings' => [], 'sheets' => [$o['sheet']]], $role, $u)['sheets']; if (!$one) continue; $o['sheet'] = $one[0]; }
        $out[] = $o;
    }
    return $out;
}
