/**
 * SavCompresser — a PNG with a palette (at most 256 colours, transparency kept), as tools like pngquant make them: the
 * lossy levels of PNG pictures, which stay PNG (screenshots, drawings, logos shrink a lot; photos less).
 *
 *   paletted(imageData, colours, dither) → Uint8Array (a PNG file, colour type 3, 8 bits)
 *
 * The colours are chosen by median cut over a histogram of 5 bits a channel (3 bits for the alpha), each pixel takes the
 * nearest colour of the palette, with Floyd–Steinberg dithering (softened) so gradients do not turn into bands.
 */
import { PNG_SIG, deflate, pngChunk } from './lossless.js';

const KEY = (r, g, b, a) => ((a >> 5) << 15) | ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);

/** The palette: [[r, g, b, a]…], at most `n` colours; a fully transparent colour first when the picture has one. */
function palette(px, n) {
  const N = 1 << 18, cnt = new Uint32Array(N), sr = new Float64Array(N), sg = new Float64Array(N), sb = new Float64Array(N), sa = new Float64Array(N);
  let clear = 0;
  for (let i = 0; i < px.length; i += 4) {
    const a = px[i + 3];
    if (a === 0) { clear++; continue; }
    const k = KEY(px[i], px[i + 1], px[i + 2], a);
    cnt[k]++; sr[k] += px[i]; sg[k] += px[i + 1]; sb[k] += px[i + 2]; sa[k] += a;
  }
  const items = [];
  for (let k = 0; k < N; k++) if (cnt[k]) items.push([sr[k] / cnt[k], sg[k] / cnt[k], sb[k] / cnt[k], sa[k] / cnt[k], cnt[k]]);
  const want = Math.max(2, n - (clear ? 1 : 0));
  // median cut: the box with the most pixels × the widest channel is split at its weighted median, until there are enough
  const box = (list) => {
    const lo = [255, 255, 255, 255], hi = [0, 0, 0, 0];
    let total = 0;
    for (const it of list) { for (let c = 0; c < 4; c++) { if (it[c] < lo[c]) lo[c] = it[c]; if (it[c] > hi[c]) hi[c] = it[c]; } total += it[4]; }
    const range = hi.map((x, c) => x - lo[c]);
    let ch = 0;
    for (let c = 1; c < 4; c++) if (range[c] > range[ch]) ch = c;
    return { list, total, ch, score: list.length > 1 ? range[ch] * Math.sqrt(total) : -1 };
  };
  const boxes = items.length ? [box(items)] : [];
  while (boxes.length < want) {
    let best = -1;
    for (let i = 0; i < boxes.length; i++) if (boxes[i].score > 0 && (best < 0 || boxes[i].score > boxes[best].score)) best = i;
    if (best < 0) break;
    const b = boxes[best], ch = b.ch;
    b.list.sort((x, y) => x[ch] - y[ch]);
    let acc = 0, cut = 1;
    for (let i = 0; i < b.list.length - 1; i++) { acc += b.list[i][4]; if (acc >= b.total / 2) { cut = i + 1; break; } cut = i + 1; }
    boxes.splice(best, 1, box(b.list.slice(0, cut)), box(b.list.slice(cut)));
  }
  const pal = boxes.map(({ list, total }) => {
    const s = [0, 0, 0, 0];
    for (const it of list) for (let c = 0; c < 4; c++) s[c] += it[c] * it[4];
    return s.map((x) => Math.round(x / total));
  });
  // the colours with transparency first: tRNS then lists only them
  pal.sort((x, y) => (x[3] === 255) - (y[3] === 255));
  if (clear) pal.unshift([0, 0, 0, 0]);
  return pal;
}

export async function paletted(img, colours = 256, dither = true) {
  const { width: w, height: h, data: px } = img;
  const pal = palette(px, Math.max(2, Math.min(256, colours)));
  const P = pal.length, pr = new Int32Array(P), pg = new Int32Array(P), pb = new Int32Array(P), pa = new Int32Array(P);
  pal.forEach(([r, g, b, a], i) => { pr[i] = r; pg[i] = g; pb[i] = b; pa[i] = a; });
  const clearIdx = pal[0][3] === 0 ? 0 : -1;
  const cache = new Int16Array(1 << 18).fill(-1);
  const nearest = (r, g, b, a) => {
    const k = KEY(r, g, b, a);
    let c = cache[k];
    if (c >= 0) return c;
    let bd = Infinity;
    for (let i = 0; i < P; i++) {
      if (i === clearIdx) continue;
      const dr = pr[i] - r, dg = pg[i] - g, db = pb[i] - b, da = pa[i] - a, d = dr * dr * 3 + dg * dg * 4 + db * db * 2 + da * da * 4;
      if (d < bd) { bd = d; c = i; }
    }
    cache[k] = c;
    return c;
  };
  // the rows, each with its filter byte (0: none, the best for a palette), then the indexes
  const rows = new Uint8Array(h * (w + 1));
  const err = dither ? [new Float32Array((w + 2) * 4), new Float32Array((w + 2) * 4)] : null, K = 0.75;
  for (let y = 0; y < h; y++) {
    const o = y * (w + 1);
    rows[o] = 0;
    let cur, next;
    if (err) { [cur, next] = err; next.fill(0); }
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (px[i + 3] === 0 && clearIdx === 0) { rows[o + 1 + x] = 0; continue; }
      let r = px[i], g = px[i + 1], b = px[i + 2], a = px[i + 3];
      if (err) {
        const e = (x + 1) * 4;
        r = Math.max(0, Math.min(255, r + cur[e])); g = Math.max(0, Math.min(255, g + cur[e + 1])); b = Math.max(0, Math.min(255, b + cur[e + 2])); a = Math.max(1, Math.min(255, a + cur[e + 3]));
      }
      const c = nearest(r | 0, g | 0, b | 0, a | 0);
      rows[o + 1 + x] = c;
      if (err) {
        const dr = (r - pr[c]) * K, dg = (g - pg[c]) * K, db = (b - pb[c]) * K, da = (a - pa[c]) * K, e = (x + 1) * 4;
        const spread = (arr, at, f) => { arr[at] += dr * f; arr[at + 1] += dg * f; arr[at + 2] += db * f; arr[at + 3] += da * f; };
        spread(cur, e + 4, 7 / 16); spread(next, e - 4, 3 / 16); spread(next, e, 5 / 16); spread(next, e + 4, 1 / 16);
      }
    }
    if (err) err.reverse();
  }
  const ihdr = new Uint8Array(13), v = new DataView(ihdr.buffer);
  v.setUint32(0, w); v.setUint32(4, h); ihdr[8] = 8; ihdr[9] = 3;
  const plte = new Uint8Array(P * 3);
  pal.forEach(([r, g, b], i) => { plte[i * 3] = r; plte[i * 3 + 1] = g; plte[i * 3 + 2] = b; });
  const alpha = pal.filter((c) => c[3] < 255).map((c) => c[3]);
  const parts = [PNG_SIG, pngChunk('IHDR', ihdr), pngChunk('PLTE', plte), alpha.length ? pngChunk('tRNS', new Uint8Array(alpha)) : null, pngChunk('IDAT', await deflate(rows)), pngChunk('IEND', new Uint8Array(0))].filter(Boolean);
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}
