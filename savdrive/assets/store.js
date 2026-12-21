/**
 * The account and the API; uploads travel in pieces (4 MB), so files of any size fit under the limits of PHP.
 *
 * Every request goes through a pacer: the hosting refuses an address that asks too much in a short time ("429 Too Many
 * Requests", a page of the hosting, seen as an attack). So the pace stays low on its own (see MAX, GAP, PER_MINUTE); the API
 * and the uploads go before the previews of the cards; only if a 429 still comes it stops everything for a while (Retry-After, or 5 s, 10 s, 20 s… up to a minute) and the
 * same request is sent again, with a slower pace that comes back little by little.
 */
import { getLang } from './i18n.js';

export const S = { user: null, csrf: '', config: {} };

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
const queue = { top: [], hi: [], lo: [] }, starts = [];
let slow = 0; // a longer distance between the requests, for a while after a 429
let running = 0, lastStart = 0, pauseUntil = 0, timer = 0, extra = 0;
/** One more request at a time for each upload that went into an extra slot (as many as they are; PER_MINUTE and the pauses still hold) (../../assets/savoffice/slots.js): the file that takes long does not hold one of the MAX. */
export const setExtraRequests = (n) => { extra = Math.max(0, n | 0); pump(); };
function pump() {
  clearTimeout(timer);
  timer = 0;
  while (running < maxNow() + extra && (queue.top.length || queue.hi.length || queue.lo.length)) {
    const now = Date.now();
    while (starts.length && starts[0] < now - 60000) starts.shift();
    // the next request waits for: a pause asked by the hosting, the distance from the last one, the budget of the minute
    const wait = Math.max(pauseUntil - now, lastStart + gapNow() - now, starts.length >= perMinute() ? starts[starts.length - Math.floor(perMinute())] + 60000 - now : 0);
    if (wait > 0) { timer = setTimeout(pump, wait); return; }
    const go = queue.top.shift() || queue.hi.shift() || queue.lo.shift();
    running++;
    lastStart = now;
    starts.push(now);
    go();
  }
}
/**
 * fetch, paced. lo: after the API and the uploads (previews). top: before the pieces of the files already travelling (what
 * a new upload asks before its files start: what is already there, its folders), so it is not left waiting behind them.
 * A 429 is waited out and sent again.
 */
export function request(url, opts = {}, { lo = false, top = false, tries = 10 } = {}) {
  const lane = top ? queue.top : lo ? queue.lo : queue.hi;
  return new Promise((resolve, reject) => {
    let n = 0;
    const go = () => {
      fetch(url, opts).then((res) => {
        running--;
        if (res.status === 429) {
          n++;
          const ra = parseInt(res.headers.get('Retry-After') || '', 10);
          pauseUntil = Math.max(pauseUntil, Date.now() + (Number.isFinite(ra) && ra > 0 ? ra * 1000 : Math.min(60000, 5000 * 2 ** Math.min(n - 1, 4))));
          if (uploading > MAX) learned = Math.max(PER_MINUTE, Math.min(learned, Math.floor(starts.filter((x) => x > Date.now() - 60000).length * 0.8)));
          slow = Math.min(1500, gapNow() * 2);
          if (n >= tries || opts.signal?.aborted) { pump(); reject(Object.assign(new Error('rate_limited'), { code: 'rate_limited' })); return; }
          lane.unshift(go);
          pump();
          return;
        }
        if (slow) slow = slow > GAP ? Math.round(slow * 0.85) : 0;
        pump();
        resolve(res);
      }, (err) => { running--; pump(); reject(err); });
    };
    lane.push(go);
    pump();
  });
}

/**
 * The small picture of a card, asked when it comes near the screen and through the pacer (a folder of hundreds of photos
 * never asks for all of them at once). onfail: no picture (it is not there, or the hosting kept refusing).
 */
const seen = typeof IntersectionObserver === 'function' ? new IntersectionObserver((list) => { for (const e of list) if (e.isIntersecting) { seen.unobserve(e.target); e.target._load(); } }, { rootMargin: '400px 0px' }) : null;
export function lazyImg(img, url, onfail) {
  img._load = async () => {
    // the shape of the picture (sav-skeleton) until it is there, as in SavPhotos
    const spin = document.createElement('sav-skeleton');
    spin.className = 'tload';
    spin.setAttribute('shape', 'rect');
    spin.setAttribute('aria-hidden', 'true');
    img.after(spin);
    try {
      // url: an address, or a function that gives the picture (thumbFor: many asked in one request)
      const shared = typeof url === 'function';
      let u;
      if (shared) u = await url();
      else {
        const r = await request(url, { credentials: 'same-origin' }, { lo: true });
        if (!r.ok) throw new Error('thumb');
        u = URL.createObjectURL(await r.blob());
      }
      img.addEventListener('load', () => { spin.remove(); if (!shared) setTimeout(() => URL.revokeObjectURL(u), 1000); }, { once: true });
      img.addEventListener('error', () => { spin.remove(); if (shared) onfail?.(img); }, { once: true });
      img.src = u;
    } catch { spin.remove(); onfail?.(img); }
  };
  if (seen) seen.observe(img); else img._load();
  return img;
}

/**
 * thumbFor(id, v): the small picture of an image file as an address for an <img> (blob:…). The cards that come near the
 * screen ask theirs together, 40 in one request (file.thumbs), after the API and the uploads, and they are kept in the
 * browser (Cache Storage, emptied at sign-out): a folder seen again asks the hosting nothing. Rejects when there is none.
 */
const THUMBS = 'thumbs-savdrive', memo = new Map(), wanted = [];
let thumbTimer = 0;
const thumbStore = () => (globalThis.caches ? caches.open(THUMBS).catch(() => null) : Promise.resolve(null));
export function thumbFor(id, v = '') {
  const key = new URL(thumbUrl(id, v), location.href).href;
  if (memo.has(key)) return memo.get(key);
  const p = (async () => {
    const c = await thumbStore();
    const hit = c && (await c.match(key).catch(() => null));
    if (hit) return URL.createObjectURL(await hit.blob());
    return new Promise((resolve, reject) => wantThumb({ id, key, resolve, reject }));
  })();
  memo.set(key, p);
  p.catch(() => memo.delete(key));
  if (memo.size > 2000) { const [k, old] = memo.entries().next().value; memo.delete(k); old.then((u) => URL.revokeObjectURL(u), () => {}); }
  return p;
}
function wantThumb(w) {
  wanted.push(w);
  if (wanted.length >= 40) sendThumbs(); else if (!thumbTimer) thumbTimer = setTimeout(sendThumbs, 60);
}
async function sendThumbs() {
  clearTimeout(thumbTimer);
  thumbTimer = 0;
  const part = wanted.splice(0, 40);
  if (wanted.length) thumbTimer = setTimeout(sendThumbs, 0);
  if (!part.length) return;
  try {
    const ids = [...new Set(part.map((w) => w.id))].map(encodeURIComponent).join(',');
    const res = await request(`api/?r=file.thumbs&ids=${ids}`, { credentials: 'same-origin', cache: 'no-store' }, { lo: true });
    const d = await res.json();
    if (!res.ok || !d.ok) throw new Error('thumbs');
    const c = await thumbStore();
    for (const w of part) {
      if ((d.later || []).includes(w.id)) { setTimeout(() => wantThumb(w), 1500); continue; } // the server draws it in a moment (at least one in each answer)
      const b64 = d.thumbs?.[w.id];
      if (!b64) { w.reject(Object.assign(new Error('thumb'), { code: 404 })); continue; }
      const blob = jpegOf(b64);
      c?.put(w.key, new Response(blob, { headers: { 'Content-Type': 'image/jpeg' } })).catch(() => {});
      w.resolve(URL.createObjectURL(blob));
    }
  } catch (e) { for (const w of part) w.reject(e); }
}
const jpegOf = (b64) => { const bin = atob(b64), bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i); return new Blob([bytes], { type: 'image/jpeg' }); };

/**
 * pubThumbFor(tok, id): the small picture of an image inside a folder shared with a link (pub.thumbs), as an address for
 * an <img>. Asked together like thumbFor (40 in one request, after the API), but not kept in the browser: the link can
 * be turned off at any moment.
 */
const pubWanted = new Map();
let pubTimer = 0;
export function pubThumbFor(tok, id) {
  return new Promise((resolve, reject) => wantPub(tok, { id, resolve, reject }));
}
function wantPub(tok, w) {
  if (!pubWanted.has(tok)) pubWanted.set(tok, []);
  const list = pubWanted.get(tok);
  list.push(w);
  if (list.length >= 40) sendPubThumbs(); else if (!pubTimer) pubTimer = setTimeout(sendPubThumbs, 60);
}
async function sendPubThumbs() {
  clearTimeout(pubTimer);
  pubTimer = 0;
  const [tok, list] = pubWanted.entries().next().value || [];
  if (!tok) return;
  const part = list.splice(0, 40);
  if (!list.length) pubWanted.delete(tok);
  if (pubWanted.size) pubTimer = setTimeout(sendPubThumbs, 0);
  try {
    const ids = [...new Set(part.map((w) => w.id))].map(encodeURIComponent).join(',');
    const res = await request(`api/?r=pub.thumbs&t=${encodeURIComponent(tok)}&ids=${ids}`, { credentials: 'same-origin', cache: 'no-store' }, { lo: true });
    const d = await res.json();
    if (!res.ok || !d.ok) throw new Error('thumbs');
    for (const w of part) {
      if ((d.later || []).includes(w.id)) { setTimeout(() => wantPub(tok, w), 1500); continue; }
      const b64 = d.thumbs?.[w.id];
      if (b64) w.resolve(URL.createObjectURL(jpegOf(b64))); else w.reject(Object.assign(new Error('thumb'), { code: 404 }));
    }
  } catch (e) { for (const w of part) w.reject(e); }
}

/** At sign-out: the small pictures kept in this browser go. */
export const forgetThumbs = () => { memo.clear(); return globalThis.caches ? caches.delete(THUMBS).catch(() => {}) : Promise.resolve(); };

// what this tab changes (a write that worked), told to the other tabs of SavDrive: Recent there draws itself again
const tabs = 'BroadcastChannel' in self ? new BroadcastChannel('savdrive-changes') : null;
/** fn(route) at each change made in another tab of SavDrive; returns how to stop listening. */
export const onOtherTab = (fn) => { if (!tabs) return () => {}; const l = (e) => fn(e.data); tabs.addEventListener('message', l); return () => tabs.removeEventListener('message', l); };

/** pace: { top } to go before the pieces of the files travelling (see request). */
export async function api(r, body, query = {}, pace = {}) {
  const q = Object.entries(query).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => `&${k}=${encodeURIComponent(v)}`).join('');
  const headers = { 'X-Lang': getLang() };
  if (body) { headers['Content-Type'] = 'application/json'; headers['X-CSRF-Token'] = S.csrf; }
  let res, d;
  try {
    res = await request(`api/?r=${r}${q}`, { method: body ? 'POST' : 'GET', headers, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' }, { top: !!pace.top });
  } catch (e) {
    if (e.code) throw e;
    throw Object.assign(new Error('network'), { code: 'network' });
  }
  try { d = await res.json(); } catch { throw Object.assign(new Error('server'), { code: 'server' }); }
  // two-step verification: its window (../../identity/twostep.js), then the answer of the sign-in as usual
  if (d.error === 'second_step' && window.Identity?.second) d = await window.Identity.second(d);
  if (!res.ok || (d.ok === false && d.error !== 'needs_signup')) throw Object.assign(new Error(d.error), { code: d.error || 'server', status: res.status, data: d });
  if (d.csrf) S.csrf = d.csrf;
  if (body && !/^(auth|prefs|account)\./.test(r)) try { tabs?.postMessage(r); } catch { /* closed */ }
  return d;
}

/**
 * api, sent again when the connection drops a moment (a 'network' error: nothing came back), as the pieces of the files
 * are: a few times, waiting a little longer each time. Only for what can be sent twice without harm (asking, or a request
 * the server answers once per key: folder.batch).
 */
export async function apiAgain(r, body, query = {}, pace = {}, tries = 6) {
  for (let n = 1; ; n++) {
    try { return await api(r, body, query, pace); } catch (e) {
      if (e.code !== 'network' || n >= tries) throw e;
      await new Promise((ok) => setTimeout(ok, 1000 * n));
    }
  }
}

/** The address of an earlier version of a file (api file.versions): to download it, to show it (inline), or its small picture. */
export const versionUrl = (id, v, inline = false, thumb = false) => `api/?r=file.version&id=${encodeURIComponent(id)}&v=${encodeURIComponent(v)}${inline ? '&inline=1' : ''}${thumb ? '&thumb=1' : ''}`;

/** The address of a file of the account: to download it, or (inline) to show it in the page. */
export const fileUrl = (id, inline = false) => `api/?r=file.get&id=${encodeURIComponent(id)}${inline ? '&inline=1' : ''}`;
/** The small picture of an image (made by the server the first time). */
/** The cover of a video (a frame as a JPEG, ../../assets/savoffice/cover.js), kept by the server as its small picture. */
export async function sendCover(id, blob) {
  const res = await request(`api/?r=file.cover&id=${encodeURIComponent(id)}`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'X-CSRF-Token': S.csrf }, body: blob, credentials: 'same-origin' }, { lo: true });
  if (!res.ok) throw Object.assign(new Error('bad_thumb'), { code: 'bad_thumb' });
}
/**
 * The small picture of a HEIC or TIFF the server could not make (it cannot read them): the file is read and decoded here
 * (../../assets/savoffice/decode.js), one at a time; sent to the server when this account can change the file, so it is made
 * once for every browser. An address for an <img>.
 */
const heicMade = new Map();
let heicChain = Promise.resolve();
export function heicThumb(x, send = false) {
  if (heicMade.has(x.id)) return heicMade.get(x.id);
  const p = (heicChain = heicChain.catch(() => {}).then(async () => {
    const res = await request(fileUrl(x.id, true), { credentials: 'same-origin' }, { lo: true });
    if (!res.ok) throw Object.assign(new Error('thumb'), { code: res.status });
    const { decodeJpeg } = await import('../../assets/savoffice/decode.js');
    const blob = await decodeJpeg(await res.blob(), x.mime, x.name, 480, 0.8);
    if (send) await sendCover(x.id, blob).catch(() => {});
    (await thumbStore())?.put(new URL(thumbUrl(x.id, x.updated), location.href).href, new Response(blob.slice(), { headers: { 'Content-Type': 'image/jpeg' } })).catch(() => {});
    return URL.createObjectURL(blob);
  }));
  heicMade.set(x.id, p);
  p.catch(() => heicMade.delete(x.id));
  return p;
}
export const thumbUrl = (id, v = '') => `api/?r=file.thumb&id=${encodeURIComponent(id)}${v ? '&v=' + encodeURIComponent(v) : ''}`;
/** A file shared with a link, or (id) a file inside a folder shared with a link; pubZip: that folder, or one inside it, as a ZIP. */
export const pubUrl = (tok, inline = false, id = '') => `api/?r=pub.get&t=${encodeURIComponent(tok)}${id ? '&id=' + encodeURIComponent(id) : ''}${inline ? '&inline=1' : ''}`;
export const pubZip = (tok, id = '') => `api/?r=pub.zip&t=${encodeURIComponent(tok)}${id ? '&in=' + encodeURIComponent(id) : ''}`;

/**
 * Sends one file. onProgress(bytes sent). signal: an AbortSignal (the upload is cancelled on the server too).
 * Returns {item, used, quota}.
 */
/**
 * Whether the content of a file of the device can be read: a folder copied in the Finder, or a file moved or deleted after
 * it was chosen, cannot (sending it would fail as if there were no connection).
 */
export async function readable(file) {
  if (!file?.size) return true;
  try { await file.slice(0, 1).arrayBuffer(); return true; } catch { return false; }
}
const unreadable = () => Object.assign(new Error('unreadable'), { code: 'unreadable' });

export async function upload(file, folder, { onProgress, signal, name, replace, version, conflict, temp, base } = {}) {
  // base: the revision of the file it replaces as the editor read it (upload.start: 409 changed when it changed meanwhile)
  // replace: the id of the file it becomes the new content of (version false: what it had is not kept as a version); conflict: 'rename' keeps both when the name is taken
  // (otherwise a name already there answers name_taken, with the id of that file in e.data.existing); temp: the id of a
  // temporary link waiting for its files (assets/temp.js): the file becomes part of the link, not of the drive
  if (!(await readable(file))) throw unreadable(); // before anything is asked of the server
  // a start sent twice (the answer of the first one lost) only leaves an empty upload behind, forgotten after a day
  const start = await apiAgain('upload.start', { name: name || file.name, size: file.size, mime: file.type, folder: folder || null, replace: replace || null, version: replace ? (version === false ? 'none' : 'new') : null, conflict: conflict || null, temp: temp || null, modified: file.lastModified || null, ...(replace && base ? { base } : {}) }); // the date of the file on the device stays with it
  if (start.done) return start;
  const id = start.upload, size = start.chunk || S.config.chunk || 4194304;
  let offset = 0, tries = 0;
  const cancel = () => api('upload.cancel', { id }).catch(() => {});
  try {
    while (offset < file.size) {
      if (signal?.aborted) throw Object.assign(new Error('aborted'), { code: 'aborted', silent: true });
      const piece = file.slice(offset, Math.min(file.size, offset + size));
      let res, d;
      try {
        res = await request(`api/?r=upload.chunk&id=${id}&offset=${offset}`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'X-CSRF-Token': S.csrf, 'X-Lang': getLang() }, body: piece, signal, cache: 'no-store' });
        d = await res.json();
      } catch (e) {
        if (signal?.aborted) throw Object.assign(new Error('aborted'), { code: 'aborted', silent: true });
        if (e.code === 'rate_limited') throw e;
        if (!(await readable(piece))) throw unreadable(); // the file went away from the device: no connection would help
        // a moment without connection: the same piece again, a few times
        if (++tries > 5) throw Object.assign(new Error('network'), { code: 'network' });
        await new Promise((r) => setTimeout(r, 1000 * tries));
        continue;
      }
      if (d.error === 'offset') { offset = d.received; continue; } // the server already has more (or less) than we thought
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
