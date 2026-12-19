/**
 * SavOffice admin portal: the guide (see index.php). Asks /help/api/ (help/api/index.php), which answers only
 * to the administrators of the guide. Four places, in the address after #:
 *   #/                         every article: its languages, where it comes from (file, changed here, written here), its rating
 *   #/edit/<app>/<slug>/<lang> the editor: the fields, the Markdown with a live preview, the history, the stars
 *   #/new                      a new article
 *   #/feedback                 what readers wrote under the stars
 *   #/images                   the pictures the articles ask for, and the uploaded ones
 */

import { profile } from '/admin/header.js';

const IT = document.documentElement.lang === 'it';
const main = document.getElementById('main');
const app = document.getElementById('app');
const API = main.dataset.api;
const L = IT ? '?lang=it' : '';

// ---------------------------------------------------------------- words

const S = {
  title: ['Help', 'Guida'],
  loading: ['Loading…', 'Caricamento…'],
  lede: ['The articles of the guide of SavOffice: change them, write new ones, add the pictures they ask for and read what readers suggest.', 'Gli articoli della guida di SavOffice: modificali, scrivine di nuovi, aggiungi le immagini che chiedono e leggi i suggerimenti dei lettori.'],
  tab_articles: ['Articles', 'Articoli'],
  tab_feedback: ['Comments', 'Commenti'],
  tab_images: ['Pictures', 'Immagini'],
  new_article: ['New article', 'Nuovo articolo'],
  open_guide: ['Open the guide', 'Apri la guida'],
  signin_t: ['Sign in as an administrator', 'Accedi come amministratore'],
  signin_p: ['The guide is managed by the administrators of SavOffice (the master_emails of SavSchedules). Sign in with your SavOffice account.', 'La guida la gestiscono gli amministratori di SavOffice (i master_emails di SavSchedules). Accedi con il tuo account di SavOffice.'],
  signin_b: ['Sign in', 'Accedi'],
  signin_have: ['I am already signed in to an app', 'Ho già fatto l’accesso a un’app'],
  signin_have_h: ['A session opened before the guide existed does not reach it yet: this button shares it, then brings you back here.', 'Una sessione aperta prima che esistesse la guida non la raggiunge ancora: questo pulsante la condivide e poi ti riporta qui.'],
  forbidden_t: ['This account is not an administrator', 'Questo account non è un amministratore'],
  forbidden_p: ['Sign in with an account listed in master_emails of SavSchedules.', 'Accedi con un account elencato in master_emails di SavSchedules.'],
  nodb_t: ['No database', 'Nessun database'],
  nodb_p: ['The guide shows its articles, but the changes, the ratings and the pictures need the database of the accounts (credentials of SavSchedules).', 'La guida mostra i suoi articoli, ma le modifiche, i voti e le immagini richiedono il database degli account (credenziali di SavSchedules).'],
  signed_as: ['Signed in as {w}', 'Collegato come {w}'],
  error: ['Something went wrong: {e}', 'Qualcosa è andato storto: {e}'],
  retry: ['Try again', 'Riprova'],
  // the list
  st_articles: ['Articles', 'Articoli'],
  st_changed: ['Changed or written here', 'Modificati o scritti qui'],
  st_rating: ['Average rating', 'Voto medio'],
  st_votes: ['{n} ratings', '{n} voti'],
  st_fresh: ['New comments', 'Commenti nuovi'],
  search: ['Search titles and addresses', 'Cerca titoli e indirizzi'],
  all_apps: ['Every app', 'Tutte le app'],
  f_all: ['Every article', 'Tutti gli articoli'],
  f_changed: ['Changed here', 'Modificati qui'],
  f_new: ['Written here', 'Scritti qui'],
  f_draft: ['Drafts and hidden', 'Bozze e nascosti'],
  f_lang: ['In one language only', 'In una sola lingua'],
  f_low: ['Rated below 3.5', 'Votati sotto 3,5'],
  f_comments: ['With new comments', 'Con commenti nuovi'],
  none: ['No article matches.', 'Nessun articolo corrisponde.'],
  n_articles: ['{n} articles', '{n} articoli'],
  n_article: ['1 article', '1 articolo'],
  src_file: ['From the file', 'Dal file'],
  src_changed: ['Changed', 'Modificato'],
  src_new: ['Written here', 'Scritto qui'],
  missing_lang: ['Missing: write it', 'Manca: scrivilo'],
  draft: ['Draft', 'Bozza'],
  hidden: ['Hidden', 'Nascosto'],
  published: ['Published', 'Pubblicato'],
  fresh_n: ['{n} new', '{n} nuovi'],
  // the editor
  back: ['Every article', 'Tutti gli articoli'],
  f_title: ['Title', 'Titolo'],
  f_summary: ['Summary', 'Riassunto'],
  f_summary_h: ['One sentence, shown in the lists and in the search.', 'Una frase, mostrata negli elenchi e nella ricerca.'],
  f_category: ['Topic', 'Argomento'],
  f_order: ['Position', 'Posizione'],
  f_order_h: ['Inside the topic: 10, 20, 30…', 'Dentro l’argomento: 10, 20, 30…'],
  f_keywords: ['Other words to find it', 'Altre parole per trovarlo'],
  f_keywords_h: ['Separated by commas: synonyms, the names other programs use.', 'Separate da virgole: sinonimi, i nomi usati da altri programmi.'],
  f_status: ['State', 'Stato'],
  f_body: ['Text (Markdown)', 'Testo (Markdown)'],
  f_app: ['App', 'App'],
  f_slug: ['Address', 'Indirizzo'],
  f_slug_h: ['Lowercase words with hyphens, the same in both languages; it cannot change later.', 'Parole minuscole con trattini, uguale nelle due lingue; dopo non si può cambiare.'],
  f_lang: ['Language', 'Lingua'],
  save: ['Save', 'Salva'],
  saved: ['Saved: the guide shows it now.', 'Salvato: la guida lo mostra già.'],
  view: ['See it in the guide', 'Vedi nella guida'],
  restore: ['Restore the original', 'Ripristina l’originale'],
  restore_t: ['Restore the original?', 'Ripristinare l’originale?'],
  restore_p: ['The change made here is dropped and the guide shows the file of the site again. The change stays in the history.', 'La modifica fatta qui viene tolta e la guida mostra di nuovo il file del sito. La modifica resta nella cronologia.'],
  restored: ['The original is back.', 'L’originale è tornato.'],
  del: ['Delete', 'Elimina'],
  del_t: ['Delete this article?', 'Eliminare questo articolo?'],
  del_p: ['It was written here and has no file: it disappears from the guide in this language. It stays in the history.', 'È stato scritto qui e non ha un file: sparisce dalla guida in questa lingua. Resta nella cronologia.'],
  deleted: ['Deleted.', 'Eliminato.'],
  cancel: ['Cancel', 'Annulla'],
  preview: ['Preview', 'Anteprima'],
  fold: ['Fold the preview to the side', 'Comprimi l’anteprima di lato'],
  unfold: ['Open the preview', 'Apri l’anteprima'],
  edit: ['Edit', 'Modifica'],
  unknown: ['Unknown icons or functions: {l}', 'Icone o funzioni sconosciute: {l}'],
  missingp: ['Pictures still to add: {l}', 'Immagini ancora da aggiungere: {l}'],
  info_file: ['This article comes from the file of the site. Saving keeps your version in the database: it wins over the file until you restore the original.', 'Questo articolo viene dal file del sito. Salvando, la tua versione resta nel database: vale al posto del file finché non ripristini l’originale.'],
  info_changed: ['Changed here on {d}: the guide shows this version instead of the file of the site.', 'Modificato qui il {d}: la guida mostra questa versione al posto del file del sito.'],
  info_new: ['Written here on {d}: it has no file on the site.', 'Scritto qui il {d}: non ha un file sul sito.'],
  info_missing: ['This language is missing: what you write here becomes the article in this language. The other language is shown on the right to translate it.', 'Questa lingua manca: quello che scrivi qui diventa l’articolo in questa lingua. L’altra lingua è a destra, per tradurla.'],
  copy_other: ['Start from the other language', 'Parti dall’altra lingua'],
  other_lang: ['The other language', 'L’altra lingua'],
  history: ['History', 'Cronologia'],
  history_none: ['No earlier version saved here: each save keeps the one before it.', 'Nessuna versione precedente salvata qui: ogni salvataggio conserva quella di prima.'],
  h_save: ['Saved', 'Salvato'],
  h_restore: ['Before the restore', 'Prima del ripristino'],
  h_delete: ['Before the delete', 'Prima dell’eliminazione'],
  h_load: ['Put it in the editor', 'Mettila nell’editor'],
  h_loaded: ['That version is in the editor: save to use it.', 'Quella versione è nell’editor: salva per usarla.'],
  stars: ['Ratings', 'Voti'],
  stars_none: ['Nobody rated it yet.', 'Nessuno l’ha ancora votato.'],
  see_comments: ['Read its comments', 'Leggi i suoi commenti'],
  leave: ['There are changes not saved: leave anyway?', 'Ci sono modifiche non salvate: uscire comunque?'],
  no_title: ['The title is missing.', 'Manca il titolo.'],
  bad_slug: ['The address can have only lowercase letters, digits and hyphens.', 'L’indirizzo può avere solo lettere minuscole, cifre e trattini.'],
  exists: ['An article with this address and language exists already.', 'Esiste già un articolo con questo indirizzo e questa lingua.'],
  new_t: ['New article', 'Nuovo articolo'],
  // the insert bar
  i_h2: ['Heading', 'Titolo di sezione'],
  i_bold: ['Bold', 'Grassetto'],
  i_italic: ['Italic', 'Corsivo'],
  i_list: ['List', 'Elenco'],
  i_steps: ['Steps', 'Passi'],
  i_link: ['Link to an article', 'Collegamento a un articolo'],
  i_tip: ['Tip', 'Consiglio'],
  i_note: ['Note', 'Nota'],
  i_warning: ['Warning', 'Attenzione'],
  i_key: ['Keys', 'Tasti'],
  i_menu: ['Menu path', 'Percorso nei menu'],
  i_icon: ['Icon of a function', 'Icona di una funzione'],
  i_picture: ['Picture', 'Immagine'],
  i_table: ['Table', 'Tabella'],
  pick_icon_t: ['Insert a function or an icon', 'Inserisci una funzione o un’icona'],
  pick_icon_s: ['Search: delete, share, bold…', 'Cerca: elimina, condividi, grassetto…'],
  pick_fn: ['Functions (icon and name, as in the apps)', 'Funzioni (icona e nome, come nelle app)'],
  pick_ic: ['Icons alone', 'Solo icone'],
  pick_img_t: ['Insert a picture', 'Inserisci un’immagine'],
  pick_img_p: ['A screenshot of the page of the app, a picture uploaded here, or a new one.', 'Uno screenshot della pagina dell’app, un’immagine caricata qui, o una nuova.'],
  pick_shots: ['Screenshots of the page of the app', 'Screenshot della pagina dell’app'],
  pick_up: ['Uploaded pictures', 'Immagini caricate'],
  pick_new: ['Upload a new picture', 'Carica una nuova immagine'],
  pick_name: ['Name of the picture (in this app)', 'Nome dell’immagine (in questa app)'],
  pick_link_t: ['Link to an article', 'Collegamento a un articolo'],
  // feedback
  fb_new: ['To read', 'Da leggere'],
  fb_comments: ['Every comment', 'Tutti i commenti'],
  fb_all: ['Every rating', 'Tutti i voti'],
  fb_none: ['Nothing here: well done.', 'Niente qui: ottimo lavoro.'],
  fb_done: ['Done', 'Fatto'],
  fb_anon: ['A visitor', 'Un visitatore'],
  fb_open: ['Edit the article', 'Modifica l’articolo'],
  // images
  im_missing: ['Asked by the articles, still missing', 'Chieste dagli articoli, ancora mancanti'],
  im_missing_none: ['Every picture the articles ask for is there.', 'Ci sono tutte le immagini che gli articoli chiedono.'],
  im_have: ['Pictures', 'Immagini'],
  im_have_none: ['No picture yet.', 'Ancora nessuna immagine.'],
  im_upload: ['Upload', 'Carica'],
  im_upload_free: ['Upload a picture', 'Carica un’immagine'],
  im_uploaded: ['Uploaded: the articles that ask for it show it now.', 'Caricata: gli articoli che la chiedono la mostrano già.'],
  im_copy: ['Copy the Markdown', 'Copia il Markdown'],
  im_copied: ['Copied.', 'Copiato.'],
  im_del_t: ['Delete this picture?', 'Eliminare questa immagine?'],
  im_del_p: ['The articles that show it will leave it out (the administrators see it as missing).', 'Gli articoli che la mostrano la lasceranno fuori (gli amministratori la vedono come mancante).'],
  im_in_file: ['File of the site', 'File del sito'],
  im_used: ['Used in: {l}', 'Usata in: {l}'],
  im_unused: ['Not used by any article', 'Non usata da nessun articolo'],
  too_big: ['The picture is bigger than 8 MB.', 'L’immagine supera 8 MB.'],
  not_an_image: ['That file is not a PNG, JPEG, WebP or GIF picture.', 'Quel file non è un’immagine PNG, JPEG, WebP o GIF.'],
};
const t = (k, v = {}) => (S[k] ? S[k][IT ? 1 : 0] : k).replace(/\{(\w+)\}/g, (_, x) => v[x] ?? '');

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
const toast = (msg, variant = 'neutral') => window.Sav?.toast?.(msg, { variant, duration: variant === 'danger' ? 8000 : 4000, closable: true });
const num = (n, d = 0) => new Intl.NumberFormat(IT ? 'it' : 'en', { minimumFractionDigits: d, maximumFractionDigits: d }).format(n || 0);
/** A UTC time of the database ("2026-12-12 10:00:00") in the time of Rome. */
const date = (s) => (s ? new Intl.DateTimeFormat(IT ? 'it' : 'en', { timeZone: 'Europe/Rome', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(String(s).replace(' ', 'T') + 'Z')) : '');
const icon = (name) => h('sav-icon', { name });
// the section of the administrators (admin) has the icon of SavOffice and its own name
const appIcon = (a, size = 24) => h('img', { src: `${a === 'admin' || a === 'savoffice' ? '' : '/' + a}/icons/favicon.svg`, alt: '', width: size, height: size });
/** The name of an app as the logos page wants it next to its icon: "Sav" regular, the rest in bold. */
const appName = (a) => { if (a === 'admin') return h('span.an', h('b', IT ? 'Amministrazione' : 'Admin')); const n = state.apps.find((x) => x.slug === a)?.name || a; return h('span.an', h('span.sav', 'Sav'), h('b', n.replace(/^Sav/, ''))); };
const plainName = (a) => state.apps.find((x) => x.slug === a)?.name || a;
const catName = (c) => { const x = state.cats.find((y) => y.key === c); return x ? x[IT ? 'it' : 'en'] : c; };
const guideUrl = (a, s, lang) => `/help/${a}/${s}/?lang=${lang}`;
const say = (e) => S[e?.code] ? t(e.code) : (e?.code || e?.message || String(e));

const state = { me: null, apps: [], cats: [], list: null, filter: { q: '', app: '', kind: '' }, icons: null, dirty: false };

async function api(r, { body, query, form } = {}) {
  const qs = new URLSearchParams({ r, ...(query || {}) });
  const opt = { credentials: 'same-origin', cache: 'no-store', headers: {} };
  if (body || form) {
    opt.method = 'POST';
    opt.headers['X-CSRF-Token'] = state.me?.csrf || '';
    if (form) opt.body = form;
    else { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
  }
  const res = await fetch(`${API}?${qs}`, opt);
  let j = null;
  try { j = await res.json(); } catch { /* not JSON */ }
  if (!res.ok || !j?.ok) { const e = new Error(j?.error || `HTTP ${res.status}`); e.code = j?.error || ''; e.status = res.status; throw e; }
  return j;
}

/** A dialog that asks yes or no. */
function confirmBox(title, text, yes, variant = 'danger') {
  return new Promise((done) => {
    const go = h('sav-button', { slot: 'footer', variant }, yes);
    const dlg = h('sav-dialog', { label: title }, h('p', text), h('sav-button', { slot: 'footer', appearance: 'outline', 'data-sav-close': true }, t('cancel')), go);
    let answer = false;
    go.addEventListener('click', () => { answer = true; dlg.open = false; });
    dlg.addEventListener('sav-after-hide', () => { dlg.remove(); done(answer); });
    dlg.addEventListener('sav-hide', () => setTimeout(() => { if (dlg.isConnected) { dlg.remove(); done(answer); } }, 600));
    document.body.append(dlg);
    requestAnimationFrame(() => { dlg.open = true; });
  });
}

/** A sav-select with these options ([value, label]). */
function select(label, options, value, onchange, attrs = {}) {
  // an empty value shows nothing in sav-select: its option ("Every app") is the placeholder
  const empty = options.find(([v]) => v === '');
  const el = h('sav-select', { label, value, placeholder: empty ? empty[1] : null, ...attrs }, options.map(([v, l]) => h('option', { value: v }, l)));
  if (onchange) el.addEventListener('change', () => onchange(el.value));
  return el;
}

/** The icons of the guide (help/icons.json), for sav-icon and the picker. */
async function loadIcons() {
  if (state.icons) return state.icons;
  try { state.icons = await fetch('/help/icons.json', { cache: 'force-cache' }).then((x) => x.json()); } catch { state.icons = {}; }
  const reg = () => { if (!window.Sav?.registerIcon) return false; for (const [k, v] of Object.entries(state.icons)) window.Sav.registerIcon(k, v); return true; };
  if (!reg()) await new Promise((r) => addEventListener('load', () => { reg(); r(); }, { once: true }));
  return state.icons;
}

// ---------------------------------------------------------------- the gate

async function start() {
  await loadIcons();
  try { state.me = await api('me'); } catch (e) { return fatal(e); }
  if (state.me.signedIn) profile({ name: state.me.name, email: state.me.email }, signOut);
  if (!state.me.signedIn || !state.me.admin) return gate(!state.me.signedIn);
  if (!state.me.database) {
    app.replaceChildren(h('sav-alert', { variant: 'warning' }, h('b', { slot: 'title' }, t('nodb_t')), t('nodb_p')));
  }
  addEventListener('hashchange', route);
  addEventListener('beforeunload', (e) => { if (state.dirty) { e.preventDefault(); e.returnValue = ''; } });
  route();
}

/** Sign out of SavOffice: the API of SavDrive, where the session of the suite lives (it passes the maintenance too). */
async function signOut() {
  try {
    await fetch('/savdrive/api/?r=auth.logout', { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': state.me?.csrf || '' }, body: '{}' });
  } catch { /* the page shows the state it finds */ }
  state.dirty = false;
  location.reload();
}

function gate(signedOut) {
  app.replaceChildren(h('sav-card.gate', h('div.gin',
    h('h2', t(signedOut ? 'signin_t' : 'forbidden_t')),
    h('p', t(signedOut ? 'signin_p' : 'forbidden_p')),
    h('div.gact',
      h('sav-button', { variant: 'primary', href: `/admin/${L}` }, h('sav-icon', { slot: 'prefix', name: 'log-in' }), t('signin_b')),
      h('sav-button', { appearance: 'outline', href: '/savschedules/api/?r=suite.help' }, t('signin_have'))),
    h('p.muted', t('signin_have_h')))));
}

function fatal(e) {
  app.replaceChildren(h('sav-alert', { variant: 'danger' }, t('error', { e: say(e) }), h('sav-button', { slot: 'actions', size: 'sm', onclick: () => start() }, t('retry'))));
}

// ---------------------------------------------------------------- the routes

let leaving = false;
let lastHash = location.hash;
function route() {
  if (state.dirty && !leaving) {
    if (!confirm(t('leave'))) { leaving = true; location.hash = lastHash; setTimeout(() => { leaving = false; }, 0); return; }
  }
  if (leaving) return;
  state.dirty = false;
  lastHash = location.hash;
  const p = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  scrollTo(0, 0);
  if (p[0] === 'edit' && p[3]) return editor({ app: p[1], slug: p[2], lang: p[3] });
  if (p[0] === 'new') return editor({ isNew: true, app: p[1] || '', lang: IT ? 'it' : 'en' });
  if (p[0] === 'feedback') return feedback(p[1] || 'new', p[2] || '', p[3] || '');
  if (p[0] === 'images') return images();
  return list();
}

function nav(on) {
  // how many pictures are missing: asked once, then the badge of Pictures shows it on every page
  if (state.missingImages == null && !state.askingImages) {
    state.askingImages = true;
    api('admin.images').then((x) => {
      state.missingImages = x.missing.length;
      const n = document.querySelector('.hsec a[href="#/images"]');
      if (n && x.missing.length && !n.querySelector('sav-badge')) n.append(h('sav-badge', { size: 'sm', variant: 'warning', pill: true }, String(x.missing.length)));
    }).catch(() => {}).finally(() => { state.askingImages = false; });
  }
  const fresh = state.list?.fresh || 0;
  const missing = state.missingImages ?? null;
  const a = (key, href, label, count) => h('a', { href, 'aria-current': on === key ? 'page' : null }, label, count ? h('sav-badge', { size: 'sm', variant: key === 'feedback' ? 'danger' : 'warning', pill: true }, String(count)) : null);
  return h('div.hhead2',
    h('div.htitle', h('h1', t('title')), h('p.lede', t('lede'))),
    h('div.hacts',
      h('sav-button', { variant: 'primary', href: '#/new' }, h('sav-icon', { slot: 'prefix', name: 'plus' }), t('new_article')),
      h('sav-button', { appearance: 'outline', variant: 'neutral', href: `/help/${L}`, target: '_blank' }, h('sav-icon', { slot: 'prefix', name: 'external-link' }), t('open_guide'))),
    h('nav.hsec', { 'aria-label': t('title') },
      a('articles', '#/', t('tab_articles')),
      a('feedback', '#/feedback', t('tab_feedback'), fresh),
      a('images', '#/images', t('tab_images'), missing)));
}

async function loadList(force = false) {
  if (state.list && !force) return state.list;
  const j = await api('admin.list');
  state.list = j;
  state.apps = j.apps;
  state.cats = j.categories;
  return j;
}

// ---------------------------------------------------------------- while a page loads

/**
 * The shape of a page while it loads, in skeletons of SavComponents (the cards and grids of the page itself, admin.css
 * .skel): the articles, the editor, what readers wrote or the pictures. The head of the sections is the real one.
 */
function skeleton(view) {
  const sk = (w, cls = '', rect = false) => h('sav-skeleton' + cls, { shape: rect ? 'rect' : null, style: w ? `width:${w}` : null });
  const field = (w = '35%') => h('div.skfield', sk(w), sk(null, '.skbox', true));
  const lines = (ws) => ws.map((w) => sk(w));
  const card = (head, ...body) => h('section.set.skcard', h('header', sk(head, '.skh3')), ...body);
  const rows = (n) => h('div.skrows', Array.from({ length: n }, (_, i) => h('div.skrow', h('div', sk(`${46 + (i * 13) % 30}%`), sk(`${24 + (i * 7) % 16}%`, '.sksm')), sk('5.5rem', '.skpill', true))));
  let body;
  if (view === 'editor') {
    body = [h('div.skedhead', sk('8rem', '.sksm'), sk('55%', '.skbig'), sk('35%')),
      h('div.hedgrid', h('div.hedmain', h('div.set.hfields', h('div.hrow3', field(), field(), field()), field('25%'), field('30%')), sk(null, '.sktext', true)),
        h('aside.hedside', card('40%', ...lines(['80%', '65%', '72%'])), card('50%', ...lines(['70%', '85%']))))];
  } else if (view === 'feedback') {
    body = [h('div.hfilters', sk(null, '.skseg', true), field()),
      h('div.skrows.skgap', [1, 2, 3].map((i) => h('section.set.skcard', h('header', sk(`${30 + i * 6}%`, '.skh3'), sk('6rem', '.sksm')), ...lines(['92%', `${50 + i * 10}%`]))))];
  } else if (view === 'images') {
    body = [card('30%', rows(3)), h('section.set.skcard', h('header', sk('25%', '.skh3'), sk('9rem', '.skbtn', true)),
      h('div.hhave', [1, 2, 3, 4].map(() => h('div.skimg', sk(null, '.skpic', true), sk('70%'), sk('45%', '.sksm')))))];
  } else {
    body = [h('div.stats', [55, 30, 45, 25].map((w) => h('sav-card.skstat', sk('45%'), sk(`${w}%`, '.skbig')))),
      h('div.hfilters', field('20%'), field(), field()),
      h('div.skrows.skgap', card('28%', rows(4)), card('22%', rows(3)))];
  }
  const skel = h('div.skel', { role: 'status', 'aria-busy': 'true', 'aria-label': t('loading') }, body);
  return view === 'editor' ? [skel] : [nav(view), skel]; // the editor has a head of its own
}

// ---------------------------------------------------------------- every article

async function list() {
  app.replaceChildren(...skeleton('articles'));
  let j;
  try { j = await loadList(true); } catch (e) { return fatal(e); }

  const arts = j.articles;
  const changed = arts.filter((a) => Object.values(a.langs).some((l) => l.source === 'db')).length;
  const stats = h('div.stats',
    h('sav-stat', { label: t('st_articles'), value: num(arts.length), icon: 'book-open' }),
    h('sav-stat', { label: t('st_changed'), value: num(changed), icon: 'pencil' }),
    h('sav-stat', { label: t('st_rating'), value: j.votes ? num(j.avg, 1) + ' / 5' : '—', caption: t('st_votes', { n: num(j.votes) }), icon: 'star' }),
    h('sav-stat', { label: t('st_fresh'), value: num(j.fresh), icon: 'message-square' }));

  const f = state.filter;
  const q = h('sav-input', { type: 'search', label: t('search'), value: f.q, clearable: true }, h('sav-icon', { slot: 'prefix', name: 'search' }));
  const appSel = select(t('f_app'), [['', t('all_apps')], ...state.apps.map((a) => [a.slug, a.name])], f.app, (v) => { f.app = v; draw(); }, { searchable: true });
  const kindSel = select(t('f_status'), [['', t('f_all')], ['changed', t('f_changed')], ['new', t('f_new')], ['draft', t('f_draft')], ['lang', t('f_lang')], ['low', t('f_low')], ['comments', t('f_comments')]], f.kind, (v) => { f.kind = v; draw(); });
  let timer = 0;
  q.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { f.q = (q.value || '').trim(); draw(); }, 150); });
  const box = h('div.hlistbox');

  const match = (a) => {
    const ls = Object.values(a.langs);
    if (f.app && a.app !== f.app) return false;
    if (f.q) {
      const s = f.q.toLowerCase();
      if (!a.slug.includes(s) && !ls.some((l) => l.title.toLowerCase().includes(s))) return false;
    }
    switch (f.kind) {
      case 'changed': return ls.some((l) => l.source === 'db' && l.original);
      case 'new': return ls.some((l) => l.source === 'db' && !l.original);
      case 'draft': return ls.some((l) => l.status !== 'published');
      case 'lang': return ls.length < 2;
      case 'low': return a.rating.votes > 0 && a.rating.avg < 3.5;
      case 'comments': return a.rating.fresh > 0;
      default: return true;
    }
  };

  function langChip(a, lang) {
    const l = a.langs[lang];
    const href = `#/edit/${a.app}/${a.slug}/${lang}`;
    if (!l) return h('a.lchip.miss', { href, title: t('missing_lang') }, lang.toUpperCase(), h('small', t('missing_lang')));
    const kind = l.source !== 'db' ? 'file' : l.original ? 'changed' : 'new';
    return h(`a.lchip.${kind}`, { href, title: t(kind === 'file' ? 'src_file' : kind === 'changed' ? 'src_changed' : 'src_new') },
      lang.toUpperCase(), kind !== 'file' ? h('small', t(kind === 'changed' ? 'src_changed' : 'src_new')) : null,
      l.status !== 'published' ? h('small.st', t(l.status)) : null);
  }

  function draw() {
    const found = arts.filter(match);
    if (!found.length) { box.replaceChildren(h('sav-empty-state', { icon: 'search', heading: t('none') })); return; }
    const groups = new Map();
    for (const a of found) { if (!groups.has(a.app)) groups.set(a.app, []); groups.get(a.app).push(a); }
    const order = state.apps.map((x) => x.slug);
    const sorted = [...groups.keys()].sort((x, y) => order.indexOf(x) - order.indexOf(y));
    const catOrder = state.cats.map((c) => c.key);
    box.replaceChildren(...sorted.map((ap) => {
      const items = groups.get(ap).sort((x, y) => {
        const lx = x.langs[IT ? 'it' : 'en'] || Object.values(x.langs)[0], ly = y.langs[IT ? 'it' : 'en'] || Object.values(y.langs)[0];
        return catOrder.indexOf(lx.category) - catOrder.indexOf(ly.category) || lx.order - ly.order;
      });
      return h('section.set.hgroup',
        h('header', h('h3', appIcon(ap, 22), appName(ap)), h('span.muted', items.length === 1 ? t('n_article') : t('n_articles', { n: items.length })),
          h('sav-button', { size: 'sm', appearance: 'ghost', href: `#/new/${ap}`, label: t('new_article') }, h('sav-icon', { name: 'plus' }))),
        h('ul.harts', items.map((a) => {
          const l = a.langs[IT ? 'it' : 'en'] || Object.values(a.langs)[0];
          const r = a.rating;
          return h('li',
            h('a.hat', { href: `#/edit/${a.app}/${a.slug}/${a.langs[IT ? 'it' : 'en'] ? (IT ? 'it' : 'en') : Object.keys(a.langs)[0]}` }, h('b', l.title), h('small', catName(l.category), ' · ', a.slug)),
            h('span.hrt', r.votes ? [h('sav-icon', { name: 'star' }), ` ${num(r.avg, 1)} `, h('small', `(${r.votes})`)] : null,
              r.fresh ? h('a', { href: `#/feedback/new/${a.app}/${a.slug}` }, h('sav-badge', { size: 'sm', variant: 'danger', pill: true }, t('fresh_n', { n: r.fresh }))) : null),
            h('span.hls', langChip(a, 'it'), langChip(a, 'en')));
        })));
    }));
  }

  app.replaceChildren(nav('articles'), stats, h('div.hfilters', q, appSel, kindSel), box);
  draw();
}

// ---------------------------------------------------------------- the editor

async function editor(key) {
  app.replaceChildren(...skeleton('editor'));
  try { await loadList(); } catch (e) { return fatal(e); }
  let data = { article: null, file: null, history: [], stars: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }, other: null };
  if (!key.isNew) {
    if (!state.apps.some((a) => a.slug === key.app) || !/^[a-z0-9-]+$/.test(key.slug) || !['it', 'en'].includes(key.lang)) return list();
    try { data = await api('admin.get', { query: { app: key.app, slug: key.slug, lang: key.lang } }); } catch (e) { return fatal(e); }
  }
  const a = data.article;
  const other = data.other;
  const base = a || { title: '', summary: '', category: other?.category || 'features', order: other?.order ?? 100, keywords: '', body: '', status: 'published' };

  // the fields
  const fTitle = h('sav-input', { label: t('f_title'), value: base.title, required: true, maxlength: 200 });
  const fSummary = h('sav-input', { label: t('f_summary'), help: t('f_summary_h'), value: base.summary, maxlength: 400 });
  const fCat = select(t('f_category'), state.cats.map((c) => [c.key, c[IT ? 'it' : 'en']]), base.category);
  const fOrder = h('sav-number-input', { label: t('f_order'), help: t('f_order_h'), value: String(base.order ?? 100), min: 0, max: 9999, step: 10 });
  const fKeys = h('sav-input', { label: t('f_keywords'), help: t('f_keywords_h'), value: base.keywords, maxlength: 400 });
  const fStatus = select(t('f_status'), [['published', t('published')], ['draft', t('draft')], ['hidden', t('hidden')]], base.status);
  const body = h('textarea.hsrc', { spellcheck: 'true', lang: key.lang, 'aria-label': t('f_body') });
  body.value = base.body;
  let fApp = null, fSlug = null, fLang = null;
  if (key.isNew) {
    fApp = select(t('f_app'), state.apps.map((x) => [x.slug, x.name]), key.app || 'savoffice', null, { searchable: true });
    fSlug = h('sav-input', { label: t('f_slug'), help: t('f_slug_h'), required: true, maxlength: 80, pattern: '[a-z0-9][a-z0-9-]*' });
    fLang = select(t('f_lang'), [['it', 'Italiano'], ['en', 'English']], key.lang);
  }
  const lang = () => (key.isNew ? fLang.value : key.lang) || 'en';
  const curApp = () => (key.isNew ? fApp.value : key.app);

  // where the article comes from
  let info = null;
  if (!key.isNew) {
    if (!a) info = h('sav-alert', { variant: 'warning' }, t('info_missing'), other ? h('sav-button', { slot: 'actions', size: 'sm', appearance: 'outline', onclick: () => { body.value = other.body; fTitle.value = other.title; fSummary.value = other.summary; fKeys.value = other.keywords; fCat.value = other.category; fOrder.value = String(other.order); changed(); } }, t('copy_other')) : null);
    else if (a.source !== 'db') info = h('sav-alert', { variant: 'neutral' }, t('info_file'));
    else info = h('sav-alert', { variant: a.original ? 'warning' : 'primary' }, t(a.original ? 'info_changed' : 'info_new', { d: date(a.updated) }));
  }

  // the preview
  const prev = h('div.hmd', { lang: key.lang });
  const probs = h('div.hprobs');
  let pTimer = 0, pAsk = 0;
  async function preview() {
    if (pane.classList.contains('folded') && matchMedia('(min-width: 861px)').matches) return; // folded: asked again when it opens
    const n = ++pAsk;
    try {
      const r = await api('admin.preview', { body: { body: body.value, lang: lang() } });
      if (n !== pAsk) return;
      prev.innerHTML = r.html || '';
      prev.lang = lang();
      probs.replaceChildren(
        r.unknown?.length ? h('sav-alert', { variant: 'danger', size: 'sm' }, t('unknown', { l: r.unknown.join(', ') })) : '',
        r.missing?.length ? h('sav-alert', { variant: 'warning', size: 'sm' }, t('missingp', { l: r.missing.join(', ') })) : '');
    } catch (e) { if (n === pAsk) probs.replaceChildren(h('sav-alert', { variant: 'danger', size: 'sm' }, t('error', { e: say(e) }))); }
  }
  const changed = () => { state.dirty = true; clearTimeout(pTimer); pTimer = setTimeout(preview, 350); };
  for (const el of [fTitle, fSummary, fKeys]) el.addEventListener('input', () => { state.dirty = true; });
  for (const el of [fCat, fOrder, fStatus]) el.addEventListener('change', () => { state.dirty = true; });
  body.addEventListener('input', changed);

  // the insert bar
  const wrap = (before, after = '', ph = '') => {
    const s = body.selectionStart, e = body.selectionEnd;
    const sel = body.value.slice(s, e) || ph;
    body.setRangeText(before + sel + after, s, e, 'end');
    if (!body.value.slice(s, e - 0)) body.setSelectionRange(s + before.length, s + before.length + sel.length);
    body.focus();
    changed();
  };
  const lineStart = (prefix) => {
    const s = body.selectionStart, e = body.selectionEnd;
    const from = body.value.lastIndexOf('\n', s - 1) + 1;
    const block = body.value.slice(from, e);
    let i = 0;
    const out = block.split('\n').map((ln) => (typeof prefix === 'function' ? prefix(ln, ++i) : prefix + ln)).join('\n');
    body.setRangeText(out, from, e, 'end');
    body.focus();
    changed();
  };
  const ins = (text) => { const s = body.selectionStart; body.setRangeText(text, s, body.selectionEnd, 'end'); body.focus(); changed(); };
  const tb = (ic, label, fn) => h('sav-button', { size: 'sm', appearance: 'ghost', variant: 'neutral', label, title: label, onclick: fn }, h('sav-icon', { name: ic }));
  const hint = (s) => (IT ? s[1] : s[0]);
  const bar = h('div.hbar', { role: 'toolbar', 'aria-label': t('f_body') },
    tb('heading-2', t('i_h2'), () => lineStart('## ')),
    tb('bold', t('i_bold'), () => wrap('**', '**', hint(['bold text', 'testo in grassetto']))),
    tb('italic', t('i_italic'), () => wrap('*', '*', hint(['italic text', 'testo in corsivo']))),
    h('span.sep'),
    tb('list', t('i_list'), () => lineStart('- ')),
    tb('list-ordered', t('i_steps'), () => lineStart((ln, i) => `${i}. ${ln}`)),
    tb('table', t('i_table'), () => ins(hint(['\n| Column | Column |\n|---|---|\n| … | … |\n', '\n| Colonna | Colonna |\n|---|---|\n| … | … |\n']))),
    h('span.sep'),
    tb('lightbulb', t('i_tip'), () => lineStart((ln, i) => (i === 1 ? '> [!tip]\n> ' + ln : '> ' + ln))),
    tb('info', t('i_note'), () => lineStart((ln, i) => (i === 1 ? '> [!note]\n> ' + ln : '> ' + ln))),
    tb('triangle-alert', t('i_warning'), () => lineStart((ln, i) => (i === 1 ? '> [!warning]\n> ' + ln : '> ' + ln))),
    h('span.sep'),
    tb('square-function', t('i_icon'), () => pickIcon(ins)),
    tb('keyboard', t('i_key'), () => wrap('[[key:', ']]', 'Mod+S')),
    tb('menu', t('i_menu'), () => wrap('[[menu:', ']]', hint(['Settings > Look', 'Impostazioni > Aspetto']))),
    tb('link', t('i_link'), () => pickLink(curApp(), lang(), (md) => wrap('[', `](${md})`, hint(['words', 'parole'])))),
    tb('image', t('i_picture'), () => pickImage(curApp(), ins)));
  body.addEventListener('keydown', (e) => {
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); save(); }
    else if (mod && e.key.toLowerCase() === 'b') { e.preventDefault(); wrap('**', '**'); }
    else if (mod && e.key.toLowerCase() === 'i') { e.preventDefault(); wrap('*', '*'); }
  });

  // saving
  const saveB = h('sav-button', { variant: 'primary', onclick: () => save() }, h('sav-icon', { slot: 'prefix', name: 'save' }), t('save'));
  async function save() {
    const title = (fTitle.value || '').trim();
    if (!title) { toast(t('no_title'), 'danger'); fTitle.focus(); return; }
    const k = key.isNew ? { app: fApp.value, slug: (fSlug.value || '').trim(), lang: fLang.value } : key;
    if (!/^[a-z0-9][a-z0-9-]{0,79}$/.test(k.slug)) { toast(t('bad_slug'), 'danger'); fSlug?.focus(); return; }
    saveB.setAttribute('loading', '');
    try {
      await api('admin.save', { body: { ...k, new: key.isNew || !a, title, summary: fSummary.value || '', category: fCat.value, order: Number(fOrder.value) || 0, keywords: fKeys.value || '', body: body.value, status: fStatus.value } });
      state.dirty = false;
      state.list = null;
      toast(t('saved'), 'success');
      const target = `#/edit/${k.app}/${k.slug}/${k.lang}`;
      if (location.hash === target) editor(k); else location.hash = target;
    } catch (e) { toast(t('error', { e: say(e) }), 'danger'); }
    saveB.removeAttribute('loading');
  }
  async function restore() {
    if (!(await confirmBox(t('restore_t'), t('restore_p'), t('restore'), 'warning'))) return;
    try { await api('admin.restore', { body: key }); state.dirty = false; state.list = null; toast(t('restored'), 'success'); editor(key); } catch (e) { toast(t('error', { e: say(e) }), 'danger'); }
  }
  async function remove() {
    if (!(await confirmBox(t('del_t'), t('del_p'), t('del')))) return;
    try { await api('admin.delete', { body: key }); state.dirty = false; state.list = null; toast(t('deleted'), 'success'); location.hash = '#/'; } catch (e) { toast(t('error', { e: say(e) }), 'danger'); }
  }

  const actions = h('div.hedacts',
    saveB,
    a ? h('sav-button', { appearance: 'outline', variant: 'neutral', href: guideUrl(key.app, key.slug, key.lang), target: '_blank' }, h('sav-icon', { slot: 'prefix', name: 'external-link' }), t('view')) : null,
    h('span.grow'),
    a && a.source === 'db' && a.original ? h('sav-button', { appearance: 'outline', variant: 'warning', onclick: restore }, h('sav-icon', { slot: 'prefix', name: 'rotate-ccw' }), t('restore')) : null,
    a && a.source === 'db' && !a.original ? h('sav-button', { appearance: 'outline', variant: 'danger', onclick: remove }, h('sav-icon', { slot: 'prefix', name: 'trash' }), t('del')) : null);

  // the head: back, the app, the languages
  const langs = !key.isNew ? h('nav.hlangs', { 'aria-label': t('f_lang') }, ['it', 'en'].map((l) => h('a', { href: `#/edit/${key.app}/${key.slug}/${l}`, 'aria-current': l === key.lang ? 'page' : null }, l === 'it' ? 'Italiano' : 'English',
    l !== key.lang && !other ? h('small', ' · ' + t('missing_lang')) : null))) : null;
  const head = h('div.hedhead',
    h('a.hback', { href: '#/' }, h('sav-icon', { name: 'arrow-left' }), t('back')),
    h('h1', key.isNew ? t('new_t') : [appIcon(key.app, 30), h('span', (a?.title || other?.title || key.slug))]),
    !key.isNew ? h('p.muted', appName(key.app), ' · ', h('code', key.slug)) : null,
    langs);

  // the side: the other language, the history, the stars
  const side = [];
  if (!key.isNew) {
    const votes = Object.values(data.stars).reduce((x, y) => x + y, 0);
    const max = Math.max(1, ...Object.values(data.stars));
    side.push(h('section.set.hstars', h('header', h('h3', t('stars'))),
      votes ? h('ul.hdist', [5, 4, 3, 2, 1].map((s) => h('li', h('span', `${s}`, h('sav-icon', { name: 'star' })), h('span.bar', h('i', { style: `width:${(data.stars[s] / max) * 100}%` })), h('small', String(data.stars[s]))))) : h('p.muted', t('stars_none')),
      votes ? h('p', h('a', { href: `#/feedback/all/${key.app}/${key.slug}` }, t('see_comments'))) : null));
    side.push(h('section.set.hhist', h('header', h('h3', t('history'))),
      data.history.length ? h('ul', data.history.map((x) => h('li',
        h('div', h('b', t(x.what === 'restore' ? 'h_restore' : x.what === 'delete' ? 'h_delete' : 'h_save')), h('small.muted', date(x.saved_at), x.name ? ` · ${x.name}` : '')),
        h('sav-button', { size: 'sm', appearance: 'ghost', label: t('h_load'), title: t('h_load'), onclick: async () => {
          try {
            const v = (await api('admin.version', { query: { id: x.id } })).version;
            fTitle.value = v.title; fSummary.value = v.summary; fCat.value = v.category; fOrder.value = String(v.position); fKeys.value = v.keywords; fStatus.value = v.status; body.value = v.body;
            changed(); toast(t('h_loaded'));
          } catch (e) { toast(t('error', { e: say(e) }), 'danger'); }
        } }, h('sav-icon', { name: 'undo-2' }))))) : h('p.muted', t('history_none'))));
  }

  // Edit / Preview on small screens; side by side on wide ones
  const pane = h('div.hpane', { 'data-show': 'edit' });
  const fold = h('sav-button.hfold', { size: 'sm', appearance: 'ghost', variant: 'neutral' }, h('sav-icon', { name: 'chevron-right' }));
  const seg = h('div.hseg', { role: 'tablist' },
    h('button', { type: 'button', role: 'tab', 'aria-selected': 'true', onclick: (e) => { pane.dataset.show = 'edit'; seg.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b === e.currentTarget))); } }, t('edit')),
    h('button', { type: 'button', role: 'tab', 'aria-selected': 'false', onclick: (e) => { pane.dataset.show = 'preview'; preview(); seg.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b === e.currentTarget))); } }, t('preview')));
  pane.append(
    h('div.hsrcbox', bar, body),
    h('div.hprevbox', h('div.hprevhead', h('span', t('preview')), fold), probs, h('div.help', prev)));
  // folded at the side (computers), as it starts: the editor takes the whole width; opened, it stays open for the next articles
  const setFold = (on, save = true) => {
    pane.classList.toggle('folded', on);
    fold.setAttribute('label', t(on ? 'unfold' : 'fold'));
    fold.setAttribute('title', t(on ? 'unfold' : 'fold'));
    fold.querySelector('sav-icon').setAttribute('name', on ? 'chevron-left' : 'chevron-right');
    if (save) try { localStorage.setItem('savoffice-help-admin:preview', on ? '' : 'open'); } catch { /* private mode */ }
    if (!on) preview();
  };
  fold.addEventListener('click', (e) => { e.stopPropagation(); setFold(!pane.classList.contains('folded')); });
  // folded, the whole strip opens it again
  pane.querySelector('.hprevhead').addEventListener('click', () => { if (pane.classList.contains('folded')) setFold(false); });
  // folded unless it was opened (the choice of before, kept under another name, does not count: folded is the start)
  let folded = true;
  try { folded = localStorage.getItem('savoffice-help-admin:preview') !== 'open'; localStorage.removeItem('savoffice-help-admin:fold'); } catch { /* private mode */ }
  setFold(folded, false);

  const fields = h('div.set.hfields',
    key.isNew ? h('div.hrow3', fApp, fSlug, fLang) : null,
    fTitle, fSummary,
    h('div.hrow3', fCat, fOrder, fStatus),
    fKeys);

  const otherBox = other && !a ? h('sav-accordion.hother', h('sav-details', { summary: t('other_lang'), open: true }, h('sav-icon', { slot: 'prefix', name: 'languages' }), h('pre', other.body))) : null;

  app.replaceChildren(head, info || '', h('div.hedgrid', h('div.hedmain', fields, seg, pane, otherBox, actions), side.length ? h('aside.hedside', side) : ''));
  preview();
}

/** The functions of the registry and every icon, to insert [[name]] or [[icon:name]]. */
async function pickIcon(ins) {
  const icons = await loadIcons();
  let reg = state.registry;
  if (!reg) { try { reg = state.registry = JSON.parse(document.getElementById('help-registry').textContent); } catch { reg = {}; } }
  const q = h('sav-input', { type: 'search', placeholder: t('pick_icon_s'), clearable: true, autofocus: true }, h('sav-icon', { slot: 'prefix', name: 'search' }));
  const out = h('div.hpick');
  const dlg = h('sav-dialog', { label: t('pick_icon_t'), class: 'hpickdlg' }, q, out);
  const choose = (text) => { ins(text); dlg.open = false; };
  const draw = () => {
    const s = (q.value || '').trim().toLowerCase();
    const fns = Object.entries(reg).filter(([k, v]) => !s || k.includes(s) || v[1].toLowerCase().includes(s) || v[2].toLowerCase().includes(s) || v[0].includes(s)).slice(0, 80);
    const ics = Object.keys(icons).filter((k) => !s || k.includes(s)).slice(0, s ? 120 : 60);
    out.replaceChildren(
      h('h4', t('pick_fn')),
      h('div.hfns', fns.map(([k, v]) => h('button', { type: 'button', onclick: () => choose(`[[${k}]]`), title: `[[${k}]]` }, h('sav-icon', { name: v[0] }), h('span', v[IT ? 2 : 1]), h('code', k)))),
      h('h4', t('pick_ic')),
      h('div.hics', ics.map((k) => h('button', { type: 'button', onclick: () => choose(`[[icon:${k}]]`), title: k, 'aria-label': k }, h('sav-icon', { name: k })))));
  };
  q.addEventListener('input', draw);
  dlg.addEventListener('sav-after-hide', () => dlg.remove());
  document.body.append(dlg);
  draw();
  requestAnimationFrame(() => { dlg.open = true; setTimeout(() => q.focus(), 80); });
}

/** Another article, as help:<app>/<slug>. */
async function pickLink(curApp, lang, done) {
  const j = await loadList();
  const q = h('sav-input', { type: 'search', placeholder: t('search'), clearable: true }, h('sav-icon', { slot: 'prefix', name: 'search' }));
  const out = h('ul.hpicklinks');
  const dlg = h('sav-dialog', { label: t('pick_link_t'), class: 'hpickdlg' }, q, out);
  const draw = () => {
    const s = (q.value || '').trim().toLowerCase();
    const items = j.articles.filter((a) => { const l = a.langs[lang] || Object.values(a.langs)[0]; return !s || a.slug.includes(s) || l.title.toLowerCase().includes(s) || a.app.includes(s); })
      .sort((x, y) => (x.app === curApp ? -1 : 0) - (y.app === curApp ? -1 : 0)).slice(0, 60);
    out.replaceChildren(...items.map((a) => { const l = a.langs[lang] || Object.values(a.langs)[0]; return h('li', h('button', { type: 'button', onclick: () => { done(`help:${a.app}/${a.slug}`); dlg.open = false; } }, appIcon(a.app, 18), h('b', l.title), h('small', `${a.app}/${a.slug}`))); }));
  };
  q.addEventListener('input', draw);
  dlg.addEventListener('sav-after-hide', () => dlg.remove());
  document.body.append(dlg);
  draw();
  requestAnimationFrame(() => { dlg.open = true; setTimeout(() => q.focus(), 80); });
}

/** A screenshot of the page of the app, an uploaded picture, or a new upload. */
async function pickImage(curApp, ins) {
  let imgs = { images: [], missing: [] };
  try { imgs = await api('admin.images'); } catch { /* the shots still work */ }
  const shots = ['d1.jpg', 'd2.jpg', 't1.jpg', 't2.jpg', '1.jpg', '2.jpg'];
  const dlg = h('sav-dialog', { label: t('pick_img_t'), class: 'hpickdlg' });
  const choose = (md) => { ins(md); dlg.open = false; };
  const alt = IT ? 'Che cosa mostra' : 'What it shows';
  const shotGrid = curApp && curApp !== 'savoffice' ? h('div.himgs', shots.map((f) => {
    const img = h('img', { src: `/assets/projects/${curApp}/${f}`, alt: f, loading: 'lazy', onerror: (e) => e.target.closest('button')?.remove() });
    return h('button', { type: 'button', onclick: () => choose(`![${alt}](shot:${curApp}/${f} "")`) }, img, h('small', f));
  })) : null;
  const mine = imgs.images.filter((x) => x.name.startsWith(curApp + '/') || x.name.startsWith('upload/'));
  const upGrid = h('div.himgs', mine.map((x) => h('button', { type: 'button', onclick: () => choose(x.name.startsWith('upload/') ? `![${alt}](upload:${x.name} "")` : `![${alt}](img:${x.name} "")`) }, h('img', { src: x.url, alt: x.name, loading: 'lazy' }), h('small', x.name))));
  const name = h('sav-input', { label: t('pick_name'), placeholder: 'share-dialog', pattern: '[a-z0-9][a-z0-9-]*' });
  const file = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif', hidden: true });
  const upB = h('sav-button', { variant: 'primary', onclick: () => file.click() }, h('sav-icon', { slot: 'prefix', name: 'upload' }), t('pick_new'));
  file.addEventListener('change', async () => {
    if (!file.files[0]) return;
    const n = (name.value || '').trim();
    if (n && !/^[a-z0-9][a-z0-9-]*$/.test(n)) { toast(t('bad_slug'), 'danger'); return; }
    upB.setAttribute('loading', '');
    try {
      const fd = new FormData();
      fd.append('file', file.files[0]);
      fd.append('name', n ? `${curApp}/${n}` : '');
      const r = await api('admin.upload', { form: fd });
      choose(r.markdown.replace('![]', `![${alt}]`));
    } catch (e) { toast(t('error', { e: say(e) }), 'danger'); }
    upB.removeAttribute('loading');
  });
  dlg.append(h('p.muted', t('pick_img_p')),
    shotGrid ? [h('h4', t('pick_shots')), shotGrid] : null,
    mine.length ? [h('h4', t('pick_up')), upGrid] : null,
    h('h4', t('pick_new')), h('div.hupnew', name, upB, file));
  dlg.addEventListener('sav-after-hide', () => dlg.remove());
  document.body.append(dlg);
  requestAnimationFrame(() => { dlg.open = true; });
}

// ---------------------------------------------------------------- what readers wrote

async function feedback(filter, fApp, fSlug) {
  app.replaceChildren(...skeleton('feedback'));
  let rows;
  try {
    await loadList();
    rows = (await api('admin.feedback', { query: { filter, app: fApp, slug: fSlug } })).feedback;
  } catch (e) { return fatal(e); }
  const go = (f, ap = fApp, sl = fSlug) => { location.hash = `#/feedback/${f}${ap ? '/' + ap : ''}${sl ? '/' + sl : ''}`; };
  const tabs = h('div.hseg.hfseg', { role: 'tablist' }, [['new', t('fb_new')], ['comments', t('fb_comments')], ['all', t('fb_all')]].map(([k, l]) =>
    h('button', { type: 'button', role: 'tab', 'aria-selected': String(k === filter), onclick: () => go(k) }, l)));
  const appSel = select(t('f_app'), [['', t('all_apps')], ...state.apps.map((a) => [a.slug, a.name])], fApp, (v) => go(filter, v, ''), { searchable: true });
  const items = rows.length ? h('ul.hfb', rows.map((r) => {
    const done = h('sav-checkbox', { checked: r.done || null }, t('fb_done'));
    done.addEventListener('change', async () => {
      try {
        await api('admin.feedback.done', { body: { id: r.id, done: done.checked } });
        r.done = done.checked;
        if (state.list) state.list.fresh = Math.max(0, state.list.fresh + (done.checked ? -1 : 1));
        li.classList.toggle('done', r.done);
      } catch (e) { toast(t('error', { e: say(e) }), 'danger'); done.checked = r.done; }
    });
    const li = h(`li.set${r.done ? '.done' : ''}`,
      h('header', h('a.hfa', { href: `#/edit/${r.app}/${r.slug}/${r.lang}`, title: t('fb_open') }, appIcon(r.app, 20), h('b', r.title), h('small', r.lang.toUpperCase())),
        h('sav-rating', { value: String(r.stars), readonly: true, style: '--size: 1.05rem', 'aria-label': `${r.stars}/5` })),
      r.comment ? h('p.hcomment', r.comment) : null,
      h('footer', h('small.muted', date(r.updated_at), ' · ', r.name ? `${r.name}${r.email ? ` <${r.email}>` : ''}` : t('fb_anon')),
        h('a', { href: guideUrl(r.app, r.slug, r.lang), target: '_blank' }, t('view')), r.comment ? done : null));
    return li;
  })) : h('sav-empty-state', { icon: 'circle-check', heading: t('fb_none') });
  app.replaceChildren(nav('feedback'), h('div.hfilters', tabs, appSel, fSlug ? h('sav-chip', { removable: true, onremove: () => go(filter, fApp, '') }, fSlug) : null), items);
}

// ---------------------------------------------------------------- the pictures

async function images() {
  app.replaceChildren(...skeleton('images'));
  let j;
  try { await loadList(); j = await api('admin.images'); } catch (e) { return fatal(e); }
  state.missingImages = j.missing.length;

  const upload = async (name, btn) => {
    const file = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif' });
    file.addEventListener('change', async () => {
      if (!file.files[0]) return;
      btn?.setAttribute('loading', '');
      try {
        const fd = new FormData();
        fd.append('file', file.files[0]);
        fd.append('name', name);
        await api('admin.upload', { form: fd });
        toast(t('im_uploaded'), 'success');
        images();
      } catch (e) { toast(t('error', { e: say(e) }), 'danger'); btn?.removeAttribute('loading'); }
    });
    file.click();
  };
  const arts = (list) => list.map((x) => { const [ap, sl] = x.split('/'); return h('a', { href: `#/edit/${ap}/${sl}/${IT ? 'it' : 'en'}` }, x); });
  const join = (els) => els.flatMap((e, i) => (i ? [', ', e] : [e]));

  const missing = j.missing.length ? h('ul.hmiss', j.missing.map((m) => {
    const b = h('sav-button', { size: 'sm', variant: 'primary' }, h('sav-icon', { slot: 'prefix', name: 'upload' }), t('im_upload'));
    b.addEventListener('click', () => upload(m.name, b));
    return h('li', h('div', h('code', m.name), m.how ? h('p', m.how) : null, m.articles.length ? h('small.muted', join(arts(m.articles))) : null), b);
  })) : h('p.muted', t('im_missing_none'));

  const have = j.images.length ? h('ul.hhave', j.images.map((x) => {
    const md = x.name.startsWith('upload/') ? `![](upload:${x.name})` : `![](img:${x.name})`;
    return h('li.set',
      h('a', { href: x.url, target: '_blank' }, h('img', { src: x.url, alt: x.name, loading: 'lazy' })),
      h('div', h('code', x.name),
        h('small.muted', x.in === 'file' ? t('im_in_file') : `${x.width}×${x.height} · ${num(x.bytes / 1024)} KB`),
        h('small', x.articles.length ? [t('im_used', { l: '' }), ...join(arts(x.articles))] : t('im_unused'))),
      h('div.btns',
        h('sav-copy-button', { value: md, label: t('im_copy') }),
        x.in === 'db' ? h('sav-button', { size: 'sm', appearance: 'ghost', variant: 'danger', label: t('del'), title: t('del'), onclick: async () => {
          if (!(await confirmBox(t('im_del_t'), t('im_del_p'), t('del')))) return;
          try { await api('admin.image.delete', { body: { name: x.name } }); images(); } catch (e) { toast(t('error', { e: say(e) }), 'danger'); }
        } }, h('sav-icon', { name: 'trash' })) : null));
  })) : h('p.muted', t('im_have_none'));

  const free = h('sav-button', { appearance: 'outline', variant: 'neutral' }, h('sav-icon', { slot: 'prefix', name: 'upload' }), t('im_upload_free'));
  free.addEventListener('click', () => upload('', free));
  app.replaceChildren(nav('images'),
    h('section.set.hims', h('header', h('h3', t('im_missing')), h('sav-badge', { variant: j.missing.length ? 'warning' : 'success', pill: true }, String(j.missing.length))), missing),
    h('section.set.hims', h('header', h('h3', t('im_have')), free), have));
}

start();
