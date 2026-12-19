/**
 * The types of field: for each, how its value reads (view), how it is written (editor), its words for the search and
 * for a table (textOf) and whether it says anything (isEmpty). A section repeats its fields in rows (the days of a trip).
 *
 * ctx: { tracker, item, own (the owner: may change things from the page), upload(files) -> pids, photo(pid, small) -> address,
 *        patch(key, value) (a change made while reading: a box ticked, an episode watched), suggest(key) -> words used,
 *        auto(stats) (a GPS track read: the fields with opts.auto take its numbers), cook(), shop(k) }
 */
import { btn, confirm, dialog, empty, fail, h, icon, iconBtn, toast } from './ui.js';
import { getLang, t } from './i18n.js';
import { coordsOf, findTowns, geoMap, osmLink } from './map.js';
import { readTrack, profile, toGpx } from './gpx.js';
import { fmtQty, ingLine, parseLine, stepMinutes } from './kitchen.js';
import { pickMedia } from './apps.js';

export const TYPE_ICON = { text: 'type', longtext: 'align-left', number: 'hash', rating: 'star', date: 'calendar', period: 'calendar-range', duration: 'timer', tags: 'tags', link: 'link', photos: 'images', checklist: 'list-checks', choice: 'list', place: 'map-pin', gpx: 'route', ingredients: 'carrot', steps: 'list-ordered', episodes: 'tv', log: 'history', section: 'rows-3' };
export const BASE_TYPES = ['text', 'longtext', 'number', 'rating', 'date', 'period', 'duration', 'tags', 'link', 'photos', 'checklist', 'choice'];
export const SPECIAL_TYPES = ['place', 'gpx', 'ingredients', 'steps', 'episodes', 'log', 'section'];

// ------------------------------------------------------------------ small helpers

const locale = () => (getLang() === 'it' ? 'it-IT' : 'en-GB');
export const fmtNum = (v, dec = 2, group = true) => (v === null || v === undefined || v === '' ? '' : Number(v).toLocaleString(locale(), { maximumFractionDigits: dec, useGrouping: group }));
/** A year (the field "year" of the templates, or opts.plain) is written with no thousands separator: 2024, not 2,024. */
const numOf = (f, v) => fmtNum(v, f.opts?.dec ?? 2, !(f.k === 'year' || f.opts?.plain));
export const dayText = (d, o = {}) => (d ? new Date(d + 'T12:00:00').toLocaleDateString(locale(), { day: 'numeric', month: o.short ? 'short' : 'long', year: o.noYear ? undefined : 'numeric', weekday: o.weekday ? 'short' : undefined }) : '');
export function durText(min) {
  if (min === null || min === undefined || min === '') return '';
  const hh = Math.floor(min / 60), mm = Math.round(min % 60);
  return hh ? `${hh} h${mm ? ' ' + mm + ' min' : ''}` : `${mm} min`;
}
export const days = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000) + 1;
export function periodText(v, short = false) {
  if (!v || (!v.s && !v.e)) return '';
  if (!v.e || v.e === v.s) return dayText(v.s || v.e, { short });
  if (!v.s) return '… ' + dayText(v.e, { short });
  const a = new Date(v.s + 'T12:00:00'), b = new Date(v.e + 'T12:00:00'), same = a.getFullYear() === b.getFullYear();
  const left = a.toLocaleDateString(locale(), { day: 'numeric', month: same && a.getMonth() === b.getMonth() ? undefined : short ? 'short' : 'long', year: same ? undefined : 'numeric' });
  return `${left} – ${dayText(v.e, { short })}`;
}
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const newKey = (p = 'f') => p + Math.random().toString(36).slice(2, 8).replace(/[^a-z0-9]/g, 'x');
export const rowId = () => Math.random().toString(36).slice(2, 10).replace(/[^a-zA-Z0-9]/g, 'x').padEnd(8, 'x');
const noKeys = (n) => { n.addEventListener('keydown', (e) => e.stopPropagation()); return n; };
const choiceOf = (f, v) => (f.opts?.options || []).find((o) => o.v === v);
const linkify = (text) => { const out = []; let last = 0; for (const m of String(text).matchAll(/https?:\/\/[^\s<>"]+[^\s<>".,;:!?)]/g)) { out.push(text.slice(last, m.index), h('a', { href: m[0], target: '_blank', rel: 'noopener noreferrer' }, m[0])); last = m.index + m[0].length; } out.push(text.slice(last)); return out; };

/** The icons of a rating: n of max, as stars, flames, hearts or dots. */
export function ratingView(n, max = 5, ic = 'star', small = false) {
  return h('span.rate' + (small ? '.sm' : ''), { class: 'r-' + ic, title: `${n}/${max}`, 'aria-label': `${n}/${max}` }, Array.from({ length: max }, (_, i) => icon(i < n ? ic + '-on' : ic, { class: i < n ? 'on' : '' })));
}
/** A rating to give: the rating of SavComponents (sav-rating), its icon and colour by the kind of rating (stars, flames,
 * hearts, dots). show: its name as the label of the control, as the other fields of the editor; else only for screen readers. */
const RATE_C = { flame: '#ea580c', heart: '#e11d48', circle: 'var(--tc)' };
function ratingInput(value, max, ic, onpick, label, show = false) {
  const r = h('sav-rating', { value: value || 0, max, icon: ic, [show ? 'label' : 'aria-label']: label, class: 'rinput', style: RATE_C[ic] ? `--color:${RATE_C[ic]}` : null });
  r.addEventListener('change', (e) => onpick((e.detail?.value ?? r.value) || null));
  return r;
}

// ------------------------------------------------------------------ what a value says

export function isEmpty(f, v) {
  if (v === null || v === undefined || v === '') return true;
  if (Array.isArray(v)) return !v.length;
  if (f.type === 'period') return !v.s && !v.e;
  if (f.type === 'ingredients') return !v.g?.some((g) => g.i?.length);
  if (f.type === 'episodes') return !v.s?.length;
  return false;
}

/** The words of a value (the search, a cell of a table). */
export function textOf(f, v, deep = true) {
  if (isEmpty(f, v)) return '';
  switch (f.type) {
    case 'number': return numOf(f, v) + (f.opts?.unit ? ' ' + f.opts.unit : '');
    case 'rating': return `${v}/${f.opts?.max || 5}`;
    case 'date': return v;
    case 'period': return [v.s, v.e].filter(Boolean).join(' – ');
    case 'duration': return durText(v);
    case 'tags': return v.join(', ');
    case 'link': return v.map((x) => x.l ? `${x.l} ${x.u}` : x.u).join(' ');
    case 'photos': return '';
    case 'checklist': return v.map((x) => x.t).join(', ');
    case 'choice': return v.map((x) => choiceOf(f, x)?.l || x).join(', ');
    case 'place': return v.map((x) => x.n || `${x.lat}, ${x.lon}`).join(', ');
    case 'gpx': return [v.n, v.km ? fmtNum(v.km, 1) + ' km' : ''].filter(Boolean).join(' ');
    case 'ingredients': return v.g.flatMap((g) => g.i.map((x) => ingLine(x))).join(', ');
    case 'steps': return v.map((x) => x.t).join(' ');
    case 'episodes': { const [w, n] = epCount(v); return `${w}/${n}`; }
    case 'log': return v.map((x) => x.d).join(', ');
    case 'section': return deep ? v.map((row) => (f.fields || []).map((sf) => textOf(sf, row[sf.k])).filter(Boolean).join(' ')).join(' · ') : String(v.length);
    default: return String(v);
  }
}

export const epCount = (v) => (v?.s || []).reduce((a, s) => [a[0] + (s.w || 0), a[1] + (s.n || 0)], [0, 0]);
/** The next episode to watch: [season index, episode number] or null. */
export const nextEpisode = (v) => { const s = v?.s || []; for (let i = 0; i < s.length; i++) if ((s[i].w || 0) < (s[i].n || 0)) return [i, (s[i].w || 0) + 1]; return null; };

/** A short line for a card: the value as few words (or a small piece of interface). */
export function chipOf(f, v) {
  if (isEmpty(f, v)) return null;
  switch (f.type) {
    case 'rating': return ratingView(v, f.opts?.max || 5, f.opts?.icon || 'star', true);
    case 'choice': return v.map((x) => { const o = choiceOf(f, x); return o ? h('span.cbadge', { style: o.c ? `--c:${o.c}` : null }, o.i ? icon(o.i) : null, o.l) : null; });
    case 'period': return h('span.cmeta', icon('calendar'), periodText(v, true));
    case 'date': return h('span.cmeta', icon('calendar'), dayText(v, { short: true }));
    case 'episodes': { const [w, n] = epCount(v); return n ? h('span.cmeta', icon('tv'), `${w}/${n}`) : null; }
    case 'duration': return h('span.cmeta', icon('timer'), durText(v));
    case 'tags': return h('span.cmeta', icon('tag'), v.slice(0, 3).join(', '));
    case 'section': return h('span.cmeta', icon(TYPE_ICON.section), String(v.length));
    default: { const s = textOf(f, v, false); return s ? h('span.cmeta', s.length > 40 ? s.slice(0, 40) + '…' : s) : null; }
  }
}

// ------------------------------------------------------------------ photos

/** Photos in a row; pressed: big, one after the other. */
export function gallery(pids, ctx, o = {}) {
  if (!pids?.length) return null;
  return h('div.gal' + (o.small ? '.small' : ''), pids.map((p, i) => h('button.gph', { type: 'button', 'aria-label': t('photo_n', { n: i + 1 }), onclick: () => lightbox(pids, i, ctx) }, h('img', { src: ctx.photo(p, true), alt: '', loading: 'lazy', decoding: 'async' }))));
}
export function lightbox(pids, i, ctx) {
  let n = i;
  const img = h('img.lbimg', { alt: '' }), count = h('span.muted.small');
  const show = () => { img.src = ctx.photo(pids[n]); count.textContent = `${n + 1} / ${pids.length}`; };
  const d = dialog({ title: t('photos'), width: '64rem', cls: 'lbox', body: h('div.lb', img, pids.length > 1 ? h('div.prow.lbnav', iconBtn('chevron-left', t('previous'), () => { n = (n + pids.length - 1) % pids.length; show(); }), count, iconBtn('chevron-right', t('next'), () => { n = (n + 1) % pids.length; show(); }), h('span.grow'), btn(t('download'), { size: 'sm', icon: 'download', onclick: () => { const a = h('a', { href: ctx.photo(pids[n]) + '&dl=1', download: '' }); a.click(); } })) : null) });
  d.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') { n = (n + 1) % pids.length; show(); } if (e.key === 'ArrowLeft') { n = (n + pids.length - 1) % pids.length; show(); } });
  show();
}
const pickFiles = (accept, multiple = true) => new Promise((res) => { const i = h('input', { type: 'file', accept, multiple: multiple || null, style: 'display:none' }); i.addEventListener('change', () => { res([...i.files]); i.remove(); }); document.body.append(i); i.click(); });

function photosEditor(value, onchange, ctx, max = 200) {
  let list = [...(value || [])];
  const box = h('div.phed'), set = () => { onchange(list.length ? list : null); draw(); };
  const add = async (files) => {
    if (!files.length) return;
    const wait = h('div.gph.busy', h('sav-spinner'));
    grid.append(wait);
    try { for (const f of files.slice(0, max - list.length)) { const p = await ctx.upload(f); list.push(p); set(); grid.append(wait); } } catch (e) { fail(e); } finally { wait.remove(); }
  };
  const grid = h('div.gal.edit');
  const draw = () => { foot.hidden = list.length >= max; grid.replaceChildren(...list.map((p, i) => h('div.gph', h('img', { src: ctx.photo(p, true), alt: '' }), h('div.gtools', i ? iconBtn('arrow-left', t('move_left'), () => { [list[i - 1], list[i]] = [list[i], list[i - 1]]; set(); }) : null, iconBtn('x', t('remove'), () => { list.splice(i, 1); set(); })))),
  ); };
  // the drop zone of SavComponents (a click chooses from the device), as the pictures of SavDocuments; next to it the
  // window of the suite with SavDrive and SavPhotos
  const zone = h('sav-dropzone', { label: t('photos_drop'), accept: 'image/*,.heic,.heif', multiple: true, class: 'phzone' });
  zone.addEventListener('change', () => { const fl = [...(zone.files || [])]; zone.formResetCallback?.(); add(fl.filter((f) => /^image\//.test(f.type) || /\.hei[cf]$/i.test(f.name))); });
  const more = btn(t('photos_more'), { icon: 'image-plus', size: 'sm', appearance: 'outline', variant: 'neutral', onclick: () => pickMedia((files) => add(files), max - list.length > 1).catch(async () => add(await pickFiles('image/*,.heic,.heif'))) });
  const foot = h('div.phfoot', zone, h('div.prow', more));
  draw();
  box.append(grid, foot);
  return box;
}

// ------------------------------------------------------------------ places

function placeDialog(start, onpick) {
  let at = start?.lat !== null && start?.lat !== undefined ? [start.lat, start.lon] : null;
  const name = noKeys(h('sav-input', { label: t('place_name'), value: start?.n || '', size: 'sm' }));
  const coords = h('small.muted', at ? `${at[0]}, ${at[1]}` : t('place_tap'));
  const map = geoMap({ points: at ? [{ lat: at[0], lon: at[1] }] : [], focus: at, onPick: (lat, lon) => { at = [lat, lon]; coords.textContent = `${lat}, ${lon}`; map.update({ points: [{ lat, lon }] }, false); } });
  map.classList.add('pick');
  dialog({ title: t('place_pick'), width: '46rem', body: h('div.form', name, map, coords), onclose: () => map.destroy(), actions: [{ label: t('cancel') }, { label: t('save'), primary: true, run: () => { if (!name.value.trim() && !at) return false; onpick({ n: name.value.trim(), lat: at ? at[0] : null, lon: at ? at[1] : null }); } }] });
}

function placesEditor(value, onchange, ctx) {
  let list = [...(value || [])];
  const box = h('div.pled'), rows = h('div.plist'), set = () => { onchange(list.length ? list : null); draw(); };
  const addPlace = (p) => { if (list.length >= 60) return; list.push({ n: p.n || '', lat: p.lat ?? null, lon: p.lon ?? null, c: p.c || '', note: '' }); set(); };
  const search = noKeys(h('sav-input', { placeholder: t('place_search'), size: 'sm', clearable: true }, icon('search', { slot: 'prefix' })));
  const sugg = h('div.psugg');
  let seq = 0;
  search.addEventListener('input', async () => {
    const q = search.value, n = ++seq, c = coordsOf(q);
    if (c) { sugg.replaceChildren(btn(`${t('place_coords')}: ${c[0]}, ${c[1]}`, { size: 'sm', icon: 'map-pin', onclick: () => { addPlace({ n: '', lat: c[0], lon: c[1] }); search.value = ''; sugg.replaceChildren(); } })); return; }
    const found = await findTowns(q);
    if (n !== seq) return;
    sugg.replaceChildren(...found.map((p) => btn(p.n, { size: 'sm', appearance: 'soft', icon: 'map-pin', onclick: () => { addPlace(p); search.value = ''; sugg.replaceChildren(); } })),
      q.trim().length > 1 ? btn(t('place_as_text', { n: q.trim() }), { size: 'sm', appearance: 'ghost', icon: 'plus', onclick: () => { placeDialog({ n: q.trim() }, addPlace); search.value = ''; sugg.replaceChildren(); } }) : null);
  });
  const here = () => { if (!navigator.geolocation) return fail({ code: 'geo_off' }); navigator.geolocation.getCurrentPosition((p) => addPlace({ n: '', lat: Math.round(p.coords.latitude * 1e5) / 1e5, lon: Math.round(p.coords.longitude * 1e5) / 1e5 }), () => fail({ code: 'geo_off' }), { enableHighAccuracy: true, timeout: 15000 }); };
  const draw = () => rows.replaceChildren(...list.map((p, i) => h('div.plrow', icon('map-pin'), h('div.grow', h('b', p.n || t('place')), p.lat !== null ? h('small.muted', `${p.lat}, ${p.lon}`) : h('small.muted', t('place_nocoords'))),
    iconBtn('pencil', t('edit'), () => placeDialog(p, (np) => { list[i] = { ...p, ...np }; set(); })), iconBtn('x', t('remove'), () => { list.splice(i, 1); set(); }))));
  draw();
  box.append(rows, search, sugg, h('div.prow.wrap', btn(t('place_on_map'), { size: 'sm', icon: 'map', onclick: () => placeDialog(null, addPlace) }), btn(t('place_here'), { size: 'sm', icon: 'locate-fixed', onclick: here })));
  return box;
}

// ------------------------------------------------------------------ GPS tracks

/** The elevation along a track, as a small drawing. */
function elevation(pts) {
  const pr = profile(pts);
  if (pr.length < 3) return null;
  const W = 600, H = 90, km = pr[pr.length - 1][0] || 1, lo = Math.min(...pr.map((p) => p[1])), hi = Math.max(...pr.map((p) => p[1])), span = Math.max(20, hi - lo);
  const line = pr.map(([x, y]) => `${((x / km) * W).toFixed(1)},${(H - 6 - ((y - lo) / span) * (H - 16)).toFixed(1)}`).join(' ');
  return h('div.elev', h('span', { html: `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><polygon points="0,${H} ${line} ${W},${H}" class="ea"/><polyline points="${line}" class="el"/></svg>` }), h('small.muted', `${Math.round(lo)} – ${Math.round(hi)} m`));
}
export const trackStats = (v) => h('div.tstats', v.km ? h('span', icon('route'), fmtNum(v.km, 1) + ' km') : null, v.up ? h('span', icon('trending-up'), fmtNum(v.up, 0) + ' m') : null, v.down ? h('span', icon('trending-down'), fmtNum(v.down, 0) + ' m') : null, v.min ? h('span', icon('timer'), durText(v.min)) : null);
function gpxView(v, ctx, big = false) {
  const map = geoMap({ lines: [{ pts: v.pts }], points: [{ lat: v.pts[0][0], lon: v.pts[0][1], label: t('start'), color: '#15803d' }, { lat: v.pts[v.pts.length - 1][0], lon: v.pts[v.pts.length - 1][1], label: t('finish'), color: '#b3261e' }], compact: !big });
  return h('div.gpx', v.n ? h('b', v.n) : null, trackStats(v), map, elevation(v.pts),
    h('div.prow', btn(t('gpx_download'), { size: 'sm', appearance: 'ghost', icon: 'download', onclick: () => { const a = h('a', { href: URL.createObjectURL(new Blob([toGpx(v)], { type: 'application/gpx+xml' })), download: (v.n || 'track').replace(/[\\/:*?"<>|]+/g, '-') + '.gpx' }); a.click(); } })));
}
function gpxEditor(value, onchange, ctx) {
  const box = h('div.gpxed');
  const read = async () => {
    const [f] = await pickFiles('.gpx,.kml,.geojson,.json,application/gpx+xml', false);
    if (!f) return;
    try { const v = await readTrack(f); onchange(v); ctx.auto?.(v); draw(v); toast(t('gpx_read', { km: fmtNum(v.km, 1) }), 'success'); } catch (e) { fail(e.code ? e : { code: 'gpx_bad' }); }
  };
  const draw = (v) => box.replaceChildren(...(v ? [gpxView(v, ctx), h('div.prow', btn(t('gpx_replace'), { size: 'sm', icon: 'upload', onclick: read }), btn(t('remove'), { size: 'sm', appearance: 'ghost', variant: 'danger', icon: 'trash', onclick: () => { onchange(null); draw(null); } }))]
    : [h('div.gpxempty', icon('route'), h('span.muted', t('gpx_none')), btn(t('gpx_import'), { size: 'sm', icon: 'upload', onclick: read }))]));
  draw(value);
  return box;
}

// ------------------------------------------------------------------ ingredients

/** Ingredients to read, with the servings to change (the quantities follow). */
function ingredientsView(f, v, ctx) {
  let sv = v.sv || 4;
  const list = h('div.ings'), num = h('b.svn');
  const draw = () => {
    const k = sv / (v.sv || 4);
    num.textContent = `${fmtNum(sv, 2)} ${v.su || t('servings')}`;
    list.replaceChildren(...v.g.map((g) => h('div.ingg', g.n ? h('h4', g.n) : null, h('ul', g.i.map((x) => h('li', h('b.iq', [x.q !== null && x.q !== undefined ? fmtQty(x.q * k, x.u) : '', x.u].filter(Boolean).join(' ')), h('span', x.t), x.note ? h('small.muted', ' ' + x.note) : null))))));
  };
  const step = (d) => { sv = Math.max(d < 0 && sv <= 1 ? 0.5 : 1, Math.round((sv + d) * 2) / 2); if (sv < 1) sv = 0.5; draw(); };
  draw();
  const tools = h('div.prow.wrap.ingt', h('div.serv', iconBtn('minus', t('fewer'), () => step(-1)), num, iconBtn('plus', t('more_servings'), () => step(1))), h('span.grow'),
    ctx.shop ? btn(t('shop_add'), { size: 'sm', icon: 'shopping-basket', onclick: () => ctx.shop(v, sv / (v.sv || 4)) }) : null);
  return h('div.ingv', tools, list);
}
function ingredientsEditor(value, onchange, ctx) {
  const v = value ? JSON.parse(JSON.stringify(value)) : { sv: 4, su: '', g: [{ n: '', i: [] }] };
  if (!v.g.length) v.g.push({ n: '', i: [] });
  const box = h('div.inged'), set = () => onchange(v.g.some((g) => g.i.length || g.n) ? v : null);
  const head = h('div.prow.wrap', noKeys(h('sav-number-input', { label: t('servings_for'), value: v.sv, min: 0.25, max: 999, step: 1, size: 'sm', style: 'width:9rem', onchange: (e) => { const n = parseFloat(String(e.currentTarget.value).replace(',', '.')); if (n > 0) { v.sv = n; set(); } } })),
    noKeys(h('sav-input', { label: t('servings_unit'), value: v.su, placeholder: t('servings'), size: 'sm', style: 'width:12rem', oninput: (e) => { v.su = e.currentTarget.value; set(); } })));
  const groups = h('div.stack');
  const row = (g, x, gi, xi) => h('div.ingrow',
    noKeys(h('sav-input', { 'aria-label': t('qty'), value: x.q ?? '', size: 'sm', class: 'iq', inputmode: 'decimal', oninput: (e) => { const s = e.currentTarget.value.trim(); x.q = s === '' ? null : parseLine(s + ' x').q ?? x.q; set(); } })),
    noKeys(h('sav-input', { 'aria-label': t('unit'), value: x.u, placeholder: t('unit'), size: 'sm', class: 'iu', oninput: (e) => { x.u = e.currentTarget.value.trim(); set(); } })),
    noKeys(h('sav-input', { 'aria-label': t('ingredient'), value: x.t, placeholder: t('ingredient'), size: 'sm', class: 'it', oninput: (e) => { x.t = e.currentTarget.value; set(); } })),
    noKeys(h('sav-input', { 'aria-label': t('note'), value: x.note, placeholder: t('note'), size: 'sm', class: 'in', oninput: (e) => { x.note = e.currentTarget.value; set(); } })),
    iconBtn('x', t('remove'), () => { g.i.splice(xi, 1); set(); draw(); }));
  const draw = () => groups.replaceChildren(...v.g.map((g, gi) => {
    const adder = noKeys(h('sav-input', { placeholder: t('ing_add_ph'), size: 'sm', class: 'ingadd' }, icon('plus', { slot: 'prefix' })));
    adder.addEventListener('keydown', (e) => { if (e.key !== 'Enter' || !adder.value.trim()) return; e.preventDefault(); g.i.push(parseLine(adder.value)); adder.value = ''; set(); draw(); groups.querySelectorAll('.ingadd')[gi]?.focus(); });
    adder.addEventListener('paste', (e) => { const s = e.clipboardData?.getData('text') || ''; if (!s.includes('\n')) return; e.preventDefault(); for (const l of s.split(/\n+/)) if (l.trim()) g.i.push(parseLine(l)); set(); draw(); });
    return h('div.ingg.ed', h('div.prow', noKeys(h('sav-input', { value: g.n, placeholder: v.g.length > 1 ? t('ing_group_ph') : t('ing_group_opt'), size: 'sm', class: 'grow', oninput: (e) => { g.n = e.currentTarget.value; set(); } })), v.g.length > 1 ? iconBtn('trash', t('ing_group_del'), () => { v.g.splice(gi, 1); set(); draw(); }) : null),
      g.i.map((x, xi) => row(g, x, gi, xi)), adder);
  }));
  draw();
  box.append(head, groups, h('div.prow.wrap', btn(t('ing_group_add'), { size: 'sm', icon: 'plus', appearance: 'ghost', onclick: () => { v.g.push({ n: '', i: [] }); draw(); } }), btn(t('paste_list'), { size: 'sm', icon: 'clipboard-paste', appearance: 'ghost', onclick: () => pasteDialog(t('ing_paste_t'), (lines) => { v.g[v.g.length - 1].i.push(...lines.map(parseLine)); set(); draw(); }) })));
  return box;
}
function pasteDialog(text, onlines) {
  const ta = noKeys(h('sav-textarea', { rows: 8, placeholder: text, 'aria-label': text }));
  dialog({ title: t('paste_list'), width: '30rem', body: h('div.form', h('p.muted', text), ta), actions: [{ label: t('cancel') }, { label: t('add'), primary: true, run: () => { const l = String(ta.value || '').split(/\n+/).map((x) => x.trim()).filter(Boolean); if (l.length) onlines(l); } }] });
}

// ------------------------------------------------------------------ steps

function stepsView(v, ctx) {
  return h('div.stepsv', ctx.cook ? h('div.prow', btn(t('cook_mode'), { icon: 'chef-hat', variant: 'primary', appearance: 'soft', onclick: () => ctx.cook() })) : null,
    h('ol.steps-l', v.map((s, i) => h('li', h('span.snum', String(i + 1)), h('div.grow', h('p', linkify(s.t)), gallery(s.p, ctx, { small: true }), s.m ? h('span.cmeta', icon('timer'), durText(s.m)) : null)))));
}
function stepsEditor(value, onchange, ctx) {
  const list = JSON.parse(JSON.stringify(value || []));
  const box = h('div.stepsed'), rows = h('div.stack'), set = () => onchange(list.length ? list : null);
  const draw = () => rows.replaceChildren(...list.map((s, i) => {
    const mins = noKeys(h('sav-number-input', { 'aria-label': t('timer_min'), label: t('timer_min'), value: s.m ?? '', min: 0, max: 10000, step: 1, size: 'sm', style: 'width:8rem' }));
    mins.addEventListener('change', () => { const n = parseInt(mins.value, 10); s.m = n > 0 ? n : null; set(); });
    const ta = noKeys(h('sav-textarea', { value: s.t, rows: 3, resize: 'auto', 'aria-label': t('step_n', { n: i + 1 }), placeholder: t('step_ph') }));
    ta.addEventListener('input', () => { s.t = ta.value; set(); });
    ta.addEventListener('change', () => { if (!s.m) { const m = stepMinutes(s.t); if (m) { s.m = m; mins.value = m; set(); } } });
    return h('div.steped', h('div.prow', h('span.snum', String(i + 1)), h('span.grow'), i ? iconBtn('arrow-up', t('move_up'), () => { [list[i - 1], list[i]] = [list[i], list[i - 1]]; set(); draw(); }) : null, i < list.length - 1 ? iconBtn('arrow-down', t('move_down'), () => { [list[i + 1], list[i]] = [list[i], list[i + 1]]; set(); draw(); }) : null, iconBtn('x', t('remove'), () => { list.splice(i, 1); set(); draw(); })),
      ta, h('div.prow.wrap.end', mins, h('div.grow', photosEditor(s.p, (p) => { s.p = p || []; set(); }, ctx, 12))));
  }));
  draw();
  box.append(rows, h('div.prow.wrap', btn(t('step_add'), { size: 'sm', icon: 'plus', onclick: () => { list.push({ t: '', p: [], m: null }); draw(); rows.lastElementChild?.querySelector('sav-textarea')?.focus(); } }),
    btn(t('paste_list'), { size: 'sm', icon: 'clipboard-paste', appearance: 'ghost', onclick: () => pasteDialog(t('step_paste_t'), (lines) => { list.push(...lines.map((l) => ({ t: l.replace(/^\d+[.)]\s*/, ''), p: [], m: stepMinutes(l) }))); set(); draw(); }) })));
  return box;
}

// ------------------------------------------------------------------ episodes

function episodesView(f, v, ctx) {
  const [w, n] = epCount(v), next = nextEpisode(v);
  const bump = (si, d) => { const c = JSON.parse(JSON.stringify(v)); const s = c.s[si]; s.w = Math.max(0, Math.min(s.n, (s.w || 0) + d)); ctx.patch(f.k, c); };
  return h('div.epv', h('div.prow.wrap', h('b', t('ep_progress', { w, n })), h('span.grow'), next && ctx.own ? btn(t('ep_watched', { s: next[0] + 1, e: next[1] }), { size: 'sm', icon: 'check', variant: 'primary', appearance: 'soft', onclick: () => bump(next[0], 1) }) : null),
    h('sav-progress-bar', { value: n ? Math.round((w / n) * 100) : 0, style: '--height:8px', 'aria-label': t('ep_progress', { w, n }) }),
    h('div.seasons', v.s.map((s, i) => h('div.season', { class: s.w >= s.n && s.n ? 'done' : '' }, h('b', t('season_n', { n: i + 1 })), h('div.epdots', Array.from({ length: Math.min(s.n, 60) }, (_, e) => h('i', { class: e < s.w ? 'on' : '' }))), h('small.muted', `${s.w}/${s.n}`),
      ctx.own ? h('span.prow0', iconBtn('minus', t('ep_less'), () => bump(i, -1)), iconBtn('plus', t('ep_more'), () => bump(i, 1))) : null))));
}
function episodesEditor(value, onchange) {
  const v = JSON.parse(JSON.stringify(value || { s: [] }));
  const box = h('div.eped'), rows = h('div.stack'), set = () => onchange(v.s.length ? v : null);
  const draw = () => rows.replaceChildren(...v.s.map((s, i) => h('div.prow.wrap.end', h('b.sname', t('season_n', { n: i + 1 })),
    noKeys(h('sav-number-input', { label: t('episodes'), value: s.n, min: 0, max: 999, step: 1, size: 'sm', style: 'width:8rem', onchange: (e) => { s.n = Math.max(0, parseInt(e.currentTarget.value, 10) || 0); s.w = Math.min(s.w, s.n); set(); draw(); } })),
    noKeys(h('sav-number-input', { label: t('ep_seen'), value: s.w, min: 0, max: s.n, step: 1, size: 'sm', style: 'width:8rem', onchange: (e) => { s.w = Math.max(0, Math.min(s.n, parseInt(e.currentTarget.value, 10) || 0)); set(); } })),
    iconBtn('x', t('remove'), () => { v.s.splice(i, 1); set(); draw(); }))));
  draw();
  box.append(rows, btn(t('season_add'), { size: 'sm', icon: 'plus', onclick: () => { v.s.push({ n: v.s[v.s.length - 1]?.n || 10, w: 0 }); set(); draw(); } }));
  return box;
}

// ------------------------------------------------------------------ log ("I made it", "watched on")

export function logEntry(f, onadd) {
  const d = h('sav-date-picker', { 'sheet-on-mobile': true, label: t('date'), value: today(), size: 'sm' });
  let r = 0;
  const rate = f.opts?.rated ? ratingInput(0, 5, 'star', (v) => { r = v || 0; }, t('rating')) : null;
  const note = noKeys(h('sav-textarea', { label: t('note'), rows: 2 }));
  dialog({ title: f.opts?.action || f.label, width: '26rem', body: h('div.form', d, rate ? h('div', h('span.flabel', t('rating')), rate) : null, note), actions: [{ label: t('cancel') }, { label: t('save'), primary: true, run: () => { if (!d.value) return false; onadd({ d: d.value, r, t: note.value || '' }); } }] });
}
function logView(f, v, ctx) {
  const add = ctx.own ? btn(f.opts?.action || t('log_add'), { size: 'sm', icon: 'plus', variant: 'primary', appearance: 'soft', onclick: () => logEntry(f, (x) => ctx.patch(f.k, [x, ...(v || [])])) }) : null;
  if (isEmpty(f, v)) return h('div.logv', h('span.muted', t('log_never')), add);
  return h('div.logv', h('div.prow.wrap', h('b', t(v.length === 1 ? 'log_once' : 'log_times', { n: v.length })), h('span.grow'), add), h('ul.logl', v.map((x) => h('li', h('span.lday', dayText(x.d, { short: true })), x.r ? ratingView(x.r, 5, 'star', true) : null, x.t ? h('span.muted', x.t) : null))));
}
function logEditor(f, value, onchange) {
  const list = [...(value || [])];
  const box = h('div.loged'), rows = h('div.stack'), set = () => onchange(list.length ? list : null);
  const draw = () => rows.replaceChildren(...list.map((x, i) => h('div.prow.wrap.end',
    (() => { const d = h('sav-date-picker', { 'sheet-on-mobile': true, label: t('date'), value: x.d, size: 'sm', style: 'width:11rem' }); d.addEventListener('change', () => { if (d.value) { x.d = d.value; set(); } }); return d; })(),
    f.opts?.rated ? ratingInput(x.r, 5, 'star', (r) => { x.r = r || 0; set(); }, t('rating')) : null,
    noKeys(h('sav-input', { label: t('note'), value: x.t, size: 'sm', class: 'grow', oninput: (e) => { x.t = e.currentTarget.value; set(); } })),
    iconBtn('x', t('remove'), () => { list.splice(i, 1); set(); draw(); }))));
  draw();
  box.append(rows, btn(f.opts?.action || t('log_add'), { size: 'sm', icon: 'plus', onclick: () => { list.unshift({ d: today(), r: 0, t: '' }); set(); draw(); } }));
  return box;
}

// ------------------------------------------------------------------ lists: checklist, links

function checklistView(f, v, ctx) {
  const done = v.filter((x) => x.d).length;
  return h('div.chkv', v.length > 3 ? h('small.muted', t('chk_done', { d: done, n: v.length })) : null, h('div.chkl', v.map((x, i) => {
    const c = h('sav-checkbox', { checked: x.d || null, disabled: ctx.own ? null : true }, x.t);
    c.addEventListener('change', () => { const n = v.map((y, j) => (j === i ? { ...y, d: c.checked } : y)); ctx.patch(f.k, n); });
    return c;
  })));
}
function checklistEditor(value, onchange) {
  const list = (value || []).map((x) => ({ ...x }));
  const box = h('div.chked'), rows = h('div.stack.tight'), set = () => onchange(list.length ? list : null);
  const draw = () => rows.replaceChildren(...list.map((x, i) => h('div.prow', (() => { const c = h('sav-checkbox', { checked: x.d || null, 'aria-label': x.t }); c.addEventListener('change', () => { x.d = c.checked; set(); }); return c; })(),
    noKeys(h('sav-input', { value: x.t, size: 'sm', class: 'grow', oninput: (e) => { x.t = e.currentTarget.value; set(); } })), iconBtn('x', t('remove'), () => { list.splice(i, 1); set(); draw(); }))));
  const adder = noKeys(h('sav-input', { placeholder: t('chk_add_ph'), size: 'sm' }, icon('plus', { slot: 'prefix' })));
  adder.addEventListener('keydown', (e) => { if (e.key !== 'Enter' || !adder.value.trim()) return; e.preventDefault(); list.push({ t: adder.value.trim(), d: false }); adder.value = ''; set(); draw(); });
  adder.addEventListener('paste', (e) => { const s = e.clipboardData?.getData('text') || ''; if (!s.includes('\n')) return; e.preventDefault(); for (const l of s.split(/\n+/)) if (l.trim()) list.push({ t: l.trim().replace(/^[-•*·]\s*/, ''), d: false }); set(); draw(); });
  draw();
  box.append(rows, adder);
  return box;
}
function linksEditor(value, onchange) {
  const list = (value || []).map((x) => ({ ...x }));
  const box = h('div.lnked'), rows = h('div.stack.tight'), set = () => onchange(list.filter((x) => /^https?:\/\//i.test(x.u)).length ? list.filter((x) => /^https?:\/\//i.test(x.u)) : null);
  const draw = () => rows.replaceChildren(...list.map((x, i) => h('div.prow', noKeys(h('sav-input', { value: x.l, placeholder: t('link_label'), size: 'sm', style: 'width:11rem', oninput: (e) => { x.l = e.currentTarget.value; set(); } })),
    noKeys(h('sav-input', { value: x.u, placeholder: 'https://…', type: 'url', size: 'sm', class: 'grow', oninput: (e) => { let u = e.currentTarget.value.trim(); if (u && !/^https?:\/\//i.test(u) && /\./.test(u)) u = 'https://' + u; x.u = u; set(); } })), iconBtn('x', t('remove'), () => { list.splice(i, 1); set(); draw(); }))));
  draw();
  box.append(rows, btn(t('link_add'), { size: 'sm', icon: 'plus', onclick: () => { list.push({ u: '', l: '' }); draw(); rows.lastElementChild?.querySelectorAll('sav-input')[1]?.focus(); } }));
  return box;
}

// ------------------------------------------------------------------ sections (a group of fields that repeats)

/** The title of a row: its date and its first text, or "Day 3". */
export function rowTitle(f, row, i) {
  const date = (f.fields || []).find((x) => x.type === 'date' && row[x.k]), text = (f.fields || []).find((x) => x.type === 'text' && row[x.k]);
  return [`${f.opts?.row || t('row')} ${i + 1}`, date ? dayText(row[date.k], { short: true, weekday: true }) : '', text ? row[text.k] : ''].filter(Boolean).join(' · ');
}
/** The small facts of a row: effort, km, weather, places… (what reads in one line). */
function rowFacts(f, row) {
  return (f.fields || []).filter((x) => ['rating', 'number', 'duration', 'choice', 'place', 'gpx'].includes(x.type) && !isEmpty(x, row[x.k])).map((x) => {
    const v = row[x.k];
    if (x.type === 'place') return h('span.cmeta', icon('map-pin'), v.map((p) => p.n).filter(Boolean).slice(0, 3).join(' → ') || v.length);
    if (x.type === 'gpx') return h('span.cmeta', icon('route'), v.km ? fmtNum(v.km, 1) + ' km' : '');
    return h('span.fact', { title: x.label }, chipOf(x, v));
  });
}
function sectionView(f, rows, ctx) {
  return h('div.secv', rows.map((row, i) => {
    const body = h('div.secbody');
    const d = h('sav-details.secrow', { summary: rowTitle(f, row, i), appearance: 'plain' }, h('div.facts', rowFacts(f, row)), body);
    let built = false;
    const build = () => { if (built) return; built = true; body.append(...(f.fields || []).filter((x) => !isEmpty(x, row[x.k])).map((x) => block(x, row[x.k], { ...ctx, patch: (k, v) => { const all = rows.map((r) => ({ ...r })); all[i][k] = v; ctx.patch(f.k, all); } }))); };
    d.addEventListener('sav-show', build);
    if (rows.length <= 3) { d.setAttribute('open', ''); build(); }
    return d;
  }));
}
function sectionEditor(f, value, onchange, ctx) {
  const rows = JSON.parse(JSON.stringify(value || []));
  const box = h('div.seced'), list = h('div.stack'), set = () => onchange(rows.length ? rows : null);
  const rowBox = (row, i) => {
    const body = h('div.form.secform'), summary = () => rowTitle(f, row, i);
    const d = h('sav-details.secrow.ed', { summary: summary(), appearance: 'outlined' }, body);
    const fill = () => body.replaceChildren(...(f.fields || []).map((sf) => fieldEditor(sf, row[sf.k], (v) => { if (v === null) delete row[sf.k]; else row[sf.k] = v; d.setAttribute('summary', summary()); set(); }, {
      ...ctx, auto: (stats) => { let n = 0; for (const x of f.fields || []) { const a = x.opts?.auto; if (a && stats[a] !== null && stats[a] !== undefined && isEmpty(x, row[x.k])) { row[x.k] = a === 'km' ? Math.round(stats.km * 10) / 10 : stats[a]; n++; } } if (n) { set(); fill(); } },
    })), h('div.prow.wrap.rowtools', i ? btn(t('move_up'), { size: 'sm', appearance: 'ghost', icon: 'arrow-up', onclick: () => { [rows[i - 1], rows[i]] = [rows[i], rows[i - 1]]; set(); draw(i - 1); } }) : null,
      i < rows.length - 1 ? btn(t('move_down'), { size: 'sm', appearance: 'ghost', icon: 'arrow-down', onclick: () => { [rows[i + 1], rows[i]] = [rows[i], rows[i + 1]]; set(); draw(i + 1); } }) : null, h('span.grow'),
      btn(t('row_delete'), { size: 'sm', appearance: 'ghost', variant: 'danger', icon: 'trash', onclick: async () => { if (await confirm(t('row_delete'), t('row_delete_t'), t('delete'))) { rows.splice(i, 1); set(); draw(); } } })));
    let built = false;
    d.addEventListener('sav-show', () => { if (!built) { built = true; fill(); } });
    d.open_ = () => { d.setAttribute('open', ''); if (!built) { built = true; fill(); } };
    return d;
  };
  const draw = (openAt = -1) => { list.replaceChildren(...rows.map(rowBox)); if (openAt >= 0) list.children[openAt]?.open_(); };
  const add = () => {
    const row = { r: rowId() }, dateF = (f.fields || []).find((x) => x.type === 'date');
    // the next day after the last one written (or the start of the period of the item)
    if (dateF) { const last = [...rows].reverse().find((r) => r[dateF.k])?.[dateF.k] || ctx.startDay?.(); if (last) { const d = new Date(last + 'T12:00:00'); if (rows.some((r) => r[dateF.k])) d.setDate(d.getDate() + 1); row[dateF.k] = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; } }
    rows.push(row); set(); draw(rows.length - 1);
    list.lastElementChild?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };
  draw();
  box.append(list, btn(t('row_add', { r: (f.opts?.row || t('row')).toLowerCase() }), { icon: 'plus', size: 'sm', onclick: add }));
  return box;
}

// ------------------------------------------------------------------ the two faces of a field

/** How a value reads (a field of an item open to read). */
export function view(f, v, ctx) {
  switch (f.type) {
    case 'text': return h('p.val', linkify(v));
    case 'longtext': return h('div.val.long', String(v).split(/\n{2,}/).map((p) => h('p', linkify(p))));
    case 'number': return h('p.val.big', numOf(f, v), f.opts?.unit ? h('small', ' ' + f.opts.unit) : null);
    case 'rating': return ratingView(v, f.opts?.max || 5, f.opts?.icon || 'star');
    case 'date': return h('p.val', dayText(v, { weekday: true }));
    case 'period': return h('p.val', periodText(v), v.s && v.e ? h('small.muted', ' · ' + t('n_days', { n: days(v.s, v.e) })) : null);
    case 'duration': return h('p.val', durText(v));
    case 'tags': return h('div.tags', v.map((x) => h('sav-tag', { size: 'sm' }, x)));
    case 'link': return h('div.links', v.map((x) => h('a.lnk', { href: x.u, target: '_blank', rel: 'noopener noreferrer' }, icon('external-link'), x.l || x.u.replace(/^https?:\/\/(www\.)?/, '').slice(0, 60))));
    case 'photos': return gallery(v, ctx);
    case 'checklist': return checklistView(f, v, ctx);
    case 'choice': return h('div.tags', chipOf(f, v));
    case 'place': return h('div.placev', h('div.plist', v.map((p) => h('div.plrow', icon('map-pin'), h('div.grow', h('b', p.n || `${p.lat}, ${p.lon}`), p.note ? h('small.muted', p.note) : null), p.lat !== null ? h('a.muted.small', { href: osmLink(p), target: '_blank', rel: 'noopener' }, t('open_osm')) : null))),
      v.some((p) => p.lat !== null) ? geoMap({ points: v.filter((p) => p.lat !== null).map((p, i) => ({ ...p, label: p.n, n: v.length > 1 ? i + 1 : null })), lines: v.length > 1 ? [{ pts: v.filter((p) => p.lat !== null).map((p) => [p.lat, p.lon]), color: 'var(--line2)' }] : [], compact: true }) : null);
    case 'gpx': return gpxView(v, ctx);
    case 'ingredients': return ingredientsView(f, v, ctx);
    case 'steps': return stepsView(v, ctx);
    case 'episodes': return episodesView(f, v, ctx);
    case 'log': return logView(f, v, ctx);
    case 'section': return sectionView(f, v, ctx);
  }
  return h('p.val', String(v));
}

/** A field to read: its label and its value. A log shows even when empty (its button is the point of it). */
export function block(f, v, ctx) {
  if (isEmpty(f, v) && !(f.type === 'log' && ctx.own)) return null;
  return h('section.fblock', { 'data-type': f.type }, h('h3.flab', icon(TYPE_ICON[f.type]), f.label), view(f, v, ctx));
}

/** How a value is written: onchange(value or null). */
export function fieldEditor(f, v, onchange, ctx) {
  // the name of a field drawn by the app: the same look as the label of sav-input, sav-select, sav-textarea (no icon)
  const lab = (n) => h('div.fed', { 'data-type': f.type }, h('span.flabel', f.label), n);
  switch (f.type) {
    case 'text': return noKeys(h('sav-input', { label: f.label, value: v || '', size: 'sm', maxlength: 500, oninput: (e) => onchange(e.currentTarget.value.trim() || null) }));
    case 'longtext': return noKeys(h('sav-textarea', { label: f.label, value: v || '', rows: 4, resize: 'auto', oninput: (e) => onchange(e.currentTarget.value.trim() ? e.currentTarget.value : null) }));
    case 'number': {
      const n = noKeys(h('sav-number-input', { label: f.label + (f.opts?.unit ? ` (${f.opts.unit})` : ''), value: v ?? '', size: 'sm', limits: 'never', step: f.opts?.dec ? 1 / 10 ** f.opts.dec : 1, style: 'max-width:14rem' }));
      n.addEventListener('change', () => { const s = String(n.value).replace(',', '.').trim(); onchange(s === '' || !Number.isFinite(+s) ? null : +s); });
      return n;
    }
    case 'rating': return h('div.fed', { 'data-type': f.type }, ratingInput(v, f.opts?.max || 5, f.opts?.icon || 'star', onchange, f.label, true));
    case 'date': { const d = h('sav-date-picker', { 'sheet-on-mobile': true, label: f.label, value: v || '', clearable: true, size: 'sm', style: 'max-width:14rem' }); d.addEventListener('change', () => onchange(d.value || null)); return d; }
    case 'period': {
      const cur = { s: v?.s || '', e: v?.e || '' }, send = () => onchange(cur.s || cur.e ? { ...cur } : null);
      const a = h('sav-date-picker', { 'sheet-on-mobile': true, label: t('from'), value: cur.s, clearable: true, size: 'sm' }), b = h('sav-date-picker', { 'sheet-on-mobile': true, label: t('to'), value: cur.e, clearable: true, size: 'sm' });
      a.addEventListener('change', () => { cur.s = a.value || ''; if (cur.s && (!cur.e || cur.e < cur.s)) { cur.e = cur.e && cur.e >= cur.s ? cur.e : cur.e ? cur.s : ''; b.value = cur.e; } send(); });
      b.addEventListener('change', () => { cur.e = b.value || ''; send(); });
      return lab(h('div.grid2', a, b));
    }
    case 'duration': {
      const hh = noKeys(h('sav-number-input', { label: t('hours'), value: v ? Math.floor(v / 60) : '', min: 0, max: 99999, step: 1, size: 'sm' })), mm = noKeys(h('sav-number-input', { label: t('minutes'), value: v ? v % 60 : '', min: 0, max: 59, step: 5, size: 'sm' }));
      const send = () => { const a = parseInt(hh.value, 10) || 0, b = parseInt(mm.value, 10) || 0; onchange(a || b ? a * 60 + b : null); };
      hh.addEventListener('change', send); mm.addEventListener('change', send);
      return lab(h('div.grid2.w20', hh, mm));
    }
    case 'tags': {
      const c = h('sav-chip-input', { 'aria-label': f.label, placeholder: t('tags_ph'), size: 'sm', 'max-terms': 40 }, (ctx.suggest?.(f.k) || []).slice(0, 80).map((x) => h('option', x)));
      customElements.whenDefined('sav-chip-input').then(() => { c.value = v || []; });
      c.addEventListener('change', () => { const l = [...new Set([].concat(c.value || []).map(String).map((s) => s.trim()).filter(Boolean))]; onchange(l.length ? l : null); });
      return lab(c);
    }
    case 'link': return lab(linksEditor(v, onchange));
    case 'photos': return lab(photosEditor(v, onchange, ctx));
    case 'checklist': return lab(checklistEditor(v, onchange));
    case 'choice': {
      const opts = f.opts?.options || [];
      if (!opts.length) return lab(h('small.muted', t('choice_none')));
      const g = h('sav-chip-group', { multiple: f.opts?.multi ? true : null, label: f.label, size: 'sm' }, opts.map((o) => h('sav-chip', { value: o.v, size: 'sm', selected: (v || []).includes(o.v) || null, style: o.c ? `--c:${o.c}` : null, class: 'cchip' }, o.i ? icon(o.i, { slot: 'prefix' }) : null, o.l)));
      g.addEventListener('change', () => { const on = [...g.querySelectorAll('sav-chip[selected]')].map((c) => c.getAttribute('value')); onchange(on.length ? (f.opts?.multi ? on : on.slice(-1)) : null); });
      return h('div.fed', { 'data-type': f.type }, g);
    }
    case 'place': return lab(placesEditor(v, onchange, ctx));
    case 'gpx': return lab(gpxEditor(v, onchange, ctx));
    case 'ingredients': return lab(ingredientsEditor(v, onchange, ctx));
    case 'steps': return lab(stepsEditor(v, onchange, ctx));
    case 'episodes': return lab(episodesEditor(v, onchange));
    case 'log': return lab(logEditor(f, v, onchange));
    case 'section': return h('div.fed.sec', h('h3.flabel', f.label), sectionEditor(f, v, onchange, ctx));
  }
  return lab(empty('help-circle', f.type));
}
