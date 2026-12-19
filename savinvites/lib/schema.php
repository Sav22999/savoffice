<?php
/**
 * SavInvites — its tables, next to the ones of SavSchedules, SavCalendar and SavForms (same prefix, "sch_inv_…"): the
 * accounts are the users of SavSchedules. Every statement is idempotent: the API creates the tables by itself the first
 * time it answers.
 *
 * inv_profiles  one per account that opened SavInvites: its settings
 * inv_events    an invitation: title, who invites (hosts), the text, when (starts_at, ends_at: UTC; tz: the zone they were
 *               chosen in), where (place, address, lat/lng when found on the map), the moments of the day (parts, JSON),
 *               its look (theme, JSON: kind, colours, font, picture, animation), its settings (JSON: answers, companions,
 *               places, questions, board, things to bring…), whether it is a draft, published or cancelled (status),
 *               whether it shows in SavCalendar (in_calendar), the counts of the answers (kept with every answer), the
 *               weather of the day (JSON, read from Open-Meteo by the server and kept a few hours) and when the owner last
 *               looked at the answers (seen_at: the answers after it are "new"); deleted_at: when it went to the trash (null: not
 *               in it). In the trash it is seen only by its owner, in the Trash section; after 30 days it goes for good
 * inv_guests    one answer: yes, maybe, no, or wait (the event was full and it waits for a place), who (name, email, the
 *               account when signed in), the adults and children with them, a note, the answers to the questions (JSON),
 *               a secret to change it later (edit_hash: SHA-256 of the token given to the guest) and the SHA-256 of the
 *               address that sent it with a daily salt (only to slow down floods, never shown). In the trash of the guests:
 *               answer = 'trash', the answer it had in was_answer and since when in deleted_at, so that every count, the
 *               waiting list, the emails and SavCalendar (which all go by the answer) leave it out; after 30 days it goes
 * inv_items     things to bring (or gifts): a label, how many are needed, a link, their place in the list
 * inv_claims    who brings what: a guest takes some of a thing
 * inv_posts     the board: news of the hosts (host = 1, also sent by email when asked) and messages of the guests
 */

declare(strict_types=1);

function inv_schema_statements(string $p): array
{
    $e = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
    return [
        "CREATE TABLE IF NOT EXISTS `{$p}inv_profiles` (
            `user_id` INT UNSIGNED NOT NULL PRIMARY KEY,
            `prefs` TEXT NULL,
            `created_at` DATETIME NOT NULL,
            CONSTRAINT `fk_{$p}invp_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}inv_events` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `eid` CHAR(10) CHARACTER SET ascii NOT NULL,
            `user_id` INT UNSIGNED NOT NULL,
            `title` VARCHAR(200) NOT NULL DEFAULT '',
            `hosts` VARCHAR(200) NOT NULL DEFAULT '',
            `descr` TEXT NULL,
            `starts_at` DATETIME NULL,
            `ends_at` DATETIME NULL,
            `tz` VARCHAR(64) NOT NULL DEFAULT 'UTC',
            `place` VARCHAR(200) NOT NULL DEFAULT '',
            `address` VARCHAR(400) NOT NULL DEFAULT '',
            `lat` DECIMAL(9,6) NULL,
            `lng` DECIMAL(9,6) NULL,
            `parts` TEXT NULL,
            `theme` MEDIUMTEXT NULL,
            `settings` TEXT NULL,
            `status` VARCHAR(10) CHARACTER SET ascii NOT NULL DEFAULT 'draft',
            `in_calendar` TINYINT(1) NOT NULL DEFAULT 1,
            `yes_n` INT UNSIGNED NOT NULL DEFAULT 0,
            `maybe_n` INT UNSIGNED NOT NULL DEFAULT 0,
            `no_n` INT UNSIGNED NOT NULL DEFAULT 0,
            `wait_n` INT UNSIGNED NOT NULL DEFAULT 0,
            `heads` INT UNSIGNED NOT NULL DEFAULT 0,
            `last_answer_at` DATETIME NULL,
            `weather` TEXT NULL,
            `seen_at` DATETIME NULL,
            `starred` TINYINT(1) NOT NULL DEFAULT 0,
            `archived` TINYINT(1) NOT NULL DEFAULT 0,
            `deleted_at` DATETIME NULL,
            `created_at` DATETIME NOT NULL,
            `updated_at` DATETIME NOT NULL,
            UNIQUE KEY `uq_eid` (`eid`),
            KEY `ix_user` (`user_id`, `updated_at`),
            KEY `ix_starts` (`starts_at`),
            CONSTRAINT `fk_{$p}inve_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}inv_guests` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `gid` CHAR(10) CHARACTER SET ascii NOT NULL,
            `event_id` INT UNSIGNED NOT NULL,
            `user_id` INT UNSIGNED NULL,
            `name` VARCHAR(80) NOT NULL DEFAULT '',
            `email` VARCHAR(190) NOT NULL DEFAULT '',
            `answer` VARCHAR(5) CHARACTER SET ascii NOT NULL DEFAULT 'yes',
            `adults` TINYINT UNSIGNED NOT NULL DEFAULT 0,
            `kids` TINYINT UNSIGNED NOT NULL DEFAULT 0,
            `note` TEXT NULL,
            `answers` TEXT NULL,
            `by_host` TINYINT(1) NOT NULL DEFAULT 0,
            `was_answer` VARCHAR(5) CHARACTER SET ascii NULL,
            `deleted_at` DATETIME NULL,
            `edit_hash` CHAR(64) CHARACTER SET ascii NULL,
            `ip_hash` CHAR(64) CHARACTER SET ascii NOT NULL DEFAULT '',
            `created_at` DATETIME NOT NULL,
            `updated_at` DATETIME NOT NULL,
            UNIQUE KEY `uq_gid` (`gid`),
            KEY `ix_event` (`event_id`, `created_at`),
            KEY `ix_user` (`event_id`, `user_id`),
            KEY `ix_edit` (`edit_hash`),
            CONSTRAINT `fk_{$p}invg_event` FOREIGN KEY (`event_id`) REFERENCES `{$p}inv_events` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}invg_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE SET NULL
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}inv_items` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `iid` CHAR(10) CHARACTER SET ascii NOT NULL,
            `event_id` INT UNSIGNED NOT NULL,
            `label` VARCHAR(200) NOT NULL DEFAULT '',
            `qty` SMALLINT UNSIGNED NOT NULL DEFAULT 1,
            `link` VARCHAR(500) NOT NULL DEFAULT '',
            `pos` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
            UNIQUE KEY `uq_iid` (`iid`),
            KEY `ix_event` (`event_id`, `pos`),
            CONSTRAINT `fk_{$p}invi_event` FOREIGN KEY (`event_id`) REFERENCES `{$p}inv_events` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}inv_claims` (
            `item_id` INT UNSIGNED NOT NULL,
            `guest_id` INT UNSIGNED NOT NULL,
            `qty` SMALLINT UNSIGNED NOT NULL DEFAULT 1,
            `created_at` DATETIME NOT NULL,
            PRIMARY KEY (`item_id`, `guest_id`),
            KEY `ix_guest` (`guest_id`),
            CONSTRAINT `fk_{$p}invc_item` FOREIGN KEY (`item_id`) REFERENCES `{$p}inv_items` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}invc_guest` FOREIGN KEY (`guest_id`) REFERENCES `{$p}inv_guests` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}inv_posts` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `pid` CHAR(10) CHARACTER SET ascii NOT NULL,
            `event_id` INT UNSIGNED NOT NULL,
            `guest_id` INT UNSIGNED NULL,
            `host` TINYINT(1) NOT NULL DEFAULT 0,
            `name` VARCHAR(80) NOT NULL DEFAULT '',
            `body` TEXT NULL,
            `mailed` INT UNSIGNED NOT NULL DEFAULT 0,
            `ip_hash` CHAR(64) CHARACTER SET ascii NOT NULL DEFAULT '',
            `created_at` DATETIME NOT NULL,
            UNIQUE KEY `uq_pid` (`pid`),
            KEY `ix_event` (`event_id`, `created_at`),
            CONSTRAINT `fk_{$p}invpo_event` FOREIGN KEY (`event_id`) REFERENCES `{$p}inv_events` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}invpo_guest` FOREIGN KEY (`guest_id`) REFERENCES `{$p}inv_guests` (`id`) ON DELETE SET NULL
        ) $e",
    ];
}

function install_inv_schema(PDO $pdo, string $prefix): void
{
    foreach (inv_schema_statements($prefix) as $sql) $pdo->exec($sql);
    // version 2: the trash; a table made by version 1 gets the column (CREATE TABLE IF NOT EXISTS leaves it as it was)
    if (!$pdo->query("SHOW COLUMNS FROM `{$prefix}inv_events` LIKE 'deleted_at'")->fetch()) $pdo->exec("ALTER TABLE `{$prefix}inv_events` ADD `deleted_at` DATETIME NULL AFTER `archived`");
    // version 3: the trash of the guests
    if (!$pdo->query("SHOW COLUMNS FROM `{$prefix}inv_guests` LIKE 'deleted_at'")->fetch()) $pdo->exec("ALTER TABLE `{$prefix}inv_guests` ADD `was_answer` VARCHAR(5) CHARACTER SET ascii NULL AFTER `by_host`, ADD `deleted_at` DATETIME NULL AFTER `was_answer`");
    $pdo->prepare("INSERT INTO `{$prefix}meta` (k, v) VALUES ('inv_schema_version', ?) ON DUPLICATE KEY UPDATE v = VALUES(v)")->execute([(string)INV_SCHEMA_VERSION]);
}
