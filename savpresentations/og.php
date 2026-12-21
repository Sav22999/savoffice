<?php
/** The picture of a shared link (?d=<id>, og:image of index.php): lib/share-card.php drawn by include/og-card.php. */

declare(strict_types=1);

require_once dirname(__DIR__) . '/include/og-card.php';
og_share('savpresentations', ['d'], static function (string $name, string $id, string $lang): ?array {
    require_once __DIR__ . '/lib/share-card.php';
    return share_card($name, $id, $lang);
});
