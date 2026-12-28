/**
 * SavConverter — the files of the apps of SavOffice that draw (SavWhiteboard, SavDiagrams and the draw.io files it reads,
 * SavNotebooks, SavScores and the MusicXML files it reads) and the lists of SavTasks, read and written with the modules of those apps.
 *
 *   boardOut(file, to, opt)     a board of SavWhiteboard (.savwhi) → png | jpg | webp | svg | pdf | savdia
 *   diagramOut(file, to, opt)   a diagram of SavDiagrams (.savdia) or a draw.io file (.drawio) → png | jpg | webp | svg | pdf | savdia
 *   notesOut(file, to, opt)     a notebook of SavNotebooks (.savnot) → pdf (one page a sheet) | png | jpg | webp (one picture a
 *                               sheet: a ZIP when there are more)
 *   tasksOut(file, to)          a list of SavTasks (.savtas) → csv | md | txt, as SavTasks writes them
 *   scoreOut(file, to, opt)     a score of SavScores (.savsco) or a MusicXML file (.musicxml, .mxl) → pdf | mid | musicxml |
 *                               savsco | png | jpg | webp | svg (one picture a page: a ZIP when there are more)
 *   textToTasks(file)           lines of text or a Markdown checklist (.txt, .md) → a list of SavTasks (.savtas)
 *   Each returns {blob, ext, count?}.
 *
 * The pictures are drawn as the apps draw them (their SVG on a canvas, with their typefaces inside); a PDF has one page
 * as big as what is drawn (a sheet of SavNotebooks: its paper), with the picture inside, as the apps write it.
 */
import { zip, unzip, text } from '../../../savdocuments/assets/zip.js';
import { makePdf } from '../../../savpdfs/assets/mini.js';

const WB = '../savwhiteboard/', DIA = '../savdiagrams/';
const err = (code) => Object.assign(new Error(code), { code });
const MIME = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', svg: 'image/svg+xml', pdf: 'application/pdf', csv: 'text/csv', md: 'text/markdown', txt: 'text/plain' };
const titleOf = (file, ext) => String(file.name || '').replace(new RegExp(`\\.${ext}$`, 'i'), '').replace(/\.[^.]+$/, '') || 'file';
const blobOf = (c, type, q) => new Promise((r, no) => c.toBlob((b) => (b ? r(b) : no(err('encode'))), type, q));
/** The error of an app ('file_invalid', 'file_big') as one of SavConverter. */
const theirs = (e) => (e?.code === 'file_big' ? e : e?.code === 'file_invalid' ? err('bad_file') : e);

/** A canvas as a file of the format asked (WebP through the picture engine where the browser does not write it). */
async function encode(c, fmt, quality = 0.9) {
  if (fmt === 'png') return blobOf(c, MIME.png);
  if (fmt === 'jpg') return blobOf(c, MIME.jpg, quality);
  const { canWrite, convertImage } = await import('./image.js');
  if (await canWrite('webp')) return blobOf(c, MIME.webp, quality);
  return convertImage(new File([await blobOf(c, MIME.png)], 'p.png', { type: MIME.png }), 'png', 'webp', { quality });
}

/**
 * The typefaces of the drawing apps as CSS with the files inside (a picture drawn from SVG cannot load files). The three
 * apps use the same four (sans, hand, serif, mono) and the same files: the loader of SavDiagrams gives them all.
 */
async function facesCss(keys) {
  const { embeddedFonts } = await import('../../../savdiagrams/assets/files.js');
  return embeddedFonts([...new Set(keys)].filter(Boolean).map((ff) => ({ t: 'node', text: 'x', ff })), DIA);
}

/** An SVG drawn on a canvas, k times its size, on its background (the typefaces warmed up once, as the apps do). */
const warm = new Set();
async function draw(svg, k, bg, key = '') {
  const m = /width="([\d.]+)" height="([\d.]+)"/.exec(svg), w = +m?.[1] || 800, h = +m?.[2] || 600;
  // with typed text inside (a foreignObject) a canvas gives its picture back only when the SVG comes from a data: address
  const inside = svg.includes('<foreignObject'), url = inside ? `data:${MIME.svg};charset=utf-8,${encodeURIComponent(svg)}` : URL.createObjectURL(new Blob([svg], { type: MIME.svg }));
  const load = async () => { const i = new Image(); i.decoding = 'async'; i.src = url; await i.decode().catch(() => new Promise((ok, no) => { if (i.complete && i.naturalWidth) ok(); else { i.onload = ok; i.onerror = () => no(err('decode')); } })); return i; };
  try {
    if (!warm.has(key)) { await load(); await new Promise((r) => setTimeout(r, 180)); warm.add(key); }
    const img = await load(), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    const g = c.getContext('2d');
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); }
    g.drawImage(img, 0, 0, c.width, c.height);
    return { c, w, h };
  } finally { if (!inside) URL.revokeObjectURL(url); }
}
/** k so that the long side of a w × h drawing is at most max pixels, and at most `scale` times its size. */
const fitK = (w, h, max, scale) => Math.min(scale, max / Math.max(w, h));

/** Pages of one picture each: [{c, w, h}] (w, h in CSS pixels: 96 a inch, 72 points). */
async function pagesPdf(list, title) {
  const pages = [];
  for (const { c, w, h } of list) {
    const jpeg = new Uint8Array(await (await blobOf(c, MIME.jpg, 0.92)).arrayBuffer()), pw = w * 0.75, ph = h * 0.75;
    pages.push({ w: pw, h: ph, img: { jpeg, w: c.width, h: c.height, x: 0, y: 0, dw: pw, dh: ph } });
  }
  return new Blob([makePdf(pages, title)], { type: MIME.pdf });
}

/** One picture, or a ZIP of "title-01.png", "title-02.png"… */
async function pictures(blobs, fmt, title) {
  if (blobs.length === 1) return { blob: blobs[0], ext: fmt };
  const pad = Math.max(2, String(blobs.length).length);
  const files = await Promise.all(blobs.map(async (b, i) => [`${title}-${String(i + 1).padStart(pad, '0')}.${fmt}`, new Uint8Array(await b.arrayBuffer()), { store: true }]));
  return { blob: new Blob([await zip(files)], { type: 'application/zip' }), ext: 'zip', count: blobs.length };
}

// ------------------------------------------------------------------ SavWhiteboard

export async function boardOut(file, to, opt = {}) {
  if (to === 'savdia') return diagramOut(file, 'savdia', opt); // SavDiagrams reads boards itself (shapes and arrows become a diagram)
  const [{ readSavwhi, rasterize }, { boardSVG }, { union }] = await Promise.all([import('../../../savwhiteboard/assets/files.js'), import('../../../savwhiteboard/assets/render.js'), import('../../../savwhiteboard/assets/ink.js')]);
  const board = await readSavwhi(file).catch((e) => { throw theirs(e); });
  if (!board.items.length) throw err('empty_drawing');
  const title = board.title || titleOf(file, 'savwhi');
  if (to === 'svg') {
    const fonts = await facesCss(board.items.flatMap((i) => (i.t === 'text' ? [i.ff] : i.t === 'note' ? ['sans'] : [])));
    return { blob: new Blob([boardSVG(board.items, board.settings, { box: union(board.items), fonts })], { type: MIME.svg }), ext: 'svg' };
  }
  const big = to === 'pdf', c = await rasterize(board.items, board.settings, { max: big ? 6000 : +opt.maxSide || 4096, scale: big ? 2.5 : 2, base: WB });
  if (to === 'pdf') {
    const box = union(board.items);
    return { blob: await pagesPdf([{ c, w: (box?.w || 800) + 96, h: (box?.h || 500) + 96 }], title), ext: 'pdf' };
  }
  return { blob: await encode(c, to, +opt.quality || 0.9), ext: to };
}

// ------------------------------------------------------------------ SavDiagrams (and draw.io)

export async function diagramOut(file, to, opt = {}) {
  const f = await import('../../../savdiagrams/assets/files.js');
  // the reader of SavDiagrams knows a draw.io file by its name or its first letter
  const named = /\.(drawio|savdia|savwhi)$/i.test(file.name || '') ? file : new File([file], 'diagram.drawio', { type: file.type });
  const d = await f.readDiagramFile(named).catch((e) => { throw theirs(e); });
  if (!d.items?.length) throw err('empty_drawing');
  const title = d.title || titleOf(file, 'savdia');
  if (to === 'savdia') return { blob: await f.makeSavdia({ ...d, title }), ext: 'savdia' };
  if (to === 'svg') return { blob: new Blob([await f.svgOf(d, DIA)], { type: MIME.svg }), ext: 'svg' };
  const big = to === 'pdf', c = await f.rasterize(d.items, d.settings, { max: big ? 6000 : +opt.maxSide || 4096, scale: big ? 2.5 : 2, base: DIA });
  if (to === 'pdf') {
    const box = f.boxOf(d.items);
    return { blob: await pagesPdf([{ c, w: (box?.w || 400) + 64, h: (box?.h || 240) + 64 }], title), ext: 'pdf' };
  }
  return { blob: await encode(c, to, +opt.quality || 0.9), ext: to };
}

// ------------------------------------------------------------------ SavScores (and MusicXML)

export async function scoreOut(file, to, opt = {}) {
  const f = await import('../../../savscores/assets/files.js');
  const d = await f.readScoreFile(file).catch((e) => { throw theirs(e); });
  const x = { ...d, title: d.title || titleOf(file, 'savsco') };
  if (to === 'savsco') return { blob: await f.makeSavsco(x), ext: 'savsco' };
  if (to === 'musicxml') return { blob: await f.makeMusicXML(x), ext: 'musicxml' };
  if (to === 'mid') { const { toMidi } = await import('../../../savscores/assets/midi.js'); return { blob: toMidi(x), ext: 'mid' }; }
  if (to === 'pdf') return { blob: await f.makePdf(x), ext: 'pdf' };
  const type = to === 'svg' ? 'svg' : MIME[to] || MIME.png;
  const list = await f.pagePictures(x, { base: '../savscores/', type, width: Math.min(6000, +opt.maxSide || 2480), quality: +opt.quality || 0.9 });
  if (!list.length) throw err('empty_drawing');
  if (list.length === 1) return { blob: list[0], ext: to };
  const name = titleOf(file, 'savsco');
  return { blob: await zip(await Promise.all(list.map(async (b, i) => [`${name}-${i + 1}.${to}`, new Uint8Array(await b.arrayBuffer())]))), ext: 'zip', count: list.length };
}

// ------------------------------------------------------------------ SavNotebooks

export async function notesOut(file, to, opt = {}, onProgress) {
  const [{ readSavnot }, { sheetSVG }, { pageSize }] = await Promise.all([import('../../../savnotes/assets/files.js'), import('../../../savnotes/assets/render.js'), import('../../../savnotes/assets/model.js')]);
  const nb = await readSavnot(file).catch((e) => { throw theirs(e); });
  if (!nb.sheets.length) throw err('empty_drawing');
  const title = nb.title || titleOf(file, 'savnot'), [W, H] = pageSize(nb.settings), fonts = await facesCss([nb.settings.font || 'sans']);
  const k = to === 'pdf' ? 2 : fitK(W, H, +opt.px || 2000, 4), list = [];
  for (let n = 0; n < nb.sheets.length; n++) {
    const sheet = nb.sheets[n];
    let page;
    // some browsers do not let a picture with typed text inside (an SVG foreignObject) leave the canvas: then without it
    try { page = await draw(sheetSVG(nb.settings, sheet, { fonts }), k, sheet.bg, 'n' + nb.settings.font); page.c.toDataURL('image/png', 0); } catch { page = await draw(sheetSVG(nb.settings, { ...sheet, doc: '' }, { fonts }), k, sheet.bg, 'n'); }
    list.push({ ...page, w: W, h: H });
    onProgress?.((n + 1) / (nb.sheets.length + 1));
  }
  if (to === 'pdf') return { blob: await pagesPdf(list, title), ext: 'pdf' };
  const blobs = [];
  for (const p of list) blobs.push(await encode(p.c, to, +opt.quality || 0.9));
  return pictures(blobs, to, title);
}

// ------------------------------------------------------------------ SavTasks

const SAVTAS = 'application/vnd.savtasks.list+zip';
/** A cell of CSV (as SavTasks writes it: a formula at the start is made harmless). */
const csvCell = (v) => { const s = String(v ?? ''); return /[",;\n\r]/.test(s) || /^[=+\-@]/.test(s) ? '"' + (/^[=+\-@]/.test(s) ? "'" : '') + s.replace(/"/g, '""') + '"' : s; };

/** The list.json of a .savtas (or the JSON itself). */
async function readSavtas(file) {
  if (file.size > 6e6) throw err('file_big');
  const buf = await file.arrayBuffer(), head = new Uint8Array(buf.slice(0, 2));
  let json;
  try {
    if (head[0] === 0x50 && head[1] === 0x4b) { const files = await unzip(buf, { maxFiles: 20, maxBytes: 30e6 }); json = JSON.parse(text(await files.get('list.json')())); }
    else json = JSON.parse(text(new Uint8Array(buf)).replace(/^\ufeff/, ''));
  } catch { throw err('bad_file'); }
  if (json?.format !== 'savtas' || !Array.isArray(json.tasks)) throw err('bad_file');
  const tasks = json.tasks.filter((x) => x && typeof x.title === 'string').map((x) => ({ ...x, tags: Array.isArray(x.tags) ? x.tags : [], checklist: Array.isArray(x.checklist) ? x.checklist : [] }));
  return { name: String(json.name || titleOf(file, 'savtas')), view: json.view || 'list', columns: Array.isArray(json.columns) ? json.columns : [], tasks };
}

export async function tasksOut(file, to) {
  const l = await readSavtas(file);
  if (!l.tasks.length) throw err('no_tasks');
  if (to === 'csv') {
    // the columns of the CSV of SavTasks
    const col = (k) => l.columns.find((c) => c.id === k)?.name || '';
    const rows = [['Title', 'Notes', 'Start date', 'Due date', 'Due time', 'Priority', 'Starred', 'Labels', 'Checklist', 'Repeat', 'Column', 'Completed', 'List']];
    for (const x of l.tasks) rows.push([x.title, x.notes || '', x.start || '', x.due || '', x.time || '', ['', 'low', 'medium', 'high'][x.priority] || '', x.starred ? 'yes' : '', x.tags.join(', '), x.checklist.map((c) => (c.d ? '[x] ' : '[ ] ') + c.t).join(' | '), x.rrule || '', l.view === 'board' ? col(x.col) : '', x.done ? String(x.done).slice(0, 10) : '', l.name]);
    return { blob: new Blob(['\ufeff' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n'], { type: MIME.csv }), ext: 'csv' };
  }
  if (to === 'md') {
    // the Markdown checklist of SavTasks: by column on a board
    const line = (x) => `- [${x.done ? 'x' : ' '}] ${x.title}${x.due ? ' (' + (x.start ? x.start + ' → ' : '') + x.due + (x.time ? ' ' + x.time : '') + ')' : ''}${x.tags.length ? ' ' + x.tags.map((g) => '#' + g).join(' ') : ''}` + x.checklist.map((c) => `\n  - [${c.d ? 'x' : ' '}] ${c.t}`).join('');
    let md = `# ${l.name}\n\n`;
    if (l.view === 'board' && l.columns.length) for (const c of l.columns) { const list = l.tasks.filter((x) => x.col === c.id); if (list.length) md += `## ${c.name}\n\n${list.map(line).join('\n')}\n\n`; }
    else md += l.tasks.map(line).join('\n') + '\n';
    return { blob: new Blob([md], { type: MIME.md }), ext: 'md' };
  }
  if (to === 'txt') {
    const line = (x) => `${x.done ? '✓' : '•'} ${x.title}${x.due ? ' (' + x.due + (x.time ? ' ' + x.time : '') + ')' : ''}${x.notes ? '\n    ' + String(x.notes).replace(/\n/g, '\n    ') : ''}` + x.checklist.map((c) => `\n    ${c.d ? '✓' : '•'} ${c.t}`).join('');
    return { blob: new Blob([`${l.name}\n\n${l.tasks.map(line).join('\n')}\n`], { type: MIME.txt }), ext: 'txt' };
  }
  throw err('no_route');
}

/** Lines of text as tasks, as SavTasks reads them: "- [ ] buy bread", "* milk", "1. call Anna", "[x] done"; indented lines are subtasks. */
function linesToTasks(s) {
  const out = [];
  for (const raw of String(s).replace(/\r/g, '').split('\n')) {
    if (!raw.trim() || /^\s*#/.test(raw)) continue;
    const sub = /^(\s{2,}|\t)/.test(raw) && out.length;
    const m = /^\s*(?:[-*+•✓]|\d+[.)])?\s*(?:\[( |x|X)\])?\s*(.+)$/.exec(raw);
    if (!m) continue;
    const title = m[2].trim().slice(0, 255), done = /x/i.test(m[1] || '') || /^\s*✓/.test(raw);
    if (sub) out[out.length - 1].checklist.push({ t: title.slice(0, 200), d: done });
    else out.push({ title, notes: '', checklist: [], tags: [], priority: 0, starred: false, done: done ? new Date().toISOString() : null });
    if (out.length >= 1000) break;
  }
  return out;
}

export async function textToTasks(file) {
  if (file.size > 6e6) throw err('file_big');
  const s = (await file.text()).replace(/^\ufeff/, ''), tasks = linesToTasks(s);
  if (!tasks.length) throw err('no_tasks');
  // the title of a Markdown list (# Shopping) names the list
  const name = (/^\s*#\s+(.+)$/m.exec(s)?.[1] || titleOf(file, 'txt')).trim().slice(0, 120);
  const json = { format: 'savtas', version: 1, app: 'SavConverter', exported: new Date().toISOString(), name, view: 'list', columns: [], tasks };
  return { blob: await zip([['mimetype', SAVTAS, { store: true }], ['list.json', JSON.stringify(json, null, 1)]], SAVTAS), ext: 'savtas' };
}
