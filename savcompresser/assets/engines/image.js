/**
 * SavCompresser — pictures, made smaller in the browser.
 *
 *   compressImage(file, fmt, level) → {blob, ext} | {same: reason}
 *   shrinkBytes(bytes, fmt, level)  → Uint8Array | null   the same for a picture inside another file (Office, EPUB):
 *                                     always in its own format (the file around it names it), null when nothing is gained
 *   canWrite(fmt) → Promise<bool>   whether the canvas of this browser writes WebP or AVIF
 *
 * The levels (the same names for every kind of file):
 *   original  nothing of the picture changes: metadata, comments and thumbnails go (JPEG, PNG, WebP; PNG deflated again);
 *             BMP and TIFF become PNG (lossless); AVIF and HEIC have no lossless optimisation here, the file stays
 *   high      JPEG/WebP/AVIF written again at 82%, full size; PNG with a palette of 256 colours, full size
 *   medium    70%, at most 2560 px on the long side; PNG 256 colours, 2560 px
 *   low       50%, at most 1600 px; PNG 128 colours, 1600 px
 * A picture keeps its format (HEIC, BMP and TIFF become JPEG at the lossy levels, a PNG of them when they are transparent;
 * an AVIF becomes WebP or JPEG where the browser cannot write AVIF). Whether the result is really smaller is decided by
 * the caller, which keeps the original otherwise.
 */
import { decodePicture } from '../../../assets/savoffice/decode.js';
import { stripJpeg, stripPng, stripWebp } from './lossless.js';
import { paletted } from './png.js';

export const IMAGE_LEVELS = { high: { q: 0.82, max: 0, colours: 256 }, medium: { q: 0.7, max: 2560, colours: 256 }, low: { q: 0.5, max: 1600, colours: 128 } };
const MIME = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', avif: 'image/avif' };
const support = new Map();

/** Whether the canvas of this browser really writes `fmt` (Safari answers PNG when asked for WebP). */
export async function canWrite(fmt) {
  if (fmt === 'png' || fmt === 'jpg') return true;
  if (!support.has(fmt)) {
    const c = document.createElement('canvas'); c.width = c.height = 2;
    support.set(fmt, new Promise((r) => c.toBlob((b) => r(!!b && b.type === MIME[fmt]), MIME[fmt], 0.8)));
  }
  return support.get(fmt);
}

/** The picture drawn on a canvas, at most `max` px on its long side (0: as it is), turned as its Exif says. */
async function draw(blob, fmt, max) {
  let bitmap, w, h;
  if (fmt === 'heic' || fmt === 'tiff') ({ bitmap, width: w, height: h } = await decodePicture(blob, blob.type || 'image/' + fmt, blob.name || 'x.' + fmt, max || 0));
  else {
    try { bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' }); } catch { throw Object.assign(new Error('decode'), { code: 'decode' }); }
    w = bitmap.width; h = bitmap.height;
  }
  const k = max > 0 ? Math.min(1, max / Math.max(bitmap.width, bitmap.height)) : 1;
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bitmap.width * k)); c.height = Math.max(1, Math.round(bitmap.height * k));
  const g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high';
  g.drawImage(bitmap, 0, 0, c.width, c.height);
  bitmap.close?.();
  // the decoders of HEIC and TIFF can give a blank picture for a variant they do not know: one flat
  // colour from a large file is refused, never saved as the «compressed» photo
  if ((fmt === 'heic' || fmt === 'tiff') && blob.size > 50000 && flat(g, c)) throw Object.assign(new Error('decode'), { code: 'decode' });
  return { c, g, w, h };
}
/** Whether a canvas holds one colour only (checked on a grid of 64 × 64 points). */
function flat(g, c) {
  const d = g.getImageData(0, 0, c.width, c.height).data, first = d.slice(0, 4);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    const i = (Math.floor((y * (c.height - 1)) / 63) * c.width + Math.floor((x * (c.width - 1)) / 63)) * 4;
    if (d[i] !== first[0] || d[i + 1] !== first[1] || d[i + 2] !== first[2] || d[i + 3] !== first[3]) return false;
  }
  return true;
}
const toBlob = (c, type, q) => new Promise((r, no) => c.toBlob((b) => (b && (b.type === type || type === MIME.png) ? r(b) : no(Object.assign(new Error('encode'), { code: 'encode' }))), type, q));
const transparent = (g, c) => { const d = g.getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4) if (d[i] < 255) return true; return false; };
const bytesOf = async (b) => new Uint8Array(await b.arrayBuffer());

/** WebP where the canvas cannot write it (Safari): through ffmpeg (libwebp). */
async function webpViaFfmpeg(c, q) {
  const png = await toBlob(c, MIME.png);
  const { encodeWebp } = await import('./media.js');
  return encodeWebp(png, q);
}

/** A lossy picture of format `out` (jpg, webp, avif, png with a palette) from a canvas. */
async function lossy(c, g, out, L) {
  if (out === 'png') return new Blob([await paletted(g.getImageData(0, 0, c.width, c.height), L.colours)], { type: MIME.png });
  if (out === 'jpg') {
    // a JPEG has no transparency: what was transparent becomes white
    const f = document.createElement('canvas'); f.width = c.width; f.height = c.height;
    const fg = f.getContext('2d'); fg.fillStyle = '#fff'; fg.fillRect(0, 0, f.width, f.height); fg.drawImage(c, 0, 0);
    return toBlob(f, MIME.jpg, L.q);
  }
  if (out === 'webp' && !(await canWrite('webp'))) return webpViaFfmpeg(c, L.q);
  return toBlob(c, MIME[out], L.q);
}

export async function compressImage(file, fmt, level) {
  const bytes = await bytesOf(file);
  if (level === 'original') {
    if (fmt === 'jpg') { const b = stripJpeg(bytes); return b ? { blob: new Blob([b], { type: MIME.jpg }), ext: 'jpg' } : { same: 'unreadable' }; }
    if (fmt === 'png') { const b = await stripPng(bytes); return b ? { blob: new Blob([b], { type: MIME.png }), ext: 'png' } : { same: 'unreadable' }; }
    if (fmt === 'webp') { const b = stripWebp(bytes); return b ? { blob: new Blob([b], { type: MIME.webp }), ext: 'webp' } : { same: 'unreadable' }; }
    if (fmt === 'bmp' || fmt === 'tiff') {
      const { c } = await draw(file, fmt, 0);
      const png = await stripPng(await bytesOf(await toBlob(c, MIME.png)));
      return { blob: new Blob([png], { type: MIME.png }), ext: 'png' };
    }
    return { same: 'no_lossless' }; // AVIF, HEIC: already compressed, nothing to take away without loss
  }
  const L = IMAGE_LEVELS[level] || IMAGE_LEVELS.medium;
  const { c, g } = await draw(file, fmt, L.max);
  let out = fmt;
  if (fmt === 'heic' || fmt === 'bmp' || fmt === 'tiff') out = transparent(g, c) ? 'png' : 'jpg';
  if (fmt === 'avif' && !(await canWrite('avif'))) out = (await canWrite('webp')) ? 'webp' : 'jpg';
  const blob = await lossy(c, g, out, L);
  c.width = c.height = 0;
  return { blob, ext: out };
}

/** A picture inside another file (word/media, Pictures/, an EPUB): smaller in its own format, or null. */
export async function shrinkBytes(bytes, fmt, level) {
  try {
    let out = null;
    if (level === 'original') out = fmt === 'jpg' ? stripJpeg(bytes) : fmt === 'png' ? await stripPng(bytes) : null;
    else {
      const L = IMAGE_LEVELS[level] || IMAGE_LEVELS.medium, { c, g } = await draw(new Blob([bytes], { type: MIME[fmt] }), fmt, L.max);
      // a picture made smaller must keep its proportions: the document gives it its size on the page, whatever its pixels
      out = await bytesOf(await lossy(c, g, fmt, L));
      c.width = c.height = 0;
    }
    return out && out.length < bytes.length ? out : null;
  } catch { return null; }
}
