<?php
/**
 * SavDrive — the versions of a file. When the content of a file is replaced (an upload with "Replace", an app of SavOffice
 * saving it back, Finder or Explorer through WebDAV, an earlier version restored), the content it had stays, as a version:
 * v1, v2, v3…, the file itself being the latest (nodes.ver). Each lasts VERSION_DAYS days from when it was replaced, unless
 * it is kept for ever, and a file keeps at most VERSION_MAX of them (the oldest go first, never the kept ones). They count
 * in the space of the owner of the file, go to the trash and back with it, and go away with it.
 *
 * Saves close together from the same person (an app saving every few seconds, a program saving through WebDAV) make one
 * version: within VERSION_FOLD seconds of the start of the content of the file its content is only replaced, as it always
 * was. A replacement chosen by a person (Replace, in SavDrive or SavPhotos; a version restored) always makes a new version.
 *
 * The contents on disk are never written again once stored (a new content is a new key): a restored version shares its
 * bytes with the file (a hard link, or a copy where links cannot be made).
 */
if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) { http_response_code(404); return; }

const VERSION_DAYS = 30;
const VERSION_MAX = 50;
const VERSION_FOLD = 600;

/** Who made the content a file has now (an account id), and since when (unix time). */
function version_now_of(array $n): array
{
    $by = (int)($n['ver_by'] ?? 0) ?: (int)($n['created_by'] ?? 0) ?: (int)$n['user_id'];
    return [$by, strtotime((string)($n['ver_at'] ?: $n['created_at']) . ' UTC') ?: 0];
}

/**
 * Whether replacing the content of $n now, by $by, only replaces its current version (true) or keeps it as a version.
 * $keep false: the person chose not to keep what it had (it is deleted).
 */
function version_folds(array $n, int $by, bool $chosen, bool $keep = true): bool
{
    if (empty($n['bkey'])) return true; // nothing to keep
    if (!$keep) return true;
    if ($chosen) return false;
    [$was, $since] = version_now_of($n);
    return $was === $by && time() - $since < VERSION_FOLD;
}

/**
 * Gives the file $n (a row of nodes, read FOR UPDATE inside the transaction of the caller) the content $key ($size bytes),
 * made by $by; $chosen: a replacement a person chose (always a new version). $set: other columns of the file to change
 * (mime, modified_at, ver_from…); $keep false: what it had is not kept (no version, deleted). Returns the keys of the
 * contents that are no longer needed, to delete after the commit (version_forget).
 */
function version_replace(array $n, string $key, int $size, int $by, bool $chosen, array $set = [], bool $keep = true): array
{
    $now = now_utc();
    $gone = [];
    $old = (string)($n['bkey'] ?? '');
    $ver = max(1, (int)($n['ver'] ?? 1));
    if (version_folds($n, $by, $chosen, $keep)) {
        if ($old !== '') $gone[] = $old;
        $cols = ['bkey' => $key, 'size' => $size, 'updated_at' => $now];
        if (!$keep) $cols += ['ver_at' => $now, 'ver_by' => $by, 'ver_from' => null]; // a new content, by this person (close saves after it fold into it)
    } else {
        [$was, $since] = version_now_of($n);
        db()->prepare('INSERT INTO ' . t('versions') . ' (node_id, user_id, n, bkey, size, mime, name, made_by, made_at, modified_at, restored_from, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)')
            ->execute([(int)$n['id'], (int)$n['user_id'], $ver, $old, (int)$n['size'], (string)$n['mime'], (string)$n['name'], $was ?: null, gmdate('Y-m-d H:i:s', $since ?: time()),
                $n['modified_at'] ?? null, isset($n['ver_from']) ? (int)$n['ver_from'] ?: null : null, $now]);
        $cols = ['bkey' => $key, 'size' => $size, 'updated_at' => $now, 'ver' => $ver + 1, 'ver_at' => $now, 'ver_by' => $by, 'ver_from' => null];
        $gone = array_merge($gone, version_trim((int)$n['id']));
    }
    $cols = array_merge($cols, $set);
    $sql = implode(', ', array_map(fn($c) => "`$c` = ?", array_keys($cols)));
    db()->prepare('UPDATE ' . t('nodes') . " SET $sql WHERE id = ?")->execute([...array_values($cols), (int)$n['id']]);
    return $gone;
}

/** The versions of a file beyond VERSION_MAX (the oldest, never the kept ones): their rows go, their keys are returned. */
function version_trim(int $nodeId): array
{
    $st = db()->prepare('SELECT id, bkey FROM ' . t('versions') . ' WHERE node_id = ? AND keep_it = 0 ORDER BY n DESC LIMIT 1000000 OFFSET ' . VERSION_MAX);
    $st->execute([$nodeId]);
    $rows = $st->fetchAll();
    if (!$rows) return [];
    db()->prepare('DELETE FROM ' . t('versions') . ' WHERE id IN (' . implode(',', array_map(fn($r) => (int)$r['id'], $rows)) . ')')->execute();
    return array_column($rows, 'bkey');
}

/** Deletes from the disk the contents no longer used by a file nor by a version (and their small pictures). */
function version_forget(int $owner, array $keys): void
{
    foreach (array_unique(array_filter($keys)) as $k) {
        if (!preg_match('/^[a-f0-9]{32}$/', (string)$k)) continue;
        // a content shared by the file and a restored version (a hard link has its own name: only that name goes)
        $p = blob_path($owner, (string)$k);
        @unlink($p);
        @unlink($p . '.t.jpg');
        @unlink($p . '.a.json');
        foreach (glob($p . '.p*') ?: [] as $x) @unlink($x);
    }
}

/** Bytes kept by the versions of the files of an account. */
function version_bytes(int $uid): int
{
    try {
        $st = db()->prepare('SELECT COALESCE(SUM(size),0) FROM ' . t('versions') . ' WHERE user_id = ?');
        $st->execute([$uid]);
        return (int)$st->fetchColumn();
    } catch (PDOException $e) {
        return 0; // before the tables of version 22
    }
}

/** The versions older than VERSION_DAYS (not kept for ever) go, a few at a time. */
function version_purge(int $limit = 200): void
{
    try {
        $st = db()->prepare('SELECT id, user_id, bkey FROM ' . t('versions') . ' WHERE keep_it = 0 AND created_at < ? ORDER BY created_at LIMIT ' . (int)$limit);
        $st->execute([gmdate('Y-m-d H:i:s', time() - VERSION_DAYS * 86400)]);
    } catch (PDOException $e) {
        return;
    }
    $rows = $st->fetchAll();
    if (!$rows) return;
    db()->prepare('DELETE FROM ' . t('versions') . ' WHERE id IN (' . implode(',', array_map(fn($r) => (int)$r['id'], $rows)) . ')')->execute();
    foreach ($rows as $r) version_forget((int)$r['user_id'], [(string)$r['bkey']]);
}

/** The keys of the versions of these files (node ids, already safe), before the files are deleted for ever. */
function version_keys_of(string $ids): array
{
    if ($ids === '') return [];
    try {
        $st = db()->query('SELECT bkey FROM ' . t('versions') . " WHERE node_id IN ($ids)");
        return $st->fetchAll(PDO::FETCH_COLUMN);
    } catch (PDOException $e) {
        return [];
    }
}

/** A version of a file, as the app shows it. */
function out_version(array $v, array $names): array
{
    return [
        'id' => (int)$v['id'], 'n' => (int)$v['n'], 'size' => (int)$v['size'], 'mime' => (string)$v['mime'], 'name' => (string)$v['name'],
        'at' => iso($v['made_at']), 'replaced' => iso($v['created_at']), 'by' => $names[(int)($v['made_by'] ?? 0)] ?? '',
        'keep' => (bool)$v['keep_it'], 'from' => $v['restored_from'] !== null ? (int)$v['restored_from'] : null,
        'until' => (int)$v['keep_it'] ? null : gmdate('Y-m-d\TH:i:s\Z', (strtotime($v['created_at'] . ' UTC') ?: time()) + VERSION_DAYS * 86400),
        'thumb' => is_file(blob_path((int)$v['user_id'], (string)$v['bkey']) . '.t.jpg'),
    ];
}

/** A version of the file $n (by its id), or a 404. */
function version_of(array $n, $vid): array
{
    $st = db()->prepare('SELECT * FROM ' . t('versions') . ' WHERE id = ? AND node_id = ?');
    $st->execute([(int)$vid, (int)$n['id']]);
    $v = $st->fetch();
    if (!$v) fail('not_found', 404);
    return $v;
}

/** The same bytes under a new key of the same account: a hard link (no space on disk), or a copy. */
function version_share(int $owner, string $from): string
{
    $key = new_key();
    $src = blob_path($owner, $from);
    $dst = blob_path($owner, $key);
    if (!@link($src, $dst) && !@copy($src, $dst)) throw new RuntimeException('cannot copy the version');
    if (is_file($src . '.t.jpg')) @copy($src . '.t.jpg', $dst . '.t.jpg'); // its small picture (a video cover cannot be made again here)
    return $key;
}
