/**
 * SavConverter — what this browser can do, checked once when the app starts (loadSupport), and what each conversion
 * needs. A conversion this browser cannot do is shown as such (its format greyed in the menu, the reason under the
 * file) and is never started.
 *
 *   media      ffmpeg.wasm: WebAssembly allowed in the page and a worker of modules (videos, sounds, GIF and TIFF
 *              written, animations, pictures into videos, WebP written when the canvas cannot)
 *   ocr        Tesseract.js: WebAssembly and a worker
 *   heic       libheif (WebAssembly), the decoder of HEIC photos
 *   zip        the streams that pack and unpack ZIP files (DOCX, XLSX, PPTX, ePub, ODF and the files of SavOffice)
 *   pdf        pdf.js 4 of SavPdfs (Promise.withResolvers)
 *   anim       the frames of an animated WebP, read by the browser (ImageDecoder)
 *   avif_read, avif_write, webp_write   the pictures the browser itself reads and writes
 *
 *   await loadSupport()                    the check (fast: a few tiny tests); support() → its answers, null before
 *   needsOf(from, to, opt, anim)           what a conversion needs (anim: the WebP moves)
 *   blockOf(from, to, opt, anim) → key     the first of them this browser lacks, '' when it can (or before the check)
 *   readBlock(from) → key                  what this browser lacks to read the format at all
 *   jobBlock(job) → key                    the same for a file of the list (a joined job too)
 * The keys name the texts that say why (i18n.js: nb_<key>).
 */
import { FORMATS, OCR_OUT } from './formats.js';

// a 2 × 2 white AVIF (311 bytes): whether the browser reads AVIF (ffmpeg here cannot: it has no AV1 decoder)
const AVIF = 'AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAAD5bWV0YQAAAAAAAAAvaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAFBpY3R1cmVIYW5kbGVyAAAAAA5waXRtAAAAAAABAAAAHmlsb2MAAAAARAAAAQABAAAAAQAAASEAAAAWAAAAKGlpbmYAAAAAAAEAAAAaaW5mZQIAAAAAAQAAYXYwMUNvbG9yAAAAAGppcHJwAAAAS2lwY28AAAAUaXNwZQAAAAAAAAACAAAAAgAAABBwaXhpAAAAAAMICAgAAAAMYXYxQ4EADAAAAAATY29scm5jbHgAAgACAAIAAAAAF2lwbWEAAAAAAAAAAQABBAECgwQAAAAebWRhdAoFGAA2wCAyDRgAAABQAAAAALASmcg=';
// the formats that are ZIP files (read or written with zip.js of SavDocuments, which uses the streams of the browser)
const ZIPPED = new Set(['docx', 'odt', 'epub', 'xlsx', 'ods', 'pptx', 'odp', 'savdoc', 'savboo', 'savpre', 'savspr', 'savwhi', 'savdia', 'savnot', 'savtas', 'savcal', 'zip', 'cbz']);
const ANIM_OUT = ['mp4', 'webm', 'gif', 'webp'];

let caps = null, loading = null;
export const support = () => caps;

/** WebAssembly allowed here (the page's CSP needs 'wasm-unsafe-eval', which older browsers do not know). */
function wasm() {
  try { return typeof WebAssembly === 'object' && !!new WebAssembly.Module(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0])); } catch { return false; }
}
/** Workers of modules (ffmpeg.wasm starts one): the browser reads the option `type` only if it knows it. No worker starts. */
function moduleWorker() {
  if (typeof Worker !== 'function') return false;
  let known = false;
  try { new Worker('http://[', { get type() { known = true; return 'module'; } }); } catch { /* the address is wrong on purpose */ }
  return known;
}
function zipStreams() {
  try { new DecompressionStream('deflate-raw'); new CompressionStream('deflate-raw'); return true; } catch { return false; }
}

export function loadSupport() {
  return (loading ||= (async () => {
    const c = { wasm: wasm(), moduleWorker: moduleWorker(), worker: typeof Worker === 'function', zip: zipStreams(), pdf: typeof Promise.withResolvers === 'function' };
    c.media = c.wasm && c.moduleWorker;
    c.ocr = c.wasm && c.worker;
    c.heic = c.wasm;
    const [anim, avifRead, img] = await Promise.all([
      'ImageDecoder' in window ? Promise.resolve(window.ImageDecoder.isTypeSupported('image/webp')).catch(() => false) : false,
      createImageBitmap(new Blob([Uint8Array.from(atob(AVIF), (x) => x.charCodeAt(0))], { type: 'image/avif' })).then((b) => { b.close?.(); return true; }, () => false),
      import('./engines/image.js'),
    ]);
    c.anim = !!anim;
    c.avif_read = avifRead;
    c.avif_write = await img.canWrite('avif');
    c.webp_canvas = await img.canWrite('webp');
    c.webp_write = c.webp_canvas || c.media; // the canvas, else ffmpeg
    caps = c;
    return c;
  })());
}

/** What converting `from` into `to` needs (opt: the choices of the conversion; anim: an animated WebP). */
export function needsOf(from, to, opt = {}, anim = false) {
  const F = FORMATS[from], T = FORMATS[to], n = [];
  if (!F) return n;
  // to read it
  if (F.read === 'media') n.push('media');
  if (from === 'heic') n.push('heic');
  if (from === 'avif') n.push('avif_read');
  if (ZIPPED.has(from)) n.push('zip');
  if (F.read === 'pdf') n.push('pdf');
  if (!T) return n;
  // to write what it becomes
  if (T.kind === 'video' || T.kind === 'audio') n.push('media');
  if (ZIPPED.has(to)) n.push('zip');
  if (to === 'avif') n.push('avif_write');
  if (to === 'webp') n.push('webp_write');
  if (F.read === 'image') {
    if (to === 'gif' || to === 'tiff' || (from === 'gif' && to === 'webp')) n.push('media');
    if (from === 'webp' && anim && (T.kind === 'video' || to === 'gif' || to === 'webp')) n.push('anim');
    if (OCR_OUT.includes(to) || (to === 'pdf' && opt.ocrPdf)) n.push('ocr');
  }
  if (F.read === 'archive' && to === 'pdf' && opt.ocrPdf) n.push('ocr');
  if (F.read === 'pdf') {
    if (to === 'pdf' || (T.read === 'doc' && opt.ocr === 'always')) n.push('ocr');
    if (['png', 'jpg', 'webp'].includes(to)) n.push('zip'); // more than one page: a ZIP of them
  }
  if (F.read === 'slides' && ['png', 'jpg', 'webp'].includes(to)) n.push('pdf', 'zip'); // the slides drawn through a PDF
  if (F.read === 'media' && ['png', 'jpg'].includes(to) && opt.frames !== 'one') n.push('zip');
  return [...new Set(n)];
}

const lacks = (needs) => (caps ? needs.find((k) => !caps[k]) || '' : '');
export const blockOf = (from, to, opt = {}, anim = false) => lacks(needsOf(from, to, opt, anim));
export const readBlock = (from) => lacks(needsOf(from, '', {}));

/** Why a file of the list cannot be converted here as it is set ('' when it can). */
export function jobBlock(j) {
  if (!caps || !j?.to) return '';
  if (!j.combo) return blockOf(j.from, j.to, j.opt, j.anim);
  const needs = j.combo.flatMap((x) => needsOf(x.from, '', {}));
  if (ANIM_OUT.includes(j.to)) needs.push('media');
  if (OCR_OUT.includes(j.to) || (j.to === 'pdf' && j.opt?.ocrPdf)) needs.push('ocr');
  return lacks(needs);
}

/** Whether a WebP moves, from its header (VP8X: the flag of the animation; or an ANIM chunk). */
export async function webpMoves(file) {
  try {
    const b = new Uint8Array(await file.slice(0, 64).arrayBuffer()), s = (i, n) => String.fromCharCode(...b.subarray(i, i + n));
    if (s(0, 4) !== 'RIFF' || s(8, 4) !== 'WEBP') return false;
    if (s(12, 4) === 'VP8X') return !!(b[20] & 2);
    return s(12, 64).includes('ANIM');
  } catch { return false; }
}
