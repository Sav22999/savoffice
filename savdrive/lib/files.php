<?php
/**
 * SavDrive — files and folders: where they are kept on disk, who can reach them, names, moving, the trash.
 *
 * A file is stored as <storage>/<user id>/<bkey> (32 random hex digits, no extension: nothing on disk can be run or
 * guessed). The folder should be outside the web root; inside it, storage/.htaccess refuses every request anyway.
 * <storage>/apps/<app> holds the files of the other apps of SavOffice (../identity/storage.php): SavDrive only ever
 * touches the folders named with a number.
 */

declare(strict_types=1);

require_once __DIR__ . '/space.php'; // savspace_rev(): the revision of the content of a file, the same for every app

// The files of the apps of SavOffice: extension => [app folder, mime]. SavDrive can make an empty one of each and open
// it in its app (the app reads it from ../savdrive/api/?r=file.get, see assets/savoffice/savoffice.js).
const SAVOFFICE = [
    'savdoc' => ['savdocuments', 'application/vnd.savdocuments.document+zip'],
    'savspr' => ['savspreadsheets', 'application/vnd.savspreadsheets.workbook+zip'],
    'savpre' => ['savpresentations', 'application/vnd.savpresentations'],
    'savboo' => ['savbooks', 'application/vnd.savbooks.book+zip'],
    'savwhi' => ['savwhiteboard', 'application/vnd.savwhiteboard.board+zip'],
    'savnot' => ['savnotes', 'application/vnd.savnotes.notebook+zip'],
    'savdia' => ['savdiagrams', 'application/vnd.savdiagrams.diagram+zip'],
    'savsco' => ['savscores', 'application/vnd.savscores.score+zip'],
    'savfor' => ['savforms', 'application/vnd.savforms.form+zip'],
    'savtas' => ['savtasks', 'application/vnd.savtasks.list+zip'],
    'savcal' => ['savcalendar', 'application/vnd.savcalendar.calendar+zip'],
    'savsch' => ['savschedules', 'application/vnd.savschedules.schedule+zip'],
    'savnew' => ['savnewsletters', 'application/vnd.savnewsletters.newsletter+zip'],
    'savspl' => ['savsplits', 'application/vnd.savsplits.group+json'],
    'savinv' => ['savinvites', 'application/vnd.savinvites.invite+json'],
    'savcha' => ['savchats', 'application/vnd.savchats.archive+json'],
    'savcla' => ['savclasses', 'application/vnd.savclasses.class+zip'],
    'savtra' => ['savtrackers', 'application/vnd.savtrackers.tracker+json'],
    'savcon' => ['savcontacts', 'application/vnd.savcontacts.contacts+json'],
    'savrea' => ['savreads', 'application/vnd.savreads.library+json'],
    'savpdf' => ['savpdfs', 'application/vnd.savpdfs.document+zip'],
];

/** Types a browser may show inside the page (everything else is always downloaded). */
const INLINE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/avif', 'image/bmp', 'image/heic', 'image/heif', 'image/tiff', 'application/pdf',
    'video/mp4', 'video/webm', 'video/ogg', 'video/quicktime', 'video/x-m4v', 'video/3gpp', 'audio/mpeg', 'audio/mp4', 'audio/ogg', 'audio/wav', 'audio/webm', 'audio/flac', 'audio/aac', 'text/plain'];

function storage_dir(int $uid = 0): string
{
    $base = (string)config_value('storage');
    if (!is_dir($base)) {
        if (!@mkdir($base, 0750, true) && !is_dir($base)) throw new RuntimeException('storage folder cannot be created');
        @file_put_contents($base . '/.htaccess', "<IfModule mod_authz_core.c>\n  Require all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\n  Order allow,deny\n  Deny from all\n</IfModule>\n");
    }
    if (!$uid) return $base;
    $d = $base . '/' . $uid;
    if (!is_dir($d) && !@mkdir($d, 0750, true) && !is_dir($d)) throw new RuntimeException('storage folder cannot be created');
    return $d;
}

function blob_path(int $uid, string $bkey): string
{
    if (!preg_match('/^[a-f0-9]{32}$/', $bkey)) throw new RuntimeException('bad blob');
    return storage_dir($uid) . '/' . $bkey;
}

function new_key(): string
{
    return bin2hex(random_bytes(16));
}

function new_uid(): string
{
    return substr(strtr(base64_encode(random_bytes(12)), '+/', 'xy'), 0, 16);
}

/** A name a file can have everywhere: no slashes or control characters, not empty, at most 255 characters. */
function clean_name($v): string
{
    $n = is_string($v) ? $v : '';
    $n = preg_replace('/[\x00-\x1F\x7F\/\\\\]+/u', ' ', $n) ?? '';
    $n = trim(preg_replace('/\s+/u', ' ', $n) ?? '');
    $n = trim($n, '.');
    return mb_substr($n, 0, 255);
}

/**
 * Scheduled release ("embargo") of a share link, from a nodes row. The server clock decides (UTC), never the visitor's:
 * open when there is no schedule, or the owner released it by hand, or the set time has passed. 'show' tells the link page
 * what to reveal before then (the name, the description, the size, the type, the time and countdown).
 */
function share_release(array $n): array
{
    $at = ($n['release_at'] ?? '') !== '' ? (string)$n['release_at'] : null;
    $until = ($n['release_until'] ?? '') !== '' ? (string)$n['release_until'] : null;
    $manual = !empty($n['release_manual']);
    $configured = $at !== null || $manual || $until !== null;
    // would be available ignoring the end time: no release gate (mode none), or released by hand, or the time has come
    $relOpen = !($at !== null || $manual) || !empty($n['released']) || ($at !== null && strtotime($at . ' UTC') <= time());
    $expired = $until !== null && strtotime($until . ' UTC') <= time();
    $cfg = [];
    if (!empty($n['release_cfg'])) { $d = json_decode((string)$n['release_cfg'], true); if (is_array($d)) $cfg = $d; }
    $show = is_array($cfg['show'] ?? null) ? $cfg['show'] : [];
    return ['configured' => $configured, 'open' => $relOpen && !$expired, 'state' => $expired ? 'expired' : ($relOpen ? 'open' : 'waiting'),
        'at' => $at, 'until' => $until, 'manual' => $manual, 'desc' => (string)($cfg['desc'] ?? ''),
        'show' => ['name' => !empty($show['name']), 'desc' => !empty($show['desc']), 'size' => !empty($show['size']), 'type' => !empty($show['type']), 'time' => !empty($show['time'])]];
}

/** The release state of a share link as the owner sees it (for the share dialog). */
function share_state_out(array $n): array
{
    $r = share_release($n);
    return ['mode' => ($n['release_at'] ?? '') !== '' ? 'time' : (!empty($n['release_manual']) ? 'manual' : 'none'),
        'at' => iso($r['at']), 'until' => iso($r['until']), 'state' => $r['state'],
        'released' => !empty($n['released']), 'open' => $r['open'], 'desc' => $r['desc'], 'show' => $r['show']];
}

/**
 * What a share link points to (a file or a folder), with the name of its owner: null when the token is not good, the
 * thing is in the trash (trashing it also forgets the link) or its owner cannot use SavDrive any more. Never the Vault:
 * what it keeps is not in nodes at all (lib/vault.php).
 */
function pub_node(string $tok): ?array
{
    if (!preg_match('/^[a-f0-9]{32}$/', $tok)) return null;
    $st = db()->prepare('SELECT n.*, u.name owner, u.activated, u.status ustatus FROM ' . t('nodes') . ' n JOIN ' . t('users') . ' u ON u.id = n.user_id WHERE n.share_token = ? AND n.trashed_at IS NULL');
    $st->execute([$tok]);
    $n = $st->fetch() ?: null;
    return $n && $n['ustatus'] === 'active' && $n['activated'] ? $n : null;
}

/**
 * Something inside a folder shared with a link (the folder itself for its own uid): it must belong to the same owner,
 * be out of the trash, and every folder between it and the shared one too. Null otherwise.
 */
function pub_inside(array $root, string $uid, ?string $kind = null): ?array
{
    if ($root['kind'] !== 'folder') return null;
    $n = $uid === '' || $uid === $root['uid'] ? $root : node_by_uid($uid);
    if (!$n || (int)$n['user_id'] !== (int)$root['user_id'] || $n['trashed_at'] || ($kind && $n['kind'] !== $kind)) return null;
    if ((int)$n['id'] === (int)$root['id']) return $n;
    $st = db()->prepare('SELECT id, parent_id, trashed_at FROM ' . t('nodes') . ' WHERE id = ? AND user_id = ?');
    for ($p = $n['parent_id'], $i = 0; $p !== null && $i <= MAX_DEPTH + 1; $i++) {
        if ((int)$p === (int)$root['id']) return $n;
        $st->execute([(int)$p, (int)$root['user_id']]);
        $row = $st->fetch();
        if (!$row || $row['trashed_at']) return null;
        $p = $row['parent_id'];
    }
    return null;
}

/**
 * A folder whose link lets people add (Add only) and the folder of it where they add (?in= / body in: the shared one or one
 * inside it): never while the link is not open (a scheduled release, or its end passed). 404 otherwise, also once the owner
 * turned it off.
 */
function pub_adding(): array
{
    $n = pub_node((string)($_GET['t'] ?? body()['t'] ?? ''));
    if (!$n || $n['kind'] !== 'folder' || empty($n['link_add'])) fail('not_found', 404);
    $rel = share_release($n);
    if ($rel['configured'] && !$rel['open']) fail('not_found', 404);
    $f = pub_inside($n, (string)($_GET['in'] ?? body()['in'] ?? ''), 'folder');
    if (!$f) fail('not_found', 404);
    return [$n, $f];
}

/** The end of a file added through a folder link: a new file of the owner (a name already there gets "(2)"). */
function pub_add_done(array $root, array $up, string $part, string $by): array
{
    $owner = (int)$root['user_id'];
    $pid = (int)$up['parent_id'];
    $st = db()->prepare('SELECT uid FROM ' . t('nodes') . ' WHERE id = ?');
    $st->execute([$pid]);
    if (!pub_inside($root, (string)$st->fetchColumn(), 'folder')) { db()->prepare('DELETE FROM ' . t('uploads') . ' WHERE id = ?')->execute([$up['id']]); @unlink($part); fail('not_found', 404); } // its folder went meanwhile
    $key = new_key();
    if (!@rename($part, blob_path($owner, $key))) throw new RuntimeException('cannot store the file');
    $uid = new_uid();
    db()->prepare('INSERT INTO ' . t('nodes') . " (uid, user_id, parent_id, kind, name, mime, size, bkey, created_by, link_by, modified_at, created_at, updated_at) VALUES (?,?,?,'file',?,?,?,?,NULL,?,?,?,?)")
        ->execute([$uid, $owner, $pid, free_name($owner, $pid, (string)$up['name']), $up['mime'], $up['size'], $key, $by, $up['modified_at'] ?? null, now_utc(), now_utc()]);
    db()->prepare('DELETE FROM ' . t('uploads') . ' WHERE id = ?')->execute([$up['id']]);
    $n = node_by_uid($uid);
    return ['id' => $n['uid'], 'name' => $n['name']];
}

/**
 * A folder shared with a link, as its page lists it: [rows by id, child ids by parent id, size(id) → [bytes, items, files]].
 * Only what is out of the trash: what is inside a folder in the trash is never reached from here.
 */
function pub_tree(array $f): array
{
    $owner = (int)$f['user_id'];
    $ids = implode(',', subtree_ids($owner, (int)$f['id']));
    $st = db()->prepare('SELECT id, uid, parent_id, kind, name, mime, size, updated_at FROM ' . t('nodes') . " WHERE user_id = ? AND id IN ($ids) AND trashed_at IS NULL");
    $st->execute([$owner]);
    $rows = [];
    $kids = [];
    foreach ($st->fetchAll() as $n) {
        $rows[(int)$n['id']] = $n;
        if ((int)$n['id'] !== (int)$f['id']) $kids[(int)$n['parent_id']][] = (int)$n['id'];
    }
    $memo = [];
    $size = function (int $id, int $depth = 0) use (&$size, &$kids, &$rows, &$memo): array {
        if (isset($memo[$id])) return $memo[$id];
        $b = 0; $c = 0; $files = 0;
        if ($depth <= MAX_DEPTH) foreach ($kids[$id] ?? [] as $k) {
            if ($rows[$k]['kind'] === 'file') { $b += (int)$rows[$k]['size']; $c++; $files++; continue; }
            [$kb, $kc, $kf] = $size($k, $depth + 1);
            $b += $kb; $c += 1 + $kc; $files += $kf;
        }
        return $memo[$id] = [$b, $c, $files];
    };
    return [$rows, $kids, $size];
}

/**
 * The files of a folder for a ZIP (lib/zipstream.php), with the path of each from the folder down. $roles: the levels of
 * a person who is not the owner (only what they can read goes in); null = everything that is not in the trash.
 */
function folder_zip_entries(int $owner, array $f, ?array $roles = null): array
{
    $ids = implode(',', subtree_ids($owner, (int)$f['id']));
    $st = db()->prepare('SELECT id, parent_id, kind, name, size, bkey, updated_at, modified_at, trashed_at FROM ' . t('nodes') . " WHERE user_id = ? AND id IN ($ids)");
    $st->execute([$owner]);
    $rows = [];
    foreach ($st->fetchAll() as $n) $rows[(int)$n['id']] = $n;
    // the path of a file inside the folder: the names of the folders between them (none of them in the trash)
    $path = function (array $n) use (&$rows, $f): ?string {
        $parts = [$n['name']];
        for ($p = (int)$n['parent_id'], $i = 0; $p && $p !== (int)$f['id']; $p = (int)$rows[$p]['parent_id'], $i++) {
            if (!isset($rows[$p]) || $rows[$p]['trashed_at'] || $i > MAX_DEPTH) return null;
            array_unshift($parts, $rows[$p]['name']);
        }
        return implode('/', $parts);
    };
    $entries = [];
    foreach ($rows as $id => $n) {
        if ($n['kind'] !== 'file' || !$n['bkey'] || $n['trashed_at'] || ($roles !== null && level($roles[$id] ?? null) < level('read'))) continue;
        if (($name = $path($n)) === null) continue;
        $entries[] = ['name' => $name, 'path' => blob_path($owner, (string)$n['bkey']), 'size' => (int)$n['size'], 'time' => $n['modified_at'] ?? $n['updated_at']];
    }
    usort($entries, fn($a, $b) => strcmp($a['name'], $b['name']));
    return $entries;
}

/** The type of a file from its name, when the browser did not give a good one. */
/**
 * The date a file had on the device it came from ("last modified"), sent by the browser in milliseconds (File.lastModified):
 * a DATETIME in UTC, or null when it is missing or not believable (before 1970 + 1 day, or in the future).
 */
function modified_from($v): ?string
{
    if (!is_numeric($v)) return null;
    $s = (int)floor((float)$v / 1000);
    return $s > 86400 && $s < time() + 86400 ? gmdate('Y-m-d H:i:s', $s) : null;
}

/** The RAW file of a camera, by its extension (DNG, CR2, NEF, ARW…). */
const RAW_EXT = 'dng|cr2|cr3|crw|nef|nrw|arw|srf|sr2|raf|orf|rw2|rwl|pef|srw|3fr|iiq|x3f|erf|kdc|mrw|raw';
function is_raw_name(string $name): bool
{
    return (bool)preg_match('/\.(' . RAW_EXT . ')$/i', $name);
}

function guess_mime(string $name, string $given): string
{
    $ext = strtolower(pathinfo($name, PATHINFO_EXTENSION));
    if (isset(SAVOFFICE[$ext])) return SAVOFFICE[$ext][1];
    $map = ['txt' => 'text/plain', 'md' => 'text/markdown', 'csv' => 'text/csv', 'pdf' => 'application/pdf', 'png' => 'image/png', 'jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg',
        'gif' => 'image/gif', 'webp' => 'image/webp', 'avif' => 'image/avif', 'svg' => 'image/svg+xml', 'bmp' => 'image/bmp', 'heic' => 'image/heic', 'heif' => 'image/heif', 'tif' => 'image/tiff', 'tiff' => 'image/tiff',
        // the RAW files of cameras: pictures too (SavPhotos shows them with the JPEG they carry inside)
        'dng' => 'image/x-adobe-dng', 'cr2' => 'image/x-canon-cr2', 'cr3' => 'image/x-canon-cr3', 'crw' => 'image/x-canon-crw', 'nef' => 'image/x-nikon-nef', 'nrw' => 'image/x-nikon-nrw', 'arw' => 'image/x-sony-arw',
        'srf' => 'image/x-sony-srf', 'sr2' => 'image/x-sony-sr2', 'raf' => 'image/x-fuji-raf', 'orf' => 'image/x-olympus-orf', 'rw2' => 'image/x-panasonic-rw2', 'rwl' => 'image/x-leica-rwl', 'pef' => 'image/x-pentax-pef',
        'srw' => 'image/x-samsung-srw', '3fr' => 'image/x-hasselblad-3fr', 'iiq' => 'image/x-phaseone-iiq', 'x3f' => 'image/x-sigma-x3f', 'erf' => 'image/x-epson-erf', 'kdc' => 'image/x-kodak-kdc', 'mrw' => 'image/x-minolta-mrw', 'raw' => 'image/x-raw',
        'mp4' => 'video/mp4', 'webm' => 'video/webm', 'mov' => 'video/quicktime', 'm4v' => 'video/x-m4v', '3gp' => 'video/3gpp',
        'mp3' => 'audio/mpeg', 'm4a' => 'audio/mp4', 'aac' => 'audio/aac', 'ogg' => 'audio/ogg', 'oga' => 'audio/ogg', 'opus' => 'audio/ogg', 'wav' => 'audio/wav', 'flac' => 'audio/flac', 'zip' => 'application/zip', 'docx' => 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'xlsx' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'pptx' => 'application/vnd.openxmlformats-officedocument.presentationml.presentation', 'odt' => 'application/vnd.oasis.opendocument.text',
        'ods' => 'application/vnd.oasis.opendocument.spreadsheet', 'odp' => 'application/vnd.oasis.opendocument.presentation', 'json' => 'application/json', 'epub' => 'application/epub+zip'];
    if (isset($map[$ext])) return $map[$ext];
    $given = strtolower(trim($given));
    return preg_match('#^[a-z0-9.+-]+/[a-z0-9.+-]+$#', $given) && strlen($given) <= 100 ? $given : 'application/octet-stream';
}

function node_by_uid(string $uid): ?array
{
    if (!preg_match('/^[A-Za-z0-9]{16}$/', $uid)) return null;
    $st = db()->prepare('SELECT * FROM ' . t('nodes') . ' WHERE uid = ?');
    $st->execute([$uid]);
    return $st->fetch() ?: null;
}

/** A file or folder of this account (never one of somebody else). */
function own_node(array $u, $uid, ?string $kind = null): array
{
    $n = is_string($uid) ? node_by_uid($uid) : null;
    if (!$n || (int)$n['user_id'] !== (int)$u['id'] || ($kind && $n['kind'] !== $kind)) fail('not_found', 404);
    return $n;
}

/** The folder a request points to: null = My drive. Never a folder in the trash. */
function target_folder(array $u, $uid): ?array
{
    if ($uid === null || $uid === '' || $uid === 'root') return null;
    $f = own_node($u, $uid, 'folder');
    if ($f['trashed_at']) fail('in_trash', 409);
    return $f;
}

/** The folders from My drive down to this one (included). */
function node_path(array $n): array
{
    $out = [];
    for ($i = 0; $n && $i <= MAX_DEPTH + 1; $i++) {
        array_unshift($out, $n);
        if ($n['parent_id'] === null) break;
        $st = db()->prepare('SELECT * FROM ' . t('nodes') . ' WHERE id = ?');
        $st->execute([$n['parent_id']]);
        $n = $st->fetch() ?: null;
    }
    return $out;
}

/** Ids of a folder and of everything inside it, at any depth. */
function subtree_ids(int $uid, int $id): array
{
    $all = [$id];
    $level = [$id];
    for ($i = 0; $level && $i <= MAX_DEPTH + 1; $i++) {
        $in = implode(',', array_map('intval', $level));
        $st = db()->prepare('SELECT id FROM ' . t('nodes') . " WHERE user_id = ? AND parent_id IN ($in)");
        $st->execute([$uid]);
        $level = array_map('intval', $st->fetchAll(PDO::FETCH_COLUMN));
        $all = array_merge($all, $level);
    }
    return $all;
}

/** "Report.pdf" is taken in this folder: "Report (2).pdf", "Report (3).pdf"… */
function free_name(int $uid, ?int $parent, string $name, ?int $except = null): string
{
    $st = db()->prepare('SELECT name FROM ' . t('nodes') . ' WHERE user_id = ? AND parent_id ' . ($parent === null ? 'IS NULL' : '= ' . (int)$parent) . ' AND trashed_at IS NULL' . ($except ? ' AND id <> ' . (int)$except : ''));
    $st->execute([$uid]);
    $taken = array_flip(array_map('mb_strtolower', $st->fetchAll(PDO::FETCH_COLUMN)));
    if (!isset($taken[mb_strtolower($name)])) return $name;
    $dot = mb_strrpos($name, '.');
    [$base, $ext] = $dot > 0 ? [mb_substr($name, 0, $dot), mb_substr($name, $dot)] : [$name, ''];
    for ($i = 2; $i < 10000; $i++) {
        $try = mb_substr($base, 0, 240) . " ($i)" . $ext;
        if (!isset($taken[mb_strtolower($try)])) return $try;
    }
    return $base . ' ' . new_uid() . $ext;
}

function count_nodes(int $uid): int
{
    $st = db()->prepare('SELECT COUNT(*) FROM ' . t('nodes') . ' WHERE user_id = ?');
    $st->execute([$uid]);
    return (int)$st->fetchColumn();
}

/** What the browser knows of a file or folder. */
function out_node(array $n, array $extra = []): array
{
    $ext = strtolower(pathinfo((string)$n['name'], PATHINFO_EXTENSION));
    return $extra + [
        'id' => $n['uid'],
        'kind' => $n['kind'],
        'name' => $n['name'],
        'mime' => $n['mime'],
        'size' => (int)$n['size'],
        'color' => $n['color'],
        'starred' => (bool)$n['starred'],
        'shared' => $n['share_token'] !== null,
        'linkAdd' => $n['share_token'] !== null && !empty($n['link_add']), // the link of a folder lets people add (Add only)
        // a link that was there but whose availability is over: the drive shows it with its own icon
        'linkEnded' => $n['share_token'] !== null && !empty($n['release_until']) && strtotime($n['release_until'] . ' UTC') <= time(),
        'app' => $n['kind'] === 'file' && isset(SAVOFFICE[$ext]) ? SAVOFFICE[$ext][0] : null,
        'trashed' => iso($n['trashed_at']),
        'created' => iso($n['created_at']),
        'ver' => max(1, (int)($n['ver'] ?? 1)), // its version (lib/versions.php): 1 until its content is replaced
        // the revision of its content (lib/space.php): an app saving over the file sends it back (upload.start base)
        'rev' => $n['kind'] === 'file' ? savspace_rev($n['bkey'] ?? null) : null,
        'updated' => iso($n['updated_at']),
        'opened' => iso($n['opened_at']),
    ];
}

/** The uids of the files of SavOffice among these node ids (a list of ints, already safe): still there, or in the trash. */
function office_uids(int $uid, string $ids, bool $alive): array
{
    // and the PDFs: SavPdfs finds its own by their file of SavDrive (pdf.trash with drives)
    $ext = implode(' OR ', array_map(fn($x) => "name LIKE '%.$x'", ['savdoc', 'savspr', 'savpre', 'savboo', 'savwhi', 'savnot', 'savdia', 'savsco', 'pdf']));
    $st = db()->prepare('SELECT uid FROM ' . t('nodes') . " WHERE user_id = ? AND id IN ($ids) AND kind = 'file' AND trashed_at IS " . ($alive ? 'NULL' : 'NOT NULL') . " AND ($ext) LIMIT 2000");
    $st->execute([$uid]);
    return $st->fetchAll(PDO::FETCH_COLUMN);
}

/**
 * The documents of the apps that these files (node ids, a list for IN) became for this person, from any browser or device
 * (app_links: assets/savoffice/savoffice.js): [{id, app, key}]. Not the ones of the apps that only took a file in.
 */
function app_links_of(int $userId, string $ids): array
{
    if ($ids === '') return [];
    try {
        $st = db()->prepare('SELECT n.uid AS id, l.app, l.doc_key AS `key` FROM ' . t('app_links') . ' l JOIN ' . t('nodes') . " n ON n.id = l.node_id WHERE l.user_id = ? AND l.only_in = 0 AND l.node_id IN ($ids) LIMIT 2000");
        $st->execute([$userId]);
        return $st->fetchAll();
    } catch (PDOException $e) {
        if ($e->getCode() === '42S02') return []; // the table is not there yet
        throw $e;
    }
}

/** Deletes rows and their files on disk (the rows of what is inside a folder go with it, by the foreign key). */
function delete_nodes_forever(int $uid, array $ids): int
{
    $ids = array_values(array_unique(array_map('intval', $ids)));
    if (!$ids) return 0;
    $all = [];
    foreach ($ids as $id) $all = array_merge($all, subtree_ids($uid, $id));
    $all = array_values(array_unique($all));
    $in = implode(',', $all);
    $st = db()->prepare('SELECT bkey FROM ' . t('nodes') . " WHERE user_id = ? AND id IN ($in) AND bkey IS NOT NULL");
    $st->execute([$uid]);
    $keys = array_merge($st->fetchAll(PDO::FETCH_COLUMN), version_keys_of($in)); // their earlier versions go with them (lib/versions.php)
    db()->prepare('DELETE FROM ' . t('nodes') . " WHERE user_id = ? AND id IN (" . implode(',', $ids) . ')')->execute([$uid]);
    foreach ($keys as $k) { @unlink(blob_path($uid, (string)$k)); @unlink(blob_path($uid, (string)$k) . '.t.jpg'); @unlink(blob_path($uid, (string)$k) . '.a.json'); foreach (glob(blob_path($uid, (string)$k) . '.p*') ?: [] as $x) @unlink($x); }
    return count($all);
}

/** Everything left in the trash for TRASH_DAYS, versions older than VERSION_DAYS, uploads abandoned half-way (a few per call). */
function purge_old(int $limit = 20): void
{
    version_purge($limit * 10);
    vault_version_purge($limit * 10);
    $st = db()->prepare('SELECT id, user_id FROM ' . t('nodes') . ' WHERE trash_root = 1 AND trashed_at < ? LIMIT ' . (int)$limit);
    $st->execute([gmdate('Y-m-d H:i:s', time() - TRASH_DAYS * 86400)]);
    foreach ($st->fetchAll() as $r) delete_nodes_forever((int)$r['user_id'], [(int)$r['id']]);
    $st = db()->prepare('SELECT id, user_id FROM ' . t('uploads') . ' WHERE expires_at < ? LIMIT ' . (int)$limit);
    $st->execute([now_utc()]);
    foreach ($st->fetchAll() as $r) {
        @unlink(storage_dir((int)$r['user_id']) . '/' . $r['id'] . '.part');
        db()->prepare('DELETE FROM ' . t('uploads') . ' WHERE id = ?')->execute([$r['id']]);
    }
    // reports on a public link are kept two years after they are resolved (privacy notice, DSA); the table is optional
    try {
        db()->prepare('DELETE FROM ' . t('reports') . " WHERE status <> 'open' AND resolved_at < ? LIMIT " . (int)$limit)
            ->execute([gmdate('Y-m-d H:i:s', time() - 730 * 86400)]);
    } catch (Throwable $e) { /* moderation tables not installed on this host */ }
}

/** Removes the whole folder of an account on disk (when the account is deleted). */
function delete_user_storage(int $uid): void
{
    $d = storage_dir() . '/' . $uid;
    if (!is_dir($d)) return;
    foreach (scandir($d) ?: [] as $f) if ($f !== '.' && $f !== '..') @unlink("$d/$f");
    @rmdir($d);
}

/**
 * Sends a file to the browser, with ranges (videos can be moved forward) and the right headers. $inline: shown in the
 * page when its type is safe; otherwise (and always for SVG, HTML…) it is downloaded.
 */
function stream_file(string $path, string $name, string $mime, bool $inline): void
{
    if (!is_file($path)) {
        http_response_code(404);
        exit;
    }
    $size = filesize($path);
    $safe = $inline && in_array($mime, INLINE_TYPES, true);
    $ascii = preg_replace('/[^\x20-\x7E]|["\\\\]/', '_', $name);
    header('Content-Type: ' . ($safe ? $mime : 'application/octet-stream'));
    header('Content-Disposition: ' . ($safe ? 'inline' : 'attachment') . '; filename="' . $ascii . '"; filename*=UTF-8\'\'' . rawurlencode($name));
    header('X-Content-Type-Options: nosniff');
    // nothing a file contains can run; a PDF keeps the viewer of the browser (which a sandbox would block)
    header("Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'" . ($safe && $mime === 'application/pdf' ? '' : '; sandbox'));
    header('Cache-Control: private, max-age=0, must-revalidate');
    header('Accept-Ranges: bytes');
    $start = 0;
    $end = $size - 1;
    if (preg_match('/^bytes=(\d*)-(\d*)$/', (string)($_SERVER['HTTP_RANGE'] ?? ''), $m) && ($m[1] !== '' || $m[2] !== '')) {
        if ($m[1] === '') {
            $start = max(0, $size - (int)$m[2]);
        } else {
            $start = (int)$m[1];
            if ($m[2] !== '') $end = min($end, (int)$m[2]);
        }
        if ($start > $end || $start >= $size) {
            http_response_code(416);
            header("Content-Range: bytes */$size");
            exit;
        }
        http_response_code(206);
        header("Content-Range: bytes $start-$end/$size");
    }
    header('Content-Length: ' . ($end - $start + 1));
    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'HEAD') exit;
    @set_time_limit(0);
    while (ob_get_level()) ob_end_clean();
    $fh = fopen($path, 'rb');
    fseek($fh, $start);
    $left = $end - $start + 1;
    while ($left > 0 && !feof($fh) && !connection_aborted()) {
        $buf = fread($fh, (int)min(1048576, $left));
        if ($buf === false) break;
        echo $buf;
        flush();
        $left -= strlen($buf);
    }
    fclose($fh);
    exit;
}

/** "2 GB", "1.5 GB", "750 MB" for the emails. */
function human_bytes(int $b): string
{
    if ($b >= GB) return rtrim(rtrim(number_format($b / GB, 1, '.', ''), '0'), '.') . ' GB';
    return max(1, (int)round($b / 1048576)) . ' MB';
}

// ---------- small pictures (the cards of the grid) and the details of a picture

/**
 * The small picture of an image file (480 px at most, JPEG), made the first time with GD and kept next to the file as
 * <bkey>.t.jpg. Null when GD cannot read it (HEIC, TIFF, RAW…: the card shows the kind of file instead).
 */
function thumb_path(array $n): ?string
{
    $src = blob_path((int)$n['user_id'], (string)$n['bkey']);
    $out = $src . '.t.jpg';
    if (is_file($out)) return $out;
    if (!function_exists('imagecreatefromstring') || !is_file($src)) return null;
    // a RAW file of a camera: the JPEG it carries inside (lib/exif.php raw_preview), drawn small
    if (is_raw_name((string)$n['name'])) {
        require_once __DIR__ . '/exif.php';
        $prev = raw_preview_file($n);
        if (!$prev) return null;
        $src = $prev;
    } elseif ((int)$n['size'] > 40 * 1048576) return null;
    $info = @getimagesize($src);
    // too large for the memory PHP has (the file read, the picture, a turned copy): left alone, never a crash
    $turn = function_exists('exif_read_data') && ($info[2] ?? 0) === IMAGETYPE_JPEG && in_array((int)(@exif_read_data($src)['Orientation'] ?? 1), [3, 6, 8], true);
    if (!$info || $info[0] * $info[1] > 80000000 || !gd_fits($info[0], $info[1], $turn ? 3 : 2, (int)filesize($src))) return null;
    $im = @imagecreatefromstring((string)file_get_contents($src));
    if (!$im) return null;
    // a photo taken sideways: as EXIF says
    if (function_exists('exif_read_data') && ($info[2] ?? 0) === IMAGETYPE_JPEG) {
        $o = (int)(@exif_read_data($src)['Orientation'] ?? 1);
        if ($o === 3) $im = imagerotate($im, 180, 0); elseif ($o === 6) $im = imagerotate($im, -90, 0); elseif ($o === 8) $im = imagerotate($im, 90, 0);
    }
    $w = imagesx($im); $h = imagesy($im); $k = min(1, 480 / max($w, $h));
    $tw = max(1, (int)round($w * $k)); $th = max(1, (int)round($h * $k));
    $t = imagecreatetruecolor($tw, $th);
    imagefill($t, 0, 0, imagecolorallocate($t, 255, 255, 255)); // transparent pictures on white
    imagecopyresampled($t, $im, 0, 0, 0, 0, $tw, $th, $w, $h);
    $ok = @imagejpeg($t, $out, 82);
    unset($im, $t); // freed (imagedestroy has done nothing since PHP 8)
    return $ok ? $out : null;
}

/**
 * A picture inside a file of SavOffice (file.part) at most $w pixels wide, made once with GD and kept next to the file
 * (<bkey>.p<w>-<hash>, gone with it). JPEG for photos, PNG for pictures that may be transparent. Null: GD cannot.
 */
function part_small(array $n, string $part, string $data, int $w): ?array
{
    $out = blob_path((int)$n['user_id'], (string)$n['bkey']) . '.p' . $w . '-' . substr(sha1($part), 0, 12);
    foreach (['jpg' => 'image/jpeg', 'png' => 'image/png'] as $e => $type) if (is_file("$out.$e")) return ["$out.$e", $type];
    if (!function_exists('imagecreatefromstring') || strlen($data) > 40 * 1048576) return null;
    $info = @getimagesizefromstring($data);
    if (!$info || $info[0] * $info[1] > 80000000) return null;
    if ($info[0] <= $w) return null; // small already: as it is
    if (!gd_fits($info[0], $info[1], 2)) return null;
    $im = @imagecreatefromstring($data);
    if (!$im) return null;
    $k = $w / $info[0];
    $t = imagecreatetruecolor($w, max(1, (int)round($info[1] * $k)));
    $alpha = in_array($info[2], [IMAGETYPE_PNG, IMAGETYPE_GIF, IMAGETYPE_WEBP], true);
    if ($alpha) { imagealphablending($t, false); imagesavealpha($t, true); imagefill($t, 0, 0, imagecolorallocatealpha($t, 0, 0, 0, 127)); }
    imagecopyresampled($t, $im, 0, 0, 0, 0, imagesx($t), imagesy($t), $info[0], $info[1]);
    $ok = $alpha ? @imagepng($t, "$out.png", 6) : @imagejpeg($t, "$out.jpg", 84);
    unset($im, $t);
    return $ok ? ($alpha ? ["$out.png", 'image/png'] : ["$out.jpg", 'image/jpeg']) : null;
}

/** What a picture says about itself: size in pixels, when and with what it was taken, where (EXIF GPS). */
function image_details(array $n): array
{
    require_once __DIR__ . '/exif.php';
    $src = blob_path((int)$n['user_id'], (string)$n['bkey']);
    if (!is_file($src)) return [];
    if (str_starts_with((string)$n['mime'], 'video/')) {
        $out = mp4_tags($src);
        require_once __DIR__ . '/photos.php';
        $out += array_intersect_key(photo_mp4($src), ['width' => 1, 'height' => 1, 'duration' => 1]);
    } else $out = is_raw_name((string)$n['name']) ? raw_details($src) : exif_details($src);
    // the place, named without asking any other site (lib/geo/)
    if (isset($out['lat'], $out['lon']) && ($g = geo_place((float)$out['lat'], (float)$out['lon']))) {
        $out['place'] = $g['place'];
        $out['region'] = $g['region'];
        $out['country'] = $g['cc'];
        $out['countryName'] = geo_country_names($g['cc']);
    }
    return $out;
}

