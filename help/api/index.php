<?php
/**
 * SavOffice help — the API of the guide (../lib.php). JSON unless said otherwise.
 *
 * For everyone:
 *   GET  me                       {signedIn, admin, name, email, csrf (administrators only)}
 *   GET  search  q, lang, in      the articles found while typing (the page of results is ../../help.php)
 *   POST rate    {app, slug, lang, stars 1–5, comment?}   one rating per visitor and article; a new one replaces it
 *   GET  img     n                a picture uploaded in the admin area (not JSON)
 * For the administrators of the suite (the master_emails of SavSchedules), POST with the header X-CSRF-Token:
 *   GET  admin.list               every article, its languages, where it comes from, its rating, its new comments
 *   GET  admin.get   app, slug, lang     the article, the file it comes from, its saved versions
 *   GET  admin.version id         one saved version
 *   POST admin.save  {app, slug, lang, title, summary, category, order, keywords, body, status}
 *   POST admin.restore {app, slug, lang}   drops the change: the file shows again (the change stays in the history)
 *   POST admin.delete {app, slug, lang}    an article written here (a file can only be hidden: status "hidden")
 *   POST admin.preview {body, lang}       the HTML of the Markdown, with the pictures still missing
 *   GET  admin.feedback  filter (new|comments|all), app     the ratings, newest first
 *   POST admin.feedback.done {id, done}
 *   GET  admin.images             the uploaded pictures and those the articles ask for and nobody uploaded yet
 *   POST admin.upload (multipart: file, name)   name: "<app>/<name>" (a picture an article asks for) or empty
 *   POST admin.image.delete {name}
 */
declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/include/maintenance-gate.php'; // SavOffice in maintenance: a 503 with X-Maintenance, before anything else

require dirname(__DIR__) . '/lib.php';

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: same-origin');

function out($data, int $code = 200): void
{
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

function fail(string $error, int $code = 400): void
{
    out(['ok' => false, 'error' => $error], $code);
}

function body(): array
{
    $b = json_decode((string)file_get_contents('php://input'), true);
    return is_array($b) ? $b : [];
}

function str(array $b, string $k, int $max): string
{
    $v = $b[$k] ?? '';
    return is_string($v) || is_numeric($v) ? mb_substr(trim((string)$v), 0, $max) : '';
}

function db(): PDO
{
    $pdo = help_pdo();
    if (!$pdo) fail('no_database', 503);
    help_install($pdo);
    return $pdo;
}

function admin(): array
{
    $u = help_user();
    if (!$u) fail('signed_out', 401);
    if (!$u['admin']) fail('forbidden', 403);
    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        $sent = (string)($_SERVER['HTTP_X_CSRF_TOKEN'] ?? '');
        if ($sent === '' || !hash_equals((string)$u['csrf_token'], $sent)) fail('csrf', 403);
    }
    header('Cache-Control: no-store');
    return $u;
}

function key_of(array $b): array
{
    $app = str($b, 'app', 30);
    $slug = str($b, 'slug', 80);
    $lang = str($b, 'lang', 2);
    if (!isset(help_apps()[$app]) || !preg_match('/^[a-z0-9][a-z0-9-]{0,79}$/', $slug) || !in_array($lang, HELP_LANGS, true)) fail('bad_article');
    return [$app, $slug, $lang];
}

/** Who rates: the same browser at the same address, never kept as it is. */
function voter(PDO $pdo): string
{
    $secret = (string)$pdo->query('SELECT v FROM ' . help_t('meta') . " WHERE k = 'secret'")->fetchColumn();
    return hash('sha256', $secret . '|' . ($_SERVER['REMOTE_ADDR'] ?? '') . '|' . substr((string)($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 200));
}

/** Keeps what is in the database before it is changed, for the history. */
function keep_version(PDO $pdo, string $app, string $slug, string $lang, ?int $by, string $what): void
{
    $pdo->prepare('INSERT INTO ' . help_t('history') . ' (app, slug, lang, title, summary, category, position, keywords, body, status, saved_at, saved_by, what)
        SELECT app, slug, lang, title, summary, category, position, keywords, body, status, UTC_TIMESTAMP(), ?, ? FROM ' . help_t('articles') . ' WHERE app = ? AND slug = ? AND lang = ?')
        ->execute([$by, $what, $app, $slug, $lang]);
}

/** The pictures the articles ask for (img:<app>/<name>): [name => [articles…]]. */
function wanted(): array
{
    $want = [];
    foreach (help_all(true) as $app => $slugs) foreach ($slugs as $slug => $langs) foreach ($langs as $lang => $a) {
        if (preg_match_all('/\]\(img:([a-z]+\/[a-z0-9][a-z0-9-]*)/', $a['body'], $m)) foreach ($m[1] as $n) $want[$n][] = "$app/$slug";
    }
    foreach (glob(HELP_DIR . '/articles/*/_shots.md') ?: [] as $f) {
        $app = basename(dirname($f));
        if (preg_match_all('/^\s*-\s*([a-z0-9][a-z0-9-]*)\s*:\s*(.*)$/m', (string)file_get_contents($f), $m, PREG_SET_ORDER)) foreach ($m as $x) $want["$app/$x[1]"]['how'] = trim($x[2]);
    }
    foreach ($want as &$w) { $how = $w['how'] ?? ''; unset($w['how']); $w = ['articles' => array_values(array_unique($w)), 'how' => $how]; }
    return $want;
}

$r = (string)($_GET['r'] ?? '');
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

switch ($r) {
    case 'me':
        header('Cache-Control: no-store');
        $u = help_user();
        out(['ok' => true, 'signedIn' => (bool)$u, 'admin' => (bool)($u['admin'] ?? false), 'name' => $u['name'] ?? null, 'email' => $u['email'] ?? null,
            'csrf' => ($u['admin'] ?? false) ? $u['csrf_token'] : null, 'database' => help_pdo() !== null]);

    case 'search':
        $lang = in_array($_GET['lang'] ?? '', HELP_LANGS, true) ? $_GET['lang'] : 'en';
        $in = (string)($_GET['in'] ?? '');
        if (!isset(help_apps()[$in])) $in = '';
        $q = mb_substr(trim((string)($_GET['q'] ?? '')), 0, 120);
        $found = help_search($q, $lang, $in, 60);
        $keep = isset($_SERVER['HTTP_REFERER']) && str_contains((string)$_SERVER['HTTP_REFERER'], 'lang=') ? '?lang=' . $lang : '';
        header('Cache-Control: public, max-age=60');
        out(['ok' => true, 'total' => count($found), 'results' => array_map(fn($x) => [
            'app' => $x[0]['app'], 'appName' => help_app_name($x[0]['app'], null, $lang), 'slug' => $x[0]['slug'], 'title' => $x[0]['title'],
            'category' => HELP_CATEGORIES[$x[0]['category']][$lang === 'it' ? 1 : 0], 'snippet' => $x[2],
            'url' => help_url($x[0]['app'], $x[0]['slug']) . $keep, 'icon' => ($x[0]['app'] === HELP_SUITE || $x[0]['app'] === HELP_ADMIN ? '' : '/' . $x[0]['app']) . '/icons/favicon.svg',
        ], array_slice($found, 0, 8))]);

    case 'rate':
        if ($method !== 'POST') fail('method', 405);
        $pdo = db();
        $b = body();
        [$app, $slug, $lang] = key_of($b);
        if (!help_get($app, $slug, $lang)) fail('not_found', 404);
        $stars = (int)($b['stars'] ?? 0);
        if ($stars < 1 || $stars > 5) fail('bad_stars');
        $comment = str($b, 'comment', 2000);
        $v = voter($pdo);
        $st = $pdo->prepare('SELECT COUNT(*) FROM ' . help_t('ratings') . ' WHERE voter = ? AND updated_at > UTC_TIMESTAMP() - INTERVAL 1 HOUR');
        $st->execute([$v]);
        if ((int)$st->fetchColumn() > 40) fail('rate_limited', 429);
        $uid = help_user()['id'] ?? null;
        // a new comment is news for the administrators again; a rating without a comment keeps the one already sent
        $pdo->prepare('INSERT INTO ' . help_t('ratings') . ' (app, slug, lang, stars, comment, voter, user_id, created_at, updated_at, done) VALUES (?,?,?,?,?,?,?,UTC_TIMESTAMP(),UTC_TIMESTAMP(),0)
            ON DUPLICATE KEY UPDATE stars = VALUES(stars), lang = VALUES(lang), user_id = COALESCE(VALUES(user_id), user_id), updated_at = UTC_TIMESTAMP(),
            comment = IF(VALUES(comment) IS NULL, comment, VALUES(comment)), done = IF(VALUES(comment) IS NULL, done, 0)')
            ->execute([$app, $slug, $lang, $stars, $comment === '' ? null : $comment, $v, $uid]);
        [$n, $avg] = help_rating($app, $slug);
        out(['ok' => true, 'votes' => $n, 'avg' => $avg]);

    case 'img':
        $n = (string)($_GET['n'] ?? '');
        $pdo = help_pdo();
        if (!$pdo || !preg_match('~^[a-z0-9-]+/[a-z0-9][a-z0-9-]*$~', $n)) { http_response_code(404); exit; }
        $st = $pdo->prepare('SELECT mime, data FROM ' . help_t('images') . ' WHERE name = ?');
        try { $st->execute([$n]); } catch (Throwable $e) { http_response_code(404); exit; }
        $row = $st->fetch();
        if (!$row) { http_response_code(404); exit; }
        header('Content-Type: ' . $row['mime']);
        header('Cache-Control: public, max-age=31536000, immutable'); // the address carries the version
        header("Content-Security-Policy: default-src 'none'");
        echo $row['data'];
        exit;

    // ---------------------------------------------------------------- the administrators

    case 'admin.list':
        admin();
        $pdo = db();
        $rates = [];
        foreach ($pdo->query('SELECT app, slug, COUNT(*) n, AVG(stars) a, SUM(comment IS NOT NULL AND done = 0) fresh FROM ' . help_t('ratings') . ' GROUP BY app, slug')->fetchAll() as $x)
            $rates["$x[app]/$x[slug]"] = ['votes' => (int)$x['n'], 'avg' => round((float)$x['a'], 2), 'fresh' => (int)$x['fresh']];
        $list = [];
        foreach (help_all(true) as $app => $slugs) foreach ($slugs as $slug => $langs) {
            $one = ['app' => $app, 'slug' => $slug, 'langs' => [], 'rating' => $rates["$app/$slug"] ?? ['votes' => 0, 'avg' => 0, 'fresh' => 0]];
            foreach ($langs as $lang => $a) $one['langs'][$lang] = ['title' => $a['title'], 'category' => $a['category'], 'order' => $a['order'], 'status' => $a['status'],
                'source' => $a['source'], 'original' => !empty($a['original']), 'updated' => $a['updated']];
            $list[] = $one;
        }
        $apps = [];
        foreach (help_apps() as $k => $nm) $apps[] = ['slug' => $k, 'name' => $nm];
        $cats = [];
        foreach (HELP_CATEGORIES as $k => [$en, $itl, $ic]) $cats[] = ['key' => $k, 'en' => $en, 'it' => $itl, 'icon' => $ic];
        out(['ok' => true, 'articles' => $list, 'apps' => $apps, 'categories' => $cats,
            'fresh' => (int)$pdo->query('SELECT COUNT(*) FROM ' . help_t('ratings') . ' WHERE comment IS NOT NULL AND done = 0')->fetchColumn(),
            'votes' => (int)$pdo->query('SELECT COUNT(*) FROM ' . help_t('ratings'))->fetchColumn(),
            'avg' => round((float)$pdo->query('SELECT AVG(stars) FROM ' . help_t('ratings'))->fetchColumn(), 2)]);

    case 'admin.get':
        admin();
        $pdo = db();
        [$app, $slug, $lang] = key_of($_GET);
        $a = help_all(true)[$app][$slug][$lang] ?? null;
        $file = help_file_articles()[$app][$slug][$lang] ?? null;
        $st = $pdo->prepare('SELECT h.id, h.saved_at, h.what, h.status, h.title, u.name FROM ' . help_t('history') . ' h LEFT JOIN ' . help_ta('users') . ' u ON u.id = h.saved_by WHERE h.app = ? AND h.slug = ? AND h.lang = ? ORDER BY h.id DESC LIMIT 50');
        $st->execute([$app, $slug, $lang]);
        $st2 = $pdo->prepare('SELECT stars, COUNT(*) n FROM ' . help_t('ratings') . ' WHERE app = ? AND slug = ? GROUP BY stars');
        $st2->execute([$app, $slug]);
        $dist = array_fill(1, 5, 0);
        foreach ($st2->fetchAll() as $x) $dist[(int)$x['stars']] = (int)$x['n'];
        $pick = fn(?array $x) => $x ? array_intersect_key($x, array_flip(['title', 'summary', 'category', 'order', 'keywords', 'body', 'status', 'source', 'updated', 'original'])) : null;
        out(['ok' => true, 'article' => $pick($a), 'file' => $pick($file), 'history' => $st->fetchAll(), 'stars' => $dist,
            'other' => $pick(help_all(true)[$app][$slug][$lang === 'it' ? 'en' : 'it'] ?? null)]);

    case 'admin.version':
        admin();
        $st = db()->prepare('SELECT * FROM ' . help_t('history') . ' WHERE id = ?');
        $st->execute([(int)($_GET['id'] ?? 0)]);
        $v = $st->fetch();
        if (!$v) fail('not_found', 404);
        out(['ok' => true, 'version' => $v]);

    case 'admin.save':
        $u = admin();
        $pdo = db();
        $b = body();
        [$app, $slug, $lang] = key_of($b);
        $title = str($b, 'title', 200);
        if ($title === '') fail('no_title');
        $cat = str($b, 'category', 20);
        if (!isset(HELP_CATEGORIES[$cat])) fail('bad_category');
        $status = in_array($b['status'] ?? '', ['published', 'draft', 'hidden'], true) ? $b['status'] : 'published';
        $body = is_string($b['body'] ?? null) ? str_replace("\r\n", "\n", $b['body']) : '';
        if (strlen($body) > 400000) fail('too_long');
        // a new article must not take the address of another one by mistake
        if (!empty($b['new']) && isset(help_all(true)[$app][$slug][$lang])) fail('exists', 409);
        keep_version($pdo, $app, $slug, $lang, $u['id'], 'save');
        $pdo->prepare('INSERT INTO ' . help_t('articles') . ' (app, slug, lang, title, summary, category, position, keywords, body, status, updated_at, updated_by) VALUES (?,?,?,?,?,?,?,?,?,?,UTC_TIMESTAMP(),?)
            ON DUPLICATE KEY UPDATE title = VALUES(title), summary = VALUES(summary), category = VALUES(category), position = VALUES(position), keywords = VALUES(keywords),
            body = VALUES(body), status = VALUES(status), updated_at = UTC_TIMESTAMP(), updated_by = VALUES(updated_by)')
            ->execute([$app, $slug, $lang, $title, str($b, 'summary', 400), $cat, (int)($b['order'] ?? 100), str($b, 'keywords', 400), $body, $status, $u['id']]);
        out(['ok' => true]);

    case 'admin.restore':
    case 'admin.delete':
        $u = admin();
        $pdo = db();
        [$app, $slug, $lang] = key_of(body());
        $hasFile = isset(help_file_articles()[$app][$slug][$lang]);
        if ($r === 'admin.restore' && !$hasFile) fail('no_original');
        if ($r === 'admin.delete' && $hasFile) fail('has_original'); // a file is hidden, not deleted
        keep_version($pdo, $app, $slug, $lang, $u['id'], $r === 'admin.restore' ? 'restore' : 'delete');
        $pdo->prepare('DELETE FROM ' . help_t('articles') . ' WHERE app = ? AND slug = ? AND lang = ?')->execute([$app, $slug, $lang]);
        out(['ok' => true]);

    case 'admin.preview':
        admin();
        $b = body();
        $ctx = ['lang' => ($b['lang'] ?? '') === 'it' ? 'it' : 'en', 'admin' => true];
        $html = help_markdown(is_string($b['body'] ?? null) ? $b['body'] : '', $ctx);
        out(['ok' => true, 'html' => $html, 'unknown' => array_values(array_unique($ctx['unknown'] ?? [])), 'missing' => array_values(array_unique($ctx['missing']))]);

    case 'admin.feedback':
        admin();
        $pdo = db();
        $filter = (string)($_GET['filter'] ?? 'new');
        $where = ['1'];
        $args = [];
        if ($filter === 'new') $where[] = 'r.comment IS NOT NULL AND r.done = 0';
        elseif ($filter === 'comments') $where[] = 'r.comment IS NOT NULL';
        if (isset(help_apps()[$_GET['app'] ?? ''])) { $where[] = 'r.app = ?'; $args[] = $_GET['app']; }
        if (preg_match('/^[a-z0-9-]+$/', (string)($_GET['slug'] ?? ''))) { $where[] = 'r.slug = ?'; $args[] = $_GET['slug']; }
        $st = $pdo->prepare('SELECT r.id, r.app, r.slug, r.lang, r.stars, r.comment, r.updated_at, r.done, u.name, u.email FROM ' . help_t('ratings') . ' r LEFT JOIN ' . help_ta('users') . ' u ON u.id = r.user_id
            WHERE ' . implode(' AND ', $where) . ' ORDER BY r.updated_at DESC LIMIT 300');
        $st->execute($args);
        $rows = $st->fetchAll();
        foreach ($rows as &$x) { $x['title'] = help_get($x['app'], $x['slug'], $x['lang'], true)['title'] ?? $x['slug']; $x['done'] = (bool)$x['done']; $x['id'] = (int)$x['id']; $x['stars'] = (int)$x['stars']; }
        out(['ok' => true, 'feedback' => $rows]);

    case 'admin.feedback.done':
        admin();
        $b = body();
        db()->prepare('UPDATE ' . help_t('ratings') . ' SET done = ? WHERE id = ?')->execute([!empty($b['done']) ? 1 : 0, (int)($b['id'] ?? 0)]);
        out(['ok' => true]);

    case 'admin.images':
        admin();
        $pdo = db();
        $have = [];
        foreach ($pdo->query('SELECT name, mime, width, height, bytes, UNIX_TIMESTAMP(created_at) t FROM ' . help_t('images') . ' ORDER BY created_at DESC')->fetchAll() as $x)
            $have[$x['name']] = ['name' => $x['name'], 'width' => (int)$x['width'], 'height' => (int)$x['height'], 'bytes' => (int)$x['bytes'], 'url' => '/help/api/?r=img&n=' . rawurlencode($x['name']) . '&v=' . $x['t'], 'in' => 'db'];
        $want = wanted();
        $files = [];
        // name.it.png and name.en.png are the two languages of one picture: listed once, under its name
        foreach (glob(HELP_DIR . '/img/*/*.{png,jpg,webp}', GLOB_BRACE) ?: [] as $f) $files[basename(dirname($f)) . '/' . preg_replace('/\.(it|en)$/', '', pathinfo($f, PATHINFO_FILENAME))] ??= '/help/img/' . basename(dirname($f)) . '/' . basename($f) . '?v=' . filemtime($f);
        $missing = [];
        foreach ($want as $n => $w) if (!isset($have[$n]) && !isset($files[$n])) $missing[] = ['name' => $n] + $w;
        $list = array_values($have);
        foreach ($files as $n => $url) if (!isset($have[$n])) $list[] = ['name' => $n, 'url' => $url, 'in' => 'file', 'width' => 0, 'height' => 0, 'bytes' => 0];
        foreach ($list as &$x) $x['articles'] = $want[$x['name']]['articles'] ?? [];
        out(['ok' => true, 'images' => $list, 'missing' => $missing]);

    case 'admin.upload':
        $u = admin();
        $pdo = db();
        $f = $_FILES['file'] ?? null;
        if (!$f || ($f['error'] ?? 1) !== UPLOAD_ERR_OK || !is_uploaded_file($f['tmp_name'])) fail('no_file');
        if ($f['size'] > 8 * 1024 * 1024) fail('too_big');
        $info = @getimagesize($f['tmp_name']);
        $mime = $info['mime'] ?? '';
        if (!in_array($mime, ['image/png', 'image/jpeg', 'image/webp', 'image/gif'], true)) fail('not_an_image');
        $name = (string)($_POST['name'] ?? '');
        if ($name === '') $name = 'upload/' . date('Ymd') . '-' . bin2hex(random_bytes(4));
        if (!preg_match('~^[a-z0-9-]+/[a-z0-9][a-z0-9-]{0,80}$~', $name)) fail('bad_name');
        $pdo->prepare('REPLACE INTO ' . help_t('images') . ' (name, mime, data, width, height, bytes, created_at, created_by) VALUES (?,?,?,?,?,?,UTC_TIMESTAMP(),?)')
            ->execute([$name, $mime, file_get_contents($f['tmp_name']), (int)$info[0], (int)$info[1], (int)$f['size'], $u['id']]);
        out(['ok' => true, 'name' => $name, 'url' => '/help/api/?r=img&n=' . rawurlencode($name) . '&v=' . time(),
            'markdown' => str_starts_with($name, 'upload/') ? '![](upload:' . $name . ')' : '![](img:' . $name . ')']);

    case 'admin.image.delete':
        admin();
        $n = str(body(), 'name', 120);
        db()->prepare('DELETE FROM ' . help_t('images') . ' WHERE name = ?')->execute([$n]);
        out(['ok' => true]);

    default:
        fail('not_found', 404);
}
