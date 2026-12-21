<?php
/**
 * SavBooks — what the preview of a shared link (?d=<pid>) shows: the title, the author and the cover of the book (or its
 * first lines, without a cover; include/og-card.php). Only for a book anybody with the link may open; otherwise null (the
 * picture and the words of the app: not even the title of a private book goes out).
 */

declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';
require_once __DIR__ . '/docs.php';

function share_card(string $name, string $pid, string $lang): ?array
{
    if (!credentials()) return null;
    $d = doc_by_pid($pid);
    if (!$d || doc_role($d, null) === null) return null;
    $it = $lang === 'it';
    $p = json_decode((string)$d['preview'], true) ?: [];
    $book = (array)($p['settings']['book'] ?? []);
    $preview = null;
    $cover = (string)($book['cover'] ?? '');
    if (preg_match('/^[a-f0-9]{24}$/', $cover)) {
        $st = db()->prepare('SELECT data FROM ' . t('images') . ' WHERE id = ? AND doc_id = ?');
        $st->execute([$cover, $d['id']]);
        $bin = $st->fetchColumn();
        $img = $bin ? @imagecreatefromstring((string)$bin) : null;
        if ($img) $preview = ['image' => $img, 'fill' => true];
    }
    $text = og_text_of((array)($p['blocks'] ?? []));
    if (!$preview && $text) $preview = ['text' => $text];
    $title = trim((string)$d['title']) ?: ($it ? 'Libro senza titolo' : 'Untitled book');
    $author = trim((string)($book['author'] ?? ''));
    return [
        'title' => $title,
        'who' => $author !== '' ? $author : ($it ? 'Libro condiviso con un link' : 'Book shared with a link'),
        'details' => [$it ? 'Libro' : 'Book', og_count((int)$d['words'], $it ? 'parola' : 'word', $it ? 'parole' : 'words', $lang), og_date($d['updated_at'], $lang)],
        'preview' => $preview,
        'key' => $d['pid'] . '|' . $d['rev'] . '|' . $d['updated_at'],
        'desc' => og_desc($text, $it ? "«{$title}»" . ($author !== '' ? " di {$author}" : '') . ', un libro di SavBooks: leggilo nel browser.' : "“{$title}”" . ($author !== '' ? " by {$author}" : '') . ', a SavBooks book: read it in the browser.'),
    ];
}
