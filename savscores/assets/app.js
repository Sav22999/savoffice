/** SavScores — the app: start and addresses (#/ home · #/recent · #/starred · #/templates · #/published · #/trash · #/s/<id> a score · #/settings · #/changelog; the Catalogue: ?catalog, ?c=<id>, ?collection=<id>). */
import { btn, empty, errText, fail, h, primary, put, toast } from './ui.js';
import { registerIcons } from './icons.js';
import { getLang, setLang, t } from './i18n.js';
import { S, api, isGuest } from './store.js';
import { commands, applyTheme, go, isCatalog, land, reset, setUser, unverified, verify } from './account.js';

const root = document.getElementById('app');
let leave = null, turn = 0, shown = '';

/** The settings and the list of scores of the account. */
async function start() {
  const r = await api('sc.init');
  S.sc = r.prefs && !Array.isArray(r.prefs) ? r.prefs : {};
  S.scores = r.scores;
  S.trashDays = r.trashDays || 30;
  applyTheme();
}

async function boot() {
  registerIcons();
  setLang(getLang());
  applyTheme();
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
  window.Identity?.setup({ name: 'SavScores', lang: getLang, accent: '#6B2E3A', accept: 'acceptTerms', acceptUrl: () => 'terms.html', body: () => ({ lang: getLang() }) });
  const next = sessionStorage.getItem('savscores-next');
  if (S.user?.verified && next) { sessionStorage.removeItem('savscores-next'); if (/^(#\/?(signin|signup|welcome)?)?$/.test(location.hash)) history.replaceState(null, '', next); }
  // a file dropped anywhere on the home opens (SavOffice.dropOpen)
  window.SavOffice?.dropOpen?.({ accept: '.savsco,.musicxml,.mxl,.xml', fail, when: () => (!S.user || S.user.verified) && !/^#\/(s|settings|changelog|verify|reset|signin|signup)\b/.test(location.hash),
    open: ([f]) => take({ files: [{ getFile: async () => f }] }) });
  // the hash moves between the pages of the app; the pages of the Catalogue have addresses of their own (?catalog, ?c=…,
  // ?collection=…: account.js, nav), so going back and forth among them comes as popstate. Going back from a page with a
  // hash to one with another search fires both: the second, the same address already drawn, is let go
  addEventListener('hashchange', (e) => { if (e.isTrusted && location.search + location.hash === shown) return; route(); });
  addEventListener('popstate', () => { if (location.search + location.hash !== shown) route(); });
  addEventListener('savscores-nav', () => route());
  // a .savsco (or MusicXML) opened from the files of the device (installed app): it becomes a new score
  { window.launchQueue?.setConsumer(take);
    window.SavOffice?.fromDrive?.(take); // a file opened from SavDrive (?savdrive=<id>), given like a file of the device
  }
  route();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}

// (without an account the file opens as a score of this visit only: SavOffice.guest)
const take = async (p) => { const f = p.files?.[0]; if (!f) return; S.pendingFile = await f.getFile(); if (!S.user) return openPending(); if (S.user.verified) { if (!S.scores.length && !S.sc) await start(); openPending(); } };

async function openPending() {
  const f = S.pendingFile;
  if (!f) return;
  S.pendingFile = null;
  const { openFile } = await import('./home.js');
  openFile(f).catch(fail);
}

async function route() {
  // signed in after a guest visit: the score that was open comes into the account, as a file of the device (SavOffice.guest)
  if (S.user?.verified) window.SavOffice?.guest?.claim?.(take);
  // #/s/<id>/comments[/<part>]: the link of the email of a comment; the score opens with its comments on that part (once)
  { const m = location.hash.match(/^#\/s\/([^/]+)\/comments(?:\/([^/]*))?$/); if (m) { sessionStorage.setItem('savscores-cm', JSON.stringify({ id: m[1], a: decodeURIComponent(m[2] || '') })); history.replaceState(null, '', '#/s/' + m[1]); } }
  const [, a = '', b = ''] = location.hash.split('/'), n = ++turn;
  leave?.();
  leave = null;
  commands(); // the search of actions (⌘J / Ctrl+J): the screen adds its own
  document.querySelectorAll('sav-dialog').forEach((d) => d.hide?.());
  document.body.classList.toggle('onboard', a === 's');
  document.title = 'SavScores';
  try {
    // a page of the Catalogue (catalog.js), for everybody: with a hash of the app (#/signin, #/settings… from its bar) it
    // stops being one, and that page of the app is drawn
    if (isCatalog()) {
      if (/^#\/./.test(location.hash)) {
        if (/^#\/(signin|signup)\b/.test(location.hash)) sessionStorage.setItem('savscores-back', location.search);
        history.replaceState(null, '', location.pathname + location.hash);
      } else {
        shown = location.search + location.hash;
        document.body.classList.remove('onboard');
        if (S.user?.verified && !S.sc) await start().catch(() => {});
        const { catalogScreen } = await import('./catalog.js');
        const x = await catalogScreen(root);
        if (n === turn) leave = x; else x?.();
        return;
      }
    }
    shown = location.search + location.hash;
    if (a === 'verify') return verify(root, b);
    if (a === 'reset') return reset(root, b);
    if (a === 'changelog') { const { changelogScreen } = await import('./changelog.js'); return changelogScreen(root, 'SavScores'); }
    if (a === 'signin' || a === 'signup') { if (S.user) return go('#/'); leave = land(root, a); return; }
    // without an account: a score of this visit only, kept in memory while the page is open (SavOffice.guest)
    if (!S.user && a === 's' && isGuest(b)) { const { editorScreen } = await import('./editor.js'); const x = await editorScreen(root, b); if (n === turn) leave = x; else x?.(); return; }
    if (!S.user) { leave = land(root, a === 'welcome' || a === '' ? '' : 'signin'); return; }
    if (!S.user.verified) return unverified(root);
    if (!S.sc) await start();
    if (S.pendingFile) return openPending();
    // a single-use link of a shared score (share.js): this account gets in, then the score opens
    if (a === 'invite' && b) {
      put(root, h('div.wait', h('sav-spinner'), h('p.muted', t('inv_wait'))));
      const r = await api('invite.accept', { token: b });
      S.sc = null; // its list now has the score
      toast(t('inv_done'), 'success');
      return go('#/s/' + r.score);
    }
    if (a === 'settings') { scrollTo(0, 0); const { settingsScreen } = await import('./options.js'); return settingsScreen(root, b); }
    if (a === 's' && b) { if (!root.querySelector('.skel')) root.innerHTML = window.savSkel?.('editor') || ''; const { editorScreen } = await import('./editor.js'); const x = await editorScreen(root, b); if (n === turn) leave = x; else x?.(); return; }
    const { homeScreen } = await import('./home.js');
    const x = homeScreen(root, a === 'trash' || a === 'templates' || a === 'starred' || a === 'shared' || a === 'withme' || a === 'recent' || a === 'published' ? a : '');
    if (n === turn) leave = x; else x?.();
  } catch (e) {
    if (n !== turn) return;
    if (!e.code) console.error(e);
    document.body.classList.remove('onboard');
    // a score of a guest visit after a reload (or gone with the page): it was never saved
    if (e.code === 'guest_gone') { const { newScore } = await import('./home.js'); return void put(root, h('div.wait', empty('cloud-off', t('guest_gone'), t('guest_gone_t'), h('div.prow', primary(t('new_score'), { icon: 'plus', onclick: () => newScore() }), btn(t('sign_up'), { href: '#/signup' }), btn(t('home'), { appearance: 'ghost', href: '#/' }))))); }
    put(root, h('div.wait', empty('file-music', errText(e), '', h('div.prow', primary(t('home'), { href: '#/' }), btn(t('retry'), { onclick: () => route() })))));
  }
}

boot();
