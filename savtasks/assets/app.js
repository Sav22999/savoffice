/** SavTasks — the app: start and addresses. No other module imports this one. */
import { btn, empty, errText, fail, h, primary, put } from './ui.js';
import { registerIcons } from './icons.js';
import { getLang, setLang, t } from './i18n.js';
import { S, api, loadAll } from './store.js';
import { commands, applyTheme, go, land, reset, setUser, unverified, verify } from './account.js';
import { LOCAL_TZ } from './time.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';

const root = document.getElementById('app');
let leave = null, turn = 0;
// the shape of the screen that is coming while it loads, padded as the screens are; put once, so the same skeleton never
// fades in twice (from the start of the app to the screen that waits for its data)
function waiting(kind) {
  if (!kind || root.querySelector(`:scope > div > .skel-${kind}`)) return;
  put(root, h('div', { style: 'padding:.6rem clamp(.8rem, 2vw, 1.6rem)' }, skeleton(kind)));
}
/** The skeleton of an address (none for the pages of the account: sign in, verify, what's new). */
const kindOf = (a) => (['verify', 'reset', 'signin', 'signup', 'welcome', 'changelog'].includes(a) ? '' : a === 'settings' ? 'form' : 'rows');

/**
 * Addresses:  #/today  #/upcoming  #/inbox  #/starred  #/done  #/schedules (what SavSchedules asks)  #/l/<list>
 *             #/t/<task> (opens the task in its list)  #/invite/<token> (a single-use link to a list of someone else)  #/tag/<label>  #/time (the time tracked)  #/settings/<section>
 *             #/welcome  #/signin  #/signup  #/verify/<token>  #/reset/<token>  #/changelog (what's new)
 */
const VIEWS = ['today', 'upcoming', 'inbox', 'starred', 'done', 'schedules', 'classes', 'time', 'trash', 'l', 't', 'tag', 'search'];

/** The settings of the account and the addresses of the other apps (the inbox is made the first time). */
async function start() {
  const r = await api('tasks.init', undefined, { tz: LOCAL_TZ });
  S.prefs = r.prefs && !Array.isArray(r.prefs) ? r.prefs : {};
  S.schedulesUrl = r.schedules || '../savschedules/';
  S.calendarUrl = r.calendar || '../savcalendar/';
  if (!S.prefs.tz) S.prefs.tz = LOCAL_TZ;
  applyTheme();
  await loadAll();
  // the lists shared with other people: what the others change arrives every few seconds (together.js)
  import('./together.js').then((m) => m.startTogether());
}

async function boot() {
  registerIcons();
  setLang(getLang());
  applyTheme();
  waiting(kindOf(location.hash.split('/')[1] || '')); // at once, while the account is asked for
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
  window.Identity?.setup({ name: 'SavTasks', lang: getLang, accent: '#6F4321', accept: 'acceptTerms', acceptUrl: () => 'terms.html', body: () => ({ lang: getLang() }) });
  const next = sessionStorage.getItem('savtasks-next');
  if (S.user?.verified && next) { sessionStorage.removeItem('savtasks-next'); if (/^(#\/?(signin|signup|welcome)?)?$/.test(location.hash)) history.replaceState(null, '', next); }
  // a file dropped anywhere on the home opens (SavOffice.dropOpen)
  window.SavOffice?.dropOpen?.({ accept: '.savtas,.md,.txt,.markdown', fail, when: () => S.user?.verified && S.ready && !/^#\/(settings|changelog|verify|reset|signin|signup)\b/.test(location.hash),
    open: ([f]) => import('./files.js').then((m) => m.importFile(f)) });
  addEventListener('hashchange', route);
  // the changes made offline have left (assets/store.js): everything again from the server, which has the last word
  addEventListener('savoffice-synced', async () => { if (!S.user) return; try { await loadAll(); route(); } catch { /* the next time */ } });
  // a .savtas opened from the files of the device (installed app): it becomes a new list
  { const take = async (p) => { const f = p.files?.[0]; if (!f) return; S.pendingFile = await f.getFile(); if (S.user?.verified) { if (S.ready) import('./files.js').then((m) => m.openPending()); else location.hash = '#/'; } };
    window.launchQueue?.setConsumer(take);
    window.SavOffice?.fromDrive?.(take); // a file opened from SavDrive (?savdrive=<id>), given like a file of the device
  }
  // … or with the Android app: {name, data} in base64, once
  const pend = S.user?.verified && window.SavTasksAndroid?.pendingFile?.();
  if (pend) { try { const f = JSON.parse(pend); S.pendingFile = new File([Uint8Array.from(atob(f.data), (x) => x.charCodeAt(0))], f.name); } catch { /* not a file */ } }
  route();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}

async function route() {
  // #/t/<task>/comments, #/l/<list>/comments: the link of the email of a comment; the task (or the list) with its comments (once)
  { const m = location.hash.match(/^#\/([tl])\/([^/]+)\/comments$/); if (m) { sessionStorage.setItem('savtasks-cm', m[2]); history.replaceState(null, '', '#/' + m[1] + '/' + m[2]); } }
  const [, a = '', ...rest] = location.hash.split('/'), n = ++turn;
  const b = decodeURIComponent(rest.join('/'));
  leave?.();
  leave = null;
  commands(); // the search of actions (⌘J / Ctrl+J): the screen adds its own
  document.querySelectorAll('sav-dialog').forEach((d) => d.hide?.());
  document.title = 'SavTasks';
  try {
    if (a === 'verify') return verify(root, b);
    if (a === 'reset') return reset(root, b);
    if (a === 'changelog') { const { changelogScreen } = await import('./changelog.js'); if (n !== turn) return; return changelogScreen(root, 'SavTasks'); }
    if (a === 'signin' || a === 'signup') { if (S.user) return go('#/'); leave = land(root, a); return; }
    if (!S.user) { leave = land(root, a === 'welcome' || a === '' ? '' : 'signin'); return; }
    if (!S.user.verified) return unverified(root);
    if (!S.ready) { waiting(kindOf(a)); await start(); if (n !== turn) return; }
    // after each wait, a newer address may have come (a file of SavDrive that opens its list right after the page): only
    // the newest is drawn, or the home of before would be drawn over that list and take its link to SavDrive away
    // a single-use link to a list of someone else: the account gets in, then the list opens
    if (a === 'invite') { const { acceptInvite } = await import('./share.js'); if (n !== turn) return; return acceptInvite(b, go); }
    if (a === 'settings') { scrollTo(0, 0); const { settingsScreen } = await import('./options.js'); if (n !== turn) return; return settingsScreen(root, b); }
    const { tasksScreen } = await import('./tasks.js');
    if (n !== turn) return;
    const view = VIEWS.includes(a) ? a : S.prefs.home || 'today';
    const x = await tasksScreen(root, view, b);
    if (n === turn) leave = x; else x?.();
  } catch (e) {
    if (n !== turn) return;
    if (!e.code) console.error(e);
    put(root, h('div.wait', empty('circle-alert', errText(e), '', h('div.prow', primary(t('home'), { href: '#/' }), btn(t('retry'), { onclick: () => route() })))));
  }
}

boot();
