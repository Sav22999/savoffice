<?php
/**
 * What a picture or a video says about itself, read from the file kept in SavDrive (the bytes are never changed: what
 * the camera wrote stays in the file, also when it is downloaded again), and where it was taken, named without asking any
 * other site.
 *
 *   exif_details($path)    the details people look for: camera, lens, exposure, date, place (GPS, altitude, direction),
 *                          author, copyright, the caption and keywords of IPTC… (only what the file has)
 *   exif_all($path)        every field the file carries, section by section (to look at: "All the details")
 *   mp4_tags($path)        the place, the camera and the program written in an MP4 / MOV (Apple and Android phones)
 *   geo_place($lat, $lon)  the nearest town (GeoNames cities5000, lib/geo/: see LICENSE-geonames.txt), its region and
 *                          its country, with the other names of the place (to search "Roma" as well as "Rome")
 *   geo_country_names($cc) the name of a country in English and Italian
 *
 * Used by SavDrive (the details of a file) and SavPhotos (lib/photos.php).
 */

declare(strict_types=1);

/** "28/10" -> 2.8; "1/120" stays a fraction where people expect one (exposure). */
function exif_num($v): ?float
{
    if (is_array($v)) $v = $v[0] ?? null;
    if ($v === null || $v === '') return null;
    $v = (string)$v;
    if (str_contains($v, '/')) {
        [$a, $b] = array_map('floatval', explode('/', $v, 2)) + [0, 0];
        return $b ? $a / $b : null;
    }
    return is_numeric($v) ? (float)$v : null;
}

/** Text written by a camera or a program: trimmed, without control characters, valid UTF-8 (or Latin-1 read again). */
function exif_text($v, int $max = 160): ?string
{
    if (is_array($v)) $v = implode(', ', array_filter(array_map(fn($x) => is_scalar($x) ? (string)$x : '', $v)));
    if (!is_scalar($v)) return null;
    $s = (string)$v;
    if (!mb_check_encoding($s, 'UTF-8')) $s = mb_convert_encoding($s, 'UTF-8', 'ISO-8859-1');
    $s = trim(preg_replace('/[\x00-\x1F\x7F]+/u', ' ', $s) ?? '');
    if ($s === '' || preg_match('/^[\s?.]+$/', $s)) return null;
    return mb_substr($s, 0, $max);
}

/** GPS degrees, minutes, seconds -> degrees. */
function exif_deg($v): ?float
{
    if (!is_array($v) || count($v) < 3) return null;
    return (exif_num($v[0]) ?? 0) + (exif_num($v[1]) ?? 0) / 60 + (exif_num($v[2]) ?? 0) / 3600;
}

/**
 * The size of a HEIC / HEIF photo as it is shown ([width, height]), read from its boxes (GD and getimagesize cannot read
 * it): the largest picture size (ispe) of the file (the others are its tiles and its small picture), turned when the photo
 * says so (irot). Null when it is not one.
 */
function heif_size(string $path): ?array
{
    $fh = @fopen($path, 'rb');
    if (!$fh) return null;
    $head = (string)fread($fh, 262144);
    fclose($fh);
    if (substr($head, 4, 4) !== 'ftyp' || !preg_match('/^(heic|heix|heim|heis|hevc|hevx|mif1|msf1|avif)$/', substr($head, 8, 4))) return null;
    // only inside the meta box (the picture data after it could hold the same letters by chance)
    for ($pos = 0, $meta = null; $pos + 8 <= strlen($head); $pos += $len) {
        $len = unpack('N', substr($head, $pos, 4))[1];
        if (substr($head, $pos + 4, 4) === 'meta') { $meta = substr($head, $pos, $len ?: strlen($head) - $pos); break; }
        if ($len < 8) return null;
    }
    if ($meta === null) return null;
    $head = $meta;
    $best = null;
    for ($at = 0; ($at = strpos($head, 'ispe', $at)) !== false; $at += 4) {
        if ($at + 16 > strlen($head)) break;
        ['w' => $w, 'h' => $h] = unpack('Nw/Nh', substr($head, $at + 8, 8));
        if ($w > 0 && $h > 0 && $w <= 100000 && $h <= 100000 && (!$best || $w * $h > $best[0] * $best[1])) $best = [$w, $h];
    }
    if (!$best) return null;
    if (($at = strpos($head, 'irot')) !== false && $at + 5 <= strlen($head) && (ord($head[$at + 4]) & 1)) $best = [$best[1], $best[0]];
    return $best;
}

/**
 * The details of a picture: width, height (as shown: turned when EXIF says so), taken (local time of the camera, with
 * seconds), offset (its time zone, when written), camera, make, model, lens, iso, f, exposure, focal, focal35, flash,
 * program, metering, wb, bias, software, artist, copyright, desc, lat, lon, alt, dir, and from IPTC title, caption,
 * keywords, city, country.
 */
function exif_details(string $path): array
{
    $out = [];
    $info = @getimagesize($path, $app);
    if ($info) [$out['width'], $out['height']] = [(int)$info[0], (int)$info[1]];
    elseif ($wh = heif_size($path)) [$out['width'], $out['height']] = $wh;
    // IPTC (APP13): what an editor wrote about the picture
    if (!empty($app['APP13']) && function_exists('iptcparse') && is_array($ip = @iptcparse($app['APP13']))) {
        $one = fn(string $k) => exif_text($ip[$k][0] ?? null, 300);
        foreach (['title' => '2#005', 'caption' => '2#120', 'city' => '2#090', 'country' => '2#101', 'artist' => '2#080', 'copyright' => '2#116'] as $k => $tag) if (($v = $one($tag)) !== null) $out[$k] = $v;
        if (!empty($ip['2#025'])) $out['keywords'] = array_values(array_slice(array_filter(array_map(fn($x) => exif_text($x, 60), $ip['2#025'])), 0, 40));
    }
    if (!function_exists('exif_read_data')) return $out;
    $x = @exif_read_data($path, null, true);
    if (!is_array($x)) return $out;
    $ex = ($x['EXIF'] ?? []) + ($x['IFD0'] ?? []);
    if (isset($out['width']) && in_array((int)($ex['Orientation'] ?? 1), [5, 6, 7, 8], true)) [$out['width'], $out['height']] = [$out['height'], $out['width']];
    foreach (['DateTimeOriginal', 'DateTimeDigitized', 'DateTime'] as $k) {
        if (!empty($ex[$k]) && preg_match('/^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):?(\d\d)?/', (string)$ex[$k], $m) && (int)$m[1] >= 1900 && (int)$m[1] <= 2100) {
            $out['taken'] = sprintf('%s-%s-%s %s:%s:%s', $m[1], $m[2], $m[3], $m[4], $m[5], $m[6] ?? '00');
            break;
        }
    }
    foreach (['OffsetTimeOriginal', 'OffsetTime', 'UndefinedTag:0x9011', 'UndefinedTag:0x9010'] as $k) if (!empty($ex[$k]) && preg_match('/^[+-]\d\d:\d\d$/', (string)$ex[$k])) { $out['offset'] = (string)$ex[$k]; break; }
    $make = exif_text($ex['Make'] ?? null, 60);
    $model = exif_text($ex['Model'] ?? null, 80);
    if ($make) $out['make'] = $make;
    if ($model) $out['model'] = $model;
    $cam = camera_name($make, $model);
    if ($cam !== '') $out['camera'] = mb_substr($cam, 0, 80);
    $lens = exif_text($ex['LensModel'] ?? $ex['UndefinedTag:0xA434'] ?? $ex['Lens'] ?? null, 100);
    if ($lens) $out['lens'] = $lens;
    $iso = $ex['ISOSpeedRatings'] ?? $ex['PhotographicSensitivity'] ?? null;
    if (is_array($iso)) $iso = $iso[0] ?? null;
    if (is_numeric($iso) && $iso > 0) $out['iso'] = (int)$iso;
    if (($f = exif_num($ex['FNumber'] ?? null)) && $f > 0 && $f < 100) $out['f'] = round($f, 1);
    if (($e = exif_num($ex['ExposureTime'] ?? null)) && $e > 0) $out['exposure'] = $e >= 1 ? rtrim(rtrim(number_format($e, 1, '.', ''), '0'), '.') : '1/' . (int)round(1 / $e);
    if (($fl = exif_num($ex['FocalLength'] ?? null)) && $fl > 0) $out['focal'] = round($fl, 1);
    if (!empty($ex['FocalLengthIn35mmFilm']) && (int)$ex['FocalLengthIn35mmFilm'] > 0) $out['focal35'] = (int)$ex['FocalLengthIn35mmFilm'];
    if (isset($ex['Flash']) && is_numeric($ex['Flash'])) $out['flash'] = ((int)$ex['Flash'] & 1) === 1;
    $prog = [1 => 'manual', 2 => 'auto', 3 => 'aperture', 4 => 'shutter', 5 => 'creative', 6 => 'action', 7 => 'portrait', 8 => 'landscape'];
    if (isset($prog[(int)($ex['ExposureProgram'] ?? 0)])) $out['program'] = $prog[(int)$ex['ExposureProgram']];
    $met = [1 => 'average', 2 => 'center', 3 => 'spot', 4 => 'multispot', 5 => 'pattern', 6 => 'partial'];
    if (isset($met[(int)($ex['MeteringMode'] ?? 0)])) $out['metering'] = $met[(int)$ex['MeteringMode']];
    if (isset($ex['WhiteBalance']) && is_numeric($ex['WhiteBalance'])) $out['wb'] = (int)$ex['WhiteBalance'] === 1 ? 'manual' : 'auto';
    if (($b = exif_num($ex['ExposureBiasValue'] ?? null)) !== null && abs($b) > 0.01 && abs($b) < 20) $out['bias'] = round($b, 1);
    foreach (['software' => 'Software', 'artist' => 'Artist', 'copyright' => 'Copyright', 'desc' => 'ImageDescription'] as $k => $tag) if (!isset($out[$k]) && ($v = exif_text($ex[$tag] ?? null, 200)) !== null) $out[$k] = $v;
    $g = $x['GPS'] ?? [];
    $lat = exif_deg($g['GPSLatitude'] ?? null);
    $lon = exif_deg($g['GPSLongitude'] ?? null);
    if ($lat !== null && $lon !== null && ($lat || $lon) && abs($lat) <= 90 && abs($lon) <= 180) {
        if (strtoupper((string)($g['GPSLatitudeRef'] ?? 'N')) === 'S') $lat = -$lat;
        if (strtoupper((string)($g['GPSLongitudeRef'] ?? 'E')) === 'W') $lon = -$lon;
        $out['lat'] = round($lat, 6);
        $out['lon'] = round($lon, 6);
        if (($a = exif_num($g['GPSAltitude'] ?? null)) !== null && abs($a) < 20000) $out['alt'] = round(((string)($g['GPSAltitudeRef'] ?? '0') === '1' || ($g['GPSAltitudeRef'] ?? '') === "\x01" ? -$a : $a), 1);
        if (($d = exif_num($g['GPSImgDirection'] ?? null)) !== null && $d >= 0 && $d <= 360) $out['dir'] = (int)round($d);
    }
    return $out;
}

/** The name of a camera from its maker and model: "NIKON CORPORATION" + "NIKON Z 6" -> "NIKON Z 6", "Apple" + "iPhone 15" -> "Apple iPhone 15". */
function camera_name(?string $make, ?string $model): string
{
    $make = trim((string)$make);
    $model = trim((string)$model);
    $first = strtok($make, ' ') ?: '';
    if ($model !== '' && $first !== '' && stripos($model, $first) === 0) return $model; // the model already names the maker
    $make = trim(preg_replace('/\b(corporation|corp\.?|co\.?,?\s*ltd\.?|ltd\.?|inc\.?|imaging|optical|company|electronics)\b/i', '', $make) ?? $make, " ,.");
    return trim($make . ' ' . $model);
}

/** Every field of the file, to look at: [[section, name, value]] (no binary data, no maker notes, no small pictures). */
function exif_all(string $path): array
{
    $rows = [];
    if (!function_exists('exif_read_data')) return $rows;
    $x = @exif_read_data($path, null, true, false);
    if (!is_array($x)) return $rows;
    foreach ($x as $sec => $fields) {
        if (!is_array($fields) || in_array($sec, ['FILE', 'THUMBNAIL', 'MAKERNOTE'], true)) continue; // FILE: the name and date of the stored copy, not of the photo
        foreach ($fields as $k => $v) {
            if (in_array($k, ['MakerNote', 'UserComment', 'ComponentsConfiguration', 'FileSource', 'SceneType', 'Thumbnail.FileType', 'Thumbnail.MimeType'], true) && $sec !== 'COMPUTED') continue;
            $s = is_array($v) ? implode(', ', array_map(fn($y) => is_scalar($y) ? (string)$y : '…', $v)) : (is_scalar($v) ? (string)$v : '');
            if ($s === '' || strlen($s) > 400 || !mb_check_encoding($s, 'UTF-8') || preg_match('/[\x00-\x08\x0E-\x1F]/', $s)) continue;
            $rows[] = [(string)$sec, (string)$k, $s];
            if (count($rows) >= 400) return $rows;
        }
    }
    return $rows;
}

/**
 * The tags of an MP4 / MOV that phones write: the place (©xyz of udta, or com.apple.quicktime.location.ISO6709 of
 * moov/meta), make, model, software. {lat, lon, alt, make, model, camera, software}
 */
function mp4_tags(string $path): array
{
    $fh = @fopen($path, 'rb');
    if (!$fh) return [];
    $size = (int)filesize($path);
    $u32 = fn(string $s) => unpack('N', $s)[1];
    $boxes = function (int $from, int $to) use ($fh, $u32): array {
        $list = [];
        for ($pos = $from, $i = 0; $pos + 8 <= $to && $i < 2000; $i++) {
            fseek($fh, $pos);
            $head = fread($fh, 8);
            if (strlen($head) < 8) break;
            $len = $u32(substr($head, 0, 4));
            $body = $pos + 8;
            if ($len === 1) { $big = unpack('N2', (string)fread($fh, 8)); $len = $big[1] * 4294967296 + $big[2]; $body = $pos + 16; } elseif ($len === 0) $len = $to - $pos;
            if ($len < 8) break;
            $list[] = [substr($head, 4, 4), $body, min($to, $pos + $len)];
            $pos += $len;
        }
        return $list;
    };
    $read = function (int $from, int $len) use ($fh): string { fseek($fh, $from); return (string)fread($fh, max(0, min($len, 65536))); };
    $out = [];
    $iso = function (string $s) use (&$out) {
        // ISO 6709: "+45.4642+009.1900+120.000/" (latitude, longitude, altitude)
        if (preg_match('/^([+-]\d+(?:\.\d+)?)([+-]\d+(?:\.\d+)?)([+-]\d+(?:\.\d+)?)?/', trim($s), $m)) {
            $la = (float)$m[1];
            $lo = (float)$m[2];
            if (abs($la) <= 90 && abs($lo) <= 180 && ($la || $lo)) {
                $out['lat'] = round($la, 6);
                $out['lon'] = round($lo, 6);
                if (isset($m[3]) && $m[3] !== '' && abs((float)$m[3]) < 20000) $out['alt'] = round((float)$m[3], 1);
            }
        }
    };
    $moov = null;
    foreach ($boxes(0, $size) as $b) if ($b[0] === 'moov') { $moov = $b; break; }
    if ($moov) {
        foreach ($boxes($moov[1], $moov[2]) as $b) {
            if ($b[0] === 'udta') {
                foreach ($boxes($b[1], $b[2]) as $c) {
                    $txt = fn() => ($d = $read($c[1], $c[2] - $c[1])) !== '' && strlen($d) > 4 ? substr($d, 4, $u32("\0\0" . substr($d, 0, 2))) : '';
                    if ($c[0] === "\xA9xyz" && !isset($out['lat'])) $iso($txt());
                    elseif ($c[0] === "\xA9mak") $out['make'] ??= exif_text($txt(), 60);
                    elseif ($c[0] === "\xA9mod") $out['model'] ??= exif_text($txt(), 80);
                    elseif ($c[0] === "\xA9swr") $out['software'] ??= exif_text($txt(), 100);
                }
            } elseif ($b[0] === 'meta') {
                // QuickTime: no version and flags before the boxes; ISO: four bytes of them
                $start = $read($b[1] + 4, 4) === 'hdlr' ? $b[1] : $b[1] + 4;
                $keys = [];
                $ilst = null;
                foreach ($boxes($start, $b[2]) as $c) {
                    if ($c[0] === 'keys') {
                        $d = $read($c[1], $c[2] - $c[1]);
                        $n = strlen($d) >= 8 ? $u32(substr($d, 4, 4)) : 0;
                        for ($p = 8, $k = 1; $k <= $n && $p + 8 <= strlen($d); $k++) {
                            $l = $u32(substr($d, $p, 4));
                            if ($l < 8) break;
                            $keys[$k] = substr($d, $p + 8, $l - 8);
                            $p += $l;
                        }
                    } elseif ($c[0] === 'ilst') $ilst = $c;
                }
                if ($ilst && $keys) {
                    foreach ($boxes($ilst[1], $ilst[2]) as $c) {
                        $key = $keys[$u32($c[0])] ?? '';
                        if ($key === '') continue;
                        foreach ($boxes($c[1], $c[2]) as $dbox) {
                            if ($dbox[0] !== 'data') continue;
                            $val = substr($read($dbox[1], $dbox[2] - $dbox[1]), 8);
                            if ($key === 'com.apple.quicktime.location.ISO6709') $iso($val);
                            elseif ($key === 'com.apple.quicktime.make') $out['make'] = exif_text($val, 60);
                            elseif ($key === 'com.apple.quicktime.model') $out['model'] = exif_text($val, 80);
                            elseif ($key === 'com.apple.quicktime.software') $out['software'] = exif_text($val, 100);
                        }
                    }
                }
            }
        }
    }
    fclose($fh);
    $out = array_filter($out, fn($v) => $v !== null);
    $cam = camera_name($out['make'] ?? null, $out['model'] ?? null);
    if ($cam !== '') $out['camera'] = mb_substr($cam, 0, 80);
    return $out;
}

// ---------------------------------------------------------------- places, without asking any other site

/** Words without accents and in lowercase ("Città" -> "citta"), as the names of lib/geo/cities.tsv are written. */
function geo_fold(string $s): string
{
    $s = mb_strtolower($s);
    if (class_exists('Normalizer')) $s = (string)preg_replace('/\p{Mn}+/u', '', (string)Normalizer::normalize($s, Normalizer::FORM_D));
    else $s = strtr($s, ['à' => 'a', 'á' => 'a', 'â' => 'a', 'ä' => 'a', 'ã' => 'a', 'å' => 'a', 'è' => 'e', 'é' => 'e', 'ê' => 'e', 'ë' => 'e', 'ì' => 'i', 'í' => 'i', 'î' => 'i', 'ï' => 'i', 'ò' => 'o', 'ó' => 'o', 'ô' => 'o', 'ö' => 'o', 'õ' => 'o', 'ù' => 'u', 'ú' => 'u', 'û' => 'u', 'ü' => 'u', 'ç' => 'c', 'ñ' => 'n', 'ß' => 'ss']);
    return trim((string)preg_replace('/[^\p{L}\p{N}]+/u', ' ', $s));
}

function geo_index(): array
{
    static $idx = null;
    return $idx ??= (array)require __DIR__ . '/geo/index.php';
}

/** The name of a country: [English, Italian] (the code itself when it is not known). */
function geo_country_names(string $cc): array
{
    return geo_index()['countries'][strtoupper($cc)] ?? [$cc, $cc];
}

/** Codes of the countries whose name (in English or Italian) is written in $text: "italia" -> ['IT']. */
function geo_countries_named(string $text): array
{
    $q = geo_fold($text);
    if ($q === '') return [];
    $out = [];
    foreach (geo_index()['countries'] as $cc => [$en, $it]) if (geo_fold($en) === $q || geo_fold($it) === $q || strtolower($cc) === $q) $out[] = $cc;
    return $out;
}

/**
 * The place of a point: {place, region, cc, km, names (other names of the town, folded)}, or [] in the middle of the sea.
 * The nearest town of the cells around the point; a large town a little further away wins over a village next door
 * only when the point is in neither.
 */
function geo_place(float $lat, float $lon): array
{
    $idx = geo_index()['cells'];
    $fh = @fopen(__DIR__ . '/geo/cities.tsv', 'rb');
    if (!$fh) return [];
    $best = null;
    $bestScore = INF;
    $la0 = (int)floor($lat);
    $lo0 = (int)floor($lon);
    $cos = max(0.05, cos(deg2rad($lat)));
    for ($dla = -1; $dla <= 1; $dla++) {
        for ($dlo = -1; $dlo <= 1; $dlo++) {
            $lo = $lo0 + $dlo;
            if ($lo >= 180) $lo -= 360;
            if ($lo < -180) $lo += 360;
            $cell = $idx[($la0 + $dla) . '|' . $lo] ?? null;
            if (!$cell) continue;
            fseek($fh, $cell[0]);
            foreach (explode("\n", (string)fread($fh, $cell[1])) as $line) {
                if ($line === '') continue;
                $c = explode("\t", $line);
                if (count($c) < 6) continue;
                $dx = ((float)$c[1] - $lon);
                if ($dx > 180) $dx -= 360;
                if ($dx < -180) $dx += 360;
                $km = sqrt((($dx * $cos) ** 2) + ((((float)$c[0]) - $lat) ** 2)) * 111.2;
                // bigger towns reach further: a point 6 km from a city of a million is in it, not in the village 4 km away
                $score = $km / (1 + log10(max(1000, (int)$c[5])) / 6 - 0.5);
                if ($score < $bestScore) { $bestScore = $score; $best = $c + ['km' => $km]; }
            }
        }
    }
    fclose($fh);
    if (!$best || $best['km'] > 60) return [];
    return ['place' => $best[2], 'region' => $best[4] !== '' ? $best[4] : null, 'cc' => $best[3], 'km' => round($best['km'], 1), 'names' => (string)($best[6] ?? '')];
}

// ---------------------------------------------------------------- RAW files of cameras

/**
 * The largest JPEG a RAW file carries inside (CR2, NEF, ARW, DNG, RAF, ORF… all keep one for the camera's own screen),
 * read from the first 64 MB: its bytes, or null. Nothing is decoded: the JPEG is found by its markers.
 */
function raw_preview(string $path): ?string
{
    $data = @file_get_contents($path, false, null, 0, 64 * 1048576);
    if (!is_string($data) || strlen($data) < 1024) return null;
    $best = null;
    $bestArea = 0;
    $len = strlen($data);
    for ($pos = 0, $tries = 0; $tries < 40 && ($pos = strpos($data, "\xFF\xD8\xFF", $pos)) !== false; $tries++) {
        // walk the segments up to the picture data (SOS), then to its end (EOI)
        $p = $pos + 2;
        $end = null;
        while ($p + 4 <= $len && $data[$p] === "\xFF") {
            $m = ord($data[$p + 1]);
            if ($m === 0xD9) { $end = $p + 2; break; }
            if ($m === 0xFF) { $p++; continue; }
            $seg = (ord($data[$p + 2]) << 8) | ord($data[$p + 3]);
            if ($seg < 2) break;
            if ($m === 0xDA) {
                $q = $p + 2 + $seg;
                while (($q = strpos($data, "\xFF", $q)) !== false && $q + 1 < $len) {
                    $n = ord($data[$q + 1]);
                    if ($n === 0xD9) { $end = $q + 2; break; }
                    $q += ($n === 0x00 || ($n >= 0xD0 && $n <= 0xD7)) ? 2 : 1;
                }
                break;
            }
            $p += 2 + $seg;
        }
        if ($end !== null && $end - $pos > 4096) {
            $jpg = substr($data, $pos, $end - $pos);
            $info = @getimagesizefromstring($jpg);
            if ($info && $info[2] === IMAGETYPE_JPEG && $info[0] * $info[1] > $bestArea) { $best = $jpg; $bestArea = $info[0] * $info[1]; }
            $pos = $end;
        } else $pos += 3;
    }
    return $best;
}

/** Every field of a RAW: its own header, or the JPEG inside it when the header gives nothing. */
function raw_exif_all(string $path): array
{
    $rows = exif_all($path);
    if (array_filter($rows, fn($r) => $r[0] !== 'COMPUTED') || ($jpg = raw_preview($path)) === null || ($tmp = tempnam(sys_get_temp_dir(), 'raw')) === false) return $rows;
    try { file_put_contents($tmp, $jpg); return exif_all($tmp); } finally { @unlink($tmp); }
}

/** The details of a RAW: its own header, or, when that says nothing, the JPEG inside it (most cameras copy them there). */
function raw_details(string $path): array
{
    $d = exif_details($path);
    if (!empty($d['taken']) || !empty($d['camera'])) return $d;
    $jpg = raw_preview($path);
    if ($jpg === null) return $d;
    $tmp = tempnam(sys_get_temp_dir(), 'raw');
    if ($tmp === false) return $d;
    try { file_put_contents($tmp, $jpg); return exif_details($tmp) + $d; } finally { @unlink($tmp); }
}

/** The JPEG inside a RAW file of SavDrive, kept next to it (<bkey>.p-raw.jpg, gone with the file): its path, or null. */
function raw_preview_file(array $n): ?string
{
    $src = blob_path((int)$n['user_id'], (string)$n['bkey']);
    $out = $src . '.p-raw.jpg';
    if (is_file($out)) return filesize($out) > 0 ? $out : null;
    if (!is_file($src)) return null;
    $jpg = raw_preview($src);
    // turned as the RAW says (the JPEG inside often has no EXIF of its own)
    if ($jpg !== null && function_exists('imagecreatefromstring') && function_exists('exif_read_data')) {
        $o = (int)(@exif_read_data($src)['Orientation'] ?? 1);
        $sz = in_array($o, [3, 6, 8], true) ? @getimagesizefromstring($jpg) : false;
        if ($sz && function_exists('gd_fits') && gd_fits($sz[0], $sz[1], 3) && ($im = @imagecreatefromstring($jpg))) {
            $im = imagerotate($im, $o === 3 ? 180 : ($o === 6 ? -90 : 90), 0);
            ob_start();
            imagejpeg($im, null, 90);
            $jpg = (string)ob_get_clean();
        }
    }
    @file_put_contents($out, $jpg ?? ''); // empty: there is none, not looked for again
    return $jpg !== null ? $out : null;
}
