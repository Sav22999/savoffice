/** The API, and the state of the app. */
import { getLang } from './i18n.js';

/** user: the account (the same of SavSchedules and SavCalendar) · dg: settings of the diagrams · diagrams: the list of the home */
export const S = { user: null, csrf: '', config: {}, dg: null, diagrams: [], clip: '', trashDays: 30, pendingFile: null };

/**
 * Without an account (SavOffice.guest): the diagrams of this visit, only in memory while the page is open (nothing goes to
 * the server or to this browser). guest-<hex> → { id, title, settings, list }.
 */
export const guests = new Map();
export const isGuest = (id) => String(id || '').startsWith('guest-');
export const guestId = () => 'guest-' + Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('');

export async function api(r, body, query = {}) {
  const q = Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => `&${k}=${encodeURIComponent(v)}`).join('');
  const headers = { 'X-Lang': getLang() };
  if (body) { headers['Content-Type'] = 'application/json'; if (S.csrf) headers['X-CSRF-Token'] = S.csrf; }
  let res, d;
  try { res = await fetch(`api/?r=${r}${q}`, { method: body ? 'POST' : 'GET', headers, body: body ? JSON.stringify(body) : undefined, cache: 'no-store', keepalive: !!body && JSON.stringify(body).length < 60000 }); } catch { throw Object.assign(new Error('network'), { code: 'network' }); }
  try { d = await res.json(); } catch { throw Object.assign(new Error('server'), { code: res.status === 413 ? 'diagram_big' : 'server' }); }
  // two-step verification: its window (../../identity/twostep.js), then the answer of the sign-in as usual
  if (d.error === 'second_step' && window.Identity?.second) d = await window.Identity.second(d);
  if (!res.ok || (d.ok === false && d.error !== 'needs_signup')) throw Object.assign(new Error(d.error), { code: d.error || 'server', status: res.status, data: d });
  if (d.csrf) S.csrf = d.csrf;
  return d;
}
