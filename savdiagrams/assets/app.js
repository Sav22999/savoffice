/** SavDiagrams — the app: start and addresses (#/ home · #/recent · #/starred · #/shared · #/templates · #/trash · #/d/<id> a diagram (also of someone
 *  else: shared, or anyone with its link, without an account too) · #/d/<id>/review a reported one, for a master · #/invite/<token> a single-use link ·
 *  #/from-board/<id> a board of SavWhiteboard turned into a diagram · #/settings · #/changelog). */
import { btn, empty, errText, fail, h, primary, put, toast } from './ui.js';
import { registerIcons } from './icons.js';
import { getLang, setLang, t } from './i18n.js';
import { S, api, isGuest } from './store.js';
import { commands, applyTheme, go, land, reset, setUser, unverified, verify } from './account.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';

const root = document.getElementById('app');
let leave = null, turn = 0;
/** While a screen loads, its shape (skeleton.js), unless the same shape is already there. */
const shape = (kind) => { if (!root.querySelector(':scope > .skel-' + kind)) put(root, skeleton(kind)); };
/** The shape of the screen an address leads to: a diagram, a page of settings or of the account, the home. */
const shapeOf = (hash) => (/^#\/d\/./.test(hash) ? 'page' : /^#\/(settings|signin|signup|welcome|verify|reset|changelog|invite)\b/.test(hash) ? 'form' : 'cards');

/** The settings and the list of diagrams of the account. */
async function start() {
  const r = await api('dg.init');
  S.dg = r.prefs && !Array.isArray(r.prefs) ? r.prefs : {};
  S.diagrams = r.diagrams;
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
  window.Identity?.setup({ name: 'SavDiagrams', lang: getLang, accent: '#3A3E45', accept: 'acceptTerms', acceptUrl: () => 'terms.html', body: () => ({ lang: getLang() }) });
  const next = sessionStorage.getItem('savdiagrams-next');
  if (S.user?.verified && next) { sessionStorage.removeItem('savdiagrams-next'); if (/^(#\/?(signin|signup|welcome)?)?$/.test(location.hash)) history.replaceState(null, '', next); }
  // a file dropped anywhere on the home opens (SavOffice.dropOpen)
  window.SavOffice?.dropOpen?.({ accept: '.savdia,.drawio,.xml,.savwhi', fail, when: () => (!S.user || S.user.verified) && !/^#\/(d|from-board|settings|changelog|verify|reset|invite|signin|signup)\b/.test(location.hash),
    open: ([f]) => take({ files: [{ getFile: async () => f }] }) });
  addEventListener('hashchange', route);
  // a .savdia (or .drawio) opened from the files of the device (installed app): it becomes a new diagram
  { window.launchQueue?.setConsumer(take);
    window.SavOffice?.fromDrive?.(take); // a file opened from SavDrive (?savdrive=<id>), given like a file of the device
  }
  route();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}

// (without an account the file opens as a diagram of this visit only: SavOffice.guest)
const take = async (p) => { const f = p.files?.[0]; if (!f) return; S.pendingFile = await f.getFile(); if (!S.user) return openPending(); if (S.user.verified) { if (!S.diagrams.length && !S.dg) await start(); openPending(); } };

async function openPending() {
  const f = S.pendingFile;
  if (!f) return;
  S.pendingFile = null;
  const { openFile } = await import('./home.js');
  openFile(f).catch(fail);
}

async function route() {
  // signed in after a guest visit: the diagram that was open comes into the account, as a file of the device (SavOffice.guest)
  if (S.user?.verified) window.SavOffice?.guest?.claim?.(take);
  // #/d/<id>/comments[/<part>]: the link of the email of a comment; the diagram opens with its comments on that part (once)
  { const m = location.hash.match(/^#\/d\/([^/]+)\/comments(?:\/([^/]*))?$/); if (m) { sessionStorage.setItem('savdiagrams-cm', JSON.stringify({ id: m[1], a: decodeURIComponent(m[2] || '') })); history.replaceState(null, '', '#/d/' + m[1]); } }
  const [, a = '', b = '', c = ''] = location.hash.split('/'), n = ++turn;
  leave?.();
  leave = null;
  commands(); // the search of actions (⌘J / Ctrl+J): the screen adds its own
  document.querySelectorAll('sav-dialog').forEach((d) => d.hide?.());
  document.body.classList.toggle('onboard', a === 'd');
  document.title = 'SavDiagrams';
  try {
    if (a === 'verify') return verify(root, b);
    if (a === 'reset') return reset(root, b);
    if (a === 'changelog') { const { changelogScreen } = await import('./changelog.js'); return changelogScreen(root, 'SavDiagrams'); }
    if (a === 'signin' || a === 'signup') { if (S.user) return go('#/'); leave = land(root, a); return; }
    // without an account: a diagram of this visit only, kept in memory while the page is open (SavOffice.guest)
    if (!S.user && a === 'd' && isGuest(b)) { const { editorScreen } = await import('./editor.js'); const x = await editorScreen(root, b); if (n === turn) leave = x; else x?.(); return; }
    // a single-use link: signed in, the diagram comes into the account (invite.accept); otherwise first the sign-in
    if (a === 'invite' && b) {
      if (!S.user?.verified) { sessionStorage.setItem('savdiagrams-next', location.hash); toast(t('invite_text'), 'primary', { duration: 8000 }); if (!S.user) leave = land(root, 'signin'); else unverified(root); return; }
      try { return go('#/d/' + (await api('invite.accept', { token: b })).diagram); } catch (e) { fail(e); return go('#/'); }
    }
    // without an account: a diagram anyone with the link can look at (otherwise the sign-in, then back to it)
    if (!S.user && a === 'd' && b) {
      try { shape('page'); const { editorScreen } = await import('./editor.js'); const x = await editorScreen(root, b); if (n === turn) leave = x; else x?.(); return; } catch (e) {
        if (n !== turn) return;
        if (e.code !== 'diagram_signin' && e.code !== 'not_found') throw e;
        sessionStorage.setItem('savdiagrams-next', location.hash); toast(t('err_diagram_signin'), 'primary'); leave = land(root, 'signin'); return;
      }
    }
    if (!S.user) { leave = land(root, a === 'welcome' || a === '' ? '' : 'signin'); return; }
    if (!S.user.verified) return unverified(root);
    if (!S.dg) await start();
    if (S.pendingFile) return openPending();
    if (a === 'settings') { scrollTo(0, 0); const { settingsScreen } = await import('./options.js'); return settingsScreen(root, b); }
    if (a === 'from-board' && b) { const { convertBoard } = await import('./home.js'); return await convertBoard(b); }
    if (a === 'd' && b) { shape('page'); const { editorScreen } = await import('./editor.js'); const x = await editorScreen(root, b, { review: c === 'review' }); if (n === turn) leave = x; else x?.(); return; }
    const { homeScreen } = await import('./home.js');
    const x = homeScreen(root, ['trash', 'templates', 'starred', 'recent', 'shared'].includes(a) ? a : '');
    if (n === turn) leave = x; else x?.();
  } catch (e) {
    if (n !== turn) return;
    if (!e.code) console.error(e);
    document.body.classList.remove('onboard');
    // a diagram of a guest visit after a reload (or gone with the page): it was never saved
    if (e.code === 'guest_gone') { const { newDiagram } = await import('./home.js'); return void put(root, h('div.wait', empty('cloud-off', t('guest_gone'), t('guest_gone_t'), h('div.prow', primary(t('new_diagram'), { icon: 'plus', onclick: () => newDiagram() }), btn(t('sign_up'), { href: '#/signup' }), btn(t('home'), { appearance: 'ghost', href: '#/' }))))); }
    put(root, h('div.wait', empty('workflow', errText(e), '', h('div.prow', primary(t('home'), { href: '#/' }), btn(t('retry'), { onclick: () => route() })))));
  }
}

boot();
