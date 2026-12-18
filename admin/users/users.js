/**
 * SavOffice admin portal: the accounts of the suite (see index.php). Asks /savdrive/api/users.php, which answers only to
 * the masters. One page: the counts, the filters, the list; an account opens in a window with what it has and what can be
 * done to it (space, access to SavDrive, sessions, block, delete); at the bottom what the masters did.
 */
import { profile } from '/admin/header.js';
import { signInForm, backFromSavAccount } from '/admin/signin.js';

const IT = document.documentElement.lang === 'it';
const main = document.getElementById('main');
const app = document.getElementById('app');
const API = main.dataset.api;

// ---------------------------------------------------------------- words

const S = {
  signin_t: ['Sign in as an administrator', 'Accedi come amministratore'],
  signin_p: ['The accounts are managed by the administrators of SavOffice (the master_emails of SavDrive). Sign in with your SavOffice account: it works during the maintenance too.', 'Gli account li gestiscono gli amministratori di SavOffice (i master_emails di SavDrive). Accedi con il tuo account di SavOffice: funziona anche durante la manutenzione.'],
  forbidden_t: ['This account is not an administrator', 'Questo account non è un amministratore'],
  forbidden_p: ['Sign in with an account listed in master_emails of SavDrive.', 'Accedi con un account elencato in master_emails di SavDrive.'],
  switch: ['Use another account', 'Usa un altro account'],
  noinstall: ['SavDrive is not configured on this server.', 'SavDrive non è configurato su questo server.'],
  error: ['Something went wrong: {e}', 'Qualcosa è andato storto: {e}'],
  retry: ['Try again', 'Riprova'],
  cancel: ['Cancel', 'Annulla'],
  close: ['Close', 'Chiudi'],
  save: ['Save', 'Salva'],
  // counts
  st_total: ['Accounts', 'Account'],
  st_verified: ['{n} with the address confirmed', '{n} con l’indirizzo confermato'],
  st_new: ['New in 30 days', 'Nuovi in 30 giorni'],
  st_active: ['Active in 30 days', 'Attivi in 30 giorni'],
  st_online: ['{n} online now', '{n} online adesso'],
  st_blocked: ['Blocked', 'Bloccati'],
  st_waiting: ['{n} waiting for SavDrive', '{n} in attesa di SavDrive'],
  // filters
  search: ['Search name or email', 'Cerca nome o email'],
  f_show: ['Show', 'Mostra'],
  f_all: ['Every account', 'Tutti gli account'],
  f_new: ['New in 30 days', 'Nuovi in 30 giorni'],
  f_unverified: ['Address not confirmed', 'Indirizzo non confermato'],
  f_blocked: ['Blocked', 'Bloccati'],
  f_waiting: ['Waiting for SavDrive', 'In attesa di SavDrive'],
  f_masters: ['Administrators', 'Amministratori'],
  f_sort: ['Order', 'Ordine'],
  o_new: ['Newest first', 'Più recenti'],
  o_seen: ['Last activity', 'Ultima attività'],
  o_name: ['Name', 'Nome'],
  o_space: ['Space used', 'Spazio usato'],
  n_users: ['{n} accounts', '{n} account'],
  n_user: ['1 account', '1 account'],
  none: ['No account matches.', 'Nessun account corrisponde.'],
  more: ['Show {n} more', 'Mostra altri {n}'],
  capped: ['Only the newest 1,000 are listed: search to find the others.', 'Sono elencati solo i 1.000 più recenti: cerca per trovare gli altri.'],
  // badges
  b_me: ['You', 'Tu'],
  b_master: ['Administrator', 'Amministratore'],
  b_unverified: ['Not confirmed', 'Non confermato'],
  b_blocked: ['Blocked', 'Bloccato'],
  b_disabled: ['Disabled', 'Disattivato'],
  b_waiting: ['Waiting for SavDrive', 'In attesa di SavDrive'],
  // the row
  of: ['{a} of {b}', '{a} di {b}'],
  unlimited: ['unlimited', 'illimitato'],
  of_unl: ['{a} · unlimited space', '{a} · spazio illimitato'],
  seen: ['Active {w}', 'Attivo {w}'],
  never_seen: ['Never signed in', 'Mai entrato'],
  open: ['Details', 'Dettagli'],
  actions: ['Actions', 'Azioni'],
  // the window of an account
  d_created: ['Account made', 'Account creato'],
  d_login: ['Last sign-in', 'Ultimo accesso'],
  d_seen: ['Last activity', 'Ultima attività'],
  d_sessions: ['Open sessions', 'Sessioni aperte'],
  d_methods: ['Signs in with', 'Accede con'],
  d_lang: ['Language', 'Lingua'],
  d_email: ['Address', 'Indirizzo'],
  confirmed: ['confirmed', 'confermato'],
  not_confirmed: ['not confirmed', 'non confermato'],
  m_password: ['password', 'password'],
  m_none: ['nothing yet', 'ancora niente'],
  never: ['never', 'mai'],
  space_t: ['Space', 'Spazio'],
  space_p: ['One space for the whole suite: what every app keeps for the account counts in it.', 'Uno spazio solo per tutta la suite: conta ciò che ogni app conserva per l’account.'],
  space_none: ['Nothing kept yet.', 'Ancora niente di salvato.'],
  files_n: ['{n} files in SavDrive', '{n} file in SavDrive'],
  q_label: ['Space of the account', 'Spazio dell’account'],
  q_default: ['The default one ({s})', 'Quello predefinito ({s})'],
  q_own: ['Its own', 'Uno suo'],
  q_unlimited: ['Unlimited', 'Illimitato'],
  q_size: ['Space', 'Spazio'],
  q_saved: ['The space is saved.', 'Lo spazio è salvato.'],
  q_add: ['Add', 'Aggiungi'],
  q_add_h: ['Each button adds to the space in the field: then save.', 'Ogni pulsante aggiunge allo spazio nel campo: poi salva.'],
  unit: ['Unit', 'Unità'],
  v_t: ['Vault', 'Vault'],
  v_line: ['{a} of {b}', '{a} di {b}'],
  v_line_whole: ['{a} · as much as the whole space', '{a} · quanto tutto lo spazio'],
  v_label: ['Most the Vault can keep', 'Massimo nel Vault'],
  v_share: ['The share of everybody: {p}% of its space ({s})', 'La parte di tutti: il {p}% del suo spazio ({s})'],
  v_share_unl: ['The share of everybody: {p}% of its space (unlimited)', 'La parte di tutti: il {p}% del suo spazio (illimitato)'],
  v_own: ['A limit of its own', 'Un limite suo'],
  v_whole: ['As much as the whole space', 'Quanto tutto lo spazio'],
  v_size: ['Limit', 'Limite'],
  v_saved: ['The limit of the Vault is saved.', 'Il limite del Vault è salvato.'],
  v_p: ['The Vault is encrypted in the browser: what it keeps counts in the space too, and it never goes beyond the space.', 'Il Vault è cifrato nel browser: ciò che contiene conta anche nello spazio, e non va mai oltre lo spazio.'],
  // the settings of SavDrive for everybody
  set_t: ['Settings of SavDrive', 'Impostazioni di SavDrive'],
  set_p: ['For every account without a choice of its own.', 'Per ogni account senza una scelta sua.'],
  set_space: ['Default space', 'Spazio predefinito'],
  set_space_h: ['The space of the whole suite of every account without one of its own.', 'Lo spazio di tutta la suite di ogni account senza uno spazio suo.'],
  set_vault: ['Share of the space for the Vault (%)', 'Parte dello spazio per il Vault (%)'],
  set_vault_h: ['The Vault of each account without a limit of its own keeps at most this share of its space (100% = all of it).', 'Il Vault di ogni account senza un limite suo contiene al massimo questa parte del suo spazio (100% = tutto).'],
  set_up: ['Files uploaded or downloaded at the same time', 'File caricati o scaricati contemporaneamente'],
  set_up_h: ['From 1 to 10, in SavDrive and SavPhotos. More can be faster, but they ask more of the server.', 'Da 1 a 10, in SavDrive e SavPhotos. Di più può essere più veloce, ma chiede di più al server.'],
  set_active: ['New accounts can use SavDrive and SavPhotos at once', 'I nuovi account possono usare subito SavDrive e SavPhotos'],
  set_active_h: ['Off: they wait until an administrator activates them here.', 'Spento: aspettano che un amministratore li attivi da qui.'],
  set_saved: ['The settings are saved.', 'Le impostazioni sono salvate.'],
  set_bad_pc: ['Write a share from 1 to 100.', 'Scrivi una parte da 1 a 100.'],
  set_bad_up: ['Write a number from 1 to 10.', 'Scrivi un numero da 1 a 10.'],
  set_given: ['Space given in all: {g}', 'Spazio assegnato in tutto: {g}'],
  set_unl: ['{n} with unlimited space', '{n} con spazio illimitato'],
  set_stored: ['Kept now: {s}', 'Occupato ora: {s}'],
  set_free: ['{f} free on the disk', '{f} liberi sul disco'],
  q_bad: ['Write a space between 1 MB and 10 TB.', 'Scrivi uno spazio tra 1 MB e 10 TB.'],
  drive_t: ['SavDrive and SavPhotos', 'SavDrive e SavPhotos'],
  drive_on: ['It can use SavDrive and SavPhotos', 'Può usare SavDrive e SavPhotos'],
  drive_unset: ['It has not opened SavDrive yet: at its first visit it gets the setting for new accounts.', 'Non ha ancora aperto SavDrive: alla prima visita vale l’impostazione per i nuovi account.'],
  drive_master: ['An administrator can always use them.', 'Un amministratore può sempre usarli.'],
  drive_done_on: ['Activated: the account was told by email.', 'Attivato: l’account è stato avvisato via email.'],
  drive_done_off: ['Deactivated: it was signed out everywhere.', 'Disattivato: è stato disconnesso ovunque.'],
  blocked_p: ['Blocked {d}: {r}.', 'Bloccato {d}: {r}.'],
  disabled_p: ['Disabled by an app of the suite: it cannot sign in.', 'Disattivato da un’app della suite: non può accedere.'],
  acts_t: ['Actions', 'Azioni'],
  a_signout: ['Sign out everywhere', 'Disconnetti ovunque'],
  a_signout_done: ['Signed out: {n} sessions ended.', 'Disconnesso: {n} sessioni chiuse.'],
  a_two: ['Turn off two-step verification', 'Disattiva la verifica in due passaggi'],
  two_t: ['Turn off two-step verification of {n}?', 'Disattivare la verifica in due passaggi di {n}?'],
  two_p: ['Email and password will be enough to sign in. Do it only for who lost the phone, the passkeys and the recovery codes, and only once you are sure of who is asking: the same request could come from somebody who stole the password.', 'Per entrare basteranno email e password. Fallo solo per chi ha perso telefono, passkey e codici di recupero, e solo se sei sicuro di chi te lo chiede: la stessa richiesta potrebbe arrivare da chi ha rubato la password.'],
  two_done: ['Two-step verification is off.', 'Verifica in due passaggi disattivata.'],
  m_two: ['two-step verification', 'verifica in due passaggi'],
  a_verify: ['Mark the address as confirmed', 'Segna l’indirizzo come confermato'],
  a_verify_done: ['The address counts as confirmed.', 'L’indirizzo risulta confermato.'],
  a_resend: ['Send the confirmation email again', 'Invia di nuovo l’email di conferma'],
  a_resend_done: ['Sent to {e}: the new link works for 48 hours, the old one no longer.', 'Inviata a {e}: il nuovo link vale 48 ore, quello vecchio non più.'],
  resend_p: ['The address is not confirmed yet: send a new link, or confirm it by hand if you know it is right.', 'L’indirizzo non è ancora confermato: invia un nuovo link, oppure confermalo a mano se sai che è giusto.'],
  a_block: ['Block', 'Blocca'],
  a_unblock: ['Unblock', 'Sblocca'],
  a_unblock_done: ['The account can sign in again.', 'L’account può di nuovo accedere.'],
  a_delete: ['Delete the account', 'Elimina l’account'],
  a_copy: ['Copy the address', 'Copia l’indirizzo'],
  copied: ['Copied.', 'Copiato.'],
  no_master: ['An administrator cannot be blocked or deleted here: take it out of master_emails first.', 'Un amministratore non si può bloccare né eliminare da qui: prima toglilo da master_emails.'],
  its_history: ['What the administrators did', 'Cosa hanno fatto gli amministratori'],
  // block
  bk_t: ['Block {n}?', 'Bloccare {n}?'],
  bk_p: ['The account is signed out everywhere and can no longer use any app of SavOffice. What it has stays where it is; you can unblock it whenever you want.', 'L’account viene disconnesso ovunque e non può più usare nessuna app di SavOffice. Ciò che ha resta dov’è; puoi sbloccarlo quando vuoi.'],
  bk_reason: ['Why', 'Motivo'],
  bk_note: ['Note for the administrators (optional)', 'Nota per gli amministratori (facoltativa)'],
  bk_go: ['Block', 'Blocca'],
  bk_done: ['The account is blocked.', 'L’account è bloccato.'],
  r_spam: ['spam', 'spam'],
  r_phishing: ['phishing', 'phishing'],
  r_abuse: ['abuse', 'abuso'],
  r_illegal: ['illegal content', 'contenuti illegali'],
  r_copyright: ['copyright', 'diritto d’autore'],
  r_csam: ['child sexual abuse material', 'materiale pedopornografico'],
  r_other: ['other', 'altro'],
  // delete
  del_t: ['Delete {n}?', 'Eliminare {n}?'],
  del_p: ['The account and everything it has in the apps of SavOffice are deleted for ever: its files, documents, calendars, contacts… It cannot be undone.', 'L’account e tutto ciò che ha nelle app di SavOffice vengono eliminati per sempre: file, documenti, calendari, contatti… Non si può annullare.'],
  del_type: ['To confirm, type its address: {e}', 'Per confermare, scrivi il suo indirizzo: {e}'],
  del_go: ['Delete for ever', 'Elimina per sempre'],
  del_done: ['The account is deleted.', 'L’account è eliminato.'],
  // history
  hist_t: ['History', 'Cronologia'],
  hist_none: ['Nothing yet.', 'Ancora niente.'],
  h_block: ['{t} blocked ({n})', '{t} bloccato ({n})'],
  h_unblock: ['{t} unblocked', '{t} sbloccato'],
  h_user_signout: ['{t} signed out everywhere', '{t} disconnesso ovunque'],
  h_user_twostep: ['{t}: two-step verification turned off', '{t}: verifica in due passaggi disattivata'],
  h_user_verify: ['{t}: address marked as confirmed', '{t}: indirizzo segnato come confermato'],
  h_user_resend: ['{t}: confirmation email sent again', '{t}: email di conferma inviata di nuovo'],
  h_user_quota: ['{t}: space set to {n}', '{t}: spazio impostato a {n}'],
  h_user_vault: ['{t}: Vault limit set to {n}', '{t}: limite del Vault impostato a {n}'],
  h_drive_settings: ['Settings of SavDrive changed: {n}', 'Impostazioni di SavDrive cambiate: {n}'],
  hs_space: ['default space {v}', 'spazio predefinito {v}'],
  hs_vault: ['Vault {v}%', 'Vault {v}%'],
  hs_uploads: ['{v} uploads at once', '{v} caricamenti insieme'],
  hs_active_1: ['new accounts active at once', 'nuovi account attivi subito'],
  hs_active_0: ['new accounts wait for an administrator', 'nuovi account in attesa di un amministratore'],
  v_share_w: ['the share of everybody', 'la parte di tutti'],
  h_user_activate: ['{t}: SavDrive activated', '{t}: SavDrive attivato'],
  h_user_deactivate: ['{t}: SavDrive deactivated', '{t}: SavDrive disattivato'],
  h_user_delete: ['{t} deleted', '{t} eliminato'],
  q_default_w: ['the default one', 'quello predefinito'],
  by: ['by {w}', 'da {w}'],
  // errors
  e_forbidden: ['Not allowed on this account.', 'Non consentito su questo account.'],
  e_not_found: ['This account no longer exists.', 'Questo account non esiste più.'],
  e_confirm: ['The address typed is not the one of the account.', 'L’indirizzo scritto non è quello dell’account.'],
  e_bad_quota: ['Write a space between 1 MB and 10 TB.', 'Scrivi uno spazio tra 1 MB e 10 TB.'],
  e_bad_percent: ['Write a share from 1 to 100.', 'Scrivi una parte da 1 a 100.'],
  e_bad_parallel: ['Write a number from 1 to 10.', 'Scrivi un numero da 1 a 10.'],
  e_csrf: ['The session changed: reload the page.', 'La sessione è cambiata: ricarica la pagina.'],
  e_no_mail: ['Email is not set up on this server: confirm the address by hand.', 'L’email non è configurata su questo server: conferma l’indirizzo a mano.'],
  e_too_soon: ['An email was sent less than 2 minutes ago: wait a little before sending another.', 'Un’email è partita meno di 2 minuti fa: aspetta un poco prima di inviarne un’altra.'],
  e_verified: ['The address is already confirmed.', 'L’indirizzo è già confermato.'],
};
const t = (k, v = {}) => String(S[k]?.[IT ? 1 : 0] ?? k).replace(/\{(\w+)\}/g, (_, x) => (v[x] ?? ''));
const errText = (e) => (S['e_' + e.code] ? t('e_' + e.code) : t('error', { e: e.message }));

/** The names of the apps of the suite, for the space of each. */
const APPS = { savauthenticator: 'SavAuthenticator', savbooks: 'SavBooks', savcalendar: 'SavCalendar', savcompresser: 'SavCompresser', savcontacts: 'SavContacts', savconverter: 'SavConverter', savdiagrams: 'SavDiagrams', savdiary: 'SavDiary',
  savdocuments: 'SavDocuments', savdrive: 'SavDrive', savforms: 'SavForms', savmail: 'SavMail', savnewsletters: 'SavNewsletters', savnotes: 'SavNotes', savpdfs: 'SavPdfs', savphotos: 'SavPhotos',
  savpodcasts: 'SavPodcasts', savpresentations: 'SavPresentations', savreads: 'SavReads', savschedules: 'SavSchedules', savsplits: 'SavSplits', savspreadsheets: 'SavSpreadsheets', savtasks: 'SavTasks', savwhiteboard: 'SavWhiteboard' };

// ---------------------------------------------------------------- icons (Lucide, ISC licence), not in SavComponents

const ICONS = {
  ban: '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
  'mail-check': '<path d="M22 13V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v12c0 1.1.9 2 2 2h8"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/><path d="m16 19 2 2 4-4"/>',
  'user-check': '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><polyline points="16 11 18 13 22 9"/>',
};
const ic = (name, size = 16, slot) => {
  if (!ICONS[name]) return h('sav-icon', { name, slot });
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  for (const [k, v] of Object.entries({ width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) s.setAttribute(k, v);
  if (slot) s.setAttribute('slot', slot);
  s.innerHTML = ICONS[name];
  return s;
};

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
const toast = (msg, variant = 'neutral') => window.Sav?.toast?.(msg, { variant, duration: variant === 'danger' ? 8000 : 4000, closable: true });
const num = (n) => new Intl.NumberFormat(IT ? 'it' : 'en').format(n || 0);
function size(b) {
  b = Number(b) || 0;
  const u = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  while (b >= 1024 && i < u.length - 1) { b /= 1024; i++; }
  return new Intl.NumberFormat(IT ? 'it' : 'en', { maximumFractionDigits: i && b < 10 ? 1 : 0 }).format(b) + ' ' + u[i];
}
const longDate = (sec) => new Intl.DateTimeFormat(IT ? 'it' : 'en', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(sec * 1000));
const shortDate = (sec) => new Intl.DateTimeFormat(IT ? 'it' : 'en', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(sec * 1000));
/** "3 hours ago", "yesterday"… */
function ago(sec) {
  if (!sec) return t('never');
  const rtf = new Intl.RelativeTimeFormat(IT ? 'it' : 'en', { numeric: 'auto' });
  const d = sec - Date.now() / 1000;
  const a = Math.abs(d);
  if (a < 60) return rtf.format(0, 'minute');
  if (a < 3600) return rtf.format(Math.round(d / 60), 'minute');
  if (a < 86400) return rtf.format(Math.round(d / 3600), 'hour');
  if (a < 86400 * 30) return rtf.format(Math.round(d / 86400), 'day');
  if (a < 86400 * 365) return rtf.format(Math.round(d / (86400 * 30)), 'month');
  return rtf.format(Math.round(d / (86400 * 365)), 'year');
}
/** The colour of the avatar, from the name: the same as in the apps and in header.js. */
const hue = (n) => [...(n || '')].reduce((a, c) => (a * 31 + c.codePointAt(0)) % 360, 7);
function avatar(u, px = 38) {
  const name = u.name || u.email;
  const av = h('sav-avatar', { label: name, 'auto-text': true, style: `--size:${px}px;--sav-avatar-size:${px}px;background:hsl(${hue(name)} 48% 38%);--text-color:#fff;border-radius:50%;flex:none` });
  if (u.picture) { const im = new Image(); im.onload = () => av.setAttribute('image', u.picture); im.src = u.picture; }
  return av;
}
/** el.replaceChildren(), leaving out what is not there (null: a part the account does not have). */
const fill = (el, ...kids) => el.replaceChildren(...kids.flat().filter((k) => k != null && k !== false));
const lastSeen = (u) => Math.max(u.seen || 0, u.login || 0) || null;

// ---------------------------------------------------------------- the API

let csrf = '';
async function api(r, body, query = '') {
  const post = body !== undefined;
  const res = await fetch(`${API}?r=${encodeURIComponent(r)}${query}`, { method: post ? 'POST' : 'GET', credentials: 'same-origin', cache: 'no-store',
    headers: post ? { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf } : {}, body: post ? JSON.stringify(body) : undefined });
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
const f = { q: '', show: 'all', sort: 'new' };
let shown = 50;
let detail = null; // the window of an account, while open: { id, dlg, body }

/** Signing out with the API of the backups: it passes also while SavOffice is in maintenance. */
async function logoutCall() {
  await fetch('/savdrive/api/backups.php?r=logout', { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf }, body: '{}' });
}

let loading = null;
function refresh() {
  if (!loading) loading = load().finally(() => { loading = null; });
  return loading;
}

async function load() {
  try {
    data = await api('list');
    csrf = data.csrf || csrf;
    profile({ email: data.me, name: data.name, picture: data.picture }, async () => { await logoutCall(); location.reload(); });
    draw();
    if (detail) { const u = data.users.find((x) => x.id === detail.id); if (u) fillDetail(u); else detail.dlg.open = false; }
  } catch (e) {
    if (e.status === 403 && e.data?.me) { csrf = e.data.csrf || csrf; profile({ email: e.data.me }, async () => { await logoutCall(); location.reload(); }); }
    else if (e.status === 401) profile(null);
    drawError(e);
  }
}

function drawError(e) {
  if (e.status === 401 || e.status === 403) {
    const no = e.status === 403;
    app.replaceChildren(h('sav-card.gate', {}, h('div.gin',
      h('h2', t(no ? 'forbidden_t' : 'signin_t')),
      h('p', t(no ? 'forbidden_p' : 'signin_p')),
      no ? h('div.gact', h('sav-button', { variant: 'primary', icon: 'log-out', onclick: async () => { await logoutCall(); location.reload(); } }, t('switch'))) : signInForm({ onDone: refresh, page: 'admin_users' }))));
    return;
  }
  app.replaceChildren(h('sav-alert', { variant: 'danger', open: true }, e.code === 'not_installed' ? t('noinstall') : t('error', { e: e.message }),
    h('div.mact', h('sav-button', { size: 'sm', appearance: 'outline', onclick: refresh }, t('retry')))));
}

/** A sav-select with these options ([value, label]). */
function select(label, options, value, onchange) {
  const el = h('sav-select', { label, value }, options.map(([v, l]) => h('option', { value: v }, l)));
  el.addEventListener('change', () => onchange(el.value));
  return el;
}

let listBox = null;
let countEl = null;

function draw() {
  const s = data.stats;
  const stats = h('div.stats',
    h('sav-stat', { label: t('st_total'), value: num(s.total), caption: t('st_verified', { n: num(s.verified) }), icon: 'users' }),
    h('sav-stat', { label: t('st_new'), value: num(s.new), icon: 'user-plus' }),
    h('sav-stat', { label: t('st_active'), value: num(s.active), caption: t('st_online', { n: num(s.online) }), icon: 'activity' }),
    h('sav-stat', { label: t('st_blocked'), value: num(s.blocked), caption: s.waiting ? t('st_waiting', { n: num(s.waiting) }) : '', icon: 'lock' }));

  // the filters stay as they are when the page draws again (an action, a refresh): only the list changes
  if (!listBox) {
    const q = h('sav-input', { type: 'search', label: t('search'), value: f.q, clearable: true }, h('sav-icon', { slot: 'prefix', name: 'search' }));
    let timer = null;
    q.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { f.q = (q.value || '').trim().toLowerCase(); shown = 50; drawList(); }, 150); });
    const show = select(t('f_show'), [['all', t('f_all')], ['new', t('f_new')], ['unverified', t('f_unverified')], ['blocked', t('f_blocked')], ['waiting', t('f_waiting')], ['masters', t('f_masters')]], f.show, (v) => { f.show = v; shown = 50; drawList(); });
    const sort = select(t('f_sort'), [['new', t('o_new')], ['seen', t('o_seen')], ['name', t('o_name')], ['space', t('o_space')]], f.sort, (v) => { f.sort = v; drawList(); });
    draw.filters = h('div.ufilters', q, show, sort);
    listBox = h('div.ulist');
    countEl = h('span.muted');
  }
  fill(app, stats, draw.filters,
    h('section.set.users', h('header', h('h3', t('st_total')), countEl), listBox),
    data.more ? h('sav-alert', { variant: 'neutral', open: true }, t('capped')) : null,
    h('div.cols', settingsCard(), historyCard(data.audit)));
  drawList();
}

const ago30 = () => Date.now() / 1000 - 30 * 86400;
function matches(u) {
  if (f.q && !u.name.toLowerCase().includes(f.q) && !u.email.toLowerCase().includes(f.q)) return false;
  switch (f.show) {
    case 'new': return u.created >= ago30();
    case 'unverified': return !u.verified;
    case 'blocked': return u.status !== 'active';
    case 'waiting': return u.waiting;
    case 'masters': return u.master;
    default: return true;
  }
}
const SORTS = {
  new: (a, b) => (b.created || 0) - (a.created || 0) || b.id - a.id,
  seen: (a, b) => (lastSeen(b) || 0) - (lastSeen(a) || 0),
  name: (a, b) => (a.name || a.email).localeCompare(b.name || b.email, IT ? 'it' : 'en', { sensitivity: 'base' }),
  space: (a, b) => b.used - a.used,
};

function badges(u) {
  return [
    u.id === data.meId ? h('sav-badge', { size: 'sm', pill: true, variant: 'primary' }, t('b_me')) : null,
    u.master ? h('sav-badge', { size: 'sm', pill: true, variant: 'primary', appearance: 'soft' }, t('b_master')) : null,
    u.status === 'blocked' ? h('sav-badge', { size: 'sm', pill: true, variant: 'danger' }, t('b_blocked')) : null,
    u.status === 'disabled' ? h('sav-badge', { size: 'sm', pill: true, variant: 'danger', appearance: 'soft' }, t('b_disabled')) : null,
    !u.verified ? h('sav-badge', { size: 'sm', pill: true, variant: 'warning' }, t('b_unverified')) : null,
    u.waiting ? h('sav-badge', { size: 'sm', pill: true, variant: 'warning', appearance: 'soft' }, t('b_waiting')) : null,
  ];
}

function spaceLine(u) {
  const pc = u.unlimited || !u.quota ? 0 : Math.min(100, Math.round((u.used / u.quota) * 100));
  return h('div.uspace',
    h('small', u.unlimited ? t('of_unl', { a: size(u.used) }) : t('of', { a: size(u.used), b: size(u.quota) })),
    u.unlimited ? null : h('sav-progress-bar', { value: pc, variant: pc >= 90 ? 'danger' : pc >= 75 ? 'warning' : null, 'aria-label': `${pc}%` }));
}

function drawList() {
  const all = data.users.filter(matches).sort(SORTS[f.sort] || SORTS.new);
  countEl.textContent = all.length === 1 ? t('n_user') : t('n_users', { n: num(all.length) });
  if (!all.length) { listBox.replaceChildren(h('sav-empty-state', { icon: 'search', heading: t('none') })); return; }
  const rows = all.slice(0, shown).map((u) => {
    const seen = lastSeen(u);
    const row = h(`div.urow${u.status !== 'active' ? '.off' : ''}`, { role: 'button', tabindex: '0', 'aria-label': `${t('open')}: ${u.name || u.email}` },
      avatar(u),
      h('div.uwho', h('div.uname', h('b', u.name || u.email), badges(u)), h('small.muted', u.email)),
      spaceLine(u),
      h('small.useen.muted', { title: seen ? longDate(seen) : '' }, seen ? t('seen', { w: ago(seen) }) : t('never_seen')),
      menuFor(u));
    const open = (e) => { if (e.target.closest('sav-dropdown')) return; openDetail(u.id); };
    row.addEventListener('click', open);
    row.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === row) { e.preventDefault(); openDetail(u.id); } });
    return row;
  });
  const left = all.length - shown;
  fill(listBox, rows, left > 0 ? h('div.umore', h('sav-button', { appearance: 'outline', size: 'sm', onclick: () => { shown += 50; drawList(); } }, t('more', { n: num(Math.min(50, left)) }))) : null);
}

/** The menu of the actions of an account (the dots at the end of its row). */
function menuFor(u) {
  const protectedOne = u.master || u.id === data.meId;
  const item = (value, label, icon, extra = {}) => h('sav-menu-item', { value, ...extra }, ic(icon, 16, 'prefix'), label);
  const dd = h('sav-dropdown', { placement: 'bottom-end', 'sheet-on-mobile': true, label: t('actions') },
    h('sav-button', { slot: 'trigger', appearance: 'ghost', size: 'sm', label: t('actions') }, h('sav-icon', { name: 'more-horizontal' })),
    item('open', t('open'), 'user'),
    item('copy', t('a_copy'), 'copy'),
    h('sav-divider'),
    item('signout', t('a_signout'), 'log-out', { disabled: !u.sessions || null }),
    !u.verified && u.status === 'active' ? item('resend', t('a_resend'), 'send') : null,
    !u.verified ? item('verify', t('a_verify'), 'mail-check') : null,
    protectedOne ? null : [h('sav-divider'),
      u.status !== 'active' ? item('unblock', t('a_unblock'), 'unlock') : item('block', t('a_block'), 'ban', { variant: 'danger' }),
      item('delete', t('a_delete'), 'trash', { variant: 'danger' })]);
  dd.addEventListener('sav-select', (e) => act(u, e.detail?.value));
  return dd;
}

async function act(u, what) {
  switch (what) {
    case 'open': return openDetail(u.id);
    case 'copy': try { await navigator.clipboard.writeText(u.email); toast(t('copied'), 'success'); } catch { /* not allowed */ } return;
    case 'block': return blockDialog(u);
    case 'delete': return deleteDialog(u);
    case 'signout': return run('signout', { id: u.id }, (r) => t('a_signout_done', { n: num(r.ended) }));
    case 'verify': return run('verify', { id: u.id }, () => t('a_verify_done'));
    case 'resend': return run('resend', { id: u.id }, () => t('a_resend_done', { e: u.email }));
    case 'unblock': return run('unblock', { id: u.id }, () => t('a_unblock_done'));
  }
}

/** A change: the call, a toast, everything read again. */
async function run(r, body, said, btn) {
  if (btn) btn.loading = true;
  try {
    const res = await api(r, body);
    toast(typeof said === 'function' ? said(res) : said, 'success');
    await refresh();
    return res;
  } catch (e) {
    toast(errText(e), 'danger');
    if (e.code === 'not_found') refresh();
    return null;
  } finally {
    if (btn) btn.loading = false;
  }
}

// ---------------------------------------------------------------- the window of an account

function openDetail(id) {
  const u = data.users.find((x) => x.id === id);
  if (!u) return;
  const body = h('div.ud');
  const dlg = h('sav-dialog.udlg', { label: u.name || u.email }, body, h('sav-button', { slot: 'footer', appearance: 'outline', 'data-sav-close': true }, t('close')));
  dlg.addEventListener('sav-hide', (e) => { if (e.target !== dlg) return; dlg.remove(); if (detail?.dlg === dlg) detail = null; });
  detail = { id, dlg, body };
  fillDetail(u);
  document.body.append(dlg);
  requestAnimationFrame(() => { dlg.open = true; });
}

function fillDetail(u) {
  const { body, dlg } = detail;
  dlg.setAttribute('label', u.name || u.email);
  const protectedOne = u.master || u.id === data.meId;
  const methods = [u.password ? t('m_password') : null, u.savAccount ? 'SavAccount' : null, u.google ? 'Google' : null, u.twoStep ? t('m_two') : null].filter(Boolean);
  const dl = h('dl.udl',
    h('dt', t('d_email')), h('dd', u.email, ' · ', h('span', { class: u.verified ? 'ok' : 'warn' }, t(u.verified ? 'confirmed' : 'not_confirmed'))),
    h('dt', t('d_created')), h('dd', u.created ? longDate(u.created) : '—'),
    h('dt', t('d_login')), h('dd', u.login ? `${longDate(u.login)} (${ago(u.login)})` : t('never')),
    h('dt', t('d_seen')), h('dd', u.seen ? `${longDate(u.seen)} (${ago(u.seen)})` : t('never')),
    h('dt', t('d_sessions')), h('dd', num(u.sessions)),
    h('dt', t('d_methods')), h('dd', methods.length ? methods.join(', ') : t('m_none')),
    u.lang ? [h('dt', t('d_lang')), h('dd', u.lang === 'it' ? 'Italiano' : u.lang === 'en' ? 'English' : u.lang)] : null);

  const blockInfo = u.status === 'blocked'
    ? h('sav-alert', { variant: 'danger', open: true }, t('blocked_p', { d: u.blockedAt ? longDate(u.blockedAt) : '—', r: t('r_' + (u.reason || 'other')) }), u.note ? h('div.muted', u.note) : null)
    : u.status === 'disabled' ? h('sav-alert', { variant: 'danger', open: true }, t('disabled_p')) : null;

  // the space: by app, and the space of the account
  const parts = Object.entries(u.parts || {});
  const space = h('section.usec',
    h('h3', t('space_t')),
    spaceLine(u),
    parts.length ? h('ul.uparts', parts.map(([a, b]) => h('li', h('img', { src: `/${a}/icons/favicon.svg`, alt: '', width: 18, height: 18, loading: 'lazy' }), h('span', APPS[a] || a), h('small.muted', size(b))))) : h('p.muted', t('space_none')),
    u.files ? h('p.muted', t('files_n', { n: num(u.files) })) : null,
    quotaForm(u),
    h('p.muted', t('space_p')));

  // the Vault: what it keeps and the most it can keep
  const vault = h('section.usec',
    h('h3', t('v_t')),
    vaultLine(u),
    vaultForm(u),
    h('p.muted', t('v_p')));

  // SavDrive and SavPhotos open for the account, or not
  let drive = null;
  if (u.master) drive = h('section.usec', h('h3', t('drive_t')), h('p.muted', t('drive_master')));
  else {
    const sw = h('sav-switch', { checked: u.activated || null }, t('drive_on'));
    sw.addEventListener('change', async () => {
      sw.disabled = true;
      const on = sw.checked;
      const ok = await run('activate', { id: u.id, on }, () => t(on ? 'drive_done_on' : 'drive_done_off'));
      if (!ok) sw.checked = !on;
      sw.disabled = false;
    });
    drive = h('section.usec', h('h3', t('drive_t')), sw, !u.activated && !u.waiting ? h('p.muted', t('drive_unset')) : null);
  }

  const btn = (label, icon, onclick, extra = {}) => h('sav-button', { size: 'sm', appearance: 'outline', onclick, ...extra }, ic(icon, 16, 'prefix'), label);
  const acts = h('section.usec',
    h('h3', t('acts_t')),
    h('div.uacts',
      btn(t('a_signout'), 'log-out', (e) => run('signout', { id: u.id }, (r) => t('a_signout_done', { n: num(r.ended) }), e.currentTarget), { disabled: !u.sessions || null }),
      !u.verified && u.status === 'active' ? btn(t('a_resend'), 'send', (e) => run('resend', { id: u.id }, () => t('a_resend_done', { e: u.email }), e.currentTarget)) : null,
      !u.verified ? btn(t('a_verify'), 'mail-check', (e) => run('verify', { id: u.id }, () => t('a_verify_done'), e.currentTarget)) : null,
      u.twoStep && !protectedOne ? btn(t('a_two'), 'unlock', () => twoStepDialog(u)) : null,
      protectedOne ? null : u.status !== 'active'
        ? btn(t('a_unblock'), 'unlock', (e) => run('unblock', { id: u.id }, () => t('a_unblock_done'), e.currentTarget))
        : btn(t('a_block'), 'ban', () => blockDialog(u), { variant: 'danger' }),
      protectedOne ? null : btn(t('a_delete'), 'trash', () => deleteDialog(u), { variant: 'danger' })),
    !u.verified ? h('p.muted', t('resend_p')) : null,
    u.master ? h('p.muted', t('no_master')) : null);

  const mine = (data.audit || []).filter((a) => a.target.toLowerCase() === u.email.toLowerCase());
  const hist = mine.length ? h('section.usec', h('h3', t('its_history')), historyList(mine, false)) : null;

  fill(body,
    h('div.uhead', avatar(u, 56), h('div', h('div.uname', h('b', u.name || u.email), badges(u)), h('small.muted', u.email))),
    blockInfo, dl, space, vault, drive, acts, hist);
}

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

/** Buttons that add to the space of a field (+1 GB, +5 GB…); onAdd runs first (to choose "its own"). */
function increments(field, onAdd, steps = [[1, 'GB'], [5, 'GB'], [10, 'GB'], [50, 'GB'], [100, 'GB']]) {
  return h('div.uinc', { role: 'group', 'aria-label': t('q_add') }, steps.map(([n, k]) => h('sav-button', { size: 'sm', appearance: 'outline', onclick: () => {
    onAdd?.();
    const b = Number.isFinite(field.bytes) ? field.bytes : 0;
    field.bytes = Math.min(data.maxQuota, b + n * UNITS[k]);
  } }, `+${n} ${k}`)));
}

/** The space of the account: the default one, one of its own (with buttons to add to it), or unlimited. */
function quotaForm(u) {
  const mode = u.unlimited ? 'unlimited' : u.ownQuota ? 'own' : 'default';
  const radios = h('sav-radio-group', { label: t('q_label'), value: mode },
    h('sav-radio', { value: 'default' }, t('q_default', { s: size(data.defaultQuota) })),
    h('sav-radio', { value: 'own' }, t('q_own')),
    h('sav-radio', { value: 'unlimited' }, t('q_unlimited')));
  const field = sizeField(t('q_size'), u.unlimited ? data.defaultQuota : u.quota);
  const own = h('div.uown', field, increments(field, () => { radios.value = 'own'; sync(); }), h('small.muted', t('q_add_h')));
  const go = h('sav-button', { size: 'sm', variant: 'primary' }, t('save'));
  function sync() { own.hidden = radios.value !== 'own'; }
  radios.addEventListener('change', sync);
  sync();
  go.addEventListener('click', async () => {
    const m = radios.value;
    const body = { id: u.id };
    if (m === 'unlimited') body.unlimited = true;
    else if (m === 'own') {
      const bytes = field.bytes;
      if (!(bytes >= UNITS.MB && bytes <= data.maxQuota)) { toast(t('q_bad'), 'warning'); return; }
      body.quota = bytes;
    } else body.quota = null;
    await run('quota', body, () => t('q_saved'), go);
  });
  return h('div.uquota', radios, own, h('div', go));
}

/** What the Vault keeps, of the most it can keep. */
function vaultLine(u) {
  const pc = u.vaultUnlimited || !u.vaultQuota ? 0 : Math.min(100, Math.round((u.vaultUsed / u.vaultQuota) * 100));
  return h('div.uspace',
    h('small', u.vaultUnlimited ? t(u.vaultWhole ? 'v_line_whole' : 'of_unl', { a: size(u.vaultUsed) }) : t('v_line', { a: size(u.vaultUsed), b: size(u.vaultQuota) })),
    u.vaultUnlimited ? null : h('sav-progress-bar', { value: pc, variant: pc >= 90 ? 'danger' : pc >= 75 ? 'warning' : null, 'aria-label': `${pc}%` }));
}

/** The limit of the Vault: the share of everybody, one of its own (with buttons to add to it), or the whole space. */
function vaultForm(u) {
  const pcv = data.drive?.vaultPercent ?? 25;
  const share = u.unlimited ? null : Math.floor((u.quota * pcv) / 100);
  const mode = u.vaultWhole ? 'whole' : u.ownVault ? 'own' : 'share';
  const radios = h('sav-radio-group', { label: t('v_label'), value: mode },
    h('sav-radio', { value: 'share' }, share === null ? t('v_share_unl', { p: pcv }) : t('v_share', { p: pcv, s: size(share) })),
    h('sav-radio', { value: 'own' }, t('v_own')),
    h('sav-radio', { value: 'whole' }, t('v_whole')));
  const field = sizeField(t('v_size'), u.ownVault && !u.vaultWhole ? u.vaultQuota : share ?? data.defaultQuota);
  const own = h('div.uown', field, increments(field, () => { radios.value = 'own'; sync(); }, [[500, 'MB'], [1, 'GB'], [5, 'GB'], [10, 'GB'], [50, 'GB']]), h('small.muted', t('q_add_h')));
  const go = h('sav-button', { size: 'sm', variant: 'primary' }, t('save'));
  function sync() { own.hidden = radios.value !== 'own'; }
  radios.addEventListener('change', sync);
  sync();
  go.addEventListener('click', async () => {
    const m = radios.value;
    const body = { id: u.id };
    if (m === 'whole') body.whole = true;
    else if (m === 'own') {
      const bytes = field.bytes;
      if (!(bytes >= UNITS.MB && bytes <= data.maxQuota)) { toast(t('q_bad'), 'warning'); return; }
      body.quota = bytes;
    } else body.quota = null;
    await run('vault', body, () => t('v_saved'), go);
  });
  return h('div.uquota', radios, own, h('div', go));
}

/** The settings of SavDrive for everybody, and how the space of the server is used. */
function settingsCard() {
  const d = data.drive;
  if (!d) return null;
  const space = sizeField(t('set_space'), d.defaultQuota);
  const presets = h('div.uinc', [[500, 'MB'], [1, 'GB'], [2, 'GB'], [5, 'GB'], [10, 'GB'], [50, 'GB'], [100, 'GB']].map(([n, k]) => h('sav-button', { size: 'sm', appearance: 'outline', onclick: () => { space.bytes = n * UNITS[k]; } }, `${n} ${k}`)));
  const vpc = h('sav-number-input', { label: t('set_vault'), min: '1', max: '100', step: '1', value: String(d.vaultPercent) });
  const vpresets = h('div.uinc', [10, 25, 50, 75, 100].map((n) => h('sav-button', { size: 'sm', appearance: 'outline', onclick: () => { vpc.value = String(n); } }, `${n}%`)));
  const up = h('sav-number-input', { label: t('set_up'), min: '1', max: '10', step: '1', value: String(d.upParallel) });
  const act = h('sav-switch', { checked: d.defaultActive || null }, t('set_active'));
  const go = h('sav-button', { variant: 'primary', size: 'sm' }, t('save'));
  go.addEventListener('click', async () => {
    const b = space.bytes, p = Number(String(vpc.value).replace(',', '.')), n = Number(up.value);
    if (!(b >= UNITS.MB && b <= data.maxQuota)) { toast(t('q_bad'), 'warning'); return; }
    if (!Number.isInteger(p) || p < 1 || p > 100) { toast(t('set_bad_pc'), 'warning'); return; }
    if (!Number.isInteger(n) || n < 1 || n > 10) { toast(t('set_bad_up'), 'warning'); return; }
    await run('settings', { defaultQuota: b, vaultPercent: p, upParallel: n, defaultActive: !!act.checked }, () => t('set_saved'), go);
  });
  const facts = [t('set_given', { g: size(d.given) }), d.unlimitedN ? t('set_unl', { n: num(d.unlimitedN) }) : null, t('set_stored', { s: size(d.stored) }), d.free != null ? t('set_free', { f: size(d.free) }) : null].filter(Boolean);
  return h('sav-card.uset', {},
    h('h2', t('set_t')), h('p.muted', t('set_p')),
    h('div.ufield', space, presets, h('small.muted', t('set_space_h'))),
    h('div.ufield', vpc, vpresets, h('small.muted', t('set_vault_h'))),
    h('div.ufield', up, h('small.muted', t('set_up_h'))),
    h('div.ufield', act, h('small.muted', t('set_active_h'))),
    h('div', go),
    h('p.muted.ufacts', facts.join(' · ')));
}

// ---------------------------------------------------------------- block, delete

function twoStepDialog(u) {
  const go = h('sav-button', { slot: 'footer', variant: 'danger' }, ic('unlock', 16, 'prefix'), t('a_two'));
  const dlg = h('sav-dialog', { label: t('two_t', { n: u.name || u.email }) },
    h('div.rd', h('sav-alert', { variant: 'warning', open: true }, t('two_p'))),
    h('sav-button', { slot: 'footer', appearance: 'outline', 'data-sav-close': true }, t('cancel')), go);
  dlg.addEventListener('sav-hide', (e) => { if (e.target === dlg) dlg.remove(); });
  go.addEventListener('click', async () => { if (await run('twostep', { id: u.id }, () => t('two_done'), go)) dlg.open = false; });
  document.body.append(dlg);
  requestAnimationFrame(() => { dlg.open = true; });
}

function blockDialog(u) {
  const reason = h('sav-select', { label: t('bk_reason'), value: 'spam' }, (data.reasons || ['other']).map((r) => h('option', { value: r }, t('r_' + r))));
  const note = h('sav-textarea', { label: t('bk_note'), maxlength: '500', rows: '3' });
  const go = h('sav-button', { slot: 'footer', variant: 'danger' }, ic('ban', 16, 'prefix'), t('bk_go'));
  const dlg = h('sav-dialog', { label: t('bk_t', { n: u.name || u.email }) },
    h('div.rd', h('sav-alert', { variant: 'warning', open: true }, t('bk_p')), reason, note),
    h('sav-button', { slot: 'footer', appearance: 'outline', 'data-sav-close': true }, t('cancel')), go);
  dlg.addEventListener('sav-hide', (e) => { if (e.target === dlg) dlg.remove(); });
  go.addEventListener('click', async () => {
    if (await run('block', { id: u.id, reason: reason.value || 'other', note: note.value || '' }, () => t('bk_done'), go)) dlg.open = false;
  });
  document.body.append(dlg);
  requestAnimationFrame(() => { dlg.open = true; });
}

function deleteDialog(u) {
  const typed = h('sav-input', { label: t('del_type', { e: u.email }), autocomplete: 'off', spellcheck: 'false' });
  const go = h('sav-button', { slot: 'footer', variant: 'danger', disabled: true }, ic('trash', 16, 'prefix'), t('del_go'));
  typed.addEventListener('input', () => { go.disabled = (typed.value || '').trim().toLowerCase() !== u.email.toLowerCase(); });
  const dlg = h('sav-dialog', { label: t('del_t', { n: u.name || u.email }) },
    h('div.rd', h('sav-alert', { variant: 'danger', open: true }, t('del_p')), typed),
    h('sav-button', { slot: 'footer', appearance: 'outline', 'data-sav-close': true }, t('cancel')), go);
  dlg.addEventListener('sav-hide', (e) => { if (e.target === dlg) dlg.remove(); });
  go.addEventListener('click', async () => {
    if (await run('delete', { id: u.id, email: (typed.value || '').trim() }, () => t('del_done'), go)) {
      dlg.open = false;
      if (detail?.id === u.id) detail.dlg.open = false;
    }
  });
  document.body.append(dlg);
  requestAnimationFrame(() => { dlg.open = true; });
}

// ---------------------------------------------------------------- history

function historyLine(a, withTarget) {
  const who = withTarget ? a.target : '';
  let n = a.note || '';
  if (a.action === 'user_quota') n = n === 'default' ? t('q_default_w') : n === 'unlimited' ? t('unlimited') : size(+n);
  if (a.action === 'user_vault') n = n === 'default' ? t('v_share_w') : n === 'whole' ? t('v_whole').toLowerCase() : size(+n);
  if (a.action === 'drive_settings') {
    n = n.split(', ').map((x) => {
      const [k, v] = x.split(' ');
      return k === 'space' ? t('hs_space', { v: size(+v) }) : k === 'vault' ? t('hs_vault', { v }) : k === 'uploads' ? t('hs_uploads', { v }) : k === 'active' ? t('hs_active_' + (v === '1' ? 1 : 0)) : x;
    }).join(', ');
    return t('h_drive_settings', { n });
  }
  if (a.action === 'block') n = t('r_' + (n.split(':')[0] || 'other')) + (n.includes(':') ? ':' + n.slice(n.indexOf(':') + 1) : '');
  const text = t('h_' + a.action, { t: who, n }).replace(/^:\s*/, '').replace(/^\s+/, '');
  return withTarget ? text : text.charAt(0).toUpperCase() + text.slice(1); // an address stays as it is written
}

function historyList(rows, withTarget) {
  return h('ul.uhist', rows.map((a) => h('li', h('time', { title: a.at ? longDate(a.at) : '' }, a.at ? shortDate(a.at) : ''),
    h('span', historyLine(a, withTarget), a.by ? h('small.muted', ' · ', t('by', { w: a.by })) : null))));
}

function historyCard(rows) {
  return h('sav-card.history', {}, h('h2', t('hist_t')), rows?.length ? historyList(rows.slice(0, 60), true) : h('p.muted', t('hist_none')));
}

backFromSavAccount();
refresh();
// back on the page after a while: the counts and the sessions may have changed
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && data) refresh(); });
