<?php
/**
 * SavDrive — who can do what with a file or folder of somebody else.
 *
 * The owner of a file or folder can do everything. Other people get a level (a row of `shares`, by email: also people
 * without an account yet), from the weakest:
 *   view     sees that it exists, cannot open it (nor see what a folder contains)
 *   read     opens and downloads it
 *   comment  read + comments
 *   add      comment + uploads and new folders, never over what is there: a name already taken gets "(2)", "(3)"… (no
 *            renames, no new contents, nothing moved or deleted). For folders where others only bring things (an album)
 *   write    comment + uploads, new folders and files, renames, new contents
 *   move     write + moves things inside the shared folder
 *   delete   move + puts things into the trash (of the owner)
 *   none     no access: excludes a person here (and below) from what they would get from a folder above
 *
 * A level given on a folder holds for everything inside it, at any depth, until a level for the same person on a folder
 * (or file) below changes it: the nearest one wins. So "A, B and C on folder 1, but not B on folder 1.1" is a row for B
 * with `none` on 1.1. Only the owner manages the levels. What people create inside a folder of somebody else belongs to
 * the owner of the folder (and counts in their space); `created_by` says who made it.
 */

declare(strict_types=1);

const LEVELS = ['view' => 1, 'read' => 2, 'comment' => 3, 'add' => 4, 'write' => 5, 'move' => 6, 'delete' => 7, 'owner' => 9];
const SHARE_ROLES = ['none', 'view', 'read', 'comment', 'add', 'write', 'move', 'delete'];

function level(?string $role): int
{
    return $role === null ? 0 : (LEVELS[$role] ?? 0);
}

/** The level of a person on a file or folder: 'owner', one of the levels, or null (no access, or only through other ways). */
function node_role(array $u, array $n): ?string
{
    if ((int)$n['user_id'] === (int)$u['id']) return 'owner';
    static $memo = [];
    $email = mb_strtolower((string)$u['email']);
    $key = $email . '|' . $n['id'];
    if (array_key_exists($key, $memo)) return $memo[$key];
    $cur = $n;
    for ($i = 0; $cur && $i <= MAX_DEPTH + 1; $i++) {
        $st = db()->prepare('SELECT role FROM ' . t('shares') . ' WHERE node_id = ? AND email = ?');
        $st->execute([$cur['id'], $email]);
        $role = $st->fetchColumn();
        if ($role !== false) return $memo[$key] = ($role === 'none' ? null : (string)$role);
        if ($cur['parent_id'] === null) break;
        $st = db()->prepare('SELECT * FROM ' . t('nodes') . ' WHERE id = ?');
        $st->execute([$cur['parent_id']]);
        $cur = $st->fetch() ?: null;
    }
    return $memo[$key] = null;
}

/**
 * The levels of a person in the whole tree of an owner: [node id => role], only where they have one. One pass from the
 * top: each node has its own row, or the level of its folder.
 */
function tree_roles(array $u, int $ownerId): array
{
    $email = mb_strtolower((string)$u['email']);
    $st = db()->prepare('SELECT s.node_id, s.role FROM ' . t('shares') . ' s JOIN ' . t('nodes') . ' n ON n.id = s.node_id WHERE s.email = ? AND n.user_id = ?');
    $st->execute([$email, $ownerId]);
    $own = array_column($st->fetchAll(), 'role', 'node_id');
    if (!$own) return [];
    $st = db()->prepare('SELECT id, parent_id FROM ' . t('nodes') . ' WHERE user_id = ? AND trashed_at IS NULL');
    $st->execute([$ownerId]);
    $kids = [];
    foreach ($st->fetchAll() as $r) $kids[(int)$r['parent_id']][] = (int)$r['id'];
    $out = [];
    $walk = function (int $id, ?string $inherited, int $depth) use (&$walk, &$kids, &$own, &$out): void {
        $role = array_key_exists($id, $own) ? $own[$id] : $inherited;
        if ($role !== null && $role !== 'none') $out[$id] = $role;
        if ($depth <= MAX_DEPTH) foreach ($kids[$id] ?? [] as $k) $walk($k, $role, $depth + 1);
    };
    foreach ($kids[0] ?? [] as $top) $walk($top, null, 0);
    return $out;
}

/** A file or folder the person can reach with at least $need ('view', 'read', … or 'owner'); otherwise "not found". */
function reach_node(array $u, $uid, string $need = 'read', ?string $kind = null): array
{
    $n = is_string($uid) ? node_by_uid($uid) : null;
    if (!$n || ($kind && $n['kind'] !== $kind)) fail('not_found', 404);
    $role = node_role($u, $n);
    if ($role === null) fail('not_found', 404);
    if (level($role) < level($need)) fail('forbidden', 403);
    if ($role !== 'owner' && !owner_active((int)$n['user_id'])) fail('not_found', 404);
    $n['role'] = $role;
    return $n;
}

/** The folder a request points to, with at least $need: null = My drive of the person (always theirs). */
function reach_folder(array $u, $uid, string $need = 'write'): ?array
{
    if ($uid === null || $uid === '' || $uid === 'root') return null;
    $f = reach_node($u, $uid, $need, 'folder');
    if ($f['trashed_at']) fail('in_trash', 409);
    return $f;
}

/** The owner of what is shared can still use SavDrive (a deactivated account shares nothing). */
function owner_active(int $ownerId): bool
{
    static $memo = [];
    if (!isset($memo[$ownerId])) {
        $st = db()->prepare('SELECT status, activated FROM ' . t('users') . ' WHERE id = ?');
        $st->execute([$ownerId]);
        $o = $st->fetch();
        $memo[$ownerId] = $o && $o['status'] === 'active' && (int)$o['activated'] === 1;
    }
    return $memo[$ownerId];
}

/** Names of accounts by id (for "shared by", "uploaded by", comments). */
function names_by_id(array $ids): array
{
    $ids = array_values(array_unique(array_filter(array_map('intval', $ids))));
    if (!$ids) return [];
    return array_column(db()->query('SELECT id, name FROM ' . t('users') . ' WHERE id IN (' . implode(',', $ids) . ')')->fetchAll(), 'name', 'id');
}

/** How many people have a level of their own on each of these nodes (for the "shared" mark of the owner). */
function share_counts(array $nodeIds): array
{
    $nodeIds = array_values(array_unique(array_map('intval', $nodeIds)));
    if (!$nodeIds) return [];
    $st = db()->query('SELECT node_id, COUNT(*) c FROM ' . t('shares') . " WHERE role <> 'none' AND node_id IN (" . implode(',', $nodeIds) . ') GROUP BY node_id');
    return array_map('intval', array_column($st->fetchAll(), 'c', 'node_id'));
}

/**
 * For things of their owner: how many people reach each one from a folder above (the nearest level decides, «No
 * access» does not count, nor who has a level of their own on the thing: those are in share_counts), and the nearest
 * folder that gives one of them. [id => ['n' => count, 'from' => ['id' => uid, 'name' => name]]]
 */
function people_up_counts(array $rows): array
{
    static $above = []; // parent id => [email => [role, uid, name]], the nearest folder first
    $rows = array_values(array_filter($rows, fn($n) => $n['parent_id'] !== null));
    if (!$rows) return [];
    $here = [];
    $st = db()->query('SELECT node_id, email FROM ' . t('shares') . ' WHERE node_id IN (' . implode(',', array_map(fn($n) => (int)$n['id'], $rows)) . ')');
    foreach ($st->fetchAll() as $r) $here[(int)$r['node_id']][$r['email']] = true;
    $one = db()->prepare('SELECT * FROM ' . t('nodes') . ' WHERE id = ?');
    $of = db()->prepare('SELECT email, role FROM ' . t('shares') . ' WHERE node_id = ?');
    $out = [];
    foreach ($rows as $n) {
        $p = (int)$n['parent_id'];
        if (!isset($above[$p])) {
            $map = [];
            $one->execute([$p]);
            if ($pn = $one->fetch()) foreach (array_reverse(node_path($pn)) as $i => $c) {
                $of->execute([$c['id']]);
                foreach ($of->fetchAll() as $r) $map[$r['email']] ??= [$r['role'], $i, $c['uid'], $c['name']];
            }
            $above[$p] = $map;
        }
        $c = 0;
        $from = null;
        foreach ($above[$p] as $e => [$role, $depth, $uid, $name]) {
            if ($role === 'none' || !empty($here[(int)$n['id']][$e])) continue;
            $c++;
            if ($from === null || $depth < $from[0]) $from = [$depth, $uid, $name];
        }
        if ($c) $out[(int)$n['id']] = ['n' => $c, 'from' => ['id' => $from[1], 'name' => $from[2]]];
    }
    return $out;
}

/**
 * The people of a file or folder, for its owner: those with a level of their own here, and those who get one from a
 * folder above (with the folder it comes from). [email => {email, name, role, here, from}]
 */
function node_people(array $n): array
{
    $chain = array_reverse(node_path($n)); // this node first, then up to My drive
    $out = [];
    foreach ($chain as $i => $c) {
        $st = db()->prepare('SELECT s.email, s.role, s.ends_at, u.name FROM ' . t('shares') . ' s LEFT JOIN ' . t('users') . ' u ON u.email = s.email WHERE s.node_id = ? ORDER BY s.id');
        $st->execute([$c['id']]);
        foreach ($st->fetchAll() as $r) {
            if (isset($out[$r['email']])) {
                // a nearer level already decides; for one set here, what a folder above would give instead ("As above")
                if ($out[$r['email']]['here'] && $out[$r['email']]['above'] === null) $out[$r['email']]['above'] = ['role' => $r['role'], 'id' => $c['uid'], 'name' => $c['name']];
                continue;
            }
            // ends: the end of the access (of a level set here)
            $out[$r['email']] = ['email' => $r['email'], 'name' => $r['name'], 'role' => $r['role'], 'here' => $i === 0, 'from' => $i === 0 ? null : ['id' => $c['uid'], 'name' => $c['name']], 'above' => null,
                'ends' => $i === 0 ? iso($r['ends_at']) : null];
        }
    }
    // who waits for the start of a level here
    return array_merge(array_values($out), node_plans($n));
}

// ---------------------------------------------------------------- people on a schedule (../../identity/share-plans.php)

require_once dirname(__DIR__, 2) . '/identity/share-plans.php';

/**
 * A person gets a level here now: the sharing of the window, and the start of an access on a schedule. $ends: the end of
 * the access (then the level here goes, as if the owner took it away). The email only to who could not reach it before.
 */
function grant_people(array $n, array $by, string $email, string $role, ?string $ends, bool $notify): void
{
    $had = node_role(['id' => 0, 'email' => $email], $n);
    db()->prepare('INSERT INTO ' . t('shares') . ' (node_id, email, role, ends_at, created_by, created_at) VALUES (?,?,?,?,?,?) ON DUPLICATE KEY UPDATE role = VALUES(role), ends_at = VALUES(ends_at)')->execute([$n['id'], $email, $role, $ends, $by['id'], now_utc()]);
    share_plan_drop_email(t('share_plans'), (string)$n['id'], $email);
    // an email to who gets in (not for a change of level or an exclusion)
    if ($notify && $role !== 'none' && $had === null && mail_settings() && !too_many_attempts('share_mail', 60, 60)) {
        record_attempt('share_mail');
        $st = db()->prepare('SELECT name, ui_lang FROM ' . t('users') . ' WHERE email = ?');
        $st->execute([$email]);
        $to = $st->fetch() ?: ['name' => '', 'ui_lang' => (string)($by['ui_lang'] ?? 'en')];
        $L = in_array($to['ui_lang'], LANGS, true) ? $to['ui_lang'] : 'en';
        $T = mail_t($L);
        send_notice($email, (string)$to['name'], $L, fill($T['dshare_subject'], ['by' => $by['name'], 'name' => $n['name']]), $T['dshare_title'],
            [$to['name'] ? fill($T['hello'], ['name' => $to['name']]) : $T['hello_plain'], fill($T['dshare_body'], ['by' => $by['name'], 'name' => $n['name'], 'role' => $T['levels'][$role] ?? $role]), share_ends_line($ends, $L), $T['dshare_signup']],
            app_url() . '#/' . ($n['kind'] === 'folder' ? 'f/' . $n['uid'] : 'withme'), $T['dshare_button']);
    }
}

/** The plan of a person whose start has come: the level, as if given now (nothing when the file or folder is gone or in the trash). */
function grant_planned(array $p): void
{
    $st = db()->prepare('SELECT * FROM ' . t('nodes') . ' WHERE id = ?');
    $st->execute([(int)$p['item']]);
    $n = $st->fetch();
    if (!$n || $n['trashed_at']) return;
    $st = db()->prepare('SELECT * FROM ' . t('users') . ' WHERE id = ?');
    $st->execute([$n['user_id']]);
    $by = $st->fetch();
    if (!$by || $by['status'] !== 'active' || mb_strtolower((string)$by['email']) === $p['email']) return;
    grant_people($n, $by, $p['email'], $p['role'], $p['ends'], $p['notify']);
}

/** What has come of the access on a schedule: at the start of every request (API, WebDAV) and from cron. */
function share_tick(): array
{
    // who reaches the end of their level is kept as «Expired» (the owner sees them, can give it back or take them off)
    return share_plans_tick(t('share_plans'), t('shares'), 'grant_planned', null,
        fn(array $r) => ['item' => (string)$r['node_id'], 'email' => (string)$r['email'], 'role' => (string)$r['role']]);
}

/** Who waits for the start of a level on this file or folder, for its owner (after node_people). */
function node_plans(array $n): array
{
    $out = [];
    foreach (share_plans_of(t('share_plans'), (string)$n['id']) as $p) {
        $st = db()->prepare('SELECT name FROM ' . t('users') . ' WHERE email = ?');
        $st->execute([$p['email']]);
        $out[] = ['email' => $p['email'], 'name' => $st->fetchColumn() ?: null, 'role' => $p['role'], 'here' => true, 'from' => null, 'above' => null,
            'plan' => $p['id'], 'scheduled' => !$p['ended'], 'expired' => $p['ended'] !== null, 'starts' => $p['starts'], 'ends' => $p['ends'], 'notify' => $p['notify']];
    }
    return $out;
}
