<?php
/**
 * SavOffice — the last step of a sign-in started by SavOffice for the computer (../identity/suite.php, suite_handoff()):
 * SavAccount confirmed who is signing in, and the address is new here (the account is created after accepting the terms)
 * or already has an account (it is joined after proving it is theirs). The question is the one of ../identity/identity.js,
 * answered by the API of SavSchedules, which keeps the accounts of the whole suite; it is asked here, on a page of
 * SavOffice, and not inside SavSchedules, where it looked as if signing in had led to that app. Once answered the page
 * goes back to the API (auth.handoff), which opens SavOffice on the computer.
 */
declare(strict_types=1);
require_once __DIR__ . '/include/maintenance-gate.php'; // SavOffice in maintenance: its page, before anything else

header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');
header('Cache-Control: no-store');
header("Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https://www.savaccount.eu; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");

$it = stripos((string)($_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? ''), 'it') === 0;
$L = fn(string $i, string $e): string => htmlspecialchars($it ? $i : $e, ENT_QUOTES, 'UTF-8');
$v = static fn(string $f): string => $f . '?v=' . (@filemtime(__DIR__ . '/' . $f) ?: 1);
?><!doctype html>
<html lang="<?= $it ? 'it' : 'en' ?>">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex">
    <title>SavOffice</title>
    <link rel="icon" href="icons/favicon.ico" sizes="32x32">
    <link rel="icon" href="icons/favicon.svg" type="image/svg+xml">
    <link rel="stylesheet" href="<?= $v('identity/identity.css') ?>">
    <style>
        :root { color-scheme: light dark; }
        body { margin: 0; min-height: 100vh; display: grid; place-items: center; font: 16px/1.5 -apple-system, system-ui, sans-serif; background: light-dark(#f6f4f9, #121016); color: light-dark(#1b1724, #ece8f3); }
        main { width: min(26rem, calc(100% - 2rem)); padding: 2rem; border-radius: 20px; background: light-dark(#fff, #1b1820); box-shadow: 0 18px 40px rgb(30 20 50 / .12); text-align: center; }
        main img { width: 56px; height: 56px; }
        h1 { font-size: 1.4rem; margin: .6rem 0 .3rem; }
        p { margin: 0 0 1.2rem; color: light-dark(#625b70, #a39cb0); }
        .b { display: block; margin: .5rem 0 0; padding: .8rem 1rem; border-radius: 12px; background: #6a3fe0; color: #fff; text-decoration: none; font-weight: 600; }
    </style>
</head>
<body>
<main>
    <img src="icons/favicon.svg" alt="">
    <h1><?= $L('Ancora un passo', 'One more step') ?></h1>
    <p><?= $L('Conferma nella finestra qui sopra per finire di accedere a SavOffice: poi si torna da soli all’app.', 'Confirm in the window above to finish signing in to SavOffice: then you go back to the app on your own.') ?></p>
    <a class="b" href="savschedules/api/?r=auth.handoff"><?= $L('Ricomincia l’accesso', 'Start signing in again') ?></a>
    <noscript><?= $L('Questa pagina ha bisogno di JavaScript.', 'This page needs JavaScript.') ?></noscript>
</main>
<script defer src="<?= $v('identity/identity.js') ?>"></script>
<script defer src="<?= $v('assets/site/signin.js') ?>"></script>
</body>
</html>
