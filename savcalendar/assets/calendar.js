/**
 * The calendar: day, week, month and agenda, with the calendars on the side. Times are shown in the zone of the settings
 * (the one of the device by default); whole days are dates and never move.
 *
 * What is shown: the events of the calendars that are switched on (own ones and subscriptions), what comes from
 * SavSchedules (polls and slots of the same account) and, when it is there, from SavNewsletters. Only the events of one's
 * own calendars can be changed: the others carry a lock, and opening them says why (see event.js).
 *
 * Choosing dates for SavSchedules: "Find a date" turns drawing on the grid into choosing options for a poll or a sheet
 * of slots; the tray at the bottom creates it (cal.sch.create) and opens it in SavSchedules.
 */
import { ask, btn, dialog, drop, empty, fail, h, icon, iconBtn, inApp, MAC, mobile, primary, put, segmented, swipe, toast, errText } from './ui.js';
import { t, getLang } from './i18n.js';
import { S, api, calById, taskDone } from './store.js';
import { brand, commands, credit, go, prefs, setPrefs, userMenu } from './account.js';
import { addDays, dayKey, keyParts, LOCAL_TZ, parts, todayKey, weekday, zoned, clock, hm, monthLabel, dayLabel, longDay } from './time.js';
import { expand } from './rrule.js';
import { sidebar, openFile } from './sources.js';
import { openItem, editEvent, quickCreate, moveEvent, deleteItem, scheduleDialog, searchDialog, readOnlyWhy, fromOcc, offlineConflict } from './event.js';
import { firstDay, shownDays, weekPanel } from './week.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';
export { firstDay, shownDays };

export const VIEWS = ['day', 'week', 'month', 'agenda'];
const HH = 48; // pixels of an hour in the day and week views
export const viewTz = () => prefs().tz || LOCAL_TZ;
const startOfDay = (k, tz = viewTz()) => { const [y, m, d] = keyParts(k); return zoned(y, m, d, 0, 0, tz); };
export const weekStart = (k) => addDays(k, -((weekday(k) - firstDay() + 7) % 7));
/** The days of the week that holds k, as shown (without the hidden ones). */
const weekDays = (k) => { const a = weekStart(k), on = new Set(shownDays()); return Array.from({ length: 7 }, (_, i) => addDays(a, i)).filter((d) => on.has(weekday(d))); };
const iso = (ms) => new Date(ms).toISOString().replace('.000Z', 'Z');

/** The days a view shows: [first, last + 1) as date keys. */
export function rangeOf(view, k) {
  if (view === 'day') return [k, addDays(k, 1)];
  if (view === 'week') { const a = weekStart(k); return [a, addDays(a, 7)]; }
  if (view === 'month') { const [y, m] = keyParts(k); const a = weekStart(`${y}-${String(m).padStart(2, '0')}-01`); return [a, addDays(a, 42)]; }
  return [k, addDays(k, 30)];
}

// ------------------------------------------------------------------ data

const D = { from: 0, to: 0, events: [], schedules: [], newsletters: [], tasks: [], forms: [], classes: [], invites: [], birthdays: [], trackers: [], turn: 0 };
/** Asks the server for what may touch [a, b) (a margin of two days on each side). */
export async function load(a, b, force) {
  if (!force && a >= D.from && b <= D.to) return false;
  // a day or a week: also the ones next to it, there at once when a finger moves to them
  const n = ++D.turn, more = b - a < 8 * 864e5 ? b - a : 0, from = a - more - 2 * 864e5, to = b + more + 2 * 864e5;
  const r = await api('cal.events', undefined, { from: iso(from), to: iso(to) });
  if (n !== D.turn) return false;
  Object.assign(D, { from, to, events: r.events, schedules: r.schedules || [], newsletters: r.newsletters || [], tasks: r.tasks || [], forms: r.forms || [], classes: r.classes || [], invites: r.invites || [], birthdays: r.birthdays || [], trackers: r.trackers || [] });
  return true;
}
export const forget = () => { D.from = D.to = 0; };
export const allEvents = () => D.events;

// ------------------------------------------------------------------ working together: what the others change, who is here

const CLIENT = Math.random().toString(36).slice(2, 12).padEnd(10, '0'); // this window (a person may have two open)
let rev = '';
/**
 * Asks the server every few seconds (cal.poll) for the version of what this account sees and who else has the same
 * calendars open: every 15 s, every 5 s while somebody else is there, never while the page is hidden. changed(): the
 * version moved (somebody added, changed or deleted something, an answer came, a calendar was shared…); here(): the
 * people changed. Returns the function that stops it.
 */
function live(changed, here) {
  let timer = 0, stop = false, last = '';
  const tick = async () => {
    if (stop) return;
    let quick = false;
    if (document.visibilityState === 'visible' && navigator.onLine !== false && S.user) {
      try {
        const r = await api('cal.poll', { client: CLIENT, cals: S.calendars.filter((c) => c.visible && c.kind !== 'sub').map((c) => c.id), rev });
        S.here = r.here || {};
        // the comments of each calendar (a mark that moves with every new one): an open event reads them again (event.js)
        S.cmStamps = r.cm || {};
        quick = Object.keys(S.here).length > 0;
        const moved = rev && r.rev !== rev;
        // the calendars as they are now (shared, renamed, gone…) only when something moved: the side is drawn again then
        if (moved && Array.isArray(r.calendars)) S.calendars = r.calendars;
        rev = r.rev;
        const who = JSON.stringify(S.here);
        if (moved) changed(); else if (who !== last) here();
        last = who;
      } catch { /* the next time */ }
    }
    if (!stop) timer = setTimeout(tick, quick ? 5000 : 15000);
  };
  timer = setTimeout(tick, 1200);
  return () => { stop = true; clearTimeout(timer); };
}

/**
 * The occurrences in [a, b): every event once, or every time it repeats (minus its exceptions and the occurrences
 * changed on their own), and the items of SavSchedules and SavNewsletters. Each one:
 * {key, e, cal, title, color, allDay, s, en (ms; whole days: midnight in the zone of the view), startKey, endKey,
 *  readOnly, occ (the original start of an occurrence of a repetition), source}
 */
export function occurrences(a, b) {
  const on = new Set(S.calendars.filter((c) => c.visible).map((c) => c.id)), out = [];
  const changed = new Map();
  const norm = (e, x) => (e.allDay ? x.slice(0, 10) : String(Date.parse(x)));
  for (const e of D.events) if (e.recurId) { const k = e.cal + '|' + e.uid; if (!changed.has(k)) changed.set(k, new Set()); changed.get(k).add(norm(e, e.recurId)); }
  const add = (e, cal, start, end, occ, source) => {
    const o = occOne(e, cal, start, end, occ, source);
    if (o.en > a && o.s < b || (o.s === o.en && o.s >= a && o.s < b)) out.push(o);
  };
  for (const e of D.events) {
    if (!on.has(e.cal) || e.status === 'cancelled') continue;
    const cal = calById(e.cal);
    if (e.rrule) {
      const skip = changed.get(e.cal + '|' + e.uid);
      for (const x of expand(e, a, b)) if (!skip?.has(norm(e, x.start))) add(e, cal, x.start, x.end, x.start, 'cal');
    } else add(e, cal, e.start, e.end, e.recurId, 'cal');
  }
  if (prefs().schedules !== false) for (const s of D.schedules) add(s, null, s.start, s.end, null, 'schedules');
  if (prefs().newsletters !== false) for (const s of D.newsletters) add({ ...s, color: '#c2307a' }, null, s.start, s.end, null, 'newsletters'); // the colour of SavNewsletters
  if (prefs().tasks !== false) for (const s of D.tasks) add({ ...s, title: (s.done ? '✓ ' : '') + s.title }, null, s.start, s.end, null, 'tasks'); // the tasks of SavTasks, in the colour of their list
  if (prefs().forms !== false) for (const s of D.forms) add(s, null, s.start, s.end, null, 'forms'); // the deadlines of SavForms, in the colour of the form
  if (prefs().classes !== false) for (const s of D.classes) add({ ...s, title: (s.handed ? '✓ ' : '') + s.title }, null, s.start, s.end, null, 'classes'); // the assignments of SavClasses, in the colour of the class
  if (prefs().invites !== false) for (const s of D.invites) add(s, null, s.start, s.end, null, 'invites'); // the events of SavInvites, sent or answered, in the colour of the invitation
  if (prefs().birthdays !== false) for (const s of D.birthdays) add({ ...s, title: s.age ? t('bday_title_age', { name: s.name, n: s.age }) : t('bday_title', { name: s.name }) }, null, s.start, s.end, null, 'birthdays'); // the birthdays of SavContacts
  if (prefs().trackers !== false) for (const s of D.trackers) add(s, null, s.start, s.end, null, 'trackers'); // the items of SavTrackers on their date (a trip over its days), in the colour of the tracker
  return out.sort((x, y) => x.s - y.s || (y.en - y.s) - (x.en - x.s));
}

/** One occurrence of an item (see occurrences), from its start and end as the server writes them. */
function occOne(e, cal, start, end, occ, source) {
  const tz = viewTz();
  const o = { key: (e.id || '') + '@' + start, e, cal, source, title: e.title || t('no_title'), color: e.color || cal?.color || '#888', allDay: !!e.allDay, readOnly: !!e.readOnly, occ };
  if (o.allDay) { o.startKey = start.slice(0, 10); o.endKey = end.slice(0, 10) > o.startKey ? end.slice(0, 10) : addDays(o.startKey, 1); o.s = startOfDay(o.startKey, tz); o.en = startOfDay(o.endKey, tz); }
  else { o.s = Date.parse(start); o.en = Math.max(o.s, Date.parse(end)); o.startKey = dayKey(o.s, tz); o.endKey = addDays(dayKey(Math.max(o.s, o.en - 1), tz), 1); }
  return o;
}

/**
 * An event opened by its link (#/event/<id>, the email of a new comment): the day it is on, the next time it happens for
 * a repeating one (from today), and that occurrence (o).
 */
export function eventOcc(e) {
  let x = { start: e.start, end: e.end };
  if (e.rrule) {
    const today = startOfDay(todayKey(viewTz()));
    x = expand(e, today, today + 400 * 864e5)[0] || expand(e, Date.parse(e.allDay ? e.start + 'T00:00:00Z' : e.start), today + 864e5).pop() || x;
  }
  const o = occOne(e, calById(e.cal), x.start, x.end, e.rrule ? x.start : e.recurId, 'cal');
  return { day: o.startKey, o };
}

/** Whole days, and timed events of 24 hours or more, go in the row above the hours. */
const longOne = (o) => o.allDay || o.en - o.s >= 864e5;
const tentative = (o) => o.e.status === 'tentative';

// ------------------------------------------------------------------ the screen

let hoursAt = null; // where the hours were scrolled: kept from a day to another, and when the same day is drawn again
let slide = 0; // the next screen comes in from this side (a finger moved the calendar sideways)

// choosing dates for SavSchedules: kept from a week, or a view, to another (each address draws the screen again); left with the calendar
const pick = { on: false, list: [] };
let pickBack = null; // installed: the back of the phone ends the choice of the dates first
const stopPick = () => { pick.on = false; pick.list = []; const b = pickBack; pickBack = null; b?.(); };
addEventListener('hashchange', () => { if (pick.on && !/^(#\/?((day|week|month|agenda)\b.*)?)?$/.test(location.hash)) stopPick(); });

export async function calendarScreen(root, view = '', k = '', opts = {}) {
  view = VIEWS.includes(view) ? view : prefs().view || (mobile() ? 'day' : 'week');
  k = /^\d{4}-\d{2}-\d{2}$/.test(k) ? k : todayKey(viewTz());
  let leaving = false;

  const side = h('nav.cside', { 'aria-label': t('calendars') });
  const main = h('main.cmain');
  const title = h('h1.ctitle');
  const q = h('sav-input', { type: 'search', placeholder: t('search_events'), 'aria-label': t('search'), clearable: true, pill: true, size: 'sm' }, icon('search', { slot: 'prefix' }));
  q.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter' && q.value.trim().length > 1) searchDialog(q.value.trim(), (o) => go(`#/day/${o}`)); });
  // installed on a phone it is a sheet from the bottom, opened from the bar there
  const drawer = inApp() && matchMedia('(max-width: 640px)').matches ? h('sav-dialog.cdrawer', { label: t('calendars'), 'sheet-on-mobile': true }) : h('sav-drawer.cdrawer', { label: t('calendars'), placement: 'start' });
  const openCals = () => { put(drawer, sidebar(api_side())); drawer.show(); };
  const menuBtn = iconBtn('menu', t('calendars'), openCals, { class: 'only-mobile' });
  /** Which day comes first and which days the week and month views show: a panel that stays open while it is used. */
  const daysBtn = h('sav-button', { slot: 'trigger', icon: 'calendar-range', label: t('week_days'), title: t('week_days'), appearance: 'ghost', size: 'sm', square: true });
  const daysMenu = h('sav-popover.daysp', { placement: 'bottom-end', heading: t('week_days'), 'sheet-on-mobile': true }, daysBtn);
  // built at once, not on its first opening: the popover places itself from its size, and an empty one went past the edge
  daysMenu.append(weekPanel((x) => { forget(); refresh(true); if ('firstDay' in x) drawSide(); }));
  const viewSel = segmented(t('view'), view, [['day', '=' + t('v_day'), t('v_day')], ['week', '=' + t('v_week'), t('v_week')], ['month', '=' + t('v_month'), t('v_month')], ['agenda', '=' + t('v_agenda'), t('v_agenda')]], (v) => go(`#/${v}/${k}`), { class: 'vsel' });
  const tray = h('div.tray', { hidden: true });
  // the title bar: the logo on the left, ⋮, the apps and the account on the right (always); between them the buttons each person
  // chooses, in their order (⋮ → Customise the bars, kept with the account). Going back and forth, today and the period shown stay
  // together (on a phone they make a row of their own).
  const T2 = { today: btn(t('today'), { size: 'sm', onclick: () => { hoursAt = null; go(`#/${view}/${todayKey(viewTz())}`); } }), prev: iconBtn('chevron-left', t('previous'), () => step(-1), { kbd: '←' }), next: iconBtn('chevron-right', t('next'), () => step(1), { kbd: '→' }),
    period: title, search: h('div.csearch', q), view: viewSel, days: daysMenu, new: iconBtn('plus', t('new_event'), () => newEvent(), { kbd: 'Alt+Shift+C' }) };
  const TITLE_ITEMS = [['today', 'calendar-check', t('today')], ['prev', 'chevron-left', t('previous')], ['next', 'chevron-right', t('next')], ['period', 'calendar', t('bar_period'), { lock: true }], ['new', 'plus', t('new_event')], ['search', 'search', t('search_events')], ['view', 'calendar-days', t('view')], ['days', 'calendar-range', t('week_days')]];
  const TITLE_DEF = ['today', 'prev', 'next', 'period', '~', 'search', 'view', 'days'];
  const NAV = ['today', 'prev', 'next', 'period'];
  const BARS = window.SavOffice?.bars;
  const barPick = () => (BARS ? BARS.pick(prefs().bars?.title, TITLE_DEF, TITLE_ITEMS) : TITLE_DEF);
  const moreB = drop(h('sav-button', { icon: 'ellipsis-vertical', label: t('more'), title: t('more'), appearance: 'ghost', variant: 'neutral', size: 'sm', square: true }), [
    !mobile() && BARS ? ['settings-2', BARS.menuLabel(), () => barsDialog()] : null, ['settings', t('settings'), () => go('#/settings')]], { placement: 'bottom-end' });
  const top = h('header.ctop'), accountEl = userMenu();
  function layoutTitle() {
    // installed on a phone or a tablet: the bar of the other apps (logo, search, apps, account), and under it the period shown;
    // the calendars are in the bar at the bottom, the days of the week and the rest in the settings
    if (inApp()) return put(top, brand(), h('div.spacer'), iconBtn('search', t('search_events'), findEvents), accountEl, h('div.chead', h('div.cnav', T2.period, T2.prev, T2.next, T2.today)));
    const list = BARS ? BARS.layout(barPick()) : TITLE_DEF, out = [];
    let group = null;
    for (const k of list) {
      if (NAV.includes(k)) { if (!group) { group = h('div.cnav'); out.push(h('div.chead', group)); } group.append(T2[k]); continue; }
      group = null;
      out.push(k === '|' ? h('span.csep.so-sep') : k === '_' ? h('i.bgap') : k === '~' ? h('div.spacer') : T2[k]);
    }
    put(top, menuBtn, brand(), out, moreB, accountEl);
  }
  /** Customising the bars (⋮ → Customise the bars): the window shared by the apps of SavOffice. */
  function barsDialog() {
    BARS.dialog({ bars: [{ id: 'title', items: TITLE_ITEMS, def: TITLE_DEF, before: [[null, 'SavCalendar']], after: [['ellipsis-vertical', t('more')], ['layout-grid', 'SavOffice'], ['user', t('account')]] }], value: { title: barPick() },
      save: async (v) => { await setPrefs({ bars: { ...(prefs().bars || {}), ...v } }); layoutTitle(); } });
  }
  layoutTitle();
  // a right click (a long press) on a bar or on one of its buttons: «Customise…», the window of the bars on that bar
  BARS?.attach?.({ title: top }, barsDialog);
  // phones and tablets: the views in the bar at the bottom of SavOffice (the choice of the view at the top is left out)
  const VI = { day: 'calendar', week: 'calendar-range', month: 'calendar-days', agenda: 'list' };
  const bnav = window.SavOffice?.bottomNav?.({ label: t('view'), current: view, items: [...VIEWS.map((v) => ({ value: v, icon: VI[v], label: t('v_' + v), run: () => go(`#/${v}/${k}`) })),
    // not a view: the sheet with the calendars, and the view shown stays marked
    document.documentElement.dataset.installed ? { value: 'cals', icon: 'menu', label: t('calendars'), run: () => { openCals(); bnav.setCurrent(view); } } : null] });
  // on phones the button for a new event floats above the bar at the bottom (assets/savoffice/savoffice.js)
  const fab = h('sav-button.so-fab', { variant: 'primary', appearance: 'solid', icon: 'plus', size: 'lg', label: t('new_event'), onclick: () => newEvent() });
  put(root, h('div.capp', top, h('div.cbody', side, h('div.cwrap', main, tray)), drawer, fab, bnav));

  const range = () => rangeOf(view, k).map((x) => startOfDay(x));
  function step(dir) {
    const n = view === 'day' ? 1 : view === 'week' ? 7 : view === 'agenda' ? 30 : 0;
    if (n) return go(`#/${view}/${addDays(k, dir * n)}`);
    const [y, m] = keyParts(k), x = new Date(Date.UTC(y, m - 1 + dir, 1));
    go(`#/month/${x.toISOString().slice(0, 10)}`);
  }

  /** What the side panel and the dialogs need from the screen. */
  const api_side = () => ({ day: k, view, pick: startPick, newEvent: () => ctx.newEvent(), redraw: () => { drawSide(); draw(); }, reload: async () => { forget(); await refresh(); drawSide(); }, go: (x) => go(`#/${view}/${x}`), drawer });
  const drawSide = () => put(side, sidebar(api_side()));

  async function refresh(force) {
    const [a, b] = range();
    try { if (await load(a, b, force) || force) draw(); } catch (e) { if (!leaving) fail(e); }
    // the windows open on an event (assets/event.js) see whether somebody else changed it meanwhile
    dispatchEvent(new CustomEvent('savcalendar-live', { detail: { events: D.events } }));
  }
  /** After any change: the data again, then the screen. */
  const changed = async () => { forget(); await refresh(true); drawSide(); };
  const ctx = { changed, tz: viewTz, startPick };

  function draw() {
    const [a, b] = range();
    const list = occurrences(a, b);
    const [k0, k1] = rangeOf(view, k);
    // the day view: the short weekday in a desktop bar («Wed 16 December 2026»), which also holds the search; on phones the title has a row of its own
    const period = view === 'month' ? monthLabel(k) : view === 'day' ? (inApp() ? dayLabel(k, { day: 'numeric', month: 'long', year: 'numeric' }) : mobile() ? longDay(k) : dayLabel(k, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })) : view === 'agenda' ? `${dayLabel(k0, { day: 'numeric', month: 'short' })} – ${dayLabel(addDays(k1, -1), { day: 'numeric', month: 'short', year: 'numeric' })}` : weekTitle(k0, k1);
    // the capital letter in the text itself (not ::first-letter, which the width of the title did not count: «Dicembre 20…»)
    title.textContent = period.charAt(0).toUpperCase() + period.slice(1);
    document.title = title.textContent + ' – SavCalendar';
    if (view === 'month') put(main, monthView(k, list, ctx, pick));
    else if (view === 'agenda') put(main, agendaView(k0, k1, list, ctx));
    else put(main, timeView(view === 'day' ? [k] : weekDays(k), list, ctx, pick));
    if (slide) { main.firstElementChild?.classList.add(slide > 0 ? 'in-next' : 'in-prev'); slide = 0; }
    drawTray();
  }

  // ---------------------------------------------------------------- choosing dates for SavSchedules
  function startPick(first) {
    pick.on = true;
    if (first) pick.list.push(first);
    if (view === 'agenda') return go(`#/week/${k}`);
    draw();
    if (!mobile() && !inApp()) toast(t(view === 'month' ? 'pick_hint_month' : 'pick_hint'), 'primary', { duration: 6000 }); // small screens: the tray says it already, the notice covered its buttons
  }
  function drawTray() {
    tray.hidden = !pick.on;
    if (pick.on && !pickBack) pickBack = window.savBack?.open(() => { pickBack = null; stopPick(); pick.redraw(); });
    if (!pick.on) return;
    const n = pick.list.length;
    put(tray, h('div.tray-in', icon('vote'), h('div.tray-t', h('b', n ? t(n === 1 ? 'picked_1' : 'picked_n', { n }) : t('pick_none')), h('small.muted', t(view === 'month' ? 'pick_hint_month' : 'pick_hint'))),
      h('div.spacer'), btn(t('cancel'), { size: 'sm', appearance: 'ghost', onclick: () => { stopPick(); draw(); } }),
      btn(t('k_slots'), { size: 'sm', icon: 'ticket', disabled: !n, onclick: () => scheduleDialog('slots', pick.list, viewTz(), afterPick) }),
      primary(t('k_poll'), { size: 'sm', icon: 'vote', disabled: !n, onclick: () => scheduleDialog('poll', pick.list, viewTz(), afterPick) })));
  }
  /** The poll or the sheet is made: its dates show up in the calendar (SavSchedules layer). */
  const afterPick = () => { stopPick(); changed(); };
  pick.redraw = draw;
  pick.tray = drawTray;

  // ---------------------------------------------------------------- keys
  // the search: the field of the bar, or a window of its own where the bar has no room for it (a narrow one)
  async function findEvents() {
    if (q.getClientRects().length) { q.focus(); q.select?.(); return; }
    const term = ((await ask(t('search_events'), t('search'), q.value, t('search'))) || '').trim();
    if (term.length > 1) searchDialog(term, (o) => go(`#/day/${o}`));
  }
  const onKey = (e) => {
    if (!e.defaultPrevented && (MAC ? e.metaKey : e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'f' && !q.getClientRects().length && !document.querySelector('sav-dialog[open]')) { e.preventDefault(); findEvents(); return; }
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || document.querySelector('sav-dialog[open]')) return;
    if (e.composedPath().some((x) => /^(input|textarea|sav-input|sav-textarea|sav-select)$/.test(x.localName || ''))) return;
    // a letter is a shortcut only with ⌥⇧ (Alt+Shift), never alone: read from the key itself (on a Mac ⌥ changes the character)
    const L = e.altKey && e.shiftKey && /^Key[A-Z]$/.test(e.code) ? e.code[3].toLowerCase() : null;
    if ((e.altKey && !L) || (!L && /^[a-z]$/i.test(e.key))) return;
    const map = { t: () => go(`#/${view}/${todayKey(viewTz())}`), j: () => step(1), k: () => step(-1), ArrowRight: () => step(1), ArrowLeft: () => step(-1), d: () => go(`#/day/${k}`), w: () => go(`#/week/${k}`), m: () => go(`#/month/${k}`), a: () => go(`#/agenda/${k}`), c: () => newEvent(), n: () => newEvent(), '/': findEvents };
    const kk = L || e.key;
    if (map[kk]) { e.preventDefault(); map[kk](); }
  };
  const newEvent = () => { const s = zoned(...keyParts(k), 9, 0, viewTz()); editEvent(null, { start: s, end: s + 3600e3 }, ctx); };
  ctx.newEvent = newEvent;
  // the search of actions (⌘J / Ctrl+J): the same moves as the keys of the calendar
  commands([t('new_event'), [['plus', t('new_event'), () => newEvent(), 'Alt+Shift+C'], ['search', t('search_events'), findEvents, '/']]],
    [t('today'), [['calendar-check', t('today'), () => go(`#/${view}/${todayKey(viewTz())}`), 'Alt+Shift+T'], ['chevron-left', t('previous'), () => step(-1), '←'], ['chevron-right', t('next'), () => step(1), '→'],
      ...VIEWS.map((v) => [{ day: 'calendar', week: 'calendar-range', month: 'calendar-days', agenda: 'list' }[v], t('v_' + v), () => go(`#/${v}/${k}`), 'Alt+Shift+' + v[0].toUpperCase()])]]);
  addEventListener('keydown', onKey);
  const onVis = () => { if (document.visibilityState === 'visible') refresh(true).catch(() => {}); };
  document.addEventListener('visibilitychange', onVis);
  // the changes of the others appear without reloading; who else has the calendars open shows next to them
  const stopLive = live(() => { if (!leaving) { forget(); refresh(true); drawSide(); } }, () => { if (!leaving) drawSide(); });
  // a change made offline that met a newer version when it left: asked here, never lost
  const onConflict = (ev) => offlineConflict(ev.detail, ctx);
  addEventListener('savcalendar-conflict', onConflict);

  if (prefs().view !== view && VIEWS.includes(view)) setPrefs({ view }).catch(() => {});
  if (navigator.maxTouchPoints) swipe(main, (dir) => { slide = dir; step(dir); });
  // turned (a tablet from upright to its side): the bar of the other shape
  const wide = matchMedia('(max-width: 900px)'), onTurn = () => { layoutTitle(); draw(); };
  wide.addEventListener('change', onTurn);
  drawSide();
  // what is already here is shown at once, and asked again behind it
  if (range()[0] >= D.from && range()[1] <= D.to) draw();
  else put(main, view === 'agenda' ? skeleton('rows', { head: false }) : skeleton('calendar', { head: false }));
  await refresh(true);
  // the link of an email about a comment (#/event/<id>, app.js): the event opens on its day, with its comments
  if (opts.open && side.isConnected) {
    const [a, b] = range(), list = occurrences(a, b).filter((o) => o.source === 'cal' && o.e.id === opts.open.e.id);
    openItem(list.find((o) => o.startKey <= k && o.endKey > k) || list[0] || opts.open, ctx, { comments: true });
  }
  // a .savcal or .ics opened from the device (double click, "Open with")
  // (a file of SavDrive taken in before goes into the same calendar: SavOffice.driveBefore)
  // only by the screen still shown: a file of SavDrive arrives a moment after the first screen, which another one replaces
  // (app.js: route) while this one waits for the events; its sidebar is no longer in the page, nor would the import show there
  if (S.pendingFile && side.isConnected) { const f = S.pendingFile; S.pendingFile = null; openFile(api_side(), f, window.SavOffice?.driveBefore?.()); }
  return () => { leaving = true; stopLive(); wide.removeEventListener('change', onTurn); removeEventListener('savcalendar-conflict', onConflict); removeEventListener('keydown', onKey); document.removeEventListener('visibilitychange', onVis); };
}

function weekTitle(a, b) {
  const [y1, m1] = keyParts(a), [y2, m2] = keyParts(addDays(b, -1));
  if (y1 === y2 && m1 === m2) return monthLabel(a);
  return `${dayLabel(a, { month: 'short', year: y1 === y2 ? undefined : 'numeric' })} – ${dayLabel(addDays(b, -1), { month: 'short', year: 'numeric' })}`;
}

// ------------------------------------------------------------------ pieces

const lockOf = (o) => (o.readOnly ? h('sav-icon.lk', { name: 'lock', label: t('read_only') }) : null);
/** The open comments of an event of a shared calendar: a small speech bubble with how many (only the bubble in the small chips). */
const cmMark = (o) => (o.source === 'cal' && o.e.cm ? h('small.cmk', { title: t(o.e.cm === 1 ? 'cm_open_1' : 'cm_open_n', { n: o.e.cm }) }, h('sav-icon', { name: 'message-square', 'aria-hidden': 'true' }), h('em', String(o.e.cm))) : null);
const srcIcon = (o) => (o.source === 'schedules' ? h('sav-icon.lk', { name: o.e.kind === 'slots' ? 'ticket' : 'vote' }) : o.source === 'newsletters' ? h('sav-icon.lk', { name: 'mail' }) : o.source === 'tasks' ? h('sav-icon.lk', { name: o.e.done ? 'circle-check' : 'list-checks' }) : o.source === 'forms' ? h('sav-icon.lk', { name: 'hourglass' }) : o.source === 'classes' ? h('sav-icon.lk', { name: 'graduation-cap' }) : o.source === 'invites' ? h('sav-icon.lk', { name: 'party-popper' }) : o.source === 'birthdays' ? h('sav-icon.lk', { name: 'cake' }) : o.source === 'trackers' ? h('sav-icon.lk', { name: 'layout-grid' }) : o.e.rrule || o.e.recurId ? h('sav-icon.lk', { name: 'repeat' }) : null);
const timeText = (o, tz) => (o.allDay ? t('all_day') : clock(o.s, tz));
/** What can be done with an event: open it, change it, a copy, one day later, away (what cannot be changed only opens,
 *  with the way to where it can: the other app, a task ticked, a subscription updated) — its right click and ⌘J
 *  (SavOffice.context: the element carries them as soMenu). */
function evMenu(o, ctx) {
  return () => {
    const ro = o.readOnly, run = (p) => Promise.resolve(p).catch(fail), why = readOnlyWhy(o), e = o.e;
    return [
      ['folder-open', t('open'), () => openItem(o, ctx)],
      why?.link ? ['external-link', why.label, () => { location.href = why.link; }] : null,
      ro ? null : ['pencil', t('edit'), () => editEvent(o, null, ctx)],
      // a copy in one's own calendars, at the same time (as «Duplicate» of the event's window); the items of the other apps are theirs
      o.source === 'cal' ? ['copy-plus', t('duplicate'), () => editEvent(null, { ...fromOcc(o), title: o.title, copyOf: e }, ctx)] : null,
      ro ? null : ['calendar-arrow-down', t('move_next_day'), () => run(moveEvent(o, o.s + 864e5, o.en + 864e5, ctx).finally(() => ctx.changed()))],
      o.source === 'tasks' ? ['circle-check', t(e.done ? 'task_reopen' : 'task_done'), () => run(taskDone(e.tid, !e.done).then((r) => { toast(t(e.done ? 'task_reopened' : r.next ? 'task_done_next' : 'task_done_ok'), 'success'); ctx.changed(); }))] : null,
      why?.refresh ? ['refresh-cw', t('refresh_now'), () => run(api('cal.refresh', { id: why.refresh }).then(() => { toast(t('refreshed'), 'success'); ctx.changed(); }))] : null,
      ro ? null : '-', ro ? null : ['trash', t('delete'), () => run(deleteItem(o, ctx)), { danger: true }],
    ].filter(Boolean);
  };
}
/** The right click on an empty place of the calendar (a day, an hour): a new event there, and the day on its own. */
const placeMenu = (pick, create, day, showDay = true) => () => (pick.on ? null : [['plus', t('new_event'), create], showDay ? ['calendar', t('open_day'), () => go(`#/day/${day}`)] : null].filter(Boolean));

function chip(o, ctx, opts = {}) {
  const tz = ctx.tz(), full = o.allDay || opts.bar;
  const b = h('button.chip' + (full ? '.full' : '') + (tentative(o) ? '.tent' : '') + (o.readOnly ? '.ro' : ''), { type: 'button', style: `--c:${o.color}`, title: `${o.title}${o.readOnly ? ' · ' + t('read_only') : ''}`, onclick: (e) => { e.stopPropagation(); openItem(o, ctx); } },
    full ? null : h('i.dot'), full || o.allDay ? null : h('b', clock(o.s, tz)), h('span', o.title), cmMark(o), srcIcon(o), lockOf(o));
  b.soMenu = evMenu(o, ctx);
  return b;
}

// ------------------------------------------------------------------ month

function monthView(k, list, ctx, pick) {
  const [k0] = rangeOf('month', k), [, m] = keyParts(k), today = todayKey(ctx.tz()), tz = ctx.tz();
  const on = new Set(shownDays()), cols = Array.from({ length: 7 }, (_, i) => addDays(k0, i)).filter((d) => on.has(weekday(d)));
  const names = cols.map((d) => h('div', dayLabel(d, { weekday: mobile() ? 'narrow' : 'short' })));
  const max = inApp() && innerHeight > 700 ? 4 : inApp() && innerHeight < 480 ? 2 : mobile() ? 2 : 3;
  const byDay = new Map();
  for (const o of list) for (let d = o.startKey; d < o.endKey; d = addDays(d, 1)) { if (!byDay.has(d)) byDay.set(d, []); byDay.get(d).push(o); }
  const picked = new Set(pick.list.filter((p) => p.day).map((p) => p.day));
  // installed: only the weeks of the month, so each has more room
  const weeks = inApp() ? [4, 5, 6].find((n) => keyParts(addDays(k0, n * 7))[1] !== m) || 6 : 6;
  const cells = Array.from({ length: weeks * 7 }, (_, i) => addDays(k0, i)).filter((d) => on.has(weekday(d))).map((d) => {
    const items = (byDay.get(d) || []).sort((a, b) => (longOne(b) - longOne(a)) || a.s - b.s);
    const more = items.length - max;
    const cell = h('div.mcell' + (keyParts(d)[1] !== m ? '.out' : '') + (d === today ? '.today' : '') + (picked.has(d) ? '.picked' : ''), {
      onclick: () => {
        if (pick.on) { const at = pick.list.findIndex((p) => p.day === d); if (at >= 0) pick.list.splice(at, 1); else pick.list.push({ day: d }); return pick.redraw(); }
        if (inApp()) return go(`#/day/${d}`); // under a finger a day opens, as in the calendars of phones: + makes the event
        quickCreate({ allDay: true, startKey: d, endKey: addDays(d, 1) }, ctx);
      },
      soMenu: placeMenu(pick, () => quickCreate({ allDay: true, startKey: d, endKey: addDays(d, 1) }, ctx), d),
    }, h('button.mnum', { type: 'button', title: longDay(d), onclick: (e) => { e.stopPropagation(); go(`#/day/${d}`); } }, String(keyParts(d)[2])),
      h('div.mlist', items.slice(0, more > 0 ? max - 1 : max).map((o) => chip(o, ctx, { bar: longOne(o) })),
        more > 0 ? h('button.mmore', { type: 'button', onclick: (e) => { e.stopPropagation(); dayList(d, items, ctx); } }, t('n_more', { n: more + 1 })) : null),
      picked.has(d) ? h('sav-icon.pk', { name: 'check' }) : null);
    return cell;
  });
  void tz;
  return h('div.month' + (pick.on ? '.picking' : ''), { style: `--cols:${cols.length};--weeks:${weeks}` }, h('div.mnames', names), h('div.mgrid', cells));
}

/** Everything of one day, in a dialog (from "+3 more"). */
function dayList(d, items, ctx) {
  const day = longDay(d);
  const dlg = dialog({ title: day.charAt(0).toUpperCase() + day.slice(1), width: '24rem', body: h('div.dlist', items.map((o) => { const c = chip(o, ctx, { bar: longOne(o) }); c.addEventListener('click', () => dlg.hide()); return c; })), actions: [{ label: t('open_day'), run: () => go(`#/day/${d}`) }, { label: t('close') }] });
}

// ------------------------------------------------------------------ agenda

function agendaView(k0, k1, list, ctx) {
  const tz = ctx.tz(), today = todayKey(tz), days = [];
  for (let d = k0; d < k1; d = addDays(d, 1)) {
    const items = list.filter((o) => o.startKey <= d && o.endKey > d);
    if (!items.length && d !== today) continue;
    days.push(h('section.aday' + (d === today ? '.today' : ''), h('button.ahead', { type: 'button', onclick: () => go(`#/day/${d}`) }, h('b', String(keyParts(d)[2])), h('span', h('span', dayLabel(d, { weekday: 'long' })), ' ', h('span', dayLabel(d, { month: 'long' })))),
      h('div.alist', items.length ? items.map((o) => h('button.arow' + (tentative(o) ? '.tent' : ''), { type: 'button', style: `--c:${o.color}`, onclick: () => openItem(o, ctx), soMenu: evMenu(o, ctx) },
        h('span.atime', o.allDay || (o.startKey < d && o.endKey > addDays(d, 1)) ? t('all_day') : o.startKey < d ? t('until_t', { t: clock(o.en, tz) }) : `${clock(o.s, tz)}${o.en > o.s ? ' – ' + clock(o.en, tz) : ''}`),
        h('i.dot'), h('span.atitle', h('b', o.title), o.e.place ? h('small.muted', o.e.place) : null), cmMark(o), srcIcon(o), lockOf(o))) : h('p.muted.small', t('nothing_today')))));
  }
  return h('div.agenda', days.length ? days : empty('calendar-days', t('agenda_empty'), t('agenda_empty_t'), primary(t('new_event'), { icon: 'plus', onclick: () => ctx.newEvent() })));
}

// ------------------------------------------------------------------ day and week

/** Overlapping blocks side by side: each item gets col and n (columns of its group). */
function layout(items) {
  items.sort((a, b) => a.top - b.top || b.bottom - a.bottom);
  let group = [], end = -1;
  const close = () => { const cols = []; for (const it of group) { let c = cols.findIndex((last) => last <= it.top); if (c < 0) { c = cols.length; cols.push(0); } cols[c] = it.bottom; it.col = c; } for (const it of group) it.n = cols.length; group = []; };
  for (const it of items) { if (group.length && it.top >= end) { close(); end = -1; } group.push(it); end = Math.max(end, it.bottom); }
  if (group.length) close();
  return items;
}

function timeView(days, list, ctx, pick) {
  const tz = ctx.tz(), today = todayKey(tz), n = days.length;
  // installed on a phone or a tablet, one day has its whole week above it: another day is one tap away
  const strip = n === 1 && inApp() ? Array.from({ length: 7 }, (_, i) => addDays(weekStart(days[0]), i)) : null;
  const head = h('div.tv-head' + (strip ? '.strip' : ''), { style: `--n:${strip ? 7 : n}` }, h('div.gut', h('small', tzShort(tz))), (strip || days).map((d) => h('button.tv-day' + (d === today ? '.today' : '') + (strip && d === days[0] ? '.on' : ''), { type: 'button', 'aria-current': strip && d === days[0] ? 'date' : null, onclick: () => go(`#/day/${d}`) }, h('small', dayLabel(d, { weekday: 'short' })), h('b', String(keyParts(d)[2])))));
  const allRow = allDayRow(days, list, ctx, pick);

  // the hours
  const hours = h('div.tv-hours', Array.from({ length: 24 }, (_, i) => (i ? h('span', { style: `top:${i * HH}px` }, hm(i * 60)) : null)));
  const cols = days.map((d) => {
    const col = h('div.tv-col' + (d === today ? '.today' : ''), { 'data-day': d });
    const s0 = startOfDay(d, tz), s1 = startOfDay(addDays(d, 1), tz), dayLen = (s1 - s0) / 60000;
    const items = list.filter((o) => !longOne(o) && o.en > s0 && o.s < s1 || (!longOne(o) && o.s === o.en && o.s >= s0 && o.s < s1)).map((o) => {
      const top = Math.max(0, (o.s - s0) / 60000), bottom = Math.min(dayLen, (o.en - s0) / 60000);
      return { o, top: top * 1440 / dayLen, bottom: Math.max(top + 22 * 60 / HH, bottom) * 1440 / dayLen, cut: { top: o.s < s0, bottom: o.en > s1 } };
    });
    for (const it of layout(items)) col.append(block(it, ctx, tz));
    for (const p of pick.list) if (p.start && Date.parse(p.start) >= s0 && Date.parse(p.start) < s1) {
      const a = (Date.parse(p.start) - s0) / 60000, b = (Date.parse(p.end) - s0) / 60000;
      col.append(h('button.pick', { type: 'button', style: `top:${a * HH / 60}px;height:${Math.max(18, (b - a) * HH / 60)}px`, title: t('remove'), onclick: (e) => { e.stopPropagation(); pick.list.splice(pick.list.indexOf(p), 1); pick.redraw(); } }, h('b', `${clock(Date.parse(p.start), tz)}–${clock(Date.parse(p.end), tz)}`), icon('x')));
    }
    drawOn(col, d, ctx, pick, tz, n > 1);
    return col;
  });
  const body = h('div.tv-body', { style: `--n:${n};--hh:${HH}px;height:${24 * HH}px` }, hours, cols);
  const ti = days.indexOf(today);
  if (ti >= 0) { const p = parts(Date.now(), tz); body.append(h('div.now', { style: `--i:${ti};top:${(p.h * 60 + p.mi) * HH / 60}px` })); }
  const scroll = h('div.tv-scroll', body);
  requestAnimationFrame(() => { const p = parts(Date.now(), tz), start = ti >= 0 ? Math.max(0, p.h - 2) : (prefs().dayStart ?? 8); scroll.scrollTop = hoursAt ?? start * HH; scroll.addEventListener('scroll', () => { if (scroll.isConnected) hoursAt = scroll.scrollTop; }, { passive: true }); });
  return h('div.tv' + (pick.on ? '.picking' : ''), head, allRow, scroll);
}

/** The row of whole days (open or closed: the same for every day and week view, until the page is loaded again). */
let allOpen = false;
/**
 * The row above the hours: whole days and events of 24 hours or more, as bars across the days, in lanes. It grows up to
 * a few lanes, then the last one says "+N more" under each day that has more (a click opens the whole row, which then
 * scrolls). A click on an empty place makes a whole day there; one's own bars move to another day by dragging.
 */
function allDayRow(days, list, ctx, pick) {
  const n = days.length, first = days[0], last = addDays(days[n - 1], 1), today = todayKey(ctx.tz()), tz = ctx.tz();
  // a bar covers the columns of the days it touches (with hidden days the columns are not consecutive days)
  const bars = list.filter(longOne).map((o) => { const cs = days.map((d, i) => (d >= o.startKey && d < o.endKey ? i : -1)).filter((i) => i >= 0); return { o, a: cs[0], b: cs.length ? cs[cs.length - 1] + 1 : 0 }; }).filter((x) => x.b > x.a);
  const lanes = [];
  for (const x of bars.sort((p, q) => p.a - q.a || (q.b - q.a) - (p.b - p.a))) { let l = lanes.findIndex((end) => end <= x.a); if (l < 0) { l = lanes.length; lanes.push(0); } lanes[l] = x.b; x.lane = l; }
  const max = inApp() && innerHeight < 480 ? 1 : mobile() ? 2 : 3, over = lanes.length > max, open = over && allOpen;
  const shown = over && !open ? max - 1 : lanes.length, rows = Math.max(1, over && !open ? max : lanes.length);
  const row = h('div.tv-all' + (open ? '.open' : '') + (n === 1 ? '.one' : ''), { style: `--n:${n}` });
  const toggle = (v) => { allOpen = v; row.replaceWith(allDayRow(days, list, ctx, pick)); };
  const more = (i) => bars.filter((x) => x.lane >= shown && x.a <= i && x.b > i).length;
  return put(row, h('div.gut', h('small', t('all_day_s')),
    over ? h('button.tv-tog', { type: 'button', title: t(open ? 'all_day_less' : 'all_day_more'), 'aria-label': t(open ? 'all_day_less' : 'all_day_more'), 'aria-expanded': String(open), onclick: () => toggle(!open) }, icon(open ? 'chevron-up' : 'chevron-down')) : null),
  h('div.tv-bars', { style: `--n:${n};--rows:${rows}` },
    days.map((d, i) => h('div.tv-allc' + (d === today ? '.today' : ''), { style: `grid-column:${i + 1}`, title: pick.on ? null : t('new_all_day'), onclick: () => (pick.on ? (pick.list.push({ day: d }), pick.redraw()) : quickCreate({ allDay: true, startKey: d, endKey: addDays(d, 1) }, ctx)),
      soMenu: placeMenu(pick, () => quickCreate({ allDay: true, startKey: d, endKey: addDays(d, 1) }, ctx), d, n > 1) })),
    bars.filter((x) => x.lane < shown).map((x) => {
      const c = chip(x.o, ctx, { bar: true });
      c.style.gridColumn = `${x.a + 1} / ${x.b + 1}`; c.style.gridRow = String(x.lane + 1);
      if (x.o.startKey < first) c.classList.add('cont-l'); if (x.o.endKey > last) c.classList.add('cont-r');
      dragBar(c, x.o, days, ctx, tz);
      return c;
    }),
    over && !open ? days.map((d, i) => { const m = more(i); return m ? h('button.tv-more', { type: 'button', style: `grid-column:${i + 1};grid-row:${rows}`, title: t('n_more', { n: m }), onclick: (e) => { e.stopPropagation(); toggle(true); } }, h('b', '+' + m), h('span', ' ' + t('more_w'))) : null; }) : null,
    pick.list.filter((p) => p.day && days.includes(p.day)).map((p) => h('div.pickbar', { style: `grid-column:${days.indexOf(p.day) + 1};grid-row:1` }, icon('check'), t('all_day')))));
}

/** The same wall clock n days later (across a change of summer time a day is not 24 hours). */
const laterDays = (ms, n, tz) => { const p = parts(ms, tz), [y, m, d] = keyParts(addDays(dayKey(ms, tz), n)); return zoned(y, m, d, p.h, p.mi, tz); };

/** Dragging a bar of the row of whole days to another day (with a mouse or a pen; on touch screens dragging scrolls). */
function dragBar(c, o, days, ctx, tz) {
  if (o.readOnly) return;
  let endedAt = 0;
  // the click that ends a drag does not open the event
  c.addEventListener('click', (e) => { if (Date.now() - endedAt < 400) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  c.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.pointerType === 'touch') return;
    const cells = [...c.parentElement.querySelectorAll('.tv-allc')];
    const colAt = (x) => { const r = cells.map((el) => el.getBoundingClientRect()), i = r.findIndex((b) => x >= b.left && x < b.right); return i >= 0 ? i : x < r[0].left ? 0 : cells.length - 1; };
    const x0 = e.clientX, y0 = e.clientY, from = colAt(x0);
    let to = from, dragging = false;
    // followed on the window (not with a capture of the pointer): the bar moves under the pointer and is not always under it
    const move = (ev) => {
      if (ev.pointerId !== e.pointerId || (!dragging && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5)) return;
      if (!dragging) { dragging = true; c.classList.add('dragging'); }
      to = colAt(ev.clientX);
      c.style.transform = `translateX(${cells[to].getBoundingClientRect().left - cells[from].getBoundingClientRect().left}px)`;
    };
    const up = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      if (!dragging) return;
      endedAt = Date.now();
      if (ev.type === 'pointercancel') to = from;
      const nd = diffDays(days[from], days[to]);
      if (!nd) { c.classList.remove('dragging'); c.style.transform = ''; return; }
      const run = o.allDay ? moveEvent(o, o.s + nd * 864e5, o.en + nd * 864e5, ctx) : moveEvent(o, laterDays(o.s, nd, tz), laterDays(o.en, nd, tz), ctx);
      run.catch(fail).finally(() => ctx.changed());
    };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });
}

const diffDays = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);
const tzShort = (tz) => { try { return new Intl.DateTimeFormat((getLang() === 'it' ? 'it-IT' : 'en-GB'), { timeZone: tz, timeZoneName: 'shortOffset' }).formatToParts(new Date()).find((x) => x.type === 'timeZoneName')?.value || ''; } catch { return ''; } };

/** A timed event in its column: it opens, and (when it is ours and not repeated in a strange way) moves and stretches. */
function block(it, ctx, tz) {
  const o = it.o, short = it.bottom - it.top < 40, px = (it.bottom - it.top) * HH / 60, three = px >= 46; // three: room for the place too
  const b = h('div.blk' + (tentative(o) ? '.tent' : '') + (o.readOnly ? '.ro' : '') + (short ? '.short' : px < 50 ? '.tight' : '') + (it.cut.top ? '.cut-t' : '') + (it.cut.bottom ? '.cut-b' : ''), {
    role: 'button', tabindex: 0, style: `--c:${o.color};top:${it.top * HH / 60}px;height:${(it.bottom - it.top) * HH / 60 - 2}px;left:calc(${(it.col / it.n) * 100}% + 2px);width:calc(${100 / it.n}% - 4px)`,
    title: `${o.title} · ${clock(o.s, tz)}–${clock(o.en, tz)}${o.readOnly ? ' · ' + t('read_only') : ''}`,
    onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openItem(o, ctx); } }, soMenu: evMenu(o, ctx),
  }, h('b', o.title), h('small', `${clock(o.s, tz)}${short ? '' : ' – ' + clock(o.en, tz)}`), o.e.place && three ? h('small', o.e.place) : null, h('span.blk-ic', cmMark(o), srcIcon(o), lockOf(o)), o.readOnly ? null : h('div.rz', { 'aria-hidden': 'true' }));
  dragBlock(b, o, ctx, tz);
  return b;
}

/** Drawing on an empty column: a new event (or, while choosing dates for SavSchedules, an option). */
function drawOn(col, d, ctx, pick, tz, showDay) {
  const snap = 15;
  const minuteAt = (y) => Math.max(0, Math.min(1440, Math.round((y / HH * 60) / snap) * snap));
  // the right click (a long press) on an hour: a new event of the usual length from there
  col.soMenu = (e) => placeMenu(pick, () => {
    const x = Math.min(1440 - snap, minuteAt((e?.clientY ?? 0) - col.getBoundingClientRect().top)), [yy, mm, dd] = keyParts(d), s = zoned(yy, mm, dd, Math.floor(x / 60), x % 60, tz);
    quickCreate({ start: s, end: s + (prefs().duration || 60) * 60000 }, ctx);
  }, d, showDay)();
  col.addEventListener('pointerdown', (e) => {
    if (e.target !== col || e.button !== 0) return;
    const r = col.getBoundingClientRect(), a0 = minuteAt(e.clientY - r.top);
    if (e.pointerType === 'touch') { col.dataset.tap = a0; return; } // on touch screens a tap makes an hour: dragging scrolls
    e.preventDefault();
    let a = a0, b = a0 + snap, moved = false;
    const ghost = h('div.ghost', { style: `top:${a * HH / 60}px;height:${(b - a) * HH / 60}px` }, h('b'));
    const show = () => { ghost.style.top = `${Math.min(a, b) * HH / 60}px`; ghost.style.height = `${Math.max(snap, Math.abs(b - a)) * HH / 60}px`; ghost.firstChild.textContent = `${hm(Math.min(a, b))}–${hm(Math.max(a, b))}`; };
    col.append(ghost); show();
    try { col.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
    const move = (ev) => { const m = minuteAt(ev.clientY - r.top); if (m !== a0) moved = true; b = m === a0 ? a0 + snap : m; show(); };
    const up = () => {
      col.removeEventListener('pointermove', move); col.removeEventListener('pointerup', up); col.removeEventListener('pointercancel', up);
      let x = Math.min(a, b), y = Math.max(a, b);
      if (!moved) y = x + (pick.on ? 60 : (prefs().duration || 60));
      const [yy, mm, dd] = keyParts(d), s = zoned(yy, mm, dd, Math.floor(x / 60), x % 60, tz), en = s + (y - x) * 60000;
      if (pick.on) { ghost.remove(); pick.list.push({ start: iso(s), end: iso(en) }); pick.redraw(); return; }
      quickCreate({ start: s, end: en }, ctx, () => ghost.remove());
    };
    col.addEventListener('pointermove', move); col.addEventListener('pointerup', up); col.addEventListener('pointercancel', up);
  });
  col.addEventListener('click', (e) => {
    if (e.target !== col || col.dataset.tap === undefined) return;
    const x = +col.dataset.tap;
    delete col.dataset.tap;
    const [yy, mm, dd] = keyParts(d), s = zoned(yy, mm, dd, Math.floor(x / 60), x % 60, tz), en = s + 60 * 60000;
    if (pick.on) { pick.list.push({ start: iso(s), end: iso(en) }); pick.redraw(); return; }
    quickCreate({ start: s, end: en }, ctx);
  });
}

/** Moving a block (to another time or day) and stretching it from the bottom edge. A click opens it. */
function dragBlock(b, o, ctx, tz) {
  b.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const resize = e.target.classList.contains('rz');
    const x0 = e.clientX, y0 = e.clientY, top0 = parseFloat(b.style.top), h0 = parseFloat(b.style.height);
    const body = b.closest('.tv-body'), cols = [...body.querySelectorAll('.tv-col')], col0 = b.parentElement;
    let dy = 0, dcol = 0, dragging = false;
    const canMove = !o.readOnly && e.pointerType !== 'touch';
    const move = (ev) => {
      if (!canMove) return;
      if (!dragging && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5) return;
      if (!dragging) { dragging = true; b.classList.add('dragging'); try { b.setPointerCapture(e.pointerId); } catch { /* gone */ } }
      dy = Math.round(((ev.clientY - y0) / HH * 60) / 15) * 15;
      if (resize) { b.style.height = `${Math.max(HH / 4, h0 + dy * HH / 60)}px`; return; }
      const at = cols.findIndex((c) => { const r = c.getBoundingClientRect(); return ev.clientX >= r.left && ev.clientX < r.right; });
      dcol = at < 0 ? dcol : at - cols.indexOf(col0);
      b.style.top = `${top0 + dy * HH / 60}px`;
      b.style.transform = `translateX(${dcol * col0.getBoundingClientRect().width}px)`;
    };
    const up = (ev) => {
      b.removeEventListener('pointermove', move); b.removeEventListener('pointerup', up); b.removeEventListener('pointercancel', up);
      // a finger that scrolls the hours, or goes to another day, starting from an event does not open it
      if (!dragging) { if (ev.type === 'pointerup' && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 10) openItem(o, ctx); return; }
      if (!dy && !dcol) { b.classList.remove('dragging'); b.style.transform = ''; return; }
      // the days between the two columns (with hidden days they are more than the columns); across a change of summer
      // time a day is not 24 hours: the move keeps the wall clock of the view
      const nd = dcol ? diffDays(col0.dataset.day, cols[cols.indexOf(col0) + dcol].dataset.day) : 0;
      const shift = (ms) => (nd ? laterDays(ms, nd, tz) : ms) + dy * 60000;
      const s = resize ? o.s : shift(o.s), en = resize ? Math.max(o.s + 15 * 60000, o.en + dy * 60000) : shift(o.en);
      moveEvent(o, s, en, ctx).catch(fail).finally(() => ctx.changed());
    };
    b.addEventListener('pointermove', move); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
  });
}

void errText; void drop;
