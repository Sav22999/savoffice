/** The API, and the state of the app. */
import { getLang } from './i18n.js';

/**
 * user: the account (the same of SavSchedules, SavDrive and every app of SavOffice) · prefs: settings of SavAuthenticator ·
 * setup: the key of the codes is known to the server (au_profiles.proof) · raw: the codes as the server keeps them
 * (uid -> {uid, data, rev, created, updated, trashed}, data encrypted) · items: the same codes opened (only while the Vault is
 * open: uid -> {uid, rev, created, updated, trashed, code} or {…, bad: true}) · skew: how far the clock of this device is
 * from the one of the server, in milliseconds · offline: the last answer came from the copy kept by the service worker
 */
export const S = { user: null, csrf: '', config: {}, prefs: null, setup: false, raw: new Map(), items: new Map(), max: 1000, trashDays: 30, skew: 0, offline: false, loaded: false };

/** The proof of the open Vault, sent with every change of the codes (set by vault.js). */
let proofOf = () => '';
export const setProof = (f) => { proofOf = f; };

export async function api(r, body, query = {}) {
  const q = Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => `&${k}=${encodeURIComponent(v)}`).join('');
  const headers = { 'X-Lang': getLang() };
  if (body) { headers['Content-Type'] = 'application/json'; if (S.csrf) headers['X-CSRF-Token'] = S.csrf; const p = proofOf(); if (p) headers['X-Auth-Proof'] = p; }
  let res, d;
  try { res = await fetch(`api/?r=${r}${q}`, { method: body ? 'POST' : 'GET', headers, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' }); } catch { throw Object.assign(new Error('network'), { code: 'network' }); }
  S.offline = res.headers.get('X-SavOffice-Offline') === '1';
  try { d = await res.json(); } catch { throw Object.assign(new Error('server'), { code: 'server' }); }
  // two-step verification: its window (../../identity/twostep.js), then the answer of the sign-in as usual
  if (d.error === 'second_step' && window.Identity?.second) d = await window.Identity.second(d);
  if (!res.ok || (d.ok === false && d.error !== 'needs_signup')) throw Object.assign(new Error(d.error), { code: d.error || 'server', status: res.status, data: d });
  if (d.csrf) S.csrf = d.csrf;
  return d;
}

// ------------------------------------------------------------------ the clock

const SKEW = 'savauthenticator-skew';
try { S.skew = +localStorage.getItem(SKEW) || 0; } catch { /* private mode */ }
/** Now, in milliseconds, on the clock of the server: the codes are right even when the clock of this device is off. */
export const now = () => Date.now() + S.skew;
/**
 * The clock of this device compared with the server (the answer of au.init carries its time): a difference under 3 seconds
 * is the time the answer took, not a clock that is off. Kept in this browser for the times without a connection.
 */
export function setSkew(serverMs, t0, t1) {
  if (!serverMs || S.offline || t1 - t0 > 5000) return;
  const d = Math.round(serverMs - (t0 + t1) / 2);
  S.skew = Math.abs(d) < 3000 || Math.abs(d) > 86400000 ? 0 : d;
  try { localStorage.setItem(SKEW, String(S.skew)); } catch { /* private mode */ }
}

// ------------------------------------------------------------------ the codes, as the server keeps them

/** Every code of the account, read again (encrypted): the side follows (event au-counts). */
export async function loadRaw() {
  const t0 = Date.now(), r = await api('au.init'), t1 = Date.now();
  S.prefs = r.prefs && !Array.isArray(r.prefs) ? r.prefs : {};
  try { localStorage.setItem('savauthenticator-prefs', JSON.stringify(S.prefs)); } catch { /* private mode */ }
  S.setup = !!r.setup;
  S.max = r.max || 1000;
  S.trashDays = r.trashDays || 30;
  setSkew(r.now, t0, t1);
  S.raw = new Map(r.items.map((x) => [x.uid, x]));
  S.loaded = true;
  return r;
}
/** Codes the server answered with (a change, a restore…): kept in raw. */
export const keepRaw = (list) => { for (const x of list || []) S.raw.set(x.uid, x); };

/** How many codes in each place, for the side and the bar at the bottom. */
export function counts() {
  let all = 0, trash = 0, fav = 0;
  for (const x of S.raw.values()) { if (x.trashed) trash++; else all++; }
  for (const x of S.items.values()) if (!x.trashed && x.code?.fav) fav++;
  return { codes: all, favs: fav, trash };
}
export const tellCounts = () => dispatchEvent(new CustomEvent('au-counts'));

// ------------------------------------------------------------------ used most (only in this browser)

const USED = 'savauthenticator-used';
const usedAll = () => { try { return JSON.parse(localStorage.getItem(USED) || '{}'); } catch { return {}; } };
/** How many times a code was copied here, and when last: the order «Used most» (never sent anywhere). */
export const used = (uid) => usedAll()[uid] || [0, 0];
export function markUsed(uid) {
  const all = usedAll(), [n] = all[uid] || [0, 0];
  all[uid] = [n + 1, Date.now()];
  try { localStorage.setItem(USED, JSON.stringify(all)); } catch { /* private mode */ }
}
export const forgetUsed = () => { try { localStorage.removeItem(USED); } catch { /* private mode */ } };

/** A file made here, downloaded. */
export function download(blob, name) {
  const u = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = u; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 60000);
}
