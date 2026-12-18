/**
 * SavOffice admin portal: the settings (see index.php). The apps have no admin area of their own: everything an
 * administrator changes or reviews is here. In the address after #:
 *   #/                      the settings every app shares (users.php?r=settings): the space, the Vault, the uploads, the
 *                           new accounts; links to the maintenance (Backups) and to the accounts (Users)
 *   #/<app>[/<tab>]         an app: its numbers, its content, its reports (the API of the app, /<app>/api/, which answers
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
  more_maint: ['Maintenance of the site, with the backups', 'Manutenzione del sito, insieme ai backup'],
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
  n_active: ['Active', 'Attivi'],
  n_active30: ['Active in 30 days', 'Attivi in 30 giorni'],
  n_active7: ['Active in 7 days', 'Attivi in 7 giorni'],
  n_online: ['Online', 'Online'],
  n_waiting: ['Waiting for activation', 'In attesa di attivazione'],
  n_blocked: ['Blocked', 'Bloccati'],
  n_files: ['Files', 'File'],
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
  r_open: ['Open', 'Aperta'],
  r_closed: ['Closed', 'Chiusa'],
  r_close: ['Close the report', 'Chiudi la segnalazione'],
  r_reopen: ['Reopen', 'Riapri'],
  r_show_closed: ['Show the closed ones', 'Mostra quelle chiuse'],
  r_none: ['No reports.', 'Nessuna segnalazione.'],
  r_by: ['Reported by {w} · {d}', 'Segnalata da {w} · {d}'],
  r_guest: ['a visitor', 'un visitatore'],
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
  log_block: ['Person blocked', 'Utente bloccato'],
  log_unblock: ['Person unblocked', 'Utente sbloccato'],
  log_delete_user: ['Account deleted', 'Account eliminato'],
  log_signout: ['Signed out everywhere', 'Disconnesso ovunque'],
  log_suspend: ['Presentation suspended', 'Presentazione sospesa'],
  log_unsuspend: ['Presentation restored', 'Presentazione riattivata'],
  log_restore: ['Presentation restored', 'Presentazione riattivata'],
  log_report_close: ['Report closed', 'Segnalazione chiusa'],
  log_report_open: ['Report reopened', 'Segnalazione riaperta'],
  log_view: ['Presentation looked at', 'Presentazione guardata'],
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
const APPS = [
  { key: 'savdrive', name: 'SavDrive', tabs: ['overview', 'reports'] },
  { key: 'savphotos', name: 'SavPhotos', api: 'savdrive', tabs: ['overview', 'accounts'] },
  { key: 'savdocuments', name: 'SavDocuments', kind: 'doc', tabs: ['overview', 'docs', 'reports'] },
  { key: 'savspreadsheets', name: 'SavSpreadsheets', kind: 'sheet', tabs: ['overview', 'sheets', 'reports'] },
  { key: 'savbooks', name: 'SavBooks', kind: 'book', tabs: ['overview', 'books', 'reports'] },
  { key: 'savpresentations', name: 'SavPresentations', tabs: ['overview', 'decks', 'reports', 'log'] },
  { key: 'savschedules', name: 'SavSchedules', tabs: ['overview', 'schedules', 'reports'] },
  { key: 'savnewsletters', name: 'SavNewsletters', tabs: ['groups'] },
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
  const reg = () => { if (!window.Sav?.registerIcon) return false; for (const [k, v] of Object.entries(icons)) window.Sav.registerIcon(k, v); return true; };
  if (!reg()) await new Promise((r) => addEventListener('load', () => { reg(); r(); }, { once: true }));
}

// ---------------------------------------------------------------- the APIs

let csrf = '';
let me = null; // users.php?r=settings: who is signed in, the shared settings
/**
 * Asks an API: 'users' is users.php of SavDrive (the shared settings), any other name the API of that app (/<app>/api/).
 * body undefined: GET.
 */
async function call(where, r, body, query = {}) {
  const qs = Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => `&${k}=${encodeURIComponent(v)}`).join('');
  const url = where === 'users' ? `${USERS}?r=${encodeURIComponent(r)}${qs}` : `/${where}/api/?r=${encodeURIComponent(r)}${qs}`;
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
  for (const [k, [r, pick]] of Object.entries(ask)) {
    call(k, r).then((o) => { state.badges[k] = Number(pick(o)) || 0; drawNav(); }).catch(() => {});
  }
}

function drawNav() {
  const [where] = path();
  const a = (key, href, label, img, n) => h('a', { href, 'aria-current': where === key ? 'page' : null },
    img ? h('img', { src: img, alt: '', width: 20, height: 20, loading: 'lazy' }) : icon('settings-2'),
    h('span', label), n ? h('sav-badge', { size: 'sm', variant: 'danger', pill: true }, String(n)) : null);
  fill(navEl,
    a('', '#/', t('shared')),
    h('span.snavl', t('apps')),
    APPS.map((x) => a(x.key, '#/' + x.key, x.name, `/${x.key}/icons/favicon.svg`, state.badges[x.key])));
}

const path = () => location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);

let drawing = 0;
async function route() {
  const p = path();
  drawNav();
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
    await SECTIONS[x.key](content, tab, p.slice(2), x);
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
      link(`/admin/${L}`, 'archive', IT ? 'Backup' : 'Backups', t('more_maint')),
      link(`/admin/help/${L}`, 'book-open', IT ? 'Guida' : 'Help', t('more_help')),
      h('p.muted', t('masters_note'))));
}

// ---------------------------------------------------------------- the apps

const accountsNote = () => h('sav-alert.snote', { variant: 'neutral', open: true }, icon('users', 'icon'), t('accounts_in_users'), ' ', h('a', { href: usersLink() }, t('go_users')));

/** Reports with a switch for the closed ones: load(closed) returns the cards. */
function reportsBox(content, load) {
  let closed = false;
  const sw = h('sav-switch', {}, t('r_show_closed'));
  const list = h('div.slist');
  const draw = async () => { fill(list, h('div.sload', h('sav-spinner'))); fill(list, await load(closed, draw)); };
  sw.addEventListener('change', () => { closed = !!sw.checked; draw().catch((e) => toast(errText(e), 'danger')); });
  fill(content, h('p.muted.small', t('privacy')), h('div.sfilters', sw), list);
  return draw();
}
const emptyState = (ic, text) => h('sav-empty-state', { icon: ic, heading: text });
const ownerCell = (name, email) => [h('b', name || email || '—'), email ? h('div.muted.small', email) : null];

const SECTIONS = {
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
    await reportsBox(content, async (closed, again) => {
      const { reports } = await call(A, 'master.reports');
      const rows = reports.filter((r) => (closed ? true : r.open));
      return rows.length ? rows.map((r) => h('sav-card.srep', {}, h('div.sstack',
        h('div.srephead', badge('warning', reason(r.reason)), badge(r.open ? 'warning' : 'neutral', t(r.open ? 'r_open' : 'r_closed')), r.suspended ? badge('danger', t('suspended')) : null, h('span.grow'), h('small.muted', { title: longDate(r.at) }, ago(r.at))),
        h('b', r.title), r.note ? h('p.snote2', r.note) : null,
        h('div.sacts', view(r.schedule), sus(r.schedule, !r.suspended, again),
          r.open ? btn(t('r_close'), 'check', async () => { try { await call(A, 'master.report', { report: r.id }); toast(t('done'), 'success'); await again(); } catch (e) { toast(errText(e), 'danger'); } }) : null)))) : [emptyState('flag', t('r_none'))];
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
    if (tab === 'log') {
      const r = await call(A, 'admin.log');
      fill(content, r.log.length ? table([t('pr_when'), t('pr_who'), t('pr_action'), t('pr_target'), t('pr_note')], r.log.map((x) => [h('span', { title: longDate(x.at) }, shortDate(x.at)), x.by, S['log_' + x.action] ? t('log_' + x.action) : x.action, x.target, x.note]))
        : emptyState('list', t('none')));
      return;
    }
    await reportsBox(content, async (closed, again) => {
      const r = await call(A, 'admin.reports', undefined, { f: closed ? 'closed' : 'open' });
      return r.reports.length ? r.reports.map((x) => h('sav-card.srep', {}, h('div.sstack',
        h('div.srephead', badge(x.reason === 'phishing' || x.reason === 'illegal' ? 'danger' : 'warning', reason(x.reason)), x.deckStatus === 'suspended' ? badge('danger', t('suspended')) : null, h('span.grow'), h('small.muted', { title: longDate(x.at) }, ago(x.at))),
        h('b', x.title),
        h('div', h('small', x.owner.name + ' · ' + x.owner.email), x.owner.status === 'blocked' ? [' ', badge('danger', t('dr_blocked'))] : null, ' ', h('a.small', { href: usersLink(x.owner.email) }, t('owner_in_users'))),
        x.note ? h('p.snote2', x.note) : null,
        h('small.muted', t('r_by', { w: x.reporter || t('r_guest'), d: ago(x.at) })),
        h('div.sacts', look(x.uid), susBtn(x.uid, x.deckStatus === 'suspended', again),
          btn(t(closed ? 'r_reopen' : 'r_close'), closed ? 'rotate-ccw' : 'check', async () => { try { await call(A, 'admin.report', { id: x.id, close: !closed }); await again(); } catch (e) { toast(errText(e), 'danger'); } }))))) : [emptyState('flag', t('r_none'))];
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
  await reportsBox(content, async (closed, again) => {
    const { reports } = await call(A, 'master.reports');
    const rows = reports.filter((r) => (closed ? true : r.open));
    return rows.length ? rows.map((r) => h('sav-card.srep', {}, h('div.sstack',
      h('div.srephead', badge('warning', reason(r.reason)), badge(r.open ? 'warning' : 'neutral', t(r.open ? 'r_open' : 'r_closed')), r.suspended ? badge('danger', t('suspended')) : null, h('span.grow'), h('small.muted', { title: longDate(r.at) }, ago(r.at))),
      h('b', r.title || r.doc),
      h('div', h('small', ownerCell(r.owner, r.email)), ' ', r.email ? h('a.small', { href: usersLink(r.email) }, t('owner_in_users')) : null),
      r.note ? h('p.snote2', r.note) : null,
      h('div.sacts', r.open ? h('sav-button', { size: 'sm', appearance: 'outline', href: `/${A}/#/d/${r.doc}/review`, target: '_blank' }, icon('eye', 'prefix'), t('review')) : null,
        susBtn(r.doc, !!r.suspended, again),
        btn(t(r.open ? 'r_close' : 'r_reopen'), r.open ? 'check' : 'rotate-ccw', async () => { try { await call(A, 'master.report', { id: r.id, closed: r.open }); await again(); } catch (e) { toast(errText(e), 'danger'); } }))))) : [emptyState('flag', t('r_none'))];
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
