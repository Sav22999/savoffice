/**
 * The views of a tracker, the same for every one of them, each using the fields it finds:
 *   grid      covers (the first photo) with the fields marked "on the cards"
 *   list      one line each, the same fields in columns
 *   timeline  by year and month, on the date of the tracker (its first date or period)
 *   map       every place and track of every item; the countries visited coloured
 *   stats     how many, by year, ratings, the numbers added up (km, metres, hours), the choices, the countries, the tags
 *   progress  the episodes of each series: where you got to, the next one a press away
 */
import { empty, h, icon, iconBtn } from './ui.js';
import { getLang, t } from './i18n.js';
import { chipOf, dayText, durText, epCount, fmtNum, isEmpty, nextEpisode, periodText, ratingView } from './fields.js';
import { countriesOf, countryName, geoMap } from './map.js';
import { geoOf, sectionTotals, totalText } from './item.js';

/** The date of an item for the order and the timeline: the field chosen, else the first date or period, else its last log. */
export function dateOf(tracker, it) {
  const fields = tracker.fields, k = tracker.settings?.date;
  const pick = (f) => { const v = it.data?.[f.k]; if (!v) return ''; if (f.type === 'date') return v; if (f.type === 'period') return v.s || v.e || ''; if (f.type === 'log') return v[0]?.d || ''; return ''; };
  if (k) { const f = fields.find((x) => x.k === k); if (f) return pick(f); }
  for (const f of fields) if (f.type === 'date' || f.type === 'period') { const d = pick(f); if (d) return d; }
  for (const f of fields) if (f.type === 'log') { const d = pick(f); if (d) return d; }
  return '';
}
/** The rating of an item: its field marked as the rating, else its first rating that is not an effort. */
const ratingField = (tracker) => tracker.fields.find((x) => x.type === 'rating' && x.role === 'rating') || tracker.fields.find((x) => x.type === 'rating' && x.role !== 'effort');
export const ratingOf = (tracker, it) => { const f = ratingField(tracker); return f ? it.data?.[f.k] || 0 : 0; };

function coverBox(tracker, it, ctx, cls = 'ccover') {
  return h('div.' + cls, { style: `--c:${tracker.color}` }, it.cover ? h('img', { src: ctx.photo(it.cover, true), alt: '', loading: 'lazy', decoding: 'async' }) : icon(tracker.icon || 'list'));
}
const cardFields = (tracker) => tracker.fields.filter((f) => f.card);
/** An item of a view with its right click (a long press): the menu the tracker gives for it (SavOffice.context, el.soMenu). */
const withMenu = (el, it, ctx) => { if (ctx.menu) el.soMenu = () => ctx.menu(it); return el; };
/** The favourite button of SavComponents, as on the cards of the home: the star fills when it is on. */
function starBtn(it, ctx) {
  if (!ctx.own) return null;
  const x = h('sav-favourite-button.starb', { icon: 'star', appearance: 'ghost', size: 'sm', label: t('favourite'), pressed: !!it.starred, class: it.starred ? 'on' : '', onclick: (e) => { e.preventDefault(); e.stopPropagation(); }, onkeydown: (e) => e.stopPropagation() });
  x.addEventListener('change', (e) => { it.starred = !!e.detail?.pressed; x.classList.toggle('on', it.starred); ctx.star(it); });
  return x;
}

export function gridView(tracker, items, ctx) {
  if (!items.length) return null;
  return h('div.cgrid', items.map((it) => {
    const s = starBtn(it, ctx);
    return withMenu(h('a.icard', { href: ctx.href(it), 'data-id': it.id }, coverBox(tracker, it, ctx), h('div.cinfo', h('div', h('b', it.title || t('untitled')), h('div.cchips', cardFields(tracker).map((f) => chipOf(f, it.data?.[f.k])).filter(Boolean))), s)), it, ctx);
  }));
}

export function listView(tracker, items, ctx) {
  if (!items.length) return null;
  const cols = cardFields(tracker).slice(0, 5);
  return h('div.ltable', { role: 'table' }, h('div.lrow.lhead', { role: 'row' }, h('span', t('title')), cols.map((f) => h('span', f.label))),
    items.map((it) => withMenu(h('a.lrow', { href: ctx.href(it), role: 'row' }, h('span.ltitle', it.cover ? h('img', { src: ctx.photo(it.cover, true), alt: '' }) : h('i.ldot', { style: `--c:${tracker.color}` }, icon(tracker.icon || 'list')), h('b', it.title || t('untitled')), it.starred ? icon('star', { class: 'lstar' }) : null),
      cols.map((f) => h('span', chipOf(f, it.data?.[f.k]) || h('span.muted', '—')))), it, ctx)));
}

export function timelineView(tracker, items, ctx) {
  const dated = items.map((it) => [dateOf(tracker, it), it]).filter(([d]) => d).sort((a, b) => (a[0] < b[0] ? 1 : -1)), none = items.filter((it) => !dateOf(tracker, it));
  if (!items.length) return null;
  const years = new Map();
  for (const [d, it] of dated) { const y = d.slice(0, 4), m = d.slice(0, 7); if (!years.has(y)) years.set(y, new Map()); const ym = years.get(y); if (!ym.has(m)) ym.set(m, []); ym.get(m).push([d, it]); }
  const monthName = (m) => new Date(m + '-15T12:00:00').toLocaleDateString(getLang() === 'it' ? 'it-IT' : 'en-GB', { month: 'long' });
  const periodF = tracker.fields.find((f) => f.type === 'period');
  const row = (d, it) => withMenu(h('a.trow', { href: ctx.href(it) }, h('span.tday', h('b', String(+d.slice(8, 10))), h('small', dayText(d, { short: true, noYear: true }).replace(/^\d+\s*/, ''))),
    it.cover ? h('img.tthumb', { src: ctx.photo(it.cover, true), alt: '' }) : h('i.tthumb', { style: `--c:${tracker.color}` }, icon(tracker.icon || 'list')),
    h('div.grow', h('b', it.title || t('untitled')), h('div.cchips', periodF && it.data?.[periodF.k]?.e ? h('span.cmeta', periodText(it.data[periodF.k], true)) : null, cardFields(tracker).filter((f) => f.type !== 'period' && f.type !== 'date').map((f) => chipOf(f, it.data?.[f.k])).filter(Boolean)))), it, ctx);
  return h('div.tline', [...years.entries()].map(([y, months]) => h('section.tyear', h('h2', y, h('small.muted', ' · ' + [...months.values()].reduce((a, l) => a + l.length, 0))),
    [...months.entries()].map(([m, list]) => h('div.tmonth', h('h3', monthName(m)), list.map(([d, it]) => row(d, it)))))),
  none.length ? h('section.tyear', h('h2', t('no_date')), h('div.tmonth', none.map((it) => withMenu(h('a.trow', { href: ctx.href(it) }, h('span.tday', '—'), h('div.grow', h('b', it.title || t('untitled')))), it, ctx)))) : null);
}

export function mapView(tracker, items, ctx) {
  const points = [], lines = [];
  for (const it of items) { const g = geoOf(tracker.fields, it.data, it.title); points.push(...g.points.map((p) => ({ ...p, id: it.id, label: it.title + (p.label && p.label !== it.title ? ' · ' + p.label : '') }))); lines.push(...g.lines.map((l) => ({ ...l, id: it.id }))); }
  if (!points.length && !lines.length) return empty('map', t('map_empty'), t('map_empty_t'));
  const box = h('div.mapv'), legend = h('p.muted.small');
  const all = [...points.map((p) => [p.lat, p.lon]), ...lines.map((l) => l.pts[0])];
  countriesOf(all).then((c) => {
    legend.textContent = c.size ? t(c.size === 1 ? 'country_1' : 'countries_n', { n: c.size }) + ': ' + [...c.keys()].map(countryName).sort((a, b) => a.localeCompare(b)).join(', ') : '';
    const m = geoMap({ points: points.map((p) => ({ ...p, color: tracker.color })), lines: lines.map((l) => ({ ...l, color: tracker.color })), countries: [...c.keys()], onPoint: (p) => { location.hash = ctx.href({ id: p.id }); } });
    box.replaceChildren(m, legend);
  }).catch(() => box.replaceChildren(geoMap({ points, lines, onPoint: (p) => { location.hash = ctx.href({ id: p.id }); } })));
  box.append(h('sav-skeleton', { shape: 'rect', class: 'wmapsk' }));
  return box;
}

export function progressView(tracker, items, ctx) {
  const epF = tracker.fields.find((f) => f.type === 'episodes');
  if (!epF) return gridView(tracker, items, ctx);
  if (!items.length) return null;
  const order = [...items].sort((a, b) => { const pa = nextEpisode(a.data?.[epF.k]) ? 0 : 1, pb = nextEpisode(b.data?.[epF.k]) ? 0 : 1; return pa - pb || (b.updated || '').localeCompare(a.updated || ''); });
  return h('div.pgrid', order.map((it) => {
    const v = it.data?.[epF.k], [w, n] = epCount(v), next = nextEpisode(v);
    return h('div.pcard', coverBox(tracker, it, ctx, 'pcover'), h('div.pbody', h('a', { href: ctx.href(it) }, h('b', it.title || t('untitled'))), h('div.cchips', tracker.fields.filter((f) => f.card && f.type !== 'episodes').map((f) => chipOf(f, it.data?.[f.k])).filter(Boolean)),
      n ? [h('sav-progress-bar', { value: Math.round((w / n) * 100), style: '--height:6px', 'aria-label': t('ep_progress', { w, n }) }), h('small.muted', t('ep_progress', { w, n }))] : h('small.muted', t('ep_none')),
      next && ctx.own ? h('sav-button', { size: 'sm', variant: 'primary', appearance: 'soft', icon: 'check', onclick: (e) => { e.preventDefault(); ctx.watched(it, epF, next); } }, t('ep_watched', { s: next[0] + 1, e: next[1] })) : null));
  }));
}

// ------------------------------------------------------------------ statistics

const stat = (label, value, ic) => h('sav-stat', { label, value: String(value), icon: ic, appearance: 'outlined' });
function bars(label, pairs, o = {}) {
  if (!pairs.length) return null;
  const c = h('sav-chart-bar', { label, height: o.height || 220, 'show-values': true, gap: 0.3, orientation: o.horizontal ? 'horizontal' : null, style: 'width:100%' });
  customElements.whenDefined('sav-chart-bar').then(() => { c.data = { labels: pairs.map((p) => p[0]), values: pairs.map((p) => Math.round(p[1] * 10) / 10) }; });
  return h('sav-card.scard', { appearance: 'outlined' }, h('h3', label), c);
}
function pie(label, pairs) {
  if (pairs.length < 2) return null;
  const c = h('sav-chart-pie', { type: 'donut', label, height: 210, 'show-values': true });
  customElements.whenDefined('sav-chart-pie').then(() => { c.data = { labels: pairs.map((p) => p[0]), values: pairs.map((p) => p[1]) }; });
  return h('sav-card.scard', { appearance: 'outlined' }, h('h3', label), c);
}

export function statsView(tracker, items) {
  if (!items.length) return null;
  const fields = tracker.fields, cards = [], tiles = [stat(t('items_n'), items.length, tracker.icon || 'list')];
  // by year (on the date of the tracker)
  const byYear = new Map();
  for (const it of items) { const d = dateOf(tracker, it); if (d) byYear.set(d.slice(0, 4), (byYear.get(d.slice(0, 4)) || 0) + 1); }
  if (byYear.size > 1) cards.push(bars(t('by_year'), [...byYear.entries()].sort()));
  // ratings
  const rf = ratingField(tracker);
  if (rf) {
    const vals = items.map((it) => it.data?.[rf.k]).filter((v) => v > 0);
    if (vals.length) { tiles.push(stat(t('avg_rating'), fmtNum(vals.reduce((a, b) => a + b, 0) / vals.length, 1) + ' / ' + (rf.opts?.max || 5), 'star')); cards.push(bars(rf.label, Array.from({ length: rf.opts?.max || 5 }, (_, i) => [String(i + 1), vals.filter((v) => v === i + 1).length]), { height: 180 })); }
  }
  // the numbers added up: of the items, and of the rows of their sections
  for (const f of fields) {
    // the effort of the items (a workout), as a distribution
    if (f.type === 'rating' && f !== rf) { const vals = items.map((it) => it.data?.[f.k]).filter((v) => v > 0); if (vals.length > 1) cards.push(bars(f.label, Array.from({ length: f.opts?.max || 5 }, (_, i) => [String(i + 1), vals.filter((v) => v === i + 1).length]), { height: 180 })); }
    if ((f.type === 'number' || f.type === 'duration') && f.opts?.sum) { const n = items.reduce((a, it) => a + (typeof it.data?.[f.k] === 'number' ? it.data[f.k] : 0), 0); if (n) tiles.push(stat(f.label, totalText(f, n), f.type === 'duration' ? 'timer' : 'hash')); }
    if (f.type === 'section') {
      const rows = items.flatMap((it) => it.data?.[f.k] || []);
      if (rows.length) tiles.push(stat(f.label, rows.length, 'rows-3'));
      for (const [sf, n] of sectionTotals(f, rows)) tiles.push(stat(sf.label, totalText(sf, n), sf.type === 'duration' ? 'timer' : sf.opts?.unit === 'm' ? 'mountain' : 'route'));
      // the effort of the days, as a distribution
      const ef = (f.fields || []).find((x) => x.type === 'rating');
      if (ef) { const vals = rows.map((r) => r[ef.k]).filter((v) => v > 0); if (vals.length > 2) cards.push(bars(ef.label, Array.from({ length: ef.opts?.max || 5 }, (_, i) => [String(i + 1), vals.filter((v) => v === i + 1).length]), { height: 180 })); }
      for (const cf of (f.fields || []).filter((x) => x.type === 'choice')) { const cnt = new Map(); for (const r of rows) for (const v of r[cf.k] || []) cnt.set(v, (cnt.get(v) || 0) + 1); const pairs = [...cnt.entries()].map(([v, n]) => [(cf.opts.options.find((o) => o.v === v) || {}).l || v, n]).sort((a, b) => b[1] - a[1]); if (pairs.length > 1) cards.push(pie(cf.label, pairs)); }
    }
    if (f.type === 'gpx') { const km = items.reduce((a, it) => a + (it.data?.[f.k]?.km || 0), 0); if (km) tiles.push(stat(f.label, fmtNum(km, 1) + ' km', 'route')); }
    if (f.type === 'log') { const n = items.reduce((a, it) => a + (it.data?.[f.k]?.length || 0), 0); if (n) tiles.push(stat(f.opts?.action || f.label, t('times_n', { n }), 'history')); }
    if (f.type === 'episodes') { const [w, n] = items.reduce((a, it) => { const [x, y] = epCount(it.data?.[f.k]); return [a[0] + x, a[1] + y]; }, [0, 0]); if (n) tiles.push(stat(t('episodes_seen'), `${w} / ${n}`, 'tv')); }
    if (f.type === 'period') { const d = items.reduce((a, it) => { const v = it.data?.[f.k]; return a + (v?.s && v?.e ? Math.round((new Date(v.e) - new Date(v.s)) / 86400000) + 1 : v?.s ? 1 : 0); }, 0); if (d) tiles.push(stat(t('days_total'), d, 'calendar-range')); }
    if (f.type === 'choice') { const cnt = new Map(); for (const it of items) for (const v of it.data?.[f.k] || []) cnt.set(v, (cnt.get(v) || 0) + 1); const pairs = [...cnt.entries()].map(([v, n]) => [(f.opts.options.find((o) => o.v === v) || {}).l || v, n]).sort((a, b) => b[1] - a[1]); if (pairs.length > 1) cards.push(pie(f.label, pairs)); }
    if (f.type === 'tags') { const cnt = new Map(); for (const it of items) for (const v of it.data?.[f.k] || []) cnt.set(v, (cnt.get(v) || 0) + 1); const pairs = [...cnt.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12); if (pairs.length > 1) cards.push(bars(f.label, pairs, { horizontal: true, height: 40 + pairs.length * 26 })); }
  }
  // the countries of the places
  const pts = items.flatMap((it) => geoOf(fields, it.data).points.map((p) => [p.lat, p.lon]));
  const countryBox = h('div');
  if (pts.length) countriesOf(pts).then((c) => { if (!c.size) return; tiles.splice(1, 0); countryBox.replaceChildren(h('sav-card.scard', { appearance: 'outlined' }, h('h3', t(c.size === 1 ? 'country_1' : 'countries_n', { n: c.size })), h('div.tags', [...c.entries()].sort((a, b) => b[1] - a[1]).map(([n]) => h('sav-tag', { size: 'sm' }, countryName(n)))))); }).catch(() => {});
  const starred = items.filter((it) => it.starred).length;
  if (starred) tiles.push(stat(t('favourites'), starred, 'star'));
  return h('div.statsv', h('div.stats', tiles), countryBox, h('div.sgrid', cards.filter(Boolean)));
}

export const VIEW_ICONS = { grid: 'layout-grid', list: 'list', timeline: 'calendar-days', map: 'map', stats: 'chart-column', progress: 'tv' };
/** The views that make sense for a tracker (a map only with places or tracks, progress only with episodes). */
export function viewsOf(tracker) {
  const has = (types) => tracker.fields.some((f) => types.includes(f.type) || (f.type === 'section' && (f.fields || []).some((x) => types.includes(x.type))));
  return ['grid', 'list', has(['date', 'period', 'log']) ? 'timeline' : null, has(['place', 'gpx']) ? 'map' : null, 'stats', has(['episodes']) ? 'progress' : null].filter(Boolean);
}
export const VIEW_FN = { grid: gridView, list: listView, timeline: timelineView, map: mapView, stats: statsView, progress: progressView };
export { isEmpty, durText, ratingView };
