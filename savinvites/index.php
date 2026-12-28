<?php
/**
 * SavInvites — entry point: the app, all in assets/app.js (making invitations, answering them, the guests). API: api/
 *
 * The link to share is ?i=<invitation>: for it this page writes the preview that chats and social networks show (the
 * title, who invites, when and where, the picture of the invitation), then the app opens the invitation. A draft has
 * no preview: it is seen only by its hosts. The page of an invitation is not indexed (only who has its link sees it);
 * the app itself is.
 */

declare(strict_types=1);
require_once dirname(__DIR__) . '/include/maintenance-gate.php'; // SavOffice in maintenance: its page, before anything else

header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: strict-origin-when-cross-origin');
header('X-Frame-Options: SAMEORIGIN');
header("Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval' https://www.savaccount.eu; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://www.savaccount.eu https://savcomponents.com https://www.savcomponents.com; font-src 'self'; connect-src 'self' https://www.savaccount.eu; object-src 'none'; base-uri 'self'; form-action 'self' https://www.savaccount.eu; frame-ancestors 'self'");
$v = static fn(string $f): string => $f . '?v=' . (@filemtime(__DIR__ . '/' . $f) ?: 1);
$esc = static fn(string $s): string => htmlspecialchars($s, ENT_QUOTES | ENT_HTML5, 'UTF-8');

/** The preview of a shared invitation: [title, description, image, language], or null. */
function invite_preview(string $eid): ?array
{
    if (!preg_match('/^[a-z0-9]{10}$/', $eid)) return null;
    try {
        require_once __DIR__ . '/lib/bootstrap.php';
        require_once __DIR__ . '/lib/invites.php';
        if (!credentials()) return null;
        $e = event_by_eid($eid);
        if (!$e || $e['status'] === 'draft') return null;
        $lang = event_lang($e);
        $th = theme_of($e);
        $it = $lang === 'it';
        $kinds = $it ? ['party' => 'Festa', 'birthday' => 'Compleanno', 'kids' => 'Festa per bambini', 'wedding' => 'Matrimonio', 'graduation' => 'Laurea', 'baptism' => 'Battesimo', 'communion' => 'Comunione', 'babyshower' => 'Baby shower', 'aperitivo' => 'Aperitivo', 'dinner' => 'Cena', 'bachelor' => 'Addio al celibato o nubilato', 'meeting' => 'Incontro',
            'anniversary' => 'Anniversario', 'engagement' => 'Fidanzamento', 'confirmation' => 'Cresima', 'retirement' => 'Pensione', 'housewarming' => 'Casa nuova', 'bbq' => 'Grigliata', 'farewell' => 'Festa d’addio', 'reunion' => 'Rimpatriata',
            'gamenight' => 'Serata giochi', 'movienight' => 'Serata film', 'watchparty' => 'Partita insieme', 'concert' => 'Concerto', 'christmas' => 'Natale', 'newyear' => 'Capodanno', 'easter' => 'Pasqua', 'halloween' => 'Halloween', 'workshop' => 'Workshop', 'opening' => 'Inaugurazione']
            : ['party' => 'Party', 'birthday' => 'Birthday', 'kids' => 'Kids’ party', 'wedding' => 'Wedding', 'graduation' => 'Graduation', 'baptism' => 'Baptism', 'communion' => 'First communion', 'babyshower' => 'Baby shower', 'aperitivo' => 'Aperitif', 'dinner' => 'Dinner', 'bachelor' => 'Stag or hen party', 'meeting' => 'Meeting',
            'anniversary' => 'Anniversary', 'engagement' => 'Engagement', 'confirmation' => 'Confirmation', 'retirement' => 'Retirement', 'housewarming' => 'Housewarming', 'bbq' => 'Barbecue', 'farewell' => 'Farewell', 'reunion' => 'Reunion',
            'gamenight' => 'Game night', 'movienight' => 'Movie night', 'watchparty' => 'Watch party', 'concert' => 'Concert', 'christmas' => 'Christmas', 'newyear' => 'New Year’s Eve', 'easter' => 'Easter', 'halloween' => 'Halloween', 'workshop' => 'Workshop', 'opening' => 'Opening'];
        $who = $e['hosts'] !== '' ? ($it ? $e['hosts'] . ' ti invitano' : $e['hosts'] . ' invite you') : ($kinds[$th['kind']] ?? '');
        $bits = array_filter([$who, when_text($e['starts_at'], $e['tz'], $lang), $e['place']]);
        if ($e['status'] === 'cancelled') array_unshift($bits, $it ? 'Annullato' : 'Cancelled');
        $base = app_url();
        return [($e['title'] !== '' ? $e['title'] : ($it ? 'Invito' : 'Invitation')), implode(' · ', $bits), $th['cover'] !== '' ? $base . 'api/?r=pub.cover&id=' . $e['eid'] : $base . 'icons/icon-512.png', $lang, $th['cover'] !== ''];
    } catch (Throwable $x) {
        return null;
    }
}
$pv = invite_preview((string)($_GET['i'] ?? ''));
?><!doctype html>
<html lang="<?= $pv ? $pv[3] : 'en' ?>">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content">
    <title><?= $pv ? $esc($pv[0]) . ' – SavInvites' : 'SavInvites' ?></title>
<?php if ($pv): ?>
    <meta name="robots" content="noindex">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="SavInvites · SavOffice">
    <meta property="og:title" content="<?= $esc($pv[0]) ?>">
    <meta property="og:description" content="<?= $esc($pv[1]) ?>">
    <meta property="og:image" content="<?= $esc($pv[2]) ?>">
    <meta property="og:locale" content="<?= $pv[3] === 'it' ? 'it_IT' : 'en_GB' ?>">
    <meta name="twitter:card" content="<?= $pv[4] ? 'summary_large_image' : 'summary' ?>">
    <meta name="description" content="<?= $esc($pv[1]) ?>">
<?php else: require_once dirname(__DIR__) . '/include/app-meta.php'; app_meta('savinvites'); ?>
<?php if (isset($_GET['i'])): // a link to a draft or to no invitation: not a page of its own for search engines ?>
    <meta name="robots" content="noindex">
<?php endif; ?>
    <meta name="description" content="Free, open invitations: a beautiful invitation with a link to share, answers without an account, who comes along, what to bring. Part of SavOffice.">
<?php endif; ?>
    <meta name="theme-color" content="#b4566a">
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
<div id="app">
    <noscript>SavInvites needs JavaScript.</noscript>
</div>
<script src="<?= $v('../assets/savoffice/boot.js') ?>"></script>
<script defer src="<?= $v('../assets/sav/sav.js') ?>"></script>
<script defer src="<?= $v('../assets/savoffice/savoffice.js') ?>"></script>
<script defer src="../identity/identity.js?v=5"></script>
<script type="module" src="<?= $v('assets/app.js') ?>"></script>
</body>
</html>
