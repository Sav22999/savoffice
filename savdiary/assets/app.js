/**
 * SavDiary — the app: start and addresses.
 *   #/ the diary · #/calendar[/YYYY-MM] · #/stats[/30|90|365|all] · #/favourites · #/trash
 *   #/page/<uid> a page · #/new/<YYYY-MM-DD> a new page of that day
 *   #/settings[/<section>] · #/changelog · #/welcome, #/signin, #/signup, #/verify/<token>, #/reset/<token>
 *
 * A personal diary: every page has its day, its text, its mood, its emotions, a colour, the parts of the body where
 * something is felt, energy, sleep, weather, places, people, tags and photos. It is kept in the account and encrypted in
 * this browser with the Vault of SavDrive (vault.js): the server keeps only blocks it cannot read, so the calendar, the
 * search and the statistics are all made here. Only an account can use it, never a guest. Without a connection the pages
 * can still be read (the service worker keeps the last answers, encrypted as they are); writing needs the network.
 *
 * EXPERIMENT_MASTERS_ONLY in lib/bootstrap.php (told to the app by auth.config as mastersOnly), when on, keeps it to the
 * master admins; the others then see account.js adminOnly.
 */
import { btn, empty, errText, h, primary, put, toast } from './ui.js';
import { registerIcons } from './icons.js';
import { getLang, setLang, t } from './i18n.js';
import { S, api, loadRaw } from './store.js';
import { adminOnly, commands, applyTheme, go, land, reset, setUser, unverified, verify } from './account.js';
import { isOpen, openAll } from './vault.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';

const root = document.getElementById('app');
let leave = null, turn = 0;
const shut = () => S.config?.mastersOnly !== false && !S.user?.master; // the experiment is not open to this account
// the shape of the screen that is coming while it loads, padded as the screens are; put once, so the same skeleton never
// fades in twice (from the start of the app to the screen that waits for its data)
function waiting(kind) {
  if (!kind || root.querySelector(`:scope > div > .skel-${kind}`)) return;
  put(root, h('div', { style: 'padding:.6rem clamp(.8rem, 2vw, 1.6rem)' }, skeleton(kind)));
}
/** The skeleton of an address: the calendar, a page or the settings, the diary; none for the pages of the account (sign in,
 * verify, what's new). Every screen is drawn over all of #app, so the one that comes (the Vault closed included) replaces it. */
const kindOf = (a) => (['verify', 'reset', 'signin', 'signup', 'welcome', 'changelog'].includes(a) ? '' : a === 'calendar' ? 'calendar' : a === 'page' || a === 'new' || a === 'settings' ? 'form' : 'cards');

/** The settings and the pages of the account (encrypted; opened when the Vault opens). */
async function start() {
  await loadRaw();
  if (isOpen()) await openAll();
  applyTheme();
}

async function boot() {
  registerIcons();
  setLang(getLang());
  applyTheme();
  waiting(kindOf(location.hash.split('?')[0].split('/')[1] || '')); // at once, while the account is asked for
  try {
    S.config = await api('auth.config');
    if (S.config.installed) {
      let me = await api('auth.me');
      // signed in to SavSchedules before this folder got the cookie of the suite: SavSchedules hands its session over
      if (!me.user) { const r = await fetch('../savschedules/api/?r=auth.me', { cache: 'no-store' }).then((x) => x.json()).catch(() => null); if (r?.user) me = await api('auth.me'); }
      if (me.user) setUser(me.user, me.csrf);
    }
  } catch (e) {
    S.config = { installed: false, down: true };
    if (e.code !== 'network') console.error(e);
  }
  window.Identity?.setup({ name: 'SavDiary', lang: getLang, accent: '#8A3F74', accept: 'acceptTerms', acceptUrl: () => 'terms.html', body: () => ({ lang: getLang() }) });
  const next = sessionStorage.getItem('savdiary-next');
  if (S.user?.verified && next) { sessionStorage.removeItem('savdiary-next'); if (/^(#\/?(signin|signup|welcome)?)?$/.test(location.hash)) history.replaceState(null, '', next); }
  addEventListener('hashchange', route);
  // Alt+N: a page for today, from anywhere once signed in
  addEventListener('keydown', (e) => {
    if (e.defaultPrevented || !e.altKey || e.metaKey || e.ctrlKey || !S.user?.verified || document.querySelector('sav-dialog[open]')) return;
    if (e.code === 'KeyN') { e.preventDefault(); import('./model.js').then((m) => go('#/new/' + m.today())); }
    if (e.code === 'KeyL') { e.preventDefault(); import('./vault.js').then((v) => (v.isOpen() ? v.lock() : v.unlock())); }
  });
  await route();
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); window.__savdiaryInstall = e; });
  navigator.serviceWorker?.addEventListener('message', (e) => { if (e.data?.savoffice === 'offline') S.offline = true; });
}

async function route() {
  const parts = location.hash.split('?')[0].split('/'), [, a = '', b = ''] = parts, n = ++turn;
  const was = leave;
  leave = null;
  try { await was?.(); } catch { /* a page that left badly */ }
  if (n !== turn) return;
  commands(); // the search of actions (⌘J / Ctrl+J): the screen adds its own
  if (!['', 'favourites', 'trash'].includes(a)) S.homeQ = ''; // the search of the bar belongs to the lists of pages
  document.querySelectorAll('sav-dialog:not(.keep)').forEach((d) => d.hide?.());
  document.title = 'SavDiary';
  scrollTo(0, 0);
  try {
    if (a === 'verify') return verify(root, b);
    if (a === 'reset') return reset(root, b);
    if (a === 'changelog') { const { changelogScreen } = await import('./changelog.js'); return changelogScreen(root, 'SavDiary'); }
    if (a === 'signin' || a === 'signup') { if (S.user) return go('#/'); leave = land(root, a); return; }
    if (!S.user) { leave = land(root, a === 'welcome' || a === '' ? '' : 'signin'); return; }
    if (!S.user.verified) return unverified(root);
    // only the master admins of SavOffice, while EXPERIMENT_MASTERS_ONLY is on
    if (shut()) return adminOnly(root);
    if (!S.loaded) {
      waiting(kindOf(a)); // while the pages arrive (the Vault, when closed, asks for its PIN afterwards, in the screen that replaces it)
      try { await start(); } catch (e) { if (e.code === 'not_admin') return adminOnly(root); throw e; }
    }
    if (n !== turn) return;
    if (a === 'settings') { const { settingsScreen } = await import('./options.js'); return settingsScreen(root, b); }
    let x;
    if (a === 'page' || a === 'new') { const { editorScreen } = await import('./editor.js'); x = await editorScreen(root, a === 'page' ? b : null, a === 'new' ? b : null); }
    else {
      S.from = location.hash.split('?')[0] || '#/'; // where a page opened from here goes back to
      if (a === 'calendar') { const { calendarScreen } = await import('./calendar.js'); x = calendarScreen(root, b); }
      else if (a === 'stats') { const { statsScreen } = await import('./stats.js'); x = statsScreen(root, b); }
      else { const { diaryScreen } = await import('./diary.js'); x = await diaryScreen(root, a === 'favourites' ? 'favs' : a === 'trash' ? 'trash' : 'diary'); }
    }
    if (n === turn) leave = x; else await x?.();
  } catch (e) {
    if (n !== turn) return;
    if (!e.code) console.error(e);
    const off = e.code === 'network';
    put(root, h('div.wait', empty(off ? 'wifi-off' : 'cloud-off', off ? t('err_offline_page') : errText(e), '', h('div.prow', primary(t('home'), { href: '#/' }), btn(t('retry'), { onclick: () => route() })))));
  }
}

boot();
export { toast };
