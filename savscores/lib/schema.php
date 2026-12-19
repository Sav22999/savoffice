<?php
/**
 * SavScores — its tables, next to the ones of SavSchedules (same prefix, "sch_sc_…"): the accounts are the users of
 * SavSchedules. Every statement is idempotent: the API creates the tables by itself the first time it answers.
 *
 * sc_profiles  one per account that opened the scores: its settings (zoom, palettes, theme…)
 * sc_scores    a score: its settings (title page words, parts, page), its items (a JSON array: the measures in order, then
 *              the lines between notes) and a small picture for the home. version grows at every save;
 *              trashed_at: in the trash (deleted for good after TRASH_DAYS by cron/cleanup.php)
 * sc_stars     the scores an account starred (Starred in the home)
 */

declare(strict_types=1);

function sc_schema_statements(string $p): array
{
    $e = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
    return [
        "CREATE TABLE IF NOT EXISTS `{$p}sc_profiles` (
            `user_id` INT UNSIGNED NOT NULL PRIMARY KEY,
            `prefs` TEXT NULL,
            `created_at` DATETIME NOT NULL,
            CONSTRAINT `fk_{$p}scp_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}sc_scores` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `sid` CHAR(10) CHARACTER SET ascii NOT NULL,
            `user_id` INT UNSIGNED NOT NULL,
            `title` VARCHAR(160) NOT NULL DEFAULT '',
            `settings` MEDIUMTEXT NULL,
            `items` LONGTEXT NULL,
            `thumb` MEDIUMTEXT NULL,
            `n_measures` INT UNSIGNED NOT NULL DEFAULT 0,
            `bytes` INT UNSIGNED NOT NULL DEFAULT 0,
            `version` INT UNSIGNED NOT NULL DEFAULT 1,
            `trashed_at` DATETIME NULL,
            `opened_at` DATETIME NULL,
            `created_at` DATETIME NOT NULL,
            `updated_at` DATETIME NOT NULL,
            UNIQUE KEY `uq_sid` (`sid`),
            KEY `ix_user` (`user_id`, `trashed_at`, `updated_at`),
            KEY `ix_trash` (`trashed_at`),
            CONSTRAINT `fk_{$p}scs_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}sc_stars` (
            `user_id` INT UNSIGNED NOT NULL,
            `score_id` INT UNSIGNED NOT NULL,
            `created_at` DATETIME NOT NULL,
            PRIMARY KEY (`user_id`, `score_id`),
            KEY `ix_score` (`score_id`),
            CONSTRAINT `fk_{$p}scst_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}scst_score` FOREIGN KEY (`score_id`) REFERENCES `{$p}sc_scores` (`id`) ON DELETE CASCADE
        ) $e",
    ];
}

function install_sc_schema(PDO $pdo, string $prefix): void
{
    foreach (sc_schema_statements($prefix) as $sql) $pdo->exec($sql);
    $pdo->prepare("INSERT INTO `{$prefix}meta` (k, v) VALUES ('sc_schema_version', ?) ON DUPLICATE KEY UPDATE v = VALUES(v)")->execute([(string)SC_SCHEMA_VERSION]);
}
