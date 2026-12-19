/**
 * The other apps of SavOffice, where they help a tracker: the same account and the same session, so each is asked
 * through its own API (only what the person chooses, when they choose it).
 *   SavCalendar  the dates of an item become an event (trk.cal.create, written as SavTasks writes one)
 *   SavSplits    a group for the expenses of a trip, linked from the trip
 *   SavTasks     the shopping list becomes a list of tasks
 *   SavDrive     a backup or a table kept as a file; photos chosen from SavDrive or SavPhotos («Insert media»)
 *   SavInvites   an invitation made from an item with a date (a dinner of a recipe, a party at the end of a trip), in testing
 *   SavDocuments an item as a document (headings, lists, tables of the days), to lay out, print or send
 */
import { h, toast } from './ui.js';
import { getLang, t } from './i18n.js';
import { S, api } from './store.js';

const base = () => new URL('../', location.href).href;
/** The API of another app (the session is the same; SavDrive has a token of its own). */
async function call(app, r, body, csrf = S.csrf) {
  let res, d;
  try { res = await fetch(`../${app}/api/?r=${r}`, { method: body ? 'POST' : 'GET', credentials: 'same-origin', cache: 'no-store', headers: body ? { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf, 'X-Lang': getLang() } : { 'X-Lang': getLang() }, body: body ? JSON.stringify(body) : undefined }); } catch { throw Object.assign(new Error('network'), { code: 'network' }); }
  try { d = await res.json(); } catch { throw Object.assign(new Error('server'), { code: 'app_off' }); }
  if (!res.ok || d.ok === false) throw Object.assign(new Error(d.error), { code: d.error === 'unauthenticated' ? 'app_off' : d.error || 'server' });
  return d;
}
const opened = (msg, url) => toast(msg, 'success', { duration: 8000, actions: [{ label: t('open'), onClick: () => open(url, '_blank', 'noopener') }] });

/** The dates of an item in SavCalendar: a whole-day event (or several days). */
export async function toCalendar(tracker, item, s, e) {
  const r = await api('trk.cal.create', { tracker: tracker.id, id: item.id, s, e: e || s, tz: Intl.DateTimeFormat().resolvedOptions().timeZone });
  opened(t('cal_done', { n: r.calendar }), r.link);
  return r;
}

/** A group of SavSplits for a trip (its name, and the people written in the trip): its address. */
export async function toSplits(name, people = []) {
  const r = await call('savsplits', 'splits.group.create', { name: (name || t('untitled')).slice(0, 80), kind: 'trip', icon: 'plane', members: people.slice(0, 30).map((n) => ({ name: n })) });
  const url = base() + 'savsplits/#/g/' + r.group.id;
  opened(t('splits_done'), url);
  return url;
}

/** A list of SavTasks with these lines as tasks: its address. */
export async function toTasks(name, lines) {
  const r = await call('savtasks', 'tasks.list.save', { name: name.slice(0, 120), icon: null });
  for (const l of lines.slice(0, 300)) await call('savtasks', 'tasks.task.save', { list: r.list.id, title: l.slice(0, 300), end: true });
  const url = base() + 'savtasks/#/l/' + r.list.id;
  opened(t('tasks_done', { n: lines.length }), url);
  return url;
}

/** A file kept in SavDrive (in pieces, as the other apps do): its name there. */
export async function toDrive(blob, name) {
  const me = await fetch('../savdrive/api/?r=auth.me', { credentials: 'same-origin', cache: 'no-store' }).then((x) => x.json()).catch(() => null);
  if (!me?.user?.activated || !me.csrf) throw Object.assign(new Error(), { code: 'drive_off' });
  const post = async (r, body, q = '') => {
    const raw = body instanceof Blob;
    const res = await fetch(`../savdrive/api/?r=${r}${q}`, { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': raw ? 'application/octet-stream' : 'application/json', 'X-CSRF-Token': me.csrf }, body: raw ? body : JSON.stringify(body) });
    const d = await res.json().catch(() => ({ ok: false, error: 'server' }));
    if (!res.ok && d.error !== 'offset') throw Object.assign(new Error(d.error), { code: d.error === 'quota' ? 'quota' : 'drive_off' });
    return d;
  };
  const st = await post('upload.start', { name, size: blob.size, mime: blob.type || 'application/octet-stream', folder: null, conflict: 'rename' });
  let d = st;
  if (!st.done) for (let off = 0; ;) { d = await post('upload.chunk', blob.slice(off, off + (st.chunk || 4194304)), `&id=${st.upload}&offset=${off}`); if (d.done) break; off = d.received; }
  opened(t('drive_done', { n: d.item?.name || name }), base() + 'savdrive/');
  return d.item;
}

/** A new invitation of SavInvites, filled in from an item: it opens in a new tab, where it is finished and sent. */
export function toInvites({ kind = 'party', title = '', day = '', place = '', descr = '' }) {
  const q = new URLSearchParams({ kind, title: title.slice(0, 160), tz: Intl.DateTimeFormat().resolvedOptions().timeZone, place: place.slice(0, 200), descr: descr.slice(0, 2000), from: 'savtrackers' });
  if (day) q.set('day', day);
  open(base() + 'savinvites/#/new?' + q.toString(), '_blank', 'noopener');
}

/** An item as a document of SavDocuments: an HTML file handed over (SavOffice.handTo), opened there as a new document. */
export async function toDocuments(tracker, item, fields, textOf, ingLine) {
  const e = (x) => String(x ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const para = (x) => String(x).split(/\n{2,}/).map((p) => `<p>${e(p).replace(/\n/g, '<br>')}</p>`).join('');
  const part = (f, v) => {
    if (v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length) || f.type === 'photos') return '';
    const head = `<h2>${e(f.label)}</h2>`;
    if (f.type === 'longtext') return head + para(v);
    if (f.type === 'ingredients') return head + (v.g || []).map((g) => (g.n ? `<h3>${e(g.n)}</h3>` : '') + `<ul>${g.i.map((x) => `<li>${e(ingLine(x))}</li>`).join('')}</ul>`).join('');
    if (f.type === 'steps') return head + `<ol>${v.map((x) => `<li>${e(x.t)}</li>`).join('')}</ol>`;
    if (f.type === 'checklist') return head + `<ul>${v.map((x) => `<li>${x.d ? '☑' : '☐'} ${e(x.t)}</li>`).join('')}</ul>`;
    if (f.type === 'link') return head + `<ul>${v.map((x) => `<li><a href="${e(x.u)}">${e(x.l || x.u)}</a></li>`).join('')}</ul>`;
    if (f.type === 'log') return head + `<ul>${v.map((x) => `<li>${e(x.d)}${x.r ? ' · ' + '★'.repeat(x.r) : ''}${x.t ? ' · ' + e(x.t) : ''}</li>`).join('')}</ul>`;
    if (f.type === 'section') {
      const cols = (f.fields || []).filter((sf) => !['photos', 'gpx', 'longtext'].includes(sf.type) && v.some((r) => textOf(sf, r[sf.k])));
      const long = (f.fields || []).filter((sf) => sf.type === 'longtext');
      return head + `<table><thead><tr>${cols.map((c) => `<th>${e(c.label)}</th>`).join('')}</tr></thead><tbody>${v.map((r) => `<tr>${cols.map((c) => `<td>${e(textOf(c, r[c.k]))}</td>`).join('')}</tr>`).join('')}</tbody></table>`
        + v.map((r, i) => long.filter((sf) => r[sf.k]).map((sf) => `<h3>${e(f.opts?.row || '')} ${i + 1} · ${e(sf.label)}</h3>${para(r[sf.k])}`).join('')).join('');
    }
    const t1 = textOf(f, v);
    return t1 ? `<p><b>${e(f.label)}:</b> ${e(t1)}</p>` : '';
  };
  const body = fields.map((f) => part(f, item.data?.[f.k])).join('');
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${e(item.title || tracker.name)}</title></head><body><h1>${e(item.title || tracker.name)}</h1><p><i>${e(tracker.name)}</i></p>${body}</body></html>`;
  const name = (item.title || tracker.name || 'tracker').replace(/[\\/:*?"<>|]+/g, '-').slice(0, 80) + '.html';
  if (!window.SavOffice?.handTo || !(await window.SavOffice.handTo('savdocuments', new Blob([html], { type: 'text/html' }), name))) throw Object.assign(new Error(), { code: 'app_off' });
}

/** «Insert media», the window of the suite: pictures of the device, of SavDrive and of SavPhotos, as files. */
export async function pickMedia(onFiles, multiple = true) {
  const { mediaDialog } = await import('../../assets/savoffice/media.js');
  return mediaDialog({ open: 'image', multiple, image: { onFiles: async (files) => { await onFiles(files); } }, errText: (e) => (e?.code ? t('err_' + e.code) : t('err_server')) });
}

/** The people of a trip written as text ("Anna, Bruno e Carla"). */
export const peopleOf = (s) => String(s || '').split(/,|;|\s+e\s+|\s+and\s+|&/i).map((x) => x.trim()).filter((x) => x.length > 1).slice(0, 30);
export const appLink = (app) => h('a', { href: base() + app + '/', target: '_blank', rel: 'noopener' }, app);
