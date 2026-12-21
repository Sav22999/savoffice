<?php
/**
 * SavChats — what a report shows, for the master admins only (SavOffice Admin → SavChats → Reports → Look at it).
 *
 * The chats are encrypted end to end: the server cannot read them, nor can an administrator. A report carries only what the
 * person who reported chose to show (the messages their own browser opened, as plain text, the names of files and, if they
 * chose it, the small previews of pictures: ch_disclosed, written by report.add in api/index.php). This page shows that and
 * nothing else, and writes down that a master looked (mod_report_seen, the log of Admin). A message that came franked and
 * checked (frank_check in api/index.php) is marked verified: its sender really sent exactly that to who reported it, at
 * that time of the server. The others (sent by an older SavChats, the reporter's own) are marked not verifiable.
 */

declare(strict_types=1);
require_once dirname(__DIR__) . '/include/maintenance-gate.php';
require __DIR__ . '/lib/bootstrap.php';
require dirname(__DIR__) . '/identity/moderation.php';

header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');
header('X-Frame-Options: DENY');
header('X-Robots-Tag: noindex, nofollow');
header('Cache-Control: no-store');
header("Content-Security-Policy: default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
header('Content-Type: text/html; charset=utf-8');

mod_setup('savchats', 'ch_');
$u = credentials() ? current_user() : null;
$it = $u ? ($u['ui_lang'] ?? '') === 'it' : str_starts_with(strtolower((string)($_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? '')), 'it');
$T = static fn(string $en, string $itw): string => $it ? $itw : $en;
$e = static fn($s): string => htmlspecialchars((string)$s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
$fid = static fn(string $id): string => strlen($id) === 8 ? substr($id, 0, 4) . ' ' . substr($id, 4) : $id;

function page(string $title, string $body, bool $it): void
{
    echo '<!doctype html><html lang="' . ($it ? 'it' : 'en') . '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">'
        . '<title>' . htmlspecialchars($title, ENT_QUOTES, 'UTF-8') . '</title><style>
:root{color-scheme:light dark;--bg:#f6f7fb;--card:#fff;--line:#dde1ea;--muted:#5d6577;--me:#e7eefc;--them:#fff;--warn:#fff4d6;--warnl:#e5c56a;--red:#b42318}
@media (prefers-color-scheme:dark){:root{--bg:#14161c;--card:#1d2029;--line:#323746;--muted:#a3aabb;--me:#22304d;--them:#1d2029;--warn:#3a3020;--warnl:#7a6224;--red:#ff8a80}}
body{margin:0;background:var(--bg);font:15px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;color:CanvasText}
main{max-width:46rem;margin:0 auto;padding:1.5rem 1rem 3rem}h1{font-size:1.3rem;margin:0 0 .3rem}.muted{color:var(--muted);font-size:.88rem}
.card{background:var(--card);border:1px solid var(--line);border-radius:.8rem;padding:1rem 1.1rem;margin:1rem 0}
.warn{background:var(--warn);border-color:var(--warnl)}dl{display:grid;grid-template-columns:max-content 1fr;gap:.3rem 1rem;margin:0}dt{color:var(--muted)}dd{margin:0;overflow-wrap:anywhere}
.msg{border:1px solid var(--line);border-radius:.8rem;padding:.6rem .8rem;margin:.55rem 0;background:var(--them)}.msg.rep{border-left:4px solid var(--red)}.msg.me{background:var(--me)}
.head{display:flex;gap:.6rem;flex-wrap:wrap;align-items:baseline;font-size:.85rem}.head b{font-size:.92rem}.text{white-space:pre-wrap;overflow-wrap:anywhere;margin-top:.25rem}
.files{display:flex;flex-wrap:wrap;gap:.5rem;margin-top:.45rem}.file{border:1px dashed var(--line);border-radius:.5rem;padding:.35rem .5rem;font-size:.82rem;max-width:15rem}
.file img{display:block;max-width:14rem;max-height:14rem;border-radius:.35rem;margin-bottom:.3rem}.tag{font-size:.72rem;border:1px solid var(--line);border-radius:1rem;padding:0 .45rem;color:var(--muted)}
.ok{color:#fff;background:#18794e;border-color:#18794e}.nok{color:var(--muted);border-style:dashed}.shown{margin-top:.4rem;padding-top:.35rem;border-top:1px dashed var(--line)}
</style></head><body><main>' . $body . '</main></body></html>';
    exit;
}

if (!$u || $u['status'] !== 'active' || !is_master($u)) {
    http_response_code(403);
    page('SavChats', '<h1>' . $T('Only for the administrators', 'Solo per gli amministratori') . '</h1><p class="muted">' . $T('Sign in to SavOffice Admin with a master account.', 'Accedi a SavOffice Admin con un account master.') . '</p>', $it);
}

$rep = mod_report_get((int)($_GET['id'] ?? 0));
$d = $rep && $rep['content_id'] !== null ? q_one('SELECT * FROM ' . t('ch_disclosed') . ' WHERE id = ?', [(int)$rep['content_id']]) : null;
if (!$rep || !$d) {
    http_response_code(404);
    page('SavChats', '<h1>' . $T('Report not found', 'Segnalazione non trovata') . '</h1>', $it);
}

function q_one(string $sql, array $args): ?array
{
    $st = db()->prepare($sql);
    $st->execute($args);
    return $st->fetch() ?: null;
}

mod_report_seen((int)$rep['id']);
mod_audit($u, 'view', 'report #' . (int)$rep['id'], 'SavChats');

$o = json_decode((string)$d['data'], true);
$acc = static fn($id) => $id !== null ? q_one('SELECT id, name, email, status FROM ' . t('users') . ' WHERE id = ?', [(int)$id]) : null;
$who = $acc($d['reported']);
$by = $acc($d['reporter']);
$when = static fn(int $ms): string => $ms > 0 ? gmdate('Y-m-d H:i:s', intdiv($ms, 1000)) . ' UTC' : '—';
$size = static function (int $b): string {
    foreach (['B', 'KB', 'MB', 'GB'] as $i => $u) if ($b < 1024 ** ($i + 1) || $u === 'GB') return round($b / 1024 ** $i, $i ? 1 : 0) . ' ' . $u;
    return $b . ' B';
};
$reasons = ['illegal' => ['Illegal or against the rules', 'Illecito o contro le regole'], 'phishing' => ['Phishing or a scam', 'Phishing o truffa'], 'spam' => ['Spam', 'Spam'],
    'abuse' => ['Abusive, hateful or violent', 'Offensivo, d’odio o violento'], 'copyright' => ['Copyright infringement', 'Violazione del diritto d’autore'],
    'privacy' => ['Someone’s private data', 'Dati personali di qualcuno'], 'malware' => ['Malware', 'Malware'], 'csam' => ['Material that exploits minors', 'Materiale che sfrutta minori'], 'other' => ['Something else', 'Altro']];
$rs = $reasons[$rep['reason']] ?? [$rep['reason'], $rep['reason']];

$out = '<h1>' . $T('SavChats · report', 'SavChats · segnalazione') . ' #' . (int)$rep['id'] . '</h1>'
    . '<div class="muted">' . $e($rep['created_at']) . ' UTC · ' . $e($rep['status'] === 'open' ? $T('To decide', 'Da decidere') : $T('Decided', 'Decisa') . ($rep['action'] !== '' ? ': ' . $rep['action'] : '')) . '</div>'
    . '<div class="card warn">' . $T('SavChats is encrypted end to end: SavOffice cannot read any chat. What follows is only what the person who reported chose to show, from their own copy of the chat. A message marked «verified» is proved (message franking) to be exactly what its sender sent to the person who reported it, at the time of the server shown. A message marked «not verifiable» (sent by an older SavChats, or written by the person who reported) is only their account of it.',
        'SavChats è cifrato end-to-end: SavOffice non può leggere nessuna chat. Quello che segue è solo ciò che chi ha segnalato ha scelto di mostrare, dalla propria copia della chat. Un messaggio segnato «verificato» è dimostrato (message franking) essere esattamente ciò che il mittente ha inviato a chi segnala, all’ora del server indicata. Un messaggio segnato «non verificabile» (inviato da una SavChats precedente, o scritto da chi segnala) è solo il suo racconto.') . '</div>'
    . '<div class="card"><dl>'
    . '<dt>' . $T('Reported', 'Segnalato') . '</dt><dd><b>SavChats ' . $e($fid((string)($o['who'] ?? ''))) . '</b>' . ($who ? ' · ' . $e($who['name']) . ' · ' . $e($who['email']) . ($who['status'] !== 'active' ? ' <span class="tag">' . $e($who['status']) . '</span>' : '') : ' · ' . $T('account deleted', 'account eliminato')) . '</dd>'
    . '<dt>' . $T('By', 'Da') . '</dt><dd>SavChats ' . $e($fid((string)($o['me'] ?? ''))) . ($by ? ' · ' . $e($by['email']) : ' · ' . $T('account deleted', 'account eliminato')) . '</dd>'
    . '<dt>' . $T('Where', 'Dove') . '</dt><dd>' . (($o['kind'] ?? '') === 'group' ? $T('Group', 'Gruppo') . ' «' . $e($o['group'] ?? '') . '» · ' . (int)($o['members'] ?? 0) . ' ' . $T('people', 'persone') : $T('Chat between two people', 'Chat tra due persone')) . '</dd>'
    . '<dt>' . $T('Reason', 'Motivo') . '</dt><dd>' . $e($rs[$it ? 1 : 0]) . '</dd>'
    . ($rep['note'] !== '' ? '<dt>' . $T('Details', 'Dettagli') . '</dt><dd style="white-space:pre-wrap">' . $e($rep['note']) . '</dd>' : '')
    . '</dl></div>';

if (!is_array($o)) {
    $out .= '<div class="card muted">' . $T('The messages shown with this report were deleted ' . REPORT_KEEP_DAYS . ' days after it was decided.', 'I messaggi mostrati con questa segnalazione sono stati eliminati ' . REPORT_KEEP_DAYS . ' giorni dopo la decisione.') . '</div>';
    page('SavChats #' . (int)$rep['id'], $out, $it);
}

$names = is_array($o['names'] ?? null) ? $o['names'] : [];
$label = static function (string $id) use ($o, $names, $fid, $T, $e): string {
    $n = isset($names[$id]) ? ' · ' . $e($names[$id]) : '';
    if ($id === ($o['who'] ?? '')) return '<b>' . $e($fid($id)) . $n . '</b> <span class="tag">' . $T('reported', 'segnalato') . '</span>';
    if ($id === ($o['me'] ?? '')) return '<b>' . $e($fid($id)) . '</b> <span class="tag">' . $T('who reported', 'chi segnala') . '</span>';
    return '<b>' . $e($fid($id)) . $n . '</b>';
};
$msgs = is_array($o['msgs'] ?? null) ? $o['msgs'] : [];
$out .= '<h2 style="font-size:1.05rem;margin:1.4rem 0 .2rem">' . $T('Messages shown', 'Messaggi mostrati') . ' (' . count($msgs) . ')</h2>'
    . '<div class="muted">' . $T('Names are the ones the person who reported sees; times as their device recorded them.', 'I nomi sono quelli che vede chi ha segnalato; gli orari come li ha registrati il suo dispositivo.') . '</div>';
if (!$msgs) $out .= '<div class="card muted">' . $T('No message: the report is about the person or the group.', 'Nessun messaggio: la segnalazione riguarda la persona o il gruppo.') . '</div>';
foreach ($msgs as $m) {
    $from = (string)($m['from'] ?? '');
    $cls = $from === ($o['who'] ?? '') ? ' rep' : ($from === ($o['me'] ?? '') ? ' me' : '');
    $files = '';
    foreach ((is_array($m['files'] ?? null) ? $m['files'] : []) as $f) {
        $th = (string)($f['thumb'] ?? '');
        $img = preg_match('#^data:image/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$#', $th) ? '<img alt="" src="' . $e($th) . '">' : '';
        $files .= '<div class="file">' . $img . $e($f['name'] ?? '') . '<div class="muted">' . $e($f['mime'] ?? '') . ' · ' . $e($size((int)($f['size'] ?? 0))) . '</div></div>';
    }
    $ok = !empty($m['ok']);
    $extra = '';
    if (!empty($m['poll']) && is_array($m['poll'])) $extra .= '<div class="text">📊 ' . $e($m['poll']['q'] ?? '') . "\n" . implode("\n", array_map(fn($x) => '• ' . $e($x), (array)($m['poll']['opts'] ?? []))) . '</div>';
    if (!empty($m['loc']) && is_array($m['loc'])) $extra .= '<div class="text">📍 ' . $e(($m['loc']['name'] ?? '') . ' ' . ($m['loc']['lat'] ?? '') . ', ' . ($m['loc']['lon'] ?? '')) . '</div>';
    foreach (['card' => '🪪', 'inv' => '🔗'] as $k => $ic) if (!empty($m[$k])) $extra .= '<div class="text">' . $ic . ' ' . $e($m[$k]) . '</div>';
    $out .= '<div class="msg' . $cls . '"><div class="head">' . $label($from)
        . '<span class="muted">' . $e($ok && !empty($m['ts']) ? $m['ts'] . ' UTC · ' . $T('server', 'server') : $when((int)($m['at'] ?? 0))) . '</span>'
        . ($ok ? '<span class="tag ok" title="' . $e($T('Its sender sent exactly this to the person who reported it (message franking).', 'Il mittente ha inviato esattamente questo a chi segnala (message franking).')) . '">✓ ' . $T('verified', 'verificato') . '</span>'
            : '<span class="tag nok">' . ($from === ($o['me'] ?? '') ? $T('their own message', 'messaggio suo') : $T('not verifiable', 'non verificabile')) . '</span>')
        . (!empty($m['edited']) ? '<span class="tag">' . $T('edited', 'modificato') . '</span>' : '') . '</div>'
        . (($m['text'] ?? '') !== '' ? '<div class="text">' . $e($m['text']) . '</div>' : '') . $extra . ($files !== '' ? '<div class="files">' . $files . '</div>' : '')
        . (isset($m['shown']) ? '<div class="shown"><span class="tag nok">' . $T('as the person who reported sees it now (edited later?): not verifiable', 'come lo vede ora chi segnala (modificato dopo?): non verificabile') . '</span><div class="text">' . $e($m['shown']) . '</div></div>' : '')
        . '</div>';
}
page('SavChats #' . (int)$rep['id'], $out, $it);
