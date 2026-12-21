<?php
/**
 * SavSpreadsheets — what the preview of a shared link (?d=<pid>) shows: the title and the top left corner of the first
 * sheet (include/og-card.php). Only for a spreadsheet anybody with the link may open; otherwise null (the picture and
 * the words of the app: not even the title of a private spreadsheet goes out).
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
    // the first 10 rows and 5 columns of the first sheet shown, as the home draws it
    $grid = []; $bold = []; $any = false;
    foreach ((array)($p['cells'] ?? []) as $k => $c) {
        $pos = cell_pos((string)$k);
        if (!$pos || $pos[0] > 10 || $pos[1] > 5 || !isset($c['v'])) continue;
        $v = $c['v'];
        if (is_bool($v)) $v = $v ? 'TRUE' : 'FALSE';
        elseif (is_float($v)) $v = number_format($v, fmod($v, 1.0) == 0.0 ? 0 : 2, $it ? ',' : '.', $it ? '.' : ',');
        elseif (is_int($v)) $v = number_format($v, 0, '', $it ? '.' : ',');
        $grid[$pos[0] - 1][$pos[1] - 1] = (string)$v;
        if (!empty($c['s']['b'])) $bold[] = [$pos[0] - 1, $pos[1] - 1];
        $any = true;
    }
    $rows = [];
    if ($any) { $last = max(array_keys($grid)); for ($r = 0; $r <= $last; $r++) { $row = []; for ($c = 0; $c < 5; $c++) $row[] = $grid[$r][$c] ?? ''; $rows[] = $row; } }
    $title = trim((string)$d['title']) ?: ($it ? 'Foglio senza titolo' : 'Untitled spreadsheet');
    $n = max(1, (int)($p['sheets'] ?? 1));
    return [
        'title' => $title,
        'who' => $it ? 'Foglio di calcolo condiviso con un link' : 'Spreadsheet shared with a link',
        'details' => [$it ? 'Foglio di calcolo' : 'Spreadsheet', og_count($n, $it ? 'foglio' : 'sheet', $it ? 'fogli' : 'sheets', $lang), og_date($d['updated_at'], $lang)],
        'preview' => $rows ? ['grid' => $rows, 'bold' => $bold] : null,
        'key' => $d['pid'] . '|' . $d['rev'] . '|' . $d['updated_at'],
        'desc' => $it ? "«{$title}», un foglio di calcolo di SavSpreadsheets: aprilo nel browser, senza installare nulla." : "“{$title}”, a SavSpreadsheets spreadsheet: open it in the browser, nothing to install.",
    ];
}
