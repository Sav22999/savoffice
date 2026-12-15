/**
 * The world map for the charts of the apps of SavOffice (SavSpreadsheets, SavDocuments, SavBooks, SavPresentations): the
 * shapes are the ones of SavComponents (../sav/maps/1.0.0/world.json: world-atlas, Natural Earth, ISC), and this file
 * knows the way from what people write in a cell ("Italia", "Italy", "IT", "ITA") to a country. Each app draws the
 * areas with its own renderer (SVG, or the shapes of a slide), so its exports keep working.
 *
 *   loadWorld() -> Promise    reads the map once; the page hears «savoffice-world» on document when it is here (to draw
 *                             again); whenWorld(fn) calls fn then
 *   countryOf(text) -> 'IT'   the country a text names, or ''
 *   mapChart(labels, values, w, h, pad) -> null while the map is not here yet (it is being read), else
 *     {areas: [{id, name, value, level, cmds}], max, levels, found}   the countries placed in a w × h box; level: 0 (no
 *     value) … levels; cmds: [['M', x, y], ['L', x, y], ['Z']] in the coordinates of the box
 *   pathD(cmds) -> the d of an SVG path
 */
let WORLD = null, pending = null;
const waiting = [];
const LEVELS = 5;

export const world = () => WORLD;
export function loadWorld() {
  return (pending ||= fetch(new URL('../sav/maps/1.0.0/world.json', import.meta.url)).then((r) => r.json()).then((w) => {
    // the outlines as numbers, once: M x y L x y … Z (absolute, straight lines only)
    for (const c of w.countries) {
      c.cmds = [];
      for (const m of String(c.d).matchAll(/([MLZ])\s*(-?[\d.]+)?[\s,]*(-?[\d.]+)?/g)) c.cmds.push(m[1] === 'Z' ? ['Z'] : [m[1], +m[2], +m[3]]);
    }
    WORLD = w; names = null;
    try { globalThis.document?.dispatchEvent(new Event('savoffice-world')); } catch { /* not in a page */ }
    for (const fn of waiting.splice(0)) { try { fn(); } catch { /* a page that is gone */ } }
    return w;
  }).catch(() => { pending = null; return null; }));
}
export function whenWorld(fn) { if (WORLD) return; if (!waiting.includes(fn)) waiting.push(fn); loadWorld(); }

const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
// names people use that neither the map nor the browser gives
const ALIASES = { usa: 'US', 'u s a': 'US', 'stati uniti': 'US', 'united states of america': 'US', america: 'US', uk: 'GB', 'u k': 'GB', 'regno unito': 'GB', 'gran bretagna': 'GB', 'great britain': 'GB', inghilterra: 'GB', england: 'GB',
  russia: 'RU', 'corea del sud': 'KR', 'south korea': 'KR', 'corea del nord': 'KP', 'north korea': 'KP', 'repubblica ceca': 'CZ', 'czech republic': 'CZ', cechia: 'CZ', olanda: 'NL', holland: 'NL', 'paesi bassi': 'NL',
  'costa d avorio': 'CI', 'ivory coast': 'CI', birmania: 'MM', burma: 'MM', 'emirati arabi': 'AE', uae: 'AE', turchia: 'TR', turkey: 'TR', 'congo rd': 'CD', 'dr congo': 'CD', 'bosnia': 'BA', 'macedonia': 'MK', 'vaticano': 'VA' };
let names = null;
function table() {
  if (names) return names;
  names = new Map(Object.entries(ALIASES));
  const ids = new Set((WORLD?.countries || []).map((c) => c.id).filter(Boolean));
  for (const c of WORLD?.countries || []) if (c.id) { names.set(norm(c.name), c.id); names.set(c.id.toLowerCase(), c.id); }
  for (const c of globalThis.Sav?.countries || []) if (c.a2 && c.a3 && ids.has(c.a2)) names.set(String(c.a3).toLowerCase(), c.a2);
  const page = (globalThis.document?.documentElement.lang || 'en').slice(0, 2);
  for (const lang of new Set([page, 'en', 'it', 'fr', 'de', 'es', 'pt'])) {
    let dn = null;
    try { dn = new Intl.DisplayNames([lang], { type: 'region' }); } catch { continue; }
    for (const id of ids) { try { const n = norm(dn.of(id)); if (n && !names.has(n)) names.set(n, id); } catch { /* a code the browser does not know */ } }
  }
  return names;
}
export const countryOf = (text) => table().get(norm(text)) || '';
/** The name of a country in the language of the page (the name of the map when the browser has none). */
export function countryName(id, lang = globalThis.document?.documentElement.lang || 'en') {
  try { const n = new Intl.DisplayNames([lang], { type: 'region' }).of(id); if (n && n !== id) return n; } catch { /* below */ }
  return WORLD?.countries.find((c) => c.id === id)?.name || id;
}

export function mapChart(labels, values, w, h, pad = 0) {
  if (!WORLD) { loadWorld(); return null; }
  const vals = new Map();
  let found = 0;
  (labels || []).forEach((l, i) => { const id = countryOf(l), v = Number(values?.[i]); if (id && Number.isFinite(v)) { vals.set(id, (vals.get(id) || 0) + v); found++; } });
  const max = Math.max(0, ...vals.values()) || 1;
  // the map without Antarctica: 1000 × 447 of the 1000 × 520 of the file
  const vb = WORLD.viewBox.split(' ').map(Number), bw = vb[2], bh = vb[3] * 0.86;
  const k = Math.min((w - pad * 2) / bw, (h - pad * 2) / bh), dx = (w - bw * k) / 2 - vb[0] * k, dy = (h - bh * k) / 2 - vb[1] * k;
  const r = (n) => Math.round(n * 10) / 10;
  const areas = [];
  for (const c of WORLD.countries) {
    if (c.id === 'AQ') continue;
    const v = vals.get(c.id);
    areas.push({ id: c.id || '', name: c.name, value: v ?? null, level: v === undefined ? 0 : Math.min(LEVELS, Math.max(1, Math.ceil((Math.max(0, v) / max) * LEVELS))), cmds: c.cmds.map((m) => (m.length === 1 ? m : [m[0], r(m[1] * k + dx), r(m[2] * k + dy)])) });
  }
  return { areas, max, levels: LEVELS, found };
}
export const pathD = (cmds) => cmds.map((m) => (m.length === 1 ? 'Z' : m[0] + m[1] + ' ' + m[2])).join('');
/** A colour between two (#rrggbb), k of the second. */
export const blend = (a, b, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
/** The fill of a level: the colour of the chart, lighter for the low values; none for the countries without a value. */
export const levelFill = (level, color, none, levels = LEVELS) => (level ? blend(none, color, 0.22 + (0.78 * level) / levels) : none);
