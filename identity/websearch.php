<?php
/**
 * SavOffice — searching pictures and videos on the whole web with a key of one's own. The free portals of the apps
 * (Openverse, Wikimedia Commons…) need nothing; the big search engines want a key, and the key belongs to a person: who
 * wants it puts theirs in the settings of the account, once for every app of the suite.
 *
 *   brave     Brave Search API: pictures, and the videos of YouTube and Vimeo (https://api-dashboard.search.brave.com)
 *   youtube   YouTube Data API v3 of Google: videos (https://console.cloud.google.com)
 *
 * Google and Bing are not here because they give no key any more: the Bing Search APIs ended on 2025-08-11, the Custom
 * Search JSON API of Google takes no new customers and ends on 2027-01-01.
 *
 * The keys are in `search_keys`, next to the accounts, encrypted with a key that is not in the database: a file in the
 * storage folder of the suite, made the first time (websearch_secret()). They never go back to the page: only their last four
 * signs do. The searches go through the server, for the account that asked; nothing of the answers is kept (the terms of
 * Brave), so the address of a picture goes to the page signed, and only a signed one is fetched (websearch_seal()).
 *
 * Routes (identity_route() of identity.php answers them in every app):
 *   GET  auth.search           {keys: {brave: {hint}|null, youtube: …}}
 *   POST auth.search.set       {service, key}: tried on the service first
 *   POST auth.search.remove    {service}
 *   GET  auth.search.find      service, kind (image|video), q, page → {items, next}
 *   GET  auth.search.thumb     x: the small picture of a result
 *   POST auth.search.file      {x}: the picture itself (X-Small: 1 when the site gave only the small one)
 */

declare(strict_types=1);

if (!function_exists('suite_storage_drive')) require_once __DIR__ . '/storage.php';

const SEARCH_SERVICES = ['brave' => ['image', 'video'], 'youtube' => ['video']];
const SEARCH_ROUTES = ['auth.search', 'auth.search.set', 'auth.search.remove', 'auth.search.find', 'auth.search.thumb', 'auth.search.file'];
const SEARCH_BRAVE = 'https://api.search.brave.com/res/v1/';
const SEARCH_YOUTUBE = 'https://www.googleapis.com/youtube/v3/';
const SEARCH_SEAL_HOURS = 3;
const SEARCH_FILE_MAX = 25000000;

function websearch_keys_table(): string
{
    return suite_table('search_keys', (string)(credentials()['name'] ?? ''));
}

/** A query on the keys: the table is made the first time it is missing. */
function websearch_keys_q(string $sql, array $args = []): PDOStatement
{
    try {
        return ident_q($sql, $args);
    } catch (PDOException $e) {
        if ($e->getCode() !== '42S02') throw $e;
        $a = suite_accounts();
        $p = $a ? $a['prefix'] : 'sch_';
        db()->exec('CREATE TABLE IF NOT EXISTS ' . websearch_keys_table() . " (
            `user_id` INT UNSIGNED NOT NULL,
            `service` VARCHAR(12) NOT NULL,
            `sealed` VARCHAR(400) NOT NULL COMMENT 'the key, encrypted (identity/websearch.php)',
            `hint` CHAR(4) NOT NULL DEFAULT '' COMMENT 'its last four signs',
            `created_at` DATETIME NOT NULL,
            PRIMARY KEY (`user_id`, `service`),
            CONSTRAINT `fk_{$p}skey_user` FOREIGN KEY (`user_id`) REFERENCES " . t('users') . ' (`id`) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci');
        return ident_q($sql, $args);
    }
}

/** 32 bytes in a file of the storage folder (never served), made once; '' when it cannot be kept. */
function websearch_secret(): string
{
    static $s = null;
    if ($s !== null) return $s;
    if (!function_exists('sodium_crypto_secretbox')) return $s = '';
    $file = suite_storage_app('identity') . '/search.key';
    if (!is_file($file)) {
        $dir = dirname($file);
        if (!is_dir($dir)) @mkdir($dir, 0750, true);
        // written aside and linked in place: two requests at once end with the same one
        $tmp = $file . '.' . bin2hex(random_bytes(6));
        if (@file_put_contents($tmp, bin2hex(random_bytes(32))) === 64) {
            @chmod($tmp, 0600);
            if (!(function_exists('link') && @link($tmp, $file)) && !is_file($file)) @rename($tmp, $file);
        }
        if (is_file($tmp)) @unlink($tmp);
        clearstatcache(true, $file);
    }
    $hex = is_file($file) ? trim((string)@file_get_contents($file)) : '';
    if (!preg_match('/^[a-f0-9]{64}$/', $hex)) {
        error_log('SavOffice: the key of the search keys cannot be read or made (' . $file . ')');
        return $s = '';
    }
    return $s = (string)hex2bin($hex);
}

function websearch_key_get(int $uid, string $service): ?string
{
    $kept = websearch_keys_q('SELECT sealed FROM ' . websearch_keys_table() . ' WHERE user_id = ? AND service = ?', [$uid, $service])->fetchColumn();
    $raw = $kept ? base64_decode((string)$kept, true) : false;
    if (!$raw || websearch_secret() === '' || strlen($raw) <= SODIUM_CRYPTO_SECRETBOX_NONCEBYTES) return null;
    $out = sodium_crypto_secretbox_open(substr($raw, SODIUM_CRYPTO_SECRETBOX_NONCEBYTES), substr($raw, 0, SODIUM_CRYPTO_SECRETBOX_NONCEBYTES), websearch_secret());
    return $out === false ? null : $out;
}

function websearch_state(int $uid): array
{
    $out = array_fill_keys(array_keys(SEARCH_SERVICES), null);
    foreach (websearch_keys_q('SELECT service, hint FROM ' . websearch_keys_table() . ' WHERE user_id = ?', [$uid])->fetchAll() as $r) if (array_key_exists($r['service'], $out)) $out[$r['service']] = ['hint' => $r['hint']];
    return $out;
}

// ---------------------------------------------------------------- outgoing requests

/** A public address for this host, or null: the request goes to that very address, whatever the name answers a moment later. */
function websearch_public_ip(string $host): ?string
{
    $ips = filter_var($host, FILTER_VALIDATE_IP) ? [$host] : (@gethostbynamel($host) ?: []);
    foreach ($ips as $ip) if (!filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) return null;
    return $ips[0] ?? null;
}

/** [status, body] of an https address of a public server, at most $max bytes; status 0 when nothing good came. */
function websearch_http(string $url, array $headers = [], int $max = 4000000, int $timeout = 12, int $hops = 4): array
{
    for ($hop = 0; $hop <= $hops; $hop++) {
        $p = parse_url($url);
        $host = trim((string)($p['host'] ?? ''), '[]');
        if (strtolower((string)($p['scheme'] ?? '')) !== 'https' || $host === '' || !in_array($p['port'] ?? 443, [443], true) || isset($p['user'])) return [0, ''];
        $ip = websearch_public_ip($host);
        if ($ip === null) return [0, ''];
        $buf = '';
        $over = false;
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_FOLLOWLOCATION => false, CURLOPT_CONNECTTIMEOUT => 6, CURLOPT_TIMEOUT => $timeout, CURLOPT_PROTOCOLS => CURLPROTO_HTTPS, CURLOPT_ENCODING => '',
            CURLOPT_USERAGENT => 'Mozilla/5.0 (compatible; SavOffice; +https://www.savoffice.eu)', CURLOPT_HTTPHEADER => $headers,
            CURLOPT_RESOLVE => [$host . ':443:' . $ip],
            CURLOPT_WRITEFUNCTION => static function ($c, $chunk) use (&$buf, &$over, $max) {
                $buf .= $chunk;
                if (strlen($buf) <= $max) return strlen($chunk);
                $over = true;
                return 0;
            },
        ]);
        curl_exec($ch);
        $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $next = (string)curl_getinfo($ch, CURLINFO_REDIRECT_URL);
        $bad = curl_errno($ch) !== 0;
        if ($code >= 300 && $code < 400 && $next !== '') {
            $url = $next;
            $headers = []; // a key never follows to another address
            continue;
        }
        return $bad || $over ? [0, ''] : [$code, $buf];
    }
    return [0, ''];
}

/** What a service answered to a key, as one of our errors. */
function websearch_refused(string $service, int $code, array $d): string
{
    if ($service === 'brave') {
        $why = (string)($d['error']['code'] ?? '');
        if (in_array($why, ['OPTION_NOT_IN_PLAN', 'API_KEY_NOT_GRANTED'], true)) return 'search_plan';
        if ($why === 'SUBSCRIPTION_TOKEN_INVALID' || $code === 401 || $code === 403) return 'search_key';
        if ($code === 429 || $code === 402) return 'search_quota';
        return 'search_failed';
    }
    $why = [];
    foreach ((array)($d['error']['errors'] ?? []) as $e) $why[] = (string)($e['reason'] ?? '');
    foreach ((array)($d['error']['details'] ?? []) as $e) $why[] = (string)($e['reason'] ?? '');
    if (array_intersect($why, ['API_KEY_INVALID', 'keyInvalid', 'keyExpired'])) return 'search_key';
    if (array_intersect($why, ['SERVICE_DISABLED', 'accessNotConfigured'])) return 'search_off';
    if (array_intersect($why, ['quotaExceeded', 'dailyLimitExceeded', 'rateLimitExceeded', 'userRateLimitExceeded', 'RATE_LIMIT_EXCEEDED']) || $code === 429) return 'search_quota';
    if (preg_grep('/^API_KEY_.*BLOCKED$|^ip(Referer)?Blocked/', $why)) return 'search_limited';
    return $code === 401 || $code === 403 ? 'search_key' : 'search_failed';
}

/** An answer of a service as data; an error of it ends the request. */
function websearch_ask(string $service, string $key, string $path, array $args): array
{
    [$base, $head] = $service === 'brave' ? [SEARCH_BRAVE, 'X-Subscription-Token: '] : [SEARCH_YOUTUBE, 'X-goog-api-key: '];
    [$code, $raw] = websearch_http($base . $path . '?' . http_build_query($args), [$head . $key, 'Accept: application/json'], 6000000, 12, 0);
    $d = json_decode($raw, true);
    $d = is_array($d) ? $d : [];
    if ($code !== 200) ident_fail(websearch_refused($service, $code, $d), $code === 0 || $code >= 500 ? 502 : 422);
    return $d;
}

// ---------------------------------------------------------------- the results

/** The addresses of a result, signed for this account: the server fetches nothing the page made up. */
function websearch_seal(int $uid, array $urls): string
{
    $x = rtrim(strtr(base64_encode((string)json_encode([time() + SEARCH_SEAL_HOURS * 3600, ...$urls], JSON_UNESCAPED_SLASHES)), '+/', '-_'), '=');
    return $x . '.' . substr(hash_hmac('sha256', $uid . '|' . $x, websearch_secret()), 0, 32);
}

/** The addresses in a signed text, or null. */
function websearch_unseal(int $uid, string $x): ?array
{
    [$x, $sign] = array_pad(explode('.', $x, 2), 2, '');
    if (websearch_secret() === '' || !hash_equals(substr(hash_hmac('sha256', $uid . '|' . $x, websearch_secret()), 0, 32), $sign)) return null;
    $d = json_decode((string)base64_decode(strtr($x, '-_', '+/')), true);
    if (!is_array($d) || (int)array_shift($d) < time()) return null;
    return array_values(array_filter($d, 'is_string'));
}

function websearch_text($s, int $max): string
{
    return mb_substr(trim(html_entity_decode(strip_tags((string)$s), ENT_QUOTES | ENT_HTML5, 'UTF-8')), 0, $max);
}

function websearch_web(string $url): string
{
    return preg_match('~^https?://~i', $url) ? $url : '';
}

/** Pictures of Brave: one request brings them all (there are no pages). Only the ones a safe address can give. */
function websearch_brave_image(int $uid, string $key, string $q, int $page, string $lang): array
{
    $d = websearch_ask('brave', $key, 'images/search', ['q' => $q, 'count' => 100, 'safesearch' => 'strict', 'country' => 'ALL', 'search_lang' => $lang]);
    $items = [];
    foreach ((array)($d['results'] ?? []) as $r) {
        $thumb = (string)($r['thumbnail']['src'] ?? '');
        $url = (string)($r['properties']['url'] ?? '');
        if (strpos($thumb, 'https://') !== 0) continue;
        if (strpos($url, 'http://') === 0) $url = 'https://' . substr($url, 7);
        $items[] = ['title' => websearch_text($r['title'] ?? '', 160), 'site' => websearch_text($r['source'] ?? '', 80), 'page' => websearch_web((string)($r['url'] ?? '')),
            'w' => (int)($r['properties']['width'] ?? 0), 'h' => (int)($r['properties']['height'] ?? 0),
            'thumb' => websearch_seal($uid, [$thumb]), 'file' => websearch_seal($uid, array_values(array_unique(array_filter([$url, $thumb]))))];
    }
    return ['items' => $items, 'next' => null];
}

/** Videos of Brave: the ones an app can show, that is those of YouTube and Vimeo. */
function websearch_brave_video(int $uid, string $key, string $q, int $page, string $lang): array
{
    $d = websearch_ask('brave', $key, 'videos/search', ['q' => $q, 'count' => 50, 'offset' => $page - 1, 'safesearch' => 'strict', 'country' => 'ALL', 'search_lang' => $lang]);
    $items = [];
    foreach ((array)($d['results'] ?? []) as $r) {
        $url = (string)($r['url'] ?? '');
        if (preg_match('~^https://(?:www\.|m\.)?youtube\.com/(?:watch\?(?:[^#]*&)?v=|shorts/)([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])~', $url, $m)) $is = ['youtube', $m[1]];
        elseif (preg_match('~^https://(?:www\.)?vimeo\.com/(\d{6,12})(?!\d)~', $url, $m)) $is = ['vimeo', $m[1]];
        else continue;
        $thumb = (string)($r['thumbnail']['src'] ?? '');
        $items[] = ['kind' => $is[0], 'vid' => $is[1], 'title' => websearch_text($r['title'] ?? '', 160), 'site' => websearch_text(($r['video']['creator'] ?? '') ?: ($r['video']['publisher'] ?? ''), 80),
            'time' => websearch_text($r['video']['duration'] ?? '', 12), 'page' => $url, 'thumb' => strpos($thumb, 'https://') === 0 ? websearch_seal($uid, [$thumb]) : ''];
    }
    return ['items' => $items, 'next' => $page < 10 && count((array)($d['results'] ?? [])) >= 20 ? $page + 1 : null];
}

/** Videos of YouTube that can be shown outside it. */
function websearch_youtube_video(int $uid, string $key, string $q, string $page, string $lang, bool $free): array
{
    $d = websearch_ask('youtube', $key, 'search', ['part' => 'snippet', 'type' => 'video', 'q' => $q, 'maxResults' => 24, 'videoEmbeddable' => 'true', 'safeSearch' => 'strict', 'relevanceLanguage' => $lang]
        + ($free ? ['videoLicense' => 'creativeCommon'] : []) + ($page !== '' ? ['pageToken' => $page] : []));
    $items = [];
    foreach ((array)($d['items'] ?? []) as $r) {
        $id = (string)($r['id']['videoId'] ?? '');
        if (!preg_match('/^[A-Za-z0-9_-]{11}$/', $id)) continue;
        $s = (array)($r['snippet'] ?? []);
        $thumb = (string)($s['thumbnails']['medium']['url'] ?? "https://i.ytimg.com/vi/$id/mqdefault.jpg");
        $items[] = ['kind' => 'youtube', 'vid' => $id, 'title' => websearch_text($s['title'] ?? '', 160), 'site' => websearch_text($s['channelTitle'] ?? '', 80), 'time' => '', 'page' => 'https://www.youtube.com/watch?v=' . $id, 'thumb' => websearch_seal($uid, [$thumb])];
    }
    $next = (string)($d['nextPageToken'] ?? '');
    return ['items' => $items, 'next' => $next !== '' && $items ? $next : null];
}

/** The first of these addresses that gives a picture: [bytes, mime, which one], or null. */
function websearch_picture(array $urls, int $max): ?array
{
    foreach ($urls as $n => $url) {
        [$code, $raw] = websearch_http($url, ['Accept: image/webp,image/png,image/jpeg,image/gif,image/*;q=0.8'], $max, 20);
        $size = $code === 200 && $raw !== '' ? @getimagesizefromstring($raw) : false;
        if ($size && in_array($size['mime'], ['image/jpeg', 'image/png', 'image/webp', 'image/gif'], true)) return [$raw, $size['mime'], $n];
    }
    return null;
}

function websearch_send(array $pic, string $cache): void
{
    while (ob_get_level()) ob_end_clean();
    header('Content-Type: ' . $pic[1]);
    header('X-Content-Type-Options: nosniff');
    header("Content-Security-Policy: default-src 'none'");
    header('Cache-Control: ' . $cache);
    header('Content-Length: ' . strlen($pic[0]));
    echo $pic[0];
    exit;
}

function websearch_route(string $r): void
{
    $post = ($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST';
    if ($post !== in_array($r, ['auth.search.set', 'auth.search.remove', 'auth.search.file'], true)) ident_fail('bad_request', 405);

    if ($r === 'auth.search.set' || $r === 'auth.search.remove') {
        $uid = (int)(ident('writer'))()['id'];
        $service = (string)(body()['service'] ?? '');
        if (!isset(SEARCH_SERVICES[$service])) ident_fail('bad_request', 422);
        if ($r === 'auth.search.remove') {
            websearch_keys_q('DELETE FROM ' . websearch_keys_table() . ' WHERE user_id = ? AND service = ?', [$uid, $service]);
            send_json(['ok' => true, 'keys' => websearch_state($uid)]);
        }
        if (too_many_attempts('searchkey', 20, 15)) ident_fail('rate_limited', 429);
        record_attempt('searchkey');
        $key = body()['key'] ?? '';
        $key = is_string($key) ? trim($key) : '';
        if (!preg_match('/^[A-Za-z0-9_.-]{16,200}$/', $key)) ident_fail('search_key', 422);
        if (websearch_secret() === '') ident_fail('search_store', 500);
        // tried where it is used: a wrong key is found out now and not in the middle of a document
        if ($service === 'brave') websearch_ask('brave', $key, 'images/search', ['q' => 'lake', 'count' => 1, 'safesearch' => 'strict']);
        else websearch_ask('youtube', $key, 'i18nLanguages', ['part' => 'snippet']);
        $n = random_bytes(SODIUM_CRYPTO_SECRETBOX_NONCEBYTES);
        websearch_keys_q('REPLACE INTO ' . websearch_keys_table() . ' (user_id, service, sealed, hint, created_at) VALUES (?,?,?,?,?)',
            [$uid, $service, base64_encode($n . sodium_crypto_secretbox($key, $n, websearch_secret())), substr($key, -4), now_utc()]);
        send_json(['ok' => true, 'keys' => websearch_state($uid)]);
    }

    $u = current_user();
    if (!$u || $u['status'] !== 'active') ident_fail('unauthenticated', 401);
    $uid = (int)$u['id'];

    switch ($r) {
        case 'auth.search':
            send_json(['ok' => true, 'keys' => websearch_state($uid)]);

        case 'auth.search.find':
            $arg = static fn(string $k, int $max): string => is_string($_GET[$k] ?? null) ? mb_substr(trim($_GET[$k]), 0, $max) : '';
            [$service, $kind, $q, $page] = [$arg('service', 12), $arg('kind', 12), $arg('q', 100), $arg('page', 60)];
            if (!in_array($kind, SEARCH_SERVICES[$service] ?? [], true) || mb_strlen($q) < 2) ident_fail('bad_request', 422);
            if (too_many_attempts('websearch', 120, 15)) ident_fail('rate_limited', 429);
            record_attempt('websearch');
            $key = websearch_key_get($uid, $service);
            if ($key === null) ident_fail('search_none', 409);
            $lang = (ident('lang'))() === 'it' ? 'it' : 'en';
            if ($service === 'youtube') $out = websearch_youtube_video($uid, $key, $q, preg_match('/^[A-Za-z0-9_-]{1,60}$/', $page) ? $page : '', $lang, !empty($_GET['free']));
            else $out = ('websearch_brave_' . $kind)($uid, $key, $q, max(1, min(10, (int)$page)), $lang);
            send_json(['ok' => true] + $out);

        case 'auth.search.thumb':
            $urls = websearch_unseal($uid, is_string($_GET['x'] ?? null) ? $_GET['x'] : '');
            $pic = $urls ? websearch_picture($urls, 4000000) : null;
            if (!$pic) ident_fail('not_found', 404);
            websearch_send($pic, 'private, no-store');

        case 'auth.search.file':
            $x = body()['x'] ?? '';
            $urls = websearch_unseal($uid, is_string($x) ? $x : '');
            if (!$urls) ident_fail('search_old', 410);
            if (too_many_attempts('webpicture', 200, 60)) ident_fail('rate_limited', 429);
            record_attempt('webpicture');
            $pic = websearch_picture($urls, SEARCH_FILE_MAX);
            if (!$pic) ident_fail('search_picture', 502);
            if ($pic[2] > 0) header('X-Small: 1');
            websearch_send($pic, 'private, no-store');
    }
}
