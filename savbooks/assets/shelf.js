/**
 * The shelf «To read»: e-books of other people, kept as they are and only for who added them (epub.* of the API, never
 * shared). The file is checked here before it leaves the browser (readEpub: damaged files and DRM are refused), travels in
 * pieces, and the last ones read stay on the device too, to be read without a connection. Without an account an EPUB is read
 * for this visit only, and leaves the browser never.
 */
import { btn, confirm, dialog, errText, fail, h, icon, primary, tile, toast } from './ui.js';
import { getLang, t } from './i18n.js';
import { S, api, keep, offline, places } from './store.js';
import { go } from './account.js';
import { pickFile } from './actions.js';
import { EPUB_MAX, epubThumb, readEpub } from './epub.js';
import { BOOK, drawCover } from './book.js';
import { waiting } from './marks.js';
import { DEFAULTS } from './settings.js';
import { download, fileName, readFile } from './files.js';

const KEPT = 12; // files kept on the device
const guests = new Map(); // guest-… → file: the EPUBs of a visit without an account
const hex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
const err = (code) => Object.assign(new Error(code), { code });

/** A copy on this device, for reading offline and for opening at once; only the last ones. */
async function store(id, blob) {
  if (!offline.on()) return;
  await offline.put('epub:' + id, { blob });
  const have = [];
  for (const k of (await offline.keys()).filter((x) => x.includes(':epub:')).map((x) => x.split(':epub:')[1])) have.push([k, (await offline.get('epub:' + k))?.at || 0]);
  for (const [k] of have.sort((a, b) => b[1] - a[1]).slice(KEPT)) await offline.drop('epub:' + k);
}
/** The e-books that can be read now without a connection. */
export const onDevice = async () => new Set((await offline.keys()).filter((x) => x.includes(':epub:')).map((x) => x.split(':epub:')[1]));

/** An e-book of the shelf, ready for the reader (shelfBook in reader.js). */
export async function openEpub(id) {
  if (id.startsWith('guest-')) {
    const blob = guests.get(id);
    if (!blob) throw err('guest_gone');
    const book = await readEpub(await blob.arrayBuffer());
    return { epub: { id, title: book.title || blob.name.replace(/\.epub$/i, ''), read: null }, blob, book, guest: true };
  }
  let epub;
  try { epub = (await api('epub.get', undefined, { doc: id })).epub; } catch (e) {
    epub = e.code === 'network' ? ((await offline.get('list'))?.epubs || []).find((x) => x.id === id) : null;
    if (!epub) throw e.code === 'network' ? err('offline_missing') : e;
    S.offline = true;
  }
  let blob = (await offline.get('epub:' + id))?.blob;
  if (!blob || blob.size !== epub.bytes) {
    const r = await fetch(`api/?r=epub.file&doc=${encodeURIComponent(id)}`, { cache: 'no-store' }).catch(() => null);
    if (!r) throw err('offline_missing');
    if (!r.ok) throw err((await r.json().catch(() => ({}))).error || 'server');
    blob = await r.blob();
    if (blob.size !== epub.bytes) throw err('network');
  }
  store(id, blob); // also when it was there: it becomes the last one read
  return { epub, blob, book: await readEpub(await blob.arrayBuffer()), guest: false };
}

/** Sends a file to the account; answers {id, same} (same: it was already on the shelf). */
async function send(file, step) {
  if (file.size > EPUB_MAX) throw err('file_too_big');
  const buf = await file.arrayBuffer(), book = await readEpub(buf), title = (book.title || file.name.replace(/\.epub$/i, '')).slice(0, 200);
  try {
    if (!S.user) { const id = 'guest-' + hex(crypto.getRandomValues(new Uint8Array(8))); guests.set(id, file); return { id, title }; }
    const cover = await epubThumb(book, async () => { const bk = { ...BOOK, author: book.author }; return drawCover(document.createElement('canvas'), { title, sub: '', author: book.author, series: '', seriesNo: '' }, bk, { ...DEFAULTS, book: bk }, null, 0.2); }).catch(() => '');
    const hash = hex(new Uint8Array(await crypto.subtle.digest('SHA-256', buf))), r = await api('epub.start', { title, author: book.author.slice(0, 200), bytes: file.size, hash, cover });
    if (!r.same) {
      for (let n = 0; n * r.part < file.size; n++) {
        step?.(n * r.part / file.size);
        for (let k = 0; ; k++) {
          const x = await fetch(`api/?r=epub.part&doc=${r.id}&n=${n}`, { method: 'POST', headers: { 'X-CSRF-Token': S.csrf, 'Content-Type': 'application/octet-stream' }, body: buf.slice(n * r.part, (n + 1) * r.part) }).catch(() => null);
          if (x?.ok) break;
          // a connection that comes and goes: twice more, then it is said
          if ((x && x.status < 500) || k === 2) throw err(x ? (await x.json().catch(() => ({}))).error || 'server' : 'network');
          await new Promise((ok) => setTimeout(ok, 800 * (k + 1)));
        }
      }
      await api('epub.done', { doc: r.id });
    }
    await store(r.id, new Blob([buf], { type: 'application/epub+zip' })).catch(() => {});
    return { id: r.id, title, same: r.same };
  } finally { book.close(); }
}

/** Adds files to the shelf: one opens at once, more than one are found there. */
export async function addEpubs(files) {
  const bar = h('sav-progress-bar', { value: 0, max: 100, style: '--height:5px;margin-top:.5rem', label: t('ep_adding') }), note = toast(t('ep_adding'), 'neutral', { duration: 0 });
  note?.append?.(bar);
  const done = [];
  try {
    for (const [i, f] of files.entries()) {
      try { done.push(await send(f, (x) => { bar.value = Math.round((i + x) / files.length * 100); })); } catch (e) { if (files.length === 1) throw e; toast(`${f.name}: ${errText(e)}`, 'danger', { duration: 8000 }); }
    }
  } finally { note?.remove(); }
  if (!done.length) return;
  if (files.length === 1) { if (done[0].same) toast(t('ep_same'), 'neutral'); go('#/e/' + done[0].id); } else { toast(t('ep_added', { n: done.length }), 'success'); go('#/reading'); }
}
export async function pickEpubs() { const l = await pickFile('.epub,application/epub+zip', true); if (l.length) await addEpubs(l); }

/** An EPUB can be read as it is or become a book to write: 'read', 'write' or null (closed). */
export const askEpub = (name) => new Promise((ok) => {
  let out = null;
  const pick = (v) => { out = v; d.hide(); };
  const card = (v, ic, label, text) => tile(label, () => pick(v), { class: 'epask' }, icon(ic), h('div', h('b', label), h('small', text)));
  const d = dialog({ title: name, width: '30rem', body: h('div.stack', card('read', 'book-open', t('ep_read'), t(S.user ? 'ep_read_t' : 'ep_read_g')), card('write', 'pencil', t('ep_write'), t('ep_write_t'))), actions: [{ label: t('cancel') }], onclose: () => ok(out) });
});
/** A copy to write: the conversion of «Open a file». The e-book on the shelf does not change. */
export async function copyToWrite(blob, title) {
  const note = toast(t('importing'), 'neutral', { duration: 0 });
  try { go('#/d/' + await keep(await readFile(new File([blob], title.replace(/[/\\]/g, ' ') + '.epub')), { guest: !S.user })); } finally { note.remove(); }
}

// ------------------------------------------------------------------ in the home

const size = (n) => `${(n / 1048576).toFixed(n < 10485760 ? 1 : 0)} MB`.replace('.', getLang() === 'it' ? ',' : '.');
/** How much is read: the place on this device when the account does not know it yet. */
const progress = (e) => {
  const here = places.get(e.id), read = here && (here.dirty || !e.read || here.at > Date.parse(e.read.at)) ? here : e.read;
  const x = !read ? t('ep_new') : t(read.pct >= 9950 ? 'rr_done' : 'rr_at', { n: Math.max(1, Math.round(read.pct / 100)) });
  return x[0].toUpperCase() + x.slice(1);
};
const fileOf = async (e) => { const got = (await offline.get('epub:' + e.id))?.blob; if (got) return got; const r = await fetch(`api/?r=epub.file&doc=${e.id}`).catch(() => null); if (!r?.ok) throw err(r ? 'server' : 'network'); return r.blob(); };

/** The card of an e-book. o: {reload, more(items, label)} from the home. */
export function epubCard(e, { reload, more }) {
  const items = () => [['book-open', t('rr_read'), () => go('#/e/' + e.id)],
    ['download', t('bk_epub'), async () => download(await fileOf(e), fileName(e.title, 'epub'))],
    ['pencil', t('ep_copy'), async () => copyToWrite(await fileOf(e), e.title)], '-',
    ['trash-2', t('ep_remove'), async () => {
      if (!(await confirm(t('ep_remove'), t('ep_remove_t', { name: e.title }), t('ep_remove')))) return;
      await api('epub.delete', { doc: e.id });
      await offline.drop('epub:' + e.id);
      places.drop(e.id);
      waiting.drop(e.id);
      toast(t('ep_removed', { name: e.title }), 'neutral');
      reload();
    }, { danger: true }]];
  const pic = h('div.covmini.epcov', e.cover ? h('img', { src: `api/?r=epub.cover&doc=${e.id}`, alt: '', loading: 'lazy', onerror: (x) => x.currentTarget.replaceWith(icon('book')) }) : icon('book'));
  return tile(e.title, (x) => { if (!x.target.closest?.('sav-dropdown')) go('#/e/' + e.id); }, { class: 'card' + (e.away ? ' away' : '') },
    h('div.cthumb', pic), h('div.cinfo', h('div', h('b', e.title), h('small', [progress(e), e.author, e.away ? t('not_offline') : null].filter(Boolean).join(' · '))), more(items, e.title)));
}
export const shelfNote = (n, bytes) => h('p.muted.small.tnote', n ? t('ep_shelf_n', { n, size: size(bytes) }) + ' ' : '', t('ep_shelf_t'));
export const addBtn = (o = {}) => (o.big ? primary : btn)(t('ep_add'), { icon: 'file-up', ...(o.big ? {} : { size: 'sm', appearance: 'outline', variant: 'neutral' }), onclick: () => { pickEpubs().catch(fail); } });
