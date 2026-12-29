/**
 * Home: the classes of the account, as in SavSplits, SavSchedules and SavForms: the side with «New» and the sections
 * (shell.js: All classes, Recent, Starred, To do, Teaching, Enrolled, Archived), the title with the order, grid or list and
 * «Open a file», the box to start a class from a template (who may create classes), the cards (the colour of the class, its
 * name, section and teacher; for a student the next assignments, for a teacher the work waiting to be reviewed; the star
 * and ⋮). Also the windows to create (or change) a class and to join one with its code, and the page of a link to join.
 */
import { K, btn, colorPop, confirm, copyText, dialog, drop, empty, fail, favBtn, h, icon, iconBtn, primary, put, tile, toast } from './ui.js';
import { moment, t } from './i18n.js';
import { S, api, loadHome } from './store.js';
import { commands, go, prefs, setPrefs } from './account.js';
import { frame, head, isStarred, sections } from './shell.js';

/** The colours a class may have: the chalkboard green of SavClasses first, then warm and cool ones readable with white text. */
export const CLASS_COLORS = ['#2f7a4c', '#7d5536', '#a0522d', '#b3261e', '#c2410c', '#a16207', '#4d7c0f', '#0f6e56', '#0e7490', '#1d4e89', '#4338ca', '#7e22ce', '#a1328c', '#475569'];
/** The templates of a class: [id, icon, colour]; each one fills the subject and the colour (blank: nothing). */
export const TEMPLATES = [['blank', 'plus', '#2f7a4c'], ['maths', 'calculator', '#1d4e89'], ['science', 'flask-conical', '#0f6e56'], ['languages', 'languages', '#a1328c'], ['history', 'landmark', '#7d5536'],
  ['art', 'palette', '#c2410c'], ['music', 'music', '#7e22ce'], ['pe', 'dumbbell', '#b3261e'], ['course', 'graduation-cap', '#0e7490']];

const APP = !!document.documentElement.dataset.installed; // installed on a phone or a tablet: no tabs of a browser

/** When the account last opened each class (prefs().opened: cid -> ISO time), for Recent and the order «Last opened». */
const opened = () => prefs().opened || {};
/** A class opened: kept for Recent (the latest 60). */
export function markOpened(cid) {
  const all = { ...opened(), [cid]: new Date().toISOString() };
  const keep = Object.entries(all).sort((a, b) => b[1].localeCompare(a[1])).slice(0, 60);
  setPrefs({ opened: Object.fromEntries(keep) }).catch(() => {});
}
/** Star a class or take its star away (kept with the settings of the account). */
async function setStar(c, on) {
  const list = (prefs().starred || []).filter((x) => x !== c.cid);
  await setPrefs({ starred: on ? [...list, c.cid] : list });
  dispatchEvent(new CustomEvent('cls-home')); // the counts of the side
}

function card(c, redraw) {
  const open = () => go('#/c/' + c.cid);
  const sub = [c.section, c.subject].filter(Boolean).join(' · ');
  const info = c.role === 'student'
    ? (c.next?.length ? h('ul.cnext', c.next.map((x) => h('li', h('a', { href: '#/w/' + x.pid, onclick: (e) => e.stopPropagation() }, x.title), x.due ? h('small', moment(x.due)) : null))) : h('p.muted.small', t('nothing_due')))
    : h('p.small', c.toReview ? h('sav-badge', { variant: 'warning', appearance: 'soft', pill: true }, t(c.toReview === 1 ? 'to_review_1' : 'to_review_n', { n: c.toReview })) : h('span.muted', t('all_reviewed')));
  // the star of the card, as in SavSplits and SavDocuments: it fills at once when pressed
  const star = favBtn(isStarred(c), async (on) => { await setStar(c, on); redraw(); }, { tips: [t('star'), t('unstar')], label: t('starred') });
  star.classList.add('starb');
  return tile(c.name, open, { class: 'ccard' + (c.archived ? ' arch' : ''), style: `--c:${c.color}`, 'data-cid': c.cid },
    h('div.cban', h('b.cn', c.name), sub ? h('small', sub) : null, h('small.cown', c.role === 'teacher' ? t(c.mine ? 'you_teach' : 'co_teacher') : c.owner),
      // suspended by the administrators: only its owner still finds it
      c.suspended ? h('sav-badge', { variant: 'danger', appearance: 'soft', pill: true, title: c.suspended.note || '' }, icon('ban'), ' ', t('suspended_badge')) : null),
    h('div.cbody', info),
    h('div.cfoot', h('span.muted.small', icon('users'), ' ', t(c.students === 1 ? 'students_1' : 'students_n', { n: c.students })), h('span.spacer'),
      star, more(c, redraw)));
}

/** The ⋮ of a card, as on the cards of SavSplits and SavDocuments: its menu (also its right click and long press, SavOffice.context). */
function more(c, redraw) {
  const d = drop(h('sav-button', { icon: 'ellipsis-vertical', label: t('more'), appearance: 'ghost', variant: 'neutral', size: 'sm', square: true }), () => cardMenu(c, redraw), { placement: 'bottom-end', label: c.name });
  // the card opens the class: not a press on its menu
  for (const ev of ['click', 'keydown']) d.addEventListener(ev, (e) => e.stopPropagation());
  return d;
}

/**
 * What can be done with a class from its card, the same as in the class (its bar and its menu): open it (here or in a new
 * tab) or one of its sections, star it, the code and the invite link (teachers), edit it, its .savcla file, archive or
 * restore it (the owner), leave it, delete it.
 */
function cardMenu(c, redraw) {
  const teacher = c.role === 'teacher', ro = !!c.archived, cid = c.cid;
  const to = (k) => () => go('#/c/' + cid + (k ? '/' + k : ''));
  const reload = () => dispatchEvent(new HashChangeEvent('hashchange'));
  const joinUrl = (code) => new URL('#/join/' + code, location.href.split('#')[0]).href;
  const invite = teacher && !ro && c.joining && c.code;
  const starred = isStarred(c);
  return [
    ['folder-open', t('open'), to('')],
    APP ? null : ['external-link', t('open_tab'), () => window.open(new URL('#/c/' + cid, location.href.split('#')[0]).href, '_blank', 'noopener')],
    ['clipboard-list', t('nav_work'), to('work')],
    ['users', t('nav_people'), to('people')],
    teacher ? ['table', t('nav_grades'), to('grades')] : null,
    '-',
    [starred ? 'star-off' : 'star', t(starred ? 'unstar' : 'star'), async () => { try { await setStar(c, !starred); } catch (e) { fail(e); } redraw(); }],
    invite ? ['copy', t('copy_code'), () => copyText(c.code)] : null,
    invite ? ['link', t('copy_link'), () => copyText(joinUrl(c.code), t('link_copied'))] : null,
    teacher && !ro ? ['pencil', t('edit_class'), () => classDialog(c)] : null,
    teacher ? ['download', t('cla_save'), () => import('./files.js').then((m) => m.saveSavcla(cid))] : null,
    '-',
    c.mine ? [ro ? 'archive-restore' : 'archive', t(ro ? 'unarchive' : 'archive'), async () => { if (!ro && !(await confirm(t('archive_q'), t('archive_t'), t('archive'), false))) return; await api('cls.archive', { cid, on: !ro }); reload(); }] : null,
    // the owner leaves from the class itself, where it sees whether another teacher stays
    c.mine ? null : ['log-out', t('leave_class'), async () => { if (!(await confirm(t('leave_q'), t('leave_t'), t('leave_class')))) return; await api('cls.leave', { cid }); reload(); }, { danger: true }],
    c.mine ? '-' : null,
    c.mine ? ['trash', t('delete_class'), () => import('./klass.js').then((m) => m.deleteClass(c)), { danger: true }] : null,
  ].filter(Boolean).filter((x, k, a) => !(x === '-' && (!a[k - 1] || a[k - 1] === '-' || k === a.length - 1)));
}

/** The box to start a class from a template, as «Start a group» of SavSplits: the first templates and «All templates». */
function quick() {
  const tl = ([k, ic, col]) => tile(t('tpl_' + k), () => classDialog(null, k), { class: 'qt', style: `--c:${col}` }, h('div.qpic', icon(ic)), h('div', h('strong', t('tpl_' + k)), h('small.muted', t('tpl_' + k + '_t'))));
  return h('sav-card.quick', h('div.qhead', h('h2', t('start_class')), btn(t('all_templates'), { size: 'sm', appearance: 'ghost', 'icon-end': 'arrow-right', onclick: () => classDialog(null, 'blank') })), h('div.qrow', TEMPLATES.slice(0, 6).map(tl)));
}

export async function homeScreen(root, view = '') {
  await loadHome().catch(() => {});
  let term = '';
  const mode = () => prefs().view || 'grid';
  const live = () => S.classes.filter((c) => !c.archived);
  const V = {
    '': ['all_classes', 'layout-grid', live],
    recent: ['recent', 'clock', () => live().filter((c) => opened()[c.cid]).sort((a, b) => opened()[b.cid].localeCompare(opened()[a.cid])).slice(0, 30)],
    starred: ['starred', 'star', () => live().filter(isStarred)],
    teaching: ['v_teaching', 'graduation-cap', () => live().filter((c) => c.role === 'teacher')],
    enrolled: ['v_enrolled', 'backpack', () => live().filter((c) => c.role === 'student')],
    archived: ['v_archived', 'archive', () => S.classes.filter((c) => c.archived)],
  };
  if (!V[view]) view = '';
  const ids = { '': 'all' };
  // the search in the bar, as in SavSplits and SavSchedules: the classes by name, section, subject and teacher
  const q = h('sav-input', { type: 'search', placeholder: t('search_classes'), 'aria-label': t('search'), clearable: true, pill: true }, icon('search', { slot: 'prefix' }));
  q.addEventListener('input', () => { term = String(q.value || '').trim().toLowerCase(); draw(); });
  q.addEventListener('sav-clear', () => { term = ''; draw(); });
  const main = frame(root, { active: ids[view] ?? view, search: q });

  function draw() {
    let shown = V[view][2]();
    if (term) shown = shown.filter((c) => [c.name, c.section, c.subject, c.owner].join(' ').toLowerCase().includes(term));
    const sort = prefs().sort || 'name';
    // Recent keeps its own order (the latest opened first): no order menu
    const ordered = view !== 'recent' || !!term;
    const op = opened();
    if (ordered) shown = [...shown].sort((a, b) => (sort === 'opened' ? (op[b.cid] || '').localeCompare(op[a.cid] || '') : sort === 'created' ? String(b.created || '').localeCompare(String(a.created || '')) : a.name.localeCompare(b.name)));
    const sorter = drop(h('sav-button', { caret: true, appearance: 'ghost', variant: 'neutral', size: 'sm' }, t('sort_' + sort)), ['name', 'opened', 'created'].map((k) => ['', t('sort_' + k), () => setPrefs({ sort: k }).then(draw).catch(fail), { check: sort === k }]), { placement: 'bottom-end' });
    const viewBtn = iconBtn(mode() === 'grid' ? 'list' : 'layout-grid', t(mode() === 'grid' ? 'as_list' : 'as_grid'), () => setPrefs({ view: mode() === 'grid' ? 'list' : 'grid' }).then(draw));
    const title = h('div.hhead', h('h1', term ? t('results_for', { q: term }) : t(V[view][0])), h('div.spacer'), ordered && shown.length > 1 ? sorter : null, viewBtn,
      S.canCreate ? btn(t('open_file'), { size: 'sm', icon: 'file-up', appearance: 'outline', variant: 'neutral', onclick: () => import('./files.js').then((m) => m.openFileDialog()) }) : null);
    const actions = h('div.prow.center', S.canCreate ? primary(t('create_class'), { icon: 'plus', onclick: () => classDialog() }) : null, btn(t('join_class'), { icon: 'log-in', onclick: () => joinDialog() }));
    const none = term ? empty('search', t('nothing_found'), '')
      : view === '' ? h('div.first', empty('school', t(S.canCreate ? 'first_teacher' : 'first_student'), t(S.canCreate ? 'first_teacher_t' : 'first_student_t'), actions), S.canCreate ? null : h('p.muted.small.center', t('exp_create_t')))
      : view === 'starred' ? empty('star', t('empty_starred'), t('empty_starred_t')) : view === 'recent' ? empty('clock', t('no_recent'), t('no_recent_t'))
      : view === 'archived' ? empty('archive', t('no_archived'), t('no_archived_t')) : empty(V[view][1], t('none_here'), '');
    put(main, title, view === '' && !term && S.canCreate ? quick() : null, shown.length ? h('div.' + (mode() === 'grid' ? 'cgrid' : 'crows'), shown.map((c) => card(c, draw))) : none);
    // the search of actions (⌘J): New (create or join a class, a template, a .savcla file), the sections, the classes
    commands([t('new'), [
      S.canCreate ? ['plus', t('create_class'), () => classDialog(), 'Alt+Shift+N'] : null,
      ...(S.canCreate ? TEMPLATES.slice(1).map(([k, ic]) => [ic, t('tpl_' + k), () => classDialog(null, k)]) : []),
      ['log-in', t('join_class'), () => joinDialog(), K('Alt+J')],
      S.canCreate ? ['file-up', t('open_file'), () => import('./files.js').then((m) => m.openFileDialog())] : null,
    ]], [t('my_classes'), sections().map((d) => [d.icon, d.label, '#/' + d.v])],
    [t('v_archived'), S.classes.filter((c) => c.archived).map((c) => ['archive', c.name, '#/c/' + c.cid, null, t('archived')])]);
  }
  draw();
  document.title = t(V[view][0]) + ' – SavClasses';
  const onKey = (e) => { if (e.code === 'KeyN' && e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey && S.canCreate && !document.querySelector('sav-dialog[open]') && !e.composedPath().some((x) => /^(input|textarea|sav-input|sav-textarea|sav-select)$/.test(x.localName || ''))) { e.preventDefault(); classDialog(); } };
  addEventListener('keydown', onKey);
  return () => removeEventListener('keydown', onKey);
}

/**
 * Create a class, or change one (c given: its teachers). tpl: the template chosen (TEMPLATES): a new class shows the
 * templates on top, as «New group» of SavSplits; each fills the subject and the colour.
 */
export function classDialog(c = null, tpl = '') {
  let color = c?.color || CLASS_COLORS[Math.floor(Math.random() * CLASS_COLORS.length)];
  const f = (k, label, ph, max = 80) => h('sav-input', { label, placeholder: ph, value: c?.[k] || '', maxlength: max });
  const name = f('name', t('class_name'), t('class_name_ph'), 120), section = f('section', t('section'), t('section_ph')), subject = f('subject', t('subject'), t('subject_ph')), room = f('room', t('room'), t('room_ph'));
  const descr = h('sav-textarea', { label: t('descr'), value: c?.descr || '', rows: 3, resize: 'auto', maxlength: 4000 });
  const col = colorPop(t('color'), color, (v) => { if (v) color = v; }, { list: CLASS_COLORS });
  // the templates (a new class only): the subject follows the template while it is the template's own or empty
  let presets = null;
  if (!c) {
    const cards = {};
    const subj = (k) => (k === 'blank' || k === 'course' ? '' : t('tpl_' + k));
    const pick = (k) => {
      const tp = TEMPLATES.find((x) => x[0] === k);
      if (!tp) return;
      const was = TEMPLATES.map(([x]) => subj(x));
      if (!subject.value || was.includes(subject.value)) subject.value = subj(k);
      color = tp[2]; col.show_(color);
      tpl = k;
      for (const [x, el] of Object.entries(cards)) el.classList.toggle('on', x === k);
    };
    presets = h('div', h('span.flabel', t('template')), h('div.presets', TEMPLATES.map(([k, ic, cl]) => (cards[k] = tile(t('tpl_' + k), () => pick(k), { class: 'pret', style: `--c:${cl}` }, icon(ic), h('div', h('strong', t('tpl_' + k)), h('small.muted', t('tpl_' + k + '_t'))))))));
    if (tpl) pick(tpl);
  }
  // the version of the settings as they were read: another teacher changed them meanwhile, the save is refused
  // (cls_conflict) and says so; pressed again, it keeps these over theirs
  let version = c?.version;
  const d = dialog({ title: t(c ? 'edit_class' : 'create_class'), width: presets ? '44rem' : '32rem',
    body: h('div.form', presets, name, h('div.grid2', section, subject), h('div.grid2', room, h('div.cf', h('span.flabel', t('color')), col)), descr, c ? null : h('p.muted.small', t('create_note'))),
    actions: [{ label: t('cancel') }, { label: t(c ? 'save' : 'create'), primary: true, run: async () => {
      const data = { name: name.value, section: section.value, subject: subject.value, room: room.value, descr: descr.value, color };
      if (c) {
        try { await api('cls.update', { cid: c.cid, version, ...data }); } catch (e) { if (e.code === 'cls_conflict') { version = e.data?.version; if (d.primary) d.primary.textContent = t('save_anyway'); } throw e; }
        await loadHome(); toast(t('saved'), 'success'); dispatchEvent(new HashChangeEvent('hashchange')); return;
      }
      const r = await api('cls.create', data);
      await loadHome();
      go('#/c/' + r.cid + '/people');
      toast(t('class_made'), 'success');
    } }] });
  if (!APP) requestAnimationFrame(() => name.focus?.()); // the keyboard would cover the templates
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
  frame(root, 'all', h('div.wait', h('sav-card.auth', h('div.stack', empty('log-in', t('join_class'), t('join_link_t', { code, email: S.user.email }), h('div.prow.center', primary(t('join'), { icon: 'log-in', onclick: () => join(code) }), btn(t('cancel'), { href: '#/' })))))));
}
