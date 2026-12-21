<?php
/**
 * SavTasks — lists shared with people and edited together.
 *
 * Who can open a list (list_role): its owner; the people it is shared with (task_shares: by email, a role, writing until
 * a time, access until a time; the ones whose access starts later wait in task_share_plans, ../../identity/share-plans.php);
 * with general access «anyone with the link», every signed-in account that opens it (it stays in their app: task_visits).
 * Roles: viewer (opens and reads it, downloads it) and editor (adds, changes, ticks, moves and puts into the trash the
 * tasks, changes the columns of a board). Only the owner renames it, shares it, archives it, puts it into the trash or
 * deletes tasks for good from the trash. The inbox and the lists of habits are personal: they are never shared.
 * A list the administrators suspended (../../identity/moderation.php, kind 'list') opens only for its owner, who reads
 * why, and for a master while a report on it is open.
 *
 * What stays of each person: the time tracked (task_time, by account), the settings and the order of the lists, the
 * Calendar events and the polls made from a task (each in the apps of who made them), the hourly rate of a list (only its
 * owner sees it). A task of a shared list can be given to one person (assignee): then it is in their Today, Upcoming and
 * reminders (also by email), and no more in the ones of the others; a task given to nobody is in everybody's.
 *
 * Editing together: every change of a list raises its revision (task_lists.rev) and writes which tasks changed
 * (task_changes); tasks.sync gives each person what the others changed since the revision they have, and who else has
 * the list open (task_presence). A change of a task carries the fields as the person saw them (base): what nobody else
 * changed meanwhile is written; subtasks and labels are merged; a field somebody else changed in another way is refused
 * (409 conflict, with the task as it is now), and the app shows both and lets the person choose.
 */

declare(strict_types=1);

require_once dirname(__DIR__, 2) . '/identity/share-plans.php';

const LIST_ROLES = ['viewer', 'editor'];
const MAX_LIST_PEOPLE = 200;
const KEEP_CHANGES = 1000;            // revisions of the log of a list kept (older: the app reads the whole list again)

function role_rank(?string $r): int
{
    return ['viewer' => 1, 'editor' => 2, 'owner' => 3][$r ?? ''] ?? 0;
}

function share_role($v): string
{
    if (!in_array($v, LIST_ROLES, true)) fail('bad_request', 422);
    return $v;
}

/** Writing for a time: once write_until is past, who could change the list can only read it. */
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

/** A list the administrators suspended (false where moderation.php is not loaded: the reminders, SavCalendar). */
function list_suspended(int $id): bool
{
    return function_exists('mod_is_suspended') && mod_is_suspended('list', $id);
}

/** May this list be shared at all? The inbox and the lists of habits are personal. */
function shareable(array $l): bool
{
    return !$l['inbox'] && $l['view'] !== 'habits';
}

/** The role of an account on a list (owner, editor, viewer) or null when it cannot open it. */
function list_role(array $l, ?array $u): ?string
{
    if (!$u || $u['status'] !== 'active' || empty($u['email_verified_at'])) return null;
    if ((int)$l['user_id'] === (int)$u['id']) return 'owner';
    if ($l['deleted_at'] || !shareable($l) || list_suspended((int)$l['id'])) return null;
    if (q('SELECT status FROM ' . t('users') . ' WHERE id = ?', [$l['user_id']])->fetchColumn() !== 'active') return null;
    $role = null;
    $row = q('SELECT role, write_until FROM ' . t('task_shares') . ' WHERE list_id = ? AND user_id = ? AND (ends_at IS NULL OR ends_at > ?)', [$l['id'], $u['id'], now_utc()])->fetch();
    if ($row) $role = write_role((string)$row['role'], $row['write_until']);
    if (($l['visibility'] ?? 'private') === 'link') {
        $link = in_array($l['link_role'], LIST_ROLES, true) ? $l['link_role'] : 'viewer';
        if (role_rank($link) > role_rank($role)) $role = $link;
    }
    return $role;
}

/** A list the account reaches with at least $min (its role in `_role`), or null. $trash: also one in the trash (only its owner). */
function list_access(array $u, $lid, string $min = 'viewer', bool $trash = false): ?array
{
    $lid = valid_code($lid);
    if ($lid === '') return null;
    $l = q('SELECT * FROM ' . t('task_lists') . ' WHERE lid = ?', [$lid])->fetch();
    if (!$l || ($l['deleted_at'] && !$trash)) return null;
    $role = list_role($l, $u);
    if (role_rank($role) < role_rank($min)) return null;
    $l['_role'] = $role;
    return $l;
}

/** The same, or the error that says why not: not_found (also for what the account cannot open at all) or forbidden. */
function need_list(array $u, $lid, string $min = 'viewer'): array
{
    $l = list_access($u, $lid);
    if (!$l) fail('not_found', 404);
    if (role_rank($l['_role']) < role_rank($min)) fail('forbidden', 403);
    return $l;
}

/** A task the account reaches with at least $min, or the error: not_found or forbidden. */
function need_task(array $u, $tid, string $min = 'editor', bool $lock = false, bool $trash = false): array
{
    $x = task_of($u, $tid, $lock, $trash, 'viewer');
    if (!$x) fail('not_found', 404);
    if (role_rank($x['_role']) < role_rank($min)) fail('forbidden', 403);
    return $x;
}

/** The lists of others the account opens (shared with it, or opened by their link), each with its `_role` and the owner's name. */
function shared_lists_of(array $u): array
{
    $rows = q('SELECT l.*, o.name owner_name FROM ' . t('task_lists') . ' l JOIN ' . t('users') . ' o ON o.id = l.user_id
        WHERE l.user_id <> ? AND l.deleted_at IS NULL AND l.inbox = 0 AND l.view <> \'habits\' AND o.status = \'active\'
          AND (EXISTS (SELECT 1 FROM ' . t('task_shares') . ' s WHERE s.list_id = l.id AND s.user_id = ? AND (s.ends_at IS NULL OR s.ends_at > ?))
            OR (l.visibility = \'link\' AND EXISTS (SELECT 1 FROM ' . t('task_visits') . ' v WHERE v.list_id = l.id AND v.user_id = ?)))
        ORDER BY l.name, l.id LIMIT 300', [$u['id'], $u['id'], now_utc(), $u['id']])->fetchAll();
    $sus = function_exists('mod_suspended_ids') ? array_flip(mod_suspended_ids('list', array_column($rows, 'id'))) : [];
    $out = [];
    foreach ($rows as $l) {
        if (isset($sus[(int)$l['id']])) continue;
        $l['_role'] = list_role($l, $u);
        if ($l['_role']) $out[] = $l;
    }
    return $out;
}

/** Who a list is with: its owner and the people added who have an account ({id, name, role}), for the assignees and the names. */
function list_people(array $l): array
{
    $o = q('SELECT id, name FROM ' . t('users') . ' WHERE id = ?', [$l['user_id']])->fetch();
    $out = $o ? [['id' => (int)$o['id'], 'name' => (string)$o['name'], 'role' => 'owner']] : [];
    $rows = q('SELECT u.id, u.name, s.role, s.write_until FROM ' . t('task_shares') . ' s JOIN ' . t('users') . ' u ON u.id = s.user_id
        WHERE s.list_id = ? AND u.status = \'active\' AND (s.ends_at IS NULL OR s.ends_at > ?) ORDER BY u.name LIMIT ' . MAX_LIST_PEOPLE, [$l['id'], now_utc()])->fetchAll();
    foreach ($rows as $r) $out[] = ['id' => (int)$r['id'], 'name' => (string)$r['name'], 'role' => write_role((string)$r['role'], $r['write_until'])];
    return $out;
}

/** Is the list with somebody else (people, a link for anyone, a person waiting for the start)? */
function list_is_shared(array $l): bool
{
    if (($l['visibility'] ?? 'private') === 'link') return true;
    return (bool)q('SELECT 1 FROM ' . t('task_shares') . ' WHERE list_id = ? LIMIT 1', [$l['id']])->fetchColumn()
        || (bool)q('SELECT 1 FROM ' . t('task_share_plans') . ' WHERE item = ? AND ended_at IS NULL LIMIT 1', [(string)$l['id']])->fetchColumn();
}

/** A list as the app sees it, for the account whose role it is: with the people when it is shared. */
function list_out(array $l, ?string $role = null, ?bool $shared = null): array
{
    $role ??= $l['_role'] ?? 'owner';
    $shared = $role !== 'owner' || ($shared ?? list_is_shared($l));
    $more = ['shared' => $shared];
    if ($shared) $more['people'] = list_people($l);
    if ($role !== 'owner') $more['owner'] = (string)($l['owner_name'] ?? q('SELECT name FROM ' . t('users') . ' WHERE id = ?', [$l['user_id']])->fetchColumn());
    // the owner reads why the administrators suspended it (DSA art. 17)
    if ($role === 'owner' && function_exists('mod_suspension') && ($s = mod_suspension('list', (int)$l['id']))) $more['suspended'] = $s;
    return out_list($l, $role, $more);
}

// ------------------------------------------------------------------ what changed (editing together)

/**
 * A change of a list: its revision goes up by one, and the tasks changed ($tids; none: the list itself) take it, with a
 * version more. Call it after the change, inside its transaction: the revisions then follow the order of the commits,
 * and who asks what changed never skips one. Returns the new revision.
 */
function touch_list(int $listId, array $tids, ?int $by): int
{
    $own = !db_in_transaction();
    if ($own) db()->beginTransaction();
    q('UPDATE ' . t('task_lists') . ' SET rev = LAST_INSERT_ID(rev + 1) WHERE id = ?', [$listId]);
    $rev = (int)db()->lastInsertId();
    $tids = array_values(array_unique(array_filter(array_map('valid_code', $tids))));
    $now = now_utc();
    foreach ($tids ?: [''] as $tid) q('INSERT INTO ' . t('task_changes') . ' (list_id, rev, tid, by_id, created_at) VALUES (?,?,?,?,?)', [$listId, $rev, $tid, $by, $now]);
    foreach (array_chunk($tids, 500) as $chunk) {
        q('UPDATE ' . t('task_items') . ' SET ver = ver + 1, rev = ?, updated_by = ? WHERE tid IN (' . implode(',', array_fill(0, count($chunk), '?')) . ')', array_merge([$rev, $by], $chunk));
    }
    if ($rev % 100 === 0) q('DELETE FROM ' . t('task_changes') . ' WHERE list_id = ? AND rev < ?', [$listId, $rev - KEEP_CHANGES]);
    if ($own) db()->commit();
    return $rev;
}

/** A change of the list itself (name, columns, people…) seen by everybody on it. */
function touch_list_only(array $l, ?int $by): void
{
    q('UPDATE ' . t('task_lists') . ' SET ver = ver + 1 WHERE id = ?', [$l['id']]);
    touch_list((int)$l['id'], [], $by);
}

/**
 * What changed in the lists the app has ({lid: revision}) since those revisions: for each list that changed, its
 * revision, the tasks changed (as they are now), the ones that left it (trash, deleted, moved away: gone) and the list
 * itself when it changed (or when too much changed: everything, full). lost: the lists the account no longer opens.
 */
function sync_lists(array $u, array $revs): array
{
    $out = ['lists' => (object)[], 'lost' => []];
    $lists = [];
    foreach (array_slice($revs, 0, 400, true) as $lid => $since) {
        $l = list_access($u, $lid);
        if (!$l) { $out['lost'][] = (string)$lid; continue; }
        $since = max(0, (int)$since);
        $cur = (int)$l['rev'];
        if ($since >= $cur) continue;
        if ($cur - $since > KEEP_CHANGES - 100) {
            $lists[$l['lid']] = ['rev' => $cur, 'full' => true, 'list' => list_out($l), 'tasks' => tasks_of([$l]), 'gone' => []];
            continue;
        }
        $tids = q('SELECT DISTINCT tid FROM ' . t('task_changes') . ' WHERE list_id = ? AND rev > ? AND rev <= ?', [$l['id'], $since, $cur])->fetchAll(PDO::FETCH_COLUMN);
        $x = ['rev' => $cur, 'full' => false, 'tasks' => [], 'gone' => []];
        if (in_array('', $tids, true)) $x['list'] = list_out($l);
        $tids = array_values(array_filter($tids, fn($t) => $t !== ''));
        $rows = [];
        foreach (array_chunk($tids, 500) as $chunk) foreach (q('SELECT * FROM ' . t('task_items') . ' WHERE tid IN (' . implode(',', array_fill(0, count($chunk), '?')) . ')', $chunk)->fetchAll() as $r) $rows[$r['tid']] = $r;
        foreach ($tids as $tid) {
            $r = $rows[$tid] ?? null;
            if (!$r || (int)$r['list_id'] !== (int)$l['id'] || $r['deleted_at']) $x['gone'][] = $tid;
            else $x['tasks'][] = out_task($r, $l);
        }
        $lists[$l['lid']] = $x;
    }
    $out['lists'] = (object)$lists;
    return $out;
}

/** The account has the list open (and maybe a task of it): who else has it open, seen in the last seconds. */
function presence_of(array $l, array $u, string $client, string $tid): array
{
    if ($client !== '') {
        q('INSERT INTO ' . t('task_presence') . ' (list_id, client, user_id, tid, seen_at) VALUES (?,?,?,?,?) ON DUPLICATE KEY UPDATE user_id = VALUES(user_id), tid = VALUES(tid), seen_at = VALUES(seen_at)',
            [$l['id'], $client, $u['id'], $tid, now_utc()]);
        if (random_int(1, 40) === 1) q('DELETE FROM ' . t('task_presence') . ' WHERE seen_at < ?', [gmdate('Y-m-d H:i:s', time() - 600)]);
    }
    $rows = q('SELECT p.user_id, p.tid, u.name FROM ' . t('task_presence') . ' p JOIN ' . t('users') . ' u ON u.id = p.user_id WHERE p.list_id = ? AND p.seen_at > ? AND p.user_id <> ? ORDER BY p.seen_at DESC',
        [$l['id'], gmdate('Y-m-d H:i:s', time() - 25), $u['id']])->fetchAll();
    $out = [];
    foreach ($rows as $p) {
        $k = (int)$p['user_id'] . '/' . $p['tid'];
        if (!isset($out[$k])) $out[$k] = ['id' => (int)$p['user_id'], 'name' => (string)$p['name'], 'task' => $p['tid'] !== '' ? $p['tid'] : null, 'hue' => ((int)$p['user_id'] * 137) % 360];
    }
    return array_values($out);
}

function client_id($v): string
{
    return is_string($v) && preg_match('/^[A-Za-z0-9]{8,16}$/', $v) ? $v : '';
}

// ------------------------------------------------------------------ merging the changes of a task

/** Two values of a field as the app gives them (out_task): the same? */
function same_value($a, $b): bool
{
    return json_encode($a) === json_encode($b);
}

/** The subtasks: what the person changed (from base to mine) done on the ones of now (theirs), item by item (by id). */
function merge_checklist(array $base, array $mine, array $theirs): array
{
    $by = static function (array $l): array { $o = []; foreach ($l as $c) if (is_array($c) && isset($c['i'])) $o[(string)$c['i']] = $c; return $o; };
    [$B, $M, $T] = [$by($base), $by($mine), $by($theirs)];
    $out = [];
    foreach ($theirs as $c) {
        $id = (string)($c['i'] ?? '');
        if (isset($B[$id]) && !isset($M[$id])) continue; // taken away by the person
        if (isset($B[$id], $M[$id])) foreach (['t', 'd'] as $a) if (!same_value($M[$id][$a] ?? null, $B[$id][$a] ?? null)) $c[$a] = $M[$id][$a];
        $out[] = $c;
    }
    // the new ones of the person, after the one before them
    $prev = null;
    foreach ($mine as $c) {
        $id = (string)($c['i'] ?? '');
        if (!isset($B[$id]) && !isset($T[$id])) {
            $at = 0;
            if ($prev !== null) foreach ($out as $k => $y) if ((string)$y['i'] === $prev) $at = $k + 1;
            array_splice($out, $at, 0, [$c]);
        }
        $prev = $id;
    }
    return $out;
}

/** The labels: the ones of now, with the ones the person added and without the ones the person took away. */
function merge_set(array $base, array $mine, array $theirs): array
{
    $add = array_diff($mine, $base);
    $del = array_diff($base, $mine);
    return array_values(array_unique(array_merge(array_diff($theirs, $del), $add)));
}

const MERGED_FIELDS = ['title', 'notes', 'checklist', 'tags', 'priority', 'starred', 'start', 'due', 'time', 'remind', 'rrule', 'tz', 'col', 'assignee'];

/**
 * A change of a task based on what the person saw ($b['base']: the fields as out_task gave them) against the task as it is
 * now ($cur, out_task). Returns [the change to write, the fields somebody else changed in another way]. Without base (an
 * app of before, a change made offline) the change is written as it is.
 */
function merge_task_change(array $b, array $cur): array
{
    $base = is_array($b['base'] ?? null) ? $b['base'] : null;
    unset($b['base']);
    if ($base === null) return [$b, []];
    $conflicts = [];
    foreach (MERGED_FIELDS as $k) {
        if (!array_key_exists($k, $b) || !array_key_exists($k, $base)) continue;
        $was = $base[$k];
        $now = $cur[$k] ?? null;
        if (same_value($was, $now) || same_value($b[$k], $now)) continue; // nobody else changed it, or they did the same
        if ($k === 'checklist' && is_array($was) && is_array($b[$k])) { $b[$k] = merge_checklist($was, $b[$k], $now ?: []); continue; }
        if ($k === 'tags' && is_array($was) && is_array($b[$k])) { $b[$k] = merge_set($was, $b[$k], $now ?: []); continue; }
        $conflicts[] = $k;
    }
    return [$b, $conflicts];
}

// ------------------------------------------------------------------ sharing (only the owner)

function out_share(array $l): array
{
    $rows = q('SELECT s.id, s.email, s.role, s.write_until, s.ends_at, s.user_id, u.name FROM ' . t('task_shares') . ' s LEFT JOIN ' . t('users') . ' u ON u.id = s.user_id WHERE s.list_id = ? ORDER BY s.id', [$l['id']])->fetchAll();
    // until: the end of the writing (only for who can write); ended: it is past, they now only read; ends: the end of the access
    $people = array_map(fn($p) => ['id' => (int)$p['id'], 'email' => $p['email'], 'name' => $p['name'], 'role' => $p['role'], 'pending' => $p['user_id'] === null,
        'until' => $p['role'] === 'editor' ? iso($p['write_until']) : null, 'ended' => write_role((string)$p['role'], $p['write_until']) !== $p['role'], 'ends' => iso($p['ends_at'])], $rows);
    // who waits for the start of their access (plan: true), after them
    foreach (share_plans_of(t('task_share_plans'), (string)$l['id']) as $p) {
        $name = q('SELECT name FROM ' . t('users') . ' WHERE email = ? AND email_verified_at IS NOT NULL', [$p['email']])->fetchColumn();
        $people[] = ['id' => $p['id'], 'plan' => true, 'scheduled' => !$p['ended'], 'expired' => $p['ended'] !== null, 'email' => $p['email'], 'name' => $name ?: null, 'role' => $p['role'], 'pending' => false,
            'until' => $p['role'] === 'editor' && !empty($p['extra']['until']) ? iso($p['extra']['until']) : null, 'ended' => false, 'starts' => $p['starts'], 'ends' => $p['ends'], 'notify' => $p['notify']];
    }
    $o = q('SELECT name, email FROM ' . t('users') . ' WHERE id = ?', [$l['user_id']])->fetch() ?: ['name' => '', 'email' => ''];
    $links = array_map(fn($i) => ['id' => (int)$i['id'], 'role' => $i['role'], 'label' => $i['label'] ?? '', 'expires' => iso($i['expires_at']), 'used' => $i['used_at'] ? iso($i['used_at']) : null, 'by' => $i['name']],
        q('SELECT i.id, i.role, i.label, i.expires_at, i.used_at, u.name FROM ' . t('task_invites') . ' i LEFT JOIN ' . t('users') . ' u ON u.id = i.used_by WHERE i.list_id = ? ORDER BY i.id DESC LIMIT 50', [$l['id']])->fetchAll());
    return ['ok' => true, 'visibility' => $l['visibility'], 'linkRole' => $l['link_role'], 'owner' => ['name' => $o['name'], 'email' => $o['email']], 'people' => $people, 'links' => $links];
}

/**
 * A person gets access to a list now: the sharing of the window, and the start of an access on a schedule. $until: the
 * end of the writing (editors), $ends: the end of the access. $notify: the email (unless they turned it off).
 */
function grant_share(array $l, array $by, string $email, string $role, ?string $until, ?string $ends, bool $notify): void
{
    $row = q('SELECT id, name, ui_lang FROM ' . t('users') . ' WHERE email = ? AND email_verified_at IS NOT NULL', [$email])->fetch() ?: null;
    $new = !q('SELECT 1 FROM ' . t('task_shares') . ' WHERE list_id = ? AND email = ?', [$l['id'], $email])->fetchColumn();
    q('INSERT INTO ' . t('task_shares') . ' (list_id, user_id, email, role, write_until, ends_at, created_at) VALUES (?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE role = VALUES(role), write_until = VALUES(write_until), ends_at = VALUES(ends_at), user_id = COALESCE(user_id, VALUES(user_id))',
        [$l['id'], $row ? $row['id'] : null, $email, $role, $until, $ends, now_utc()]);
    share_plan_drop_email(t('task_share_plans'), (string)$l['id'], $email);
    touch_list_only($l, (int)$by['id']);
    // who already has an account may have asked not to be told by email (settings of SavTasks)
    $prefs = $row ? (json_decode((string)q('SELECT prefs FROM ' . t('task_profiles') . ' WHERE user_id = ?', [$row['id']])->fetchColumn(), true) ?: []) : [];
    if ($new && $notify && ($prefs['mailShare'] ?? true) !== false) {
        $lang = $row ? (string)$row['ui_lang'] : (string)($by['ui_lang'] ?? 'en');
        $lang = $lang === 'it' ? 'it' : 'en';
        $T = mail_t($lang);
        $vars = ['by' => $by['name'], 'title' => $l['name'], 'role' => $T['roles'][$role]];
        send_notice($email, $row ? (string)$row['name'] : '', $lang, fill($T['share_subject'], $vars), $T['share_title'],
            [$row ? fill($T['hello'], ['name' => $row['name']]) : $T['hello_plain'], fill($T['share_body'], $vars), share_ends_line($ends, $lang), $row ? '' : $T['share_signup']], app_url() . '#/l/' . $l['lid'], $T['share_button']);
    }
}

/** The plan of a person whose start has come: the access, as if shared now (nothing when the list is gone). */
function grant_planned(array $p): void
{
    $l = q('SELECT * FROM ' . t('task_lists') . ' WHERE id = ?', [(int)$p['item']])->fetch();
    if (!$l || $l['deleted_at'] || !shareable($l)) return;
    $by = q('SELECT * FROM ' . t('users') . ' WHERE id = ?', [$l['user_id']])->fetch();
    if (!$by || $by['status'] !== 'active') return;
    $until = $p['role'] === 'editor' && !empty($p['extra']['until']) ? (string)$p['extra']['until'] : null;
    $role = $until !== null && $until <= now_utc() ? 'viewer' : $p['role']; // writing for a time already over at the start
    grant_share($l, $by, $p['email'], $role, $role === 'editor' ? $until : null, $p['ends'], $p['notify']);
}

/** A person loses the access to a list: their tasks there go back to nobody (no more reminders of it for them). */
function share_gone(int $listId, ?int $userId, ?int $by): void
{
    if ($userId) {
        $tids = q('SELECT tid FROM ' . t('task_items') . ' WHERE list_id = ? AND assignee_id = ?', [$listId, $userId])->fetchAll(PDO::FETCH_COLUMN);
        if ($tids) q('UPDATE ' . t('task_items') . ' SET assignee_id = NULL WHERE list_id = ? AND assignee_id = ?', [$listId, $userId]);
        q('DELETE FROM ' . t('task_presence') . ' WHERE list_id = ? AND user_id = ?', [$listId, $userId]);
        touch_list($listId, $tids, $by);
    } else touch_list($listId, [], $by);
}

/** What has come of the access on a schedule (../../identity/share-plans.php): at the start of every request and from cron. */
function share_tick(): array
{
    return share_plans_tick(t('task_share_plans'), t('task_shares'), 'grant_planned',
        function (array $row): bool {
            $del = db()->prepare('DELETE FROM ' . t('task_shares') . ' WHERE id = ? AND ends_at IS NOT NULL AND ends_at <= ?');
            $del->execute([$row['id'], now_utc()]);
            if ($del->rowCount() < 1) return false;
            share_gone((int)$row['list_id'], $row['user_id'] !== null ? (int)$row['user_id'] : null, null);
            return true;
        },
        // who reaches the end of their access is kept as «Expired» (the owner sees them, can give it back or take them off)
        fn(array $r) => ['item' => (string)$r['list_id'], 'email' => $r['email'] ?: share_email_of($r['user_id'] !== null ? (int)$r['user_id'] : null), 'role' => (string)$r['role']]);
}

/** Shares sent to an address become those of the account that confirmed it. */
function claim_shares(array $u): void
{
    if (empty($u['email_verified_at'])) return;
    q('UPDATE ' . t('task_shares') . ' SET user_id = ? WHERE email = ? AND user_id IS NULL', [$u['id'], mb_strtolower((string)$u['email'])]);
}

/** Is a report on this list waiting for the administrators? (then a master may look at it, and it is logged) */
function list_reported(int $id): bool
{
    if (!function_exists('mod_tables')) return false;
    try {
        return (bool)q('SELECT 1 FROM ' . mod_t('reports') . " WHERE content_kind = 'list' AND content_id = ? AND status = 'open' LIMIT 1", [$id])->fetchColumn();
    } catch (PDOException $e) {
        return false;
    }
}

/** Who a task of the list is given to: nobody (null) or a person of the list (its owner, or somebody added to it). */
function clean_assignee(array $l, $v): ?int
{
    if ($v === null || $v === '' || $v === 0) return null;
    $id = (int)$v;
    foreach (list_people($l) as $p) if ($p['id'] === $id) return $id;
    fail('bad_assignee', 422);
}

/** The own lists among $ids that are with somebody else (people, a plan, the link for anyone): id => true. */
function shared_ids(array $lists): array
{
    $ids = array_map(fn($l) => (int)$l['id'], $lists);
    if (!$ids) return [];
    $in = implode(',', $ids);
    $out = [];
    foreach ($lists as $l) if (($l['visibility'] ?? 'private') === 'link') $out[(int)$l['id']] = true;
    foreach (q('SELECT DISTINCT list_id FROM ' . t('task_shares') . " WHERE list_id IN ($in)")->fetchAll(PDO::FETCH_COLUMN) as $id) $out[(int)$id] = true;
    foreach (q('SELECT DISTINCT item FROM ' . t('task_share_plans') . " WHERE ended_at IS NULL AND item IN ('" . implode("','", $ids) . "')")->fetchAll(PDO::FETCH_COLUMN) as $id) $out[(int)$id] = true;
    return $out;
}

/** Every list the account has, its own and the ones of others, as the app sees them. */
function all_lists_out(array $u, array $own, array $others): array
{
    $sh = shared_ids($own);
    return array_merge(array_map(fn($l) => list_out($l, 'owner', isset($sh[(int)$l['id']])), $own), array_map(fn($l) => list_out($l), $others));
}
