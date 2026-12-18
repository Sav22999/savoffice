<?php
/**
 * SavDiary — its tables, next to the ones of SavSchedules (same prefix, "sch_dy_…"): the accounts are the users of
 * SavSchedules. Every statement is idempotent: the API creates the tables by itself the first time it answers.
 *
 * dy_profiles   one per account that opened SavDiary: its settings (prefs, read only by the app) and proof, the SHA-256 of
 *               a value only the key of the diary gives (the browser derives it from the master key of the Vault of
 *               SavDrive): every change of the diary must send that value, so a stolen session alone cannot change,
 *               delete or replace a page
 * dy_items      one page of the diary: uid (made by the browser), data (the page, encrypted in the browser with
 *               AES-256-GCM: its day, text, mood, emotions, colour, body, energy, sleep, places, people, tags, weather,
 *               the list of its photos… nothing of it can be read here, not even the day), rev (raised at every change:
 *               a change made from an older copy is refused), trashed_at (in the trash since then; deleted for good after
 *               TRASH_DAYS, with its photos)
 * dy_photos     one photo of a page: uid (made by the browser), item_uid (the page it belongs to: a random name, nothing
 *               else), data and thumb (the picture and a small copy of it, each encrypted in the browser on its own),
 *               bytes (their size, for the space of the account). A photo whose page was never saved goes after a day.
 */

declare(strict_types=1);

function dy_schema_statements(string $p): array
{
    $e = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
    return [
        "CREATE TABLE IF NOT EXISTS `{$p}dy_profiles` (
            `user_id` INT UNSIGNED NOT NULL PRIMARY KEY,
            `prefs` TEXT NULL,
            `proof` CHAR(64) CHARACTER SET ascii NULL,
            `created_at` DATETIME NOT NULL,
            `updated_at` DATETIME NULL,
            CONSTRAINT `fk_{$p}dyp_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}dy_items` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `user_id` INT UNSIGNED NOT NULL,
            `uid` VARCHAR(24) CHARACTER SET ascii NOT NULL,
            `data` MEDIUMTEXT CHARACTER SET ascii NOT NULL,
            `rev` INT UNSIGNED NOT NULL DEFAULT 1,
            `created_at` DATETIME NOT NULL,
            `updated_at` DATETIME NOT NULL,
            `trashed_at` DATETIME NULL,
            UNIQUE KEY `ux_user_uid` (`user_id`, `uid`),
            CONSTRAINT `fk_{$p}dyi_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}dy_photos` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `user_id` INT UNSIGNED NOT NULL,
            `uid` VARCHAR(24) CHARACTER SET ascii NOT NULL,
            `item_uid` VARCHAR(24) CHARACTER SET ascii NOT NULL,
            `data` MEDIUMBLOB NOT NULL,
            `thumb` BLOB NOT NULL,
            `bytes` INT UNSIGNED NOT NULL,
            `created_at` DATETIME NOT NULL,
            UNIQUE KEY `ux_user_uid` (`user_id`, `uid`),
            KEY `ix_user_item` (`user_id`, `item_uid`),
            CONSTRAINT `fk_{$p}dyf_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
    ];
}

function install_dy_schema(PDO $pdo, string $prefix): void
{
    foreach (dy_schema_statements($prefix) as $sql) $pdo->exec($sql);
    $pdo->prepare("INSERT INTO `{$prefix}meta` (k, v) VALUES ('dy_schema_version', ?) ON DUPLICATE KEY UPDATE v = VALUES(v)")->execute([(string)DY_SCHEMA_VERSION]);
}
