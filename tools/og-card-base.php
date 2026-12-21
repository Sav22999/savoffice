<?php
/**
 * The background of the picture of a shared link of an app (include/og-card.php): the picture of the app of tools/og.php
 * (its colour, circles, logo, «An app of SavOffice» and address) without its words and screenshot, which og_card() draws
 * for each document; with [icon], the icon of the app where the preview would go (a document without one).
 * php tools/og-card-base.php <it|en> <app> [icon] > page.html; tools/og-cards.sh renders them into assets/site/og/cards/.
 */
declare(strict_types=1);

define('ROOT', dirname(__DIR__));
$projects = require ROOT . '/data/projects.php';
require ROOT . '/site/data.php';
$lang = ($argv[1] ?? 'it') === 'en' ? 'en' : 'it';
$it = $lang === 'it';
$one = $argv[2] ?? '';
if (!isset($projects[$one])) { fwrite(STDERR, "no app $one\n"); exit(1); }
$icon = ($argv[3] ?? '') === 'icon';
$f = fn(string $p): string => 'file://' . ROOT . '/' . $p;
$e = fn(string $s): string => htmlspecialchars($s, ENT_QUOTES | ENT_HTML5, 'UTF-8');
$P = $projects[$one];
$color = $apps[$one][0] ?? '#646af9';
$long = strlen($P['name']) >= 14; // SavNewsletters, SavPresentations…: smaller, as in tools/og.php
?><!doctype html>
<html lang="<?= $lang ?>">
<meta charset="utf-8">
<style>
    @font-face{font-family:Inter;src:url(<?= $f('assets/fonts/inter-latin-wght-normal.woff2') ?>);font-weight:100 900}
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { width: 1200px; height: 630px; overflow: hidden; position: relative; font-family: Inter, sans-serif; -webkit-font-smoothing: antialiased; background: #f6f5f3; color: #1d1d22; }
    .dot { position: absolute; left: -110px; top: -140px; width: 360px; height: 360px; border-radius: 50%; background: <?= $color ?>; opacity: .13; }
    .sun { position: absolute; right: -120px; bottom: -190px; width: 480px; height: 480px; border-radius: 50%; background: #ffd166; opacity: .32; }
    .brand { position: absolute; left: 70px; top: 64px; display: flex; align-items: center; gap: 18px; }
    .brand img { width: <?= $long ? 70 : 84 ?>px; height: <?= $long ? 70 : 84 ?>px; }
    .brand span { font-size: <?= $long ? 44 : 54 ?>px; letter-spacing: -.04em; line-height: 1; font-weight: 400; }
    .brand b { font-weight: 800; }
    .suite { position: absolute; left: 72px; bottom: 56px; display: flex; align-items: center; gap: 10px; font-size: 21px; color: #5e5e68; font-weight: 500; }
    .suite img { width: 30px; height: 30px; }
    .suite b { color: #1d1d22; font-weight: 700; }
    .noshot { position: absolute; left: 720px; top: 140px; width: 360px; height: 360px; border-radius: 80px; display: grid; place-items: center; background: #fff; box-shadow: 0 24px 60px rgb(30 20 40 / .14); rotate: -4deg; }
    .noshot img { width: 240px; height: 240px; }
    .url { position: absolute; right: 64px; bottom: 50px; font-size: 21px; font-weight: 650; display: flex; align-items: center; gap: 10px; }
    .url i { width: 12px; height: 12px; border-radius: 4px; background: <?= $color ?>; }
</style>
<body>
<div class="dot"></div>
<div class="sun"></div>
<div class="brand"><img src="<?= $f("$one/icons/favicon.svg") ?>" alt=""><span>Sav<b><?= $e(substr($P['name'], 3)) ?></b></span></div>
<p class="suite"><img src="<?= $f('icons/favicon.svg') ?>" alt=""><?= $it ? 'Un’app di <b>SavOffice</b>' : 'An app of <b>SavOffice</b>' ?></p>
<?php if ($icon): ?><div class="noshot"><img src="<?= $f("$one/icons/favicon.svg") ?>" alt=""></div><?php endif; ?>
<p class="url"><i></i>savoffice.eu/<?= $e($one) ?></p>
</body>
</html>
