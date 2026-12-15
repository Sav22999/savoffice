<?php
/**
 * SavOffice admin portal: the modules its pages share (header.js, signin.js, eta.js), each with its version in an import
 * map. The server lets the browser keep a .js for an hour: without the version, a page changed today could still import
 * the module of yesterday. The map is an inline script: its SHA-256 goes into the Content-Security-Policy of the page.
 * Included by index.php, users/index.php and help/index.php, before their headers.
 */
declare(strict_types=1);

/** [the <script type="importmap"> of the page, the source of script-src that allows it]. $root: the root of the site. */
function admin_modules(string $root): array
{
    $imports = [];
    foreach (['/admin/header.js', '/admin/signin.js', '/assets/savoffice/eta.js'] as $path) {
        $imports[$path] = $path . '?v=' . @filemtime($root . $path);
    }
    $json = json_encode(['imports' => $imports], JSON_UNESCAPED_SLASHES);
    return ['<script type="importmap">' . $json . '</script>', "'sha256-" . base64_encode(hash('sha256', $json, true)) . "'"];
}
