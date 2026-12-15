<?php
/**
 * SavPresentations — presentations: who can do what, the changes (ops) and how they are applied.
 *
 * Every edit is a small "op" and the server numbers them (decks.seq): everybody applies them in that order, so all the
 * copies end up the same. Ops: deck.set {p}, slide.add {s, pos, d}, slide.del {s}, slide.move {s, pos}, slide.set {s, p},
 * el.add {s, e, el}, el.set {s, e, p}, el.del {s, e}. Two people changing different fields of the same element both win;
 * on the same field the last one wins. The same rules are in assets/model.js.
 */

declare(strict_types=1);

require_once __DIR__ . '/clean.php';
require_once dirname(__DIR__, 2) . '/identity/share-plans.php';

const PRESENCE_SECONDS = 25;

function role_rank(string $role): int
{
    $i = array_search($role, ROLES, true);
    return $i === false ? -1 : $i;
}

function deck_by_uid(string $uid): ?array
{
    if (!preg_match('/^[A-Za-z0-9]{22}$/', $uid)) return null;
    $st = db()->prepare('SELECT d.*, u.status AS owner_status, u.name AS owner_name FROM ' . t('decks') . ' d JOIN ' . t('users') . ' u ON u.id = d.owner_id WHERE d.uid = ?');
    $st->execute([$uid]);
    return $st->fetch() ?: null;
}

/** Writing for a time: once write_until is past, who could change the presentation can only look at it. */
function write_role(string $role, ?string $until): string
{
    return $role === 'editor' && $until !== null && $until <= now_utc() ? 'viewer' : $role;
}

/** The end of the writing of a person: '' or nothing = no end; otherwise a time to come (at most 5 years away), in UTC. */
function clean_until($v): ?string
{
    if (!is_string($v) || trim($v) === '') return null;
    $ts = strtotime($v);
    if ($ts === false || $ts <= time() || $ts > time() + 5 * 366 * 86400) fail('bad_until', 422);
    return gmdate('Y-m-d H:i:s', $ts);
}

/** The role of a person (or of an anonymous visitor: null) on a presentation; '' = none. */
function deck_role(array $d, ?array $u): string
{
    $role = '';
    if ($u) {
        if ((int)$d['owner_id'] === (int)$u['id']) return 'owner';
        $st = db()->prepare('SELECT role, write_until FROM ' . t('members') . ' WHERE deck_id = ? AND user_id = ?');
        $st->execute([$d['id'], $u['id']]);
        $m = $st->fetch();
        $role = $m ? write_role((string)$m['role'], $m['write_until']) : '';
    }
    if ($d['access'] === 'link') {
        // without an account one can only look: comments and changes always have a name
        $link = $u && !empty($u['email_verified_at']) ? (string)$d['link_role'] : 'viewer';
        if (role_rank($link) > role_rank($role)) $role = $link;
    }
    return $role;
}

/** The presentation and the role of who asks, or the right error. $u null = anonymous visitor. */
function require_deck(?array $u, string $uid, string $min = 'viewer'): array
{
    $d = deck_by_uid($uid);
    if (!$d) fail('deck_not_found', 404);
    $role = deck_role($d, $u);
    if ($role === '') fail($u ? 'deck_no_access' : 'deck_sign_in', $u ? 403 : 401);
    if ($d['status'] === 'suspended') fail('deck_suspended', 403);
    if ($d['owner_status'] !== 'active') fail('deck_suspended', 403);
    if ($d['status'] === 'trashed' && $role !== 'owner') fail('deck_not_found', 404);
    if (role_rank($role) < role_rank($min)) fail('forbidden', 403);
    if ($d['status'] === 'trashed' && role_rank($min) > 0) fail('deck_trashed', 409);
    return [$d, $role];
}

// ---------------------------------------------------------------- single pages

/**
 * What a person can do page by page: ['role' => on the presentation, 'rules' => [sid => role], 'hidden' => [sid => true], 'guest' => bool].
 * A rule of the person wins over the one for everybody ('*'); without rules the page follows the presentation.
 */
function page_access(array $deck, ?array $u, string $role): array
{
    $acc = ['role' => $role, 'rules' => [], 'hidden' => [], 'guest' => $u === null];
    if ($role === 'owner') return $acc;
    $st = db()->prepare('SELECT sid, who, role FROM ' . t('page_rules') . ' WHERE deck_id = ? AND who IN (?, ?) ORDER BY who = ?');
    $st->execute([$deck['id'], '*', $u ? 'u:' . (int)$u['id'] : '*', $u ? 'u:' . (int)$u['id'] : '']); // the own ones last: they win
    foreach ($st->fetchAll() as $r) $acc['rules'][$r['sid']] = $r['role'];
    // the writing for a time is over: also the pages they could change are only to look at now
    if ($u && $acc['rules']) {
        $st = db()->prepare('SELECT write_until FROM ' . t('members') . ' WHERE deck_id = ? AND user_id = ? AND write_until IS NOT NULL AND write_until <= ?');
        $st->execute([$deck['id'], $u['id'], now_utc()]);
        if ($st->fetchColumn()) foreach ($acc['rules'] as $sid => $r) if ($r === 'editor') $acc['rules'][$sid] = 'viewer';
    }
    $st = db()->prepare('SELECT sid FROM ' . t('slides') . " WHERE deck_id = ? AND data LIKE '%\"hide\":1%'"); // inside texts quotes are escaped: only the field matches
    $st->execute([$deck['id']]);
    foreach ($st->fetchAll(PDO::FETCH_COLUMN) as $sid) $acc['hidden'][$sid] = true;
    return $acc;
}

/** The role on a page; '' = for this person the page does not exist. */
function page_role(array $acc, string $sid): string
{
    if ($acc['role'] === 'owner') return 'owner';
    $role = $acc['rules'][$sid] ?? $acc['role'];
    if ($role === 'none') return '';
    if ($acc['guest']) $role = 'viewer'; // without an account one can only look
    if (isset($acc['hidden'][$sid]) && role_rank($role) < role_rank('editor')) return ''; // hidden pages are only for who edits them
    return $role;
}

/**
 * The pages right before and right after a place of the presentation [sid or null, sid or null], among the ones this person
 * sees (a page they cannot see does not separate two of theirs). $skip: the page being added or moved.
 */
function page_neighbours(array $deck, array $acc, float $pos, string $skip): array
{
    $st = db()->prepare('SELECT sid, pos FROM ' . t('slides') . ' WHERE deck_id = ? AND sid <> ? ORDER BY pos, sid');
    $st->execute([$deck['id'], $skip]);
    $before = $after = null;
    foreach ($st->fetchAll() as $r) {
        if (page_role($acc, (string)$r['sid']) === '') continue;
        if ((float)$r['pos'] < $pos) $before = (string)$r['sid'];
        elseif ((float)$r['pos'] > $pos) {
            $after = (string)$r['sid'];
            break;
        }
    }
    return [$before, $after];
}

/** True when some page is out of reach for an editor: then versions (whole copies of the presentation) are too. */
function pages_limited(array $acc): bool
{
    foreach ($acc['rules'] as $r) if (role_rank($r) < role_rank('editor')) return true;
    return false;
}

/** Some change is possible: on the whole presentation, or at least on one page. */
function can_write(array $acc): bool
{
    return role_rank($acc['role']) >= role_rank('editor') || (!$acc['guest'] && in_array('editor', $acc['rules'], true));
}

/** The order of a slide: a slide dropped between two others halves the distance, so it keeps 8 decimals (assets/model.js renumbers when they end). */
function slide_pos($v): ?float
{
    return is_numeric($v) && is_finite((float)$v) && abs((float)$v) < 100000 ? round((float)$v, 8) : null;
}

function new_uid(): string
{
    $abc = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
    $s = '';
    for ($i = 0; $i < 22; $i++) $s .= $abc[random_int(0, strlen($abc) - 1)];
    return $s;
}

function deck_slides(int $deckId): array
{
    $st = db()->prepare('SELECT sid, pos, data FROM ' . t('slides') . ' WHERE deck_id = ? ORDER BY pos, sid');
    $st->execute([$deckId]);
    $out = [];
    foreach ($st->fetchAll() as $s) $out[] = ['sid' => $s['sid'], 'pos' => (float)$s['pos'], 'd' => json_decode($s['data'])]; // objects stay objects
    return $out;
}

/** Creates a presentation from what the browser (or a copy) built: [{sid, pos, d}]. */
function create_deck(int $ownerId, string $title, array $meta, array $slides, ?int $folderId, bool $template = false): string
{
    $uid = new_uid();
    $own = !db_in_transaction();
    if ($own) db()->beginTransaction();
    db()->prepare('INSERT INTO ' . t('decks') . ' (uid, owner_id, folder_id, title, meta, is_template, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)')
        ->execute([$uid, $ownerId, $folderId, $title, json_out($meta), $template ? 1 : 0, now_utc(), now_utc()]);
    $id = (int)db()->lastInsertId();
    $st = db()->prepare('INSERT INTO ' . t('slides') . ' (deck_id, sid, pos, data) VALUES (?,?,?,?)');
    $seen = [];
    foreach ($slides as $i => $s) {
        $sid = (string)($s['sid'] ?? '');
        if (!valid_key($sid) || isset($seen[$sid]) || count($seen) >= MAX_SLIDES) continue;
        $seen[$sid] = true;
        $json = slide_json(clean_slide($s['d'] ?? []));
        if (strlen($json) > MAX_SLIDE_BYTES) fail('slide_too_big', 413);
        $st->execute([$id, $sid, $i + 1, $json]);
    }
    if ($own) db()->commit();
    return $uid;
}

/**
 * Applies the ops of one browser in order, numbers and stores them. Returns the new seq.
 * The row of the presentation is locked meanwhile, so two people saving at once wait for each other.
 */
function apply_ops(array $deck, array $u, string $client, array $ops, string $role = 'owner', int &$denied = 0): int
{
    $db = db();
    $db->beginTransaction();
    $st = $db->prepare('SELECT seq, meta, title FROM ' . t('decks') . ' WHERE id = ? FOR UPDATE');
    $st->execute([$deck['id']]);
    $row = $st->fetch();
    $seq = (int)$row['seq'];
    $meta = json_decode($row['meta'], true) ?: [];
    $title = $row['title'];
    $metaDirty = false;
    $slides = []; // loaded ones: sid => data or false (missing)
    $dirty = [];
    $load = $db->prepare('SELECT data FROM ' . t('slides') . ' WHERE deck_id = ? AND sid = ?');
    $get = function (string $sid) use (&$slides, $load, $deck) {
        if (!array_key_exists($sid, $slides)) {
            $load->execute([$deck['id'], $sid]);
            $raw = $load->fetchColumn();
            $slides[$sid] = $raw === false ? false : (json_decode((string)$raw, true) ?: ['els' => []]);
        }
        return $slides[$sid];
    };
    auto_version($deck, $u, $title, (string)$row['meta']);
    // who can change what is read here, with the presentation locked: a permission just taken away already counts
    $acc = page_access($deck, $u, $role);
    $editor = role_rank($role) >= role_rank('editor');
    $canPage = fn(?string $s) => $s !== null && role_rank(page_role($acc, $s)) >= role_rank('editor');
    $log = [];
    $rulesChanged = false;
    foreach (array_slice($ops, 0, 500) as $op) {
        if (!is_array($op)) continue;
        $k = (string)($op['k'] ?? '');
        $sid = (string)($op['s'] ?? '');
        $eid = (string)($op['e'] ?? '');
        if ($k !== 'deck.set' && !valid_key($sid)) continue;
        if (strpos($k, 'el.') === 0 && !valid_key($eid)) continue;
        // Who edits only some pages can also add a page next to one of them (before, after or between two), move one of
        // them next to another of them, and delete one of them; the rest of the presentation stays out of reach.
        $near = null;
        if ($k === 'deck.set') $allowed = $editor;
        elseif ($k === 'slide.add' && $get($sid) === false && !isset($acc['rules'][$sid])) {
            $pos = slide_pos($op['pos'] ?? null);
            $near = $pos === null ? [null, null] : page_neighbours($deck, $acc, $pos, $sid);
            $allowed = $editor || $canPage($near[0]) || $canPage($near[1]);
        } elseif ($k === 'slide.move') {
            $pos = slide_pos($op['pos'] ?? null);
            $to = $pos === null ? [null, null] : page_neighbours($deck, $acc, $pos, $sid);
            $allowed = $canPage($sid) && ($editor || $canPage($to[0]) || $canPage($to[1]));
        } else $allowed = $canPage($sid);
        if (!$allowed) {
            $denied++;
            continue;
        }
        $clean = null;
        switch ($k) {
            case 'deck.set':
                $p = is_array($op['p'] ?? null) ? $op['p'] : [];
                $out = [];
                if (isset($p['title'])) {
                    $title = mb_substr(trim(clean_text($p['title'], 150)), 0, 150) ?: $title;
                    $out['title'] = $title;
                }
                foreach (['format', 'theme', 'opts', 'fonts'] as $key) {
                    if (!isset($p[$key]) || !is_array($p[$key])) continue;
                    // options are merged one by one, format and theme are replaced
                    $meta[$key] = $key === 'opts' ? array_merge((array)($meta['opts'] ?? []), $p[$key]) : $p[$key];
                    $c = clean_meta($meta);
                    $meta = json_decode(json_out($c), true);
                    $out[$key] = $c[$key];
                }
                if ($out) {
                    $metaDirty = true;
                    $clean = ['k' => $k, 'p' => $out];
                }
                break;
            case 'slide.add':
                $pos = slide_pos($op["pos"] ?? null);
                if ($pos === null) break;
                $cnt = $db->prepare('SELECT COUNT(*) FROM ' . t('slides') . ' WHERE deck_id = ?');
                $cnt->execute([$deck['id']]);
                if ((int)$cnt->fetchColumn() >= MAX_SLIDES) break;
                $d = clean_slide($op['d'] ?? []);
                $slides[$sid] = $d;
                // the rules of the new page: a copy keeps the ones of its page; a page added by who edits only some pages
                // takes the ones of the page of theirs it is next to; a page added inside a group of pages with the same
                // rules (between two pages that have them) takes them too. Who made it can always edit it.
                $src = null;
                $copied = 0;
                if (valid_key($op['from'] ?? '') && $op['from'] !== $sid && page_role($acc, $op['from']) !== '') $src = $op['from'];
                elseif ($near && !$editor) $src = $canPage($near[0]) ? $near[0] : $near[1];
                if ($src !== null) {
                    $copy = $db->prepare('INSERT IGNORE INTO ' . t('page_rules') . ' (deck_id, sid, who, role) SELECT deck_id, ?, who, role FROM ' . t('page_rules') . ' WHERE deck_id = ? AND sid = ?');
                    $copy->execute([$sid, $deck['id'], $src]);
                    $copied = $copy->rowCount();
                } elseif ($near && $near[0] !== null && $near[1] !== null) {
                    $both = $db->prepare('INSERT IGNORE INTO ' . t('page_rules') . ' (deck_id, sid, who, role) SELECT a.deck_id, ?, a.who, a.role FROM ' . t('page_rules') . ' a JOIN ' . t('page_rules') . ' b ON b.deck_id = a.deck_id AND b.who = a.who AND b.role = a.role AND b.sid = ? WHERE a.deck_id = ? AND a.sid = ?');
                    $both->execute([$sid, $near[1], $deck['id'], $near[0]]);
                    $copied = $both->rowCount();
                }
                if ($copied) $rulesChanged = true;
                if ($role !== 'owner' && ($copied || !$editor)) {
                    $db->prepare('REPLACE INTO ' . t('page_rules') . ' (deck_id, sid, who, role) VALUES (?,?,?,?)')->execute([$deck['id'], $sid, 'u:' . (int)$u['id'], 'editor']);
                    $acc['rules'][$sid] = 'editor';
                }
                $db->prepare('INSERT INTO ' . t('slides') . ' (deck_id, sid, pos, data) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE pos = VALUES(pos), data = VALUES(data)')->execute([$deck['id'], $sid, $pos, slide_json($d)]);
                unset($dirty[$sid]);
                $clean = ['k' => $k, 's' => $sid, 'pos' => $pos, 'd' => $d['els'] ? $d : ['els' => new stdClass()] + $d];
                break;
            case 'slide.del':
                $db->prepare('DELETE FROM ' . t('slides') . ' WHERE deck_id = ? AND sid = ?')->execute([$deck['id'], $sid]);
                $slides[$sid] = false;
                unset($dirty[$sid]);
                $clean = ['k' => $k, 's' => $sid];
                break;
            case 'slide.move':
                $pos = slide_pos($op["pos"] ?? null);
                if ($pos === null) break;
                $db->prepare('UPDATE ' . t('slides') . ' SET pos = ? WHERE deck_id = ? AND sid = ?')->execute([$pos, $deck['id'], $sid]);
                $clean = ['k' => $k, 's' => $sid, 'pos' => $pos];
                break;
            case 'slide.set':
                $d = $get($sid);
                $p = clean_fields($op['p'] ?? [], SLIDE_FIELDS);
                if ($d === false || !$p) break;
                $slides[$sid] = drop_nulls(array_merge($d, $p));
                $dirty[$sid] = true;
                $clean = ['k' => $k, 's' => $sid, 'p' => $p];
                break;
            case 'el.add':
                $d = $get($sid);
                $el = clean_element($op['el'] ?? []);
                if ($d === false || !$el || count($d['els']) >= 300) break;
                $slides[$sid]['els'][$eid] = $el;
                $dirty[$sid] = true;
                $clean = ['k' => $k, 's' => $sid, 'e' => $eid, 'el' => $el];
                break;
            case 'el.set':
                $d = $get($sid);
                $p = clean_fields($op['p'] ?? [], ELEMENT_FIELDS);
                unset($p['t']);
                foreach (['x', 'y', 'w', 'h'] as $must) if (array_key_exists($must, $p) && $p[$must] === null) unset($p[$must]);
                if ($d === false || !isset($d['els'][$eid]) || !$p) break;
                $slides[$sid]['els'][$eid] = drop_nulls(array_merge($d['els'][$eid], $p));
                $dirty[$sid] = true;
                $clean = ['k' => $k, 's' => $sid, 'e' => $eid, 'p' => $p];
                break;
            case 'el.del':
                $d = $get($sid);
                if ($d === false) break;
                unset($slides[$sid]['els'][$eid]);
                $dirty[$sid] = true;
                $clean = ['k' => $k, 's' => $sid, 'e' => $eid];
                break;
        }
        if ($clean) $log[] = $clean;
    }
    $up = $db->prepare('UPDATE ' . t('slides') . ' SET data = ? WHERE deck_id = ? AND sid = ?');
    foreach (array_keys($dirty) as $sid) {
        $sid = (string)$sid;
        if ($slides[$sid] === false) continue;
        $json = slide_json($slides[$sid]);
        if (strlen($json) > MAX_SLIDE_BYTES) fail('slide_too_big', 413);
        $up->execute([$json, $deck['id'], $sid]);
    }
    // new pages took rules: everyone else reads again what they can do (the browser that added them knows it already)
    if ($rulesChanged) $log[] = ['k' => 'page.rules'];
    $ins = $db->prepare('INSERT INTO ' . t('ops') . ' (deck_id, seq, client, user_id, op, created_at) VALUES (?,?,?,?,?,?)');
    foreach ($log as $op) $ins->execute([$deck['id'], ++$seq, $client, $u['id'], json_out($op), now_utc()]);
    if ($log) $db->prepare('UPDATE ' . t('decks') . ' SET seq = ?, updated_at = ?, title = ?' . ($metaDirty ? ', meta = ?' : '') . ' WHERE id = ?')
        ->execute(array_merge([$seq, now_utc(), $title], $metaDirty ? [json_out(clean_meta($meta))] : [], [$deck['id']]));
    $db->commit();
    return $seq;
}

/** The ops after $since; null when some of them were already cleaned up (the browser reloads the presentation). */
function ops_since(int $deckId, int $since, int $seq): ?array
{
    if ($since >= $seq) return [];
    $st = db()->prepare('SELECT seq, client, op FROM ' . t('ops') . ' WHERE deck_id = ? AND seq > ? ORDER BY seq LIMIT 1000');
    $st->execute([$deckId, $since]);
    $rows = $st->fetchAll();
    if (!$rows || (int)$rows[0]['seq'] !== $since + 1) return null;
    return array_map(fn($r) => ['n' => (int)$r['seq'], 'c' => $r['client'], 'o' => json_decode($r['op'])], $rows);
}

function touch_presence(int $deckId, string $client, ?array $u, $state): void
{
    $s = is_array($state) ? ['s' => valid_key($state['s'] ?? '') ? $state['s'] : '', 'sel' => array_values(array_filter(array_slice((array)($state['sel'] ?? []), 0, 12), 'valid_key')), 'ed' => valid_key($state['ed'] ?? '') ? $state['ed'] : '', 'pr' => empty($state['pr']) ? 0 : 1, 'st' => (int)(clean_num($state['st'] ?? 0, 0, 500) ?? 0),
        'x' => clean_num($state['x'] ?? null, -20000, 20000), 'y' => clean_num($state['y'] ?? null, -20000, 20000)] : [];
    db()->prepare('INSERT INTO ' . t('presence') . ' (deck_id, client, user_id, state, seen_at) VALUES (?,?,?,?,?) ON DUPLICATE KEY UPDATE user_id = VALUES(user_id), state = VALUES(state), seen_at = VALUES(seen_at)')
        ->execute([$deckId, $client, $u['id'] ?? null, json_out($s ?: new stdClass()), now_utc()]);
}

function presence_list(int $deckId, string $client, array $acc): array
{
    // nobody learns that others are on a page they cannot see
    $st = function ($raw) use ($acc) {
        $s = json_decode((string)$raw);
        if (isset($s->s) && $s->s !== '' && page_role($acc, $s->s) === '') $s = new stdClass();
        return $s;
    };
    $state = $st;
    $st = db()->prepare('SELECT p.client, p.state, p.user_id, u.name FROM ' . t('presence') . ' p LEFT JOIN ' . t('users') . ' u ON u.id = p.user_id WHERE p.deck_id = ? AND p.client <> ? AND p.seen_at > ? ORDER BY p.seen_at DESC LIMIT 40');
    $st->execute([$deckId, $client, gmdate('Y-m-d H:i:s', time() - PRESENCE_SECONDS)]);
    return array_map(fn($r) => ['c' => $r['client'], 'u' => $r['user_id'] ? (int)$r['user_id'] : 0, 'name' => $r['name'] ?? '', 'color' => $r['user_id'] ? user_color((int)$r['user_id']) : '#8a93ab', 'st' => $state($r['state'])], $st->fetchAll());
}

/** A presentation in the lists (home, admin). */
function deck_card(array $d, string $role): array
{
    $meta = json_decode($d['meta'], true) ?: [];
    return ['uid' => $d['uid'], 'title' => $d['title'], 'role' => $role, 'owner' => $d['owner_name'] ?? '', 'folder' => isset($d['my_folder']) ? (int)$d['my_folder'] : null, 'access' => $d['access'], 'template' => (bool)$d['is_template'],
        'status' => $d['status'], 'updated' => iso($d['updated_at']), 'created' => iso($d['created_at']), 'trashed' => iso($d['trashed_at']), 'shared' => isset($d['members']) ? (int)$d['members'] : 0,
        'format' => $meta['format'] ?? null, 'theme' => $meta['theme'] ?? null, 'slides' => isset($d['n_slides']) ? (int)$d['n_slides'] : null,
        'first' => isset($d['first_slide']) ? card_slide((string)$d['first_slide'], $role) : null];
}

/** The first page in a list: the speaker notes are only for editors. */
function card_slide(string $raw, string $role)
{
    $d = json_decode($raw);
    if ($d && role_rank($role) < role_rank('editor')) unset($d->notes);
    return $d;
}

/** Invitations sent to this address become memberships (called at sign-in, the address is confirmed). */
function accept_invites(array $u): void
{
    if (empty($u['email_verified_at'])) return;
    $st = db()->prepare('SELECT deck_id, role, write_until, ends_at FROM ' . t('invites') . ' WHERE email = ?');
    $st->execute([mb_strtolower((string)$u['email'])]);
    foreach ($st->fetchAll() as $i) {
        add_member((int)$i['deck_id'], (int)$u['id'], $i['role'], $i['write_until'], $i['ends_at']);
        // the rules set on the pages while they had no account
        db()->prepare('UPDATE IGNORE ' . t('page_rules') . ' SET who = ? WHERE deck_id = ? AND who = ?')->execute(['u:' . (int)$u['id'], $i['deck_id'], 'e:' . mb_strtolower((string)$u['email'])]);
    }
    db()->prepare('DELETE FROM ' . t('invites') . ' WHERE email = ?')->execute([mb_strtolower((string)$u['email'])]);
}

/** Adds someone, never lowering the role they already have (a higher one takes its end of the writing, or none, and its end of the access). */
function add_member(int $deckId, int $userId, string $role, ?string $until = null, ?string $ends = null): void
{
    $st = db()->prepare('SELECT owner_id FROM ' . t('decks') . ' WHERE id = ?');
    $st->execute([$deckId]);
    if ((int)$st->fetchColumn() === $userId) return;
    $st = db()->prepare('SELECT role FROM ' . t('members') . ' WHERE deck_id = ? AND user_id = ?');
    $st->execute([$deckId, $userId]);
    $old = (string)$st->fetchColumn();
    if ($old !== '' && role_rank($old) >= role_rank($role)) return;
    db()->prepare('INSERT INTO ' . t('members') . ' (deck_id, user_id, role, write_until, ends_at, created_at) VALUES (?,?,?,?,?,?) ON DUPLICATE KEY UPDATE role = VALUES(role), write_until = VALUES(write_until), ends_at = VALUES(ends_at)')->execute([$deckId, $userId, $role, $until, $ends, now_utc()]);
}

// ---------------------------------------------------------------- people on a schedule (../../identity/share-plans.php)

/**
 * A person gets access to a presentation now: an account becomes a member, an address an invitation. $until: the end of
 * the writing, $ends: the end of the access, $notify: the email (unless they turned it off). True when it is an invitation.
 */
function grant_share(array $d, array $by, string $email, string $role, ?string $until, ?string $ends, bool $notify): bool
{
    $st = db()->prepare('SELECT * FROM ' . t('users') . ' WHERE email = ?');
    $st->execute([$email]);
    $row = $st->fetch() ?: null;
    $known = $row && !empty($row['email_verified_at']);
    if ($known) {
        if ((int)$row['id'] === (int)$d['owner_id']) return false; // the owner (the API says so before)
        db()->prepare('INSERT INTO ' . t('members') . ' (deck_id, user_id, role, write_until, ends_at, created_at) VALUES (?,?,?,?,?,?) ON DUPLICATE KEY UPDATE role = VALUES(role), write_until = VALUES(write_until), ends_at = VALUES(ends_at)')->execute([$d['id'], $row['id'], $role, $until, $ends, now_utc()]);
    } else {
        db()->prepare('INSERT INTO ' . t('invites') . ' (deck_id, email, role, write_until, ends_at, created_at) VALUES (?,?,?,?,?,?) ON DUPLICATE KEY UPDATE role = VALUES(role), write_until = VALUES(write_until), ends_at = VALUES(ends_at)')->execute([$d['id'], $email, $role, $until, $ends, now_utc()]);
    }
    share_plan_drop_email(t('share_plans'), (string)$d['id'], $email);
    $set = $known ? (json_decode((string)($row['settings'] ?? ''), true) ?: []) : [];
    if ($notify && ($set['mailShare'] ?? true) && (!$known || $row['status'] === 'active')) {
        $lang = $known ? $row['ui_lang'] : $by['ui_lang'];
        $T = mail_t($lang);
        $v = ['by' => $by['name'] . ' (' . $by['email'] . ')', 'title' => $d['title'], 'role' => $T['role_' . $role]];
        send_notice($email, $known ? $row['name'] : '', $lang, fill($T['share_subject'], ['by' => $by['name'], 'title' => $d['title']]), $T['share_title'],
            [fill($T['share_body'], $v), share_ends_line($ends, $lang), $known ? '' : $T['share_signup'], $T['share_warn']], app_url() . '?d=' . $d['uid'], $T['share_button']);
    }
    return !$known;
}

/** The plan of a person whose start has come: the access, as if shared now (nothing when the presentation is gone). */
function grant_planned(array $p): void
{
    $st = db()->prepare('SELECT d.*, u.status AS owner_status FROM ' . t('decks') . ' d JOIN ' . t('users') . ' u ON u.id = d.owner_id WHERE d.id = ?');
    $st->execute([(int)$p['item']]);
    $d = $st->fetch();
    if (!$d || $d['owner_status'] !== 'active') return;
    $st = db()->prepare('SELECT * FROM ' . t('users') . ' WHERE id = ?');
    $st->execute([$d['owner_id']]);
    $by = $st->fetch();
    $until = $p['role'] === 'editor' && !empty($p['extra']['until']) ? (string)$p['extra']['until'] : null;
    // writing for a time already over at the start: the person only looks
    $role = $until !== null && $until <= now_utc() ? 'viewer' : $p['role'];
    grant_share($d, $by, $p['email'], $role, $role === 'editor' ? $until : null, $p['ends'], $p['notify']);
}

/** Whose end has come goes, with their permissions on single pages (as when the owner removes them). */
function revoke_ended(array $row, string $table): bool
{
    $member = $table === t('members');
    $who = $member ? (int)$row['user_id'] : (string)$row['email'];
    $st = db()->prepare("DELETE FROM $table WHERE deck_id = ? AND " . ($member ? 'user_id' : 'email') . ' = ? AND ends_at IS NOT NULL AND ends_at <= ?');
    $st->execute([$row['deck_id'], $who, now_utc()]);
    if (!$st->rowCount()) return false;
    db()->prepare('DELETE FROM ' . t('page_rules') . ' WHERE deck_id = ? AND who = ?')->execute([$row['deck_id'], ($member ? 'u:' : 'e:') . $who]);
    return true;
}

/** What has come of the access on a schedule: at the start of every request and from cron. */
function share_tick(): array
{
    // who reaches the end of their access is kept as «Expired» (the owner sees them, can give it back or take them off)
    return share_plans_tick(t('share_plans'), [t('members'), t('invites')], 'grant_planned', 'revoke_ended',
        fn(array $r, string $table) => ['item' => (string)$r['deck_id'], 'email' => $table === t('members') ? share_email_of((int)$r['user_id']) : (string)$r['email'], 'role' => (string)$r['role']]);
}

// ---------------------------------------------------------------- versions

const VERSION_MINUTES = 30;
const MAX_VERSIONS = 60;

function save_version(array $deck, ?array $u, string $title, string $meta, string $label): int
{
    $slides = json_out(deck_slides((int)$deck['id']));
    if (strlen($slides) > 15000000) return 0; // MEDIUMTEXT: an enormous presentation has no versions
    db()->prepare('INSERT INTO ' . t('versions') . ' (deck_id, user_id, label, title, meta, slides, created_at) VALUES (?,?,?,?,?,?,?)')->execute([$deck['id'], $u['id'] ?? null, $label, $title, $meta, $slides, now_utc()]);
    $id = (int)db()->lastInsertId();
    // the oldest automatic ones give way
    $st = db()->prepare('SELECT id FROM ' . t('versions') . " WHERE deck_id = ? AND label = '' ORDER BY id DESC LIMIT 1 OFFSET " . MAX_VERSIONS);
    $st->execute([$deck['id']]);
    $old = (int)$st->fetchColumn();
    if ($old) db()->prepare('DELETE FROM ' . t('versions') . " WHERE deck_id = ? AND label = '' AND id <= ?")->execute([$deck['id'], $old]);
    return $id;
}

/** Before a change, at most every half hour: how the presentation was. */
function auto_version(array $deck, array $u, string $title, string $meta): void
{
    $st = db()->prepare('SELECT MAX(created_at) FROM ' . t('versions') . ' WHERE deck_id = ?');
    $st->execute([$deck['id']]);
    $last = $st->fetchColumn();
    if ($last && strtotime($last . ' UTC') > time() - VERSION_MINUTES * 60) return;
    if (!$last && strtotime($deck['created_at'] . ' UTC') > time() - 300) return; // just created
    save_version($deck, $u, $title, $meta, '');
}

/** Back to a version; how it was now becomes a version too. Everyone who has it open reloads it. */
function restore_version(array $deck, array $u, array $v): void
{
    $db = db();
    $db->beginTransaction();
    $st = $db->prepare('SELECT seq, meta, title FROM ' . t('decks') . ' WHERE id = ? FOR UPDATE');
    $st->execute([$deck['id']]);
    $row = $st->fetch();
    save_version($deck, $u, $row['title'], $row['meta'], '');
    $db->prepare('DELETE FROM ' . t('slides') . ' WHERE deck_id = ?')->execute([$deck['id']]);
    $ins = $db->prepare('INSERT INTO ' . t('slides') . ' (deck_id, sid, pos, data) VALUES (?,?,?,?)');
    foreach (json_decode($v['slides'], true) ?: [] as $s) if (valid_key($s['sid'] ?? '')) $ins->execute([$deck['id'], $s['sid'], (float)$s['pos'], slide_json(clean_slide($s['d'] ?? []))]);
    // a jump in the numbering: the browsers find no changes to apply and read the whole presentation again
    $db->prepare('UPDATE ' . t('decks') . ' SET seq = seq + 2, title = ?, meta = ?, updated_at = ? WHERE id = ?')->execute([$v['title'], json_out(clean_meta(json_decode($v['meta'], true) ?: [])), now_utc(), $deck['id']]);
    $db->commit();
}
