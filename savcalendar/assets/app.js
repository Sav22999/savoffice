/** SavCalendar — the app: start and addresses. No other module imports this one. */
import { btn, empty, errText, fail, h, primary, put, toast } from './ui.js';
import { registerIcons } from './icons.js';
import { getLang, setLang, t } from './i18n.js';
import { S, api } from './store.js';
import { commands, applyTheme, go, land, reset, setUser, unverified, verify } from './account.js';
import { LOCAL_TZ } from './time.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';

const root = document.getElementById('app');
let leave = null, turn = 0;

/** While a screen loads, its shape in grey: the page of a link (its list of days), the settings (a column of blocks) or
 *  the calendar. The same shape already there stays, so it does not blink when the start goes on. */
function waiting(a) {
  const kind = a === 'l' || a === 'review' ? 'rows' : a === 'settings' ? 'form' : 'calendar';
  if (!root.firstElementChild?.classList.contains('skel-' + kind)) put(root, skeleton(kind));
}

/** The calendar of the account: its settings and calendars (the first time, a calendar of its own is made). */
async function start() {
  const r = await api('cal.init', undefined, { tz: LOCAL_TZ });
  S.cal = r.prefs && !Array.isArray(r.prefs) ? r.prefs : {};
  S.calendars = r.calendars;
  import('./files.js').then((m) => m.driveCals()).catch(() => {}); // SavDrive: the calendars that go back into their files
  S.feed = r.feed;
  S.invites = r.invites || [];
  S.schedulesUrl = r.schedules || '../savschedules/';
  S.tasksUrl = r.tasks || '../savtasks/';
  S.formsUrl = r.forms || '../savforms/';
  S.classesUrl = r.classes || null; // only for who is in a class of SavClasses
  S.invitesUrl = r.savinvites || null; // only for who has invitations of SavInvites ('invites' are the shared calendars waiting)
  S.trackersUrl = r.savtrackers || null; // only for who has trackers of SavTrackers with a date
  applyTheme();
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
      // signed in to SavSchedules before the two apps shared the session: SavSchedules hands its session over
      if (!me.user) { const r = await fetch('../savschedules/api/?r=auth.me', { cache: 'no-store' }).then((x) => x.json()).catch(() => null); if (r?.user) me = await api('auth.me'); }
      if (me.user) setUser(me.user, me.csrf);
    }
  } catch (e) {
    S.config = { installed: false, down: true };
    if (e.code !== 'network') console.error(e);
  }
  window.Identity?.setup({ name: 'SavCalendar', lang: getLang, accent: '#C93A2F', accept: 'acceptTerms', acceptUrl: () => 'terms.html', body: () => ({ lang: getLang() }) });
  const next = sessionStorage.getItem('savcalendar-next');
  if (S.user?.verified && next) { sessionStorage.removeItem('savcalendar-next'); if (/^(#\/?(signin|signup|welcome)?)?$/.test(location.hash)) history.replaceState(null, '', next); }
  // a file dropped anywhere on the home opens (SavOffice.dropOpen)
  window.SavOffice?.dropOpen?.({ accept: '.savcal,.ics,.ical', add: true, fail, when: () => S.user?.verified && S.calendars.length && !/^#\/(share|settings|changelog|verify|reset|signin|signup)\b/.test(location.hash),
    open: ([f]) => { S.pendingFile = f; dispatchEvent(new HashChangeEvent('hashchange')); } });
  addEventListener('hashchange', route);
  // the changes made offline have left (assets/store.js): the screen again from the server, which has the last word
  addEventListener('savoffice-synced', () => { if (S.user) route(); });
  // a .savcal or .ics opened from the files of the device (installed app): the calendar offers to import it
  { const take = async (p) => { const f = p.files?.[0]; if (!f) return; S.pendingFile = await f.getFile(); if (S.user?.verified) { if (/^#\/(day|week|month|agenda)?/.test(location.hash) || !location.hash) dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = '#/'; } };
    window.launchQueue?.setConsumer(take);
    window.SavOffice?.fromDrive?.(take); // a file opened from SavDrive (?savdrive=<id>), given like a file of the device
  }
  // … or with the Android app: {name, data} in base64
  const pend = S.user?.verified && window.SavCalendarAndroid?.pendingFile?.();
  if (pend) { try { const f = JSON.parse(pend); S.pendingFile = new File([Uint8Array.from(atob(f.data), (x) => x.charCodeAt(0))], f.name); } catch { /* not a file */ } }
  route();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}

async function route() {
  const [, a = '', b = '', c = ''] = location.hash.split('/'), n = ++turn;
  leave?.();
  leave = null;
  commands(); // the search of actions (⌘J / Ctrl+J): the screen adds its own
  document.querySelectorAll('sav-dialog').forEach((d) => d.hide?.());
  document.title = 'SavCalendar';
  try {
    if (a === 'verify') return verify(root, b);
    if (a === 'reset') return reset(root, b);
    if (a === 'changelog') { const { changelogScreen } = await import('./changelog.js'); return changelogScreen(root, 'SavCalendar'); }
    if (a === 'signin' || a === 'signup') { if (S.user) return go('#/'); leave = land(root, a); return; }
    // the link of a calendar: a page anyone with it can read, with or without an account (assets/link.js)
    if (a === 'l' && /^[a-f0-9]{32}$/.test(b)) { const { linkScreen } = await import('./link.js'); const x = await linkScreen(root, b); if (n === turn) leave = x; else x?.(); return; }
    if (!S.user) { leave = land(root, a === 'welcome' || a === '' ? '' : 'signin'); return; }
    if (!S.user.verified) return unverified(root);
    if (!S.calendars.length) { waiting(a); await start(); }
    if (a === 'settings') { scrollTo(0, 0); const { settingsScreen } = await import('./options.js'); return settingsScreen(root, b); }
    if (a === 'join' && /^[a-f0-9]{40}$/.test(b)) {
      // a single-use link: the calendar is added to this account (the calendar shows behind)
      history.replaceState(null, '', '#/');
      const { joinLink } = await import('./link.js');
      await joinLink(b);
      return route();
    }
    if (a === 'event' && /^[a-z0-9]{10}$/.test(b)) {
      // the link of an email about a new comment: the event on its day (the next time it happens), with its comments
      const { calendarScreen, eventOcc } = await import('./calendar.js');
      const r = await api('cal.event.get', undefined, { id: b }).catch(() => null);
      if (n !== turn) return;
      if (!r?.event) { history.replaceState(null, '', '#/'); toast(t('event_gone'), 'neutral'); return route(); }
      const { day, o } = eventOcc(r.event);
      history.replaceState(null, '', `#/day/${day}`);
      const x = await calendarScreen(root, 'day', day, { open: o });
      if (n === turn) leave = x; else x?.();
      return;
    }
    if (a === 'review' && /^(calendar|event)$/.test(b) && /^\d+$/.test(c)) {
      // a master looks at what was reported (SavOffice Admin → SavCalendar → Reports): written in the log
      const { reviewScreen } = await import('./link.js');
      const x = await reviewScreen(root, b, c);
      if (n === turn) leave = x; else x?.();
      return;
    }
    if (a === 'share' && /^[a-f0-9]{32}$/.test(b)) {
      // the link of an email: a calendar shared with this account, to accept (the calendar shows behind)
      history.replaceState(null, '', '#/');
      const { shareLink } = await import('./people.js');
      setTimeout(() => shareLink(b, () => route()), 200);
      return route();
    }
    const { calendarScreen } = await import('./calendar.js');
    const x = await calendarScreen(root, a, b);
    if (n === turn) leave = x; else x?.();
  } catch (e) {
    if (n !== turn) return;
    if (!e.code) console.error(e);
    put(root, h('div.wait', empty('calendar-x', errText(e), '', h('div.prow', primary(t('home'), { href: '#/' }), btn(t('retry'), { onclick: () => route() })))));
  }
}

boot();
