<?php
/**
 * SavConverter — entry point: the app, all in assets/app.js. API: api/.
 * One of the apps of SavOffice (SUITE_APPS), usable without an account too (SavOffice.guest).
 * Everything is converted in the page: documents and presentations in hidden frames of this origin (render/), videos and
 * sounds by ffmpeg.wasm (vendor/ffmpeg/) in a worker, which needs WebAssembly ('wasm-unsafe-eval').
 */

declare(strict_types=1);
require_once dirname(__DIR__) . '/include/maintenance-gate.php'; // SavOffice in maintenance: its page, before anything else

header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: strict-origin-when-cross-origin');
header('X-Frame-Options: SAMEORIGIN');
header("Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval' https://www.savaccount.eu; style-src 'self' 'unsafe-inline' https://fonts.bunny.net; img-src 'self' data: blob: https://www.savaccount.eu https://savcomponents.com https://www.savcomponents.com; media-src 'self' blob:; font-src 'self' data: blob: https://fonts.bunny.net; connect-src 'self' blob: data: https://www.savaccount.eu https://fonts.bunny.net; worker-src 'self' blob:; object-src 'none'; frame-src 'self'; base-uri 'self'; form-action 'self' https://www.savaccount.eu; frame-ancestors 'self'");
$v = static fn(string $f): string => $f . '?v=' . (@filemtime(__DIR__ . '/' . $f) ?: 1);
?><!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content">
    <title>SavConverter</title>
    <meta name="description" content="Convert documents, PDFs, presentations, spreadsheets, pictures, videos and audio from one format to another, right in the browser, without uploading them. Part of SavOffice.">
    <meta name="theme-color" content="#0b7d47">
    <meta name="referrer" content="strict-origin-when-cross-origin">
    <meta property="og:title" content="SavConverter">
    <meta property="og:description" content="Convert any file, privately: everything happens in your browser. Part of SavOffice.">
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
<body>
<div id="app">
    <noscript>SavConverter needs JavaScript.</noscript>
</div>
<script defer src="<?= $v('../assets/sav/sav.js') ?>"></script>
<script defer src="<?= $v('../assets/savoffice/savoffice.js') ?>"></script>
<script defer src="../identity/identity.js?v=4"></script>
<script type="module" src="<?= $v('assets/app.js') ?>"></script>
</body>
</html>
