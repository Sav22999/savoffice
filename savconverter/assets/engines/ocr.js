/**
 * SavConverter — the text of pictures and of scanned pages (OCR), with Tesseract.js in a Web Worker (vendor/tesseract/:
 * tesseract.js 7.0.0 and its core 7.0.0, Apache-2.0; the models of tessdata_best (integer) for Italian and English,
 * Apache-2.0). Everything stays in the browser: the engine and the models are files of this site, read once and kept by
 * the browser (the models in IndexedDB, as Tesseract.js does).
 *
 *   recognise(pictures, {langs, onProgress, signal}) → [{blocks: ['<p>…</p>', '<h2>…</h2>'…], text}] one for each picture
 *                                     pictures: Blobs (PNG, JPEG), or {count, get(i)} that gives each one when its turn comes
 *   textLayer(pdfBytes, pictures, {langs, onProgress, signal}) → Uint8Array   the same PDF, with the recognised text on
 *                                     each page, invisible: it can be searched, selected and copied (picture n: page n)
 *   stopOcr()                         stops what runs (the worker is closed; a new one starts next time)
 *   ocrKept() → ['ita', 'eng']        the models this browser keeps · forgetOcr() removes them
 *   langs: 'ita+eng' (default), 'ita', 'eng'
 */
const BASE = new URL('../../vendor/tesseract/', import.meta.url).href;
const err = (code) => Object.assign(new Error(code), { code });
const aborted = () => Object.assign(new Error('cancelled'), { code: 'cancelled', silent: true });
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const LANGS = ['ita+eng', 'ita', 'eng'];

let worker = null, workerLangs = '', report = null;

/** Whether this browser runs WebAssembly SIMD (the faster core); else the plain one. */
const simd = () => { try { return WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])); } catch { return false; } };

/** The worker for these languages, made once (the models are loaded into it). */
async function workerFor(langs) {
  langs = LANGS.includes(langs) ? langs : 'ita+eng';
  if (worker && workerLangs === langs) return worker;
  stopOcr();
  let T;
  try { T = (await import('../../vendor/tesseract/tesseract.esm.min.js')).default; } catch { throw err('engine_missing'); }
  const w = await T.createWorker(langs.split('+'), 1, {
    workerPath: BASE + 'worker.min.js', corePath: BASE + 'core/' + (simd() ? 'tesseract-core-simd-lstm.wasm.js' : 'tesseract-core-lstm.wasm.js'),
    langPath: BASE + 'lang', workerBlobURL: false, gzip: true, logger: (m) => report?.(m),
    errorHandler: () => {},
  }).catch(() => { throw err('engine'); });
  worker = w; workerLangs = langs;
  return w;
}

/** The languages whose models this browser keeps (Tesseract.js keeps them in IndexedDB: keyval-store, "./ita.traineddata"). */
function store(run) {
  return new Promise((res) => {
    let r;
    try { r = indexedDB.open('keyval-store'); } catch { res(null); return; }
    r.onupgradeneeded = () => r.result.createObjectStore('keyval');
    r.onerror = () => res(null);
    r.onsuccess = () => {
      const db = r.result;
      if (!db.objectStoreNames.contains('keyval')) { db.close(); res(null); return; }
      const tx = db.transaction('keyval', 'readwrite'), out = run(tx.objectStore('keyval'));
      tx.oncomplete = () => { db.close(); res(out.result ?? null); };
      tx.onerror = () => { db.close(); res(null); };
    };
  });
}
export async function ocrKept() {
  const keys = (await store((st) => st.getAllKeys())) || [];
  return ['ita', 'eng'].filter((l) => keys.some((k) => String(k).endsWith('/' + l + '.traineddata')));
}
export async function forgetOcr() {
  stopOcr();
  for (const l of ['ita', 'eng']) await store((st) => st.delete('./' + l + '.traineddata'));
}

export function stopOcr() {
  const w = worker;
  worker = null; workerLangs = '';
  if (w) w.terminate().catch(() => {});
}

/** The paragraphs Tesseract found, as blocks of a document: titles where the letters are clearly larger than the text. */
function blocksOf(data) {
  const paras = [];
  for (const b of data.blocks || []) for (const p of b.paragraphs || []) {
    const lines = (p.lines || []).map((l) => ({ text: String(l.text || '').replace(/\s+/g, ' ').trim(), h: (l.bbox?.y1 || 0) - (l.bbox?.y0 || 0), conf: l.confidence ?? 100 })).filter((l) => l.text);
    if (!lines.length) continue;
    // a line of a few signs read with little confidence: dirt of the scan, not text
    const kept = lines.filter((l) => l.conf >= 35 || l.text.replace(/[^\p{L}\p{N}]/gu, '').length >= 4);
    if (!kept.length) continue;
    let s = '';
    for (const l of kept) s = !s ? l.text : /[\p{L}]-$/u.test(s) && /^\p{Ll}/u.test(l.text) ? s.slice(0, -1) + l.text : s + ' ' + l.text;
    paras.push({ text: s, h: kept.reduce((n, l) => n + l.h, 0) / kept.length, one: kept.length === 1 });
  }
  if (!paras.length && data.text?.trim()) return String(data.text).split(/\n{2,}/).map((x) => x.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean).map((x) => `<p>${esc(x)}</p>`);
  const hs = paras.map((p) => p.h).sort((a, b) => a - b), body = hs[Math.floor(hs.length / 2)] || 20;
  return paras.map((p) => (p.one && p.text.length < 120 && p.h >= body * 2.1 ? `<h1>${esc(p.text)}</h1>` : p.one && p.text.length < 160 && p.h >= body * 1.5 ? `<h2>${esc(p.text)}</h2>` : `<p>${esc(p.text)}</p>`));
}

/** pictures: Blobs (PNG or JPEG). onProgress(0…1) over all of them; the download of the models counts as the start. */
export async function recognise(pictures, { langs = 'ita+eng', onProgress, signal, pdf = false } = {}) {
  // a list of pictures, or {count, get(i)} that draws each one when it is its turn (the pages of a PDF)
  const n = Array.isArray(pictures) ? pictures.length : pictures.count, get = (k) => (Array.isArray(pictures) ? pictures[k] : pictures.get(k)), out = [];
  let i = 0;
  report = (m) => {
    if (m.status === 'recognizing text') onProgress?.(Math.min(0.999, (i + (m.progress || 0)) / n));
    else if (!i && typeof m.progress === 'number') onProgress?.(0);
  };
  const stop = () => stopOcr();
  signal?.addEventListener('abort', stop, { once: true });
  try {
    const w = await workerFor(langs);
    for (; i < n; i++) {
      if (signal?.aborted) throw aborted();
      const r = await w.recognize(await get(i), pdf ? { pdfTitle: 'SavConverter', pdfTextOnly: true } : {}, { text: true, blocks: true, pdf });
      if (signal?.aborted) throw aborted();
      out.push({ blocks: blocksOf(r.data), text: String(r.data.text || ''), pdf: r.data.pdf || null });
      onProgress?.((i + 1) / n);
    }
    return out;
  } catch (e) {
    if (signal?.aborted) throw aborted();
    throw e?.code ? e : err('ocr_failed');
  } finally { report = null; signal?.removeEventListener('abort', stop); }
}

/** The PDF with a layer of invisible text on each page: Tesseract writes the text of a page as a page of its own, laid over the original one. */
export async function textLayer(pdfBytes, pictures, o = {}) {
  const { pdfLib } = await import('../../../savpdfs/assets/engine.js');
  const [{ PDFDocument }, res] = await Promise.all([pdfLib().catch(() => { throw err('engine_missing'); }), recognise(pictures, { ...o, pdf: true })]);
  const doc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true }), pages = doc.getPages();
  for (let k = 0; k < Math.min(pages.length, res.length); k++) {
    if (!res[k].pdf || !res[k].text.trim()) continue;
    const [layer] = await doc.embedPdf(res[k].pdf instanceof Uint8Array ? res[k].pdf : new Uint8Array(res[k].pdf));
    const p = pages[k], { width, height } = p.getSize(), rot = p.getRotation().angle % 360;
    // a page turned by its own rotation is drawn turned: the text goes over it the same way
    const [w, h] = rot === 90 || rot === 270 ? [height, width] : [width, height];
    p.drawPage(layer, rot === 90 ? { x: width, y: 0, width: w, height: h, rotate: { type: 'degrees', angle: 90 } } : rot === 180 ? { x: width, y: height, width: w, height: h, rotate: { type: 'degrees', angle: 180 } } : rot === 270 ? { x: 0, y: height, width: w, height: h, rotate: { type: 'degrees', angle: 270 } } : { x: 0, y: 0, width: w, height: h });
  }
  return doc.save();
}
