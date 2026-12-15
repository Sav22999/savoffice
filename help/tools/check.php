<?php
/**
 * SavOffice help — checks the articles (README.md): the head, the categories, the icons and functions of [[…]], the links
 * to other articles, the pictures, and that every article is there in both languages.
 *   php help/tools/check.php            every app
 *   php help/tools/check.php savdrive   one app
 * Exit code 1 when something is wrong.
 */
declare(strict_types=1);
putenv('SAVOFFICE_CREDENTIALS=/nonexistent'); // only the files: never the database
require dirname(__DIR__) . '/lib.php';

$only = $argv[1] ?? '';
$apps = help_apps(true); // the section of the administrators too
$files = help_file_articles();
$problems = 0;
$say = function (string $where, string $what) use (&$problems) { $problems++; echo "  $where: $what\n"; };
$count = 0;
foreach ($files as $app => $slugs) {
    if ($only !== '' && $app !== $only) continue;
    if (!isset($apps[$app])) $say($app, 'not an app of the suite (folder name?)');
    echo "$app: " . count($slugs) . " articles\n";
    $shotsWanted = [];
    $shotsFile = HELP_DIR . "/articles/$app/_shots.md";
    if (is_file($shotsFile) && preg_match_all('/^\s*-\s*([a-z0-9][a-z0-9-]*)\s*:/m', (string)file_get_contents($shotsFile), $m)) $shotsWanted = array_flip($m[1]);
    foreach ($slugs as $slug => $langs) {
        foreach (HELP_LANGS as $l) if (!isset($langs[$l])) $say("$app/$slug", "missing in $l");
        foreach ($langs as $lang => $a) {
            $count++;
            $w = "$app/$slug.$lang";
            [$meta] = help_parse_file((string)file_get_contents(HELP_DIR . "/articles/$app/$slug.$lang.md"));
            foreach (['title', 'summary', 'category', 'order'] as $k) if (($meta[$k] ?? '') === '') $say($w, "no $k");
            if (isset($meta['category']) && !isset(HELP_CATEGORIES[$meta['category']])) $say($w, "unknown category {$meta['category']}");
            $ctx = ['lang' => $lang, 'admin' => true];
            help_markdown($a['body'], $ctx);
            foreach (array_unique($ctx['unknown'] ?? []) as $u) $say($w, "unknown [[{$u}]] (not in registry.php; use icon:name|Label)");
            preg_match_all('/\[\[(?:icon:([a-z0-9-]+)|bar:([^\]]+))/', $a['body'], $mm, PREG_SET_ORDER);
            $icons = help_icons();
            foreach ($mm as $x) {
                if (($x[1] ?? '') !== '' && !isset($icons[$x[1]])) $say($w, "icon {$x[1]} not in icons.json");
                if (($x[2] ?? '') !== '') foreach (array_map('trim', explode(',', $x[2])) as $b) {
                    $b = ltrim($b, '*');
                    if ($b === '|' || $b === '') continue;
                    if (preg_match('/^icon:([a-z0-9-]+)/', $b, $bi)) { if (!isset($icons[$bi[1]])) $say($w, "bar icon {$bi[1]} not in icons.json"); }
                    elseif (!isset(help_registry()[$b])) $say($w, "bar button $b not in registry.php");
                }
            }
            foreach (array_unique($ctx['links'] ?? []) as $to) {
                [$la, $ls] = array_pad(explode('/', $to, 2), 2, '');
                if (!isset($apps[$la])) $say($w, "link to an unknown app: help:$to");
                elseif ($ls !== '' && !isset($files[$la][$ls]) && $la === $app) $say($w, "link to a missing article: help:$to");
                elseif ($ls !== '' && !isset($files[$la][$ls]) && $only === '') $say($w, "link to a missing article: help:$to");
            }
            preg_match_all('/\]\(shot:([^)\s]+)/', $a['body'], $sm);
            foreach ($sm[1] as $s) if (!is_file(dirname(HELP_DIR) . "/assets/projects/$s")) $say($w, "screenshot assets/projects/$s does not exist");
            preg_match_all('/\]\(img:([a-z]+)\/([a-z0-9-]+)/', $a['body'], $im, PREG_SET_ORDER);
            foreach ($im as $x) if ($x[1] === $app && !isset($shotsWanted[$x[2]]) && !glob(HELP_DIR . "/img/$x[1]/$x[2].*")) $say($w, "picture img:$x[1]/$x[2] not listed in articles/$app/_shots.md");
            if (preg_match('/\]\((?!https?:|mailto:|help:|app:|shot:|img:|upload:|\/|#)[^)]+\)/', $a['body'], $bad)) $say($w, "odd link or picture: $bad[0]");
        }
    }
}
echo "$count files checked, $problems problems\n";
exit($problems ? 1 : 0);
