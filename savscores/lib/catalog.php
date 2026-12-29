<?php
/**
 * SavScores — the Catalogue: scores everybody can find, play, download and copy (CC0, see terms.html).
 *
 * Publishing makes a copy of a score of the account (sc_pubs): changing the score afterwards does not change what is in the
 * Catalogue until it is published again. A publication says what it is: «my own work» (own) or «a work already in the
 * public domain» (pd); either way the file goes out under CC0 and whoever publishes it states they have the right to.
 * Taking it out of the Catalogue does not take back the copies others made (CC0 cannot be revoked): the app says so.
 *
 * Collections: lists of published scores of an account, private or public. Likes: one per account and score.
 * Reports: of a published score or of a public collection, by anybody (anonymous too, rate-limited), through the shared
 * moderation of SavOffice (../../identity/moderation.php, wired in api/index.php); the masters review them in SavOffice
 * Admin and can suspend what was reported (status = suspended, with a note its owner reads).
 */

declare(strict_types=1);

const PUB_KINDS = ['own', 'pd'];
const PUB_GENRES = ['classical', 'folk', 'sacred', 'children', 'christmas', 'jazz', 'pop', 'study', 'other'];
const PUB_PAGE = 36;            // scores in a page of the Catalogue
const PUB_PER_DAY = 20;         // new publications of one account in a day
const PUB_MAX = 500;            // publications of one account
const COL_MAX = 100;            // collections of one account
const COL_ITEMS_MAX = 300;      // scores in one collection
/** The columns of a card (everything but the score itself). */
const PUB_CARD_COLS = 'p.id, p.pid, p.user_id, p.score_id, p.origin, p.title, p.composer, p.era, p.byname, p.kind, p.genre, p.level, p.about, p.ins, p.key_sig, p.time_sig, p.n_measures, p.plays, p.copies, p.likes, p.status, p.note, p.published_at, p.updated_at, (p.thumb IS NOT NULL AND p.thumb <> \'\') AS has_thumb';

/** The account of the request when it may act (signed in, active, confirmed), or null: a visitor. */
function visitor(): ?array
{
    $u = current_user();
    return $u && $u['status'] === 'active' && !empty($u['email_verified_at']) ? $u : null;
}

function pub_row(string $pid, bool $full = false): ?array
{
    $pid = valid_code($pid);
    if ($pid === '') return null;
    $row = q('SELECT ' . ($full ? 'p.*' : PUB_CARD_COLS) . ' FROM ' . t('sc_pubs') . ' p WHERE p.pid = ?', [$pid])->fetch();
    return $row ?: null;
}

/** A publication anybody may see (active), its owner and the masters (also when suspended); fails with not_found otherwise. */
function pub_seen(string $pid, ?array $u, bool $full = false): array
{
    $p = pub_row($pid, $full);
    if (!$p || ($p['status'] !== 'active' && !($u && ((int)$p['user_id'] === (int)$u['id'] || is_master($u))))) fail('pub_not_found', 404);
    return $p;
}

/** The address of the small picture of a publication (pub.thumb), with its version so a new one is fetched again. */
function pub_thumb_url(array $p): ?string
{
    return !empty($p['has_thumb']) || !empty($p['thumb']) ? 'api/?r=pub.thumb&id=' . $p['pid'] . '&v=' . strtotime($p['updated_at'] . ' UTC') : null;
}

/** A publication for a list: no score. $liked: the account likes it; $own: the owner (or a master) looks, with its status. */
function pub_card(array $p, bool $liked = false, bool $own = false): array
{
    $o = ['id' => $p['pid'], 'title' => $p['title'], 'composer' => $p['composer'], 'era' => $p['era'], 'by' => $p['byname'], 'kind' => $p['kind'], 'genre' => $p['genre'],
        'level' => (int)$p['level'], 'ins' => array_values(array_filter(explode(',', (string)$p['ins']))), 'key' => (int)$p['key_sig'], 'time' => $p['time_sig'], 'measures' => (int)$p['n_measures'],
        'plays' => (int)$p['plays'], 'copies' => (int)$p['copies'], 'likes' => (int)$p['likes'], 'liked' => $liked, 'thumb' => pub_thumb_url($p),
        'published' => iso($p['published_at']), 'updated' => iso($p['updated_at'])];
    if ($own) $o += ['status' => $p['status'], 'note' => $p['note'], 'score' => null];
    return $o;
}

/** The ids (sc_pubs.id) of $ids the account likes. */
function liked_set(?array $u, array $ids): array
{
    if (!$u || !$ids) return [];
    $in = implode(',', array_fill(0, count($ids), '?'));
    return array_fill_keys(array_map('intval', q('SELECT pub_id FROM ' . t('sc_likes') . " WHERE user_id = ? AND pub_id IN ($in)", array_merge([$u['id']], $ids))->fetchAll(PDO::FETCH_COLUMN)), true);
}

/**
 * For a list of the Catalogue: leaves out what the authors blocked by the account published (what SavScores publishes itself
 * always stays). $as: the table with their user_id. Returns [the condition, its values].
 */
function not_blocked(?array $u, string $as): array
{
    if (!$u) return ['1 = 1', []];
    return [($as === 'p' ? "(p.kind = 'sys' OR " : '(') . "NOT EXISTS (SELECT 1 FROM " . t('sc_blocks') . " b WHERE b.user_id = ? AND b.author_id = $as.user_id))", [$u['id']]];
}

/** Whether the account blocked the author of a publication or of a collection. */
function is_blocked(?array $u, array $x): bool
{
    return $u && ($x['kind'] ?? '') !== 'sys' && (bool)q('SELECT 1 FROM ' . t('sc_blocks') . ' WHERE user_id = ? AND author_id = ?', [$u['id'], $x['user_id']])->fetchColumn();
}

/** Cards of rows, with the likes of the account. */
function pub_cards(array $rows, ?array $u, bool $own = false): array
{
    $liked = liked_set($u, array_map(fn($p) => (int)$p['id'], $rows));
    return array_map(fn($p) => pub_card($p, isset($liked[(int)$p['id']]), $own), $rows);
}

/** The instruments of a score (the keys of model.js INSTRUMENTS), each once, in order. */
function pub_instruments(array $settings): array
{
    $out = [];
    foreach ($settings['parts'] ?? [] as $p) if (empty($p['off']) && !in_array($p['ins'], $out, true)) $out[] = $p['ins'];
    return $out;
}

/** The key (fifths) and the time signature where the score starts. */
function pub_start(array $items): array
{
    foreach ($items as $i) if (($i['t'] ?? '') === 'm') return [(int)($i['key'] ?? 0), isset($i['ts']) ? $i['ts'][0] . '/' . $i['ts'][1] : '4/4'];
    return [0, '4/4'];
}

/** Whether a score has at least one note: an empty one is not published. */
function pub_has_notes(array $items): bool
{
    foreach ($items as $i) {
        if (($i['t'] ?? '') !== 'm') continue;
        foreach ((array)($i['s'] ?? []) as $voices) foreach ((array)$voices as $v) foreach ((array)$v as $e) if (!empty($e['n'])) return true;
    }
    return false;
}

/** The words of a publication from the request (title, composer, era, name shown, kind, genre, level, about). */
function pub_fields(array $b, string $lang): array
{
    $by = s($b, 'byname', 80);
    if (mb_strlen($by) < 2) fail('byname_required', 422);
    return ['title' => clean_title($b['title'] ?? '', $lang), 'composer' => s($b, 'composer', 120), 'era' => s($b, 'era', 40), 'byname' => $by,
        'kind' => in_array($b['kind'] ?? '', PUB_KINDS, true) ? $b['kind'] : 'own', 'genre' => in_array($b['genre'] ?? '', PUB_GENRES, true) ? $b['genre'] : '',
        'level' => sc_int($b['level'] ?? 0, 0, 3, 0), 'about' => multiline($b, 'about', 4000)];
}

/**
 * The list of the Catalogue: q (title, composer, name shown), ins, genre, level, kind, composer (exact), sort (recent |
 * popular | title), page. $u: the account that looks, without the authors it blocked. Returns [rows, more].
 */
function pub_search(array $g, ?array $u = null): array
{
    [$seen, $args] = not_blocked($u, 'p');
    $where = ["p.status = 'active'", $seen];
    $qq = s($g, 'q', 80);
    if ($qq !== '') {
        $like = '%' . addcslashes($qq, '%_\\') . '%';
        $where[] = '(p.title LIKE ? OR p.composer LIKE ? OR p.byname LIKE ? OR p.era LIKE ?)';
        array_push($args, $like, $like, $like, $like);
    }
    $ins = s($g, 'ins', 20);
    if ($ins !== '' && in_array($ins, SC_INS, true)) { $where[] = 'CONCAT(\',\', p.ins, \',\') LIKE ?'; $args[] = '%,' . $ins . ',%'; }
    $genre = s($g, 'genre', 16);
    if (in_array($genre, PUB_GENRES, true)) { $where[] = 'p.genre = ?'; $args[] = $genre; }
    $level = sc_int($g['level'] ?? 0, 0, 3, 0);
    if ($level) { $where[] = 'p.level = ?'; $args[] = $level; }
    $kind = s($g, 'kind', 8);
    if (in_array($kind, PUB_KINDS, true)) { $where[] = 'p.kind = ?'; $args[] = $kind; }
    $comp = s($g, 'composer', 120);
    if ($comp !== '') { $where[] = 'p.composer = ?'; $args[] = $comp; }
    $sort = (string)($g['sort'] ?? 'recent');
    $order = $sort === 'popular' ? '(p.copies * 3 + p.likes * 2 + p.plays) DESC, p.published_at DESC' : ($sort === 'title' ? 'p.title ASC' : 'p.published_at DESC');
    $page = max(0, min(500, (int)($g['page'] ?? 0)));
    $rows = q('SELECT ' . PUB_CARD_COLS . ' FROM ' . t('sc_pubs') . ' p WHERE ' . implode(' AND ', $where) . " ORDER BY $order LIMIT " . (PUB_PAGE + 1) . ' OFFSET ' . $page * PUB_PAGE, $args)->fetchAll();
    return [array_slice($rows, 0, PUB_PAGE), count($rows) > PUB_PAGE];
}

/** A collection anybody may see (public and active), its owner and the masters; fails with not_found otherwise. */
function col_seen(string $cid, ?array $u): array
{
    $cid = valid_code($cid);
    $c = $cid === '' ? null : q('SELECT * FROM ' . t('sc_cols') . ' WHERE cid = ?', [$cid])->fetch();
    if (!$c) fail('col_not_found', 404);
    $own = $u && (int)$c['user_id'] === (int)$u['id'];
    if (!$own && !($u && is_master($u)) && (!(int)$c['public'] || $c['status'] !== 'active')) fail('col_not_found', 404);
    return $c;
}

function own_col(array $u, $cid): array
{
    $cid = valid_code($cid);
    $c = $cid === '' ? null : q('SELECT * FROM ' . t('sc_cols') . ' WHERE cid = ? AND user_id = ?', [$cid, $u['id']])->fetch();
    if (!$c) fail('col_not_found', 404);
    return $c;
}

/** A collection for a list: its words, how many scores, and the pictures of the first four. */
function col_card(array $c, bool $own = false): array
{
    $first = q('SELECT p.pid, p.updated_at, (p.thumb IS NOT NULL AND p.thumb <> \'\') AS has_thumb FROM ' . t('sc_col_items') . ' i JOIN ' . t('sc_pubs') . " p ON p.id = i.pub_id WHERE i.col_id = ? AND p.status = 'active' ORDER BY i.pos, i.added_at LIMIT 4", [$c['id']])->fetchAll();
    $n = (int)q('SELECT COUNT(*) FROM ' . t('sc_col_items') . ' i JOIN ' . t('sc_pubs') . " p ON p.id = i.pub_id WHERE i.col_id = ? AND p.status = 'active'", [$c['id']])->fetchColumn();
    $o = ['id' => $c['cid'], 'title' => $c['title'], 'about' => $c['about'], 'by' => $c['byname'], 'public' => (bool)(int)$c['public'], 'count' => $n,
        'thumbs' => array_values(array_filter(array_map('pub_thumb_url', $first))), 'updated' => iso($c['updated_at'])];
    if ($own) $o += ['status' => $c['status'], 'note' => $c['status'] === 'suspended' ? (string)$c['note'] : ''];
    return $o;
}

/** The address of a publication or of a collection, for links outside the app (sitemap, emails, the page itself). */
function pub_url(string $pid): string
{
    return app_url() . '?c=' . $pid;
}

/** A line in the log of the administrators (admin_log() in ../../identity/suite.php). */
function pub_audit(array $admin, string $action, string $target, string $note = ''): void
{
    admin_log('savscores', $admin, $action, $target, $note);
}

/** A published score ($kind 'score') or a collection ('collection') out of the Catalogue, with the note its owner reads, or back. */
function pub_suspend(array $admin, string $kind, int $id, bool $on, string $note = ''): void
{
    $tb = $kind === 'collection' ? 'sc_cols' : 'sc_pubs';
    $x = q('SELECT * FROM ' . t($tb) . ' WHERE id = ?', [$id])->fetch();
    if (!$x) fail($kind === 'collection' ? 'col_not_found' : 'pub_not_found', 404);
    $note = $on ? mb_substr($note, 0, 300) : '';
    q('UPDATE ' . t($tb) . ' SET status = ?, note = ? WHERE id = ?', [$on ? 'suspended' : 'active', $note, $id]);
    pub_audit($admin, $on ? 'suspend' : 'unsuspend', $x['title'] . ' (' . ($x['pid'] ?? $x['cid']) . ')', $note);
}

/**
 * What the page of the Catalogue (index.php ?catalog, ?c=<id>, ?collection=<id>) says before its script runs: the title,
 * the description, the canonical address, the picture of the link previews, structured data, and plain HTML with the
 * words and links of the page, for search engines and for the moment before the app draws it. Null when there is nothing
 * to show (an address that does not exist: the app says so). Never fails: a page without these words still works.
 */
function catalog_page(array $g, bool $it): ?array
{
    $e = static fn(string $s): string => htmlspecialchars($s, ENT_QUOTES | ENT_HTML5, 'UTF-8');
    $base = app_url();
    $lic = 'https://creativecommons.org/publicdomain/zero/1.0/';
    $link = static fn(array $p): string => '<li><a href="?c=' . $p['pid'] . '">' . $e($p['title']) . '</a>' . ($p['composer'] !== '' ? ' — ' . $e($p['composer']) : '') . '</li>';
    $name = $it ? 'Catalogo di SavScores' : 'SavScores Catalogue';
    // a score of an external source (OpenScore): its words and picture for link previews only (never indexed: index.php)
    if (!empty($g['x']) && function_exists('ext_find')) {
        $s = ext_find((string)$g['x']);
        if (!$s) return null;
        $x = ext_card($s);
        $desc = $it ? 'Lo spartito di «' . $x['title'] . '»' . ($x['composer'] !== '' ? ' di ' . $x['composer'] : '') . ', da ' . $x['source']['name'] . ', nel Catalogo di SavScores: guardalo, ascoltalo e aprilo in SavScores (CC0).'
            : 'The score of “' . $x['title'] . '”' . ($x['composer'] !== '' ? ' by ' . $x['composer'] : '') . ', from ' . $x['source']['name'] . ', in the SavScores Catalogue: look at it, listen to it and open it in SavScores (CC0).';
        $url = $base . '?x=' . $x['id'];
        return ['title' => $x['title'] . ($x['composer'] !== '' ? ' – ' . $x['composer'] : '') . ' · ' . $name, 'desc' => $desc, 'url' => $url, 'og' => 'x=' . $x['id'],
            'alt' => $x['title'] . ($x['composer'] !== '' ? ' – ' . $x['composer'] : ''), 'ld' => ['@context' => 'https://schema.org', '@type' => 'MusicComposition', 'name' => $x['title'], 'url' => $url],
            'html' => '<p><a href="?catalog">' . $e($name) . '</a></p><h1>' . $e($x['title']) . '</h1>' . ($x['composer'] !== '' ? '<p>' . $e($x['composer']) . '</p>' : '') . '<p>' . $e($desc) . '</p>'];
    }
    // a score shared with a link: its title, who wrote it and its picture for link previews only (never indexed: index.php).
    // A private or suspended score says nothing: the page of the app (that says the link does not work)
    if (!empty($g['s'])) {
        $s = shared_score((string)$g['s'], null);
        if (!$s) return null;
        $set = json_decode((string)$s['settings'], true) ?: [];
        $comp = trim((string)($set['composer'] ?? ''));
        $desc = $it ? 'Lo spartito di «' . $s['title'] . '»' . ($comp !== '' ? ' di ' . $comp : '') . ', condiviso da ' . $s['owner'] . ' con SavScores: guardalo, ascoltalo, scaricalo in PDF, MusicXML o MIDI e copialo tra i tuoi spartiti.'
            : 'The score of “' . $s['title'] . '”' . ($comp !== '' ? ' by ' . $comp : '') . ', shared by ' . $s['owner'] . ' with SavScores: look at it, listen to it, download it as PDF, MusicXML or MIDI and copy it into your scores.';
        $url = app_url() . '?s=' . $s['sid'];
        return ['title' => $s['title'] . ($comp !== '' ? ' – ' . $comp : '') . ' · SavScores', 'desc' => $desc, 'url' => $url, 'og' => 's=' . $s['sid'] . '&v=' . strtotime($s['updated_at'] . ' UTC'),
            'alt' => $s['title'] . ($comp !== '' ? ' – ' . $comp : ''), 'ld' => ['@context' => 'https://schema.org', '@type' => 'MusicComposition', 'name' => $s['title'], 'url' => $url],
            'html' => '<h1>' . $e($s['title']) . '</h1>' . ($comp !== '' ? '<p>' . $e($comp) . '</p>' : '') . '<p>' . $e($desc) . '</p>'];
    }
    if (!empty($g['c'])) {
        $p = pub_row((string)$g['c']);
        if (!$p || $p['status'] !== 'active') return null;
        $who = $p['composer'] !== '' ? $p['composer'] : $p['byname'];
        $desc = ($it ? 'Spartito di «' . $p['title'] . '»' . ($p['composer'] !== '' ? ' di ' . $p['composer'] : '') . ': guardalo, ascoltalo, scaricalo in PDF, MusicXML o MIDI e copialo, gratis (CC0).'
                : 'Sheet music of “' . $p['title'] . '”' . ($p['composer'] !== '' ? ' by ' . $p['composer'] : '') . ': look at it, listen to it, download it as PDF, MusicXML or MIDI and copy it, free (CC0).')
            . ($p['about'] !== '' ? ' ' . mb_substr(preg_replace('/\s+/', ' ', $p['about']), 0, 200) : '');
        $thumb = pub_thumb_url($p);
        $ld = ['@context' => 'https://schema.org', '@type' => 'MusicComposition', 'name' => $p['title'], 'url' => pub_url($p['pid']), 'license' => $lic, 'isAccessibleForFree' => true,
            'datePublished' => substr((string)$p['published_at'], 0, 10), 'dateModified' => substr((string)$p['updated_at'], 0, 10), 'description' => $desc];
        if ($p['composer'] !== '') $ld['composer'] = ['@type' => 'Person', 'name' => $p['composer']];
        if ($p['era'] !== '') $ld['dateCreated'] = $p['era'];
        if ($thumb) $ld['image'] = $base . $thumb;
        $html = '<article><p><a href="?catalog">' . $e($name) . '</a></p><h1>' . $e($p['title']) . '</h1>'
            . ($p['composer'] !== '' ? '<p>' . $e($p['composer']) . ($p['era'] !== '' ? ' (' . $e($p['era']) . ')' : '') . '</p>' : '')
            . ($p['about'] !== '' ? '<p>' . nl2br($e($p['about'])) . '</p>' : '')
            . '<p>' . ($it ? 'Pubblicato da ' : 'Published by ') . $e($p['byname']) . ' · <a href="' . $lic . '" rel="license">CC0</a></p></article>';
        return ['title' => $p['title'] . ($who !== '' ? ' – ' . $who : '') . ' · ' . $name, 'desc' => $desc, 'url' => pub_url($p['pid']), 'og' => 'c=' . $p['pid'] . '&v=' . strtotime($p['updated_at'] . ' UTC'),
            'alt' => $p['title'] . ($who !== '' ? ' – ' . $who : ''), 'ld' => $ld, 'html' => $html];
    }
    if (!empty($g['collection'])) {
        $cid = valid_code($g['collection']);
        $c = $cid === '' ? null : q('SELECT * FROM ' . t('sc_cols') . " WHERE cid = ? AND public = 1 AND status = 'active'", [$cid])->fetch();
        if (!$c) return null;
        $rows = q('SELECT p.pid, p.title, p.composer FROM ' . t('sc_col_items') . ' i JOIN ' . t('sc_pubs') . " p ON p.id = i.pub_id WHERE i.col_id = ? AND p.status = 'active' ORDER BY i.pos, i.added_at LIMIT 300", [$c['id']])->fetchAll();
        $desc = $c['about'] !== '' ? mb_substr(preg_replace('/\s+/', ' ', $c['about']), 0, 250) : ($it ? 'Una raccolta di ' . count($rows) . ' spartiti gratuiti del Catalogo di SavScores.' : 'A collection of ' . count($rows) . ' free scores from the SavScores Catalogue.');
        return ['title' => $c['title'] . ' · ' . $name, 'desc' => $desc, 'url' => $base . '?collection=' . $c['cid'], 'og' => 'collection=' . $c['cid'] . '&n=' . count($rows), 'alt' => $c['title'],
            'ld' => ['@context' => 'https://schema.org', '@type' => 'CollectionPage', 'name' => $c['title'], 'description' => $desc, 'url' => $base . '?collection=' . $c['cid']],
            'html' => '<p><a href="?catalog">' . $e($name) . '</a></p><h1>' . $e($c['title']) . '</h1><p>' . $e($desc) . '</p><ul>' . implode('', array_map($link, $rows)) . '</ul>'];
    }
    $comp = s($g, 'composer', 120);
    $rows = q('SELECT p.pid, p.title, p.composer FROM ' . t('sc_pubs') . " p WHERE p.status = 'active'" . ($comp !== '' ? ' AND p.composer = ?' : '') . ' ORDER BY p.published_at DESC LIMIT 200', $comp !== '' ? [$comp] : [])->fetchAll();
    if ($comp !== '' && !$rows) return null;
    $title = $comp !== '' ? ($it ? 'Spartiti di ' . $comp : 'Sheet music by ' . $comp) : $name;
    $desc = $comp !== '' ? ($it ? 'Gli spartiti gratuiti di ' . $comp . ' nel Catalogo di SavScores: da guardare, ascoltare, scaricare e copiare (CC0).' : 'Free sheet music by ' . $comp . ' in the SavScores Catalogue: look, listen, download and copy (CC0).')
        : ($it ? 'Spartiti gratuiti per tutti: cerca per titolo, compositore, strumento e difficoltà, ascoltali e scaricali in PDF, MusicXML o MIDI. Pubblico dominio (CC0).' : 'Free sheet music for everyone: search by title, composer, instrument and level, listen and download as PDF, MusicXML or MIDI. Public domain (CC0).');
    $url = $base . '?catalog' . ($comp !== '' ? '&composer=' . rawurlencode($comp) : '');
    $composers = $comp === '' ? q('SELECT composer FROM ' . t('sc_pubs') . " WHERE status = 'active' AND composer <> '' GROUP BY composer ORDER BY COUNT(*) DESC LIMIT 60")->fetchAll(PDO::FETCH_COLUMN) : [];
    return ['title' => $title . ($comp !== '' ? ' · ' . $name : ''), 'desc' => $desc, 'url' => $url, 'og' => 'catalog' . ($comp !== '' ? '&composer=' . rawurlencode($comp) : '') . '&n=' . count($rows), 'alt' => $title,
        'ld' => ['@context' => 'https://schema.org', '@type' => 'CollectionPage', 'name' => $title, 'description' => $desc, 'url' => $url, 'license' => $lic],
        'html' => ($comp !== '' ? '<p><a href="?catalog">' . $e($name) . '</a></p>' : '') . '<h1>' . $e($title) . '</h1><p>' . $e($desc) . '</p><ul>' . implode('', array_map($link, $rows)) . '</ul>'
            . ($composers ? '<h2>' . ($it ? 'Compositori' : 'Composers') . '</h2><ul>' . implode('', array_map(fn($x) => '<li><a href="?catalog&amp;composer=' . $e(rawurlencode($x)) . '">' . $e($x) . '</a></li>', $composers)) . '</ul>' : '')];
}
