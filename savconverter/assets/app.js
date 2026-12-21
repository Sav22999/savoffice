/**
 * SavConverter — the app: start and addresses.
 *   #/ the converter · #/history[/document|image|video|audio] the history · #/settings[/<section>] · #/changelog · #/tools (the home, with «All tools» open)
 *   #/welcome, #/signin, #/signup, #/verify/<token>, #/reset/<token>
 *   Files come into the converter from its buttons, dragged anywhere on the page, from the files of the system (installed
 *   app: launchQueue) and from SavDrive or another app of SavOffice (?savdrive=<id>, ?handoff=<key>: SavOffice.fromDrive).
 *
 * Open to every account of SavOffice. EXPERIMENT_MASTERS_ONLY in lib/bootstrap.php (told to the app by auth.config as
 * mastersOnly) can close it again to all but the master admins: the others then see account.js adminOnly.
 *
 * WITHOUT AN ACCOUNT (SavOffice.guest, as in SavPdfs and SavDocuments): «Use it without an account» on the first page, or
 * files opened from the device, start a guest visit: the converter alone, the results downloaded, nothing remembered and
 * nothing sent to SavDrive (what needs an account says so). While the app is an experiment the guest visit opens only on
 * a device where an admin has used it (account.js guestAllowed).
 */
import { btn, empty, errText, h, primary, put, toast } from './ui.js';
import { registerIcons } from './icons.js';
import { getLang, setLang, t } from './i18n.js';
import { S, api, setCounts } from './store.js';
import { adminOnly, commands, applyTheme, go, guestAllowed, guestOn, guestStart, guestStop, land, reset, setUser, unlockGuests, unverified, verify } from './account.js';
import { droppedFiles, enqueue, fromDriveIds } from './files.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';
import { loadSupport } from './support.js';

const root = document.getElementById('app');
let leave = null, turn = 0, pending = [];
/** While a screen loads, its shape (skeleton.js), unless the same shape is already there. */
const shape = (kind) => { if (!root.querySelector(':scope > .skel-' + kind)) put(root, skeleton(kind)); };
/** The shape of the screen an address leads to: the history (a list), the other pages (a column of blocks). */
const shapeOf = (hash) => (/^#\/(history|recent)\b/.test(hash) ? 'rows' : 'form');
const shut = () => S.config?.mastersOnly !== false && !S.user?.master; // the experiment is not open to this account
const canUse = () => !!(S.user?.verified && !shut() && S.prefs) || guestOn();
/** Files of the device (installed app), SavDrive or another app: into the list as soon as the app can take them (without an account: a guest visit). */
const take = async (q) => {
  for (const f of q.files || []) { try { pending.push(await f.getFile()); } catch { /* gone */ } }
  if (pending.length && !S.user && !guestOn() && guestAllowed() && S.config?.installed !== undefined) { guestStart(); return; }
  if (canUse()) flush();
};
const flush = () => { if (!pending.length) return; const list = pending; pending = []; enqueue(list); };

/** The settings and the counts of the account. */
async function start() {
  const r = await api('cv.init');
  S.prefs = r.prefs && !Array.isArray(r.prefs) ? r.prefs : {};
  try { localStorage.setItem('savconverter-prefs', JSON.stringify(S.prefs)); } catch { /* private mode */ }
  setCounts(r);
  applyTheme();
}

async function boot() {
  registerIcons();
  setLang(getLang());
  applyTheme();
  shape(shapeOf(location.hash)); // the page is empty until the account is known: the shape of what is coming
  // what this browser can do, known before the first file comes in (support.js), while the account is asked
  const sup = loadSupport().catch((e) => console.error(e));
  try {
    S.config = await api('auth.config');
    if (S.config.installed) {
      let me = await api('auth.me');
      // signed in to SavSchedules before this folder got the cookie of the suite: SavSchedules hands its session over
      if (!me.user) { const r = await fetch('../savschedules/api/?r=auth.me', { cache: 'no-store' }).then((x) => x.json()).catch(() => null); if (r?.user) me = await api('auth.me'); }
      if (me.user) setUser(me.user, me.csrf);
    }
    if (S.user?.master) unlockGuests(); // an admin here: the guest visit can be tried on this device too
    if (S.user) guestStop();
  } catch (e) {
    S.config = { installed: false, down: true };
    if (e.code !== 'network') console.error(e);
  }
  await sup;
  window.Identity?.setup({ name: 'SavConverter', lang: getLang, accent: '#0B7D47', accept: 'acceptTerms', acceptUrl: () => 'terms.html', body: () => ({ lang: getLang() }) });
  const next = sessionStorage.getItem('savconverter-next');
  if (S.user?.verified && next) { sessionStorage.removeItem('savconverter-next'); if (/^(#\/?(signin|signup|welcome)?)?$/.test(location.hash)) history.replaceState(null, '', next); }
  window.launchQueue?.setConsumer(take);
  addEventListener('hashchange', route);
  dragAnywhere();
  await route();
  // the files of SavDrive once the page is drawn (a big one takes a while: the card of SavOffice.loadPanel shows it coming)
  window.SavOffice?.fromDrive?.(take);
  fromDriveIds(take); // several files of SavDrive at once (?drive=…)
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); window.__savconverterInstall = e; });
  navigator.serviceWorker?.addEventListener('message', (e) => { if (e.data?.savoffice === 'offline') S.offline = true; });
}

/** Files dragged anywhere on the page go into the list of the converter (folders walked), with the veil of every app. */
function dragAnywhere() {
  window.SavOffice?.dropOpen?.({ when: canUse, title: () => t('drop_anywhere'), note: () => t('drop_help'), drop: (e) => droppedFiles(e.dataTransfer).then((all) => enqueue(all)).catch(() => {}) });
}

async function route() {
  const parts = location.hash.split('?')[0].split('/'), [, a = '', b = ''] = parts, n = ++turn;
  const was = leave;
  leave = null;
  try { await was?.(); } catch { /* a page that left badly */ }
  if (n !== turn) return;
  commands(); // the search of actions (⌘J / Ctrl+J): the screen adds its own
  S.homeQ = ''; // the search of the bar starts empty on every page
  document.querySelectorAll('sav-dialog').forEach((d) => d.hide?.());
  document.title = 'SavConverter';
  scrollTo(0, 0);
  try {
    if (a === 'verify') return verify(root, b);
    if (a === 'reset') return reset(root, b);
    if (a === 'changelog') { const { changelogScreen } = await import('./changelog.js'); return changelogScreen(root, 'SavConverter'); }
    if (a === 'signin' || a === 'signup') { if (S.user) return go('#/'); window.SavOffice?.guest?.stop?.(); leave = land(root, a); return; }
    if (!S.user && guestOn() && (a === '' || a === 'convert')) return guestScreen(n);
    if (!S.user) { window.SavOffice?.guest?.stop?.(); leave = land(root, a === 'welcome' || a === '' ? '' : 'signin'); return; }
    if (!S.user.verified) return unverified(root);
    // an experiment: only the master admins of SavOffice, for now
    if (shut()) return adminOnly(root);
    if (!S.prefs) { try { await start(); } catch (e) { if (e.code === 'not_admin') return adminOnly(root); if (e.code !== 'network') throw e; S.prefs = {}; } }
    if (n !== turn) return;
    flush();
    if (a === 'settings') { const { settingsScreen } = await import('./options.js'); return settingsScreen(root, b); }
    // «All tools» is a window over the home (an old link to #/tools opens it there)
    if (a === 'tools') { history.replaceState(null, '', '#/'); const [{ convertScreen }, { toolsDialog }] = await Promise.all([import('./convert.js'), import('./tools.js')]); const x = await convertScreen(root); if (n === turn) { leave = x; toolsDialog(); } else x?.(); return; }
    if (a === 'recent') { const { historyScreen } = await import('./history.js'); const x = await historyScreen(root, 'recent'); if (n === turn) leave = x; else x?.(); return; }
    if (a === 'history') { const { historyScreen } = await import('./history.js'); const x = await historyScreen(root, b || 'all'); if (n === turn) leave = x; else x?.(); return; }
    const { convertScreen } = await import('./convert.js');
    const x = await convertScreen(root);
    if (n === turn) leave = x; else x?.();
  } catch (e) {
    if (n !== turn) return;
    if (!e.code) console.error(e);
    const off = e.code === 'network';
    put(root, h('div.wait', empty(off ? 'wifi-off' : 'cloud-off', off ? t('err_offline_page') : errText(e), '', h('div.prow', primary(t('home'), { href: '#/' }), btn(t('retry'), { onclick: () => route() })))));
  }
}

/** The converter for a guest: the bar of SavOffice.guest says that nothing is kept and invites to make an account. */
async function guestScreen(n) {
  window.SavOffice?.guest?.start?.({ app: 'SavConverter', signIn: () => go('#/signin'), signUp: () => go('#/signup'),
    // leaving with results not downloaded yet, or conversions running: the page asks first
    dirty: () => S.queue.some((j) => j.state === 'running' || j.state === 'waiting' || (j.state === 'done' && !j.saved?.download)) });
  flush();
  const { convertScreen } = await import('./convert.js');
  const x = await convertScreen(root);
  if (n === turn) leave = x; else x?.();
}

boot();
export { toast };
