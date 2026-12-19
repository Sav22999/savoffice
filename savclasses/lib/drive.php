<?php
/**
 * SavClasses — the files of the classes are files of SavDrive, as for the other apps of SavOffice that keep files.
 *
 * A file attached to a post or handed in goes into the SavDrive of who uploads it, in My drive › SavClasses › <the class>
 * (a folder for each class, remembered in cls_folders: renamed or moved in SavDrive it is still the one). It counts in
 * their space and they find it, open it, download it there. SavClasses keeps in cls_files which file of SavDrive it is
 * (drive_uid, of its owner_id) and gives its bytes to the members of the class who may see it (lib/classes.php
 * may_read_file), without sharing anything in SavDrive.
 *
 * Taking an attachment away, or deleting a post or a class, leaves the file in SavDrive: it belongs to who uploaded it.
 * A file uploaded and never attached (a window closed without saving) goes to the trash of SavDrive after LOOSE_HOURS.
 * A file put in the trash or deleted in SavDrive can no longer be opened from the class.
 *
 * The database of SavDrive is reached through ../savdrive/lib/space.php (savspace_q: its own connection, tables dr_);
 * the bytes are kept as SavDrive keeps them: <storage of SavDrive>/<user id>/<32 hex digits>. Without SavDrive (its
 * database cannot be reached) the files stay in the folder of the app, <storage>/apps/savclasses (lib/classes.php).
 */

declare(strict_types=1);

require_once dirname(__DIR__, 2) . '/savdrive/lib/space.php';

const DRIVE_ROOT = 'SavClasses';   // the folder of the app in My drive (savdrive/lib/bootstrap.php APP_FOLDERS)
const DRIVE_MAX_NODES = 50000;     // as SavDrive (MAX_NODES): files and folders of one account

/** Whether SavDrive can keep the files: its database answers and has its tables. */
function drive_ready(): bool
{
    static $ok = null;
    return $ok ??= savspace_q('SELECT 1 FROM `{p}nodes` LIMIT 1') !== null;
}

function drive_new_uid(): string
{
    return substr(strtr(base64_encode(random_bytes(12)), '+/', 'xy'), 0, 16);
}

/** A name SavDrive accepts (as its clean_name): no slashes or control characters, not empty. */
function drive_clean(string $v): string
{
    $n = preg_replace('/[\x00-\x1F\x7F\/\\\\]+/u', ' ', $v) ?? '';
    $n = trim(trim(preg_replace('/\s+/u', ' ', $n) ?? ''), '.');
    return mb_substr($n !== '' ? $n : 'file', 0, 200);
}

/** A name free in a folder of SavDrive, as SavDrive gives it ("name (2).pdf"). */
function drive_free(int $owner, ?int $parent, string $name): string
{
    $st = savspace_q('SELECT name FROM `{p}nodes` WHERE user_id = ? AND parent_id ' . ($parent === null ? 'IS NULL' : '= ' . $parent) . ' AND trashed_at IS NULL', [$owner]);
    $taken = array_flip(array_map('mb_strtolower', $st ? $st->fetchAll(PDO::FETCH_COLUMN) : []));
    if (!isset($taken[mb_strtolower($name)])) return $name;
    $dot = mb_strrpos($name, '.');
    [$base, $ext] = $dot > 0 ? [mb_substr($name, 0, $dot), mb_substr($name, $dot)] : [$name, ''];
    for ($i = 2; $i < 10000; $i++) {
        $try = mb_substr($base, 0, 190) . " ($i)" . $ext;
        if (!isset($taken[mb_strtolower($try)])) return $try;
    }
    return $base . ' ' . drive_new_uid() . $ext;
}

/** A new folder of SavDrive: its id. */
function drive_make_folder(int $owner, ?int $parent, string $name): int
{
    $now = gmdate('Y-m-d H:i:s');
    if (!savspace_q("INSERT INTO `{p}nodes` (uid, user_id, parent_id, kind, name, created_at, updated_at) VALUES (?,?,?,'folder',?,?,?)",
        [drive_new_uid(), $owner, $parent, drive_free($owner, $parent, drive_clean($name)), $now, $now])) throw new RuntimeException('SavDrive: folder not made');
    return (int)savspace_db()[0]->lastInsertId();
}

/** A folder of $owner by its uid, when it is still there (out of the trash): its id, or 0. */
function drive_folder_id(int $owner, string $uid): int
{
    $st = savspace_q("SELECT id FROM `{p}nodes` WHERE uid = ? AND user_id = ? AND kind = 'folder' AND trashed_at IS NULL", [$uid, $owner]);
    return $st ? (int)$st->fetchColumn() : 0;
}

/**
 * The folder of a class in the SavDrive of $owner (My drive › SavClasses › <class>): the one remembered, if it is still
 * there; otherwise a new one (and "SavClasses" in My drive, found by its name or made).
 */
function drive_class_folder(int $owner, array $c): int
{
    $uid = q('SELECT folder_uid FROM ' . t('cls_folders') . ' WHERE class_id = ? AND user_id = ?', [$c['id'], $owner])->fetchColumn();
    if ($uid && ($id = drive_folder_id($owner, (string)$uid))) return $id;
    $st = savspace_q("SELECT id FROM `{p}nodes` WHERE user_id = ? AND parent_id IS NULL AND kind = 'folder' AND trashed_at IS NULL AND LOWER(name) = LOWER(?) ORDER BY id LIMIT 1", [$owner, DRIVE_ROOT]);
    $root = ($st ? (int)$st->fetchColumn() : 0) ?: drive_make_folder($owner, null, DRIVE_ROOT);
    $name = trim($c['name'] . ($c['section'] !== '' ? ' – ' . $c['section'] : ''));
    $st = savspace_q("SELECT id, uid FROM `{p}nodes` WHERE user_id = ? AND parent_id = ? AND kind = 'folder' AND trashed_at IS NULL AND LOWER(name) = LOWER(?) ORDER BY id LIMIT 1", [$owner, $root, drive_clean($name)]);
    $row = $st ? $st->fetch() : false;
    $id = $row ? (int)$row['id'] : drive_make_folder($owner, $root, $name);
    $fuid = $row ? (string)$row['uid'] : (string)savspace_q('SELECT uid FROM `{p}nodes` WHERE id = ?', [$id])->fetchColumn();
    q('INSERT INTO ' . t('cls_folders') . ' (class_id, user_id, folder_uid) VALUES (?,?,?) ON DUPLICATE KEY UPDATE folder_uid = VALUES(folder_uid)', [$c['id'], $owner, $fuid]);
    return $id;
}

/** Before an upload: refused when the space of SavOffice of $u is full (quota) or their drive holds too many files. */
function drive_check(array $u, int $size): void
{
    $st = savspace_q('SELECT COUNT(*) FROM `{p}nodes` WHERE user_id = ?', [(int)$u['id']]);
    if ($st && (int)$st->fetchColumn() >= DRIVE_MAX_NODES) fail('cls_drive_full', 422);
    if (!savspace_allows((string)$u['email'], 'savdrive', $size)) fail('quota', 413);
}

/**
 * The file at $tmp (already written, $size bytes, checked with drive_check) becomes a file of the SavDrive of $u in the
 * folder of the class $c: its uid there.
 */
function drive_store(array $u, array $c, string $tmp, string $name, string $mime, int $size): string
{
    $owner = (int)$u['id'];
    $folder = drive_class_folder($owner, $c);
    $base = suite_storage_drive();
    if (!is_dir($base)) {
        if (!@mkdir($base, 0750, true) && !is_dir($base)) throw new RuntimeException('SavDrive: storage folder cannot be made');
        @file_put_contents($base . '/.htaccess', "<IfModule mod_authz_core.c>\n  Require all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\n  Order allow,deny\n  Deny from all\n</IfModule>\n");
    }
    $dir = $base . '/' . $owner;
    if (!is_dir($dir) && !@mkdir($dir, 0750, true) && !is_dir($dir)) throw new RuntimeException('SavDrive: folder of the account cannot be made');
    $key = bin2hex(random_bytes(16));
    if (!@rename($tmp, $dir . '/' . $key)) {
        if (!@copy($tmp, $dir . '/' . $key)) throw new RuntimeException('SavDrive: the file cannot be stored');
        @unlink($tmp);
    }
    $uid = drive_new_uid();
    $now = gmdate('Y-m-d H:i:s');
    if (!savspace_q("INSERT INTO `{p}nodes` (uid, user_id, parent_id, kind, name, mime, size, bkey, created_at, updated_at, modified_at) VALUES (?,?,?,'file',?,?,?,?,?,?,?)",
        [$uid, $owner, $folder, drive_free($owner, $folder, drive_clean($name)), $mime, $size, $key, $now, $now, $now])) {
        @unlink($dir . '/' . $key);
        throw new RuntimeException('SavDrive: the file cannot be listed');
    }
    return $uid;
}

/** Where the bytes of a file of SavDrive are, while it is there (not in the trash, still of $owner): the path, or null. */
function drive_path(string $uid, int $owner): ?string
{
    $st = savspace_q("SELECT bkey FROM `{p}nodes` WHERE uid = ? AND user_id = ? AND kind = 'file' AND trashed_at IS NULL", [$uid, $owner]);
    $key = $st ? (string)$st->fetchColumn() : '';
    if (!preg_match('/^[a-f0-9]{32}$/', $key)) return null;
    $path = suite_storage_drive() . '/' . $owner . '/' . $key;
    return is_file($path) ? $path : null;
}

/** Files of SavDrive put in its trash (the files uploaded and never attached), as SavDrive does: emptied by it later. */
function drive_trash(array $rows): void
{
    foreach ($rows as $f) {
        if (empty($f['drive_uid'])) continue;
        savspace_q("UPDATE `{p}nodes` SET trashed_at = UTC_TIMESTAMP(), trash_root = 1 WHERE uid = ? AND user_id = ? AND kind = 'file' AND trashed_at IS NULL", [$f['drive_uid'], (int)$f['owner_id']]);
    }
}

/**
 * A copy of the bytes at $src as a new file of the SavDrive of $u in the folder of the class $c (a copy for a student):
 * its uid, or null when it does not fit their space or their drive (never an error: the page says a copy is missing).
 */
function drive_copy(array $u, array $c, string $src, string $name, string $mime, int $size): ?string
{
    $st = savspace_q('SELECT COUNT(*) FROM `{p}nodes` WHERE user_id = ?', [(int)$u['id']]);
    if (($st && (int)$st->fetchColumn() >= DRIVE_MAX_NODES) || !savspace_allows((string)$u['email'], 'savdrive', $size)) return null;
    $tmp = tempnam(sys_get_temp_dir(), 'cls');
    if ($tmp === false || !@copy($src, $tmp)) { if ($tmp) @unlink($tmp); return null; }
    try {
        return drive_store($u, $c, $tmp, $name, $mime, (int)filesize($tmp));
    } catch (Throwable $e) {
        @unlink($tmp);
        error_log('SavClasses copy: ' . $e->getMessage());
        return null;
    }
}

/**
 * $email may reach the file $uid of $owner in SavDrive with at least $role ('read' or 'write'), so that its app opens it
 * (SavDocuments, SavSpreadsheets…: ?savdrive=<uid>): a share of SavDrive, as its owner would give it. A level already
 * higher stays, an exclusion (none) stays. False when the file has too many shares (200, as SavDrive) or is not there.
 */
function drive_share(string $uid, int $owner, string $email, string $role, int $by): bool
{
    $st = savspace_q("SELECT id FROM `{p}nodes` WHERE uid = ? AND user_id = ? AND trashed_at IS NULL", [$uid, $owner]);
    $node = $st ? (int)$st->fetchColumn() : 0;
    if (!$node) return false;
    $email = mb_strtolower($email);
    $st = savspace_q('SELECT role FROM `{p}shares` WHERE node_id = ? AND email = ?', [$node, $email]);
    $had = $st ? $st->fetchColumn() : false;
    if ($had === 'none') return false;
    $levels = ['view' => 1, 'read' => 2, 'comment' => 3, 'add' => 4, 'write' => 5, 'move' => 6, 'delete' => 7];
    if ($had !== false && ($levels[$had] ?? 0) >= ($levels[$role] ?? 0)) return true;
    if ($had === false) {
        $st = savspace_q('SELECT COUNT(*) FROM `{p}shares` WHERE node_id = ?', [$node]);
        if ($st && (int)$st->fetchColumn() >= 200) return false;
    }
    return savspace_q('INSERT INTO `{p}shares` (node_id, email, role, created_by, created_at) VALUES (?,?,?,?,UTC_TIMESTAMP()) ON DUPLICATE KEY UPDATE role = VALUES(role)',
        [$node, $email, $role, $by]) !== null;
}

/**
 * The level of $email on the file $uid of $owner in SavDrive set to exactly $role ('read' | 'write'), or taken away
 * (null): the copy of a student (lib/classes.php copy_levels). An exclusion (none) the owner set stays.
 */
function drive_level(string $uid, int $owner, string $email, ?string $role, int $by): bool
{
    $st = savspace_q("SELECT id FROM `{p}nodes` WHERE uid = ? AND user_id = ?", [$uid, $owner]);
    $node = $st ? (int)$st->fetchColumn() : 0;
    if (!$node) return false;
    $email = mb_strtolower($email);
    if ($role === null) return savspace_q("DELETE FROM `{p}shares` WHERE node_id = ? AND email = ? AND role <> 'none'", [$node, $email]) !== null;
    return savspace_q("INSERT INTO `{p}shares` (node_id, email, role, created_by, created_at) VALUES (?,?,?,?,UTC_TIMESTAMP())
        ON DUPLICATE KEY UPDATE role = IF(role = 'none', role, VALUES(role))", [$node, $email, $role, $by]) !== null;
}

/** Whether an account can open files in SavDrive (its account there activated: SavDrive refuses the others). */
function drive_active(array $u): bool
{
    if (is_master($u)) return true;
    $st = savspace_q('SELECT activated FROM `{p}users` WHERE id = ?', [(int)$u['id']]);
    $on = $st ? $st->fetchColumn() : false;
    if ($on !== null) return (string)$on === '1';
    // never seen in SavDrive yet: it gets the default of the new accounts at its first visit
    $st = savspace_q("SELECT v FROM `{p}meta` WHERE k = 'default_active'");
    $d = $st ? $st->fetchColumn() : false;
    return $d === false || (string)$d === '1';
}
