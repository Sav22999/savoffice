<?php
/**
 * SavWhiteboard — what the preview of a shared link (?b=<bid>) shows: the title and the picture of the board (its thumb;
 * include/og-card.php). Only for a board anybody with the link may open; otherwise null (the picture and the words of the
 * app: not even the title of a private board goes out).
 */

declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';
require_once __DIR__ . '/boards.php';
require_once dirname(__DIR__, 2) . '/identity/moderation.php';

function share_card(string $name, string $bid, string $lang): ?array
{
    if (!credentials()) return null;
    if (mod_app() === null) mod_setup('savwhiteboard', 'wb_'); // as api/: the suspended boards
    $bid = valid_code($bid);
    if ($bid === '') return null;
    // what board_for() lets a person without an account open: the link is on, not in the bin, its owner active, not suspended
    $b = q('SELECT b.*, o.status AS owner_status FROM ' . t('wb_boards') . ' b JOIN ' . t('users') . ' o ON o.id = b.user_id WHERE b.bid = ?', [$bid])->fetch();
    if (!$b || $b['trashed_at'] || $b['owner_status'] !== 'active' || ($b['visibility'] ?? 'private') !== 'link' || board_suspension((int)$b['id'])) return null;
    $it = $lang === 'it';
    $thumb = (string)($b['thumb'] ?? '');
    $title = trim((string)$b['title']) ?: ($it ? 'Lavagna senza titolo' : 'Untitled board');
    return [
        'title' => $title,
        'who' => $it ? 'Lavagna condivisa con un link' : 'Board shared with a link',
        'details' => [$it ? 'Lavagna' : 'Whiteboard', og_count((int)$b['n_items'], $it ? 'elemento' : 'item', $it ? 'elementi' : 'items', $lang), og_date($b['updated_at'], $lang)],
        'preview' => str_starts_with($thumb, 'data:image/') ? ['image' => $thumb] : null,
        'key' => $b['bid'] . '|' . $b['version'] . '|' . $b['updated_at'],
        'desc' => $it ? "«{$title}», una lavagna di SavWhiteboard: aprila nel browser, senza installare nulla." : "“{$title}”, a SavWhiteboard board: open it in the browser, nothing to install.",
    ];
}
