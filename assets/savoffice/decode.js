/**
 * SavOffice — the pictures not every browser can draw (HEIC: ./heic.js, TIFF: ./tiff.js), decoded in the page. Each
 * decoder is loaded only the first time one of its files has to be drawn.
 *
 *   import { canDecode, decodePicture, decodeJpeg } from '../../assets/savoffice/decode.js';
 *   canDecode(mime, name)                    a HEIC or a TIFF (one of these decoders reads it)
 *   await decodePicture(blob, mime, name, side)  {bitmap of at most `side` px, width, height of the photo}
 *   await decodeJpeg(blob, mime, name, side, q)  the same as a JPEG Blob
 */
const HEIC = (mime, name) => /^image\/hei[cf](-sequence)?$/i.test(mime || '') || /\.hei[cf]$/i.test(name || '');
const TIFF = (mime, name) => /^image\/tiff?$/i.test(mime || '') || /\.tiff?$/i.test(name || '');

export const canDecode = (mime, name) => HEIC(mime, name) || TIFF(mime, name);

const which = (mime, name) => {
  if (HEIC(mime, name)) return import('./heic.js').then((m) => ({ pic: m.heicDecode, jpg: m.heicJpeg }));
  if (TIFF(mime, name)) return import('./tiff.js').then((m) => ({ pic: m.tiffDecode, jpg: m.tiffJpeg }));
  return Promise.reject(Object.assign(new Error('decode'), { code: 'decode' }));
};

export const decodePicture = async (blob, mime, name, side = 0) => (await which(mime, name)).pic(blob, side);
export const decodeJpeg = async (blob, mime, name, side = 0, quality = 0.85) => (await which(mime, name)).jpg(blob, side, quality);
