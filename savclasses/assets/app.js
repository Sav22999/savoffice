/**
 * SavClasses — the app: start and addresses.
 *   #/ the classes · #/todo the work to do (a student) or to review (a teacher) · #/join/<code> join a class
 *   #/c/<cid>[/work|/people|/grades] a class: its stream, its classwork, its people, its register
 *   #/w/<pid>[/<student id>] an assignment: the instructions and the work (one's own, or every student's for a teacher)
 *   #/look/<report> what a report points to, for an administrator of SavOffice while the report is open (look.js)
 *   #/recent, #/starred, #/teaching, #/enrolled, #/archived the other sections of the home
 *   #/settings[/<section>] · #/changelog · #/welcome, #/signin, #/signup, #/verify/<token>, #/reset/<token>
 *
 * Classes for a school, a course or a group: the teachers write announcements, give assignments with a due moment and
 * points and share materials; the students hand in their work (files, links, a text), the teachers grade it and return
 * it. Only an account can use it, never a guest. Every account makes classes (unless CREATE_MASTERS_ONLY in
 * lib/bootstrap.php keeps that to the master admins) and joins them with a code. A class has as many teachers as it needs.
 */
import { btn, empty, errText, fail, h, primary, put, toast } from './ui.js';
import { registerIcons } from './icons.js';
import { getLang, setLang, t } from './i18n.js';
import { S, api, loadHome } from './store.js';
import { commands, applyTheme, go, land, prefs, reset, setPrefs, setUser, unverified, verify } from './account.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';

const root = document.getElementById('app');
let leave = null, turn = 0;

/** While a screen loads, its shape in grey: a class (its banner and stream) or the settings as a column of blocks, an
 *  assignment beside the classwork, the work to do as a list, or the cards of the home. The same shape already there
 *  stays, so it does not blink when the start goes on. */
function waiting(a) {
  const kind = ['c', 'settings', 'join', 'look'].includes(a) ? 'form' : a === 'w' ? 'split' : a === 'todo' ? 'rows' : 'cards';
  if (!root.firstElementChild?.classList.contains('skel-' + kind)) put(root, skeleton(kind));
}

async function boot() {
  registerIcons();
  setLang(getLang());
  applyTheme();
  waiting(location.hash.split('/')[1] || '');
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
  window.Identity?.setup({ name: 'SavClasses', lang: getLang, accent: '#2f7a4c', accept: 'acceptTerms', acceptUrl: () => 'terms.html', body: () => ({ lang: getLang() }) });
  const next = sessionStorage.getItem('savclasses-next');
  if (S.user?.verified && next) { sessionStorage.removeItem('savclasses-next'); if (/^(#\/?(signin|signup|welcome)?)?$/.test(location.hash)) history.replaceState(null, '', next); }
  addEventListener('hashchange', route);
  // a .savcla dropped anywhere on the classes (SavOffice.dropOpen), opened from the files of the device (installed app)
  // or from SavDrive (?savdrive=<id>, given like a file of the device): it becomes a new class
  window.SavOffice?.dropOpen?.({ accept: '.savcla', fail, when: () => S.user?.verified && S.loaded && S.canCreate && /^(#\/?)?$/.test(location.hash),
    open: ([f]) => import('./files.js').then((m) => m.openFile(f)) });
  { const take = async (p) => { const f = p.files?.[0]; if (!f) return; S.pendingFile = await f.getFile(); if (S.user?.verified && S.loaded) import('./files.js').then((m) => m.openPending()); };
    window.launchQueue?.setConsumer(take);
    window.SavOffice?.fromDrive?.(take);
  }
  // Alt+J: join a class · Alt+T: the work to do, from anywhere once signed in
  addEventListener('keydown', (e) => {
    if (e.defaultPrevented || !e.altKey || e.metaKey || e.ctrlKey || !S.user?.verified || document.querySelector('sav-dialog[open]')) return;
    if (e.code === 'KeyJ') { e.preventDefault(); import('./home.js').then((m) => m.joinDialog()); }
    if (e.code === 'KeyT') { e.preventDefault(); go('#/todo'); }
  });
  await route();
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); window.__savclassesInstall = e; });
}

async function route() {
  const parts = location.hash.split('?')[0].split('/'), [, a = '', b = '', c = ''] = parts, n = ++turn;
  const was = leave;
  leave = null;
  try { await was?.(); } catch { /* a page that left badly */ }
  if (n !== turn) return;
  commands(); // the search of actions (⌘J / Ctrl+J): the screen adds its own
  document.querySelectorAll('sav-dialog:not(.keep)').forEach((d) => d.hide?.());
  document.title = 'SavClasses';
  // a live update of a class (live.js) keeps its place; any other address starts from the top
  if (S.keep && S.keep.hash !== location.hash) S.keep = null;
  if (!S.keep) scrollTo(0, 0);
  try {
    if (a === 'verify') return verify(root, b);
    if (a === 'reset') return reset(root, b);
    if (a === 'changelog') { const { changelogScreen } = await import('./changelog.js'); return changelogScreen(root, 'SavClasses'); }
    if (a === 'signin' || a === 'signup') { if (S.user) return go('#/'); leave = land(root, a); return; }
    if (!S.user) { leave = land(root, a === 'welcome' || a === '' ? '' : 'signin'); return; }
    if (!S.user.verified) return unverified(root);
    if (!S.loaded) {
      waiting(a);
      await loadHome();
      // the time zone of this browser, for the times in the emails (due moments, reminders)
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (tz && prefs().tz !== tz) setPrefs({ tz }).catch(() => {});
      if (S.pendingFile) import('./files.js').then((m) => m.openPending()); // a .savcla given before the classes were there
    }
    if (n !== turn) return;
    if (a === 'settings') { const { settingsScreen } = await import('./options.js'); return settingsScreen(root, b); }
    let x;
    if (a === 'join') { const { joinScreen } = await import('./home.js'); x = await joinScreen(root, decodeURIComponent(b)); }
    else if (a === 'c') { const { classScreen } = await import('./klass.js'); x = await classScreen(root, b, c || 'stream'); }
    else if (a === 'w') { const { workScreen } = await import('./work.js'); x = await workScreen(root, b, c ? +c : null); }
    else if (a === 'look') { const { lookScreen } = await import('./look.js'); x = await lookScreen(root, +b || 0); } // an administrator, a reported item
    else if (a === 'todo') { const { todoScreen } = await import('./todo.js'); x = await todoScreen(root); }
    else { const { homeScreen } = await import('./home.js'); x = await homeScreen(root, a); } // the sections of the home: #/recent, #/starred, #/teaching, #/enrolled, #/archived
    if (n === turn) leave = x; else await x?.();
  } catch (e) {
    if (n !== turn) return;
    if (!e.code) console.error(e);
    const off = e.code === 'network';
    put(root, h('div.wait', empty(off ? 'wifi-off' : e.code === 'not_found' ? 'search-x' : 'cloud-off', off ? t('err_offline_page') : errText(e), '', h('div.prow', primary(t('home'), { href: '#/' }), btn(t('retry'), { onclick: () => route() })))));
  }
}

boot();
export { toast };
