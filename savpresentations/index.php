<?php
/** SavPresentations — entry point: the app, all in assets/main.js. Pages: privacy.php, terms.php. API: api/. */

declare(strict_types=1);
require_once dirname(__DIR__) . '/include/maintenance-gate.php'; // SavOffice in maintenance: its page, before anything else

header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: strict-origin-when-cross-origin');
header('X-Frame-Options: SAMEORIGIN');
header("Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval' https://www.savaccount.eu; style-src 'self' 'unsafe-inline' https://fonts.bunny.net; img-src 'self' data: blob: https://www.savaccount.eu https://savcomponents.com https://www.savcomponents.com; media-src 'self' https: blob:; frame-src https://www.youtube-nocookie.com https://player.vimeo.com; connect-src 'self' http://localhost:11434 blob: https://www.savaccount.eu https://fonts.bunny.net; font-src 'self' data: blob: https://fonts.bunny.net; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'; manifest-src 'self'; worker-src 'self'");
header('Cross-Origin-Opener-Policy: same-origin-allow-popups');
$v = static fn(string $f): string => $f . '?v=' . (@filemtime(__DIR__ . '/' . $f) ?: 1);
?><!doctype html>
<html lang="en" class="sav-theme-auto">
<head>
    <meta charset="utf-8">
    <meta name="viewport"
          content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content">
    <title>SavPresentations</title>
<?php require_once dirname(__DIR__) . '/include/og-card.php'; // a shared link anybody may open: its own title, words and picture (lib/share-card.php)
share_head('savpresentations', ['d' => ''], static function (string $n, string $v, string $l): ?array { require_once __DIR__ . '/lib/share-card.php'; return share_card($n, $v, $l); }); ?>
    <meta name="description"
          content="A free, open source presentation editor: themes that already look good, live collaboration, precise sharing, PDF, PowerPoint and OpenDocument files.">
    <meta name="theme-color" content="#fcf4f4" media="(prefers-color-scheme: light)">
    <meta name="theme-color" content="#1a0b0b" media="(prefers-color-scheme: dark)">
    <link rel="icon" href="icons/favicon.ico" sizes="32x32">
    <link rel="icon" href="icons/favicon.svg" type="image/svg+xml">
    <link rel="icon" href="icons/favicon-32.png" sizes="32x32" type="image/png">
    <link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
    <link rel="manifest" href="manifest.webmanifest">
    <link rel="stylesheet" href="<?= $v('../assets/sav/sav.css') ?>">
    <link rel="stylesheet" href="../identity/identity.css?v=4">
    <link rel="stylesheet" href="<?= $v('../assets/brand/credit.css') ?>">
    <link rel="stylesheet" href="<?= $v('assets/app.css') ?>">
    <script src="<?= $v('../assets/savoffice/boot.js') ?>"></script>
    <script src="<?= $v('../assets/sav/sav.js') ?>" defer></script>
    <script src="<?= $v('../assets/savoffice/savoffice.js') ?>" defer></script>
    <script src="<?= $v('assets/icons.js') ?>" defer></script>
    <script src="../identity/identity.js?v=5" defer></script>
    <?php foreach (['core', 'i18n', 'themes', 'render', 'shapes', 'richtext'] as $m): ?>
        <link rel="modulepreload" href="assets/<?= $m ?>.js">
    <?php endforeach; ?>
    <script type="module" src="assets/main.js"></script>
</head>
<body class="sav-base">
<div id="app">
    <noscript>SavPresentations needs JavaScript.</noscript>
</div>
</body>
</html>
