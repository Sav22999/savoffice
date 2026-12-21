<?php
/**
 * SavCalendar — its tables, next to the ones of SavSchedules (same prefix, "sch_cal_…"): the accounts are the users of
 * SavSchedules. Every statement is idempotent: the API creates the tables by itself the first time it answers.
 *
 * cal_profiles   one per account that opened the calendar: its settings, and the private link of the feed with everything
 * cal_calendars  a calendar of its own (kind local) or a subscription to a calendar somewhere else (kind sub: a link to an
 *                .ics file, read again every few hours; its events are read-only here). feed_token: the private link
 *                that lets other calendars (Google, Outlook, Apple…) show this one
 * cal_events     an event: a time in UTC (starts_at, ends_at) planned in a time zone (tz), or whole days (all_day, the
 *                dates kept as midnight, the end excluded); a repetition (rrule, RFC 5545) with its exceptions (exdates);
 *                a changed occurrence is a row of its own with the same uid and the original start in recur_id.
 *                dav_name: the name a CalDAV client gave the event when it made it (all the rows of its uid share it);
 *                alarms: the VALARM blocks a client put in it, kept as they are so that its reminders come back to it
 * cal_app_passwords  the passwords of the devices that sync through CalDAV (dav/): a name, the hash of the password,
 *                when it was last used. Never the password of the account (accounts of SavAccount have none)
 * cal_guests     the people invited to an event (all the rows of its uid: a series with its changed occurrences), by
 *                email, with or without an account: their answer (status) and the key of the page where they give it
 *                (token, invite/<token>). The organizer is the owner of the calendar; cal_events.sequence counts the
 *                changes the guests were told about (SEQUENCE of RFC 5545, so their calendars replace the old version)
 * cal_shares     a calendar of one's own shared with a person by email: view (read-only), comment (read-only, and the
 *                comments), add (new events only, and the ones the person made) or edit; write_until: after it, add and edit read only. The invitation is
 *                accepted with an account (user_id, accepted_at); until then, and for people without an account, the key
 *                (token) is also a private read-only link (feed/<token>.ics). visible and color: the ones the person chose
 * cal_invites    single-use links of a calendar (only their hash): whoever opens one first, signed in, gets the permission
 * cal_here       who has a calendar open now (the app asks every few seconds): the faces next to it, quicker updates
 * cal_comments   comments on an event of a shared calendar (anchor: the eid of the event row, a series with all its
 *                occurrences), with their replies (parent_id); the owner and who has Comment, Add only or Write write them
 * The link of a calendar (cal_calendars.link_role, link_token): anyone with it sees it read-only on a page (and as a
 * feed); signed in, they can keep it among their calendars with the permission of the link (view, add, edit).
 * cal_events.version / cal_calendars.version: +1 at every change; a change sent for an older version is refused.
 */

declare(strict_types=1);

require_once dirname(__DIR__, 2) . '/identity/share-plans.php'; // the sharing on a schedule (share_plans_install)

function cal_schema_statements(string $p): array
{
    $e = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
    $fk = fn(string $name, string $col, string $table, string $on = 'CASCADE') => "CONSTRAINT `fk_{$p}{$name}` FOREIGN KEY (`$col`) REFERENCES `{$p}$table` (`id`) ON DELETE $on";
    return [
        "CREATE TABLE IF NOT EXISTS `{$p}cal_profiles` (
            `user_id` INT UNSIGNED NOT NULL PRIMARY KEY,
            `prefs` TEXT NULL,
            `feed_token` CHAR(32) CHARACTER SET ascii NULL,
            `created_at` DATETIME NOT NULL,
            UNIQUE KEY `uq_feed` (`feed_token`),
            CONSTRAINT `fk_{$p}calp_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}cal_calendars` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `cid` CHAR(10) CHARACTER SET ascii NOT NULL,
            `user_id` INT UNSIGNED NOT NULL,
            `kind` ENUM('local','sub') NOT NULL DEFAULT 'local',
            `name` VARCHAR(120) NOT NULL,
            `color` CHAR(7) CHARACTER SET ascii NOT NULL DEFAULT '#c93a2f',
            `descr` VARCHAR(500) NOT NULL DEFAULT '',
            `tz` VARCHAR(64) NOT NULL DEFAULT 'UTC',
            `url` VARCHAR(1000) NOT NULL DEFAULT '',
            `visible` TINYINT(1) NOT NULL DEFAULT 1,
            `position` SMALLINT NOT NULL DEFAULT 0,
            `feed_token` CHAR(32) CHARACTER SET ascii NULL,
            `refreshed_at` DATETIME NULL,
            `fetch_error` VARCHAR(40) NOT NULL DEFAULT '',
            `etag` VARCHAR(250) NOT NULL DEFAULT '',
            `last_modified` VARCHAR(100) NOT NULL DEFAULT '',
            `created_at` DATETIME NOT NULL,
            `updated_at` DATETIME NOT NULL,
            UNIQUE KEY `uq_cid` (`cid`),
            UNIQUE KEY `uq_feed` (`feed_token`),
            KEY `ix_user` (`user_id`, `position`),
            KEY `ix_refresh` (`kind`, `refreshed_at`),
            " . $fk('calc_user', 'user_id', 'users') . "
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}cal_events` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `eid` CHAR(10) CHARACTER SET ascii NOT NULL,
            `calendar_id` INT UNSIGNED NOT NULL,
            `uid` VARCHAR(255) NOT NULL,
            `recur_id` DATETIME NULL,
            `title` VARCHAR(255) NOT NULL DEFAULT '',
            `descr` TEXT NULL,
            `place` VARCHAR(255) NOT NULL DEFAULT '',
            `url` VARCHAR(500) NOT NULL DEFAULT '',
            `all_day` TINYINT(1) NOT NULL DEFAULT 0,
            `starts_at` DATETIME NOT NULL,
            `ends_at` DATETIME NOT NULL,
            `tz` VARCHAR(64) NOT NULL DEFAULT 'UTC',
            `rrule` VARCHAR(500) NOT NULL DEFAULT '',
            `rrule_until` DATETIME NULL,
            `exdates` TEXT NULL,
            `status` ENUM('confirmed','tentative','cancelled') NOT NULL DEFAULT 'confirmed',
            `busy` TINYINT(1) NOT NULL DEFAULT 1,
            `color` CHAR(7) CHARACTER SET ascii NOT NULL DEFAULT '',
            `dav_name` VARCHAR(190) NULL,
            `alarms` TEXT NULL,
            `sequence` INT UNSIGNED NOT NULL DEFAULT 0,
            `created_at` DATETIME NOT NULL,
            `updated_at` DATETIME NOT NULL,
            UNIQUE KEY `uq_eid` (`eid`),
            KEY `ix_cal_time` (`calendar_id`, `starts_at`),
            KEY `ix_cal_uid` (`calendar_id`, `uid`(100)),
            KEY `ix_cal_dav` (`calendar_id`, `dav_name`),
            " . $fk('cale_cal', 'calendar_id', 'cal_calendars') . "
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}cal_app_passwords` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `user_id` INT UNSIGNED NOT NULL,
            `name` VARCHAR(60) NOT NULL,
            `hash` VARCHAR(255) NOT NULL,
            `created_at` DATETIME NOT NULL,
            `last_used_at` DATETIME NULL,
            KEY `ix_user` (`user_id`),
            " . $fk('calap_user', 'user_id', 'users') . "
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}cal_guests` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `calendar_id` INT UNSIGNED NOT NULL,
            `uid` VARCHAR(255) NOT NULL,
            `email` VARCHAR(190) NOT NULL,
            `name` VARCHAR(120) NOT NULL DEFAULT '',
            `status` ENUM('needs-action','accepted','tentative','declined') NOT NULL DEFAULT 'needs-action',
            `comment` VARCHAR(500) NOT NULL DEFAULT '',
            `token` CHAR(32) CHARACTER SET ascii NOT NULL,
            `invited_at` DATETIME NOT NULL,
            `responded_at` DATETIME NULL,
            UNIQUE KEY `uq_token` (`token`),
            KEY `ix_event` (`calendar_id`, `uid`(100)),
            KEY `ix_invited` (`invited_at`),
            " . $fk('calg_cal', 'calendar_id', 'cal_calendars') . "
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}cal_shares` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `calendar_id` INT UNSIGNED NOT NULL,
            `email` VARCHAR(190) NOT NULL,
            `user_id` INT UNSIGNED NULL,
            `role` ENUM('view','comment','add','edit') NOT NULL DEFAULT 'view',
            `token` CHAR(32) CHARACTER SET ascii NOT NULL,
            `color` CHAR(7) CHARACTER SET ascii NOT NULL DEFAULT '',
            `visible` TINYINT(1) NOT NULL DEFAULT 1,
            `invited_at` DATETIME NOT NULL,
            `accepted_at` DATETIME NULL,
            UNIQUE KEY `uq_token` (`token`),
            KEY `ix_cal` (`calendar_id`),
            KEY `ix_user` (`user_id`),
            " . $fk('cals_cal', 'calendar_id', 'cal_calendars') . ",
            " . $fk('cals_user', 'user_id', 'users') . "
        ) $e",
    ];
}

function install_cal_schema(PDO $pdo, string $prefix): void
{
    foreach (cal_schema_statements($prefix) as $sql) $pdo->exec($sql);
    // version 2 (CalDAV): the columns are added only when missing (MySQL 5.7 has no ADD COLUMN IF NOT EXISTS)
    $has = $pdo->query("SHOW COLUMNS FROM `{$prefix}cal_events` LIKE 'dav_name'")->fetch();
    if (!$has) $pdo->exec("ALTER TABLE `{$prefix}cal_events` ADD COLUMN `dav_name` VARCHAR(190) NULL AFTER `color`, ADD COLUMN `alarms` TEXT NULL AFTER `dav_name`, ADD KEY `ix_cal_dav` (`calendar_id`, `dav_name`)");
    // version 3 (guests and shared calendars)
    $has = $pdo->query("SHOW COLUMNS FROM `{$prefix}cal_events` LIKE 'sequence'")->fetch();
    if (!$has) $pdo->exec("ALTER TABLE `{$prefix}cal_events` ADD COLUMN `sequence` INT UNSIGNED NOT NULL DEFAULT 0 AFTER `alarms`");
    // version 4 (sharing on a schedule): who waits for their start, and the end of a share (../../identity/share-plans.php)
    share_plans_install($pdo, $prefix . 'cal_share_plans', $prefix . 'cal_shares', 'role');
    // version 6 (working together): a version per event and per calendar (a change made on an old version is refused, not
    // written over the one of somebody else), who made and last changed an event, the link of a calendar with its
    // permission, «Add only» and writing until a time for the people, single-use links, who has a calendar open now
    $col = fn(string $t, string $c) => (bool)$pdo->query("SHOW COLUMNS FROM `{$prefix}$t` LIKE '$c'")->fetch();
    if (!$col('cal_events', 'version')) $pdo->exec("ALTER TABLE `{$prefix}cal_events` ADD COLUMN `version` INT UNSIGNED NOT NULL DEFAULT 1 AFTER `sequence`, ADD COLUMN `created_by` INT UNSIGNED NULL AFTER `version`, ADD COLUMN `updated_by` INT UNSIGNED NULL AFTER `created_by`");
    if (!$col('cal_calendars', 'version')) $pdo->exec("ALTER TABLE `{$prefix}cal_calendars` ADD COLUMN `version` INT UNSIGNED NOT NULL DEFAULT 1 AFTER `last_modified`, ADD COLUMN `link_role` ENUM('none','view','add','edit') NOT NULL DEFAULT 'none' AFTER `version`, ADD COLUMN `link_token` CHAR(32) CHARACTER SET ascii NULL AFTER `link_role`, ADD UNIQUE KEY `uq_link` (`link_token`)");
    if (!$col('cal_shares', 'write_until')) $pdo->exec("ALTER TABLE `{$prefix}cal_shares` MODIFY `role` ENUM('view','add','edit') NOT NULL DEFAULT 'view', ADD COLUMN `write_until` DATETIME NULL AFTER `role`");
    $pdo->exec("CREATE TABLE IF NOT EXISTS `{$prefix}cal_invites` (
        `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        `calendar_id` INT UNSIGNED NOT NULL,
        `token_hash` CHAR(64) CHARACTER SET ascii NOT NULL,
        `role` ENUM('view','comment','add','edit') NOT NULL DEFAULT 'view',
        `label` VARCHAR(60) NULL,
        `created_at` DATETIME NOT NULL,
        `expires_at` DATETIME NOT NULL,
        `used_by` INT UNSIGNED NULL,
        `used_name` VARCHAR(120) NULL,
        `used_at` DATETIME NULL,
        UNIQUE KEY `uq_token` (`token_hash`),
        KEY `ix_cal` (`calendar_id`),
        CONSTRAINT `fk_{$prefix}calinv_cal` FOREIGN KEY (`calendar_id`) REFERENCES `{$prefix}cal_calendars` (`id`) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
    $pdo->exec("CREATE TABLE IF NOT EXISTS `{$prefix}cal_here` (
        `calendar_id` INT UNSIGNED NOT NULL,
        `user_id` INT UNSIGNED NOT NULL,
        `client` VARCHAR(16) CHARACTER SET ascii NOT NULL,
        `seen_at` DATETIME NOT NULL,
        PRIMARY KEY (`calendar_id`, `user_id`, `client`),
        KEY `ix_seen` (`seen_at`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
    // version 7 (comments): Comment for the people and the single-use links, and the comments on the events
    foreach (['cal_shares', 'cal_invites'] as $tb) $pdo->exec("ALTER TABLE `{$prefix}$tb` MODIFY `role` ENUM('view','comment','add','edit') NOT NULL DEFAULT 'view'");
    $pdo->exec("CREATE TABLE IF NOT EXISTS `{$prefix}cal_comments` (
        `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        `calendar_id` INT UNSIGNED NOT NULL,
        `parent_id` INT UNSIGNED NULL,
        `user_id` INT UNSIGNED NOT NULL,
        `anchor` VARCHAR(24) NOT NULL DEFAULT '',
        `body` VARCHAR(2000) NOT NULL,
        `resolved_at` DATETIME NULL,
        `edited_at` DATETIME NULL,
        `created_at` DATETIME NOT NULL,
        KEY `ix_calcm` (`calendar_id`, `anchor`),
        CONSTRAINT `fk_{$prefix}calcm_cal` FOREIGN KEY (`calendar_id`) REFERENCES `{$prefix}cal_calendars` (`id`) ON DELETE CASCADE,
        CONSTRAINT `fk_{$prefix}calcm_parent` FOREIGN KEY (`parent_id`) REFERENCES `{$prefix}cal_comments` (`id`) ON DELETE CASCADE,
        CONSTRAINT `fk_{$prefix}calcm_user` FOREIGN KEY (`user_id`) REFERENCES `{$prefix}users` (`id`) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
    $pdo->prepare("INSERT INTO `{$prefix}meta` (k, v) VALUES ('cal_schema_version', ?) ON DUPLICATE KEY UPDATE v = VALUES(v)")->execute([(string)CAL_SCHEMA_VERSION]);
}
