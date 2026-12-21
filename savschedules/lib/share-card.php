<?php
/**
 * SavSchedules — what the preview of a shared poll or sign-up sheet (?s=<pid>) shows: the title, the kind, the place and
 * its first options (include/og-card.php). Its link is for anybody by its nature (an account may only be needed to
 * answer); null (the picture and the words of the app) for one in the bin, suspended or of a blocked account. The
 * private link to change one's own answer (#/s/<pid>/<key>) keeps its key in the route and is never read here.
 */

declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';
require_once __DIR__ . '/sched.php';

function share_card(string $name, string $pid, string $lang): ?array
{
    if (!credentials()) return null;
    $s = sch_by_pid($pid);
    // as pub.get: not in the bin, not suspended, its owner active
    if (!$s || $s['deleted_at'] !== null || $s['status'] === 'suspended') return null;
    if (q('SELECT status FROM ' . t('users') . ' WHERE id = ?', [$s['owner_id']])->fetchColumn() !== 'active') return null;
    $it = $lang === 'it';
    $set = settings_of($s);
    $tz = new DateTimeZone(in_array($set['tz'] ?? '', timezone_identifiers_list(), true) ? $set['tz'] : 'Europe/Rome');
    $opts = q('SELECT starts_at, ends_at, day, label FROM ' . t('options') . ' WHERE schedule_id = ? ORDER BY COALESCE(starts_at, day), id', [$s['id']])->fetchAll();
    $days = $it ? ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'] : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    $mon = $it ? ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'] : ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    $when = static function (DateTimeImmutable $d) use ($days, $mon, $it): string { return $days[(int)$d->format('w')] . ' ' . $d->format('j') . ' ' . $mon[(int)$d->format('n') - 1]; };
    $text = [];
    if (trim((string)$s['descr']) !== '') $text[] = ['p', (string)$s['descr']];
    foreach (array_slice($opts, 0, 8) as $o) {
        $line = '';
        if ($o['starts_at']) {
            $a = (new DateTimeImmutable($o['starts_at'], new DateTimeZone('UTC')))->setTimezone($tz);
            $line = $when($a) . ', ' . $a->format('H:i');
            if ($o['ends_at']) $line .= '–' . (new DateTimeImmutable($o['ends_at'], new DateTimeZone('UTC')))->setTimezone($tz)->format('H:i');
        } elseif ($o['day']) $line = $when(new DateTimeImmutable($o['day']));
        if (trim((string)$o['label']) !== '') $line = trim($line . ($line !== '' ? ' · ' : '') . $o['label']);
        if ($line !== '') $text[] = ['p', '• ' . $line];
    }
    $kind = ['poll' => ['Sondaggio', 'Poll'], 'slots' => ['Posti da prenotare', 'Sign-up slots'], 'assign' => ['Turni', 'Assignments']][$s['kind']] ?? ['Sondaggio', 'Poll'];
    $title = trim((string)$s['title']) ?: ($it ? 'Senza titolo' : 'Untitled');
    $n = count($opts);
    return [
        'title' => $title,
        'who' => trim((string)$s['place']) !== '' ? (string)$s['place'] : ($it ? 'Rispondi anche senza account' : 'Answer even without an account'),
        'details' => [$kind[$it ? 0 : 1], og_count($n, $it ? 'opzione' : 'option', $it ? 'opzioni' : 'options', $lang), $s['status'] === 'closed' ? ($it ? 'Chiuso' : 'Closed') : ($it ? 'Aperto' : 'Open')],
        'preview' => $text ? ['text' => $text] : null,
        'key' => $s['pid'] . '|' . $s['updated_at'] . '|' . $s['status'],
        'desc' => og_desc($text, $it ? "«{$title}»: scegli le date che vanno bene per te, anche senza account (SavSchedules)." : "“{$title}”: pick the times that work for you, even without an account (SavSchedules)."),
    ];
}
