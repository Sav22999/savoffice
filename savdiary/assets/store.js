/** The API, and the state of the app. */
import { getLang } from './i18n.js';

/**
 * user: the account (the same of SavSchedules, SavDrive and every app of SavOffice) · prefs: settings of SavDiary ·
 * setup: the key of the diary is known to the server (dy_profiles.proof) · raw: the pages as the server keeps them
 * (uid -> {uid, data, rev, created, updated, trashed}, data encrypted) · items: the same pages opened (only while the Vault is
 * open: uid -> {uid, rev, created, updated, trashed, page} or {…, bad: true}) · space: the bytes of photos used and allowed ·
 * offline: the last answer came from the copy kept by the service worker · filter: what the list of the diary shows (diary.js)
 */
export const S = { user: null, csrf: '', config: {}, prefs: null, setup: false, raw: new Map(), items: new Map(), max: 20000, trashDays: 30, perPage: 8, space: { used: 0, total: 0 }, offline: false, loaded: false, filter: {} };

/** The proof of the open Vault, sent with every change of the diary (set by vault.js). */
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
  if (d.space) S.space = d.space;
  return d;
}

/** The encrypted bytes of a photo (or of its small copy). */
export async function photoBytes(uid, size) {
  let res;
  try { res = await fetch(`api/?r=dy.photo&uid=${encodeURIComponent(uid)}&size=${size}`, { headers: { 'X-Lang': getLang() } }); } catch { throw Object.assign(new Error('network'), { code: 'network' }); }
  if (!res.ok) throw Object.assign(new Error('photo'), { code: res.status === 404 ? 'photo_gone' : 'server' });
  return new Uint8Array(await res.arrayBuffer());
}

// ------------------------------------------------------------------ the pages, as the server keeps them

/** Every page of the account, read again (encrypted): the side follows (event dy-counts). */
export async function loadRaw() {
  const r = await api('dy.init');
  S.prefs = r.prefs && !Array.isArray(r.prefs) ? r.prefs : {};
  try { localStorage.setItem('savdiary-prefs', JSON.stringify(S.prefs)); } catch { /* private mode */ }
  S.setup = !!r.setup;
  S.max = r.max || 20000;
  S.trashDays = r.trashDays || 30;
  S.perPage = r.photos || 8;
  S.raw = new Map(r.items.map((x) => [x.uid, x]));
  S.loaded = true;
  return r;
}
/** Pages the server answered with (a change, a restore…): kept in raw. */
export const keepRaw = (list) => { for (const x of list || []) S.raw.set(x.uid, x); };

/** How many pages in each place, for the side and the bar at the bottom. */
export function counts() {
  let all = 0, trash = 0, fav = 0;
  for (const x of S.raw.values()) { if (x.trashed) trash++; else all++; }
  for (const x of S.items.values()) if (!x.trashed && x.page?.fav) fav++;
  return { diary: all, favs: fav, trash };
}
export const tellCounts = () => dispatchEvent(new CustomEvent('dy-counts'));

/** The pages opened and kept (not in the trash, nor unreadable). */
export const pages = () => [...S.items.values()].filter((x) => !x.trashed && x.page);

/** A file made here, downloaded. */
export function download(blob, name) {
  const u = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = u; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 60000);
}
/** Bytes as a person reads them. */
export const size = (n) => { const u = ['B', 'KB', 'MB', 'GB']; let i = 0; while (n >= 1024 && i < 3) { n /= 1024; i++; } return `${i ? n.toFixed(n < 10 ? 1 : 0) : n} ${u[i]}`; };
