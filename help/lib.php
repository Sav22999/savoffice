<?php
/**
 * SavOffice help — the articles, their Markdown, the search and the database (README.md says how articles are written).
 *
 *   - The articles are files (articles/<app>/<slug>.<lang>.md). What the administrators write in the admin area is kept
 *     in the accounts database of the suite (the tables <prefix>help_*, next to the accounts of SavSchedules) and wins
 *     over the file with the same app, slug and language: a row can also hide an article or keep it as a draft.
 *   - The ratings (1–5 stars, a comment only the administrators read) are kept there too, one per visitor and article:
 *     the visitor is a hash of the address and the browser, with a secret of the server, never the address itself.
 *   - Without a database (a copy of the site with no credentials) the guides still work: only the ratings and the admin
 *     area are missing.
 * Used by help.php (the pages, inside ../index.php), api/index.php and admin/.
 */
declare(strict_types=1);

if (defined('HELP_DIR')) return;
const HELP_DIR = __DIR__;
const HELP_LANGS = ['it', 'en'];
const HELP_SUITE = 'savoffice';
/** The section of the administrators (articles/admin/): the admin portal. Only the administrators of the guide see it. */
const HELP_ADMIN = 'admin';
/** The categories, in the order of the page of an app: [English, Italian, icon]. */
const HELP_CATEGORIES = [
    'start' => ['Getting started', 'Primi passi', 'rocket'],
    'interface' => ['The interface', 'L’interfaccia', 'layout-template'],
    'create' => ['Creating and editing', 'Creare e modificare', 'pencil'],
    'features' => ['More features', 'Altre funzioni', 'sparkles'],
    'organise' => ['Organising', 'Organizzare', 'folder-tree'],
    'share' => ['Sharing and working together', 'Condividere e collaborare', 'users'],
    'files' => ['Import, export and print', 'Importare, esportare e stampare', 'file-up'],
    'customise' => ['Customisation', 'Personalizzazione', 'sliders-horizontal'],
    'devices' => ['Offline, phone and computer', 'Offline, telefono e computer', 'monitor-smartphone'],
    'account' => ['Account, data and privacy', 'Account, dati e privacy', 'shield'],
    'problems' => ['Troubleshooting and questions', 'Problemi e domande', 'circle-help'],
];

// ---------------------------------------------------------------- the apps

/**
 * The sections of the guide: the suite first, then the apps of the suite, and last the one of the administrators when
 * who asks is one of them ($all: always, for the tools). [slug => name] (the colours are in ../data.php)
 */
function help_apps(bool $all = false): array
{
    static $list = null;
    if ($list === null) {
        require_once dirname(HELP_DIR) . '/identity/suite.php';
        $names = ['savpdfs' => 'SavPdfs', 'savnotes' => 'SavNotebooks']; // as data/projects.php writes them
        $list = [HELP_SUITE => 'SavOffice'];
        foreach (SUITE_APPS as $a) $list[$a] = $names[$a] ?? 'Sav' . ucfirst(substr($a, 3));
    }
    if (!$all && !help_admin_ok()) return $list;
    $testing = [];
    foreach (help_testing() as $a) $testing[$a] = 'Sav' . ucfirst(substr($a, 3));
    return $list + $testing + [HELP_ADMIN => 'Admin'];
}

/**
 * The apps still in testing (SavClasses…): in SUITE_COOKIE_ALSO, not yet in SUITE_APPS (../identity/suite.php). Only the
 * administrators of the guide see their sections, with or without articles; for everyone else they do not exist.
 */
function help_testing(): array
{
    require_once dirname(HELP_DIR) . '/identity/suite.php';
    return array_values(array_filter(SUITE_COOKIE_ALSO, fn($a) => preg_match('/^sav[a-z]+$/', $a) && !in_array($a, SUITE_APPS, true) && is_dir(dirname(HELP_DIR) . '/' . $a)));
}

/** Whether this section is only for the administrators: theirs, or an app in testing. */
function help_private(string $app): bool
{
    return $app === HELP_ADMIN || in_array($app, help_testing(), true);
}

/** Whether who asks is an administrator of the guide (signed in to SavOffice): the section of the administrators is theirs. */
function help_admin_ok(): bool
{
    return !empty(help_user()['admin']);
}

/** The name of an app as the apps write it (SavDocuments, SavPdfs, SavNotebooks…): from the projects when they are loaded. */
function help_app_name(string $app, ?array $projects = null, string $lang = 'en'): string
{
    if ($app === HELP_SUITE) return 'SavOffice';
    if ($app === HELP_ADMIN) return $lang === 'it' ? 'Amministrazione' : 'Admin';
    if ($projects && isset($projects[$app]['name'])) return (string)$projects[$app]['name'];
    return help_apps()[$app] ?? $app;
}

// ---------------------------------------------------------------- the articles

/** Front matter and body of a Markdown file: [meta, body]. */
function help_parse_file(string $text): array
{
    $text = str_replace(["\r\n", "\r"], "\n", $text);
    $meta = [];
    if (strncmp($text, "---\n", 4) === 0 && ($end = strpos($text, "\n---", 4)) !== false) {
        foreach (explode("\n", substr($text, 4, $end - 4)) as $line) {
            if (preg_match('/^([a-z_]+)\s*:\s*(.*)$/', trim($line), $m)) $meta[$m[1]] = trim($m[2], " \t\"'");
        }
        $text = ltrim(substr($text, $end + 4), "-\n");
    }
    return [$meta, trim($text) . "\n"];
}

/** Every article of the files: [app][slug][lang] => article. */
function help_file_articles(): array
{
    static $all = null;
    if ($all !== null) return $all;
    $all = [];
    foreach (glob(HELP_DIR . '/articles/*/*.md') ?: [] as $f) {
        if (!preg_match('~/articles/([a-z]+)/([a-z0-9][a-z0-9-]*)\.(it|en)\.md$~', $f, $m)) continue;
        [, $app, $slug, $lang] = $m;
        [$meta, $body] = help_parse_file((string)file_get_contents($f));
        $all[$app][$slug][$lang] = help_article($app, $slug, $lang, $meta, $body, 'file', gmdate('Y-m-d H:i:s', (int)filemtime($f)));
    }
    return $all;
}

function help_article(string $app, string $slug, string $lang, array $meta, string $body, string $source, ?string $updated, string $status = 'published'): array
{
    $cat = (string)($meta['category'] ?? 'features');
    return [
        'app' => $app, 'slug' => $slug, 'lang' => $lang,
        'title' => (string)($meta['title'] ?? $slug), 'summary' => (string)($meta['summary'] ?? ''),
        'category' => isset(HELP_CATEGORIES[$cat]) ? $cat : 'features', 'order' => (int)($meta['order'] ?? 100),
        'keywords' => (string)($meta['keywords'] ?? ''), 'body' => $body, 'source' => $source, 'updated' => $updated, 'status' => $status,
    ];
}

/**
 * The articles as the site shows them: the files, with the rows of the database over them.
 * $admin: drafts and hidden articles too (marked by their status). [app][slug][lang] => article
 */
function help_all(bool $admin = false): array
{
    static $cache = [];
    if (isset($cache[$admin])) return $cache[$admin];
    $all = help_file_articles();
    foreach ($all as $app => $slugs) foreach ($slugs as $slug => $langs) foreach ($langs as $lang => $a) $all[$app][$slug][$lang]['original'] = true;
    foreach (help_db_rows() as $r) {
        $a = help_article($r['app'], $r['slug'], $r['lang'], ['title' => $r['title'], 'summary' => $r['summary'], 'category' => $r['category'], 'order' => $r['position'], 'keywords' => $r['keywords']],
            (string)$r['body'], 'db', $r['updated_at'], $r['status']);
        $a['original'] = isset(help_file_articles()[$r['app']][$r['slug']][$r['lang']]);
        $a['id'] = (int)$r['id'];
        $all[$r['app']][$r['slug']][$r['lang']] = $a;
    }
    if (!$admin) {
        foreach ($all as $app => $slugs) {
            foreach ($slugs as $slug => $langs) {
                foreach ($langs as $lang => $a) if ($a['status'] !== 'published') unset($all[$app][$slug][$lang]);
                if (!$all[$app][$slug]) unset($all[$app][$slug]);
            }
            if (!$all[$app]) unset($all[$app]);
        }
        if (!help_admin_ok()) foreach (array_keys($all) as $app) if (help_private($app)) unset($all[$app]); // the administrators' section and the apps in testing: theirs only
    }
    return $cache[$admin] = $all;
}

/** One article in a language, or in the other one when it is missing (then 'fallback' => true). */
function help_get(string $app, string $slug, string $lang, bool $admin = false): ?array
{
    $langs = help_all($admin)[$app][$slug] ?? null;
    if (!$langs) return null;
    if (isset($langs[$lang])) return $langs[$lang];
    $other = reset($langs);
    return $other + ['fallback' => true];
}

/** The articles of an app in one language, by category and order: [category => [article…]]. */
function help_by_category(string $app, string $lang, bool $admin = false): array
{
    $out = [];
    foreach (help_all($admin)[$app] ?? [] as $slug => $langs) {
        $a = $langs[$lang] ?? (reset($langs) + ['fallback' => true]);
        $out[$a['category']][] = $a;
    }
    foreach ($out as &$list) usort($list, fn($x, $y) => [$x['order'], $x['title']] <=> [$y['order'], $y['title']]);
    unset($list);
    return array_replace(array_intersect_key(array_fill_keys(array_keys(HELP_CATEGORIES), null), $out), $out);
}

/** The address of an article (or of an app, with no slug). */
function help_url(string $app = '', string $slug = '', string $lang = ''): string
{
    return '/help/' . ($app !== '' ? $app . '/' : '') . ($slug !== '' ? $slug . '/' : '') . ($lang !== '' ? '?lang=' . $lang : '');
}

// ---------------------------------------------------------------- icons and the shared set

function help_icons(): array
{
    static $i = null;
    return $i ??= (json_decode((string)@file_get_contents(HELP_DIR . '/icons.json'), true) ?: []) + [
        'rocket' => '<path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/>',
    ];
}

function help_registry(): array
{
    static $r = null;
    return $r ??= require HELP_DIR . '/registry.php';
}

function help_svg(string $name, int $size = 18, string $class = 'hk-i'): string
{
    $p = help_icons()[$name] ?? '';
    if ($p === '') $p = '<circle cx="12" cy="12" r="9"/>';
    return '<svg class="' . $class . '" width="' . $size . '" height="' . $size . '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' . $p . '</svg>';
}

// ---------------------------------------------------------------- Markdown

function help_e(string $s): string
{
    return htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

/** A heading as an anchor: "Le scorciatoie" -> "le-scorciatoie". */
function help_anchor(string $s): string
{
    $s = strtolower(trim((string)preg_replace('/[^A-Za-z0-9]+/', '-', help_fold($s)), '-'));
    return $s !== '' ? $s : 's';
}

/** Lower case without accents, for anchors and the search. */
function help_fold(string $s): string
{
    $s = mb_strtolower($s, 'UTF-8');
    if (class_exists('Normalizer')) {
        $n = Normalizer::normalize($s, Normalizer::FORM_D);
        if (is_string($n)) $s = (string)preg_replace('/\p{Mn}+/u', '', $n);
    } else {
        $s = strtr($s, ['à' => 'a', 'á' => 'a', 'è' => 'e', 'é' => 'e', 'ì' => 'i', 'í' => 'i', 'ò' => 'o', 'ó' => 'o', 'ù' => 'u', 'ú' => 'u', 'ç' => 'c', 'ñ' => 'n']);
    }
    return strtr($s, ['’' => "'", '‘' => "'"]);
}

/**
 * Markdown to HTML, with the additions of README.md. $ctx: lang, admin (shows the pictures still missing), toc (filled
 * with the ## headings: [[id, text]…]), missing (filled with the img: names not found).
 */
function help_markdown(string $md, array &$ctx): string
{
    $ctx += ['lang' => 'en', 'admin' => false, 'toc' => [], 'missing' => [], 'ids' => []];
    $lines = explode("\n", str_replace(["\r\n", "\r", "\t"], ["\n", "\n", '    '], $md));
    return help_blocks($lines, $ctx);
}

function help_blocks(array $lines, array &$ctx): string
{
    $out = '';
    $n = count($lines);
    $i = 0;
    while ($i < $n) {
        $line = $lines[$i];
        $t = trim($line);
        if ($t === '') { $i++; continue; }
        // fenced code
        if (strncmp($t, '```', 3) === 0) {
            $code = [];
            for ($i++; $i < $n && strncmp(trim($lines[$i]), '```', 3) !== 0; $i++) $code[] = $lines[$i];
            $i++;
            $out .= '<pre class="hk-pre"><code>' . help_e(implode("\n", $code)) . '</code></pre>';
            continue;
        }
        // headings
        if (preg_match('/^(#{2,4})\s+(.+?)\s*#*$/', $t, $m)) {
            $lvl = strlen($m[1]);
            $text = $m[2];
            $id = help_anchor(strip_tags(help_inline($text, $ctx)));
            $base = $id;
            for ($k = 2; isset($ctx['ids'][$id]); $k++) $id = $base . '-' . $k;
            $ctx['ids'][$id] = true;
            if ($lvl === 2) $ctx['toc'][] = [$id, trim(strip_tags(help_inline($text, $ctx)))];
            $out .= "<h$lvl id=\"$id\">" . help_inline($text, $ctx) . "</h$lvl>";
            $i++;
            continue;
        }
        if (preg_match('/^#\s+/', $t)) { $i++; continue; } // the title comes from the front matter
        if (preg_match('/^(-{3,}|\*{3,})$/', $t)) { $out .= '<hr>'; $i++; continue; }
        // quotes and boxes
        if ($t[0] === '>') {
            $q = [];
            for (; $i < $n && ltrim($lines[$i]) !== '' && ltrim($lines[$i])[0] === '>'; $i++) $q[] = preg_replace('/^\s*>\s?/', '', $lines[$i]);
            $kind = '';
            if ($q && preg_match('/^\[!(tip|note|warning|important|caution)\]\s*(.*)$/i', trim($q[0]), $m)) {
                $kind = strtolower($m[1]);
                $q[0] = $m[2];
            }
            $inner = help_blocks($q, $ctx);
            if ($kind === '') { $out .= '<blockquote>' . $inner . '</blockquote>'; continue; }
            $variant = ['tip' => 'success', 'note' => 'primary', 'important' => 'primary', 'warning' => 'warning', 'caution' => 'danger'][$kind];
            $out .= '<sav-alert class="hk-box hk-' . $kind . '" variant="' . $variant . '">' . $inner . '</sav-alert>';
            continue;
        }
        // tables
        if ($t[0] === '|' && $i + 1 < $n && preg_match('/^\|?\s*:?-{2,}/', trim($lines[$i + 1]))) {
            $row = fn(string $l) => help_cells($l);
            $head = $row($t);
            $i += 2;
            $body = [];
            for (; $i < $n && strpos(trim($lines[$i]), '|') === 0; $i++) $body[] = $row($lines[$i]);
            $html = '<div class="hk-table"><table><thead><tr>' . implode('', array_map(fn($c) => '<th>' . help_inline($c, $ctx) . '</th>', $head)) . '</tr></thead><tbody>';
            foreach ($body as $r) $html .= '<tr>' . implode('', array_map(fn($c) => '<td>' . help_inline($c, $ctx) . '</td>', $r)) . '</tr>';
            $out .= $html . '</tbody></table></div>';
            continue;
        }
        // lists
        if (preg_match('/^(\s*)([-*+]|\d+[.)])\s+/', $line, $m)) {
            [$html, $i] = help_list($lines, $i, $ctx);
            $out .= $html;
            continue;
        }
        // a picture alone on its line
        if (preg_match('/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)$/', $t, $m)) {
            $out .= help_figure($m[1], $m[2], $m[3] ?? '', $ctx);
            $i++;
            continue;
        }
        // a paragraph: until an empty line or another block
        $p = [];
        for (; $i < $n; $i++) {
            $l = trim($lines[$i]);
            if ($l === '' || preg_match('/^(#{1,4}\s|```|>|\|)/', $l) || preg_match('/^([-*+]|\d+[.)])\s+/', $l) || preg_match('/^!\[[^\]]*\]\([^)]+\)$/', $l)) break;
            $p[] = $l;
        }
        if (!$p) { $p[] = $t; $i++; } // a line no block takes
        $out .= '<p>' . help_inline(implode("\n", $p), $ctx) . '</p>';
    }
    return $out;
}

/** A list starting at $i (with the lists inside it, by indentation): [html, next line]. */
/**
 * The cells of a row of a table. A "|" divides cells except inside [[…]] (an icon with its words, [[icon:x|Words]], or a
 * bar, [[bar:a,|,b]]) or `code`, and except written as \| (a "|" in the text).
 */
function help_cells(string $line): array
{
    $l = trim($line);
    if (str_starts_with($l, '|')) $l = substr($l, 1);
    if (str_ends_with($l, '|') && !str_ends_with($l, '\\|')) $l = substr($l, 0, -1);
    $cells = [];
    $cur = '';
    $deep = 0;
    $code = false;
    $len = strlen($l);
    for ($k = 0; $k < $len; $k++) {
        $c = $l[$k];
        if ($c === '\\' && ($l[$k + 1] ?? '') === '|') { $cur .= '|'; $k++; continue; }
        if ($c === '`') $code = !$code;
        elseif (!$code && $c === '[' && ($l[$k + 1] ?? '') === '[') { $deep++; $cur .= '[['; $k++; continue; }
        elseif (!$code && $deep > 0 && $c === ']' && ($l[$k + 1] ?? '') === ']') { $deep--; $cur .= ']]'; $k++; continue; }
        if ($c === '|' && !$code && $deep === 0) { $cells[] = trim($cur); $cur = ''; continue; }
        $cur .= $c;
    }
    $cells[] = trim($cur);
    return $cells;
}

function help_list(array $lines, int $i, array &$ctx): array
{
    $n = count($lines);
    preg_match('/^(\s*)([-*+]|\d+[.)])\s+/', $lines[$i], $m);
    $indent = strlen($m[1]);
    $ordered = ctype_digit($m[2][0]);
    $items = [];
    while ($i < $n) {
        $line = $lines[$i];
        if (trim($line) === '') {
            // an empty line ends the list unless the next line goes on with it
            $next = $i + 1 < $n ? $lines[$i + 1] : '';
            if (preg_match('/^(\s*)([-*+]|\d+[.)])\s+/', $next, $mm) && strlen($mm[1]) >= $indent && ctype_digit($mm[2][0]) === $ordered) { $i++; continue; }
            if ($items && trim($next) !== '' && strlen($next) - strlen(ltrim($next)) > $indent) { $i++; continue; }
            break;
        }
        $lead = strlen($line) - strlen(ltrim($line));
        if (preg_match('/^(\s*)([-*+]|\d+[.)])\s+(.*)$/', $line, $mm) && $lead === $indent) {
            if (ctype_digit($mm[2][0]) !== $ordered) break;
            $items[] = [$mm[3]];
            $i++;
            continue;
        }
        if ($lead > $indent && $items) { $items[count($items) - 1][] = substr($line, min($lead, $indent + 2)); $i++; continue; }
        break;
    }
    $html = $ordered ? '<ol class="hk-steps">' : '<ul>';
    foreach ($items as $it) {
        $first = array_shift($it);
        $rest = $it ? help_blocks($it, $ctx) : '';
        $html .= '<li>' . help_inline($first, $ctx) . $rest . '</li>';
    }
    return [$html . ($ordered ? '</ol>' : '</ul>'), $i];
}

/** The address of a picture: shot:<app>/<file>, img:<app>/<name>, or an address of the site. Null when missing. */
function help_image_url(string $src, array &$ctx): ?string
{
    if (preg_match('~^shot:([a-z]+)/([a-z0-9]+\.(?:jpg|png|webp))$~', $src, $m)) {
        $f = dirname(HELP_DIR) . "/assets/projects/$m[1]/$m[2]";
        return is_file($f) ? "/assets/projects/$m[1]/$m[2]?v=" . filemtime($f) : null;
    }
    if (preg_match('~^img:([a-z]+)/([a-z0-9][a-z0-9-]*)$~', $src, $m)) {
        // the picture in the language of the article (name.it.png, name.en.png: the app in that language), else one for both
        $lang = ($ctx['lang'] ?? 'en') === 'it' ? 'it' : 'en';
        foreach (["$m[2].$lang", $m[2]] as $base) foreach (['png', 'jpg', 'webp'] as $ext) {
            $f = HELP_DIR . "/img/$m[1]/$base.$ext";
            if (is_file($f)) return "/help/img/$m[1]/$base.$ext?v=" . filemtime($f);
        }
        $up = help_uploads();
        if (isset($up["$m[1]/$m[2]"])) return '/help/api/?r=img&n=' . rawurlencode("$m[1]/$m[2]") . '&v=' . $up["$m[1]/$m[2]"];
        $ctx['missing'][] = "$m[1]/$m[2]";
        return null;
    }
    if (preg_match('~^upload:([a-z0-9-]+/[a-z0-9][a-z0-9-]*)$~', $src, $m)) {
        $up = help_uploads();
        return isset($up[$m[1]]) ? '/help/api/?r=img&n=' . rawurlencode($m[1]) . '&v=' . $up[$m[1]] : null;
    }
    if (preg_match('~^/[A-Za-z0-9/_.\-?=&%]+$~', $src)) return $src;
    if (preg_match('~^https://www\.savoffice\.eu/[A-Za-z0-9/_.\-?=&%]+$~', $src)) return $src;
    return null;
}

function help_figure(string $alt, string $src, string $caption, array &$ctx): string
{
    $url = help_image_url($src, $ctx);
    if ($url === null) {
        if (!$ctx['admin'] || strncmp($src, 'img:', 4) !== 0) return '';
        $name = substr($src, 4);
        return '<figure class="hk-fig hk-missing" data-name="' . help_e($name) . '"><div>' . help_svg('image-off', 28) . '<b>' . help_e($ctx['lang'] === 'it' ? 'Immagine da aggiungere' : 'Picture to add') . '</b><code>' . help_e($name) . '</code><span>' . help_e($alt) . '</span></div></figure>';
    }
    // the screenshots of a phone (1.jpg, 2.jpg) are tall: drawn narrower
    $phone = (bool)preg_match('~/assets/projects/[a-z]+/\d\.jpg~', $url);
    $cap = $caption !== '' ? $caption : '';
    return '<figure class="hk-fig' . ($phone ? ' hk-phone' : '') . '"><sav-image zoom src="' . help_e($url) . '" alt="' . help_e($alt) . '"' . ($cap !== '' ? ' caption="' . help_e($cap) . '"' : '') . '></sav-image>'
        . '<noscript><img src="' . help_e($url) . '" alt="' . help_e($alt) . '" loading="lazy"></noscript></figure>';
}

/** Inline Markdown: code, the [[…]] of the guides, pictures, links, bold, italic. */
function help_inline(string $s, array &$ctx): string
{
    $keep = [];
    $stash = function (string $html) use (&$keep): string { $keep[] = $html; return "\x01" . (count($keep) - 1) . "\x02"; };
    // code first: nothing inside it is read
    $s = (string)preg_replace_callback('/`([^`]+)`/', fn($m) => $stash('<code>' . help_e($m[1]) . '</code>'), $s);
    $s = (string)preg_replace_callback('/\[\[([^\]]+)\]\]/', fn($m) => $stash(help_short($m[1], $ctx)), $s);
    $s = (string)preg_replace_callback('/!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/', function ($m) use (&$ctx, $stash) {
        $url = help_image_url($m[2], $ctx);
        return $url === null ? '' : $stash('<img class="hk-inline" src="' . help_e($url) . '" alt="' . help_e($m[1]) . '" loading="lazy">');
    }, $s);
    $s = (string)preg_replace_callback('/\[([^\]]+)\]\(([^)\s]+)\)/', function ($m) use (&$ctx, $stash) {
        [$href, $ext] = help_link($m[2], $ctx);
        $text = help_inline($m[1], $ctx);
        if ($href === null) return $stash($text);
        return $stash('<a href="' . help_e($href) . '"' . ($ext ? ' target="_blank" rel="noopener"' : '') . '>' . $text . '</a>');
    }, $s);
    $s = help_e($s);
    $s = (string)preg_replace('/\*\*(.+?)\*\*/s', '<strong>$1</strong>', $s);
    $s = (string)preg_replace('/(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])/s', '<em>$1</em>', $s);
    $s = (string)preg_replace('/(?<![\w_])_(?!\s)(.+?)(?<!\s)_(?![\w_])/s', '<em>$1</em>', $s);
    $s = str_replace("\n", ' ', $s);
    $s = (string)preg_replace('/ {2,}/', ' ', $s);
    return (string)preg_replace_callback("/\x01(\d+)\x02/", fn($m) => $keep[(int)$m[1]], $s);
}

/** [href, external] of a link of an article; href null when it leads nowhere. */
function help_link(string $to, array &$ctx): array
{
    $lang = $ctx['lang'] ?? 'en';
    if (preg_match('~^help:([a-z]+)(?:/([a-z0-9-]+))?(#[a-z0-9-]+)?$~', $to, $m)) {
        $ctx['links'][] = $m[1] . (($m[2] ?? '') !== '' ? '/' . $m[2] : '');
        return [help_url($m[1], $m[2] ?? '', $lang) . ($m[3] ?? ''), false];
    }
    if (preg_match('~^app:([a-z]+)(#.*)?$~', $to, $m)) return ['/' . $m[1] . '/' . ($m[2] ?? ''), true];
    if (preg_match('~^(https?://|mailto:)~', $to)) return [$to, !str_starts_with($to, 'https://www.savoffice.eu/') && !str_starts_with($to, 'mailto:')];
    if ($to !== '' && ($to[0] === '/' || $to[0] === '#')) return [$to, false];
    return [null, false];
}

/** The [[…]] of the guides. */
function help_short(string $code, array &$ctx): string
{
    $it = ($ctx['lang'] ?? 'en') === 'it';
    $code = trim($code);
    $reg = help_registry();
    if (preg_match('/^key:(.+)$/', $code, $m)) {
        $keys = trim($m[1]);
        $plain = str_ireplace(['mod+', 'Mod+'], [$it ? 'Ctrl/⌘+' : 'Ctrl/⌘+', 'Ctrl/⌘+'], $keys);
        return '<sav-kbd class="hk-kbd" keys="' . help_e(strtolower(str_replace(' ', '', $keys)) === $keys ? $keys : $keys) . '">' . help_e($keys) . '</sav-kbd><noscript>' . help_e($plain) . '</noscript>';
    }
    if (preg_match('/^menu:(.+)$/', $code, $m)) {
        $parts = array_map('trim', preg_split('/\s*>\s*/', $m[1]));
        return '<span class="hk-menu">' . implode('<span class="hk-sep" aria-hidden="true">›</span>', array_map(fn($p) => '<b>' . help_inline($p, $ctx) . '</b>', $parts)) . '</span>';
    }
    if (preg_match('/^bar:(.+)$/', $code, $m)) {
        $html = '<span class="hk-bar" role="img" aria-label="' . help_e($it ? 'Barra degli strumenti' : 'Toolbar') . '">';
        $named = '';
        foreach (array_map('trim', explode(',', $m[1])) as $b) {
            if ($b === '|') { $html .= '<span class="hk-bsep"></span>'; continue; }
            $on = $b !== '' && $b[0] === '*';
            if ($on) $b = substr($b, 1);
            [$icon, $label] = help_lookup($b, $it);
            $html .= '<span class="hk-b' . ($on ? ' on' : '') . '" title="' . help_e($label) . '">' . help_svg($icon, 16) . '</span>';
            if ($on) $named .= ($named ? ', ' : '') . $label;
        }
        $html .= '</span>';
        if ($named !== '') $html = '<span class="hk-barw">' . $html . '<span class="hk-barl">' . help_svg('mouse-pointer-click', 14) . help_e($named) . '</span></span>';
        return $html;
    }
    if (preg_match('/^icon:([a-z0-9-]+)(?:\|(.+))?$/', $code, $m)) {
        if (!isset($m[2]) || $m[2] === '') return '<span class="hk-ic" title="' . help_e($m[1]) . '">' . help_svg($m[1], 17) . '</span>';
        return '<span class="hk-btn">' . help_svg($m[1], 16) . '<span>' . help_inline($m[2], $ctx) . '</span></span>';
    }
    if (isset($reg[$code])) {
        [$icon, $en, $itl] = $reg[$code];
        return '<span class="hk-btn">' . help_svg($icon, 16) . '<span>' . help_e($it ? $itl : $en) . '</span></span>';
    }
    $ctx['unknown'][] = $code;
    return help_e('[[' . $code . ']]');
}

/** [icon, label] of a button of [[bar:…]]: a function of the set, or icon:name(|label). */
function help_lookup(string $b, bool $it): array
{
    $reg = help_registry();
    if (isset($reg[$b])) return [$reg[$b][0], $it ? $reg[$b][2] : $reg[$b][1]];
    if (preg_match('/^icon:([a-z0-9-]+)(?:\|(.+))?$/', $b, $m)) return [$m[1], $m[2] ?? $m[1]];
    return ['circle', $b];
}

/** The text of an article without marks, for the search: the buttons by their names in its language, no table lines. */
function help_plain(string $md, string $lang = 'en'): string
{
    $it = $lang === 'it';
    $s = (string)preg_replace_callback('/\[\[([^\]]+)\]\]/', static function ($m) use ($it) {
        $code = trim($m[1]);
        if (preg_match('/^key:(.+)$/', $code, $k)) return str_ireplace('mod+', 'Ctrl/⌘+', trim($k[1]));
        if (preg_match('/^menu:(.+)$/', $code, $k)) return implode(' › ', array_map(fn($p) => help_lookup(trim($p), $it)[1], preg_split('/\s*>\s*/', $k[1])));
        if (preg_match('/^bar:(.+)$/', $code, $k)) return implode(', ', array_map(fn($b) => help_lookup(substr(trim($b), 1), $it)[1], array_filter(explode(',', $k[1]), fn($b) => str_starts_with(trim($b), '*'))));
        if (preg_match('/^icon:[a-z0-9-]+(?:\|(.+))?$/', $code, $k)) return $k[1] ?? '';
        return help_lookup($code, $it)[1];
    }, $md);
    $s = (string)preg_replace('/^\s*\|?\s*:?-{3,}[\s|:-]*$/m', ' ', $s); // the line under the head of a table
    $s = (string)preg_replace('/!\[([^\]]*)\]\([^)]*\)/', '$1', $s);
    $s = (string)preg_replace('/\[([^\]]+)\]\([^)]*\)/', '$1', $s);
    $s = (string)preg_replace('/[#>*_`|]+|\[!(tip|note|warning)\]/i', ' ', $s);
    return trim((string)preg_replace('/\s+/', ' ', $s));
}

/** Words to read the article: minutes. */
function help_minutes(string $md): int
{
    return max(1, (int)round(str_word_count(help_plain($md)) / 180));
}

// ---------------------------------------------------------------- the search

/**
 * The articles that match $q in $lang (and only those of $app, when given): every word must be found somewhere; the
 * title counts most, then the keywords, the headings, the summary and the text. [[article, score, snippet html]…]
 */
function help_search(string $q, string $lang, string $app = '', int $max = 40, bool $admin = false): array
{
    $words = array_values(array_filter(preg_split('/[\s,.;:!?()"«»]+/u', help_fold($q)) ?: [], fn($w) => mb_strlen($w) > 1 || ctype_digit($w)));
    if (!$words) return [];
    $res = [];
    foreach (help_all($admin) as $a => $slugs) {
        if ($app !== '' && $a !== $app) continue;
        foreach ($slugs as $slug => $langs) {
            $art = $langs[$lang] ?? null;
            if (!$art) continue;
            $f = [
                'title' => help_fold($art['title']) . ' ' . help_fold(help_app_name($a)),
                'keys' => help_fold($art['keywords']),
                'heads' => help_fold(implode(' ', preg_match_all('/^#{2,4}\s+(.+)$/m', $art['body'], $hm) ? $hm[1] : [])),
                'summary' => help_fold($art['summary']),
                'body' => help_fold(help_plain($art['body'], $lang)),
            ];
            $score = 0;
            foreach ($words as $w) {
                $s = 0;
                foreach (['title' => 12, 'keys' => 7, 'heads' => 5, 'summary' => 4, 'body' => 1] as $k => $weight) {
                    $c = substr_count($f[$k], $w);
                    if ($c) $s += $weight * min($c, $k === 'body' ? 6 : 2) + (preg_match('/\b' . preg_quote($w, '/') . '/u', $f[$k]) ? $weight : 0);
                }
                if ($s === 0) continue 2; // every word must be there
                $score += $s;
            }
            $res[] = [$art, $score, help_snippet(help_plain($art['body'], $lang), $words)];
        }
    }
    usort($res, fn($x, $y) => $y[1] <=> $x[1]);
    return array_slice($res, 0, $max);
}

/** A piece of text around the first word found, with the words marked. */
function help_snippet(string $text, array $words): string
{
    $fold = help_fold($text);
    $pos = PHP_INT_MAX;
    foreach ($words as $w) { $p = mb_strpos($fold, $w); if ($p !== false && $p < $pos) $pos = $p; }
    if ($pos === PHP_INT_MAX) $pos = 0;
    $start = max(0, $pos - 70);
    $cut = mb_substr($text, $start, 220);
    $html = help_e(($start > 0 ? '…' : '') . $cut . (mb_strlen($text) > $start + 220 ? '…' : ''));
    // mark the words (case and accents ignored: on the folded copy, by position)
    // only where a word starts ("tema" marked in "tema scuro", not inside "sistema")
    foreach ($words as $w) $html = (string)preg_replace('/(?<![\p{L}\p{N}])(' . preg_quote($w, '/') . ')/iu', '<mark>$1</mark>', $html);
    return $html;
}

// ---------------------------------------------------------------- the database

/** The credentials of the accounts (those of SavSchedules), or null. */
function help_credentials(): ?array
{
    static $c = false;
    if ($c !== false) return $c;
    $file = (getenv('SAVOFFICE_CREDENTIALS') ?: getenv('SAVSCHEDULES_CREDENTIALS')) ?: dirname(HELP_DIR) . '/savschedules/credentials.php';
    if (!is_file($file)) return $c = null;
    $read = static function (string $file): array {
        $localhost_db = $username_db = $password_db = $database_name = null;
        $table_prefix = 'sch_';
        $master_emails = [];
        require $file;
        return [(string)$localhost_db, (string)$username_db, (string)$password_db, (string)$database_name, (string)($table_prefix ?: 'sch_'), (array)$master_emails];
    };
    [$host, $user, $pass, $name, $prefix, $masters] = $read($file);
    if ($host === '' || $user === '' || $name === '' || !preg_match('/^[A-Za-z0-9_]{0,20}$/', $prefix)) return $c = null;
    return $c = ['host' => $host, 'user' => $user, 'pass' => $pass, 'name' => $name, 'prefix' => $prefix,
        'masters' => array_values(array_filter(array_map(fn($e) => mb_strtolower(trim((string)$e)), $masters)))];
}

/** The database, or null when there is none or it does not answer (the guides go on without it). */
function help_pdo(): ?PDO
{
    static $pdo = false;
    if ($pdo !== false) return $pdo;
    $c = help_credentials();
    if (!$c) return $pdo = null;
    $host = $c['host'];
    $port = 3306;
    if (preg_match('/^(.+):(\d+)$/', $host, $m)) { $host = $m[1]; $port = (int)$m[2]; }
    try {
        $pdo = new PDO(sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $host, $port, $c['name']), $c['user'], $c['pass'], [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC, PDO::ATTR_EMULATE_PREPARES => false, PDO::ATTR_TIMEOUT => 4,
        ]);
        $pdo->exec("SET time_zone = '+00:00'");
    } catch (Throwable $e) {
        error_log('SavOffice help: no database: ' . $e->getMessage());
        $pdo = null;
    }
    return $pdo;
}

/** A table of the guides: `sch_help_articles`. */
function help_t(string $name): string
{
    return '`' . (help_credentials()['prefix'] ?? 'sch_') . 'help_' . $name . '`';
}

/** An account table (users, auth_tokens). */
function help_ta(string $name): string
{
    return '`' . (help_credentials()['prefix'] ?? 'sch_') . $name . '`';
}

/** Makes the tables of the guides (once: a row in the meta table says the version). */
function help_install(PDO $pdo): void
{
    static $done = false;
    if ($done) return;
    $done = true;
    $e = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
    try {
        $v = (int)$pdo->query('SELECT v FROM ' . help_t('meta') . " WHERE k = 'schema'")->fetchColumn();
        if ($v >= 1) return;
    } catch (Throwable $x) { /* not made yet */ }
    $pdo->exec('CREATE TABLE IF NOT EXISTS ' . help_t('meta') . " (`k` VARCHAR(30) NOT NULL PRIMARY KEY, `v` VARCHAR(200) NOT NULL) $e");
    $pdo->exec('CREATE TABLE IF NOT EXISTS ' . help_t('articles') . " (
        `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        `app` VARCHAR(30) NOT NULL, `slug` VARCHAR(80) NOT NULL, `lang` CHAR(2) NOT NULL,
        `title` VARCHAR(200) NOT NULL, `summary` VARCHAR(400) NOT NULL DEFAULT '', `category` VARCHAR(20) NOT NULL, `position` INT NOT NULL DEFAULT 100,
        `keywords` VARCHAR(400) NOT NULL DEFAULT '', `body` MEDIUMTEXT NOT NULL,
        `status` ENUM('published','draft','hidden') NOT NULL DEFAULT 'published',
        `updated_at` DATETIME NOT NULL, `updated_by` INT UNSIGNED NULL,
        UNIQUE KEY `uq_art` (`app`, `slug`, `lang`)
    ) $e");
    $pdo->exec('CREATE TABLE IF NOT EXISTS ' . help_t('history') . " (
        `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        `app` VARCHAR(30) NOT NULL, `slug` VARCHAR(80) NOT NULL, `lang` CHAR(2) NOT NULL,
        `title` VARCHAR(200) NOT NULL, `summary` VARCHAR(400) NOT NULL DEFAULT '', `category` VARCHAR(20) NOT NULL, `position` INT NOT NULL DEFAULT 100,
        `keywords` VARCHAR(400) NOT NULL DEFAULT '', `body` MEDIUMTEXT NOT NULL, `status` VARCHAR(10) NOT NULL,
        `saved_at` DATETIME NOT NULL, `saved_by` INT UNSIGNED NULL, `what` VARCHAR(10) NOT NULL DEFAULT 'save',
        KEY `ix_art` (`app`, `slug`, `lang`, `id`)
    ) $e");
    $pdo->exec('CREATE TABLE IF NOT EXISTS ' . help_t('ratings') . " (
        `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        `app` VARCHAR(30) NOT NULL, `slug` VARCHAR(80) NOT NULL, `lang` CHAR(2) NOT NULL,
        `stars` TINYINT UNSIGNED NOT NULL, `comment` TEXT NULL, `voter` CHAR(64) NOT NULL, `user_id` INT UNSIGNED NULL,
        `created_at` DATETIME NOT NULL, `updated_at` DATETIME NOT NULL, `done` TINYINT(1) NOT NULL DEFAULT 0,
        UNIQUE KEY `uq_vote` (`app`, `slug`, `voter`), KEY `ix_art` (`app`, `slug`), KEY `ix_new` (`done`, `updated_at`)
    ) $e");
    $pdo->exec('CREATE TABLE IF NOT EXISTS ' . help_t('images') . " (
        `name` VARCHAR(120) NOT NULL PRIMARY KEY, `mime` VARCHAR(30) NOT NULL, `data` MEDIUMBLOB NOT NULL,
        `width` INT UNSIGNED NOT NULL DEFAULT 0, `height` INT UNSIGNED NOT NULL DEFAULT 0, `bytes` INT UNSIGNED NOT NULL DEFAULT 0,
        `created_at` DATETIME NOT NULL, `created_by` INT UNSIGNED NULL
    ) $e");
    $pdo->exec('INSERT INTO ' . help_t('meta') . " (k, v) VALUES ('schema', '1'), ('secret', '" . bin2hex(random_bytes(24)) . "') ON DUPLICATE KEY UPDATE v = IF(k = 'schema', '1', v)");
}

/** The rows of the database over the files (empty without a database or before the tables exist). */
function help_db_rows(): array
{
    static $rows = null;
    if ($rows !== null) return $rows;
    $pdo = help_pdo();
    if (!$pdo) return $rows = [];
    try {
        return $rows = $pdo->query('SELECT id, app, slug, lang, title, summary, category, position, keywords, body, status, updated_at FROM ' . help_t('articles'))->fetchAll();
    } catch (Throwable $e) {
        return $rows = [];
    }
}

/** The pictures uploaded in the admin area: [name => version]. */
function help_uploads(): array
{
    static $up = null;
    if ($up !== null) return $up;
    $pdo = help_pdo();
    if (!$pdo) return $up = [];
    try {
        $up = [];
        foreach ($pdo->query('SELECT name, UNIX_TIMESTAMP(created_at) t FROM ' . help_t('images'))->fetchAll() as $r) $up[$r['name']] = (int)$r['t'];
        return $up;
    } catch (Throwable $e) {
        return $up = [];
    }
}

/** How an article was rated: [count, average] (0, 0 without ratings or database). */
function help_rating(string $app, string $slug): array
{
    $pdo = help_pdo();
    if (!$pdo) return [0, 0.0];
    try {
        $st = $pdo->prepare('SELECT COUNT(*) n, AVG(stars) a FROM ' . help_t('ratings') . ' WHERE app = ? AND slug = ?');
        $st->execute([$app, $slug]);
        $r = $st->fetch();
        return [(int)$r['n'], round((float)$r['a'], 1)];
    } catch (Throwable $e) {
        return [0, 0.0];
    }
}

/** The signed-in account of the suite (its session cookie), or null. */
function help_user(): ?array
{
    static $u = false;
    if ($u !== false) return $u;
    $token = $_COOKIE['savoffice_auth'] ?? '';
    $pdo = help_pdo();
    if (!$pdo || !is_string($token) || !preg_match('/^[a-f0-9]{64}$/', $token)) return $u = null;
    try {
        $st = $pdo->prepare('SELECT u.id, u.name, u.email, u.email_verified_at, u.status, a.csrf_token FROM ' . help_ta('auth_tokens') . ' a JOIN ' . help_ta('users') . ' u ON u.id = a.user_id
            WHERE a.token_hash = ? AND a.expires_at > UTC_TIMESTAMP()');
        $st->execute([hash('sha256', $token)]);
        $row = $st->fetch();
        if (!$row || $row['status'] !== 'active') return $u = null;
        $row['id'] = (int)$row['id'];
        $row['admin'] = !empty($row['email_verified_at']) && in_array(mb_strtolower((string)$row['email']), help_credentials()['masters'] ?? [], true);
        return $u = $row;
    } catch (Throwable $e) {
        return $u = null;
    }
}
