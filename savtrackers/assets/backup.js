/**
 * Backups and tables. A backup (.savtra) is one JSON file: the tracker (fields and settings) and every item whole, with its
 * photos inside (base64), so it opens again as a new tracker anywhere. A table is CSV (one line per item, a column per
 * field; the rows of a section in one cell) for a spreadsheet; JSON without photos for other programs.
 */
import { dialog, fail, h, put, toast } from './ui.js';
import { t } from './i18n.js';
import { S, api, photoUrl, uploadPhoto } from './store.js';
import { textOf } from './fields.js';
import { toDrive } from './apps.js';

const safe = (s) => String(s || 'tracker').replace(/[\\/:*?"<>|]+/g, '-').slice(0, 80);
const save = (blob, name) => { const a = h('a', { href: URL.createObjectURL(blob), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); };
/** A file: downloaded, or kept in SavDrive. */
const deliver = async (blob, name, where) => { if (where === 'drive') await toDrive(blob, name); else save(blob, name); };

async function full(trackerId) { return api('trk.tracker', undefined, { t: trackerId, full: 1 }); }

const pidsIn = (x, out = new Set()) => { if (typeof x === 'string' && /^[a-f0-9]{32}$/.test(x)) out.add(x); else if (Array.isArray(x)) x.forEach((y) => pidsIn(y, out)); else if (x && typeof x === 'object') Object.values(x).forEach((y) => pidsIn(y, out)); return out; };
const b64 = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = rej; r.readAsDataURL(blob); });

function progress(title) {
  const bar = h('sav-progress-bar', { value: 0, style: '--height:6px' }), line = h('small.muted');
  const d = dialog({ title, width: '26rem', body: h('div.form', bar, line) });
  return { set: (n, of, text) => { bar.value = of ? Math.round((n / of) * 100) : 0; line.textContent = text || `${n} / ${of}`; }, close: () => d.hide() };
}

/** The whole tracker with its photos, as a .savtra file. */
export async function backup(tracker, where = 'file') {
  const p = progress(t('backup'));
  try {
    const d = await full(tracker.id);
    const pids = [...pidsIn(d.items.map((i) => i.data))], photos = {};
    let n = 0;
    for (const pid of pids) {
      p.set(++n, pids.length, t('backup_photos', { n, of: pids.length }));
      const r = await fetch(photoUrl(pid, false, { id: tracker.id }), { cache: 'force-cache' });
      if (r.ok) photos[pid] = await b64(await r.blob());
    }
    const tr = d.tracker, out = { app: 'SavTrackers', kind: 'tracker', v: 1, saved: new Date().toISOString(), tracker: { name: tr.name, icon: tr.icon, color: tr.color, template: tr.template, fields: tr.fields, settings: tr.settings }, items: d.items.map((i) => ({ title: i.title, data: i.data, starred: i.starred, created: i.created })), photos };
    await deliver(new Blob([JSON.stringify(out)], { type: 'application/vnd.savtrackers.tracker+json' }), safe(tr.name) + '.savtra', where);
  } catch (e) { fail(e); } finally { p.close(); }
}

/** The tracker as JSON (no photos) or as a table (CSV). */
export async function exportAs(tracker, kind, where = 'file') {
  try {
    const d = await full(tracker.id), tr = d.tracker;
    if (kind === 'json') return await deliver(new Blob([JSON.stringify({ app: 'SavTrackers', tracker: { name: tr.name, fields: tr.fields }, items: d.items.map((i) => ({ title: i.title, data: i.data, starred: i.starred, created: i.created, updated: i.updated })) }, null, 2)], { type: 'application/json' }), safe(tr.name) + '.json', where);
    const q = (s) => { s = String(s ?? ''); return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const cols = tr.fields.filter((f) => f.type !== 'photos');
    const lines = [[t('title'), ...cols.map((f) => f.label), t('favourite'), t('created')].map(q).join(','), ...d.items.map((i) => [i.title, ...cols.map((f) => textOf(f, i.data?.[f.k])), i.starred ? '★' : '', i.created?.slice(0, 10)].map(q).join(','))];
    await deliver(new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv' }), safe(tr.name) + '.csv', where);
  } catch (e) { fail(e); }
}

/** A .savtra file opened: a new tracker of the account with its items and photos. */
export async function restore(file) {
  let x;
  try { x = JSON.parse(await file.text()); } catch { return fail({ code: 'file_invalid' }); }
  if (x?.app !== 'SavTrackers' || x.kind !== 'tracker' || !x.tracker || !Array.isArray(x.items)) return fail({ code: 'file_invalid' });
  const p = progress(t('restore'));
  try {
    const tr = (await api('trk.tracker.save', { name: x.tracker.name || file.name.replace(/\.savtra$/i, ''), icon: x.tracker.icon, color: x.tracker.color, template: x.tracker.template, fields: x.tracker.fields, settings: x.tracker.settings })).tracker;
    const photos = x.photos || {};
    let n = 0;
    for (const it of x.items) {
      p.set(++n, x.items.length, t('restore_items', { n, of: x.items.length }));
      const made = (await api('trk.item.save', { tracker: tr.id, title: it.title || '', data: {} })).item;
      // the photos of the item come in again with new names: the data is rewritten with them
      let json = JSON.stringify(it.data || {});
      for (const pid of pidsIn(it.data)) {
        if (!photos[pid]) continue;
        const bytes = Uint8Array.from(atob(photos[pid]), (c) => c.charCodeAt(0));
        try { const ph = await uploadPhoto(tr.id, made.id, new File([bytes], pid + '.jpg', { type: 'image/jpeg' })); json = json.split(pid).join(ph.id); } catch { /* a photo that does not come back */ }
      }
      await api('trk.item.save', { tracker: tr.id, id: made.id, data: JSON.parse(json) });
      if (it.starred) await api('trk.item.star', { tracker: tr.id, id: made.id, on: true });
    }
    S.ready = false;
    toast(t('restored', { n: tr.name }), 'success');
    location.hash = '#/t/' + tr.id;
  } catch (e) { fail(e); } finally { p.close(); }
}

/** Choose a .savtra file and open it. */
export function restoreDialog() {
  const i = h('input', { type: 'file', accept: '.savtra,application/json', style: 'display:none' });
  i.addEventListener('change', () => { if (i.files[0]) restore(i.files[0]); i.remove(); });
  document.body.append(i);
  i.click();
}
export { put };
