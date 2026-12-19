/**
 * SavConverter — the formats it knows and what each one can become.
 *
 *   FORMATS[id] = {kind, label, ext: [extensions, first = the one written], mime, read, write, app?}
 *     kind:  document | image | video | audio (the places of the side, the history, the icons)
 *     read:  the engine that opens it (doc, pdf, slides, sheet, image, media, subs, contacts, calendar, apps, data,
 *            archive) · write: the one that writes it (or none)
 *     app:   the app of SavOffice that opens the result (the button «Open in …» after a save in SavDrive)
 *   formatOf(file)       the id of the format of a File (by its extension, then its type), or ''
 *   targets(id)          what a file of that format can become: [{to, group, note?, experimental?}] in the order shown
 *   kindOf(id)           document | image | video | audio
 *
 * Every conversion runs in the browser: the documents with the converters of SavDocuments, SavBooks, SavSpreadsheets and
 * SavPresentations, the PDFs with pdf.js, the pictures with the canvas (HEIC and TIFF with the decoders of SavOffice), the
 * videos and sounds with ffmpeg.wasm, the drawings with the modules of SavWhiteboard, SavDiagrams and SavNotebooks, the text
 * of pictures and scans with Tesseract.js (OCR), contacts, calendars, subtitles and data with engines of their own
 * (engines/).
 */

const M = {
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

export const FORMATS = {
  // ------------------------------------------------------------ documents
  pdf: { kind: 'document', label: 'PDF', ext: ['pdf'], mime: 'application/pdf', read: 'pdf', write: 'doc' },
  docx: { kind: 'document', label: 'Word', ext: ['docx'], mime: M.docx, read: 'doc', write: 'doc' },
  doc: { kind: 'document', label: 'Word 97–2003', ext: ['doc'], mime: 'application/msword', read: 'doc', write: 'doc' },
  odt: { kind: 'document', label: 'OpenDocument', ext: ['odt'], mime: 'application/vnd.oasis.opendocument.text', read: 'doc', write: 'doc' },
  rtf: { kind: 'document', label: 'RTF', ext: ['rtf'], mime: 'application/rtf', read: 'doc' },
  savdoc: { kind: 'document', label: 'SavDocuments', ext: ['savdoc'], mime: 'application/vnd.savdocuments.document+zip', read: 'doc', write: 'doc', app: 'savdocuments' },
  md: { kind: 'document', label: 'Markdown', ext: ['md', 'markdown'], mime: 'text/markdown', read: 'doc', write: 'doc' },
  html: { kind: 'document', label: 'HTML', ext: ['html', 'htm'], mime: 'text/html', read: 'doc', write: 'doc' },
  txt: { kind: 'document', label: 'Text', ext: ['txt'], mime: 'text/plain', read: 'doc', write: 'doc' },
  epub: { kind: 'document', label: 'EPUB', ext: ['epub'], mime: 'application/epub+zip', read: 'doc', write: 'doc' },
  fb2: { kind: 'document', label: 'FictionBook', ext: ['fb2'], mime: 'application/x-fictionbook+xml', read: 'doc' },
  savboo: { kind: 'document', label: 'SavBooks', ext: ['savboo'], mime: 'application/vnd.savbooks.book+zip', read: 'doc', write: 'doc', app: 'savbooks' },
  pptx: { kind: 'document', label: 'PowerPoint', ext: ['pptx'], mime: M.pptx, read: 'slides', write: 'slides' },
  ppt: { kind: 'document', label: 'PowerPoint 97–2003', ext: ['ppt'], mime: 'application/vnd.ms-powerpoint', read: 'slides' },
  odp: { kind: 'document', label: 'OpenDocument', ext: ['odp'], mime: 'application/vnd.oasis.opendocument.presentation', read: 'slides', write: 'slides' },
  savpre: { kind: 'document', label: 'SavPresentations', ext: ['savpre'], mime: 'application/vnd.savpresentations', read: 'slides', write: 'slides', app: 'savpresentations' },
  xlsx: { kind: 'document', label: 'Excel', ext: ['xlsx', 'xlsm'], mime: M.xlsx, read: 'sheet', write: 'sheet' },
  xls: { kind: 'document', label: 'Excel 97–2003', ext: ['xls'], mime: 'application/vnd.ms-excel', read: 'sheet', write: 'sheet' },
  ods: { kind: 'document', label: 'OpenDocument', ext: ['ods'], mime: 'application/vnd.oasis.opendocument.spreadsheet', read: 'sheet', write: 'sheet' },
  csv: { kind: 'document', label: 'CSV', ext: ['csv'], mime: 'text/csv', read: 'sheet', write: 'sheet' },
  tsv: { kind: 'document', label: 'TSV', ext: ['tsv'], mime: 'text/tab-separated-values', read: 'sheet', write: 'sheet' },
  savspr: { kind: 'document', label: 'SavSpreadsheets', ext: ['savspr'], mime: 'application/vnd.savspreadsheets.workbook+zip', read: 'sheet', write: 'sheet', app: 'savspreadsheets' },
  json: { kind: 'document', label: 'JSON', ext: ['json', 'jsonl'], mime: 'application/json', read: 'data', write: 'sheet' },

  // ------------------------------------------------------------ drawings, notes and lists of the apps of SavOffice
  savwhi: { kind: 'document', label: 'SavWhiteboard', ext: ['savwhi'], mime: 'application/vnd.savwhiteboard.board+zip', read: 'apps', write: 'pdf', app: 'savwhiteboard' },
  savdia: { kind: 'document', label: 'SavDiagrams', ext: ['savdia'], mime: 'application/vnd.savdiagrams.diagram+zip', read: 'apps', write: 'apps', app: 'savdiagrams' },
  drawio: { kind: 'document', label: 'draw.io', ext: ['drawio'], mime: 'application/vnd.jgraph.mxfile', read: 'apps' },
  savnot: { kind: 'document', label: 'SavNotebooks', ext: ['savnot'], mime: 'application/vnd.savnotes.notebook+zip', read: 'apps', write: 'pdf', app: 'savnotes' },
  savtas: { kind: 'document', label: 'SavTasks', ext: ['savtas'], mime: 'application/vnd.savtasks.list+zip', read: 'apps', write: 'apps', app: 'savtasks' },
  savsco: { kind: 'document', label: 'SavScores', ext: ['savsco'], mime: 'application/vnd.savscores.score+zip', read: 'apps', write: 'apps', app: 'savscores' },
  musicxml: { kind: 'document', label: 'MusicXML', ext: ['musicxml', 'mxl'], mime: 'application/vnd.recordare.musicxml+xml', read: 'apps', write: 'apps' },
  mid: { kind: 'document', label: 'MIDI', ext: ['mid', 'midi'], mime: 'audio/midi', write: 'apps' },

  // ------------------------------------------------------------ contacts and calendars
  vcf: { kind: 'document', label: 'vCard', ext: ['vcf', 'vcard'], mime: 'text/vcard', read: 'contacts', write: 'contacts' },
  savcon: { kind: 'document', label: 'SavContacts', ext: ['savcon'], mime: 'application/vnd.savcontacts.contacts+json', read: 'contacts', write: 'contacts', app: 'savcontacts' },
  ics: { kind: 'document', label: 'iCalendar', ext: ['ics', 'ical', 'ifb'], mime: 'text/calendar', read: 'calendar', write: 'calendar' },
  savcal: { kind: 'document', label: 'SavCalendar', ext: ['savcal'], mime: 'application/vnd.savcalendar.calendar+zip', read: 'calendar', write: 'calendar', app: 'savcalendar' },

  // ------------------------------------------------------------ subtitles
  srt: { kind: 'document', label: 'SubRip', ext: ['srt'], mime: 'application/x-subrip', read: 'subs', write: 'subs' },
  vtt: { kind: 'document', label: 'WebVTT', ext: ['vtt'], mime: 'text/vtt', read: 'subs', write: 'subs' },
  ass: { kind: 'document', label: 'Advanced SubStation', ext: ['ass', 'ssa'], mime: 'text/x-ssa', read: 'subs', write: 'subs' },
  sbv: { kind: 'document', label: 'YouTube', ext: ['sbv'], mime: 'text/x-sbv', read: 'subs', write: 'subs' },

  // ------------------------------------------------------------ pictures
  png: { kind: 'image', label: 'PNG', ext: ['png'], mime: 'image/png', read: 'image', write: 'image' },
  jpg: { kind: 'image', label: 'JPEG', ext: ['jpg', 'jpeg', 'jfif'], mime: 'image/jpeg', read: 'image', write: 'image' },
  webp: { kind: 'image', label: 'WebP', ext: ['webp'], mime: 'image/webp', read: 'image', write: 'image' },
  avif: { kind: 'image', label: 'AVIF', ext: ['avif'], mime: 'image/avif', read: 'image', write: 'image' },
  gif: { kind: 'image', label: 'GIF', ext: ['gif'], mime: 'image/gif', read: 'image', write: 'image' },
  bmp: { kind: 'image', label: 'BMP', ext: ['bmp'], mime: 'image/bmp', read: 'image', write: 'image' },
  ico: { kind: 'image', label: 'ICO', ext: ['ico'], mime: 'image/x-icon', read: 'image', write: 'image' },
  tiff: { kind: 'image', label: 'TIFF', ext: ['tiff', 'tif'], mime: 'image/tiff', read: 'image', write: 'image' },
  svg: { kind: 'image', label: 'SVG', ext: ['svg'], mime: 'image/svg+xml', read: 'image', write: 'apps' },
  heic: { kind: 'image', label: 'HEIC', ext: ['heic', 'heif'], mime: 'image/heic', read: 'image' },
  // the pictures inside an archive (a comic book is a ZIP of its pages)
  zip: { kind: 'image', label: 'ZIP', ext: ['zip'], mime: 'application/zip', read: 'archive' },
  cbz: { kind: 'image', label: 'Comic book', ext: ['cbz'], mime: 'application/vnd.comicbook+zip', read: 'archive', write: 'pdf' },

  // ------------------------------------------------------------ videos
  mp4: { kind: 'video', label: 'MP4', ext: ['mp4', 'm4v'], mime: 'video/mp4', read: 'media', write: 'media' },
  webm: { kind: 'video', label: 'WebM', ext: ['webm'], mime: 'video/webm', read: 'media', write: 'media' },
  mov: { kind: 'video', label: 'QuickTime', ext: ['mov', 'qt'], mime: 'video/quicktime', read: 'media', write: 'media' },
  mkv: { kind: 'video', label: 'Matroska', ext: ['mkv'], mime: 'video/x-matroska', read: 'media', write: 'media' },
  avi: { kind: 'video', label: 'AVI', ext: ['avi'], mime: 'video/x-msvideo', read: 'media', write: 'media' },
  wmv: { kind: 'video', label: 'WMV', ext: ['wmv', 'asf'], mime: 'video/x-ms-wmv', read: 'media', write: 'media' },
  flv: { kind: 'video', label: 'FLV', ext: ['flv'], mime: 'video/x-flv', read: 'media', write: 'media' },
  '3gp': { kind: 'video', label: '3GP', ext: ['3gp', '3g2'], mime: 'video/3gpp', read: 'media' },
  mpeg: { kind: 'video', label: 'MPEG', ext: ['mpeg', 'mpg', 'vob'], mime: 'video/mpeg', read: 'media', write: 'media' },
  ts: { kind: 'video', label: 'MPEG-TS', ext: ['ts', 'mts', 'm2ts'], mime: 'video/mp2t', read: 'media' },
  ogv: { kind: 'video', label: 'Ogg video', ext: ['ogv'], mime: 'video/ogg', read: 'media' },

  // ------------------------------------------------------------ sounds
  mp3: { kind: 'audio', label: 'MP3', ext: ['mp3'], mime: 'audio/mpeg', read: 'media', write: 'media' },
  wav: { kind: 'audio', label: 'WAV', ext: ['wav'], mime: 'audio/wav', read: 'media', write: 'media' },
  m4a: { kind: 'audio', label: 'M4A (AAC)', ext: ['m4a'], mime: 'audio/mp4', read: 'media', write: 'media' },
  aac: { kind: 'audio', label: 'AAC', ext: ['aac'], mime: 'audio/aac', read: 'media', write: 'media' },
  ogg: { kind: 'audio', label: 'Ogg Vorbis', ext: ['ogg', 'oga'], mime: 'audio/ogg', read: 'media', write: 'media' },
  opus: { kind: 'audio', label: 'Opus', ext: ['opus'], mime: 'audio/ogg; codecs=opus', read: 'media', write: 'media' },
  flac: { kind: 'audio', label: 'FLAC', ext: ['flac'], mime: 'audio/flac', read: 'media', write: 'media' },
  aiff: { kind: 'audio', label: 'AIFF', ext: ['aiff', 'aif', 'aifc'], mime: 'audio/aiff', read: 'media', write: 'media' },
  wma: { kind: 'audio', label: 'WMA', ext: ['wma'], mime: 'audio/x-ms-wma', read: 'media', write: 'media' },
  amr: { kind: 'audio', label: 'AMR', ext: ['amr'], mime: 'audio/amr', read: 'media' },
  weba: { kind: 'audio', label: 'WebM audio', ext: ['weba'], mime: 'audio/webm', read: 'media' },
  caf: { kind: 'audio', label: 'CAF', ext: ['caf'], mime: 'audio/x-caf', read: 'media' },
};

/** The order of the groups of a menu of targets, and the formats of each family. */
const TEXT_OUT = ['pdf', 'docx', 'odt', 'doc', 'savdoc', 'epub', 'savboo', 'md', 'html', 'txt'];
const SLIDES_OUT = ['pdf', 'pptx', 'odp', 'savpre'];
const SHEET_OUT = ['xlsx', 'ods', 'xls', 'csv', 'tsv', 'savspr', 'json', 'html', 'pdf', 'docx', 'odt'];
const IMAGE_OUT = ['png', 'jpg', 'webp', 'avif', 'gif', 'bmp', 'tiff', 'ico'];
const VIDEO_OUT = ['mp4', 'webm', 'mov', 'mkv', 'avi', 'wmv', 'flv', 'mpeg'];
const AUDIO_OUT = ['mp3', 'm4a', 'wav', 'flac', 'ogg', 'opus', 'aac', 'aiff', 'wma'];
const PAGE_PICS = ['png', 'jpg', 'webp'];
const DRAWING_PICS = ['png', 'jpg', 'webp', 'svg'];
const SUBS_OUT = ['srt', 'vtt', 'ass', 'sbv'];
/** What the text of pictures and scans (OCR) becomes. */
export const OCR_OUT = ['docx', 'odt', 'txt', 'md'];

/** The app of SavOffice that opens a result, by its format (the button «Open in …»), and its name. */
export const APP_OF = { pdf: 'savpdfs', savdoc: 'savdocuments', docx: 'savdocuments', odt: 'savdocuments', md: 'savdocuments', html: 'savdocuments', txt: 'savdocuments', doc: 'savdocuments', savboo: 'savbooks', epub: 'savbooks',
  savpre: 'savpresentations', pptx: 'savpresentations', odp: 'savpresentations', savspr: 'savspreadsheets', xlsx: 'savspreadsheets', ods: 'savspreadsheets', xls: 'savspreadsheets', csv: 'savspreadsheets', tsv: 'savspreadsheets',
  savnot: 'savnotes', savwhi: 'savwhiteboard', savdia: 'savdiagrams', savtas: 'savtasks', savcon: 'savcontacts', vcf: 'savcontacts', savcal: 'savcalendar', ics: 'savcalendar', savsco: 'savscores', musicxml: 'savscores' };
export const APP_NAME = { savpdfs: 'SavPdfs', savdocuments: 'SavDocuments', savbooks: 'SavBooks', savpresentations: 'SavPresentations', savspreadsheets: 'SavSpreadsheets', savnotes: 'SavNotebooks', savwhiteboard: 'SavWhiteboard',
  savdiagrams: 'SavDiagrams', savtasks: 'SavTasks', savcontacts: 'SavContacts', savcalendar: 'SavCalendar', savscores: 'SavScores' };

const BY_EXT = new Map();
for (const [id, f] of Object.entries(FORMATS)) for (const e of f.ext) if (!BY_EXT.has(e)) BY_EXT.set(e, id);

export const kindOf = (id) => FORMATS[id]?.kind || 'document';
export const extOf = (id) => FORMATS[id]?.ext[0] || id;
export const labelOf = (id) => FORMATS[id]?.label || id.toUpperCase();
/** .DOCX, .MP4…: what people recognise first. */
export const tagOf = (id) => extOf(id).toUpperCase();
/** «JPG · JPEG», or only «MP4» when the name says nothing more than the extension. */
export const nameOf = (id) => { const a = tagOf(id), b = labelOf(id); return a === b.toUpperCase() ? a : `${a} · ${b}`; };

/** The format of a File: by its extension, then by its type (a file without an extension, a photo of a phone). */
export function formatOf(file) {
  const ext = (/\.([a-z0-9]+)$/i.exec(file?.name || '')?.[1] || '').toLowerCase();
  if (BY_EXT.has(ext)) return BY_EXT.get(ext);
  const type = String(file?.type || '').toLowerCase().split(';')[0];
  if (!type) return '';
  for (const [id, f] of Object.entries(FORMATS)) if (f.mime.split(';')[0] === type) return id;
  if (type.startsWith('video/')) return 'mp4';
  if (type.startsWith('audio/')) return 'mp3';
  return '';
}

/**
 * What a file of the format `id` can become. group: what the menu shows above the targets (doc, slides, sheet, pages,
 * image, anim, frames, video, audio, subs, ocr, contacts, calendar, app); experimental: the result may not be precise
 * (the window says so before converting).
 */
export function targets(id) {
  const f = FORMATS[id];
  if (!f?.read) return [];
  const list = (ids, group, extra = {}) => ids.filter((x) => x !== id).map((to) => ({ to, group, ...extra }));
  if (f.read === 'doc') {
    // a document becomes slides only through its PDF: not offered (the layout would be lost)
    return [...list(TEXT_OUT, 'doc'), ...(id === 'txt' || id === 'md' ? [{ to: 'savtas', group: 'app', note: 'n_text_tasks' }] : [])];
  }
  if (f.read === 'pdf') return [
    ...list(['docx', 'odt', 'doc', 'savdoc', 'epub', 'savboo', 'md', 'html', 'txt'], 'doc', { note: 'n_pdf_text' }),
    { to: 'pdf', group: 'ocr', note: 'n_pdf_ocr' },
    ...list(['pptx', 'odp', 'savpre'], 'slides', { note: 'n_pdf_slides' }),
    ...list(PAGE_PICS, 'pages', { note: 'n_pdf_pages' }),
    { to: 'cbz', group: 'pages', note: 'n_pdf_cbz' },
    ...list(['savnot', 'savwhi'], 'app', { note: 'n_pdf_pages' }),
    ...list(['xlsx', 'ods', 'csv', 'savspr', 'json'], 'sheet', { note: 'n_pdf_tables', experimental: true }),
  ];
  if (f.read === 'slides') return [...list(SLIDES_OUT, 'slides'), ...list(PAGE_PICS, 'pages', { note: 'n_slides_pages' })];
  if (f.read === 'sheet') return [
    ...list(SHEET_OUT.filter((x) => !['pdf', 'docx', 'odt'].includes(x)), 'sheet'),
    ...list(['pdf', 'docx', 'odt'], 'doc', { note: 'n_sheet_doc', experimental: true }),
    // a CSV of contacts or of events (as Google and Outlook export them)
    ...(id === 'csv' ? [...list(['vcf', 'savcon'], 'contacts', { note: 'n_csv_contacts' }), ...list(['ics', 'savcal'], 'calendar', { note: 'n_csv_events' })] : []),
  ];
  if (f.read === 'data') return list(['xlsx', 'ods', 'xls', 'csv', 'tsv', 'savspr', 'html'], 'sheet', { note: 'n_json' });
  if (f.read === 'archive') return [{ to: 'pdf', group: 'doc', note: 'n_zip_pdf' }];
  if (f.read === 'image') return [
    ...list(IMAGE_OUT, 'image', id === 'gif' || id === 'webp' ? { note: 'n_anim_keep' } : {}),
    { to: 'pdf', group: 'doc', note: 'n_image_pdf' },
    ...list(OCR_OUT, 'ocr', { note: 'n_ocr' }),
    ...list(['mp4', 'webm'], 'video', { note: id === 'gif' || id === 'webp' ? 'n_gif_video' : 'n_image_video' }),
  ];
  if (f.read === 'subs') return [...list(SUBS_OUT, 'subs'), { to: 'txt', group: 'doc', note: 'n_subs_text' }];
  if (f.read === 'contacts') return list(['vcf', 'csv', 'savcon'], 'contacts');
  if (f.read === 'calendar') return list(['ics', 'csv', 'savcal'], 'calendar');
  if (f.read === 'apps') {
    if (id === 'savtas') return [{ to: 'csv', group: 'sheet' }, ...list(['md', 'txt'], 'doc', { note: 'n_tasks_text' })];
    if (id === 'savnot') return [{ to: 'pdf', group: 'doc', note: 'n_notes_pdf' }, ...list(PAGE_PICS, 'pages', { note: 'n_notes_pages' })];
    // a score: its pages (PDF, pictures), its notes to play (MIDI), the other format of the two
    if (id === 'savsco' || id === 'musicxml') return [id === 'savsco' ? { to: 'musicxml', group: 'app', note: 'n_score_xml' } : { to: 'savsco', group: 'app' }, { to: 'pdf', group: 'doc', note: 'n_score_pdf' }, { to: 'mid', group: 'audio', note: 'n_score_midi' }, ...list(DRAWING_PICS, 'pages', { note: 'n_score_pages' })];
    const pics = list(DRAWING_PICS, 'image', { note: 'n_drawing_pics' });
    if (id === 'savwhi') return [...pics, { to: 'pdf', group: 'doc', note: 'n_drawing_pdf' }, { to: 'savdia', group: 'app', note: 'n_board_diagram' }];
    if (id === 'drawio') return [{ to: 'savdia', group: 'app' }, ...pics, { to: 'pdf', group: 'doc', note: 'n_drawing_pdf' }];
    return [...pics, { to: 'pdf', group: 'doc', note: 'n_drawing_pdf' }];
  }
  if (f.kind === 'video') return [
    ...list(VIDEO_OUT, 'video'),
    ...list(['gif', 'webp'], 'anim', { note: 'n_video_anim' }),
    ...list(['jpg', 'png'], 'frames', { note: 'n_video_frames' }),
    ...list(AUDIO_OUT, 'audio', { note: 'n_video_audio' }),
    ...list(['srt', 'vtt', 'ass'], 'subs', { note: 'n_video_subs' }),
  ];
  if (f.kind === 'audio') return [...list(AUDIO_OUT, 'audio'), ...list(['mp4', 'webm', 'mov'], 'video', { note: 'n_audio_video' })];
  return [];
}

/** Every extension it opens, for the file picker. */
export const ACCEPT = Object.values(FORMATS).filter((f) => f.read).flatMap((f) => f.ext.map((e) => '.' + e)).join(',');

/** Several pictures that become one file (the switch «Join in one file»): a PDF, a video, an animation, the text of all of them. */
export const MERGE_TO = ['pdf', 'mp4', 'webm', 'gif', 'webp', ...OCR_OUT];

/** The extensions of each kind (the cards of the home: «Videos: MP4, MOV, MKV…»). */
export const readable = (kind) => Object.entries(FORMATS).filter(([, f]) => f.read && f.kind === kind).map(([id]) => id);
