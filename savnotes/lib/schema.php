<?php
/**
 * SavNotebooks — its tables, next to the ones of SavSchedules (same prefix, "sch_nb_…"): the accounts are the users of
 * SavSchedules. Every statement is idempotent: the API creates the tables by itself the first time it answers.
 *
 * nb_profiles   one per account that opened the notebooks: its settings (tools, colours, sizes, theme…)
 * nb_notebooks  a notebook: its look (settings: cover, size of the sheets, paper of new sheets…) and its sheets (a JSON
 *               array, in order: each sheet has its paper, its typed text and its items drawn by hand). version grows at
 *               every save; tags: ",one,two," (one tag is found with LIKE '%,tag,%'); trashed_at: in the trash (deleted for good after TRASH_DAYS by cron/cleanup.php)
 * nb_stars      the notebooks an account starred (Starred in the home), as the visits of SavDocuments
 */

declare(strict_types=1);

function nb_schema_statements(string $p): array
{
    $e = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
    return [
        "CREATE TABLE IF NOT EXISTS `{$p}nb_profiles` (
            `user_id` INT UNSIGNED NOT NULL PRIMARY KEY,
            `prefs` TEXT NULL,
            `created_at` DATETIME NOT NULL,
            CONSTRAINT `fk_{$p}nbp_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}nb_notebooks` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `nid` CHAR(10) CHARACTER SET ascii NOT NULL,
            `user_id` INT UNSIGNED NOT NULL,
            `title` VARCHAR(160) NOT NULL DEFAULT '',
            `settings` TEXT NULL,
            `sheets` LONGTEXT NULL,
            `n_sheets` INT UNSIGNED NOT NULL DEFAULT 0,
            `bytes` INT UNSIGNED NOT NULL DEFAULT 0,
            `version` INT UNSIGNED NOT NULL DEFAULT 1,
            `tags` VARCHAR(600) NOT NULL DEFAULT '',
            `trashed_at` DATETIME NULL,
            `opened_at` DATETIME NULL,
            `created_at` DATETIME NOT NULL,
            `updated_at` DATETIME NOT NULL,
            UNIQUE KEY `uq_nid` (`nid`),
            KEY `ix_user` (`user_id`, `trashed_at`, `updated_at`),
            KEY `ix_trash` (`trashed_at`),
            CONSTRAINT `fk_{$p}nbn_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        // version 3: the stars, one row for each notebook an account starred
        "CREATE TABLE IF NOT EXISTS `{$p}nb_stars` (
            `user_id` INT UNSIGNED NOT NULL,
            `notebook_id` INT UNSIGNED NOT NULL,
            `created_at` DATETIME NOT NULL,
            PRIMARY KEY (`user_id`, `notebook_id`),
            KEY `ix_notebook` (`notebook_id`),
            CONSTRAINT `fk_{$p}nbs_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}nbs_notebook` FOREIGN KEY (`notebook_id`) REFERENCES `{$p}nb_notebooks` (`id`) ON DELETE CASCADE
        ) $e",
    ];
}

/**
 * 4: working together, as in SavDiagrams and SavScores. nb_shares: people with access to a notebook (an account, or an
 * address with no account yet), Read only (viewer) or Write (editor), writing until a time; nb_share_plans: access on a
 * schedule (../../identity/share-plans.php, which also adds ends_at to nb_shares); nb_invites: single-use links;
 * nb_presence: who has a notebook open now, at which sheet.
 */
function nb_people_statements(string $p): array
{
    $e = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
    return [
        "CREATE TABLE IF NOT EXISTS `{$p}nb_shares` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `notebook_id` INT UNSIGNED NOT NULL,
            `user_id` INT UNSIGNED NULL,
            `email` VARCHAR(190) NOT NULL,
            `role` ENUM('viewer','commenter','editor') NOT NULL DEFAULT 'viewer',
            `write_until` DATETIME NULL,
            `opened_at` DATETIME NULL,
            `created_at` DATETIME NOT NULL,
            UNIQUE KEY `uq_notebook_email` (`notebook_id`, `email`),
            KEY `ix_user` (`user_id`),
            KEY `ix_email` (`email`),
            CONSTRAINT `fk_{$p}nbsh_notebook` FOREIGN KEY (`notebook_id`) REFERENCES `{$p}nb_notebooks` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}nbsh_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}nb_invites` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `notebook_id` INT UNSIGNED NOT NULL,
            `token_hash` CHAR(64) NOT NULL,
            `role` ENUM('viewer','commenter','editor') NOT NULL DEFAULT 'viewer',
            `label` VARCHAR(60) NULL,
            `created_at` DATETIME NOT NULL,
            `expires_at` DATETIME NOT NULL,
            `used_by` INT UNSIGNED NULL,
            `used_at` DATETIME NULL,
            UNIQUE KEY `uq_token` (`token_hash`),
            CONSTRAINT `fk_{$p}nbi_notebook` FOREIGN KEY (`notebook_id`) REFERENCES `{$p}nb_notebooks` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}nb_presence` (
            `notebook_id` INT UNSIGNED NOT NULL,
            `client` CHAR(12) NOT NULL,
            `user_id` INT UNSIGNED NOT NULL,
            `sheet` VARCHAR(24) NOT NULL DEFAULT '',
            `seen_at` DATETIME NOT NULL,
            PRIMARY KEY (`notebook_id`, `client`),
            KEY `ix_seen` (`seen_at`),
            CONSTRAINT `fk_{$p}nbpr_notebook` FOREIGN KEY (`notebook_id`) REFERENCES `{$p}nb_notebooks` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}nbpr_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        // the comments: threads on a sheet (anchor: its id; '' = the whole notebook), with their replies (parent_id)
        "CREATE TABLE IF NOT EXISTS `{$p}nb_comments` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `notebook_id` INT UNSIGNED NOT NULL,
            `parent_id` INT UNSIGNED NULL,
            `user_id` INT UNSIGNED NOT NULL,
            `anchor` VARCHAR(24) NOT NULL DEFAULT '',
            `body` VARCHAR(2000) NOT NULL,
            `resolved_at` DATETIME NULL,
            `edited_at` DATETIME NULL,
            `created_at` DATETIME NOT NULL,
            KEY `ix_nbcm` (`notebook_id`),
            CONSTRAINT `fk_{$p}nbcm_notebook` FOREIGN KEY (`notebook_id`) REFERENCES `{$p}nb_notebooks` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}nbcm_parent` FOREIGN KEY (`parent_id`) REFERENCES `{$p}nb_comments` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}nbcm_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
    ];
}

function install_nb_schema(PDO $pdo, string $prefix): void
{
    foreach (nb_schema_statements($prefix) as $sql) $pdo->exec($sql);
    foreach (nb_people_statements($prefix) as $sql) $pdo->exec($sql);
    // Comment (schema 5): the tables made before it get the role too
    foreach (['nb_shares', 'nb_invites'] as $tb) $pdo->exec("ALTER TABLE `{$prefix}$tb` MODIFY `role` ENUM('viewer','commenter','editor') NOT NULL DEFAULT 'viewer'");
    require_once dirname(__DIR__, 2) . '/identity/share-plans.php';
    share_plans_install($pdo, $prefix . 'nb_share_plans', $prefix . 'nb_shares', 'write_until');
    // version 2: the tags of the notebooks
    if (!$pdo->query("SHOW COLUMNS FROM `{$prefix}nb_notebooks` LIKE 'tags'")->fetch()) $pdo->exec("ALTER TABLE `{$prefix}nb_notebooks` ADD COLUMN `tags` VARCHAR(600) NOT NULL DEFAULT '' AFTER `version`");
    $pdo->prepare("INSERT INTO `{$prefix}meta` (k, v) VALUES ('nb_schema_version', ?) ON DUPLICATE KEY UPDATE v = VALUES(v)")->execute([(string)NB_SCHEMA_VERSION]);
}
