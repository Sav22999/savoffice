<?php
/**
 * SavCalendar — other people: the guests of an event and the people a calendar is shared with.
 *
 * Guests (cal_guests): anyone with an email address, with or without an account. They get an invitation by email with
 * the event in it (a text/calendar part, method REQUEST: Gmail, Outlook, Apple Mail and Thunderbird show it with their
 * own buttons and put it in their calendar) and a link to the page where they answer (invite/<token>: yes, maybe, no and
 * a note). The organizer is the owner of the calendar: their answer goes to them by email, and the app shows it. A
 * change to the time, the place or the title reaches the guests as an update (SEQUENCE + 1); a guest taken away and an
 * event deleted reach them as a cancellation (method CANCEL).
 *
 * Shares (cal_shares): a calendar of one's own shared with a person by email, to see it (and comment on its events) or
 * also to change its events.
 * The person accepts with an account of SavCalendar (any account: the link of the email is the key, and it works once);
 * until then, and if they prefer, the same key is a private read-only link for any other calendar (feed/<token>.ics).
 */

declare(strict_types=1);

const MAX_GUESTS = 100;          // guests of one event
const MAX_SHARES = 50;           // people one calendar is shared with
const MAX_INVITES_DAY = 300;     // new guests and shares of one account in 24 hours (each one is an email)
const ANSWERS = ['needs-action', 'accepted', 'tentative', 'declined'];
// the permissions of a calendar, from the weakest: read only, comment (read only, and the comments), add only, write
const CAL_ROLES = ['view', 'comment', 'add', 'edit'];
const MAX_COMMENTS = 1000;       // comments (and replies) on one event
const MAX_LINKS = 50;            // single-use links of one calendar (the used and expired ones stay listed 30 days)

const PEOPLE_TEXT = [
    'en' => [
        'inv_subject' => 'Invitation: {title} · {when}', 'inv_title' => '{name} invited you',
        'upd_subject' => 'Updated: {title} · {when}', 'upd_title' => '{name} changed the event',
        'can_subject' => 'Cancelled: {title} · {when}', 'can_title' => '{name} cancelled the event',
        'can_body' => 'This event no longer takes place, or you are no longer invited. Your calendar removes it by itself if you had added it.',
        'when' => 'When', 'where' => 'Where', 'repeats' => 'Repeats', 'who' => 'Guests', 'organizer' => 'Organizer',
        'going' => 'Are you going?', 'yes' => 'Yes', 'maybe' => 'Maybe', 'no' => 'No', 'answer_page' => 'Answer or add a note',
        'inv_foot' => 'You received this email because {email} invited you with SavCalendar. Replying to it writes to them.',
        'ans_subject' => '{guest}: {answer} · {title}', 'ans_title' => 'An answer to your invitation',
        'ans_body' => '{guest} answered “{answer}” to “{title}”.', 'ans_note' => 'Their note: {note}', 'ans_button' => 'Open the calendar',
        'a_accepted' => 'yes', 'a_tentative' => 'maybe', 'a_declined' => 'no',
        'sh_subject' => '{name} shared the calendar “{cal}” with you', 'sh_title' => 'A calendar for you',
        'sh_view' => '{name} shared their calendar “{cal}” with you: you can see its events.',
        'sh_edit' => '{name} shared their calendar “{cal}” with you: you can see its events and change them.',
        'sh_add' => '{name} shared their calendar “{cal}” with you: you can see its events and add new ones.',
        'sh_comment' => '{name} shared their calendar “{cal}” with you: you can see its events and comment on them.',
        'sh_button' => 'Add it to SavCalendar', 'sh_account' => 'With a free account of SavCalendar (or of SavOffice) the calendar appears next to yours, and stays up to date.',
        'sh_feed' => 'Prefer another calendar (Google, Outlook, Apple…)? Subscribe to this private link, read-only: {url}',
        'sh_foot' => 'You received this email because {email} shared a calendar with you with SavCalendar. Replying to it writes to them.',
        'days' => ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
        'months' => ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
        'all_day' => 'all day',
        'every' => ['DAILY' => 'every day', 'WEEKLY' => 'every week', 'MONTHLY' => 'every month', 'YEARLY' => 'every year'],
        'every_n' => ['DAILY' => 'every {n} days', 'WEEKLY' => 'every {n} weeks', 'MONTHLY' => 'every {n} months', 'YEARLY' => 'every {n} years'],
        'on' => 'on {d}', 'until' => 'until {d}', 'times' => '{n} times', 'and' => 'and',
        'cm_subject' => '{by} commented on “{title}”', 'cm_title' => 'A new comment',
        'cm_body' => '{by} wrote a comment on the event “{title}” of the calendar “{cal}”:', 'cm_button' => 'Open the comments',
    ],
    'it' => [
        'inv_subject' => 'Invito: {title} · {when}', 'inv_title' => '{name} ti ha invitato',
        'upd_subject' => 'Modificato: {title} · {when}', 'upd_title' => '{name} ha cambiato l’evento',
        'can_subject' => 'Annullato: {title} · {when}', 'can_title' => '{name} ha annullato l’evento',
        'can_body' => 'Questo evento non si tiene più, oppure non sei più tra gli invitati. Se l’avevi aggiunto, il tuo calendario lo toglie da solo.',
        'when' => 'Quando', 'where' => 'Dove', 'repeats' => 'Si ripete', 'who' => 'Invitati', 'organizer' => 'Organizza',
        'going' => 'Ci sarai?', 'yes' => 'Sì', 'maybe' => 'Forse', 'no' => 'No', 'answer_page' => 'Rispondi o aggiungi una nota',
        'inv_foot' => 'Hai ricevuto questa email perché {email} ti ha invitato con SavCalendar. Se rispondi, scrivi a questa persona.',
        'ans_subject' => '{guest}: {answer} · {title}', 'ans_title' => 'Una risposta al tuo invito',
        'ans_body' => '{guest} ha risposto «{answer}» a «{title}».', 'ans_note' => 'La sua nota: {note}', 'ans_button' => 'Apri il calendario',
        'a_accepted' => 'sì', 'a_tentative' => 'forse', 'a_declined' => 'no',
        'sh_subject' => '{name} ha condiviso con te il calendario «{cal}»', 'sh_title' => 'Un calendario per te',
        'sh_view' => '{name} ha condiviso con te il calendario «{cal}»: puoi vederne gli eventi.',
        'sh_edit' => '{name} ha condiviso con te il calendario «{cal}»: puoi vederne gli eventi e cambiarli.',
        'sh_add' => '{name} ha condiviso con te il calendario «{cal}»: puoi vederne gli eventi e aggiungerne di nuovi.',
        'sh_comment' => '{name} ha condiviso con te il calendario «{cal}»: puoi vederne gli eventi e commentarli.',
        'sh_button' => 'Aggiungilo a SavCalendar', 'sh_account' => 'Con un account gratuito di SavCalendar (o di SavOffice) il calendario compare accanto ai tuoi, sempre aggiornato.',
        'sh_feed' => 'Preferisci un altro calendario (Google, Outlook, Apple…)? Iscriviti a questo link privato, in sola lettura: {url}',
        'sh_foot' => 'Hai ricevuto questa email perché {email} ha condiviso con te un calendario con SavCalendar. Se rispondi, scrivi a questa persona.',
        'days' => ['lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato', 'domenica'],
        'months' => ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'],
        'all_day' => 'tutto il giorno',
        'every' => ['DAILY' => 'ogni giorno', 'WEEKLY' => 'ogni settimana', 'MONTHLY' => 'ogni mese', 'YEARLY' => 'ogni anno'],
        'every_n' => ['DAILY' => 'ogni {n} giorni', 'WEEKLY' => 'ogni {n} settimane', 'MONTHLY' => 'ogni {n} mesi', 'YEARLY' => 'ogni {n} anni'],
        'on' => 'di {d}', 'until' => 'fino al {d}', 'times' => '{n} volte', 'and' => 'e',
        'cm_subject' => '{by} ha commentato «{title}»', 'cm_title' => 'Un nuovo commento',
        'cm_body' => '{by} ha scritto un commento sull’evento «{title}» del calendario «{cal}»:', 'cm_button' => 'Apri i commenti',
    ],
];

function people_t(string $lang): array
{
    return PEOPLE_TEXT[$lang] ?? PEOPLE_TEXT['en'];
}

function new_token(): string
{
    return bin2hex(random_bytes(16));
}

/** A valid address in lower case, or ''. */
function clean_email($v): string
{
    $v = is_string($v) ? strtolower(trim($v)) : '';
    return strlen($v) <= 190 && filter_var($v, FILTER_VALIDATE_EMAIL) ? $v : '';
}

/** The owner of a calendar (the organizer of its events): id, email, name, ui_lang. */
function owner_of(array $cal): array
{
    return q('SELECT id, email, name, ui_lang FROM ' . t('users') . ' WHERE id = ?', [$cal['user_id']])->fetch() ?: ['id' => 0, 'email' => '', 'name' => '', 'ui_lang' => 'en'];
}

/** A "Reply-To:" header for an address with a name (encoded, never two lines). */
function reply_to(string $email, string $name): string
{
    $email = str_replace(["\r", "\n", '<', '>'], '', $email);
    $name = trim(str_replace(["\r", "\n", '"'], '', $name));
    return 'Reply-To: ' . ($name === '' ? $email : '=?UTF-8?B?' . base64_encode($name) . '?= <' . $email . '>');
}

/** How many emails to other people an account sent in the last 24 hours (new guests and shares). */
function invites_today(int $uid): int
{
    $since = gmdate('Y-m-d H:i:s', time() - 86400);
    return (int)q('SELECT COUNT(*) FROM ' . t('cal_guests') . ' g JOIN ' . t('cal_calendars') . ' c ON c.id = g.calendar_id WHERE c.user_id = ? AND g.invited_at > ?', [$uid, $since])->fetchColumn()
        + (int)q('SELECT COUNT(*) FROM ' . t('cal_shares') . ' s JOIN ' . t('cal_calendars') . ' c ON c.id = s.calendar_id WHERE c.user_id = ? AND s.invited_at > ?', [$uid, $since])->fetchColumn();
}

// ------------------------------------------------------------------ what an event is, in words (for the emails)

/** "Tuesday 8 December 2026, 09:00–10:00 (Europe/Rome)" for the first row of a series. */
function when_words(array $e, string $lang): string
{
    $T = people_t($lang);
    $tz = new DateTimeZone($e['tz'] ?: 'UTC');
    $day = function (DateTimeImmutable $d) use ($T, $lang): string {
        $wd = $T['days'][(int)$d->format('N') - 1];
        $m = $T['months'][(int)$d->format('n') - 1];
        return $lang === 'it' ? "$wd " . $d->format('j') . " $m " . $d->format('Y') : "$wd " . $d->format('j') . " $m " . $d->format('Y');
    };
    if ($e['all_day']) {
        $a = new DateTimeImmutable($e['starts_at'], new DateTimeZone('UTC'));
        $b = (new DateTimeImmutable($e['ends_at'], new DateTimeZone('UTC')))->modify('-1 day');
        return $b > $a ? $day($a) . ' – ' . $day($b) : $day($a) . ', ' . $T['all_day'];
    }
    $a = (new DateTimeImmutable($e['starts_at'], new DateTimeZone('UTC')))->setTimezone($tz);
    $b = (new DateTimeImmutable($e['ends_at'], new DateTimeZone('UTC')))->setTimezone($tz);
    $zone = ' (' . str_replace('_', ' ', $e['tz'] ?: 'UTC') . ')';
    if ($a->format('Y-m-d') === $b->format('Y-m-d')) return $day($a) . ', ' . $a->format('H:i') . ($b > $a ? '–' . $b->format('H:i') : '') . $zone;
    return $day($a) . ' ' . $a->format('H:i') . ' – ' . $day($b) . ' ' . $b->format('H:i') . $zone;
}

/** A repetition in words: "every week on Monday and Thursday, until 31 March 2027" (the rest of RFC 5545 is left out). */
function rrule_words(string $rrule, string $lang): string
{
    $T = people_t($lang);
    $r = [];
    foreach (explode(';', strtoupper($rrule)) as $p) { [$k, $v] = array_pad(explode('=', $p, 2), 2, ''); $r[$k] = $v; }
    $f = $r['FREQ'] ?? '';
    if (!isset($T['every'][$f])) return '';
    $n = max(1, (int)($r['INTERVAL'] ?? 1));
    $out = $n > 1 ? fill($T['every_n'][$f], ['n' => $n]) : $T['every'][$f];
    if ($f === 'WEEKLY' && !empty($r['BYDAY'])) {
        $idx = ['MO' => 0, 'TU' => 1, 'WE' => 2, 'TH' => 3, 'FR' => 4, 'SA' => 5, 'SU' => 6];
        $days = array_values(array_filter(array_map(fn($d) => isset($idx[substr($d, -2)]) ? $T['days'][$idx[substr($d, -2)]] : null, explode(',', $r['BYDAY']))));
        if ($days) $out .= ' ' . fill($T['on'], ['d' => count($days) > 1 ? implode(', ', array_slice($days, 0, -1)) . ' ' . $T['and'] . ' ' . end($days) : $days[0]]);
    }
    if (!empty($r['UNTIL']) && preg_match('/^(\d{4})(\d{2})(\d{2})/', $r['UNTIL'], $m)) $out .= ', ' . fill($T['until'], ['d' => (int)$m[3] . ' ' . $T['months'][(int)$m[2] - 1] . ' ' . $m[1]]);
    elseif (!empty($r['COUNT'])) $out .= ', ' . fill($T['times'], ['n' => (int)$r['COUNT']]);
    return $out;
}

/** The rows of an event: the series (or the single event) first, then its changed occurrences. */
function series_rows(int $calId, string $uid): array
{
    $rows = q('SELECT * FROM ' . t('cal_events') . ' WHERE calendar_id = ? AND uid = ? ORDER BY recur_id IS NOT NULL, recur_id', [$calId, $uid])->fetchAll();
    foreach ($rows as &$r) $r['exdates'] = json_decode((string)($r['exdates'] ?? '[]'), true) ?: [];
    return $rows;
}

/** What the guests are told about: when it changes, they get an update. */
function series_print(array $rows): string
{
    return md5(json_out(array_map(fn($r) => [$r['recur_id'], $r['title'], $r['place'], $r['url'], $r['all_day'], $r['starts_at'], $r['ends_at'], $r['tz'], $r['rrule'], $r['exdates'], $r['status']], $rows)));
}

/** Only the times: when they change, the answers are asked again. */
function series_times(array $rows): string
{
    return md5(json_out(array_map(fn($r) => [$r['recur_id'], $r['all_day'], $r['starts_at'], $r['ends_at'], $r['rrule'], $r['exdates']], $rows)));
}

// ------------------------------------------------------------------ guests

function guests_of(int $calId, string $uid): array
{
    return q('SELECT * FROM ' . t('cal_guests') . ' WHERE calendar_id = ? AND uid = ? ORDER BY id', [$calId, $uid])->fetchAll();
}

function out_guest(array $g): array
{
    return ['email' => $g['email'], 'name' => $g['name'], 'status' => $g['status'], 'note' => $g['comment'] !== '' ? $g['comment'] : null, 'answered' => iso($g['responded_at'])];
}

/** The guests of many events at once: [calendar_id . ' ' . uid => [guest…]] (for the list of events). */
function guests_by_event(array $calIds): array
{
    if (!$calIds) return [];
    $out = [];
    foreach (q('SELECT * FROM ' . t('cal_guests') . ' WHERE calendar_id IN (' . implode(',', array_map('intval', $calIds)) . ') ORDER BY id LIMIT 50000')->fetchAll() as $g) $out[$g['calendar_id'] . ' ' . $g['uid']][] = out_guest($g);
    return $out;
}

/**
 * The list the app (or a device) sends: [{email, name}] or addresses, without the organizer, without doubles.
 * Null when nothing was sent (the guests stay as they are).
 */
function clean_guests($list, string $organizer): ?array
{
    if ($list === null) return null;
    $out = [];
    foreach ((array)$list as $g) {
        $email = clean_email(is_array($g) ? ($g['email'] ?? '') : $g);
        if ($email === '' || $email === strtolower($organizer) || isset($out[$email])) continue;
        $out[$email] = ['email' => $email, 'name' => is_array($g) ? mb_substr(trim(preg_replace('/[\x00-\x1F\x7F]/u', '', (string)($g['name'] ?? '')) ?? ''), 0, 120) : ''];
    }
    if (count($out) > MAX_GUESTS) fail('too_many_guests', 422);
    return $out;
}

/**
 * The guests of an event become $wanted (null: the same as now), and everyone is told what concerns them:
 * new guests an invitation, guests taken away a cancellation, the others an update when the event changed ($before:
 * the rows of the event before the change, [] for a new one). Returns the guests now.
 * Beyond the invitations an account may send in a day: an error ($strict), or the new guests that fit (a device).
 */
function set_guests(array $cal, string $uid, ?array $wanted, array $before, bool $strict = true): array
{
    $now = guests_of((int)$cal['id'], $uid);
    $have = [];
    foreach ($now as $g) $have[$g['email']] = $g;
    if ($wanted === null) $wanted = array_map(fn($g) => ['email' => $g['email'], 'name' => $g['name']], $have);
    $added = array_diff_key($wanted, $have);
    $gone = array_diff_key($have, $wanted);
    if (!$added && !$gone && !$have) return [];
    $owner = owner_of($cal);
    $left = MAX_INVITES_DAY - invites_today((int)$owner['id']);
    if (count($added) > $left) {
        if ($strict) fail('too_many_invites', 429);
        $skip = array_slice(array_keys($added), max(0, $left));
        foreach ($skip as $k) unset($added[$k], $wanted[$k]);
    }
    $rows = series_rows((int)$cal['id'], $uid);
    $changed = $before && $rows && series_print($before) !== series_print($rows);
    // a change the guests are told about, or guests taken away: the version of the event goes up
    if (($changed && count($have) > count($gone)) || $gone) {
        q('UPDATE ' . t('cal_events') . ' SET sequence = sequence + 1 WHERE calendar_id = ? AND uid = ?', [$cal['id'], $uid]);
        $rows = series_rows((int)$cal['id'], $uid);
    }
    // the ones taken away: a cancellation (with the event as it was, so their calendar finds it)
    if ($gone) {
        $cancel = $rows ?: $before;
        foreach ($gone as $g) invite_mail($cal, $owner, $cancel, [$g], 'cancel', $g);
        q('DELETE FROM ' . t('cal_guests') . ' WHERE calendar_id = ? AND uid = ? AND email IN (' . implode(',', array_fill(0, count($gone), '?')) . ')', array_merge([$cal['id'], $uid], array_keys($gone)));
    }
    if ($changed && $before && series_times($before) !== series_times($rows)) {
        // new times: the answers are asked again
        q('UPDATE ' . t('cal_guests') . " SET status = 'needs-action', responded_at = NULL WHERE calendar_id = ? AND uid = ?", [$cal['id'], $uid]);
    }
    foreach ($wanted as $email => $w) {
        if (isset($added[$email])) q('INSERT INTO ' . t('cal_guests') . ' (calendar_id, uid, email, name, token, invited_at) VALUES (?,?,?,?,?,?)', [$cal['id'], $uid, $email, $w['name'], new_token(), now_utc()]);
        elseif ($w['name'] !== '' && $w['name'] !== $have[$email]['name']) q('UPDATE ' . t('cal_guests') . ' SET name = ? WHERE id = ?', [$w['name'], $have[$email]['id']]);
    }
    $all = guests_of((int)$cal['id'], $uid);
    // what CalDAV shows changed (its attendees): the event is touched, so its ETag changes and the devices read it again
    if ($added || $gone || $changed) touch_event((int)$cal['id'], $uid);
    if ($rows) {
        foreach ($all as $g) {
            if (isset($added[$g['email']])) invite_mail($cal, $owner, $rows, $all, 'new', $g);
            elseif ($changed) invite_mail($cal, $owner, $rows, $all, 'update', $g);
        }
    }
    return $all;
}

function touch_event(int $calId, string $uid): void
{
    q('UPDATE ' . t('cal_events') . ' SET updated_at = ? WHERE calendar_id = ? AND uid = ?', [now_utc(), $calId, $uid]);
}

/** The whole event is gone: every guest gets a cancellation. $rows: the event before it was deleted. */
function cancel_guests(array $cal, string $uid, array $rows): void
{
    $all = guests_of((int)$cal['id'], $uid);
    if (!$all || !$rows) return;
    foreach ($rows as &$r) $r['sequence'] = (int)$r['sequence'] + 1;
    $owner = owner_of($cal);
    foreach ($all as $g) invite_mail($cal, $owner, $rows, [$g], 'cancel', $g);
    q('DELETE FROM ' . t('cal_guests') . ' WHERE calendar_id = ? AND uid = ?', [$cal['id'], $uid]);
}

/** The event as an invitation for the calendars of the guests (REQUEST) or its cancellation (CANCEL). */
function invite_ics(array $owner, array $rows, array $guests, string $method): string
{
    return ics_write('', 'UTC', $rows, true, ['method' => $method, 'organizer' => [$owner['email'], $owner['name']], 'guests' => array_map(fn($g) => [$g['email'], $g['name'], $g['status']], $guests)]);
}

/** One email to one guest: 'new', 'update' or 'cancel'. */
function invite_mail(array $cal, array $owner, array $rows, array $guests, string $kind, array $g): void
{
    // what the administrators suspended reaches nobody by email (the owner keeps it, and reads why)
    if (cal_suspension('calendar', (int)$cal['id']) || ($rows && cal_event_suspended((int)$cal['id'], (string)$rows[0]['uid']))) return;
    $lang = $owner['ui_lang'] === 'it' ? 'it' : 'en';
    $T = people_t($lang);
    $e = $rows[0];
    $title = $e['title'] !== '' ? $e['title'] : '—';
    $when = when_words($e, $lang);
    $vars = ['title' => $title, 'when' => $when, 'name' => $owner['name'] ?: $owner['email'], 'email' => $owner['email']];
    $k = ['new' => 'inv', 'update' => 'upd', 'cancel' => 'can'][$kind];
    $page = app_url() . 'invite/' . $g['token'];
    $row = fn(string $label, string $value) => '<tr><td style="padding:4px 14px 4px 0;color:#79595A;vertical-align:top;white-space:nowrap">' . e($label) . '</td><td style="padding:4px 0">' . nl2br(e($value)) . '</td></tr>';
    $facts = $row($T['when'], $when) . ($e['place'] !== '' ? $row($T['where'], $e['place']) : '') . ($e['rrule'] !== '' ? $row($T['repeats'], rrule_words($e['rrule'], $lang) ?: $e['rrule']) : '')
        . $row($T['organizer'], trim(($owner['name'] ?: '') . ' <' . $owner['email'] . '>'))
        . ($kind !== 'cancel' && count($guests) > 1 ? $row($T['who'], implode("\n", array_map(fn($x) => $x['name'] !== '' ? $x['name'] : $x['email'], array_slice($guests, 0, 20))) . (count($guests) > 20 ? "\n…" : '')) : '');
    $blocks = ['<p style="margin:0 0 6px;font-size:18px;font-weight:700">' . e($title) . '</p>', '<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 16px;font-size:14px">' . $facts . '</table>'];
    if ($e['descr'] !== null && trim((string)$e['descr']) !== '' && $kind !== 'cancel') $blocks[] = p_html(mb_substr((string)$e['descr'], 0, 2000), 'margin:0 0 16px;color:#4a3533');
    $text = [$title, $T['when'] . ': ' . $when];
    if ($e['place'] !== '') $text[] = $T['where'] . ': ' . $e['place'];
    if ($kind === 'cancel') {
        $blocks[] = p_html($T['can_body']);
        $text[] = '';
        $text[] = $T['can_body'];
    } else {
        $btn = fn(string $a, string $label, string $color) => '<td style="padding:0 8px 8px 0">' . mail_button($page . '?a=' . $a, $label, $color) . '</td>';
        $blocks[] = '<p style="margin:0 0 10px;font-weight:700">' . e($T['going']) . '</p><table role="presentation" cellpadding="0" cellspacing="0"><tr>'
            . $btn('yes', $T['yes'], '#0e7b58') . $btn('maybe', $T['maybe'], '#a16207') . $btn('no', $T['no'], '#4a5875') . '</tr></table>'
            . '<p style="margin:8px 0 0;font-size:13px"><a href="' . e($page) . '" style="color:#C93A2F">' . e($T['answer_page']) . '</a></p>';
        $text[] = '';
        $text[] = $T['going'] . ' ' . $page;
    }
    $ics = invite_ics($owner, $rows, $guests, $kind === 'cancel' ? 'CANCEL' : 'REQUEST');
    queue_mail($g['email'], $g['name'], fill($T[$k . '_subject'], $vars), mail_layout($lang, fill($T[$k . '_title'], $vars), $blocks, fill($T['inv_foot'], $vars)), implode("\n", $text),
        ['headers' => [reply_to($owner['email'], $owner['name'])], 'ical' => ['method' => $kind === 'cancel' ? 'CANCEL' : 'REQUEST', 'body' => $ics]]);
}

/** A guest answered on the page of the invitation: the organizer is told (by email; the app shows it too). */
function answer_mail(array $cal, array $g, string $title, string $answer, string $note): void
{
    $owner = owner_of($cal);
    $lang = $owner['ui_lang'] === 'it' ? 'it' : 'en';
    $T = people_t($lang);
    $vars = ['guest' => $g['name'] !== '' ? $g['name'] : $g['email'], 'answer' => $T['a_' . $answer], 'title' => $title !== '' ? $title : '—', 'note' => $note];
    send_notice($owner['email'], $owner['name'], $lang, fill($T['ans_subject'], $vars), $T['ans_title'], [fill($T['ans_body'], $vars), $note !== '' ? fill($T['ans_note'], $vars) : ''], app_url(), $T['ans_button']);
}

// ------------------------------------------------------------------ shared calendars

/** The calendars shared with an account and accepted: rows of cal_calendars with the share (role, visible, color, owner). */
function shared_with(int $uid): array
{
    // writing for a time: once write_until is past, who could add or change events only reads (share_role 'view').
    // Comment is Read only for everything but the comments (the app, CalDAV, the feeds): share_role 'view', share_given 'comment'
    $rows = q('SELECT c.*, s.id share_id, IF(s.role = \'comment\' OR (s.write_until IS NOT NULL AND s.write_until <= UTC_TIMESTAMP()), \'view\', s.role) share_role, s.role share_given, s.write_until share_until,
            s.visible share_visible, s.color share_color, s.user_id viewer_id, u.name owner_name, u.email owner_email
        FROM ' . t('cal_shares') . ' s JOIN ' . t('cal_calendars') . ' c ON c.id = s.calendar_id JOIN ' . t('users') . " u ON u.id = c.user_id
        WHERE s.user_id = ? AND s.accepted_at IS NOT NULL AND c.kind = 'local' AND u.status = 'active' ORDER BY c.name, c.id", [$uid])->fetchAll();
    // a calendar the administrators suspended: only its owner (and the masters) see it
    $off = $rows ? mod_suspended_ids('calendar', array_column($rows, 'id')) : [];
    return $off ? array_values(array_filter($rows, fn($c) => !in_array((int)$c['id'], $off, true))) : $rows;
}

/** Every calendar an account sees: its own ones, then the ones shared with it. */
function calendars_seen(int $uid): array
{
    return array_merge(calendars_of($uid), shared_with($uid));
}

/**
 * A calendar of one's own or shared with the account, with what the account may do in it ('access': owner, edit, add,
 * view; a subscription is 'view'; Comment is 'view', see cal_comment_role). Null when it cannot see it.
 */
function calendar_access(array $u, $cid): ?array
{
    $cid = valid_code($cid);
    if ($cid === '') return null;
    $c = calendar_of($u, $cid);
    if ($c) return $c + ['access' => $c['kind'] === 'local' ? 'owner' : 'view'];
    foreach (shared_with((int)$u['id']) as $s) if ($s['cid'] === $cid) return $s + ['access' => $s['share_role']];
    return null;
}

/** Does this permission add or change events (then it may have an end of the writing, write_until)? */
function cal_writes(string $role): bool
{
    return $role === 'add' || $role === 'edit';
}

/** The people a calendar is shared with, for its owner. */
function shares_of(int $calId): array
{
    // ends: the end of the share; after them, who waits for the start of theirs (plan)
    // until: the end of the writing (ended: past, the person now only reads)
    $out = array_map(fn($s) => ['id' => (int)$s['id'], 'email' => $s['email'], 'name' => $s['uname'] ?? null, 'role' => $s['role'], 'accepted' => iso($s['accepted_at']), 'invited' => iso($s['invited_at']), 'ends' => iso($s['ends_at']),
        'until' => iso($s['write_until']), 'ended' => $s['write_until'] !== null && $s['write_until'] <= now_utc()],
        q('SELECT s.*, u.name uname FROM ' . t('cal_shares') . ' s LEFT JOIN ' . t('users') . ' u ON u.id = s.user_id WHERE s.calendar_id = ? ORDER BY s.id', [$calId])->fetchAll());
    foreach (share_plans_of(t('cal_share_plans'), (string)$calId) as $p) {
        $out[] = ['id' => $p['id'], 'plan' => true, 'scheduled' => !$p['ended'], 'expired' => $p['ended'] !== null, 'email' => $p['email'], 'name' => q('SELECT name FROM ' . t('users') . ' WHERE email = ?', [$p['email']])->fetchColumn() ?: null,
            'role' => $p['role'], 'accepted' => null, 'invited' => null, 'starts' => $p['starts'], 'ends' => $p['ends'], 'notify' => $p['notify'], 'until' => iso($p['extra']['until'] ?? null)];
    }
    return $out;
}

// ------------------------------------------------------------------ sharing on a schedule (../../identity/share-plans.php)

require_once dirname(__DIR__, 2) . '/identity/share-plans.php';

/**
 * A calendar shared with a person now: the sharing of the window, and the start of a share on a schedule. An address
 * already there takes the new right and end; a new one gets the invitation to accept (by email when $notify, otherwise
 * it waits in their SavCalendar). $ends: the end of the share (then it goes, link and feed too).
 */
function grant_cal_share(array $c, string $email, string $role, ?string $ends, bool $notify, ?string $until = null): void
{
    $have = q('SELECT * FROM ' . t('cal_shares') . ' WHERE calendar_id = ? AND email = ?', [$c['id'], $email])->fetch();
    if ($have) q('UPDATE ' . t('cal_shares') . ' SET role = ?, ends_at = ?, write_until = ? WHERE id = ?', [$role, $ends, cal_writes($role) ? $until : null, $have['id']]);
    else {
        $token = new_token();
        q('INSERT INTO ' . t('cal_shares') . ' (calendar_id, email, role, write_until, token, invited_at, ends_at) VALUES (?,?,?,?,?,?,?)', [$c['id'], $email, $role, cal_writes($role) ? $until : null, $token, now_utc(), $ends]);
        if ($notify) share_mail($c, owner_of($c), ['email' => $email, 'role' => $role, 'token' => $token, 'ends' => $ends]);
    }
    share_plan_drop_email(t('cal_share_plans'), (string)$c['id'], $email);
}

/** The plan of a person whose start has come: the share, as if made now (nothing when the calendar is gone). */
function grant_cal_planned(array $p): void
{
    $c = q('SELECT * FROM ' . t('cal_calendars') . ' WHERE id = ?', [(int)$p['item']])->fetch();
    if (!$c || $c['kind'] !== 'local') return;
    $o = q('SELECT status, email FROM ' . t('users') . ' WHERE id = ?', [$c['user_id']])->fetch();
    if (!$o || $o['status'] !== 'active' || strtolower((string)$o['email']) === $p['email']) return;
    $until = !empty($p['extra']['until']) ? (string)$p['extra']['until'] : null;
    $role = in_array($p['role'], CAL_ROLES, true) ? $p['role'] : 'view';
    if ($until !== null && $until <= now_utc()) [$role, $until] = ['view', null]; // the writing ended before the access started
    grant_cal_share($c, $p['email'], $role, $p['ends'], $p['notify'], $until);
}

/** What has come of the sharing on a schedule: at the start of every request (API, CalDAV, feeds) and from cron. */
function share_tick(): array
{
    // who reaches the end of their share is kept as «Expired» (the owner sees them, can give it back or take them off)
    return share_plans_tick(t('cal_share_plans'), t('cal_shares'), 'grant_cal_planned', null,
        fn(array $r) => ['item' => (string)$r['calendar_id'], 'email' => (string)$r['email'], 'role' => (string)$r['role']]);
}

function share_mail(array $cal, array $owner, array $s): void
{
    $lang = $owner['ui_lang'] === 'it' ? 'it' : 'en';
    $T = people_t($lang);
    $vars = ['name' => $owner['name'] ?: $owner['email'], 'email' => $owner['email'], 'cal' => $cal['name'], 'url' => feed_url($s['token'])];
    $url = app_url() . '#/share/' . $s['token'];
    $paras = array_values(array_filter([fill($T[['edit' => 'sh_edit', 'add' => 'sh_add', 'comment' => 'sh_comment'][$s['role']] ?? 'sh_view'], $vars), share_ends_line($s['ends'] ?? null, $lang), $T['sh_account']]));
    $blocks = array_map(fn($p) => p_html($p), $paras);
    $blocks[] = '<div style="padding:6px 0 16px">' . mail_button($url, $T['sh_button']) . '</div>';
    $blocks[] = p_html(fill($T['sh_feed'], $vars), 'margin:0;font-size:13px;color:#79595A;word-break:break-all');
    queue_mail($s['email'], '', fill($T['sh_subject'], $vars), mail_layout($lang, $T['sh_title'], $blocks, fill($T['sh_foot'], $vars)),
        implode("\n\n", array_merge($paras, [$url, fill($T['sh_feed'], $vars)])), ['headers' => [reply_to($owner['email'], $owner['name'])]]);
}

// ------------------------------------------------------------------ comments (as in SavPresentations, SavNotebooks)
// On an event of a calendar shared with somebody (anchor: the eid of the event row, a series with all its occurrences).
// Who sees the calendar reads them; the owner, Write, Add only and Comment add them and answer; their writer edits them;
// the writer of a thread and Write resolve it; the writer and the owner delete them. Never on subscriptions.

const CM_RANK = ['viewer' => 0, 'commenter' => 1, 'editor' => 2, 'owner' => 3];

/**
 * What an account does with the comments of a calendar it sees (a row of calendar_access): owner, editor (Write),
 * commenter (Comment, Add only), viewer (Read only, a writing that ended). Null: no comments there (a subscription, or a
 * calendar of one's own shared with nobody).
 */
function cal_comment_role(array $c): ?string
{
    if ($c['kind'] !== 'local') return null;
    if (($c['access'] ?? '') === 'owner') return cal_is_shared((int)$c['id']) ? 'owner' : null;
    if (!isset($c['share_role'])) return null;
    if ($c['share_role'] === 'edit') return 'editor';
    if ($c['share_role'] === 'add' || ($c['share_given'] ?? '') === 'comment') return 'commenter';
    return 'viewer';
}

/** Whether a calendar is shared with somebody (people, invited or accepted): only then its events have comments. */
function cal_is_shared(int $calId): bool
{
    static $memo = [];
    return $memo[$calId] ??= (bool)q('SELECT 1 FROM ' . t('cal_shares') . ' WHERE calendar_id = ? LIMIT 1', [$calId])->fetchColumn();
}

/** The comments on an event of a calendar, oldest first, for its window. */
function cal_comments(int $calId, string $anchor): array
{
    $st = q('SELECT c.*, u.name, u.email FROM ' . t('cal_comments') . ' c JOIN ' . t('users') . ' u ON u.id = c.user_id WHERE c.calendar_id = ? AND c.anchor = ? ORDER BY c.id LIMIT ' . MAX_COMMENTS, [$calId, $anchor]);
    return array_map(fn($c) => ['id' => (int)$c['id'], 'parent' => $c['parent_id'] ? (int)$c['parent_id'] : null, 'user' => (int)$c['user_id'], 'name' => $c['name'] !== '' ? $c['name'] : $c['email'],
        'hue' => ((int)$c['user_id'] * 137) % 360, 'a' => $c['anchor'], 'body' => $c['body'], 'resolved' => $c['resolved_at'] !== null, 'edited' => $c['edited_at'] !== null, 'at' => iso($c['created_at'])], $st->fetchAll());
}

/** A mark of the comments of some calendars that changes with every new, changed, resolved or deleted one: [calendar_id => mark]. */
function cal_comments_stamps(array $calIds): array
{
    if (!$calIds) return [];
    $out = [];
    foreach (q('SELECT calendar_id, COUNT(*), COALESCE(MAX(id), 0), COUNT(resolved_at), COALESCE(SUM(CRC32(body)), 0), COUNT(edited_at) FROM ' . t('cal_comments')
        . ' WHERE calendar_id IN (' . implode(',', array_map('intval', $calIds)) . ') GROUP BY calendar_id')->fetchAll(PDO::FETCH_NUM) as $r) $out[(int)array_shift($r)] = implode('.', $r);
    return $out;
}

/** How many threads are open on each event of some calendars: [calendar_id . ' ' . anchor => n] (the mark on the events). */
function cal_comments_open(array $calIds): array
{
    if (!$calIds) return [];
    $out = [];
    foreach (q('SELECT calendar_id, anchor, COUNT(*) n FROM ' . t('cal_comments') . ' WHERE calendar_id IN (' . implode(',', array_map('intval', $calIds))
        . ") AND parent_id IS NULL AND resolved_at IS NULL AND anchor <> '' GROUP BY calendar_id, anchor")->fetchAll() as $r) $out[$r['calendar_id'] . ' ' . $r['anchor']] = (int)$r['n'];
    return $out;
}

/** The comments of the events that are no longer there (deleted, here or from a device) go with them. */
function cal_comments_prune(int $calId): void
{
    q('DELETE c FROM ' . t('cal_comments') . ' c LEFT JOIN ' . t('cal_events') . ' e ON e.calendar_id = c.calendar_id AND e.eid = c.anchor WHERE c.calendar_id = ? AND e.id IS NULL', [$calId]);
}

/** The text of a comment: up to 2000 characters, its lines kept. */
function cal_comment_text(array $src): string
{
    $v = is_string($src['body'] ?? null) ? str_replace(["\r\n", "\r"], "\n", $src['body']) : '';
    $v = trim(preg_replace('/[\x00-\x09\x0B-\x1F\x7F]/u', '', $v) ?? '');
    return mb_substr(preg_replace("/\n{3,}/", "\n\n", $v), 0, 2000);
}

/** A new comment: an email to the owner of the calendar and, for a reply, to who started the thread (unless they turned it off). */
function cal_comment_mail(array $c, array $by, array $event, string $text, int $starter): void
{
    foreach (array_unique([(int)$c['user_id'], $starter]) as $to) {
        if (!$to || $to === (int)$by['id']) continue;
        $row = q('SELECT * FROM ' . t('users') . ' WHERE id = ?', [$to])->fetch();
        if (!$row || $row['status'] !== 'active' || empty($row['email_verified_at'])) continue;
        $p = q('SELECT prefs FROM ' . t('cal_profiles') . ' WHERE user_id = ?', [$to])->fetchColumn();
        if (((json_decode((string)$p, true) ?: [])['mailComments'] ?? true) === false) continue;
        // who can no longer see the calendar is not told what is said in it
        if ($to !== (int)$c['user_id'] && !calendar_access(['id' => $to], $c['cid'])) continue;
        $lang = $row['ui_lang'] === 'it' ? 'it' : 'en';
        $T = people_t($lang);
        $v = ['by' => $by['name'] !== '' ? $by['name'] : $by['email'], 'title' => $event['title'] !== '' ? $event['title'] : '—', 'cal' => $c['name']];
        send_notice($row['email'], (string)$row['name'], $lang, fill($T['cm_subject'], $v), $T['cm_title'],
            [fill(mail_t($lang)['hello'], ['name' => $row['name']]), fill($T['cm_body'], $v), mb_substr($text, 0, 500)], app_url() . '#/event/' . $event['eid'], $T['cm_button']);
    }
}
