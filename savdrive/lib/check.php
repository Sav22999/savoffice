<?php
/**
 * SavDrive — checking the files of an account (Settings › Space › Check the files): which are damaged or gone on the server.
 *
 * Every file of the drive (the trash too) is looked at a few hundred at a time (drive.check, again and again from the id
 * where the last call stopped, so no call runs long on the hosting):
 *   missing     its content is not on the disk any more (lost by the server, a restore of a backup without it…)
 *   unreadable  it is there, but the server cannot open it (permissions, a broken disk)
 *   size        its size on the disk is not the one it had when it was saved (cut half-way, or something else in its place)
 *   damaged     the beginning of a photo, video, music, PDF, ZIP or Office file is not what such a file starts with (often all
 *               zeros): the content was spoiled. A file of one kind with the name of another (a PNG called .jpg) is not
 *               damaged: only a beginning of no known kind at all is
 *   changed     only in the thorough check: every file is read whole and its fingerprint (SHA-256) kept in `checks`, with the
 *               size and the date of the file on the disk. A later thorough check that finds another fingerprint while that
 *               size and date are the same says the content changed by itself (a disk that spoils data). A file changed
 *               the normal way (a new version, an app saving it) has another date: its new fingerprint is kept, nothing said
 * At the end, the files of the Vault are counted the same way (missing, unreadable, size): their names are encrypted, so the
 * server can only say how many.
 */

declare(strict_types=1);

/** The kinds of file whose beginning is known: a file with one of these extensions must start like one of KNOWN. */
const CHECK_EXT = ['jpg', 'jpeg', 'jpe', 'jfif', 'png', 'gif', 'webp', 'bmp', 'tif', 'tiff', 'heic', 'heif', 'avif', 'dng', 'cr2', 'cr3',
    'nef', 'arw', 'raf', 'orf', 'rw2', 'mp4', 'm4v', 'mov', '3gp', 'webm', 'mkv', 'avi', 'wav', 'mp3', 'm4a', 'flac', 'ogg', 'oga', 'opus',
    'pdf', 'zip', 'docx', 'xlsx', 'pptx', 'odt', 'ods', 'odp', 'epub', 'rar', '7z', 'gz', 'tgz'];
const CHECK_TIME = 2.5;                // seconds of work in one call (quick check)
const CHECK_DEEP_TIME = 4.0;           // seconds of work in one call (thorough check: files read whole)
const CHECK_DEEP_BYTES = 512 * 1048576; // bytes read in one call at most (one larger file is still read whole)

/** What the first bytes of a file are, or null when they are of no kind known here. */
function check_sniff(string $b): ?string
{
    $at = fn(string $sig, int $i = 0) => substr($b, $i, strlen($sig)) === $sig;
    if ($at("\xFF\xD8\xFF")) return 'jpeg';
    if ($at("\x89PNG\r\n\x1A\n")) return 'png';
    if ($at('GIF87a') || $at('GIF89a')) return 'gif';
    if ($at('RIFF') && in_array(substr($b, 8, 4), ['WEBP', 'WAVE', 'AVI '], true)) return 'riff';
    if ($at('BM')) return 'bmp';
    if ($at("II*\0") || $at("MM\0*") || $at('IIRO') || $at("IIU\0") || $at('IIRS')) return 'tiff'; // also the RAW of most cameras
    if ($at('FUJIFILMCCD-RAW')) return 'raf';
    if (in_array(substr($b, 4, 4), ['ftyp', 'moov', 'mdat', 'wide', 'free', 'skip', 'pnot'], true)) return 'isobmff'; // MP4, MOV, HEIC, AVIF, M4A, CR3
    if ($at("\x1A\x45\xDF\xA3")) return 'ebml'; // WebM, MKV
    if (strpos(substr($b, 0, 1024), '%PDF-') !== false) return 'pdf';
    if ($at("PK\x03\x04") || $at("PK\x05\x06") || $at("PK\x07\x08")) return 'zip';
    if ($at("Rar!\x1A\x07")) return 'rar';
    if ($at("7z\xBC\xAF\x27\x1C")) return '7z';
    if ($at("\x1F\x8B")) return 'gz';
    if ($at('ID3') || (strlen($b) > 1 && ord($b[0]) === 0xFF && (ord($b[1]) & 0xE0) === 0xE0)) return 'mpeg';
    if ($at('fLaC')) return 'flac';
    if ($at('OggS')) return 'ogg';
    return null;
}

/** The table of the fingerprints of the thorough check, made the first time it is needed. */
function check_table(): void
{
    static $done = false;
    if ($done) return;
    $p = (string)config_value('prefix', 'dr_');
    db()->exec('CREATE TABLE IF NOT EXISTS ' . t('checks') . " (
        `node_id` INT UNSIGNED NOT NULL PRIMARY KEY,
        `bkey` CHAR(32) NOT NULL,
        `size` BIGINT UNSIGNED NOT NULL,
        `mtime` INT UNSIGNED NOT NULL,
        `sha256` CHAR(64) NOT NULL,
        `checked_at` DATETIME NOT NULL,
        CONSTRAINT `fk_{$p}chk_node` FOREIGN KEY (`node_id`) REFERENCES " . t('nodes') . " (`id`) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
    $done = true;
}

/** What is wrong with one stored file (a nodes or vault_nodes row), from the disk only: null when nothing. */
function check_blob(int $uid, array $n, ?string &$path = null): ?array
{
    $path = blob_path($uid, (string)$n['bkey']);
    clearstatcache(true, $path);
    if (!is_file($path)) return ['problem' => 'missing'];
    $disk = @filesize($path);
    $f = @fopen($path, 'rb');
    if ($disk === false || !$f) return ['problem' => 'unreadable'];
    $head = (string)fread($f, 1024);
    fclose($f);
    if ($disk !== (int)$n['size']) return ['problem' => 'size', 'disk' => $disk];
    if (!isset($n['name'])) return null; // the Vault: encrypted, nothing to recognise
    $ext = strtolower(pathinfo((string)$n['name'], PATHINFO_EXTENSION));
    if ($disk > 0 && in_array($ext, CHECK_EXT, true) && check_sniff($head) === null) return ['problem' => 'damaged', 'zeros' => trim($head, "\0") === ''];
    return null;
}

/**
 * One step of the check: the files of $u after the id $from (0: from the start, with the totals). $deep: each file read
 * whole and its fingerprint compared (see above). Answers {problems, checked, bytes, next (null at the end), total?,
 * totalBytes?, vault? (at the end: {n, bad})}.
 */
function drive_check(array $u, int $from, bool $deep): array
{
    $uid = (int)$u['id'];
    @set_time_limit(60);
    if ($deep) check_table();
    $out = ['ok' => true, 'problems' => [], 'checked' => 0, 'bytes' => 0, 'next' => null];
    if ($from === 0) {
        $st = db()->prepare('SELECT COUNT(*), COALESCE(SUM(size),0) FROM ' . t('nodes') . " WHERE user_id = ? AND kind = 'file' AND bkey IS NOT NULL");
        $st->execute([$uid]);
        [$out['total'], $out['totalBytes']] = array_map('intval', $st->fetch(PDO::FETCH_NUM));
    }
    $st = db()->prepare('SELECT id, uid, parent_id, name, mime, size, bkey, trashed_at, updated_at FROM ' . t('nodes') . " WHERE user_id = ? AND kind = 'file' AND bkey IS NOT NULL AND id > ? ORDER BY id LIMIT 2000");
    $st->execute([$uid, $from]);
    $rows = $st->fetchAll();
    $t0 = microtime(true);
    $last = $from;
    foreach ($rows as $n) {
        if ($out['checked'] && (microtime(true) - $t0 > ($deep ? CHECK_DEEP_TIME : CHECK_TIME) || ($deep && $out['bytes'] >= CHECK_DEEP_BYTES))) break;
        $last = (int)$n['id'];
        $out['checked']++;
        $bad = check_blob($uid, $n, $path);
        if (!$bad && $deep) $bad = check_print($n, $path, $out['bytes']);
        else $out['bytes'] += (int)$n['size'];
        if ($bad) $out['problems'][] = check_item($n, $bad);
    }
    $more = $last !== $from && ($out['checked'] < count($rows) || count($rows) === 2000);
    if ($more) $out['next'] = $last;
    else $out['vault'] = check_vault($uid);
    return $out;
}

/** The thorough check of one file that is there: its fingerprint, kept or compared. $bytes grows by its size. */
function check_print(array $n, string $path, int &$bytes): ?array
{
    $sha = @hash_file('sha256', $path);
    $bytes += (int)$n['size'];
    if ($sha === false) return ['problem' => 'unreadable'];
    clearstatcache(true, $path);
    $mtime = (int)@filemtime($path);
    $st = db()->prepare('SELECT bkey, size, mtime, sha256 FROM ' . t('checks') . ' WHERE node_id = ?');
    $st->execute([$n['id']]);
    $was = $st->fetch();
    $same = $was && $was['bkey'] === $n['bkey'] && (int)$was['size'] === (int)$n['size'] && (int)$was['mtime'] === $mtime;
    if ($same && $was['sha256'] !== $sha) return ['problem' => 'changed']; // the fingerprint kept stays: the next check says it again
    db()->prepare('INSERT INTO ' . t('checks') . ' (node_id, bkey, size, mtime, sha256, checked_at) VALUES (?,?,?,?,?,?) ON DUPLICATE KEY UPDATE bkey = VALUES(bkey), size = VALUES(size), mtime = VALUES(mtime), sha256 = VALUES(sha256), checked_at = VALUES(checked_at)')
        ->execute([$n['id'], $n['bkey'], $n['size'], $mtime, $sha, now_utc()]);
    return null;
}

/** A file with a problem, as the page lists it: where it is (the folders from My drive), and the folder to open. */
function check_item(array $n, array $bad): array
{
    $path = node_path($n);
    array_pop($path); // the file itself
    return $bad + [
        'id' => $n['uid'],
        'name' => $n['name'],
        'mime' => $n['mime'],
        'size' => (int)$n['size'],
        'folder' => $path ? end($path)['uid'] : null,
        'path' => array_map(fn($f) => $f['name'], $path),
        'trashed' => $n['trashed_at'] !== null,
        'updated' => iso($n['updated_at']),
    ];
}

/** The files of the Vault: how many, and how many are missing, unreadable or of another size (their names are encrypted). */
function check_vault(int $uid): array
{
    try {
        $st = db()->prepare('SELECT id, size, bkey FROM ' . t('vault_nodes') . " WHERE user_id = ? AND kind = 'file' AND bkey IS NOT NULL LIMIT 20000");
        $st->execute([$uid]);
    } catch (Throwable $e) { return ['n' => 0, 'bad' => 0]; } // no Vault on this host
    $n = 0; $bad = 0;
    foreach ($st->fetchAll() as $v) { $n++; if (check_blob($uid, $v)) $bad++; }
    return ['n' => $n, 'bad' => $bad];
}
