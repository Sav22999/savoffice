/**
 * The codes themselves, with nothing but Web Crypto: HOTP (RFC 4226), TOTP (RFC 6238) and the five letters of Steam Guard;
 * the secrets in base 32 (RFC 4648); the links otpauth:// that sites put in their QR codes, and what other apps export:
 * the QR codes of «Transfer accounts» of Google Authenticator (otpauth-migration://, protobuf), the files of Aegis, 2FAS,
 * andOTP and Bitwarden (only when they are not encrypted), plain lists of links.
 *
 * A code in the app is a plain object:
 *   { type: 'totp' | 'hotp' | 'steam', secret: base 32 (A–Z, 2–7, no spaces), issuer, account, algo: 'SHA1' | 'SHA256' |
 *     'SHA512', digits: 6–8 (5 for Steam), period: seconds (TOTP, Steam), counter (HOTP), fav, note }
 * MD5 (allowed by the old Google format) is refused: Web Crypto has no HMAC-MD5, and no site uses it.
 */

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const STEAM = '23456789BCDFGHJKMNPQRTVWXY';
export const ALGOS = ['SHA1', 'SHA256', 'SHA512'];
export const TYPES = ['totp', 'hotp', 'steam'];

/** A secret as people write it ("jbsw y3dp-ehpk 3pxp====") in the form kept: upper case, no spaces, dashes or padding. */
export const cleanSecret = (s) => String(s || '').toUpperCase().replace(/[\s=_-]/g, '');

/** The bytes of a secret in base 32, or null when it is not one. */
export function b32decode(s) {
  const c = cleanSecret(s);
  if (!c || !/^[A-Z2-7]+$/.test(c)) return null;
  const out = new Uint8Array(Math.floor((c.length * 5) / 8));
  let bits = 0, v = 0, i = 0;
  for (const ch of c) { v = (v << 5) | B32.indexOf(ch); bits += 5; if (bits >= 8) { out[i++] = (v >>> (bits - 8)) & 255; bits -= 8; } }
  return out;
}
export function b32encode(bytes) {
  let bits = 0, v = 0, out = '';
  for (const x of bytes) { v = (v << 8) | x; bits += 8; while (bits >= 5) { out += B32[(v >>> (bits - 5)) & 31]; bits -= 5; } }
  if (bits > 0) out += B32[(v << (5 - bits)) & 31];
  return out;
}
/** Whether a secret can make codes: base 32 of at least 32 bits (sites give 80 to 512). */
export const validSecret = (s) => { const b = b32decode(s); return !!b && b.length >= 4; };

/** A code read from anywhere, checked and completed: null when it cannot make codes. */
export function normalise(x) {
  if (!x) return null;
  let type = String(x.type || 'totp').toLowerCase();
  if (!TYPES.includes(type)) return null;
  const secret = cleanSecret(x.secret);
  if (!validSecret(secret)) return null;
  let algo = String(x.algo || 'SHA1').toUpperCase().replace(/^SHA-?/, 'SHA');
  if (!ALGOS.includes(algo)) return null;
  let digits = parseInt(x.digits, 10) || 6;
  if (type === 'steam') { digits = 5; algo = 'SHA1'; } else if (digits < 6 || digits > 8) return null;
  let period = parseInt(x.period, 10) || 30;
  if (period < 1 || period > 3600) return null;
  const counter = Math.max(0, Math.min(Number.MAX_SAFE_INTEGER, parseInt(x.counter, 10) || 0));
  const text = (v, n) => String(v ?? '').replace(/[\x00-\x1f\x7f]/g, ' ').trim().slice(0, n);
  return { type, secret, issuer: text(x.issuer, 120), account: text(x.account, 160), algo, digits, period: type === 'hotp' ? 30 : period, counter: type === 'hotp' ? counter : 0, fav: !!x.fav, note: String(x.note ?? '').slice(0, 1000) };
}

// ------------------------------------------------------------------ making the codes

const keys = new Map(); // secret|algo -> HMAC key (kept while the page is open; cleared when the Vault locks)
export const forgetKeys = () => keys.clear();
async function hmacKey(secret, algo) {
  const k = secret + '|' + algo;
  let key = keys.get(k);
  if (!key) {
    const raw = b32decode(secret);
    key = await crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: algo.replace('SHA', 'SHA-') }, false, ['sign']);
    raw.fill(0);
    keys.set(k, key);
  }
  return key;
}

/** The code of a counter (HOTP), as text: digits, or five letters for Steam. */
export async function hotp(x, counter) {
  const msg = new Uint8Array(8), dv = new DataView(msg.buffer);
  dv.setUint32(0, Math.floor(counter / 4294967296));
  dv.setUint32(4, counter >>> 0);
  const h = new Uint8Array(await crypto.subtle.sign('HMAC', await hmacKey(x.secret, x.algo), msg));
  const o = h[h.length - 1] & 15;
  let bin = ((h[o] & 0x7f) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  if (x.type === 'steam') { let s = ''; for (let i = 0; i < 5; i++) { s += STEAM[bin % 26]; bin = Math.floor(bin / 26); } return s; }
  return String(bin % 10 ** x.digits).padStart(x.digits, '0');
}
/** The counter of a time code at a moment (milliseconds). */
export const step = (x, ms) => Math.floor(ms / 1000 / x.period);
/** Seconds left before the code of a time code changes. */
export const left = (x, ms) => x.period - ((ms / 1000) % x.period);
/** The code to type now: the counter of HOTP, the time for the others. */
export const codeAt = (x, ms) => hotp(x, x.type === 'hotp' ? x.counter : step(x, ms));
/** A code as people read it: 123 456, 1234 5678, 12 345 67… */
export function pretty(code) {
  if (!/^\d+$/.test(code)) return code;
  if (code.length === 6) return code.slice(0, 3) + ' ' + code.slice(3);
  if (code.length === 8) return code.slice(0, 4) + ' ' + code.slice(4);
  if (code.length === 7) return code.slice(0, 3) + ' ' + code.slice(3);
  return code;
}

// ------------------------------------------------------------------ links (otpauth://)

/** The issuer and account of a label "Issuer:account" (the issuer given apart wins). */
function splitLabel(label, issuer) {
  const i = label.indexOf(':');
  let account = label, from = '';
  if (i > 0) { from = label.slice(0, i).trim(); account = label.slice(i + 1).trim(); }
  return { issuer: (issuer || from || '').trim(), account: account.trim() };
}
const dec = (s) => { try { return decodeURIComponent(s.replace(/\+/g, '%20')); } catch { return s; } };

/** One link otpauth:// (or steam://SECRET) as a code, or null. */
export function fromUri(text) {
  const s = String(text || '').trim();
  let m = /^steam:\/\/([A-Z2-7=\s]+)$/i.exec(s);
  if (m) return normalise({ type: 'steam', secret: m[1], issuer: 'Steam' });
  m = /^otpauth:\/\/([a-z]+)\/([^?#\s]*)(?:\?([^#\s]*))?/i.exec(s);
  if (!m) return null;
  const q = {};
  for (const part of (m[3] || '').split('&')) { if (!part) continue; const j = part.indexOf('='); const k = (j < 0 ? part : part.slice(0, j)).toLowerCase(); q[k] = dec(j < 0 ? '' : part.slice(j + 1)); }
  let type = m[1].toLowerCase();
  if (type === 'totp' && (q.encoder || '').toLowerCase() === 'steam') type = 'steam';
  const { issuer, account } = splitLabel(dec(m[2]), q.issuer);
  return normalise({ type, secret: q.secret, issuer: issuer || (type === 'steam' ? 'Steam' : ''), account, algo: q.algorithm, digits: q.digits, period: q.period, counter: q.counter });
}

/** The link otpauth:// of a code (to show as a QR or to export). */
export function toUri(x) {
  const label = encodeURIComponent(x.issuer ? `${x.issuer}:${x.account || ''}` : x.account || 'SavAuthenticator').replace(/%3A/gi, ':');
  const p = [`secret=${x.secret}`];
  if (x.issuer) p.push('issuer=' + encodeURIComponent(x.issuer));
  if (x.type === 'steam') return `otpauth://steam/${label}?${p.join('&')}`;
  p.push('algorithm=' + x.algo, 'digits=' + x.digits);
  if (x.type === 'hotp') p.push('counter=' + x.counter); else p.push('period=' + x.period);
  return `otpauth://${x.type}/${label}?${p.join('&')}`;
}

// ------------------------------------------------------------------ Google Authenticator: «Transfer accounts»

/** The fields of a protobuf message: [{n, wire, v}] (v: a number, or bytes). */
function fields(buf) {
  const out = [];
  let i = 0;
  const varint = () => { let r = 0, mul = 1, b; do { if (i >= buf.length) throw new Error('bad'); b = buf[i++]; r += (b & 127) * mul; mul *= 128; } while (b & 128 && mul < 2 ** 63); return r; };
  while (i < buf.length) {
    const key = varint(), n = Math.floor(key / 8), wire = key & 7;
    if (wire === 0) out.push({ n, wire, v: varint() });
    else if (wire === 2) { const len = varint(); if (i + len > buf.length) throw new Error('bad'); out.push({ n, wire, v: buf.subarray(i, i + len) }); i += len; }
    else if (wire === 1) i += 8;
    else if (wire === 5) i += 4;
    else throw new Error('bad');
  }
  return out;
}
const utf8 = (b) => new TextDecoder().decode(b);

/**
 * The codes of a QR code of «Transfer accounts» (otpauth-migration://offline?data=…): {codes, skipped, batch: [index,
 * size]} — a transfer of many accounts is several QR codes, each one with its own part.
 */
export function fromMigration(text) {
  const m = /[?&]data=([^&#]+)/.exec(String(text || ''));
  if (!m) return null;
  let raw;
  try { raw = Uint8Array.from(atob(dec(m[1]).replace(/-/g, '+').replace(/_/g, '/').replace(/\s/g, '+')), (c) => c.charCodeAt(0)); } catch { return null; }
  const codes = [];
  let skipped = 0, index = 0, size = 1;
  try {
    for (const f of fields(raw)) {
      if (f.n === 3 && f.wire === 0) size = f.v || 1;
      if (f.n === 4 && f.wire === 0) index = f.v;
      if (f.n !== 1 || f.wire !== 2) continue;
      const o = { secret: null, name: '', issuer: '', algo: 0, digits: 0, type: 0, counter: 0 };
      for (const g of fields(f.v)) {
        if (g.n === 1 && g.wire === 2) o.secret = b32encode(g.v);
        else if (g.n === 2 && g.wire === 2) o.name = utf8(g.v);
        else if (g.n === 3 && g.wire === 2) o.issuer = utf8(g.v);
        else if (g.n === 4) o.algo = g.v;
        else if (g.n === 5) o.digits = g.v;
        else if (g.n === 6) o.type = g.v;
        else if (g.n === 7) o.counter = g.v;
      }
      const algo = { 0: 'SHA1', 1: 'SHA1', 2: 'SHA256', 3: 'SHA512' }[o.algo];
      const { issuer, account } = splitLabel(o.name, o.issuer);
      const x = algo ? normalise({ type: o.type === 1 ? 'hotp' : 'totp', secret: o.secret, issuer, account, algo, digits: o.digits === 2 ? 8 : 6, counter: o.counter }) : null;
      if (x) codes.push(x); else skipped++;
    }
  } catch { return null; }
  return { codes, skipped, batch: [index, size] };
}

// ------------------------------------------------------------------ what other apps export

/**
 * The codes of a text or a file of another app: {codes, skipped, encrypted}. encrypted: the file is a backup protected
 * by its app (Aegis, 2FAS…), which only that app can open: export it again without a password there.
 */
export function fromText(text) {
  const s = String(text || '').replace(/^﻿/, '').trim();
  const res = { codes: [], skipped: 0, encrypted: false };
  if (!s) return res;
  if (s[0] === '{' || s[0] === '[') {
    let j;
    try { j = JSON.parse(s); } catch { j = undefined; }
    if (j !== undefined) return fromJson(j, res);
  }
  // one link per line (a label may hold spaces, as some apps write them); several on one line, apart by spaces, too
  for (const raw of s.split(/[\r\n]+/)) for (const line of raw.trim().split(/\s+(?=(?:otpauth|otpauth-migration|steam):)/i).map((x) => x.trim().replace(/ /g, '%20'))) {
    if (/^otpauth-migration:/i.test(line)) { const r = fromMigration(line); if (r) { res.codes.push(...r.codes); res.skipped += r.skipped; } else res.skipped++; }
    else if (/^(otpauth|steam):/i.test(line)) { const x = fromUri(line); if (x) res.codes.push(x); else res.skipped++; }
  }
  return res;
}
function fromJson(j, res) {
  const add = (x) => { const y = normalise(x); if (y) res.codes.push(y); else res.skipped++; };
  // Aegis (db as text: encrypted)
  if (j && j.db !== undefined && j.header) {
    if (typeof j.db === 'string') { res.encrypted = true; return res; }
    for (const e of j.db?.entries || []) add({ type: e.type, secret: e.info?.secret, issuer: e.issuer, account: e.name, algo: e.info?.algo, digits: e.info?.digits, period: e.info?.period, counter: e.info?.counter, fav: e.favorite, note: e.note });
    return res;
  }
  // 2FAS
  if (j && Array.isArray(j.services)) {
    if (j.servicesEncrypted && !j.services.length) { res.encrypted = true; return res; }
    for (const e of j.services) { const o = e.otp || {}; add({ type: String(o.tokenType || 'TOTP').toLowerCase(), secret: e.secret, issuer: o.issuer || e.name, account: o.account || o.label || '', algo: o.algorithm, digits: o.digits, period: o.period, counter: o.counter }); }
    return res;
  }
  // Bitwarden (the field TOTP of each login: a link or only the secret)
  if (j && Array.isArray(j.items)) {
    if (j.encrypted) { res.encrypted = true; return res; }
    for (const e of j.items) {
      const v = e.login?.totp;
      if (!v) continue;
      const x = /^(otpauth|steam):/i.test(v) ? fromUri(v) : normalise({ secret: v, issuer: e.name, account: e.login?.username || '' });
      if (x) { if (!x.issuer) x.issuer = String(e.name || '').slice(0, 120); res.codes.push(x); } else res.skipped++;
    }
    return res;
  }
  // andOTP, and other apps with a list of codes
  const list = Array.isArray(j) ? j : Array.isArray(j?.entries) ? j.entries : Array.isArray(j?.tokens) ? j.tokens : null;
  if (list) {
    for (const e of list) {
      if (typeof e === 'string') { const x = fromUri(e); if (x) res.codes.push(x); else res.skipped++; continue; }
      const link = e?.uri || e?.url || e?.content?.uri; // Proton Authenticator: {entries: [{content: {uri}, note}]}
      if (link) { const x = fromUri(link); if (x) { if (e.note && !x.note) x.note = String(e.note).slice(0, 1000); res.codes.push(x); continue; } }
      add({ type: String(e?.type || 'totp').toLowerCase(), secret: e?.secret, issuer: e?.issuer, account: e?.label || e?.account || e?.name || '', algo: e?.algorithm || e?.algo, digits: e?.digits, period: e?.period, counter: e?.counter });
    }
  }
  // any other app: the links otpauth:// wherever they are in the file
  if (!res.codes.length && !res.skipped) {
    const seen = new Set();
    const walk = (v, depth) => {
      if (depth > 8 || v == null) return;
      if (typeof v === 'string') { if (/^(otpauth|steam):\/\//i.test(v.trim()) && !seen.has(v)) { seen.add(v); const x = fromUri(v.trim()); if (x) res.codes.push(x); else res.skipped++; } return; }
      if (typeof v === 'object') for (const k of Object.keys(v)) walk(v[k], depth + 1);
    };
    walk(j, 0);
  }
  return res;
}

/** The same code twice (same secret and kind): an import does not add it again. */
export const sameCode = (a, b) => a.secret === b.secret && a.type === b.type;
/**
 * The codes that open SavOffice itself: kept only here, they are behind the very door they open. 'office' = the two-step
 * verification of SavOffice (email and password), 'account' = the one of SavAccount, '' = any other code. Told by the name:
 * both write theirs in the QR code; by hand people may write it too, or the name of an app.
 */
export const opensSavOffice = (x) => ({ account: 'account', authenticator: 'account', office: 'office' })[(String(x?.issuer || '').trim() || String(x?.account || '')).match(/(?:^|[^a-z])sav[\s._-]*(account|office|authenticator)(?![a-z])/i)?.[1].toLowerCase()] || '';
/** A text that can be compared without accents and case. */
export const fold = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
