<?php
/**
 * SavDiagrams — its tables, next to the ones of SavSchedules (same prefix, "sch_dg_…"): the accounts are the users of
 * SavSchedules. Every statement is idempotent: the API creates the tables by itself the first time it answers.
 *
 * dg_profiles  one per account that opened the diagrams: its settings (last shape, styles, theme…)
 * dg_diagrams  a diagram: its look (settings: background, grid…), its items (a JSON array, in the order they are drawn:
 *              shapes and connectors) and a small picture for the home. version grows at every save;
 *              trashed_at: in the trash (deleted for good after TRASH_DAYS by cron/cleanup.php)
 * dg_stars     the diagrams an account starred (Starred in the home), as the visits of SavDocuments
 * version 3, working together (as SavDocuments):
 * dg_diagrams  + visibility / link_role (anyone with the link), vers (the version of each item: {id: v}, 1 when missing),
 *              updated_by; version is the revision of the operations
 * dg_ops       the last operations of each diagram, read by the people who have it open (dg.sync)
 * dg_shares    people with access: an account, or an address that has no account yet; ends_at: the end of the access
 * dg_share_plans people whose access starts later (../../identity/share-plans.php)
 * dg_invites   single-use links: the first signed-in person who opens one gets access
 * dg_visits    when an account last opened a diagram of someone else, and where it was looking (view)
 * dg_presence  who has a diagram open now, and what they have selected
 * version 4, comments (as SavDocuments and SavPresentations): the role commenter (shares, invites, the link) and
 * dg_comments  threads on a shape or a connector (anchor: its id; '' = the whole diagram), with their replies (parent_id)
 */

declare(strict_types=1);

function dg_schema_statements(string $p): array
{
    $e = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
    return [
        "CREATE TABLE IF NOT EXISTS `{$p}dg_profiles` (
            `user_id` INT UNSIGNED NOT NULL PRIMARY KEY,
            `prefs` TEXT NULL,
            `created_at` DATETIME NOT NULL,
            CONSTRAINT `fk_{$p}dgp_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}dg_diagrams` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `did` CHAR(10) CHARACTER SET ascii NOT NULL,
            `user_id` INT UNSIGNED NOT NULL,
            `title` VARCHAR(160) NOT NULL DEFAULT '',
            `settings` TEXT NULL,
            `items` LONGTEXT NULL,
            `thumb` MEDIUMTEXT NULL,
            `n_items` INT UNSIGNED NOT NULL DEFAULT 0,
            `bytes` INT UNSIGNED NOT NULL DEFAULT 0,
            `version` INT UNSIGNED NOT NULL DEFAULT 1,
            `visibility` ENUM('private','link') NOT NULL DEFAULT 'private',
            `link_role` ENUM('viewer','commenter','editor') NOT NULL DEFAULT 'viewer',
            `vers` MEDIUMTEXT NULL,
            `updated_by` INT UNSIGNED NULL,
            `trashed_at` DATETIME NULL,
            `opened_at` DATETIME NULL,
            `created_at` DATETIME NOT NULL,
            `updated_at` DATETIME NOT NULL,
            UNIQUE KEY `uq_did` (`did`),
            KEY `ix_user` (`user_id`, `trashed_at`, `updated_at`),
            KEY `ix_trash` (`trashed_at`),
            CONSTRAINT `fk_{$p}dgd_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        // version 2: the stars, one row for each diagram an account starred
        "CREATE TABLE IF NOT EXISTS `{$p}dg_stars` (
            `user_id` INT UNSIGNED NOT NULL,
            `diagram_id` INT UNSIGNED NOT NULL,
            `created_at` DATETIME NOT NULL,
            PRIMARY KEY (`user_id`, `diagram_id`),
            KEY `ix_diagram` (`diagram_id`),
            CONSTRAINT `fk_{$p}dgs_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}dgs_diagram` FOREIGN KEY (`diagram_id`) REFERENCES `{$p}dg_diagrams` (`id`) ON DELETE CASCADE
        ) $e",
        // version 3: working together
        "CREATE TABLE IF NOT EXISTS `{$p}dg_ops` (
            `diagram_id` INT UNSIGNED NOT NULL,
            `rev` INT UNSIGNED NOT NULL,
            `client` CHAR(12) NOT NULL,
            `ops` MEDIUMTEXT NOT NULL,
            `created_at` DATETIME NOT NULL,
            PRIMARY KEY (`diagram_id`, `rev`),
            CONSTRAINT `fk_{$p}dgo_diagram` FOREIGN KEY (`diagram_id`) REFERENCES `{$p}dg_diagrams` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}dg_shares` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `diagram_id` INT UNSIGNED NOT NULL,
            `user_id` INT UNSIGNED NULL,
            `email` VARCHAR(190) NOT NULL,
            `role` ENUM('viewer','commenter','editor') NOT NULL DEFAULT 'viewer',
            `write_until` DATETIME NULL,
            `created_at` DATETIME NOT NULL,
            UNIQUE KEY `uq_diagram_email` (`diagram_id`, `email`),
            KEY `ix_user` (`user_id`),
            KEY `ix_email` (`email`),
            CONSTRAINT `fk_{$p}dgsh_diagram` FOREIGN KEY (`diagram_id`) REFERENCES `{$p}dg_diagrams` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}dgsh_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}dg_invites` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `diagram_id` INT UNSIGNED NOT NULL,
            `token_hash` CHAR(64) NOT NULL,
            `role` ENUM('viewer','commenter','editor') NOT NULL DEFAULT 'viewer',
            `label` VARCHAR(60) NULL,
            `created_at` DATETIME NOT NULL,
            `expires_at` DATETIME NOT NULL,
            `used_by` INT UNSIGNED NULL,
            `used_at` DATETIME NULL,
            UNIQUE KEY `uq_token` (`token_hash`),
            CONSTRAINT `fk_{$p}dgi_diagram` FOREIGN KEY (`diagram_id`) REFERENCES `{$p}dg_diagrams` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}dg_visits` (
            `user_id` INT UNSIGNED NOT NULL,
            `diagram_id` INT UNSIGNED NOT NULL,
            `opened_at` DATETIME NULL,
            `view` VARCHAR(200) NULL,
            PRIMARY KEY (`user_id`, `diagram_id`),
            KEY `ix_diagram` (`diagram_id`),
            CONSTRAINT `fk_{$p}dgv_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}dgv_diagram` FOREIGN KEY (`diagram_id`) REFERENCES `{$p}dg_diagrams` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}dg_presence` (
            `diagram_id` INT UNSIGNED NOT NULL,
            `client` CHAR(12) NOT NULL,
            `user_id` INT UNSIGNED NOT NULL,
            `sel` VARCHAR(700) NOT NULL DEFAULT '',
            `seen_at` DATETIME NOT NULL,
            PRIMARY KEY (`diagram_id`, `client`),
            KEY `ix_seen` (`seen_at`),
            CONSTRAINT `fk_{$p}dgpr_diagram` FOREIGN KEY (`diagram_id`) REFERENCES `{$p}dg_diagrams` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}dgpr_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        // version 4: the comments, threads on an item of the diagram (anchor: its id; '' = the whole diagram) with their replies
        "CREATE TABLE IF NOT EXISTS `{$p}dg_comments` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `diagram_id` INT UNSIGNED NOT NULL,
            `parent_id` INT UNSIGNED NULL,
            `user_id` INT UNSIGNED NOT NULL,
            `anchor` VARCHAR(24) NOT NULL DEFAULT '',
            `body` VARCHAR(2000) NOT NULL,
            `resolved_at` DATETIME NULL,
            `edited_at` DATETIME NULL,
            `created_at` DATETIME NOT NULL,
            KEY `ix_dgcm` (`diagram_id`),
            CONSTRAINT `fk_{$p}dgcm_diagram` FOREIGN KEY (`diagram_id`) REFERENCES `{$p}dg_diagrams` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}dgcm_parent` FOREIGN KEY (`parent_id`) REFERENCES `{$p}dg_comments` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}dgcm_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
    ];
}

function install_dg_schema(PDO $pdo, string $prefix): void
{
    // version 3: the columns of working together on the diagrams, before the tables that point to them
    $has = fn(string $col) => (bool)$pdo->query("SHOW COLUMNS FROM `{$prefix}dg_diagrams` LIKE '$col'")->fetch();
    $first = !$pdo->query("SHOW TABLES LIKE '{$prefix}dg_diagrams'")->fetch();
    foreach (dg_schema_statements($prefix) as $sql) $pdo->exec($sql);
    if (!$first && !$has('visibility')) try { $pdo->exec("ALTER TABLE `{$prefix}dg_diagrams` ADD COLUMN `visibility` ENUM('private','link') NOT NULL DEFAULT 'private' AFTER `version`,
        ADD COLUMN `link_role` ENUM('viewer','editor') NOT NULL DEFAULT 'viewer' AFTER `visibility`, ADD COLUMN `vers` MEDIUMTEXT NULL AFTER `items`, ADD COLUMN `updated_by` INT UNSIGNED NULL"); } catch (PDOException $e) {
        if (($e->errorInfo[1] ?? 0) !== 1060) throw $e; // another request added them in the meantime
    }
    // version 4, Comment: the tables made before it get the role too (the shares, the single-use links, the link)
    foreach (['dg_shares', 'dg_invites'] as $tb) $pdo->exec("ALTER TABLE `{$prefix}$tb` MODIFY `role` ENUM('viewer','commenter','editor') NOT NULL DEFAULT 'viewer'");
    $pdo->exec("ALTER TABLE `{$prefix}dg_diagrams` MODIFY `link_role` ENUM('viewer','commenter','editor') NOT NULL DEFAULT 'viewer'");
    // access on a schedule: the people still waiting for their start, and the end of an access (../../identity/share-plans.php)
    require_once dirname(__DIR__, 2) . '/identity/share-plans.php';
    share_plans_install($pdo, $prefix . 'dg_share_plans', $prefix . 'dg_shares', 'write_until');
    $pdo->prepare("INSERT INTO `{$prefix}meta` (k, v) VALUES ('dg_schema_version', ?) ON DUPLICATE KEY UPDATE v = VALUES(v)")->execute([(string)DG_SCHEMA_VERSION]);
}
