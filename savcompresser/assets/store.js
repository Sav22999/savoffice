/** The API, and the state of the app. */
import { getLang } from './i18n.js';

/**
 * user: the account (the same of SavSchedules, SavDrive and every app of SavOffice) · prefs: settings of SavCompresser ·
 * counts: how many compressions of each kind are in the history · totals: the running total of the account (files made
 * smaller, their sizes before and after, since when; it stays when the history is emptied) · space: the space of SavDrive ·
 * queue: the files waiting, compressing or compressed on the page of the compressor (kept while the app is open) ·
 * offline: the last answer came from the copy kept by the service worker
 */
export const S = { user: null, csrf: '', config: {}, prefs: null, counts: { all: 0, pdf: 0, image: 0, video: 0, audio: 0, document: 0 }, totals: null, space: null, queue: [], offline: false };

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

/** The counts of the history, as an answer of the API gives them: the side follows (event cp-counts). */
export function setCounts(r) {
  if (!r?.counts) return;
  S.counts = r.counts;
  if (r.totals) S.totals = r.totals;
  if ('space' in r) S.space = r.space; // the space of SavOffice (shared with SavDrive), when the answer has it
  dispatchEvent(new CustomEvent('cp-counts'));
}

/** A size in bytes as people read it (1,5 MB in Italian). */
export const bytes = (n) => sizeParts(n).join(' ');
/** The same, as [number, unit] (the number written for the language): for a figure shown large with its unit smaller. */
export const sizeParts = (n) => { const u = ['B', 'KB', 'MB', 'GB', 'TB']; let i = 0; n = +n || 0; while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; } const s = i ? n.toFixed(n < 10 ? 1 : 0) : String(Math.round(n)); return [getLang() === 'it' ? s.replace('.', ',') : s, u[i]]; };
/** A time in milliseconds as people read it: 0,8 s · 12 s · 3 min 05 s. */
export const took = (ms) => { const s = ms / 1000; if (s < 10) return (Math.round(s * 10) / 10).toString().replace('.', getLang() === 'it' ? ',' : '.') + ' s'; if (s < 60) return Math.round(s) + ' s'; return Math.floor(s / 60) + ' min ' + String(Math.round(s % 60)).padStart(2, '0') + ' s'; };
