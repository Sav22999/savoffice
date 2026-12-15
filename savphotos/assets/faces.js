/**
 * Face recognition, all in this browser: face-api (MIT, vendor/face-api/, with TensorFlow.js inside it) finds the faces of
 * a photo (SSD MobileNet v1), their points (68 landmarks) and what each looks like (128 numbers); match.js decides who each
 * one is, comparing it with the people of the account. The server only keeps the result (photos.faces.set): those numbers,
 * a small picture of each face and its person. The models (about 12 MB, served by SavPhotos itself) are loaded only when
 * there are photos to look at.
 *   kickFaces(): starts looking at the photos never looked at (photos.faces.todo), newest first, a batch at a time: the
 *   faces of a batch are found first, then decided together (match.js). It stops by itself when there are no more or face
 *   recognition is turned off. Each photo kept: a 'savphotos-faces' event {left}; at the end {left: 0, done: true}.
 */
import { api, fileUrl, previewUrl, request, thumbBg, whenQuiet } from './store.js';
import { canDecode, decodePicture } from '../../assets/savoffice/decode.js';
import { prefs } from './account.js';
import { scanning, turn } from './share.js';
import { RULES, freshModel, matchPhotos, onDevice, redoubt, storePhotos } from './match.js';

const MODELS = new URL('../vendor/face-api/model/', import.meta.url).href;
// how sure the search must be of a face: SURE_MIN alone, NEAR_MIN next to a face it is sure of
const SURE_MIN = 0.55, NEAR_MIN = 0.4;
const MAX_SIDE = 1600, MIN_FACE = 40, MIN_HERE = 16, CROP = 112;
let fa = null, loading = null, running = false, again = false;
// photos already tried in this page (looked at, or whose answer the server did not take): never asked again in a loop,
// so a photo that cannot be read (its file gone: 404) does not make the browser ask the hosting over and over (429)
const tried = new Set();
let idleUntil = 0; // after a round that got nowhere, a new start waits (the People page asks again when one ends)
let model = null; // the people of the account, as match.js needs them (asked again when old)
// a batch: the photos whose faces are found before they are decided together (more of them, better groups of new
// people; fewer, the people page grows sooner)
const BATCH = 12, BATCH_MS = 60 * 1000;

export const facesOn = () => prefs().faces !== false;
export const facesBusy = () => running;

// face-api with its TensorFlow.js, ready (the GPU when there is one): shared with animal recognition (animals.js)
let tfReady = null;
export function tfModule() {
  tfReady ??= (async () => {
    const m = await import('../vendor/face-api/face-api.esm.js');
    try { await m.tf.setBackend('webgl'); } catch { await m.tf.setBackend('cpu'); }
    await m.tf.ready();
    return m;
  })().catch((e) => { tfReady = null; throw e; });
  return tfReady;
}

async function load() {
  if (fa) return fa;
  loading ??= (async () => {
    const m = await tfModule();
    await Promise.all([m.nets.ssdMobilenetv1.loadFromUri(MODELS), m.nets.faceLandmark68Net.loadFromUri(MODELS), m.nets.faceRecognitionNet.loadFromUri(MODELS)]);
    fa = m;
    return m;
  })();
  try { return await loading; } catch (e) { loading = null; throw e; }
}

const b64 = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };
const idle = () => new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(() => r(), { timeout: 1500 }) : setTimeout(r, 60)));

/**
 * The photo itself, to look at (the JPEG inside a RAW). One that cannot be read even so: its small picture (480 px).
 * full (the faces): the small picture only for a photo whose file came but cannot be read; one that could not come (the
 * network, the server busy) fails with code 'retry': faces read from 480 px are lost or blurred (only very large ones
 * are left), and the photo would count as looked at
 */
export async function picture(x, full = false) {
  // HEIC and TIFF the browser cannot read: decoded here (assets/savoffice), at the size looked at
  const unread = (e) => Object.assign(e instanceof Error ? e : new Error('decode'), { decode: true });
  const get = async (url) => {
    const r = await request(url, { credentials: 'same-origin', cache: 'no-store' }, { bg: true });
    if (!r.ok) throw Object.assign(new Error('fetch'), { status: r.status });
    const blob = await r.blob();
    try { return await createImageBitmap(blob); } catch (e) {
      if (x.raw || !canDecode(x.mime, x.name)) throw unread(e);
      try { const p = await decodePicture(blob, x.mime, x.name, MAX_SIDE); return p.canvas || p.bitmap; } catch (e2) { throw unread(e2); }
    }
  };
  // a photo that is not there (404, 410) has no small picture either: not asked
  try { return await get(x.raw ? previewUrl(x.id) : fileUrl(x.id, true)); } catch (e) {
    if (e.status >= 400 && e.status < 500) throw e;
    if (full && !e.decode) throw Object.assign(new Error('retry'), { code: 'retry' });
    return createImageBitmap(await thumbBg(x));
  }
}

/** The faces of one photo: [{b: [x, y, w, h] (0..1), s, d (128 float32, base64), c (a JPEG of 112 px, base64)}] */
async function look(x) {
  const m = await load();
  let bmp;
  try { bmp = await picture(x, true); } catch (e) { if (e.code === 'retry') throw e; return []; }
  const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height)), W = Math.round(bmp.width * k), H = Math.round(bmp.height * k);
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
  c.getContext('2d').drawImage(bmp, 0, 0, W, H);
  // the closer looks (parts, a box looked at again) are drawn from the photo at its full size: small faces keep their detail
  const v = { src: bmp, k: bmp.width / W, W, H };
  try { return await lookIn(m, c, v); } finally { bmp.close?.(); }
}

async function lookIn(m, c, v) {
  const { W, H } = v;
  let found = await m.detectAllFaces(c, new m.SsdMobilenetv1Options({ minConfidence: NEAR_MIN, maxResults: 40 })).withFaceLandmarks().withFaceDescriptors();
  // the search sees the photo at 512 px: in a group photo each face is then small and many are missed. The photo is looked
  // at again in overlapping parts (each seen larger); a face cut by the edge of a part is left to the part next to it
  found = found.concat(await tiles(m, v));
  found.sort((p, q) => q.detection.score - p.detection.score);
  found = found.filter((f, i) => !found.slice(0, i).some((g) => iou(f.detection.box, g.detection.box) > 0.45));
  // people stand together: around each face found, the photo looked at closer still (small faces next to it)
  found = found.concat(await around(m, v, found));
  found.sort((p, q) => q.detection.score - p.detection.score);
  found = found.filter((f, i) => !found.slice(0, i).some((g) => iou(f.detection.box, g.detection.box) > 0.45));
  // a face found with less certainty counts only right next to a sure one, of about its size and height: a second head
  // close to the first (cheek to cheek, turned, partly hidden), which alone would be missed
  const sure = found.filter((f) => f.detection.score >= SURE_MIN).map((f) => f.detection.box);
  found = found.filter((f) => f.detection.score >= SURE_MIN || sure.some((g) => {
    const b = f.detection.box, r = b.height / g.height;
    return r > 0.6 && r < 1.65 && Math.abs(b.y + b.height / 2 - (g.y + g.height / 2)) < 0.6 * g.height && Math.abs(b.x + b.width / 2 - (g.x + g.width / 2)) < 2.2 * Math.max(b.width, g.width);
  }));
  // two heads close together (cheek to cheek) can come out as one face, a box much wider than tall (a face is taller than
  // wide) that hides the two: each half is looked at again, and two faces found there take its place
  // and any face, looked at again closer (its place, a little larger, enlarged): two heads seen as one box as tall as wide
  // (heads tilted together, hair and all) come out as two there
  const out = [];
  for (const f of found) {
    const b = f.detection.box;
    const two = (await apart(m, v, b)) || (b.width > 1.2 * b.height ? await split(m, v, b) : null);
    if (two) out.push(...two); else out.push(f);
  }
  // the same face found twice (once alone, once out of a box of two): the surer one
  out.sort((p, q) => q.detection.score - p.detection.score);
  found = held(out.filter((f, i) => !out.slice(0, i).some((g) => iou(f.detection.box, g.detection.box) > 0.45)));
  // a face found with less certainty that lies over surer ones (the same face seen a little to the side, or a box across two
  // faces) is not one more face: one up to 0.8 sure lying 18% or more over them, one unsure touching two of them. A second
  // head next to a face barely touches its box
  const share = (a, b) => Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y)) / (a.width * a.height);
  found = found.filter((f) => {
    if (f.detection.score >= 0.8) return true;
    const over = found.filter((g) => g !== f && g.detection.score > f.detection.score).map((g) => share(f.detection.box, g.detection.box)).filter((x) => x > 0.04);
    return over.reduce((t, x) => t + x, 0) < 0.18 && !(f.detection.score < SURE_MIN && over.length >= 2);
  });
  const crop = Object.assign(document.createElement('canvas'), { width: CROP, height: CROP }), g = crop.getContext('2d');
  // large enough in the photo itself (its full size: a face read from a closer look keeps its detail), and not a speck here
  const big = (q) => Math.min(q.width, q.height) * v.k >= MIN_FACE && Math.min(q.width, q.height) >= MIN_HERE;
  return found.filter((f) => big(f.detection.box)).map((f) => {
    const b = f.detection.box, side = Math.max(b.width, b.height) * 1.2, sx = b.x + b.width / 2 - side / 2, sy = b.y + b.height / 2 - side / 2;
    g.fillStyle = '#777'; g.fillRect(0, 0, CROP, CROP);
    g.drawImage(v.src, sx * v.k, sy * v.k, side * v.k, side * v.k, 0, 0, CROP, CROP);
    return { b: [b.x / W, b.y / H, b.width / W, b.height / H], s: Math.round(f.detection.score * 1000) / 1000, d: b64(new Uint8Array(Float32Array.from(f.descriptor).buffer)), c: crop.toDataURL('image/jpeg', 0.85).split(',')[1] };
  });
}

/**
 * A piece of the photo (x0, y0, w, h in the place of the photo looked at), drawn from the photo at its full size and made
 * at least min px on its longer side: [canvas, scale from the place of the photo to the piece]
 */
function piece(v, x0, y0, w, h, min = 0) {
  const k = Math.max(1, min / Math.max(w, h), Math.min(v.k, 1600 / Math.max(w, h)));
  const sub = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w * k)), height: Math.max(1, Math.round(h * k)) });
  sub.getContext('2d').drawImage(v.src, x0 * v.k, y0 * v.k, w * v.k, h * v.k, 0, 0, sub.width, sub.height);
  return [sub, k];
}

/**
 * The faces in overlapping parts of the photo, in the photo's place; none for a small photo. 2 parts along the longer side
 * (3 for a photo of 3000 px or more) and 2 across it unless it is long and narrow: each part is seen larger by the search
 */
async function tiles(m, v) {
  const { W, H } = v, long = Math.max(W, H), big = Math.max(v.src.width, v.src.height) >= 3000;
  if (long < 900) return [];
  const along = big ? 3 : 2, across = Math.min(W, H) >= 0.6 * long ? 2 : 1;
  const cols = W >= H ? along : across, rows = W >= H ? across : along;
  const tw = Math.min(W, W / cols * 1.3), th = Math.min(H, H / rows * 1.3), out = [];
  for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
    const x0 = Math.max(0, Math.min(W - tw, q * W / cols - (tw - W / cols) / 2)), y0 = Math.max(0, Math.min(H - th, r * H / rows - (th - H / rows) / 2));
    const [sub, k] = piece(v, x0, y0, tw, th);
    const all = await m.detectAllFaces(sub, new m.SsdMobilenetv1Options({ minConfidence: NEAR_MIN, maxResults: 30 })).withFaceLandmarks().withFaceDescriptors();
    for (const f of all) {
      const b = f.detection.box, e = 3 * k;
      // touching an inner edge of the part: only a piece of a face (the next part has it whole)
      if ((b.x < e && x0 > 0) || (b.y < e && y0 > 0) || (b.x + b.width > sub.width - e && x0 + tw < W) || (b.y + b.height > sub.height - e && y0 + th < H)) continue;
      out.push({ detection: { box: { x: x0 + b.x / k, y: y0 + b.y / k, width: b.width / k, height: b.height / k }, score: f.detection.score }, descriptor: f.descriptor });
    }
    await idle();
  }
  return out;
}

/**
 * The faces around the faces found (an area 5 faces wide and 3 tall around each, at most 8 areas, not one already looked
 * at for a face of about that size), each area seen at 640 px or more from the photo at its full size: the small faces of a group next to one found
 */
async function around(m, v, found) {
  const out = [], seen = [];
  // (also around a face found with less certainty: two small heads together are often both unsure at first)
  for (const f of found.slice(0, 24)) {
    if (seen.length >= 8) break;
    const b = f.detection.box, cx = b.x + b.width / 2, cy = b.y + b.height / 2;
    // an area already looked at for a face of about this size (one made for a much larger face was seen less closely)
    if (seen.some((a) => a.fw < 1.4 * b.width && a.fw > 0.7 * b.width && cx > a.x0 + b.width && cx < a.x1 - b.width && cy > a.y0 + b.height && cy < a.y1 - b.height)) continue;
    const x0 = Math.max(0, cx - 2.5 * b.width), x1 = Math.min(v.W, cx + 2.5 * b.width), y0 = Math.max(0, cy - 1.5 * b.height), y1 = Math.min(v.H, cy + 1.5 * b.height);
    // an area as large as the photo: nothing to gain
    if ((x1 - x0) * (y1 - y0) > 0.45 * v.W * v.H) continue;
    seen.push({ x0, y0, x1, y1, fw: b.width });
    const [sub, k] = piece(v, x0, y0, x1 - x0, y1 - y0, 640);
    const all = await m.detectAllFaces(sub, new m.SsdMobilenetv1Options({ minConfidence: NEAR_MIN, maxResults: 12 })).withFaceLandmarks().withFaceDescriptors();
    for (const g of all) {
      const q = g.detection.box, e = 3 * k;
      if ((q.x < e && x0 > 0) || (q.y < e && y0 > 0) || (q.x + q.width > sub.width - e && x1 < v.W) || (q.y + q.height > sub.height - e && y1 < v.H)) continue;
      out.push({ detection: { box: { x: x0 + q.x / k, y: y0 + q.y / k, width: q.width / k, height: q.height / k }, score: g.detection.score }, descriptor: g.descriptor });
    }
    await idle();
  }
  return out;
}

/** One photo looked at again for faces, now (its faces chosen by hand and the names stay): how many faces it has */
export async function lookAgain(x) {
  const faces = await look(x);
  const r = await keep([{ x, faces }], false);
  if (r[x.id] === 'stale') throw Object.assign(new Error('stale'), { code: 'stale' });
  return typeof r[x.id] === 'number' ? r[x.id] : faces.length;
}

/**
 * The faces found in a batch of photos ([{x, faces}]) decided together here (match.js), with what the server keeps of each
 * photo (the faces chosen by hand, the tags taken away), and kept: {[photo id]: faces kept | 'stale' | 'skip'}.
 */
async function keep(batch, bg = true) {
  if (!onDevice()) {
    // Settings › Where faces are recognised: "device and server": each photo sent with its faces undecided, the server decides
    const out = {};
    for (const P of batch) {
      const r = await api('photos.faces.set', { id: P.x.id, v: P.x.v, faces: P.faces }, {}, { bg });
      out[P.x.id] = r.stale ? 'stale' : r.faces ?? P.faces.length;
    }
    return out;
  }
  model = await freshModel(model);
  if (model.seen < RULES) await redoubt(model).catch((e) => console.warn('faces', e)); // the questions of older rules, once
  const prep = await api('photos.faces.prep', undefined, { ids: batch.map((P) => P.x.id).join(',') }, { bg });
  for (const P of batch) Object.assign(P, prep.items?.[P.x.id] || {});
  return storePhotos(batch, matchPhotos(batch, model), model);
}

/**
 * A face marked by hand on a photo (box: [x, y, w, h], 0..1): looked for closely inside the box (and its box made exact);
 * when the search still sees no face there, what the box holds is read as a face as it is. {b, s, d, c} as found faces
 */
export async function readFace(x, box) {
  const m = await load();
  const bmp = await picture(x, true);
  const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height)), W = Math.round(bmp.width * k), H = Math.round(bmp.height * k);
  const v = { src: bmp, k: bmp.width / W, W, H };
  try { return await readIn(m, v, box); } finally { bmp.close?.(); }
}
async function readIn(m, v, box) {
  const { W, H } = v;
  const b = { x: box[0] * W, y: box[1] * H, width: Math.max(8, box[2] * W), height: Math.max(8, box[3] * H) };
  const side = Math.max(b.width, b.height), pad = side * 0.35;
  const x0 = Math.max(0, b.x - pad), y0 = Math.max(0, b.y - pad), x1 = Math.min(W, b.x + b.width + pad), y1 = Math.min(H, b.y + b.height + pad);
  const [sub, kk] = piece(v, x0, y0, x1 - x0, y1 - y0, 400);
  const all = await m.detectAllFaces(sub, new m.SsdMobilenetv1Options({ minConfidence: 0.15, maxResults: 6 })).withFaceLandmarks().withFaceDescriptors();
  let best = null, bestIou = 0;
  for (const f of all) {
    const q = f.detection.box, fb = { x: x0 + q.x / kk, y: y0 + q.y / kk, width: q.width / kk, height: q.height / kk };
    const cx = fb.x + fb.width / 2, cy = fb.y + fb.height / 2;
    if (cx < b.x || cx > b.x + b.width || cy < b.y || cy > b.y + b.height) continue;
    const v = iou(fb, b);
    if (v > bestIou) { bestIou = v; best = { box: fb, score: f.detection.score, d: f.descriptor }; }
  }
  const crop = Object.assign(document.createElement('canvas'), { width: CROP, height: CROP }), g = crop.getContext('2d');
  const fb = best?.box || b, s2 = Math.max(fb.width, fb.height) * 1.2, sx = fb.x + fb.width / 2 - s2 / 2, sy = fb.y + fb.height / 2 - s2 / 2;
  g.fillStyle = '#777'; g.fillRect(0, 0, CROP, CROP);
  g.drawImage(v.src, sx * v.k, sy * v.k, s2 * v.k, s2 * v.k, 0, 0, CROP, CROP);
  let d = best?.d;
  if (!d) {
    // no face seen: the box itself, square, as the recognition reads a face (150 px)
    const sq = Object.assign(document.createElement('canvas'), { width: 150, height: 150 }), q = sq.getContext('2d');
    const s1 = Math.max(b.width, b.height);
    q.fillStyle = '#777'; q.fillRect(0, 0, 150, 150);
    q.drawImage(v.src, (b.x + b.width / 2 - s1 / 2) * v.k, (b.y + b.height / 2 - s1 / 2) * v.k, s1 * v.k, s1 * v.k, 0, 0, 150, 150);
    d = await m.nets.faceRecognitionNet.computeFaceDescriptor(sq);
  }
  return { b: [fb.x / W, fb.y / H, fb.width / W, fb.height / H], s: best ? Math.round(best.score * 1000) / 1000 : 0, d: b64(new Uint8Array(Float32Array.from(d).buffer)), c: crop.toDataURL('image/jpeg', 0.85).split(',')[1] };
}

/**
 * Boxes inside a larger one (a closer look sees part of a face, or the heads of a box that held two): one alone inside it
 * is a piece of that face and goes; two or more apart from each other are the heads, and the box that held them goes
 */
function held(list) {
  const area = (q) => q.width * q.height;
  const inside = (f, g) => { const a = f.detection.box, b = g.detection.box; const ix = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)), iy = Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y)); return ix * iy / area(a) > 0.75 && area(b) > 1.3 * area(a); };
  const gone = new Set();
  for (const g of list) {
    if (gone.has(g)) continue;
    const kids = list.filter((f) => f !== g && !gone.has(f) && inside(f, g));
    if (!kids.length) continue;
    const c = (f) => [f.detection.box.x + f.detection.box.width / 2, f.detection.box.y + f.detection.box.height / 2];
    const apart2 = kids.some((p, i) => kids.slice(i + 1).some((q) => Math.hypot(c(p)[0] - c(q)[0], c(p)[1] - c(q)[1]) > 0.6 * Math.max(p.detection.box.width, q.detection.box.width)));
    if (apart2) gone.add(g); else kids.forEach((f) => gone.add(f));
  }
  return list.filter((f) => !gone.has(f));
}

const iou = (a, b) => {
  const ix = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)), iy = Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
  const i = ix * iy;
  return i / (a.width * a.height + b.width * b.height - i);
};

/**
 * The faces inside the box of one, looked at again closer (the box with a margin, enlarged to at least 480 px): two or
 * more, each clearly smaller than the box and apart from the others, take its place (two heads cheek to cheek found as
 * one face); otherwise null.
 */
async function apart(m, v, b) {
  const side = Math.max(b.width, b.height), pad = side * 0.3;
  const x0 = Math.max(0, b.x - pad), y0 = Math.max(0, b.y - pad), x1 = Math.min(v.W, b.x + b.width + pad), y1 = Math.min(v.H, b.y + b.height + pad);
  const w = x1 - x0, h = y1 - y0;
  if (w < MIN_FACE * 0.6 || h < MIN_FACE * 0.6) return null;
  const [sub, k] = piece(v, x0, y0, w, h, 480);
  const all = await m.detectAllFaces(sub, new m.SsdMobilenetv1Options({ minConfidence: NEAR_MIN, maxResults: 6 })).withFaceLandmarks().withFaceDescriptors();
  const area = b.width * b.height;
  const inside = all.map((f) => {
    const fb = f.detection.box;
    return { detection: { box: { x: x0 + fb.x / k, y: y0 + fb.y / k, width: fb.width / k, height: fb.height / k }, score: f.detection.score }, descriptor: f.descriptor };
  }).filter(({ detection: { box: q } }) => {
    const cx = q.x + q.width / 2, cy = q.y + q.height / 2;
    return cx > b.x && cx < b.x + b.width && cy > b.y && cy < b.y + b.height && q.width * q.height < 0.62 * area && q.width >= MIN_FACE * 0.6;
  });
  if (inside.length < 2 || !inside.some((f) => f.detection.score >= SURE_MIN)) return null;
  // apart from each other: not the same face seen twice
  const [p, q] = inside.map((f) => f.detection.box);
  return Math.hypot(p.x + p.width / 2 - (q.x + q.width / 2), p.y + p.height / 2 - (q.y + q.height / 2)) > 0.6 * Math.max(p.width, q.width) ? inside : null;
}

/** The two faces in a box that holds two side by side (found in its left and right halves), or null */
async function split(m, v, b) {
  const pad = b.height * 0.2, y0 = Math.max(0, b.y - pad), y1 = Math.min(v.H, b.y + b.height + pad);
  const halves = [[b.x - pad, b.x + b.width * 0.6], [b.x + b.width * 0.4, b.x + b.width + pad]];
  const two = [];
  for (let [x0, x1] of halves) {
    x0 = Math.max(0, x0); x1 = Math.min(v.W, x1);
    const w = x1 - x0, h = y1 - y0;
    if (w < MIN_FACE * 0.6 || h < MIN_FACE * 0.6) return null;
    const [sub, k] = piece(v, x0, y0, w, h, 320 * Math.max(w, h) / Math.min(w, h));
    const f = await m.detectSingleFace(sub, new m.SsdMobilenetv1Options({ minConfidence: 0.5 })).withFaceLandmarks().withFaceDescriptor();
    if (!f) return null;
    const fb = f.detection.box;
    two.push({ detection: { box: { x: x0 + fb.x / k, y: y0 + fb.y / k, width: fb.width / k, height: fb.height / k }, score: f.detection.score }, descriptor: f.descriptor });
  }
  // the same face seen from both halves is not two
  const [p, q] = two.map((f) => f.detection.box);
  return Math.abs(p.x + p.width / 2 - (q.x + q.width / 2)) > b.width * 0.3 ? two : null;
}

export async function kickFaces(asked = false) {
  if (!facesOn()) return;
  if (asked) { idleUntil = 0; tried.clear(); }
  if (running) { again = true; return; }
  if (Date.now() < idleUntil) return;
  running = true;
  scanning('faces', true);
  let left = 0, progress = false, unread = 0;
  try {
    do {
      again = false;
      for (;;) {
        if (!facesOn()) return;
        await whenQuiet();
        const r = await api('photos.faces.todo', undefined, { limit: 8 + Math.min(32, tried.size) }, { bg: true });
        left = r.left;
        const items = r.items.filter((x) => !tried.has(x.id + ':' + x.v));
        if (!items.length) break; // nothing new: only photos already tried (the server keeps giving them)
        // the faces of a batch found first, then decided together and kept
        let batch = [], t0 = Date.now();
        const flush = async () => {
          if (!batch.length) return;
          const done = batch;
          batch = [];
          let r = {};
          try { r = await keep(done); } catch (e) { if (e.code === 'network' || e.code === 'rate_limited') throw e; console.warn('faces', e); } // that batch only: the others go on
          for (const P of done) {
            if (typeof r[P.x.id] !== 'number') continue;
            progress = true;
            dispatchEvent(new CustomEvent('savphotos-faces', { detail: { left: --left, found: r[P.x.id] } }));
          }
        };
        for (const x of items) {
          if (!facesOn()) return;
          tried.add(x.id + ':' + x.v);
          await whenQuiet(); // what you look at first: the grid, the pages, the uploads
          let faces = [];
          // its turn among the recognitions (share.js), then the photo
          try { faces = await turn('faces', () => look(x)); unread = 0; } catch (e) {
            if (!fa) throw e; // the models did not load: stop, try another time
            // the photo could not come: not saved (it is looked at again later); three in a row, the server is busy or
            // the network down: a minute's pause
            if (e.code === 'retry') {
              tried.delete(x.id + ':' + x.v);
              if (++unread >= 3) { await flush(); idleUntil = Date.now() + 60 * 1000; throw Object.assign(new Error('unread'), { code: 'network' }); }
              continue;
            }
          }
          if (!batch.length) t0 = Date.now();
          batch.push({ x, faces });
          if (batch.length >= BATCH || Date.now() - t0 > BATCH_MS) await flush();
        }
        await flush();
      }
    } while (again);
  } catch (e) {
    if (e?.code !== 'network') console.warn('faces', e);
  } finally {
    running = false;
    scanning('faces', false);
    if (!progress) idleUntil = Date.now() + 5 * 60 * 1000; // got nowhere: not again for 5 minutes (a click on “Look again” still starts it)
    dispatchEvent(new CustomEvent('savphotos-faces', { detail: { left: Math.max(0, left), done: true } }));
  }
}
