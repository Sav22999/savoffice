<?php
/**
 * SavPdfs — entry point: the app, all in assets/app.js. API: api/.
 * ?savdrive=<id> (a PDF opened from SavDrive) is read by ../assets/savoffice/savoffice.js, which hands the file over; its id
 * is also given to the app here (data-drive on the body), so the file stays linked to SavDrive among the recent files.
 */

declare(strict_types=1);
require_once dirname(__DIR__) . '/include/maintenance-gate.php'; // SavOffice in maintenance: its page, before anything else

header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: strict-origin-when-cross-origin');
header('X-Frame-Options: SAMEORIGIN');
// everything from here: the PDFs are read in the page (pdf.js, vendor/) and in its worker; pictures of the pages are blob:
header("Content-Security-Policy: default-src 'self'; script-src 'self' https://www.savaccount.eu; style-src 'self' 'unsafe-inline' https://fonts.bunny.net; img-src 'self' data: blob: https://www.savaccount.eu https://savcomponents.com https://www.savcomponents.com; media-src 'none'; font-src 'self' data: blob: https://fonts.bunny.net; connect-src 'self' https://www.savaccount.eu https://fonts.bunny.net; worker-src 'self' blob:; object-src 'none'; frame-src 'none'; base-uri 'self'; form-action 'self' https://www.savaccount.eu; frame-ancestors 'self'");
$v = static fn(string $f): string => $f . '?v=' . (@filemtime(__DIR__ . '/' . $f) ?: 1);
$drive = preg_match('/^[A-Za-z0-9]{16}$/', (string)($_GET['savdrive'] ?? '')) ? (string)$_GET['savdrive'] : '';
?><!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content">
    <title>SavPdfs</title>
    <meta name="description" content="Free, open PDF viewer and editor: read any PDF with search, outline, bookmarks and a night mode, then add, move, rotate and remove pages, write on it, sign it and save it to your device or SavDrive. Part of SavOffice.">
    <meta name="theme-color" content="#c12d00">
    <meta name="referrer" content="strict-origin-when-cross-origin">
    <meta property="og:title" content="SavPdfs">
    <meta property="og:description" content="Read and edit your PDFs, privately: the files stay on your device or in SavDrive. Part of SavOffice.">
    <meta property="og:image" content="icons/icon-512.png">
    <link rel="icon" href="icons/favicon.ico" sizes="32x32">
    <link rel="icon" href="icons/favicon.svg" type="image/svg+xml">
    <link rel="icon" href="icons/favicon-32.png" sizes="32x32" type="image/png">
    <link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
    <link rel="manifest" href="manifest.webmanifest">
    <link rel="stylesheet" href="<?= $v('../assets/sav/sav.css') ?>">
    <link rel="stylesheet" href="../identity/identity.css?v=3">
    <link rel="stylesheet" href="<?= $v('../assets/brand/credit.css') ?>">
    <link rel="stylesheet" href="<?= $v('assets/app.css') ?>">
</head>
<body<?= $drive !== '' ? ' data-drive="' . $drive . '"' : '' ?>>
<div id="app">
    <noscript>SavPdfs needs JavaScript.</noscript>
</div>
<script defer src="<?= $v('../assets/sav/sav.js') ?>"></script>
<script defer src="<?= $v('../assets/savoffice/savoffice.js') ?>"></script>
<script defer src="../identity/identity.js?v=4"></script>
<script type="module" src="<?= $v('assets/app.js') ?>"></script>
</body>
</html>
