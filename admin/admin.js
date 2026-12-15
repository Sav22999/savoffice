/**
 * SavOffice admin portal: the backups (see index.php). Asks /savdrive/api/backups.php; a check or a restore is a job
 * that moves one step per request, as long as this page is open (it goes on by itself after a reload).
 */
import { duration, eta } from '/assets/savoffice/eta.js';
import { profile } from '/admin/header.js';
import { signInForm, backFromSavAccount } from '/admin/signin.js';

const IT = document.documentElement.lang === 'it';
const main = document.getElementById('main');
const app = document.getElementById('app');
const API = main.dataset.api;

// ---------------------------------------------------------------- words

const S = {
  signin_t: ['Sign in as an administrator', 'Accedi come amministratore'],
  signin_p: ['The backups are for the administrators of SavOffice (the master_emails of SavDrive). Sign in with your SavOffice account: it works during the maintenance too.', 'I backup sono per gli amministratori di SavOffice (i master_emails di SavDrive). Accedi con il tuo account di SavOffice: funziona anche durante la manutenzione.'],
  forbidden_t: ['This account is not an administrator', 'Questo account non è un amministratore'],
  forbidden_p: ['Sign in with an account listed in master_emails of SavDrive.', 'Accedi con un account elencato in master_emails di SavDrive.'],
  switch: ['Use another account', 'Usa un altro account'],
  noinstall: ['SavDrive is not configured on this server.', 'SavDrive non è configurato su questo server.'],
  problem_t: ['The backups cannot run', 'I backup non possono partire'],
  error: ['Something went wrong: {e}', 'Qualcosa è andato storto: {e}'],
  last_error: ['The last backup stopped: {e}', 'L’ultimo backup si è fermato: {e}'],
  retry: ['Try again', 'Riprova'],
  refresh: ['Refresh', 'Aggiorna'],
  // summary
  st_db: ['Databases', 'Database'],
  st_files: ['Files', 'File'],
  st_next: ['Next backup', 'Prossimo backup'],
  st_space: ['Space of the backups', 'Spazio dei backup'],
  never: ['never', 'mai'],
  free_of: ['{f} free on the disk', '{f} liberi sul disco'],
  now_due: ['as soon as the job runs', 'alla prossima esecuzione'],
  today_at: ['today at {t}', 'oggi alle {t}'],
  yesterday_at: ['yesterday at {t}', 'ieri alle {t}'],
  tomorrow_at: ['tomorrow at {t}', 'domani alle {t}'],
  today: ['Today', 'Oggi'],
  yesterday: ['Yesterday', 'Ieri'],
  tomorrow: ['Tomorrow', 'Domani'],
  // maintenance
  maint_on: ['SavOffice is in maintenance: its page and its apps are seen only by the administrators with the key (and this page); the rest of the site is open.', 'SavOffice è in manutenzione: la sua pagina e le sue app le vedono solo gli amministratori con la chiave (e questa pagina); il resto del sito è aperto.'],
  maint_on_site: ['The whole site is in maintenance (switched on outside this page: cron/maintenance.php or the file /.maintenance by FTP).', 'Tutto il sito è in manutenzione (attivata fuori da questa pagina: cron/maintenance.php o il file /.maintenance via FTP).'],
  maint_off_b: ['Leave maintenance', 'Esci dalla manutenzione'],
  maint_on_b: ['Put SavOffice in maintenance', 'Metti SavOffice in manutenzione'],
  maint_t: ['Maintenance', 'Manutenzione'],
  maint_done_on: ['SavOffice is in maintenance.', 'SavOffice è in manutenzione.'],
  maint_done_off: ['The site is open again.', 'Il sito è di nuovo aperto.'],
  maint_until: ['It ends by itself {at}.', 'Finisce da sola {at}.'],
  maint_restore: ['A restore is in progress: SavOffice opens again when it ends.', 'È in corso un ripristino: SavOffice si riapre quando finisce.'],
  maint_restore_left: ['It was switched on by a restore that did not end: check the data, then leave maintenance.', 'L’ha attivata un ripristino che non è finito: controlla i dati, poi esci dalla manutenzione.'],
  md_t: ['Put SavOffice in maintenance?', 'Mettere SavOffice in manutenzione?'],
  md_p: ['The page of SavOffice and every app of the suite show that they are under maintenance. The administrators with the key, and this page, still see everything.', 'La pagina di SavOffice e ogni app della suite mostrano che sono in manutenzione. Gli amministratori con la chiave, e questa pagina, vedono ancora tutto.'],
  md_until: ['Until (optional)', 'Fino a (facoltativo)'],
  md_until_h: ['At that time the site opens again by itself (Rome time). Empty: until you leave it.', 'A quell’ora il sito si riapre da solo (ora di Roma). Vuoto: finché non la togli tu.'],
  md_note: ['Message for the visitors (optional)', 'Messaggio per i visitatori (facoltativo)'],
  md_go: ['Switch on', 'Attiva'],
  md_past: ['Choose a time in the future.', 'Scegli un orario nel futuro.'],
  md_restoring: ['A restore is in progress: the maintenance ends with it.', 'È in corso un ripristino: la manutenzione finisce con lui.'],
  maint_ended: ['Maintenance over: SavOffice is open again.', 'Manutenzione finita: SavOffice è di nuovo aperto.'],
  maint_seen: ['Checked now: visitors see the maintenance page.', 'Verificato ora: i visitatori vedono la pagina di manutenzione.'],
  maint_open_t: ['Visitors still see SavOffice as usual', 'I visitatori vedono ancora SavOffice come sempre'],
  maint_open_cache: ['A page asked as a visitor came back as usual: the files of the gate may not be on the server yet (include/maintenance-gate.php), or a cache in front of the site keeps the pages.', 'Una pagina chiesta come visitatore è tornata normale: forse i file del blocco non sono ancora sul server (include/maintenance-gate.php), o una cache davanti al sito conserva le pagine.'],
  maint_change_b: ['Change the end', 'Cambia orario'],
  mc_t: ['Change the maintenance', 'Cambiare la manutenzione?'],
  mc_p: ['Lengthen it, shorten it or take its end away: the pages of maintenance already open show the new time by themselves.', 'Allungala, accorciala o togli l’orario di fine: le pagine di manutenzione già aperte mostrano da sole il nuovo orario.'],
  mc_go: ['Save', 'Salva'],
  mc_done: ['The maintenance has a new end.', 'La manutenzione ha un nuovo orario.'],
  mc_none: ['No end', 'Senza fine'],
  mc_plus: ['+{n} min', '+{n} min'],
  mc_plus_h: ['+1 hour', '+1 ora'],
  h_maint_changed: ['Maintenance end changed: {at}', 'Orario della manutenzione cambiato: {at}'],
  h_maint_changed_none: ['Maintenance end taken away', 'Tolto l’orario di fine della manutenzione'],
  maint_check_again: ['Check again', 'Verifica di nuovo'],
  maint_bypass: ['This browser has the maintenance key: you see the site as usual, with a small badge at the bottom; visitors do not.', 'Questo browser ha la chiave della manutenzione: tu vedi il sito come sempre, con un piccolo badge in basso; i visitatori no.'],
  maint_bypass_off: ['Remove the key from this browser', 'Togli la chiave da questo browser'],
  maint_force_b: ['Open SavOffice anyway', 'Riapri SavOffice comunque'],
  mf_t: ['Open SavOffice during the restore?', 'Riaprire SavOffice durante il ripristino?'],
  mf_p: ['The restore is still running and goes on. With SavOffice open, people may change data that the restore is putting back, or see it half done: not advised. The maintenance does not come back by itself.', 'Il ripristino è ancora in corso e continua. Con SavOffice aperto, chi lo usa può modificare dati che il ripristino sta rimettendo a posto, o vederli a metà: sconsigliato. La manutenzione non torna da sola.'],
  mf_sure: ['I understand, open SavOffice now', 'Ho capito, riapri SavOffice adesso'],
  // the backup in progress
  going_t: ['Backup in progress', 'Backup in corso'],
  going_paused_t: ['Backup paused', 'Backup in pausa'],
  going_paused: ['Nobody works on it until you resume it. At {h} a new backup starts in its place and this one is discarded.', 'Resta fermo finché non lo riprendi. Alle {h} parte un nuovo backup al suo posto e questo viene scartato.'],
  bp_pause: ['Pause', 'Pausa'],
  bp_resume: ['Resume', 'Riprendi'],
  bp_paused: ['The backup is paused.', 'Il backup è in pausa.'],
  bp_resumed: ['The backup goes on.', 'Il backup riprende.'],
  going_db: ['Databases: {n} of {of}', 'Database: {n} di {of}'],
  going_files: ['Files ({kind}): {n} of {of} · {b} of {ob}', 'File ({kind}): {n} di {of} · {b} di {ob}'],
  going_list: ['Listing the files…', 'Elenco dei file…'],
  going_wait: ['Paused outside the hours of the backups: it goes on {at}.', 'In pausa fuori dall’orario dei backup: riprende {at}.'],
  going_leave: ['You can close the page: the backup goes on by itself.', 'Puoi chiudere la pagina: il backup continua da solo.'],
  going_left: ['about {t} left', 'circa {t} alla fine'],
  // actions
  backup_now: ['Back up now', 'Fai un backup adesso'],
  backup_full: ['with a full copy of the files', 'con una copia completa dei file'],
  bk_inc: ['Every database, and of the files only the ones new or changed since the last backup (incremental): quick and small.', 'Tutti i database e, dei file, solo quelli nuovi o cambiati dall’ultimo backup (incrementale): veloce e piccolo.'],
  bk_inc_first: ['Every database and every file: there is no full copy of the files yet, so this one is full anyway.', 'Tutti i database e tutti i file: non c’è ancora una copia completa dei file, quindi questa lo è comunque.'],
  bk_full: ['Every database and every file, in a new full copy: longer and bigger; the next incremental backups start from it.', 'Tutti i database e tutti i file, in una nuova copia completa: più lunga e più grande; i prossimi backup incrementali partono da questa.'],
  bk_auto: ['Without the tick a full copy is made by itself every {n} days.', 'Senza spunta, una copia completa si fa da sola ogni {n} giorni.'],
  backup_started: ['The backup started.', 'Il backup è partito.'],
  backup_done: ['The backup is complete.', 'Il backup è completo.'],
  backup_going: ['A backup is already in progress.', 'C’è già un backup in corso.'],
  bs_t: ['Stop the backup in progress?', 'Interrompere il backup in corso?'],
  bs_p: ['What it has not finished is deleted; what it saved completely (each database saved to its end) stays and can be used, and the list shows it as stopped. A new backup starts at the usual hour, or with Back up now.', 'Ciò che non ha finito viene eliminato; ciò che ha salvato per intero (ogni database salvato fino in fondo) resta e si può usare, e nell’elenco compare come interrotto. Un nuovo backup parte all’orario solito, oppure con Fai un backup adesso.'],
  bs_go: ['Stop the backup', 'Interrompi il backup'],
  bs_done: ['The backup was stopped.', 'Il backup è stato interrotto.'],
  bs_later: ['The backup stops within a few minutes.', 'Il backup si ferma entro pochi minuti.'],
  backup_busy: ['A backup is already in progress.', 'C’è già un backup in corso.'],
  verify_all: ['Check them all', 'Verificali tutti'],
  verify: ['Check', 'Verifica'],
  verify_tip: ['Reads this backup to its end to see that it can be restored. It restores nothing and changes nothing.', 'Legge questo backup fino in fondo per vedere che si può ripristinare. Non ripristina e non cambia nulla.'],
  verify_all_tip: ['Checks every backup in the list, one after the other. It restores nothing and changes nothing.', 'Verifica tutti i backup della lista, uno dopo l’altro. Non ripristina e non cambia nulla.'],
  chk_what_t: ['What does “Check” do?', 'Che cosa fa «Verifica»?'],
  chk_what: ['It makes sure that a backup could really be used for a restore, without restoring anything: SavOffice and its data are not touched and stay open.', 'Controlla che un backup si possa davvero usare per un ripristino, senza ripristinare nulla: SavOffice e i suoi dati non vengono toccati e restano aperti.'],
  chk_what_1: ['It opens the backup with the key of the backups (a wrong key or a broken encryption shows here).', 'Apre il backup con la chiave dei backup (qui si vede se la chiave è sbagliata o la cifratura è rovinata).'],
  chk_what_2: ['It checks that the file is still the one written when the backup was made, byte by byte (its SHA-256 fingerprint).', 'Controlla che il file sia ancora quello scritto quando è stato fatto il backup, byte per byte (la sua impronta SHA-256).'],
  chk_what_3: ['It reads it to the end: for a database the SQL must reach its last line; for the files the archive must be whole and hold every file of its list.', 'Lo legge fino in fondo: per un database, l’SQL deve arrivare alla sua ultima riga; per i file, l’archivio deve essere intero e contenere ogni file del suo elenco.'],
  chk_what_4: ['A big backup takes a few minutes. Closing the page pauses the check; opening it again resumes it. The result stays next to the backup, until its file changes.', 'Un backup grande richiede qualche minuto. Chiudendo la pagina la verifica si mette in pausa; riaprendola riprende. Il risultato resta accanto al backup, finché il suo file non cambia.'],
  chk_info_db: ['{n} tables read to the end', '{n} tabelle lette fino in fondo'],
  chk_info_files: ['{n} files, all there', '{n} file, tutti presenti'],
  restore: ['Restore', 'Ripristina'],
  restore_files: ['Restore the files', 'Ripristina i file'],
  // list
  list_t: ['The backups', 'I backup'],
  list_none: ['No backups yet: the first one is made tonight, or now with the button above.', 'Ancora nessun backup: il primo si fa stanotte, oppure adesso col pulsante qui sopra.'],
  full: ['full copy', 'copia completa'],
  inc: ['incremental', 'incrementale'],
  inc_of: ['only what changed since {d}', 'solo ciò che è cambiato dal {d}'],
  files_n: ['{n} files', '{n} file'],
  files_1: ['1 file', '1 file'],
  files_of_all: ['{n} of {all} files', '{n} di {all} file'],
  no_chain: ['its full copy is missing: it cannot be restored', 'manca la sua copia completa: non si può ripristinare'],
  chk_never: ['To check', 'Da verificare'],
  chk_never_tip: ['Not checked yet: it is checked by itself after the backup in progress, or in the hours of the backups ({a}:00–{b}:00), or now with Check.', 'Non ancora verificato: si verifica da solo dopo il backup in corso, o nelle ore dei backup ({a}:00–{b}:00), oppure adesso con «Verifica».'],
  chk_never_tip_any: ['Not checked yet: it is checked by itself after the next backup, or now with Check.', 'Non ancora verificato: si verifica da solo dopo il prossimo backup, oppure adesso con «Verifica».'],
  chk_auto: ['checked by itself', 'verificato in automatico'],
  set_ok: ['all checked', 'tutti verificati'],
  set_some: ['{n} of {all} checked', '{n} di {all} verificati'],
  set_none: ['to check', 'da verificare'],
  set_bad_1: ['1 damaged', '1 danneggiato'],
  set_bad: ['{n} damaged', '{n} danneggiati'],
  set_dbs_1: ['1 database', '1 database'],
  set_dbs: ['{n} databases', '{n} database'],
  set_holds_files: ['files', 'file'],
  set_going: ['in progress', 'in corso'],
  set_paused: ['paused', 'in pausa'],
  end_stopped: ['stopped', 'interrotto'],
  end_discarded: ['discarded', 'scartato'],
  end_abandoned: ['given up', 'abbandonato'],
  end_tip: ['This backup did not end: what it saved completely can be used, the rest is greyed out.', 'Questo backup non è finito: ciò che ha salvato per intero si può usare, il resto è in grigio.'],
  end_db: ['Not saved: the backup was {why} before it.', 'Non salvato: il backup è stato {why} prima.'],
  end_files: ['Incomplete, it cannot be checked or restored: the backup was {why} at {b} of {ob}.', 'Incompleto, non si può verificare né ripristinare: il backup è stato {why} a {b} di {ob}.'],
  end_files_list: ['Not saved: the backup was {why} while it listed the files.', 'Non salvato: il backup è stato {why} mentre elencava i file.'],
  verify_new: ['Now what it made is checked by itself: you can close the page.', 'Ora si verifica da solo ciò che ha fatto: puoi chiudere la pagina.'],
  ac_t: ['Checking the new backup', 'Verifica del nuovo backup'],
  ac_file: ['Checking {w}', 'Verifico {w}'],
  ac_left_1: ['1 to check', '1 da verificare'],
  ac_left: ['{n} to check', '{n} da verificare'],
  ac_leave: ['Each backup is checked by itself as soon as it is complete, as Check does: you can close the page.', 'Ogni backup si verifica da solo appena è completo, come fa «Verifica»: puoi chiudere la pagina.'],
  chk_now: ['Checking…', 'In verifica…'],
  set_checking: ['checking', 'in verifica'],
  chk_ok: ['Checked {d}', 'Verificato {d}'],
  chk_bad: ['Damaged', 'Danneggiato'],
  db_unknown: ['this database is no longer on the site', 'questo database non è più nel sito'],
  // job
  job_verify: ['Checking the backups', 'Verifica dei backup'],
  job_restore_db: ['Restoring the database {db}', 'Ripristino del database {db}'],
  job_restore_files: ['Restoring the files of {d}', 'Ripristino dei file del {d}'],
  job_safety: ['First a backup of the database as it is now…', 'Prima un backup del database com’è adesso…'],
  job_keep_open: ['Keep this page open: the work moves on while it is open.', 'Tieni aperta questa pagina: il lavoro va avanti finché è aperta.'],
  job_stop: ['Stop', 'Interrompi'],
  job_resume: ['Resume', 'Riprendi'],
  job_close: ['Close', 'Chiudi'],
  job_stopped: ['Stopped. What was already restored stays restored.', 'Interrotto. Ciò che è già stato ripristinato resta ripristinato.'],
  job_verify_ok: ['{n} backups checked: all of them open and are whole.', '{n} backup verificati: si aprono tutti e sono completi.'],
  job_verify_ok_1: ['The backup opens and is whole.', 'Il backup si apre ed è completo.'],
  job_verify_bad: ['{n} of {all} backups are damaged.', '{n} backup su {all} sono danneggiati.'],
  job_verify_bad_1: ['1 of {all} backups is damaged.', '1 backup su {all} è danneggiato.'],
  job_db_ok: ['Database restored: {n} statements, {tb} tables.', 'Database ripristinato: {n} istruzioni, {tb} tabelle.'],
  job_safety_file: ['The copy of before is {f}: restore it to go back.', 'La copia di prima è {f}: ripristinala per tornare indietro.'],
  job_files_ok: ['Files restored: {n} ({b}). Already fine: {fine}.', 'File ripristinati: {n} ({b}). Già a posto: {fine}.'],
  job_files_missing: ['{n} files of the backup are still not on the disk:', '{n} file del backup non sono ancora sul disco:'],
  job_failed: ['It stopped: {e}', 'Si è fermato: {e}'],
  job_maint_left: ['The site is still in maintenance.', 'Il sito è ancora in manutenzione.'],
  job_busy: ['Another check or restore is in progress.', 'C’è già un’altra verifica o un altro ripristino in corso.'],
  // restore dialog
  rd_db_t: ['Restore the database {db}?', 'Ripristinare il database {db}?'],
  rd_db_p: ['The database goes back to how it was on {d}: what changed after then is lost.', 'Il database torna com’era il {d}: ciò che è cambiato dopo va perso.'],
  rd_maint_auto: ['Meanwhile SavOffice is in maintenance: it opens again by itself when the restore ends.', 'Nel frattempo SavOffice è in manutenzione: si riapre da solo quando il ripristino finisce.'],
  rd_db_accounts: ['If it holds the accounts, you may have to sign in again afterwards: the restore goes on anyway.', 'Se contiene gli account, dopo potresti dover accedere di nuovo: il ripristino va avanti comunque.'],
  rd_safety: ['First make a backup of the database as it is now (recommended)', 'Prima fai un backup del database com’è adesso (consigliato)'],
  rd_files_t: ['Restore the files of {d}?', 'Ripristinare i file del {d}?'],
  rd_files_p: ['Every file of that day comes back as it was. Files that are on the disk now but were not then stay where they are.', 'Ogni file di quel giorno torna com’era. I file che ci sono adesso ma allora non c’erano restano dove sono.'],
  rd_files_chain: ['It reads {n} backups: the full copy of {d} and the incremental ones after it.', 'Legge {n} backup: la copia completa del {d} e le incrementali successive.'],
  rd_mode: ['Which files', 'Quali file'],
  rd_repair: ['Only those missing or different (recommended)', 'Solo quelli mancanti o diversi (consigliato)'],
  rd_repair_h: ['Files of the same size and date are left alone: the quickest and safest.', 'I file con stessa dimensione e data non vengono toccati: il modo più rapido e sicuro.'],
  rd_all: ['All of them', 'Tutti'],
  rd_all_h: ['Every file of the backup is written again, also those that look the same.', 'Ogni file del backup viene riscritto, anche quelli che sembrano uguali.'],
  rd_stop_backup: ['Stop the backup in progress', 'Interrompi il backup in corso'],
  rd_sure: ['I understand', 'Ho capito'],
  rd_go: ['Restore', 'Ripristina'],
  cancel: ['Cancel', 'Annulla'],
  // settings
  set_t: ['Settings', 'Impostazioni'],
  set_hours: ['Hours', 'Orario'],
  set_hours_v: ['from {a} to {b}, Rome time', 'dalle {a} alle {b}, ora di Roma'],
  set_hours_any: ['from {a}, until it is complete', 'dalle {a}, fino alla fine'],
  set_speed: ['Speed limit', 'Velocità massima'],
  set_speed_none: ['none', 'nessuna'],
  set_files: ['Files', 'File'],
  set_files_v: ['a full copy every {n} days, the last {k} kept with their incremental ones', 'una copia completa ogni {n} giorni, le ultime {k} tenute con le loro incrementali'],
  set_files_off: ['not backed up (backup_files)', 'non salvati (backup_files)'],
  set_db: ['Databases', 'Database'],
  set_db_v: ['every day, the last {n} kept', 'ogni giorno, gli ultimi {n} tenuti'],
  set_dir: ['Folder', 'Cartella'],
  set_where: ['They are changed in cron/credentials.php.', 'Si cambiano in cron/credentials.php.'],
  set_offsite: ['These copies are on the same server: download them regularly somewhere else (they are encrypted).', 'Queste copie sono sullo stesso server: scaricale regolarmente altrove (sono cifrate).'],
  // history
  hist_t: ['History', 'Cronologia'],
  hist_none: ['Nothing yet.', 'Ancora niente.'],
  h_db: ['Databases backed up ({n}) in {t}', 'Backup dei database ({n}) in {t}'],
  h_files: ['Files backed up ({kind}): {n} files, {b}, in {t}', 'Backup dei file ({kind}): {n} file, {b}, in {t}'],
  h_error: ['Backup stopped: {e}', 'Backup fermato: {e}'],
  h_abandoned: ['A backup that no longer moved was given up', 'Un backup fermo da giorni è stato abbandonato'],
  h_bk_stopped: ['Backup stopped', 'Backup interrotto'],
  h_paused: ['Backup paused', 'Backup messo in pausa'],
  h_resumed: ['Backup resumed', 'Backup ripreso'],
  h_discarded: ['A paused backup was discarded: a new one started', 'Un backup in pausa è stato scartato: ne è partito uno nuovo'],
  h_verified: ['{n} backups checked, {bad} damaged', '{n} backup verificati, {bad} danneggiati'],
  h_verified_1: ['1 backup checked: {ok}', '1 backup verificato: {ok}'],
  h_ok: ['fine', 'a posto'],
  h_bad: ['damaged', 'danneggiato'],
  h_maint_until: ['Maintenance on, until {at}', 'Manutenzione attivata, fino a {at}'],
  h_maint_forced: ['Maintenance off during a restore', 'Manutenzione tolta durante un ripristino'],
  h_restore_started: ['Restore started', 'Ripristino iniziato'],
  h_restored_db: ['Database {db} restored to {d}', 'Database {db} ripristinato al {d}'],
  h_restored_files: ['Files restored to {d}: {n}', 'File ripristinati al {d}: {n}'],
  h_failed: ['A {k} stopped: {e}', 'Un lavoro ({k}) si è fermato: {e}'],
  h_stopped: ['A {k} was stopped', 'Un lavoro ({k}) è stato interrotto'],
  h_maint_on: ['Maintenance on', 'Manutenzione attivata'],
  h_maint_off: ['Maintenance off', 'Manutenzione disattivata'],
  by: ['by {w}', 'da {w}'],
  by_auto: ['by itself', 'in automatico'],
};
const t = (k, v = {}) => String(S[k]?.[IT ? 1 : 0] ?? k).replace(/\{(\w+)\}/g, (_, x) => (v[x] ?? ''));

/** What the server says went wrong with a backup (in English), in the language of the page. */
const SAID = [
  [/its SHA-256 changed/, 'danneggiato: il file non è più quello scritto (la sua impronta SHA-256 è cambiata)'],
  [/the SQL does not reach its last line/, 'danneggiato: l’SQL non arriva alla sua ultima riga'],
  [/the backup holds (\d+) files, its manifest (\d+)/, 'danneggiato: il backup contiene $1 file, il suo elenco $2'],
  [/not an encrypted backup, or cut/, 'danneggiato: non è un backup cifrato, oppure è tagliato'],
  [/the (end|start) does not open: wrong backup_password/, 'non si apre: backup_password sbagliata, oppure il file è danneggiato'],
  [/the tar is cut/, 'danneggiato: il tar è tagliato (non arriva alla fine)'],
  [/an empty block inside the tar/, 'danneggiato: un blocco vuoto dentro il tar'],
  [/a header of the tar is wrong \(after (\d+) files\)/, 'danneggiato: un’intestazione del tar è sbagliata (dopo $1 file)'],
  [/the compressed data is cut/, 'danneggiato: i dati compressi sono tagliati'],
  [/the compressed data is wrong/, 'danneggiato: i dati compressi sono sbagliati'],
  [/the manifest of the backup is missing/, 'manca l’elenco dei file del backup'],
  [/the database refused a line: (.*)/, 'il database ha rifiutato una riga: $1'],
  [/the SQL ends in the middle of a line/, 'danneggiato: l’SQL finisce a metà di una riga'],
  [/a file cannot be written: (.*)/, 'un file non si può scrivere: $1'],
  [/a folder cannot be made: (.*)/, 'una cartella non si può creare: $1'],
  [/the disk is full/, 'il disco è pieno'],
  [/the backup folder is not writable/, 'la cartella dei backup non è scrivibile'],
  [/no room on the disk for a (full|incremental) copy of (\d+) MB/, (m, k, n) => `non c’è spazio sul disco per una copia ${k === 'full' ? 'completa' : 'incrementale'} di ${n} MB`],
];
const say = (msg) => {
  msg = String(msg ?? '');
  if (!IT) return msg;
  for (const [re, it] of SAID) if (re.test(msg)) return msg.replace(new RegExp('^.*?' + re.source + '.*$'), it);
  return msg;
};

// ---------------------------------------------------------------- icons (Lucide, ISC licence), not in SavComponents

const ICONS = {
  'file-search': '<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><circle cx="11.5" cy="14.5" r="2.5"/><path d="M13.3 16.3 15 18"/>',
  'database-backup': '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 12a9 3 0 0 0 5 2.69"/><path d="M21 9.3V5"/><path d="M3 5v14a9 3 0 0 0 6.47 2.88"/><path d="M12 12v4h4"/><path d="M13 20a5 5 0 0 0 9-3 4.5 4.5 0 0 0-4.5-4.5c-1.33 0-2.54.54-3.41 1.41L12 16"/>',
  'rotate-ccw': '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  'construction': '<rect x="2" y="6" width="20" height="8" rx="1"/><path d="M17 14v7"/><path d="M7 14v7"/><path d="M17 3v3"/><path d="M7 3v3"/><path d="M10 14 2.3 6.3"/><path d="m14 6 7.7 7.7"/><path d="m8 6 8 8"/>',
  'hard-drive': '<line x1="22" x2="2" y1="12" y2="12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/><line x1="6" x2="6.01" y1="16" y2="16"/><line x1="10" x2="10.01" y1="16" y2="16"/>',
  'log-out': '<path d="m16 17 5-5-5-5"/><path d="M21 12H9"/><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>',
  'refresh-cw': '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
};
const svg = (name, size = 18) => `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || window.Sav?.icons?.[name] || ''}</svg>`;

// ---------------------------------------------------------------- small helpers

/** h('div.a.b', {attrs, onclick}, ...children): an element. */
function h(tag, attrs, ...kids) {
  const [name, ...cls] = tag.split('.');
  const el = document.createElement(name);
  if (cls.length) el.className = cls.join(' ');
  if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat(Infinity)) if (k != null && k !== false) el.append(k instanceof Node ? k : String(k));
  return el;
}
const icon = (name, size) => h('span.aic', { html: svg(name, size) });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const toast = (msg, variant = 'neutral') => window.Sav?.toast?.(msg, { variant, duration: variant === 'danger' ? 8000 : 4000, closable: true });

function size(b) {
  b = Number(b) || 0;
  const u = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  while (b >= 1024 && i < u.length - 1) { b /= 1024; i++; }
  return new Intl.NumberFormat(IT ? 'it' : 'en', { maximumFractionDigits: i && b < 10 ? 1 : 0 }).format(b) + ' ' + u[i];
}
const num = (n) => new Intl.NumberFormat(IT ? 'it' : 'en').format(n || 0);
const TZ = { timeZone: 'Europe/Rome' };
const dayKey = (d) => new Intl.DateTimeFormat('en-CA', { ...TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const time = (sec) => new Intl.DateTimeFormat(IT ? 'it' : 'en', { ...TZ, hour: '2-digit', minute: '2-digit' }).format(new Date(sec * 1000));
const longDate = (sec) => new Intl.DateTimeFormat(IT ? 'it' : 'en', { ...TZ, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(sec * 1000));
const shortDate = (sec) => new Intl.DateTimeFormat(IT ? 'it' : 'en', { ...TZ, day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date(sec * 1000));
/** "today at 03:00", "yesterday at…", or the date. */
function when(sec) {
  if (!sec) return t('never');
  const d = new Date(sec * 1000), now = new Date(), day = 86400000;
  const k = dayKey(d);
  if (k === dayKey(now)) return t('today_at', { t: time(sec) });
  if (k === dayKey(new Date(now - day))) return t('yesterday_at', { t: time(sec) });
  if (k === dayKey(new Date(+now + day))) return t('tomorrow_at', { t: time(sec) });
  return shortDate(sec);
}
const dayMonth = (sec) => new Intl.DateTimeFormat(IT ? 'it' : 'en', { ...TZ, day: 'numeric', month: 'long' }).format(new Date(sec * 1000));
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
/** when() for the summary cards: the day ("Yesterday", or the date) and, on a line of its own, the time. */
function whenLines(sec) {
  if (!sec) return cap(t('never'));
  const d = new Date(sec * 1000), now = new Date(), day = 86400000;
  const k = dayKey(d);
  const name = k === dayKey(now) ? t('today') : k === dayKey(new Date(now - day)) ? t('yesterday') : k === dayKey(new Date(+now + day)) ? t('tomorrow') : cap(dayMonth(sec));
  return `${name}\n${time(sec)}`;
}
const hh = (n) => String(n).padStart(2, '0') + ':00';

// ---------------------------------------------------------------- the API

let csrf = null;
let jobToken = sessionStorage.getItem('so-backup-job') || '';

async function api(r, body) {
  const post = body !== undefined;
  const headers = post ? { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf || '' } : {};
  if (post && jobToken && (r === 'job.step' || r === 'job.cancel')) headers['X-Backup-Job'] = jobToken;
  const res = await fetch(`${API}?r=${encodeURIComponent(r)}`, { method: post ? 'POST' : 'GET', credentials: 'same-origin', headers, body: post ? JSON.stringify(body) : undefined, cache: 'no-store' });
  let j = null;
  try { j = await res.json(); } catch { /* not JSON */ }
  if (!res.ok || !j || j.ok === false) {
    const e = new Error(j?.detail || j?.error || 'HTTP ' + res.status);
    e.code = j?.error || '';
    e.status = res.status;
    e.data = j;
    throw e;
  }
  return j;
}

// ---------------------------------------------------------------- the page

let data = null;
let busy = false; // a backup now, from this page
let stopping = false; // its stop was asked from this page: the steps of this page end
let pausing = false; // a pause or a resume asked from this page, on its way
let looping = false; // the steps of a job, from this page
let pace = null;
let dismissed = sessionStorage.getItem('so-backup-dismissed') || '';
let poll = null;
let wasOn = false; // the maintenance was on at the last look (to say when it is over)
let ended = false; // it ended by itself since then
let probe = null; // what a visitor gets now: 'on' (the maintenance page), 'open' (the site), null (not asked)

/** Who is signed in, top right: the avatar of the apps and its menu, with Sign out (header.js, as in the other pages). */
function drawWho(email, name, picture) {
  profile(email ? { email, name, picture } : null, signOut);
}

async function signOut() {
  try {
    await api('logout', {}); // the API of this page: it passes also while SavOffice is in maintenance
  } catch (e) {
    toast(t('error', { e: say(e.message) }), 'danger');
  }
  sessionStorage.removeItem('so-backup-job');
  jobToken = '';
  csrf = '';
  data = null;
  refresh();
}

let refreshing = null;
/** Reads everything again and draws it; one at a time (the page coming back, the timers and the buttons may meet). */
function refresh() {
  if (!refreshing) refreshing = load().finally(() => { refreshing = null; });
  return refreshing;
}

async function load() {
  try {
    data = await api('status');
    csrf = data.csrf || csrf;
    const on = !!data.maintenance?.on;
    if (wasOn && !on) { ended = true; toast(t('maint_ended'), 'success'); } // over by itself (its time, the end of a restore)
    wasOn = on;
    probe = on ? await probeVisitors() : null;
    drawWho(data.me, data.name, data.picture);
    draw();
  } catch (e) {
    if (e.status === 403 && e.data?.me) { csrf = e.data.csrf || csrf; drawWho(e.data.me, ''); } else if (e.status === 401) drawWho('');
    drawError(e);
    return;
  }
  clearTimeout(poll);
  const going = data.state?.db || data.state?.files;
  if (!going) stopping = false; // a stop asked from here is done
  let next = going && !busy ? (data.state.paused ? 60000 : 10000) : data.state?.checking ? 10000 : 0; // a backup (or the check of what it made) moves by itself on the server (backup_chain): what it did
  const m = data.maintenance;
  if (m?.on) { // its end (its time, or the end of a restore run elsewhere) shows by itself
    const atEnd = m.until ? Math.max(2000, m.until * 1000 - Date.now() + 1500) : 60000;
    next = Math.min(next || 60000, atEnd, probe === 'open' ? 30000 : 60000); // waiting for the gate: sooner
  }
  if (next) poll = setTimeout(refresh, next);
  if (data.job && !data.job.over && !looping) runJob();
}

// back from SavAccount (signin.js): ?sav=in signed in; anything else says why not (then the address is cleaned)
backFromSavAccount();

function drawError(e) {
  app.replaceChildren();
  if (e.status === 401 || e.status === 403) {
    const no = e.status === 403;
    app.append(h('sav-card.gate', {}, h('div.gin',
      h('h2', t(no ? 'forbidden_t' : 'signin_t')),
      h('p', t(no ? 'forbidden_p' : 'signin_p')),
      no ? h('div.gact', h('sav-button', { variant: 'primary', icon: 'log-out', onclick: signOut }, t('switch'))) : signInForm({ onDone: refresh, page: 'admin' }))));
    return;
  }
  app.append(h('sav-alert', { variant: 'danger', open: true }, e.code === 'not_installed' ? t('noinstall') : t('error', { e: e.message }),
    h('div.mact', h('sav-button', { size: 'sm', appearance: 'outline', onclick: refresh }, t('retry')))));
}

function draw() {
  const d = data;
  app.replaceChildren();
  if (d.problem) {
    app.append(h('sav-alert', { variant: 'danger', open: true }, h('strong', { slot: 'heading' }, t('problem_t')), d.problem));
    app.append(settingsCard(d));
    return;
  }
  const m = d.maintenance;
  if (m?.on) {
    const restoring = d.job && !d.job.over && d.job.kind === 'restore';
    app.append(h('sav-alert.maint', { variant: 'warning', open: true }, h('span', { slot: 'icon', html: svg('construction', 20) }),
      h('div.mtext',
        h('div', t(m.scope === 'site' ? 'maint_on_site' : 'maint_on'), ' ', restoring ? t('maint_restore') : m.restore ? t('maint_restore_left') : m.until ? t('maint_until', { at: when(m.until) }) : ''),
        probe === 'on' ? h('div.muted', t('maint_seen')) : null,
        m.bypass ? h('div.muted', t('maint_bypass'), ' ', h('a', { href: '?maintenance=off' }, t('maint_bypass_off'))) : null,
        h('div.mact', restoring
          ? h('sav-button', { size: 'sm', appearance: 'outline', variant: 'danger', icon: 'construction', onclick: forceDialog }, t('maint_force_b'))
          : [h('sav-button', { size: 'sm', appearance: 'outline', icon: 'clock', onclick: () => maintDialog(true) }, t('maint_change_b')),
            h('sav-button', { size: 'sm', appearance: 'outline', icon: 'construction', onclick: () => setMaint(false) }, t('maint_off_b'))]))));
    if (probe === 'open') app.append(gateAlert());
  } else if (ended) {
    app.append(h('sav-alert', { variant: 'success', open: true, closable: true }, t('maint_ended')));
  }
  if (d.state?.error) app.append(h('sav-alert', { variant: 'danger', open: true }, t('last_error', { e: say(d.state.error) })));
  app.append(summary(d));
  const job = jobCard(d.job);
  if (job) app.append(job);
  const going = goingCard(d) || checkingCard(d);
  if (going) app.append(going);
  app.append(actions(d));
  app.append(listCard(d));
  app.append(h('div.cols', settingsCard(d), historyCard(d)));
}

// ---------------------------------------------------------------- summary

function summary(d) {
  const s = d.state;
  const nextTxt = s.db || s.files ? t(s.paused ? 'going_paused_t' : 'going_t') : s.next <= d.now + 60 ? cap(t('now_due')) : whenLines(s.next);
  return h('div.stats',
    h('sav-stat', { label: t('st_db'), value: whenLines(s.last_db), icon: 'database' }),
    h('sav-stat', { label: t('st_files'), value: d.config.files ? whenLines(s.last_files) : '—', icon: 'archive' }),
    h('sav-stat', { label: t('st_next'), value: nextTxt, icon: 'clock' }),
    h('sav-stat', { label: t('st_space'), value: size(d.disk.db + d.disk.files), caption: d.disk.free != null ? t('free_of', { f: size(d.disk.free) }) : '', icon: 'layers' }));
}

// ---------------------------------------------------------------- the backup in progress

let backupPace = null;
function goingCard(d) {
  const s = d.state;
  if (!s.db && !s.files) return null;
  const lines = [];
  let value = 0, of = 0;
  if (s.db) {
    lines.push(t('going_db', { n: Math.min((s.db.d || 0) + 1, s.db.of), of: s.db.of }));
    value = s.db.d || 0;
    of = s.db.of || 1;
  }
  if (s.files) {
    if (s.files.phase === 'list') lines.push(t('going_list'));
    else {
      lines.push(t('going_files', { kind: t(s.files.kind === 'inc' ? 'inc' : 'full'), n: num(s.files.files_done), of: num(s.files.files_total), b: size(s.files.bytes_done), ob: size(s.files.bytes_total) }));
      if (!s.db) { value = s.files.bytes_done || 0; of = s.files.bytes_total || 1; }
      if (!s.paused) { // how long is left only while it moves
        backupPace ||= eta({ windowMs: 600000, minMs: 30000 });
        backupPace.add(s.files.bytes_done || 0);
        const left = backupPace.left((s.files.bytes_total || 0) - (s.files.bytes_done || 0));
        if (left != null) lines.push(t('going_left', { t: duration(left) }));
      }
    }
  }
  const forced = (s.db && s.db.forced) || (s.files && s.files.forced);
  const paused = !!s.paused;
  const waiting = !paused && !s.inside && !forced && !busy;
  return h('sav-card.going', {},
    h('h2', t(paused ? 'going_paused_t' : 'going_t')),
    h('sav-progress-bar', { value: Math.round((value / Math.max(1, of)) * 100) }),
    h('p.muted', lines.join(' · ')),
    paused ? h('p.muted', t('going_paused', { h: hh(d.config.hour) })) : null,
    waiting ? h('p.muted', t('going_wait', { at: when(s.next) })) : null,
    !paused && (busy || forced) ? h('p.muted', t('going_leave')) : null, // one started by hand calls itself on the server (backup_chain), at any hour
    h('div.btns',
      paused ? h('sav-button', { size: 'sm', variant: 'primary', loading: pausing || null, disabled: stopping || null, onclick: () => pauseBackup(false) }, t('bp_resume'))
        : h('sav-button', { size: 'sm', appearance: 'outline', loading: pausing || null, disabled: stopping || null, onclick: () => pauseBackup(true) }, t('bp_pause')),
      h('sav-button', { size: 'sm', appearance: 'outline', variant: 'danger', loading: stopping || null, disabled: pausing || null, onclick: stopDialog }, t('job_stop'))));
}

/** What a backup file is, for a line: the database or the files, and its day. */
function fileLabel(d, file) {
  for (const b of d.backups) {
    const x = b.dbs.find((y) => y.file === file);
    if (x) return x.name + ' · ' + shortDate(b.at);
    if (b.files?.file === file) return t('st_files') + ' · ' + t(b.files.kind === 'inc' ? 'inc' : 'full') + ' · ' + shortDate(b.at);
  }
  return null;
}

let checkPace = null;
/** The check by itself of the backups just made (auto_check on the server, call after call): how far it is. */
function checkingCard(d) {
  const c = d.state.checking;
  if (!c || (d.job && !d.job.over)) { checkPace = null; return null; }
  const lines = [];
  const what = c.file ? fileLabel(d, c.file) : null;
  if (what) lines.push(t('ac_file', { w: what }));
  lines.push(t(c.left === 1 ? 'ac_left_1' : 'ac_left', { n: num(c.left) }));
  const pct = c.size ? Math.min(100, Math.round((c.done / c.size) * 100)) : null;
  if (c.size) {
    if (checkPace?.file !== c.file) checkPace = Object.assign(eta({ windowMs: 600000, minMs: 30000 }), { file: c.file });
    checkPace.add(c.done);
    const left = checkPace.left(c.size - c.done);
    if (left != null) lines.push(t('going_left', { t: duration(left) }));
  }
  return h('sav-card.going', {},
    h('h2', t('ac_t')),
    h('sav-progress-bar', { value: pct ?? 0, indeterminate: pct == null || null }),
    h('p.muted', lines.join(' · ')),
    h('p.muted', t('ac_leave')));
}

// ---------------------------------------------------------------- actions

function actions(d) {
  const full = h('sav-checkbox', {}, t('backup_full'));
  // what "Back up now" saves, with the tick and without it
  const hasFull = d.backups.some((b) => b.files && b.files.kind !== 'inc');
  const help = h('p.muted.ahelp');
  const say1 = () => { help.textContent = full.checked ? t('bk_full') : hasFull ? t('bk_inc') + ' ' + t('bk_auto', { n: d.config.full_days }) : t('bk_inc_first'); };
  full.addEventListener('sav-change', say1);
  full.addEventListener('change', say1);
  say1();
  const all = [];
  for (const b of d.backups) {
    for (const x of b.dbs) all.push(x.file);
    if (b.files) all.push(b.files.file);
  }
  const jobOn = d.job && !d.job.over;
  const going = !!(d.state.db || d.state.files); // one at a time: while one runs (the nightly one too) only its Stop
  return h('div.actwrap', h('div.actions',
    h('sav-button', { variant: 'primary', icon: 'database-backup', loading: busy || null, disabled: busy || jobOn || going || null, title: going && !busy ? t('backup_going') : null, onclick: () => backupNow(full.checked) }, t('backup_now')),
    d.config.files ? full : null,
    h('span.grow'),
    all.length ? h('sav-button', { appearance: 'outline', icon: 'file-search', title: t('verify_all_tip'), disabled: jobOn || busy || null, onclick: () => startVerify(all) }, t('verify_all')) : null,
    h('sav-button', { appearance: 'ghost', icon: 'refresh-cw', onclick: refresh }, t('refresh'))), d.config.files ? help : null);
}

async function backupNow(full) {
  if (busy) return;
  busy = true;
  stopping = false;
  backupPace = null;
  draw();
  let first = true;
  let made = false;
  try {
    while (true) {
      const r = await api('backup.step', { force: first, full: first && full });
      if (stopping || r.run?.stopped || r.paused) break; // stopped or paused (stopDialog, pauseBackup say so)
      if (r.busy) { // the server is making a step by itself (backup_chain): what it did, then again
        await sleep(3000);
        data = await api('status');
        draw();
        if (data.state?.paused) break;
        if (!first && !(data.state?.db || data.state?.files)) { toast(t('backup_done'), 'success'); made = true; break; }
        continue;
      }
      if (r.run?.skipped) { toast(t('job_busy'), 'warning'); break; }
      if (first) toast(t('backup_started'));
      first = false;
      data = await api('status');
      draw();
      if (!r.going) { toast(t('backup_done'), 'success'); made = true; break; }
    }
  } catch (e) {
    toast(e.code === 'going' ? t('backup_going') : t('error', { e: e.message }), 'danger');
  } finally {
    busy = false;
    await refresh();
  }
  // what it made is checked at once by itself on the server (auto_check), also with this page closed
  if (made && data?.state?.checking) toast(t('verify_new'));
}

/** Pause the backup in progress (on) or let it go on (off): nothing is lost. */
async function pauseBackup(on) {
  pausing = true;
  draw();
  try {
    await api(on ? 'backup.pause' : 'backup.resume', {});
    toast(t(on ? 'bp_paused' : 'bp_resumed'), 'success');
  } catch (e) {
    toast(t('error', { e: e.message }), 'danger');
  }
  pausing = false;
  backupPace = null;
  await refresh();
}

/** Stop the backup in progress, after asking: what it saved so far goes. */
function stopDialog() {
  const go = h('sav-button', { slot: 'footer', variant: 'danger' }, t('bs_go'));
  const dlg = h('sav-dialog', { label: t('bs_t') },
    h('div.rd', h('sav-alert', { variant: 'warning', open: true }, t('bs_p'))),
    h('sav-button', { slot: 'footer', appearance: 'outline', 'data-sav-close': true }, t('cancel')), go);
  dlg.addEventListener('sav-hide', () => dlg.remove());
  go.addEventListener('click', async () => {
    go.loading = true;
    stopping = true;
    draw();
    try {
      const r = await api('backup.stop', {});
      toast(t(r.stopped === false ? 'bs_later' : 'bs_done'), r.stopped === false ? 'neutral' : 'success');
      dlg.open = false;
    } catch (e) {
      stopping = false;
      go.loading = false;
      toast(t('error', { e: e.message }), 'danger');
    }
    await refresh();
  });
  document.body.append(dlg);
  requestAnimationFrame(() => { dlg.open = true; });
}

const shortTime = (sec) => new Intl.DateTimeFormat(IT ? 'it' : 'en', { ...TZ, hour: '2-digit', minute: '2-digit' }).format(new Date(sec * 1000));

/** Visitors see the site as usual although the maintenance is on: why, and what happens now (it checks again by itself). */
function gateAlert() {
  return h('sav-alert', { variant: 'danger', open: true }, h('div.mtext', h('b', t('maint_open_t')), h('div', t('maint_open_cache')),
    h('div.mact', h('sav-button', { size: 'sm', appearance: 'outline', icon: 'refresh-cw', onclick: refresh }, t('maint_check_again')))));
}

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

/** Off during a restore: possible, not advised, after a clear warning. */
function forceDialog() {
  const sure = h('sav-checkbox', {}, t('mf_sure'));
  const go = h('sav-button', { slot: 'footer', variant: 'danger', disabled: true }, t('maint_force_b'));
  sure.addEventListener('sav-change', () => { go.disabled = !sure.checked; });
  const dlg = h('sav-dialog', { label: t('mf_t') },
    h('div.rd', h('sav-alert', { variant: 'danger', open: true }, t('mf_p')), sure),
    h('sav-button', { slot: 'footer', appearance: 'outline', 'data-sav-close': true }, t('cancel')), go);
  dlg.addEventListener('sav-hide', () => dlg.remove());
  go.addEventListener('click', async () => {
    go.loading = true;
    if (await setMaint(false, '', '', true)) dlg.open = false;
    else go.loading = false;
  });
  document.body.append(dlg);
  requestAnimationFrame(() => { dlg.open = true; });
}

async function setMaint(on, until = '', note = '', force = false) {
  try {
    await api('maintenance', { on, until, note, force });
    if (!on) wasOn = false; // switched off here: not "over by itself"
    ended = false;
    toast(t(on ? 'maint_done_on' : 'maint_done_off'), 'success');
  } catch (e) {
    toast(e.code === 'until_past' ? t('md_past') : e.code === 'restore_running' ? t('md_restoring') : t('error', { e: e.message }), 'danger');
    refresh();
    return false;
  }
  refresh();
  return true;
}

/**
 * Maintenance on: until when (optional: then it ends by itself) and a message. With change: the maintenance that runs
 * gets another end (longer, shorter, none) or message.
 */
function maintDialog(change = false) {
  const m = data.maintenance || {};
  const pad = (n) => String(n).padStart(2, '0');
  // the time of Rome, as the field shows it (the time of the site)
  const rome = (ms) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { ...TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
    return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
  };
  const start = change ? (m.until ? m.until * 1000 : 0) : Date.now() + 2 * 3600000;
  const until = h('sav-input', { type: 'datetime-local', label: t('md_until'), help: t('md_until_h'), min: rome(Date.now() + 2 * 60000), value: start ? rome(start) : '' });
  const note = h('sav-textarea', { label: t('md_note'), maxlength: 300, rows: 2, value: change ? (m.note?.[IT ? 'it' : 'en'] || m.note?.it || '') : '' });
  // quick changes: from the end set now (or from now, when there is none or it has passed)
  const plus = (min) => {
    const typed = until.value; // the field holds the time of Rome: shifted as written
    const from = typed && rome(Date.now()) < typed ? typed : rome(Date.now());
    const [d, tm] = from.split('T');
    const dt = new Date(`${d}T${tm}:00Z`);
    dt.setUTCMinutes(dt.getUTCMinutes() + min);
    until.value = dt.toISOString().slice(0, 16);
  };
  const quick = h('div.mact', h('sav-button', { size: 'sm', appearance: 'outline', onclick: () => plus(15) }, t('mc_plus', { n: 15 })),
    h('sav-button', { size: 'sm', appearance: 'outline', onclick: () => plus(30) }, t('mc_plus', { n: 30 })),
    h('sav-button', { size: 'sm', appearance: 'outline', onclick: () => plus(60) }, t('mc_plus_h')),
    h('sav-button', { size: 'sm', appearance: 'outline', onclick: () => { until.value = ''; } }, t('mc_none')));
  const go = h('sav-button', { slot: 'footer', variant: 'primary', icon: 'construction' }, t(change ? 'mc_go' : 'md_go'));
  const dlg = h('sav-dialog', { label: t(change ? 'mc_t' : 'md_t') },
    h('div.rd', h('p', t(change ? 'mc_p' : 'md_p')), until, quick, note),
    h('sav-button', { slot: 'footer', appearance: 'outline', 'data-sav-close': true }, t('cancel')), go);
  dlg.addEventListener('sav-hide', () => dlg.remove());
  go.addEventListener('click', async () => {
    go.loading = true;
    // the time typed is the time of Rome (the time of the site): sent as written
    const ok = change ? await changeMaint(until.value || '', note.value || '') : await setMaint(true, until.value || '', note.value || '');
    if (ok) dlg.open = false;
    else go.loading = false;
  });
  document.body.append(dlg);
  requestAnimationFrame(() => { dlg.open = true; });
}

async function changeMaint(until, note) {
  try {
    await api('maintenance.change', { until, note });
    toast(t('mc_done'), 'success');
  } catch (e) {
    toast(e.code === 'until_past' ? t('md_past') : e.code === 'restore_running' ? t('md_restoring') : t('error', { e: e.message }), 'danger');
    return false;
  } finally {
    refresh();
  }
  return true;
}

// ---------------------------------------------------------------- the list of the backups

function checkTag(c, file) {
  if (!c && file && data?.state?.checking?.file === file) return h('sav-tag', { size: 'sm', variant: 'primary', title: t('ac_leave') }, t('chk_now'));
  if (!c) {
    const k = data?.config || {};
    const tip = k.until == null ? t('chk_never_tip_any') : t('chk_never_tip', { a: k.hour, b: k.until });
    return h('sav-tag', { size: 'sm', variant: 'neutral', title: tip }, t('chk_never'));
  }
  if (c.ok) {
    const i = c.info || {};
    const tip = [i.tables != null ? t('chk_info_db', { n: num(i.tables) }) : i.files != null ? t('chk_info_files', { n: num(i.files) }) : null, c.auto ? t('chk_auto') : null].filter(Boolean).join(' · ') || null;
    return h('sav-tag', { size: 'sm', variant: 'success', title: tip }, t('chk_ok', { d: when(c.at) }));
  }
  return h('sav-tag', { size: 'sm', variant: 'danger', title: say(c.error) }, t('chk_bad'));
}

let chkWhatOpen = false; // the explanation of the check stays open across redraws

function listCard(d) {
  // the explanation of the check: a section of sav-accordion (SavComponents), closed until asked
  const det = h('sav-details', { summary: t('chk_what_t'), open: chkWhatOpen || null },
    h('span', { slot: 'prefix', html: svg('file-search', 18) }),
    h('p', t('chk_what')),
    h('ol', ['chk_what_1', 'chk_what_2', 'chk_what_3'].map((k) => h('li', t(k)))),
    h('p.muted', t('chk_what_4')));
  det.addEventListener('sav-show', () => { chkWhatOpen = true; });
  det.addEventListener('sav-hide', () => { chkWhatOpen = false; });
  const what = h('sav-accordion.chkwhat', det);
  const box = h('section.list', h('h2', t('list_t')), what);
  if (!d.backups.length) {
    box.append(h('p.muted', t('list_none')));
    return box;
  }
  const jobOn = !!(d.job && !d.job.over) || busy;
  const sets = h('sav-accordion.sets');
  const fullAt = {};
  for (const b of d.backups) if (b.files?.kind === 'full') fullAt[b.stamp] = b.at;
  for (const b of d.backups) {
    const rows = [];
    for (const x of b.dbs) {
      rows.push(h('div.row',
        icon('database'),
        h('div.what', h('b', x.name), h('small.muted', size(x.bytes), x.db ? '' : ' · ' + t('db_unknown')),
          x.check && !x.check.ok ? h('small.bad', say(x.check.error)) : null),
        checkTag(x.check, x.file),
        h('div.btns',
          h('sav-button', { size: 'sm', appearance: 'outline', icon: 'file-search', title: t('verify_tip'), disabled: jobOn || null, onclick: () => startVerify([x.file]) }, t('verify')),
          h('sav-button', { size: 'sm', appearance: 'outline', variant: 'danger', icon: 'rotate-ccw', disabled: jobOn || !x.db || null, onclick: () => restoreDialog(b, { what: 'db', x }) }, t('restore')))));
    }
    if (b.files) {
      const f = b.files, m = f.meta;
      const kind = f.kind === 'inc' ? t('inc') : t('full');
      const detail = [size(f.bytes)];
      if (m) detail.push(f.kind === 'inc' ? t('files_of_all', { n: num(m.files), all: num(m.files_all) }) : m.files === 1 ? t('files_1') : t('files_n', { n: num(m.files) }));
      if (f.kind === 'inc' && f.chain) detail.push(t('inc_of', { d: shortDate(fullAt[f.chain] || 0) }));
      rows.push(h('div.row',
        icon('hard-drive'),
        h('div.what', h('b', t('st_files'), ' · ', kind), h('small.muted', detail.join(' · ')),
          !f.chain ? h('small.bad', t('no_chain')) : null,
          f.check && !f.check.ok ? h('small.bad', say(f.check.error)) : null),
        checkTag(f.check, f.file),
        h('div.btns',
          h('sav-button', { size: 'sm', appearance: 'outline', icon: 'file-search', title: t('verify_tip'), disabled: jobOn || null, onclick: () => startVerify([f.file]) }, t('verify')),
          h('sav-button', { size: 'sm', appearance: 'outline', variant: 'danger', icon: 'rotate-ccw', disabled: jobOn || !f.chain || null, onclick: () => restoreDialog(b, { what: 'files', x: f }) }, t('restore_files')))));
    }
    const going = [d.state.db, d.state.files].some((p) => p?.stamp === b.stamp) ? (d.state.paused ? 'paused' : 'going') : null;
    if (b.ended) { // what of a backup that did not end is missing: shown, greyed out, never usable
      const why = t('end_' + b.ended.why);
      const off = { size: 'sm', appearance: 'outline', disabled: true };
      for (const name of b.ended.db?.missing || []) {
        rows.push(h('div.row.off', icon('database'),
          h('div.what', h('b', name), h('small.muted', t('end_db', { why }))), h('span'), // no check
          h('div.btns', h('sav-button', { ...off, icon: 'file-search' }, t('verify')), h('sav-button', { ...off, variant: 'danger', icon: 'rotate-ccw' }, t('restore')))));
      }
      const f = b.ended.files;
      if (f) {
        const kind = f.kind === 'inc' ? t('inc') : f.kind === 'full' ? t('full') : '';
        rows.push(h('div.row.off', icon('hard-drive'),
          h('div.what', h('b', t('st_files'), kind ? ' · ' + kind : ''),
            h('small.muted', f.bytes_total ? t('end_files', { why, b: size(f.bytes_done), ob: size(f.bytes_total) }) : t('end_files_list', { why }))), h('span'), // no check
          h('div.btns', h('sav-button', { ...off, icon: 'file-search' }, t('verify')), h('sav-button', { ...off, variant: 'danger', icon: 'rotate-ccw' }, t('restore_files')))));
      }
    }
    sets.append(setDetails(b, rows, b === d.backups[0], going));
  }
  box.append(sets);
  return box;
}

const setOpen = {}; // stamp => open, kept across redraws (the newest is open until closed)

/** A date of backups as a section of sav-accordion: in its head when it started and ended, what it holds and how its checks went. */
function setDetails(b, rows, newest, going) {
  const items = [...b.dbs.map((x) => x.check), ...(b.files ? [b.files.check] : [])];
  const ok = items.filter((c) => c?.ok).length, bad = items.filter((c) => c && !c.ok).length;
  const holds = [b.dbs.length ? t(b.dbs.length === 1 ? 'set_dbs_1' : 'set_dbs', { n: num(b.dbs.length) }) : null, b.files ? t('set_holds_files') : null].filter(Boolean).join(' · ');
  const at = data?.state?.checking?.file;
  const checking = at && (b.dbs.some((x) => x.file === at) || b.files?.file === at);
  const state = !items.length ? null : bad ? h('sav-tag', { size: 'sm', variant: 'danger' }, t(bad === 1 ? 'set_bad_1' : 'set_bad', { n: num(bad) }))
    : ok === items.length ? h('sav-tag', { size: 'sm', variant: 'success' }, t('set_ok'))
    : checking ? h('sav-tag', { size: 'sm', variant: 'primary' }, t('set_checking'))
    : h('sav-tag', { size: 'sm', variant: 'neutral' }, ok ? t('set_some', { n: num(ok), all: num(items.length) }) : t('set_none'));
  const open = b.stamp in setOpen ? setOpen[b.stamp] : newest || bad > 0;
  const endAt = b.ended ? b.ended.at : b.end; // one that did not end: when it was stopped
  const det = h('sav-details.bset', { open: open || null },
    h('div.ssum', { slot: 'summary' },
      h('span.sdate', longDate(b.at), going || endAt ? h('span.send', ' – ', going ? t(going === 'paused' ? 'set_paused' : 'set_going') : dayKey(new Date(endAt * 1000)) === dayKey(new Date(b.at * 1000)) ? time(endAt) : shortDate(endAt)) : null),
      h('span.smeta', holds ? h('small.muted', holds) : null,
        b.ended ? h('sav-tag', { size: 'sm', variant: 'warning', title: t('end_tip') }, t('end_' + b.ended.why)) : null, state,
        b.files ? h('sav-tag', { size: 'sm', variant: b.files.kind === 'inc' ? 'neutral' : 'primary', pill: true }, b.files.kind === 'inc' ? t('inc') : t('full')) : null)),
    rows);
  det.addEventListener('sav-show', () => { setOpen[b.stamp] = true; });
  det.addEventListener('sav-hide', () => { setOpen[b.stamp] = false; });
  return det;
}

// ---------------------------------------------------------------- the job (check, restore)

async function startVerify(files) {
  try {
    const r = await api('verify.start', { files });
    takeJob(r.job);
  } catch (e) {
    toast(e.code === 'busy' ? t('job_busy') : t('error', { e: e.message }), 'danger');
  }
}

function takeJob(job) {
  if (job.token) {
    jobToken = job.token;
    sessionStorage.setItem('so-backup-job', jobToken);
  }
  data.job = job;
  pace = null;
  draw();
  runJob();
}

let jobError = null;
async function runJob() {
  if (looping) return;
  looping = true;
  jobError = null;
  pace ||= eta({ windowMs: 120000, minMs: 8000 });
  try {
    while (true) {
      const r = await api('job.step', {});
      if (r.job) data.job = r.job;
      if (data.job) pace.add(data.job.done || 0);
      drawJob();
      if (!data.job || data.job.over) break;
      if (r.busy) await sleep(3000);
    }
  } catch (e) {
    jobError = e.message;
    drawJob();
  } finally {
    looping = false;
  }
  if (!jobError) {
    const j = data.job;
    if (j?.over) {
      const v = jobVars(j);
      if (j.ok) toast(t(j.kind === 'verify' ? (j.files?.length === 1 ? 'job_verify_ok_1' : 'job_verify_ok') : j.what === 'db' ? 'job_db_ok' : 'job_files_ok', v), 'success');
      else if (j.error === 'stopped') toast(t('job_stopped'), 'warning');
      else if (j.error) toast(t('job_failed', { e: say(j.error) }), 'danger');
      else if (v.badN) toast(t(v.badN === 1 ? 'job_verify_bad_1' : 'job_verify_bad', { n: v.bad, all: v.all }), 'danger');
    }
    refresh();
  }
}

function drawJob() {
  const old = app.querySelector('.job');
  const card = jobCard(data.job);
  if (old && card) old.replaceWith(card);
  else if (card) draw();
  else if (old) old.remove();
}

function jobVars(j) {
  const r = j.result || {};
  const bad = Array.isArray(r) ? r.filter((x) => !x.ok).length : 0;
  return { n: num(Array.isArray(r) ? r.length : r.files ?? r.statements), all: num(j.files?.length), bad: num(bad), badN: bad, b: size(r.bytes), fine: num(r.fine), tb: num(r.tables), db: j.db, f: j.safety_file };
}

function jobCard(j) {
  if (!j || (j.over && dismissed === j.id)) return null;
  const title = j.kind === 'verify' ? t('job_verify') : j.what === 'db' ? t('job_restore_db', { db: j.db }) : t('job_restore_files', { d: shortDate(stampTime(j.stamp)) });
  const card = h('sav-card.job', {}, h('h2', title));
  if (!j.over) {
    const pct = j.total ? Math.round((Math.min(j.done || 0, j.total) / j.total) * 100) : 0;
    const left = pace && j.total ? pace.left(j.total - (j.done || 0)) : null;
    card.append(h('sav-progress-bar', { value: pct, indeterminate: j.phase === 'safety' || !j.total || null }),
      h('p.muted', j.phase === 'safety' ? t('job_safety') : [j.label || '', j.total ? `${size(j.done)} / ${size(j.total)}` : '', left != null ? t('going_left', { t: duration(left) }) : ''].filter(Boolean).join(' · ')));
    if (jobError) card.append(h('sav-alert', { variant: 'danger', open: true }, t('error', { e: jobError })));
    else card.append(h('p.muted', t('job_keep_open')));
    card.append(h('div.btns', jobError ? h('sav-button', { size: 'sm', variant: 'primary', onclick: runJob }, t('job_resume')) : null,
      h('sav-button', { size: 'sm', appearance: 'outline', variant: 'danger', onclick: stopJob }, t('job_stop'))));
    return card;
  }
  const v = jobVars(j);
  if (!j.ok && j.error) card.append(h('sav-alert', { variant: j.error === 'stopped' ? 'warning' : 'danger', open: true }, j.error === 'stopped' ? t('job_stopped') : t('job_failed', { e: say(j.error) })));
  if (j.kind === 'verify') {
    const r = Array.isArray(j.result) ? j.result : [];
    if (v.badN === 0 && j.ok) card.append(h('sav-alert', { variant: 'success', open: true }, r.length === 1 ? t('job_verify_ok_1') : t('job_verify_ok', v)));
    else if (v.badN) card.append(h('sav-alert', { variant: 'danger', open: true }, t(v.badN === 1 ? 'job_verify_bad_1' : 'job_verify_bad', { n: v.bad, all: v.all })), h('ul.bads', r.filter((x) => !x.ok).map((x) => h('li', h('b', x.file), ' — ', say(x.error)))));
  } else if (j.ok && j.what === 'db') {
    card.append(h('sav-alert', { variant: 'success', open: true }, t('job_db_ok', v)));
    if (j.safety_file) card.append(h('p.muted', t('job_safety_file', v)));
  } else if (j.ok) {
    card.append(h('sav-alert', { variant: 'success', open: true }, t('job_files_ok', v)));
    const r = j.result || {};
    if (r.missing) card.append(h('p', t('job_files_missing', { n: num(r.missing) })), h('ul.bads', (r.missing_names || []).map((n) => h('li', h('code', n)))));
  }
  if (!j.ok && j.maint_set && data.maintenance?.on) card.append(h('p.muted', t('job_maint_left')));
  card.append(h('div.btns', h('sav-button', { size: 'sm', appearance: 'outline', onclick: () => { dismissed = j.id; sessionStorage.setItem('so-backup-dismissed', j.id); drawJob(); } }, t('job_close'))));
  return card;
}

async function stopJob() {
  try {
    const r = await api('job.cancel', {});
    if (r.job) data.job = r.job;
  } catch (e) {
    toast(t('error', { e: e.message }), 'danger');
  }
  refresh();
}

const stampTime = (st) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})-(\d{2})(\d{2})$/.exec(st || '');
  const b = data.backups.find((x) => x.stamp === st);
  return b ? b.at : m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4] - 1, +m[5]) / 1000 : 0;
};

// ---------------------------------------------------------------- the restore dialog

function restoreDialog(b, { what, x }) {
  const d = data;
  const going = !!(d.state.db || d.state.files);
  const isDb = what === 'db';
  const day = new Intl.DateTimeFormat(IT ? 'it' : 'en', { ...TZ, day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(b.at * 1000));
  const safety = isDb ? h('sav-checkbox', { checked: true }, t('rd_safety')) : null;
  const maint = d.maintenance?.on ? null : h('sav-alert', { variant: 'warning', open: true }, h('span', { slot: 'icon', html: svg('construction', 20) }), t('rd_maint_auto'));
  const stopB = going ? h('sav-checkbox', {}, t('rd_stop_backup')) : null;
  const sure = h('sav-checkbox', {}, t('rd_sure'));
  const mode = isDb ? null : h('sav-radio-group', { label: t('rd_mode'), value: 'repair' },
    h('sav-radio', { value: 'repair' }, h('span.ropt', h('span', t('rd_repair')), h('small.muted', t('rd_repair_h')))),
    h('sav-radio', { value: 'all' }, h('span.ropt', h('span', t('rd_all')), h('small.muted', t('rd_all_h')))));
  let chainNote = null;
  if (!isDb) {
    const chain = d.backups.filter((y) => y.files && y.files.chain === x.chain && y.stamp <= b.stamp);
    if (chain.length > 1) chainNote = h('p.muted', t('rd_files_chain', { n: chain.length, d: shortDate(chain[chain.length - 1].at) }));
  }
  const go = h('sav-button', { slot: 'footer', variant: 'danger', icon: 'rotate-ccw', disabled: true }, t('rd_go'));
  const dlg = h('sav-dialog', { label: isDb ? t('rd_db_t', { db: x.db }) : t('rd_files_t', { d: shortDate(b.at) }) },
    h('div.rd',
      h('p', isDb ? t('rd_db_p', { d: day }) : t('rd_files_p')),
      isDb ? h('p.muted', t('rd_db_accounts')) : chainNote,
      mode, safety, maint, stopB, sure),
    h('sav-button', { slot: 'footer', appearance: 'outline', 'data-sav-close': true }, t('cancel')),
    go);
  const check = () => { go.disabled = !(sure.checked && (!stopB || stopB.checked)); };
  dlg.addEventListener('sav-change', check);
  dlg.addEventListener('change', check);
  dlg.addEventListener('sav-hide', () => dlg.remove());
  go.addEventListener('click', async () => {
    if (go.disabled) return;
    go.loading = true;
    const body = { confirm: 'restore', stamp: b.stamp, what, stop_backup: !!stopB?.checked };
    if (isDb) Object.assign(body, { db: x.db, safety: safety.checked });
    else body.mode = mode.value || 'repair';
    try {
      const r = await api('restore.start', body);
      dlg.open = false;
      takeJob(r.job);
    } catch (e) {
      go.loading = false;
      toast(e.code === 'busy' ? t('job_busy') : e.code === 'backup_running' ? t('backup_busy') : t('error', { e: e.message }), 'danger');
    }
  });
  document.body.append(dlg);
  requestAnimationFrame(() => { dlg.open = true; });
}

// ---------------------------------------------------------------- settings, history

function settingsCard(d) {
  const c = d.config;
  const rows = [
    [t('set_hours'), c.until == null ? t('set_hours_any', { a: hh(c.hour) }) : t('set_hours_v', { a: hh(c.hour), b: hh(c.until) })],
    [t('set_speed'), c.mbps > 0 ? `${num(c.mbps)} MB/s` : t('set_speed_none')],
    [t('set_db'), t('set_db_v', { n: c.keep })],
    [t('set_files'), c.files ? t('set_files_v', { n: c.full_days, k: c.full_keep }) : t('set_files_off')],
    [t('set_dir'), h('code', c.dir)],
  ];
  const m = d.maintenance || {};
  const restoring = d.job && !d.job.over && d.job.kind === 'restore';
  return h('sav-card.settings', {},
    h('h2', t('set_t')),
    h('dl', rows.map(([k, v]) => [h('dt', k), h('dd', v)])),
    h('p.muted', t('set_where')),
    h('p.muted', t('set_offsite')),
    h('h3', t('maint_t')),
    m.on && m.until ? h('p.muted', t('maint_until', { at: when(m.until) })) : null,
    m.on && restoring
      ? h('sav-button', { size: 'sm', appearance: 'outline', variant: 'danger', icon: 'construction', onclick: forceDialog }, t('maint_force_b'))
      : h('div.mact', m.on ? h('sav-button', { size: 'sm', appearance: 'outline', icon: 'clock', onclick: () => maintDialog(true) }, t('maint_change_b')) : null,
        h('sav-button', { size: 'sm', appearance: 'outline', icon: 'construction', onclick: () => (m.on ? setMaint(false) : maintDialog()) }, t(m.on ? 'maint_off_b' : 'maint_on_b'))));
}

function historyLine(e) {
  const k = { db: 'h_db', files: 'h_files', error: 'h_error', abandoned: 'h_abandoned', stopped: 'h_bk_stopped', paused: 'h_paused', resumed: 'h_resumed', discarded: 'h_discarded', verified: 'h_verified', restore_started: 'h_restore_started', maintenance_on: 'h_maint_on', maintenance_off: 'h_maint_off' }[e.what];
  const v = { n: num(e.made?.length ?? e.files), t: duration(e.seconds || 0), kind: t(e.kind === 'inc' ? 'inc' : 'full'), b: size(e.bytes), e: say(e.error), bad: num(e.bad), db: e.db, d: e.stamp ? shortDate(stampTime(e.stamp)) : '' };
  if (e.what === 'files') v.n = num(e.files);
  let text;
  if (e.what === 'verified' && e.files === 1) text = t('h_verified_1', { ok: t(e.bad ? 'h_bad' : 'h_ok') });
  else if (e.what === 'maintenance_on' && e.until) text = t('h_maint_until', { at: when(e.until) });
  else if (e.what === 'maintenance_off' && e.forced) text = t('h_maint_forced');
  else if (e.what === 'maintenance_changed') text = e.until ? t('h_maint_changed', { at: when(e.until) }) : t('h_maint_changed_none');
  else if (k) text = t(k, v);
  else if (e.what === 'restored') text = e.what === 'restored' && e.db ? t('h_restored_db', v) : t('h_restored_files', { ...v, n: num(e.files) });
  else if (/_failed$/.test(e.what)) text = t('h_failed', { k: e.what.replace(/_failed$/, ''), e: say(e.error) });
  else if (/_stopped$/.test(e.what)) text = t('h_stopped', { k: e.what.replace(/_stopped$/, '') });
  else text = e.what;
  return h('li', h('time', when(e.at)), h('span', text, e.by ? h('small.muted', ' · ' + (e.by === 'auto' ? t('by_auto') : t('by', { w: e.by }))) : null));
}

function historyCard(d) {
  return h('sav-card.history', {}, h('h2', t('hist_t')),
    d.history.length ? h('ul', d.history.map(historyLine)) : h('p.muted', t('hist_none')));
}

// ---------------------------------------------------------------- start

customElements.whenDefined('sav-button').then(() => {
  for (const [k, v] of Object.entries(ICONS)) window.Sav?.registerIcon?.(k, v);
  refresh();
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && !looping && !busy) refresh(); });
