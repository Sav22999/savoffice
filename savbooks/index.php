<?php
/** SavBooks — entry point: the app, all in assets/app.js. API: api/. Pictures of SavDocuments are read from ../savdocuments/api/ (same origin). */

declare(strict_types=1);
require_once dirname(__DIR__) . '/include/maintenance-gate.php'; // SavOffice in maintenance: its page, before anything else

header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: strict-origin-when-cross-origin');
header('X-Frame-Options: SAMEORIGIN');
header("Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval' https://www.savaccount.eu; style-src 'self' 'unsafe-inline' https://fonts.bunny.net; img-src 'self' data: blob: https://api.openverse.org https://upload.wikimedia.org https://thumb.wikimedia.org https://www.savaccount.eu https://savcomponents.com https://www.savcomponents.com; font-src 'self' data: blob: https://fonts.bunny.net; connect-src 'self' http://localhost:11434 https://www.savaccount.eu https://fonts.bunny.net; object-src 'none'; base-uri 'self'; form-action 'self' https://www.savaccount.eu; frame-ancestors 'self'");
$v = static fn(string $f): string => $f . '?v=' . (@filemtime(__DIR__ . '/' . $f) ?: 1);
?><!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport"
          content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content">
    <title>SavBooks</title>
<?php require_once dirname(__DIR__) . '/include/og-card.php'; // a shared link anybody may open: its own title, words and picture (lib/share-card.php)
share_head('savbooks', ['d' => '#/d/'], static function (string $n, string $v, string $l): ?array { require_once __DIR__ . '/lib/share-card.php'; return share_card($n, $v, $l); }); ?>
    <meta name="description"
          content="Write books chapter by chapter, design the cover and publish them as EPUB. Free and open: start from SavDocuments, Word or an e-book.">
    <meta name="theme-color" content="#2d5084">
    <meta name="referrer" content="strict-origin-when-cross-origin">
    <link rel="icon" href="icons/favicon.ico" sizes="32x32">
    <link rel="icon" href="icons/favicon.svg" type="image/svg+xml">
    <link rel="icon" href="icons/favicon-32.png" sizes="32x32" type="image/png">
    <link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
    <link rel="manifest" href="manifest.webmanifest">
    <link rel="stylesheet" href="<?= $v('../assets/sav/sav.css') ?>">
    <link rel="stylesheet" href="../identity/identity.css?v=4">
    <link rel="stylesheet" href="<?= $v('../assets/brand/credit.css') ?>">
    <link rel="stylesheet" href="<?= $v('assets/app.css') ?>">
    <link rel="stylesheet" href="<?= $v('assets/doc.css') ?>">
    <link rel="stylesheet" href="<?= $v('assets/fonts.css') ?>">
</head>
<body>
<div id="app">
    <noscript>SavBooks needs JavaScript.</noscript>
</div>
<script src="<?= $v('../assets/savoffice/boot.js') ?>"></script>
<script defer src="<?= $v('../assets/sav/sav.js') ?>"></script>
<script defer src="<?= $v('../assets/savoffice/savoffice.js') ?>"></script>
<script defer src="../identity/identity.js?v=5"></script>
<script type="module" src="assets/app.js"></script>
</body>
</html>
