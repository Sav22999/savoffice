<?php
/** /sitemap.xml: the pages of the site, in Italian and English (index.php includes it). */
header('Content-Type: application/xml; charset=utf-8');
$u = $site['url'];
$mod = '<lastmod>' . date('Y-m-d', max(filemtime(__DIR__ . '/../data/projects.php'), filemtime(__DIR__ . '/../data/strings.php'), filemtime(__DIR__ . '/../index.php'))) . '</lastmod>';
require_once __DIR__ . '/../help/lib.php';
$list = ['', 'status/', 'logos/', 'terms/', 'privacy/', 'help/'];
foreach (array_keys($apps) as $s) $list[] = "apps/$s/";
foreach (array_keys(help_apps()) as $s) if ($s !== HELP_ADMIN) $list[] = "help/$s/";
echo '<?xml version="1.0" encoding="UTF-8"?>', "\n", '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">', "\n";
foreach ($list as $r) foreach (['it', 'en'] as $l) {
    echo '  <url><loc>', $u, "/$r?lang=$l</loc>", $mod;
    foreach (['it', 'en'] as $a) echo '<xhtml:link rel="alternate" hreflang="', $a, '" href="', $u, "/$r?lang=$a\"/>";
    echo "</url>\n";
}
// every article of the help, in the languages it is written in, with the day it last changed
foreach (help_all() as $s => $slugs) {
    if ($s === HELP_ADMIN) continue;
    foreach ($slugs as $slug => $langs) foreach ($langs as $l => $a) {
        echo '  <url><loc>', $u, "/help/$s/$slug/?lang=$l</loc>", $a['updated'] ? '<lastmod>' . substr((string)$a['updated'], 0, 10) . '</lastmod>' : $mod;
        foreach (array_keys($langs) as $b) echo '<xhtml:link rel="alternate" hreflang="', $b, '" href="', $u, "/help/$s/$slug/?lang=$b\"/>";
        echo "</url>\n";
    }
}
echo "</urlset>\n";
