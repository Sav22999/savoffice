<?php
require_once dirname(__DIR__) . '/include/maintenance-gate.php'; // SavOffice in maintenance: its page, before anything else
// /help/ — the guides of SavOffice: the page of the suite with ?page=help (help.php)
$_GET['page'] = 'help';
unset($_GET['app'], $_GET['topic']);
require dirname(__DIR__) . '/index.php';
