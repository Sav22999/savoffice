/** The API, and the state of the app. */
import { getLang } from './i18n.js';

/**
 * user: the account (the same of SavSchedules, SavCalendar, SavDrive, SavReads…) · prefs: settings of SavPdfs ·
 * counts: how many recent files, favourites and bookmarks · open: the PDF just opened, kept in memory while the viewer
 * asks for it ({id, bytes, name}) · offline: the last answer came from the copy kept by the service worker
 */
export const S = { user: null, csrf: '', config: {}, prefs: null, counts: { recent: 0, starred: 0, bookmarks: 0 }, open: null, offline: false };

export async function api(r, body, query = {}) {
  const q = Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => `&${k}=${encodeURIComponent(v)}`).join('');
  const headers = { 'X-Lang': getLang() };
  if (body) { headers['Content-Type'] = 'application/json'; if (S.csrf) headers['X-CSRF-Token'] = S.csrf; }
  let res, d;
  try { res = await fetch(`api/?r=${r}${q}`, { method: body ? 'POST' : 'GET', headers, body: body ? JSON.stringify(body) : undefined, cache: 'no-store', keepalive: !!body && JSON.stringify(body).length < 60000 }); } catch { throw Object.assign(new Error('network'), { code: 'network' }); }
  S.offline = res.headers.get('X-SavOffice-Offline') === '1';
  try { d = await res.json(); } catch { throw Object.assign(new Error('server'), { code: 'server' }); }
  // two-step verification: its window (../../identity/twostep.js), then the answer of the sign-in as usual
  if (d.error === 'second_step' && window.Identity?.second) d = await window.Identity.second(d);
  if (!res.ok || (d.ok === false && d.error !== 'needs_signup')) throw Object.assign(new Error(d.error), { code: d.error || 'server', status: res.status, data: d });
  if (d.csrf) S.csrf = d.csrf;
  return d;
}

/** The counts of the places, as an answer of the API gives them: the side follows (event pdf-counts). */
export function setCounts(r) {
  if (!r?.counts) return;
  S.counts = r.counts;
  if ('space' in r) S.space = r.space; // the space of SavOffice (shared with SavDrive), when the answer has it
  dispatchEvent(new CustomEvent('pdf-counts'));
}

/** The address of the little picture of a file (it changes when the file does, so the browser keeps it meanwhile). */
export const thumbUrl = (f) => (f?.thumb ? `api/?r=pdf.thumb&id=${f.id}&v=${encodeURIComponent(f.updated || '')}` : null);

/** A size in bytes as people read it. */
export const bytes = (n) => { const u = ['B', 'KB', 'MB', 'GB']; let i = 0; n = +n || 0; while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; } return (i ? n.toFixed(n < 10 ? 1 : 0) : n) + ' ' + u[i]; };
