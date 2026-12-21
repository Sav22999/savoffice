/**
 * SavAuthenticator — the app: start and addresses.
 *   #/ the codes · #/favourites · #/trash · #/settings[/<section>] · #/changelog
 *   #/welcome, #/signin, #/signup, #/verify/<token>, #/reset/<token>
 *
 * The codes of two-step verification of any site (TOTP, HOTP, Steam), kept in the account and encrypted in this browser
 * with the Vault of SavDrive (vault.js): the server keeps only blocks it cannot read. Only an account can use it, never a
 * guest. Without a connection the codes still work: the service worker keeps the last answers (encrypted as they are), and
 * the clock of the server is remembered (store.js now()).
 *
 * EXPERIMENT_MASTERS_ONLY in lib/bootstrap.php (told to the app by auth.config as mastersOnly), when on, keeps it to the
 * master admins; the others then see account.js adminOnly.
 */
import { btn, empty, errText, fail, h, primary, put, toast } from './ui.js';
import { registerIcons } from './icons.js';
import { getLang, setLang, t } from './i18n.js';
import { S, api, loadRaw } from './store.js';
import { adminOnly, commands, applyTheme, go, land, reset, setUser, unverified, verify } from './account.js';
import { isOpen, openAll } from './vault.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';

const root = document.getElementById('app');
let leave = null, turn = 0;
const shut = () => S.config?.mastersOnly !== false && !S.user?.master; // the experiment is not open to this account

/** The settings and the codes of the account (encrypted; opened when the Vault opens). */
async function start() {
  await loadRaw();
  if (isOpen()) await openAll();
  applyTheme();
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
      // signed in to SavSchedules before this folder got the cookie of the suite: SavSchedules hands its session over
      if (!me.user) { const r = await fetch('../savschedules/api/?r=auth.me', { cache: 'no-store' }).then((x) => x.json()).catch(() => null); if (r?.user) me = await api('auth.me'); }
      if (me.user) setUser(me.user, me.csrf);
    }
  } catch (e) {
    S.config = { installed: false, down: true };
    if (e.code !== 'network') console.error(e);
  }
  window.Identity?.setup({ name: 'SavAuthenticator', lang: getLang, accent: '#0E6F86', accept: 'acceptTerms', acceptUrl: () => 'terms.html', body: () => ({ lang: getLang() }) });
  const next = sessionStorage.getItem('savauthenticator-next');
  if (S.user?.verified && next) { sessionStorage.removeItem('savauthenticator-next'); if (/^(#\/?(signin|signup|welcome)?)?$/.test(location.hash)) history.replaceState(null, '', next); }
  // a file dropped anywhere on the home opens (SavOffice.dropOpen)
  window.SavOffice?.dropOpen?.({ accept: '.json,.txt,.2fas,.csv,.pdf,image/*', add: true, multiple: true, fail, when: () => S.user?.verified && S.loaded && !shut() && !/^#\/(trash|settings|changelog|verify|reset|signin|signup)\b/.test(location.hash),
    open: async (files) => (await import('./add.js')).fromDropped(files) });
  addEventListener('hashchange', route);
  await route();
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); window.__savauthenticatorInstall = e; });
  navigator.serviceWorker?.addEventListener('message', (e) => { if (e.data?.savoffice === 'offline') S.offline = true; });
}

async function route() {
  const parts = location.hash.split('?')[0].split('/'), [, a = '', b = ''] = parts, n = ++turn;
  const was = leave;
  leave = null;
  try { await was?.(); } catch { /* a page that left badly */ }
  if (n !== turn) return;
  commands(); // the search of actions (⌘J / Ctrl+J): the screen adds its own
  S.homeQ = ''; // the search of the bar starts empty on every page
  document.querySelectorAll('sav-dialog:not(.keep)').forEach((d) => d.hide?.());
  document.title = 'SavAuthenticator';
  scrollTo(0, 0);
  try {
    if (a === 'verify') return verify(root, b);
    if (a === 'reset') return reset(root, b);
    if (a === 'changelog') { const { changelogScreen } = await import('./changelog.js'); return changelogScreen(root, 'SavAuthenticator'); }
    if (a === 'signin' || a === 'signup') { if (S.user) return go('#/'); leave = land(root, a); return; }
    if (!S.user) { leave = land(root, a === 'welcome' || a === '' ? '' : 'signin'); return; }
    if (!S.user.verified) return unverified(root);
    // only the master admins of SavOffice, while EXPERIMENT_MASTERS_ONLY is on
    if (shut()) return adminOnly(root);
    if (!S.loaded) { shape(kindOf(parts)); try { await start(); } catch (e) { if (e.code === 'not_admin') return adminOnly(root); throw e; } }
    if (n !== turn) return;
    if (a === 'settings') { const { settingsScreen } = await import('./options.js'); return settingsScreen(root, b); }
    const place = a === 'favourites' ? 'favs' : a === 'trash' ? 'trash' : 'codes';
    const { codesScreen } = await import('./codes.js');
    const x = await codesScreen(root, place);
    if (n === turn) leave = x; else x?.();
  } catch (e) {
    if (n !== turn) return;
    if (!e.code) console.error(e);
    const off = e.code === 'network';
    put(root, h('div.wait', empty(off ? 'wifi-off' : 'cloud-off', off ? t('err_offline_page') : errText(e), '', h('div.prow', primary(t('home'), { href: '#/' }), btn(t('retry'), { onclick: () => route() })))));
  }
}

/** The shape of the screen that is coming, while the account and its codes load (once: one already there stays still). The PIN is asked later, on the page of the codes. */
function shape(kind) { if (!root.querySelector(':scope > .skel')) put(root, skeleton(kind)); }
/** Which shape: the settings a column of blocks, the codes a list (each with its letter, its name and its code). */
const kindOf = ([, a = '']) => (a === 'settings' ? 'form' : 'rows');

boot();
export { toast };
