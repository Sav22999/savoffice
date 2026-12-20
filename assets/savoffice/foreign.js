/**
 * SavOffice — the files of other programs (Word, Excel, PowerPoint, OpenDocument, RTF, e-books…) and the ones of SavOffice
 * that are not documents, read for the previews (./preview.js, which loads this only when one of them is shown).
 *
 * Nothing is read in a new way here: each file is opened by the app that opens it when someone chooses it on the device, in
 * the browser, so the preview shows what that app would.
 *
 *   readForeign(file, e) -> what is inside, as the previews draw it (e: the extension; READS in ./preview.js lists them all)
 *     {title, settings, blocks}   a document or a book, as in a .savdoc          _as: 'savdoc' | 'savboo'
 *     {title, settings, sheets}   a workbook, as in a .savspr; also the events   _as: 'savspr'
 *                                 of a calendar and the contacts of an address book, one a row
 *     {title, meta, slides}       a presentation, as in a .savpre                _as: 'savpre'
 *     {blob}                      a drawing or the first page of a score as a     _as: 'picture' | 'pdf'
 *                                 picture, a notebook as a PDF
 *     {text}                      a list of tasks                                _as: 'text'
 *   A file of Keynote, Pages or Numbers is not read: the picture of its first page that its app keeps inside is shown
 *   (iworkPicture, also from parts of a file at an address, so a large one is not downloaded whole); of a .savpdf, the PDF
 *   inside it (savpdfPdf, the same way). The files of the other apps (forms, schedules, newsletters, invitations, classes,
 *   chat archives, groups of expenses, trackers, libraries) are read by ./appfiles.js, as documents or as workbooks.
 *   The pictures of the first two and of the presentations come with _names and _part, as in officeParts.
 *   An error with the code 'empty' (nothing in it), 'no_picture' (an iWork file saved without its picture) or 'bad_file':
 *   damaged, protected by a password, or not what its name says.
 *
 * Nothing is sent anywhere: the pictures of a presentation stay in the memory of this page (the «guest» of SavPresentations).
 */
const EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'image/svg+xml': 'svg' };

/** The pictures of a file, from memory: names like the ones inside a file of SavOffice, and their blob: addresses. */
function withPictures(d, as, pics) {
  return Object.defineProperties(d, {
    _as: { value: as }, _names: { value: [...pics.keys()] },
    _part: { value: async (path) => (pics.has(path) ? URL.createObjectURL(pics.get(path)) : '') },
  });
}

async function readDocument(file, app) {
  const { readFile } = app === 'savbooks' ? await import('../../savbooks/assets/files.js') : await import('../../savdocuments/assets/files.js');
  const d = await readFile(file), pics = new Map();
  for (const [id, b] of Object.entries(d.images || {})) pics.set(`media/${id}.${EXT[b.type] || 'png'}`, b);
  return withPictures({ title: d.title, settings: d.settings, blocks: d.blocks }, app === 'savbooks' ? 'savboo' : 'savdoc', pics);
}

const asBook = (b) => Object.defineProperty({ title: b.title, settings: b.settings, sheets: b.sheets }, '_as', { value: 'savspr' });
async function readWorkbook(file) {
  return asBook(await (await import('../../savspreadsheets/assets/files.js')).readFile(file));
}

/** Contacts and events, one a row: the columns where nobody has anything are left out, the names of the others stand out. */
async function readRows(file, e) {
  let csv;
  if (e === 'vcf' || e === 'vcard' || e === 'savcon') {
    const C = await import('../../savconverter/assets/engines/contacts.js');
    csv = await C.writeContacts(await C.readContacts(file, e === 'savcon' ? e : 'vcf'), 'csv');
  } else {
    const C = await import('../../savconverter/assets/engines/calendar.js');
    csv = await C.writeCalendar(await C.readCalendar(file, e === 'savcal' ? e : 'ics'), 'csv');
  }
  const { parseDelimited } = await import('../../savspreadsheets/assets/files.js');
  const { colName } = await import('../../savspreadsheets/assets/model.js');
  const rows = parseDelimited((await csv.text()).replace(/^﻿/, ''), ',').slice(0, 2001);
  const used = (rows[0] || []).map((_, c) => c).filter((c) => rows.some((r, i) => i && r[c]?.trim()));
  const cells = {}, cols = {};
  used.forEach((c, i) => {
    const wide = Math.max(...rows.slice(0, 200).map((r) => (r[c] || '').length));
    cols[colName(i + 1)] = { w: Math.max(80, Math.min(320, wide * 7 + 16)) };
    rows.forEach((r, n) => { if (r[c]) cells[colName(i + 1) + (n + 1)] = { v: r[c].replace(/\s*\n\s*/g, ' · '), ...(n ? {} : { s: { b: 1 } }) }; });
  });
  return asBook({ title: '', settings: {}, sheets: [{ name: 'Sheet1', cells, cols }] });
}

async function readSlides(file, e) {
  const P = '../../savpresentations/assets/';
  const [{ state }, { guest, urls }, { unzip }] = await Promise.all([import(P + 'core.js'), import(P + 'local.js'), import(P + 'zip.js')]);
  // the pictures stay in memory: without these two the reader would send them to a server
  state.local = 'preview';
  guest.on = true;
  const head = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  let d;
  if (head[0] === 0xd0 && head[1] === 0xcf) d = await (await import(P + 'import-ppt.js')).readPpt(new Uint8Array(await file.arrayBuffer()), file.name);
  else {
    const z = await unzip(file);
    d = z.names.includes('ppt/presentation.xml') ? await (await import(P + 'import-pptx.js')).readPptx(z, file.name) : await (await import(P + 'import-odp.js')).readOdp(z, file.name);
  }
  // its pictures leave the memory of SavPresentations and stay with the file, so they go when the preview does
  const media = {}, pics = new Map();
  for (const [, id] of JSON.stringify(d.slides).matchAll(/"l:([a-z0-9]{12})"/g)) {
    const m = guest.media.get(id);
    if (!m) continue;
    media['l:' + id] = id;
    pics.set('media/' + id, m.blob);
    guest.media.delete(id);
    URL.revokeObjectURL(urls.get(id));
    urls.delete(id);
  }
  return withPictures({ title: d.title, meta: d.meta, slides: d.slides, media }, 'savpre', pics);
}

async function readDrawing(file, e) {
  const A = await import('../../savconverter/assets/engines/apps.js');
  const made = (blob, as) => Object.defineProperty({ blob }, '_as', { value: as });
  if (e === 'savnot') return made((await A.notesOut(file, 'pdf')).blob, 'pdf');
  if (e === 'savtas') return Object.defineProperty({ text: await (await A.tasksOut(file, 'txt')).blob.text() }, '_as', { value: 'text' });
  return made((await (e === 'savwhi' ? A.boardOut : A.diagramOut)(file, 'png', { maxSide: 2400 })).blob, 'picture');
}

/** A score of SavScores or a MusicXML file: its first page, engraved by SavScores. */
async function readScore(file) {
  const f = await import('../../savscores/assets/files.js');
  const d = await f.readScoreFile(file).catch((e) => { throw Object.assign(new Error('bad_file'), { code: e?.code === 'file_big' ? 'file_big' : 'bad_file' }); });
  const g = await f.pngOf(d, { base: '../savscores/', width: 1800, trim: true });
  return Object.defineProperty({ blob: g.blob }, '_as', { value: 'picture' });
}

/**
 * One of the files inside a ZIP, read from parts of it: only the index at its end and that file. zip: {size, get(start,
 * end) -> Uint8Array}; picks: [[path, as, type]], the first one found is read; max: its largest size. -> {blob} with _as.
 */
async function zipEntry(zip, picks, max) {
  const bad = () => Object.assign(new Error('bad_file'), { code: 'bad_file' });
  const tail = Math.min(zip.size, 65557), end = await zip.get(zip.size - tail, zip.size), v = new DataView(end.buffer, end.byteOffset, end.length);
  let e = end.length - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw bad();
  const n = v.getUint16(e + 10, true), dirSize = v.getUint32(e + 12, true), dirAt = v.getUint32(e + 16, true);
  if (dirAt + dirSize > zip.size) throw bad(); // ZIP64: a file over 4 GB
  const dir = await zip.get(dirAt, dirAt + dirSize), d = new DataView(dir.buffer, dir.byteOffset, dir.length), found = new Map();
  for (let i = 0, p = 0; i < n && p + 46 <= dir.length && d.getUint32(p, true) === 0x02014b50; i++) {
    const nl = d.getUint16(p + 28, true), name = new TextDecoder().decode(dir.subarray(p + 46, p + 46 + nl));
    found.set(name, { method: d.getUint16(p + 10, true), csize: d.getUint32(p + 20, true), size: d.getUint32(p + 24, true), off: d.getUint32(p + 42, true) });
    p += 46 + nl + d.getUint16(p + 30, true) + d.getUint16(p + 32, true);
  }
  const pick = picks.find(([k]) => found.has(k));
  if (!pick) throw Object.assign(new Error('no_picture'), { code: 'no_picture' });
  const f = found.get(pick[0]);
  if (f.size > max || (f.method !== 0 && f.method !== 8)) throw bad();
  const head = await zip.get(f.off, f.off + 30), hv = new DataView(head.buffer, head.byteOffset, 30), at = f.off + 30 + hv.getUint16(26, true) + hv.getUint16(28, true);
  let bytes = await zip.get(at, at + f.csize);
  if (f.method === 8) bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
  return Object.defineProperty({ blob: new Blob([bytes], { type: pick[2] }) }, '_as', { value: pick[1] });
}

/**
 * The picture a file of Keynote, Pages or Numbers keeps of its first page: preview.jpg (since 2013), or the Quick Look ones of
 * iWork '09 (a PDF of the whole file, or a small picture). file: {size, get(start, end) -> Uint8Array}. Only the index at the
 * end of the ZIP and the picture are read. An error 'no_picture': saved without one, nothing to show.
 */
export const iworkPicture = (file) => zipEntry(file, [['preview.jpg', 'picture', 'image/jpeg'], ['QuickLook/Preview.pdf', 'pdf', 'application/pdf'], ['QuickLook/Thumbnail.jpg', 'picture', 'image/jpeg']], 40e6);
/** The PDF inside a .savpdf of SavPdfs (document.pdf, kept as it is), from parts of the file: any size. */
export const savpdfPdf = (file) => zipEntry(file, [['document.pdf', 'pdf', 'application/pdf']], 600e6).catch((e) => { throw e?.code === 'no_picture' ? Object.assign(new Error('bad_file'), { code: 'bad_file' }) : e; });
/** What a file of Keynote, Pages or Numbers, or a .savpdf, shows, from parts of it: only what is needed is read. */
export const fromParts = (kind, file) => (kind === 'savpdf' ? savpdfPdf(file) : iworkPicture(file));

/** A form, a schedule, a newsletter, an invitation, a class, a chat archive, a group of expenses, a tracker, a library (./appfiles.js). */
async function readApp(file, e) {
  const [d, as, pics] = await (await import('./appfiles.js')).readAppFile(file, e);
  return withPictures(d, as, pics);
}
const blobParts = (b) => ({ size: b.size, get: async (s, e) => new Uint8Array(await b.slice(s, e).arrayBuffer()) });

const KINDS = { document: (f) => readDocument(f, 'savdocuments'), book: (f) => readDocument(f, 'savbooks'), sheet: readWorkbook, rows: readRows, slides: readSlides, drawing: readDrawing, score: readScore, savpdf: (f) => savpdfPdf(blobParts(f)), app: readApp, iwork: (f) => iworkPicture(blobParts(f)) };

/** file: its bytes (a Blob); e: its extension; kind: how it is read (READS of ./preview.js). */
export async function readForeign(file, e, kind) {
  try { return await KINDS[kind](new File([file], 'file.' + e, { type: file.type }), e); } catch (err) {
    console.warn('SavOffice: not read for the preview (.' + e + ')', err);
    const code = err?.code === 'no_picture' ? err.code : /^(empty_drawing|no_events|no_contacts|no_tasks)$/.test(err?.code) ? 'empty' : 'bad_file';
    throw Object.assign(new Error(code), { code });
  }
}
