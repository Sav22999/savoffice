/**
 * SavConverter — what comes out of a PDF, read with pdf.js (the engine of SavPdfs: ../../savpdfs/assets/engine.js).
 *
 *   pdfHtml(bytes)                 its text as HTML blocks (paragraphs, titles): becomes a document (engines/docs.js)
 *   pdfCsv(bytes)                  its tables as CSV (an experiment)
 *   pagePictures(bytes, px, type)  each page as a picture [{w, h, blob}] (w, h: the size of the page in points)
 *   pdfPages(bytes, fmt, opt)      each page as a PNG, JPEG or WebP file: one picture, or a ZIP of them (or a comic book, .cbz)
 *   pageSource(bytes, px)          the pages drawn one at a time, for the OCR
 *   pdfNotes(bytes, title)         a notebook of SavNotebooks (.savnot), each page a sheet to write on
 *   pdfBoard(bytes, title)         a board of SavWhiteboard (.savwhi), the pages side by side
 *
 * pdfHtml, pdfCsv and pagePictures do what the tools of SavPdfs do (../../savpdfs/assets/tools.js), with the bytes given
 * instead of a PDF picked in a window, so they can be called from here.
 */
import { openDoc } from '../../../savpdfs/assets/engine.js';
import { zip } from '../../../savpdfs/assets/zip.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const rid = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('').slice(0, 12);
const tick = () => new Promise((r) => setTimeout(r, 0));

/** The text of a PDF as HTML blocks: lines from pdf.js, paragraphs where the gap grows or the size changes, titles where the letters are larger. */
export async function pdfHtml(bytes, onProgress) {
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
    onProgress?.(n / doc.numPages);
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
    if (big) { end(); const tag = l.size >= body * 1.8 ? 'h1' : 'h2'; out.push(`<${tag}>${esc(l.text.trim())}</${tag}>`); prev = null; continue; }
    const gap = prev ? Math.abs(prev.y - l.y) : 0;
    if (!para || gap > l.size * 1.8 || Math.abs(prev.size - l.size) > 1) { end(); para = l.text; }
    else para = /-$/.test(para) ? para.slice(0, -1) + l.text : para + ' ' + l.text;
    prev = l;
  }
  end();
  doc.destroy?.();
  return out;
}

/** The tables of a PDF as CSV (an experiment): rows by the height of the text on the page, columns by left edges found again and again. */
export async function pdfCsv(bytes) {
  const { doc } = await openDoc(bytes), rows = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const tc = await (await doc.getPage(n)).getTextContent(), items = tc.items.filter((it) => it.str !== undefined && it.str.trim());
    if (!items.length) continue;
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
  doc.destroy?.();
  const q = (v) => (/[",\n;]/.test(v) ? '"' + String(v).replace(/"/g, '""') + '"' : v);
  return rows.map((r) => r.map((v) => q(v.trim())).join(',')).join('\n');
}

/** Each page drawn as a picture: [{w, h (points), blob}]. px: the long side in pixels. */
export async function pagePictures(bytes, px = 1600, type = 'image/jpeg', quality = 0.85, onProgress) {
  const { doc } = await openDoc(bytes), out = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n), v1 = page.getViewport({ scale: 1 }), vp = page.getViewport({ scale: px / Math.max(v1.width, v1.height) });
    const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
    const opaque = type === 'image/jpeg', g = c.getContext('2d', { alpha: !opaque });
    if (opaque) { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); }
    await page.render({ canvasContext: g, viewport: vp, background: opaque ? 'rgb(255,255,255)' : undefined }).promise;
    let blob = await new Promise((r) => c.toBlob(r, type, quality));
    // the canvas of this browser does not write WebP (Safari answers PNG): ffmpeg writes it
    if (type === 'image/webp' && blob && blob.type !== type) blob = await (await import('./image.js')).convertImage(blob, 'png', 'webp', { quality });
    out.push({ w: v1.width, h: v1.height, blob });
    c.width = c.height = 0;
    page.cleanup?.();
    onProgress?.(n / doc.numPages);
    await tick();
  }
  doc.destroy?.();
  return out;
}

/**
 * Each page as a picture file: one page → the picture itself; more → a ZIP with "name-01.png", "name-02.png"…
 * cbz: always the ZIP, as a comic book (.cbz: its pages in the order of their names).
 */
export async function pdfPages(bytes, fmt, { title = 'document', px = 2000, quality = 0.9, cbz = false } = {}, onProgress) {
  const type = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' }[fmt] || 'image/png';
  const pics = await pagePictures(bytes, px, type, quality, onProgress);
  if (pics.length === 1 && !cbz) return { blob: pics[0].blob, ext: fmt };
  const pad = String(pics.length).length;
  const files = await Promise.all(pics.map(async (p, i) => [`${title}-${String(i + 1).padStart(Math.max(2, pad), '0')}.${fmt}`, new Uint8Array(await p.blob.arrayBuffer()), { store: true }]));
  if (cbz) return { blob: new Blob([await zip(files)], { type: 'application/vnd.comicbook+zip' }), ext: 'cbz' };
  return { blob: new Blob([await zip(files)], { type: 'application/zip' }), ext: 'zip', count: pics.length };
}

/** The pages one at a time, drawn when asked (for the OCR, which reads them one after the other): {count, get(i) → PNG, close()}. */
export async function pageSource(bytes, px = 2400) {
  const { doc } = await openDoc(bytes);
  return {
    count: doc.numPages,
    async get(i) {
      const page = await doc.getPage(i + 1), v1 = page.getViewport({ scale: 1 }), vp = page.getViewport({ scale: px / Math.max(v1.width, v1.height) });
      const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
      const g = c.getContext('2d', { alpha: false });
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      await page.render({ canvasContext: g, viewport: vp, background: 'rgb(255,255,255)' }).promise;
      const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
      c.width = c.height = 0;
      page.cleanup?.();
      return blob;
    },
    close() { doc.destroy?.(); },
  };
}

/** Into SavNotebooks: each page a sheet of a notebook (the page as a picture on a blank paper), to write on it by hand. */
export async function pdfNotes(bytes, title, onProgress) {
  const pics = await pagePictures(bytes, 1700, 'image/jpeg', 0.82, onProgress), first = pics[0] || { w: 595, h: 842 }, land = first.w > first.h * 1.05, wide = first.w / first.h > 1.5;
  const size = wide ? 'wide' : Math.abs(first.h / first.w - 11 / 8.5) < 0.04 ? 'letter' : 'a4';
  const SIZES = { a4: [794, 1123], letter: [816, 1056], wide: [1280, 720] }, [sw0, sh0] = SIZES[size], [W, H] = wide || !land ? [sw0, sh0] : [sh0, sw0];
  const media = [];
  const sheets = await Promise.all(pics.map(async (pg) => {
    const k = Math.min(W / pg.w, H / pg.h), w = Math.round(pg.w * k), h2 = Math.round(pg.h * k), id = rid(), iid = rid(), path = `media/${id}-${iid}.jpg`;
    media.push([path, new Uint8Array(await pg.blob.arrayBuffer()), { store: true }]);
    return { id, bg: '#ffffff', pat: 'none', gap: 30, pc: '', doc: '', items: [{ id: iid, t: 'image', x: Math.round((W - w) / 2), y: Math.round((H - h2) / 2), w, h: h2, src: path }] };
  }));
  const json = { format: 'savnot', version: 1, app: 'SavConverter', exported: new Date().toISOString(), title, settings: { size, orient: land && !wide ? 'l' : 'p' }, sheets };
  const type = 'application/vnd.savnotes.notebook+zip';
  return new Blob([await zip([['mimetype', type, { store: true }], ['notebook.json', JSON.stringify(json)], ...media], type)], { type });
}

/** Into SavWhiteboard: the pages as pictures on a board, four in a row, to comment them together. */
export async function pdfBoard(bytes, title, onProgress) {
  const pics = await pagePictures(bytes, 1400, 'image/jpeg', 0.82, onProgress), gap = 60, per = 4, media = [];
  let x = 0, y = 0, rowH = 0;
  const items = [];
  for (let i = 0; i < pics.length; i++) {
    const pg = pics[i], k = 600 / Math.max(pg.w, pg.h), w = Math.round(pg.w * k), h2 = Math.round(pg.h * k), id = rid();
    if (i && i % per === 0) { x = 0; y += rowH + gap; rowH = 0; }
    items.push({ id, t: 'image', x, y, w, h: h2, src: `media/${id}.jpg` });
    media.push([`media/${id}.jpg`, new Uint8Array(await pg.blob.arrayBuffer()), { store: true }]);
    x += w + gap; rowH = Math.max(rowH, h2);
  }
  const json = { format: 'savwhi', version: 1, app: 'SavConverter', exported: new Date().toISOString(), title, settings: {}, items };
  const type = 'application/vnd.savwhiteboard.board+zip';
  return new Blob([await zip([['mimetype', type, { store: true }], ['board.json', JSON.stringify(json)], ...media], type)], { type });
}
