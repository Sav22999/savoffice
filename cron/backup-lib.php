<?php
/**
 * Backups of the site: what the nightly job (backup.php) and the admin portal (../savdrive/api/backups.php, the page
 * /admin/) share. See README.md, «Backups». Only functions, classes and constants: nothing runs here.
 *
 *   - Databases: one file per database, db-<database>-<stamp>.sql.gz.enc, every day (SQL compressed with gzip).
 *   - Files: the storage folder of SavDrive (every file of SavOffice) in a tar. A FULL copy (files-<stamp>.tar.enc) once
 *     every backup_full_days (7), and on the other days an INCREMENTAL one (files-<stamp>.inc.tar.enc) with only the files
 *     new or changed since the backup before. A full copy and the incremental ones after it are a "chain"; the last
 *     backup_full_keep chains (2) are kept, a chain is deleted whole. Every files backup starts with its manifest
 *     (.backup/manifest.tsv, also kept in .work/manifests/): every file there was at that moment, with its size and date,
 *     and whether this backup holds it. Restoring the day D takes, for every file of the manifest of D, the backup of the
 *     chain that holds that version.
 *   - Every file is encrypted as `openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -md sha256` does (backup_password).
 *   - A job (a backup, a check, a restore) works for a few seconds or minutes, saves where it is and goes on at the next
 *     call: the hosting stops long requests. One at a time (the lock of .work).
 */

declare(strict_types=1);

if (realpath((string)($_SERVER['SCRIPT_FILENAME'] ?? '')) === __FILE__) { http_response_code(404); exit; }

require_once __DIR__ . '/../identity/storage.php';
require_once __DIR__ . '/../identity/suite.php'; // SUITE_APPS: what is SavOffice (its databases, its maintenance)

const BACKUP_ITER = 200000;      // PBKDF2 rounds, as in the openssl command
const ROWS_PER_QUERY = 500;      // rows read at a time (fewer for tables with pictures, see dump_table)
const STATEMENT_BYTES = 1048576; // an INSERT holds rows up to about 1 MB
const READ_BYTES = 4194304;      // a piece of a file
const MANIFEST_NAME = '.backup/manifest.tsv';
const MANIFEST_HEAD = '# savoffice backup manifest';
const GONE_NAME = '.backup/gone.tsv'; // the files of the manifest deleted while the backup was made (at the end of the tar)

// ---------------------------------------------------------------- settings, folder, lock, state

/** The settings of cron/credentials.php, with their defaults. */
function backup_config(): array
{
    static $c = null;
    if ($c !== null) return $c;
    $file = getenv('CRON_CREDENTIALS') ?: __DIR__ . '/credentials.php';
    $cron = is_file($file) ? (static fn(string $f) => require $f)($file) : [];
    if (!is_array($cron)) $cron = [];
    $hour = max(0, min(23, (int)($cron['backup_hour'] ?? 3)));
    $until = is_array($cron) && array_key_exists('backup_until', $cron) ? $cron['backup_until'] : 2; // null: no end (?? would not tell)
    $until = $until === null || $until === false || (int)$until < 0 || (int)$until > 23 || (int)$until === $hour ? null : (int)$until;
    return $c = [
        'cron' => $cron,
        'password' => (string)($cron['backup_password'] ?? ''),
        'dir' => rtrim((string)($cron['backup_dir'] ?? '') ?: __DIR__ . '/backups', '/\\'),
        'keep' => max(1, (int)($cron['backup_keep'] ?? 7)),
        'files' => (bool)($cron['backup_files'] ?? true),
        'full_days' => max(1, (int)($cron['backup_full_days'] ?? 7)),
        'full_keep' => max(1, (int)($cron['backup_full_keep'] ?? 2)),
        'hour' => $hour,
        'until' => $until,
        'seconds' => max(20, (int)($cron['backup_seconds'] ?? 200)),
        'mbps' => max(0.0, (float)($cron['backup_mbps'] ?? 20)),
    ];
}

/** Why backups cannot run, or null. */
function backup_problem(array $cfg): ?string
{
    if (strlen($cfg['password']) < 16) return 'backup_password is not configured (at least 16 characters, in cron/credentials.php)';
    if (!function_exists('openssl_encrypt') || !function_exists('deflate_init')) return 'the openssl and zlib extensions of PHP are needed';
    return null;
}

/** The backup folder and its work folder (.work: lock, state, lists, manifests), made when missing. Answers .work. */
function backup_folders(array $cfg): string
{
    $dir = $cfg['dir'];
    if (!is_dir($dir) && !@mkdir($dir, 0750, true) && !is_dir($dir)) throw new RuntimeException('the backup folder cannot be created');
    if (!is_file("$dir/.htaccess")) @file_put_contents("$dir/.htaccess", "<IfModule mod_authz_core.c>\n  Require all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\n  Order allow,deny\n  Deny from all\n</IfModule>\n");
    $work = "$dir/.work";
    foreach ([$work, "$work/manifests"] as $d) if (!is_dir($d) && !@mkdir($d, 0750, true) && !is_dir($d)) throw new RuntimeException('the backup folder is not writable');
    return $work;
}

/** The lock of the backups: one job at a time. $wait: seconds to wait for it. Null when someone else has it. */
function backup_lock(string $work, int $wait = 0)
{
    $lock = @fopen("$work/lock", 'c');
    if (!$lock) return null;
    $until = microtime(true) + $wait;
    do {
        if (flock($lock, LOCK_EX | LOCK_NB)) return $lock;
        if ($wait > 0) usleep(250000);
    } while (microtime(true) < $until);
    fclose($lock);
    return null;
}

/**
 * The address of the site (https://host), for the calls a backup makes to itself: the one of this request when it came
 * through the web (kept in .work/site.json), else the last one kept (the cron may run from the command line). '' if none.
 */
function backup_site(string $work): string
{
    $host = PHP_SAPI === 'cli' ? '' : strtolower((string)($_SERVER['HTTP_HOST'] ?? ''));
    if ($host !== '' && preg_match('/^[a-z0-9.-]+(:\d+)?$/', $host)) {
        $https = (!empty($_SERVER['HTTPS']) && strtolower((string)$_SERVER['HTTPS']) !== 'off') || strtolower((string)($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '')) === 'https';
        $site = ($https ? 'https://' : 'http://') . $host;
        if ((load_json("$work/site.json", [])['url'] ?? '') !== $site) {
            try {
                save_json("$work/site.json", ['url' => $site]);
            } catch (Throwable $e) {
            }
        }
        return $site;
    }
    return (string)(load_json("$work/site.json", [])['url'] ?? '');
}

/**
 * A backup in progress goes on by itself, without waiting for the cron or the page that started it: once a call has
 * let go of the lock, while that backup is not complete, it asks cron/backup.php for the next call and does not wait
 * for it (the next call works on by itself, ignore_user_abort). The nightly one only inside its hours (backup_in_window:
 * outside them it waits for the next night), one started by hand at any hour. Once it is complete, the check of what it
 * made (backup_check_file, auto_check) goes on the same way, at any hour, until every backup made is checked. $n: how
 * many calls in a row so far, a bound against a backup that never ends. When the request does not get through, the
 * cron (every 30 minutes) goes on and asks again.
 */
function backup_chain(array $cfg, string $work, int $n = 0): void
{
    if ($n >= 1000 || !function_exists('curl_init')) return;
    $s = load_state($work);
    if ($s['db'] || $s['files']) {
        if (is_file(backup_pause_file($work))) return;
        if (empty($s['db']['forced']) && empty($s['files']['forced']) && !backup_in_window($cfg)) return;
    } elseif (!is_file(backup_check_file($work))) {
        return; // nothing in progress, nothing made to check
    }
    $key = (string)($cfg['cron']['cron_key'] ?? '');
    $site = backup_site($work);
    if (strlen($key) < 32 || $site === '') return;
    $ch = curl_init($site . '/cron/backup.php?key=' . rawurlencode($key) . '&chain=' . ($n + 1));
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT_MS => 2000, CURLOPT_TIMEOUT_MS => 2500,
        CURLOPT_NOSIGNAL => true, CURLOPT_USERAGENT => 'SavOffice backup']);
    @curl_exec($ch); // the answer comes when that call ends: only sent, never awaited
}

/** The time this call may still work (set by whoever starts it). */
function backup_deadline(float $seconds): void
{
    $GLOBALS['BACKUP_DEADLINE'] = microtime(true) + $seconds;
    $GLOBALS['BACKUP_PACE'] = null;
}

/**
 * Out of time, or asked to stop or to pause (backup_stop_file, backup_pause_file, looked at once a second): the call
 * ends at its next step.
 */
function out_of_time(): bool
{
    static $seen = 0.0, $asked = false;
    if (microtime(true) > (float)($GLOBALS['BACKUP_DEADLINE'] ?? INF)) return true;
    $files = $GLOBALS['BACKUP_HALT_FILES'] ?? [];
    if ($files && !$asked && microtime(true) - $seen > 1) {
        $seen = microtime(true);
        foreach ($files as $f) {
            clearstatcache(true, $f);
            if (is_file($f)) $asked = true;
        }
    }
    return $asked;
}

/**
 * Where the pause of the backup in progress is kept (backup.pause in the portal; {by, at}): while it is there nobody
 * works on that backup, until backup.resume takes it away. At the hour of the next backup a paused one is discarded
 * and the new one starts (backup_run).
 */
function backup_pause_file(string $work): string
{
    return "$work/paused.json";
}

/**
 * Set when a backup is complete: what it made is checked at once by itself (auto_check, the newest first), at any hour,
 * call after call (backup_chain), and the flag goes when no backup is left to check.
 */
function backup_check_file(string $work): string
{
    return "$work/checknow.json";
}

/** Where "stop the backup in progress" is asked (backup.stop in the portal): the call at work sees it and stops. */
function backup_stop_file(string $work): string
{
    return "$work/stop.json";
}

/**
 * A backup that did not end (why: stopped, discarded when paused at the hour of the next one, abandoned when it no
 * longer moved), kept in .work/ended.json for the list of the portal: what of it is missing (the databases not saved,
 * how far the files got). The last 10, of the last 30 days. $s: the state with the parts that did not end.
 */
function backup_note_ended(string $work, array $s, string $why, string $by = ''): void
{
    $notes = load_json("$work/ended.json", []);
    foreach (['db', 'files'] as $k) {
        $p = $s[$k] ?? null;
        $st = (string)($p['stamp'] ?? '');
        if (!$p || $st === '') continue;
        $i = null;
        foreach ($notes as $j => $n) if (($n['stamp'] ?? '') === $st) $i = $j;
        if ($i === null) $notes[] = ['stamp' => $st];
        $i ??= array_key_last($notes);
        $notes[$i] = ['why' => $why, 'at' => time(), 'by' => $by] + $notes[$i]; // the last word on that backup
        if ($k === 'db') {
            $done = (array)($p['done'] ?? []);
            $left = array_filter((array)($p['dbs'] ?? []), fn($d) => !in_array($d['out'] ?? '', $done, true));
            $notes[$i]['db'] = ['missing' => array_values(array_map(fn($d) => db_file_name((string)($d['name'] ?? '')), $left)), 'of' => count((array)($p['dbs'] ?? []))];
        } else {
            $notes[$i]['files'] = array_intersect_key($p, array_flip(['kind', 'files_done', 'files_total', 'bytes_done', 'bytes_total']))
                + ['kind' => !empty($p['full']) ? 'full' : null];
        }
    }
    $notes = array_slice(array_values(array_filter($notes, fn($n) => time() - (int)($n['at'] ?? 0) < 30 * 86400)), -10);
    try {
        save_json("$work/ended.json", $notes);
    } catch (Throwable $e) {
        error_log('Backup: the list of the backups that did not end cannot be written');
    }
}

/**
 * Stops the backup in progress: its unfinished files deleted, its state emptied (the next one starts at its hour), a
 * line in the history. The caller has the lock. False when nothing was in progress.
 */
function backup_stop(array $cfg, string $work, string $by = ''): bool
{
    $asked = load_json(backup_stop_file($work), []);
    @unlink(backup_stop_file($work));
    @unlink(backup_pause_file($work));
    $s = load_state($work);
    if (!$s['db'] && !$s['files']) return false;
    $stamps = [];
    foreach (['db', 'files'] as $k) if ($s[$k]) $stamps[$k] = (string)($s[$k]['stamp'] ?? '?');
    foreach (glob($cfg['dir'] . '/*.part') ?: [] as $f) foreach ($stamps as $st) if (strpos(basename($f), $st) !== false) @unlink($f);
    backup_note_ended($work, $s, 'stopped', $by !== '' ? $by : (string)($asked['by'] ?? ''));
    $s['db'] = $s['files'] = null;
    save_state($work, $s);
    backup_log($work, 'stopped', ['kinds' => array_keys($stamps), 'stamp' => $stamps['files'] ?? $stamps['db'], 'by' => $by !== '' ? $by : (string)($asked['by'] ?? '')]);
    return true;
}

/**
 * The speed limit (backup_mbps, MB per second; 0: none): after each piece read, a pause long enough that the average of
 * this call stays under it, so the disk is left to the site too. Never past the end of the call.
 */
function backup_pace(int $bytes, array $cfg): void
{
    if ($cfg['mbps'] <= 0 || $bytes <= 0) return;
    $p = &$GLOBALS['BACKUP_PACE'];
    if (!is_array($p)) $p = ['t' => microtime(true), 'b' => 0];
    $p['b'] += $bytes;
    $ahead = $p['b'] / ($cfg['mbps'] * 1048576) - (microtime(true) - $p['t']);
    $room = (float)($GLOBALS['BACKUP_DEADLINE'] ?? INF) - microtime(true);
    if ($ahead > 0.01) usleep((int)(min($ahead, max(0, $room)) * 1e6));
}

function load_json(string $file, array $default): array
{
    $v = is_file($file) ? json_decode((string)file_get_contents($file), true) : null;
    return is_array($v) ? $v : $default;
}

function save_json(string $file, array $v): void
{
    if (@file_put_contents("$file.tmp", json_encode($v, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)) === false || !@rename("$file.tmp", $file)) {
        throw new RuntimeException('the backup folder is not writable');
    }
}

/**
 * The state of the nightly backups: when the databases and the files were last backed up, and the backup of each still
 * in progress (db, files). A state of the first version (one "phase") starts again from here.
 */
function load_state(string $work): array
{
    $s = load_json("$work/state.json", []);
    if (isset($s['phase'])) {
        $last = $s['phase'] === 'idle' ? (int)($s['last'] ?? 0) : 0;
        $s = ['last_db' => $last, 'last_files' => $last];
    }
    return $s + ['last_db' => 0, 'last_files' => 0, 'db' => null, 'files' => null];
}

function save_state(string $work, array $s): void
{
    save_json("$work/state.json", $s);
}

/** A line of the history the portal shows (the last 60). */
function backup_log(string $work, string $what, array $info = []): void
{
    $h = load_json("$work/history.json", []);
    array_unshift($h, ['at' => time(), 'what' => $what] + $info);
    try {
        save_json("$work/history.json", array_slice($h, 0, 60));
    } catch (Throwable $e) {
        error_log('Backup: the history cannot be written');
    }
}

/** Whether now is inside the hours of the backups (backup_hour to backup_until, Rome time; always without backup_until). */
function backup_in_window(array $cfg, ?int $now = null): bool
{
    if ($cfg['until'] === null) return true;
    $h = (int)date('G', $now ?? time());
    [$a, $b] = [$cfg['hour'], $cfg['until']];
    return $a < $b ? $h >= $a && $h < $b : $h >= $a || $h < $b;
}

/** The last time a backup was due (the last backup_hour:00 not in the future). */
function backup_due(array $cfg, ?int $now = null): int
{
    $now = $now ?? time();
    $due = (int)strtotime(date('Y-m-d', $now) . sprintf(' %02d:00:00', $cfg['hour']));
    return $due > $now ? (int)strtotime('-1 day', $due) : $due;
}

// ---------------------------------------------------------------- the encrypted files (openssl enc compatible)

/**
 * AES-256-CBC with the key and IV of PBKDF2-SHA256 over a random salt, written as "Salted__" + salt + ciphertext, as
 * openssl enc -pbkdf2 does. With gzip, each call writes one gzip member: gunzip reads the members one after the other.
 * pause() keeps what is needed to go on (the last block, the bytes not yet a whole block, the size of the file, the
 * SHA-256 of what is written so far); finish() answers the SHA-256 of the whole file, kept to check it later.
 */
final class SealedFile
{
    private $fh;
    private string $key;
    private string $iv;
    private string $tail = '';
    private $z = null;
    private int $level;
    private $sum = null;

    private function __construct($fh, string $key, string $iv, int $level)
    {
        $this->fh = $fh;
        $this->key = $key;
        $this->iv = $iv;
        $this->level = $level;
    }

    public static function derive(string $password, string $salt): array
    {
        $k = hash_pbkdf2('sha256', $password, $salt, BACKUP_ITER, 48, true);
        return [substr($k, 0, 32), substr($k, 32, 16)];
    }

    public static function create(string $path, string $password, int $level): self
    {
        $fh = @fopen($path, 'wb');
        if (!$fh) throw new RuntimeException('the backup folder is not writable');
        $salt = random_bytes(8);
        [$key, $iv] = self::derive($password, $salt);
        $f = new self($fh, $key, $iv, $level);
        $f->sum = hash_init('sha256');
        $f->out('Salted__' . $salt);
        return $f;
    }

    public static function resume(string $path, string $password, array $st, int $level): self
    {
        $fh = @fopen($path, 'c+b');
        if (!$fh) throw new RuntimeException('the backup in progress cannot be opened');
        $head = (string)fread($fh, 16);
        if (strlen($head) !== 16 || strncmp($head, 'Salted__', 8) !== 0) throw new RuntimeException('the backup in progress is damaged');
        [$key] = self::derive($password, substr($head, 8, 8));
        ftruncate($fh, (int)$st['size']); // what a call stopped half-way wrote after the last pause goes
        fseek($fh, 0, SEEK_END);
        $f = new self($fh, $key, (string)hex2bin((string)$st['iv']), $level);
        $f->tail = (string)hex2bin((string)$st['tail']);
        if (!empty($st['sum'])) {
            $h = @unserialize((string)base64_decode((string)$st['sum']), ['allowed_classes' => ['HashContext']]);
            $f->sum = $h instanceof HashContext ? $h : null;
        }
        return $f;
    }

    private function out(string $bytes): void
    {
        if ($bytes === '') return;
        if (fwrite($this->fh, $bytes) !== strlen($bytes)) throw new RuntimeException('the disk is full');
        if ($this->sum) hash_update($this->sum, $bytes);
    }

    private function blocks(): void
    {
        $n = strlen($this->tail) - strlen($this->tail) % 16;
        if ($n === 0) return;
        $c = openssl_encrypt(substr($this->tail, 0, $n), 'aes-256-cbc', $this->key, OPENSSL_RAW_DATA | OPENSSL_ZERO_PADDING, $this->iv);
        if ($c === false) throw new RuntimeException('encryption failed');
        $this->iv = substr($c, -16);
        $this->tail = (string)substr($this->tail, $n);
        $this->out($c);
    }

    private function push(string $data): void
    {
        $this->tail .= $data;
        if (strlen($this->tail) >= 1048576) $this->blocks();
    }

    public function write(string $data): void
    {
        if ($data === '') return;
        if ($this->level > 0) {
            if ($this->z === null) $this->z = deflate_init(ZLIB_ENCODING_GZIP, ['level' => $this->level]);
            $data = (string)deflate_add($this->z, $data, ZLIB_NO_FLUSH);
        }
        $this->push($data);
    }

    private function endMember(): void
    {
        if ($this->z === null) return;
        $this->push((string)deflate_add($this->z, '', ZLIB_FINISH));
        $this->z = null;
    }

    /** The end of this call: what the next one needs to go on. */
    public function pause(): array
    {
        $this->endMember();
        $this->blocks();
        fflush($this->fh);
        $size = (int)fstat($this->fh)['size'];
        fclose($this->fh);
        return ['iv' => bin2hex($this->iv), 'tail' => bin2hex($this->tail), 'size' => $size, 'sum' => $this->sum ? base64_encode(serialize($this->sum)) : null];
    }

    /** The end of the backup: the last block with its padding (PKCS#7). Answers the SHA-256 of the file (null if unknown). */
    public function finish(): ?string
    {
        $this->endMember();
        $this->blocks();
        $c = openssl_encrypt($this->tail, 'aes-256-cbc', $this->key, OPENSSL_RAW_DATA, $this->iv);
        if ($c === false) throw new RuntimeException('encryption failed');
        $this->out($c);
        fflush($this->fh);
        fclose($this->fh);
        return $this->sum ? hash_final($this->sum) : null;
    }
}

/**
 * An encrypted backup read back, from any point: in CBC a block needs only the one before it. The position of the reader
 * is a small array (at: the next encrypted byte, iv, skip: plain bytes to drop), saved between calls.
 */
final class OpenedFile
{
    public int $size;
    private $fh;
    private string $key;
    private string $iv0;

    public function __construct(string $path, string $password)
    {
        $fh = @fopen($path, 'rb');
        if (!$fh) throw new RuntimeException('the backup cannot be opened');
        $this->size = (int)fstat($fh)['size'];
        $head = (string)fread($fh, 16);
        if (strlen($head) !== 16 || strncmp($head, 'Salted__', 8) !== 0 || ($this->size - 16) % 16 !== 0 || $this->size < 32) {
            fclose($fh);
            throw new RuntimeException('damaged: not an encrypted backup, or cut');
        }
        $this->fh = $fh;
        [$this->key, $this->iv0] = SealedFile::derive($password, substr($head, 8, 8));
    }

    public function __destruct()
    {
        if ($this->fh) fclose($this->fh);
    }

    /** A reader from the start that also makes the SHA-256 of the file as it reads it (sum_of() at the end). */
    public function summing(): array
    {
        $h = hash_init('sha256');
        fseek($this->fh, 0);
        hash_update($h, (string)fread($this->fh, 16));
        return $this->at(0) + ['sum' => base64_encode(serialize($h))];
    }

    public static function sum_of(array $st): ?string
    {
        $h = empty($st['sum']) ? null : @unserialize((string)base64_decode((string)$st['sum']), ['allowed_classes' => ['HashContext']]);
        return $h instanceof HashContext ? hash_final($h) : null;
    }

    /** A reader at the plain byte $plain. */
    public function at(int $plain = 0): array
    {
        $blk = intdiv($plain, 16);
        $at = 16 + $blk * 16;
        if ($blk === 0) $iv = $this->iv0;
        else {
            fseek($this->fh, $at - 16);
            $iv = (string)fread($this->fh, 16);
        }
        return ['at' => $at, 'iv' => bin2hex($iv), 'skip' => $plain % 16];
    }

    /** The next plain bytes ('' at the end). The last block is checked: a wrong password or a cut file fails there. */
    public function read(array &$st, int $max = READ_BYTES): string
    {
        $left = $this->size - (int)$st['at'];
        if ($left <= 0) return '';
        $n = min($max - $max % 16, $left);
        fseek($this->fh, (int)$st['at']);
        $c = (string)fread($this->fh, $n);
        if (strlen($c) !== $n) throw new RuntimeException('the backup cannot be read');
        $last = (int)$st['at'] + $n >= $this->size;
        $p = openssl_decrypt($c, 'aes-256-cbc', $this->key, OPENSSL_RAW_DATA | ($last ? 0 : OPENSSL_ZERO_PADDING), (string)hex2bin((string)$st['iv']));
        if ($p === false) throw new RuntimeException('the end does not open: wrong backup_password, or the file is damaged');
        if (!empty($st['sum'])) {
            $h = unserialize((string)base64_decode((string)$st['sum']), ['allowed_classes' => ['HashContext']]);
            hash_update($h, $c);
            $st['sum'] = base64_encode(serialize($h));
        }
        $st['iv'] = bin2hex(substr($c, -16));
        $st['at'] = (int)$st['at'] + $n;
        if (!empty($st['skip'])) {
            $p = (string)substr($p, (int)$st['skip']);
            $st['skip'] = 0;
        }
        return $p;
    }
}

// ---------------------------------------------------------------- the databases

/**
 * The databases of the site: one entry per host and name, from the credentials.php of the projects (never cron/), or
 * only from the files listed in backup_db_files (paths from the root of the site, or absolute).
 */
function find_databases(): array
{
    $root = dirname(__DIR__);
    $only = backup_config()['cron']['backup_db_files'] ?? null;
    // the apps of SavOffice only (identity/suite.php): the games and the other projects of the site have their own life
    $files = is_array($only) ? array_map(fn($f) => $f[0] === '/' ? $f : $root . '/' . $f, array_filter($only, 'is_string')) : array_map(fn($a) => "$root/$a/credentials.php", SUITE_APPS);
    $read = static function (string $__file): array {
        $localhost_db = $username_db = $password_db = $database_name = null;
        require $__file;
        return [(string)$localhost_db, (string)$username_db, (string)$database_name];
    };
    $dbs = [];
    foreach ($files as $file) {
        if (!is_file($file) || realpath(dirname($file)) === realpath(__DIR__)) continue;
        try {
            [$host, $user, $name] = $read($file);
        } catch (Throwable $e) {
            continue;
        }
        if ($host === '' || $user === '' || $name === '') continue;
        $id = strtolower($host) . '|' . $name;
        if (!isset($dbs[$id])) $dbs[$id] = ['file' => strncmp($file, $root . '/', strlen($root) + 1) === 0 ? substr($file, strlen($root) + 1) : $file, 'name' => $name];
    }
    ksort($dbs);
    return array_values($dbs);
}

/** The name of a database as it is in the names of its backups. */
function db_file_name(string $name): string
{
    return (string)preg_replace('/[^A-Za-z0-9_-]/', '_', $name);
}

/** $snapshot: every table as at the same moment (a backup); without, for a restore. */
function connect_db(string $file, bool $snapshot = true): PDO
{
    $c = (static function (string $__file): array {
        $localhost_db = $username_db = $password_db = $database_name = null;
        require $__file;
        return [(string)$localhost_db, (string)$username_db, (string)$password_db, (string)$database_name];
    })($file[0] === '/' ? $file : dirname(__DIR__) . '/' . $file);
    [$host, $user, $pass, $name] = $c;
    $port = 3306;
    if (preg_match('/^(.+):(\d+)$/', $host, $m)) [$host, $port] = [$m[1], (int)$m[2]];
    $pdo = new PDO("mysql:host=$host;port=$port;dbname=$name;charset=utf8mb4", $user, $pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_STRINGIFY_FETCHES => true, // numbers exactly as the server writes them
        PDO::ATTR_TIMEOUT => 10,
    ]);
    $pdo->exec("SET time_zone = '+00:00'");
    if ($snapshot) {
        $pdo->exec('SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ');
        $pdo->exec('START TRANSACTION WITH CONSISTENT SNAPSHOT'); // within a call, every table as at the same moment
    }
    return $pdo;
}

function qi(string $name): string
{
    return '`' . str_replace('`', '``', $name) . '`';
}

/** Tables first, then views (which may read them). */
function list_tables(PDO $pdo): array
{
    $out = [];
    foreach (['BASE TABLE', 'VIEW'] as $type) {
        $st = $pdo->prepare('SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = ? ORDER BY TABLE_NAME');
        $st->execute([$type]);
        foreach ($st->fetchAll(PDO::FETCH_COLUMN) as $t) $out[] = ['name' => (string)$t, 'view' => $type === 'VIEW'];
    }
    return $out;
}

/**
 * One table, from where the last call left it ($pos: rows done, or the last key): CREATE first, then INSERTs.
 * Answers the new position, or null when the table is done.
 */
function dump_table(PDO $pdo, SealedFile $out, array $table, ?array $pos, array $cfg): ?array
{
    $t = $table['name'];
    if ($pos === null) {
        if ($table['view']) {
            $create = (string)($pdo->query('SHOW CREATE VIEW ' . qi($t))->fetch(PDO::FETCH_NUM)[1] ?? '');
            $create = (string)preg_replace('/\sDEFINER=`[^`]*`@`[^`]*`/', '', $create);
            $out->write("\n-- View $t\nDROP VIEW IF EXISTS " . qi($t) . ";\n$create;\n");
            return null;
        }
        $create = (string)($pdo->query('SHOW CREATE TABLE ' . qi($t))->fetch(PDO::FETCH_NUM)[1] ?? '');
        $out->write("\n-- Table $t\nDROP TABLE IF EXISTS " . qi($t) . ";\n$create;\n");
        $pos = ['rows' => 0, 'key' => null];
    }
    $st = $pdo->prepare('SELECT COLUMN_NAME, DATA_TYPE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? ORDER BY ORDINAL_POSITION');
    $st->execute([$t]);
    $cols = $st->fetchAll(PDO::FETCH_KEY_PAIR);
    $binary = [];
    foreach ($cols as $c => $type) if (preg_match('/blob|binary|bit|geometry|point|linestring|polygon/i', (string)$type)) $binary[$c] = true;
    $st = $pdo->prepare("SELECT COLUMN_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND CONSTRAINT_NAME = 'PRIMARY' ORDER BY ORDINAL_POSITION");
    $st->execute([$t]);
    $pk = $st->fetchAll(PDO::FETCH_COLUMN);
    $byKey = count($pk) === 1 && !isset($binary[$pk[0]]); // one key: the next rows are found by it, however far
    $batch = $binary ? 20 : ROWS_PER_QUERY; // rows with pictures can be big
    $head = 'INSERT INTO ' . qi($t) . ' (' . implode(', ', array_map('qi', array_keys($cols))) . ') VALUES ';
    while (true) {
        if ($byKey) {
            $sql = 'SELECT * FROM ' . qi($t) . ($pos['key'] !== null ? ' WHERE ' . qi($pk[0]) . ' > ' . $pdo->quote((string)$pos['key']) : '') . ' ORDER BY ' . qi($pk[0]) . " LIMIT $batch";
        } else {
            $sql = 'SELECT * FROM ' . qi($t) . ($pk ? ' ORDER BY ' . implode(', ', array_map('qi', $pk)) : '') . " LIMIT $batch OFFSET " . (int)$pos['rows'];
        }
        $rows = $pdo->query($sql)->fetchAll();
        $stmt = '';
        $bytes = 0;
        foreach ($rows as $r) {
            $vals = [];
            foreach ($r as $c => $v) {
                if ($v === null) $vals[] = 'NULL';
                elseif (isset($binary[$c])) $vals[] = $v === '' ? "''" : '0x' . bin2hex((string)$v);
                else $vals[] = $pdo->quote((string)$v);
            }
            $stmt .= ($stmt === '' ? $head : ",\n") . '(' . implode(',', $vals) . ')';
            if (strlen($stmt) >= STATEMENT_BYTES) {
                $bytes += strlen($stmt);
                $out->write($stmt . ";\n");
                $stmt = '';
            }
            $pos['rows']++;
            if ($byKey) $pos['key'] = $r[$pk[0]];
        }
        if ($stmt !== '') {
            $bytes += strlen($stmt);
            $out->write($stmt . ";\n");
        }
        backup_pace($bytes, $cfg);
        if (count($rows) < $batch) return null;
        if (out_of_time()) return $pos;
    }
}

/**
 * The databases of $s (dbs: [{file, name, out}], d: the one in progress), from where the last call left them; $save keeps
 * $s after each step. Answers true when all are done.
 */
function backup_databases(array &$s, array $cfg, callable $save): bool
{
    $dir = $cfg['dir'];
    while ($s['d'] < count($s['dbs'])) {
        $db = $s['dbs'][$s['d']];
        $part = "$dir/" . $db['out'] . '.part';
        $pdo = connect_db($db['file']);
        if (!isset($s['stream'])) {
            $out = SealedFile::create($part, $cfg['password'], 6);
            $out->write("-- Backup of the database {$db['name']}, " . gmdate('Y-m-d H:i:s') . " UTC\n"
                . "SET NAMES utf8mb4;\nSET time_zone = '+00:00';\nSET FOREIGN_KEY_CHECKS = 0;\nSET UNIQUE_CHECKS = 0;\nSET SQL_MODE = 'NO_AUTO_VALUE_ON_ZERO';\n");
            $s['tables'] = list_tables($pdo);
            $s['t'] = 0;
            $s['pos'] = null;
        } else {
            $out = SealedFile::resume($part, $cfg['password'], $s['stream'], 6);
        }
        while ($s['t'] < count($s['tables'])) {
            $s['pos'] = dump_table($pdo, $out, $s['tables'][$s['t']], $s['pos'], $cfg);
            if ($s['pos'] === null) $s['t']++;
            if (out_of_time() && $s['t'] < count($s['tables'])) {
                $s['stream'] = $out->pause();
                $pdo->exec('COMMIT');
                $save($s);
                return false;
            }
        }
        $out->write("\nSET FOREIGN_KEY_CHECKS = 1;\nSET UNIQUE_CHECKS = 1;\n-- End of the backup\n");
        $sum = $out->finish();
        $pdo->exec('COMMIT');
        if (!@rename($part, "$dir/" . $db['out'])) throw new RuntimeException('the backup cannot be completed');
        backup_sum_set($dir, $db['out'], $sum);
        unset($s['stream'], $s['tables'], $s['t'], $s['pos']);
        $s['d']++;
        $s['done'][] = $db['out'];
        $save($s);
        if (out_of_time() && $s['d'] < count($s['dbs'])) return false;
    }
    return true;
}

/** A new backup of these databases ($only: their names; all when empty): the state backup_databases() goes on from. */
function backup_databases_start(string $stamp, array $only = []): array
{
    $dbs = [];
    foreach (find_databases() as $db) {
        if ($only && !in_array($db['name'], $only, true)) continue;
        $db['out'] = 'db-' . db_file_name($db['name']) . "-$stamp.sql.gz.enc";
        $dbs[] = $db;
    }
    return ['stamp' => $stamp, 'since' => time(), 'dbs' => $dbs, 'd' => 0, 'done' => []];
}

// ---------------------------------------------------------------- the files

/** What the files backup holds: the storage folder of SavDrive, then the old folders of the apps not empty yet. */
function file_roots(): array
{
    $roots = ['storage' => suite_storage_drive()];
    foreach (['savpresentations', 'savwhiteboard', 'savsplits'] as $app) {
        $old = dirname(__DIR__) . "/$app/storage";
        if (is_dir($old) && realpath($old) !== realpath(suite_storage_app($app))) $roots["old-storage/$app"] = $old;
    }
    return $roots;
}

/** Where a file of a backup goes back: its place in the storage folder of today. Null for a name that is not one. */
function backup_disk_path(string $name): ?string
{
    if ($name === '' || strpos($name, "\0") !== false || strpos($name, '\\') !== false || preg_match('#(^|/)\.\.?(/|$)#', $name)) return null;
    if (strncmp($name, 'storage/', 8) === 0) return suite_storage_drive() . '/' . substr($name, 8);
    if (preg_match('#^old-storage/(sav[a-z]+)/(.+)$#', $name, $m)) return suite_storage_app($m[1]) . '/' . $m[2];
    return null;
}

/** Every file now: "<name in the tar>\t<size>\t<mtime>\t<path>" per line in $listFile. Answers [files, bytes]. */
function list_files(string $listFile): array
{
    $fh = fopen($listFile, 'wb');
    if (!$fh) throw new RuntimeException('the backup folder is not writable');
    $n = 0;
    $bytes = 0;
    foreach (file_roots() as $name => $root) {
        if (!is_dir($root)) continue;
        $it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($root, FilesystemIterator::SKIP_DOTS));
        foreach ($it as $f) {
            $base = $f->getFilename();
            if (!$f->isFile() || substr($base, -5) === '.part' || substr($base, -10) === '.restoring') continue; // still arriving
            $path = $f->getPathname();
            if (strpos($path, "\t") !== false || strpos($path, "\n") !== false) continue;
            fwrite($fh, $name . '/' . str_replace('\\', '/', substr($path, strlen($root) + 1)) . "\t" . (int)$f->getSize() . "\t" . (int)$f->getMTime() . "\t" . $path . "\n");
            $n++;
            $bytes += (int)$f->getSize();
        }
    }
    fclose($fh);
    return [$n, $bytes];
}

/** A manifest as [name => "size\tmtime\tin"] (in: 1 when that backup holds the file), with its head. Null when missing. */
function read_manifest(string $file, ?array &$head = null): ?array
{
    $fh = @fopen($file, 'rb');
    if (!$fh) return null;
    $first = (string)fgets($fh);
    if (strncmp($first, MANIFEST_HEAD, strlen(MANIFEST_HEAD)) !== 0) {
        fclose($fh);
        return null;
    }
    $p = explode("\t", rtrim($first, "\n"));
    $head = ['kind' => $p[2] ?? 'full', 'stamp' => $p[3] ?? '', 'prev' => ($p[4] ?? '-') === '-' ? null : $p[4]];
    $map = [];
    while (($line = fgets($fh)) !== false) {
        $c = strpos($line, "\t");
        if ($c !== false) $map[substr($line, 0, $c)] = rtrim(substr($line, $c + 1), "\n");
    }
    fclose($fh);
    return $map;
}

/** A tar (ustar) header; sizes of 8 GB or more in base-256, as GNU tar and bsdtar read them. */
function tar_header(string $name, int $size, int $mtime): string
{
    $prefix = '';
    if (strlen($name) > 100) {
        $cut = strrpos(substr($name, 0, 156), '/');
        if ($cut === false || strlen($name) - $cut - 1 > 100) throw new RuntimeException('name too long');
        [$prefix, $name] = [substr($name, 0, $cut), substr($name, $cut + 1)];
    }
    $sizeField = $size < 8589934592 ? sprintf('%011o', $size) . "\0" : "\x80" . str_pad(pack('J', $size), 11, "\0", STR_PAD_LEFT);
    $h = str_pad($name, 100, "\0") . "0000644\0" . "0000000\0" . "0000000\0" . $sizeField . sprintf('%011o', max(0, $mtime)) . "\0"
        . '        ' . '0' . str_repeat("\0", 100) . "ustar\0" . '00' . str_repeat("\0", 64) . "0000000\0" . "0000000\0" . str_pad($prefix, 155, "\0") . str_repeat("\0", 12);
    $sum = 0;
    for ($i = 0; $i < 512; $i++) $sum += ord($h[$i]);
    return substr_replace($h, sprintf('%06o', $sum) . "\0 ", 148, 8);
}

/** A tar header read back: [name, size, mtime, type], or null when its checksum is wrong. */
function tar_parse(string $h): ?array
{
    $sum = 0;
    for ($i = 0; $i < 512; $i++) $sum += $i >= 148 && $i < 156 ? 32 : ord($h[$i]);
    if ($sum !== octdec(trim(substr($h, 148, 8), " \0"))) return null;
    $name = rtrim(substr($h, 0, 100), "\0");
    if (substr($h, 257, 5) === 'ustar') {
        $prefix = rtrim(substr($h, 345, 155), "\0");
        if ($prefix !== '') $name = $prefix . '/' . $name;
    }
    $sf = substr($h, 124, 12);
    $size = ord($sf[0]) & 0x80 ? (int)unpack('J', substr($sf, 4, 8))[1] : (int)octdec(trim($sf, " \0"));
    return [$name, $size, (int)octdec(trim(substr($h, 136, 12), " \0")), $h[156]];
}

/**
 * Walks an encrypted tar from where $job left it, for the time left. $entry(name, size, mtime) says whether the bytes of
 * that file are wanted; $data(bytes) gets them; $done() follows the last ones. $job keeps: st (the reader), t (where the
 * tar is: buf, left, pad, zeros, entries, bytes). Answers true at the end of the tar.
 */
function walk_tar(OpenedFile $f, array &$job, callable $entry, callable $data, callable $done): bool
{
    $job['st'] = $job['st'] ?? (!empty($job['summing']) ? $f->summing() : $f->at(0));
    $t = &$job['t'];
    $t = ($t ?? []) + ['buf' => '', 'left' => 0, 'pad' => 0, 'want' => false, 'zeros' => 0, 'entries' => 0, 'bytes' => 0, 'end' => false];
    $buf = (string)hex2bin($t['buf']);
    while (true) {
        if (out_of_time()) {
            $t['buf'] = bin2hex($buf);
            return false;
        }
        $p = $f->read($job['st']);
        if ($p === '') {
            if (!$t['end'] && $t['zeros'] < 2) throw new RuntimeException('damaged: the tar is cut (it does not reach its end)');
            return true;
        }
        $i = 0;
        $len = strlen($p);
        while ($i < $len) {
            if ($t['left'] > 0) {
                $n = min($t['left'], $len - $i);
                if ($t['want']) $data(substr($p, $i, $n));
                $t['left'] -= $n;
                $t['bytes'] += $n;
                $i += $n;
                if ($t['left'] === 0 && $t['want']) $done();
                continue;
            }
            if ($t['pad'] > 0) {
                $n = min($t['pad'], $len - $i);
                $t['pad'] -= $n;
                $i += $n;
                continue;
            }
            $n = min(512 - strlen($buf), $len - $i);
            $buf .= substr($p, $i, $n);
            $i += $n;
            if (strlen($buf) < 512) break;
            $h = $buf;
            $buf = '';
            if ($t['end']) continue; // after the end: only zeros
            if (trim($h, "\0") === '') {
                if (++$t['zeros'] >= 2) $t['end'] = true;
                continue;
            }
            if ($t['zeros'] > 0) throw new RuntimeException('damaged: an empty block inside the tar');
            $e = tar_parse($h);
            if ($e === null) throw new RuntimeException($t['entries'] === 0 ? 'the start does not open: wrong backup_password, or the file is damaged' : 'damaged: a header of the tar is wrong (after ' . $t['entries'] . ' files)');
            [$name, $size, $mtime, $type] = $e;
            $t['entries']++;
            $t['left'] = $size;
            $t['pad'] = (512 - $size % 512) % 512;
            $t['want'] = ($type === '0' || $type === "\0") && $entry($name, $size, $mtime);
            if ($size === 0 && $t['want']) $done();
        }
    }
}

/** The files of $s (a files backup in progress), from where the last call left them. Answers true when the tar is complete. */
function backup_files(array &$s, array $cfg, string $work, callable $save): bool
{
    $part = $cfg['dir'] . '/' . $s['out'] . '.part';
    $out = isset($s['stream']) ? SealedFile::resume($part, $cfg['password'], $s['stream'], 0) : SealedFile::create($part, $cfg['password'], 0);
    if (!isset($s['stream'])) {
        // first the manifest: what there was, and what this backup holds
        $m = (string)file_get_contents("$work/files.manifest");
        $out->write(tar_header(MANIFEST_NAME, strlen($m), time()) . $m . str_repeat("\0", (512 - strlen($m) % 512) % 512));
    }
    $fh = fopen("$work/files.list", 'rb');
    if (!$fh) throw new RuntimeException('the list of the files is missing');
    fseek($fh, (int)$s['list_at']);
    while (true) {
        if (!isset($s['cur'])) {
            $line = fgets($fh);
            if ($line === false) break;
            [$name, $size, $mtime, $path] = explode("\t", rtrim($line, "\n"), 4) + [1 => 0, 2 => 0, 3 => ''];
            $s['list_at'] = ftell($fh);
            if (!is_file($path)) { // deleted meanwhile: said at the end of the tar
                $s['gone'] = ($s['gone'] ?? 0) + 1;
                @file_put_contents("$work/files.gone", "$name\n", FILE_APPEND);
                continue;
            }
            try {
                $out->write(tar_header($name, (int)$size, (int)$mtime));
            } catch (RuntimeException $e) {
                $s['skipped'] = ($s['skipped'] ?? 0) + 1;
                continue;
            }
            $s['cur'] = ['path' => $path, 'size' => (int)$size, 'at' => 0];
        }
        // the bytes of the file, as many as the manifest says (a file changed meanwhile is cut or filled with zeros)
        $c = &$s['cur'];
        $src = @fopen($c['path'], 'rb');
        if ($src) fseek($src, $c['at']);
        while ($c['at'] < $c['size']) {
            $want = min(READ_BYTES, $c['size'] - $c['at']);
            $buf = $src ? (string)fread($src, $want) : '';
            if ($buf === '') $buf = str_repeat("\0", $want);
            $out->write($buf);
            $c['at'] += strlen($buf);
            $s['bytes_done'] = ($s['bytes_done'] ?? 0) + strlen($buf);
            backup_pace(strlen($buf), $cfg);
            if (out_of_time() && $c['at'] < $c['size']) break;
        }
        if ($src) fclose($src);
        if ($c['at'] < $c['size']) {
            unset($c);
            break;
        }
        $pad = (512 - $c['size'] % 512) % 512;
        if ($pad) $out->write(str_repeat("\0", $pad));
        unset($c, $s['cur']);
        $s['files_done'] = ($s['files_done'] ?? 0) + 1;
        if (out_of_time()) break;
    }
    $more = isset($s['cur']) || fgets($fh) !== false;
    fclose($fh);
    if ($more) {
        $s['stream'] = $out->pause();
        $save($s);
        return false;
    }
    $gone = (string)@file_get_contents("$work/files.gone");
    if ($gone !== '') $out->write(tar_header(GONE_NAME, strlen($gone), time()) . $gone . str_repeat("\0", (512 - strlen($gone) % 512) % 512));
    $out->write(str_repeat("\0", 1024)); // the end of a tar
    $sum = $out->finish();
    if (!@rename($part, $cfg['dir'] . '/' . $s['out'])) throw new RuntimeException('the backup cannot be completed');
    backup_sum_set($cfg['dir'], $s['out'], $sum);
    @rename("$work/files.manifest", "$work/manifests/" . $s['stamp'] . '.tsv');
    @unlink("$work/files.list");
    @unlink("$work/files.gone");
    unset($s['stream']);
    $save($s);
    return true;
}

/**
 * A new files backup: the list of every file, compared with the manifest of the backup before. Full when it is time
 * (backup_full_days since the last full one), when asked ($full), or when the one before cannot be compared. Writes
 * files.list (what goes in the tar) and files.manifest. Answers the state backup_files() goes on from, or an error.
 */
function backup_files_start(array $cfg, string $work, string $stamp, bool $full): array
{
    [$n, $bytes] = list_files("$work/files.all");
    $have = list_backups($cfg['dir'])['files'];
    $prev = $have ? array_key_first($have) : null; // the last complete one
    $lastFull = null;
    foreach ($have as $st => $b) if ($b['kind'] === 'full') { $lastFull = $st; break; }
    $old = $prev !== null && !$full && $lastFull !== null && (time() - stamp_time($lastFull)) < $cfg['full_days'] * 86400 - 6 * 3600
        ? read_manifest("$work/manifests/$prev.tsv") : null;
    $kind = $old === null ? 'full' : 'inc';

    $in = fopen("$work/files.all", 'rb');
    $list = fopen("$work/files.list", 'wb');
    $man = fopen("$work/files.manifest", 'wb');
    if (!$in || !$list || !$man) throw new RuntimeException('the backup folder is not writable');
    fwrite($man, MANIFEST_HEAD . "\tv1\t$kind\t$stamp\t" . ($kind === 'inc' ? $prev : '-') . "\n");
    $take = 0;
    $takeBytes = 0;
    while (($line = fgets($in)) !== false) {
        [$name, $size, $mtime] = explode("\t", rtrim($line, "\n"), 4);
        $is = $kind === 'full' || ($old[$name] ?? null) === null || strncmp($old[$name], "$size\t$mtime\t", strlen("$size\t$mtime\t")) !== 0;
        fwrite($man, "$name\t$size\t$mtime\t" . ($is ? 1 : 0) . "\n");
        if ($is) {
            fwrite($list, $line);
            $take++;
            $takeBytes += (int)$size;
        }
    }
    fclose($in);
    fclose($list);
    fclose($man);
    @unlink("$work/files.all");
    @unlink("$work/files.gone");

    // room for this backup: for a full one the oldest chains go first, if needed (the newest is always kept)
    $need = (int)($takeBytes * 1.02) + 104857600;
    $free = @disk_free_space($cfg['dir']);
    if ($free !== false && $free < $need && $kind === 'full') {
        rotate_files($cfg, max(1, $cfg['full_keep'] - 1), $work);
        $free = @disk_free_space($cfg['dir']);
    }
    if ($free !== false && $free < $need) {
        @unlink("$work/files.list");
        @unlink("$work/files.manifest");
        return ['error' => 'no room on the disk for a ' . ($kind === 'full' ? 'full' : 'incremental') . ' copy of ' . round($takeBytes / 1048576) . ' MB'];
    }
    return ['stamp' => $stamp, 'since' => time(), 'kind' => $kind, 'prev' => $kind === 'inc' ? $prev : null,
        'out' => 'files-' . $stamp . ($kind === 'inc' ? '.inc' : '') . '.tar.enc',
        'files_all' => $n, 'bytes_all' => $bytes, 'files_total' => $take, 'bytes_total' => $takeBytes, 'files_done' => 0, 'bytes_done' => 0, 'list_at' => 0];
}

// ---------------------------------------------------------------- the backups there are, keeping the last ones

/** The time of a stamp (Y-m-d-Hi, Rome time). */
function stamp_time(string $stamp): int
{
    $d = DateTime::createFromFormat('Y-m-d-Hi', $stamp, new DateTimeZone('Europe/Rome'));
    return $d ? $d->getTimestamp() : 0;
}

/**
 * The complete backups in the folder, newest first: db => stamp => [file => bytes]; files => stamp => {file, bytes,
 * kind (full, inc), chain: the stamp of its full copy, or null for an incremental one without it}.
 */
function list_backups(string $dir): array
{
    $out = ['db' => [], 'files' => []];
    foreach (scandir($dir) ?: [] as $f) {
        if (preg_match('/^db-.*?(\d{4}-\d{2}-\d{2}-\d{4})\.sql\.gz\.enc$/', $f, $m)) $out['db'][$m[1]][$f] = (int)@filesize("$dir/$f");
        elseif (preg_match('/^files-(\d{4}-\d{2}-\d{2}-\d{4})(\.inc)?\.tar\.enc$/', $f, $m)) {
            $out['files'][$m[1]] = ['file' => $f, 'bytes' => (int)@filesize("$dir/$f"), 'kind' => empty($m[2]) ? 'full' : 'inc', 'chain' => null];
        }
    }
    ksort($out['files']);
    $chain = null;
    foreach ($out['files'] as $st => &$b) {
        if ($b['kind'] === 'full') $chain = $st;
        $b['chain'] = $chain;
    }
    unset($b);
    krsort($out['db']);
    krsort($out['files']);
    return $out;
}

/** The files backups needed to restore the day $stamp, oldest first (its full copy, then the incremental ones). */
function restore_chain(string $dir, string $stamp): array
{
    $files = list_backups($dir)['files'];
    if (!isset($files[$stamp]) || $files[$stamp]['chain'] === null) return [];
    $chain = $files[$stamp]['chain'];
    $out = [];
    foreach (array_reverse($files, true) as $st => $b) if ($b['chain'] === $chain && strcmp($st, $stamp) <= 0) $out[$st] = $b;
    return $out;
}

function rotate_db(array $cfg): int
{
    $gone = 0;
    foreach (array_slice(list_backups($cfg['dir'])['db'], $cfg['keep'], null, true) as $files) {
        foreach (array_keys($files) as $f) if (@unlink($cfg['dir'] . "/$f")) $gone++;
    }
    return $gone;
}

/** Keeps the last $keep chains of the files (a full copy with its incremental ones); older ones go whole. */
function rotate_files(array $cfg, int $keep, string $work): int
{
    $gone = 0;
    $chains = [];
    foreach (list_backups($cfg['dir'])['files'] as $st => $b) $chains[$b['chain'] ?? 'none'][] = $st;
    $n = 0;
    foreach ($chains as $chain => $stamps) {
        if ($chain !== 'none' && ++$n <= $keep) continue;
        foreach ($stamps as $st) {
            foreach ([$cfg['dir'] . "/files-$st.tar.enc", $cfg['dir'] . "/files-$st.inc.tar.enc"] as $f) if (is_file($f) && @unlink($f)) $gone++;
            @unlink("$work/manifests/$st.tsv");
        }
    }
    return $gone;
}

// ---------------------------------------------------------------- the nightly run

/**
 * One call of the backups: starts the backup of the day when it is due (or $force), goes on with the one in progress
 * while inside the hours (backup_hour to backup_until; a forced one at any hour). The databases first, then the files.
 * The caller has the lock and has set the deadline. Answers what it did, for the JSON of backup.php and the portal.
 * Then, with no backup in progress, the backups just made are checked (auto_check, backup-restore.php) in the time left,
 * and with $check (backup.php) the older ones not checked yet too, inside the hours.
 */
function backup_run(array $cfg, string $work, bool $force = false, bool $full = false, bool $check = false): array
{
    $s = load_state($work);
    $save = static function (array $x) use ($work, &$s, &$which): void {
        $s[$which] = $x;
        save_state($work, $s);
    };
    $job = load_json("$work/job.json", []);
    if ($job && empty($job['over']) && time() - (int)($job['seen'] ?? 0) < 3600) return ['ok' => true, 'skipped' => 'a check or a restore is in progress'];
    $GLOBALS['BACKUP_HALT_FILES'] = [backup_stop_file($work), backup_pause_file($work)];
    if (is_file(backup_stop_file($work))) { // asked while another call had the lock: stopped now
        backup_stop($cfg, $work);
        return ['ok' => true, 'stopped' => true];
    }

    $now = time();
    $due = backup_due($cfg, $now);
    $inside = backup_in_window($cfg, $now);
    $paused = is_file(backup_pause_file($work));
    if ($paused && !$s['db'] && !$s['files']) { // nothing left to pause
        @unlink(backup_pause_file($work));
        $paused = false;
    }
    // a paused backup is discarded at the hour of the next one, which starts in its place
    if ($paused && $inside && ($s['last_db'] < $due || ($cfg['files'] && $s['last_files'] < $due))) {
        $stamps = [];
        foreach (['db', 'files'] as $k) if ($s[$k]) $stamps[] = (string)($s[$k]['stamp'] ?? '?');
        foreach (glob($cfg['dir'] . '/*.part') ?: [] as $f) foreach ($stamps as $st) if (strpos(basename($f), $st) !== false) @unlink($f);
        backup_log($work, 'discarded', ['stamp' => $stamps[0] ?? '']);
        backup_note_ended($work, $s, 'discarded');
        $s['db'] = $s['files'] = null;
        save_state($work, $s);
        @unlink(backup_pause_file($work));
        $paused = false;
    }
    // a backup that has not moved for a week (a folder that cannot be read…) is given up
    foreach (['db', 'files'] as $k) {
        if ($s[$k] && $now - (int)($s[$k]['moved'] ?? $s[$k]['since']) > 7 * 86400) {
            foreach (glob($cfg['dir'] . '/*.part') ?: [] as $f) if (strpos($f, (string)($s[$k]['stamp'] ?? '?')) !== false) @unlink($f);
            backup_log($work, 'abandoned', ['kind' => $k, 'stamp' => $s[$k]['stamp'] ?? '']);
            backup_note_ended($work, [$k => $s[$k]], 'abandoned');
            $s[$k] = null;
        }
    }
    $started = false;
    $stamp = date('Y-m-d-Hi', $now);
    $idle = !$s['db'] && !$s['files']; // one at a time: while one is in progress (paused too) it goes on, no new one
    if ($idle && ($force || ($inside && $s['last_db'] < $due))) {
        foreach (glob($cfg['dir'] . '/db-*.part') ?: [] as $f) @unlink($f);
        $s['db'] = backup_databases_start($stamp) + ['forced' => $force];
        $s['last_db'] = $now;
        $started = true;
    }
    if ($cfg['files'] && $idle && ($force || ($inside && $s['last_files'] < $due))) {
        $s['files'] = ['stamp' => $stamp, 'since' => $now, 'phase' => 'list', 'forced' => $force, 'full' => $full];
        $s['last_files'] = $now;
        $started = true;
    }
    unset($s['error']);
    save_state($work, $s);

    $out = ['ok' => true, 'started' => $started];
    try {
        if ($s['db'] && !$paused && ($inside || !empty($s['db']['forced']))) {
            $which = 'db';
            $s['db']['moved'] = time();
            if (!backup_databases($s['db'], $cfg, $save)) return $out + ['phase' => 'db', 'database' => $s['db']['d'] + 1, 'of' => count($s['db']['dbs'])];
            $made = $s['db']['done'];
            $took = time() - (int)$s['db']['since'];
            $s['db'] = null;
            $s['rotated_db'] = rotate_db($cfg);
            save_state($work, $s);
            backup_log($work, 'db', ['made' => $made, 'seconds' => $took]);
            backup_check_soon($work);
        }
        if ($s['files'] && !$paused && ($inside || !empty($s['files']['forced']))) {
            $which = 'files';
            if (($s['files']['phase'] ?? '') === 'list') {
                $x = backup_files_start($cfg, $work, $s['files']['stamp'], !empty($s['files']['full']));
                if (isset($x['error'])) {
                    $s['files'] = null;
                    $s['error'] = $x['error'];
                    save_state($work, $s);
                    backup_log($work, 'error', ['kind' => 'files', 'error' => $x['error']]);
                    return ['ok' => false, 'error' => $x['error']];
                }
                $s['files'] = $x + ['forced' => !empty($s['files']['forced'])];
                save_state($work, $s);
                if (out_of_time()) return $out + ['phase' => 'files', 'files' => 0, 'of' => $x['files_total']];
            }
            $s['files']['moved'] = time();
            if (!backup_files($s['files'], $cfg, $work, $save)) {
                return $out + ['phase' => 'files', 'files' => $s['files']['files_done'], 'of' => $s['files']['files_total'], 'bytes' => $s['files']['bytes_done'], 'of_bytes' => $s['files']['bytes_total']];
            }
            $f = $s['files'];
            $s['files'] = null;
            $s['rotated_files'] = rotate_files($cfg, $cfg['full_keep'], $work);
            save_state($work, $s);
            backup_meta_set($work, $f['out'], ['kind' => $f['kind'], 'files' => $f['files_total'] - (int)($f['gone'] ?? 0), 'bytes' => $f['bytes_total'], 'files_all' => $f['files_all'], 'bytes_all' => $f['bytes_all'], 'seconds' => time() - (int)$f['since']]);
            backup_log($work, 'files', ['made' => [$f['out']], 'kind' => $f['kind'], 'files' => $f['files_total'], 'bytes' => $f['bytes_total'], 'seconds' => time() - (int)$f['since']]);
            backup_check_soon($work);
        }
    } catch (Throwable $e) {
        $s = load_state($work);
        $s['error'] = $e->getMessage();
        save_state($work, $s);
        backup_log($work, 'error', ['error' => $e->getMessage()]);
        throw $e;
    }
    $waiting = ($s['db'] || $s['files']) && !$inside;
    // with no backup in progress, the backups not checked yet are checked by themselves in the time left: at once and
    // at any hour the ones just made (backup_check_file), the older ones in the hours of the backups (backup.php)
    $soon = is_file(backup_check_file($work));
    if (!$s['db'] && !$s['files'] && ($soon || ($check && $inside)) && !out_of_time() && function_exists('auto_check')) {
        $out['check'] = auto_check($cfg, $work);
        if ($out['check']['left'] === 0) @unlink(backup_check_file($work));
    }
    if ($paused) return $out + ['phase' => 'paused'];
    if (!$s['db'] && !$s['files'] && is_file(backup_check_file($work))) return $out + ['phase' => 'checking'];
    return $out + ['phase' => $waiting ? 'waiting' : 'idle', 'waiting_until' => $waiting ? date('Y-m-d H:i', backup_due($cfg) + 86400) : null];
}

/** A backup is complete: what it made is checked at once (backup_check_file). */
function backup_check_soon(string $work): void
{
    try {
        save_json(backup_check_file($work), ['at' => time()]);
    } catch (Throwable $e) {
        error_log('Backup: the check flag cannot be written');
    }
}

/** What each finished files backup holds (files, bytes, and all the files there were), kept when it is made. */
function backup_meta(string $work): array
{
    return load_json("$work/meta.json", []);
}

function backup_meta_set(string $work, string $file, array $info): void
{
    $m = load_json("$work/meta.json", []);
    $m[$file] = $info;
    foreach (array_keys($m) as $f) if (!is_file(dirname($work) . "/$f")) unset($m[$f]);
    try {
        save_json("$work/meta.json", $m);
    } catch (Throwable $e) {
        error_log('Backup: the details cannot be written');
    }
}

/** The SHA-256 of each finished backup (file => hex), kept to see later whether it changed. */
function backup_sums(string $dir): array
{
    return load_json("$dir/.work/sums.json", []);
}

function backup_sum_set(string $dir, string $file, ?string $sum): void
{
    if ($sum === null) return;
    $m = backup_sums($dir);
    $m[$file] = $sum;
    foreach (array_keys($m) as $f) if (!is_file("$dir/$f")) unset($m[$f]);
    $m[$file] = $sum;
    try {
        save_json("$dir/.work/sums.json", $m);
    } catch (Throwable $e) {
        error_log('Backup: the checksums cannot be written');
    }
}

/** The next time a backup starts by itself. */
function backup_next(array $cfg, array $s): int
{
    $due = backup_due($cfg);
    return ($s['last_db'] ?? 0) < $due && backup_in_window($cfg) ? time() : (int)strtotime('+1 day', $due);
}
