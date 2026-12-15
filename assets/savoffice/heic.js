/**
 * SavOffice — HEIC / HEIF photos (iPhone and many phones) in any browser. Safari draws them by itself; the others cannot,
 * so the picture is decoded here with libheif (WebAssembly, LGPL-3.0: ../../savphotos/vendor/libheif/README.txt), loaded
 * only the first time a HEIC has to be drawn. The turn the photo was taken with (irot) is applied by libheif.
 *
 *   import { isHeic, heicBitmap, heicJpeg } from '../../assets/savoffice/heic.js';
 *   isHeic(mime, name)                 a HEIC or HEIF file
 *   await heicDecode(blob, side)       {bitmap of at most `side` px, width, height of the photo}
 *   await heicBitmap(blob, side)       an ImageBitmap of at most `side` px (the browser's own reader first)
 *   await heicJpeg(blob, side, q)      the same as a JPEG Blob (a small picture, or the photo for the viewer)
 */
const LIB = new URL('../../savphotos/vendor/libheif/libheif-bundle.mjs', import.meta.url).href;

export const isHeic = (mime = '', name = '') => /^image\/hei[cf](-sequence)?$/i.test(mime) || /\.hei[cf]$/i.test(name);

let lib = null;
const load = () => (lib ??= import(LIB).then((m) => m.default()).catch((e) => { lib = null; throw e; }));

/** The picture of a HEIC on a canvas of at most `side` px (0: its own size): {canvas, width, height of the photo}. */
async function decode(blob, side) {
  const heif = await load();
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const decoder = new heif.HeifDecoder();
  const images = decoder.decode(bytes);
  if (!images?.length) throw Object.assign(new Error('heic'), { code: 'heic' });
  // the main picture (a HEIC can also hold others: a burst, a depth map)
  const img = images.find((i) => i.is_primary?.()) || images[0];
  try {
    const w = img.get_width(), h = img.get_height();
    const full = Object.assign(document.createElement('canvas'), { width: w, height: h });
    const g = full.getContext('2d');
    const data = g.createImageData(w, h);
    await new Promise((ok, no) => img.display(data, (out) => (out ? ok() : no(Object.assign(new Error('heic'), { code: 'heic' })))));
    g.putImageData(data, 0, 0);
    const k = side ? Math.min(1, side / Math.max(w, h)) : 1;
    if (k === 1) return { canvas: full, width: w, height: h };
    const c = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w * k)), height: Math.max(1, Math.round(h * k)) });
    const cg = c.getContext('2d');
    cg.imageSmoothingQuality = 'high';
    cg.drawImage(full, 0, 0, c.width, c.height);
    full.width = full.height = 0; // the memory of the large picture goes at once
    return { canvas: c, width: w, height: h };
  } finally {
    for (const i of images) i.free?.();
    decoder.decoder && heif.heif_context_free?.(decoder.decoder);
  }
}

/**
 * {bitmap, width, height}: an ImageBitmap of at most `side` px and the size of the whole photo (as it is shown, turned):
 * what the browser reads by itself (Safari), otherwise libheif.
 */
export async function heicDecode(blob, side = 0) {
  let own = null;
  try { own = await createImageBitmap(blob); } catch { /* not this browser: libheif */ }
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

/** An ImageBitmap of at most `side` px. */
export const heicBitmap = async (blob, side = 0) => (await heicDecode(blob, side)).bitmap;

/** The picture as a JPEG of at most `side` px. */
export async function heicJpeg(blob, side = 0, quality = 0.85) {
  const bmp = await heicBitmap(blob, side);
  const c = Object.assign(document.createElement('canvas'), { width: bmp.width, height: bmp.height });
  c.getContext('2d').drawImage(bmp, 0, 0);
  bmp.close?.();
  const out = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', quality));
  if (!out) throw Object.assign(new Error('heic'), { code: 'heic' });
  return out;
}
