/**
 * End to end: what travels between two people. Web Crypto only.
 *
 *   - The key of two people: ECDH (P-256) of the private key of one and the public key of the other, the same on both
 *     sides and nowhere else; HKDF-SHA-256 with both SavChats IDs (in order) turns it into an AES-256-GCM key. Only the two
 *     of them can make it, so an envelope that opens was surely written by the other one.
 *   - An envelope: a random nonce, its JSON padded to 256 bytes (the length tells little), "from>to" as associated data
 *     (an envelope given to somebody else, or sent back, does not open).
 *   - A file: a random AES-256-GCM key of its own, written only inside the message; the file encrypted in pieces of 2 MB,
 *     each with its nonce and its number as associated data (pieces swapped or cut do not open).
 *   - The fingerprint of a key: the first 16 bytes of its SHA-256, shown in 8 groups; the QR code of the profile carries the
 *     ID and the whole hash, so a scan checks the key as it is.
 */
import { S } from './store.js';
import { V } from '../../savdrive/assets/vaultcore.js';
import { b64, b64u, rand, subtle, unb64 } from './vault.js';

const te = new TextEncoder(), td = new TextDecoder();
const pairs = new Map(); // "ID|pub" -> AES key (only while the Vault is open)
addEventListener('ch-lock', () => pairs.clear());

async function pairKey(id, pub) {
  const k = id + '|' + pub;
  if (pairs.has(k)) return pairs.get(k);
  const them = await subtle.importKey('spki', unb64(pub), { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const bits = await subtle.deriveBits({ name: 'ECDH', public: them }, V.K.priv, 256);
  const base = await subtle.importKey('raw', bits, 'HKDF', false, ['deriveKey']);
  const ids = [S.me.id, id].sort().join('|');
  const key = await subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: te.encode('savchats-pair-v1|' + ids) }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  pairs.set(k, key);
  return key;
}

/** An envelope for another person (their ID and public key): base64. */
export async function sealFor(id, pub, obj) {
  let json = JSON.stringify(obj);
  json += ' '.repeat((256 - (te.encode(json).length % 256)) % 256);
  const iv = rand(12);
  const ct = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv, additionalData: te.encode(`savchats-env-v1|${S.me.id}>${id}`) }, await pairKey(id, pub), te.encode(json)));
  const out = new Uint8Array(12 + ct.length);
  out.set(iv); out.set(ct, 12);
  return b64(out);
}
/** An envelope from another person opened: its object, or null when it does not open (another key, changed on the way). */
export async function openFrom(id, pub, data) {
  try {
    const u = unb64(data);
    const pt = await subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12), additionalData: te.encode(`savchats-env-v1|${id}>${S.me.id}`) }, await pairKey(id, pub), u.subarray(12));
    return JSON.parse(td.decode(pt));
  } catch { return null; }
}

// ------------------------------------------------------------------ files

export const PIECE = 2 * 1024 * 1024;
const fileAad = (n) => te.encode('savchats-file-v1|' + n);
/** A new key for a file: the key to use, and its bytes in base64 for the message. */
export async function fileKey() {
  const raw = rand(32);
  return { key: await subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']), b64: b64(raw) };
}
export const keyOf = (s) => subtle.importKey('raw', unb64(s), 'AES-GCM', false, ['decrypt']);
/** Piece n of a file, encrypted. */
export async function sealPiece(key, n, bytes) {
  const iv = rand(12), ct = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv, additionalData: fileAad(n) }, key, bytes));
  const out = new Uint8Array(12 + ct.length);
  out.set(iv); out.set(ct, 12);
  return out;
}
export async function openPiece(key, n, u) {
  return new Uint8Array(await subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12), additionalData: fileAad(n) }, key, u.subarray(12)));
}

// ------------------------------------------------------------------ fingerprints

/** The SHA-256 of a public key, in base64url (what the QR code of a profile carries). */
export const keyHash = async (pub) => b64u(new Uint8Array(await subtle.digest('SHA-256', unb64(pub))));
/** The fingerprint of a public key as people compare it: 8 groups of 4. */
export async function fingerprint(pub) {
  if (!pub) return '';
  const h = new Uint8Array(await subtle.digest('SHA-256', unb64(pub))).subarray(0, 16);
  return [...h].map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase().match(/.{4}/g).join(' ');
}
/** A random id of a message (or of a group): 16 characters. */
export const newId = () => b64u(rand(12));

// ------------------------------------------------------------------ franking (reports that can be checked)

/**
 * Message franking, as Messenger does it: a report can prove that a message is really what its sender sent, while the
 * server still reads nothing. The browser that sends a message makes a random key (fk, 32 bytes) and puts it inside the
 * envelope; outside it, the commitment cm = HMAC-SHA-256(fk, body), body being frankBody() of what this person gets
 * (who sends, who gets it, the id, the time, the words, the names, kinds, sizes and the SHA-256 of the previews of its
 * files: never a key of a file, nor the single-use link of an invitation). cm alone says nothing of the message (its key is
 * random). The server signs cm with who sent it, who gets it and when (ch.send, ch.poll: fr.tag), the browser that gets
 * the message checks cm against what it opened and keeps body, fk and the signed cm with the message, sealed in the archive.
 * Only when that person reports the message does the server see them: it recomputes cm from body and fk, checks its own
 * signature, and the administrators read the message as verified. A message without them (sent by an older SavChats)
 * is shown as not verifiable.
 */
const unb64u = (s) => unb64(String(s).replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (String(s).length % 4)) % 4));
const sha = async (s) => b64u(new Uint8Array(await subtle.digest('SHA-256', te.encode(s))));
export const frankKey = () => b64u(rand(32));
export async function frankBody(o, from, to) {
  const list = Array.isArray(o.album) && o.album.length > 1 ? o.album : o.file ? [o.file] : [];
  const files = [];
  for (const f of list.slice(0, 20)) files.push({ name: String(f?.name || '').slice(0, 200), mime: String(f?.mime || f?.type || ''), size: Math.max(0, +f?.size || 0), th: typeof f?.thumb === 'string' && f.thumb ? await sha(f.thumb) : '' });
  const b = { v: 1, from, to, mid: String(o.mid || ''), at: Math.max(0, Math.round(+o.at || 0)), t: String(o.t || 'text'), text: o.t === 'inv' ? '' : String(o.text || '').slice(0, 20000) };
  if (files.length) b.files = files;
  if (o.poll && typeof o.poll === 'object') b.poll = { q: String(o.poll.q || ''), opts: (Array.isArray(o.poll.opts) ? o.poll.opts : []).map((x) => String(x?.text || '')) };
  if (o.loc && typeof o.loc === 'object') b.loc = { lat: +o.loc.lat || 0, lon: +o.loc.lon || 0, name: String(o.loc.name || '') };
  if (o.card && typeof o.card === 'object') b.card = String(o.card.title || o.card.name || '');
  if (o.inv && typeof o.inv === 'object') b.inv = String(o.inv.title || '');
  return JSON.stringify(b);
}
export async function frankCommit(fk, body) {
  const k = await subtle.importKey('raw', unb64u(fk), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64u(new Uint8Array(await subtle.sign('HMAC', k, te.encode(body))));
}
/** The SHA-256 of a preview, as frankBody puts it (the server checks a preview sent with a report against it). */
export const thumbHash = sha;
