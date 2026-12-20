<?php
/**
 * SavTrackers — trackers and their items: who may open what, the clean-up of what the browser sends (the schema of a
 * tracker and the value of every field of an item, by its type), what the browser receives, and the photos (re-encoded
 * with GD as JPEG, turned the right way and without their metadata, at most PHOTO_SIDE px on the longer side, kept as
 * files in the storage folder, never reachable from the browser, and served by api/?r=trk.photo only to the owner or to
 * whoever has the read-only link of the tracker or of the item).
 *
 * A tracker belongs to one account. Its fields: [{k: key, type, label, role, card, opts, fields (a section only)}]
 *   base     text · longtext · number {unit, dec, auto} · rating {max, icon} · date · period · duration {auto} · tags ·
 *            link · photos · checklist · choice {options: [{v, l, c}], multi}
 *   special  place · gpx · ingredients · steps · episodes · log
 *   section  a group of fields that repeats: its value is a list of rows (the days of a trip)
 * The value of an item: {key: value}; a section: [{r: row id, key: value…}].
 */

declare(strict_types=1);

const PHOTO_SIDE = 2000;
const FIELD_TYPES = ['text', 'longtext', 'number', 'rating', 'date', 'period', 'duration', 'tags', 'link', 'photos', 'checklist', 'choice', 'place', 'gpx', 'ingredients', 'steps', 'episodes', 'log', 'section'];
const RATING_ICONS = ['star', 'flame', 'heart', 'circle'];
const VIEWS = ['grid', 'list', 'timeline', 'map', 'stats', 'progress'];

/** A prepared statement, run. */
function q(string $sql, array $args = []): PDOStatement
{
    $st = db()->prepare($sql);
    $st->execute($args);
    return $st;
}

/** A random id of letters and digits (the address of a tracker or of an item, a read-only link). */
function rid(int $n = 12): string
{
    $a = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    $s = '';
    for ($i = 0; $i < $n; $i++) $s .= $a[random_int(0, strlen($a) - 1)];
    return $s;
}

function id_of($v, int $max = 24): string
{
    return is_string($v) && preg_match('/^[A-Za-z0-9]{6,' . $max . '}$/', $v) ? $v : '';
}

function valid_pid($v): string
{
    return is_string($v) && preg_match('/^[a-f0-9]{32}$/', $v) ? $v : '';
}

/** A day as YYYY-MM-DD, or ''. */
function day_of($v): string
{
    if (!is_string($v) || !preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $v, $m)) return '';
    return checkdate((int)$m[2], (int)$m[3], (int)$m[1]) && (int)$m[1] >= 1000 && (int)$m[1] <= 2999 ? $v : '';
}

/** A number or null (a field left empty). */
function num_or_null($v, float $min, float $max, int $decimals = 2): ?float
{
    if ($v === null || $v === '' || is_bool($v) || !is_numeric($v)) return null;
    $f = (float)$v;
    if (!is_finite($f)) return null;
    return round(max($min, min($max, $f)), $decimals);
}

/** A string of the request, without control characters, cut at $max characters (line breaks kept when $lines). */
function str_of($v, int $max, bool $lines = false): string
{
    if (!is_string($v) && !is_int($v) && !is_float($v)) return '';
    $v = (string)$v;
    if ($lines) $v = str_replace(["\r\n", "\r"], "\n", $v);
    $v = preg_replace($lines ? '/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u' : '/[\x00-\x1F\x7F]/u', $lines ? '' : ' ', $v) ?? '';
    return mb_substr(trim($v), 0, $max);
}

/** A colour #rrggbb, or the one of the app. */
function color_of($v, string $fallback = '#a8284f'): string
{
    return is_string($v) && preg_match('/^#[0-9a-fA-F]{6}$/', $v) ? strtolower($v) : $fallback;
}

/** The name of an icon (of Lucide), or ''. */
function icon_of($v): string
{
    return is_string($v) && preg_match('/^[a-z0-9-]{1,40}$/', $v) ? $v : '';
}

function key_of($v): string
{
    return is_string($v) && preg_match('/^[a-z][a-z0-9_]{0,23}$/', $v) ? $v : '';
}

function jdec(?string $s): array
{
    $x = $s ? json_decode($s, true) : null;
    return is_array($x) ? $x : [];
}

/** Only an address of the web (http or https). */
function url_of($v): string
{
    $x = is_string($v) ? trim($v) : '';
    return $x !== '' && mb_strlen($x) <= 2000 && preg_match('#^https?://[^\s<>"]+$#i', $x) ? $x : '';
}

// ---------------------------------------------------------------- the settings of an account

function profile(array $u): array
{
    $p = q('SELECT * FROM ' . t('tracker_profiles') . ' WHERE user_id = ?', [$u['id']])->fetch();
    if (!$p) {
        q('INSERT IGNORE INTO ' . t('tracker_profiles') . ' (user_id, prefs, created_at) VALUES (?,?,?)', [$u['id'], '{}', now_utc()]);
        $p = q('SELECT * FROM ' . t('tracker_profiles') . ' WHERE user_id = ?', [$u['id']])->fetch();
    }
    return $p;
}

function profile_prefs(array $p): array
{
    $x = json_decode((string)($p['prefs'] ?? ''), true);
    return is_array($x) ? $x : [];
}

// ---------------------------------------------------------------- who may open what

/** A tracker of the account, or a 404; one in the trash only with $trash (to restore it or delete it for good). */
function need_tracker(array $u, $tkid, bool $trash = false): array
{
    $tkid = id_of($tkid, 16);
    $t = $tkid ? q('SELECT * FROM ' . t('tracker_trackers') . ' WHERE tkid = ? AND owner_id = ?' . ($trash ? '' : ' AND deleted_at IS NULL'), [$tkid, $u['id']])->fetch() : null;
    if (!$t) fail('not_found', 404);
    return $t;
}

/** A tracker by its read-only link, or a 404 (also when it is in the trash). */
function shared_tracker($code): array
{
    $code = id_of($code, 24);
    $t = $code ? q('SELECT * FROM ' . t('tracker_trackers') . ' WHERE share_code = ? AND deleted_at IS NULL', [$code])->fetch() : null;
    if (!$t) fail('not_found', 404);
    trk_not_suspended('tracker', (int)$t['id']);
    return $t;
}

/** An item of a tracker, or a 404; one in the trash only with $trash. */
function need_item(array $tracker, $iid, bool $trash = false): array
{
    $iid = id_of($iid, 16);
    $i = $iid ? q('SELECT * FROM ' . t('tracker_items') . ' WHERE iid = ? AND tracker_id = ?' . ($trash ? '' : ' AND deleted_at IS NULL'), [$iid, $tracker['id']])->fetch() : null;
    if (!$i) fail('not_found', 404);
    return $i;
}

/** An item by its own read-only link (with its tracker), or a 404 (also when it or its tracker is in the trash). */
function shared_item($code): array
{
    $code = id_of($code, 24);
    $i = $code ? q('SELECT * FROM ' . t('tracker_items') . ' WHERE share_code = ? AND deleted_at IS NULL', [$code])->fetch() : null;
    if (!$i) fail('not_found', 404);
    $t = q('SELECT * FROM ' . t('tracker_trackers') . ' WHERE id = ? AND deleted_at IS NULL', [$i['tracker_id']])->fetch();
    if (!$t) fail('not_found', 404);
    trk_not_suspended('tracker', (int)$t['id']);
    trk_not_suspended('item', (int)$i['id']);
    return [$t, $i];
}

/**
 * Suspended by the administrators after a report (../../identity/moderation.php): its read-only link opens only for a
 * master, who looks at what was reported. The owner keeps it in the app and reads why.
 */
function trk_not_suspended(string $kind, int $id): void
{
    if (!function_exists('mod_is_suspended') || !mod_is_suspended($kind, $id)) return;
    $u = current_user();
    if ($u && $u['status'] === 'active' && is_master($u)) return;
    fail('suspended', 403);
}

// ---------------------------------------------------------------- the schema of a tracker

/** The options of a field, by its type: only what that type knows. */
function clean_opts(string $type, $o): array
{
    $o = is_array($o) ? $o : [];
    switch ($type) {
        case 'number':
            $auto = in_array($o['auto'] ?? '', ['km', 'up', 'down'], true) ? $o['auto'] : '';
            return ['unit' => str_of($o['unit'] ?? '', 16), 'dec' => max(0, min(3, (int)($o['dec'] ?? 0))), 'auto' => $auto, 'sum' => !empty($o['sum'])];
        case 'rating':
            return ['max' => (int)($o['max'] ?? 5) === 10 ? 10 : 5, 'icon' => in_array($o['icon'] ?? '', RATING_ICONS, true) ? $o['icon'] : 'star'];
        case 'duration':
            return ['auto' => ($o['auto'] ?? '') === 'min' ? 'min' : '', 'sum' => !empty($o['sum'])];
        case 'choice':
            $list = [];
            $seen = [];
            foreach (is_array($o['options'] ?? null) ? $o['options'] : [] as $x) {
                if (!is_array($x)) continue;
                $v = key_of($x['v'] ?? '');
                $l = str_of($x['l'] ?? '', 80);
                if ($v === '' || $l === '' || isset($seen[$v])) continue;
                $seen[$v] = 1;
                $list[] = ['v' => $v, 'l' => $l, 'c' => color_of($x['c'] ?? '', ''), 'i' => icon_of($x['i'] ?? '')];
                if (count($list) >= 60) break;
            }
            return ['options' => $list, 'multi' => !empty($o['multi'])];
        case 'log':
            return ['action' => str_of($o['action'] ?? '', 40), 'rated' => !empty($o['rated'])];
        case 'checklist':
            return ['private' => !empty($o['private'])];
        default:
            return [];
    }
}

/** The fields of a tracker as the browser sends them, cleaned: unknown types and repeated keys go. */
function clean_fields($v, bool $inSection = false): array
{
    $out = [];
    $keys = [];
    foreach (is_array($v) ? $v : [] as $f) {
        if (!is_array($f)) continue;
        $k = key_of($f['k'] ?? '');
        $type = (string)($f['type'] ?? '');
        if ($k === '' || isset($keys[$k]) || !in_array($type, FIELD_TYPES, true)) continue;
        if ($type === 'section' && $inSection) continue; // one level of sections
        $keys[$k] = 1;
        $x = ['k' => $k, 'type' => $type, 'label' => str_of($f['label'] ?? '', 80), 'role' => preg_match('/^[a-z]{0,20}$/', (string)($f['role'] ?? '')) ? (string)($f['role'] ?? '') : '', 'card' => !empty($f['card']), 'opts' => clean_opts($type, $f['opts'] ?? [])];
        if ($x['label'] === '') $x['label'] = $k;
        if ($type === 'section') {
            $x['fields'] = clean_fields($f['fields'] ?? [], true);
            $x['opts'] = ['row' => str_of(($f['opts']['row'] ?? ''), 40)];
        }
        $out[] = $x;
        if (count($out) >= MAX_FIELDS) break;
    }
    return $out;
}

/** The settings of a tracker: the view it opens on, the order, the shopping list (of a recipe book). */
function clean_settings($v): array
{
    $v = is_array($v) ? $v : [];
    $shop = [];
    foreach (is_array($v['shop'] ?? null) ? $v['shop'] : [] as $x) {
        if (!is_array($x) || ($tt = str_of($x['t'] ?? '', 200)) === '') continue;
        $shop[] = ['t' => $tt, 'd' => !empty($x['d']), 'g' => str_of($x['g'] ?? '', 120)];
        if (count($shop) >= MAX_LIST) break;
    }
    return [
        'view' => in_array($v['view'] ?? '', VIEWS, true) ? $v['view'] : 'grid',
        'sort' => in_array($v['sort'] ?? '', ['date', 'date_asc', 'title', 'rating', 'updated', 'created'], true) ? $v['sort'] : 'updated',
        'date' => key_of($v['date'] ?? ''),
        'shop' => $shop,
    ];
}

// ---------------------------------------------------------------- the values of an item

function list_of_texts($v, int $n, int $max): array
{
    $out = [];
    foreach (is_array($v) ? $v : [] as $x) {
        $x = str_of($x, $max);
        if ($x === '' || in_array($x, $out, true)) continue;
        $out[] = $x;
        if (count($out) >= $n) break;
    }
    return $out;
}

function pids_of($v, int $n = 200): array
{
    return array_slice(array_values(array_unique(array_filter(array_map('valid_pid', is_array($v) ? $v : [])))), 0, $n);
}

function lat_lon($x): array
{
    $lat = is_numeric($x['lat'] ?? null) ? (float)$x['lat'] : null;
    $lon = is_numeric($x['lon'] ?? null) ? (float)$x['lon'] : null;
    if ($lat === null || $lon === null || abs($lat) > 85.06 || abs($lon) > 180) return [null, null];
    return [round($lat, 6), round($lon, 6)];
}

/** The value of one field of an item, cleaned by its type (null: nothing written). */
function clean_value(array $f, $v)
{
    $o = $f['opts'] ?? [];
    switch ($f['type']) {
        case 'text':
            return ($s = str_of($v, 500)) === '' ? null : $s;
        case 'longtext':
            return ($s = str_of($v, 100000, true)) === '' ? null : $s;
        case 'number':
            return num_or_null($v, -1e12, 1e12, max(0, min(3, (int)($o['dec'] ?? 0))) + 1);
        case 'rating':
            $n = is_numeric($v) ? (int)round((float)$v) : 0;
            return max(0, min((int)($o['max'] ?? 5), $n)) ?: null;
        case 'date':
            return day_of($v) ?: null;
        case 'period':
            $s = day_of(is_array($v) ? ($v['s'] ?? '') : '');
            $e = day_of(is_array($v) ? ($v['e'] ?? '') : '');
            if ($s && $e && $e < $s) [$s, $e] = [$e, $s];
            return $s || $e ? ['s' => $s, 'e' => $e] : null;
        case 'duration':
            return ($n = num_or_null($v, 0, 1e7, 0)) === null ? null : (int)$n;
        case 'tags':
            return list_of_texts($v, 40, 60) ?: null;
        case 'link':
            $out = [];
            foreach (is_array($v) ? $v : [] as $x) {
                if (!is_array($x) || !($u = url_of($x['u'] ?? ''))) continue;
                $out[] = ['u' => $u, 'l' => str_of($x['l'] ?? '', 120)];
                if (count($out) >= 20) break;
            }
            return $out ?: null;
        case 'photos':
            return pids_of($v) ?: null;
        case 'checklist':
            $out = [];
            foreach (is_array($v) ? $v : [] as $x) {
                if (!is_array($x) || ($tt = str_of($x['t'] ?? '', 300)) === '') continue;
                $out[] = ['t' => $tt, 'd' => !empty($x['d'])];
                if (count($out) >= MAX_LIST) break;
            }
            return $out ?: null;
        case 'choice':
            $allowed = array_column($o['options'] ?? [], 'v');
            $out = array_values(array_unique(array_filter(is_array($v) ? $v : [$v], fn($x) => is_string($x) && in_array($x, $allowed, true))));
            if (empty($o['multi'])) $out = array_slice($out, 0, 1);
            return $out ?: null;
        case 'place':
            $out = [];
            foreach (is_array($v) ? $v : [] as $x) {
                if (!is_array($x)) continue;
                [$lat, $lon] = lat_lon($x);
                $n = str_of($x['n'] ?? '', 160);
                if ($n === '' && $lat === null) continue;
                $out[] = ['n' => $n, 'lat' => $lat, 'lon' => $lon, 'c' => str_of($x['c'] ?? '', 80), 'note' => str_of($x['note'] ?? '', 300)];
                if (count($out) >= MAX_PLACES) break;
            }
            return $out ?: null;
        case 'gpx':
            if (!is_array($v)) return null;
            $pts = [];
            foreach (is_array($v['pts'] ?? null) ? $v['pts'] : [] as $p) {
                if (!is_array($p) || !is_numeric($p[0] ?? null) || !is_numeric($p[1] ?? null)) continue;
                $lat = (float)$p[0];
                $lon = (float)$p[1];
                if (abs($lat) > 85.06 || abs($lon) > 180) continue;
                $pts[] = [round($lat, 5), round($lon, 5), is_numeric($p[2] ?? null) ? (int)round(max(-500, min(9000, (float)$p[2]))) : null];
                if (count($pts) >= MAX_TRACK) break;
            }
            if (count($pts) < 2) return null;
            return ['n' => str_of($v['n'] ?? '', 160), 'pts' => $pts, 'km' => num_or_null($v['km'] ?? null, 0, 100000, 2), 'up' => num_or_null($v['up'] ?? null, 0, 100000, 0),
                'down' => num_or_null($v['down'] ?? null, 0, 100000, 0), 'min' => num_or_null($v['min'] ?? null, 0, 1e6, 0), 'start' => str_of($v['start'] ?? '', 30)];
        case 'ingredients':
            if (!is_array($v)) return null;
            $groups = [];
            $count = 0;
            foreach (is_array($v['g'] ?? null) ? $v['g'] : [] as $g) {
                if (!is_array($g)) continue;
                $items = [];
                foreach (is_array($g['i'] ?? null) ? $g['i'] : [] as $x) {
                    if (!is_array($x) || ($name = str_of($x['t'] ?? '', 200)) === '') continue;
                    $items[] = ['q' => num_or_null($x['q'] ?? null, 0, 1e7, 3), 'u' => str_of($x['u'] ?? '', 24), 't' => $name, 'note' => str_of($x['note'] ?? '', 200)];
                    if (++$count >= MAX_LIST) break;
                }
                $gn = str_of($g['n'] ?? '', 120);
                if ($items || $gn !== '') $groups[] = ['n' => $gn, 'i' => $items];
                if ($count >= MAX_LIST || count($groups) >= 30) break;
            }
            $sv = num_or_null($v['sv'] ?? null, 0.25, 999, 2);
            if (!$groups) return null;
            return ['sv' => $sv ?? 4, 'su' => str_of($v['su'] ?? '', 40), 'g' => $groups];
        case 'steps':
            $out = [];
            foreach (is_array($v) ? $v : [] as $x) {
                if (!is_array($x)) continue;
                $tt = str_of($x['t'] ?? '', 6000, true);
                $p = pids_of($x['p'] ?? [], 12);
                if ($tt === '' && !$p) continue;
                $out[] = ['t' => $tt, 'p' => $p, 'm' => ($m = num_or_null($x['m'] ?? null, 0, 10000, 0)) === null || $m <= 0 ? null : (int)$m];
                if (count($out) >= 120) break;
            }
            return $out ?: null;
        case 'episodes':
            $s = [];
            foreach (is_array($v['s'] ?? null) ? $v['s'] : [] as $x) {
                if (!is_array($x)) continue;
                $n = max(0, min(999, (int)($x['n'] ?? 0)));
                $s[] = ['n' => $n, 'w' => max(0, min($n, (int)($x['w'] ?? 0)))];
                if (count($s) >= 100) break;
            }
            return $s ? ['s' => $s] : null;
        case 'log':
            $out = [];
            foreach (is_array($v) ? $v : [] as $x) {
                if (!is_array($x) || !($d = day_of($x['d'] ?? ''))) continue;
                $out[] = ['d' => $d, 'r' => max(0, min(5, (int)($x['r'] ?? 0))), 't' => str_of($x['t'] ?? '', 1000, true)];
                if (count($out) >= MAX_LIST) break;
            }
            usort($out, fn($a, $b) => strcmp($b['d'], $a['d']));
            return $out ?: null;
        case 'section':
            $rows = [];
            $ids = [];
            foreach (is_array($v) ? $v : [] as $row) {
                if (!is_array($row)) continue;
                $r = id_of($row['r'] ?? '', 12);
                if ($r === '' || isset($ids[$r])) $r = rid(8);
                $ids[$r] = 1;
                $rows[] = ['r' => $r] + clean_data($f['fields'] ?? [], $row);
                if (count($rows) >= MAX_ROWS) break;
            }
            return $rows ?: null;
    }
    return null;
}

/** The values of an item by the fields of its tracker: what no field knows goes. */
function clean_data(array $fields, $data): array
{
    $data = is_array($data) ? $data : [];
    $out = [];
    foreach ($fields as $f) {
        if (!array_key_exists($f['k'], $data)) continue;
        $x = clean_value($f, $data[$f['k']]);
        if ($x !== null) $out[$f['k']] = $x;
    }
    return $out;
}

/** Every photo an item shows (photos fields and the photos of steps, in sections too). */
function data_pids(array $fields, array $data): array
{
    $out = [];
    foreach ($fields as $f) {
        $v = $data[$f['k']] ?? null;
        if ($v === null) continue;
        if ($f['type'] === 'photos') foreach ($v as $p) $out[] = $p;
        elseif ($f['type'] === 'steps') foreach ($v as $s) foreach ($s['p'] ?? [] as $p) $out[] = $p;
        elseif ($f['type'] === 'section') foreach ($v as $row) foreach (data_pids($f['fields'] ?? [], $row) as $p) $out[] = $p;
    }
    return array_values(array_unique($out));
}

/** The first photo of an item, for its card: the first photos field, else the first photo anywhere. */
function cover_of(array $fields, array $data): ?string
{
    foreach ($fields as $f) if ($f['type'] === 'photos' && !empty($data[$f['k']][0])) return $data[$f['k']][0];
    return data_pids($fields, $data)[0] ?? null;
}

/** The value of an item for the lists: the tracks thinned to a line of a few points, the rest as it is. */
function light_data(array $fields, array $data): array
{
    foreach ($fields as $f) {
        $k = $f['k'];
        if (!isset($data[$k])) continue;
        if ($f['type'] === 'gpx') $data[$k]['pts'] = thin($data[$k]['pts'] ?? [], 40);
        elseif ($f['type'] === 'section') foreach ($data[$k] as $i => $row) $data[$k][$i] = light_data($f['fields'] ?? [], $row);
    }
    return $data;
}

/** A line of at most $n points from a track. */
function thin(array $track, int $n = 60): array
{
    $c = count($track);
    if ($c <= $n) return $track;
    $out = [];
    for ($i = 0; $i < $n; $i++) $out[] = $track[(int)round($i * ($c - 1) / ($n - 1))];
    return $out;
}

/** The checklists marked private (a packing list) are not shown by a read-only link. */
function public_data(array $fields, array $data): array
{
    foreach ($fields as $f) {
        if ($f['type'] === 'checklist' && !empty($f['opts']['private'])) unset($data[$f['k']]);
        elseif ($f['type'] === 'section' && isset($data[$f['k']])) foreach ($data[$f['k']] as $i => $row) $data[$f['k']][$i] = public_data($f['fields'] ?? [], $row);
    }
    return $data;
}

// ---------------------------------------------------------------- what the browser receives

function out_tracker(array $t, bool $own = true): array
{
    $o = ['id' => $t['tkid'], 'name' => $t['name'], 'icon' => $t['icon'], 'color' => $t['color'], 'template' => $t['template'], 'fields' => jdec($t['fields']), 'settings' => clean_settings(jdec($t['settings'])),
        'created' => iso($t['created_at']), 'updated' => iso($t['updated_at'])];
    if ($own) $o += ['share' => $t['share_code'], 'starred' => (bool)$t['starred'], 'deleted' => iso($t['deleted_at'] ?? null)];
    else unset($o['settings']['shop']);
    return $o;
}

function out_item(array $i, array $fields, bool $light, bool $own = true): array
{
    $data = jdec($i['data']);
    if (!$own) $data = public_data($fields, $data);
    // (object): an item with no values yet goes out as {} and not as [] (json_encode of an empty array), so the browser
    // never reads an Array (whose .with, .at, .map… would look like values) in place of its fields
    $o = ['id' => $i['iid'], 'title' => $i['title'], 'data' => (object)($light ? light_data($fields, $data) : $data), 'cover' => cover_of($fields, $data), 'starred' => (bool)$i['starred'],
        'created' => iso($i['created_at']), 'updated' => iso($i['updated_at'])];
    if ($own) $o += ['share' => $i['share_code'], 'deleted' => iso($i['deleted_at'] ?? null)];
    return $o;
}

/** A tracker with all its items, as its page needs them (the tracks thinned, unless $full: a backup). */
function tracker_page(array $t, bool $own, bool $full = false): array
{
    $fields = jdec($t['fields']);
    // the items in the trash stay out of the page (and so of its counts, map, timeline, statistics and exports): the
    // owner gets them apart, light, for the Trash of the tracker
    $items = q('SELECT * FROM ' . t('tracker_items') . ' WHERE tracker_id = ? AND deleted_at IS NULL ORDER BY updated_at DESC LIMIT ' . MAX_ITEMS, [$t['id']])->fetchAll();
    // through the read-only link, the items the administrators suspended stay out (their own link does not open either)
    if (!$own && function_exists('mod_suspended_ids') && ($sus = array_flip(mod_suspended_ids('item', array_column($items, 'id'))))) $items = array_values(array_filter($items, fn($i) => !isset($sus[(int)$i['id']])));
    $out = ['tracker' => out_tracker($t, $own), 'items' => array_map(fn($i) => out_item($i, $fields, !$full, $own), $items)];
    // the owner reads why a tracker was suspended (DSA art. 17)
    if ($own && function_exists('mod_suspension')) $out['tracker']['suspended'] = mod_suspension('tracker', (int)$t['id']);
    if ($own && !$full) $out['trash'] = array_map(fn($i) => out_item($i, $fields, true, true), q('SELECT * FROM ' . t('tracker_items') . ' WHERE tracker_id = ? AND deleted_at IS NOT NULL ORDER BY deleted_at DESC LIMIT ' . MAX_ITEMS, [$t['id']])->fetchAll());
    return $out;
}

/** The trackers of an account, for the home: each with how many items and the covers of the newest. */
function home_of(array $u): array
{
    $list = q('SELECT * FROM ' . t('tracker_trackers') . ' WHERE owner_id = ? ORDER BY starred DESC, position, updated_at DESC LIMIT ' . MAX_TRACKERS, [$u['id']])->fetchAll();
    if (!$list) return [];
    $ids = array_map(fn($t) => (int)$t['id'], $list);
    $in = implode(',', array_fill(0, count($ids), '?'));
    $n = [];
    foreach (q("SELECT tracker_id, COUNT(*) AS n, MAX(updated_at) AS last FROM " . t('tracker_items') . " WHERE tracker_id IN ($in) AND deleted_at IS NULL GROUP BY tracker_id", $ids)->fetchAll() as $r) $n[(int)$r['tracker_id']] = $r;
    $covers = [];
    foreach (q("SELECT p.tracker_id, p.pid FROM " . t('tracker_photos') . ' p JOIN ' . t('tracker_items') . " i ON i.id = p.item_id AND i.deleted_at IS NULL WHERE p.tracker_id IN ($in) ORDER BY p.created_at DESC", $ids)->fetchAll() as $r) {
        $k = (int)$r['tracker_id'];
        if (count($covers[$k] ?? []) < 3) $covers[$k][] = $r['pid'];
    }
    return array_map(function ($t) use ($n, $covers) {
        $o = out_tracker($t);
        unset($o['settings']['shop']);
        $o['count'] = (int)($n[(int)$t['id']]['n'] ?? 0);
        $o['last'] = iso($n[(int)$t['id']]['last'] ?? null) ?: $o['updated'];
        $o['covers'] = $covers[(int)$t['id']] ?? [];
        return $o;
    }, $list);
}

/** Everything SavTrackers keeps of an account (the export of its data), without the photos themselves. */
function export_of(array $u): array
{
    $out = [];
    foreach (q('SELECT * FROM ' . t('tracker_trackers') . ' WHERE owner_id = ? AND deleted_at IS NULL ORDER BY position, created_at', [$u['id']])->fetchAll() as $t) {
        $fields = jdec($t['fields']);
        $items = q('SELECT * FROM ' . t('tracker_items') . ' WHERE tracker_id = ? AND deleted_at IS NULL ORDER BY created_at', [$t['id']])->fetchAll();
        $out[] = out_tracker($t) + ['items' => array_map(fn($i) => out_item($i, $fields, false), $items)];
    }
    return ['trackers' => $out];
}

// ---------------------------------------------------------------- photos

function photo_path(string $pid): string
{
    return suite_storage_file((string)config_value('storage'), '', substr($pid, 0, 2) . '/' . $pid . '.jpg');
}

/** The storage folder, made the first time with a .htaccess that refuses every request. */
function photo_dir(string $pid): string
{
    $base = (string)config_value('storage');
    if (!is_dir($base)) {
        if (!@mkdir($base, 0750, true) && !is_dir($base)) throw new RuntimeException('storage folder cannot be created');
        @file_put_contents($base . '/.htaccess', "<IfModule mod_authz_core.c>\n  Require all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\n  Order allow,deny\n  Deny from all\n</IfModule>\n");
    }
    $d = $base . '/' . substr($pid, 0, 2);
    if (!is_dir($d) && !@mkdir($d, 0750, true) && !is_dir($d)) throw new RuntimeException('storage folder cannot be created');
    return $d;
}

/** Checks and re-encodes the bytes of a photo, keeps it for the item. */
function store_photo(array $tracker, array $item, string $bytes, callable $roomFor): array
{
    if (!function_exists('imagecreatefromstring')) fail('photo_off', 501);
    $size = @getimagesizefromstring($bytes);
    if (!$size || !in_array($size[2], [IMAGETYPE_JPEG, IMAGETYPE_PNG, IMAGETYPE_WEBP, IMAGETYPE_GIF], true)) fail('photo_type', 422);
    if ($size[0] < 1 || $size[1] < 1 || $size[0] * $size[1] > 60000000) fail('photo_big', 413);
    if ((int)q('SELECT COUNT(*) FROM ' . t('tracker_photos') . ' WHERE item_id = ?', [$item['id']])->fetchColumn() >= MAX_PHOTOS_ITEM) fail('too_many_photos', 422);
    @ini_set('memory_limit', '384M');
    $im = @imagecreatefromstring($bytes);
    if (!$im) fail('photo_type', 422);
    // a photo taken sideways: as its EXIF says (then the EXIF is gone)
    if ($size[2] === IMAGETYPE_JPEG && function_exists('exif_read_data')) {
        $ex = @exif_read_data('data://image/jpeg;base64,' . base64_encode(substr($bytes, 0, 131072)));
        $rot = [3 => 180, 6 => -90, 8 => 90][(int)($ex['Orientation'] ?? 1)] ?? 0;
        if ($rot) $im = imagerotate($im, $rot, 0);
    }
    $w = imagesx($im);
    $h = imagesy($im);
    $k = min(1, PHOTO_SIDE / max($w, $h));
    $nw = max(1, (int)round($w * $k));
    $nh = max(1, (int)round($h * $k));
    // on white: a PNG with transparency becomes a JPEG
    $out = imagecreatetruecolor($nw, $nh);
    imagefill($out, 0, 0, imagecolorallocate($out, 255, 255, 255));
    imagecopyresampled($out, $im, 0, 0, 0, 0, $nw, $nh, $w, $h);
    ob_start();
    imagejpeg($out, null, 84);
    $jpg = (string)ob_get_clean();
    unset($im, $out);
    if (!$roomFor(strlen($jpg))) fail('quota', 413); // the space of SavOffice of the owner
    $pid = bin2hex(random_bytes(16));
    photo_dir($pid);
    if (@file_put_contents(photo_path($pid), $jpg) !== strlen($jpg)) throw new RuntimeException('storage folder not writable');
    q('INSERT INTO ' . t('tracker_photos') . ' (pid, tracker_id, item_id, width, height, bytes, created_at) VALUES (?,?,?,?,?,?,?)', [$pid, $tracker['id'], $item['id'], $nw, $nh, strlen($jpg), now_utc()]);
    return ['id' => $pid, 'w' => $nw, 'h' => $nh];
}

/** Rows and files. */
function delete_photos(array $pids): void
{
    $pids = array_values(array_filter(array_map('valid_pid', $pids)));
    if (!$pids) return;
    q('DELETE FROM ' . t('tracker_photos') . ' WHERE pid IN (' . implode(',', array_fill(0, count($pids), '?')) . ')', $pids);
    foreach ($pids as $p) {
        @unlink(photo_path($p));
        @unlink(substr(photo_path($p), 0, -4) . '.t.jpg');
    }
}

/** The photos of an item its data no longer shows, kept a day in case they are still being written. */
function forget_photos(array $item, array $fields, array $data): void
{
    $keep = data_pids($fields, $data);
    $old = q('SELECT pid FROM ' . t('tracker_photos') . ' WHERE item_id = ? AND created_at < ?', [$item['id'], gmdate('Y-m-d H:i:s', time() - 86400)])->fetchAll(PDO::FETCH_COLUMN);
    delete_photos(array_values(array_diff($old, $keep)));
}

/** The files of whole trackers or items (before their rows go: the rows go with them by themselves). */
function delete_files_where(string $col, array $ids): void
{
    $ids = array_values(array_map('intval', $ids));
    if (!$ids || !in_array($col, ['tracker_id', 'item_id'], true)) return;
    foreach (q('SELECT pid FROM ' . t('tracker_photos') . " WHERE $col IN (" . implode(',', array_fill(0, count($ids), '?')) . ')', $ids)->fetchAll(PDO::FETCH_COLUMN) as $p) {
        @unlink(photo_path($p));
        @unlink(substr(photo_path($p), 0, -4) . '.t.jpg');
    }
}

/**
 * The photo itself, to whoever may see it: $trackerId (the owner, or the read-only link of the tracker) or $itemId (the
 * read-only link of one item). $small: a thumbnail.
 */
function serve_photo(string $pid, ?int $trackerId, ?int $itemId, bool $small = false): void
{
    $ok = $pid && ($itemId !== null
            ? q('SELECT 1 FROM ' . t('tracker_photos') . ' WHERE pid = ? AND item_id = ?', [$pid, $itemId])->fetchColumn()
            : q('SELECT 1 FROM ' . t('tracker_photos') . ' WHERE pid = ? AND tracker_id = ?', [$pid, $trackerId])->fetchColumn());
    $file = $ok ? photo_path($pid) : '';
    if (!$ok || !is_file($file)) {
        http_response_code(404);
        exit;
    }
    header('Content-Type: image/jpeg');
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: private, max-age=31536000, immutable');
    header("Content-Security-Policy: default-src 'none'");
    header('X-Robots-Tag: noindex');
    if (!empty($_GET['dl'])) header('Content-Disposition: attachment; filename="photo-' . substr($pid, 0, 8) . '.jpg"');
    while (ob_get_level()) ob_end_clean();
    // the thumbnail: made the first time it is asked, kept next to the photo (the cards and the map ask for many)
    if ($small) {
        $thumb = substr($file, 0, -4) . '.t.jpg';
        if (!is_file($thumb) && function_exists('imagecreatefromjpeg') && ($im = @imagecreatefromjpeg($file))) {
            $w = imagesx($im);
            $h = imagesy($im);
            $k = min(1, 560 / max($w, $h));
            $t = imagecreatetruecolor(max(1, (int)round($w * $k)), max(1, (int)round($h * $k)));
            imagecopyresampled($t, $im, 0, 0, 0, 0, imagesx($t), imagesy($t), $w, $h);
            @imagejpeg($t, $thumb, 78);
        }
        if (is_file($thumb)) $file = $thumb;
    }
    header('Content-Length: ' . filesize($file));
    readfile($file);
    exit;
}

/** Bytes a person keeps in SavTrackers: the photos and what the items say. It counts in their space of SavOffice. */
function trk_bytes(int $uid): int
{
    $photos = (int)q('SELECT COALESCE(SUM(p.bytes), 0) FROM ' . t('tracker_photos') . ' p JOIN ' . t('tracker_trackers') . ' t ON t.id = p.tracker_id WHERE t.owner_id = ?', [$uid])->fetchColumn();
    $text = (int)q('SELECT COALESCE(SUM(LENGTH(COALESCE(i.data, \'\')) + LENGTH(i.title) + 100), 0) FROM ' . t('tracker_items') . ' i JOIN ' . t('tracker_trackers') . ' t ON t.id = i.tracker_id WHERE t.owner_id = ?', [$uid])->fetchColumn();
    $text += (int)q('SELECT COALESCE(SUM(LENGTH(COALESCE(fields, \'\')) + LENGTH(COALESCE(settings, \'\'))), 0) FROM ' . t('tracker_trackers') . ' WHERE owner_id = ?', [$uid])->fetchColumn();
    return $photos + $text;
}

/**
 * The trash: what has been there more than TRASH_DAYS goes for good, by the same way as a delete (the files of its photos
 * first, then its rows: the items and photos of a tracker by the foreign keys). $owner: one account (when its home opens);
 * null: every account (once a day, trk_sweep). $tracker: only the items of that tracker (when its page opens).
 */
function trk_purge(?int $owner = null, ?int $tracker = null): void
{
    $old = gmdate('Y-m-d H:i:s', time() - TRASH_DAYS * 86400);
    if ($tracker === null) {
        $ids = q('SELECT id FROM ' . t('tracker_trackers') . ' WHERE deleted_at IS NOT NULL AND deleted_at < ?' . ($owner === null ? '' : ' AND owner_id = ?'), $owner === null ? [$old] : [$old, $owner])->fetchAll(PDO::FETCH_COLUMN);
        if ($ids) {
            delete_files_where('tracker_id', $ids);
            q('DELETE FROM ' . t('tracker_trackers') . ' WHERE id IN (' . implode(',', array_fill(0, count($ids), '?')) . ')', array_map('intval', $ids));
        }
    }
    $w = $tracker !== null ? ' AND i.tracker_id = ?' : ($owner !== null ? ' AND t.owner_id = ?' : '');
    $ids = q('SELECT i.id FROM ' . t('tracker_items') . ' i JOIN ' . t('tracker_trackers') . ' t ON t.id = i.tracker_id WHERE i.deleted_at IS NOT NULL AND i.deleted_at < ?' . $w, $w ? [$old, $tracker ?? $owner] : [$old])->fetchAll(PDO::FETCH_COLUMN);
    if ($ids) {
        delete_files_where('item_id', $ids);
        q('DELETE FROM ' . t('tracker_items') . ' WHERE id IN (' . implode(',', array_fill(0, count($ids), '?')) . ')', array_map('intval', $ids));
    }
}

/**
 * Once a day: the trash of every account (trk_purge), then the files of the photos whose rows are gone (an account deleted
 * from another app of SavOffice takes its trackers with it, but not the files on disk), older than a day.
 */
function trk_sweep(): void
{
    try {
        $last = (int)db()->query('SELECT v FROM ' . t('meta') . " WHERE k = 'trk_sweep_at'")->fetchColumn();
        if ($last > time() - 86400) return;
        db()->prepare('INSERT INTO ' . t('meta') . " (k, v) VALUES ('trk_sweep_at', ?) ON DUPLICATE KEY UPDATE v = VALUES(v)")->execute([(string)time()]);
        trk_purge(); // the trash of every account, once a day
    } catch (Throwable $e) {
        return;
    }
    register_shutdown_function(static function () {
        $base = (string)config_value('storage');
        if (!is_dir($base)) return;
        foreach (glob($base . '/[0-9a-f][0-9a-f]/*.jpg') ?: [] as $f) {
            $id = substr(basename($f), 0, 32);
            if (!valid_pid($id) || @filemtime($f) > time() - 86400) continue; // (a thumbnail, <pid>.t.jpg, goes with its photo)
            if (!q('SELECT 1 FROM ' . t('tracker_photos') . ' WHERE pid = ?', [$id])->fetchColumn()) @unlink($f);
        }
    });
}
