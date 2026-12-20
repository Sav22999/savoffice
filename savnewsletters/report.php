<?php
/**
 * SavNewsletters — reporting a group to the administrators of SavOffice (DSA art. 16): a newsletter received that is spam,
 * phishing, illegal… Anyone can report, without an account.
 *   report.php?g=SLUG       from the subscription page
 *   report.php?t=TOKEN      from the unsubscription page of a newsletter (the token of the subscriber says the group)
 * The form is sent by assets/public.js to report.add (the shared moderation of ../identity/moderation.php); a master
 * reviews it in SavOffice Admin → SavNewsletters → Reports and can suspend the group (nothing is sent any more).
 */

declare(strict_types=1);
require_once dirname(__DIR__) . '/include/maintenance-gate.php'; // SavOffice in maintenance: its page, before anything else

require __DIR__ . '/lib/public-page.php';

public_headers(false);
if (!credentials()) {
    http_response_code(503);
    exit('SavNewsletters is not installed.');
}

$token = preg_replace('/[^a-f0-9]/', '', (string)($_GET['t'] ?? ''));
$sub = $token !== '' ? subscriber_by_token($token) : null;
$g = $sub ? group_row((int)$sub['group_id']) : group_by_slug((string)($_GET['g'] ?? ''));
if (!$g) not_found_page(pub_lang(PUB_LANGS), false);

// the language of who reports (?lang=, the browser), among every language of the public pages: not only the group's
$lang = $sub && !isset($_GET['lang']) ? $sub['lang'] : pub_lang(PUB_LANGS);
$R = [
    'en' => [
        'title' => 'Report “{group}”', 'intro' => 'If the newsletters of this group are spam, a scam or break the law or the rules of SavOffice, tell the administrators. A person reviews every report.',
        'reason' => 'What is wrong', 'note' => 'Details (optional)', 'email' => 'Your email (optional)', 'email_t' => 'Only to follow up on your report.',
        'faith' => 'I am reporting this in good faith.', 'send' => 'Send report', 'done_title' => 'Thank you', 'done' => 'The report has been sent and a person will review it.',
        'need_faith' => 'Confirm that you report it in good faith.', 'bad_email' => 'This email is not valid.', 'rate' => 'Too many reports in a short time: try again in a minute.', 'error' => 'The report could not be sent. Try again in a moment.',
        'r_spam' => 'Spam (I never asked for it)', 'r_phishing' => 'Phishing or a scam', 'r_illegal' => 'Illegal or against the rules', 'r_abuse' => 'Abusive, hateful or violent',
        'r_copyright' => 'Copyright infringement', 'r_privacy' => 'Someone’s private data', 'r_malware' => 'Malware', 'r_csam' => 'Material that exploits minors', 'r_other' => 'Something else',
    ],
    'it' => [
        'title' => 'Segnala «{group}»', 'intro' => 'Se le newsletter di questo gruppo sono spam, una truffa o violano la legge o le regole di SavOffice, segnalalo agli amministratori. Ogni segnalazione è esaminata da una persona.',
        'reason' => 'Cosa c’è che non va', 'note' => 'Dettagli (facoltativo)', 'email' => 'La tua email (facoltativo)', 'email_t' => 'Solo per dare seguito alla tua segnalazione.',
        'faith' => 'Segnalo in buona fede.', 'send' => 'Invia segnalazione', 'done_title' => 'Grazie', 'done' => 'La segnalazione è stata inviata e una persona la esaminerà.',
        'need_faith' => 'Conferma che segnali in buona fede.', 'bad_email' => 'Questa email non è valida.', 'rate' => 'Troppe segnalazioni in poco tempo: riprova tra un minuto.', 'error' => 'Non è stato possibile inviare la segnalazione. Riprova tra poco.',
        'r_spam' => 'Spam (non l’ho mai chiesta)', 'r_phishing' => 'Phishing o truffa', 'r_illegal' => 'Illecito o contro le regole', 'r_abuse' => 'Offensivo, d’odio o violento',
        'r_copyright' => 'Violazione del diritto d’autore', 'r_privacy' => 'Dati personali di qualcuno', 'r_malware' => 'Malware', 'r_csam' => 'Materiale che sfrutta minori', 'r_other' => 'Altro',
    ],
][$lang === 'it' ? 'it' : 'en'];
$vars = ['group' => $g['name']];

page_open($g, $lang, fill($R['title'], $vars), false);
echo '<div id="pub" data-strings="' . page_strings($lang) . '">';
echo '<section data-step="form"><h1>' . e(fill($R['title'], $vars)) . '</h1><p class="pub-intro">' . e($R['intro']) . '</p>';
echo '<form class="pub-form" data-report="' . e($sub ? 'token' : 'group') . '" data-report-id="' . e($sub ? $token : $g['slug']) . '"'
    . ' data-need-faith="' . e($R['need_faith']) . '" data-bad-email="' . e($R['bad_email']) . '" data-rate="' . e($R['rate']) . '" data-error="' . e($R['error']) . '" novalidate>';
echo '<label class="pub-field"><span>' . e($R['reason']) . '</span><select name="reason">';
foreach (['spam', 'phishing', 'illegal', 'abuse', 'copyright', 'privacy', 'malware', 'csam', 'other'] as $k) echo '<option value="' . $k . '">' . e($R['r_' . $k]) . '</option>';
echo '</select></label>';
echo '<label class="pub-field"><span>' . e($R['note']) . '</span><textarea name="note" rows="3" maxlength="1000"></textarea></label>';
echo '<label class="pub-field"><span>' . e($R['email']) . '</span><input type="email" name="email" autocomplete="email" maxlength="190"></label><p class="pub-note">' . e($R['email_t']) . '</p>';
echo '<label class="pub-check-row"><input type="checkbox" name="faith"><span>' . e($R['faith']) . '</span></label>';
echo '<button class="pub-btn" type="submit">' . e($R['send']) . '</button><p class="pub-error" role="alert" hidden></p></form></section>';
echo '<section data-step="done" hidden><div class="pub-check" aria-hidden="true"></div><h1>' . e($R['done_title']) . '</h1><p>' . e($R['done']) . '</p></section>';
echo '</div>';
page_close($lang, false);
