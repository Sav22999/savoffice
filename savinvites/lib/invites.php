<?php
/**
 * SavInvites — invitations, the answers of the guests and what is drawn from them.
 *
 * An invitation belongs to one account. Its look (theme), its settings and the moments of the day (parts) are JSON
 * cleaned here. A guest answers yes, maybe or no, with how many adults and children come with them, a note and the
 * answers to the questions of the hosts; nobody needs an account. Every answer gets a secret (only its SHA-256 is kept)
 * with which the guest changes it, takes things to bring and writes on the board.
 *
 * Places: when the invitation has a limit of people (capacity), the "yes" of a guest counts 1 + the adults + the children
 * with them. An answer that does not fit waits for a place (answer "wait") when the waiting list is on, otherwise it is
 * refused; when places are freed the first ones waiting that fit take them, in the order they answered, and are told so
 * by email when they gave one.
 *
 * Questions (settings.questions): short, long (a text), single (one choice), multi (some choices), asked to who comes
 * (who: 'yes', also "maybe") or to everyone (who: 'all').
 */

declare(strict_types=1);

const KINDS = ['party', 'birthday', 'kids', 'graduation', 'wedding', 'baptism', 'communion', 'babyshower', 'aperitivo', 'dinner', 'bachelor', 'meeting',
    'anniversary', 'engagement', 'confirmation', 'retirement', 'housewarming', 'bbq', 'farewell', 'reunion', 'gamenight', 'movienight', 'watchparty', 'concert',
    'christmas', 'newyear', 'easter', 'halloween', 'workshop', 'opening'];
const FONTS = ['sans', 'serif', 'script', 'rounded', 'classic', 'hand', 'display', 'type'];
const PATTERNS = ['none', 'confetti', 'dots', 'waves', 'hearts', 'stars', 'leaves', 'grid', 'sparkles', 'flowers', 'balloons', 'snow', 'music', 'stripes', 'checks', 'zigzag',
    'polka', 'moons', 'rings', 'gifts', 'clouds', 'film', 'glasses', 'lemons', 'cherries', 'palms', 'shells', 'trees', 'eggs', 'bats', 'argyle', 'scales', 'terrazzo'];
const ANIMS = ['none', 'confetti', 'streamers', 'hearts', 'bubbles', 'stars', 'petals', 'snow', 'balloons', 'sparkles', 'fireworks',
    'leaves', 'butterflies', 'lanterns', 'notes', 'flowers', 'bats', 'rice', 'cannons', 'shooting', 'golddust'];
const FRAMES = ['none', 'line', 'double', 'corners', 'dashed', 'thick'];
const Q_TYPES = ['short', 'long', 'single', 'multi'];
const ANSWERS = ['yes', 'maybe', 'no', 'wait'];
const INV_COLORS = ['#c46778', '#86329e', '#1f56d1', '#0b7a87', '#0e7b58', '#a16207', '#c4461c', '#c93a2f', '#4a5875', '#b08a3e'];

function q(string $sql, array $args = []): PDOStatement
{
    $st = db()->prepare($sql);
    $st->execute($args);
    return $st;
}

function new_code(string $table, string $col): string
{
    $abc = 'abcdefghijkmnpqrstuvwxyz23456789';
    do {
        $p = '';
        for ($i = 0; $i < 10; $i++) $p .= $abc[random_int(0, strlen($abc) - 1)];
    } while (q('SELECT 1 FROM ' . t($table) . " WHERE $col = ?", [$p])->fetchColumn());
    return $p;
}

function valid_code($v): string
{
    return is_string($v) && preg_match('/^[a-z0-9]{10}$/', $v) ? $v : '';
}

function valid_color($v, string $default = ''): string
{
    return is_string($v) && preg_match('/^#[0-9a-f]{6}$/i', $v) ? strtolower($v) : $default;
}

function valid_tz($v, string $default = 'UTC'): string
{
    return is_string($v) && in_array($v, timezone_identifiers_list(), true) ? $v : $default;
}

/** A moment sent by the app (ISO 8601 with a zone) as a UTC datetime of the database, or null. */
function utc_time($v): ?string
{
    if (!is_string($v) || $v === '' || strlen($v) > 40) return null;
    $ts = strtotime($v);
    if ($ts === false || $ts < 946684800 || $ts > 4102444800) return null;
    return gmdate('Y-m-d H:i:s', $ts);
}

/** A short text without control characters, cut. */
function clean_line($v, int $max): string
{
    if (!is_string($v) && !is_numeric($v)) return '';
    return mb_substr(trim(preg_replace('/[\x00-\x1F\x7F]/u', ' ', (string)$v) ?? ''), 0, $max);
}

function clean_text($v, int $max): string
{
    if (!is_string($v)) return '';
    $v = str_replace(["\r\n", "\r"], "\n", $v);
    return mb_substr(trim(preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $v) ?? ''), 0, $max);
}

function clean_id($v, array &$seen): string
{
    $id = is_string($v) && preg_match('/^[a-z0-9]{3,12}$/', $v) && !isset($seen[$v]) ? $v : substr(bin2hex(random_bytes(5)), 0, 8);
    $seen[$id] = true;
    return $id;
}

/** An address of the web (http or https), or ''. */
function clean_url($v): string
{
    $v = clean_line($v, 500);
    return $v !== '' && preg_match('#^https?://[^\s<>"]+$#i', $v) && filter_var($v, FILTER_VALIDATE_URL) ? $v : '';
}

/** The picture of an invitation: a data: URL of an image (made smaller by the app), or ''. */
function clean_image($v): string
{
    if (!is_string($v) || strlen($v) > MAX_IMAGE_BYTES * 1.4) return '';
    if (!preg_match('#^data:image/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$#', $v, $m)) return '';
    $bin = base64_decode($m[2], true);
    if ($bin === false || strlen($bin) > MAX_IMAGE_BYTES) return '';
    // the bytes must really be a picture of the kind it says
    $info = @getimagesizefromstring($bin);
    if (!$info || !in_array($info['mime'] ?? '', ['image/png', 'image/jpeg', 'image/webp'], true)) return '';
    return $v;
}

function clean_theme($in): array
{
    $in = is_array($in) ? $in : [];
    return [
        'kind' => in_array($in['kind'] ?? '', KINDS, true) ? $in['kind'] : 'party',
        'color' => valid_color($in['color'] ?? '', INV_COLORS[0]),
        'bg' => valid_color($in['bg'] ?? '', '#fbf1ee'),
        'ink' => valid_color($in['ink'] ?? '', '#3a1d26'),
        'font' => in_array($in['font'] ?? '', FONTS, true) ? $in['font'] : 'serif',
        'pattern' => in_array($in['pattern'] ?? '', PATTERNS, true) ? $in['pattern'] : 'confetti',
        'anim' => in_array($in['anim'] ?? '', ANIMS, true) ? $in['anim'] : 'confetti',
        'frame' => in_array($in['frame'] ?? '', FRAMES, true) ? $in['frame'] : 'none', // around the card of the invitation
        // the celebration: when it plays (when it opens, when a guest says yes, both), how long, how many pieces
        'animWhen' => in_array($in['animWhen'] ?? '', ['both', 'open', 'yes'], true) ? $in['animWhen'] : 'both',
        'animLen' => in_array($in['animLen'] ?? '', ['short', 'normal', 'long'], true) ? $in['animLen'] : 'normal',
        'animAmount' => in_array($in['animAmount'] ?? '', ['few', 'normal', 'many'], true) ? $in['animAmount'] : 'normal',
        'cover' => clean_image($in['cover'] ?? ''),
        'coverY' => max(0, min(100, (int)($in['coverY'] ?? 50))), // where the picture is cut, from the top (%)
    ];
}

/** The questions of the hosts (see the top of this file). */
function clean_questions($in): array
{
    $out = [];
    $seen = [];
    foreach (is_array($in) ? $in : [] as $x) {
        if (!is_array($x) || count($out) >= MAX_QUESTIONS) continue;
        $t = in_array($x['t'] ?? '', Q_TYPES, true) ? $x['t'] : null;
        if (!$t) continue;
        $q = ['id' => clean_id($x['id'] ?? null, $seen), 't' => $t, 'title' => clean_line($x['title'] ?? '', 300), 'req' => !empty($x['req']), 'who' => ($x['who'] ?? '') === 'all' ? 'all' : 'yes'];
        if ($t === 'single' || $t === 'multi') {
            $opts = [];
            $oseen = [];
            foreach (is_array($x['opts'] ?? null) ? $x['opts'] : [] as $o) {
                if (count($opts) >= MAX_OPTIONS) break;
                if (is_string($o)) $o = ['label' => $o];
                if (!is_array($o)) continue;
                $label = clean_line($o['label'] ?? '', 200);
                if ($label === '') continue;
                $opts[] = ['id' => clean_id($o['id'] ?? null, $oseen), 'label' => $label];
            }
            $q['opts'] = $opts ?: [['id' => 'o1', 'label' => '…']];
        }
        $out[] = $q;
    }
    return $out;
}

/** The settings of an invitation: what is not sent keeps its default. */
function clean_settings($in): array
{
    $in = is_array($in) ? $in : [];
    $by = utc_time($in['rsvpBy'] ?? '');
    return [
        'maybe' => ($in['maybe'] ?? true) !== false,
        'adults' => max(0, min(10, (int)($in['adults'] ?? 1))),       // adults a guest may bring
        'kids' => max(0, min(10, (int)($in['kids'] ?? 0))),           // children a guest may bring
        'capacity' => max(0, min(5000, (int)($in['capacity'] ?? 0))), // 0: no limit of people
        'waitlist' => ($in['waitlist'] ?? true) !== false,
        'rsvpBy' => $by ? gmdate('Y-m-d\TH:i:s\Z', strtotime($by . ' UTC')) : null,
        'guestList' => in_array($in['guestList'] ?? '', ['all', 'counts', 'none'], true) ? $in['guestList'] : 'counts',
        'askEmail' => in_array($in['askEmail'] ?? '', ['none', 'optional', 'required'], true) ? $in['askEmail'] : 'optional',
        'notify' => !empty($in['notify']),
        'questions' => clean_questions($in['questions'] ?? []),
        'board' => ($in['board'] ?? true) !== false,                  // guests may write on the board
        'bring' => !empty($in['bring']),
        'bringTitle' => clean_line($in['bringTitle'] ?? '', 80),
        'bringHide' => !empty($in['bringHide']),                      // who takes what is seen only by the hosts (gifts)
        'countdown' => ($in['countdown'] ?? true) !== false,
        'weather' => ($in['weather'] ?? true) !== false,
        'note' => ($in['note'] ?? true) !== false,                    // a note with the answer
    ];
}

/** The moments of the day: [{id, title, time (ISO), place, address}], in the order of their time. */
function clean_parts($in): array
{
    $out = [];
    $seen = [];
    foreach (is_array($in) ? $in : [] as $x) {
        if (!is_array($x) || count($out) >= MAX_PARTS) continue;
        $title = clean_line($x['title'] ?? '', 120);
        $time = utc_time($x['time'] ?? '');
        if ($title === '' && !$time) continue;
        $out[] = ['id' => clean_id($x['id'] ?? null, $seen), 'title' => $title, 'time' => $time ? gmdate('Y-m-d\TH:i:s\Z', strtotime($time . ' UTC')) : null,
            'place' => clean_line($x['place'] ?? '', 200), 'address' => clean_line($x['address'] ?? '', 400)];
    }
    usort($out, fn($a, $b) => strcmp((string)$a['time'], (string)$b['time']));
    return $out;
}

function settings_of(array $e): array
{
    return clean_settings(json_decode((string)($e['settings'] ?? ''), true));
}

function theme_of(array $e): array
{
    $t = json_decode((string)($e['theme'] ?? ''), true);
    return is_array($t) ? array_merge(clean_theme([]), $t) : clean_theme([]);
}

function parts_of(array $e): array
{
    $p = json_decode((string)($e['parts'] ?? ''), true);
    return is_array($p) ? $p : [];
}

// ------------------------------------------------------------------ profile, invitations of an account

function profile(array $u, string $tz = 'UTC'): array
{
    $p = q('SELECT * FROM ' . t('inv_profiles') . ' WHERE user_id = ?', [$u['id']])->fetch();
    if (!$p) {
        q('INSERT IGNORE INTO ' . t('inv_profiles') . ' (user_id, prefs, created_at) VALUES (?,?,?)', [$u['id'], json_out(['tz' => valid_tz($tz)]), now_utc()]);
        $p = q('SELECT * FROM ' . t('inv_profiles') . ' WHERE user_id = ?', [$u['id']])->fetch();
    }
    return $p;
}

function profile_prefs(array $p): array
{
    $x = json_decode((string)($p['prefs'] ?? ''), true);
    return is_array($x) ? $x : [];
}

function event_by_eid($eid): ?array
{
    $eid = valid_code($eid);
    if ($eid === '') return null;
    // one in the trash is gone for the guests (its page, its answers, the preview in chats)
    return q('SELECT * FROM ' . t('inv_events') . ' WHERE eid = ? AND deleted_at IS NULL', [$eid])->fetch() ?: null;
}

/**
 * An invitation the person hosts with at least the role $min (owner, editor or viewer: lib/collab.php), with that role in
 * `my_role`; null when they cannot open it (a 403 when they can, but their role is too small). One in the trash only for
 * its owner, with $trash (to restore it or delete it for good).
 */
function event_of(array $u, $eid, bool $lock = false, bool $trash = false, string $min = 'owner'): ?array
{
    $eid = valid_code($eid);
    if ($eid === '') return null;
    $e = q('SELECT * FROM ' . t('inv_events') . ' WHERE eid = ?' . ($lock ? ' FOR UPDATE' : ''), [$eid])->fetch();
    if (!$e || ($e['deleted_at'] !== null && (!$trash || (int)$e['user_id'] !== (int)$u['id']))) return null;
    $role = event_role($e, $u);
    if ($role === null) return null;
    if (inv_rank($role) < inv_rank($min)) fail('forbidden', 403);
    $e['my_role'] = $role;
    return $e;
}

/**
 * Whether the guests can answer now: draft (only the hosts see it), cancelled, past (the event is over), closed (the day
 * to answer by has gone), full (no places left and no waiting list), open.
 */
function event_state(array $e, ?array $set = null): string
{
    $set = $set ?? settings_of($e);
    $now = now_utc();
    if ($e['status'] === 'draft') return 'draft';
    if ($e['status'] === 'cancelled') return 'cancelled';
    $end = $e['ends_at'] ?: ($e['starts_at'] ? gmdate('Y-m-d H:i:s', strtotime($e['starts_at'] . ' UTC') + 6 * 3600) : null);
    if ($end && $end <= $now) return 'past';
    if ($set['rsvpBy'] && gmdate('Y-m-d H:i:s', strtotime($set['rsvpBy'])) <= $now) return 'closed';
    if ($set['capacity'] && (int)$e['heads'] >= $set['capacity'] && !$set['waitlist']) return 'full';
    if ((int)$e['yes_n'] + (int)$e['maybe_n'] + (int)$e['no_n'] + (int)$e['wait_n'] >= MAX_GUESTS) return 'full';
    return 'open';
}

function counts_of(array $e): array
{
    return ['yes' => (int)$e['yes_n'], 'maybe' => (int)$e['maybe_n'], 'no' => (int)$e['no_n'], 'wait' => (int)$e['wait_n'], 'heads' => (int)$e['heads']];
}

/** An invitation in the list of one's invitations (no picture, no settings). */
function out_brief(array $e, int $new = 0): array
{
    $th = theme_of($e);
    return [
        'id' => $e['eid'], 'title' => $e['title'], 'hosts' => $e['hosts'], 'starts' => iso($e['starts_at']), 'ends' => iso($e['ends_at']), 'tz' => $e['tz'],
        'place' => $e['place'], 'status' => $e['status'], 'state' => event_state($e), 'kind' => $th['kind'], 'color' => $th['color'], 'bg' => $th['bg'], 'pattern' => $th['pattern'],
        'hasCover' => $th['cover'] !== '', 'counts' => counts_of($e), 'new' => $new, 'inCalendar' => (bool)$e['in_calendar'],
        'starred' => (bool)$e['starred'], 'archived' => (bool)$e['archived'], 'deleted' => iso($e['deleted_at'] ?? null), 'lastAnswer' => iso($e['last_answer_at']), 'created' => iso($e['created_at']), 'updated' => iso($e['updated_at']),
    ];
}

/** A whole invitation for its owner (the editor). */
function out_event(array $e): array
{
    return array_merge(out_brief($e), ['descr' => (string)$e['descr'], 'address' => $e['address'], 'lat' => $e['lat'] !== null ? (float)$e['lat'] : null, 'lng' => $e['lng'] !== null ? (float)$e['lng'] : null,
        'parts' => parts_of($e), 'theme' => theme_of($e), 'settings' => settings_of($e), 'weather' => weather_of($e)]);
}

/** What anybody with the link sees: never the emails, notes and answers of the guests. */
function public_event(array $e): array
{
    $set = settings_of($e);
    $x = out_event($e);
    unset($x['new'], $x['starred'], $x['archived'], $x['inCalendar'], $x['lastAnswer'], $x['created']);
    $x['state'] = event_state($e, $set);
    $x['places'] = $set['capacity'] ? max(0, $set['capacity'] - (int)$e['heads']) : null;
    if ($set['guestList'] === 'none') $x['counts'] = null;
    $x['guests'] = $set['guestList'] === 'all' ? array_map(fn($g) => ['name' => $g['name'], 'answer' => $g['answer'], 'with' => (int)$g['adults'] + (int)$g['kids']],
        q('SELECT name, answer, adults, kids FROM ' . t('inv_guests') . " WHERE event_id = ? AND answer IN ('yes','maybe') ORDER BY created_at LIMIT 500", [$e['id']])->fetchAll()) : null;
    $x['items'] = $set['bring'] ? items_of((int)$e['id'], !$set['bringHide']) : [];
    $x['posts'] = posts_of((int)$e['id']);
    $x['lang'] = event_lang($e); // the language of the hosts: the page speaks it to a guest who has not chosen one
    return $x;
}

// ------------------------------------------------------------------ answers of the guests

/** A wrong answer: the app shows it next to the field. */
function answer_fail(string $code, string $field): void
{
    if (db_in_transaction()) db()->rollBack();
    send_json(['ok' => false, 'error' => $code, 'field' => $field], 422);
}

/**
 * The answers to the questions, checked; $answer: yes, maybe or no. The questions for who comes are skipped for "no", and
 * are not required for "maybe" (who is not sure yet may not know the menu either).
 */
function clean_answers(array $questions, $in, string $answer, bool $soft = false): array
{
    $in = is_array($in) ? $in : [];
    $out = [];
    foreach ($questions as $q) {
        if ($q['who'] === 'yes' && !in_array($answer, ['yes', 'maybe', 'wait'], true)) continue;
        $id = $q['id'];
        $v = $in[$id] ?? null;
        $given = false;
        if ($q['t'] === 'short' || $q['t'] === 'long') {
            $s = $q['t'] === 'long' ? clean_text($v, 2000) : clean_line($v, 300);
            if ($s !== '') { $out[$id] = $s; $given = true; }
        } elseif ($q['t'] === 'single') {
            $ids = array_column($q['opts'], 'id');
            if (is_string($v) && $v !== '') {
                if (!in_array($v, $ids, true)) { if ($soft) continue; answer_fail('answer_choice', $id); }
                $out[$id] = $v;
                $given = true;
            }
        } else {
            $ids = array_column($q['opts'], 'id');
            $list = array_values(array_intersect($ids, array_filter(is_array($v) ? $v : [], 'is_string')));
            if ($list) { $out[$id] = $list; $given = true; }
        }
        if (!$given && $q['req'] && !$soft && $answer !== 'maybe') answer_fail('answer_required', $id);
    }
    if (strlen(json_out($out)) > MAX_ANSWER_BYTES) fail('too_big', 413);
    return $out;
}

function out_guest(array $g, bool $full = true): array
{
    // one in the trash shows the answer it had, and since when it is there
    $x = ['id' => $g['gid'], 'name' => $g['name'], 'answer' => ($g['deleted_at'] ?? null) !== null ? (string)$g['was_answer'] : $g['answer'], 'deleted' => iso($g['deleted_at'] ?? null), 'adults' => (int)$g['adults'], 'kids' => (int)$g['kids'], 'created' => iso($g['created_at']), 'updated' => iso($g['updated_at'])];
    if ($full) $x += ['email' => $g['email'], 'note' => (string)$g['note'], 'answers' => (object)(json_decode((string)$g['answers'], true) ?: []), 'account' => $g['user_id'] !== null, 'byHost' => (bool)$g['by_host']];
    return $x;
}

/** People that one answer brings: 1 + the adults + the children. */
function heads_of(array $g): int
{
    return 1 + (int)$g['adults'] + (int)$g['kids'];
}

/** The counts of an invitation again from its answers. */
function recount(int $eventId): void
{
    q('UPDATE ' . t('inv_events') . ' e SET
        yes_n = (SELECT COUNT(*) FROM ' . t('inv_guests') . " g WHERE g.event_id = e.id AND g.answer = 'yes'),
        maybe_n = (SELECT COUNT(*) FROM " . t('inv_guests') . " g WHERE g.event_id = e.id AND g.answer = 'maybe'),
        no_n = (SELECT COUNT(*) FROM " . t('inv_guests') . " g WHERE g.event_id = e.id AND g.answer = 'no'),
        wait_n = (SELECT COUNT(*) FROM " . t('inv_guests') . " g WHERE g.event_id = e.id AND g.answer = 'wait'),
        heads = (SELECT COALESCE(SUM(1 + g.adults + g.kids), 0) FROM " . t('inv_guests') . " g WHERE g.event_id = e.id AND g.answer = 'yes'),
        last_answer_at = (SELECT MAX(g.updated_at) FROM " . t('inv_guests') . ' g WHERE g.event_id = e.id) WHERE e.id = ?', [$eventId]);
}

/**
 * Places freed: the first ones waiting that fit come in, in the order they answered. Returns their rows (to tell them).
 * Run inside the transaction that freed the places, after recount().
 */
function promote_waiting(array $e): array
{
    $set = settings_of($e);
    if (!$set['capacity']) {
        // no limit any more: everybody waiting comes in
        $rows = q('SELECT * FROM ' . t('inv_guests') . " WHERE event_id = ? AND answer = 'wait' ORDER BY created_at, id", [$e['id']])->fetchAll();
    } else {
        $used = (int)q('SELECT COALESCE(SUM(1 + adults + kids), 0) FROM ' . t('inv_guests') . " WHERE event_id = ? AND answer = 'yes'", [$e['id']])->fetchColumn();
        $rows = [];
        foreach (q('SELECT * FROM ' . t('inv_guests') . " WHERE event_id = ? AND answer = 'wait' ORDER BY created_at, id", [$e['id']])->fetchAll() as $g) {
            if ($used + heads_of($g) > $set['capacity']) continue;
            $used += heads_of($g);
            $rows[] = $g;
        }
    }
    foreach ($rows as $g) q('UPDATE ' . t('inv_guests') . " SET answer = 'yes', updated_at = ? WHERE id = ?", [now_utc(), $g['id']]);
    if ($rows) recount((int)$e['id']);
    return $rows;
}

// ------------------------------------------------------------------ things to bring, board

/** The things to bring: [{id, label, qty, link, taken, by: [{name, qty}] (when who takes is shown)}]. */
function items_of(int $eventId, bool $names = true, ?int $guestId = null): array
{
    $items = q('SELECT * FROM ' . t('inv_items') . ' WHERE event_id = ? ORDER BY pos, id', [$eventId])->fetchAll();
    $claims = q('SELECT c.item_id, c.qty, c.guest_id, g.name, g.gid FROM ' . t('inv_claims') . ' c JOIN ' . t('inv_guests') . ' g ON g.id = c.guest_id AND g.deleted_at IS NULL JOIN ' . t('inv_items') . ' i ON i.id = c.item_id WHERE i.event_id = ? ORDER BY c.created_at', [$eventId])->fetchAll();
    $by = [];
    foreach ($claims as $c) $by[(int)$c['item_id']][] = $c;
    return array_map(function ($i) use ($by, $names, $guestId) {
        $cs = $by[(int)$i['id']] ?? [];
        $x = ['id' => $i['iid'], 'label' => $i['label'], 'qty' => (int)$i['qty'], 'link' => $i['link'], 'taken' => array_sum(array_map(fn($c) => (int)$c['qty'], $cs))];
        if ($names) $x['by'] = array_map(fn($c) => ['name' => $c['name'], 'qty' => (int)$c['qty'], 'guest' => $c['gid']], $cs);
        if ($guestId !== null) $x['mine'] = array_sum(array_map(fn($c) => (int)$c['guest_id'] === $guestId ? (int)$c['qty'] : 0, $cs));
        return $x;
    }, $items);
}

/** The list of things to bring sent by the editor: ids kept, the others made; what goes takes its claims with it. */
function save_items(int $eventId, $in): void
{
    $have = [];
    foreach (q('SELECT id, iid FROM ' . t('inv_items') . ' WHERE event_id = ?', [$eventId])->fetchAll() as $r) $have[$r['iid']] = (int)$r['id'];
    $keep = [];
    $pos = 0;
    foreach (array_slice(is_array($in) ? $in : [], 0, MAX_ITEMS) as $x) {
        if (!is_array($x)) continue;
        $label = clean_line($x['label'] ?? '', 200);
        if ($label === '') continue;
        $qty = max(1, min(999, (int)($x['qty'] ?? 1)));
        $link = clean_url($x['link'] ?? '');
        $iid = valid_code($x['id'] ?? '');
        if ($iid !== '' && isset($have[$iid])) {
            q('UPDATE ' . t('inv_items') . ' SET label = ?, qty = ?, link = ?, pos = ? WHERE id = ?', [$label, $qty, $link, $pos, $have[$iid]]);
            $keep[$iid] = true;
        } else {
            $iid = new_code('inv_items', 'iid');
            q('INSERT INTO ' . t('inv_items') . ' (iid, event_id, label, qty, link, pos) VALUES (?,?,?,?,?,?)', [$iid, $eventId, $label, $qty, $link, $pos]);
            $keep[$iid] = true;
        }
        $pos++;
    }
    foreach ($have as $iid => $id) if (!isset($keep[$iid])) q('DELETE FROM ' . t('inv_items') . ' WHERE id = ?', [$id]);
}

/** The board, the newest first: news of the hosts and messages of the guests. */
function posts_of(int $eventId): array
{
    return array_map(fn($p) => ['id' => $p['pid'], 'host' => (bool)$p['host'], 'name' => $p['name'], 'body' => (string)$p['body'], 'guest' => $p['gid'], 'mailed' => (int)$p['mailed'], 'when' => iso($p['created_at'])],
        q('SELECT p.*, g.gid FROM ' . t('inv_posts') . ' p LEFT JOIN ' . t('inv_guests') . ' g ON g.id = p.guest_id WHERE p.event_id = ? ORDER BY p.created_at DESC, p.id DESC LIMIT ' . MAX_POSTS, [$eventId])->fetchAll());
}

// ------------------------------------------------------------------ weather, places on the map

/** A GET of the web with a short wait, as text, or null. */
function http_get(string $url, int $timeout = 5): ?string
{
    $ua = 'SavInvites/1.0 (+https://www.savoffice.eu/savinvites/)';
    if (function_exists('curl_init')) {
        $c = curl_init($url);
        curl_setopt_array($c, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => $timeout, CURLOPT_CONNECTTIMEOUT => 3, CURLOPT_USERAGENT => $ua, CURLOPT_FOLLOWLOCATION => false, CURLOPT_PROTOCOLS => CURLPROTO_HTTPS]);
        $body = curl_exec($c);
        $code = (int)curl_getinfo($c, CURLINFO_HTTP_CODE);
        return is_string($body) && $code === 200 ? $body : null;
    }
    $ctx = stream_context_create(['http' => ['timeout' => $timeout, 'header' => 'User-Agent: ' . $ua . "\r\n", 'ignore_errors' => false]]);
    $body = @file_get_contents($url, false, $ctx);
    return is_string($body) ? $body : null;
}

/**
 * The weather of the day of the event, when it is less than ten days away and the place is on the map: the forecast of
 * Open-Meteo (open data, no key), asked by the server (never by the browsers of the guests) and kept three hours.
 * {day, code (WMO), max, min, rain (% of the day)} or null.
 */
function weather_of(array $e): ?array
{
    if ($e['lat'] === null || $e['lng'] === null || !$e['starts_at'] || $e['status'] === 'cancelled') return null;
    if (!settings_of($e)['weather']) return null;
    $start = strtotime($e['starts_at'] . ' UTC');
    if ($start < time() - 86400 || $start > time() + 10 * 86400) return null;
    $day = day_in($e['starts_at'], $e['tz']);
    $kept = json_decode((string)($e['weather'] ?? ''), true);
    if (is_array($kept) && ($kept['day'] ?? '') === $day && (float)($kept['lat'] ?? 0) === (float)$e['lat'] && (float)($kept['lng'] ?? 0) === (float)$e['lng'] && (int)($kept['at'] ?? 0) > time() - 3 * 3600) return $kept['w'] ?? null;
    // one try every ten minutes at most when Open-Meteo does not answer
    if (is_array($kept) && (int)($kept['tried'] ?? 0) > time() - 600) return $kept['w'] ?? null;
    $url = 'https://api.open-meteo.com/v1/forecast?' . http_build_query(['latitude' => (float)$e['lat'], 'longitude' => (float)$e['lng'], 'daily' => 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
            'timezone' => $e['tz'], 'start_date' => $day, 'end_date' => $day]);
    $r = json_decode((string)http_get($url, 4), true);
    $w = null;
    if (is_array($r['daily']['time'] ?? null) && ($r['daily']['time'][0] ?? '') === $day) {
        $d = $r['daily'];
        $w = ['day' => $day, 'code' => (int)($d['weather_code'][0] ?? 0), 'max' => isset($d['temperature_2m_max'][0]) ? round((float)$d['temperature_2m_max'][0]) : null,
            'min' => isset($d['temperature_2m_min'][0]) ? round((float)$d['temperature_2m_min'][0]) : null, 'rain' => isset($d['precipitation_probability_max'][0]) ? (int)$d['precipitation_probability_max'][0] : null];
        q('UPDATE ' . t('inv_events') . ' SET weather = ? WHERE id = ?', [json_out(['day' => $day, 'lat' => (float)$e['lat'], 'lng' => (float)$e['lng'], 'at' => time(), 'w' => $w]), $e['id']]);
    } else q('UPDATE ' . t('inv_events') . ' SET weather = ? WHERE id = ?', [json_out(['day' => $day, 'lat' => (float)$e['lat'], 'lng' => (float)$e['lng'], 'at' => 0, 'tried' => time(), 'w' => null]), $e['id']]);
    return $w;
}

/**
 * Places that match a text, from OpenStreetMap (Nominatim): asked by the server with the name of the app, as its rules
 * ask, only when the hosts press "Find on the map". [{name, address, lat, lng}].
 */
function geocode(string $text, string $lang): array
{
    $url = 'https://nominatim.openstreetmap.org/search?' . http_build_query(['format' => 'jsonv2', 'limit' => 5, 'addressdetails' => 0, 'q' => $text, 'accept-language' => $lang]);
    $r = json_decode((string)http_get($url, 6), true);
    if (!is_array($r)) return [];
    $out = [];
    foreach ($r as $p) {
        if (!isset($p['lat'], $p['lon'])) continue;
        $label = (string)($p['display_name'] ?? '');
        $out[] = ['name' => (string)($p['name'] ?? '') ?: explode(',', $label)[0], 'address' => $label, 'lat' => round((float)$p['lat'], 6), 'lng' => round((float)$p['lon'], 6)];
    }
    return $out;
}

/** The day of a UTC moment in a zone (YYYY-MM-DD). */
function day_in(string $utc, string $tz): string
{
    try {
        $d = new DateTime($utc, new DateTimeZone('UTC'));
        $d->setTimezone(new DateTimeZone($tz));
        return $d->format('Y-m-d');
    } catch (Throwable $e) {
        return substr($utc, 0, 10);
    }
}

/** A moment of the database on the clock of a zone, for people: "Sat 20 June 2026, 18:30". */
function when_text(?string $utc, string $tz, string $lang): string
{
    if (!$utc) return '';
    try {
        $d = new DateTime($utc, new DateTimeZone('UTC'));
        $d->setTimezone(new DateTimeZone(valid_tz($tz)));
    } catch (Throwable $e) {
        return $utc;
    }
    $days = $lang === 'it' ? ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'] : ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    $months = $lang === 'it' ? ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre']
        : ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    return $days[(int)$d->format('w')] . ' ' . $d->format('j') . ' ' . $months[(int)$d->format('n') - 1] . ' ' . $d->format('Y') . ', ' . $d->format('H:i');
}

// ------------------------------------------------------------------ files: calendar, table

/** A text of an iCalendar file: escaped and folded at 75 bytes. */
function ics_line(string $name, string $value): string
{
    $v = str_replace(['\\', "\n", ',', ';'], ['\\\\', '\\n', '\\,', '\\;'], str_replace("\r", '', $value));
    $line = $name . ':' . $v;
    $out = '';
    while (strlen($line) > 75) {
        $cut = 75;
        while ($cut > 1 && (ord($line[$cut]) & 0xC0) === 0x80) $cut--; // never inside a character
        $out .= substr($line, 0, $cut) . "\r\n ";
        $line = substr($line, $cut);
    }
    return $out . $line . "\r\n";
}

/** The event as an iCalendar file (one VEVENT): for any calendar. */
function event_ics(array $e, string $link): string
{
    $start = strtotime($e['starts_at'] . ' UTC');
    $end = $e['ends_at'] ? strtotime($e['ends_at'] . ' UTC') : $start + 3 * 3600;
    $loc = trim($e['place'] . ($e['address'] !== '' && $e['address'] !== $e['place'] ? ', ' . $e['address'] : ''), ', ');
    $s = "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//SavOffice//SavInvites//EN\r\nCALSCALE:GREGORIAN\r\nMETHOD:PUBLISH\r\nBEGIN:VEVENT\r\n";
    $s .= 'UID:' . $e['eid'] . "@savinvites.savoffice.eu\r\n";
    $s .= 'DTSTAMP:' . gmdate('Ymd\THis\Z') . "\r\n";
    $s .= 'DTSTART:' . gmdate('Ymd\THis\Z', $start) . "\r\n";
    $s .= 'DTEND:' . gmdate('Ymd\THis\Z', max($end, $start + 60)) . "\r\n";
    $s .= ics_line('SUMMARY', $e['title'] !== '' ? $e['title'] : 'SavInvites');
    if ($loc !== '') $s .= ics_line('LOCATION', $loc);
    if ($e['lat'] !== null && $e['lng'] !== null) $s .= 'GEO:' . (float)$e['lat'] . ';' . (float)$e['lng'] . "\r\n";
    $s .= ics_line('DESCRIPTION', trim(mb_substr((string)$e['descr'], 0, 1500) . "\n\n" . $link));
    $s .= ics_line('URL', $link);
    if ($e['status'] === 'cancelled') $s .= "STATUS:CANCELLED\r\n";
    return $s . "END:VEVENT\r\nEND:VCALENDAR\r\n";
}

/** A cell of a CSV file, safe for spreadsheets (a text that starts like a formula is not run as one). */
function csv_cell($v): string
{
    $s = (string)$v;
    if ($s !== '' && strpbrk($s[0], '=+-@') !== false && !is_numeric($s)) $s = "'" . $s;
    return '"' . str_replace('"', '""', $s) . '"';
}

/** One answer to a question as text: the labels of the choices, not their ids. */
function answer_text(array $q, array $a): string
{
    $v = $a[$q['id']] ?? null;
    if ($v === null) return '';
    $label = function ($id) use ($q) {
        foreach ($q['opts'] ?? [] as $o) if ($o['id'] === $id) return $o['label'];
        return '';
    };
    if ($q['t'] === 'single') return $label($v);
    if ($q['t'] === 'multi') return implode('; ', array_map($label, (array)$v));
    return is_scalar($v) ? (string)$v : '';
}

/** The link to share: the server writes the preview of the invitation for chats and social networks (index.php). */
function share_link(string $eid): string
{
    return app_url() . '?i=' . $eid;
}

/** The link of one guest: the invitation with their answer, to change it. */
function guest_link(string $eid, string $token): string
{
    return share_link($eid) . '#/i/' . $eid . '/g/' . $token;
}
