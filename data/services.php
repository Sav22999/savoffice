<?php
/**
 * What the status page and /api/status/ check, by app.
 *   app      database of an app with its credentials.php: [table prefix, what it keeps it, en]; its emails are checked too.
 *            An app that uses the database of another one adds [credentials of that folder, key of its version in meta,
 *            name of the constant of that version in its lib/bootstrap.php]
 *   web      more addresses of the project, besides its own page
 * Projects that are not here only have their page checked.
 */
return [
    'savnewsletters' => ['app' => ['on_', 'Account, gruppi e iscritti', 'Accounts, groups and subscribers'], 'web' => ['widget' => ['widget.js', 'Widget di iscrizione', 'Subscription widget']]],
    'savdrive' => ['app' => ['dr_', 'Account e file', 'Accounts and files']],
    'savdocuments' => ['app' => ['sd_', 'Account e documenti', 'Accounts and documents']],
    'savspreadsheets' => ['app' => ['ss_', 'Account e fogli di calcolo', 'Accounts and spreadsheets']],
    'savbooks' => ['app' => ['sb_', 'Account e libri', 'Accounts and books']],
    'savpresentations' => ['app' => ['sp_', 'Account e presentazioni', 'Accounts and presentations']],
    'savschedules' => ['app' => ['sch_', 'Account e pianificazioni', 'Accounts and schedules']],
    // the apps of SavOffice that keep their tables (and accounts) in the database of SavSchedules
    'savcalendar' => ['app' => ['sch_', 'Calendari ed eventi', 'Calendars and events', ['savschedules', 'cal_schema_version', 'CAL_SCHEMA_VERSION']]],
    'savtasks' => ['app' => ['sch_', 'Liste e attività', 'Lists and tasks', ['savschedules', 'task_schema_version', 'TASK_SCHEMA_VERSION']]],
    'savforms' => ['app' => ['sch_', 'Moduli e risposte', 'Forms and answers', ['savschedules', 'form_schema_version', 'FORM_SCHEMA_VERSION']]],
    'savwhiteboard' => ['app' => ['sch_', 'Lavagne e immagini', 'Boards and pictures', ['savschedules', 'wb_schema_version', 'WB_SCHEMA_VERSION']]],
    'savdiagrams' => ['app' => ['sch_', 'Diagrammi', 'Diagrams', ['savschedules', 'dg_schema_version', 'DG_SCHEMA_VERSION']]],
    'savnotes' => ['app' => ['sch_', 'Quaderni', 'Notebooks', ['savschedules', 'nb_schema_version', 'NB_SCHEMA_VERSION']]],
    'savscores' => ['app' => ['sch_', 'Spartiti', 'Scores', ['savschedules', 'sc_schema_version', 'SC_SCHEMA_VERSION']]],
    'savmail' => ['app' => ['sch_', 'Indirizzi e posta', 'Addresses and mail', ['savschedules', 'ml_schema_version', 'ML_SCHEMA_VERSION']]],
    'savpodcasts' => ['app' => ['sch_', 'Podcast seguiti', 'Podcasts followed', ['savschedules', 'pod_schema_version', 'POD_SCHEMA_VERSION']]],
    'savsplits' => ['app' => ['sch_', 'Gruppi e spese', 'Groups and expenses', ['savschedules', 'split_schema_version', 'SPLIT_SCHEMA_VERSION']]],
    'savcontacts' => ['app' => ['sch_', 'Contatti e gruppi', 'Contacts and groups', ['savschedules', 'con_schema_version', 'CON_SCHEMA_VERSION']]],
    'savreads' => ['app' => ['sch_', 'Articoli e feed', 'Articles and feeds', ['savschedules', 'rd_schema_version', 'RD_SCHEMA_VERSION']]],
    'savpdfs' => ['app' => ['sch_', 'PDF recenti e segnalibri', 'Recent PDFs and bookmarks', ['savschedules', 'pdf_schema_version', 'PDF_SCHEMA_VERSION']]],
    'savconverter' => ['app' => ['sch_', 'Cronologia delle conversioni', 'History of the conversions', ['savschedules', 'cv_schema_version', 'CV_SCHEMA_VERSION']]],
    'savauthenticator' => ['app' => ['sch_', 'Codici di verifica, cifrati', 'Verification codes, encrypted', ['savschedules', 'au_schema_version', 'AU_SCHEMA_VERSION']]],
    'savdiary' => ['app' => ['sch_', 'Diario, cifrato', 'Diary, encrypted', ['savschedules', 'dy_schema_version', 'DY_SCHEMA_VERSION']]],
    'savtrackers' => ['app' => ['sch_', 'Tracker ed elementi', 'Trackers and items', ['savschedules', 'trk_schema_version', 'TRK_SCHEMA_VERSION']]],
    'savinvites' => ['app' => ['sch_', 'Inviti e ospiti', 'Invitations and guests', ['savschedules', 'inv_schema_version', 'INV_SCHEMA_VERSION']]],
    'savclasses' => ['app' => ['sch_', 'Classi e consegne', 'Classes and work handed in', ['savschedules', 'cls_schema_version', 'CLS_SCHEMA_VERSION']]],
    'savchats' => ['app' => ['sch_', 'Chat, cifrate', 'Chats, encrypted', ['savschedules', 'ch_schema_version', 'CH_SCHEMA_VERSION']]],
    'savcompresser' => ['app' => ['sch_', 'Cronologia delle compressioni', 'History of the compressions', ['savschedules', 'cp_schema_version', 'CP_SCHEMA_VERSION']]],
    // SavPhotos keeps its tables in the database of SavDrive (savdrive/lib/photos.php)
    'savphotos' => ['app' => ['dr_', 'Foto e album', 'Photos and albums', ['savdrive', 'photos_schema', 'PHOTOS_SCHEMA']]],
];
