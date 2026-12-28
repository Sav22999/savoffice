<?php
/**
 * SavForms — its tables, next to the ones of SavSchedules, SavCalendar and SavTasks (same prefix, "sch_form_…"): the
 * accounts are the users of SavSchedules. Every statement is idempotent: the API creates the tables by itself the first
 * time it answers.
 *
 * form_profiles   one per account that opened SavForms: its settings
 * form_forms      a form: title, description, the questions (content, JSON: see clean_questions() in lib/forms.php), its
 *                 look (theme, JSON), its settings (JSON), whether it takes answers (accepting), when it opens and closes
 *                 (opens_at, closes_at: UTC; tz: the zone they were chosen in), whether the deadline shows in SavCalendar
 *                 (in_calendar), how many answers it has (responses, kept with every answer) and when the owner last
 *                 looked at them (seen_at: the answers after it are "new"), deleted_at (when it went to the trash, NULL
 *                 when not in it: then only its owner sees it, in the Trash section; its link to answer says not found;
 *                 after TRASH_DAYS it goes for good with its answers)
 * form_responses  one set of answers: answers (JSON, by question id), the account that answered (only when the form asks
 *                 for it), the address given, the score of a quiz, a secret to change it later (edit_hash: SHA-256 of
 *                 the token given to who answered, when the form allows it) and the SHA-256 of the address that sent it
 *                 with a daily salt (only to slow down floods, never shown)
 *
 * Working together (version 3), as in SavDocuments:
 * form_forms      also rev (the revision of the form: one more at every change saved, see apply_form_ops() in
 *                 lib/collab.php), vers (JSON: the version of each question by its id, and of the parts of the form
 *                 "~title", "~descr", "~theme", "~settings"…: a change made on an older one is refused and merged by the
 *                 browser), link_role and link_key (the link for collaborators, apart from the link to answer: NULL =
 *                 only the people added; a secret key, so the link to answer never opens the editor)
 * form_shares     the people a form is shared with: their email (an account may come later), their role (viewer: sees the
 *                 form and its answers; commenter: also comments on it (version 4); editor: changes it and manages the
 *                 answers), until when they write
 *                 (write_until) and until when they have access (ends_at, ../../identity/share-plans.php)
 * form_share_plans the people whose access starts later (and the ones whose access ended: «Expired»)
 * form_invites    single-use links: whoever opens one first, signed in, gets its role
 * form_visits     per person and form: the star, when the answers were last looked at, the key of the link for
 *                 collaborators it was opened with (the access by link holds while the key is the same)
 * form_ops        the changes saved, by revision: what the others receive (forms.sync)
 * form_presence   who has the form open, and on which question
 *
 * Comments (version 4), as in SavPresentations:
 * form_comments   threads of the people who work on a form (never of who answers it): on a question (anchor: its id) or
 *                 on the whole form (''), with their replies (parent_id); resolved_at, edited_at. The role commenter fits
 *                 the VARCHAR(10) of form_shares, form_invites and link_role: no column changes
 */

declare(strict_types=1);

function form_schema_statements(string $p): array
{
    $e = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
    return [
        "CREATE TABLE IF NOT EXISTS `{$p}form_profiles` (
            `user_id` INT UNSIGNED NOT NULL PRIMARY KEY,
            `prefs` TEXT NULL,
            `created_at` DATETIME NOT NULL,
            CONSTRAINT `fk_{$p}formp_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}form_forms` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `fid` CHAR(10) CHARACTER SET ascii NOT NULL,
            `user_id` INT UNSIGNED NOT NULL,
            `title` VARCHAR(200) NOT NULL DEFAULT '',
            `descr` TEXT NULL,
            `content` MEDIUMTEXT NULL,
            `theme` MEDIUMTEXT NULL,
            `settings` TEXT NULL,
            `accepting` TINYINT(1) NOT NULL DEFAULT 1,
            `opens_at` DATETIME NULL,
            `closes_at` DATETIME NULL,
            `tz` VARCHAR(64) NOT NULL DEFAULT 'UTC',
            `in_calendar` TINYINT(1) NOT NULL DEFAULT 1,
            `responses` INT UNSIGNED NOT NULL DEFAULT 0,
            `last_response_at` DATETIME NULL,
            `seen_at` DATETIME NULL,
            `starred` TINYINT(1) NOT NULL DEFAULT 0,
            `archived` TINYINT(1) NOT NULL DEFAULT 0,
            `deleted_at` DATETIME NULL,
            `created_at` DATETIME NOT NULL,
            `updated_at` DATETIME NOT NULL,
            UNIQUE KEY `uq_fid` (`fid`),
            KEY `ix_user` (`user_id`, `updated_at`),
            KEY `ix_closes` (`closes_at`),
            CONSTRAINT `fk_{$p}formf_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}form_responses` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `rid` CHAR(10) CHARACTER SET ascii NOT NULL,
            `form_id` INT UNSIGNED NOT NULL,
            `user_id` INT UNSIGNED NULL,
            `name` VARCHAR(80) NOT NULL DEFAULT '',
            `email` VARCHAR(190) NOT NULL DEFAULT '',
            `answers` MEDIUMTEXT NULL,
            `score` DECIMAL(8,2) NULL,
            `max_score` DECIMAL(8,2) NULL,
            `seconds` INT UNSIGNED NULL,
            `edit_hash` CHAR(64) CHARACTER SET ascii NULL,
            `ip_hash` CHAR(64) CHARACTER SET ascii NOT NULL DEFAULT '',
            `created_at` DATETIME NOT NULL,
            `updated_at` DATETIME NOT NULL,
            UNIQUE KEY `uq_rid` (`rid`),
            KEY `ix_form` (`form_id`, `created_at`),
            KEY `ix_user` (`form_id`, `user_id`),
            KEY `ix_edit` (`edit_hash`),
            CONSTRAINT `fk_{$p}formr_form` FOREIGN KEY (`form_id`) REFERENCES `{$p}form_forms` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}formr_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE SET NULL
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}form_shares` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `form_id` INT UNSIGNED NOT NULL,
            `user_id` INT UNSIGNED NULL,
            `email` VARCHAR(190) NOT NULL,
            `role` VARCHAR(10) NOT NULL DEFAULT 'viewer',
            `write_until` DATETIME NULL,
            `ends_at` DATETIME NULL,
            `created_at` DATETIME NOT NULL,
            UNIQUE KEY `uq_form_email` (`form_id`, `email`),
            KEY `ix_user` (`user_id`),
            KEY `ix_email` (`email`),
            KEY `ix_ends` (`ends_at`),
            CONSTRAINT `fk_{$p}forms_form` FOREIGN KEY (`form_id`) REFERENCES `{$p}form_forms` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}forms_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}form_invites` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `form_id` INT UNSIGNED NOT NULL,
            `token_hash` CHAR(64) CHARACTER SET ascii NOT NULL,
            `role` VARCHAR(10) NOT NULL DEFAULT 'viewer',
            `label` VARCHAR(60) NULL,
            `created_at` DATETIME NOT NULL,
            `expires_at` DATETIME NOT NULL,
            `used_by` INT UNSIGNED NULL,
            `used_at` DATETIME NULL,
            UNIQUE KEY `uq_token` (`token_hash`),
            KEY `ix_form` (`form_id`),
            CONSTRAINT `fk_{$p}formi_form` FOREIGN KEY (`form_id`) REFERENCES `{$p}form_forms` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}formi_user` FOREIGN KEY (`used_by`) REFERENCES `{$p}users` (`id`) ON DELETE SET NULL
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}form_visits` (
            `user_id` INT UNSIGNED NOT NULL,
            `form_id` INT UNSIGNED NOT NULL,
            `link_key` CHAR(24) CHARACTER SET ascii NULL,
            `starred` TINYINT(1) NOT NULL DEFAULT 0,
            `seen_at` DATETIME NULL,
            `opened_at` DATETIME NULL,
            PRIMARY KEY (`user_id`, `form_id`),
            KEY `ix_form` (`form_id`),
            CONSTRAINT `fk_{$p}formv_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}formv_form` FOREIGN KEY (`form_id`) REFERENCES `{$p}form_forms` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}form_ops` (
            `form_id` INT UNSIGNED NOT NULL,
            `rev` INT UNSIGNED NOT NULL,
            `client` CHAR(12) CHARACTER SET ascii NOT NULL DEFAULT '',
            `user_id` INT UNSIGNED NULL,
            `ops` MEDIUMTEXT NOT NULL,
            `created_at` DATETIME NOT NULL,
            PRIMARY KEY (`form_id`, `rev`),
            CONSTRAINT `fk_{$p}formo_form` FOREIGN KEY (`form_id`) REFERENCES `{$p}form_forms` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}form_presence` (
            `form_id` INT UNSIGNED NOT NULL,
            `client` CHAR(12) CHARACTER SET ascii NOT NULL,
            `user_id` INT UNSIGNED NOT NULL,
            `item` VARCHAR(12) NOT NULL DEFAULT '',
            `seen_at` DATETIME NOT NULL,
            PRIMARY KEY (`form_id`, `client`),
            KEY `ix_seen` (`seen_at`),
            CONSTRAINT `fk_{$p}formpr_form` FOREIGN KEY (`form_id`) REFERENCES `{$p}form_forms` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}formpr_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        // version 4: the comments of the people who work on a form, on a question (anchor: its id; '' = the whole form)
        "CREATE TABLE IF NOT EXISTS `{$p}form_comments` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `form_id` INT UNSIGNED NOT NULL,
            `parent_id` INT UNSIGNED NULL,
            `user_id` INT UNSIGNED NOT NULL,
            `anchor` VARCHAR(24) NOT NULL DEFAULT '',
            `body` VARCHAR(2000) NOT NULL,
            `resolved_at` DATETIME NULL,
            `edited_at` DATETIME NULL,
            `created_at` DATETIME NOT NULL,
            KEY `ix_form` (`form_id`),
            CONSTRAINT `fk_{$p}formcm_form` FOREIGN KEY (`form_id`) REFERENCES `{$p}form_forms` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}formcm_parent` FOREIGN KEY (`parent_id`) REFERENCES `{$p}form_comments` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}formcm_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
    ];
}

function install_form_schema(PDO $pdo, string $prefix): void
{
    foreach (form_schema_statements($prefix) as $sql) $pdo->exec($sql);
    // version 2: the trash; a table made by version 1 gets the column (CREATE TABLE IF NOT EXISTS leaves it as it was),
    // every form out of the trash (NULL), so what was there stays as it was
    if (!$pdo->query("SHOW COLUMNS FROM `{$prefix}form_forms` LIKE 'deleted_at'")->fetch()) $pdo->exec("ALTER TABLE `{$prefix}form_forms` ADD `deleted_at` DATETIME NULL AFTER `archived`");
    // version 3: working together. The forms keep their questions as they are: every question and part starts at version 1
    // (missing in vers), the revision at 0; nobody else has access until the owner shares the form
    if (!$pdo->query("SHOW COLUMNS FROM `{$prefix}form_forms` LIKE 'rev'")->fetch()) {
        $pdo->exec("ALTER TABLE `{$prefix}form_forms` ADD `rev` INT UNSIGNED NOT NULL DEFAULT 0 AFTER `updated_at`, ADD `vers` MEDIUMTEXT NULL AFTER `rev`,
            ADD `link_role` VARCHAR(10) NULL AFTER `vers`, ADD `link_key` CHAR(24) CHARACTER SET ascii NULL AFTER `link_role`, ADD UNIQUE KEY `uq_link_key` (`link_key`)");
    }
    require_once dirname(__DIR__, 2) . '/identity/share-plans.php';
    share_plans_install($pdo, "{$prefix}form_share_plans", "{$prefix}form_shares");
    // version 5: the look holds the photo of the header (up to MAX_IMAGE_BYTES), too long for a TEXT
    if (stripos((string)($pdo->query("SHOW COLUMNS FROM `{$prefix}form_forms` LIKE 'theme'")->fetch(PDO::FETCH_ASSOC)['Type'] ?? ''), 'medium') === false) $pdo->exec("ALTER TABLE `{$prefix}form_forms` MODIFY `theme` MEDIUMTEXT NULL");
    $pdo->prepare("INSERT INTO `{$prefix}meta` (k, v) VALUES ('form_schema_version', ?) ON DUPLICATE KEY UPDATE v = VALUES(v)")->execute([(string)FORM_SCHEMA_VERSION]);
}
