/**
 * SavCompresser — the formats it makes smaller.
 *
 *   FORMATS[id] = {kind, label, ext: [extensions, first = the usual one], mime, engine}
 *     kind:   pdf | image | video | audio | document (the places of the side, the history, the icons)
 *     engine: pdf (pdf-lib) · image (canvas) · gif, video, audio (ffmpeg.wasm) · zip (Office, OpenDocument, EPUB)
 *   formatOf(file)   the id of the format of a File (by its extension, then its type), or ''
 *   kindOf(id)       pdf | image | video | audio | document
 *   outOf(id, level) the format of the result (most keep theirs; see the engines)
 *   ACCEPT           the extensions for the file pickers
 *
 * Left out: the old binary Office files (DOC, XLS, PPT), which have no lossless way in the browser; SVG, ICO; RAW photos.
 */
import { audioOut, videoOut } from './engines/media.js';

const M = {
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

export const FORMATS = {
  pdf: { kind: 'pdf', label: 'PDF', ext: ['pdf'], mime: 'application/pdf', engine: 'pdf' },
  // ------------------------------------------------------------ pictures
  jpg: { kind: 'image', label: 'JPEG', ext: ['jpg', 'jpeg', 'jfif', 'jpe'], mime: 'image/jpeg', engine: 'image' },
  png: { kind: 'image', label: 'PNG', ext: ['png'], mime: 'image/png', engine: 'image' },
  webp: { kind: 'image', label: 'WebP', ext: ['webp'], mime: 'image/webp', engine: 'image' },
  avif: { kind: 'image', label: 'AVIF', ext: ['avif'], mime: 'image/avif', engine: 'image' },
  heic: { kind: 'image', label: 'HEIC', ext: ['heic', 'heif'], mime: 'image/heic', engine: 'image' },
  gif: { kind: 'image', label: 'GIF', ext: ['gif'], mime: 'image/gif', engine: 'gif' },
  bmp: { kind: 'image', label: 'BMP', ext: ['bmp'], mime: 'image/bmp', engine: 'image' },
  tiff: { kind: 'image', label: 'TIFF', ext: ['tiff', 'tif'], mime: 'image/tiff', engine: 'image' },
  // ------------------------------------------------------------ videos
  mp4: { kind: 'video', label: 'MP4', ext: ['mp4'], mime: 'video/mp4', engine: 'video' },
  m4v: { kind: 'video', label: 'M4V', ext: ['m4v'], mime: 'video/x-m4v', engine: 'video' },
  mov: { kind: 'video', label: 'QuickTime', ext: ['mov', 'qt'], mime: 'video/quicktime', engine: 'video' },
  mkv: { kind: 'video', label: 'Matroska', ext: ['mkv'], mime: 'video/x-matroska', engine: 'video' },
  webm: { kind: 'video', label: 'WebM', ext: ['webm'], mime: 'video/webm', engine: 'video' },
  avi: { kind: 'video', label: 'AVI', ext: ['avi'], mime: 'video/x-msvideo', engine: 'video' },
  wmv: { kind: 'video', label: 'WMV', ext: ['wmv', 'asf'], mime: 'video/x-ms-wmv', engine: 'video' },
  flv: { kind: 'video', label: 'FLV', ext: ['flv'], mime: 'video/x-flv', engine: 'video' },
  '3gp': { kind: 'video', label: '3GP', ext: ['3gp', '3g2'], mime: 'video/3gpp', engine: 'video' },
  mpeg: { kind: 'video', label: 'MPEG', ext: ['mpeg', 'mpg', 'vob'], mime: 'video/mpeg', engine: 'video' },
  ts: { kind: 'video', label: 'MPEG-TS', ext: ['ts', 'mts', 'm2ts'], mime: 'video/mp2t', engine: 'video' },
  ogv: { kind: 'video', label: 'Ogg video', ext: ['ogv'], mime: 'video/ogg', engine: 'video' },
  // ------------------------------------------------------------ sounds
  mp3: { kind: 'audio', label: 'MP3', ext: ['mp3'], mime: 'audio/mpeg', engine: 'audio' },
  m4a: { kind: 'audio', label: 'M4A', ext: ['m4a'], mime: 'audio/mp4', engine: 'audio' },
  aac: { kind: 'audio', label: 'AAC', ext: ['aac'], mime: 'audio/aac', engine: 'audio' },
  ogg: { kind: 'audio', label: 'Ogg Vorbis', ext: ['ogg', 'oga'], mime: 'audio/ogg', engine: 'audio' },
  opus: { kind: 'audio', label: 'Opus', ext: ['opus'], mime: 'audio/ogg', engine: 'audio' },
  flac: { kind: 'audio', label: 'FLAC', ext: ['flac'], mime: 'audio/flac', engine: 'audio' },
  wav: { kind: 'audio', label: 'WAV', ext: ['wav', 'wave'], mime: 'audio/wav', engine: 'audio' },
  aiff: { kind: 'audio', label: 'AIFF', ext: ['aiff', 'aif', 'aifc'], mime: 'audio/aiff', engine: 'audio' },
  wma: { kind: 'audio', label: 'WMA', ext: ['wma'], mime: 'audio/x-ms-wma', engine: 'audio' },
  amr: { kind: 'audio', label: 'AMR', ext: ['amr'], mime: 'audio/amr', engine: 'audio' },
  weba: { kind: 'audio', label: 'WebM audio', ext: ['weba'], mime: 'audio/webm', engine: 'audio' },
  caf: { kind: 'audio', label: 'CAF', ext: ['caf'], mime: 'audio/x-caf', engine: 'audio' },
  // ------------------------------------------------------------ documents (ZIP archives with pictures inside)
  docx: { kind: 'document', label: 'Word', ext: ['docx', 'docm'], mime: M.docx, engine: 'zip' },
  xlsx: { kind: 'document', label: 'Excel', ext: ['xlsx', 'xlsm'], mime: M.xlsx, engine: 'zip' },
  pptx: { kind: 'document', label: 'PowerPoint', ext: ['pptx', 'pptm'], mime: M.pptx, engine: 'zip' },
  odt: { kind: 'document', label: 'OpenDocument Text', ext: ['odt'], mime: 'application/vnd.oasis.opendocument.text', engine: 'zip' },
  ods: { kind: 'document', label: 'OpenDocument Spreadsheet', ext: ['ods'], mime: 'application/vnd.oasis.opendocument.spreadsheet', engine: 'zip' },
  odp: { kind: 'document', label: 'OpenDocument Presentation', ext: ['odp'], mime: 'application/vnd.oasis.opendocument.presentation', engine: 'zip' },
  epub: { kind: 'document', label: 'EPUB', ext: ['epub'], mime: 'application/epub+zip', engine: 'zip' },
};

const BY_EXT = {};
for (const [id, f] of Object.entries(FORMATS)) for (const e of f.ext) BY_EXT[e] = id;
const BY_MIME = {};
for (const [id, f] of Object.entries(FORMATS)) if (!BY_MIME[f.mime]) BY_MIME[f.mime] = id;

export function formatOf(file) {
  const ext = (/\.([a-z0-9]+)$/i.exec(file?.name || '')?.[1] || '').toLowerCase();
  return BY_EXT[ext] || BY_MIME[(file?.type || '').split(';')[0]] || '';
}
export const kindOf = (id) => FORMATS[id]?.kind || 'document';
export const tagOf = (id) => (FORMATS[id]?.ext[0] || id || '?').toUpperCase();
export const labelOf = (id) => FORMATS[id]?.label || tagOf(id);
export const ACCEPT = Object.values(FORMATS).flatMap((f) => f.ext.map((e) => '.' + e)).join(',');
export const formatsOfKind = (kind) => Object.keys(FORMATS).filter((k) => FORMATS[k].kind === kind);

/** The format of the result at a level, as far as it can be known before compressing (pictures may still change). */
export function outOf(id, level) {
  const f = FORMATS[id];
  if (!f) return id;
  if (f.engine === 'video') return videoOut(id);
  if (f.engine === 'audio') return audioOut(id, level);
  if (id === 'm4v') return 'mp4';
  if (id === 'bmp' || id === 'tiff') return level === 'original' ? 'png' : 'jpg';
  if (id === 'heic') return level === 'original' ? 'heic' : 'jpg';
  return id;
}

/** The quality levels, from the largest file to the smallest: the same names for every kind of file. */
export const LEVELS = ['original', 'high', 'medium', 'low'];
