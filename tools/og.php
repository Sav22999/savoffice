<?php
/**
 * The pictures of a shared link (1200 × 630), one per language: php tools/og.php <it|en> > page.html
 * tools/og.sh renders them with Chrome into assets/site/og-<lang>.png.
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

$fonts = '@font-face{font-family:Notch;src:url(' . $f('assets/fonts/stack-sans-notch.ttf') . ');font-weight:200 700}'
    . '@font-face{font-family:Inter;src:url(' . $f('assets/fonts/inter-latin-wght-normal.woff2') . ');font-weight:100 900}'
    . '@font-face{font-family:Inter;src:url(' . $f('assets/fonts/inter-latin-ext-wght-normal.woff2') . ');font-weight:100 900;unicode-range:U+0100-024F}';
?><!doctype html>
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
    h1 em { font-style: normal; background: linear-gradient(90deg, #646af9, #199388 55%, #de365a); -webkit-background-clip: text; background-clip: text; color: transparent; }
    .lede { position: absolute; left: 78px; top: 362px; width: 540px; font-size: 23px; line-height: 1.38; color: #5e5e68; font-weight: 500; }
    .pills { position: absolute; left: 76px; bottom: 62px; display: flex; flex-wrap: wrap; gap: 10px; width: 640px; }
    .pills li { display: inline-flex; align-items: center; gap: 8px; padding: 7px 13px; border-radius: 99px; background: #fff; border: 1px solid #e4e2de; font-size: 17px; font-weight: 600; }
    .pills li::before { content: ""; width: 10px; height: 10px; border-radius: 3px; background: #ffd166; }
    .grid { position: absolute; right: 60px; top: 70px; display: grid; grid-template-columns: repeat(<?= count($suite) > 16 ? 5 : 4 ?>, <?= count($suite) > 16 ? 82 : 104 ?>px); gap: <?= count($suite) > 16 ? 16 : 22 ?>px; rotate: -4deg; }
    .grid li { width: <?= count($suite) > 16 ? 82 : 104 ?>px; height: <?= count($suite) > 16 ? 82 : 104 ?>px; display: grid; place-items: center; border-radius: <?= count($suite) > 16 ? 21 : 26 ?>px; background: #fff; box-shadow: 0 12px 28px rgb(30 20 40 / .10), 0 0 0 1px rgb(30 20 40 / .05); }
    .grid img { width: <?= count($suite) > 16 ? 58 : 72 ?>px; height: <?= count($suite) > 16 ? 58 : 72 ?>px; }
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
<p class="url"><i></i>savoffice.eu/savoffice</p>
</body>
</html>
