<?php
/**
 * SavOffice — the admin portal (/admin/): the backups of the site (made every night by cron/backup.php):
 * which ones there are, a check of each, a backup now, a restore of a database or of the files (the maintenance of the
 * site is switched in settings/, Settings > Maintenance). For the masters of SavDrive, signed in to SavOffice; the page only draws, admin.js asks
 * /savdrive/api/backups.php (where the session of the suite arrives) and that answers only to them.
 * It passes the maintenance gate (include/maintenance-gate.php), like its API.
 */
declare(strict_types=1);

$lang = in_array($_GET['lang'] ?? '', ['it', 'en'], true) ? $_GET['lang'] : '';
if ($lang === '') foreach (explode(',', strtolower((string)($_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? ''))) as $l) {
    $l = substr(trim($l), 0, 2);
    if ($l === 'it' || $l === 'en') { $lang = $l; break; }
}
if ($lang === '') $lang = 'en';
$it = $lang === 'it';

$root = dirname(__DIR__);
require __DIR__ . '/modules.php';
[$importMap, $mapSrc] = admin_modules($root);

header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');
header('Referrer-Policy: same-origin');
header('X-Content-Type-Options: nosniff');
// the pictures of SavAccount (savaccount.eu) for the avatar; the import map of the shared modules (modules.php)
header("Content-Security-Policy: default-src 'self'; script-src 'self' $mapSrc; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://savcomponents.com https://www.savcomponents.com https://savaccount.eu https://www.savaccount.eu; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");

$v = fn(string $path): string => $path . '?v=' . @filemtime($root . $path);
?><!doctype html>
<html lang="<?= $lang ?>" class="sav-theme-auto">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <title><?= $it ? 'Backup · Amministrazione di SavOffice' : 'Backups · SavOffice admin' ?></title>
    <meta name="robots" content="noindex, nofollow">
    <meta name="theme-color" content="#f4f1f7" media="(prefers-color-scheme: light)">
    <meta name="theme-color" content="#170f1c" media="(prefers-color-scheme: dark)">
    <link rel="icon" href="/icons/favicon.ico" sizes="32x32">
    <link rel="icon" href="/icons/favicon.svg" type="image/svg+xml">
    <script src="<?= $v('/assets/theme.js') ?>"></script>
    <link rel="stylesheet" href="<?= $v('/assets/sav/sav.css') ?>">
    <link rel="stylesheet" href="<?= $v('/admin/admin.css') ?>">
    <script src="<?= $v('/assets/sav/sav.js') ?>" defer></script>
    <?= $importMap ?>
    <script type="module" src="<?= $v('/admin/admin.js') ?>"></script>
</head>
<body class="sav-base">
<sav-header class="atop" sticky label="<?= $it ? 'Amministrazione' : 'Admin' ?>">
    <a slot="logo" class="brand" href="/<?= $it ? '?lang=it' : '' ?>"><img src="/icons/favicon.svg" alt="" width="28" height="28"><span class="bname"><span class="sav">Sav</span><b>Office</b></span><span class="crumb"><?= $it ? 'Amministrazione' : 'Admin' ?></span></a>
    <a href="/admin/<?= $it ? '?lang=it' : '' ?>" aria-current="page"><?= $it ? 'Backup' : 'Backups' ?></a>
    <a href="/admin/users/<?= $it ? '?lang=it' : '' ?>"><?= $it ? 'Utenti' : 'Users' ?></a>
    <a href="/admin/settings/<?= $it ? '?lang=it' : '' ?>"><?= $it ? 'Impostazioni' : 'Settings' ?></a>
    <a href="/admin/help/<?= $it ? '?lang=it' : '' ?>"><?= $it ? 'Guida' : 'Help' ?></a>
    <nav slot="actions" class="alang" aria-label="<?= $it ? 'Lingua' : 'Language' ?>"><a href="?lang=it" hreflang="it"<?= $it ? ' aria-current="true"' : '' ?>>IT</a><a href="?lang=en" hreflang="en"<?= $it ? '' : ' aria-current="true"' ?>>EN</a></nav>
    <span slot="actions" id="who" class="who"></span>
</sav-header>
<main id="main" class="awrap" data-api="/savdrive/api/backups.php" data-signin="/savdrive/">
    <h1><?= $it ? 'Backup' : 'Backups' ?></h1>
    <p class="lede"><?= $it ? 'I backup cifrati di tutti i database e di tutti i file di SavOffice: verificali e, se serve, ripristinali.' : 'The encrypted backups of every database and every file of SavOffice: check them and, when needed, restore them.' ?></p>
    <div id="app" aria-live="polite">
        <?php // while the backups load: the shape of the page, in skeletons of SavComponents (admin.js draws over it) ?>
        <div class="skel" role="status" aria-busy="true" aria-label="<?= $it ? 'Caricamento…' : 'Loading…' ?>">
            <div class="stats"><?php foreach ([55, 70, 60, 45] as $w): ?><sav-card class="skstat"><sav-skeleton style="width:40%"></sav-skeleton><sav-skeleton class="skbig" style="width:<?= $w ?>%"></sav-skeleton></sav-card><?php endforeach ?></div>
            <div class="skact"><sav-skeleton class="skbtn" shape="rect"></sav-skeleton><sav-skeleton style="width:12rem"></sav-skeleton><span></span><sav-skeleton class="skbtn" shape="rect"></sav-skeleton></div>
            <div class="sklist"><sav-skeleton class="skh2"></sav-skeleton><sav-skeleton class="skbar" shape="rect"></sav-skeleton><?php foreach ([1, 2, 3] as $i): ?><sav-card class="skset"><sav-skeleton style="width:<?= 34 + $i * 4 ?>%"></sav-skeleton><sav-skeleton style="width:11rem"></sav-skeleton></sav-card><?php endforeach ?></div>
            <div class="cols"><?php foreach ([5, 6] as $n): ?><sav-card class="skside"><sav-skeleton class="skh2"></sav-skeleton><?php for ($i = 0; $i < $n; $i++): ?><sav-skeleton style="width:<?= [92, 78, 85, 66, 88, 72][$i] ?>%"></sav-skeleton><?php endfor ?></sav-card><?php endforeach ?></div>
        </div>
    </div>
</main>
<sav-toast-stack></sav-toast-stack>
</body>
</html>
