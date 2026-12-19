/** The API, and the state of the app. */
import { getLang } from './i18n.js';

/**
 * user: the account (the same of SavSchedules, SavDrive and every app of SavOffice) · prefs: settings of SavClasses ·
 * classes: the classes of the account for the home and the side (cls.home) · canCreate: it may make classes ·
 * loaded: classes read at least once
 */
export const S = { user: null, csrf: '', config: {}, prefs: null, classes: [], canCreate: false, loaded: false, offline: false };

export async function api(r, body, query = {}) {
  const q = Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => `&${k}=${encodeURIComponent(v)}`).join('');
  const headers = { 'X-Lang': getLang() };
  if (body) { headers['Content-Type'] = 'application/json'; if (S.csrf) headers['X-CSRF-Token'] = S.csrf; }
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

/** The classes of the account, read again: the side follows (event cls-home). */
export async function loadHome() {
  const r = await api('cls.home');
  S.classes = r.classes || [];
  S.canCreate = !!r.canCreate;
  S.prefs = r.prefs && !Array.isArray(r.prefs) ? r.prefs : {};
  try { localStorage.setItem('savclasses-prefs', JSON.stringify(S.prefs)); } catch { /* private mode */ }
  S.loaded = true;
  dispatchEvent(new CustomEvent('cls-home'));
  return r;
}

/** One file sent to a class (the bytes as the body): {fid, name, type, bytes}. onprogress(0..1) while it goes. */
export function upload(cid, file, onprogress) {
  return new Promise((res, rej) => {
    const x = new XMLHttpRequest();
    x.open('POST', `api/?r=cls.file.put&cid=${encodeURIComponent(cid)}&name=${encodeURIComponent(file.name || 'file')}`);
    x.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
    x.setRequestHeader('X-CSRF-Token', S.csrf);
    x.setRequestHeader('X-Lang', getLang());
    x.upload.onprogress = (e) => { if (e.lengthComputable) onprogress?.(e.loaded / e.total); };
    x.onload = () => { let d = null; try { d = JSON.parse(x.responseText); } catch { /* not JSON */ } if (x.status < 300 && d?.ok) res(d.file); else rej(Object.assign(new Error(d?.error || 'server'), { code: d?.error || (x.status === 413 ? 'cls_file_big' : 'server') })); };
    x.onerror = () => rej(Object.assign(new Error('network'), { code: 'network' }));
    x.send(file);
  });
}

/** The address of a file of a class (dl: downloaded rather than opened). */
export const fileUrl = (fid, dl) => `api/?r=cls.file&f=${encodeURIComponent(fid)}${dl ? '&dl=1' : ''}`;

/** A file made here, downloaded. */
export function download(blob, name) {
  const u = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = u; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 60000);
}
/** Bytes as a person reads them. */
export const size = (n) => { const u = ['B', 'KB', 'MB', 'GB']; let i = 0; while (n >= 1024 && i < 3) { n /= 1024; i++; } return `${i ? n.toFixed(n < 10 ? 1 : 0) : n} ${u[i]}`; };
/** A class of the account by its cid (from the home). */
export const classOf = (cid) => S.classes.find((c) => c.cid === cid) || null;
