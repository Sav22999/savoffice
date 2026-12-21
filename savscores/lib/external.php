<?php
/**
 * The external sources of the Catalogue: besides the scores published in SavScores, the two collections of OpenScore
 * (CC0, MusicXML on GitHub), the Lieder (voice and piano) and the String Quartets. Their index is lib/openscore.json
 * (written by tools/openscore.mjs, pinned to a commit of each collection): searched here, never copied into the
 * database. The file of a score is read from GitHub at that commit when it is asked for (ext_file), kept a while in a
 * cache, and turned into a score in the browser by the MusicXML import of SavScores, which may lose part of it: the
 * page of an external score says so.
 */

const EXT_MAX_BYTES = 4000000;   // a .mxl read from a source
const EXT_PER_PAGE = 24;
/** The best known scores of the sources: the first ones when the whole of them is browsed. */
const EXT_FEATURED = ['L29062370', 'L30321236', 'L5701612', 'L6900961', 'L6885211', 'Q20428156'];

function ext_index(): array
{
    static $x = null;
    if ($x === null) {
        $x = json_decode((string)@file_get_contents(__DIR__ . '/openscore.json'), true);
        if (!is_array($x) || !isset($x['scores'])) $x = ['sources' => [], 'composers' => [], 'scores' => []];
    }
    return $x;
}

/** Lower case and without accents, to search («erlkonig» finds «Erlkönig»). */
function ext_fold(string $s): string
{
    $s = mb_strtolower($s, 'UTF-8');
    if (class_exists('Normalizer')) $s = (string)preg_replace('/\p{Mn}+/u', '', (string)Normalizer::normalize($s, Normalizer::FORM_D));
    return strtr($s, ['ß' => 'ss', 'ø' => 'o', 'æ' => 'ae', 'œ' => 'oe']);
}

/** The instruments of a score of a source (the keys of model.js INSTRUMENTS). */
function ext_ins(string $id): array
{
    return $id[0] === 'Q' ? ['violin', 'viola', 'cello'] : ['voice', 'piano'];
}

function ext_find(string $id): ?array
{
    if (!preg_match('/^[LQ]\d{1,12}$/', $id)) return null;
    foreach (ext_index()['scores'] as $s) if ($s['id'] === $id) return $s;
    return null;
}

/** A score of a source for the browser: what it is, by whom, where it comes from. */
function ext_card(array $s): array
{
    $X = ext_index();
    $c = $X['composers'][$s['c']] ?? ['n' => '', 'b' => 0, 'd' => 0, 'w' => ''];
    $src = $X['sources'][$s['id'][0]] ?? [];
    $num = substr($s['id'], 1);
    return ['id' => $s['id'], 'title' => $s['t'], 'set' => $s['s'] ?? '', 'composer' => $c['n'], 'era' => $c['b'] && $c['d'] ? $c['b'] . '–' . $c['d'] : '',
        'kind' => $s['id'][0] === 'Q' ? 'quartet' : 'song', 'ins' => ext_ins($s['id']), 'lyricist' => $s['ly'] ?? '', 'lang' => $s['lg'] ?? '',
        'movements' => (int)($s['mv'] ?? 0), 'kb' => (int)($s['kb'] ?? 0),
        'source' => ['name' => $src['name'] ?? 'OpenScore', 'site' => $src['site'] ?? '', 'page' => ($src['ms'] ?? '') . $num,
            'file' => isset($src['repo']) ? 'https://github.com/' . $src['repo'] . '/blob/' . $src['sha'] . '/' . implode('/', array_map('rawurlencode', explode('/', $s['p']))) : '',
            'licence' => 'CC0']];
}

/**
 * The scores of the sources for a search of the Catalogue: q (title, collection, composer, author of the words), composer
 * (exact), ins, genre and level as the list of the Catalogue (the sources have neither a level nor a genre but «classical»:
 * with another one, nothing), page; with none of them, the whole of the sources, the best known first.
 */
function ext_search(array $g): array
{
    $X = ext_index();
    $q = trim(s($g, 'q', 120)); $comp = trim(s($g, 'composer', 120)); $ins = s($g, 'ins', 24); $genre = s($g, 'genre', 24);
    if ((int)($g['level'] ?? 0) || ($genre !== '' && $genre !== 'classical')) return ['scores' => [], 'total' => 0, 'more' => false];
    $page = max(0, min(500, (int)($g['page'] ?? 0)));
    if ($q === '' && $comp === '' && $ins === '') {
        // the whole of the sources, to browse: the best known first, then the composers with the most scores
        static $all = null;
        if ($all === null) {
            $n = [];
            foreach ($X['scores'] as $s) $n[$s['c']] = ($n[$s['c']] ?? 0) + 1;
            $first = array_flip(EXT_FEATURED);
            $all = $X['scores'];
            usort($all, fn($a, $b) => (($first[$a['id']] ?? 99) <=> ($first[$b['id']] ?? 99)) ?: ($n[$b['c']] <=> $n[$a['c']]) ?: ($a['c'] <=> $b['c']) ?: strcmp($a['s'] ?? '', $b['s'] ?? '') ?: strcmp($a['t'], $b['t']));
        }
        return ['scores' => array_map('ext_card', array_slice($all, $page * EXT_PER_PAGE, EXT_PER_PAGE)), 'total' => count($all), 'more' => count($all) > ($page + 1) * EXT_PER_PAGE];
    }
    $words = array_values(array_filter(preg_split('/\s+/u', ext_fold($q)) ?: [], fn($w) => $w !== ''));
    $hits = [];
    foreach ($X['scores'] as $s) {
        $c = $X['composers'][$s['c']]['n'] ?? '';
        if ($comp !== '' && $c !== $comp) continue;
        if ($ins !== '' && !in_array($ins, ext_ins($s['id']), true)) continue;
        if ($words) {
            $hay = ext_fold($s['t'] . ' ' . ($s['s'] ?? '') . ' ' . $c . ' ' . ($s['ly'] ?? ''));
            foreach ($words as $w) if (!str_contains($hay, $w)) continue 2;
        }
        $hits[] = $s;
    }
    $slice = array_slice($hits, $page * EXT_PER_PAGE, EXT_PER_PAGE);
    return ['scores' => array_map('ext_card', $slice), 'total' => count($hits), 'more' => count($hits) > ($page + 1) * EXT_PER_PAGE];
}

/** The composers of the sources, with how many scores each. */
function ext_composers(): array
{
    $X = ext_index();
    $n = [];
    foreach ($X['scores'] as $s) $n[$s['c']] = ($n[$s['c']] ?? 0) + 1;
    $out = [];
    foreach ($n as $c => $k) $out[] = ['name' => $X['composers'][$c]['n'], 'n' => $k];
    usort($out, fn($a, $b) => strcmp($a['name'], $b['name']));
    return $out;
}

/**
 * The .mxl of a score of a source: from the cache, or read from GitHub at the commit of the index (only that host, only
 * the paths of the index). Null when it cannot be read.
 */
function ext_file(array $s): ?string
{
    $src = ext_index()['sources'][$s['id'][0]] ?? null;
    if (!$src || !preg_match('#^[\w.-]+/[\w.-]+$#', $src['repo']) || !preg_match('/^[0-9a-f]{40}$/', $src['sha'])) return null;
    $dir = rtrim(sys_get_temp_dir(), '/') . '/savscores-ext';
    $cache = $dir . '/' . $src['sha'] . '-' . $s['id'] . '.mxl';
    if (is_file($cache) && filesize($cache) > 0) return (string)file_get_contents($cache);
    if (too_many_attempts('ext_file', 120, 10)) fail('too_many_requests', 429);
    record_attempt('ext_file');
    $url = 'https://raw.githubusercontent.com/' . $src['repo'] . '/' . $src['sha'] . '/' . implode('/', array_map('rawurlencode', explode('/', $s['p'])));
    $buf = '';
    $ch = curl_init($url);
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => false, CURLOPT_FOLLOWLOCATION => false, CURLOPT_TIMEOUT => 20, CURLOPT_CONNECTTIMEOUT => 6,
        CURLOPT_PROTOCOLS => CURLPROTO_HTTPS, CURLOPT_USERAGENT => 'SavScores',
        CURLOPT_WRITEFUNCTION => function ($ch, $data) use (&$buf) { $buf .= $data; return strlen($buf) > EXT_MAX_BYTES ? 0 : strlen($data); }]);
    $ok = curl_exec($ch);
    $code = (int)curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    if (!$ok || $code !== 200 || !str_starts_with($buf, "PK\x03\x04")) return null;
    if (is_dir($dir) || @mkdir($dir, 0700, true)) @file_put_contents($cache, $buf, LOCK_EX);
    return $buf;
}
