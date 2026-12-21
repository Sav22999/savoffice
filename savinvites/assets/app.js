/** SavInvites — the app: start and addresses. No other module imports this one. */
import { btn, empty, errText, fail, h, primary, put } from './ui.js';
import { registerIcons } from './icons.js';
import { getLang, setLang, t } from './i18n.js';
import { S, api, loadEvents } from './store.js';
import { commands, applyTheme, go, land, reset, setUser, unverified, verify } from './account.js';
import { LOCAL_TZ } from './time.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';

const root = document.getElementById('app');
let leave = null, turn = 0;

/** While a screen loads, its shape in grey: the invitation or the editor (a column of blocks), the guests (a list) or
 *  the cards of the home. The same shape already there stays, so it does not blink when the start goes on. */
function waiting(a) {
  const kind = a === 'g' || a === 'cohost' ? 'rows' : ['i', 'e', 'settings'].includes(a) ? 'form' : 'cards';
  if (!root.firstElementChild?.classList.contains('skel-' + kind)) put(root, skeleton(kind));
}

/**
 * Addresses:  #/ (the invitations of the account)  #/new[/<kind>] (a new invitation)  #/e/<invitation> (the editor)
 *             #/g/<invitation> (its guests, things to bring and board)  #/settings/<section>
 *             #/i/<invitation>[/g/<secret>] (the invitation, for the guests: no account needed; the secret of their link
 *             finds their answer again)  ?i=<invitation> (the link to share: the server writes its preview, then here)
 *             #/welcome  #/signin  #/signup  #/verify/<token>  #/reset/<token>  #/changelog (what's new)
 *             #/cohost/<token> (a single-use link of an owner: who opens it, signed in, becomes a co-host)
 */

/** The settings of the account and the addresses of the other apps. */
async function start() {
  const r = await api('inv.init', undefined, { tz: LOCAL_TZ });
  S.prefs = r.prefs && !Array.isArray(r.prefs) ? r.prefs : {};
  S.calendarUrl = r.calendar || '../savcalendar/';
  S.schedulesUrl = r.schedules || '../savschedules/';
  S.splitsUrl = r.splits || '../savsplits/';
  S.mailUrl = r.mail || '../savmail/';
  S.appUrl = r.app || '';
  applyTheme();
  await loadEvents();
}

async function boot() {
  registerIcons();
  document.documentElement.lang = getLang(); // not stored: a guest who never chose one sees the language of the hosts
  applyTheme();
  // the link to share (?i=<invitation>) opens the invitation; the secret of a guest's link stays in the hash
  const shared = new URLSearchParams(location.search).get('i');
  if (shared && /^[a-z0-9]{10}$/.test(shared)) history.replaceState(null, '', location.pathname + (/^#\/i\//.test(location.hash) ? location.hash : '#/i/' + shared));
  waiting(location.hash.split('/')[1] || '');
  try {
    S.config = await api('auth.config');
    if (S.config.installed) {
      let me = await api('auth.me');
      // signed in to SavSchedules before the apps shared the session: SavSchedules hands its session over
      if (!me.user && !/^#\/i\//.test(location.hash)) { const r = await fetch('../savschedules/api/?r=auth.me', { cache: 'no-store' }).then((x) => x.json()).catch(() => null); if (r?.user) me = await api('auth.me'); }
      if (me.user) setUser(me.user, me.csrf);
    }
  } catch (e) {
    S.config = { installed: false, down: true };
    if (e.code !== 'network') console.error(e);
  }
  window.Identity?.setup({ name: 'SavInvites', lang: getLang, accent: '#B4566A', accept: 'acceptTerms', acceptUrl: () => 'terms.html', body: () => ({ lang: getLang() }) });
  const next = sessionStorage.getItem('savinvites-next');
  if (S.user?.verified && next) { sessionStorage.removeItem('savinvites-next'); if (/^(#\/?(signin|signup|welcome)?)?$/.test(location.hash)) history.replaceState(null, '', next); }
  // a file dropped anywhere on the home opens (SavOffice.dropOpen)
  window.SavOffice?.dropOpen?.({ accept: '.savinv', fail, when: () => S.user?.verified && S.ready && !/^#\/(e|g|i|settings|changelog|verify|reset|signin|signup)\b/.test(location.hash),
    open: ([f]) => import('./files.js').then((m) => m.openFile(f)) });
  addEventListener('hashchange', route);
  // a .savinv opened from the files of the device (installed app): it becomes a new invitation
  { const take = async (p) => { const f = p.files?.[0]; if (!f) return; S.pendingFile = await f.getFile(); if (S.user?.verified) { if (S.ready) import('./files.js').then((m) => m.openPending()); else location.hash = '#/'; } };
    window.launchQueue?.setConsumer(take);
    window.SavOffice?.fromDrive?.(take); // a file opened from SavDrive (?savdrive=<id>), given like a file of the device
  }
  route();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}

async function route() {
  const [path, query = ''] = location.hash.split('?');
  const [, a = '', ...rest] = path.split('/'), n = ++turn;
  leave?.();
  leave = null;
  commands(); // the search of actions (⌘J / Ctrl+J): the screen adds its own
  document.querySelectorAll('sav-dialog').forEach((d) => d.hide?.());
  document.title = 'SavInvites';
  document.body.classList.remove('inviting');
  try {
    // the invitation: anybody with the link, signed in or not
    if (a === 'i') { const { inviteScreen } = await import('./invite.js'); const x = await inviteScreen(root, rest[0], rest[1] === 'g' ? rest[2] : ''); if (n === turn) leave = x; else x?.(); return; }
    if (a === 'verify') return verify(root, rest.join('/'));
    if (a === 'reset') return reset(root, rest.join('/'));
    if (a === 'changelog') { const { changelogScreen } = await import('./changelog.js'); return changelogScreen(root, 'SavInvites'); }
    if (a === 'signin' || a === 'signup') { if (S.user) return go(sessionStorage.getItem('savinvites-next') || '#/'); leave = land(root, a); return; }
    if (!S.user) { leave = land(root, a === 'welcome' || a === '' ? '' : 'signin'); return; }
    if (!S.user.verified) return unverified(root);
    if (!S.ready) { waiting(a); await start(); if (n !== turn) return; }
    if (a === 'cohost') {
      const res = await api('invite.accept', { token: rest[0] || '' });
      await loadEvents();
      if (n === turn) history.replaceState(null, '', '#/g/' + res.id);
      return route();
    }
    if (a === 'settings') { scrollTo(0, 0); const { settingsScreen } = await import('./options.js'); return settingsScreen(root, rest[0] || ''); }
    if (a === 'e' || a === 'g') {
      const { editorScreen } = await import('./editor.js');
      // #/e/<id>/comments[/<part>]: the link of the email of a comment, the invitation with its comments open on that part
      const x = await editorScreen(root, rest[0], a === 'g' ? 'guests' : 'edit', rest[1] === 'comments' ? decodeURIComponent(rest[2] || '') : null);
      if (n === turn) leave = x; else x?.();
      return;
    }
    const { homeScreen } = await import('./home.js');
    // #/new?kind=…&title=…&start=…&end=…&day=…&tz=…&place=…&address=…&descr=… — an invitation already filled in by
    // another app of SavOffice (the chosen date of SavSchedules, an event of SavCalendar, a birthday of SavContacts, a class)
    const q = new URLSearchParams(query);
    const want = a !== 'new' ? false : query ? Object.fromEntries(['kind', 'title', 'start', 'end', 'day', 'tz', 'place', 'address', 'descr', 'from'].map((k) => [k, q.get(k) || ''])) : rest[0] || true;
    if (query) history.replaceState(null, '', '#/new');
    const x = homeScreen(root, want, a === 'new' ? '' : a);
    if (n === turn) leave = x; else x?.();
  } catch (e) {
    if (n !== turn) return;
    if (!e.code) console.error(e);
    put(root, h('div.wait', empty('circle-alert', errText(e), '', h('div.prow', primary(t('home'), { href: '#/' }), btn(t('retry'), { onclick: () => route() })))));
  }
}

boot();
