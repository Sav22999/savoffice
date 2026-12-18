<?php
/**
 * SavOffice — the accounts in the admin portal (/admin/users/): every account of the suite, what it keeps in
 * each app, its sessions and its state; its space, its access to SavDrive, a block, a sign-out everywhere, a delete.
 * For the masters of SavDrive, signed in to SavOffice; the page only draws, users.js asks /savdrive/api/users.php (where
 * the session of the suite arrives) and that answers only to them. It passes the maintenance gate, like its API.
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
// the pictures of SavAccount (savaccount.eu) for the avatars; the import map of the shared modules (../modules.php)
header("Content-Security-Policy: default-src 'self'; script-src 'self' $mapSrc; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://savcomponents.com https://www.savcomponents.com https://savaccount.eu https://www.savaccount.eu; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");

$v = fn(string $path): string => $path . '?v=' . @filemtime($root . $path);
?><!doctype html>
<html lang="<?= $lang ?>" class="sav-theme-auto">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <title><?= $it ? 'Utenti · Amministrazione di SavOffice' : 'Users · SavOffice admin' ?></title>
    <meta name="robots" content="noindex, nofollow">
    <meta name="theme-color" content="#f4f1f7" media="(prefers-color-scheme: light)">
    <meta name="theme-color" content="#170f1c" media="(prefers-color-scheme: dark)">
    <link rel="icon" href="/icons/favicon.ico" sizes="32x32">
    <link rel="icon" href="/icons/favicon.svg" type="image/svg+xml">
    <script src="<?= $v('/assets/theme.js') ?>"></script>
    <link rel="stylesheet" href="<?= $v('/assets/sav/sav.css') ?>">
    <link rel="stylesheet" href="<?= $v('/admin/admin.css') ?>">
    <link rel="stylesheet" href="<?= $v('/admin/users/users.css') ?>">
    <script src="<?= $v('/assets/sav/sav.js') ?>" defer></script>
    <?= $importMap ?>
    <script type="module" src="<?= $v('/admin/users/users.js') ?>"></script>
</head>
<body class="sav-base">
<sav-header class="atop" sticky label="<?= $it ? 'Amministrazione' : 'Admin' ?>">
    <a slot="logo" class="brand" href="/<?= $it ? '?lang=it' : '' ?>"><img src="/icons/favicon.svg" alt="" width="28" height="28"><span class="bname"><span class="sav">Sav</span><b>Office</b></span><span class="crumb"><?= $it ? 'Amministrazione' : 'Admin' ?></span></a>
    <a href="/admin/<?= $it ? '?lang=it' : '' ?>"><?= $it ? 'Backup' : 'Backups' ?></a>
    <a href="/admin/users/<?= $it ? '?lang=it' : '' ?>" aria-current="page"><?= $it ? 'Utenti' : 'Users' ?></a>
    <a href="/admin/settings/<?= $it ? '?lang=it' : '' ?>"><?= $it ? 'Impostazioni' : 'Settings' ?></a>
    <a href="/admin/help/<?= $it ? '?lang=it' : '' ?>"><?= $it ? 'Guida' : 'Help' ?></a>
    <nav slot="actions" class="alang" aria-label="<?= $it ? 'Lingua' : 'Language' ?>"><a href="?lang=it" hreflang="it"<?= $it ? ' aria-current="true"' : '' ?>>IT</a><a href="?lang=en" hreflang="en"<?= $it ? '' : ' aria-current="true"' ?>>EN</a></nav>
    <span slot="actions" id="who" class="who"></span>
</sav-header>
<main id="main" class="awrap" data-api="/savdrive/api/users.php">
    <h1><?= $it ? 'Utenti' : 'Users' ?></h1>
    <p class="lede"><?= $it ? 'Gli account di SavOffice, uno per tutte le app: cosa conservano, quando li usano e cosa puoi fare (spazio, accesso a SavDrive, blocco, eliminazione).' : 'The accounts of SavOffice, one for every app: what they keep, when they use it and what you can do (space, access to SavDrive, block, delete).' ?></p>
    <div id="app" aria-live="polite">
        <?php // while the accounts load: the shape of the page, in skeletons of SavComponents (users.js draws over it) ?>
        <div class="skel" role="status" aria-busy="true" aria-label="<?= $it ? 'Caricamento…' : 'Loading…' ?>">
            <div class="stats"><?php foreach ([40, 30, 35, 20] as $w): ?><sav-card class="skstat"><sav-skeleton style="width:45%"></sav-skeleton><sav-skeleton class="skbig" style="width:<?= $w ?>%"></sav-skeleton></sav-card><?php endforeach ?></div>
            <div class="ufilters"><?php foreach (['20%', '35%', '35%'] as $w): ?><div class="skfield"><sav-skeleton style="width:<?= $w ?>"></sav-skeleton><sav-skeleton class="skbox" shape="rect"></sav-skeleton></div><?php endforeach ?></div>
            <section class="set skcard"><header><sav-skeleton class="skh3" style="width:7rem"></sav-skeleton><sav-skeleton style="width:5rem"></sav-skeleton></header>
                <?php for ($i = 0; $i < 6; $i++): ?><div class="skurow"><sav-skeleton shape="circle" class="skav"></sav-skeleton><div><sav-skeleton style="width:<?= 40 + ($i * 13) % 30 ?>%"></sav-skeleton><sav-skeleton class="sksm" style="width:<?= 30 + ($i * 7) % 20 ?>%"></sav-skeleton></div><sav-skeleton class="skspace"></sav-skeleton></div><?php endfor ?>
            </section>
        </div>
    </div>
</main>
<sav-toast-stack></sav-toast-stack>
</body>
</html>
