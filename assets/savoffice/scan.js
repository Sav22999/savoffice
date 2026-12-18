/**
 * «Scan a document» for every app of SavOffice (SavNotebooks, SavPdfs…): photos taken with the camera (or chosen from the
 * gallery) become the clean pages of a document of one page or many. For each page: the edges of the sheet are found by
 * themselves (the largest bright shape on a darker background) and can be moved with the four corners; the picture is
 * straightened (perspective) and, as a document, made white with dark ink, or kept in grays, colour, black and white, with
 * its brightness and contrast. After a page: «Add a page» (the camera again) or «Done»; with more than one page they can be
 * put in order or taken away before the end. Nothing leaves the device: everything is drawn in the page.
 *
 *   import { scanDocument, canScan } from '../../assets/savoffice/scan.js';
 *   const files = await scanDocument({ done: 'Insert' });   -> [File (JPEG), …] in order, or null
 *   canScan()   true on touch screens (phones, tablets), where the apps put it in front
 */
const IT = () => (document.documentElement.lang || navigator.language || 'en').startsWith('it');
const T = {
  title: ['Scan a document', 'Scansiona un documento'], page_n: ['Page {n}', 'Pagina {n}'], bad: ['This photo cannot be read.', 'Questa foto non si può leggere.'],
  corners: ['Move the four corners onto the corners of the sheet.', 'Sposta i quattro angoli sugli angoli del foglio.'], look_t: ['Choose how the page looks.', 'Scegli come appare la pagina.'],
  look: ['Look of the page', 'Aspetto della pagina'], doc: ['Document', 'Documento'], bw: ['Black and white', 'Bianco e nero'], gray: ['Grays', 'Grigi'], color: ['Colour', 'Colore'], none: ['As it is', 'Com’è'],
  bright: ['Brightness', 'Luminosità'], contrast: ['Contrast', 'Contrasto'], rotate: ['Rotate', 'Ruota'], auto: ['Find the edges', 'Trova i bordi'], whole: ['Whole photo', 'Tutta la foto'],
  back: ['Corners', 'Angoli'], next: ['Next', 'Avanti'], add: ['Add a page', 'Aggiungi pagina'], done: ['Done', 'Fine'], cancel: ['Cancel', 'Annulla'],
  pages: ['The document: {n} pages', 'Il documento: {n} pagine'], pages_t: ['Drag the pages to put them in order; the × takes one away.', 'Trascina le pagine per metterle in ordine; la × ne toglie una.'],
  remove: ['Remove this page', 'Togli questa pagina'], leave: ['Leave the scan? The pages scanned are lost.', 'Lasciare la scansione? Le pagine scansionate vanno perse.'],
};
const t = (k, v = {}) => (T[k] ? T[k][IT() ? 1 : 0] : k).replace(/\{(\w+)\}/g, (m, x) => v[x] ?? m);
const h = (tag, props = {}, ...kids) => {
  const [name, ...cls] = tag.split('.'), e = document.createElement(name);
  if (cls.length) e.className = cls.join(' ');
  for (const [k, v] of Object.entries(props || {})) { if (v == null || v === false) continue; if (k === 'class') e.classList.add(...String(v).split(' ').filter(Boolean)); else if (k === 'style') e.style.cssText = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v); }
  e.append(...kids.flat().filter((x) => x != null && x !== false));
  return e;
};
const toast = (msg, variant = 'neutral') => window.Sav?.toast?.(msg, { variant, placement: 'bottom-start' });
const CSS = `.so-scan::part(body){display:grid;gap:.7rem}.so-scan .scan-stage{position:relative;display:grid;place-items:center;width:100%;min-height:14rem;background:var(--sav-color-surface-2);border-radius:10px;padding:10px 0;touch-action:none}
.so-scan .scan-view{display:block;max-width:100%}.so-scan .scan-over{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);overflow:visible}
.so-scan .scan-poly{fill:rgb(255 209 102 / .18);stroke:#ffd166;stroke-width:2.5}.so-scan .scan-corner{cursor:grab;touch-action:none}.so-scan .scan-hit{fill:transparent}.so-scan .scan-dot{fill:#fff;stroke:var(--sav-color-primary);stroke-width:3;pointer-events:none}
.so-scan,.so-scan .scan-stage,.so-scan .scan-over,.so-scan .scan-view{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
.so-scan .scan-hint{margin:0;font-size:.9rem;color:var(--sav-color-text-muted)}.so-scan .scan-tools{display:flex;gap:.4rem;flex-wrap:wrap;justify-content:center}
.so-scan .scan-tune{display:grid;grid-template-columns:repeat(auto-fit,minmax(10rem,1fr));gap:.4rem 1rem}
.so-scan .scan-strip{display:flex;gap:.45rem;overflow-x:auto;padding:2px 2px 4px;scrollbar-width:thin}.so-scan .scan-strip img{height:54px;border-radius:4px;box-shadow:0 0 0 1px var(--sav-color-border)}
.so-scan .scan-pages{display:grid;grid-template-columns:repeat(auto-fill,minmax(7.5rem,1fr));gap:.7rem;--gap:.7rem}
.so-scan .scan-page{position:relative;display:grid;gap:.25rem;justify-items:center;padding:.4rem;border:1px solid var(--sav-color-border);border-radius:10px;background:var(--sav-color-surface);cursor:grab;touch-action:none}
.so-scan .scan-page img{max-width:100%;max-height:9rem;border-radius:4px;box-shadow:0 1px 6px rgb(0 0 0 / .15);pointer-events:none}.so-scan .scan-page small{color:var(--sav-color-text-muted)}
.so-scan .scan-page sav-button{position:absolute;top:2px;right:2px}`;

/** Phones and tablets: a finger is the main pointer (a computer with a touch screen keeps its mouse menus). */
export const canScan = () => matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 1 && matchMedia('(hover: none)').matches);

const MAX = 2400; // the photo is worked at this size at most (its longest side)
const OUT = 1800; // and the page comes out at this size at most

/** A photo from the camera (capture) or from the gallery. */
function pick(camera) {
  return new Promise((res) => {
    const i = h('input', { type: 'file', accept: 'image/*', ...(camera ? { capture: 'environment' } : {}), style: 'position:fixed;left:-9999px' });
    i.addEventListener('change', () => { res(i.files?.[0] || null); i.remove(); }, { once: true });
    // closed without a photo: some browsers say nothing; the window then stays where it was
    addEventListener('focus', () => setTimeout(() => { if (!i.files?.length) { res(null); i.remove(); } }, 800), { once: true });
    document.body.append(i);
    i.click();
  });
}

/** The photo in a canvas (EXIF orientation applied by the browser), its longest side MAX at most. */
async function load(file) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(async () => {
    const im = new Image();
    im.src = URL.createObjectURL(file);
    await im.decode();
    return im;
  });
  const w = bmp.width || bmp.naturalWidth, hh = bmp.height || bmp.naturalHeight, k = Math.min(1, MAX / Math.max(w, hh));
  const c = document.createElement('canvas');
  c.width = Math.round(w * k); c.height = Math.round(hh * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return c;
}

/** A canvas turned a quarter (clockwise). */
function turn(c) {
  const o = document.createElement('canvas');
  o.width = c.height; o.height = c.width;
  const x = o.getContext('2d');
  x.translate(o.width, 0); x.rotate(Math.PI / 2); x.drawImage(c, 0, 0);
  return o;
}

/**
 * The corners of the sheet in the photo (0..1 of its size). Two ways, the better one wins:
 *   - what differs from the colour of the edges of the photo (the table): a light sheet on a light table too;
 *   - what is brighter than the rest (Otsu): a white sheet on a dark table.
 * The text on the sheet is joined to it (the mask grown a little); a shape that runs along the edges of the photo is the
 * table, not the sheet. Its farthest points towards the four corners are the corners. Nothing like a sheet: a frame a little
 * inside the edges.
 */
function otsu(vals, n) { // the threshold that best splits two groups of values 0..255
  const hist = new Array(256).fill(0);
  for (let i = 0; i < n; i++) hist[vals[i]]++;
  let sum = 0, sumB = 0, wB = 0, best = 0, th = 128;
  for (let i = 0; i < 256; i++) sum += i * hist[i];
  for (let i = 0; i < 256; i++) {
    wB += hist[i]; if (!wB) continue;
    const wF = n - wB; if (!wF) break;
    sumB += i * hist[i];
    const mB = sumB / wB, mF = (sum - sumB) / wF, between = wB * wF * (mB - mF) ** 2;
    if (between > best) { best = between; th = i; }
  }
  return th;
}
/** The best shape of a mask: its corners and how much of it lies on the edges of the photo, or null. */
function shapeOf(mask, w, hh) {
  // grown by 2 pixels: the lines of text and the paper become one
  let m = mask;
  for (let it = 0; it < 2; it++) {
    const o = new Uint8Array(w * hh);
    for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) {
      const p = y * w + x;
      o[p] = m[p] || (x > 0 && m[p - 1]) || (x < w - 1 && m[p + 1]) || (y > 0 && m[p - w]) || (y < hh - 1 && m[p + w]) ? 1 : 0;
    }
    m = o;
  }
  const lab = new Int32Array(w * hh), stack = [];
  let bestId = 0, bestScore = -1, bestSize = 0, bestEdge = 1, id = 0;
  for (let p = 0; p < w * hh; p++) {
    if (lab[p] || !m[p]) continue;
    id++; let size = 0, edge = 0; stack.push(p); lab[p] = id;
    while (stack.length) {
      const q = stack.pop(); size++;
      const qx = q % w, qy = (q / w) | 0;
      if (qx < 2 || qy < 2 || qx > w - 3 || qy > hh - 3) edge++;
      if (qx > 0 && !lab[q - 1] && m[q - 1]) { lab[q - 1] = id; stack.push(q - 1); }
      if (qx < w - 1 && !lab[q + 1] && m[q + 1]) { lab[q + 1] = id; stack.push(q + 1); }
      if (qy > 0 && !lab[q - w] && m[q - w]) { lab[q - w] = id; stack.push(q - w); }
      if (qy < hh - 1 && !lab[q + w] && m[q + w]) { lab[q + w] = id; stack.push(q + w); }
    }
    const ring = 2 * 2 * (w + hh), edgeShare = edge / ring, score = size * (1 - Math.min(1, edgeShare * 2));
    if (score > bestScore) { bestScore = score; bestId = id; bestSize = size; bestEdge = edgeShare; }
  }
  const share = bestSize / (w * hh);
  if (!bestId || share < 0.1 || share > 0.96 || bestEdge > 0.35) return null;
  let tl = [0, 0, Infinity], tr = [0, 0, -Infinity], br = [0, 0, -Infinity], bl = [0, 0, Infinity];
  for (let p = 0; p < w * hh; p++) {
    if (lab[p] !== bestId) continue;
    const x = p % w, y = (p / w) | 0;
    if (x + y < tl[2]) tl = [x, y, x + y];
    if (x + y > br[2]) br = [x, y, x + y];
    if (x - y > tr[2]) tr = [x, y, x - y];
    if (x - y < bl[2]) bl = [x, y, x - y];
  }
  const q = [tl, tr, br, bl].map(([a, b]) => [Math.min(1, Math.max(0, a / (w - 1))), Math.min(1, Math.max(0, b / (hh - 1)))]);
  const area = Math.abs((q[0][0] * q[1][1] - q[1][0] * q[0][1]) + (q[1][0] * q[2][1] - q[2][0] * q[1][1]) + (q[2][0] * q[3][1] - q[3][0] * q[2][1]) + (q[3][0] * q[0][1] - q[0][0] * q[3][1])) / 2;
  return area > 0.1 ? { q, edge: bestEdge, share } : null;
}
function findSheet(c) {
  const fallback = [[0.06, 0.06], [0.94, 0.06], [0.94, 0.94], [0.06, 0.94]];
  try {
    const k = 240 / Math.max(c.width, c.height), w = Math.max(8, Math.round(c.width * k)), hh = Math.max(8, Math.round(c.height * k)), n = w * hh;
    const s = document.createElement('canvas');
    s.width = w; s.height = hh;
    const x = s.getContext('2d', { willReadFrequently: true });
    x.filter = 'blur(2px)';
    x.drawImage(c, 0, 0, w, hh);
    const px = x.getImageData(0, 0, w, hh).data;
    // the colour of the table: the middle value of the pixels along the edges of the photo
    const R = [], G = [], B = [];
    for (let p = 0; p < n; p++) { const xx = p % w, yy = (p / w) | 0; if (xx < 3 || yy < 3 || xx > w - 4 || yy > hh - 4) { R.push(px[p * 4]); G.push(px[p * 4 + 1]); B.push(px[p * 4 + 2]); } }
    const mid = (a) => a.sort((u, v) => u - v)[a.length >> 1], bg = [mid(R), mid(G), mid(B)];
    const diff = new Uint8Array(n), lum = new Uint8Array(n);
    for (let p = 0; p < n; p++) {
      const r = px[p * 4], g = px[p * 4 + 1], b = px[p * 4 + 2];
      diff[p] = Math.min(255, Math.hypot(r - bg[0], g - bg[1], b - bg[2]) * 1.6) | 0;
      lum[p] = (r * 0.299 + g * 0.587 + b * 0.114) | 0;
    }
    // several thresholds: with something very dark in the photo (a phone, a bag) the automatic one separates that, not the
    // sheet; the sheet is the largest shape that keeps away from the edges of the photo
    const cands = [], tryMask = (vals, th) => { const m = new Uint8Array(n); for (let p = 0; p < n; p++) m[p] = vals[p] > th ? 1 : 0; const r = shapeOf(m, w, hh); if (r) cands.push(r); };
    for (const th of new Set([Math.max(18, otsu(diff, n)), 22, 32, 45, 62])) tryMask(diff, th);
    const tL = otsu(lum, n);
    for (const th of new Set([tL, Math.min(240, tL + 20)])) tryMask(lum, th);
    if (!cands.length) return fallback;
    // away from the edges (a little contact: the sheet may touch them); of those, the tightest among the largest: a low
    // threshold lets a little of the table join the sheet
    const away = cands.filter((c) => c.edge <= 0.06), pool = away.length ? away : cands, top = Math.max(...pool.map((c) => c.share));
    return pool.filter((c) => c.share >= top * 0.9).sort((u, v) => u.share - v.share)[0].q;
  } catch { return fallback; }
}

/** The 3×3 matrix that sends the rectangle 0..w × 0..h to the four points (src, in pixels): the straightening. */
function homography(w, hh, src) {
  const dst = [[0, 0], [w, 0], [w, hh], [0, hh]], A = [], b = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = dst[i], [u, v] = src[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
  }
  // Gauss with partial pivoting
  for (let c = 0; c < 8; c++) {
    let p = c;
    for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]]; [b[c], b[p]] = [b[p], b[c]];
    for (let r = c + 1; r < 8; r++) { const f = A[r][c] / A[c][c]; for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k]; b[r] -= f * b[c]; }
  }
  const m = new Array(8);
  for (let r = 7; r >= 0; r--) { let s = b[r]; for (let k = r + 1; k < 8; k++) s -= A[r][k] * m[k]; m[r] = s / A[r][r]; }
  return [...m, 1];
}

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** The sheet straightened: a new canvas as large as the sheet looks in the photo (OUT at most), each point read back in it. */
function straighten(c, q) {
  const P = q.map(([x, y]) => [x * c.width, y * c.height]);
  let w = Math.max(dist(P[0], P[1]), dist(P[3], P[2])), hh = Math.max(dist(P[0], P[3]), dist(P[1], P[2]));
  const k = Math.min(1, OUT / Math.max(w, hh));
  w = Math.max(16, Math.round(w * k)); hh = Math.max(16, Math.round(hh * k));
  const m = homography(w, hh, P);
  const sx = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height), S = sx.data, SW = c.width, SH = c.height;
  const o = document.createElement('canvas');
  o.width = w; o.height = hh;
  const ox = o.getContext('2d'), out = ox.createImageData(w, hh), D = out.data;
  for (let y = 0; y < hh; y++) {
    for (let x = 0; x < w; x++) {
      const z = m[6] * x + m[7] * y + 1, u = (m[0] * x + m[1] * y + m[2]) / z, v = (m[3] * x + m[4] * y + m[5]) / z;
      const x0 = Math.min(SW - 2, Math.max(0, u | 0)), y0 = Math.min(SH - 2, Math.max(0, v | 0)), fx = Math.min(1, Math.max(0, u - x0)), fy = Math.min(1, Math.max(0, v - y0));
      const i00 = (y0 * SW + x0) * 4, i10 = i00 + 4, i01 = i00 + SW * 4, i11 = i01 + 4, d = (y * w + x) * 4;
      for (let ch = 0; ch < 3; ch++) D[d + ch] = (S[i00 + ch] * (1 - fx) + S[i10 + ch] * fx) * (1 - fy) + (S[i01 + ch] * (1 - fx) + S[i11 + ch] * fx) * fy;
      D[d + 3] = 255;
    }
  }
  ox.putImageData(out, 0, 0);
  return o;
}

/** The look of the page: doc (white paper, dark ink: the light of the photo evened out), bw (the same, only black and white), gray, color (tones stretched), none. */
function look(c, kind) {
  const o = document.createElement('canvas');
  o.width = c.width; o.height = c.height;
  const x = o.getContext('2d', { willReadFrequently: true });
  x.drawImage(c, 0, 0);
  if (kind === 'none') return o;
  const img = x.getImageData(0, 0, o.width, o.height), D = img.data, n = o.width * o.height;
  if (kind === 'color') {
    // each channel stretched between its 1% darkest and 1% lightest tone
    for (let ch = 0; ch < 3; ch++) {
      const hist = new Array(256).fill(0);
      for (let i = 0; i < n; i++) hist[D[i * 4 + ch]]++;
      let lo = 0, hi = 255, acc = 0;
      for (; lo < 255 && (acc += hist[lo]) < n * 0.01; lo++);
      acc = 0;
      for (; hi > 0 && (acc += hist[hi]) < n * 0.01; hi--);
      const span = Math.max(1, hi - lo);
      for (let i = 0; i < n; i++) D[i * 4 + ch] = Math.min(255, Math.max(0, ((D[i * 4 + ch] - lo) * 255) / span));
    }
    x.putImageData(img, 0, 0);
    return o;
  }
  const W = o.width, H = o.height, L = new Float32Array(n);
  for (let i = 0; i < n; i++) L[i] = D[i * 4] * 0.299 + D[i * 4 + 1] * 0.587 + D[i * 4 + 2] * 0.114;
  if (kind === 'doc' || kind === 'bw') {
    // the paper's own light around each point (a wide mean, from a summed table): the ink is what is darker than it
    const I = new Float64Array((W + 1) * (H + 1)), r = Math.max(8, Math.round(Math.max(W, H) / 24));
    for (let y = 0; y < H; y++) { let row = 0; for (let xx = 0; xx < W; xx++) { row += L[y * W + xx]; I[(y + 1) * (W + 1) + xx + 1] = I[y * (W + 1) + xx + 1] + row; } }
    for (let y = 0; y < H; y++) {
      const y0 = Math.max(0, y - r), y1 = Math.min(H, y + r + 1);
      for (let xx = 0; xx < W; xx++) {
        const x0 = Math.max(0, xx - r), x1 = Math.min(W, xx + r + 1);
        const mean = (I[y1 * (W + 1) + x1] - I[y0 * (W + 1) + x1] - I[y1 * (W + 1) + x0] + I[y0 * (W + 1) + x0]) / ((x1 - x0) * (y1 - y0));
        let v = (L[y * W + xx] / Math.max(1, mean * 0.92)) * 255;
        v = v >= 255 ? 255 : Math.max(0, 255 - (255 - v) * 1.8); // the ink darker, the paper white
        if (kind === 'bw') v = v > 170 ? 255 : 0;
        const i = (y * W + xx) * 4;
        D[i] = D[i + 1] = D[i + 2] = v;
      }
    }
  } else { // gray: tones stretched
    const hist = new Array(256).fill(0);
    for (let i = 0; i < n; i++) hist[L[i] | 0]++;
    let lo = 0, hi = 255, acc = 0;
    for (; lo < 255 && (acc += hist[lo]) < n * 0.01; lo++);
    acc = 0;
    for (; hi > 0 && (acc += hist[hi]) < n * 0.01; hi--);
    const span = Math.max(1, hi - lo);
    for (let i = 0; i < n; i++) { const v = Math.min(255, Math.max(0, ((L[i] - lo) * 255) / span)); D[i * 4] = D[i * 4 + 1] = D[i * 4 + 2] = v; }
  }
  x.putImageData(img, 0, 0);
  return o;
}

/** Brightness and contrast (-50..50 each) over the look chosen. */
function adjust(c, bright, contrast) {
  if (!bright && !contrast) return c;
  const o = document.createElement('canvas');
  o.width = c.width; o.height = c.height;
  const x = o.getContext('2d', { willReadFrequently: true });
  x.drawImage(c, 0, 0);
  const img = x.getImageData(0, 0, o.width, o.height), D = img.data, C = contrast * 2.55, f = (259 * (C + 255)) / (255 * (259 - C)), b = bright * 2.55;
  const map = new Uint8ClampedArray(256);
  for (let v = 0; v < 256; v++) map[v] = f * (v - 128) + 128 + b;
  for (let i = 0; i < D.length; i += 4) { D[i] = map[D[i]]; D[i + 1] = map[D[i + 1]]; D[i + 2] = map[D[i + 2]]; }
  x.putImageData(img, 0, 0);
  return o;
}

const toFile = (c, n) => new Promise((res) => c.toBlob((b) => res(new File([b], `scan-${n + 1}.jpg`, { type: 'image/jpeg' })), 'image/jpeg', 0.88));
const thumbOf = (c) => { const k = Math.min(1, 220 / Math.max(c.width, c.height)), o = document.createElement('canvas'); o.width = Math.round(c.width * k); o.height = Math.round(c.height * k); o.getContext('2d').drawImage(c, 0, 0, o.width, o.height); return o.toDataURL('image/jpeg', 0.8); };


/**
 * The window of the scan: for each page the corners on the photo, then its look; «Add a page» takes the next photo,
 * «Done» ends (with more than one page, first the pages in order). Resolves with the pages as JPEG files, or null.
 */
export async function scanDocument({ done } = {}) {
  if (!document.getElementById('so-scan-css')) document.head.append(h('style', { id: 'so-scan-css' }, CSS));
  const first = await pick(true);
  if (!first) return null;
  let photo;
  try { photo = await load(first); } catch { toast(t('bad'), 'danger'); return null; }
  return new Promise((resolve) => {
    const pages = []; // { canvas, thumb }
    let q = findSheet(photo), kind = 'doc', step = 'crop', out = null, base = null, straight = null, bright = 0, contrast = 0, tick = 0, result = null;
    const stage = h('div.scan-stage'), view = h('canvas.scan-view'), svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'scan-over');
    stage.append(view, svg);
    const hint = h('p.scan-hint', t('corners'));
    const strip = h('div.scan-strip', { hidden: true }); // the pages already scanned, while the next one is made
    const looks = h('sav-select', { label: t('look'), value: kind, size: 'sm', 'sheet-on-mobile': true, hidden: true }, ...['doc', 'bw', 'gray', 'color', 'none'].map((k) => h('option', { value: k }, t(k))));
    looks.addEventListener('change', () => { kind = looks.value || 'doc'; showResult(); });
    const range = (label, oninput) => h('sav-range', { label, value: 0, min: -50, max: 50, step: 5, 'show-value': true, oninput: (e) => oninput(+e.currentTarget.value) });
    const later = () => { cancelAnimationFrame(tick); tick = requestAnimationFrame(() => { out = adjust(base, bright, contrast); paint(); }); };
    const tune = h('div.scan-tune', { hidden: true }, range(t('bright'), (v) => { bright = v; later(); }), range(t('contrast'), (v) => { contrast = v; later(); }));
    const tool = (icon, label, run) => h('sav-button', { size: 'sm', appearance: 'outline', variant: 'neutral', icon, onclick: run }, label);
    const tools = h('div.scan-tools', tool('rotate-cw', t('rotate'), () => { photo = turn(photo); q = findSheet(photo); paint(); }), tool('scan', t('auto'), () => { q = findSheet(photo); paint(); }), tool('maximize', t('whole'), () => { q = [[0, 0], [1, 0], [1, 1], [0, 1]]; paint(); }));
    const grid = h('sav-sortable.scan-pages', { 'aria-label': t('pages', { n: 0 }) }); // the review: the pages in order
    const review = h('div', { hidden: true, style: 'display:grid;gap:.6rem' }, h('p.scan-hint', t('pages_t')), grid);

    function fit() { // the canvas as large as the window allows, keeping the shape of the photo
      const vh = window.visualViewport?.height || innerHeight;
      const maxW = Math.min((stage.clientWidth || 340) - 24, 900), maxH = Math.max(150, Math.min(vh - (step === 'crop' ? 420 : 580) - (pages.length ? 64 : 0), vh * 0.55, 760));
      const src = step === 'crop' ? photo : out;
      if (!src) return false;
      const k = Math.min(maxW / src.width, maxH / src.height);
      view.width = Math.round(src.width * k); view.height = Math.round(src.height * k);
      view.style.width = view.width + 'px'; view.style.height = view.height + 'px';
      svg.setAttribute('width', view.width); svg.setAttribute('height', view.height);
      svg.style.width = view.width + 'px'; svg.style.height = view.height + 'px';
      return true;
    }
    function paint() {
      if (step === 'review' || fit() === false) return;
      view.getContext('2d').drawImage(step === 'crop' ? photo : out, 0, 0, view.width, view.height);
      svg.replaceChildren();
      if (step !== 'crop') return;
      const P = q.map(([a, b]) => [a * view.width, b * view.height]);
      const ns = 'http://www.w3.org/2000/svg', poly = document.createElementNS(ns, 'polygon');
      poly.setAttribute('points', P.map((p) => p.join(',')).join(' '));
      poly.setAttribute('class', 'scan-poly');
      svg.append(poly);
      P.forEach((p, i) => {
        // what is seen (a small round handle) and, around it, a larger target for the finger
        const g = document.createElementNS(ns, 'g'), hit = document.createElementNS(ns, 'circle'), c = document.createElementNS(ns, 'circle');
        hit.setAttribute('cx', p[0]); hit.setAttribute('cy', p[1]); hit.setAttribute('r', 26); hit.setAttribute('class', 'scan-hit');
        c.setAttribute('cx', p[0]); c.setAttribute('cy', p[1]); c.setAttribute('r', 11); c.setAttribute('class', 'scan-dot');
        g.setAttribute('class', 'scan-corner'); g.dataset.i = i;
        g.append(hit, c);
        svg.append(g);
      });
    }
    // the corners follow the finger (iPhone: a finger held on the picture would select the text of the page)
    let drag = null;
    svg.addEventListener('touchstart', (e) => { if (e.target.closest?.('.scan-corner')) e.preventDefault(); }, { passive: false });
    svg.addEventListener('pointerdown', (e) => { const c = e.target.closest('.scan-corner'); if (!c) return; e.preventDefault(); drag = +c.dataset.i; svg.setPointerCapture(e.pointerId); });
    svg.addEventListener('pointermove', (e) => {
      if (drag === null) return;
      const r = svg.getBoundingClientRect();
      q[drag] = [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))];
      paint();
    });
    const end = () => { drag = null; };
    svg.addEventListener('pointerup', end);
    svg.addEventListener('pointercancel', end);

    const showResult = () => { base = look(straight, kind); out = adjust(base, bright, contrast); paint(); };
    const title = () => (step === 'review' ? t('pages', { n: pages.length }) : pages.length ? `${t('title')} · ${t('page_n', { n: pages.length + 1 })}` : t('title'));
    const drawStrip = () => { strip.hidden = !pages.length || step === 'review'; strip.replaceChildren(...pages.map((p, i) => h('img', { src: p.thumb, alt: t('page_n', { n: i + 1 }), title: t('page_n', { n: i + 1 }) }))); };
    function setStep(s) {
      step = s;
      const crop = s === 'crop', lk = s === 'look', rv = s === 'review';
      stage.hidden = rv; hint.hidden = rv; tools.hidden = !crop; looks.hidden = !lk; tune.hidden = !lk; review.hidden = !rv;
      hint.textContent = t(crop ? 'corners' : 'look_t');
      backB.hidden = !lk; goB.hidden = !crop; addB.hidden = crop; doneB.hidden = crop;
      doneB.textContent = rv || pages.length ? `${done || t('done')} (${pages.length + (lk ? 1 : 0)})` : done || t('done');
      d.setAttribute('label', title());
      drawStrip();
      if (rv) drawReview(); else paint();
    }
    function drawReview() {
      grid.replaceChildren(...pages.map((p, i) => {
        const x = h('div.scan-page', { 'data-i': i }, h('img', { src: p.thumb, alt: '' }), h('small', t('page_n', { n: i + 1 })),
          h('sav-button', { size: 'sm', appearance: 'ghost', variant: 'neutral', square: true, icon: 'x', label: t('remove'), title: t('remove'), onclick: (e) => { e.stopPropagation(); pages.splice(pages.indexOf(p), 1); if (!pages.length) { result = null; d.hide(); return; } setStep('review'); } }));
        x._p = p;
        return x;
      }));
    }
    // dragged in the review: the order of the pages follows
    new MutationObserver(() => { if (step !== 'review') return; const order = [...grid.children].map((x) => x._p).filter(Boolean); if (order.length === pages.length) { pages.splice(0, pages.length, ...order); [...grid.children].forEach((x, i) => { const s = x.querySelector('small'); if (s) s.textContent = t('page_n', { n: i + 1 }); }); } }).observe(grid, { childList: true });
    const keep = () => { pages.push({ canvas: out, thumb: thumbOf(out) }); };
    async function addPage() {
      if (step === 'look') keep();
      const f = await pick(true);
      if (!f) { setStep('review'); return; } // no photo: the pages so far, with «Add a page» and «Done»
      try { photo = await load(f); } catch { toast(t('bad'), 'danger'); setStep('review'); return; }
      q = findSheet(photo); kind = 'doc'; looks.value = 'doc'; bright = 0; contrast = 0;
      tune.querySelectorAll('sav-range').forEach((r) => { r.value = 0; });
      setStep('crop');
    }
    async function finish() {
      if (step === 'look') keep();
      if (pages.length > 1 && step !== 'review') { setStep('review'); return; } // more pages: their order first
      result = await Promise.all(pages.map((p, i) => toFile(p.canvas, i)));
      d.hide();
    }
    const btn = (o, label, run) => { const b = h('sav-button', { slot: 'footer', ...o }, label); b.addEventListener('click', run); return b; };
    const backB = btn({ appearance: 'outline', variant: 'neutral', icon: 'arrow-left', hidden: true }, t('back'), () => setStep('crop'));
    const goB = btn({ variant: 'primary', appearance: 'solid', icon: 'arrow-right' }, t('next'), () => { straight = straighten(photo, q); base = look(straight, kind); out = adjust(base, bright, contrast); setStep('look'); });
    const addB = btn({ appearance: 'outline', variant: 'neutral', icon: 'plus', hidden: true }, t('add'), () => addPage());
    const doneB = btn({ variant: 'primary', appearance: 'solid', icon: 'check', hidden: true }, done || t('done'), () => finish());
    const d = h('sav-dialog.so-scan', { label: t('title'), 'sheet-on-mobile': true, style: '--width:min(56rem, calc(100vw - 1rem))' }, strip, hint, stage, tools, looks, tune, review, backB, goB, addB, doneB);
    // closed with pages scanned and not given: asked first
    d.addEventListener('sav-request-close', (e) => { if (result === null && pages.length && !confirm(t('leave'))) e.preventDefault(); });
    d.addEventListener('sav-after-hide', (e) => { if (e.target !== d) return; ro.disconnect(); d.remove(); resolve(result); });
    const ro = new ResizeObserver(() => paint());
    document.body.append(d);
    customElements.whenDefined('sav-dialog').then(() => { d.show(); setTimeout(() => { setStep('crop'); ro.observe(stage); }, 60); });
  });
}
