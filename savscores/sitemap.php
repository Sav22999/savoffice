<?php
/**
 * SavScores — the pages of the Catalogue for search engines (robots.txt names this file): the Catalogue, the page of each
 * composer, every published score and every public collection, with the day each last changed.
 */

declare(strict_types=1);
require __DIR__ . '/lib/bootstrap.php';
require __DIR__ . '/lib/scores.php';
require __DIR__ . '/lib/catalog.php';

header('Content-Type: application/xml; charset=utf-8');
header('Cache-Control: public, max-age=3600');
$base = 'https://www.savoffice.eu/savscores/';
$e = static fn(string $s): string => htmlspecialchars($s, ENT_QUOTES | ENT_XML1, 'UTF-8');
$url = static fn(string $loc, ?string $day = null): string => '  <url><loc>' . $e($loc) . '</loc>' . ($day ? '<lastmod>' . substr($day, 0, 10) . '</lastmod>' : '') . "</url>\n";
echo '<?xml version="1.0" encoding="UTF-8"?>', "\n", '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', "\n";
try {
    if (credentials()) {
        $last = (string)q('SELECT MAX(updated_at) FROM ' . t('sc_pubs') . " WHERE status = 'active'")->fetchColumn();
        echo $url($base . '?catalog', $last ?: null);
        foreach (q('SELECT composer, MAX(updated_at) d FROM ' . t('sc_pubs') . " WHERE status = 'active' AND composer <> '' GROUP BY composer")->fetchAll() as $c) echo $url($base . '?catalog&composer=' . rawurlencode($c['composer']), $c['d']);
        foreach (q('SELECT pid, updated_at FROM ' . t('sc_pubs') . " WHERE status = 'active' ORDER BY id LIMIT 45000")->fetchAll() as $p) echo $url($base . '?c=' . $p['pid'], $p['updated_at']);
        foreach (q('SELECT cid, updated_at FROM ' . t('sc_cols') . " WHERE public = 1 AND status = 'active' ORDER BY id LIMIT 4000")->fetchAll() as $c) echo $url($base . '?collection=' . $c['cid'], $c['updated_at']);
    }
} catch (Throwable $err) {
    error_log('SavScores sitemap: ' . $err->getMessage());
}
echo "</urlset>\n";
