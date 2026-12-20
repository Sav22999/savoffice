<?php
/**
 * SavChats — the preview of a link (a banner under a message: the title, the description and the picture of the page, from
 * its Open Graph tags). Made for who writes the message, before it goes: the browser cannot read other sites (the CSP),
 * so the server reads the page once, with the network of SavPodcasts (only public addresses, every redirect checked, a
 * size limit), and gives back what it found; the preview then goes in the message, encrypted, and who gets it never opens
 * the site. Nothing is kept here.
 */

declare(strict_types=1);

if (!defined('NET_AGENT')) define('NET_AGENT', 'Mozilla/5.0 (compatible; SavChats/1.0; +https://www.savoffice.eu/savchats/; link preview)');
require_once dirname(__DIR__, 2) . '/savpodcasts/lib/net.php';

const LINK_PAGE_MAX = 2500000;  // bytes of a page read (the tags are in its head)
const LINK_IMAGE_MAX = 3000000; // bytes of its picture (made small in the browser)
const LINK_ICON_MAX = 300000;   // bytes of the icon of the site

/** Text of a tag, on one line, cut at $max characters. */
function link_plain(string $s, int $max): string
{
    $s = trim(preg_replace('/\s+/u', ' ', html_entity_decode(strip_tags($s), ENT_QUOTES | ENT_HTML5, 'UTF-8')) ?? '');
    return mb_strlen($s) > $max ? rtrim(mb_substr($s, 0, $max - 1)) . '…' : $s;
}

/** The page as UTF-8, whatever it said it was written in. */
function link_utf8(string $html, string $type): string
{
    $cs = '';
    if (preg_match('/charset=["\']?([\w-]+)/i', $type, $m)) $cs = $m[1];
    elseif (preg_match('/<meta[^>]+charset=["\']?([\w-]+)/i', substr($html, 0, 4000), $m)) $cs = $m[1];
    $cs = strtoupper($cs);
    if ($cs !== '' && $cs !== 'UTF-8' && $cs !== 'UTF8' && in_array($cs, array_map('strtoupper', mb_list_encodings()), true)) $html = (string)mb_convert_encoding($html, 'UTF-8', $cs);
    return mb_scrub($html, 'UTF-8');
}

/** ['ok', 'url' (after redirects), 'title', 'descr', 'site', 'image' and 'icon' (data: addresses, or '')], or ['ok' => false, 'error']. */
function link_preview(string $url): array
{
    $u = net_clean_url($url);
    if ($u === '' || !preg_match('#^https?://#i', trim($url))) return ['ok' => false, 'error' => 'bad_url'];
    $r = net_fetch($u, ['max' => LINK_PAGE_MAX, 'accept' => 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.3', 'headers' => ['Accept-Language: it,en;q=0.8']], 8);
    if (!$r['ok'] || !preg_match('#html|xml#', (string)($r['type'] ?? ''))) return ['ok' => false, 'error' => $r['error'] ?? 'http'];
    $html = link_utf8((string)$r['body'], (string)$r['type']);
    $head = preg_match('#^(.*?)</head>#is', $html, $m) ? $m[1] : substr($html, 0, 300000);
    $doc = new DOMDocument();
    $old = libxml_use_internal_errors(true);
    $doc->loadHTML('<?xml encoding="UTF-8"?>' . $head . '</head><body></body>', LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING);
    libxml_clear_errors(); libxml_use_internal_errors($old);
    $meta = [];
    foreach ($doc->getElementsByTagName('meta') as $t) {
        $k = strtolower(trim($t->getAttribute('property') ?: $t->getAttribute('name') ?: $t->getAttribute('itemprop')));
        $v = trim($t->getAttribute('content'));
        if ($k !== '' && $v !== '' && !isset($meta[$k])) $meta[$k] = $v;
    }
    $pick = function (array $keys) use ($meta) { foreach ($keys as $k) if (!empty($meta[$k])) return $meta[$k]; return ''; };
    $final = (string)($r['url'] ?? $u);
    $host = preg_replace('/^www\./', '', (string)parse_url($final, PHP_URL_HOST));
    $title = $pick(['og:title', 'twitter:title']);
    if ($title === '') foreach ($doc->getElementsByTagName('title') as $t) { $title = $t->textContent; break; }
    $out = [
        'ok' => true,
        'url' => $final,
        'title' => link_plain($title, 200),
        'descr' => link_plain($pick(['og:description', 'twitter:description', 'description']), 300),
        'site' => link_plain($pick(['og:site_name', 'application-name']) ?: $host, 80),
        'image' => '',
        'icon' => '',
    ];
    if ($out['title'] === '' && $out['descr'] === '') return ['ok' => false, 'error' => 'empty'];
    // the icon of the site: the largest it names (apple-touch-icon, icon with sizes), else /favicon.ico
    $icons = [];
    foreach ($doc->getElementsByTagName('link') as $t) {
        $rel = ' ' . strtolower($t->getAttribute('rel')) . ' ';
        $href = trim($t->getAttribute('href'));
        if ($href === '' || !preg_match('/ (icon|apple-touch-icon|apple-touch-icon-precomposed) /', $rel) || str_contains($rel, 'mask-icon')) continue;
        $size = preg_match('/(\d+)x\d+/', $t->getAttribute('sizes'), $sm) ? (int)$sm[1] : (str_contains($rel, 'apple-touch') ? 180 : 32);
        if ($size > 256) $size = 100; // a huge one costs more than it gives
        $icons[] = [$size, $href];
    }
    usort($icons, fn($a, $b) => $b[0] <=> $a[0]);
    $tries = array_slice(array_map(fn($x) => $x[1], $icons), 0, 2);
    $tries[] = '/favicon.ico';
    foreach ($tries as $href) {
        $iu = net_clean_url(net_resolve($final, $href));
        if ($iu === '') continue;
        $ir = net_fetch($iu, ['max' => LINK_ICON_MAX, 'accept' => 'image/png,image/svg+xml,image/x-icon,image/*;q=0.8'], 4);
        $type = strtok((string)($ir['type'] ?? ''), ';');
        if ($type === 'image/vnd.microsoft.icon') $type = 'image/x-icon';
        if ($ir['ok'] && in_array($type, ['image/png', 'image/x-icon', 'image/svg+xml', 'image/jpeg', 'image/webp', 'image/gif'], true) && strlen((string)$ir['body']) > 60) { $out['icon'] = 'data:' . $type . ';base64,' . base64_encode((string)$ir['body']); break; }
    }
    $img = $pick(['og:image:secure_url', 'og:image', 'og:image:url', 'twitter:image', 'twitter:image:src', 'image']);
    if ($img !== '') {
        $iu = net_clean_url(net_resolve($final, $img));
        if ($iu !== '') {
            $ir = net_fetch($iu, ['max' => LINK_IMAGE_MAX, 'accept' => 'image/avif,image/webp,image/png,image/jpeg,image/gif;q=0.8'], 6);
            $type = strtok((string)($ir['type'] ?? ''), ';');
            if ($ir['ok'] && in_array($type, ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'], true) && strlen((string)$ir['body']) > 100) $out['image'] = 'data:' . $type . ';base64,' . base64_encode((string)$ir['body']);
        }
    }
    return $out;
}
