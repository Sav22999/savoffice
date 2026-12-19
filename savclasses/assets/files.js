/**
 * Files. .savcla is the format of SavClasses: one class, whole (its name and look, its announcements, assignments and
 * materials with their texts, links, files, due moments, points, kinds and times), to keep it or to use it again (the
 * next year, in another class, by another teacher). Never its people, their work, grades or comments. Opened again (from
 * the device, dropped on the home or from SavDrive) it becomes a new class of who opens it, with new codes: its files go
 * into their SavDrive, no email leaves. The file is only taken in, never written back.
 *
 * .savcla: a ZIP with `mimetype` (application/vnd.savclasses.class+zip, stored first), class.json
 *   {format: "savcla", version: 1, app, exported, class: {name, section, subject, room, descr, color},
 *    posts: [{kind, wtype, title, body, topic, links, due, points, pinned, opens, closes, afterClose, created,
 *             files: [{path, name, type, copy}]}]}
 * and the files of the posts as files/<n>/<name>.
 */
import { zip, unzip } from './zip.js';
import { S, api, fileUrl, upload } from './store.js';
import { confirm, fail, h, toast, unToast } from './ui.js';
import { t } from './i18n.js';
import { go } from './account.js';

export const SAVCLA = 'application/vnd.savclasses.class+zip';
const MAX = 400e6; // a .savcla read (bytes)
const MAX_FILES_BYTES = 300e6; // the files put in one
export const fileName = (title) => (String(title || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').trim().slice(0, 100) || 'class') + '.savcla';
const bad = (code) => Object.assign(new Error(code), { code });

function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

/** The class `cid` as a .savcla, downloaded: its files fetched one by one (too many bytes: the rest stays out, said). */
export async function saveSavcla(cid) {
  const wait = toast(t('cla_saving'), 'neutral', { duration: Infinity });
  try {
    const r = await api('cls.export', null, { cid });
    const parts = [['mimetype', SAVCLA, { store: true }]];
    let n = 0, bytes = 0, left = 0;
    const posts = [];
    for (const p of r.posts) {
      const files = [];
      for (const f of p.files || []) {
        if (bytes + (f.bytes || 0) > MAX_FILES_BYTES) { left++; continue; }
        const res = await fetch(fileUrl(f.fid, true), { credentials: 'same-origin' });
        if (!res.ok) { left++; continue; } // gone from SavDrive
        const data = new Uint8Array(await res.arrayBuffer());
        bytes += data.length;
        const path = `files/${++n}/${String(f.name || 'file').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').slice(0, 150)}`;
        parts.push([path, data]);
        files.push({ path, name: f.name, type: f.type, copy: !!f.copy });
      }
      posts.push({ ...p, files });
    }
    const json = { format: 'savcla', version: 1, app: 'SavClasses', exported: new Date().toISOString(), class: r.class, posts };
    parts.splice(1, 0, ['class.json', JSON.stringify(json)]);
    download(await zip(parts, SAVCLA), fileName([r.class.name, r.class.section].filter(Boolean).join(' – ')));
    unToast(wait);
    toast(left ? t('cla_saved_left', { n: left }) : t('cla_saved'), left ? 'warning' : 'success');
  } catch (e) { unToast(wait); fail(e); }
}

/** A .savcla read from a file: class.json, checked a little (the server cleans everything again), and its files. */
async function readSavcla(file) {
  if (file.size > MAX) throw bad('file_big');
  const files = await unzip(await file.arrayBuffer(), { maxFiles: 3000, maxBytes: 600e6 }).catch(() => { throw bad('file_invalid'); });
  const get = files.get('class.json');
  if (!get) throw bad('file_invalid');
  let json;
  try { json = JSON.parse(new TextDecoder().decode(await get())); } catch { throw bad('file_invalid'); }
  if (json?.format !== 'savcla' || !json.class || !Array.isArray(json.posts)) throw bad('file_invalid');
  return { json, files };
}

/**
 * A .savcla opened: a new class (cls.import), then its files sent to it one by one and attached to their posts
 * (cls.attach). A file that does not go (too big, no space left) is left out and said.
 */
export async function openFile(file) {
  if (!S.canCreate) return fail({ code: 'cls_create_closed' });
  let wait = null;
  try {
    const { json, files } = await readSavcla(file);
    const count = json.posts.reduce((a, p) => a + (p.files?.length || 0), 0);
    if (!(await confirm(t('cla_open_q'), t('cla_open_t', { name: json.class.name || '…', posts: json.posts.length, files: count }), t('cla_open'), false))) return;
    wait = toast(t('cla_opening'), 'neutral', { duration: Infinity });
    const r = await api('cls.import', { class: json.class, posts: json.posts });
    let left = 0;
    for (const [i, p] of json.posts.entries()) {
      const pid = r.pids[i];
      if (!pid || !p.files?.length) continue;
      const done = [], copies = [];
      for (const f of p.files) {
        const get = files.get(String(f.path || ''));
        if (!get) { left++; continue; }
        try {
          const up = await upload(r.cid, new File([await get()], f.name || 'file', { type: f.type || 'application/octet-stream' }));
          done.push(up.fid);
          if (f.copy) copies.push(up.fid);
        } catch { left++; }
      }
      if (done.length) await api('cls.attach', { pid, files: done, copies });
    }
    unToast(wait);
    await import('./store.js').then((m) => m.loadHome());
    toast(left ? t('cla_opened_left', { n: left }) : t('cla_opened'), left ? 'warning' : 'success');
    go('#/c/' + r.cid);
    window.SavOffice?.driveOpened?.(r.cid, '#/c/' + r.cid); // a file of SavDrive opened again: this class, not another
  } catch (e) { unToast(wait); fail(e); }
}

export function openFileDialog() {
  const i = h('input', { type: 'file', accept: '.savcla,' + SAVCLA });
  i.addEventListener('change', () => { if (i.files[0]) openFile(i.files[0]); });
  i.click();
}

/** A file given to the installed app by the system (launchQueue) or by SavDrive, kept until the classes are loaded. */
export function openPending() {
  const f = S.pendingFile;
  S.pendingFile = null;
  if (f) openFile(f);
}
