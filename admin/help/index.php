<?php
/**
 * SavOffice — the guide in the admin portal (/admin/help/): every article of the guide (help/), its
 * changes and its history, new articles, the pictures the articles ask for, and what readers wrote under the stars.
 * For the administrators of the guide (the master_emails of SavSchedules, help/lib.php help_user()); the page only draws,
 * help.js asks /help/api/, which answers only to them. It passes the maintenance gate, like its API.
 */
declare(strict_types=1);

$lang = in_array($_GET['lang'] ?? '', ['it', 'en'], true) ? $_GET['lang'] : '';
if ($lang === '') foreach (explode(',', strtolower((string)($_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? ''))) as $l) {
    $l = substr(trim($l), 0, 2);
    if ($l === 'it' || $l === 'en') { $lang = $l; break; }
}
if ($lang === '') $lang = 'en';
$it = $lang === 'it';

$root = dirname(__DIR__, 2);
require dirname(__DIR__) . '/modules.php';
[$importMap, $mapSrc] = admin_modules($root);

header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');
header('Referrer-Policy: same-origin');
header('X-Content-Type-Options: nosniff');
// the pictures of SavAccount (savaccount.eu) for the avatar; the import map of the shared modules (../modules.php)
header("Content-Security-Policy: default-src 'self'; script-src 'self' $mapSrc; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://savcomponents.com https://www.savcomponents.com https://savaccount.eu https://www.savaccount.eu blob:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");

$v = fn(string $path): string => $path . '?v=' . @filemtime($root . $path);
?><!doctype html>
<html lang="<?= $lang ?>" class="sav-theme-auto">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <title><?= $it ? 'Guida · Amministrazione di SavOffice' : 'Help · SavOffice admin' ?></title>
    <meta name="robots" content="noindex, nofollow">
    <meta name="theme-color" content="#f4f1f7" media="(prefers-color-scheme: light)">
    <meta name="theme-color" content="#170f1c" media="(prefers-color-scheme: dark)">
    <link rel="icon" href="/icons/favicon.ico" sizes="32x32">
    <link rel="icon" href="/icons/favicon.svg" type="image/svg+xml">
    <script src="<?= $v('/assets/theme.js') ?>"></script>
    <link rel="stylesheet" href="<?= $v('/assets/sav/sav.css') ?>">
    <link rel="stylesheet" href="<?= $v('/admin/admin.css') ?>">
    <link rel="stylesheet" href="<?= $v('/help/help.css') ?>">
    <link rel="stylesheet" href="<?= $v('/admin/help/help.css') ?>">
    <script src="<?= $v('/assets/sav/sav.js') ?>" defer></script>
    <?= $importMap ?>
    <script type="module" src="<?= $v('/admin/help/help.js') ?>"></script>
</head>
<body class="sav-base">
<sav-header class="atop" sticky label="<?= $it ? 'Amministrazione' : 'Admin' ?>">
    <a slot="logo" class="brand" href="/<?= $it ? '?lang=it' : '' ?>"><img src="/icons/favicon.svg" alt="" width="28" height="28"><span class="bname"><span class="sav">Sav</span><b>Office</b></span><span class="crumb"><?= $it ? 'Amministrazione' : 'Admin' ?></span></a>
    <a href="/admin/<?= $it ? '?lang=it' : '' ?>"><?= $it ? 'Backup' : 'Backups' ?></a>
    <a href="/admin/users/<?= $it ? '?lang=it' : '' ?>"><?= $it ? 'Utenti' : 'Users' ?></a>
    <a href="/admin/settings/<?= $it ? '?lang=it' : '' ?>"><?= $it ? 'Impostazioni' : 'Settings' ?></a>
    <a href="/admin/help/<?= $it ? '?lang=it' : '' ?>" aria-current="page"><?= $it ? 'Guida' : 'Help' ?></a>
    <nav slot="actions" class="alang" aria-label="<?= $it ? 'Lingua' : 'Language' ?>"><a href="?lang=it" hreflang="it"<?= $it ? ' aria-current="true"' : '' ?>>IT</a><a href="?lang=en" hreflang="en"<?= $it ? '' : ' aria-current="true"' ?>>EN</a></nav>
    <span slot="actions" id="who" class="who"></span>
</sav-header>
<main id="main" class="awrap hadm" data-api="/help/api/">
    <script type="application/json" id="help-registry"><?php require_once $root . '/help/lib.php'; echo json_encode(help_registry(), JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG); ?></script>
    <div id="app" aria-live="polite">
        <?php // while the guide loads: the shape of the list of the articles, in skeletons of SavComponents (help.js draws over it) ?>
        <div class="skel" role="status" aria-busy="true" aria-label="<?= $it ? 'Caricamento…' : 'Loading…' ?>">
            <div class="skhead"><div><sav-skeleton class="skbig" style="width:8rem"></sav-skeleton><sav-skeleton style="width:80%"></sav-skeleton></div><sav-skeleton class="skbtn" shape="rect"></sav-skeleton></div>
            <div class="stats"><?php foreach ([55, 30, 45, 25] as $w): ?><sav-card class="skstat"><sav-skeleton style="width:45%"></sav-skeleton><sav-skeleton class="skbig" style="width:<?= $w ?>%"></sav-skeleton></sav-card><?php endforeach ?></div>
            <div class="hfilters"><?php foreach (['20%', '35%', '35%'] as $w): ?><div class="skfield"><sav-skeleton style="width:<?= $w ?>"></sav-skeleton><sav-skeleton class="skbox" shape="rect"></sav-skeleton></div><?php endforeach ?></div>
            <div class="skrows skgap"><?php foreach ([4, 3] as $n): ?><section class="set skcard"><header><sav-skeleton class="skh3" style="width:28%"></sav-skeleton></header><div class="skrows"><?php for ($i = 0; $i < $n; $i++): ?><div class="skrow"><div><sav-skeleton style="width:<?= 46 + ($i * 13) % 30 ?>%"></sav-skeleton><sav-skeleton class="sksm" style="width:<?= 24 + ($i * 7) % 16 ?>%"></sav-skeleton></div><sav-skeleton class="skpill" shape="rect" style="width:5.5rem"></sav-skeleton></div><?php endfor ?></div></section><?php endforeach ?></div>
        </div>
    </div>
</main>
<sav-toast-stack></sav-toast-stack>
</body>
</html>
