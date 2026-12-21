<?php
/**
 * SavInvites — outgoing email (the account is the same of SavSchedules, SavCalendar and SavForms: the emails of the account
 * come from the app where it was asked), the notices to the hosts when a guest answers, and the emails to the guests who
 * gave their address: their answer with the link to change it, the news of the hosts, a reminder, a place freed, an event
 * cancelled.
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
        if (config_value('debug', false)) error_log("SavInvites mail (not sent, no SMTP) to $to: $subject\n$text");
        return;
    }
    if (PHP_SAPI === 'cli') {
        $r = smtp_send_all(mail_settings(), [compact('to', 'name', 'subject', 'html', 'text')]);
        if (!$r[0]['ok']) error_log('SavInvites mail not sent: ' . $r[0]['error']);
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
                if (!$r['ok']) error_log('SavInvites mail #' . $i . ' not sent: ' . $r['error']);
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
        'footer_guest' => 'You receive this email because you answered an invitation of SavInvites and gave this address. It is sent by SavOffice for the hosts: please do not reply.',
        'hello' => 'Hi {name},', 'hello_plain' => 'Hi,', 'no_title' => '(no title)',
        'ans_yes' => 'is coming', 'ans_maybe' => 'might come', 'ans_no' => 'is not coming', 'ans_wait' => 'is on the waiting list',
        'host_subject' => '{who} {answer} – {title}', 'host_title' => 'A new answer',
        'host_body' => '{who} {answer} to “{title}”.', 'host_with' => 'With {n} more people.', 'host_count' => 'Coming so far: {n} people.',
        'host_button' => 'See the guests', 'host_off' => 'You can switch these emails off in the settings of the invitation (Answers → Email me every answer).',
        'guest_subject' => 'Your answer to “{title}”', 'guest_title' => 'Your answer',
        'guest_yes' => 'You said you are coming to “{title}”.', 'guest_maybe' => 'You said you might come to “{title}”.', 'guest_no' => 'You said you are not coming to “{title}”.',
        'guest_wait' => 'The event “{title}” is full for now: you are on the waiting list, and you will get an email if a place frees up.',
        'guest_change' => 'You can change your answer, or see the invitation again, with this link. Keep it: it is yours.', 'guest_button' => 'Open the invitation',
        'when' => 'When: {w}', 'where' => 'Where: {w}',
        'news_subject' => 'News about “{title}”', 'news_title' => 'News from the hosts', 'news_from' => '{who} wrote:',
        'remind_subject' => 'Are you coming to “{title}”?', 'remind_title' => 'A reminder', 'remind_body' => 'You said you might come to “{title}”. The hosts would like to know: can you tell them?',
        'remind_by' => 'Please answer by {w}.',
        'promo_subject' => 'A place for you – {title}', 'promo_title' => 'A place freed up', 'promo_body' => 'Good news: a place freed up and you are now on the list of those coming to “{title}”.',
        'cancel_subject' => 'Cancelled: {title}', 'cancel_title' => 'The event is cancelled', 'cancel_body' => 'The hosts cancelled “{title}”.',
        'share_subject' => '{by} added you as a co-host of “{title}”', 'share_title' => 'You are a co-host',
        'share_body' => '{by} added you as a co-host of the invitation “{title}” on SavInvites ({role}).',
        'share_viewer' => 'You can see the invitation, the guests and their answers.', 'share_editor' => 'You can change the invitation, answer for guests and post news to them.',
        'share_commenter' => 'You can see the invitation, the guests and their answers, and comment on it with the other hosts.',
        'role_viewer' => 'can look', 'role_commenter' => 'can comment', 'role_editor' => 'can edit',
        'cm_subject' => '{by} commented on “{title}”', 'cm_title' => 'A new comment',
        'cm_body' => '{by} wrote a comment on the invitation “{title}” (only its hosts see it):', 'cm_button' => 'Open the comments',
        'share_signup' => 'To open it, sign in to SavOffice with this email address (or create an account with it: it is free).', 'share_button' => 'Open the invitation',
    ],
    'it' => [
        'footer' => 'Email automatica inviata da SavOffice. Non rispondere a questo messaggio.',
        'footer_guest' => 'Ricevi questa email perché hai risposto a un invito di SavInvites e hai lasciato questo indirizzo. La invia SavOffice per chi ti ha invitato: non rispondere.',
        'hello' => 'Ciao {name},', 'hello_plain' => 'Ciao,', 'no_title' => '(senza titolo)',
        'ans_yes' => 'ci sarà', 'ans_maybe' => 'forse ci sarà', 'ans_no' => 'non ci sarà', 'ans_wait' => 'è in lista d’attesa',
        'host_subject' => '{who} {answer} – {title}', 'host_title' => 'Una nuova risposta',
        'host_body' => '{who} {answer} a «{title}».', 'host_with' => 'Con altre {n} persone.', 'host_count' => 'Finora vengono {n} persone.',
        'host_button' => 'Vedi gli ospiti', 'host_off' => 'Puoi disattivare queste email nelle impostazioni dell’invito (Risposte → Mandami un’email a ogni risposta).',
        'guest_subject' => 'La tua risposta a «{title}»', 'guest_title' => 'La tua risposta',
        'guest_yes' => 'Hai detto che ci sarai a «{title}».', 'guest_maybe' => 'Hai detto che forse ci sarai a «{title}».', 'guest_no' => 'Hai detto che non ci sarai a «{title}».',
        'guest_wait' => 'L’evento «{title}» per ora è al completo: sei in lista d’attesa e riceverai un’email se si libera un posto.',
        'guest_change' => 'Con questo link puoi cambiare la risposta o rivedere l’invito. Conservalo: è tuo.', 'guest_button' => 'Apri l’invito',
        'when' => 'Quando: {w}', 'where' => 'Dove: {w}',
        'news_subject' => 'Novità su «{title}»', 'news_title' => 'Novità da chi ti ha invitato', 'news_from' => '{who} ha scritto:',
        'remind_subject' => 'Ci sarai a «{title}»?', 'remind_title' => 'Un promemoria', 'remind_body' => 'Avevi detto che forse saresti venuto a «{title}». Chi ti ha invitato vorrebbe saperlo: puoi rispondere?',
        'remind_by' => 'Rispondi entro {w}.',
        'promo_subject' => 'Un posto per te – {title}', 'promo_title' => 'Si è liberato un posto', 'promo_body' => 'Bella notizia: si è liberato un posto e ora sei tra chi viene a «{title}».',
        'cancel_subject' => 'Annullato: {title}', 'cancel_title' => 'L’evento è annullato', 'cancel_body' => 'Chi ti ha invitato ha annullato «{title}».',
        'share_subject' => '{by} ti ha aggiunto tra chi organizza «{title}»', 'share_title' => 'Organizzi anche tu',
        'share_body' => '{by} ti ha aggiunto tra chi organizza l’invito «{title}» su SavInvites ({role}).',
        'share_viewer' => 'Puoi vedere l’invito, gli ospiti e le loro risposte.', 'share_editor' => 'Puoi modificare l’invito, rispondere per gli ospiti e mandare loro novità.',
        'share_commenter' => 'Puoi vedere l’invito, gli ospiti e le loro risposte, e commentarlo con gli altri organizzatori.',
        'role_viewer' => 'può guardare', 'role_commenter' => 'può commentare', 'role_editor' => 'può modificare',
        'cm_subject' => '{by} ha commentato «{title}»', 'cm_title' => 'Un nuovo commento',
        'cm_body' => '{by} ha scritto un commento sull’invito «{title}» (lo vedono solo gli organizzatori):', 'cm_button' => 'Apri i commenti',
        'share_signup' => 'Per aprirlo, accedi a SavOffice con questo indirizzo email (o crea un account con questo indirizzo: è gratis).', 'share_button' => 'Apri l’invito',
    ],
];

function mail_t(string $lang): array
{
    return MAIL_TEXT[$lang] ?? MAIL_TEXT['en'];
}

function fill(string $s, array $vars): string
{
    foreach ($vars as $k => $v) $s = str_replace('{' . $k . '}', (string)$v, $s);
    return $s;
}

function mail_button(string $url, string $label, string $color = '#B4566A'): string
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
        . '<body style="margin:0;padding:0;background:#FBF1EE;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif;color:#3A1D26">'
        . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FBF1EE"><tr><td align="center" style="padding:32px 16px">'
        . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">'
        . '<tr><td style="padding:0 4px 18px">' . suite_mail_brand(basename(dirname(__DIR__)), 'SavInvites') . '</td></tr>'
        . '<tr><td style="background:#ffffff;border-radius:18px;padding:28px 28px 26px;border:1px solid #F0D9DC;font-size:15px;line-height:1.55">'
        . '<h1 style="margin:0 0 16px;font-size:22px;line-height:1.25;letter-spacing:-.02em">' . e($title) . '</h1>'
        . implode('', $blocks)
        . '</td></tr><tr><td style="padding:16px 4px 0;font-size:12px;line-height:1.6;color:#7A5560">' . suite_mail_foot($lang, $footer ?: $T['footer']) . '</td></tr>'
        . '</table></td></tr></table></body></html>';
}

function p_html(string $text, string $style = 'margin:0 0 14px'): string
{
    return '<p style="' . $style . '">' . nl2br(e($text)) . '</p>';
}

/** A message: paragraphs, a quoted text (the news of the hosts), a button and a small line under it. */
function send_message(string $to, string $name, string $lang, string $subject, string $title, array $paras, ?string $url, string $button, string $small = '', string $quote = '', bool $guest = false): void
{
    $T = mail_t($lang);
    $paras = array_values(array_filter($paras, fn($p) => $p !== ''));
    $blocks = array_map(fn($p) => p_html($p), $paras);
    if ($quote !== '') $blocks[] = '<div style="margin:0 0 16px;padding:12px 16px;border-left:3px solid #C46778;background:#FBF1EE;border-radius:0 10px 10px 0">' . p_html($quote, 'margin:0') . '</div>';
    if ($url) $blocks[] = '<div style="padding-top:6px">' . mail_button($url, $button) . '</div>';
    if ($small !== '') $blocks[] = p_html($small, 'margin:18px 0 0;font-size:13px;color:#7A5560');
    $text = implode("\n\n", array_filter([implode("\n\n", $paras), $quote, $url, $small], fn($x) => $x !== '' && $x !== null));
    queue_mail($to, $name, $subject, mail_layout($lang, $title, $blocks, $guest ? $T['footer_guest'] : ''), $text);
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
        error_log(config_value('debug', false) ? "SavInvites $purpose link for user #" . $user['id'] . ': ' . $url : 'SavInvites: email is not configured');
        return;
    }
    // the account is SavOffice's, not this app's: its name and icon (../../identity/suite.php)
    [$subject, $html, $text] = suite_account_mail($lang, $purpose, (string)$user['name'], $url);
    queue_mail((string)$user['email'], (string)$user['name'], $subject, $html, $text);
}

function title_or(array $e, array $T): string
{
    return (string)$e['title'] !== '' ? (string)$e['title'] : $T['no_title'];
}

/** The language of a guest's emails: the one of the hosts' account (the invitation is written in it). */
function event_lang(array $e): string
{
    $o = q('SELECT ui_lang FROM ' . t('users') . ' WHERE id = ?', [$e['user_id']])->fetchColumn();
    return $o === 'it' ? 'it' : 'en';
}

/** When and where, as two lines for the emails of the guests. */
function when_where(array $e, string $lang): array
{
    $T = mail_t($lang);
    $place = trim($e['place'] . ($e['address'] !== '' && $e['address'] !== $e['place'] ? ' – ' . $e['address'] : ''), ' –');
    return [$e['starts_at'] ? fill($T['when'], ['w' => when_text($e['starts_at'], $e['tz'], $lang)]) : '', $place !== '' ? fill($T['where'], ['w' => $place]) : ''];
}

/** To the hosts: a guest answered (or changed the answer). */
function send_host_notice(array $owner, array $e, array $g): void
{
    $lang = ($owner['ui_lang'] ?? '') === 'it' ? 'it' : 'en';
    $T = mail_t($lang);
    $title = title_or($e, $T);
    $vars = ['who' => $g['name'], 'answer' => $T['ans_' . $g['answer']], 'title' => $title];
    $with = (int)$g['adults'] + (int)$g['kids'];
    $paras = [fill($T['hello'], ['name' => $owner['name']]), fill($T['host_body'], $vars), $with && $g['answer'] !== 'no' ? fill($T['host_with'], ['n' => $with]) : '', fill($T['host_count'], ['n' => (int)$e['heads']])];
    send_message((string)$owner['email'], (string)$owner['name'], $lang, fill($T['host_subject'], $vars), $T['host_title'], $paras, app_url() . '#/g/' . $e['eid'], $T['host_button'], $T['host_off']);
}

/** To a guest who gave an address: the answer, when and where, and the link to change it. */
function send_guest_answer(array $e, array $g, string $link): void
{
    if ($g['email'] === '') return;
    $lang = event_lang($e);
    $T = mail_t($lang);
    $title = title_or($e, $T);
    [$when, $where] = when_where($e, $lang);
    send_message((string)$g['email'], (string)$g['name'], $lang, fill($T['guest_subject'], ['title' => $title]), $T['guest_title'],
        [fill($T['hello'], ['name' => $g['name']]), fill($T['guest_' . $g['answer']], ['title' => $title]), $g['answer'] !== 'no' ? $when : '', $g['answer'] !== 'no' ? $where : '', $T['guest_change']], $link, $T['guest_button'], '', '', true);
}

/**
 * To many guests at once (news, a reminder, a cancellation): $rows of inv_guests with an email; $make($T, $g) returns
 * [subject, title, paragraphs, quote]. The link of each one opens the invitation; with $links (gid => token) it lets
 * them change their answer too.
 */
function send_to_guests(array $e, array $rows, callable $make, array $links = []): int
{
    $lang = event_lang($e);
    $T = mail_t($lang);
    $n = 0;
    foreach ($rows as $g) {
        if (!filter_var($g['email'], FILTER_VALIDATE_EMAIL)) continue;
        [$subject, $title, $paras, $quote] = $make($T, $g);
        $url = isset($links[$g['gid']]) ? guest_link($e['eid'], $links[$g['gid']]) : share_link($e['eid']);
        send_message((string)$g['email'], (string)$g['name'], $lang, $subject, $title, array_merge([fill($T['hello'], ['name' => $g['name']])], $paras), $url, $T['guest_button'], '', $quote, true);
        $n++;
    }
    return $n;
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
