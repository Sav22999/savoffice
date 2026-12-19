/** The API, and the state of the app. */
import { getLang, t } from './i18n.js';

/**
 * user: the account (the same of SavSchedules, SavCalendar and SavForms) · prefs: settings of SavInvites · events: the
 * invitations of the account (without their picture and settings) · the addresses of the other apps
 */
export const S = { user: null, csrf: '', config: {}, prefs: {}, events: [], calendarUrl: '../savcalendar/', schedulesUrl: '../savschedules/', splitsUrl: '../savsplits/', mailUrl: '../savmail/', appUrl: '', ready: false };

export async function api(r, body, query = {}) {
  const q = Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => `&${k}=${encodeURIComponent(v)}`).join('');
  const headers = { 'X-Lang': getLang() };
  if (body) { headers['Content-Type'] = 'application/json'; if (S.csrf) headers['X-CSRF-Token'] = S.csrf; }
  let res, d;
  try { res = await fetch(`api/?r=${r}${q}`, { method: body ? 'POST' : 'GET', headers, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' }); } catch { throw Object.assign(new Error('network'), { code: 'network' }); }
  try { d = await res.json(); } catch { throw Object.assign(new Error('server'), { code: 'server' }); }
  // two-step verification: its window (../../identity/twostep.js), then the answer of the sign-in as usual
  if (d.error === 'second_step' && window.Identity?.second) d = await window.Identity.second(d);
  if (!res.ok || (d.ok === false && d.error !== 'needs_signup')) throw Object.assign(new Error(d.error), { code: d.error || 'server', status: res.status, data: d });
  if (d.csrf) S.csrf = d.csrf;
  return d;
}

/** The invitations of the account again from the server. */
export async function loadEvents() {
  const r = await api('inv.list');
  S.events = r.events;
  S.ready = true;
}
/** An invitation changed on the server: the copy in the list follows (a new one goes first). */
export function keep(e) {
  if (!e) return;
  const brief = { ...e };
  for (const k of ['descr', 'parts', 'theme', 'settings', 'weather', 'address', 'lat', 'lng']) delete brief[k];
  if (e.theme) Object.assign(brief, { kind: e.theme.kind, color: e.theme.color, bg: e.theme.bg, pattern: e.theme.pattern }); // the look of its card in the list
  const i = S.events.findIndex((x) => x.id === e.id);
  if (i >= 0) S.events[i] = { ...S.events[i], ...brief }; else S.events.unshift(brief);
}
export const drop = (id) => { S.events = S.events.filter((x) => x.id !== id); };
/** To the trash, with Undo in the message (back where it was); after(): draw again. */
export async function toTrash(e, after = () => {}) {
  keep((await api('inv.trash', { id: e.id })).event);
  after();
  const { toast, btn } = await import('./ui.js'); // ui.js is loaded by then; imported here so store.js stays free of it
  const undo = btn(t('undo'), { size: 'sm', appearance: 'ghost', onclick: async () => { keep((await api('inv.restore', { id: e.id })).event); after(); } });
  toast(t('trashed'), 'neutral', { action: undo });
}
const base = () => S.appUrl || new URL('./', location.href.split('#')[0].split('?')[0]).href;
/** The link to share: the server writes the preview of the invitation for chats and social networks. */
export const shareLink = (id) => base() + '?i=' + id;
/** The address of the invitation inside the app (no preview needed). */
export const inviteHash = (id, token) => '#/i/' + id + (token ? '/g/' + token : '');

/** The secret links of the answers given from this browser, by invitation: the guest finds their answer again. */
export const myToken = (id) => { try { return JSON.parse(localStorage.getItem('savinvites-mine') || '{}')[id] || ''; } catch { return ''; } };
export function keepToken(id, token) {
  try {
    const all = JSON.parse(localStorage.getItem('savinvites-mine') || '{}');
    if (token) all[id] = token; else delete all[id];
    localStorage.setItem('savinvites-mine', JSON.stringify(all));
  } catch { /* private mode */ }
}
