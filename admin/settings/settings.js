/**
 * SavOffice admin portal: the settings (see index.php). The apps have no admin area of their own: everything an
 * administrator changes or reviews is here. In the address after #:
 *   #/                      the settings every app shares (users.php?r=settings): the space, the Vault, the uploads, the
 *                           new accounts; links to the accounts (Users) and to the backups
 *   #/maintenance           the maintenance of SavOffice: on, off, its end, its message (backups.php of SavDrive)
 *   #/<app>[/<tab>]         an app (every app of the suite): its numbers, its content, its reports, the log of what the
 *                           administrators did in it (users.php?r=log, 7 days); the API of the app, /<app>/api/, answers
 *                           only to its own masters: master_emails in its credentials.php)
 *   #/savnewsletters/g/<id> a group of SavNewsletters
 * The accounts themselves (block, space, activation, delete) are on the Users page: one place for every app.
 * POSTs carry the CSRF token of the session, the same in every app of the suite (the session is one).
 */
import { profile } from '/admin/header.js';
import { signInForm, backFromSavAccount } from '/admin/signin.js';

const IT = document.documentElement.lang === 'it';
const L = IT ? '?lang=it' : '';
const main = document.getElementById('main');
const app = document.getElementById('app');
const USERS = main.dataset.api;

// ---------------------------------------------------------------- words

const S = {
  signin_t: ['Sign in as an administrator', 'Accedi come amministratore'],
  signin_p: ['The settings are changed by the administrators of SavOffice (the master_emails of SavDrive). Sign in with your SavOffice account: it works during the maintenance too.', 'Le impostazioni le cambiano gli amministratori di SavOffice (i master_emails di SavDrive). Accedi con il tuo account di SavOffice: funziona anche durante la manutenzione.'],
  forbidden_t: ['This account is not an administrator', 'Questo account non è un amministratore'],
  forbidden_p: ['Sign in with an account listed in master_emails of SavDrive.', 'Accedi con un account elencato in master_emails di SavDrive.'],
  switch: ['Use another account', 'Usa un altro account'],
  noinstall: ['SavDrive is not configured on this server.', 'SavDrive non è configurato su questo server.'],
  error: ['Something went wrong: {e}', 'Qualcosa è andato storto: {e}'],
  retry: ['Try again', 'Riprova'],
  cancel: ['Cancel', 'Annulla'],
  close: ['Close', 'Chiudi'],
  save: ['Save', 'Salva'],
  saved: ['Saved.', 'Salvato.'],
  done: ['Done.', 'Fatto.'],
  search: ['Search', 'Cerca'],
  none: ['Nothing here.', 'Niente qui.'],
  no_results: ['Nothing matches.', 'Nessun risultato.'],
  prev: ['Previous', 'Precedente'],
  next: ['Next', 'Successiva'],
  never: ['never', 'mai'],
  // the maintenance
  mt_t: ['Maintenance', 'Manutenzione'],
  mt_lede: ['While SavOffice is in maintenance, its page and its apps show a notice instead of working; the rest of the site stays open. The admin portal keeps working.', 'Mentre SavOffice è in manutenzione, la sua pagina e le sue app mostrano un avviso invece di funzionare; il resto del sito resta aperto. L’amministrazione continua a funzionare.'],
  mt_nav_on: ['on', 'attiva'],
  mt_off_t: ['SavOffice is open', 'SavOffice è aperto'],
  mt_off_p: ['Everyone can use the apps. Switch the maintenance on before work on the server or on the data: you can choose when it ends by itself and a message for the visitors.', 'Tutti possono usare le app. Attiva la manutenzione prima di lavori sul server o sui dati: puoi scegliere quando finisce da sola e un messaggio per i visitatori.'],
  mt_on: ['SavOffice is in maintenance: its page and its apps are seen only by the administrators with the key (and the admin portal); the rest of the site is open.', 'SavOffice è in manutenzione: la sua pagina e le sue app le vedono solo gli amministratori con la chiave (e l’amministrazione); il resto del sito è aperto.'],
  mt_on_site: ['The whole site is in maintenance (switched on outside this page: cron/maintenance.php or the file /.maintenance by FTP).', 'Tutto il sito è in manutenzione (attivata fuori da questa pagina: cron/maintenance.php o il file /.maintenance via FTP).'],
  mt_until: ['It ends by itself on {at} (Rome time).', 'Finisce da sola {at} (ora di Roma).'],
  mt_no_end: ['It has no end: it lasts until you leave it.', 'Non ha una fine: dura finché non la togli tu.'],
  mt_note: ['Message for the visitors: “{n}”', 'Messaggio per i visitatori: «{n}»'],
  mt_restore: ['A restore is in progress (Backups): SavOffice opens again when it ends.', 'È in corso un ripristino (Backup): SavOffice si riapre quando finisce.'],
  mt_restore_left: ['It was switched on by a restore that did not end: check the data, then leave maintenance.', 'L’ha attivata un ripristino che non è finito: controlla i dati, poi esci dalla manutenzione.'],
  mt_on_b: ['Put SavOffice in maintenance', 'Metti SavOffice in manutenzione'],
  mt_off_b: ['Leave maintenance', 'Esci dalla manutenzione'],
  mt_change_b: ['Change the end or the message', 'Cambia orario o messaggio'],
  mt_done_on: ['SavOffice is in maintenance.', 'SavOffice è in manutenzione.'],
  mt_done_off: ['The site is open again.', 'Il sito è di nuovo aperto.'],
  mt_ended: ['Maintenance over: SavOffice is open again.', 'Manutenzione finita: SavOffice è di nuovo aperto.'],
  mt_seen: ['Checked now: visitors see the maintenance page.', 'Verificato ora: i visitatori vedono la pagina di manutenzione.'],
  mt_open_t: ['Visitors still see SavOffice as usual', 'I visitatori vedono ancora SavOffice come sempre'],
  mt_open_p: ['A page asked as a visitor came back as usual: the files of the gate may not be on the server yet (include/maintenance-gate.php), or a cache in front of the site keeps the pages.', 'Una pagina chiesta come visitatore è tornata normale: forse i file del blocco non sono ancora sul server (include/maintenance-gate.php), o una cache davanti al sito conserva le pagine.'],
  mt_check: ['Check again', 'Verifica di nuovo'],
  mt_key_t: ['The key of the maintenance', 'La chiave della manutenzione'],
  mt_key_p: ['Who has the key (maintenance_key in cron/credentials.php) opens any page of the site once with ?maintenance=<key>: that browser then sees the site as usual for 7 days, with a small badge at the bottom.', 'Chi ha la chiave (maintenance_key in cron/credentials.php) apre una volta una pagina qualsiasi del sito con ?maintenance=<chiave>: da quel browser vede il sito come sempre per 7 giorni, con un piccolo badge in basso.'],
  mt_key_none: ['No key is set (maintenance_key in cron/credentials.php, at least 16 characters): during the maintenance only the admin portal works.', 'Non c’è una chiave (maintenance_key in cron/credentials.php, almeno 16 caratteri): durante la manutenzione funziona solo l’amministrazione.'],
  mt_bypass: ['This browser has the key: you see the site as usual; visitors do not.', 'Questo browser ha la chiave: tu vedi il sito come sempre; i visitatori no.'],
  mt_bypass_off: ['Remove the key from this browser', 'Togli la chiave da questo browser'],
  mt_hist_t: ['Last changes', 'Ultime modifiche'],
  mt_h_on: ['Switched on', 'Attivata'],
  mt_h_on_until: ['Switched on, until {at}', 'Attivata, fino a {at}'],
  mt_h_off: ['Switched off', 'Tolta'],
  mt_h_forced: ['Switched off during a restore', 'Tolta durante un ripristino'],
  mt_h_changed: ['New end: {at}', 'Nuovo orario: {at}'],
  mt_h_changed_none: ['End taken away', 'Tolto l’orario di fine'],
  mt_h_auto: ['by itself', 'da sola'],
  md_t: ['Put SavOffice in maintenance?', 'Mettere SavOffice in manutenzione?'],
  md_p: ['The page of SavOffice and every app of the suite show that they are under maintenance. The administrators with the key, and the admin portal, still see everything.', 'La pagina di SavOffice e ogni app della suite mostrano che sono in manutenzione. Gli amministratori con la chiave, e l’amministrazione, vedono ancora tutto.'],
  md_until: ['Until (optional)', 'Fino a (facoltativo)'],
  md_until_h: ['At that time the site opens again by itself (Rome time). Empty: until you leave it.', 'A quell’ora il sito si riapre da solo (ora di Roma). Vuoto: finché non la togli tu.'],
  md_note: ['Message for the visitors (optional)', 'Messaggio per i visitatori (facoltativo)'],
  md_go: ['Switch on', 'Attiva'],
  md_past: ['Choose a time in the future.', 'Scegli un orario nel futuro.'],
  md_restoring: ['A restore is in progress: the maintenance ends with it.', 'È in corso un ripristino: la manutenzione finisce con lui.'],
  mc_t: ['Change the maintenance', 'Cambiare la manutenzione'],
  mc_p: ['Lengthen it, shorten it or take its end away: the pages of maintenance already open show the new time by themselves.', 'Allungala, accorciala o togli l’orario di fine: le pagine di manutenzione già aperte mostrano da sole il nuovo orario.'],
  mc_done: ['The maintenance has a new end.', 'La manutenzione ha un nuovo orario.'],
  mc_none: ['No end', 'Senza fine'],
  mc_plus: ['+{n} min', '+{n} min'],
  mc_plus_h: ['+1 hour', '+1 ora'],
  mf_b: ['Open SavOffice anyway', 'Riapri SavOffice comunque'],
  mf_t: ['Open SavOffice during the restore?', 'Riaprire SavOffice durante il ripristino?'],
  mf_p: ['The restore is still running and goes on. With SavOffice open, people may change data that the restore is putting back, or see it half done: not advised. The maintenance does not come back by itself.', 'Il ripristino è ancora in corso e continua. Con SavOffice aperto, chi lo usa può modificare dati che il ripristino sta rimettendo a posto, o vederli a metà: sconsigliato. La manutenzione non torna da sola.'],
  mf_sure: ['I understand, open SavOffice now', 'Ho capito, riapri SavOffice adesso'],
  // the menu
  nav: ['Sections', 'Sezioni'],
  shared: ['Shared', 'Condivise'],
  apps: ['Apps', 'App'],
  open_app: ['Open {a}', 'Apri {a}'],
  // the shared settings
  sh_lede: ['They apply to every app of SavOffice, for every account without a choice of its own.', 'Valgono per tutte le app di SavOffice, per ogni account senza una scelta sua.'],
  set_t: ['Space and accounts', 'Spazio e account'],
  set_space: ['Default space', 'Spazio predefinito'],
  set_space_h: ['The space of the whole suite of every account without one of its own: files, documents, photos… of every app.', 'Lo spazio di tutta la suite di ogni account senza uno spazio suo: file, documenti, foto… di ogni app.'],
  set_vault: ['Share of the space for the Vault (%)', 'Parte dello spazio per il Vault (%)'],
  set_vault_h: ['The Vault of each account without a limit of its own keeps at most this share of its space (100% = all of it).', 'Il Vault di ogni account senza un limite suo contiene al massimo questa parte del suo spazio (100% = tutto).'],
  set_up: ['Files uploaded or downloaded at the same time', 'File caricati o scaricati contemporaneamente'],
  set_up_h: ['From 1 to 10, in SavDrive and SavPhotos. More can be faster, but they ask more of the server.', 'Da 1 a 10, in SavDrive e SavPhotos. Di più può essere più veloce, ma chiede di più al server.'],
  set_active: ['New accounts can use SavDrive and SavPhotos at once', 'I nuovi account possono usare subito SavDrive e SavPhotos'],
  set_active_h: ['Off: they wait until an administrator activates them in Users.', 'Spento: aspettano che un amministratore li attivi in Utenti.'],
  set_bad_pc: ['Write a share from 1 to 100.', 'Scrivi una parte da 1 a 100.'],
  set_bad_up: ['Write a number from 1 to 10.', 'Scrivi un numero da 1 a 10.'],
  q_bad: ['Write a space between 1 MB and 10 TB.', 'Scrivi uno spazio tra 1 MB e 10 TB.'],
  unit: ['Unit', 'Unità'],
  set_given: ['Space given in all: {g}', 'Spazio assegnato in tutto: {g}'],
  set_unl: ['{n} with unlimited space', '{n} con spazio illimitato'],
  set_stored: ['Kept now: {s}', 'Occupato ora: {s}'],
  set_free: ['{f} free on the disk', '{f} liberi sul disco'],
  more_t: ['Elsewhere in the admin portal', 'Altrove nell’amministrazione'],
  more_users: ['Accounts: the space or the Vault of one person, activation, sessions, block, delete', 'Account: lo spazio o il Vault di una persona, attivazione, sessioni, blocco, eliminazione'],
  more_backups: ['The backups of every night, the restores', 'I backup di ogni notte, i ripristini'],
  more_help: ['The articles of the guide', 'Gli articoli della guida'],
  masters_note: ['Every app answers only to its own administrators (master_emails in its credentials.php): an app you are not an administrator of says so in its section.', 'Ogni app risponde solo ai suoi amministratori (master_emails nel suo credentials.php): un’app di cui non sei amministratore lo dice nella sua sezione.'],
  // an app
  app_forbidden: ['Your account is not an administrator of {a}: add its address to master_emails in the credentials.php of {a}.', 'Il tuo account non è un amministratore di {a}: aggiungi il suo indirizzo a master_emails nel credentials.php di {a}.'],
  app_noinstall: ['{a} is not configured on this server.', '{a} non è configurata su questo server.'],
  app_maint: ['{a} is in maintenance: its section works again when the maintenance ends (or with the key of the maintenance).', '{a} è in manutenzione: la sua sezione torna a funzionare quando la manutenzione finisce (o con la chiave della manutenzione).'],
  tab_overview: ['Overview', 'Panoramica'],
  tab_reports: ['Reports', 'Segnalazioni'],
  tab_accounts: ['Accounts', 'Account'],
  tab_log: ['Log', 'Registro'],
  tab_docs: ['Documents', 'Documenti'],
  tab_books: ['Books', 'Libri'],
  tab_sheets: ['Workbooks', 'Cartelle di lavoro'],
  tab_schedules: ['Schedules', 'Pianificazioni'],
  tab_decks: ['Presentations', 'Presentazioni'],
  tab_groups: ['Groups', 'Gruppi'],
  privacy: ['The administrators see who owns something and how big it is, never what is inside: a reported item can be looked at while its report is open.', 'Gli amministratori vedono di chi è un contenuto e quanto è grande, mai cosa contiene: un contenuto segnalato si può guardare finché la segnalazione è aperta.'],
  accounts_in_users: ['To block, unblock or delete an account, or to change its space, use Users: it works the same for every app.', 'Per bloccare, sbloccare o eliminare un account, o cambiarne lo spazio, usa Utenti: vale per tutte le app.'],
  go_users: ['Open Users', 'Apri Utenti'],
  owner_in_users: ['Owner in Users', 'Proprietario in Utenti'],
  // numbers
  n_users: ['Accounts', 'Account'],
  b_users: ['Accounts that used it', 'Account che l’hanno usata'],
  b_lede: ['{a} has no administration of its own: here are its numbers, never what is inside. The accounts are managed in Users, for every app.', '{a} non ha un’amministrazione sua: qui ci sono i suoi numeri, mai cosa contengono. Gli account si gestiscono in Utenti, per tutte le app.'],
  n_codes: ['Codes', 'Codici'],
  n_calendars: ['Calendars', 'Calendari'],
  n_events: ['Events', 'Eventi'],
  n_jobs: ['Jobs', 'Lavori'],
  n_contacts: ['Contacts', 'Contatti'],
  n_diagrams: ['Diagrams', 'Diagrammi'],
  n_scores: ['Scores', 'Spartiti'],
  n_entries: ['Entries', 'Pagine'],
  n_forms: ['Forms', 'Moduli'],
  n_responses: ['Responses', 'Risposte'],
  n_mailboxes: ['Accounts with their mail set up', 'Account con la posta configurata'],
  n_notebooks: ['Notebooks', 'Quaderni'],
  n_pdfs: ['PDFs', 'PDF'],
  n_podcasts: ['Podcasts', 'Podcast'],
  n_subscriptions: ['Subscriptions', 'Iscrizioni'],
  n_articles: ['Articles', 'Articoli'],
  n_feeds: ['Feeds', 'Feed'],
  n_expenses: ['Expenses', 'Spese'],
  n_lists: ['Lists', 'Liste'],
  n_tasks: ['Tasks', 'Attività'],
  n_boards: ['Boards', 'Lavagne'],
  n_active: ['Active', 'Attivi'],
  n_active30: ['Active in 30 days', 'Attivi in 30 giorni'],
  n_active7: ['Active in 7 days', 'Attivi in 7 giorni'],
  n_online: ['Online', 'Online'],
  n_waiting: ['Waiting for activation', 'In attesa di attivazione'],
  n_blocked: ['Blocked', 'Bloccati'],
  n_files: ['Files', 'File'],
  n_classes: ['Classes', 'Classi'],
  n_members: ['Members', 'Iscritti'],
  n_posts: ['Posts', 'Post'],
  n_work: ['Work handed in', 'Lavori consegnati'],
  n_trackers: ['Trackers', 'Tracker'],
  n_items: ['Items', 'Elementi'],
  n_envelopes: ['Messages waiting', 'Messaggi in attesa'],
  n_folders: ['Folders', 'Cartelle'],
  n_stored: ['Kept', 'Occupato'],
  n_disk: ['Free on the disk', 'Libero sul disco'],
  n_reports: ['Open reports', 'Segnalazioni aperte'],
  n_docs: ['Documents', 'Documenti'],
  n_books: ['Books', 'Libri'],
  n_sheets: ['Workbooks', 'Cartelle di lavoro'],
  n_editing: ['Changed in 30 days', 'Modificati in 30 giorni'],
  n_images: ['Pictures', 'Immagini'],
  n_schedules: ['Schedules', 'Pianificazioni'],
  n_polls: ['Polls', 'Sondaggi'],
  n_answers: ['Answers', 'Risposte'],
  n_guests: ['Guests', 'Ospiti'],
  n_decks: ['Presentations', 'Presentazioni'],
  n_public: ['{n} with a link', '{n} con link'],
  n_slides: ['Slides', 'Diapositive'],
  n_media: ['Pictures and videos', 'Immagini e video'],
  n_suspended: ['{n} suspended', '{n} sospese'],
  n_unverified: ['{n} not confirmed', '{n} non confermati'],
  n_groups: ['Groups', 'Gruppi'],
  n_subs: ['Subscribers', 'Iscritti'],
  n_sent: ['Emails sent', 'Email inviate'],
  n_photos: ['Photos', 'Foto'],
  n_videos: ['Videos', 'Video'],
  n_albums: ['Albums', 'Album'],
  n_shared_albums: ['Shared albums', 'Album condivisi'],
  n_photos_on: ['With SavPhotos', 'Con SavPhotos'],
  n_photos_used: ['Who used it', 'Chi l’ha usata'],
  last30: ['The last 30 days', 'Gli ultimi 30 giorni'],
  new_users: ['New accounts', 'Nuovi account'],
  new_decks: ['New presentations', 'Nuove presentazioni'],
  // common words of the lists
  owner: ['Owner', 'Proprietario'],
  updated: ['Changed', 'Modificato'],
  created: ['Created', 'Creato'],
  access: ['Access', 'Accesso'],
  a_link: ['Anyone with the link', 'Chiunque abbia il link'],
  a_private: ['Private', 'Privato'],
  reason: ['Reason', 'Motivo'],
  status: ['Status', 'Stato'],
  suspended: ['Suspended', 'Sospeso'],
  trashed: ['In the trash', 'Nel cestino'],
  suspend: ['Suspend', 'Sospendi'],
  unsuspend: ['Restore', 'Riattiva'],
  suspend_note: ['Note (the owner sees it)', 'Nota (la vede il proprietario)'],
  view: ['Look at it', 'Guarda'],
  review: ['Review', 'Esamina'],
  r_reopen: ['Reopen', 'Riapri'],
  rd_lede: ['The reports of the people: look at what was reported, then decide. Removing suspends the content: the owner keeps it but cannot share or change it until an administrator restores it.', 'Le segnalazioni delle persone: guarda cosa è stato segnalato, poi decidi. Rimuovere sospende il contenuto: il proprietario lo conserva ma non può condividerlo né modificarlo finché un amministratore non lo riattiva.'],
  rd_sus_doc: ['Suspend the document', 'Sospendi il documento'],
  tab_catalog: ['Catalogue', 'Catalogo'],
  n_published: ['In the Catalogue', 'Nel Catalogo'],
  n_collections: ['Collections', 'Raccolte'],
  n_likes: ['Likes', 'Mi piace'],
  n_copies_plays: ['{c} copies · {p} plays', '{c} copie · {p} ascolti'],
  sc_f_all: ['All', 'Tutti'],
  sc_f_reported: ['Reported', 'Segnalati'],
  sc_f_suspended: ['Suspended', 'Sospesi'],
  sc_published_by: ['Shown as {x}', 'Mostrato come {x}'],
  sc_lib_t: ['The SavScores library', 'La biblioteca di SavScores'],
  sc_lib_d: ['{n} scores of works in the public domain (Bach, Beethoven, Mozart…), written out for the Catalogue and published as «SavScores», marked as coming from the system itself (the account they are in is yours): {p} are in it. Publishing again updates them, and adds the new ones.', '{n} spartiti di opere di pubblico dominio (Bach, Beethoven, Mozart…), trascritti per il Catalogo e pubblicati come «SavScores», segnati come provenienti dal sistema stesso (l’account in cui stanno è il tuo): {p} ci sono già. Pubblicarli di nuovo li aggiorna e aggiunge quelli nuovi.'],
  sc_lib_go: ['Publish them', 'Pubblicali'],
  sc_lib_again: ['Update them', 'Aggiornali'],
  sc_lib_done: ['{a} added, {u} updated', '{a} aggiunti, {u} aggiornati'],
  sc_look_t: ['The Catalogue is public: every score and public collection in it can be looked at. A suspended one leaves the Catalogue (only its owner still sees it, with your note); the scores of the accounts stay private.', 'Il Catalogo è pubblico: ogni spartito e raccolta pubblica che contiene si può guardare. Uno sospeso esce dal Catalogo (lo vede solo chi l’ha pubblicato, con la tua nota); gli spartiti degli account restano privati.'],
  rd_sus_sheet: ['Suspend the spreadsheet', 'Sospendi il foglio di calcolo'],
  rd_sus_book: ['Suspend the book', 'Sospendi il libro'],
  rd_sus_sch: ['Suspend the schedule', 'Sospendi la pianificazione'],
  rd_sus_deck: ['Suspend the presentation', 'Sospendi la presentazione'],
  rd_sus_any: ['Suspend it: the owner keeps it, nobody else can open it', 'Sospendilo: il proprietario lo conserva, nessun altro può aprirlo'],
  rd_sus_chat: ['Stop this account from writing to who reported it', 'Impedisci a questo account di scrivere a chi l’ha segnalato'], mk_chat: ['Chat', 'Chat'],
  rd_gone: ['No longer there', 'Non c’è più'],
  // what a report points to, in the apps of the shared moderation (mod_route of identity/moderation.php)
  mk_form: ['Form', 'Modulo'], mk_event: ['Invitation', 'Invito'], mk_album: ['Album', 'Album'], mk_tracker: ['Tracker', 'Tracker'], mk_item: ['Item', 'Elemento'],
  mk_group: ['Group', 'Gruppo'], mk_newsletter: ['Newsletter', 'Newsletter'], mk_board: ['Board', 'Lavagna'], mk_notebook: ['Notebook', 'Quaderno'],
  mk_diagram: ['Diagram', 'Diagramma'], mk_score: ['Score', 'Spartito'], mk_sharedscore: ['Shared score', 'Spartito condiviso'], mk_collection: ['Collection', 'Raccolta'], mk_list: ['List', 'Lista'], mk_calendar: ['Calendar', 'Calendario'], mk_class: ['Class', 'Classe'], mk_post: ['Post', 'Post'],
  rd_blocked_already: ['The owner is already blocked in every app.', 'Il proprietario è già bloccato in tutte le app.'],
  rd_reopen_t: ['Back among those to decide', 'Torna tra quelle da decidere'],
  r_none: ['No reports.', 'Nessuna segnalazione.'],
  words_n: ['{n} words', '{n} parole'],
  cells_n: ['{n} cells', '{n} celle'],
  answers_n: ['{n} answers', '{n} risposte'],
  slides_n: ['{n} slides', '{n} diapositive'],
  people_n: ['{n} people', '{n} persone'],
  k_poll: ['Poll', 'Sondaggio'],
  k_slots: ['Time slots', 'Fasce orarie'],
  k_booking: ['Booking', 'Prenotazione'],
  f_all: ['All', 'Tutte'],
  f_public: ['With a link', 'Con link'],
  f_reported: ['Reported', 'Segnalate'],
  f_suspended: ['Suspended', 'Sospese'],
  // reasons of the reports
  rep_spam: ['Spam or advertising', 'Spam o pubblicità'],
  rep_phishing: ['Phishing or a scam', 'Phishing o truffa'],
  rep_scam: ['A scam or asks for personal data', 'Una truffa o chiede dati personali'],
  rep_malware: ['Malware, phishing or a scam', 'Malware, phishing o truffa'],
  rep_abuse: ['Abusive content', 'Contenuti offensivi'],
  rep_offensive: ['Abusive content', 'Contenuti offensivi'],
  rep_illegal: ['Illegal content', 'Contenuto illecito'],
  rep_copyright: ['Copyright infringement', 'Violazione del diritto d’autore'],
  rep_csam: ['Material that exploits minors', 'Materiale che sfrutta minori'],
  rep_privacy: ['Someone’s private data', 'Dati personali di qualcuno'],
  rep_other: ['Something else', 'Altro'],
  // SavDrive: the reports of the shared links (DSA)
  dr_lede: ['The reports of public links and temporary links: look at what was reported, then decide. The owner is told why by email.', 'Le segnalazioni dei link pubblici e dei link temporanei: guarda cosa è stato segnalato, poi decidi. Il proprietario riceve il motivo via email.'],
  dr_show: ['Show', 'Mostra'],
  dr_open: ['To decide', 'Da decidere'],
  dr_resolved: ['Decided', 'Decise'],
  dr_all: ['All', 'Tutte'],
  dr_kind_share: ['Public link', 'Link pubblico'],
  dr_kind_temp: ['Temporary link', 'Link temporaneo'],
  dr_kind_album: ['Album of SavPhotos', 'Album di SavPhotos'],
  dr_st_open: ['To decide', 'Da decidere'],
  dr_st_removed: ['Removed', 'Rimosso'],
  dr_st_dismissed: ['Dismissed', 'Archiviata'],
  dr_owner_gone: ['The owner is gone.', 'Il proprietario non c’è più.'],
  dr_blocked: ['Blocked', 'Bloccato'],
  dr_gone: ['The content is not there any more.', 'Il contenuto non c’è più.'],
  dr_folder: ['Folder', 'Cartella'],
  dr_open_link: ['Open the link', 'Apri il link'],
  dr_reporter: ['Reported by {w}', 'Segnalato da {w}'],
  dr_anon: ['someone without an account', 'qualcuno senza account'],
  dr_seen: ['looked at {w}', 'guardato {w}'],
  dr_decided: ['Decided {w}', 'Deciso {w}'],
  dr_resolve: ['Decide', 'Decidi'],
  dr_decision: ['Decision', 'Decisione'],
  dr_remove: ['Remove', 'Rimuovi'],
  dr_remove_t: ['The report is right: act on the content.', 'La segnalazione è fondata: intervieni sul contenuto.'],
  dr_dismiss: ['Dismiss', 'Archivia'],
  dr_dismiss_t: ['Nothing wrong: the content stays.', 'Niente di sbagliato: il contenuto resta.'],
  dr_act_link: ['Turn the link off', 'Disattiva il link'],
  dr_act_trash: ['Move the file to the owner’s trash', 'Sposta il file nel cestino del proprietario'],
  dr_act_block: ['Block the owner in every app', 'Blocca il proprietario in tutte le app'],
  dr_block_note: ['A blocked account is signed out everywhere and shows in Users.', 'Un account bloccato viene disconnesso ovunque e compare in Utenti.'],
  dr_note: ['Why (the owner reads it)', 'Perché (lo legge il proprietario)'],
  dr_mail_note: ['With email set up, the owner gets the decision and its reason.', 'Con l’email configurata, il proprietario riceve la decisione e il motivo.'],
  dr_apply: ['Apply', 'Applica'],
  dr_did_link: ['link turned off', 'link disattivato'],
  dr_did_trash: ['moved to the trash', 'spostato nel cestino'],
  dr_did_block: ['owner blocked', 'proprietario bloccato'],
  dr_waiting: ['{n} accounts wait to be activated', '{n} account aspettano di essere attivati'],
  // SavPhotos
  ph_who: ['Who can use SavPhotos', 'Chi può usare SavPhotos'],
  ph_def: ['For the accounts without a choice of their own', 'Per gli account senza una scelta loro'],
  ph_def_off: ['Nobody, until an administrator turns it on', 'Nessuno, finché un amministratore non lo attiva'],
  ph_def_off_t: ['Turn it on account by account in Accounts.', 'Attivalo account per account in Account.'],
  ph_def_on: ['Every account that can use SavDrive', 'Ogni account che può usare SavDrive'],
  ph_def_on_t: ['Turn it off for whoever should not have it.', 'Spegnilo per chi non deve averlo.'],
  ph_masters: ['The administrators can always use it. The space and the activation of the account are the ones of SavDrive (Users).', 'Gli amministratori possono sempre usarlo. Lo spazio e l’attivazione dell’account sono quelli di SavDrive (Utenti).'],
  ph_show: ['Show', 'Mostra'],
  ph_all: ['All', 'Tutti'],
  ph_is_on: ['With SavPhotos', 'Con SavPhotos'],
  ph_is_off: ['Without SavPhotos', 'Senza SavPhotos'],
  ph_by_default: ['as the default', 'come predefinito'],
  ph_drive_off: ['SavDrive not active', 'SavDrive non attivo'],
  ph_unverified: ['Not confirmed', 'Non confermato'],
  ph_admin: ['Administrator', 'Amministratore'],
  ph_turn_on: ['Turn on', 'Attiva'],
  ph_turn_off: ['Turn off', 'Spegni'],
  ph_follow: ['Back to the default', 'Torna al predefinito'],
  ph_on_all: ['Turn on for all {n}', 'Attiva per tutti e {n}'],
  ph_n_off: ['{n} accounts without SavPhotos.', '{n} account senza SavPhotos.'],
  ph_photos: ['{n} photos and videos · {s}', '{n} foto e video · {s}'],
  ph_no_photos: ['No photos', 'Nessuna foto'],
  ph_albums: ['{n} albums', '{n} album'],
  ph_on_n: ['Turned on for {n}: they were told by email.', 'Attivato per {n}: sono stati avvisati via email.'],
  ph_off_n: ['Turned off for {n}.', 'Spento per {n}.'],
  ph_reset_n: ['Back to the default for {n}.', 'Tornato al predefinito per {n}.'],
  // SavPresentations
  pr_look_t: ['The private presentations stay private: only the ones with a link and the reported ones can be looked at, and every look is written in the log.', 'Le presentazioni private restano private: si possono guardare solo quelle con link e quelle segnalate, e ogni sguardo finisce nel registro.'],
  pr_suspend_t: ['Nobody can open it until it is restored; the owner sees the note.', 'Nessuno può aprirla finché non viene riattivata; il proprietario vede la nota.'],
  pr_when: ['When', 'Quando'],
  pr_who: ['Who', 'Chi'],
  pr_action: ['Action', 'Azione'],
  pr_target: ['On', 'Su'],
  pr_note: ['Note', 'Nota'],
  log_lede: ['What the administrators did in this app: the last {n} days, then it is deleted by itself.', 'Cosa hanno fatto gli amministratori in questa app: gli ultimi {n} giorni, poi si cancella da solo.'],
  log_none: ['Nothing in the last {n} days.', 'Niente negli ultimi {n} giorni.'],
  log_block: ['Account blocked', 'Account bloccato'],
  log_unblock: ['Account unblocked', 'Account sbloccato'],
  log_delete_user: ['Account deleted', 'Account eliminato'],
  log_signout: ['Signed out everywhere', 'Disconnesso ovunque'],
  log_suspend: ['Suspended', 'Sospeso'],
  log_unsuspend: ['Restored', 'Riattivato'],
  log_restore: ['Restored', 'Riattivato'],
  log_report_close: ['Report decided', 'Segnalazione decisa'],
  log_report_open: ['Report reopened', 'Segnalazione riaperta'],
  log_view: ['Looked at', 'Guardato'],
  log_view_group: ['Group opened (members and subscribers)', 'Gruppo aperto (membri e iscritti)'],
  log_group_suspend: ['Group suspended', 'Gruppo sospeso'],
  log_group_active: ['Group reactivated', 'Gruppo riattivato'],
  log_photos_on: ['SavPhotos turned on', 'SavPhotos attivata'],
  log_photos_off: ['SavPhotos turned off', 'SavPhotos disattivata'],
  log_photos_default: ['Back to the default', 'Tornato al predefinito'],
  log_photos_settings: ['Who can use SavPhotos changed', 'Cambiato chi può usare SavPhotos'],
  // SavNewsletters
  nl_lede: ['Every group of the platform. A suspended group cannot change or send anything and collects no subscribers. Its outgoing settings (SMTP) are never shown here.', 'Tutti i gruppi della piattaforma. Un gruppo sospeso non può cambiare né inviare nulla e non raccoglie iscritti. Le sue impostazioni di invio (SMTP) qui non si vedono mai.'],
  nl_search: ['Search groups', 'Cerca gruppi'],
  nl_group: ['Group', 'Gruppo'],
  nl_from: ['Sends from', 'Invia da'],
  nl_not_set: ['not set up', 'non configurato'],
  nl_members: ['Members', 'Membri'],
  nl_subs: ['Subscribers', 'Iscritti'],
  nl_sent: ['Sent', 'Inviate'],
  nl_upcoming: ['Coming', 'In arrivo'],
  nl_active: ['Active', 'Attivo'],
  nl_disabled: ['Suspended', 'Sospeso'],
  nl_suspend: ['Suspend the group', 'Sospendi il gruppo'],
  nl_suspend_t: ['Suspend {n}? Until it is reactivated nothing can be changed or sent and no subscribers are collected.', 'Sospendere {n}? Finché non viene riattivato non si può cambiare né inviare nulla e non si raccolgono iscritti.'],
  nl_reactivate: ['Reactivate', 'Riattiva'],
  nl_back: ['Every group', 'Tutti i gruppi'],
  nl_general: ['General', 'Generale'],
  nl_slug: ['Address', 'Indirizzo'],
  nl_from_name: ['Sender name', 'Nome del mittente'],
  nl_langs: ['Languages', 'Lingue'],
  nl_tz: ['Time zone', 'Fuso orario'],
  nl_page: ['Subscription page', 'Pagina di iscrizione'],
  nl_reasons: ['Why they left', 'Perché se ne sono andati'],
  nl_no_reasons: ['No reasons given.', 'Nessun motivo indicato.'],
  nl_newsletters: ['Newsletters', 'Newsletter'],
  nl_no_nl: ['No newsletters yet.', 'Ancora nessuna newsletter.'],
  nl_by: ['by {n}', 'di {n}'],
  nl_subscribers: ['Subscribers', 'Iscritti'],
  nl_no_subs: ['No subscribers yet.', 'Ancora nessun iscritto.'],
  nl_email: ['Email', 'Email'],
  nl_lang: ['Language', 'Lingua'],
  nl_source: ['From', 'Da'],
  nl_since: ['Since', 'Dal'],
  nl_untitled: ['Untitled', 'Senza titolo'],
  nl_preview: ['Preview', 'Anteprima'],
  st_draft: ['Draft', 'Bozza'], st_pending: ['To approve', 'Da approvare'], st_scheduled: ['Scheduled', 'Programmata'], st_rejected: ['Not approved', 'Non approvata'],
  st_expired: ['Slot missed', 'Orario mancato'], st_cancelled: ['Cancelled', 'Annullata'], st_sending: ['Sending', 'In invio'], st_sent: ['Sent', 'Inviata'], st_failed: ['Failed', 'Non riuscita'],
  sub_active: ['Subscribed', 'Iscritto'], sub_pending: ['To confirm', 'Da confermare'], sub_unsubscribed: ['Unsubscribed', 'Disiscritto'],
  src_page: ['Page', 'Pagina'], src_widget: ['Widget', 'Widget'], src_import: ['Import', 'Importazione'], src_manual: ['Added by hand', 'Aggiunto a mano'], src_api: ['API', 'API'],
  role_owner: ['Owner', 'Proprietario'], role_admin: ['Administrator', 'Amministratore'], role_publisher: ['Publisher', 'Editore'], role_moderator: ['Moderator', 'Moderatore'], role_user: ['User', 'Utente'],
};
function t(k, v = {}) {
  const w = S[k];
  return (w ? w[IT ? 1 : 0] : k).replace(/\{(\w+)\}/g, (_, x) => v[x] ?? '');
}

/** The apps with a part of their own here, and their sections. api: the app whose API answers (SavPhotos lives in SavDrive). */
const APPS = [ // every app of the suite; basic: no administration of its own, only its numbers (master.overview) and the log
  { key: 'savauthenticator', name: 'SavAuthenticator', tabs: ['overview', 'log'], basic: [['codes', 'key-round']] },
  { key: 'savbooks', name: 'SavBooks', kind: 'book', tabs: ['overview', 'books', 'reports', 'log'] },
  { key: 'savcalendar', name: 'SavCalendar', tabs: ['overview', 'reports', 'log'], mod: true, basic: [['calendars', 'calendar'], ['events', 'calendar-days']] },
  { key: 'savchats', name: 'SavChats', tabs: ['overview', 'reports', 'log'], mod: true, sus: 'rd_sus_chat', basic: [['items', 'lock'], ['envelopes', 'mail'], ['files', 'paperclip']] },
  { key: 'savclasses', name: 'SavClasses', tabs: ['overview', 'reports', 'log'], mod: true, basic: [['classes', 'graduation-cap'], ['members', 'users'], ['posts', 'megaphone'], ['work', 'file-check'], ['files', 'paperclip']] },
  { key: 'savcompresser', name: 'SavCompresser', tabs: ['overview', 'log'], basic: [['jobs', 'archive']] },
  { key: 'savcontacts', name: 'SavContacts', tabs: ['overview', 'log'], basic: [['contacts', 'contact'], ['groups', 'users']] },
  { key: 'savconverter', name: 'SavConverter', tabs: ['overview', 'log'], basic: [['jobs', 'refresh-cw']] },
  { key: 'savdiagrams', name: 'SavDiagrams', tabs: ['overview', 'reports', 'log'], mod: true, basic: [['diagrams', 'workflow']] },
  { key: 'savdiary', name: 'SavDiary', tabs: ['overview', 'log'], basic: [['entries', 'book-open'], ['photos', 'image']] },
  { key: 'savdocuments', name: 'SavDocuments', kind: 'doc', tabs: ['overview', 'docs', 'reports', 'log'] },
  { key: 'savdrive', name: 'SavDrive', tabs: ['overview', 'reports', 'log'] },
  { key: 'savforms', name: 'SavForms', tabs: ['overview', 'reports', 'log'], mod: true, basic: [['forms', 'clipboard-list'], ['responses', 'inbox']] },
  { key: 'savinvites', name: 'SavInvites', tabs: ['overview', 'reports', 'log'], mod: true, basic: [['events', 'party-popper'], ['guests', 'user-check']] },
  { key: 'savmail', name: 'SavMail', tabs: ['overview', 'log'], basic: [['mailboxes', 'mail']] },
  { key: 'savnewsletters', name: 'SavNewsletters', tabs: ['groups', 'reports', 'log'], mod: true },
  { key: 'savnotes', name: 'SavNotebooks', tabs: ['overview', 'log'], basic: [['notebooks', 'notebook']] },
  { key: 'savpdfs', name: 'SavPdfs', tabs: ['overview', 'log'], basic: [['pdfs', 'file-text']] },
  { key: 'savphotos', name: 'SavPhotos', api: 'savdrive', tabs: ['overview', 'accounts', 'log'] },
  { key: 'savpodcasts', name: 'SavPodcasts', tabs: ['overview', 'log'], basic: [['podcasts', 'podcast'], ['subscriptions', 'list']] },
  { key: 'savpresentations', name: 'SavPresentations', tabs: ['overview', 'decks', 'reports', 'log'] },
  { key: 'savreads', name: 'SavReads', tabs: ['overview', 'log'], basic: [['articles', 'newspaper'], ['feeds', 'rss']] },
  { key: 'savschedules', name: 'SavSchedules', tabs: ['overview', 'schedules', 'reports', 'log'] },
  { key: 'savscores', name: 'SavScores', tabs: ['overview', 'catalog', 'reports', 'log'], mod: true },
  { key: 'savsplits', name: 'SavSplits', tabs: ['overview', 'reports', 'log'], mod: true, basic: [['groups', 'users'], ['expenses', 'receipt']] },
  { key: 'savspreadsheets', name: 'SavSpreadsheets', kind: 'sheet', tabs: ['overview', 'sheets', 'reports', 'log'] },
  { key: 'savtasks', name: 'SavTasks', tabs: ['overview', 'reports', 'log'], mod: true, basic: [['lists', 'list'], ['tasks', 'list-checks']] },
  { key: 'savtrackers', name: 'SavTrackers', tabs: ['overview', 'reports', 'log'], mod: true, basic: [['trackers', 'layout-grid'], ['items', 'list'], ['photos', 'image']] },
  { key: 'savwhiteboard', name: 'SavWhiteboard', tabs: ['overview', 'reports', 'log'], mod: true, basic: [['boards', 'presentation'], ['media', 'images']] },
];
const appOf = (k) => APPS.find((a) => a.key === k);

// ---------------------------------------------------------------- small helpers

function h(tag, attrs, ...kids) {
  const [name, ...cls] = tag.split('.');
  const el = document.createElement(name);
  if (cls.length) el.className = cls.join(' ');
  if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat(Infinity)) if (k != null && k !== false) el.append(k instanceof Node ? k : String(k));
  return el;
}
const fill = (el, ...kids) => el.replaceChildren(...kids.flat(Infinity).filter((k) => k != null && k !== false));
const icon = (name, slot) => h('sav-icon', { name, slot });
const toast = (msg, variant = 'neutral') => window.Sav?.toast?.(msg, { variant, duration: variant === 'danger' ? 8000 : 4000, closable: true });
const num = (n) => new Intl.NumberFormat(IT ? 'it' : 'en').format(Number(n) || 0);
function size(b) {
  b = Number(b) || 0;
  const u = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  while (b >= 1024 && i < u.length - 1) { b /= 1024; i++; }
  return new Intl.NumberFormat(IT ? 'it' : 'en', { maximumFractionDigits: i && b < 10 ? 1 : 0 }).format(b) + ' ' + u[i];
}
/** A date of an API: seconds (users.php) or an ISO text (the apps); null when there is none. */
function date(v) {
  if (v == null || v === '') return null;
  const d = typeof v === 'number' ? new Date(v * 1000) : new Date(String(v).includes('T') || String(v).endsWith('Z') ? v : String(v).replace(' ', 'T') + 'Z');
  return Number.isNaN(d.getTime()) ? null : d;
}
const longDate = (v) => { const d = date(v); return d ? new Intl.DateTimeFormat(IT ? 'it' : 'en', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(d) : '—'; };
const shortDate = (v) => { const d = date(v); return d ? new Intl.DateTimeFormat(IT ? 'it' : 'en', { day: 'numeric', month: 'short', year: 'numeric' }).format(d) : '—'; };
/** "3 hours ago", "yesterday"… */
function ago(v) {
  const d0 = date(v);
  if (!d0) return t('never');
  const rtf = new Intl.RelativeTimeFormat(IT ? 'it' : 'en', { numeric: 'auto' });
  const d = (d0.getTime() - Date.now()) / 1000;
  const a = Math.abs(d);
  if (a < 60) return rtf.format(0, 'minute');
  if (a < 3600) return rtf.format(Math.round(d / 60), 'minute');
  if (a < 86400) return rtf.format(Math.round(d / 3600), 'hour');
  if (a < 86400 * 30) return rtf.format(Math.round(d / 86400), 'day');
  if (a < 86400 * 365) return rtf.format(Math.round(d / (86400 * 30)), 'month');
  return rtf.format(Math.round(d / (86400 * 365)), 'year');
}
const badge = (variant, text, appearance = 'soft') => h('sav-badge', { variant, appearance, pill: true, size: 'sm' }, text);
const btn = (label, ic, onclick, extra = {}) => h('sav-button', { size: 'sm', appearance: 'outline', onclick, ...extra }, ic ? icon(ic, 'prefix') : null, label);
const stat = (label, value, ic, caption) => h('sav-stat', { label, value: typeof value === 'number' ? num(value) : String(value ?? '—'), icon: ic, caption: caption || null });
const reason = (r) => (S['rep_' + r] ? t('rep_' + r) : r || t('rep_other'));
/** A table of SavComponents: heads, then rows of cells. */
const table = (heads, rows) => h('sav-table', { hover: true }, h('table', h('thead', h('tr', heads.map((x) => h('th', x)))), h('tbody', rows.map((r) => (r instanceof Node ? r : h('tr', r.map((c) => h('td', c))))))));
/** A search field that calls fn(text) a moment after typing stops. */
function search(fn, label = t('search'), value = '') {
  const q = h('sav-input', { type: 'search', label, value, clearable: true }, icon('search', 'prefix'));
  let to;
  q.addEventListener('input', () => { clearTimeout(to); to = setTimeout(() => fn((q.value || '').trim()), 300); });
  return q;
}
/** A window with a body and buttons ({label, variant, run}: run returns false to keep it open). */
function dialog(label, body, actions = [], attrs = {}) {
  const dlg = h('sav-dialog', { label, ...attrs }, body,
    actions.map((a) => {
      const b = h('sav-button', { slot: 'footer', variant: a.variant || null, appearance: a.run ? null : 'outline' }, a.icon ? icon(a.icon, 'prefix') : null, a.label);
      b.addEventListener('click', async () => {
        if (!a.run) { dlg.open = false; return; }
        b.loading = true;
        try { if ((await a.run()) !== false) dlg.open = false; } catch (e) { toast(errText(e), 'danger'); } finally { b.loading = false; }
      });
      return b;
    }));
  dlg.addEventListener('sav-hide', (e) => { if (e.target === dlg) dlg.remove(); });
  document.body.append(dlg);
  requestAnimationFrame(() => { dlg.open = true; });
  return dlg;
}
const usersLink = (q = '', show = '') => `/admin/users/${L}${L ? '&' : '?'}${new URLSearchParams(Object.entries({ q, show }).filter(([, v]) => v)).toString()}`.replace(/[?&]$/, '');

/** The icons of the guide (help/icons.json, Lucide), for sav-icon and sav-stat: the set of SavComponents has fewer. */
async function loadIcons() {
  let icons = {};
  try { icons = await fetch('/help/icons.json', { cache: 'force-cache' }).then((x) => x.json()); } catch { return; }
  // the sign of the maintenance (as on the Backups page): not in the set of the guide
  icons.construction ??= '<rect x="2" y="6" width="20" height="8" rx="1"/><path d="M17 14v7"/><path d="M7 14v7"/><path d="M17 3v3"/><path d="M7 3v3"/><path d="M10 14 2.3 6.3"/><path d="m14 6 7.7 7.7"/><path d="m8 6 8 8"/>';
  const reg = () => { if (!window.Sav?.registerIcon) return false; for (const [k, v] of Object.entries(icons)) window.Sav.registerIcon(k, v); return true; };
  if (!reg()) await new Promise((r) => addEventListener('load', () => { reg(); r(); }, { once: true }));
}

// ---------------------------------------------------------------- the APIs

let csrf = '';
let me = null; // users.php?r=settings: who is signed in, the shared settings
/**
 * Asks an API: 'users' is users.php of SavDrive (the shared settings), 'backups' backups.php of SavDrive (the
 * maintenance), any other name the API of that app (/<app>/api/).
 * body undefined: GET.
 */
async function call(where, r, body, query = {}) {
  const qs = Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => `&${k}=${encodeURIComponent(v)}`).join('');
  const url = where === 'users' ? `${USERS}?r=${encodeURIComponent(r)}${qs}` : where === 'backups' ? `/savdrive/api/backups.php?r=${encodeURIComponent(r)}${qs}`
    : `/${where}/api/?r=${encodeURIComponent(r)}${qs}`;
  const post = body !== undefined;
  let res, j = null;
  try {
    res = await fetch(url, { method: post ? 'POST' : 'GET', credentials: 'same-origin', cache: 'no-store',
      headers: { 'X-Lang': IT ? 'it' : 'en', ...(post ? { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf } : {}) }, body: post ? JSON.stringify(body) : undefined });
  } catch { throw Object.assign(new Error('network'), { code: 'network', status: 0 }); }
  try { j = await res.json(); } catch { /* not JSON: the maintenance page, an error of the server */ }
  if (!res.ok || !j || j.ok === false) {
    const e = new Error(j?.detail || j?.error || 'HTTP ' + res.status);
    e.code = j?.error || (res.status === 503 ? 'maintenance' : '');
    e.status = res.status;
    e.data = j;
    throw e;
  }
  return j;
}
const errText = (e) => t('error', { e: e?.message || String(e) });

/** Signing out with the API of the backups: it passes also while SavOffice is in maintenance. */
async function logoutCall() {
  await fetch('/savdrive/api/backups.php?r=logout', { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf }, body: '{}' });
}

// ---------------------------------------------------------------- the page

const state = { badges: {} }; // badges: the open reports of each app, for the menu
let navEl = null, body = null;

async function start() {
  await loadIcons();
  try {
    me = await call('users', 'settings');
    csrf = me.csrf || csrf;
    profile({ email: me.me, name: me.name, picture: me.picture }, async () => { await logoutCall(); location.reload(); });
  } catch (e) {
    if (e.status === 403 && e.data?.me) { csrf = e.data.csrf || csrf; profile({ email: e.data.me }, async () => { await logoutCall(); location.reload(); }); }
    else if (e.status === 401) profile(null);
    return drawError(e);
  }
  navEl = h('nav.snav', { 'aria-label': t('nav') });
  body = h('div.sbody');
  fill(app, h('div.sgrid', navEl, body));
  addEventListener('hashchange', route);
  route();
  counts();
}

function drawError(e) {
  if (e.status === 401 || e.status === 403) {
    const no = e.status === 403;
    app.replaceChildren(h('sav-card.gate', {}, h('div.gin',
      h('h2', t(no ? 'forbidden_t' : 'signin_t')),
      h('p', t(no ? 'forbidden_p' : 'signin_p')),
      no ? h('div.gact', h('sav-button', { variant: 'primary', icon: 'log-out', onclick: async () => { await logoutCall(); location.reload(); } }, t('switch'))) : signInForm({ onDone: () => location.reload(), page: 'admin_settings' }))));
    return;
  }
  app.replaceChildren(h('sav-alert', { variant: 'danger', open: true }, e.code === 'not_installed' ? t('noinstall') : errText(e),
    h('div.mact', h('sav-button', { size: 'sm', appearance: 'outline', onclick: () => location.reload() }, t('retry')))));
}

/** The open reports of each app, for the badges of the menu: asked in the background, once. */
function counts() {
  const ask = { savdrive: ['master.overview', (o) => o.reports], savdocuments: ['master.overview', (o) => o.reports], savspreadsheets: ['master.overview', (o) => o.reports],
    savbooks: ['master.overview', (o) => o.reports], savpresentations: ['admin.overview', (o) => o.reports], savschedules: ['master.overview', (o) => o.reports] };
  call('backups', 'maintenance.status').then((o) => { state.maint = !!o.maintenance?.on; drawNav(); }).catch(() => {});
  for (const x of APPS) if (x.mod) ask[x.key] = ['master.overview', (o) => o.reports];
  for (const [k, [r, pick]] of Object.entries(ask)) {
    call(k, r).then((o) => { state.badges[k] = Number(pick(o)) || 0; drawNav(); }).catch(() => {});
  }
}

function drawNav() {
  const [where] = path();
  const a = (key, href, label, img, n, ic = 'settings-2', on = false) => h('a', { href, 'aria-current': where === key ? 'page' : null },
    img ? h('img', { src: img, alt: '', width: 20, height: 20, loading: 'lazy' }) : icon(ic),
    h('span', label), n ? h('sav-badge', { size: 'sm', variant: 'danger', pill: true }, String(n)) : on ? h('sav-badge', { size: 'sm', variant: 'warning', pill: true }, t('mt_nav_on')) : null);
  fill(navEl,
    a('', '#/', t('shared')),
    a('maintenance', '#/maintenance', t('mt_t'), null, 0, 'construction', state.maint),
    h('span.snavl', t('apps')),
    APPS.map((x) => a(x.key, '#/' + x.key, x.name, `/${x.key}/icons/favicon.svg`, state.badges[x.key])));
}

const path = () => location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);

let drawing = 0;
async function route() {
  const p = path();
  drawNav();
  clearTimeout(maintPoll);
  if (p[0] === 'maintenance') { maintenance(); return; }
  const my = ++drawing;
  const x = appOf(p[0]);
  if (!x) { shared(); return; }
  scrollTo(0, 0);
  const tab = x.tabs.includes(p[1]) ? p[1] : x.tabs[0];
  const content = h('div.scontent', h('div.sload', h('sav-spinner')));
  const tabs = x.tabs.length > 1 ? h('nav.stabs', { 'aria-label': x.name }, x.tabs.map((k) => h('a', { href: `#/${x.key}/${k}`, 'aria-current': k === tab ? 'page' : null }, t('tab_' + k)))) : null;
  fill(body,
    h('div.shead', h('img', { src: `/${x.key}/icons/favicon.svg`, alt: '', width: 36, height: 36 }), h('h2', x.name), h('span.grow'),
      h('sav-button', { size: 'sm', appearance: 'outline', variant: 'neutral', href: `/${x.key}/`, target: '_blank' }, icon('external-link', 'prefix'), t('open_app', { a: x.name }))),
    tabs, content);
  try {
    if (tab === 'log') await logTab(content, x);
    else if (tab === 'reports' && x.mod) await modReports(content, x);
    else if (x.basic) await basicSection(content, x);
    else await SECTIONS[x.key](content, tab, p.slice(2), x);
  } catch (e) {
    if (my !== drawing) return;
    const msg = e.status === 403 && (e.code === 'forbidden' || e.code === 'admin_private') ? t('app_forbidden', { a: x.name })
      : e.code === 'not_installed' ? t('app_noinstall', { a: x.name }) : e.code === 'maintenance' ? t('app_maint', { a: x.name }) : errText(e);
    fill(content, h('sav-alert', { variant: e.status === 403 ? 'warning' : 'danger', open: true }, msg,
      h('div.mact', h('sav-button', { size: 'sm', appearance: 'outline', onclick: route }, t('retry')))));
  }
}

// ---------------------------------------------------------------- the shared settings

const UNITS = { MB: 1048576, GB: 1073741824, TB: 1099511627776 };
/** The unit a space reads best in: TB from 1 TB (when round), GB from 1 GB, otherwise MB. */
const unitOf = (b) => (b >= UNITS.TB && b % (UNITS.TB / 100) === 0 ? 'TB' : b >= UNITS.GB ? 'GB' : 'MB');
/** A space typed as a number and a unit (MB, GB, TB), side by side. .bytes reads and writes it in bytes. */
function sizeField(label, value) {
  const n = h('sav-number-input', { label, min: '0', step: '1' });
  const u = h('sav-select', { label: t('unit'), value: unitOf(value) }, Object.keys(UNITS).map((k) => h('option', { value: k }, k)));
  let unit = unitOf(value);
  u.addEventListener('change', () => { const b = f.bytes; unit = u.value; n.value = String(Math.round((b / UNITS[unit]) * 100) / 100); }); // the same space in the new unit
  const f = h('div.sizef', n, u);
  Object.defineProperty(f, 'bytes', {
    get: () => { const v = parseFloat(String(n.value).replace(',', '.')); return Number.isFinite(v) ? Math.round(v * UNITS[unit]) : NaN; },
    set: (b) => { unit = unitOf(b); u.value = unit; n.value = String(Math.round((b / UNITS[unit]) * 100) / 100); },
  });
  f.bytes = value;
  return f;
}

function shared() {
  const d = me.drive;
  const space = sizeField(t('set_space'), d.defaultQuota);
  const presets = h('div.uinc', [[500, 'MB'], [1, 'GB'], [2, 'GB'], [5, 'GB'], [10, 'GB'], [50, 'GB'], [100, 'GB']].map(([n, k]) => h('sav-button', { size: 'sm', appearance: 'outline', onclick: () => { space.bytes = n * UNITS[k]; } }, `${n} ${k}`)));
  const vpc = h('sav-number-input', { label: t('set_vault'), min: '1', max: '100', step: '1', value: String(d.vaultPercent) });
  const vpresets = h('div.uinc', [10, 25, 50, 75, 100].map((n) => h('sav-button', { size: 'sm', appearance: 'outline', onclick: () => { vpc.value = String(n); } }, `${n}%`)));
  const up = h('sav-number-input', { label: t('set_up'), min: '1', max: '10', step: '1', value: String(d.upParallel) });
  const act = h('sav-switch', { checked: d.defaultActive || null }, t('set_active'));
  const go = h('sav-button', { variant: 'primary', size: 'sm' }, icon('check', 'prefix'), t('save'));
  go.addEventListener('click', async () => {
    const b = space.bytes, p = Number(String(vpc.value).replace(',', '.')), n = Number(up.value);
    if (!(b >= UNITS.MB && b <= me.maxQuota)) { toast(t('q_bad'), 'warning'); return; }
    if (!Number.isInteger(p) || p < 1 || p > 100) { toast(t('set_bad_pc'), 'warning'); return; }
    if (!Number.isInteger(n) || n < 1 || n > 10) { toast(t('set_bad_up'), 'warning'); return; }
    go.loading = true;
    try {
      await call('users', 'settings', { defaultQuota: b, vaultPercent: p, upParallel: n, defaultActive: !!act.checked });
      me = await call('users', 'settings');
      toast(t('saved'), 'success');
      shared();
    } catch (e) { toast(errText(e), 'danger'); } finally { go.loading = false; }
  });
  const facts = [t('set_given', { g: size(d.given) }), d.unlimitedN ? t('set_unl', { n: num(d.unlimitedN) }) : null, t('set_stored', { s: size(d.stored) }), d.free != null ? t('set_free', { f: size(d.free) }) : null].filter(Boolean);
  const link = (href, ic, label, text) => h('a.slink', { href }, icon(ic), h('span', h('b', label), h('small.muted', text)), icon('chevron-right'));
  fill(body,
    h('div.shead', h('span.shic', icon('settings-2')), h('h2', t('shared'))),
    h('p.muted.slede', t('sh_lede')),
    h('sav-card.uset', {},
      h('h3', t('set_t')),
      h('div.ufield', space, presets, h('small.muted', t('set_space_h'))),
      h('div.ufield', vpc, vpresets, h('small.muted', t('set_vault_h'))),
      h('div.ufield', up, h('small.muted', t('set_up_h'))),
      h('div.ufield', act, h('small.muted', t('set_active_h'))),
      h('div', go),
      h('p.muted.ufacts', facts.join(' · '))),
    h('sav-card.smore', {},
      h('h3', t('more_t')),
      link(`/admin/users/${L}`, 'users', IT ? 'Utenti' : 'Users', t('more_users')),
      link(`/admin/${L}`, 'archive', IT ? 'Backup' : 'Backups', t('more_backups')),
      link(`/admin/help/${L}`, 'book-open', IT ? 'Guida' : 'Help', t('more_help')),
      h('p.muted', t('masters_note'))));
}

// ---------------------------------------------------------------- the maintenance

const TZ = { timeZone: 'Europe/Rome' }; // the time of the site
const romeWhen = (sec) => new Intl.DateTimeFormat(IT ? 'it' : 'en', { ...TZ, weekday: 'short', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date(sec * 1000));
let maintPoll = null;
let maintWasOn = null; // on at the last look (to say when it is over by itself)

/** A text with its names of files, settings and addresses (maintenance_key, cron/credentials.php, ?maintenance=…) as code. */
const codes = (text) => text.split(/(\?maintenance=<[^>]+>|maintenance_key|cron\/credentials\.php)/).map((x, i) => (i % 2 ? h('code', x) : x));

/** Ask a page and an API of the site as a visitor (no cookie): do they answer with the maintenance? */
async function probeVisitors() {
  const one = async (url, accept) => {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 8000);
    try {
      const r = await fetch(url + (url.includes('?') ? '&' : '?') + 'probe=' + Date.now(), { credentials: 'omit', cache: 'no-store', redirect: 'manual', headers: { Accept: accept }, signal: ctl.signal });
      return r.status === 503 && r.headers.get('X-Maintenance') === 'on';
    } finally { clearTimeout(timer); }
  };
  try {
    // a page and an API call of an app that the gate always stops (not the sign-in, which passes it)
    const [page, api] = await Promise.all([one('/', 'text/html'), one('/savdrive/api/?r=maintenance.probe', 'application/json')]);
    return page && api ? 'on' : 'open';
  } catch {
    return null; // no answer: nothing to say
  }
}

/**
 * Settings > Maintenance (the API of the backups, which passes the maintenance gate): on or off, its end, its message,
 * the key. quiet: drawn again in place (its own timer), without the spinner.
 */
async function maintenance(quiet = false) {
  const my = ++drawing;
  clearTimeout(maintPoll);
  let content = body.querySelector('.scontent.smaint');
  if (!quiet || !content) {
    scrollTo(0, 0);
    content = h('div.scontent.smaint', h('div.sload', h('sav-spinner')));
    fill(body, h('div.shead', h('span.shic', icon('construction')), h('h2', t('mt_t'))), h('p.muted.slede', t('mt_lede')), content);
  }
  let d, probe = null;
  try {
    d = await call('backups', 'maintenance.status');
    csrf = d.csrf || csrf;
    if (d.maintenance?.on) probe = await probeVisitors();
  } catch (e) {
    if (my !== drawing) return;
    fill(content, h('sav-alert', { variant: 'danger', open: true }, errText(e), h('div.mact', h('sav-button', { size: 'sm', appearance: 'outline', onclick: () => maintenance() }, t('retry')))));
    return;
  }
  if (my !== drawing) return;
  const m = d.maintenance || {};
  if (maintWasOn && !m.on) toast(t('mt_ended'), 'success'); // over by itself (its time, the end of a restore)
  maintWasOn = !!m.on;
  if (state.maint !== !!m.on) { state.maint = !!m.on; drawNav(); }
  const btn = (ic, label, run, variant = null, appearance = 'outline') => {
    const b = h('sav-button', { size: 'sm', appearance, variant }, icon(ic, 'prefix'), label);
    b.addEventListener('click', run);
    return b;
  };
  const note = m.note?.[IT ? 'it' : 'en'] || m.note?.it || m.note?.en || '';
  const now = m.on
    ? h('sav-alert', { variant: 'warning', open: true }, icon('construction', 'icon'),
      h('div.sstack',
        h('div', t(m.scope === 'site' ? 'mt_on_site' : 'mt_on')),
        h('div', d.restoring ? t('mt_restore') : m.restore ? t('mt_restore_left') : m.until ? t('mt_until', { at: romeWhen(m.until) }) : t('mt_no_end')),
        note ? h('div.muted', t('mt_note', { n: note })) : null,
        probe === 'on' ? h('div.muted', t('mt_seen')) : null,
        h('div.mact', d.restoring
          ? btn('construction', t('mf_b'), () => forceDialog(), 'danger')
          : [btn('clock', t('mt_change_b'), () => maintDialog(m, true)), btn('door-open', t('mt_off_b'), () => setMaint(false))])))
    : h('sav-card.uset', {}, h('h3', t('mt_off_t')), h('p.muted', t('mt_off_p')),
      h('div', btn('construction', t('mt_on_b'), () => maintDialog(m, false), 'primary', null)));
  const gate = m.on && probe === 'open'
    ? h('sav-alert', { variant: 'danger', open: true }, h('div.sstack', h('b', t('mt_open_t')), h('div', t('mt_open_p')),
      h('div.mact', btn('refresh-cw', t('mt_check'), () => maintenance(true)))))
    : null;
  const key = h('sav-card.uset', {}, h('h3', t('mt_key_t')),
    h('p.muted', codes(t(m.key ? 'mt_key_p' : 'mt_key_none'))),
    m.bypass ? h('p', t('mt_bypass'), ' ', h('a', { href: '/admin/settings/?maintenance=off' + (IT ? '&lang=it' : '') + '#/maintenance' }, t('mt_bypass_off'))) : null);
  const line = (e) => {
    const what = e.what === 'maintenance_on' ? (e.until ? t('mt_h_on_until', { at: romeWhen(e.until) }) : t('mt_h_on'))
      : e.what === 'maintenance_off' ? t(e.forced ? 'mt_h_forced' : 'mt_h_off')
        : e.until ? t('mt_h_changed', { at: romeWhen(e.until) }) : t('mt_h_changed_none');
    return h('li', h('span', what), h('small.muted', `${romeWhen(e.at)}${e.by ? ' · ' + (e.by === 'auto' ? t('mt_h_auto') : e.by) : ''}`));
  };
  const hist = d.history?.length ? h('sav-card.uset', {}, h('h3', t('mt_hist_t')), h('ul.slines', d.history.map(line))) : null;
  fill(content, now, gate, key, hist);
  if (m.on) { // its end (its time, or the end of a restore run elsewhere) shows by itself
    const atEnd = m.until ? Math.max(2000, m.until * 1000 - Date.now() + 1500) : 60000;
    maintPoll = setTimeout(() => { if (path()[0] === 'maintenance' && !document.hidden) maintenance(true); }, Math.min(atEnd, probe === 'open' ? 30000 : 60000));
  }
}

async function setMaint(on, until = '', note = '', force = false) {
  try {
    await call('backups', 'maintenance', { on, until, note, force });
    maintWasOn = on; // switched here: not "over by itself"
    toast(t(on ? 'mt_done_on' : 'mt_done_off'), 'success');
  } catch (e) {
    toast(e.code === 'until_past' ? t('md_past') : e.code === 'restore_running' ? t('md_restoring') : errText(e), 'danger');
    maintenance(true);
    return false;
  }
  maintenance(true);
  return true;
}

async function changeMaint(until, note) {
  try {
    await call('backups', 'maintenance.change', { until, note });
    toast(t('mc_done'), 'success');
  } catch (e) {
    toast(e.code === 'until_past' ? t('md_past') : e.code === 'restore_running' ? t('md_restoring') : errText(e), 'danger');
    return false;
  } finally {
    maintenance(true);
  }
  return true;
}

/**
 * On: until when (optional: then it ends by itself) and a message. change: the maintenance that runs gets another end
 * (longer, shorter, none) or message. The times are the time of Rome (the time of the site), sent as written.
 */
function maintDialog(m, change) {
  // the time of Rome, as the field shows it
  const rome = (ms) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { ...TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
    return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
  };
  const start = change ? (m.until ? m.until * 1000 : 0) : Date.now() + 2 * 3600000;
  const until = h('sav-input', { type: 'datetime-local', label: t('md_until'), help: t('md_until_h'), min: rome(Date.now() + 2 * 60000), value: start ? rome(start) : '' });
  const note = h('sav-textarea', { label: t('md_note'), maxlength: 300, rows: 2, value: change ? (m.note?.[IT ? 'it' : 'en'] || m.note?.it || '') : '' });
  // quick changes: from the end set now (or from now, when there is none or it has passed)
  const plus = (min) => {
    const typed = until.value;
    const from = typed && rome(Date.now()) < typed ? typed : rome(Date.now());
    const [dd, tm] = from.split('T');
    const dt = new Date(`${dd}T${tm}:00Z`);
    dt.setUTCMinutes(dt.getUTCMinutes() + min);
    until.value = dt.toISOString().slice(0, 16);
  };
  const qb = (label, run) => { const b = h('sav-button', { size: 'sm', appearance: 'outline' }, label); b.addEventListener('click', run); return b; };
  const quick = h('div.mact', qb(t('mc_plus', { n: 15 }), () => plus(15)), qb(t('mc_plus', { n: 30 }), () => plus(30)), qb(t('mc_plus_h'), () => plus(60)), qb(t('mc_none'), () => { until.value = ''; }));
  dialog(t(change ? 'mc_t' : 'md_t'), h('div.sstack', h('p', t(change ? 'mc_p' : 'md_p')), until, quick, note), [
    { label: t('cancel') },
    { label: t(change ? 'save' : 'md_go'), variant: 'primary', icon: 'construction', run: () => (change ? changeMaint(until.value || '', note.value || '') : setMaint(true, until.value || '', note.value || '')) },
  ]);
}

/** Off during a restore: possible, not advised, after a clear warning. */
function forceDialog() {
  const sure = h('sav-checkbox', {}, t('mf_sure'));
  const dlg = dialog(t('mf_t'), h('div.sstack', h('sav-alert', { variant: 'danger', open: true }, t('mf_p')), sure), [
    { label: t('cancel') },
    { label: t('mf_b'), variant: 'danger', run: () => setMaint(false, '', '', true) },
  ]);
  const go = dlg.querySelector('sav-button[variant="danger"]');
  go.disabled = true;
  sure.addEventListener('change', () => { go.disabled = !sure.checked; });
  sure.addEventListener('sav-change', () => { go.disabled = !sure.checked; });
}

// ---------------------------------------------------------------- the apps

const accountsNote = () => h('sav-alert.snote', { variant: 'neutral', open: true }, icon('users', 'icon'), t('accounts_in_users'), ' ', h('a', { href: usersLink() }, t('go_users')));

/**
 * The reports of an app, as in SavDrive: To decide / Decided / All, a card each, Decide (remove: suspend the content;
 * dismiss: it stays) on the open ones. o: load() → reports {id, open, at, reason, title, owner: {name, email, blocked},
 * note, by, suspended, look (an address or null)}; suspend(rep, on, note); close(rep); reopen(rep) or none; sus (the
 * label of the suspension); note: the decision asks a note for the suspension.
 */
async function decideBox(content, o) {
  let show = 'open';
  const list = h('div.slist');
  const filter = h('sav-radio-group', { appearance: 'buttons', size: 'sm', label: t('dr_show'), value: show },
    [['open', t('dr_open')], ['resolved', t('dr_resolved')], ['all', t('dr_all')]].map(([v, l]) => h('sav-radio', { value: v }, l)));
  filter.addEventListener('change', () => { show = filter.value; load().catch((e) => toast(errText(e), 'danger')); });
  const look = (rep) => (rep.look ? h('sav-button', { size: 'sm', appearance: 'outline', href: rep.look, target: '_blank' }, icon('eye', 'prefix'), t('view')) : null);
  const act = (fn) => async () => { try { await fn(); toast(t('done'), 'success'); await load(); } catch (e) { toast(errText(e), 'danger'); } };
  const decide = async (rep) => {
    // the account of the owner in the suite (users.php): blocked there, it is blocked in every app
    let acc = null, reasons = [];
    try {
      if (rep.owner?.email) {
        const r = await call('users', 'list', undefined, { q: rep.owner.email });
        acc = r.users.find((u) => String(u.email).toLowerCase() === rep.owner.email.toLowerCase()) || null;
        reasons = r.reasons || [];
      }
    } catch { /* without it, no box to block */ }
    const dec = h('sav-radio-group', { label: t('dr_decision'), value: 'removed' },
      h('sav-radio', { value: 'removed' }, h('b', t('dr_remove')), h('br'), h('small.muted', t('dr_remove_t'))),
      h('sav-radio', { value: 'dismissed' }, h('b', t('dr_dismiss')), h('br'), h('small.muted', t('dr_dismiss_t'))));
    const sus = rep.suspended ? null : h('sav-checkbox', { checked: true }, t(o.sus));
    const note = o.note && sus ? h('sav-textarea', { label: t('suspend_note'), rows: '2', maxlength: '300' }) : null;
    const canBlock = acc && acc.status === 'active' && !acc.master && acc.email !== me?.me;
    const block = canBlock ? h('sav-checkbox', {}, t('dr_act_block')) : null;
    const acts = h('div.sstack', sus, note, block, block ? h('small.muted', t('dr_block_note')) : acc && acc.status !== 'active' ? h('small.muted', t('rd_blocked_already')) : null);
    dec.addEventListener('change', () => { acts.hidden = dec.value !== 'removed'; });
    dialog(t('dr_resolve'), h('div.rd', dec, acts), [{ label: t('cancel') }, { label: t('dr_apply'), variant: 'primary', icon: 'shield-check', run: async () => {
      if (dec.value === 'removed' && sus?.checked) await o.suspend(rep, true, (note?.value || '').trim());
      if (dec.value === 'removed' && block?.checked) {
        await call('users', 'block', { id: acc.id, reason: reasons.includes(rep.reason) ? rep.reason : 'other', note: (note?.value || '').trim() });
      }
      await o.close(rep);
      toast(t('done'), 'success');
      load().catch(() => {});
    } }]);
  };
  const card = (rep) => {
    const s = rep.open ? 'open' : rep.suspended ? 'removed' : 'dismissed';
    return h('sav-card.srep', {}, h('div.sstack',
      h('div.srephead', badge(['illegal', 'phishing', 'csam'].includes(rep.reason) ? 'danger' : 'neutral', reason(rep.reason)),
        badge(s === 'open' ? 'warning' : s === 'removed' ? 'danger' : 'neutral', t('dr_st_' + s)), h('span.grow'), h('small.muted', { title: longDate(rep.at) }, ago(rep.at))),
      h('b', rep.title),
      rep.owner?.email ? h('div', h('b', rep.owner.name || rep.owner.email), ' ', h('small.muted', rep.owner.email), ' ', rep.owner.blocked ? badge('danger', t('dr_blocked')) : null, ' ', h('a.small', { href: usersLink(rep.owner.email) }, t('owner_in_users')))
        : h('small.muted', t('dr_owner_gone')),
      rep.note ? h('p.snote2', rep.note) : null,
      rep.by !== undefined ? h('small.muted', t('dr_reporter', { w: rep.by || t('dr_anon') })) : null,
      h('div.sacts', look(rep),
        rep.open ? h('sav-button', { size: 'sm', variant: 'primary', onclick: () => decide(rep).catch((e) => toast(errText(e), 'danger')) }, icon('shield-check', 'prefix'), t('dr_resolve')) : null,
        !rep.open && rep.suspended ? btn(t('unsuspend'), 'circle-check', act(() => o.suspend(rep, false, ''))) : null,
        !rep.open && o.reopen ? btn(t('r_reopen'), 'rotate-ccw', act(() => o.reopen(rep)), { title: t('rd_reopen_t') }) : null)));
  };
  async function load() {
    fill(list, h('div.sload', h('sav-spinner')));
    const all = await o.load(show);
    const rows = all.filter((r) => show === 'all' || (show === 'open') === r.open);
    fill(list, rows.length ? rows.map(card) : emptyState('flag', t('r_none')));
  }
  fill(content, h('p.muted', t('rd_lede')), h('p.muted.small', t('privacy')), h('div.sfilters', filter), list);
  await load();
}
const emptyState = (ic, text) => h('sav-empty-state', { icon: ic, heading: text });
const ownerCell = (name, email) => [h('b', name || email || '—'), email ? h('div.muted.small', email) : null];

const SECTIONS = {
  // ------------------------------------------------ SavScores: its numbers and the Catalogue (its reports: modReports, the shared moderation)
  async savscores(content, tab) {
    const A = 'savscores';
    const look = (url) => h('sav-button', { size: 'sm', appearance: 'outline', href: url, target: '_blank' }, icon('eye', 'prefix'), t('view'));
    const act = async (body, done) => { await call(A, 'master.pub', body); toast(t('done'), 'success'); await done(); };
    const suspend = (body, done) => {
      const note = h('sav-textarea', { label: t('suspend_note'), rows: '2', maxlength: '300' });
      dialog(t('suspend'), h('div.rd', note), [{ label: t('cancel') }, { label: t('suspend'), variant: 'danger', icon: 'ban', run: () => act({ ...body, do: 'suspend', note: note.value }, done) }]);
    };
    const susBtn = (body, isSus, done) => isSus
      ? btn(t('unsuspend'), 'circle-check', () => act({ ...body, do: 'restore' }, done).catch((e) => toast(errText(e), 'danger')))
      : h('sav-button', { size: 'sm', variant: 'danger', appearance: 'soft', onclick: () => suspend(body, done) }, icon('ban', 'prefix'), t('suspend'));
    if (tab === 'catalog') {
      let f = '', q = '', page = 0;
      const box = h('div.slist');
      const filt = h('sav-radio-group', { appearance: 'buttons', size: 'sm', label: t('status'), value: 'all' },
        [['all', t('sc_f_all')], ['reported', t('sc_f_reported')], ['suspended', t('sc_f_suspended')]].map(([v, l]) => h('sav-radio', { value: v }, l)));
      filt.addEventListener('change', () => { f = filt.value === 'all' ? '' : filt.value; page = 0; load().catch((e) => toast(errText(e), 'danger')); });
      async function load() {
        const r = await call(A, 'master.pubs', undefined, { q, f, page });
        fill(box, r.pubs.length ? table([t('n_scores'), t('owner'), t('tab_reports'), t('updated'), ''], r.pubs.map((p) => [
          [h('b', p.title), p.status === 'suspended' ? [' ', badge('danger', t('suspended'))] : null, h('div.muted.small', [p.composer, t('sc_published_by', { x: p.by })].filter(Boolean).join(' · ')), p.note ? h('div.muted.small', p.note) : null],
          ownerCell(p.owner, p.email), num(p.reports), ago(p.updated),
          h('div.sacts', look(`/${A}/?c=${encodeURIComponent(p.id)}`), susBtn({ id: p.id }, p.status === 'suspended', load))])) : emptyState('file-music', t('no_results')),
        page || r.more ? h('div.spager', btn(t('prev'), 'chevron-left', () => { page--; load(); }, { disabled: !page || null }), h('span', String(page + 1)), btn(t('next'), 'chevron-right', () => { page++; load(); }, { disabled: !r.more || null })) : null);
      }
      // the library of SavOffice: the scores in the public domain written out for the Catalogue (lib/library.php)
      const lib = h('div');
      const drawLib = async () => {
        const L = await call(A, 'master.library');
        if (!L.total) return fill(lib);
        const go = h('sav-button', { size: 'sm', variant: 'primary', appearance: L.published ? 'outline' : null }, icon('library', 'prefix'), t(L.published ? 'sc_lib_again' : 'sc_lib_go'));
        go.addEventListener('click', async () => {
          go.loading = true;
          try { const r = await call(A, 'master.library', {}); toast(t('sc_lib_done', { a: r.added, u: r.updated }), 'success'); await drawLib(); await load(); } catch (e) { toast(errText(e), 'danger'); } finally { go.loading = false; }
        });
        fill(lib, h('sav-card', { appearance: 'outlined' }, h('b', t('sc_lib_t')), h('p.muted.small', t('sc_lib_d', { n: L.total, p: L.published })), go));
      };
      fill(content, h('p.muted.small', t('sc_look_t')), lib, h('div.sfilters', search((v) => { q = v; page = 0; load().catch((e) => toast(errText(e), 'danger')); }), filt), box);
      await Promise.all([load(), drawLib().catch(() => {})]);
      return;
    }
    const o = await call(A, 'master.overview');
    state.badges[A] = o.reports; drawNav();
    fill(content, h('div.stats', stat(t('b_users'), o.users, 'users'), stat(t('n_scores'), o.scores, 'file-music'), stat(t('n_published'), o.published, 'globe', t('n_copies_plays', { c: num(o.copies), p: num(o.plays) })),
      stat(t('n_collections'), o.collections, 'library'), stat(t('n_likes'), o.likes, 'heart'), stat(t('sc_f_suspended'), o.suspended, 'ban'), stat(t('n_reports'), o.reports, 'flag')),
      h('p.muted.small', t('sc_look_t')), accountsNote());
  },

  // ------------------------------------------------ SavDrive: the numbers, the reports of the shared links
  async savdrive(content, tab) {
    if (tab === 'overview') {
      const o = await call('savdrive', 'master.overview');
      state.badges.savdrive = o.reports; drawNav();
      fill(content,
        h('div.stats', stat(t('n_users'), o.users, 'users', o.waiting ? t('dr_waiting', { n: num(o.waiting) }) : null), stat(t('n_active'), o.active, 'user-check'), stat(t('n_files'), o.files, 'file'), stat(t('n_folders'), o.folders, 'folder'),
          stat(t('n_stored'), size(o.bytes), 'hard-drive'), o.disk != null ? stat(t('n_disk'), size(o.disk), 'database') : null, stat(t('n_reports'), o.reports, 'flag')),
        o.waiting ? h('sav-alert', { variant: 'warning', open: true }, t('dr_waiting', { n: num(o.waiting) }), ' ', h('a', { href: usersLink('', 'waiting') }, t('go_users'))) : null,
        accountsNote());
      return;
    }
    let show = 'open';
    const list = h('div.slist');
    const filter = h('sav-radio-group', { appearance: 'buttons', size: 'sm', label: t('dr_show'), value: show },
      [['open', t('dr_open')], ['resolved', t('dr_resolved')], ['all', t('dr_all')]].map(([v, l]) => h('sav-radio', { value: v }, l)));
    filter.addEventListener('change', () => { show = filter.value; load().catch((e) => toast(errText(e), 'danger')); });
    const fileUrl = (rep, item) => `/savdrive/api/?r=report.file&id=${rep.id}${item ? '&i=' + item : ''}&inline=1`;
    const decision = (r) => (r.status === 'open' ? 'open' : r.action === 'dismissed' || r.action === '' ? 'dismissed' : 'removed');
    const did = (a) => t('dr_did_' + ({ disable_link: 'link', trash: 'trash', block: 'block' }[a] || a));
    const look = (rep, item) => btn(t('view'), 'eye', () => window.open(fileUrl(rep, item), '_blank', 'noopener'));
    const resolve = (rep) => {
      const dec = h('sav-radio-group', { label: t('dr_decision'), value: 'removed' },
        h('sav-radio', { value: 'removed' }, h('b', t('dr_remove')), h('br'), h('small.muted', t('dr_remove_t'))),
        h('sav-radio', { value: 'dismissed' }, h('b', t('dr_dismiss')), h('br'), h('small.muted', t('dr_dismiss_t'))));
      const aLink = h('sav-checkbox', { checked: true }, t('dr_act_link'));
      const aTrash = rep.kind === 'share' ? h('sav-checkbox', {}, t('dr_act_trash')) : null;
      const aBlock = rep.owner && !rep.owner.blocked ? h('sav-checkbox', {}, t('dr_act_block')) : null;
      const note = h('sav-textarea', { label: t('dr_note'), rows: '2', maxlength: '1000' });
      const acts = h('div.sstack', aLink, aTrash, aBlock, aBlock ? h('small.muted', t('dr_block_note')) : null);
      dec.addEventListener('change', () => { acts.hidden = dec.value !== 'removed'; });
      dialog(t('dr_resolve'), h('div.rd', dec, acts, note, h('p.muted', t('dr_mail_note'))), [{ label: t('cancel') }, { label: t('dr_apply'), variant: 'primary', icon: 'shield-check', run: async () => {
        const actions = [aLink.checked && 'disable_link', aTrash?.checked && 'trash', aBlock?.checked && 'block'].filter(Boolean);
        await call('savdrive', 'master.report.resolve', { id: rep.id, decision: dec.value, actions, note: (note.value || '').trim() });
        toast(t('done'), 'success');
        load().catch(() => {});
      } }]);
    };
    const card = (rep) => {
      const s = decision(rep);
      const what = rep.gone ? h('p.muted.small', icon('link-2-off'), ' ', t('dr_gone'))
        : rep.kind === 'share'
          ? rep.file.folder
            ? h('div.sfile', h('span', rep.file.name), badge('neutral', t('dr_folder')), rep.file.token ? btn(t('dr_open_link'), 'external-link', () => window.open('/savdrive/#/s/' + rep.file.token, '_blank', 'noopener')) : null)
            : h('div.sfile', h('span', `${rep.file.name} · ${size(rep.file.size)}`), look(rep))
          : rep.kind === 'album'
            ? h('div.sfile', h('span', rep.album.name), rep.album.token ? btn(t('dr_open_link'), 'external-link', () => window.open('/savphotos/#/a/' + rep.album.token, '_blank', 'noopener')) : null)
            : h('div.sstack', (rep.temp.items || []).map((it) => h('div.sfile', h('span', `${it.name} · ${size(it.size)}`), it.folder ? badge('neutral', t('dr_folder')) : look(rep, it.id))));
      return h('sav-card.srep', {}, h('div.sstack',
        h('div.srephead', badge(rep.reason === 'csam' ? 'danger' : 'neutral', reason(rep.reason)), badge('neutral', t('dr_kind_' + rep.kind)),
          badge(s === 'open' ? 'warning' : s === 'removed' ? 'danger' : 'neutral', t('dr_st_' + s)), h('span.grow'), h('small.muted', { title: longDate(rep.created) }, ago(rep.created))),
        rep.owner ? h('div', h('b', rep.owner.name), ' ', h('small.muted', rep.owner.email), ' ', rep.owner.blocked ? badge('danger', t('dr_blocked')) : null, ' ', h('a.small', { href: usersLink(rep.owner.email) }, t('owner_in_users')))
          : h('small.muted', t('dr_owner_gone')),
        rep.note ? h('p.snote2', rep.note) : null,
        h('small.muted', t('dr_reporter', { w: rep.reporter || t('dr_anon') }) + (rep.ip ? ' · ' + rep.ip : '') + (rep.seen ? ' · ' + t('dr_seen', { w: ago(rep.seen) }) : '')),
        what,
        rep.status !== 'open' ? h('small.muted', t('dr_decided', { w: ago(rep.resolved) }) + (rep.action && rep.action !== 'dismissed' ? ' · ' + rep.action.split(',').filter(Boolean).map(did).join(', ') : '') + (rep.resolution ? ' — ' + rep.resolution : '')) : null,
        rep.status === 'open' ? h('div', h('sav-button', { size: 'sm', variant: 'primary', onclick: () => resolve(rep) }, icon('shield-check', 'prefix'), t('dr_resolve'))) : null));
    };
    async function load() {
      fill(list, h('div.sload', h('sav-spinner')));
      const r = await call('savdrive', 'master.reports', undefined, { show });
      fill(list, r.reports.length ? r.reports.map(card) : emptyState('flag', t('r_none')));
    }
    fill(content, h('p.muted', t('dr_lede')), h('p.muted.small', t('privacy')), h('div.sfilters', filter), list);
    await load();
  },

  // ------------------------------------------------ SavPhotos: who can use it
  async savphotos(content, tab) {
    if (tab === 'overview') {
      const o = await call('savdrive', 'photos.admin.overview');
      const def = h('sav-radio-group', { label: t('ph_def'), value: o.defaultOn ? 'on' : 'off' },
        h('sav-radio', { value: 'off' }, h('b', t('ph_def_off')), h('br'), h('small.muted', t('ph_def_off_t'))),
        h('sav-radio', { value: 'on' }, h('b', t('ph_def_on')), h('br'), h('small.muted', t('ph_def_on_t'))));
      const go = h('sav-button', { variant: 'primary', size: 'sm' }, icon('check', 'prefix'), t('save'));
      go.addEventListener('click', async () => {
        go.loading = true;
        try { await call('savdrive', 'photos.admin.settings', { defaultOn: def.value === 'on' }); toast(t('saved'), 'success'); } catch (e) { toast(errText(e), 'danger'); } finally { go.loading = false; }
      });
      fill(content,
        h('div.stats', stat(t('n_users'), o.accounts, 'users'), stat(t('n_photos_on'), o.on, 'user-check'), stat(t('n_photos_used'), o.used, 'images'), stat(t('n_photos'), o.photos, 'image'),
          stat(t('n_videos'), o.videos, 'film'), stat(t('n_stored'), size(o.bytes), 'hard-drive'), stat(t('n_albums'), o.albums, 'album'), stat(t('n_shared_albums'), o.sharedAlbums, 'link')),
        h('sav-card.uset', {}, h('h3', t('ph_who')), def, h('small.muted', t('ph_masters')), h('div', go)),
        h('p.muted.small', t('privacy')));
      return;
    }
    let show = 'all', q = '';
    const list = h('div.slist');
    const filter = h('sav-radio-group', { appearance: 'buttons', size: 'sm', label: t('ph_show'), value: show },
      [['all', t('ph_all')], ['on', t('ph_is_on')], ['off', t('ph_is_off')]].map(([v, l]) => h('sav-radio', { value: v }, l)));
    filter.addEventListener('change', () => { show = filter.value; load().catch((e) => toast(errText(e), 'danger')); });
    const set = async (ids, on) => {
      try {
        const r = await call('savdrive', 'photos.admin.set', { ids, on });
        toast(on === null ? t('ph_reset_n', { n: ids.length }) : t(on ? 'ph_on_n' : 'ph_off_n', { n: r.changed }), 'success');
        await load();
      } catch (e) { toast(errText(e), 'danger'); }
    };
    const row = (u) => h('div.prow2',
      h('div.uwho', h('div.uname', h('b', u.name), u.master ? badge('primary', t('ph_admin')) : null), h('small.muted', u.email),
        h('div.sbadges', u.on ? badge('success', t('ph_is_on')) : badge('neutral', t('ph_is_off')), u.own === null && !u.master ? badge('neutral', t('ph_by_default'), 'outline') : null,
          !u.driveOn ? badge('warning', t('ph_drive_off')) : null, !u.verified ? badge('neutral', t('ph_unverified')) : null)),
      h('small.muted', u.photos ? t('ph_photos', { n: num(u.photos), s: size(u.bytes) }) : t('ph_no_photos'), u.albums ? ' · ' + t('ph_albums', { n: u.albums }) : ''),
      h('div.sacts', u.master ? null : [
        h('sav-button', { size: 'sm', variant: u.on ? null : 'primary', appearance: u.on ? 'outline' : null, onclick: () => set([u.id], !u.on) }, icon(u.on ? 'user-x' : 'user-check', 'prefix'), t(u.on ? 'ph_turn_off' : 'ph_turn_on')),
        u.own !== null ? h('sav-button', { size: 'sm', appearance: 'ghost', onclick: () => set([u.id], null) }, icon('rotate-ccw', 'prefix'), t('ph_follow')) : null]));
    async function load() {
      const r = await call('savdrive', 'photos.admin.users', undefined, { q, show });
      const off = r.users.filter((u) => !u.on && !u.master);
      fill(list,
        off.length > 1 && show !== 'on' ? h('sav-alert', { variant: 'neutral', open: true }, t('ph_n_off', { n: off.length }), ' ', btn(t('ph_on_all', { n: off.length }), 'user-check', () => set(off.map((u) => u.id), true))) : null,
        r.users.length ? h('section.set', r.users.map(row)) : emptyState('users', t('no_results')));
    }
    fill(content, h('div.sfilters', search((v) => { q = v; load().catch((e) => toast(errText(e), 'danger')); }), filter), list);
    await load();
  },

  savdocuments: docsSection,
  savspreadsheets: docsSection,
  savbooks: docsSection,

  // ------------------------------------------------ SavSchedules
  async savschedules(content, tab) {
    const A = 'savschedules';
    const view = (id) => h('sav-button', { size: 'sm', appearance: 'outline', href: `/${A}/#/s/${id}`, target: '_blank' }, icon('eye', 'prefix'), t('view'));
    const sus = (id, on, done) => h('sav-button', { size: 'sm', variant: on ? 'danger' : null, appearance: on ? 'soft' : 'outline', onclick: async () => {
      try { await call(A, 'master.suspend', { id, on }); toast(t('done'), 'success'); await done(); } catch (e) { toast(errText(e), 'danger'); }
    } }, icon(on ? 'ban' : 'circle-check', 'prefix'), t(on ? 'suspend' : 'unsuspend'));
    if (tab === 'overview') {
      const o = await call(A, 'master.overview');
      state.badges[A] = o.reports; drawNav();
      fill(content, h('div.stats', stat(t('n_users'), o.users, 'users'), stat(t('n_active30'), o.active30, 'user-check'), stat(t('n_schedules'), o.schedules, 'calendar-days'), stat(t('n_polls'), o.polls, 'vote'),
        stat(t('n_answers'), o.answers, 'inbox'), stat(t('n_guests'), o.guests, 'user'), stat(t('n_reports'), o.reports, 'flag')), h('p.muted.small', t('privacy')), accountsNote());
      return;
    }
    if (tab === 'schedules') {
      const box = h('div.slist');
      const load = async (q = '') => {
        const { schedules } = await call(A, 'master.schedules', undefined, { q });
        fill(box, schedules.length ? table([t('tab_schedules'), t('owner'), t('n_answers'), t('status'), ''], schedules.map((s) => [
          [h('b', s.title), h('div.muted.small', (S['k_' + s.kind] ? t('k_' + s.kind) : s.kind) + ' · ' + shortDate(s.created))], ownerCell(s.owner, s.email), num(s.answers),
          [s.reports ? badge('warning', `${t('tab_reports')}: ${s.reports}`) : null, s.status === 'suspended' ? badge('danger', t('suspended')) : null],
          h('div.sacts', view(s.id), sus(s.id, s.status !== 'suspended', () => load(q)))])) : emptyState('calendar-days', t('no_results')));
      };
      fill(content, h('p.muted.small', t('privacy')), h('div.sfilters', search((v) => load(v).catch((e) => toast(errText(e), 'danger')))), box);
      await load();
      return;
    }
    await decideBox(content, {
      sus: 'rd_sus_sch',
      load: async () => (await call(A, 'master.reports')).reports.map((r) => ({ id: r.id, open: r.open, at: r.at, reason: r.reason, title: r.title, owner: r.email ? { name: r.owner, email: r.email } : null,
        note: r.note, suspended: r.suspended, look: `/${A}/#/s/${r.schedule}`, schedule: r.schedule })),
      suspend: (r, on) => call(A, 'master.suspend', { id: r.schedule, on }),
      close: (r) => call(A, 'master.report', { report: r.id }),
      reopen: (r) => call(A, 'master.report', { report: r.id, open: true }),
    });
  },

  // ------------------------------------------------ SavPresentations
  async savpresentations(content, tab) {
    const A = 'savpresentations';
    const look = (uid) => h('sav-button', { size: 'sm', appearance: 'outline', href: `/${A}/?p=review&d=${encodeURIComponent(uid)}`, target: '_blank' }, icon('eye', 'prefix'), t('view'));
    const deckDo = async (uid, what, note, done) => { await call(A, 'admin.deck', { d: uid, do: what, note: note || '' }); toast(t('done'), 'success'); await done(); };
    const suspend = (uid, done) => {
      const note = h('sav-textarea', { label: t('suspend_note'), rows: '2', maxlength: '300' });
      dialog(t('suspend'), h('div.rd', h('p', t('pr_suspend_t')), note), [{ label: t('cancel') }, { label: t('suspend'), variant: 'danger', icon: 'ban', run: () => deckDo(uid, 'suspend', note.value, done) }]);
    };
    const susBtn = (uid, isSus, done) => isSus
      ? btn(t('unsuspend'), 'circle-check', () => deckDo(uid, 'restore', '', done).catch((e) => toast(errText(e), 'danger')))
      : h('sav-button', { size: 'sm', variant: 'danger', appearance: 'soft', onclick: () => suspend(uid, done) }, icon('ban', 'prefix'), t('suspend'));
    if (tab === 'overview') {
      const o = await call(A, 'admin.overview');
      state.badges[A] = o.reports; drawNav();
      const chart = o.series?.length ? h('sav-card', {}, h('h3', t('last30')), h('sav-chart-line', { height: '220', smooth: true, label: t('last30'), data: JSON.stringify({
        labels: o.series.map((s) => s.day.slice(8) + '/' + s.day.slice(5, 7)),
        series: [{ name: t('new_users'), values: o.series.map((s) => s.users) }, { name: t('new_decks'), values: o.series.map((s) => s.decks) }] }) })) : null;
      fill(content, h('div.stats', stat(t('n_users'), o.users, 'users', t('n_unverified', { n: num(o.unverified) })), stat(t('n_active7'), o.active7, 'user'), stat(t('n_online'), o.online, 'globe'),
        stat(t('n_decks'), o.decks, 'presentation', t('n_public', { n: num(o.public) })), stat(t('n_slides'), o.slides, 'layout-grid'), stat(t('n_media'), o.media, 'images', size(o.bytes)),
        stat(t('n_blocked'), o.blocked, 'ban', t('n_suspended', { n: num(o.suspended) })), stat(t('n_reports'), o.reports, 'flag')), chart, h('p.muted.small', t('pr_look_t')), accountsNote());
      return;
    }
    if (tab === 'decks') {
      let f = '', q = '', page = 0;
      const box = h('div.slist');
      const filt = h('sav-radio-group', { appearance: 'buttons', size: 'sm', label: t('status'), value: 'all' },
        ['all', 'public', 'reported', 'suspended'].map((v) => h('sav-radio', { value: v }, t('f_' + v))));
      filt.addEventListener('change', () => { f = filt.value === 'all' ? '' : filt.value; page = 0; load().catch((e) => toast(errText(e), 'danger')); });
      async function load() {
        const r = await call(A, 'admin.decks', undefined, { q, f, page });
        fill(box, r.decks.length ? table([t('tab_decks'), t('owner'), t('access'), t('n_slides'), t('tab_reports'), t('updated'), ''], r.decks.map((d) => [
          [h('b', d.title), d.status !== 'active' ? [' ', badge(d.status === 'suspended' ? 'danger' : 'neutral', t(d.status === 'suspended' ? 'suspended' : 'trashed'))] : null, d.note ? h('div.muted.small', d.note) : null],
          ownerCell(d.owner, d.email), [t(d.access === 'link' ? 'a_link' : 'a_private'), d.members ? h('div.muted.small', t('people_n', { n: d.members })) : null], num(d.slides), num(d.reports), ago(d.updated),
          h('div.sacts', d.access === 'link' || d.reports > 0 ? look(d.uid) : null, susBtn(d.uid, d.status === 'suspended', load))])) : emptyState('presentation', t('no_results')),
        page || r.more ? h('div.spager', btn(t('prev'), 'chevron-left', () => { page--; load(); }, { disabled: !page || null }), h('span', String(page + 1)), btn(t('next'), 'chevron-right', () => { page++; load(); }, { disabled: !r.more || null })) : null);
      }
      fill(content, h('p.muted.small', t('pr_look_t')), h('div.sfilters', search((v) => { q = v; page = 0; load().catch((e) => toast(errText(e), 'danger')); }), filt), box);
      await load();
      return;
    }
    const norm = (x, open) => ({ id: x.id, open, at: x.at, reason: x.reason, title: x.title, owner: { name: x.owner.name, email: x.owner.email, blocked: x.owner.status === 'blocked' },
      note: x.note, by: x.reporter || '', suspended: x.deckStatus === 'suspended', look: `/${A}/?p=review&d=${encodeURIComponent(x.uid)}`, uid: x.uid });
    await decideBox(content, {
      sus: 'rd_sus_deck', note: true,
      load: async (show) => {
        const ask = async (f) => (await call(A, 'admin.reports', undefined, { f })).reports.map((x) => norm(x, f === 'open'));
        const [open, closed] = await Promise.all([show !== 'resolved' ? ask('open') : [], show !== 'open' ? ask('closed') : []]);
        return [...open, ...closed].sort((a, b) => b.id - a.id);
      },
      suspend: (r, on, note) => call(A, 'admin.deck', { d: r.uid, do: on ? 'suspend' : 'restore', note }),
      close: (r) => call(A, 'admin.report', { id: r.id, close: true }),
      reopen: (r) => call(A, 'admin.report', { id: r.id, close: false }),
    });
  },

  // ------------------------------------------------ SavNewsletters: every group of the platform
  async savnewsletters(content, tab, rest) {
    const A = 'savnewsletters';
    if (rest[0] === 'g' && rest[1]) return nlGroup(content, Number(rest[1]));
    const r = await call(A, 'master.overview');
    const tbody = h('tbody');
    const draw = (v = '') => {
      v = v.toLowerCase();
      const rows = r.groups.filter((g) => !v || `${g.name} ${g.slug} ${g.ownerEmail || ''}`.toLowerCase().includes(v));
      fill(tbody, rows.length ? rows.map((g) => {
        const tr = h('tr.sclick', { tabindex: '0' },
          h('td', h('b', g.name), h('div.muted.small', g.slug)), h('td', ownerCell(g.owner, g.ownerEmail)),
          h('td', g.fromEmail ? h('code', g.fromEmail) : h('span.muted.small', t('nl_not_set'))),
          h('td.num', num(g.members)), h('td.num', num(g.subscribers)), h('td.num', num(g.sent)), h('td.num', num(g.upcoming)),
          h('td', badge(g.status === 'active' ? 'success' : 'danger', t(g.status === 'active' ? 'nl_active' : 'nl_disabled'))));
        const open = () => { location.hash = `#/${A}/groups/g/${g.id}`; };
        tr.addEventListener('click', open);
        tr.addEventListener('keydown', (e) => { if (e.key === 'Enter') open(); });
        return tr;
      }) : h('tr', h('td', { colspan: '8' }, h('span.muted', t(v ? 'no_results' : 'none')))));
    };
    draw();
    fill(content, h('p.muted', t('nl_lede')),
      h('div.stats', stat(t('n_users'), r.totals.users, 'user'), stat(t('n_groups'), r.totals.groups, 'layout-grid'), stat(t('n_subs'), r.totals.subscribers, 'users'), stat(t('n_sent'), r.totals.sent, 'send')),
      h('div.sfilters', search(draw, t('nl_search'))),
      h('sav-table', { hover: true }, h('table', h('thead', h('tr', [t('nl_group'), t('owner'), t('nl_from'), t('nl_members'), t('nl_subs'), t('nl_sent'), t('nl_upcoming'), t('status')].map((c, i) => h('th', { class: i >= 3 && i <= 6 ? 'num' : null }, c)))), tbody)));
  },
};

/** The log of the administrators of an app (users.php?r=log): the last ADMIN_LOG_DAYS days, newest first. */
async function logTab(content, x) {
  const r = await call('users', 'log', undefined, { app: x.key });
  const when = (sec) => new Intl.DateTimeFormat(IT ? 'it' : 'en', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(sec * 1000));
  fill(content, h('p.muted', t('log_lede', { n: r.days })),
    r.log.length ? table([t('pr_when'), t('pr_who'), t('pr_action'), t('pr_target'), t('pr_note')], r.log.map((l) => [
      h('span', { title: longDate(l.at) }, when(l.at)), h('span', { title: l.email || null }, l.by || '—'), S['log_' + l.action] ? t('log_' + l.action) : l.action, l.target, l.note]))
      : emptyState('list', t('log_none', { n: r.days })));
}

/** An app without an administration of its own: its numbers (master.overview of its API, counts only). */
async function basicSection(content, x) {
  const o = await call(x.key, 'master.overview');
  if (x.mod) { state.badges[x.key] = Number(o.reports) || 0; drawNav(); }
  fill(content, h('p.muted', t('b_lede', { a: x.name })),
    h('div.stats', stat(t('b_users'), o.users, 'users'), x.basic.map(([k, ic]) => stat(t('n_' + k), o[k], ic)), x.mod ? stat(t('n_reports'), o.reports, 'flag') : null),
    x.mod ? h('p.muted.small', t('privacy')) : null, accountsNote());
}

/**
 * The reports of an app of the shared moderation (mod_route() of ../../identity/moderation.php: report.add,
 * master.reports, master.report, master.suspend): the same box as every app, its content suspended through the shared table.
 */
async function modReports(content, x) {
  const A = x.key;
  await decideBox(content, {
    sus: x.sus || 'rd_sus_any', note: true,
    load: async (show) => (await call(A, 'master.reports', undefined, { show })).reports.map((r) => ({ id: r.id, open: r.open, at: r.at, reason: r.reason,
      title: `${t('mk_' + r.kind)} · ${r.gone ? t('rd_gone') : r.title}`, owner: r.email ? { name: r.owner, email: r.email } : null,
      note: r.note, by: r.by, suspended: r.suspended, look: r.gone ? null : r.look, kind: r.kind, cid: r.cid })),
    suspend: (r, on, note) => call(A, 'master.suspend', { kind: r.kind, id: r.cid, on, note: note || '' }),
    close: (r) => call(A, 'master.report', { id: r.id, closed: true }),
    reopen: (r) => call(A, 'master.report', { id: r.id, closed: false }),
  });
}

/** SavDocuments, SavSpreadsheets and SavBooks: the same administration, a different content. */
async function docsSection(content, tab, rest, x) {
  const A = x.key;
  const N = { doc: ['n_docs', 'file-text', 'words_n'], sheet: ['n_sheets', 'sheet', 'cells_n'], book: ['n_books', 'book-open', 'words_n'] }[x.kind];
  const suspend = async (id, on, done) => { try { await call(A, 'master.suspend', { doc: id, on }); toast(t('done'), 'success'); await done(); } catch (e) { toast(errText(e), 'danger'); } };
  const susBtn = (id, isSus, done) => h('sav-button', { size: 'sm', variant: isSus ? null : 'danger', appearance: isSus ? 'outline' : 'soft', onclick: () => suspend(id, !isSus, done) }, icon(isSus ? 'circle-check' : 'ban', 'prefix'), t(isSus ? 'unsuspend' : 'suspend'));
  if (tab === 'overview') {
    const o = await call(A, 'master.overview');
    state.badges[A] = o.reports; drawNav();
    fill(content, h('div.stats', stat(t('n_users'), o.users, 'users'), stat(t('n_blocked'), o.blocked, 'ban'), stat(t(N[0]), o.docs, N[1]), stat(t('n_editing'), o.active, 'pencil'),
      o.images != null ? stat(t('n_images'), size(o.images), 'image') : null, stat(t('n_reports'), o.reports, 'flag')), h('p.muted.small', t('privacy')), accountsNote());
    return;
  }
  if (tab !== 'reports') {
    const box = h('div.slist');
    const load = async (q = '') => {
      const { docs } = await call(A, 'master.docs', undefined, { q });
      fill(box, docs.length ? table([t(N[0]), t('owner'), t('updated'), t('access'), ''], docs.map((d) => [
        [h('code', d.id), h('div.muted.small', `${t(N[2], { n: num(d.words) })} · ${size(d.bytes)}`)], ownerCell(d.owner, d.email), ago(d.updated),
        [badge('neutral', t(d.visibility === 'link' ? 'a_link' : 'a_private')), d.reports ? [' ', badge('warning', `${t('tab_reports')}: ${d.reports}`)] : null, d.suspended ? [' ', badge('danger', t('suspended'))] : null],
        susBtn(d.id, !!d.suspended, () => load(q))])) : emptyState(N[1], t('no_results')));
    };
    fill(content, h('p.muted.small', t('privacy')), h('div.sfilters', search((v) => load(v).catch((e) => toast(errText(e), 'danger')))), box);
    await load();
    return;
  }
  await decideBox(content, {
    sus: { doc: 'rd_sus_doc', sheet: 'rd_sus_sheet', book: 'rd_sus_book' }[x.kind],
    load: async () => (await call(A, 'master.reports')).reports.map((r) => ({ id: r.id, open: r.open, at: r.at, reason: r.reason, title: r.title || r.doc, owner: r.email ? { name: r.owner, email: r.email } : null,
      note: r.note, by: r.by || '', suspended: r.suspended, look: r.open ? `/${A}/#/d/${r.doc}/review` : null, doc: r.doc })),
    suspend: (r, on) => call(A, 'master.suspend', { doc: r.doc, on }),
    close: (r) => call(A, 'master.report', { id: r.id, closed: true }),
    reopen: (r) => call(A, 'master.report', { id: r.id, closed: false }),
  });
}

/** A group of SavNewsletters: its details, members, newsletters (with their preview) and subscribers. */
async function nlGroup(content, id) {
  const A = 'savnewsletters';
  const r = await call(A, 'master.group', undefined, { group: id });
  const g = r.group;
  const on = g.status === 'active';
  const toggle = h('sav-button', { size: 'sm', variant: on ? 'danger' : 'primary', appearance: on ? 'outline' : null }, icon(on ? 'ban' : 'circle-check', 'prefix'), t(on ? 'nl_suspend' : 'nl_reactivate'));
  const setStatus = async () => { await call(A, 'master.status', { group: g.id, status: on ? 'disabled' : 'active' }); toast(t('done'), 'success'); route(); };
  toggle.addEventListener('click', () => {
    if (on) dialog(t('nl_suspend'), h('p', t('nl_suspend_t', { n: g.name })), [{ label: t('cancel') }, { label: t('nl_suspend'), variant: 'danger', icon: 'ban', run: setStatus }]);
    else setStatus().catch((e) => toast(errText(e), 'danger'));
  });
  const fmt = (v) => shortDate(v);
  const facts = [[t('nl_slug'), g.slug], [t('status'), badge(on ? 'success' : 'danger', t(on ? 'nl_active' : 'nl_disabled'))], [t('nl_from'), g.fromEmail ? h('code', g.fromEmail) : t('nl_not_set')],
    [t('nl_from_name'), g.fromName || '—'], [t('nl_langs'), (g.langs || []).join(', ')], [t('nl_tz'), g.timezone], [t('created'), fmt(g.createdAt)],
    [t('nl_page'), g.links?.subscribe ? h('a', { href: g.links.subscribe, target: '_blank', rel: 'noopener' }, g.links.subscribe) : '—']];
  const preview = async (n) => {
    try {
      const p = await call(A, 'master.preview', undefined, { id: n.id });
      const frame = h('iframe.sframe', { title: n.subject || t('nl_untitled'), sandbox: 'allow-same-origin allow-popups allow-popups-to-escape-sandbox', referrerpolicy: 'no-referrer' });
      frame.srcdoc = p.html;
      dialog(n.subject || t('nl_untitled'), frame, [{ label: t('close') }], { class: 'sdlg-wide' });
    } catch (e) { toast(errText(e), 'danger'); }
  };
  const subs = g.subscribers || {};
  fill(content,
    h('sav-breadcrumb', h('sav-breadcrumb-item', { href: `#/${A}` }, t('nl_back')), h('sav-breadcrumb-item', g.name)),
    h('div.shead2', h('h3', g.name), h('span.grow'), toggle),
    g.description ? h('p.muted', g.description) : null,
    h('div.stats', stat(t('sub_active'), subs.active, 'users'), stat(t('sub_pending'), subs.pending, 'clock'), stat(t('sub_unsubscribed'), subs.unsubscribed, 'user-x'), stat(t('nl_members'), r.members.length, 'user')),
    h('div.cols',
      h('sav-card', {}, h('h3', t('nl_general')), h('dl.udl', facts.map(([k, v]) => [h('dt', k), h('dd', v)]))),
      h('sav-card', {}, h('h3', t('nl_members')), r.members.length ? h('ul.slines', r.members.map((m) => h('li', h('span', h('b', m.name), h('div.muted.small', m.email)), badge('neutral', S['role_' + m.role] ? t('role_' + m.role) : m.role)))) : h('p.muted', t('none')),
        h('h3', t('nl_reasons')), r.reasons.length ? h('ul.slines', r.reasons.map((x) => h('li', h('span', x.unsub_reason), h('b', num(x.n))))) : h('p.muted', t('nl_no_reasons')))),
    h('h3', t('nl_newsletters')),
    r.newsletters.length ? h('section.set', r.newsletters.map((n) => {
      const row = h('div.prow2.sclick', { tabindex: '0', role: 'button' },
        h('div.uwho', h('b', n.subject || t('nl_untitled')), h('small.muted', n.author ? t('nl_by', { n: n.author }) : '')),
        h('small.muted', fmt(n.sentAt || n.scheduledAt || n.proposedAt || n.updatedAt)), n.total ? h('small', `${num(n.sent)}/${num(n.total)}`) : h('span'),
        badge(n.status === 'sent' ? 'success' : n.status === 'failed' || n.status === 'rejected' ? 'danger' : 'neutral', S['st_' + n.status] ? t('st_' + n.status) : n.status));
      row.addEventListener('click', () => preview(n));
      row.addEventListener('keydown', (e) => { if (e.key === 'Enter') preview(n); });
      return row;
    })) : h('p.muted', t('nl_no_nl')),
    h('h3', t('nl_subscribers')),
    r.subscribers.length ? table([t('nl_email'), t('nl_lang'), t('nl_source'), t('nl_since'), t('status')], r.subscribers.map((s) => [
      [s.email, s.reason && s.status === 'unsubscribed' ? h('div.muted.small', s.reason) : null], s.lang, S['src_' + s.source] ? t('src_' + s.source) : s.source, fmt(s.createdAt),
      badge(s.status === 'active' ? 'success' : s.status === 'pending' ? 'warning' : 'neutral', t('sub_' + s.status))])) : h('p.muted', t('nl_no_subs')));
}

backFromSavAccount();
start();
