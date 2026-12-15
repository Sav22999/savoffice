<?php
/**
 * /api/?r=auth.sav.callback — where SavAccount comes back for every app of SavOffice: the only address to list in the service
 * on savaccount.eu. The app that started the sign-in is the first part of "state" ("savtasks.…", identity/identity.php): the
 * same request goes on to its own API, where its cookie is, and which checks everything. Nothing is read or kept here.
 */
declare(strict_types=1);
require_once __DIR__ . '/../identity/suite.php';

header('Cache-Control: no-store');
header('Referrer-Policy: no-referrer');
header('X-Robots-Tag: noindex, nofollow');

$state = $_GET['state'] ?? '';
$app = is_string($state) && preg_match('/^(sav[a-z]+)\.[A-Za-z0-9_-]{20,100}$/', $state, $m) && in_array($m[1], SUITE_APPS, true) ? $m[1] : '';
if (($_GET['r'] ?? '') !== 'auth.sav.callback' || ($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET' || $app === '') {
    http_response_code(404);
    header('Content-Type: application/json');
    echo json_encode(['ok' => false, 'error' => 'not_found']);
    return;
}
header('Location: /' . $app . '/api/?' . http_build_query($_GET, '', '&', PHP_QUERY_RFC3986), true, 302);
