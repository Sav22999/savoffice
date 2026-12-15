<?php
/**
 * Maintenance of the whole site: switches it on and off and says whether it works. See README.md.
 *
 *   …/cron/maintenance.php?key=SECRET_KEY                                   how it is (on or off, the gate, the key)
 *   …/cron/maintenance.php?key=SECRET_KEY&action=on[&until=2026-12-13 10:00][&note_it=…&note_en=…]
 *   …/cron/maintenance.php?key=SECRET_KEY&action=off
 *   …/cron/maintenance.php?key=SECRET_KEY&action=install                    once: hooks the gate to every PHP request
 *   php maintenance.php status|on|off|install [--until="2026-12-13 10:00"] [--note_it=…] [--note_en=…]
 *
 * "on" writes /.maintenance, "off" deletes it (doing that by FTP works the same). While it is on, every page and API of
 * the site answers "maintenance in progress" (../include/maintenance-gate.php), except for who opened a page with
 * ?maintenance=<maintenance_key of credentials.php>. This script and backup.php keep working, to switch it off and to
 * make a backup before the work.
 *
 * "install" writes, in /.user.ini, auto_prepend_file with the real path of the gate on this server (PHP as FastCGI or
 * FPM reads it, within 5 minutes). The pages and APIs of SavOffice load the gate by themselves (their first line), so the
 * maintenance of SavOffice works without it; install is for the rest of the site. The status says whether the gate is
 * really running; if not (PHP as an Apache module), it gives the line to put in /.htaccess instead. /.user.ini is of
 * this server only: never in git.
 */

declare(strict_types=1);

header('Content-Type: application/json');
header('X-Robots-Tag: noindex, nofollow');
header('Cache-Control: no-store');

function finish_maintenance(int $status, array $body): void
{
    http_response_code($status);
    echo json_encode($body, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) . "\n";
    exit($status === 200 ? 0 : 1);
}

$cron = is_file(__DIR__ . '/credentials.php') ? require __DIR__ . '/credentials.php' : [];
if (!is_array($cron)) $cron = [];
$cli = PHP_SAPI === 'cli';
if (!$cli) {
    $key = (string)($cron['cron_key'] ?? '');
    if (strlen($key) < 32) finish_maintenance(503, ['error' => 'cron_key is not configured']);
    if (!hash_equals($key, (string)($_GET['key'] ?? ''))) finish_maintenance(403, ['error' => 'forbidden']);
}

// the arguments: ?action=…&until=… or "on --until=…"
$arg = static function (string $name) use ($cli): string {
    if (!$cli) return trim((string)($_GET[$name] ?? ''));
    foreach ($GLOBALS['argv'] ?? [] as $a) if (strpos($a, "--$name=") === 0) return trim(substr($a, strlen($name) + 3));
    return '';
};
$action = $cli ? (string)($argv[1] ?? 'status') : ($arg('action') ?: 'status');

$root = dirname(__DIR__);
$flag = getenv('MAINTENANCE_FILE') ?: $root . '/.maintenance'; // another place: a local test copy (as the gate)
$gate = realpath($root . '/include/maintenance-gate.php') ?: $root . '/include/maintenance-gate.php';
$ini = $root . '/.user.ini';

if ($action === 'on') {
    $info = ['since' => date_create('now', new DateTimeZone('Europe/Rome'))->format('Y-m-d H:i')];
    $until = $arg('until');
    if ($until !== '') {
        try {
            $info['until'] = (new DateTime($until, new DateTimeZone('Europe/Rome')))->format('Y-m-d H:i');
        } catch (Exception $e) {
            finish_maintenance(422, ['error' => 'until: use a date and time such as 2026-12-13 10:00 (time of Rome)']);
        }
    }
    $note = array_filter(['it' => mb_substr($arg('note_it'), 0, 300), 'en' => mb_substr($arg('note_en'), 0, 300)], 'strlen');
    if ($note) $info['note'] = $note;
    if (@file_put_contents($flag, json_encode($info, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE) . "\n") === false) finish_maintenance(500, ['error' => 'the site folder is not writable: create the file .maintenance by FTP']);
} elseif ($action === 'off') {
    if (is_file($flag) && !@unlink($flag)) finish_maintenance(500, ['error' => 'cannot delete .maintenance: delete it by FTP']);
} elseif ($action === 'install') {
    // keeps every other setting of /.user.ini; refuses to replace another auto_prepend_file
    $text = is_file($ini) ? (string)file_get_contents($ini) : '';
    $line = 'auto_prepend_file = "' . $gate . '"';
    if (preg_match('/^\s*auto_prepend_file\s*=\s*"?([^"\r\n]*)"?\s*$/mi', $text, $m)) {
        if (trim($m[1]) !== $gate) finish_maintenance(409, ['error' => '.user.ini already has another auto_prepend_file', 'current' => trim($m[1]), 'wanted' => $gate]);
    } else {
        $text = rtrim($text) . ($text === '' ? '' : "\n") . "; the maintenance gate of the site (cron/maintenance.php?action=install)\n$line\n";
        if (@file_put_contents($ini, $text) === false) finish_maintenance(500, ['error' => 'the site folder is not writable', 'add_to_user_ini' => $line]);
    }
} elseif ($action !== 'status') {
    finish_maintenance(422, ['error' => 'action: status, on, off or install']);
}

$info = is_file($flag) ? json_decode((string)file_get_contents($flag), true) : null;
$active = $cli ? null : realpath((string)ini_get('auto_prepend_file')) === $gate;
$mkey = (string)($cron['maintenance_key'] ?? '');
$body = [
    'ok' => true,
    'maintenance' => is_file($flag),
    'since' => $info['since'] ?? null,
    'until' => $info['until'] ?? null,
    'note' => $info['note'] ?? null,
    'gate_running' => $active, // null from the command line: open the URL to know
    'user_ini' => is_file($ini) && strpos((string)file_get_contents($ini), $gate) !== false,
    'bypass_key_set' => strlen($mkey) >= 16,
];
if ($active === false) {
    $body['hint'] = is_file($ini)
        ? 'Within 5 minutes of the install the gate should run (PHP reads .user.ini again). If it still does not, PHP runs as an Apache module: add the line to /.htaccess.'
        : 'Run action=install once.';
    $body['htaccess_line'] = 'php_value auto_prepend_file "' . $gate . '"';
}
if (!$body['bypass_key_set']) $body['hint_key'] = 'Set maintenance_key (at least 16 characters) in cron/credentials.php to see the site during maintenance with ?maintenance=KEY.';
finish_maintenance(200, $body);
