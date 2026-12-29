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
 *
 * The Catalogue (lib/catalog.php): scores everybody can find, play, download and copy, under CC0.
 * sc_pubs       a published score: a copy of a score of the account (settings, items, picture), frozen when it is published
 *               or published again; its own words (composer, era, genre, level, the name shown, the description) and its
 *               numbers (plays, copies, likes). score_id: the score it was published from (null once that one is deleted);
 *               origin: the published score it was copied from. status: active | suspended (by a master, with a note)
 * sc_likes      the published scores an account likes
 * sc_ext_likes  the scores of external sources (lib/external.php: their id, as L123 or Q456) an account likes
 * sc_cols       a collection of published scores of an account (private, or public: then in the Catalogue too);
 *               status: active | suspended (by a master, with a note)
 * sc_col_items  the scores of a collection, in order
 * sc_blocks     the authors an account does not want to see in the Catalogue (author_id), with the name they had then
 * sc_reports    (not made here) the reports of a published score or of a public collection: the shared moderation of
 *               SavOffice, ../../identity/moderation.php, which creates it the first time
 * sc_scores.origin  the published score a score was copied from (shown as «Based on» when it is published in its turn)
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
        "CREATE TABLE IF NOT EXISTS `{$p}sc_pubs` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `pid` CHAR(10) CHARACTER SET ascii NOT NULL,
            `user_id` INT UNSIGNED NOT NULL,
            `score_id` INT UNSIGNED NULL,
            `origin` INT UNSIGNED NULL,
            `title` VARCHAR(160) NOT NULL DEFAULT '',
            `composer` VARCHAR(120) NOT NULL DEFAULT '',
            `era` VARCHAR(40) NOT NULL DEFAULT '',
            `byname` VARCHAR(80) NOT NULL DEFAULT '',
            `kind` VARCHAR(8) NOT NULL DEFAULT 'own',
            `genre` VARCHAR(16) NOT NULL DEFAULT '',
            `level` TINYINT UNSIGNED NOT NULL DEFAULT 0,
            `about` TEXT NOT NULL,
            `ins` VARCHAR(400) NOT NULL DEFAULT '',
            `key_sig` TINYINT NOT NULL DEFAULT 0,
            `time_sig` VARCHAR(8) NOT NULL DEFAULT '',
            `settings` MEDIUMTEXT NULL,
            `items` LONGTEXT NULL,
            `thumb` MEDIUMTEXT NULL,
            `n_measures` INT UNSIGNED NOT NULL DEFAULT 0,
            `bytes` INT UNSIGNED NOT NULL DEFAULT 0,
            `plays` INT UNSIGNED NOT NULL DEFAULT 0,
            `copies` INT UNSIGNED NOT NULL DEFAULT 0,
            `likes` INT UNSIGNED NOT NULL DEFAULT 0,
            `status` VARCHAR(10) NOT NULL DEFAULT 'active',
            `note` VARCHAR(300) NOT NULL DEFAULT '',
            `published_at` DATETIME NOT NULL,
            `updated_at` DATETIME NOT NULL,
            UNIQUE KEY `uq_pid` (`pid`),
            UNIQUE KEY `uq_score` (`score_id`),
            KEY `ix_user` (`user_id`),
            KEY `ix_list` (`status`, `published_at`),
            KEY `ix_composer` (`status`, `composer`),
            CONSTRAINT `fk_{$p}scp2_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}scp2_score` FOREIGN KEY (`score_id`) REFERENCES `{$p}sc_scores` (`id`) ON DELETE SET NULL,
            CONSTRAINT `fk_{$p}scp2_origin` FOREIGN KEY (`origin`) REFERENCES `{$p}sc_pubs` (`id`) ON DELETE SET NULL
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}sc_likes` (
            `user_id` INT UNSIGNED NOT NULL,
            `pub_id` INT UNSIGNED NOT NULL,
            `created_at` DATETIME NOT NULL,
            PRIMARY KEY (`user_id`, `pub_id`),
            KEY `ix_pub` (`pub_id`),
            CONSTRAINT `fk_{$p}scl_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}scl_pub` FOREIGN KEY (`pub_id`) REFERENCES `{$p}sc_pubs` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}sc_ext_likes` (
            `user_id` INT UNSIGNED NOT NULL,
            `ext_id` VARCHAR(16) NOT NULL,
            `created_at` DATETIME NOT NULL,
            PRIMARY KEY (`user_id`, `ext_id`),
            CONSTRAINT `fk_{$p}scxl_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}sc_cols` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `cid` CHAR(10) CHARACTER SET ascii NOT NULL,
            `user_id` INT UNSIGNED NOT NULL,
            `title` VARCHAR(120) NOT NULL DEFAULT '',
            `about` VARCHAR(1000) NOT NULL DEFAULT '',
            `byname` VARCHAR(80) NOT NULL DEFAULT '',
            `public` TINYINT(1) NOT NULL DEFAULT 0,
            `status` VARCHAR(10) NOT NULL DEFAULT 'active',
            `note` VARCHAR(300) NOT NULL DEFAULT '',
            `created_at` DATETIME NOT NULL,
            `updated_at` DATETIME NOT NULL,
            UNIQUE KEY `uq_cid` (`cid`),
            KEY `ix_user` (`user_id`),
            KEY `ix_public` (`public`, `status`, `updated_at`),
            CONSTRAINT `fk_{$p}scc_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}sc_col_items` (
            `col_id` INT UNSIGNED NOT NULL,
            `pub_id` INT UNSIGNED NOT NULL,
            `pos` INT NOT NULL DEFAULT 0,
            `added_at` DATETIME NOT NULL,
            PRIMARY KEY (`col_id`, `pub_id`),
            KEY `ix_pub` (`pub_id`),
            CONSTRAINT `fk_{$p}scci_col` FOREIGN KEY (`col_id`) REFERENCES `{$p}sc_cols` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}scci_pub` FOREIGN KEY (`pub_id`) REFERENCES `{$p}sc_pubs` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}sc_blocks` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `user_id` INT UNSIGNED NOT NULL,
            `author_id` INT UNSIGNED NOT NULL,
            `byname` VARCHAR(80) NOT NULL DEFAULT '',
            `created_at` DATETIME NOT NULL,
            UNIQUE KEY `uq_author` (`user_id`, `author_id`),
            KEY `ix_author` (`author_id`),
            CONSTRAINT `fk_{$p}scb_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}scb_author` FOREIGN KEY (`author_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
    ];
}

/** A column added by a later version, only when it is not there yet (MySQL 5.7 has no ADD COLUMN IF NOT EXISTS). */
function sc_add_column(PDO $pdo, string $prefix, string $table, string $col, string $def): void
{
    $st = $pdo->prepare('SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?');
    $st->execute([$prefix . $table, $col]);
    if (!(int)$st->fetchColumn()) $pdo->exec("ALTER TABLE `{$prefix}{$table}` ADD COLUMN `$col` $def");
}

/**
 * 6: working together, as in SavDiagrams. sc_shares: people with access to a score (an account, or an address with no
 * account yet), Read only (viewer) or Write (editor), writing until a time; sc_share_plans: access on a schedule
 * (../../identity/share-plans.php, which also adds ends_at to sc_shares); sc_invites: single-use links; sc_presence: who
 * has a score open now.
 */
function sc_people_statements(string $p): array
{
    $e = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
    return [
        "CREATE TABLE IF NOT EXISTS `{$p}sc_shares` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `score_id` INT UNSIGNED NOT NULL,
            `user_id` INT UNSIGNED NULL,
            `email` VARCHAR(190) NOT NULL,
            `role` ENUM('viewer','commenter','editor') NOT NULL DEFAULT 'viewer',
            `write_until` DATETIME NULL,
            `opened_at` DATETIME NULL,
            `created_at` DATETIME NOT NULL,
            UNIQUE KEY `uq_score_email` (`score_id`, `email`),
            KEY `ix_user` (`user_id`),
            KEY `ix_email` (`email`),
            CONSTRAINT `fk_{$p}scsh_score` FOREIGN KEY (`score_id`) REFERENCES `{$p}sc_scores` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}scsh_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}sc_invites` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `score_id` INT UNSIGNED NOT NULL,
            `token_hash` CHAR(64) NOT NULL,
            `role` ENUM('viewer','commenter','editor') NOT NULL DEFAULT 'viewer',
            `label` VARCHAR(60) NULL,
            `created_at` DATETIME NOT NULL,
            `expires_at` DATETIME NOT NULL,
            `used_by` INT UNSIGNED NULL,
            `used_at` DATETIME NULL,
            UNIQUE KEY `uq_token` (`token_hash`),
            CONSTRAINT `fk_{$p}sci_score` FOREIGN KEY (`score_id`) REFERENCES `{$p}sc_scores` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}sc_presence` (
            `score_id` INT UNSIGNED NOT NULL,
            `client` CHAR(12) NOT NULL,
            `user_id` INT UNSIGNED NOT NULL,
            `mi` INT NOT NULL DEFAULT -1,
            `seen_at` DATETIME NOT NULL,
            PRIMARY KEY (`score_id`, `client`),
            KEY `ix_seen` (`seen_at`),
            CONSTRAINT `fk_{$p}scpr_score` FOREIGN KEY (`score_id`) REFERENCES `{$p}sc_scores` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}scpr_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        // the comments: threads on a measure (anchor: its id; '' = the whole score), with their replies (parent_id)
        "CREATE TABLE IF NOT EXISTS `{$p}sc_comments` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `score_id` INT UNSIGNED NOT NULL,
            `parent_id` INT UNSIGNED NULL,
            `user_id` INT UNSIGNED NOT NULL,
            `anchor` VARCHAR(24) NOT NULL DEFAULT '',
            `body` VARCHAR(2000) NOT NULL,
            `resolved_at` DATETIME NULL,
            `edited_at` DATETIME NULL,
            `created_at` DATETIME NOT NULL,
            KEY `ix_sccm` (`score_id`),
            CONSTRAINT `fk_{$p}sccm_score` FOREIGN KEY (`score_id`) REFERENCES `{$p}sc_scores` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}sccm_parent` FOREIGN KEY (`parent_id`) REFERENCES `{$p}sc_comments` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}sccm_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
    ];
}

function install_sc_schema(PDO $pdo, string $prefix): void
{
    foreach (sc_schema_statements($prefix) as $sql) $pdo->exec($sql);
    foreach (sc_people_statements($prefix) as $sql) $pdo->exec($sql);
    // Comment (schema 7): the tables made before it get the role too
    foreach (['sc_shares', 'sc_invites'] as $tb) $pdo->exec("ALTER TABLE `{$prefix}$tb` MODIFY `role` ENUM('viewer','commenter','editor') NOT NULL DEFAULT 'viewer'");
    require_once dirname(__DIR__, 2) . '/identity/share-plans.php';
    share_plans_install($pdo, $prefix . 'sc_share_plans', $prefix . 'sc_shares', 'write_until');
    sc_add_column($pdo, $prefix, 'sc_scores', 'origin', 'INT UNSIGNED NULL');
    // 5: a score anybody with its link may look at, play, download and copy (?s=<sid>): 'private' or 'link'
    sc_add_column($pdo, $prefix, 'sc_scores', 'visibility', "VARCHAR(8) NOT NULL DEFAULT 'private'");
    // 3: the description of a published score is a long text (the explanation of the piece), no longer 1000 letters
    $st = $pdo->prepare("SELECT DATA_TYPE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = 'about'");
    $st->execute([$prefix . 'sc_pubs']);
    if (strtolower((string)$st->fetchColumn()) === 'varchar') $pdo->exec("ALTER TABLE `{$prefix}sc_pubs` MODIFY `about` TEXT NOT NULL");
    $pdo->prepare("INSERT INTO `{$prefix}meta` (k, v) VALUES ('sc_schema_version', ?) ON DUPLICATE KEY UPDATE v = VALUES(v)")->execute([(string)SC_SCHEMA_VERSION]);
}
