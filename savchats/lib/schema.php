<?php
/**
 * SavChats — its tables, next to the ones of SavSchedules (same prefix, "sch_ch_…"): the accounts are the users of
 * SavSchedules. Every statement is idempotent: the API creates the tables by itself the first time it answers.
 *
 * ch_profiles   one per account that opened SavChats: its SavChats ID (8 letters and digits, random: what other people
 *               write to find it, never the email or a phone number), its public key (P-256, in clear: who writes to it
 *               needs it), its private key encrypted in the browser with the key of the Vault of SavDrive (keybox: only
 *               the PIN opens it) and proof, the SHA-256 of a value only that key gives: every change of the archive and
 *               every message sent must carry that value, so a stolen session alone cannot write in its name
 * ch_items      the archive of an account, all encrypted in the browser with the key of the Vault: its settings (kind s),
 *               its contacts (k), its chats (c) and its messages (m). uid: a random name made by the browser (for a
 *               message, an HMAC of its id: two devices that fetch the same message keep it once); conv: for a message,
 *               the uid of its chat (a random name, nothing else); mark: for a chat, the last message read (a number:
 *               the unread ones are counted here without reading anything); rev: raised at every change (a change made
 *               from an older copy is refused)
 * ch_inbox      the envelopes on their way: one per person who must get a message, a receipt, a reaction… encrypted end
 *               to end in the browser of who sends it with a key only the two of them can make (ECDH of their keys). It
 *               knows who sent it and to whom (the server has to deliver it), never what is inside. Gone as soon as the
 *               browser of who gets it has kept it (ch.ack), after ENV_DAYS anyway; eph (somebody is typing) after
 *               EPH_SECONDS
 * ch_files      a file sent in a chat (a photo, a document…), encrypted in the browser with a key of its own that only
 *               the message knows: owner (who sent it, for the space), parts and bytes; ch_file_parts its pieces;
 *               ch_file_refs who may still fetch it (who sent it and who got it): when nobody keeps the message any
 *               more, it goes. One never finished goes after a day.
 * ch_disclosed  what a person chose to show the administrators when reporting a chat or a group (SavOffice Admin): the
 *               messages their own browser opened, as plain text (with the names of files and, only if they chose it,
 *               the small previews of the pictures), never anything else of the chat. The report itself is in ch_reports
 *               (../../identity/moderation.php). The text goes REPORT_KEEP_DAYS after the report is closed
 * ch_stops      an account a master stopped from writing to another one (who reported it): its envelopes for that
 *               account are dropped by ch.send
 * ch_invites    the invitation links of an account (ch.invite.*): only the SHA-256 of the secret part of the link, how
 *               long it lasts and how many may still use it; who opens one gets the SavChats ID and the public key
 */

declare(strict_types=1);

function ch_schema_statements(string $p): array
{
    $e = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
    return [
        "CREATE TABLE IF NOT EXISTS `{$p}ch_profiles` (
            `user_id` INT UNSIGNED NOT NULL PRIMARY KEY,
            `chat_id` CHAR(8) CHARACTER SET ascii NULL,
            `pub` VARCHAR(255) CHARACTER SET ascii NULL,
            `keybox` TEXT CHARACTER SET ascii NULL,
            `proof` CHAR(64) CHARACTER SET ascii NULL,
            `created_at` DATETIME NOT NULL,
            `updated_at` DATETIME NULL,
            UNIQUE KEY `ux_chat_id` (`chat_id`),
            CONSTRAINT `fk_{$p}chp_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}ch_items` (
            `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `user_id` INT UNSIGNED NOT NULL,
            `uid` VARCHAR(24) CHARACTER SET ascii NOT NULL,
            `kind` CHAR(1) CHARACTER SET ascii NOT NULL,
            `conv` VARCHAR(24) CHARACTER SET ascii NULL,
            `mark` BIGINT UNSIGNED NOT NULL DEFAULT 0,
            `data` MEDIUMTEXT CHARACTER SET ascii NOT NULL,
            `rev` INT UNSIGNED NOT NULL DEFAULT 1,
            `created_at` DATETIME NOT NULL,
            `updated_at` DATETIME NOT NULL,
            UNIQUE KEY `ux_user_uid` (`user_id`, `uid`),
            KEY `ix_user_kind` (`user_id`, `kind`),
            KEY `ix_user_conv` (`user_id`, `conv`, `id`),
            CONSTRAINT `fk_{$p}chi_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        // what was deleted for good (ch.drop, ch.clear), for a day: the other open sessions of the account take it away too
        "CREATE TABLE IF NOT EXISTS `{$p}ch_gone` (
            `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `user_id` INT UNSIGNED NOT NULL,
            `uid` VARCHAR(24) CHARACTER SET ascii NOT NULL,
            `kind` CHAR(1) CHARACTER SET ascii NOT NULL,
            `conv` VARCHAR(24) CHARACTER SET ascii NULL,
            `seq` BIGINT UNSIGNED NOT NULL,
            KEY `ix_user_seq` (`user_id`, `seq`)
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}ch_inbox` (
            `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `to_user` INT UNSIGNED NOT NULL,
            `from_user` INT UNSIGNED NOT NULL,
            `data` MEDIUMTEXT CHARACTER SET ascii NOT NULL,
            `eph` TINYINT UNSIGNED NOT NULL DEFAULT 0,
            `created_at` DATETIME NOT NULL,
            KEY `ix_to` (`to_user`, `id`),
            KEY `ix_from` (`from_user`, `created_at`),
            KEY `ix_created` (`created_at`),
            CONSTRAINT `fk_{$p}chx_to` FOREIGN KEY (`to_user`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}chx_from` FOREIGN KEY (`from_user`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}ch_files` (
            `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `uid` VARCHAR(24) CHARACTER SET ascii NOT NULL,
            `owner` INT UNSIGNED NOT NULL,
            `parts` INT UNSIGNED NOT NULL,
            `bytes` BIGINT UNSIGNED NOT NULL DEFAULT 0,
            `done` TINYINT UNSIGNED NOT NULL DEFAULT 0,
            `created_at` DATETIME NOT NULL,
            UNIQUE KEY `ux_uid` (`uid`),
            KEY `ix_owner` (`owner`),
            CONSTRAINT `fk_{$p}chf_owner` FOREIGN KEY (`owner`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}ch_file_parts` (
            `file_id` BIGINT UNSIGNED NOT NULL,
            `n` INT UNSIGNED NOT NULL,
            `data` MEDIUMBLOB NOT NULL,
            PRIMARY KEY (`file_id`, `n`),
            CONSTRAINT `fk_{$p}chfp_file` FOREIGN KEY (`file_id`) REFERENCES `{$p}ch_files` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}ch_file_refs` (
            `file_id` BIGINT UNSIGNED NOT NULL,
            `user_id` INT UNSIGNED NOT NULL,
            PRIMARY KEY (`file_id`, `user_id`),
            KEY `ix_user` (`user_id`),
            CONSTRAINT `fk_{$p}chfr_file` FOREIGN KEY (`file_id`) REFERENCES `{$p}ch_files` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}chfr_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}ch_disclosed` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `reporter` INT UNSIGNED NULL,
            `reported` INT UNSIGNED NULL,
            `kind` VARCHAR(10) CHARACTER SET ascii NOT NULL,
            `data` MEDIUMTEXT NOT NULL,
            `created_at` DATETIME NOT NULL,
            KEY `ix_reported` (`reported`)
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}ch_stops` (
            `from_user` INT UNSIGNED NOT NULL,
            `to_user` INT UNSIGNED NOT NULL,
            `disclosed` INT UNSIGNED NULL,
            `created_at` DATETIME NOT NULL,
            PRIMARY KEY (`from_user`, `to_user`),
            KEY `ix_disclosed` (`disclosed`),
            CONSTRAINT `fk_{$p}chs_from` FOREIGN KEY (`from_user`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE,
            CONSTRAINT `fk_{$p}chs_to` FOREIGN KEY (`to_user`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}ch_invites` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `user_id` INT UNSIGNED NOT NULL,
            `token_hash` CHAR(64) CHARACTER SET ascii NOT NULL,
            `max_uses` INT UNSIGNED NOT NULL DEFAULT 0,
            `uses` INT UNSIGNED NOT NULL DEFAULT 0,
            `expires_at` DATETIME NOT NULL,
            `created_at` DATETIME NOT NULL,
            UNIQUE KEY `ux_token` (`token_hash`),
            KEY `ix_user` (`user_id`),
            CONSTRAINT `fk_{$p}chv_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
    ];
}

function install_ch_schema(PDO $pdo, string $prefix): void
{
    foreach (ch_schema_statements($prefix) as $sql) $pdo->exec($sql);
    // 2: seq, the time (in microseconds) an item was last written: every open session of the account asks what changed
    // after the last one it saw (ch.poll), so a reaction, an edit, a tick taken by another session show at once
    // 4: cm, the commitment of a franked message (crypto.js frankBody): HMAC with a key only the envelope carries, so it
    // tells nothing of the message; signed by the server when delivered (ch.poll fr.tag), checked when it is reported
    if (!$pdo->query("SHOW COLUMNS FROM `{$prefix}ch_inbox` LIKE 'cm'")->fetch()) $pdo->exec("ALTER TABLE `{$prefix}ch_inbox` ADD COLUMN `cm` CHAR(43) CHARACTER SET ascii NULL");
    if (!$pdo->query("SHOW COLUMNS FROM `{$prefix}ch_items` LIKE 'seq'")->fetch()) $pdo->exec("ALTER TABLE `{$prefix}ch_items` ADD COLUMN `seq` BIGINT UNSIGNED NOT NULL DEFAULT 0, ADD KEY `ix_user_seq` (`user_id`, `seq`)");
    $pdo->prepare("INSERT INTO `{$prefix}meta` (k, v) VALUES ('ch_schema_version', ?) ON DUPLICATE KEY UPDATE v = VALUES(v)")->execute([(string)CH_SCHEMA_VERSION]);
}
