<?php
/**
 * SavDrive — database tables (all prefixed, default "dr_"). Every statement is idempotent: the API creates the tables
 * by itself the first time it answers.
 *
 * meta         schema version and the settings of the admins: default_quota (bytes), default_active (1 | 0), app_url,
 *              vault_percent (the share of its space the Vault of an account can use, 1-100)
 * (accounts)   the ones of the whole suite (../../identity/suite.php, t('users')); on the account: quota (bytes of its own,
 *              NULL = the default) and activated: it can use the app (an admin decides; NULL = not seen here yet, the
 *              default of new accounts is applied at its first visit)
 * profiles     the settings of the app of each account (prefs: JSON)
 * nodes        files and folders of an account, as a tree (parent_id NULL = My drive). A file is kept on disk under
 *              <storage>/<user_id>/<bkey>; share_token: a link anyone can open (a file, or a folder to browse)
 * shares       the levels of other people (by email) on a file or folder, inherited below until another row (lib/access.php)
 * comments     comments on a file or folder, by whoever can comment on it
 * usage        what each other app of SavOffice keeps for a person (by email), reported by the app (lib/space.php):
 *              one space for the whole suite, the space of SavDrive
 * quotas       the space of its own of a person (by email: also people who use other apps without an account here)
 * vault_quotas the limit of the Vault of its own of a person (by email; the largest number = the whole space)
 * uploads      uploads under way, in pieces: what was received is in <storage>/<user_id>/<id>.part; replace_id: the file
 *              they become the new content of (an app of SavOffice saving back), instead of a new file; vault_id: the
 *              file of the Vault they fill (lib/vault.php); temp_id: the temporary link it is uploaded for (the file
 *              becomes an item of that link, never a node)
 * vault_keys   the Vault of an account: how the browser unlocks it (digits of the PIN, salt, iterations, the master key
 *              wrapped with the PIN and with the recovery password; a reset under way) — the server never sees the PIN
 *              (lib/vault.php)
 * vault_open   the Vault remembered for 30 minutes, one row per session: the master key encrypted with a key that only that
 *              browser has (lib/vault.php); deleted when it expires, at Lock, at a new PIN
 * vault_passkeys  the passkeys that open the Vault besides the PIN: the master key wrapped with a secret only each of them
 *              gives in the browser (lib/vault.php); they go with the Vault (vault_keys)
 * vault_nodes  files and folders of the Vault, names encrypted in the browser (meta); the files on disk are encrypted too
 * vault_versions  the earlier contents of a file of the Vault (lib/vault.php): its meta (name, type, own key: encrypted) and
 *              its encrypted bytes, as the versions of the drive; on vault_nodes: ver, ver_from
 * temp_links   temporary links (lib/temp.php): a token anyone can open until expires_at, with an optional password,
 *              limit of downloads, notice to the owner at each download and message; ready = 0 while its files upload
 * temp_items   what a temporary link gives: a file or folder of the drive (node_id, it stays when the link ends) or a
 *              file uploaded only for the link (bkey, under <storage>/<user_id>/, deleted with the link, counted in the space)
 * versions     the earlier contents of a file (lib/versions.php): n is its number (the file itself is nodes.ver), bkey its
 *              bytes under <storage>/<user_id>/, made_at / made_by when and by whom that content was made, keep_it: kept for
 *              ever; the others go after 30 days. On nodes: ver, ver_at / ver_by (its current content), ver_from (restored
 *              from that version)
 * checks       the fingerprint (SHA-256) of each file read by the thorough check of the files, with the size and the date
 *              it had on the disk then; made by lib/check.php the first time it is needed, goes with its node
 * dav_keys     the passwords of WebDAV (dav/index.php: SavDrive as a drive of Finder, Windows or another app): one per
 *              device, made in the settings and shown once; only a SHA-256 of it is kept (it is random, never chosen)
 * app_links    the document of an app of SavOffice that a file of the drive became when it was opened there, for each
 *              person (assets/savoffice/savoffice.js): the same file opened again, from any browser or device, opens that
 *              document (href) instead of a new one; h: the hash of the file as that document last saw it (a file changed
 *              since opens as it is now); only: the app takes the file in and never saves back into it. It goes with the
 *              file and with the account
 * dav_junk     what Finder and other WebDAV clients write next to the files only for themselves (._name, .DS_Store,
 *              names with control characters): kept here by path, never shown in the drive, not counted in the space
 * reports      a public link (a share link or a temporary link) that a visitor reported as illegal or against the terms
 *              (DSA art. 16); content_kind is 'share' | 'temp' and content_id the node or the temporary link
 * audit        what the master admins did (blocks, report decisions)
 *              reports and audit are the two shared tables of ../../identity/moderation.php, used by every app
 */

declare(strict_types=1);

require_once dirname(__DIR__, 2) . '/identity/share-plans.php'; // the access on a schedule (share_plans_install)

function schema_statements(string $p): array
{
    $e = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
    // the accounts are the ones of the whole suite (t('users'), ../../identity/suite.php): deleting one deletes what it had here
    $fk = fn(string $name, string $col, string $table, string $on = 'CASCADE') => "CONSTRAINT `fk_{$p}{$name}` FOREIGN KEY (`$col`) REFERENCES " . ($table === 'users' ? t('users') : "`{$p}$table`") . " (`id`) ON DELETE $on";
    return [
        "CREATE TABLE IF NOT EXISTS `{$p}meta` (
            `k` VARCHAR(40) NOT NULL PRIMARY KEY,
            `v` VARCHAR(255) NOT NULL
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}profiles` (
            `user_id` INT UNSIGNED NOT NULL PRIMARY KEY,
            `prefs` TEXT NULL,
            " . $fk('prof_user', 'user_id', 'users') . "
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}attempts` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `kind` VARCHAR(20) NOT NULL,
            `ip` VARCHAR(45) NOT NULL,
            `created_at` DATETIME NOT NULL,
            KEY `ix_kind_ip` (`kind`, `ip`, `created_at`)
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}nodes` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `uid` CHAR(16) NOT NULL,
            `user_id` INT UNSIGNED NOT NULL,
            `parent_id` INT UNSIGNED NULL,
            `kind` ENUM('folder','file') NOT NULL,
            `name` VARCHAR(255) NOT NULL,
            `mime` VARCHAR(100) NOT NULL DEFAULT '',
            `size` BIGINT UNSIGNED NOT NULL DEFAULT 0,
            `bkey` CHAR(32) NULL,
            `color` VARCHAR(7) NOT NULL DEFAULT '',
            `starred` TINYINT(1) NOT NULL DEFAULT 0,
            `share_token` CHAR(32) NULL,
            `release_at` DATETIME NULL,
            `release_until` DATETIME NULL,
            `release_manual` TINYINT(1) NOT NULL DEFAULT 0,
            `released` TINYINT(1) NOT NULL DEFAULT 0,
            `release_cfg` TEXT NULL,
            `trashed_at` DATETIME NULL,
            `trash_root` TINYINT(1) NOT NULL DEFAULT 0,
            `created_at` DATETIME NOT NULL,
            `updated_at` DATETIME NOT NULL,
            `opened_at` DATETIME NULL,
            `created_by` INT UNSIGNED NULL,
            `modified_at` DATETIME NULL,
            UNIQUE KEY `uq_uid` (`uid`),
            UNIQUE KEY `uq_share` (`share_token`),
            KEY `ix_parent` (`user_id`, `parent_id`, `trashed_at`),
            KEY `ix_user_kind` (`user_id`, `kind`),
            " . $fk('node_user', 'user_id', 'users') . ",
            " . $fk('node_parent', 'parent_id', 'nodes') . "
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}shares` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `node_id` INT UNSIGNED NOT NULL,
            `email` VARCHAR(190) NOT NULL,
            `role` ENUM('none','view','read','comment','add','write','move','delete') NOT NULL DEFAULT 'read',
            `created_by` INT UNSIGNED NULL,
            `created_at` DATETIME NOT NULL,
            UNIQUE KEY `uq_node_email` (`node_id`, `email`),
            KEY `ix_email` (`email`),
            " . $fk('sha_node', 'node_id', 'nodes') . "
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}comments` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `node_id` INT UNSIGNED NOT NULL,
            `user_id` INT UNSIGNED NULL,
            `body` TEXT NOT NULL,
            `created_at` DATETIME NOT NULL,
            KEY `ix_node` (`node_id`),
            " . $fk('com_node', 'node_id', 'nodes') . ",
            " . $fk('com_user', 'user_id', 'users', 'SET NULL') . "
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}usage` (
            `email` VARCHAR(190) NOT NULL,
            `app` VARCHAR(30) NOT NULL,
            `bytes` BIGINT UNSIGNED NOT NULL DEFAULT 0,
            `updated_at` DATETIME NOT NULL,
            PRIMARY KEY (`email`, `app`)
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}quotas` (
            `email` VARCHAR(190) NOT NULL PRIMARY KEY,
            `quota` BIGINT UNSIGNED NOT NULL,
            `updated_at` DATETIME NOT NULL
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}vault_quotas` (
            `email` VARCHAR(190) NOT NULL PRIMARY KEY,
            `quota` BIGINT UNSIGNED NOT NULL,
            `updated_at` DATETIME NOT NULL
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}uploads` (
            `id` CHAR(32) NOT NULL PRIMARY KEY,
            `user_id` INT UNSIGNED NOT NULL,
            `parent_id` INT UNSIGNED NULL,
            `name` VARCHAR(255) NOT NULL,
            `mime` VARCHAR(100) NOT NULL DEFAULT '',
            `size` BIGINT UNSIGNED NOT NULL,
            `received` BIGINT UNSIGNED NOT NULL DEFAULT 0,
            `replace_id` INT UNSIGNED NULL,
            `vault_id` INT UNSIGNED NULL,
            `temp_id` INT UNSIGNED NULL,
            `modified_at` DATETIME NULL,
            `created_at` DATETIME NOT NULL,
            `expires_at` DATETIME NOT NULL,
            KEY `ix_user` (`user_id`),
            " . $fk('upl_user', 'user_id', 'users') . "
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}vault_keys` (
            `user_id` INT UNSIGNED NOT NULL PRIMARY KEY,
            `kdf` VARCHAR(20) NOT NULL,
            `digits` TINYINT UNSIGNED NOT NULL DEFAULT 6,
            `iterations` INT UNSIGNED NOT NULL,
            `salt` VARCHAR(64) NOT NULL,
            `wrap_pass` VARCHAR(400) NOT NULL,
            `wrap_recovery` VARCHAR(400) NULL,
            `proof` CHAR(64) NOT NULL,
            `reset_started` DATETIME NULL,
            `reset_at` DATETIME NULL,
            `reset_notice` TINYINT UNSIGNED NOT NULL DEFAULT 0,
            `created_at` DATETIME NOT NULL,
            `updated_at` DATETIME NOT NULL,
            " . $fk('vk_user', 'user_id', 'users') . "
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}vault_open` (
            `token_hash` CHAR(64) CHARACTER SET ascii NOT NULL PRIMARY KEY,
            `user_id` INT UNSIGNED NOT NULL,
            `data` VARCHAR(160) CHARACTER SET ascii NOT NULL,
            `expires_at` DATETIME NOT NULL,
            KEY `ix_expires` (`expires_at`),
            " . $fk('vo_user', 'user_id', 'users') . "
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}vault_passkeys` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `user_id` INT UNSIGNED NOT NULL,
            `cred` VARCHAR(1400) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
            `name` VARCHAR(80) NOT NULL,
            `wrap` VARCHAR(400) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
            `created_at` DATETIME NOT NULL,
            KEY `ix_user` (`user_id`),
            CONSTRAINT `fk_{$p}vp_vault` FOREIGN KEY (`user_id`) REFERENCES `{$p}vault_keys` (`user_id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}vault_nodes` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `uid` CHAR(16) NOT NULL,
            `user_id` INT UNSIGNED NOT NULL,
            `parent_id` INT UNSIGNED NULL,
            `kind` ENUM('folder','file') NOT NULL,
            `meta` TEXT NOT NULL,
            `size` BIGINT UNSIGNED NOT NULL DEFAULT 0,
            `bkey` CHAR(32) NULL,
            `created_at` DATETIME NOT NULL,
            `updated_at` DATETIME NOT NULL,
            UNIQUE KEY `uq_uid` (`uid`),
            KEY `ix_parent` (`user_id`, `parent_id`),
            " . $fk('vn_user', 'user_id', 'users') . ",
            " . $fk('vn_parent', 'parent_id', 'vault_nodes') . "
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}temp_links` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `token` CHAR(32) NOT NULL,
            `user_id` INT UNSIGNED NOT NULL,
            `mode` ENUM('upload','drive') NOT NULL,
            `message` TEXT NULL,
            `pass_hash` VARCHAR(255) NULL,
            `max_downloads` INT UNSIGNED NULL,
            `downloads` INT UNSIGNED NOT NULL DEFAULT 0,
            `notify` TINYINT(1) NOT NULL DEFAULT 0,
            `ready` TINYINT(1) NOT NULL DEFAULT 0,
            `created_at` DATETIME NOT NULL,
            `expires_at` DATETIME NOT NULL,
            `last_download_at` DATETIME NULL,
            `notified_at` DATETIME NULL,
            UNIQUE KEY `uq_token` (`token`),
            KEY `ix_user` (`user_id`, `expires_at`),
            KEY `ix_expires` (`expires_at`),
            " . $fk('tl_user', 'user_id', 'users') . "
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}temp_items` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `link_id` INT UNSIGNED NOT NULL,
            `user_id` INT UNSIGNED NOT NULL,
            `node_id` INT UNSIGNED NULL,
            `name` VARCHAR(255) NOT NULL DEFAULT '',
            `mime` VARCHAR(100) NOT NULL DEFAULT '',
            `size` BIGINT UNSIGNED NOT NULL DEFAULT 0,
            `bkey` CHAR(32) NULL,
            `created_at` DATETIME NOT NULL,
            KEY `ix_link` (`link_id`),
            KEY `ix_user` (`user_id`),
            KEY `ix_node` (`node_id`),
            " . $fk('ti_link', 'link_id', 'temp_links') . ",
            " . $fk('ti_user', 'user_id', 'users') . ",
            " . $fk('ti_node', 'node_id', 'nodes') . "
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}versions` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `node_id` INT UNSIGNED NOT NULL,
            `user_id` INT UNSIGNED NOT NULL,
            `n` INT UNSIGNED NOT NULL,
            `bkey` CHAR(32) NOT NULL,
            `size` BIGINT UNSIGNED NOT NULL DEFAULT 0,
            `mime` VARCHAR(100) NOT NULL DEFAULT '',
            `name` VARCHAR(255) NOT NULL DEFAULT '',
            `made_by` INT UNSIGNED NULL,
            `made_at` DATETIME NOT NULL,
            `modified_at` DATETIME NULL,
            `restored_from` INT UNSIGNED NULL,
            `keep_it` TINYINT(1) NOT NULL DEFAULT 0,
            `created_at` DATETIME NOT NULL,
            KEY `ix_node` (`node_id`, `n`),
            KEY `ix_user` (`user_id`),
            KEY `ix_old` (`keep_it`, `created_at`),
            " . $fk('ver_node', 'node_id', 'nodes') . ",
            " . $fk('ver_user', 'user_id', 'users') . "
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}vault_versions` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `node_id` INT UNSIGNED NOT NULL,
            `user_id` INT UNSIGNED NOT NULL,
            `n` INT UNSIGNED NOT NULL,
            `meta` TEXT NOT NULL,
            `size` BIGINT UNSIGNED NOT NULL DEFAULT 0,
            `bkey` CHAR(32) NOT NULL,
            `made_at` DATETIME NOT NULL,
            `restored_from` INT UNSIGNED NULL,
            `keep_it` TINYINT(1) NOT NULL DEFAULT 0,
            `created_at` DATETIME NOT NULL,
            KEY `ix_node` (`node_id`, `n`),
            KEY `ix_user` (`user_id`),
            KEY `ix_old` (`keep_it`, `created_at`),
            " . $fk('vv_node', 'node_id', 'vault_nodes') . ",
            " . $fk('vv_user', 'user_id', 'users') . "
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}dav_keys` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `user_id` INT UNSIGNED NOT NULL,
            `name` VARCHAR(80) NOT NULL DEFAULT '',
            `hash` CHAR(64) NOT NULL,
            `created_at` DATETIME NOT NULL,
            `used_at` DATETIME NULL,
            UNIQUE KEY `uq_hash` (`hash`),
            KEY `ix_user` (`user_id`),
            " . $fk('dk_user', 'user_id', 'users') . "
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}dav_junk` (
            `user_id` INT UNSIGNED NOT NULL,
            `phash` CHAR(64) NOT NULL,
            `path` TEXT NOT NULL,
            `size` INT UNSIGNED NOT NULL DEFAULT 0,
            `data` MEDIUMBLOB NULL,
            `updated_at` DATETIME NOT NULL,
            PRIMARY KEY (`user_id`, `phash`),
            " . $fk('dj_user', 'user_id', 'users') . "
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}app_links` (
            `user_id` INT UNSIGNED NOT NULL,
            `node_id` INT UNSIGNED NOT NULL,
            `app` VARCHAR(32) NOT NULL,
            `doc_key` VARCHAR(80) NOT NULL,
            `href` VARCHAR(300) NOT NULL,
            `h` VARCHAR(80) NOT NULL DEFAULT '',
            `only_in` TINYINT(1) NOT NULL DEFAULT 0,
            `updated_at` DATETIME NOT NULL,
            PRIMARY KEY (`user_id`, `node_id`, `app`),
            KEY `ix_node` (`node_id`),
            " . $fk('al_user', 'user_id', 'users') . ",
            " . $fk('al_node', 'node_id', 'nodes') . "
        ) $e",
    ];
    // reports of public links and the admin audit log (../../identity/moderation.php) are added separately, best-effort, by
    // install_schema(): a host that cannot create them must not block the rest of the app.
}

function install_schema(PDO $pdo, string $prefix): void
{
    // once only: the tables of the time when this app had accounts of its own go, then the accounts of the suite are there
    suite_reset_app($pdo, $prefix);
    suite_install($pdo, (string)(credentials()['name'] ?? ''));
    foreach (schema_statements($prefix) as $sql) $pdo->exec($sql);
    // the moderation tables (reports + audit) are optional: if a host cannot create them, the app keeps working without them
    try {
        // the first draft of reports (its own columns) is replaced by the shared moderation table (content_kind/content_id)
        if ($pdo->query("SHOW TABLES LIKE '{$prefix}reports'")->fetch() && $pdo->query("SHOW COLUMNS FROM `{$prefix}reports` LIKE 'category'")->fetch()) $pdo->exec("DROP TABLE `{$prefix}reports`");
        foreach (moderation_schema($prefix) as $sql) $pdo->exec($sql);
    } catch (Throwable $e) {
        error_log('SavDrive moderation schema not installed: ' . $e->getMessage());
    }
    if (!$pdo->query("SHOW COLUMNS FROM `{$prefix}uploads` LIKE 'replace_id'")->fetch()) $pdo->exec("ALTER TABLE `{$prefix}uploads` ADD COLUMN `replace_id` INT UNSIGNED NULL AFTER `received`");
    if (!$pdo->query("SHOW COLUMNS FROM `{$prefix}uploads` LIKE 'vault_id'")->fetch()) $pdo->exec("ALTER TABLE `{$prefix}uploads` ADD COLUMN `vault_id` INT UNSIGNED NULL AFTER `replace_id`");
    if (!$pdo->query("SHOW COLUMNS FROM `{$prefix}uploads` LIKE 'temp_id'")->fetch()) $pdo->exec("ALTER TABLE `{$prefix}uploads` ADD COLUMN `temp_id` INT UNSIGNED NULL AFTER `replace_id`");
    if (!$pdo->query("SHOW COLUMNS FROM `{$prefix}nodes` LIKE 'created_by'")->fetch()) $pdo->exec("ALTER TABLE `{$prefix}nodes` ADD COLUMN `created_by` INT UNSIGNED NULL AFTER `opened_at`");
    // scheduled release ("embargo") of a share link: when it opens, by time or by hand, and what the link shows before then
    if (!$pdo->query("SHOW COLUMNS FROM `{$prefix}nodes` LIKE 'release_at'")->fetch()) $pdo->exec("ALTER TABLE `{$prefix}nodes` ADD COLUMN `release_at` DATETIME NULL AFTER `share_token`, ADD COLUMN `release_manual` TINYINT(1) NOT NULL DEFAULT 0 AFTER `release_at`, ADD COLUMN `released` TINYINT(1) NOT NULL DEFAULT 0 AFTER `release_manual`, ADD COLUMN `release_cfg` TEXT NULL AFTER `released`");
    if (!$pdo->query("SHOW COLUMNS FROM `{$prefix}nodes` LIKE 'release_until'")->fetch()) $pdo->exec("ALTER TABLE `{$prefix}nodes` ADD COLUMN `release_until` DATETIME NULL AFTER `release_at`");
    // the date the file had on the device it came from (its "last modified"), kept as a property of the file
    if (!$pdo->query("SHOW COLUMNS FROM `{$prefix}nodes` LIKE 'modified_at'")->fetch()) $pdo->exec("ALTER TABLE `{$prefix}nodes` ADD COLUMN `modified_at` DATETIME NULL AFTER `created_by`");
    if (!$pdo->query("SHOW COLUMNS FROM `{$prefix}uploads` LIKE 'modified_at'")->fetch()) $pdo->exec("ALTER TABLE `{$prefix}uploads` ADD COLUMN `modified_at` DATETIME NULL AFTER `temp_id`");
    // "Add only" (lib/access.php): a level between Comment and Write
    $col = $pdo->query("SHOW COLUMNS FROM `{$prefix}shares` LIKE 'role'")->fetch();
    if ($col && !str_contains((string)$col['Type'], "'add'")) $pdo->exec("ALTER TABLE `{$prefix}shares` MODIFY `role` ENUM('none','view','read','comment','add','write','move','delete') NOT NULL DEFAULT 'read'");
    // a folder link that also lets people add files and folders (Add only, without an account); who added it, as they said
    if (!$pdo->query("SHOW COLUMNS FROM `{$prefix}nodes` LIKE 'link_add'")->fetch()) $pdo->exec("ALTER TABLE `{$prefix}nodes` ADD COLUMN `link_add` TINYINT(1) NOT NULL DEFAULT 0 AFTER `share_token`");
    if (!$pdo->query("SHOW COLUMNS FROM `{$prefix}nodes` LIKE 'link_by'")->fetch()) $pdo->exec("ALTER TABLE `{$prefix}nodes` ADD COLUMN `link_by` VARCHAR(80) NULL AFTER `created_by`");
    // the versions of a file (lib/versions.php): its number, when and by whom its content was made, restored from which
    if (!$pdo->query("SHOW COLUMNS FROM `{$prefix}nodes` LIKE 'ver'")->fetch()) $pdo->exec("ALTER TABLE `{$prefix}nodes` ADD COLUMN `ver` INT UNSIGNED NOT NULL DEFAULT 1 AFTER `modified_at`, ADD COLUMN `ver_at` DATETIME NULL AFTER `ver`, ADD COLUMN `ver_by` INT UNSIGNED NULL AFTER `ver_at`, ADD COLUMN `ver_from` INT UNSIGNED NULL AFTER `ver_by`");
    // the versions of a file of the Vault (lib/vault.php): its number, restored from which
    if (!$pdo->query("SHOW COLUMNS FROM `{$prefix}vault_nodes` LIKE 'ver'")->fetch()) $pdo->exec("ALTER TABLE `{$prefix}vault_nodes` ADD COLUMN `ver` INT UNSIGNED NOT NULL DEFAULT 1 AFTER `bkey`, ADD COLUMN `ver_from` INT UNSIGNED NULL AFTER `ver`");
    // a replacement chosen by a person (1: always a new version; 2: without keeping what it had) or an app saving it (0: close saves make one version)
    if (!$pdo->query("SHOW COLUMNS FROM `{$prefix}uploads` LIKE 'ver_new'")->fetch()) $pdo->exec("ALTER TABLE `{$prefix}uploads` ADD COLUMN `ver_new` TINYINT(1) NOT NULL DEFAULT 0 AFTER `replace_id`");
    // people on a schedule: who waits for the start of their level, and the end of a level (../../identity/share-plans.php)
    share_plans_install($pdo, $prefix . 'share_plans', $prefix . 'shares', 'role');
    $pdo->prepare("INSERT INTO `{$prefix}meta` (k, v) VALUES ('schema_version', ?) ON DUPLICATE KEY UPDATE v = VALUES(v)")->execute([(string)SCHEMA_VERSION]);
}
