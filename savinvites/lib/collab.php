<?php
/**
 * SavInvites — co-hosts and editing together, as in SavDocuments.
 *
 * Co-hosts: the owner shares an invitation by email with a role (or with a single-use link):
 *   viewer     sees the invitation, its guests and their answers, the things to bring and the board; changes nothing;
 *              reads the comments of the hosts
 *   commenter  as viewer, and writes comments (and replies) on the parts of the invitation; changes nothing else
 *   editor     as commenter, and changes the invitation, answers for guests, puts answers in the trash, posts news,
 *              reminds, resolves any thread
 *   owner      everything, also sharing, the trash of the invitation and deleting it for good (and any comment)
 * Writing can last until a time (write_until: then the editor only reads), the access can be on a schedule (starts, ends:
 * ../../identity/share-plans.php). A suspended invitation (../../identity/moderation.php) opens only for its owner (and the
 * masters): the co-hosts lose it while it is suspended.
 *
 * Editing together: the editor sends operations on the parts of the invitation, each with the version it last saw.
 *   {t:'set', k, v, val}            k: title, hosts, descr, starts, ends, tz, place, address, geo ({lat, lng} or null),
 *                                   status, inCalendar, theme.<field>, settings.<field> (not the questions)
 *   {t:'ins', l, id, after, val}    l: parts (the moments of the day), questions, items (the things to bring)
 *   {t:'upd', l, id, v, val}        the whole element
 *   {t:'del', l, id}  {t:'mov', l, id, after}       after '' = at the beginning
 * A change made on a version that is no longer the last one is refused, with what is there now: the browser merges the
 * two and sends the result again, so nobody's change is lost. Every applied batch is a revision (inv_events.rev) with
 * its operations in inv_ops; the others receive them when they ask (inv.sync). Versions: inv_events.vers, a JSON map
 * key → version (keys: the k of set, and "<l>:<id>" of the elements); a missing key is version 0.
 */

declare(strict_types=1);

const INV_ROLES = ['viewer', 'commenter', 'editor', 'owner'];
const INV_KEEP_OPS = 400;          // operations kept per invitation (older ones: who is that far behind reloads)
const INV_LISTS = ['parts', 'questions', 'items'];

function inv_rank(?string $r): int
{
    $i = $r === null ? false : array_search($r, INV_ROLES, true);
    return $i === false ? -1 : (int)$i;
}

/** Writing for a time: once write_until is past, an editor only reads. */
function inv_write_role(string $role, ?string $until): string
{
    return $role === 'editor' && $until !== null && $until <= now_utc() ? 'viewer' : $role;
}

/** The role of a person on an invitation (owner, editor, commenter, viewer), or null when they cannot open it as a host. */
function event_role(array $e, ?array $u): ?string
{
    if (!$u || ($u['status'] ?? '') !== 'active' || empty($u['email_verified_at'])) return null;
    if ((int)$e['user_id'] === (int)$u['id']) return 'owner';
    if (!empty($e['deleted_at'])) return null;
    // suspended after a report: only the owner (and the masters, from Admin) see it
    if (function_exists('mod_is_suspended') && mod_is_suspended('event', (int)$e['id'])) return null;
    try {
        $s = q('SELECT role, write_until, ends_at FROM ' . t('inv_shares') . ' WHERE event_id = ? AND user_id = ?', [$e['id'], $u['id']])->fetch();
    } catch (PDOException $x) {
        return null; // the tables of version 4 are not there yet
    }
    if (!$s || ($s['ends_at'] !== null && $s['ends_at'] <= now_utc())) return null;
    return inv_write_role((string)$s['role'], $s['write_until']);
}

/** Whether the signed-in person is one of the hosts of an invitation (its owner or a co-host). */
function is_host(?array $u, array $e): bool
{
    return event_role($e, $u) !== null;
}

/** The share row of a person on an invitation (their star, archive and when they last looked at the answers), or null. */
function share_of(array $e, array $u): ?array
{
    return q('SELECT * FROM ' . t('inv_shares') . ' WHERE event_id = ? AND user_id = ?', [$e['id'], $u['id']])->fetch() ?: null;
}

function client_id($v): string
{
    return is_string($v) && preg_match('/^[a-z0-9]{12}$/', $v) ? $v : '';
}

/** The permission a co-host is given (viewer, commenter or editor); anything else is a bad request. */
function share_role_of($v): string
{
    if (!in_array($v, ['viewer', 'commenter', 'editor'], true)) fail('bad_request', 422);
    return $v;
}

/** The end of the writing of a person: '' or nothing = no end; otherwise a time to come (at most 5 years away), in UTC. */
function clean_until($v): ?string
{
    if (!is_string($v) || trim($v) === '') return null;
    $ts = strtotime($v);
    if ($ts === false || $ts <= time() || $ts > time() + 5 * 366 * 86400) fail('bad_until', 422);
    return gmdate('Y-m-d H:i:s', $ts);
}

// ------------------------------------------------------------------ sharing with co-hosts

/** Who has an invitation, for the window of the owner: the owner, the people (and who waits for a start), the links. */
function out_share(array $e): array
{
    $people = array_map(fn($p) => ['id' => (int)$p['id'], 'email' => $p['email'], 'name' => $p['name'], 'role' => $p['role'], 'pending' => $p['user_id'] === null,
        'until' => $p['role'] === 'editor' ? iso($p['write_until']) : null, 'ended' => inv_write_role((string)$p['role'], $p['write_until']) !== $p['role'], 'ends' => iso($p['ends_at'])],
        q('SELECT s.id, s.email, s.role, s.write_until, s.ends_at, s.user_id, u.name FROM ' . t('inv_shares') . ' s LEFT JOIN ' . t('users') . ' u ON u.id = s.user_id WHERE s.event_id = ? ORDER BY s.id', [$e['id']])->fetchAll());
    foreach (share_plans_of(t('inv_share_plans'), (string)$e['id']) as $p) {
        $name = q('SELECT name FROM ' . t('users') . ' WHERE email = ? AND email_verified_at IS NOT NULL', [$p['email']])->fetchColumn();
        $people[] = ['id' => $p['id'], 'plan' => true, 'scheduled' => !$p['ended'], 'expired' => $p['ended'] !== null, 'email' => $p['email'], 'name' => $name ?: null, 'role' => $p['role'], 'pending' => false,
            'until' => $p['role'] === 'editor' && !empty($p['extra']['until']) ? iso($p['extra']['until']) : null, 'ended' => false, 'starts' => $p['starts'], 'ends' => $p['ends'], 'notify' => $p['notify']];
    }
    $o = q('SELECT name, email FROM ' . t('users') . ' WHERE id = ?', [$e['user_id']])->fetch() ?: ['name' => '', 'email' => ''];
    $links = array_map(fn($l) => ['id' => (int)$l['id'], 'role' => $l['role'], 'label' => $l['label'] ?? '', 'expires' => iso($l['expires_at']), 'used' => $l['used_at'] ? iso($l['used_at']) : null, 'by' => $l['name']],
        q('SELECT i.id, i.role, i.label, i.expires_at, i.used_at, u.name FROM ' . t('inv_invites') . ' i LEFT JOIN ' . t('users') . ' u ON u.id = i.used_by WHERE i.event_id = ? ORDER BY i.id DESC LIMIT 50', [$e['id']])->fetchAll());
    return ['ok' => true, 'owner' => ['name' => $o['name'], 'email' => $o['email']], 'people' => $people, 'links' => $links];
}

/** A person gets access now (the window of sharing, or the start of a plan). $until: end of the writing; $ends: end of the access. */
function grant_share(array $e, array $by, string $email, string $role, ?string $until, ?string $ends, bool $notify): void
{
    $row = q('SELECT id, name, ui_lang FROM ' . t('users') . ' WHERE email = ? AND email_verified_at IS NOT NULL', [$email])->fetch() ?: null;
    $new = !q('SELECT 1 FROM ' . t('inv_shares') . ' WHERE event_id = ? AND email = ?', [$e['id'], $email])->fetchColumn();
    q('INSERT INTO ' . t('inv_shares') . ' (event_id, user_id, email, role, write_until, ends_at, created_by, created_at) VALUES (?,?,?,?,?,?,?,?)
        ON DUPLICATE KEY UPDATE role = VALUES(role), write_until = VALUES(write_until), ends_at = VALUES(ends_at), user_id = COALESCE(user_id, VALUES(user_id))',
        [$e['id'], $row ? $row['id'] : null, $email, $role, $until, $ends, (int)$by['id'], now_utc()]);
    share_plan_drop_email(t('inv_share_plans'), (string)$e['id'], $email);
    if ($new && $notify) {
        $lang = $row ? (string)$row['ui_lang'] : (string)($by['ui_lang'] ?? 'en');
        $T = mail_t($lang);
        $vars = ['by' => $by['name'], 'title' => title_or($e, $T), 'role' => $T['role_' . $role]];
        send_message($email, $row ? (string)$row['name'] : '', $lang, fill($T['share_subject'], $vars), $T['share_title'],
            [$row ? fill($T['hello'], ['name' => $row['name']]) : $T['hello_plain'], fill($T['share_body'], $vars), $T['share_' . $role], share_ends_line($ends, $lang), $row ? '' : $T['share_signup']],
            app_url() . '#/g/' . $e['eid'], $T['share_button']);
    }
}

/** The plan of a person whose start has come: the access, as if shared now (nothing when the invitation is gone). */
function grant_planned(array $p): void
{
    $e = q('SELECT * FROM ' . t('inv_events') . ' WHERE id = ?', [(int)$p['item']])->fetch();
    if (!$e || $e['deleted_at']) return;
    $by = q('SELECT * FROM ' . t('users') . ' WHERE id = ?', [$e['user_id']])->fetch();
    if (!$by || $by['status'] !== 'active') return;
    $until = $p['role'] === 'editor' && !empty($p['extra']['until']) ? (string)$p['extra']['until'] : null;
    $role = $until !== null && $until <= now_utc() ? 'viewer' : $p['role'];
    grant_share($e, $by, $p['email'], $role, $role === 'editor' ? $until : null, $p['ends'], $p['notify']);
}

/** What has come of the access on a schedule: at the start of every request and from cron (savoffice-shares.php). */
function share_tick(): array
{
    return share_plans_tick(t('inv_share_plans'), t('inv_shares'), 'grant_planned', null,
        fn(array $r) => ['item' => (string)$r['event_id'], 'email' => $r['email'] ?: share_email_of($r['user_id'] !== null ? (int)$r['user_id'] : null), 'role' => (string)$r['role']]);
}

/** Shares sent to an address become those of the account that confirms it. */
function claim_shares(array $u): void
{
    if (empty($u['email_verified_at'])) return;
    q('UPDATE ' . t('inv_shares') . ' SET user_id = ? WHERE email = ? AND user_id IS NULL', [$u['id'], mb_strtolower((string)$u['email'])]);
}

// ------------------------------------------------------------------ the parts of an invitation, as the editor sees them

/** The scalar keys an operation can set, besides theme.<field> and settings.<field>. */
const INV_KEYS = ['title', 'hosts', 'descr', 'starts', 'ends', 'tz', 'place', 'address', 'geo', 'status', 'inCalendar'];

function inv_versions(array $e): array
{
    $v = json_decode((string)($e['vers'] ?? ''), true);
    return is_array($v) ? $v : [];
}

/** The things to bring as the editor has them: [{id, label, qty, link}] in their order. */
function inv_item_list(int $eventId): array
{
    return array_map(fn($i) => ['id' => $i['iid'], 'label' => $i['label'], 'qty' => (int)$i['qty'], 'link' => $i['link']],
        q('SELECT iid, label, qty, link FROM ' . t('inv_items') . ' WHERE event_id = ? ORDER BY pos, id', [$eventId])->fetchAll());
}

/** The state an operation works on, from the row. */
function inv_state(array $e): array
{
    $set = settings_of($e);
    $questions = $set['questions'];
    unset($set['questions']);
    return ['row' => ['title' => (string)$e['title'], 'hosts' => (string)$e['hosts'], 'descr' => (string)$e['descr'], 'starts' => iso($e['starts_at']), 'ends' => iso($e['ends_at']), 'tz' => (string)$e['tz'],
        'place' => (string)$e['place'], 'address' => (string)$e['address'], 'geo' => $e['lat'] !== null && $e['lng'] !== null ? ['lat' => (float)$e['lat'], 'lng' => (float)$e['lng']] : null,
        'status' => (string)$e['status'], 'inCalendar' => (bool)$e['in_calendar']],
        'theme' => theme_of($e), 'settings' => $set, 'parts' => parts_of($e), 'questions' => $questions, 'items' => inv_item_list((int)$e['id']), 'vers' => inv_versions($e)];
}

/** The value of a key in a state (null for an unknown key). */
function inv_get(array $s, string $k)
{
    if (in_array($k, INV_KEYS, true)) return $s['row'][$k];
    if (str_starts_with($k, 'theme.')) return $s['theme'][substr($k, 6)] ?? null;
    if (str_starts_with($k, 'settings.')) return $s['settings'][substr($k, 9)] ?? null;
    return null;
}

function inv_known_key(array $s, string $k): bool
{
    return in_array($k, INV_KEYS, true) || (str_starts_with($k, 'theme.') && array_key_exists(substr($k, 6), $s['theme'])) || (str_starts_with($k, 'settings.') && array_key_exists(substr($k, 9), $s['settings']));
}

/** Sets a key, cleaned as the server keeps it; returns the value kept, or null when the value cannot be taken ($bad). */
function inv_put(array &$s, string $k, $val, ?string &$bad = null)
{
    $r = &$s['row'];
    switch ($k) {
        case 'title': case 'hosts': case 'place': return $r[$k] = clean_line($val, 200);
        case 'address': return $r[$k] = clean_line($val, 400);
        case 'descr': return $r[$k] = clean_text($val, 5000);
        case 'starts': case 'ends': $x = utc_time(is_string($val) ? $val : ''); return $r[$k] = $x ? iso($x) : null;
        case 'tz': return $r[$k] = valid_tz($val, $r['tz']);
        case 'inCalendar': return $r[$k] = !empty($val);
        case 'geo':
            $lat = is_array($val) && is_numeric($val['lat'] ?? null) && abs((float)$val['lat']) <= 90 ? round((float)$val['lat'], 6) : null;
            $lng = is_array($val) && is_numeric($val['lng'] ?? null) && abs((float)$val['lng']) <= 180 ? round((float)$val['lng'], 6) : null;
            return $r[$k] = $lat !== null && $lng !== null ? ['lat' => $lat, 'lng' => $lng] : null;
        case 'status':
            if (!in_array($val, ['draft', 'published', 'cancelled'], true)) { $bad = 'bad_request'; return null; }
            if ($val === 'published' && !$r['starts']) { $bad = 'date_required'; return null; }
            return $r[$k] = $val;
    }
    if (str_starts_with($k, 'theme.')) {
        $f = substr($k, 6);
        $th = $s['theme'];
        $th[$f] = $val;
        // the picture is checked only when it is the one that changes (getimagesize on every change of a colour would be wasted)
        if ($f === 'cover') { $c = clean_theme(['cover' => $val])['cover']; if ($val !== '' && $c === '') { $bad = 'bad_image'; return null; } $s['theme']['cover'] = $c; return $c; }
        $cover = $th['cover'];
        $th['cover'] = '';
        $clean = clean_theme($th);
        $clean['cover'] = $cover;
        $s['theme'] = $clean;
        return $clean[$f];
    }
    if (str_starts_with($k, 'settings.')) {
        $f = substr($k, 9);
        $set = $s['settings'] + ['questions' => []];
        $set[$f] = $val;
        $clean = clean_settings($set);
        unset($clean['questions']);
        $s['settings'] = $clean;
        return $clean[$f];
    }
    $bad = 'bad_request';
    return null;
}

/** An element of a list, cleaned (null: it cannot be kept, e.g. a thing to bring with no name). */
function inv_clean_el(string $l, array $s, string $id, $val): ?array
{
    if (!is_array($val)) return null;
    $val['id'] = $id;
    if ($l === 'parts') { $c = clean_parts([$val]); return $c && $c[0]['id'] === $id ? $c[0] : null; }
    if ($l === 'questions') { $c = clean_questions([$val]); return $c && $c[0]['id'] === $id ? $c[0] : null; }
    $label = clean_line($val['label'] ?? '', 200);
    if ($label === '') return null;
    return ['id' => $id, 'label' => $label, 'qty' => max(1, min(999, (int)($val['qty'] ?? 1))), 'link' => clean_url($val['link'] ?? '')];
}

function inv_valid_el_id(string $l, $id): bool
{
    return is_string($id) && ($l === 'items' ? valid_code($id) !== '' : (bool)preg_match('/^[a-z0-9]{3,12}$/', $id));
}

function inv_find(array $list, string $id): int
{
    foreach ($list as $i => $x) if ($x['id'] === $id) return $i;
    return -1;
}

/** Puts an element after another ('' = first; an unknown one = last). */
function inv_place(array &$list, array $el, string $after): string
{
    $at = $after === '' ? 0 : (($i = inv_find($list, $after)) >= 0 ? $i + 1 : count($list));
    array_splice($list, $at, 0, [$el]);
    return $at === 0 ? '' : $list[$at - 1]['id'];
}

/**
 * Applies operations to a state. Returns [done (what happened, with the new versions, for the others), refused
 * ([{k} or {l, id}, v, val, bad?] what is there now), errors (codes to tell, e.g. dates_order), changed (the parts of the row that changed)].
 */
function inv_apply_ops(array &$s, array $ops, int $eventId): array
{
    $done = $refused = $errors = [];
    $changed = [];
    $V = &$s['vers'];
    $before = $s['row'];
    $vBefore = $s['vers'];
    foreach (array_slice($ops, 0, 2000) as $op) {
        if (!is_array($op)) continue;
        $t = $op['t'] ?? '';
        if ($t === 'set') {
            $k = is_string($op['k'] ?? null) ? $op['k'] : '';
            if (!inv_known_key($s, $k)) continue;
            $cur = (int)($V[$k] ?? 0);
            if ((int)($op['v'] ?? 0) !== $cur) { $refused[] = ['k' => $k, 'v' => $cur, 'val' => inv_get($s, $k)]; continue; }
            $bad = null;
            $was = inv_get($s, $k);
            $val = inv_put($s, $k, $op['val'] ?? null, $bad);
            if ($bad !== null) { $refused[] = ['k' => $k, 'v' => $cur, 'val' => $was, 'bad' => $bad]; $errors[] = $bad; continue; }
            if ($val === $was) { $refused[] = ['k' => $k, 'v' => $cur, 'val' => $was, 'same' => true]; continue; } // nothing changes: no revision for it
            $V[$k] = $cur + 1;
            $done[] = ['t' => 'set', 'k' => $k, 'v' => $V[$k], 'val' => $val];
            $changed[explode('.', $k)[0]] = true;
            continue;
        }
        $l = $op['l'] ?? '';
        $id = $op['id'] ?? '';
        if (!in_array($l, INV_LISTS, true) || !inv_valid_el_id($l, $id) || !in_array($t, ['ins', 'upd', 'del', 'mov'], true)) continue;
        $key = $l . ':' . $id;
        $list = &$s[$l];
        $i = inv_find($list, $id);
        $after = is_string($op['after'] ?? null) && inv_valid_el_id($l, $op['after']) ? $op['after'] : '';
        if ($t === 'ins' || ($t === 'upd' && $i < 0)) {
            // an upd of one deleted by someone else meanwhile: it comes back (at the end), as in SavDocuments
            if ($i >= 0) { $refused[] = ['l' => $l, 'id' => $id, 'v' => (int)($V[$key] ?? 1), 'val' => $list[$i]]; unset($list); continue; }
            $max = ['parts' => MAX_PARTS, 'questions' => MAX_QUESTIONS, 'items' => MAX_ITEMS][$l];
            if (count($list) >= $max) { $errors[] = 'too_many'; unset($list); continue; }
            $was = $id;
            // a thing to bring has a code unique in the whole app: one taken by another invitation gets a new one
            if ($l === 'items' && q('SELECT 1 FROM ' . t('inv_items') . ' WHERE iid = ? AND event_id <> ?', [$id, $eventId])->fetchColumn()) { $id = new_code('inv_items', 'iid'); $key = $l . ':' . $id; }
            $el = inv_clean_el($l, $s, $id, $op['val'] ?? null);
            if (!$el) { unset($list); continue; } // nothing to keep yet (no name): the browser keeps it until it has one
            $at = inv_place($list, $el, $t === 'upd' ? '~' : $after);
            if ($l === 'parts') { $list = clean_parts($list); $at = ($j = inv_find($list, $id)) > 0 ? $list[$j - 1]['id'] : ''; }
            $V[$key] = 1;
            $d = ['t' => 'ins', 'l' => $l, 'id' => $id, 'after' => $at, 'v' => 1, 'val' => $el];
            if ($was !== $id) $d['was'] = $was;
            $done[] = $d;
        } elseif ($t === 'upd') {
            $cur = (int)($V[$key] ?? 0);
            if ((int)($op['v'] ?? 0) !== $cur) { $refused[] = ['l' => $l, 'id' => $id, 'v' => $cur, 'val' => $list[$i]]; unset($list); continue; }
            $el = inv_clean_el($l, $s, $id, $op['val'] ?? null);
            if (!$el || $el == $list[$i]) { $refused[] = ['l' => $l, 'id' => $id, 'v' => $cur, 'val' => $list[$i], 'same' => true]; unset($list); continue; }
            $list[$i] = $el;
            if ($l === 'parts') $list = clean_parts($list);
            $V[$key] = $cur + 1;
            $done[] = ['t' => 'upd', 'l' => $l, 'id' => $id, 'v' => $V[$key], 'val' => $el];
        } elseif ($t === 'del') {
            if ($i < 0) { unset($list); continue; }
            array_splice($list, $i, 1);
            unset($V[$key]);
            $done[] = ['t' => 'del', 'l' => $l, 'id' => $id];
        } else { // mov (the moments of the day keep the order of their time)
            if ($i < 0 || $l === 'parts' || $after === $id) { unset($list); continue; }
            $el = array_splice($list, $i, 1)[0];
            $done[] = ['t' => 'mov', 'l' => $l, 'id' => $id, 'after' => inv_place($list, $el, $after)];
        }
        $changed[$l] = true;
        unset($list);
    }
    // the end after the start: otherwise both stay as they were, and the person is told
    $r = $s['row'];
    if ($r['starts'] && $r['ends'] && $r['ends'] <= $r['starts']) {
        foreach (['starts', 'ends'] as $k) {
            if ($r[$k] === $before[$k]) continue;
            $s['row'][$k] = $before[$k];
            if (isset($vBefore[$k])) $V[$k] = $vBefore[$k]; else unset($V[$k]);
            $done = array_values(array_filter($done, fn($o) => !($o['t'] === 'set' && $o['k'] === $k)));
            $refused[] = ['k' => $k, 'v' => (int)($V[$k] ?? 0), 'val' => $before[$k], 'bad' => 'dates_order'];
        }
        $errors[] = 'dates_order';
    }
    unset($V);
    return [$done, $refused, array_values(array_unique($errors)), $changed];
}

/** The things to bring as the list says: same codes kept, new ones made with the code given, the others deleted (with who took them). */
function inv_store_items(int $eventId, array $list): void
{
    $have = array_column(q('SELECT id, iid FROM ' . t('inv_items') . ' WHERE event_id = ?', [$eventId])->fetchAll(), 'id', 'iid');
    $keep = [];
    foreach (array_values($list) as $pos => $x) {
        if (isset($have[$x['id']])) q('UPDATE ' . t('inv_items') . ' SET label = ?, qty = ?, link = ?, pos = ? WHERE id = ?', [$x['label'], $x['qty'], $x['link'], $pos, $have[$x['id']]]);
        else q('INSERT INTO ' . t('inv_items') . ' (iid, event_id, label, qty, link, pos) VALUES (?,?,?,?,?,?)', [$x['id'], $eventId, $x['label'], $x['qty'], $x['link'], $pos]);
        $keep[$x['id']] = true;
    }
    foreach ($have as $iid => $id) if (!isset($keep[$iid])) q('DELETE FROM ' . t('inv_items') . ' WHERE id = ?', [$id]);
}

/** Writes a changed state and its operations; returns the new revision. Inside a transaction, the invitation locked. */
function inv_save_ops(array $e, array $s, array $done, array $changed, string $client, int $uid): int
{
    $r = $s['row'];
    $set = $s['settings'];
    $set['questions'] = $s['questions'];
    $theme = json_out($s['theme']);
    if (strlen($theme) > MAX_IMAGE_BYTES * 1.5) fail('too_big', 413);
    $rev = (int)$e['rev'] + 1;
    $at = fn($x) => $x ? gmdate('Y-m-d H:i:s', strtotime($x)) : null;
    // starring or archiving are not changes; these are: the invitation goes first in the lists
    q('UPDATE ' . t('inv_events') . ' SET title = ?, hosts = ?, descr = ?, starts_at = ?, ends_at = ?, tz = ?, place = ?, address = ?, lat = ?, lng = ?, status = ?, in_calendar = ?,
        parts = ?, theme = ?, settings = ?, vers = ?, rev = ?, updated_at = ? WHERE id = ?',
        [$r['title'], $r['hosts'], $r['descr'], $at($r['starts']), $at($r['ends']), $r['tz'], $r['place'], $r['address'], $r['geo']['lat'] ?? null, $r['geo']['lng'] ?? null, $r['status'], $r['inCalendar'] ? 1 : 0,
            json_out($s['parts']), $theme, json_out($set), json_out((object)$s['vers']), $rev, now_utc(), $e['id']]);
    if (!empty($changed['items'])) inv_store_items((int)$e['id'], $s['items']);
    q('INSERT INTO ' . t('inv_ops') . ' (event_id, rev, client, user_id, ops, created_at) VALUES (?,?,?,?,?,?)', [$e['id'], $rev, $client, $uid, json_out($done), now_utc()]);
    if ($rev % 50 === 0) q('DELETE FROM ' . t('inv_ops') . ' WHERE event_id = ? AND rev < ?', [$e['id'], $rev - INV_KEEP_OPS]);
    return $rev;
}

/** A change made outside the operations (an older page, an import of things to bring): the open editors load the invitation again. */
function inv_bump(int $eventId): void
{
    try { q('UPDATE ' . t('inv_events') . ' SET rev = rev + 1 WHERE id = ?', [$eventId]); } catch (PDOException $x) { /* before version 4 */ }
}

/** Who else has the invitation open now: [{client, name, hue, part}]; records the own presence ($part: the panel open). */
function presence(array $e, array $u, string $client, string $part): array
{
    if ($client !== '') {
        q('INSERT INTO ' . t('inv_presence') . ' (event_id, client, user_id, part, seen_at) VALUES (?,?,?,?,?) ON DUPLICATE KEY UPDATE user_id = VALUES(user_id), part = VALUES(part), seen_at = VALUES(seen_at)',
            [$e['id'], $client, $u['id'], $part, now_utc()]);
        if (random_int(1, 40) === 1) q('DELETE FROM ' . t('inv_presence') . ' WHERE seen_at < ?', [gmdate('Y-m-d H:i:s', time() - 600)]);
    }
    return array_map(fn($p) => ['client' => $p['client'], 'name' => $p['name'], 'part' => $p['part'], 'hue' => ((int)$p['user_id'] * 137) % 360],
        q('SELECT p.client, p.part, p.user_id, u.name FROM ' . t('inv_presence') . ' p JOIN ' . t('users') . ' u ON u.id = p.user_id WHERE p.event_id = ? AND p.seen_at > ? AND p.user_id <> ?',
            [$e['id'], gmdate('Y-m-d H:i:s', time() - 25), $u['id']])->fetchAll());
}

// ------------------------------------------------------------------ comments of the hosts (as in SavDiagrams)

/** The parts of the invitation a comment can be on (the parts of the editor's outline, and the guests). */
const INV_CM_PARTS = ['cover', 'title', 'when', 'where', 'parts', 'descr', 'style', 'answers', 'bring', 'guests'];

/** What a comment is on: a part, an element of a list ('parts:<id>', 'questions:<id>', 'items:<id>'), or '' (the whole invitation). */
function inv_comment_anchor($v): string
{
    if (!is_string($v)) return '';
    if (in_array($v, INV_CM_PARTS, true)) return $v;
    return preg_match('/^(parts|questions|items):[a-z0-9]{3,12}$/', $v) ? $v : '';
}

/** The comments of an invitation, oldest first, for the panel. a: what they are on ('' = the whole invitation). */
function inv_comments(array $e): array
{
    $st = q('SELECT c.*, u.name FROM ' . t('inv_comments') . ' c JOIN ' . t('users') . ' u ON u.id = c.user_id WHERE c.event_id = ? ORDER BY c.id LIMIT 2000', [$e['id']]);
    return array_map(fn($c) => ['id' => (int)$c['id'], 'parent' => $c['parent_id'] ? (int)$c['parent_id'] : null, 'user' => (int)$c['user_id'], 'name' => $c['name'],
        'hue' => ((int)$c['user_id'] * 137) % 360, 'a' => $c['anchor'], 'body' => $c['body'], 'resolved' => $c['resolved_at'] !== null, 'edited' => $c['edited_at'] !== null, 'at' => iso($c['created_at'])], $st->fetchAll());
}

/** A mark that changes with every new, changed, resolved or deleted comment: the polling (inv.sync) reads the comments again. */
function inv_comments_stamp(array $e): string
{
    try {
        $r = q('SELECT COUNT(*), COALESCE(MAX(id), 0), COUNT(resolved_at), COALESCE(SUM(CRC32(body)), 0), COUNT(edited_at) FROM ' . t('inv_comments') . ' WHERE event_id = ?', [$e['id']])->fetch(PDO::FETCH_NUM);
    } catch (PDOException $x) {
        return ''; // the table of version 5 is not there yet
    }
    return implode('.', $r);
}

/** The text of a comment: up to 2000 characters, its lines kept. */
function inv_comment_text(array $src): string
{
    $v = is_string($src['body'] ?? null) ? str_replace(["\r\n", "\r"], "\n", $src['body']) : '';
    $v = trim(preg_replace('/[\x00-\x09\x0B-\x1F\x7F]/u', '', $v) ?? '');
    return mb_substr(preg_replace("/\n{3,}/", "\n\n", $v), 0, 2000);
}

/** A new comment: an email to the owner and, for a reply, to who started the thread (never to its writer; unless they turned it off). */
function inv_comment_mail(array $e, array $by, string $text, int $starter, string $anchor = ''): void
{
    foreach (array_unique([(int)$e['user_id'], $starter]) as $to) {
        if (!$to || $to === (int)$by['id']) continue;
        $row = q('SELECT * FROM ' . t('users') . ' WHERE id = ?', [$to])->fetch();
        if (!$row || $row['status'] !== 'active' || empty($row['email_verified_at'])) continue;
        $p = q('SELECT prefs FROM ' . t('inv_profiles') . ' WHERE user_id = ?', [$to])->fetchColumn();
        if ((profile_prefs(['prefs' => $p ?: ''])['mailComments'] ?? true) === false) continue;
        // who can no longer open the invitation as a host is not told what is said in it
        if (event_role($e, $row) === null) continue;
        $lang = ($row['ui_lang'] ?? '') === 'it' ? 'it' : 'en';
        $T = mail_t($lang);
        $v = ['by' => $by['name'], 'title' => title_or($e, $T)];
        send_message((string)$row['email'], (string)$row['name'], $lang, fill($T['cm_subject'], $v), $T['cm_title'],
            [fill($T['hello'], ['name' => $row['name']]), fill($T['cm_body'], $v)], app_url() . '#/e/' . $e['eid'] . '/comments' . ($anchor !== '' ? '/' . rawurlencode($anchor) : ''), $T['cm_button'], '', mb_substr($text, 0, 500));
    }
}
