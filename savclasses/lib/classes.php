<?php
/**
 * SavClasses — the classes: who may do what, what the browser receives of a class, a post and a piece of work, and the
 * files (kept on disk in the storage folder of SavDrive, <storage>/apps/savclasses/<2 letters>/<fid>.bin, never reachable
 * from the browser: they are served by api/?r=cls.file only to who may see them).
 *
 * Roles: the teachers of a class (the one who made it, its owner, and the ones made teachers by a teacher) write
 * announcements, assignments and materials, see every piece of work and grade it; the students read, comment, and hand in
 * their own work, which only they and the teachers see. An archived class can be read, never changed.
 */

declare(strict_types=1);

/** A prepared statement, run. */
function q(string $sql, array $args = []): PDOStatement
{
    $st = db()->prepare($sql);
    $st->execute($args);
    return $st;
}

/** A random id of letters and digits (the address of a class or of a post). */
function rid(int $n = 12): string
{
    $a = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    $s = '';
    for ($i = 0; $i < $n; $i++) $s .= $a[random_int(0, strlen($a) - 1)];
    return $s;
}

/** A new code to join a class (for its students or its teachers): 7 small letters and digits, none that look alike (no l, 1, o, 0), unique among both. */
function new_code(): string
{
    $a = 'abcdefghjkmnpqrstuvwxyz23456789';
    for ($tries = 0; $tries < 20; $tries++) {
        $c = '';
        for ($i = 0; $i < 7; $i++) $c .= $a[random_int(0, strlen($a) - 1)];
        if (!q('SELECT 1 FROM ' . t('cls_classes') . ' WHERE code = ? OR tcode = ?', [$c, $c])->fetchColumn()) return $c;
    }
    throw new RuntimeException('no free code');
}

function id_of($v, int $max = 16): string
{
    return is_string($v) && preg_match('/^[A-Za-z0-9]{6,' . $max . '}$/', $v) ? $v : '';
}

// ---------------------------------------------------------------- the settings of an account

function profile(array $u): array
{
    $p = q('SELECT * FROM ' . t('cls_profiles') . ' WHERE user_id = ?', [$u['id']])->fetch();
    if (!$p) {
        q('INSERT IGNORE INTO ' . t('cls_profiles') . ' (user_id, prefs, created_at) VALUES (?,?,?)', [$u['id'], '{}', now_utc()]);
        $p = q('SELECT * FROM ' . t('cls_profiles') . ' WHERE user_id = ?', [$u['id']])->fetch();
    }
    return $p;
}

function profile_prefs(array $p): array
{
    $x = json_decode((string)($p['prefs'] ?? ''), true);
    return is_array($x) ? $x : [];
}

/** Whether an account wants the emails of SavClasses (on unless turned off in its settings). */
function mail_wanted(int $uid): bool
{
    $p = q('SELECT prefs FROM ' . t('cls_profiles') . ' WHERE user_id = ?', [$uid])->fetchColumn();
    $x = $p ? json_decode((string)$p, true) : [];
    return !is_array($x) || ($x['mail'] ?? true) !== false;
}

/** Whether this account may make classes (while it is an experiment, only the master admins). */
function can_create(array $u): bool
{
    return !CREATE_MASTERS_ONLY || is_master($u);
}

// ---------------------------------------------------------------- classes and who is in them

function class_row(string $cid): ?array
{
    if (id_of($cid) === '') return null;
    return q('SELECT * FROM ' . t('cls_classes') . ' WHERE cid = ?', [$cid])->fetch() ?: null;
}

/** The owner of a class: who made it (or got it), or, once that account is gone, the teacher who joined first; 0: none. */
function owner_of(array $c): int
{
    if ($c['owner_id'] !== null) return (int)$c['owner_id'];
    return (int)q('SELECT user_id FROM ' . t('cls_members') . " WHERE class_id = ? AND role = 'teacher' ORDER BY joined_at, user_id LIMIT 1", [$c['id']])->fetchColumn();
}

/** Whether $uid owns the class: only the owner archives it, deletes it, hands it on, changes its other teachers. */
function is_owner(array $c, int $uid): bool
{
    return owner_of($c) === $uid;
}

function role_in(int $classId, int $uid): ?string
{
    $r = q('SELECT role FROM ' . t('cls_members') . ' WHERE class_id = ? AND user_id = ?', [$classId, $uid])->fetchColumn();
    return $r === false ? null : (string)$r;
}

/**
 * The class $cid as seen by $u, with their role: not_found for who is not in it (a class nobody told you about does not
 * exist). $teacher: only its teachers; $write: not while archived.
 */
function need_class(array $u, $cid, bool $teacher = false, bool $write = false): array
{
    $c = class_row(is_string($cid) ? $cid : '');
    $role = $c ? role_in((int)$c['id'], $u['id']) : null;
    if (!$c || !$role) fail('not_found', 404);
    if ($teacher && $role !== 'teacher') fail('forbidden', 403);
    if ($write && $c['archived_at']) fail('archived', 409);
    return [$c, $role];
}

/** A post and its class, as seen by $u (the same rules as need_class). */
function need_post(array $u, $pid, bool $teacher = false, bool $write = false): array
{
    $p = id_of($pid) !== '' ? q('SELECT * FROM ' . t('cls_posts') . ' WHERE pid = ?', [$pid])->fetch() : null;
    if (!$p) fail('not_found', 404);
    $cid = (string)q('SELECT cid FROM ' . t('cls_classes') . ' WHERE id = ?', [$p['class_id']])->fetchColumn();
    [$c, $role] = need_class($u, $cid, $teacher, $write);
    return [$p, $c, $role];
}

function people_of(int $classId, ?string $role = null): array
{
    return q('SELECT u.*, m.role, m.joined_at FROM ' . t('cls_members') . ' m JOIN ' . t('users') . ' u ON u.id = m.user_id
        WHERE m.class_id = ?' . ($role ? ' AND m.role = ?' : '') . ' ORDER BY m.role = \'teacher\' DESC, u.name', $role ? [$classId, $role] : [$classId])->fetchAll();
}

/** A person as the browser sees them: the email only to the teachers (the students see names). */
function out_person(array $p, bool $teacherSees): array
{
    return ['id' => (int)$p['id'], 'name' => (string)$p['name'], 'email' => $teacherSees ? (string)$p['email'] : null, 'role' => $p['role'] ?? null,
        'picture' => function_exists('ident_picture') ? ident_picture($p) : null, 'joined' => iso($p['joined_at'] ?? null)];
}

function out_class(array $c, string $role, array $extra = []): array
{
    $oid = owner_of($c);
    $owner = $oid ? q('SELECT name FROM ' . t('users') . ' WHERE id = ?', [$oid])->fetchColumn() : '';
    return array_merge(['cid' => $c['cid'], 'name' => $c['name'], 'section' => $c['section'], 'subject' => $c['subject'], 'room' => $c['room'], 'descr' => (string)$c['descr'],
        'color' => $c['color'], 'role' => $role, 'owner' => (string)$owner, 'ownerId' => $oid, 'mine' => false, 'archived' => iso($c['archived_at']), 'created' => iso($c['created_at']),
        // the codes only to its teachers: they choose who receives them (tcode: to join as a teacher)
        'code' => $role === 'teacher' ? $c['code'] : null, 'joining' => $role === 'teacher' ? (bool)$c['joining'] : null, 'tcode' => $role === 'teacher' ? $c['tcode'] : null], $extra);
}

/** The fields of a class sent by the browser, checked. */
function class_fields(array $b): array
{
    $name = s($b, 'name', 120);
    if ($name === '') fail('cls_name', 422);
    $color = strtolower(s($b, 'color', 7));
    if (!preg_match('/^#[0-9a-f]{6}$/', $color)) $color = '#7d5536';
    return ['name' => $name, 'section' => s($b, 'section', 80), 'subject' => s($b, 'subject', 80), 'room' => s($b, 'room', 80), 'descr' => multiline($b, 'descr', 4000), 'color' => $color];
}

// ---------------------------------------------------------------- links and texts

/** Links of a post or of a piece of work: [{url, title}], only http and https, at most MAX_LINKS. */
function links_of($v): array
{
    $out = [];
    foreach (array_slice(is_array($v) ? $v : [], 0, MAX_LINKS) as $x) {
        $url = is_array($x) ? s($x, 'url', 2000) : (is_string($x) ? mb_substr(trim($x), 0, 2000) : '');
        if (!preg_match('#^https?://[^\s<>"]+$#i', $url) || !filter_var($url, FILTER_VALIDATE_URL)) continue;
        $out[] = ['url' => $url, 'title' => is_array($x) ? s($x, 'title', 200) : ''];
    }
    return $out;
}

function links_out(?string $json): array
{
    $x = json_decode((string)$json, true);
    return is_array($x) ? $x : [];
}

/** A moment sent by the browser (ISO 8601) as a UTC datetime of the database, or null. */
function utc_of($v): ?string
{
    if (!is_string($v) || $v === '') return null;
    $t = strtotime($v);
    if ($t === false || $t < 946684800 || $t > 4102444800) fail('bad_request', 422);
    return gmdate('Y-m-d H:i:s', $t);
}

// ---------------------------------------------------------------- posts, comments, work

function out_file(array $f): array
{
    return ['fid' => $f['fid'], 'name' => $f['name'], 'type' => $f['type'], 'bytes' => (int)$f['bytes']];
}

/** The files of many posts (or pieces of work) at once: id -> [files]. */
function files_by(string $col, array $ids): array
{
    if (!$ids) return [];
    $out = [];
    $rows = q('SELECT * FROM ' . t('cls_files') . " WHERE $col IN (" . implode(',', array_fill(0, count($ids), '?')) . ') ORDER BY id', array_values($ids))->fetchAll();
    foreach ($rows as $f) $out[(int)$f[$col]][] = out_file($f);
    return $out;
}

function out_comment(array $k, array $u, string $role): array
{
    return ['id' => (int)$k['id'], 'body' => $k['body'], 'by' => (string)($k['author_name'] ?? ''), 'byId' => (int)$k['author_id'], 'picture' => null, 'at' => iso($k['created_at']),
        'private' => $k['private_for'] !== null, 'mine' => (int)$k['author_id'] === $u['id'], 'canDelete' => (int)$k['author_id'] === $u['id'] || $role === 'teacher'];
}

/**
 * The comments of posts that $u may read: the public ones, and the private ones of an assignment only between that
 * student and the teachers. post id -> [comments].
 */
function comments_of(array $postIds, array $u, string $role, bool $private): array
{
    if (!$postIds) return [];
    $in = implode(',', array_fill(0, count($postIds), '?'));
    $args = array_values($postIds);
    $where = $private ? ($role === 'teacher' ? 'k.private_for IS NOT NULL' : 'k.private_for = ?') : 'k.private_for IS NULL';
    if ($private && $role !== 'teacher') $args[] = $u['id'];
    $rows = q('SELECT k.*, u.name AS author_name FROM ' . t('cls_comments') . ' k JOIN ' . t('users') . " u ON u.id = k.author_id
        WHERE k.post_id IN ($in) AND $where ORDER BY k.created_at, k.id LIMIT 20000", $args)->fetchAll();
    $out = [];
    foreach ($rows as $k) $out[(int)$k['post_id']][] = out_comment($k, $u, $role) + ['for' => $k['private_for'] !== null ? (int)$k['private_for'] : null];
    return $out;
}

function out_post(array $p, array $files = [], array $comments = [], array $extra = []): array
{
    $author = $p['author_id'] ? q('SELECT name FROM ' . t('users') . ' WHERE id = ?', [$p['author_id']])->fetchColumn() : false;
    return ['pid' => $p['pid'], 'kind' => $p['kind'], 'title' => $p['title'], 'body' => (string)$p['body'], 'topic' => $p['topic'], 'links' => links_out($p['links']),
        'files' => $files, 'due' => iso($p['due_at']), 'points' => $p['points'] === null ? null : (int)$p['points'], 'pinned' => (bool)$p['pinned'],
        'by' => $author === false ? '' : (string)$author, 'byId' => $p['author_id'] ? (int)$p['author_id'] : null, 'created' => iso($p['created_at']), 'updated' => iso($p['updated_at']),
        'comments' => $comments] + $extra;
}

/** Whether a piece of work is late: handed in after the due moment, or not handed in and the moment passed. */
function late(array $post, ?array $sub): bool
{
    if (!$post['due_at']) return false;
    $due = strtotime($post['due_at'] . ' UTC');
    if ($sub && $sub['handed_at']) return strtotime($sub['handed_at'] . ' UTC') > $due;
    return time() > $due && (!$sub || $sub['state'] === 'draft');
}

function grade_out($g): ?float
{
    return $g === null ? null : (float)$g;
}

/** The grade and the feedback reach a student only once the work is returned to them (a teacher may grade first). */
function for_student(?array $s): ?array
{
    if ($s && !$s['returned_at']) {
        $s['grade'] = null;
        $s['feedback'] = '';
    }
    return $s;
}

function out_sub(?array $s, array $post, array $files = []): array
{
    return ['state' => $s ? $s['state'] : 'draft', 'text' => $s ? (string)$s['text'] : '', 'links' => $s ? links_out($s['links']) : [], 'files' => $files,
        'handed' => iso($s['handed_at'] ?? null), 'grade' => $s ? grade_out($s['grade']) : null, 'feedback' => $s ? (string)$s['feedback'] : '',
        'returned' => iso($s['returned_at'] ?? null), 'late' => late($post, $s), 'updated' => iso($s['updated_at'] ?? null)];
}

function sub_row(int $postId, int $uid): ?array
{
    return q('SELECT * FROM ' . t('cls_submissions') . ' WHERE post_id = ? AND student_id = ?', [$postId, $uid])->fetch() ?: null;
}

/** The submission of a student, made the first time it is needed. */
function sub_make(int $postId, int $uid): array
{
    q('INSERT IGNORE INTO ' . t('cls_submissions') . ' (post_id, student_id, state, updated_at) VALUES (?,?,\'draft\',?)', [$postId, $uid, now_utc()]);
    return sub_row($postId, $uid);
}

// ---------------------------------------------------------------- files

/** Where the bytes of a file of a class are: in the SavDrive of its owner (lib/drive.php) or in the folder of the app; null: gone. */
function bytes_of(array $f): ?string
{
    if (!empty($f['drive_uid'])) return drive_path((string)$f['drive_uid'], (int)$f['owner_id']);
    $p = file_path((string)$f['fid']);
    return is_file($p) ? $p : null;
}

/** The path of a file kept in the folder of the app (when SavDrive could not take it). */
function file_path(string $fid): string
{
    return rtrim((string)config_value('storage'), '/') . '/' . substr($fid, 0, 2) . '/' . $fid . '.bin';
}

/** The folder of a new file, made the first time with a .htaccess that refuses every request. */
function file_dir(string $fid): string
{
    $base = rtrim((string)config_value('storage'), '/');
    if (!is_dir($base)) {
        if (!@mkdir($base, 0750, true) && !is_dir($base)) throw new RuntimeException('storage folder cannot be created');
        @file_put_contents($base . '/.htaccess', "<IfModule mod_authz_core.c>\n  Require all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\n  Order allow,deny\n  Deny from all\n</IfModule>\n");
    }
    $d = $base . '/' . substr($fid, 0, 2);
    if (!is_dir($d) && !@mkdir($d, 0750, true) && !is_dir($d)) throw new RuntimeException('storage folder cannot be created');
    return $d;
}

/**
 * Rows of cls_files taken away. The bytes kept in the folder of the app go with them; a file of SavDrive stays there (it
 * belongs to who uploaded it), or goes to its trash with $trash (a file never attached).
 */
function drop_files(array $rows, bool $trash = false): void
{
    if (!$rows) return;
    q('DELETE FROM ' . t('cls_files') . ' WHERE id IN (' . implode(',', array_fill(0, count($rows), '?')) . ')', array_map(fn($f) => (int)$f['id'], $rows));
    foreach ($rows as $f) if (empty($f['drive_uid'])) @unlink(file_path((string)$f['fid']));
    if ($trash) drive_trash($rows);
}

/** The bytes of the files of a class (in SavDrive or not): the limit of CLASS_SPACE. */
function class_bytes(int $classId): int
{
    return (int)q('SELECT COALESCE(SUM(bytes), 0) FROM ' . t('cls_files') . ' WHERE class_id = ?', [$classId])->fetchColumn();
}

/**
 * The files a post (or a piece of work) has now: the fids listed that $uid uploaded to this class and left loose are
 * taken; those it had and no longer lists go, with their bytes. $col: post_id or sub_id.
 */
function keep_files(int $classId, int $uid, string $col, int $id, $fids): void
{
    $list = array_values(array_unique(array_filter(array_map(fn($f) => is_string($f) && preg_match('/^[a-f0-9]{32}$/', $f) ? $f : '', array_slice(is_array($fids) ? $fids : [], 0, MAX_FILES)))));
    $old = q('SELECT * FROM ' . t('cls_files') . " WHERE $col = ?", [$id])->fetchAll();
    drop_files(array_values(array_filter($old, fn($f) => !in_array($f['fid'], $list, true))));
    if ($list) q('UPDATE ' . t('cls_files') . " SET $col = ? WHERE class_id = ? AND owner_id = ? AND post_id IS NULL AND sub_id IS NULL AND fid IN (" . implode(',', array_fill(0, count($list), '?')) . ')',
        array_merge([$id, $classId, $uid], $list));
}

/**
 * Once a day: the files uploaded and never attached (older than LOOSE_HOURS) go (to the trash of SavDrive), the classes
 * left with no teacher (their accounts deleted) are deleted, and the bytes kept in the folder of the app whose row is no
 * longer there (a class, a post or an account deleted: the rows go by cascade, the files stay) older than a day.
 */
function sweep_files(): void
{
    try {
        $last = (int)db()->query('SELECT v FROM ' . t('meta') . " WHERE k = 'cls_swept'")->fetchColumn();
        if ($last > time() - 86400) return;
        q('INSERT INTO ' . t('meta') . " (k, v) VALUES ('cls_swept', ?) ON DUPLICATE KEY UPDATE v = VALUES(v)", [(string)time()]);
        drop_files(q('SELECT * FROM ' . t('cls_files') . ' WHERE post_id IS NULL AND sub_id IS NULL AND created_at < ? LIMIT 5000', [gmdate('Y-m-d H:i:s', time() - LOOSE_HOURS * 3600)])->fetchAll(), true);
        q('DELETE FROM ' . t('cls_classes') . " WHERE owner_id IS NULL AND NOT EXISTS (SELECT 1 FROM " . t('cls_members') . " m WHERE m.class_id = " . t('cls_classes') . ".id AND m.role = 'teacher')");
        $base = rtrim((string)config_value('storage'), '/');
        $n = 0;
        foreach (glob($base . '/[0-9a-f][0-9a-f]/*.bin') ?: [] as $f) {
            if (++$n > 50000) break;
            $fid = basename($f, '.bin');
            if (!preg_match('/^[a-f0-9]{32}$/', $fid) || @filemtime($f) > time() - 86400) continue;
            if (!q('SELECT 1 FROM ' . t('cls_files') . ' WHERE fid = ?', [$fid])->fetchColumn()) @unlink($f);
        }
    } catch (Throwable $e) {
        error_log('SavClasses sweep: ' . $e->getMessage());
    }
}

/** Whether $u may download a file: a member of its class; the files of a piece of work only its student and the teachers. */
function may_read_file(array $f, array $u): bool
{
    $role = role_in((int)$f['class_id'], $u['id']);
    if (!$role) return false;
    if ($f['sub_id'] !== null) {
        if ($role === 'teacher') return true;
        return (int)q('SELECT student_id FROM ' . t('cls_submissions') . ' WHERE id = ?', [$f['sub_id']])->fetchColumn() === $u['id'];
    }
    if ($f['post_id'] !== null) return true;
    return (int)$f['owner_id'] === $u['id']; // loose: only who uploaded it
}
