<?php
/**
 * SavScores — the picture of a link to the Catalogue (og:image, 1200×630 PNG): its title, composer and details, and the
 * top of its first page (the thumbnail the app made when it was published; for the library, tools/library.mjs).
 *   og.php?c=<pid>          a score of the Catalogue
 *   og.php?x=<id>           a score of an external source (no picture of it here: staves drawn instead)
 *   og.php?collection=<cid> a public collection (the picture of its first score)
 *   og.php?catalog[&composer=…]  the Catalogue, or the scores of one composer
 *   og.php?s=<sid>          a score shared with a link (only while its link works: otherwise the picture of the app)
 *   &lang=it|en             the language of the words (index.php passes the one of the page)
 * Made once and kept in the temporary folder until the score changes; without FreeType in GD, the picture of the app.
 */

declare(strict_types=1);

$lang = ($_GET['lang'] ?? '') === 'it' ? 'it' : 'en';
$it = $lang === 'it';
$fallback = static function () use ($lang): void {
    header('Location: ../assets/site/og/savscores-' . $lang . '.png', true, 302);
    exit;
};
if (!function_exists('imagettftext') || !function_exists('imagecreatetruecolor')) $fallback();

try {
    require __DIR__ . '/lib/bootstrap.php';
    require __DIR__ . '/lib/scores.php';
    require __DIR__ . '/lib/catalog.php';
    require __DIR__ . '/lib/external.php';
    if (!credentials()) $fallback();
} catch (Throwable $e) {
    error_log('SavScores og: ' . $e->getMessage());
    $fallback();
}

const OG_W = 1200, OG_H = 630, OG_VERSION = 4;
$F = ['title' => __DIR__ . '/fonts/og/lora-bold.ttf', 'text' => __DIR__ . '/fonts/og/inter-regular.ttf', 'bold' => __DIR__ . '/fonts/og/inter-bold.ttf'];
$INS = ['piano' => ['Piano', 'Pianoforte'], 'voice' => ['Voice', 'Voce'], 'violin' => ['Violin', 'Violino'], 'viola' => ['Viola', 'Viola'], 'cello' => ['Cello', 'Violoncello'],
    'bass' => ['Double bass', 'Contrabbasso'], 'flute' => ['Flute', 'Flauto'], 'guitar' => ['Guitar', 'Chitarra'], 'organ' => ['Organ', 'Organo'], 'choir' => ['Choir', 'Coro']];

// what the picture says: a label, the title, who wrote it, the details, the picture of the score (data: URL) if any
$card = null;
try {
    if (isset($_GET['s'])) {
        $s = shared_score((string)$_GET['s'], null);
        if ($s) {
            $set = json_decode((string)$s['settings'], true) ?: [];
            $parts = [];
            foreach ($set['parts'] ?? [] as $x) {
                if (!empty($x['off'])) continue;
                $n = trim((string)($x['name'] ?? '')) ?: ($INS[$x['ins'] ?? ''][$it ? 1 : 0] ?? '');
                $n = preg_replace('/\s+(I{1,3}|IV|\d)$/u', '', $n);
                if ($n !== '' && !in_array($n, $parts, true)) $parts[] = $n;
            }
            $comp = trim((string)($set['composer'] ?? ''));
            $card = ['key' => 's' . $s['sid'] . '-' . $s['updated_at'], 'title' => $s['title'], 'who' => $comp !== '' ? $comp : ($it ? 'Condiviso da ' : 'Shared by ') . $s['owner'], 'era' => '', 'shared' => true,
                'details' => array_filter([$comp !== '' ? ($it ? 'Condiviso da ' : 'Shared by ') . $s['owner'] : '', implode(', ', array_slice($parts, 0, 3)), (int)$s['n_measures'] . ($it ? ' battute' : ' measures')]),
                'thumb' => (string)$s['thumb']];
        }
    } elseif (isset($_GET['c'])) {
        $p = pub_row((string)$_GET['c']);
        if ($p && $p['status'] === 'active') {
            $row = q('SELECT settings, thumb FROM ' . t('sc_pubs') . ' WHERE id = ?', [$p['id']])->fetch();
            $parts = [];
            foreach ((json_decode((string)($row['settings'] ?? ''), true)['parts'] ?? []) as $x) {
                if (!empty($x['off'])) continue;
                $n = trim((string)($x['name'] ?? '')) ?: ($INS[$x['ins'] ?? ''][$it ? 1 : 0] ?? '');
                $n = preg_replace('/\s+(I{1,3}|IV|\d)$/u', '', $n); // Violino I, Violino II: Violino
                if ($n !== '' && !in_array($n, $parts, true)) $parts[] = $n;
            }
            $lvl = [1 => ['Easy', 'Facile'], 2 => ['Intermediate', 'Intermedio'], 3 => ['Advanced', 'Avanzato']][(int)$p['level']][$it ? 1 : 0] ?? '';
            $card = ['key' => 'c' . $p['pid'] . '-' . $p['updated_at'], 'title' => $p['title'], 'who' => $p['composer'] !== '' ? $p['composer'] : $p['byname'], 'era' => $p['era'],
                'details' => array_filter([implode(', ', array_slice($parts, 0, 3)), (int)$p['n_measures'] . ($it ? ' battute' : ' measures'), $lvl]),
                'thumb' => (string)($row['thumb'] ?? '')];
        }
    } elseif (isset($_GET['x'])) {
        $s = ext_find((string)$_GET['x']);
        if ($s) {
            $x = ext_card($s);
            $parts = array_values(array_filter(array_map(fn($i) => $INS[$i][$it ? 1 : 0] ?? '', array_unique($x['ins']))));
            $card = ['key' => 'x' . $x['id'], 'title' => $x['title'], 'who' => $x['composer'], 'era' => $x['era'],
                'details' => array_filter([implode(', ', $parts), $x['source']['name'], $x['movements'] > 1 ? $x['movements'] . ($it ? ' movimenti' : ' movements') : '']), 'thumb' => ''];
        }
    } elseif (isset($_GET['collection'])) {
        $cid = valid_code((string)$_GET['collection']);
        $c = $cid === '' ? null : q('SELECT * FROM ' . t('sc_cols') . " WHERE cid = ? AND public = 1 AND status = 'active'", [$cid])->fetch();
        if ($c) {
            $n = (int)q('SELECT COUNT(*) FROM ' . t('sc_col_items') . ' i JOIN ' . t('sc_pubs') . " p ON p.id = i.pub_id WHERE i.col_id = ? AND p.status = 'active'", [$c['id']])->fetchColumn();
            $th = q('SELECT p.thumb FROM ' . t('sc_col_items') . ' i JOIN ' . t('sc_pubs') . " p ON p.id = i.pub_id WHERE i.col_id = ? AND p.status = 'active' AND p.thumb <> '' ORDER BY i.pos, i.added_at LIMIT 1", [$c['id']])->fetchColumn();
            $card = ['key' => 'k' . $c['cid'] . '-' . ($c['updated_at'] ?? '') . '-' . $n, 'title' => $c['title'], 'who' => $c['byname'] ?? '', 'era' => '',
                'details' => [($it ? 'Raccolta · ' : 'Collection · ') . $n . ($it ? ($n === 1 ? ' spartito' : ' spartiti') : ($n === 1 ? ' score' : ' scores'))], 'thumb' => (string)$th];
        }
    } else {
        $comp = mb_substr(trim((string)($_GET['composer'] ?? '')), 0, 120);
        $th = q('SELECT thumb, updated_at FROM ' . t('sc_pubs') . " WHERE status = 'active' AND thumb <> ''" . ($comp !== '' ? ' AND composer = ?' : " AND byname = 'SavScores'") . ' ORDER BY published_at DESC LIMIT 1', $comp !== '' ? [$comp] : [])->fetch();
        $n = (int)q('SELECT COUNT(*) FROM ' . t('sc_pubs') . " WHERE status = 'active'" . ($comp !== '' ? ' AND composer = ?' : ''), $comp !== '' ? [$comp] : [])->fetchColumn();
        $card = ['key' => 'cat-' . md5($comp) . '-' . $n . '-' . ($th['updated_at'] ?? ''), 'label' => $it ? 'Catalogo di SavScores' : 'SavScores Catalogue',
            'title' => $comp !== '' ? ($it ? 'Spartiti di ' . $comp : 'Sheet music by ' . $comp) : ($it ? 'Spartiti gratuiti per tutti' : 'Free sheet music for everyone'),
            'who' => $it ? 'Il Catalogo di SavScores' : 'The SavScores Catalogue', 'era' => '', 'details' => [$n . ($it ? ' spartiti' : ' scores'), $it ? 'Da ascoltare e scaricare' : 'Listen and download'], 'thumb' => (string)($th['thumb'] ?? '')];
    }
} catch (Throwable $e) {
    error_log('SavScores og: ' . $e->getMessage());
}
if (!$card) $fallback();

$cacheDir = sys_get_temp_dir() . '/savscores-og';
$file = $cacheDir . '/' . md5(OG_VERSION . '|' . $lang . '|' . $card['key']) . '.png';
header('Cache-Control: public, max-age=86400');
header('X-Content-Type-Options: nosniff');
if (is_file($file)) {
    header('Content-Type: image/png');
    readfile($file);
    exit;
}

// on the picture of the app without its words (og/base-<lang>.png, tools/og-base.sh): the title where its motto is, who
// wrote it, the stroke, the details as its pills, and the top of the first page where its screenshot is (as tools/og.php)
$thumb = null;
if ($card['thumb'] !== '' && preg_match('#^data:image/(?:png|jpeg|webp);base64,(.+)$#', $card['thumb'], $m)) $thumb = @imagecreatefromstring((string)base64_decode($m[1]));
// without a picture of the score, the icon of the app where it would go (as the picture of an app without a screenshot)
$im = @imagecreatefrompng(__DIR__ . '/og/base-' . $lang . ($thumb ? '' : '-icon') . '.png');
if (!$im) $fallback();
imagealphablending($im, true);
imagesavealpha($im, false);
$rgb = static fn($img, int $hex, int $alpha = 0) => imagecolorallocatealpha($img, ($hex >> 16) & 255, ($hex >> 8) & 255, $hex & 255, $alpha);
$ink = $rgb($im, 0x1D1D22); $grey = $rgb($im, 0x5E5E68); $wine = $rgb($im, 0x7A1F3D); $white = $rgb($im, 0xFFFFFF); $edge = $rgb($im, 0xE4E2DE);

/** A rectangle with round corners. */
$round = static function ($img, int $x1, int $y1, int $x2, int $y2, int $r, int $col): void {
    imagefilledrectangle($img, $x1 + $r, $y1, $x2 - $r, $y2, $col);
    imagefilledrectangle($img, $x1, $y1 + $r, $x2, $y2 - $r, $col);
    foreach ([[$x1 + $r, $y1 + $r], [$x2 - $r, $y1 + $r], [$x1 + $r, $y2 - $r], [$x2 - $r, $y2 - $r]] as [$cx, $cy]) imagefilledellipse($img, $cx, $cy, 2 * $r, 2 * $r, $col);
};
// the words for GD as numeric entities beyond ASCII (&#252;): every build of GD reads those, not every one reads UTF-8
$enc = static fn(string $s): string => mb_encode_numericentity(str_replace('&', '&#38;', $s), [0x80, 0x10FFFF, 0, 0x1FFFFF], 'UTF-8');
$adv = static fn(string $s, string $font, float $size): float => $s === '' ? 0 : (imagettfbbox($size, 0, $font, $enc($s))[2] - imagettfbbox($size, 0, $font, $enc($s))[0]);
/** Words drawn with the letter spacing of the page (letter-spacing: -.045em): letter by letter, kerning kept. */
$text = static function (string $s, float $size, int $x, int $y, int $col, string $font, float $track = 0) use ($im, $adv, $enc): float {
    $chars = preg_split('//u', $s, -1, PREG_SPLIT_NO_EMPTY);
    if (!$track) { imagettftext($im, $size, 0, $x, $y, $col, $font, $enc($s)); return $adv($s, $font, $size); }
    $pre = '';
    foreach ($chars as $i => $c) { imagettftext($im, $size, 0, (int)round($x + $adv($pre, $font, $size) + $i * $track * $size), $y, $col, $font, $enc($c)); $pre .= $c; }
    return $adv($s, $font, $size) + count($chars) * $track * $size;
};
$wordsW = static fn(string $s, string $font, float $size, float $track = 0): float => $adv($s, $font, $size) + mb_strlen($s) * $track * $size;
/** Lines of $s that fit in $w. */
$wrap = static function (string $s, string $font, float $size, float $w, float $track = 0) use ($wordsW): array {
    $out = []; $cur = '';
    foreach (preg_split('/\s+/u', trim($s)) as $word) {
        $try = $cur === '' ? $word : $cur . ' ' . $word;
        if ($wordsW($try, $font, $size, $track) <= $w || $cur === '') { $cur = $try; continue; }
        $out[] = $cur; $cur = $word;
    }
    if ($cur !== '') $out[] = $cur;
    return $out;
};
$fit = static function (string $s, string $font, float $size, float $w, float $track = 0) use ($wordsW): string {
    if ($wordsW($s, $font, $size, $track) <= $w) return $s;
    while (mb_strlen($s) > 1 && $wordsW($s . '…', $font, $size, $track) > $w) $s = mb_substr($s, 0, -1);
    return rtrim($s, " ,.;:–-") . '…';
};

if ($thumb) {
// the right side: a sheet with the top of the first page, turned as the screenshot of the picture of the app
$sw = 500; $pad = 20;
$sh = (int)round($sw * imagesy($thumb) / imagesx($thumb));
$sh = min($sh, 400);
$M = 4; // room for the turn
$cw = $sw + 2 * $pad + 2 * $M; $ch = $sh + 2 * $pad + 2 * $M;
$c = imagecreatetruecolor($cw, $ch);
imagealphablending($c, false);
imagefilledrectangle($c, 0, 0, $cw, $ch, $rgb($c, 0x1E1428, 127));
imagealphablending($c, true);
$round($c, $M - 1, $M - 1, $cw - $M + 1, $ch - $M + 1, 17, $rgb($c, 0xE2DFDB));
$round($c, $M, $M, $cw - $M, $ch - $M, 16, $rgb($c, 0xFFFFFF));
imagecopyresampled($c, $thumb, $M + $pad, $M + $pad, 0, 0, $sw, $sh, imagesx($thumb), imagesy($thumb));
// where the sheet goes: from x 618 (the screenshot of the picture of the app), in the middle of the height, turned -3°
$W = $sw + 2 * $pad; $H = $sh + 2 * $pad; $cx = 618 + $W / 2; $cy = 630 / 2 - 12;
// its shadow, as box-shadow: 0 24px 60px rgb(30 20 40 / .14): the turned sheet on a mask a quarter of the size, blurred,
// then the picture darkened through it (no hard edge, no halo)
$turn = static function (float $x, float $y) use ($cx, $cy): array { $a = deg2rad(-3); return [$cx + $x * cos($a) - $y * sin($a), $cy + $x * sin($a) + $y * cos($a)]; };
$q = 4; $mw = (int)(1200 / $q); $mh = (int)(630 / $q);
$mask = imagecreatetruecolor($mw, $mh);
imagefilledrectangle($mask, 0, 0, $mw, $mh, $rgb($mask, 0xFFFFFF));
$pts = [];
foreach ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as [$sx, $sy]) { [$px2, $py2] = $turn($sx * ($W / 2 - 6), $sy * ($H / 2 - 6) + 24); $pts[] = (int)round($px2 / $q); $pts[] = (int)round($py2 / $q); }
imagefilledpolygon($mask, $pts, $rgb($mask, 0x000000));
for ($i = 0; $i < 14; $i++) imagefilter($mask, IMG_FILTER_GAUSSIAN_BLUR);
$big = imagecreatetruecolor(1200, 630);
imagecopyresampled($big, $mask, 0, 0, 0, 0, 1200, 630, $mw, $mh);
$x0 = max(0, (int)($cx - $W / 2 - 90)); $x1 = min(1199, (int)($cx + $W / 2 + 90)); $y0 = max(0, (int)($cy - $H / 2 - 70)); $y1 = min(629, (int)($cy + $H / 2 + 120));
imagealphablending($im, false);
for ($y = $y0; $y <= $y1; $y++) for ($x = $x0; $x <= $x1; $x++) {
    $d = (1 - (imagecolorat($big, $x, $y) & 255) / 255) * .14;
    if ($d < .004) continue;
    $p = imagecolorat($im, $x, $y);
    $r0 = ($p >> 16) & 255; $g0 = ($p >> 8) & 255; $b0 = $p & 255;
    imagesetpixel($im, $x, $y, (((int)($r0 + (30 - $r0) * $d)) << 16) | (((int)($g0 + (20 - $g0) * $d)) << 8) | (int)($b0 + (40 - $b0) * $d));
}
imagealphablending($im, true);
$r = imagerotate($c, 3, $rgb($c, 0x1E1428, 127));
imagealphablending($im, true);
imagecopy($im, $r, (int)round($cx - imagesx($r) / 2), (int)round($cy - imagesy($r) / 2), 0, 0, imagesx($r), imagesy($r));
}
// the left side, in the column of the motto (left 72, width 500)
// the title in one piece, with its own spacing: drawn letter by letter (letter-spacing of the page) some GD spaces them unevenly
$colW = 490; $T = 0;
// sizes in pixels as on the page; GD takes points (96 dpi: ×.75)
foreach ([56, 50, 46, 42, 38] as $px) { $size = $px * .75; $lines = $wrap($card['title'], $F['bold'], $size, $colW, $T); if (count($lines) <= 3) break; }
if (count($lines) > 3) { $lines = array_slice($lines, 0, 3); $lines[2] = $fit($lines[2] . ' …', $F['bold'], $size, $colW, $T); }
$y = 196 + (int)round($px * 0.86);
foreach ($lines as $l) { $text($fit($l, $F['bold'], $size, $colW, $T), $size, 72, $y, $ink, $F['bold'], $T); $y += (int)round($px * 1.04); }
$y -= (int)round($px * 0.4);
if ($card['who'] !== '') {
    $y += 6;
    $text($fit($card['who'] . ($card['era'] !== '' ? ' (' . $card['era'] . ')' : ''), $F['text'], 18, $colW), 18, 73, $y + 24, $grey, $F['text']);
    $y += 34;
}
$round($im, 72, $y + 22, 72 + 74, $y + 30, 4, $wine);
// the pills, as those of the picture of the app (bottom 122): what is free, then the details, as many as fit in 540
// (a score shared with a link is not of the Catalogue: not free to use as the CC0 ones, so only its own details)
$pills = array_merge(!empty($card['shared']) ? [] : [$it ? 'Gratis' : 'Free', $it ? 'Pubblico dominio' : 'Public domain'], array_values($card['details']));
$x = 70; $py = 630 - 122 - 34;
foreach ($pills as $p) {
    $p = $fit((string)$p, $F['bold'], 11.5, 300);
    $w = (int)ceil($adv($p, $F['bold'], 11.5)) + 11 + 10 + 7 + 11 + 2;
    if ($x + $w > 70 + 560) break;
    $round($im, $x, $py, $x + $w, $py + 34, 17, $edge);
    $round($im, $x + 1, $py + 1, $x + $w - 1, $py + 33, 16, $white);
    $round($im, $x + 12, $py + 12, $x + 22, $py + 22, 3, $wine);
    imagettftext($im, 11.5, 0, $x + 29, $py + 23, $ink, $F['bold'], $enc($p));
    $x += $w + 8;
}

ob_start();
imagepng($im, null, 6);
$png = (string)ob_get_clean();

if (!is_dir($cacheDir)) @mkdir($cacheDir, 0700, true);
@file_put_contents($file, $png, LOCK_EX);
header('Content-Type: image/png');
header('Content-Length: ' . strlen($png));
echo $png;
