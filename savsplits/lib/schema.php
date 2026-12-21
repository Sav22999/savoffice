<?php
/**
 * SavSplits — its tables, next to the ones of SavSchedules (same prefix, "sch_split_…"): the accounts are the users of
 * SavSchedules. Every statement is idempotent: the API creates the tables by itself the first time it answers.
 *
 * split_profiles  one per account that opened SavSplits: its settings
 * split_groups    a group that shares expenses (a trip, a flat, a couple, a condominium…): its currency (every balance is
 *                 in it), its kind (the template it started from), the tables of shares (JSON [{id, name}]: the
 *                 thousandths of a condominium, or any other key), and its link: whoever has it opens the group without
 *                 an account, to look (view) or to add expenses too (edit). rev grows at every change.
 * split_members   a person of a group: a name, and the account joined to it (user_id, optional: an account sees the
 *                 groups it owns and those where it is a member). weight: the default share of the "by shares"
 *                 split; quotas: the share in each table (JSON {table id: number}); pay: how to pay them (an IBAN, a
 *                 PayPal.me link… written by the group); active = 0 once they left (kept for the history).
 * split_expenses  an expense (who paid, how it is split), a transfer (someone pays someone back) or an income (money the
 *                 group received, split like an expense). amount is in minor units of its currency (cents), rate turns
 *                 it into the currency of the group (base). payers {member: minor units of the expense}, split {mode,
 *                 parts, table}; paid and alloc are what each one paid and owes in minor units of the group, worked out
 *                 when it is saved, so that the balances are only sums: balance = Σ paid − Σ alloc (always 0 in total).
 *                 A repeated expense (repeat: week, month, quarter, year) makes its copies by itself when the group is
 *                 opened (repeat_next: the next day to make). Deleted ones stay 30 days (deleted_at), so they can come back.
 * split_log       what happened in a group, who did it and when (the last 3000 of each group)
 * split_rates     the rates of the European Central Bank (1 euro = rate), asked at most every 6 hours
 * split_stars     the groups an account starred (Starred in the home), for that account only, as the visits of SavDocuments
 * split_photos    the photos attached to an expense (a receipt, a bill): re-encoded as JPEG without their metadata, kept
 *                 as files in the storage folder (lib/photos.php) and served by their random id to whoever can open the
 *                 group. eid is NULL while the expense being written is not saved yet (forgotten ones go after a day)
 * split_here      who has a group open now, window by window (client): an account, a guest of the link as the person
 *                 they chose, or a guest just looking; on: the expense they are editing (the others see it). Kept for
 *                 the last hour; who asked in the last 20 seconds is "on the group".
 * Versions (5): every expense and every person has v, the group fv (its name, look, notes and tables): each grows at
 *                 every change, and a change sent with the version it was made on is refused when it is old (409 changed,
 *                 with what is there now): two people changing the same thing at once never overwrite each other unseen.
 * split_comments  (version 6) the comments of a group: threads on an expense (anchor: its eid; '' = the whole group), with
 *                 their replies (parent_id). The writer is a person of the group (member_id, kept NULL when the person
 *                 goes) and, when they wrote with their account, that account (user_id): a guest of the link writes as
 *                 one of the people without an account. name keeps the name they had, for a person no longer there.
 * split_budget    the light personal budget of an account (lib/budget.php): the currency of "My spending", a monthly cap
 *                 for some categories (JSON {category: minor units}), the keywords that give a category to the rows of a
 *                 bank statement (JSON [{k, c}]) and how the last CSV of the bank was read (columns, separators, dates).
 *                 Only the account sees it; it goes with the account.
 */

declare(strict_types=1);

function split_schema_statements(string $p): array
{
    $e = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
    return [
        "CREATE TABLE IF NOT EXISTS `{$p}split_profiles` (
            `user_id` INT UNSIGNED NOT NULL PRIMARY KEY,
            `prefs` TEXT NULL,
            `created_at` DATETIME NOT NULL,
            CONSTRAINT `fk_{$p}splitp_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}split_groups` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `gid` CHAR(10) CHARACTER SET ascii NOT NULL,
            `owner_id` INT UNSIGNED NOT NULL,
            `name` VARCHAR(80) NOT NULL,
            `kind` VARCHAR(12) CHARACTER SET ascii NOT NULL DEFAULT 'generic',
            `icon` VARCHAR(32) CHARACTER SET ascii NOT NULL DEFAULT '',
            `color` CHAR(7) CHARACTER SET ascii NOT NULL DEFAULT '#1a7f37',
            `currency` CHAR(3) CHARACTER SET ascii NOT NULL DEFAULT 'EUR',
            `notes` TEXT NULL,
            `tables` TEXT NULL,
            `link_code` CHAR(16) CHARACTER SET ascii NULL,
            `link_role` ENUM('view','edit') NOT NULL DEFAULT 'edit',
            `rev` INT UNSIGNED NOT NULL DEFAULT 1,
            `created_at` DATETIME NOT NULL,
            `updated_at` DATETIME NOT NULL,
            UNIQUE KEY `uq_gid` (`gid`),
            UNIQUE KEY `uq_link` (`link_code`),
            KEY `ix_owner` (`owner_id`),
            CONSTRAINT `fk_{$p}splitg_owner` FOREIGN KEY (`owner_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}split_members` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `mid` CHAR(10) CHARACTER SET ascii NOT NULL,
            `group_id` INT UNSIGNED NOT NULL,
            `name` VARCHAR(80) NOT NULL,
            `user_id` INT UNSIGNED NULL,
            `role` ENUM('editor','viewer') NOT NULL DEFAULT 'editor',
            `weight` DECIMAL(12,4) NOT NULL DEFAULT 1,
            `quotas` TEXT NULL,
            `pay` VARCHAR(300) NOT NULL DEFAULT '',
            `active` TINYINT(1) NOT NULL DEFAULT 1,
            `archived` TINYINT(1) NOT NULL DEFAULT 0,
            `position` SMALLINT NOT NULL DEFAULT 0,
            `created_at` DATETIME NOT NULL,
            UNIQUE KEY `uq_mid` (`mid`),
            KEY `ix_group` (`group_id`, `position`),
            KEY `ix_user` (`user_id`),
            CONSTRAINT `fk_{$p}splitm_group` FOREIGN KEY (`group_id`) REFERENCES `{$p}split_groups` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}splitm_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE SET NULL
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}split_expenses` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `eid` CHAR(10) CHARACTER SET ascii NOT NULL,
            `group_id` INT UNSIGNED NOT NULL,
            `kind` ENUM('expense','transfer','income') NOT NULL DEFAULT 'expense',
            `title` VARCHAR(120) NOT NULL DEFAULT '',
            `category` VARCHAR(24) CHARACTER SET ascii NOT NULL DEFAULT '',
            `day` DATE NOT NULL,
            `amount` BIGINT NOT NULL,
            `currency` CHAR(3) CHARACTER SET ascii NOT NULL,
            `rate` DECIMAL(24,10) NOT NULL DEFAULT 1,
            `base` BIGINT NOT NULL,
            `payers` TEXT NOT NULL,
            `split` TEXT NOT NULL,
            `paid` TEXT NOT NULL,
            `alloc` TEXT NOT NULL,
            `notes` TEXT NULL,
            `repeat_rule` VARCHAR(8) CHARACTER SET ascii NOT NULL DEFAULT '',
            `repeat_next` DATE NULL,
            `repeat_of` CHAR(10) CHARACTER SET ascii NULL,
            `created_by` VARCHAR(80) NOT NULL DEFAULT '',
            `created_at` DATETIME NOT NULL,
            `updated_at` DATETIME NOT NULL,
            `deleted_at` DATETIME NULL,
            UNIQUE KEY `uq_eid` (`eid`),
            KEY `ix_group` (`group_id`, `deleted_at`, `day`),
            KEY `ix_repeat` (`group_id`, `repeat_next`),
            CONSTRAINT `fk_{$p}splite_group` FOREIGN KEY (`group_id`) REFERENCES `{$p}split_groups` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}split_log` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `group_id` INT UNSIGNED NOT NULL,
            `who` VARCHAR(80) NOT NULL DEFAULT '',
            `user_id` INT UNSIGNED NULL,
            `action` VARCHAR(24) CHARACTER SET ascii NOT NULL,
            `ref` CHAR(10) CHARACTER SET ascii NULL,
            `info` TEXT NULL,
            `created_at` DATETIME NOT NULL,
            KEY `ix_group` (`group_id`, `id`),
            CONSTRAINT `fk_{$p}splitl_group` FOREIGN KEY (`group_id`) REFERENCES `{$p}split_groups` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}split_photos` (
            `pid` CHAR(32) CHARACTER SET ascii NOT NULL PRIMARY KEY,
            `group_id` INT UNSIGNED NOT NULL,
            `eid` CHAR(10) CHARACTER SET ascii NULL,
            `width` SMALLINT UNSIGNED NOT NULL,
            `height` SMALLINT UNSIGNED NOT NULL,
            `bytes` INT UNSIGNED NOT NULL,
            `position` TINYINT UNSIGNED NOT NULL DEFAULT 0,
            `created_at` DATETIME NOT NULL,
            KEY `ix_group` (`group_id`, `eid`),
            CONSTRAINT `fk_{$p}splitph_group` FOREIGN KEY (`group_id`) REFERENCES `{$p}split_groups` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}split_budget` (
            `user_id` INT UNSIGNED NOT NULL PRIMARY KEY,
            `currency` CHAR(3) CHARACTER SET ascii NOT NULL DEFAULT 'EUR',
            `caps` TEXT NULL,
            `rules` MEDIUMTEXT NULL,
            `csv` TEXT NULL,
            `updated_at` DATETIME NOT NULL,
            CONSTRAINT `fk_{$p}splitb_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        // version 4: the stars, one row for each group an account starred (its own, or one it is a member of)
        "CREATE TABLE IF NOT EXISTS `{$p}split_stars` (
            `user_id` INT UNSIGNED NOT NULL,
            `group_id` INT UNSIGNED NOT NULL,
            `created_at` DATETIME NOT NULL,
            PRIMARY KEY (`user_id`, `group_id`),
            KEY `ix_group` (`group_id`),
            CONSTRAINT `fk_{$p}splits_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}splits_group` FOREIGN KEY (`group_id`) REFERENCES `{$p}split_groups` (`id`) ON DELETE CASCADE
        ) $e",
        // version 5: who is on a group now (assets/group.js asks splits.poll every few seconds while it is open)
        "CREATE TABLE IF NOT EXISTS `{$p}split_here` (
            `group_id` INT UNSIGNED NOT NULL,
            `client` CHAR(16) CHARACTER SET ascii NOT NULL,
            `who` VARCHAR(24) CHARACTER SET ascii NOT NULL,
            `user_id` INT UNSIGNED NULL,
            `name` VARCHAR(80) NOT NULL DEFAULT '',
            `on_eid` CHAR(10) CHARACTER SET ascii NOT NULL DEFAULT '',
            `seen_at` DATETIME NOT NULL,
            PRIMARY KEY (`group_id`, `client`),
            KEY `ix_seen` (`group_id`, `seen_at`),
            CONSTRAINT `fk_{$p}splith_group` FOREIGN KEY (`group_id`) REFERENCES `{$p}split_groups` (`id`) ON DELETE CASCADE
        ) $e",
        // version 6: the comments (on an expense or on the whole group) and their replies
        "CREATE TABLE IF NOT EXISTS `{$p}split_comments` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `group_id` INT UNSIGNED NOT NULL,
            `parent_id` INT UNSIGNED NULL,
            `member_id` INT UNSIGNED NULL,
            `user_id` INT UNSIGNED NULL,
            `name` VARCHAR(80) NOT NULL DEFAULT '',
            `anchor` VARCHAR(24) CHARACTER SET ascii NOT NULL DEFAULT '',
            `body` VARCHAR(2000) NOT NULL,
            `resolved_at` DATETIME NULL,
            `edited_at` DATETIME NULL,
            `created_at` DATETIME NOT NULL,
            KEY `ix_group` (`group_id`),
            CONSTRAINT `fk_{$p}splitcm_group` FOREIGN KEY (`group_id`) REFERENCES `{$p}split_groups` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}splitcm_parent` FOREIGN KEY (`parent_id`) REFERENCES `{$p}split_comments` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}splitcm_member` FOREIGN KEY (`member_id`) REFERENCES `{$p}split_members` (`id`) ON DELETE SET NULL,
            CONSTRAINT `fk_{$p}splitcm_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE SET NULL
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}split_rates` (
            `currency` CHAR(3) CHARACTER SET ascii NOT NULL PRIMARY KEY,
            `rate` DECIMAL(24,10) NOT NULL,
            `day` DATE NULL,
            `asked_at` DATETIME NOT NULL
        ) $e",
    ];
}

function install_split_schema(PDO $pdo, string $prefix): void
{
    foreach (split_schema_statements($prefix) as $sql) $pdo->exec($sql);
    // version 5: the versions of expenses, people and the fields of a group (added only when missing: MySQL 5.7 has no
    // ADD COLUMN IF NOT EXISTS)
    foreach ([['split_expenses', 'v'], ['split_members', 'v'], ['split_groups', 'fv']] as [$tb, $col]) {
        if (!$pdo->query("SHOW COLUMNS FROM `{$prefix}{$tb}` LIKE '{$col}'")->fetch()) $pdo->exec("ALTER TABLE `{$prefix}{$tb}` ADD COLUMN `{$col}` INT UNSIGNED NOT NULL DEFAULT 1");
    }
    $pdo->prepare("INSERT INTO `{$prefix}meta` (k, v) VALUES ('split_schema_version', ?) ON DUPLICATE KEY UPDATE v = VALUES(v)")->execute([(string)SPLIT_SCHEMA_VERSION]);
}
