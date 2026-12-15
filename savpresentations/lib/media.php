<?php
/**
 * SavPresentations — pictures (uploaded or imported), uploaded videos and the search of free images and videos.
 *
 * Pictures are re-encoded with GD (metadata such as the place of a photo is lost on purpose), kept as files in the
 * storage folder (never reachable from the browser) and served by their random id: api/?r=media&id=…
 * Videos arrive in pieces, are kept as they are and served with ranges. While one is arriving its mime is "upload".
 * Searches go through the server: the portals never see who is searching. Imports only accept results of a recent
 * search (or a YouTube/Vimeo poster), never an address chosen by the browser.
 */

declare(strict_types=1);

const MAX_SIDE = 2400;

function media_path(string $id): string
{
    // in the storage folder of SavDrive (../identity/storage.php); a file still in savpresentations/storage moves there now
    return suite_storage_file((string)config_value('storage'), (string)config_value('storage_legacy', ''), substr($id, 0, 2) . '/' . $id . '.bin');
}

function media_used(int $userId): int
{
    $st = db()->prepare('SELECT COALESCE(SUM(bytes), 0) FROM ' . t('media') . ' WHERE user_id = ?');
    $st->execute([$userId]);
    return (int)$st->fetchColumn();
}

function media_out(array $m): array
{
    return ['id' => $m['id'], 'src' => 'm:' . $m['id'], 'video' => strpos($m['mime'], 'video/') === 0, 'poster' => $m['poster'] ? 'm:' . $m['poster'] : '', 'w' => (int)$m['width'], 'h' => (int)$m['height'], 'bytes' => (int)$m['bytes'], 'name' => $m['name'], 'credit' => $m['credit']];
}

/** Checks, re-encodes and stores the bytes of a picture. */
function store_picture(int $userId, string $bytes, string $name, string $credit = ''): array
{
    $size = @getimagesizefromstring($bytes);
    $types = [IMAGETYPE_JPEG => 'image/jpeg', IMAGETYPE_PNG => 'image/png', IMAGETYPE_WEBP => 'image/webp', IMAGETYPE_GIF => 'image/gif'];
    if (!$size || !isset($types[$size[2]])) fail('image_type', 422);
    [$w, $h] = $size;
    if ($w < 1 || $h < 1 || $w * $h > 50000000) fail('image_big', 413);
    $mime = $types[$size[2]];
    if ($mime !== 'image/gif' && function_exists('imagecreatefromstring')) {
        @ini_set('memory_limit', '384M');
        $im = @imagecreatefromstring($bytes);
        if (!$im) fail('image_type', 422);
        if ($mime === 'image/jpeg' && function_exists('exif_read_data')) {
            $ex = @exif_read_data('data://image/jpeg;base64,' . base64_encode(substr($bytes, 0, 131072)));
            $rot = [3 => 180, 6 => -90, 8 => 90][(int)($ex['Orientation'] ?? 1)] ?? 0;
            if ($rot) $im = imagerotate($im, $rot, 0);
        }
        $w = imagesx($im);
        $h = imagesy($im);
        $k = min(1, MAX_SIDE / max($w, $h));
        if ($k < 1) {
            $nw = max(1, (int)round($w * $k));
            $nh = max(1, (int)round($h * $k));
            $out = imagecreatetruecolor($nw, $nh);
            imagealphablending($out, false);
            imagesavealpha($out, true);
            imagecopyresampled($out, $im, 0, 0, 0, 0, $nw, $nh, $w, $h);
            $im = $out;
            [$w, $h] = [$nw, $nh];
        }
        ob_start();
        if ($mime === 'image/jpeg') imagejpeg($im, null, 86);
        else {
            if (!imageistruecolor($im)) imagepalettetotruecolor($im);
            imagealphablending($im, false);
            imagesavealpha($im, true);
            if ($mime === 'image/webp' && function_exists('imagewebp')) imagewebp($im, null, 86);
            else {
                $mime = 'image/png';
                imagepng($im, null, 7);
            }
        }
        $bytes = (string)ob_get_clean();
    }
    if (strlen($bytes) > MAX_IMAGE_BYTES) fail('image_big', 413);
    if (function_exists('space_allows_id') ? !space_allows_id($userId, strlen($bytes)) : media_used($userId) + strlen($bytes) > (int)config_value('quota')) fail('quota', 413); // the space of SavOffice
    $id = bin2hex(random_bytes(16));
    $file = media_path($id);
    if (!is_dir(dirname($file)) && !@mkdir(dirname($file), 0755, true) && !is_dir(dirname($file))) throw new RuntimeException('storage folder not writable');
    if (@file_put_contents($file, $bytes) !== strlen($bytes)) throw new RuntimeException('storage folder not writable');
    db()->prepare('INSERT INTO ' . t('media') . ' (id, user_id, mime, width, height, bytes, name, credit, created_at) VALUES (?,?,?,?,?,?,?,?,?)')
        ->execute([$id, $userId, $mime, $w, $h, strlen($bytes), mb_substr($name, 0, 120), mb_substr($credit, 0, 300), now_utc()]);
    return ['id' => $id, 'src' => 'm:' . $id, 'w' => $w, 'h' => $h, 'bytes' => strlen($bytes), 'name' => $name, 'credit' => $credit];
}

function serve_media(string $id): void
{
    $m = null;
    if (preg_match('/^[a-f0-9]{32}$/', $id)) {
        $st = db()->prepare('SELECT m.mime, m.bytes FROM ' . t('media') . ' m JOIN ' . t('users') . ' u ON u.id = m.user_id WHERE m.id = ? AND u.status = \'active\'');
        $st->execute([$id]);
        $m = $st->fetch();
    }
    if (!$m || !is_file(media_path($id))) {
        http_response_code(404);
        exit;
    }
    if ($m['mime'] === 'upload') {
        http_response_code(404);
        exit;
    }
    header('Content-Type: ' . $m['mime']);
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: private, max-age=31536000, immutable');
    header("Content-Security-Policy: default-src 'none'");
    $size = (int)filesize(media_path($id));
    [$from, $to] = [0, $size - 1];
    if (strpos($m['mime'], 'video/') === 0) {
        // players ask for the part they need
        header('Accept-Ranges: bytes');
        if (preg_match('/^bytes=(\d*)-(\d*)$/', (string)($_SERVER['HTTP_RANGE'] ?? ''), $x) && $x[1] . $x[2] !== '') {
            if ($x[1] === '') $from = max(0, $size - (int)$x[2]);
            else {
                $from = (int)$x[1];
                if ($x[2] !== '') $to = min($to, (int)$x[2]);
            }
            if ($from > $to) {
                http_response_code(416);
                header("Content-Range: bytes */$size");
                exit;
            }
            http_response_code(206);
            header("Content-Range: bytes $from-$to/$size");
        }
    }
    header('Content-Length: ' . ($to - $from + 1));
    while (ob_get_level()) ob_end_clean();
    @set_time_limit(0);
    $f = fopen(media_path($id), 'rb');
    fseek($f, $from);
    for ($left = $to - $from + 1; $left > 0 && !connection_aborted(); $left -= strlen($buf)) {
        $buf = (string)fread($f, min(262144, $left));
        if ($buf === '') break;
        echo $buf;
        flush();
    }
    exit;
}

/** A video that is about to arrive: its place is booked at once, so the space of a person cannot be exceeded. */
function video_begin(int $userId, string $name, int $size): array
{
    if ($size < 1 || $size > MAX_VIDEO_BYTES) fail('video_big', 413);
    // what was left half way yesterday goes
    $st = db()->prepare('SELECT id FROM ' . t('media') . " WHERE user_id = ? AND mime = 'upload' AND created_at < ?");
    $st->execute([$userId, gmdate('Y-m-d H:i:s', time() - 86400)]);
    foreach ($st->fetchAll(PDO::FETCH_COLUMN) as $old) video_drop($userId, (string)$old);
    if (function_exists('space_allows_id') ? !space_allows_id($userId, $size) : media_used($userId) + $size > (int)config_value('quota')) fail('quota', 413); // the space of SavOffice
    $id = bin2hex(random_bytes(16));
    $dir = dirname(media_path($id));
    if (!is_dir($dir) && !@mkdir($dir, 0755, true) && !is_dir($dir)) throw new RuntimeException('storage folder not writable');
    db()->prepare('INSERT INTO ' . t('media') . " (id, user_id, mime, width, height, bytes, name, credit, created_at) VALUES (?,?,'upload',0,0,?,?,'',?)")->execute([$id, $userId, $size, mb_substr($name, 0, 120), now_utc()]);
    return ['id' => $id, 'piece' => VIDEO_PIECE];
}

function video_row(int $userId, string $id): array
{
    if (!preg_match('/^[a-f0-9]{32}$/', $id)) fail('not_found', 404);
    $st = db()->prepare('SELECT * FROM ' . t('media') . " WHERE id = ? AND user_id = ? AND mime = 'upload'");
    $st->execute([$id, $userId]);
    $m = $st->fetch();
    if (!$m) fail('not_found', 404);
    return $m;
}

/** One piece; answers with how much has arrived, so a piece sent twice does no harm. */
function video_piece(array $m, int $from, string $bytes): int
{
    $f = fopen(media_path($m['id']), 'c+b');
    if (!$f || !flock($f, LOCK_EX)) throw new RuntimeException('storage folder not writable');
    $have = (int)fstat($f)['size'];
    if ($from === $have && $bytes !== '' && $have + strlen($bytes) <= (int)$m['bytes']) {
        fseek($f, 0, SEEK_END);
        if (fwrite($f, $bytes) !== strlen($bytes)) throw new RuntimeException('storage full');
        $have += strlen($bytes);
    }
    fclose($f);
    return $have;
}

/** Everything has arrived: is it really a video? */
function video_end(int $userId, array $m, int $w, int $h, string $poster): array
{
    $file = media_path($m['id']);
    $head = is_file($file) ? (string)file_get_contents($file, false, null, 0, 64) : '';
    $mime = substr($head, 4, 4) === 'ftyp' ? (substr($head, 8, 4) === 'qt  ' ? 'video/quicktime' : 'video/mp4') : (strncmp($head, "\x1A\x45\xDF\xA3", 4) === 0 ? 'video/webm' : (strncmp($head, 'OggS', 4) === 0 ? 'video/ogg' : ''));
    if ($mime === '' || filesize($file) !== (int)$m['bytes']) {
        video_drop($userId, $m['id']);
        fail('video_type', 422);
    }
    $st = db()->prepare('SELECT id FROM ' . t('media') . ' WHERE id = ? AND user_id = ?');
    $st->execute([substr($poster, 2), $userId]);
    $p = (string)$st->fetchColumn();
    db()->prepare('UPDATE ' . t('media') . ' SET mime = ?, width = ?, height = ?, poster = ? WHERE id = ?')->execute([$mime, max(1, min(8000, $w)), max(1, min(8000, $h)), $p, $m['id']]);
    $st = db()->prepare('SELECT * FROM ' . t('media') . ' WHERE id = ?');
    $st->execute([$m['id']]);
    return media_out($st->fetch());
}

function video_drop(int $userId, string $id): void
{
    $st = db()->prepare('DELETE FROM ' . t('media') . " WHERE id = ? AND user_id = ? AND mime = 'upload'");
    $st->execute([$id, $userId]);
    if ($st->rowCount()) delete_media_files([$id]);
}

function delete_media_files(array $ids): void
{
    foreach ($ids as $id) if (preg_match('/^[a-f0-9]{32}$/', (string)$id)) @unlink(media_path((string)$id));
}

// ---------------------------------------------------------------- outgoing requests

function public_host(string $host): bool
{
    $ips = filter_var($host, FILTER_VALIDATE_IP) ? [$host] : (@gethostbynamel($host) ?: []);
    if (!$ips) return false;
    foreach ($ips as $ip) if (!filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) return false;
    return true;
}

/** Downloads an https address of a public server (redirects checked one by one), at most $max bytes. */
function http_get(string $url, int $max = 3000000, array $headers = [], int $timeout = 12): ?string
{
    for ($hop = 0; $hop < 4; $hop++) {
        $p = parse_url($url);
        if (($p['scheme'] ?? '') !== 'https' || empty($p['host']) || !public_host((string)$p['host'])) return null;
        $buf = '';
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_FOLLOWLOCATION => false, CURLOPT_CONNECTTIMEOUT => 6, CURLOPT_TIMEOUT => $timeout, CURLOPT_USERAGENT => (string)config_value('user_agent'),
            CURLOPT_HTTPHEADER => $headers, CURLOPT_PROTOCOLS => CURLPROTO_HTTPS, CURLOPT_ENCODING => '',
            CURLOPT_WRITEFUNCTION => function ($c, $chunk) use (&$buf, $max) {
                $buf .= $chunk;
                return strlen($buf) > $max ? 0 : strlen($chunk);
            },
        ]);
        $ok = curl_exec($ch);
        $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $next = (string)curl_getinfo($ch, CURLINFO_REDIRECT_URL);
        if ($code >= 300 && $code < 400 && $next !== '') {
            $url = $next;
            continue;
        }
        return $ok && $code === 200 ? $buf : null;
    }
    return null;
}

function http_json(string $url, array $headers = []): ?array
{
    $raw = http_get($url, 4000000, $headers);
    $d = $raw ? json_decode($raw, true) : null;
    return is_array($d) ? $d : null;
}

// ---------------------------------------------------------------- search

function search_sources(): array
{
    $out = ['image' => ['openverse', 'wikimedia'], 'video' => ['wikimedia']];
    if (config_value('pexels_key')) {
        array_unshift($out['image'], 'pexels');
        array_unshift($out['video'], 'pexels');
    }
    if (config_value('pixabay_key')) {
        $out['image'][] = 'pixabay';
        $out['video'][] = 'pixabay';
    }
    return $out;
}

function plain(string $html, int $max = 120): string
{
    return mb_substr(trim(html_entity_decode(strip_tags($html), ENT_QUOTES, 'UTF-8')), 0, $max);
}

/** $free: only what can be used without naming the author (CC0, public domain, Pexels and Pixabay licences). */
function search_media(string $kind, string $source, string $q, int $page, bool $free): ?array
{
    $sources = search_sources()[$kind] ?? [];
    if (!in_array($source, $sources, true)) fail('bad_request', 422);
    $key = hash('sha256', implode('|', ['v2', $kind, $source, mb_strtolower($q), $page, (int)$free]));
    $st = db()->prepare('SELECT v FROM ' . t('cache') . ' WHERE k = ? AND expires_at > ?');
    $st->execute([$key, now_utc()]);
    $hit = $st->fetchColumn();
    if ($hit !== false) $items = json_decode((string)$hit, true);
    else {
        $fn = 'search_' . $source;
        $items = $fn($kind, $q, $page, $free);
        if ($items === null) return null;
        db()->prepare('REPLACE INTO ' . t('cache') . ' (k, v, expires_at) VALUES (?,?,?)')->execute([$key, json_out($items), gmdate('Y-m-d H:i:s', time() + 43200)]);
        if (random_int(1, 50) === 1) db()->prepare('DELETE FROM ' . t('cache') . ' WHERE expires_at < ?')->execute([now_utc()]);
    }
    return ['key' => $key, 'items' => $items];
}

function search_openverse(string $kind, string $q, int $page, bool $free): ?array
{
    $d = http_json('https://api.openverse.org/v1/images/?' . http_build_query(['q' => $q, 'page' => $page, 'page_size' => 20, 'license' => $free ? 'cc0,pdm' : 'cc0,pdm,by,by-sa', 'mature' => 'false']));
    if (!$d || !isset($d['results'])) return null;
    $out = [];
    foreach ($d['results'] as $r) {
        if (empty($r['url']) || empty($r['thumbnail'])) continue;
        $lic = strtoupper((string)$r['license']);
        $needs = !in_array($lic, ['CC0', 'PDM'], true);
        $out[] = ['title' => plain((string)($r['title'] ?? '')), 'author' => plain((string)($r['creator'] ?? ''), 80), 'license' => $lic === 'PDM' ? 'Public domain' : ($lic === 'CC0' ? 'CC0' : 'CC ' . $lic . ' ' . ($r['license_version'] ?? '')),
            'needsCredit' => $needs, 'page' => (string)($r['foreign_landing_url'] ?? ''), 'thumb' => (string)$r['thumbnail'], 'url' => (string)$r['url'], 'w' => (int)($r['width'] ?? 0), 'h' => (int)($r['height'] ?? 0)];
    }
    return $out;
}

function search_wikimedia(string $kind, string $q, int $page, bool $free): ?array
{
    $isVideo = $kind === 'video';
    $prop = $isVideo ? 'videoinfo' : 'imageinfo';
    $pre = $isVideo ? 'vi' : 'ii';
    $lic = $free ? ' haswbstatement:P6216=Q19652|P6216=Q88088423|P275=Q6938433' : ''; // public domain, dedicated to it, CC0
    $d = http_json('https://commons.wikimedia.org/w/api.php?' . http_build_query([
            'action' => 'query', 'format' => 'json', 'formatversion' => 2, 'generator' => 'search', 'gsrnamespace' => 6, 'gsrlimit' => 24, 'gsroffset' => ($page - 1) * 24,
            'gsrsearch' => $q . ' filetype:' . ($isVideo ? 'video' : 'bitmap') . $lic, 'prop' => $prop, $pre . 'prop' => 'url|size|mime|extmetadata' . ($isVideo ? '|derivatives' : ''), $pre . 'urlwidth' => 400,
            $pre . 'extmetadatafilter' => 'LicenseShortName|Artist|ImageDescription|AttributionRequired',
        ]));
    if (!$d) return null;
    $pages = $d['query']['pages'] ?? [];
    usort($pages, fn($a, $b) => ($a['index'] ?? 0) <=> ($b['index'] ?? 0));
    $out = [];
    foreach ($pages as $p) {
        $i = $p[$prop][0] ?? null;
        if (!$i || empty($i['thumburl'])) continue;
        $x = $i['extmetadata'] ?? [];
        $name = plain((string)($x['LicenseShortName']['value'] ?? ''), 40);
        $isFree = (bool)preg_match('/^(cc0|public domain|pd)/i', $name);
        if ($name === '' || ($free && !$isFree) || preg_match('/\b(nc|nd)\b/i', $name)) continue;
        $item = ['title' => preg_replace('/^File:|\.[a-z0-9]+$/i', '', (string)$p['title']), 'author' => plain((string)($x['Artist']['value'] ?? ''), 80), 'license' => $name, 'needsCredit' => !$isFree,
            'page' => (string)($i['descriptionurl'] ?? ''), 'thumb' => (string)$i['thumburl'], 'w' => (int)$i['width'], 'h' => (int)$i['height']];
        if ($isVideo) {
            // a light version every browser can play (the originals can be huge)
            $best = null;
            foreach ($i['derivatives'] ?? [] as $v) {
                if (empty($v['src']) || (int)($v['height'] ?? 0) < 200 || (int)($v['height'] ?? 0) > 1100) continue;
                if (!preg_match('~^video/(mp4|webm)~', (string)($v['type'] ?? ''))) continue;
                if (!$best || (int)$v['height'] > (int)$best['height']) $best = $v;
            }
            $url = $best['src'] ?? (preg_match('~^video/(mp4|webm)~', (string)$i['mime']) ? $i['url'] : '');
            if ($url === '') continue;
            $item['video'] = strpos($url, '//') === 0 ? 'https:' . $url : $url;
            $item['url'] = $item['thumb'];
        } else {
            if (!in_array($i['mime'], ['image/jpeg', 'image/png', 'image/webp'], true)) continue;
            // originals can weigh tens of MB: Commons draws a 1920 px copy
            $item['url'] = $i['width'] > 1920 ? preg_replace('~/\d+px-~', '/1920px-', (string)$i['thumburl']) : (string)$i['url'];
        }
        $out[] = $item;
    }
    return $out;
}

function search_pexels(string $kind, string $q, int $page, bool $free): ?array
{
    $base = $kind === 'video' ? 'https://api.pexels.com/videos/search?' : 'https://api.pexels.com/v1/search?';
    $d = http_json($base . http_build_query(['query' => $q, 'page' => $page, 'per_page' => 24]), ['Authorization: ' . config_value('pexels_key')]);
    if (!$d) return null;
    $out = [];
    foreach ($kind === 'video' ? ($d['videos'] ?? []) : ($d['photos'] ?? []) as $r) {
        $item = ['title' => plain((string)($r['alt'] ?? '')), 'author' => plain((string)($r['photographer'] ?? $r['user']['name'] ?? ''), 80), 'license' => 'Pexels', 'needsCredit' => false, 'page' => (string)$r['url'], 'w' => (int)$r['width'], 'h' => (int)$r['height']];
        if ($kind === 'video') {
            $best = null;
            foreach ($r['video_files'] ?? [] as $f) if (($f['file_type'] ?? '') === 'video/mp4' && (int)$f['height'] <= 1100 && (!$best || (int)$f['height'] > (int)$best['height'])) $best = $f;
            if (!$best) continue;
            $item += ['thumb' => (string)$r['image'], 'url' => (string)$r['image'], 'video' => (string)$best['link']];
        } else $item += ['thumb' => (string)$r['src']['medium'], 'url' => (string)$r['src']['large2x']];
        $out[] = $item;
    }
    return $out;
}

function search_pixabay(string $kind, string $q, int $page, bool $free): ?array
{
    $d = http_json('https://pixabay.com/api/' . ($kind === 'video' ? 'videos/' : '') . '?' . http_build_query(['key' => config_value('pixabay_key'), 'q' => mb_substr($q, 0, 90), 'page' => $page, 'per_page' => 24, 'safesearch' => 'true']));
    if (!$d) return null;
    $out = [];
    foreach ($d['hits'] ?? [] as $r) {
        $item = ['title' => plain((string)($r['tags'] ?? '')), 'author' => plain((string)($r['user'] ?? ''), 80), 'license' => 'Pixabay', 'needsCredit' => false, 'page' => (string)$r['pageURL']];
        if ($kind === 'video') {
            $v = $r['videos']['medium'] ?? null;
            if (empty($v['url']) || empty($v['thumbnail'])) continue;
            $item += ['thumb' => (string)$v['thumbnail'], 'url' => (string)$v['thumbnail'], 'video' => (string)$v['url'], 'w' => (int)$v['width'], 'h' => (int)$v['height']];
        } else $item += ['thumb' => (string)$r['webformatURL'], 'url' => (string)$r['largeImageURL'], 'w' => (int)$r['imageWidth'], 'h' => (int)$r['imageHeight']];
        $out[] = $item;
    }
    return $out;
}

/** What the browser needs of a result: the addresses to download stay on the server. */
function search_public(array $res): array
{
    return ['key' => $res['key'], 'items' => array_map(fn($i, $n) => ['n' => $n, 'title' => $i['title'], 'author' => $i['author'], 'license' => $i['license'], 'needsCredit' => $i['needsCredit'], 'page' => $i['page'], 'w' => $i['w'], 'h' => $i['h'], 'video' => $i['video'] ?? null], $res['items'], array_keys($res['items']))];
}

function search_item(string $key, int $n): ?array
{
    if (!preg_match('/^[a-f0-9]{64}$/', $key)) return null;
    $st = db()->prepare('SELECT v FROM ' . t('cache') . ' WHERE k = ?');
    $st->execute([$key]);
    $items = json_decode((string)$st->fetchColumn(), true);
    return is_array($items) ? ($items[$n] ?? null) : null;
}


// ------------------------------------------------------------------ typefaces from file

/** Kept as files next to the pictures (storage/fonts), served by id to whoever opens a presentation that uses them. */
function font_path(string $id): string
{
    return suite_storage_file((string)config_value('storage'), (string)config_value('storage_legacy', ''), 'fonts/' . $id . '.bin');
}

function serve_font(string $id): void
{
    $f = null;
    if (preg_match('/^[a-f0-9]{24}$/', $id)) {
        $st = db()->prepare('SELECT mime FROM ' . t('fonts') . ' WHERE id = ?');
        $st->execute([$id]);
        $f = $st->fetch();
    }
    if (!$f || !is_file(font_path($id))) {
        http_response_code(404);
        exit;
    }
    header('Content-Type: ' . $f['mime']);
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: public, max-age=31536000, immutable');
    header("Content-Security-Policy: default-src 'none'");
    readfile(font_path($id));
    exit;
}

/** TrueType, OpenType, WOFF or WOFF2, 5 MB at most, 30 per account. */
function store_font(int $userId, string $bin, string $name): array
{
    $name = mb_substr(trim((string)preg_replace('/\s+/', ' ', (string)preg_replace('/[^A-Za-z0-9 \-]/', '', $name))), 0, 60);
    if ($name === '' || !preg_match('/^[A-Za-z0-9]/', $name)) fail('font_name', 422);
    if (strlen($bin) > MAX_FONT_BYTES) fail('font_big', 413);
    $mime = ["\x00\x01\x00\x00" => 'font/ttf', 'true' => 'font/ttf', 'OTTO' => 'font/otf', 'wOFF' => 'font/woff', 'wOF2' => 'font/woff2'][substr($bin, 0, 4)] ?? '';
    if ($mime === '' || strlen($bin) < 1000) fail('font_invalid', 422);
    $st = db()->prepare('SELECT COUNT(*) FROM ' . t('fonts') . ' WHERE user_id = ?');
    $st->execute([$userId]);
    if ((int)$st->fetchColumn() >= MAX_USER_FONTS) fail('font_many', 422);
    $id = bin2hex(random_bytes(12));
    $file = font_path($id);
    if (!is_dir(dirname($file)) && !@mkdir(dirname($file), 0755, true) && !is_dir(dirname($file))) throw new RuntimeException('storage folder not writable');
    if (file_put_contents($file, $bin) !== strlen($bin)) throw new RuntimeException('storage folder not writable');
    db()->prepare('INSERT INTO ' . t('fonts') . ' (id, user_id, name, mime, bytes, created_at) VALUES (?,?,?,?,?,?)')->execute([$id, $userId, $name, $mime, strlen($bin), now_utc()]);
    return ['id' => $id, 'name' => $name, 'bytes' => strlen($bin)];
}
