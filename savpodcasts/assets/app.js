/**
 * SavPodcasts — the app: start and addresses.
 *   #/ home · #/discover[/<words>] · #/library[/<tab>] · #/queue · #/p/<id> a podcast · #/e/<id> an episode
 *   #/settings[/<section>] · #/changelog · #/welcome, #/signin, #/signup, #/verify/<token>, #/reset/<token>
 * The player (assets/player.js) lives in #dock, outside #app: it keeps playing while the pages change.
 */
import { btn, empty, errText, fail, h, primary, put } from './ui.js';
import { registerIcons } from './icons.js';
import { getLang, setLang, t } from './i18n.js';
import { S, api, keep } from './store.js';
import { commands, applyTheme, go, land, reset, setUser, unverified, verify } from './account.js';
import { initPlayer } from './player.js';
import { G, guestOpml, guestStart, guestStop, needAccount } from './guest.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';

const root = document.getElementById('app');
let leave = null, turn = 0;

/** The settings, the podcasts followed and the queue of the account. */
async function start() {
  const r = await api('pod.init');
  S.prefs = r.prefs && !Array.isArray(r.prefs) ? r.prefs : {};
  S.subs = r.subs;
  S.queue = keep(r.queue);
  S.catalog = r.catalog || 'fyyd';
  S.pending = r.pending || 0;
  applyTheme();
  initPlayer().catch(() => {});
}

/** An OPML brought from a guest visit (SavOffice.guest.claim gives it as a file of the device): followed by the account. */
const takeOpml = async (p) => { const { importOpmlText } = await import('./library.js'); for (const f of p.files || []) await importOpmlText(await (await f.getFile()).text(), true).catch(() => {}); };

/**
 * Signed in after a guest visit: the podcasts followed in it are followed by the account now. The OPML kept by
 * SavOffice.guest (signing in from its bar or window, also after a reload) comes first; else the list still in memory.
 */
function bringGuest() {
  guestStop();
  const list = G.subs;
  G.on = false; G.subs = []; G.keys.clear();
  const waiting = window.SavOffice?.guest?.claim?.(takeOpml, { quiet: true }); // it says how many podcasts came itself
  if (!waiting && list.some((p) => p.url)) import('./library.js').then((l) => l.importOpmlText(guestOpml(list), true)).catch(() => {});
}

/** The screens of a guest: Discover, an author or a category, a podcast, an episode; the rest needs an account. */
async function guestRoute(a, b) {
  guestStart();
  if (a === 'p' && b) { const { podcastScreen } = await import('./podcast.js'); return await podcastScreen(root, b); }
  if (a === 'e' && b) { const { episodeScreen } = await import('./episode.js'); return await episodeScreen(root, b); }
  if ((a === 'author' || a === 'category') && b) { const { browseScreen } = await import('./discover.js'); return browseScreen(root, a, b); }
  const blocked = { library: 'nav_library', queue: 'nav_queue', settings: 'settings' }[a];
  if (blocked) history.replaceState(null, '', '#/discover');
  const { discoverScreen } = await import('./discover.js');
  discoverScreen(root, a === 'discover' ? b : '');
  if (blocked) needAccount(t(blocked));
}

async function boot() {
  registerIcons();
  setLang(getLang());
  applyTheme();
  shape(kindOf(location.hash.split('?')[0].split('/'))); // the screen's shape while the account is asked, instead of an empty page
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
  window.Identity?.setup({ name: 'SavPodcasts', lang: getLang, accent: '#3B4B63', accept: 'acceptTerms', acceptUrl: () => 'terms.html', body: () => ({ lang: getLang() }) });
  const next = sessionStorage.getItem('savpodcasts-next');
  if (S.user?.verified && next) { sessionStorage.removeItem('savpodcasts-next'); if (/^(#\/?(signin|signup|welcome)?)?$/.test(location.hash)) history.replaceState(null, '', next); }
  // a file dropped anywhere on the home opens (SavOffice.dropOpen)
  window.SavOffice?.dropOpen?.({ accept: '.opml,.xml', add: true, fail, when: () => (S.user ? S.user.verified && S.prefs : G.on) && !/^#\/(p|e|settings|changelog|verify|reset|signin|signup)\b/.test(location.hash),
    open: async ([f]) => { if (!needAccount(t('import_opml'))) await (await import('./library.js')).importOpmlText(await f.text()); } });
  addEventListener('hashchange', route);
  route();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}

async function route() {
  const [, a = '', b = ''] = location.hash.split('/'), n = ++turn;
  S.turns = turn;
  leave?.();
  leave = null;
  commands(); // the search of actions (⌘J / Ctrl+J): the screen adds its own
  document.querySelectorAll('sav-dialog').forEach((d) => d.hide?.());
  document.querySelector('sav-drawer.plsheet')?.hide?.();
  document.title = 'SavPodcasts';
  scrollTo(0, 0);
  try {
    if (a === 'verify') return verify(root, b);
    if (a === 'reset') return reset(root, b);
    if (a === 'changelog') { const { changelogScreen } = await import('./changelog.js'); return changelogScreen(root, 'SavPodcasts'); }
    if (a === 'signin' || a === 'signup') { if (S.user) return go('#/'); guestStop(); leave = land(root, a); return; }
    // without an account: the first page, or the app as a guest once «Use it without an account» was pressed
    if (!S.user && G.on && a !== 'welcome') return await guestRoute(a, b);
    if (!S.user) { guestStop(); leave = land(root, a === 'welcome' || a === '' ? '' : 'signin'); return; }
    if (!S.user.verified) return unverified(root);
    if (!S.prefs) { shape(kindOf(['', a, b])); await start(); }
    if (n !== turn) return;
    bringGuest();
    if (a === 'settings') { const { settingsScreen } = await import('./options.js'); return settingsScreen(root, b); }
    if (a === 'discover') { const { discoverScreen } = await import('./discover.js'); return discoverScreen(root, b); }
    if ((a === 'author' || a === 'category') && b) { const { browseScreen } = await import('./discover.js'); return browseScreen(root, a, b); }
    if (a === 'library') { const { libraryScreen } = await import('./library.js'); return libraryScreen(root, b); }
    if (a === 'queue') { const { queueScreen } = await import('./queue.js'); return queueScreen(root); }
    if (a === 'p' && b) { const { podcastScreen } = await import('./podcast.js'); return await podcastScreen(root, b); }
    if (a === 'e' && b) { const { episodeScreen } = await import('./episode.js'); return await episodeScreen(root, b); }
    const { homeScreen } = await import('./home.js');
    await homeScreen(root);
  } catch (e) {
    if (n !== turn) return;
    if (!e.code) console.error(e);
    put(root, h('div.wait', empty(e.code === 'not_found' ? 'podcast' : 'cloud-off', errText(e), '', h('div.prow', primary(t('home'), { href: '#/' }), btn(t('retry'), { onclick: () => route() })))));
  }
}

/** The shape of the screen that is coming, while the account and the podcasts followed load (once: one already there stays still). */
function shape(kind) { if (!root.querySelector(':scope > .skel')) put(root, skeleton(kind)); }
/** Which shape: covers for Discover and the Library, a page for an episode, a column of blocks for the settings, the rest a list. */
const kindOf = ([, a = '', b = '']) => (['discover', 'author', 'category', 'library'].includes(a) ? 'cards' : a === 'e' && b ? 'page' : a === 'settings' ? 'form' : 'rows');

boot();
