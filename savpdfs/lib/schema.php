<?php
/**
 * SavPdfs — its tables, next to the ones of SavSchedules (same prefix, "sch_pdf_…"): the accounts are the users of
 * SavSchedules. Every statement is idempotent: the API creates the tables by itself the first time it answers.
 * The PDFs themselves are never here: they stay on the device that opened them (IndexedDB) or in SavDrive. Only what an
 * account needs to find them again is kept.
 *
 * pdf_profiles   one per account that opened SavPdfs: its settings (how a new document opens, the dark filter and the
 *                night light with their hours, the recent files…)
 * pdf_files      a PDF of the account (the list of the home; the file itself lives in SavDrive): fkey says which file it is (the SHA-256 of its bytes, cut to 40 characters,
 *                or "drive:<id>" for a file of SavDrive), its name, size and pages, where the reading got to (page),
 *                how it is shown (view: scroll, zoom, one page at a time), where it came from (source: device | drive |
 *                new, drive_id), a small picture of its first page (thumb, a data: address), the star of a favourite,
 *                in_recents (no longer used: every PDF of the account is listed), trashed_at (in the trash of the home)
 * pdf_bookmarks  the pages an account marked in a PDF, each with a few words of its own (label)
 */

declare(strict_types=1);

function pdf_schema_statements(string $p): array
{
    $e = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
    return [
        "CREATE TABLE IF NOT EXISTS `{$p}pdf_profiles` (
            `user_id` INT UNSIGNED NOT NULL PRIMARY KEY,
            `prefs` TEXT NULL,
            `created_at` DATETIME NOT NULL,
            CONSTRAINT `fk_{$p}pdfp_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}pdf_files` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `user_id` INT UNSIGNED NOT NULL,
            `fkey` VARCHAR(64) CHARACTER SET ascii NOT NULL,
            `name` VARCHAR(255) NOT NULL DEFAULT '',
            `size` BIGINT UNSIGNED NOT NULL DEFAULT 0,
            `pages` INT UNSIGNED NOT NULL DEFAULT 0,
            `page` INT UNSIGNED NOT NULL DEFAULT 1,
            `view` VARCHAR(400) NOT NULL DEFAULT '',
            `source` VARCHAR(10) NOT NULL DEFAULT 'device',
            `drive_id` VARCHAR(32) CHARACTER SET ascii NOT NULL DEFAULT '',
            `thumb` MEDIUMTEXT NULL,
            `starred` TINYINT(1) NOT NULL DEFAULT 0,
            `in_recents` TINYINT(1) NOT NULL DEFAULT 1,
            `trashed_at` DATETIME NULL DEFAULT NULL,
            `added_at` DATETIME NOT NULL,
            `opened_at` DATETIME NOT NULL,
            `updated_at` DATETIME NOT NULL,
            UNIQUE KEY `uq_key` (`user_id`, `fkey`),
            KEY `ix_recent` (`user_id`, `in_recents`, `opened_at`),
            KEY `ix_star` (`user_id`, `starred`),
            CONSTRAINT `fk_{$p}pdff_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}pdf_bookmarks` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `user_id` INT UNSIGNED NOT NULL,
            `file_id` INT UNSIGNED NOT NULL,
            `page` INT UNSIGNED NOT NULL,
            `label` VARCHAR(200) NOT NULL DEFAULT '',
            `created_at` DATETIME NOT NULL,
            UNIQUE KEY `uq_page` (`file_id`, `page`),
            KEY `ix_user` (`user_id`, `created_at`),
            CONSTRAINT `fk_{$p}pdfb_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}pdfb_file` FOREIGN KEY (`file_id`) REFERENCES `{$p}pdf_files` (`id`) ON DELETE CASCADE
        ) $e",
    ];
}

function install_pdf_schema(PDO $pdo, string $prefix): void
{
    foreach (pdf_schema_statements($prefix) as $sql) $pdo->exec($sql);
    // 2: the trash of the home (a PDF moved there, with its file of SavDrive; restored, or deleted for good)
    $has = (int)$pdo->query("SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = '{$prefix}pdf_files' AND COLUMN_NAME = 'trashed_at'")->fetchColumn();
    if (!$has) $pdo->exec("ALTER TABLE `{$prefix}pdf_files` ADD COLUMN `trashed_at` DATETIME NULL DEFAULT NULL AFTER `in_recents`");
    $pdo->prepare("INSERT INTO `{$prefix}meta` (k, v) VALUES ('pdf_schema_version', ?) ON DUPLICATE KEY UPDATE v = VALUES(v)")->execute([(string)PDF_SCHEMA_VERSION]);
}
