<?php
/**
 * SavWhiteboard — boards and what they may contain.
 *
 * A board is {title, settings, items}. settings: {bg, pat, gap, pc, view}. items is the list of what is drawn, in order
 * (the last one on top). Every item has an id (made by the browser) and a type t:
 *   stroke  a line by hand: tool (pen | pencil | marker), c colour, s size, p = [x, y, pressure, x, y, pressure, …]
 *   shape   k (rect | ellipse | diamond | triangle | line | arrow), x y w h (w and h may be negative for lines), c, s, f fill, d dashed
 *   text    x y, w (wrapping width, 0 = as long as the lines), text, c, fs size, ff (sans | serif | mono | hand), al, b bold
 *   note    a sticky note: x y w h, text, f paper, c ink, fs
 *   image   x y w h, src (m:<id>, a picture of the account kept by lib/media.php; or a data: URL of a PNG, JPEG, WebP or GIF)
 * The same list lives in assets/model.js (clean): keep them in step. Coordinates are in units of the board, unlimited.
 *
 * Saving sends changes, not the whole board: put (items new or changed), del (ids), order (the ids in the new order, only
 * when it changed). Every item keeps its own version v (1 when new, one more at every change, as the blocks of
 * SavDocuments): a change made over an older version of an item (somebody else changed it meanwhile) is refused and the
 * item as it is now goes back to the browser, which shows it (apply_item_changes). The other items of the save go in.
 */

declare(strict_types=1);

const WB_TOOLS = ['pen', 'pencil', 'marker'];
const WB_SHAPES = ['rect', 'ellipse', 'diamond', 'triangle', 'line', 'arrow'];
const WB_FONTS = ['sans', 'serif', 'mono', 'hand'];
const WB_ALIGN = ['left', 'center', 'right'];
const WB_PATTERNS = ['none', 'dots', 'grid', 'lines', 'iso', 'staff', 'tab', 'mm', 'hex']; // the same list as assets/model.js PATTERNS
const WB_MAX_ITEMS = 50000;
const WB_MAX_POINTS = 60000;           // numbers of one stroke (20000 points)

if (!function_exists('q')) {
    function q(string $sql, array $args = []): PDOStatement
    {
        $st = db()->prepare($sql);
        $st->execute($args);
        return $st;
    }
}

/** The link of a picture to the object of another app it was drawn from: {a, id, v} (assets/savoffice/links.js: the same check). */
function so_link($x): ?array
{
    if (!is_array($x) || !in_array($x['a'] ?? '', ['savdiagrams', 'savwhiteboard', 'savscores', 'savspreadsheets'], true)) return null;
    $id = $x['id'] ?? '';
    if (!is_string($id) || !preg_match('/^[A-Za-z0-9_-]{4,40}(![a-z0-9]{1,12}!(#[a-z0-9]{4,12}|[A-Z]{1,2}[1-9]\d{0,5}(:[A-Z]{1,2}[1-9]\d{0,5})?))?$/D', $id)) return null;
    $v = $x['v'] ?? 0;
    return ['a' => $x['a'], 'id' => $id, 'v' => is_int($v) && $v >= 0 && $v < 1000000000 ? $v : 0];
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

/** A number of the board: finite, rounded to 2 decimals, inside ±$max. */
function wb_num($v, float $min = -1e7, float $max = 1e7, float $default = 0): float
{
    if (!is_int($v) && !is_float($v) && !(is_string($v) && is_numeric($v))) return $default;
    $f = (float)$v;
    if (!is_finite($f)) return $default;
    return round(max($min, min($max, $f)), 2);
}

function wb_pick($v, array $list, string $default): string
{
    return is_string($v) && in_array($v, $list, true) ? $v : $default;
}

function wb_text($v, int $max): string
{
    if (!is_string($v)) return '';
    $v = str_replace(["\r\n", "\r"], "\n", $v);
    return mb_substr(preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $v) ?? '', 0, $max);
}

// ------------------------------------------------------------------ what a board may contain

function clean_settings($s): array
{
    $s = is_array($s) ? $s : [];
    $out = [
        'bg' => valid_color($s['bg'] ?? '', '#ffffff'),
        'pat' => wb_pick($s['pat'] ?? '', WB_PATTERNS, 'dots'),
        'gap' => wb_num($s['gap'] ?? 24, 8, 160, 24),
        'pc' => valid_color($s['pc'] ?? '', ''),
    ];
    if (isset($s['view']) && is_array($s['view'])) $out['view'] = ['x' => wb_num($s['view']['x'] ?? 0), 'y' => wb_num($s['view']['y'] ?? 0), 'z' => wb_num($s['view']['z'] ?? 1, .05, 20, 1)];
    return $out;
}

/** One item as the browser sent it, cleaned; null when it is not an item. */
function clean_item($i): ?array
{
    if (!is_array($i)) return null;
    $id = $i['id'] ?? '';
    if (!is_string($id) || !preg_match('/^[A-Za-z0-9_-]{1,24}$/', $id)) return null;
    $t = $i['t'] ?? '';
    $box = fn() => ['x' => wb_num($i['x'] ?? 0), 'y' => wb_num($i['y'] ?? 0), 'w' => wb_num($i['w'] ?? 0), 'h' => wb_num($i['h'] ?? 0)];
    switch ($t) {
        case 'stroke':
            $p = $i['p'] ?? null;
            if (!is_array($p) || count($p) < 3 || count($p) > WB_MAX_POINTS) return null;
            $pts = [];
            foreach (array_values($p) as $n => $v) $pts[] = $n % 3 === 2 ? wb_num($v, 0, 1, .5) : wb_num($v);
            $pts = array_slice($pts, 0, count($pts) - count($pts) % 3);
            return ['id' => $id, 't' => 'stroke', 'tool' => wb_pick($i['tool'] ?? '', WB_TOOLS, 'pen'), 'c' => valid_color($i['c'] ?? '', '#1c1c1c'), 's' => wb_num($i['s'] ?? 4, .5, 400, 4), 'p' => $pts];
        case 'shape':
            $k = wb_pick($i['k'] ?? '', WB_SHAPES, 'rect');
            $b = $box();
            if ($k !== 'line' && $k !== 'arrow') { $b['w'] = abs($b['w']); $b['h'] = abs($b['h']); }
            return ['id' => $id, 't' => 'shape', 'k' => $k] + $b + ['c' => valid_color($i['c'] ?? '', '#1c1c1c'), 's' => wb_num($i['s'] ?? 4, .5, 200, 4), 'f' => valid_color($i['f'] ?? '', ''), 'd' => !empty($i['d'])];
        case 'text':
            return ['id' => $id, 't' => 'text', 'x' => wb_num($i['x'] ?? 0), 'y' => wb_num($i['y'] ?? 0), 'w' => wb_num($i['w'] ?? 0, 0, 1e5), 'text' => wb_text($i['text'] ?? '', 20000),
                'c' => valid_color($i['c'] ?? '', '#1c1c1c'), 'fs' => wb_num($i['fs'] ?? 28, 4, 2000, 28), 'ff' => wb_pick($i['ff'] ?? '', WB_FONTS, 'sans'), 'al' => wb_pick($i['al'] ?? '', WB_ALIGN, 'left'), 'b' => !empty($i['b'])];
        case 'note':
            $b = $box();
            return ['id' => $id, 't' => 'note', 'x' => $b['x'], 'y' => $b['y'], 'w' => max(20, abs($b['w'])), 'h' => max(20, abs($b['h'])), 'text' => wb_text($i['text'] ?? '', 5000),
                'f' => valid_color($i['f'] ?? '', '#fff3a3'), 'c' => valid_color($i['c'] ?? '', '#1c1c1c'), 'fs' => wb_num($i['fs'] ?? 22, 4, 400, 22)];
        case 'image':
            $src = $i['src'] ?? '';
            // a picture of the account (m:<id>, uploaded or found with the search) or, from older boards, the picture itself
            if (!is_string($src) || !(preg_match('/^m:[a-f0-9]{32}$/', $src) || (strlen($src) <= 4000000 && preg_match('#^data:image/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+=*$#', $src)))) return null;
            $b = $box();
            return ['id' => $id, 't' => 'image', 'x' => $b['x'], 'y' => $b['y'], 'w' => max(1, abs($b['w'])), 'h' => max(1, abs($b['h'])), 'src' => $src] + (($l = so_link($i['lk'] ?? null)) ? ['lk' => $l] : []);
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
        if (count($out) >= WB_MAX_ITEMS) break;
    }
    return $out;
}

function clean_title($v, string $lang): string
{
    $t = s(['t' => $v], 't', 160);
    return $t !== '' ? $t : ($lang === 'it' ? 'Lavagna senza titolo' : 'Untitled board');
}

/** The small picture of the home: a data: URL of a PNG, JPEG or WebP, not too big; '' otherwise. */
function clean_thumb($v): ?string
{
    if ($v === null) return null;
    if (!is_string($v) || $v === '') return '';
    return strlen($v) <= MAX_THUMB_BYTES && preg_match('#^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$#', $v) ? $v : '';
}

// ------------------------------------------------------------------ boards

/** The settings of the boards of an account (created the first time). */
function profile(array $u): array
{
    $p = q('SELECT * FROM ' . t('wb_profiles') . ' WHERE user_id = ?', [$u['id']])->fetch();
    if (!$p) {
        q('INSERT IGNORE INTO ' . t('wb_profiles') . ' (user_id, prefs, created_at) VALUES (?,?,?)', [$u['id'], '{}', now_utc()]);
        $p = q('SELECT * FROM ' . t('wb_profiles') . ' WHERE user_id = ?', [$u['id']])->fetch();
    }
    return $p;
}

function profile_prefs(array $p): array
{
    $x = json_decode((string)($p['prefs'] ?? ''), true);
    return is_array($x) ? $x : [];
}

/** A board of the account (trashed ones too when $trashed); fails with not_found otherwise. */
function own_board(array $u, $bid, bool $trashed = false, bool $lock = false): array
{
    $bid = valid_code($bid);
    if ($bid === '') fail('not_found', 404);
    $b = q('SELECT * FROM ' . t('wb_boards') . ' WHERE bid = ? AND user_id = ?' . ($lock ? ' FOR UPDATE' : ''), [$bid, $u['id']])->fetch();
    if (!$b || (!$trashed && $b['trashed_at'])) fail('not_found', 404);
    return $b;
}

/**
 * A board this person may open ($u null: nobody signed in): their own, one shared with them, or one open to anyone with
 * the link (without an account only to look at it: editing and commenting by link need an account, as in SavDocuments).
 * role: owner, editor, commenter or viewer, the strongest of the share and of the link; $need refuses a weaker role
 * ('editor': who may only look or comment; 'commenter': who may only look). $lock: for a
 * change (FOR UPDATE). Suspended by the administrators after a report (../../identity/moderation.php): only its owner
 * opens it, only to look at it, and reads why (suspended); a master opens a board while a report on it is open (review).
 */
function board_for(?array $u, $bid, string $need = 'viewer', bool $lock = false): array
{
    $bid = valid_code($bid);
    if ($bid === '') fail('not_found', 404);
    if ($u && ($u['status'] !== 'active' || empty($u['email_verified_at']))) $u = null;
    $uid = $u ? (int)$u['id'] : 0;
    $b = q('SELECT b.*, s.role AS share_role, o.status AS owner_status FROM ' . t('wb_boards') . ' b JOIN ' . t('users') . ' o ON o.id = b.user_id LEFT JOIN ' . t('wb_shares') . ' s ON s.board_id = b.id AND s.user_id = ? WHERE b.bid = ?' . ($lock ? ' FOR UPDATE' : ''), [$uid, $bid])->fetch();
    if (!$b || $b['trashed_at'] || $b['owner_status'] !== 'active') fail('not_found', 404);
    $role = null;
    if ($uid && (int)$b['user_id'] === $uid) $role = 'owner';
    elseif ($b['share_role'] !== null) $role = wb_share_role($b['share_role'], 'editor');
    if ($role !== 'owner' && ($b['visibility'] ?? 'private') === 'link') {
        $link = $u ? wb_share_role($b['link_role'], 'viewer') : 'viewer';
        if ($role === null || wb_rank($link) > wb_rank($role)) $role = $link;
    }
    $b['review'] = false;
    $b['suspended'] = board_suspension((int)$b['id']);
    // a master who is not one of its people (at most someone with the link) looks at a reported board: only to look, in the log
    if ($role !== 'owner' && $b['share_role'] === null && $u && is_master($u) && board_reported((int)$b['id'])) { $role = 'viewer'; $b['review'] = true; }
    if ($role === null) fail($u ? 'not_found' : 'unauthenticated', $u ? 404 : 401);
    if ($b['suspended'] && $role !== 'owner' && !$b['review'] && !($u && is_master($u))) fail('suspended', 403);
    if ($b['suspended'] && $role !== 'owner') $role = 'viewer';
    $b['role'] = $role;
    if (wb_rank($role) < wb_rank($need)) fail('forbidden', 403);
    if ($need !== 'viewer' && $b['suspended']) fail('suspended', 403);
    return $b;
}

// commenter: looks at the board and comments on it (as in SavDocuments and SavPresentations), without changing it
const WB_ROLES = ['viewer', 'commenter', 'editor', 'owner'];

/** The place of a role among the others, from the weakest (-1: none). */
function wb_rank(?string $r): int
{
    $i = array_search($r, WB_ROLES, true);
    return $i === false ? -1 : (int)$i;
}

/** The role a share, a link or a single-use link may have (what the window sends): Write, Comment or Read only. */
function wb_share_role($r, string $default = 'viewer'): string
{
    return in_array($r, ['viewer', 'commenter', 'editor'], true) ? $r : $default;
}

/** The suspension of a board by the administrators: ['note' => why, 'at' => when] or null. */
function board_suspension(int $id): ?array
{
    return function_exists('mod_suspension') ? mod_suspension('board', $id) : null;
}

/** Whether a report on this board waits for a decision (a master may then look at it, and it is written in the log). */
function board_reported(int $id): bool
{
    if (!function_exists('mod_t')) return false;
    try {
        return (bool)q('SELECT 1 FROM ' . mod_t('reports') . " WHERE content_kind = 'board' AND content_id = ? AND status = 'open' LIMIT 1", [$id])->fetchColumn();
    } catch (PDOException $e) {
        return false;
    }
}

/** A board of its owner that can be shared and changed: not suspended. */
function own_board_free(array $u, $bid, bool $lock = false): array
{
    $b = own_board($u, $bid, false, $lock);
    if (board_suspension((int)$b['id'])) fail('suspended', 403);
    return $b;
}

/**
 * A picture of the accounts (m:<id>) drawn on a suspended board: not served to anybody but who owns the picture, the owner
 * of the board and the masters. One cheap query when nothing is suspended (the table may even be missing).
 */
function wb_media_blocked(string $id, int $mediaOwner): bool
{
    if (!function_exists('mod_t')) return false;
    try {
        $owners = q('SELECT b.user_id FROM ' . mod_t('suspended') . ' s JOIN ' . t('wb_boards') . " b ON b.id = s.content_id WHERE s.kind = 'board' AND b.items LIKE ?", ['%"m:' . $id . '"%'])->fetchAll(PDO::FETCH_COLUMN);
    } catch (PDOException $e) {
        return false;
    }
    if (!$owners) return false;
    $u = current_user();
    if (!$u || $u['status'] !== 'active') return true;
    return (int)$u['id'] !== $mediaOwner && !in_array((int)$u['id'], array_map('intval', $owners), true) && !is_master($u);
}

// ---------------------------------------------------------------- general access and single-use links

/** What the Share window shows besides the people: the general access and the single-use links (used and expired ones for 30 days). */
function board_access(array $b): array
{
    $links = q('SELECT i.id, i.role, i.label, i.used_at, i.expires_at, u.name AS by_name FROM ' . t('wb_invites') . ' i LEFT JOIN ' . t('users') . ' u ON u.id = i.used_by WHERE i.board_id = ? AND COALESCE(i.used_at, i.expires_at) > ? ORDER BY i.id DESC LIMIT 100',
        [$b['id'], gmdate('Y-m-d H:i:s', time() - 30 * 86400)])->fetchAll();
    return ['visibility' => ($b['visibility'] ?? 'private') === 'link' ? 'link' : 'private', 'linkRole' => wb_share_role($b['link_role'] ?? ''),
        'links' => array_map(fn($l) => ['id' => (int)$l['id'], 'role' => wb_share_role($l['role']), 'label' => (string)($l['label'] ?? ''), 'used' => iso($l['used_at']), 'by' => $l['by_name'], 'expires' => iso($l['expires_at'])], $links)];
}

/** The people of a board: its owner first, then the ones it is shared with, with their role. Without $emails (who is not
 *  its owner) only names and roles: their addresses and who waits for a share stay with the owner. */
function board_people(array $b, bool $emails = true): array
{
    if (!$emails) return array_map(fn($p) => ['id' => $p['id'], 'name' => $p['name'], 'role' => $p['role']], array_values(array_filter(board_people($b), fn($p) => empty($p['plan']))));
    $out = [];
    $o = q('SELECT id, name, email FROM ' . t('users') . ' WHERE id = ?', [$b['user_id']])->fetch();
    if ($o) $out[] = ['id' => (int)$o['id'], 'name' => $o['name'], 'email' => $o['email'], 'role' => 'owner'];
    foreach (q('SELECT u.id, u.name, u.email, s.role, s.ends_at FROM ' . t('wb_shares') . ' s JOIN ' . t('users') . ' u ON u.id = s.user_id WHERE s.board_id = ? ORDER BY s.created_at', [$b['id']])->fetchAll() as $p)
        $out[] = ['id' => (int)$p['id'], 'name' => $p['name'], 'email' => $p['email'], 'role' => wb_share_role($p['role'], 'editor'), 'ends' => iso($p['ends_at'])];
    // who waits for the start of their share (plan)
    foreach (share_plans_of(t('wb_share_plans'), (string)$b['id']) as $p) {
        $who = q('SELECT name FROM ' . t('users') . ' WHERE email = ?', [$p['email']])->fetch();
        $out[] = ['id' => 0, 'plan' => $p['id'], 'scheduled' => !$p['ended'], 'expired' => $p['ended'] !== null, 'name' => $who ? $who['name'] : $p['email'], 'email' => $p['email'], 'role' => wb_share_role($p['role'], 'editor'),
            'starts' => $p['starts'], 'ends' => $p['ends'], 'notify' => $p['notify']];
    }
    return $out;
}

// ---------------------------------------------------------------- sharing on a schedule (../../identity/share-plans.php)

require_once dirname(__DIR__, 2) . '/identity/share-plans.php';

/**
 * A board shared with an account now: the sharing of the window, and the start of a share on a schedule. $ends: the end
 * of the share (then it goes). $notify: an email to them, only when the board is new for them. False when the address
 * has no active account (any more).
 */
function grant_board(array $board, array $by, string $email, string $role, ?string $ends, bool $notify): bool
{
    $p = q('SELECT id, name, ui_lang FROM ' . t('users') . " WHERE email = ? AND status = 'active'", [$email])->fetch();
    if (!$p || (int)$p['id'] === (int)$board['user_id']) return false;
    $had = q('SELECT 1 FROM ' . t('wb_shares') . ' WHERE board_id = ? AND user_id = ?', [$board['id'], $p['id']])->fetchColumn();
    q('INSERT INTO ' . t('wb_shares') . ' (board_id, user_id, role, ends_at, created_at) VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE role = VALUES(role), ends_at = VALUES(ends_at)', [$board['id'], $p['id'], $role, $ends, now_utc()]);
    share_plan_drop_email(t('wb_share_plans'), (string)$board['id'], $email);
    if ($notify && !$had) {
        $lang = (string)($p['ui_lang'] ?: 'en');
        $T = mail_t($lang);
        $vars = ['by' => $by['name'], 'title' => $board['title'] ?: 'SavWhiteboard', 'role' => $T['role_' . $role]];
        send_notice($email, (string)$p['name'], $lang, fill($T['share_subject'], $vars), $T['share_title'],
            [fill($T['hello'], ['name' => $p['name']]), fill($T['share_body'], $vars), share_ends_line($ends, $lang)], app_url() . '#/b/' . $board['bid'], $T['share_button']);
    }
    return true;
}

/** The plan of a person whose start has come: the share, as if made now (nothing when the board is gone or in the bin). */
function grant_board_planned(array $p): void
{
    $b = q('SELECT * FROM ' . t('wb_boards') . ' WHERE id = ?', [(int)$p['item']])->fetch();
    if (!$b || $b['trashed_at']) return;
    $by = q('SELECT * FROM ' . t('users') . ' WHERE id = ?', [$b['user_id']])->fetch();
    if (!$by || $by['status'] !== 'active') return;
    grant_board($b, $by, $p['email'], wb_share_role($p['role'], 'editor'), $p['ends'], $p['notify']);
}

/** Whose end has come goes, as when the owner removes them (also from who is on the board now). */
function revoke_board_ended(array $row): bool
{
    $st = q('DELETE FROM ' . t('wb_shares') . ' WHERE board_id = ? AND user_id = ? AND ends_at IS NOT NULL AND ends_at <= ?', [$row['board_id'], $row['user_id'], now_utc()]);
    if (!$st->rowCount()) return false;
    q('DELETE FROM ' . t('wb_here') . ' WHERE board_id = ? AND user_id = ?', [$row['board_id'], $row['user_id']]);
    return true;
}

/** What has come of the sharing on a schedule: at the start of every request and from cron. */
function share_tick(): array
{
    // who reaches the end of their share is kept as «Expired» (the owner sees them, can give it back or take them off)
    return share_plans_tick(t('wb_share_plans'), t('wb_shares'), 'grant_board_planned', 'revoke_board_ended',
        fn(array $r) => ['item' => (string)$r['board_id'], 'email' => share_email_of((int)$r['user_id']), 'role' => (string)$r['role']]);
}

/** The boards shared with this person (not in the bin of their owner), for the home: whose they are and what they may do. */
function boards_shared_with(int $uid): array
{
    // (a board suspended by the administrators is not there: only its owner opens it)
    $rows = q('SELECT b.id, b.bid, b.title, b.settings, b.thumb, b.n_items, b.bytes, b.version, b.trashed_at, b.opened_at, b.created_at, b.updated_at, s.role, u.name AS owner_name FROM ' . t('wb_shares') . ' s JOIN ' . t('wb_boards') . ' b ON b.id = s.board_id JOIN ' . t('users') . ' u ON u.id = b.user_id WHERE s.user_id = ? AND b.trashed_at IS NULL ORDER BY b.updated_at DESC', [$uid])->fetchAll();
    $sus = function_exists('mod_suspended_ids') ? array_flip(mod_suspended_ids('board', array_column($rows, 'id'))) : [];
    $rows = array_values(array_filter($rows, fn($b) => !isset($sus[(int)$b['id']])));
    return array_map(fn($b) => out_board_card($b) + ['shared' => true, 'role' => wb_share_role($b['role'], 'editor'), 'owner' => $b['owner_name']], $rows);
}

/** The boards this account starred (its own or shared with it): their ids (bid) as keys. */
function starred_boards(int $uid): array
{
    return array_fill_keys(q('SELECT b.bid FROM ' . t('wb_stars') . ' s JOIN ' . t('wb_boards') . ' b ON b.id = s.board_id WHERE s.user_id = ?', [$uid])->fetchAll(PDO::FETCH_COLUMN), true);
}

/** A board for the list of the home: no items. */
function out_board_card(array $b): array
{
    $s = json_decode((string)$b['settings'], true) ?: [];
    return ['id' => $b['bid'], 'title' => $b['title'], 'bg' => $s['bg'] ?? '#ffffff', 'pat' => $s['pat'] ?? 'dots', 'thumb' => (string)$b['thumb'], 'items' => (int)$b['n_items'], 'bytes' => (int)$b['bytes'],
        'version' => (int)$b['version'], 'trashed' => iso($b['trashed_at']), 'opened' => iso($b['opened_at']), 'created' => iso($b['created_at']), 'updated' => iso($b['updated_at'])];
}

/** A board with its items, each with its version v (1 for the items saved before the versions). */
function out_board(array $b): array
{
    return out_board_card($b) + ['settings' => clean_settings(json_decode((string)$b['settings'], true)), 'list' => array_map(fn($i) => $i + ['v' => 1], json_decode((string)$b['items'], true) ?: [])];
}

function boards_of(int $uid): array
{
    return q('SELECT id, bid, title, settings, thumb, n_items, bytes, version, trashed_at, opened_at, created_at, updated_at FROM ' . t('wb_boards') . ' WHERE user_id = ? ORDER BY updated_at DESC', [$uid])->fetchAll();
}

function create_board(array $u, string $title, array $settings, array $items, string $thumb = ''): array
{
    if ((int)q('SELECT COUNT(*) FROM ' . t('wb_boards') . ' WHERE user_id = ?', [$u['id']])->fetchColumn() >= MAX_BOARDS) fail('too_many', 422);
    $json = json_out($items);
    if (strlen($json) > MAX_BOARD_BYTES) fail('board_big', 413);
    $bid = new_code('wb_boards', 'bid');
    q('INSERT INTO ' . t('wb_boards') . ' (bid, user_id, title, settings, items, thumb, n_items, bytes, version, opened_at, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,1,?,?,?)',
        [$bid, $u['id'], $title, json_out(clean_settings($settings)), $json, $thumb, count($items), strlen($json), now_utc(), now_utc(), now_utc()]);
    return own_board($u, $bid);
}

/** The same item, its version apart. */
function wb_same(array $a, array $b): bool
{
    unset($a['v'], $b['v']);
    return $a == $b;
}

/**
 * Applies the changes of a save to the list of items: put (new or changed), del (ids), order (ids). $base: for the items
 * of put, the version the browser changed (0: one it made); $delBase: the same for del. A change over an older version
 * (somebody else changed the item meanwhile) is refused: [$items, refused [{id, item: as it is now}], versions {id: v}].
 * A browser that sends no version (a page opened before the versions) is not checked: the last change wins, as before.
 * An item deleted by somebody else while it was being changed comes back (as the blocks of SavDocuments).
 */
function apply_item_changes(array $items, array $put, array $del, ?array $order, array $base = [], array $delBase = []): array
{
    $pos = [];
    foreach ($items as $n => $i) $pos[$i['id']] = $n;
    $refused = [];
    $vs = [];
    foreach ($put as $p) {
        $id = $p['id'];
        if (isset($pos[$id])) {
            $cur = $items[$pos[$id]];
            $cv = (int)($cur['v'] ?? 1);
            if (wb_same($cur, $p)) { $vs[$id] = $cv; continue; } // nothing new (also a save sent again after its answer was lost)
            if (array_key_exists($id, $base) && $base[$id] !== $cv) { $refused[] = ['id' => $id, 'item' => $cur + ['v' => $cv]]; continue; }
            $p['v'] = $cv + 1;
            $items[$pos[$id]] = $p;
        } else {
            $p['v'] = 1;
            $pos[$id] = count($items);
            $items[] = $p;
        }
        $vs[$id] = $p['v'];
    }
    if ($del) {
        $gone = [];
        foreach ($del as $id) {
            if (isset($pos[$id], $delBase[$id]) && (int)($items[$pos[$id]]['v'] ?? 1) !== $delBase[$id]) $refused[] = ['id' => $id, 'item' => $items[$pos[$id]] + ['v' => 1]];
            else $gone[$id] = true;
        }
        $items = array_values(array_filter($items, fn($i) => !isset($gone[$i['id']])));
    }
    if ($order) {
        $by = [];
        foreach ($items as $i) $by[$i['id']] = $i;
        $out = [];
        foreach ($order as $id) if (is_string($id) && isset($by[$id])) { $out[] = $by[$id]; unset($by[$id]); }
        $items = array_merge($out, array_values($by)); // what the order did not name (added by another tab) stays on top
    }
    return [$items, $refused, $vs];
}

// ---------------------------------------------------------------- comments (as in SavPresentations)

/** The comments of a board, oldest first, for the panel. */
function wb_comments(array $b): array
{
    $st = q('SELECT c.*, u.name FROM ' . t('wb_comments') . ' c JOIN ' . t('users') . ' u ON u.id = c.user_id WHERE c.board_id = ? ORDER BY c.id LIMIT 2000', [$b['id']]);
    return array_map(fn($c) => ['id' => (int)$c['id'], 'parent' => $c['parent_id'] ? (int)$c['parent_id'] : null, 'user' => (int)$c['user_id'], 'name' => $c['name'],
        'hue' => ((int)$c['user_id'] * 137) % 360, 'a' => $c['anchor'], 'body' => $c['body'], 'resolved' => $c['resolved_at'] !== null, 'edited' => $c['edited_at'] !== null, 'at' => iso($c['created_at'])], $st->fetchAll());
}

/** A mark that changes with every new, changed, resolved or deleted comment: the polling reads the comments again. */
function wb_comments_stamp(array $b): string
{
    $r = q('SELECT COUNT(*), COALESCE(MAX(id), 0), COUNT(resolved_at), COALESCE(SUM(CRC32(body)), 0), COUNT(edited_at) FROM ' . t('wb_comments') . ' WHERE board_id = ?', [$b['id']])->fetch(PDO::FETCH_NUM);
    return implode('.', $r);
}

/** The text of a comment: up to 2000 characters, its lines kept. */
function wb_comment_text(array $src): string
{
    $v = is_string($src['body'] ?? null) ? str_replace(["\r\n", "\r"], "\n", $src['body']) : '';
    $v = trim(preg_replace('/[\x00-\x09\x0B-\x1F\x7F]/u', '', $v) ?? '');
    return mb_substr(preg_replace("/\n{3,}/", "\n\n", $v), 0, 2000);
}

/** Where a new thread is pinned: a point of the board, "p:<x>,<y>" (whole numbers, board coordinates); '' = the whole board. */
function wb_comment_anchor($a): string
{
    if (!is_string($a) || !preg_match('/^p:(-?\d{1,7}),(-?\d{1,7})$/', $a, $m)) return '';
    return 'p:' . (int)$m[1] . ',' . (int)$m[2];
}

/** The settings of an account in SavWhiteboard (wb_profiles), without creating them. */
function wb_prefs_of(int $uid): array
{
    $p = q('SELECT prefs FROM ' . t('wb_profiles') . ' WHERE user_id = ?', [$uid])->fetch();
    return $p ? profile_prefs($p) : [];
}

/** A new comment: an email to the owner and, for a reply, to who started the thread (unless they turned it off). */
function wb_comment_mail(array $b, array $by, string $text, int $starter, string $anchor = ''): void
{
    foreach (array_unique([(int)$b['user_id'], $starter]) as $to) {
        if (!$to || $to === (int)$by['id']) continue;
        $row = q('SELECT * FROM ' . t('users') . ' WHERE id = ?', [$to])->fetch();
        if (!$row || $row['status'] !== 'active' || empty($row['email_verified_at'])) continue;
        if ((wb_prefs_of($to)['mailComments'] ?? true) === false) continue;
        // who can no longer open the board is not told what is said on it
        $reaches = $to === (int)$b['user_id'] || ($b['visibility'] ?? 'private') === 'link'
            || q('SELECT 1 FROM ' . t('wb_shares') . ' WHERE board_id = ? AND user_id = ?', [$b['id'], $to])->fetchColumn();
        if (!$reaches) continue;
        $lang = (string)($row['ui_lang'] ?: 'en');
        $T = mail_t($lang);
        $v = ['by' => $by['name'], 'title' => $b['title'] ?: 'SavWhiteboard'];
        send_notice($row['email'], (string)$row['name'], $lang, fill($T['cm_subject'], $v), $T['cm_title'],
            [fill($T['hello'], ['name' => $row['name']]), fill($T['cm_body'], $v), mb_substr($text, 0, 500)], app_url() . '#/b/' . $b['bid'] . '/comments' . ($anchor !== '' ? '/' . rawurlencode($anchor) : ''), $T['cm_button']);
    }
}
