<?php
/**
 * SavTrackers — optional credentials.php (git-ignored, blocked from the browser). SavTrackers uses the database, the
 * accounts and the settings of SavSchedules (../savschedules/credentials.php): this file is needed only to change some of
 * them. Every variable is optional; what is not set here comes from SavSchedules.
 */

// Sign in with SavAccount: the service of SavSchedules works if this address is added to its redirect addresses
//   https://www.savoffice.eu/api/?r=auth.sav.callback
// otherwise create a confidential service for SavTrackers on savaccount.eu ("Manage services") and put it here:
// $savaccount_client_id = "";
// $savaccount_client_secret = "";

// $mail_config = null;   // SMTP, as in SavSchedules
// $debug = false;

// Where the photos of the trackers are kept: by default next to the files of SavDrive (<its storage>/apps/savtrackers)
// $trackers_storage_dir = '/path/outside/the/site';
