<?php
/**
 * SavDiagrams — what the preview of a shared link (?d=<did>) shows: the title and the picture of the diagram (its thumb;
 * include/og-card.php). Only for a diagram anybody with the link may open; otherwise null (the picture and the words of
 * the app: not even the title of a private diagram goes out).
 */

declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';
require_once __DIR__ . '/diagrams.php';

function share_card(string $name, string $did, string $lang): ?array
{
    if (!credentials()) return null;
    $b = diagram_by_did($did);
    if (!$b || dg_role($b, null) === null) return null; // the link is on, not in the bin, not suspended (dg_suspension), its owner active
    $it = $lang === 'it';
    $thumb = (string)($b['thumb'] ?? '');
    $title = trim((string)$b['title']) ?: ($it ? 'Diagramma senza titolo' : 'Untitled diagram');
    return [
        'title' => $title,
        'who' => $it ? 'Diagramma condiviso con un link' : 'Diagram shared with a link',
        'details' => [$it ? 'Diagramma' : 'Diagram', og_count((int)$b['n_items'], $it ? 'elemento' : 'shape', $it ? 'elementi' : 'shapes', $lang), og_date($b['updated_at'], $lang)],
        'preview' => str_starts_with($thumb, 'data:image/') ? ['image' => $thumb] : null,
        'key' => $b['did'] . '|' . $b['version'] . '|' . $b['updated_at'],
        'desc' => $it ? "«{$title}», un diagramma di SavDiagrams: aprilo nel browser, senza installare nulla." : "“{$title}”, a SavDiagrams diagram: open it in the browser, nothing to install.",
    ];
}
