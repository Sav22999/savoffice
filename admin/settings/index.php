<?php
/**
 * SavOffice — the settings in the admin portal (/admin/settings/): first the settings every app shares (the space of the
 * accounts, the Vault, the uploads, the new accounts), then a part for each app with an administration of its own (its
 * numbers, its content and its reports). The apps have no admin area of their own any more: this page is it.
 * For the masters of SavDrive, signed in to SavOffice; the page only draws. settings.js asks /savdrive/api/users.php for
 * the shared settings, and the API of each app (/<app>/api/) for its part: each app answers only to its own masters
 * (master_emails in its credentials.php). It passes the maintenance gate, like its API.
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
// the pictures of SavAccount (savaccount.eu) for the avatars; the import map of the shared modules (../modules.php); the
// preview of a newsletter is an iframe of its own HTML (srcdoc)
header("Content-Security-Policy: default-src 'self'; script-src 'self' $mapSrc; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://savcomponents.com https://www.savcomponents.com https://savaccount.eu https://www.savaccount.eu; frame-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");

$v = fn(string $path): string => $path . '?v=' . @filemtime($root . $path);
?><!doctype html>
<html lang="<?= $lang ?>" class="sav-theme-auto">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <title><?= $it ? 'Impostazioni · Amministrazione di SavOffice' : 'Settings · SavOffice admin' ?></title>
    <meta name="robots" content="noindex, nofollow">
    <meta name="theme-color" content="#f4f1f7" media="(prefers-color-scheme: light)">
    <meta name="theme-color" content="#170f1c" media="(prefers-color-scheme: dark)">
    <link rel="icon" href="/icons/favicon.ico" sizes="32x32">
    <link rel="icon" href="/icons/favicon.svg" type="image/svg+xml">
    <script src="<?= $v('/assets/theme.js') ?>"></script>
    <link rel="stylesheet" href="<?= $v('/assets/sav/sav.css') ?>">
    <link rel="stylesheet" href="<?= $v('/admin/admin.css') ?>">
    <link rel="stylesheet" href="<?= $v('/admin/users/users.css') ?>">
    <link rel="stylesheet" href="<?= $v('/admin/settings/settings.css') ?>">
    <script src="<?= $v('/assets/sav/sav.js') ?>" defer></script>
    <?= $importMap ?>
    <script type="module" src="<?= $v('/admin/settings/settings.js') ?>"></script>
</head>
<body class="sav-base">
<sav-header class="atop" sticky label="<?= $it ? 'Amministrazione' : 'Admin' ?>">
    <a slot="logo" class="brand" href="/<?= $it ? '?lang=it' : '' ?>"><img src="/icons/favicon.svg" alt="" width="28" height="28"><span class="bname"><span class="sav">Sav</span><b>Office</b></span><span class="crumb"><?= $it ? 'Amministrazione' : 'Admin' ?></span></a>
    <a href="/admin/<?= $it ? '?lang=it' : '' ?>"><?= $it ? 'Backup' : 'Backups' ?></a>
    <a href="/admin/users/<?= $it ? '?lang=it' : '' ?>"><?= $it ? 'Utenti' : 'Users' ?></a>
    <a href="/admin/settings/<?= $it ? '?lang=it' : '' ?>" aria-current="page"><?= $it ? 'Impostazioni' : 'Settings' ?></a>
    <a href="/admin/help/<?= $it ? '?lang=it' : '' ?>"><?= $it ? 'Guida' : 'Help' ?></a>
    <nav slot="actions" class="alang" aria-label="<?= $it ? 'Lingua' : 'Language' ?>"><a href="?lang=it" hreflang="it"<?= $it ? ' aria-current="true"' : '' ?>>IT</a><a href="?lang=en" hreflang="en"<?= $it ? '' : ' aria-current="true"' ?>>EN</a></nav>
    <span slot="actions" id="who" class="who"></span>
</sav-header>
<main id="main" class="awrap" data-api="/savdrive/api/users.php">
    <h1><?= $it ? 'Impostazioni' : 'Settings' ?></h1>
    <p class="lede"><?= $it ? 'Le impostazioni che valgono per tutte le app di SavOffice e, app per app, i numeri, i contenuti e le segnalazioni da controllare.' : 'The settings that apply to every app of SavOffice and, app by app, the numbers, the content and the reports to review.' ?></p>
    <div id="app" aria-live="polite">
        <?php // while the settings load: the shape of the page, in skeletons of SavComponents (settings.js draws over it) ?>
        <div class="skel sgrid" role="status" aria-busy="true" aria-label="<?= $it ? 'Caricamento…' : 'Loading…' ?>">
            <div class="snav skside"><?php foreach ([70, 55, 60, 75, 65, 80, 70, 72, 68] as $w): ?><sav-skeleton style="width:<?= $w ?>%"></sav-skeleton><?php endforeach ?></div>
            <div class="sbody"><sav-skeleton class="skh2"></sav-skeleton><?php foreach ([3, 2] as $n): ?><sav-card class="skcard"><sav-skeleton class="skh3" style="width:30%"></sav-skeleton><?php for ($i = 0; $i < $n; $i++): ?><div class="skfield"><sav-skeleton style="width:<?= 30 + $i * 12 ?>%"></sav-skeleton><sav-skeleton class="skbox" shape="rect"></sav-skeleton></div><?php endfor ?></sav-card><?php endforeach ?></div>
        </div>
    </div>
</main>
<sav-toast-stack></sav-toast-stack>
</body>
</html>
