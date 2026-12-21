/** SavDocuments — the app: start and addresses. No other module imports this one. */
import { btn, empty, errText, fail, h, primary, put, toast } from './ui.js';
import { registerIcons } from './icons.js';
import { getLang, setLang, t } from './i18n.js';
import { S, api, local, offline } from './store.js';
import { commands, applyTheme, go, land, reset, setUser, unverified, verify } from './account.js';
import { ACCEPT, openFile } from './actions.js';
import { undoKeys, undoSetup } from '../../assets/savoffice/undo.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';

const root = document.getElementById('app');
let writer = null, leave = null, turn = 0;
const landing = async (mode, note) => { const { heroPages, tplCount } = await import('./home.js'); leave = land(root, mode, note, heroPages(), tplCount()); };

async function boot() {
  registerIcons();
  // undo (../../assets/savoffice/undo.js): the messages of this app; ⌘/Ctrl+Z only while the list of the home is on screen
  // (never in the editor, which has its own)
  undoSetup({ toast, fail });
  undoKeys(() => !!document.querySelector('.home .hhead'));
  setLang(getLang());
  applyTheme();
  // while the account is asked: the shape of what comes (a document, or the list of the documents), not an empty page
  put(root, h('div', { style: 'padding:0 1rem' }, skeleton(location.hash.startsWith('#/d/') ? 'page' : 'cards')));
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
  addEventListener('offline', () => { S.offline = true; document.documentElement.classList.add('is-offline'); });
  document.documentElement.classList.toggle('is-offline', !!S.offline);
  window.Identity?.setup({ name: 'SavDocuments', lang: getLang, accent: '#4743D0', accept: 'acceptTerms', acceptUrl: () => 'terms.html', body: () => ({ lang: getLang() }) });
  // signed in with SavAccount (the page was left and came back): on to the document that was asked for
  const next = sessionStorage.getItem('savdocuments-next');
  if (S.user?.verified && next) { sessionStorage.removeItem('savdocuments-next'); if (/^(#\/?(signin|signup|welcome)?)?$/.test(location.hash)) history.replaceState(null, '', next); }
  // a file dropped anywhere on the home opens (SavOffice.dropOpen)
  window.SavOffice?.dropOpen?.({ accept: ACCEPT, fail, when: () => (!S.user || S.user.verified) && !/^#\/(d|settings|admin|changelog|verify|reset|invite|signin|signup)\b/.test(location.hash),
    open: ([f]) => openFile(f, (S.user && +(location.hash.match(/^#\/f\/(\d+)/)?.[1] || 0)) || undefined) }); // into the folder on show
  addEventListener('hashchange', route);
  // the documents of a guest visit live only while the page is open (SavOffice.guest)
  local.purgeGuests().catch(() => {});
  // a .savdoc or .docx opened from the files of the device (a guest: a document of this visit only)
  { window.launchQueue?.setConsumer(take);
    window.SavOffice?.fromDrive?.(take); // a file opened from SavDrive (?savdrive=<id>), given like a file of the device
  }
  // … or with the Android app: {name, data} in base64
  const pend = S.user?.verified && window.SavDocumentsAndroid?.pendingFile?.();
  if (pend) { const f = JSON.parse(pend); openFile(new File([Uint8Array.from(atob(f.data), (x) => x.charCodeAt(0))], f.name)).catch(() => {}); }
  route();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}

const take = async (p) => { for (const f of p.files || []) await openFile(await f.getFile()); };
async function route() {
  // the button of a comment email (#/d/<doc>/comments/<thread>): the editor opens its comments at the thread, once (cmLink in write.js)
  { const m = location.hash.match(/^#\/d\/([^/]+)\/comments(?:\/(\d+))?$/); if (m) { sessionStorage.setItem('savdocuments-cm', JSON.stringify({ id: m[1], c: +(m[2] || 0) })); history.replaceState(null, '', '#/d/' + m[1]); } }
  // signed in after a guest visit: the document that was open comes into the account (SavOffice.guest)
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
    if (a === 'd' && b) {
      put(root, h('div', { style: 'padding:0 1rem' }, skeleton('page')));
      const { openWriter } = await import('./write.js');
      const w = await openWriter(root, b, { review: location.hash.endsWith('/review'), onReload: (x) => { writer = x; } });
      if (n !== turn) w.close(); else writer = w;
      return;
    }
    document.title = 'SavDocuments';
    if (a === 'changelog') { const { changelogScreen } = await import('./changelog.js'); return changelogScreen(root, 'SavDocuments'); }
    if (a === 'signin' || a === 'signup') return S.user ? go('#/') : await landing(a);
    if (!S.user) return await landing(a === '' || a === 'welcome' ? '' : 'signin', a === '' || a === 'welcome' ? null : undefined); // SavDocuments works only with an account
    if (a === 'settings') { const { settingsScreen } = await import('./options.js'); return settingsScreen(root, b); }
    // the administration of SavDocuments is in SavOffice Admin (../admin/settings/): the menu item and old links go there
    if (a === 'admin' && S.user?.master) { location.replace(`../admin/settings/${getLang() === 'it' ? '?lang=it' : ''}#/savdocuments`); return; }
    if (S.user && !S.user.verified) return unverified(root);
    const { home } = await import('./home.js');
    const x = await home(root, a, b);
    if (n === turn) leave = x;
  } catch (e) {
    if (n !== turn) return;
    if (!e.code) console.error(e);
    // a document of a guest visit after a reload: it was never saved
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
async function invite(token) {
  if (!S.user?.verified) { await landing('signin', h('sav-alert', { variant: 'primary', heading: t('invite_open') }, t('invite_text'))); sessionStorage.setItem('savdocuments-next', location.hash); return; }
  try { go('#/d/' + (await api('invite.accept', { token })).doc); } catch (e) { fail(e); go('#/'); }
}

boot();
