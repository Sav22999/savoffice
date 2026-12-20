/** The API, and the state of the app. */
import { getLang } from './i18n.js';

/**
 * user: the account (the same of SavSchedules, SavDrive and every app of SavOffice) · setup: the keys of SavChats exist
 * (ch_profiles) · me: {id, pub, keybox}: the SavChats ID, the public key, the private key encrypted with the Vault ·
 * prefs: the settings, opened from the archive (kind s) · raw: the settings, contacts and chats as the server keeps them
 * (uid -> {id, uid, kind, data, rev, mark…}, data encrypted) · contacts: the contacts opened (SavChats ID -> contact) ·
 * convs: the chats opened (uid -> chat) · last: the last message of every chat (uid of the chat -> message) · unread: how
 * many messages of a chat are not read yet (uid -> n) · msgs: the messages of the chats opened (uid -> {list, more}) ·
 * typing: who is writing in a chat now (uid -> {SavChats ID: until}) · limits, space: what the server allows, the bytes of
 * files sent · offline: the last answer came from the copy kept by the service worker
 */
export const S = {
  user: null, csrf: '', config: {}, setup: false, me: null, prefs: {}, raw: new Map(), contacts: new Map(), convs: new Map(), last: new Map(), unread: new Map(),
  msgs: new Map(), typing: new Map(), presence: new Map(), limits: { group: 64, file: 104857600, part: 4194304 }, space: { used: 0, total: 0 }, skew: 0, offline: false, loaded: false, open: null,
};

/** The proof of the open Vault, sent with every change (set by vault.js). */
let proofOf = () => '';
export const setProof = (f) => { proofOf = f; };
export const proof = () => proofOf();

const err = (code, extra = {}) => Object.assign(new Error(code), { code, ...extra });

export async function api(r, body, query = {}) {
  const q = Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => `&${k}=${encodeURIComponent(v)}`).join('');
  const headers = { 'X-Lang': getLang() };
  if (body) { headers['Content-Type'] = 'application/json'; if (S.csrf) headers['X-CSRF-Token'] = S.csrf; const p = proofOf(); if (p) headers['X-Auth-Proof'] = p; }
  let res, d;
  try { res = await fetch(`api/?r=${r}${q}`, { method: body ? 'POST' : 'GET', headers, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' }); } catch { throw err('network'); }
  S.offline = res.headers.get('X-SavOffice-Offline') === '1';
  try { d = await res.json(); } catch { throw err('server'); }
  // two-step verification: its window (../../identity/twostep.js), then the answer of the sign-in as usual
  if (d.error === 'second_step' && window.Identity?.second) d = await window.Identity.second(d);
  if (!res.ok || (d.ok === false && d.error !== 'needs_signup')) throw err(d.error || 'server', { status: res.status, data: d });
  if (d.csrf) S.csrf = d.csrf;
  if (d.space) S.space = d.space;
  return d;
}

/** A piece of a file, sent as it is (encrypted bytes). */
export async function putPart(uid, n, bytes) {
  let res, d;
  try { res = await fetch(`api/?r=ch.file.part&uid=${encodeURIComponent(uid)}&n=${n}`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'X-CSRF-Token': S.csrf, 'X-Auth-Proof': proofOf(), 'X-Lang': getLang() }, body: bytes, cache: 'no-store' }); } catch { throw err('network'); }
  try { d = await res.json(); } catch { throw err('server'); }
  if (!res.ok || d.ok === false) throw err(d.error || 'server');
  if (d.space) S.space = d.space;
  return d;
}
/** A piece of a file, as the server keeps it (encrypted), and how many pieces it has. */
export async function getPart(uid, n) {
  let res;
  try { res = await fetch(`api/?r=ch.file&uid=${encodeURIComponent(uid)}&n=${n}`, { headers: { 'X-Lang': getLang() } }); } catch { throw err('network'); }
  if (!res.ok) throw err(res.status === 404 ? 'ch_file_gone' : 'server');
  return { bytes: new Uint8Array(await res.arrayBuffer()), parts: +res.headers.get('X-Parts') || 1 };
}

// ------------------------------------------------------------------ the clock of the server

/** Now on the clock of the server (the time of a message is the same for everybody, whatever the clock of a device). */
export const now = () => Date.now() + S.skew;
export function setSkew(serverMs, t0, t1) {
  if (!serverMs || S.offline || t1 - t0 > 5000) return;
  const d = Math.round(serverMs - (t0 + t1) / 2);
  S.skew = Math.abs(d) < 2000 || Math.abs(d) > 86400000 ? 0 : d;
}

/** Every chat with unread messages, for the side, the title and the bar at the bottom. */
export const unreadTotal = () => { let n = 0; for (const [k, v] of S.unread) { const c = S.convs.get(k); if (c && !c.muted && !c.trashed) n += v; } return n; }; // a chat in the trash counts for nothing
export const tell = (what = 'all') => dispatchEvent(new CustomEvent('ch-change', { detail: what }));

/** A file made here, downloaded. */
export function download(blob, name) {
  const u = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = u; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 60000);
}
/** Bytes as a person reads them. */
export const size = (n) => { const u = ['B', 'KB', 'MB', 'GB']; let i = 0; while (n >= 1024 && i < 3) { n /= 1024; i++; } return `${i ? n.toFixed(n < 10 ? 1 : 0) : n} ${u[i]}`; };
