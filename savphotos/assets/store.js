/**
 * The account and the API. SavPhotos speaks to the API of SavDrive (../savdrive/api/): the same account, the same session
 * (the cookie of SavDrive goes with every request, same site), the same files, uploads and space.
 *
 * Every request goes through a pacer: the hosting refuses an address that asks too much in a short time ("429 Too Many
 * Requests", a page of the hosting, not of the app, seen as an attack). So the pace stays low on its own (see MAX, GAP,
 * PER_MINUTE): the API and the uploads go before the small pictures, and only if a 429 still comes it stops everything for a while (the Retry-After of the
 * answer, or 5 s, 10 s, 20 s… up to a minute), then the same request is sent again; the pace slows down and comes back
 * little by little. Whoever waits hears it with the event "savphotos-wait" (detail.until).
 */
import { getLang } from './i18n.js';
import { canDecode, decodeJpeg } from '../../assets/savoffice/decode.js';

export const API = '../savdrive/api/';
export const S = { user: null, csrf: '', config: {}, photos: null };

// ------------------------------------------------------------------ the pacer

// a steady pace, always under what the hosting takes as an attack (it does not say its limit): at most 2 requests at
// once (or as many as the files uploaded together, chosen in Admin › Settings), starting at least 0.35 s apart, and never
// more than 100 in a minute; with more files uploaded together the last two grow with them (setUploading).
const MAX = 2, GAP = 350, PER_MINUTE = 100;
/** With more files uploaded at the same time (Admin › Settings, upParallel of auth.config) as many requests at once: each file keeps one going. */
const maxNow = () => { const n = Math.round(Number(S.config?.upParallel)); return Math.max(MAX, n >= 1 && n <= 10 ? n : 0); };
/**
 * GAP and PER_MINUTE are the pace of MAX uploads (and of everything else). With more files really travelling it grows as
 * much as they are: with a fixed one only one or two requests were ever going on, whatever the number chosen in Admin ›
 * Settings. When the hosting refuses (429) a faster pace, this page stays under what it was asking then, never below PER_MINUTE.
 */
let uploading = 0, learned = Infinity;
const perMinute = () => Math.min(learned, (PER_MINUTE * Math.max(MAX, Math.min(uploading, maxNow() + extra))) / MAX);
const gapNow = () => Math.max(slow, (GAP * PER_MINUTE) / perMinute());
/** One more file travelling (1), or one less (-1). */
export const setUploading = (d) => { uploading = Math.max(0, uploading + d); if (d < 0) pump(); };
const queue = { hi: [], lo: [], bg: [] }, starts = [];
// bg: the work SavPhotos does by itself (faces, animals): one request at a time, only when nothing else waits, so what
// you look at (the API, the small pictures of the grid) always goes first. fg: the requests of those running now
let fg = 0, lastFg = 0;
let slow = 0; // a longer distance between the requests, for a while after a 429
let running = 0, lastStart = 0, pauseUntil = 0, timer = 0, extra = 0;
/** One more request at a time for each upload that went into an extra slot (as many as they are; PER_MINUTE and the pauses still hold) (../../assets/savoffice/slots.js): the file that takes long does not hold one of the MAX. */
export const setExtraRequests = (n) => { extra = Math.max(0, n | 0); pump(); };
/** Milliseconds until the hosting is asked again (0 = no pause). */
export const waitLeft = () => Math.max(0, pauseUntil - Date.now());
function pump() {
  clearTimeout(timer);
  timer = 0;
  while (running < maxNow() + extra && (queue.hi.length || queue.lo.length || (queue.bg.length && running === 0))) {
    const now = Date.now();
    while (starts.length && starts[0] < now - 60000) starts.shift();
    // the next request waits for: a pause asked by the hosting, the distance from the last one, the budget of the minute
    const wait = Math.max(pauseUntil - now, lastStart + gapNow() - now, starts.length >= perMinute() ? starts[starts.length - Math.floor(perMinute())] + 60000 - now : 0);
    if (wait > 0) { timer = setTimeout(pump, wait); return; }
    const go = queue.hi.shift() || queue.lo.shift() || queue.bg.shift();
    running++;
    lastStart = now;
    starts.push(now);
    go();
  }
}
/** fetch, paced. lo: it waits for the API and the uploads (small pictures). A 429 is waited out and sent again. */
export function request(url, opts = {}, { lo = false, bg = false, tries = 10 } = {}) {
  const q = bg ? queue.bg : lo ? queue.lo : queue.hi;
  return new Promise((resolve, reject) => {
    let n = 0;
    const done = () => { running--; if (!bg) { fg--; lastFg = Date.now(); } };
    const go = () => {
      if (!bg) { fg++; lastFg = Date.now(); }
      fetch(url, opts).then((res) => {
        done();
        if (res.status === 429) {
          n++;
          const ra = parseInt(res.headers.get('Retry-After') || '', 10);
          pauseUntil = Math.max(pauseUntil, Date.now() + (Number.isFinite(ra) && ra > 0 ? ra * 1000 : Math.min(60000, 5000 * 2 ** Math.min(n - 1, 4))));
          if (uploading > MAX) learned = Math.max(PER_MINUTE, Math.min(learned, Math.floor(starts.filter((x) => x > Date.now() - 60000).length * 0.8)));
          slow = Math.min(1500, gapNow() * 2);
          dispatchEvent(new CustomEvent('savphotos-wait', { detail: { until: pauseUntil } }));
          if (n >= tries || opts.signal?.aborted) { pump(); reject(Object.assign(new Error('rate_limited'), { code: 'rate_limited' })); return; }
          q.unshift(go);
          pump();
          return;
        }
        if (slow) slow = slow > GAP ? Math.round(slow * 0.85) : 0;
        pump();
        resolve(res);
      }, (err) => { done(); pump(); reject(err); });
    };
    q.push(go);
    pump();
  });
}

/**
 * Resolves when the page is quiet: no request of yours waiting or running, no small picture still to come, for at least
 * ms (the grid shown first). The work SavPhotos does by itself waits for it before each photo.
 */
export function whenQuiet(ms = 2500) {
  return new Promise((ok) => {
    const check = () => {
      const busy = fg > 0 || queue.hi.length || queue.lo.length || [...batches.values()].some((b) => b.list.length) || waitLeft() > 0;
      if (busy) lastFg = Date.now();
      const left = ms - (Date.now() - lastFg);
      if (!busy && left <= 0) ok(); else setTimeout(check, Math.max(300, Math.min(left, 1000)));
    };
    check();
  });
}

/** opt.bg: work SavPhotos does by itself (after everything else, see request) */
export async function api(r, body, query = {}, opt = {}) {
  const q = Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => `&${k}=${encodeURIComponent(v)}`).join('');
  const headers = { 'X-Lang': getLang() };
  if (body) { headers['Content-Type'] = 'application/json'; headers['X-CSRF-Token'] = S.csrf; }
  let res, d;
  try {
    res = await request(`${API}?r=${r}${q}`, { method: body ? 'POST' : 'GET', headers, body: body ? JSON.stringify(body) : undefined, cache: 'no-store', credentials: 'same-origin' }, { bg: !!opt.bg });
  } catch (e) {
    if (e.code) throw e;
    throw Object.assign(new Error('network'), { code: 'network' });
  }
  try { d = await res.json(); } catch { throw Object.assign(new Error('server'), { code: 'server', status: res.status }); }
  if (!res.ok || d.ok === false) throw Object.assign(new Error(d.error), { code: d.error || 'server', status: res.status, data: d });
  if (d.csrf) S.csrf = d.csrf;
  return d;
}

/** The photo itself: to download it, or (inline) to show it. */
export const fileUrl = (id, inline = false) => `${API}?r=file.get&id=${encodeURIComponent(id)}${inline ? '&inline=1' : ''}`;
/** The small picture of a photo (v changes with its content). */
export const thumbUrl = (x) => `${API}?r=photos.thumb&id=${encodeURIComponent(x.id)}&v=${encodeURIComponent(x.v || '')}`;
/** The same for a photo of an album shared with a link. */
export const pubThumbUrl = (tok, x) => `${API}?r=photos.pub.thumb&t=${tok}&id=${encodeURIComponent(x.id)}&v=${encodeURIComponent(x.v || '')}`;
/** A photo or a video in a new tab: SavPhotos there, with it open in the viewer (#/photo/<id>), as a click on it would. */
export const openTab = (id) => window.open('#/photo/' + encodeURIComponent(id), '_blank', 'noopener');
/** A RAW file of a camera, shown by the JPEG it carries inside. */
export const previewUrl = (id) => `${API}?r=photos.preview&id=${encodeURIComponent(id)}`;
export const faceUrl = (id) => `${API}?r=photos.face.crop&id=${id}`;
export const pubFileUrl = (tok, id, inline = false) => `${API}?r=photos.pub.file&t=${tok}&id=${encodeURIComponent(id)}${inline ? '&inline=1' : ''}`;
/**
 * How many uploaded files the page waits for before showing them (a long upload does not redraw for each one): one by
 * one up to 30 files, then 5, 10 or 25 at a time; LIVE_WAIT is the longest wait anyway (and everything shows at the end).
 */
export const liveBatch = (total) => (total <= 30 ? 1 : total <= 100 ? 5 : total <= 500 ? 10 : 25);
export const LIVE_WAIT = 8000;
/** Places of SavDrive. */
export const driveUrl = (hash = '') => '../savdrive/' + hash;

// ------------------------------------------------------------------ small pictures: many in one request, kept in the browser

/**
 * thumbFor(x, pub): the small picture of a photo as an address for an <img> (blob:…). They are asked 40 at a time
 * (photos.thumbs, or photos.pub.thumbs for an album shared with a link), after the API and the uploads, and kept in the
 * browser (Cache Storage, emptied at sign-out): a page seen again asks the hosting nothing. Rejects {code: 404} when
 * there is none.
 */
const THUMBS = 'savphotos-thumbs', memo = new Map(), batches = new Map();
// small pictures known to be missing (the server has none: 404): not asked again for an hour, also after a reload (kept
// in this browser, by photo and version of its content), so a photo without one never makes the page ask the hosting over
// and over (429). "Drawn in a moment" (later) is asked again until it comes: each answer draws at least one, so it ends
const MISSING = 'savphotos-nothumb', HOUR = 3600000;
const missing = (() => { try { const o = JSON.parse(localStorage.getItem(MISSING) || '{}'), now = Date.now(); for (const k in o) if (now - o[k] > HOUR) delete o[k]; return o; } catch { return {}; } })();
const noKey = (id, v) => id + ':' + (v || '');
/** Whether the small picture of x is known to be missing (not asked: shown as a placeholder) */
export const thumbMissing = (x) => !!missing[noKey(x.id, x.v)];
function markMissing(id, v) {
  missing[noKey(id, v)] = Date.now();
  const ks = Object.keys(missing);
  if (ks.length > 3000) delete missing[ks[0]];
  try { localStorage.setItem(MISSING, JSON.stringify(missing)); } catch { /* full: kept for this page only */ }
}
const noThumb = () => Promise.reject(Object.assign(new Error('thumb'), { code: 404 }));
const store = () => (globalThis.caches ? caches.open(THUMBS).catch(() => null) : Promise.resolve(null));
export function thumbFor(x, pub = null) {
  const key = pub ? pubThumbUrl(pub, x) : thumbUrl(x);
  if (memo.has(key)) return memo.get(key);
  if (thumbMissing(x) && (pub || !canRepair(x))) return noThumb();
  const p = (async () => {
    if (thumbMissing(x)) return repairThumb(x, key);
    const c = await store();
    const hit = c && (await c.match(key).catch(() => null));
    if (hit) return URL.createObjectURL(await hit.blob());
    return new Promise((resolve, reject) => ask(pub || '', { id: x.id, v: x.v, key, resolve, reject, x }));
  })();
  memo.set(key, p);
  p.catch(() => memo.delete(key));
  // not too many kept in memory: the oldest ones go (they stay in the cache of the browser)
  if (memo.size > 2000) { const [k, old] = memo.entries().next().value; memo.delete(k); old.then((u) => URL.revokeObjectURL(u), () => {}); }
  return p;
}
/**
 * The small picture of x for the work SavPhotos does by itself (faces, animals), as a Blob (a blob: address cannot be
 * read with fetch: the page allows connections only to its own site): from the browser when kept, otherwise asked alone
 * with the lowest priority (request bg), so the grid never waits for it.
 */
export async function thumbBg(x) {
  const key = thumbUrl(x);
  if (thumbMissing(x)) return canRepair(x) ? repairBlob(x, key) : noThumb();
  const c = await store();
  const hit = c && (await c.match(key).catch(() => null));
  if (hit) return hit.blob();
  const res = await request(key, { credentials: 'same-origin' }, { bg: true });
  if (res.status === 404) { if (canRepair(x)) return repairBlob(x, key); markMissing(x.id, x.v); return noThumb(); }
  if (!res.ok || !(res.headers.get('content-type') || '').startsWith('image/')) throw Object.assign(new Error('thumb'), { code: res.status });
  const blob = await res.blob();
  c?.put(key, new Response(blob.slice(), { headers: { 'Content-Type': 'image/jpeg' } })).catch(() => {});
  return blob;
}
/**
 * The small picture of a HEIC or TIFF the server could not make (it cannot read them): the photo is read here, with the
 * lowest priority and one at a time when the page is quiet, decoded (../../assets/savoffice/decode.js) and its small picture sent
 * to the server, so it is made once for every browser. The address of the picture, or a rejection.
 */
const repairs = new Map();
let repairChain = Promise.resolve();
const canRepair = (x) => !!x && !x.video && canDecode(x.mime, x.name);
export const repairThumb = (x, key = thumbUrl(x)) => repairBlob(x, key).then((b) => URL.createObjectURL(b));
function repairBlob(x, key = thumbUrl(x)) {
  if (repairs.has(x.id)) return repairs.get(x.id);
  const p = (repairChain = repairChain.catch(() => {}).then(async () => {
    await whenQuiet(800);
    const res = await request(fileUrl(x.id, true), { credentials: 'same-origin' }, { bg: true });
    if (!res.ok) throw Object.assign(new Error('thumb'), { code: res.status });
    const blob = await decodeJpeg(await res.blob(), x.mime, x.name, 480, 0.8);
    await sendThumb(x.id, blob).catch(() => {}); // kept by the server for the next time (and the other browsers)
    for (const k in missing) if (k.startsWith(x.id + ':')) delete missing[k];
    (await store())?.put(key, new Response(blob.slice(), { headers: { 'Content-Type': 'image/jpeg' } })).catch(() => {});
    return blob;
  }));
  repairs.set(x.id, p);
  p.catch(() => repairs.delete(x.id));
  return p;
}
function ask(pub, w) {
  let b = batches.get(pub);
  if (!b) { b = { list: [], timer: 0 }; batches.set(pub, b); }
  b.list.push(w);
  if (b.list.length >= 40) flush(pub); else if (!b.timer) b.timer = setTimeout(() => flush(pub), 60);
}
async function flush(pub) {
  const b = batches.get(pub);
  if (!b) return;
  clearTimeout(b.timer);
  b.timer = 0;
  const part = b.list.splice(0, 40);
  if (b.list.length) b.timer = setTimeout(() => flush(pub), 0);
  if (!part.length) return;
  try {
    const ids = [...new Set(part.map((x) => x.id))].join(',');
    const res = await request(pub ? `${API}?r=photos.pub.thumbs&t=${pub}&ids=${ids}` : `${API}?r=photos.thumbs&ids=${ids}`, { credentials: 'same-origin', cache: 'no-store' }, { lo: true });
    const d = await res.json();
    if (!res.ok || !d.ok) throw new Error('thumbs');
    const c = await store();
    for (const w of part) {
      // the server draws it in a moment (it draws for 3 s in each answer, at least one): asked again until it comes
      if ((d.later || []).includes(w.id)) { setTimeout(() => ask(pub, w), 1500); continue; }
      const b64 = d.thumbs?.[w.id];
      // none: a HEIC of this account gets it now, made here from the photo (repairThumb); anything else is missing
      if (!b64) {
        if (!pub && canRepair(w.x)) { repairThumb(w.x, w.key).then(w.resolve, () => { markMissing(w.id, w.v); w.reject(Object.assign(new Error('thumb'), { code: 404 })); }); continue; }
        markMissing(w.id, w.v); w.reject(Object.assign(new Error('thumb'), { code: 404 })); continue;
      }
      const bin = atob(b64), bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const blob = new Blob([bytes], { type: 'image/jpeg' });
      c?.put(w.key, new Response(blob, { headers: { 'Content-Type': 'image/jpeg' } })).catch(() => {});
      w.resolve(URL.createObjectURL(blob));
    }
  } catch (e) { for (const w of part) w.reject(e); }
}
/** At sign-out: the small pictures kept in this browser go. */
export const forgetThumbs = () => { memo.clear(); for (const k in missing) delete missing[k]; try { localStorage.removeItem(MISSING); } catch { /* */ } return globalThis.caches ? caches.delete(THUMBS).catch(() => {}) : Promise.resolve(); };

/**
 * A whole photo in one request (photos.upload): the file, its data and its small picture. For files up to oneShot bytes
 * (photos.me); bigger ones travel in pieces (upload). Returns {item, used, quota}.
 */
export async function uploadOne(file, folder, meta = {}, thumb = null, signal = null) {
  const f = new FormData();
  f.append('file', file, file.name);
  f.append('folder', folder || '');
  f.append('name', file.name);
  f.append('mime', file.type || '');
  if (file.lastModified) f.append('modified', String(file.lastModified)); // the date of the file on the device stays with it
  for (const [k, v] of Object.entries(meta)) if (v !== null && v !== undefined && v !== '') f.append(k, String(v));
  if (thumb) f.append('thumb', thumb, 'thumb.jpg');
  let res, d;
  try { res = await request(`${API}?r=photos.upload`, { method: 'POST', headers: { 'X-CSRF-Token': S.csrf, 'X-Lang': getLang() }, body: f, signal: signal || undefined, cache: 'no-store', credentials: 'same-origin' }); } catch (e) {
    if (signal?.aborted) throw Object.assign(new Error('aborted'), { code: 'aborted', silent: true });
    if (e.code) throw e;
    throw Object.assign(new Error('network'), { code: 'network' });
  }
  try { d = await res.json(); } catch { throw Object.assign(new Error('server'), { code: res.status === 413 ? 'too_big' : 'server', status: res.status }); }
  if (!res.ok || d.ok === false) throw Object.assign(new Error(d.error), { code: d.error || 'server', status: res.status, data: d });
  return d;
}

/**
 * Sends one file into a folder of SavDrive, in pieces (uploads of SavDrive: any size fits under the limits of PHP).
 * Returns the answer of the last piece ({item, used, quota}). A name already there keeps both.
 */
export async function upload(file, folder, { onProgress, signal, replace = null, version = true, base = null } = {}) {
  // replace: the id of a file whose content this becomes (an edited photo saved over the original): what it had stays as
  // a version (version 'new': chosen by the person, ../../savdrive/lib/versions.php), unless the person chose not to
  // keep it (version false: 'none', deleted)
  const start = await api('upload.start', { name: file.name, size: file.size, mime: file.type || '', folder, conflict: 'rename', modified: file.lastModified || null, ...(replace ? { replace, version: version === false ? 'none' : 'new', ...(base ? { base } : {}) } : {}) }); // base: 409 changed when the file changed since the editor read it
  if (start.done) return start;
  const id = start.upload, size = start.chunk || 4194304;
  let offset = 0, tries = 0;
  const cancel = () => api('upload.cancel', { id }).catch(() => {});
  try {
    while (offset < file.size) {
      if (signal?.aborted) throw Object.assign(new Error('aborted'), { code: 'aborted', silent: true });
      const piece = file.slice(offset, Math.min(file.size, offset + size));
      let res, d;
      try {
        res = await request(`${API}?r=upload.chunk&id=${id}&offset=${offset}`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'X-CSRF-Token': S.csrf, 'X-Lang': getLang() }, body: piece, signal, cache: 'no-store', credentials: 'same-origin' });
        d = await res.json();
      } catch (e) {
        if (signal?.aborted) throw Object.assign(new Error('aborted'), { code: 'aborted', silent: true });
        if (e.code === 'rate_limited') throw e;
        // a moment without connection (a phone between two networks): the same piece again, a few times
        if (++tries > 8) throw Object.assign(new Error('network'), { code: 'network' });
        await new Promise((r) => setTimeout(r, 1500 * tries));
        continue;
      }
      if (d.error === 'offset') { offset = d.received; continue; }
      if (!res.ok || d.ok === false) throw Object.assign(new Error(d.error), { code: d.error || 'server', status: res.status, data: d });
      tries = 0;
      if (d.done) { onProgress?.(file.size); return d; }
      offset = d.received;
      onProgress?.(offset);
    }
    throw Object.assign(new Error('server'), { code: 'server' });
  } catch (e) {
    cancel();
    throw e;
  }
}

/** The small picture made in the browser, sent to SavDrive (a video opened in the viewer without one). */
export async function sendThumb(id, blob) {
  const res = await request(`${API}?r=photos.thumbset&id=${encodeURIComponent(id)}`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'X-CSRF-Token': S.csrf }, body: blob, cache: 'no-store', credentials: 'same-origin' });
  if (!res.ok) throw Object.assign(new Error('bad_thumb'), { code: 'bad_thumb' });
  for (const k in missing) if (k.startsWith(id + ':')) delete missing[k]; // it has one now
  try { localStorage.setItem(MISSING, JSON.stringify(missing)); } catch { /* */ }
}

/** A Blob as base64 (the small picture travels inside photos.added: one request less for each photo). */
export const toBase64 = (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = no; r.readAsDataURL(blob); });
