/** SavBooks — the app: start and addresses. No other module imports this one.
 *  #/d/<id> opens a book to write it, #/r/<id> to read it (reader.js); who can only read it goes from the first to the second,
 *  unless the address ends with /pages (the pages to print and the personal notes).
 *  #/e/<id> reads an EPUB of somebody else (the shelf «To read», shelf.js).
 *  #/from/<id> makes a new book from that document of SavDocuments (the button "Make an e-book" there leads here). */
import { btn, empty, errText, fail, h, primary, put, toast } from './ui.js';
import { registerIcons } from './icons.js';
import { getLang, setLang, t } from './i18n.js';
import { S, api, keep, local, offline, openBook } from './store.js';
import { commands, applyTheme, go, land, reset, setUser, unverified, verify } from './account.js';
import { openFile } from './actions.js';
import { ACCEPT } from './files.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';
import { undoKeys, undoSetup } from '../../assets/savoffice/undo.js';

const root = document.getElementById('app');
// the shape of the screen that is coming while it loads, padded as the screens are; put once, so the same skeleton never
// fades in twice (from the start of the app to the screen that waits for its data)
function waiting(kind) {
  if (!kind || root.querySelector(`:scope > div > .skel-${kind}`)) return;
  put(root, h('div', { style: 'padding:.6rem clamp(.8rem, 2vw, 1.6rem)' }, skeleton(kind)));
}
/** The skeleton of an address: a book (to write, to read, or the one an invitation or a document leads to), the settings,
 * the home; none for the pages of the account (sign in, verify, what's new). */
const kindOf = (a) => (['d', 'r', 'e', 'invite', 'from'].includes(a) ? 'page' : a === 'settings' ? 'form' : ['verify', 'reset', 'signin', 'signup', 'welcome', 'changelog', 'admin'].includes(a) ? '' : 'cards');
let writer = null, leave = null, turn = 0;
const landing = async (mode, note) => { const { heroPages } = await import('./home.js'); leave = land(root, mode, note, heroPages()); };

async function boot() {
  registerIcons();
  // undo (../../assets/savoffice/undo.js): the messages of this app; ⌘/Ctrl+Z only while the list of the home is on screen
  // (never in the editor, which has its own)
  undoSetup({ toast, fail });
  undoKeys(() => !!document.querySelector('.home .hhead'));
  setLang(getLang());
  applyTheme();
  waiting(kindOf(location.hash.split('/')[1] || '')); // at once, while the account is asked for
  try {
    S.config = await api('auth.config');
    if (S.config.installed) { const me = await api('auth.me'); if (me.user) setUser(me.user, me.csrf); else offline.rememberUser(null); }
  } catch (e) {
    // no connection: whoever was signed in here goes on with the copies kept in this browser
    const u = e.code === 'network' ? offline.lastUser() : null;
    if (u) { S.config = { installed: true, offline: true }; S.offline = true; setUser(u); } else S.config = { installed: false, down: true };
    if (e.code !== 'network') console.error(e);
  }
  addEventListener('online', back);
  // highlights and notes of the reader written without a connection
  const marks = () => { if (S.user?.verified && !S.offline && localStorage.getItem('savbooks-marks:' + S.user.id)) import('./marks.js').then((m) => m.waiting.flush()).catch(() => {}); };
  addEventListener('online', () => setTimeout(marks, 1500));
  marks();
  addEventListener('offline', () => { S.offline = true; document.documentElement.classList.add('is-offline'); });
  document.documentElement.classList.toggle('is-offline', !!S.offline);
  window.Identity?.setup({ name: 'SavBooks', lang: getLang, accent: '#2D5084', accept: 'acceptTerms', acceptUrl: () => 'terms.html', body: () => ({ lang: getLang() }) });
  // signed in with SavAccount (the page was left and came back): on to the document that was asked for
  const next = sessionStorage.getItem('savbooks-next');
  if (S.user?.verified && next) { sessionStorage.removeItem('savbooks-next'); if (/^(#\/?(signin|signup|welcome)?)?$/.test(location.hash)) history.replaceState(null, '', next); }
  // a file dropped anywhere on the home opens (SavOffice.dropOpen)
  window.SavOffice?.dropOpen?.({ accept: ACCEPT, fail, when: () => (!S.user || S.user.verified) && !/^#\/(d|r|e|from|settings|admin|changelog|verify|reset|invite|signin|signup)\b/.test(location.hash),
    open: ([f]) => openFile(f, (S.user && +(location.hash.match(/^#\/f\/(\d+)/)?.[1] || 0)) || undefined) }); // into the folder on show
  addEventListener('hashchange', route);
  // the books of a guest visit live only while the page is open (SavOffice.guest)
  local.purgeGuests().catch(() => {});
  // a .savboo or .docx opened from the files of the device (a guest: a book of this visit only)
  { window.launchQueue?.setConsumer(take);
    window.SavOffice?.fromDrive?.(take); // a file opened from SavDrive (?savdrive=<id>), given like a file of the device
  }
  // … or with the Android app: {name, data} in base64
  const pend = S.user?.verified && window.SavBooksAndroid?.pendingFile?.();
  if (pend) { const f = JSON.parse(pend); openFile(new File([Uint8Array.from(atob(f.data), (x) => x.charCodeAt(0))], f.name)).catch(() => {}); }
  route();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}

const take = async (p) => { for (const f of p.files || []) await openFile(await f.getFile()); };
async function route() {
  // the button of a comment email (#/d/<doc>/comments/<thread>): the editor opens its comments at the thread, once (cmLink in write.js)
  { const m = location.hash.match(/^#\/d\/([^/]+)\/comments(?:\/(\d+))?$/); if (m) { sessionStorage.setItem('savbooks-cm', JSON.stringify({ id: m[1], c: +(m[2] || 0) })); history.replaceState(null, '', '#/d/' + m[1]); } }
  // signed in after a guest visit: the book that was open comes into the account (SavOffice.guest)
  if (S.user?.verified) window.SavOffice?.guest?.claim?.(take);
  const [, a = '', b = ''] = location.hash.split('/'), n = ++turn;
  if (writer) { const w = writer; writer = null; w.close(); }
  leave?.();
  leave = null;
  commands(); // the search of actions (⌘J / Ctrl+J): the screen adds its own
  document.querySelectorAll('sav-dialog').forEach((d) => d.hide?.());
  try {
    if (a === 'verify') return verify(root, b);
    if (a === 'reset') return reset(root, b);
    if (a === 'invite') return await invite(b);
    if (a === 'from' && b) return await fromDocument(b);
    if ((a === 'd' || a === 'r') && b) {
      waiting('page');
      const review = location.hash.endsWith('/review'), got = await openBook(b, { review });
      if (n !== turn) return;
      const reads = a === 'r' || (got.data.doc.role === 'viewer' && !got.data.doc.deleted && !review && !location.hash.endsWith('/pages'));
      if (reads && a === 'd') history.replaceState(null, '', '#/r/' + b);
      const w = reads ? await import('./reader.js').then(async (m) => m.openReader(root, b, await m.ownBook(b, got)))
        : await (await import('./write.js')).openWriter(root, b, { got, review, onReload: (x) => { writer = x; } });
      if (n !== turn) w.close(); else writer = w;
      return;
    }
    if (a === 'e' && b) {
      if (!S.user && !b.startsWith('guest-')) { sessionStorage.setItem('savbooks-next', location.hash); return await landing('signin'); }
      waiting('page');
      const [m, got] = await Promise.all([import('./reader.js'), import('./shelf.js').then((x) => x.openEpub(b))]);
      if (n !== turn) return void got.book.close();
      const w = await m.openReader(root, b, await m.shelfBook(b, got));
      if (n !== turn) w.close(); else writer = w;
      return;
    }
    document.title = 'SavBooks';
    if (a === 'changelog') { const { changelogScreen } = await import('./changelog.js'); return changelogScreen(root, 'SavBooks'); }
    if (a === 'signin' || a === 'signup') return S.user ? go('#/') : await landing(a);
    if (!S.user) return await landing(a === '' || a === 'welcome' ? '' : 'signin', a === '' || a === 'welcome' ? null : undefined); // SavBooks works only with an account
    if (a === 'settings') { const { settingsScreen } = await import('./options.js'); return settingsScreen(root, b); }
    // the administration of SavBooks is in SavOffice Admin (../admin/settings/): the menu item and old links go there
    if (a === 'admin' && S.user?.master) { location.replace(`../admin/settings/${getLang() === 'it' ? '?lang=it' : ''}#/savbooks`); return; }
    if (S.user && !S.user.verified) return unverified(root);
    const { home } = await import('./home.js');
    const x = await home(root, a, b);
    if (n === turn) leave = x;
  } catch (e) {
    if (n !== turn) return;
    if (!e.code) console.error(e);
    // a book of a guest visit after a reload: it was never saved
    if (e.code === 'guest_gone') return void put(root, h('div.wait', empty('cloud-off', t('guest_gone'), t('guest_gone_t'), h('div.prow', primary(t('guest_new'), { icon: 'plus', onclick: () => import('./actions.js').then((a) => a.guestNew(t('untitled'))).catch(fail) }), btn(t('l_cta'), { href: '#/signup' }), btn(t('home'), { appearance: 'ghost', href: '#/' })))));
    if (e.code === 'doc_signin') return void landing('signin', h('sav-alert', { variant: 'neutral', heading: t('doc_signin') }, t('doc_signin_text')));
    put(root, h('div.wait', empty('file-text', errText(e), '', h('div.prow', primary(t('home'), { href: '#/' }), btn(t('retry'), { onclick: () => route() })))));
  }
}
/** The connection is back: a fresh session key, then the open document and the home catch up by themselves. */
async function back() {
  document.documentElement.classList.remove('is-offline');
  if (!S.offline) return;
  try {
    const me = await api('auth.me');
    S.offline = false;
    if (me.user) setUser(me.user, me.csrf); else { offline.rememberUser(null); S.user = null; }
    if (!writer || !S.user) route();
  } catch { /* still away */ }
}
/** A document of SavDocuments becomes a new book (the document does not change). */
async function fromDocument(pid) {
  if (!S.user?.verified) { await landing('signin', h('sav-alert', { variant: 'primary', heading: t('sd_title') }, t('from_sd_t'))); sessionStorage.setItem('savbooks-next', location.hash); return; }
  put(root, h('div.wait', h('sav-spinner', { style: 'font-size:2.2rem' }), h('p.muted', t('sd_importing'))));
  try {
    const { fetchSavDocument } = await import('./book.js');
    const id = await keep(await fetchSavDocument(pid));
    toast(t('sd_done'), 'success');
    history.replaceState(null, '', '#/');
    go('#/d/' + id);
  } catch (e) { fail(e); history.replaceState(null, '', '#/'); go('#/'); }
}
async function invite(token) {
  if (!S.user?.verified) { await landing('signin', h('sav-alert', { variant: 'primary', heading: t('invite_open') }, t('invite_text'))); sessionStorage.setItem('savbooks-next', location.hash); return; }
  try { go('#/d/' + (await api('invite.accept', { token })).doc); } catch (e) { fail(e); go('#/'); }
}

boot();
