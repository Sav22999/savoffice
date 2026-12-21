/**
 * Comments in SavTasks (comments.js, the same file as in SavScores and SavNotebooks): threads on a task of a list with
 * other people or on the whole list, with their replies (lib/share.php, the routes comment.*). The list is the document:
 * whoever opens it reads them; Comment, Write and its owner write them. A task with open threads shows how many in its
 * row, its card and its line of the table; its window has them under «Comments»; the head of the list opens all of them
 * in a panel on the side, where they can be narrowed to one task.
 *
 * S.cm: {list id: {stamp, n: how many comments, open: {task id ('' = the whole list): open threads}}}, given by tasks.all
 * and kept by tasks.sync (together.js: the comments of a list are read again when their stamp changes). Comments are
 * shown only on lists with other people, and on a list that has some already (its owner alone, after the sharing ended).
 */
import { comments } from './comments.js';
import { btn, h, icon, put, select } from './ui.js';
import { t } from './i18n.js';
import { S, api, listById, taskById } from './store.js';

const ZERO = '0.0.0.0.0';
const roleOf = (l) => (!l?.role ? 'owner' : l.role);
/** The widgets on screen, by list: they read the comments again themselves when they change. */
const live = new Set();

/** Are the comments of this list shown? (a list with other people, or one that has comments already) */
export const cmOn = (l) => !!l && !l.review && (!!l.shared || (S.cm?.[l.id]?.n || 0) > 0);
/** The open threads of a task (or of a list, with no task: all of them). */
export function openCount(lid, tid) {
  const o = S.cm?.[lid]?.open || {};
  return tid === undefined ? Object.values(o).reduce((a, n) => a + n, 0) : o[tid] || 0;
}

/** The comments of a list as just read: what marks the tasks. Tells the screen when that changed. */
function took(lid, list, stamp) {
  const open = {};
  for (const c of list) if (!c.parent && !c.resolved) open[c.a] = (open[c.a] || 0) + 1;
  const was = JSON.stringify(S.cm?.[lid] || { stamp: ZERO, n: 0, open: {} });
  S.cm = S.cm || {};
  S.cm[lid] = { stamp: stamp || ZERO, n: list.length, open };
  if (was !== JSON.stringify(S.cm[lid])) dispatchEvent(new CustomEvent('savtasks-remote', { detail: { comments: [lid] } }));
}

/**
 * The stamps of tasks.sync ({list id: stamp}): the comments of a list whose stamp changed are read again, by the widget on
 * screen if there is one (it shows them), otherwise only to mark the tasks.
 */
export async function syncComments(stamps) {
  for (const [lid, stamp] of Object.entries(stamps || {})) {
    if ((S.cm?.[lid]?.stamp || ZERO) === stamp) continue;
    const w = [...live].filter((x) => x.lid === lid);
    try {
      if (w.length) await Promise.all(w.map((x) => x.cm.load()));
      else if (stamp === ZERO) took(lid, [], ZERO);
      else { const r = await api('comment.list', undefined, { id: lid }); took(lid, r.comments || [], r.stamp); }
    } catch { /* the next time */ }
  }
}

/** The count on a task with open threads (its row, card, line of the table); nothing without. */
export function cmBadge(x) {
  const n = cmOn(listById(x.list)) ? openCount(x.list, x.id) : 0;
  return n ? h('span.m.cmc', { title: t(n === 1 ? 'cm_open_1' : 'cm_open_n', { n }) }, icon('message-square'), String(n)) : null;
}

/** A widget of comments on a list, kept up to date while it is on screen (el connected). */
function widget(l, o) {
  const me = { lid: l.id, cm: null };
  me.cm = comments({
    id: l.id, role: () => roleOf(listById(l.id) || l),
    here: o.here,
    // a task of the list ('' = the whole list); null: no longer there (moved away, in the trash, done long ago)
    label: (a) => { if (!a) return ''; const x = taskById(a); return x && x.list === l.id ? x.title || t('no_title') : null; },
    go: o.go,
    onChange: (list) => { took(l.id, list, me.cm?.stamp()); o.onChange?.(list); },
  });
  live.add(me);
  // gone from the screen: no longer kept
  const watch = setInterval(() => { if (!me.cm.el.isConnected) { live.delete(me); clearInterval(watch); } }, 5000);
  return me.cm;
}

/** «Comments» in the window of a task: its threads (the others of the list a press away, under «All»). open(id): another task. */
export function taskComments(x, open) {
  const l = listById(x.list);
  if (!cmOn(l)) return null;
  const cm = widget(l, { here: () => x.id, go: (a) => { if (a && a !== x.id && taskById(a)) open(a); } });
  // on this task from the start, without taking the focus into the box of a new comment (the window opens on the task)
  const ta = cm.el.querySelector('sav-textarea');
  if (ta) { const f = ta.focus; ta.focus = () => {}; cm.open(x.id); queueMicrotask(() => { ta.focus = f; }); } else cm.open(x.id);
  cm.load().catch(() => {});
  return h('section.dsec.dcm', h('sav-label', { appearance: 'plain', case: 'normal', variant: 'neutral' }, t('comments')), cm.el);
}

/** The button of the head of a list: «Comments», with how many threads are open. */
export function cmButton(l, onclick) {
  if (!cmOn(l)) return null;
  const n = openCount(l.id);
  return btn([h('span.lbl', t('comments')), n ? h('sav-badge', { slot: 'suffix', pill: true, size: 'sm', variant: 'primary' }, String(n)) : null],
    { icon: n ? 'message-square-text' : 'message-square', size: 'sm', appearance: 'outline', class: 'addb cmb', title: t('comments'), onclick });
}

/**
 * The panel of the comments of a list, on the side: all its threads, or the ones of a task chosen above them (a new
 * comment goes on it). openTask(id): the task in its window. at: the task to start on ('' = all of them).
 */
export function commentsPanel(l, openTask, at = '') {
  document.querySelector('sav-drawer.cmpanel')?.hide?.();
  let cur = at && taskById(at)?.list === l.id ? at : '';
  const drawer = h('sav-drawer.cmpanel', { label: t('cm_of', { name: l.name }), placement: 'end' });
  const head = h('div.cmpick');
  const cm = widget(l, { here: () => cur, go: (a) => { if (a && taskById(a)?.list === l.id) { cur = a; pick(); } }, onChange: () => pick() });
  // the tasks to choose from: the open ones of the list, then the others with comments
  function pick() {
    const all = S.tasks.filter((x) => x.list === l.id && (!x.done || openCount(l.id, x.id) || x.id === cur));
    all.sort((a, b) => (!!a.done - !!b.done) || openCount(l.id, b.id) - openCount(l.id, a.id) || a.position - b.position);
    const name = (x) => (x.title || t('no_title')) + (openCount(l.id, x.id) ? ` (${openCount(l.id, x.id)})` : '');
    const sel = select(t('cm_task'), [['', t('cm_no_task')], ...all.map((x) => [x.id, name(x)])], cur, (v) => { cur = v; cm.open(v); pick(); }, { size: 'sm' });
    put(head, sel, cur ? btn(t('cm_open_task'), { size: 'sm', appearance: 'ghost', icon: 'external-link', onclick: () => openTask(cur) }) : null);
  }
  pick();
  drawer.append(h('div.cmside', head, cm.el));
  document.body.append(drawer);
  drawer.addEventListener('sav-after-hide', (e) => { if (e.target === drawer) drawer.remove(); });
  cm.open(cur);
  cm.load().catch(() => {});
  customElements.whenDefined('sav-drawer').then(() => drawer.show());
  return drawer;
}
