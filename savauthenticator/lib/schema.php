<?php
/**
 * SavAuthenticator — its tables, next to the ones of SavSchedules (same prefix, "sch_au_…"): the accounts are the users of
 * SavSchedules. Every statement is idempotent: the API creates the tables by itself the first time it answers.
 *
 * au_profiles   one per account that opened SavAuthenticator: its settings (prefs, read only by the app) and proof, the
 *               SHA-256 of a value only the key of the codes gives (the browser derives it from the master key of the
 *               Vault of SavDrive): every change of the codes must send that value, so a stolen session alone cannot
 *               change, delete or replace them
 * au_items      one code of the account: uid (made by the browser), data (the code, encrypted in the browser with
 *               AES-256-GCM: issuer, account, secret, kind, digits, period, favourite, note… nothing of it can be read
 *               here), rev (raised at every change: a change made from an older copy is refused), trashed_at (in the
 *               trash since then; deleted for good after TRASH_DAYS)
 */

declare(strict_types=1);

function au_schema_statements(string $p): array
{
    $e = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
    return [
        "CREATE TABLE IF NOT EXISTS `{$p}au_profiles` (
            `user_id` INT UNSIGNED NOT NULL PRIMARY KEY,
            `prefs` TEXT NULL,
            `proof` CHAR(64) CHARACTER SET ascii NULL,
            `created_at` DATETIME NOT NULL,
            `updated_at` DATETIME NULL,
            CONSTRAINT `fk_{$p}aup_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}au_items` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `user_id` INT UNSIGNED NOT NULL,
            `uid` VARCHAR(24) CHARACTER SET ascii NOT NULL,
            `data` TEXT CHARACTER SET ascii NOT NULL,
            `rev` INT UNSIGNED NOT NULL DEFAULT 1,
            `created_at` DATETIME NOT NULL,
            `updated_at` DATETIME NOT NULL,
            `trashed_at` DATETIME NULL,
            UNIQUE KEY `ux_user_uid` (`user_id`, `uid`),
            CONSTRAINT `fk_{$p}aui_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE
        ) $e",
    ];
}

function install_au_schema(PDO $pdo, string $prefix): void
{
    foreach (au_schema_statements($prefix) as $sql) $pdo->exec($sql);
    $pdo->prepare("INSERT INTO `{$prefix}meta` (k, v) VALUES ('au_schema_version', ?) ON DUPLICATE KEY UPDATE v = VALUES(v)")->execute([(string)AU_SCHEMA_VERSION]);
}
