/**
 * An item of a tracker, as a document of SavDocuments or a presentation of SavPresentations: the title bar (the title,
 * saved or not, read or write, share, ⋮), the items of the tracker on the left (as the outline and the slides), the item
 * in the middle with the status bar under it, Details on the right (its button in the status bar, as the one panel of SavDrive).
 * To read (the fields that say something, the map of its places and tracks, the totals of its rows) and to write (every
 * field; saved by itself a moment after each change, ⌘S at once). Opened from a read-only link it can only be read.
 */
import { reportButton, reportDialog } from '../../assets/savoffice/report.js';
import { backCloses, btn, confirm, copyText, dialog, drop, fail, h, icon, iconBtn, mobile, put, tile, toast, waiting } from './ui.js';
import { t } from './i18n.js';
import { S, api, loadItem, loadTracker, photoUrl, plain, setTracker, uploadPhoto } from './store.js';
import { commands, go, langButton, prefs, setPrefs, userMenu } from './account.js';
import { appsButton } from './office.js';
import { block, chipOf, dayText, durText, fieldEditor, fmtNum, isEmpty, periodText, textOf } from './fields.js';
import { geoMap } from './map.js';
import { ingLine, shoppingLines } from './kitchen.js';
import { peopleOf, toCalendar, toDocuments, toInvites, toSplits } from './apps.js';
import { dateOf, ratingOf } from './views.js';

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
  // a read-only link opened from outside (not from its tracker, already on screen): the shape of the item while it comes
  if (!own && (!src.s || S.T?.src?.s !== src.s)) waiting(root, 'split');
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
  let draft = { title: item.title, data: JSON.parse(JSON.stringify(plain(item.data))) }, timer = 0, saving = null, dirty = false, gone = false;
  const status = h('span.status', { role: 'status' }, own ? t('saved') : '');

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
  // the way back to the tracker, above the page (as «← My groups» on the group page of SavSplits)
  const backRow = base ? h('div.pback', btn(tracker.name || t('untitled'), { icon: 'arrow-left', appearance: 'ghost', size: 'sm', 'aria-label': t('back_to', { n: tracker.name || t('untitled') }), onclick: () => save().then(() => go(base)) })) : null;
  const main = h('div.imain'), desk = h('div.desk', backRow, h('article.ipaper', main));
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
        h('div.ihead', backRow ? null : h('span.itk', { style: `--c:${tracker.color}` }, icon(tracker.icon || 'list'), tracker.name), h('h1', draft.title || t('untitled')), meta.length ? h('div.imeta', meta) : null, totals)),
      hasMap ? h('section.fblock.imap', geoMap({ points: g.points.map((p, i) => ({ ...p, n: g.points.length > 1 && g.points.length < 40 ? i + 1 : null })), lines: g.lines })) : null,
      blocks.length ? h('div.blocks', blocks) : h('p.muted.center.pad', own ? t('item_empty') : t('item_empty_shared')),
      h('p.muted.small.istamp', t('item_dates', { c: dayText(item.created?.slice(0, 10), { short: true }), u: dayText(item.updated?.slice(0, 10), { short: true }) })),
    ];
  }
  function editView() {
    return [h('div.iedit', fields.map((f) => fieldEditor(f, draft.data[f.k], (v) => { if (v === null) delete draft.data[f.k]; else draft.data[f.k] = v; later(); }, ctx)),
      fields.length ? null : h('p.muted', t('no_fields_t'), ' ', h('a', { href: `#/t/${tracker.id}/fields` }, t('edit_fields'))))];
  }
  const draw = () => { const y = desk.scrollTop; put(main, editing ? editView() : readView()); if (!editing) desk.scrollTop = y; };

  // ---------------------------------------------------------------- what can be done
  // sharing: in its panel (as Share in SavDocuments opens its own), the read-only link of this item
  function shareBox() {
    let code = item.share;
    const box = h('div.share');
    const link = () => `${location.origin}${location.pathname}?si=${code}`;
    const fill = () => put(box, h('p.muted', t('share_item_t')), code ? h('div.linkrow', h('code', link()), btn(t('copy'), { size: 'sm', icon: 'copy', onclick: () => copyText(link(), t('link_copied')) })) : null,
      h('div.prow.wrap', code ? null : btn(t('share_make'), { variant: 'primary', appearance: 'solid', size: 'sm', icon: 'link', onclick: async () => { code = (await api('trk.item.share', { tracker: tracker.id, id: item.id, mode: 'on' })).share; item.share = code; fill(); } }),
        code ? btn(t('share_new'), { size: 'sm', icon: 'refresh-cw', onclick: async () => { code = (await api('trk.item.share', { tracker: tracker.id, id: item.id, mode: 'new' })).share; item.share = code; fill(); } }) : null,
        code ? btn(t('share_off'), { size: 'sm', variant: 'danger', appearance: 'ghost', icon: 'link-2-off', onclick: async () => { await api('trk.item.share', { tracker: tracker.id, id: item.id, mode: 'off' }); code = null; item.share = null; fill(); } }) : null),
      fields.some((f) => f.type === 'checklist' && f.opts?.private) ? h('small.muted', t('share_private_t')) : null);
    fill();
    return box;
  }
  // Share in a window of its own (its button is in the title bar), not in a panel
  const share = () => dialog({ title: t('share_item'), width: '30rem', body: shareBox() });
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
  // to the trash of the tracker, as in the other apps: Undo in the message, and 30 days to restore it from its Trash
  const del = async () => {
    await save();
    gone = true;
    await api('trk.item.trash', { tracker: tracker.id, id: item.id });
    if (S.T?.items) { S.T.items = S.T.items.filter((x) => x.id !== item.id); S.T.trash = [{ ...item, title: draft.title, deleted: new Date().toISOString() }, ...(S.T.trash || [])]; }
    go(base);
    const undo = btn(t('undo'), { size: 'sm', appearance: 'ghost', onclick: async () => { await api('trk.item.restore', { tracker: tracker.id, id: item.id }); if (S.T?.src?.id === tracker.id) S.T = null; go(`${base}/i/${item.id}`); } });
    toast(t('item_trashed', { n: draft.title || t('untitled') }), 'neutral', { action: undo });
  };
  const duplicate = async () => {
    await save();
    const r = await api('trk.item.save', { tracker: tracker.id, title: `${draft.title} (${t('copy_of')})`, data: draft.data });
    S.T?.items?.unshift(r.item);
    go(`${base}/i/${r.item.id}/edit`);
  };
  // ---------------------------------------------------------------- the frame, as the editors of SavOffice
  const open = (x, edit = editing) => `${base}/i/${x.id}${edit ? '/edit' : ''}`;
  const leave = async (to) => { await save(); go(to); };
  const goMode = (edit) => leave(open(item, edit));
  // the title, in the bar: it can be changed while reading too
  const title = h('sav-input.dtitle', { value: draft.title, placeholder: t('untitled'), maxlength: 200, readonly: !own, size: 'sm', 'aria-label': t('title'), spellcheck: 'false' });
  title.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') title.blur(); });
  title.addEventListener('input', () => { draft.title = title.value; later(); const h1 = main.querySelector('.ihead h1'); if (h1) h1.textContent = draft.title || t('untitled'); document.title = `${draft.title || t('untitled')} – ${tracker.name}`; });
  if (own && editing && !draft.title) setTimeout(() => title.focus(), 80);
  const tkLink = h(base ? 'a.etk' : 'span.etk', { href: base || null, style: `--c:${tracker.color}`, onclick: base ? (e) => { e.preventDefault(); leave(base); } : null }, icon(tracker.icon || 'list-checks'), h('span', tracker.name));
  const etitle = h('div.etitle', title, h('div.esub', tkLink, status));
  const homeA = document.documentElement.dataset.installed ? h('a.ehome.eback', { href: editing ? open(item, false) : base || (S.user ? '#/' : '#/welcome'), 'aria-label': t('back'), onclick: (e) => { e.preventDefault(); leave(e.currentTarget.getAttribute('href')); } }, icon('arrow-left'))
    : h('a.ehome', { href: own ? '#/' : base || '#/welcome', title: 'SavTrackers', 'aria-label': 'SavTrackers' }, h('img', { src: 'icons/favicon.svg', width: 30, height: 30, alt: '' }));
  // read or write, as Editing / Reading in SavDocuments: the icon and, where there is room, the word
  const modeSel = own ? h('sav-radio-group.emode', { appearance: 'buttons', size: 'sm', value: editing ? 'edit' : 'read', 'aria-label': t('mode'), onchange: (e) => goMode(e.currentTarget.value === 'edit') },
    [['read', 'book-open', t('mode_read')], ['edit', 'pencil', t('mode_edit')]].map(([v, ic, l]) => h('sav-radio', { value: v, title: l }, icon(ic), h('span.lbl', l)))) : null;
  // the favourite button of SavComponents, as on the cards of the home: the star fills when it is on
  const star = own ? h('sav-favourite-button', { icon: 'star', appearance: 'ghost', label: t('favourite'), pressed: !!item.starred }) : null;
  const setStar = (on) => { item.starred = on; if (star) star.pressed = on; api('trk.item.star', { tracker: tracker.id, id: item.id, on }).catch(fail); };
  star?.addEventListener('change', (e) => setStar(!!e.detail?.pressed));
  const cookB = ctx.cook ? btn(h('span.lbl', t('cook_mode')), { icon: 'chef-hat', label: t('cook_mode'), size: 'sm', appearance: 'outline', onclick: ctx.cook }) : null;
  const shareB = own ? btn(h('span.lbl', t('share')), { icon: 'user-plus', label: t('share'), variant: 'primary', appearance: 'soft', onclick: share }) : null;
  const BARS = window.SavOffice?.bars;
  const more = own ? drop(h('sav-button', { icon: 'ellipsis-vertical', appearance: 'ghost', variant: 'neutral', square: true, label: t('more') }), () => [
    ['plus', t('new_item'), () => newItem().catch(fail)], '-',
    ['pencil', editing ? t('mode_read') : t('mode_edit'), () => goMode(!editing), { kbd: 'E' }], ['star' + (item.starred ? '-off' : ''), t(item.starred ? 'unstar' : 'star'), () => setStar(!item.starred)], ['user-plus', t('share_item'), share], ['copy-plus', t('duplicate'), duplicate], ['printer', t('print'), () => print()], '-', { head: t('other_apps') },
    dates() ? ['calendar-plus', t('to_calendar'), calendar] : null, splits && tracker.template === 'trips' ? ['wallet', t('to_splits'), splits] : null, ['party-popper', t('to_invites'), invite], ['file-text', t('to_documents'), () => toDocuments(tracker, draft, fields, textOf, ingLine).catch(fail)], ['calendar-arrow-down', t('ics'), ics], '-',
    ['sliders-horizontal', t('edit_fields'), () => leave(`#/t/${tracker.id}/fields`)],
    // ⋮ → Customise the bars: the window shared by the apps of SavOffice (as in SavForms and SavDocuments)
    ...(!mobile() && BARS ? ['-', ['settings-2', BARS.menuLabel(), () => barsDialog()]] : []),
    '-', ['trash', t('to_trash'), () => del().catch(fail), { danger: true }]], { placement: 'bottom-end', label: draft.title || t('untitled') }) : null;
  const account = S.user ? userMenu() : h('span.umenu', langButton(), appsButton(), btn(t('sign_in'), { appearance: 'outline', size: 'sm', onclick: () => { sessionStorage.setItem('savtrackers-next', location.hash); go('#/signin'); } }));
  // the title bar: the logo, the title and Read / Edit on the left, ⋮, the apps and the account on the right (always); between
  // them the buttons each person chooses, in their order (⋮ → Customise the bars, kept with the account), as in SavForms.
  // Kept apart from the bar of the tracker (prefs().itemBars): the two bars have different buttons
  const T2 = own ? { star, cook: cookB, share: shareB, duplicate: iconBtn('copy-plus', t('duplicate'), () => Promise.resolve(duplicate()).catch(fail)), print: iconBtn('printer', t('print'), () => print()) } : {};
  const TITLE_ITEMS = [['star', 'star', t('favourite')], ...(cookB ? [['cook', 'chef-hat', t('cook_mode')]] : []), ['share', 'user-plus', t('share')], ['duplicate', 'copy-plus', t('duplicate')], ['print', 'printer', t('print')]];
  const TITLE_DEF = ['~', 'star', 'cook', 'share'];
  const barPick = () => (BARS ? BARS.pick(prefs().itemBars?.title, TITLE_DEF, TITLE_ITEMS) : TITLE_DEF);
  const top = h('header.etop');
  const layoutTitle = () => put(top, homeA, etitle, modeSel, own ? (BARS ? BARS.layout(barPick()) : TITLE_DEF).map((k) => (k === '|' ? h('span.esep.so-sep') : k === '_' ? h('i.bgap') : k === '~' ? h('div.spacer') : T2[k])) : h('div.spacer'), more, account);
  function barsDialog() {
    BARS.dialog({ bars: [{ id: 'title', items: TITLE_ITEMS, def: TITLE_DEF, before: [[null, draft.title || t('untitled')], ['pencil', t('mode')]], after: [['ellipsis-vertical', t('more')], ['layout-grid', 'SavOffice'], ['user', 'Account']] }], value: { title: barPick() },
      save: async (v) => { await setPrefs({ itemBars: { ...(prefs().itemBars || {}), ...v } }); layoutTitle(); } });
  }
  layoutTitle();
  // a right click (a long press) on the bar or on one of its buttons: «Customise bar», the window on that bar
  if (own) BARS?.attach?.({ title: top }, barsDialog);

  // ---------------------------------------------------------------- on the left: the items of the tracker (as the slides of SavPresentations)
  const left = h('aside.eleft'), list = S.T?.items || [];
  const F = (() => { try { return JSON.parse(sessionStorage.getItem('savtrackers-f-' + (tracker.id || src.s)) || '{}'); } catch { return {}; } })();
  const by = { title: (a, b) => (a.title || '').localeCompare(b.title || '', undefined, { sensitivity: 'base' }), rating: (a, b) => ratingOf(tracker, b) - ratingOf(tracker, a), created: (a, b) => (b.created || '').localeCompare(a.created || ''),
    date: (a, b) => (dateOf(tracker, b) || '0').localeCompare(dateOf(tracker, a) || '0'), date_asc: (a, b) => (dateOf(tracker, a) || '9').localeCompare(dateOf(tracker, b) || '9') }[F.sort || tracker.settings?.sort] || ((a, b) => (b.updated || '').localeCompare(a.updated || ''));
  const ordered = [...list].sort(by), at = ordered.findIndex((x) => x.id === item.id);
  const lq = h('sav-input', { type: 'search', size: 'sm', placeholder: t('search'), clearable: true, 'aria-label': t('search') }, icon('search', { slot: 'prefix' }));
  lq.addEventListener('keydown', (e) => e.stopPropagation());
  const rows = h('div.ilist', { role: 'list' });
  const thumbOf = (x) => { const pf = fields.find((f) => f.type === 'photos' && x.data?.[f.k]?.length); const pid = x.cover || (pf ? x.data[pf.k][0] : null); return pid ? h('span.ith', { style: `background-image:url("${ctx.photo(pid, true)}")` }) : h('span.ith.ic', { style: `--c:${tracker.color}` }, icon(tracker.icon || 'list-checks')); };
  const drawRows = () => {
    const q = (lq.value || '').trim().toLowerCase();
    put(rows, ordered.filter((x) => !q || (x.title || '').toLowerCase().includes(q)).map((x) => { const d = dateOf(tracker, x); return h('a.irow', { role: 'listitem', href: open(x), class: x.id === item.id ? 'on' : '', 'aria-current': x.id === item.id ? 'page' : null, onclick: (e) => { e.preventDefault(); if (x.id !== item.id) leave(open(x)); } },
      thumbOf(x), h('span.irt', h('b', x.id === item.id ? draft.title || t('untitled') : x.title || t('untitled')), d ? h('small', dayText(d, { short: true })) : null), x.starred ? icon('star-on', { class: 'ist' }) : null); }));
  };
  lq.addEventListener('input', drawRows); lq.addEventListener('sav-clear', drawRows);
  // a new item of the same tracker: in ⋮ and in ⌘J, not as a button in the side panel (as SavDocuments and SavNotes)
  const newItem = async () => { await save(); const r = await api('trk.item.save', { tracker: tracker.id, title: '', data: {} }); S.T?.items?.unshift(r.item); go(`${base}/i/${r.item.id}/edit`); };
  const hasLeft = list.length > 0;
  if (hasLeft) { put(left, h('div.phead', h('h2', tracker.name), iconBtn('panel-left-close', t('close'), () => toggleLeft())), h('div.lsearch', lq), rows); drawRows(); }
  const LK = 'savtrackers-left';
  const toggleLeft = (on) => { const v = on ?? !frame.classList.contains('left-open'); frame.classList.toggle('left-open', v && hasLeft); leftB?.on(v && hasLeft); if (!mobile()) localStorage.setItem(LK, v ? '1' : '0'); };

  // ---------------------------------------------------------------- under the item: the status bar
  const nav = (d) => { const x = ordered[at + d]; if (x) leave(open(x)); };
  const filled = fields.filter((f) => f.type !== 'section' || draft.data[f.k]?.length).filter((f) => !isEmpty(f, draft.data[f.k])).length;
  const leftB = hasLeft ? iconBtn('panel-left', t('items_panel'), () => toggleLeft(), { place: 'top' }) : null; // lit while the panel is open, as in the other apps
  // the one panel, Details: its button on the right of the status bar, lit while it is open (as leftB on the left)
  const infoB = iconBtn('info', t('tab_details'), () => setTab('details'), { place: 'top' });
  const bottom = h('div.ebottom', leftB,
    at >= 0 ? [iconBtn('chevron-left', t('prev_item'), () => nav(-1), { place: 'top', disabled: at <= 0 }), h('span.epos', t('n_of', { n: at + 1, of: ordered.length })), iconBtn('chevron-right', t('next_item'), () => nav(1), { place: 'top', disabled: at >= ordered.length - 1 })] : null,
    h('span.efill', t('fields_filled', { n: filled, of: fields.length })), h('div.spacer'), infoB);

  // ---------------------------------------------------------------- on the right: Details, the one panel (no rail, as in SavDrive and SavPhotos)
  const panel = h('aside.epanel');
  const TABS = [['details', 'info']];
  let tab = (() => { const v = localStorage.getItem('savtrackers-panel'); return mobile() ? '' : v === null ? 'details' : v; })();
  if (!TABS.some((x) => x[0] === tab)) tab = '';
  function drawRail() { infoB.on(!!tab); }
  function setTab(k, force) {
    tab = force || tab !== k ? k : '';
    if (!mobile()) localStorage.setItem('savtrackers-panel', tab);
    frame.classList.toggle('has-panel', !!tab);
    drawRail(); drawPanel();
  }
  const sec = (title, ...kids) => h('section.psec', title ? h('h3', title) : null, ...kids);
  const kv = (label, value) => (value ? h('div.kv', h('small.muted', label), h('span', value)) : null);
  const appT = (ic, label, text, run) => tile(label, run, { class: 'apt' }, icon(ic), h('div', h('b', label), h('small.muted', text)));
  function drawPanel() {
    if (!tab) return put(panel);
    let body;
    if (tab === 'details') {
      const totals = fields.filter((f) => f.type === 'section' && draft.data[f.k]?.length).flatMap((f) => [[f.label, String(draft.data[f.k].length)], ...sectionTotals(f, draft.data[f.k]).map(([sf, n]) => [sf.label, totalText(sf, n)])]);
      body = [sec(null, kv(t('tracker'), tracker.name), kv(t('item_created'), dayText(item.created?.slice(0, 10))), kv(t('item_changed'), dayText(item.updated?.slice(0, 10))), kv(t('fields'), t('fields_filled', { n: filled, of: fields.length })), !own && S.T?.by ? kv(t('shared_by_l'), S.T.by) : null),
        // «Report» (DSA): who opened a read-only link (../../assets/savoffice/report.js, report.add of the API)
        !own ? sec(null, reportButton(() => reportDialog({ what: item.title || t('untitled'), signedIn: !!S.user, send: (b) => api('report.add', { kind: 'item', ...(src.si ? { si: src.si } : { s: src.s, i: item.id }), ...b }) }))) : null,
        totals.length ? sec(t('totals'), ...totals.map(([l, v]) => kv(l, v))) : null,
        own ? sec(null, btn(t('edit_fields'), { icon: 'sliders-horizontal', size: 'sm', onclick: () => leave(`#/t/${tracker.id}/fields`) })) : null,
        // what was the «Other apps» panel: a section at the bottom of Details, as «With SavOffice» in SavTasks
        own ? sec(t('with_office'), h('p.muted.hint', t('apps_panel_t')), h('div.apts',
          dates() ? appT('calendar-plus', 'SavCalendar', t('to_calendar'), calendar) : null, splits && tracker.template === 'trips' ? appT('wallet', 'SavSplits', t('to_splits'), splits) : null,
          appT('party-popper', 'SavInvites', t('to_invites'), invite), appT('file-text', 'SavDocuments', t('to_documents'), () => toDocuments(tracker, draft, fields, textOf, ingLine).catch(fail)),
          ctx.cook ? appT('chef-hat', t('cook_mode'), t('cook_mode_t'), ctx.cook) : null, appT('calendar-arrow-down', t('ics'), t('ics_t'), ics))) : null];
    }
    put(panel, h('div.phead', h('h2', t('tab_' + tab)), iconBtn('x', t('close'), () => setTab(tab))), h('div.pbody', body));
  }

  const frame = h('div.writer.itemw', { style: `--tc:${tracker.color}` }, top, h('div.emain.norail', left, h('section.ecenter', desk, bottom), panel));
  if (hasLeft && (mobile() ? false : localStorage.getItem(LK) !== '0')) frame.classList.add('left-open');
  leftB?.on(frame.classList.contains('left-open'));
  backCloses(frame, 'has-panel', () => { if (tab) setTab(tab); }); backCloses(frame, 'left-open', () => toggleLeft(false));
  // on a phone the list lies over the page: a tap beside it closes it
  frame.querySelector('.ecenter').addEventListener('click', (e) => { if (mobile() && frame.classList.contains('left-open')) { e.preventDefault(); e.stopPropagation(); toggleLeft(false); } }, true);
  if (tab) frame.classList.add('has-panel');
  put(root, frame);
  drawRail(); drawPanel(); draw();
  document.title = `${draft.title || t('untitled')} – ${tracker.name}`;
  commands([tracker.name, [own ? ['check', t('k_save'), () => save(), 'Mod+S'] : null, own ? ['plus', t('new_item'), () => newItem().catch(fail)] : null, own ? ['pencil', editing ? t('mode_read') : t('mode_edit'), () => goMode(!editing), 'E'] : null, own ? ['user-plus', t('share_item'), share] : null, ctx.cook ? ['chef-hat', t('cook_mode'), ctx.cook] : null,
    hasLeft ? ['panel-left', t('items_panel'), () => toggleLeft()] : null, ...TABS.map(([k, ic]) => [ic, t('tab_' + k), () => setTab(k, true)]), own ? ['trash', t('to_trash'), () => del().catch(fail)] : null]]);

  const keys = (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); return; }
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('sav-dialog[open]')) return;
    if (e.composedPath().some((x) => /^(input|textarea|sav-input|sav-textarea|sav-number-input|sav-select|sav-chip-input|sav-date-picker)$/.test(x.localName || ''))) return;
    if (e.key === 'e' && own) { e.preventDefault(); goMode(!editing); }
    if (e.key === '[' || e.key === ']') { e.preventDefault(); nav(e.key === '[' ? -1 : 1); }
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
