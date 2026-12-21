<?php
/**
 * SavNotebooks — notebooks and what they may contain.
 *
 * A notebook is {title, settings, sheets}. settings: {cover, size, orient, font, tsize, flow (v | h: the sheets one under the other, or side by side like a book), scroll (free | snap: it stops on whole sheets), paper {bg, pat, gap, pc}, view}.
 * sheets is the list of its sheets, in order. Every sheet has an id (made by the browser), its paper (bg, pat, gap, pc),
 * doc (the typed text: a small set of HTML, see clean_doc) and items, what is drawn by hand, in order (the last on top):
 *   stroke  a line by hand: tool (pen | pencil | marker), c colour, s size, p = [x, y, pressure, x, y, pressure, …]
 *   shape   k (rect | ellipse | diamond | triangle | line | arrow), x y w h (w and h may be negative for lines), c, s, f fill, d dashed
 *   image   x y w h, src (a data: URL of a PNG, JPEG, WebP or GIF picture)
 * The same list lives in assets/model.js (clean…): keep them in step. Coordinates are units of the page (A4 = 794 × 1123).
 *
 * Saving sends changes, not the whole notebook: sheets (new sheets, or a new paper or typed text: without their items),
 * drop (ids of sheets gone), order (the ids of the sheets, only when it changed), put ([sheet, item] new or changed),
 * del ([sheet, item id]) and iorder ([sheet, ids]: the items of a sheet in a new order). Two tabs can both save: each
 * sheet and item is the last version that arrived.
 */

declare(strict_types=1);

const NB_TOOLS = ['pen', 'pencil', 'marker'];
const NB_SHAPES = ['rect', 'ellipse', 'diamond', 'triangle', 'line', 'arrow'];
const NB_FONTS = ['sans', 'serif', 'mono', 'hand'];
const NB_PATTERNS = ['none', 'dots', 'grid', 'lines', 'ruled', 'cornell', 'iso', 'staff', 'tab', 'mm', 'hex']; // the same list as assets/model.js PATTERNS
const NB_SIZES = ['a4', 'a5', 'letter', 'square', 'wide'];
const NB_MAX_SHEETS = 500;
const NB_MAX_ITEMS = 20000;            // items of one sheet
const NB_MAX_POINTS = 60000;           // numbers of one stroke (20000 points)
const NB_MAX_DOC = 200000;             // typed text of one sheet, as HTML
const NB_COVER = '#7b5434';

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

function valid_id($v): bool
{
    return is_string($v) && preg_match('/^[A-Za-z0-9_-]{1,24}$/', $v) === 1;
}

/** A number of a sheet: finite, rounded to 2 decimals, inside [$min, $max]. */
function nb_num($v, float $min = -2e4, float $max = 2e4, float $default = 0): float
{
    if (!is_int($v) && !is_float($v) && !(is_string($v) && is_numeric($v))) return $default;
    $f = (float)$v;
    if (!is_finite($f)) return $default;
    return round(max($min, min($max, $f)), 2);
}

function nb_pick($v, array $list, string $default): string
{
    return is_string($v) && in_array($v, $list, true) ? $v : $default;
}

// ------------------------------------------------------------------ what a notebook may contain

function clean_paper($p): array
{
    $p = is_array($p) ? $p : [];
    return ['bg' => valid_color($p['bg'] ?? '', '#ffffff'), 'pat' => nb_pick($p['pat'] ?? '', NB_PATTERNS, 'lines'), 'gap' => nb_num($p['gap'] ?? 30, 8, 80, 30), 'pc' => valid_color($p['pc'] ?? '', '')];
}

function clean_settings($s): array
{
    $s = is_array($s) ? $s : [];
    $out = [
        'cover' => valid_color($s['cover'] ?? '', NB_COVER),
        'size' => nb_pick($s['size'] ?? '', NB_SIZES, 'a4'),
        'orient' => nb_pick($s['orient'] ?? '', ['p', 'l'], 'p'),
        'font' => nb_pick($s['font'] ?? '', NB_FONTS, 'sans'),
        'tsize' => nb_pick($s['tsize'] ?? '', ['s', 'm', 'l'], 'm'),
        'flow' => nb_pick($s['flow'] ?? '', ['v', 'h'], 'v'),
        'scroll' => nb_pick($s['scroll'] ?? '', ['free', 'snap'], 'free'),
        'paper' => clean_paper($s['paper'] ?? []),
    ];
    if (isset($s['view']) && is_array($s['view'])) $out['view'] = ['z' => nb_num($s['view']['z'] ?? 1, .1, 6, 1), 'at' => (int)nb_num($s['view']['at'] ?? 0, 0, 1000, 0)];
    return $out;
}

/** One item as the browser sent it, cleaned; null when it is not an item. */
function clean_item($i): ?array
{
    if (!is_array($i) || !valid_id($i['id'] ?? null)) return null;
    $id = $i['id'];
    $box = fn() => ['x' => nb_num($i['x'] ?? 0), 'y' => nb_num($i['y'] ?? 0), 'w' => nb_num($i['w'] ?? 0), 'h' => nb_num($i['h'] ?? 0)];
    switch ($i['t'] ?? '') {
        case 'stroke':
            $p = $i['p'] ?? null;
            if (!is_array($p) || count($p) < 3 || count($p) > NB_MAX_POINTS) return null;
            $pts = [];
            foreach (array_values($p) as $n => $v) $pts[] = $n % 3 === 2 ? nb_num($v, 0, 1, .5) : nb_num($v);
            $pts = array_slice($pts, 0, count($pts) - count($pts) % 3);
            return ['id' => $id, 't' => 'stroke', 'tool' => nb_pick($i['tool'] ?? '', NB_TOOLS, 'pen'), 'c' => valid_color($i['c'] ?? '', '#1c1c1c'), 's' => nb_num($i['s'] ?? 3, .3, 200, 3), 'p' => $pts];
        case 'shape':
            $k = nb_pick($i['k'] ?? '', NB_SHAPES, 'rect');
            $b = $box();
            if ($k !== 'line' && $k !== 'arrow') { $b['w'] = abs($b['w']); $b['h'] = abs($b['h']); }
            return ['id' => $id, 't' => 'shape', 'k' => $k] + $b + ['c' => valid_color($i['c'] ?? '', '#1c1c1c'), 's' => nb_num($i['s'] ?? 3, .3, 100, 3), 'f' => valid_color($i['f'] ?? '', ''), 'd' => !empty($i['d'])];
        case 'image':
            $src = $i['src'] ?? '';
            if (!is_string($src) || strlen($src) > 4000000 || !preg_match('#^data:image/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+=*$#', $src)) return null;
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
        if (count($out) >= NB_MAX_ITEMS) break;
    }
    return $out;
}

/** A style attribute of the typed text: only colours, alignment, bold, italic and lines (the same list as assets/model.js). */
function clean_style(string $css): string
{
    $color = '/^(#[0-9a-f]{3,8}|rgba?\(\s*[\d.]+%?\s*,\s*[\d.]+%?\s*,\s*[\d.]+%?\s*(,\s*[\d.]+%?\s*)?\)|[a-z]{3,20})$/i';
    $ok = [
        'color' => $color, 'background-color' => $color, 'text-align' => '/^(left|center|right|justify|start|end)$/',
        'font-weight' => '/^(bold|normal|[1-9]00)$/', 'font-style' => '/^(italic|normal)$/',
        'text-decoration' => '/^((underline|line-through|none)\s*)+$/', 'text-decoration-line' => '/^((underline|line-through|none)\s*)+$/',
    ];
    $out = [];
    foreach (explode(';', $css) as $part) {
        if (!preg_match('/^\s*([a-z-]+)\s*:\s*(.+?)\s*$/i', $part, $m)) continue;
        $k = strtolower($m[1]);
        $v = preg_replace('/\s*!important$/', '', strtolower($m[2]));
        if (isset($ok[$k]) && strlen($v) < 60 && preg_match($ok[$k], $v)) $out[] = "$k: $v";
    }
    return implode('; ', $out);
}

/**
 * The typed text of a sheet: only a small set of tags and attributes stays (the same list as cleanDoc in assets/model.js).
 * Tags that are not allowed are unwrapped (their text stays); scripts, styles, frames and the like go with what is inside.
 */
function clean_doc($html): string
{
    if (!is_string($html) || trim($html) === '') return '';
    if (strlen($html) > NB_MAX_DOC * 2) $html = mb_substr($html, 0, NB_MAX_DOC * 2);
    if (!class_exists('DOMDocument')) return htmlspecialchars(strip_tags($html), ENT_NOQUOTES, 'UTF-8');
    $tags = ['p', 'div', 'br', 'h1', 'h2', 'h3', 'ul', 'ol', 'li', 'blockquote', 'pre', 'code', 'b', 'strong', 'i', 'em', 'u', 's', 'strike', 'del', 'span', 'a', 'hr', 'sub', 'sup', 'mark'];
    $drop = ['script', 'style', 'iframe', 'object', 'embed', 'template', 'noscript', 'svg', 'math', 'head', 'title', 'meta', 'link', 'img', 'video', 'audio', 'canvas', 'form', 'input', 'button', 'select', 'textarea'];
    $styled = ['p', 'div', 'h1', 'h2', 'h3', 'li', 'span', 'mark', 'blockquote', 'b', 'strong', 'i', 'em', 'u', 's'];
    $doc = new DOMDocument();
    $prev = libxml_use_internal_errors(true);
    $doc->loadHTML('<?xml encoding="UTF-8"><html><body><div id="r">' . $html . '</div></body></html>', LIBXML_NONET);
    libxml_clear_errors();
    libxml_use_internal_errors($prev);
    $root = $doc->getElementById('r');
    if (!$root) return '';
    $walk = function (DOMNode $node) use (&$walk, $tags, $drop, $styled) {
        foreach (iterator_to_array($node->childNodes) as $n) {
            if ($n->nodeType === XML_TEXT_NODE) continue;
            if ($n->nodeType !== XML_ELEMENT_NODE) { $node->removeChild($n); continue; }
            /** @var DOMElement $n */
            $tag = strtolower($n->nodeName);
            if (in_array($tag, $drop, true)) { $node->removeChild($n); continue; }
            $walk($n);
            if (!in_array($tag, $tags, true) || ($tag === 'span' && !$n->hasAttribute('style'))) {
                while ($n->firstChild) $node->insertBefore($n->firstChild, $n);
                $node->removeChild($n);
                continue;
            }
            foreach (iterator_to_array($n->attributes) as $a) {
                $k = strtolower($a->nodeName);
                $v = (string)$a->nodeValue;
                if ($k === 'style' && in_array($tag, $styled, true)) { $st = clean_style($v); if ($st !== '') $n->setAttribute('style', $st); else $n->removeAttribute('style'); }
                elseif ($k === 'href' && $tag === 'a' && preg_match('#^(https?:|mailto:)#i', trim($v))) $n->setAttribute('href', trim($v));
                elseif ($k === 'data-checked' && $tag === 'li') $n->setAttribute('data-checked', $v === '1' ? '1' : '0');
                elseif ($k === 'class' && $tag === 'ul' && preg_match('/\bchk\b/', $v)) $n->setAttribute('class', 'chk');
                else $n->removeAttribute($a->nodeName);
            }
            if ($tag === 'a') { $n->setAttribute('rel', 'noopener noreferrer'); $n->setAttribute('target', '_blank'); }
            if ($tag === 'span' && !$n->hasAttribute('style')) {
                while ($n->firstChild) $node->insertBefore($n->firstChild, $n);
                $node->removeChild($n);
            }
        }
    };
    $walk($root);
    $out = '';
    foreach ($root->childNodes as $c) $out .= $doc->saveHTML($c);
    $out = trim($out);
    if (preg_match('#^(<p>(<br>)?</p>|<br>)?$#', $out)) return '';
    return strlen($out) > NB_MAX_DOC ? '' : $out;
}

/** The paper and typed text of a sheet (without its items); null when it is not a sheet. */
function clean_sheet_meta($s): ?array
{
    if (!is_array($s) || !valid_id($s['id'] ?? null)) return null;
    return ['id' => $s['id']] + clean_paper($s) + ['doc' => clean_doc($s['doc'] ?? '')];
}

/** Whole sheets (a new notebook, a file opened from the device). */
function clean_sheets($list): array
{
    $out = [];
    $seen = [];
    foreach (is_array($list) ? $list : [] as $s) {
        $c = clean_sheet_meta($s);
        if (!$c || isset($seen[$c['id']])) continue;
        $seen[$c['id']] = true;
        $c['items'] = clean_items($s['items'] ?? []);
        $out[] = $c;
        if (count($out) >= NB_MAX_SHEETS) break;
    }
    return $out;
}

function clean_title($v, string $lang): string
{
    $t = s(['t' => $v], 't', 160);
    return $t !== '' ? $t : ($lang === 'it' ? 'Quaderno senza titolo' : 'Untitled notebook');
}

// ------------------------------------------------------------------ tags (as in SavReads)

/** Tags as people write them: no commas or #, at most 40 characters each, 20 per notebook, the same tag once. */
function clean_tags($v): array
{
    $list = is_array($v) ? $v : explode(',', (string)$v);
    $out = [];
    foreach ($list as $t) {
        if (!is_string($t)) continue;
        $t = trim(preg_replace('/[\x00-\x1F\x7F,#]+/u', ' ', $t) ?? '');
        $t = mb_substr(preg_replace('/\s+/u', ' ', $t) ?? '', 0, 40);
        if ($t !== '' && !in_array(mb_strtolower($t), array_map('mb_strtolower', $out), true)) $out[] = $t;
        if (count($out) >= 20) break;
    }
    return $out;
}

/** Tags as kept: ",one,two," (one tag is found with LIKE '%,tag,%'); the ones that do not fit in the column are left out. */
function tags_col(array $tags): string
{
    while ($tags && mb_strlen(',' . implode(',', $tags) . ',') > 600) array_pop($tags);
    return $tags ? ',' . implode(',', $tags) . ',' : '';
}

function tags_of(?string $col): array
{
    return array_values(array_filter(explode(',', (string)$col), fn($t) => $t !== ''));
}

// ------------------------------------------------------------------ notebooks

/** The settings of the notebooks of an account (created the first time). */
function profile(array $u): array
{
    $p = q('SELECT * FROM ' . t('nb_profiles') . ' WHERE user_id = ?', [$u['id']])->fetch();
    if (!$p) {
        q('INSERT IGNORE INTO ' . t('nb_profiles') . ' (user_id, prefs, created_at) VALUES (?,?,?)', [$u['id'], '{}', now_utc()]);
        $p = q('SELECT * FROM ' . t('nb_profiles') . ' WHERE user_id = ?', [$u['id']])->fetch();
    }
    return $p;
}

function profile_prefs(array $p): array
{
    $x = json_decode((string)($p['prefs'] ?? ''), true);
    return is_array($x) ? $x : [];
}

/** A notebook of the account (trashed ones too when $trashed); fails with not_found otherwise. */
function own_notebook(array $u, $nid, bool $trashed = false, bool $lock = false): array
{
    $nid = valid_code($nid);
    if ($nid === '') fail('not_found', 404);
    $b = q('SELECT * FROM ' . t('nb_notebooks') . ' WHERE nid = ? AND user_id = ?' . ($lock ? ' FOR UPDATE' : ''), [$nid, $u['id']])->fetch();
    if (!$b || (!$trashed && $b['trashed_at'])) fail('not_found', 404);
    return $b;
}

/** A notebook for the list of the home: no sheets, only what the cover shows. */
function out_notebook_card(array $b): array
{
    $s = clean_settings(json_decode((string)$b['settings'], true));
    return ['id' => $b['nid'], 'title' => $b['title'], 'cover' => $s['cover'], 'size' => $s['size'], 'orient' => $s['orient'], 'paper' => $s['paper'], 'sheets' => (int)$b['n_sheets'], 'bytes' => (int)$b['bytes'],
        'tags' => tags_of($b['tags'] ?? ''), 'version' => (int)$b['version'], 'trashed' => iso($b['trashed_at']), 'opened' => iso($b['opened_at']), 'created' => iso($b['created_at']), 'updated' => iso($b['updated_at'])];
}

function out_notebook(array $b): array
{
    return out_notebook_card($b) + ['settings' => clean_settings(json_decode((string)$b['settings'], true)), 'list' => json_decode((string)$b['sheets'], true) ?: []];
}

function notebooks_of(int $uid): array
{
    return q('SELECT id, nid, title, settings, n_sheets, bytes, version, tags, trashed_at, opened_at, created_at, updated_at, (SELECT COUNT(*) FROM ' . t('nb_shares') . ' sh WHERE sh.notebook_id = n.id) people FROM ' . t('nb_notebooks') . ' n WHERE user_id = ? ORDER BY updated_at DESC', [$uid])->fetchAll();
}

/** The notebooks this account starred: their ids (of the table) as keys. */
function starred_notebooks(int $uid): array
{
    return array_fill_keys(array_map('intval', q('SELECT notebook_id FROM ' . t('nb_stars') . ' WHERE user_id = ?', [$uid])->fetchAll(PDO::FETCH_COLUMN)), true);
}

function create_notebook(array $u, string $title, array $settings, array $sheets, array $tags = []): array
{
    if ((int)q('SELECT COUNT(*) FROM ' . t('nb_notebooks') . ' WHERE user_id = ?', [$u['id']])->fetchColumn() >= MAX_NOTEBOOKS) fail('too_many', 422);
    $settings = clean_settings($settings);
    if (!$sheets) $sheets = [['id' => substr(bin2hex(random_bytes(8)), 0, 12)] + $settings['paper'] + ['doc' => '', 'items' => []]];
    $json = json_out($sheets);
    if (strlen($json) > MAX_NOTEBOOK_BYTES) fail('notebook_big', 413);
    $nid = new_code('nb_notebooks', 'nid');
    q('INSERT INTO ' . t('nb_notebooks') . ' (nid, user_id, title, settings, sheets, n_sheets, bytes, version, tags, opened_at, created_at, updated_at) VALUES (?,?,?,?,?,?,?,1,?,?,?,?)',
        [$nid, $u['id'], $title, json_out($settings), $json, count($sheets), strlen($json), tags_col(clean_tags($tags)), now_utc(), now_utc(), now_utc()]);
    return own_notebook($u, $nid);
}

/**
 * Applies the changes of a save to the sheets. $metas: new or changed sheets (paper, typed text); $drop: ids of sheets
 * gone; $order: ids of the sheets; $put: [sheet id, item]; $del: [sheet id, item id]; $iorder: [sheet id, item ids].
 */
function apply_changes(array $sheets, array $metas, array $drop, ?array $order, array $put, array $del, array $iorder): array
{
    $pos = [];
    foreach ($sheets as $n => $s) $pos[$s['id']] = $n;
    foreach ($metas as $m) {
        if (isset($pos[$m['id']])) $sheets[$pos[$m['id']]] = $m + ['items' => $sheets[$pos[$m['id']]]['items'] ?? []];
        elseif (count($sheets) < NB_MAX_SHEETS) { $pos[$m['id']] = count($sheets); $sheets[] = $m + ['items' => []]; }
    }
    // items, sheet by sheet: an index of the ids of each sheet that is touched
    $idx = [];
    $at = function (string $sid, string $iid) use (&$sheets, &$idx, $pos): ?int {
        if (!isset($pos[$sid])) return null;
        if (!isset($idx[$sid])) { $idx[$sid] = []; foreach ($sheets[$pos[$sid]]['items'] as $n => $i) $idx[$sid][$i['id']] = $n; }
        return $idx[$sid][$iid] ?? -1;
    };
    foreach ($put as [$sid, $item]) {
        $n = $at($sid, $item['id']);
        if ($n === null) continue;
        $s = &$sheets[$pos[$sid]];
        if ($n >= 0) $s['items'][$n] = $item;
        elseif (count($s['items']) < NB_MAX_ITEMS) { $idx[$sid][$item['id']] = count($s['items']); $s['items'][] = $item; }
        unset($s);
    }
    $gone = [];
    foreach ($del as [$sid, $iid]) if (isset($pos[$sid])) $gone[$sid][$iid] = true;
    foreach ($gone as $sid => $ids) $sheets[$pos[$sid]]['items'] = array_values(array_filter($sheets[$pos[$sid]]['items'], fn($i) => !isset($ids[$i['id']])));
    foreach ($iorder as [$sid, $ids]) {
        if (!isset($pos[$sid])) continue;
        $by = [];
        foreach ($sheets[$pos[$sid]]['items'] as $i) $by[$i['id']] = $i;
        $out = [];
        foreach ($ids as $id) if (is_string($id) && isset($by[$id])) { $out[] = $by[$id]; unset($by[$id]); }
        $sheets[$pos[$sid]]['items'] = array_merge($out, array_values($by)); // what the order did not name (added by another tab) stays on top
    }
    if ($drop) {
        $d = array_flip($drop);
        $sheets = array_values(array_filter($sheets, fn($s) => !isset($d[$s['id']])));
    }
    if ($order) {
        $by = [];
        foreach ($sheets as $s) $by[$s['id']] = $s;
        $out = [];
        foreach ($order as $id) if (is_string($id) && isset($by[$id])) { $out[] = $by[$id]; unset($by[$id]); }
        $sheets = array_merge($out, array_values($by)); // sheets added by another tab go at the end
    }
    if (!$sheets) $sheets = [['id' => substr(bin2hex(random_bytes(8)), 0, 12)] + clean_paper([]) + ['doc' => '', 'items' => []]];
    return $sheets;
}

// ------------------------------------------------------------------ working together (as in SavDiagrams and SavScores)

// commenter: reads and comments (as in SavDocuments and SavPresentations), without changing the notebook
const NB_ROLES = ['viewer', 'commenter', 'editor', 'owner'];

function nb_rank(?string $r): int
{
    $i = $r === null ? false : array_search($r, NB_ROLES, true);
    return $i === false ? -1 : (int)$i;
}

/** The shared moderation of SavOffice with the tables of the notebooks (also from index.php, og.php and cron). */
function nb_mod(): void
{
    if (!function_exists('mod_is_suspended')) require_once dirname(__DIR__, 2) . '/identity/moderation.php';
    if (mod_setup()[0] === null) mod_setup('savnotes', 'nb_');
}

/** A notebook by its nid (trashed ones too), with its owner's name and status; null when there is none. */
function notebook_by_nid($nid, bool $lock = false): ?array
{
    $nid = valid_code($nid);
    if ($nid === '') return null;
    $b = q('SELECT s.*, u.name AS owner, u.status AS ustatus FROM ' . t('nb_notebooks') . ' s JOIN ' . t('users') . ' u ON u.id = s.user_id WHERE s.nid = ?' . ($lock ? ' FOR UPDATE' : ''), [$nid])->fetch();
    if (!$b) return null;
    nb_mod();
    $b['suspended'] = mod_is_suspended('sharednotebook', (int)$b['id']);
    return $b;
}

/** Writing for a time: once write_until is past, who could change the notebook can only look at it. */
function nb_write_role(string $role, ?string $until): string
{
    return $role === 'editor' && $until !== null && $until <= now_utc() ? 'viewer' : $role;
}

/** The end of the writing of a person: '' or nothing = no end; otherwise a time to come (at most 5 years away), in UTC. */
function nb_clean_until($v): ?string
{
    if (!is_string($v) || trim($v) === '') return null;
    $ts = strtotime($v);
    if ($ts === false || $ts <= time() || $ts > time() + 5 * 366 * 86400) fail('bad_until', 422);
    return gmdate('Y-m-d H:i:s', $ts);
}

/**
 * The role of a person (null: not signed in) on a notebook: owner, editor or viewer; null when it cannot open it. The
 * people it is shared with, and anybody with its link (only to look). A suspended link stops both: the notebook opens only
 * for its owner, and for the masters to judge a report (as viewers).
 */
function nb_role(array $b, ?array $u): ?string
{
    if ($u && ($u['status'] !== 'active' || empty($u['email_verified_at']))) $u = null;
    if ($u && (int)$b['user_id'] === (int)$u['id']) return 'owner';
    if ($u && is_master($u) && $b['suspended']) return 'viewer';
    if ($b['ustatus'] !== 'active' || $b['trashed_at'] || $b['suspended']) return null;
    $role = null;
    if ($u) {
        $row = q('SELECT role, write_until FROM ' . t('nb_shares') . ' WHERE notebook_id = ? AND user_id = ?', [$b['id'], $u['id']])->fetch();
        $role = $row ? nb_write_role((string)$row['role'], $row['write_until']) : null;
    }
    if ($role === null && $u && is_master($u)) $role = 'viewer';
    return $role;
}

/** The notebook and the role of the person, or a 404 that does not say whether it exists; $min: the least role needed. */
function require_notebook(?array $u, $nid, string $min, bool $lock = false): array
{
    $b = notebook_by_nid($nid, $lock);
    $role = $b ? nb_role($b, $u) : null;
    if (!$b || $role === null || $b['trashed_at']) fail('not_found', 404);
    if (nb_rank($role) < nb_rank($min)) fail('forbidden', 403);
    return [$b, $role];
}

/** The notebooks of other people this account can open: shared with it by name. Not the trashed or suspended ones. */
function shared_notebooks_of(array $u): array
{
    $rows = q('SELECT s.id, s.nid, s.title, s.settings, s.n_sheets, s.bytes, s.version, s.tags, s.user_id, s.trashed_at, sh.opened_at, s.created_at, s.updated_at, sh.role, sh.write_until, o.name owner_name
        FROM ' . t('nb_shares') . ' sh JOIN ' . t('nb_notebooks') . ' s ON s.id = sh.notebook_id JOIN ' . t('users') . ' o ON o.id = s.user_id
        WHERE sh.user_id = ? AND s.user_id <> ? AND s.trashed_at IS NULL AND o.status = \'active\' ORDER BY s.updated_at DESC LIMIT 500', [$u['id'], $u['id']])->fetchAll();
    nb_mod();
    $sus = array_flip(mod_suspended_ids('sharednotebook', array_column($rows, 'id')));
    return array_values(array_filter($rows, fn($b) => !isset($sus[(int)$b['id']])));
}

/** Shares sent to an address become those of the account that confirms it. */
function nb_claim_shares(array $u): void
{
    if (empty($u['email_verified_at'])) return;
    q('UPDATE ' . t('nb_shares') . ' SET user_id = ? WHERE email = ? AND user_id IS NULL', [$u['id'], $u['email']]);
}

function nb_prefs_of(int $uid): array
{
    $p = q('SELECT prefs FROM ' . t('nb_profiles') . ' WHERE user_id = ?', [$uid])->fetchColumn();
    return json_decode((string)$p, true) ?: [];
}

/**
 * A person gets access to a notebook now: the sharing of the window, and the start of an access on a schedule. $until:
 * the end of the writing (editors), $ends: the end of the access. $notify: the email (unless they turned it off).
 */
function nb_grant_share(array $b, array $by, string $email, string $role, ?string $until, ?string $ends, bool $notify): void
{
    require_once dirname(__DIR__, 2) . '/identity/share-plans.php';
    $row = q('SELECT id, name, ui_lang FROM ' . t('users') . ' WHERE email = ? AND email_verified_at IS NOT NULL', [$email])->fetch() ?: null;
    $new = !q('SELECT 1 FROM ' . t('nb_shares') . ' WHERE notebook_id = ? AND email = ?', [$b['id'], $email])->fetchColumn();
    q('INSERT INTO ' . t('nb_shares') . ' (notebook_id, user_id, email, role, write_until, ends_at, created_at) VALUES (?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE role = VALUES(role), write_until = VALUES(write_until), ends_at = VALUES(ends_at), user_id = COALESCE(user_id, VALUES(user_id))',
        [$b['id'], $row ? $row['id'] : null, $email, $role, $until, $ends, now_utc()]);
    share_plan_drop_email(t('nb_share_plans'), (string)$b['id'], $email);
    if ($new && $notify && !($row && (nb_prefs_of((int)$row['id'])['mailShare'] ?? true) === false)) {
        require_once __DIR__ . '/mail.php';
        $lang = $row ? (string)$row['ui_lang'] : (string)$by['ui_lang'];
        $T = mail_t($lang);
        $vars = ['by' => $by['name'], 'title' => $b['title'], 'role' => $T['nb_roles'][$role]];
        send_notice($email, $row ? (string)$row['name'] : '', $lang, fill($T['nb_share_subject'], $vars), $T['nb_share_title'],
            [$row ? fill($T['hello'], ['name' => $row['name']]) : $T['hello_plain'], fill($T['nb_share_body'], $vars), share_ends_line($ends, $lang), $row ? '' : $T['nb_share_signup']], app_url() . '#/n/' . $b['nid'], $T['nb_share_button']);
    }
}

/** The plan of a person whose start has come: the access, as if shared now (nothing when the notebook is gone). */
function nb_grant_planned(array $p): void
{
    $b = q('SELECT * FROM ' . t('nb_notebooks') . ' WHERE id = ?', [(int)$p['item']])->fetch();
    if (!$b || $b['trashed_at']) return;
    nb_mod();
    if (mod_is_suspended('sharednotebook', (int)$b['id'])) return;
    $by = q('SELECT * FROM ' . t('users') . ' WHERE id = ?', [$b['user_id']])->fetch();
    if (!$by || $by['status'] !== 'active') return;
    $until = $p['role'] === 'editor' && !empty($p['extra']['until']) ? (string)$p['extra']['until'] : null;
    $role = $until !== null && $until <= now_utc() ? 'viewer' : $p['role'];
    nb_grant_share($b, $by, $p['email'], $role, $role === 'editor' ? $until : null, $p['ends'], $p['notify']);
}

/** What has come of the access on a schedule (../../identity/share-plans.php): at the start of every request and from cron. */
function share_tick(): array
{
    require_once dirname(__DIR__, 2) . '/identity/share-plans.php';
    return share_plans_tick(t('nb_share_plans'), t('nb_shares'), 'nb_grant_planned', null,
        fn(array $r) => ['item' => (string)$r['notebook_id'], 'email' => $r['email'] ?: share_email_of($r['user_id'] !== null ? (int)$r['user_id'] : null), 'role' => (string)$r['role']]);
}

/** Who has the notebook open now: this browser is marked present (with the sheet it is at), the others are returned. */
function nb_presence(array $b, array $u, string $client, string $sheet): array
{
    if (preg_match('/^[A-Za-z0-9]{12}$/', $client)) {
        q('INSERT INTO ' . t('nb_presence') . ' (notebook_id, client, user_id, sheet, seen_at) VALUES (?,?,?,?,?) ON DUPLICATE KEY UPDATE user_id = VALUES(user_id), sheet = VALUES(sheet), seen_at = VALUES(seen_at)', [$b['id'], $client, $u['id'], valid_id($sheet) ? $sheet : '', now_utc()]);
        if (random_int(1, 40) === 1) q('DELETE FROM ' . t('nb_presence') . ' WHERE seen_at < ?', [gmdate('Y-m-d H:i:s', time() - 600)]);
    }
    $st = q('SELECT p.client, p.sheet, p.user_id, u.name FROM ' . t('nb_presence') . ' p JOIN ' . t('users') . ' u ON u.id = p.user_id WHERE p.notebook_id = ? AND p.seen_at > ? AND p.client <> ?', [$b['id'], gmdate('Y-m-d H:i:s', time() - 25), $client]);
    return array_map(fn($p) => ['client' => $p['client'], 'name' => $p['name'], 'me' => (int)$p['user_id'] === (int)$u['id'], 'sheet' => $p['sheet'], 'hue' => ((int)$p['user_id'] * 137) % 360], $st->fetchAll());
}

/** The window «Share» of a notebook: its link, the people (and those on a schedule), the single-use links. */
function nb_out_share(array $b): array
{
    require_once dirname(__DIR__, 2) . '/identity/share-plans.php';
    $st = q('SELECT s.id, s.email, s.role, s.write_until, s.ends_at, s.user_id, u.name FROM ' . t('nb_shares') . ' s LEFT JOIN ' . t('users') . ' u ON u.id = s.user_id WHERE s.notebook_id = ? ORDER BY s.id', [$b['id']]);
    $people = array_map(fn($p) => ['id' => (int)$p['id'], 'email' => $p['email'], 'name' => $p['name'], 'role' => $p['role'], 'pending' => $p['user_id'] === null,
        'until' => $p['role'] === 'editor' ? iso($p['write_until']) : null, 'ended' => nb_write_role((string)$p['role'], $p['write_until']) !== $p['role'], 'ends' => iso($p['ends_at'])], $st->fetchAll());
    foreach (share_plans_of(t('nb_share_plans'), (string)$b['id']) as $p) {
        $name = q('SELECT name FROM ' . t('users') . ' WHERE email = ? AND email_verified_at IS NOT NULL', [$p['email']])->fetchColumn();
        $people[] = ['id' => $p['id'], 'plan' => true, 'scheduled' => !$p['ended'], 'expired' => $p['ended'] !== null, 'email' => $p['email'], 'name' => $name ?: null, 'role' => $p['role'], 'pending' => false,
            'until' => $p['role'] === 'editor' && !empty($p['extra']['until']) ? iso($p['extra']['until']) : null, 'ended' => false, 'starts' => $p['starts'], 'ends' => $p['ends'], 'notify' => $p['notify']];
    }
    $o = q('SELECT name, email FROM ' . t('users') . ' WHERE id = ?', [$b['user_id']])->fetch();
    $links = array_map(fn($l) => ['id' => (int)$l['id'], 'role' => $l['role'], 'label' => $l['label'] ?? '', 'expires' => iso($l['expires_at']), 'used' => $l['used_at'] ? iso($l['used_at']) : null, 'by' => $l['name']],
        q('SELECT i.id, i.role, i.label, i.expires_at, i.used_at, u.name FROM ' . t('nb_invites') . ' i LEFT JOIN ' . t('users') . ' u ON u.id = i.used_by WHERE i.notebook_id = ? ORDER BY i.id DESC LIMIT 50', [$b['id']])->fetchAll());
    nb_mod();
    $sus = mod_suspension('sharednotebook', (int)$b['id']);
    return ['ok' => true, 'suspended' => $sus !== null, 'note' => (string)($sus['note'] ?? ''),
        'owner' => ['name' => $o['name'] ?? '', 'email' => $o['email'] ?? ''], 'people' => $people, 'links' => $links];
}

/** The role a share may have (what the window sends): Write, Comment or Read only. */
function nb_share_role($r): string
{
    return in_array($r, ['editor', 'commenter'], true) ? $r : 'viewer';
}

// ------------------------------------------------------------------ comments (as in SavPresentations)

/** The comments of a notebook, oldest first, for the panel. */
function nb_comments(array $b): array
{
    $st = q('SELECT c.*, u.name FROM ' . t('nb_comments') . ' c JOIN ' . t('users') . ' u ON u.id = c.user_id WHERE c.notebook_id = ? ORDER BY c.id LIMIT 2000', [$b['id']]);
    return array_map(fn($c) => ['id' => (int)$c['id'], 'parent' => $c['parent_id'] ? (int)$c['parent_id'] : null, 'user' => (int)$c['user_id'], 'name' => $c['name'],
        'hue' => ((int)$c['user_id'] * 137) % 360, 'a' => $c['anchor'], 'body' => $c['body'], 'resolved' => $c['resolved_at'] !== null, 'edited' => $c['edited_at'] !== null, 'at' => iso($c['created_at'])], $st->fetchAll());
}

/** A mark that changes with every new, changed, resolved or deleted comment: the polling reads the comments again. */
function nb_comments_stamp(array $b): string
{
    $r = q('SELECT COUNT(*), COALESCE(MAX(id), 0), COUNT(resolved_at), COALESCE(SUM(CRC32(body)), 0), COUNT(edited_at) FROM ' . t('nb_comments') . ' WHERE notebook_id = ?', [$b['id']])->fetch(PDO::FETCH_NUM);
    return implode('.', $r);
}

/** The text of a comment: up to 2000 characters, its lines kept. */
function nb_comment_text(array $src): string
{
    $v = is_string($src['body'] ?? null) ? str_replace(["\r\n", "\r"], "\n", $src['body']) : '';
    $v = trim(preg_replace('/[\x00-\x09\x0B-\x1F\x7F]/u', '', $v) ?? '');
    return mb_substr(preg_replace("/\n{3,}/", "\n\n", $v), 0, 2000);
}

/** A new comment: an email to the owner and, for a reply, to who started the thread (unless they turned it off). */
function nb_comment_mail(array $b, array $by, string $text, int $starter, string $anchor = ''): void
{
    foreach (array_unique([(int)$b['user_id'], $starter]) as $to) {
        if (!$to || $to === (int)$by['id']) continue;
        $row = q('SELECT * FROM ' . t('users') . ' WHERE id = ?', [$to])->fetch();
        if (!$row || $row['status'] !== 'active' || empty($row['email_verified_at'])) continue;
        if (((nb_prefs_of($to))['mailComments'] ?? true) === false) continue;
        // who can no longer open the notebook is not told what is said in it
        if (nb_rank(nb_role($b, $row)) < nb_rank('viewer')) continue;
        require_once __DIR__ . '/mail.php';
        $lang = (string)($row['ui_lang'] ?: 'en');
        $T = mail_t($lang);
        $v = ['by' => $by['name'], 'title' => $b['title']];
        send_notice($row['email'], (string)$row['name'], $lang, fill($T['nb_cm_subject'], $v), $T['nb_cm_title'],
            [fill($T['hello'], ['name' => $row['name']]), fill($T['nb_cm_body'], $v), mb_substr($text, 0, 500)], app_url() . '#/n/' . $b['nid'] . '/comments' . ($anchor !== '' ? '/' . rawurlencode($anchor) : ''), $T['nb_cm_button']);
    }
}
