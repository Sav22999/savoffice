<?php
/**
 * SavCalendar — the page of an invitation, for a guest with or without an account: what the event is, and their answer
 * (yes, maybe, no, with a note), which goes to the organizer. The key is in the link of the email.
 *   invite/<token>        the page (?a=yes|maybe|no: the button of the email, chosen but not sent yet: a mail filter that
 *                         opens the links must never answer for the guest, so the answer is sent only with POST)
 *   invite/<token>.ics    the event, to add it to any calendar by hand
 *   invite/<token>?report the form to report the invitation to the administrators of SavOffice (DSA art. 16; a plain
 *                         form, sent with POST to this page: the shared moderation of ../../identity/moderation.php)
 * An event (or a calendar) the administrators suspended has no page: its guests read that it was suspended.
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
        's_accepted' => 'yes', 's_tentative' => 'maybe', 's_declined' => 'no', 's_needs-action' => 'no answer yet', 'you' => 'you',
        'report' => 'Report', 'rep_title' => 'Report this invitation', 'rep_intro' => 'If this invitation is spam, a scam or breaks the law or the rules of SavOffice, tell the administrators. A person reviews every report.',
        'rep_reason' => 'What is wrong', 'rep_note' => 'Details (optional)', 'rep_email' => 'Your email (optional)', 'rep_email_t' => 'Only to follow up on your report.',
        'rep_faith' => 'I am reporting this in good faith.', 'rep_send' => 'Send report', 'rep_done' => 'Thank you: the report has been sent and a person will review it.',
        'rep_need_faith' => 'Confirm that you report it in good faith.', 'rep_bad_email' => 'This email is not valid.', 'rep_rate' => 'Too many reports in a short time: try again in a minute.', 'back' => 'Back to the invitation',
        'r_spam' => 'Spam (I never asked for it)', 'r_phishing' => 'Phishing or a scam', 'r_illegal' => 'Illegal or against the rules', 'r_abuse' => 'Abusive, hateful or violent',
        'r_copyright' => 'Copyright infringement', 'r_privacy' => 'Someone’s private data', 'r_malware' => 'Malware', 'r_csam' => 'Material that exploits minors', 'r_other' => 'Something else',
        'suspended' => 'This invitation is not available', 'suspended_t' => 'The administrators of SavOffice suspended it after a report.'],
    'it' => ['title' => 'Invito', 'gone' => 'Questo invito non esiste più', 'gone_t' => 'L’evento è stato annullato, oppure non sei più tra gli invitati.',
        'organizer' => 'Organizza', 'when' => 'Quando', 'where' => 'Dove', 'repeats' => 'Si ripete', 'guests' => 'Invitati', 'going' => 'Ci sarai?',
        'yes' => 'Sì', 'maybe' => 'Forse', 'no' => 'No', 'note' => 'Una nota per chi organizza (facoltativa)', 'send' => 'Invia la mia risposta',
        'saved' => 'La tua risposta è arrivata a {name}. Puoi cambiarla qui quando vuoi.', 'yours' => 'La tua risposta: {a}',
        'add' => 'Aggiungi al mio calendario (.ics)', 'made' => 'Creato con SavCalendar', 'cancelled' => 'Questo evento è stato annullato.',
        's_accepted' => 'sì', 's_tentative' => 'forse', 's_declined' => 'no', 's_needs-action' => 'non ha ancora risposto', 'you' => 'tu',
        'report' => 'Segnala', 'rep_title' => 'Segnala questo invito', 'rep_intro' => 'Se questo invito è spam, una truffa o viola la legge o le regole di SavOffice, segnalalo agli amministratori. Ogni segnalazione è esaminata da una persona.',
        'rep_reason' => 'Cosa c’è che non va', 'rep_note' => 'Dettagli (facoltativo)', 'rep_email' => 'La tua email (facoltativo)', 'rep_email_t' => 'Solo per dare seguito alla tua segnalazione.',
        'rep_faith' => 'Segnalo in buona fede.', 'rep_send' => 'Invia segnalazione', 'rep_done' => 'Grazie: la segnalazione è stata inviata e una persona la esaminerà.',
        'rep_need_faith' => 'Conferma che segnali in buona fede.', 'rep_bad_email' => 'Questa email non è valida.', 'rep_rate' => 'Troppe segnalazioni in poco tempo: riprova tra un minuto.', 'back' => 'Torna all’invito',
        'r_spam' => 'Spam (non l’ho mai chiesto)', 'r_phishing' => 'Phishing o truffa', 'r_illegal' => 'Illecito o contro le regole', 'r_abuse' => 'Offensivo, d’odio o violento',
        'r_copyright' => 'Violazione del diritto d’autore', 'r_privacy' => 'Dati personali di qualcuno', 'r_malware' => 'Malware', 'r_csam' => 'Materiale che sfrutta minori', 'r_other' => 'Altro',
        'suspended' => 'Questo invito non è disponibile', 'suspended_t' => 'Gli amministratori di SavOffice lo hanno sospeso dopo una segnalazione.'],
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
// suspended by the administrators (the event, or its whole calendar): its guests only read that
if (cal_suspension('calendar', (int)$g['calendar_id']) || cal_event_suspended((int)$g['calendar_id'], $g['uid'])) {
    page($lang, $T['suspended'], '<div class="card"><h1>' . e($T['suspended']) . '</h1><p>' . e($T['suspended_t']) . '</p></div>', 410);
}

// reporting the invitation: a plain form (this page has no scripts), sent to this page with POST
if (isset($_GET['report'])) {
    $err = '';
    $was = ['reason' => 'spam', 'note' => '', 'email' => ''];
    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        $was = ['reason' => (string)($_POST['reason'] ?? ''), 'note' => trim(mb_substr(str_replace("\r", '', (string)($_POST['note'] ?? '')), 0, 1000)), 'email' => mb_strtolower(trim((string)($_POST['email'] ?? '')))];
        if (!in_array($was['reason'], REPORT_REASONS, true)) $was['reason'] = 'other';
        if (empty($_POST['faith'])) $err = $T['rep_need_faith'];
        elseif ($was['email'] !== '' && (!filter_var($was['email'], FILTER_VALIDATE_EMAIL) || mb_strlen($was['email']) > 190)) $err = $T['rep_bad_email'];
        elseif (too_many_attempts('report', 10, 60)) $err = $T['rep_rate'];
        else {
            record_attempt('report');
            // the event is reported by its first row (the series): a master can look at it and suspend it in SavOffice Admin
            $first = q('SELECT id FROM ' . t('cal_events') . ' WHERE calendar_id = ? AND uid = ? ORDER BY recur_id IS NOT NULL, id LIMIT 1', [$g['calendar_id'], $g['uid']])->fetchColumn();
            mod_report(['kind' => 'event', 'id' => (int)$first, 'token' => null, 'owner_id' => (int)$cal['user_id']], $was['reason'], $was['note'], $was['email'] !== '' ? $was['email'] : null, client_ip());
            page($lang, $T['rep_title'], '<div class="card"><h1>' . e($T['rep_title']) . '</h1><p class="ok" role="status">' . e($T['rep_done']) . '</p><p><a href="' . e(app_url() . 'invite/' . $token) . '" style="color:#c93a2f">' . e($T['back']) . '</a></p></div>');
        }
    }
    $opts = implode('', array_map(fn($k) => '<option value="' . $k . '"' . ($was['reason'] === $k ? ' selected' : '') . '>' . e($T['r_' . $k]) . '</option>', ['spam', 'phishing', 'illegal', 'abuse', 'copyright', 'privacy', 'malware', 'csam', 'other']));
    $field = 'width:100%;box-sizing:border-box;padding:.6rem .75rem;border-radius:12px;border:1px solid var(--sav-border,#e8cfca);font:inherit;background:var(--sav-surface,#fff);color:inherit;margin:0 0 .9rem';
    page($lang, $T['rep_title'], '<div class="card"><h1>' . e($T['rep_title']) . '</h1><p class="descr">' . e($T['rep_intro']) . '</p>'
        . ($err !== '' ? '<p class="ok" role="alert" style="background:#fbe4e1;color:#8a2a21">' . e($err) . '</p>' : '')
        . '<form method="post" action="' . e(app_url() . 'invite/' . $token . '?report=1') . '">'
        . '<label class="note" for="reason">' . e($T['rep_reason']) . '</label><select id="reason" name="reason" style="' . $field . '">' . $opts . '</select>'
        . '<label class="note" for="note">' . e($T['rep_note']) . '</label><textarea id="note" name="note" maxlength="1000" style="margin:0 0 .9rem">' . e($was['note']) . '</textarea>'
        . '<label class="note" for="email">' . e($T['rep_email']) . '</label><input id="email" type="email" name="email" maxlength="190" autocomplete="email" value="' . e($was['email']) . '" style="' . $field . ';margin-bottom:.2rem">'
        . '<p class="note" style="margin:0 0 .9rem">' . e($T['rep_email_t']) . '</p>'
        . '<label style="display:flex;gap:.5rem;align-items:center"><input type="checkbox" name="faith" value="1"> ' . e($T['rep_faith']) . '</label>'
        . '<button class="send" type="submit">' . e($T['rep_send']) . '</button></form></div>'
        . '<div class="foot"><a href="' . e(app_url() . 'invite/' . $token) . '">' . e($T['back']) . '</a></div>', $err !== '' ? 422 : 200);
}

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
    . '<div class="answers">' . $radio('yes', 'accepted', '#0e7b58') . $radio('maybe', 'tentative', '#a16207') . $radio('no', 'declined', '#4a5875') . '</div></fieldset>'
    . '<label class="note" for="note">' . e($T['note']) . '</label><textarea id="note" name="note" maxlength="500">' . e($g['comment']) . '</textarea>'
    . '<button class="send" type="submit">' . e($T['send']) . '</button></form></div>'
    . '<div class="foot"><a href="' . e(app_url() . 'invite/' . $token . '.ics') . '">' . e($T['add']) . '</a><a href="' . e(app_url() . 'invite/' . $token . '?report=1') . '">⚑ ' . e($T['report']) . '</a><a href="' . e(app_url()) . '">' . e($T['made']) . '</a></div>';
page($lang, $T['title'] . ': ' . $e['title'], $body);
