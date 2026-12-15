<?php
/**
 * SavOffice — the service status of the suite (/status/): what every app of SavOffice needs to work (its page,
 * its database, its emails), checked by the public API (/api/status/, ../data/services.php).
 * Needs what index.php sets ($apps, $projects, $short, $strings, $stList, $L, $h, $name, $ico, $lang). The checks are
 * drawn here with "unknown" and filled by status.js; pages the server cannot check by itself are opened by the browser.
 */
if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) { http_response_code(404); return; } // a part of index.php, not a page

$S = fn(string $k): string => $h((string)$strings[$k]);
$byApp = [];
foreach ($stList as $s) $byApp[$s['project']][] = $s;
$checks = count($stList);
// what all the apps lean on: the account (the database and the emails of SavSchedules), the space of SavDrive, the SavOffice button
$base = [
    ['savschedules-db', '', $L('Account e accesso', 'Accounts and sign-in'), $L('Un solo account per tutte le app', 'One account for every app')],
    ['savschedules-mail', '', $L('Email', 'Emails'), $L('Inviti, conferme e recupero della password', 'Invitations, confirmations and password recovery')],
    ['savdrive-db', '', $L('Spazio dei file', 'File storage'), $L('Dove nascono documenti, fogli e presentazioni', 'Where documents, sheets and presentations live')],
    ['so-button', '/assets/savoffice/savoffice.js', $L('Pulsante SavOffice', 'SavOffice button'), $L('Il passaggio da un’app all’altra', 'Moving from one app to another')],
];
$stLink = fn(string $slug): string => '/apps/' . $slug . '/' . ($q !== '' ? '?lang=' . $lang : '');
?>
    <section class="wrap sthero">
        <p class="eyebrow"><img src="/icons/favicon.svg" alt="" width="22" height="22"><?= $L('Stato dei servizi', 'Service status') ?></p>
        <h1><?= $it ? 'SavOffice, <em>controllato ogni minuto</em>' : 'SavOffice, <em>checked every minute</em>' ?></h1>
        <p class="lead"><?= $L("Le $n app, il loro database, le email e l’account che condividono: se qualcosa non va, lo vedi qui.", "The $n apps, their databases, their emails and the account they share: if something is wrong, you see it here.") ?></p>
    </section>

    <section class="wrap stpage" id="status" data-api="/api/status/"
             data-checking="<?= $S('st_checking') ?>" data-up="<?= $S('st_up') ?>" data-degraded="<?= $S('st_degraded') ?>"
             data-down="<?= $S('st_down') ?>" data-unknown="<?= $S('st_unknown') ?>" data-all="<?= $S('st_all') ?>"
             data-some="<?= $S('st_some') ?>" data-fail="<?= $S('st_fail') ?>" data-at="<?= $S('st_at') ?>"
             data-texts="<?= $h(json_encode($strings['st_texts'], JSON_UNESCAPED_UNICODE)) ?>">
        <div class="stsum" data-status="unknown">
            <span class="pulse" aria-hidden="true"><i></i></span>
            <div role="status" aria-live="polite">
                <h2 id="st-title"><?= $S('st_checking') ?></h2>
                <p id="st-time"><?= $L("$n app · $checks controlli", "$n apps · $checks checks") ?></p>
            </div>
            <sav-button id="st-refresh" appearance="outline" size="sm"><?= $S('st_refresh') ?></sav-button>
        </div>

        <div class="stbase">
            <h2 class="sth"><?= $L('Le fondamenta', 'The foundations') ?></h2>
            <p class="sts"><?= $L('Quello che tutte le app usano insieme.', 'What all the apps use together.') ?></p>
            <ul>
                <?php foreach ($base as [$id, $url, $title, $note]): ?>
                    <li class="stchk" data-id="<?= $id ?>" data-status="unknown"<?= $url ? ' data-url="' . $h($url) . '"' : '' ?>>
                        <i class="dot" aria-hidden="true"></i>
                        <span class="stn"><b><?= $title ?></b><small><?= $note ?></small></span>
                        <span class="std"></span><b class="stl"><?= $S('st_unknown') ?></b>
                    </li>
                <?php endforeach; ?>
            </ul>
        </div>

        <div class="stbar">
            <h2 class="sth"><?= $L('Le app', 'The apps') ?></h2>
            <div class="stfilter" role="group" aria-label="<?= $L('Mostra', 'Show') ?>">
                <button type="button" aria-pressed="true" data-f="all"><?= $L('Tutte', 'All') ?></button>
                <button type="button" aria-pressed="false" data-f="bad"><?= $L('Con problemi', 'With problems') ?> <span class="stbad">0</span></button>
            </div>
        </div>
        <div class="stapps">
            <?php foreach ($apps as $slug => $a): $items = $byApp[$slug] ?? []; if (!$items) continue; ?>
                <details class="stapp" id="<?= $slug ?>" data-status="unknown" style="--c: <?= $a[0] ?>">
                    <summary>
                        <?= $ico($slug, 40) ?>
                        <span class="stname"><b><?= $name($slug) ?></b><small><?= $L(...$short[$slug]) ?></small></span>
                        <b class="stl"><?= $S('st_unknown') ?></b>
                        <svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
                    </summary>
                    <ul>
                        <?php foreach ($items as $s): ?>
                            <li class="stchk" data-id="<?= $h($s['id']) ?>" data-status="unknown"<?= $s['type'] === 'web' ? ' data-url="' . $h($s['url']) . '"' : '' ?>>
                                <i class="dot" aria-hidden="true"></i><span class="stn"><?= $h($s['type'] === 'web' ? $L('Pagina dell’app', 'App page') : $s[$lang]) ?></span>
                                <span class="std"></span><b class="stl"><?= $S('st_unknown') ?></b>
                            </li>
                        <?php endforeach; ?>
                    </ul>
                    <p class="stgo"><a href="<?= $h($projects[$slug]['url']) ?>"><?= $L('Apri', 'Open') ?> <?= $h($projects[$slug]['name']) ?></a><a href="<?= $stLink($slug) ?>"><?= $L('Scopri l’app', 'About the app') ?></a></p>
                </details>
            <?php endforeach; ?>
        </div>
        <p class="stnone" hidden><?= $L('Nessuna app con problemi: funziona tutto.', 'No app with problems: everything works.') ?></p>

        <div class="stapi">
            <h2 class="sth"><?= $S('st_api_h') ?></h2>
            <p class="sts"><?= $S('st_api_p') ?></p>
            <ul>
                <li><code>GET https://www.savoffice.eu/api/status/?project=savdocuments</code><span><?= $L('una sola app', 'one app') ?></span></li>
                <li><code>GET https://www.savoffice.eu/api/status/</code><span><?= $L('tutte le app di SavOffice', 'every app of SavOffice') ?></span></li>
            </ul>
            <p class="sts small"><?= $S('st_api_note') ?></p>
        </div>
    </section>
