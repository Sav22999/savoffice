<?php
/**
 * SavClasses — outgoing email (the account is the same of SavSchedules: the emails of the account come from the app where it was asked).
 *
 * Sender: $mail_config in credentials.php, otherwise the settings of the site (/.mail-config.php in the site root).
 * Platform messages leave after the JSON response (fastcgi_finish_request). Without SMTP and with $debug on, the
 * links are written to the PHP error log so the flows can be tested locally.
 */

declare(strict_types=1);

// ---------------------------------------------------------------- platform sender

/** SMTP settings of the platform, or null when sending email is not configured. */
function mail_settings(): ?array
{
    static $cfg = false;
    if ($cfg !== false) return $cfg;
    $cfg = null;
    $c = config_value('mail', null);
    if ($c === false) return $cfg; // switched off in credentials.php: never fall back to the site's settings
    if (!is_array($c) || empty($c['smtp_host'])) {
        $site = dirname(__DIR__, 2) . '/.mail-config.php';
        $c = is_file($site) ? (require $site) : null;
    }
    if (is_array($c) && !empty($c['smtp_host']) && !empty($c['from_email'])) {
        $c['from_name'] = $c['from_name'] ?? APP_NAME;
        $cfg = $c;
    }
    return $cfg;
}

/** Adds a platform message to the queue sent at the end of the request (or right away from the command line). */
function queue_mail(string $to, string $name, string $subject, string $html, string $text): void
{
    static $queue = null;
    if (!filter_var($to, FILTER_VALIDATE_EMAIL)) return;
    if (!mail_settings()) {
        if (config_value('debug', false)) error_log("SavClasses mail (not sent, no SMTP) to $to: $subject\n$text");
        return;
    }
    if (PHP_SAPI === 'cli') {
        $r = smtp_send_all(mail_settings(), [compact('to', 'name', 'subject', 'html', 'text')]);
        if (!$r[0]['ok']) error_log('SavClasses mail not sent: ' . $r[0]['error']);
        return;
    }
    if ($queue === null) {
        $queue = new ArrayObject();
        register_shutdown_function(function () use ($queue) {
            if (!count($queue)) return;
            if (function_exists('fastcgi_finish_request')) @fastcgi_finish_request();
            ignore_user_abort(true);
            @set_time_limit(60);
            foreach (smtp_send_all(mail_settings(), $queue->getArrayCopy()) as $i => $r) {
                if (!$r['ok']) error_log('SavClasses mail #' . $i . ' not sent: ' . $r['error']);
            }
        });
    }
    $queue->append(compact('to', 'name', 'subject', 'html', 'text'));
}

const VERIFY_HOURS = 48;
const RESET_HOURS = 2;

const MAIL_TEXT = [
    'en' => [
        'footer' => 'Automatic email sent by SavOffice. Please do not reply to this message.',
        'hello' => 'Hi {name},', 'hello_plain' => 'Hi,',
        'work_subject' => 'New assignment in {class}: {title}', 'work_title' => 'A new assignment',
        'wt_subject' => '{type} in {class}: {title}', 'wt_body' => '{by} posted in {class}: {type}, “{title}”.', 'wt_button' => 'Open it',
        'wt' => ['test' => 'Written test', 'exercise' => 'Exercise', 'oral' => 'Oral test', 'project' => 'Project'],
        'work_body' => '{by} gave a new assignment in {class}: “{title}”.', 'work_due' => 'Due: {due}.', 'work_nodue' => 'No due date.',
        'work_button' => 'Open the assignment',
        'post_subject' => 'New in {class}', 'post_title' => 'A new announcement', 'post_body' => '{by} wrote in {class}:',
        'post_button' => 'Open the class',
        'back_subject' => '“{title}” was returned', 'back_title' => 'Your work was returned', 'back_body' => '{by} returned your work on “{title}” in {class}.',
        'back_grade' => 'Grade: {grade}', 'back_button' => 'See the grade and the comments',
        'added_subject' => 'You are in {class}', 'added_title' => 'You were added to a class', 'added_teacher' => '{by} added you to the class {class} as a teacher.',
        'added_student' => '{by} added you to the class {class} as a student.', 'added_button' => 'Open the class',
        'remind_one' => 'Due soon: {title}', 'remind_many' => '{n} assignments due soon', 'remind_title' => 'Due in the next 24 hours',
        'remind_intro' => 'You have not handed these in yet:', 'remind_line' => '{title} · {class} · due {due}', 'remind_button' => 'Open SavClasses',
        'nudge_subject' => 'Reminder: {title}', 'nudge_title' => 'A reminder from your teacher', 'nudge_body' => '{by} reminds you to hand in “{title}” in {class}.',
        'nudge_button' => 'Open the assignment',
        'talk_subject' => 'Private comment on “{title}”', 'talk_title' => 'A private comment', 'talk_by_teacher' => '{by} wrote to you about your work on “{title}” in {class}:',
        'talk_by_student' => '{by} wrote about their work on “{title}” in {class}:', 'talk_button' => 'Answer',
        'off' => 'You receive these emails because you are in the class. You can turn them off in the settings of SavClasses.',
        'days' => ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], 'months' => ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    ],
    'it' => [
        'footer' => 'Email automatica inviata da SavOffice. Non rispondere a questo messaggio.',
        'hello' => 'Ciao {name},', 'hello_plain' => 'Ciao,',
        'work_subject' => 'Nuovo compito in {class}: {title}', 'work_title' => 'Un nuovo compito',
        'wt_subject' => '{type} in {class}: {title}', 'wt_body' => '{by} ha pubblicato in {class}: {type}, «{title}».', 'wt_button' => 'Apri',
        'wt' => ['test' => 'Verifica scritta', 'exercise' => 'Esercitazione', 'oral' => 'Interrogazione', 'project' => 'Progetto'],
        'work_body' => '{by} ha assegnato un nuovo compito in {class}: «{title}».', 'work_due' => 'Scadenza: {due}.', 'work_nodue' => 'Nessuna scadenza.',
        'work_button' => 'Apri il compito',
        'post_subject' => 'Novità in {class}', 'post_title' => 'Un nuovo annuncio', 'post_body' => '{by} ha scritto in {class}:',
        'post_button' => 'Apri la classe',
        'back_subject' => '«{title}» è stato restituito', 'back_title' => 'Il tuo compito è stato restituito', 'back_body' => '{by} ha restituito il tuo compito «{title}» in {class}.',
        'back_grade' => 'Voto: {grade}', 'back_button' => 'Vedi il voto e i commenti',
        'added_subject' => 'Sei in {class}', 'added_title' => 'Sei stato aggiunto a una classe', 'added_teacher' => '{by} ti ha aggiunto alla classe {class} come docente.',
        'added_student' => '{by} ti ha aggiunto alla classe {class} come studente.', 'added_button' => 'Apri la classe',
        'remind_one' => 'Scade presto: {title}', 'remind_many' => '{n} compiti scadono presto', 'remind_title' => 'In scadenza nelle prossime 24 ore',
        'remind_intro' => 'Non li hai ancora consegnati:', 'remind_line' => '{title} · {class} · scade {due}', 'remind_button' => 'Apri SavClasses',
        'nudge_subject' => 'Promemoria: {title}', 'nudge_title' => 'Un promemoria dal tuo insegnante', 'nudge_body' => '{by} ti ricorda di consegnare «{title}» in {class}.',
        'nudge_button' => 'Apri il compito',
        'talk_subject' => 'Commento privato su «{title}»', 'talk_title' => 'Un commento privato', 'talk_by_teacher' => '{by} ti ha scritto sul tuo lavoro «{title}» in {class}:',
        'talk_by_student' => '{by} ha scritto sul suo lavoro «{title}» in {class}:', 'talk_button' => 'Rispondi',
        'off' => 'Ricevi queste email perché fai parte della classe. Puoi disattivarle nelle impostazioni di SavClasses.',
        'days' => ['lun', 'mar', 'mer', 'gio', 'ven', 'sab', 'dom'], 'months' => ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'],
    ],
];

function mail_t(string $lang): array
{
    return MAIL_TEXT[$lang] ?? MAIL_TEXT['en'];
}

/** A moment (UTC) as the person reads it, in their time zone: "Wed 23 Dec, 23:59" / "mer 23 dic, 23:59" (the year when not this one). */
function when_mail(?string $utc, string $lang, string $tz): string
{
    if (!$utc) return '';
    $T = mail_t($lang);
    try {
        $d = new DateTime($utc, new DateTimeZone('UTC'));
        $d->setTimezone(new DateTimeZone($tz));
    } catch (Throwable $e) {
        $d = new DateTime($utc, new DateTimeZone('UTC'));
    }
    return $T['days'][(int)$d->format('N') - 1] . ' ' . $d->format('j') . ' ' . $T['months'][(int)$d->format('n') - 1]
        . ($d->format('Y') !== gmdate('Y') ? ' ' . $d->format('Y') : '') . ', ' . $d->format('H:i');
}

function fill(string $s, array $vars): string
{
    foreach ($vars as $k => $v) $s = str_replace('{' . $k . '}', (string)$v, $s);
    return $s;
}

function mail_button(string $url, string $label, string $color = '#7d5536'): string
{
    return '<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="border-radius:999px;background:' . e($color) . '">'
        . '<a href="' . e($url) . '" style="display:inline-block;padding:12px 26px;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px">' . e($label) . '</a></td></tr></table>';
}

/** Layout of the platform's own emails: logo, title, content card, footer (inline styles for email clients). */
function mail_layout(string $lang, string $title, array $blocks, string $footer = ''): string
{
    $T = mail_t($lang);
    // the logos of SavOffice and of this app travel inside the email, never loaded from the site (../../identity/suite.php)
    return '<!DOCTYPE html><html lang="' . e($lang) . '"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>' . e($title) . '</title></head>'
        . '<body style="margin:0;padding:0;background:#F4F6FA;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif;color:#1B2330">'
        . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F6FA"><tr><td align="center" style="padding:32px 16px">'
        . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">'
        . '<tr><td style="padding:0 4px 18px">' . suite_mail_brand(basename(dirname(__DIR__)), 'SavClasses') . '</td></tr>'
        . '<tr><td style="background:#ffffff;border-radius:18px;padding:28px 28px 26px;border:1px solid #E2E7EF;font-size:15px;line-height:1.55">'
        . '<h1 style="margin:0 0 16px;font-size:22px;line-height:1.25;letter-spacing:-.02em">' . e($title) . '</h1>'
        . implode('', $blocks)
        . '</td></tr><tr><td style="padding:16px 4px 0;font-size:12px;line-height:1.6;color:#5E6B7E">' . suite_mail_foot($lang, $footer ?: $T['footer']) . '</td></tr>'
        . '</table></td></tr></table></body></html>';
}

function p_html(string $text, string $style = 'margin:0 0 14px'): string
{
    return '<p style="' . $style . '">' . nl2br(e($text)) . '</p>';
}

/** A platform notice: title, paragraphs, optional button. */
function send_notice(string $to, string $name, string $lang, string $subject, string $title, array $paragraphs, ?string $url = null, string $button = ''): void
{
    $blocks = array_map(fn($p) => p_html($p), array_filter($paragraphs, fn($p) => $p !== ''));
    if ($url) $blocks[] = '<div style="padding-top:6px">' . mail_button($url, $button) . '</div>';
    $text = implode("\n\n", array_filter($paragraphs, fn($p) => $p !== '')) . ($url ? "\n\n$url" : '');
    queue_mail($to, $name, $subject, mail_layout($lang, $title, $blocks), $text);
}

/** A new single-use link for this account ('verify' or 'reset'); the older ones of the same kind stop working. */
function send_account_link(array $user, string $lang, string $purpose): void
{
    $token = bin2hex(random_bytes(32));
    $hours = $purpose === 'reset' ? RESET_HOURS : VERIFY_HOURS;
    db()->prepare('DELETE FROM ' . t('email_tokens') . ' WHERE user_id = ? AND purpose = ?')->execute([$user['id'], $purpose]);
    db()->prepare('INSERT INTO ' . t('email_tokens') . ' (token_hash, user_id, purpose, created_at, expires_at) VALUES (?,?,?,?,?)')
        ->execute([hash('sha256', $token), $user['id'], $purpose, now_utc(), gmdate('Y-m-d H:i:s', time() + $hours * 3600)]);
    $url = app_url() . '#/' . $purpose . '/' . $token;
    if (!mail_settings()) {
        error_log(config_value('debug', false) ? "SavClasses $purpose link for user #" . $user['id'] . ': ' . $url : 'SavClasses: email is not configured');
        return;
    }
    // the account is SavOffice's, not this app's: its name and icon (../../identity/suite.php)
    [$subject, $html, $text] = suite_account_mail($lang, $purpose, (string)$user['name'], $url);
    queue_mail((string)$user['email'], (string)$user['name'], $subject, $html, $text);
}

// ---------------------------------------------------------------- the emails of the classes

/**
 * One email to each person of $people (rows with id, name, email, ui_lang), in their own language and time zone:
 * $make($T, $person, $lang, $tz) gives [subject, title, paragraphs, url, button]. Those who turned the emails of
 * SavClasses off (prefs.mail false), or this kind of email ($kind: prefs.<kind> false), are skipped.
 */
function class_mail(array $people, callable $make, string $kind = ''): void
{
    foreach (array_slice($people, 0, MAX_MEMBERS) as $who) {
        $prefs = person_prefs((int)$who['id']);
        if (($prefs['mail'] ?? true) === false || ($kind !== '' && ($prefs[$kind] ?? true) === false)) continue;
        $lang = in_array($who['ui_lang'] ?? '', LANGS, true) ? $who['ui_lang'] : 'en';
        $T = mail_t($lang);
        [$subject, $title, $paragraphs, $url, $button] = $make($T, $who, $lang, person_tz($prefs));
        array_unshift($paragraphs, fill($T['hello'], ['name' => $who['name']]));
        $paragraphs[] = $T['off'];
        send_notice((string)$who['email'], (string)$who['name'], $lang, $subject, $title, $paragraphs, $url, $button);
    }
}

/** The settings of SavClasses of an account ([] before it opens the app). */
function person_prefs(int $uid): array
{
    $p = q('SELECT prefs FROM ' . t('cls_profiles') . ' WHERE user_id = ?', [$uid])->fetchColumn();
    $x = $p ? json_decode((string)$p, true) : null;
    return is_array($x) ? $x : [];
}

/** The time zone of an account: the one of its browser, kept in its settings (prefs.tz), or Europe/Rome. */
function person_tz(array $prefs): string
{
    $tz = (string)($prefs['tz'] ?? '');
    return $tz !== '' && in_array($tz, DateTimeZone::listIdentifiers(), true) ? $tz : 'Europe/Rome';
}

/**
 * The email of the reminders of one person (the run of cron/savclasses-reminders.php): the assignments of $items
 * ([title, class, due (UTC), url]) due in the next 24 hours and not handed in. A message for smtp_send_all.
 */
function reminder_message(array $who, string $lang, string $tz, array $items): array
{
    $T = mail_t($lang);
    // a written test, an exercise…: its name before the title
    $items = array_map(fn($x) => isset($x['wtype'], $T['wt'][$x['wtype']]) ? ['title' => $T['wt'][$x['wtype']] . ': ' . $x['title']] + $x : $x, $items);
    $subject = count($items) === 1 ? fill($T['remind_one'], ['title' => $items[0]['title']]) : fill($T['remind_many'], ['n' => count($items)]);
    $lines = array_map(fn($x) => fill($T['remind_line'], ['title' => $x['title'], 'class' => $x['class'], 'due' => when_mail($x['due'], $lang, $tz)]), $items);
    $url = count($items) === 1 ? $items[0]['url'] : app_url() . '#/todo';
    $blocks = [p_html(fill($T['hello'], ['name' => $who['name']])), p_html($T['remind_intro'])];
    $blocks[] = '<ul style="margin:0 0 16px;padding-left:20px">' . implode('', array_map(fn($x, $l) => '<li style="margin:0 0 6px"><a href="' . e($x['url']) . '" style="color:#7d5536;font-weight:600">' . e($l) . '</a></li>', $items, $lines)) . '</ul>';
    $blocks[] = '<div style="padding-top:6px">' . mail_button($url, $T['remind_button']) . '</div>';
    $blocks[] = p_html($T['off'], 'margin:18px 0 0;font-size:13px;color:#5E6B7E');
    $text = fill($T['hello'], ['name' => $who['name']]) . "\n\n" . $T['remind_intro'] . "\n" . implode("\n", array_map(fn($x, $l) => '- ' . $l . ': ' . $x['url'], $items, $lines)) . "\n\n" . $T['off'];
    return ['to' => (string)$who['email'], 'name' => (string)$who['name'], 'subject' => $subject, 'html' => mail_layout($lang, $T['remind_title'], $blocks), 'text' => $text];
}

/** The teachers of a post's class say who wrote it in the emails; the students of the class receive them. */
function notify_post(array $c, array $p, array $by): void
{
    $students = people_of((int)$c['id'], 'student');
    $url = app_url() . ($p['kind'] === 'work' ? '#/w/' . $p['pid'] : '#/c/' . $c['cid']);
    class_mail($students, function (array $T, array $who, string $lang, string $tz) use ($c, $p, $by, $url) {
        $vars = ['class' => $c['name'], 'title' => $p['title'], 'by' => $by['name']];
        if ($p['kind'] === 'work' && ($p['wtype'] ?? 'assignment') !== 'assignment' && isset($T['wt'][$p['wtype']])) {
            // a written test, an exercise, an oral test, a project: said by its name
            $v = $vars + ['type' => $T['wt'][$p['wtype']]];
            return [fill($T['wt_subject'], $v), $v['type'], [fill($T['wt_body'], $v), $p['due_at'] ? fill($T['work_due'], ['due' => when_mail($p['due_at'], $lang, $tz)]) : $T['work_nodue']], $url, $T['wt_button']];
        }
        if ($p['kind'] === 'work') {
            return [fill($T['work_subject'], $vars), $T['work_title'], [fill($T['work_body'], $vars), $p['due_at'] ? fill($T['work_due'], ['due' => when_mail($p['due_at'], $lang, $tz)]) : $T['work_nodue']], $url, $T['work_button']];
        }
        $text = mb_substr(trim((string)$p['body']), 0, 600);
        return [fill($T['post_subject'], $vars), $p['title'] !== '' ? $p['title'] : $T['post_title'], [fill($T['post_body'], $vars), $text], $url, $T['post_button']];
    });
}

// ---------------------------------------------------------------- SMTP client (the same of the other projects)

/**
 * Sends the messages over one SMTP connection. Each message: to, name, subject, html, text and optionally headers
 * (extra header lines). Returns one ['ok' => bool, 'temp' => bool, 'error' => string] per message, in the same order.
 *
 * temp = the server said "not now" (a 4xx reply: too many messages, greylisting, mailbox busy) or the connection
 * failed: the message should be tried again later. A temporary error stops the batch at once (the server is throttling
 * us: insisting would only get the address blocked). A permanent error (5xx: unknown address…) fails that message only.
 * $after($i, $result) runs after each message; $pauseMs waits between messages (gentler on the provider's limits).
 */
function smtp_send_all(?array $cfg, array $messages, ?callable $after = null, int $pauseMs = 0): array
{
    if (!$cfg) return array_map(fn() => ['ok' => false, 'temp' => true, 'error' => 'mail not configured'], $messages);
    $out = [];
    $stop = false;
    try {
        $c = new SdSmtp($cfg);
        $first = true;
        foreach ($messages as $i => $m) {
            if (!$first && $pauseMs > 0) usleep($pauseMs * 1000);
            $first = false;
            try {
                $c->send($m['to'], $m['name'] ?? '', $m['subject'], $m['html'], $m['text'], $m['headers'] ?? []);
                $out[$i] = ['ok' => true, 'temp' => false, 'error' => ''];
            } catch (Throwable $e) {
                $temp = smtp_error_is_temporary($e->getMessage());
                $out[$i] = ['ok' => false, 'temp' => $temp, 'error' => $e->getMessage()];
                if ($temp) $stop = true;
                else $c->reset();
            }
            if ($after) $after($i, $out[$i]);
            if ($stop) break;
        }
        $c->close();
    } catch (Throwable $e) {
        // could not connect or log in: nothing was refused, everything is tried again later
        foreach ($messages as $i => $m) {
            if (isset($out[$i])) continue;
            $out[$i] = ['ok' => false, 'temp' => true, 'error' => $e->getMessage()];
            if ($after) $after($i, $out[$i]);
        }
    }
    // messages after a temporary stop were not attempted
    foreach ($messages as $i => $m) if (!isset($out[$i])) $out[$i] = ['ok' => false, 'temp' => true, 'error' => 'not attempted'];
    ksort($out);
    return $out;
}

/** 4xx replies and lost connections are temporary; 5xx replies are permanent. */
function smtp_error_is_temporary(string $error): bool
{
    if (preg_match('/\((\d{3})\)/', $error, $m)) return $m[1][0] === '4' || $m[1] === '000';
    return true; // connection lost, timeout…
}

final class SdSmtp
{
    private $fp;
    private array $c;

    public function __construct(array $cfg)
    {
        $this->c = $cfg;
        $enc = strtolower((string)($cfg['smtp_encryption'] ?? 'ssl'));
        $port = (int)($cfg['smtp_port'] ?? ($enc === 'ssl' ? 465 : 587));
        $ctx = stream_context_create(['ssl' => ['verify_peer' => true, 'verify_peer_name' => true, 'peer_name' => $cfg['smtp_host']]]);
        $scheme = $enc === 'ssl' ? 'ssl://' : 'tcp://';
        $fp = @stream_socket_client($scheme . $cfg['smtp_host'] . ':' . $port, $no, $str, 15, STREAM_CLIENT_CONNECT, $ctx);
        if (!$fp) throw new RuntimeException('SMTP connection failed (' . $no . ')');
        stream_set_timeout($fp, 20);
        $this->fp = $fp;
        $this->expect(220);
        $host = preg_replace('/[^a-z0-9.-]/i', '', (string)($_SERVER['SERVER_NAME'] ?? '')) ?: 'localhost';
        $this->cmd('EHLO ' . $host, 250);
        if ($enc === 'tls') {
            $this->cmd('STARTTLS', 220);
            if (!stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT | STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT)) throw new RuntimeException('STARTTLS failed');
            $this->cmd('EHLO ' . $host, 250);
        }
        if (!empty($cfg['smtp_user'])) {
            $this->cmd('AUTH LOGIN', 334);
            $this->cmd(base64_encode((string)$cfg['smtp_user']), 334);
            $this->cmd(base64_encode((string)($cfg['smtp_password'] ?? '')), 235, 'SMTP authentication failed'); // never logged
        }
    }

    private function expect($ok, string $what = ''): void
    {
        $reply = '';
        while (($l = fgets($this->fp, 1024)) !== false) {
            $reply .= $l;
            if (strlen($l) < 4 || $l[3] !== '-') break;
        }
        $code = (int)substr($reply, 0, 3);
        if (!in_array($code, (array)$ok, true)) throw new RuntimeException(($what ?: 'unexpected SMTP reply') . ' (' . $code . ')');
    }

    private function cmd(string $line, $ok, string $what = ''): void
    {
        if (@fwrite($this->fp, $line . "\r\n") === false) throw new RuntimeException('SMTP connection lost');
        $this->expect($ok, $what);
    }

    public function send(string $to, string $name, string $subject, string $html, string $text, array $extra = []): void
    {
        $from = (string)$this->c['from_email'];
        $this->cmd('MAIL FROM:<' . $from . '>', 250);
        $this->cmd('RCPT TO:<' . str_replace(["\r", "\n", '<', '>'], '', $to) . '>', [250, 251], 'recipient refused');
        $this->cmd('DATA', 354);
        $b = 'sd-' . bin2hex(random_bytes(12));
        $domain = substr(strrchr($from, '@') ?: '@localhost', 1);
        $h = [
            'Date: ' . date('r'),
            'From: ' . self::addr($from, (string)($this->c['from_name'] ?? APP_NAME)),
            'To: ' . self::addr($to, $name),
            'Subject: =?UTF-8?B?' . base64_encode($subject) . '?=',
            'Message-ID: <' . bin2hex(random_bytes(16)) . '@' . $domain . '>',
            'MIME-Version: 1.0',
        ];
        if (!empty($this->c['reply_to']) && filter_var($this->c['reply_to'], FILTER_VALIDATE_EMAIL)) $h[] = 'Reply-To: ' . self::addr((string)$this->c['reply_to']);
        foreach ($extra as $line) $h[] = str_replace(["\r", "\n"], '', (string)$line);
        $part = fn(string $type, string $body) => '--' . $b . "\r\nContent-Type: " . $type . "; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n"
            . rtrim(chunk_split(base64_encode($body), 76, "\r\n")) . "\r\n";
        // Base64 lines never start with a dot: no dot-stuffing needed
        // the icons the HTML shows travel inside the message, as inline parts (../../identity/suite.php)
        [$type, $body] = suite_mail_related('multipart/alternative; boundary="' . $b . '"', $part('text/plain', $text) . $part('text/html', $html) . '--' . $b . "--\r\n", $html);
        $h[] = 'Content-Type: ' . $type;
        $this->cmd(implode("\r\n", $h) . "\r\n\r\n" . $body . ".", 250, 'message refused');
    }

    private static function addr(string $email, string $name = ''): string
    {
        $email = str_replace(["\r", "\n", '<', '>'], '', $email);
        $name = trim(str_replace(["\r", "\n", '"'], '', $name));
        return $name === '' ? $email : '=?UTF-8?B?' . base64_encode($name) . '?= <' . $email . '>';
    }

    public function reset(): void
    {
        try {
            $this->cmd('RSET', 250);
        } catch (Throwable $e) { /* connection lost */
        }
    }

    public function close(): void
    {
        if ($this->fp) {
            @fwrite($this->fp, "QUIT\r\n");
            @fclose($this->fp);
            $this->fp = null;
        }
    }
}
