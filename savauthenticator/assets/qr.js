/**
 * QR codes: read from the camera, a picture, a screenshot pasted; drawn to move a code to another app.
 *   reading: the BarcodeDetector of the browser where it has one (Chrome, Edge, Android), otherwise jsQR (vendor/jsQR.js,
 *            Apache-2.0, loaded only when needed). Both run in this page: no picture ever leaves the device.
 *   drawing: qrcode-generator (vendor/qrcode.js, MIT), as SVG.
 */

let jsqr = null, gen = null, detector;
const script = (src, name) => new Promise((res, rej) => {
  if (window[name]) return res(window[name]);
  const s = document.createElement('script');
  s.src = src;
  s.onload = () => (window[name] ? res(window[name]) : rej(Object.assign(new Error('qr_engine'), { code: 'qr_engine' })));
  s.onerror = () => rej(Object.assign(new Error('qr_engine'), { code: 'qr_engine' }));
  document.head.append(s);
});

/** The detector of the browser, when it reads QR codes (null otherwise). */
async function native() {
  if (detector !== undefined) return detector;
  detector = null;
  try { if ('BarcodeDetector' in window && (await window.BarcodeDetector.getSupportedFormats()).includes('qr_code')) detector = new window.BarcodeDetector({ formats: ['qr_code'] }); } catch { /* none */ }
  return detector;
}

/** A canvas with a picture (a frame of the camera, a file), at most `side` pixels on its longer side. */
export function canvasOf(src, w, hh, side = 1400) {
  const k = Math.min(1, side / Math.max(w, hh)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(hh * k));
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

/** The texts of the QR codes in a canvas (one picture may hold several): [] when there is none. */
export async function readCanvas(c) {
  const d = await native();
  if (d) { try { const r = await d.detect(c); if (r.length) return r.map((x) => x.rawValue).filter(Boolean); } catch { /* the slow way */ } }
  jsqr = jsqr || (await script('vendor/jsQR.js', 'jsQR'));
  const g = c.getContext('2d', { willReadFrequently: true }), img = g.getImageData(0, 0, c.width, c.height);
  const r = jsqr(img.data, c.width, c.height, { inversionAttempts: 'attemptBoth' });
  return r?.data ? [r.data] : [];
}

/** The QR codes of a picture file (a photo, a screenshot): tried at two sizes, as a small code in a big photo needs more pixels. */
export async function readImage(file) {
  let bmp;
  try { bmp = await createImageBitmap(file); } catch { throw Object.assign(new Error('qr_image'), { code: 'qr_image' }); }
  try {
    for (const side of [1400, 2600]) {
      const out = await readCanvas(canvasOf(bmp, bmp.width, bmp.height, side));
      if (out.length) return out;
      if (Math.max(bmp.width, bmp.height) <= 1400) break;
    }
    return [];
  } finally { bmp.close?.(); }
}

/** A QR code of a text, as SVG (dark modules on a white ground with its quiet zone, as every reader expects). */
export async function qrSvg(text, px = 240) {
  gen = gen || (await script('vendor/qrcode.js', 'qrcode'));
  const q = gen(0, 'M');
  q.addData(unescape(encodeURIComponent(text)), 'Byte');
  q.make();
  const n = q.getModuleCount(), m = 4, size = n + m * 2;
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + m} ${r + m}h1v1h-1z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${px}" height="${px}" shape-rendering="crispEdges" role="img"><rect width="${size}" height="${size}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
