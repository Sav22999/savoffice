<?php
/**
 * SavForms — what the preview of the link to answer a form (?f=<fid>) shows: the title, whether it is open and its first
 * questions (include/og-card.php). The link to answer is for anybody by its nature; null (the picture and the words of the
 * app) for a form in the bin, suspended or of a blocked account. The link for the people it is shared with (#/c/) stays private.
 */

declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';
require_once __DIR__ . '/forms.php';
require_once dirname(__DIR__, 2) . '/identity/moderation.php';

function share_card(string $name, string $fid, string $lang): ?array
{
    if (!credentials()) return null;
    if (mod_app() === null) mod_setup('savforms', 'form_'); // as api/: the suspended forms
    $f = form_by_fid($fid);
    if (!$f || mod_is_suspended('form', (int)$f['id'])) return null;
    if (q('SELECT status FROM ' . t('users') . ' WHERE id = ?', [$f['user_id']])->fetchColumn() !== 'active') return null;
    $it = $lang === 'it';
    $text = [];
    if (trim((string)$f['descr']) !== '') $text[] = ['p', (string)$f['descr']];
    $n = 0;
    foreach (questions_of($f) as $q) {
        if (in_array($q['t'], ['text', 'image'], true)) continue;
        if ($q['t'] === 'section') { if (trim((string)$q['title']) !== '') $text[] = ['h', (string)$q['title']]; continue; }
        $n++;
        if (trim((string)$q['title']) !== '') $text[] = ['p', $n . '. ' . $q['title']];
    }
    $state = form_state($f)['state'];
    $title = trim((string)$f['title']) ?: ($it ? 'Modulo senza titolo' : 'Untitled form');
    $words = ['open' => ['Aperto alle risposte', 'Open for answers'], 'soon' => ['Apre presto', 'Opens soon'], 'closed' => ['Chiuso', 'Closed'], 'full' => ['Chiuso', 'Closed']][$state] ?? ['', ''];
    return [
        'title' => $title,
        'who' => $it ? 'Un modulo da compilare' : 'A form to fill in',
        'details' => [$it ? 'Modulo' : 'Form', og_count($n, $it ? 'domanda' : 'question', $it ? 'domande' : 'questions', $lang), $words[$it ? 0 : 1]],
        'preview' => $text ? ['text' => array_slice($text, 0, 10)] : null,
        'key' => $f['fid'] . '|' . $f['updated_at'] . '|' . $state,
        'desc' => og_desc($text, $it ? "«{$title}»: rispondi in un minuto, senza account (SavForms)." : "“{$title}”: answer in a minute, no account needed (SavForms)."),
    ];
}
