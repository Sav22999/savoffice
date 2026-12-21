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
 * inv_shares    the co-hosts of an invitation (lib/collab.php): who (email, the account once it exists), the role (viewer,
 *               commenter, editor), writing until a time, the end of the access, and their own star, archive and last look at the answers
 * inv_share_plans  the co-hosts whose access starts later (../../identity/share-plans.php)
 * inv_invites   single-use links that make who opens them a co-host
 * inv_ops       the changes of the editors, one revision each (the others receive them), with inv_events.rev and .vers
 * inv_presence  who has the invitation open now
 * version 5, comments of the hosts (as SavDiagrams): the role commenter (inv_shares, inv_invites: role is a VARCHAR(10),
 *               nothing to change) and
 * inv_comments  threads of the owner and the co-hosts on a part of the invitation (anchor: e.g. 'when', 'parts:<id>',
 *               'questions:<id>', 'items:<id>', 'guests'; '' = the whole invitation), with their replies (parent_id). Only
 *               for the hosts: the guests never see them (the board, inv_posts, is theirs)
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
    // version 4: co-hosts and editing together (lib/collab.php); the invitations keep everything they had
    $p = $prefix;
    $e = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
    if (!$pdo->query("SHOW COLUMNS FROM `{$p}inv_events` LIKE 'rev'")->fetch()) $pdo->exec("ALTER TABLE `{$p}inv_events` ADD `rev` INT UNSIGNED NOT NULL DEFAULT 0 AFTER `deleted_at`, ADD `vers` TEXT NULL AFTER `rev`");
    $pdo->exec("CREATE TABLE IF NOT EXISTS `{$p}inv_shares` (
        `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        `event_id` INT UNSIGNED NOT NULL,
        `user_id` INT UNSIGNED NULL,
        `email` VARCHAR(190) NOT NULL,
        `role` VARCHAR(10) CHARACTER SET ascii NOT NULL DEFAULT 'viewer',
        `write_until` DATETIME NULL,
        `ends_at` DATETIME NULL,
        `starred` TINYINT(1) NOT NULL DEFAULT 0,
        `archived` TINYINT(1) NOT NULL DEFAULT 0,
        `seen_at` DATETIME NULL,
        `created_by` INT UNSIGNED NULL,
        `created_at` DATETIME NOT NULL,
        UNIQUE KEY `uq_event_email` (`event_id`, `email`),
        KEY `ix_user` (`user_id`),
        KEY `ix_ends` (`ends_at`),
        CONSTRAINT `fk_{$p}invs_event` FOREIGN KEY (`event_id`) REFERENCES `{$p}inv_events` (`id`) ON DELETE CASCADE,
        CONSTRAINT `fk_{$p}invs_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
    ) $e");
    $pdo->exec("CREATE TABLE IF NOT EXISTS `{$p}inv_invites` (
        `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        `event_id` INT UNSIGNED NOT NULL,
        `token_hash` CHAR(64) CHARACTER SET ascii NOT NULL,
        `role` VARCHAR(10) CHARACTER SET ascii NOT NULL DEFAULT 'viewer',
        `label` VARCHAR(60) NULL,
        `created_at` DATETIME NOT NULL,
        `expires_at` DATETIME NOT NULL,
        `used_by` INT UNSIGNED NULL,
        `used_at` DATETIME NULL,
        UNIQUE KEY `uq_token` (`token_hash`),
        KEY `ix_event` (`event_id`),
        CONSTRAINT `fk_{$p}invin_event` FOREIGN KEY (`event_id`) REFERENCES `{$p}inv_events` (`id`) ON DELETE CASCADE,
        CONSTRAINT `fk_{$p}invin_user` FOREIGN KEY (`used_by`) REFERENCES `{$p}users` (`id`) ON DELETE SET NULL
    ) $e");
    $pdo->exec("CREATE TABLE IF NOT EXISTS `{$p}inv_ops` (
        `event_id` INT UNSIGNED NOT NULL,
        `rev` INT UNSIGNED NOT NULL,
        `client` CHAR(12) CHARACTER SET ascii NOT NULL DEFAULT '',
        `user_id` INT UNSIGNED NULL,
        `ops` MEDIUMTEXT NOT NULL,
        `created_at` DATETIME NOT NULL,
        PRIMARY KEY (`event_id`, `rev`),
        CONSTRAINT `fk_{$p}invop_event` FOREIGN KEY (`event_id`) REFERENCES `{$p}inv_events` (`id`) ON DELETE CASCADE
    ) $e");
    $pdo->exec("CREATE TABLE IF NOT EXISTS `{$p}inv_presence` (
        `event_id` INT UNSIGNED NOT NULL,
        `client` CHAR(12) CHARACTER SET ascii NOT NULL,
        `user_id` INT UNSIGNED NOT NULL,
        `part` VARCHAR(20) CHARACTER SET ascii NOT NULL DEFAULT '',
        `seen_at` DATETIME NOT NULL,
        PRIMARY KEY (`event_id`, `client`),
        KEY `ix_seen` (`seen_at`),
        CONSTRAINT `fk_{$p}invpr_event` FOREIGN KEY (`event_id`) REFERENCES `{$p}inv_events` (`id`) ON DELETE CASCADE
    ) $e");
    // version 5: the comments of the hosts, threads on a part of the invitation with their replies
    $pdo->exec("CREATE TABLE IF NOT EXISTS `{$p}inv_comments` (
        `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        `event_id` INT UNSIGNED NOT NULL,
        `parent_id` INT UNSIGNED NULL,
        `user_id` INT UNSIGNED NOT NULL,
        `anchor` VARCHAR(24) CHARACTER SET ascii NOT NULL DEFAULT '',
        `body` VARCHAR(2000) NOT NULL,
        `resolved_at` DATETIME NULL,
        `edited_at` DATETIME NULL,
        `created_at` DATETIME NOT NULL,
        KEY `ix_event` (`event_id`),
        CONSTRAINT `fk_{$p}invcm_event` FOREIGN KEY (`event_id`) REFERENCES `{$p}inv_events` (`id`) ON DELETE CASCADE,
        CONSTRAINT `fk_{$p}invcm_parent` FOREIGN KEY (`parent_id`) REFERENCES `{$p}inv_comments` (`id`) ON DELETE CASCADE,
        CONSTRAINT `fk_{$p}invcm_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
    ) $e");
    require_once dirname(__DIR__, 2) . '/identity/share-plans.php';
    share_plans_install($pdo, $p . 'inv_share_plans', $p . 'inv_shares');
    $pdo->prepare("INSERT INTO `{$prefix}meta` (k, v) VALUES ('inv_schema_version', ?) ON DUPLICATE KEY UPDATE v = VALUES(v)")->execute([(string)INV_SCHEMA_VERSION]);
}
