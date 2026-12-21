<?php
/**
 * SavClasses — JSON API.  api/index.php?r=<action>
 *
 * Accounts:     the ones of SavSchedules (same users, same session): auth.config, auth.me, auth.register, auth.login (and
 *               the routes of ../identity/identity.php), auth.resend, auth.verify, auth.logout, auth.password,
 *               auth.forgot, auth.reset, auth.profile, auth.export, auth.delete
 * Classes:      cls.home, cls.todo, cls.prefs, cls.create, cls.update, cls.archive, cls.delete, cls.code, cls.join,
 *               cls.leave, cls.member, cls.invite, cls.owner, cls.get, cls.grades, cls.poll (the revision of a class open
 *               and which teachers are on it: the page reads it again when it changed)
 * Posts:        cls.post, cls.post.delete, cls.pin, cls.comment, cls.comment.delete, cls.hide (a post or a comment hidden
 *               from the students by a teacher)
 * Together:     the settings of a class, a post and a grade carry a version: a change made from an older one is refused
 *               (cls_conflict, with the version now) and the window says somebody else changed it
 * Reports:      report.add {kind: class | post | comment | work, cid | pid | id | pid + student} (a member, about what
 *               somebody else wrote), master.reports, master.report, master.suspend (../../identity/moderation.php),
 *               cls.look (a master looks at a reported item while its report is open: logged; never the whole class)
 * Work:         cls.work, cls.submit, cls.grade, cls.remind (a reminder to who has not handed in), cls.state (opened or
 *               closed by hand, or back to its times)
 * .savcla:      cls.export (a class whole, for its file: never its people nor their work), cls.import (a .savcla becomes a
 *               new class), cls.attach (the files of the file, uploaded again, go to their post)
 * Files:        cls.file.put (POST, the bytes as the body: into the SavDrive of who sends it, lib/drive.php), cls.file (GET),
 *               cls.open (a file to open in its app of SavOffice: its id in SavDrive, shared with who opens it)
 *
 * Who may do what: lib/classes.php. Every POST of a signed-in user needs the X-CSRF-Token header (given at sign-in).
 * Every account makes classes; with CREATE_MASTERS_ONLY on (lib/bootstrap.php) only the master admins (cls_create_closed otherwise).
 *
 * SavOffice Admin: master.overview, the numbers of the app (accounts, and how many of its things: never their content),
 * for the masters (master_emails) only; Settings of /admin/ asks it.
 */

declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/include/maintenance-gate.php'; // SavOffice in maintenance: its page, before anything else

require __DIR__ . '/../lib/bootstrap.php';
require __DIR__ . '/../lib/classes.php';
require __DIR__ . '/../lib/drive.php';

header('X-Robots-Tag: noindex');
set_exception_handler(function (Throwable $e) {
    if ($e->getMessage() === 'not_installed') fail('not_installed', 503);
    if (db_in_transaction()) db()->rollBack();
    error_log('SavClasses API: ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
    send_json(['ok' => false, 'error' => 'server', 'detail' => config_value('debug', false) ? $e->getMessage() : null], 500);
});

$r = (string)($_GET['r'] ?? '');

if ($r === 'auth.config' && !credentials()) send_json(['ok' => true, 'installed' => false]);
if (!credentials()) fail('not_installed', 503);

if ($_SERVER['REQUEST_METHOD'] === 'POST' && $r !== 'cls.file.put' && stripos((string)($_SERVER['CONTENT_TYPE'] ?? ''), 'application/json') !== 0) fail('bad_request', 415);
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


// ---------- SavAccount: signing in and joining an account that already exists ----------

require dirname(__DIR__, 2) . '/identity/identity.php';

/** The language of the messages of the sign-in: the app sends it with every request. */
function identity_lang(): string
{
    $h = strtolower((string)($_SERVER['HTTP_X_LANG'] ?? ($_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? '')));
    return strpos($h, 'it') === 0 ? 'it' : 'en';
}

identity_setup([
    'name' => 'SavClasses', 'cookie' => 'savclasses', 'lang' => fn() => identity_lang(),
    'fail' => function (string $code, int $http): void {
        fail($code, $http);
    },
    'accepted' => fn(array $b) => !empty($b['acceptTerms']),
    'create' => fn(array $who, array $b) => new_user($who['name'] ?: explode('@', $who['email'])[0], $who['email'], '', null, ui_lang($b)),
    'writer' => fn() => writer(),
]);
identity_route($r);

// the people put in a class from a time to come join it, who was in one until a time leaves it (lib/classes.php)
cls_tick();

// Reports of the members (a class, a post, a comment, a piece of work of somebody else) and their review by the masters:
// the same routes in every app. A suspended class opens only for its owner; a suspended post, comment or piece of work
// only for who wrote it, who reads why
require_once dirname(__DIR__, 2) . '/identity/moderation.php';
mod_setup('savclasses', 'cls_');
mod_route($r, [
    'kinds' => ['class', 'post', 'comment', 'work'],
    'find' => function (array $b, ?array $u): ?array {
        if (!$u) return null; // only a member, signed in
        $kind = (string)($b['kind'] ?? '');
        if ($kind === 'class') {
            [$c] = need_class($u, (string)($b['cid'] ?? ''));
            $owner = owner_of($c);
            return $owner === $u['id'] ? null : ['kind' => 'class', 'id' => (int)$c['id'], 'token' => null, 'owner_id' => $owner ?: null];
        }
        if ($kind === 'comment') {
            $k = q('SELECT k.*, p.pid FROM ' . t('cls_comments') . ' k JOIN ' . t('cls_posts') . ' p ON p.id = k.post_id WHERE k.id = ?', [(int)($b['id'] ?? 0)])->fetch();
            if (!$k || (int)$k['author_id'] === $u['id']) return null;
            [, , $role] = need_post($u, $k['pid']);
            // a private comment: only the two sides of it see it
            if ($k['private_for'] !== null && $role !== 'teacher' && (int)$k['private_for'] !== $u['id']) return null;
            if (!empty($k['hidden_at']) && $role !== 'teacher') return null;
            return ['kind' => 'comment', 'id' => (int)$k['id'], 'token' => null, 'owner_id' => (int)$k['author_id']];
        }
        [$p, , $role] = need_post($u, (string)($b['pid'] ?? ''));
        if ($kind === 'work') {
            // the work of a student: only its teachers see it
            if ($role !== 'teacher' || $p['kind'] !== 'work') return null;
            $s = sub_row((int)$p['id'], (int)($b['student'] ?? 0));
            return $s && $s['state'] !== 'draft' ? ['kind' => 'work', 'id' => (int)$s['id'], 'token' => null, 'owner_id' => (int)$s['student_id']] : null;
        }
        if ($kind !== 'post' || (int)$p['author_id'] === $u['id']) return null;
        return ['kind' => 'post', 'id' => (int)$p['id'], 'token' => null, 'owner_id' => $p['author_id'] !== null ? (int)$p['author_id'] : null];
    },
    'describe' => function (array $x): ?array {
        $look = '/savclasses/#/look/' . (int)$x['id'];
        $id = (int)$x['content_id'];
        if ($x['content_kind'] === 'class') {
            $c = q('SELECT name, section FROM ' . t('cls_classes') . ' WHERE id = ?', [$id])->fetch();
            return $c ? ['title' => trim($c['name'] . ($c['section'] !== '' ? ' – ' . $c['section'] : '')), 'look' => $look] : null;
        }
        if ($x['content_kind'] === 'post') {
            $p = q('SELECT p.title, p.body, p.kind, c.name FROM ' . t('cls_posts') . ' p JOIN ' . t('cls_classes') . ' c ON c.id = p.class_id WHERE p.id = ?', [$id])->fetch();
            return $p ? ['title' => ($p['title'] !== '' ? $p['title'] : mb_substr(trim((string)$p['body']), 0, 60)) . ' · ' . $p['name'], 'look' => $look] : null;
        }
        if ($x['content_kind'] === 'comment') {
            $k = q('SELECT k.body, c.name FROM ' . t('cls_comments') . ' k JOIN ' . t('cls_posts') . ' p ON p.id = k.post_id JOIN ' . t('cls_classes') . ' c ON c.id = p.class_id WHERE k.id = ?', [$id])->fetch();
            return $k ? ['title' => '“' . mb_substr(trim((string)$k['body']), 0, 60) . '” · ' . $k['name'], 'look' => $look] : null;
        }
        $s = q('SELECT p.title, c.name FROM ' . t('cls_submissions') . ' s JOIN ' . t('cls_posts') . ' p ON p.id = s.post_id JOIN ' . t('cls_classes') . ' c ON c.id = p.class_id WHERE s.id = ?', [$id])->fetch();
        return $s ? ['title' => $s['title'] . ' · ' . $s['name'], 'look' => $look] : null;
    },
    'owner' => function (string $k, int $id): ?int {
        $sql = ['class' => 'SELECT COALESCE(owner_id, 0) FROM ' . t('cls_classes') . ' WHERE id = ?', 'post' => 'SELECT COALESCE(author_id, 0) FROM ' . t('cls_posts') . ' WHERE id = ?',
            'comment' => 'SELECT author_id FROM ' . t('cls_comments') . ' WHERE id = ?', 'work' => 'SELECT student_id FROM ' . t('cls_submissions') . ' WHERE id = ?'][$k] ?? null;
        $o = $sql ? q($sql, [$id])->fetchColumn() : false;
        return $o !== false ? (int)$o : null;
    },
]);

// ---------- classes: what the routes share ----------

/** Everything SavClasses keeps of an account (the export of its data): its classes, what it wrote, its work. */
function export_of(array $u): array
{
    $classes = q('SELECT c.*, m.role FROM ' . t('cls_members') . ' m JOIN ' . t('cls_classes') . ' c ON c.id = m.class_id WHERE m.user_id = ? ORDER BY c.created_at', [$u['id']])->fetchAll();
    $posts = q('SELECT p.*, c.name AS class_name FROM ' . t('cls_posts') . ' p JOIN ' . t('cls_classes') . ' c ON c.id = p.class_id WHERE p.author_id = ? ORDER BY p.created_at', [$u['id']])->fetchAll();
    $subs = q('SELECT s.*, p.title, c.name AS class_name FROM ' . t('cls_submissions') . ' s JOIN ' . t('cls_posts') . ' p ON p.id = s.post_id JOIN ' . t('cls_classes') . ' c ON c.id = p.class_id WHERE s.student_id = ? ORDER BY s.id', [$u['id']])->fetchAll();
    $comments = q('SELECT k.body, k.created_at, k.private_for, p.title, c.name AS class_name FROM ' . t('cls_comments') . ' k JOIN ' . t('cls_posts') . ' p ON p.id = k.post_id JOIN ' . t('cls_classes') . ' c ON c.id = p.class_id WHERE k.author_id = ? ORDER BY k.id', [$u['id']])->fetchAll();
    return [
        'classes' => array_map(fn($c) => ['name' => $c['name'], 'section' => $c['section'], 'subject' => $c['subject'], 'role' => $c['role'], 'owner' => is_owner($c, $u['id']), 'created' => iso($c['created_at'])], $classes),
        'posts' => array_map(fn($p) => ['class' => $p['class_name'], 'kind' => $p['kind'], 'title' => $p['title'], 'body' => (string)$p['body'], 'links' => links_out($p['links']), 'due' => iso($p['due_at']), 'points' => $p['points'], 'created' => iso($p['created_at'])], $posts),
        'work' => array_map(fn($s) => ['class' => $s['class_name'], 'assignment' => $s['title'], 'state' => $s['state'], 'text' => (string)$s['text'], 'links' => links_out($s['links']), 'handed' => iso($s['handed_at']), 'grade' => $s['returned_at'] ? grade_out($s['grade']) : null, 'feedback' => $s['returned_at'] ? (string)$s['feedback'] : ''], $subs),
        'comments' => array_map(fn($k) => ['class' => $k['class_name'], 'post' => $k['title'], 'body' => $k['body'], 'private' => $k['private_for'] !== null, 'at' => iso($k['created_at'])], $comments),
    ];
}

/** The classes of an account, for its home: with the number of students and, for a student, the work still to hand in. */
function home_of(array $u): array
{
    $rows = q('SELECT c.*, m.role FROM ' . t('cls_members') . ' m JOIN ' . t('cls_classes') . ' c ON c.id = m.class_id WHERE m.user_id = ? AND (m.ends_at IS NULL OR m.ends_at > UTC_TIMESTAMP()) ORDER BY c.archived_at IS NOT NULL, c.name', [$u['id']])->fetchAll();
    $out = [];
    $sus = cls_suspended_ids('class', array_map(fn($c) => (int)$c['id'], $rows));
    foreach ($rows as $c) {
        // a class suspended by the administrators: only its owner still finds it (and reads why)
        $mine = is_owner($c, $u['id']);
        if (isset($sus[(int)$c['id']]) && !$mine) continue;
        $students = (int)q('SELECT COUNT(*) FROM ' . t('cls_members') . " WHERE class_id = ? AND role = 'student' AND (ends_at IS NULL OR ends_at > UTC_TIMESTAMP())", [$c['id']])->fetchColumn();
        $extra = ['students' => $students, 'mine' => $mine, 'suspended' => isset($sus[(int)$c['id']]) ? cls_suspension('class', (int)$c['id']) : null];
        if ($c['role'] === 'student') {
            // the next assignments not handed in yet (with or without a due date), at most 3
            $next = q('SELECT p.pid, p.title, p.due_at FROM ' . t('cls_posts') . ' p LEFT JOIN ' . t('cls_submissions') . " s ON s.post_id = p.id AND s.student_id = ?
                WHERE p.class_id = ? AND p.kind = 'work' AND (s.id IS NULL OR s.state = 'draft') AND (p.due_at IS NULL OR p.due_at > ?) AND " . shown_sql('p') . " ORDER BY p.due_at IS NULL, p.due_at LIMIT 3", [$u['id'], $c['id'], gmdate('Y-m-d H:i:s', time() - 86400)])->fetchAll();
            $extra['next'] = array_map(fn($p) => ['pid' => $p['pid'], 'title' => $p['title'], 'due' => iso($p['due_at'])], $next);
        } else {
            $extra['toReview'] = (int)q('SELECT COUNT(*) FROM ' . t('cls_submissions') . ' s JOIN ' . t('cls_posts') . " p ON p.id = s.post_id WHERE p.class_id = ? AND s.state = 'handed_in'", [$c['id']])->fetchColumn();
        }
        $out[] = out_class($c, $c['role'], $extra);
    }
    return $out;
}

/** A post of kind work as one line of the list of things to do (or to review), with its class. */
function todo_of(array $u): array
{
    $rows = q('SELECT p.*, c.cid, c.name AS class_name, c.color, m.role, s.state, s.grade, s.handed_at, s.returned_at FROM ' . t('cls_posts') . ' p
        JOIN ' . t('cls_classes') . ' c ON c.id = p.class_id JOIN ' . t('cls_members') . ' m ON m.class_id = c.id AND m.user_id = ?
        LEFT JOIN ' . t('cls_submissions') . " s ON s.post_id = p.id AND s.student_id = ?
        WHERE p.kind = 'work' AND c.archived_at IS NULL AND (m.role = 'teacher' OR " . shown_sql('p') . ") ORDER BY p.due_at IS NULL, p.due_at, p.created_at DESC LIMIT 2000", [$u['id'], $u['id']])->fetchAll();
    $out = [];
    foreach ($rows as $p) {
        $x = ['pid' => $p['pid'], 'cid' => $p['cid'], 'class' => $p['class_name'], 'color' => $p['color'], 'title' => $p['title'], 'due' => iso($p['due_at']),
            'points' => $p['points'] === null ? null : (int)$p['points'], 'role' => $p['role'], 'created' => iso($p['created_at']), 'postState' => post_state($p), 'wtype' => $p['wtype']];
        if ($p['role'] === 'student') {
            $sub = $p['state'] ? ['state' => $p['state'], 'handed_at' => $p['handed_at']] : null;
            $x += ['state' => $p['state'] ?: 'draft', 'grade' => $p['returned_at'] ? grade_out($p['grade']) : null, 'late' => late($p, $sub)];
        } else {
            $c = q('SELECT SUM(state = \'handed_in\') AS handed, SUM(state = \'returned\') AS back FROM ' . t('cls_submissions') . ' WHERE post_id = ?', [$p['id']])->fetch();
            $x += ['handed' => (int)$c['handed'], 'returned' => (int)$c['back'], 'students' => (int)q('SELECT COUNT(*) FROM ' . t('cls_members') . " WHERE class_id = ? AND role = 'student'", [$p['class_id']])->fetchColumn()];
        }
        $out[] = $x;
    }
    return $out;
}

/** The counts of an assignment for its teachers: handed in, returned, students. */
function work_counts(int $postId, int $classId): array
{
    $c = q('SELECT SUM(state = \'handed_in\') AS handed, SUM(state = \'returned\') AS back FROM ' . t('cls_submissions') . ' WHERE post_id = ?', [$postId])->fetch();
    return ['handed' => (int)$c['handed'], 'returned' => (int)$c['back'], 'students' => (int)q('SELECT COUNT(*) FROM ' . t('cls_members') . " WHERE class_id = ? AND role = 'student' AND (ends_at IS NULL OR ends_at > UTC_TIMESTAMP())", [$classId])->fetchColumn()];
}

/** A class as its page needs it: the class, its people, its posts with files and comments, and for each assignment the work of who asks (a student) or the counts (a teacher). */
function class_page(array $u, array $c, string $role): array
{
    $teacher = $role === 'teacher';
    $posts = q('SELECT * FROM ' . t('cls_posts') . ' WHERE class_id = ? ORDER BY pinned DESC, created_at DESC LIMIT ' . MAX_POSTS, [$c['id']])->fetchAll();
    if (!$teacher) $posts = array_values(array_filter($posts, fn($p) => !post_hidden($p))); // not open yet, closed and hidden, or hidden by a teacher
    // suspended by the administrators: only who wrote it still sees it, with why
    $sus = cls_suspended_ids('post', array_map(fn($p) => (int)$p['id'], $posts));
    $posts = array_values(array_filter($posts, fn($p) => !isset($sus[(int)$p['id']]) || (int)$p['author_id'] === $u['id']));
    $ids = array_map(fn($p) => (int)$p['id'], $posts);
    $files = files_by('post_id', $ids);
    $comments = comments_of($ids, $u, $role, false);
    $mine = [];
    if (!$teacher && $ids) {
        foreach (q('SELECT * FROM ' . t('cls_submissions') . ' WHERE student_id = ? AND post_id IN (' . implode(',', array_fill(0, count($ids), '?')) . ')', array_merge([$u['id']], $ids))->fetchAll() as $s) $mine[(int)$s['post_id']] = $s;
    }
    $out = [];
    foreach ($posts as $p) {
        $extra = [];
        if ($p['kind'] === 'work') {
            if ($teacher) $extra['counts'] = work_counts((int)$p['id'], (int)$c['id']);
            else {
                $s = for_student($mine[(int)$p['id']] ?? null);
                $extra['mine'] = ['state' => $s ? $s['state'] : 'draft', 'grade' => $s ? grade_out($s['grade']) : null, 'late' => late($p, $s)];
            }
        }
        if (isset($sus[(int)$p['id']])) $extra['suspended'] = cls_suspension('post', (int)$p['id']);
        $out[] = out_post($p, $files[(int)$p['id']] ?? [], $comments[(int)$p['id']] ?? [], $extra);
    }
    $people = array_map(fn($p) => out_person($p, $teacher), people_of((int)$c['id']));
    // the people put in it from a time to come (its teachers see them, «Scheduled»)
    $waiting = $teacher ? array_map(fn($x) => ['id' => (int)$x['user_id'], 'name' => (string)$x['name'], 'email' => (string)$x['email'], 'role' => $x['role'], 'starts' => iso($x['starts_at']),
        'ends' => iso($x['ends_at']), 'notify' => (bool)$x['notify'], 'picture' => function_exists('ident_picture') ? ident_picture($x) : null],
        q('SELECT u.*, i.user_id, i.role, i.starts_at, i.ends_at, i.notify FROM ' . t('cls_invites') . ' i JOIN ' . t('users') . ' u ON u.id = i.user_id WHERE i.class_id = ? ORDER BY i.starts_at', [$c['id']])->fetchAll()) : [];
    $topics = array_values(array_unique(array_filter(array_map(fn($p) => $p['topic'], $posts))));
    sort($topics, SORT_NATURAL | SORT_FLAG_CASE);
    $mine = is_owner($c, $u['id']);
    return ['class' => out_class($c, $role, ['mine' => $mine, 'suspended' => $mine ? cls_suspension('class', (int)$c['id']) : null]), 'people' => $people, 'waiting' => $waiting, 'posts' => $out, 'topics' => $topics,
        'space' => $teacher ? ['used' => class_bytes((int)$c['id']), 'total' => CLASS_SPACE] : null];
}

/** An assignment as its page needs it: for a teacher the work of every student, for a student their own. */
function work_page(array $u, array $p, array $c, string $role): array
{
    $files = files_by('post_id', [(int)$p['id']]);
    $post = out_post($p, $files[(int)$p['id']] ?? [], comments_of([(int)$p['id']], $u, $role, false)[(int)$p['id']] ?? [], ['suspended' => cls_suspension('post', (int)$p['id'])]);
    $private = comments_of([(int)$p['id']], $u, $role, true)[(int)$p['id']] ?? [];
    $out = ['class' => out_class($c, $role, ['mine' => is_owner($c, $u['id'])]), 'post' => $post];
    if ($role === 'teacher') {
        $subs = [];
        foreach (q('SELECT * FROM ' . t('cls_submissions') . ' WHERE post_id = ?', [$p['id']])->fetchAll() as $s) $subs[(int)$s['student_id']] = $s;
        $sfiles = files_by('sub_id', array_map(fn($s) => (int)$s['id'], array_values($subs)));
        $rows = [];
        $studs = people_of((int)$c['id'], 'student');
        // the answers to the forms of SavForms attached to it (a quiz: its score), by student
        $quiz = form_scores($p, $studs, array_map(fn($x) => (int)$x['id'], people_of((int)$c['id'], 'teacher')));
        $sus = cls_suspended_ids('work', array_map(fn($s) => (int)$s['id'], array_values($subs)));
        foreach ($studs as $st) {
            $s = $subs[(int)$st['id']] ?? null;
            $talk = array_values(array_filter($private, fn($k) => $k['for'] === (int)$st['id']));
            $row = ['student' => out_person($st, true)] + out_sub($s, $p, $s ? ($sfiles[(int)$s['id']] ?? []) : []) + ['talk' => $talk, 'quiz' => $quiz[(int)$st['id']] ?? []];
            // suspended by the administrators: its teachers no longer see what it holds
            if ($s && isset($sus[(int)$s['id']])) $row = ['text' => '', 'links' => [], 'files' => [], 'suspended' => true] + $row;
            $rows[] = $row;
        }
        $out['work'] = $rows;
        $out['counts'] = work_counts((int)$p['id'], (int)$c['id']);
    } else {
        // the copies of the files given as a copy, made the first time the student opens it (while it is open)
        $missing = make_copies($u, $c, $p);
        $s = for_student(sub_row((int)$p['id'], $u['id']));
        $out['copyMissing'] = $missing;
        $out['mine'] = out_sub($s, $p, $s ? (files_by('sub_id', [(int)$s['id']])[(int)$s['id']] ?? []) : []) + ['talk' => $private, 'suspended' => $s ? cls_suspension('work', (int)$s['id']) : null];
    }
    return $out;
}

/** The register of a class: its students, its graded assignments (oldest first) and every grade and state. */
function grades_page(array $c): array
{
    $works = q('SELECT * FROM ' . t('cls_posts') . " WHERE class_id = ? AND kind = 'work' ORDER BY COALESCE(due_at, created_at), id", [$c['id']])->fetchAll();
    $students = people_of((int)$c['id'], 'student');
    $cells = [];
    if ($works) {
        $ids = array_map(fn($w) => (int)$w['id'], $works);
        foreach (q('SELECT * FROM ' . t('cls_submissions') . ' WHERE post_id IN (' . implode(',', array_fill(0, count($ids), '?')) . ')', $ids)->fetchAll() as $s) $cells[(int)$s['student_id']][(int)$s['post_id']] = $s;
    }
    $wmap = [];
    foreach ($works as $w) $wmap[(int)$w['id']] = $w;
    return [
        'works' => array_map(fn($w) => ['pid' => $w['pid'], 'title' => $w['title'], 'due' => iso($w['due_at']), 'points' => $w['points'] === null ? null : (int)$w['points'], 'topic' => $w['topic'], 'wtype' => $w['wtype']], $works),
        'students' => array_map(function ($st) use ($works, $cells) {
            $row = [];
            foreach ($works as $w) {
                $s = $cells[(int)$st['id']][(int)$w['id']] ?? null;
                $row[$w['pid']] = ['state' => $s ? $s['state'] : 'draft', 'grade' => $s ? grade_out($s['grade']) : null, 'late' => late($w, $s), 'returned' => (bool)($s['returned_at'] ?? null)];
            }
            return ['student' => out_person($st, true), 'cells' => $row];
        }, $students),
    ];
}

/**
 * The email of a private comment on an assignment: written by a teacher, to the student; written by the student, to
 * the teachers of the class (prefs.talk false: not wanted).
 */
function notify_talk(array $c, array $p, array $by, string $role, int $student, string $text): void
{
    $to = $role === 'teacher'
        ? q('SELECT * FROM ' . t('users') . ' WHERE id = ?', [$student])->fetchAll()
        : array_values(array_filter(people_of((int)$c['id'], 'teacher'), fn($x) => (int)$x['id'] !== (int)$by['id']));
    $url = app_url() . '#/w/' . $p['pid'] . ($role === 'teacher' ? '' : '/' . $student);
    class_mail($to, fn(array $T) => [fill($T['talk_subject'], ['title' => $p['title']]), $T['talk_title'],
        [fill($T[$role === 'teacher' ? 'talk_by_teacher' : 'talk_by_student'], ['by' => $by['name'], 'title' => $p['title'], 'class' => $c['name']]), mb_substr($text, 0, 1200)], $url, $T['talk_button']], 'talk');
}

/** The email to who was put in a class by one of its teachers (cls.invite). */
function notify_added(array $c, array $p, array $by, string $as): void
{
    $url = app_url() . '#/c/' . $c['cid'];
    class_mail([$p], fn(array $T) => [fill($T['added_subject'], ['class' => $c['name']]), $T['added_title'], [fill($T['added_' . $as], ['class' => $c['name'], 'by' => $by['name']])], $url, $T['added_button']]);
}

// ---------- the bytes of a file, sent ----------

function send_file(array $f, bool $download): void
{
    $path = bytes_of($f);
    if ($path === null) fail('cls_file_gone', 404); // put in the trash or deleted in SavDrive by its owner
    $type = (string)$f['type'];
    // only pictures, PDFs, audio, video and plain text open in the page; everything else is downloaded
    $inline = !$download && preg_match('#^(image/(png|jpeg|gif|webp)|application/pdf|audio/[a-z0-9.+-]+|video/(mp4|webm|ogg)|text/plain)$#', $type);
    header('Content-Type: ' . ($inline ? $type : 'application/octet-stream'));
    header('Content-Length: ' . filesize($path));
    header('X-Content-Type-Options: nosniff');
    header("Content-Security-Policy: default-src 'none'; img-src 'self'; media-src 'self'; style-src 'unsafe-inline'; sandbox");
    header('Cache-Control: private, max-age=3600');
    $name = str_replace(['"', "\r", "\n", '\\'], '', (string)$f['name']);
    header('Content-Disposition: ' . ($inline ? 'inline' : 'attachment') . '; filename="' . preg_replace('/[^\x20-\x7e]/', '_', $name) . '"; filename*=UTF-8\'\'' . rawurlencode($name));
    readfile($path);
    exit;
}

switch ($r) {

    // ================================================================ SavOffice Admin

    case 'master.overview':
        // the numbers of the app for SavOffice Admin (Settings), only for the masters (master_emails): counts, never the content
        if (!is_master(require_user())) fail('forbidden', 403);
        send_json(['ok' => true] + admin_numbers(['users' => 'cls_profiles', 'classes' => 'cls_classes', 'members' => 'cls_members', 'posts' => 'cls_posts', 'work' => 'cls_submissions', 'files' => 'cls_files']) + ['reports' => mod_open_count()]);

    // ================================================================ accounts

    case 'auth.config':
        send_json(['ok' => true, 'installed' => true, 'savAccount' => sav_enabled(), 'mailReady' => mail_settings() !== null, 'createMastersOnly' => CREATE_MASTERS_ONLY]);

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
        // Everything SavClasses keeps of the account, as one JSON file (the files themselves are downloaded from the classes)
        $u = reader();
        header('Content-Disposition: attachment; filename="savclasses-data.json"');
        send_json(['app' => 'SavClasses', 'exported' => gmdate('c'), 'account' => ['name' => $u['name'], 'email' => $u['email'], 'created' => iso($u['created_at'])],
            'prefs' => profile_prefs(profile($u))] + export_of($u));

    case 'auth.delete':
        $u = writer(true);
        $b = body();
        $row = user_row($u['id']);
        if ($row['password_hash'] !== '' && !password_verify((string)($b['password'] ?? ''), $row['password_hash'])) fail('bad_password', 422);
        db()->prepare('DELETE FROM ' . t('users') . ' WHERE id = ?')->execute([$u['id']]);
        set_auth_cookie('', time() - 3600);
        send_json(['ok' => true]);

    // ================================================================ classes

    case 'cls.home':
        // The classes of the account (as a teacher and as a student), its settings, and whether it may make classes
        $u = reader();
        sweep_files();
        send_json(['ok' => true, 'classes' => home_of($u), 'prefs' => (object)profile_prefs(profile($u)), 'canCreate' => can_create($u)]);

    case 'cls.todo':
        // Every assignment of the classes not archived: for a student its state, for a teacher how many handed in
        $u = reader();
        send_json(['ok' => true, 'items' => todo_of($u)]);

    case 'cls.prefs':
        // Settings of SavClasses (emails, look): read by the app; "mail": false stops the emails of the classes
        $u = writer();
        profile($u);
        $p = json_out((object)(is_array(body()['prefs'] ?? null) ? body()['prefs'] : []));
        if (strlen($p) > 16000) fail('bad_request', 413);
        q('UPDATE ' . t('cls_profiles') . ' SET prefs = ? WHERE user_id = ?', [$p, $u['id']]);
        send_json(['ok' => true]);

    case 'cls.create':
        // {name, section, subject, room, descr, color}: a new class, with its code; who makes it is its first teacher
        $u = writer();
        if (!can_create($u)) fail('cls_create_closed', 403);
        if ((int)q('SELECT COUNT(*) FROM ' . t('cls_classes') . ' WHERE owner_id = ?', [$u['id']])->fetchColumn() >= MAX_CLASSES) fail('cls_too_many', 409);
        if ((int)q('SELECT COUNT(*) FROM ' . t('cls_members') . ' WHERE user_id = ?', [$u['id']])->fetchColumn() >= MAX_JOINED) fail('cls_too_many', 409);
        $f = class_fields(body());
        $cid = rid(12);
        db()->beginTransaction();
        q('INSERT INTO ' . t('cls_classes') . ' (cid, owner_id, name, section, subject, room, descr, color, code, tcode, joining, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,1,?,?)',
            [$cid, $u['id'], $f['name'], $f['section'], $f['subject'], $f['room'], $f['descr'], $f['color'], new_code(), new_code(), now_utc(), now_utc()]);
        q('INSERT INTO ' . t('cls_members') . ' (class_id, user_id, role, joined_at) VALUES (?,?,\'teacher\',?)', [(int)db()->lastInsertId(), $u['id'], now_utc()]);
        db()->commit();
        profile($u);
        send_json(['ok' => true, 'cid' => $cid]);

    case 'cls.export':
        // ?cid=: a class as its .savcla keeps it (assets/files.js): the class and every post with its links, files (to be
        // fetched by the page), times and kind. Never its people, their work, grades or comments. Its teachers
        $u = reader();
        [$c] = need_class($u, (string)($_GET['cid'] ?? ''), true);
        $posts = q('SELECT * FROM ' . t('cls_posts') . ' WHERE class_id = ? ORDER BY created_at, id', [$c['id']])->fetchAll();
        $files = files_by('post_id', array_map(fn($p) => (int)$p['id'], $posts));
        send_json(['ok' => true, 'class' => ['name' => $c['name'], 'section' => $c['section'], 'subject' => $c['subject'], 'room' => $c['room'], 'descr' => (string)$c['descr'], 'color' => $c['color']],
            'posts' => array_map(fn($p) => ['kind' => $p['kind'], 'wtype' => $p['wtype'], 'title' => $p['title'], 'body' => (string)$p['body'], 'topic' => $p['topic'], 'links' => links_out($p['links']),
                'due' => iso($p['due_at']), 'points' => $p['points'] === null ? null : (int)$p['points'], 'pinned' => (bool)$p['pinned'], 'opens' => iso($p['opens_at']), 'closes' => iso($p['closes_at']),
                'afterClose' => $p['after_close'], 'created' => iso($p['created_at']),
                'files' => array_map(fn($f) => ['fid' => $f['fid'], 'name' => $f['name'], 'type' => $f['type'], 'bytes' => $f['bytes'], 'copy' => $f['copy']], $files[(int)$p['id']] ?? [])], $posts)]);

    case 'cls.import':
        // {class, posts}: a .savcla opened, as a new class of who opens it (its first teacher, with new codes): its posts as
        // they were (kind, texts, links, due moments, points, times), no email to anybody; the files follow (cls.attach).
        // Answers {cid, pids} (the pid of each post, in the order of the file)
        $u = writer();
        if (!can_create($u)) fail('cls_create_closed', 403);
        if ((int)q('SELECT COUNT(*) FROM ' . t('cls_classes') . ' WHERE owner_id = ?', [$u['id']])->fetchColumn() >= MAX_CLASSES) fail('cls_too_many', 409);
        if ((int)q('SELECT COUNT(*) FROM ' . t('cls_members') . ' WHERE user_id = ?', [$u['id']])->fetchColumn() >= MAX_JOINED) fail('cls_too_many', 409);
        $b = body();
        $f = class_fields(is_array($b['class'] ?? null) ? $b['class'] : []);
        $in = array_slice(array_values(array_filter(is_array($b['posts'] ?? null) ? $b['posts'] : [], 'is_array')), 0, MAX_POSTS);
        $cid = rid(12);
        db()->beginTransaction();
        q('INSERT INTO ' . t('cls_classes') . ' (cid, owner_id, name, section, subject, room, descr, color, code, tcode, joining, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,1,?,?)',
            [$cid, $u['id'], $f['name'], $f['section'], $f['subject'], $f['room'], $f['descr'], $f['color'], new_code(), new_code(), now_utc(), now_utc()]);
        $classId = (int)db()->lastInsertId();
        q('INSERT INTO ' . t('cls_members') . ' (class_id, user_id, role, joined_at) VALUES (?,?,\'teacher\',?)', [$classId, $u['id'], now_utc()]);
        $pids = [];
        $n = 0;
        foreach ($in as $x) {
            $kind = in_array($x['kind'] ?? '', ['post', 'work', 'material'], true) ? $x['kind'] : 'post';
            $title = $kind === 'post' ? '' : s($x, 'title', 200);
            $text = multiline($x, 'body', 60000);
            if ($kind !== 'post' && $title === '') $title = '…';
            if ($kind === 'post' && trim($text) === '' && empty($x['links']) && empty($x['files'])) { $pids[] = null; continue; }
            $work = $kind === 'work';
            $points = $work && isset($x['points']) && is_numeric($x['points']) ? max(1, min(1000, (int)$x['points'])) : null;
            $opens = $work ? utc_of($x['opens'] ?? null) : null;
            $closes = $work ? utc_of($x['closes'] ?? null) : null;
            if ($opens && $closes && $closes <= $opens) $closes = null;
            // a due moment already past (or within the day): no reminder for it; a later one gets its reminder as usual
            $due = $work ? utc_of($x['due'] ?? null) : null;
            $reminded = $due !== null && $due <= gmdate('Y-m-d H:i:s', time() + 86400) ? now_utc() : null;
            // the order of the file stays: each post a second after the one before
            $at = gmdate('Y-m-d H:i:s', time() - count($in) + $n++);
            $pid = rid(12);
            q('INSERT INTO ' . t('cls_posts') . ' (pid, class_id, author_id, kind, title, body, topic, links, due_at, points, pinned, wtype, opens_at, closes_at, after_close, reminded_at, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
                [$pid, $classId, $u['id'], $kind, $title, $text, $kind === 'post' ? '' : s($x, 'topic', 80), json_out(links_of($x['links'] ?? [])), $due, $points,
                 $kind === 'post' && !empty($x['pinned']) ? 1 : 0, $work && in_array($x['wtype'] ?? null, WORK_TYPES, true) ? $x['wtype'] : 'assignment', $opens, $closes,
                 ($x['afterClose'] ?? '') === 'hidden' ? 'hidden' : 'readonly', $reminded, $at, $at]);
            $pids[] = $pid;
        }
        db()->commit();
        profile($u);
        send_json(['ok' => true, 'cid' => $cid, 'pids' => $pids]);

    case 'cls.attach':
        // {pid, files, copies}: files uploaded by its teacher (still loose) attached to a post, the ones of copies given as a
        // copy to each student: the files of a .savcla opened (cls.import). The files already there stay
        $u = writer();
        $b = body();
        [$p, $c] = need_post($u, $b['pid'] ?? '', true, true);
        $list = array_values(array_filter(array_slice(is_array($b['files'] ?? null) ? $b['files'] : [], 0, MAX_FILES), fn($f) => is_string($f) && preg_match('/^[a-f0-9]{32}$/', $f)));
        if ($list) q('UPDATE ' . t('cls_files') . ' SET post_id = ? WHERE class_id = ? AND owner_id = ? AND post_id IS NULL AND sub_id IS NULL AND fid IN (' . implode(',', array_fill(0, count($list), '?')) . ')', array_merge([$p['id'], $c['id'], $u['id']], $list));
        $copies = $p['kind'] === 'work' ? array_values(array_intersect($list, is_array($b['copies'] ?? null) ? $b['copies'] : [])) : [];
        if ($copies) q('UPDATE ' . t('cls_files') . ' SET copy = 1 WHERE post_id = ? AND fid IN (' . implode(',', array_fill(0, count($copies), '?')) . ')', array_merge([$p['id']], $copies));
        touch_class((int)$c['id']);
        send_json(['ok' => true]);

    case 'cls.update':
        // {cid, version, name, section, subject, room, descr, color}: its teachers. version: the settings as they were
        // read; another teacher changed them since: refused (cls_conflict), the window says so
        $u = writer();
        [$c] = need_class($u, body()['cid'] ?? '', true, true);
        $f = class_fields(body());
        $v = save_versioned('cls_classes', 'name = ?, section = ?, subject = ?, room = ?, descr = ?, color = ?, updated_at = ?',
            [$f['name'], $f['section'], $f['subject'], $f['room'], $f['descr'], $f['color'], now_utc()], (int)$c['id'], body()['version'] ?? null);
        touch_class((int)$c['id']);
        send_json(['ok' => true, 'version' => $v]);

    case 'cls.archive':
        // {cid, on}: archived (read-only, out of the list) or back; only its owner
        $u = writer();
        [$c] = need_class($u, body()['cid'] ?? '', true);
        if (!is_owner($c, $u['id'])) fail('cls_owner_only', 403);
        q('UPDATE ' . t('cls_classes') . ' SET archived_at = ?, updated_at = ? WHERE id = ?', [!empty(body()['on']) ? now_utc() : null, now_utc(), $c['id']]);
        touch_class((int)$c['id']);
        send_json(['ok' => true]);

    case 'cls.delete':
        // {cid}: the class deleted for good, with everything in it (posts, work, grades); only its owner. The files in
        // SavDrive stay with who uploaded them
        $u = writer();
        [$c] = need_class($u, body()['cid'] ?? '', true);
        if (!is_owner($c, $u['id'])) fail('cls_owner_only', 403);
        $files = q('SELECT * FROM ' . t('cls_files') . ' WHERE class_id = ?', [$c['id']])->fetchAll();
        q('DELETE FROM ' . t('cls_classes') . ' WHERE id = ?', [$c['id']]);
        foreach ($files as $f) if (empty($f['drive_uid'])) @unlink(file_path((string)$f['fid']));
        send_json(['ok' => true]);

    case 'cls.code':
        // {cid, op: new|on|off|tnew|ton|toff|until, which, until}: a new code (link) for the students (the old one stops
        // working), that code switched on or off; the same for the code of the teachers (tnew, ton, toff); until: the code
        // of the students (which: code) or of the teachers (which: tcode) working until a time (until: ISO; empty: always,
        // and switched on). Its teachers
        $u = writer();
        $b = body();
        [$c] = need_class($u, $b['cid'] ?? '', true, true);
        $op = (string)($b['op'] ?? '');
        if ($op === 'new') q('UPDATE ' . t('cls_classes') . ' SET code = ?, updated_at = ? WHERE id = ?', [new_code(), now_utc(), $c['id']]);
        elseif ($op === 'tnew') q('UPDATE ' . t('cls_classes') . ' SET tcode = ?, updated_at = ? WHERE id = ?', [new_code(), now_utc(), $c['id']]);
        elseif ($op === 'on' || $op === 'off') q('UPDATE ' . t('cls_classes') . ' SET joining = ?, code_until = IF(? AND code_until <= UTC_TIMESTAMP(), NULL, code_until), updated_at = ? WHERE id = ?', [$op === 'on' ? 1 : 0, $op === 'on' ? 1 : 0, now_utc(), $c['id']]);
        elseif ($op === 'ton' || $op === 'toff') q('UPDATE ' . t('cls_classes') . ' SET tjoining = ?, tcode_until = IF(? AND tcode_until <= UTC_TIMESTAMP(), NULL, tcode_until), updated_at = ? WHERE id = ?', [$op === 'ton' ? 1 : 0, $op === 'ton' ? 1 : 0, now_utc(), $c['id']]);
        elseif ($op === 'until') {
            $which = (string)($b['which'] ?? '') === 'tcode' ? 'tcode' : 'code';
            $until = utc_of($b['until'] ?? null);
            if ($until !== null && $until <= gmdate('Y-m-d H:i:s', time() + 30)) fail('cls_times', 422);
            q('UPDATE ' . t('cls_classes') . ' SET ' . ($which === 'code' ? 'joining = 1, code_until = ?' : 'tjoining = 1, tcode_until = ?') . ', updated_at = ? WHERE id = ?', [$until, now_utc(), $c['id']]);
        } else fail('bad_request', 422);
        touch_class((int)$c['id']);
        $c = class_row($c['cid']);
        send_json(['ok' => true, 'code' => $c['code'], 'joining' => code_works($c, 'code'), 'tcode' => $c['tcode'], 'tjoining' => code_works($c, 'tcode'), 'codeUntil' => iso($c['code_until']), 'tcodeUntil' => iso($c['tcode_until'])]);

    case 'cls.join':
        // {code}: into the class, as a student with its code, as a teacher with its code for the teachers (a student of
        // it becomes a teacher; anyone else stays as they are). Wrong codes are counted.
        $u = writer();
        if (too_many_attempts('cls_join', 20, 15)) fail('rate_limited', 429);
        $code = strtolower(preg_replace('/[^a-z0-9]/i', '', s(body(), 'code', 20)) ?? '');
        $c = $code !== '' ? q('SELECT * FROM ' . t('cls_classes') . ' WHERE code = ? OR tcode = ?', [$code, $code])->fetch() : null;
        if (!$c) {
            record_attempt('cls_join');
            fail('cls_code', 404);
        }
        $as = hash_equals((string)$c['tcode'], $code) ? 'teacher' : 'student';
        $now = role_in((int)$c['id'], $u['id']);
        if ($now === 'teacher' || ($now === 'student' && $as === 'student')) send_json(['ok' => true, 'cid' => $c['cid'], 'already' => true]);
        if ($c['archived_at']) fail('archived', 409);
        if (cls_suspension('class', (int)$c['id'])) fail('cls_suspended', 403);
        // each code (link) lets people in only while it is switched on and its time has not passed
        if (!code_works($c, $as === 'teacher' ? 'tcode' : 'code')) fail('cls_closed', 403);
        if ($now === 'student') {
            q('UPDATE ' . t('cls_members') . " SET role = 'teacher' WHERE class_id = ? AND user_id = ?", [$c['id'], $u['id']]);
            touch_class((int)$c['id']);
            send_json(['ok' => true, 'cid' => $c['cid'], 'role' => 'teacher']);
        }
        if ((int)q('SELECT COUNT(*) FROM ' . t('cls_members') . ' WHERE class_id = ?', [$c['id']])->fetchColumn() >= MAX_MEMBERS) fail('cls_full', 409);
        if ((int)q('SELECT COUNT(*) FROM ' . t('cls_members') . ' WHERE user_id = ?', [$u['id']])->fetchColumn() >= MAX_JOINED) fail('cls_too_many', 409);
        q('INSERT IGNORE INTO ' . t('cls_members') . ' (class_id, user_id, role, joined_at) VALUES (?,?,?,?)', [$c['id'], $u['id'], $as, now_utc()]);
        q('DELETE FROM ' . t('cls_invites') . ' WHERE class_id = ? AND user_id = ?', [$c['id'], $u['id']]);
        touch_class((int)$c['id']);
        profile($u);
        send_json(['ok' => true, 'cid' => $c['cid'], 'role' => $as]);

    case 'cls.leave':
        // {cid}: out of a class (its work stays for the teachers until the class is deleted). Its owner leaves only when
        // another teacher is there: the class goes to the teacher who joined first
        $u = writer();
        [$c] = need_class($u, body()['cid'] ?? '');
        if (is_owner($c, $u['id'])) {
            $next = (int)q('SELECT user_id FROM ' . t('cls_members') . " WHERE class_id = ? AND role = 'teacher' AND user_id <> ? ORDER BY joined_at, user_id LIMIT 1", [$c['id'], $u['id']])->fetchColumn();
            if (!$next) fail('cls_owner_stays', 409);
            q('UPDATE ' . t('cls_classes') . ' SET owner_id = ?, updated_at = ? WHERE id = ?', [$next, now_utc(), $c['id']]);
        }
        q('DELETE FROM ' . t('cls_members') . ' WHERE class_id = ? AND user_id = ?', [$c['id'], $u['id']]);
        touch_class((int)$c['id']);
        send_json(['ok' => true]);

    case 'cls.member':
        // {cid, user, op: remove|teacher|student|window, starts, ends}: a person taken out of the class, made teacher or
        // student, or in it until a time (window: ends, empty for no end); its teachers do it to the students, only its
        // owner to the other teachers; never to the owner. A person put in it from a time to come (cls_invites): remove
        // takes the invitation back, window changes when it starts (empty: now) and ends
        $u = writer();
        $b = body();
        [$c] = need_class($u, $b['cid'] ?? '', true, true);
        $who = (int)($b['user'] ?? 0);
        $op = (string)($b['op'] ?? '');
        $role = role_in((int)$c['id'], $who);
        $inv = $role ? null : q('SELECT * FROM ' . t('cls_invites') . ' WHERE class_id = ? AND user_id = ?', [$c['id'], $who])->fetch();
        if ($inv) {
            if ($inv['role'] === 'teacher' && !is_owner($c, $u['id'])) fail('cls_owner_only', 403);
            if ($op === 'remove') q('DELETE FROM ' . t('cls_invites') . ' WHERE class_id = ? AND user_id = ?', [$c['id'], $who]);
            elseif ($op === 'window') {
                [$starts, $ends] = window_of($b);
                q('UPDATE ' . t('cls_invites') . ' SET starts_at = ?, ends_at = ? WHERE class_id = ? AND user_id = ?', [$starts ?? now_utc(), $ends, $c['id'], $who]);
                if ($starts === null) cls_tick(); // now: in at once
            } else fail('bad_request', 422);
            touch_class((int)$c['id']);
            send_json(['ok' => true]);
        }
        if (!$role || $who === $u['id'] || is_owner($c, $who)) fail('forbidden', 403);
        if ($role === 'teacher' && !is_owner($c, $u['id'])) fail('cls_owner_only', 403);
        if ($op === 'remove') q('DELETE FROM ' . t('cls_members') . ' WHERE class_id = ? AND user_id = ?', [$c['id'], $who]);
        elseif ($op === 'teacher' || $op === 'student') q('UPDATE ' . t('cls_members') . ' SET role = ? WHERE class_id = ? AND user_id = ?', [$op, $c['id'], $who]);
        elseif ($op === 'window') q('UPDATE ' . t('cls_members') . ' SET ends_at = ? WHERE class_id = ? AND user_id = ?', [window_of(['ends' => $b['ends'] ?? null])[1], $c['id'], $who]);
        else fail('bad_request', 422);
        touch_class((int)$c['id']);
        send_json(['ok' => true]);

    case 'cls.invite':
        // {cid, email, role: teacher|student, notify, starts, ends}: an account of SavOffice put in the class and told
        // by email (notify, by default); any of its teachers, as with the codes (a student of it can be made teacher).
        // starts: from a time to come (it waits in cls_invites, the email leaves then); ends: until a time (then out of
        // it, its work stays). Emails without an account are counted, as wrong codes
        $u = writer();
        $b = body();
        [$c] = need_class($u, $b['cid'] ?? '', true, true);
        $as = (string)($b['role'] ?? 'student') === 'teacher' ? 'teacher' : 'student';
        $notify = !array_key_exists('notify', $b) || !empty($b['notify']);
        [$starts, $ends] = window_of($b);
        $email = mb_strtolower(s($b, 'email', 190));
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) fail('email_invalid', 422);
        if (too_many_attempts('cls_invite', 40, 15)) fail('rate_limited', 429);
        $p = q('SELECT * FROM ' . t('users') . ' WHERE LOWER(email) = ?', [$email])->fetch();
        if (!$p || $p['status'] !== 'active') {
            record_attempt('cls_invite');
            fail('cls_no_account', 404);
        }
        $now = role_in((int)$c['id'], (int)$p['id']);
        if ($now === 'teacher' || $now === $as) send_json(['ok' => true, 'already' => true, 'name' => $p['name']]);
        if (!$now) {
            if ((int)q('SELECT COUNT(*) FROM ' . t('cls_members') . ' WHERE class_id = ?', [$c['id']])->fetchColumn() >= MAX_MEMBERS) fail('cls_full', 409);
            if ((int)q('SELECT COUNT(*) FROM ' . t('cls_members') . ' WHERE user_id = ?', [$p['id']])->fetchColumn() >= MAX_JOINED) fail('cls_too_many_other', 409);
        }
        if ($starts !== null) {
            // from a time to come: it waits, and joins then (lib/classes.php cls_tick)
            q('INSERT INTO ' . t('cls_invites') . ' (class_id, user_id, role, starts_at, ends_at, notify, by_id, created_at) VALUES (?,?,?,?,?,?,?,?)
                ON DUPLICATE KEY UPDATE role = VALUES(role), starts_at = VALUES(starts_at), ends_at = VALUES(ends_at), notify = VALUES(notify), by_id = VALUES(by_id)',
                [$c['id'], $p['id'], $as, $starts, $ends, $notify ? 1 : 0, $u['id'], now_utc()]);
            touch_class((int)$c['id']);
            send_json(['ok' => true, 'name' => $p['name'], 'scheduled' => true]);
        }
        q('DELETE FROM ' . t('cls_invites') . ' WHERE class_id = ? AND user_id = ?', [$c['id'], $p['id']]);
        if ($now === 'student') q('UPDATE ' . t('cls_members') . " SET role = 'teacher', ends_at = ? WHERE class_id = ? AND user_id = ?", [$ends, $c['id'], $p['id']]);
        else q('INSERT INTO ' . t('cls_members') . ' (class_id, user_id, role, joined_at, ends_at) VALUES (?,?,?,?,?) ON DUPLICATE KEY UPDATE role = VALUES(role), ends_at = VALUES(ends_at), joined_at = VALUES(joined_at)', [$c['id'], $p['id'], $as, now_utc(), $ends]);
        touch_class((int)$c['id']);
        if ($notify) notify_added($c, $p, $u, $as);
        send_json(['ok' => true, 'name' => $p['name']]);

    case 'cls.owner':
        // {cid, user}: the class handed to another of its teachers (only its owner): they can then archive or delete it
        $u = writer();
        [$c] = need_class($u, body()['cid'] ?? '', true, true);
        if (!is_owner($c, $u['id'])) fail('cls_owner_only', 403);
        $who = (int)(body()['user'] ?? 0);
        if ($who === $u['id'] || role_in((int)$c['id'], $who) !== 'teacher') fail('forbidden', 403);
        q('UPDATE ' . t('cls_classes') . ' SET owner_id = ?, updated_at = ? WHERE id = ?', [$who, now_utc(), $c['id']]);
        touch_class((int)$c['id']);
        send_json(['ok' => true]);

    case 'cls.poll':
        // {cid, client}: the news of a class open — its revision (the page reads it again when it changed), the version of
        // its settings, and how many windows are open on it now (asked in the last 20 seconds: the page asks more often
        // when it is not alone); its teachers also learn which teachers are on it. Asked every few seconds
        $u = writer();
        $b = body();
        [$c, $role] = need_class($u, $b['cid'] ?? '');
        $client = preg_match('/^[A-Za-z0-9]{8,16}$/', (string)($b['client'] ?? '')) ? (string)$b['client'] : 'x';
        q('INSERT INTO ' . t('cls_here') . ' (class_id, user_id, client, seen_at) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE seen_at = VALUES(seen_at)', [$c['id'], $u['id'], $client, now_utc()]);
        if (random_int(1, 50) === 1) q('DELETE FROM ' . t('cls_here') . ' WHERE seen_at < ?', [gmdate('Y-m-d H:i:s', time() - 3600)]);
        $rows = q('SELECT u.id, u.name, m.role, COUNT(*) AS n, MAX(h.seen_at) AS seen FROM ' . t('cls_here') . ' h JOIN ' . t('users') . ' u ON u.id = h.user_id
            JOIN ' . t('cls_members') . ' m ON m.class_id = h.class_id AND m.user_id = h.user_id WHERE h.class_id = ? AND h.seen_at > ? GROUP BY u.id, u.name, m.role ORDER BY seen DESC', [$c['id'], gmdate('Y-m-d H:i:s', time() - 20)])->fetchAll();
        $here = $role === 'teacher' ? array_values(array_map(fn($x) => ['id' => (int)$x['id'], 'name' => (string)$x['name']], array_filter($rows, fn($x) => $x['role'] === 'teacher'))) : [];
        send_json(['ok' => true, 'rev' => (int)$c['rev'], 'version' => (int)$c['version'], 'windows' => array_sum(array_map(fn($x) => (int)$x['n'], $rows)), 'here' => $here]);

    case 'cls.get':
        // ?cid=: the class, its people, its posts (announcements, assignments, materials) with their files and comments
        $u = reader();
        [$c, $role] = need_class($u, $_GET['cid'] ?? '');
        send_json(['ok' => true] + class_page($u, $c, $role));

    case 'cls.grades':
        // ?cid=: the register of the class (its teachers)
        $u = reader();
        [$c] = need_class($u, $_GET['cid'] ?? '', true);
        send_json(['ok' => true, 'class' => out_class($c, 'teacher')] + grades_page($c));

    // ================================================================ posts and comments

    case 'cls.post':
        // {cid, pid?, kind: post|work|material, title, body, topic, links, files, due, points, notify}: a new post (no pid)
        // or a change of one (its kind stays); only the teachers. notify: an email to the students (new posts only)
        $u = writer();
        $b = body();
        $pid = id_of($b['pid'] ?? '');
        if ($pid !== '') [$p, $c] = need_post($u, $pid, true, true);
        else [$c] = need_class($u, $b['cid'] ?? '', true, true);
        $kind = $pid !== '' ? $p['kind'] : (string)($b['kind'] ?? 'post');
        if (!in_array($kind, ['post', 'work', 'material'], true)) fail('bad_request', 422);
        $title = s($b, 'title', 200);
        $text = multiline($b, 'body', 60000);
        if ($kind !== 'post' && $title === '') fail('cls_title', 422);
        if ($kind === 'post' && $text === '' && empty($b['links']) && empty($b['files'])) fail('cls_empty', 422);
        $due = $kind === 'work' ? utc_of($b['due'] ?? null) : null;
        $points = $kind === 'work' && isset($b['points']) && $b['points'] !== '' && $b['points'] !== null ? max(1, min(1000, (int)$b['points'])) : null;
        $links = json_out(links_of($b['links'] ?? []));
        // an assignment shown from (opens) and closed at (closes), and what its students see once it is closed
        $opens = $kind === 'work' ? utc_of($b['opens'] ?? null) : null;
        $closes = $kind === 'work' ? utc_of($b['closes'] ?? null) : null;
        if ($opens && $closes && $closes <= $opens) fail('cls_times', 422);
        $after = (string)($b['afterClose'] ?? 'readonly') === 'hidden' ? 'hidden' : 'readonly';
        // an assignment, a written test, an exercise, an oral test, a project: the same, with its own name
        $wtype = in_array($b['wtype'] ?? null, WORK_TYPES, true) ? $b['wtype'] : ($pid !== '' && $kind === 'work' ? $p['wtype'] : 'assignment');
        $topic = $kind === 'post' ? '' : s($b, 'topic', 80);
        if ($pid === '') {
            if ((int)q('SELECT COUNT(*) FROM ' . t('cls_posts') . ' WHERE class_id = ?', [$c['id']])->fetchColumn() >= MAX_POSTS) fail('cls_posts_full', 409);
            $pid = rid(12);
            q('INSERT INTO ' . t('cls_posts') . ' (pid, class_id, author_id, kind, title, body, topic, links, due_at, points, wtype, opens_at, closes_at, after_close, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
                [$pid, $c['id'], $u['id'], $kind, $title, $text, $topic, $links, $due, $points, $wtype, $opens, $closes, $after, now_utc(), now_utc()]);
            $new = true;
        } else {
            // version: the post as it was read; another teacher changed it since: refused (cls_conflict)
            save_versioned('cls_posts', 'title = ?, body = ?, topic = ?, links = ?, due_at = ?, points = ?, wtype = ?, opens_at = ?, closes_at = ?, after_close = ?, updated_at = ?',
                [$title, $text, $topic, $links, $due, $points, $wtype, $opens, $closes, $after, now_utc()], (int)$p['id'], $b['version'] ?? null);
            // a new due moment: its reminder leaves again, the day before it (cron/savclasses-reminders.php)
            if ($due !== $p['due_at']) q('UPDATE ' . t('cls_posts') . ' SET reminded_at = NULL WHERE id = ?', [$p['id']]);
            $new = false;
        }
        $p = q('SELECT * FROM ' . t('cls_posts') . ' WHERE pid = ?', [$pid])->fetch();
        if (array_key_exists('files', $b)) keep_files((int)$c['id'], $u['id'], 'post_id', (int)$p['id'], $b['files']);
        // copies: the files of an assignment each student gets a copy of (the copies already made stay)
        if ($kind === 'work' && array_key_exists('copies', $b)) {
            $copies = array_values(array_filter(is_array($b['copies']) ? $b['copies'] : [], fn($f) => is_string($f) && preg_match('/^[a-f0-9]{32}$/', $f)));
            q('UPDATE ' . t('cls_files') . ' SET copy = 0 WHERE post_id = ?', [$p['id']]);
            if ($copies) q('UPDATE ' . t('cls_files') . ' SET copy = 1 WHERE post_id = ? AND fid IN (' . implode(',', array_fill(0, count($copies), '?')) . ')', array_merge([$p['id']], $copies));
        }
        // the email of a new post leaves now, or when it opens (cron/savclasses-reminders.php, or opened by hand)
        if ($new && !empty($b['notify'])) {
            if (post_state($p) === 'scheduled') q('UPDATE ' . t('cls_posts') . ' SET notify_pending = 1 WHERE id = ?', [$p['id']]);
            else notify_post($c, $p, $u);
        }
        if (!$new && $kind === 'work') post_copy_levels((int)$p['id']); // new times: the copies of the students follow
        touch_class((int)$c['id']);
        send_json(['ok' => true, 'pid' => $pid, 'version' => (int)$p['version']]);

    case 'cls.post.delete':
        // {pid}: a post deleted, with its comments and the work handed in on it (its teachers); the files in SavDrive stay
        // with who uploaded them
        $u = writer();
        [$p, $c] = need_post($u, body()['pid'] ?? '', true, true);
        $files = q('SELECT f.* FROM ' . t('cls_files') . ' f LEFT JOIN ' . t('cls_submissions') . ' s ON s.id = f.sub_id WHERE f.post_id = ? OR s.post_id = ?', [$p['id'], $p['id']])->fetchAll();
        q('DELETE FROM ' . t('cls_posts') . ' WHERE id = ?', [$p['id']]);
        foreach ($files as $f) if (empty($f['drive_uid'])) @unlink(file_path((string)$f['fid']));
        touch_class((int)$c['id']);
        send_json(['ok' => true]);

    case 'cls.pin':
        // {pid, on}: on top of the stream, or not (its teachers)
        $u = writer();
        [$p] = need_post($u, body()['pid'] ?? '', true, true);
        q('UPDATE ' . t('cls_posts') . ' SET pinned = ? WHERE id = ?', [!empty(body()['on']) ? 1 : 0, $p['id']]);
        touch_class((int)$p['class_id']);
        send_json(['ok' => true]);

    case 'cls.hide':
        // {pid | id, on}: a post (pid) or a comment (id) hidden from the students by a teacher of the class, or shown again;
        // its author and the teachers still see it, marked
        $u = writer();
        $b = body();
        $on = !empty($b['on']);
        if (!empty($b['id'])) {
            $k = q('SELECT k.*, p.pid FROM ' . t('cls_comments') . ' k JOIN ' . t('cls_posts') . ' p ON p.id = k.post_id WHERE k.id = ?', [(int)$b['id']])->fetch();
            if (!$k) fail('not_found', 404);
            [$p] = need_post($u, $k['pid'], true, true);
            q('UPDATE ' . t('cls_comments') . ' SET hidden_at = ?, hidden_by = ? WHERE id = ?', [$on ? now_utc() : null, $on ? $u['id'] : null, $k['id']]);
        } else {
            [$p] = need_post($u, $b['pid'] ?? '', true, true);
            q('UPDATE ' . t('cls_posts') . ' SET hidden_at = ?, hidden_by = ? WHERE id = ?', [$on ? now_utc() : null, $on ? $u['id'] : null, $p['id']]);
        }
        touch_class((int)$p['class_id']);
        send_json(['ok' => true]);

    case 'cls.comment':
        // {pid, body, private, student}: a comment under a post. private: on an assignment, only between a student and the
        // teachers (a student writes about their own work; a teacher names the student)
        $u = writer();
        $b = body();
        [$p, $c, $role] = need_post($u, $b['pid'] ?? '', false, true);
        $text = multiline($b, 'body', 4000);
        if ($text === '') fail('cls_empty', 422);
        $for = null;
        if (!empty($b['private'])) {
            if ($p['kind'] !== 'work') fail('bad_request', 422);
            $for = $role === 'teacher' ? (int)($b['student'] ?? 0) : $u['id'];
            if (role_in((int)$c['id'], $for) !== 'student') fail('bad_request', 422);
        }
        if ((int)q('SELECT COUNT(*) FROM ' . t('cls_comments') . ' WHERE post_id = ?', [$p['id']])->fetchColumn() >= 5000) fail('cls_posts_full', 409);
        q('INSERT INTO ' . t('cls_comments') . ' (post_id, author_id, private_for, body, created_at) VALUES (?,?,?,?,?)', [$p['id'], $u['id'], $for, $text, now_utc()]);
        $k = q('SELECT k.*, u.name AS author_name FROM ' . t('cls_comments') . ' k JOIN ' . t('users') . ' u ON u.id = k.author_id WHERE k.id = ?', [(int)db()->lastInsertId()])->fetch();
        if ($for !== null) notify_talk($c, $p, $u, $role, $for, $text);
        touch_class((int)$c['id']);
        send_json(['ok' => true, 'comment' => out_comment($k, $u, $role) + ['for' => $for]]);

    case 'cls.comment.delete':
        // {id}: a comment taken away by who wrote it or by a teacher of the class
        $u = writer();
        $k = q('SELECT k.*, p.pid FROM ' . t('cls_comments') . ' k JOIN ' . t('cls_posts') . ' p ON p.id = k.post_id WHERE k.id = ?', [(int)(body()['id'] ?? 0)])->fetch();
        if (!$k) fail('not_found', 404);
        [$p, , $role] = need_post($u, $k['pid'], false, true);
        if ((int)$k['author_id'] !== $u['id'] && $role !== 'teacher') fail('forbidden', 403);
        q('DELETE FROM ' . t('cls_comments') . ' WHERE id = ?', [$k['id']]);
        touch_class((int)$p['class_id']);
        send_json(['ok' => true]);

    // ================================================================ work

    case 'cls.work':
        // ?pid=: an assignment, with the work of every student (a teacher) or one's own (a student)
        $u = reader();
        [$p, $c, $role] = need_post($u, $_GET['pid'] ?? '');
        if ($p['kind'] !== 'work') fail('not_found', 404);
        send_json(['ok' => true] + work_page($u, $p, $c, $role));

    case 'cls.submit':
        // {pid, text, links, files, op: save|hand|unhand}: the work of a student, kept (save), handed in (hand: it cannot be
        // changed until it is taken back) or taken back (unhand: possible until it is returned... and after, to hand it again)
        $u = writer();
        $b = body();
        [$p, $c, $role] = need_post($u, $b['pid'] ?? '', false, true);
        if ($role !== 'student' || $p['kind'] !== 'work') fail('forbidden', 403);
        $op = (string)($b['op'] ?? 'save');
        need_open($p); // closed (by its time or by hand): nothing changes any more
        $s = sub_make((int)$p['id'], $u['id']);
        if ($op === 'unhand') {
            q('UPDATE ' . t('cls_submissions') . ' SET state = \'draft\', handed_at = NULL, updated_at = ? WHERE id = ?', [now_utc(), $s['id']]);
        } else {
            if ($s['state'] === 'handed_in') fail('cls_handed', 409);
            q('UPDATE ' . t('cls_submissions') . ' SET text = ?, links = ?, updated_at = ? WHERE id = ?', [multiline($b, 'text', 60000), json_out(links_of($b['links'] ?? [])), now_utc(), $s['id']]);
            if (array_key_exists('files', $b)) keep_files((int)$c['id'], $u['id'], 'sub_id', (int)$s['id'], $b['files']);
            if ($op === 'hand') q('UPDATE ' . t('cls_submissions') . ' SET state = \'handed_in\', handed_at = ?, updated_at = ? WHERE id = ?', [now_utc(), now_utc(), $s['id']]);
        }
        copy_levels([(int)$s['id']]); // handed in: their copies only to read; taken back: to change again
        touch_class((int)$c['id']);
        $s = for_student(sub_row((int)$p['id'], $u['id']));
        send_json(['ok' => true, 'mine' => out_sub($s, $p, files_by('sub_id', [(int)$s['id']])[(int)$s['id']] ?? [])]);

    case 'cls.grade':
        // {pid, student, grade, feedback, ret}: the grade (null: none) and a comment for a student; ret: returned to them now
        // (they see the grade from then on, and receive an email). Its teachers.
        $u = writer();
        $b = body();
        [$p, $c] = need_post($u, $b['pid'] ?? '', true, true);
        if ($p['kind'] !== 'work') fail('bad_request', 422);
        $who = (int)($b['student'] ?? 0);
        if (role_in((int)$c['id'], $who) !== 'student') fail('not_found', 404);
        $grade = null;
        if (isset($b['grade']) && $b['grade'] !== '' && $b['grade'] !== null) {
            if (!is_numeric($b['grade'])) fail('cls_grade', 422);
            $grade = round((float)$b['grade'], 2);
            if ($grade < 0 || ($p['points'] !== null && $grade > (int)$p['points']) || $grade > 100000) fail('cls_grade', 422);
        }
        $s = sub_make((int)$p['id'], $who);
        $ret = !empty($b['ret']);
        // version: the grade as it was read; another teacher graded it since: refused (cls_conflict)
        save_versioned('cls_submissions', 'grade = ?, feedback = ?, state = IF(?, \'returned\', state), returned_at = IF(?, ?, returned_at), updated_at = ?',
            [$grade, multiline($b, 'feedback', 8000), $ret ? 1 : 0, $ret ? 1 : 0, now_utc(), now_utc()], (int)$s['id'], $b['version'] ?? null);
        touch_class((int)$c['id']);
        if ($ret) {
            $st = user_row($who);
            $url = app_url() . '#/w/' . $p['pid'];
            class_mail([$st], function (array $T) use ($c, $p, $u, $grade, $url) {
                $vars = ['class' => $c['name'], 'title' => $p['title'], 'by' => $u['name']];
                $g = $grade === null ? '' : fill($T['back_grade'], ['grade' => rtrim(rtrim(number_format($grade, 2, '.', ''), '0'), '.') . ($p['points'] !== null ? '/' . (int)$p['points'] : '')]);
                return [fill($T['back_subject'], $vars), $T['back_title'], [fill($T['back_body'], $vars), $g], $url, $T['back_button']];
            });
        }
        $s = sub_row((int)$p['id'], $who);
        send_json(['ok' => true, 'sub' => out_sub($s, $p, files_by('sub_id', [(int)$s['id']])[(int)$s['id']] ?? [])]);

    case 'cls.remind':
        // {pid}: an email now to the students who have not handed in an assignment (its teachers), at most once every
        // 6 hours for the same assignment; how many got it
        $u = writer();
        [$p, $c] = need_post($u, body()['pid'] ?? '', true, true);
        if ($p['kind'] !== 'work') fail('bad_request', 422);
        if (post_state($p) !== 'open') fail('cls_work_closed', 409);
        if ($p['nudged_at'] && strtotime($p['nudged_at'] . ' UTC') > time() - 6 * 3600) fail('cls_reminded', 429);
        $late = q('SELECT u.* FROM ' . t('cls_members') . ' m JOIN ' . t('users') . ' u ON u.id = m.user_id LEFT JOIN ' . t('cls_submissions') . " s ON s.post_id = ? AND s.student_id = u.id
            WHERE m.class_id = ? AND m.role = 'student' AND (s.id IS NULL OR s.state = 'draft') ORDER BY u.name", [$p['id'], $c['id']])->fetchAll();
        if (!$late) fail('cls_nobody_late', 409);
        q('UPDATE ' . t('cls_posts') . ' SET nudged_at = ? WHERE id = ?', [now_utc(), $p['id']]);
        $url = app_url() . '#/w/' . $p['pid'];
        class_mail($late, fn(array $T, array $who, string $lang, string $tz) => [fill($T['nudge_subject'], ['title' => $p['title']]), $T['nudge_title'],
            [fill($T['nudge_body'], ['by' => $u['name'], 'title' => $p['title'], 'class' => $c['name']]), $p['due_at'] ? fill($T['work_due'], ['due' => when_mail($p['due_at'], $lang, $tz)]) : ''], $url, $T['nudge_button']]);
        send_json(['ok' => true, 'sent' => count($late)]);

    case 'cls.state':
        // {pid, op: open|close|auto}: an assignment opened or closed now by hand (whatever its times say), or back to its
        // times (auto); its teachers. Opened: the email of the new assignment still waiting leaves
        $u = writer();
        [$p, $c] = need_post($u, body()['pid'] ?? '', true, true);
        if ($p['kind'] !== 'work') fail('bad_request', 422);
        $op = (string)(body()['op'] ?? '');
        $force = ['open' => 'open', 'close' => 'closed', 'auto' => null];
        if (!array_key_exists($op, $force)) fail('bad_request', 422);
        q('UPDATE ' . t('cls_posts') . ' SET force_state = ?, updated_at = ? WHERE id = ?', [$force[$op], now_utc(), $p['id']]);
        $p = q('SELECT * FROM ' . t('cls_posts') . ' WHERE id = ?', [$p['id']])->fetch();
        if ($p['notify_pending'] && post_state($p) === 'open') {
            q('UPDATE ' . t('cls_posts') . ' SET notify_pending = 0 WHERE id = ?', [$p['id']]);
            notify_post($c, $p, $u);
        }
        post_copy_levels((int)$p['id']);
        touch_class((int)$c['id']);
        send_json(['ok' => true, 'state' => post_state($p)]);

    // ================================================================ files

    case 'cls.file.put':
        // ?cid=&name=: the bytes of one file as the body of the request (at most FILE_MAX), into the SavDrive of who sends
        // it (My drive › SavClasses › <class>, lib/drive.php; without SavDrive, the folder of the app): loose until a post
        // or a piece of work takes it (cls.post, cls.submit with its fid). Any member of a class not archived.
        $u = writer();
        [$c] = need_class($u, $_GET['cid'] ?? '', false, true);
        $len = (int)($_SERVER['CONTENT_LENGTH'] ?? 0);
        if ($len <= 0) fail('bad_request', 422);
        if ($len > FILE_MAX) fail('cls_file_big', 413);
        if (class_bytes((int)$c['id']) + $len > CLASS_SPACE) fail('cls_space', 409);
        $name = trim(preg_replace('/[\x00-\x1F\x7F\/\\\\]/u', '', (string)($_GET['name'] ?? '')) ?? '');
        $name = mb_substr($name !== '' ? $name : 'file', 0, 200);
        $type = strtolower((string)($_SERVER['CONTENT_TYPE'] ?? ''));
        $type = preg_match('#^[a-z0-9.+-]+/[a-z0-9.+-]+#', $type, $m) ? substr($m[0], 0, 120) : 'application/octet-stream';
        if (drive_ready()) drive_check($u, $len); // the space of SavOffice, before anything is written
        $fid = bin2hex(random_bytes(16));
        $path = file_dir($fid) . '/' . $fid . '.bin';
        $in = fopen('php://input', 'rb');
        $out = fopen($path, 'xb');
        if (!$in || !$out) throw new RuntimeException('file cannot be written');
        $n = stream_copy_to_stream($in, $out, FILE_MAX + 1);
        fclose($in);
        fclose($out);
        if ($n === false || $n <= 0 || $n > FILE_MAX) {
            @unlink($path);
            fail($n > FILE_MAX ? 'cls_file_big' : 'bad_request', $n > FILE_MAX ? 413 : 422);
        }
        $drive = null;
        if (drive_ready()) {
            try {
                $drive = drive_store($u, $c, $path, $name, $type, $n);
            } catch (Throwable $e) {
                @unlink($path);
                throw $e;
            }
        }
        q('INSERT INTO ' . t('cls_files') . ' (fid, class_id, owner_id, name, type, bytes, drive_uid, created_at) VALUES (?,?,?,?,?,?,?,?)', [$fid, $c['id'], $u['id'], $name, $type, $n, $drive, now_utc()]);
        send_json(['ok' => true, 'file' => ['fid' => $fid, 'name' => $name, 'type' => $type, 'bytes' => $n, 'drive' => $drive !== null]]);

    case 'cls.open':
        // {fid}: a file of the class to open in its app of SavOffice (SavDocuments, SavSpreadsheets, SavPresentations…,
        // ?savdrive=<id>): its id in SavDrive. Who is not its owner gets a share of it in SavDrive: the teachers can change
        // the work of their students (their copies included), everybody else can read. drive false: open it as a download
        $u = writer();
        $fid = (string)(body()['fid'] ?? '');
        $f = preg_match('/^[a-f0-9]{32}$/', $fid) ? q('SELECT * FROM ' . t('cls_files') . ' WHERE fid = ?', [$fid])->fetch() : null;
        if (!$f || !may_read_file($f, $u)) fail('not_found', 404);
        if (empty($f['drive_uid']) || !drive_ready() || !drive_active($u) || drive_path((string)$f['drive_uid'], (int)$f['owner_id']) === null) send_json(['ok' => true, 'drive' => false]);
        $teacher = role_in((int)$f['class_id'], $u['id']) === 'teacher';
        $level = 'write';
        if ((int)$f['owner_id'] !== $u['id']) {
            if ($f['copy_of'] !== null && !$teacher) {
                // their copy: changed while the assignment is open and the work not handed in, read after (copy_levels)
                $s = q('SELECT * FROM ' . t('cls_submissions') . ' WHERE id = ?', [$f['sub_id']])->fetch();
                $p = q('SELECT * FROM ' . t('cls_posts') . ' WHERE id = ?', [$s['post_id']])->fetch();
                $level = copy_level($p, $s) ?? 'read';
                if (!drive_level((string)$f['drive_uid'], (int)$f['owner_id'], (string)$u['email'], $level, (int)$f['owner_id'])) send_json(['ok' => true, 'drive' => false]);
                q('UPDATE ' . t('cls_files') . ' SET level = ? WHERE id = ?', [$level, $f['id']]);
            } else {
                $level = $teacher && $f['sub_id'] !== null ? 'write' : 'read';
                if (!drive_share((string)$f['drive_uid'], (int)$f['owner_id'], (string)$u['email'], $level, (int)$f['owner_id'])) send_json(['ok' => true, 'drive' => false]);
            }
        }
        send_json(['ok' => true, 'drive' => true, 'id' => $f['drive_uid'], 'level' => $level]);

    case 'cls.file':
        // ?f=<fid>[&dl=1]: the bytes of a file, to who may see it (lib/classes.php may_read_file)
        $u = reader();
        $fid = (string)($_GET['f'] ?? '');
        $f = preg_match('/^[a-f0-9]{32}$/', $fid) ? q('SELECT * FROM ' . t('cls_files') . ' WHERE fid = ?', [$fid])->fetch() : null;
        if ($f && !may_read_file($f, $u) && !empty($_GET['report']) && is_master($u)) {
            // a master looking at a reported post or piece of work (cls.look): its files too, while the report is open, logged
            $rep = mod_report_get((int)$_GET['report']);
            $col = ['post' => 'post_id', 'work' => 'sub_id'][$rep['content_kind'] ?? ''] ?? null;
            if (!$rep || $rep['status'] !== 'open' || !$col || (int)$f[$col] !== (int)$rep['content_id']) fail('not_found', 404);
            mod_audit($u, 'view', 'file ' . $f['name'], 'report #' . $rep['id']);
            send_file($f, !empty($_GET['dl']));
        }
        if (!$f || !may_read_file($f, $u)) fail('not_found', 404);
        send_file($f, !empty($_GET['dl']));

    case 'cls.look':
        // ?report=: what a report points to (a class: its name and description; a post, a comment, a piece of work: what
        // it holds), for a master, only while the report is open; every look is written in the log. Never the whole class
        $u = reader();
        if (!is_master($u)) fail('forbidden', 403);
        $rep = mod_report_get((int)($_GET['report'] ?? 0));
        if (!$rep || $rep['status'] !== 'open' || $rep['content_id'] === null) fail('not_found', 404);
        $kind = (string)$rep['content_kind'];
        $id = (int)$rep['content_id'];
        $name = fn($uid) => $uid ? (string)q('SELECT name FROM ' . t('users') . ' WHERE id = ?', [$uid])->fetchColumn() : '';
        $item = null;
        if ($kind === 'class' && ($c = q('SELECT * FROM ' . t('cls_classes') . ' WHERE id = ?', [$id])->fetch())) {
            $item = ['name' => $c['name'], 'section' => $c['section'], 'subject' => $c['subject'], 'room' => $c['room'], 'descr' => (string)$c['descr'], 'color' => $c['color'], 'by' => $name(owner_of($c)), 'at' => iso($c['created_at'])];
        } elseif ($kind === 'post' && ($p = q('SELECT p.*, c.name AS class_name FROM ' . t('cls_posts') . ' p JOIN ' . t('cls_classes') . ' c ON c.id = p.class_id WHERE p.id = ?', [$id])->fetch())) {
            $item = ['kind' => $p['kind'], 'wtype' => $p['wtype'], 'title' => $p['title'], 'body' => (string)$p['body'], 'links' => links_out($p['links']), 'files' => files_by('post_id', [$id])[$id] ?? [],
                'by' => $name((int)$p['author_id']), 'at' => iso($p['created_at']), 'class' => $p['class_name']];
        } elseif ($kind === 'comment' && ($k = q('SELECT k.*, p.title, c.name AS class_name FROM ' . t('cls_comments') . ' k JOIN ' . t('cls_posts') . ' p ON p.id = k.post_id JOIN ' . t('cls_classes') . ' c ON c.id = p.class_id WHERE k.id = ?', [$id])->fetch())) {
            $item = ['body' => $k['body'], 'by' => $name((int)$k['author_id']), 'at' => iso($k['created_at']), 'title' => $k['title'], 'class' => $k['class_name'], 'private' => $k['private_for'] !== null];
        } elseif ($kind === 'work' && ($s = q('SELECT s.*, p.title, c.name AS class_name FROM ' . t('cls_submissions') . ' s JOIN ' . t('cls_posts') . ' p ON p.id = s.post_id JOIN ' . t('cls_classes') . ' c ON c.id = p.class_id WHERE s.id = ?', [$id])->fetch())) {
            $item = ['text' => (string)$s['text'], 'links' => links_out($s['links']), 'files' => files_by('sub_id', [$id])[$id] ?? [], 'by' => $name((int)$s['student_id']), 'at' => iso($s['handed_at'] ?? $s['updated_at']), 'title' => $s['title'], 'class' => $s['class_name']];
        }
        if (!$item) fail('not_found', 404);
        mod_report_seen((int)$rep['id']);
        mod_audit($u, 'view', $kind . ' #' . $id, 'report #' . $rep['id']);
        send_json(['ok' => true, 'report' => ['id' => (int)$rep['id'], 'reason' => $rep['reason'], 'note' => $rep['note'], 'at' => iso($rep['created_at'])], 'kind' => $kind, 'item' => $item, 'suspended' => cls_suspension($kind, $id)]);

    default:
        fail('not_found', 404);
}
