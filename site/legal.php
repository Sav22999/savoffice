<?php
/**
 * SavOffice — the common terms of use (/terms/) and the privacy notice of the site (/privacy/), from data/strings.php, and the
 * page for an address that does not exist ($legal = 'missing'). Included by index.php, which sets $legal, $strings, $L, $h, $q.
 */
if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) { http_response_code(404); return; } // a part of index.php, not a page

if ($legal === 'missing'): ?>
    <section class="wrap sthero">
        <h1><?= $h($strings['nf_h1']) ?></h1>
        <p class="lead"><?= $h($strings['nf_p']) ?></p>
        <p><sav-button href="/<?= $q !== '' ? '?lang=' . $lang : '' ?>"><?= $L('Vai a SavOffice', 'Go to SavOffice') ?></sav-button></p>
    </section>
<?php return; endif;
/** The addresses written in the texts become links (www.saveriomorelli.com/contact-me/ …). */
$linked = fn(string $s): string => (string)preg_replace('#\bwww\.[a-z.-]+\.[a-z]{2,}(?:/[a-z-]+)*/?#', '<a href="https://$0">$0</a>', $h($s));
?>
    <section class="wrap sthero">
        <h1><?= $h($strings[$legal . '_h1']) ?></h1>
        <p class="lead"><?= $h($strings[$legal . '_desc']) ?></p>
    </section>
    <section class="wrap" style="padding-bottom: 4rem;"><div style="max-width: 46rem;">
        <?php foreach ($strings[$legal] as [$title, $text]): ?>
            <h2 style="font-size: 1.25rem; margin: 2rem 0 .4rem;"><?= $h($title) ?></h2>
            <p style="margin: 0;"><?= $linked($text) ?></p>
        <?php endforeach; ?>
        <?php if ($legal === 'privacy'): ?>
            <h2 style="font-size: 1.25rem; margin: 2rem 0 .4rem;"><?= $L('Le informative delle app', 'The notices of the apps') ?></h2>
            <p style="margin: 0;"><?php foreach (array_keys($apps) as $i => $s): ?><?= $i ? ' · ' : '' ?><a href="<?= $h($projects[$s]['url'] . $projects[$s]['privacy']) ?>"><?= $h($projects[$s]['name']) ?></a><?php endforeach; ?></p>
        <?php endif; ?>
        <p style="margin: 2.4rem 0 0; color: var(--muted);"><small><?= $h($strings['updated']) ?></small></p>
    </div></section>
