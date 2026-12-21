<?php
/**
 * The pictures of a shared link (1200 × 630), one per language: php tools/og.php <it|en> [app] > page.html
 * tools/og.sh renders them with Chrome into assets/site/og-<lang>.png, and those of each app into assets/site/og/<app>-<lang>.png.
 * The numbers come from data/projects.php, so a new app changes the picture the next time it is drawn.
 */
declare(strict_types=1);

define('ROOT', dirname(__DIR__));
require ROOT . '/include/lib.php';
$projects = require ROOT . '/data/projects.php';
$strings = require ROOT . '/data/strings.php';

$lang = $argv[1] ?? 'it';
$it = $lang === 'it';
$t = $strings[$lang];
$f = fn(string $p): string => 'file://' . ROOT . '/' . $p;

$suite = $projects;
ksort($suite);
// the grid of the icons: more apps, more columns and smaller tiles, always within five rows (columns, tile, gap, radius, icon)
$G = count($suite) > 25 ? [6, 70, 13, 18, 50] : (count($suite) > 16 ? [5, 82, 16, 21, 58] : [4, 104, 22, 26, 72]);
// php tools/og.php <lang> <app>: the picture of one app (assets/site/og/<app>-<lang>.png), with its colour (site/data.php),
// its words and a screenshot of a computer
$one = $argv[2] ?? '';
if ($one !== '') {
    if (!isset($projects[$one])) { fwrite(STDERR, "no app $one\n"); exit(1); }
    require ROOT . '/site/data.php';
}

$fonts = '@font-face{font-family:Notch;src:url(' . $f('assets/fonts/stack-sans-notch.ttf') . ');font-weight:200 700}'
    . '@font-face{font-family:Inter;src:url(' . $f('assets/fonts/inter-latin-wght-normal.woff2') . ');font-weight:100 900}'
    . '@font-face{font-family:Inter;src:url(' . $f('assets/fonts/inter-latin-ext-wght-normal.woff2') . ');font-weight:100 900;unicode-range:U+0100-024F}';
if ($one !== ''):
    $P = $projects[$one];
    $color = $apps[$one][0] ?? '#646af9';
    $shot = is_file(ROOT . "/assets/projects/$one/d1.jpg") ? "assets/projects/$one/d1.jpg" : '';
    $tag = $P[$lang][0];
    $big = mb_strlen($tag) > 38;
    $long = strlen($P['name']) >= 14; // SavNewsletters, SavPresentations…: smaller, to stay clear of the screenshot
?><!doctype html>
<html lang="<?= $lang ?>">
<meta charset="utf-8">
<style>
    <?= $fonts ?>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { width: 1200px; height: 630px; overflow: hidden; position: relative; font-family: Inter, sans-serif; -webkit-font-smoothing: antialiased; background: #f6f5f3; color: #1d1d22; }
    ul { list-style: none; }
    .dot { position: absolute; left: -110px; top: -140px; width: 360px; height: 360px; border-radius: 50%; background: <?= $color ?>; opacity: .13; }
    .sun { position: absolute; right: -120px; bottom: -190px; width: 480px; height: 480px; border-radius: 50%; background: #ffd166; opacity: .32; }
    .brand { position: absolute; left: 70px; top: 64px; display: flex; align-items: center; gap: 18px; }
    .brand img { width: <?= $long ? 70 : 84 ?>px; height: <?= $long ? 70 : 84 ?>px; }
    .brand span { font-size: <?= $long ? 44 : 54 ?>px; letter-spacing: -.04em; line-height: 1; font-weight: 400; }
    .brand b { font-weight: 800; }
    h1 { position: absolute; left: 72px; top: 196px; width: 500px; font-size: <?= $big ? 46 : 56 ?>px; line-height: 1.04; letter-spacing: -.045em; font-weight: 800; }
    h1::after { content: ""; display: block; width: 74px; height: 8px; border-radius: 4px; background: <?= $color ?>; margin-top: 26px; }
    .pills { position: absolute; left: 70px; bottom: 122px; display: flex; flex-wrap: nowrap; gap: 8px; width: 540px; }
    .pills li { display: inline-flex; align-items: center; gap: 7px; padding: 6px 11px; border-radius: 99px; background: #fff; border: 1px solid #e4e2de; font-size: 15px; font-weight: 600; white-space: nowrap; }
    .pills li::before { content: ""; width: 10px; height: 10px; border-radius: 3px; background: <?= $color ?>; }
    .suite { position: absolute; left: 72px; bottom: 56px; display: flex; align-items: center; gap: 10px; font-size: 21px; color: #5e5e68; font-weight: 500; }
    .suite img { width: 30px; height: 30px; }
    .suite b { color: #1d1d22; font-weight: 700; }
    .win { position: absolute; left: 610px; top: 92px; width: 640px; border-radius: 16px; overflow: hidden; background: #fff; box-shadow: 0 24px 60px rgb(30 20 40 / .18), 0 0 0 1px rgb(30 20 40 / .06); rotate: -3deg; }
    .bar { height: 30px; display: flex; align-items: center; gap: 7px; padding: 0 13px; background: #ecebe8; }
    .bar i { width: 11px; height: 11px; border-radius: 50%; background: #d4d2ce; }
    .win img { display: block; width: 640px; height: 400px; object-fit: cover; object-position: left top; }
    .noshot { position: absolute; left: 720px; top: 140px; width: 360px; height: 360px; border-radius: 80px; display: grid; place-items: center; background: #fff; box-shadow: 0 24px 60px rgb(30 20 40 / .14); rotate: -4deg; }
    .noshot img { width: 240px; height: 240px; }
    .url { position: absolute; right: 64px; bottom: 50px; font-size: 21px; font-weight: 650; display: flex; align-items: center; gap: 10px; }
    .url i { width: 12px; height: 12px; border-radius: 4px; background: <?= $color ?>; }
</style>
<body>
<div class="dot"></div>
<div class="sun"></div>
<div class="brand"><img src="<?= $f("$one/icons/favicon.svg") ?>" alt=""><span>Sav<b><?= e(substr($P['name'], 3)) ?></b></span></div>
<h1><?= e($tag) ?></h1>
<ul class="pills">
    <?php foreach ($it ? ['Gratis', 'Open source', 'Niente pubblicità', 'Dati nell’UE'] : ['Free', 'Open source', 'No ads', 'Data in the EU'] as $p): ?><li><?= e($p) ?></li><?php endforeach; ?>
</ul>
<p class="suite"><img src="<?= $f('icons/favicon.svg') ?>" alt=""><?= $it ? 'Un’app di <b>SavOffice</b>' : 'An app of <b>SavOffice</b>' ?></p>
<?php if ($shot): ?><div class="win"><div class="bar"><i></i><i></i><i></i></div><img src="<?= $f($shot) ?>" alt=""></div>
<?php else: ?><div class="noshot"><img src="<?= $f("$one/icons/favicon.svg") ?>" alt=""></div><?php endif; ?>
<p class="url"><i></i>savoffice.eu/<?= e($one) ?></p>
</body>
</html>
<?php return; endif; ?><!doctype html>
<html lang="<?= $lang ?>">
<meta charset="utf-8">
<style>
    <?= $fonts ?>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { width: 1200px; height: 630px; overflow: hidden; position: relative; font-family: Inter, sans-serif; -webkit-font-smoothing: antialiased; }
    ul { list-style: none; }
    body { background: #f6f5f3; color: #1d1d22; }
    .sun { position: absolute; right: -110px; bottom: -170px; width: 460px; height: 460px; border-radius: 50%; background: #ffd166; opacity: .32; }
    .dot { position: absolute; left: -90px; top: -120px; width: 330px; height: 330px; border-radius: 50%; background: rgb(100 106 249 / .12); }
    .brand { position: absolute; left: 76px; top: 70px; display: flex; align-items: center; gap: 18px; }
    .brand img { width: 74px; height: 74px; }
    .brand span { font-size: 56px; letter-spacing: -.04em; line-height: 1; font-weight: 400; }
    .brand b { font-weight: 800; }
    h1 { position: absolute; left: 76px; top: 196px; width: 560px; font-size: 62px; line-height: 1.02; letter-spacing: -.05em; font-weight: 800; }
    h1 em { font-style: normal; background: linear-gradient(90deg, #646af9, #199388 55%, #de365a); -webkit-background-clip: text; background-clip: text; color: transparent; padding-right: .1em; margin-right: -.1em; -webkit-box-decoration-break: clone; box-decoration-break: clone; } /* the gradient is painted only inside the box: with the tight letter spacing the last letter stuck out of it and lost its right edge */
    .lede { position: absolute; left: 78px; top: 362px; width: 540px; font-size: 23px; line-height: 1.38; color: #5e5e68; font-weight: 500; }
    .pills { position: absolute; left: 76px; bottom: 62px; display: flex; flex-wrap: wrap; gap: 10px; width: 640px; }
    .pills li { display: inline-flex; align-items: center; gap: 8px; padding: 7px 13px; border-radius: 99px; background: #fff; border: 1px solid #e4e2de; font-size: 17px; font-weight: 600; }
    .pills li::before { content: ""; width: 10px; height: 10px; border-radius: 3px; background: #ffd166; }
    .grid { position: absolute; right: 60px; top: 70px; display: grid; grid-template-columns: repeat(<?= $G[0] ?>, <?= $G[1] ?>px); gap: <?= $G[2] ?>px; rotate: -4deg; }
    .grid li { width: <?= $G[1] ?>px; height: <?= $G[1] ?>px; display: grid; place-items: center; border-radius: <?= $G[3] ?>px; background: #fff; box-shadow: 0 12px 28px rgb(30 20 40 / .10), 0 0 0 1px rgb(30 20 40 / .05); }
    .grid img { width: <?= $G[4] ?>px; height: <?= $G[4] ?>px; }
    .url { position: absolute; right: 70px; bottom: 50px; font-size: 21px; font-weight: 650; display: flex; align-items: center; gap: 10px; }
    .url i { width: 12px; height: 12px; border-radius: 4px; background: #646af9; }
</style>
<body>
<div class="dot"></div>
<div class="sun"></div>
<div class="brand"><img src="<?= $f('icons/favicon.svg') ?>" alt=""><span>Sav<b>Office</b></span></div>
<h1><?= $it ? 'Un ufficio <em>libero</em>, aperto, tuo.' : 'A <em>free</em>, open office of your own.' ?></h1>
<p class="lede"><?= e($it ? count($suite) . ' app gratuite e open source che lavorano insieme, con un solo account.' : count($suite) . ' free, open-source apps that work together, with one account.') ?></p>
<ul class="pills">
    <?php foreach ($it ? ['Gratis', 'Open source', 'Niente pubblicità', 'Dati nell’UE'] : ['Free', 'Open source', 'No ads', 'Data in the EU'] as $p): ?><li><?= e($p) ?></li><?php endforeach; ?>
</ul>
<ul class="grid">
    <?php foreach (array_keys($suite) as $a): ?><li><img src="<?= $f("$a/icons/favicon.svg") ?>" alt=""></li><?php endforeach; ?>
</ul>
<p class="url"><i></i>savoffice.eu</p>
</body>
</html>
