<?php
/**
 * SavOffice — the second step of signing in with email and password: a code of an app (TOTP), a passkey or a security key,
 * or one of the recovery codes. Optional, set up by the account (the "Ways to sign in" of every app), the same for the whole
 * suite. It has nothing to do with the Vault of SavDrive, whose passkeys only open a key inside the browser.
 *
 * When it is asked: every time SavOffice itself recognises the person, that is with the password, with the link of an email
 * (a new password) and with the code sent by email that joins SavAccount to the account. Not with SavAccount: who signs in
 * there has already passed the checks of that account, its own two-step verification included.
 *
 * How: the API of each app ends a sign-in in signed_in(), which calls two_step_ask() first. With the second step on, no
 * session is made: the answer is {ok: false, error: "second_step", step}, and this browser gets a cookie (TWO_STEP_COOKIE)
 * that only says which sign-in is waiting (TWO_STEP_MINUTES). auth.2fa.verify proves the second step and makes the session.
 * identity.js shows the window (twostep.js) and gives the app the same answer as a sign-in without it.
 *
 * Routes (identity_route() of identity.php):
 *   POST auth.2fa.verify      {method: totp|code, code} or {method: key, credential}: ends the sign-in that is waiting
 *   GET  auth.2fa             what is set up for the signed-in account
 *   POST auth.2fa.open        {password}: the window that changes it; with the second step already on, it has to be proved too
 *   POST auth.2fa.prove       the same as auth.2fa.verify, for that window
 *   POST auth.2fa.totp.start  a new secret: {secret, uri}; auth.2fa.totp.on {code}: kept once a code of it is right
 *   POST auth.2fa.totp.off
 *   POST auth.2fa.key.start   the options of a new passkey; auth.2fa.key.add {credential, name}; auth.2fa.key.remove {id}
 *   POST auth.2fa.codes       new recovery codes (the old ones end)
 *   POST auth.2fa.off         no second step any more
 *
 * What is kept, next to the accounts (suite_table()): two_step (the secret of the app and the last code used: a code works
 * once), two_step_keys (the public keys), two_step_codes (SHA-256 of the recovery codes), two_step_waits (the sign-ins that
 * are waiting). The secret is encrypted when savschedules/credentials.php has $two_step_key (64 hexadecimal digits): if that
 * key is lost or changed the codes of the apps stop working, and the recovery codes and the passkeys still do.
 */

declare(strict_types=1);

const TWO_STEP_COOKIE = 'savoffice_step';
const TWO_STEP_MINUTES = 10;      // to prove the second step, and to change the settings
const TWO_STEP_TRIES = 8;         // wrong answers for one sign-in
const TWO_STEP_HOUR_TRIES = 10;   // wrong codes of the app for one account in an hour, whatever the address they come from
const TWO_STEP_KEYS_MAX = 10;
const TWO_STEP_CODES = 10;
const TWO_STEP_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 signs, without those that look alike

function two_step_t(string $name): string
{
    return suite_table($name, (string)(credentials()['name'] ?? ''));
}

function two_step_install(): void
{
    $a = suite_accounts();
    $p = $a ? $a['prefix'] : 'sch_';
    $u = t('users');
    $e = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
    $fk = fn(string $n) => "CONSTRAINT `fk_{$p}ts_$n` FOREIGN KEY (`user_id`) REFERENCES $u (`id`) ON DELETE CASCADE";
    db()->exec('CREATE TABLE IF NOT EXISTS ' . two_step_t('two_step') . " (
        `user_id` INT UNSIGNED NOT NULL PRIMARY KEY,
        `secret` VARCHAR(200) NULL COMMENT 'of the app with the codes: p: as it is, e: encrypted',
        `last_step` BIGINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'the last code used, as its interval of 30 seconds',
        `fails` INT UNSIGNED NOT NULL DEFAULT 0,
        `fails_at` DATETIME NULL,
        `created_at` DATETIME NOT NULL,
        {$fk('user')}
    ) $e");
    db()->exec('CREATE TABLE IF NOT EXISTS ' . two_step_t('two_step_keys') . " (
        `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        `user_id` INT UNSIGNED NOT NULL,
        `cred_hash` CHAR(64) NOT NULL,
        `cred` VARCHAR(1400) NOT NULL COMMENT 'base64url',
        `public_key` TEXT NOT NULL COMMENT 'PEM',
        `transports` VARCHAR(100) NOT NULL DEFAULT '',
        `counter` INT UNSIGNED NOT NULL DEFAULT 0,
        `name` VARCHAR(80) NOT NULL DEFAULT '',
        `created_at` DATETIME NOT NULL,
        `used_at` DATETIME NULL,
        UNIQUE KEY `uq_cred` (`cred_hash`), KEY `ix_user` (`user_id`),
        {$fk('keys')}
    ) $e");
    db()->exec('CREATE TABLE IF NOT EXISTS ' . two_step_t('two_step_codes') . " (
        `user_id` INT UNSIGNED NOT NULL,
        `code_hash` CHAR(64) NOT NULL,
        PRIMARY KEY (`user_id`, `code_hash`),
        {$fk('codes')}
    ) $e");
    db()->exec('CREATE TABLE IF NOT EXISTS ' . two_step_t('two_step_waits') . " (
        `token_hash` CHAR(64) NOT NULL PRIMARY KEY,
        `kind` VARCHAR(10) NOT NULL COMMENT 'login: a sign-in; link: SavAccount to be joined; manage: the settings',
        `user_id` INT UNSIGNED NOT NULL,
        `ref` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'link: the row of the identity table',
        `proved` TINYINT(1) NOT NULL DEFAULT 0,
        `challenge` VARCHAR(64) NOT NULL DEFAULT '',
        `secret` VARCHAR(200) NULL COMMENT 'manage: the new secret, until a code of it is right',
        `tries` TINYINT UNSIGNED NOT NULL DEFAULT 0,
        `created_at` DATETIME NOT NULL,
        `expires_at` DATETIME NOT NULL,
        KEY `ix_expires` (`expires_at`),
        {$fk('waits')}
    ) $e");
}

/** A query on these tables: they are made the first time one is missing. */
function two_step_q(string $sql, array $args = []): PDOStatement
{
    try {
        return ident_q($sql, $args);
    } catch (PDOException $e) {
        if ($e->getCode() !== '42S02') throw $e;
        two_step_install();
        return ident_q($sql, $args);
    }
}

// ---------------------------------------------------------------- what is set up

/** {on, totp, keys: [{id, name, created, used}], codes: how many are left}. */
function two_step_state(int $uid): array
{
    $totp = (bool)two_step_q('SELECT secret IS NOT NULL FROM ' . two_step_t('two_step') . ' WHERE user_id = ?', [$uid])->fetchColumn();
    $iso = fn(?string $x) => $x ? str_replace(' ', 'T', $x) . 'Z' : null;
    $keys = array_map(fn($k) => ['id' => (int)$k['id'], 'name' => $k['name'], 'created' => $iso($k['created_at']), 'used' => $iso($k['used_at'])],
        two_step_q('SELECT id, name, created_at, used_at FROM ' . two_step_t('two_step_keys') . ' WHERE user_id = ? ORDER BY id', [$uid])->fetchAll());
    $on = $totp || $keys;
    return ['on' => $on, 'totp' => $totp, 'keys' => $keys, 'codes' => $on ? (int)two_step_q('SELECT COUNT(*) FROM ' . two_step_t('two_step_codes') . ' WHERE user_id = ?', [$uid])->fetchColumn() : 0];
}

function two_step_on(int $uid): bool
{
    return (bool)two_step_q('SELECT (SELECT COUNT(*) FROM ' . two_step_t('two_step') . ' WHERE user_id = ? AND secret IS NOT NULL) + (SELECT COUNT(*) FROM ' . two_step_t('two_step_keys') . ' WHERE user_id = ?)', [$uid, $uid])->fetchColumn();
}

/** Nothing set up any more (also done by the masters for who lost everything: savdrive/api/users.php). */
function two_step_clear(int $uid): void
{
    foreach (['two_step', 'two_step_keys', 'two_step_codes', 'two_step_waits'] as $x) two_step_q('DELETE FROM ' . two_step_t($x) . ' WHERE user_id = ?', [$uid]);
}

// ---------------------------------------------------------------- what is waiting

function two_step_cookie(string $value, int $expires): void
{
    setcookie(TWO_STEP_COOKIE, $value, ['expires' => $expires, 'path' => app_base_path(), 'secure' => is_https(), 'httponly' => true, 'samesite' => 'Lax']);
    $_COOKIE[TWO_STEP_COOKIE] = $value;
}

function two_step_wait(string $kind, int $uid, int $ref = 0, bool $proved = false): array
{
    two_step_q('DELETE FROM ' . two_step_t('two_step_waits') . ' WHERE expires_at < UTC_TIMESTAMP()');
    $old = two_step_row();
    if ($old) two_step_done($old);
    $token = bin2hex(random_bytes(32));
    two_step_q('INSERT INTO ' . two_step_t('two_step_waits') . ' (token_hash, kind, user_id, ref, proved, challenge, created_at, expires_at) VALUES (?,?,?,?,?,?,?,?)',
        [hash('sha256', $token), $kind, $uid, $ref, $proved ? 1 : 0, ident_b64u(random_bytes(32)), now_utc(), gmdate('Y-m-d H:i:s', time() + TWO_STEP_MINUTES * 60)]);
    two_step_cookie($token, time() + TWO_STEP_MINUTES * 60);
    return two_step_row();
}

function two_step_row(): ?array
{
    $token = $_COOKIE[TWO_STEP_COOKIE] ?? '';
    if (!is_string($token) || !preg_match('/^[a-f0-9]{64}$/', $token)) return null;
    return two_step_q('SELECT * FROM ' . two_step_t('two_step_waits') . ' WHERE token_hash = ? AND expires_at > UTC_TIMESTAMP()', [hash('sha256', $token)])->fetch() ?: null;
}

function two_step_done(array $row): void
{
    two_step_q('DELETE FROM ' . two_step_t('two_step_waits') . ' WHERE token_hash = ?', [$row['token_hash']]);
    two_step_cookie('', time() - 3600);
}

/** What the window needs to ask for the second step. */
function two_step_info(array $row): array
{
    $uid = (int)$row['user_id'];
    $s = two_step_state($uid);
    $keys = $s['keys'] ? two_step_q('SELECT cred, transports FROM ' . two_step_t('two_step_keys') . ' WHERE user_id = ? ORDER BY id', [$uid])->fetchAll() : [];
    return ['totp' => $s['totp'], 'codes' => $s['codes'] > 0, 'key' => $keys ? ['challenge' => $row['challenge'], 'rpId' => two_step_rp(), 'timeout' => 120000, 'userVerification' => 'preferred',
        'allowCredentials' => array_map(fn($k) => ['type' => 'public-key', 'id' => $k['cred']] + ($k['transports'] !== '' ? ['transports' => explode(',', $k['transports'])] : []), $keys)] : null];
}

/**
 * Called before the session is made (signed_in() of every app, auth.link): nothing when the account has no second step;
 * otherwise it answers that it is needed, and the request ends here.
 */
function two_step_ask(int $uid, string $kind = 'login', int $ref = 0): void
{
    if (!two_step_on($uid)) return;
    send_json(['ok' => false, 'error' => 'second_step', 'step' => two_step_info(two_step_wait($kind, $uid, $ref))]);
}

// ---------------------------------------------------------------- the codes of the app (TOTP, RFC 6238: SHA-1, 6 digits, 30 seconds)

function two_step_base32(string $bytes): string
{
    $abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    $bits = '';
    foreach (str_split($bytes) as $c) $bits .= str_pad(decbin(ord($c)), 8, '0', STR_PAD_LEFT);
    return implode('', array_map(fn($x) => $abc[bindec(str_pad($x, 5, '0'))], str_split($bits, 5)));
}

function two_step_unbase32(string $s): string
{
    $bits = '';
    foreach (str_split($s) as $c) $bits .= str_pad(decbin((int)strpos('ABCDEFGHIJKLMNOPQRSTUVWXYZ234567', $c)), 5, '0', STR_PAD_LEFT);
    return implode('', array_map(fn($x) => chr(bindec($x)), array_filter(str_split($bits, 8), fn($x) => strlen($x) === 8)));
}

function two_step_totp(string $secret, int $step): string
{
    $h = hash_hmac('sha1', pack('J', $step), two_step_unbase32($secret), true);
    $o = ord($h[19]) & 15;
    return str_pad((string)((unpack('N', substr($h, $o, 4))[1] & 0x7fffffff) % 1000000), 6, '0', STR_PAD_LEFT);
}

/** The interval a code belongs to (the one of now, the one before and the one after: clocks differ), or null. */
function two_step_totp_step(string $secret, string $code): ?int
{
    $now = intdiv(time(), 30);
    $found = null;
    foreach ([$now - 1, $now, $now + 1] as $step) if (hash_equals(two_step_totp($secret, $step), $code)) $found = $step;
    return $found;
}

/** $two_step_key of savschedules/credentials.php (32 bytes), or null: the secrets are kept as they are. */
function two_step_key(): ?string
{
    static $key = false;
    if ($key !== false) return $key;
    $file = (getenv('SAVOFFICE_CREDENTIALS') ?: getenv('SAVSCHEDULES_CREDENTIALS')) ?: dirname(__DIR__) . '/savschedules/credentials.php';
    $read = static function (string $file): string {
        $two_step_key = '';
        require $file;
        return (string)$two_step_key;
    };
    $hex = is_file($file) ? $read($file) : '';
    return $key = preg_match('/^[a-f0-9]{64}$/i', $hex) && function_exists('sodium_crypto_secretbox') ? hex2bin($hex) : null;
}

function two_step_seal(string $secret): string
{
    $key = two_step_key();
    if ($key === null) return 'p:' . $secret;
    $n = random_bytes(SODIUM_CRYPTO_SECRETBOX_NONCEBYTES);
    return 'e:' . base64_encode($n . sodium_crypto_secretbox($secret, $n, $key));
}

function two_step_open(string $kept): ?string
{
    if (strpos($kept, 'p:') === 0) return substr($kept, 2);
    $key = two_step_key();
    $raw = base64_decode(substr($kept, 2), true);
    if ($key === null || $raw === false || strlen($raw) <= SODIUM_CRYPTO_SECRETBOX_NONCEBYTES) {
        error_log('SavOffice: a two-step secret cannot be opened ($two_step_key of savschedules/credentials.php)');
        return null;
    }
    $out = sodium_crypto_secretbox_open(substr($raw, SODIUM_CRYPTO_SECRETBOX_NONCEBYTES), substr($raw, 0, SODIUM_CRYPTO_SECRETBOX_NONCEBYTES), $key);
    return $out === false ? null : $out;
}

/**
 * A code of the app of this account: right, and never used before. Every try is counted first, for the account and not only
 * for the address it comes from: guessing six digits from many addresses has to stay hopeless.
 */
function two_step_check_totp(int $uid, string $code): bool
{
    $T = two_step_t('two_step');
    $code = preg_replace('/\D/', '', $code);
    if (strlen($code) !== 6) return false;
    $kept = two_step_q("SELECT secret FROM $T WHERE user_id = ?", [$uid])->fetchColumn();
    if (!$kept) return false;
    $hour = gmdate('Y-m-d H:i:s', time() - 3600);
    two_step_q("UPDATE $T SET fails = 0, fails_at = NULL WHERE user_id = ? AND fails_at < ?", [$uid, $hour]);
    if (two_step_q("UPDATE $T SET fails = fails + 1, fails_at = COALESCE(fails_at, ?) WHERE user_id = ? AND fails < ?", [now_utc(), $uid, TWO_STEP_HOUR_TRIES])->rowCount() !== 1) ident_fail('second_wait', 429);
    $secret = two_step_open((string)$kept);
    $step = $secret !== null ? two_step_totp_step($secret, $code) : null;
    if ($step !== null && two_step_q("UPDATE $T SET last_step = ?, fails = fails - 1 WHERE user_id = ? AND last_step < ?", [$step, $uid, $step])->rowCount() === 1) return true;
    // whoever gets here knows the password: told once, when the tries of the hour are over
    if ((int)two_step_q("SELECT fails FROM $T WHERE user_id = ?", [$uid])->fetchColumn() === TWO_STEP_HOUR_TRIES) two_step_mail($uid, 'tries');
    return false;
}

// ---------------------------------------------------------------- recovery codes

function two_step_code_hash(int $uid, string $code): string
{
    return hash('sha256', 'savoffice-recovery|' . $uid . '|' . $code);
}

/** New ones, shown once: the old ones end. 12 signs of 32: 60 bits each. */
function two_step_new_codes(int $uid): array
{
    $C = two_step_t('two_step_codes');
    two_step_q("DELETE FROM $C WHERE user_id = ?", [$uid]);
    $out = [];
    while (count($out) < TWO_STEP_CODES) {
        $c = '';
        for ($i = 0; $i < 12; $i++) $c .= TWO_STEP_ALPHABET[random_int(0, 31)];
        two_step_q("INSERT INTO $C (user_id, code_hash) VALUES (?, ?)", [$uid, two_step_code_hash($uid, $c)]);
        $out[] = implode('-', str_split($c, 4));
    }
    return $out;
}

/** A recovery code: it works once. */
function two_step_use_code(int $uid, string $code): bool
{
    $c = preg_replace('/[^A-Z0-9]/', '', strtoupper($code));
    if (strlen($c) !== 12) return false;
    if (two_step_q('DELETE FROM ' . two_step_t('two_step_codes') . ' WHERE user_id = ? AND code_hash = ?', [$uid, two_step_code_hash($uid, $c)])->rowCount() !== 1) return false;
    two_step_mail($uid, 'code');
    return true;
}

// ---------------------------------------------------------------- passkeys and security keys (WebAuthn)

/** The name passkeys belong to: the host of this site. */
function two_step_rp(): string
{
    return strtolower((string)parse_url(app_url(), PHP_URL_HOST));
}

function two_step_origin(): string
{
    $u = parse_url(app_url());
    return strtolower($u['scheme'] . '://' . $u['host']) . (isset($u['port']) ? ':' . $u['port'] : '');
}

function two_step_b64d($v, int $max): ?string
{
    if (!is_string($v) || $v === '' || strlen($v) > $max || !preg_match('/^[A-Za-z0-9_-]+$/', $v)) return null;
    $x = base64_decode(strtr($v, '-_', '+/'), true);
    return $x === false ? null : $x;
}

/** What the browser signed: this request ($type and challenge), on this site. Null when it is not. */
function two_step_client($v, string $type, string $challenge): ?string
{
    $raw = two_step_b64d($v, 4000);
    $c = $raw !== null ? json_decode($raw, true) : null;
    $ok = is_array($c) && ($c['type'] ?? '') === $type && is_string($c['challenge'] ?? null) && $challenge !== '' && hash_equals($challenge, rtrim($c['challenge'], '='))
        && is_string($c['origin'] ?? null) && strtolower($c['origin']) === two_step_origin() && empty($c['crossOrigin']);
    return $ok ? $raw : null;
}

/** {flags, counter, rest} of the authenticator data, when it is about this site and the person was there; null otherwise. */
function two_step_auth_data(?string $d): ?array
{
    if ($d === null || strlen($d) < 37 || !hash_equals(hash('sha256', two_step_rp(), true), substr($d, 0, 32))) return null;
    $flags = ord($d[32]);
    return $flags & 1 ? ['flags' => $flags, 'counter' => unpack('N', substr($d, 33, 4))[1], 'rest' => substr($d, 37)] : null;
}

/** The answer of a passkey of this account to the challenge of this sign-in. */
function two_step_check_key(array $row, $cred): bool
{
    if (!is_array($cred)) return false;
    $K = two_step_t('two_step_keys');
    $id = two_step_b64d($cred['id'] ?? null, 1400);
    $k = $id !== null ? two_step_q("SELECT * FROM $K WHERE cred_hash = ? AND user_id = ?", [hash('sha256', $id), $row['user_id']])->fetch() : null;
    // one answer for each challenge, right or wrong
    if (two_step_q('UPDATE ' . two_step_t('two_step_waits') . " SET challenge = '' WHERE token_hash = ? AND challenge = ?", [$row['token_hash'], $row['challenge']])->rowCount() !== 1) return false;
    $client = two_step_client($cred['client'] ?? null, 'webauthn.get', (string)$row['challenge']);
    $raw = two_step_b64d($cred['auth'] ?? null, 4000);
    $auth = two_step_auth_data($raw);
    $sig = two_step_b64d($cred['signature'] ?? null, 2000);
    if (!$k || $client === null || !$auth || $sig === null) return false;
    $pub = openssl_pkey_get_public((string)$k['public_key']);
    if (!$pub || openssl_verify($raw . hash('sha256', $client, true), $sig, $pub, OPENSSL_ALGO_SHA256) !== 1) return false;
    // a counter that goes back is a copy of the key (those synced between devices always say 0)
    if (($auth['counter'] > 0 || (int)$k['counter'] > 0) && $auth['counter'] <= (int)$k['counter']) return false;
    two_step_q("UPDATE $K SET counter = ?, used_at = ? WHERE id = ?", [$auth['counter'], now_utc(), $k['id']]);
    return true;
}

/** A new passkey, from what the browser made for this challenge: kept with its public key. */
function two_step_add_key(array $row, $cred, string $name): void
{
    $uid = (int)$row['user_id'];
    $K = two_step_t('two_step_keys');
    if (!is_array($cred)) ident_fail('bad_request', 422);
    two_step_q('UPDATE ' . two_step_t('two_step_waits') . " SET challenge = '' WHERE token_hash = ?", [$row['token_hash']]);
    $id = two_step_b64d($cred['id'] ?? null, 1400);
    $client = two_step_client($cred['client'] ?? null, 'webauthn.create', (string)$row['challenge']);
    $auth = two_step_auth_data(two_step_b64d($cred['auth'] ?? null, 8000));
    $der = two_step_b64d($cred['key'] ?? null, 4000);
    if ($id === null || $client === null || !$auth || $der === null || !($auth['flags'] & 64) || strlen($auth['rest']) < 18) ident_fail('key_failed', 422);
    $n = unpack('n', substr($auth['rest'], 16, 2))[1];
    if (!hash_equals(substr($auth['rest'], 18, $n), $id)) ident_fail('key_failed', 422);
    $pem = "-----BEGIN PUBLIC KEY-----\n" . chunk_split(base64_encode($der), 64, "\n") . "-----END PUBLIC KEY-----\n";
    $pub = openssl_pkey_get_public($pem);
    $d = $pub ? openssl_pkey_get_details($pub) : null;
    $good = $d && (($d['type'] === OPENSSL_KEYTYPE_EC && ($d['ec']['curve_name'] ?? '') === 'prime256v1') || ($d['type'] === OPENSSL_KEYTYPE_RSA && $d['bits'] >= 2048));
    if (!$good) ident_fail('key_failed', 422);
    if ((int)two_step_q("SELECT COUNT(*) FROM $K WHERE user_id = ?", [$uid])->fetchColumn() >= TWO_STEP_KEYS_MAX) ident_fail('key_full', 409);
    if (two_step_q("SELECT 1 FROM $K WHERE cred_hash = ?", [hash('sha256', $id)])->fetchColumn()) ident_fail('key_have', 409);
    $tr = array_filter(is_array($cred['transports'] ?? null) ? $cred['transports'] : [], fn($x) => is_string($x) && preg_match('/^[a-z-]{2,12}$/', $x));
    two_step_q("INSERT INTO $K (user_id, cred_hash, cred, public_key, transports, counter, name, created_at) VALUES (?,?,?,?,?,?,?,?)",
        [$uid, hash('sha256', $id), $cred['id'], $pem, implode(',', array_slice($tr, 0, 6)), $auth['counter'], $name !== '' ? $name : 'Passkey', now_utc()]);
}

// ---------------------------------------------------------------- emails

/** on, off, tries (too many wrong codes: somebody knows the password), code (a recovery code was used), reset (by an administrator). */
function two_step_mail(int $uid, string $what): void
{
    $u = ident_user('id = ?', [$uid]);
    if (!$u) return;
    $it = ($u['ui_lang'] ?? '') === 'it';
    $not = $it ? 'Se non sei stato tu, cambia subito la password di SavOffice.' : 'If it wasn’t you, change your SavOffice password now.';
    $x = [
        'on' => [$it ? 'Verifica in due passaggi attiva' : 'Two-step verification is on', $it ? 'Da ora, per entrare in SavOffice con email e password serve anche il secondo passaggio. Conserva i codici di recupero fuori da SavOffice.' : 'From now on, signing in to SavOffice with email and password asks for the second step too. Keep your recovery codes outside SavOffice.', $not],
        'off' => [$it ? 'Verifica in due passaggi disattivata' : 'Two-step verification is off', $it ? 'Per entrare in SavOffice bastano di nuovo email e password.' : 'Email and password are enough again to sign in to SavOffice.', $not],
        'tries' => [$it ? 'Qualcuno conosce la tua password di SavOffice?' : 'Does somebody know your SavOffice password?', $it ? 'Qualcuno ha scritto la tua password giusta e poi tanti codici sbagliati. Non è entrato.' : 'Somebody typed your correct password and then many wrong codes. They did not get in.', $not],
        'code' => [$it ? 'Un codice di recupero è stato usato' : 'A recovery code was used', $it ? 'Un codice di recupero del tuo account SavOffice è appena stato usato: non vale più. In «Modi per entrare» puoi crearne di nuovi.' : 'A recovery code of your SavOffice account has just been used: it no longer works. You can make new ones under “Ways to sign in”.', $not],
    ][$what] ?? null;
    if ($x && ident('name')) ident_mail($u, $x[0], [$x[1], $x[2]]);
}

// ---------------------------------------------------------------- routes

const TWO_STEP_ROUTES = ['auth.2fa', 'auth.2fa.verify', 'auth.2fa.open', 'auth.2fa.prove', 'auth.2fa.totp.start', 'auth.2fa.totp.on', 'auth.2fa.totp.off', 'auth.2fa.key.start', 'auth.2fa.key.add', 'auth.2fa.key.remove', 'auth.2fa.codes', 'auth.2fa.off'];

/** The second step of what is waiting, from the request: counted before it is compared. It answers by itself when it is wrong. */
function two_step_prove(array $row): void
{
    if (too_many_attempts('second', 30, 15)) ident_fail('rate_limited', 429);
    if (two_step_q('UPDATE ' . two_step_t('two_step_waits') . ' SET tries = tries + 1 WHERE token_hash = ? AND tries < ?', [$row['token_hash'], TWO_STEP_TRIES])->rowCount() !== 1) {
        two_step_done($row);
        ident_fail('second_expired', 410);
    }
    $b = body();
    $uid = (int)$row['user_id'];
    $m = (string)($b['method'] ?? '');
    $code = is_string($b['code'] ?? null) ? mb_substr($b['code'], 0, 40) : '';
    $ok = $m === 'totp' ? two_step_check_totp($uid, $code) : ($m === 'code' ? two_step_use_code($uid, $code) : ($m === 'key' && two_step_check_key($row, $b['credential'] ?? null)));
    if ($ok) return;
    record_attempt('second');
    // the challenge of a passkey works once: a new one to try again
    if ($m === 'key') {
        $row['challenge'] = ident_b64u(random_bytes(32));
        two_step_q('UPDATE ' . two_step_t('two_step_waits') . ' SET challenge = ? WHERE token_hash = ?', [$row['challenge'], $row['token_hash']]);
        send_json(['ok' => false, 'error' => 'key_failed', 'step' => two_step_info($row)], 422);
    }
    ident_fail('second_wrong', 422);
}

/** The window of the settings is open and proved, by the signed-in account: its row. */
function two_step_manage(): array
{
    $me = (ident('writer'))();
    $row = two_step_row();
    if (!$row || $row['kind'] !== 'manage' || (int)$row['user_id'] !== (int)$me['id'] || !$row['proved']) ident_fail('second_expired', 410);
    return $row;
}

/** The answer after a change: the state, and the recovery codes when the second step has just been turned on. */
function two_step_changed(int $uid, bool $was): void
{
    $now = two_step_on($uid);
    $codes = null;
    if ($now && !$was) {
        $codes = two_step_new_codes($uid);
        two_step_mail($uid, 'on');
    } elseif (!$now && $was) {
        two_step_q('DELETE FROM ' . two_step_t('two_step_codes') . ' WHERE user_id = ?', [$uid]);
        two_step_mail($uid, 'off');
    }
    send_json(['ok' => true, 'state' => two_step_state($uid)] + ($codes ? ['recovery' => $codes] : []));
}

function two_step_route(string $r): void
{
    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== ($r === 'auth.2fa' ? 'GET' : 'POST')) ident_fail('bad_request', 405);
    $W = two_step_t('two_step_waits');

    switch ($r) {
        case 'auth.2fa':
            $u = current_user();
            if (!$u || $u['status'] !== 'active') ident_fail('unauthenticated', 401);
            send_json(['ok' => true, 'password' => ($u['password_hash'] ?? '') !== '', 'savaccount' => !empty($u['sav_sub'])] + two_step_state((int)$u['id']));

        case 'auth.2fa.verify':
            $row = two_step_row();
            if (!$row || $row['kind'] === 'manage') ident_fail('second_expired', 410);
            $u = ident_user('id = ?', [$row['user_id']]);
            if (!$u || $u['status'] !== 'active') ident_fail('disabled', 403);
            two_step_prove($row);
            // once: two answers at the same time make one session
            if (two_step_q("DELETE FROM $W WHERE token_hash = ?", [$row['token_hash']])->rowCount() !== 1) ident_fail('second_expired', 410);
            two_step_cookie('', time() - 3600);
            if ($row['kind'] === 'link') { // the account was proved before (auth.link): now SavAccount is joined to it
                $link = ident_row('ident');
                if (!$link || (int)$link['id'] !== (int)$row['ref'] || (int)$link['user_id'] !== (int)$u['id']) ident_fail('link_expired', 410);
                ident_join($link, $u);
            }
            ident_done((int)$u['id'], []);

        case 'auth.2fa.open':
            $me = (ident('writer'))();
            if (too_many_attempts('login', 10, 15)) ident_fail('rate_limited', 429);
            $u = ident_user('id = ?', [$me['id']]);
            if (empty($u['email_verified_at'])) ident_fail('email_unverified', 403);
            if (($u['password_hash'] ?? '') === '') ident_fail('no_password', 422);
            if (!password_verify((string)(body()['password'] ?? ''), $u['password_hash'])) {
                record_attempt('login');
                ident_fail('bad_password', 422);
            }
            $on = two_step_on((int)$u['id']);
            $row = two_step_wait('manage', (int)$u['id'], 0, !$on);
            send_json(['ok' => true, 'state' => two_step_state((int)$u['id']), 'step' => $on ? two_step_info($row) : null]);

        case 'auth.2fa.prove':
            $me = (ident('writer'))();
            $row = two_step_row();
            if (!$row || $row['kind'] !== 'manage' || (int)$row['user_id'] !== (int)$me['id']) ident_fail('second_expired', 410);
            two_step_prove($row);
            two_step_q("UPDATE $W SET proved = 1 WHERE token_hash = ?", [$row['token_hash']]);
            send_json(['ok' => true, 'state' => two_step_state((int)$me['id'])]);

        case 'auth.2fa.totp.start':
            $row = two_step_manage();
            $secret = two_step_base32(random_bytes(20));
            two_step_q("UPDATE $W SET secret = ? WHERE token_hash = ?", [two_step_seal($secret), $row['token_hash']]);
            $u = ident_user('id = ?', [$row['user_id']]);
            send_json(['ok' => true, 'secret' => $secret, 'uri' => 'otpauth://totp/SavOffice:' . rawurlencode((string)$u['email']) . '?secret=' . $secret . '&issuer=SavOffice']);

        case 'auth.2fa.totp.on':
            $row = two_step_manage();
            $uid = (int)$row['user_id'];
            $secret = $row['secret'] !== null ? two_step_open((string)$row['secret']) : null;
            $step = $secret !== null ? two_step_totp_step($secret, preg_replace('/\D/', '', (string)(body()['code'] ?? ''))) : null;
            if ($step === null) ident_fail('second_wrong', 422);
            $was = two_step_on($uid);
            two_step_q('INSERT INTO ' . two_step_t('two_step') . ' (user_id, secret, last_step, created_at) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE secret = VALUES(secret), last_step = VALUES(last_step), fails = 0, fails_at = NULL',
                [$uid, $row['secret'], $step, now_utc()]);
            two_step_q("UPDATE $W SET secret = NULL WHERE token_hash = ?", [$row['token_hash']]);
            two_step_changed($uid, $was);

        case 'auth.2fa.totp.off':
            $row = two_step_manage();
            two_step_q('DELETE FROM ' . two_step_t('two_step') . ' WHERE user_id = ?', [$row['user_id']]);
            two_step_changed((int)$row['user_id'], true);

        case 'auth.2fa.key.start':
            $row = two_step_manage();
            $challenge = ident_b64u(random_bytes(32));
            two_step_q("UPDATE $W SET challenge = ? WHERE token_hash = ?", [$challenge, $row['token_hash']]);
            $u = ident_user('id = ?', [$row['user_id']]);
            send_json(['ok' => true, 'options' => ['rp' => ['id' => two_step_rp(), 'name' => 'SavOffice'], 'challenge' => $challenge, 'timeout' => 120000, 'attestation' => 'none',
                'user' => ['id' => ident_b64u(hash('sha256', 'savoffice-sign-in|' . $u['id'], true)), 'name' => $u['email'], 'displayName' => 'SavOffice'],
                'pubKeyCredParams' => [['type' => 'public-key', 'alg' => -7], ['type' => 'public-key', 'alg' => -257]],
                'authenticatorSelection' => ['residentKey' => 'discouraged', 'userVerification' => 'preferred'],
                'excludeCredentials' => array_map(fn($c) => ['type' => 'public-key', 'id' => $c], two_step_q('SELECT cred FROM ' . two_step_t('two_step_keys') . ' WHERE user_id = ?', [$u['id']])->fetchAll(PDO::FETCH_COLUMN))]]);

        case 'auth.2fa.key.add':
            $row = two_step_manage();
            $was = two_step_on((int)$row['user_id']);
            two_step_add_key($row, body()['credential'] ?? null, s(body(), 'name', 80));
            two_step_changed((int)$row['user_id'], $was);

        case 'auth.2fa.key.remove':
            $row = two_step_manage();
            $was = two_step_on((int)$row['user_id']);
            two_step_q('DELETE FROM ' . two_step_t('two_step_keys') . ' WHERE id = ? AND user_id = ?', [(int)(body()['id'] ?? 0), $row['user_id']]);
            two_step_changed((int)$row['user_id'], $was);

        case 'auth.2fa.codes':
            $row = two_step_manage();
            if (!two_step_on((int)$row['user_id'])) ident_fail('bad_request', 409);
            $codes = two_step_new_codes((int)$row['user_id']);
            send_json(['ok' => true, 'state' => two_step_state((int)$row['user_id']), 'recovery' => $codes]);

        case 'auth.2fa.off':
            $row = two_step_manage();
            $uid = (int)$row['user_id'];
            two_step_clear($uid);
            two_step_cookie('', time() - 3600);
            two_step_mail($uid, 'off');
            send_json(['ok' => true, 'state' => two_step_state($uid)]);
    }
}
