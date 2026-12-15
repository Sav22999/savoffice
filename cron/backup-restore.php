<?php
/**
 * Backups: checking and restoring them, for the admin portal (/admin/, ../savdrive/api/backups.php). Needs
 * backup-lib.php. One job at a time, in .work/job.json, a step per call (the hosting stops long requests):
 *
 *   - verify:  every backup asked is decrypted and read to its end: a database backup must decompress and reach its
 *              last line, a files backup must be a whole tar with every file of its manifest. The result is kept
 *              (.work/verified.json) and shown next to the backup. auto_check() does the same by itself, once for
 *              every backup: at once when a backup is complete, the older ones in the hours of the backups.
 *   - restore: a database (first, if asked, a backup of it as it is now; then the SQL of the backup, table by table) or
 *              the files of a day (every file of its manifest, from the backup of the chain that holds that version;
 *              "repair": only the files missing or different on the disk, "all": every file written again). Files
 *              that are on the disk but not in the backup are left. The site can be put in maintenance meanwhile.
 *
 * A job carries a token of its own: its steps go on with it even when the restore of the accounts signs everyone out.
 */

declare(strict_types=1);

if (realpath((string)($_SERVER['SCRIPT_FILENAME'] ?? '')) === __FILE__) { http_response_code(404); exit; }

// ---------------------------------------------------------------- maintenance

/** The flag of the maintenance: /.maintenance, or MAINTENANCE_FILE (a local test copy of the site, as the gate). */
function maint_flag(): string
{
    return getenv('MAINTENANCE_FILE') ?: dirname(__DIR__) . '/.maintenance';
}

/**
 * Maintenance (../include/maintenance-gate.php, loaded by every page and API of SavOffice): on, until when, its note,
 * whether a key lets people in. A maintenance whose end has passed is over (the gate deletes the file at the next
 * request).
 */
function maint_state(array $cfg): array
{
    $flag = maint_flag();
    $info = is_file($flag) ? json_decode((string)@file_get_contents($flag), true) : null;
    $on = is_file($flag);
    $until = is_array($info) && is_string($info['until'] ?? null) ? (int)strtotime($info['until']) : 0;
    if ($on && $until && $until <= time()) {
        @unlink($flag);
        $on = false;
    }
    return [
        'on' => $on,
        'until' => $on && $until ? $until : null,
        'note' => $on && is_array($info['note'] ?? null) ? $info['note'] : null,
        'restore' => $on && !empty($info['restore']),
        // savoffice: switched on here; site: by cron/maintenance.php, or with the file by FTP
        'scope' => $on ? (is_array($info) && ($info['scope'] ?? '') === 'savoffice' ? 'savoffice' : 'site') : null,
        'key' => strlen($key = (string)($cfg['cron']['maintenance_key'] ?? '')) >= 16,
        // this browser has the key of the maintenance (a cookie, include/maintenance-gate.php): it sees the site as usual
        'bypass' => strlen($key) >= 16 && hash_equals(hash_hmac('sha256', 'savoffice maintenance bypass', $key), (string)($_COOKIE['savoffice_maintenance'] ?? '')),
    ];
}

/**
 * Switches the maintenance on (until: a time, Rome; note: one text for both languages) or off. A restore writes its own
 * note and no end: it lasts as long as the restore.
 */
function maint_set(bool $on, string $why = '', ?int $until = null, string $note = ''): void
{
    $file = maint_flag();
    if (!$on) {
        if (is_file($file) && !@unlink($file)) throw new RuntimeException('the maintenance cannot be switched off (/.maintenance)');
        return;
    }
    $info = ['since' => date('Y-m-d H:i'), 'scope' => 'savoffice'];
    if ($why === 'restore') $info += ['restore' => true, 'note' => ['it' => 'Stiamo ripristinando i dati da un backup: SavOffice si riapre appena finito.', 'en' => 'We are restoring the data from a backup: SavOffice opens again as soon as it is done.']];
    else {
        if ($until) $info['until'] = date('Y-m-d H:i', $until);
        $note = trim(mb_substr($note, 0, 300));
        if ($note !== '') $info['note'] = ['it' => $note, 'en' => $note];
    }
    if (@file_put_contents($file, json_encode($info, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE) . "\n") === false) throw new RuntimeException('the maintenance cannot be switched on (/.maintenance)');
}

/**
 * A maintenance that runs gets another end (until: a time, Rome; null: none) and, when given, another message. The pages
 * of maintenance already open notice it by themselves (X-Maintenance-Rev of the gate changes) and show the new time.
 */
function maint_change(?int $until, ?string $note): void
{
    $file = maint_flag();
    $info = is_file($file) ? json_decode((string)@file_get_contents($file), true) : null;
    if (!is_file($file)) throw new RuntimeException('not_on');
    if (!is_array($info)) $info = [];
    unset($info['until']);
    if ($until) $info['until'] = date('Y-m-d H:i', $until);
    if ($note !== null) {
        $note = trim(mb_substr($note, 0, 300));
        unset($info['note']);
        if ($note !== '') $info['note'] = ['it' => $note, 'en' => $note];
    }
    $info['changed'] = date('Y-m-d H:i:s');
    if (@file_put_contents($file, json_encode($info, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE) . "\n") === false) throw new RuntimeException('the maintenance cannot be changed (/.maintenance)');
}

// ---------------------------------------------------------------- results, details

/**
 * The checks of the backups: file => {at, ok, error, info}. Only the backups that still exist, and only while the file is
 * the one checked (same size and time: a copy put back by hand is not checked yet).
 */
function verified(array $cfg, string $work): array
{
    $v = load_json("$work/verified.json", []);
    foreach ($v as $f => $x) {
        $path = $cfg['dir'] . '/' . $f;
        clearstatcache(true, $path);
        if (!is_file($path) || (isset($x['size']) && ((int)$x['size'] !== (int)filesize($path) || (int)$x['mtime'] !== (int)filemtime($path)))) unset($v[$f]);
    }
    return $v;
}

// ---------------------------------------------------------------- the job

function job_load(string $work): array
{
    return load_json("$work/job.json", []);
}

/** A new job; answers it with its token (given once). */
function job_new(string $work, string $kind, array $data, string $by): array
{
    $old = job_load($work);
    if ($old && empty($old['over']) && time() - (int)($old['seen'] ?? 0) < 3600) throw new RuntimeException('busy');
    $token = bin2hex(random_bytes(24));
    $job = ['id' => bin2hex(random_bytes(6)), 'kind' => $kind, 'token' => hash('sha256', $token), 'by' => $by, 'created' => time(), 'seen' => time(), 'over' => false] + $data;
    save_json("$work/job.json", $job);
    $job['token_plain'] = $token;
    return $job;
}

/** What the page sees of a job. */
function job_public(array $job): ?array
{
    if (!$job) return null;
    $keep = ['id', 'kind', 'by', 'created', 'seen', 'over', 'ok', 'error', 'phase', 'done', 'total', 'label', 'result', 'what', 'stamp', 'db', 'mode', 'maint_set', 'safety_file', 'files', 'i'];
    $out = array_intersect_key($job, array_flip($keep));
    if (isset($job['token_plain'])) $out['token'] = $job['token_plain'];
    if (isset($out['files'])) $out['files'] = array_values($out['files']);
    return $out;
}

function job_finish(string $work, array &$job, bool $ok, ?string $error = null): void
{
    $job['over'] = true;
    $job['ok'] = $ok;
    if ($error !== null) $job['error'] = $error;
    $job['phase'] = 'done';
    unset($job['cur']);
    save_json("$work/job.json", $job);
}

/** One step of the job in progress, for the time set. */
function job_step(array $cfg, string $work, array $job): array
{
    if (!$job || !empty($job['over'])) return $job;
    $job['seen'] = time();
    try {
        if ($job['kind'] === 'verify') verify_step($cfg, $work, $job);
        elseif ($job['kind'] === 'restore') ($job['what'] === 'db' ? restore_db_step($cfg, $work, $job) : restore_files_step($cfg, $work, $job));
    } catch (Throwable $e) {
        $msg = $e->getMessage();
        if ($job['kind'] === 'verify' && isset($job['files'][$job['i'] ?? 0])) {
            // a backup that does not check out is a result, not a failure of the job: the next one is checked
            verify_result($cfg, $work, $job, false, $msg);
        } else {
            error_log('Backup job failed: ' . $msg);
            backup_log($work, $job['kind'] . '_failed', ['error' => $msg, 'by' => $job['by'] ?? '']);
            job_finish($work, $job, false, $msg);
            return $job;
        }
    }
    if (empty($job['over'])) save_json("$work/job.json", $job);
    return $job;
}

// ---------------------------------------------------------------- verify

function verify_result(array $cfg, string $work, array &$job, bool $ok, ?string $error, array $info = []): void
{
    $file = $job['files'][$job['i']];
    $v = load_json("$work/verified.json", []);
    $path = $cfg['dir'] . '/' . $file;
    clearstatcache(true, $path);
    $v[$file] = ['at' => time(), 'ok' => $ok, 'error' => $error, 'info' => $info, 'size' => (int)@filesize($path), 'mtime' => (int)@filemtime($path)] + (!empty($job['auto']) ? ['auto' => true] : []);
    save_json("$work/verified.json", $v);
    $job['result'][] = ['file' => $file, 'ok' => $ok, 'error' => $error];
    $job['done'] = ($job['done_files'] ?? 0) + (int)@filesize($cfg['dir'] . '/' . $file);
    $job['done_files'] = $job['done'];
    $job['i']++;
    unset($job['cur']);
    if (!empty($job['auto'])) { // an automatic check (auto_check): one file, no job of the portal
        if ($job['i'] >= count($job['files'])) { $job['over'] = true; $job['ok'] = $ok; }
        return;
    }
    if ($job['i'] >= count($job['files'])) {
        $bad = count(array_filter($job['result'], fn($r) => !$r['ok']));
        backup_log($work, 'verified', ['files' => count($job['files']), 'bad' => $bad, 'by' => $job['by'] ?? '']);
        job_finish($work, $job, $bad === 0);
    }
}

function verify_step(array $cfg, string $work, array &$job): void
{
    while (empty($job['over']) && !out_of_time()) {
        $file = $job['files'][$job['i']];
        $job['label'] = $file;
        $job['cur'] = $job['cur'] ?? [];
        $c = &$job['cur'];
        $f = new OpenedFile($cfg['dir'] . '/' . $file, $cfg['password']);
        $want = backup_sums($cfg['dir'])[$file] ?? null; // the SHA-256 written when it was made (none for older backups)
        if (substr($file, -11) === '.sql.gz.enc') {
            // first the SHA-256 of the whole file (small: a read of its own), then its SQL to the end
            $c += ['tables' => 0, 'tail' => '', 'bytes' => 0, 'sum_at' => 0, 'sum' => null, 'summed' => $want === null];
            if (!$c['summed']) {
                $raw = fopen($cfg['dir'] . '/' . $file, 'rb');
                $h = $c['sum'] ? unserialize((string)base64_decode($c['sum']), ['allowed_classes' => ['HashContext']]) : hash_init('sha256');
                fseek($raw, $c['sum_at']);
                while (!feof($raw) && !out_of_time()) {
                    $buf = (string)fread($raw, 8388608);
                    hash_update($h, $buf);
                    $c['sum_at'] += strlen($buf);
                }
                $ended = feof($raw) || $c['sum_at'] >= $f->size;
                fclose($raw);
                if (!$ended) {
                    $c['sum'] = base64_encode(serialize($h));
                    $job['done'] = ($job['done_files'] ?? 0) + intdiv($c['sum_at'], 2);
                    unset($c);
                    return;
                }
                if (!hash_equals($want, hash_final($h))) {
                    unset($c);
                    verify_result($cfg, $work, $job, false, 'damaged: the file is not the one written (its SHA-256 changed)');
                    continue;
                }
                $c['summed'] = true;
                $c['sum'] = null;
            }
            $end = walk_sql($f, $c, static function (string $sql) use (&$c): void {
                $c['tables'] += substr_count($c['tail'] . $sql, "\n-- Table ") - substr_count($c['tail'], "\n-- Table ");
                $c['bytes'] += strlen($sql);
                $c['tail'] = substr($c['tail'] . $sql, -64);
            });
            if (!$end) {
                $job['done'] = ($job['done_files'] ?? 0) + intdiv((int)$f->size, $want === null ? 1 : 2) + intdiv(min((int)$f->size, (int)($c['pos'] ?? 0)), $want === null ? 1 : 2);
                unset($c);
                return;
            }
            $okEnd = strpos($c['tail'], '-- End of the backup') !== false;
            $info = ['tables' => $c['tables'], 'bytes' => $c['bytes'], 'sum' => $want !== null];
            unset($c);
            verify_result($cfg, $work, $job, $okEnd, $okEnd ? null : 'damaged: the SQL does not reach its last line', $info);
        } else {
            $c += ['man' => '', 'listed' => 0, 'gone' => '', 'gone_n' => 0, 'which' => '', 'extra' => 0, 'has_man' => false, 'summing' => true];
            $end = walk_tar($f, $c, static function (string $name) use (&$c): bool {
                $c['which'] = $name === MANIFEST_NAME ? 'man' : ($name === GONE_NAME ? 'gone' : '');
                if ($c['which'] !== '') $c['extra']++;
                if ($c['which'] === 'man') $c['has_man'] = true;
                return $c['which'] !== '';
            }, static function (string $bytes) use (&$c): void {
                // the manifest: the files this backup must hold (lines ending in "\t1")
                $k = $c['which'];
                $text = $c[$k] . $bytes;
                $cut = strrpos($text, "\n");
                if ($cut === false) { $c[$k] = $text; return; }
                $lines = substr($text, 0, $cut + 1);
                $c[$k] = (string)substr($text, $cut + 1);
                if ($k === 'man') $c['listed'] += substr_count($lines, "\t1\n");
                else $c['gone_n'] += substr_count($lines, "\n");
            }, static function (): void {});
            $job['done'] = ($job['done_files'] ?? 0) + min((int)$f->size, (int)($c['st']['at'] ?? 0));
            if (!$end) {
                unset($c);
                return;
            }
            $held = $c['t']['entries'] - $c['extra']; // without the manifest and the list of the files gone meanwhile
            $expected = $c['listed'] - $c['gone_n'];
            $info = ['files' => $held, 'bytes' => $c['t']['bytes'], 'gone' => $c['gone_n'], 'manifest' => $c['has_man'], 'sum' => $want !== null];
            $hasMan = $c['has_man'];
            $got = OpenedFile::sum_of($c['st']);
            unset($c);
            if ($want !== null && !hash_equals($want, (string)$got)) verify_result($cfg, $work, $job, false, 'damaged: the file is not the one written (its SHA-256 changed)', $info);
            elseif ($hasMan && $held !== $expected) verify_result($cfg, $work, $job, false, 'damaged: the backup holds ' . $held . ' files, its manifest ' . $expected, $info);
            else verify_result($cfg, $work, $job, true, null, $info);
        }
    }
}

/**
 * The automatic check: every backup is checked once by itself, the newest first: at once when a backup is complete (at
 * any hour, call after call: backup_check_file, backup_chain), the older ones in the hours of the backups (backup_run
 * calls it with the lock and the time left). The one in progress is kept in .work/autocheck.json (with how far it is,
 * for the portal), so a big one goes on at the next call. The result is the same as a check from the portal (verified.json, marked auto); one
 * line in the history per call that checked something. Answers {checked, bad, left}.
 */
function auto_check(array $cfg, string $work): array
{
    $done = ['checked' => 0, 'bad' => 0, 'left' => 0];
    $state = load_json("$work/autocheck.json", []);
    while (!out_of_time()) {
        $v = verified($cfg, $work);
        $have = list_backups($cfg['dir']);
        $todo = [];
        foreach ($have['db'] as $stamp => $files) foreach (array_keys($files) as $f) $todo[$f] = (string)$stamp;
        foreach ($have['files'] as $stamp => $b) $todo[$b['file']] = (string)$stamp;
        $todo = array_filter($todo, fn($f) => !isset($v[$f]), ARRAY_FILTER_USE_KEY);
        arsort($todo); // the newest first: the one most likely to be restored
        if (!$todo) { $state = []; break; }
        $file = isset($state['file'], $todo[$state['file']]) ? $state['file'] : (string)array_key_first($todo);
        $job = ['auto' => true, 'by' => 'auto', 'files' => [$file], 'i' => 0, 'done' => 0, 'done_files' => 0, 'result' => [],
            'cur' => ($state['file'] ?? '') === $file ? ($state['cur'] ?? null) : null];
        try {
            verify_step($cfg, $work, $job);
        } catch (Throwable $e) {
            verify_result($cfg, $work, $job, false, $e->getMessage());
        }
        if (empty($job['over'])) { $state = ['file' => $file, 'cur' => $job['cur'] ?? null, 'done' => (int)$job['done'], 'size' => (int)@filesize($cfg['dir'] . "/$file")]; break; }
        $state = [];
        $done['checked']++;
        if (empty($job['ok'])) $done['bad']++;
    }
    save_json("$work/autocheck.json", $state);
    $v = verified($cfg, $work);
    $have = list_backups($cfg['dir']);
    foreach ($have['db'] as $files) foreach (array_keys($files) as $f) if (!isset($v[$f])) $done['left']++;
    foreach ($have['files'] as $b) if (!isset($v[$b['file']])) $done['left']++;
    if ($done['checked']) backup_log($work, 'verified', ['files' => $done['checked'], 'bad' => $done['bad'], 'by' => 'auto']);
    return $done;
}

/**
 * Reads the SQL of a database backup from $job (pos: the plain byte where a gzip member starts), for the time left.
 * $text(sql) gets it as it comes. Stops only at the end of a gzip member (each call of the backup wrote one), so the
 * next call can start there. Answers true at the end of the file.
 */
function walk_sql(OpenedFile $f, array &$job, callable $text): bool
{
    $job['pos'] = (int)($job['pos'] ?? 0);
    $st = $f->at($job['pos']);
    $z = null;
    $fed = 0;
    while (true) {
        $p = $f->read($st);
        if ($p === '') {
            if ($z !== null && $fed > 0) throw new RuntimeException('damaged: the compressed data is cut');
            return true;
        }
        while ($p !== '') {
            if ($z === null) {
                $z = inflate_init(ZLIB_ENCODING_GZIP);
                $fed = 0;
            }
            $o = @inflate_add($z, $p, ZLIB_SYNC_FLUSH);
            if ($o === false) throw new RuntimeException($job['pos'] === 0 && $fed === 0 ? 'the start does not open: wrong backup_password, or the file is damaged' : 'damaged: the compressed data is wrong');
            if ($o !== '') $text($o);
            if (inflate_get_status($z) === ZLIB_STREAM_END) {
                $read = inflate_get_read_len($z);
                $p = (string)substr($p, $read - $fed);
                $job['pos'] += $read;
                $z = null;
                if (out_of_time()) return false;
            } else {
                $fed += strlen($p);
                $p = '';
            }
        }
    }
}

// ---------------------------------------------------------------- restore a database

function restore_db_step(array $cfg, string $work, array &$job): void
{
    $file = $job['file'];
    if (($job['phase'] ?? '') === 'safety') {
        // first a backup of the database as it is now: the restore can be undone with it
        $job['label'] = 'safety';
        $s = &$job['safety'];
        $doneAll = backup_databases($s, ['mbps' => 0] + $cfg, static function (array $x) use ($work, &$job): void {
            $job['safety'] = $x;
            save_json("$work/job.json", $job);
        });
        if (!$doneAll) return;
        $job['safety_file'] = $s['done'][0] ?? null;
        unset($s);
        $job['phase'] = 'db';
        if (out_of_time()) return;
    }
    $job['label'] = $file;
    $c = &$job['cur'];
    $c = ($c ?? []) + ['pos' => 0, 'stmt' => '', 'line' => '', 'n' => 0, 'tables' => 0];
    $f = new OpenedFile($cfg['dir'] . '/' . $file, $cfg['password']);
    $job['total'] = $f->size;
    $pdo = connect_db($job['dbfile'], false);
    foreach (["SET NAMES utf8mb4", "SET time_zone = '+00:00'", 'SET FOREIGN_KEY_CHECKS = 0', 'SET UNIQUE_CHECKS = 0', "SET SQL_MODE = 'NO_AUTO_VALUE_ON_ZERO'"] as $q) $pdo->exec($q);
    $stmt = (string)base64_decode($c['stmt']);
    $line = (string)base64_decode($c['line']);
    $end = walk_sql($f, $c, static function (string $sql) use ($pdo, &$stmt, &$line, &$c): void {
        $text = $line . $sql;
        $at = 0;
        while (($nl = strpos($text, "\n", $at)) !== false) {
            $l = substr($text, $at, $nl - $at);
            $at = $nl + 1;
            if ($stmt === '' && ($l === '' || strncmp($l, '-- ', 3) === 0)) continue;
            $stmt .= $l . "\n";
            if (substr(rtrim($l), -1) !== ';') continue;
            try {
                $pdo->exec($stmt);
            } catch (PDOException $e) {
                throw new RuntimeException('the database refused a line: ' . $e->getMessage() . ' · ' . mb_substr(trim($stmt), 0, 160));
            }
            if (strncmp($stmt, 'CREATE TABLE', 12) === 0) $c['tables']++;
            $c['n']++;
            $stmt = '';
        }
        $line = (string)substr($text, $at);
    });
    $c['stmt'] = base64_encode($stmt);
    $c['line'] = base64_encode($line);
    $job['done'] = min($f->size, $c['pos']);
    if (!$end) return;
    $pdo->exec('SET FOREIGN_KEY_CHECKS = 1');
    if (trim($stmt . $line) !== '') throw new RuntimeException('damaged: the SQL ends in the middle of a line');
    $info = ['statements' => $c['n'], 'tables' => $c['tables']];
    unset($c);
    $job['result'] = $info;
    if (!empty($job['maint_set'])) maint_set(false);
    backup_log($work, 'restored', ['what' => 'db', 'db' => $job['db'], 'stamp' => $job['stamp'], 'safety' => $job['safety_file'] ?? null, 'by' => $job['by'] ?? ''] + $info);
    job_finish($work, $job, true);
}

// ---------------------------------------------------------------- restore the files

/** The manifest of a files backup: kept in .work/manifests, otherwise read from the start of the backup. Null for a backup without one. */
function manifest_of(array $cfg, string $work, string $stamp, string $file): ?string
{
    $m = "$work/manifests/$stamp.tsv";
    if (is_file($m)) return $m;
    $f = new OpenedFile($cfg['dir'] . '/' . $file, $cfg['password']);
    $st = $f->at(0);
    $buf = '';
    while (strlen($buf) < 512 && ($p = $f->read($st, 65536)) !== '') $buf .= $p;
    $e = strlen($buf) >= 512 ? tar_parse(substr($buf, 0, 512)) : null;
    if ($e === null) throw new RuntimeException('the start does not open: wrong backup_password, or the file is damaged');
    if ($e[0] !== MANIFEST_NAME) return null;
    while (strlen($buf) < 512 + $e[1] && ($p = $f->read($st)) !== '') $buf .= $p;
    if (strlen($buf) < 512 + $e[1]) throw new RuntimeException('damaged: the manifest is cut');
    if (@file_put_contents($m, substr($buf, 512, $e[1])) === false) throw new RuntimeException('the backup folder is not writable');
    return $m;
}

/** Whether the file on the disk is that version (same size and date): nothing to restore. */
function same_on_disk(string $path, int $size, int $mtime): bool
{
    clearstatcache(true, $path);
    return is_file($path) && (int)filesize($path) === $size && (int)filemtime($path) === $mtime;
}

function restore_files_step(array $cfg, string $work, array &$job): void
{
    $chain = array_values($job['chain']);
    $map = $job['manifest'] ? read_manifest($job['manifest']) : null;
    if ($job['manifest'] && $map === null) throw new RuntimeException('the manifest of the backup is missing');
    $c = &$job['cur'];
    $fh = null;
    if (!empty($c['out'])) { // a file left half-way by the call before
        $fh = @fopen($c['out']['path'] . '.restoring', 'c+b');
        if (!$fh) throw new RuntimeException('a file cannot be written: ' . $c['out']['path']);
        ftruncate($fh, (int)$c['out']['at']);
        fseek($fh, 0, SEEK_END);
    }
    while ($job['ci'] < count($chain)) {
        $b = $chain[$job['ci']];
        $job['label'] = $b['file'];
        $f = new OpenedFile($cfg['dir'] . '/' . $b['file'], $cfg['password']);
        $c = $c ?? [];
        $mode = $job['mode'];
        $r = &$job['result'];
        $end = walk_tar($f, $c, static function (string $name, int $size, int $mtime) use (&$c, &$fh, &$r, $map, $mode): bool {
            if (strncmp($name, '.backup/', 8) === 0) return false;
            if ($map !== null) {
                $v = $map[$name] ?? null;
                if ($v === null || strncmp($v, "$size\t$mtime\t", strlen("$size\t$mtime\t")) !== 0) return false; // another version
            }
            $path = backup_disk_path($name);
            if ($path === null) return false;
            if ($mode === 'repair' && same_on_disk($path, $size, $mtime)) {
                $r['fine']++;
                return false;
            }
            $d = dirname($path);
            if (!is_dir($d) && !@mkdir($d, 0750, true) && !is_dir($d)) throw new RuntimeException('a folder cannot be made: ' . $d);
            $fh = @fopen($path . '.restoring', 'wb');
            if (!$fh) throw new RuntimeException('a file cannot be written: ' . $path);
            $c['out'] = ['path' => $path, 'size' => $size, 'mtime' => $mtime, 'at' => 0];
            return true;
        }, static function (string $bytes) use (&$c, &$fh): void {
            if (fwrite($fh, $bytes) !== strlen($bytes)) throw new RuntimeException('the disk is full');
            $c['out']['at'] += strlen($bytes);
        }, static function () use (&$c, &$fh, &$r): void {
            fclose($fh);
            $fh = null;
            $o = $c['out'];
            @touch($o['path'] . '.restoring', $o['mtime']);
            if (!@rename($o['path'] . '.restoring', $o['path'])) throw new RuntimeException('a file cannot be put back: ' . $o['path']);
            $r['files']++;
            $r['bytes'] += $o['size'];
            unset($c['out']);
        });
        unset($r);
        $job['done'] = (int)$job['done_before'] + min($f->size, (int)($c['st']['at'] ?? 0));
        if (!$end) {
            if ($fh) fclose($fh);
            return;
        }
        $job['done_before'] = (int)$job['done_before'] + $f->size;
        $c = [];
        $job['ci']++;
        if (out_of_time() && $job['ci'] < count($chain)) return;
    }
    unset($c);
    // what the manifest lists and is still not on the disk
    $missing = [];
    $n = 0;
    if ($map !== null) foreach ($map as $name => $v) {
        [$size, $mtime] = explode("\t", $v);
        $path = backup_disk_path($name);
        if ($path !== null && !same_on_disk($path, (int)$size, (int)$mtime)) {
            $n++;
            if (count($missing) < 50) $missing[] = $name;
        }
    }
    $job['result']['missing'] = $n;
    $job['result']['missing_names'] = $missing;
    if (!empty($job['maint_set'])) maint_set(false);
    backup_log($work, 'restored', ['what' => 'files', 'stamp' => $job['stamp'], 'mode' => $job['mode'], 'by' => $job['by'] ?? ''] + array_diff_key($job['result'], ['missing_names' => 1]));
    job_finish($work, $job, true);
}

// ---------------------------------------------------------------- starting a restore

/** The job of a restore: {what: db, db: name} or {what: files, mode: repair|all}, of the day $stamp. */
function restore_start(array $cfg, string $work, array $b, string $by): array
{
    $stamp = (string)($b['stamp'] ?? '');
    $have = list_backups($cfg['dir']);
    $data = ['what' => $b['what'] ?? '', 'stamp' => $stamp, 'done' => 0, 'total' => 0, 'phase' => 'start'];
    if ($data['what'] === 'db') {
        $name = (string)($b['db'] ?? '');
        $file = null;
        foreach (array_keys($have['db'][$stamp] ?? []) as $f) if ($f === 'db-' . db_file_name($name) . "-$stamp.sql.gz.enc") $file = $f;
        $db = null;
        foreach (find_databases() as $x) if ($x['name'] === $name) $db = $x;
        if (!$file || !$db) throw new RuntimeException('not_found');
        $data += ['db' => $name, 'file' => $file, 'dbfile' => $db['file']];
        if (!empty($b['safety'])) {
            $data['phase'] = 'safety';
            $data['safety'] = backup_databases_start(date('Y-m-d-Hi'), [$name]);
        } else $data['phase'] = 'db';
    } elseif ($data['what'] === 'files') {
        $chain = restore_chain($cfg['dir'], $stamp);
        if (!$chain) throw new RuntimeException('not_found');
        $target = $chain[$stamp];
        $data += ['mode' => ($b['mode'] ?? '') === 'all' ? 'all' : 'repair', 'chain' => $chain, 'ci' => 0, 'done_before' => 0,
            'manifest' => manifest_of($cfg, $work, $stamp, $target['file']), 'result' => ['files' => 0, 'bytes' => 0, 'fine' => 0],
            'total' => array_sum(array_column($chain, 'bytes')), 'phase' => 'files'];
        if ($data['manifest'] === null && count($chain) > 1) throw new RuntimeException('the manifest of the backup is missing');
    } else throw new RuntimeException('bad_request');

    // the site is always in maintenance while a restore runs; it opens again when the restore ends well (a maintenance
    // that was already on stays as it was)
    if (!maint_state($cfg)['on']) {
        maint_set(true, 'restore');
        $data['maint_set'] = true;
    }
    backup_log($work, 'restore_started', ['what' => $data['what'], 'db' => $data['db'] ?? null, 'stamp' => $stamp, 'by' => $by]);
    return job_new($work, 'restore', $data, $by);
}
