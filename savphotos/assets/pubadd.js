/**
 * SavPhotos — adding photos and videos to an album through its link, when its owner allows it (no account needed).
 * Only new files: nothing of the album can be changed or removed by who adds. A name already there gets "(2)" on the
 * server; the owner tidies up with Duplicates. The files go in pieces (as the uploads of SavDrive), one after another.
 */
import { btn, dialog, errText, h, put, toast } from './ui.js';
import { t } from './i18n.js';
import { API } from './store.js';

const NAME = 'savphotos-pub-name'; // the name a visitor gave, so the owner knows who added what (kept on this device only)
const MEDIA = /\.(heic|heif|dng|cr2|cr3|crw|nef|nrw|arw|srf|sr2|raf|orf|rw2|rwl|pef|srw|3fr|iiq|x3f|erf|kdc|mrw|raw)$/i;
const isMedia = (f) => (/^(image|video)\//.test(f.type || '') && f.type !== 'image/svg+xml') || MEDIA.test(f.name);

async function call(r, query, body, binary) {
  const q = Object.entries(query).map(([k, v]) => `&${k}=${encodeURIComponent(v)}`).join('');
  const res = await fetch(`${API}?r=${r}${q}`, { method: 'POST', cache: 'no-store', credentials: 'same-origin', headers: { 'Content-Type': binary ? 'application/octet-stream' : 'application/json' }, body: binary || JSON.stringify(body) });
  let d;
  try { d = await res.json(); } catch { throw Object.assign(new Error('server'), { code: 'server' }); }
  if (!res.ok || d.ok === false) throw Object.assign(new Error(d.error), { code: d.error || 'server', data: d });
  return d;
}

/** One file, in pieces: resolves with {id, name} as the album has it (the name may have got "(2)"). */
async function sendOne(tok, file, by, onBytes) {
  const s = await call('photos.pub.add.start', {}, { t: tok, name: file.name, size: file.size, mime: file.type || '', modified: file.lastModified || null, by });
  if (s.done) return s.item;
  const step = s.chunk || 4194304;
  for (let off = 0; off < file.size;) {
    let r;
    try { r = await call('photos.pub.add.chunk', { t: tok, id: s.upload, offset: off, by }, null, file.slice(off, off + step)); } catch (e) {
      if (e.code === 'offset') { off = e.data.received; continue; } // a piece already there (sent twice): go on from where it is
      call('photos.pub.add.cancel', {}, { t: tok, id: s.upload }).catch(() => {});
      throw e;
    }
    off = Math.min(file.size, off + step);
    onBytes(off);
    if (r.done) return r.item;
  }
  throw Object.assign(new Error('server'), { code: 'server' });
}

/**
 * Sends the files chosen or dropped, saying how it goes; done(n) when it is over (n: how many arrived). First asks the
 * name to show to the owner (may stay empty), remembered on this device.
 */
export function sendToAlbum(tok, files, done) {
  const list = files.filter(isMedia), skipped = files.length - list.length;
  if (!list.length) return toast(t('pub_add_none'), 'warning');
  const name = h('sav-input', { label: t('pub_add_name'), value: localStorage.getItem(NAME) || '', maxlength: 80, autofocus: true });
  dialog({
    title: t(list.length === 1 ? 'pub_add_1' : 'pub_add_n', { n: list.length }), width: '28rem',
    body: h('div.form', h('p.muted', t('pub_add_t')), h('div', name, h('small.muted', t('pub_add_name_t'))), skipped ? h('p.muted.small', t(skipped === 1 ? 'pub_add_skipped_1' : 'pub_add_skipped', { n: skipped })) : null),
    actions: [{ label: t('cancel') }, { label: t('pub_add_go'), primary: true, icon: 'upload', run: () => { const by = String(name.value || '').trim().slice(0, 80); localStorage.setItem(NAME, by); setTimeout(() => run(tok, list, by, done), 0); } }],
  });
}

async function run(tok, list, by, done) {
  const total = list.reduce((s, f) => s + f.size, 0) || 1;
  let sent = 0, ok = 0, stop = false;
  const bar = h('sav-progress-bar', { value: 0, label: t('pub_adding') }), line = h('p.muted.small'), errs = h('ul.pub-errs');
  const d = dialog({ title: t('pub_adding'), width: '28rem', body: h('div.form', bar, line, errs), actions: [{ label: t('stop'), run: () => { stop = true; } }] });
  for (const [i, f] of list.entries()) {
    if (stop || !d.isConnected) break;
    line.textContent = t('pub_adding_n', { i: i + 1, n: list.length, name: f.name });
    try {
      await sendOne(tok, f, by, (b) => { bar.value = Math.round(((sent + b) / total) * 100); });
      ok++;
    } catch (e) {
      errs.append(h('li', h('b', f.name), ' — ', e.code === 'quota' ? t('pub_add_full') : e.code === 'not_found' ? t('pub_add_closed') : errText(e)));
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

/** The button of the public page: chooses photos and videos of the device, then sends them. */
export function addButton(tok, done) {
  return btn(h('span.lbl', t('pub_add')), { icon: 'image-plus', size: 'sm', variant: 'primary', appearance: 'solid', label: t('pub_add'), onclick: () => {
    const i = h('input', { type: 'file', multiple: true, accept: 'image/*,video/*,.heic,.heif', style: 'display:none' });
    i.addEventListener('change', () => { const fs = [...i.files]; i.remove(); if (fs.length) sendToAlbum(tok, fs, done); });
    document.body.append(i);
    i.click();
  } });
}
