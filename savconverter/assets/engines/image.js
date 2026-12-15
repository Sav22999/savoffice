/**
 * SavConverter — pictures, drawn and written in the browser.
 *
 *   convertImage(file, from, to, opt) → Blob
 *       opt: quality (0.1…1, for JPEG, WebP, AVIF), maxSide (0 = as it is), scale (percent, 100 = as it is),
 *            background ('#ffffff': under the transparent parts of a JPEG or BMP), icoSizes ([16, 32, 48, 256])
 *   imagesToPdf(files, opt) → Blob   the pictures as the pages of one PDF (opt.fit: a4 | letter | image, margin)
 *   canWrite(to) → Promise<bool>     whether this browser writes that format by itself (else ffmpeg does it)
 *
 * Reading: createImageBitmap for what the browser knows (PNG, JPEG, WebP, AVIF, GIF, BMP, ICO), the decoders of SavOffice
 * for HEIC and TIFF (../../assets/savoffice/decode.js), an <img> for SVG; what is left goes through ffmpeg.
 * Writing: canvas.toBlob for PNG, JPEG, WebP and AVIF (when the browser writes it), BMP and ICO written here, TIFF and GIF
 * through ffmpeg (engines/media.js).
 */
import { decodePicture } from '../../../assets/savoffice/decode.js';
import { imagesPdf } from '../../../savpdfs/assets/mini.js';

const MIME = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', avif: 'image/avif', gif: 'image/gif', bmp: 'image/bmp', ico: 'image/x-icon', tiff: 'image/tiff' };
const support = new Map();

/** Whether the canvas of this browser really writes `to` (Safari answers PNG when asked for WebP). */
export async function canWrite(to) {
  if (to === 'bmp' || to === 'ico' || to === 'png' || to === 'jpg') return true;
  if (!['webp', 'avif'].includes(to)) return false;
  if (!support.has(to)) {
    const c = document.createElement('canvas'); c.width = c.height = 2;
    support.set(to, new Promise((r) => c.toBlob((b) => r(!!b && b.type === MIME[to]), MIME[to], 0.8)));
  }
  return support.get(to);
}

/** The picture as a bitmap: {bitmap, width, height}. */
export async function decode(file, from) {
  if (from === 'heic' || from === 'tiff') return decodePicture(file, file.type || MIME[from] || '', file.name || 'x.' + from, 0);
  if (from === 'svg') {
    const url = URL.createObjectURL(file.type === 'image/svg+xml' ? file : new Blob([file], { type: 'image/svg+xml' }));
    try {
      const img = new Image();
      img.src = url;
      await img.decode().catch(() => new Promise((ok, no) => { if (img.complete && img.naturalWidth) ok(); else { img.onload = ok; img.onerror = () => no(Object.assign(new Error('decode'), { code: 'decode' })); } }));
      // an SVG without its own size: drawn at 1024 px on its long side
      let w = img.naturalWidth || 1024, h = img.naturalHeight || 1024;
      if (Math.max(w, h) < 512) { const k = 1024 / Math.max(w, h); w = Math.round(w * k); h = Math.round(h * k); }
      const bitmap = await createImageBitmap(img, { resizeWidth: w, resizeHeight: h }).catch(() => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(img, 0, 0, w, h); return createImageBitmap(c); });
      return { bitmap, width: w, height: h };
    } finally { URL.revokeObjectURL(url); }
  }
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    return { bitmap, width: bitmap.width, height: bitmap.height };
  } catch {
    // a format this browser does not draw: ffmpeg reads it
    const { decodeViaFfmpeg } = await import('./media.js');
    const png = await decodeViaFfmpeg(file, from);
    const bitmap = await createImageBitmap(png);
    return { bitmap, width: bitmap.width, height: bitmap.height };
  }
}

/** The size of the result: maxSide and scale applied, never larger than the picture. */
function sizeOf(w, h, opt) {
  let k = Math.max(1, Math.min(100, +opt.scale || 100)) / 100;
  if (+opt.maxSide > 0) k = Math.min(k, +opt.maxSide / Math.max(w, h));
  k = Math.min(1, k);
  return [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))];
}

function canvasOf(bitmap, w, h, bg) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
  g.imageSmoothingQuality = 'high';
  g.drawImage(bitmap, 0, 0, w, h);
  return c;
}
const toBlob = (c, type, q) => new Promise((r, no) => c.toBlob((b) => (b ? r(b) : no(Object.assign(new Error('encode'), { code: 'encode' }))), type, q));

/** BMP, 24 bits a pixel (no transparency: on the background chosen). */
function bmp(c) {
  const w = c.width, h = c.height, row = (w * 3 + 3) & ~3, size = 54 + row * h, buf = new ArrayBuffer(size), v = new DataView(buf), px = c.getContext('2d').getImageData(0, 0, w, h).data;
  v.setUint16(0, 0x4d42, true); v.setUint32(2, size, true); v.setUint32(10, 54, true);
  v.setUint32(14, 40, true); v.setInt32(18, w, true); v.setInt32(22, h, true); v.setUint16(26, 1, true); v.setUint16(28, 24, true); v.setUint32(34, row * h, true);
  v.setInt32(38, 2835, true); v.setInt32(42, 2835, true);
  const out = new Uint8Array(buf);
  for (let y = 0; y < h; y++) {
    let o = 54 + (h - 1 - y) * row;
    for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; out[o++] = px[i + 2]; out[o++] = px[i + 1]; out[o++] = px[i]; }
  }
  return new Blob([buf], { type: MIME.bmp });
}

/** ICO with PNG pictures inside (every browser and system of today reads them), one for each size asked. */
async function ico(bitmap, sizes) {
  const list = [...new Set((sizes?.length ? sizes : [16, 32, 48, 256]).map((s) => Math.max(16, Math.min(256, +s || 32))))].sort((a, b) => a - b);
  const pngs = [];
  for (const s of list) {
    const c = document.createElement('canvas'); c.width = c.height = s;
    const g = c.getContext('2d'), k = Math.min(s / bitmap.width, s / bitmap.height), w = bitmap.width * k, hh = bitmap.height * k;
    g.imageSmoothingQuality = 'high';
    g.drawImage(bitmap, (s - w) / 2, (s - hh) / 2, w, hh);
    pngs.push(new Uint8Array(await (await toBlob(c, 'image/png')).arrayBuffer()));
  }
  const head = 6 + 16 * list.length, total = head + pngs.reduce((n, p) => n + p.length, 0), out = new Uint8Array(total), v = new DataView(out.buffer);
  v.setUint16(2, 1, true); v.setUint16(4, list.length, true);
  let off = head;
  list.forEach((s, i) => {
    const e = 6 + i * 16;
    out[e] = s >= 256 ? 0 : s; out[e + 1] = s >= 256 ? 0 : s;
    v.setUint16(e + 4, 1, true); v.setUint16(e + 6, 32, true); v.setUint32(e + 8, pngs[i].length, true); v.setUint32(e + 12, off, true);
    out.set(pngs[i], off); off += pngs[i].length;
  });
  return new Blob([out], { type: MIME.ico });
}

export async function convertImage(file, from, to, opt = {}) {
  const { bitmap, width, height } = await decode(file, from);
  try {
    if (to === 'ico') return await ico(bitmap, opt.icoSizes);
    const [w, h] = sizeOf(width, height, opt);
    const flat = to === 'jpg' || to === 'bmp';
    const c = canvasOf(bitmap, w, h, flat ? opt.background || '#ffffff' : null);
    if (to === 'bmp') return bmp(c);
    if (to === 'png') return await toBlob(c, MIME.png);
    if (to === 'jpg') return await toBlob(c, MIME.jpg, +opt.quality || 0.9);
    if ((to === 'webp' || to === 'avif') && (await canWrite(to))) return await toBlob(c, MIME[to], +opt.quality || 0.85);
    // what the canvas does not write: a PNG through ffmpeg (WebP with libwebp, TIFF, GIF)
    const png = await toBlob(c, MIME.png);
    const { imageViaFfmpeg } = await import('./media.js');
    return await imageViaFfmpeg(png, to, { mime: MIME[to] });
  } finally { bitmap.close?.(); }
}

/** Pictures in a PDF, one a page (the PDF writer of SavPdfs: one JPEG each). HEIC, TIFF, SVG, AVIF become JPEG first. */
export async function imagesToPdf(files, opt = {}, onProgress) {
  const ready = [];
  for (let i = 0; i < files.length; i++) {
    const { file, from } = files[i];
    if (['jpg', 'png', 'webp', 'gif', 'bmp'].includes(from)) ready.push(file);
    else ready.push(new File([await convertImage(file, from, 'jpg', { quality: 0.92, maxSide: 2800 })], 'p.jpg', { type: 'image/jpeg' }));
    onProgress?.((i + 1) / (files.length + 1));
  }
  const bytes = await imagesPdf(ready, opt.fit || 'a4', opt.margin ?? 24, opt.title || '');
  onProgress?.(1);
  return new Blob([bytes], { type: 'application/pdf' });
}
