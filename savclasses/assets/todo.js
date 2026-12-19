/**
 * The work across every class (#/todo): for a student what is still to do (with or without a due date), what is missing
 * (the due moment passed) and what is done (handed in or returned); for a teacher the assignments with work waiting to be
 * reviewed. Archived classes are left out.
 */
import { btn, empty, h, put, segmented } from './ui.js';
import { moment, t } from './i18n.js';
import { api } from './store.js';

import { frame, head, kindIcon } from './shell.js';
import { stateBadge } from './klass.js';

let tab = 'todo';

export async function todoScreen(root) {
  const r = await api('cls.todo');
  const learn = r.items.filter((x) => x.role === 'student'), teach = r.items.filter((x) => x.role === 'teacher');
  const main = frame(root, 'todo');
  const row = (x, right) => h('a.trow', { href: '#/w/' + x.pid, style: `--c:${x.color}` }, h('span.pic.work', kindIcon('work', x.wtype)), h('span.ptx', h('b', x.title), h('small.muted', h('span.tcls', x.class), ' · ', x.due ? t('due_on', { when: moment(x.due) }) : t('no_due'))), right);
  const groups = (list) => {
    // by when: this week, next week, later, without a due date
    const now = Date.now(), week = 7 * 86400000, out = [['soon', []], ['next', []], ['later', []], ['nodue', []], ['past', []]];
    for (const x of list) { const d = x.due ? Date.parse(x.due) : null; out[d === null ? 3 : d < now ? 4 : d < now + week ? 0 : d < now + 2 * week ? 1 : 2][1].push(x); }
    return out.filter(([, l]) => l.length).map(([k, l]) => h('sav-card.tpanel', h('div.bhead', h('h2', t('when_' + k)), h('sav-badge', { variant: 'neutral', appearance: 'soft', pill: true }, String(l.length))), l.map((x) => row(x, stateBadge(x, x.points)))));
  };
  const paint = () => {
    // closed without handing it in: missing, as one past its due moment
    const gone = (x) => x.late || x.postState === 'closed';
    const sets = { todo: learn.filter((x) => x.state === 'draft' && !gone(x)), missing: learn.filter((x) => x.state === 'draft' && gone(x)), done: learn.filter((x) => x.state !== 'draft') };
    const studentPart = learn.length ? [segmented(t('nav_todo'), tab, [['todo', '=' + t('tab_todo', { n: sets.todo.length }), t('tab_todo', { n: sets.todo.length })], ['missing', '=' + t('tab_missing', { n: sets.missing.length }), t('tab_missing', { n: sets.missing.length })], ['done', '=' + t('tab_done', { n: sets.done.length }), t('tab_done', { n: sets.done.length })]], (v) => { tab = v; paint(); }, { class: 'ttabs' }),
      sets[tab].length ? groups(sets[tab]) : empty(tab === 'done' ? 'inbox' : 'party-popper', t('none_' + tab), '')] : null;
    const waiting = teach.filter((x) => x.handed > 0);
    const teacherPart = teach.length ? h('sav-card.tpanel', h('div.bhead', h('h2', t('to_review')), h('sav-badge', { variant: 'neutral', appearance: 'soft', pill: true }, String(waiting.length))), waiting.length ? waiting.map((x) => row(x, h('sav-badge', { variant: 'warning', appearance: 'soft', pill: true }, t(x.handed === 1 ? 'to_review_1' : 'to_review_n', { n: x.handed })))) : h('p.muted', t('all_reviewed'))) : null;
    // the same list in SavTasks (its section «From SavClasses»), next to one's own tasks
    const inTasks = learn.length || teach.length ? btn(t('todo_in_tasks'), { icon: 'list-checks', size: 'sm', appearance: 'outline', href: new URL('../savtasks/#/classes', location.href).href }) : null;
    put(main, head(t('nav_todo'), inTasks), teacherPart, studentPart, !learn.length && !teach.length ? empty('list-checks', t('todo_empty'), t('todo_empty_t')) : null);
  };
  paint();
  document.title = t('nav_todo') + ' – SavClasses';
  return null;
}
