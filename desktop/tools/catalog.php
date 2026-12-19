<?php
/**
 * SavOffice for Mac — writes src/catalog.json from the data of the site, so the Toolbox lists the same apps, with the same
 * names, colours and words as / (../site/data.php, ../data/projects.php). Run by tools/prepare.js.
 * It also writes src/launcher/details.js: the page of each app in the Toolbox, with the same content as the page of the
 * app on the site (../site/app.php) but the screenshots: what it is, what it can do, the apps it works with, the
 * facts and every feature. A script and not JSON, because the Toolbox may not fetch anything (connect-src 'none').
 * offline: what an app can do without a connection (see ../assets/savoffice/offline-sw.js and each app's README):
 *   edit = everything, with its own copies · queue = changes wait for the network · read = what was already loaded · online = never
 */
declare(strict_types=1);
$root = dirname(__DIR__, 2);
$lang = 'it';
$projects = require $root . '/data/projects.php';
$_SERVER['SCRIPT_FILENAME'] = __FILE__;
require $root . '/site/data.php';
$offline = ['savdocuments' => 'edit', 'savspreadsheets' => 'edit', 'savpresentations' => 'edit', 'savbooks' => 'edit', 'savconverter' => 'edit', 'savcompresser' => 'edit', // they work on the device, their engines kept once downloaded
    'savcalendar' => 'queue', 'savtasks' => 'queue', 'savnotes' => 'queue', 'savwhiteboard' => 'queue', 'savdiagrams' => 'queue', 'savscores' => 'queue', 'savsplits' => 'queue',
    'savmail' => 'online',
    'savauthenticator' => 'read', // the codes are made on the device from its encrypted copy; changes need the connection
    'savdiary' => 'read', // the pages open from the encrypted copy on the device; writing needs the connection
    'savchats' => 'read', // the chats already seen open from the encrypted copy on the device once the Vault is open; sending and receiving need the connection
    'savclasses' => 'read', // the classes, the stream and the work last seen are read offline; posting and handing in need the connection
    'savinvites' => 'read', // the invitations as last opened; changes and answers need the connection
    'savtrackers' => 'read']; // trackers and items open as last seen, the maps work offline; writing needs the connection
$out = [];
foreach ($apps as $slug => $a) {
    $p = $projects[$slug] ?? null;
    if (!$p) continue;
    $out[] = ['slug' => $slug, 'name' => $p['name'], 'color' => $a[0], 'offline' => $offline[$slug] ?? 'read', 'invite' => !empty($p['invite']),
        'it' => ['short' => $short[$slug][0] ?? '', 'tag' => $p['it'][0], 'more' => $a[3]],
        'en' => ['short' => $short[$slug][1] ?? '', 'tag' => $p['en'][0], 'more' => $a[4]]];
}
$site = 'https://www.savoffice.eu';
$strs = require $root . '/data/strings.php';
// the lead of the site without "part of SavOffice": in the Toolbox it goes without saying (as app.php)
$lead = fn(string $s): string => preg_replace(['/\s*(Fa parte di SavOffice|Part of SavOffice)[^.]*\.?\s*$/u', '/,? (e|and) (fa parte di|is part of) SavOffice/u', '/ (e|and) (fa parte di|is part of) SavOffice\./u'], ['', '', '.'], $s);
$details = [];
foreach ($apps as $slug => [$color, $desk, $phone, $eit, $een]) {
    $P = $projects[$slug] ?? null;
    if (!$P) continue;
    $src = $P['source'] === '' ? '' : (preg_match('#^https?://#', $P['source']) ? $P['source'] : 'https://github.com/Sav22999/savoffice/tree/main/' . $P['source']);
    $d = ['page' => "$site/apps/$slug/", 'url' => $site . $P['url'], 'privacy' => $site . $P['url'] . $P['privacy'], 'status' => "$site/status/?lang=%s#$slug",
        'source' => $src, 'level' => (int)$P['level'], 'files' => $files[$slug] ?? []];
    foreach (['it' => 0, 'en' => 1] as $l => $k) {
        $p = $P[$l];
        $T = $strs[$l];
        $d[$l] = [
            'lead' => $lead($p[1]),
            // [title, text] for the apps with their own highlights on the site, else plain points
            'feat' => !empty($signature[$slug]) ? array_map(fn($f) => [$f[$k * 2], $f[$k * 2 + 1]], $signature[$slug]) : array_map(fn($f) => ['', $f], $p[2]),
            'extra' => $k ? $een : $eit,
            'works' => array_map(fn($w) => [$w[0], $w[1 + $k], array_map(fn($f) => $f[$k], $workfeat[$slug][$w[0]] ?? [])], $works[$slug] ?? []),
            'all' => array_map(fn($g) => [$g[$k], array_map(fn($f) => $f[$k], $g[2])], $everything[$slug] ?? []),
            'level' => $T['levels'][$P['level']], 'level_t' => $T['level_text'][$P['level']],
            'account' => $T['account'][$P['account']],
            'offline' => $P['offline'] ? $T['yes_offline'] : $T['no_offline'],
            'langs' => ucfirst(implode(', ', array_map(fn($x) => $T['lang_names'][$x], $P['langs']))),
        ];
    }
    $details[$slug] = $d;
}
file_put_contents(dirname(__DIR__) . '/src/launcher/details.js', "/* Written by tools/catalog.php from the data of the site: do not edit by hand. */\nwindow.SAVOFFICE_DETAILS = "
    . json_encode($details, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . ";\n");
file_put_contents(dirname(__DIR__) . '/src/catalog.json', json_encode($out, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . "\n");
echo count($out) . " apps\n";
