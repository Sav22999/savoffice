<?php
/** SavTasks — entry point: the app, all in assets/app.js. API: api/. Reminders by email: ../cron/savtasks-reminders.php. */

declare(strict_types=1);
require_once dirname(__DIR__) . '/include/maintenance-gate.php'; // SavOffice in maintenance: its page, before anything else

// every module of assets/ gets its version (the time of its last change) through an import map: after an update the
// browser never keeps an old copy of a module imported by another one (only the address of app.js carries ?v= itself)
$nonce = base64_encode(random_bytes(16));
$modules = [];
foreach (glob(__DIR__ . '/assets/*.js') ?: [] as $file) $modules['./assets/' . basename($file)] = './assets/' . basename($file) . '?v=' . filemtime($file);

header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: strict-origin-when-cross-origin');
header('X-Frame-Options: SAMEORIGIN');
header("Content-Security-Policy: default-src 'self'; script-src 'self' 'nonce-$nonce' https://www.savaccount.eu; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://www.savaccount.eu https://savcomponents.com https://www.savcomponents.com; font-src 'self'; connect-src 'self' https://www.savaccount.eu; object-src 'none'; base-uri 'self'; form-action 'self' https://www.savaccount.eu; frame-ancestors 'self'");
$v = static fn(string $f): string => $f . '?v=' . (@filemtime(__DIR__ . '/' . $f) ?: 1);
?><!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content">
    <title>SavTasks</title>
    <meta name="description" content="Free, open tasks: to-dos, lists, reminders and boards, together with SavCalendar and SavSchedules. Part of SavOffice.">
    <meta name="theme-color" content="#6f4321">
    <meta name="referrer" content="strict-origin-when-cross-origin">
    <meta property="og:title" content="SavTasks">
    <meta property="og:description" content="Everything to do, in one place. Part of SavOffice.">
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
    <noscript>SavTasks needs JavaScript.</noscript>
</div>
<script defer src="<?= $v('../assets/sav/sav.js') ?>"></script>
<script defer src="<?= $v('../assets/savoffice/savoffice.js') ?>"></script>
<script defer src="../identity/identity.js?v=4"></script>
<script type="importmap" nonce="<?= $nonce ?>"><?= json_encode(['imports' => $modules], JSON_UNESCAPED_SLASHES) ?></script>
<script type="module" src="<?= $v('assets/app.js') ?>"></script>
</body>
</html>
