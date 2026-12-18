/**
 * The Vault, without its screens: the keys, the names and the files encrypted and decrypted in this browser (Web Crypto),
 * and the routes of the server (lib/vault.php) that keep only what they cannot read. Shared by the Vault of SavDrive
 * (vault.js) and the Vault albums of SavPhotos (../../savphotos/assets/vault.js): the same Vault, the same PIN. Each page
 * opens it on its own (the keys live only in the memory of that page) and tells it how to reach the server (vaultSetup).
 *
 * "Remember for 30 minutes" (remember, recall, lockNow) holds in every app that uses the Vault, and after a reload: the PIN is
 * never kept, and the master key only encrypted, with its two halves apart (see below).
 *
 * How it is made (keys, pieces, names) is told at the top of vault.js. While it is open, previews of pictures are made here
 * from the files decrypted (thumbOf): kept only in the memory of the page, never sent anywhere, gone when it locks.
 */
import { canDecode, decodePicture } from '../../assets/savoffice/decode.js';

/** How this page reaches the server and speaks to the person (set by the page before anything else). */
const C = {
  base: 'api/', request: (url, opts) => fetch(url, opts), csrf: () => '', lang: () => 'en', chunk: () => 4194304,
  autoMin: () => 10, onAutoLock: () => {}, unreadable: () => '—', cancelUpload: () => {},
};
export const vaultSetup = (o) => Object.assign(C, o);

// ------------------------------------------------------------------ crypto

export const subtle = globalThis.crypto?.subtle;
const te = new TextEncoder(), td = new TextDecoder();
export const ITERATIONS = 600000;
const AAD_MK = te.encode('savdrive-vault-master-v1');
export const rand = (n) => crypto.getRandomValues(new Uint8Array(n));
const cat = (...a) => { const out = new Uint8Array(a.reduce((n, x) => n + x.byteLength, 0)); let o = 0; for (const x of a) { out.set(new Uint8Array(x.buffer || x, x.byteOffset || 0, x.byteLength), o); o += x.byteLength; } return out; };
export const b64 = (buf) => { const u = new Uint8Array(buf.buffer || buf, buf.byteOffset || 0, buf.byteLength); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
export const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const hex = (buf) => [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, '0')).join('');
const gcm = (iv, aad) => (aad ? { name: 'AES-GCM', iv, additionalData: aad } : { name: 'AES-GCM', iv });

// the recovery password: 20 bytes as 32 letters and digits (Crockford's base 32), in groups of four
const B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export function toB32(bytes) {
  let bits = 0, v = 0, out = '';
  for (const x of bytes) { v = (v << 8) | x; bits += 8; while (bits >= 5) { out += B32[(v >>> (bits - 5)) & 31]; bits -= 5; } }
  return out.match(/.{1,4}/g).join('-');
}
export function fromB32(s) {
  const clean = s.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  if (!/^[0-9A-HJKMNP-TV-Z]{32}$/.test(clean)) return null;
  const out = [];
  let bits = 0, v = 0;
  for (const c of clean) { v = (v << 5) | B32.indexOf(c); bits += 5; if (bits >= 8) { out.push((v >>> (bits - 8)) & 255); bits -= 8; } }
  return new Uint8Array(out);
}

export async function passKey(pass, salt, iterations) {
  const base = await subtle.importKey('raw', te.encode(pass.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
/** The key of the recovery password (160 random bits: no salt or slow derivation is needed, and it stays valid when the PIN changes). */
export async function recoveryKey(raw) {
  const base = await subtle.importKey('raw', raw, 'HKDF', false, ['deriveKey']);
  return subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: te.encode('savdrive-vault-recovery-v1') }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export const wrap = async (kek, mk) => { const iv = rand(12); return b64(cat(iv, await subtle.encrypt(gcm(iv, AAD_MK), kek, mk))); };
export const unwrap = async (kek, s) => { const u = unb64(s); return new Uint8Array(await subtle.decrypt(gcm(u.subarray(0, 12), AAD_MK), kek, u.subarray(12))); };

/** The keys of an open Vault, from the master key (whose bytes are wiped right after). */
export async function keysOf(mk) {
  const base = await subtle.importKey('raw', mk, 'HKDF', false, ['deriveKey', 'deriveBits']);
  const salt = new Uint8Array(32);
  const meta = await subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt, info: te.encode('savdrive-vault-names-v1') }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const proof = hex(await subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info: te.encode('savdrive-vault-proof-v1') }, base, 256));
  return { meta, proof };
}
/** The master key from the PIN (null when it is not the right one). */
export async function masterFrom(st, pass) {
  let mk;
  try { mk = await unwrap(await passKey(pass, unb64(st.key.salt), st.key.iterations), st.key.wrapPass); } catch { return null; }
  // SavOffice for Mac: the PIN was right, so Touch ID (when it is on for this key) gets other 30 days (desktop/src/touchid.js)
  try { globalThis.SavOfficeDesktop?.touchId?.renew?.(b64(mk))?.catch?.(() => {}); } catch { /* not there */ }
  return mk;
}
export async function masterFromRecovery(st, code) {
  const raw = fromB32(code);
  if (!raw || !st.key.wrapRecovery) return null;
  try { return await unwrap(await recoveryKey(raw), st.key.wrapRecovery); } catch { return null; } finally { raw.fill(0); }
}

/** A new recovery password ({code}: shown once), and the master key wrapped with it. */
export const newRecovery = async (mk) => { const raw = rand(20), code = toB32(raw), w = await wrap(await recoveryKey(raw), mk); raw.fill(0); return { code, wrap: w }; };
/** What the server keeps of a new PIN: the master key wrapped with it (new salt). */
export const pinWrap = async (pin, digits, mk) => { const salt = rand(16); return { digits, iterations: ITERATIONS, salt: b64(salt), wrapPass: await wrap(await passKey(pin, salt, ITERATIONS), mk) }; };
/** The Vault of the account, made here for the first time: {mk (whoever gets it wipes it), code: its recovery password}. */
export async function makeVault(pin, digits) {
  const mk = rand(32);
  try {
    const w = await pinWrap(pin, digits, mk), r = await newRecovery(mk);
    await vapi('vault.setup', { kdf: 'pbkdf2-sha256', ...w, wrapRecovery: r.wrap, proof: (await keysOf(mk)).proof });
    return { mk, code: r.code };
  } catch (e) { mk.fill(0); throw e; }
}

/** A name (and the rest of what describes a file) encrypted with the key of the names, padded so its length tells little. */
export async function seal(obj) {
  let json = JSON.stringify(obj);
  json += ' '.repeat((32 - (te.encode(json).length % 32)) % 32);
  const iv = rand(12);
  return b64(cat(iv, await subtle.encrypt(gcm(iv), V.K.meta, te.encode(json))));
}
export async function unseal(s) {
  const u = unb64(s);
  return JSON.parse(td.decode(await subtle.decrypt(gcm(u.subarray(0, 12)), V.K.meta, u.subarray(12))));
}
/** The nonce of a piece: its number, and 1 at the end on the last one. */
const nonce = (i, last) => { const n = new Uint8Array(12); new DataView(n.buffer).setUint32(7, i); n[11] = last ? 1 : 0; return n; };
const fileKey = (raw, use) => subtle.importKey('raw', raw, 'AES-GCM', false, [use]);


// ------------------------------------------------------------------ the open Vault (only in memory)

/** The open Vault: K (its keys, null when locked), rememberUntil (open until then, 0: not remembered), busy (transfers). */
export const V = { K: null, rememberUntil: 0, busy: 0 };
let lockTimer = 0;
export const nodes = new Map(); // id -> {id, kind, parent, name, mime, size (in clear), csize (on disk), seg, key, created, updated}
export const onLock = new Set();
/** Closes the Vault in this page: the keys, the names and the previews go from memory (remembered, it opens again by itself). */
export function lock() {
  V.K = null;
  V.rememberUntil = 0;
  nodes.clear();
  clearTimeout(lockTimer);
  for (const u of thumbs.values()) if (typeof u === 'string') URL.revokeObjectURL(u);
  thumbs.clear();
  for (const f of [...onLock]) f();
}
/**
 * Remembered: open until the 30 minutes are over. Otherwise it closes when the person leaves the Vault, or after some
 * minutes without anything done in the page (a transfer still going on keeps it open).
 */
export function touch() {
  if (!V.K) return;
  clearTimeout(lockTimer);
  const wait = V.rememberUntil ? V.rememberUntil - Date.now() : C.autoMin() * 60000;
  lockTimer = setTimeout(() => { if (V.busy && !V.rememberUntil) touch(); else { lock(); C.onAutoLock(); } }, Math.max(0, wait));
}
for (const ev of ['pointerdown', 'keydown', 'wheel', 'touchstart']) addEventListener(ev, touch, { capture: true, passive: true });
// the timers stop while the computer sleeps: back to the page, a time that is over locks it before anything is done
document.addEventListener('visibilitychange', () => { if (V.K && V.rememberUntil) touch(); });
addEventListener('pagehide', lock);

export async function vapi(r, body, query = {}) {
  const q = Object.entries(query).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => `&${k}=${encodeURIComponent(v)}`).join('');
  const headers = { 'X-Lang': C.lang() };
  if (body) Object.assign(headers, { 'Content-Type': 'application/json', 'X-CSRF-Token': C.csrf() }, V.K ? { 'X-Vault-Proof': V.K.proof } : {});
  let res, d;
  try { res = await C.request(`${C.base}?r=${r}${q}`, { method: body ? 'POST' : 'GET', headers, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' }); } catch (e) { throw e.code ? e : Object.assign(new Error('network'), { code: 'network' }); }
  try { d = await res.json(); } catch { throw Object.assign(new Error('server'), { code: 'server' }); }
  if (!res.ok || d.ok === false) {
    if (d.error === 'vault_locked') lockNow();
    throw Object.assign(new Error(d.error), { code: d.error || 'server', status: res.status, data: d });
  }
  return d;
}

// ------------------------------------------------------------------ remembered for 30 minutes, in every app

/**
 * The master key, encrypted here (AES-256-GCM) with a random key that Web Crypto never lets anybody read back. The two
 * halves are kept apart: the key in this browser (IndexedDB, shared by the apps of the site), the block on the server, tied
 * to this session and deleted there when the 30 minutes are over. So a copy of the server opens nothing, a copy of this
 * browser opens nothing once the time is over, and the PIN is in neither. What it cannot stop: who uses this browser,
 * signed in, within those minutes. A browser that cannot keep the key remembers the Vault only in the page, as long as it is open.
 */
const REMEMBER = 30 * 60000;
const AAD_OPEN = te.encode('savoffice-vault-open-v1');
const kept = (mode, run) => new Promise((res, rej) => {
  const q = indexedDB.open('savoffice-vault', 1);
  q.onupgradeneeded = () => q.result.createObjectStore('open');
  q.onerror = () => rej(q.error);
  q.onsuccess = () => {
    const db = q.result, tx = db.transaction('open', mode), r = run(tx.objectStore('open'));
    tx.oncomplete = () => { db.close(); res(r.result); };
    tx.onerror = tx.onabort = () => { db.close(); rej(tx.error); };
  };
});
const tabs = globalThis.BroadcastChannel ? new BroadcastChannel('savoffice-vault') : null;
if (tabs) tabs.onmessage = (e) => { if (e.data === 'lock' && V.K) lock(); };
let forgetting = Promise.resolve();

/** Remembers the open Vault (its master key, not wiped yet) for 30 minutes from now. */
export async function remember(mk) {
  V.rememberUntil = Date.now() + REMEMBER;
  try {
    await forgetting;
    const key = await subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']), iv = rand(12);
    const r = await vapi('vault.remember', { data: b64(cat(iv, await subtle.encrypt(gcm(iv, AAD_OPEN), key, mk))) });
    const until = Date.now() + r.left * 1000;
    await kept('readwrite', (s) => s.put({ key, until }, 'vault'));
    V.rememberUntil = until;
  } catch { /* no network, or a browser that cannot keep the key: remembered only in this page */ }
}
/** The Vault remembered: {mk, until}, or null (then the PIN is asked). Whoever gets mk wipes it. Nothing here makes the time longer. */
export async function recall() {
  if (!subtle) return null;
  await forgetting;
  const x = await kept('readonly', (s) => s.get('vault')).catch(() => null);
  if (!x) return null;
  let r = { data: null };
  if (x.until > Date.now()) { try { r = await vapi('vault.recall', {}); } catch { return null; } }
  if (r.data && r.left > 0) {
    try { const u = unb64(r.data); return { mk: new Uint8Array(await subtle.decrypt(gcm(u.subarray(0, 12), AAD_OPEN), x.key, u.subarray(12))), until: Date.now() + r.left * 1000 }; } catch { /* made by another key */ }
  }
  await kept('readwrite', (s) => s.delete('vault')).catch(() => {});
  return null;
}
/** Not remembered any more, anywhere in this browser: both halves go, and the other pages with the Vault open lock. */
export function forget() {
  forgetting = (async () => {
    await kept('readwrite', (s) => s.delete('vault')).catch(() => {});
    tabs?.postMessage('lock');
    await vapi('vault.unremember', {}).catch(() => {});
  })();
  return forgetting;
}
/** The person presses Lock (or signs out): closed here and no longer remembered. */
export function lockNow() { forget(); lock(); }
/** Whether the person last chose to remember it (only the tick of the box, in this browser). */
export const wish = (v) => { try { if (v !== undefined) localStorage.setItem('savoffice-vault-remember', v ? '1' : '0'); return localStorage.getItem('savoffice-vault-remember') === '1'; } catch { return false; } };

/** A row of the server, as the browser reads it. */
export async function plain(x) {
  let m = {};
  try { m = await unseal(x.meta); } catch { m = { n: C.unreadable(), bad: true }; }
  return { id: x.id, kind: x.kind, parent: x.parent || null, name: String(m.n || '—'), mime: m.t || '', size: x.kind === 'file' ? (m.s ?? x.size) : 0, csize: x.size, seg: m.b, key: m.k, modified: m.m || null, created: x.created, updated: x.updated, bad: !!m.bad };
}
export async function loadAll() {
  const r = await vapi('vault.list');
  const list = await Promise.all(r.items.map(plain));
  nodes.clear();
  for (const x of list) nodes.set(x.id, x);
  return r;
}
export const kids = (parent) => [...nodes.values()].filter((x) => (x.parent || null) === (parent || null));
export function inside(id, depth = 0) {
  const out = [];
  for (const x of kids(id)) { out.push(x); if (x.kind === 'folder' && depth < 40) out.push(...inside(x.id, depth + 1)); }
  return out;
}
export function pathOf(id) {
  const path = [];
  for (let x = nodes.get(id), i = 0; x && i < 40; x = nodes.get(x.parent), i++) path.unshift(x);
  return path;
}


// ------------------------------------------------------------------ sending and getting back files

/** Sends one file of the Vault: encrypted here piece by piece, through the uploads of the drive (upload.chunk). */
export async function sendFile(file, folder, { onProgress, signal, name } = {}, st) {
  if (!V.K) throw Object.assign(new Error('vault_locked'), { code: 'vault_locked' });
  const seg = (st?.chunk || C.chunk() || 4194304) - 16, n = Math.max(1, Math.ceil(file.size / seg)), csize = file.size + 16 * n;
  const raw = rand(32), meta = { n: name || file.name, t: file.type || '', s: file.size, b: seg, k: b64(raw), m: file.lastModified || 0 };
  const key = await fileKey(raw, 'encrypt');
  raw.fill(0);
  const start = await vapi('vault.upload', { parent: folder || null, meta: await seal(meta), size: csize });
  const id = start.upload;
  let i = 0, tries = 0;
  V.busy++;
  try {
    while (i < n) {
      if (signal?.aborted) throw Object.assign(new Error('aborted'), { code: 'aborted', silent: true });
      const piece = await file.slice(i * seg, Math.min(file.size, (i + 1) * seg)).arrayBuffer();
      const body = await subtle.encrypt(gcm(nonce(i, i === n - 1)), key, piece);
      let res, d;
      try {
        res = await C.request(`${C.base}?r=upload.chunk&id=${id}&offset=${i * (seg + 16)}`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'X-CSRF-Token': C.csrf(), 'X-Lang': C.lang() }, body, signal, cache: 'no-store' });
        d = await res.json();
      } catch (e) {
        if (signal?.aborted) throw Object.assign(new Error('aborted'), { code: 'aborted', silent: true });
        if (e.code === 'rate_limited') throw e;
        if (++tries > 5) throw Object.assign(new Error('network'), { code: 'network' });
        await new Promise((r) => setTimeout(r, 1000 * tries));
        continue;
      }
      if (d.error === 'offset') { i = Math.floor(d.received / (seg + 16)); continue; }
      if (!res.ok || d.ok === false) throw Object.assign(new Error(d.error), { code: d.error || 'server', status: res.status, data: d });
      tries = 0;
      touch();
      if (d.done) {
        onProgress?.(file.size);
        d.item = { ...d.item, name: meta.n, mime: meta.t, size: file.size, csize, seg, key: meta.k, modified: meta.m };
        return d;
      }
      i++;
      onProgress?.(Math.min(file.size, i * seg));
    }
    throw Object.assign(new Error('server'), { code: 'server' });
  } catch (e) {
    C.cancelUpload(id);
    throw e;
  } finally { V.busy--; }
}

/** The file in clear, as a Blob: the encrypted bytes come in a stream and every piece is checked and decrypted here. */
export async function getFile(x, { onProgress, signal } = {}) {
  if (!x.key || !x.seg) throw Object.assign(new Error('vault_corrupt'), { code: 'vault_corrupt' });
  V.busy++;
  try {
    // a version (x.of: its file, x.version: its id) has its own address
    const url = x.version ? `${C.base}?r=vault.version.get&id=${encodeURIComponent(x.of)}&v=${encodeURIComponent(x.version)}` : `${C.base}?r=vault.get&id=${encodeURIComponent(x.id)}`;
    const res = await C.request(url, { credentials: 'same-origin', cache: 'no-store', signal });
    if (!res.ok) throw Object.assign(new Error('not_found'), { code: res.status === 404 ? 'not_found' : 'server' });
    const raw = unb64(x.key), key = await fileKey(raw, 'decrypt');
    raw.fill(0);
    const segC = x.seg + 16, n = Math.max(1, Math.ceil(x.size / x.seg)), parts = [];
    const reader = res.body.getReader();
    let held = [], heldN = 0, i = 0, got = 0;
    const take = (len) => { const out = new Uint8Array(len); let o = 0; while (o < len) { const c = held[0], k = Math.min(c.length, len - o); out.set(c.subarray(0, k), o); o += k; if (k === c.length) held.shift(); else held[0] = c.subarray(k); } heldN -= len; return out; };
    const open = async (bytesC) => {
      try { parts.push(await subtle.decrypt(gcm(nonce(i, i === n - 1)), key, bytesC)); } catch { throw Object.assign(new Error('vault_corrupt'), { code: 'vault_corrupt' }); }
      i++;
      onProgress?.(Math.min(x.size, i * x.seg));
      touch();
    };
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      held.push(value); heldN += value.length; got += value.length;
      while (heldN >= segC && i < n - 1) await open(take(segC));
    }
    if (i !== n - 1 || heldN < 16 || got !== x.csize) throw Object.assign(new Error('vault_corrupt'), { code: 'vault_corrupt' });
    await open(take(heldN));
    return new Blob(parts, { type: x.mime || 'application/octet-stream' });
  } finally { V.busy--; }
}

// ------------------------------------------------------------------ previews, only in this page while the Vault is open

const thumbs = new Map(); // id -> object URL of a small picture (or a promise of it; null: none can be made)
let making = 0;
const waiting = [];
const THUMB_MAX = 60e6; // bytes: larger files get no preview (decrypting them all only for a tile would take too long)
/** Whether a small preview of this file can be made here (a picture or a video it can read). */
export const canThumb = (x) => x?.kind === 'file' && !x.bad && x.size <= THUMB_MAX && (/^image\/(png|jpeg|gif|webp|avif|bmp)$/.test(x.mime) || canDecode(x.mime, x.name) || /^video\/(mp4|webm|quicktime)$/.test(x.mime));
/** The small picture of a file forgotten: its content changed (a replacement, a version restored), the same id. */
export function dropThumb(id) {
  const u = thumbs.get(id);
  thumbs.delete(id);
  if (typeof u === 'string') URL.revokeObjectURL(u);
}
/** The preview of a file, made once while the Vault is open (two at a time): an object URL, or null. Never kept on disk. */
export function thumbOf(x, side = 360) {
  if (!canThumb(x) || !V.K) return Promise.resolve(null);
  if (thumbs.has(x.id)) return Promise.resolve(thumbs.get(x.id));
  const p = new Promise((res) => waiting.push(() => makeThumb(x, side).then(res, () => res(null))));
  thumbs.set(x.id, p);
  pumpThumbs();
  return p.then((u) => { if (thumbs.get(x.id) === p) thumbs.set(x.id, u); else if (u) URL.revokeObjectURL(u); return u; });
}
function pumpThumbs() {
  while (making < 2 && waiting.length) { making++; waiting.shift()().finally(() => { making--; pumpThumbs(); }); }
}
async function makeThumb(x, side) {
  if (!V.K) return null;
  const blob = await getFile(x);
  if (!V.K) return null;
  let src = null;
  if (x.mime.startsWith('video/')) src = await videoFrame(blob);
  else if (canDecode(x.mime, x.name)) src = await decodePicture(blob, x.mime, x.name, side * 2);
  else src = await createImageBitmap(blob);
  if (!src) return null;
  const w = src.width || src.videoWidth, hh = src.height || src.videoHeight, k = Math.min(1, side / Math.max(w, hh));
  const c = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w * k)), height: Math.max(1, Math.round(hh * k)) });
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  src.close?.();
  const out = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.8));
  return out && V.K ? URL.createObjectURL(out) : null;
}
/** The first frame of a video (a second in) as a picture. */
function videoFrame(blob) {
  return new Promise((res) => {
    const u = URL.createObjectURL(blob), v = document.createElement('video');
    const end = (out) => { URL.revokeObjectURL(u); res(out); };
    v.muted = true; v.playsInline = true; v.preload = 'auto';
    v.onloadeddata = () => { v.currentTime = Math.min(1, (v.duration || 0) / 2); };
    v.onseeked = async () => { try { end(await createImageBitmap(v)); } catch { end(null); } };
    v.onerror = () => end(null);
    setTimeout(() => end(null), 15000);
    v.src = u;
  });
}
