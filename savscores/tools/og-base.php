<?php
/**
 * The background of the pictures of a link to the Catalogue (og.php): the picture of the app made by tools/og.php of
 * SavOffice (the same circles, logo, «An app of SavOffice» and address), without its words and screenshot, which og.php
 * draws for each score. php tools/og-base.php <it|en> [icon] > page.html; tools/og-base.sh renders them into og/base-<lang>.png
 * and, with the icon of the app where the screenshot goes (for a score without a picture of it), og/base-<lang>-icon.png.
 */
declare(strict_types=1);

$root = dirname(__DIR__, 2);
$lang = ($argv[1] ?? 'it') === 'en' ? 'en' : 'it';
$it = $lang === 'it';
$f = fn(string $p): string => 'file://' . $root . '/' . $p;
$color = '#7a1f3d';
$icon = ($argv[2] ?? '') === 'icon';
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
    .brand img { width: 84px; height: 84px; }
    .brand span { font-size: 54px; letter-spacing: -.04em; line-height: 1; font-weight: 400; }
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
<div class="brand"><img src="<?= $f('savscores/icons/favicon.svg') ?>" alt=""><span>Sav<b>Scores</b></span></div>
<p class="suite"><img src="<?= $f('icons/favicon.svg') ?>" alt=""><?= $it ? 'Un’app di <b>SavOffice</b>' : 'An app of <b>SavOffice</b>' ?></p>
<?php if ($icon): ?><div class="noshot"><img src="<?= $f('savscores/icons/favicon.svg') ?>" alt=""></div><?php endif; ?>
<p class="url"><i></i>savoffice.eu/savscores</p>
</body>
</html>
