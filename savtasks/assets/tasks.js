/**
 * The screen of SavTasks: a bar, the side (smart views, then the lists), and the main card with the quick add and the
 * tasks of the view. A list shows as a list (drag to reorder), as a board (board.js) or as a Gantt chart (gantt.js). A task opens on the side
 * (task.js). The screen stays while the address changes view: only the side and the card are drawn again.
 *
 * Smart views: today (late and due today), upcoming (by day), inbox, starred, done (the last 60 days), labels, search,
 * and "From SavSchedules": what SavSchedules asks of the account (polls to decide, places booked), read-only; "Time"
 * (track.js): the time tracked, whose timer is always in the bar while it runs; and "Trash": the lists and the tasks
 * moved to the trash, for 30 days (as the Trash of the other apps of SavOffice).
 *
 * Lists with other people (share.js, together.js): an own list is shared from its head («Share»); the lists of others
 * shared with the account are in the side under «Shared with me», with their owner and the permission. Who only reads
 * sees the tasks but changes nothing. In a list with other people a task can be given to one of them: then it counts in
 * the Today, Upcoming, Starred and reminders of that person only. The others on the list are shown in its head (and on
 * the task they have open); what they change arrives by itself and the screen is drawn again (never while typing or
 * dragging: just after).
 */
import { btn, confirm, dialog, drop, dropBtn, empty, errText, face, fail, h, icon, iconBtn, inApp, mobile, put, segmented, toast, K } from './ui.js';
import { getLang, has, t, when } from './i18n.js';
import { S, api, canWrite, forMe, fromTrash, inbox, isOwn, keep, listById, loadAll, personName, pick, taskById, toTrash } from './store.js';
import { peopleOn, seeing, syncSoon } from './together.js';
import { reportList, shareDialog, sharedBy } from './share.js';
import { cmBadge, cmButton, cmOn, commentsPanel } from './threads.js';
import { shareLabel } from '../../assets/savoffice/levels.js';
import { brand, commands, go, homeDefs, prefs, setPrefs, userMenu } from './account.js';
import { addDays, clock, dayLabel, daysBetween, longDay, relDay, todayKey } from './time.js';
import { parseQuick } from './parse.js';
import { openTask, describeRule, listDialog } from './task.js';
import { boardView } from './board.js';
import { ganttView } from './gantt.js';
import { isMatrix, KINDS, newDialog } from './create.js';
import { tableView } from './table.js';
import { addDialog } from './add.js';
import { habitsView, habitsToday } from './habits.js';
import { paintTimers, rowTimer, stopTimer, timeMeta, timeView, timerBar } from './track.js';

const tz = () => prefs().tz || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
const today = () => todayKey(tz());
const live = (l) => l && !l.archived;
const liveLists = () => S.lists.filter(live);
const liveTasks = () => { const on = new Set(liveLists().map((l) => l.id)); return S.tasks.filter((x) => on.has(x.list)); };
// the smart views (Today, Upcoming, Starred, labels): what counts for the account (forMe: not given to somebody else)
const openOnes = () => liveTasks().filter((x) => !x.done && forMe(x));
/** Lists where the account can add tasks (its own, and the ones of others it can write in). */
export const writableLists = () => S.lists.filter((l) => !l.archived && canWrite(l));
/** The inbox and the lists of habits are personal: they are never shared. */
export const shareable = (l) => isOwn(l) && !l.inbox && l.view !== 'habits' && !l.review;
const byPos = (a, b) => a.position - b.position || (a.created < b.created ? -1 : 1);
const dueKey = (x) => (x.due || '9999-99-99') + (x.time || '99:99');
const SORTS = { manual: byPos, due: (a, b) => dueKey(a).localeCompare(dueKey(b)) || byPos(a, b), priority: (a, b) => b.priority - a.priority || dueKey(a).localeCompare(dueKey(b)) || byPos(a, b), title: (a, b) => a.title.localeCompare(b.title, getLang()), created: (a, b) => (a.created < b.created ? 1 : -1) };
export const PRIO = ['', 'low', 'medium', 'high'];
export const PRIO_COLOR = ['', '#1f56d1', '#a16207', '#c93a2f'];

/** The ones of a smart view or a list, with the title of the view: {title, icon, color, tasks, list, groups} */
/** Whether the link of the email of a comment asked for the comments of this task or list (app.js): once. */
const cmFromMail = (id) => { if (sessionStorage.getItem('savtasks-cm') !== id) return false; sessionStorage.removeItem('savtasks-cm'); return true; };

function viewData(view, arg) {
  const k = today();
  if (view === 'l' || view === 't') {
    const l = listById(arg) || inbox();
    return { title: l.name, icon: l.icon || (l.inbox ? 'inbox' : 'list-checks'), color: l.color, list: l };
  }
  if (view === 'inbox') { const l = inbox(); return { title: l.name, icon: 'inbox', color: l.color, list: l }; }
  if (view === 'today') {
    const all = openOnes().filter((x) => x.due && x.due <= k);
    const late = all.filter((x) => x.due < k).sort(SORTS.due), now = all.filter((x) => x.due === k).sort(SORTS.due);
    const sch = [...S.schedules, ...(S.classes || [])].filter((i) => schDay(i) && schDay(i) <= k);
    return { title: t('v_today'), sub: longDay(k), icon: 'sun', color: '#a16207', groups: [[t('overdue'), late, 'late'], [t('today'), now, 'today']], sch, count: all.length };
  }
  if (view === 'upcoming') {
    const later = openOnes().filter((x) => x.due && x.due > k).sort(SORTS.due);
    const m = new Map();
    const horizon = addDays(k, 14);
    for (const x of later) { const g = x.due <= horizon ? x.due : 'later'; if (!m.has(g)) m.set(g, []); m.get(g).push(x); }
    const groups = [...m.entries()].map(([g, list]) => [g === 'later' ? t('later') : relDay(g, t, tz()) + (daysBetween(k, g) > 1 && daysBetween(k, g) < 7 ? ' · ' + dayLabel(g, { day: 'numeric', month: 'short' }) : ''), list, g === 'later' ? 'later' : 'day', g]);
    // a day without tasks still shows, for the next 7 days: something can be dropped there
    for (let i = 1; i <= 7; i++) { const d = addDays(k, i); if (!m.has(d)) groups.push([relDay(d, t, tz()) + (i > 1 && i < 7 ? ' · ' + dayLabel(d, { day: 'numeric', month: 'short' }) : ''), [], 'day', d]); }
    groups.sort((a, b) => String(a[3] || 'z').localeCompare(String(b[3] || 'z')));
    return { title: t('v_upcoming'), icon: 'calendar-days', color: '#1f56d1', groups, sch: [...S.schedules, ...(S.classes || [])].filter((i) => schDay(i) && schDay(i) > k), count: later.length };
  }
  if (view === 'starred') { const list = openOnes().filter((x) => x.starred).sort(SORTS.due); return { title: t('v_starred'), icon: 'star', color: '#a16207', groups: [[null, list]], count: list.length }; }
  if (view === 'done') {
    const list = liveTasks().filter((x) => x.done && forMe(x)).sort((a, b) => (a.done < b.done ? 1 : -1));
    const m = new Map();
    for (const x of list) { const g = new Intl.DateTimeFormat('en-CA', { timeZone: tz() }).format(new Date(x.done)); if (!m.has(g)) m.set(g, []); m.get(g).push(x); }
    return { title: t('v_done'), icon: 'circle-check', color: '#0e7b58', groups: [...m.entries()].map(([g, l]) => [relDay(g, t, tz()), l]), count: list.length, doneView: true };
  }
  if (view === 'schedules') return { title: t('v_schedules'), icon: 'vote', color: '#1f56d1', schedulesView: true, count: S.schedules.length };
  if (view === 'classes') return { title: t('v_classes'), icon: 'graduation-cap', color: '#2f7a4c', schedulesView: true, classesView: true, count: (S.classes || []).length };
  if (view === 'time') return { title: t('v_time'), icon: 'timer', color: '#6a2cf0', timeView: true };
  if (view === 'trash') return { title: t('trash'), icon: 'trash', color: '#4a5875', trashView: true, count: S.trash.lists.length + S.trash.tasks.length };
  if (view === 'tag') { const list = openOnes().filter((x) => x.tags.includes(arg)).sort(SORTS.due); return { title: '#' + arg, icon: 'tag', color: '#4a5875', groups: [[null, list]], count: list.length, tag: arg }; }
  if (view === 'search') {
    const q = arg.toLowerCase();
    const list = liveTasks().filter((x) => (x.title + ' ' + x.notes + ' ' + x.tags.join(' ') + ' ' + x.checklist.map((c) => c.t).join(' ')).toLowerCase().includes(q)).sort((a, b) => (!!a.done - !!b.done) || SORTS.due(a, b));
    return { title: t('results_for', { q: arg }), icon: 'search', color: '#4a5875', groups: [[null, list]], count: list.length, search: true };
  }
  return viewData('today');
}
/** «1 task», «3 tasks»: the key with 1 at its end is the one for a single thing. */
const count = (k, n) => t(n === 1 && has(k + '1') ? k + '1' : k, { n });
const schDay = (i) => i.due || (i.start ? new Intl.DateTimeFormat('en-CA', { timeZone: tz() }).format(new Date(i.start)) : null);

// ------------------------------------------------------------------ the screen

let screen = null;

export async function tasksScreen(root, view, arg) {
  if (!screen || !root.contains(screen.el)) screen = build(root);
  screen.view = view;
  screen.arg = arg;
  // a list of someone else that the app does not have yet: shared with the account, open to anyone with the link, or
  // reported (a master looks at it, read-only)
  if (view === 'l' && arg && !listById(arg)) {
    try {
      const r = await api('tasks.list.open', undefined, { id: arg });
      if (!listById(r.list.id)) S.lists.push(r.review ? { ...r.list, review: true, role: 'viewer' } : r.list);
      for (const x of r.tasks) keep(x);
      Object.assign(S.cm, r.comments && !Array.isArray(r.comments) ? r.comments : {});
      syncSoon();
    } catch (e) {
      toast(e.code === 'list_suspended' ? t('err_list_suspended') : e.code === 'not_found' ? t('err_list_gone') : errText(e), 'danger');
      go('#/today');
      return () => {};
    }
  }
  if (view === 't') {
    const x = taskById(arg);
    if (!x) { await loadAll().catch(() => {}); }
    const y = taskById(arg);
    if (!y) { toast(t('err_not_found'), 'danger'); go('#/today'); return () => {}; }
    screen.arg = y.list;
    screen.draw();
    openTask(y.id, screen.ctx);
    // from the email of a comment: down to the comments of the task, once its window shows them
    if (cmFromMail(arg)) { let n = 0; const down = () => { const s = document.querySelector('.dcm'); if (s) s.scrollIntoView({ block: 'start', behavior: 'smooth' }); else if (++n < 60) requestAnimationFrame(down); }; requestAnimationFrame(down); }
  } else {
    screen.draw();
    // from the email of a comment on the whole list: its comments open
    const l = view === 'l' && cmFromMail(arg) ? listById(arg) : null;
    if (l) commentsPanel(l, (id) => openTask(id, screen.ctx));
  }
  // the search of actions (⌘J / Ctrl+J): new, the views of the side, the lists to open
  commands([t('new_l'), [['plus', t('new_l'), () => newTaskDialog(screen)], ['circle-check', t('k_new'), () => { const f = root.querySelector('.qadd'); if (f) f.focus(); else newTaskDialog(screen); }, 'Alt+Shift+N'], ['list-plus', t('new_list_dots'), () => newDialog(screen.ctx, { kind: 'list' })], ...KINDS.filter(([k]) => k !== 'task' && k !== 'list').map(([k, ic, name, text]) => [ic, t('new_l') + ' › ' + t(name), () => newDialog(screen.ctx, { kind: k }), null, t(text)]), ['file-up', t('open_file'), () => import('./files.js').then((m) => m.openFileDialog())]]],
    [t('views'), [['sun', t('v_today'), '#/today', 'Alt+Shift+T'], ['calendar-days', t('v_upcoming'), '#/upcoming', 'Alt+Shift+U'], ['inbox', inbox()?.name || t('inbox'), '#/inbox', 'Alt+Shift+I'], ['star', t('v_starred'), '#/starred', 'Alt+Shift+S'], ['circle-check', t('v_done'), '#/done'], prefs().schedules !== false ? ['vote', t('v_schedules'), '#/schedules'] : null, S.classes && prefs().classes !== false ? ['graduation-cap', t('v_classes'), '#/classes'] : null, ['timer', t('v_time'), '#/time'], ['trash', t('trash'), '#/trash'], S.timer ? ['square', t('tt_stop'), () => stopTimer().then(() => screen.draw()).catch(fail)] : null]],
    // (asked each time the search opens: a list just made, archived or renamed, the labels in use)
    [t('my_lists'), () => [...S.lists.filter((l) => !l.inbox).map((l) => [l.icon || 'list', l.name, '#/l/' + l.id, null, l.archived ? t('archived') : null]), ...[...new Set(openOnes().flatMap((x) => x.tags))].slice(0, 24).map((g) => ['tag', '#' + g, '#/tag/' + encodeURIComponent(g)])]]);
  if (S.pendingFile) import('./files.js').then((m) => m.openPending());
  addEventListener('keydown', screen.onKey);
  document.addEventListener('visibilitychange', screen.onVis);
  addEventListener('savoffice-home', screen.onHome);
  addEventListener('savtasks-remote', screen.onRemote);
  return () => { removeEventListener('keydown', screen.onKey); document.removeEventListener('visibilitychange', screen.onVis); removeEventListener('savoffice-home', screen.onHome); removeEventListener('savtasks-remote', screen.onRemote); driveList(null); seeing(null); };
}

function build(root) {
  const side = h('nav.tside', { 'aria-label': t('lists') });
  const main = h('main.tmain');
  const q = h('sav-input', { type: 'search', placeholder: t('search_tasks'), 'aria-label': t('search'), clearable: true, pill: true, size: 'sm' }, icon('search', { slot: 'prefix' }));
  q.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter' && q.value.trim()) go('#/search/' + encodeURIComponent(q.value.trim())); if (e.key === 'Escape') q.blur(); });
  // installed on a phone it is a sheet from the bottom, opened from the bar there
  const drawer = inApp() && matchMedia('(max-width: 640px)').matches ? h('sav-dialog.tdrawer', { label: t('lists'), 'sheet-on-mobile': true }) : h('sav-drawer.tdrawer', { label: t('lists'), placement: 'start' });
  const openLists = () => { put(drawer, sidebar(sc)); drawer.show(); };
  const menuBtn = iconBtn('menu', t('lists'), openLists, { class: 'only-mobile' });
  const nav = h('sav-bottom-nav.tbottom', { label: t('views') });
  const el = h('div.tapp', h('header.ttop', menuBtn, brand(), h('div.spacer'), timerBar(() => sc.draw()), h('div.tsearch', q), userMenu()), h('div.tbody', side, h('div.twrap', main)), nav, drawer);
  put(root, el);

  const sc = {
    el, view: 'today', arg: '', drawer, openLists, q,
    ctx: null,
    draw() {
      put(side, sidebar(sc));
      drawMain(main, sc);
      drawNav(nav, sc);
      paintTimers();
      document.title = (viewData(sc.view, sc.arg).title || 'SavTasks') + ' – SavTasks';
      reminders.check();
    },
  };
  sc.ctx = { redraw: () => sc.draw(), tz, screen: sc, refresh: async () => { await loadAll(); sc.draw(); } };
  sc.onKey = (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || document.querySelector('sav-dialog[open], sav-drawer[open]')) return;
    if (e.composedPath().some((x) => /^(input|textarea|sav-input|sav-textarea|sav-select|sav-search|sav-chip-input|sav-date-picker|sav-time-picker)$/.test(x.localName || ''))) return;
    // a letter is a shortcut only with ⌥⇧ (Alt+Shift), never alone: read from the key itself (on a Mac ⌥ changes the character)
    const L = e.altKey && e.shiftKey && /^Key[A-Z]$/.test(e.code) ? e.code[3].toLowerCase() : null;
    if ((e.altKey && !L) || (!L && /^[a-z]$/i.test(e.key))) return;
    const map = { n: () => main.querySelector('.qadd')?.focus(), q: () => main.querySelector('.qadd')?.focus(), '/': () => q.focus(), t: () => go('#/today'), u: () => go('#/upcoming'), i: () => go('#/inbox'), s: () => go('#/starred') };
    const kk = L || e.key;
    if (map[kk]) { e.preventDefault(); map[kk](); }
  };
  // the views pinned, or their order, chosen again (here, in another tab, from the account): the side and the bar drawn again
  sc.onHome = (e) => { if (e.detail?.app === 'savtasks' && el.isConnected) { put(side, sidebar(sc)); drawNav(nav, sc); } };
  let last = Date.now();
  sc.onVis = () => { if (document.visibilityState === 'visible' && Date.now() - last > 30000) { last = Date.now(); sc.ctx.refresh().catch(() => {}); } };
  // what the others changed (together.js): drawn again at once, or just after typing, dragging or a press ends
  let pending = false, down = false;
  const busy = () => { const a = document.activeElement; return down || document.body.classList.contains('dragging') || (a && a !== document.body && el.contains(a) && /^(input|textarea|sav-input|sav-textarea|sav-chip-input|sav-select)$/.test(a.localName)); };
  const flush = () => { if (!pending || !el.isConnected) return; if (busy()) return setTimeout(flush, 800); pending = false; sc.draw(); };
  el.addEventListener('pointerdown', () => { down = true; });
  addEventListener('pointerup', () => { if (down) { down = false; if (pending) setTimeout(flush, 300); } });
  el.addEventListener('focusout', () => { if (pending) setTimeout(flush, 100); });
  sc.onRemote = (e) => {
    const d = e.detail || {};
    if (sc.view === 'l' && (d.lost || []).includes(sc.arg)) { toast(t('err_list_gone'), 'warning'); go('#/today'); return; }
    // only who is on the list changed: their faces, without drawing everything again
    if (!d.tasks?.length && !d.lists?.length && !d.lost?.length && !d.comments?.length) return paintPeople(main);
    pending = true;
    flush();
  };
  return sc;
}

// ------------------------------------------------------------------ side

function sidebar(sc) {
  const k = today(), open = openOnes();
  const n = { today: open.filter((x) => x.due && x.due <= k).length, late: open.filter((x) => x.due && x.due < k).length, upcoming: open.filter((x) => x.due && x.due > k && x.due <= addDays(k, 7)).length, starred: open.filter((x) => x.starred).length, inbox: open.filter((x) => x.list === inbox()?.id).length };
  const cur = (v, a = '') => sc.view === v && (!a || sc.arg === a);
  const close = () => sc.drawer.hide?.();
  const link = (v, ic, label, count, o = {}) => h('a.vrow' + (cur(v, o.arg) ? '.on' : ''), { href: '#/' + v + (o.arg ? '/' + o.arg : ''), style: o.color ? `--c:${o.color}` : null, onclick: close, 'aria-current': cur(v, o.arg) ? 'page' : null },
    icon(ic), h('span', label), count ? h('sav-badge', { pill: true, size: 'sm', variant: o.late ? 'danger' : 'neutral', appearance: o.late ? 'solid' : 'soft' }, String(count)) : null, o.running ? h('i.ttdot', { title: t('tt_running') }) : null);
  // the views pinned, then «More sections» with the others (folded unless the view shown is one of them): which are pinned and
  // in which order is chosen in Settings › Look (SavOffice.home)
  const HOME = window.SavOffice?.home, defs = homeDefs();
  const { pinned, other } = HOME ? HOME.split('savtasks', defs) : { pinned: defs, other: [] };
  const cnt = { today: n.today, upcoming: n.upcoming, inbox: n.inbox, starred: n.starred, schedules: S.schedules.length, classes: (S.classes || []).length, trash: S.trash.lists.length + S.trash.tasks.length };
  const viewRow = (d) => { const x = link(d.id, d.icon, d.label, cnt[d.id] || 0, { color: d.color, late: d.id === 'today' && n.late > 0, running: d.id === 'time' && !!S.timer }); x.soHome = { app: 'savtasks', defs, id: d.id }; return x; };
  const lists = S.lists.filter((l) => !l.inbox && !l.archived && isOwn(l)), archived = S.lists.filter((l) => l.archived);
  // the lists of others shared with the account (or opened by their link), after the own ones
  const others = S.lists.filter((l) => !isOwn(l) && !l.review);
  const counts = new Map();
  for (const x of liveTasks()) if (!x.done) counts.set(x.list, (counts.get(x.list) || 0) + 1);
  const lrow = (l) => h('div.lrow' + (cur('l', l.id) ? '.on' : ''), { 'data-id': l.id, style: `--c:${l.color}`, role: 'link', tabindex: 0, onclick: () => { close(); go('#/l/' + l.id); }, onkeydown: (e) => { if (e.key === 'Enter') { close(); go('#/l/' + l.id); } } },
    l.icon ? icon(l.icon, { class: 'licon' }) : h('i.ldot'), h('span', l.name), l.shared ? icon('users', { class: 'lk', label: isOwn(l) ? t('shared_list') : t('shared_by', { name: l.owner || '' }) }) : null, l.view === 'board' ? icon(isMatrix(l) ? 'grid-2x2' : 'square-kanban', { class: 'lk', label: t(isMatrix(l) ? 'matrix' : 'board') }) : l.view === 'habits' ? icon('flame', { class: 'lk', label: t('habits') }) : l.view === 'table' ? icon('table', { class: 'lk', label: t('as_table') }) : l.view === 'gantt' ? icon('chart-gantt', { class: 'lk', label: t('gantt') }) : null, counts.get(l.id) ? h('small.muted', String(counts.get(l.id))) : null);
  // the right click (a long press) on a list: open it, then what its ⋮ offers
  const withMenu = (r, l) => Object.assign(r, { soMenu: () => [['folder-open', t('open'), () => { close(); go('#/l/' + l.id); }], '-', ...listItems(l, sc)].filter(Boolean) });
  const sortable = h('sav-sortable.lsort', { style: '--gap:1px' }, lists.map((l) => withMenu(lrow(l), l)));
  sortable.addEventListener('sav-sort', async (e) => {
    const ids = e.detail.order;
    S.lists.sort((a, b) => (a.inbox ? -1 : b.inbox ? 1 : ids.indexOf(a.id) - ids.indexOf(b.id)));
    await api('tasks.list.order', { ids }).catch(fail);
  });
  const add = drop(h('sav-button', { icon: 'plus', label: t('new_list'), appearance: 'ghost', size: 'sm', square: true }), [
    ['list-plus', t('new_list_dots'), () => { close(); newDialog(sc.ctx, { kind: 'list' }); }],
    '-', ['file-up', t('open_file'), () => { close(); import('./files.js').then((m) => m.openFileDialog()); }]], { placement: 'bottom-end', label: t('new_list') });
  // installed: the views are in the bar at the bottom, + floats above it, the other apps are in the bar on top
  const app = inApp();
  return h('div.side',
    app ? null : h('div.sbtns', btn(t('new_l'), { icon: 'plus', variant: 'primary', appearance: 'solid', size: 'lg', class: 'newbtn', onclick: () => { close(); newTaskDialog(sc); } })),
    app ? null : pinned.map(viewRow),
    other.length && !app ? Object.assign(h('sav-details.sarch.smore', { summary: HOME.text('more'), appearance: 'plain', open: other.some((d) => cur(d.id)) || null }, h('div.stack0', other.map(viewRow))), { soHome: { app: 'savtasks', defs, id: null } }) : null,
    h('div.shead', h('span', t('my_lists')), add),
    lists.length ? sortable : h('p.muted.small.snone', t('no_lists')),
    others.length ? [h('div.shead', h('span', t('shared_with_me'))), h('div.stack0', others.map((l) => withMenu(lrow(l), l)))] : null,
    archived.length ? h('sav-details.sarch', { summary: t('archived_n', { n: archived.length }), appearance: 'plain' }, h('div.stack0', archived.map((l) => withMenu(lrow(l), l)))) : null,
    tagCloud(sc),
    app ? null : h('div.sfoot', h('a.oapp', { href: S.calendarUrl }, h('img', { src: '../savcalendar/icons/favicon.svg', alt: '', width: 20, height: 20 }), 'SavCalendar'), h('a.oapp', { href: S.schedulesUrl }, h('img', { src: '../savschedules/icons/favicon.svg', alt: '', width: 20, height: 20 }), 'SavSchedules')));
}
function tagCloud(sc) {
  const m = new Map();
  for (const x of openOnes()) for (const g of x.tags) m.set(g, (m.get(g) || 0) + 1);
  if (!m.size) return null;
  return [h('div.shead', h('span', t('labels'))), h('div.tags', [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 24).map(([g, c]) => h('a.tagl' + (sc.view === 'tag' && sc.arg === g ? '.on' : ''), { href: '#/tag/' + encodeURIComponent(g), onclick: () => sc.drawer.hide?.() }, '#' + g, h('small', String(c)))))];
}

/** On phones, the bar at the bottom: the views pinned (today, upcoming, inbox unless chosen otherwise), lists. */
function drawNav(nav, sc) {
  const k = today(), late = openOnes().filter((x) => x.due && x.due <= k).length;
  // three views pinned at most (SavOffice.home: the same order as the side); the others and the lists under "More": the
  // action sheet of SavOffice (as in every app)
  const HOME = window.SavOffice?.home, defs = homeDefs();
  const b = HOME ? HOME.bar('savtasks', defs) : { defs, max: 5 };
  const bar = b.defs.slice(0, Math.min(3, b.max - 1)), rest = b.defs.slice(bar.length);
  const inBar = bar.some((d) => d.id === sc.view);
  const app = inApp(), inLists = app && ['l', 'tag'].includes(sc.view);
  const it = (v, ic, label, badge) => h('sav-bottom-nav-item', { icon: ic, label, href: v ? '#/' + v : null, value: v || 'more', current: (v ? sc.view === v : !inBar && !inLists) || null, badge: badge || null });
  put(nav, ...bar.map((d) => it(d.id, d.icon, d.id === 'inbox' ? t('inbox') : d.label, d.id === 'today' ? late : 0)), app ? h('sav-bottom-nav-item', { icon: 'list-checks', label: t('lists'), value: 'lists', current: inLists || null }) : null, it('', 'so-ellipsis', t('more')));
  nav.onclick = (e) => {
    const i = e.target.closest('sav-bottom-nav-item');
    if (!i || i.getAttribute('href')) return;
    if (i.getAttribute('value') === 'lists') { sc.openLists(); requestAnimationFrame(() => drawNav(nav, sc)); return; } // not a view: the one shown stays marked
    const lists = app ? [] : S.lists.filter((l) => !l.inbox && !l.archived), on = (v, a = '') => sc.view === v && (!a || sc.arg === a);
    const open = () => window.SavOffice?.actionSheet?.({ title: t('more'), items: [
      ...rest.map((d) => [d.icon, d.label, () => go('#/' + d.id), { current: on(d.id) }]),
      rest.length && lists.length ? '-' : null, ...lists.map((l) => [l.icon || 'list', l.name, () => go('#/l/' + l.id), { current: on('l', l.id) }]),
      ...(app ? [] : ['-', ['list-plus', t('new_list_dots'), () => newDialog(sc.ctx, { kind: 'list' })]])] });
    open();
  };
}

// ------------------------------------------------------------------ main

function drawMain(main, sc) {
  const d = viewData(sc.view, sc.arg), ctx = sc.ctx;
  ctx.list = d.list || null;
  ctx.view = sc.view;
  const l = d.list;
  driveList(l);
  seeing(l && l.shared ? l.id : null); // who is on this list: the others see it (together.js)
  if (d.timeView) return timeView(main, ctx);
  if (d.trashView) return trashView(main, d, sc);
  const head = h('div.vhead', { style: `--c:${d.color || 'var(--sav-color-primary)'}` },
    h('span.vicon', icon(d.icon || 'list-checks')),
    // data-so-name: a list from a file of SavDrive (.md, .txt) shows its format right after its name (assets/savoffice/savoffice.js)
    h('div.vtitle', l ? { 'data-so-name': '' } : {}, h('h1', d.title), h('small.muted', d.sub || (l ? count(l.view === 'habits' ? 'n_habits' : 'n_open', liveTasks().filter((x) => x.list === l.id && !x.done).length) : d.count !== undefined ? count(d.schedulesView ? 'n_items' : 'n_tasks', d.count) : ''), l ? sharedBy(l) : null)),
    h('div.spacer'),
    l?.shared ? h('div.people.vpeople') : null,
    // an own list is shared from here: «Share», or «Manage sharing» once somebody has it
    l && shareable(l) ? btn(h('span.lbl', shareLabel(l.shared ? 1 : 0)), { icon: l.shared ? 'users' : 'user-plus', size: 'sm', appearance: 'outline', class: 'addb shareb', title: shareLabel(l.shared ? 1 : 0), onclick: () => shareDialog(l, () => sc.draw()) }) : null,
    // the comments of a list with other people (threads.js): all its threads in a panel on the side
    l ? cmButton(l, () => commentsPanel(l, (id) => openTask(id, ctx))) : null,
    // the type of a list (list, table, kanban, Gantt, matrix, habits) is chosen once in "New" and never changes: no switch
    l && l.view === 'list' && !asTable(l) ? sortMenu(l, sc) : null,
    l && canWrite(l) && (l.view !== 'board' || asTable(l)) ? addButton(l, sc) : null, // a kanban board and a matrix add from the "Add a card" of each column
    l ? listMenu(l, sc) : null);
  const body = h('div.vbody' + ((l?.view === 'board' || l?.view === 'gantt') && !asTable(l) ? '.isboard' : ''));
  // the quick add only in the smart views: a list has its own "Add" (the button above, the line at its end, the cards)
  const qa = !l && !d.doneView && !d.schedulesView ? quickAdd(sc, d) : null;
  // on phones the button for a new task floats above the bar at the bottom (assets/savoffice/savoffice.js), as «Add» in a list
  const adds = l && canWrite(l) && (l.view !== 'board' || asTable(l));
  const fab = qa || adds ? h('sav-button.so-fab', { variant: 'primary', appearance: 'solid', icon: 'plus', size: 'lg', label: t(qa ? 'new_l' : l.view === 'habits' ? 'add_habit' : 'add_item'), onclick: () => (qa ? newTaskDialog(sc) : addDialog(l, sc.ctx)) }) : null;
  put(main, head, l ? listNotes(l) : null, qa, body, fab);
  setTimeout(() => paintPeople(main));
  if (d.classesView) return put(body, classesView());
  if (d.schedulesView) return put(body, schedulesView());
  if (l && asTable(l)) return put(body, tableView(l, liveTasks().filter((x) => x.list === l.id), ctx));
  if (l && l.view === 'board') return put(body, boardView(l, liveTasks().filter((x) => x.list === l.id), ctx));
  if (l && l.view === 'gantt') return put(body, ganttView(l, liveTasks().filter((x) => x.list === l.id), ctx));
  if (l && l.view === 'habits') return put(body, habitsView(l, liveTasks().filter((x) => x.list === l.id), ctx));
  if (l) return put(body, listView(l, ctx));
  const groups = (d.groups || []).filter(([, list, kind]) => list.length || kind === 'day' || (kind === 'today' && sc.view === 'today'));
  // what SavSchedules and SavClasses ask, each under its own heading
  const fromApp = (list, ic, title) => (list.length ? h('section.tgroup', h('h2.ghead', icon(ic), ' ', title), h('div.slist', list.map(schRow))) : null);
  const schItems = (d.sch || []).length ? [fromApp(d.sch.filter((i) => !isClass(i)), 'vote', t('from_sch')), fromApp(d.sch.filter(isClass), 'graduation-cap', t('from_cls'))] : null;
  const habits = sc.view === 'today' ? habitsToday(ctx) : null;
  const hasAny = groups.some(([, list]) => list.length) || (d.sch || []).length || habits;
  if (!hasAny && sc.view !== 'upcoming') return put(body, emptyView(sc.view, d));
  put(body, habits, sc.view === 'today' ? null : schItems, groups.map(([title, list, kind, day]) => h('section.tgroup' + (kind === 'late' ? '.late' : ''), { 'data-day': day || null },
    title ? h('h2.ghead', title, list.length ? h('small', String(list.length)) : null, kind === 'late' && list.length ? btn(t('move_today'), { size: 'sm', appearance: 'ghost', icon: 'sun', onclick: () => moveAll(list, today(), ctx) }) : null) : null,
    list.length ? h('div.tlist', list.map((x) => taskRow(x, ctx, { showList: true, noDay: kind === 'day' || kind === 'today' }))) : h('p.gempty', kind === 'day' ? t('nothing_planned') : t('nothing_here')))),
  sc.view === 'today' ? schItems : null);
}

/** Under the head of a list: suspended by the administrators (its owner reads why), only to read, looked at for a report. */
function listNotes(l) {
  if (l.suspended) return h('sav-alert.lnote', { variant: 'danger', appearance: 'soft' }, icon('ban', { slot: 'icon' }), h('b', t('suspended_t')), ' ', l.suspended.note ? t('suspended_why', { why: l.suspended.note }) : '', ' ', t('suspended_only'));
  if (l.review) return h('sav-alert.lnote', { variant: 'warning', appearance: 'soft' }, icon('flag', { slot: 'icon' }), t('review_note'));
  if (!canWrite(l)) return h('sav-alert.lnote', { variant: 'neutral', appearance: 'soft' }, icon(l.role === 'commenter' ? 'message-square' : 'eye', { slot: 'icon' }), t(l.role === 'commenter' ? 'read_cm_note' : 'read_only_note'));
  return null;
}

/** The faces of the others who have the list on screen open, in its head, and on the tasks they have open. */
function paintPeople(main) {
  const box = main.querySelector('.vpeople'), all = peopleOn();
  if (box) put(box, all.slice(0, 4).map((p) => face(p.name, p.hue, 26)), all.length > 4 ? h('small.muted', '+' + (all.length - 4)) : null);
  main.querySelectorAll('.trow[data-id], .bcard[data-id]').forEach((r) => {
    const on = peopleOn(r.dataset.id);
    r.querySelector(':scope > .tonit')?.remove();
    if (on.length) r.append(h('span.tonit', { title: t('looking_at', { names: on.map((p) => p.name).join(', ') }) }, on.slice(0, 2).map((p) => face(p.name, p.hue, 18))));
  });
}

/**
 * SavDrive: the list open is the document of SavOffice.exporter, so a list made from a file of SavDrive (.savtas, .md, .txt)
 * goes back into it, in its format. Told again only when another list opens: what the file held when it opened stays the
 * measure of what changed. Not while a file of SavDrive is on its way: the list it becomes is the one linked to it.
 */
async function driveList(l) {
  const id = l?.id || null;
  if (id === S.driveList || S.pendingFile || S.importing || !window.SavOffice?.exporter) return;
  S.driveList = id;
  if (!id) return window.SavOffice.exporter(null);
  const m = await import('./files.js');
  if (S.driveList !== id) return;
  // back: a list taken in from a file before (it did not go back into it then) goes back into it from now on
  window.SavOffice.exporter({ key: id, back: true, file: S.fromFile?.id === id ? S.fromFile.file : null, formats: m.FORMATS, make: (ext) => m.makeFile(id, ext) });
}

function emptyView(view, d) {
  const map = { today: ['party-popper', 'empty_today', 'empty_today_t'], starred: ['star', 'empty_starred', 'empty_starred_t'], done: ['circle-check', 'empty_done', 'empty_done_t'], tag: ['tag', 'nothing_here', ''], search: ['search', 'nothing_found', ''] };
  const [ic, a, b] = map[view] || ['list-checks', 'nothing_here', ''];
  return empty(ic, t(a), b ? t(b) : '');
}

/** Tasks of a list: the open ones in their order (drag the handle to move them), then the done ones folded. */
function listView(l, ctx) {
  const mine = liveTasks().filter((x) => x.list === l.id), sort = (prefs().sorts || {})[l.id] || 'manual', w = canWrite(l);
  const open = mine.filter((x) => !x.done).sort(SORTS[sort] || byPos), done = mine.filter((x) => x.done).sort((a, b) => (a.done < b.done ? 1 : -1));
  const rows = open.map((x) => taskRow(x, ctx, { drag: sort === 'manual' && w }));
  let box;
  if (sort === 'manual' && open.length > 1 && w) {
    box = h('sav-sortable.tlist', { handle: '[data-grip]', style: '--gap:0' }, rows);
    box.addEventListener('sav-sort', async (e) => {
      const ids = e.detail.order;
      ids.forEach((id, i) => { const x = taskById(id); if (x) x.position = (i + 1) * 10; });
      await api('tasks.task.order', { list: l.id, ids }).catch(fail);
    });
  } else box = h('div.tlist', rows);
  const showDone = prefs().showDone !== false;
  return [open.length ? box : empty(l.inbox ? 'inbox' : 'list-checks', t(l.inbox ? 'empty_inbox' : 'empty_list'), t('empty_list_t2')),
    done.length && showDone ? h('sav-details.donebox', { summary: t('done_n', { n: done.length }), appearance: 'plain', open: done.length <= 3 || null },
      h('div.tlist', done.map((x) => taskRow(x, ctx))), w ? btn(t('clear_done'), { size: 'sm', appearance: 'ghost', icon: 'trash', onclick: () => clearDone(l, ctx).catch(fail) }) : null) : null];
}

/** The done tasks of a list to the trash, at once, with Undo (as every «Move to the trash» of SavOffice). */
async function clearDone(l, ctx) {
  const r = await api('tasks.done.clear', { list: l.id });
  const ids = r.ids || S.tasks.filter((x) => x.list === l.id && x.done).map((x) => x.id);
  toTrash(ids);
  await stopTimerOn((x) => ids.includes(x.task));
  ctx.redraw();
  const undo = btn(t('undo'), { size: 'sm', appearance: 'ghost', onclick: () => restoreTasks(ids, ctx, true).catch(fail) });
  toast(count('tasks_trashed', ids.length), 'neutral', { action: undo });
}

// ------------------------------------------------------------------ the trash

/** Tasks to the trash (their subtasks with them), with no question and Undo in the message. */
export async function trashTasks(xs, ctx) {
  const ids = xs.map((x) => x.id);
  await api('tasks.task.trash', { ids });
  toTrash(ids);
  await stopTimerOn((x) => ids.includes(x.task));
  ctx.redraw();
  const undo = btn(t('undo'), { size: 'sm', appearance: 'ghost', onclick: () => restoreTasks(ids, ctx, true).catch(fail) });
  toast(xs.length === 1 ? t('task_trashed', { n: xs[0].title || t('no_title') }) : count('tasks_trashed', xs.length), 'neutral', { action: undo });
}
/** The timer stops when what it runs on goes to the trash (it would go on counting on something out of sight). */
async function stopTimerOn(test) {
  if (S.timer && test(S.timer)) await stopTimer().catch(fail);
}
/** Tasks back from the trash (quiet: from Undo, which needs no message of its own). */
async function restoreTasks(ids, ctx, quiet) {
  await api('tasks.task.restore', { ids });
  fromTrash(ids);
  if (!quiet) toast(t('trash_restored'), 'success');
  ctx.redraw();
}
/** A list to the trash with all its tasks: they leave every view at once and come back with it. */
async function trashList(l, sc) {
  await api('tasks.list.trash', { id: l.id });
  await stopTimerOn((x) => x.list === l.id); // on the list itself or on one of its tasks
  const n = S.tasks.filter((x) => x.list === l.id).length;
  S.lists = S.lists.filter((x) => x.id !== l.id);
  S.tasks = S.tasks.filter((x) => x.list !== l.id);
  S.trash.tasks = S.trash.tasks.filter((x) => x.list !== l.id);
  S.trash.lists.unshift({ ...l, deleted: new Date().toISOString(), n });
  if (sc.view === 'l' && sc.arg === l.id) go('#/today'); else sc.draw();
  const undo = btn(t('undo'), { size: 'sm', appearance: 'ghost', onclick: () => restoreList(l, sc, true).catch(fail) });
  toast(t('list_trashed', { n: l.name }), 'neutral', { action: undo });
}
/** A list back from the trash: everything is read again, so its tasks come back with it. */
async function restoreList(l, sc, quiet) {
  await api('tasks.list.restore', { id: l.id });
  await loadAll();
  if (!quiet) toast(t('trash_restored'), 'success');
  sc.draw();
}

/** The Trash: the lists (with their tasks) and the tasks moved there; a click offers to restore, ⋮ restores or deletes for good. */
function trashView(main, d, sc) {
  const ctx = sc.ctx, n = d.count;
  const emptyAll = async () => {
    if (!(await confirm(t('empty_trash'), count('empty_trash_t', n), t('delete_forever')))) return;
    await api('tasks.empty_trash', {});
    S.trash = { lists: [], tasks: [] };
    toast(t('trash_emptied'), 'success');
    sc.draw();
  };
  const ask = async (run) => { if (await confirm(t('in_trash'), t('in_trash_t'), t('restore_t'), false)) await run().catch(fail); };
  const more = (items) => { const b = dropBtn('ellipsis-vertical', t('more'), items, { caret: false, placement: 'bottom-end' }); b.addEventListener('click', (e) => e.stopPropagation()); return b; };
  const row = (o) => { const r = h('div.srow.away', { role: 'button', tabindex: 0, style: `--c:${o.color}`, onclick: () => ask(o.restore), onkeydown: (e) => { if (e.key === 'Enter' && e.target === e.currentTarget) ask(o.restore); } },
    h('span.sic', icon(o.icon)), h('div', h('b', o.title), h('small.muted', o.meta)), more(o.menu));
  r.soMenu = () => o.menu; return r; };
  const listRow = (l) => {
    const restore = () => restoreList(l, sc);
    const gone = async () => {
      if (!(await confirm(t('delete_forever'), t('delete_list_t', { name: l.name, n: l.n || 0 }), t('delete_forever')))) return;
      await api('tasks.list.delete', { id: l.id }); S.trash.lists = S.trash.lists.filter((x) => x.id !== l.id); toast(t('deleted'), 'success'); sc.draw();
    };
    return row({ icon: l.icon || 'list-checks', color: l.color, title: l.name, meta: [count('n_tasks', l.n || 0), t('trashed_on', { d: when(l.deleted) })].join(' · '), restore,
      menu: [['rotate-ccw', t('restore_t'), () => restore().catch(fail)], '-', ['trash-2', t('delete_forever'), () => gone().catch(fail), { danger: true }]] });
  };
  const taskRow2 = (x) => {
    const restore = () => restoreTasks([x.id], ctx);
    const gone = async () => {
      if (!(await confirm(t('delete_forever'), t('delete_task_t', { t: x.title || t('no_title') }), t('delete_forever')))) return;
      await api('tasks.task.delete', { id: x.id }); S.trash.tasks = S.trash.tasks.filter((y) => y.id !== x.id); toast(t('deleted'), 'success'); sc.draw();
    };
    const l = listById(x.list);
    return row({ icon: x.done ? 'circle-check' : 'circle', color: l?.color || 'var(--sav-color-primary)', title: x.title || t('no_title'), meta: [l?.name, t('trashed_on', { d: when(x.deleted) })].filter(Boolean).join(' · '), restore,
      menu: [['rotate-ccw', t('restore_t'), () => restore().catch(fail)], '-', ['trash-2', t('delete_forever'), () => gone().catch(fail), { danger: true }]] });
  };
  const head = h('div.vhead', { style: `--c:${d.color}` }, h('span.vicon', icon('trash')), h('div.vtitle', h('h1', d.title), h('small.muted', count('n_items', n))), h('div.spacer'),
    n ? btn(t('empty_trash'), { size: 'sm', icon: 'trash-2', variant: 'danger', appearance: 'outline', onclick: () => emptyAll().catch(fail) }) : null);
  const body = h('div.vbody');
  put(main, head, body);
  if (!n) return put(body, empty('trash', t('trash_empty'), t('trash_empty_t')));
  put(body, h('p.muted.tnote', t('trash_t')),
    S.trash.lists.length ? h('section.tgroup', h('h2.ghead', t('lists'), h('small', String(S.trash.lists.length))), h('div.slist', S.trash.lists.map(listRow))) : null,
    S.trash.tasks.length ? h('section.tgroup', h('h2.ghead', t('tasks_h'), h('small', String(S.trash.tasks.length))), h('div.slist', S.trash.tasks.map(taskRow2))) : null);
}

// ------------------------------------------------------------------ one task

/** The meta line of a task: due, repetition, reminder, checklist, labels, list, links. */
export function metaOf(x, o = {}) {
  const k = today(), bits = [];
  if (x.due && !o.noDay) {
    const late = !x.done && (x.due < k || (x.due === k && x.time && x.time < clock(Date.now(), tz())));
    const from = x.start ? dayLabel(x.start, { day: 'numeric', month: 'short' }) + ' → ' : '';
    bits.push(h('span.m.due' + (late ? '.late' : x.due === k ? '.now' : ''), icon(x.start ? 'calendar-range' : 'calendar'), from + relDay(x.due, t, tz()) + (x.time ? ' ' + x.time : '')));
  } else if (x.due && x.time) bits.push(h('span.m.due', icon('clock'), x.time));
  if (x.rrule) bits.push(h('span.m', { title: describeRule(x.rrule) }, icon('repeat')));
  if (x.remind && !x.done && Date.parse(x.remind) > Date.now()) bits.push(h('span.m', { title: t('reminder') + ': ' + whenText(x.remind) }, icon('bell')));
  if (x.checklist.length) { const dn = x.checklist.filter((c) => c.d).length; bits.push(h('span.m' + (dn === x.checklist.length ? '.ok' : ''), icon('list-checks'), `${dn}/${x.checklist.length}`)); }
  if (x.notes) bits.push(h('span.m', { title: t('notes') }, icon('text')));
  const cm = cmBadge(x); // open comments on it (a list with other people)
  if (cm) bits.push(cm);
  const tm = timeMeta(x);
  if (tm) bits.push(tm);
  if (x.calEvent && S.linked.events[x.calEvent]) bits.push(h('span.m.app', { title: t('in_calendar') }, icon('calendar-check')));
  if (x.schedule) { const s = S.linked.schedules[x.schedule]; bits.push(h('span.m.app' + (s?.final ? '.ok' : ''), { title: s?.final ? t('sch_date_set') : t('sch_waiting') }, icon('vote'), s ? (s.final ? t('date_set') : String(s.answers)) : '')); }
  for (const g of x.tags) bits.push(h('a.m.tag', { href: '#/tag/' + encodeURIComponent(g), onclick: (e) => e.stopPropagation() }, '#' + g));
  if (o.showList) { const l = listById(x.list); if (l) bits.push(h('span.m.lst', { style: `--c:${l.color}` }, h('i'), l.name)); }
  // in a list with other people: who it is given to
  if (x.assignee && listById(x.list)?.shared) { const n = personName(x.assignee) || '?'; bits.push(h('span.m.who', { title: t('given_to', { name: n }) }, face(n, null, 16), x.assignee === S.user?.id ? t('to_you') : n)); }
  return bits;
}
export const whenText = (iso) => { const d = new Date(iso), k = new Intl.DateTimeFormat('en-CA', { timeZone: tz() }).format(d); return relDay(k, t, tz()) + ' ' + clock(d.getTime(), tz()); };

export function taskRow(x, ctx, o = {}) {
  const ro = !canWrite(listById(x.list)); // a list of someone else shared only to read
  const cb = h('sav-checkbox.tcheck', { checked: !!x.done || null, disabled: ro || null, 'aria-label': t(x.done ? 'mark_open' : 'mark_done'), style: x.priority ? `--p:${PRIO_COLOR[x.priority]}` : null });
  cb.addEventListener('click', (e) => e.stopPropagation());
  cb.addEventListener('change', () => toggleDone(x, cb.checked, ctx, row));
  // the favourite button of SavComponents, as in the other apps of SavOffice: the star fills at once when it is pressed
  const star = h('sav-favourite-button.tstar' + (x.starred ? '.on' : ''), { icon: 'star', pressed: x.starred || null, label: t(x.starred ? 'unstar' : 'star'), appearance: 'ghost', size: 'sm' });
  star.addEventListener('click', (e) => e.stopPropagation());
  star.addEventListener('keydown', (e) => e.stopPropagation());
  star.addEventListener('change', async (e) => { const v = !!e.detail?.pressed; x.starred = v; star.classList.toggle('on', v); try { await saveTask(x, { starred: v }, { starred: !v }); } catch (err) { x.starred = !v; star.toggleAttribute('pressed', !v); star.classList.toggle('on', !v); fail(err); } setTimeout(() => ctx.redraw(), 300); });
  const meta = metaOf(x, o);
  const row = h('div.trow' + (x.done ? '.done' : '') + (x.priority ? '.p' + x.priority : ''), { 'data-id': x.id, tabindex: 0, role: 'button', 'aria-label': x.title,
    onclick: () => openTask(x.id, ctx), onkeydown: (e) => { if (e.key === 'Enter' && e.target === e.currentTarget) openTask(x.id, ctx); if (e.key === ' ' && e.target === e.currentTarget && !ro) { e.preventDefault(); cb.checked = !cb.checked; toggleDone(x, cb.checked, ctx, row); } } },
    o.drag ? h('span.grip', { 'data-grip': '', 'aria-hidden': 'true' }, icon('grip-vertical')) : null,
    cb, h('div.tinfo', h('div.ttitle', x.title || t('no_title')), meta.length ? h('div.tmeta', meta) : null), x.done || listById(x.list)?.view === 'habits' ? null : rowTimer(x, () => ctx.redraw()), x.done || ro ? null : star);
  // what can be done with this task without opening it: its right click and ⌘J (SavOffice.context)
  row.soMenu = () => taskMenu(x, ctx, row);
  return row;
}

/**
 * What can be done with a task without opening it: the right click (a long press) and ⌘J on it, in every view (a row of a
 * list, a card of a board, a row of the table, of the Gantt, of the habits), and the ⋮ of a card. o.extra: items of that
 * view (the columns of a board), after the first group; o.habit: a habit (ticked day by day, no due day to change).
 */
export function taskMenu(x, ctx, row, o = {}) {
  // a list of someone else shared only to read: the task can only be opened
  if (!canWrite(listById(x.list))) return [['folder-open', t('open'), () => openTask(x.id, ctx)]];
  const save = async (p, msg) => { try { await saveTask(x, p); if (msg) toast(msg, 'success'); ctx.redraw(); } catch (err) { fail(err); } };
  const day = (n) => addDays(todayKey(tz()), n);
  const dated = !x.done && !o.habit;
  return [
    ['folder-open', t('open'), () => openTask(x.id, ctx)],
    o.habit ? null : [x.done ? 'circle' : 'circle-check', t(x.done ? 'mark_open' : 'mark_done'), () => toggleDone(x, !x.done, ctx, row)],
    [x.starred ? 'star-off' : 'star', t(x.starred ? 'unstar' : 'star'), () => save({ starred: !x.starred })],
    ...(o.extra?.length ? ['-', ...o.extra] : []), '-',
    dated ? ['calendar-check', t('due_today_l'), () => save({ due: day(0), tz: tz() })] : null, dated ? ['calendar-arrow-up', t('due_tomorrow_l'), () => save({ due: day(1), tz: tz() })] : null, dated ? ['calendar-range', t('due_week_l'), () => save({ due: day(7), tz: tz() })] : null, dated ? '-' : null,
    ['copy-plus', t('duplicate'), async () => { try { keep((await api('tasks.task.save', { title: x.title, notes: x.notes, list: x.list, start: x.start, due: x.due, time: x.time, rrule: x.rrule, priority: x.priority, starred: x.starred, tags: x.tags, tz: tz() })).task); ctx.redraw(); } catch (err) { fail(err); } }],
    '-',
    // to the trash, as in the other apps: no question, Undo in the message, Delete forever from Trash
    ['trash', t('to_trash'), () => trashTasks([x], ctx).catch(fail), { danger: true }],
  ].filter(Boolean);
}

/**
 * A change of some fields of a task from the screen (star, due day…), based on the task as the app has it: if somebody
 * else changed the same field meanwhile, theirs stays and the message says so (the task is shown as it is now).
 * was: the values before, when the copy here already has the new ones.
 */
export async function saveTask(x, fields, was = null) {
  try {
    const r = await api('tasks.task.save', { id: x.id, tz: tz(), ...fields, base: { ...pick(x, Object.keys(fields)), ...(was || {}) } });
    keep(r.task);
    return r.task;
  } catch (e) {
    if (e.code !== 'conflict' || !e.data?.task) throw e;
    keep(e.data.task);
    Object.assign(x, e.data.task);
    toast(t('changed_meanwhile', { who: e.data.by || t('someone') }), 'warning');
    return e.data.task;
  }
}

/** Ticks a task (with a short pause, so the tick is seen) and offers to take it back. */
export async function toggleDone(x, done, ctx, row) {
  if (!canWrite(listById(x.list))) return;
  row?.classList.toggle('done', done);
  row?.classList.add('ticking');
  const prev = x.done;
  x.done = done ? new Date().toISOString() : null;
  try {
    const r = await api('tasks.task.done', { id: x.id, done, tz: tz() });
    keep(r.task); keep(r.next);
    if (done) {
      const a = toast(r.next ? t('done_next', { d: relDay(r.next.due, t, tz()) }) : t('done_one'), 'success', { duration: 5000 });
      a?.append(h('sav-button', { size: 'sm', appearance: 'outline', variant: 'neutral', slot: 'actions', style: 'margin-left:.6rem', onclick: async () => { a.remove?.(); await undoDone(x.id, r.next?.id, ctx); } }, t('undo')));
    }
  } catch (e) { x.done = prev; fail(e); }
  setTimeout(() => ctx.redraw(), done ? 450 : 0);
}
async function undoDone(id, nextId, ctx) {
  try {
    keep((await api('tasks.task.done', { id, done: false, tz: tz() })).task);
    if (nextId) { await api('tasks.task.delete', { id: nextId }); S.tasks = S.tasks.filter((y) => y.id !== nextId); }
    ctx.redraw();
  } catch (e) { fail(e); }
}

async function moveAll(list, day, ctx) {
  for (const x of list) await saveTask(x, { due: day });
  toast(t('moved_today', { n: list.length }), 'success');
  ctx.redraw();
}

// ------------------------------------------------------------------ quick add

/**
 * The box at the top: a task in one line, with what it understands shown under it while typing. In "today" a task gets
 * today, in "starred" the star, in a label the label; in a list it goes into that list (or into the one named with @).
 */
function quickAdd(sc, d) {
  const habit = d.list?.view === 'habits';
  const input = h('sav-input.qadd', { placeholder: t(habit ? (mobile() ? 'qa_habit_short' : 'qa_habit') : mobile() ? 'qa_ph_short' : 'qa_ph'), 'aria-label': t(habit ? 'new_habit' : 'new_task'), maxlength: 255, size: 'md' }, icon('plus', { slot: 'prefix' }));
  const hints = h('div.qhints');
  const parsed = () => parseQuick(input.value, writableLists(), tz());
  const show = () => {
    const p = parsed(), bits = [];
    if (!input.value.trim()) return put(hints);
    if (p.due) bits.push(h('sav-tag', { size: 'sm', variant: 'primary', appearance: 'soft' }, icon('calendar', { slot: 'prefix' }), relDay(p.due, t, tz()) + (p.time ? ' ' + p.time : '')));
    if (p.rrule) bits.push(h('sav-tag', { size: 'sm', appearance: 'soft' }, icon('repeat', { slot: 'prefix' }), describeRule(p.rrule)));
    if (p.priority) bits.push(h('sav-tag', { size: 'sm', variant: p.priority === 3 ? 'danger' : p.priority === 2 ? 'warning' : 'primary', appearance: 'soft' }, icon('flag', { slot: 'prefix' }), t('p_' + PRIO[p.priority])));
    for (const g of p.tags) bits.push(h('sav-tag', { size: 'sm', appearance: 'soft' }, '#' + g));
    if (p.list) bits.push(h('sav-tag', { size: 'sm', appearance: 'soft' }, icon('list-checks', { slot: 'prefix' }), listById(p.list)?.name));
    if (p.starred) bits.push(h('sav-tag', { size: 'sm', variant: 'warning', appearance: 'soft' }, icon('star', { slot: 'prefix' }), t('v_starred')));
    put(hints, bits.length ? [h('small.muted', t('qa_understood')), bits] : h('small.muted', t('qa_hint')));
  };
  input.addEventListener('input', show);
  input.addEventListener('focus', show);
  input.addEventListener('keydown', async (e) => {
    e.stopPropagation();
    if (e.key === 'Escape') { input.value = ''; show(); input.blur(); return; }
    if (e.key !== 'Enter' || e.isComposing) return;
    const p = parsed();
    if (!p.title) return;
    const body = { title: p.title, tz: tz(), list: p.list || d.list?.id || prefs().defaultList || inbox().id, priority: p.priority, tags: p.tags, starred: p.starred, rrule: p.rrule };
    if (!listById(body.list) || listById(body.list).archived || !canWrite(listById(body.list))) body.list = inbox().id;
    if (p.due) { body.due = p.due; body.time = p.time; } else if (sc.view === 'today') body.due = today();
    if (sc.view === 'starred') body.starred = true;
    if (d.tag && !body.tags.includes(d.tag)) body.tags.push(d.tag);
    if (listById(body.list)?.view === 'habits') { delete body.due; delete body.time; } // a habit has days, not a due day
    if (body.due) body.remind = defaultRemind(body.due, body.time);
    input.disabled = true;
    try {
      const r = await api('tasks.task.save', body);
      keep(r.task);
      input.value = '';
      show();
      sc.draw();
      sc.el.querySelector('.qadd')?.focus();
      if (body.list !== (d.list?.id || body.list) || (sc.view !== 'l' && sc.view !== 'inbox' && !visibleIn(r.task, sc))) toast(t('added_to', { l: listById(r.task.list)?.name || '' }), 'success');
    } catch (err) { fail(err); } finally { input.disabled = false; }
  });
  return h('div.qbox', input, hints);
}
const visibleIn = (x, sc) => (sc.view === 'today' ? x.due && x.due <= today() : sc.view === 'upcoming' ? x.due > today() : sc.view === 'starred' ? x.starred : sc.view === 'tag' ? x.tags.includes(sc.arg) : true);

/** The reminder a new task with a due day gets by itself (settings → reminders): at its time, or that morning. */
export function defaultRemind(day, time) {
  const p = prefs();
  if (p.autoRemind === false) return null;
  const at = time || p.remindAt || '09:00';
  const ms = zonedMs(day, at) - (time ? (p.remindBefore ?? 0) * 60000 : 0);
  return ms > Date.now() ? new Date(ms).toISOString() : null;
}
/** The moment of a wall clock in the zone of the app. */
export function zonedMs(day, hm) {
  const [y, m, d] = day.split('-').map(Number), [hh, mi] = hm.split(':').map(Number), z = tz();
  const guess = Date.UTC(y, m - 1, d, hh, mi);
  const off = (ms) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: z, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(new Date(ms)).map((x) => [x.type, x.value])); return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute) - ms; };
  let ms = guess - off(guess);
  const o2 = off(ms);
  if (guess - o2 !== ms) ms = guess - o2;
  return ms;
}

/** "New task" (the big button): the editor of an empty task, in the list on screen. */
/** "New" (the big button): the dialog in the middle, with what the screen suggests (the list on screen, today…). */
function newTaskDialog(sc) {
  const d = viewData(sc.view, sc.arg);
  newDialog(sc.ctx, { kind: 'task', list: (canWrite(d.list) && d.list.id) || prefs().defaultList || inbox().id, due: sc.view === 'today' ? today() : undefined, starred: sc.view === 'starred', tags: d.tag ? [d.tag] : [] });
}

// ------------------------------------------------------------------ list tools

/** A table is a type of list of its own (made as such in "New"). */
const asTable = (l) => l.view === 'table';

/** "Add" in the head of a list, habits or Gantt: the dialog made for what is on screen (a habit, a bar, an item), adding to this list (add.js). */
function addButton(l, sc) {
  const habit = l.view === 'habits';
  return btn(h('span.lbl', t('add_s')), { icon: 'plus', size: 'sm', variant: 'primary', appearance: 'soft', class: 'addb addtop', title: t(habit ? 'add_habit' : 'add_item'), onclick: () => addDialog(l, sc.ctx) });
}

function sortMenu(l, sc) {
  const cur = (prefs().sorts || {})[l.id] || 'manual';
  const set = (v) => setPrefs({ sorts: { ...(prefs().sorts || {}), [l.id]: v } }).then(() => sc.draw()).catch(fail);
  return dropBtn('arrow-up-down', t('sort'), [{ head: t('sort') }, ...['manual', 'due', 'priority', 'title', 'created'].map((k) => ['', t('sort_' + k), () => set(k), { check: cur === k }]), '-',
    ['', t('show_done'), () => setPrefs({ showDone: prefs().showDone === false }).then(() => sc.draw()), { check: prefs().showDone !== false }]], { placement: 'bottom-end' });
}

function listMenu(l, sc) {
  return drop(h('sav-button', { icon: 'ellipsis-vertical', label: t('more'), appearance: 'ghost', size: 'sm', square: true }), () => listItems(l, sc), { placement: 'bottom-end', label: l.name || t('more') });
}
/** What the ⋮ of a list offers; also the right click (a long press) on the list in the side menu. */
function listItems(l, sc) {
  const ctx = sc.ctx, own = isOwn(l), w = canWrite(l);
  return [
    own ? ['pencil', t('edit_list'), () => listDialog(l, ctx)] : null,
    l.view === 'board' && !isMatrix(l) && w ? ['columns-3', t('edit_columns'), () => import('./board.js').then((m) => m.columnsDialog(l, ctx))] : null,
    shareable(l) ? ['user-plus', shareLabel(l.shared ? 1 : 0), () => shareDialog(l, () => sc.draw())] : null,
    cmOn(l) ? ['message-square', t('comments'), () => commentsPanel(l, (id) => openTask(id, ctx))] : null,
    '-', { head: t('files') },
    ['download', t('save_savtas'), () => import('./files.js').then((m) => m.saveSavtas(l.id))],
    ['download', t('save_csv'), () => import('./files.js').then((m) => m.saveCsv(l.id))],
    ['download', t('save_md'), () => import('./files.js').then((m) => m.saveMd(l.id))],
    w ? ['clipboard-paste', t('paste_lines'), () => import('./files.js').then((m) => m.pasteDialog(l, ctx))] : null,
    '-',
    // a list of someone else: out of the own app (the access goes with it), or reported to the administrators
    !own && !l.review ? ['log-out', t('leave_list'), () => leaveList(l, sc).catch(fail)] : null,
    !own && !l.review ? ['flag', t('report'), () => reportList(l)] : null,
    own && !l.inbox ? ['archive', t(l.archived ? 'unarchive' : 'archive'), async () => { Object.assign(l, (await api('tasks.list.save', { id: l.id, archived: !l.archived })).list); toast(t(l.archived ? 'archived' : 'unarchived'), 'success'); go(l.archived ? '#/today' : '#/l/' + l.id); sc.draw(); }] : null,
    // the list to the trash with its tasks (the inbox stays): Undo in the message, Delete forever from Trash
    own && !l.inbox ? ['trash', t('to_trash'), () => trashList(l, sc).catch(fail), { danger: true }] : null,
  ];
}

/** A list of someone else goes away from the own app (asked first: to have it again, its owner shares it again). */
async function leaveList(l, sc) {
  if (!(await confirm(t('leave_list'), t('leave_list_t', { name: l.name, owner: l.owner || '' }), t('leave')))) return;
  await api('tasks.list.leave', { id: l.id });
  S.lists = S.lists.filter((x) => x.id !== l.id);
  S.tasks = S.tasks.filter((x) => x.list !== l.id);
  toast(t('left_list', { name: l.name }), 'success');
  if (sc.view === 'l' && sc.arg === l.id) go('#/today'); else sc.draw();
}

// ------------------------------------------------------------------ SavSchedules

const isClass = (i) => i.why === 'hand' || i.why === 'grade';
/** What SavSchedules (or SavClasses) asks of the account: read-only here, it opens there. */
function schRow(i) {
  const k = schDay(i);
  if (isClass(i)) return clsRow(i, k);
  const what = i.why === 'decide' ? t('sch_decide', { n: i.answers }) : i.why === 'booked' ? t('sch_booked', { owner: i.owner || '' }) : t('sch_gfinal', { owner: i.owner || '' });
  const time = i.start ? clock(Date.parse(i.start), tz()) + (i.end ? '–' + clock(Date.parse(i.end), tz()) : '') : '';
  return h('a.srow', { href: i.link, style: `--c:${i.color}` },
    h('span.sic', icon(i.why === 'decide' ? 'vote' : i.why === 'booked' ? 'ticket' : 'calendar-check')),
    h('div', h('b', i.title), h('small.muted', what)),
    h('div.swhen', k ? h('span' + (k < today() ? '.late' : ''), relDay(k, t, tz())) : null, time ? h('small.muted', time) : null, i.why === 'decide' && i.closed ? h('small.muted', t('sch_closed')) : null),
    icon('external-link', { class: 'lk' }));
}
/** An assignment of SavClasses: to hand in (as a student) or to correct (as a teacher). */
function clsRow(i, k) {
  const time = i.start ? clock(Date.parse(i.start), tz()) : '';
  return h('a.srow', { href: i.link, style: `--c:${i.color}` },
    h('span.sic', icon(i.why === 'hand' ? 'clipboard-list' : 'graduation-cap')),
    h('div', h('b', i.title), h('small.muted', (i.why === 'hand' ? t('cls_hand') : t('cls_grade', { n: i.n })) + ' · ' + (i.owner || ''))),
    h('div.swhen', k ? h('span' + (k < today() ? '.late' : ''), relDay(k, t, tz())) : null, time ? h('small.muted', time) : null),
    icon('external-link', { class: 'lk' }));
}
function classesView() {
  const all = S.classes || [];
  const url = new URL('../savclasses/', location.href).href;
  if (!all.length) return empty('graduation-cap', t('cls_none'), t('cls_none_t'), btn(t('open_classes'), { icon: 'external-link', href: url }));
  const g = (why, title) => { const list = all.filter((i) => i.why === why); return list.length ? h('section.tgroup', h('h2.ghead', title, h('small', String(list.length))), h('div.slist', list.map(schRow))) : null; };
  return [h('sav-alert.schnote', { variant: 'neutral', appearance: 'soft' }, icon('lock', { slot: 'icon' }), t('cls_note')), g('hand', t('cls_g_hand')), g('grade', t('cls_g_grade'))];
}
function schedulesView() {
  if (!S.schedules.length) return empty('vote', t('sch_none'), t('sch_none_t'), btn(t('open_schedules'), { icon: 'external-link', href: S.schedulesUrl }));
  const g = (why, title) => { const list = S.schedules.filter((i) => i.why === why); return list.length ? h('section.tgroup', h('h2.ghead', title, h('small', String(list.length))), h('div.slist', list.map(schRow))) : null; };
  return [h('sav-alert.schnote', { variant: 'neutral', appearance: 'soft' }, icon('lock', { slot: 'icon' }), t('sch_note')), g('decide', t('sch_g_decide')), g('booked', t('sch_g_booked')), g('gfinal', t('sch_g_gfinal'))];
}

// ------------------------------------------------------------------ keys and reminders

export function shortcutsDialog() {
  const r = (k, l) => h('div.krow', h('span', l), h('kbd', K(k)));
  dialog({ title: t('shortcuts'), width: '26rem', body: h('div.keys', r('Alt+Shift+N', t('k_new')), r('/', t('k_search')), r('Mod+F', t('k_search')), r('Alt+Shift+T', t('v_today')), r('Alt+Shift+U', t('v_upcoming')), r('Alt+Shift+I', t('inbox')), r('Alt+Shift+S', t('v_starred')),  r('Mod+?', t('shortcuts')),
    h('p.muted.small', t('k_quick'))), actions: [{ label: t('close'), primary: true }] });
}

/**
 * Reminders while the app is open: a notification of the browser (when allowed) or a message on screen, once for each
 * reminder. The emails leave from the server (cron/savtasks-reminders.php) whether the app is open or not.
 */
const reminders = {
  timer: 0,
  shown: (() => { try { return new Set(JSON.parse(localStorage.getItem('savtasks-shown') || '[]')); } catch { return new Set(); } })(),
  check() {
    if (!this.timer) this.timer = setInterval(() => this.check(), 30000);
    const now = Date.now();
    for (const x of S.tasks) {
      if (x.done || !x.remind || !forMe(x)) continue;
      const at = Date.parse(x.remind), key = x.id + '@' + x.remind;
      if (at > now || now - at > 15 * 60000 || this.shown.has(key)) continue;
      this.shown.add(key);
      this.fire(x);
    }
    try { localStorage.setItem('savtasks-shown', JSON.stringify([...this.shown].slice(-300))); } catch { /* private mode */ }
  },
  async fire(x) {
    const body = x.due ? relDay(x.due, t, tz()) + (x.time ? ' ' + x.time : '') : t('reminder');
    if ('Notification' in window && Notification.permission === 'granted' && prefs().notify !== false) {
      try {
        const reg = await navigator.serviceWorker?.getRegistration?.();
        if (reg) return reg.showNotification(x.title || 'SavTasks', { body, icon: 'icons/icon-192.png', badge: 'icons/favicon-32.png', tag: 'task-' + x.id, data: { url: '#/t/' + x.id } });
        const n = new Notification(x.title || 'SavTasks', { body, icon: 'icons/icon-192.png', tag: 'task-' + x.id });
        n.onclick = () => { focus(); go('#/t/' + x.id); };
        return;
      } catch { /* falls back to a message */ }
    }
    const a = toast(`${x.title} · ${body}`, 'primary', { duration: 0, icon: 'bell', heading: t('reminder') });
    a?.append(h('sav-button', { size: 'sm', appearance: 'outline', variant: 'neutral', style: 'margin-left:.6rem', onclick: () => { a.remove?.(); go('#/t/' + x.id); } }, t('open')));
  },
};
export { when };
