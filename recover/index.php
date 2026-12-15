<?php
/**
 * SavOffice — /recover/: brings to this address what a browser kept for the old one (illerom.eu, until December 2026): documents
 * made without a connection, changes not yet sent, presentations made without an account, the keys of polls and groups. Everything
 * in the account is already here. The work is done by recover.js in the browser; nothing is sent to the server.
 */
declare(strict_types=1);
require_once __DIR__ . '/../include/maintenance-gate.php';
$q = (string)($_GET['lang'] ?? '');
$it = $q === 'it' || ($q !== 'en' && stripos((string)($_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? ''), 'it') === 0);
$L = fn(string $i, string $e): string => htmlspecialchars($it ? $i : $e, ENT_QUOTES, 'UTF-8');
$v = fn(string $f): string => $f . '?v=' . @filemtime(__DIR__ . '/..' . $f);
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: strict-origin-when-cross-origin');
header("Content-Security-Policy: default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'self'; frame-ancestors 'self'");
$texts = $it ? [
    'wait' => 'Cerco in questo browser…',
    'done' => 'Fatto: documenti e presentazioni recuperati: {d}; modifiche, bozze e chiavi recuperate: {w}. Li trovi nelle rispettive app.',
    'none' => 'Non c’è niente da recuperare in questo browser: è già tutto nel tuo account.',
    'blocked' => 'Il browser ha bloccato la finestra: consenti i popup per questo sito e riprova.',
    'closed' => 'La finestra si è chiusa prima di finire. Riprova.',
    'error' => 'Qualcosa non ha funzionato: non è stato cancellato niente, puoi riprovare.',
] : [
    'wait' => 'Looking in this browser…',
    'done' => 'Done: documents and presentations recovered: {d}; changes, drafts and keys recovered: {w}. You find them in their apps.',
    'none' => 'There is nothing to recover in this browser: everything is already in your account.',
    'blocked' => 'The browser blocked the window: allow pop-ups for this site and try again.',
    'closed' => 'The window closed before the end. Try again.',
    'error' => 'Something did not work: nothing was deleted, you can try again.',
];
?><!doctype html>
<html lang="<?= $it ? 'it' : 'en' ?>" class="sav-theme-auto">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex">
    <title><?= $L('Recupera ciò che era in questo browser', 'Recover what was in this browser') ?> — SavOffice</title>
    <link rel="icon" href="/icons/favicon.svg" type="image/svg+xml">
    <link rel="stylesheet" href="<?= $v('/assets/sav/sav.css') ?>">
    <script src="<?= $v('/assets/sav/sav.js') ?>" defer></script>
    <script src="<?= $v('/recover/recover.js') ?>" defer></script>
    <style>
        @font-face { font-family: Inter; src: url('/assets/fonts/inter-latin-wght-normal.woff2') format('woff2'); font-weight: 100 900; font-display: swap; }
        :root { color-scheme: light dark; --bg: #f6f5f3; --fg: #1d1d20; --muted: #5f5f68; --line: #dedcd8; --bad: #b3261e; }
        @media (prefers-color-scheme: dark) { :root { --bg: #121214; --fg: #ededf0; --muted: #a5a5b0; --line: #2d2d33; --bad: #ff9a91; } }
        body { margin: 0; background: var(--bg); color: var(--fg); font: 1rem/1.6 Inter, system-ui, sans-serif; }
        main { max-width: 40rem; margin: 0 auto; padding: clamp(2rem, 8vw, 5rem) 1.2rem 4rem; }
        .brand { display: inline-flex; align-items: center; gap: .5rem; color: inherit; text-decoration: none; font-weight: 600; }
        h1 { font-size: clamp(1.6rem, 5vw, 2.2rem); line-height: 1.2; letter-spacing: -.02em; margin: 1.6rem 0 .8rem; text-wrap: balance; }
        li { margin: .25rem 0; } .muted { color: var(--muted); }
        .out { margin: 1.4rem 0 0; padding: .9rem 1rem; border: 1px solid var(--line); border-radius: .8rem; } .out.bad { color: var(--bad); }
    </style>
</head>
<body>
<main>
    <a class="brand" href="/"><img src="/icons/favicon.svg" alt="" width="28" height="28">SavOffice</a>
    <h1><?= $L('Recupera ciò che era in questo browser', 'Recover what was in this browser') ?></h1>
    <p><?= $L('SavOffice ha cambiato indirizzo: da illerom.eu a savoffice.eu. Tutto quello che è nel tuo account è già qui. Alcune cose però vivevano solo nel browser, e vanno portate:', 'SavOffice has a new address: from illerom.eu to savoffice.eu. Everything in your account is already here. Some things lived only in the browser, though, and have to be brought over:') ?></p>
    <ul>
        <li><?= $L('documenti, libri e fogli creati senza connessione e non ancora inviati;', 'documents, books and sheets made without a connection and not sent yet;') ?></li>
        <li><?= $L('presentazioni fatte senza un account;', 'presentations made without an account;') ?></li>
        <li><?= $L('modifiche in attesa, bozze, e le chiavi dei sondaggi e dei gruppi usati senza account.', 'waiting changes, drafts, and the keys of polls and groups used without an account.') ?></li>
    </ul>
    <p class="muted"><?= $L('Fallo su ogni browser che usavi. Si apre per un attimo una finestra del vecchio indirizzo. Non viene cancellato né sostituito niente, e niente passa da un server.', 'Do it in every browser you used. A window of the old address opens for a moment. Nothing is deleted or replaced, and nothing goes through a server.') ?></p>
    <sav-button id="go"><?= $L('Recupera', 'Recover') ?></sav-button>
    <p id="out" class="out" role="status" hidden></p>
    <noscript><p class="out bad"><?= $L('Serve JavaScript.', 'JavaScript is needed.') ?></p></noscript>
</main>
<script type="application/json" id="texts"><?= json_encode($texts, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG) ?></script>
</body>
</html>
