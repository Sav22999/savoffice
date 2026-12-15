<?php
/**
 * SavBooks — database tables (all prefixed, default "sb_"). Every statement is idempotent: the API creates the tables
 * by itself the first time it answers.
 *
 * (accounts)  the ones of the whole suite: users, auth_tokens, email_tokens of ../../identity/suite.php (t('users'))
 * profiles    the settings of the editor of each account (prefs: JSON)
 * folders     folders of an account (they only order its own documents)
 * documents   doc: JSON {settings, blocks: [{id, h, v}]}; rev grows by one at every change
 * ops         the last changes of each document, read by the people who have it open
 * shares      people with access: an account, or an address that has no account yet; ends_at: the end of the access
 * share_plans people whose access starts later (../../identity/share-plans.php): they become shares at their start
 * invites     single-use links: the first signed-in person who opens one gets access
 * visits      when an account last opened a document, whether it starred it, and where it stopped reading (the bookmark of the
 *             reader: read_block + read_offset, the paragraph and the character; read_pct, 0…10000 of the whole book)
 * epubs       the shelf «To read»: e-books of other people, kept as they are for one account only (never shared), with their
 *             bookmark (read_*); ready = 0 while the pieces are still arriving
 * epub_parts  the file of each one, in pieces (EPUB_PART_BYTES)
 * marks       highlights and notes of the reader, on a document (doc_id) or on an e-book of the shelf (epub_id): only their author sees them
 * comments    comments and personal notes (private = 1: only its author sees it)
 * versions    copies of a document over time
 * images      pictures of a document, served only to who can open it
 * presence    who has a document open now
 * reports     abuse reports, read by the master admins
 */

declare(strict_types=1);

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
        "CREATE TABLE IF NOT EXISTS `{$p}folders` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `user_id` INT UNSIGNED NOT NULL,
            `name` VARCHAR(80) NOT NULL,
            `created_at` DATETIME NOT NULL,
            KEY `ix_user` (`user_id`),
            " . $fk('fol_user', 'user_id', 'users') . "
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}documents` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `pid` CHAR(20) NOT NULL,
            `owner_id` INT UNSIGNED NOT NULL,
            `folder_id` INT UNSIGNED NULL,
            `title` VARCHAR(160) NOT NULL,
            `doc` MEDIUMTEXT NOT NULL,
            `preview` TEXT NULL,
            `rev` INT UNSIGNED NOT NULL DEFAULT 1,
            `words` INT UNSIGNED NOT NULL DEFAULT 0,
            `visibility` ENUM('private','link') NOT NULL DEFAULT 'private',
            `link_role` ENUM('viewer','commenter','editor') NOT NULL DEFAULT 'viewer',
            `status` ENUM('active','suspended') NOT NULL DEFAULT 'active',
            `deleted_at` DATETIME NULL,
            `created_at` DATETIME NOT NULL,
            `updated_at` DATETIME NOT NULL,
            `updated_by` INT UNSIGNED NULL,
            UNIQUE KEY `uq_pid` (`pid`),
            KEY `ix_owner` (`owner_id`, `deleted_at`),
            " . $fk('doc_owner', 'owner_id', 'users') . ",
            " . $fk('doc_folder', 'folder_id', 'folders', 'SET NULL') . "
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}ops` (
            `doc_id` INT UNSIGNED NOT NULL,
            `rev` INT UNSIGNED NOT NULL,
            `client` CHAR(12) NOT NULL,
            `ops` MEDIUMTEXT NOT NULL,
            `created_at` DATETIME NOT NULL,
            PRIMARY KEY (`doc_id`, `rev`),
            " . $fk('ops_doc', 'doc_id', 'documents') . "
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}shares` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `doc_id` INT UNSIGNED NOT NULL,
            `user_id` INT UNSIGNED NULL,
            `email` VARCHAR(190) NOT NULL,
            `role` ENUM('viewer','commenter','editor') NOT NULL DEFAULT 'viewer',
            `write_until` DATETIME NULL,
            `created_at` DATETIME NOT NULL,
            UNIQUE KEY `uq_doc_email` (`doc_id`, `email`),
            KEY `ix_user` (`user_id`),
            KEY `ix_email` (`email`),
            " . $fk('sha_doc', 'doc_id', 'documents') . ",
            " . $fk('sha_user', 'user_id', 'users') . "
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}invites` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `doc_id` INT UNSIGNED NOT NULL,
            `token_hash` CHAR(64) NOT NULL,
            `role` ENUM('viewer','commenter','editor') NOT NULL DEFAULT 'viewer',
            `label` VARCHAR(60) NULL,
            `created_at` DATETIME NOT NULL,
            `expires_at` DATETIME NOT NULL,
            `used_by` INT UNSIGNED NULL,
            `used_at` DATETIME NULL,
            UNIQUE KEY `uq_token` (`token_hash`),
            " . $fk('inv_doc', 'doc_id', 'documents') . "
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}visits` (
            `user_id` INT UNSIGNED NOT NULL,
            `doc_id` INT UNSIGNED NOT NULL,
            `opened_at` DATETIME NULL,
            `starred` TINYINT(1) NOT NULL DEFAULT 0,
            `read_block` VARCHAR(12) NOT NULL DEFAULT '',
            `read_offset` INT UNSIGNED NOT NULL DEFAULT 0,
            `read_pct` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
            `read_at` DATETIME NULL,
            PRIMARY KEY (`user_id`, `doc_id`),
            " . $fk('vis_user', 'user_id', 'users') . ",
            " . $fk('vis_doc', 'doc_id', 'documents') . "
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}epubs` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `pid` CHAR(20) NOT NULL,
            `user_id` INT UNSIGNED NOT NULL,
            `title` VARCHAR(200) NOT NULL,
            `author` VARCHAR(200) NOT NULL DEFAULT '',
            `bytes` INT UNSIGNED NOT NULL,
            `hash` CHAR(64) NOT NULL,
            `cover` MEDIUMBLOB NULL,
            `ready` TINYINT(1) NOT NULL DEFAULT 0,
            `read_block` VARCHAR(12) NOT NULL DEFAULT '',
            `read_offset` INT UNSIGNED NOT NULL DEFAULT 0,
            `read_pct` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
            `read_at` DATETIME NULL,
            `created_at` DATETIME NOT NULL,
            UNIQUE KEY `uq_pid` (`pid`),
            KEY `ix_user` (`user_id`, `ready`),
            " . $fk('epu_user', 'user_id', 'users') . "
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}epub_parts` (
            `epub_id` INT UNSIGNED NOT NULL,
            `n` SMALLINT UNSIGNED NOT NULL,
            `data` MEDIUMBLOB NOT NULL,
            PRIMARY KEY (`epub_id`, `n`),
            " . $fk('epp_epub', 'epub_id', 'epubs') . "
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}marks` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `user_id` INT UNSIGNED NOT NULL,
            `doc_id` INT UNSIGNED NULL,
            `epub_id` INT UNSIGNED NULL,
            `mid` CHAR(16) NOT NULL,
            `color` VARCHAR(8) NOT NULL,
            `from_block` VARCHAR(12) NOT NULL,
            `from_offset` INT UNSIGNED NOT NULL,
            `to_block` VARCHAR(12) NOT NULL,
            `to_offset` INT UNSIGNED NOT NULL,
            `quote` VARCHAR(1000) NOT NULL,
            `note` TEXT NULL,
            `created_at` DATETIME NOT NULL,
            `updated_at` DATETIME NOT NULL,
            UNIQUE KEY `uq_mark` (`user_id`, `mid`),
            " . $fk('mar_user', 'user_id', 'users') . ",
            " . $fk('mar_doc', 'doc_id', 'documents') . ",
            " . $fk('mar_epub', 'epub_id', 'epubs') . "
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}comments` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `doc_id` INT UNSIGNED NOT NULL,
            `user_id` INT UNSIGNED NOT NULL,
            `parent_id` INT UNSIGNED NULL,
            `private` TINYINT(1) NOT NULL DEFAULT 0,
            `block` VARCHAR(12) NOT NULL DEFAULT '',
            `quote` VARCHAR(300) NOT NULL DEFAULT '',
            `body` TEXT NOT NULL,
            `resolved` TINYINT(1) NOT NULL DEFAULT 0,
            `created_at` DATETIME NOT NULL,
            KEY `ix_doc` (`doc_id`),
            " . $fk('com_doc', 'doc_id', 'documents') . ",
            " . $fk('com_user', 'user_id', 'users') . ",
            " . $fk('com_parent', 'parent_id', 'comments') . "
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}versions` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `doc_id` INT UNSIGNED NOT NULL,
            `user_id` INT UNSIGNED NULL,
            `name` VARCHAR(80) NOT NULL DEFAULT '',
            `title` VARCHAR(160) NOT NULL,
            `doc` MEDIUMTEXT NOT NULL,
            `words` INT UNSIGNED NOT NULL DEFAULT 0,
            `created_at` DATETIME NOT NULL,
            KEY `ix_doc` (`doc_id`, `created_at`),
            " . $fk('ver_doc', 'doc_id', 'documents') . ",
            " . $fk('ver_user', 'user_id', 'users', 'SET NULL') . "
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}images` (
            `id` CHAR(24) NOT NULL PRIMARY KEY,
            `doc_id` INT UNSIGNED NOT NULL,
            `mime` VARCHAR(20) NOT NULL,
            `bytes` INT UNSIGNED NOT NULL,
            `data` MEDIUMBLOB NOT NULL,
            `created_at` DATETIME NOT NULL,
            KEY `ix_doc` (`doc_id`),
            " . $fk('img_doc', 'doc_id', 'documents') . "
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}fonts` (
            `id` CHAR(24) NOT NULL PRIMARY KEY,
            `user_id` INT UNSIGNED NOT NULL,
            `name` VARCHAR(60) NOT NULL,
            `mime` VARCHAR(20) NOT NULL,
            `bytes` INT UNSIGNED NOT NULL,
            `data` MEDIUMBLOB NOT NULL,
            `created_at` DATETIME NOT NULL,
            KEY `ix_user` (`user_id`),
            " . $fk('font_user', 'user_id', 'users') . "
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}presence` (
            `doc_id` INT UNSIGNED NOT NULL,
            `client` CHAR(12) NOT NULL,
            `user_id` INT UNSIGNED NOT NULL,
            `block` VARCHAR(12) NOT NULL DEFAULT '',
            `seen_at` DATETIME NOT NULL,
            PRIMARY KEY (`doc_id`, `client`),
            " . $fk('pre_doc', 'doc_id', 'documents') . ",
            " . $fk('pre_user', 'user_id', 'users') . "
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}reports` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `doc_id` INT UNSIGNED NOT NULL,
            `user_id` INT UNSIGNED NULL,
            `reason` VARCHAR(20) NOT NULL,
            `note` VARCHAR(1000) NOT NULL DEFAULT '',
            `status` ENUM('open','closed') NOT NULL DEFAULT 'open',
            `created_at` DATETIME NOT NULL,
            KEY `ix_status` (`status`),
            " . $fk('rep_doc', 'doc_id', 'documents') . ",
            " . $fk('rep_user', 'user_id', 'users', 'SET NULL') . "
        ) $e",
    ];
}

function install_schema(PDO $pdo, string $prefix): void
{
    // once only: the tables of the time when this app had accounts of its own go, then the accounts of the suite are there
    suite_reset_app($pdo, $prefix);
    suite_install($pdo, (string)(credentials()['name'] ?? ''));
    foreach (schema_statements($prefix) as $sql) $pdo->exec($sql);
    if (!$pdo->query("SHOW COLUMNS FROM `{$prefix}invites` LIKE 'label'")->fetch()) $pdo->exec("ALTER TABLE `{$prefix}invites` ADD COLUMN `label` VARCHAR(60) NULL AFTER `role`, ADD COLUMN `used_by` INT UNSIGNED NULL, ADD COLUMN `used_at` DATETIME NULL");
    if (!$pdo->query("SHOW COLUMNS FROM `{$prefix}documents` LIKE 'preview'")->fetch()) $pdo->exec("ALTER TABLE `{$prefix}documents` ADD COLUMN `preview` TEXT NULL AFTER `doc`");
    // writing for a time: after write_until an editor can only read (lib/docs.php, write_role)
    if (!$pdo->query("SHOW COLUMNS FROM `{$prefix}shares` LIKE 'write_until'")->fetch()) $pdo->exec("ALTER TABLE `{$prefix}shares` ADD COLUMN `write_until` DATETIME NULL AFTER `role`");
    // the bookmark of the reader
    if (!$pdo->query("SHOW COLUMNS FROM `{$prefix}visits` LIKE 'read_at'")->fetch()) $pdo->exec("ALTER TABLE `{$prefix}visits` ADD COLUMN `read_block` VARCHAR(12) NOT NULL DEFAULT '', ADD COLUMN `read_offset` INT UNSIGNED NOT NULL DEFAULT 0, ADD COLUMN `read_pct` SMALLINT UNSIGNED NOT NULL DEFAULT 0, ADD COLUMN `read_at` DATETIME NULL");
    // access on a schedule: the people still waiting for their start, and the end of an access (../../identity/share-plans.php)
    share_plans_install($pdo, $prefix . 'share_plans', $prefix . 'shares', 'write_until');
    $pdo->prepare("INSERT INTO `{$prefix}meta` (k, v) VALUES ('schema_version', ?) ON DUPLICATE KEY UPDATE v = VALUES(v)")->execute([(string)SCHEMA_VERSION]);
}
