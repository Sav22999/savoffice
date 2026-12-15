<?php
/**
 * SavCompresser — its tables, next to the ones of SavSchedules (same prefix, "sch_cp_…"): the accounts are the users of
 * SavSchedules. Every statement is idempotent: the API creates the tables by itself the first time it answers.
 * The files are never here: they are compressed in the browser of the person, then downloaded or saved in SavDrive.
 *
 * cp_profiles   one per account that opened SavCompresser: its settings (the quality chosen last, where the results go…)
 *               and its running total, shown only to the account itself: how many files came out smaller (total_files),
 *               their sizes before (total_in) and after (total_out), since when it counts (total_since). Three numbers,
 *               not a list: emptying the history leaves them, the account can set them back to zero
 * cp_jobs       a compression of the account (the list of the history): the name, format and size of the file it came
 *               from and of the result, the kind (pdf, image, video, audio, document), the quality level (original, high,
 *               medium, low), whether the original was kept because the result was not smaller (kept = 1), where the
 *               result went (download, drive, both) and its file in SavDrive (drive_id), how long it took (ms)
 */

declare(strict_types=1);

function cp_schema_statements(string $p): array
{
    $e = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
    return [
        "CREATE TABLE IF NOT EXISTS `{$p}cp_profiles` (
            `user_id` INT UNSIGNED NOT NULL PRIMARY KEY,
            `prefs` TEXT NULL,
            `total_files` INT UNSIGNED NOT NULL DEFAULT 0,
            `total_in` BIGINT UNSIGNED NOT NULL DEFAULT 0,
            `total_out` BIGINT UNSIGNED NOT NULL DEFAULT 0,
            `total_since` DATETIME NULL,
            `created_at` DATETIME NOT NULL,
            CONSTRAINT `fk_{$p}cpp_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}cp_jobs` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `user_id` INT UNSIGNED NOT NULL,
            `kind` VARCHAR(12) CHARACTER SET ascii NOT NULL DEFAULT 'document',
            `level` VARCHAR(10) CHARACTER SET ascii NOT NULL DEFAULT 'medium',
            `src_name` VARCHAR(255) NOT NULL DEFAULT '',
            `src_fmt` VARCHAR(16) CHARACTER SET ascii NOT NULL DEFAULT '',
            `src_size` BIGINT UNSIGNED NOT NULL DEFAULT 0,
            `out_name` VARCHAR(255) NOT NULL DEFAULT '',
            `out_fmt` VARCHAR(16) CHARACTER SET ascii NOT NULL DEFAULT '',
            `out_size` BIGINT UNSIGNED NOT NULL DEFAULT 0,
            `kept` TINYINT(1) NOT NULL DEFAULT 0,
            `dest` VARCHAR(10) CHARACTER SET ascii NOT NULL DEFAULT 'download',
            `drive_id` VARCHAR(32) CHARACTER SET ascii NOT NULL DEFAULT '',
            `ms` INT UNSIGNED NOT NULL DEFAULT 0,
            `created_at` DATETIME NOT NULL,
            KEY `ix_user` (`user_id`, `created_at`),
            CONSTRAINT `fk_{$p}cpj_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
    ];
}

function install_cp_schema(PDO $pdo, string $prefix): void
{
    foreach (cp_schema_statements($prefix) as $sql) $pdo->exec($sql);
    // version 2: the running total, on the tables made by version 1, added only when missing (MySQL 5.7 has no
    // ADD COLUMN IF NOT EXISTS: the whole install failed there, and the API kept going without its tables)
    $has = $pdo->query("SHOW COLUMNS FROM `{$prefix}cp_profiles` LIKE 'total_files'")->fetch();
    if (!$has) $pdo->exec("ALTER TABLE `{$prefix}cp_profiles` ADD COLUMN `total_files` INT UNSIGNED NOT NULL DEFAULT 0 AFTER `prefs`,
        ADD COLUMN `total_in` BIGINT UNSIGNED NOT NULL DEFAULT 0 AFTER `total_files`,
        ADD COLUMN `total_out` BIGINT UNSIGNED NOT NULL DEFAULT 0 AFTER `total_in`,
        ADD COLUMN `total_since` DATETIME NULL AFTER `total_out`");
    $pdo->prepare("INSERT INTO `{$prefix}meta` (k, v) VALUES ('cp_schema_version', ?) ON DUPLICATE KEY UPDATE v = VALUES(v)")->execute([(string)CP_SCHEMA_VERSION]);
}
