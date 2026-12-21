/** SavWhiteboard — the app: start and addresses (#/ home · #/recent · #/starred · #/templates · #/trash · #/b/<id> a board, also
 *  without an account when it is open to anyone with its link · #/invite/<token> a single-use link · #/settings · #/changelog). */
import { btn, empty, errText, fail, h, primary, put } from './ui.js';
import { registerIcons } from './icons.js';
import { getLang, setLang, t } from './i18n.js';
import { S, api, isGuestId } from './store.js';
import { commands, applyTheme, go, land, reset, setUser, unverified, verify } from './account.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';

const root = document.getElementById('app');
let leave = null, turn = 0;
/** While a screen loads, its shape (skeleton.js), unless the same shape is already there. */
const shape = (kind) => { if (!root.querySelector(':scope > .skel-' + kind)) put(root, skeleton(kind)); };
/** The shape of the screen an address leads to: a board (its tools and a sheet), a page of settings or of the account, the home. */
const shapeOf = (hash) => (/^#\/b\/./.test(hash) ? 'page' : /^#\/(settings|signin|signup|welcome|verify|reset|changelog|invite)\b/.test(hash) ? 'form' : 'cards');

/** The settings and the list of boards of the account. */
async function start() {
  const r = await api('wb.init');
  S.wb = r.prefs && !Array.isArray(r.prefs) ? r.prefs : {};
  S.boards = r.boards;
  S.shared = r.shared || []; // the boards of others shared with this person
  S.trashDays = r.trashDays || 30;
  applyTheme();
}

async function boot() {
  registerIcons();
  setLang(getLang());
  applyTheme();
  shape(shapeOf(location.hash)); // the page is empty until the account is known: the shape of what is coming
  try {
    S.config = await api('auth.config');
    if (S.config.installed) {
      let me = await api('auth.me');
      // signed in to SavSchedules before the apps shared the session: SavSchedules hands its session over
      if (!me.user) { const r = await fetch('../savschedules/api/?r=auth.me', { cache: 'no-store' }).then((x) => x.json()).catch(() => null); if (r?.user) me = await api('auth.me'); }
      if (me.user) setUser(me.user, me.csrf);
    }
  } catch (e) {
    S.config = { installed: false, down: true };
    if (e.code !== 'network') console.error(e);
  }
  window.Identity?.setup({ name: 'SavWhiteboard', lang: getLang, accent: '#C45A0C', accept: 'acceptTerms', acceptUrl: () => 'terms.html', body: () => ({ lang: getLang() }) });
  const next = sessionStorage.getItem('savwhiteboard-next');
  if (S.user?.verified && next) { sessionStorage.removeItem('savwhiteboard-next'); if (/^(#\/?(signin|signup|welcome)?)?$/.test(location.hash)) history.replaceState(null, '', next); }
  // a file dropped anywhere on the home opens (SavOffice.dropOpen)
  window.SavOffice?.dropOpen?.({ accept: '.savwhi', fail, when: () => (!S.user || S.user.verified) && !/^#\/(b|settings|changelog|verify|reset|signin|signup)\b/.test(location.hash),
    open: ([f]) => take({ files: [{ getFile: async () => f }] }) });
  addEventListener('hashchange', route);
  // a .savwhi opened from the files of the device (installed app): it becomes a new board
  { window.launchQueue?.setConsumer(take);
    window.SavOffice?.fromDrive?.(take); // a file opened from SavDrive (?savdrive=<id>), given like a file of the device
  }
  // … or with the Android app: {name, data} in base64, once (opened when the boards are ready)
  const pend = S.user?.verified && window.SavWhiteboardAndroid?.pendingFile?.();
  if (pend) { try { const f = JSON.parse(pend); S.pendingFile = new File([Uint8Array.from(atob(f.data), (x) => x.charCodeAt(0))], f.name); } catch { /* not a file */ } }
  route();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}

/** A .savwhi given like a file of the device (installed app, SavDrive, the board of a guest visit after the sign-in): a new board. */
const take = async (p) => { const f = p.files?.[0]; if (!f) return; const file = await f.getFile();
  if (!S.user) { const { openFile } = await import('./home.js'); return openFile(file).catch(fail); } // without an account: a board of a guest visit
  S.pendingFile = file; if (S.user?.verified) { if (!S.boards.length && !S.wb) await start(); openPending(); } };

async function openPending() {
  const f = S.pendingFile;
  if (!f) return;
  S.pendingFile = null;
  const { openFile } = await import('./home.js');
  openFile(f).catch(fail);
}

async function route() {
  // signed in after a guest visit: the board that was open comes into the account (SavOffice.guest)
  if (S.user?.verified) window.SavOffice?.guest?.claim?.(take);
  // #/b/<id>/comments[/<part>]: the link of the email of a comment; the board opens with its comments on that part (once)
  { const m = location.hash.match(/^#\/b\/([^/]+)\/comments(?:\/([^/]*))?$/); if (m) { sessionStorage.setItem('savwhiteboard-cm', JSON.stringify({ id: m[1], a: decodeURIComponent(m[2] || '') })); history.replaceState(null, '', '#/b/' + m[1]); } }
  const [, a = '', b = ''] = location.hash.split('/'), n = ++turn;
  leave?.();
  leave = null;
  commands(); // the search of actions (⌘J / Ctrl+J): the screen adds its own
  document.querySelectorAll('sav-dialog').forEach((d) => d.hide?.());
  document.body.classList.toggle('onboard', a === 'b');
  document.title = 'SavWhiteboard';
  try {
    if (a === 'verify') return verify(root, b);
    if (a === 'reset') return reset(root, b);
    if (a === 'changelog') { const { changelogScreen } = await import('./changelog.js'); return changelogScreen(root, 'SavWhiteboard'); }
    if (a === 'signin' || a === 'signup') { if (S.user) return go('#/'); leave = land(root, a); return; }
    // a guest (no account, SavOffice.guest): the board of this visit, only in the memory of the page
    if (a === 'b' && isGuestId(b) && !S.user) { const { boardScreen } = await import('./board.js'); const x = await boardScreen(root, b); if (n === turn) leave = x; else x?.(); return; }
    // a board open to anyone with its link: looked at without an account (a private one asks to sign in, then opens)
    if (a === 'b' && b && !S.user) {
      shape('page');
      const { boardScreen } = await import('./board.js');
      try { const x = await boardScreen(root, b); if (n === turn) leave = x; else x?.(); return; } catch (e) { if (n !== turn) return; if (e.code !== 'unauthenticated') throw e; }
      sessionStorage.setItem('savwhiteboard-next', '#/b/' + b);
      leave = land(root, 'signin');
      return;
    }
    // a single-use link: first the account, then the board
    if (a === 'invite' && !S.user) { sessionStorage.setItem('savwhiteboard-next', location.hash); leave = land(root, 'signin', h('sav-alert', { variant: 'primary', open: true }, t('invite_signin'))); return; }
    if (!S.user) { leave = land(root, a === 'welcome' || a === '' ? '' : 'signin'); return; }
    if (!S.user.verified) return unverified(root);
    if (!S.wb) await start();
    if (S.pendingFile) return openPending();
    // the single-use link opened with the account: a press takes it (a page that only looks at the address takes nothing)
    if (a === 'invite' && b) return void put(root, h('div.wait', empty('user-plus', t('invite_title'), t('invite_text'), h('div.prow', primary(t('invite_open'), { icon: 'arrow-right', onclick: async () => { const r = await api('wb.invite.accept', { token: b }); S.wb = null; location.replace('#/b/' + r.board); } }), btn(t('home'), { appearance: 'ghost', href: '#/' })))));
    if (a === 'settings') { scrollTo(0, 0); const { settingsScreen } = await import('./options.js'); return settingsScreen(root, b); }
    if (a === 'b' && b) { shape('page'); const { boardScreen } = await import('./board.js'); const x = await boardScreen(root, b); if (n === turn) leave = x; else x?.(); return; }
    const { homeScreen } = await import('./home.js');
    const x = homeScreen(root, a === 'trash' || a === 'templates' || a === 'starred' || a === 'recent' ? a : '');
    if (n === turn) leave = x; else x?.();
  } catch (e) {
    if (n !== turn) return;
    if (!e.code) console.error(e);
    document.body.classList.remove('onboard');
    // a board of a guest visit after a reload: it was never saved
    if (e.code === 'guest_gone') return void put(root, h('div.wait', empty('cloud-off', t('guest_gone'), t('guest_gone_t'), h('div.prow', primary(t('guest_new'), { icon: 'plus', onclick: () => import('./home.js').then((m) => m.newBoard()).catch(fail) }), btn(t('l_cta'), { href: '#/signup' }), btn(t('home'), { appearance: 'ghost', href: '#/' })))));
    put(root, h('div.wait', empty('whiteboard', errText(e), '', h('div.prow', primary(t('home'), { href: '#/' }), btn(t('retry'), { onclick: () => route() })))));
  }
}

boot();
