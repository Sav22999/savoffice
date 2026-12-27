/**
 * Opening PDFs: from the device (the button, the drop zone, a PDF dragged anywhere on the page, the files of the system for
 * the installed app), from SavDrive (SavOffice.pickDrive, or SavDrive opening ../savpdfs/?savdrive=<id>), a new blank PDF,
 * a PDF made of pictures; and opening again a recent file.
 * A PDF opened is one of the PDFs of the account (pdf.open: name, size, pages, where the reading got to); the viewer keeps
 * it in SavDrive (SavOffice.keepInDrive), where it lives. This browser keeps a silent cache of it (offline.js).
 */
import { dialog, errText, h, select, toast, unToast } from './ui.js';
import { t } from './i18n.js';
import { S, api, setCounts } from './store.js';
import { go } from './account.js';
import { linkedDriveId, setRev } from './drive.js';
import { fileKey, looksPdf } from './engine.js';
import { lockedPdf, maybeLocked, sealPdf } from './crypt.js';
import { ROOM, getKept, keep } from './offline.js';

/** A file for the device: the browser saves it. */
export function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

/** The picker of the device: gives back the files chosen ([] when closed). dir: a whole folder (its files, with their paths). */
export function pickFiles(accept = '.pdf,application/pdf', multiple = false, dir = false) {
  return new Promise((res) => {
    const i = h('input', { type: 'file', accept: dir ? null : accept, multiple: multiple || dir || null, webkitdirectory: dir || null, style: 'position:fixed;left:-9999px' });
    let done = false;
    const end = (list) => { if (done) return; done = true; i.remove(); res(list); };
    i.addEventListener('change', () => end([...(i.files || [])]));
    i.addEventListener('cancel', () => end([]));
    document.body.append(i);
    i.click();
  });
}

const err = (code) => Object.assign(new Error(code), { code });

// ------------------------------------------------------------------ PDFs protected by a password (crypt.js)

/** The password of a PDF: asked in a window; null when it is closed. */
export function askPassword(name, wrong) {
  return new Promise((res) => {
    let out = null;
    const pw = h('sav-input', { label: t('password'), type: 'password', 'password-toggle': true, autocomplete: 'off', autofocus: true });
    dialog({ title: t('pdf_locked'), width: '26rem', body: h('div.form', h('p.muted', t('pdf_locked_t', { name })), wrong ? h('sav-alert', { variant: 'danger' }, t('pdf_wrong_pw')) : null, pw),
      actions: [{ label: t('cancel') }, { label: t('open'), primary: true, icon: 'lock', run: () => { if (!pw.value) return false; out = pw.value; } }], onclose: () => res(out) });
  });
}
/** The protected file of some bytes in clear: the one they come from, until they change. */
const SEALED = new WeakMap();
/**
 * The bytes of a file as the app works on them: {bytes, lock}. A protected PDF gives them in clear (its password is asked,
 * when it needs one) with the lock that protects them again: whatever leaves the app goes through sealed().
 */
export async function unlocked(file, name) {
  const x = maybeLocked(file) ? await lockedPdf(file) : null;
  if (!x) return { bytes: file, lock: null };
  for (let pw = ''; !(await x.open(pw));) { pw = await askPassword(name, !!pw); if (pw === null) throw Object.assign(err('cancelled'), { silent: true }); }
  const bytes = await x.plain();
  SEALED.set(bytes, file);
  return { bytes, lock: x.lock };
}
/** The PDF as it is to be saved or given: protected as its lock says (the same file when nothing changed). */
export async function sealed(bytes, lock) {
  if (!lock) return bytes;
  if (!SEALED.has(bytes)) SEALED.set(bytes, await sealPdf(bytes, lock));
  return SEALED.get(bytes);
}
export const isPdf = (f) => /\.(pdf|savpdf)$/i.test(f?.name || '') || f?.type === 'application/pdf' || f?.type === SAVPDF_TYPE;

/**
 * .savpdf, the file of SavPdfs: a ZIP with the PDF (document.pdf) and what SavPdfs knows of it (savpdf.json: its name, the
 * page where it was, the bookmarks). Opened, the PDF opens with them; any other app reads document.pdf inside.
 */
export const SAVPDF_TYPE = 'application/vnd.savpdfs.document+zip';
export async function toSavpdf(bytes, { name, page = 1, bookmarks = [] } = {}) {
  const { zip } = await import('./zip.js');
  const meta = { format: 'savpdf', version: 1, app: 'SavPdfs', exported: new Date().toISOString(), name: pdfName(name), page, bookmarks: bookmarks.map((b) => ({ page: b.page, label: b.label || '' })) };
  return zip([['savpdf.json', JSON.stringify(meta, null, 1)], ['document.pdf', bytes, { store: true }]], SAVPDF_TYPE);
}
export const savpdfName = (n) => pdfName(n).replace(/\.pdf$/i, '.savpdf');
/** The PDF and the details inside a .savpdf, or null when the bytes are not one. */
async function fromSavpdf(bytes) {
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) return null; // a ZIP starts with PK
  const { unzip, text } = await import('./zip.js');
  const files = await unzip(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), { maxFiles: 20, maxBytes: 600e6 });
  if (!files.has('document.pdf')) return null;
  let pdf = await files.get('document.pdf')();
  if (!(pdf instanceof Uint8Array)) pdf = new Uint8Array(pdf);
  // up to version 1.0.37 a save could put a .savpdf inside another one: the PDF is in the innermost
  const inner = await fromSavpdf(pdf).catch(() => null);
  if (inner) pdf = inner.bytes;
  let meta = {};
  try { meta = JSON.parse(text(await files.get('savpdf.json')())); } catch { /* the PDF alone */ }
  const page = Number.isInteger(meta.page) && meta.page > 0 ? meta.page : 1;
  const bookmarks = Array.isArray(meta.bookmarks) ? meta.bookmarks.filter((b) => Number.isInteger(b?.page) && b.page > 0).slice(0, 500).map((b) => ({ page: b.page, label: String(b.label || '').slice(0, 120) })) : [];
  return { bytes: pdf, name: typeof meta.name === 'string' ? meta.name : '', page, bookmarks };
}
/** The bytes of the PDF, whether they are a PDF or a .savpdf (as SavDrive keeps it). */
async function plainPdf(bytes) { return (await fromSavpdf(bytes).catch(() => null))?.bytes || bytes; }
/** A name for a PDF: its own, with .pdf at the end. */
export const pdfName = (n, def = 'document') => { const s = String(n || '').trim().replace(/[\\/:*?"<>|]+/g, '-') || def; return /\.pdf$/i.test(s) ? s : s + '.pdf'; };

/**
 * Opens a PDF: remembered by the account, kept on this device, then shown. from: device | drive | new; driveId: the file of
 * SavDrive it comes from (it stays linked to it). go: false to stay on this page (the edit mode opens its own copies).
 * known: {bytes, lock} of a PDF protected just now (tools.js): its password is not asked again.
 */
export async function openFile(file, { from = 'device', driveId = null, known = null } = {}) {
  if (!file) return null;
  const busy = toast(t('opening', { name: file.name }), 'neutral', { duration: 60000 });
  let bytes = null, extra = null, name = '';
  try {
    bytes = new Uint8Array(await file.arrayBuffer());
    // a .savpdf: the PDF inside, with its page and bookmarks
    // (a ZIP first: a .savpdf keeps its PDF uncompressed, so «%PDF» is found in it too)
    if (bytes[0] === 0x50 && bytes[1] === 0x4b) { extra = await fromSavpdf(bytes).catch(() => null); if (extra) bytes = extra.bytes instanceof Uint8Array ? extra.bytes : new Uint8Array(extra.bytes); }
    if (!looksPdf(bytes)) throw err('not_pdf');
    name = pdfName(extra?.name || file.name.replace(/\.savpdf$/i, '.pdf'));
    // a guest (no account, SavOffice.guest): only in memory while the page is open, nothing kept on this device
    if (!S.user) throw err('guest');
    let key = driveId ? 'drive:' + driveId : await fileKey(bytes);
    const r = await api('pdf.open', { key, name, size: bytes.length, source: from, driveId });
    key = r.file?.key || key; // a file of SavDrive the account already has under another key: that PDF, with its key
    // kept on this device (up to the room of the settings), so it opens again from the recent files
    keep(key, name, new Blob([bytes], { type: 'application/pdf' }), ROOM); // the cache of this browser (it opens again at once, also offline)
    if (driveId && file.soRev) setRev(key, file.soRev); // read from SavDrive just now (../../assets/savoffice/savoffice.js): the revision of these bytes
    setCounts(r);
    // a .savpdf brings its bookmarks (the ones not there yet) and the page where it was
    let bookmarks = r.bookmarks || [];
    if (extra) {
      for (const b of extra.bookmarks) if (!bookmarks.some((x) => x.page === b.page)) { try { bookmarks = (await api('pdf.bm.add', { file: r.file.id, page: b.page, label: b.label })).bookmarks || bookmarks; } catch { break; } }
      if (extra.page > 1) { r.file.page = extra.page; api('pdf.update', { id: r.file.id, page: extra.page }).catch(() => {}); }
    }
    S.open = { id: r.file.id, bytes, name, key, file: r.file, bookmarks, driveId, ...known };
    go('#/v/' + r.file.id);
    return r.file;
  } catch (e) {
    if (e.code === 'network' || e.code === 'unauthenticated' || e.code === 'guest') {
      // without the account (a guest, or offline): it still opens, only not remembered (a .savpdf: its PDF, at its page)
      if (!bytes || !looksPdf(bytes)) throw err('not_pdf');
      S.open = { id: 'local', bytes, name: name || pdfName(file.name), key: '', file: null, bookmarks: [], ...known };
      go('#/v/local' + (extra?.page > 1 ? '?p=' + extra.page : ''));
      return null;
    }
    toast(errText(e), 'danger');
    throw Object.assign(e, { silent: true });
  } finally { unToast(busy); }
}

/** PDFs from the device: one opens; more go into SavDrive and the account together (upload.js), in the panel of the uploads. */
export async function openDevice() {
  const fs = await pickFiles('.pdf,.savpdf,application/pdf', true);
  if (fs.length === 1) await openFile(fs[0]);
  else if (fs.length) await openMany(fs.map((file) => ({ file, path: '' })));
}
/** A folder of the device: its PDFs (also in the folders inside it) go into SavDrive, its folders made again in SavPdfs. */
export async function openFolder() {
  const fs = await pickFiles('', true, true);
  if (fs.length) await openMany(fs.map((file) => ({ file, path: (file.webkitRelativePath || '').split('/').slice(0, -1).join('/') })));
}
export const openMany = (list) => import('./upload.js').then((m) => m.importPdfs(list));
/** Files and folders dropped: [{file, path}] (read during the drop: the browser empties it right after). */
export async function droppedFiles(dt) {
  const entries = [...(dt?.items || [])].map((i) => i.webkitGetAsEntry?.()).filter(Boolean);
  if (!entries.length) return [...(dt?.files || [])].map((file) => ({ file, path: '' }));
  const out = [];
  const readAll = (d) => new Promise((ok) => { const r = d.createReader(), all = []; const more = () => r.readEntries((l) => { if (!l.length) return ok(all); all.push(...l); more(); }, () => ok(all)); more(); });
  const walk = async (e, path) => {
    if (e.isFile) out.push({ file: await new Promise((ok, no) => e.file(ok, no)), path });
    else if (e.isDirectory) for (const c of await readAll(e)) await walk(c, path ? `${path}/${e.name}` : e.name);
  };
  for (const e of entries) await walk(e, '');
  return out;
}

export async function openDrive() {
  if (!window.SavOffice?.pickDrive) return;
  const [f] = await window.SavOffice.pickDrive({ ext: ['pdf'], title: t('open_drive') });
  if (f) await openFile(f, { from: 'drive' });
}

/** A new blank PDF: how many pages and of what size. */
export function newBlank() {
  const size = select(t('page_size'), [['a4', 'A4'], ['letter', 'Letter'], ['a5', 'A5'], ['a3', 'A3']], 'a4', null);
  const turn = select(t('orientation'), [['p', t('portrait')], ['l', t('landscape')]], 'p', null);
  const pages = h('sav-number-input', { label: t('pages_n'), value: 1, min: 1, max: 200, step: 1, size: 'sm' });
  dialog({ title: t('new_blank'), width: '26rem', body: h('div.form', size, turn, pages), actions: [{ label: t('cancel') }, { label: t('create'), primary: true, run: async () => {
    const { blankPdf } = await import('./mini.js');
    const S0 = { a4: [595.28, 841.89], letter: [612, 792], a5: [419.53, 595.28], a3: [841.89, 1190.55] }[size.value] || [595.28, 841.89];
    const dim = turn.value === 'l' ? [S0[1], S0[0]] : S0;
    const n = Math.max(1, Math.min(200, parseInt(pages.value, 10) || 1));
    const name = t('untitled') + '.pdf';
    await openFile(new File([blankPdf(n, dim, t('untitled'))], name, { type: 'application/pdf' }), { from: 'new' });
  } }] });
}

/** A PDF made of pictures, chosen on the device or in SavDrive. */
export async function fromImages(files) {
  if (!files) {
    const where = await new Promise((res) => {
      let v = null;
      dialog({ title: t('new_images'), width: '26rem', body: h('p.muted', t('new_images_t')), actions: [{ label: t('cancel') }, window.SavOffice?.pickDrive && S.user ? { label: t('from_drive'), icon: 'hard-drive', run: () => { v = 'drive'; } } : null, { label: t('from_device'), primary: true, icon: 'images', run: () => { v = 'device'; } }].filter(Boolean), onclose: () => res(v) });
    });
    if (!where) return;
    files = where === 'drive' ? await window.SavOffice.pickDrive({ kind: 'image', multiple: true, title: t('new_images') }) : await pickFiles('image/*', true);
  }
  files = (files || []).filter((f) => /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(f.name));
  if (!files.length) return;
  const fit = select(t('page_size'), [['a4', t('fit_a4')], ['letter', t('fit_letter')], ['image', t('fit_image')]], 'a4', null);
  dialog({ title: t('new_images'), width: '26rem', body: h('div.form', h('p.muted', t('images_n', { n: files.length })), fit), actions: [{ label: t('cancel') }, { label: t('create'), primary: true, run: async () => {
    const { imagesPdf } = await import('./mini.js');
    const bytes = await imagesPdf(files, fit.value, 24, t('images_pdf'));
    await openFile(new File([bytes], pdfName(files.length === 1 ? files[0].name.replace(/\.[^.]+$/, '') : t('images_pdf')), { type: 'application/pdf' }), { from: 'new' });
  } }] });
}

/**
 * The bytes of a PDF of the account: the cache of this browser, or else its file of SavDrive (then cached). Null when
 * neither can be read (the viewer says so).
 */
export async function bytesOf(f) {
  const kept = await getKept(f.key);
  if (kept?.blob) return plainPdf(new Uint8Array(await kept.blob.arrayBuffer()));
  const did = f.driveId || linkedDriveId(f.key);
  if (did) {
    try {
      const r = await fetch('../savdrive/api/?r=file.get&inline=1&id=' + encodeURIComponent(did), { credentials: 'same-origin', cache: 'no-store' });
      if (r.ok) {
        const b = await plainPdf(new Uint8Array(await r.arrayBuffer())); // SavDrive keeps a .savpdf
        if (looksPdf(b)) { keep(f.key, f.name, new Blob([b], { type: 'application/pdf' }), ROOM); setRev(f.key, r.headers.get('X-SavDrive-Rev')); return b; }
      }
    } catch { /* not reachable: asked again */ }
  }
  return null;
}
