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
        if (!empty($p['off'])) $q['off'] = 1; // turned off: not drawn and not played, its notes stay
        $parts[] = $q;
    }
    if (!$parts) $parts = [['id' => 'p1', 'name' => '', 'abbr' => '', 'ins' => 'piano', 'staves' => [['clef' => 'G'], ['clef' => 'F']], 'tr' => 0, 'vol' => .8]];
    if (!array_filter($parts, fn($p) => empty($p['off']))) unset($parts[0]['off']); // one is always on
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
    return q('SELECT id, sid, title, settings, thumb, n_measures, bytes, version, visibility, trashed_at, opened_at, created_at, updated_at, (SELECT COUNT(*) FROM ' . t('sc_shares') . ' sh WHERE sh.score_id = s.id) people FROM ' . t('sc_scores') . ' s WHERE user_id = ? ORDER BY updated_at DESC', [$uid])->fetchAll();
}

// ------------------------------------------------------------------ a score shared with a link (?s=<sid>)

// ------------------------------------------------------------------ working together (as in SavDiagrams)

// commenter: reads and comments (as in SavDocuments and SavPresentations), without changing the score
const SC_ROLES = ['viewer', 'commenter', 'editor', 'owner'];

function sc_rank(?string $r): int
{
    $i = $r === null ? false : array_search($r, SC_ROLES, true);
    return $i === false ? -1 : (int)$i;
}

/** The shared moderation of SavOffice with the tables of the scores (also from index.php, og.php and cron). */
function sc_mod(): void
{
    if (!function_exists('mod_is_suspended')) require_once dirname(__DIR__, 2) . '/identity/moderation.php';
    if (mod_setup()[0] === null) mod_setup('savscores', 'sc_');
}

/** A score by its sid (trashed ones too), with its owner's name and status; null when there is none. */
function score_by_sid($sid, bool $lock = false): ?array
{
    $sid = valid_code($sid);
    if ($sid === '') return null;
    $b = q('SELECT s.*, u.name AS owner, u.status AS ustatus FROM ' . t('sc_scores') . ' s JOIN ' . t('users') . ' u ON u.id = s.user_id WHERE s.sid = ?' . ($lock ? ' FOR UPDATE' : ''), [$sid])->fetch();
    if (!$b) return null;
    sc_mod();
    $b['suspended'] = mod_is_suspended('sharedscore', (int)$b['id']);
    return $b;
}

/** Writing for a time: once write_until is past, who could change the score can only look at it. */
function sc_write_role(string $role, ?string $until): string
{
    return $role === 'editor' && $until !== null && $until <= now_utc() ? 'viewer' : $role;
}

/** The end of the writing of a person: '' or nothing = no end; otherwise a time to come (at most 5 years away), in UTC. */
function sc_clean_until($v): ?string
{
    if (!is_string($v) || trim($v) === '') return null;
    $ts = strtotime($v);
    if ($ts === false || $ts <= time() || $ts > time() + 5 * 366 * 86400) fail('bad_until', 422);
    return gmdate('Y-m-d H:i:s', $ts);
}

/**
 * The role of a person (null: not signed in) on a score: owner, editor or viewer; null when it cannot open it. The
 * people it is shared with, and anybody with its link (only to look). A suspended link stops both: the score opens only
 * for its owner, and for the masters to judge a report (as viewers).
 */
function sc_role(array $b, ?array $u): ?string
{
    if ($u && ($u['status'] !== 'active' || empty($u['email_verified_at']))) $u = null;
    if ($u && (int)$b['user_id'] === (int)$u['id']) return 'owner';
    if ($u && is_master($u) && $b['suspended']) return 'viewer';
    if ($b['ustatus'] !== 'active' || $b['trashed_at'] || $b['suspended']) return null;
    $role = null;
    if ($u) {
        $row = q('SELECT role, write_until FROM ' . t('sc_shares') . ' WHERE score_id = ? AND user_id = ?', [$b['id'], $u['id']])->fetch();
        $role = $row ? sc_write_role((string)$row['role'], $row['write_until']) : null;
    }
    if ($b['visibility'] === 'link' && $role === null) $role = 'viewer';
    if ($role === null && $u && is_master($u)) $role = 'viewer';
    return $role;
}

/** The score and the role of the person, or a 404 that does not say whether it exists; $min: the least role needed. */
function require_score(?array $u, $sid, string $min, bool $lock = false): array
{
    $b = score_by_sid($sid, $lock);
    $role = $b ? sc_role($b, $u) : null;
    if (!$b || $role === null || $b['trashed_at']) fail('not_found', 404);
    if (sc_rank($role) < sc_rank($min)) fail('forbidden', 403);
    return [$b, $role];
}

/**
 * A score as anybody who can open it sees it on its page (?s=<sid>): anybody with its link, the people it is shared
 * with, its owner (also when private or suspended), the masters. Null otherwise: the link says nothing about whether
 * the score exists.
 */
function shared_score(string $sid, ?array $u): ?array
{
    $b = score_by_sid($sid);
    if (!$b || $b['trashed_at']) return null;
    $b['role'] = sc_role($b, $u);
    return $b['role'] === null ? null : $b;
}

/** The scores of other people this account can open: shared with it by name. Not the trashed or suspended ones. */
function shared_scores_of(array $u): array
{
    $rows = q('SELECT s.id, s.sid, s.title, s.settings, s.thumb, s.n_measures, s.bytes, s.version, s.visibility, s.user_id, s.trashed_at, sh.opened_at, s.created_at, s.updated_at, sh.role, sh.write_until, o.name owner_name
        FROM ' . t('sc_shares') . ' sh JOIN ' . t('sc_scores') . ' s ON s.id = sh.score_id JOIN ' . t('users') . ' o ON o.id = s.user_id
        WHERE sh.user_id = ? AND s.user_id <> ? AND s.trashed_at IS NULL AND o.status = \'active\' ORDER BY s.updated_at DESC LIMIT 500', [$u['id'], $u['id']])->fetchAll();
    sc_mod();
    $sus = array_flip(mod_suspended_ids('sharedscore', array_column($rows, 'id')));
    return array_values(array_filter($rows, fn($b) => !isset($sus[(int)$b['id']])));
}

/** Shares sent to an address become those of the account that confirms it. */
function sc_claim_shares(array $u): void
{
    if (empty($u['email_verified_at'])) return;
    q('UPDATE ' . t('sc_shares') . ' SET user_id = ? WHERE email = ? AND user_id IS NULL', [$u['id'], $u['email']]);
}

function sc_prefs_of(int $uid): array
{
    $p = q('SELECT prefs FROM ' . t('sc_profiles') . ' WHERE user_id = ?', [$uid])->fetchColumn();
    return json_decode((string)$p, true) ?: [];
}

/**
 * A person gets access to a score now: the sharing of the window, and the start of an access on a schedule. $until:
 * the end of the writing (editors), $ends: the end of the access. $notify: the email (unless they turned it off).
 */
function sc_grant_share(array $b, array $by, string $email, string $role, ?string $until, ?string $ends, bool $notify): void
{
    require_once dirname(__DIR__, 2) . '/identity/share-plans.php';
    $row = q('SELECT id, name, ui_lang FROM ' . t('users') . ' WHERE email = ? AND email_verified_at IS NOT NULL', [$email])->fetch() ?: null;
    $new = !q('SELECT 1 FROM ' . t('sc_shares') . ' WHERE score_id = ? AND email = ?', [$b['id'], $email])->fetchColumn();
    q('INSERT INTO ' . t('sc_shares') . ' (score_id, user_id, email, role, write_until, ends_at, created_at) VALUES (?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE role = VALUES(role), write_until = VALUES(write_until), ends_at = VALUES(ends_at), user_id = COALESCE(user_id, VALUES(user_id))',
        [$b['id'], $row ? $row['id'] : null, $email, $role, $until, $ends, now_utc()]);
    share_plan_drop_email(t('sc_share_plans'), (string)$b['id'], $email);
    if ($new && $notify && !($row && (sc_prefs_of((int)$row['id'])['mailShare'] ?? true) === false)) {
        require_once __DIR__ . '/mail.php';
        $lang = $row ? (string)$row['ui_lang'] : (string)$by['ui_lang'];
        $T = mail_t($lang);
        $vars = ['by' => $by['name'], 'title' => $b['title'], 'role' => $T['sc_roles'][$role]];
        send_notice($email, $row ? (string)$row['name'] : '', $lang, fill($T['sc_share_subject'], $vars), $T['sc_share_title'],
            [$row ? fill($T['hello'], ['name' => $row['name']]) : $T['hello_plain'], fill($T['sc_share_body'], $vars), share_ends_line($ends, $lang), $row ? '' : $T['sc_share_signup']], app_url() . '#/s/' . $b['sid'], $T['sc_share_button']);
    }
}

/** The plan of a person whose start has come: the access, as if shared now (nothing when the score is gone). */
function sc_grant_planned(array $p): void
{
    $b = q('SELECT * FROM ' . t('sc_scores') . ' WHERE id = ?', [(int)$p['item']])->fetch();
    if (!$b || $b['trashed_at']) return;
    sc_mod();
    if (mod_is_suspended('sharedscore', (int)$b['id'])) return;
    $by = q('SELECT * FROM ' . t('users') . ' WHERE id = ?', [$b['user_id']])->fetch();
    if (!$by || $by['status'] !== 'active') return;
    $until = $p['role'] === 'editor' && !empty($p['extra']['until']) ? (string)$p['extra']['until'] : null;
    $role = $until !== null && $until <= now_utc() ? 'viewer' : $p['role'];
    sc_grant_share($b, $by, $p['email'], $role, $role === 'editor' ? $until : null, $p['ends'], $p['notify']);
}

/** What has come of the access on a schedule (../../identity/share-plans.php): at the start of every request and from cron. */
function share_tick(): array
{
    require_once dirname(__DIR__, 2) . '/identity/share-plans.php';
    return share_plans_tick(t('sc_share_plans'), t('sc_shares'), 'sc_grant_planned', null,
        fn(array $r) => ['item' => (string)$r['score_id'], 'email' => $r['email'] ?: share_email_of($r['user_id'] !== null ? (int)$r['user_id'] : null), 'role' => (string)$r['role']]);
}

/** Who has the score open now: this browser is marked present (with the measure it is at), the others are returned. */
function sc_presence(array $b, array $u, string $client, int $mi): array
{
    if (preg_match('/^[A-Za-z0-9]{12}$/', $client)) {
        q('INSERT INTO ' . t('sc_presence') . ' (score_id, client, user_id, mi, seen_at) VALUES (?,?,?,?,?) ON DUPLICATE KEY UPDATE user_id = VALUES(user_id), mi = VALUES(mi), seen_at = VALUES(seen_at)', [$b['id'], $client, $u['id'], max(-1, min(100000, $mi)), now_utc()]);
        if (random_int(1, 40) === 1) q('DELETE FROM ' . t('sc_presence') . ' WHERE seen_at < ?', [gmdate('Y-m-d H:i:s', time() - 600)]);
    }
    $st = q('SELECT p.client, p.mi, p.user_id, u.name FROM ' . t('sc_presence') . ' p JOIN ' . t('users') . ' u ON u.id = p.user_id WHERE p.score_id = ? AND p.seen_at > ? AND p.client <> ?', [$b['id'], gmdate('Y-m-d H:i:s', time() - 25), $client]);
    return array_map(fn($p) => ['client' => $p['client'], 'name' => $p['name'], 'me' => (int)$p['user_id'] === (int)$u['id'], 'mi' => (int)$p['mi'], 'hue' => ((int)$p['user_id'] * 137) % 360], $st->fetchAll());
}

/** The window «Share» of a score: its link, the people (and those on a schedule), the single-use links. */
function sc_out_share(array $b): array
{
    require_once dirname(__DIR__, 2) . '/identity/share-plans.php';
    $st = q('SELECT s.id, s.email, s.role, s.write_until, s.ends_at, s.user_id, u.name FROM ' . t('sc_shares') . ' s LEFT JOIN ' . t('users') . ' u ON u.id = s.user_id WHERE s.score_id = ? ORDER BY s.id', [$b['id']]);
    $people = array_map(fn($p) => ['id' => (int)$p['id'], 'email' => $p['email'], 'name' => $p['name'], 'role' => $p['role'], 'pending' => $p['user_id'] === null,
        'until' => $p['role'] === 'editor' ? iso($p['write_until']) : null, 'ended' => sc_write_role((string)$p['role'], $p['write_until']) !== $p['role'], 'ends' => iso($p['ends_at'])], $st->fetchAll());
    foreach (share_plans_of(t('sc_share_plans'), (string)$b['id']) as $p) {
        $name = q('SELECT name FROM ' . t('users') . ' WHERE email = ? AND email_verified_at IS NOT NULL', [$p['email']])->fetchColumn();
        $people[] = ['id' => $p['id'], 'plan' => true, 'scheduled' => !$p['ended'], 'expired' => $p['ended'] !== null, 'email' => $p['email'], 'name' => $name ?: null, 'role' => $p['role'], 'pending' => false,
            'until' => $p['role'] === 'editor' && !empty($p['extra']['until']) ? iso($p['extra']['until']) : null, 'ended' => false, 'starts' => $p['starts'], 'ends' => $p['ends'], 'notify' => $p['notify']];
    }
    $o = q('SELECT name, email FROM ' . t('users') . ' WHERE id = ?', [$b['user_id']])->fetch();
    $links = array_map(fn($l) => ['id' => (int)$l['id'], 'role' => $l['role'], 'label' => $l['label'] ?? '', 'expires' => iso($l['expires_at']), 'used' => $l['used_at'] ? iso($l['used_at']) : null, 'by' => $l['name']],
        q('SELECT i.id, i.role, i.label, i.expires_at, i.used_at, u.name FROM ' . t('sc_invites') . ' i LEFT JOIN ' . t('users') . ' u ON u.id = i.used_by WHERE i.score_id = ? ORDER BY i.id DESC LIMIT 50', [$b['id']])->fetchAll());
    sc_mod();
    $sus = mod_suspension('sharedscore', (int)$b['id']);
    return ['ok' => true, 'shared' => $b['visibility'] === 'link', 'url' => app_url() . '?s=' . $b['sid'], 'suspended' => $sus !== null, 'note' => (string)($sus['note'] ?? ''),
        'owner' => ['name' => $o['name'] ?? '', 'email' => $o['email'] ?? ''], 'people' => $people, 'links' => $links];
}

function out_shared(array $b, ?array $u): array
{
    $s = clean_settings(json_decode((string)$b['settings'], true));
    return ['id' => $b['sid'], 'title' => $b['title'], 'composer' => (string)($s['composer'] ?? ''), 'by' => (string)$b['owner'],
        'parts' => array_values(array_map(fn($p) => (string)($p['ins'] ?? ''), $s['parts'] ?? [])), 'measures' => (int)$b['n_measures'],
        'updated' => iso($b['updated_at']), 'shared' => $b['visibility'] === 'link', 'suspended' => (bool)$b['suspended'],
        'mine' => $u && (int)$b['user_id'] === (int)$u['id'], 'role' => $b['role'] ?? null, 'settings' => $s, 'list' => json_decode((string)$b['items'], true) ?: []];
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

/** The role a share may have (what the window sends): Write, Comment or Read only. */
function sc_share_role($r): string
{
    return in_array($r, ['editor', 'commenter'], true) ? $r : 'viewer';
}

// ------------------------------------------------------------------ comments (as in SavPresentations)

/** The comments of a score, oldest first, for the panel. */
function sc_comments(array $b): array
{
    $st = q('SELECT c.*, u.name FROM ' . t('sc_comments') . ' c JOIN ' . t('users') . ' u ON u.id = c.user_id WHERE c.score_id = ? ORDER BY c.id LIMIT 2000', [$b['id']]);
    return array_map(fn($c) => ['id' => (int)$c['id'], 'parent' => $c['parent_id'] ? (int)$c['parent_id'] : null, 'user' => (int)$c['user_id'], 'name' => $c['name'],
        'hue' => ((int)$c['user_id'] * 137) % 360, 'a' => $c['anchor'], 'body' => $c['body'], 'resolved' => $c['resolved_at'] !== null, 'edited' => $c['edited_at'] !== null, 'at' => iso($c['created_at'])], $st->fetchAll());
}

/** A mark that changes with every new, changed, resolved or deleted comment: the polling reads the comments again. */
function sc_comments_stamp(array $b): string
{
    $r = q('SELECT COUNT(*), COALESCE(MAX(id), 0), COUNT(resolved_at), COALESCE(SUM(CRC32(body)), 0), COUNT(edited_at) FROM ' . t('sc_comments') . ' WHERE score_id = ?', [$b['id']])->fetch(PDO::FETCH_NUM);
    return implode('.', $r);
}

/** The text of a comment: up to 2000 characters, its lines kept. */
function sc_comment_text(array $src): string
{
    $v = is_string($src['body'] ?? null) ? str_replace(["\r\n", "\r"], "\n", $src['body']) : '';
    $v = trim(preg_replace('/[\x00-\x09\x0B-\x1F\x7F]/u', '', $v) ?? '');
    return mb_substr(preg_replace("/\n{3,}/", "\n\n", $v), 0, 2000);
}

/** A new comment: an email to the owner and, for a reply, to who started the thread (unless they turned it off). */
function sc_comment_mail(array $b, array $by, string $text, int $starter, string $anchor = ''): void
{
    foreach (array_unique([(int)$b['user_id'], $starter]) as $to) {
        if (!$to || $to === (int)$by['id']) continue;
        $row = q('SELECT * FROM ' . t('users') . ' WHERE id = ?', [$to])->fetch();
        if (!$row || $row['status'] !== 'active' || empty($row['email_verified_at'])) continue;
        if (((sc_prefs_of($to))['mailComments'] ?? true) === false) continue;
        // who can no longer open the score is not told what is said in it
        if (sc_rank(sc_role($b, $row)) < sc_rank('viewer')) continue;
        require_once __DIR__ . '/mail.php';
        $lang = (string)($row['ui_lang'] ?: 'en');
        $T = mail_t($lang);
        $v = ['by' => $by['name'], 'title' => $b['title']];
        send_notice($row['email'], (string)$row['name'], $lang, fill($T['sc_cm_subject'], $v), $T['sc_cm_title'],
            [fill($T['hello'], ['name' => $row['name']]), fill($T['sc_cm_body'], $v), mb_substr($text, 0, 500)], app_url() . '#/s/' . $b['sid'] . '/comments' . ($anchor !== '' ? '/' . rawurlencode($anchor) : ''), $T['sc_cm_button']);
    }
}

/** The owner of a score or one of the people it is shared with (not who reaches it only through its link). */
function sc_listed(array $b, array $u): bool
{
    return (int)$b['user_id'] === (int)$u['id'] || (bool)q('SELECT 1 FROM ' . t('sc_shares') . ' WHERE score_id = ? AND user_id = ?', [$b['id'], $u['id']])->fetchColumn();
}
