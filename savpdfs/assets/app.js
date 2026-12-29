/**
 * SavPdfs — the app: start and addresses.
 *   #/ my PDFs · #/recent · #/starred · #/bookmarks · #/trash · #/tools (the home, with «All tools» open) · #/v/<id>[?p=<page>] a PDF (#/v/local: one not remembered,
 *   opened without a connection) · #/settings[/<section>] · #/changelog
 *   #/welcome, #/signin, #/signup, #/verify/<token>, #/reset/<token>
 *   ?savdrive=<id>: a PDF opened from SavDrive (../assets/savoffice/savoffice.js hands it over; index.php gives its id in
 *   data-drive). A PDF opened from the files of the device (installed app: launchQueue) or dragged onto the page opens too.
 *   ?handoff=<key>: a PDF handed over by another app of SavOffice (SavOffice.openInPdfs), opened as a file of the device.
 */
import { btn, empty, errText, h, primary, put, toast } from './ui.js';
import { registerIcons } from './icons.js';
import { getLang, setLang, t } from './i18n.js';
import { S, api, setCounts } from './store.js';
import { commands, applyTheme, go, land, reset, setUser, unverified, verify } from './account.js';
import { droppedFiles, isPdf, openDevice, openFile, openMany } from './files.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';

const root = document.getElementById('app');
let leave = null, turn = 0, pending = null, here = location.hash, booted = false;
/** Signed in, or a guest once the app has started: the PDF waiting (pending) can open now. */
const canOpen = () => (S.user ? !!(S.user.verified && S.prefs) : booted);
/** A PDF of the device (installed app), or the one of a guest visit after the sign-in (SavOffice.guest.claim). */
const take = async (q) => { const f = q.files?.[0]; if (!f) return; pending = { file: await f.getFile(), driveId: null }; if (canOpen()) openPending(); };

/** The settings and the counts of the account. */
async function start() {
  const r = await api('pdf.init');
  S.prefs = r.prefs && !Array.isArray(r.prefs) ? r.prefs : {};
  try { localStorage.setItem('savpdfs-prefs', JSON.stringify(S.prefs)); } catch { /* private mode */ }
  setCounts(r);
  applyTheme();
}

async function boot() {
  registerIcons();
  setLang(getLang());
  applyTheme();
  // while the account is asked: the shape of what comes (a PDF, or the list of the PDFs), not an empty page
  put(root, h('div', { style: 'padding:0 1rem' }, skeleton(location.hash.startsWith('#/v/') ? 'page' : 'cards')));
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
  window.Identity?.setup({ name: 'SavPdfs', lang: getLang, accent: '#C12D00', accept: 'acceptTerms', acceptUrl: () => 'terms.html', body: () => ({ lang: getLang() }) });
  const next = sessionStorage.getItem('savpdfs-next');
  if (S.user?.verified && next) { sessionStorage.removeItem('savpdfs-next'); if (/^(#\/?(signin|signup|welcome)?)?$/.test(location.hash)) history.replaceState(null, '', next); }
  // a PDF opened from the files of the device (installed app) or from SavDrive
  const driveId = document.body.dataset.drive || null;
  window.launchQueue?.setConsumer(take);
  window.SavOffice?.fromDrive?.(async (q) => { const f = q.files?.[0]; if (!f) return; pending = { file: await f.getFile(), driveId }; if (S.user?.verified && S.prefs) openPending(); });
  await takeHandoff();
  addEventListener('hashchange', route);
  dragAnywhere();
  await route();
  booted = true;
  // without the account the PDF handed over still opens, only not remembered (as openFile does: a guest)
  if (pending && !S.user) openPending();
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); window.__savpdfsInstall = e; });
  navigator.serviceWorker?.addEventListener('message', (e) => { if (e.data?.savoffice === 'offline') S.offline = true; });
}

/**
 * A PDF handed over by another app of SavOffice (?handoff=<key>: SavOffice.openInPdfs keeps it a few minutes in IndexedDB):
 * taken once, then opened as a file of the device. The key leaves the address, so a reload does not ask again.
 */
async function takeHandoff() {
  const key = new URLSearchParams(location.search).get('handoff');
  if (!key) return;
  const u = new URL(location.href);
  u.searchParams.delete('handoff');
  history.replaceState(history.state, '', u.pathname + u.search + u.hash);
  let x = null;
  try { x = await window.SavOffice?.takeHandoff?.(key); } catch (e) { console.warn(e); }
  if (!x?.blob) { toast(t('handoff_gone'), 'neutral'); return; }
  pending = { file: new File([x.blob], x.name || 'document.pdf', { type: 'application/pdf' }), driveId: null };
}

function openPending() {
  const p = pending;
  pending = null;
  if (p?.file) openFile(p.file, { from: p.driveId ? 'drive' : 'device', driveId: p.driveId }).catch(() => {});
}

/** A PDF dragged anywhere on the page opens (in the edit mode, the editor takes it: its pages are inserted), with the veil of every app. */
function dragAnywhere() {
  const editing = () => document.querySelector('.viewer.editing');
  window.SavOffice?.dropOpen?.({
    when: () => !S.user || S.user.verified, // a guest too: only for this visit
    accept: () => (editing() ? '.pdf,image/*' : '.pdf,.savpdf'), title: () => t(editing() ? 'drop_insert' : 'drop_anywhere'),
    drop: (e) => {
      const ed = editing();
      if (ed?.takeFiles) return ed.takeFiles([...(e.dataTransfer?.files || [])]);
      // one PDF opens; more, or folders, go into SavDrive and the account together, in the panel of the uploads
      return droppedFiles(e.dataTransfer).then((all) => {
        if (all.length > 1 || all.some((x) => x.path)) return openMany(all);
        const f = all.map((x) => x.file).find(isPdf);
        if (f) return openFile(f);
        if (all.length) toast(t('err_not_pdf'), 'danger');
      }).catch(() => {});
    },
  });
}

async function route() {
  const parts = location.hash.split('?')[0].split('/'), [, a = '', b = ''] = parts, n = ++turn;
  // signed in after a guest visit: the PDF that was open comes into the account (SavOffice.guest)
  if (S.user?.verified) window.SavOffice?.guest?.claim?.(take);
  const was = leave;
  leave = null;
  let ok = true;
  try { ok = (await was?.()) !== false; } catch { /* a page that left badly */ }
  // the viewer with changes not saved asked, and the person stayed: the address goes back to it
  // (a new step of the history: replacing the one the Back arrived at, the next Back would leave the app)
  if (!ok) { leave = was; if (location.hash !== here) history.pushState(null, '', here); return; }
  if (n !== turn) return;
  here = location.hash;
  commands(); // the search of actions (⌘J / Ctrl+J): the screen adds its own
  S.homeQ = ''; // the search of the bar starts empty on every page
  document.querySelectorAll('sav-dialog').forEach((d) => d.hide?.());
  document.title = 'SavPdfs';
  scrollTo(0, 0);
  try {
    if (a === 'verify') return verify(root, b);
    if (a === 'reset') return reset(root, b);
    if (a === 'changelog') { const { changelogScreen } = await import('./changelog.js'); return changelogScreen(root, 'SavPdfs'); }
    if (a === 'signin' || a === 'signup') { if (S.user) return go('#/'); leave = land(root, a); return; }
    if (!S.user) {
      // a guest (SavOffice.guest): a PDF in memory (opened from the device, or offline) is read and changed, and downloaded
      if (a === 'v' && b === 'local' && S.open?.id === 'local') { const { viewerScreen } = await import('./viewer.js'); const x = await viewerScreen(root, 'local'); if (n === turn) leave = x; else await x?.(); return; }
      // … after a reload it is gone: it was never saved
      if (a === 'v' && b === 'local') return void put(root, h('div.wait', empty('cloud-off', t('guest_gone'), t('guest_gone_t'), h('div.prow', primary(t('guest_open'), { icon: 'file-up', onclick: () => { openDevice().catch(() => {}); } }), btn(t('l_cta'), { href: '#/signup' }), btn(t('home'), { appearance: 'ghost', href: '#/' })))));
      // the tools work on the PDFs of the device too: «All tools» over the first page (an old link to #/tools opens it there)
      if (a === 'tools') { history.replaceState(null, '', '#/'); here = location.hash; leave = land(root, ''); const [{ allTools }, { fail }] = await Promise.all([import('./tools.js'), import('./ui.js')]); if (n === turn) allTools(fail); return; }
      leave = land(root, a === 'welcome' || a === '' ? '' : 'signin'); return;
    }
    if (!S.user.verified) return unverified(root);
    if (!S.prefs) { try { await start(); } catch (e) { if (e.code !== 'network') throw e; S.prefs = {}; } }
    if (n !== turn) return;
    if (pending) openPending();
    if (a === 'v' && b) { const { viewerScreen } = await import('./viewer.js'); const x = await viewerScreen(root, b); if (n === turn) leave = x; else await x?.(); return; }
    if (a === 'settings') { const { settingsScreen } = await import('./options.js'); return settingsScreen(root, b); }
    const { filesScreen, bookmarksScreen } = await import('./home.js');
    // «All tools» is a window over the home (an old link to #/tools opens it there)
    if (a === 'tools') { history.replaceState(null, '', '#/'); here = location.hash; const [x, { allTools }, { fail }] = await Promise.all([filesScreen(root, 'mine'), import('./tools.js'), import('./ui.js')]); if (n === turn) { leave = x; allTools(fail); } else x?.(); return; }
    const x = a === 'bookmarks' ? await bookmarksScreen(root) : await filesScreen(root, ['recent', 'starred', 'trash'].includes(a) ? a : 'mine');
    if (n === turn) leave = x; else x?.();
  } catch (e) {
    if (n !== turn) return;
    if (!e.code) console.error(e);
    const off = e.code === 'network';
    put(root, h('div.wait', empty(off ? 'wifi-off' : e.code === 'not_found' ? 'file-text' : 'cloud-off', off ? t('err_offline_page') : errText(e), '', h('div.prow', primary(t('home'), { href: '#/' }), btn(t('retry'), { onclick: () => route() })))));
  }
}

boot();
