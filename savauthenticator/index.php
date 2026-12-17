<?php
/**
 * SavAuthenticator — entry point: the app, all in assets/app.js. API: api/.
 * The codes of two-step verification (TOTP, HOTP, Steam) of any site, kept in the account and encrypted in the browser
 * with the Vault of SavDrive (../savdrive/assets/vaultcore.js): only an account can use it, never a guest.
 * QR codes are read with the camera (BarcodeDetector, or jsQR in vendor/ where the browser has none) and drawn by
 * qrcode-generator (vendor/).
 */

declare(strict_types=1);
require_once dirname(__DIR__) . '/include/maintenance-gate.php'; // SavOffice in maintenance: its page, before anything else

header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: strict-origin-when-cross-origin');
header('X-Frame-Options: SAMEORIGIN');
header("Content-Security-Policy: default-src 'self'; script-src 'self' https://www.savaccount.eu; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://www.savaccount.eu https://savcomponents.com https://www.savcomponents.com; media-src 'self' blob:; font-src 'self' data: blob:; connect-src 'self' blob: data: https://www.savaccount.eu; worker-src 'self' blob:; object-src 'none'; frame-src 'self'; base-uri 'self'; form-action 'self' https://www.savaccount.eu; frame-ancestors 'self'");
$v = static fn(string $f): string => $f . '?v=' . (@filemtime(__DIR__ . '/' . $f) ?: 1);
?><!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content">
    <title>SavAuthenticator</title>
    <meta name="description" content="The codes of two-step verification of all your accounts, in sync and encrypted end to end with your Vault. Part of SavOffice.">
    <meta name="theme-color" content="#0e6f86">
    <meta name="referrer" content="strict-origin-when-cross-origin">
    <meta property="og:title" content="SavAuthenticator">
    <meta property="og:description" content="Your two-step verification codes, encrypted end to end and on every device. Part of SavOffice.">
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
    <noscript>SavAuthenticator needs JavaScript.</noscript>
</div>
<script defer src="<?= $v('../assets/sav/sav.js') ?>"></script>
<script defer src="<?= $v('../assets/savoffice/savoffice.js') ?>"></script>
<script defer src="../identity/identity.js?v=4"></script>
<script type="module" src="<?= $v('assets/app.js') ?>"></script>
</body>
</html>
