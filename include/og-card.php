<?php
/**
 * SavOffice — the picture of a shared link (og:image, 1200×630 PNG) of a document of an app: the picture of the app
 * (tools/og.php) without its words, and on it the title, who made it, the details as pills and a preview of the document
 * on a turned sheet (an image, the first lines of a text, the top left corner of a sheet); without a preview, the icon of
 * the app where the sheet would go. Only for links anybody may open (the app decides): a private one keeps the picture of
 * the app (og_card_fallback). Backgrounds: assets/site/og/cards/<app>-<lang>[-icon].png (tools/og-cards.sh).
 *
 *   og_card([
 *     'app' => 'savdocuments', 'lang' => 'it'|'en', 'key' => what changes the picture (id + last change),
 *     'title' => '…', 'who' => '…' (may be ''), 'details' => ['…', …],
 *     'preview' => null | ['image' => GdImage | 'data:image/…;base64,…' | '/path/to/file']
 *                       | ['text' => [['h', 'A heading'], ['p', 'A paragraph'], …]]
 *                       | ['grid' => [['A1', 'B1', …], ['A2', …], …], 'bold' => [[row, col], …]],
 *   ]);  // sends the PNG (made once, kept in the temporary folder) and exits
 */

declare(strict_types=1);

const OG_CARD_VERSION = 1;

/** The picture of the app, when this link may not have its own one (or the server cannot draw it). */
function og_card_fallback(string $app, string $lang): never
{
    header('Cache-Control: public, max-age=3600');
    header('Location: ' . '../assets/site/og/' . rawurlencode($app) . '-' . ($lang === 'it' ? 'it' : 'en') . '.png', true, 302);
    exit;
}

/** The colour of an app (site/data.php), for the stroke and the pills. */
function og_card_color(string $app): int
{
    // only the colour, read from the text of site/data.php: requiring it would also ask SavDrive for the space used
    $src = (string)@file_get_contents(dirname(__DIR__) . '/site/data.php');
    return preg_match("/'" . preg_quote($app, '/') . "' => \\['#([0-9a-fA-F]{6})'/", $src, $m) ? (int)hexdec($m[1]) : 0x646AF9;
}

function og_card(array $c): never
{
    $app = preg_replace('/[^a-z]/', '', (string)$c['app']);
    $lang = ($c['lang'] ?? '') === 'it' ? 'it' : 'en';
    if (!function_exists('imagettftext') || !function_exists('imagecreatetruecolor')) og_card_fallback($app, $lang);
    $root = dirname(__DIR__);
    $dir = sys_get_temp_dir() . '/savoffice-og';
    $file = $dir . '/' . md5(OG_CARD_VERSION . '|' . $app . '|' . $lang . '|' . $c['key']) . '.png';
    header('Cache-Control: public, max-age=3600');
    header('X-Content-Type-Options: nosniff');
    if (is_file($file)) { header('Content-Type: image/png'); readfile($file); exit; }

    $F = ['text' => $root . '/assets/fonts/og/inter-regular.ttf', 'bold' => $root . '/assets/fonts/og/inter-bold.ttf'];
    $prev = $c['preview'] ?? null;
    // the image of the preview, when there is one
    $img = null;
    if (isset($prev['image'])) {
        $p = $prev['image'];
        if ($p instanceof GdImage) $img = $p;
        elseif (is_string($p) && preg_match('#^data:image/(?:png|jpeg|webp|gif);base64,(.+)$#', $p, $m)) $img = @imagecreatefromstring((string)base64_decode($m[1]));
        elseif (is_string($p) && is_file($p)) $img = @imagecreatefromstring((string)file_get_contents($p));
        if (!$img) $prev = null;
    }
    $rgb = static fn($i, int $hex, int $alpha = 0) => imagecolorallocatealpha($i, ($hex >> 16) & 255, ($hex >> 8) & 255, $hex & 255, $alpha);
    // the words for GD as numeric entities beyond ASCII (&#252;): every build of GD reads those, not every one reads UTF-8
    $enc = static fn(string $s): string => mb_encode_numericentity(str_replace('&', '&#38;', $s), [0x80, 0x10FFFF, 0, 0x1FFFFF], 'UTF-8');
    $adv = static function (string $s, string $font, float $size) use ($enc): float { if ($s === '') return 0; $b = imagettfbbox($size, 0, $font, $enc($s)); return $b[2] - $b[0]; };
    $put = static fn($i, string $s, float $size, int $x, int $y, int $col, string $font) => imagettftext($i, $size, 0, $x, $y, $col, $font, $enc($s));
    $wrap = static function (string $s, string $font, float $size, float $w) use ($adv): array {
        $out = []; $cur = '';
        foreach (preg_split('/\s+/u', trim($s)) as $word) {
            $try = $cur === '' ? $word : $cur . ' ' . $word;
            if ($adv($try, $font, $size) <= $w || $cur === '') { $cur = $try; continue; }
            $out[] = $cur; $cur = $word;
        }
        if ($cur !== '') $out[] = $cur;
        return $out;
    };
    $fit = static function (string $s, string $font, float $size, float $w) use ($adv): string {
        if ($adv($s, $font, $size) <= $w) return $s;
        while (mb_strlen($s) > 1 && $adv($s . '…', $font, $size) > $w) $s = mb_substr($s, 0, -1);
        return rtrim($s, " ,.;:–-") . '…';
    };
    $round = static function ($i, int $x1, int $y1, int $x2, int $y2, int $r, int $col): void {
        imagefilledrectangle($i, $x1 + $r, $y1, $x2 - $r, $y2, $col);
        imagefilledrectangle($i, $x1, $y1 + $r, $x2, $y2 - $r, $col);
        foreach ([[$x1 + $r, $y1 + $r], [$x2 - $r, $y1 + $r], [$x1 + $r, $y2 - $r], [$x2 - $r, $y2 - $r]] as [$cx, $cy]) imagefilledellipse($i, $cx, $cy, 2 * $r, 2 * $r, $col);
    };

    // the helpers above need no picture; the background now, with room for the preview or with the icon
    if (isset($prev['text']) && !array_filter((array)$prev['text'], fn($x) => trim((string)($x[1] ?? '')) !== '')) $prev = null;
    if (isset($prev['grid']) && !array_filter(array_merge(...array_map(fn($r) => array_map('strval', (array)$r), (array)$prev['grid'] ?: [[]])), fn($v) => trim($v) !== '')) $prev = null;
    $im = @imagecreatefrompng($root . '/assets/site/og/cards/' . $app . '-' . $lang . ($prev ? '' : '-icon') . '.png');
    if (!$im) og_card_fallback($app, $lang);
    imagealphablending($im, true);
    $ink = $rgb($im, 0x1D1D22); $grey = $rgb($im, 0x5E5E68); $color = $rgb($im, og_card_color($app)); $white = $rgb($im, 0xFFFFFF); $edge = $rgb($im, 0xE4E2DE);

    // the right side: the preview on a sheet, turned as the screenshot of the picture of the app, with a blurred shadow
    if ($prev) {
        $pad = 20;
        if ($img) {
            $iw = imagesx($img); $ih = imagesy($img);
            $sw = 500; $sh = (int)round($sw * $ih / $iw);
            if ($sh > 400) { $sh = 400; $sw = max(160, (int)round($sh * $iw / $ih)); }
            if (!empty($prev['fill'])) $pad = 0; // a photo: the sheet is the photo
        } elseif (isset($prev['text'])) {
            // the first lines of a text, laid out first: the sheet is as tall as they are (at most 400)
            $sw = 440; $tl = []; $used = 0;
            foreach ($prev['text'] as [$kind, $t]) {
                $t = trim(preg_replace('/\s+/u', ' ', (string)$t));
                if ($t === '') continue;
                $h = $kind === 'h'; $size = $h ? 20 : 14; $lh = $h ? 32 : 24;
                if ($tl) $used += $h ? 12 : 8;
                foreach ($wrap($t, $h ? $F['bold'] : $F['text'], $size, $sw - 8) as $line) {
                    if ($used + $lh > 400) break 2;
                    $tl[] = [$h, $line, $used]; $used += $lh;
                }
            }
            if (!$tl) $prev = null;
            $sh = max(150, $used + 4);
        } else {
            $nr = max(5, min(10, count($prev['grid']) + 1)); $sw = 500; $sh = 36 * ($nr + 1);
        }
        $M = 4; $W = $sw + 2 * $pad; $H = $sh + 2 * $pad;
        $c2 = imagecreatetruecolor($W + 2 * $M, $H + 2 * $M);
        imagealphablending($c2, false);
        imagefilledrectangle($c2, 0, 0, $W + 2 * $M, $H + 2 * $M, $rgb($c2, 0x1E1428, 127));
        imagealphablending($c2, true);
        $round($c2, $M - 1, $M - 1, $W + $M + 1, $H + $M + 1, 17, $rgb($c2, 0xE2DFDB));
        $round($c2, $M, $M, $W + $M, $H + $M, 16, $rgb($c2, 0xFFFFFF));
        $x0 = $M + $pad; $y0 = $M + $pad;
        if ($img) {
            if ($pad === 0) {
                // a photo to the edges, its corners round: copied on a sheet of its own, then the corners cut away
                $ph = imagecreatetruecolor($sw, $sh);
                imagecopyresampled($ph, $img, 0, 0, 0, 0, $sw, $sh, imagesx($img), imagesy($img));
                for ($y = 0; $y < $sh; $y++) for ($x = 0; $x < $sw; $x++) {
                    $dx = $x < 16 ? 16 - $x : ($x >= $sw - 16 ? $x - ($sw - 17) : 0); $dy = $y < 16 ? 16 - $y : ($y >= $sh - 16 ? $y - ($sh - 17) : 0);
                    if ($dx && $dy && $dx * $dx + $dy * $dy > 256) continue;
                    imagesetpixel($c2, $x0 + $x, $y0 + $y, imagecolorat($ph, $x, $y));
                }
            } else imagecopyresampled($c2, $img, $x0, $y0, 0, 0, $sw, $sh, imagesx($img), imagesy($img));
        } elseif (isset($prev['text'])) {
            // the first lines of a text: headings bold and larger, paragraphs grey
            $k = $rgb($c2, 0x26262B); $g = $rgb($c2, 0x55555E);
            foreach ($tl as [$h, $line, $ty]) $put($c2, $line, $h ? 20 : 14, $x0 + 4, $y0 + $ty + ($h ? 25 : 18), $h ? $k : $g, $h ? $F['bold'] : $F['text']);
        } else {
            // the top left corner of a sheet: letters of the columns, numbers of the rows, the cells
            $rows = array_slice($prev['grid'], 0, $nr); $cols = 5; $rh = 36; $hw = 34; $cw = (int)floor(($sw - $hw) / $cols);
            $lineC = $rgb($c2, 0xDADDE2); $head = $rgb($c2, 0xF1F2F4); $k = $rgb($c2, 0x26262B); $g = $rgb($c2, 0x6B6E76);
            imagefilledrectangle($c2, $x0, $y0, $x0 + $sw, $y0 + $rh, $head);
            imagefilledrectangle($c2, $x0, $y0, $x0 + $hw, $y0 + $sh, $head);
            for ($i = 0; $i < $nr; $i++) imageline($c2, $x0, $y0 + ($i + 1) * $rh, $x0 + $sw, $y0 + ($i + 1) * $rh, $lineC);
            for ($j = 0; $j <= $cols; $j++) imageline($c2, $x0 + $hw + $j * $cw, $y0, $x0 + $hw + $j * $cw, $y0 + $sh, $lineC);
            for ($j = 0; $j < $cols; $j++) $put($c2, chr(65 + $j), 10.5, $x0 + $hw + $j * $cw + (int)($cw / 2) - 4, $y0 + $rh - 12, $g, $F['bold']);
            for ($i = 0; $i < $nr; $i++) $put($c2, (string)($i + 1), 10, $x0 + 9, $y0 + ($i + 2) * $rh - 12, $g, $F['text']);
            $bold = array_map(fn($p) => $p[0] . ':' . $p[1], (array)($prev['bold'] ?? []));
            foreach ($rows as $i => $row) foreach (array_slice((array)$row, 0, $cols) as $j => $v) {
                $v = trim((string)$v);
                if ($v === '') continue;
                $b = in_array($i . ':' . $j, $bold, true);
                $num = is_numeric(str_replace([',', ' ', '€', '%'], '', $v));
                $s = $fit($v, $b ? $F['bold'] : $F['text'], 11.5, $cw - 12);
                $tx = $num ? (int)($x0 + $hw + ($j + 1) * $cw - 7 - $adv($s, $b ? $F['bold'] : $F['text'], 11.5)) : $x0 + $hw + $j * $cw + 7;
                $put($c2, $s, 11.5, $tx, $y0 + ($i + 2) * $rh - 12, $k, $b ? $F['bold'] : $F['text']);
            }
        }
        // where the sheet goes: from x 618, in the middle of the height, turned -3°; first its shadow (box-shadow:
        // 0 24px 60px rgb(30 20 40 / .14)): the turned sheet on a mask a quarter of the size, blurred, darkening the picture
        $cx = 618 + max($W, 520) / 2; $cy = 630 / 2 - 12; // a narrow one (a cover) in the middle of the room
        $turn = static function (float $x, float $y) use ($cx, $cy): array { $a = deg2rad(-3); return [$cx + $x * cos($a) - $y * sin($a), $cy + $x * sin($a) + $y * cos($a)]; };
        $q = 4; $mw = (int)(1200 / $q); $mh = (int)(630 / $q);
        $mask = imagecreatetruecolor($mw, $mh);
        imagefilledrectangle($mask, 0, 0, $mw, $mh, $rgb($mask, 0xFFFFFF));
        $pts = [];
        foreach ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as [$sx, $sy]) { [$px, $py] = $turn($sx * ($W / 2 - 6), $sy * ($H / 2 - 6) + 24); $pts[] = (int)round($px / $q); $pts[] = (int)round($py / $q); }
        imagefilledpolygon($mask, $pts, $rgb($mask, 0x000000));
        for ($i = 0; $i < 14; $i++) imagefilter($mask, IMG_FILTER_GAUSSIAN_BLUR);
        $big = imagecreatetruecolor(1200, 630);
        imagecopyresampled($big, $mask, 0, 0, 0, 0, 1200, 630, $mw, $mh);
        $bx0 = max(0, (int)($cx - $W / 2 - 90)); $bx1 = min(1199, (int)($cx + $W / 2 + 90)); $by0 = max(0, (int)($cy - $H / 2 - 70)); $by1 = min(629, (int)($cy + $H / 2 + 120));
        imagealphablending($im, false);
        for ($y = $by0; $y <= $by1; $y++) for ($x = $bx0; $x <= $bx1; $x++) {
            $d = (1 - (imagecolorat($big, $x, $y) & 255) / 255) * .14;
            if ($d < .004) continue;
            $p = imagecolorat($im, $x, $y);
            $r0 = ($p >> 16) & 255; $g0 = ($p >> 8) & 255; $b0 = $p & 255;
            imagesetpixel($im, $x, $y, (((int)($r0 + (30 - $r0) * $d)) << 16) | (((int)($g0 + (20 - $g0) * $d)) << 8) | (int)($b0 + (40 - $b0) * $d));
        }
        imagealphablending($im, true);
        $r = imagerotate($c2, 3, $rgb($c2, 0x1E1428, 127));
        imagecopy($im, $r, (int)round($cx - imagesx($r) / 2), (int)round($cy - imagesy($r) / 2), 0, 0, imagesx($r), imagesy($r));
    }

    // the left side, in the column of the motto (left 72, width 490): the title, who made it, the stroke, the pills
    $colW = 490;
    foreach ([56, 50, 46, 42, 38] as $px) { $size = $px * .75; $lines = $wrap((string)$c['title'], $F['bold'], $size, $colW); if (count($lines) <= 3) break; }
    if (count($lines) > 3) { $lines = array_slice($lines, 0, 3); $lines[2] = $fit($lines[2] . ' …', $F['bold'], $size, $colW); }
    $y = 196 + (int)round($px * 0.86);
    foreach ($lines as $l) { $put($im, $fit($l, $F['bold'], $size, $colW), $size, 72, $y, $ink, $F['bold']); $y += (int)round($px * 1.04); }
    $y -= (int)round($px * 0.4);
    if (($c['who'] ?? '') !== '') { $y += 6; $put($im, $fit((string)$c['who'], $F['text'], 18, $colW), 18, 73, $y + 24, $grey, $F['text']); $y += 34; }
    $round($im, 72, $y + 22, 72 + 74, $y + 30, 4, $color);
    $x = 70; $py = 630 - 122 - 34;
    foreach (array_values(array_filter((array)($c['details'] ?? []), fn($d) => trim((string)$d) !== '')) as $p) {
        $p = $fit((string)$p, $F['bold'], 11.5, 300);
        $w = (int)ceil($adv($p, $F['bold'], 11.5)) + 41;
        if ($x + $w > 70 + 540) break;
        $round($im, $x, $py, $x + $w, $py + 34, 17, $edge);
        $round($im, $x + 1, $py + 1, $x + $w - 1, $py + 33, 16, $white);
        $round($im, $x + 12, $py + 12, $x + 22, $py + 22, 3, $color);
        $put($im, $p, 11.5, $x + 29, $py + 23, $ink, $F['bold']);
        $x += $w + 8;
    }

    ob_start();
    imagepng($im, null, 6);
    $png = (string)ob_get_clean();
    if (!is_dir($dir)) @mkdir($dir, 0700, true);
    @file_put_contents($file, $png, LOCK_EX);
    header('Content-Type: image/png');
    header('Content-Length: ' . strlen($png));
    echo $png;
    exit;
}

/**
 * The tags of a page opened by a shared link: its own title, words and picture when the link is one anybody may open
 * ($m: title, desc, alt, url (the address of the page), image (the address of its og.php), lang), the ones of the app
 * otherwise (app_meta). Never indexed: what people share is not for search engines.
 */
function share_meta(string $slug, ?array $m): void
{
    require_once __DIR__ . '/app-meta.php';
    if (!$m) { app_meta($slug); return; }
    $e = static fn(string $s): string => htmlspecialchars($s, ENT_QUOTES | ENT_HTML5, 'UTF-8');
    $it = ($m['lang'] ?? '') === 'it';
    echo "    <meta name=\"robots\" content=\"noindex\">\n",
        "    <meta property=\"og:type\" content=\"website\">\n",
        "    <meta property=\"og:site_name\" content=\"SavOffice\">\n",
        '    <meta property="og:title" content="', $e($m['title']), "\">\n",
        '    <meta property="og:description" content="', $e($m['desc']), "\">\n",
        '    <meta property="og:url" content="', $e($m['url']), "\">\n",
        '    <meta property="og:image" content="', $e($m['image']), "\">\n",
        "    <meta property=\"og:image:type\" content=\"image/png\">\n    <meta property=\"og:image:width\" content=\"1200\">\n    <meta property=\"og:image:height\" content=\"630\">\n",
        '    <meta property="og:image:alt" content="', $e($m['alt'] ?? $m['title']), "\">\n",
        '    <meta property="og:locale" content="', $it ? 'it_IT' : 'en_GB', "\">\n",
        "    <meta name=\"twitter:card\" content=\"summary_large_image\">\n",
        '    <meta name="twitter:title" content="', $e($m['title']), "\">\n",
        '    <meta name="twitter:description" content="', $e($m['desc']), "\">\n";
}

/** The language of the words of a shared link's page and picture: ?lang=, else the browser's (or the crawler's). */
function share_lang(): string
{
    $l = (string)($_GET['lang'] ?? '');
    if ($l === 'it' || $l === 'en') return $l;
    return stripos((string)($_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? ''), 'it') === 0 ? 'it' : 'en';
}

/** The shared link asked for, of those of the app ($names: its query parameters, as ['d'] or ['s', 'si']): [name, value] or null. */
function share_param(array $names): ?array
{
    foreach ($names as $n) {
        $v = $_GET[$n] ?? null;
        if (is_string($v) && preg_match('/^[A-Za-z0-9_-]{4,64}$/', $v)) return [$n, $v];
    }
    return null;
}

/**
 * In <head> of <app>/index.php, in place of app_meta(): the tags of the shared link asked for and the script that turns
 * it into the route of the app. $routes: query parameter => route (['d' => '#/d/']); $card(name, value, lang): what
 * <app>/lib/share-card.php tells of it (title, desc, who, details, preview, key), null when not anybody may open it.
 */
function share_head(string $slug, array $routes, callable $card): void
{
    $m = null;
    $p = share_param(array_keys($routes));
    if ($p) {
        $lang = share_lang();
        try { $c = $card($p[0], $p[1], $lang); } catch (Throwable $e) { error_log("$slug share card: " . $e->getMessage()); $c = null; }
        if ($c) {
            $site = 'https://www.savoffice.eu/' . $slug . '/';
            $q = rawurlencode($p[0]) . '=' . rawurlencode($p[1]);
            $m = ['title' => $c['title'], 'desc' => $c['desc'], 'lang' => $lang, 'url' => $site . '?' . $q,
                'image' => $site . 'og.php?' . $q . '&lang=' . $lang . '&v=' . substr(md5((string)$c['key']), 0, 10),
                'alt' => $c['title'] . ($c['who'] ?? '' ? ' · ' . $c['who'] : '')];
        }
    }
    share_meta($slug, $m);
    $map = implode(',', array_map(fn($k, $r) => $k . '=' . $r, array_keys($routes), $routes));
    $f = dirname(__DIR__) . '/assets/savoffice/share-route.js';
    echo '    <script src="../assets/savoffice/share-route.js?v=', @filemtime($f) ?: 1, '" data-map="', htmlspecialchars($map, ENT_QUOTES), "\"></script>\n";
}

/** <app>/og.php: the picture of the shared link asked for (og_card), or the one of the app when it is private or gone. */
function og_share(string $slug, array $names, callable $card): never
{
    $lang = share_lang();
    $p = share_param($names);
    $c = null;
    if ($p) { try { $c = $card($p[0], $p[1], $lang); } catch (Throwable $e) { error_log("$slug og: " . $e->getMessage()); } }
    if (!$c) og_card_fallback($slug, $lang);
    og_card(['app' => $slug, 'lang' => $lang] + $c);
}

/** Helpers for the cards: a date in words, a count with its word, the words of the first blocks of an HTML text. */
function og_date(?string $utc, string $lang): string
{
    $ts = $utc ? strtotime($utc . ' UTC') : false;
    if (!$ts) return '';
    $m = $lang === 'it' ? ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'] : ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    $d = (int)gmdate('j', $ts) . ' ' . $m[(int)gmdate('n', $ts) - 1] . ' ' . gmdate('Y', $ts);
    return $lang === 'it' ? 'Aggiornato il ' . $d : 'Updated ' . $d;
}

function og_count(int $n, string $one, string $many, string $lang = 'it'): string
{
    return number_format($n, 0, '', $lang === 'it' ? '.' : ',') . ' ' . ($n === 1 ? $one : $many);
}

/** [['h'|'p', text], …] from blocks of HTML: headings (h1–h6) and the rest as paragraphs, without the tags. */
function og_text_of(array $html, int $max = 12): array
{
    $out = [];
    $items = [];
    foreach ($html as $h) {
        // a list: one line for each item
        if (preg_match('/<li\b/i', (string)$h)) { foreach (preg_split('/<\/li>/i', (string)$h) as $li) if (trim(strip_tags($li)) !== '') $items[] = '<p>• ' . $li . '</p>'; }
        else $items[] = (string)$h;
    }
    foreach ($items as $h) {
        $kind = preg_match('/^\s*<h[1-6]\b/i', $h) ? 'h' : 'p';
        $t = trim(html_entity_decode(strip_tags(preg_replace('/<(br|\/p|\/li|\/h[1-6]|\/div)\b[^>]*>/i', ' $0', $h)), ENT_QUOTES | ENT_HTML5, 'UTF-8'));
        $t = preg_replace('/\s+/u', ' ', $t);
        if ($t !== '') $out[] = [$kind, mb_substr($t, 0, 600)];
        if (count($out) >= $max) break;
    }
    return $out;
}

/** A description for the tags: the first words of the text, or of $fallback. */
function og_desc(array $text, string $fallback): string
{
    foreach ($text as [$k, $t]) if ($k === 'p' && mb_strlen($t) > 30) return mb_strlen($t) > 200 ? rtrim(mb_substr($t, 0, 197)) . '…' : $t;
    return $fallback;
}

/** A size in words: 1,2 MB, 340 KB. */
function og_size(int $b, string $lang): string
{
    $u = ['B', 'KB', 'MB', 'GB', 'TB'];
    $i = 0; $n = (float)$b;
    while ($n >= 1000 && $i < 4) { $n /= 1024; $i++; }
    return number_format($n, $i && $n < 10 ? 1 : 0, $lang === 'it' ? ',' : '.', $lang === 'it' ? '.' : ',') . ' ' . $u[$i];
}
