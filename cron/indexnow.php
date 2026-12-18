<?php
/**
 * SavOffice — IndexNow (https://www.indexnow.org): tells Bing, and the other engines that share IndexNow (Yandex, Seznam,
 * Naver, Yep), at once which pages of the site are new or have changed, instead of waiting for them to read the sitemap
 * again. Google does not take part: it keeps reading the sitemap (submitted in Search Console).
 *
 * Every 30 minutes through savoffice-checks.php (see README.md). It reads /sitemap.xml, compares the <lastmod> of each page
 * with what was sent last time (<storage of SavDrive>/apps/indexnow/sent.json) and sends only the pages new or changed, up
 * to 10,000 at a time (the limit of IndexNow). Nothing changed: nothing is sent. What the engines refuse is sent again at
 * the next run. The key (KEY) is public by design: the engines check it at /<KEY>.txt on the site.
 *
 *   URL:          https://www.savoffice.eu/cron/indexnow.php?key=SECRET_KEY   (?all=1: every page again)
 *   Command line: php indexnow.php [--all]  (no key needed)
 */

declare(strict_types=1);

const KEY = 'aa09398c09c58b79994ad84031312e4e';
const HOST = 'www.savoffice.eu';
const ENDPOINT = 'https://api.indexnow.org/indexnow';
const MAX_URLS = 10000;

header('Content-Type: application/json');
header('X-Robots-Tag: noindex, nofollow');

function finish_indexnow(int $status, array $body): void
{
    http_response_code($status);
    echo json_encode($body, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES) . "\n";
    exit($status === 200 ? 0 : 1);
}

if (PHP_SAPI !== 'cli') {
    $cron = is_file(__DIR__ . '/credentials.php') ? require __DIR__ . '/credentials.php' : [];
    $secret = (string)($cron['cron_key'] ?? '');
    if (strlen($secret) < 32) finish_indexnow(503, ['error' => 'cron_key is not configured']);
    if (!hash_equals($secret, (string)($_GET['key'] ?? ''))) finish_indexnow(403, ['error' => 'forbidden']);
}
$all = PHP_SAPI === 'cli' ? in_array('--all', $argv ?? [], true) : !empty($_GET['all']);

require_once __DIR__ . '/../identity/storage.php';
$dir = suite_storage_app('indexnow');
$file = $dir . '/sent.json';

/** An address of this site, asked over HTTPS: [status, body]. */
function indexnow_http(string $url, ?string $json = null): array
{
    $ch = curl_init($url);
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 60, CURLOPT_CONNECTTIMEOUT => 15, CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_USERAGENT => 'SavOffice IndexNow (+https://' . HOST . '/)']
        + ($json !== null ? [CURLOPT_POST => true, CURLOPT_POSTFIELDS => $json, CURLOPT_HTTPHEADER => ['Content-Type: application/json; charset=utf-8']] : []));
    $body = curl_exec($ch);
    $code = (int)curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    curl_close($ch);
    return [$code, is_string($body) ? $body : ''];
}

// the pages of the site and the day each one last changed, as the sitemap says
[$code, $xml] = indexnow_http('https://' . HOST . '/sitemap.xml');
if ($code !== 200 || !preg_match_all('~<url><loc>([^<]+)</loc>(?:<lastmod>([^<]+)</lastmod>)?~', $xml, $m, PREG_SET_ORDER)) finish_indexnow(500, ['ok' => false, 'error' => 'sitemap', 'status' => $code]);
$now = [];
foreach ($m as $x) {
    $u = html_entity_decode($x[1], ENT_QUOTES | ENT_XML1, 'UTF-8');
    if (parse_url($u, PHP_URL_HOST) === HOST) $now[$u] = $x[2] ?? '';
}
// what the key file must say, or the engines refuse everything
[$kc, $kb] = indexnow_http('https://' . HOST . '/' . KEY . '.txt');
if ($kc !== 200 || trim($kb) !== KEY) finish_indexnow(500, ['ok' => false, 'error' => 'key file', 'status' => $kc]);

$sent = $all ? [] : (json_decode((string)@file_get_contents($file), true) ?: []);
$todo = array_keys(array_filter($now, fn($mod, $u) => !isset($sent[$u]) || $sent[$u] !== $mod, ARRAY_FILTER_USE_BOTH));
if (!$todo) finish_indexnow(200, ['ok' => true, 'pages' => count($now), 'sent' => 0]);
$todo = array_slice($todo, 0, MAX_URLS);

[$code, $answer] = indexnow_http(ENDPOINT, json_encode(['host' => HOST, 'key' => KEY, 'keyLocation' => 'https://' . HOST . '/' . KEY . '.txt', 'urlList' => $todo], JSON_UNESCAPED_SLASHES));
// 200: taken; 202: taken, the key still to be checked by the engine. Anything else: sent again next time
if ($code !== 200 && $code !== 202) finish_indexnow(500, ['ok' => false, 'error' => 'indexnow', 'status' => $code, 'answer' => mb_substr($answer, 0, 300)]);
foreach ($todo as $u) $sent[$u] = $now[$u];
$sent = array_intersect_key($sent, $now); // pages no longer in the sitemap are forgotten
if (!is_dir($dir)) @mkdir($dir, 0775, true);
@file_put_contents($file, json_encode($sent, JSON_UNESCAPED_SLASHES), LOCK_EX);
finish_indexnow(200, ['ok' => true, 'pages' => count($now), 'sent' => count($todo), 'status' => $code]);
