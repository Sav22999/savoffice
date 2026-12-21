/**
 * One task, in a dialog in the middle: everything about it, saved as it changes (a new one is saved with its button). And the
 * actions that join it to the other apps of the same account:
 *   "Add to SavCalendar"         an event in one of one's own calendars (tasks.cal.create); the task shows it after
 *   "Find a date with others"    a date poll in SavSchedules with the dates chosen here (tasks.sch.create), opened in its
 *                                editor; once a date is chosen there, the task shows it and can take it as its due day
 * Its time tracked too (track.js): the timer, the total and the spans. Also the dialog of a list (name, colour, icon,
 * list or board, and the hourly rate when the list is a project or a client).
 *
 * In a list with other people (lib/share.php): every change carries the fields as this window last had them from the
 * server (base). What somebody else changes meanwhile arrives here (together.js) and is shown at once, except in the
 * field being written; a change of a field somebody else changed too is refused by the server, and a window shows both
 * versions to choose from (theirs, mine, or both for the notes). Who else has the task open is shown in its head; a task
 * can be given to one of the people of the list. Who only reads the list sees everything and changes nothing; with
 * Comment they also write in «Comments», the threads on the task (threads.js), outside the fields that lock.
 */
import { btn, colorPop, dialog, empty, face, fail, h, icon, iconBtn, mobile, num, primary, put, segmented, select, toast } from './ui.js';
import { getLang, t, when } from './i18n.js';
import { S, api, canWrite, inbox, keep, listById, personName, pick, taskById } from './store.js';
import { here, peopleOn, seeing } from './together.js';
import { go, prefs } from './account.js';
import { addDays, dayLabel, longDay, relDay, todayKey, weekday } from './time.js';
import { PRIO, PRIO_COLOR, defaultRemind, toggleDone, trashTasks, whenText, zonedMs } from './tasks.js';
import { streaks } from './habits.js';
import { currency, taskTime } from './track.js';
import { taskComments } from './threads.js';

const tz = () => prefs().tz || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
const today = () => todayKey(tz());
const pad = (n) => String(n).padStart(2, '0');
const stop = (n) => { n.addEventListener('keydown', (e) => e.stopPropagation()); return n; };
// the first is the colour of a new inbox: the brown of SavTasks (app.css --sav-color-primary), as lib/tasks.php LIST_COLORS
export const LIST_COLORS = ['#6f4321', '#0b7a87', '#1f56d1', '#6a2cf0', '#c2307a', '#c93a2f', '#c4461c', '#a16207', '#0e7b58', '#4a5875'];
export const LIST_ICONS = ['', 'list-checks', 'square-kanban', 'chart-gantt', 'grid-2x2', 'calendar-days', 'repeat', 'flame', 'table', 'briefcase', 'house', 'shopping-cart', 'book-open', 'heart', 'plane', 'graduation-cap', 'dumbbell', 'lightbulb', 'users', 'star', 'flag', 'inbox'];

// ------------------------------------------------------------------ repetitions

const DAYS = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];
const wdName = (i, f = 'short') => new Intl.DateTimeFormat((getLang() === 'it' ? 'it-IT' : 'en-GB'), { weekday: f, timeZone: 'UTC' }).format(new Date(Date.UTC(2024, 0, 1 + i)));
/** "Every day", "Every 2 weeks on Mon, Thu", "Every month"… */
export function describeRule(r) {
  if (!r) return '';
  const f = /FREQ=(\w+)/.exec(r)?.[1], n = +(/INTERVAL=(\d+)/.exec(r)?.[1] || 1), by = /BYDAY=([A-Z,]+)/.exec(r)?.[1];
  if (f === 'WEEKLY' && by === 'MO,TU,WE,TH,FR' && n === 1) return t('r_weekdays');
  const unit = { DAILY: 'day', WEEKLY: 'week', MONTHLY: 'month', YEARLY: 'year' }[f];
  if (!unit) return t('repeats');
  let s = n === 1 ? t('r_every_' + unit) : t('r_every_n_' + unit, { n });
  if (f === 'WEEKLY' && by) s += ' ' + t('r_on', { d: by.split(',').map((d) => wdName(DAYS.indexOf(d))).join(', ') });
  return s;
}
const RULES = () => [['', t('r_none')], ['FREQ=DAILY', t('r_every_day')], ['FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR', t('r_weekdays')], ['FREQ=WEEKLY', t('r_every_week')], ['FREQ=WEEKLY;INTERVAL=2', t('r_every_n_week', { n: 2 })], ['FREQ=MONTHLY', t('r_every_month')], ['FREQ=YEARLY', t('r_every_year')]];

// ------------------------------------------------------------------ reminders

/** The kinds of reminder offered for a due day (and time): [value, label, moment in ms]. */
function remindChoices(due, time) {
  if (!due) return [['none', t('rm_none')]];
  const at = prefs().remindAt || '09:00';
  if (time) {
    const base = zonedMs(due, time);
    return [['none', t('rm_none')], ['0', t('rm_at_time'), base], ['10', t('rm_before', { n: 10 }), base - 600e3], ['30', t('rm_before', { n: 30 }), base - 1800e3], ['60', t('rm_before_h', { n: 1 }), base - 3600e3], ['1440', t('rm_day_before'), base - 864e5], ['custom', t('rm_custom')]];
  }
  return [['none', t('rm_none')], ['morning', t('rm_morning', { t: at }), zonedMs(due, at)], ['eve', t('rm_eve', { t: at }), zonedMs(addDays(due, -1), at)], ['custom', t('rm_custom')]];
}
const kindOf = (x) => { if (!x.remind) return 'none'; const ms = Date.parse(x.remind), c = remindChoices(x.due, x.time).find((r) => r[2] !== undefined && Math.abs(r[2] - ms) < 60000); return c ? c[0] : 'custom'; };

// ------------------------------------------------------------------ the editor

let open = null; // the dialog on screen

/**
 * The editor of a task (id) or of a new one (null, with init: {list, due, starred, tags}). An existing task is saved at
 * every change; a new one when "Add" is pressed.
 */
export function openTask(id, ctx, init = {}) {
  open?.hide?.();
  const real = id ? taskById(id) : null;
  if (id && !real) return toast(t('err_not_found'), 'danger');
  const isNew = !real;
  // a list of someone else shared only to read (or looked at for a report): everything shown, nothing changed
  const ro = !isNew && !canWrite(listById(real.list));
  // the task as the server last gave it to this window: what every change is based on (base)
  const copy = (y) => JSON.parse(JSON.stringify(y));
  let srv = real ? copy(real) : null;
  const x = real ? { ...real, checklist: real.checklist.map((c) => ({ ...c })), tags: [...real.tags] } : { title: '', notes: '', checklist: [], tags: init.tags || [], priority: 0, starred: !!init.starred, start: null, due: init.due || null, time: null, rrule: '', remind: null, list: init.list || inbox().id, col: null };
  if (isNew && x.due) x.remind = defaultRemind(x.due, null);
  let remindKind = kindOf(x);
  // a dialog in the middle, as "New" and the dialogs of the other apps of SavOffice (a sheet from the bottom on phones)
  const drawer = h('sav-dialog.tdet', { label: t(isNew ? 'new_task' : listById(x.list)?.view === 'habits' ? 'habit' : 'task'), 'sheet-on-mobile': true, style: '--width:min(44rem, calc(100vw - 2rem))' });
  open = drawer;

  /**
   * Saves some fields of an existing task (and keeps the copy of the app); a new one only remembers them. The change is
   * based on the fields as the server last gave them here: if somebody else changed one of them meanwhile, the server
   * refuses it and the window of the two versions opens (clash).
   */
  const save = async (fields) => {
    Object.assign(x, fields);
    if (isNew || ro) return;
    try { const r = await api('tasks.task.save', { id: x.id, tz: tz(), ...fields, base: pick(srv, Object.keys(fields)) }); keep(r.task); took(r.task); ctx.redraw(); } catch (e) { if (e.code === 'conflict' && e.data?.task) return clash(fields, e.data); fail(e); }
  };

  // title and tick
  const title = stop(h('sav-textarea.dtitle', { value: x.title, placeholder: t('title_ph'), rows: 1, resize: 'auto', maxlength: 255, 'aria-label': t('title_l'), autofocus: isNew || null }));
  title.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (isNew) addBtn.click(); else title.blur(); } });
  title.addEventListener('change', () => { const v = String(title.value).replace(/\s+/g, ' ').trim(); if (!v && !isNew) { title.value = x.title; return; } if (v !== x.title) save({ title: v }); });
  const habit = listById(x.list)?.view === 'habits';
  const tick = isNew || habit ? null : h('sav-checkbox.tcheck.big', { checked: !!x.done || null, disabled: ro || null, 'aria-label': t('mark_done'), style: x.priority ? `--p:${PRIO_COLOR[x.priority]}` : null });
  tick?.addEventListener('change', async () => { await toggleDone(taskById(x.id), tick.checked, ctx); took(taskById(x.id)); });

  // list and column
  const lists = S.lists.filter((l) => (!l.archived && canWrite(l)) || l.id === x.list);
  const colBox = h('div.dcol');
  const drawCols = () => {
    const l = listById(x.list);
    if (!l || l.view !== 'board') return put(colBox);
    put(colBox, select(t('column'), l.columns.map((c) => [c.id, c.name]), x.col || l.columns[0].id, async (v) => {
      if (isNew) { x.col = v; return; }
      try { const r = await api('tasks.task.move', { id: x.id, col: v, tz: tz() }); keep(r.task); keep(r.next); took(r.task); ctx.redraw(); } catch (e) { fail(e); }
    }));
  };
  const listSel = select(t('list'), lists.map((l) => [l.id, l.name]), x.list, async (v) => {
    if (isNew) { x.list = v; x.col = null; x.assignee = null; drawCols(); drawWho(); return; }
    try { const r = await api('tasks.task.move', { id: x.id, list: v, tz: tz() }); keep(r.task); took(r.task); drawCols(); drawWho(); ctx.redraw(); toast(t('moved_to', { l: listById(v)?.name }), 'success'); } catch (e) { fail(e); }
  });
  drawCols();
  // in a list with other people: who the task is given to (then it is in their Today and reminders, not in the others')
  const whoBox = h('div.dwho');
  const drawWho = () => {
    const l = listById(x.list), people = l?.shared ? l.people || [] : [];
    if (people.length < 2) return put(whoBox);
    const me = S.user?.id;
    put(whoBox, select(t('assignee_l'), [['', t('nobody')], ...people.map((p) => [String(p.id), p.id === me ? t('you_name', { name: p.name }) : p.name])], x.assignee ? String(x.assignee) : '', (v) => save({ assignee: v ? +v : null }), { help: t('assignee_t') }));
  };
  drawWho();

  // due day, time, repetition, reminder
  const datePick = stop(h('sav-date-picker', { 'sheet-on-mobile': true, label: t('due'), value: x.due || '', size: 'sm', clearable: true }));
  const timePick = stop(h('sav-time-picker', { 'time-zone': tz(), 'sheet-on-mobile': true, label: t('time'), value: x.time || '', size: 'sm', step: 5, clearable: true }));
  // the start day (optional): the bar of the Gantt goes from it to the due day
  const startPick = stop(h('sav-date-picker', { 'sheet-on-mobile': true, label: t('start_day'), value: x.start || '', size: 'sm', clearable: true, help: t('start_day_t') }));
  const quick = h('div.dquick');
  const ruleBox = h('div'), remindBox = h('div.dremind');
  const setDue = (due, time = x.time) => {
    if (!due) time = null;
    const f = { due: due || null, time: time || null };
    // a reminder of a kind that follows the due day moves with it
    const next = { ...x, ...f };
    const c = remindChoices(next.due, next.time).find((r) => r[0] === remindKind);
    if (!next.due) { f.remind = null; remindKind = 'none'; } else if (c && c[2] !== undefined) f.remind = c[2] > Date.now() ? new Date(c[2]).toISOString() : null;
    else if (remindKind === 'none' && !x.due && isNew) { f.remind = defaultRemind(next.due, next.time); remindKind = kindOf({ ...next, remind: f.remind }); }
    if (!next.due) f.rrule = '';
    if (x.start && (!next.due || next.due <= x.start)) { f.start = null; startPick.value = ''; }
    datePick.value = f.due || '';
    timePick.value = f.time || '';
    save(f);
    paintDue();
  };
  datePick.addEventListener('change', () => setDue(datePick.value || null));
  startPick.addEventListener('change', () => {
    let v = startPick.value || null;
    if (v && !x.due) { setDue(v); v = null; } // a start alone is the due day
    if (v && v === x.due) v = null;
    if (v && v > x.due) { toast(t('start_after_due'), 'warning'); startPick.value = x.start || ''; return; }
    startPick.value = v || '';
    save({ start: v });
  });
  timePick.addEventListener('change', () => { if (!x.due && timePick.value) return setDue(today(), timePick.value); setDue(x.due, timePick.value || null); });
  const paintDue = () => {
    const k = today(), nextMon = addDays(k, 7 - weekday(k));
    put(quick, [['sun', t('today'), k], ['sunrise', t('tomorrow'), addDays(k, 1)], ['calendar-days', t('next_week'), nextMon]].map(([ic, l, d]) => h('sav-chip', { size: 'sm', selected: x.due === d || null, onclick: () => setDue(d) }, l)),
      x.due ? h('sav-chip', { size: 'sm', onclick: () => setDue(null) }, icon('x', { slot: 'prefix' }), t('no_date')) : null);
    put(ruleBox, x.due ? select(t('repeat'), [...RULES(), ...(x.rrule && !RULES().some(([v]) => v === x.rrule) ? [[x.rrule, describeRule(x.rrule)]] : [])], x.rrule || '', (v) => save({ rrule: v })) : null);
    paintRemind();
  };
  const paintRemind = () => {
    if (!x.due) return put(remindBox, h('small.muted', icon('bell'), ' ', t('rm_needs_due')));
    const choices = remindChoices(x.due, x.time);
    if (!choices.some((c) => c[0] === remindKind)) remindKind = x.remind ? 'custom' : 'none';
    const sel = select(t('reminder'), choices.map(([v, l]) => [v, l]), remindKind, (v) => {
      remindKind = v;
      if (v === 'custom') { const ms = x.remind ? Date.parse(x.remind) : zonedMs(x.due, x.time || prefs().remindAt || '09:00'); return save({ remind: new Date(ms).toISOString() }).then(paintRemind); }
      const c = choices.find((r) => r[0] === v);
      const ms = c?.[2];
      if (ms !== undefined && ms <= Date.now()) toast(t('rm_past'), 'warning');
      save({ remind: ms !== undefined && ms > Date.now() ? new Date(ms).toISOString() : null }).then(paintRemind);
    });
    let custom = null;
    if (remindKind === 'custom' && x.remind) {
      const d = new Date(x.remind), k = new Intl.DateTimeFormat('en-CA', { timeZone: tz() }).format(d), hm = new Intl.DateTimeFormat('en-GB', { timeZone: tz(), hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d);
      const dp = stop(h('sav-date-picker', { 'sheet-on-mobile': true, label: t('rm_day'), value: k, size: 'sm' })), tp = stop(h('sav-time-picker', { 'time-zone': tz(), 'sheet-on-mobile': true, label: t('time'), value: hm, size: 'sm', step: 5 }));
      const upd = () => { if (!dp.value || !tp.value) return; const ms = zonedMs(dp.value, tp.value); if (ms <= Date.now()) toast(t('rm_past'), 'warning'); save({ remind: new Date(ms).toISOString() }); };
      dp.addEventListener('change', upd); tp.addEventListener('change', upd);
      custom = h('div.grid2', dp, tp);
    }
    const sent = x.reminded && x.remind ? h('small.muted', icon('mail'), ' ', t('rm_sent', { w: when(x.reminded) })) : x.remind ? h('small.muted', icon('bell'), ' ', whenText(x.remind), prefs().mailReminders !== false ? ' · ' + t('rm_by_mail') : '') : null;
    put(remindBox, sel, custom, sent);
  };

  // priority and star
  const prio = segmented(t('priority'), String(x.priority), [['0', '=' + t('p_none'), t('p_none')], ['1', '=' + t('p_low'), t('p_low')], ['2', '=' + t('p_medium'), t('p_medium')], ['3', '=' + t('p_high'), t('p_high')]], (v) => { save({ priority: +v }); tick?.style.setProperty('--p', PRIO_COLOR[+v] || ''); }, { show: true, class: 'prio' });
  const star = h('sav-switch', { checked: x.starred || null, size: 'sm' }, t('v_starred'));
  star.addEventListener('change', () => save({ starred: star.checked }));

  // labels
  const known = [...new Set(S.tasks.flatMap((y) => y.tags))].sort();
  const tags = stop(h('sav-chip-input', { label: t('labels'), multiple: true, size: 'sm', placeholder: t('labels_ph'), value: x.tags.join(','), 'max-terms': 12 }, known.map((g) => h('option', { value: g }, g))));
  tags.addEventListener('change', () => { const v = (Array.isArray(tags.value) ? tags.value : String(tags.value || '').split(',')).map((g) => g.replace(/^#/, '').trim().toLowerCase()).filter(Boolean); save({ tags: [...new Set(v)] }); });

  // checklist
  const clBox = h('div.cl');
  const paintCl = () => {
    const rows = x.checklist.map((c, i) => {
      const cb = h('sav-checkbox', { checked: c.d || null, 'aria-label': c.t });
      cb.addEventListener('change', () => { x.checklist[i].d = cb.checked; save({ checklist: x.checklist }); row.classList.toggle('done', cb.checked); });
      const inp = stop(h('input.clt', { value: c.t, maxlength: 200, 'aria-label': t('subtask') }));
      inp.addEventListener('change', () => { const v = inp.value.trim(); if (!v) { x.checklist.splice(i, 1); save({ checklist: x.checklist }); paintCl(); return; } x.checklist[i].t = v; save({ checklist: x.checklist }); });
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addCl.focus(); } });
      const row = h('div.clrow' + (c.d ? '.done' : ''), cb, inp, iconBtn('x', t('remove'), () => { x.checklist.splice(i, 1); save({ checklist: x.checklist }); paintCl(); }));
      return row;
    });
    const n = x.checklist.filter((c) => c.d).length;
    put(clBox, x.checklist.length ? h('sav-progress-bar', { value: Math.round((n / x.checklist.length) * 100), size: 'sm', 'aria-label': `${n}/${x.checklist.length}` }) : null, rows);
  };
  // the field of SavComponents, as the quick add of the screen (each subtask written stays a line of text, edited in place)
  const addCl = stop(h('sav-input.cladd', { placeholder: t('add_subtask'), maxlength: 200, 'aria-label': t('add_subtask'), size: 'sm' }, icon('plus', { slot: 'prefix' })));
  addCl.addEventListener('keydown', (e) => { if (e.key !== 'Enter') return; e.preventDefault(); const v = addCl.value.trim(); if (!v) return; x.checklist.push({ i: Math.random().toString(36).slice(2, 9), t: v, d: false }); addCl.value = ''; save({ checklist: x.checklist }); paintCl(); addCl.focus(); });

  // notes
  const notes = stop(h('sav-textarea', { label: t('notes'), value: x.notes, rows: 4, resize: 'auto', maxlength: 10000, placeholder: t('notes_ph') }));
  notes.addEventListener('change', () => { if (notes.value !== x.notes) save({ notes: notes.value }); });

  // the other apps
  const links = h('div.dlinks');
  const paintLinks = () => {
    if (isNew) return put(links);
    const ev = x.calEvent ? S.linked.events[x.calEvent] : null, sch = x.schedule ? S.linked.schedules[x.schedule] : null;
    const evText = ev ? (ev.allDay ? longDay(ev.start) : whenText(ev.start)) + ' · ' + ev.calendar : '';
    const card = (img, name, text, ...actions) => h('div.app-card', h('img', { src: img, alt: '', width: 28, height: 28 }), h('div', h('b', name), h('small.muted', text)), h('div.prow.wrap', actions));
    put(links, h('sav-label', { appearance: 'plain', case: 'normal', variant: 'neutral' }, t('with_office')),
      card('../savcalendar/icons/favicon.svg', 'SavCalendar', ev ? t('cal_linked', { w: evText }) : t('cal_none'),
        ev ? btn(t('open'), { size: 'sm', icon: 'external-link', href: S.calendarUrl + '#/day/' + (ev.allDay ? ev.start : new Intl.DateTimeFormat('en-CA', { timeZone: tz() }).format(new Date(ev.start))) }) : null,
        btn(t(ev ? 'cal_again' : 'cal_add'), { size: 'sm', icon: 'calendar-plus', appearance: ev ? 'ghost' : 'outline', onclick: () => calendarDialog(x, ctx, paintLinks) })),
      card('../savschedules/icons/favicon.svg', 'SavSchedules', sch ? (sch.final ? t('sch_final', { w: sch.finalAllDay ? longDay(sch.final) : whenText(sch.final) }) : t('sch_open', { n: sch.answers })) : t('sch_none_task'),
        sch ? btn(t('open'), { size: 'sm', icon: 'external-link', href: sch.link }) : null,
        sch?.final ? btn(t('use_date'), { size: 'sm', icon: 'calendar-check', onclick: () => { const k = sch.finalAllDay ? sch.final : new Intl.DateTimeFormat('en-CA', { timeZone: tz() }).format(new Date(sch.final)); const hm = sch.finalAllDay ? null : new Intl.DateTimeFormat('en-GB', { timeZone: tz(), hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(sch.final)); setDue(k, hm); toast(t('date_taken'), 'success'); } }) : null,
        !sch ? btn(t('find_date'), { size: 'sm', icon: 'vote', onclick: () => scheduleDialog(x, ctx, paintLinks) }) : null));
  };

  // footer
  const addBtn = primary(t('add'), { slot: 'footer', icon: 'plus', onclick: async () => {
    const v = String(title.value).replace(/\s+/g, ' ').trim();
    if (!v) { title.focus(); throw Object.assign(new Error(), { code: 'title_required' }); }
    const r = await api('tasks.task.save', { title: v, notes: notes.value, list: x.list, col: x.col || undefined, start: x.start, due: x.due, time: x.time, rrule: x.rrule, remind: x.remind, priority: x.priority, starred: x.starred, tags: x.tags, checklist: x.checklist, ...(x.assignee ? { assignee: x.assignee } : {}), tz: tz() });
    keep(r.task);
    drawer.hide();
    ctx.redraw();
    toast(t('added_to', { l: listById(r.task.list)?.name || '' }), 'success');
  } });
  const foot = isNew ? [btn(t('cancel'), { slot: 'footer', onclick: () => drawer.hide() }), addBtn] : ro ? [primary(t('close'), { slot: 'footer', onclick: () => drawer.hide() })] : [
    // to the trash, as from its ⋮: no question, Undo in the message, Delete forever from Trash
    btn(t('to_trash'), { slot: 'footer', icon: 'trash', variant: 'danger', appearance: 'ghost', onclick: () => { drawer.hide(); trashTasks([x], ctx).catch(fail); } }),
    btn(t('duplicate'), { slot: 'footer', icon: 'copy-plus', appearance: 'ghost', onclick: async () => { const r = await api('tasks.task.save', { title: x.title, notes: x.notes, list: x.list, start: x.start, due: x.due, time: x.time, rrule: x.rrule, priority: x.priority, starred: x.starred, tags: x.tags, checklist: x.checklist.map((c) => ({ t: c.t, d: false })), tz: tz() }); keep(r.task); ctx.redraw(); openTask(r.task.id, ctx); } }),
    primary(t('done'), { slot: 'footer', onclick: () => drawer.hide() })];

  const sec = (label, ...kids) => h('section.dsec', label ? h('sav-label', { appearance: 'plain', case: 'normal', variant: 'neutral' }, label) : null, kids);
  // a list that goes back into a .md or .txt of SavDrive: what that file does not keep is said here
  const fmt = !isNew && x.list === S.driveList ? window.SavOffice?.driveFormat?.() : null, lost = fmt?.ok ? Object.values(fmt.lost || {}) : [];
  const peopleBox = h('div.dpeople');
  const paintPeople = () => { const on = isNew ? [] : peopleOn(x.id); put(peopleBox, on.length ? [on.slice(0, 3).map((p) => face(p.name, p.hue, 22)), h('small.muted', t('also_here', { names: on.map((p) => p.name).join(', ') }))] : null); };
  const fields = h('div.dfields');
  drawer.append(h('div.dbody',
    h('div.dhead', tick, title),
    peopleBox,
    ro ? h('sav-alert', { variant: 'neutral', appearance: 'soft' }, icon(listById(x.list)?.role === 'commenter' ? 'message-square' : 'eye', { slot: 'icon' }), t(listById(x.list)?.role === 'commenter' ? 'read_cm_task' : 'read_only_task')) : null,
    lost.length ? h('sav-alert', { variant: 'neutral', appearance: 'soft' }, icon('file-text', { slot: 'icon' }), t('drive_lost', { ext: fmt.ext, what: lost.map((w) => w[getLang() === 'it' ? 1 : 0].toLowerCase()).join(', ') })) : null,
    put(fields,
      h('div.grid2', listSel, colBox),
      whoBox,
      habit ? habitSection(x, save) : sec(t('when'), quick, h('div.grid2', datePick, timePick), startPick, ruleBox, remindBox),
      sec(null, prio, star),
      sec(null, tags),
      sec(t('subtasks'), clBox, ro ? null : addCl),
      sec(null, notes)),
    isNew || habit ? null : taskTime(x, ctx),
    isNew ? null : taskComments(x, (id) => openTask(id, ctx)),
    ro ? null : links,
    isNew ? null : h('small.muted.dinfo', t('created_w', { w: when(x.created) }) + (x.updated !== x.created ? ' · ' + t('updated_w', { w: when(x.updated) }) : ''))), ...foot);
  paintDue(); paintCl(); paintLinks(); paintPeople();

  // ---------------------------------------------------------------- with other people

  function lock() {
    if (ro) fields.querySelectorAll('sav-input, sav-textarea, sav-select, sav-date-picker, sav-time-picker, sav-switch, sav-checkbox, sav-chip-input, sav-radio-group, sav-chip, input, button, sav-button, sav-icon-button').forEach((n) => { n.disabled = true; n.setAttribute('disabled', ''); });
  }
  // the field being written keeps what is typed (and its base stays the one it was started on)
  const focused = (n) => !!n && (n === document.activeElement || n.matches?.(':focus-within'));
  const writing = (k) => (k === 'title' ? focused(title) : k === 'notes' ? focused(notes) : k === 'checklist' ? focused(clBox) || focused(addCl) : k === 'tags' ? focused(tags) : false);
  const FIELDS = ['title', 'notes', 'checklist', 'tags', 'priority', 'starred', 'start', 'due', 'time', 'remind', 'rrule', 'tz', 'list', 'col', 'assignee', 'done', 'calEvent', 'schedule', 'log', 'updated'];
  const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
  /** The task as the server has it now (after a change of this window, or of somebody else): shown, but not in the field being written. */
  function took(task, all = false) {
    if (!task || isNew) return;
    const prev = srv;
    srv = copy(task);
    const moved = [];
    for (const k of FIELDS) {
      if (same(prev?.[k], task[k]) && !all) continue;
      if (!all && writing(k)) { if (prev) srv[k] = prev[k]; continue; }
      x[k] = copy(task[k] ?? null);
      moved.push(k);
    }
    x.ver = task.ver;
    if (!moved.length) return;
    if (moved.includes('title')) title.value = x.title;
    if (moved.includes('notes')) notes.value = x.notes || '';
    if (moved.includes('checklist')) paintCl();
    if (moved.includes('tags')) tags.value = x.tags.join(',');
    if (moved.includes('priority')) { prio.value = String(x.priority); tick?.style.setProperty('--p', PRIO_COLOR[x.priority] || ''); }
    if (moved.includes('starred')) star.checked = !!x.starred;
    if (moved.includes('done') && tick) tick.checked = !!x.done;
    if (moved.some((k) => ['due', 'time', 'start', 'remind', 'rrule'].includes(k))) { datePick.value = x.due || ''; timePick.value = x.time || ''; startPick.value = x.start || ''; remindKind = kindOf(x); paintDue(); }
    if (moved.includes('list')) { listSel.value = x.list; drawCols(); drawWho(); }
    else if (moved.includes('col')) drawCols();
    if (moved.includes('assignee')) drawWho();
    paintLinks();
    lock();
  }
  /**
   * The server refused a change: somebody else changed the same fields meanwhile. Both versions side by side: keep
   * theirs, use mine (written over theirs, knowingly), or for the notes keep both. The other fields of the change go anyway.
   */
  function clash(fields, d) {
    const theirs = d.task, keys = d.fields || [];
    took(theirs);
    const rest = Object.fromEntries(Object.entries(fields).filter(([k]) => !keys.includes(k)));
    const label = { title: 'title_l', notes: 'notes', due: 'due', time: 'time', start: 'start_day', rrule: 'repeat', remind: 'reminder', priority: 'priority', starred: 'v_starred', col: 'column', assignee: 'assignee_l', tz: 'time' };
    const show = (k, v) => {
      if (v === null || v === undefined || v === '') return '—';
      if (k === 'priority') return t('p_' + (PRIO[v] || 'none'));
      if (k === 'starred') return t(v ? 'yes' : 'no');
      if (k === 'due' || k === 'start') return longDay(v);
      if (k === 'remind') return whenText(v);
      if (k === 'rrule') return describeRule(v);
      if (k === 'assignee') return personName(v) || '—';
      if (k === 'col') return listById(x.list)?.columns.find((c) => c.id === v)?.name || v;
      return String(v);
    };
    let chosen = false;
    const pickTheirs = () => { chosen = true; took(theirs, true); ctx.redraw(); if (Object.keys(rest).length) save(rest); };
    dialog({ title: t('clash_title'), width: '34rem', onclose: () => { if (!chosen) pickTheirs(); },
      body: h('div.form.clash', h('p', t('clash_text', { who: d.by || t('someone') })), keys.map((k) => h('div.clrowx', h('b', t(label[k] || k)),
        h('div.grid2', h('div.cver', h('small.muted', t('clash_theirs', { who: d.by || t('someone') })), h('div', show(k, theirs[k]))), h('div.cver.mine', h('small.muted', t('clash_mine')), h('div', show(k, fields[k]))))))),
      actions: [{ label: t('keep_theirs'), run: pickTheirs },
        keys.length === 1 && keys[0] === 'notes' ? { label: t('keep_both'), run: () => { chosen = true; save({ ...rest, notes: (theirs.notes || '') + '\n\n' + (fields.notes || '') }).then(() => took(taskById(x.id), true)); } } : null,
        { label: t('use_mine'), primary: true, run: () => { chosen = true; save(fields).then(() => took(taskById(x.id), true)); } }].filter(Boolean) });
  }
  // what the others change arrives (together.js): shown at once; a task that left the list closes
  const onRemote = (e) => {
    if (isNew || !drawer.isConnected) return;
    paintPeople();
    const y = taskById(x.id);
    if (!y) { if ((e.detail?.tasks || []).includes(x.id) || (e.detail?.lost || []).includes(x.list)) { toast(t('task_gone'), 'warning'); drawer.hide(); } return; }
    if ((y.ver || 0) > (srv?.ver || 0)) took(y);
  };
  addEventListener('savtasks-remote', onRemote);
  // the others see which task is open here
  const before = here.list;
  if (!isNew && listById(x.list)?.shared) seeing(x.list, x.id);
  // only to read: every control of the task is off (the time tracked stays: it is of the account)
  lock();
  if (ro) title.setAttribute('readonly', '');

  document.body.append(drawer);
  drawer.addEventListener('sav-after-hide', (e) => {
    if (e.target !== drawer) return;
    drawer.remove();
    removeEventListener('savtasks-remote', onRemote);
    if (here.task === x.id) seeing(before, null);
    if (open === drawer) open = null;
    if (/^#\/t\//.test(location.hash) && !isNew) history.replaceState(null, '', '#/l/' + x.list);
  });
  customElements.whenDefined('sav-dialog').then(() => drawer.show());
  return drawer;
}

// ------------------------------------------------------------------ a habit

/** The days a habit asks for (every day, the weekdays, or the days chosen) and how it is going. */
function habitSection(x, save) {
  const by = () => /BYDAY=([A-Z,]+)/.exec(x.rrule || '')?.[1]?.split(',') || [];
  const kind = () => (!x.rrule || x.rrule === 'FREQ=DAILY' ? 'daily' : x.rrule === 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR' ? 'weekdays' : 'days');
  const box = h('div.dsec');
  const paint = () => {
    const k = kind(), sel = by();
    const days = h('div.hdays', DAYS.map((d, i) => h('button.hdaybtn' + (sel.includes(d) ? '.on' : ''), { type: 'button', 'aria-pressed': String(sel.includes(d)), title: wdName(i, 'long'), onclick: () => {
      const next = sel.includes(d) ? sel.filter((y) => y !== d) : [...sel, d];
      if (!next.length) return;
      save({ rrule: 'FREQ=WEEKLY;BYDAY=' + DAYS.filter((y) => next.includes(y)).join(',') }).then(paint);
    } }, wdName(i, 'narrow'))));
    const s = streaks(x);
    put(box, h('sav-label', { appearance: 'plain', case: 'normal', variant: 'neutral' }, t('h_when')),
      segmented(t('h_when'), k, [['daily', '=' + t('r_every_day'), t('r_every_day')], ['weekdays', '=' + t('h_weekdays'), t('h_weekdays')], ['days', '=' + t('h_days'), t('h_days')]], (v) => {
        const r = v === 'daily' ? '' : v === 'weekdays' ? 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR' : 'FREQ=WEEKLY;BYDAY=' + (by().length ? by().join(',') : DAYS[weekday(todayKey(prefs().tz || 'UTC'))]);
        save({ rrule: r }).then(paint);
      }, { class: 'wide' }),
      k === 'days' ? days : null,
      h('div.hstats', h('div', h('b', String(s.cur)), h('small', t('h_streak'))), h('div', h('b', String(s.best)), h('small', t('h_best'))), h('div', h('b', s.rate + '%'), h('small', t('h_rate30')))));
  };
  paint();
  return box;
}

// ------------------------------------------------------------------ SavCalendar

/** The task as an event of SavCalendar: which calendar, which day and time, how long. */
async function calendarDialog(x, ctx, after) {
  const r = await api('tasks.calendars', undefined, { tz: tz() }).catch((e) => { fail(e); return null; });
  if (!r) return;
  const cal = select(t('calendar'), r.calendars.map((c) => [c.id, c.name]), r.default && r.calendars.some((c) => c.id === r.default) ? r.default : r.calendars[0]?.id);
  const day = stop(h('sav-date-picker', { 'sheet-on-mobile': true, label: t('day'), value: x.due || today(), size: 'sm' }));
  const allDay = h('sav-switch', { checked: !x.time || null, size: 'sm' }, t('all_day'));
  const time = stop(h('sav-time-picker', { 'time-zone': tz(), 'sheet-on-mobile': true, label: t('from'), value: x.time || '09:00', size: 'sm', step: 5 }));
  const len = select(t('length'), [15, 30, 45, 60, 90, 120, 180, 240].map((m) => [String(m), m < 60 ? t('minutes_n', { n: m }) : t('hours_n', { n: m / 60 })]), '60');
  const timed = h('div.grid2', time, len);
  const upd = () => { timed.hidden = allDay.checked; };
  allDay.addEventListener('change', upd); upd();
  dialog({ title: t('cal_add'), width: '28rem', body: h('div.form', h('p.muted', t('cal_add_t')), cal, day, allDay, timed), actions: [{ label: t('cancel') }, { label: t('create'), primary: true, run: async () => {
    if (!day.value) throw Object.assign(new Error(), { code: 'bad_time' });
    const res = await api('tasks.cal.create', { id: x.id, cal: cal.value, day: day.value, time: allDay.checked ? null : time.value, minutes: +len.value, tz: tz() });
    x.calEvent = res.event;
    const real = taskById(x.id); if (real) real.calEvent = res.event;
    S.linked.events[res.event] = { allDay: allDay.checked, start: allDay.checked ? day.value : new Date(zonedMs(day.value, time.value)).toISOString(), calendar: res.calendar };
    ctx.redraw(); after?.();
    dialog({ title: t('cal_done'), width: '26rem', body: empty('calendar-check', t('cal_done'), t('cal_done_t', { c: res.calendar })), actions: [{ label: t('stay_here') }, { label: t('open_in_cal'), primary: true, run: () => { location.href = res.link; } }] });
  } }] });
}

// ------------------------------------------------------------------ SavSchedules

/**
 * The task as a date poll of SavSchedules: a few days (and maybe a time) chosen here; everything else (who answers,
 * deadline…) is set in the editor of SavSchedules, which opens with the same account.
 */
function scheduleDialog(x, ctx, after) {
  const name = stop(h('sav-input', { label: t('title_l'), value: x.title, maxlength: 160 }));
  const place = stop(h('sav-input', { label: t('place'), maxlength: 200, placeholder: t('place_ph') }));
  const picks = [];
  const day = stop(h('sav-date-picker', { 'sheet-on-mobile': true, label: t('day'), value: x.due || addDays(today(), 1), size: 'sm' }));
  const time = stop(h('sav-time-picker', { 'time-zone': tz(), 'sheet-on-mobile': true, label: t('time_opt'), value: x.time || '', size: 'sm', step: 15, clearable: true }));
  const len = select(t('length'), [30, 60, 90, 120, 180].map((m) => [String(m), m < 60 ? t('minutes_n', { n: m }) : t('hours_n', { n: m / 60 })]), '60');
  const list = h('div.picks');
  const paint = () => put(list, picks.length ? picks.map((p, i) => h('sav-tag', { size: 'sm', removable: true, 'onsav-remove': () => { picks.splice(i, 1); paint(); } }, p.time ? `${dayLabel(p.day)} · ${p.time}` : dayLabel(p.day))) : h('small.muted', t('pick_some')));
  const add = (d, hm) => { if (!d || picks.some((p) => p.day === d && p.time === (hm || null))) return; picks.push({ day: d, time: hm || null }); picks.sort((a, b) => (a.day + (a.time || '')).localeCompare(b.day + (b.time || ''))); paint(); };
  const addBtn = btn(t('add'), { size: 'sm', icon: 'plus', onclick: () => add(day.value, time.value) });
  const five = btn(t('next_5'), { size: 'sm', appearance: 'ghost', icon: 'calendar-range', onclick: () => { let d = day.value || today(), n = 0; while (n < 5) { if (weekday(d) < 5) { add(d, time.value); n++; } d = addDays(d, 1); } } });
  paint();
  dialog({ title: t('find_date'), width: '30rem', body: h('div.form', h('p.muted', t('find_date_t')), name, place, h('div.grid2', day, time), h('div.prow.wrap', addBtn, five), list, len), actions: [{ label: t('cancel') }, { label: t('create_open'), primary: true, run: async () => {
    if (!name.value.trim()) throw Object.assign(new Error(), { code: 'title_required' });
    if (!picks.length) throw Object.assign(new Error(), { code: 'nothing_chosen' });
    const m = +len.value;
    const options = picks.map((p) => (p.time ? { start: new Date(zonedMs(p.day, p.time)).toISOString(), end: new Date(zonedMs(p.day, p.time) + m * 60000).toISOString() } : { day: p.day }));
    const r = await api('tasks.sch.create', { id: x.id, title: name.value.trim(), place: place.value.trim(), tz: tz(), options });
    x.schedule = r.id;
    const real = taskById(x.id); if (real) real.schedule = r.id;
    S.linked.schedules[r.id] = { title: name.value.trim(), answers: 0, closed: false, final: null, link: r.edit };
    ctx.redraw(); after?.();
    dialog({ title: t('created'), width: '26rem', body: empty('vote', t('created_sch'), t('created_sch_t')), actions: [{ label: t('stay_here') }, { label: t('open_in_sch'), primary: true, run: () => { location.href = r.edit; } }] });
  } }] });
}

// ------------------------------------------------------------------ lists

/** A new list, or the name, colour, icon and way of showing of one. */
export function listDialog(l, ctx, asNew = false) {
  const base = l;
  if (asNew) l = null;
  const name = stop(h('sav-input', { label: t('name'), value: l?.name || '', maxlength: 120, autofocus: true, placeholder: t('list_ph') }));
  let color = l?.color || LIST_COLORS[S.lists.length % LIST_COLORS.length], ic = l?.icon || (base?.view === 'board' ? 'square-kanban' : base?.view === 'gantt' ? 'chart-gantt' : ''), view = l?.view || base?.view || 'list';
  const col = colorPop(t('color'), color, (v) => { if (v) color = v; }, { list: LIST_COLORS });
  const icons = h('div.icons', LIST_ICONS.map((n) => h('button.icb' + (n === ic ? '.on' : ''), { type: 'button', title: n || t('no_icon'), 'aria-pressed': String(n === ic), onclick: (e) => { ic = n; icons.querySelectorAll('.icb').forEach((b) => { b.classList.toggle('on', b === e.currentTarget); b.setAttribute('aria-pressed', String(b === e.currentTarget)); }); } }, n ? icon(n) : h('i.ldot', { style: `--c:${color}` }))));
  // the type of a list is chosen once, when it is made: here only name, colour, icon and hourly rate change
  const as = l ? null : segmented(t('show_as'), view, [['list', '=' + t('as_list'), t('as_list')], ['board', '=' + t('as_board'), t('as_board')], ['gantt', '=' + t('as_gantt'), t('as_gantt')]], (v) => { view = v; }, { show: true, class: 'wide' });
  // the hourly rate (optional): the list as a project or a client of the time tracked
  let rate = l?.rate ?? null;
  const rateIn = view === 'habits' ? null : num(t('tt_rate_l'), rate ?? '', (v) => { rate = v === '' ? null : v; }, { min: 0, max: 100000, step: 1, empty: true, unit: currency() + '/h', help: t('tt_rate_help'), placeholder: '—' });
  dialog({ title: t(l ? 'edit_list' : base?.view === 'board' ? 'new_board' : base?.view === 'gantt' ? 'new_gantt' : 'new_list'), width: '28rem', body: h('div.form', name, h('div.cf', h('span.flabel', t('color')), col), h('div', h('span.flabel', t('icon')), icons), as, rateIn), actions: [{ label: t('cancel') }, { label: t(l ? 'save' : 'create'), primary: true, run: async () => {
    if (!name.value.trim()) throw Object.assign(new Error(), { code: 'name_required' });
    const raw = String(rateIn?.value ?? '').trim(), rv = raw === '' ? null : parseFloat(raw.replace(',', '.'));
    if (raw !== '' && !Number.isFinite(rv)) throw Object.assign(new Error(), { code: 'bad_rate' });
    rate = rv && rv > 0 ? Math.round(rv * 100) / 100 : null;
    const r = await api('tasks.list.save', { ...(l ? { id: l.id } : { view }), name: name.value.trim(), color, icon: ic, ...(rateIn ? { rate } : {}) });
    if (l) Object.assign(l, r.list); else S.lists.push(r.list);
    if (!l) go('#/l/' + r.list.id); else ctx.redraw();
  } }] });
}
export { relDay };
