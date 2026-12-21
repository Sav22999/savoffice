<?php
/**
 * SavScores — /savscores/llms.txt (https://llmstxt.org; .htaccess sends it here): the Catalogue for language models and
 * the assistants that read the web, in Markdown and in English: what it is, how its addresses work, every published
 * score with its composer and the start of its description, the composers. The scores of the external sources
 * (OpenScore) are not listed: they are not ours, only searchable.
 */

declare(strict_types=1);
require __DIR__ . '/lib/bootstrap.php';
require __DIR__ . '/lib/scores.php';
require __DIR__ . '/lib/catalog.php';

header('Content-Type: text/plain; charset=utf-8');
header('Cache-Control: public, max-age=3600');
header('X-Robots-Tag: noindex'); // for machines that read it, not a page to find in search results
$base = 'https://www.savoffice.eu/savscores/';
$one = static fn(string $s): string => trim(preg_replace('/\s+/u', ' ', $s) ?? '');
$md = static fn(string $s): string => str_replace(['[', ']'], ['(', ')'], $one($s));

echo "# SavScores Catalogue\n\n";
echo "> Free sheet music for everyone, in the public domain (CC0): every score can be looked at, played, downloaded as PDF, MusicXML, MIDI or .savsco and opened in SavScores, the free music notation app of SavOffice that works in the browser. No account is needed to read, play or download; with a free SavOffice account a score can be copied, changed, saved and published.\n\n";
echo "Addresses: the Catalogue {$base}?catalog; a search {$base}?catalog&q=WORDS (also &composer=NAME, &ins=piano|violin|flute|voice|…, &level=1|2|3); a score {$base}?c=ID; a collection {$base}?collection=ID. Add &lang=it for Italian. Scores marked «SavScores» are edited and checked by SavScores itself; the others are published by its users. The Catalogue also searches external sources (the OpenScore collections of Lieder and string quartets, CC0), shown apart and marked as external.\n\n";
try {
    if (credentials()) {
        $rows = q('SELECT pid, title, composer, era, byname, kind, about, ins, level FROM ' . t('sc_pubs') . " WHERE status = 'active' ORDER BY (kind = 'sys') DESC, composer, title LIMIT 2000")->fetchAll();
        echo "## Scores\n\n";
        $lv = [1 => 'easy', 2 => 'intermediate', 3 => 'advanced'];
        foreach ($rows as $p) {
            $about = $one((string)$p['about']);
            if (mb_strlen($about) > 220) $about = rtrim(mb_substr($about, 0, 220)) . '…';
            $bits = array_filter([$p['composer'] !== '' ? $md($p['composer']) . ($p['era'] !== '' ? ' (' . $md($p['era']) . ')' : '') : '', str_replace(',', ', ', (string)$p['ins']),
                $lv[(int)$p['level']] ?? '', $p['kind'] === 'sys' ? 'by SavScores' : 'published by ' . $md($p['byname'])]);
            echo '- [' . $md($p['title']) . "]({$base}?c={$p['pid']}): " . implode(' · ', $bits) . ($about !== '' ? '. ' . $about : '') . "\n";
        }
        echo "\n## Composers\n\n";
        foreach (q('SELECT composer, COUNT(*) n FROM ' . t('sc_pubs') . " WHERE status = 'active' AND composer <> '' GROUP BY composer ORDER BY composer LIMIT 1000")->fetchAll() as $c)
            echo '- [' . $md($c['composer']) . "]({$base}?catalog&composer=" . rawurlencode($c['composer']) . "): {$c['n']} " . ((int)$c['n'] === 1 ? 'score' : 'scores') . "\n";
        echo "\n";
    }
} catch (Throwable $err) {
    error_log('SavScores llms.txt: ' . $err->getMessage());
}
echo "## Optional\n\n";
echo "- [SavScores]({$base}): the app, to write, play and print scores\n";
echo "- [Help for SavScores](https://www.savoffice.eu/help/savscores/?lang=en): the Catalogue and everything else, step by step\n";
echo "- [Sitemap of the Catalogue]({$base}sitemap.php)\n";
echo "- [SavOffice](https://www.savoffice.eu/llms.txt): every app\n";
