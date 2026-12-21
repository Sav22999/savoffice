<?php
/**
 * SavPhotos — what the preview of the link of an album (?a=<token>) shows: its name, who shares it, how many photos and its
 * cover (include/og-card.php). The albums live in SavDrive (savdrive/lib/photos.php). Only for an album whose link is on
 * and whose owner may use SavPhotos; otherwise null (the picture and the words of the app).
 */

declare(strict_types=1);

require_once dirname(__DIR__, 2) . '/savdrive/lib/bootstrap.php';
require_once dirname(__DIR__, 2) . '/savdrive/lib/photos.php';

function share_card(string $name, string $tok, string $lang): ?array
{
    if (!credentials()) return null;
    $a = album_public($tok);
    if (!$a) return null;
    $it = $lang === 'it';
    $o = album_out($a);
    // the cover: the one chosen, else the newest photo (album_out); a video has no picture here
    $cover = null;
    $st = db()->prepare('SELECT n.* FROM ' . t('album_items') . ' ai JOIN ' . t('nodes') . ' n ON n.id = ai.node_id LEFT JOIN ' . t('photo_meta') . " m ON m.node_id = n.id
        WHERE ai.album_id = ? AND n.trashed_at IS NULL AND n.mime LIKE 'image/%' ORDER BY n.id = ? DESC, m.taken_at DESC, n.id DESC LIMIT 1");
    $st->execute([$a['id'], (int)($a['cover_id'] ?? 0)]);
    $node = $st->fetch();
    if ($node) { $p = thumb_path($node); if ($p) $cover = ['image' => $p, 'fill' => true]; }
    $title = trim((string)$a['name']) ?: ($it ? 'Album' : 'Album');
    $owner = trim((string)$a['owner_name']);
    $photos = (int)$o['count'] - (int)$o['videos'];
    return [
        'title' => $title,
        'who' => $owner !== '' ? ($it ? 'Condiviso da ' : 'Shared by ') . $owner : ($it ? 'Album condiviso con un link' : 'Album shared with a link'),
        'details' => array_values(array_filter([$it ? 'Album' : 'Album', og_count($photos, $it ? 'foto' : 'photo', $it ? 'foto' : 'photos', $lang), $o['videos'] ? og_count((int)$o['videos'], 'video', 'video', $lang) : ''])),
        'preview' => $cover,
        'key' => $tok . '|' . $a['updated_at'] . '|' . ($node['id'] ?? 0) . '|' . $o['count'],
        'desc' => $it ? "L’album «{$title}», condiviso con SavPhotos: guardalo e scarica le foto, senza account." : "The album “{$title}”, shared with SavPhotos: look at it and download the photos, no account needed.",
    ];
}
