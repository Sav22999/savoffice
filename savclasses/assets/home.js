/**
 * The classes of the account as cards (the colour of the class, its name, section and teacher; for a student the next
 * assignments, for a teacher the work waiting to be reviewed), the archived ones folded below. Also the windows to create
 * (or change) a class and to join one with its code, and the page of a link to join (#/join/<code>).
 */
import { K, btn, colorPop, confirm, copyText, dialog, drop, empty, h, icon, primary, put, tile, toast } from './ui.js';
import { moment, t } from './i18n.js';
import { S, api, loadHome } from './store.js';
import { commands, go } from './account.js';
import { frame, head } from './shell.js';

/** The colours a class may have: the chalkboard green of SavClasses first, then warm and cool ones readable with white text. */
export const CLASS_COLORS = ['#2f7a4c', '#7d5536', '#a0522d', '#b3261e', '#c2410c', '#a16207', '#4d7c0f', '#0f6e56', '#0e7490', '#1d4e89', '#4338ca', '#7e22ce', '#a1328c', '#475569'];

function card(c) {
  const open = () => go('#/c/' + c.cid);
  const sub = [c.section, c.subject].filter(Boolean).join(' · ');
  const info = c.role === 'student'
    ? (c.next?.length ? h('ul.cnext', c.next.map((x) => h('li', h('a', { href: '#/w/' + x.pid, onclick: (e) => e.stopPropagation() }, x.title), x.due ? h('small', moment(x.due)) : null))) : h('p.muted.small', t('nothing_due')))
    : h('p.small', c.toReview ? h('sav-badge', { variant: 'warning', appearance: 'soft', pill: true }, t(c.toReview === 1 ? 'to_review_1' : 'to_review_n', { n: c.toReview })) : h('span.muted', t('all_reviewed')));
  return tile(c.name, open, { class: 'ccard' + (c.archived ? ' arch' : ''), style: `--c:${c.color}`, 'data-cid': c.cid },
    h('div.cban', h('b.cn', c.name), sub ? h('small', sub) : null, h('small.cown', c.role === 'teacher' ? t(c.mine ? 'you_teach' : 'co_teacher') : c.owner)),
    h('div.cbody', info),
    h('div.cfoot', h('span.muted.small', icon('users'), ' ', t(c.students === 1 ? 'students_1' : 'students_n', { n: c.students })), h('span.spacer'),
      h('sav-tooltip', { content: t('nav_work'), delay: 350 }, h('sav-button', { icon: 'clipboard-list', label: t('nav_work'), appearance: 'ghost', size: 'sm', square: true, onclick: (e) => { e.stopPropagation(); go('#/c/' + c.cid + '/work'); } })),
      more(c)));
}

/** The ⋮ of a card, as on the cards of SavDocuments: its menu (also its right click and long press, SavOffice.context). */
function more(c) {
  const d = drop(h('sav-button', { icon: 'more-vertical', label: t('more'), appearance: 'ghost', variant: 'neutral', size: 'sm', square: true }), () => cardMenu(c), { placement: 'bottom-end', label: c.name });
  // the card opens the class: not a press on its menu
  for (const ev of ['click', 'keydown']) d.addEventListener(ev, (e) => e.stopPropagation());
  return d;
}

/**
 * What can be done with a class from its card, the same as in the class (its bar and its menu): open it or one of its
 * sections, the code and the invite link (teachers), edit it, its .savcla file, archive or restore it (the owner), leave it.
 */
function cardMenu(c) {
  const teacher = c.role === 'teacher', ro = !!c.archived, cid = c.cid;
  const to = (k) => () => go('#/c/' + cid + (k ? '/' + k : ''));
  const reload = () => dispatchEvent(new HashChangeEvent('hashchange'));
  const joinUrl = (code) => new URL('#/join/' + code, location.href.split('#')[0]).href;
  const invite = teacher && !ro && c.joining && c.code;
  return [
    ['folder-open', t('open'), to('')],
    ['clipboard-list', t('nav_work'), to('work')],
    ['users', t('nav_people'), to('people')],
    teacher ? ['table', t('nav_grades'), to('grades')] : null,
    '-',
    invite ? ['copy', t('copy_code'), () => copyText(c.code)] : null,
    invite ? ['link', t('copy_link'), () => copyText(joinUrl(c.code), t('link_copied'))] : null,
    teacher && !ro ? ['pencil', t('edit_class'), () => classDialog(c)] : null,
    teacher ? ['download', t('cla_save'), () => import('./files.js').then((m) => m.saveSavcla(cid))] : null,
    '-',
    c.mine ? [ro ? 'archive-restore' : 'archive', t(ro ? 'unarchive' : 'archive'), async () => { if (!ro && !(await confirm(t('archive_q'), t('archive_t'), t('archive'), false))) return; await api('cls.archive', { cid, on: !ro }); reload(); }] : null,
    // the owner leaves from the class itself, where it sees whether another teacher stays
    c.mine ? null : ['log-out', t('leave_class'), async () => { if (!(await confirm(t('leave_q'), t('leave_t'), t('leave_class')))) return; await api('cls.leave', { cid }); reload(); }, { danger: true }],
    c.mine ? '-' : null,
    c.mine ? ['trash-2', t('delete_class'), () => import('./klass.js').then((m) => m.deleteClass(c)), { danger: true }] : null,
  ].filter(Boolean).filter((x, k, a) => !(x === '-' && (!a[k - 1] || a[k - 1] === '-' || k === a.length - 1)));
}

export async function homeScreen(root) {
  await loadHome().catch(() => {});
  const live = S.classes.filter((c) => !c.archived), old = S.classes.filter((c) => c.archived);
  const actions = h('div.prow', S.canCreate ? primary(t('create_class'), { icon: 'plus', onclick: () => classDialog() }) : null, btn(t('join_class'), { icon: 'log-in', onclick: () => joinDialog() }));
  const body = !S.classes.length
    ? h('div.first', empty('school', t(S.canCreate ? 'first_teacher' : 'first_student'), t(S.canCreate ? 'first_teacher_t' : 'first_student_t'), actions), S.canCreate ? null : h('p.muted.small.center', t('exp_create_t')))
    : [h('div.cgrid', live.map(card)), old.length ? h('sav-details.pfold.archf', { summary: t('archived_n', { n: old.length }), appearance: 'plain' }, h('div.cgrid', old.map(card))) : null];
  frame(root, 'classes', head(t('nav_classes'), S.classes.length ? actions : null), body);
  // the search in the bar, as in SavDocuments and SavTasks: the classes by name, section, subject and teacher
  let q = null;
  if (S.classes.length) {
    q = h('sav-input', { type: 'search', placeholder: t('search_classes'), 'aria-label': t('search_classes'), clearable: true, pill: true }, icon('search', { slot: 'prefix' }));
    const filter = () => { const v = String(q.value || '').trim().toLowerCase(); for (const el of root.querySelectorAll('.ccard')) { const c = S.classes.find((x) => x.cid === el.dataset.cid); el.hidden = !!v && !(c && [c.name, c.section, c.subject, c.owner].join(' ').toLowerCase().includes(v)); } };
    q.addEventListener('input', filter);
    q.addEventListener('sav-clear', () => { q.value = ''; filter(); });
    root.querySelector('.htop .brand')?.after(h('div.hsearch', q));
  }
  // the search of actions (⌘J): create or join a class, a .savcla file, the search of the classes, the archived ones
  // (those not archived are already among the pages of the app)
  commands([t('nav_classes'), [
    S.canCreate ? ['school', t('create_class'), () => classDialog()] : null,
    ['log-in', t('join_class'), () => joinDialog(), K('Alt+J')],
    S.canCreate ? ['folder-open', t('cla_open_file'), () => import('./files.js').then((m) => m.openFileDialog())] : null,
    q ? ['search', t('search_classes'), () => q.focus?.()] : null,
    ...old.map((c) => ['archive', c.name, '#/c/' + c.cid, null, t('archived')]),
  ]]);
  document.title = t('nav_classes') + ' – SavClasses';
}

/** Create a class, or change one (c given: its teachers). */
export function classDialog(c = null) {
  let color = c?.color || CLASS_COLORS[Math.floor(Math.random() * CLASS_COLORS.length)];
  const f = (k, label, ph, max = 80) => h('sav-input', { label, placeholder: ph, value: c?.[k] || '', maxlength: max });
  const name = f('name', t('class_name'), t('class_name_ph'), 120), section = f('section', t('section'), t('section_ph')), subject = f('subject', t('subject'), t('subject_ph')), room = f('room', t('room'), t('room_ph'));
  const descr = h('sav-textarea', { label: t('descr'), value: c?.descr || '', rows: 3, resize: 'auto', maxlength: 4000 });
  const col = colorPop(t('color'), color, (v) => { if (v) color = v; }, { list: CLASS_COLORS });
  dialog({ title: t(c ? 'edit_class' : 'create_class'), width: '32rem',
    body: h('div.form', name, h('div.grid2', section, subject), h('div.grid2', room, h('div.cf', h('span.flabel', t('color')), col)), descr, c ? null : h('p.muted.small', t('create_note'))),
    actions: [{ label: t('cancel') }, { label: t(c ? 'save' : 'create'), primary: true, run: async () => {
      const data = { name: name.value, section: section.value, subject: subject.value, room: room.value, descr: descr.value, color };
      if (c) { await api('cls.update', { cid: c.cid, ...data }); await loadHome(); toast(t('saved'), 'success'); dispatchEvent(new HashChangeEvent('hashchange')); return; }
      const r = await api('cls.create', data);
      await loadHome();
      go('#/c/' + r.cid + '/people');
      toast(t('class_made'), 'success');
    } }] });
  requestAnimationFrame(() => name.focus?.());
}

async function join(code) {
  const r = await api('cls.join', { code });
  await loadHome();
  go('#/c/' + r.cid);
  toast(t(r.already ? 'already_in' : r.role === 'teacher' ? 'joined_teacher' : 'joined'), 'success');
}

/** Join a class with the code the teacher gave. */
export function joinDialog() {
  const code = h('sav-input.mono', { label: t('class_code'), placeholder: 'abc7xyz', maxlength: 12, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', help: t('class_code_t') });
  dialog({ title: t('join_class'), width: '26rem', body: h('div.form', h('p.muted', t('join_t', { name: S.user.name, email: S.user.email })), code),
    actions: [{ label: t('cancel') }, { label: t('join'), primary: true, run: async () => { if (!code.value.trim()) return false; await join(code.value.trim()); } }] });
  requestAnimationFrame(() => code.focus?.());
}

/** #/join/<code>: the link a teacher shares; one press to join. */
export async function joinScreen(root, code) {
  frame(root, 'classes', h('div.wait', h('sav-card.auth', h('div.stack', empty('log-in', t('join_class'), t('join_link_t', { code, email: S.user.email }), h('div.prow.center', primary(t('join'), { icon: 'log-in', onclick: () => join(code) }), btn(t('cancel'), { href: '#/' })))))));
}
