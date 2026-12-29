<?php
/**
 * SavChats — entry point: the app, all in assets/app.js. API: api/.
 * Messages encrypted end to end, without a phone number: every account has a SavChats ID, contacts and chats are kept in
 * the account encrypted in the browser with the Vault of SavDrive (../savdrive/assets/vaultcore.js); only an account can
 * use it, never a guest. QR codes are read with the camera (BarcodeDetector, or jsQR) and drawn by qrcode-generator, both
 * from ../savauthenticator/vendor/.
 */

declare(strict_types=1);
require_once dirname(__DIR__) . '/include/maintenance-gate.php'; // SavOffice in maintenance: its page, before anything else

header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');
header('X-Frame-Options: SAMEORIGIN');
header("Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval' https://www.savaccount.eu; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://tile.openstreetmap.org https://www.savaccount.eu https://savcomponents.com https://www.savcomponents.com; media-src 'self' blob:; font-src 'self' data: blob:; connect-src 'self' blob: data: https://www.savaccount.eu; worker-src 'self' blob:; object-src 'none'; frame-src 'self'; base-uri 'self'; form-action 'self' https://www.savaccount.eu; frame-ancestors 'self'");
$v = static fn(string $f): string => $f . '?v=' . (@filemtime(__DIR__ . '/' . $f) ?: 1);
?><!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content">
    <title>SavChats</title>
    <meta name="description" content="Messages encrypted end to end, without a phone number, kept in your Vault on every device. Part of SavOffice.">
    <meta name="theme-color" content="#24345a">
    <meta name="referrer" content="no-referrer">
    <link rel="icon" href="icons/favicon.ico" sizes="32x32">
    <link rel="icon" href="icons/favicon.svg" type="image/svg+xml">
    <link rel="icon" href="icons/favicon-32.png" sizes="32x32" type="image/png">
    <link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
    <link rel="manifest" href="manifest.webmanifest">
    <link rel="stylesheet" href="<?= $v('../assets/sav/sav.css') ?>">
    <link rel="stylesheet" href="../identity/identity.css?v=5">
    <link rel="stylesheet" href="<?= $v('../assets/brand/credit.css') ?>">
    <link rel="stylesheet" href="<?= $v('assets/app.css') ?>">
</head>
<body>
<div id="app">
    <noscript>SavChats needs JavaScript.</noscript>
</div>
<script src="<?= $v('../assets/savoffice/boot.js') ?>"></script>
<script defer src="<?= $v('../assets/sav/sav.js') ?>"></script>
<script defer src="<?= $v('../assets/savoffice/savoffice.js') ?>"></script>
<script defer src="../identity/identity.js?v=6"></script>
<script type="module" src="<?= $v('assets/app.js') ?>"></script>
</body>
</html>
