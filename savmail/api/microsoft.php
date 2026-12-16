<?php
/**
 * SavMail — where Microsoft sends people back after signing in: the route ml.oauth.callback of the API, at an address without
 * a "?" (Microsoft refuses one with it for the apps that personal accounts can use: Outlook, Hotmail, Live).
 */

declare(strict_types=1);
$_GET['r'] = 'ml.oauth.callback';
require __DIR__ . '/index.php';
