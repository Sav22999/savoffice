/**
 * SavOffice — TIFF photos (scanners, cameras, editors) in any browser. Safari draws them by itself; the others cannot,
 * so the picture is decoded here with UTIF.js (MIT) and pako (MIT, Zlib: compressed TIFFs), from
 * ../../savphotos/vendor/utif/README.txt, loaded only the first time a TIFF has to be drawn. The turn of the photo
 * (Orientation) is applied here.
 *
 *   import { isTiff, tiffDecode, tiffJpeg } from '../../assets/savoffice/tiff.js';
 *   isTiff(mime, name)                 a TIFF file
 *   await tiffDecode(blob, side)       {bitmap of at most `side` px, width, height of the photo}
 *   await tiffJpeg(blob, side, q)      the same as a JPEG Blob (a small picture, or the photo for the viewer)
 */
const DIR = new URL('../../savphotos/vendor/utif/', import.meta.url).href;
const MAX_PIXELS = 120e6; // larger ones (huge scans) are left to download: decoding them would take all the memory

export const isTiff = (mime = '', name = '') => /^image\/tiff?$/i.test(mime) || /\.tiff?$/i.test(name);

const script = (src) => new Promise((ok, no) => {
  const s = Object.assign(document.createElement('script'), { src, async: false });
  s.onload = ok;
  s.onerror = () => { s.remove(); no(new Error('tiff')); };
  document.head.append(s);
});
let lib = null;
// pako first: UTIF looks for it when it is loaded
const load = () => (lib ??= (self.pako ? Promise.resolve() : script(DIR + 'pako_inflate.min.js')).then(() => (self.UTIF ? null : script(DIR + 'UTIF.js'))).then(() => self.UTIF).catch((e) => { lib = null; throw e; }));

const bad = () => Object.assign(new Error('tiff'), { code: 'tiff' });

/** Whether the JPEG data of the picture (its tables, its first strip or tile) has the Adobe mark (APP14: FF EE). */
function adobeMark(buf, ifd) {
  const has = (u) => { for (let i = 0; i + 1 < u.length; i++) if (u[i] === 0xff && u[i + 1] === 0xee) return true; return false; };
  if (ifd.t347 && has(ifd.t347)) return true;
  const off = (ifd.t273 || ifd.t324)?.[0], len = (ifd.t279 || ifd.t325)?.[0];
  return off != null && has(new Uint8Array(buf, off, Math.min(len || 0, 2048, buf.byteLength - off)));
}

/** {canvas, width, height}: the picture of a TIFF on a canvas of at most `side` px (0: its own size), turned. */
async function decode(blob, side) {
  const UTIF = await load();
  const buf = await blob.arrayBuffer();
  const ifds = UTIF.decode(buf);
  // the main picture: the largest one (a TIFF can also hold a small preview, or more pages: the first large one)
  const size = (d) => (d.t256?.[0] || 0) * (d.t257?.[0] || 0);
  const ifd = ifds.reduce((a, d) => (size(d) > size(a) ? d : a), ifds[0]);
  if (!ifd || !size(ifd) || size(ifd) > MAX_PIXELS) throw bad();
  // Deflate written with the old code 32946 (ffmpeg, libtiff before 3.4, some scanners) is the same zlib data as code 8,
  // but UTIF.js 3.1.0 knows only 8: without this the picture stays empty (all black)
  if (ifd.t259?.[0] === 32946) ifd.t259 = [8];
  // JPEG inside, marked as RGB (Pillow, some editors) and without the Adobe mark that says so: its JPEG reader (pdf.js)
  // would turn its colours from YCbCr as if they were (they come out green). Its colorTransform set to 0 (kept in B in
  // this build of UTIF.js 3.1.0) says not to, for this picture only
  const rgbJpeg = ifd.t259?.[0] === 7 && ifd.t262?.[0] === 2 && (ifd.t277?.[0] || 1) >= 3 && !adobeMark(buf, ifd);
  const J = UTIF.JpegDecoder;
  if (rgbJpeg) UTIF.JpegDecoder = function () { const p = new J(); p.B = 0; return p; };
  try { UTIF.decodeImage(buf, ifd, ifds); } finally { UTIF.JpegDecoder = J; }
  const w = ifd.width, h = ifd.height;
  if (!w || !h) throw bad();
  const rgba = UTIF.toRGBA8(ifd);
  const full = Object.assign(document.createElement('canvas'), { width: w, height: h });
  full.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(rgba.buffer, rgba.byteOffset, w * h * 4), w, h), 0, 0);
  // the turn written in the file (1: as it is; 3: upside down; 6, 8: a quarter turn; 2, 4, 5, 7: also mirrored)
  const o = ifd.t274?.[0] || 1, swap = o >= 5;
  const W = swap ? h : w, H = swap ? w : h;
  const k = side ? Math.min(1, side / Math.max(W, H)) : 1;
  const c = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(W * k)), height: Math.max(1, Math.round(H * k)) });
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.scale(k, k);
  const T = { 2: [-1, 0, 0, 1, w, 0], 3: [-1, 0, 0, -1, w, h], 4: [1, 0, 0, -1, 0, h], 5: [0, 1, 1, 0, 0, 0], 6: [0, 1, -1, 0, h, 0], 7: [0, -1, -1, 0, h, w], 8: [0, -1, 1, 0, 0, w] }[o];
  if (T) g.transform(...T);
  g.drawImage(full, 0, 0);
  full.width = full.height = 0; // the memory of the large picture goes at once
  return { canvas: c, width: W, height: H };
}

/** {bitmap, width, height}: what the browser reads by itself (Safari), otherwise UTIF. */
export async function tiffDecode(blob, side = 0) {
  let own = null;
  try { own = await createImageBitmap(blob); } catch { /* not this browser */ }
  if (own) {
    const { width, height } = own;
    if (!side || Math.max(width, height) <= side) return { bitmap: own, width, height };
    const k = side / Math.max(width, height);
    const bitmap = await createImageBitmap(own, { resizeWidth: Math.round(width * k), resizeHeight: Math.round(height * k), resizeQuality: 'high' });
    own.close();
    return { bitmap, width, height };
  }
  const { canvas, width, height } = await decode(blob, side);
  const bitmap = await createImageBitmap(canvas);
  canvas.width = canvas.height = 0;
  return { bitmap, width, height };
}

/** The picture as a JPEG of at most `side` px. */
export async function tiffJpeg(blob, side = 0, quality = 0.85) {
  const { bitmap } = await tiffDecode(blob, side);
  const c = Object.assign(document.createElement('canvas'), { width: bitmap.width, height: bitmap.height });
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; // a transparent TIFF on white, as JPEG has no transparency
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(bitmap, 0, 0);
  bitmap.close?.();
  const out = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', quality));
  if (!out) throw bad();
  return out;
}
