<?php
/** The picture of a shared link (?d=<pid>, og:image of index.php): lib/share-card.php drawn by include/og-card.php. */

declare(strict_types=1);

require_once dirname(__DIR__) . '/include/og-card.php';
og_share('savspreadsheets', ['d'], static function (string $name, string $pid, string $lang): ?array {
    require_once __DIR__ . '/lib/share-card.php';
    return share_card($name, $pid, $lang);
});
