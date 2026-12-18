<?php
/**
 * SavDrive — the Vault: a place of the drive where everything is encrypted in the browser (end to end).
 *
 * The server never sees a key, a name or a byte in clear: it keeps what the browser sends (assets/vault.js) and gives it
 * back. Nothing here can be previewed, searched, shared or opened in another app, and nothing appears in My drive,
 * Recent, the search or SavPhotos; the files count in the space like every other file, and the Vault has a limit of its
 * own inside that space (vault_quota(): a share of the space chosen by the admins, or a limit given to the person).
 *
 *   vault_keys   one row per account: how the browser derives the key from the PIN (digits: 6 or 8, kdf, iterations,
 *                salt), the master key wrapped with that key (wrap_pass) and with the recovery password shown once at the
 *                start (wrap_recovery); proof: the SHA-256 of a value only the master key gives (HKDF), asked for every
 *                change, so a stolen session alone cannot empty or lock the Vault; reset_at: when a reset asked by somebody
 *                who remembers neither the PIN nor the recovery password deletes everything (reset_notice: emails sent)
 *   vault_open   "Remember for 30 minutes" (VAULT_OPEN_MINUTES), in every app that uses the Vault: one row per session, with
 *                the master key encrypted in the browser (AES-256-GCM) with a random key that never leaves that browser and
 *                that its scripts cannot read. Neither half opens anything alone, and the PIN is never kept. The time is
 *                the one of this server: after it, at Lock, at a new PIN or recovery password, or once the session is
 *                over, the block is not given any more, whatever the browser still has
 *   vault_passkeys  the passkeys that open the Vault in the place of the PIN, which always works too (assets/vaultkeys.js): the id of
 *                the credential, a name, and the master key wrapped with a secret that only that passkey gives, in the
 *                browser, after the fingerprint, the face or the PIN of the device (WebAuthn, extension PRF). That secret is
 *                never sent: what is here opens nothing. No answer of a passkey is checked by this server: it opens the key,
 *                it does not sign in
 *   vault_versions  what a file had before it was replaced (an upload with the same name) or restored, as the versions of the
 *                drive (lib/versions.php: 30 days, at most 50, kept for ever): its meta and its bytes as they were, still
 *                encrypted with the key of that content; vault_nodes.ver is the number of the file itself
 *   vault_nodes  files and folders as a tree; meta: the name (and, for a file, its type, size and own key) encrypted
 *                with the master key; size: the bytes kept on disk (encrypted, a little more than the file); a file is
 *                kept as <storage>/<user id>/<bkey> like the others; bkey NULL: an upload still under way
 *
 * Routes (api/?r=vault.*): vault.state, vault.list, vault.get (GET: the encrypted bytes), vault.setup, vault.rekey,
 * vault.folder, vault.rename, vault.move, vault.delete, vault.upload (then upload.chunk, as every upload), vault.reset,
 * vault.forget, vault.keep, vault.remember, vault.recall, vault.unremember,
 * vault.passkey.add, vault.passkey.remove, vault.supersede, vault.versions, vault.version.get, vault.version.restore,
 * vault.version.keep, vault.version.delete. Every POST needs X-CSRF-Token and, once the Vault exists, X-Vault-Proof, except:
 *   - vault.forget (PIN and recovery password both lost): with the password of the account it starts a reset that deletes
 *     the Vault after VAULT_RESET_DAYS, unless it is stopped meanwhile (an email at the start and VAULT_REMIND_DAYS before);
 *     a stolen session can never delete the Vault at once
 *   - vault.keep: stops that reset (the browser calls it by itself when the Vault is opened)
 *   - vault.recall, vault.unremember: the block of this session, given back (a POST, so no cache ever keeps it) or deleted.
 *
 * A PIN of a few digits is easy to try out by whoever holds the database (offline, without limits): the Vault keeps what it
 * holds away from people who reach the files on disk, a backup or a session, and from the admins in the normal course of
 * things, but against the operator of the server only a long PIN (8 digits) and PBKDF2 slow the guessing down.
 */

declare(strict_types=1);

const VAULT_MAX_NODES = 20000;
const VAULT_META_MAX = 8000;       // characters of an encrypted name (base64)
const VAULT_WRAP_MAX = 400;        // characters of a wrapped key (base64)
const VAULT_RESET_DAYS = 30;       // a reset without PIN nor recovery password deletes the Vault after this
const VAULT_OPEN_MINUTES = 30;     // how long the Vault can be remembered (vault_open)
const VAULT_PASSKEYS_MAX = 20;     // passkeys that open the Vault of one account
const VAULT_REMIND_DAYS = 3;       // ... and reminds by email this many days before

/** The whole Vault of an account, for ever: files, folders, uploads under way, keys. */
function vault_wipe(int $uid): void
{
    $st = db()->prepare('SELECT id FROM ' . t('vault_nodes') . ' WHERE user_id = ? AND parent_id IS NULL');
    $st->execute([$uid]);
    vault_delete_forever($uid, $st->fetchAll(PDO::FETCH_COLUMN));
    $st = db()->prepare('SELECT id FROM ' . t('uploads') . ' WHERE user_id = ? AND vault_id IS NOT NULL');
    $st->execute([$uid]);
    foreach ($st->fetchAll(PDO::FETCH_COLUMN) as $id) @unlink(storage_dir($uid) . "/$id.part");
    db()->prepare('DELETE FROM ' . t('uploads') . ' WHERE user_id = ? AND vault_id IS NOT NULL')->execute([$uid]);
    db()->prepare('DELETE FROM ' . t('vault_keys') . ' WHERE user_id = ?')->execute([$uid]);
    vault_open_forget($uid);
}

/** The session of this request, as vault_open names it (the SHA-256 of its token, as in auth_tokens). */
function vault_session(): string
{
    return hash('sha256', (string)($_COOKIE[AUTH_COOKIE] ?? ''));
}

/** The Vaults remembered whose time is over. */
function vault_open_purge(): void
{
    db()->prepare('DELETE FROM ' . t('vault_open') . ' WHERE expires_at <= ?')->execute([now_utc()]);
}

/** No session of the account remembers the Vault any more (a new PIN, the Vault deleted). */
function vault_open_forget(int $uid): void
{
    db()->prepare('DELETE FROM ' . t('vault_open') . ' WHERE user_id = ?')->execute([$uid]);
}

/** An email about the reset of a Vault ('start', 'remind', 'done'), when email is set up. */
function vault_mail(int $uid, string $what, ?string $due = null): void
{
    if (!mail_settings()) return;
    $st = db()->prepare('SELECT name, email, ui_lang FROM ' . t('users') . ' WHERE id = ?');
    $st->execute([$uid]);
    $x = $st->fetch();
    if (!$x) return;
    $L = in_array($x['ui_lang'], LANGS, true) ? $x['ui_lang'] : 'en';
    $T = mail_t($L);
    $date = $due ? (new DateTime($due . ' UTC'))->format($L === 'it' ? 'd/m/Y H:i' : 'Y-m-d H:i') . ' UTC' : '';
    send_notice((string)$x['email'], (string)$x['name'], $L, $T["vreset_{$what}_subject"], $T["vreset_{$what}_title"],
        [fill($T['hello'], ['name' => $x['name']]), fill($T["vreset_{$what}_body"], ['date' => $date, 'days' => VAULT_RESET_DAYS])], app_url() . '#/vault', $T['vreset_button']);
}

/** Resets whose time has come are carried out, reminders are sent ($uid: only that account; otherwise a few). */
function vault_resets_due(?int $uid = null, int $limit = 20): void
{
    try {
        $only = $uid ? ' AND user_id = ' . (int)$uid : '';
        $st = db()->prepare('SELECT user_id FROM ' . t('vault_keys') . " WHERE reset_at IS NOT NULL AND reset_at <= ?$only LIMIT " . (int)$limit);
        $st->execute([now_utc()]);
        foreach ($st->fetchAll(PDO::FETCH_COLUMN) as $id) { vault_wipe((int)$id); vault_mail((int)$id, 'done'); }
        $st = db()->prepare('SELECT user_id, reset_at FROM ' . t('vault_keys') . " WHERE reset_at IS NOT NULL AND reset_notice < 2 AND reset_at <= ?$only LIMIT " . (int)$limit);
        $st->execute([gmdate('Y-m-d H:i:s', time() + VAULT_REMIND_DAYS * 86400)]);
        foreach ($st->fetchAll() as $r) {
            db()->prepare('UPDATE ' . t('vault_keys') . ' SET reset_notice = 2 WHERE user_id = ?')->execute([$r['user_id']]);
            vault_mail((int)$r['user_id'], 'remind', (string)$r['reset_at']);
        }
    } catch (PDOException $e) { /* before the tables of version 6 */
    }
}

/** Bytes the Vault of an account keeps on disk (they count in the space); $withUploads: and its uploads under way. */
function vault_bytes(int $uid, bool $withUploads = false): int
{
    try {
        $st = db()->prepare('SELECT COALESCE(SUM(size),0) FROM ' . t('vault_nodes') . " WHERE user_id = ? AND kind = 'file' AND bkey IS NOT NULL");
        $st->execute([$uid]);
        $n = (int)$st->fetchColumn() + vault_version_bytes($uid);
        if ($withUploads) {
            $st = db()->prepare('SELECT COALESCE(SUM(size),0) FROM ' . t('uploads') . ' WHERE user_id = ? AND vault_id IS NOT NULL AND expires_at > ?');
            $st->execute([$uid, now_utc()]);
            $n += (int)$st->fetchColumn();
        }
        return $n;
    } catch (PDOException $e) {
        return 0; // before the tables of version 6
    }
}

function vault_keys(int $uid): ?array
{
    $st = db()->prepare('SELECT * FROM ' . t('vault_keys') . ' WHERE user_id = ?');
    $st->execute([$uid]);
    return $st->fetch() ?: null;
}

/** The passkeys that open the Vault of an account: what the browser needs to use them. */
function vault_passkeys(int $uid): array
{
    $st = db()->prepare('SELECT id, cred, name, wrap, created_at FROM ' . t('vault_passkeys') . ' WHERE user_id = ? ORDER BY id');
    $st->execute([$uid]);
    return array_map(fn($x) => ['id' => (int)$x['id'], 'cred' => $x['cred'], 'name' => $x['name'], 'wrap' => $x['wrap'], 'created' => iso($x['created_at'])], $st->fetchAll());
}

/** A value made in the browser: base64, at most $max characters. */
function vault_b64(array $b, string $key, int $max, bool $optional = false): ?string
{
    $v = $b[$key] ?? null;
    if ($optional && ($v === null || $v === '')) return null;
    if (!is_string($v) || $v === '' || strlen($v) > $max || !preg_match('#^[A-Za-z0-9+/]+={0,2}$#', $v)) fail('bad_request', 422);
    return $v;
}

/** The password of the account (true for an account that signs in only with SavAccount, which has none). */
function vault_password_ok(array $u): bool
{
    $row = db()->prepare('SELECT password_hash FROM ' . t('users') . ' WHERE id = ?');
    $row->execute([$u['id']]);
    $hash = (string)$row->fetchColumn();
    return $hash === '' || password_verify((string)(body()['password'] ?? ''), $hash);
}

/** The writes of an existing Vault need the proof (the browser has the master key, i.e. it was unlocked). */
function vault_proof(array $u): array
{
    $k = vault_keys((int)$u['id']);
    if (!$k) fail('vault_none', 409);
    $p = (string)($_SERVER['HTTP_X_VAULT_PROOF'] ?? '');
    if (!preg_match('/^[a-f0-9]{64}$/', $p) || !hash_equals((string)$k['proof'], hash('sha256', $p))) fail('vault_locked', 403);
    return $k;
}

function vault_node(array $u, $uid, ?string $kind = null): array
{
    if (!is_string($uid) || !preg_match('/^[A-Za-z0-9]{16}$/', $uid)) fail('not_found', 404);
    $st = db()->prepare('SELECT * FROM ' . t('vault_nodes') . ' WHERE uid = ? AND user_id = ?');
    $st->execute([$uid, $u['id']]);
    $n = $st->fetch();
    if (!$n || ($kind && $n['kind'] !== $kind) || ($n['kind'] === 'file' && !$n['bkey'])) fail('not_found', 404);
    return $n;
}

/** A folder of the Vault, or null for its top. */
function vault_folder(array $u, $uid): ?array
{
    return $uid === null || $uid === '' ? null : vault_node($u, $uid, 'folder');
}

function vault_out(array $n, array $ids = []): array
{
    return ['id' => $n['uid'], 'kind' => $n['kind'], 'parent' => $n['parent_id'] ? ($ids[(int)$n['parent_id']] ?? null) : null, 'meta' => $n['meta'],
        'size' => (int)$n['size'], 'created' => iso($n['created_at']), 'updated' => iso($n['updated_at'])];
}

function vault_space(array $u): array
{
    $row = db()->prepare('SELECT * FROM ' . t('users') . ' WHERE id = ?');
    $row->execute([$u['id']]);
    $row = $row->fetch() ?: $u;
    $vq = vault_quota($row);
    return ['used' => user_used((int)$u['id']), 'quota' => user_quota($row), 'unlimited' => is_unlimited(user_quota($row)), 'parts' => (object)space_parts((int)$u['id']), 'sub' => (object)space_sub((int)$u['id']), 'vault' => vault_bytes((int)$u['id']), 'vaultVersions' => vault_version_bytes((int)$u['id']),
        'vaultQuota' => $vq, 'vaultUnlimited' => is_unlimited($vq)]; // vaultQuota: the most the Vault can keep (the admins choose it, never more than the space)
}

/** The ids of a folder and of everything inside it. */
function vault_subtree(int $uid, int $id): array
{
    $all = [$id];
    $level = [$id];
    for ($d = 0; $level && $d <= MAX_DEPTH + 1; $d++) {
        $st = db()->prepare('SELECT id FROM ' . t('vault_nodes') . ' WHERE user_id = ? AND parent_id IN (' . implode(',', $level) . ')');
        $st->execute([$uid]);
        $level = array_map('intval', $st->fetchAll(PDO::FETCH_COLUMN));
        $all = array_merge($all, $level);
    }
    return array_values(array_unique($all));
}

function vault_depth(int $uid, ?int $id): int
{
    $d = 0;
    while ($id && $d <= MAX_DEPTH + 1) {
        $st = db()->prepare('SELECT parent_id FROM ' . t('vault_nodes') . ' WHERE id = ? AND user_id = ?');
        $st->execute([$id, $uid]);
        $p = $st->fetchColumn();
        $id = $p ? (int)$p : null;
        $d++;
    }
    return $d;
}

/** Deletes rows (and what is inside the folders, by the foreign key) and their files on disk. */
function vault_delete_forever(int $uid, array $ids): void
{
    $ids = array_values(array_unique(array_map('intval', $ids)));
    if (!$ids) return;
    $all = [];
    foreach ($ids as $id) $all = array_merge($all, vault_subtree($uid, $id));
    $in = implode(',', array_unique($all));
    $st = db()->prepare('SELECT bkey FROM ' . t('vault_nodes') . " WHERE user_id = ? AND id IN ($in) AND bkey IS NOT NULL");
    $st->execute([$uid]);
    $keys = $st->fetchAll(PDO::FETCH_COLUMN);
    try { // and their versions (the rows go with the files, by the foreign key)
        $st = db()->prepare('SELECT bkey FROM ' . t('vault_versions') . " WHERE user_id = ? AND node_id IN ($in)");
        $st->execute([$uid]);
        $keys = array_merge($keys, $st->fetchAll(PDO::FETCH_COLUMN));
    } catch (PDOException $e) { /* before the table of version 23 */
    }
    db()->prepare('DELETE FROM ' . t('vault_nodes') . ' WHERE user_id = ? AND id IN (' . implode(',', $ids) . ')')->execute([$uid]);
    foreach ($keys as $k) @unlink(blob_path($uid, (string)$k));
}

/** Bytes the versions of the Vault of an account keep on disk (inside vault_bytes()). */
function vault_version_bytes(int $uid): int
{
    try {
        $st = db()->prepare('SELECT COALESCE(SUM(size),0) FROM ' . t('vault_versions') . ' WHERE user_id = ?');
        $st->execute([$uid]);
        return (int)$st->fetchColumn();
    } catch (PDOException $e) {
        return 0; // before the table of version 23
    }
}

/** What a file of the Vault has now (a row of vault_nodes, locked) becomes its version, with the number of the file. */
function vault_version_add(array $n): void
{
    db()->prepare('INSERT INTO ' . t('vault_versions') . ' (node_id, user_id, n, meta, size, bkey, made_at, restored_from, created_at) VALUES (?,?,?,?,?,?,?,?,?)')
        ->execute([$n['id'], $n['user_id'], (int)($n['ver'] ?? 1), $n['meta'], $n['size'], $n['bkey'], $n['updated_at'], $n['ver_from'] ?? null, now_utc()]);
}

/** The versions of a file beyond VERSION_MAX (the ones kept for ever apart) are deleted: the keys of their bytes, to forget after the commit. */
function vault_version_trim(int $nodeId): array
{
    $st = db()->prepare('SELECT id, bkey FROM ' . t('vault_versions') . ' WHERE node_id = ? AND keep_it = 0 ORDER BY n DESC LIMIT 1000000 OFFSET ' . VERSION_MAX);
    $st->execute([$nodeId]);
    $rows = $st->fetchAll();
    if (!$rows) return [];
    db()->exec('DELETE FROM ' . t('vault_versions') . ' WHERE id IN (' . implode(',', array_map(fn($r) => (int)$r['id'], $rows)) . ')');
    return array_column($rows, 'bkey');
}

/** A version of a file of the Vault (its id, as vault.versions gives it), or 404. */
function vault_version_of(array $n, $vid): array
{
    if (!is_scalar($vid) || !preg_match('/^\d{1,10}$/', (string)$vid)) fail('not_found', 404);
    $st = db()->prepare('SELECT * FROM ' . t('vault_versions') . ' WHERE id = ? AND node_id = ?');
    $st->execute([(int)$vid, $n['id']]);
    $v = $st->fetch();
    if (!$v) fail('not_found', 404);
    return $v;
}

/** The versions of the Vault older than VERSION_DAYS, and not kept for ever, are deleted with their bytes (a few at a time). */
function vault_version_purge(int $limit = 200): void
{
    try {
        $st = db()->prepare('SELECT id, user_id, bkey FROM ' . t('vault_versions') . ' WHERE keep_it = 0 AND created_at < ? ORDER BY created_at LIMIT ' . (int)$limit);
        $st->execute([gmdate('Y-m-d H:i:s', time() - VERSION_DAYS * 86400)]);
    } catch (PDOException $e) {
        return;
    }
    $rows = $st->fetchAll();
    if (!$rows) return;
    db()->exec('DELETE FROM ' . t('vault_versions') . ' WHERE id IN (' . implode(',', array_map(fn($r) => (int)$r['id'], $rows)) . ')');
    foreach ($rows as $r) @unlink(blob_path((int)$r['user_id'], (string)$r['bkey']));
}

/** A version as the browser gets it: its meta still encrypted (only the browser reads the name, the type and the key). */
function vault_version_out(array $v): array
{
    return ['id' => (string)$v['id'], 'n' => (int)$v['n'], 'meta' => $v['meta'], 'size' => (int)$v['size'], 'at' => iso($v['made_at']), 'replaced' => iso($v['created_at']),
        'keep' => (bool)$v['keep_it'], 'from' => $v['restored_from'] !== null ? (int)$v['restored_from'] : null,
        'until' => $v['keep_it'] ? null : iso(gmdate('Y-m-d H:i:s', strtotime($v['created_at'] . ' UTC') + VERSION_DAYS * 86400))];
}

/** The last piece of an upload of the Vault has arrived (called by upload.chunk, inside its transaction). */
function vault_upload_done(array $u, array $up, string $part): void
{
    $st = db()->prepare('SELECT * FROM ' . t('vault_nodes') . " WHERE id = ? AND user_id = ? AND kind = 'file' AND bkey IS NULL FOR UPDATE");
    $st->execute([$up['vault_id'], $u['id']]);
    $n = $st->fetch();
    if (!$n) {
        db()->prepare('DELETE FROM ' . t('uploads') . ' WHERE id = ?')->execute([$up['id']]);
        db()->commit();
        @unlink($part);
        fail('upload_gone', 410);
    }
    $key = new_key();
    if (!@rename($part, blob_path((int)$u['id'], $key))) throw new RuntimeException('cannot store the file');
    db()->prepare('UPDATE ' . t('vault_nodes') . ' SET bkey = ?, size = ?, updated_at = ? WHERE id = ?')->execute([$key, $up['size'], now_utc(), $n['id']]);
    db()->prepare('DELETE FROM ' . t('uploads') . ' WHERE id = ?')->execute([$up['id']]);
    db()->commit();
    $n = vault_node($u, (string)$n['uid']);
    $parent = null;
    if ($n['parent_id']) {
        $p = db()->prepare('SELECT uid FROM ' . t('vault_nodes') . ' WHERE id = ?');
        $p->execute([$n['parent_id']]);
        $parent = $p->fetchColumn() ?: null;
    }
    send_json(['ok' => true, 'done' => true, 'item' => ['parent' => $parent] + vault_out($n)] + vault_space($u));
}

function vault_route(string $r): void
{
    $T = t('vault_nodes');
    switch ($r) {

        case 'vault.state':
            // Whether the Vault exists and what the browser needs to unlock it (nothing of this opens it without the PIN)
            $u = reader();
            vault_resets_due((int)$u['id']);
            $k = vault_keys((int)$u['id']);
            $st = db()->prepare("SELECT COUNT(*) FROM $T WHERE user_id = ? AND (kind = 'folder' OR bkey IS NOT NULL)");
            $st->execute([$u['id']]);
            send_json(['ok' => true, 'setup' => (bool)$k, 'count' => (int)$st->fetchColumn(), 'chunk' => CHUNK_BYTES,
                'key' => $k ? ['kdf' => $k['kdf'], 'digits' => (int)$k['digits'], 'iterations' => (int)$k['iterations'], 'salt' => $k['salt'], 'wrapPass' => $k['wrap_pass'], 'wrapRecovery' => $k['wrap_recovery'], 'created' => iso($k['created_at']), 'updated' => iso($k['updated_at']), 'passkeys' => vault_passkeys((int)$u['id'])] : null,
                'reset' => $k && $k['reset_at'] ? ['started' => iso($k['reset_started']), 'due' => iso($k['reset_at'])] : null, 'resetDays' => VAULT_RESET_DAYS] + vault_space($u));

        case 'vault.setup':
            // {kdf, digits, iterations, salt, wrapPass, wrapRecovery, proof}: the first time; the browser made everything
            $u = writer();
            if (vault_keys((int)$u['id'])) fail('vault_exists', 409);
            $b = body();
            $kdf = (string)($b['kdf'] ?? '');
            $it = (int)($b['iterations'] ?? 0);
            $digits = (int)($b['digits'] ?? 0);
            if ($kdf !== 'pbkdf2-sha256' || $it < 100000 || $it > 10000000 || !in_array($digits, [6, 8], true)) fail('bad_request', 422);
            $proof = (string)($b['proof'] ?? '');
            if (!preg_match('/^[a-f0-9]{64}$/', $proof)) fail('bad_request', 422);
            db()->prepare('INSERT INTO ' . t('vault_keys') . ' (user_id, kdf, digits, iterations, salt, wrap_pass, wrap_recovery, proof, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)')
                ->execute([$u['id'], $kdf, $digits, $it, vault_b64($b, 'salt', 64), vault_b64($b, 'wrapPass', VAULT_WRAP_MAX), vault_b64($b, 'wrapRecovery', VAULT_WRAP_MAX), hash('sha256', $proof), now_utc(), now_utc()]);
            send_json(['ok' => true]);

        case 'vault.rekey':
            // A new PIN ({digits, iterations, salt, wrapPass}) and/or recovery password ({wrapRecovery}): the master key
            // and the files stay the same
            $u = writer();
            vault_proof($u);
            $b = body();
            $set = [];
            $args = [];
            if (isset($b['wrapPass'])) {
                $it = (int)($b['iterations'] ?? 0);
                $digits = (int)($b['digits'] ?? 0);
                if ($it < 100000 || $it > 10000000 || !in_array($digits, [6, 8], true)) fail('bad_request', 422);
                array_push($set, 'digits = ?', 'iterations = ?', 'salt = ?', 'wrap_pass = ?');
                array_push($args, $digits, $it, vault_b64($b, 'salt', 64), vault_b64($b, 'wrapPass', VAULT_WRAP_MAX));
            }
            if (array_key_exists('wrapRecovery', $b)) {
                $set[] = 'wrap_recovery = ?';
                $args[] = vault_b64($b, 'wrapRecovery', VAULT_WRAP_MAX);
            }
            if (!$set) fail('bad_request', 422);
            $args[] = now_utc();
            $args[] = $u['id'];
            db()->prepare('UPDATE ' . t('vault_keys') . ' SET ' . implode(', ', $set) . ', updated_at = ? WHERE user_id = ?')->execute($args);
            vault_open_forget((int)$u['id']);
            send_json(['ok' => true]);

        case 'vault.passkey.add':
            // {cred, name, wrap}: a passkey opens the Vault too, from now on (the browser wrapped the master key with it)
            $u = writer();
            vault_proof($u);
            $b = body();
            $cred = vault_b64($b, 'cred', 1400);
            $wrap = vault_b64($b, 'wrap', VAULT_WRAP_MAX);
            $name = mb_substr(trim((string)preg_replace('/[\x00-\x1f\x7f]+/', ' ', is_string($b['name'] ?? null) ? $b['name'] : '')), 0, 80);
            $have = vault_passkeys((int)$u['id']);
            if (in_array($cred, array_column($have, 'cred'), true)) fail('bad_request', 409);
            if (count($have) >= VAULT_PASSKEYS_MAX) fail('vault_passkeys_full', 409);
            db()->prepare('INSERT INTO ' . t('vault_passkeys') . ' (user_id, cred, name, wrap, created_at) VALUES (?,?,?,?,?)')->execute([$u['id'], $cred, $name !== '' ? $name : 'Passkey', $wrap, now_utc()]);
            send_json(['ok' => true, 'passkeys' => vault_passkeys((int)$u['id'])]);

        case 'vault.passkey.remove':
            // {id}: that passkey opens the Vault no more, on any device
            $u = writer();
            vault_proof($u);
            db()->prepare('DELETE FROM ' . t('vault_passkeys') . ' WHERE id = ? AND user_id = ?')->execute([(int)(body()['id'] ?? 0), $u['id']]);
            send_json(['ok' => true, 'passkeys' => vault_passkeys((int)$u['id'])]);

        case 'vault.reset':
            // The whole Vault at once and for ever: only from an open Vault (the proof) and with the password of the account
            $u = writer();
            vault_proof($u);
            if (!vault_password_ok($u)) fail('bad_password', 422);
            vault_wipe((int)$u['id']);
            send_json(['ok' => true] + vault_space($u));

        case 'vault.forget':
            // {password}: PIN and recovery password both lost. The Vault is deleted after VAULT_RESET_DAYS unless the reset
            // is stopped meanwhile (vault.keep, or simply opening the Vault)
            $u = writer();
            $k = vault_keys((int)$u['id']);
            if (!$k) fail('vault_none', 409);
            if (too_many_attempts('vforget', 5, 60)) fail('rate_limited', 429);
            if (!vault_password_ok($u)) { record_attempt('vforget'); fail('bad_password', 422); }
            if (!$k['reset_at']) {
                $due = gmdate('Y-m-d H:i:s', time() + VAULT_RESET_DAYS * 86400);
                db()->prepare('UPDATE ' . t('vault_keys') . ' SET reset_started = ?, reset_at = ?, reset_notice = 1 WHERE user_id = ?')->execute([now_utc(), $due, $u['id']]);
                vault_mail((int)$u['id'], 'start', $due);
            }
            $k = vault_keys((int)$u['id']);
            send_json(['ok' => true, 'reset' => ['started' => iso($k['reset_started']), 'due' => iso($k['reset_at'])]]);

        case 'vault.keep':
            // The reset stops: the Vault stays as it is
            $u = writer();
            db()->prepare('UPDATE ' . t('vault_keys') . ' SET reset_started = NULL, reset_at = NULL, reset_notice = 0 WHERE user_id = ?')->execute([$u['id']]);
            send_json(['ok' => true, 'reset' => null]);

        case 'vault.remember':
            // {data}: the master key encrypted with a key that stays in the browser, for VAULT_OPEN_MINUTES in this session
            $u = writer();
            vault_proof($u);
            vault_open_purge();
            $data = vault_b64(body(), 'data', 160);
            db()->prepare('INSERT INTO ' . t('vault_open') . ' (token_hash, user_id, data, expires_at) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE user_id = VALUES(user_id), data = VALUES(data), expires_at = VALUES(expires_at)')
                ->execute([vault_session(), $u['id'], $data, gmdate('Y-m-d H:i:s', time() + VAULT_OPEN_MINUTES * 60)]);
            send_json(['ok' => true, 'left' => VAULT_OPEN_MINUTES * 60]);

        case 'vault.recall':
            // The block of this session while its time lasts (asking for it never makes it longer)
            $u = writer();
            vault_open_purge();
            $st = db()->prepare('SELECT data, expires_at FROM ' . t('vault_open') . ' WHERE token_hash = ? AND user_id = ?');
            $st->execute([vault_session(), $u['id']]);
            $o = $st->fetch();
            $left = $o ? strtotime($o['expires_at'] . ' UTC') - time() : 0;
            send_json(['ok' => true, 'data' => $left > 0 ? $o['data'] : null, 'left' => max(0, $left)]);

        case 'vault.unremember':
            $u = writer();
            db()->prepare('DELETE FROM ' . t('vault_open') . ' WHERE token_hash = ? AND user_id = ?')->execute([vault_session(), $u['id']]);
            send_json(['ok' => true]);

        case 'vault.list':
            // Everything of the Vault at once: only the browser can read the names, so it builds the tree itself
            $u = reader();
            // uploads cancelled or left half-way (their row in uploads is gone): their places go too
            db()->prepare("DELETE n FROM $T n LEFT JOIN " . t('uploads') . " p ON p.vault_id = n.id WHERE n.user_id = ? AND n.kind = 'file' AND n.bkey IS NULL AND p.id IS NULL AND n.created_at < ?")
                ->execute([$u['id'], gmdate('Y-m-d H:i:s', time() - 120)]);
            $st = db()->prepare("SELECT * FROM $T WHERE user_id = ? AND (kind = 'folder' OR bkey IS NOT NULL) ORDER BY id");
            $st->execute([$u['id']]);
            $rows = $st->fetchAll();
            $ids = array_column($rows, 'uid', 'id');
            send_json(['ok' => true, 'items' => array_map(fn($n) => vault_out($n, $ids), $rows)] + vault_space($u));

        case 'vault.folder':
            // {parent, meta}
            $u = writer();
            vault_proof($u);
            $b = body();
            $parent = vault_folder($u, $b['parent'] ?? null);
            $meta = vault_b64($b, 'meta', VAULT_META_MAX);
            if (vault_depth((int)$u['id'], $parent ? (int)$parent['id'] : null) >= MAX_DEPTH) fail('too_deep', 422);
            $c = db()->prepare("SELECT COUNT(*) FROM $T WHERE user_id = ?");
            $c->execute([$u['id']]);
            if ((int)$c->fetchColumn() >= VAULT_MAX_NODES) fail('too_many', 422);
            $uid = new_uid();
            db()->prepare("INSERT INTO $T (uid, user_id, parent_id, kind, meta, created_at, updated_at) VALUES (?,?,?,'folder',?,?,?)")
                ->execute([$uid, $u['id'], $parent ? $parent['id'] : null, $meta, now_utc(), now_utc()]);
            send_json(['ok' => true, 'item' => ['parent' => $parent ? $parent['uid'] : null] + vault_out(vault_node($u, $uid))]);

        case 'vault.rename':
            // {id, meta}: the name is encrypted again in the browser
            $u = writer();
            vault_proof($u);
            $n = vault_node($u, body()['id'] ?? '');
            db()->prepare("UPDATE $T SET meta = ?, updated_at = ? WHERE id = ?")->execute([vault_b64(body(), 'meta', VAULT_META_MAX), now_utc(), $n['id']]);
            send_json(['ok' => true]);

        case 'vault.move':
            // {ids, to}: never into itself or a folder inside it
            $u = writer();
            vault_proof($u);
            $b = body();
            $to = vault_folder($u, $b['to'] ?? null);
            $ids = $b['ids'] ?? [];
            if (!is_array($ids) || !$ids || count($ids) > 500) fail('bad_request', 422);
            $nodes = array_map(fn($id) => vault_node($u, $id), array_values(array_unique(array_filter($ids, 'is_string'))));
            foreach ($nodes as $n) {
                if ($to && $n['kind'] === 'folder' && in_array((int)$to['id'], vault_subtree((int)$u['id'], (int)$n['id']), true)) fail('move_inside', 422);
            }
            $up = db()->prepare("UPDATE $T SET parent_id = ?, updated_at = ? WHERE id = ?");
            foreach ($nodes as $n) $up->execute([$to ? $to['id'] : null, now_utc(), $n['id']]);
            send_json(['ok' => true]);

        case 'vault.delete':
            // {ids}: at once and for ever (the Vault has no trash: nothing of it is ever seen outside it)
            $u = writer();
            vault_proof($u);
            $ids = body()['ids'] ?? [];
            if (!is_array($ids) || !$ids || count($ids) > 500) fail('bad_request', 422);
            $nodes = array_map(fn($id) => vault_node($u, $id), array_values(array_unique(array_filter($ids, 'is_string'))));
            vault_delete_forever((int)$u['id'], array_map(fn($n) => (int)$n['id'], $nodes));
            send_json(['ok' => true] + vault_space($u));

        case 'vault.upload':
            // {parent, meta, size}: the place of the file, then its encrypted pieces go to upload.chunk; the space is
            // checked before anything travels, as for every upload
            $u = writer();
            vault_proof($u);
            if (too_many_attempts('upload', max(2, up_parallel()) * 2000, 60)) fail('rate_limited', 429);
            record_attempt('upload');
            $b = body();
            $parent = vault_folder($u, $b['parent'] ?? null);
            $meta = vault_b64($b, 'meta', VAULT_META_MAX);
            $size = (int)($b['size'] ?? -1);
            if ($size < 16) fail('bad_request', 422); // every encrypted file has at least its tag
            $row = db()->prepare('SELECT * FROM ' . t('users') . ' WHERE id = ?');
            $row->execute([$u['id']]);
            $row = $row->fetch();
            $quota = user_quota($row);
            if (user_used((int)$u['id'], true) + $size > $quota) send_json(['ok' => false, 'error' => 'quota', 'used' => user_used((int)$u['id']), 'quota' => $quota], 413);
            // and the Vault has a limit of its own inside the space (a share of it, or what the admins gave this person)
            $vq = vault_quota($row);
            $vused = vault_bytes((int)$u['id'], true); // the uploads under way too: what is left is what an upload can still take
            if (!is_unlimited($vq) && $vused + $size > $vq) send_json(['ok' => false, 'error' => 'vault_quota', 'used' => $vused, 'quota' => $vq], 413);
            $c = db()->prepare("SELECT COUNT(*) FROM $T WHERE user_id = ?");
            $c->execute([$u['id']]);
            if ((int)$c->fetchColumn() >= VAULT_MAX_NODES) fail('too_many', 422);
            $uid = new_uid();
            db()->prepare("INSERT INTO $T (uid, user_id, parent_id, kind, meta, size, created_at, updated_at) VALUES (?,?,?,'file',?,?,?,?)")
                ->execute([$uid, $u['id'], $parent ? $parent['id'] : null, $meta, $size, now_utc(), now_utc()]);
            $vid = (int)db()->lastInsertId();
            $id = new_key();
            db()->prepare('INSERT INTO ' . t('uploads') . " (id, user_id, parent_id, name, mime, size, vault_id, created_at, expires_at) VALUES (?,?,NULL,'vault','application/octet-stream',?,?,?,?)")
                ->execute([$id, $u['id'], $size, $vid, now_utc(), gmdate('Y-m-d H:i:s', time() + UPLOAD_HOURS * 3600)]);
            if (@file_put_contents(storage_dir((int)$u['id']) . "/$id.part", '') === false) throw new RuntimeException('storage not writable');
            send_json(['ok' => true, 'upload' => $id, 'chunk' => CHUNK_BYTES]);

        case 'vault.supersede':
            // {old, new}: a file just uploaded (new) takes the place of one with the same name (old). The file stays the
            // one it was (its id, its folder, its albums) with the new content, and what it had becomes its version, as in
            // the drive; the row of the upload goes, its bytes are the file's now
            $u = writer();
            vault_proof($u);
            $b = body();
            $uid = (int)$u['id'];
            $o = vault_node($u, $b['old'] ?? '', 'file');
            $w = vault_node($u, $b['new'] ?? '', 'file');
            if ($o['id'] === $w['id']) fail('bad_request', 422);
            db()->beginTransaction();
            $st = db()->prepare("SELECT * FROM $T WHERE id IN (?, ?) AND user_id = ? AND kind = 'file' AND bkey IS NOT NULL FOR UPDATE");
            $st->execute([$o['id'], $w['id'], $uid]);
            $rows = array_column($st->fetchAll(), null, 'id');
            $o = $rows[$o['id']] ?? null;
            $w = $rows[$w['id']] ?? null;
            if (!$o || !$w) { db()->rollBack(); fail('not_found', 404); }
            vault_version_add($o);
            db()->prepare("UPDATE $T SET meta = ?, size = ?, bkey = ?, ver = ?, ver_from = NULL, updated_at = ? WHERE id = ?")
                ->execute([$w['meta'], $w['size'], $w['bkey'], (int)$o['ver'] + 1, now_utc(), $o['id']]);
            db()->prepare("DELETE FROM $T WHERE id = ?")->execute([$w['id']]);
            $gone = vault_version_trim((int)$o['id']);
            db()->commit();
            foreach ($gone as $k) @unlink(blob_path($uid, (string)$k));
            send_json(['ok' => true, 'ver' => (int)$o['ver'] + 1] + vault_space($u));

        case 'vault.versions':
            // GET id: the earlier contents of a file, newest first (their names and keys encrypted: the browser reads them)
            $u = reader();
            $n = vault_node($u, (string)($_GET['id'] ?? ''), 'file');
            $st = db()->prepare('SELECT * FROM ' . t('vault_versions') . ' WHERE node_id = ? ORDER BY n DESC');
            $st->execute([$n['id']]);
            send_json(['ok' => true, 'current' => ['n' => (int)$n['ver'], 'at' => iso($n['updated_at']), 'size' => (int)$n['size'], 'from' => $n['ver_from'] !== null ? (int)$n['ver_from'] : null],
                'versions' => array_map('vault_version_out', $st->fetchAll()), 'days' => VERSION_DAYS, 'max' => VERSION_MAX]);

        case 'vault.version.get':
            // GET id, v: the encrypted bytes of a version (only its owner): the browser decrypts them with the key in its meta
            $u = current_user();
            if (!$u || $u['status'] !== 'active' || !is_activated($u)) { http_response_code(404); exit; }
            only('GET');
            $n = vault_node($u, (string)($_GET['id'] ?? ''), 'file');
            $v = vault_version_of($n, $_GET['v'] ?? '');
            stream_file(blob_path((int)$u['id'], (string)$v['bkey']), 'vault-' . $n['uid'] . '-v' . $v['n'] . '.bin', 'application/octet-stream', false);

        case 'vault.version.restore':
            // {id, v, meta}: the file gets back that content; meta: the one of the version, sealed again in the browser with the
            // name the file has now. What the file had becomes a version too, and the version restored stays (its bytes are
            // shared on disk, but they count twice in the space, as in the drive)
            $u = writer();
            vault_proof($u);
            $b = body();
            $uid = (int)$u['id'];
            $n = vault_node($u, $b['id'] ?? '', 'file');
            $v = vault_version_of($n, $b['v'] ?? '');
            $meta = vault_b64($b, 'meta', VAULT_META_MAX);
            $row = db()->prepare('SELECT * FROM ' . t('users') . ' WHERE id = ?');
            $row->execute([$uid]);
            $row = $row->fetch();
            $quota = user_quota($row);
            if (user_used($uid, true) + (int)$v['size'] > $quota) send_json(['ok' => false, 'error' => 'quota', 'used' => user_used($uid), 'quota' => $quota], 413);
            $vq = vault_quota($row);
            $vused = vault_bytes($uid, true);
            if (!is_unlimited($vq) && $vused + (int)$v['size'] > $vq) send_json(['ok' => false, 'error' => 'vault_quota', 'used' => $vused, 'quota' => $vq], 413);
            $key = version_share($uid, (string)$v['bkey']);
            db()->beginTransaction();
            $st = db()->prepare("SELECT * FROM $T WHERE id = ? AND bkey IS NOT NULL FOR UPDATE");
            $st->execute([$n['id']]);
            $n = $st->fetch();
            $st = db()->prepare('SELECT id FROM ' . t('vault_versions') . ' WHERE id = ? FOR UPDATE');
            $st->execute([$v['id']]);
            if (!$n || !$st->fetch()) { db()->rollBack(); @unlink(blob_path($uid, $key)); fail('not_found', 404); }
            vault_version_add($n);
            db()->prepare("UPDATE $T SET meta = ?, size = ?, bkey = ?, ver = ?, ver_from = ?, updated_at = ? WHERE id = ?")
                ->execute([$meta, $v['size'], $key, (int)$n['ver'] + 1, $v['n'], now_utc(), $n['id']]);
            $gone = vault_version_trim((int)$n['id']);
            db()->commit();
            foreach ($gone as $k) @unlink(blob_path($uid, (string)$k));
            send_json(['ok' => true, 'ver' => (int)$n['ver'] + 1] + vault_space($u));

        case 'vault.version.keep':
            // {id, v, keep}: kept for ever (it never goes and does not count in the most versions of a file), or not any more
            $u = writer();
            vault_proof($u);
            $b = body();
            $v = vault_version_of(vault_node($u, $b['id'] ?? '', 'file'), $b['v'] ?? '');
            db()->prepare('UPDATE ' . t('vault_versions') . ' SET keep_it = ? WHERE id = ?')->execute([!empty($b['keep']) ? 1 : 0, $v['id']]);
            send_json(['ok' => true]);

        case 'vault.version.delete':
            // {id, v}: at once and for ever, its space freed
            $u = writer();
            vault_proof($u);
            $b = body();
            $v = vault_version_of(vault_node($u, $b['id'] ?? '', 'file'), $b['v'] ?? '');
            db()->prepare('DELETE FROM ' . t('vault_versions') . ' WHERE id = ?')->execute([$v['id']]);
            @unlink(blob_path((int)$u['id'], (string)$v['bkey']));
            send_json(['ok' => true] + vault_space($u));

        case 'vault.get':
            // The encrypted bytes of a file (only its owner): the browser decrypts them
            $u = current_user();
            if (!$u || $u['status'] !== 'active' || !is_activated($u)) { http_response_code(404); exit; }
            only('GET');
            $n = vault_node($u, (string)($_GET['id'] ?? ''), 'file');
            stream_file(blob_path((int)$u['id'], (string)$n['bkey']), 'vault-' . $n['uid'] . '.bin', 'application/octet-stream', false);
    }
    fail('not_found', 404);
}
