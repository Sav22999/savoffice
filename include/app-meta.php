<?php
/**
 * SavOffice — what the page of an app itself (<slug>/index.php, the program) tells search engines and link previews.
 * Its page on the site (/apps/<slug>/: what it does, the screenshots) is the one to show in search results (canonical);
 * a link to the app shared in a chat or a social network still shows its name, its words and its icon (Open Graph).
 * The words come from data/projects.php: Italian with ?lang=it, otherwise English.
 */

declare(strict_types=1);

function app_meta(string $slug): void
{
    $projects = require dirname(__DIR__) . '/data/projects.php';
    $p = $projects[$slug] ?? null;
    if (!$p) return;
    $it = ($_GET['lang'] ?? '') === 'it';
    $l = $it ? 'it' : 'en';
    $site = 'https://www.savoffice.eu';
    $e = static fn(string $s): string => htmlspecialchars($s, ENT_QUOTES | ENT_HTML5, 'UTF-8');
    $desc = $p[$l][0] . ' ' . ($it ? $p['name'] . ' fa parte di SavOffice: app gratuite e open source che lavorano insieme.' : $p['name'] . ' is part of SavOffice: free, open-source apps that work together.');
    echo '    <link rel="canonical" href="', "$site/apps/$slug/?lang=$l", "\">\n",
        "    <meta property=\"og:type\" content=\"website\">\n",
        "    <meta property=\"og:site_name\" content=\"SavOffice\">\n",
        '    <meta property="og:title" content="', $e($p['name']), " · SavOffice\">\n",
        '    <meta property="og:description" content="', $e($desc), "\">\n",
        '    <meta property="og:url" content="', "$site/$slug/", "\">\n",
        '    <meta property="og:image" content="', "$site/$slug/icons/icon-512.png", "\">\n",
        "    <meta property=\"og:image:width\" content=\"512\">\n    <meta property=\"og:image:height\" content=\"512\">\n",
        '    <meta property="og:image:alt" content="', $e($p['name']), "\">\n",
        '    <meta property="og:locale" content="', $it ? 'it_IT' : 'en_GB', "\">\n",
        "    <meta name=\"twitter:card\" content=\"summary\">\n";
}
