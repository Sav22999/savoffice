<?php
/**
 * SavOffice — the guide (/help/…), included by index.php, which has already read what is asked ($hApp, $hArt,
 * $hQ, $hArticle from help/lib.php) and loaded the data of the suite ($apps, $projects, $L, $h, $lang, $it, $q).
 *   /help/                 the search and the apps
 *   /help/?q=…(&app=…)     what the search finds (help.js shows it while typing, too)
 *   /help/<app>/           the articles of an app, by category
 *   /help/<app>/<slug>/    an article, its contents, its rating, the articles near it
 * The articles and the search are in help/lib.php; the ratings go to help/api/; the admin area is the admin portal, /admin/help/.
 */
if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) { http_response_code(404); return; } // a part of index.php, not a page

$keep = $q !== '' ? '?lang=' . $lang : '';
$hk = fn(string $a = '', string $s = ''): string => help_url($a, $s) . $keep;
/** The colour of an app; one in testing is not among the apps of the site yet: the colour of its manifest. */
$colour = function (string $a) use ($apps): string {
    if ($a === HELP_SUITE) return '#6066ef';
    if (isset($apps[$a][0])) return $apps[$a][0];
    $m = help_private($a) ? json_decode((string)@file_get_contents(dirname(__DIR__) . "/$a/manifest.webmanifest"), true) : null;
    return is_array($m) && preg_match('/^#[0-9a-fA-F]{6}$/', (string)($m['theme_color'] ?? '')) ? $m['theme_color'] : '#6066ef';
};
$appIcon = fn(string $a, int $s = 40): string => '<img src="' . ($a === HELP_SUITE || $a === HELP_ADMIN ? '' : '/' . $a) . '/icons/favicon.svg" alt="" width="' . $s . '" height="' . $s . '">';
// the name as the logos page writes it next to an icon: "Sav" regular, the rest in bold, joined (one element, so that a
// component that spaces its children, like sav-breadcrumb-item, does not split it)
$appName = fn(string $a): string => $a === HELP_ADMIN ? '<span class="an"><b>' . $h(help_app_name($a, null, $lang)) . '</b></span>'
    : '<span class="an"><span class="sav">Sav</span><b>' . $h(substr(help_app_name($a, $projects), 3)) . '</b></span>';
$catName = fn(string $c): string => $h(HELP_CATEGORIES[$c][$it ? 1 : 0] ?? $c);
$count = fn(string $a): int => count(help_all()[$a] ?? []);
$tagline = fn(string $a): string => $a === HELP_SUITE ? $L('Account, installazione, impostazioni e tutto ciò che le app hanno in comune', 'Account, installing, settings and everything the apps share')
    : ($a === HELP_ADMIN ? $L('Il portale di amministrazione: utenti, backup e guida. Lo vedono solo gli amministratori.', 'The admin portal: users, backups and the guide. Only the administrators see it.')
    : (help_private($a) ? $L('App in test: la vedono solo gli amministratori.', 'App in testing: only the administrators see it.') : $h($projects[$a][$lang][0] ?? '')));
/** The mark of an app in testing, next to its name. */
$testing = fn(string $a): string => $a !== HELP_ADMIN && help_private($a) ? ' <sav-badge size="sm" appearance="soft" variant="warning">' . $L('In test', 'In testing') . '</sav-badge>' : '';
/** The search box: the whole guide, or one app. */
$searchBox = function (string $scope = '') use ($L, $h, $hQ, $lang, $q, $it, $projects): string {
    $ph = $scope === '' ? $L('Cerca nella guida: «condividere», «tema scuro», «esportare in PDF»…', 'Search the guide: “share”, “dark theme”, “export to PDF”…')
        : ($it ? 'Cerca nella guida di ' : 'Search the guide to ') . $h(help_app_name($scope, $projects)) . '…';
    return '<form class="hsearch" action="/help/" method="get" role="search" data-scope="' . $h($scope) . '" data-lang="' . $lang . '">'
        . '<sav-input type="search" name="q" size="lg" pill clearable value="' . $h($hQ) . '" placeholder="' . $ph . '" aria-label="' . $L('Cerca nella guida', 'Search the guide') . '" autocomplete="off" enterkeyhint="search">'
        . '<sav-icon slot="prefix" name="search"></sav-icon></sav-input>'
        . ($scope !== '' ? '<input type="hidden" name="in" value="' . $h($scope) . '">' : '') . ($q !== '' ? '<input type="hidden" name="lang" value="' . $lang . '">' : '')
        . '<noscript><button type="submit">' . $L('Cerca', 'Search') . '</button></noscript>'
        . '<div class="hlive" hidden aria-live="polite"></div></form>';
};
/** A row of a list of articles. */
$row = function (array $a, string $snippet = '') use ($h, $hk, $L, $appIcon): string {
    $other = !empty($a['fallback']) ? ' <sav-badge size="sm" appearance="soft" variant="neutral">' . ($a['lang'] === 'it' ? 'IT' : 'EN') . '</sav-badge>' : '';
    $draft = ($a['status'] ?? '') !== 'published' ? ' <sav-badge size="sm" appearance="soft" variant="warning">' . $h($a['status']) . '</sav-badge>' : '';
    return '<li><a href="' . $h($hk($a['app'], $a['slug'])) . '"><b>' . $h($a['title']) . $other . $draft . '</b>'
        . ($snippet !== '' ? '<span class="snip">' . $snippet . '</span>' : ($a['summary'] !== '' ? '<span>' . $h($a['summary']) . '</span>' : '')) . '</a></li>';
};
$crumbs = function (array $items) use ($h, $L): string {
    $out = '<sav-breadcrumb class="hcrumbs" label="' . $L('Sei qui', 'You are here') . '">';
    $last = count($items) - 1;
    foreach ($items as $i => [$text, $href]) $out .= '<sav-breadcrumb-item' . ($i < $last && $href ? ' href="' . $h($href) . '"' : '') . '>' . $text . '</sav-breadcrumb-item>';
    return $out . '</sav-breadcrumb>';
};
$home = [$L('Guida', 'Help'), $hk()];
?>
<div class="help" data-lang="<?= $lang ?>">
<script type="application/json" id="help-icons"><?= json_encode(array_intersect_key(help_icons(), array_flip(['search', 'external-link', 'mail', 'activity', 'book-open', 'star', 'x', 'info', 'circle-check', 'circle-alert', 'triangle-alert', 'octagon-alert', 'shield', 'shield-check', 'chevron-right', 'chevron-left', 'chevron-down', 'chevron-up', 'home', 'check', 'lightbulb', 'circle-help'])), JSON_UNESCAPED_SLASHES | JSON_HEX_TAG) ?></script>
<?php if ($hQ !== ''): // ------------------------------------------------ what the search finds
    $found = help_search($hQ, $lang, $hApp, 60);
    $byApp = [];
    foreach ($found as [$a]) $byApp[$a['app']] = ($byApp[$a['app']] ?? 0) + 1;
?>
    <section class="wrap hhead">
        <?= $crumbs([$home, [$L('Ricerca', 'Search'), '']]) ?>
        <h1><?= $L('Risultati per', 'Results for') ?> <em>«<?= $h($hQ) ?>»</em></h1>
        <?= $searchBox($hApp) ?>
    </section>
    <section class="wrap hres">
        <?php if ($hApp !== ''): ?>
            <p class="hscope"><?= $appIcon($hApp, 22) ?> <?= $L('Solo nella guida di', 'Only in the guide to') ?> <?= $appName($hApp) ?> · <a href="/help/?q=<?= rawurlencode($hQ) ?><?= $q !== '' ? '&lang=' . $lang : '' ?>"><?= $L('cerca in tutta la guida', 'search the whole guide') ?></a></p>
        <?php elseif (count($byApp) > 1): ?>
            <div class="hchips"><?php foreach ($byApp as $a => $n): ?><sav-chip size="sm" href="/help/?q=<?= rawurlencode($hQ) ?>&in=<?= $a ?><?= $q !== '' ? '&lang=' . $lang : '' ?>"><?= $h(help_app_name($a, $projects)) ?> <b><?= $n ?></b></sav-chip><?php endforeach; ?></div>
        <?php endif; ?>
        <?php if (!$found): ?>
            <sav-empty-state icon="search" heading="<?= $L('Nessun articolo trovato', 'No articles found') ?>" text="<?= $L('Prova con altre parole, o con il nome del pulsante o del menu.', 'Try other words, or the name of the button or menu.') ?>"></sav-empty-state>
        <?php else: ?>
            <p class="hcount"><?= count($found) ?> <?= count($found) === 1 ? $L('articolo', 'article') : $L('articoli', 'articles') ?></p>
            <ul class="hlist hfound">
                <?php foreach ($found as [$a, , $snip]): ?>
                    <li><a href="<?= $h($hk($a['app'], $a['slug'])) ?>"><span class="happ"><?= $appIcon($a['app'], 20) ?><?= $h(help_app_name($a['app'], $projects)) ?> · <?= $catName($a['category']) ?></span><b><?= $h($a['title']) ?></b><span class="snip"><?= $snip ?></span></a></li>
                <?php endforeach; ?>
            </ul>
        <?php endif; ?>
    </section>

<?php elseif ($hArticle): // ------------------------------------------------ an article
    $a = $hArticle;
    $ctx = ['lang' => $a['lang'], 'admin' => false];
    $body = help_markdown($a['body'], $ctx);
    $toc = $ctx['toc'];
    [$votes, $avg] = help_rating($a['app'], $a['slug']);
    $siblings = help_by_category($a['app'], $lang)[$a['category']] ?? [];
    $all = array_merge(...array_values(help_by_category($a['app'], $lang)));
    $pos = array_search($a['slug'], array_column($all, 'slug'), true);
    $prev = $pos > 0 ? $all[$pos - 1] : null;
    $next = $pos !== false && $pos < count($all) - 1 ? $all[$pos + 1] : null;
    $when = $a['updated'] ? (new DateTime($a['updated'] . ' UTC')) : null;
    $months = $it ? ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'] : ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
?>
    <div class="wrap hart" style="--c:<?= $colour($a['app']) ?>">
        <?= $crumbs([$home, [$appName($a['app']), $hk($a['app'])], [$catName($a['category']), $hk($a['app']) . '#' . $a['category']], [$h($a['title']), '']]) ?>
        <div class="hgrid">
            <article class="hbody" data-app="<?= $h($a['app']) ?>" data-slug="<?= $h($a['slug']) ?>">
                <header>
                    <p class="hkicker"><?= $appIcon($a['app'], 22) ?><?= $appName($a['app']) ?></p>
                    <h1><?= $h($a['title']) ?></h1>
                    <?php if ($a['summary'] !== ''): ?><p class="hsum"><?= $h($a['summary']) ?></p><?php endif; ?>
                    <p class="hmeta">
                        <span><?= help_svg('clock', 15) ?><?= help_minutes($a['body']) ?> min</span>
                        <?php if ($when): ?><span><?= help_svg('calendar', 15) ?><?= $L('Aggiornato il', 'Updated on') ?> <?= (int)$when->format('j') . ' ' . $months[(int)$when->format('n') - 1] . ' ' . $when->format('Y') ?></span><?php endif; ?>
                        <?php if ($votes > 0): ?><span><?= help_svg('star', 15) ?><?= number_format($avg, 1, $it ? ',' : '.', '') ?> (<?= $votes ?>)</span><?php endif; ?>
                        <?php $prefix = fn(string $i): string => str_replace('<svg ', '<svg slot="prefix" ', help_svg($i, 16, '')); $shareUrl = 'https://www.savoffice.eu' . help_url($a['app'], $a['slug']) . '?lang=' . $a['lang']; ?>
                        <sav-dropdown class="hsharemenu" placement="bottom-start" sheet-on-mobile label="<?= $L('Condividi l’articolo', 'Share the article') ?>" data-url="<?= $h($shareUrl) ?>" data-title="<?= $h($a['title']) ?>" data-text="<?= $h($a['summary']) ?>">
                            <button slot="trigger" type="button" class="hshare"><?= help_svg('share-2', 15) ?><?= $L('Condividi', 'Share') ?></button>
                            <sav-menu-item value="native" hidden><?= $prefix('share-2') ?><?= $L('Condividi con…', 'Share with…') ?></sav-menu-item>
                            <sav-menu-item value="copy"><?= $prefix('link') ?><?= $L('Copia il link', 'Copy the link') ?></sav-menu-item>
                            <sav-menu-item value="mail"><?= $prefix('mail') ?><?= $L('Invia per email', 'Send by email') ?></sav-menu-item>
                        </sav-dropdown>
                        <a class="hedit" hidden href="/admin/help/<?= $it ? '?lang=it' : '' ?>#/edit/<?= $h($a['app']) ?>/<?= $h($a['slug']) ?>/<?= $a['lang'] ?>"><?= help_svg('pencil', 15) ?><?= $L('Modifica', 'Edit') ?></a>
                    </p>
                    <?php if (!empty($a['fallback'])): ?><sav-alert variant="neutral"><?= $it ? 'Questo articolo per ora è solo in inglese.' : 'For now this article is only in Italian.' ?></sav-alert><?php endif; ?>
                </header>
                <div class="hmd" lang="<?= $a['lang'] ?>"><?= $body ?></div>

                <section class="hrate" aria-labelledby="hrate-h" data-votes="<?= $votes ?>" data-avg="<?= $avg ?>">
                    <h2 id="hrate-h"><?= $L('Questo articolo ti è stato utile?', 'Was this article helpful?') ?></h2>
                    <sav-rating class="hstars" value="0" aria-label="<?= $L('Il tuo voto, da 1 a 5 stelle', 'Your rating, from 1 to 5 stars') ?>" style="--size: 2rem"></sav-rating>
                    <p class="hstat" <?= $votes ? '' : 'hidden' ?>><?= help_svg('users', 15) ?><span class="hn"><?= $votes ?></span> <span class="hn1"<?= $votes === 1 ? '' : ' hidden' ?>><?= $L('persona ha risposto', 'person answered') ?></span><span class="hnn"<?= $votes === 1 ? ' hidden' : '' ?>><?= $L('persone hanno risposto', 'people answered') ?></span> · <?= $L('media', 'average') ?> <b class="havg"><?= number_format($avg, 1, $it ? ',' : '.', '') ?></b>/5</p>
                    <form class="hmore" hidden>
                        <sav-textarea name="comment" rows="3" maxlength="2000" counter label="<?= $L('Come possiamo migliorarlo? (facoltativo)', 'How can we make it better? (optional)') ?>" help="<?= $L('Lo leggono solo gli amministratori di SavOffice. Non scrivere dati personali.', 'Only the administrators of SavOffice read it. Do not write personal data.') ?>"></sav-textarea>
                        <sav-button type="submit" size="sm"><?= $L('Invia', 'Send') ?></sav-button>
                    </form>
                    <p class="hthanks" hidden><?= help_svg('circle-check', 16) ?><span></span></p>
                    <noscript><p class="hstat"><?= $L('Per votare serve JavaScript.', 'Rating needs JavaScript.') ?></p></noscript>
                </section>

                <nav class="hpager" aria-label="<?= $L('Altri articoli', 'More articles') ?>">
                    <?php if ($prev): ?><a class="prev" href="<?= $h($hk($prev['app'], $prev['slug'])) ?>"><span><?= help_svg('chevron-left', 15) ?><?= $L('Precedente', 'Previous') ?></span><b><?= $h($prev['title']) ?></b></a><?php else: ?><span></span><?php endif; ?>
                    <?php if ($next): ?><a class="next" href="<?= $h($hk($next['app'], $next['slug'])) ?>"><span><?= $L('Successivo', 'Next') ?><?= help_svg('chevron-right', 15) ?></span><b><?= $h($next['title']) ?></b></a><?php endif; ?>
                </nav>
            </article>
            <aside class="hside">
                <?php if (count($toc) > 1): ?>
                <nav class="htoc" aria-labelledby="htoc-h">
                    <h2 id="htoc-h"><?= $L('In questa pagina', 'On this page') ?></h2>
                    <ol><?php foreach ($toc as [$id, $text]): ?><li><a href="#<?= $h($id) ?>"><?= $h($text) ?></a></li><?php endforeach; ?></ol>
                </nav>
                <?php endif; ?>
                <?php if (count($siblings) > 1): ?>
                <nav class="hnear" aria-labelledby="hnear-h">
                    <h2 id="hnear-h"><?= $catName($a['category']) ?></h2>
                    <ul><?php foreach ($siblings as $s): ?><li><a href="<?= $h($hk($s['app'], $s['slug'])) ?>"<?= $s['slug'] === $a['slug'] ? ' aria-current="page"' : '' ?>><?= $h($s['title']) ?></a></li><?php endforeach; ?></ul>
                </nav>
                <?php endif; ?>
                <?php if ($a['app'] === HELP_ADMIN): ?>
                <sav-button class="hopen" href="/admin/<?= $it ? '?lang=it' : '' ?>" variant="neutral" appearance="outline" size="sm"><sav-icon slot="prefix" name="external-link"></sav-icon><?= $L('Apri l’amministrazione', 'Open the admin portal') ?></sav-button>
                <?php endif; ?>
                <?php if ($a['app'] !== HELP_SUITE && isset($projects[$a['app']])): ?>
                <sav-button class="hopen" href="<?= $h($projects[$a['app']]['url']) ?>" target="_blank" variant="neutral" appearance="outline" size="sm"><sav-icon slot="prefix" name="external-link"></sav-icon><?= $L('Apri', 'Open') ?> <?= $h($projects[$a['app']]['name']) ?></sav-button>
                <?php endif; ?>
            </aside>
        </div>
    </div>

<?php elseif ($hApp !== ''): // ------------------------------------------------ the articles of an app
    $cats = help_by_category($hApp, $lang);
?>
    <section class="wrap hhead happhead" style="--c:<?= $colour($hApp) ?>">
        <?= $crumbs([$home, [$appName($hApp), '']]) ?>
        <div class="happtitle"><?= $appIcon($hApp, 64) ?><div><h1><?= $L('Guida di', 'Guide to') ?> <?= $appName($hApp) ?><?= $testing($hApp) ?></h1><p><?= $tagline($hApp) ?></p></div></div>
        <?= $searchBox($hApp) ?>
        <?php if ($cats): ?><nav class="hcats" aria-label="<?= $L('Argomenti', 'Topics') ?>"><?php foreach ($cats as $c => $list): ?><a href="#<?= $c ?>"><?= help_svg(HELP_CATEGORIES[$c][2], 15) ?><?= $catName($c) ?> <small><?= count($list) ?></small></a><?php endforeach; ?></nav><?php endif; ?>
    </section>
    <section class="wrap hcatlist" style="--c:<?= $colour($hApp) ?>">
        <?php if (!$cats): ?>
            <sav-empty-state icon="book-open" heading="<?= $L('Le guide arrivano presto', 'The guides are coming soon') ?>"></sav-empty-state>
        <?php endif; ?>
        <?php foreach ($cats as $c => $list): ?>
            <section class="hcat" id="<?= $c ?>">
                <h2><span class="hci"><?= help_svg(HELP_CATEGORIES[$c][2], 20) ?></span><?= $catName($c) ?></h2>
                <ul class="hlist"><?php foreach ($list as $a) echo $row($a); ?></ul>
            </section>
        <?php endforeach; ?>
        <?php if ($hApp !== HELP_SUITE && isset($projects[$hApp])): ?>
        <p class="hfoot"><sav-button href="<?= $h($projects[$hApp]['url']) ?>" target="_blank"><sav-icon slot="prefix" name="external-link"></sav-icon><?= $L('Apri', 'Open') ?> <?= $h($projects[$hApp]['name']) ?></sav-button>
            <sav-button href="/apps/<?= $hApp ?>/<?= $keep ?>" appearance="outline" variant="neutral"><?= $L('Tutto su', 'All about') ?> <?= $h($projects[$hApp]['name']) ?></sav-button></p>
        <?php elseif ($hApp !== HELP_ADMIN && help_private($hApp)): ?>
        <p class="hfoot"><sav-button href="/<?= $hApp ?>/" target="_blank"><sav-icon slot="prefix" name="external-link"></sav-icon><?= $L('Apri', 'Open') ?> <?= $h(help_app_name($hApp)) ?></sav-button></p>
        <?php endif; ?>
    </section>

<?php else: // ------------------------------------------------ the first page of the guide
    $start = help_by_category(HELP_SUITE, $lang)['start'] ?? [];
?>
    <section class="wrap hhead hhome">
        <p class="eyebrow"><img src="/icons/favicon.svg" alt="" width="22" height="22"><?= $L('Guida', 'Help') ?></p>
        <h1><?= $it ? 'Come possiamo <em>aiutarti</em>?' : 'How can we <em>help</em>?' ?></h1>
        <p class="lead"><?= $L('Il manuale di SavOffice: ogni app, passo per passo, con le icone e i nomi che vedi sullo schermo.', 'The manual of SavOffice: every app, step by step, with the icons and names you see on the screen.') ?></p>
        <?= $searchBox() ?>
    </section>
    <section class="wrap">
        <?php if ($start): ?>
        <div class="hstart">
            <h2><?= help_svg('rocket', 22) ?><?= $L('Per iniziare', 'Getting started') ?></h2>
            <ul class="hlist hcols"><?php foreach ($start as $a) echo $row($a); ?></ul>
        </div>
        <?php endif; ?>
        <h2 class="happs-h"><?= $L('Scegli un’app', 'Pick an app') ?></h2>
        <ul class="happs">
            <?php foreach (help_apps() as $a => $_):
                $n = $count($a);
                if (!$n && !help_private($a)) continue; // an app in testing shows even before its articles, to the administrators ?>
                <li style="--c:<?= $colour($a) ?>"><a href="<?= $h($hk($a)) ?>"><?= $appIcon($a, 44) ?><span><b><?= $appName($a) ?><?= $testing($a) ?></b><small><?= $tagline($a) ?></small><em><?= $n ?> <?= $n === 1 ? $L('articolo', 'article') : $L('articoli', 'articles') ?></em></span></a></li>
            <?php endforeach; ?>
        </ul>
        <div class="hask">
            <div><h2><?= $L('Non trovi la risposta?', 'Can’t find the answer?') ?></h2><p><?= $L('Scrivici: ogni domanda aiuta a migliorare la guida. Se qualcosa non funziona, guarda prima lo stato dei servizi.', 'Write to us: every question helps make the guide better. If something does not work, look at the service status first.') ?></p></div>
            <div class="hask-b"><sav-button href="<?= $h($contact) ?>" target="_blank"><sav-icon slot="prefix" name="mail"></sav-icon><?= $L('Contattaci', 'Contact us') ?></sav-button><sav-button href="/status/<?= $keep ?>" appearance="outline" variant="neutral"><sav-icon slot="prefix" name="activity"></sav-icon><?= $L('Stato dei servizi', 'Service status') ?></sav-button></div>
        </div>
    </section>
<?php endif; ?>
</div>
