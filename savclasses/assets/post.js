/**
 * What posts and pieces of work share: their attachments (files kept by the class, links), the comments under them, and
 * the window that writes an announcement, an assignment or a material.
 *
 * With the other apps of SavOffice: a file of the class kept in SavDrive opens in its app (SavDocuments,
 * SavSpreadsheets, SavPresentations…: ../<app>/?savdrive=<id>, as SavDrive opens it; api cls.open shares it with who
 * opens it), a new empty document of those apps is made right in an assignment or in a piece of work (the same empty
 * file SavDrive makes, ../savdrive/assets/office.js), and a form of SavForms is attached as a link to answer it.
 */
import { ask, btn, confirm, dialog, dropBtn, fail, fold, h, icon, put, select, toast } from './ui.js';
import { reportDialog } from '../../assets/savoffice/report.js';
import { blankFile, editorOf, NAMES } from '../../savdrive/assets/office.js';
import { moment, t, when } from './i18n.js';
import { api, fileUrl, size, upload } from './store.js';
import { WORK_TYPES } from './shell.js';
import { who } from './shell.js';

const FILE_ICON = (type, name) => (/^image\//.test(type) ? 'image' : type === 'application/pdf' || /\.pdf$/i.test(name) ? 'file-text' : /^video\//.test(type) ? 'video' : /^audio\//.test(type) ? 'audio-lines' : /sheet|excel|csv|savspr/i.test(type + name) ? 'table' : /presentation|powerpoint|savpre/i.test(type + name) ? 'presentation' : /zip|compressed/.test(type) ? 'archive' : 'file');
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
/** The icon of a document of an app of SavOffice. */
const APP_ICON = { savdocuments: 'file-text', savspreadsheets: 'table', savpresentations: 'presentation', savwhiteboard: 'square', savdiagrams: 'workflow', savscores: 'music', savnotes: 'notebook-pen', savbooks: 'book-open', savforms: 'clipboard-list' };
/** A form of SavForms (to answer: ../savforms/#/f/<id>). */
const isForm = (u) => /\/savforms\/(index\.html)?#\/f\/[A-Za-z0-9_-]+/.test(u || '');
const formUrl = (id) => new URL(`../savforms/#/f/${encodeURIComponent(id)}`, location.href).href;

/**
 * A file of the class opened in its app of SavOffice when it has one and is kept in SavDrive (api cls.open), otherwise
 * in a new tab as it is. The tab opens at once (a browser lets a tab open only on the press itself), then goes there.
 */
export async function openFile(a) {
  const app = editorOf(a.name);
  const win = window.open('', '_blank');
  try {
    const r = app ? await api('cls.open', { fid: a.fid }) : { drive: false };
    const url = r.drive ? new URL(`../${app}/?savdrive=${encodeURIComponent(r.id)}`, location.href).href : new URL(fileUrl(a.fid), location.href).href;
    if (win) { win.opener = null; win.location.href = url; } else location.href = url;
  } catch (e) { win?.close(); fail(e); }
}

/**
 * One attachment, to open: a file of the class (in its app of SavOffice, in a new tab, or downloaded) or a link (a form
 * of SavForms shows as one). o: {onremove, extra (a node under it), teacher (the copies of the students say whose)}.
 */
export function attChip(a, o = {}) {
  if (typeof o === 'function') o = { onremove: o };
  const isFile = !!a.fid, form = !isFile && isForm(a.url);
  const app = isFile ? editorOf(a.name) : null;
  const label = isFile ? a.name : a.title || (form ? t('form') : host(a.url));
  const tags = isFile ? [size(a.bytes || 0), a.copy && !o.extra ? t('copy_each_tag') : null, a.isCopy ? t(o.teacher ? 'copy_of_student' : 'copy_yours') : null, app ? NAMES[app] : null] : [form ? 'SavForms' : host(a.url)];
  const href = isFile ? fileUrl(a.fid) : a.url;
  const main = h('a.attm', { href, target: '_blank', rel: 'noopener noreferrer', title: app ? t('open_in', { app: NAMES[app] }) : label },
    h('span.atti', { class: a.isCopy || a.copy ? 'copy' : '' }, icon(isFile ? (a.isCopy ? 'copy' : APP_ICON[app] || FILE_ICON(a.type || '', a.name || '')) : form ? 'clipboard-list' : 'link')), h('span.attt', h('b', label), h('small', tags.filter(Boolean).join(' · '))));
  // a file of SavOffice opens in its app (the student's copy too: theirs to change while the assignment is open)
  if (app) main.addEventListener('click', (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); openFile(a); });
  const x = h('div.att', { class: o.extra ? 'withx' : '' }, main,
    isFile && !o.onremove ? h('sav-tooltip', { content: t('download'), delay: 350 }, h('sav-button', { icon: 'download', label: t('download'), appearance: 'ghost', size: 'sm', square: true, href: fileUrl(a.fid, true) })) : null,
    o.onremove ? h('sav-tooltip', { content: t('remove'), delay: 350 }, h('sav-button', { icon: 'x', label: t('remove'), appearance: 'ghost', size: 'sm', square: true, onclick: o.onremove })) : null,
    o.extra ? h('div.attx', o.extra) : null);
  return x;
}

/** The attachments of a post or of a piece of work, to read. */
export const attList = (files = [], links = [], o = {}) => (files.length || links.length ? h('div.atts', files.map((f) => attChip(f, o)), links.map((l) => attChip(l))) : null);

/** The empty documents of SavOffice that can be made in an assignment or a piece of work: [ext, icon, label key]. */
const BLANKS = [['savdoc', 'file-text', 'blank_doc'], ['savspr', 'table', 'blank_sheet'], ['savpre', 'presentation', 'blank_deck'], ['savwhi', 'square', 'blank_board'], ['savdia', 'workflow', 'blank_diagram'], ['savnot', 'notebook-pen', 'blank_notebook'], ['savsco', 'music', 'blank_score']];

/** The forms of the account in SavForms (same site, same account), to attach one: null when SavForms does not answer. */
async function myForms() {
  try {
    const r = await fetch(new URL('../savforms/api/?r=forms.list', location.href), { credentials: 'same-origin', headers: { Accept: 'application/json' } });
    const j = await r.json();
    return j.ok ? (j.forms || []).filter((f) => !f.archived) : null;
  } catch { return null; }
}

/**
 * Attachments to change: the files (sent to the class as soon as they are chosen, from the device or from SavDrive, or
 * made empty here in an app of SavOffice) and the links (a form of SavForms too). Returns {el, files(), links(),
 * copies(), busy()}. o: {copies (an assignment: each file can be given as a copy to each student), forms (a teacher:
 * a form of SavForms can be attached)}. The copies of a student (isCopy) stay: they cannot be taken away.
 */
export function attachBox(cid, files = [], links = [], cls = null, o = {}) {
  let F = files.map((f) => ({ ...f })), L = [...links], sending = 0;
  const list = h('div.atts'), wait = h('div.atts');
  const copyToggle = (f) => {
    const sw = h('sav-switch', { size: 'sm', checked: !!f.copy }, t('copy_each'));
    sw.addEventListener('change', () => { f.copy = sw.checked; paint(); });
    return sw;
  };
  const paint = () => list.replaceChildren(...F.map((f) => attChip(f, { onremove: f.isCopy ? null : () => { F = F.filter((x) => x !== f); paint(); }, extra: o.copies && !f.isCopy ? copyToggle(f) : null })),
    ...L.map((l) => attChip(l, () => { L = L.filter((x) => x !== l); paint(); })));
  const send = async (list, extra = {}) => {
    for (const file of list) {
      if (file.size > 25 * 1024 * 1024) { fail({ code: 'cls_file_big' }); continue; }
      const bar = h('sav-progress-bar', { value: 0, 'aria-label': file.name, style: 'width:8rem' });
      const row = h('div.att.up', h('span.attm', h('span.atti', icon('upload')), h('span.attt', h('b', file.name), bar)));
      wait.append(row);
      sending++;
      try { F.push({ ...(await upload(cid, file, (p) => { bar.value = Math.round(p * 100); })), ...extra }); paint(); } catch (e) { fail(e); } finally { sending--; row.remove(); }
    }
  };
  const input = h('input', { type: 'file', multiple: true, hidden: true });
  input.addEventListener('change', () => { const l = [...input.files]; input.value = ''; send(l); });
  const drive = window.SavOffice?.pickDrive ? btn(window.SavOffice.driveLabel(), { icon: 'hard-drive', size: 'sm', onclick: async () => { const l = await window.SavOffice.pickDrive({ multiple: true }); if (l?.length) send(l); } }) : null;
  const link = btn(t('add_link'), { icon: 'link', size: 'sm', onclick: async () => {
    let url = await ask(t('add_link'), t('link_url'), 'https://', t('add'));
    if (!url) return;
    if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
    try { new URL(url); } catch { return fail({ code: 'link_bad' }); }
    L.push({ url, title: '' });
    paint();
  } });
  // a new empty document of an app of SavOffice, made here (in an assignment: given as a copy to each student at first)
  const blank = dropBtn('file-plus', t('blank_new'), BLANKS.map(([ext, ic, k]) => [ic, t(k), async () => {
    const name = await ask(t(k), t('blank_name'), t(k + '_name'), t('create'));
    if (!name?.trim()) return;
    await send([await blankFile(ext, name.trim().replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 150))], o.copies ? { copy: true } : {});
    toast(t('blank_made'), 'success');
  }]), { text: true, appearance: 'outline', caret: true });
  // a form of SavForms (a quiz too), to answer from its link
  const form = o.forms ? btn(t('add_form'), { icon: 'clipboard-list', size: 'sm', onclick: async () => {
    const forms = await myForms();
    if (forms === null || !forms.length) {
      if (await confirm(t('forms_none_q'), t('forms_none_t'), t('forms_open'), false)) window.open(new URL('../savforms/', location.href).href, '_blank', 'noopener');
      return;
    }
    const pick = h('div.flist', forms.slice(0, 100).map((f) => h('button.frow', { type: 'button', onclick: () => {
      if (!L.some((l) => l.url === formUrl(f.id))) L.push({ url: formUrl(f.id), title: f.title || t('form') });
      paint();
      d.hide();
    } }, h('span.atti', { style: f.color ? `color:${f.color}` : '' }, icon('clipboard-list')), h('span.attt', h('b', f.title || t('form')),
      h('small', [f.quiz ? t('form_quiz') : null, t('form_questions', { n: f.questions }), t('form_state_' + (f.state || 'open'))].filter(Boolean).join(' · '))))));
    const d = dialog({ title: t('add_form'), width: '30rem', body: h('div.form', h('p.muted.small', t('add_form_t')), pick), actions: [{ label: t('cancel') }] });
  } }) : null;
  // where the files go: the SavDrive of who uploads them (api lib/drive.php)
  const note = cls ? h('small.muted.drivenote', icon('hard-drive'), t('drive_note', { name: [cls.name, cls.section].filter(Boolean).join(' – ') })) : null;
  const el = h('div.attbox', list, wait, h('div.prow.wrap', btn(t('upload'), { icon: 'paperclip', size: 'sm', onclick: () => input.click() }), drive, blank, form, link, input), note);
  // files dropped on the box are sent too
  el.addEventListener('dragover', (e) => { if (e.dataTransfer?.types?.includes('Files')) { e.preventDefault(); el.classList.add('drag'); } });
  el.addEventListener('dragleave', () => el.classList.remove('drag'));
  el.addEventListener('drop', (e) => { if (!e.dataTransfer?.files?.length) return; e.preventDefault(); el.classList.remove('drag'); send([...e.dataTransfer.files]); });
  paint();
  return { el, files: () => F.map((f) => f.fid), links: () => L, copies: () => F.filter((f) => f.copy && !f.isCopy).map((f) => f.fid), busy: () => sending > 0 };
}

// ------------------------------------------------------------------ comments

/** «Report»: the window shared by the apps of SavOffice (a member reports what somebody else wrote: api report.add). */
export const report = (body, what) => reportDialog({ send: (b) => api('report.add', { ...body, ...b }), signedIn: true, what });

/** The suspension of something by the administrators, as its author reads it (why). */
export const suspension = (s, key) => (s ? h('sav-alert.susp', { variant: 'danger' }, icon('ban', { slot: 'icon' }), t(key, { why: s.note || t('no_why') })) : null);

/**
 * A comment: who, when, the words; its menu: hidden from the students or shown again (the teachers), reported (who did
 * not write it), deleted (who wrote it and the teachers). Hidden: the students no longer see it, its author and the
 * teachers see it marked; suspended by the administrators: only its author sees it, with why.
 */
function comment(k, ondelete, onchange) {
  const items = [
    k.canHide ? [k.hidden ? 'eye' : 'eye-off', t(k.hidden ? 'show_students' : 'hide_students'), async () => { await api('cls.hide', { id: k.id, on: !k.hidden }); k.hidden = !k.hidden; toast(t(k.hidden ? 'hidden_done' : 'shown_done'), 'success'); onchange(); }] : null,
    !k.mine ? ['flag', t('report'), () => report({ kind: 'comment', id: k.id }, t('what_comment'))] : null,
    k.canDelete ? '-' : null,
    k.canDelete ? ['trash', t('delete'), async () => { if (!(await confirm(t('del_comment_q'), t('del_comment_t'), t('delete')))) return; await api('cls.comment.delete', { id: k.id }); ondelete(); }, { danger: true }] : null,
  ].filter(Boolean).filter((x, i, a) => !(x === '-' && (i === 0 || i === a.length - 1)));
  return h('div.cmt', { class: k.hidden ? 'ishidden' : '' }, who({ name: k.by, picture: k.picture }, 28), h('div.cmtb', h('div.cmth', h('b', k.by), h('small.muted', when(k.at)),
    k.hidden ? h('sav-badge.hidtag', { variant: 'neutral', appearance: 'soft', pill: true, title: t('hidden_by_teacher') }, icon('eye-off'), ' ', t('hidden_students')) : null), h('p', k.body), suspension(k.suspended, 'suspended_post')),
    items.length ? dropBtn('more-vertical', t('more'), items, { placement: 'bottom-end', caret: false }) : null);
}

/**
 * The comments of a post, with the field to add one. o.private: the private comments of an assignment (o.student: the
 * student they are with, for a teacher); o.open: shown at once (otherwise behind "N comments"); o.readOnly: an archived class.
 */
export function comments(pid, list, o = {}) {
  let L = [...list];
  const box = h('div.cmts');
  const field = h('sav-textarea', { placeholder: t(o.private ? 'private_ph' : 'comment_ph'), rows: 1, resize: 'auto', maxlength: 4000, 'aria-label': t(o.private ? 'private_ph' : 'comment_ph') });
  const sendB = h('sav-tooltip', { content: t('send'), delay: 350 }, h('sav-button', { icon: 'send-horizontal', label: t('send'), appearance: 'ghost', variant: 'primary', size: 'sm', square: true }));
  const send = async () => {
    const body = String(field.value || '').trim();
    if (!body) return;
    const r = await api('cls.comment', { pid, body, private: !!o.private, student: o.student || undefined });
    L.push(r.comment);
    field.value = '';
    paint(true);
  };
  sendB.firstChild.addEventListener('click', () => send().catch(fail));
  field.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); send().catch(fail); } });
  let open = !!o.open || o.private;
  const paint = (opened) => {
    if (opened) open = true;
    const shown = open ? L : L.slice(-1);
    put(box,
      !open && L.length > 1 ? h('sav-button.cmore', { appearance: 'ghost', size: 'sm', icon: 'message-square', onclick: () => paint(true) }, t('comments_n', { n: L.length })) : null,
      ...shown.map((k) => comment(k, () => { L = L.filter((x) => x !== k); paint(); }, () => paint())),
      o.readOnly ? null : h('div.cmtf', field, sendB));
  };
  paint();
  return box;
}

// ------------------------------------------------------------------ writing a post

/** The due moment as the two fields show it: [YYYY-MM-DD, HH:MM] in this device's time. */
const parts = (iso) => { if (!iso) return ['', '']; const d = new Date(iso), p = (n) => String(n).padStart(2, '0'); return [`${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`, `${p(d.getHours())}:${p(d.getMinutes())}`]; };
const stop = (n) => { n.addEventListener('keydown', (e) => e.stopPropagation()); return n; };

/**
 * The window that writes (or changes) an announcement, an assignment or a material of a class. done(pid) after saving.
 * kind: post | work | material; post: the one to change; topics: the topics already used in the class.
 */
export function postDialog(cls, kind, post = null, topics = [], done = () => {}, wtype0) {
  const work = kind === 'work', ann = kind === 'post';
  // what kind of work: an assignment, a written test, an exercise, an oral test, a project (they all work alike)
  const wt0 = post?.wtype || wtype0 || 'assignment';
  const wtype = work ? select(t('work_type'), WORK_TYPES.map((w) => [w, t('wt_' + w)]), wt0, null, { size: 'md' }) : null;
  const title = ann ? null : h('sav-input', { label: t(work ? 'work_title' : 'mat_title'), value: post?.title || '', maxlength: 200, required: true });
  const body = h('sav-textarea', { label: t(ann ? 'ann_body' : 'instructions'), value: post?.body || '', rows: ann ? 5 : 4, resize: 'auto', maxlength: 60000, placeholder: t(ann ? 'ann_ph' : work ? 'instructions_ph' : 'mat_ph') });
  const topic = ann ? null : h('sav-input', { label: t('topic'), value: post?.topic || '', maxlength: 80, placeholder: t('topic_ph') });
  // the topics already used in the class, one press away
  const topicList = ann || !topics.length ? null : h('div.prow.wrap.tchips', topics.slice(0, 12).map((x) => h('sav-chip', { size: 'sm', onclick: () => { topic.value = x; } }, x)));
  const [d0, t0] = parts(post?.due);
  // the times in 24 hours with two digits (08:00), as the app writes them everywhere, whatever the page's language
  const HM = { 'hour-cycle': '24' };
  const due = work ? stop(h('sav-date-picker', { 'sheet-on-mobile': true, label: t('due'), value: d0, clearable: true })) : null;
  const time = work ? stop(h('sav-time-picker', { ...HM, 'sheet-on-mobile': true, label: t('due_time'), value: t0 || '', step: 5, clearable: true, placeholder: '23:59' })) : null;
  const pts = post?.points ?? (post ? null : 10);
  const POINTS = [['', t('no_grade')], ['10', '10'], ['30', '30'], ['100', '100'], ['custom', t('points_other')]];
  const pv = pts === null ? '' : ['10', '30', '100'].includes(String(pts)) ? String(pts) : 'custom';
  const points = work ? select(t('points'), POINTS, pv, () => { other.hidden = points.value !== 'custom'; }, { size: 'md', help: t('points_t') }) : null;
  const other = work ? h('sav-number-input', { label: t('points_max'), value: pv === 'custom' ? pts : 20, min: 1, max: 1000, step: 1, size: 'md', hidden: pv !== 'custom' }) : null;
  const att = attachBox(cls.cid, post?.files || [], post?.links || [], cls, { copies: work, forms: true });
  // when the students see the assignment (opens: empty = at once) and when it closes to changes (closes: empty = never),
  // and what they see once it is closed
  const [o0, ot0] = parts(post?.opens), [c0, ct0] = parts(post?.closes);
  const opensD = work ? stop(h('sav-date-picker', { 'sheet-on-mobile': true, label: t('opens'), value: o0, clearable: true, placeholder: t('opens_now') })) : null;
  const opensT = work ? stop(h('sav-time-picker', { ...HM, 'sheet-on-mobile': true, label: t('at_time'), value: ot0 || '', step: 5, clearable: true, placeholder: '08:00' })) : null;
  const closesD = work ? stop(h('sav-date-picker', { 'sheet-on-mobile': true, label: t('closes'), value: c0, clearable: true, placeholder: t('closes_never') })) : null;
  const closesT = work ? stop(h('sav-time-picker', { ...HM, 'sheet-on-mobile': true, label: t('at_time'), value: ct0 || '', step: 5, clearable: true, placeholder: '23:59' })) : null;
  const afterClose = work ? select(t('after_close'), [['readonly', t('after_readonly')], ['hidden', t('after_hidden')]], post?.afterClose || 'readonly', null, { size: 'md' }) : null;
  const atDue = work ? h('sav-chip', { size: 'sm', onclick: () => { if (!due.value) return fail({ code: 'due_first' }); closesD.value = due.value; closesT.value = time.value || '23:59'; } }, icon('clock'), ' ', t('close_at_due')) : null;
  const schedule = work ? fold(t('schedule'), !!(post?.opens || post?.closes), h('div.form',
    h('p.muted.small', t('schedule_t')),
    h('div.grid2', opensD, opensT), h('div.grid2', closesD, closesT), h('div.prow.wrap', atDue), afterClose,
    post?.force ? h('sav-alert', { variant: 'warning' }, t(post.force === 'open' ? 'forced_open_note' : 'forced_closed_note')) : null)) : null;
  const momentOf = (d, tm, dflt) => (d.value ? new Date(`${d.value}T${tm.value || dflt}:00`).toISOString() : null);
  const notify = post ? null : h('sav-switch', { checked: true, size: 'sm' }, t('notify_students'));
  const titleOf = { post: post ? 'edit_ann' : 'new_ann', work: post ? 'edit_work' : 'new_work', material: post ? 'edit_mat' : 'new_mat' }[kind];
  const heading = work && wt0 !== 'assignment' ? (post ? t('edit_typed', { type: t('wt_' + wt0) }) : t('new_wt_' + wt0)) : t(titleOf);
  // the version of the post as it was read: changed by another teacher meanwhile, the save is refused (cls_conflict) and
  // says so; pressed again, it keeps this version over theirs
  let version = post?.version;
  const d = dialog({ title: heading, width: '40rem', cls: 'keep',
    body: h('div.form', work ? h('div.grid2', title, wtype) : title, body, work ? h('div.grid3', due, time, h('div', points, other)) : null, schedule, topic, topicList, h('div', h('span.flabel', t('attachments')), att.el, work ? h('small.muted.drivenote', icon('copy'), t('copy_each_t')) : null), notify),
    actions: [{ label: t('cancel') }, { label: t(post ? 'save' : ann ? 'publish' : 'assign_btn_' + kind), primary: true, icon: post ? null : 'send', run: async () => {
      if (att.busy()) throw Object.assign(new Error(), { code: 'uploading' });
      let dueIso = null;
      if (work && due.value) dueIso = new Date(`${due.value}T${time.value || '23:59'}:00`).toISOString();
      else if (work && time.value) throw Object.assign(new Error(), { code: 'due_day' });
      const p = work ? (points.value === 'custom' ? Math.round(+other.value || 0) || null : points.value ? +points.value : null) : null;
      let opens = null, closes = null;
      if (work) {
        if ((!opensD.value && opensT.value) || (!closesD.value && closesT.value)) throw Object.assign(new Error(), { code: 'due_day' });
        opens = momentOf(opensD, opensT, '08:00');
        closes = momentOf(closesD, closesT, '23:59');
        if (opens && closes && Date.parse(closes) <= Date.parse(opens)) throw Object.assign(new Error(), { code: 'cls_times' });
      }
      let r;
      try {
        r = await api('cls.post', { cid: cls.cid, pid: post?.pid, version, kind, title: title?.value || '', body: body.value, topic: topic?.value || '', due: dueIso, points: p, links: att.links(), files: att.files(), notify: notify?.checked,
          ...(work ? { opens, closes, afterClose: afterClose.value, copies: att.copies(), wtype: wtype.value || 'assignment' } : {}) });
      } catch (e) {
        if (e.code === 'cls_conflict') { version = e.data?.version; if (d.primary) d.primary.textContent = t('save_anyway'); }
        throw e;
      }
      toast(t(post ? 'saved' : ann ? 'published' : opens && Date.parse(opens) > Date.now() ? 'scheduled_toast' : 'assigned'), 'success');
      done(r.pid);
    } }] });
  requestAnimationFrame(() => (title || body).focus?.());
}

/** The line under a title: who, when, and for an assignment the due moment and the points. */
export function meta(p) {
  return h('div.pmeta', p.kind === 'work' && p.wtype && p.wtype !== 'assignment' ? h('span.wtype', t('wt_' + p.wtype)) : null, h('span', p.by || t('teacher')), h('span', when(p.created)), p.updated && p.updated !== p.created && Date.parse(p.updated) - Date.parse(p.created) > 60000 ? h('span', t('edited')) : null,
    p.kind === 'work' ? h('span', p.due ? t('due_on', { when: moment(p.due) }) : t('no_due')) : null, p.kind === 'work' && p.points ? h('span', t('points_n', { n: p.points })) : null, workState(p));
}

/**
 * Where an assignment stands, when it is not simply open: opens later (scheduled), open until a moment, closed, and
 * whether a teacher opened or closed it by hand. null for the others.
 */
export function workState(p) {
  if (p.kind !== 'work' || !p.state) return null;
  const b = (variant, ic, text) => h('sav-badge.wstate', { variant, appearance: 'soft', pill: true }, icon(ic), ' ', text);
  if (p.state === 'scheduled') return b('warning', 'calendar-clock', p.opens ? t('opens_on', { when: moment(p.opens) }) : t('state_scheduled'));
  if (p.state === 'closed') return b('neutral', 'lock', t(p.force === 'closed' ? 'closed_by_hand' : 'state_closed') + (p.afterClose === 'hidden' ? ' · ' + t('hidden_short') : ''));
  if (p.force === 'open') return b('success', 'lock-open', t('opened_by_hand'));
  if (p.closes) return b('neutral', 'clock', t('closes_on', { when: moment(p.closes) }));
  return null;
}

/** Open now, close now, back to its times: an assignment by hand (its teachers). */
async function setState(p, op, reload) {
  if (op === 'close' && !(await confirm(t('close_now_q'), t(p.afterClose === 'hidden' ? 'close_now_hidden_t' : 'close_now_t'), t('close_now'), false))) return;
  const r = await api('cls.state', { pid: p.pid, op });
  toast(t('state_now_' + r.state), 'success');
  reload();
}
export const stateItems = (p, reload) => p.kind !== 'work' ? [] : [
  p.state !== 'open' ? ['lock-open', t('open_now'), () => setState(p, 'open', reload)] : null,
  p.state !== 'closed' ? ['lock', t('close_now'), () => setState(p, 'close', reload)] : null,
  p.force ? ['calendar-clock', t('back_to_times'), () => setState(p, 'auto', reload)] : null,
];

