<?php
/*
 * Daily clean-up: see README.md.
 * Deletes expired sessions and old sign-in attempts of the apps. It never touches the users' own data.
 * SavNewsletters also deletes the subscriptions never confirmed within PENDING_SUBSCRIBER_DAYS (as its terms promise)
 * and the expired email-confirmation links of accounts.
 * SavDocuments, SavSpreadsheets and SavBooks also delete the documents (workbooks, books) left in the trash for TRASH_DAYS, the accounts never confirmed within 7 days (as
 * its privacy notice promises), expired links and who was present in a document.
 * SavPresentations also deletes what its privacy notice promises: the trash after TRASH_DAYS, the accounts never confirmed,
 * the log of the live changes after 2 days, reports and admin log after 2 years, expired links.
 * SavPresentations, SavWhiteboard and SavSplits: the files still in their old storage folders move to the storage folder
 * of SavDrive (../identity/storage.php), where they are kept now.
 *
 * URL:          https://www.savoffice.eu/cron/cleanup.php?key=SECRET_KEY
 * Command line: php cleanup.php (no key needed)
 */

require_once __DIR__ . '/../identity/suite.php'; // the accounts of the suite of SavOffice
require_once __DIR__ . '/../identity/storage.php'; // the files of SavOffice, in the storage folder of SavDrive

const APPS = ['savnewsletters' => 'on_', 'savdocuments' => 'sd_', 'savbooks' => 'sb_', 'savspreadsheets' => 'ss_', 'savpresentations' => 'sp_', 'savschedules' => 'sch_', 'savdrive' => 'dr_']; // project => default table prefix
const NO_SESSION_DETAILS = ['savnewsletters', 'savdocuments', 'savbooks', 'savspreadsheets', 'savpresentations', 'savschedules', 'savdrive']; // these apps never stored the IP and browser on their sessions: no such columns
// these apps use the accounts of the whole suite (../identity/suite.php): sessions, accounts never confirmed and email links
// are cleaned once, with SavSchedules (whose tables they are); here only what is their own
const SUITE_MEMBERS = ['savdocuments', 'savspreadsheets', 'savbooks', 'savpresentations', 'savdrive', 'savnewsletters'];
const BORROWED = ['savbooks' => 'savdocuments', 'savdrive' => 'savdocuments']; // without a credentials.php of their own, SavBooks and SavDrive use the database of SavDocuments, always with their own prefix
const ATTEMPT_RETENTION_HOURS = 2; // the longest rate limit looks back 60 minutes: older IPs serve no purpose
const TRASH_DAYS = 30; // SavDocuments, SavSpreadsheets, SavPresentations and SavSchedules: what is in the trash
const PENDING_SUBSCRIBER_DAYS = 7; // SavNewsletters: a confirmation link works 7 days, then the address is forgotten

header('Content-Type: application/json');
header('X-Robots-Tag: noindex, nofollow');

function finish($status, $body)
{
    http_response_code($status);
    echo json_encode($body, JSON_PRETTY_PRINT) . "\n";
    exit($status === 200 ? 0 : 1);
}

function connectTo($host, $port, $name, $user, $pass)
{
    return new PDO("mysql:host=$host;port=$port;dbname=$name;charset=utf8mb4", $user, $pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_TIMEOUT => 10,
    ]);
}

function cleanTables($db, $prefix, $attemptsTable, $anonymise = true)
{
    return [
        'sessions_anonymised' => $anonymise ? $db->exec("UPDATE `{$prefix}auth_tokens` SET ip = '', user_agent = '' WHERE ip <> '' OR user_agent <> ''") : 0,
        'sessions' => $db->exec("DELETE FROM `{$prefix}auth_tokens` WHERE expires_at < UTC_TIMESTAMP()"),
        'attempts' => $attemptsTable !== null ? $db->exec("DELETE FROM `{$prefix}{$attemptsTable}` WHERE created_at < UTC_TIMESTAMP() - INTERVAL " . ATTEMPT_RETENTION_HOURS . " HOUR") : 0,
    ];
}

function validPrefix($prefix, $default)
{
    return preg_match('/^[A-Za-z0-9_]{0,20}$/', (string)$prefix) ? $prefix : $default;
}

// Each app has its own credentials.php: its variables stay inside this function
function cleanApp($project, $defaultPrefix)
{
    $file = __DIR__ . "/../$project/credentials.php";
    $borrowed = !is_file($file) && isset(BORROWED[$project]);
    if ($borrowed) $file = __DIR__ . '/../' . BORROWED[$project] . '/credentials.php';
    if (!is_file($file)) throw new RuntimeException("$project/credentials.php not found");
    $table_prefix = $defaultPrefix;
    require $file;
    if ($borrowed) $table_prefix = $defaultPrefix;
    $host = (string)$localhost_db;
    $port = 3306;
    if (preg_match('/^(.+):(\d+)$/', $host, $m)) {
        $host = $m[1];
        $port = (int)$m[2];
    }
    $prefix = validPrefix($table_prefix ?: $defaultPrefix, $defaultPrefix);
    $db = connectTo($host, $port, $database_name, $username_db, $password_db);
    $suite = in_array($project, SUITE_MEMBERS, true);
    $result = $suite
        ? ['attempts' => $db->exec("DELETE FROM `{$prefix}attempts` WHERE created_at < UTC_TIMESTAMP() - INTERVAL " . ATTEMPT_RETENTION_HOURS . " HOUR")]
        : cleanTables($db, $prefix, 'attempts', !in_array($project, NO_SESSION_DETAILS, true));
    $users = $suite ? suite_table('users', (string)$database_name) : null; // the accounts of the suite, seen from this database
    if ($project === 'savnewsletters') {
        $result['pending_subscribers'] = $db->exec("DELETE FROM `{$prefix}subscribers` WHERE status = 'pending' AND COALESCE(confirm_sent_at, created_at) < UTC_TIMESTAMP() - INTERVAL " . PENDING_SUBSCRIBER_DAYS . " DAY");
    }
    if ($project === 'savdocuments' || $project === 'savspreadsheets' || $project === 'savbooks') { // SavSpreadsheets and SavBooks keep their workbooks and books in tables made the same way
        $result['trash'] = $db->exec("DELETE FROM `{$prefix}documents` WHERE deleted_at < UTC_TIMESTAMP() - INTERVAL " . TRASH_DAYS . " DAY");
        $result['links'] = $db->exec("DELETE FROM `{$prefix}invites` WHERE expires_at < UTC_TIMESTAMP()");
        if ($db->query("SHOW TABLES LIKE " . $db->quote(addcslashes($prefix, '_%') . 'identity'))->fetchColumn()) $result['sign_in_requests'] = $db->exec("DELETE FROM `{$prefix}identity` WHERE expires_at < UTC_TIMESTAMP()"); // made at the first SavAccount or Google sign-in
        $db->exec("DELETE FROM `{$prefix}presence` WHERE seen_at < UTC_TIMESTAMP() - INTERVAL 1 HOUR");
        // e-books of the shelf «To read» whose upload stopped halfway
        if ($project === 'savbooks' && $db->query("SHOW TABLES LIKE " . $db->quote(addcslashes($prefix, '_%') . 'epubs'))->fetchColumn()) $result['half_epubs'] = $db->exec("DELETE FROM `{$prefix}epubs` WHERE ready = 0 AND created_at < UTC_TIMESTAMP() - INTERVAL 1 DAY");
    }
    if ($project === 'savpresentations') {
        // as its privacy notice promises: trash 30 days, accounts never confirmed 7, live changes 2, reports and log 2 years
        $result['trash'] = $db->exec("DELETE FROM `{$prefix}decks` WHERE status = 'trashed' AND trashed_at < UTC_TIMESTAMP() - INTERVAL " . TRASH_DAYS . " DAY");
        $result['links'] = $db->exec("DELETE FROM `{$prefix}links` WHERE expires_at < UTC_TIMESTAMP() - INTERVAL 30 DAY");
        // pictures and videos of accounts deleted from another app of the suite: their rows went with the account, the files stay
        // on disk (<storage>/<2 letters>/<id>.bin): those older than a day with no row in media go. The storage is the one of
        // SavDrive (<its storage>/apps/savpresentations, ../identity/storage.php) unless credentials.php chose a folder
        $media = suite_storage_app('savpresentations', (string)($storage_dir ?? ''));
        $result['storage_moved'] = suite_storage_migrate(suite_storage_legacy('savpresentations', (string)($storage_dir ?? '')), $media);
        $gone = 0;
        foreach (glob($media . '/[0-9a-f][0-9a-f]/*.bin') ?: [] as $f) { // never storage/fonts: the fonts have a table of their own
            $id = basename($f, '.bin');
            if (!preg_match('/^[a-f0-9]{16,64}$/', $id) || @filemtime($f) > time() - 86400) continue;
            $st = $db->prepare("SELECT 1 FROM `{$prefix}media` WHERE id = ?");
            $st->execute([$id]);
            if (!$st->fetchColumn() && @unlink($f)) $gone++;
        }
        $result['orphan_media'] = $gone;
        $result['changes'] = $db->exec("DELETE FROM `{$prefix}ops` WHERE created_at < UTC_TIMESTAMP() - INTERVAL 2 DAY");
        $result['old_reports'] = $db->exec("DELETE FROM `{$prefix}reports` WHERE created_at < UTC_TIMESTAMP() - INTERVAL 2 YEAR") + $db->exec("DELETE FROM `{$prefix}audit` WHERE created_at < UTC_TIMESTAMP() - INTERVAL 2 YEAR");
        $db->exec("DELETE FROM `{$prefix}presence` WHERE seen_at < UTC_TIMESTAMP() - INTERVAL 1 HOUR");
        $db->exec("DELETE FROM `{$prefix}cache` WHERE expires_at < UTC_TIMESTAMP()");
        if ($db->query("SHOW TABLES LIKE " . $db->quote(addcslashes($prefix, '_%') . 'identity'))->fetchColumn()) $result['sign_in_requests'] = $db->exec("DELETE FROM `{$prefix}identity` WHERE expires_at < UTC_TIMESTAMP()"); // made at the first SavAccount or Google sign-in
    }
    if ($project === 'savdrive') {
        // as its privacy notice promises: trash 30 days (the files on disk too), uploads left half-way 24 hours,
        // temporary links as soon as they are over, accounts never confirmed 7 days. Files live in <storage>/<user id>/<bkey> ($storage_dir of its credentials.php)
        $store = rtrim((string)($storage_dir ?? '') ?: __DIR__ . '/../savdrive/storage', '/\\');
        $old = "UTC_TIMESTAMP() - INTERVAL " . TRASH_DAYS . " DAY";
        $gone = 0;
        foreach ($db->query("SELECT user_id, bkey FROM `{$prefix}nodes` WHERE trashed_at < $old AND bkey IS NOT NULL")->fetchAll(PDO::FETCH_ASSOC) as $f) {
            if (preg_match('/^[a-f0-9]{32}$/', (string)$f['bkey']) && @unlink($store . '/' . (int)$f['user_id'] . '/' . $f['bkey'])) { $gone++; @unlink($store . '/' . (int)$f['user_id'] . '/' . $f['bkey'] . '.t.jpg'); @unlink($store . '/' . (int)$f['user_id'] . '/' . $f['bkey'] . '.a.json'); foreach (glob($store . '/' . (int)$f['user_id'] . '/' . $f['bkey'] . '.p*') ?: [] as $x) @unlink($x); }
        }
        $result['trash'] = $db->exec("DELETE FROM `{$prefix}nodes` WHERE trash_root = 1 AND trashed_at < $old");
        $result['trash_files'] = $gone;
        foreach ($db->query("SELECT id, user_id FROM `{$prefix}uploads` WHERE expires_at < UTC_TIMESTAMP()")->fetchAll(PDO::FETCH_ASSOC) as $u) {
            if (preg_match('/^[a-f0-9]{32}$/', (string)$u['id'])) @unlink($store . '/' . (int)$u['user_id'] . '/' . $u['id'] . '.part');
        }
        $result['uploads'] = $db->exec("DELETE FROM `{$prefix}uploads` WHERE expires_at < UTC_TIMESTAMP()");
        // the Vault: a reset (PIN and recovery password lost) not stopped within its 30 days deletes it (the app sends the emails)
        if ($db->query("SHOW TABLES LIKE " . $db->quote(addcslashes($prefix, '_%') . 'vault_keys'))->fetchColumn()) {
            $due = $db->query("SELECT user_id FROM `{$prefix}vault_keys` WHERE reset_at IS NOT NULL AND reset_at <= UTC_TIMESTAMP()")->fetchAll(PDO::FETCH_COLUMN);
            foreach ($due as $uid) {
                $uid = (int)$uid;
                foreach ($db->query("SELECT bkey FROM `{$prefix}vault_nodes` WHERE user_id = $uid AND bkey IS NOT NULL")->fetchAll(PDO::FETCH_COLUMN) as $k) if (preg_match('/^[a-f0-9]{32}$/', (string)$k)) @unlink($store . '/' . $uid . '/' . $k);
                $db->exec("UPDATE `{$prefix}vault_nodes` SET parent_id = NULL WHERE user_id = $uid");
                $db->exec("DELETE FROM `{$prefix}vault_nodes` WHERE user_id = $uid");
                $db->exec("DELETE FROM `{$prefix}vault_keys` WHERE user_id = $uid");
            }
            $result['vaults_reset'] = count($due);
        }
        // temporary links that are over (expired, out of downloads, files never finished uploading, nothing of the drive
        // left): the files uploaded only for them are deleted from the disk, the files of the drive stay (savdrive/lib/temp.php)
        if ($db->query("SHOW TABLES LIKE " . $db->quote(addcslashes($prefix, '_%') . 'temp_links'))->fetchColumn()) {
            $over = "(l.expires_at < UTC_TIMESTAMP() OR (l.max_downloads IS NOT NULL AND l.downloads >= l.max_downloads) OR (l.ready = 0 AND l.created_at < UTC_TIMESTAMP() - INTERVAL 24 HOUR)
                OR (l.ready = 1 AND NOT EXISTS (SELECT 1 FROM `{$prefix}temp_items` x WHERE x.link_id = l.id)))";
            $gone = 0;
            foreach ($db->query("SELECT i.user_id, i.bkey FROM `{$prefix}temp_items` i JOIN `{$prefix}temp_links` l ON l.id = i.link_id WHERE i.bkey IS NOT NULL AND $over")->fetchAll(PDO::FETCH_ASSOC) as $f) {
                if (preg_match('/^[a-f0-9]{32}$/', (string)$f['bkey']) && @unlink($store . '/' . (int)$f['user_id'] . '/' . $f['bkey'])) $gone++;
            }
            foreach ($db->query("SELECT p.id, p.user_id FROM `{$prefix}uploads` p JOIN `{$prefix}temp_links` l ON l.id = p.temp_id WHERE $over")->fetchAll(PDO::FETCH_ASSOC) as $u) {
                if (preg_match('/^[a-f0-9]{32}$/', (string)$u['id'])) @unlink($store . '/' . (int)$u['user_id'] . '/' . $u['id'] . '.part');
            }
            $db->exec("DELETE p FROM `{$prefix}uploads` p JOIN `{$prefix}temp_links` l ON l.id = p.temp_id WHERE $over");
            $result['temp_links'] = $db->exec("DELETE l FROM `{$prefix}temp_links` l WHERE $over");
            $result['temp_files'] = $gone;
        }
        // the folders of accounts deleted from another app of the suite (<storage>/<user id>/): ids are never given again
        $gone = 0;
        $alive = $db->prepare("SELECT 1 FROM $users WHERE id = ?");
        $dirs = array_values(array_filter(glob($store . '/*', GLOB_ONLYDIR) ?: [], fn($d) => preg_match('/^\d+$/', basename($d))));
        $orphans = [];
        foreach ($dirs as $dir) {
            $alive->execute([(int)basename($dir)]);
            if (!$alive->fetchColumn()) $orphans[] = $dir;
        }
        // A safety net: accounts are deleted a few at a time. Many folders without an account at once (an empty table of
        // users, a wrong prefix, a restored backup) is a mistake of the setup, and files deleted here never come back:
        // nothing is removed then, and the report says how many folders were left alone.
        if ((int)$db->query("SELECT COUNT(*) FROM $users")->fetchColumn() === 0 || count($orphans) > max(5, (int)(count($dirs) * 0.2))) {
            $result['orphan_folders_kept'] = count($orphans);
            $orphans = [];
        }
        foreach ($orphans as $dir) {
            foreach (glob($dir . '/{,.}*', GLOB_BRACE) ?: [] as $f) if (is_file($f)) @unlink($f);
            if (@rmdir($dir)) $gone++;
        }
        $result['orphan_folders'] = $gone;
        if ($db->query("SHOW TABLES LIKE " . $db->quote(addcslashes($prefix, '_%') . 'identity'))->fetchColumn()) $result['sign_in_requests'] = $db->exec("DELETE FROM `{$prefix}identity` WHERE expires_at < UTC_TIMESTAMP()"); // made at the first SavAccount sign-in
    }
    if ($project === 'savschedules') {
        // as its privacy notice promises: trash 30 days, accounts never confirmed 7 (the answers go with their schedule)
        $result['trash'] = $db->exec("DELETE FROM `{$prefix}schedules` WHERE deleted_at < UTC_TIMESTAMP() - INTERVAL " . TRASH_DAYS . " DAY");
        // SavWhiteboard keeps its boards next to them (same accounts): the trash after 30 days too
        if ($db->query("SHOW TABLES LIKE " . $db->quote(addcslashes($prefix, '_%') . 'wb_boards'))->fetchColumn()) $result['boards_trash'] = $db->exec("DELETE FROM `{$prefix}wb_boards` WHERE trashed_at < UTC_TIMESTAMP() - INTERVAL " . TRASH_DAYS . " DAY");
        // SavNotebooks too: its notebooks in the trash after 30 days
        if ($db->query("SHOW TABLES LIKE " . $db->quote(addcslashes($prefix, '_%') . 'nb_notebooks'))->fetchColumn()) $result['notebooks_trash'] = $db->exec("DELETE FROM `{$prefix}nb_notebooks` WHERE trashed_at < UTC_TIMESTAMP() - INTERVAL " . TRASH_DAYS . " DAY");
        // SavDiagrams too: its diagrams in the trash after 30 days
        if ($db->query("SHOW TABLES LIKE " . $db->quote(addcslashes($prefix, '_%') . 'dg_diagrams'))->fetchColumn()) $result['diagrams_trash'] = $db->exec("DELETE FROM `{$prefix}dg_diagrams` WHERE trashed_at < UTC_TIMESTAMP() - INTERVAL " . TRASH_DAYS . " DAY");
        // SavScores too: its scores in the trash after 30 days
        if ($db->query("SHOW TABLES LIKE " . $db->quote(addcslashes($prefix, '_%') . 'sc_scores'))->fetchColumn()) $result['scores_trash'] = $db->exec("DELETE FROM `{$prefix}sc_scores` WHERE trashed_at < UTC_TIMESTAMP() - INTERVAL " . TRASH_DAYS . " DAY");
        // SavTrackers too: its trackers and items in the trash after 30 days (their photo files go with trk_sweep of the app)
        if ($db->query("SHOW TABLES LIKE " . $db->quote(addcslashes($prefix, '_%') . 'tracker_trackers'))->fetchColumn()) {
            $result['trackers_trash'] = $db->exec("DELETE FROM `{$prefix}tracker_trackers` WHERE deleted_at < UTC_TIMESTAMP() - INTERVAL " . TRASH_DAYS . " DAY");
            $result['tracker_items_trash'] = $db->exec("DELETE FROM `{$prefix}tracker_items` WHERE deleted_at < UTC_TIMESTAMP() - INTERVAL " . TRASH_DAYS . " DAY");
        }
        // SavInvites too: invitations and guests' answers in the trash after 30 days (guests, things to bring and board go with the invitation)
        if ($db->query("SHOW TABLES LIKE " . $db->quote(addcslashes($prefix, '_%') . 'inv_events'))->fetchColumn()) {
            $result['invitations_trash'] = $db->exec("DELETE FROM `{$prefix}inv_events` WHERE deleted_at < UTC_TIMESTAMP() - INTERVAL " . TRASH_DAYS . " DAY");
            $result['guests_trash'] = $db->exec("DELETE FROM `{$prefix}inv_guests` WHERE deleted_at < UTC_TIMESTAMP() - INTERVAL " . TRASH_DAYS . " DAY");
        }
        $result['unconfirmed'] = $db->exec("DELETE FROM `{$prefix}users` WHERE email_verified_at IS NULL AND status = 'active' AND created_at < UTC_TIMESTAMP() - INTERVAL 7 DAY");
        $result['links'] = $db->exec("DELETE FROM `{$prefix}email_tokens` WHERE expires_at < UTC_TIMESTAMP()");
        if ($db->query("SHOW TABLES LIKE " . $db->quote(addcslashes($prefix, '_%') . 'identity'))->fetchColumn()) $result['sign_in_requests'] = $db->exec("DELETE FROM `{$prefix}identity` WHERE expires_at < UTC_TIMESTAMP()"); // made at the first SavAccount or Google sign-in
    }
    return $result;
}

if (PHP_SAPI !== 'cli') {
    $credentials = is_file(__DIR__ . '/credentials.php') ? require __DIR__ . '/credentials.php' : [];
    $secret = (string)($credentials['cron_key'] ?? '');
    if (strlen($secret) < 32) finish(503, ['error' => 'cron_key is not configured']);
    if (!hash_equals($secret, (string)($_GET['key'] ?? ''))) finish(403, ['error' => 'forbidden']);
}

$failed = false;

$expired = [];
foreach (array_keys(APPS) as $project) {
    try {
        $expired[$project] = cleanApp($project, APPS[$project]);
    } catch (Throwable $e) {
        error_log("Clean-up of $project failed: " . $e->getMessage());
        $expired[$project] = 'failed: ' . ($e instanceof PDOException ? 'SQLSTATE ' . $e->getCode() : 'credentials not found');
        $failed = true;
    }
}

// SavWhiteboard and SavSplits keep their files in the storage folder of SavDrive too (../identity/storage.php): what is
// still in their old folders moves there (SavPresentations does it above, with its own clean-up). The folder their
// credentials may choose is read as their bootstraps read it, inside a function of its own.
function moveOldStorage(string $app, array $files, string $var): array
{
    $explicit = (static function (array $__files, string $__var): string {
        foreach ($__files as $__f) if (is_file($__f)) require $__f;
        return (string)($$__var ?? '');
    })($files, $var);
    return suite_storage_migrate(suite_storage_legacy($app, $explicit), suite_storage_app($app, $explicit));
}

$moved = [];
foreach ([
    'savwhiteboard' => [[__DIR__ . '/../savwhiteboard/credentials.php'], 'storage_dir'], // never the folder of SavSchedules
    'savsplits' => [[__DIR__ . '/../savschedules/credentials.php', __DIR__ . '/../savsplits/credentials.php'], 'split_storage_dir'],
] as $app => [$files, $var]) {
    try {
        $moved[$app] = moveOldStorage($app, $files, $var);
        if ($moved[$app]['failed']) $failed = true;
    } catch (Throwable $e) {
        error_log("Storage move of $app failed: " . $e->getMessage());
        $moved[$app] = 'failed';
        $failed = true;
    }
}

finish($failed ? 500 : 200, ['ok' => !$failed, 'deleted_expired' => $expired, 'storage_moved' => $moved]);
