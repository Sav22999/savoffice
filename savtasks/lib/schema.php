<?php
/**
 * SavTasks — its tables, next to the ones of SavSchedules and SavCalendar (same prefix, "sch_task_…"): the accounts are the
 * users of SavSchedules. Every statement is idempotent: the API creates the tables by itself the first time it answers.
 *
 * task_profiles  one per account that opened SavTasks: its settings
 * task_lists     a list of its own: shown as a list, as a board (kanban), as a Gantt chart (start → due on a timeline) or as a
 *                table; or a list of habits (view habits: things to do on some days, each day ticked on its own) columns: the columns of the board, as JSON
 *                [{id, name, done}] (a column marked done ticks the tasks moved into it). The first list of an account
 *                is its inbox (inbox = 1), which cannot be deleted. deleted_at: in the trash since then (NULL when not
 *                in it), with all its tasks, which come back with it; after TRASH_DAYS it goes for good with them
 * task_items     a task: title, notes, a checklist (subtasks, JSON), priority, star, labels (JSON), its column on the
 *                board, a start day (start_date, optional: the bar of the Gantt goes from it to the due day), a due day
 *                with an optional wall-clock time in a time zone (due_at: the same moment in UTC, for
 *                the reminders and the calendar), a reminder (remind_at, UTC; reminded_at once the email went), a
 *                repetition (rrule, RFC 5545 subset: when it is ticked the next one is planned), and the links made
 *                by the actions with the other apps: an event of SavCalendar (cal_eid) and a schedule of SavSchedules
 *                (sch_pid). A habit keeps the days it was done in log (JSON, the last 400) and its days in rrule.
 *                deleted_at: in the trash since then (out of every list, count, reminder and SavCalendar; it can be
 *                neither ticked nor repeated); after TRASH_DAYS it goes for good, its subtasks (the checklist) with it
 * task_time      the time tracked: a timer (running = 1, from start_at; one at most per account) or a span of work
 *                written by hand (a day, from–to or only a length in seconds), with a note and whether it is billable.
 *                It belongs to a task (task_id) and so to its list, or only to a list (list_id): a list is the project
 *                or the client, with its hourly rate (task_lists.rate, optional). The title of the task is kept, so
 *                the time stays readable once the task is deleted
 * task_shares    the people a list is shared with (by email; user_id once they have an account), with a role (viewer,
 *                commenter, editor), an end of the writing (write_until) and an end of the access (ends_at); task_share_plans the
 *                ones whose access starts later (../../identity/share-plans.php); task_invites the single-use links
 * task_visits    the lists of others opened by their link (anyone with the link), so they stay in the app of who opened them
 * task_changes   what changed in a list, by revision (task_lists.rev): the tasks changed (tid) or the list itself (''), so
 *                every person on the list gets the changes of the others (tasks.sync); a task has its version (ver),
 *                raised at every change of it, and the revision of the list at its last change (rev)
 * task_presence  who has a list open (and which task), seen in the last seconds
 * task_comments  the comments on a list with other people: threads on one of its tasks (anchor: its tid) or on the whole
 *                list (''), with their replies (parent_id), resolved or not
 */

declare(strict_types=1);

function task_schema_statements(string $p): array
{
    $e = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
    return [
        "CREATE TABLE IF NOT EXISTS `{$p}task_profiles` (
            `user_id` INT UNSIGNED NOT NULL PRIMARY KEY,
            `prefs` TEXT NULL,
            `created_at` DATETIME NOT NULL,
            CONSTRAINT `fk_{$p}taskp_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}task_lists` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `lid` CHAR(10) CHARACTER SET ascii NOT NULL,
            `user_id` INT UNSIGNED NOT NULL,
            `name` VARCHAR(120) NOT NULL,
            `color` CHAR(7) CHARACTER SET ascii NOT NULL DEFAULT '#6f4321',
            `icon` VARCHAR(32) CHARACTER SET ascii NOT NULL DEFAULT '',
            `view` ENUM('list','board','gantt','table','habits') NOT NULL DEFAULT 'list',
            `columns` TEXT NULL,
            `inbox` TINYINT(1) NOT NULL DEFAULT 0,
            `archived` TINYINT(1) NOT NULL DEFAULT 0,
            `position` SMALLINT NOT NULL DEFAULT 0,
            `rate` DECIMAL(10,2) NULL,
            `deleted_at` DATETIME NULL,
            `created_at` DATETIME NOT NULL,
            `updated_at` DATETIME NOT NULL,
            UNIQUE KEY `uq_lid` (`lid`),
            KEY `ix_user` (`user_id`, `position`),
            CONSTRAINT `fk_{$p}taskl_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}task_items` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `tid` CHAR(10) CHARACTER SET ascii NOT NULL,
            `list_id` INT UNSIGNED NOT NULL,
            `title` VARCHAR(255) NOT NULL DEFAULT '',
            `notes` TEXT NULL,
            `checklist` TEXT NULL,
            `tags` VARCHAR(600) NOT NULL DEFAULT '',
            `priority` TINYINT UNSIGNED NOT NULL DEFAULT 0,
            `starred` TINYINT(1) NOT NULL DEFAULT 0,
            `col` VARCHAR(12) CHARACTER SET ascii NOT NULL DEFAULT '',
            `position` INT NOT NULL DEFAULT 0,
            `start_date` DATE NULL,
            `due_date` DATE NULL,
            `due_time` TIME NULL,
            `due_at` DATETIME NULL,
            `tz` VARCHAR(64) NOT NULL DEFAULT 'UTC',
            `remind_at` DATETIME NULL,
            `reminded_at` DATETIME NULL,
            `rrule` VARCHAR(200) NOT NULL DEFAULT '',
            `log` TEXT NULL,
            `done_at` DATETIME NULL,
            `cal_eid` CHAR(10) CHARACTER SET ascii NULL,
            `sch_pid` CHAR(12) CHARACTER SET ascii NULL,
            `deleted_at` DATETIME NULL,
            `created_at` DATETIME NOT NULL,
            `updated_at` DATETIME NOT NULL,
            UNIQUE KEY `uq_tid` (`tid`),
            KEY `ix_list` (`list_id`, `done_at`, `position`),
            KEY `ix_due` (`due_date`),
            KEY `ix_remind` (`remind_at`, `reminded_at`),
            CONSTRAINT `fk_{$p}taski_list` FOREIGN KEY (`list_id`) REFERENCES `{$p}task_lists` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}task_time` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `eid` CHAR(10) CHARACTER SET ascii NOT NULL,
            `user_id` INT UNSIGNED NOT NULL,
            `list_id` INT UNSIGNED NULL,
            `task_id` INT UNSIGNED NULL,
            `title` VARCHAR(255) NOT NULL DEFAULT '',
            `note` VARCHAR(500) NOT NULL DEFAULT '',
            `day` DATE NOT NULL,
            `start_at` DATETIME NULL,
            `end_at` DATETIME NULL,
            `seconds` INT UNSIGNED NOT NULL DEFAULT 0,
            `running` TINYINT(1) NOT NULL DEFAULT 0,
            `billable` TINYINT(1) NOT NULL DEFAULT 0,
            `tz` VARCHAR(64) NOT NULL DEFAULT 'UTC',
            `created_at` DATETIME NOT NULL,
            `updated_at` DATETIME NOT NULL,
            UNIQUE KEY `uq_eid` (`eid`),
            KEY `ix_user_day` (`user_id`, `day`),
            KEY `ix_running` (`user_id`, `running`),
            KEY `ix_task` (`task_id`),
            CONSTRAINT `fk_{$p}taskt_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}taskt_list` FOREIGN KEY (`list_id`) REFERENCES `{$p}task_lists` (`id`) ON DELETE SET NULL,
            CONSTRAINT `fk_{$p}taskt_task` FOREIGN KEY (`task_id`) REFERENCES `{$p}task_items` (`id`) ON DELETE SET NULL
        ) $e",
    ];
}

function install_task_schema(PDO $pdo, string $prefix): void
{
    foreach (task_schema_statements($prefix) as $sql) $pdo->exec($sql);
    // version 2, on tables made by version 1: the start day and the Gantt view
    $has = (int)$pdo->query("SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = '{$prefix}task_items' AND COLUMN_NAME = 'start_date'")->fetchColumn();
    if (!$has) $pdo->exec("ALTER TABLE `{$prefix}task_items` ADD COLUMN `start_date` DATE NULL AFTER `position`");
    // version 3: the table, the habits and the days they were done
    $has = (int)$pdo->query("SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = '{$prefix}task_items' AND COLUMN_NAME = 'log'")->fetchColumn();
    if (!$has) $pdo->exec("ALTER TABLE `{$prefix}task_items` ADD COLUMN `log` TEXT NULL AFTER `rrule`");
    $pdo->exec("ALTER TABLE `{$prefix}task_lists` MODIFY `view` ENUM('list','board','gantt','table','habits') NOT NULL DEFAULT 'list'");
    // version 4: the time tracked (its table is made above) and the hourly rate of a list (the project or the client)
    $has = (int)$pdo->query("SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = '{$prefix}task_lists' AND COLUMN_NAME = 'rate'")->fetchColumn();
    if (!$has) $pdo->exec("ALTER TABLE `{$prefix}task_lists` ADD COLUMN `rate` DECIMAL(10,2) NULL AFTER `position`");
    // version 5: the trash (every list and task out of it: NULL, so what was there stays as it was), and the inbox in the
    // brown of SavTasks: only the inboxes still on the old default teal change, a colour chosen on purpose stays
    if (!$pdo->query("SHOW COLUMNS FROM `{$prefix}task_lists` LIKE 'deleted_at'")->fetch()) $pdo->exec("ALTER TABLE `{$prefix}task_lists` ADD `deleted_at` DATETIME NULL AFTER `rate`");
    if (!$pdo->query("SHOW COLUMNS FROM `{$prefix}task_items` LIKE 'deleted_at'")->fetch()) $pdo->exec("ALTER TABLE `{$prefix}task_items` ADD `deleted_at` DATETIME NULL AFTER `sch_pid`");
    $pdo->exec("ALTER TABLE `{$prefix}task_lists` ALTER `color` SET DEFAULT '#6f4321'");
    $pdo->exec("UPDATE `{$prefix}task_lists` SET color = '#6f4321' WHERE inbox = 1 AND color = '#0b7a87'");
    // version 6: lists shared with people (task_shares, task_share_plans, task_invites, task_visits) and edited together
    // (a revision per list, a version per task and per list, the log of what changed, who is looking at a list)
    $e = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
    if (!$pdo->query("SHOW COLUMNS FROM `{$prefix}task_lists` LIKE 'rev'")->fetch()) $pdo->exec("ALTER TABLE `{$prefix}task_lists` ADD `visibility` ENUM('private','link') NOT NULL DEFAULT 'private' AFTER `rate`,
        ADD `link_role` VARCHAR(10) CHARACTER SET ascii NOT NULL DEFAULT 'viewer' AFTER `visibility`, ADD `rev` INT UNSIGNED NOT NULL DEFAULT 0 AFTER `link_role`, ADD `ver` INT UNSIGNED NOT NULL DEFAULT 1 AFTER `rev`");
    if (!$pdo->query("SHOW COLUMNS FROM `{$prefix}task_items` LIKE 'ver'")->fetch()) $pdo->exec("ALTER TABLE `{$prefix}task_items` ADD `ver` INT UNSIGNED NOT NULL DEFAULT 1 AFTER `deleted_at`,
        ADD `rev` INT UNSIGNED NOT NULL DEFAULT 0 AFTER `ver`, ADD `assignee_id` INT UNSIGNED NULL AFTER `rev`, ADD `created_by` INT UNSIGNED NULL AFTER `assignee_id`, ADD `updated_by` INT UNSIGNED NULL AFTER `created_by`, ADD KEY `ix_assignee` (`assignee_id`)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS `{$prefix}task_shares` (
        `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        `list_id` INT UNSIGNED NOT NULL,
        `user_id` INT UNSIGNED NULL,
        `email` VARCHAR(190) NOT NULL,
        `role` VARCHAR(10) CHARACTER SET ascii NOT NULL DEFAULT 'viewer',
        `write_until` DATETIME NULL,
        `ends_at` DATETIME NULL,
        `created_at` DATETIME NOT NULL,
        UNIQUE KEY `uq_list_email` (`list_id`, `email`),
        KEY `ix_user` (`user_id`),
        KEY `ix_ends` (`ends_at`),
        CONSTRAINT `fk_{$prefix}tasks_list` FOREIGN KEY (`list_id`) REFERENCES `{$prefix}task_lists` (`id`) ON DELETE CASCADE
    ) $e");
    require_once dirname(__DIR__, 2) . '/identity/share-plans.php';
    share_plans_install($pdo, $prefix . 'task_share_plans', $prefix . 'task_shares');
    $pdo->exec("CREATE TABLE IF NOT EXISTS `{$prefix}task_invites` (
        `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        `list_id` INT UNSIGNED NOT NULL,
        `token_hash` CHAR(64) CHARACTER SET ascii NOT NULL,
        `role` VARCHAR(10) CHARACTER SET ascii NOT NULL DEFAULT 'viewer',
        `label` VARCHAR(60) NULL,
        `created_at` DATETIME NOT NULL,
        `expires_at` DATETIME NOT NULL,
        `used_by` INT UNSIGNED NULL,
        `used_at` DATETIME NULL,
        UNIQUE KEY `uq_token` (`token_hash`),
        CONSTRAINT `fk_{$prefix}taskv_list` FOREIGN KEY (`list_id`) REFERENCES `{$prefix}task_lists` (`id`) ON DELETE CASCADE
    ) $e");
    $pdo->exec("CREATE TABLE IF NOT EXISTS `{$prefix}task_visits` (
        `user_id` INT UNSIGNED NOT NULL,
        `list_id` INT UNSIGNED NOT NULL,
        `opened_at` DATETIME NOT NULL,
        PRIMARY KEY (`user_id`, `list_id`),
        CONSTRAINT `fk_{$prefix}taskvi_list` FOREIGN KEY (`list_id`) REFERENCES `{$prefix}task_lists` (`id`) ON DELETE CASCADE,
        CONSTRAINT `fk_{$prefix}taskvi_user` FOREIGN KEY (`user_id`) REFERENCES `{$prefix}users` (`id`) ON DELETE CASCADE
    ) $e");
    $pdo->exec("CREATE TABLE IF NOT EXISTS `{$prefix}task_changes` (
        `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        `list_id` INT UNSIGNED NOT NULL,
        `rev` INT UNSIGNED NOT NULL,
        `tid` VARCHAR(10) CHARACTER SET ascii NOT NULL DEFAULT '',
        `by_id` INT UNSIGNED NULL,
        `created_at` DATETIME NOT NULL,
        KEY `ix_list_rev` (`list_id`, `rev`),
        CONSTRAINT `fk_{$prefix}taskc_list` FOREIGN KEY (`list_id`) REFERENCES `{$prefix}task_lists` (`id`) ON DELETE CASCADE
    ) $e");
    $pdo->exec("CREATE TABLE IF NOT EXISTS `{$prefix}task_presence` (
        `list_id` INT UNSIGNED NOT NULL,
        `client` CHAR(16) CHARACTER SET ascii NOT NULL,
        `user_id` INT UNSIGNED NOT NULL,
        `tid` VARCHAR(10) CHARACTER SET ascii NOT NULL DEFAULT '',
        `seen_at` DATETIME NOT NULL,
        PRIMARY KEY (`list_id`, `client`),
        KEY `ix_seen` (`seen_at`)
    ) $e");
    // version 7: the comments on a shared list (on one of its tasks: anchor = its tid; '' = the whole list), with their
    // replies (parent_id); the role commenter fits the role columns above (VARCHAR) as it is
    $pdo->exec("CREATE TABLE IF NOT EXISTS `{$prefix}task_comments` (
        `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        `list_id` INT UNSIGNED NOT NULL,
        `parent_id` INT UNSIGNED NULL,
        `user_id` INT UNSIGNED NOT NULL,
        `anchor` VARCHAR(24) CHARACTER SET ascii NOT NULL DEFAULT '',
        `body` VARCHAR(2000) NOT NULL,
        `resolved_at` DATETIME NULL,
        `edited_at` DATETIME NULL,
        `created_at` DATETIME NOT NULL,
        KEY `ix_list` (`list_id`),
        CONSTRAINT `fk_{$prefix}taskcm_list` FOREIGN KEY (`list_id`) REFERENCES `{$prefix}task_lists` (`id`) ON DELETE CASCADE,
        CONSTRAINT `fk_{$prefix}taskcm_parent` FOREIGN KEY (`parent_id`) REFERENCES `{$prefix}task_comments` (`id`) ON DELETE CASCADE,
        CONSTRAINT `fk_{$prefix}taskcm_user` FOREIGN KEY (`user_id`) REFERENCES `{$prefix}users` (`id`) ON DELETE CASCADE
    ) $e");
    $pdo->prepare("INSERT INTO `{$prefix}meta` (k, v) VALUES ('task_schema_version', ?) ON DUPLICATE KEY UPDATE v = VALUES(v)")->execute([(string)TASK_SCHEMA_VERSION]);
}
