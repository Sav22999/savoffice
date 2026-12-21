/** SavNotebooks — the app: start and addresses (#/ home · #/recent · #/starred · #/trash · #/tag/<name> the notebooks with a tag · #/n/<id> a notebook · #/settings · #/changelog). */
import { btn, empty, errText, fail, h, primary, put, toast } from './ui.js';
import { registerIcons } from './icons.js';
import { getLang, setLang, t } from './i18n.js';
import { S, api, isGuest } from './store.js';
import { commands, applyTheme, go, land, reset, setUser, unverified, verify } from './account.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';

const root = document.getElementById('app');
let leave = null, turn = 0;
// the shape of the screen that is coming while it loads, padded as the screens are; put once, so the same skeleton never
// fades in twice (from the start of the app to the screen that waits for its data)
function waiting(kind) {
  if (!kind || root.querySelector(`:scope > div > .skel-${kind}`)) return;
  put(root, h('div', { style: 'padding:.6rem clamp(.8rem, 2vw, 1.6rem)' }, skeleton(kind)));
}
/** The skeleton of an address: a notebook, the settings or the home; none for the pages of the account (sign in, verify, what's new). */
const kindOf = (a, b) => (['verify', 'reset', 'signin', 'signup', 'welcome', 'changelog'].includes(a) ? '' : a === 'n' && b ? 'page' : a === 'settings' ? 'form' : 'cards');

/** The settings and the list of notebooks of the account. */
async function start() {
  const r = await api('nb.init');
  S.nb = r.prefs && !Array.isArray(r.prefs) ? r.prefs : {};
  S.notebooks = r.notebooks;
  S.trashDays = r.trashDays || 30;
  applyTheme();
}

async function boot() {
  registerIcons();
  setLang(getLang());
  applyTheme();
  { const [, a = '', b = ''] = location.hash.split('/'); waiting(kindOf(a, b)); } // at once, while the account is asked for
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
  window.Identity?.setup({ name: 'SavNotebooks', lang: getLang, accent: '#8C6A3C', accept: 'acceptTerms', acceptUrl: () => 'terms.html', body: () => ({ lang: getLang() }) });
  const next = sessionStorage.getItem('savnotes-next');
  if (S.user?.verified && next) { sessionStorage.removeItem('savnotes-next'); if (/^(#\/?(signin|signup|welcome)?)?$/.test(location.hash)) history.replaceState(null, '', next); }
  // a file dropped anywhere on the home opens (SavOffice.dropOpen)
  window.SavOffice?.dropOpen?.({ accept: '.savnot', fail, when: () => (!S.user || S.user.verified) && !/^#\/(n|settings|changelog|verify|reset|signin|signup)\b/.test(location.hash),
    open: ([f]) => take({ files: [{ getFile: async () => f }] }) });
  addEventListener('hashchange', route);
  // a .savnot opened from the files of the device (installed app): it becomes a new notebook
  { window.launchQueue?.setConsumer(take);
    window.SavOffice?.fromDrive?.(take); // a file opened from SavDrive (?savdrive=<id>), given like a file of the device
  }
  route();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}

// (without an account the file opens as a notebook of this visit only: SavOffice.guest)
const take = async (p) => { const f = p.files?.[0]; if (!f) return; S.pendingFile = await f.getFile(); if (!S.user) return openPending(); if (S.user.verified) { if (!S.nb) await start(); openPending(); } };

async function openPending() {
  const f = S.pendingFile;
  if (!f) return;
  S.pendingFile = null;
  const { openFile } = await import('./home.js');
  // a file that cannot be read leaves no skeleton of the start behind: the screen of the address is drawn instead
  openFile(f).catch((e) => { fail(e); if (root.querySelector(':scope > div > .skel')) route(); });
}

async function route() {
  // signed in after a guest visit: the notebook that was open comes into the account, as a file of the device (SavOffice.guest)
  if (S.user?.verified) window.SavOffice?.guest?.claim?.(take);
  // #/n/<id>/comments[/<part>]: the link of the email of a comment; the notebook opens with its comments on that part (once)
  { const m = location.hash.match(/^#\/n\/([^/]+)\/comments(?:\/([^/]*))?$/); if (m) { sessionStorage.setItem('savnotes-cm', JSON.stringify({ id: m[1], a: decodeURIComponent(m[2] || '') })); history.replaceState(null, '', '#/n/' + m[1]); } }
  const [, a = '', b = ''] = location.hash.split('/'), n = ++turn;
  leave?.();
  leave = null;
  commands(); // the search of actions (⌘J / Ctrl+J): the screen adds its own
  document.querySelectorAll('sav-dialog').forEach((d) => d.hide?.());
  document.body.classList.toggle('onboard', a === 'n');
  document.title = 'SavNotebooks';
  try {
    if (a === 'verify') return verify(root, b);
    if (a === 'reset') return reset(root, b);
    if (a === 'changelog') { const { changelogScreen } = await import('./changelog.js'); return changelogScreen(root, 'SavNotebooks'); }
    if (a === 'signin' || a === 'signup') { if (S.user) return go('#/'); leave = land(root, a); return; }
    // without an account: a notebook of this visit only, kept in memory while the page is open (SavOffice.guest)
    if (!S.user && a === 'n' && isGuest(b)) { const { notebookScreen } = await import('./notebook.js'); const x = await notebookScreen(root, b); if (n === turn) leave = x; else x?.(); return; }
    if (!S.user) { leave = land(root, a === 'welcome' || a === '' ? '' : 'signin'); return; }
    if (!S.user.verified) return unverified(root);
    // (not with a file to open: that one draws its own screen, or leaves the page as it is when it cannot be read)
    if (!S.nb) { if (!S.pendingFile) waiting(kindOf(a, b)); await start(); }
    if (S.pendingFile) return openPending();
    // a single-use link of a shared notebook (share.js): this account gets in, then the notebook opens
    if (a === 'invite' && b) {
      const r = await api('invite.accept', { token: b });
      S.nb = null; // its list now has the notebook
      toast(t('inv_done'), 'success');
      return go('#/n/' + r.notebook);
    }
    if (a === 'settings') { scrollTo(0, 0); const { settingsScreen } = await import('./options.js'); return settingsScreen(root, b); }
    if (a === 'n' && b) { waiting('page'); const { notebookScreen } = await import('./notebook.js'); const x = await notebookScreen(root, b); if (n === turn) leave = x; else x?.(); return; }
    const { homeScreen } = await import('./home.js');
    const x = a === 'tag' && b ? homeScreen(root, 'tag', decodeURIComponent(b)) : homeScreen(root, a === 'trash' || a === 'starred' || a === 'withme' || a === 'recent' ? a : '');
    if (n === turn) leave = x; else x?.();
  } catch (e) {
    if (n !== turn) return;
    if (!e.code) console.error(e);
    document.body.classList.remove('onboard');
    // a notebook of a guest visit after a reload (or gone with the page): it was never saved
    if (e.code === 'guest_gone') { const { newNotebook } = await import('./home.js'); return void put(root, h('div.wait', empty('cloud-off', t('guest_gone'), t('guest_gone_t'), h('div.prow', primary(t('new_notebook'), { icon: 'plus', onclick: () => newNotebook() }), btn(t('sign_up'), { href: '#/signup' }), btn(t('home'), { appearance: 'ghost', href: '#/' }))))); }
    put(root, h('div.wait', empty('notebook', errText(e), '', h('div.prow', primary(t('home'), { href: '#/' }), btn(t('retry'), { onclick: () => route() })))));
  }
}

boot();
