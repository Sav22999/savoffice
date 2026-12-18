<?php
/**
 * SavDrive — outgoing email.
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
        if (config_value('debug', false)) error_log("SavDrive mail (not sent, no SMTP) to $to: $subject\n$text");
        return;
    }
    if (PHP_SAPI === 'cli') {
        $r = smtp_send_all(mail_settings(), [compact('to', 'name', 'subject', 'html', 'text')]);
        if (!$r[0]['ok']) error_log('SavDrive mail not sent: ' . $r[0]['error']);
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
                if (!$r['ok']) error_log('SavDrive mail #' . $i . ' not sent: ' . $r['error']);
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
        'active_subject' => 'SavDrive is active for your SavOffice account', 'active_title' => 'SavDrive is active',
        'active_body' => 'An administrator has activated SavDrive for your SavOffice account: your {quota} of space are ready.', 'active_button' => 'Open SavDrive',
        'vreset_start_subject' => 'The reset of your Vault has started', 'vreset_start_title' => 'Reset of the Vault',
        'vreset_start_body' => 'Somebody signed in to your account asked to reset your Vault because they remember neither the PIN nor the recovery password. Everything in the Vault will be deleted for ever on {date}. If it was not you, or you remember the PIN, open the Vault or press “Stop the reset” there before then.',
        'vreset_remind_subject' => 'Your Vault will be deleted soon', 'vreset_remind_title' => 'The Vault will be deleted soon',
        'vreset_remind_body' => 'The reset you started will delete everything in your Vault on {date}. To keep it, open the Vault with its PIN or recovery password, or press “Stop the reset”.',
        'vreset_done_subject' => 'Your Vault was deleted', 'vreset_done_title' => 'The Vault was deleted',
        'vreset_done_body' => 'The reset started {days} days ago is over: the Vault and everything in it were deleted. You can make a new one when you like.',
        'vreset_button' => 'Open the Vault',
        'dshare_subject' => '{by} shared “{name}” with you', 'dshare_title' => 'Something shared with you',
        'dshare_body' => '{by} shared “{name}” with you in SavDrive. You can: {role}.', 'dshare_button' => 'Open in SavDrive',
        'dshare_signup' => 'Sign in, or create a SavOffice account with this email address, to open it.',
        'temp_subject' => '“{name}” was downloaded', 'temp_title' => 'Your temporary link was used',
        'temp_body' => 'Somebody downloaded “{name}” from your temporary link of SavDrive ({count}).', 'temp_button' => 'See your temporary links',
        'temp_count' => 'downloads so far: {n}', 'temp_count_of' => '{n} of {max} downloads',
        'levels' => ['view' => 'see that it exists', 'read' => 'open and download it', 'comment' => 'open it and comment', 'add' => 'open it and add files and folders', 'write' => 'open, comment and change it', 'move' => 'open, comment, change and move', 'delete' => 'open, comment, change, move and delete'],
        'report_subject' => 'A content of yours was reported', 'report_title' => 'Action on a content of yours',
        'report_body' => 'Someone reported a public link of yours in SavDrive as illegal or against the terms. After a review by a person, this is the decision.',
        'report_what' => 'What was done: {what}.', 'report_reason' => 'Reason: {reason}', 'report_appeal' => 'If you think this is wrong, you can challenge the decision free of charge, within six months, from the contact form.',
        'report_button' => 'Challenge the decision',
        'report_acts' => ['disable_link' => 'your public link was turned off', 'trash' => 'the file was moved to your trash', 'block' => 'your account was blocked', 'disable_link,trash' => 'your public link was turned off and the file moved to your trash', 'reviewed' => 'the content was reviewed'],
        'block_subject' => 'Your SavOffice account has been blocked', 'block_title' => 'Account blocked',
        'block_body' => 'Your account has been blocked by the administrators. Reason: {reason}.',
        'block_contact' => 'A blocked account can no longer use any SavOffice app. If you think this is a mistake, you can challenge it, within six months, from the contact page of saveriomorelli.com.',
        'reason_spam' => 'spam', 'reason_phishing' => 'phishing or a scam', 'reason_abuse' => 'abusive content', 'reason_illegal' => 'illegal content', 'reason_copyright' => 'copyright infringement', 'reason_csam' => 'material that exploits minors', 'reason_other' => 'breach of the terms of use',
    ],
    'it' => [
        'footer' => 'Email automatica inviata da SavOffice. Non rispondere a questo messaggio.',
        'hello' => 'Ciao {name},', 'hello_plain' => 'Ciao,',
        'active_subject' => 'SavDrive è attivo per il tuo account SavOffice', 'active_title' => 'SavDrive è attivo',
        'active_body' => 'Un amministratore ha attivato SavDrive per il tuo account SavOffice: i tuoi {quota} di spazio sono pronti.', 'active_button' => 'Apri SavDrive',
        'vreset_start_subject' => 'È iniziato il ripristino del tuo Vault', 'vreset_start_title' => 'Ripristino del Vault',
        'vreset_start_body' => 'Qualcuno che ha accesso al tuo account ha chiesto di ripristinare il tuo Vault perché non ricorda né il PIN né la password di ripristino. Tutto il contenuto del Vault sarà eliminato per sempre il {date}. Se non sei stato tu, o ricordi il PIN, prima di allora apri il Vault o premi lì «Annulla il ripristino».',
        'vreset_remind_subject' => 'Il tuo Vault sarà eliminato a breve', 'vreset_remind_title' => 'Il Vault sarà eliminato a breve',
        'vreset_remind_body' => 'Il ripristino che hai avviato eliminerà tutto il contenuto del tuo Vault il {date}. Per tenerlo, apri il Vault con il PIN o la password di ripristino, oppure premi «Annulla il ripristino».',
        'vreset_done_subject' => 'Il tuo Vault è stato eliminato', 'vreset_done_title' => 'Il Vault è stato eliminato',
        'vreset_done_body' => 'Il ripristino avviato {days} giorni fa è terminato: il Vault e tutto il suo contenuto sono stati eliminati. Puoi crearne uno nuovo quando vuoi.',
        'vreset_button' => 'Apri il Vault',
        'dshare_subject' => '{by} ha condiviso con te «{name}»', 'dshare_title' => 'Qualcosa condiviso con te',
        'dshare_body' => '{by} ha condiviso con te «{name}» in SavDrive. Puoi: {role}.', 'dshare_button' => 'Apri in SavDrive',
        'dshare_signup' => 'Accedi, o crea un account SavOffice con questo indirizzo email, per aprirlo.',
        'temp_subject' => '«{name}» è stato scaricato', 'temp_title' => 'Il tuo link temporaneo è stato usato',
        'temp_body' => 'Qualcuno ha scaricato «{name}» dal tuo link temporaneo di SavDrive ({count}).', 'temp_button' => 'Vedi i tuoi link temporanei',
        'temp_count' => 'download finora: {n}', 'temp_count_of' => '{n} download su {max}',
        'levels' => ['view' => 'vedere che esiste', 'read' => 'aprirlo e scaricarlo', 'comment' => 'aprirlo e commentarlo', 'add' => 'aprirlo e aggiungere file e cartelle', 'write' => 'aprirlo, commentarlo e modificarlo', 'move' => 'aprirlo, commentarlo, modificarlo e spostarlo', 'delete' => 'aprirlo, commentarlo, modificarlo, spostarlo ed eliminarlo'],
        'report_subject' => 'Un tuo contenuto è stato segnalato', 'report_title' => 'Decisione su un tuo contenuto',
        'report_body' => 'Qualcuno ha segnalato un tuo link pubblico in SavDrive come illecito o contrario ai termini. Dopo una verifica fatta da una persona, questa è la decisione.',
        'report_what' => 'Cosa è stato fatto: {what}.', 'report_reason' => 'Motivo: {reason}', 'report_appeal' => 'Se ritieni che sia un errore, puoi contestare la decisione gratuitamente, entro sei mesi, dal modulo di contatto.',
        'report_button' => 'Contesta la decisione',
        'report_acts' => ['disable_link' => 'il tuo link pubblico è stato disattivato', 'trash' => 'il file è stato spostato nel tuo cestino', 'block' => 'il tuo account è stato bloccato', 'disable_link,trash' => 'il tuo link pubblico è stato disattivato e il file spostato nel tuo cestino', 'reviewed' => 'il contenuto è stato esaminato'],
        'block_subject' => 'Il tuo account SavOffice è stato bloccato', 'block_title' => 'Account bloccato',
        'block_body' => 'Il tuo account è stato bloccato dagli amministratori. Motivo: {reason}.',
        'block_contact' => 'Un account bloccato non può più usare nessuna app SavOffice. Se pensi sia un errore, puoi contestarlo, entro sei mesi, dalla pagina dei contatti di saveriomorelli.com.',
        'reason_spam' => 'spam', 'reason_phishing' => 'phishing o truffa', 'reason_abuse' => 'contenuti offensivi', 'reason_illegal' => 'contenuti illegali', 'reason_copyright' => 'violazione del diritto d’autore', 'reason_csam' => 'materiale che sfrutta minori', 'reason_other' => 'violazione dei termini d’uso',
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

function mail_button(string $url, string $label, string $color = '#0A6FB0'): string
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
        . '<body style="margin:0;padding:0;background:#EEF3F8;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif;color:#14202B">'
        . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#EEF3F8"><tr><td align="center" style="padding:32px 16px">'
        . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">'
        . '<tr><td style="padding:0 4px 18px">' . suite_mail_brand(basename(dirname(__DIR__)), 'SavDrive') . '</td></tr>'
        . '<tr><td style="background:#ffffff;border-radius:18px;padding:28px 28px 26px;border:1px solid #D9E2EC;font-size:15px;line-height:1.55">'
        . '<h1 style="margin:0 0 16px;font-size:22px;line-height:1.25;letter-spacing:-.02em">' . e($title) . '</h1>'
        . implode('', $blocks)
        . '</td></tr><tr><td style="padding:16px 4px 0;font-size:12px;line-height:1.6;color:#5C6873">' . suite_mail_foot($lang, $footer ?: $T['footer']) . '</td></tr>'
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
        error_log(config_value('debug', false) ? "SavDrive $purpose link for user #" . $user['id'] . ': ' . $url : 'SavDrive: email is not configured');
        return;
    }
    // the account is SavOffice's, not this app's: its name and icon (../../identity/suite.php)
    [$subject, $html, $text] = suite_account_mail($lang, $purpose, (string)$user['name'], $url);
    queue_mail((string)$user['email'], (string)$user['name'], $subject, $html, $text);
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
