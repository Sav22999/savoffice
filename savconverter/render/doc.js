/**
 * SavConverter — documents, inside the hidden page render/doc.html (base: the folder of SavDocuments). The page that holds
 * it calls window.cv (same origin): every converter is the one of SavDocuments or SavBooks, nothing is written again here.
 *
 *   cv.read(file, fmt)            a document of any kind → the model of SavDocuments {title, settings, blocks, images}
 *                                 (docx, doc, rtf, odt, md, html, txt, savdoc: SavDocuments; epub, fb2, savboo: SavBooks)
 *   cv.fromBlocks(html[], title)  HTML blocks (the text of a PDF, a table) → the model
 *   cv.fromPage(html, title)      a whole HTML page → the model
 *   cv.write(d, fmt, onProgress)  the model → a Blob: pdf, docx, doc, odt, savdoc, epub, savboo, md, html, txt
 *   cv.readSheet(file, fmt)       a spreadsheet (xlsx, xls, ods, csv, tsv, savspr) → a workbook of SavSpreadsheets
 *   cv.writeSheet(book, fmt)      the workbook → {blob, ext}: xlsx, xls, ods, savspr, html, json, csv and tsv (one sheet; a ZIP
 *                                 with one file a sheet when there are more), or pdf, docx, odt (its sheets as tables in a
 *                                 document, written as above)
 *
 * The PDF is laid out by the editor of SavDocuments (read only) and written by its PDF writer, the same pages as in the app.
 */
import { readFile as readDoc, toSavdoc, toHtml, toEpub, toMarkdown, toText } from '../../savdocuments/assets/files.js';
import { cleanBlocks, newId } from '../../savdocuments/assets/clean.js';
import { DEFAULTS, BUILTIN, KINDS } from '../../savdocuments/assets/settings.js';

const BOOK = ['epub', 'fb2', 'savboo'];
const fresh = (title, blocks) => ({ title: title || '', settings: { ...DEFAULTS }, blocks: (blocks.length ? blocks : ['<p><br></p>']).map((h) => ({ id: newId(), h })), images: {} });
/** The settings of SavDocuments, with what the document had (a book of SavBooks has a few more of its own). */
const docSettings = (s) => ({ ...DEFAULTS, ...(s || {}) });

/** The typefaces of a document that are not included (Bunny Fonts, or a file kept in the account of SavDocuments). */
const loaded = new Set();
function useFonts(s) {
  for (const f of s?.fonts || []) {
    if (!f?.n || BUILTIN[f.n]) continue;
    KINDS[f.n] = f.c || 'sans-serif';
    const key = f.b ? 'b:' + f.b : 'f:' + f.f;
    if ((!f.b && !f.f) || loaded.has(key)) continue;
    loaded.add(key);
    if (f.b) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = `https://fonts.bunny.net/css?family=${encodeURIComponent(f.b)}:400,400i,700,700i&display=swap`; document.head.append(l); }
    else if ('FontFace' in window) new FontFace(f.n, `url(api/?r=font&id=${f.f})`, { display: 'swap' }).load().then((x) => document.fonts.add(x)).catch(() => loaded.delete(key));
  }
}

async function read(file, fmt) {
  if (BOOK.includes(fmt)) {
    const { readFile } = await import('../../savbooks/assets/files.js');
    const d = await readFile(file);
    return { ...d, images: d.images || {} };
  }
  const name = /\.[a-z0-9]+$/i.test(file.name || '') ? file.name : `document.${fmt}`;
  const d = await readDoc(new File([file], name, { type: file.type }));
  return { ...d, images: d.images || {} };
}

const fromBlocks = (html, title) => fresh(title, html);
const fromPage = (html, title) => fresh(title, cleanBlocks(html));

/** The pages of the document as SavDocuments lays them out, then its PDF writer. */
async function pdf(d, onProgress) {
  const [{ Editor }, { toPdf }] = await Promise.all([import('../../savdocuments/assets/editor.js'), import('../../savdocuments/assets/pdf.js')]);
  const settings = docSettings(d.settings);
  useFonts(settings);
  const urls = Object.fromEntries(Object.entries(d.images || {}).map(([id, b]) => [id, URL.createObjectURL(b)]));
  const work = document.createElement('div'), paper = document.createElement('div');
  work.className = 'cv-work'; paper.className = 'paper';
  work.append(paper);
  document.body.append(work);
  let e = null, pages = null;
  try {
    e = new Editor(paper, { editable: false, labels: {}, imageUrl: (id) => urls[id] || '', zoom: () => 1, onChange() {} });
    e.load({ settings, blocks: d.blocks }, d.title || '');
    await document.fonts.ready.catch(() => {});
    await Promise.all([...paper.querySelectorAll('img')].map((i) => i.decode?.().catch(() => {})));
    e.dress();
    e.layout();
    pages = e.pager.printable(e.settings, e.title);
    pages.classList.add('pdfwork');
    document.body.append(pages);
    await Promise.all([...pages.querySelectorAll('img')].map((i) => i.decode?.().catch(() => {})));
    return await toPdf(pages, d.title || 'document', e.settings, onProgress);
  } finally {
    pages?.remove();
    try { e?.destroy(); } catch { /* gone */ }
    work.remove();
    for (const u of Object.values(urls)) URL.revokeObjectURL(u);
  }
}

async function write(d, fmt, onProgress) {
  const doc = { title: d.title || '', settings: docSettings(d.settings), blocks: d.blocks, images: d.images || {} };
  if (fmt === 'pdf') return pdf(doc, onProgress);
  if (fmt === 'docx') return (await import('../../savdocuments/assets/docx.js')).toDocx(doc);
  if (fmt === 'odt') return (await import('../../savdocuments/assets/odf.js')).toOdt(doc);
  if (fmt === 'doc') return (await import('../../savdocuments/assets/odf.js')).toDoc(doc);
  if (fmt === 'savdoc') return toSavdoc(doc);
  if (fmt === 'html') return toHtml(doc);
  if (fmt === 'md') return toMarkdown(doc);
  if (fmt === 'txt') return toText(doc);
  if (fmt === 'epub' || fmt === 'savboo') {
    // a book of SavBooks: the settings of a book (its cover, chapters from the titles); EPUB as SavBooks writes it
    try {
      const [book, files] = await Promise.all([import('../../savbooks/assets/book.js'), import('../../savbooks/assets/files.js')]);
      const b = book.toBook({ ...d, images: d.images || {} }, { keepTitle: true });
      return fmt === 'epub' ? await book.toBookEpub(b) : await files.toSavboo(b);
    } catch (e) {
      if (fmt === 'epub') { console.warn(e); return toEpub(doc); } // the plain EPUB of SavDocuments: one chapter for each title
      throw e;
    }
  }
  throw Object.assign(new Error('format'), { code: 'no_route' });
}

// ------------------------------------------------------------------ spreadsheets (the modules of SavSpreadsheets)

async function readSheet(file, fmt) {
  const { readFile } = await import('../../savspreadsheets/assets/files.js');
  const name = /\.[a-z0-9]+$/i.test(file.name || '') ? file.name : `workbook.${fmt}`;
  return readFile(new File([file], name, { type: file.type }));
}

/** The workbook computed, as the writers of SavSpreadsheets want it: {title, settings, sheets, value(sheet, key), text(sheet, r, c)}. */
async function bundle(book) {
  const [{ Engine }, { formatValue, loc }, { key, styleAt }] = await Promise.all([import('../../savspreadsheets/assets/formula.js'), import('../../savspreadsheets/assets/format.js'), import('../../savspreadsheets/assets/model.js')]);
  const lang = book.settings?.lang || 'en', e = new Engine(book, lang), L = loc(lang);
  e.recalc();
  return { title: book.title || '', settings: book.settings || {}, sheets: book.sheets, value: (s, k) => e.value(s, k), text: (s, r, c) => { const k = key(r, c), v = e.value(s, k); return v === null || v === undefined ? '' : formatValue(v, styleAt(s, r, c, s.cells[k]).nf, L).text; } };
}

/**
 * The workbook as JSON: each sheet a list of objects, the first row giving the names of the fields (a field without a
 * name is "A", "B"… as its column); one sheet alone is the list itself, more are {"name of the sheet": [...]}. Numbers
 * and TRUE/FALSE stay numbers and booleans; dates and times are written as shown; an empty cell is null.
 */
async function sheetsJson(b) {
  const [{ key, colName, extent }, { machine }] = await Promise.all([import('../../savspreadsheets/assets/model.js'), import('../../savspreadsheets/assets/tools.js')]);
  const one = (sh) => {
    const ext = extent(sh), val = (r, c) => {
      const k = key(r, c), v = b.value(sh, k), nf = sh.cells[k]?.s?.nf || sh.cols?.[colName(c)]?.s?.nf || '';
      if (v === null || v === undefined || v === '') return null;
      if (typeof v === 'number') return /[dmyhs]/i.test(nf.replace(/"[^"]*"/g, '')) ? b.text(sh, r, c) : v;
      return typeof v === 'boolean' ? v : machine(v);
    };
    if (!ext.r) return [];
    const names = [];
    for (let c = 1; c <= ext.c; c++) { let n = String(val(1, c) ?? '').trim() || colName(c); while (names.includes(n)) n += '_'; names.push(n); }
    const rows = [];
    for (let r = 2; r <= ext.r; r++) {
      const o = {};
      let any = false;
      for (let c = 1; c <= ext.c; c++) { const v = val(r, c); o[names[c - 1]] = v; if (v !== null) any = true; }
      if (any) rows.push(o);
    }
    return rows;
  };
  const shown = b.sheets.filter((s) => !s.hidden);
  if (shown.length <= 1) return one(shown[0] || b.sheets[0]);
  return Object.fromEntries(shown.map((s) => [s.name, one(s)]));
}

async function writeSheet(book, fmt, onProgress) {
  const files = await import('../../savspreadsheets/assets/files.js'), b = await bundle(book);
  if (fmt === 'csv' || fmt === 'tsv') {
    const shown = b.sheets.filter((s) => !s.hidden);
    if (shown.length <= 1) return { blob: await files.write(fmt, b, shown[0] || b.sheets[0]), ext: fmt };
    const { zip } = await import('../../savdocuments/assets/zip.js'), safe = (x) => String(x).replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').trim().slice(0, 80) || 'sheet';
    const parts = [];
    for (const s of shown) parts.push([`${safe(s.name)}.${fmt}`, new Uint8Array(await (await files.write(fmt, b, s)).arrayBuffer())]);
    return { blob: await zip(parts, 'application/zip'), ext: 'zip', count: parts.length };
  }
  if (fmt === 'json') {
    const data = await sheetsJson(b);
    if (Array.isArray(data) ? !data.length : Object.values(data).every((x) => !x.length)) throw Object.assign(new Error('json_empty'), { code: 'json_empty' });
    return { blob: new Blob([JSON.stringify(data, null, 2) + '\n'], { type: 'application/json' }), ext: 'json' };
  }
  if (fmt === 'pdf' || fmt === 'docx' || fmt === 'odt') {
    // the sheets as tables in a document (their HTML, as SavSpreadsheets writes it), then written as any document
    const html = await (await files.write('html', b)).text();
    const d = fromPage(html, b.title);
    // a wide table fits better on a page turned sideways
    d.settings = { ...d.settings, landscape: true };
    return { blob: await write(d, fmt, onProgress), ext: fmt };
  }
  return { blob: await files.write(fmt, b), ext: fmt };
}

window.cv = { read, fromBlocks, fromPage, write, readSheet, writeSheet, ready: true };
window.dispatchEvent(new Event('cv-ready'));
