/**
 * Files. .savsco is the format of SavScores: one score, whole, opened again exactly as it was. A score also leaves as a
 * vector PDF (pdf.js), SVG and PNG pictures of its pages (a ZIP when it has more than one), MusicXML (musicxml.js) and MIDI
 * (midi.js), and it can be printed. MusicXML (.musicxml, .xml, and compressed .mxl) opens as a new score.
 *
 * .savsco: a ZIP with `mimetype` (application/vnd.savscores.score+zip, stored first) and score.json
 *   {format: "savsco", version: 1, app, exported, title, settings, items}
 */
import { zip, unzip, text } from './zip.js';
import { cleanItems, cleanSettings, fixAll } from './model.js';
import { layout } from './engrave.js';
import { pageSVG } from './render.js';
import { G } from './glyphs.js';

export const SAVSCO = 'application/vnd.savscores.score+zip';
export const ACCEPT = '.savsco,.musicxml,.mxl,.xml,application/vnd.savscores.score+zip,application/vnd.recordare.musicxml+xml,application/vnd.recordare.musicxml';
export const fileName = (title, ext) => (String(title || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').trim().slice(0, 100) || 'score') + '.' + ext;
export function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
const bad = (code) => Object.assign(new Error(code), { code });
const it = () => document.documentElement.lang === 'it' || /^it/.test(localStorage.getItem('savscores-lang') || '');

// ------------------------------------------------------------------ .savsco

export function makeSavsco(d) {
  const json = { format: 'savsco', version: 1, app: 'SavScores', exported: new Date().toISOString(), title: d.title, settings: { ...d.settings, view: undefined }, items: d.items };
  return zip([['mimetype', SAVSCO, { store: true }], ['score.json', JSON.stringify(json)]], SAVSCO);
}
export async function saveSavsco(d) { download(await makeSavsco(d), fileName(d.title, 'savsco')); }

/** {title, settings, items} from a file: .savsco (or its score.json), MusicXML (.musicxml, .xml) or .mxl. */
export async function readScoreFile(file) {
  if (file.size > 60e6) throw bad('file_big');
  const name = file.name || '', buf = await file.arrayBuffer(), head = new Uint8Array(buf.slice(0, 4));
  const plain = () => text(new Uint8Array(buf)).replace(/^\uFEFF/, '');
  const base = name.replace(/\.(savsco|musicxml|mxl|xml)$/i, '');
  if (head[0] === 0x50 && head[1] === 0x4b) {
    let files;
    try { files = await unzip(buf, { maxFiles: 2000, maxBytes: 200e6 }); } catch { throw bad('file_invalid'); }
    if (files.get('score.json')) {
      let json;
      try { json = JSON.parse(text(await files.get('score.json')())); } catch { throw bad('file_invalid'); }
      return fromJson(json, base);
    }
    // .mxl: META-INF/container.xml names the score; else the first .xml / .musicxml that is not in META-INF
    let path = null;
    if (files.get('META-INF/container.xml')) { const m = /full-path="([^"]+)"/.exec(text(await files.get('META-INF/container.xml')())); if (m) path = m[1]; }
    if (!path || !files.get(path)) path = [...files.keys()].find((k) => /\.(musicxml|xml)$/i.test(k) && !/^META-INF\//i.test(k));
    if (!path) throw bad('file_invalid');
    const { fromMusicXML } = await import('./musicxml.js');
    return fromMusicXML(text(await files.get(path)()), base);
  }
  const s = plain();
  if (s.trimStart().startsWith('<')) {
    // MusicXML written in UTF-16 (some programs do): read again
    const { fromMusicXML } = await import('./musicxml.js');
    const x = head[0] === 0xff || head[0] === 0xfe ? new TextDecoder('utf-16').decode(buf) : s;
    return fromMusicXML(x, base);
  }
  let json;
  try { json = JSON.parse(s); } catch { throw bad('file_invalid'); }
  return fromJson(json, base);
}
function fromJson(json, base) {
  if (json?.format !== 'savsco' || !Array.isArray(json.items)) throw bad('file_invalid');
  const settings = cleanSettings(json.settings || {});
  return { title: String(json.title || base).slice(0, 160), settings, items: fixAll(cleanItems(json.items), settings) };
}

// ------------------------------------------------------------------ pictures, PDF, print

const FACES = [['IBM Plex Serif', 'ibm-plex-serif-latin-400-normal', 400], ['IBM Plex Serif', 'ibm-plex-serif-latin-700-normal', 700], ['IBM Plex Serif', 'ibm-plex-serif-latin-ext-400-normal', 400]];
let faces = null;
/** The typeface of the words, inside the file (a picture drawn from SVG cannot load files). base: where fonts/ is. */
export async function embeddedFonts(base = '') {
  if (!faces) faces = Promise.all(FACES.map(([fam, file, weight]) => fetch(`${base}fonts/${file}.woff2`).then((r) => (r.ok ? r.blob() : null)).then((b) => b && new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(`@font-face{font-family:'${fam}';src:url(${fr.result}) format('woff2');font-weight:${weight};}`); fr.readAsDataURL(b); })).catch(() => ''))).then((l) => l.join(''));
  return faces;
}
const pagesOf = (d) => layout({ title: d.title, settings: d.settings, items: d.items }, { it: it() });

/** The SVG of every page (mm sizes, typefaces inside). */
export async function svgPages(d, base = '') {
  const L = pagesOf(d), fonts = await embeddedFonts(base);
  return L.pages.map((p) => pageSVG(p, { mm: L.sp, fonts }));
}
const warm = { done: false };
async function rasterPage(svg, wpx) {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  const load = async () => { const i = new Image(); i.decoding = 'async'; i.src = url; await i.decode().catch(() => new Promise((ok, no) => { if (i.complete && i.naturalWidth) ok(); else { i.onload = ok; i.onerror = no; } })); return i; };
  try {
    // the first picture warms the typeface up (else its words are drawn invisible while it "loads")
    if (!warm.done) { await load(); await new Promise((r) => setTimeout(r, 180)); warm.done = true; }
    const img = await load(), r = img.naturalHeight / img.naturalWidth || 1.414;
    const c = document.createElement('canvas');
    c.width = Math.round(wpx); c.height = Math.round(wpx * r);
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    return c;
  } finally { URL.revokeObjectURL(url); }
}
const blobOf = (c, type, q) => new Promise((r) => c.toBlob(r, type, q));

/** The score as a PDF (vector: its symbols are drawn, its words in the standard fonts of PDF). */
export async function makePdf(d) {
  const L = pagesOf(d);
  const { pagesToPdf } = await import('./pdf.js');
  return pagesToPdf(L.pages, L.sp, G, { title: d.title, author: d.settings.composer });
}
export async function savePdf(d) { download(await makePdf(d), fileName(d.title, 'pdf')); }
/**
 * Every page as a picture, for SavConverter (../../savconverter/assets/engines/apps.js): type 'image/png' | 'image/jpeg' |
 * 'image/webp' or 'svg'; base: where fonts/ is. Returns [Blob] in order.
 */
export async function pagePictures(d, { base = '', type = 'image/png', width = 2480, quality = .9 } = {}) {
  const pages = await svgPages(d, base);
  if (type === 'svg') return pages.map((s) => new Blob([s], { type: 'image/svg+xml' }));
  const out = [];
  for (const s of pages) out.push(await blobOf(await rasterPage(s, width), type, quality));
  return out;
}
export async function saveSvg(d) {
  const pages = await svgPages(d);
  if (pages.length === 1) return download(new Blob([pages[0]], { type: 'image/svg+xml' }), fileName(d.title, 'svg'));
  const base = fileName(d.title, '').slice(0, -1);
  download(await zip(pages.map((s, i) => [`${base}-${i + 1}.svg`, s])), fileName(d.title, 'zip'));
}
export async function savePng(d) {
  const pages = await svgPages(d), out = [];
  for (const s of pages) out.push(await blobOf(await rasterPage(s, 2480), 'image/png'));
  if (out.length === 1) return download(out[0], fileName(d.title, 'png'));
  const base = fileName(d.title, '').slice(0, -1);
  download(await zip(await Promise.all(out.map(async (b, i) => [`${base}-${i + 1}.png`, new Uint8Array(await b.arrayBuffer())]))), fileName(d.title, 'zip'));
}
export async function saveMidi(d) { const { toMidi } = await import('./midi.js'); download(toMidi(d), fileName(d.title, 'mid')); }
export async function makeMusicXML(d) { const { toMusicXML } = await import('./musicxml.js'); return new Blob([toMusicXML(d)], { type: 'application/vnd.recordare.musicxml+xml' }); }
/** Compressed MusicXML (.mxl): the same score in a ZIP, named by META-INF/container.xml (as every program reads it). */
export async function makeMxl(d) {
  const { toMusicXML } = await import('./musicxml.js'), MXL = 'application/vnd.recordare.musicxml';
  return zip([['mimetype', MXL, { store: true }],
    ['META-INF/container.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<container><rootfiles><rootfile full-path="score.musicxml" media-type="application/vnd.recordare.musicxml+xml"/></rootfiles></container>'],
    ['score.musicxml', toMusicXML(d)]], MXL);
}
export async function saveMusicXML(d) { download(await makeMusicXML(d), fileName(d.title, 'musicxml')); }

/** Printing: the pages in a frame of their own, each the size of the paper. */
export async function printScore(d) {
  const L = pagesOf(d), fonts = await embeddedFonts();
  const [w, h] = L.size;
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${String(d.title || '').replace(/</g, '&lt;')}</title><style>@page{size:${w}mm ${h}mm;margin:0}html,body{margin:0;padding:0}svg{display:block;width:${w}mm;height:${h}mm;page-break-after:always;break-after:page}svg:last-child{page-break-after:auto;break-after:auto}</style></head><body>${L.pages.map((p) => pageSVG(p, { mm: L.sp, fonts })).join('')}</body></html>`;
  const f = document.createElement('iframe');
  f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
  document.body.append(f);
  f.srcdoc = html;
  await new Promise((r) => { f.onload = r; });
  await new Promise((r) => setTimeout(r, 350));
  f.contentWindow.focus();
  f.contentWindow.print();
  setTimeout(() => f.remove(), 60000);
}

/** The small picture of the home: the top of the first page. */
export async function thumbnail(d) {
  const L = pagesOf(d), p = L.pages[0];
  if (!p) return '';
  const top = { ...p, h: Math.min(p.h, p.w * .62) };
  const c = await rasterPage(pageSVG(top, { px: 480, fonts: await embeddedFonts() }), 480);
  for (const q of [.8, .6, .45]) {
    let u = c.toDataURL('image/webp', q);
    if (!u.startsWith('data:image/webp')) u = c.toDataURL('image/jpeg', q);
    if (u.length < 88000) return u;
  }
  return '';
}
/** A picture of the first page for another app (SavDocuments, SavPresentations…): base = '../savscores/'. */
export async function pngOf(d, o = {}) {
  const L = pagesOf(d), p0 = L.pages[0], fonts = await embeddedFonts(o.base || '');
  // trim: only down to the last staff of the page (with room for its lyrics), not the white of an A4 below it
  const tops = L.boxes.filter((b) => b.page === 0).map((b) => b.top), p = o.trim && tops.length ? { ...p0, h: Math.min(p0.h, Math.max(...tops) + 14) } : p0;
  const c = await rasterPage(pageSVG(p, { mm: L.sp, fonts }), o.width || 1600);
  return { blob: await blobOf(c, 'image/png'), width: c.width, height: c.height };
}
