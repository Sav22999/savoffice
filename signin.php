<?php
/**
 * SavOffice — the page of the browser when SavOffice for the computer signs in there (../identity/suite.php, suite_handoff()).
 * Every step the browser shows is here, on a page of SavOffice, never inside SavSchedules (which only keeps the accounts of
 * the whole suite and answers through its API):
 *   ?n=<nonce>         the start: on to the API of SavSchedules (auth.handoff), which signs in with SavAccount when needed;
 *   ?sav=signup|link   SavAccount confirmed who is signing in, and the address is new here (the account is created after
 *                      accepting the terms) or already has an account (it is joined after proving it is theirs): the question
 *                      of ../identity/identity.js, answered by that API; then back to auth.handoff;
 *   ?handoff=ready     done: the code for the app came in a cookie of this page alone (SUITE_HANDOFF_DONE), read once
 *                      here, and the page opens savoffice://signed-in?code=…&n=…;
 *   ?handoff=cancelled|expired|failed   what went wrong.
 */
declare(strict_types=1);
require_once __DIR__ . '/include/maintenance-gate.php'; // SavOffice in maintenance: its page, before anything else

const HANDOFF_API = 'savschedules/api/?r=auth.handoff';
const HANDOFF_DONE = 'savoffice_handoff_done'; // ../identity/suite.php, SUITE_HANDOFF_DONE

header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');
header('Cache-Control: no-store');

$n = $_GET['n'] ?? null;
if (is_string($n)) {
    header('Location: ' . HANDOFF_API . (preg_match('/^[a-f0-9]{32,64}$/', $n) ? '&n=' . $n : ''), true, 302);
    exit;
}

$state = (string)($_GET['handoff'] ?? '');
if (!in_array($state, ['ready', 'cancelled', 'expired', 'failed'], true)) $state = '';
$link = '';
if ($state === 'ready') {
    $done = (string)($_COOKIE[HANDOFF_DONE] ?? '');
    $path = rtrim(dirname((string)($_SERVER['SCRIPT_NAME'] ?? '/signin.php')), '/') . '/signin.php';
    setcookie(HANDOFF_DONE, '', ['expires' => time() - 3600, 'path' => $path, 'secure' => true, 'httponly' => true, 'samesite' => 'Lax']); // once
    if (preg_match('/^([a-f0-9]{64})\.([a-f0-9]{32,64})$/', $done, $m)) $link = 'savoffice://signed-in?code=' . $m[1] . '&n=' . $m[2];
    else $state = 'expired'; // already used (the page opened again) or never arrived
}

header($state === ''
    ? "Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https://www.savaccount.eu; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
    : "Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
if ($state === 'expired') http_response_code(410);

$it = stripos((string)($_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? ''), 'it') === 0;
$L = fn(string $i, string $e): string => htmlspecialchars($it ? $i : $e, ENT_QUOTES, 'UTF-8');
$v = static fn(string $f): string => $f . '?v=' . (@filemtime(__DIR__ . '/' . $f) ?: 1);
$texts = [
    '' => [$L('Ancora un passo', 'One more step'), $L('Conferma nella finestra qui sopra per finire di accedere a SavOffice: poi si torna da soli all’app.', 'Confirm in the window above to finish signing in to SavOffice: then you go back to the app on your own.')],
    'ready' => [$L('Accesso fatto', 'Signed in'), $L('Torna a SavOffice: sei dentro in tutte le app. Puoi chiudere questa scheda.', 'Go back to SavOffice: you are in every app. You can close this tab.')],
    'cancelled' => [$L('Accesso annullato', 'Sign-in cancelled'), $L('Puoi riprovare quando vuoi.', 'You can try again whenever you like.')],
    'expired' => [$L('Richiesta scaduta', 'Request expired'), $L('Torna a SavOffice e premi di nuovo «Accedi con SavAccount».', 'Go back to SavOffice and press “Sign in with SavAccount” again.')],
    'failed' => [$L('Non è riuscito', 'It did not work'), $L('Riprova tra poco.', 'Try again in a moment.')],
][$state];
?><!doctype html>
<html lang="<?= $it ? 'it' : 'en' ?>">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex">
<?php if ($link !== ''): ?>
    <meta http-equiv="refresh" content="0;url=<?= htmlspecialchars($link, ENT_QUOTES, 'UTF-8') ?>">
<?php endif; ?>
    <title>SavOffice</title>
    <link rel="icon" href="icons/favicon.ico" sizes="32x32">
    <link rel="icon" href="icons/favicon.svg" type="image/svg+xml">
<?php if ($state === ''): ?>
    <link rel="stylesheet" href="<?= $v('identity/identity.css') ?>">
<?php endif; ?>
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
    <h1><?= $texts[0] ?></h1>
    <p><?= $texts[1] ?></p>
<?php if ($state === 'ready'): ?>
    <a class="b" href="<?= htmlspecialchars($link, ENT_QUOTES, 'UTF-8') ?>"><?= $L('Apri SavOffice', 'Open SavOffice') ?></a>
<?php elseif ($state === 'cancelled' || $state === 'failed'): ?>
    <a class="b" href="<?= HANDOFF_API ?>"><?= $L('Riprova', 'Try again') ?></a>
<?php elseif ($state === ''): ?>
    <a class="b" href="<?= HANDOFF_API ?>"><?= $L('Ricomincia l’accesso', 'Start signing in again') ?></a>
    <noscript><?= $L('Questa pagina ha bisogno di JavaScript.', 'This page needs JavaScript.') ?></noscript>
<?php endif; ?>
</main>
<?php if ($state === ''): ?>
<script defer src="<?= $v('identity/identity.js') ?>"></script>
<script defer src="<?= $v('assets/site/signin.js') ?>"></script>
<?php endif; ?>
</body>
</html>
