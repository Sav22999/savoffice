/**
 * SavDrive — adding to a folder through its link, when its owner allows it ("Add only", no account needed): new files and
 * new folders, in the folder open of the link. Nothing there can be changed, renamed, moved or deleted from here; a name
 * already there gets "(2)" on the server. The files go in pieces (as the uploads of the drive), one after another.
 * The same of the album links of SavPhotos (../../savphotos/assets/pubadd.js).
 */
import { btn, dialog, errText, h, put, toast } from './ui.js';
import { t } from './i18n.js';

const NAME = 'savdrive-pub-name'; // the name a visitor gave, so the owner knows who added what (kept on this device only)

async function call(r, query, body, binary) {
  const q = Object.entries(query).map(([k, v]) => `&${k}=${encodeURIComponent(v)}`).join('');
  const res = await fetch(`api/?r=${r}${q}`, { method: 'POST', cache: 'no-store', credentials: 'same-origin', headers: { 'Content-Type': binary ? 'application/octet-stream' : 'application/json' }, body: binary || JSON.stringify(body) });
  let d;
  try { d = await res.json(); } catch { throw Object.assign(new Error('server'), { code: 'server' }); }
  if (!res.ok || d.ok === false) throw Object.assign(new Error(d.error), { code: d.error || 'server', data: d });
  return d;
}

/** One file, in pieces: resolves with {id, name} as the folder has it (the name may have got "(2)"). */
async function sendOne(tok, sub, file, by, onBytes) {
  const s = await call('pub.add.start', {}, { t: tok, in: sub, name: file.name, size: file.size, mime: file.type || '', modified: file.lastModified || null, by });
  if (s.done) return s.item;
  const step = s.chunk || 4194304;
  for (let off = 0; off < file.size;) {
    let r;
    try { r = await call('pub.add.chunk', { t: tok, id: s.upload, offset: off, by }, null, file.slice(off, off + step)); } catch (e) {
      if (e.code === 'offset') { off = e.data.received; continue; } // a piece already there (sent twice): go on from where it is
      call('pub.add.cancel', {}, { t: tok, id: s.upload }).catch(() => {});
      throw e;
    }
    off = Math.min(file.size, off + step);
    onBytes(off);
    if (r.done) return r.item;
  }
  throw Object.assign(new Error('server'), { code: 'server' });
}

const nameField = () => h('sav-input', { label: t('pub_add_name'), value: localStorage.getItem(NAME) || '', maxlength: 80 });
const keepName = (f) => { const by = String(f.value || '').trim().slice(0, 80); localStorage.setItem(NAME, by); return by; };
const why = (e) => (e.code === 'quota' ? t('pub_add_full') : e.code === 'not_found' ? t('pub_add_closed') : errText(e));

/** Sends the files chosen or dropped, saying how it goes; done(n) when it is over. First asks the name to show to the owner (may stay empty). */
export function sendToFolder(tok, sub, files, done) {
  const list = files.filter((f) => f && f.size !== undefined);
  if (!list.length) return;
  const name = nameField();
  dialog({
    title: t(list.length === 1 ? 'pub_add_1' : 'pub_add_n', { n: list.length }), width: '28rem',
    body: h('div.form', h('p.muted', t('pub_add_t')), h('div', name, h('small.muted', t('pub_add_name_t')))),
    actions: [{ label: t('cancel') }, { label: t('pub_add_go'), primary: true, icon: 'upload', run: () => { const by = keepName(name); setTimeout(() => run(tok, sub, list, by, done), 0); } }],
  });
}

async function run(tok, sub, list, by, done) {
  const total = list.reduce((s, f) => s + f.size, 0) || 1;
  let sent = 0, ok = 0, stop = false;
  const bar = h('sav-progress-bar', { value: 0, label: t('pub_adding') }), line = h('p.muted.small'), errs = h('ul.pub-errs');
  const d = dialog({ title: t('pub_adding'), width: '28rem', body: h('div.form', bar, line, errs), actions: [{ label: t('stop'), run: () => { stop = true; } }] });
  for (const [i, f] of list.entries()) {
    if (stop || !d.isConnected) break;
    line.textContent = t('pub_adding_n', { i: i + 1, n: list.length, name: f.name });
    try {
      await sendOne(tok, sub, f, by, (b) => { bar.value = Math.round(((sent + b) / total) * 100); });
      ok++;
    } catch (e) {
      errs.append(h('li', h('b', f.name), ' — ', why(e)));
      if (e.code === 'quota' || e.code === 'not_found' || e.code === 'rate_limited') break; // the others would fail the same way
    }
    sent += f.size;
    bar.value = Math.round((sent / total) * 100);
  }
  if (ok) done?.(ok);
  if (!errs.children.length) { d.hide(); toast(t(ok === 1 ? 'pub_added_1' : 'pub_added_n', { n: ok }), 'success'); return; }
  line.textContent = t(ok === 1 ? 'pub_added_1' : 'pub_added_n', { n: ok });
  put(d.querySelector('sav-button[slot=footer]'), t('done'));
}

/** Add files: the files of the device, chosen in the window of the system. */
function pickFiles(tok, sub, done) {
  const i = h('input', { type: 'file', multiple: true, style: 'display:none' });
  i.addEventListener('change', () => { const fs = [...i.files]; i.remove(); if (fs.length) sendToFolder(tok, sub, fs, done); });
  document.body.append(i);
  i.click();
}
/** New folder: its name, and the name to show to the owner. */
function folderDialog(tok, sub, done) {
  const fname = h('sav-input', { label: t('name'), required: true, maxlength: 255, autofocus: true }), by = nameField();
  dialog({
    title: t('new_folder'), width: '28rem', body: h('div.form', fname, h('div', by, h('small.muted', t('pub_add_name_t')))),
    actions: [{ label: t('cancel') }, { label: t('create'), primary: true, icon: 'folder-plus', run: async () => {
      const n = String(fname.value || '').trim();
      if (!n) { fname.focus(); return false; }
      try { const r = await call('pub.folder.create', {}, { t: tok, in: sub, name: n, by: keepName(by) }); toast(t('pub_folder_made', { name: r.item.name }), 'success'); done?.(1); } catch (e) { toast(why(e), 'danger'); return false; }
    } }],
  });
}

/** The buttons of the page of the link: Add files (of the device) and New folder. */
export function addButtons(tok, sub, done) {
  const files = btn(h('span.lbl', t('pub_add')), { icon: 'upload', size: 'sm', variant: 'primary', appearance: 'solid', label: t('pub_add'), onclick: () => pickFiles(tok, sub, done) });
  const folder = btn(h('span.lbl', t('new_folder')), { icon: 'folder-plus', size: 'sm', appearance: 'outline', variant: 'neutral', label: t('new_folder'), onclick: () => folderDialog(tok, sub, done) });
  return [folder, files];
}
/** The same, as items of the menu of the right button on the page: [icon, label, run]. */
export const addMenu = (tok, sub, done) => [['folder-plus', t('new_folder'), () => folderDialog(tok, sub, done)], ['upload', t('pub_add'), () => pickFiles(tok, sub, done)]];
