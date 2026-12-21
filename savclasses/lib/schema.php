<?php
/**
 * SavClasses — its tables, next to the ones of SavSchedules (same prefix, "sch_cls_…"): the accounts are the users of
 * SavSchedules. Every statement is idempotent: the API creates the tables by itself the first time it answers.
 *
 * cls_profiles     one per account that opened SavClasses: its settings (prefs: the emails it wants, the look…)
 * cls_classes      a class: cid (its address), owner_id (who made it, or the teacher it was handed to; NULL once that
 *                  account is gone: then the teacher who joined first is the owner), name, section, subject, room,
 *                  descr, color, code (for the students to join: 7 letters and digits, unique) and joining (that code
 *                  works), tcode (for the teachers to join, always working until a new one is made), archived_at
 *                  (archived: read-only, out of the list)
 * cls_members      who is in a class and as what: teacher (as many as needed) or student
 * cls_posts        what the teachers write in a class: an announcement (post), an assignment (work) or a material.
 *                  title, body, topic, links (JSON), due_at (UTC, assignments), points (assignments: the highest grade, or
 *                  NULL when it has no grade), pinned, reminded_at (the reminder of the day before left: the students
 *                  who had not handed in got an email), nudged_at (the last reminder a teacher sent by hand),
 *                  wtype (what kind of work: an assignment, a written test, an exercise, an oral test, a project;
 *                  they all work alike), opens_at and closes_at (an assignment shown to the students from, and closed to changes at: lib/classes.php
 *                  post_state), force_state (opened or closed by hand: it wins over the two), after_close (closed:
 *                  readonly, the students still see it; hidden, they no longer do), notify_pending (the email of a new
 *                  assignment leaves when it opens)
 * cls_comments     a comment under a post, by a teacher or a student; private_for: the student of a private comment on
 *                  an assignment (seen only by that student and the teachers)
 * cls_submissions  the work of a student on an assignment: text, links (JSON), state (draft → handed_in → returned),
 *                  handed_at, grade, feedback, returned_at
 * cls_files        a file attached to a post or to a piece of work: drive_uid, a file of the SavDrive of owner_id
 *                  (lib/drive.php), or, without SavDrive, kept in the folder of the app (<storage>/<2 letters>/<fid>.bin).
 *                  Uploaded first (post_id and sub_id NULL), then taken by the post or the work when it is saved; a file
 *                  left loose for LOOSE_HOURS goes (to the trash of SavDrive)
 *                  copy: a file of an assignment given as a copy to each student; copy_of: a student's copy (part of
 *                  their work, kept in the SavDrive of the teacher who owns the original and shared with the student),
 *                  the id of the file it was made from; level: what the student was given on it in SavDrive (write while
 *                  the assignment is open and the work not handed in, then read; lib/classes.php copy_levels)
 * cls_folders      the folder of SavDrive of each person for each class (My drive › SavClasses › <class>)
 * cls_here         who has a class open now (asked by api cls.poll every few seconds): the open pages follow each other
 *                  quicker when more than one person is on it
 * cls_invites      a person put in a class from a time to come (and until a time, or not): they join it when it starts
 *                  (lib/classes.php cls_tick), with the email if chosen; cls_members.ends_at: who is in it until a time
 *
 * (4) cls_classes.version and cls_posts.version: the settings of a class and a post as they were read; a change from an
 * older version is refused (cls_conflict). cls_classes.rev: grows at every change in the class (its posts, comments,
 * work, people): the pages open on it read it again. code_until / tjoining / tcode_until: the code (link) of the
 * students working until a time, the code of the teachers switched on or off and working until a time. hidden_at /
 * hidden_by: a post or a comment hidden by a teacher (the students no longer see it; its author reads that it was).
 *
 * Deleting an account takes away its memberships, its work and its comments; the classes it made stay with their other
 * teachers (a class left with no teacher is deleted by the daily sweep); the posts it wrote stay, under the name of the
 * class. The files in SavDrive are the ones of their owners and stay with them.
 */

declare(strict_types=1);

function cls_schema_statements(string $p): array
{
    $e = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
    return [
        "CREATE TABLE IF NOT EXISTS `{$p}cls_profiles` (
            `user_id` INT UNSIGNED NOT NULL PRIMARY KEY,
            `prefs` TEXT NULL,
            `created_at` DATETIME NOT NULL,
            CONSTRAINT `fk_{$p}clspr_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}cls_classes` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `cid` VARCHAR(16) CHARACTER SET ascii NOT NULL,
            `owner_id` INT UNSIGNED NULL,
            `name` VARCHAR(120) NOT NULL,
            `section` VARCHAR(80) NOT NULL DEFAULT '',
            `subject` VARCHAR(80) NOT NULL DEFAULT '',
            `room` VARCHAR(80) NOT NULL DEFAULT '',
            `descr` TEXT NULL,
            `color` CHAR(7) CHARACTER SET ascii NOT NULL DEFAULT '#7d5536',
            `code` VARCHAR(10) CHARACTER SET ascii NOT NULL,
            `tcode` VARCHAR(10) CHARACTER SET ascii NOT NULL,
            `joining` TINYINT(1) NOT NULL DEFAULT 1,
            `created_at` DATETIME NOT NULL,
            `updated_at` DATETIME NOT NULL,
            `archived_at` DATETIME NULL,
            UNIQUE KEY `ux_cid` (`cid`),
            UNIQUE KEY `ux_code` (`code`),
            UNIQUE KEY `ux_tcode` (`tcode`),
            KEY `ix_owner` (`owner_id`),
            CONSTRAINT `fk_{$p}clsc_owner` FOREIGN KEY (`owner_id`) REFERENCES `{$p}users` (`id`) ON DELETE SET NULL
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}cls_members` (
            `class_id` INT UNSIGNED NOT NULL,
            `user_id` INT UNSIGNED NOT NULL,
            `role` ENUM('teacher','student') NOT NULL DEFAULT 'student',
            `joined_at` DATETIME NOT NULL,
            PRIMARY KEY (`class_id`, `user_id`),
            KEY `ix_user` (`user_id`),
            CONSTRAINT `fk_{$p}clsm_class` FOREIGN KEY (`class_id`) REFERENCES `{$p}cls_classes` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}clsm_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}cls_posts` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `pid` VARCHAR(16) CHARACTER SET ascii NOT NULL,
            `class_id` INT UNSIGNED NOT NULL,
            `author_id` INT UNSIGNED NULL,
            `kind` ENUM('post','work','material') NOT NULL DEFAULT 'post',
            `title` VARCHAR(200) NOT NULL DEFAULT '',
            `body` MEDIUMTEXT NULL,
            `topic` VARCHAR(80) NOT NULL DEFAULT '',
            `links` TEXT NULL,
            `due_at` DATETIME NULL,
            `points` SMALLINT UNSIGNED NULL,
            `pinned` TINYINT(1) NOT NULL DEFAULT 0,
            `reminded_at` DATETIME NULL,
            `nudged_at` DATETIME NULL,
            `wtype` ENUM('assignment','test','exercise','oral','project') NOT NULL DEFAULT 'assignment',
            `opens_at` DATETIME NULL,
            `closes_at` DATETIME NULL,
            `force_state` ENUM('open','closed') NULL,
            `after_close` ENUM('readonly','hidden') NOT NULL DEFAULT 'readonly',
            `notify_pending` TINYINT(1) NOT NULL DEFAULT 0,
            `created_at` DATETIME NOT NULL,
            `updated_at` DATETIME NOT NULL,
            UNIQUE KEY `ux_pid` (`pid`),
            KEY `ix_class` (`class_id`, `created_at`),
            KEY `ix_due` (`due_at`),
            CONSTRAINT `fk_{$p}clsp_class` FOREIGN KEY (`class_id`) REFERENCES `{$p}cls_classes` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}clsp_author` FOREIGN KEY (`author_id`) REFERENCES `{$p}users` (`id`) ON DELETE SET NULL
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}cls_comments` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `post_id` INT UNSIGNED NOT NULL,
            `author_id` INT UNSIGNED NOT NULL,
            `private_for` INT UNSIGNED NULL,
            `body` TEXT NOT NULL,
            `created_at` DATETIME NOT NULL,
            KEY `ix_post` (`post_id`, `created_at`),
            CONSTRAINT `fk_{$p}clsk_post` FOREIGN KEY (`post_id`) REFERENCES `{$p}cls_posts` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}clsk_author` FOREIGN KEY (`author_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}clsk_for` FOREIGN KEY (`private_for`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}cls_submissions` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `post_id` INT UNSIGNED NOT NULL,
            `student_id` INT UNSIGNED NOT NULL,
            `text` MEDIUMTEXT NULL,
            `links` TEXT NULL,
            `state` ENUM('draft','handed_in','returned') NOT NULL DEFAULT 'draft',
            `handed_at` DATETIME NULL,
            `grade` DECIMAL(7,2) NULL,
            `feedback` TEXT NULL,
            `returned_at` DATETIME NULL,
            `updated_at` DATETIME NOT NULL,
            UNIQUE KEY `ux_post_student` (`post_id`, `student_id`),
            KEY `ix_student` (`student_id`),
            CONSTRAINT `fk_{$p}clss_post` FOREIGN KEY (`post_id`) REFERENCES `{$p}cls_posts` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}clss_student` FOREIGN KEY (`student_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}cls_files` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `fid` CHAR(32) CHARACTER SET ascii NOT NULL,
            `class_id` INT UNSIGNED NOT NULL,
            `owner_id` INT UNSIGNED NOT NULL,
            `post_id` INT UNSIGNED NULL,
            `sub_id` INT UNSIGNED NULL,
            `name` VARCHAR(200) NOT NULL,
            `type` VARCHAR(120) CHARACTER SET ascii NOT NULL DEFAULT 'application/octet-stream',
            `bytes` INT UNSIGNED NOT NULL,
            `drive_uid` CHAR(16) CHARACTER SET ascii NULL,
            `copy` TINYINT(1) NOT NULL DEFAULT 0,
            `copy_of` INT UNSIGNED NULL,
            `level` ENUM('read','write') NULL,
            `created_at` DATETIME NOT NULL,
            UNIQUE KEY `ux_fid` (`fid`),
            KEY `ix_class` (`class_id`),
            KEY `ix_post` (`post_id`),
            KEY `ix_sub` (`sub_id`),
            KEY `ix_copy_of` (`copy_of`),
            CONSTRAINT `fk_{$p}clsf_class` FOREIGN KEY (`class_id`) REFERENCES `{$p}cls_classes` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}clsf_owner` FOREIGN KEY (`owner_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}clsf_post` FOREIGN KEY (`post_id`) REFERENCES `{$p}cls_posts` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}clsf_sub` FOREIGN KEY (`sub_id`) REFERENCES `{$p}cls_submissions` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}cls_here` (
            `class_id` INT UNSIGNED NOT NULL,
            `user_id` INT UNSIGNED NOT NULL,
            `client` VARCHAR(16) CHARACTER SET ascii NOT NULL,
            `seen_at` DATETIME NOT NULL,
            PRIMARY KEY (`class_id`, `user_id`, `client`),
            KEY `ix_seen` (`seen_at`),
            CONSTRAINT `fk_{$p}clsh_class` FOREIGN KEY (`class_id`) REFERENCES `{$p}cls_classes` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}clsh_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}cls_invites` (
            `class_id` INT UNSIGNED NOT NULL,
            `user_id` INT UNSIGNED NOT NULL,
            `role` ENUM('teacher','student') NOT NULL DEFAULT 'student',
            `starts_at` DATETIME NOT NULL,
            `ends_at` DATETIME NULL,
            `notify` TINYINT(1) NOT NULL DEFAULT 1,
            `by_id` INT UNSIGNED NULL,
            `created_at` DATETIME NOT NULL,
            PRIMARY KEY (`class_id`, `user_id`),
            KEY `ix_starts` (`starts_at`),
            CONSTRAINT `fk_{$p}clsi_class` FOREIGN KEY (`class_id`) REFERENCES `{$p}cls_classes` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}clsi_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}cls_folders` (
            `class_id` INT UNSIGNED NOT NULL,
            `user_id` INT UNSIGNED NOT NULL,
            `folder_uid` CHAR(16) CHARACTER SET ascii NOT NULL,
            PRIMARY KEY (`class_id`, `user_id`),
            CONSTRAINT `fk_{$p}clsfo_class` FOREIGN KEY (`class_id`) REFERENCES `{$p}cls_classes` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}clsfo_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
    ];
}

function install_cls_schema(PDO $pdo, string $prefix): void
{
    foreach (cls_schema_statements($prefix) as $sql) $pdo->exec($sql);
    // added after the first version (2): when the reminder of an assignment left, and the last reminder sent by hand
    foreach (['reminded_at' => 'pinned', 'nudged_at' => 'reminded_at'] as $col => $after) {
        if (!$pdo->query("SHOW COLUMNS FROM `{$prefix}cls_posts` LIKE '$col'")->fetch()) $pdo->exec("ALTER TABLE `{$prefix}cls_posts` ADD COLUMN `$col` DATETIME NULL AFTER `$after`");
    }
    // (3) when an assignment opens and closes, opened or closed by hand, what the students see once it is closed, the
    // email of the new assignment waiting for it to open; the files given as a copy to each student and those copies
    $more = [
        'cls_posts' => ['wtype' => "ENUM('assignment','test','exercise','oral','project') NOT NULL DEFAULT 'assignment' AFTER `nudged_at`", 'opens_at' => 'DATETIME NULL AFTER `wtype`', 'closes_at' => 'DATETIME NULL AFTER `opens_at`', 'force_state' => "ENUM('open','closed') NULL AFTER `closes_at`",
            'after_close' => "ENUM('readonly','hidden') NOT NULL DEFAULT 'readonly' AFTER `force_state`", 'notify_pending' => 'TINYINT(1) NOT NULL DEFAULT 0 AFTER `after_close`'],
        'cls_files' => ['copy' => 'TINYINT(1) NOT NULL DEFAULT 0 AFTER `drive_uid`', 'copy_of' => 'INT UNSIGNED NULL AFTER `copy`', 'level' => "ENUM('read','write') NULL AFTER `copy_of`"],
    ];
    foreach ($more as $table => $cols) foreach ($cols as $col => $def) {
        if (!$pdo->query("SHOW COLUMNS FROM `{$prefix}$table` LIKE '$col'")->fetch()) $pdo->exec("ALTER TABLE `{$prefix}$table` ADD COLUMN `$col` $def");
    }
    if (!$pdo->query("SHOW INDEX FROM `{$prefix}cls_files` WHERE Key_name = 'ix_copy_of'")->fetch()) $pdo->exec("ALTER TABLE `{$prefix}cls_files` ADD KEY `ix_copy_of` (`copy_of`)");
    // (4) several teachers at once: a version of the settings of a class and of each post (a stale change is refused), a
    // revision of the whole class (what is open follows it: api cls.poll), who is on a class now (cls_here); the links to
    // join switched on or off and working until a time; a person put in a class until a time, or from a time
    // (cls_invites, until it starts); a post or a comment hidden by a teacher; the version of a grade
    $more = [
        'cls_classes' => ['version' => 'INT UNSIGNED NOT NULL DEFAULT 1 AFTER `archived_at`', 'rev' => 'INT UNSIGNED NOT NULL DEFAULT 1 AFTER `version`',
            'code_until' => 'DATETIME NULL AFTER `joining`', 'tjoining' => 'TINYINT(1) NOT NULL DEFAULT 1 AFTER `code_until`', 'tcode_until' => 'DATETIME NULL AFTER `tjoining`'],
        'cls_members' => ['ends_at' => 'DATETIME NULL AFTER `joined_at`'],
        'cls_posts' => ['version' => 'INT UNSIGNED NOT NULL DEFAULT 1 AFTER `notify_pending`', 'hidden_at' => 'DATETIME NULL AFTER `version`', 'hidden_by' => 'INT UNSIGNED NULL AFTER `hidden_at`'],
        'cls_comments' => ['hidden_at' => 'DATETIME NULL AFTER `body`', 'hidden_by' => 'INT UNSIGNED NULL AFTER `hidden_at`'],
        'cls_submissions' => ['version' => 'INT UNSIGNED NOT NULL DEFAULT 1 AFTER `returned_at`'],
    ];
    foreach ($more as $table => $cols) foreach ($cols as $col => $def) {
        if (!$pdo->query("SHOW COLUMNS FROM `{$prefix}$table` LIKE '$col'")->fetch()) $pdo->exec("ALTER TABLE `{$prefix}$table` ADD COLUMN `$col` $def");
    }
    if (!$pdo->query("SHOW INDEX FROM `{$prefix}cls_members` WHERE Key_name = 'ix_ends'")->fetch()) $pdo->exec("ALTER TABLE `{$prefix}cls_members` ADD KEY `ix_ends` (`ends_at`)");
    $pdo->prepare("INSERT INTO `{$prefix}meta` (k, v) VALUES ('cls_schema_version', ?) ON DUPLICATE KEY UPDATE v = VALUES(v)")->execute([(string)CLS_SCHEMA_VERSION]);
}
