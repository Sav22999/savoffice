/**
 * A class (#/c/<cid>[/work|/people|/grades]), in the space of a class (space.js: laid out as the editors of SavOffice):
 * the bar with its name and actions (Create, Invite, the .savcla file, its menu), the classwork on the left, and four
 * sections in the rail on the right, as in the classrooms people know:
 *   Stream    the announcements (and a line for every assignment or material) with their comments; the teachers write
 *   Classwork the assignments and materials by topic; for a student the state of each assignment
 *   People    the teachers (as many as needed) and the students; the teachers invite (a code and a link for each, or an
 *             email) and manage; the owner also changes the other teachers and can hand the class on
 *   Grades    the register (teachers only): every student against every assignment, and a CSV
 */
import { btn, confirm, copyText, dialog, drop, dropBtn, empty, fail, h, icon, iconBtn, mobile, primary, put, toast } from './ui.js';
import { locale, moment, t, when } from './i18n.js';
import { S, api, download, loadHome, size } from './store.js';
import { commands, go, prefs, setPrefs } from './account.js';
import { WORK_TYPES, WTYPE_ICON, head, kindIcon, who } from './shell.js';
import { space } from './space.js';
import { attList, comments, meta, postDialog, report, stateItems, suspension, workState } from './post.js';
import { classDialog, markOpened } from './home.js';
import { keep, live, redraw } from './live.js';
import { confirmRemove, shareLevels } from '../../assets/savoffice/levels.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';

const STATE = { draft: ['state_todo', 'neutral'], handed_in: ['state_handed', 'success'], returned: ['state_returned', 'primary'] };
/** The state of a student's work as a badge: to do, missing (late), handed in, returned (with the grade). */
/** When the students saw a post appear: when it opened, if it opened after it was written. */
const shownAt = (p) => (p.opens && Date.parse(p.opens) > Date.parse(p.created) && Date.parse(p.opens) <= Date.now() ? p.opens : p.created);

export function stateBadge(m, points) {
  if (!m) return null;
  if (m.state === 'returned' && m.grade !== null && m.grade !== undefined) return h('sav-badge', { variant: 'primary', appearance: 'soft', pill: true }, points ? `${fmtNum(m.grade)}/${points}` : fmtNum(m.grade));
  if (m.state === 'draft' && m.late) return h('sav-badge', { variant: 'danger', appearance: 'soft', pill: true }, t('state_missing'));
  const [k, v] = STATE[m.state] || STATE.draft;
  return h('sav-badge', { variant: v, appearance: 'soft', pill: true }, t(k) + (m.late && m.state !== 'draft' ? ' · ' + t('late') : ''));
}
export const fmtNum = (n) => (n === null || n === undefined ? '' : Number(n).toLocaleString(locale(), { maximumFractionDigits: 2 }));

export async function classScreen(root, cid, tab) {
  const r = await api('cls.get', null, { cid });
  const c = r.class, teacher = c.role === 'teacher', ro = !!c.archived;
  if (!S.keep) markOpened(cid); // for Recent and the order «Last opened» of the home (not again at each live update)
  // drawn again where it was (the same section, place and panel), after a change of one's own as after one of others
  const reload = redraw;
  // the space of the class: its bar, the classwork on the left, the rail of the sections (a section chosen is shown here)
  const { sp, write, inviteDialog, joinUrl, teachers, students, commandGroups, createBtn, here, memberItems, windowOf } = classSpace(root, r, { view: ['stream', 'work', 'people', 'grades'].includes(tab) ? tab : 'stream',
    onView: (k) => { history.replaceState(null, '', `#/c/${cid}` + (k === 'stream' ? '' : '/' + k)); show(k); } });

  // ---------------------------------------------------------------- stream
  const works = r.posts.filter((p) => p.kind === 'work');
  const postCard = (p) => {
    const actions = postMenu(p, { teacher, ro, write, reload, pin: true });
    const tags = [p.hidden ? h('sav-badge.hidtag', { variant: 'neutral', appearance: 'soft', pill: true, title: t('hidden_by_teacher') }, icon('eye-off'), ' ', t('hidden_students')) : null,
      p.suspended ? h('sav-badge', { variant: 'danger', appearance: 'soft', pill: true }, icon('ban'), ' ', t('suspended_badge')) : null];
    if (p.kind !== 'post') {
      // an assignment or a material: one line in the stream, the whole of it on its own page (or in Classwork)
      const to = p.kind === 'work' ? '#/w/' + p.pid : `#/c/${cid}/work`;
      return h('sav-card.pline', { class: p.hidden ? 'ishidden' : '' }, h('a.plink', { href: to }, h('span.pic', { class: p.kind }, kindIcon(p.kind, p.wtype)), h('span.ptx', h('b', p.kind === 'work' && p.wtype && p.wtype !== 'assignment' ? t('posted_wt', { who: p.by || t('teacher'), type: t('wt_' + p.wtype), title: p.title }) : t(p.kind === 'work' ? 'posted_work' : 'posted_mat', { who: p.by || t('teacher'), title: p.title })), h('span.prow.wrap.pwhen', h('small.muted', when(shownAt(p))), p.kind === 'work' ? workState(p) : null, tags))), !teacher && p.kind === 'work' ? stateBadge(p.mine, p.points) : null, actions);
    }
    return h('sav-card.pcard', { class: [p.pinned ? 'pinned' : '', p.hidden ? 'ishidden' : ''].join(' ') },
      h('div.phead', who({ name: p.by || t('teacher') }, 36), h('div.ptx', h('b', p.by || t('teacher')), h('small.muted', when(p.created), p.pinned ? [' · ', icon('pin'), ' ', t('pinned')] : null)), tags, h('span.spacer'), actions),
      suspension(p.suspended, 'suspended_post'), p.body ? h('div.pbody', p.body) : null, attList(p.files, p.links), comments(p.pid, p.comments, { readOnly: ro }));
  };
  const composer = teacher && !ro ? h('sav-card.compose', { interactive: true, role: 'button', tabindex: 0, onclick: () => write('post'), onkeydown: (e) => { if (e.key === 'Enter') write('post'); } }, who(S.user, 36), h('span.muted', t('ann_prompt'))) : null;
  const streamPosts = r.posts.slice().sort((a, b) => (b.pinned - a.pinned) || Date.parse(shownAt(b)) - Date.parse(shownAt(a)));
  const stream = h('div.stream', h('div.sfeed', composer, streamPosts.length ? streamPosts.map(postCard) : empty('megaphone', t(teacher ? 'stream_empty_t' : 'stream_empty_s'), t(teacher ? 'stream_empty_tt' : 'stream_empty_st'))));

  // ---------------------------------------------------------------- classwork
  const items = r.posts.filter((p) => p.kind !== 'post');
  const byTopic = new Map();
  for (const p of items.slice().sort((a, b) => Date.parse(b.created) - Date.parse(a.created))) { const k = p.topic || ''; if (!byTopic.has(k)) byTopic.set(k, []); byTopic.get(k).push(p); }
  const topicKeys = [...byTopic.keys()].sort((a, b) => (a === '') - (b === '') || a.localeCompare(b));
  const workRow = (p) => {
    const counts = teacher && p.kind === 'work' && p.counts ? h('div.wcounts', h('span', h('b', String(p.counts.handed + p.counts.returned)), h('small', t('handed_short'))), h('span', h('b', String(Math.max(0, p.counts.students - p.counts.handed - p.counts.returned))), h('small', t('assigned_short')))) : null;
    const open = p.kind === 'work' ? () => go('#/w/' + p.pid) : () => material(p);
    return h('div.wrow', h('button.wmain', { type: 'button', onclick: open }, h('span.pic', { class: p.kind }, kindIcon(p.kind, p.wtype)), h('span.ptx', h('b', p.title), h('small.muted', p.kind === 'work' ? (p.due ? t('due_on', { when: moment(p.due) }) : t('no_due')) : t('posted_on', { when: when(p.created) })))),
      workState(p), counts, !teacher && p.kind === 'work' ? stateBadge(p.mine, p.points) : null,
      p.hidden ? h('sav-badge.hidtag', { variant: 'neutral', appearance: 'soft', pill: true, title: t('hidden_by_teacher') }, icon('eye-off')) : null,
      postMenu(p, { teacher, ro, write, reload }));
  };
  const material = (p) => {
    const d = h('sav-dialog', { label: p.title, style: '--width:min(40rem, calc(100vw - 2rem))', 'sheet-on-mobile': true }, meta(p), p.body ? h('div.pbody', p.body) : null, attList(p.files, p.links), h('h3.csub', t('class_comments')), comments(p.pid, p.comments, { open: true, readOnly: ro }));
    d.addEventListener('sav-after-hide', (e) => { if (e.target === d) d.remove(); });
    document.body.append(d);
    customElements.whenDefined('sav-dialog').then(() => d.show());
  };
  const classwork = h('div.cwork',
    items.length ? topicKeys.map((k) => h('sav-card.tpanel', h('div.bhead', h('h2', k || t('no_topic')), h('sav-badge', { variant: 'neutral', appearance: 'soft', pill: true }, String(byTopic.get(k).length))), byTopic.get(k).map(workRow))) : empty('clipboard-list', t(teacher ? 'work_empty_t' : 'work_empty_s'), t(teacher ? 'work_empty_tt' : 'work_empty_st')));

  // ---------------------------------------------------------------- people
  const act = (label, ic, run, opt) => [ic, label, async () => { try { await run(); } catch (e) { fail(e); } }, opt];
  const member = (p, op) => api('cls.member', { cid, user: p.id, op }).then(reload);
  const LV = shareLevels({});
  // a student: any teacher makes them teacher or takes them out; another teacher: only the owner (never the owner itself)
  const menuOf = (p) => (p.role === 'student' ? [
    act(t('make_teacher'), 'graduation-cap', async () => { if (await confirm(t('make_teacher_q'), t('make_teacher_t', { name: p.name }), t('make_teacher'), false)) await member(p, 'teacher'); }),
    act(t('remove_person'), 'user-x', async () => { if (await confirm(t('remove_q', { name: p.name }), t('remove_t'), t('remove_person'))) await member(p, 'remove'); }, { danger: true }),
  ] : c.mine ? [
    act(t('make_owner'), 'crown', async () => { if (await confirm(t('make_owner_q', { name: p.name }), t('make_owner_t', { name: p.name }), t('make_owner'), false)) { await api('cls.owner', { cid, user: p.id }); reload(); } }),
    act(t('make_student'), 'user', () => member(p, 'student')),
    act(t('remove_person'), 'user-x', async () => { if (await confirm(t('remove_q', { name: p.name }), t('remove_teacher_t'), t('remove_person'))) await member(p, 'remove'); }, { danger: true }),
  ] : null);
  // with SavMail: one person, or the whole class (the students in bcc, so nobody sees the address of the others; the
  // other teachers in cc); with SavContacts: the people of the class as a group named as it is (a vCard handed over)
  const mailTo = (o) => window.open(new URL('../savmail/#/compose?' + new URLSearchParams(Object.entries(o).filter(([, v]) => v)), location.href).href, '_blank', 'noopener');
  const addr = (p) => `${String(p.name || '').replace(/[,;<>"]+/g, ' ').trim()} <${p.email}>`;
  const writeClass = () => mailTo({ to: '', cc: teachers.filter((p) => p.email && p.id !== S.user.id).map(addr).join(', '), bcc: students.filter((p) => p.email).map(addr).join(', '), subject: [c.name, c.section].filter(Boolean).join(' – ') });
  const toContacts = () => {
    const esc = (v) => String(v || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
    const group = [c.name, c.section].filter(Boolean).join(' – ');
    // family name and given names (the last word, the ones before), as a card wants them
    const nameParts = (n) => { const w = String(n || '').trim().split(/\s+/); return w.length > 1 ? [w.pop(), w.join(' ')] : ['', w[0] || '']; };
    const cards = r.people.filter((p) => p.email && p.id !== S.user.id).map((p) => ['BEGIN:VCARD', 'VERSION:3.0', 'FN:' + esc(p.name), 'N:' + nameParts(p.name).map(esc).join(';') + ';;;', 'EMAIL;TYPE=INTERNET:' + p.email,
      'CATEGORIES:' + esc(group), 'NOTE:' + esc(t(p.role === 'teacher' ? 'teacher' : 'student') + ' · ' + group), 'END:VCARD'].join('\r\n'));
    if (!cards.length) return toast(t('contacts_none'), 'neutral');
    window.SavOffice?.handTo?.('savcontacts', new Blob([cards.join('\r\n') + '\r\n'], { type: 'text/vcard' }), group.replace(/[\\/:*?"<>|]+/g, ' ') + '.vcf');
  };
  const peopleTools = teacher && r.people.some((p) => p.email && p.id !== S.user.id) ? h('div.prow.wrap.ptools',
    btn(t('write_class'), { icon: 'mail', size: 'sm', onclick: writeClass, disabled: !students.some((p) => p.email) }),
    window.SavOffice?.handTo ? btn(t('to_contacts'), { icon: 'contact', size: 'sm', onclick: toContacts }) : null) : null;
  const personRow = (p) => {
    const write = teacher && p.email && p.id !== S.user.id ? [act(t('write_savmail'), 'mail', () => mailTo({ to: addr(p) }))] : [];
    const own = teacher && !ro && p.id !== c.ownerId && p.id !== S.user.id ? menuOf(p) : null;
    // in it until a time (as an access on a schedule of the other apps): the window, which its managers change
    const manages = !!own;
    const items = write.length || own ? [...write, ...(write.length && own ? ['-'] : []), ...(own ? [...memberItems(p), ...own] : [])] : null;
    return h('div.prs', who(p, 36), h('div.ptx', h('b.pname', p.name, p.id === S.user.id ? h('sav-badge', { variant: 'primary', appearance: 'soft', pill: true }, t('you')) : null, c.ownerId === p.id ? h('sav-badge', { variant: 'neutral', appearance: 'soft', pill: true }, icon('crown'), ' ', t('owner')) : null), p.email ? h('small.muted', p.email) : null,
      teacher && p.ends ? windowOf(p, !manages) : null), h('span.spacer'),
      items ? dropBtn('more-vertical', t('more'), items, { placement: 'bottom-end', caret: false }) : null);
  };
  // the people put in the class from a time to come: «Scheduled», their window, and taking the invitation back
  const waitingRow = (p) => {
    const manages = !ro && (p.role === 'student' || c.mine);
    return h('div.prs', who(p, 36), h('div.ptx', h('b.pname', p.name, LV.waiting({ plan: true })), h('small.muted', p.email), windowOf({ ...p, scheduled: true }, !manages)), h('span.spacer'),
      manages ? dropBtn('more-vertical', t('more'), [...memberItems({ ...p, scheduled: true }), act(t('remove_access'), 'user-x', async () => { if (await confirmRemove(p.name, c.name)) await member(p, 'remove'); }, { danger: true })], { placement: 'bottom-end', caret: false }) : null);
  };
  const waitingOf = (role) => (r.waiting || []).filter((p) => p.role === role);
  const invite = () => (teacher && !ro ? h('sav-card.invite', h('div.prow.wrap', icon('user-plus'), h('div.ptx', h('b', t('invite_title')), h('small.muted', c.joining ? t('invite_t') : t('invite_off'))), h('span.spacer'),
    c.joining ? [h('b.mono.bigcode', c.code), btn(t('copy_code'), { icon: 'copy', size: 'sm', onclick: () => copyText(c.code) }), btn(t('copy_link'), { icon: 'link', size: 'sm', onclick: () => copyText(joinUrl(), t('link_copied')) })] : btn(t('code_on'), { icon: 'lock-open', size: 'sm', onclick: async () => { await api('cls.code', c.codeOn ? { cid, op: 'until', which: 'code', until: '' } : { cid, op: 'on' }); reload(); } }),
    primary(t('invite_by_email'), { icon: 'mail', size: 'sm', onclick: () => inviteDialog('student') }))) : null);
  const people = h('div.people',
    h('sav-card.tpanel', h('div.bhead', h('h2', t('teachers')), h('sav-badge', { variant: 'neutral', appearance: 'soft', pill: true }, String(teachers.length))), teachers.map(personRow), waitingOf('teacher').map(waitingRow)),
    h('sav-card.tpanel', h('div.bhead', h('h2', t('students')), h('sav-badge', { variant: 'neutral', appearance: 'soft', pill: true }, String(students.length))), students.length ? students.map(personRow) : h('p.muted.tpempty', t(teacher ? 'no_students_t' : 'no_students')), waitingOf('student').map(waitingRow), !students.length ? invite() : null));

  // ---------------------------------------------------------------- grades (loaded when the tab opens)
  const gradesBox = h('div.grades', skeleton('table', { n: 8, head: false }));
  let gradesLoaded = false;
  const loadGrades = async () => { if (gradesLoaded) return; gradesLoaded = true; try { put(gradesBox, gradesTable(await api('cls.grades', null, { cid }), c)); } catch (e) { gradesLoaded = false; put(gradesBox, empty('cloud-off', t('err_server'))); fail(e); } };

  // ---------------------------------------------------------------- the space: one section at a time in the middle
  const VIEWS = { stream: [t('nav_stream'), () => stream, null], work: [t('nav_work'), () => classwork, createBtn()], people: [t('nav_people'), () => people, peopleTools], grades: [t('nav_grades'), () => (loadGrades(), gradesBox), null] };
  const show = (k) => {
    if (!VIEWS[k] || (k === 'grades' && !teacher)) k = 'stream';
    const [title, body, tools] = VIEWS[k];
    put(sp.center, h('div.vcol', { class: 'v-' + k }, head(title, tools), body())); // the title in line with its column, as in SavSplits
    sp.frame.querySelectorAll('.rail sav-bottom-nav-item').forEach((x) => x.toggleAttribute('current', x.getAttribute('value') === k));
    sp.frame.querySelector('.desk').scrollTop = 0;
  };
  show(tab);
  // suspended by the administrators: only its owner opens it, and reads why
  if (c.suspended) sp.center.prepend(suspension(c.suspended, 'suspended_class'));
  keep(sp);
  document.title = c.name + ' – SavClasses';
  commands(...commandGroups()); // the search of actions (⌘J): create, the sections, invite, the menu of the class
  // live: new posts, comments, hand-ins and people appear by themselves (live.js); the teachers see who else is on it
  return live(cid, c.rev, { onHere: here });
}

/**
 * The menu of a post, an assignment or a material: for its teachers pin (announcements, o.pin), edit, open or close by hand,
 * hide from the students, delete; for everybody but its author, Report. null when empty.
 */
export function postMenu(p, o) {
  const { teacher, ro, write, reload } = o;
  const mine = p.byId === S.user?.id;
  const items = [
    teacher && !ro && o.pin && p.kind === 'post' ? [p.pinned ? 'pin-off' : 'pin', t(p.pinned ? 'unpin' : 'pin'), async () => { await api('cls.pin', { pid: p.pid, on: !p.pinned }); reload(); }] : null,
    teacher && !ro ? ['pencil', t('edit'), () => write(p.kind, p)] : null,
    ...(teacher && !ro ? stateItems(p, reload) : []),
    teacher && !ro ? [p.hidden ? 'eye' : 'eye-off', t(p.hidden ? 'show_students' : 'hide_students'), async () => { await api('cls.hide', { pid: p.pid, on: !p.hidden }); toast(t(p.hidden ? 'shown_done' : 'hidden_done'), 'success'); reload(); }] : null,
    !mine ? ['flag', t('report'), () => report({ kind: 'post', pid: p.pid }, p.title || t('what_ann'))] : null,
    teacher && !ro ? '-' : null,
    teacher && !ro ? ['trash', t('delete'), () => deletePost(p, reload), { danger: true }] : null,
  ].filter(Boolean).filter((x, i, a) => !(x === '-' && (i === 0 || i === a.length - 1 || a[i - 1] === '-')));
  return items.length ? dropBtn('more-vertical', t('more'), items, { placement: 'bottom-end', caret: false }) : null;
}

/**
 * The space of a class (space.js) with its bar, the same on every page of the class: Invite (its panel: the codes, the
 * links, by email), the .savcla file, the menu of the class (the bar is customised as in the editors: ⋮ → Customise the
 * bars); createBtn() (an assignment of any type, an announcement, a material) for the top right of the page (Classwork), the
 * one main action of the page as «Add an expense» in SavSplits. o: view, current, onView (as space()). Returns { sp, write, inviteDialog, joinUrl, teachers, students, commandGroups, createBtn }.
 */
export function classSpace(root, r, o = {}) {
  const c = r.class, cid = c.cid, teacher = c.role === 'teacher', ro = !!c.archived;
  const reload = redraw;
  // the permissions as every app of SavOffice shows them (../../assets/savoffice/levels.js): here the two roles of a class,
  // each with the icon and the words of the level it is closest to
  const LV = shareLevels({});
  const roleSelect = (value) => LV.select(value, null, { size: 'md', class: 'rolesel', 'aria-label': t('role') },
    [['student', t('student'), t('role_student_t'), LV.icon('add')], ['teacher', t('teacher'), t('role_teacher_t'), LV.icon('write')]]);
  const write = (kind, post = null, wtype) => postDialog(c, kind, post, r.topics, () => reload(), wtype);
  const joinUrl = (code = c.code) => new URL('#/join/' + code, location.href.split('#')[0]).href;
  const teachers = r.people.filter((p) => p.role === 'teacher').sort((a, b) => (b.id === c.ownerId) - (a.id === c.ownerId)), // the owner first
     students = r.people.filter((p) => p.role === 'student');
  // the menu of the class (also in the search of actions, ⌘J)
  const menuItems = () => [
    teacher && !ro ? ['pencil', t('edit_class'), () => classDialog(c)] : null,
    // the parent-teacher interviews: a sheet of slots of SavSchedules (its model), with the name of the class
    teacher && !ro ? ['calendar-clock', t('class_interviews'), () => window.open(new URL('../savschedules/#/new/interviews?' + new URLSearchParams({ title: t('interviews_title', { c: [c.name, c.section].filter(Boolean).join(' – ') }), descr: t('interviews_descr') }), location.href).href, '_blank', 'noopener')] : null,
    // an invitation of SavInvites for the class (a meeting, a trip, a party), prefilled with its name
    teacher && !ro ? ['party-popper', t('class_invite'), () => window.open(new URL('../savinvites/#/new?' + new URLSearchParams({ kind: 'meeting', title: c.name, from: 'savclasses' }), location.href).href, '_blank', 'noopener')] : null,
    teacher ? ['download', t('cla_save'), () => import('./files.js').then((m) => m.saveSavcla(cid))] : null,
    teacher ? '-' : null,
    c.mine ? [c.archived ? 'archive-restore' : 'archive', t(c.archived ? 'unarchive' : 'archive'), async () => { if (!c.archived && !(await confirm(t('archive_q'), t('archive_t'), t('archive'), false))) return; await api('cls.archive', { cid, on: !c.archived }); await loadHome(); reload(); }] : null,
    // a member reports the class (to the administrators of SavOffice); not its owner
    !c.mine ? ['flag', t('report_class'), () => report({ kind: 'class', cid }, c.name)] : null,
    !c.mine || teachers.length > 1 ? ['log-out', t('leave_class'), async () => { if (!(await confirm(t('leave_q'), t(c.mine ? 'leave_owner_t' : 'leave_t'), t('leave_class')))) return; await api('cls.leave', { cid }); await loadHome(); go('#/'); }, { danger: true }] : null,
    c.mine ? '-' : null,
    c.mine ? ['trash', t('delete_class'), () => deleteClass(c), { danger: true }] : null,
    // the bar on top, as each person wants it (as in the editors of SavOffice)
    BARS && !mobile() && TITLE_ITEMS.length ? '-' : null,
    BARS && !mobile() && TITLE_ITEMS.length ? ['settings-2', BARS.menuLabel(), () => barsDialog()] : null,
  ].filter((x, k, a) => !(x === '-' && (!a[k - 1] || a[k - 1] === '-')));
  // ⋮ as in the bar of SavDocuments: a plain square icon button of the bar's size
  const classMenu = drop(h('sav-button', { icon: 'ellipsis-vertical', appearance: 'ghost', variant: 'neutral', square: true, label: t('class_settings'), title: t('class_settings') }), menuItems, { placement: 'bottom-end', label: c.name });
  // Create: not in the bar (as in the editors, the bar keeps Invite, as their Share); only at the top right of the
  // classwork, as the main action of a page (no «New» in the panel: New belongs to the side of the homes)
  const createItems = () => [...WORK_TYPES.map((w) => [WTYPE_ICON[w], t('wt_' + w), () => write('work', null, w)]), '-', ['megaphone', t('new_ann'), () => write('post')], ['book-open', t('material'), () => write('material')]];
  const createBtn = () => (teacher && !ro ? dropBtn('plus', t('create'), createItems, { text: true, appearance: 'solid', variant: 'primary', placement: 'bottom-end' }) : null); // as «Add a question» in SavForms
  // Invite: as Share in the editors, a tinted button that opens its panel (the codes, the links, by email)
  const inviteBtn = teacher && !ro ? h('sav-button.tshare', { icon: 'user-plus', label: t('invite_short'), title: t('invite_short'), appearance: 'soft', variant: 'primary', onclick: () => sp.openPanel('invite') }, h('span.lbl', t('invite_short'))) : null;
  const saveBtn = teacher ? iconBtn('download', t('cla_save'), () => import('./files.js').then((m) => m.saveSavcla(cid)), { class: 'tsave', size: 'md' }) : null; // the size of the bar of SavDocuments
  const editBtn = teacher && !ro ? iconBtn('pencil', t('edit_class'), () => classDialog(c), { class: 'tsave', size: 'md' }) : null;
  // the buttons of the bar each person chooses, in their order (⋮ → Customise the bars, kept with the account), as in the
  // editors of SavOffice; the name of the class on the left, ⋮, the apps and the account on the right are always there
  const BARS = window.SavOffice?.bars;
  const T2 = { invite: inviteBtn, download: saveBtn, edit: editBtn };
  const TITLE_ITEMS = [['invite', 'user-plus', t('invite_short')], ['download', 'download', t('cla_save')], ['edit', 'pencil', t('edit_class')]].filter(([k]) => T2[k]);
  const TITLE_DEF = ['~', 'invite', 'download'];
  const acts = h('span.eacts');
  const barPick = () => (BARS ? BARS.pick(prefs().bars?.title, TITLE_DEF, TITLE_ITEMS) : TITLE_DEF);
  const layoutTitle = () => put(acts, (BARS ? BARS.layout(barPick()) : TITLE_DEF).map((k) => (k === '|' ? h('span.esep.so-sep') : k === '_' ? h('i.bgap') : k === '~' ? h('span.spacer') : T2[k] || null)));
  /** Customising the bar (⋮ → Customise the bars): the window shared by the apps of SavOffice. */
  function barsDialog() {
    BARS.dialog({ bars: [{ id: 'title', items: TITLE_ITEMS, def: TITLE_DEF, before: [[null, c.name]], after: [['more-vertical', t('class_settings')], ['layout-grid', 'SavOffice'], ['user', t('account')]] }], value: { title: barPick() },
      save: async (v) => { await setPrefs({ bars: { ...(prefs().bars || {}), ...v } }); layoutTitle(); } });
  }

  /**
   * «People», as at the top of every sharing window of SavOffice (LV.people): an account of SavOffice put in the class by
   * its email, as a student or a teacher, told by email or not, from now or from a time to come and until a time
   * (cls.invite). Its own words under it.
   */
  const peopleForm = (role = 'student', after) => {
    const f = LV.people(async (v) => {
      try {
        const r2 = await api('cls.invite', { cid, email: v.email, role: v.role, notify: v.notify, starts: v.starts, ends: v.ends });
        toast(t(r2.already ? 'invite_already' : r2.scheduled ? 'invite_sched_done' : v.role === 'teacher' ? 'invite_done_t' : 'invite_done_s', { name: r2.name || '' }), 'success');
        after?.();
        reload();
        return true;
      } catch (e) { fail(e); throw e; }
    }, { select: roleSelect(role) });
    return { el: h('div.ipeople', f.el, h('p.muted.small', t('invite_people_t'))), focus: f.focus };
  };
  /** The same form in a window (People, ⌘J): who is invited as a student or a teacher. */
  const inviteDialog = (role) => {
    let d = null;
    const f = peopleForm(role, () => d?.hide());
    d = dialog({ title: t(role === 'teacher' ? 'invite_teachers' : 'invite_title'), width: '34rem', body: [f.el], actions: [{ label: t('close') }] });
    requestAnimationFrame(() => f.focus());
  };
  /** How long a link (and its code) works: always, 1, 7 or 30 days, until a day and time (as the temporary links of SavDrive). */
  const untilDialog = (which, current) => {
    let pick = current ? 'date' : 'ever';
    const pad = (n) => String(n).padStart(2, '0'), local = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    const at = h('sav-date-picker', { mode: 'datetime', label: t('until_when'), value: local(current ? new Date(current) : new Date(Date.now() + 7 * 86400000)), min: local(new Date()), 'sheet-on-mobile': true, size: 'sm', hidden: pick !== 'date' });
    const seg = h('sav-radio-group', { appearance: 'buttons', size: 'sm', value: pick, label: t('link_lasts') }, [['ever', 'until_ever'], ['1d', 'until_1d'], ['7d', 'until_7d'], ['30d', 'until_30d'], ['date', 'until_date']].map(([v, k]) => h('sav-radio', { value: v }, t(k))));
    seg.addEventListener('change', () => { pick = seg.value; at.hidden = pick !== 'date'; });
    dialog({ title: t('link_until_title'), width: '30rem', body: h('div.form', h('p.muted.small', t('link_until_t')), seg, at),
      actions: [{ label: t('cancel') }, { label: t('save'), primary: true, run: async () => {
        const H = { '1d': 24, '7d': 168, '30d': 720 };
        let until = '';
        if (H[pick]) until = new Date(Date.now() + H[pick] * 3600000).toISOString();
        else if (pick === 'date') { const v = new Date(String(at.value || '')); if (!at.value || Number.isNaN(+v) || +v < Date.now() + 60000) throw Object.assign(new Error(), { code: 'cls_times' }); until = v.toISOString(); }
        await api('cls.code', { cid, op: 'until', which, until });
        reload();
      } }] });
  };
  /** A link to join: switched on or off (sav-switch), how long it works (a press changes it), a new one. */
  const linkBox = (which) => {
    const on = which === 'code' ? c.codeOn : c.tcodeOn, until = which === 'code' ? c.codeUntil : c.tcodeUntil, works = which === 'code' ? c.joining : c.tjoining;
    const ended = on && until && !works;
    const sw = h('sav-switch', { checked: on || null }, t(which === 'code' ? 'link_on' : 'tlink_on'));
    sw.addEventListener('change', async () => { try { await api('cls.code', { cid, op: which === 'code' ? (sw.checked ? 'on' : 'off') : (sw.checked ? 'ton' : 'toff') }); reload(); } catch (e) { sw.checked = !sw.checked; fail(e); } });
    const date = (iso) => new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    const until_ = on ? h('button.so-lv-until' + (ended ? '.expired' : until ? '.set' : ''), { type: 'button', onclick: () => untilDialog(which, ended ? null : until) },
      icon('so-lv-timer'), h('span', ended ? t('link_ended', { date: date(until) }) : until ? t('link_until', { date: date(until) }) : t('link_ever'))) : h('small.muted', t('link_off_t'));
    return h('div.lnk', sw, until_);
  };
  /** Under a person in it until a time, or waiting for the start: the window of the access; a press changes it (its managers). */
  const windowOf = (p, readonly) => LV.window({ starts: p.starts || '', ends: p.ends || '', scheduled: !!p.scheduled, notify: p.notify }, (w) => saveWindow(p, w), { readonly });
  const saveWindow = async (p, w) => { try { await api('cls.member', { cid, user: p.id, op: 'window', starts: w.starts, ends: w.ends }); toast(t('saved'), 'success'); reload(); } catch (e) { fail(e); throw e; } };
  /** «Access on a schedule» in the menu of a person (its managers). */
  const memberItems = (p) => [['calendar-clock', t('access_window'), () => LV.windowDialog({ starts: p.starts || '', ends: p.ends || '', scheduled: !!p.scheduled, notify: p.notify }, (w) => saveWindow(p, w))]];
  /**
   * The panel Invite (from the bar, as Share in the editors): «People» (by email, as a student or a teacher, from a time
   * and until a time, as in every app), then the link and the code of the students and the link of the teachers, each
   * switched on or off, working until a time, made new.
   */
  const invitePanel = () => h('div.ipanel',
    h('section.psec3', peopleForm('student').el),
    h('section.psec3', h('h3', icon('user'), ' ', t('students')), h('p.muted.small', c.joining ? t('invite_t') : t('invite_off')), linkBox('code'),
      c.joining ? h('div.icode', h('b.mono', c.code), iconBtn('copy', t('copy_code'), () => copyText(c.code))) : null,
      h('div.stack', c.joining ? btn(t('copy_link'), { icon: 'link', block: true, onclick: () => copyText(joinUrl(), t('link_copied')) }) : null,
        h('div.prow.wrap.iminor', btn(t('new_code'), { icon: 'refresh-cw', size: 'sm', appearance: 'ghost', onclick: async () => { if (!(await confirm(t('new_code_q'), t('new_code_t'), t('new_code'), false))) return; await api('cls.code', { cid, op: 'new' }); reload(); } })))),
    h('section.psec3', h('h3', icon('graduation-cap'), ' ', t('teachers')), h('p.muted.small', t('invite_teachers_t')), linkBox('tcode'),
      h('div.stack', c.tjoining ? btn(t('copy_link'), { icon: 'link', block: true, onclick: () => copyText(joinUrl(c.tcode), t('link_copied')) }) : null,
        h('div.prow.wrap.iminor', btn(t('new_tcode'), { icon: 'refresh-cw', size: 'sm', appearance: 'ghost', onclick: async () => { if (!(await confirm(t('new_tcode_q'), t('new_tcode_t'), t('new_tcode'), false))) return; await api('cls.code', { cid, op: 'tnew' }); reload(); } })))));
  // the other teachers on the class now (api cls.poll), as the people on a document in the editors
  const hereBox = h('span.here');
  const here = (list) => put(hereBox, list.slice(0, 4).map((p) => h('sav-tooltip', { content: t('here_too', { name: p.name }), delay: 250 }, who(p, 28))));
  const sp = space(root, r, { ...o, spaced: true, actions: [acts, hereBox, classMenu],
    panels: teacher && !ro ? { invite: [t('invite_short'), 'user-plus', invitePanel] } : null });
  layoutTitle();
  // a right click (a long press) on the bar or on one of its buttons: «Customise bar», the window of the bars
  if (TITLE_ITEMS.length) BARS?.attach?.({ title: sp.top }, barsDialog);

  /**
   * What the class can do, for the search of actions (⌘J) on every page of the class: create (teachers), its sections
   * (in place through o.onView, else by their address), invite (teachers), then its menu. Groups for commands().
   */
  const commandGroups = () => {
    const pick = (k) => () => (o.onView ? o.onView(k) : go(`#/c/${cid}` + (k === 'stream' ? '' : '/' + k)));
    return [
      teacher && !ro ? [t('create'), [...WORK_TYPES.map((w) => [WTYPE_ICON[w], t(w === 'assignment' ? 'new_work' : 'new_wt_' + w), () => write('work', null, w)]), ['megaphone', t('new_ann'), () => write('post')], ['book-open', t('new_mat'), () => write('material')]]] : null,
      [c.name, [['megaphone', t('nav_stream'), pick('stream')], ['clipboard-list', t('nav_work'), pick('work')], ['users', t('nav_people'), pick('people')], teacher ? ['table', t('nav_grades'), pick('grades')] : null]],
      teacher && !ro ? [t('invite_short'), [
        ['user-plus', t('invite_short'), () => { if (!sp.frame.querySelector('.ipanel')) sp.openPanel('invite'); }],
        c.joining ? ['copy', t('copy_code'), () => copyText(c.code)] : null,
        c.joining ? ['link', t('copy_link'), () => copyText(joinUrl(), t('link_copied'))] : null,
        c.tjoining ? ['link', t('copy_tlink'), () => copyText(joinUrl(c.tcode), t('link_copied'))] : null,
        ['mail', t('invite_by_email'), () => inviteDialog('student')],
        ['graduation-cap', t('invite_teachers'), () => inviteDialog('teacher')],
      ]] : null,
      ((l) => (l.length ? [t('class_settings'), l] : null))(plainItems(menuItems())),
    ];
  };
  return { sp, write, inviteDialog, joinUrl, teachers, students, commandGroups, createBtn, here, memberItems, windowOf };
}

/** The items of a menu ([icon, label, run, options] | '-') as commands of ⌘J: no separators nor options, errors shown. */
export const plainItems = (list) => list.filter(Array.isArray).map(([ic, label, run]) => [ic, label, () => { const x = run(); if (x?.catch) x.catch(fail); }]);

async function deletePost(p, after) {
  if (!(await confirm(t('del_post_q'), t(p.kind === 'work' ? 'del_work_t' : 'del_post_t'), t('delete')))) return;
  await api('cls.post.delete', { pid: p.pid });
  toast(t('deleted'), 'success');
  after();
}

/** Deleting a class asks for its name, as it takes everything with it (also from the menu of its card, home.js). */
export function deleteClass(c) {
  const name = h('sav-input', { label: t('type_name', { name: c.name }), autocomplete: 'off' });
  import('./ui.js').then(({ dialog }) => dialog({ title: t('delete_class'), width: '28rem', body: h('div.form', h('p', t('delete_class_t')), name),
    actions: [{ label: t('cancel') }, { label: t('delete_forever'), danger: true, run: async () => { if (name.value.trim() !== c.name.trim()) throw Object.assign(new Error(), { code: 'name_mismatch' }); await api('cls.delete', { cid: c.cid }); await loadHome(); go('#/'); toast(t('deleted'), 'success'); } }] }));
}

/** The register: a row for each student, a column for each assignment; each cell opens that student's work. */
function gradesTable(g, c) {
  if (!g.works.length) return empty('table', t('grades_empty'), t('grades_empty_t'));
  if (!g.students.length) return empty('users', t('no_students'), t('no_students_t'));
  const avg = (s) => { const xs = g.works.filter((w) => w.points && s.cells[w.pid]?.grade !== null && s.cells[w.pid]?.grade !== undefined).map((w) => (s.cells[w.pid].grade / w.points) * 100); return xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null; };
  const cell = (s, w) => {
    const x = s.cells[w.pid];
    const txt = x.grade !== null && x.grade !== undefined ? fmtNum(x.grade) : x.state === 'handed_in' ? t('state_handed') : x.late ? t('state_missing') : '';
    return h('td', { class: 'gc ' + (x.grade !== null ? 'g' : x.state === 'handed_in' ? 'h' : x.late ? 'm' : '') }, h('a', { href: `#/w/${w.pid}/${s.student.id}`, title: `${s.student.name} · ${w.title}` }, txt || '—', x.grade !== null && !x.returned ? h('small', ' ' + t('draft_grade')) : null));
  };
  const csv = () => {
    const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [[t('student'), t('email'), ...g.works.map((w) => w.title + (w.points ? ` (/${w.points})` : '')), t('average')].map(q).join(',')];
    for (const s of g.students) rows.push([s.student.name, s.student.email, ...g.works.map((w) => s.cells[w.pid].grade ?? ''), avg(s) ?? ''].map(q).join(','));
    const blob = new Blob(['\ufeff' + rows.join('\r\n')], { type: 'text/csv' }), name = `${c.name.replace(/[\\/:*?"<>|]+/g, '-')} - ${t('nav_grades')}.csv`;
    download(blob, name);
    window.SavOffice?.csvMade?.(blob, name); // «Open in SavSpreadsheets»
  };
  return h('div', h('div.prow.gtop', h('p.muted.small', t('grades_t')), h('span.spacer'), btn(t('export_csv'), { icon: 'download', size: 'sm', onclick: csv })),
    h('div.gwrap', h('table.gtable', h('thead', h('tr', h('th.gs', t('student')), g.works.map((w) => h('th', h('a', { href: '#/w/' + w.pid, title: w.wtype && w.wtype !== 'assignment' ? t('wt_' + w.wtype) + ': ' + w.title : w.title }, w.wtype && w.wtype !== 'assignment' ? [kindIcon('work', w.wtype), ' '] : null, w.title), h('small', w.due ? moment(w.due) : t('no_due')), h('small', w.points ? t('points_n', { n: w.points }) : t('no_grade')))), h('th', t('average')))),
      h('tbody', g.students.map((s) => h('tr', h('th.gs', h('span.gsn', who(s.student, 26), h('span', s.student.name))), g.works.map((w) => cell(s, w)), h('td.gavg', avg(s) === null ? '—' : avg(s) + '%')))))));
}
