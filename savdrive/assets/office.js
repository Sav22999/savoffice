/**
 * The files of SavOffice inside SavDrive: an empty one of each kind is made here, in the format of its app (the same
 * ZIP its app writes with "Download"), and kept in the drive like any other file. "Open in …" opens the app with
 * ?savdrive=<id>: the app reads the file from ../savdrive/api/?r=file.get (same site, the cookie of SavDrive) and opens
 * it as it opens a file chosen on the device; the cloud next to the grid of the apps saves it back into the same file
 * (see assets/savoffice/savoffice.js).
 */
import { zip } from './zip.js';

const id = () => Math.random().toString(36).slice(2, 10);

/** ext => {app, name, mime, blank(title)}: the kinds SavDrive can create, in the order of the menu. */
export const KINDS = {
  savdoc: { app: 'savdocuments', name: 'SavDocuments', k: 'k_doc', mime: 'application/vnd.savdocuments.document+zip', file: 'document.json',
    blank: (title) => ({ format: 'savdoc', version: 1, title, settings: {}, blocks: [{ id: id(), h: '<p><br></p>' }] }) },
  savspr: { app: 'savspreadsheets', name: 'SavSpreadsheets', k: 'k_spr', mime: 'application/vnd.savspreadsheets.workbook+zip', file: 'workbook.json',
    blank: (title) => ({ format: 'savspr', version: 1, title, settings: {}, sheets: [{ name: 'Sheet1' }] }) },
  savpre: { app: 'savpresentations', name: 'SavPresentations', k: 'k_pre', mime: 'application/vnd.savpresentations', file: 'deck.json',
    blank: (title) => ({ app: 'SavPresentations', version: 1, title, meta: {}, slides: [{ sid: id(), pos: 1, d: { els: {} } }], media: {} }) },
  savboo: { app: 'savbooks', name: 'SavBooks', k: 'k_boo', mime: 'application/vnd.savbooks.book+zip', file: 'book.json',
    blank: (title) => ({ format: 'savboo', version: 1, title, settings: {}, blocks: [{ id: id(), h: '<p><br></p>' }] }) },
  savwhi: { app: 'savwhiteboard', name: 'SavWhiteboard', k: 'k_whi', mime: 'application/vnd.savwhiteboard.board+zip', file: 'board.json',
    blank: (title) => ({ format: 'savwhi', version: 1, app: 'SavWhiteboard', exported: new Date().toISOString(), title, settings: {}, items: [] }) },
  savnot: { app: 'savnotes', name: 'SavNotebooks', k: 'k_not', mime: 'application/vnd.savnotes.notebook+zip', file: 'notebook.json',
    blank: (title) => ({ format: 'savnot', version: 1, app: 'SavNotebooks', exported: new Date().toISOString(), title, settings: {}, sheets: [{ id: id(), items: [] }] }) },
  savdia: { app: 'savdiagrams', name: 'SavDiagrams', k: 'k_dia', mime: 'application/vnd.savdiagrams.diagram+zip', file: 'diagram.json',
    blank: (title) => ({ format: 'savdia', version: 1, app: 'SavDiagrams', exported: new Date().toISOString(), title, settings: {}, items: [] }) },
  savsco: { app: 'savscores', name: 'SavScores', k: 'k_sco', mime: 'application/vnd.savscores.score+zip', file: 'score.json',
    // a piano score of eight empty measures in 4/4, C major, 100 to the quarter (SavScores cleans and completes it)
    blank: (title) => ({ format: 'savsco', version: 1, app: 'SavScores', exported: new Date().toISOString(), title, settings: { parts: [{ id: 'p1', ins: 'piano', staves: [{ clef: 'G' }, { clef: 'F' }] }] },
      items: Array.from({ length: 8 }, (_, i) => ({ id: 'm' + id(), t: 'm', ...(i ? {} : { ts: [4, 4], key: 0, tempo: { bpm: 100, bu: 4 } }), ...(i === 7 ? { bl: 'final' } : {}), s: { 'p1.0': [[{ id: 'e' + id(), d: 0, r: 1 }]], 'p1.1': [[{ id: 'e' + id(), d: 0, r: 1 }]] } })) }) },
};

/** The app of a file name (any kind of SavOffice, also the ones SavDrive cannot create), or null. */
export const APPS = { savdoc: 'savdocuments', savspr: 'savspreadsheets', savpre: 'savpresentations', savboo: 'savbooks', savwhi: 'savwhiteboard', savnot: 'savnotes', savdia: 'savdiagrams', savsco: 'savscores', savfor: 'savforms', savtas: 'savtasks', savcal: 'savcalendar', savsch: 'savschedules', savnew: 'savnewsletters', savspl: 'savsplits', savinv: 'savinvites', savcha: 'savchats', savcla: 'savclasses', savtra: 'savtrackers', savcon: 'savcontacts', savrea: 'savreads', savpdf: 'savpdfs' };
export const NAMES = { savdocuments: 'SavDocuments', savspreadsheets: 'SavSpreadsheets', savpresentations: 'SavPresentations', savbooks: 'SavBooks', savwhiteboard: 'SavWhiteboard', savnotes: 'SavNotebooks', savdiagrams: 'SavDiagrams', savscores: 'SavScores', savforms: 'SavForms', savtasks: 'SavTasks', savcalendar: 'SavCalendar', savschedules: 'SavSchedules', savnewsletters: 'SavNewsletters', savsplits: 'SavSplits', savinvites: 'SavInvites', savchats: 'SavChats', savclasses: 'SavClasses', savtrackers: 'SavTrackers', savcontacts: 'SavContacts', savreads: 'SavReads', savpdfs: 'SavPdfs' };
export const appOf = (name) => APPS[(/\.([a-z]+)$/i.exec(name || '')?.[1] || '').toLowerCase()] || null;
/**
 * The files of other formats an app of SavOffice opens and edits (an .xlsx in SavSpreadsheets): «Open in …» opens them
 * there too, and the app saves them back in their own format when it can write it (assets/savoffice/savoffice.js).
 */
export const EDITS = { xlsx: 'savspreadsheets', xlsm: 'savspreadsheets', xls: 'savspreadsheets', ods: 'savspreadsheets', csv: 'savspreadsheets', tsv: 'savspreadsheets',
  docx: 'savdocuments', doc: 'savdocuments', odt: 'savdocuments', rtf: 'savdocuments', epub: 'savbooks', fb2: 'savbooks', pptx: 'savpresentations', ppt: 'savpresentations', odp: 'savpresentations', drawio: 'savdiagrams', musicxml: 'savscores', mxl: 'savscores',
  ics: 'savcalendar', ical: 'savcalendar' };
/** Files an app can also open and save back, offered only in the menu (a text file is not a list of SavTasks by itself). */
export const ALSO = { md: 'savtasks', markdown: 'savtasks', txt: 'savtasks' };
export const alsoOf = (name) => ALSO[(/\.([a-z0-9]+)$/i.exec(name || '')?.[1] || '').toLowerCase()] || null;
/** The app that edits a file: its own (appOf), or one that opens its format. */
export const editorOf = (name) => appOf(name) || EDITS[(/\.([a-z0-9]+)$/i.exec(name || '')?.[1] || '').toLowerCase()] || null;

/** An empty file of this kind, ready to upload. */
export async function blankFile(ext, title) {
  const k = KINDS[ext];
  const blob = await zip([['mimetype', k.mime, { store: true }], [k.file, JSON.stringify(k.blank(title))]], k.mime);
  return new File([blob], `${title}.${ext}`, { type: k.mime });
}

/** Opens a file of the drive in its app, in a new tab (the drive stays where it is). */
export function openInApp(item, app = item.app || editorOf(item.name)) {
  if (!app) return false;
  window.open(`../${app}/?savdrive=${encodeURIComponent(item.id)}`, '_blank', 'noopener');
  return true;
}
