/**
 * An item of a tracker: to read (the fields that say something, the map of its places and tracks, the totals of its
 * rows) and to write (every field; saved by itself a moment after each change, ⌘S at once). Opened from a read-only
 * link it can only be read.
 */
import { btn, confirm, copyText, dialog, drop, fail, h, icon, iconBtn, put, toast } from './ui.js';
import { t } from './i18n.js';
import { S, api, loadItem, loadTracker, photoUrl, setTracker, uploadPhoto } from './store.js';
import { brand, commands, credit, go, langButton, userMenu } from './account.js';
import { appsButton } from './office.js';
import { block, chipOf, dayText, durText, fieldEditor, fmtNum, isEmpty, periodText, textOf } from './fields.js';
import { geoMap } from './map.js';
import { ingLine, shoppingLines } from './kitchen.js';
import { peopleOf, toCalendar, toDocuments, toInvites, toSplits } from './apps.js';

/** Every place and track of an item (in its rows too): {points, lines}. */
export function geoOf(fields, data, label = '') {
  const points = [], lines = [];
  for (const f of fields) {
    const v = data?.[f.k];
    if (!v) continue;
    if (f.type === 'place') for (const p of v) if (p.lat !== null && p.lat !== undefined) points.push({ lat: p.lat, lon: p.lon, label: p.n || label });
    if (f.type === 'gpx' && v.pts?.length) lines.push({ pts: v.pts });
    if (f.type === 'section') for (const row of v) { const g = geoOf(f.fields || [], row, label); points.push(...g.points); lines.push(...g.lines); }
  }
  return { points, lines };
}

/** The totals of the rows of a section: the numbers and times marked to be added up, and how many rows. */
export function sectionTotals(f, rows) {
  const out = [];
  for (const sf of f.fields || []) {
    if (!(sf.opts?.sum && (sf.type === 'number' || sf.type === 'duration'))) continue;
    const n = rows.reduce((a, r) => a + (typeof r[sf.k] === 'number' ? r[sf.k] : 0), 0);
    if (n) out.push([sf, n]);
  }
  // a GPS track that says km or metres, in rows that have no such number written
  return out;
}
export const totalText = (sf, n) => (sf.type === 'duration' ? durText(n) : fmtNum(n, sf.opts?.dec ?? 1) + (sf.opts?.unit ? ' ' + sf.opts.unit : ''));

/** The first day of an item (its first period or date), for a new row. */
const startOf = (fields, data) => { for (const f of fields) { const v = data[f.k]; if (f.type === 'period' && v?.s) return v.s; if (f.type === 'date' && v) return v; } return ''; };

/** Adds the ingredients of a recipe (scaled by k) to the shopping list of its tracker. */
export async function addToShop(tracker, v, k, from) {
  const lines = shoppingLines([[v, k]]);
  const shop = [...(tracker.settings.shop || [])];
  for (const l of lines) shop.push({ t: l, d: false, g: from || '' });
  const r = await api('trk.tracker.save', { id: tracker.id, settings: { ...tracker.settings, shop } });
  setTracker(r.tracker);
  toast(t('shop_added', { n: lines.length }), 'success', { actions: [{ label: t('shop_open'), onClick: () => import('./shop.js').then((m) => m.shopDialog(tracker)) }] });
}

export async function itemScreen(root, src, iid, editing) {
  const own = !!src.id;
  let tracker, item;
  if (own) {
    if (S.T?.src?.id !== src.id) await loadTracker(src);
    tracker = S.T.tracker;
    item = (await loadItem(src, iid)).item;
  } else {
    const d = await loadItem(src, iid);
    tracker = d.tracker; item = d.item;
    S.T = S.T?.src?.s === src.s && src.s ? S.T : null;
  }
  const fields = tracker.fields;
  const base = own ? `#/t/${tracker.id}` : src.s ? `#/s/${src.s}` : '';
  let draft = { title: item.title, data: JSON.parse(JSON.stringify(item.data || {})) }, timer = 0, saving = null, dirty = false, gone = false;
  const status = h('small.savestate.muted');

  // ---------------------------------------------------------------- saving
  async function save() {
    clearTimeout(timer);
    if (!dirty || !own) return;
    dirty = false;
    status.textContent = t('saving');
    const body = { tracker: tracker.id, id: item.id, title: draft.title, data: draft.data };
    saving = api('trk.item.save', body).then((r) => {
      item = r.item;
      const list = S.T?.items;
      if (list) { const i = list.findIndex((x) => x.id === item.id); if (i >= 0) list[i] = item; else list.unshift(item); }
      status.textContent = t('saved');
    }).catch((e) => { dirty = true; status.textContent = t('not_saved'); fail(e); }).finally(() => { saving = null; });
    return saving;
  }
  const later = () => { dirty = true; status.textContent = t('changed'); clearTimeout(timer); timer = setTimeout(save, 900); };

  const ctx = {
    tracker, item, own,
    upload: async (file) => (await uploadPhoto(tracker.id, item.id, file)).id,
    photo: (pid, small) => photoUrl(pid, small, own ? { id: tracker.id } : src),
    patch: (k, v) => { if (!own) return; if (v === null) delete draft.data[k]; else draft.data[k] = v; dirty = true; save(); draw(); },
    suggest: (k) => { const seen = new Map(); for (const x of S.T?.items || []) for (const w of x.data?.[k] || []) seen.set(w, (seen.get(w) || 0) + 1); return [...seen.entries()].sort((a, b) => b[1] - a[1]).map((e) => e[0]); },
    startDay: () => startOf(fields, draft.data),
    auto: (stats) => { let n = 0; for (const f of fields) { const a = f.opts?.auto; if (a && stats[a] && isEmpty(f, draft.data[f.k])) { draft.data[f.k] = a === 'km' ? Math.round(stats.km * 10) / 10 : stats[a]; n++; } } if (n) { later(); draw(); } },
    cook: fields.some((f) => f.type === 'steps') ? () => import('./cook.js').then((m) => m.cookMode(tracker, { ...item, ...draft }, ctx)) : null,
    shop: own ? (v, k) => addToShop(tracker, v, k, draft.title).catch(fail) : null,
  };

  // ---------------------------------------------------------------- the page
  const main = h('main.imain');
  const cover = () => { const p = fields.find((f) => f.type === 'photos' && f.role === 'cover' && draft.data[f.k]?.length) || fields.find((f) => f.type === 'photos' && draft.data[f.k]?.length); return p ? draft.data[p.k][0] : null; };
  function readView() {
    const c = cover(), g = geoOf(fields, draft.data, draft.title), hasMap = g.points.length || g.lines.length;
    const coverF = fields.find((f) => f.type === 'photos' && f.role === 'cover');
    const meta = fields.filter((f) => f.card && !isEmpty(f, draft.data[f.k])).map((f) => chipOf(f, draft.data[f.k]));
    // the rows with their totals (km, metres, hours of a trip)
    const totals = fields.filter((f) => f.type === 'section' && draft.data[f.k]?.length).map((f) => { const tt = sectionTotals(f, draft.data[f.k]); return h('div.totals', h('span.tot', h('b', String(draft.data[f.k].length)), h('small', f.label.toLowerCase())), tt.map(([sf, n]) => h('span.tot', h('b', totalText(sf, n)), h('small', sf.label.toLowerCase())))); });
    const skip = new Set(fields.filter((f) => f.card && ['rating', 'choice', 'period', 'date'].includes(f.type)).map((f) => f.k));
    if (coverF && (draft.data[coverF.k]?.length || 0) <= 1) skip.add(coverF.k);
    const blocks = fields.filter((f) => !skip.has(f.k)).map((f) => block(f, draft.data[f.k], ctx)).filter(Boolean);
    return [
      h('header.ihero', { class: c ? 'withcover' : '' }, c ? h('div.icover', { style: `background-image:url("${ctx.photo(c)}")` }) : null,
        h('div.ihead', h('span.itk', { style: `--c:${tracker.color}` }, icon(tracker.icon || 'list'), tracker.name), h('h1', draft.title || t('untitled')), meta.length ? h('div.imeta', meta) : null, totals)),
      hasMap ? h('section.fblock.imap', geoMap({ points: g.points.map((p, i) => ({ ...p, n: g.points.length > 1 && g.points.length < 40 ? i + 1 : null })), lines: g.lines })) : null,
      blocks.length ? h('div.blocks', blocks) : h('p.muted.center.pad', own ? t('item_empty') : t('item_empty_shared')),
      h('p.muted.small.istamp', t('item_dates', { c: dayText(item.created?.slice(0, 10), { short: true }), u: dayText(item.updated?.slice(0, 10), { short: true }) })),
    ];
  }
  function editView() {
    const title = h('sav-input.ititle', { value: draft.title, placeholder: t('title_ph'), maxlength: 200, 'aria-label': t('title') });
    title.addEventListener('keydown', (e) => e.stopPropagation());
    title.addEventListener('input', () => { draft.title = title.value; later(); });
    if (!draft.title) setTimeout(() => title.focus(), 60);
    return [h('div.iedit', title, fields.map((f) => fieldEditor(f, draft.data[f.k], (v) => { if (v === null) delete draft.data[f.k]; else draft.data[f.k] = v; later(); }, ctx)),
      fields.length ? null : h('p.muted', t('no_fields_t'), ' ', h('a', { href: `#/t/${tracker.id}/fields` }, t('edit_fields'))))];
  }
  const draw = () => { const y = scrollY; put(main, editing ? editView() : readView()); if (!editing) scrollTo(0, y); };

  // ---------------------------------------------------------------- what can be done
  const share = async () => {
    let code = item.share;
    const box = h('div.share');
    const fill = () => put(box, h('p.muted', t('share_item_t')), code ? h('div.linkrow', h('code', link()), btn(t('copy'), { size: 'sm', icon: 'copy', onclick: () => copyText(link(), t('link_copied')) })) : null,
      h('div.prow.wrap', code ? null : btn(t('share_make'), { variant: 'primary', appearance: 'solid', size: 'sm', icon: 'link', onclick: async () => { code = (await api('trk.item.share', { tracker: tracker.id, id: item.id, mode: 'on' })).share; item.share = code; fill(); } }),
        code ? btn(t('share_new'), { size: 'sm', icon: 'refresh-cw', onclick: async () => { code = (await api('trk.item.share', { tracker: tracker.id, id: item.id, mode: 'new' })).share; item.share = code; fill(); } }) : null,
        code ? btn(t('share_off'), { size: 'sm', variant: 'danger', appearance: 'ghost', icon: 'link-2-off', onclick: async () => { await api('trk.item.share', { tracker: tracker.id, id: item.id, mode: 'off' }); code = null; item.share = null; fill(); } }) : null),
      fields.some((f) => f.type === 'checklist' && f.opts?.private) ? h('small.muted', t('share_private_t')) : null);
    const link = () => `${location.origin}${location.pathname}#/si/${code}`;
    fill();
    dialog({ title: t('share_item'), width: '32rem', body: box, actions: [{ label: t('close'), primary: true }] });
  };
  const ics = () => {
    const p = fields.map((f) => [f, draft.data[f.k]]).find(([f, v]) => (f.type === 'period' && v?.s) || (f.type === 'date' && v));
    if (!p) return toast(t('ics_none'), 'warning');
    const [f, v] = p, s = f.type === 'period' ? v.s : v, e = f.type === 'period' && v.e ? v.e : s;
    const next = new Date(e + 'T12:00:00'); next.setDate(next.getDate() + 1);
    const d8 = (x) => x.replace(/-/g, ''), esc = (x) => String(x).replace(/[\\;,]/g, (c) => '\\' + c).replace(/\n/g, '\\n');
    const body = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SavOffice//SavTrackers//EN', 'BEGIN:VEVENT', `UID:${item.id}@savtrackers`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`, `DTSTART;VALUE=DATE:${d8(s)}`, `DTEND;VALUE=DATE:${d8(`${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}`)}`, `SUMMARY:${esc(draft.title || tracker.name)}`, `DESCRIPTION:${esc(tracker.name)}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const a = h('a', { href: URL.createObjectURL(new Blob([body], { type: 'text/calendar' })), download: (draft.title || 'item').replace(/[\\/:*?"<>|]+/g, '-') + '.ics' });
    a.click();
  };
  // the other apps: the dates in SavCalendar, a group of SavSplits for the expenses (linked from the item)
  const dates = () => { const p = fields.map((f) => [f, draft.data[f.k]]).find(([f, v]) => (f.type === 'period' && v?.s) || (f.type === 'date' && v)); return p ? (p[0].type === 'period' ? [p[1].s, p[1].e || p[1].s] : [p[1], p[1]]) : null; };
  const calendar = async () => { const d = dates(); if (!d) return toast(t('ics_none'), 'warning'); await save(); await toCalendar(tracker, item, d[0], d[1]); };
  const linkF = fields.find((f) => f.type === 'link');
  const splits = linkF ? async () => {
    const who = fields.find((f) => f.type === 'text' && /with|con chi|people|persone|compagni/i.test(f.label));
    const url = await toSplits(draft.title, peopleOf(who ? draft.data[who.k] : ''));
    draft.data[linkF.k] = [...(draft.data[linkF.k] || []), { u: url, l: t('splits_label') }];
    dirty = true; await save(); draw();
  } : null;
  const invite = () => {
    const d = dates(), pl = geoOf(fields, draft.data).points[0], firstPlace = (() => { for (const f of fields) if (f.type === 'place' && draft.data[f.k]?.[0]?.n) return draft.data[f.k][0].n; return pl?.label || ''; })();
    toInvites({ kind: fields.some((f) => f.type === 'ingredients') ? 'dinner' : 'party', title: draft.title || tracker.name, day: d ? d[0] : '', place: firstPlace, descr: `${tracker.name}: ${location.origin}${location.pathname}#/t/${tracker.id}/i/${item.id}` });
  };
  const del = async () => {
    if (!(await confirm(t('item_delete'), t('item_delete_t', { n: draft.title || t('untitled') }), t('delete')))) return;
    clearTimeout(timer); dirty = false; gone = true;
    await api('trk.item.delete', { tracker: tracker.id, id: item.id });
    if (S.T?.items) S.T.items = S.T.items.filter((x) => x.id !== item.id);
    go(base);
  };
  const duplicate = async () => {
    await save();
    const r = await api('trk.item.save', { tracker: tracker.id, title: `${draft.title} (${t('copy_of')})`, data: draft.data });
    S.T?.items?.unshift(r.item);
    go(`${base}/i/${r.item.id}/edit`);
  };
  // the favourite button of SavComponents, as on the cards of the home: the star fills when it is on
  const star = own ? h('sav-favourite-button', { icon: 'star', appearance: 'ghost', size: 'sm', label: t('favourite'), pressed: !!item.starred }) : null;
  star?.addEventListener('change', (e) => { item.starred = !!e.detail?.pressed; api('trk.item.star', { tracker: tracker.id, id: item.id, on: item.starred }).catch(fail); });
  const toggle = own ? btn(editing ? t('done') : t('edit'), { icon: editing ? 'check' : 'pencil', variant: editing ? 'primary' : 'neutral', appearance: editing ? 'solid' : 'outline', size: 'sm', onclick: async () => { await save(); go(`${base}/i/${item.id}${editing ? '' : '/edit'}`); } }) : null;
  const more = own ? drop(h('sav-button', { icon: 'ellipsis-vertical', label: t('more'), appearance: 'ghost', size: 'sm', square: true }), () => [
    ['link', t('share_item'), share], ['copy', t('duplicate'), duplicate], ['printer', t('print'), () => print()], '-', { head: t('other_apps') },
    dates() ? ['calendar-plus', t('to_calendar'), calendar] : null, splits && tracker.template === 'trips' ? ['wallet', t('to_splits'), splits] : null, ['party-popper', t('to_invites'), invite], ['file-text', t('to_documents'), () => toDocuments(tracker, draft, fields, textOf, ingLine).catch(fail)], ['calendar-arrow-down', t('ics'), ics], '-', ['trash-2', t('item_delete'), del, { danger: true }]], { placement: 'bottom-end' }) : null;

  const top = h('header.htop', brand(own ? '#/' : base || '#/welcome'), h('div.spacer'),
    S.user ? userMenu() : [langButton(), appsButton(), btn(t('sign_in'), { appearance: 'outline', size: 'sm', onclick: () => { sessionStorage.setItem('savtrackers-next', location.hash); go('#/signin'); } })]);
  const bar = h('div.rhead', base ? btn(tracker.name, { icon: 'arrow-left', appearance: 'ghost', size: 'sm', onclick: async () => { await save(); go(base); } }) : null, h('span.spacer'), status, star, own ? btn(t('share'), { icon: 'link', size: 'sm', onclick: share }) : null, toggle, more);
  put(root, h('div.home.itemp', { style: `--tc:${tracker.color}` }, top, h('div.iwrap', bar, main), credit()));
  draw();
  document.title = `${draft.title || t('untitled')} – ${tracker.name}`;
  commands([tracker.name, [own ? ['pencil', editing ? t('done') : t('edit'), () => toggle.click(), 'E'] : null, own ? ['link', t('share_item'), share] : null, ctx.cook ? ['chef-hat', t('cook_mode'), ctx.cook] : null, own ? ['trash-2', t('item_delete'), del] : null]]);

  const keys = (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); return; }
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('sav-dialog[open]')) return;
    if (e.composedPath().some((x) => /^(input|textarea|sav-input|sav-textarea|sav-number-input|sav-select|sav-chip-input|sav-date-picker)$/.test(x.localName || ''))) return;
    if (e.key === 'e' && own) { e.preventDefault(); toggle.click(); }
    if (e.key === 'Escape' && base) { e.preventDefault(); save().then(() => go(editing ? `${base}/i/${item.id}` : base)); }
  };
  addEventListener('keydown', keys);
  const away = () => { if (dirty) save(); };
  addEventListener('pagehide', away);
  return () => {
    removeEventListener('keydown', keys);
    removeEventListener('pagehide', away);
    if (gone) return;
    // an item left without a title nor anything written: it was never really made
    if (own && !draft.title.trim() && !Object.keys(draft.data).length) { clearTimeout(timer); api('trk.item.delete', { tracker: tracker.id, id: item.id }).then(() => { if (S.T?.items) S.T.items = S.T.items.filter((x) => x.id !== item.id); }).catch(() => {}); return; }
    save();
  };
}

/** The words of an item for the search: its title and every field. */
export const itemWords = (fields, it) => [it.title, ...fields.map((f) => textOf(f, it.data?.[f.k]))].join(' ').toLowerCase();
export { periodText };
