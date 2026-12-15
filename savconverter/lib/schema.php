<?php
/**
 * SavConverter — its tables, next to the ones of SavSchedules (same prefix, "sch_cv_…"): the accounts are the users of
 * SavSchedules. Every statement is idempotent: the API creates the tables by itself the first time it answers.
 * The files are never here: they are converted in the browser of the person, then downloaded or saved in SavDrive.
 *
 * cv_profiles   one per account that opened SavConverter: its settings (the format chosen last for each kind of file,
 *               where the results go, the quality of videos and pictures…)
 * cv_jobs       a conversion of the account (the list of the home): the name and format of the file it came from, the
 *               format and name of the result, their sizes, the kind (document, picture, video, audio), where the result
 *               went (download, drive, both) and its file in SavDrive (drive_id), how long it took (ms)
 */

declare(strict_types=1);

function cv_schema_statements(string $p): array
{
    $e = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
    return [
        "CREATE TABLE IF NOT EXISTS `{$p}cv_profiles` (
            `user_id` INT UNSIGNED NOT NULL PRIMARY KEY,
            `prefs` TEXT NULL,
            `created_at` DATETIME NOT NULL,
            CONSTRAINT `fk_{$p}cvp_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}cv_jobs` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `user_id` INT UNSIGNED NOT NULL,
            `kind` VARCHAR(12) CHARACTER SET ascii NOT NULL DEFAULT 'document',
            `src_name` VARCHAR(255) NOT NULL DEFAULT '',
            `src_fmt` VARCHAR(16) CHARACTER SET ascii NOT NULL DEFAULT '',
            `src_size` BIGINT UNSIGNED NOT NULL DEFAULT 0,
            `out_name` VARCHAR(255) NOT NULL DEFAULT '',
            `out_fmt` VARCHAR(16) CHARACTER SET ascii NOT NULL DEFAULT '',
            `out_size` BIGINT UNSIGNED NOT NULL DEFAULT 0,
            `dest` VARCHAR(10) CHARACTER SET ascii NOT NULL DEFAULT 'download',
            `drive_id` VARCHAR(32) CHARACTER SET ascii NOT NULL DEFAULT '',
            `ms` INT UNSIGNED NOT NULL DEFAULT 0,
            `created_at` DATETIME NOT NULL,
            KEY `ix_user` (`user_id`, `created_at`),
            CONSTRAINT `fk_{$p}cvj_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
    ];
}

function install_cv_schema(PDO $pdo, string $prefix): void
{
    foreach (cv_schema_statements($prefix) as $sql) $pdo->exec($sql);
    $pdo->prepare("INSERT INTO `{$prefix}meta` (k, v) VALUES ('cv_schema_version', ?) ON DUPLICATE KEY UPDATE v = VALUES(v)")->execute([(string)CV_SCHEMA_VERSION]);
}
