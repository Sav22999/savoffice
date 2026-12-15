<?php
/**
 * SavOffice — one storage folder for the files of the whole suite: the one of SavDrive.
 *
 * SavDrive keeps its files in <storage>/<user id>/<bkey>. The apps that keep files of their own on disk (SavPresentations,
 * SavWhiteboard, SavSplits) keep them next to those, in <storage>/apps/<app>/, so a single folder holds every file of the
 * suite and a single copy of it backs them all up. SavDrive only ever touches the folders named with a number (an account),
 * never "apps" (savdrive/lib/files.php, cron/cleanup.php).
 *
 * An app whose credentials.php sets a folder of its own keeps using it. Without one, the files still in the old folder of
 * the app (<app>/storage) move to the new one the first time they are reached (suite_storage_file), and cron/cleanup.php
 * moves the rest every night (suite_storage_migrate).
 *
 * Required by the bootstraps of those apps and by cron/cleanup.php; only suite_storage_* functions, no state.
 */

declare(strict_types=1);

/**
 * The storage folder of SavDrive, by the same rule SavDrive follows (savdrive/lib/bootstrap.php): $storage_dir of its
 * credentials (SAVDRIVE_CREDENTIALS, savdrive/credentials.php or, without it, savdocuments/credentials.php), otherwise
 * savdrive/storage.
 */
function suite_storage_drive(): string
{
    static $dir = null;
    if ($dir !== null) return $dir;
    $root = dirname(__DIR__);
    $own = $root . '/savdrive/credentials.php';
    $file = getenv('SAVDRIVE_CREDENTIALS') ?: (is_file($own) ? $own : $root . '/savdocuments/credentials.php');
    // a function of its own: the variables of the credentials stay inside it
    $read = static function (string $file): string {
        $storage_dir = '';
        if (is_file($file)) require $file;
        return (string)$storage_dir;
    };
    $set = rtrim($read((string)$file), '/\\');
    return $dir = $set !== '' ? $set : $root . '/savdrive/storage';
}

/** Where an app keeps its files: the folder its credentials.php chose ($explicit), otherwise <storage of SavDrive>/apps/<app>. */
function suite_storage_app(string $app, string $explicit = ''): string
{
    $explicit = rtrim($explicit, '/\\');
    return $explicit !== '' ? $explicit : suite_storage_drive() . '/apps/' . $app;
}

/** The old folder of an app (<app>/storage) still to be emptied; '' when the app chose a folder of its own. */
function suite_storage_legacy(string $app, string $explicit = ''): string
{
    return rtrim($explicit, '/\\') !== '' ? '' : dirname(__DIR__) . '/' . $app . '/storage';
}

/**
 * The path of a file of an app ($rel inside its folder $base). A file still in the old folder ($legacy) is moved first;
 * if it cannot be moved, its old path is given, so it can still be read or deleted.
 */
function suite_storage_file(string $base, string $legacy, string $rel): string
{
    $new = $base . '/' . $rel;
    if ($legacy === '' || $legacy === $base || is_file($new)) return $new;
    $old = $legacy . '/' . $rel;
    if (!is_file($old)) return $new;
    $dir = dirname($new);
    if ((is_dir($dir) || @mkdir($dir, 0750, true) || is_dir($dir)) && @rename($old, $new)) return $new;
    return is_file($new) ? $new : $old;
}

/**
 * Moves every file left in the old folder of an app to the new one (the subfolders as they are; the .htaccess of the old
 * folder stays, to keep refusing requests), then removes the subfolders left empty. At most $max files per run.
 * Answers ['moved' => n, 'failed' => n, 'left' => n].
 */
function suite_storage_migrate(string $legacy, string $base, int $max = 20000): array
{
    $out = ['moved' => 0, 'failed' => 0, 'left' => 0];
    $legacy = rtrim($legacy, '/\\');
    $base = rtrim($base, '/\\');
    if ($legacy === '' || $legacy === $base || !is_dir($legacy)) return $out;
    if (realpath($legacy) !== false && realpath($legacy) === realpath($base)) return $out;
    $it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($legacy, FilesystemIterator::SKIP_DOTS), RecursiveIteratorIterator::CHILD_FIRST);
    foreach ($it as $f) {
        $path = $f->getPathname();
        $rel = substr($path, strlen($legacy) + 1);
        if ($f->isDir()) {
            @rmdir($path); // only when empty
            continue;
        }
        if ($rel === '.htaccess') continue;
        if ($out['moved'] + $out['failed'] >= $max) {
            $out['left']++;
            continue;
        }
        $new = $base . '/' . $rel;
        $dir = dirname($new);
        if (is_file($new)) {
            // already there (moved by the app meanwhile): the old copy is the same file
            if (@filesize($new) === @filesize($path) && @unlink($path)) $out['moved']++;
            else $out['failed']++;
            continue;
        }
        if ((is_dir($dir) || @mkdir($dir, 0750, true) || is_dir($dir)) && @rename($path, $new)) $out['moved']++;
        else $out['failed']++;
    }
    return $out;
}
