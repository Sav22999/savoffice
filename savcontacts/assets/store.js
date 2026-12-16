/** The API, and the state of the app. */
import { getLang } from './i18n.js';

/**
 * user: the account (the same of SavSchedules, SavCalendar, SavTasks, SavMail…) · prefs: settings of SavContacts ·
 * contacts: every contact of the account (without photos: con.photo) · groups: its groups · trash: how many in the trash
 */
export const S = { user: null, csrf: '', config: {}, prefs: {}, contacts: [], groups: [], trash: 0, ready: false, pendingFile: null, since: '' };

export async function api(r, body, query = {}) {
  const q = Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => `&${k}=${encodeURIComponent(v)}`).join('');
  const headers = { 'X-Lang': getLang() };
  if (body) { headers['Content-Type'] = 'application/json'; if (S.csrf) headers['X-CSRF-Token'] = S.csrf; }
  let res, d;
  try { res = await fetch(`api/?r=${r}${q}`, { method: body ? 'POST' : 'GET', headers, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' }); } catch { throw Object.assign(new Error('network'), { code: 'network' }); }
  try { d = await res.json(); } catch { throw Object.assign(new Error('server'), { code: res.status === 413 ? 'file_big' : 'server' }); }
  // two-step verification: its window (../../identity/twostep.js), then the answer of the sign-in as usual
  if (d.error === 'second_step' && window.Identity?.second) d = await window.Identity.second(d);
  if (!res.ok || (d.ok === false && d.error !== 'needs_signup')) throw Object.assign(new Error(d.error), { code: d.error || 'server', status: res.status, data: d });
  if (d.csrf) S.csrf = d.csrf;
  // a contact changed: told to the other apps of SavOffice open in this browser (SavPhotos takes the new names at once)
  if (body && /^con\.(contact|bulk|merge)/.test(r)) try { contactsTabs?.postMessage({ r }); } catch { /* closed */ }
  return d;
}
const contactsTabs = 'BroadcastChannel' in self ? new BroadcastChannel('savoffice-contacts') : null;

/**
 * Contacts merged (the first kept, the others to the trash): the people of SavPhotos linked to the others are linked to
 * the one kept (SavDrive, the same session). Nothing when SavPhotos is not used.
 */
export async function relinkPhotos(from, into) {
  try {
    const D = '../savdrive/api/';
    const me = await fetch(D + '?r=auth.me', { cache: 'no-store', credentials: 'same-origin' }).then((x) => x.json());
    if (!me?.csrf) return;
    await fetch(D + '?r=photos.contacts.relink', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': me.csrf }, body: JSON.stringify({ from, into }), cache: 'no-store', credentials: 'same-origin' });
  } catch { /* SavPhotos not there */ }
}

/** Everything the app shows: settings, groups, contacts. */
export async function loadAll() {
  const r = await api('con.init');
  S.prefs = r.prefs && !Array.isArray(r.prefs) ? r.prefs : {};
  S.groups = r.groups.map((g) => ({ id: g.gid, name: g.name, color: g.color }));
  S.contacts = r.contacts;
  S.trash = r.trash;
  S.since = r.now || '';
  S.ready = true;
  return S;
}
/**
 * What changed on the other devices (and in the other apps) since the last time: the contacts arrive, change or go, the
 * groups and the count of the trash follow. True when something is different here.
 */
export async function loadChanges() {
  if (!S.since) return false;
  const r = await api('con.changes', undefined, { since: S.since });
  S.since = r.now;
  let changed = false;
  for (const c of r.contacts) { const old = S.contacts.find((x) => x.id === c.id); if (!old || old.updated !== c.updated || old.me !== c.me) { putContact(c); changed = true; } }
  if (r.gone.length) { const n = S.contacts.length; S.contacts = S.contacts.filter((c) => !r.gone.includes(c.id)); changed ||= S.contacts.length !== n; }
  const groups = r.groups.map((g) => ({ id: g.gid, name: g.name, color: g.color }));
  if (JSON.stringify(groups) !== JSON.stringify(S.groups)) { S.groups = groups; changed = true; }
  if (r.trash !== S.trash) { S.trash = r.trash; changed = true; }
  return changed;
}
export const setGroups = (list) => { S.groups = list.map((g) => ({ id: g.gid, name: g.name, color: g.color })); };

export const contact = (id) => S.contacts.find((c) => c.id === id) || null;
/** A contact changed (the server sends it back): it takes the place of the old one, or comes first. */
export function putContact(c) {
  const i = S.contacts.findIndex((x) => x.id === c.id);
  if (i >= 0) S.contacts[i] = c; else S.contacts.push(c);
  // "this is me": one contact at most
  if (c.me) for (const x of S.contacts) if (x !== c && x.me) x.me = false;
  return c;
}
export const group = (id) => S.groups.find((g) => g.id === id) || null;
export const photoUrl = (c) => (c?.photo ? `api/?r=con.photo&id=${c.id}&v=${c.photo}` : null);
