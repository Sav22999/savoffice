<?php
/** SavScores — entry point: the app, all in assets/app.js. API: api/. */

declare(strict_types=1);
require_once dirname(__DIR__) . '/include/maintenance-gate.php'; // SavOffice in maintenance: its page, before anything else

header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: strict-origin-when-cross-origin');
header('X-Frame-Options: SAMEORIGIN');
header("Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval' https://www.savaccount.eu; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://www.savaccount.eu https://savcomponents.com https://www.savcomponents.com; font-src 'self' data:; connect-src 'self' https://www.savaccount.eu; object-src 'none'; base-uri 'self'; form-action 'self' https://www.savaccount.eu; frame-ancestors 'self'");
$v = static fn(string $f): string => $f . '?v=' . (@filemtime(__DIR__ . '/' . $f) ?: 1);
// A score of an external source of the Catalogue (?x=<id>, OpenScore): not ours, never indexed; nor a score shared with a link (?s=<id>)
if (isset($_GET['x']) || isset($_GET['s'])) header('X-Robots-Tag: noindex');
// A page of the Catalogue (?catalog, ?c=<id>, ?collection=<id>): its own title, words and picture for search engines and
// link previews, and its words and links as plain HTML until the app draws the page (lib/catalog.php, catalog_page)
$cat = null;
$catIt = false;
if (isset($_GET['catalog']) || isset($_GET['c']) || isset($_GET['collection']) || isset($_GET['x']) || isset($_GET['s'])) {
    try {
        require __DIR__ . '/lib/bootstrap.php';
        require __DIR__ . '/lib/scores.php';
        require __DIR__ . '/lib/catalog.php';
        require __DIR__ . '/lib/external.php';
        $catIt = ($_GET['lang'] ?? '') === 'it' || (!isset($_GET['lang']) && stripos((string)($_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? ''), 'it') === 0);
        $cat = credentials() ? catalog_page($_GET, $catIt) : null;
    } catch (Throwable $err) {
        error_log('SavScores catalogue page: ' . $err->getMessage());
        $cat = null;
    }
    if (!$cat && !isset($_GET['x']) && !isset($_GET['s'])) header('X-Robots-Tag: noindex');
}
$x = static fn(string $s): string => htmlspecialchars($s, ENT_QUOTES | ENT_HTML5, 'UTF-8');
?><!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content">
<?php if ($cat): ?>
    <title><?= $x($cat['title']) ?></title>
    <meta name="description" content="<?= $x($cat['desc']) ?>">
    <link rel="canonical" href="<?= $x($cat['url']) ?>">
    <link rel="alternate" hreflang="en" href="<?= $x($cat['url'] . (str_contains($cat['url'], '?') ? '&' : '?') . 'lang=en') ?>">
    <link rel="alternate" hreflang="it" href="<?= $x($cat['url'] . (str_contains($cat['url'], '?') ? '&' : '?') . 'lang=it') ?>">
    <link rel="alternate" hreflang="x-default" href="<?= $x($cat['url']) ?>">
    <link rel="alternate" type="text/plain" title="llms.txt" href="https://www.savoffice.eu/savscores/llms.txt">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="SavOffice">
    <meta property="og:title" content="<?= $x($cat['title']) ?>">
    <meta property="og:description" content="<?= $x($cat['desc']) ?>">
    <meta property="og:url" content="<?= $x($cat['url']) ?>">
    <meta property="og:locale" content="<?= $catIt ? 'it_IT' : 'en_GB' ?>">
    <!-- the picture of the link: the title, the composer and the top of the first page, on the picture of the app (og.php) -->
    <meta property="og:image" content="<?= $x(app_url() . 'og.php?' . $cat['og'] . '&lang=' . ($catIt ? 'it' : 'en')) ?>">
    <meta property="og:image:type" content="image/png">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="<?= $x('SavScores: ' . $cat['alt']) ?>">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="<?= $x($cat['title']) ?>">
    <meta name="twitter:description" content="<?= $x($cat['desc']) ?>">
    <script type="application/ld+json"><?= json_encode($cat['ld'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP) ?></script>
<?php else: ?>
    <title>SavScores</title>
<?php require_once dirname(__DIR__) . '/include/app-meta.php'; app_meta('savscores'); ?>
    <meta name="description" content="Free, open music notation: write scores for piano, voice, choir, band or orchestra, with notes, rests, keys, clefs, lyrics and chords; listen to them, print them, export MusicXML, PDF and MIDI. Part of SavOffice.">
<?php endif; ?>
    <meta name="theme-color" content="#7a1f3d">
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
</head>
<body>
<div id="app"<?= isset($_COOKIE['savoffice_auth']) ? ' data-signed="1"' : '' ?>>
<?php if ($cat): ?>
    <!-- the words and links of the page for search engines and assistants (never seen: the skeleton of assets/skel.js is, until the app draws the page) -->
    <main class="seo"><?= $cat['html'] ?></main>
    <noscript><style>.seo { position: static; width: auto; height: auto; clip: auto; overflow: visible; }</style></noscript>
<?php endif; ?>
    <noscript>SavScores needs JavaScript.<style>.skel { display: none; }</style></noscript>
</div>
<!-- the shape of the page in soft grey, at once (not deferred), until the app draws it -->
<script src="<?= $v('../assets/savoffice/boot.js') ?>"></script>
<script src="<?= $v('assets/skel.js') ?>"></script>
<script defer src="<?= $v('../assets/sav/sav.js') ?>"></script>
<script defer src="<?= $v('../assets/savoffice/savoffice.js') ?>"></script>
<script defer src="../identity/identity.js?v=5"></script>
<script type="module" src="<?= $v('assets/app.js') ?>"></script>
</body>
</html>
