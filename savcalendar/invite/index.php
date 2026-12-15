<?php
/**
 * SavCalendar — the page of an invitation, for a guest with or without an account: what the event is, and their answer
 * (yes, maybe, no, with a note), which goes to the organizer. The key is in the link of the email.
 *   invite/<token>        the page (?a=yes|maybe|no: the button of the email, chosen but not sent yet: a mail filter that
 *                         opens the links must never answer for the guest, so the answer is sent only with POST)
 *   invite/<token>.ics    the event, to add it to any calendar by hand
 */

declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/include/maintenance-gate.php'; // SavOffice in maintenance: its page, before anything else

require __DIR__ . '/../lib/bootstrap.php';
require dirname(__DIR__, 2) . '/savschedules/lib/sched.php';
require __DIR__ . '/../lib/ics.php';
require __DIR__ . '/../lib/cal.php';

header('X-Robots-Tag: noindex, nofollow');
header('Referrer-Policy: no-referrer');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header("Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");

$lang = stripos((string)($_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? ''), 'it') === 0 ? 'it' : 'en';
const PAGE = [
    'en' => ['title' => 'Invitation', 'gone' => 'This invitation no longer exists', 'gone_t' => 'The event was cancelled, or you are no longer among the guests.',
        'organizer' => 'Organized by', 'when' => 'When', 'where' => 'Where', 'repeats' => 'Repeats', 'guests' => 'Guests', 'going' => 'Are you going?',
        'yes' => 'Yes', 'maybe' => 'Maybe', 'no' => 'No', 'note' => 'A note for the organizer (optional)', 'send' => 'Send my answer',
        'saved' => 'Your answer was sent to {name}. You can change it here whenever you like.', 'yours' => 'Your answer: {a}',
        'add' => 'Add to my calendar (.ics)', 'made' => 'Made with SavCalendar', 'cancelled' => 'This event was cancelled.',
        's_accepted' => 'yes', 's_tentative' => 'maybe', 's_declined' => 'no', 's_needs-action' => 'no answer yet', 'you' => 'you'],
    'it' => ['title' => 'Invito', 'gone' => 'Questo invito non esiste più', 'gone_t' => 'L’evento è stato annullato, oppure non sei più tra gli invitati.',
        'organizer' => 'Organizza', 'when' => 'Quando', 'where' => 'Dove', 'repeats' => 'Si ripete', 'guests' => 'Invitati', 'going' => 'Ci sarai?',
        'yes' => 'Sì', 'maybe' => 'Forse', 'no' => 'No', 'note' => 'Una nota per chi organizza (facoltativa)', 'send' => 'Invia la mia risposta',
        'saved' => 'La tua risposta è arrivata a {name}. Puoi cambiarla qui quando vuoi.', 'yours' => 'La tua risposta: {a}',
        'add' => 'Aggiungi al mio calendario (.ics)', 'made' => 'Creato con SavCalendar', 'cancelled' => 'Questo evento è stato annullato.',
        's_accepted' => 'sì', 's_tentative' => 'forse', 's_declined' => 'no', 's_needs-action' => 'non ha ancora risposto', 'you' => 'tu'],
];
$T = PAGE[$lang];

function page(string $lang, string $title, string $body, int $code = 200): void
{
    http_response_code($code);
    header('Content-Type: text/html; charset=utf-8');
    header('Cache-Control: no-store');
    $root = '../';
    $sav = '../../assets/sav/';
    echo '<!doctype html><html lang="' . $lang . '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
        . '<title>' . e($title) . ' · SavCalendar</title><meta name="robots" content="noindex"><meta name="theme-color" content="#c93a2f">'
        . '<link rel="icon" href="' . $root . 'icons/favicon.ico" sizes="32x32"><link rel="icon" href="' . $root . 'icons/favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="' . $sav . 'sav.css">'
        . '<style>body{margin:0;background:var(--sav-surface-2,#fbf1ef);font-family:var(--sav-font,system-ui,sans-serif);color:var(--sav-text,#2b1614)}'
        . 'main{max-width:34rem;margin:0 auto;padding:2rem 1rem 3rem}header{display:flex;align-items:center;gap:.6rem;margin:0 0 1.2rem;font-weight:800;font-size:1.15rem}'
        . 'header img{width:32px;height:32px;border-radius:8px}h1{font-size:1.5rem;line-height:1.25;margin:0 0 .3rem;letter-spacing:-.02em}'
        . '.facts{display:grid;grid-template-columns:auto 1fr;gap:.35rem 1rem;margin:1rem 0;font-size:.95rem}.facts dt{color:var(--sav-text-muted,#79595a)}.facts dd{margin:0;white-space:pre-line}'
        . '.descr{white-space:pre-line;margin:0 0 1rem;color:var(--sav-text-muted,#4a3533)}.answers{display:flex;flex-wrap:wrap;gap:.5rem;margin:.6rem 0 1rem}'
        . '.answers label{flex:1 1 6rem;display:flex;align-items:center;justify-content:center;gap:.4rem;padding:.7rem 1rem;border:2px solid var(--sav-border,#e8cfca);border-radius:999px;cursor:pointer;font-weight:700;background:var(--sav-surface,#fff)}'
        . '.answers input{position:absolute;opacity:0;pointer-events:none}.answers input:checked+label{border-color:var(--c);background:var(--c);color:#fff}.answers input:focus-visible+label{outline:3px solid var(--c);outline-offset:2px}'
        . 'textarea{width:100%;box-sizing:border-box;min-height:4.5rem;padding:.6rem .75rem;border-radius:12px;border:1px solid var(--sav-border,#e8cfca);font:inherit;resize:vertical;background:var(--sav-surface,#fff);color:inherit}'
        . '.note{display:block;font-size:.85rem;margin:0 0 .3rem;color:var(--sav-text-muted,#79595a)}.send{margin-top:1rem;width:100%;padding:.8rem 1rem;border:0;border-radius:999px;background:#c93a2f;color:#fff;font:inherit;font-weight:700;cursor:pointer}'
        . '.ok{padding:.75rem 1rem;border-radius:12px;background:#e3f3ec;color:#0b5e43;margin:0 0 1rem}.foot{margin-top:1.5rem;font-size:.85rem;color:var(--sav-text-muted,#79595a);display:flex;justify-content:space-between;gap:1rem;flex-wrap:wrap}'
        . '.foot a{color:#c93a2f}.card{background:var(--sav-surface,#fff);border:1px solid var(--sav-border,#f0d9d4);border-radius:18px;padding:1.4rem}.guests{margin:0;padding:0;list-style:none}.guests li{display:flex;justify-content:space-between;gap:1rem}.guests small{color:var(--sav-text-muted,#79595a)}'
        . '@media (prefers-color-scheme:dark){body{background:#1d1312;color:#f6e9e7}.card,textarea,.answers label{background:#2a1d1c;border-color:#4a3533}.ok{background:#123a2d;color:#bfeedd}.facts dt,.descr,.note,.foot,.guests small{color:#c9b1ad}}'
        . '</style></head><body><main><header><img src="' . $root . 'icons/icon-192.png" alt="">SavCalendar</header>' . $body . '</main></body></html>';
    exit;
}

if (!credentials()) page($lang, 'SavCalendar', '<p>Not installed</p>', 503);
$token = (string)($_GET['t'] ?? '');
$gone = fn() => page($lang, $T['gone'], '<div class="card"><h1>' . e($T['gone']) . '</h1><p>' . e($T['gone_t']) . '</p></div>', 404);
if (!preg_match('/^[a-f0-9]{32}$/', $token) || too_many_attempts('invite_miss', 30, 10)) $gone();
$g = q('SELECT g.*, c.user_id, c.name cal_name FROM ' . t('cal_guests') . ' g JOIN ' . t('cal_calendars') . ' c ON c.id = g.calendar_id WHERE g.token = ?', [$token])->fetch();
if (!$g) {
    record_attempt('invite_miss');
    $gone();
}
$cal = q('SELECT * FROM ' . t('cal_calendars') . ' WHERE id = ?', [$g['calendar_id']])->fetch();
$owner = owner_of($cal);
$rows = series_rows((int)$g['calendar_id'], $g['uid']);
if (!$rows) $gone();
$e = $rows[0];

if (!empty($_GET['ics'])) {
    $all = guests_of((int)$g['calendar_id'], $g['uid']);
    header('Content-Type: text/calendar; charset=utf-8');
    header('Content-Disposition: attachment; filename="invite.ics"');
    header('Cache-Control: no-store');
    echo invite_ics($owner, $rows, $all, 'REQUEST');
    exit;
}

$map = ['yes' => 'accepted', 'maybe' => 'tentative', 'no' => 'declined'];
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $a = $map[(string)($_POST['a'] ?? '')] ?? null;
    $note = mb_substr(trim(preg_replace('/[\x00-\x09\x0B-\x1F\x7F]/u', '', (string)($_POST['note'] ?? '')) ?? ''), 0, 500);
    if ($a) {
        if ($a !== $g['status'] || $note !== $g['comment']) {
            q('UPDATE ' . t('cal_guests') . ' SET status = ?, comment = ?, responded_at = ? WHERE id = ?', [$a, $note, now_utc(), $g['id']]);
            touch_event((int)$g['calendar_id'], $g['uid']); // the devices read the answer again (CalDAV)
            answer_mail($cal, $g, $e['title'], $a, $note);
        }
        header('Location: ' . app_url() . 'invite/' . $token . '?saved=1', true, 303);
        exit;
    }
}

$pre = $map[(string)($_GET['a'] ?? '')] ?? ($g['status'] !== 'needs-action' ? $g['status'] : '');
$all = guests_of((int)$g['calendar_id'], $g['uid']);
$who = $owner['name'] !== '' ? $owner['name'] : $owner['email'];
$facts = '<dt>' . e($T['when']) . '</dt><dd>' . e(when_words($e, $lang)) . '</dd>'
    . ($e['place'] !== '' ? '<dt>' . e($T['where']) . '</dt><dd>' . e($e['place']) . '</dd>' : '')
    . ($e['rrule'] !== '' ? '<dt>' . e($T['repeats']) . '</dt><dd>' . e(rrule_words($e['rrule'], $lang) ?: $e['rrule']) . '</dd>' : '')
    . '<dt>' . e($T['organizer']) . '</dt><dd>' . e($who) . '</dd>';
$guests = '';
if (count($all) > 1) {
    $guests = '<dt>' . e($T['guests']) . '</dt><dd><ul class="guests">' . implode('', array_map(fn($x) => '<li><span>' . e(($x['name'] !== '' ? $x['name'] : preg_replace('/@.*/', '@…', $x['email'])) . ((int)$x['id'] === (int)$g['id'] ? ' (' . $T['you'] . ')' : '')) . '</span><small>' . e($T['s_' . $x['status']]) . '</small></li>', array_slice($all, 0, 60))) . '</ul></dd>';
}
$radio = fn(string $k, string $v, string $color) => '<input type="radio" name="a" id="a-' . $k . '" value="' . $k . '"' . ($pre === $v ? ' checked' : '') . ' required><label for="a-' . $k . '" style="--c:' . $color . '">' . e($T[$k]) . '</label>';
$body = '<div class="card">'
    . (!empty($_GET['saved']) ? '<p class="ok" role="status">' . e(fill($T['saved'], ['name' => $who])) . '</p>' : '')
    . ($e['status'] === 'cancelled' ? '<p class="ok" style="background:#fbe4e1;color:#8a2a21">' . e($T['cancelled']) . '</p>' : '')
    . '<h1>' . e($e['title'] !== '' ? $e['title'] : '—') . '</h1>'
    . '<dl class="facts">' . $facts . $guests . '</dl>'
    . ($e['descr'] !== null && trim((string)$e['descr']) !== '' ? '<p class="descr">' . e(mb_substr((string)$e['descr'], 0, 4000)) . '</p>' : '')
    . '<form method="post" action="' . e(app_url() . 'invite/' . $token) . '">'
    . '<fieldset style="border:0;padding:0;margin:0"><legend style="font-weight:700;font-size:1.05rem">' . e($T['going']) . '</legend>'
    . '<div class="answers">' . $radio('yes', 'accepted', '#0f8a63') . $radio('maybe', 'tentative', '#c27a06') . $radio('no', 'declined', '#4a5875') . '</div></fieldset>'
    . '<label class="note" for="note">' . e($T['note']) . '</label><textarea id="note" name="note" maxlength="500">' . e($g['comment']) . '</textarea>'
    . '<button class="send" type="submit">' . e($T['send']) . '</button></form></div>'
    . '<div class="foot"><a href="' . e(app_url() . 'invite/' . $token . '.ics') . '">' . e($T['add']) . '</a><a href="' . e(app_url()) . '">' . e($T['made']) . '</a></div>';
page($lang, $T['title'] . ': ' . $e['title'], $body);
