/** SavTrackers — the app: start and addresses. No other module imports this one. */
import { btn, empty, errText, h, primary, put, waiting } from './ui.js';
import { registerIcons } from './icons.js';
import { getLang, setLang, t } from './i18n.js';
import { S, api, loadHome } from './store.js';
import { commands, applyTheme, go, land, reset, setUser, unverified, verify } from './account.js';

const root = document.getElementById('app');
let leave = null, turn = 0;
/** The skeleton of an address: an item, the settings, a tracker or the home; none for the pages of the account (sign in, verify, what's new). */
const kindOf = ([a = '', , c = '', d = '']) => (['verify', 'reset', 'signin', 'signup', 'welcome', 'changelog'].includes(a) ? '' : a === 'settings' ? 'form' : a === 'si' || ((a === 't' || a === 's') && c === 'i' && d) ? 'split' : 'cards');

/**
 * Addresses:  #/ (the trackers)  #/t/<tracker>[/<view>] (a tracker: grid, list, timeline, map, stats, progress)
 *             #/t/<tracker>/i/<item>[/edit] (an item)  #/t/<tracker>/fields (the tracker with its Fields panel open)
 *             #/s/<link>[/i/<item>] (a tracker by its read-only link, also without an account)  #/si/<link> (an item by
 *             its own read-only link)  #/settings/<section>  #/welcome  #/signin  #/signup  #/verify/<token>
 *             #/reset/<token>  #/changelog (what's new)
 */
async function boot() {
  registerIcons();
  setLang(getLang());
  applyTheme();
  waiting(root, kindOf(location.hash.replace(/^#\/?/, '').split('/'))); // at once, while the account is asked for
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
  window.Identity?.setup({ name: 'SavTrackers', lang: getLang, accent: '#a828a0', accept: 'acceptTerms', acceptUrl: () => 'terms.html', body: () => ({ lang: getLang() }) });
  const next = sessionStorage.getItem('savtrackers-next');
  if (S.user?.verified && next) { sessionStorage.removeItem('savtrackers-next'); if (/^(#\/?(signin|signup|welcome)?)?$/.test(location.hash)) history.replaceState(null, '', next); }
  // a .savtra dropped anywhere on the home opens as a new tracker (SavOffice.dropOpen)
  window.SavOffice?.dropOpen?.({ accept: '.savtra', fail: (e) => import('./ui.js').then((m) => m.fail(e)), when: () => S.user?.verified && S.ready && /^(#\/?(recent|starred)?)?$/.test(location.hash),
    open: ([f]) => import('./backup.js').then((m) => m.restore(f)) });
  addEventListener('hashchange', route);
  // a .savtra opened from the files of the device (installed app) or from SavDrive (?savdrive=<id>): it becomes a new
  // tracker, at once when signed in, else once the home opens after signing in (home.js takes S.pendingFile)
  { const take = async (p) => { const f = p.files?.[0]; if (!f) return; const file = await f.getFile(); if (S.user?.verified) import('./backup.js').then((m) => m.restore(file)); else S.pendingFile = file; };
    window.launchQueue?.setConsumer(take);
    window.SavOffice?.fromDrive?.(take);
  }
  route();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}

/** A screen that returns what to do when it is left (or a promise of it). */
async function show(n, run) {
  const x = await run();
  if (n === turn) leave = typeof x === 'function' ? x : null; else if (typeof x === 'function') x();
}

// «return await show()»: a bare «return show()» in the try would let its errors (a tracker not found) past the catch
async function route() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').map((x) => decodeURIComponent(x));
  const [a = '', b = '', c = '', d = '', e = ''] = parts, n = ++turn;
  leave?.();
  leave = null;
  commands();
  document.querySelectorAll('sav-dialog, sav-drawer').forEach((x) => x.hide?.());
  document.title = 'SavTrackers';
  try {
    if (a === 'verify') return verify(root, b);
    if (a === 'reset') return reset(root, b);
    if (a === 'changelog') { const { changelogScreen } = await import('./changelog.js'); return changelogScreen(root, 'SavTrackers'); }
    if (a === 'signin' || a === 'signup') { if (S.user) return go('#/'); leave = land(root, a); return; }
    // the read-only links open for everybody, with or without an account
    if (a === 's' && b) {
      if (c === 'i' && d) { const { itemScreen } = await import('./item.js'); return await show(n, () => itemScreen(root, { s: b }, d, false)); }
      const { trackerScreen } = await import('./tracker.js');
      return await show(n, () => trackerScreen(root, { s: b }, c));
    }
    if (a === 'si' && b) { const { itemScreen } = await import('./item.js'); return await show(n, () => itemScreen(root, { si: b }, '', false)); }
    if (!S.user) { leave = land(root, a === 'welcome' || a === '' ? '' : 'signin'); return; }
    if (!S.user.verified) return unverified(root);
    if (!S.ready) { waiting(root, kindOf(parts)); await loadHome(); applyTheme(); if (n !== turn) return; }
    if (a === 'settings') { scrollTo(0, 0); const { settingsScreen } = await import('./options.js'); return settingsScreen(root, b); }
    if (a === 't' && b) {
      if (c === 'i' && d) { const { itemScreen } = await import('./item.js'); return await show(n, () => itemScreen(root, { id: b }, d, e === 'edit')); }
      const { trackerScreen } = await import('./tracker.js');
      return await show(n, () => trackerScreen(root, { id: b }, c === 'fields' ? '' : c, c === 'fields' ? 'fields' : ''));
    }
    const { homeScreen } = await import('./home.js');
    return await show(n, () => homeScreen(root, ['recent', 'starred', 'trash'].includes(a) ? a : ''));
  } catch (x) {
    if (n !== turn) return;
    if (!x.code) console.error(x);
    put(root, h('div.wait', empty('circle-alert', errText(x), '', h('div.prow', primary(t('home'), { href: S.user ? '#/' : '#/welcome' }), btn(t('retry'), { onclick: () => route() })))));
  }
}

boot();
