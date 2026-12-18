<?php
/**
 * SavOffice — the name and logos of the suite and of its apps (/logos/): what can be done with them, the brand
 * sheet of SavOffice (../assets/brand/savoffice-sheet-<lang>.html: versions, colours, typeface, size, contrast, accessibility,
 * correct and wrong uses) and the icon of every app, with how its name is written and how it sits next to SavOffice.
 * Needs what index.php sets ($apps, $projects, $short, $L, $h, $name, $lang, $it, $n).
 */
if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) { http_response_code(404); return; } // a part of index.php, not a page

$rules = $it ? [
    ['Puoi, senza chiedere', ['Usarli per parlare di SavOffice o di una sua app: articoli, recensioni, guide, video, presentazioni, lezioni ed elenchi di programmi.', 'Usarli per portare a SavOffice, alla pagina di un’app o all’app stessa.', 'Usare i loghi così come sono, scaricandoli da questa pagina.']],
    ['Non puoi', ['Modificare un logo: colori, proporzioni, rotazione, ritagli, ombre o altri effetti, parti aggiunte o tolte.', 'Usare il nome o un logo, o uno simile che possa confondere, per un tuo prodotto, servizio, account, app o dominio: per esempio un’app che si chiami «Sav» seguito da una parola, scritta come quelle di SavOffice.', 'Far credere che Saverio Morelli o SavOffice ti sostenga, ti approvi o collabori con te, se non è così.', 'Usarli su oggetti da vendere (magliette, adesivi, gadget) o nella pubblicità, senza un permesso scritto.', 'Usarli in contenuti illeciti, ingannevoli o offensivi.']],
    ['Se modifichi il codice', ['Una versione modificata di SavOffice o di una sua app deve avere un nome e un logo diversi e dire chiaramente che non è l’originale. Puoi scrivere che è basata su SavOffice, con un collegamento.']],
    ['Altri usi', ['Per tutto ciò che queste regole non prevedono, scrivi prima dal modulo di contatto. Il permesso di usare il nome e i loghi può essere revocato a chi non rispetta queste regole.']],
] : [
    ['You can, without asking', ['Use them to talk about SavOffice or one of its apps: articles, reviews, guides, videos, presentations, lessons and lists of software.', 'Use them to lead people to SavOffice, to the page of an app or to the app itself.', 'Use the logos as they are, downloading them from this page.']],
    ['You cannot', ['Change a logo: colours, proportions, rotation, cropping, shadows or other effects, parts added or removed.', 'Use the name or a logo, or a confusingly similar one, for your own product, service, account, app or domain: for example an app called “Sav” followed by a word, written like those of SavOffice.', 'Suggest that Saverio Morelli or SavOffice supports, endorses or works with you, when that is not so.', 'Use them on goods for sale (T-shirts, stickers, gadgets) or in advertising without written permission.', 'Use them in unlawful, misleading or offensive content.']],
    ['If you change the code', ['A modified version of SavOffice or of one of its apps must have a different name and logo and say clearly that it is not the original. You can write that it is based on SavOffice, with a link.']],
    ['Other uses', ['For anything these rules do not cover, write first from the contact form. Permission to use the name and logos can be withdrawn from anyone who does not follow these rules.']],
];
$contact = 'https://www.saveriomorelli.com/contact-me/';
// how the name of an app is written: right, and the usual mistakes (SavDocuments as the example)
$ok = '<svg class="bk-mark" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#15803d"/><path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
$no = '<svg class="bk-mark" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#c2410c"/><path d="M8 8l8 8M16 8l-8 8" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></svg>';
$spell = [
    [true, '<span class="so-n">Sav<b>Documents</b></span>', $L('«Sav» normale e il resto in grassetto, attaccati, in Inter', '“Sav” regular and the rest in bold, joined, in Inter')],
    [true, '<span class="so-n so-plain">SavDocuments</span>', $L('In un testo normale: una parola sola, con le due maiuscole', 'In running text: one word, with the two capitals')],
    [false, '<span class="so-n">Sav <b>Documents</b></span>', $L('Staccato in due parole', 'Split into two words')],
    [false, '<span class="so-n"><b>Sav</b>Documents</span>', $L('Con il grassetto al contrario', 'With the bold the wrong way round')],
    [false, '<span class="so-n so-plain">Savdocuments</span>', $L('Con la seconda parola minuscola', 'With the second word in small letters')],
    [false, '<span class="so-n so-plain">SAVDOCUMENTS</span>', $L('Tutto in maiuscolo', 'All in capitals')],
];
// SavOffice next to one of its apps (SavDrive as the example): SavOffice first, a thin line, the app; both official files
$so = '/assets/brand/savoffice-lockup';
$dr = '/assets/brand/savoffice-apps/savdrive-lockup';
$pair = fn(string $a, string $b, string $cls = '') => '<span class="so-pair' . ($cls ? " $cls" : '') . '"><img src="' . $a . '.svg" alt=""><span class="so-sep"></span><img src="' . $b . '.svg" alt=""></span>';
$pairs = [
    [true, 'bk-light', $pair($so, $dr), $L('Prima SavOffice, poi l’app: due file ufficiali alla stessa altezza, con una linea sottile in mezzo', 'SavOffice first, then the app: two official files at the same height, with a thin line between them')],
    [true, 'bk-dark', $pair("$so-dark", "$dr-dark"), $L('Su fondo scuro, con i file per gli sfondi scuri di tutti e due', 'On a dark background, with the files for dark backgrounds of both')],
    [false, 'bk-light', $pair($dr, $so), $L('L’app prima di SavOffice', 'The app before SavOffice')],
    [false, 'bk-light', $pair($so, $dr, 'so-x-size'), $L('Ad altezze diverse', 'At different heights')],
    [false, 'bk-light', $pair($so, $dr, 'so-x-tight'), $L('Attaccati, senza linea e senza spazio libero', 'Joined, with no line and no free space')],
    [false, 'bk-light', '<span class="so-pair"><img src="' . $so . '.svg" alt=""><span class="so-n so-x-join"><b>Drive</b></span></span>', $L('Uniti in un nome nuovo, come «SavOffice Drive»', 'Merged into a new name, like “SavOffice Drive”')],
];
?>
    <section class="wrap sthero">
        <p class="eyebrow"><img src="/icons/favicon.svg" alt="" width="22" height="22"><?= $L('Nome e loghi', 'Name and logos') ?></p>
        <h1><?= $it ? 'Il nome e i loghi di <em>SavOffice</em>' : 'The name and logos of <em>SavOffice</em>' ?></h1>
        <p class="lead"><?= $L("Il nome e i loghi di SavOffice e delle sue $n app appartengono a Saverio Morelli. Il codice è libero secondo la sua licenza, ma la licenza del codice non dà diritti sul nome e sui loghi: queste regole dicono come puoi usarli.", "The name and logos of SavOffice and its $n apps belong to Saverio Morelli. The code is free under its licence, but the licence of the code gives no rights to the name and logos: these rules say how you can use them.") ?></p>
    </section>

    <section class="wrap lgpage">
        <p class="lgnote"><?= $L('Ultimo aggiornamento: 18 dicembre 2026', 'Last updated: 18 December 2026') ?></p>
        <?php foreach ($rules as [$title, $items]): ?>
            <h2><?= $h($title) ?></h2>
            <?php if (count($items) === 1): ?>
                <p><?= $h($items[0]) ?></p>
            <?php else: ?>
                <ul><?php foreach ($items as $x): ?><li><?= $h($x) ?></li><?php endforeach; ?></ul>
            <?php endif; ?>
        <?php endforeach; ?>
        <p><a href="<?= $contact ?>"><?= $L('Scrivi dal modulo di contatto', 'Write from the contact form') ?></a></p>

        <h2 class="lgbig"><?= $L('Il logo di SavOffice', 'The logo of SavOffice') ?></h2>
        <?php readfile(dirname(__DIR__) . "/assets/brand/savoffice-sheet-$lang.html"); // versions, colours, typeface, size, contrast, accessibility, correct and wrong uses ?>

        <h2 class="lgbig" id="apps-logos"><?= $L('Le app', 'The apps') ?></h2>
        <p><?= $L("Ogni app di SavOffice ha la sua icona, con le stesse regole del logo di SavOffice: niente modifiche, contrasto di almeno 3:1, spazio libero intorno. Le icone si scaricano in PNG da 512 pixel, con lo sfondo trasparente, e in SVG; ogni app ha anche l’icona con il nome, per sfondi chiari e scuri. Lo zip in cima alla pagina le contiene tutte, con il nome da solo.", "Every app of SavOffice has its own icon, with the same rules as the logo of SavOffice: no changes, contrast of at least 3:1, free space around it. The icons can be downloaded as 512-pixel PNGs, with a transparent background, and as SVGs; every app also has the icon with the name, for light and dark backgrounds. The zip at the top of the page has them all, with the name alone too.") ?></p>

        <h3><?= $L('Come si scrive il nome di un’app', 'How the name of an app is written') ?></h3>
        <p><?= $L('Come SavOffice: «Sav» e poi il nome dell’app in inglese, attaccati. Accanto all’icona, in Inter: «Sav» normale (400) e il resto in grassetto (700). In un testo normale si scrive come una parola sola, con le due maiuscole.', 'Like SavOffice: “Sav” and then the name of the app in English, joined. Next to the icon, in Inter: “Sav” regular (400) and the rest in bold (700). In running text it is written as one word, with the two capitals.') ?></p>
        <div class="bk">
            <ul class="bk-examples">
                <?php foreach ($spell as [$good, $sample, $cap]): ?>
                    <li><div class="bk-ex bk-light so-ex"><img src="/savdocuments/icons/favicon.svg" alt="" class="bk-x-icon"><?= $sample ?></div><p><?= $good ? $ok : $no ?><?= $h($cap) ?></p></li>
                <?php endforeach; ?>
            </ul>
        </div>

        <h3 id="with-savoffice"><?= $L('SavOffice con un’app', 'SavOffice with an app') ?></h3>
        <p><?= $L('Per dire che un’app fa parte di SavOffice, per esempio in un’email, in una presentazione o in una pagina, puoi mettere i due loghi uno accanto all’altro:', 'To say that an app is part of SavOffice, for example in an email, a presentation or a page, you can put the two logos side by side:') ?></p>
        <ul>
            <li><?= $L('Prima SavOffice, poi l’app, nella versione con icona e nome di tutti e due, dai file di questa pagina.', 'SavOffice first, then the app, both in the version with icon and name, from the files on this page.') ?></li>
            <li><?= $L('Alla stessa altezza e sulla stessa riga, con le icone allineate. Le dimensioni minime sono quelle di sempre: icone alte almeno 20 px sullo schermo e 6 mm in stampa.', 'At the same height and on the same line, with the icons aligned. The minimum sizes are the usual ones: icons at least 20 px tall on screen and 6 mm in print.') ?></li>
            <li><?= $L('In mezzo una linea verticale sottile (1 px sullo schermo), alta come le icone e di un grigio tenue (#C9CED6 sui fondi chiari, #3F3F46 su quelli scuri). La linea sta fuori dallo spazio libero di tutti e due: almeno un quarto dell’altezza dell’icona per parte, meglio metà.', 'Between them a thin vertical line (1 px on screen), as tall as the icons and in a soft grey (#C9CED6 on light backgrounds, #3F3F46 on dark ones). The line stays outside the free space of both: at least a quarter of the icon height on each side, better half.') ?></li>
            <li><?= $L('Tutti e due nella stessa versione: per sfondi chiari, per sfondi scuri o monocolore, con un contrasto di almeno 3:1.', 'Both in the same version: for light backgrounds, for dark backgrounds or single-colour, with a contrast of at least 3:1.') ?></li>
            <li><?= $L('Testo alternativo: il nome di ciascuno,', 'Alternative text: the name of each,') ?> <code>alt="SavOffice"</code> <?= $L('e', 'and') ?> <code>alt="SavDrive"</code><?= $L('; la linea è decorativa.', '; the line is decorative.') ?></li>
        </ul>
        <div class="bk">
            <ul class="bk-examples so-pairs">
                <?php foreach ($pairs as [$good, $bg, $sample, $cap]): ?>
                    <li><div class="bk-ex <?= $bg ?>"><?= $sample ?></div><p><?= $good ? $ok : $no ?><?= $h($cap) ?></p></li>
                <?php endforeach; ?>
            </ul>
        </div>

        <h3><?= $L('Le icone', 'The icons') ?></h3>
        <ul class="so-apps">
            <?php foreach (array_keys($apps) as $slug):
                $png = "/$slug/icons/icon-512.png";
                $svg = "/$slug/icons/favicon.svg";
                $file = strtolower($projects[$slug]['name']);
                $lk = "/assets/brand/savoffice-apps/$slug-lockup"; ?>
                <li>
                    <img src="<?= $svg ?>" alt="" width="72" height="72" loading="lazy">
                    <strong><?= $name($slug) ?></strong>
                    <span class="so-what"><?= $h($short[$slug][$it ? 0 : 1] ?? '') ?></span>
                    <span class="so-get"><a href="<?= $png ?>" download="<?= $file ?>.png">PNG</a> <a href="<?= $svg ?>" download="<?= $file ?>.svg">SVG</a></span>
                    <span class="so-get so-lk"><span class="so-lab"><?= $L('Con il nome', 'With the name') ?></span><a href="<?= $lk ?>.svg" download>SVG</a> <a href="<?= $lk ?>.png" download>PNG</a> <a href="<?= $lk ?>-dark.svg" download><?= $L('scuro', 'dark') ?></a></span>
                </li>
            <?php endforeach; ?>
        </ul>
    </section>
