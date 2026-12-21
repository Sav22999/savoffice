<?php
/**
 * /llms.txt and /llms-full.txt (https://llmstxt.org): what SavOffice is and every app, in Markdown, for language models and
 * the assistants that read the web. Written from data/projects.php, so a new app shows up here by itself.
 * $full: false = one line per app, true = descriptions, features and facts too. In English (the site is also Italian).
 */
header('Content-Type: text/plain; charset=utf-8');
header('X-Robots-Tag: noindex'); // for machines that read it, not a page to find in search results
require_once __DIR__ . '/../include/lib.php';
if ($lang !== 'en') $strings = (require __DIR__ . '/../data/strings.php')['en'];
$t = $strings;
$u = $site['url'];
$suite = $projects;
ksort($suite);
$page = fn(string $s, array $p): string => "$u/apps/$s/?lang=en";
$open = fn(array $p): string => $p['url'] === '' ? '' : (is_external($p['url']) ? $p['url'] : $u . $p['url']);

/** One app: a line, or (full) a section with everything its page says. */
require_once __DIR__ . '/../help/lib.php';
/** The articles of the help, in English (or in Italian when there is no English): [app => [slug => article]]. */
$guides = [];
foreach (help_all() as $s => $slugs) if ($s !== HELP_ADMIN) foreach ($slugs as $slug => $langs) $guides[$s][$slug] = $langs['en'] ?? reset($langs);
$item = function (string $s, array $p) use ($full, $t, $page, $open, $site, $u, $guides): string {
    [$tag, $desc, $features] = $p['en'];
    if (!$full) return "- [{$p['name']}]({$page($s, $p)}): $tag " . $desc . ($open($p) ? " Open it at {$open($p)}" : '') . "\n";
    $facts = [
        'Status' => $t['levels'][$p['level']] . ' (' . $t['level_text'][$p['level']] . ')',
        'Account' => $t['account'][$p['account']],
        'Works offline' => $p['offline'] ? 'yes' : 'no',
        'Languages' => implode(', ', array_map(fn($l) => $t['lang_names'][$l] ?? $l, $p['langs'])),
        'Android' => $p['play'] ? 'https://play.google.com/store/apps/details?id=' . $p['play'] : 'no',
        'Price' => 'free, no adverts',
        'Open it' => $open($p) ?: 'not yet',
        'Page' => $page($s, $p),
        'Source code' => source_url($p, $site) ?: 'not published yet',
        'Help' => isset($guides[$s]) ? "$u/help/$s/?lang=en" : '',
        'Privacy' => $open($p) && $p['privacy'] ? $open($p) . $p['privacy'] : '',
    ];
    $o = "### {$p['name']}\n\n$tag $desc\n\n";
    foreach ($features as $f) $o .= "- $f\n";
    $o .= "\n";
    foreach (array_filter($facts) as $k => $v) $o .= "- $k: $v\n";
    if (!empty($guides[$s])) {
        $o .= "\nHelp articles:\n\n";
        foreach ($guides[$s] as $slug => $a) $o .= "- [{$a['title']}]($u/help/$s/$slug/?lang={$a['lang']})" . ($a['summary'] !== '' ? ": {$a['summary']}" : '') . "\n";
    }
    return $o . "\n";
};

echo "# SavOffice\n\n";
echo "> SavOffice (www.savoffice.eu) is a free, open office of your own by Saverio Morelli: " . count($suite) . " apps that work together (" . implode(', ', array_map(fn($p) => $p['name'], $suite)) . "), with one account, the same look and the data in the European Union. Free, open source (MIT), without adverts or third-party tracking, in Italian and English.\n\n";
echo "It runs in the browser, as an installed web app, as a desktop app for macOS, Windows and Linux, and as Android apps. The bigger projects of the same author are on https://www.saveriomorelli.com/.\n\n";

echo "## Pages\n\n";
echo "- [SavOffice]($u/?lang=en): the suite and its apps (Italian: $u/?lang=it)\n";
echo "- [Help]($u/help/?lang=en): the guide to every app, step by step\n";
echo "- [Status]($u/status/?lang=en): whether the apps, their databases and their emails are working\n";
echo "- [Name and logos]($u/logos/?lang=en): how to use them, and the files\n";
echo "- [Privacy]($u/privacy/?lang=en): the site sets no cookies and has no analytics\n";
echo "- [Terms of use]($u/terms/?lang=en): with how to report illegal content (Digital Services Act); only the Italian text is legally binding\n\n";

echo "## Apps\n\n";
foreach ($suite as $s => $p) echo $item($s, $p);
echo $full ? '' : "\n";

if (!$full) {
    echo "## Help\n\n";
    foreach ($suite as $s => $p) if (!empty($guides[$s])) echo "- [Help for {$p['name']}]($u/help/$s/?lang=en): " . count($guides[$s]) . " articles, step by step\n";
    if (!empty($guides['savoffice'])) echo "- [Help for SavOffice]($u/help/savoffice/?lang=en): the account, the apps together\n";
    echo "\n";
}
echo "## Optional\n\n";
echo $full ? "- [Short version]($u/llms.txt): one line per app\n" : "- [Full version]($u/llms-full.txt): every app with its features and facts\n";
echo "- [Sitemap]($u/sitemap.xml)\n";
echo "- [SavScores Catalogue]($u/savscores/llms.txt): free sheet music in the public domain (CC0), every score with its composer and description\n";
echo "- [Source code]({$site['repo']}): on GitHub\n";
echo "- [Saverio Morelli]({$site['personal']}): the author, and his other projects\n";
echo "- [Contact]({$site['contact']})\n";
