<?php
/**
 * SavOffice help — collects the icons of every app of the suite (<app>/assets/icons.js, Lucide plus a few drawn in its
 * style) into ../icons.json, so the guides draw exactly the icons the apps show. The first app that has a name wins:
 * the suite uses one drawing per name. The sets the apps share come last (the editors of pictures and videos, under
 * their own so-e-… names). Run it after an app gets new icons:  php help/tools/icons.php
 */
declare(strict_types=1);

$root = dirname(__DIR__, 2);
require $root . '/identity/suite.php';
$out = [];
// the apps in testing come after the others, so their guides (shown to the guide admins) draw their icons too
$files = array_map(fn($app) => "$root/$app/assets/icons.js", array_merge(SUITE_APPS, SUITE_COOKIE_ALSO));
$files[] = "$root/assets/savoffice/editicons.js";
foreach ($files as $file) {
    if (!is_file($file)) continue;
    $js = (string)file_get_contents($file);
    // "name": "<path …/>",  or  'name': '…'
    preg_match_all('/^\s*["\']?([a-z0-9][a-z0-9-]*)["\']?\s*:\s*(["\'])(.*?)(?<!\\\\)\2\s*,?\s*$/m', $js, $m, PREG_SET_ORDER);
    foreach ($m as [, $name, $q, $svg]) {
        if (isset($out[$name])) continue;
        $svg = stripcslashes($svg);
        if (strpos($svg, '<') === false) continue;
        $out[$name] = $svg;
    }
}
ksort($out);
file_put_contents(dirname(__DIR__) . '/icons.json', json_encode($out, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) . "\n");
echo count($out), " icons\n";
