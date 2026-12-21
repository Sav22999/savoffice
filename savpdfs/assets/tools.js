/**
 * The tools of the home, where the other apps of SavOffice show their templates: one press, a PDF (or more) chosen among
 * your PDFs or from the device, and the result. Everything happens in this browser (pdf.js reads, pdf-lib writes): a
 * PDF made opens in SavPdfs (and so goes into SavDrive, as every PDF of the app); pictures, text and pieces are downloaded.
 *   Organise, edit, sign (in the edit mode) · merge, split, remove and extract pages, rotate · compress, repair, flatten ·
 *   pictures to PDF, PDF to pictures, convert to SavDocuments, text · page numbers, watermark, crop, page size, pages per
 *   sheet, properties · protect with a password, remove the password
 * «Convert to SavDocuments» hands an HTML file to SavDocuments (SavOffice.handTo), which opens it as a new document.
 * «All tools» opens all of them in a window over the home (allTools; #/tools opens it too), as «All templates» in SavDocuments.
 * With a PDF open (the viewer: the Tools tab of the grouped view, ⋮ → Tools, ⌘J) a tool works on that PDF: runTool(id, cur)
 * with cur = () => ({ name, bytes, id, edit(tool) }); what it makes is a new PDF, the open one stays as it is.
 */
import { btn, dialog, h, icon, mobile, select, tile, toast, unToast } from './ui.js';
import { go } from './account.js';
import { getLang, t } from './i18n.js';
import { S, api } from './store.js';
import { openDoc, pdfLib } from './engine.js';
import { bytesOf, download, fromImages, openFile, pdfName, pickFiles, sealed, unlocked } from './files.js';
import { lockName, newLock } from './crypt.js';
import { zip } from './zip.js';
import { flatBytes } from './forms.js';
import { scanDocument } from '../../assets/savoffice/scan.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';

/** [id, icon, name, what it does] */
export const TOOLS = [
  ['merge', 'combine', 'tl_merge', 'tl_merge_t'], ['compress', 'shrink', 'tl_compress', 'tl_compress_t'], ['split', 'scissors', 'tl_split', 'tl_split_t'],
  ['todocs', 'file-text', 'tl_todocs', 'tl_todocs_t', 'savdocuments'], ['scan', 'scan-line', 'tl_scan', 'tl_scan_t'], ['images', 'images', 'tl_images', 'tl_images_t'], ['toimages', 'file-image', 'tl_toimages', 'tl_toimages_t'],
  ['organize', 'gallery-vertical-end', 'tl_organize', 'tl_organize_t'], ['edit', 'pencil', 'tl_edit', 'tl_edit_t'], ['sign', 'signature', 'tl_sign', 'tl_sign_t'],
  ['protect', 'lock', 'tl_protect', 'tl_protect_t'], ['unlock', 'lock-open', 'tl_unlock', 'tl_unlock_t'],
  ['rotate', 'rotate-cw', 'tl_rotate', 'tl_rotate_t'], ['remove', 'file-minus', 'tl_remove', 'tl_remove_t'], ['extract', 'file-output', 'tl_extract', 'tl_extract_t'],
  ['numbers', 'list-ordered', 'tl_numbers', 'tl_numbers_t'], ['watermark', 'stamp', 'tl_watermark', 'tl_watermark_t'], ['crop', 'crop', 'tl_crop', 'tl_crop_t'],
  ['resize', 'scaling', 'tl_resize', 'tl_resize_t'], ['nup', 'layout-grid', 'tl_nup', 'tl_nup_t'], ['flatten', 'layers', 'tl_flatten', 'tl_flatten_t'],
  ['repair', 'wrench', 'tl_repair', 'tl_repair_t'], ['props', 'info', 'tl_props', 'tl_props_t'], ['totext', 'file-type', 'tl_totext', 'tl_totext_t'],
  // into the other apps of SavOffice (SavSpreadsheets: an experiment, the tables may come out wrong); SavConverter for every other format
  ['tonotes', 'notebook-pen', 'tl_tonotes', 'tl_tonotes_t', 'savnotes'], ['toslides', 'presentation', 'tl_toslides', 'tl_toslides_t', 'savpresentations'], ['tobooks', 'book-open', 'tl_tobooks', 'tl_tobooks_t', 'savbooks'],
  ['toboard', 'presentation', 'tl_toboard', 'tl_toboard_t', 'savwhiteboard'], ['tosheets', 'table', 'tl_tosheets', 'tl_tosheets_t', 'savspreadsheets'],
  ['toconv', 'arrow-right-left', 'tl_toconv', 'tl_toconv_t', 'savconverter'],
];
/** The PDF open in the viewer, while a tool started from it runs (runTool). */
let CUR = null;
/** Did this run of a tool read a protected PDF? What it makes is not protected, and that is said. */
let WAS_LOCKED = false;
/** The PDFs a tool reads, in clear: the password of the protected ones is asked (the open PDF comes with its lock already). */
async function inClear(list) {
  for (const p of list || []) { if (!p.lock) Object.assign(p, await unlocked(p.bytes, p.name)); if (p.lock) WAS_LOCKED = true; }
  return list;
}
/** The PDF of a tool: the open one, or one chosen. */
const one = async (title) => inClear(CUR ? [CUR] : (await choosePdfs({ title })) || []);

const base = (n) => String(n || 'document').replace(/\.(pdf|savpdf)$/i, '');
/** A size in KB or MB, with the decimal comma in Italian. */
export const mb = (n, digits = 1) => (n < 1048576 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1048576).toLocaleString(getLang() === 'it' ? 'it-IT' : 'en-GB', { minimumFractionDigits: digits, maximumFractionDigits: digits })} MB`);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const sayClear = () => { if (WAS_LOCKED) toast(t('tl_in_clear'), 'neutral', { duration: 9000 }); };
const newPdf = async (bytes, name) => { const f = await openFile(new File([bytes], pdfName(name), { type: 'application/pdf' }), { from: 'new' }); sayClear(); return f; };
const loadLib = async (bytes) => { const P = await pdfLib(); return [P, await P.PDFDocument.load(bytes)]; };

/**
 * The PDFs a tool works on: among your PDFs (ticked in order: the order of a merge) or from the device. Resolves with
 * [{name, bytes}] or null.
 */
function choosePdfs({ title, multiple = false, min = 1 }) {
  return new Promise((res) => {
    let out = null, list = null;
    const order = [], box = h('div.tlpick', skeleton('rows', { n: 3, head: false }));
    const fromDevice = async () => {
      const files = await pickFiles('.pdf,application/pdf', multiple);
      if (!files?.length) return false;
      out = await Promise.all([...files].map(async (f) => ({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()), file: f })));
      return true;
    };
    // a guest (no account, SavOffice.guest): there are no «your PDFs», only the device
    const guest = !S.user;
    const d = dialog({ title, width: '30rem', body: guest ? h('p.muted.small', t(multiple ? 'tl_pick_device_many' : 'tl_pick_device')) : [h('p.muted.small', t(multiple ? 'tl_pick_many' : 'tl_pick_one')), box],
      actions: [{ label: t('cancel') }, { label: t('from_device'), icon: 'file-up', primary: guest, run: async () => { if (!(await fromDevice())) return false; } },
        guest ? null : { label: t('tl_go'), primary: true, run: async () => {
          if (order.length < min) { toast(t(min > 1 ? 'tl_pick_two' : 'tl_pick_one'), 'neutral'); return false; }
          const got = [];
          for (const f of order) { const b = await bytesOf(f); if (!b) throw Object.assign(new Error('not_here'), { code: 'not_here' }); got.push({ name: f.name, bytes: b, id: f.id }); }
          out = got;
        } }].filter(Boolean),
      onclose: () => res(out) });
    if (guest) return;
    api('pdf.files', null, { view: 'mine' }).then((r) => {
      list = (r.files || []).slice(0, 200);
      if (!list.length) { box.replaceChildren(h('p.muted.small', t('tl_none_mine'))); return; }
      const num = (f) => { const i = order.indexOf(f); return i < 0 ? '' : String(i + 1); };
      const rows = list.map((f) => {
        const mark = h('span.tlnum');
        const c = h(multiple ? 'sav-checkbox' : 'sav-radio', { value: String(f.id), name: 'tlpick' }, h('span.tlname', f.name), mark);
        c.addEventListener('change', () => {
          if (!multiple) { order.splice(0, order.length, f); return; }
          const i = order.indexOf(f);
          if (c.checked && i < 0) order.push(f); else if (!c.checked && i >= 0) order.splice(i, 1);
          rows.forEach((x) => { x._mark.textContent = num(x._f); });
        });
        c._mark = mark; c._f = f;
        return c;
      });
      // one PDF: the group says which radio is on (a sav-radio fires no change of its own)
      const group = multiple ? null : h('sav-radio-group', { label: t('nav_mine'), class: 'tllist' }, rows);
      group?.addEventListener('change', () => { const f = list.find((x) => String(x.id) === String(group.value)); order.splice(0, order.length, ...(f ? [f] : [])); });
      box.replaceChildren(multiple ? h('div.tllist', rows) : group);
    }).catch(() => box.replaceChildren(h('p.muted.small', t('tl_none_mine'))));
    void d;
  });
}

/** A small window of options; resolves with true when its button is pressed. */
const options = (title, body, label) => new Promise((res) => { let ok = false; dialog({ title, width: '28rem', body: h('div.form', body), actions: [{ label: t('cancel') }, { label, primary: true, run: () => { ok = true; } }], onclose: () => res(ok) }); });

/** The pages a text like «1-3, 5, 8-» names, in order, within 1..n; [] when it names none. */
export function pagesOf(text, n) {
  const out = [];
  for (const part of String(text || '').split(/[,;]\s*/)) {
    const m = part.trim().match(/^(\d+)?\s*(?:-\s*(\d+)?)?$/);
    if (!m || (!m[1] && !m[2] && !/-/.test(part))) continue;
    const a = Math.max(1, +(m[1] || 1)), b = Math.min(n, /-/.test(part) ? +(m[2] || n) : a);
    if (a <= b) out.push([a, b]);
  }
  return out;
}

// ------------------------------------------------------------------- the tools
async function merge() {
  const pdfs = CUR ? [CUR, ...((await choosePdfs({ title: t('tl_merge_with', { name: CUR.name }), multiple: true, min: 1 })) || [])] : await choosePdfs({ title: t('tl_merge'), multiple: true, min: 2 });
  if (!pdfs) return;
  if (pdfs.length < 2) return toast(t('tl_pick_two'), 'neutral');
  await inClear(pdfs);
  const P = await pdfLib(), out = await P.PDFDocument.create();
  for (const p of pdfs) { const src = await P.PDFDocument.load(p.bytes); (await out.copyPages(src, src.getPageIndices())).forEach((pg) => out.addPage(pg)); }
  await newPdf(await out.save(), t('tl_merged_name', { name: base(pdfs[0].name) }));
}

async function compress() {
  const [p] = await one(t('tl_compress'));
  if (!p) return;
  const level = select(t('tl_level'), [['light', t('tl_light')], ['medium', t('tl_medium')], ['strong', t('tl_strong')]], 'medium', null);
  const note = h('p.muted.small', t('tl_compress_note'));
  if (!(await options(t('tl_compress'), [h('p', `${p.name} · ${mb(p.bytes.length)}`), level, note], t('tl_compress')))) return;
  const busy = toast(t('tl_working'), 'neutral', { duration: 0 });
  let bytes;
  try {
    if (level.value === 'light') {
      const [, doc] = await loadLib(p.bytes);
      ['setTitle', 'setAuthor', 'setSubject', 'setKeywords', 'setProducer', 'setCreator'].forEach((k) => { try { doc[k](''); } catch { /* none */ } });
      bytes = await doc.save({ useObjectStreams: true });
    } else {
      // every page drawn as a picture: much smaller for scans and photos, but the text can no longer be chosen
      const [dpi, q] = level.value === 'strong' ? [96, 0.55] : [140, 0.72];
      const P = await pdfLib(), out = await P.PDFDocument.create(), { doc } = await openDoc(p.bytes);
      for (let n = 1; n <= doc.numPages; n++) {
        const page = await doc.getPage(n), v1 = page.getViewport({ scale: 1 }), vp = page.getViewport({ scale: dpi / 72 });
        const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
        const g = c.getContext('2d', { alpha: false }); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
        await page.render({ canvasContext: g, viewport: vp }).promise;
        const jpg = new Uint8Array(await (await new Promise((r) => c.toBlob(r, 'image/jpeg', q))).arrayBuffer());
        const img = await out.embedJpg(jpg), pg = out.addPage([v1.width, v1.height]);
        pg.drawImage(img, { x: 0, y: 0, width: v1.width, height: v1.height });
        c.width = c.height = 0;
      }
      bytes = await out.save({ useObjectStreams: true });
    }
  } finally { unToast(busy); }
  const saved = p.bytes.length - bytes.length;
  if (saved <= p.bytes.length * 0.02) return toast(t('tl_not_smaller', { size: mb(p.bytes.length) }), 'neutral');
  const name = t('tl_compressed_name', { name: base(p.name) });
  dialog({ title: t('tl_compress'), width: '26rem', body: h('p', t('tl_compressed', { a: mb(p.bytes.length), b: mb(bytes.length), pc: Math.round((saved / p.bytes.length) * 100) })),
    actions: [{ label: t('download'), icon: 'download', run: () => { download(new Blob([bytes], { type: 'application/pdf' }), pdfName(name)); sayClear(); } }, { label: t('tl_open'), primary: true, run: () => newPdf(bytes, name) }] });
}

async function split() {
  const [p] = await one(t('tl_split'));
  if (!p) return;
  const [P, src] = await loadLib(p.bytes), n = src.getPageCount();
  const mode = select(t('tl_split_how'), [['every', t('tl_every')], ['ranges', t('tl_ranges')]], n > 1 ? 'ranges' : 'every', () => { ranges.hidden = mode.value !== 'ranges'; });
  const ranges = h('sav-input', { label: t('tl_ranges_l'), placeholder: '1-3, 5, 8-', help: t('tl_ranges_h', { n }) });
  if (!(await options(t('tl_split'), [h('p', `${p.name} · ${t(n === 1 ? 'one_page' : 'n_pages', { n })}`), mode, ranges], t('tl_split')))) return;
  const parts = mode.value === 'every' ? Array.from({ length: n }, (_, i) => [i + 1, i + 1]) : pagesOf(ranges.value, n);
  if (!parts.length) return toast(t('tl_ranges_bad'), 'neutral');
  const files = [];
  for (const [a, b] of parts) {
    const out = await P.PDFDocument.create();
    (await out.copyPages(src, Array.from({ length: b - a + 1 }, (_, i) => a - 1 + i))).forEach((pg) => out.addPage(pg));
    files.push([`${base(p.name)} ${a === b ? a : `${a}-${b}`}.pdf`, await out.save()]);
  }
  if (files.length === 1) return newPdf(files[0][1], files[0][0]);
  download(new Blob([await zip(files.map(([nm, b]) => [nm, b, { store: true }]))], { type: 'application/zip' }), `${base(p.name)}.zip`);
  toast(t('tl_split_done', { n: files.length }), 'success');
  sayClear();
}

async function toImages() {
  const [p] = await one(t('tl_toimages'));
  if (!p) return;
  const fmt = select(t('tl_format'), [['png', 'PNG'], ['jpeg', 'JPEG']], 'png', null);
  const res = select(t('tl_quality'), [['96', t('tl_q_screen')], ['150', t('tl_q_good')], ['300', t('tl_q_print')]], '150', null);
  if (!(await options(t('tl_toimages'), [h('p', p.name), fmt, res], t('tl_make')))) return;
  const busy = toast(t('tl_working'), 'neutral', { duration: 0 });
  try {
    const { doc } = await openDoc(p.bytes), files = [], ext = fmt.value === 'png' ? 'png' : 'jpg';
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n), vp = page.getViewport({ scale: +res.value / 72 });
      const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
      const g = c.getContext('2d', { alpha: false }); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      await page.render({ canvasContext: g, viewport: vp }).promise;
      const blob = await new Promise((r) => c.toBlob(r, 'image/' + fmt.value, 0.88));
      files.push([`${base(p.name)} ${String(n).padStart(String(doc.numPages).length, '0')}.${ext}`, new Uint8Array(await blob.arrayBuffer())]);
      c.width = c.height = 0;
    }
    if (files.length === 1) download(new Blob([files[0][1]], { type: 'image/' + fmt.value }), files[0][0]);
    else download(new Blob([await zip(files.map(([nm, b]) => [nm, b, { store: true }]))], { type: 'application/zip' }), `${base(p.name)}.zip`);
  } finally { unToast(busy); }
}

/**
 * The text of a PDF as HTML: lines from the pieces of pdf.js, paragraphs where the gap between lines grows or the size
 * changes, titles where the letters are much larger than those of the body.
 */
export async function pdfHtml(bytes) {
  const { doc } = await openDoc(bytes), lines = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n), tc = await page.getTextContent(), ph = page.getViewport({ scale: 1 }).height;
    let cur = null;
    const flush = () => { if (cur && cur.text.trim()) lines.push(cur); cur = null; };
    for (const it of tc.items) {
      if (it.str === undefined) continue;
      const size = Math.round(Math.hypot(it.transform[2], it.transform[3]) * 10) / 10, y = it.transform[5];
      if (cur && Math.abs(cur.y - y) > size * 0.6) flush();
      cur ||= { text: '', size, y, page: n, edge: y > ph * 0.9 || y < ph * 0.1 };
      cur.text += it.str; cur.size = Math.max(cur.size, size);
      if (it.hasEOL) flush();
    }
    flush();
    lines.push({ page: n, br: true });
  }
  // in the bands at the top and the bottom of the pages: what repeats on most of them (headers, footers) and the page numbers
  if (doc.numPages > 1) {
    const seen = new Map();
    for (const l of lines) if (!l.br) { const k = l.text.trim(); if (!seen.has(k)) seen.set(k, new Set()); seen.get(k).add(l.page); }
    const many = Math.max(2, Math.ceil(doc.numPages * 0.5));
    for (let i = lines.length - 1; i >= 0; i--) { const l = lines[i]; if (!l.br && l.edge && (seen.get(l.text.trim()).size >= many || /^(\d{1,4}|\d{1,4}\s*\/\s*\d{1,4})$/.test(l.text.trim()))) lines.splice(i, 1); }
  }
  const sizes = lines.filter((l) => !l.br).map((l) => l.size).sort((a, b) => a - b), body = sizes[Math.floor(sizes.length / 2)] || 11;
  const out = [];
  let para = null, prev = null;
  const end = () => { if (para) out.push(`<p>${esc(para.trim())}</p>`); para = null; };
  for (const l of lines) {
    if (l.br) { end(); prev = null; continue; }
    const big = l.size >= body * 1.35;
    if (big) { end(); out.push(`<${l.size >= body * 1.8 ? 'h1' : 'h2'}>${esc(l.text.trim())}</${l.size >= body * 1.8 ? 'h1' : 'h2'}>`); prev = null; continue; }
    const gap = prev ? Math.abs(prev.y - l.y) : 0;
    if (!para || gap > l.size * 1.8 || Math.abs(prev.size - l.size) > 1) { end(); para = l.text; }
    else para = /-$/.test(para) ? para.slice(0, -1) + l.text : para + ' ' + l.text;
    prev = l;
  }
  end();
  return out;
}

async function toDocs() {
  const [p] = await one(t('tl_todocs'));
  if (!p) return;
  const html = await pdfHtml(p.bytes);
  if (!html.length) return toast(t('tl_no_text'), 'neutral');
  const page = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(base(p.name))}</title></head><body>${html.join('\n')}</body></html>`;
  await window.SavOffice?.handTo?.('savdocuments', new Blob([page], { type: 'text/html' }), `${base(p.name)}.html`);
}

async function toText() {
  const [p] = await one(t('tl_totext'));
  if (!p) return;
  const html = await pdfHtml(p.bytes);
  if (!html.length) return toast(t('tl_no_text'), 'neutral');
  const txt = html.map((x) => x.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&')).join('\n\n') + '\n';
  download(new Blob([txt], { type: 'text/plain;charset=utf-8' }), `${base(p.name)}.txt`);
}

async function numbers() {
  const [p] = await one(t('tl_numbers'));
  if (!p) return;
  const where = select(t('tl_where'), [['bc', t('tl_bottom_center')], ['br', t('tl_bottom_right')], ['tr', t('tl_top_right')]], 'bc', null);
  const fmt = select(t('tl_format'), [['n', '1, 2, 3'], ['nt', '1 / 10'], ['page', t('tl_page_n')]], 'n', null);
  const from = h('sav-number-input', { label: t('tl_from_page'), value: 1, min: 1, step: 1, size: 'sm' });
  if (!(await options(t('tl_numbers'), [h('p', p.name), where, fmt, from], t('tl_add')))) return;
  const [P, doc] = await loadLib(p.bytes), f = await doc.embedFont(P.StandardFonts.Helvetica), pages = doc.getPages(), total = pages.length, start = Math.max(1, +from.value || 1);
  pages.forEach((pg, i) => {
    if (i + 1 < start) return;
    const n = i + 1, txt = fmt.value === 'nt' ? `${n} / ${total}` : fmt.value === 'page' ? t('tl_page_of', { n, total }) : String(n);
    const { width, height } = pg.getSize(), size = 10, w = f.widthOfTextAtSize(txt, size), m = 28;
    const x = where.value === 'bc' ? (width - w) / 2 : width - m - w, y = where.value === 'tr' ? height - m : m - 6;
    pg.drawText(txt, { x, y, size, font: f, color: P.rgb(0.25, 0.25, 0.25) });
  });
  await newPdf(await doc.save(), t('tl_numbered_name', { name: base(p.name) }));
}

async function watermark() {
  const [p] = await one(t('tl_watermark'));
  if (!p) return;
  const text = h('sav-input', { label: t('tl_wm_text'), value: t('tl_wm_default'), maxlength: 60 });
  const look = select(t('tl_wm_look'), [['diag', t('tl_wm_diag')], ['flat', t('tl_wm_flat')]], 'diag', null);
  const strength = select(t('tl_wm_strength'), [['0.12', t('tl_wm_light')], ['0.22', t('tl_wm_medium')], ['0.35', t('tl_wm_strong')]], '0.12', null);
  if (!(await options(t('tl_watermark'), [h('p', p.name), text, look, strength], t('tl_add')))) return;
  const words = String(text.value || '').trim();
  if (!words) return;
  const [P, doc] = await loadLib(p.bytes), f = await doc.embedFont(P.StandardFonts.HelveticaBold);
  try { f.encodeText(words); } catch { return toast(t('err_font_chars'), 'danger'); }
  for (const pg of doc.getPages()) {
    const { width, height } = pg.getSize(), diag = look.value === 'diag';
    const size = Math.min(110, (diag ? Math.hypot(width, height) * 0.7 : width * 0.8) / Math.max(1, f.widthOfTextAtSize(words, 1)));
    const w = f.widthOfTextAtSize(words, size), a = diag ? Math.atan2(height, width) : 0;
    const x = width / 2 - (w / 2) * Math.cos(a) + (size / 3) * Math.sin(a), y = height / 2 - (w / 2) * Math.sin(a) - (size / 3) * Math.cos(a);
    pg.drawText(words, { x, y, size, font: f, color: P.rgb(0.45, 0.45, 0.45), opacity: +strength.value, rotate: P.radians(a) });
  }
  await newPdf(await doc.save(), t('tl_wm_name', { name: base(p.name) }));
}


// ------------------------------------------------------------------- pages
/** The pages chosen: all, or a text like «1-3, 5» (an input shown when «The pages I choose»). */
function pagesField(n, def = 'all') {
  const which = select(t('tl_pages'), [['all', t('tl_all_pages')], ['some', t('tl_ranges')]], def, () => { txt.hidden = which.value !== 'some'; });
  const txt = h('sav-input', { label: t('tl_ranges_l'), placeholder: '1-3, 5, 8-', help: t('tl_of_n', { n }), hidden: def !== 'some' });
  return { nodes: [which, txt], list: () => (which.value === 'all' ? [[1, n]] : pagesOf(txt.value, n)) };
}
const expand = (ranges) => [...new Set(ranges.flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i)))];

async function rotate() {
  const [p] = await one(t('tl_rotate'));
  if (!p) return;
  const [P, doc] = await loadLib(p.bytes), n = doc.getPageCount();
  const how = select(t('tl_rotate_how'), [['90', t('tl_rot_right')], ['180', t('tl_rot_180')], ['270', t('tl_rot_left')]], '90', null), pg = pagesField(n);
  if (!(await options(t('tl_rotate'), [h('p', p.name), how, ...pg.nodes], t('tl_rotate')))) return;
  const list = expand(pg.list());
  if (!list.length) return toast(t('tl_ranges_bad'), 'neutral');
  for (const k of list) { const page = doc.getPage(k - 1); page.setRotation(P.degrees(((page.getRotation().angle || 0) + +how.value) % 360)); }
  await newPdf(await doc.save(), t('tl_rotated_name', { name: base(p.name) }));
}

async function removePages() {
  const [p] = await one(t('tl_remove'));
  if (!p) return;
  const [, doc] = await loadLib(p.bytes), n = doc.getPageCount();
  const txt = h('sav-input', { label: t('tl_remove_l'), placeholder: '2, 5-7', help: t('tl_of_n', { n }) });
  if (!(await options(t('tl_remove'), [h('p', p.name), txt], t('tl_remove')))) return;
  const gone = expand(pagesOf(txt.value, n));
  if (!gone.length) return toast(t('tl_ranges_bad'), 'neutral');
  if (gone.length >= n) return toast(t('tl_remove_all'), 'neutral');
  for (const k of gone.sort((a, b) => b - a)) doc.removePage(k - 1);
  await newPdf(await doc.save(), t('tl_removed_name', { name: base(p.name) }));
}

async function extract() {
  const [p] = await one(t('tl_extract'));
  if (!p) return;
  const [P, src] = await loadLib(p.bytes), n = src.getPageCount();
  const txt = h('sav-input', { label: t('tl_extract_l'), placeholder: '1-3, 5', help: t('tl_of_n', { n }) });
  if (!(await options(t('tl_extract'), [h('p', p.name), txt], t('tl_extract')))) return;
  const keep = pagesOf(txt.value, n).flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i));
  if (!keep.length) return toast(t('tl_ranges_bad'), 'neutral');
  const out = await P.PDFDocument.create();
  (await out.copyPages(src, keep.map((k) => k - 1))).forEach((pg) => out.addPage(pg));
  await newPdf(await out.save(), t('tl_extracted_name', { name: base(p.name) }));
}

async function crop() {
  const [p] = await one(t('tl_crop'));
  if (!p) return;
  const [, doc] = await loadLib(p.bytes), n = doc.getPageCount();
  const mm = h('sav-number-input', { label: t('tl_crop_mm'), value: 10, min: 1, max: 80, step: 1, size: 'sm', help: t('tl_crop_h') }), pg = pagesField(n);
  if (!(await options(t('tl_crop'), [h('p', p.name), mm, ...pg.nodes], t('tl_crop')))) return;
  const m = Math.max(0, +mm.value || 0) * 72 / 25.4;
  for (const k of expand(pg.list())) {
    const page = doc.getPage(k - 1), b = page.getCropBox?.() || page.getMediaBox();
    if (b.width <= 2 * m + 20 || b.height <= 2 * m + 20) continue;
    page.setCropBox(b.x + m, b.y + m, b.width - 2 * m, b.height - 2 * m);
  }
  await newPdf(await doc.save(), t('tl_cropped_name', { name: base(p.name) }));
}

const SIZES = { a4: [595.28, 841.89], letter: [612, 792], a5: [419.53, 595.28], a3: [841.89, 1190.55] };
async function resize() {
  const [p] = await one(t('tl_resize'));
  if (!p) return;
  const size = select(t('page_size'), [['a4', 'A4'], ['letter', 'Letter'], ['a5', 'A5'], ['a3', 'A3']], 'a4', null);
  if (!(await options(t('tl_resize'), [h('p', p.name), size, h('p.muted.small', t('tl_resize_h'))], t('tl_resize')))) return;
  const [P, src] = await loadLib(p.bytes), out = await P.PDFDocument.create(), [W, H] = SIZES[size.value];
  const pages = await out.embedPages(src.getPages());
  for (const e of pages) {
    const land = e.width > e.height, w = land ? H : W, hh = land ? W : H, k = Math.min(w / e.width, hh / e.height);
    out.addPage([w, hh]).drawPage(e, { x: (w - e.width * k) / 2, y: (hh - e.height * k) / 2, width: e.width * k, height: e.height * k });
  }
  await newPdf(await out.save(), t('tl_resized_name', { name: base(p.name), size: size.value.toUpperCase() }));
}

async function nup() {
  const [p] = await one(t('tl_nup'));
  if (!p) return;
  const per = select(t('tl_nup_per'), [['2', t('tl_nup_2')], ['4', t('tl_nup_4')]], '2', null);
  if (!(await options(t('tl_nup'), [h('p', p.name), per], t('tl_make')))) return;
  const [P, src] = await loadLib(p.bytes), out = await P.PDFDocument.create(), k = +per.value;
  const [W, H] = k === 2 ? [841.89, 595.28] : [595.28, 841.89], cols = 2, rows = k === 2 ? 1 : 2, gap = 14;
  const pages = await out.embedPages(src.getPages());
  for (let i = 0; i < pages.length; i += k) {
    const sheet = out.addPage([W, H]), cw = (W - gap * (cols + 1)) / cols, ch = (H - gap * (rows + 1)) / rows;
    pages.slice(i, i + k).forEach((e, j) => {
      const c = j % cols, r = Math.floor(j / cols), s = Math.min(cw / e.width, ch / e.height);
      const x = gap + c * (cw + gap) + (cw - e.width * s) / 2, y = H - gap - (r + 1) * ch - r * gap + (ch - e.height * s) / 2;
      sheet.drawPage(e, { x, y, width: e.width * s, height: e.height * s });
    });
  }
  await newPdf(await out.save(), t('tl_nup_name', { name: base(p.name), n: k }));
}

async function flatten() {
  const [p] = await one(t('tl_flatten'));
  if (!p) return;
  if (!(await options(t('tl_flatten'), [h('p', p.name), h('p.muted.small', t('tl_flatten_h'))], t('tl_flatten')))) return;
  await newPdf(await flatBytes(p.bytes), t('tl_flat_name', { name: base(p.name) }));
}

async function repair() {
  const [p] = await one(t('tl_repair'));
  if (!p) return;
  let bytes = null;
  try { const [, doc] = await loadLib(p.bytes); bytes = await doc.save({ useObjectStreams: false }); } catch { /* pdf-lib cannot read it: drawn again */ }
  if (!bytes) {
    // pdf.js reads more broken files: each page drawn again as a picture
    const P = await pdfLib(), out = await P.PDFDocument.create(), { doc } = await openDoc(p.bytes);
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n), v1 = page.getViewport({ scale: 1 }), vp = page.getViewport({ scale: 150 / 72 });
      const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
      const g = c.getContext('2d', { alpha: false }); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      await page.render({ canvasContext: g, viewport: vp }).promise;
      const img = await out.embedJpg(new Uint8Array(await (await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.85))).arrayBuffer()));
      out.addPage([v1.width, v1.height]).drawImage(img, { x: 0, y: 0, width: v1.width, height: v1.height });
    }
    bytes = await out.save();
  }
  toast(t('tl_repaired'), 'success');
  await newPdf(bytes, t('tl_repaired_name', { name: base(p.name) }));
}

async function props() {
  const [p] = await one(t('tl_props'));
  if (!p) return;
  const [, doc] = await loadLib(p.bytes);
  const f = (k, label, v) => h('sav-input', { label, value: v || '', maxlength: 300, 'data-k': k });
  const title = f('Title', t('doc_title'), doc.getTitle()), author = f('Author', t('author'), doc.getAuthor()), subject = f('Subject', t('subject'), doc.getSubject()), keys = f('Keywords', t('tl_keywords'), (doc.getKeywords() || ''));
  if (!(await options(t('tl_props'), [h('p', p.name), title, author, subject, keys], t('save')))) return;
  doc.setTitle(String(title.value || '')); doc.setAuthor(String(author.value || '')); doc.setSubject(String(subject.value || ''));
  doc.setKeywords(String(keys.value || '').split(/[,;]\s*/).filter(Boolean)); doc.setModificationDate(new Date());
  await newPdf(await doc.save(), base(p.name));
}

/** A PDF ready: downloaded, or opened here. known: {bytes, lock} of a protected one (its password is not asked again). */
const ready = (bytes, name, known) => [{ label: t('download'), icon: 'download', run: () => download(new Blob([bytes], { type: 'application/pdf' }), pdfName(name)) },
  { label: t('tl_open'), primary: true, run: () => openFile(new File([bytes], pdfName(name), { type: 'application/pdf' }), { from: 'new', known }) }];

/** The PDF without its protection: the password and the limits of who made it. */
async function unlock() {
  const [p] = await one(t('tl_unlock'));
  if (!p) return;
  if (!p.lock) return toast(t('tl_not_locked', { name: p.name }), 'neutral', { duration: 7000 });
  dialog({ title: t('tl_unlock'), width: '28rem', body: h('div.form', h('p', t('tl_unlocked', { name: p.name, kind: lockName(p.lock) })), p.lock.signed ? h('sav-alert', { variant: 'warning', appearance: 'soft' }, t('tl_signed')) : null, h('p.muted.small', t('tl_unlock_note'))),
    actions: [{ label: t('cancel') }, ...ready(p.bytes, t('tl_unlocked_name', { name: base(p.name) }))] });
}

/** The PDF protected by a password, with limits for who opens it. One protected already takes the new protection instead. */
async function protect() {
  const [p] = await one(t('tl_protect'));
  if (!p) return;
  const field = (label, help) => h('sav-input', { label: t(label), type: 'password', 'password-toggle': true, autocomplete: 'new-password', maxlength: 120, help: help ? t(help) : null });
  const pw = field('pr_open'), again = field('pr_again'), owner = field('pr_owner', 'pr_owner_h'), weak = h('sav-alert', { variant: 'warning', appearance: 'soft', hidden: true }, t('pr_weak'));
  const kind = select(t('pr_kind'), [['aes-256', t('pr_aes256')], ['aes-128', t('pr_aes128')], ['rc4-128', t('pr_rc4')], ['rc4-40', t('pr_rc40')]], 'aes-256', () => { weak.hidden = !/^rc4/.test(kind.value); });
  const may = ['print', 'copy', 'change', 'notes'].map((k) => [k, h('sav-checkbox', { checked: true, onchange: () => show() }, t('may_' + k))]);
  const limited = () => may.some(([, c]) => !c.checked), show = () => { owner.hidden = !limited(); };
  show();
  const bad = (code) => { throw Object.assign(new Error(code), { code }); };
  let made = null;
  dialog({ title: t('tl_protect'), width: '30rem', body: h('div.form', h('p', p.name), p.lock ? h('p.muted.small', t('pr_replaces', { kind: lockName(p.lock) })) : null, pw, again,
    h('div.prmay', h('span.flabel', t('pr_may')), may.map(([, c]) => c)), owner, kind, weak, h('sav-alert', { variant: 'neutral', appearance: 'soft' }, t('pr_forget'))),
    actions: [{ label: t('cancel') }, { label: t('pr_go'), primary: true, icon: 'lock', run: async () => {
      if (!pw.value && !limited()) bad('pr_need');
      if (pw.value !== again.value) bad('pr_again');
      if (limited() && !owner.value) bad('pr_owner');
      if (limited() && owner.value === pw.value) bad('pr_same');
      const lock = await newLock({ user: pw.value, owner: limited() ? owner.value : '', kind: kind.value, may: Object.fromEntries(may.map(([k, c]) => [k, c.checked])) });
      // other bytes, not the ones read: those still stand for the file with the old protection
      const bytes = p.bytes.slice();
      made = { bytes, lock, file: await sealed(bytes, lock) };
    } }],
    onclose: () => { if (made) dialog({ title: t('tl_protect'), width: '28rem', body: h('div.form', h('p', t(made.lock.pw ? 'pr_done' : 'pr_done_limits', { kind: lockName(made.lock) })), h('p.muted.small', t('pr_original'))), actions: [{ label: t('close') }, ...ready(made.file, t('tl_protected_name', { name: base(p.name) }), { bytes: made.bytes, lock: made.lock })] }); } });
}

/** Organise, edit, sign: the edit mode of the viewer on that PDF (with the side of the pages, or the tool of the signature). */
async function inEditor(tool) {
  if (CUR?.edit) return CUR.edit(tool);
  const [p] = (await choosePdfs({ title: t('tl_' + tool) })) || [];
  if (!p) return;
  try { sessionStorage.setItem('savpdfs-tool', tool); } catch { /* private mode */ }
  if (p.id) go('#/v/' + p.id);
  else await openFile(p.file || new File([p.bytes], pdfName(p.name), { type: 'application/pdf' }), { from: 'device' });
}

/** Scan to PDF: the pages of a paper document photographed (the window shared by the apps of SavOffice), one PDF of A4 pages. */
async function scan() {
  const files = await scanDocument({ done: t('tl_scan_done') });
  if (!files?.length) return;
  const { imagesPdf } = await import('./mini.js');
  await newPdf(await imagesPdf(files, 'a4', 18, t('tl_scan_name')), t('tl_scan_name'));
}


// ------------------------------------------------------------------- into the other apps of SavOffice
const hex = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, '0')).join('');
const rid = () => { const a = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (const x of crypto.getRandomValues(new Uint8Array(12))) s += a[x % a.length]; return s; };
/** Every page drawn as a JPEG (its longest side about px pixels): [{ w, h (points), bytes, url (data:) }]. */
async function pagePictures(bytes, px = 1600) {
  const { doc } = await openDoc(bytes), out = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n), v1 = page.getViewport({ scale: 1 }), vp = page.getViewport({ scale: px / Math.max(v1.width, v1.height) });
    const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
    const g = c.getContext('2d', { alpha: false }); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    await page.render({ canvasContext: g, viewport: vp }).promise;
    const url = c.toDataURL('image/jpeg', 0.82);
    out.push({ w: v1.width, h: v1.height, url, bytes: Uint8Array.from(atob(url.split(',')[1]), (ch) => ch.charCodeAt(0)) });
    c.width = c.height = 0;
  }
  return out;
}
const hand = (app, blob, name) => window.SavOffice?.handTo?.(app, blob, name);
/** A long work: a message while it runs (the window of the other app opens when it is done). */
async function working(fn) { const n = toast(t('tl_working'), 'neutral', { duration: 0 }); try { return await fn(); } finally { unToast(n); } }

/** Into SavNotebooks: each page a sheet of a notebook (the page as a picture on a blank paper), to write on it by hand. */
async function toNotes() {
  const [p] = await one(t('tl_tonotes'));
  if (!p) return;
  await working(async () => {
    const pics = await pagePictures(p.bytes, 1700), first = pics[0] || { w: 595, h: 842 }, land = first.w > first.h * 1.05, wide = first.w / first.h > 1.5;
    const size = wide ? 'wide' : Math.abs(first.h / first.w - 11 / 8.5) < 0.04 ? 'letter' : 'a4';
    const SIZES = { a4: [794, 1123], letter: [816, 1056], wide: [1280, 720] }, [sw0, sh0] = SIZES[size], [W, H] = wide || !land ? [sw0, sh0] : [sh0, sw0];
    const sheets = pics.map((pg) => {
      const k = Math.min(W / pg.w, H / pg.h), w = Math.round(pg.w * k), h2 = Math.round(pg.h * k);
      return { id: rid(), bg: '#ffffff', pat: 'none', gap: 30, pc: '', doc: '', items: [{ id: rid(), t: 'image', x: Math.round((W - w) / 2), y: Math.round((H - h2) / 2), w, h: h2, src: pg.url }] };
    });
    const media = [];
    for (const s of sheets) { const i = s.items[0], path = `media/${s.id}-${i.id}.jpg`; media.push([path, Uint8Array.from(atob(i.src.split(',')[1]), (ch) => ch.charCodeAt(0)), { store: true }]); i.src = path; }
    const json = { format: 'savnot', version: 1, app: 'SavPdfs', exported: new Date().toISOString(), title: base(p.name), settings: { size, orient: land && !wide ? 'l' : 'p' }, sheets };
    const type = 'application/vnd.savnotes.notebook+zip';
    await hand('savnotes', new Blob([await zip([['mimetype', type, { store: true }], ['notebook.json', JSON.stringify(json)], ...media], type)], { type }), `${base(p.name)}.savnot`);
  });
}

/** Into SavPresentations: each page a slide (the page as the background picture), in the shape of the first page. */
async function toSlides() {
  const [p] = await one(t('tl_toslides'));
  if (!p) return;
  await working(async () => {
    const pics = await pagePictures(p.bytes, 1920), first = pics[0] || { w: 1280, h: 720 };
    const r = first.w / first.h, id = Math.abs(r - 16 / 9) < 0.02 ? '16-9' : Math.abs(r - 4 / 3) < 0.02 ? '4-3' : 'custom';
    const H = 720, W = Math.max(200, Math.min(4000, Math.round(H * r)));
    const media = {}, files = [];
    const slides = pics.map((pg, i) => { const name = hex(16) + '.jpg', src = 'm:' + name.slice(0, 32); media[src] = name; files.push(['media/' + name, pg.bytes, { store: true }]); return { sid: rid(), pos: i + 1, d: { bg: { t: 'i', src }, els: {} } }; });
    const meta = { format: { id, w: W, h: H }, theme: { id: 'paper', colors: {}, fonts: {} }, fonts: [], opts: { numbers: false, footer: '', tr: 'fade', download: true, copy: true, comments: true, loop: false, auto: 0 } };
    const json = { app: 'SavPresentations', version: 1, title: base(p.name), meta, slides, media };
    const type = 'application/vnd.savpresentations';
    await hand('savpresentations', new Blob([await zip([['mimetype', type, { store: true }], ['deck.json', JSON.stringify(json)], ...files], type)], { type }), `${base(p.name)}.savpre`);
  });
}

/** Into SavBooks: the text of the PDF (its titles become chapters), as «Convert to SavDocuments». */
async function toBooks() {
  const [p] = await one(t('tl_tobooks'));
  if (!p) return;
  const html = await working(() => pdfHtml(p.bytes));
  if (!html.length) return toast(t('tl_no_text'), 'neutral');
  const page = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(base(p.name))}</title></head><body>${html.join('\n')}</body></html>`;
  await hand('savbooks', new Blob([page], { type: 'text/html' }), `${base(p.name)}.html`);
}

/** Into SavWhiteboard: the pages as pictures on a board, side by side, to comment them together. */
async function toBoard() {
  const [p] = await one(t('tl_toboard'));
  if (!p) return;
  await working(async () => {
    const pics = await pagePictures(p.bytes, 1400), gap = 60, per = 4, media = [];
    let x = 0, y = 0, rowH = 0;
    const items = pics.map((pg, i) => {
      const k = 600 / Math.max(pg.w, pg.h), w = Math.round(pg.w * k), h2 = Math.round(pg.h * k), id = rid();
      if (i && i % per === 0) { x = 0; y += rowH + gap; rowH = 0; }
      const it = { id, t: 'image', x, y, w, h: h2, src: `media/${id}.jpg` };
      media.push([`media/${id}.jpg`, pg.bytes, { store: true }]);
      x += w + gap; rowH = Math.max(rowH, h2);
      return it;
    });
    const json = { format: 'savwhi', version: 1, app: 'SavPdfs', exported: new Date().toISOString(), title: base(p.name), settings: {}, items };
    const type = 'application/vnd.savwhiteboard.board+zip';
    await hand('savwhiteboard', new Blob([await zip([['mimetype', type, { store: true }], ['board.json', JSON.stringify(json)], ...media], type)], { type }), `${base(p.name)}.savwhi`);
  });
}

/**
 * The tables of a PDF as CSV (an experiment): on each page the pieces of text in rows (by their height on the page) and
 * in columns (the left edges found again and again). Simple tables come out well; merged cells, text on several lines in
 * one cell or tables drawn as pictures do not.
 */
export async function pdfCsv(bytes) {
  const { doc } = await openDoc(bytes), rows = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const tc = await (await doc.getPage(n)).getTextContent(), items = tc.items.filter((it) => it.str !== undefined && it.str.trim());
    if (!items.length) continue;
    // rows: pieces at the same height, read left to right; pieces close to each other are one cell
    const lines = [];
    for (const it of items.map((i) => ({ s: i.str, x: i.transform[4], y: i.transform[5], w: i.width, size: Math.hypot(i.transform[2], i.transform[3]) || 10 })).sort((a, b) => b.y - a.y || a.x - b.x)) {
      const l = lines.find((r) => Math.abs(r.y - it.y) < it.size * 0.45);
      if (l) l.cells.push(it); else lines.push({ y: it.y, cells: [it] });
    }
    for (const l of lines) {
      l.cells.sort((a, b) => a.x - b.x);
      const merged = [];
      for (const c of l.cells) { const m = merged[merged.length - 1]; if (m && c.x - (m.x + m.w) < c.size * 0.8) { m.s += (c.x - (m.x + m.w) > c.size * 0.15 ? ' ' : '') + c.s; m.w = c.x + c.w - m.x; } else merged.push({ ...c }); }
      l.cells = merged;
    }
    // columns: the left edges of the cells, grouped
    const edges = [];
    for (const c of lines.flatMap((l) => l.cells)) { const e = edges.find((x) => Math.abs(x.x - c.x) < 12); if (e) { e.n++; e.x = (e.x * (e.n - 1) + c.x) / e.n; } else edges.push({ x: c.x, n: 1 }); }
    const cols = edges.filter((e) => e.n >= 2 || lines.length < 3).map((e) => e.x).sort((a, b) => a - b);
    if (rows.length) rows.push([]);
    for (const l of lines) {
      const row = new Array(Math.max(1, cols.length)).fill('');
      for (const c of l.cells) { let k = 0; for (let i = 0; i < cols.length; i++) if (cols[i] <= c.x + 6) k = i; row[k] = row[k] ? row[k] + ' ' + c.s : c.s; }
      rows.push(row);
    }
  }
  const q = (v) => (/[",\n;]/.test(v) ? '"' + String(v).replace(/"/g, '""') + '"' : v);
  return rows.map((r) => r.map((v) => q(v.trim())).join(',')).join('\n');
}

/** Into SavSpreadsheets (an experiment): the tables of the PDF as a CSV the spreadsheet opens. */
async function toSheets() {
  const [p] = await one(t('tl_tosheets'));
  if (!p) return;
  if (!(await options(t('tl_tosheets'), [h('p', p.name), h('sav-alert', { variant: 'warning', appearance: 'soft' }, t('tl_tosheets_warn'))], t('tl_tosheets_go')))) return;
  const csv = await working(() => pdfCsv(p.bytes));
  if (!csv.trim()) return toast(t('tl_no_text'), 'neutral');
  await hand('savspreadsheets', new Blob(['﻿' + csv], { type: 'text/csv' }), `${base(p.name)}.csv`);
}

/** Into SavConverter (SavOffice.handTo): the PDF as it is, to make it Word, text, pictures, a PDF to search… there. */
async function toConv() {
  const [p] = await one(t('tl_toconv'));
  if (!p) return;
  await hand('savconverter', new Blob([p.bytes], { type: 'application/pdf' }), pdfName(p.name));
}

const RUN = { toconv: toConv, tonotes: toNotes, toslides: toSlides, tobooks: toBooks, toboard: toBoard, tosheets: toSheets, scan, merge, compress, split, images: () => fromImages(), toimages: toImages, todocs: toDocs, numbers, watermark, totext: toText,
  rotate, remove: removePages, extract, crop, resize, nup, flatten, repair, props, protect, unlock, organize: () => inEditor('organize'), edit: () => inEditor('edit'), sign: () => inEditor('sign') };
/** A tool; cur: the open PDF (a function that gives {name, bytes, id, edit}) or nothing. */
export async function runTool(id, cur) {
  CUR = typeof cur === 'function' ? await cur() : cur || null;
  WAS_LOCKED = false;
  try { return await RUN[id]?.(); } finally { CUR = null; }
}

/**
 * A tool as a card, as the templates of SavDocuments and the other apps: a page in the grey of the previews with the
 * icon of the tool, the name under it (and, on the page of all the tools, what it does).
 */
/** The picture of a tool: its icon, or the logo of the app a conversion goes to. */
export const toolArt = (ic, app) => (app ? h('img.tlapp', { src: `../${app}/icons/favicon.svg`, alt: '', width: 40, height: 40 }) : icon(ic));
function toolCard([id, ic, name, what, app], fail, long = false, before = null) {
  const run = async (e) => { const c = e.currentTarget; if (c.dataset.busy) return; c.dataset.busy = '1'; before?.(); try { await runTool(id); } catch (x) { fail(x); } finally { delete c.dataset.busy; } };
  return tile(t(name), run, { class: 'tpl tlcard' + (long ? ' long' : ''), title: t(what), 'data-tool': id }, h('div.tthumb', h('div.tlpage', toolArt(ic, app))), h('span', t(name)), long ? h('small', t(what)) : null);
}

/** The block of the home, as «Start a document» in SavDocuments: «Tools», a row of them and «All tools». */
export function toolsRow(fail) {
  return h('sav-card.quick', { appearance: 'elevated' },
    h('div.qhead', h('h2', t('tl_title')), btn(t('tl_all'), { size: 'sm', appearance: 'ghost', 'icon-end': 'arrow-right', onclick: () => allTools(fail) })),
    h('div.qrow', TOOLS.slice(0, mobile() ? 6 : 8).map((x) => toolCard(x, fail))));
}

/** The tools on the open PDF (the viewer: ⋮ → Tools): the same cards in a window. */
export function toolsDialog(cur, fail) {
  let d = null;
  const card = ([id, ic, name, what, app]) => tile(t(name), async () => { d?.hide(); try { await runTool(id, cur); } catch (x) { fail(x); } }, { class: 'tpl tlcard small', title: t(what) }, h('div.tthumb', h('div.tlpage', toolArt(ic, app))), h('span', t(name)));
  d = dialog({ title: t('tl_title'), width: '44rem', body: [h('p.muted.small', t('tl_on_open')), h('div.grid.tpls.tlgrid', TOOLS.filter(([id]) => id !== 'images').map(card))], actions: [{ label: t('close') }] });
  return d;
}

/**
 * All the tools with what each does, in a window over the home, as «All templates» in SavDocuments (the button of the row,
 * #/tools, the guest's «Tools»): a press closes it and starts the tool.
 */
export function allTools(fail) {
  let d = null;
  d = dialog({ title: t('tl_all'), width: '56rem', cls: 'tldlg', body: [h('p.muted.small.tlintro', t(S.user ? 'tl_intro' : 'guest_tools')), h('div.grid.tpls', TOOLS.map((x) => toolCard(x, fail, true, () => d?.hide())))], actions: [{ label: t('close') }] });
  return d;
}
