<?php
/**
 * SavCalendar — what the preview of the link of a calendar (?l=<token>, anyone with the link) shows: its name, who keeps
 * it (as the page of the link does) and the next events (include/og-card.php). Only for a link that is on, of an active
 * account and a calendar not suspended; otherwise null (the picture and the words of the app). The invitations, the feeds
 * and the page of a guest are other links, never read here.
 */

declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';
require_once dirname(__DIR__, 2) . '/savschedules/lib/sched.php'; // q() and the helpers it shares, as in api/
require_once __DIR__ . '/cal.php'; // with the moderation of the app (mod_setup)

function share_card(string $name, string $token, string $lang): ?array
{
    if (!credentials() || !preg_match('/^[a-f0-9]{32}$/', $token)) return null;
    // as link_calendar() of api/: the link is on, a calendar of the app (not a subscription), its owner active, not suspended
    $c = q('SELECT c.*, u.name owner_name, u.status ustatus FROM ' . t('cal_calendars') . ' c JOIN ' . t('users') . " u ON u.id = c.user_id
        WHERE c.link_token = ? AND c.link_role <> 'none' AND c.kind = 'local'", [$token])->fetch();
    if (!$c || $c['ustatus'] !== 'active' || cal_suspension('calendar', (int)$c['id'])) return null;
    $it = $lang === 'it';
    $tz = new DateTimeZone(in_array($c['tz'], timezone_identifiers_list(), true) ? $c['tz'] : 'UTC');
    // the next events of the 60 days to come that happen once (a repeated one would need its rule: left out here)
    $hidden = cal_hidden_events([(int)$c['id']]);
    $rows = q('SELECT uid, title, all_day, starts_at FROM ' . t('cal_events') . " WHERE calendar_id = ? AND rrule = '' AND recur_id IS NULL AND status <> 'cancelled' AND starts_at >= ? AND starts_at < ? ORDER BY starts_at LIMIT 30",
        [$c['id'], gmdate('Y-m-d H:i:s', time() - 3600), gmdate('Y-m-d H:i:s', time() + 60 * 86400)])->fetchAll();
    $days = $it ? ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'] : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    $mon = $it ? ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'] : ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    $text = [];
    if (trim((string)$c['descr']) !== '') $text[] = ['p', (string)$c['descr']];
    foreach ($rows as $e) {
        if (isset($hidden[$c['id'] . ' ' . $e['uid']]) || trim((string)$e['title']) === '') continue;
        $d = (new DateTimeImmutable($e['starts_at'], new DateTimeZone('UTC')))->setTimezone($tz);
        $text[] = ['p', '• ' . $days[(int)$d->format('w')] . ' ' . $d->format('j') . ' ' . $mon[(int)$d->format('n') - 1] . ($e['all_day'] ? '' : ', ' . $d->format('H:i')) . ' · ' . $e['title']];
        if (count($text) >= 8) break;
    }
    $title = trim((string)$c['name']) ?: ($it ? 'Calendario' : 'Calendar');
    $role = ['view' => ['Solo da guardare', 'View only'], 'add' => ['Si possono aggiungere eventi', 'Anyone can add events'], 'edit' => ['Si può modificare', 'Anyone can edit']][$c['link_role']] ?? ['', ''];
    return [
        'title' => $title,
        'who' => trim((string)$c['owner_name']) !== '' ? (string)$c['owner_name'] : ($it ? 'Calendario condiviso con un link' : 'Calendar shared with a link'),
        'details' => [$it ? 'Calendario condiviso' : 'Shared calendar', $role[$it ? 0 : 1]],
        'preview' => $text ? ['text' => $text] : null,
        'key' => $c['cid'] . '|' . $c['link_role'] . '|' . md5(json_encode($text)) . '|' . gmdate('Y-m-d'),
        'desc' => og_desc($text, $it ? "«{$title}», un calendario condiviso con SavCalendar: guardalo nel browser, senza account." : "“{$title}”, a calendar shared with SavCalendar: see it in the browser, no account needed."),
    ];
}
