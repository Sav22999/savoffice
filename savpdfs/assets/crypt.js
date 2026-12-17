/**
 * PDFs protected by a password: opened, written again without the protection, protected (or protected again as they were).
 * pdf-lib reads and writes the objects of a PDF but knows no encryption, so it is here: the standard security handler of PDF.
 *   Read and kept when the PDF is saved again: RC4 from 40 to 128 bits (V1, V2, V4), AES-128 (V4), AES-256 (V5: R5 of
 *   Acrobat 9 and R6 of PDF 2.0), AES-256-GCM (V6, ISO/TS 32003); crypt filters, also Identity, metadata left in clear and
 *   attachments with a filter of their own. Made here: AES-256 (R6), AES-128 (R4), RC4 128 (R3) and 40 bits (R2).
 *   A PDF for the owners of certain certificates (public keys) has no password: err_pdf_cert.
 * Everything happens in this browser. The keys of a protection stay in memory, in the lock given back, never anywhere else.
 */
import { pdfLib } from './engine.js';

const err = (code) => Object.assign(new Error(code), { code });
const cat = (...l) => { const o = new Uint8Array(l.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of l) { o.set(x, i); i += x.length; } return o; };
const eq = (a, b, n = a.length) => { for (let i = 0; i < n; i++) if (a[i] !== b[i]) return false; return true; };
const latin = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0) & 255);
const le32 = (n) => Uint8Array.of(n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >> 24) & 255);
const random = (n) => crypto.getRandomValues(new Uint8Array(n));
const sha = async (bits, ...d) => new Uint8Array(await crypto.subtle.digest('SHA-' + bits, cat(...d)));

// ------------------------------------------------------------------ MD5 and RC4 (the old protections; the browser has neither)

const MK = Int32Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) | 0), MR = [[7, 12, 17, 22], [5, 9, 14, 20], [4, 11, 16, 23], [6, 10, 15, 21]];
function md5(...list) {
  const d = cat(...list), n = ((d.length + 8) >> 6) + 1, m = new Uint8Array(n * 64), v = new DataView(m.buffer);
  m.set(d); m[d.length] = 128; v.setUint32(n * 64 - 8, d.length << 3, true); v.setUint32(n * 64 - 4, d.length / 536870912, true);
  let a = 1732584193, b = -271733879, c = -1732584194, e = 271733878;
  for (let p = 0; p < m.length; p += 64) {
    const s = [a, b, c, e];
    for (let i = 0; i < 64; i++) {
      const r = i >> 4, f = r === 0 ? (b & c) | (~b & e) : r === 1 ? (e & b) | (~e & c) : r === 2 ? b ^ c ^ e : c ^ (b | ~e), g = [i, 5 * i + 1, 3 * i + 5, 7 * i][r] & 15;
      const x = (a + f + MK[i] + v.getInt32(p + g * 4, true)) | 0, k = MR[r][i & 3];
      a = e; e = c; c = b; b = (b + ((x << k) | (x >>> (32 - k)))) | 0;
    }
    a = (a + s[0]) | 0; b = (b + s[1]) | 0; c = (c + s[2]) | 0; e = (e + s[3]) | 0;
  }
  return cat(le32(a), le32(b), le32(c), le32(e));
}
function rc4(key, d) {
  const s = Uint8Array.from({ length: 256 }, (_, i) => i), o = new Uint8Array(d.length);
  for (let i = 0, j = 0; i < 256; i++) { j = (j + s[i] + key[i % key.length]) & 255; const x = s[i]; s[i] = s[j]; s[j] = x; }
  for (let n = 0, i = 0, j = 0; n < d.length; n++) { i = (i + 1) & 255; const x = s[i]; j = (j + x) & 255; s[i] = s[j]; s[j] = x; o[n] = d[n] ^ s[(s[i] + x) & 255]; }
  return o;
}

// ------------------------------------------------------------------ AES (here and not in the browser's: thousands of short strings, at once, and files with a wrong padding)

let TB = null;
function tables() {
  if (TB) return TB;
  const S = new Uint8Array(256), I = new Uint8Array(256), E = [0, 1, 2, 3].map(() => new Uint32Array(256)), D = [0, 1, 2, 3].map(() => new Uint32Array(256));
  const x2 = (x) => ((x << 1) ^ (x & 128 ? 283 : 0)) & 255, mul = (a, b) => { let r = 0; for (; b; b >>= 1, a = x2(a)) if (b & 1) r ^= a; return r; };
  for (let p = 1, q = 1, first = true; first || p !== 1; first = false) {
    p ^= x2(p); q ^= q << 1; q ^= q << 2; q ^= q << 4; q &= 255; if (q & 128) q ^= 9;
    const s = (q ^ (q << 1 | q >> 7) ^ (q << 2 | q >> 6) ^ (q << 3 | q >> 5) ^ (q << 4 | q >> 4)) & 255 ^ 99; S[p] = s; I[s] = p;
  }
  S[0] = 99; I[99] = 0;
  for (let i = 0; i < 256; i++) {
    const s = S[i], e = (x2(s) << 24 | s << 16 | s << 8 | (x2(s) ^ s)) >>> 0, v = I[i], d = (mul(v, 14) << 24 | mul(v, 9) << 16 | mul(v, 13) << 8 | mul(v, 11)) >>> 0;
    for (let k = 0; k < 4; k++) { E[k][i] = k ? e >>> (8 * k) | e << (32 - 8 * k) : e; D[k][i] = k ? d >>> (8 * k) | d << (32 - 8 * k) : d; }
  }
  return (TB = { S, I, E, D });
}
/** The keys of the rounds. dec: the ones to decrypt. */
function schedule(key, dec) {
  const { S, D } = tables(), nk = key.length >> 2, nr = nk + 6, w = new Uint32Array(4 * (nr + 1)), v = new DataView(key.buffer, key.byteOffset, key.length);
  for (let i = 0; i < nk; i++) w[i] = v.getUint32(i * 4);
  const sub = (x) => (S[x >>> 24] << 24 | S[x >> 16 & 255] << 16 | S[x >> 8 & 255] << 8 | S[x & 255]) >>> 0;
  for (let i = nk, rc = 1; i < w.length; i++) {
    let x = w[i - 1];
    if (i % nk === 0) { x = sub(x << 8 | x >>> 24) ^ rc << 24; rc = rc << 1 ^ (rc & 128 ? 283 : 0); } else if (nk > 6 && i % nk === 4) x = sub(x);
    w[i] = w[i - nk] ^ x;
  }
  if (!dec) return w;
  const r = new Uint32Array(w.length);
  for (let k = 0; k <= nr; k++) for (let j = 0; j < 4; j++) { const x = w[4 * (nr - k) + j]; r[4 * k + j] = k === 0 || k === nr ? x : D[0][S[x >>> 24]] ^ D[1][S[x >> 16 & 255]] ^ D[2][S[x >> 8 & 255]] ^ D[3][S[x & 255]]; }
  return r;
}
/** CBC over whole blocks, no padding. */
function cbc(key, iv, d, dec) {
  const { S, I, E, D } = tables(), w = schedule(key, dec), [A, B, C, F] = dec ? D : E, box = dec ? I : S, end = w.length - 4, p1 = dec ? 3 : 1, p3 = dec ? 1 : 3;
  const n = d.length & ~15, o = new Uint8Array(n), vi = new DataView(d.buffer, d.byteOffset, d.length), vo = new DataView(o.buffer), vv = new DataView(iv.buffer, iv.byteOffset, 16);
  const c = new Uint32Array(4), s = new Uint32Array(4), t = new Uint32Array(4);
  for (let j = 0; j < 4; j++) c[j] = vv.getUint32(j * 4);
  for (let p = 0; p < n; p += 16) {
    for (let j = 0; j < 4; j++) s[j] = vi.getUint32(p + j * 4) ^ w[j] ^ (dec ? 0 : c[j]);
    for (let k = 4; k < end; k += 4) {
      for (let j = 0; j < 4; j++) t[j] = A[s[j] >>> 24] ^ B[s[(j + p1) & 3] >>> 16 & 255] ^ C[s[(j + 2) & 3] >>> 8 & 255] ^ F[s[(j + p3) & 3] & 255] ^ w[k + j];
      s[0] = t[0]; s[1] = t[1]; s[2] = t[2]; s[3] = t[3];
    }
    for (let j = 0; j < 4; j++) {
      const x = (box[s[j] >>> 24] << 24 | box[s[(j + p1) & 3] >>> 16 & 255] << 16 | box[s[(j + 2) & 3] >>> 8 & 255] << 8 | box[s[(j + p3) & 3] & 255]) ^ w[end + j];
      if (dec) { vo.setUint32(p + j * 4, x ^ c[j]); t[j] = vi.getUint32(p + j * 4); } else { vo.setUint32(p + j * 4, x); t[j] = x; }
    }
    c.set(t);
  }
  return o;
}
const ZERO = new Uint8Array(16);
/** As PDF stores it: the 16 bytes of the IV, then the blocks; the last byte says how many were added. */
function aesOpen(key, d) {
  if (d.length < 32) return new Uint8Array(0);
  const o = cbc(key, d.subarray(0, 16), d.subarray(16), true), n = o[o.length - 1];
  return n >= 1 && n <= 16 ? o.slice(0, o.length - n) : o;
}
function aesSeal(key, d, iv) { const n = 16 - (d.length & 15); return cat(iv, cbc(key, iv, cat(d, new Uint8Array(n).fill(n)), false)); }
const gcm = async (key, d, iv) => {
  const k = await crypto.subtle.importKey('raw', key, 'AES-GCM', false, [iv ? 'encrypt' : 'decrypt']);
  if (iv) return cat(iv, new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, d)));
  return d.length < 28 ? new Uint8Array(0) : new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: d.subarray(0, 12) }, k, d.subarray(12)));
};

// ------------------------------------------------------------------ passwords and keys

const PAD = Uint8Array.of(40, 191, 78, 94, 78, 117, 138, 65, 100, 0, 78, 86, 255, 250, 1, 8, 46, 46, 0, 182, 208, 104, 62, 128, 47, 12, 169, 254, 100, 83, 105, 122);
const DOC = { '•': 128, '†': 129, '‡': 130, '…': 131, '—': 132, '–': 133, 'ƒ': 134, '⁄': 135, '‹': 136, '›': 137, '−': 138, '‰': 139, '„': 140, '“': 141, '”': 142, '‘': 143, '’': 144, '‚': 145, '™': 146, 'ﬁ': 147, 'ﬂ': 148, 'Ł': 149, 'Œ': 150, 'Š': 151, 'Ÿ': 152, 'Ž': 153, 'ı': 154, 'ł': 155, 'œ': 156, 'š': 157, 'ž': 158, '€': 160 };
/** A password in the letters of the old protections (PDFDocEncoding), or null when it has others. */
function docBytes(s) { const o = []; for (const c of s.normalize('NFC')) { const n = c.codePointAt(0), x = DOC[c] ?? (n < 127 || (n > 160 && n < 256) ? n : null); if (x === null) return null; o.push(x); } return Uint8Array.from(o); }
const utf = (s) => new TextEncoder().encode(s).slice(0, 127);
const prep = (s) => s.replace(/[\u00AD\u034F\u1806\u180B-\u180D\u200B-\u200D\u2060\uFE00-\uFE0F\uFEFF]/g, '').replace(/[\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]/g, ' ').normalize('NFKC');
const padded = (p) => cat(p, PAD).slice(0, 32);

function oldKey(L, pw, n) {
  let k = md5(padded(pw), L.O.subarray(0, 32), le32(L.P), L.id, L.R >= 4 && !L.meta ? Uint8Array.of(255, 255, 255, 255) : new Uint8Array(0));
  if (L.R >= 3) for (let i = 0; i < 50; i++) k = md5(k.subarray(0, n));
  return k.slice(0, n);
}
const rounds = (key, d, back) => { for (let i = 0; i < 20; i++) { const x = back ? 19 - i : i; d = rc4(key.map((b) => b ^ x), d); } return d; };
const oldU = (L, key) => (L.R === 2 ? rc4(key, PAD) : rounds(key, md5(PAD, L.id)));
function ownerKey(R, pw, n) { let k = md5(padded(pw)); if (R >= 3) for (let i = 0; i < 50; i++) k = md5(k); return k.slice(0, n); }
/** The hash of R6 (algorithm 2.B of ISO 32000-2); R5 stops at the first SHA-256. */
async function hash256(R, pw, salt, u = new Uint8Array(0)) {
  let k = await sha(256, pw, salt, u);
  if (R === 5) return k;
  for (let i = 0, last = 0; i < 64 || last > i - 32; i++) {
    const one = cat(pw, k, u), all = new Uint8Array(one.length * 64);
    for (let j = 0; j < 64; j++) all.set(one, j * one.length);
    const e = cbc(k.slice(0, 16), k.slice(16, 32), all, false);
    let m = 0; for (let j = 0; j < 16; j++) m += e[j];
    k = await sha([256, 384, 512][m % 3], e); last = e[e.length - 1];
  }
  return k.slice(0, 32);
}
/** Tries a password: true with L.key set (L.owner: it was the one of the permissions). */
async function unlockWith(L, password) {
  if (L.R >= 5) {
    for (const pw of [utf(prep(password)), utf(password)]) {
      const u = L.U.slice(0, 48);
      if (eq(await hash256(L.R, pw, L.O.slice(32, 40), u), L.O, 32)) { L.key = cbc(await hash256(L.R, pw, L.O.slice(40, 48), u), ZERO, L.OE.slice(0, 32), true); L.owner = true; return true; }
      if (eq(await hash256(L.R, pw, L.U.slice(32, 40)), L.U, 32)) { L.key = cbc(await hash256(L.R, pw, L.U.slice(40, 48)), ZERO, L.UE.slice(0, 32), true); L.owner = false; return true; }
    }
    return false;
  }
  const good = (pw, n) => { const k = oldKey(L, pw, n); if (!eq(oldU(L, k), L.U, L.R === 2 ? 32 : 16)) return false; L.key = k; return true; };
  for (const pw of [docBytes(password), utf(password)].filter(Boolean)) for (const n of L.sizes) {
    const k = ownerKey(L.R, pw, n), o = L.O.slice(0, 32);
    if (password && good(L.R === 2 ? rc4(k, o) : rounds(k, o, true), n)) { L.owner = true; return true; }
    if (good(pw, n)) { L.owner = false; return true; }
  }
  return false;
}

/** What turns the bytes of an object: method none | rc4 | aes | aes256 | gcm. iv: when they are written (else read). */
function turn(L, method, ref, d, iv) {
  if (method === 'none') return d;
  if (method === 'gcm') return gcm(L.key, d, iv?.subarray(0, 12));
  let k = L.key;
  if (method !== 'aes256') { const n = ref.objectNumber, g = ref.generationNumber; k = md5(L.key, Uint8Array.of(n & 255, n >> 8 & 255, n >> 16 & 255, g & 255, g >> 8 & 255), method === 'aes' ? latin('sAlT') : new Uint8Array(0)).slice(0, Math.min(16, L.key.length + 5)); }
  return method === 'rc4' ? rc4(k, d) : iv ? aesSeal(k, d, iv) : aesOpen(k, d);
}

// ------------------------------------------------------------------ the objects of a PDF (pdf-lib)

/** The bytes of a string between round brackets (pdf-lib takes «\» + CR LF for a line kept). */
function stringBytes(P, s) {
  if (s instanceof P.PDFHexString) return s.asBytes();
  const v = s.value, o = [];
  for (let i = 0; i < v.length; i++) {
    let c = v.charCodeAt(i);
    if (c !== 92) { o.push(c); continue; }
    c = v.charCodeAt(++i);
    if (c >= 48 && c <= 55) { let n = c - 48; for (let j = 0; j < 2 && v.charCodeAt(i + 1) >= 48 && v.charCodeAt(i + 1) <= 55; j++) n = n * 8 + v.charCodeAt(++i) - 48; o.push(n & 255); } else if (c === 13) { if (v.charCodeAt(i + 1) === 10) i++; } else if (c !== 10 && c === c) o.push({ 110: 10, 114: 13, 116: 9, 98: 8, 102: 12 }[c] ?? c);
  }
  return Uint8Array.from(o);
}
const HEX = Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, '0'));
const hexOf = (P, d) => { let s = ''; for (const b of d) s += HEX[b]; return P.PDFHexString.of(s); };
const nameOf = (P, x) => (x instanceof P.PDFName ? x.decodeText() : '');

/** Reads every object. locked: of an encrypted PDF, as they are in the file and in their order ([{ref, obj}]: streams of objects stay closed). */
async function read(P, bytes, locked) {
  const parser = P.PDFParser.forBytesWithOptions(bytes, 4000, false), N = (k) => P.PDFName.of(k), list = [], word = latin('endobj');
  if (locked) parser.parseIndirectObject = async function () {
    const ref = this.parseIndirectObjectHeader();
    this.skipWhitespaceAndComments();
    const obj = this.parseObject();
    this.skipWhitespaceAndComments();
    this.matchKeyword(word);
    const type = obj instanceof P.PDFRawStream ? obj.dict.get(N('Type')) : null;
    if (type === N('XRef')) {
      // (a file made to be read from the web has two of them, and only the first says it is encrypted)
      const had = { ...this.context.trailerInfo };
      P.PDFXRefStreamParser.forStream(obj).parseIntoContext();
      for (const k of ['Root', 'Encrypt', 'Info', 'ID']) this.context.trailerInfo[k] ||= had[k];
    } else { this.context.assign(ref, obj); list.push({ ref, obj, box: type === N('ObjStm') }); }
    return ref;
  };
  const warn = console.warn; // pdf-lib writes every odd object of a file in the console
  console.warn = () => {};
  try { await parser.parseDocument(); } finally { console.warn = warn; }
  return { ctx: parser.context, list };
}
/** Every string and the stream of one object, turned by fn(method, bytes), which may take its time (GCM). */
async function each(P, L, ctx, ref, obj, fn, sealing) {
  const N = (k) => P.PDFName.of(k), later = [];
  const put = (r, set) => (r instanceof Promise ? later.push(r.then(set)) : set(r));
  const isStr = (x) => x instanceof P.PDFString || x instanceof P.PDFHexString;
  const walk = (x) => {
    if (x instanceof P.PDFDict) {
      // the bytes of a signature are never encrypted
      const sig = x.get(N('ByteRange')) && x.get(N('Contents'));
      for (const [k, v] of x.entries()) if (isStr(v)) { if (!(sig && k === N('Contents'))) put(fn(L.str, stringBytes(P, v)), (d) => x.set(k, hexOf(P, d))); } else walk(v);
    } else if (x instanceof P.PDFArray) { for (let i = 0; i < x.size(); i++) { const v = x.get(i); if (isStr(v)) put(fn(L.str, stringBytes(P, v)), (d) => x.set(i, hexOf(P, d))); else walk(v); } } else if (x instanceof P.PDFStream) walk(x.dict);
  };
  let out = obj;
  if (isStr(obj)) put(fn(L.str, stringBytes(P, obj)), (d) => { out = hexOf(P, d); });
  else walk(obj);
  if (obj instanceof P.PDFRawStream) {
    const type = obj.dict.get(N('Type')), filters = obj.dict.lookup(N('Filter')), first = filters instanceof P.PDFArray ? filters.lookup(0) : filters;
    let method = type === N('Metadata') && !L.meta ? 'none' : type === N('EmbeddedFile') ? L.eff : L.stm, d = obj.contents;
    if (!sealing) {
      // /Crypt: a stream with a filter of its own (as a rule Identity: in clear). In a PDF without protection it has no place
      if (first === N('Crypt')) {
        const p = obj.dict.lookup(N('DecodeParms')), own = p instanceof P.PDFArray ? p.lookup(0) : p, nm = nameOf(P, own instanceof P.PDFDict ? own.lookup(N('Name')) : null) || 'Identity';
        method = L.filter(nm);
        if (filters instanceof P.PDFArray && filters.size() > 1) { filters.remove(0); if (p instanceof P.PDFArray) p.remove(0); else obj.dict.delete(N('DecodeParms')); } else { obj.dict.delete(N('Filter')); obj.dict.delete(N('DecodeParms')); }
      }
      // pdf-lib takes the line break before «endstream» away: when the length is written apart, a byte 13 of the data may go with it
      const len = obj.dict.lookup(N('Length')), n = len instanceof P.PDFNumber ? len.asNumber() : d.length;
      if (n === d.length + 1) d = cat(d, Uint8Array.of(13)); else if (n < d.length && d.length - n < 3) d = d.subarray(0, n);
    } else if (method === 'none' && L.stm !== 'none' && L.V >= 4) {
      // left in clear: it says so itself
      const f = filters instanceof P.PDFArray ? filters.asArray() : filters ? [filters] : [], p = obj.dict.lookup(N('DecodeParms')), ps = p instanceof P.PDFArray ? p.asArray() : p ? [p] : [];
      obj.dict.set(N('Filter'), ctx.obj([N('Crypt'), ...f]));
      obj.dict.set(N('DecodeParms'), ctx.obj([ctx.obj({ Type: 'CryptFilterDecodeParms', Name: 'Identity' }), ...f.map((_, i) => ps[i] || P.PDFNull)]));
    }
    put(fn(method, d), (x) => { out = P.PDFRawStream.of(obj.dict, x); });
  }
  if (later.length) await Promise.all(later);
  return out;
}

/** The objects as a file. packed: the small ones together in compressed streams (PDF 1.5). seal(ref, stream) encrypts those. */
async function write(P, ctx, { packed, version = '1.7', enc = null, ids = null, seal = null }) {
  const N = (k) => P.PDFName.of(k), text = latin, out = [], at = new Map();
  let size = 0;
  const add = (b) => { out.push(b); size += b.length; };
  const bytesOf = (o) => { const b = new Uint8Array(o.sizeInBytes()); o.copyBytesInto(b, 0); return b; };
  const put = (ref, o) => { at.set(ref.objectNumber, [1, size, ref.generationNumber]); add(text(`${ref.objectNumber} ${ref.generationNumber} obj\n`)); add(bytesOf(o)); add(text('\nendobj\n')); };
  add(text(`%PDF-${version}\n%`)); add(Uint8Array.of(226, 227, 207, 211, 10));
  const { Root, Info, ID } = ctx.trailerInfo, small = [];
  for (const [ref, o] of ctx.enumerateIndirectObjects()) {
    if (packed && ref !== enc && ref !== Root && !ref.generationNumber && !(o instanceof P.PDFStream) && !(o instanceof P.PDFInvalidObject)) small.push([ref, o]);
    else put(ref, o);
  }
  for (let i = 0; i < small.length; i += 100) {
    const part = small.slice(i, i + 100), ref = ctx.nextRef(), body = [];
    let off = 0;
    const heads = part.map(([r, o], j) => { const b = bytesOf(o); body.push(b, Uint8Array.of(10)); const h = `${r.objectNumber} ${off}`; off += b.length + 1; at.set(r.objectNumber, [2, ref.objectNumber, j]); return h; }).join(' ') + '\n';
    let s = ctx.flateStream(cat(text(heads), ...body), { Type: 'ObjStm', N: part.length, First: heads.length });
    if (seal) s = await seal(ref, s);
    put(ref, s);
  }
  const trailer = { Root, Info, ID: ids ? ctx.obj(ids.map((x) => hexOf(P, x))) : ID, Encrypt: enc || undefined };
  if (packed) {
    const ref = ctx.nextRef(), n = ref.objectNumber + 1, rows = new Uint8Array(n * 7), v = new DataView(rows.buffer);
    at.set(ref.objectNumber, [1, size, 0]);
    for (let i = 0; i < n; i++) { const [k, a, b] = at.get(i) || [0, 0, i ? 0 : 65535]; v.setUint8(i * 7, k); v.setUint32(i * 7 + 1, a); v.setUint16(i * 7 + 5, b); }
    const start = size;
    put(ref, ctx.flateStream(rows, { Type: 'XRef', Size: n, W: [1, 4, 2], ...trailer }));
    add(text(`startxref\n${start}\n%%EOF\n`));
  } else {
    const n = ctx.largestObjectNumber + 1, start = size, rows = ['xref', `0 ${n}`];
    for (let i = 0; i < n; i++) { const e = at.get(i); rows.push(e ? `${String(e[1]).padStart(10, '0')} ${String(e[2]).padStart(5, '0')} n ` : `0000000000 ${i ? '00000' : '65535'} f `); }
    add(text(rows.join('\n') + '\ntrailer\n')); add(bytesOf(ctx.obj({ Size: n, ...trailer }))); add(text(`\nstartxref\n${start}\n%%EOF\n`));
  }
  return cat(...out);
}

// ------------------------------------------------------------------ what the app uses

/** Does this PDF say it is encrypted? (a quick look at its bytes: /Encrypt is always in clear) */
export function maybeLocked(bytes) {
  for (let i = bytes.indexOf(69); i >= 0; i = bytes.indexOf(69, i + 1)) if (bytes[i - 1] === 47 && bytes[i + 1] === 110 && bytes[i + 2] === 99 && bytes[i + 3] === 114 && bytes[i + 4] === 121 && bytes[i + 5] === 112 && bytes[i + 6] === 116 && bytes[i + 7] !== 77) return true;
  return false;
}

/**
 * An encrypted PDF: {lock, open(password) → is it right?, plain() → its bytes without the protection}, or null when it has
 * none. Throws err_pdf_cert (it asks for a certificate), err_pdf_lock_kind (a protection of another program).
 */
export async function lockedPdf(bytes) {
  if (!maybeLocked(bytes)) return null;
  const P = await pdfLib(), N = (k) => P.PDFName.of(k), { ctx, list } = await read(P, bytes, true), encRef = ctx.trailerInfo.Encrypt, E = ctx.lookup(encRef);
  if (!(E instanceof P.PDFDict)) return null;
  const num = (d, k, def) => { const x = d?.lookup(N(k)); return x instanceof P.PDFNumber ? x.asNumber() : def; };
  const str = (k) => { const x = E.lookup(N(k)); return x instanceof P.PDFString || x instanceof P.PDFHexString ? stringBytes(P, x) : new Uint8Array(0); };
  const V = num(E, 'V', 0), R = num(E, 'R', 0);
  if (nameOf(P, E.lookup(N('Filter'))) !== 'Standard') throw err(/PubSec|PPKLite|PPKMS/i.test(nameOf(P, E.lookup(N('Filter')))) ? 'pdf_cert' : 'pdf_lock_kind');
  if (![1, 2, 4, 5, 6].includes(V) || R < 2 || R > 7) throw err('pdf_lock_kind');
  const CF = E.lookup(N('CF')), bits = num(E, 'Length', 40), filter = (nm) => {
    if (nm === 'Identity' || !nm) return 'none';
    const f = CF instanceof P.PDFDict ? CF.lookup(N(nm)) : null, how = nameOf(P, f instanceof P.PDFDict ? f.lookup(N('CFM')) : null);
    const m = { None: 'none', V2: 'rc4', AESV2: 'aes', AESV3: 'aes256', AESV4: 'gcm' }[how || 'None'];
    if (!m) throw err('pdf_lock_kind');
    return m;
  };
  const idArr = ctx.lookup(ctx.trailerInfo.ID), id0 = idArr instanceof P.PDFArray && idArr.size() ? idArr.lookup(0) : null, meta = E.lookup(N('EncryptMetadata'));
  const L = { V, R, P: num(E, 'P', -1) | 0, O: str('O'), U: str('U'), OE: str('OE'), UE: str('UE'), Perms: str('Perms'), meta: !(meta instanceof P.PDFBool) || meta.asBoolean(), id: id0 ? stringBytes(P, id0) : new Uint8Array(0), key: null, owner: false, pw: false };
  L.stm = V < 4 ? 'rc4' : filter(nameOf(P, E.lookup(N('StmF'))) || 'Identity');
  L.str = V < 4 ? 'rc4' : filter(nameOf(P, E.lookup(N('StrF'))) || 'Identity');
  L.eff = V < 4 ? 'rc4' : E.lookup(N('EFF')) ? filter(nameOf(P, E.lookup(N('EFF')))) : L.stm;
  // how long the key is: as it should be, then as the file says (some programs write it wrong, or in bytes)
  const said = (x) => (x < 40 ? x : x >> 3), cfl = CF instanceof P.PDFDict ? num(CF.lookup(N(nameOf(P, E.lookup(N('StmF'))) || 'StdCF')), 'Length', 0) : 0;
  L.sizes = [...new Set(V === 1 ? [5] : V === 4 ? [16, said(cfl), said(bits)] : [said(bits), 16, 5])].filter((n) => n >= 5 && n <= 16);
  if (R < 5 ? L.O.length < 32 || L.U.length < 16 : L.O.length < 48 || L.U.length < 48 || L.OE.length < 32 || L.UE.length < 32) throw err('bad_pdf');
  return {
    lock: L,
    async open(password) { const ok = await unlockWith(L, password); if (ok && password) L.pw = true; return ok; },
    async plain() {
      let packed = false;
      for (const it of list) {
        if (it.ref === encRef || it.obj instanceof P.PDFInvalidObject) continue;
        const o = await each(P, { ...L, filter }, ctx, it.ref, it.obj, (m, d) => turn(L, m, it.ref, d));
        if (it.box) { packed = true; ctx.delete(it.ref); await P.PDFObjectStreamParser.forStream(o).parseIntoContext(); } else ctx.assign(it.ref, o);
      }
      if (encRef instanceof P.PDFRef) ctx.delete(encRef);
      ctx.trailerInfo.Encrypt = undefined;
      L.signed = ctx.enumerateIndirectObjects().some(([, o]) => o instanceof P.PDFDict && o.get(N('ByteRange')));
      return write(P, ctx, { packed, version: versionOf(ctx) });
    },
  };
}
const versionOf = (ctx) => (/%PDF-(\d\.\d)/.exec(String(ctx.header)) || [])[1]?.replace(/^1\.[0-6]$/, '1.7') || '1.7';

/**
 * A PDF (in clear) protected as a lock says: the one of the PDF it comes from, with the same passwords and permissions (also
 * the ones nobody typed here), or a new one (newLock). The same bytes make the same file: SavDrive sees that nothing changed.
 */
export async function sealPdf(bytes, L) {
  const P = await pdfLib(), { ctx } = await read(P, bytes, false), V5 = L.V >= 5;
  let n = 0;
  const seed = (await sha(256, L.key, await sha(256, bytes))).slice(0, 16), iv = () => { const c = new Uint8Array(16); new DataView(c.buffer).setUint32(12, ++n); return cbc(seed, ZERO, c, false); };
  const seal = (ref, o) => each(P, L, ctx, ref, o, (m, d) => turn(L, m, ref, d, iv()), true);
  // V4 and later: the small objects go together in streams, encrypted as a whole
  const packed = L.V >= 4 && L.stm !== 'none' && L.str !== 'none';
  for (const [ref, o] of ctx.enumerateIndirectObjects()) {
    if (o instanceof P.PDFInvalidObject || (packed && !(o instanceof P.PDFStream) && !ref.generationNumber && ref !== ctx.trailerInfo.Root)) continue;
    ctx.assign(ref, await seal(ref, o));
  }
  let Pm = L.P, Perms = L.Perms;
  if (V5) {
    // the code of ISO/TS 32004 that some files carry is not made again: the permissions say it may be missing
    Pm |= 4096;
    if (Pm !== L.P || Perms.length < 16) { L.P = Pm; L.Perms = Perms = cbc(L.key, ZERO, permBlock(Pm, L.meta), false); }
    if (L.R === 6) { const root = ctx.lookup(ctx.trailerInfo.Root); if (root instanceof P.PDFDict && !root.get(P.PDFName.of('Extensions'))) root.set(P.PDFName.of('Extensions'), ctx.obj({ ADBE: { BaseVersion: '1.7', ExtensionLevel: 8 } })); }
  }
  const CFM = { rc4: 'V2', aes: 'AESV2', aes256: 'AESV3', gcm: 'AESV4' }, names = {}, CF = {};
  for (const m of [L.stm, L.str, L.eff]) if (m !== 'none' && !names[m]) { names[m] = Object.keys(names).length ? 'StdCF' + (Object.keys(names).length + 1) : 'StdCF'; CF[names[m]] = { AuthEvent: 'DocOpen', CFM: CFM[m], Length: V5 ? 32 : 16 }; }
  const D = { Filter: 'Standard', V: L.V, R: L.R, Length: L.key.length * 8, P: Pm, O: hexOf(P, L.O.slice(0, V5 ? 48 : 32)), U: hexOf(P, L.U.slice(0, V5 ? 48 : 32)) };
  if (V5) Object.assign(D, { OE: hexOf(P, L.OE.slice(0, 32)), UE: hexOf(P, L.UE.slice(0, 32)), Perms: hexOf(P, Perms.slice(0, 16)) });
  if (L.V >= 4) { Object.assign(D, { CF, StmF: names[L.stm] || 'Identity', StrF: names[L.str] || 'Identity' }); if (L.eff !== L.stm) D.EFF = names[L.eff] || 'Identity'; if (!L.meta) D.EncryptMetadata = false; }
  const enc = ctx.register(ctx.obj(D));
  return write(P, ctx, { packed, enc, ids: [L.id, iv()], version: L.V === 6 ? '2.0' : versionOf(ctx), seal });
}
const permBlock = (p, meta) => cat(le32(p), Uint8Array.of(255, 255, 255, 255), latin(meta ? 'T' : 'F'), latin('adb'), random(4));

/** The protections made here: [id, V, R, bytes of the key, method]. */
const KINDS = { 'aes-256': [5, 6, 32, 'aes256'], 'aes-128': [4, 4, 16, 'aes'], 'rc4-128': [2, 3, 16, 'rc4'], 'rc4-40': [1, 2, 5, 'rc4'] };
/** A new protection. user: the password that opens the PDF ('': none); owner: the one of the permissions ('': the same); may: {print, copy, change, notes}. */
export async function newLock({ user = '', owner = '', kind = 'aes-256', may = {} }) {
  const [V, R, n, how] = KINDS[kind], can = (k) => may[k] !== false;
  const P = (R === 2 ? 0xFFFFFFC0 : 0xFFFFF0C0 | 512) | (can('print') ? 4 | (R > 2 ? 2048 : 0) : 0) | (can('change') ? 8 | (R > 2 ? 1024 : 0) : 0) | (can('copy') ? 16 : 0) | (can('notes') ? 32 | (R > 2 ? 256 : 0) : 0);
  const L = { V, R, P: P | 0, meta: true, id: random(16), stm: how, str: how, eff: how, owner: true, pw: !!user, OE: new Uint8Array(0), UE: new Uint8Array(0), Perms: new Uint8Array(0), sizes: [n] };
  if (R === 6) {
    const u = utf(prep(user)), o = utf(prep(owner || user)), us = random(16), os = random(16);
    L.key = random(32);
    L.U = cat(await hash256(6, u, us.slice(0, 8)), us); L.UE = cbc(await hash256(6, u, us.slice(8)), ZERO, L.key, false);
    L.O = cat(await hash256(6, o, os.slice(0, 8), L.U), os); L.OE = cbc(await hash256(6, o, os.slice(8), L.U), ZERO, L.key, false);
    L.P |= 4096; L.Perms = cbc(L.key, ZERO, permBlock(L.P, true), false);
    return L;
  }
  const u = docBytes(user), o = docBytes(owner || user);
  if (!u || !o) throw err('pw_letters');
  const k = ownerKey(R, o, n);
  L.O = R === 2 ? rc4(k, padded(u)) : rounds(k, padded(u));
  L.key = oldKey(L, u, n);
  L.U = cat(oldU(L, L.key), new Uint8Array(16)).slice(0, 32);
  return L;
}
/** In words: 'AES-256', 'RC4 128 bit'… */
export const lockName = (L) => ({ aes: 'AES-128', aes256: L.R === 5 ? 'AES-256 (Acrobat 9)' : 'AES-256', gcm: 'AES-256-GCM' }[L.stm === 'none' ? L.eff : L.stm] || `RC4 ${L.key ? L.key.length * 8 : 128} bit`);
/** What the permissions allow: {print, copy, change, notes}. */
export const lockMay = (L) => ({ print: !!(L.P & 4), copy: !!(L.P & 16), change: !!(L.P & 8), notes: !!(L.P & 32) });
