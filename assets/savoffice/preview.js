/**
 * SavOffice — the previews of the files, the same in every app (SavDrive: My drive, the Vault, the folders shared with a
 * link; SavMail: the attachments of a message): the large window with the arrows to the files next to it, and what it shows:
 *
 *   pictures        also HEIC and TIFF (./decode.js) where the browser cannot draw them
 *   PDF             the pages drawn by SavPdfs (./pdfview.js)
 *   video, audio    the players of SavComponents
 *   text, code      the first part, as text: a page (HTML) shows its source, never runs
 *   SavOffice       a document, a book, a spreadsheet or a presentation, drawn by its own app; a board, a diagram, a notebook
 *                   or a list as the app exports it (./foreign.js)
 *   other programs  Word, Excel, PowerPoint, OpenDocument, RTF, e-books, calendars, contacts: every file an app of SavOffice
 *                   can open, read and drawn by that app (READS, ./foreign.js)
 *   archives        what is inside, from the index: nothing is extracted
 *
 * Where the bytes come from is the business of the app (its drive, its vault, a mail server): it gives a `source`.
 * Nothing found in a file can run, and nothing in it can call another site (see `harmless`).
 *
 *   import { previewKit, kindOf } from '../../assets/savoffice/preview.js';
 *   const kit = previewKit({ h, icon, put, iconBtn, dialog, ctxAt }, { lang: getLang });   the ui.js of the app
 *   kit.open({
 *     files, index,                 the files: {name, size, mime, …}, and the one to begin with
 *     source: {                     x: the file; every one is optional, `url` or `blob` is needed
 *       url(x),                     its address on this site (pictures, PDF, video, audio)
 *       blob(x),                    its bytes as a Blob: used when there is no address, and to decode HEIC and TIFF
 *       text(x, big),               {text, whole} (otherwise from its bytes)
 *       office(x),                  the JSON inside a file of SavOffice (otherwise from its bytes: {@link officeFrom})
 *       foreign(x, big),            a file in READS, read and kept by the app (otherwise, or null: from its bytes, as {@link
 *                                   foreignFrom} gives it, and forgotten with the window)
 *       archive(x, big),            its index, as savdrive/lib/archive.php gives it (without it: no preview)
 *       thumb(x),                   the address of its small picture, when the file itself cannot be drawn
 *     },
 *     info: (x, d, nav) => nodes,   the bar under it (its size, the buttons)
 *     menu: (x, d, nav) => items,   the menu of the right button on it
 *     onshow(x), decoded(x, blob),  a file is shown; a HEIC or TIFF had to be decoded here
 *     max, none: (x) => text,       bytes above which nothing is read; the words for a file that cannot be shown
 *     onclose,
 *   });                           the window; its fresh(list) takes what changed meanwhile about these files (a new name, a star)
 *   kit.contentView(x, big, source) what is inside a text, a file of SavOffice or an archive, large or small (a card)
 *
 * Its styles are in preview.css, linked by the page. DOM only, its own texts.
 */
import { canDecode, decodeJpeg } from './decode.js';
import { pdfView } from './pdfview.js';
import { APPS, NAMES, appOf } from '../../savdrive/assets/office.js';
import { text as utf8, unzip } from '../../savdrive/assets/zip.js';

/** An address inside SavOffice, whatever page this runs in. */
const at = (path) => new URL('../../' + path, import.meta.url).href;
export const ext = (name) => (/\.([a-z0-9]+)$/i.exec(name || '')?.[1] || '').toLowerCase();

const TX = {
  arc_sum: ['{n} files · {size} extracted', '{n} file · {size} una volta estratti'],
  arc_sum1: ['1 file · {size} extracted', '1 file · {size} una volta estratto'],
  arc_folders: ['{n} folders', '{n} cartelle'],
  arc_items: ['{n} files', '{n} file'],
  arc_more: ['Only the first {n} entries are shown.', 'Sono mostrate solo le prime {n} voci.'],
  arc_more_n: ['+ {n} more', '+ altri {n}'],
  arc_partial: ['This archive is too long to read whole: the list and the totals cover only the part that was read.', 'Questo archivio è troppo lungo da leggere tutto: l\'elenco e i totali riguardano solo la parte letta.'],
  arc_locked: ['Protected by a password: the names can be seen, the contents can be opened only with the password.', 'Protetto da password: si vedono i nomi, ma il contenuto si apre solo con la password.'],
  arc_locked_all: ['Protected by a password, names included: download it and open it with the password.', 'Protetto da password, nomi compresi: scaricalo e aprilo con la password.'],
  arc_7z: ['The list of a 7z archive is compressed and cannot be read here: download it to see what it contains.', 'L\'elenco di un archivio 7z è compresso e non si può leggere qui: scaricalo per vedere cosa contiene.'],
  arc_bad: ['This archive cannot be read: it may be damaged, or of a kind not known here.', 'Questo archivio non si può leggere: potrebbe essere danneggiato, o di un tipo che qui non si conosce.'],
  arc_empty: ['This archive is empty.', 'Questo archivio è vuoto.'],
  arc_note: ['What is inside, read without extracting anything: download the archive to use the files.', 'Il contenuto, letto senza estrarre nulla: scarica l\'archivio per usare i file.'],
  pv_none: ['This kind of file cannot be shown here: download it to open it.', 'Questo tipo di file non si può mostrare qui: scaricalo per aprirlo.'],
  pv_app: ['A file of {app}: open it in its app to see and change it.', 'Un file di {app}: aprilo nella sua app per vederlo e modificarlo.'],
  pv_edit: ['Open it in {app} to change it.', 'Aprilo in {app} per modificarlo.'],
  pv_foreign: ['Preview by {app}: the look may differ a little from the original.', 'Anteprima di {app}: l’aspetto può essere un po’ diverso dall’originale.'],
  pv_cut: ['Only the first part is shown.', 'È mostrata solo la prima parte.'],
  pv_iwork: ['The first page, as {app} saved it in the file. SavOffice cannot open it: export it from {app} as {fmt} to change it here.', 'La prima pagina, come {app} l’ha salvata nel file. SavOffice non può aprirlo: esportalo da {app} come {fmt} per modificarlo qui.'],
  pv_bad: ['This file could not be read: it may be damaged or protected by a password. Download it to open it.', 'Non è stato possibile leggere questo file: potrebbe essere danneggiato o protetto da password. Scaricalo per aprirlo.'],
  pv_empty: ['This file is empty.', 'Questo file è vuoto.'],
  sheets: ['Sheets', 'Fogli'],
  pv_office: ['This is how it begins: open it in {app} to see it all and change it.', 'Ecco come inizia: aprilo in {app} per vederlo tutto e modificarlo.'],
  previous: ['Previous', 'Precedente'],
  next: ['Next', 'Successivo'],
  pv_big: ['Too big for a preview: download it to open it.', 'Troppo grande per l’anteprima: scaricalo per aprirlo.'],
  pv_failed: ['The preview could not be loaded: try again in a moment, or download the file.', 'Non è stato possibile caricare l’anteprima: riprova tra poco, oppure scarica il file.'],
};
const ICONS = { // Lucide (ISC), for the apps that do not have them
  "file": '<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/>',
  "file-archive": '<path d="M13.659 22H18a2 2 0 0 0 2-2V8a2.4 2.4 0 0 0-.706-1.706l-3.588-3.588A2.4 2.4 0 0 0 14 2H6a2 2 0 0 0-2 2v11.5"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M8 12v-1"/><path d="M8 18v-2"/><path d="M8 7V6"/><circle cx="8" cy="20" r="2"/>',
  "file-image": '<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><circle cx="10" cy="12" r="2"/><path d="m20 17-1.296-1.296a2.41 2.41 0 0 0-3.408 0L9 22"/>',
  "file-video": '<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="m10 11 5 3-5 3v-6Z"/>',
  "file-audio": '<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><circle cx="10" cy="17" r="2"/><path d="M12 17v-6l3 1.5"/>',
  "file-code": '<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M10 12.5 8 15l2 2.5"/><path d="m14 12.5 2 2.5-2 2.5"/>',
  "table-2": '<path d="M3 9h18"/><path d="M9 3v18"/><rect x="3" y="3" width="18" height="18" rx="2"/>',
  "presentation": '<path d="M2 3h20"/><path d="M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3"/><path d="m7 21 5-5 5 5"/>',
  "lock": '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  "folder-open": '<path d="m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2"/>',
  "info": '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  "music": '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  "folder": '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
  // the ones of the players (sav-video, sav-audio)
  "repeat": '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
  "rotate-ccw": '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  "captions": '<rect width="18" height="14" x="3" y="5" rx="2" ry="2"/><path d="M7 15h4M15 15h2M7 11h2M13 11h4"/>',
  "volume-2": '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.364 18.364a9 9 0 0 0 0-12.728"/>',
  "volume-x": '<path d="M11 4.702a.7.7 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.7.7 0 0 0 11 19.298z"/><path d="m16.5 14.5 5-5"/><path d="m16.5 9.5 5 5"/>',
  "picture-in-picture-2": '<path d="M21 9V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v10c0 1.1.9 2 2 2h4"/><rect width="10" height="7" x="12" y="13" rx="2"/>',
};
let ready = false;
function setup() {
  if (ready) return;
  ready = true;
  for (const [k, v] of Object.entries(ICONS)) window.Sav?.registerIcon?.(k, v);
}

// ------------------------------------------------------------------ what a file is

export const OFFICE_PREVIEW = ['savdoc', 'savboo', 'savspr', 'savpre'];
/**
 * The other files an app of SavOffice opens, by extension, and how they are read (./foreign.js, loaded when one is shown).
 * A text (.txt, .md, .html) is not here: it is shown as text. ACCEPT of each app has its list.
 */
export const READS = Object.fromEntries(Object.entries({
  document: 'docx doc odt rtf', book: 'epub fb2', sheet: 'xlsx xlsm xls ods csv tsv', slides: 'pptx ppt odp',
  rows: 'ics ical vcf vcard savcal savcon', drawing: 'savwhi savdia drawio savnot savtas', score: 'savsco musicxml mxl',
  iwork: 'key pages numbers', // no app of SavOffice opens them: the picture of the first page their app keeps inside (./foreign.js)
  savpdf: 'savpdf', // the PDF inside it
  app: 'savfor savsch savnew savinv savcla savcha savspl savtra savrea', // forms, schedules… as a document or a workbook (./appfiles.js)
}).flatMap(([kind, list]) => list.split(' ').map((e) => [e, kind])));
/** The app that draws each kind of file not its own, for the line under the preview. */
const DRAWN_BY = { document: 'savdocuments', book: 'savbooks', sheet: 'savspreadsheets', slides: 'savpresentations', drawing: 'savdiagrams', score: 'savscores' }; // (a drawing not of SavOffice: draw.io)
/** Read from parts of the file at its address (HTTP ranges): only the picture of an iWork file, the PDF of a .savpdf. */
const PARTS = new Set(['iwork', 'savpdf']);
/** Read whole in the browser: above this, only the download. */
const MAX_FOREIGN = 40e6;
/** Archives whose contents can be listed (7z only says why it cannot). */
export const isArchive = (name) => /\.(zip|tar|tgz|gz|rar|7z)$/i.test(name || '');

/*
 * Media detected like SavPhotos: the MIME decides first; when it is missing or generic (octet-stream) the extension does.
 * Every image/* and video/* and audio/* is shown (the browser decides what it can actually play), so what SavPhotos opens
 * SavDrive opens too (SVG stays a file: SavDrive does not give it inline; from its bytes it is shown, as a picture: no
 * script of it runs).
 */
const EXT_IMG = /^(png|jpe?g|gif|webp|avif|bmp|heic|heif|tiff?)$/;
const EXT_VIDEO = /^(mp4|mov|m4v|3gp|3gpp|webm|mkv|avi|ogv)$/;
const EXT_AUDIO = /^(mp3|wav|ogg|oga|flac|m4a|aac|opus)$/;
const genericMime = (m) => !m || m === 'application/octet-stream' || m === 'binary/octet-stream';
/** What a file is, for its icon, its colour and how it can be shown: {ic, c, k: folder|office|image|video|audio|pdf|text|file}. */
export function kindOf(it) {
  if (it.kind === 'folder') return { ic: 'folder', c: it.color || '#5f7d95', k: 'folder' };
  const m = (it.mime || '').toLowerCase(), e = ext(it.name), g = genericMime(m);
  if (it.app || appOf(it.name)) return { ic: 'file', c: '#0a6fb0', k: 'office' };
  if (m === 'image/svg+xml' || (g && e === 'svg')) return { ic: 'file-image', c: '#c45a0c', k: 'file' };
  if (m.startsWith('image/') || (g && EXT_IMG.test(e))) return { ic: 'file-image', c: '#c45a0c', k: 'image' };
  if (m.startsWith('video/') || (g && EXT_VIDEO.test(e))) return { ic: 'file-video', c: '#c93a2f', k: 'video' };
  if (m.startsWith('audio/') || (g && EXT_AUDIO.test(e))) return { ic: 'file-audio', c: '#86329e', k: 'audio' };
  if (m === 'application/pdf' || (g && e === 'pdf')) return { ic: 'file-text', c: '#c62f3b', k: 'pdf' };
  if (/^(xlsx|xls|ods|csv|tsv|numbers)$/.test(e)) return { ic: 'table-2', c: '#4d7c0f', k: e === 'csv' || e === 'tsv' ? 'text' : 'file' };
  if (/^(pptx|ppt|odp|key)$/.test(e)) return { ic: 'presentation', c: '#6d3bef', k: 'file' };
  if (/^(docx|doc|odt|rtf|pages|epub)$/.test(e)) return { ic: 'file-text', c: '#1f56d1', k: 'file' };
  if (/^(zip|rar|7z|tar|gz|tgz|bz2|xz)$/.test(e)) return { ic: 'file-archive', c: '#7b5434', k: 'file' };
  if (/^(json|js|mjs|ts|html|htm|css|xml|php|py|java|c|cpp|h|rb|go|rs|sh|yml|yaml|sql|kt|swift)$/.test(e)) return { ic: 'file-code', c: '#0b7a87', k: 'text' };
  if (m.startsWith('text/') || /^(application\/(json|xml)|message\/rfc822)$/.test(m) || /^(txt|md|log|ini|cfg|eml|ics|vcf)$/.test(e)) return { ic: 'file-text', c: '#55646f', k: 'text' };
  return { ic: 'file', c: '#55646f', k: 'file' };
}

/** The type given to the bytes of a file shown from memory: only the ones shown, never a page of this site. */
const TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', avif: 'image/avif', bmp: 'image/bmp', svg: 'image/svg+xml', heic: 'image/heic', heif: 'image/heif', tif: 'image/tiff', tiff: 'image/tiff',
  mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', ogv: 'video/ogg', mkv: 'video/x-matroska', '3gp': 'video/3gpp', mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg', oga: 'audio/ogg', opus: 'audio/ogg', wav: 'audio/wav', flac: 'audio/flac', pdf: 'application/pdf' };
const isSvg = (x) => (x.mime || '').toLowerCase() === 'image/svg+xml' || (genericMime((x.mime || '').toLowerCase()) && ext(x.name) === 'svg');
const typeOf = (x) => (/^(image|video|audio)\//i.test(x.mime || '') ? x.mime.toLowerCase() : TYPES[ext(x.name)] || 'application/octet-stream');

// ------------------------------------------------------------------ a file of SavOffice, read here

/**
 * A file may come from anyone (an attachment): what its app puts in a style must never hold an address, or opening the
 * preview would call another site and tell its sender. Texts are escaped or cleaned by the apps themselves.
 */
const CALLS = /\\|url\s*\(|image(-set)?\s*\(|src\s*\(/i;
function harmless(v, skip, key = '') {
  if (typeof v === 'string') return skip.includes(key) ? (key === 'html' ? harmlessHtml(v) : v) : CALLS.test(v) ? '' : v;
  if (Array.isArray(v)) return v.map((x) => harmless(x, skip, key));
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, harmless(x, skip, k)]));
  return v;
}
/** The text of a slide keeps its colours, sizes and typefaces in data-c, data-s, data-f, data-m. */
function harmlessHtml(html) {
  if (!CALLS.test(html) && !html.includes('&')) return html;
  const doc = new DOMParser().parseFromString(html, 'text/html');
  for (const n of doc.querySelectorAll('[data-c],[data-s],[data-f],[data-m],[style]')) for (const a of ['data-c', 'data-s', 'data-f', 'data-m', 'style']) if (CALLS.test(n.getAttribute(a) || '')) n.removeAttribute(a);
  return doc.body.innerHTML;
}
/** What keeps its words as they are in each kind of file (escaped or cleaned when it is drawn). */
const WORDS = { savdoc: ['h', 'title'], savboo: ['h', 'title'], savspr: ['v', 'f', 'nf', 'name', 'title'], savpre: ['html', 'title', 'alt', 'notes'] };

/**
 * The JSON inside a file of SavOffice, from its bytes (a ZIP). `_names`: the names inside it; `_part(path)`: one of its
 * pictures as a blob: address. A source that reads it on a server gives the same two.
 */
export async function officeFrom(bytes) {
  const files = await unzip(bytes, { maxFiles: 4000, maxBytes: 200e6 });
  for (const name of ['document.json', 'book.json', 'workbook.json', 'deck.json']) if (files.has(name)) {
    return officeParts(JSON.parse(utf8(await files.get(name)())), [...files.keys()], async (path) => {
      const read = files.get(path);
      return read ? URL.createObjectURL(new Blob([await read()], { type: /\.svg$/i.test(path) ? 'image/svg+xml' : '' })) : '';
    });
  }
  throw new Error('preview');
}
export const officeParts = (d, names, part) => Object.defineProperties(d, { _names: { value: names || [] }, _part: { value: part } });

/** A file in READS from its bytes (a Blob), as ./foreign.js gives it. */
export async function foreignFrom(blob, name) {
  const e = ext(name);
  return (await import('./foreign.js')).readForeign(blob, e, READS[e]);
}
/** The app of a file of Apple's iWork, and what to export it as to open it in SavOffice. */
const IWORK = { key: { app: 'Keynote', fmt: '.pptx' }, pages: { app: 'Pages', fmt: '.docx' }, numbers: { app: 'Numbers', fmt: '.xlsx' } };
/** Parts of a file at an address (HTTP ranges), for a large file of which only a few bytes are needed. */
const rangesOf = (url, size) => ({
  size,
  async get(start, end) {
    const r = await fetch(url, { credentials: 'same-origin', headers: { Range: `bytes=${start}-${end - 1}` } });
    if (!r.ok) throw new Error('preview');
    const b = new Uint8Array(await r.arrayBuffer());
    return r.status === 206 ? b : b.subarray(start, end); // a server that gives the whole file
  },
});
/** The bytes of a file: from the app, or from its address. */
async function bytesOf(x, source) {
  if (source.blob) return source.blob(x);
  const r = await fetch(source.url(x), { credentials: 'same-origin' });
  if (!r.ok) throw new Error('preview');
  return r.blob();
}

/** The beginning of a text as it is shown: pretty when it is a small JSON. */
const pretty = (x, { text, whole }) => {
  if (ext(x.name) === 'json' && whole) { try { return JSON.stringify(JSON.parse(text), null, 2); } catch { /* as it is */ } }
  return text;
};

export function previewKit(ui, { lang = () => 'en' } = {}) {
  const { h, icon, put, iconBtn, dialog, ctxAt } = ui;
  const t = (k, v = {}) => (TX[k]?.[lang() === 'it' ? 1 : 0] ?? k).replace(/\{(\w+)\}/g, (m, x) => v[x] ?? m);
  const getLang = lang;
  const bytes = (n) => {
    const u = ['B', 'KB', 'MB', 'GB', 'TB'];
    let i = 0, v = +n || 0;
    while (v >= 1024 && i < u.length - 1) { v /= 1024; i++; }
    return `${v.toLocaleString(lang(), { maximumFractionDigits: v < 10 && i ? 1 : 0 })} ${u[i]}`;
  };
  /** Text of an HTML fragment, without running or loading anything in it. */
  const plain = (html) => new DOMParser().parseFromString(String(html || ''), 'text/html');

  // ---------------------------------------------------------------- texts, and the plain view of the files of SavOffice

  function textView(s, big) {
    const lines = String(s).replace(/\r\n?/g, '\n').split('\n').slice(0, big ? 4000 : 16);
    return h('pre' + (big ? '.pvtext' : '.tprev'), lines.join('\n'));
  }

  function docView(d, big) {
    const page = h('div' + (big ? '.dprev.big' : '.dprev'));
    if (d.title && big) page.append(h('h2', String(d.title)));
    let n = 0;
    for (const b of Array.isArray(d.blocks) ? d.blocks : []) {
      const doc = plain(b.h), el = doc.body.firstElementChild, txt = (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
      if (!txt) continue;
      const tag = el?.localName || 'p';
      page.append(h(/^h[1-3]$/.test(tag) ? 'b' : /^(ul|ol)$/.test(tag) ? 'p.li' : 'p', txt));
      if (++n >= (big ? 400 : 14)) break;
    }
    if (!n) page.append(h('p.empty', '…'));
    return page;
  }

  function sheetView(d, big) {
    const sh = (d.sheets || []).find((x) => !x.hidden) || (d.sheets || [])[0] || {};
    const cells = sh.cells || {}, R = big ? 40 : 9, C = big ? 12 : 5;
    const col = (c) => { let s = ''; for (c++; c > 0; c = Math.floor((c - 1) / 26)) s = String.fromCharCode(65 + ((c - 1) % 26)) + s; return s; };
    const val = (k) => { const c = cells[k]; if (!c) return ''; const v = c.v ?? (c.f ? '=' + c.f : ''); return typeof v === 'number' ? v.toLocaleString() : String(v); };
    return h('div' + (big ? '.sprev.big' : '.sprev'), h('table', h('thead', h('tr', h('th', ''), Array.from({ length: C }, (_, c) => h('th', col(c))))),
      h('tbody', Array.from({ length: R }, (_, r) => h('tr', h('th', String(r + 1)), Array.from({ length: C }, (_, c) => h('td', val(col(c) + (r + 1)))))))));
  }

  function slideView(d, big) {
    const W = +d.meta?.w || 1920, H = +d.meta?.h || 1080;
    const s = [...(d.slides || [])].sort((a, b) => (a.pos || 0) - (b.pos || 0))[0];
    const box = h('div' + (big ? '.pslide.big' : '.pslide'), { style: `aspect-ratio:${W} / ${H}` });
    for (const el of Object.values(s?.d?.els || {})) {
      const txt = (plain(el.html).body.textContent || '').trim();
      if (!txt || !Number.isFinite(+el.x)) continue;
      box.append(h('span', { style: `left:${(el.x / W) * 100}%;top:${(el.y / H) * 100}%;width:${(el.w / W) * 100}%;font-size:${Math.max(4, Math.min(14, (el.h / H) * 26))}cqw`, class: el.y < H * 0.35 ? 'ttl' : '' }, txt));
    }
    return box;
  }

  // ---------------------------------------------------------------- archives

  /** The entries as folders and files, with what each folder holds (folders that the archive does not list are made up). */
  function treeOf(entries) {
    const node = (name, dir) => ({ name, dir, kids: new Map(), size: 0, files: 0, time: null });
    const root = node('', true);
    for (const e of entries) {
      const parts = e.path.split('/').filter(Boolean);
      let n = root;
      parts.forEach((p, i) => {
        const last = i === parts.length - 1;
        let k = n.kids.get(p);
        if (!k) n.kids.set(p, (k = node(p, !last || e.dir)));
        if (!last) k.dir = true;
        else { if (e.dir) k.dir = true; else if (!k.dir) k.size = e.size; k.time = e.time || k.time; }
        n = k;
      });
    }
    const sum = (n) => { if (!n.dir) return; n.size = 0; n.files = 0; n.folders = 0; for (const k of n.kids.values()) { sum(k); n.size += k.size; n.files += k.dir ? k.files : 1; n.folders += k.dir ? 1 + k.folders : 0; } };
    sum(root);
    return root;
  }
  const sortedKids = (n) => [...n.kids.values()].sort((a, b) => (b.dir - a.dir) || a.name.localeCompare(b.name, getLang(), { numeric: true, sensitivity: 'base' }));
  /** The icon of a name inside an archive (by its extension only: nothing in it is read). */
  function entryIcon(k) {
    if (k.dir) return 'folder';
    const e = ext(k.name);
    if (/^(png|jpe?g|gif|webp|avif|bmp|svg|heic|tiff?)$/.test(e)) return 'file-image';
    if (/^(mp4|webm|mov|mkv|avi)$/.test(e)) return 'file-video';
    if (/^(mp3|wav|ogg|flac|m4a|aac)$/.test(e)) return 'file-audio';
    if (/^(zip|rar|7z|tar|gz|tgz|bz2|xz)$/.test(e)) return 'file-archive';
    if (/^(json|js|mjs|ts|html?|css|xml|php|py|java|c|cpp|h|rb|go|rs|sh|ya?ml|sql|kt|swift)$/.test(e)) return 'file-code';
    if (/^(xlsx?|ods|csv|tsv)$/.test(e)) return 'table-2';
    if (/^(pptx?|odp|key)$/.test(e)) return 'presentation';
    if (/^(txt|md|pdf|docx?|odt|rtf|pages|epub|log)$/.test(e)) return 'file-text';
    return 'file';
  }
  const day = (s) => (s ? new Date(s.replace(' ', 'T') + 'Z').toLocaleDateString((getLang() === 'it' ? 'it-IT' : 'en-GB'), { day: 'numeric', month: 'short', year: 'numeric' }) : '');

  /** One row of the tree; a folder opens on a click, and its rows are made only then (an archive can hold thousands). */
  function arcRow(k, depth, open) {
    const cells = [icon(entryIcon(k)), h('span.arc-n', { title: k.name }, k.name), h('small.arc-s', k.dir ? `${t('arc_items', { n: k.files.toLocaleString((getLang() === 'it' ? 'it-IT' : 'en-GB')) })} · ${bytes(k.size)}` : bytes(k.size)), h('small.arc-d', day(k.time))];
    if (!k.dir) return h('div.arc-r', { style: `--d:${depth}` }, h('span.arc-c'), cells);
    const kids = h('div.arc-k');
    const det = h('details.arc-f', h('summary.arc-r', { style: `--d:${depth}` }, h('span.arc-c', icon('chevron-right')), cells), kids);
    let made = false;
    const make = () => { if (made) return; made = true; kids.append(...sortedKids(k).map((c) => arcRow(c, depth + 1, false))); };
    det.addEventListener('toggle', () => { if (det.open) make(); });
    if (open) { det.open = true; make(); }
    return det;
  }

  function archiveView(a, big) {
    const root = treeOf(a.entries || []);
    if (!big) {
      // the card: the first names at the top (inside the only folder, when everything is in one)
      let top = root;
      while (top.kids.size === 1 && sortedKids(top)[0].dir && sortedKids(top)[0].kids.size) top = sortedKids(top)[0];
      const kids = sortedKids(top), shown = kids.slice(0, 7);
      if (!kids.length) return null;
      return h('div.aprev', top !== root ? h('div.arc-r.top', icon('folder-open'), h('span.arc-n', top.name)) : null, shown.map((k) => h('div.arc-r', icon(entryIcon(k)), h('span.arc-n', k.name))),
        kids.length > shown.length ? h('div.arc-r.more', t('arc_more_n', { n: kids.length - shown.length })) : null);
    }
    const note = (ic, text, cls = '') => h('p.arc-note' + cls, icon(ic), h('span', text));
    if (a.unsupported) return h('div.pvnone', h('span.tic.big', { style: '--fc:#7b5434' }, icon('file-archive')), h('p.muted', t(a.format === '7z' ? 'arc_7z' : 'arc_bad')));
    if (a.encrypted && !root.kids.size) return h('div.pvnone', h('span.tic.big', { style: '--fc:#7b5434' }, icon('lock')), h('p.muted', t('arc_locked_all')));
    if (!root.kids.size) return h('div.pvnone', h('span.tic.big', { style: '--fc:#7b5434' }, icon('file-archive')), h('p.muted', t('arc_empty')));
    const kids = sortedKids(root);
    // open the first level, and the next one too when everything is inside one folder
    const rows = kids.map((k) => arcRow(k, 0, kids.length === 1));
    return h('div.arcv',
      h('div.arc-h', h('span.tic', { style: '--fc:#7b5434' }, icon('file-archive')), h('div', h('b', String(a.format || '').toUpperCase()),
        h('small.muted', [t(a.total === 1 ? 'arc_sum1' : 'arc_sum', { n: a.total.toLocaleString((getLang() === 'it' ? 'it-IT' : 'en-GB')), size: bytes(a.bytes) }), root.folders ? ' · ' + t('arc_folders', { n: root.folders.toLocaleString((getLang() === 'it' ? 'it-IT' : 'en-GB')) }) : ''].join('')))),
      a.encrypted ? note('lock', t('arc_locked'), '.warn') : null,
      a.partial ? note('info', t('arc_partial'), '.warn') : a.truncated ? note('info', t('arc_more', { n: (a.entries || []).length.toLocaleString((getLang() === 'it' ? 'it-IT' : 'en-GB')) })) : null,
      h('div.arc-t', { role: 'tree' }, rows),
      h('p.pvnote.muted', t('arc_note')));
  }

  // ---------------------------------------------------------------- files of SavOffice, drawn by their own apps

  /*
   * A document, a book, a spreadsheet or a presentation is drawn with the code of its app (../<app>/assets/…: the same
   * small pictures as in its home, the same styles), inside a shadow root with the stylesheets of that app, so nothing of
   * this app and of that one mixes. The typefaces are declared once in the page (a shadow root cannot declare them). The
   * pictures inside the file become blob: addresses. If the app cannot draw it, the plain text view below is used.
   */
  const sheets = new Set();
  const pageSheet = (href) => { if (sheets.has(href)) return; sheets.add(href); document.head.append(h('link', { rel: 'stylesheet', href })); };
  function shadowBox(css, kids, cls = '') {
    const host = h('div.oview' + cls), root = host.attachShadow({ mode: 'open' });
    root.append(...css.map((href) => h('link', { rel: 'stylesheet', href })), h('style', { html: ':host{display:block;contain:content}.opages{display:grid;gap:16px}.opages.narrow{max-width:760px;margin:0 auto}.opages>*{box-shadow:0 2px 12px rgb(0 0 0 / .16),0 0 0 1px rgb(0 0 0 / .06);border-radius:4px;overflow:hidden;background:#fff}'
      // the pages of a document (laid out at their size, then made as wide as the window) and a whole sheet, with its headers kept in sight
      + '.print-pages.paged{display:grid;gap:20px;justify-content:center}.paged .psheet{box-shadow:0 2px 12px rgb(0 0 0 / .16),0 0 0 1px rgb(0 0 0 / .06);border-radius:4px}'
      + '.mini-wrap.mbig{width:max-content;min-width:100%;overflow:visible;container-type:normal;pointer-events:auto}.mbig tr:first-child th{position:sticky;top:0;z-index:2}.mbig th:first-child{position:sticky;left:0;z-index:1}.mbig tr:first-child th:first-child{z-index:3}' }), ...[kids].flat());
    return host;
  }
  /** The pictures of the file: name inside the ZIP → blob: address (made once per file). */
  function mediaOf(d) {
    if (d._media) return d._media;
    const out = new Map();
    Object.defineProperty(d, '_media', { value: out });
    return out;
  }
  async function blobUrl(d, path, w = 0) {
    const m = mediaOf(d), key = path + '|' + w;
    if (!m.has(key)) m.set(key, (async () => {
      try {
        if (d._files) { const read = d._files.get(path); return read ? URL.createObjectURL(new Blob([await read()], { type: /\.svg$/i.test(path) ? 'image/svg+xml' : '' })) : ''; }
        if (!d._names?.includes(path)) return '';
        return (await d._part?.(path, w)) || '';
      } catch { return ''; }
    })());
    return m.get(key);
  }

  /** Marks a view that does not show the whole file. */
  const cutAt = (cut, view) => { view.pvCut = cut; return view; };

  async function slidesApp(d, big) {
    const [R, T, Lc] = await Promise.all([import('../../savpresentations/assets/render.js'), import('../../savpresentations/assets/themes.js'), import('../../savpresentations/assets/local.js')]);
    if (!sheets.has('sp-fonts')) { sheets.add('sp-fonts'); document.head.append(h('style', { html: T.fontFaces().replaceAll('url("fonts/', `url("${at('savpresentations/fonts/')}`) })); }
    const all = [...(d.slides || [])].sort((a, b) => (a.pos || 0) - (b.pos || 0)), shown = all.filter((s) => !s.d?.hide);
    const list = big ? shown.slice(0, 60) : shown.slice(0, 1);
    // the pictures of the slides shown: "m:<id>" → the file inside the ZIP (deck.json media: src → name)
    const media = d.media || {};
    // a picture that is not inside the file (an older one): from SavPresentations, where its pictures are public by id
    const fromApp = (v) => { const id = 'sd-' + v.slice(2); Lc.urls.set(id, at('savpresentations/api/?r=media&id=') + encodeURIComponent(v.slice(2))); return 'l:' + id; };
    const fix = async (v) => {
      if (typeof v === 'string') return media[v] ? (await blobUrl(d, 'media/' + media[v], big ? 1600 : 480)) || fromApp(v) : /^m:[A-Za-z0-9]{8,64}$/.test(v) ? fromApp(v) : v;
      if (Array.isArray(v)) return Promise.all(v.map(fix));
      if (v && typeof v === 'object') { const o = {}; for (const [k, x] of Object.entries(v)) o[k] = await fix(x); return o; }
      return v;
    };
    const ctx = T.context({ ...d.meta, format: { w: 1920, h: 1080, ...d.meta?.format }, theme: d.meta?.theme || {} });
    const thumbs = [];
    for (const s of list) thumbs.push(R.fluidThumb(await fix(s.d || { els: {} }), ctx, { index: all.indexOf(s), count: all.length }));
    return cutAt(shown.length > list.length, shadowBox([at('savpresentations/assets/app.css')], big ? h('div.opages', thumbs) : thumbs, big ? '.big.oslides' : '.oslides'));
  }

  /**
   * The pages of a document as its app prints them: laid out by its own editor (read only), in a place nobody sees, at their
   * real size. (In the window they would be measured while it is still opening, and their text would break elsewhere.)
   */
  const MAX_BLOCKS = 1500, MAX_PAGES = 60;
  async function paged(app, css, doc, title, imageUrl) {
    const [{ Editor }, S, { useFonts }] = await Promise.all([import(`../../${app}/assets/editor.js`), import(`../../${app}/assets/settings.js`), import(`../../${app}/assets/fonts.js`)]);
    const settings = { ...S.DEFAULTS, ...doc.settings }, paper = h('div.paper');
    useFonts(settings);
    const lab = h('div', { 'aria-hidden': 'true', style: 'position:fixed;left:-20000px;top:0;width:2400px;height:10px;overflow:hidden;visibility:hidden' }), root = lab.attachShadow({ mode: 'open' });
    const links = css.map((href) => h('link', { rel: 'stylesheet', href }));
    const styled = Promise.all(links.map((l) => new Promise((ok, no) => { l.onload = ok; l.onerror = no; setTimeout(no, 15000); })));
    root.append(...links, paper);
    document.body.append(lab);
    let e = null;
    try {
      await styled;
      e = new Editor(paper, { editable: false, labels: {}, imageUrl: (id) => imageUrl(id) || '', zoom: () => 1, onChange() {} });
      e.load({ settings, blocks: doc.blocks.map((b, i) => ({ id: 'pv' + i.toString(36).padStart(6, '0'), h: b.h })) }, title);
      // again with its typefaces and the size of its pictures
      await Promise.race([Promise.all([document.fonts.ready, ...[...paper.querySelectorAll('img')].map((i) => i.decode?.().catch(() => {}))]), new Promise((r) => setTimeout(r, 8000))]);
      e.layout();
      const out = e.pager.printable(e.settings, title), n = out.children.length;
      while (out.children.length > MAX_PAGES) out.lastChild.remove();
      out.classList.add('paged');
      // a link opens in a window of its own (this page stays); one to another place of the document goes nowhere here
      for (const l of out.querySelectorAll('a[href]')) if (/^https?:/i.test(l.getAttribute('href'))) { l.target = '_blank'; l.rel = 'noopener noreferrer'; } else l.removeAttribute('href');
      return { out, cut: n > MAX_PAGES, width: e.pager.g.pw };
    } finally {
      try { e?.destroy(); } catch { /* gone */ }
      lab.remove();
    }
  }

  async function pagesApp(app, d, big) {
    const base = at(`${app}/assets/`);
    pageSheet(base + 'fonts.css');
    const [T, C] = await Promise.all([import(`../../${app}/assets/thumbs.js`), import(`../../${app}/assets/clean.js`)]);
    const list = Array.isArray(d.blocks) ? d.blocks : [];
    const blocks = list.slice(0, big ? MAX_BLOCKS : 60).map((b) => ({ h: C.cleanBlocks(String(b?.h || ''))[0] })).filter((b) => b.h);
    // the pictures: media/<id>.<ext> inside the file
    const pictures = async (some) => {
      const used = new Set(some.flatMap((b) => [...b.h.matchAll(/data-i="([a-f0-9]{24})"/g)].map((m) => m[1]))), urls = {};
      await Promise.all((d._names || []).map(async (name) => { const m = /^media\/([a-f0-9]{24})\.\w+$/.exec(name); if (m && used.has(m[1])) urls[m[1]] = await blobUrl(d, name, big ? 1600 : 480); }));
      return (id) => urls[id] || undefined;
    };
    const settings = d.settings || {}, css = [base + 'doc.css', base + 'app.css'];
    if (big && blocks.length) try {
      const { out, cut, width } = await paged(app, css, { settings, blocks }, String(d.title || ''), await pictures(blocks));
      const host = shadowBox(css, out, '.big.opage');
      new ResizeObserver(() => { const w = host.clientWidth - 36; if (w > 0) out.style.zoom = Math.min(1.1, w / width); }).observe(host);
      return cutAt(cut || list.length > MAX_BLOCKS, host);
    } catch (err) { console.warn('SavOffice: the pages could not be laid out', err); } // page by page, about as long as a page
    // the pages: a page ends at a page break or after 26 blocks (as the small picture of the app); a card shows the first
    const pages = [];
    let cur = [];
    for (const b of blocks) { if (/class="pb"/.test(b.h) || cur.length >= 26) { if (cur.length) pages.push(cur); cur = []; if (/class="pb"/.test(b.h)) continue; } cur.push(b); }
    if (cur.length || !pages.length) pages.push(cur);
    const shown = big ? pages.slice(0, 40) : pages.slice(0, 1);
    const imageUrl = await pictures(shown.flat());
    if (!big) return shadowBox(css, T.fluidMini({ settings, blocks: shown[0] }, imageUrl), '.opage');
    return cutAt(list.length > blocks.length || pages.length > shown.length, shadowBox(css, h('div.opages.narrow', shown.map((p) => T.fluidMini({ settings, blocks: p }, imageUrl))), '.big.opage'));
  }

  async function sheetApp(d, big) {
    const [T, M, F] = await Promise.all([import('../../savspreadsheets/assets/thumbs.js'), import('../../savspreadsheets/assets/model.js'), import('../../savspreadsheets/assets/formula.js')]);
    // the formulas computed by the engine of SavSpreadsheets (the file keeps the formulas, not always their results)
    const book = M.normalize({ settings: d.settings || {}, sheets: (d.sheets || []).map((x, i) => ({ id: x.id || 's' + (i + 1), ...x })) });
    if (d._as) book.settings.lang = getLang() === 'it' ? 'it' : 'en'; // a file of another program: numbers as the reader writes them
    const seen = book.sheets.filter((x) => !x.hidden), first = seen[0] || book.sheets[0];
    if (!first) throw new Error('empty');
    // the results another program kept are enough; a formula without one is computed
    let engine = null;
    if (d._as !== 'savspr' || book.sheets.some((x) => Object.values(x.cells).some((c) => c.f && c.v === undefined))) {
      try { engine = new F.Engine(book, book.settings.lang || 'en'); engine.recalc(); } catch { engine = null; }
    }
    const value = (sh) => (engine ? (k) => { const v = engine.value(sh, k); return F.isErr(v) ? v.code : v; } : undefined);
    const css = [at('savspreadsheets/assets/app.css')], of = (sh) => ({ ...sh, settings: book.settings });
    if (!big) return shadowBox(css, T.miniSheet(of(first), { rows: 14, cols: 7, value: value(first) }), '.osheet');
    const view = (sh) => {
      const e = M.shownExtent(sh), rows = Math.min(300, Math.max(40, e.r + 2)), cols = Math.min(40, Math.max(12, e.c + 1));
      return cutAt(e.r > rows || e.c > cols, shadowBox(css, T.miniSheet(of(sh), { big: true, rows, cols, value: value(sh) }), '.big.osheet'));
    };
    if (seen.length < 2) return view(first);
    // its sheets, one at a time, as in the app
    const box = h('div.pvsheets'), tabs = h('div.pvtabs', { role: 'tablist', 'aria-label': t('sheets') });
    const pick = (sh, b) => {
      const v = view(sh);
      for (const x of tabs.children) x.setAttribute('aria-selected', String(x === b));
      put(box, v, tabs);
      cutAt(v.pvCut, box);
      box.dispatchEvent(new Event('pvcut'));
    };
    tabs.append(...seen.map((sh) => { const b = h('button', { type: 'button', role: 'tab', 'aria-selected': 'false', onclick: () => pick(sh, b) }, String(sh.name || '')); return b; }));
    pick(first, tabs.firstChild);
    return box;
  }

  /** A board, a diagram or the first page of a score, as a picture; a notebook, as a PDF (its card keeps the icon). */
  function drawnView(x, { blob, _as }, big, keep) {
    if (_as === 'pdf') return big ? pdfView(blob, { title: x.name }) : null;
    const src = URL.createObjectURL(blob);
    keep?.(src);
    return big ? h('img.pvimg.pvdrawn', { src, alt: x.name }) : h('div.oview.oboard', { style: 'background:#fff' }, h('img', { src, alt: '', onload: () => URL.revokeObjectURL(src) }));
  }

  /** What a file looks like inside, or null when it cannot be shown this way. */
  async function contentView(x, big, source, keep) {
    const e = ext(x.name);
    if (isArchive(x.name)) { const a = await source.archive?.(x, big); return a ? archiveView(a, big) : null; }
    const read = READS[e] && (big || kindOf(x).k !== 'text'); // a card of a .csv, .ics or .vcf: its first lines
    if (read || OFFICE_PREVIEW.includes(e)) {
      let raw = read && (await source.foreign?.(x, big));
      const mine = !raw && (read || !source.office);
      if (!read) raw = await (source.office ? source.office(x) : bytesOf(x, source).then(async (b) => officeFrom(new Uint8Array(await b.arrayBuffer()))));
      // of a long .csv its beginning is enough
      else if (!raw && PARTS.has(READS[e]) && source.url) raw = await (await import('./foreign.js')).fromParts(READS[e], rangesOf(source.url(x), x.size));
      else if (!raw) raw = await foreignFrom(/^[ct]sv$/.test(e) && source.text ? new Blob([(await source.text(x, true)).text]) : await bytesOf(x, source), x.name);
      if (raw._as === 'text') return textView(raw.text, big);
      if (raw._as === 'picture' || raw._as === 'pdf') return drawnView(x, raw, big, keep);
      const as = raw._as || e;
      // made harmless once per file: the same object is drawn small in a card and large in the window
      if (!raw._safe) Object.defineProperty(raw, '_safe', { value: officeParts(harmless(raw, WORDS[as]), raw._names, raw._part) });
      const d = raw._safe;
      if (raw._as && !d._as) Object.defineProperty(d, '_as', { value: raw._as });
      try {
        if (as === 'savpre') return await slidesApp(d, big);
        if (as === 'savspr') return await sheetApp(d, big);
        return await pagesApp(as === 'savboo' ? 'savbooks' : 'savdocuments', d, big);
      } catch (err) {
        console.warn('SavOffice: the app could not draw', x.name, err); // the plain view instead
        return as === 'savspr' ? sheetView(d, big) : as === 'savpre' ? slideView(d, big) : docView(d, big);
      } finally {
        // read only for this window: its pictures go with it
        if (keep && mine) for (const p of mediaOf(d).values()) p.then((u) => u && keep(u));
      }
    }
    if (source.text) return textView(pretty(x, await source.text(x, big)), big);
    const b = await source.blob(x), top = big ? 400000 : 4000, whole = b.size <= top;
    const text = new TextDecoder().decode(await b.slice(0, top).arrayBuffer());
    return textView(pretty(x, { text, whole }) + (whole ? '' : '\n…'), big);
  }

  // ---------------------------------------------------------------- the window

  const appPic = (app, size) => h('img', { src: at(`${app}/icons/favicon.svg`), alt: '', width: size, height: size, class: 'appic' });
  /** A file that cannot be shown: its icon, its name and why. */
  const noneView = (x, text) => {
    const k = kindOf(x), app = x.app || appOf(x.name);
    return h('div.pvnone', app ? appPic(app, 72) : h('span.tic.big', { style: `--fc:${k.c}` }, icon(k.ic)), h('b', x.name), h('p.muted', text || (app ? t('pv_app', { app: NAMES[app] || app }) : t('pv_none'))));
  };

  /**
   * A file drawn in `stage`. o: as for open; alive(): whether it is still the one to show; keep(url): a blob: address to be
   * let go when the file is no longer shown.
   */
  async function show(stage, x, { source, decoded, max = 0, none, alive = () => stage.isConnected, keep = () => {} }) {
    setup();
    let k = kindOf(x).k;
    const app = x.app || appOf(x.name), gone = () => put(stage, noneView(x, none?.(x)));
    const e = ext(x.name), read = READS[e], any = source.blob || source.url;
    const inside = read ? any : k === 'text' ? source.text || source.blob : OFFICE_PREVIEW.includes(e) ? source.office || any : isArchive(x.name) && source.archive;
    if (!source.url && isSvg(x)) k = 'image';
    if (!inside && !/^(image|pdf|video|audio)$/.test(k)) return gone();
    const cut = (/^[ct]sv$/.test(e) && source.text) || (PARTS.has(read) && source.url); // only its beginning is read; of a Keynote, Pages or Numbers file only its picture, of a .savpdf its PDF
    if ((max && x.size > max) || (read && !cut && x.size > MAX_FOREIGN)) return put(stage, noneView(x, t('pv_big')));
    const wait = () => put(stage, h('sav-spinner', { style: 'font-size:2rem' }));
    try {
      if (inside) {
        // the first part of a text or JSON file; a document, spreadsheet or presentation of SavOffice drawn as it begins;
        // what is inside an archive
        wait();
        const v = await contentView(x, true, source, keep);
        if (!alive()) return;
        if (!v) return gone();
        put(stage, v);
        const by = DRAWN_BY[read], note = h('p.pvnote.muted');
        const say = () => { note.textContent = app ? t(v.pvCut ? 'pv_office' : 'pv_edit', { app: NAMES[app] || app }) : read === 'iwork' ? t('pv_iwork', IWORK[e]) : [by && t('pv_foreign', { app: NAMES[by] }), v.pvCut && t('pv_cut')].filter(Boolean).join(' '); };
        say();
        v.addEventListener('pvcut', say); // another sheet of the same file
        if (note.textContent || read === 'sheet') stage.append(note);
        return;
      }
      let src = source.url?.(x), blob = null;
      if (!src) {
        wait();
        blob = new Blob([await source.blob(x)], { type: isSvg(x) ? 'image/svg+xml' : typeOf(x) });
        if (!alive()) return;
        if (k !== 'pdf') keep(src = URL.createObjectURL(blob));
      }
      if (k === 'pdf') return put(stage, pdfView(blob || src, { title: x.name }));
      if (k === 'video') return put(stage, h('sav-video.pvvid', { src, label: x.name }));
      if (k === 'audio') return put(stage, h('div.pvaud', icon('music'), h('sav-audio', { src, label: x.name })));
      // a picture: a skeleton until it has arrived (as in SavPhotos)
      const spin = h('sav-skeleton.pvload', { shape: 'rect', 'aria-hidden': 'true' });
      // one the browser cannot draw: the small picture the server made, then the "no preview" note
      const fallback = () => {
        const small = source.thumb?.(x);
        if (!small) return gone();
        put(stage, h('img.pvimg', { src: small, alt: x.name, onload: () => spin.remove(), onerror: gone }), spin);
      };
      // a HEIC or TIFF this browser cannot draw: the file is decoded here (./decode.js)
      const decode = async () => {
        try {
          if (!blob) {
            if (source.blob) blob = await source.blob(x);
            else { const r = await fetch(src, { credentials: 'same-origin' }); if (!r.ok) throw new Error('heic'); blob = await r.blob(); }
          }
          const jpg = await decodeJpeg(blob, x.mime, x.name, 4096, 0.9);
          if (!stage.contains(im)) return; // another file is shown meanwhile
          keep(im.src = URL.createObjectURL(jpg));
          decoded?.(x, blob);
        } catch { if (stage.contains(im)) fallback(); }
      };
      const bad = () => (canDecode(x.mime, x.name) && !im.dataset.heic ? (im.dataset.heic = '1', decode()) : fallback());
      const im = h('img.pvimg', { src, alt: x.name, onload: () => spin.remove(), onerror: bad });
      put(stage, im, spin);
      if (im.complete && !im.naturalWidth && !isSvg(x)) bad();
      else if (im.complete) spin.remove();
    } catch (err) { if (alive()) put(stage, noneView(x, t({ bad_file: 'pv_bad', empty: 'pv_empty', no_picture: 'pv_none' }[err?.code] || 'pv_failed'))); }
  }

  /** The files in a large window, one at a time; the arrows (the keys too) go to the ones next to it. */
  function open({ files, index = 0, info, menu, onshow, onclose, ...o }) {
    setup();
    getSelection()?.removeAllRanges(); // the double click that opened it would leave the picture selected (tinted)
    let i = Math.max(0, index), turn = 0, urls = [];
    const stage = h('div.pvstage'), bar = h('div.pvinfo'), many = files.length > 1;
    const free = () => { for (const u of urls) URL.revokeObjectURL(u); urls = []; };
    const head = () => { const x = files[i]; d.setAttribute('label', x.name); put(bar, info?.(x, d, nav) || []); };
    const go = () => {
      const x = files[i], n = ++turn;
      free();
      head();
      onshow?.(x);
      show(stage, x, { ...o, alive: () => n === turn, keep: (u) => (n === turn ? urls.push(u) : URL.revokeObjectURL(u)) });
    };
    const nav = (dir) => { if (!many) return; i = (i + dir + files.length) % files.length; go(); };
    const d = dialog({ title: files[i].name, width: '72rem', cls: 'pv', body: [h('div.pvwrap',
      many ? iconBtn('chevron-left', t('previous'), () => nav(-1), { class: 'pvnav l' }) : null, stage,
      many ? iconBtn('chevron-right', t('next'), () => nav(1), { class: 'pvnav r' }) : null), bar], onclose: () => { turn++; free(); onclose?.(); } });
    // a finger goes to the file before or after (installed there are no arrows): not on what scrolls or has its own gestures
    let from = null;
    stage.addEventListener('touchstart', (e) => { from = many && document.documentElement.dataset.installed && e.touches.length === 1 && !e.target.closest?.('video, audio, sav-video, sav-audio, iframe, .pvtext, .pvsheets, .arc-t, .oview') ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
    stage.addEventListener('touchmove', (e) => { if (e.touches.length > 1) from = null; }, { passive: true });
    stage.addEventListener('touchend', (e) => {
      if (!from) return;
      const x = e.changedTouches[0].clientX - from[0], y = e.changedTouches[0].clientY - from[1];
      from = null;
      if (Math.abs(x) > 60 && Math.abs(x) > 2 * Math.abs(y)) nav(x < 0 ? 1 : -1);
    }, { passive: true });
    d.addEventListener('keydown', (e) => {
      if (/^(video|audio|sav-video|sav-audio|input|sav-input)$/.test(e.composedPath()[0]?.localName || '') || e.defaultPrevented) return; // the arrows of a player are its own
      if (e.key === 'ArrowLeft') nav(-1); else if (e.key === 'ArrowRight') nav(1);
    });
    // the right button on the preview: what can be done with this file
    if (menu) d.addEventListener('contextmenu', (e) => {
      if (!stage.contains(e.target) && !bar.contains(e.target)) return;
      e.preventDefault();
      const x = files[i], items = menu(x, d, nav);
      ctxAt(e.clientX, e.clientY, many ? items.flatMap((m) => (m === 'nav' ? ['-', ['chevron-left', t('previous'), () => nav(-1)], ['chevron-right', t('next'), () => nav(1)]] : [m])) : items.filter((m) => m !== 'nav'), { label: x.name });
    });
    // the files as they are now, by id: the title and the bar follow, what is shown stays (unless it became another kind of file)
    d.fresh = (list) => {
      for (const now of list) {
        const x = files.find((q) => q.id === now.id);
        if (!x) continue;
        const was = JSON.stringify(x), kind = ext(x.name);
        Object.assign(x, now);
        if (x === files[i] && JSON.stringify(x) !== was) { if (ext(x.name) === kind) head(); else go(); }
      }
    };
    go();
    return d;
  }

  return { contentView, open, show, noneView, shadowBox, pageSheet, sheets };
}
