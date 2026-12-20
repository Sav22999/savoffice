<?php
/**
 * SavOffice — the page of an error (404, 403, 500…), one for the site and for every app: SavOffice and, inside the folder
 * of an app, that app next to it, as /logos/#with-savoffice shows (the two official files, a thin line between them).
 *   Apache sends here the errors it makes itself (ErrorDocument in .htaccess, which the folders of the apps inherit): an
 *   address that is not there, a folder or a file that is closed to the browser, a request too large…
 *   index.php includes it for the addresses of the site it does not know ($errCode = 404).
 * The app is the first folder of the address, when it has its manifest and its official files in assets/brand/savoffice-apps/.
 * A request of an API (…/api/…, or JSON asked) gets JSON, one of CalDAV/CardDAV (…/dav/…) plain text. No database, no
 * cookies: it works when everything else does not. Italian or English from ?lang= or the browser.
 */

declare(strict_types=1);

$codes = [ // [title, what happened, what to do] in Italian and English
    400 => [['Richiesta non valida', 'Il browser ha inviato una richiesta che non si riesce a capire.', 'Ricarica la pagina; se continua, chiudi la scheda e riaprila.'],
            ['Bad request', 'The browser sent a request that cannot be understood.', 'Reload the page; if it goes on, close the tab and open it again.']],
    401 => [['Accesso necessario', 'Per aprire questa pagina devi entrare con il tuo account.', 'Entra con l’account SavOffice e riprova.'],
            ['Sign-in needed', 'You need to sign in with your account to open this page.', 'Sign in with your SavOffice account and try again.']],
    403 => [['Accesso negato', 'Questa pagina o questo file non si può aprire dal browser.', 'Se ci sei arrivato da un collegamento, potrebbe essere sbagliato.'],
            ['Access denied', 'This page or file cannot be opened from the browser.', 'If a link brought you here, the link may be wrong.']],
    404 => [['Pagina non trovata', 'Questa pagina non c’è.', 'L’indirizzo è sbagliato oppure la pagina ha cambiato posto.'],
            ['Page not found', 'This page is not here.', 'The address is wrong, or the page has moved.']],
    405 => [['Operazione non consentita', 'Questo indirizzo non accetta questo tipo di richiesta.', 'Apri la pagina dal suo collegamento.'],
            ['Method not allowed', 'This address does not accept this kind of request.', 'Open the page from its link.']],
    408 => [['Tempo scaduto', 'La richiesta ha impiegato troppo ad arrivare.', 'Controlla la connessione e riprova.'],
            ['Request timeout', 'The request took too long to arrive.', 'Check your connection and try again.']],
    410 => [['Non c’è più', 'Questa pagina è stata tolta e non tornerà.', 'Cerca quello che ti serve partendo da SavOffice.'],
            ['Gone', 'This page was removed and will not come back.', 'Look for what you need starting from SavOffice.']],
    413 => [['Troppo grande', 'Quello che hai inviato supera il limite consentito.', 'Prova con un file più piccolo o dividilo in più parti.'],
            ['Too large', 'What you sent is over the allowed limit.', 'Try with a smaller file, or split it into parts.']],
    414 => [['Indirizzo troppo lungo', 'L’indirizzo di questa pagina è troppo lungo per essere aperto.', 'Apri la pagina dal suo collegamento.'],
            ['Address too long', 'The address of this page is too long to be opened.', 'Open the page from its link.']],
    429 => [['Troppe richieste', 'Sono arrivate troppe richieste in poco tempo.', 'Aspetta un momento e riprova.'],
            ['Too many requests', 'Too many requests arrived in a short time.', 'Wait a moment and try again.']],
    500 => [['Errore del server', 'Qualcosa non ha funzionato dalla nostra parte.', 'Riprova tra poco. Se continua, guarda lo stato dei servizi.'],
            ['Server error', 'Something went wrong on our side.', 'Try again shortly. If it goes on, look at the service status.']],
    501 => [['Non disponibile', 'Il server non sa ancora fare quello che è stato chiesto.', 'Apri la pagina dal suo collegamento.'],
            ['Not implemented', 'The server cannot do what was asked yet.', 'Open the page from its link.']],
    502 => [['Il server non risponde', 'Il server non ha ricevuto una risposta valida.', 'Riprova tra poco. Se continua, guarda lo stato dei servizi.'],
            ['Bad gateway', 'The server did not get a valid answer.', 'Try again shortly. If it goes on, look at the service status.']],
    503 => [['Servizio non disponibile', 'Il servizio è momentaneamente fermo.', 'Riprova tra poco. Se continua, guarda lo stato dei servizi.'],
            ['Service unavailable', 'The service is down for a moment.', 'Try again shortly. If it goes on, look at the service status.']],
    504 => [['Il server non risponde', 'Il server ha impiegato troppo a rispondere.', 'Riprova tra poco. Se continua, guarda lo stato dei servizi.'],
            ['Gateway timeout', 'The server took too long to answer.', 'Try again shortly. If it goes on, look at the service status.']],
];
$slugs = [400 => 'bad_request', 401 => 'unauthorized', 403 => 'forbidden', 404 => 'not_found', 405 => 'method_not_allowed', 408 => 'timeout',
    410 => 'gone', 413 => 'too_large', 414 => 'uri_too_long', 429 => 'too_many_requests', 500 => 'server', 501 => 'not_implemented',
    502 => 'bad_gateway', 503 => 'unavailable', 504 => 'gateway_timeout'];

// the code: from index.php, from Apache (REDIRECT_STATUS), or ?code= on the built-in server of PHP (to try the page locally)
$code = isset($errCode) ? (int)$errCode : (int)($_SERVER['REDIRECT_STATUS'] ?? 0);
if (PHP_SAPI === 'cli-server' && isset($_GET['code'])) $code = (int)$_GET['code'];
if (!isset($codes[$code])) $code = $code >= 500 ? 500 : ($code >= 400 ? 400 : 404); // /error.php opened as it is: not a page
http_response_code($code);
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex');
header('X-Content-Type-Options: nosniff');
if ($code === 503 || $code === 429) header('Retry-After: 60');

$path = (string)(parse_url((string)($_SERVER['REQUEST_URI'] ?? '/'), PHP_URL_PATH) ?: '/');
$q = (string)($_GET['lang'] ?? '');
$it = $q === 'it' || ($q !== 'en' && stripos((string)($_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? ''), 'it') === 0);
[$title, $what, $todo] = $codes[$code][$it ? 0 : 1];

// an API or a calendar/contacts client: an answer it can read, never a page
$accept = (string)($_SERVER['HTTP_ACCEPT'] ?? '');
if (preg_match('#^/[a-z0-9-]+/(?:.+/)?api(?:/|$)#', $path) || (stripos($accept, 'application/json') !== false && stripos($accept, 'text/html') === false)) {
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['ok' => false, 'error' => $slugs[$code], 'status' => $code, 'message' => $title], JSON_UNESCAPED_UNICODE);
    return;
}
if (preg_match('#^/[a-z0-9-]+/(?:.+/)?dav(?:/|$)#', $path)) {
    header('Content-Type: text/plain; charset=utf-8');
    echo "$code $title\n";
    return;
}

// the app whose folder the address is in: its name from its manifest, its files with icon and name
$root = __DIR__;
$app = $appName = '';
if (preg_match('#^/(sav[a-z]+)(?:/|$)#', $path, $m) && is_file("$root/assets/brand/savoffice-apps/$m[1]-lockup.svg") && is_file("$root/$m[1]/manifest.webmanifest")) {
    $man = json_decode((string)@file_get_contents("$root/$m[1]/manifest.webmanifest"), true);
    $app = $m[1];
    $appName = is_array($man) && is_string($man['name'] ?? null) ? $man['name'] : 'Sav' . ucfirst(substr($app, 3));
}

$h = fn(string $s): string => htmlspecialchars($s, ENT_QUOTES, 'UTF-8');
$L = fn(string $i, string $e): string => $h($it ? $i : $e);
$lq = $q !== '' ? '?lang=' . ($it ? 'it' : 'en') : '';
$v = fn(string $f): string => $f . '?v=' . @filemtime($root . $f);
$retry = $code === 408 || $code === 429 || $code >= 500; // the same address again can work
$server = $code >= 500;
$shown = mb_strlen($path) > 120 ? mb_substr($path, 0, 117) . '…' : $path;
/** One official file, in its version for light and for dark backgrounds: the theme of the page shows one of the two. */
$lockup = fn(string $base, string $alt): string => '<img class="lt" src="' . $base . '.svg" alt="' . $h($alt) . '" height="40"><img class="dk" src="' . $base . '-dark.svg" alt="' . $h($alt) . '" height="40">';
header("Content-Security-Policy: default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; font-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'self'");
?><!doctype html>
<html lang="<?= $it ? 'it' : 'en' ?>" class="sav-theme-auto">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title><?= $h($title) ?> — <?= $app ? $h($appName) . ' · ' : '' ?>SavOffice</title>
    <meta name="robots" content="noindex, follow">
    <meta name="theme-color" content="#f6f7fb" media="(prefers-color-scheme: light)">
    <meta name="theme-color" content="#121214" media="(prefers-color-scheme: dark)">
    <link rel="icon" href="<?= $app ? "/$app/icons/favicon.svg" : '/icons/favicon.svg' ?>" type="image/svg+xml">
    <link rel="icon" href="<?= $app ? "/$app/icons/favicon.ico" : '/icons/favicon.ico' ?>" sizes="32x32">
    <script src="<?= $v('/assets/theme.js') ?>"></script>
    <link rel="stylesheet" href="<?= $v('/assets/sav/sav.css') ?>">
    <script src="<?= $v('/assets/sav/sav.js') ?>" defer></script>
    <style>
        html, body { height: 100%; }
        body { margin: 0; display: flex; flex-direction: column; background: var(--sav-color-bg); color: var(--sav-color-text); font-family: var(--sav-font); }
        main { flex: 1; display: flex; align-items: center; justify-content: center; padding: 2.5rem 1.25rem; }
        .err { width: 100%; max-width: 34rem; text-align: center; }
        .brand { display: inline-flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 1.1rem; margin: 0 0 2.6rem; text-decoration: none; }
        .brand img { height: 2.25rem; width: auto; display: block; }
        .sep { width: 1px; height: 2.25rem; background: #c9ced6; }
        .dk { display: none !important; }
        .sav-theme-dark .lt { display: none !important; }
        .sav-theme-dark .dk { display: block !important; }
        .sav-theme-dark .sep { background: #3f3f46; }
        @media (prefers-color-scheme: dark) {
            .sav-theme-auto .lt { display: none !important; }
            .sav-theme-auto .dk { display: block !important; }
            .sav-theme-auto .sep { background: #3f3f46; }
        }
        .code { margin: 0; font-size: clamp(4rem, 18vw, 6.5rem); font-weight: 800; line-height: 1; letter-spacing: -.04em; color: var(--sav-color-text-muted); font-variant-numeric: tabular-nums; }
        h1 { margin: .9rem 0 .5rem; font-size: clamp(1.45rem, 5vw, 1.85rem); line-height: 1.2; }
        .what { margin: 0 0 .35rem; font-size: 1.0625rem; }
        .todo { margin: 0; color: var(--sav-color-text-muted); }
        .path { display: inline-block; max-width: 100%; margin: 1.2rem 0 0; padding: .3rem .65rem; border-radius: .5rem; background: var(--sav-code-bg); color: var(--sav-code-text); font: .8125rem/1.4 var(--sav-font-mono); overflow-wrap: anywhere; }
        .acts { display: flex; flex-wrap: wrap; justify-content: center; gap: .6rem; margin: 2rem 0 0; }
        .vh { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
        footer { padding: 1.2rem; text-align: center; font-size: .8125rem; color: var(--sav-color-text-muted); }
        footer a { color: inherit; }
        /* on a phone: smaller, still on one line with the line between them (/logos/#with-savoffice), never under 20 px */
        @media (max-width: 30rem) { .brand { gap: .8rem; flex-wrap: nowrap; } .brand img, .sep { height: 1.6rem; } }
    </style>
</head>
<body>
<main>
    <div class="err">
        <a class="brand" href="<?= $app ? "/$app/" : '/' . $lq ?>" aria-label="<?= $app ? $h("SavOffice · $appName") : 'SavOffice' ?>">
            <?= $lockup('/assets/brand/savoffice-lockup', 'SavOffice') ?>
            <?php if ($app): ?><span class="sep" aria-hidden="true"></span><?= $lockup("/assets/brand/savoffice-apps/$app-lockup", $appName) ?><?php endif; ?>
        </a>
        <p class="code" aria-hidden="true"><?= $code ?></p>
        <h1><?= $h($title) ?><span class="vh"> (<?= $L('errore', 'error') ?> <?= $code ?>)</span></h1>
        <p class="what"><?= $h($what) ?></p>
        <p class="todo"><?= $h($todo) ?></p>
        <?php if ($code === 404 || $code === 403 || $code === 410): ?><p><code class="path"><?= $h($shown) ?></code></p><?php endif; ?>
        <div class="acts">
            <?php if ($retry && ($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'GET'): ?>
                <sav-button variant="primary" icon="refresh" href="<?= $h((string)($_SERVER['REQUEST_URI'] ?? '/')) ?>"><?= $L('Riprova', 'Try again') ?></sav-button>
            <?php endif; ?>
            <?php if ($app): ?>
                <sav-button <?= $retry ? 'appearance="outline"' : 'variant="primary"' ?> href="/<?= $app ?>/"><?= $L("Apri $appName", "Open $appName") ?></sav-button>
                <sav-button appearance="outline" href="/<?= $lq ?>"><?= $L('Vai a SavOffice', 'Go to SavOffice') ?></sav-button>
            <?php else: ?>
                <sav-button <?= $retry ? 'appearance="outline"' : 'variant="primary"' ?> href="/<?= $lq ?>"><?= $L('Vai a SavOffice', 'Go to SavOffice') ?></sav-button>
            <?php endif; ?>
            <?php if ($server): ?>
                <sav-button appearance="ghost" href="/status/<?= $lq ?>"><?= $L('Stato dei servizi', 'Service status') ?></sav-button>
            <?php endif; ?>
        </div>
    </div>
</main>
<footer><?= $L('Errore', 'Error') ?> <?= $code ?> · <a href="/<?= $lq ?>">SavOffice</a> · <a href="/help/<?= $lq ?>"><?= $L('Guida', 'Help') ?></a></footer>
</body>
</html>
