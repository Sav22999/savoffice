<?php
/** SavBooks — documents: who can open them, how changes are applied, versions. */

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
    return is_array($doc) && isset($doc['blocks']) ? $doc : clean_doc([]);
}

function out_meta(array $d, ?string $role, array $extra = []): array
{
    return array_merge(['id' => $d['pid'], 'title' => $d['title'], 'role' => $role, 'folder' => $d['folder_id'] !== null ? (int)$d['folder_id'] : null, 'rev' => (int)$d['rev'], 'words' => (int)$d['words'],
        'visibility' => $d['visibility'], 'linkRole' => $d['link_role'], 'deleted' => iso($d['deleted_at']), 'created' => iso($d['created_at']), 'updated' => iso($d['updated_at'])], $extra);
}

/** The bookmark of a row with the columns read_* (visits, epubs), or null: never read. */
function out_place(?array $v): ?array
{
    return $v && $v['read_at'] !== null ? ['block' => $v['read_block'], 'offset' => (int)$v['read_offset'], 'pct' => (int)$v['read_pct'], 'at' => iso($v['read_at'])] : null;
}

/** Where a person stopped reading a book (the bookmark of the reader), or null. */
function read_place(int $docId, ?array $u): ?array
{
    if (!$u) return null;
    $st = db()->prepare('SELECT read_block, read_offset, read_pct, read_at FROM ' . t('visits') . ' WHERE user_id = ? AND doc_id = ?');
    $st->execute([$u['id'], $docId]);
    return out_place($st->fetch() ?: null);
}

/**
 * The place sent by the reader: [block, offset, pct, at]. `ago` = seconds since the page was turned (offline it can be
 * days), so the newest place wins whatever the clock of the device says.
 */
function sent_place(array $b): array
{
    return [valid_block_id($b['block'] ?? null) ? (string)$b['block'] : '', max(0, min(MAX_DOC_BYTES, (int)($b['offset'] ?? 0))), max(0, min(10000, (int)($b['pct'] ?? 0))),
        gmdate('Y-m-d H:i:s', time() - max(0, min(31536000, (int)($b['ago'] ?? 0))))];
}

// ---------- Highlights and notes of the reader: only for who writes them

const MARK_COLORS = ['yellow', 'green', 'blue', 'pink']; // any other one is kept as #rrggbb

/** The book a request on the marks speaks of: [column, id]. A document this person can read, or an e-book of their shelf. */
function marks_book(array $u, bool $epub): array
{
    if ($epub) return ['epub_id', (int)own_epub($u, pid())['id']];
    [$d] = require_doc($u, pid(), 'viewer');
    return ['doc_id', (int)$d['id']];
}

function mark_list(array $u, string $col, int $id): array
{
    $st = db()->prepare('SELECT * FROM ' . t('marks') . " WHERE user_id = ? AND $col = ? ORDER BY id");
    $st->execute([$u['id'], $id]);
    return array_map(fn($m) => ['id' => $m['mid'], 'color' => $m['color'], 'from' => [$m['from_block'], (int)$m['from_offset']], 'to' => [$m['to_block'], (int)$m['to_offset']], 'quote' => $m['quote'],
        'note' => (string)$m['note'], 'created' => iso($m['created_at']), 'updated' => iso($m['updated_at'])], $st->fetchAll());
}

/**
 * Keeps the marks a device sends: [{id, color, from, to, quote, note, ago}] or [{id, gone, ago}]. `ago` = seconds since the
 * change (as the bookmark), so the newest change of each mark wins; one that cannot be read is skipped, the others are kept.
 */
function save_marks(array $u, string $col, int $id, array $list): void
{
    $find = db()->prepare('SELECT id, doc_id, epub_id, updated_at FROM ' . t('marks') . ' WHERE user_id = ? AND mid = ?');
    $count = function (string $more, array $p) use ($u): int { $st = db()->prepare('SELECT COUNT(*) FROM ' . t('marks') . ' WHERE user_id = ?' . $more); $st->execute([$u['id'], ...$p]); return (int)$st->fetchColumn(); };
    $here = $count(" AND $col = ?", [$id]);
    $all = $count('', []);
    foreach (array_slice($list, 0, 200) as $m) {
        $mid = is_array($m) && is_string($m['id'] ?? null) ? $m['id'] : '';
        if (!preg_match('/^[a-f0-9]{16}$/', $mid)) continue;
        $at = gmdate('Y-m-d H:i:s', time() - max(0, min(31536000, (int)($m['ago'] ?? 0))));
        $find->execute([$u['id'], $mid]);
        $old = $find->fetch();
        if ($old && ((int)$old[$col] !== $id || $old['updated_at'] > $at)) continue;
        if (!empty($m['gone'])) {
            if ($old) { db()->prepare('DELETE FROM ' . t('marks') . ' WHERE id = ?')->execute([$old['id']]); $here--; $all--; }
            continue;
        }
        $place = fn($x) => is_array($x) && valid_block_id($x[0] ?? null) ? [(string)$x[0], max(0, min(MAX_DOC_BYTES, (int)($x[1] ?? 0)))] : null;
        [$from, $to] = [$place($m['from'] ?? null), $place($m['to'] ?? null)];
        $quote = s($m, 'quote', 1000);
        if (!$from || !$to || $quote === '') continue;
        $v = [is_string($m['color'] ?? null) && (in_array($m['color'], MARK_COLORS, true) || preg_match('/^#[0-9a-f]{6}$/D', $m['color'])) ? $m['color'] : MARK_COLORS[0], ...$from, ...$to, $quote, s($m, 'note', 4000), $at];
        if ($old) {
            db()->prepare('UPDATE ' . t('marks') . ' SET color = ?, from_block = ?, from_offset = ?, to_block = ?, to_offset = ?, quote = ?, note = ?, updated_at = ? WHERE id = ?')->execute([...$v, $old['id']]);
        } else {
            if ($here >= MAX_BOOK_MARKS || $all >= MAX_USER_MARKS) fail('too_many_marks', 409);
            db()->prepare('INSERT INTO ' . t('marks') . " (color, from_block, from_offset, to_block, to_offset, quote, note, updated_at, created_at, user_id, $col, mid) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)")->execute([...$v, $at, $u['id'], $id, $mid]);
            $here++;
            $all++;
        }
    }
}

// ---------- The shelf «To read»: e-books kept as they are, only for who added them

/** An e-book of this person (never of anybody else: there is no sharing), or 404. */
function own_epub(array $u, string $pid, bool $ready = true): array
{
    $st = db()->prepare('SELECT id, pid, title, author, bytes, hash, ready, cover IS NOT NULL has_cover, read_block, read_offset, read_pct, read_at, created_at FROM ' . t('epubs') . ' WHERE pid = ? AND user_id = ?');
    $st->execute([$pid, $u['id']]);
    $e = $st->fetch();
    if (!$e || (bool)$e['ready'] !== $ready) fail('epub_not_found', 404);
    return $e;
}

/** Gives the file piece by piece, so it is never whole in the memory; a piece missing: the file is not valid. */
function epub_pieces(int $id, int $bytes, callable $each): void
{
    $st = db()->prepare('SELECT data FROM ' . t('epub_parts') . ' WHERE epub_id = ? AND n = ?');
    for ($n = 0; $n * EPUB_PART_BYTES < $bytes; $n++) {
        $st->execute([$id, $n]);
        $x = $st->fetchColumn();
        $st->closeCursor();
        if ($x === false) fail('file_invalid', 422);
        $each((string)$x);
    }
}

function out_epub(array $e): array
{
    return ['id' => $e['pid'], 'title' => $e['title'], 'author' => $e['author'], 'bytes' => (int)$e['bytes'], 'cover' => (bool)$e['has_cover'], 'created' => iso($e['created_at']), 'read' => out_place($e)];
}

function epub_list(array $u): array
{
    $st = db()->prepare('SELECT pid, title, author, bytes, cover IS NOT NULL has_cover, read_block, read_offset, read_pct, read_at, created_at FROM ' . t('epubs') . ' WHERE user_id = ? AND ready = 1 ORDER BY COALESCE(read_at, created_at) DESC, id DESC');
    $st->execute([$u['id']]);
    return array_map('out_epub', $st->fetchAll());
}

function clean_title($t): string
{
    $t = is_string($t) ? trim(preg_replace('/[\x00-\x1F\x7F]+/u', ' ', $t) ?? '') : '';
    return mb_substr($t, 0, 160);
}

/** The beginning of a document, for its small picture in the home: at most 12 blocks and 20 kB. */
function doc_preview(array $doc): string
{
    $out = [];
    $len = 0;
    foreach ($doc['blocks'] as $b) {
        $n = strlen($b['h']);
        if (count($out) >= 12 || $len + $n > 20000) break;
        $out[] = $b['h'];
        $len += $n;
        if (strpos($b['h'], 'class="pb"') !== false) break;
    }
    $settings = $doc['settings'];
    unset($settings['plan']); // the story behind the book (characters, scenes…) is not needed to show it in the home
    $json = json_out(['settings' => $settings, 'blocks' => $out]);
    return strlen($json) < 60000 ? $json : json_out(['settings' => $settings, 'blocks' => []]);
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

function own_folder(int $uid, int $id): array
{
    $st = db()->prepare('SELECT * FROM ' . t('folders') . ' WHERE id = ? AND user_id = ?');
    $st->execute([$id, $uid]);
    $f = $st->fetch();
    if (!$f) fail('folder_not_found', 404);
    return $f;
}

/** Copies the images of a document to another one and returns the document with the new ids. */
function copy_images(array $doc, int $fromDoc, int $toDoc, int $owner): array
{
    $json = json_out(['blocks' => $doc['blocks'], 'cover' => $doc['settings']['book']['cover'] ?? '']);
    foreach (doc_images($doc) as $old) {
        $st = db()->prepare('SELECT mime, bytes FROM ' . t('images') . ' WHERE id = ? AND doc_id = ?');
        $st->execute([$old, $fromDoc]);
        $img = $st->fetch();
        if (!$img) continue;
        check_image_quota($owner, (int)$img['bytes']);
        $new = bin2hex(random_bytes(12));
        db()->prepare('INSERT INTO ' . t('images') . ' (id, doc_id, mime, bytes, data, created_at) SELECT ?, ?, mime, bytes, data, ? FROM ' . t('images') . ' WHERE id = ?')->execute([$new, $toDoc, now_utc(), $old]);
        $json = str_replace($old, $new, $json);
    }
    $out = json_decode($json, true);
    $doc['blocks'] = $out['blocks'];
    if (isset($doc['settings']['book'])) $doc['settings']['book']['cover'] = $out['cover'];
    return $doc;
}

function check_image_quota(int $owner, int $bytes): void
{
    // one space for the whole of SavOffice, the space of SavDrive (../savdrive/lib/space.php), of the owner of the document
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

/**
 * Applies the changes of one browser to the document (already locked). Changes work on whole blocks:
 *   {t:'set', id, h, v}   new content; v = version it started from. If someone else changed the block meanwhile it is
 *                         refused and the current content goes back: the browser merges and tries again
 *   {t:'ins', id, after, h}, {t:'del', id}, {t:'mov', id, after}   after '' = at the beginning
 *   {t:'settings', s}, {t:'title', title}
 * Returns [applied operations, refused blocks].
 */
function apply_ops(array &$doc, string &$title, array $ops): array
{
    $pos = [];
    $reindex = function () use (&$doc, &$pos) {
        $pos = [];
        foreach ($doc['blocks'] as $i => $b) $pos[$b['id']] = $i;
    };
    $reindex();
    $done = [];
    $refused = [];
    foreach (array_slice($ops, 0, 5000) as $op) {
        if (!is_array($op)) continue;
        $type = $op['t'] ?? '';
        $id = $op['id'] ?? '';
        if (in_array($type, ['set', 'ins', 'del', 'mov'], true) && !valid_block_id($id)) continue;
        $after = isset($op['after']) && valid_block_id($op['after']) ? $op['after'] : '';
        if ($type === 'set') {
            $h = clean_block($op['h'] ?? '');
            if ($h === '') continue;
            if (!isset($pos[$id])) { // deleted by someone else while it was being written: it comes back
                $doc['blocks'][] = ['id' => $id, 'h' => $h, 'v' => 1];
                $pos[$id] = count($doc['blocks']) - 1;
                $done[] = ['t' => 'ins', 'id' => $id, 'after' => $doc['blocks'][max(0, count($doc['blocks']) - 2)]['id'], 'h' => $h, 'v' => 1];
                continue;
            }
            $b = &$doc['blocks'][$pos[$id]];
            if ((int)($op['v'] ?? 0) !== (int)$b['v']) {
                $refused[] = ['id' => $id, 'h' => $b['h'], 'v' => (int)$b['v']];
                unset($b);
                continue;
            }
            $b['h'] = $h;
            $b['v'] = (int)$b['v'] + 1;
            $done[] = ['t' => 'set', 'id' => $id, 'h' => $h, 'v' => $b['v']];
            unset($b);
        } elseif ($type === 'ins') {
            if (isset($pos[$id])) continue;
            $h = clean_block($op['h'] ?? '');
            if ($h === '') continue;
            $at = $after === '' ? 0 : (isset($pos[$after]) ? $pos[$after] + 1 : count($doc['blocks']));
            array_splice($doc['blocks'], $at, 0, [['id' => $id, 'h' => $h, 'v' => 1]]);
            $reindex();
            $done[] = ['t' => 'ins', 'id' => $id, 'after' => $at === 0 ? '' : $doc['blocks'][$at - 1]['id'], 'h' => $h, 'v' => 1];
        } elseif ($type === 'del') {
            if (!isset($pos[$id]) || count($doc['blocks']) < 2) continue;
            array_splice($doc['blocks'], $pos[$id], 1);
            $reindex();
            $done[] = ['t' => 'del', 'id' => $id];
        } elseif ($type === 'mov') {
            if (!isset($pos[$id]) || $after === $id) continue;
            $b = array_splice($doc['blocks'], $pos[$id], 1);
            $reindex();
            $at = $after === '' ? 0 : (isset($pos[$after]) ? $pos[$after] + 1 : count($doc['blocks']));
            array_splice($doc['blocks'], $at, 0, $b);
            $reindex();
            $done[] = ['t' => 'mov', 'id' => $id, 'after' => $at === 0 ? '' : $doc['blocks'][$at - 1]['id']];
        } elseif ($type === 'settings') {
            $doc['settings'] = clean_settings($op['s'] ?? []);
            $done[] = ['t' => 'settings', 's' => $doc['settings']];
        } elseif ($type === 'title') {
            $tt = clean_title($op['title'] ?? '');
            if ($tt === '') continue;
            $title = $tt;
            $done[] = ['t' => 'title', 'title' => $tt];
        }
    }
    return [$done, $refused];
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
function comment_mail(array $d, array $by, string $text, int $starter, int $thread, string $quote = ''): void
{
    // the commented words on one line, cut when long
    $quote = trim((string)preg_replace('/\s+/u', ' ', $quote));
    if (mb_strlen($quote) > 100) {
        $cut = mb_substr($quote, 0, 99);
        $space = mb_strrpos($cut, ' ');
        $quote = rtrim($space !== false && $space > 60 ? mb_substr($cut, 0, $space) : $cut, ' ,.;:') . '…';
    }
    foreach (array_unique([(int)$d['owner_id'], $starter]) as $to) {
        if (!$to || $to === (int)$by['id']) continue;
        $st = db()->prepare('SELECT * FROM ' . t('users') . ' WHERE id = ?');
        $st->execute([$to]);
        $row = $st->fetch();
        if (!$row || $row['status'] !== 'active' || empty($row['email_verified_at'])) continue;
        if ((prefs_of($to)['mailComments'] ?? true) === false) continue;
        // who can no longer see the comments is not told what is said in them
        $role = doc_role($d, $row);
        if ($role === null || role_rank($role) < role_rank('commenter')) continue;
        $lang = (string)($row['ui_lang'] ?: 'en');
        $T = mail_t($lang);
        $v = ['by' => $by['name'], 'title' => $d['title'], 'quote' => $quote];
        send_notice((string)$row['email'], (string)$row['name'], $lang, fill($T['cm_subject'], $v), $T['cm_title'],
            [fill($T['hello'], ['name' => $row['name']]), fill($T[$quote !== '' ? 'cm_body_quote' : 'cm_body'], $v)], app_url() . '#/d/' . $d['pid'] . '/comments/' . $thread, $T['cm_button'], mb_substr($text, 0, 500));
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

// ---------------------------------------------------------------- free images (Openverse and Wikimedia Commons)

const WIKIMEDIA_RE = '#^https://(upload|thumb)\.wikimedia\.org/[A-Za-z0-9%/_.,()!~*\'+:-]+$#';

function http_get(string $url, int $maxBytes, int $timeout = 12): ?string
{
    if (!function_exists('curl_init')) return null;
    $buf = '';
    $ch = curl_init($url);
    curl_setopt_array($ch, [CURLOPT_TIMEOUT => $timeout, CURLOPT_CONNECTTIMEOUT => 6, CURLOPT_FOLLOWLOCATION => false, CURLOPT_PROTOCOLS => CURLPROTO_HTTPS,
        CURLOPT_USERAGENT => 'DocumentEditor/1.0',
        CURLOPT_WRITEFUNCTION => function ($c, $chunk) use (&$buf, $maxBytes) {
            $buf .= $chunk;
            return strlen($buf) > $maxBytes ? 0 : strlen($chunk);
        }]);
    $ok = curl_exec($ch);
    $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    return $ok && $code === 200 ? $buf : null;
}

function search_images(string $q, int $page): array
{
    $out = [];
    $raw = http_get('https://api.openverse.org/v1/images/?' . http_build_query(['q' => $q, 'page' => $page, 'page_size' => 20, 'license_type' => 'commercial,modification', 'mature' => 'false']), 2000000);
    foreach (json_decode((string)$raw, true)['results'] ?? [] as $r) {
        if (!preg_match('/^[a-f0-9-]{36}$/', (string)($r['id'] ?? ''))) continue;
        $lic = strtolower((string)($r['license'] ?? ''));
        $out[] = ['src' => 'ov:' . $r['id'], 'thumb' => 'https://api.openverse.org/v1/images/' . $r['id'] . '/thumb/', 'title' => mb_substr((string)($r['title'] ?? ''), 0, 120), 'author' => mb_substr((string)($r['creator'] ?? ''), 0, 80),
            'license' => in_array($lic, ['cc0', 'pdm'], true) ? ($lic === 'cc0' ? 'CC0' : 'Public domain') : 'CC ' . strtoupper($lic) . ' ' . ($r['license_version'] ?? ''), 'page' => (string)($r['foreign_landing_url'] ?? ''), 'from' => 'Openverse'];
    }
    $raw = http_get('https://commons.wikimedia.org/w/api.php?' . http_build_query(['action' => 'query', 'format' => 'json', 'generator' => 'search', 'gsrsearch' => $q . ' filetype:bitmap', 'gsrnamespace' => 6, 'gsrlimit' => 12,
            'gsroffset' => ($page - 1) * 12, 'prop' => 'imageinfo', 'iiprop' => 'url|extmetadata', 'iiurlwidth' => 1600, 'iiextmetadatafilter' => 'LicenseShortName|Artist']), 2000000);
    foreach (json_decode((string)$raw, true)['query']['pages'] ?? [] as $p) {
        $i = $p['imageinfo'][0] ?? null;
        $url = strtok((string)($i['thumburl'] ?? ''), '?') ?: '';
        if (!$i || !preg_match(WIKIMEDIA_RE, $url)) continue;
        $lic = trim(strip_tags((string)($i['extmetadata']['LicenseShortName']['value'] ?? '')));
        if (!preg_match('/^(cc0|cc by(-sa)? |public domain)/i', $lic)) continue;
        $out[] = ['src' => 'wm:' . $url, 'thumb' => preg_replace('#/\d+px-#', '/330px-', $url), 'title' => mb_substr(preg_replace('/^File:|\.\w+$/', '', (string)$p['title']), 0, 120), 'author' => mb_substr(trim(html_entity_decode(strip_tags((string)($i['extmetadata']['Artist']['value'] ?? '')))), 0, 80),
            'license' => $lic, 'page' => (string)($i['descriptionurl'] ?? ''), 'from' => 'Wikimedia Commons'];
    }
    return $out;
}

function fetch_free_image(string $src): string
{
    if (preg_match('/^ov:([a-f0-9-]{36})$/', $src, $m)) $url = 'https://api.openverse.org/v1/images/' . $m[1] . '/thumb/?full_size=true';
    elseif (strpos($src, 'wm:') === 0 && preg_match(WIKIMEDIA_RE, substr($src, 3))) $url = substr($src, 3);
    else fail('image_invalid', 422);
    $bin = http_get($url, MAX_IMAGE_BYTES + 1, 20);
    if ($bin === null) fail('image_fetch', 502);
    return $bin;
}
