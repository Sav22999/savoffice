/**
 * What posts and pieces of work share: their attachments (files kept by the class, links), the comments under them, and
 * the window that writes an announcement, an assignment or a material.
 */
import { ask, btn, confirm, dialog, fail, h, icon, iconBtn, put, select, toast } from './ui.js';
import { moment, t, when } from './i18n.js';
import { api, fileUrl, size, upload } from './store.js';
import { who } from './shell.js';

const FILE_ICON = (type, name) => (/^image\//.test(type) ? 'image' : type === 'application/pdf' || /\.pdf$/i.test(name) ? 'file-text' : /^video\//.test(type) ? 'video' : /^audio\//.test(type) ? 'audio-lines' : /sheet|excel|csv|savspr/i.test(type + name) ? 'table' : /presentation|powerpoint|savpre/i.test(type + name) ? 'presentation' : /zip|compressed/.test(type) ? 'archive' : 'file');
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };

/** One attachment, to open: a file of the class (opened in a new tab, or downloaded) or a link. */
export function attChip(a, onremove) {
  const isFile = !!a.fid;
  const label = isFile ? a.name : a.title || host(a.url);
  const sub = isFile ? size(a.bytes || 0) : host(a.url);
  const href = isFile ? fileUrl(a.fid) : a.url;
  const x = h('div.att', h('a.attm', { href, target: '_blank', rel: 'noopener noreferrer', title: label }, h('span.atti', icon(isFile ? FILE_ICON(a.type || '', a.name || '') : 'link')), h('span.attt', h('b', label), h('small', sub))),
    isFile && !onremove ? h('sav-tooltip', { content: t('download'), delay: 350 }, h('sav-button', { icon: 'download', label: t('download'), appearance: 'ghost', size: 'sm', square: true, href: fileUrl(a.fid, true) })) : null,
    onremove ? h('sav-tooltip', { content: t('remove'), delay: 350 }, h('sav-button', { icon: 'x', label: t('remove'), appearance: 'ghost', size: 'sm', square: true, onclick: onremove })) : null);
  return x;
}

/** The attachments of a post or of a piece of work, to read. */
export const attList = (files = [], links = []) => (files.length || links.length ? h('div.atts', files.map((f) => attChip(f)), links.map((l) => attChip(l))) : null);

/**
 * Attachments to change: the files (sent to the class as soon as they are chosen, from the device or from SavDrive) and
 * the links. Returns {el, files(), links(), busy()}.
 */
export function attachBox(cid, files = [], links = [], cls = null) {
  let F = [...files], L = [...links], sending = 0;
  const list = h('div.atts'), wait = h('div.atts');
  const paint = () => list.replaceChildren(...F.map((f) => attChip(f, () => { F = F.filter((x) => x !== f); paint(); })), ...L.map((l) => attChip(l, () => { L = L.filter((x) => x !== l); paint(); })));
  const send = async (list) => {
    for (const file of list) {
      if (file.size > 25 * 1024 * 1024) { fail({ code: 'cls_file_big' }); continue; }
      const bar = h('sav-progress-bar', { value: 0, 'aria-label': file.name, style: 'width:8rem' });
      const row = h('div.att.up', h('span.attm', h('span.atti', icon('upload')), h('span.attt', h('b', file.name), bar)));
      wait.append(row);
      sending++;
      try { F.push(await upload(cid, file, (p) => { bar.value = Math.round(p * 100); })); paint(); } catch (e) { fail(e); } finally { sending--; row.remove(); }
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
  // where the files go: the SavDrive of who uploads them (api lib/drive.php)
  const note = cls ? h('small.muted.drivenote', icon('hard-drive'), t('drive_note', { name: [cls.name, cls.section].filter(Boolean).join(' – ') })) : null;
  const el = h('div.attbox', list, wait, h('div.prow.wrap', btn(t('upload'), { icon: 'paperclip', size: 'sm', onclick: () => input.click() }), drive, link, input), note);
  // files dropped on the box are sent too
  el.addEventListener('dragover', (e) => { if (e.dataTransfer?.types?.includes('Files')) { e.preventDefault(); el.classList.add('drag'); } });
  el.addEventListener('dragleave', () => el.classList.remove('drag'));
  el.addEventListener('drop', (e) => { if (!e.dataTransfer?.files?.length) return; e.preventDefault(); el.classList.remove('drag'); send([...e.dataTransfer.files]); });
  paint();
  return { el, files: () => F.map((f) => f.fid), links: () => L, busy: () => sending > 0 };
}

// ------------------------------------------------------------------ comments

/** A comment: who, when, the words; × for who wrote it and for the teachers. */
function comment(k, ondelete) {
  return h('div.cmt', who({ name: k.by, picture: k.picture }, 28), h('div.cmtb', h('div.cmth', h('b', k.by), h('small.muted', when(k.at))), h('p', k.body)),
    k.canDelete ? iconBtn('trash-2', t('delete'), async () => { if (!(await confirm(t('del_comment_q'), t('del_comment_t'), t('delete')))) return; await api('cls.comment.delete', { id: k.id }); ondelete(); }) : null);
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
      ...shown.map((k) => comment(k, () => { L = L.filter((x) => x !== k); paint(); })),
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
export function postDialog(cls, kind, post = null, topics = [], done = () => {}) {
  const work = kind === 'work', ann = kind === 'post';
  const title = ann ? null : h('sav-input', { label: t(work ? 'work_title' : 'mat_title'), value: post?.title || '', maxlength: 200, required: true });
  const body = h('sav-textarea', { label: t(ann ? 'ann_body' : 'instructions'), value: post?.body || '', rows: ann ? 5 : 4, resize: 'auto', maxlength: 60000, placeholder: t(ann ? 'ann_ph' : work ? 'instructions_ph' : 'mat_ph') });
  const topic = ann ? null : h('sav-input', { label: t('topic'), value: post?.topic || '', maxlength: 80, placeholder: t('topic_ph') });
  // the topics already used in the class, one press away
  const topicList = ann || !topics.length ? null : h('div.prow.wrap.tchips', topics.slice(0, 12).map((x) => h('sav-chip', { size: 'sm', onclick: () => { topic.value = x; } }, x)));
  const [d0, t0] = parts(post?.due);
  const due = work ? stop(h('sav-date-picker', { 'sheet-on-mobile': true, label: t('due'), value: d0, clearable: true })) : null;
  const time = work ? stop(h('sav-time-picker', { 'sheet-on-mobile': true, label: t('due_time'), value: t0 || '', step: 5, clearable: true, placeholder: '23:59' })) : null;
  const pts = post?.points ?? (post ? null : 10);
  const POINTS = [['', t('no_grade')], ['10', '10'], ['30', '30'], ['100', '100'], ['custom', t('points_other')]];
  const pv = pts === null ? '' : ['10', '30', '100'].includes(String(pts)) ? String(pts) : 'custom';
  const points = work ? select(t('points'), POINTS, pv, () => { other.hidden = points.value !== 'custom'; }, { size: 'md', help: t('points_t') }) : null;
  const other = work ? h('sav-number-input', { label: t('points_max'), value: pv === 'custom' ? pts : 20, min: 1, max: 1000, step: 1, size: 'md', hidden: pv !== 'custom' }) : null;
  const att = attachBox(cls.cid, post?.files || [], post?.links || [], cls);
  const notify = post ? null : h('sav-switch', { checked: true, size: 'sm' }, t('notify_students'));
  const titleOf = { post: post ? 'edit_ann' : 'new_ann', work: post ? 'edit_work' : 'new_work', material: post ? 'edit_mat' : 'new_mat' }[kind];
  dialog({ title: t(titleOf), width: '40rem', cls: 'keep',
    body: h('div.form', title, body, work ? h('div.grid3', due, time, h('div', points, other)) : null, topic, topicList, h('div', h('span.flabel', t('attachments')), att.el), notify),
    actions: [{ label: t('cancel') }, { label: t(post ? 'save' : ann ? 'publish' : 'assign_btn_' + kind), primary: true, icon: post ? null : 'send', run: async () => {
      if (att.busy()) throw Object.assign(new Error(), { code: 'uploading' });
      let dueIso = null;
      if (work && due.value) dueIso = new Date(`${due.value}T${time.value || '23:59'}:00`).toISOString();
      else if (work && time.value) throw Object.assign(new Error(), { code: 'due_day' });
      const p = work ? (points.value === 'custom' ? Math.round(+other.value || 0) || null : points.value ? +points.value : null) : null;
      const r = await api('cls.post', { cid: cls.cid, pid: post?.pid, kind, title: title?.value || '', body: body.value, topic: topic?.value || '', due: dueIso, points: p, links: att.links(), files: att.files(), notify: notify?.checked });
      toast(t(post ? 'saved' : ann ? 'published' : 'assigned'), 'success');
      done(r.pid);
    } }] });
  requestAnimationFrame(() => (title || body).focus?.());
}

/** The line under a title: who, when, and for an assignment the due moment and the points. */
export function meta(p) {
  return h('div.pmeta', h('span', p.by || t('teacher')), h('span', when(p.created)), p.updated && p.updated !== p.created && Date.parse(p.updated) - Date.parse(p.created) > 60000 ? h('span', t('edited')) : null,
    p.kind === 'work' ? h('span', p.due ? t('due_on', { when: moment(p.due) }) : t('no_due')) : null, p.kind === 'work' && p.points ? h('span', t('points_n', { n: p.points })) : null);
}
