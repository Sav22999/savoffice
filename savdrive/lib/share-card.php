<?php
/**
 * SavDrive — what the preview of a share link (?s=<token>) shows: the name of the file or folder, who shares it (as the
 * page of the link does), its size and, for a picture, the picture; for a folder what it holds (include/og-card.php).
 * Only when the link opens it now: null (the picture and the words of the app) for a token that is not good, a thing in
 * the bin, an owner who cannot use SavDrive, and a link with a release still to come or ended. The temporary links
 * (#/t/, with a password, a limit and an end) are never read here.
 */

declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';

function share_card(string $name, string $tok, string $lang): ?array
{
    if (!credentials()) return null;
    $n = pub_node($tok);
    if (!$n) return null;
    $rel = share_release($n);
    if ($rel['configured'] && !$rel['open']) return null; // waiting for its release, or no longer available
    $it = $lang === 'it';
    $folder = $n['kind'] === 'folder';
    $preview = null;
    if ($folder) {
        [$rows, $kids, $size] = pub_tree($n);
        [$bytes, $count] = $size((int)$n['id']);
        $text = [];
        $ids = $kids[(int)$n['id']] ?? [];
        usort($ids, fn($a, $b) => [$rows[$b]['kind'] === 'folder', mb_strtolower($rows[$a]['name'])] <=> [$rows[$a]['kind'] === 'folder', mb_strtolower($rows[$b]['name'])]);
        foreach (array_slice($ids, 0, 9) as $id) $text[] = ['p', ($rows[$id]['kind'] === 'folder' ? '▸ ' : '• ') . $rows[$id]['name']];
        if ($text) $preview = ['text' => $text];
        $details = [$it ? 'Cartella' : 'Folder', og_count((int)$count, 'file', $it ? 'file' : 'files', $lang), og_size((int)$bytes, $lang)];
    } else {
        if (str_starts_with((string)$n['mime'], 'image/')) { $p = thumb_path($n); if ($p) $preview = ['image' => $p, 'fill' => true]; }
        $ext = strtoupper((string)pathinfo((string)$n['name'], PATHINFO_EXTENSION));
        $details = [$ext !== '' && strlen($ext) <= 6 ? $ext : ($it ? 'File' : 'File'), og_size((int)$n['size'], $lang), og_date($n['updated_at'], $lang)];
    }
    $desc = ($rel['configured'] && $rel['show']['desc'] && $rel['desc'] !== '') ? $rel['desc'] : '';
    $title = (string)$n['name'];
    $owner = trim((string)$n['owner']);
    return [
        'title' => $title,
        'who' => $owner !== '' ? ($it ? 'Condiviso da ' : 'Shared by ') . $owner : ($it ? 'Condiviso con un link' : 'Shared with a link'),
        'details' => $details,
        'preview' => $preview,
        'key' => $tok . '|' . $n['updated_at'] . '|' . ($n['bkey'] ?? ''),
        'desc' => $desc !== '' ? $desc : ($folder
            ? ($it ? "La cartella «{$title}», condivisa con SavDrive: guardala e scarica i file, senza account." : "The folder “{$title}”, shared with SavDrive: browse it and download the files, no account needed.")
            : ($it ? "«{$title}», condiviso con SavDrive: aprilo o scaricalo, senza account." : "“{$title}”, shared with SavDrive: open or download it, no account needed.")),
    ];
}
