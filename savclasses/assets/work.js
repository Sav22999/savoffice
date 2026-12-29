/**
 * An assignment (#/w/<pid>[/<student id>]), in the space of its class (space.js): marked in the classwork on the left.
 *   A student: the instructions on the left; on the right "Your work": files, links and a text, handed in with one
 *   button (and taken back while it is not graded), then the grade and the comment once the teacher returns it; under it
 *   the private comments with the teachers.
 *   A teacher: the instructions, and the work of every student (to do, handed in, returned, missing): one chosen opens
 *   on the right with what they handed in, the grade, a comment, Save and Return, and the private comments with them.
 *   An assignment opens and closes by its times (set in its window) or by hand (Open now, Close now, Back to its times):
 *   closed, the work of the students no longer changes; the files given as a copy are each student's own copy, made the
 *   first time they open the assignment, and open in their app of SavOffice.
 */
import { btn, confirm, dropBtn, empty, fail, h, icon, primary, put, toast } from './ui.js';
import { moment, t, when } from './i18n.js';
import { S, api } from './store.js';
import { commands, go } from './account.js';
import { kindIcon, who } from './shell.js';
import { attList, attachBox, comments, meta, postDialog, report, stateItems, suspension } from './post.js';
import { keep, live, redraw } from './live.js';

import { classSpace, fmtNum, plainItems, stateBadge } from './klass.js';

let listNext = false; // the grader left by its way back: the list of the students' work in view

export async function workScreen(root, pid, sid) {
  const r = await api('cls.work', null, { pid });
  const c = r.class, p = r.post, teacher = c.role === 'teacher', ro = !!c.archived;
  const k = await api('cls.get', null, { cid: c.cid }); // the class around it: the classwork on the left, the bar
  // drawn again where it was, after a change of one's own as after one of others (live.js)
  const reload = redraw;
  // the menu of the assignment (teachers: edit, open or close, hide, delete; everybody but its author: Report), also in
  // the search of actions (⌘J)
  const mineP = p.byId === S.user?.id;
  const workItems = [
    ...(teacher && !ro ? [['pencil', t('edit'), () => postDialog(c, 'work', p, k.topics || [], reload)], ...stateItems(p, reload),
      [p.hidden ? 'eye' : 'eye-off', t(p.hidden ? 'show_students' : 'hide_students'), async () => { await api('cls.hide', { pid, on: !p.hidden }); toast(t(p.hidden ? 'shown_done' : 'hidden_done'), 'success'); reload(); }]] : []),
    !mineP ? ['flag', t('report'), () => report({ kind: 'post', pid }, p.title)] : null,
    ...(teacher && !ro ? ['-', ['trash', t('delete'), async () => { if (!(await confirm(t('del_post_q'), t('del_work_t'), t('delete')))) return; await api('cls.post.delete', { pid }); go('#/c/' + c.cid + '/work'); }, { danger: true }]] : []),
  ].filter(Boolean);
  const info = h('div.winfo',
    h('div.whead', h('span.pic.work', kindIcon('work', p.wtype)), h('div.ptx', h('h1', p.title), meta(p)), h('span.spacer'),
      workItems.length ? dropBtn('more-vertical', t('more'), workItems, { placement: 'bottom-end', caret: false }) : null),
    suspension(p.suspended, 'suspended_post'),
    p.hidden ? h('sav-alert.wnote', { variant: 'neutral' }, icon('eye-off', { slot: 'icon' }), t('hidden_by_teacher')) : null,
    // for a teacher: the assignment not shown to the students yet, or closed
    teacher && p.state === 'scheduled' ? h('sav-alert.wnote', { variant: 'warning' }, t('scheduled_note', { when: p.opens ? moment(p.opens) : '—' })) : null,
    p.state === 'closed' ? h('sav-alert.wnote', { variant: 'neutral' }, t(teacher ? (p.afterClose === 'hidden' ? 'closed_note_hidden' : 'closed_note_t') : 'closed_note_s')) : null,
    p.body ? h('div.pbody', p.body) : null, attList(p.files, p.links),
    h('h3.csub', icon('users'), ' ', t('class_comments')), comments(pid, p.comments, { readOnly: ro }));

  let side;
  if (!teacher) side = mine(r, ro, reload);
  else side = review(r, sid, ro);
  const { sp, commandGroups, here } = classSpace(root, k, { view: null, current: pid, up: sid ? '#/w/' + pid : `#/c/${c.cid}/work` });
  // the way back to the class's Classwork, above the page as «My groups» above a group in SavSplits (also on phones)
  const back = h('div.backl', btn(t('nav_work'), { icon: 'arrow-left', appearance: 'ghost', size: 'sm', onclick: () => go('#/c/' + c.cid + '/work') }));
  put(sp.center, back, h('div.wgrid', { class: teacher ? 'teach' : '' }, info, side));
  document.title = p.title + ' – SavClasses';
  // a student chosen: their work in view (on narrow screens it is below the list)
  if (sid) requestAnimationFrame(() => document.querySelector('.grader')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
  else if (listNext) { listNext = false; requestAnimationFrame(() => document.querySelector('.slist')?.closest('.wcard')?.scrollIntoView({ block: 'nearest' })); }
  else if (!teacher) requestAnimationFrame(() => { const d = sp.frame.querySelector('.desk'); if (d) d.scrollTop = 0; });
  // the search of actions (⌘J): the assignment (teachers), then what the class can do
  commands(teacher && !ro ? [p.title, plainItems(workItems)] : null, ...commandGroups());
  keep(sp);
  // live: the work handed in, the grades and the comments appear by themselves; the teachers see who else is on it
  return live(c.cid, k.class.rev, { onHere: here });
}

/** "Your work", for a student. */
function mine(r, ro, reload) {
  const p = r.post, m = r.mine, c = r.class;
  const closed = p.state !== 'open';
  const locked = m.state === 'handed_in' || ro || closed;
  const text = h('sav-textarea.wtext', { label: t('your_text'), value: m.text || '', rows: 3, resize: 'auto', maxlength: 60000, placeholder: t('your_text_ph'), readonly: locked || null });
  const att = locked ? null : attachBox(c.cid, m.files, m.links, c);
  const send = (op) => async () => {
    if (att?.busy()) throw Object.assign(new Error(), { code: 'uploading' });
    if (op === 'hand' && !String(text.value || '').trim() && !att.files().length && !att.links().length && !(await confirm(t('hand_empty_q'), t('hand_empty_t'), t('hand_in'), false))) return;
    await api('cls.submit', { pid: p.pid, op, text: text.value, links: att ? att.links() : m.links, files: att ? att.files() : m.files.map((f) => f.fid) });
    toast(t(op === 'hand' ? 'handed_toast' : op === 'unhand' ? 'unhanded_toast' : 'saved'), 'success');
    reload();
  };
  const status = m.state === 'returned' ? t('returned_on', { when: when(m.returned) }) : m.state === 'handed_in' ? t('handed_on', { when: when(m.handed) }) + (m.late ? ' · ' + t('late') : '') : m.late ? t('state_missing') : p.due ? t('due_on', { when: moment(p.due) }) : t('no_due');
  const grade = m.state === 'returned' && (m.grade !== null || m.feedback) ? h('div.wgrade', m.grade !== null ? h('div.gbig', h('b', fmtNum(m.grade)), p.points ? h('span', '/' + p.points) : null) : null, m.feedback ? h('div', h('small.muted', t('feedback')), h('p.pbody', m.feedback)) : null) : null;
  const buttons = ro || closed ? null : m.state === 'handed_in'
    ? btn(t('unhand'), { block: true, onclick: send('unhand') })
    : h('div.stack', primary(m.state === 'returned' ? t('hand_again') : t('hand_in'), { block: true, icon: 'send', onclick: send('hand') }), btn(t('save_draft'), { block: true, appearance: 'ghost', onclick: send('save') }));
  return h('aside.wside',
    h('sav-card.wcard', h('div.prow', h('h2', t('your_work')), h('span.spacer'), stateBadge(m, p.points)), h('p.muted.small', status), suspension(m.suspended, 'suspended_work'), grade,
      closed ? h('p.small.wclosed', icon('lock'), ' ', t('work_closed')) : null,
      r.copyMissing ? h('sav-alert', { variant: 'warning' }, t('copy_missing', { n: r.copyMissing })) : null,
      m.files.some((f) => f.isCopy) && !locked ? h('p.muted.small', icon('copy'), ' ', t('copy_yours_t')) : null,
      locked ? attList(m.files, m.links) || (m.text ? null : h('p.muted.small', t('nothing_attached'))) : att.el, locked && !m.text ? null : text, buttons),
    h('sav-card.wcard', h('h3', icon('lock'), ' ', t('private_comments')), h('p.muted.small', t('private_t')), comments(p.pid, m.talk, { private: true, readOnly: ro })));
}

/** The work of every student, for a teacher; one chosen opens to be graded. */
function review(r, sid, ro) {
  const p = r.post, rows = r.work;
  // the numbers of the work as sav-stat, as the results of SavForms and the stats of SavTasks
  const count = (k, ic) => h('sav-stat', { label: t(k[0]).replace(/^./, (c) => c.toUpperCase()), value: String(k[1]), icon: ic });
  const counts = h('div.wstats', count(['handed_short', r.counts.handed + r.counts.returned], 'file-check'), count(['assigned_short', Math.max(0, r.counts.students - r.counts.handed - r.counts.returned)], 'inbox'), count(['returned_short', r.counts.returned], 'undo-2'));
  // an email now to who has not handed in yet (at most every 6 hours; the day before the due moment it leaves by itself)
  const missing = rows.filter((x) => x.state === 'draft').length;
  const remind = !ro && missing ? btn(t('remind_late', { n: missing }), { icon: 'bell', size: 'sm', appearance: 'outline', class: 'wremind', onclick: async () => {
    if (!(await confirm(t('remind_q'), t('remind_t', { n: missing }), t('remind_send'), false))) return;
    try { const r2 = await api('cls.remind', { pid: p.pid }); toast(t('remind_done', { n: r2.sent }), 'success'); } catch (e) { fail(e); }
  } }) : null;
  if (!rows.length) return h('aside.wside', h('sav-card.wcard', empty('users', t('no_students'), t('no_students_t'))));
  const order = { handed_in: 0, draft: 1, returned: 2 };
  const sorted = rows.slice().sort((a, b) => (order[a.state] - order[b.state]) || a.student.name.localeCompare(b.student.name));
  const sel = sorted.find((x) => x.student.id === sid) || null;
  const list = h('div.slist', sorted.map((x) => h('a.srow', { href: `#/w/${p.pid}/${x.student.id}`, class: x === sel ? 'on' : '' }, who(x.student, 30), h('span.ptx', h('b', x.student.name), h('small.muted', x.handed ? when(x.handed) : '')), stateBadge(x, p.points), x.grade !== null && x.state !== 'returned' ? h('small.muted', fmtNum(x.grade) + '*') : null)));
  return h('aside.wside', h('sav-card.wcard', h('h2', t('student_work')), counts, remind, list), sel ? grader(p, sel, ro) : h('p.muted.small.center', t('pick_student')));
}

/**
 * The answers of the student to the forms of SavForms attached (a quiz: its score), and «Use as the grade», which puts the
 * score in the grade (on the points of the assignment when it has them).
 */
function quizBox(p, x, grade, ro) {
  if (!x.quiz?.length) return null;
  const row = (q) => {
    const has = q.score !== null && q.max;
    const v = has ? (p.points ? Math.round((q.score / q.max) * p.points * 2) / 2 : q.score) : null;
    return h('div.wquiz', icon('clipboard-list'), h('span.ptx', h('b', q.title || t('form')), h('small.muted', (has ? t('quiz_score', { s: fmtNum(q.score), m: fmtNum(q.max) }) : t('quiz_answered')) + (q.at ? ' · ' + when(q.at) : ''))),
      has && !ro ? btn(t('quiz_use'), { size: 'sm', onclick: () => { grade.value = v; grade.focus?.(); toast(t('quiz_used', { v: fmtNum(v) }), 'neutral'); } }) : null);
  };
  return h('div.wquizzes', x.quiz.map(row));
}

function grader(p, x, ro) {
  let version = x.version || null; // the grade as it was read (cls_conflict when another teacher changed it meanwhile)
  const grade = h('sav-number-input', { label: p.points ? t('grade_of', { n: p.points }) : t('grade'), value: x.grade ?? '', min: 0, max: p.points || 100000, step: 0.5, size: 'md', limits: 'never' });
  grade.addEventListener('keydown', (e) => e.stopPropagation());
  const feedback = h('sav-textarea', { label: t('feedback'), value: x.feedback || '', rows: 3, resize: 'auto', maxlength: 8000, placeholder: t('feedback_ph') });
  const save = (ret) => async () => {
    const g = String(grade.value ?? '').trim();
    const send = () => api('cls.grade', { pid: p.pid, student: x.student.id, version, grade: g === '' ? null : +g.replace(',', '.'), feedback: feedback.value, ret });
    try { await send(); } catch (e) {
      if (e.code !== 'cls_conflict') throw e;
      // another teacher graded it meanwhile: keep these over theirs, or look at theirs first (the page drawn again)
      if (!(await confirm(t('conflict_grade_q'), t('conflict_grade_t'), t('keep_mine'), false))) { redraw(); return; }
      version = e.data?.version;
      await send();
    }
    toast(t(ret ? 'returned_toast' : 'grade_saved'), 'success');
    redraw();
  };
  // back to the list of the students' work (above it in the same column: the student chosen is let go, the list in view)
  const toList = () => { listNext = true; history.replaceState(null, '', '#/w/' + p.pid); dispatchEvent(new HashChangeEvent('hashchange')); };
  return h('sav-card.wcard.grader',
    h('div.backl', btn(t('student_work'), { icon: 'arrow-left', appearance: 'ghost', size: 'sm', onclick: toList })),
    h('div.prow', who(x.student, 36), h('div.ptx', h('b', x.student.name), h('small.muted', x.student.email)), h('span.spacer'), stateBadge(x, p.points)),
    h('p.muted.small', x.handed ? t('handed_on', { when: when(x.handed) }) + (x.late ? ' · ' + t('late') : '') : x.late ? t('state_missing') : t('not_handed')),
    // suspended by the administrators: what it holds is not shown; otherwise it can be reported (once handed in)
    x.suspended ? h('sav-alert.susp', { variant: 'danger' }, icon('ban', { slot: 'icon' }), t('suspended_work_t')) : null,
    attList(x.files, x.links, { teacher: true }), x.text ? h('div.pbody.stext', x.text) : null, quizBox(p, x, grade, ro), !x.suspended && !x.files.length && !x.links.length && !x.text ? h('p.muted.small', t('nothing_attached')) : null,
    !x.suspended && x.state !== 'draft' ? h('div.prow', h('span.spacer'), btn(t('report_work'), { icon: 'flag', size: 'sm', appearance: 'ghost', onclick: () => report({ kind: 'work', pid: p.pid, student: x.student.id }, `${p.title} – ${x.student.name}`) })) : null,
    ro ? null : h('div.form.gform', grade, feedback, h('div.prow.wrap', primary(t(x.state === 'returned' ? 'return_again' : 'return'), { icon: 'send', onclick: save(true) }), btn(t('save_grade'), { onclick: save(false) }))),
    x.state !== 'returned' && !ro ? h('p.muted.small', t('return_t')) : null,
    h('h3.csub', icon('lock'), ' ', t('private_with', { name: x.student.name })), comments(p.pid, x.talk, { private: true, student: x.student.id, readOnly: ro }));
}
