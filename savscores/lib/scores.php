<?php
/**
 * SavScores — scores and what they may contain. The same rules live in assets/model.js (clean…): keep them in step.
 *
 * A score is {title, settings, items}.
 * settings: {sub, composer, lyricist, copy, parts: [{id, name, abbr, ins, staves: [{clef}], tr, vol, mute}], page: {size, sp,
 *           land}, nl, nshow, view}
 * items:    measures (t: 'm') in order, then lines (t: 'sp') from one note to another. A measure holds, besides what starts
 *           in it (ts, tsym, key, clef, bl, rs, re, volta, tempo, mark, text, nav, brk, pu), s: {staff: [voice, voice]}, each
 *           voice a list of events {id, d, dt, r, n: [{s, a, ti, ac, h}], tp, st, bm, art, dyn, lyr, ch, tx, hid}.
 *
 * Saving sends changes, not the whole score: put (items new or changed), del (ids), order (the ids in the new order, only
 * when it changed). Two tabs of the same account can both save: each item is the last version that arrived.
 */

declare(strict_types=1);

const SC_DURS = [1, 2, 4, 8, 16, 32, 64];
const SC_CLEFS = ['G', 'G8', 'G8a', 'F', 'F8', 'C1', 'C3', 'C4', 'perc'];
const SC_BARS = ['double', 'final', 'dashed', 'none'];
const SC_NAVS = ['segno', 'coda', 'fine', 'dc', 'dcfine', 'ds', 'dsfine', 'dscoda', 'tocoda'];
const SC_ARTS = ['stac', 'stacc', 'ten', 'acc', 'marc', 'port', 'ferm', 'trill', 'mord', 'prall', 'turn', 'up', 'down', 'open', 'stop', 'breath', 'arp'];
const SC_DYNS = ['ppp', 'pp', 'p', 'mp', 'mf', 'f', 'ff', 'fff', 'sf', 'sfz', 'fp', 'rf', 'rfz', 'fz'];
const SC_LINES = ['slur', 'cresc', 'dim', '8va', '8vb', 'ped', 'trill'];
const SC_HEADS = ['x', 'd', 's', 't'];
const SC_INS = ['piano', 'epiano', 'organ', 'harpsichord', 'accordion', 'soprano', 'alto', 'tenor', 'bass', 'voice', 'violin', 'viola', 'cello', 'contrabass', 'harp', 'guitar', 'eguitar', 'bassguitar', 'ukulele', 'mandolin',
    'piccolo', 'flute', 'recorder', 'oboe', 'clarinet', 'bassoon', 'sopsax', 'altosax', 'tenorsax', 'barisax', 'trumpet', 'horn', 'trombone', 'tuba', 'timpani', 'xylophone', 'glockenspiel', 'marimba', 'vibraphone', 'drums', 'synth'];
const SC_NOTE_LANGS = ['en', 'it', 'de', 'fr', 'es'];
const SC_MAX_ITEMS = 6000;
const SC_MAX_PARTS = 40;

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

function sc_int($v, int $min, int $max, int $default): int
{
    if (!is_int($v) && !is_float($v) && !(is_string($v) && is_numeric($v))) return $default;
    $f = (float)$v;
    if (!is_finite($f)) return $default;
    return (int)max($min, min($max, round($f)));
}

function sc_text($v, int $max): string
{
    if (!is_string($v)) return '';
    return mb_substr(preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', str_replace(["\r\n", "\r", "\n"], ' ', $v)) ?? '', 0, $max);
}

function sc_id($v): string
{
    return is_string($v) && preg_match('/^[A-Za-z0-9_-]{1,24}$/', $v) ? $v : '';
}

function sc_staff_key($k): bool
{
    return is_string($k) && preg_match('/^[A-Za-z0-9_-]{1,24}\.\d$/', $k) === 1;
}

// ------------------------------------------------------------------ what a score may contain

function sc_clean_note($n): ?array
{
    if (!is_array($n)) return null;
    $o = ['s' => sc_int($n['s'] ?? 34, 0, 76, 34)];
    $a = sc_int($n['a'] ?? 0, -2, 2, 0);
    if ($a) $o['a'] = $a;
    if (!empty($n['ti'])) $o['ti'] = 1;
    if (!empty($n['ac'])) $o['ac'] = 1;
    if (in_array($n['h'] ?? null, SC_HEADS, true)) $o['h'] = $n['h'];
    return $o;
}

function sc_clean_event($e): ?array
{
    if (!is_array($e)) return null;
    $d = ($e['d'] ?? null) === 0 ? 0 : (in_array($e['d'] ?? null, SC_DURS, true) ? $e['d'] : 4);
    $o = ['id' => sc_id($e['id'] ?? null) ?: bin2hex(random_bytes(4)), 'd' => $d];
    $dt = sc_int($e['dt'] ?? 0, 0, 2, 0);
    if ($dt && $d) $o['dt'] = $dt;
    $notes = [];
    if (is_array($e['n'] ?? null)) foreach (array_slice($e['n'], 0, 12) as $n) { $c = sc_clean_note($n); if ($c) $notes[] = $c; }
    if (!empty($e['r']) || !$notes || !$d) $o['r'] = 1;
    else { usort($notes, fn($a, $b) => $a['s'] <=> $b['s']); $o['n'] = $notes; }
    if (is_array($e['tp'] ?? null) && $d) {
        $n = sc_int($e['tp'][0] ?? 3, 2, 15, 3); $m = sc_int($e['tp'][1] ?? 2, 1, 16, 2);
        if ($n !== $m) $o['tp'] = [$n, $m, sc_id($e['tp'][2] ?? null) ?: 't'];
    }
    if (in_array($e['st'] ?? null, ['u', 'd'], true)) $o['st'] = $e['st'];
    if (in_array($e['bm'] ?? null, ['b', 'j'], true)) $o['bm'] = $e['bm'];
    if (is_array($e['art'] ?? null)) { $a = array_values(array_unique(array_filter($e['art'], fn($x) => in_array($x, SC_ARTS, true)))); if ($a) $o['art'] = $a; }
    if (in_array($e['dyn'] ?? null, SC_DYNS, true)) $o['dyn'] = $e['dyn'];
    if (is_array($e['lyr'] ?? null)) {
        $l = array_map(fn($x) => sc_text($x, 60), array_slice(array_values($e['lyr']), 0, 6));
        while ($l && end($l) === '') array_pop($l);
        if ($l) $o['lyr'] = $l;
    }
    foreach (['ch' => 24, 'tx' => 120] as $k => $max) { $v = trim(sc_text($e[$k] ?? '', $max)); if ($v !== '') $o[$k] = $v; }
    if (!empty($e['hid']) && isset($o['r'])) $o['hid'] = 1;
    return $o;
}

function sc_clean_measure(array $m): array
{
    $o = ['id' => sc_id($m['id'] ?? null) ?: bin2hex(random_bytes(4)), 't' => 'm'];
    if (is_array($m['ts'] ?? null)) {
        $o['ts'] = [sc_int($m['ts'][0] ?? 4, 1, 32, 4), in_array($m['ts'][1] ?? null, [1, 2, 4, 8, 16, 32], true) ? $m['ts'][1] : 4];
        if (in_array($m['tsym'] ?? null, ['c', 'cut'], true)) $o['tsym'] = $m['tsym'];
    }
    if (array_key_exists('key', $m) && (is_int($m['key']) || is_float($m['key']))) $o['key'] = sc_int($m['key'], -7, 7, 0);
    if (is_array($m['clef'] ?? null)) { $c = []; foreach ($m['clef'] as $k => $v) if (sc_staff_key($k) && in_array($v, SC_CLEFS, true)) $c[$k] = $v; if ($c) $o['clef'] = $c; }
    if (in_array($m['bl'] ?? null, SC_BARS, true)) $o['bl'] = $m['bl'];
    if (!empty($m['rs'])) $o['rs'] = 1;
    if (!empty($m['re'])) $o['re'] = sc_int($m['re'], 2, 10, 2);
    foreach (['volta' => 12, 'mark' => 8, 'text' => 120] as $k => $max) { $v = trim(sc_text($m[$k] ?? '', $max)); if ($v !== '') $o[$k] = $v; }
    if (is_array($m['tempo'] ?? null)) {
        $tp = ['bpm' => sc_int($m['tempo']['bpm'] ?? 100, 10, 400, 100), 'bu' => in_array($m['tempo']['bu'] ?? null, [1, 2, 4, 8, 16], true) ? $m['tempo']['bu'] : 4];
        if (!empty($m['tempo']['dot'])) $tp['dot'] = 1;
        $tx = trim(sc_text($m['tempo']['text'] ?? '', 60));
        if ($tx !== '') $tp['text'] = $tx;
        if (!empty($m['tempo']['hide'])) $tp['hide'] = 1;
        $o['tempo'] = $tp;
    }
    if (in_array($m['nav'] ?? null, SC_NAVS, true)) $o['nav'] = $m['nav'];
    if (in_array($m['brk'] ?? null, ['sys', 'page'], true)) $o['brk'] = $m['brk'];
    if (isset($m['pu']) && is_numeric($m['pu']) && $m['pu'] > 0) $o['pu'] = sc_int($m['pu'], 30, 7680, 480);
    $s = [];
    if (is_array($m['s'] ?? null)) foreach ($m['s'] as $k => $vs) {
        if (!sc_staff_key($k) || !is_array($vs)) continue;
        $voices = [];
        foreach (array_slice(array_values($vs), 0, 2) as $v) {
            $list = [];
            if (is_array($v)) foreach (array_slice($v, 0, 256) as $e) { $c = sc_clean_event($e); if ($c) $list[] = $c; }
            $voices[] = $list;
        }
        $s[$k] = $voices;
    }
    $o['s'] = (object)$s;
    return $o;
}

function clean_item($i): ?array
{
    if (!is_array($i)) return null;
    if (($i['t'] ?? '') === 'm') return sc_id($i['id'] ?? null) !== '' ? sc_clean_measure($i) : null;
    if (($i['t'] ?? '') === 'sp') {
        $id = sc_id($i['id'] ?? null);
        if ($id === '' || !in_array($i['k'] ?? null, SC_LINES, true) || sc_id($i['a'] ?? null) === '' || sc_id($i['b'] ?? null) === '') return null;
        return ['id' => $id, 't' => 'sp', 'k' => $i['k'], 'a' => $i['a'], 'b' => $i['b']];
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
        if (count($out) >= SC_MAX_ITEMS) break;
    }
    return $out;
}

function clean_settings($s): array
{
    $s = is_array($s) ? $s : [];
    $parts = [];
    foreach (array_slice(is_array($s['parts'] ?? null) ? $s['parts'] : [], 0, SC_MAX_PARTS) as $i => $p) {
        if (!is_array($p)) continue;
        $staves = [];
        foreach (array_slice(is_array($p['staves'] ?? null) ? $p['staves'] : [], 0, 4) as $st) $staves[] = ['clef' => in_array($st['clef'] ?? null, SC_CLEFS, true) ? $st['clef'] : 'G'];
        if (!$staves) $staves = [['clef' => 'G']];
        $q = ['id' => sc_id($p['id'] ?? null) ?: 'p' . ($i + 1), 'name' => sc_text($p['name'] ?? '', 60), 'abbr' => sc_text($p['abbr'] ?? '', 20),
            'ins' => in_array($p['ins'] ?? null, SC_INS, true) ? $p['ins'] : 'piano', 'staves' => $staves, 'tr' => sc_int($p['tr'] ?? 0, -36, 36, 0),
            'vol' => is_numeric($p['vol'] ?? null) ? round(max(0, min(1, (float)$p['vol'])), 2) : .8];
        if (!empty($p['mute'])) $q['mute'] = 1;
        $parts[] = $q;
    }
    if (!$parts) $parts = [['id' => 'p1', 'name' => '', 'abbr' => '', 'ins' => 'piano', 'staves' => [['clef' => 'G'], ['clef' => 'F']], 'tr' => 0, 'vol' => .8]];
    $pg = is_array($s['page'] ?? null) ? $s['page'] : [];
    $page = ['size' => in_array($pg['size'] ?? null, ['a4', 'letter'], true) ? $pg['size'] : 'a4', 'sp' => is_numeric($pg['sp'] ?? null) ? round(max(1, min(3, (float)$pg['sp'])), 2) : 1.75];
    if (!empty($pg['land'])) $page['land'] = 1;
    $out = ['sub' => sc_text($s['sub'] ?? '', 160), 'composer' => sc_text($s['composer'] ?? '', 120), 'lyricist' => sc_text($s['lyricist'] ?? '', 120), 'copy' => sc_text($s['copy'] ?? '', 200), 'parts' => $parts, 'page' => $page];
    $desc = multiline($s, 'desc', 4000); // the description of the piece (model.js)
    if ($desc !== '') $out['desc'] = $desc;
    if (in_array($s['nl'] ?? null, SC_NOTE_LANGS, true)) $out['nl'] = $s['nl'];
    if (!empty($s['nshow'])) $out['nshow'] = 1;
    if (is_array($s['view'] ?? null)) $out['view'] = ['z' => is_numeric($s['view']['z'] ?? null) ? round(max(.25, min(4, (float)$s['view']['z'])), 2) : 1];
    return $out;
}

function clean_title($v, string $lang): string
{
    $t = s(['t' => $v], 't', 160);
    return $t !== '' ? $t : ($lang === 'it' ? 'Spartito senza titolo' : 'Untitled score');
}

/** The small picture of the home: a data: URL of a PNG, JPEG or WebP, not too big; '' otherwise. */
function clean_thumb($v): ?string
{
    if ($v === null) return null;
    if (!is_string($v) || $v === '') return '';
    return strlen($v) <= MAX_THUMB_BYTES && preg_match('#^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$#', $v) ? $v : '';
}

// ------------------------------------------------------------------ scores

function profile(array $u): array
{
    $p = q('SELECT * FROM ' . t('sc_profiles') . ' WHERE user_id = ?', [$u['id']])->fetch();
    if (!$p) {
        q('INSERT IGNORE INTO ' . t('sc_profiles') . ' (user_id, prefs, created_at) VALUES (?,?,?)', [$u['id'], '{}', now_utc()]);
        $p = q('SELECT * FROM ' . t('sc_profiles') . ' WHERE user_id = ?', [$u['id']])->fetch();
    }
    return $p;
}

function profile_prefs(array $p): array
{
    $x = json_decode((string)($p['prefs'] ?? ''), true);
    return is_array($x) ? $x : [];
}

/** A score of the account (trashed ones too when $trashed); fails with not_found otherwise. */
function own_score(array $u, $sid, bool $trashed = false, bool $lock = false): array
{
    $sid = valid_code($sid);
    if ($sid === '') fail('not_found', 404);
    $b = q('SELECT * FROM ' . t('sc_scores') . ' WHERE sid = ? AND user_id = ?' . ($lock ? ' FOR UPDATE' : ''), [$sid, $u['id']])->fetch();
    if (!$b || (!$trashed && $b['trashed_at'])) fail('not_found', 404);
    return $b;
}

/** A score for the list of the home: no items. */
function out_score_card(array $b): array
{
    $s = json_decode((string)$b['settings'], true) ?: [];
    return ['id' => $b['sid'], 'title' => $b['title'], 'shared' => ($b['visibility'] ?? 'private') === 'link', 'composer' => (string)($s['composer'] ?? ''), 'parts' => array_values(array_map(fn($p) => (string)($p['ins'] ?? ''), $s['parts'] ?? [])), 'thumb' => (string)$b['thumb'], 'measures' => (int)$b['n_measures'], 'bytes' => (int)$b['bytes'],
        'version' => (int)$b['version'], 'trashed' => iso($b['trashed_at']), 'opened' => iso($b['opened_at']), 'created' => iso($b['created_at']), 'updated' => iso($b['updated_at'])];
}

function out_score(array $b): array
{
    return out_score_card($b) + ['settings' => clean_settings(json_decode((string)$b['settings'], true)), 'list' => json_decode((string)$b['items'], true) ?: []];
}

function scores_of(int $uid): array
{
    return q('SELECT id, sid, title, settings, thumb, n_measures, bytes, version, visibility, trashed_at, opened_at, created_at, updated_at FROM ' . t('sc_scores') . ' WHERE user_id = ? ORDER BY updated_at DESC', [$uid])->fetchAll();
}

// ------------------------------------------------------------------ a score shared with a link (?s=<sid>)

/**
 * A score as anybody with its link sees it: its link is on, it is not in the bin, its owner can still use SavOffice and
 * the administrators did not suspend it (after a report: the shared moderation, kind 'sharedscore'). Its owner and the
 * masters see it also when it is private or suspended (the masters to judge a report). Null otherwise: the link says
 * nothing about whether the score exists.
 */
function shared_score(string $sid, ?array $u): ?array
{
    $sid = valid_code($sid);
    if ($sid === '') return null;
    $b = q('SELECT s.*, u.name AS owner, u.status AS ustatus FROM ' . t('sc_scores') . ' s JOIN ' . t('users') . ' u ON u.id = s.user_id WHERE s.sid = ?', [$sid])->fetch();
    if (!$b || $b['trashed_at']) return null;
    $mine = $u && (int)$b['user_id'] === (int)$u['id'];
    // (also from index.php and og.php, which do not load the moderation of SavOffice themselves)
    if (!function_exists('mod_is_suspended')) { require_once dirname(__DIR__, 2) . '/identity/moderation.php'; mod_setup('savscores', 'sc_'); }
    $b['suspended'] = mod_is_suspended('sharedscore', (int)$b['id']);
    if ($mine || ($u && is_master($u))) return $b;
    if ($b['visibility'] !== 'link' || $b['ustatus'] !== 'active' || $b['suspended']) return null;
    return $b;
}

function out_shared(array $b, ?array $u): array
{
    $s = clean_settings(json_decode((string)$b['settings'], true));
    return ['id' => $b['sid'], 'title' => $b['title'], 'composer' => (string)($s['composer'] ?? ''), 'by' => (string)$b['owner'],
        'parts' => array_values(array_map(fn($p) => (string)($p['ins'] ?? ''), $s['parts'] ?? [])), 'measures' => (int)$b['n_measures'],
        'updated' => iso($b['updated_at']), 'shared' => $b['visibility'] === 'link', 'suspended' => (bool)$b['suspended'],
        'mine' => $u && (int)$b['user_id'] === (int)$u['id'], 'settings' => $s, 'list' => json_decode((string)$b['items'], true) ?: []];
}

function starred_scores(int $uid): array
{
    return array_fill_keys(array_map('intval', q('SELECT score_id FROM ' . t('sc_stars') . ' WHERE user_id = ?', [$uid])->fetchAll(PDO::FETCH_COLUMN)), true);
}

function count_measures(array $items): int
{
    return count(array_filter($items, fn($i) => ($i['t'] ?? '') === 'm'));
}

function create_score(array $u, string $title, array $settings, array $items, string $thumb = ''): array
{
    if ((int)q('SELECT COUNT(*) FROM ' . t('sc_scores') . ' WHERE user_id = ?', [$u['id']])->fetchColumn() >= MAX_SCORES) fail('too_many', 422);
    $json = json_out($items);
    if (strlen($json) > MAX_SCORE_BYTES) fail('score_big', 413);
    $sid = new_code('sc_scores', 'sid');
    q('INSERT INTO ' . t('sc_scores') . ' (sid, user_id, title, settings, items, thumb, n_measures, bytes, version, opened_at, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,1,?,?,?)',
        [$sid, $u['id'], $title, json_out(clean_settings($settings)), $json, $thumb, count_measures($items), strlen($json), now_utc(), now_utc(), now_utc()]);
    return own_score($u, $sid);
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
        $items = array_merge($out, array_values($by));
    }
    // the measures first, in their order, then the lines
    $m = array_values(array_filter($items, fn($i) => ($i['t'] ?? '') === 'm'));
    $l = array_values(array_filter($items, fn($i) => ($i['t'] ?? '') !== 'm'));
    return array_merge($m, $l);
}
