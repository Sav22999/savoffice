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

/** Whether this account may make classes: every account, or only the master admins with CREATE_MASTERS_ONLY. */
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
    // who was in it until a time now past is out (cls_tick takes them away)
    $r = q('SELECT role FROM ' . t('cls_members') . ' WHERE class_id = ? AND user_id = ? AND (ends_at IS NULL OR ends_at > UTC_TIMESTAMP())', [$classId, $uid])->fetchColumn();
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
    // suspended by the administrators after a report: only its owner opens it (and reads why)
    if (cls_suspension('class', (int)$c['id']) && !is_owner($c, $u['id'])) fail('cls_suspended', 403);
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
    if ($role === 'student' && post_hidden($p)) fail('not_found', 404); // not open yet, closed and hidden, or hidden by a teacher
    // suspended by the administrators: only who wrote it still opens it (and reads why)
    if ((int)$p['author_id'] !== $u['id'] && cls_suspension('post', (int)$p['id'])) fail('not_found', 404);
    return [$p, $c, $role];
}

// ---------------------------------------------------------------- several teachers at once

/**
 * Something changed in a class (a post, a comment, a piece of work, its people, its settings): its revision grows, and the
 * pages open on it read it again (api cls.poll).
 */
function touch_class(int $classId): void
{
    q('UPDATE ' . t('cls_classes') . ' SET rev = rev + 1 WHERE id = ?', [$classId]);
}

/**
 * UPDATE <table> SET $set (with $args), its version one up, WHERE id = $id: made from the version $sent (as the browser
 * read it), it is refused when somebody else changed it in between (cls_conflict, with the version now), in one
 * statement, so two changes at the same moment cannot both pass. No version sent (a page from before): it goes through.
 * The version now.
 */
function save_versioned(string $table, string $set, array $args, int $id, $sent): int
{
    $known = $sent !== null && $sent !== '' && is_numeric($sent) && (int)$sent > 0;
    $st = q('UPDATE ' . t($table) . " SET $set, version = version + 1 WHERE id = ?" . ($known ? ' AND version = ?' : ''), array_merge($args, [$id], $known ? [(int)$sent] : []));
    $now = (int)q('SELECT version FROM ' . t($table) . ' WHERE id = ?', [$id])->fetchColumn();
    if ($known && !$st->rowCount()) send_json(['ok' => false, 'error' => 'cls_conflict', 'version' => $now], 409);
    return $now;
}

/** {starts, ends} sent by the browser (ISO or empty) as UTC datetimes: a start to come or null (now), an end after both. */
function window_of(array $b): array
{
    $starts = utc_of($b['starts'] ?? null);
    $ends = utc_of($b['ends'] ?? null);
    if ($starts !== null && $starts <= gmdate('Y-m-d H:i:s', time() + 30)) $starts = null;
    if ($ends !== null && ($ends <= gmdate('Y-m-d H:i:s', time() + 30) || ($starts !== null && $ends <= $starts))) fail('cls_times', 422);
    return [$starts, $ends];
}

/** What the administrators decided on a content after a report (../identity/moderation.php): ['note', 'at'] or null. */
function cls_suspension(string $kind, int $id): ?array
{
    return function_exists('mod_suspension') ? mod_suspension($kind, $id) : null;
}

/** The ids among $ids of a kind suspended by the administrators. */
function cls_suspended_ids(string $kind, array $ids): array
{
    return function_exists('mod_suspended_ids') && $ids ? array_flip(mod_suspended_ids($kind, $ids)) : [];
}

/**
 * The people put in a class from a time to come join it when it comes (with the email if chosen), and who was in it
 * until a time now past leaves it (their work stays for the teachers, as when they leave). Asked at every call of the
 * API: two light reads when nothing is due.
 */
function cls_tick(): void
{
    try {
        if (q('SELECT 1 FROM ' . t('cls_members') . ' WHERE ends_at IS NOT NULL AND ends_at <= UTC_TIMESTAMP() LIMIT 1')->fetchColumn()) {
            $gone = q('SELECT DISTINCT class_id FROM ' . t('cls_members') . ' WHERE ends_at IS NOT NULL AND ends_at <= UTC_TIMESTAMP() LIMIT 500')->fetchAll(PDO::FETCH_COLUMN);
            q('DELETE FROM ' . t('cls_members') . ' WHERE ends_at IS NOT NULL AND ends_at <= UTC_TIMESTAMP()');
            foreach ($gone as $id) touch_class((int)$id);
        }
        if (!q('SELECT 1 FROM ' . t('cls_invites') . ' WHERE starts_at <= UTC_TIMESTAMP() LIMIT 1')->fetchColumn()) return;
        $due = q('SELECT * FROM ' . t('cls_invites') . ' WHERE starts_at <= UTC_TIMESTAMP() ORDER BY starts_at LIMIT 100')->fetchAll();
        foreach ($due as $x) {
            // taken once: two calls at the same moment do not both send the email
            if (!q('DELETE FROM ' . t('cls_invites') . ' WHERE class_id = ? AND user_id = ? AND starts_at = ?', [$x['class_id'], $x['user_id'], $x['starts_at']])->rowCount()) continue;
            $c = q('SELECT * FROM ' . t('cls_classes') . ' WHERE id = ?', [$x['class_id']])->fetch();
            $p = q('SELECT * FROM ' . t('users') . ' WHERE id = ?', [$x['user_id']])->fetch();
            if (!$c || !$p || $p['status'] !== 'active' || ($x['ends_at'] !== null && $x['ends_at'] <= gmdate('Y-m-d H:i:s'))) continue;
            $now = role_in((int)$c['id'], (int)$p['id']);
            if ($now === 'teacher' || $now === $x['role']) continue;
            if ($now === 'student') q('UPDATE ' . t('cls_members') . " SET role = 'teacher', ends_at = ? WHERE class_id = ? AND user_id = ?", [$x['ends_at'], $c['id'], $p['id']]);
            else q('INSERT IGNORE INTO ' . t('cls_members') . ' (class_id, user_id, role, joined_at, ends_at) VALUES (?,?,?,?,?)', [$c['id'], $p['id'], $x['role'], now_utc(), $x['ends_at']]);
            touch_class((int)$c['id']);
            $by = $x['by_id'] ? q('SELECT * FROM ' . t('users') . ' WHERE id = ?', [$x['by_id']])->fetch() : null;
            if ($x['notify'] && function_exists('notify_added')) notify_added($c, $p, $by ?: ['name' => $c['name']], (string)$x['role']);
        }
    } catch (PDOException $e) {
        error_log('SavClasses tick: ' . $e->getMessage()); // the tables of the version 4 not there yet
    }
}

// ---------------------------------------------------------------- when an assignment is open

/**
 * Where a post stands for its students: 'scheduled' (not shown yet: opens_at to come), 'open', or 'closed' (no more
 * hand-in nor changes: closes_at passed). Opened or closed by hand (force_state), it stays so whatever the times say.
 */
function post_state(array $p): string
{
    if ($p['force_state'] === 'open' || $p['force_state'] === 'closed') return (string)$p['force_state'];
    $now = gmdate('Y-m-d H:i:s');
    if ($p['opens_at'] !== null && $p['opens_at'] > $now) return 'scheduled';
    if ($p['closes_at'] !== null && $p['closes_at'] <= $now) return 'closed';
    return 'open';
}

/** Whether the students do not see a post: not open yet, or closed and hidden (after_close). */
function post_hidden(array $p): bool
{
    if (!empty($p['hidden_at'])) return true; // hidden by a teacher
    $st = post_state($p);
    return $st === 'scheduled' || ($st === 'closed' && $p['after_close'] === 'hidden');
}

/** post_hidden in SQL, for the posts (as $a) a student sees: NOT (…). */
function shown_sql(string $a = 'p'): string
{
    return "$a.hidden_at IS NULL AND ($a.force_state = 'open' OR ($a.force_state = 'closed' AND $a.after_close = 'readonly')
        OR ($a.force_state IS NULL AND ($a.opens_at IS NULL OR $a.opens_at <= UTC_TIMESTAMP())
            AND ($a.after_close = 'readonly' OR $a.closes_at IS NULL OR $a.closes_at > UTC_TIMESTAMP())))";
}

/** The kinds of work (cls_posts.wtype): they all work as an assignment, with their own name and icon. */
const WORK_TYPES = ['assignment', 'test', 'exercise', 'oral', 'project'];

/** A student may change their work only while the assignment is open. */
function need_open(array $p): void
{
    if (post_state($p) !== 'open') fail('cls_work_closed', 409);
}

function people_of(int $classId, ?string $role = null): array
{
    return q('SELECT u.*, m.role, m.joined_at, m.ends_at FROM ' . t('cls_members') . ' m JOIN ' . t('users') . ' u ON u.id = m.user_id
        WHERE m.class_id = ? AND (m.ends_at IS NULL OR m.ends_at > UTC_TIMESTAMP())' . ($role ? ' AND m.role = ?' : '') . ' ORDER BY m.role = \'teacher\' DESC, u.name', $role ? [$classId, $role] : [$classId])->fetchAll();
}

/** A person as the browser sees them: the email only to the teachers (the students see names). */
function out_person(array $p, bool $teacherSees): array
{
    return ['id' => (int)$p['id'], 'name' => (string)$p['name'], 'email' => $teacherSees ? (string)$p['email'] : null, 'role' => $p['role'] ?? null,
        'picture' => function_exists('ident_picture') ? ident_picture($p) : null, 'joined' => iso($p['joined_at'] ?? null), 'ends' => $teacherSees ? iso($p['ends_at'] ?? null) : null];
}

function out_class(array $c, string $role, array $extra = []): array
{
    $oid = owner_of($c);
    $owner = $oid ? q('SELECT name FROM ' . t('users') . ' WHERE id = ?', [$oid])->fetchColumn() : '';
    return array_merge(['cid' => $c['cid'], 'name' => $c['name'], 'section' => $c['section'], 'subject' => $c['subject'], 'room' => $c['room'], 'descr' => (string)$c['descr'],
        'color' => $c['color'], 'role' => $role, 'owner' => (string)$owner, 'ownerId' => $oid, 'mine' => false, 'archived' => iso($c['archived_at']), 'created' => iso($c['created_at']),
        // the codes only to its teachers: they choose who receives them (tcode: to join as a teacher), switched on or off
        // and working until a time (codeUntil, tcodeUntil)
        'code' => $role === 'teacher' ? $c['code'] : null, 'joining' => $role === 'teacher' ? code_works($c, 'code') : null, 'tcode' => $role === 'teacher' ? $c['tcode'] : null,
        'tjoining' => $role === 'teacher' ? code_works($c, 'tcode') : null, 'codeOn' => $role === 'teacher' ? (bool)$c['joining'] : null, 'tcodeOn' => $role === 'teacher' ? (bool)($c['tjoining'] ?? 1) : null, 'codeUntil' => $role === 'teacher' ? iso($c['code_until'] ?? null) : null, 'tcodeUntil' => $role === 'teacher' ? iso($c['tcode_until'] ?? null) : null,
        // the version of its settings (a change from an older one is refused) and the revision of everything in it
        'version' => (int)($c['version'] ?? 1), 'rev' => (int)($c['rev'] ?? 1)], $extra);
}

/** Whether a code of a class lets people in now: switched on and its time not passed. $which: code (students) | tcode (teachers). */
function code_works(array $c, string $which): bool
{
    $on = $which === 'code' ? (bool)$c['joining'] : (bool)($c['tjoining'] ?? 1);
    $until = $c[$which === 'code' ? 'code_until' : 'tcode_until'] ?? null;
    return $on && ($until === null || $until > gmdate('Y-m-d H:i:s'));
}

/** The fields of a class sent by the browser, checked. */
function class_fields(array $b): array
{
    $name = s($b, 'name', 120);
    if ($name === '') fail('cls_name', 422);
    $color = strtolower(s($b, 'color', 7));
    if (!preg_match('/^#[0-9a-f]{6}$/', $color)) $color = '#2f7a4c'; // the green of SavClasses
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
    // copy: a file of an assignment each student gets a copy of; isCopy: that copy, part of a student's work
    return ['fid' => $f['fid'], 'name' => $f['name'], 'type' => $f['type'], 'bytes' => (int)$f['bytes'], 'copy' => (bool)$f['copy'], 'isCopy' => $f['copy_of'] !== null,
        'drive' => !empty($f['drive_uid'])];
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

function out_comment(array $k, array $u, string $role, ?array $suspended = null): array
{
    // hidden: by a teacher (the students no longer see it; its author and the teachers do); suspended: by the
    // administrators (only its author sees it, with why)
    return ['id' => (int)$k['id'], 'body' => $k['body'], 'by' => (string)($k['author_name'] ?? ''), 'byId' => (int)$k['author_id'], 'picture' => null, 'at' => iso($k['created_at']),
        'private' => $k['private_for'] !== null, 'mine' => (int)$k['author_id'] === $u['id'], 'canDelete' => (int)$k['author_id'] === $u['id'] || $role === 'teacher',
        'hidden' => !empty($k['hidden_at']), 'canHide' => $role === 'teacher', 'suspended' => $suspended];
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
    $sus = cls_suspended_ids('comment', array_map(fn($k) => (int)$k['id'], $rows));
    $out = [];
    foreach ($rows as $k) {
        $own = (int)$k['author_id'] === $u['id'];
        // hidden by a teacher: out for the students but its author; suspended: out for everybody but its author
        if (!empty($k['hidden_at']) && $role !== 'teacher' && !$own) continue;
        if (isset($sus[(int)$k['id']]) && !$own) continue;
        $out[(int)$k['post_id']][] = out_comment($k, $u, $role, isset($sus[(int)$k['id']]) ? cls_suspension('comment', (int)$k['id']) : null) + ['for' => $k['private_for'] !== null ? (int)$k['private_for'] : null];
    }
    return $out;
}

function out_post(array $p, array $files = [], array $comments = [], array $extra = []): array
{
    $author = $p['author_id'] ? q('SELECT name FROM ' . t('users') . ' WHERE id = ?', [$p['author_id']])->fetchColumn() : false;
    return ['pid' => $p['pid'], 'kind' => $p['kind'], 'title' => $p['title'], 'body' => (string)$p['body'], 'topic' => $p['topic'], 'links' => links_out($p['links']),
        'files' => $files, 'due' => iso($p['due_at']), 'points' => $p['points'] === null ? null : (int)$p['points'], 'pinned' => (bool)$p['pinned'],
        'by' => $author === false ? '' : (string)$author, 'byId' => $p['author_id'] ? (int)$p['author_id'] : null, 'created' => iso($p['created_at']), 'updated' => iso($p['updated_at']),
        'comments' => $comments, 'wtype' => $p['wtype'] ?? 'assignment', 'opens' => iso($p['opens_at']), 'closes' => iso($p['closes_at']), 'force' => $p['force_state'], 'afterClose' => $p['after_close'],
        'state' => post_state($p), 'version' => (int)($p['version'] ?? 1), 'hidden' => !empty($p['hidden_at'])] + $extra;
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
        'returned' => iso($s['returned_at'] ?? null), 'late' => late($post, $s), 'updated' => iso($s['updated_at'] ?? null), 'version' => (int)($s['version'] ?? 0)];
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
    // the copies of a student (copy_of) stay with their work whatever the list says
    $old = q('SELECT * FROM ' . t('cls_files') . " WHERE $col = ? AND copy_of IS NULL", [$id])->fetchAll();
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
    // suspended by the administrators: the files of a post only to who wrote it, those of a piece of work only to its student
    if ($f['post_id'] !== null && cls_suspension('post', (int)$f['post_id']) && (int)q('SELECT author_id FROM ' . t('cls_posts') . ' WHERE id = ?', [$f['post_id']])->fetchColumn() !== $u['id']) return false;
    if ($f['sub_id'] !== null && $role === 'teacher' && cls_suspension('work', (int)$f['sub_id'])) return false;
    if ($role === 'teacher') return $f['post_id'] !== null || $f['sub_id'] !== null || (int)$f['owner_id'] === $u['id'];
    // a student: never the files of an assignment they no longer see (or not yet), their copies included
    $postId = $f['post_id'] ?? q('SELECT post_id FROM ' . t('cls_submissions') . ' WHERE id = ?', [$f['sub_id']])->fetchColumn();
    if ($postId) {
        $p = q('SELECT * FROM ' . t('cls_posts') . ' WHERE id = ?', [$postId])->fetch();
        if (!$p || post_hidden($p)) return false;
        if ($f['post_id'] !== null && cls_suspension('post', (int)$p['id']) && (int)$p['author_id'] !== $u['id']) return false;
    }
    if ($f['sub_id'] !== null) return (int)q('SELECT student_id FROM ' . t('cls_submissions') . ' WHERE id = ?', [$f['sub_id']])->fetchColumn() === $u['id'];
    if ($f['post_id'] !== null) return true;
    return (int)$f['owner_id'] === $u['id']; // loose: only who uploaded it
}

// ---------------------------------------------------------------- forms of SavForms

/**
 * The answers of the students to the forms of SavForms attached to a post as links (../savforms/#/f/<id>), read from the
 * tables of SavForms (the same database: form_forms, form_responses): only the forms of a teacher of the class, only the
 * answers of its students, matched by their account (a form that asks to sign in, one answer each, or the email of the
 * account) or by the email they wrote. student id => [{title, score, max, at}], the last answer of each. [] without SavForms.
 */
function form_scores(array $p, array $students, array $teacherIds): array
{
    $ids = [];
    foreach (links_out($p['links']) as $l) if (preg_match('#/savforms/(?:index\.html)?\#/f/([A-Za-z0-9_-]{4,32})#', (string)($l['url'] ?? ''), $m)) $ids[] = $m[1];
    $ids = array_values(array_unique($ids));
    if (!$ids || !$students || !$teacherIds) return [];
    $byMail = [];
    foreach ($students as $s) $byMail[mb_strtolower((string)$s['email'])] = (int)$s['id'];
    $sids = array_map(fn($s) => (int)$s['id'], $students);
    $out = [];
    try {
        static $bin = null; // SavForms 1.1.32+ has a trash: a form in it is left out, as its link is
        if ($bin === null) $bin = (bool)q('SHOW COLUMNS FROM ' . t('form_forms') . " LIKE 'deleted_at'")->fetch();
        $forms = q('SELECT id, title FROM ' . t('form_forms') . ' WHERE' . ($bin ? ' deleted_at IS NULL AND' : '') . ' fid IN (' . implode(',', array_fill(0, count($ids), '?')) . ') AND user_id IN (' . implode(',', array_fill(0, count($teacherIds), '?')) . ')',
            array_merge($ids, $teacherIds))->fetchAll();
        foreach ($forms as $f) {
            $rows = q('SELECT user_id, email, score, max_score, updated_at FROM ' . t('form_responses') . ' WHERE form_id = ? AND (user_id IN (' . implode(',', array_fill(0, count($sids), '?')) . ')
                OR LOWER(email) IN (' . implode(',', array_fill(0, count($byMail), '?')) . ')) ORDER BY id', array_merge([$f['id']], $sids, array_keys($byMail)))->fetchAll();
            $last = [];
            foreach ($rows as $r) {
                $sid = in_array((int)$r['user_id'], $sids, true) ? (int)$r['user_id'] : ($byMail[mb_strtolower((string)$r['email'])] ?? 0);
                if ($sid) $last[$sid] = ['title' => $f['title'], 'score' => $r['score'] === null ? null : (float)$r['score'], 'max' => $r['max_score'] === null ? null : (float)$r['max_score'], 'at' => iso($r['updated_at'])];
            }
            foreach ($last as $sid => $x) $out[$sid][] = $x;
        }
    } catch (PDOException $e) {
        return []; // SavForms never ran on this database
    }
    return $out;
}

// ---------------------------------------------------------------- a copy for each student

/**
 * The copies a student still lacks of the files of an assignment given as a copy (cls_files.copy). Each one is a file of
 * the SavDrive of the teacher who owns the original, in the folder of the class, named "<student> – <file>", part of the
 * work of the student (sub_id, copy_of) and shared with them: they change it while the assignment is open and the work is
 * not handed in, then only read it (copy_levels), as the teachers keep it. Only while the assignment is open; a copy that
 * does not fit the space of the teacher is left out (answered as how many are missing).
 */
function make_copies(array $u, array $c, array $p): int
{
    if ($p['kind'] !== 'work' || post_state($p) !== 'open') return 0;
    $src = q('SELECT * FROM ' . t('cls_files') . ' WHERE post_id = ? AND copy = 1 ORDER BY id', [$p['id']])->fetchAll();
    if (!$src) return 0;
    $s = sub_make((int)$p['id'], $u['id']);
    if ($s['state'] !== 'draft') return 0;
    $have = array_map('intval', q('SELECT copy_of FROM ' . t('cls_files') . ' WHERE sub_id = ? AND copy_of IS NOT NULL', [$s['id']])->fetchAll(PDO::FETCH_COLUMN));
    $missing = 0;
    foreach ($src as $f) {
        if (in_array((int)$f['id'], $have, true)) continue;
        $from = bytes_of($f);
        $owner = q('SELECT * FROM ' . t('users') . ' WHERE id = ?', [$f['owner_id']])->fetch();
        if ($from === null || !$owner) { $missing++; continue; } // gone from the SavDrive of the teacher
        $name = mb_substr($u['name'] . ' – ' . $f['name'], 0, 200);
        $fid = bin2hex(random_bytes(16));
        $drive = null;
        if (!empty($f['drive_uid']) && drive_ready()) {
            $drive = drive_copy($owner, $c, $from, $name, (string)$f['type'], (int)$f['bytes']);
            if ($drive === null) { $missing++; continue; }
        } else {
            if (class_bytes((int)$c['id']) + (int)$f['bytes'] > CLASS_SPACE || !@copy($from, file_dir($fid) . '/' . $fid . '.bin')) { $missing++; continue; }
        }
        q('INSERT INTO ' . t('cls_files') . ' (fid, class_id, owner_id, sub_id, name, type, bytes, drive_uid, copy_of, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)',
            [$fid, $c['id'], $owner['id'], $s['id'], $name, $f['type'], $f['bytes'], $drive, $f['id'], now_utc()]);
    }
    return $missing;
}

/** What a student may do on their copy now: write while the assignment is open and the work not handed in; read; null (hidden). */
function copy_level(array $p, ?array $s): ?string
{
    if (post_hidden($p)) return null;
    return post_state($p) === 'open' && (!$s || $s['state'] === 'draft') ? 'write' : 'read';
}

/**
 * The copies of the work of the students given as $ids (cls_submissions) brought to what they may do now in SavDrive
 * (copy_level): after a hand-in, once the assignment closes (by its time: cron/savclasses-reminders.php; by hand: api
 * cls.state), when it is taken back. Only the copies the student opened (level set) are touched.
 */
function copy_levels(array $subIds): void
{
    if (!$subIds || !drive_ready()) return;
    $rows = q('SELECT f.*, s.state, s.student_id, s.post_id FROM ' . t('cls_files') . ' f JOIN ' . t('cls_submissions') . ' s ON s.id = f.sub_id
        WHERE f.copy_of IS NOT NULL AND f.level IS NOT NULL AND f.drive_uid IS NOT NULL AND f.sub_id IN (' . implode(',', array_fill(0, count($subIds), '?')) . ')', array_values($subIds))->fetchAll();
    $posts = [];
    foreach ($rows as $f) {
        $p = $posts[(int)$f['post_id']] ??= q('SELECT * FROM ' . t('cls_posts') . ' WHERE id = ?', [$f['post_id']])->fetch();
        $want = $p ? copy_level($p, ['state' => $f['state']]) : null;
        if ($want === $f['level']) continue;
        $email = q('SELECT email FROM ' . t('users') . ' WHERE id = ?', [$f['student_id']])->fetchColumn();
        if ($email !== false) drive_level((string)$f['drive_uid'], (int)$f['owner_id'], (string)$email, $want, (int)$f['owner_id']);
        q('UPDATE ' . t('cls_files') . ' SET level = ? WHERE id = ?', [$want, $f['id']]);
    }
}

/** copy_levels for every student of an assignment. */
function post_copy_levels(int $postId): void
{
    copy_levels(array_map('intval', q('SELECT id FROM ' . t('cls_submissions') . ' WHERE post_id = ?', [$postId])->fetchAll(PDO::FETCH_COLUMN)));
}
