<?php
/**
 * SavDocuments — what the preview of a shared link (?d=<pid>) shows: the title, the words and the first lines of the
 * document (include/og-card.php). Only for a document anybody with the link may open; otherwise null, and the link keeps
 * the picture and the words of the app: not even the title of a private document goes out.
 */

declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';
require_once __DIR__ . '/docs.php';

function share_card(string $name, string $pid, string $lang): ?array
{
    if (!credentials()) return null;
    $d = doc_by_pid($pid);
    if (!$d || doc_role($d, null) === null) return null; // what a person without an account may open: the link is on, not in the bin, not suspended
    $it = $lang === 'it';
    $p = json_decode((string)$d['preview'], true) ?: [];
    $text = og_text_of((array)($p['blocks'] ?? []));
    $title = trim((string)$d['title']) ?: ($it ? 'Documento senza titolo' : 'Untitled document');
    return [
        'title' => $title,
        'who' => $it ? 'Documento condiviso con un link' : 'Document shared with a link',
        'details' => [$it ? 'Documento' : 'Document', og_count((int)$d['words'], $it ? 'parola' : 'word', $it ? 'parole' : 'words', $lang), og_date($d['updated_at'], $lang)],
        'preview' => $text ? ['text' => $text] : null,
        'key' => $d['pid'] . '|' . $d['rev'] . '|' . $d['updated_at'],
        'desc' => og_desc($text, $it ? "«{$title}», un documento di SavDocuments: aprilo nel browser, senza installare nulla." : "“{$title}”, a SavDocuments document: open it in the browser, nothing to install."),
    ];
}
