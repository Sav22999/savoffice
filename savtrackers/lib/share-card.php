<?php
/**
 * SavTrackers — what the preview of a read-only link shows: a tracker (?s=<code>: its name, how many items and the first
 * ones, or the photo of one) or an item (?si=<code>: its title, its photo or its first fields; include/og-card.php).
 * Only for a link that is on, not in the bin, not suspended and of an active account; otherwise null (the picture and
 * the words of the app).
 */

declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';
require_once __DIR__ . '/trackers.php';
require_once dirname(__DIR__, 2) . '/identity/moderation.php';

function share_card(string $name, string $code, string $lang): ?array
{
    if (!credentials()) return null;
    if (mod_app() === null) mod_setup('savtrackers', 'tracker_'); // as api/: the suspended trackers and items
    $code = id_of($code, 24);
    if ($code === '') return null;
    $it = $lang === 'it';
    $item = null;
    if ($name === 'si') {
        $item = q('SELECT * FROM ' . t('tracker_items') . ' WHERE share_code = ? AND deleted_at IS NULL', [$code])->fetch();
        if (!$item || mod_is_suspended('item', (int)$item['id'])) return null;
        $t = q('SELECT * FROM ' . t('tracker_trackers') . ' WHERE id = ? AND deleted_at IS NULL', [$item['tracker_id']])->fetch();
    } else $t = q('SELECT * FROM ' . t('tracker_trackers') . ' WHERE share_code = ? AND deleted_at IS NULL', [$code])->fetch();
    if (!$t || mod_is_suspended('tracker', (int)$t['id'])) return null;
    if (q('SELECT status FROM ' . t('users') . ' WHERE id = ?', [$t['owner_id']])->fetchColumn() !== 'active') return null;
    $fields = (array)(json_decode((string)$t['fields'], true) ?: []);
    $photo = static function (array $data) use ($fields): ?array {
        $pid = cover_of($fields, $data);
        if (!$pid || !preg_match('/^[A-Za-z0-9_-]{6,40}$/', $pid)) return null;
        $p = photo_path($pid);
        return is_file($p) ? ['image' => $p, 'fill' => true] : null;
    };
    $tname = trim((string)$t['name']) ?: ($it ? 'Raccolta' : 'Tracker');
    if ($item) {
        $data = (array)(json_decode((string)$item['data'], true) ?: []);
        $text = [];
        foreach ($fields as $f) {
            $v = $data[$f['k'] ?? ''] ?? null;
            if (!is_scalar($v) || trim((string)$v) === '' || in_array($f['type'] ?? '', ['photos', 'file', 'files'], true)) continue;
            $text[] = ['p', trim((string)($f['label'] ?? '')) . ': ' . (is_bool($v) ? ($v ? '✓' : '—') : $v)];
            if (count($text) >= 8) break;
        }
        $title = trim((string)$item['title']) ?: ($it ? 'Senza titolo' : 'Untitled');
        return [
            'title' => $title, 'who' => $tname,
            'details' => [$it ? 'Elemento di una raccolta' : 'Tracker item', og_date($item['updated_at'], $lang)],
            'preview' => $photo($data) ?? ($text ? ['text' => $text] : null),
            'key' => 'si|' . $code . '|' . $item['updated_at'],
            'desc' => og_desc($text, $it ? "«{$title}», da «{$tname}» (SavTrackers): guardalo nel browser, senza account." : "“{$title}”, from “{$tname}” (SavTrackers): see it in the browser, no account needed."),
        ];
    }
    $count = (int)q('SELECT COUNT(*) FROM ' . t('tracker_items') . ' WHERE tracker_id = ? AND deleted_at IS NULL', [$t['id']])->fetchColumn();
    $rows = q('SELECT title, data FROM ' . t('tracker_items') . ' WHERE tracker_id = ? AND deleted_at IS NULL ORDER BY updated_at DESC LIMIT 30', [$t['id']])->fetchAll();
    $preview = null;
    foreach ($rows as $r) if ($preview = $photo((array)(json_decode((string)$r['data'], true) ?: []))) break;
    if (!$preview) {
        $text = [];
        foreach (array_slice($rows, 0, 9) as $r) if (trim((string)$r['title']) !== '') $text[] = ['p', '• ' . $r['title']];
        if ($text) $preview = ['text' => $text];
    }
    return [
        'title' => $tname,
        'who' => $it ? 'Raccolta condivisa con un link' : 'Tracker shared with a link',
        'details' => [$it ? 'Raccolta' : 'Tracker', og_count($count, $it ? 'elemento' : 'item', $it ? 'elementi' : 'items', $lang), og_date($t['updated_at'], $lang)],
        'preview' => $preview,
        'key' => 's|' . $code . '|' . $t['updated_at'] . '|' . $count,
        'desc' => $it ? "«{$tname}», una raccolta di SavTrackers: guardala nel browser, senza account." : "“{$tname}”, a SavTrackers tracker: see it in the browser, no account needed.",
    ];
}
