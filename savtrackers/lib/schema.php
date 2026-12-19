<?php
/**
 * SavTrackers — its tables, next to the ones of SavSchedules (same prefix, "sch_tracker_…"): the accounts are the users of
 * SavSchedules. Every statement is idempotent: the API creates the tables by itself the first time it answers.
 *
 * tracker_profiles  one per account that opened SavTrackers: its settings (prefs: the look, the maps…)
 * tracker_trackers  a tracker: tkid (its address), owner_id, name, icon, color, template (the one it started from, or
 *                   ''), fields (JSON: its schema, lib/trackers.php clean_fields), settings (JSON: the view it opens on,
 *                   the order, the shopping list…), share_code (the read-only link of the whole tracker, NULL when not
 *                   shared), starred, position, deleted_at (when it went to the trash, NULL when not in it: then only its
 *                   owner sees it, in the Trash section; its read-only link answers not found; after TRASH_DAYS it goes for good)
 * tracker_items     an item of a tracker: iid (its address), title, data (JSON: the value of every field, by its key;
 *                   a section is a list of rows), starred, share_code (the read-only link of this item alone), deleted_at
 *                   (in the trash of its tracker since then: out of every list, count, map and statistic; for good after TRASH_DAYS)
 * tracker_photos    a photo of an item: re-encoded as JPEG without its metadata (lib/trackers.php), kept as a file in
 *                   the storage folder, <storage>/<2 letters>/<pid>.jpg. The data of the item names it where it is shown.
 *
 * Deleting an account takes its trackers with it (their rows by the foreign keys, their files first in auth.delete; the
 * files of an account deleted from another app of SavOffice are swept once a day: trk_sweep()).
 */

declare(strict_types=1);

function trk_schema_statements(string $p): array
{
    $e = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
    return [
        "CREATE TABLE IF NOT EXISTS `{$p}tracker_profiles` (
            `user_id` INT UNSIGNED NOT NULL PRIMARY KEY,
            `prefs` TEXT NULL,
            `created_at` DATETIME NOT NULL,
            CONSTRAINT `fk_{$p}tkpr_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}tracker_trackers` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `tkid` VARCHAR(16) CHARACTER SET ascii NOT NULL,
            `owner_id` INT UNSIGNED NOT NULL,
            `name` VARCHAR(120) NOT NULL,
            `icon` VARCHAR(40) CHARACTER SET ascii NOT NULL DEFAULT '',
            `color` CHAR(7) CHARACTER SET ascii NOT NULL DEFAULT '#a8284f',
            `template` VARCHAR(20) CHARACTER SET ascii NOT NULL DEFAULT '',
            `fields` MEDIUMTEXT NULL,
            `settings` MEDIUMTEXT NULL,
            `share_code` VARCHAR(24) CHARACTER SET ascii NULL,
            `starred` TINYINT(1) NOT NULL DEFAULT 0,
            `position` INT NOT NULL DEFAULT 0,
            `deleted_at` DATETIME NULL,
            `created_at` DATETIME NOT NULL,
            `updated_at` DATETIME NOT NULL,
            UNIQUE KEY `ux_tkid` (`tkid`),
            UNIQUE KEY `ux_share` (`share_code`),
            KEY `ix_owner` (`owner_id`, `position`),
            CONSTRAINT `fk_{$p}tktk_owner` FOREIGN KEY (`owner_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}tracker_items` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `iid` VARCHAR(16) CHARACTER SET ascii NOT NULL,
            `tracker_id` INT UNSIGNED NOT NULL,
            `title` VARCHAR(200) NOT NULL DEFAULT '',
            `data` MEDIUMTEXT NULL,
            `starred` TINYINT(1) NOT NULL DEFAULT 0,
            `share_code` VARCHAR(24) CHARACTER SET ascii NULL,
            `deleted_at` DATETIME NULL,
            `created_at` DATETIME NOT NULL,
            `updated_at` DATETIME NOT NULL,
            UNIQUE KEY `ux_iid` (`iid`),
            UNIQUE KEY `ux_share` (`share_code`),
            KEY `ix_tracker` (`tracker_id`, `updated_at`),
            CONSTRAINT `fk_{$p}tkit_tracker` FOREIGN KEY (`tracker_id`) REFERENCES `{$p}tracker_trackers` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}tracker_photos` (
            `pid` CHAR(32) CHARACTER SET ascii NOT NULL PRIMARY KEY,
            `tracker_id` INT UNSIGNED NOT NULL,
            `item_id` INT UNSIGNED NOT NULL,
            `width` INT UNSIGNED NOT NULL,
            `height` INT UNSIGNED NOT NULL,
            `bytes` INT UNSIGNED NOT NULL,
            `created_at` DATETIME NOT NULL,
            KEY `ix_item` (`item_id`),
            KEY `ix_tracker` (`tracker_id`),
            CONSTRAINT `fk_{$p}tkph_item` FOREIGN KEY (`item_id`) REFERENCES `{$p}tracker_items` (`id`) ON DELETE CASCADE
        ) $e",
    ];
}

function install_trk_schema(PDO $pdo, string $p): void
{
    foreach (trk_schema_statements($p) as $sql) $pdo->exec($sql);
    // version 2: the trash; tables made by version 1 get the column (CREATE TABLE IF NOT EXISTS leaves them as they were),
    // every row out of the trash (NULL), so what was there stays as it was
    if (!$pdo->query("SHOW COLUMNS FROM `{$p}tracker_trackers` LIKE 'deleted_at'")->fetch()) $pdo->exec("ALTER TABLE `{$p}tracker_trackers` ADD `deleted_at` DATETIME NULL AFTER `position`");
    if (!$pdo->query("SHOW COLUMNS FROM `{$p}tracker_items` LIKE 'deleted_at'")->fetch()) $pdo->exec("ALTER TABLE `{$p}tracker_items` ADD `deleted_at` DATETIME NULL AFTER `share_code`");
    $pdo->prepare("INSERT INTO `{$p}meta` (k, v) VALUES ('trk_schema_version', ?) ON DUPLICATE KEY UPDATE v = VALUES(v)")->execute([(string)TRK_SCHEMA_VERSION]);
}
