<?php
/**
 * SavPresentations — what the preview of a shared link (?d=<uid>) shows: the title, the pages and the words of the first
 * page anybody may see (include/og-card.php). Only for a presentation anybody with the link may open; otherwise null (the
 * picture and the words of the app: not even the title of a private presentation goes out).
 */

declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';
require_once __DIR__ . '/decks.php';

function share_card(string $name, string $uid, string $lang): ?array
{
    if (!credentials()) return null;
    $d = deck_by_uid($uid);
    // as require_deck() for a person without an account: the link is on, active (not in the bin, not suspended), its owner too
    if (!$d || deck_role($d, null) === '' || $d['status'] !== 'active' || $d['owner_status'] !== 'active') return null;
    $it = $lang === 'it';
    $acc = page_access($d, null, 'viewer');
    $st = db()->prepare('SELECT sid, data FROM ' . t('slides') . ' WHERE deck_id = ? ORDER BY pos');
    $st->execute([$d['id']]);
    $n = 0; $text = [];
    foreach ($st->fetchAll() as $s) {
        if (page_role($acc, (string)$s['sid']) === '') continue; // hidden from who has only the link
        $n++;
        if ($n > 1) continue;
        // the words of the first page, from the top: titles as headings
        $els = (array)(json_decode((string)$s['data'], true)['els'] ?? []);
        uasort($els, fn($a, $b) => ($a['y'] ?? 0) <=> ($b['y'] ?? 0));
        foreach ($els as $e) {
            if (($e['t'] ?? '') !== 'text' || empty($e['html'])) continue;
            $one = og_text_of([(string)$e['html']], 4);
            $head = in_array($e['role'] ?? '', ['title', 'heading', 'big'], true);
            foreach ($one as [$k, $t]) $text[] = [$head ? 'h' : $k, $t];
        }
    }
    $title = trim((string)$d['title']) ?: ($it ? 'Presentazione senza titolo' : 'Untitled presentation');
    return [
        'title' => $title,
        'who' => $it ? 'Presentazione condivisa con un link' : 'Presentation shared with a link',
        'details' => [$it ? 'Presentazione' : 'Presentation', og_count($n, $it ? 'pagina' : 'slide', $it ? 'pagine' : 'slides', $lang), og_date($d['updated_at'], $lang)],
        'preview' => $text ? ['text' => array_slice($text, 0, 10)] : null,
        'key' => $d['uid'] . '|' . $d['seq'] . '|' . $d['updated_at'],
        'desc' => og_desc($text, $it ? "«{$title}», una presentazione di SavPresentations: guardala nel browser, senza installare nulla." : "“{$title}”, a SavPresentations presentation: watch it in the browser, nothing to install."),
    ];
}
