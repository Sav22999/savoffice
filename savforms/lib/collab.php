<?php
/**
 * SavForms — working together on a form, as in SavDocuments.
 *
 * Who can open a form (form_role): its owner; the people it is shared with (form_shares: viewer sees the questions,
 * the settings and the answers; commenter also comments on them; editor also changes them and deletes answers; writing
 * can end at a time, then they only read); whoever opened the link for collaborators while it is on (link_role, link_key). The link to answer
 * (#/f/<form>) is another thing: it never opens the editor. A form in the trash or suspended by the administrators
 * opens only for its owner.
 *
 * Changes travel as operations (forms.sync), applied here one by one on the form locked in a transaction:
 *   {t:'set', id, q, v}          a question as it is now; v: the version it started from. Changed by someone else
 *                                meanwhile: refused, the question as it is goes back and the browser merges the two
 *   {t:'ins', id, after, q}      a new question after another ('' = first)
 *   {t:'del', id}                {t:'mov', id, after}
 *   {t:'meta', k, val, v}        a part of the form: title, descr, theme, settings, accepting, opens, closes, tz, inCalendar
 * Each question and each part has its version (form_forms.vers: by id, the parts as "~title"…; missing = 1); every
 * change saved is one revision (rev) with its operations in form_ops, which the others receive.
 */

declare(strict_types=1);

require_once dirname(__DIR__, 2) . '/identity/share-plans.php';

// commenter: reads and comments (as in SavDocuments and SavPresentations), without changing the form or its answers
const FORM_ROLES = ['viewer', 'commenter', 'editor', 'owner'];
const META_KEYS = ['title', 'descr', 'theme', 'settings', 'accepting', 'opens', 'closes', 'tz', 'inCalendar'];

function form_role_rank(string $r): int
{
    $i = array_search($r, FORM_ROLES, true);
    return $i === false ? -1 : (int)$i;
}

/** Writing for a time: once write_until is past, who could change the form can only look at it. */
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

function share_role($v): string
{
    if (!in_array($v, ['viewer', 'commenter', 'editor'], true)) fail('bad_request', 422);
    return $v;
}

function form_suspended(array $f): bool
{
    return function_exists('mod_is_suspended') && mod_is_suspended('form', (int)$f['id']);
}

/** The role of a person on a form (owner, editor, commenter, viewer), or null when they cannot open it. */
function form_role(array $f, ?array $u): ?string
{
    if (!$u || $u['status'] !== 'active' || empty($u['email_verified_at'])) return null;
    if ((int)$f['user_id'] === (int)$u['id']) return 'owner';
    if ($f['deleted_at'] || form_suspended($f)) return null;
    $x = q('SELECT (SELECT status FROM ' . t('users') . ' WHERE id = ?) os,
        (SELECT CONCAT(role, \'|\', COALESCE(write_until, \'\')) FROM ' . t('form_shares') . ' WHERE form_id = ? AND user_id = ?) sh,
        (SELECT link_key FROM ' . t('form_visits') . ' WHERE form_id = ? AND user_id = ?) lk', [$f['user_id'], $f['id'], $u['id'], $f['id'], $u['id']])->fetch();
    if (($x['os'] ?? '') !== 'active') return null; // the account of the owner blocked: its forms are closed to the others
    $role = null;
    if ($x['sh'] !== null) {
        [$r, $until] = explode('|', (string)$x['sh'], 2);
        $role = write_role($r, $until !== '' ? $until : null);
    }
    if ($f['link_role'] && $f['link_key'] && $x['lk'] !== null && hash_equals((string)$f['link_key'], (string)$x['lk'])) {
        if ($role === null || form_role_rank((string)$f['link_role']) > form_role_rank($role)) $role = (string)$f['link_role'];
    }
    return $role;
}

/**
 * The form and the role of the person, or not_found (whether it exists is not told). $min: the least role needed
 * (forbidden otherwise). $trash: the owner reaches it also in the trash. A collaborator of a suspended form is told so.
 */
function require_form(array $u, $fid, string $min = 'viewer', bool $lock = false, bool $trash = false): array
{
    $fid = valid_code($fid);
    $f = $fid !== '' ? q('SELECT * FROM ' . t('form_forms') . ' WHERE fid = ?' . ($lock ? ' FOR UPDATE' : ''), [$fid])->fetch() : null;
    if (!$f) fail('not_found', 404);
    $role = form_role($f, $u);
    if ($role === null) {
        if (!$f['deleted_at'] && form_suspended($f) && q('SELECT 1 FROM ' . t('form_shares') . ' WHERE form_id = ? AND user_id = ?', [$f['id'], $u['id']])->fetchColumn()) fail('suspended', 403);
        fail('not_found', 404);
    }
    if ($f['deleted_at'] && !$trash) fail('not_found', 404);
    if (form_role_rank($role) < form_role_rank($min)) fail('forbidden', 403);
    return [$f, $role];
}

// ------------------------------------------------------------------ the parts of a form and their versions

function form_vers(array $f): array
{
    $v = json_decode((string)($f['vers'] ?? ''), true);
    return is_array($v) ? $v : [];
}

function ver_of(array $vers, string $k): int
{
    return max(1, (int)($vers[$k] ?? 1));
}

/** A part of the form as the editor has it. */
function meta_value(array $f, string $k)
{
    switch ($k) {
        case 'title': return (string)$f['title'];
        case 'descr': return (string)$f['descr'];
        case 'theme': return theme_of($f);
        case 'settings': return settings_of($f);
        case 'accepting': return (bool)$f['accepting'];
        case 'opens': return iso($f['opens_at']);
        case 'closes': return iso($f['closes_at']);
        case 'tz': return (string)$f['tz'];
        case 'inCalendar': return (bool)$f['in_calendar'];
    }
    return null;
}

/** The versions the editor starts from: {id or "~part": version}, only the ones above 1. */
function out_vers(array $f): object
{
    return (object)form_vers($f);
}

/** A question sent by the editor, cleaned as every save, with its id; null when it is not one. */
function clean_one($q, string $id): ?array
{
    if (!is_array($q)) return null;
    $q['id'] = $id;
    $c = clean_questions([$q], false);
    return $c && $c[0]['id'] === $id ? $c[0] : null;
}

function valid_item_id($v): bool
{
    return is_string($v) && preg_match('/^[a-z0-9]{3,12}$/', $v) === 1;
}

/**
 * Applies the operations of one browser to the form ($f: the row, locked; changed here). Returns [applied operations
 * (what the others receive, with the questions as saved and their new versions), refused ones (with what is there now),
 * the columns to write].
 */
function apply_form_ops(array &$f, array $ops): array
{
    $items = questions_of($f);
    $vers = form_vers($f);
    $pos = [];
    $reindex = function () use (&$items, &$pos) {
        $pos = [];
        foreach ($items as $i => $x) $pos[$x['id']] = $i;
    };
    $reindex();
    $done = [];
    $refused = [];
    $cols = [];
    $touched = false;
    foreach (array_slice($ops, 0, 2000) as $op) {
        if (!is_array($op)) continue;
        $type = $op['t'] ?? '';
        if ($type === 'meta') {
            $k = (string)($op['k'] ?? '');
            if (!in_array($k, META_KEYS, true)) continue;
            $vk = '~' . $k;
            if ((int)($op['v'] ?? 0) !== ver_of($vers, $vk)) {
                $refused[] = ['t' => 'meta', 'k' => $k, 'val' => meta_value($f, $k), 'v' => ver_of($vers, $vk)];
                continue;
            }
            $val = $op['val'] ?? null;
            $before = $f;
            switch ($k) {
                case 'title': $f['title'] = clean_line($val, 200); $cols['title'] = $f['title']; break;
                case 'descr': $f['descr'] = clean_text($val, 5000); $cols['descr'] = $f['descr']; break;
                case 'theme': $f['theme'] = json_out(clean_theme($val)); $cols['theme'] = $f['theme']; break;
                case 'settings': $f['settings'] = json_out(clean_settings($val)); $cols['settings'] = $f['settings']; break;
                case 'accepting': $f['accepting'] = !empty($val) ? 1 : 0; $cols['accepting'] = $f['accepting']; break;
                case 'opens': $f['opens_at'] = utc_time($val); $cols['opens_at'] = $f['opens_at']; break;
                case 'closes': $f['closes_at'] = utc_time($val); $cols['closes_at'] = $f['closes_at']; break;
                case 'tz': $f['tz'] = valid_tz($val, (string)$f['tz']); $cols['tz'] = $f['tz']; break;
                case 'inCalendar': $f['in_calendar'] = !empty($val) ? 1 : 0; $cols['in_calendar'] = $f['in_calendar']; break;
            }
            // opening after closing: the change is refused, with what is there
            if (($k === 'opens' || $k === 'closes') && $f['opens_at'] && $f['closes_at'] && $f['opens_at'] >= $f['closes_at']) {
                $f = $before;
                unset($cols[$k === 'opens' ? 'opens_at' : 'closes_at']);
                $refused[] = ['t' => 'meta', 'k' => $k, 'val' => meta_value($f, $k), 'v' => ver_of($vers, $vk), 'error' => 'dates_order'];
                continue;
            }
            $vers[$vk] = ver_of($vers, $vk) + 1;
            $done[] = ['t' => 'meta', 'k' => $k, 'val' => meta_value($f, $k), 'v' => $vers[$vk]];
            continue;
        }
        $id = $op['id'] ?? '';
        if (!valid_item_id($id)) continue;
        $after = isset($op['after']) && valid_item_id($op['after']) ? $op['after'] : '';
        if ($type === 'set') {
            $q = clean_one($op['q'] ?? null, $id);
            if (!$q) continue;
            if (!isset($pos[$id])) { // deleted by someone else while it was being changed: it comes back, at the end
                if (count($items) >= MAX_QUESTIONS) continue;
                $last = $items ? $items[count($items) - 1]['id'] : '';
                $items[] = $q;
                $reindex();
                $vers[$id] = 1;
                $done[] = ['t' => 'ins', 'id' => $id, 'after' => $last, 'q' => $q, 'v' => 1];
                $touched = true;
                continue;
            }
            if ((int)($op['v'] ?? 0) !== ver_of($vers, $id)) {
                $refused[] = ['t' => 'set', 'id' => $id, 'q' => $items[$pos[$id]], 'v' => ver_of($vers, $id)];
                continue;
            }
            $items[$pos[$id]] = $q;
            $vers[$id] = ver_of($vers, $id) + 1;
            $done[] = ['t' => 'set', 'id' => $id, 'q' => $q, 'v' => $vers[$id]];
            $touched = true;
        } elseif ($type === 'ins') {
            if (isset($pos[$id]) || count($items) >= MAX_QUESTIONS) continue;
            $q = clean_one($op['q'] ?? null, $id);
            if (!$q) continue;
            $at = $after === '' ? 0 : (isset($pos[$after]) ? $pos[$after] + 1 : count($items));
            array_splice($items, $at, 0, [$q]);
            $reindex();
            $vers[$id] = 1;
            $done[] = ['t' => 'ins', 'id' => $id, 'after' => $at === 0 ? '' : $items[$at - 1]['id'], 'q' => $q, 'v' => 1];
            $touched = true;
        } elseif ($type === 'del') {
            if (!isset($pos[$id])) continue;
            array_splice($items, $pos[$id], 1);
            $reindex();
            unset($vers[$id]);
            $done[] = ['t' => 'del', 'id' => $id];
            $touched = true;
        } elseif ($type === 'mov') {
            if (!isset($pos[$id]) || $after === $id) continue;
            $x = array_splice($items, $pos[$id], 1);
            $reindex();
            $at = $after === '' ? 0 : (isset($pos[$after]) ? $pos[$after] + 1 : count($items));
            array_splice($items, $at, 0, $x);
            $reindex();
            $done[] = ['t' => 'mov', 'id' => $id, 'after' => $at === 0 ? '' : $items[$at - 1]['id']];
            $touched = true;
        }
    }
    if ($touched) {
        // the jumps that no longer lead forward (a section moved or deleted) go: the questions they were in change too
        $before = [];
        foreach ($items as $x) $before[$x['id']] = json_out($x);
        $items = clean_jumps($items);
        $reindex();
        $final = [];
        foreach ($items as $x) $final[$x['id']] = $x;
        foreach ($done as &$d) {
            if (($d['t'] === 'set' || $d['t'] === 'ins') && isset($final[$d['id']])) $d['q'] = $final[$d['id']];
        }
        unset($d);
        $named = array_flip(array_map(fn($d) => $d['id'] ?? '', array_filter($done, fn($d) => $d['t'] === 'set' || $d['t'] === 'ins')));
        foreach ($items as $x) {
            if ($before[$x['id']] === json_out($x)) continue;
            $vers[$x['id']] = ver_of($vers, $x['id']) + 1;
            if (!isset($named[$x['id']])) $done[] = ['t' => 'set', 'id' => $x['id'], 'q' => $x, 'v' => $vers[$x['id']]];
        }
        foreach ($done as &$d) {
            if (($d['t'] === 'set' || $d['t'] === 'ins') && isset($final[$d['id']])) $d['v'] = ver_of($vers, $d['id']);
        }
        unset($d);
        $content = json_out($items);
        if (strlen($content) > MAX_FORM_BYTES) fail('too_big', 413);
        $f['content'] = $content;
        $cols['content'] = $content;
    }
    if ($done) {
        $f['vers'] = json_out((object)$vers);
        $cols['vers'] = $f['vers'];
    }
    return [$done, $refused, $cols];
}

/** Writes the changed form and its operations; returns the new revision. Inside a transaction, the form locked. */
function save_form_ops(array $f, array $cols, array $done, string $client, ?int $uid): int
{
    $rev = (int)$f['rev'] + 1;
    $cols['rev'] = $rev;
    $cols['updated_at'] = now_utc();
    $set = implode(', ', array_map(fn($c) => "`$c` = ?", array_keys($cols)));
    q('UPDATE ' . t('form_forms') . " SET $set WHERE id = ?", array_merge(array_values($cols), [$f['id']]));
    q('INSERT INTO ' . t('form_ops') . ' (form_id, rev, client, user_id, ops, created_at) VALUES (?,?,?,?,?,?)', [$f['id'], $rev, $client, $uid, json_out($done), now_utc()]);
    if ($rev % 50 === 0) q('DELETE FROM ' . t('form_ops') . ' WHERE form_id = ? AND rev < ?', [$f['id'], $rev - KEEP_OPS]);
    return $rev;
}

/**
 * The parts sent whole by forms.save (the menu of the home, older versions of the app) as operations on what is there
 * now: they replace it, as they always did, and the others receive them like any change.
 */
function ops_from_save(array $f, array $b): array
{
    $vers = form_vers($f);
    $ops = [];
    $map = ['title' => 'title', 'descr' => 'descr', 'theme' => 'theme', 'settings' => 'settings', 'accepting' => 'accepting', 'opens' => 'opens', 'closes' => 'closes', 'tz' => 'tz', 'inCalendar' => 'inCalendar'];
    foreach ($map as $key => $k) if (array_key_exists($key, $b)) $ops[] = ['t' => 'meta', 'k' => $k, 'val' => $b[$key], 'v' => ver_of($vers, '~' . $k)];
    if (array_key_exists('items', $b) && is_array($b['items'])) {
        $old = [];
        foreach (questions_of($f) as $x) $old[$x['id']] = $x;
        // the ids the editor sent (a new question may still have none: one is made), at most MAX_QUESTIONS
        $seen = [];
        $new = [];
        foreach (array_slice(array_values(array_filter($b['items'], 'is_array')), 0, MAX_QUESTIONS) as $x) {
            $id = valid_item_id($x['id'] ?? null) && !isset($seen[$x['id']]) ? $x['id'] : substr(bin2hex(random_bytes(5)), 0, 8);
            $seen[$id] = true;
            $x['id'] = $id;
            $new[] = $x;
        }
        foreach ($old as $id => $x) if (!isset($seen[$id])) $ops[] = ['t' => 'del', 'id' => $id];
        // moves only when the order of the questions kept changed; a question sent again as it was changes nothing
        $moved = array_values(array_filter(array_column($new, 'id'), fn($id) => isset($old[$id]))) !== array_values(array_filter(array_keys($old), fn($id) => isset($seen[$id])));
        $prev = '';
        foreach ($new as $x) {
            if (!isset($old[$x['id']])) $ops[] = ['t' => 'ins', 'id' => $x['id'], 'after' => $prev, 'q' => $x];
            else {
                if ($moved) $ops[] = ['t' => 'mov', 'id' => $x['id'], 'after' => $prev];
                $c = clean_one($x, $x['id']);
                if ($c && json_out($c) !== json_out($old[$x['id']])) $ops[] = ['t' => 'set', 'id' => $x['id'], 'q' => $x, 'v' => ver_of($vers, $x['id'])];
            }
            $prev = $x['id'];
        }
    }
    return $ops;
}

/** Marks this browser as present on the form (on a question, or '') and returns the others. */
function form_presence(array $f, array $u, string $client, string $item): array
{
    if ($client !== '') {
        q('INSERT INTO ' . t('form_presence') . ' (form_id, client, user_id, item, seen_at) VALUES (?,?,?,?,?) ON DUPLICATE KEY UPDATE user_id = VALUES(user_id), item = VALUES(item), seen_at = VALUES(seen_at)',
            [$f['id'], $client, $u['id'], $item, now_utc()]);
        if (random_int(1, 40) === 1) q('DELETE FROM ' . t('form_presence') . ' WHERE seen_at < ?', [gmdate('Y-m-d H:i:s', time() - 600)]);
    }
    $rows = q('SELECT p.client, p.item, p.user_id, u.name FROM ' . t('form_presence') . ' p JOIN ' . t('users') . ' u ON u.id = p.user_id WHERE p.form_id = ? AND p.seen_at > ? AND p.client <> ?',
        [$f['id'], gmdate('Y-m-d H:i:s', time() - 25), $client])->fetchAll();
    return array_map(fn($p) => ['client' => $p['client'], 'name' => $p['name'], 'item' => $p['item'], 'me' => (int)$p['user_id'] === (int)$u['id'], 'hue' => ((int)$p['user_id'] * 137) % 360], $rows);
}

// ------------------------------------------------------------------ sharing

/** The window of sharing of the owner: the owner, the people (and who waits for their start), the link for collaborators, the single-use links. */
function out_share(array $f): array
{
    $rows = q('SELECT s.id, s.email, s.role, s.write_until, s.ends_at, s.user_id, u.name FROM ' . t('form_shares') . ' s LEFT JOIN ' . t('users') . ' u ON u.id = s.user_id WHERE s.form_id = ? ORDER BY s.id', [$f['id']])->fetchAll();
    $people = array_map(fn($p) => ['id' => (int)$p['id'], 'email' => $p['email'], 'name' => $p['name'], 'role' => $p['role'], 'pending' => $p['user_id'] === null,
        'until' => $p['role'] === 'editor' ? iso($p['write_until']) : null, 'ended' => write_role((string)$p['role'], $p['write_until']) !== $p['role'], 'ends' => iso($p['ends_at'])], $rows);
    foreach (share_plans_of(t('form_share_plans'), (string)$f['id']) as $p) {
        $name = q('SELECT name FROM ' . t('users') . ' WHERE email = ? AND email_verified_at IS NOT NULL', [$p['email']])->fetchColumn();
        $people[] = ['id' => $p['id'], 'plan' => true, 'scheduled' => !$p['ended'], 'expired' => $p['ended'] !== null, 'email' => $p['email'], 'name' => $name ?: null, 'role' => $p['role'], 'pending' => false,
            'until' => $p['role'] === 'editor' && !empty($p['extra']['until']) ? iso($p['extra']['until']) : null, 'ended' => false, 'starts' => $p['starts'], 'ends' => $p['ends'], 'notify' => $p['notify']];
    }
    $o = q('SELECT name, email FROM ' . t('users') . ' WHERE id = ?', [$f['user_id']])->fetch() ?: ['name' => '', 'email' => ''];
    $links = array_map(fn($l) => ['id' => (int)$l['id'], 'role' => $l['role'], 'label' => $l['label'] ?? '', 'expires' => iso($l['expires_at']), 'used' => $l['used_at'] ? iso($l['used_at']) : null, 'by' => $l['name']],
        q('SELECT i.id, i.role, i.label, i.expires_at, i.used_at, u.name FROM ' . t('form_invites') . ' i LEFT JOIN ' . t('users') . ' u ON u.id = i.used_by WHERE i.form_id = ? ORDER BY i.id DESC LIMIT 50', [$f['id']])->fetchAll());
    return ['ok' => true, 'owner' => ['name' => $o['name'], 'email' => $o['email']], 'people' => $people, 'links' => $links,
        'linkRole' => $f['link_role'] ?: null, 'linkKey' => $f['link_role'] ? $f['link_key'] : null];
}

/** How many people a form is shared with (and wait for their access), for the cards of the home. */
function share_count(int $formId): int
{
    return (int)q('SELECT (SELECT COUNT(*) FROM ' . t('form_shares') . ' WHERE form_id = ?) + (SELECT COUNT(*) FROM ' . t('form_share_plans') . ' WHERE item = ? AND ended_at IS NULL)', [$formId, (string)$formId])->fetchColumn();
}

/**
 * A person gets access to a form now: the sharing of the window, and the start of an access on a schedule. $until: the
 * end of the writing (editors), $ends: the end of the access. $notify: the email (unless they turned it off).
 */
function grant_form_share(array $f, array $by, string $email, string $role, ?string $until, ?string $ends, bool $notify): void
{
    $row = q('SELECT id, name, ui_lang FROM ' . t('users') . ' WHERE email = ? AND email_verified_at IS NOT NULL', [$email])->fetch() ?: null;
    $new = !q('SELECT 1 FROM ' . t('form_shares') . ' WHERE form_id = ? AND email = ?', [$f['id'], $email])->fetchColumn();
    q('INSERT INTO ' . t('form_shares') . ' (form_id, user_id, email, role, write_until, ends_at, created_at) VALUES (?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE role = VALUES(role), write_until = VALUES(write_until), ends_at = VALUES(ends_at), user_id = COALESCE(user_id, VALUES(user_id))',
        [$f['id'], $row ? $row['id'] : null, $email, $role, $until, $ends, now_utc()]);
    share_plan_drop_email(t('form_share_plans'), (string)$f['id'], $email);
    if (!$new || !$notify) return;
    // who already has an account may have asked not to be told by email (Settings of SavForms)
    if ($row) {
        $p = json_decode((string)q('SELECT prefs FROM ' . t('form_profiles') . ' WHERE user_id = ?', [$row['id']])->fetchColumn(), true);
        if (is_array($p) && ($p['mailShare'] ?? true) === false) return;
    }
    send_share_notice($email, $row ? (string)$row['name'] : '', $row ? (string)$row['ui_lang'] : (string)($by['ui_lang'] ?? 'en'), (string)$by['name'], $f, $role, $ends);
}

/** The plan of a person whose start has come: the access, as if shared now (nothing when the form is gone or in the trash). */
function grant_form_planned(array $p): void
{
    $f = q('SELECT * FROM ' . t('form_forms') . ' WHERE id = ?', [(int)$p['item']])->fetch();
    if (!$f || $f['deleted_at']) return;
    $by = q('SELECT * FROM ' . t('users') . ' WHERE id = ?', [$f['user_id']])->fetch();
    if (!$by || $by['status'] !== 'active') return;
    $until = $p['role'] === 'editor' && !empty($p['extra']['until']) ? (string)$p['extra']['until'] : null;
    $role = $until !== null && $until <= now_utc() ? 'viewer' : $p['role'];
    grant_form_share($f, $by, $p['email'], $role, $role === 'editor' ? $until : null, $p['ends'], $p['notify']);
}

/** What has come of the access on a schedule (../../identity/share-plans.php): at the start of every request and from cron. */
function share_tick(): array
{
    return share_plans_tick(t('form_share_plans'), t('form_shares'), 'grant_form_planned', null,
        fn(array $r) => ['item' => (string)$r['form_id'], 'email' => $r['email'] ?: share_email_of($r['user_id'] !== null ? (int)$r['user_id'] : null), 'role' => (string)$r['role']]);
}

/** Shares sent to an address become those of the account that confirms it. */
function claim_form_shares(array $u): void
{
    if (empty($u['email_verified_at'])) return;
    try {
        q('UPDATE ' . t('form_shares') . ' SET user_id = ? WHERE email = ? AND user_id IS NULL', [$u['id'], mb_strtolower((string)$u['email'])]);
    } catch (PDOException $e) {
        if ($e->getCode() !== '42S02') throw $e; // before the tables of version 3
    }
}

/** The personal marks of a collaborator on a form (star, when the answers were looked at, the key of the link it was opened with). */
function visit(int $formId, int $uid, array $set): void
{
    $cols = array_keys($set);
    q('INSERT INTO ' . t('form_visits') . ' (user_id, form_id, ' . implode(', ', $cols) . ') VALUES (?,?' . str_repeat(',?', count($cols)) . ') ON DUPLICATE KEY UPDATE ' . implode(', ', array_map(fn($c) => "$c = VALUES($c)", $cols)),
        array_merge([$uid, $formId], array_values($set)));
}

// ------------------------------------------------------------------ comments (as in SavPresentations)
// for the people who work on a form, never for who answers it: the routes of the answers (pub.*) do not read them

/** The comments of a form, oldest first, for the panel of the editor. */
function form_comments(array $f): array
{
    $st = q('SELECT c.*, u.name FROM ' . t('form_comments') . ' c JOIN ' . t('users') . ' u ON u.id = c.user_id WHERE c.form_id = ? ORDER BY c.id LIMIT 2000', [$f['id']]);
    return array_map(fn($c) => ['id' => (int)$c['id'], 'parent' => $c['parent_id'] ? (int)$c['parent_id'] : null, 'user' => (int)$c['user_id'], 'name' => $c['name'],
        'hue' => ((int)$c['user_id'] * 137) % 360, 'a' => $c['anchor'], 'body' => $c['body'], 'resolved' => $c['resolved_at'] !== null, 'edited' => $c['edited_at'] !== null, 'at' => iso($c['created_at'])], $st->fetchAll());
}

/** A mark that changes with every new, changed, resolved or deleted comment: forms.sync gives it, the editor reads them again. */
function form_comments_stamp(array $f): string
{
    $r = q('SELECT COUNT(*), COALESCE(MAX(id), 0), COUNT(resolved_at), COALESCE(SUM(CRC32(body)), 0), COUNT(edited_at) FROM ' . t('form_comments') . ' WHERE form_id = ?', [$f['id']])->fetch(PDO::FETCH_NUM);
    return implode('.', $r);
}

/** The text of a comment: up to 2000 characters, its lines kept. */
function form_comment_text(array $src): string
{
    $v = is_string($src['body'] ?? null) ? str_replace(["\r\n", "\r"], "\n", $src['body']) : '';
    $v = trim(preg_replace('/[\x00-\x09\x0B-\x1F\x7F]/u', '', $v) ?? '');
    return mb_substr(preg_replace("/\n{3,}/", "\n\n", $v), 0, 2000);
}

/** A new comment: an email to the owner and, for a reply, to who started the thread (never to its writer; unless they turned it off). */
function form_comment_mail(array $f, array $by, string $text, int $starter, string $anchor = ''): void
{
    foreach (array_unique([(int)$f['user_id'], $starter]) as $to) {
        if (!$to || $to === (int)$by['id']) continue;
        $row = q('SELECT * FROM ' . t('users') . ' WHERE id = ?', [$to])->fetch();
        if (!$row || $row['status'] !== 'active' || empty($row['email_verified_at'])) continue;
        $p = json_decode((string)q('SELECT prefs FROM ' . t('form_profiles') . ' WHERE user_id = ?', [$to])->fetchColumn(), true);
        if (is_array($p) && ($p['mailComments'] ?? true) === false) continue;
        // who can no longer open the form is not told what is said in it
        if (form_role($f, $row) === null) continue;
        require_once __DIR__ . '/mail.php';
        $lang = ($row['ui_lang'] ?? '') === 'it' ? 'it' : 'en';
        $T = mail_t($lang);
        $v = ['by' => $by['name'], 'title' => (string)$f['title'] !== '' ? (string)$f['title'] : $T['no_title']];
        send_notice((string)$row['email'], (string)$row['name'], $lang, fill($T['cm_subject'], $v), $T['cm_title'],
            [fill($T['hello'], ['name' => $row['name']]), fill($T['cm_body'], $v), mb_substr($text, 0, 500), $T['cm_off']], app_url() . '#/e/' . $f['fid'] . '/comments' . ($anchor !== '' ? '/' . rawurlencode($anchor) : ''), $T['cm_button']);
    }
}
