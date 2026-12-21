<?php
/**
 * SavDiagrams — diagrams and what they may contain.
 *
 * A diagram is {title, settings, items}. settings: {bg, grid, gs, snap, view}. items is the list of what is drawn, in order
 * (the last one on top). Every item has an id (made by the browser) and a type t:
 *   node   a shape: k (rect | round | diamond | ellipse | para | cyl | doc | note | person | cloud | text, and the kinds of the
 *          libraries: network, cloud, UML, C4, DFD, org chart, timeline, database, BPMN, swimlanes, canvases, journeys, story
 *          maps, wireframes, circuits, floor plans; see DG_SHAPES), x y w h, text, img (a
 *          small photo, data: URL, on org chart cards),
 *          f fill ('' = none), c border ('' = none), s border width, d dash ('' | dash | dot), tc colour of the text, fs size,
 *          ff (sans | serif | mono | hand), b bold, i italic, al (left | center | right), va (top | middle | bottom)
 *   edge   a connector: a and b are its two ends, each {n: id of a node, p: side (t | r | b | l, '' = the nearest)} or a
 *          free point {x, y} (o: where along the side, 0…1, a message on a lifeline); r route (straight | elbow | curve), c colour, s width, d dash, sa / ea the heads at the start
 *          and at the end (none | arrow | open | diamond | circle | bar | tri | odiamond | ocircle | er1 | er01 | ern | er0n), text (its label), fs, tc
 * Both may have g (the id of their group) and lk (locked). The same list lives in assets/model.js (clean): keep them in
 * step. Coordinates are in units of the diagram, unlimited.
 *
 * Saving sends changes, not the whole diagram: put (items new or changed), del (ids), order (the ids in the new order,
 * only when it changed). Two tabs of the same account can both save: each item is the last version that arrived.
 */

declare(strict_types=1);

const DG_SHAPES = ['rect', 'round', 'diamond', 'ellipse', 'para', 'cyl', 'doc', 'note', 'person', 'cloud', 'text',
    'router', 'switch', 'server', 'firewall', 'pc', 'laptop', 'phone', 'printer', 'ap',
    'class', 'package', 'comp', 'cube', 'lifeline', 'frame', 'box', 'start', 'end',
    'card', 'track', 'axis', 'mile', 'entity', 'subproc', 'bstart', 'binter', 'bend', 'gwx', 'gwp', 'gwo', 'lane', 'vlane',
    'panel', 'chevron', 'smile', 'meh', 'frown', 'divider', 'browser', 'mobile', 'imgph', 'check', 'toggle', 'lorem', 'select',
    'store', 'c4person', 'func', 'queue', 'bucket', 'cdn', 'lb', 'apigw',
    'res', 'cap', 'ind', 'bat', 'eswitch', 'lamp', 'diode', 'led', 'gnd', 'door', 'window', 'bed', 'sofa', 'dtable', 'stairs'];
const DG_ROUTES = ['straight', 'elbow', 'curve'];
const DG_HEADS = ['none', 'arrow', 'open', 'diamond', 'circle', 'bar', 'tri', 'odiamond', 'ocircle', 'er1', 'er01', 'ern', 'er0n'];
const DG_MAX_IMG = 60000; // the photo of a node (an org chart card), as a data: URL
const DG_SIDES = ['', 't', 'r', 'b', 'l'];
const DG_DASH = ['', 'dash', 'dot'];
const DG_FONTS = ['sans', 'serif', 'mono', 'hand'];
const DG_ALIGN = ['left', 'center', 'right'];
const DG_VALIGN = ['top', 'middle', 'bottom'];
const DG_MAX_ITEMS = 20000;

if (!function_exists('q')) {
    function q(string $sql, array $args = []): PDOStatement
    {
        $st = db()->prepare($sql);
        $st->execute($args);
        return $st;
    }
}

function new_code(string $table, string $col): string
{
    $abc = 'abcdefghijkmnpqrstuvwxyz23456789';
    do {
        $p = '';
        for ($i = 0; $i < 10; $i++) $p .= $abc[random_int(0, strlen($abc) - 1)];
    } while (q('SELECT 1 FROM ' . t($table) . " WHERE $col = ?", [$p])->fetchColumn());
    return $p;
}

function valid_code($v): string
{
    return is_string($v) && preg_match('/^[a-z0-9]{10}$/', $v) ? $v : '';
}

function valid_color($v, string $default = ''): string
{
    return is_string($v) && preg_match('/^#[0-9a-f]{6}$/i', $v) ? strtolower($v) : $default;
}

/** A number of the diagram: finite, rounded to 2 decimals, inside ±$max. */
function dg_num($v, float $min = -1e7, float $max = 1e7, float $default = 0): float
{
    if (!is_int($v) && !is_float($v) && !(is_string($v) && is_numeric($v))) return $default;
    $f = (float)$v;
    if (!is_finite($f)) return $default;
    return round(max($min, min($max, $f)), 2);
}

function dg_pick($v, array $list, string $default): string
{
    return is_string($v) && in_array($v, $list, true) ? $v : $default;
}

function dg_text($v, int $max): string
{
    if (!is_string($v)) return '';
    $v = str_replace(["\r\n", "\r"], "\n", $v);
    return mb_substr(preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $v) ?? '', 0, $max);
}

function dg_id($v): string
{
    return is_string($v) && preg_match('/^[A-Za-z0-9_-]{1,24}$/', $v) ? $v : '';
}

// ------------------------------------------------------------------ what a diagram may contain

function clean_settings($s): array
{
    $s = is_array($s) ? $s : [];
    $out = [
        'bg' => valid_color($s['bg'] ?? '', '#ffffff'),
        'grid' => !array_key_exists('grid', $s) || !empty($s['grid']),
        'gs' => dg_num($s['gs'] ?? 20, 5, 100, 20),
        'snap' => !array_key_exists('snap', $s) || !empty($s['snap']),
    ];
    if (isset($s['view']) && is_array($s['view'])) $out['view'] = ['x' => dg_num($s['view']['x'] ?? 0), 'y' => dg_num($s['view']['y'] ?? 0), 'z' => dg_num($s['view']['z'] ?? 1, .05, 20, 1)];
    return $out;
}

/** One end of a connector: a node and its side, or a free point. */
function clean_end($e): array
{
    if (is_array($e) && dg_id($e['n'] ?? null) !== '') {
        $out = ['n' => dg_id($e['n']), 'p' => dg_pick($e['p'] ?? '', DG_SIDES, '')];
        // where along its side (0…1), for messages on a lifeline; without it, the middle
        if ($out['p'] !== '' && isset($e['o']) && (is_int($e['o']) || is_float($e['o']) || (is_string($e['o']) && is_numeric($e['o'])))) $out['o'] = round(dg_num($e['o'], 0, 1, .5), 3);
        return $out;
    }
    $e = is_array($e) ? $e : [];
    return ['x' => dg_num($e['x'] ?? 0), 'y' => dg_num($e['y'] ?? 0)];
}

/** One item as the browser sent it, cleaned; null when it is not an item. */
function clean_item($i): ?array
{
    if (!is_array($i)) return null;
    $id = dg_id($i['id'] ?? null);
    if ($id === '') return null;
    $t = $i['t'] ?? '';
    $common = [];
    if (dg_id($i['g'] ?? null) !== '') $common['g'] = dg_id($i['g']);
    if (!empty($i['lk'])) $common['lk'] = true;
    if ($t === 'node' && is_string($i['img'] ?? null) && strlen($i['img']) <= DG_MAX_IMG && preg_match('#^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$#', $i['img'])) $common['img'] = $i['img'];
    if ($t === 'node') {
        return ['id' => $id, 't' => 'node', 'k' => dg_pick($i['k'] ?? '', DG_SHAPES, 'rect'),
            'x' => dg_num($i['x'] ?? 0), 'y' => dg_num($i['y'] ?? 0), 'w' => dg_num($i['w'] ?? 120, 4, 1e5, 120), 'h' => dg_num($i['h'] ?? 60, 4, 1e5, 60),
            'text' => dg_text($i['text'] ?? '', 5000), 'f' => valid_color($i['f'] ?? '', ''), 'c' => valid_color($i['c'] ?? '', ''), 's' => dg_num($i['s'] ?? 2, 0, 24, 2),
            'd' => dg_pick($i['d'] ?? '', DG_DASH, ''), 'tc' => valid_color($i['tc'] ?? '', '#1c1c1c'), 'fs' => dg_num($i['fs'] ?? 16, 6, 400, 16),
            'ff' => dg_pick($i['ff'] ?? '', DG_FONTS, 'sans'), 'b' => !empty($i['b']), 'i' => !empty($i['i']),
            'al' => dg_pick($i['al'] ?? '', DG_ALIGN, 'center'), 'va' => dg_pick($i['va'] ?? '', DG_VALIGN, 'middle')] + $common;
    }
    if ($t === 'edge') {
        return ['id' => $id, 't' => 'edge', 'a' => clean_end($i['a'] ?? null), 'b' => clean_end($i['b'] ?? null), 'r' => dg_pick($i['r'] ?? '', DG_ROUTES, 'elbow'),
            'c' => valid_color($i['c'] ?? '', '#1c1c1c'), 's' => dg_num($i['s'] ?? 2, .5, 24, 2), 'd' => dg_pick($i['d'] ?? '', DG_DASH, ''),
            'sa' => dg_pick($i['sa'] ?? '', DG_HEADS, 'none'), 'ea' => dg_pick($i['ea'] ?? '', DG_HEADS, 'arrow'),
            'text' => dg_text($i['text'] ?? '', 1000), 'fs' => dg_num($i['fs'] ?? 14, 6, 200, 14), 'tc' => valid_color($i['tc'] ?? '', '#1c1c1c')] + $common;
    }
    return null;
}

function clean_items($list): array
{
    $out = [];
    $seen = [];
    foreach (is_array($list) ? $list : [] as $i) {
        $c = clean_item($i);
        if (!$c || isset($seen[$c['id']])) continue;
        $seen[$c['id']] = true;
        $out[] = $c;
        if (count($out) >= DG_MAX_ITEMS) break;
    }
    return $out;
}

function clean_title($v, string $lang): string
{
    $t = s(['t' => $v], 't', 160);
    return $t !== '' ? $t : ($lang === 'it' ? 'Diagramma senza titolo' : 'Untitled diagram');
}

/** The small picture of the home: a data: URL of a PNG, JPEG or WebP, not too big; '' otherwise. */
function clean_thumb($v): ?string
{
    if ($v === null) return null;
    if (!is_string($v) || $v === '') return '';
    return strlen($v) <= MAX_THUMB_BYTES && preg_match('#^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$#', $v) ? $v : '';
}

// ------------------------------------------------------------------ diagrams

/** The settings of the diagrams of an account (created the first time). */
function profile(array $u): array
{
    $p = q('SELECT * FROM ' . t('dg_profiles') . ' WHERE user_id = ?', [$u['id']])->fetch();
    if (!$p) {
        q('INSERT IGNORE INTO ' . t('dg_profiles') . ' (user_id, prefs, created_at) VALUES (?,?,?)', [$u['id'], '{}', now_utc()]);
        $p = q('SELECT * FROM ' . t('dg_profiles') . ' WHERE user_id = ?', [$u['id']])->fetch();
    }
    return $p;
}

function profile_prefs(array $p): array
{
    $x = json_decode((string)($p['prefs'] ?? ''), true);
    return is_array($x) ? $x : [];
}

/** A diagram of the account (trashed ones too when $trashed); fails with not_found otherwise. */
function own_diagram(array $u, $did, bool $trashed = false, bool $lock = false): array
{
    $did = valid_code($did);
    if ($did === '') fail('not_found', 404);
    $b = q('SELECT * FROM ' . t('dg_diagrams') . ' WHERE did = ? AND user_id = ?' . ($lock ? ' FOR UPDATE' : ''), [$did, $u['id']])->fetch();
    if (!$b || (!$trashed && $b['trashed_at'])) fail('not_found', 404);
    return $b;
}

/** A diagram for the list of the home: no items. visibility: private or link (anyone with the link). */
function out_diagram_card(array $b): array
{
    $s = json_decode((string)$b['settings'], true) ?: [];
    return ['id' => $b['did'], 'title' => $b['title'], 'bg' => $s['bg'] ?? '#ffffff', 'thumb' => (string)$b['thumb'], 'items' => (int)$b['n_items'], 'bytes' => (int)$b['bytes'],
        'version' => (int)$b['version'], 'trashed' => iso($b['trashed_at']), 'opened' => iso($b['opened_at']), 'created' => iso($b['created_at']), 'updated' => iso($b['updated_at']),
        'visibility' => $b['visibility'] ?? 'private', 'linkRole' => $b['link_role'] ?? 'viewer'];
}

/** The whole diagram: its items in order (list) and the version of each (vers, {id: v}: 1 when missing); rev = version. */
function out_diagram(array $b): array
{
    return out_diagram_card($b) + ['settings' => clean_settings(json_decode((string)$b['settings'], true)), 'list' => json_decode((string)$b['items'], true) ?: [], 'vers' => (object)dg_vers($b), 'rev' => (int)$b['version']];
}

function diagrams_of(int $uid): array
{
    return q('SELECT id, did, title, settings, thumb, n_items, bytes, version, visibility, link_role, trashed_at, opened_at, created_at, updated_at, (SELECT COUNT(*) FROM ' . t('dg_shares') . ' s WHERE s.diagram_id = d.id) people FROM ' . t('dg_diagrams') . ' d WHERE user_id = ? ORDER BY updated_at DESC', [$uid])->fetchAll();
}

/**
 * The diagrams of other people this account can open: shared with it by name, or with the link and already opened. Not
 * the trashed or suspended ones, nor those of blocked accounts. opened_at is the one of this account.
 */
function shared_diagrams_of(array $u): array
{
    $rows = q('SELECT d.id, d.did, d.title, d.settings, d.thumb, d.n_items, d.bytes, d.version, d.visibility, d.link_role, d.user_id, d.trashed_at, v.opened_at, d.created_at, d.updated_at, o.name owner_name, o.status owner_status
        FROM ' . t('dg_diagrams') . ' d JOIN ' . t('users') . ' o ON o.id = d.user_id LEFT JOIN ' . t('dg_visits') . ' v ON v.diagram_id = d.id AND v.user_id = ? LEFT JOIN ' . t('dg_shares') . ' s ON s.diagram_id = d.id AND s.user_id = ?
        WHERE d.user_id <> ? AND d.trashed_at IS NULL AND o.status = \'active\' AND (s.id IS NOT NULL OR (d.visibility = \'link\' AND v.opened_at IS NOT NULL)) ORDER BY d.updated_at DESC LIMIT 500', [$u['id'], $u['id'], $u['id']])->fetchAll();
    dg_mod();
    $sus = array_flip(mod_suspended_ids('diagram', array_column($rows, 'id')));
    return array_values(array_filter($rows, fn($b) => !isset($sus[(int)$b['id']])));
}

/** The diagrams this account starred: their ids (of the table) as keys. */
function starred_diagrams(int $uid): array
{
    return array_fill_keys(array_map('intval', q('SELECT diagram_id FROM ' . t('dg_stars') . ' WHERE user_id = ?', [$uid])->fetchAll(PDO::FETCH_COLUMN)), true);
}

function create_diagram(array $u, string $title, array $settings, array $items, string $thumb = ''): array
{
    if ((int)q('SELECT COUNT(*) FROM ' . t('dg_diagrams') . ' WHERE user_id = ?', [$u['id']])->fetchColumn() >= MAX_DIAGRAMS) fail('too_many', 422);
    $json = json_out($items);
    if (strlen($json) > MAX_DIAGRAM_BYTES) fail('diagram_big', 413);
    $did = new_code('dg_diagrams', 'did');
    q('INSERT INTO ' . t('dg_diagrams') . ' (did, user_id, title, settings, items, thumb, n_items, bytes, version, opened_at, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,1,?,?,?)',
        [$did, $u['id'], $title, json_out(clean_settings($settings)), $json, $thumb, count($items), strlen($json), now_utc(), now_utc(), now_utc()]);
    return own_diagram($u, $did);
}

/** Applies the changes of a save to the list of items: put (new or changed), del (ids), order (ids). */
function apply_changes(array $items, array $put, array $del, ?array $order): array
{
    $pos = [];
    foreach ($items as $n => $i) $pos[$i['id']] = $n;
    foreach ($put as $p) {
        if (isset($pos[$p['id']])) $items[$pos[$p['id']]] = $p;
        else { $pos[$p['id']] = count($items); $items[] = $p; }
    }
    if ($del) {
        $gone = array_flip($del);
        $items = array_values(array_filter($items, fn($i) => !isset($gone[$i['id']])));
    }
    if ($order) {
        $by = [];
        foreach ($items as $i) $by[$i['id']] = $i;
        $out = [];
        foreach ($order as $id) if (is_string($id) && isset($by[$id])) { $out[] = $by[$id]; unset($by[$id]); }
        $items = array_merge($out, array_values($by)); // what the order did not name (added by another tab) stays on top
    }
    return $items;
}

// ------------------------------------------------------------------ sharing and working together (as SavDocuments)

// commenter: looks and comments (as in SavDocuments and SavPresentations), without changing the diagram
const DG_ROLES = ['viewer', 'commenter', 'editor', 'owner'];
const DG_KEEP_OPS = 600; // operations kept for the people who have the diagram open; older ones reload it

function dg_rank(?string $r): int
{
    $i = $r === null ? false : array_search($r, DG_ROLES, true);
    return $i === false ? -1 : (int)$i;
}

/** A diagram by its did (trashed ones too), with the status of its owner; null when there is none. */
function diagram_by_did($did, bool $lock = false): ?array
{
    $did = valid_code($did);
    if ($did === '') return null;
    $b = q('SELECT d.*, (SELECT status FROM ' . t('users') . ' o WHERE o.id = d.user_id) AS owner_status FROM ' . t('dg_diagrams') . ' d WHERE d.did = ?' . ($lock ? ' FOR UPDATE' : ''), [$did])->fetch();
    return $b ?: null;
}

/** Writing for a time: once write_until is past, who could change the diagram can only look at it. */
function dg_write_role(string $role, ?string $until): string
{
    return $role === 'editor' && $until !== null && $until <= now_utc() ? 'viewer' : $role;
}

/** The end of the writing of a person: '' or nothing = no end; otherwise a time to come (at most 5 years away), in UTC. */
function dg_clean_until($v): ?string
{
    if (!is_string($v) || trim($v) === '') return null;
    $ts = strtotime($v);
    if ($ts === false || $ts <= time() || $ts > time() + 5 * 366 * 86400) fail('bad_until', 422);
    return gmdate('Y-m-d H:i:s', $ts);
}

/** The shared moderation of SavOffice, with the tables of the diagrams (sch_dg_reports, sch_dg_suspended): also from cron. */
function dg_mod(): void
{
    static $done = false;
    if ($done) return;
    $done = true;
    require_once dirname(__DIR__, 2) . '/identity/moderation.php';
    if (mod_app() === null) mod_setup('savdiagrams', 'dg_');
}

/** The suspension of a diagram by the administrators (../../identity/moderation.php): ['note', 'at'] or null. */
function dg_suspension(array $b): ?array
{
    dg_mod();
    return mod_suspension('diagram', (int)$b['id']);
}

/**
 * The role of a person (null: not signed in) on a diagram: owner, editor, commenter or viewer; null when it cannot open it. A
 * suspended diagram opens only for its owner (who reads why, and cannot change or share it).
 */
function dg_role(array $b, ?array $u): ?string
{
    if ($u && ($u['status'] !== 'active' || empty($u['email_verified_at']))) $u = null;
    if (($b['owner_status'] ?? 'active') !== 'active') return null;
    if ($u && (int)$b['user_id'] === (int)$u['id']) return 'owner';
    if ($b['trashed_at'] || dg_suspension($b)) return null;
    $role = null;
    if ($u) {
        $row = q('SELECT role, write_until FROM ' . t('dg_shares') . ' WHERE diagram_id = ? AND user_id = ?', [$b['id'], $u['id']])->fetch();
        $role = $row ? dg_write_role((string)$row['role'], $row['write_until']) : null;
    }
    if (($b['visibility'] ?? 'private') === 'link') {
        $link = $u ? (string)$b['link_role'] : 'viewer'; // changing it needs an account
        if ($role === null || dg_rank($link) > dg_rank($role)) $role = $link;
    }
    return $role;
}

/**
 * The diagram and the role of the person, or a 404 that does not say whether it exists. $min: the least role needed;
 * a change (editor, owner) of a suspended diagram is refused with diagram_suspended, also to its owner.
 */
function require_diagram(?array $u, $did, string $min, bool $lock = false, bool $trashed = false): array
{
    $b = diagram_by_did($did, $lock);
    $role = $b ? dg_role($b, $u) : null;
    if (!$b || $role === null || ($b['trashed_at'] && !$trashed)) fail($u || !$b || ($b['visibility'] ?? '') === 'link' ? 'not_found' : 'diagram_signin', $u ? 404 : 401);
    if (dg_rank($role) < dg_rank($min)) fail('forbidden', 403);
    if ($min !== 'viewer' && dg_suspension($b)) fail('diagram_suspended', 403);
    return [$b, $role];
}

/** The version of each item ({id: v}); an item that has none is at version 1 (the diagrams made before working together). */
function dg_vers(array $b): array
{
    $v = json_decode((string)($b['vers'] ?? ''), true);
    return is_array($v) ? $v : [];
}

/**
 * Applies the operations of one browser to a diagram (already locked). Every change works on a whole item, with the
 * version it started from, so two people never overwrite each other without knowing:
 *   {t:'put', i, v}    an item new (v 0) or changed; if someone else changed it meanwhile (v is not the one of the server)
 *                      it is refused and the item as it is now goes back: the browser merges the two and tries again. An
 *                      item deleted by someone else while it was being changed comes back.
 *   {t:'del', id, v}   refused in the same way when someone else changed it meanwhile (their change is not lost)
 *   {t:'mov', id, after}  the place in the order of drawing: just over `after` ('' = at the bottom)
 *   {t:'title', title}, {t:'settings', s}   (the look: background, grid; never the view, which is of each person)
 * Returns [applied operations (as the others will read them), refused items {id, i (null: gone), v}].
 */
function dg_apply_ops(array &$items, array &$vers, string &$title, array &$settings, array $ops, string $lang): array
{
    $pos = [];
    $reindex = function () use (&$items, &$pos) {
        $pos = [];
        foreach ($items as $n => $i) $pos[$i['id']] = $n;
    };
    $reindex();
    $done = $refused = [];
    foreach (array_slice($ops, 0, 5000) as $op) {
        if (!is_array($op)) continue;
        $type = $op['t'] ?? '';
        if ($type === 'put') {
            $it = clean_item($op['i'] ?? null);
            if (!$it) continue;
            $id = $it['id'];
            if (isset($pos[$id])) {
                $cur = (int)($vers[$id] ?? 1);
                if ((int)($op['v'] ?? 0) !== $cur) { $refused[] = ['id' => $id, 'i' => $items[$pos[$id]], 'v' => $cur]; continue; }
                $items[$pos[$id]] = $it;
                $vers[$id] = $cur + 1;
            } else {
                if (count($items) >= DG_MAX_ITEMS) fail('diagram_big', 413);
                $items[] = $it;
                $pos[$id] = count($items) - 1;
                $vers[$id] = 1;
            }
            $done[] = ['t' => 'put', 'i' => $it, 'v' => $vers[$id]];
        } elseif ($type === 'del') {
            $id = dg_id($op['id'] ?? null);
            if ($id === '' || !isset($pos[$id])) continue;
            $cur = (int)($vers[$id] ?? 1);
            if ((int)($op['v'] ?? 0) !== $cur) { $refused[] = ['id' => $id, 'i' => $items[$pos[$id]], 'v' => $cur]; continue; }
            array_splice($items, $pos[$id], 1);
            unset($vers[$id]);
            $reindex();
            $done[] = ['t' => 'del', 'id' => $id];
        } elseif ($type === 'mov') {
            $id = dg_id($op['id'] ?? null);
            $after = dg_id($op['after'] ?? null);
            if ($id === '' || !isset($pos[$id]) || $after === $id || ($after !== '' && !isset($pos[$after]))) continue;
            $one = array_splice($items, $pos[$id], 1);
            $reindex();
            $at = $after === '' ? 0 : $pos[$after] + 1;
            array_splice($items, $at, 0, $one);
            $reindex();
            $done[] = ['t' => 'mov', 'id' => $id, 'after' => $after];
        } elseif ($type === 'title') {
            $tt = clean_title($op['title'] ?? '', $lang);
            if ($tt === $title) continue;
            $title = $tt;
            $done[] = ['t' => 'title', 'title' => $tt];
        } elseif ($type === 'settings') {
            $s = clean_settings($op['s'] ?? []);
            unset($s['view']);
            if (isset($settings['view'])) $s['view'] = $settings['view'];
            $settings = $s;
            $out = $s;
            unset($out['view']);
            $done[] = ['t' => 'settings', 's' => $out];
        }
    }
    // the versions of items that are no longer there go (an old map would grow without end)
    if (count($vers) > count($items)) $vers = array_intersect_key($vers, $pos);
    return [$done, $refused];
}

/** Writes the changed diagram and its operations; returns the new revision. Call inside a transaction, the diagram locked. */
function dg_save_ops(array $b, array $items, array $vers, string $title, array $settings, array $done, string $client, int $uid): int
{
    $json = json_out($items);
    if (strlen($json) > MAX_DIAGRAM_BYTES) fail('diagram_big', 413);
    $rev = (int)$b['version'] + 1;
    q('UPDATE ' . t('dg_diagrams') . ' SET items = ?, vers = ?, n_items = ?, bytes = ?, title = ?, settings = ?, version = ?, updated_at = ?, updated_by = ? WHERE id = ?',
        [$json, json_out((object)$vers), count($items), strlen($json), $title, json_out($settings), $rev, now_utc(), $uid, $b['id']]);
    q('INSERT INTO ' . t('dg_ops') . ' (diagram_id, rev, client, ops, created_at) VALUES (?,?,?,?,?)', [$b['id'], $rev, $client, json_out($done), now_utc()]);
    if ($rev % 50 === 0) q('DELETE FROM ' . t('dg_ops') . ' WHERE diagram_id = ? AND rev < ?', [$b['id'], $rev - DG_KEEP_OPS]);
    return $rev;
}

/** The settings of the account in SavDiagrams (dg_profiles.prefs), for the emails it asked not to get. */
function dg_prefs_of(int $uid): array
{
    $p = q('SELECT prefs FROM ' . t('dg_profiles') . ' WHERE user_id = ?', [$uid])->fetchColumn();
    return json_decode((string)$p, true) ?: [];
}

/**
 * A person gets access to a diagram now: the sharing of the window, and the start of an access on a schedule. $until:
 * the end of the writing (editors), $ends: the end of the access. $notify: the email (unless they turned it off).
 */
function dg_grant_share(array $b, array $by, string $email, string $role, ?string $until, ?string $ends, bool $notify): void
{
    $row = q('SELECT id, name, ui_lang FROM ' . t('users') . ' WHERE email = ? AND email_verified_at IS NOT NULL', [$email])->fetch() ?: null;
    $new = !q('SELECT 1 FROM ' . t('dg_shares') . ' WHERE diagram_id = ? AND email = ?', [$b['id'], $email])->fetchColumn();
    q('INSERT INTO ' . t('dg_shares') . ' (diagram_id, user_id, email, role, write_until, ends_at, created_at) VALUES (?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE role = VALUES(role), write_until = VALUES(write_until), ends_at = VALUES(ends_at), user_id = COALESCE(user_id, VALUES(user_id))',
        [$b['id'], $row ? $row['id'] : null, $email, $role, $until, $ends, now_utc()]);
    share_plan_drop_email(t('dg_share_plans'), (string)$b['id'], $email);
    if ($new && $notify && !($row && (dg_prefs_of((int)$row['id'])['mailShare'] ?? true) === false)) {
        $lang = $row ? (string)$row['ui_lang'] : (string)$by['ui_lang'];
        $T = mail_t($lang);
        $vars = ['by' => $by['name'], 'title' => $b['title'], 'role' => $T['dg_roles'][$role]];
        send_notice($email, $row ? (string)$row['name'] : '', $lang, fill($T['dg_share_subject'], $vars), $T['dg_share_title'],
            [$row ? fill($T['hello'], ['name' => $row['name']]) : $T['hello_plain'], fill($T['dg_share_body'], $vars), share_ends_line($ends, $lang), $row ? '' : $T['dg_share_signup']], app_url() . '#/d/' . $b['did'], $T['dg_share_button']);
    }
}

/** The plan of a person whose start has come: the access, as if shared now (nothing when the diagram is gone). */
function dg_grant_planned(array $p): void
{
    $b = q('SELECT * FROM ' . t('dg_diagrams') . ' WHERE id = ?', [(int)$p['item']])->fetch();
    if (!$b || $b['trashed_at'] || dg_suspension($b)) return;
    $by = q('SELECT * FROM ' . t('users') . ' WHERE id = ?', [$b['user_id']])->fetch();
    if (!$by || $by['status'] !== 'active') return;
    $until = $p['role'] === 'editor' && !empty($p['extra']['until']) ? (string)$p['extra']['until'] : null;
    $role = $until !== null && $until <= now_utc() ? 'viewer' : $p['role'];
    dg_grant_share($b, $by, $p['email'], $role, $role === 'editor' ? $until : null, $p['ends'], $p['notify']);
}

/** What has come of the access on a schedule (../../identity/share-plans.php): at the start of every request and from cron. */
function share_tick(): array
{
    require_once dirname(__DIR__, 2) . '/identity/share-plans.php';
    return share_plans_tick(t('dg_share_plans'), t('dg_shares'), 'dg_grant_planned', null,
        fn(array $r) => ['item' => (string)$r['diagram_id'], 'email' => $r['email'] ?: share_email_of($r['user_id'] !== null ? (int)$r['user_id'] : null), 'role' => (string)$r['role']]);
}

/** Shares sent to an address become those of the account that confirms it. */
function dg_claim_shares(array $u): void
{
    if (empty($u['email_verified_at'])) return;
    q('UPDATE ' . t('dg_shares') . ' SET user_id = ? WHERE email = ? AND user_id IS NULL', [$u['id'], $u['email']]);
}

/** Who looks at the diagram now: this browser is marked present (with what it selected), the others are returned. */
function dg_presence(array $b, ?array $u, string $client, array $sel): array
{
    if ($u && $client !== '') {
        $s = implode(',', array_slice(array_values(array_filter(array_map('dg_id', $sel))), 0, 40));
        q('INSERT INTO ' . t('dg_presence') . ' (diagram_id, client, user_id, sel, seen_at) VALUES (?,?,?,?,?) ON DUPLICATE KEY UPDATE user_id = VALUES(user_id), sel = VALUES(sel), seen_at = VALUES(seen_at)',
            [$b['id'], $client, $u['id'], mb_substr($s, 0, 700), now_utc()]);
        if (random_int(1, 40) === 1) q('DELETE FROM ' . t('dg_presence') . ' WHERE seen_at < ?', [gmdate('Y-m-d H:i:s', time() - 600)]);
    }
    if (!$u) return [];
    $st = q('SELECT p.client, p.sel, p.user_id, u.name FROM ' . t('dg_presence') . ' p JOIN ' . t('users') . ' u ON u.id = p.user_id WHERE p.diagram_id = ? AND p.seen_at > ? AND p.client <> ?',
        [$b['id'], gmdate('Y-m-d H:i:s', time() - 25), $client]);
    return array_map(fn($p) => ['client' => $p['client'], 'name' => $p['name'], 'me' => (int)$p['user_id'] === (int)$u['id'], 'sel' => $p['sel'] === '' ? [] : explode(',', $p['sel']), 'hue' => ((int)$p['user_id'] * 137) % 360], $st->fetchAll());
}

function dg_names_of(array $ids): array
{
    $ids = array_values(array_unique(array_filter(array_map('intval', $ids))));
    if (!$ids) return [];
    return array_column(q('SELECT id, name FROM ' . t('users') . ' WHERE id IN (' . implode(',', array_fill(0, count($ids), '?')) . ')', $ids)->fetchAll(), 'name', 'id');
}

/** Whether a report on this diagram is open (a master may then look at it, and it is logged). */
function dg_has_report(int $id): bool
{
    dg_mod();
    try {
        return (bool)q('SELECT 1 FROM ' . mod_t('reports') . " WHERE content_kind = 'diagram' AND content_id = ? AND status = 'open' LIMIT 1", [$id])->fetchColumn();
    } catch (PDOException $e) {
        return false;
    }
}

// ------------------------------------------------------------------ comments (as in SavPresentations)

/** The comments of a diagram, oldest first, for the panel. a: the id of the item they are on ('' = the whole diagram). */
function dg_comments(array $b): array
{
    $st = q('SELECT c.*, u.name FROM ' . t('dg_comments') . ' c JOIN ' . t('users') . ' u ON u.id = c.user_id WHERE c.diagram_id = ? ORDER BY c.id LIMIT 2000', [$b['id']]);
    return array_map(fn($c) => ['id' => (int)$c['id'], 'parent' => $c['parent_id'] ? (int)$c['parent_id'] : null, 'user' => (int)$c['user_id'], 'name' => $c['name'],
        'hue' => ((int)$c['user_id'] * 137) % 360, 'a' => $c['anchor'], 'body' => $c['body'], 'resolved' => $c['resolved_at'] !== null, 'edited' => $c['edited_at'] !== null, 'at' => iso($c['created_at'])], $st->fetchAll());
}

/** A mark that changes with every new, changed, resolved or deleted comment: the polling (dg.sync) reads the comments again. */
function dg_comments_stamp(array $b): string
{
    $r = q('SELECT COUNT(*), COALESCE(MAX(id), 0), COUNT(resolved_at), COALESCE(SUM(CRC32(body)), 0), COUNT(edited_at) FROM ' . t('dg_comments') . ' WHERE diagram_id = ?', [$b['id']])->fetch(PDO::FETCH_NUM);
    return implode('.', $r);
}

/** The text of a comment: up to 2000 characters, its lines kept. */
function dg_comment_text(array $src): string
{
    $v = is_string($src['body'] ?? null) ? str_replace(["\r\n", "\r"], "\n", $src['body']) : '';
    $v = trim(preg_replace('/[\x00-\x09\x0B-\x1F\x7F]/u', '', $v) ?? '');
    return mb_substr(preg_replace("/\n{3,}/", "\n\n", $v), 0, 2000);
}

/** A new comment: an email to the owner and, for a reply, to who started the thread (never to its writer; unless they turned it off). */
function dg_comment_mail(array $b, array $by, string $text, int $starter, string $anchor = ''): void
{
    foreach (array_unique([(int)$b['user_id'], $starter]) as $to) {
        if (!$to || $to === (int)$by['id']) continue;
        $row = q('SELECT * FROM ' . t('users') . ' WHERE id = ?', [$to])->fetch();
        if (!$row || $row['status'] !== 'active' || empty($row['email_verified_at'])) continue;
        if ((dg_prefs_of($to)['mailComments'] ?? true) === false) continue;
        // who can no longer open the diagram is not told what is said in it
        if (dg_rank(dg_role($b, $row)) < dg_rank('viewer')) continue;
        $lang = (string)($row['ui_lang'] ?: 'en');
        $T = mail_t($lang);
        $v = ['by' => $by['name'], 'title' => $b['title']];
        send_notice($row['email'], (string)$row['name'], $lang, fill($T['dg_cm_subject'], $v), $T['dg_cm_title'],
            [fill($T['hello'], ['name' => $row['name']]), fill($T['dg_cm_body'], $v), mb_substr($text, 0, 500)], app_url() . '#/d/' . $b['did'] . '/comments' . ($anchor !== '' ? '/' . rawurlencode($anchor) : ''), $T['dg_cm_button']);
    }
}
