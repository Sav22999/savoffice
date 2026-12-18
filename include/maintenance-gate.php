<?php
/**
 * Maintenance: while the file /.maintenance exists, every PHP request of the site answers "maintenance in progress"
 * (503): a page for the browsers, JSON for the APIs and the apps, for every project and app of the site.
 *
 * Who has the key sees the site as usual: open any page with ?maintenance=<maintenance_key of cron/credentials.php>
 * once, a cookie remembers it (7 days, or until ?maintenance=off), and a small badge on the pages says that the site
 * is under maintenance for everyone else.
 *
 * It runs before every PHP script (auto_prepend_file, written in /.user.ini by cron/maintenance.php?action=install),
 * so it is self-contained: no function, constant or global of its own. Without /.maintenance it costs one file check.
 * cron/maintenance.php (on, off, status) and cron/backup.php always pass: they check their own key; so do the admin
 * portal of the backups (/admin/, savdrive/api/backups.php: its masters only) and its accounts (/admin/users/,
 * savdrive/api/users.php: the same). The command line
 * (the cron jobs run by PHP) always passes.
 *
 * /.maintenance may be empty, or JSON: {"until": "2026-12-13 10:00", "note": {"it": "…", "en": "…"}} (time of Rome): at
 * "until" the maintenance is over by itself (the file is deleted at the first request after it). With "paths"
 * (["savbooks", "savmail", …]) only the addresses in those top folders wait, and the rest of the site stays open; without
 * it, the whole site (the admin portal writes "scope": "savoffice", to tell its own from the ones made elsewhere). See
 * /.maintenance-sample. Every 503 carries X-Maintenance: on, so the apps of SavOffice (assets/savoffice/savoffice.js) can
 * tell it from any other error and cover their page with a notice, also when they open from the cache as installed apps.
 */

// once per request: loaded by every page and API of SavOffice (require_once, first line), and by auto_prepend_file
// where /.user.ini sets it (cron/maintenance.php?action=install, for the whole site)
if (defined('SAVOFFICE_MAINTENANCE_GATE')) return;
define('SAVOFFICE_MAINTENANCE_GATE', true);

(static function (): void {
    if (PHP_SAPI === 'cli') return;
    $root = dirname(__DIR__);
    // MAINTENANCE_FILE: another place for the flag (a local test copy of the site, never the folder of the site itself)
    $flag = getenv('MAINTENANCE_FILE') ?: $root . '/.maintenance';
    if (!is_file($flag)) return;

    $path = (string)(parse_url((string)($_SERVER['REQUEST_URI'] ?? '/'), PHP_URL_PATH) ?: '/');
    // the built-in server of PHP (locally) passes the static files through PHP too; Apache serves them without it
    if (PHP_SAPI === 'cli-server' && substr($path, -4) !== '.php' && is_file($root . $path)) return;

    $raw = (string)@file_get_contents($flag);
    $info = json_decode($raw, true);
    if (!is_array($info)) $info = [];
    // a maintenance with an end ("until") is over at that time: the site opens again by itself
    if (!empty($info['until']) && is_string($info['until'])) {
        try {
            $end = new DateTime($info['until'], new DateTimeZone('Europe/Rome'));
        } catch (Exception $e) {
            $end = null;
        }
        if ($end && $end->getTimestamp() <= time()) {
            @unlink($flag);
            return;
        }
    }
    // a maintenance of a part of the site ("paths": ["savbooks", "savdrive", …]):
    // only the addresses in those folders wait, the rest of the site stays open
    if (isset($info['paths']) && is_array($info['paths'])) {
        $top = strtolower((string)strtok(ltrim($path, '/'), '/'));
        if ($top === '' || !in_array($top, array_map('strval', $info['paths']), true)) return;
    }
    // signing in to SavOffice (the API of SavDrive, where its session lives): the admin portal signs in through it during
    // the maintenance; everything else of SavOffice still waits, so an account that is not an administrator gets nothing
    if (preg_match('#^/savdrive/api/(index\.php)?$#', $path) && in_array($_GET['r'] ?? '', ['auth.config', 'auth.me', 'auth.login', 'auth.2fa.verify', 'auth.logout', 'auth.sav.start', 'auth.sav.callback'], true)) return;
    $credFile = getenv('CRON_CREDENTIALS') ?: $root . '/cron/credentials.php'; // another file: a test copy of the site
    $cron = is_file($credFile) ? (static function (string $f) { return require $f; })($credFile) : [];
    $key = is_array($cron) ? (string)($cron['maintenance_key'] ?? '') : '';
    $https = (!empty($_SERVER['HTTPS']) && strtolower((string)$_SERVER['HTTPS']) !== 'off') || strtolower((string)($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '')) === 'https';
    $cookie = 'savoffice_maintenance';
    $pass = strlen($key) >= 16 ? hash_hmac('sha256', 'savoffice maintenance bypass', $key) : '';

    // ?maintenance=<key> lets this browser in, ?maintenance=off lets it out; then the same address without it
    if (isset($_GET['maintenance']) && is_string($_GET['maintenance'])) {
        $given = $_GET['maintenance'];
        $in = $pass !== '' && hash_equals($key, $given);
        if ($in || $given === 'off') {
            setcookie($cookie, $in ? $pass : '', ['expires' => $in ? time() + 7 * 86400 : time() - 3600, 'path' => '/', 'secure' => $https, 'httponly' => true, 'samesite' => 'Lax']);
            $q = $_GET;
            unset($q['maintenance']);
            header('Cache-Control: no-store');
            header('Location: /' . ltrim($path, '/') . ($q ? '?' . http_build_query($q) : ''), true, 302); // always on this site
            exit;
        }
    }

    // (after ?maintenance=…, which works on them too) they check who asks by themselves: the scripts by their key, the backups of the admin portal by its masters (a
    // restore runs with the site in maintenance); its pages too (backups, users, settings: the switch of the maintenance, help)
    if (preg_match('#^/(cron/(maintenance|backup)\.php|savdrive/api/(backups|users)\.php|admin/(((help|users|settings)/)?index\.php)?|admin/(help|users|settings)/)$#', $path)) return;
    // the guide in the admin portal (/admin/help/): its API answers the administrators only (help/api/index.php)
    if (preg_match('#^/help/api/(index\.php)?$#', $path) && preg_match('/^(me|img|admin\.[a-z.]+)$/', (string)($_GET['r'] ?? ''))) return;

    // the language of the address (/it/…, ?lang=it), otherwise the one the browser prefers
    $lang = preg_match('#^/(it|en)/#', $path, $m) ? $m[1] : (in_array($_GET['lang'] ?? '', ['it', 'en'], true) ? $_GET['lang'] : '');
    if ($lang === '') foreach (explode(',', strtolower((string)($_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? ''))) as $l) {
        $l = substr(trim($l), 0, 2);
        if ($l === 'it' || $l === 'en') {
            $lang = $l;
            break;
        }
    }
    if ($lang === '') $lang = 'en';
    $accept = strtolower((string)($_SERVER['HTTP_ACCEPT'] ?? ''));
    $page = in_array($_SERVER['REQUEST_METHOD'] ?? 'GET', ['GET', 'HEAD'], true) && strpos($accept, 'text/html') !== false
        && !preg_match('#/(api|dav)(/|$)#', $path);

    if ($pass !== '' && hash_equals($pass, (string)($_COOKIE[$cookie] ?? ''))) {
        header('X-Maintenance: bypass');
        // a badge on the pages (only the pages: never JSON, files or streams)
        if ($page) ob_start(static function (string $html) use ($lang): string {
            foreach (headers_list() as $h) if (stripos($h, 'content-type:') === 0 && stripos($h, 'text/html') === false) return $html;
            $at = strripos($html, '</body>');
            if ($at === false) return $html;
            if (preg_match('/<html[^>]*\slang="(it|en)/i', $html, $m)) $lang = strtolower($m[1]); // the language of the page
            $text = $lang === 'it' ? 'Manutenzione in corso · tu vedi il sito' : 'Maintenance on · you can see the site';
            $badge = '<a href="?maintenance=off" title="' . ($lang === 'it' ? 'Tocca per uscire dalla manutenzione' : 'Tap to leave maintenance') . '" style="position:fixed;z-index:2147483647;left:50%;bottom:max(12px,env(safe-area-inset-bottom));transform:translateX(-50%);'
                . 'max-width:calc(100vw - 24px);box-sizing:border-box;padding:7px 14px;border-radius:999px;background:#b45309;color:#fff;font:600 13px/1.3 system-ui,sans-serif;text-decoration:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;box-shadow:0 4px 16px rgba(0,0,0,.25)">'
                . htmlspecialchars($text, ENT_QUOTES) . '</a>';
            return substr($html, 0, $at) . $badge . substr($html, $at);
        });
        return;
    }

    // everyone else: maintenance in progress
    $until = null;
    if (!empty($info['until']) && is_string($info['until'])) {
        try {
            $until = new DateTime($info['until'], new DateTimeZone('Europe/Rome'));
            if ($until->getTimestamp() <= time()) $until = null;
        } catch (Exception $e) {
            $until = null;
        }
    }
    $note = is_array($info['note'] ?? null) ? (string)($info['note'][$lang] ?? $info['note']['en'] ?? '') : (string)($info['note'] ?? '');
    $t = $lang === 'it'
        ? ['title' => 'Manutenzione in corso', 'lede' => 'Stiamo facendo dei lavori su SavOffice. Torna tra poco: i tuoi dati sono al sicuro.', 'until' => 'Dovrebbe finire entro le %s.', 'retry' => 'Riprova', 'auto' => 'La pagina si riapre da sola quando i lavori sono finiti.']
        : ['title' => 'Maintenance in progress', 'lede' => 'We are working on SavOffice. Please come back shortly: your data is safe.', 'until' => 'It should be over by %s.', 'retry' => 'Try again', 'auto' => 'The page opens again by itself when the work is over.'];
    $when = '';
    if ($until) {
        $months = $lang === 'it' ? ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'] : ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
        $day = $until->format('Y-m-d') === date_create('now', new DateTimeZone('Europe/Rome'))->format('Y-m-d') ? '' : ($lang === 'it' ? ' del ' . $until->format('j') . ' ' . $months[(int)$until->format('n') - 1] : ' on ' . $months[(int)$until->format('n') - 1] . ' ' . $until->format('j'));
        $when = sprintf($t['until'], $until->format('H:i') . $day . ' (' . ($lang === 'it' ? 'ora italiana' : 'Italian time') . ')');
    }

    http_response_code(503);
    header('Retry-After: ' . ($until ? max(60, $until->getTimestamp() - time()) : 900));
    header('Cache-Control: no-store');
    header('X-Robots-Tag: noindex');
    header('X-Maintenance: on');
    header('X-Maintenance-Rev: ' . substr(hash('sha256', $raw), 0, 12)); // another end or message: the open pages show it
    if (!$page) {
        header('Content-Type: application/json; charset=utf-8');
        // note: as written in /.maintenance (a text, or {"it", "en"}), for the apps that show it in their own language
        // (assets/savoffice/savoffice.js covers every app of SavOffice with a notice)
        echo json_encode(['error' => 'maintenance', 'message' => trim($t['title'] . '. ' . $when . ' ' . $note), 'until' => $until ? $until->format(DATE_ATOM) : null,
            'note' => is_array($info['note'] ?? null) || is_string($info['note'] ?? null) ? $info['note'] : null], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }
    header('Content-Type: text/html; charset=utf-8');
    $e = static function (string $s): string { return htmlspecialchars($s, ENT_QUOTES, 'UTF-8'); };
    // SavComponents in the Soft style, as SavOffice and its admin portal
    ?>
<!doctype html>
<html lang="<?= $lang ?>" class="sav-theme-auto">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <title><?= $e($t['title']) ?> · SavOffice</title>
    <meta name="robots" content="noindex">
    <meta name="theme-color" content="#f4f1f7" media="(prefers-color-scheme: light)">
    <meta name="theme-color" content="#170f1c" media="(prefers-color-scheme: dark)">
    <link rel="icon" href="/icons/favicon.svg" type="image/svg+xml">
    <script src="/assets/theme.js"></script>
    <link rel="stylesheet" href="/assets/sav/sav.css">
    <script src="/assets/sav/sav.js" defer></script>
    <style>
        body { margin: 0; }
        .so { min-height: 100vh; min-height: 100dvh; display: grid; place-items: center; padding: 1.5rem; box-sizing: border-box; }
        .so-card { width: min(32rem, 100%); }
        .so-in { display: grid; gap: .9rem; padding: .4rem; }
        .so-brand { display: inline-flex; align-items: center; gap: .5rem; font-size: 1.15rem; color: inherit; text-decoration: none; }
        .so-brand img { width: 28px; height: 28px; }
        .so h1 { margin: .4rem 0 0; font-size: 1.7rem; line-height: 1.2; }
        .so p { margin: 0; line-height: 1.55; }
        .so .lede { color: var(--sav-color-text-muted); font-size: var(--sav-font-size-lg); }
        .so-until { display: flex; gap: .55rem; align-items: flex-start; font-weight: 600; }
        .so-until svg { flex: none; margin-top: .15rem; color: var(--sav-color-warning, #b7791f); }
        .so-act { margin-top: .3rem; }
        .so small { color: var(--sav-color-text-muted); font-size: var(--sav-font-size-sm); }
    </style>
</head>
<body class="sav-base">
<main class="so">
    <sav-card class="so-card">
        <div class="so-in">
            <span class="so-brand"><img src="/icons/favicon.svg" alt="" width="28" height="28"><span>Sav<b>Office</b></span></span>
            <h1><?= $e($t['title']) ?></h1>
            <p class="lede"><?= $e($t['lede']) ?></p>
            <?php if ($when !== ''): ?><p class="so-until"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="6" width="20" height="8" rx="1"/><path d="M17 14v7"/><path d="M7 14v7"/><path d="M17 3v3"/><path d="M7 3v3"/><path d="M10 14 2.3 6.3"/><path d="m14 6 7.7 7.7"/><path d="m8 6 8 8"/></svg><span><?= $e($when) ?></span></p><?php endif; ?>
            <?php if ($note !== ''): ?><p><?= $e($note) ?></p><?php endif; ?>
            <div class="so-act"><sav-button variant="primary" onclick="location.reload()"><?= $e($t['retry']) ?></sav-button></div>
            <small><?= $e($t['auto']) ?></small>
        </div>
    </sav-card>
</main>
<script>
// back by itself: asked every 30 s, right after the time it should end and when the tab is looked at again; the page
// opens as soon as it no longer answers with the maintenance (a passing 502 of the hosting is not the end), and shows
// the new time when the maintenance gets another end or message (X-Maintenance-Rev)
(function () {
    var end = <?= $until ? (int)$until->getTimestamp() * 1000 : 'NaN' ?>, rev = '<?= substr(hash('sha256', $raw), 0, 12) ?>', busy = false;
    function check() {
        if (busy || !window.fetch) return;
        busy = true;
        fetch(location.href, { method: 'HEAD', cache: 'no-store', credentials: 'same-origin' }).then(function (r) {
            busy = false;
            var on = r.headers.get('X-Maintenance') === 'on';
            if ((!on && r.status < 500) || (on && r.headers.get('X-Maintenance-Rev') && r.headers.get('X-Maintenance-Rev') !== rev)) location.reload();
        }, function () { busy = false; });
    }
    setInterval(check, 30000);
    if (end > Date.now()) setTimeout(check, Math.min(end - Date.now() + 2000, 2147483000));
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') check(); });
})();
</script>
</body>
</html>
<?php
    exit;
})();
