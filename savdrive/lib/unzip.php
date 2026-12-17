<?php
/**
 * SavDrive — a ZIP extracted inside the drive by the server: nothing is downloaded, nothing is uploaded again.
 *
 *   unzip.start {id, to?, into?}  reads the index of the ZIP, checks space and number of files and answers {job, …}.
 *                       to: the folder it goes into (null: My drive; left out: the folder of the ZIP). into: 'folder'
 *                       (the default) makes there a folder named as the ZIP, with everything inside (a ZIP that holds
 *                       only a folder of that same name gives its content, not a folder in a folder); 'here' puts the
 *                       content straight there: folders with the same name are joined, files with the same name get " (2)".
 *                       only: paths inside the ZIP (as node.archive lists them): just those files and folders, each put
 *                       where it goes as it is (b/ of a/b/ becomes b/, without a/)
 *   unzip.step {job}    extracts for a few seconds (UNZIP_SECONDS, UNZIP_BYTES) and says where it is: the app asks again
 *                       until done (a long job never meets the time limit of the hosting)
 *   unzip.cancel {job}  stops: what was extracted stays
 *
 * The job is two files in the folder of the person who asked: unzip-<job>.list (what to extract, made once) and
 * unzip-<job>.json (how far it went), locked while a step works on it. Forgotten after two days.
 *
 * Plain PHP and zlib: stored (0) and deflated (8) entries, ZIP64 too. Every file is checked against its CRC-32 and its
 * size (more bytes than the index says: damaged, also against "zip bombs"); names are cleaned piece by piece (no "..",
 * no absolute paths, no links), what macOS adds for itself is left out. Encrypted entries, other methods, links and
 * folders too deep are skipped and listed.
 */

declare(strict_types=1);

const UNZIP_SECONDS = 4.0;               // a step stops starting new files after this
const UNZIP_BYTES = 256 * 1048576;       // … or after this much written
const UNZIP_IN = 16384;                  // compressed bytes inflated at a time (16 KB give at most ~16 MB in memory)
const UNZIP_SKIP_LIST = 200;             // skipped files named at most

/** Every entry of a ZIP, from its central directory; null when it cannot be read (not a ZIP, split, damaged). */
function unzip_entries(string $path): ?array
{
    $fh = @fopen($path, 'rb');
    if (!$fh) return null;
    try {
        fseek($fh, 0, SEEK_END);
        $size = ftell($fh);
        $tail = min($size, 65557);
        fseek($fh, $size - $tail);
        $buf = (string)fread($fh, $tail);
        $p = strrpos($buf, "PK\x05\x06");
        if ($p === false) return null;
        $e = unpack('vdisk/vcddisk/vhere/vcount/Vcdsize/Vcdoff', substr($buf, $p + 4, 16));
        if ($e['disk'] !== 0 && $e['disk'] !== 0xFFFF) return null; // an archive in more parts
        [$count, $cdsize, $cdoff] = [$e['count'], $e['cdsize'], $e['cdoff']];
        if (($count === 0xFFFF || $cdoff === 0xFFFFFFFF || $cdsize === 0xFFFFFFFF) && $p >= 20 && substr($buf, $p - 20, 4) === "PK\x06\x07") {
            $loc = unpack('Vdisk/Plow', substr($buf, $p - 16, 12));
            fseek($fh, $loc['low']);
            $z = (string)fread($fh, 56);
            if (substr($z, 0, 4) === "PK\x06\x06") { $r = unpack('Ptotal/Pcdsize/Pcdoff', substr($z, 32, 24)); [$count, $cdsize, $cdoff] = [$r['total'], $r['cdsize'], $r['cdoff']]; }
        }
        if ($cdsize > 64 * 1048576 || $cdoff + $cdsize > $size) return null;
        fseek($fh, $cdoff);
        $cd = $cdsize > 0 ? (string)fread($fh, $cdsize) : '';
        $out = [];
        for ($o = 0; $o + 46 <= strlen($cd) && substr($cd, $o, 4) === "PK\x01\x02";) {
            $h = unpack('vmade/vneed/vflags/vmethod/vtime/vdate/Vcrc/Vcsize/Vusize/vnlen/vxlen/vclen/vdisk/vint/Vext/Voff', substr($cd, $o + 4, 42));
            $name = substr($cd, $o + 46, $h['nlen']);
            [$usize, $csize, $off] = [$h['usize'], $h['csize'], $h['off']];
            // ZIP64: the numbers that did not fit are in the extra field, in this order
            if ($usize === 0xFFFFFFFF || $csize === 0xFFFFFFFF || $off === 0xFFFFFFFF) {
                $x = substr($cd, $o + 46 + $h['nlen'], $h['xlen']);
                for ($q = 0; $q + 4 <= strlen($x);) {
                    $f = unpack('vid/vlen', substr($x, $q, 4));
                    if ($f['id'] === 1) {
                        $d = substr($x, $q + 4, $f['len']);
                        $k = 0;
                        foreach (['usize', 'csize', 'off'] as $w) {
                            if ($$w !== 0xFFFFFFFF) continue;
                            if ($k + 8 > strlen($d)) return null;
                            $$w = unpack('P', substr($d, $k, 8))[1];
                            $k += 8;
                        }
                        break;
                    }
                    $q += 4 + $f['len'];
                }
            }
            $unix = ($h['made'] >> 8) === 3 ? ($h['ext'] >> 16) & 0xF000 : 0;
            $out[] = ['name' => $name, 'method' => $h['method'], 'enc' => (bool)($h['flags'] & 1), 'csize' => (int)$csize, 'usize' => (int)$usize,
                'off' => (int)$off, 'crc' => $h['crc'], 'time' => dos_time($h['date'], $h['time']), 'link' => $unix === 0xA000];
            $o += 46 + $h['nlen'] + $h['xlen'] + $h['clen'];
            if (count($out) > MAX_NODES) break;
        }
        return $out;
    } finally {
        fclose($fh);
    }
}

/**
 * What will be extracted: [items, skipped]. items: {p: path pieces, d: folder, m, c, u, o, crc, t}; skipped: [name, why].
 * $depth: how deep the first level goes; $strip: a name; when everything is inside one folder with that name, the content
 * of that folder is taken (Photos.zip → Photos/…), not a folder in a folder. $only: the paths chosen (null: everything);
 * each comes without the folders it is in.
 */
function unzip_plan(array $entries, int $depth, ?string $strip, ?array $only = null): array
{
    $items = [];
    $skipped = [];
    foreach ($entries as $e) {
        $raw = archive_name($e['name']);
        if ($raw === '' || preg_match('#(^|/)(__MACOSX(/|$)|\._[^/]*$|\.DS_Store$|Thumbs\.db$|desktop\.ini$)#i', $raw)) continue;
        $dir = substr($raw, -1) === '/';
        if ($only !== null) {
            $path = rtrim($raw, '/');
            $hit = null;
            foreach ($only as $o) if (($path === $o || str_starts_with($path, $o . '/')) && ($hit === null || strlen($o) > strlen($hit))) $hit = $o;
            if ($hit === null) continue;
            $raw = implode('/', array_slice(explode('/', $raw), substr_count($hit, '/'))); // without the folders above what was chosen
        }
        $parts = [];
        $bad = false;
        foreach (explode('/', $raw) as $i => $x) {
            if ($x === '' || $x === '.' || ($i === 0 && preg_match('/^[a-z]:$/i', $x))) continue; // C:\… of Windows: from its folders on
            if ($x === '..') { $bad = true; break; }
            $c = clean_name($x);
            $parts[] = $c === '' ? '_' : $c;
        }
        $label = implode('/', $parts) ?: $raw;
        if ($bad) { $skipped[] = [$raw, 'unsafe']; continue; }
        if (!$parts) continue;
        if ($e['link']) { $skipped[] = [$label, 'link']; continue; }
        if (!$dir && $e['enc']) { $skipped[] = [$label, 'protected']; continue; }
        if (!$dir && !in_array($e['method'], [0, 8], true)) { $skipped[] = [$label, 'method']; continue; }
        $items[] = ['p' => $parts, 'd' => $dir, 'm' => $e['method'], 'c' => $e['csize'], 'u' => $dir ? 0 : $e['usize'], 'o' => $e['off'], 'crc' => $e['crc'], 't' => $e['time']];
    }
    if ($items && $strip !== null) {
        $first = mb_strtolower($items[0]['p'][0]);
        $one = true;
        foreach ($items as $it) if (mb_strtolower($it['p'][0]) !== $first || (count($it['p']) === 1 && !$it['d'])) { $one = false; break; }
        // (a ZIP the drive renamed, «Photos (2).zip», counts as «Photos.zip»)
        if ($one && in_array($first, [mb_strtolower($strip), mb_strtolower((string)preg_replace('/ \(\d+\)$/', '', $strip))], true)) {
            foreach ($items as $i => $it) $items[$i]['p'] = array_slice($it['p'], 1);
            $items = array_values(array_filter($items, fn($it) => $it['p'] !== []));
        }
    }
    // folders deeper than the drive allows (counted from where they go)
    $keep = [];
    foreach ($items as $it) {
        if ($depth + count($it['p']) - ($it['d'] ? 0 : 1) > MAX_DEPTH) { if (!$it['d']) $skipped[] = [implode('/', $it['p']), 'deep']; continue; }
        $keep[] = $it;
    }
    return [$keep, $skipped];
}

/** The two files of a job of this person, or null when the id is not one. */
function unzip_files(int $uid, $job): ?array
{
    if (!is_string($job) || !preg_match('/^[a-f0-9]{32}$/', $job)) return null;
    $d = storage_dir($uid);
    return ["$d/unzip-$job.json", "$d/unzip-$job.list"];
}

/** unzip.start: answers {job, folder (null: My drive), total, files, skipped}. */
function unzip_start(array $u, array $n, array $b = []): array
{
    if ($n['trashed_at']) fail('in_trash', 409);
    if (!preg_match('/\.zip$/i', (string)$n['name']) || !$n['bkey']) fail('not_zip', 400);
    $src = blob_path((int)$n['user_id'], (string)$n['bkey']);
    if (!is_file($src)) fail('not_found', 404);
    // the jobs left behind (a page closed half-way) go after two days
    foreach (glob(storage_dir((int)$u['id']) . '/unzip-*.json') ?: [] as $f) if (filemtime($f) < time() - 172800) { @unlink($f); @unlink(substr($f, 0, -5) . '.list'); }
    @set_time_limit(60);
    $entries = unzip_entries($src);
    if ($entries === null) fail('zip_bad', 422);
    // where it goes: the folder chosen (null: My drive), or next to the ZIP when this person can add there, otherwise
    // in their My drive
    $parent = null;
    if (array_key_exists('to', $b)) {
        $parent = reach_folder($u, $b['to'], 'add');
        if ($parent && $parent['trashed_at']) fail('in_trash', 409);
    } elseif ($n['parent_id'] !== null) {
        $st = db()->prepare('SELECT * FROM ' . t('nodes') . ' WHERE id = ?');
        $st->execute([(int)$n['parent_id']]);
        $p = $st->fetch();
        if ($p && !$p['trashed_at'] && level(node_role($u, $p)) >= level('add')) $parent = $p;
    }
    $owner = $parent ? (int)$parent['user_id'] : (int)$u['id'];
    $pid = $parent ? (int)$parent['id'] : null;
    $depth = $parent ? count(node_path($parent)) : 0;
    if ($depth >= MAX_DEPTH) fail('too_deep', 422);
    $direct = ($b['into'] ?? 'folder') === 'here';
    $base = clean_name(preg_replace('/\.zip$/i', '', (string)$n['name'])) ?: 'ZIP';
    $only = null;
    if (isset($b['only'])) {
        if (!is_array($b['only']) || !$b['only'] || count($b['only']) > ARCHIVE_MAX_ENTRIES) fail('bad_request', 422);
        $only = array_values(array_filter(array_map(fn($p) => is_string($p) ? trim($p, '/') : '', $b['only']), fn($p) => $p !== ''));
        if (!$only) fail('bad_request', 422);
    }
    [$items, $skipped] = unzip_plan($entries, $direct ? $depth : $depth + 1, $direct ? null : $base, $only);
    $files = count(array_filter($items, fn($it) => !$it['d']));
    if (!$items) fail($only !== null && !$skipped ? 'not_found' : (count($entries) && $skipped ? 'zip_nothing' : 'zip_empty'), $only !== null && !$skipped ? 404 : 422);
    $bytes = array_sum(array_column($items, 'u'));
    $quota = user_quota(user_row($owner));
    if (user_used($owner, true) + $bytes > $quota) send_json(['ok' => false, 'error' => 'quota', 'need' => $bytes, 'used' => user_used($owner), 'quota' => $quota], 413);
    if (count_nodes($owner) + count($items) + 1 > MAX_NODES) fail('too_many', 422);
    // the folder where everything goes: a new one named as the ZIP, or the one chosen itself
    if ($direct) $root = $parent;
    else {
        $uid = new_uid();
        db()->prepare('INSERT INTO ' . t('nodes') . " (uid, user_id, parent_id, kind, name, created_by, created_at, updated_at) VALUES (?,?,?,'folder',?,?,?,?)")
            ->execute([$uid, $owner, $pid, free_name($owner, $pid, $base), $u['id'], now_utc(), now_utc()]);
        $root = node_by_uid($uid);
    }
    $rootId = $root ? (int)$root['id'] : null;
    $job = new_key();
    [$state, $list] = unzip_files((int)$u['id'], $job);
    if (@file_put_contents($list, json_encode($items, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE)) === false) throw new RuntimeException('storage not writable');
    file_put_contents($state, json_encode(['zip' => (int)$n['id'], 'src' => (int)$n['user_id'], 'bkey' => $n['bkey'], 'owner' => $owner, 'root' => $rootId,
        'pos' => 0, 'count' => count($items), 'bytes' => 0, 'total' => $bytes, 'files' => 0, 'all' => $files, 'dirs' => ['' => $rootId], 'skipped' => $skipped]));
    return ['job' => $job, 'folder' => $root ? out_node($root) : null, 'total' => $bytes, 'files' => $files, 'skipped' => count($skipped)];
}

/** One entry into $to: true, or why it was not (damaged). */
function unzip_copy($zf, array $it, string $to)
{
    fseek($zf, $it['o']);
    $lh = (string)fread($zf, 30);
    if (strlen($lh) < 30 || substr($lh, 0, 4) !== "PK\x03\x04") return 'damaged';
    $l = unpack('vnlen/vxlen', substr($lh, 26, 4));
    fseek($zf, $it['o'] + 30 + $l['nlen'] + $l['xlen']);
    $out = @fopen($to, 'wb');
    if (!$out) throw new RuntimeException('storage not writable');
    $crc = hash_init('crc32b');
    $inf = $it['m'] === 8 ? inflate_init(ZLIB_ENCODING_RAW) : null;
    $left = $it['c'];
    $n = 0;
    try {
        while ($left > 0) {
            $buf = fread($zf, min($inf ? UNZIP_IN : 1048576, $left));
            if ($buf === false || $buf === '') return 'damaged';
            $left -= strlen($buf);
            $data = $inf ? @inflate_add($inf, $buf, $left > 0 ? ZLIB_NO_FLUSH : ZLIB_FINISH) : $buf;
            if ($data === false) return 'damaged';
            $n += strlen($data);
            if ($n > $it['u']) return 'damaged'; // more than the index says: never written past it
            hash_update($crc, $data);
            if ($data !== '' && fwrite($out, $data) !== strlen($data)) throw new RuntimeException('storage full');
        }
    } finally {
        fclose($out);
    }
    return $n === $it['u'] && hash_final($crc) === sprintf('%08x', $it['crc']) ? true : 'damaged';
}

/** The folder of these path pieces inside the job (null: My drive), made when missing or the one already there with that name. */
function unzip_folder(array &$S, array $parts, int $owner, int $by, int &$nodes): ?int
{
    $key = '';
    $id = $S['dirs'][''] === null ? null : (int)$S['dirs'][''];
    foreach ($parts as $x) {
        $key .= '/' . mb_strtolower($x);
        if (!isset($S['dirs'][$key])) {
            // extracted straight into a folder: a folder with this name already there gets the files (they are joined)
            $st = db()->prepare('SELECT id FROM ' . t('nodes') . ' WHERE user_id = ? AND parent_id ' . ($id === null ? 'IS NULL' : '= ' . $id) . " AND kind = 'folder' AND trashed_at IS NULL AND LOWER(name) = LOWER(?) LIMIT 1");
            $st->execute([$owner, $x]);
            if ($same = $st->fetchColumn()) { $S['dirs'][$key] = (int)$same; $id = (int)$same; continue; }
            if ($nodes >= MAX_NODES) throw new DomainException('too_many');
            $nodes++;
            $uid = new_uid();
            db()->prepare('INSERT INTO ' . t('nodes') . " (uid, user_id, parent_id, kind, name, created_by, created_at, updated_at) VALUES (?,?,?,'folder',?,?,?,?)")
                ->execute([$uid, $owner, $id, unzip_name($owner, $id, $x), $by, now_utc(), now_utc()]);
            $S['dirs'][$key] = (int)db()->lastInsertId();
        }
        $id = (int)$S['dirs'][$key];
    }
    return $id;
}

/** A free name in a folder made by the job (its names are asked once per step and kept: thousands of files stay quick). */
function unzip_name(int $owner, ?int $parent, string $name): string
{
    static $taken = [];
    $pid = $parent ?? 0; // 0: My drive
    if (!isset($taken[$pid])) {
        $st = db()->prepare('SELECT name FROM ' . t('nodes') . ' WHERE user_id = ? AND parent_id ' . ($parent === null ? 'IS NULL' : '= ' . $parent) . ' AND trashed_at IS NULL');
        $st->execute([$owner]);
        $taken[$pid] = array_flip(array_map('mb_strtolower', $st->fetchAll(PDO::FETCH_COLUMN)));
    }
    $try = $name;
    if (isset($taken[$pid][mb_strtolower($try)])) {
        $dot = mb_strrpos($name, '.');
        [$base, $ext] = $dot > 0 ? [mb_substr($name, 0, $dot), mb_substr($name, $dot)] : [$name, ''];
        for ($i = 2; isset($taken[$pid][mb_strtolower($try)]); $i++) $try = mb_substr($base, 0, 240) . " ($i)" . $ext;
    }
    $taken[$pid][mb_strtolower($try)] = 1;
    return $try;
}

/** unzip.step: a few seconds of work. Answers {done, bytes, total, files, all, skipped (+ list and folder when done)}. */
function unzip_step(array $u, $job): array
{
    $paths = unzip_files((int)$u['id'], $job);
    if (!$paths || !is_file($paths[0])) fail('zip_job_gone', 410);
    [$statePath, $listPath] = $paths;
    $lock = fopen($statePath, 'r+');
    if (!$lock || !flock($lock, LOCK_EX | LOCK_NB)) return ['busy' => true]; // another step of the same job is still working
    $end = function (?string $error, array $S, bool $done) use ($statePath, $listPath, $lock, $u): array {
        if ($done || $error) { @unlink($statePath); @unlink($listPath); }
        flock($lock, LOCK_UN);
        fclose($lock);
        $root = $S['root'] === null ? null : node_by_uid((string)(db()->query('SELECT uid FROM ' . t('nodes') . ' WHERE id = ' . (int)$S['root'])->fetchColumn() ?: ''));
        $out = ['done' => $done, 'error' => $error, 'bytes' => $S['bytes'], 'total' => $S['total'], 'files' => $S['files'], 'all' => $S['all'], 'skipped' => count($S['skipped'])];
        if ($done || $error) $out += ['skippedList' => array_slice($S['skipped'], 0, UNZIP_SKIP_LIST), 'folder' => $root ? out_node($root) : null] + drive_space($u);
        return $out;
    };
    $S = json_decode((string)stream_get_contents($lock), true);
    $list = json_decode((string)@file_get_contents($listPath), true);
    if (!is_array($S) || !is_array($list)) { @unlink($statePath); @unlink($listPath); fail('zip_job_gone', 410); }
    // the folder it goes into must still be there, and this person may still add to it (My drive always is)
    if ($S['root'] !== null) {
        $st = db()->prepare('SELECT * FROM ' . t('nodes') . ' WHERE id = ?');
        $st->execute([$S['root']]);
        $root = $st->fetch();
        if (!$root || $root['trashed_at'] || level(node_role($u, $root)) < level('add')) return $end('zip_folder_gone', $S, false);
    }
    $src = blob_path((int)$S['src'], (string)$S['bkey']);
    $zf = @fopen($src, 'rb');
    if (!$zf) return $end('not_found', $S, false);
    @set_time_limit(300); // one big file is extracted whole in its step
    $owner = (int)$S['owner'];
    $quota = user_quota(user_row($owner));
    $used = user_used($owner, true);
    $nodes = count_nodes($owner);
    $t0 = microtime(true);
    $did = 0;
    $save = function () use (&$S, $lock) { ftruncate($lock, 0); rewind($lock); fwrite($lock, json_encode($S, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE)); fflush($lock); };
    try {
        while ($S['pos'] < count($list) && microtime(true) - $t0 < UNZIP_SECONDS && $did < UNZIP_BYTES) {
            $it = $list[$S['pos']];
            $pid = unzip_folder($S, $it['d'] ? $it['p'] : array_slice($it['p'], 0, -1), $owner, (int)$u['id'], $nodes);
            if (!$it['d']) {
                if ($used + $it['u'] > $quota) throw new DomainException('quota');
                if ($nodes >= MAX_NODES) throw new DomainException('too_many');
                $key = new_key();
                $dst = blob_path($owner, $key);
                $r = unzip_copy($zf, $it, "$dst.part");
                if ($r !== true) { @unlink("$dst.part"); $S['skipped'][] = [implode('/', $it['p']), $r]; }
                else {
                    if (!@rename("$dst.part", $dst)) throw new RuntimeException('cannot store the file');
                    $name = unzip_name($owner, $pid, (string)end($it['p']));
                    $at = $it['t'] && preg_match('/^\d{4}-\d\d-\d\d \d\d:\d\d$/', $it['t']) ? $it['t'] . ':00' : null;
                    db()->prepare('INSERT INTO ' . t('nodes') . " (uid, user_id, parent_id, kind, name, mime, size, bkey, created_by, modified_at, created_at, updated_at) VALUES (?,?,?,'file',?,?,?,?,?,?,?,?)")
                        ->execute([new_uid(), $owner, $pid, $name, guess_mime($name, ''), $it['u'], $key, $u['id'], $at, now_utc(), now_utc()]);
                    $used += $it['u'];
                    $nodes++;
                    $S['files']++;
                }
                $did += $it['u'];
                $S['bytes'] += $it['u'];
            }
            $S['pos']++;
            $save();
        }
    } catch (DomainException $e) {
        fclose($zf);
        $save();
        return $end($e->getMessage(), $S, false);
    }
    fclose($zf);
    return $end(null, $S, $S['pos'] >= count($list));
}

/** unzip.cancel: the job is forgotten, what was extracted stays. */
function unzip_cancel(array $u, $job): void
{
    $paths = unzip_files((int)$u['id'], $job);
    if (!$paths) return;
    // a step still working finishes its file first
    $lock = @fopen($paths[0], 'r+');
    if ($lock) { flock($lock, LOCK_EX); @unlink($paths[0]); @unlink($paths[1]); flock($lock, LOCK_UN); fclose($lock); }
}
