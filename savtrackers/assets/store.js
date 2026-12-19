/** The API, and the state of the app. */
import { getLang } from './i18n.js';

/**
 * user: the account (the same of SavSchedules, SavCalendar, SavTasks…) · prefs: settings of SavTrackers · trackers: the
 * trackers of the account, for the home · bin: its trackers in the trash (the Trash of the home) · T: the tracker open now ({tracker, items}, as the server sends it, with `src`:
 * how it is reached: {id} for the account, {s} for its read-only link)
 */
export const S = { user: null, csrf: '', config: {}, prefs: {}, trackers: [], bin: [], T: null, ready: false, pendingFile: null };

/** An object of values: what PHP sends as [] (json_encode of an empty array) becomes {} (an Array has .with, .at, .map…). */
export const plain = (d) => (d && typeof d === 'object' && !Array.isArray(d) ? d : {});
/** The values of an item as plain objects: its data, and the rows of its sections (a row with nothing in it comes as []). */
export function fixItem(it) {
  if (!it || typeof it !== 'object') return it;
  it.data = plain(it.data);
  for (const [k, v] of Object.entries(it.data)) if (Array.isArray(v) && v.some((r) => Array.isArray(r) && !r.length)) it.data[k] = v.map((r) => (Array.isArray(r) && !r.length ? {} : r));
  return it;
}

/** The API (the network). Without one the service worker answers the reads with the last copy it kept. */
export async function api(r, body, query = {}) {
  const q = Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => `&${k}=${encodeURIComponent(v)}`).join('');
  const headers = { 'X-Lang': getLang() };
  if (body) { headers['Content-Type'] = 'application/json'; if (S.csrf) headers['X-CSRF-Token'] = S.csrf; }
  let res, d;
  try { res = await fetch(`api/?r=${r}${q}`, { method: body ? 'POST' : 'GET', headers, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' }); } catch { throw Object.assign(new Error('network'), { code: 'network' }); }
  try { d = await res.json(); } catch { throw Object.assign(new Error('server'), { code: res.status === 413 ? 'item_big' : 'server' }); }
  // two-step verification: its window (../../identity/twostep.js), then the answer of the sign-in as usual
  if (d.error === 'second_step' && window.Identity?.second) d = await window.Identity.second(d);
  if (!res.ok || (d.ok === false && d.error !== 'needs_signup')) throw Object.assign(new Error(d.error), { code: d.error || 'server', status: res.status, data: d });
  if (d.csrf) S.csrf = d.csrf;
  // every item that comes in, whatever asked for it (a tracker, an item, a save, a read-only link)
  if (d.item) fixItem(d.item);
  if (Array.isArray(d.items)) d.items.forEach(fixItem);
  return d;
}

export async function loadHome() {
  const r = await api('trk.home');
  // the trackers in the trash apart: every list, count and command of the app reads S.trackers, the Trash reads S.bin
  S.trackers = r.trackers.filter((x) => !x.deleted);
  S.bin = r.trackers.filter((x) => x.deleted);
  S.prefs = r.prefs && !Array.isArray(r.prefs) ? r.prefs : {};
  S.ready = true;
  return S.trackers;
}

/** Opens a tracker of the account ({id}) or of a read-only link ({s}). */
export async function loadTracker(src) {
  const d = src.s ? await api('trk.shared', undefined, { s: src.s }) : await api('trk.tracker', undefined, { t: src.id });
  S.T = { ...d, src };
  return S.T;
}

/** The whole of an item (the list keeps its tracks thinned). */
export async function loadItem(src, iid) {
  if (src.si) { const d = await api('trk.shared.item', undefined, { si: src.si }); return d; }
  if (src.s) return api('trk.shared', undefined, { s: src.s, i: iid });
  return api('trk.item', undefined, { t: src.id, i: iid });
}

/** The address of a photo: the account, the read-only link of the tracker or of the item. */
export function photoUrl(pid, small = false, src = S.T?.src) {
  if (!pid) return '';
  const who = src?.si ? 'si=' + src.si : src?.s ? 's=' + src.s : 't=' + src?.id;
  return `api/?r=trk.photo&p=${pid}&${who}${small ? '&small=1' : ''}`;
}

/** Makes a picture smaller in the browser before it leaves (and turns HEIC into JPEG where the browser can read it). */
async function shrink(file) {
  if (file.size < 1.5 * 1048576 && /jpe?g|png|webp/i.test(file.type)) return file;
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const k = Math.min(1, 2400 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise((res) => c.toBlob((b) => res(b || file), 'image/jpeg', 0.88));
  } catch { return file; }
}

/** A photo for an item: the body is the image itself (at most 12 MB, checked here and by the server). */
export async function uploadPhoto(trackerId, iid, file) {
  if (!/^image\//.test(file.type || '') && !/\.(jpe?g|png|webp|gif|heic|heif|avif)$/i.test(file.name || '')) throw Object.assign(new Error(), { code: 'photo_type' });
  const body = await shrink(file);
  if (body.size > 12 * 1048576) throw Object.assign(new Error(), { code: 'photo_big' });
  const headers = { 'Content-Type': body.type || 'application/octet-stream', 'X-Lang': getLang() };
  if (S.csrf) headers['X-CSRF-Token'] = S.csrf;
  let res, d;
  try { res = await fetch(`api/?r=trk.photo.put&t=${trackerId}&i=${iid}`, { method: 'POST', headers, body, cache: 'no-store' }); } catch { throw Object.assign(new Error('network'), { code: 'network' }); }
  try { d = await res.json(); } catch { throw Object.assign(new Error('server'), { code: res.status === 413 ? 'photo_big' : 'server' }); }
  if (!res.ok || d.ok === false) throw Object.assign(new Error(d.error), { code: d.error || 'server' });
  return d.photo;
}

/** The tracker open now replaced by the one the server sent back (after a change of its fields or settings). */
export function setTracker(tr) {
  if (S.T) S.T.tracker = { ...S.T.tracker, ...tr };
  const i = S.trackers.findIndex((x) => x.id === tr.id);
  if (i >= 0) S.trackers[i] = { ...S.trackers[i], ...tr };
}
