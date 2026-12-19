/**
 * Maps without any service on the internet (as in SavPhotos): the countries of Natural Earth 1:50m (public domain) and
 * the large towns of GeoNames (CC BY 4.0), already projected in Web Mercator on a square of 1000 × 1000 units, in
 * ../assets/savoffice/geo/. Drawn here as SVG: nothing leaves the server.
 *   geoMap({points, lines, countries, onPick, onPoint, compact}): a map to move and zoom, with places (dots), tracks
 *     (lines) and the countries visited coloured; onPick(lat, lon): a press on the map chooses a place.
 *   findTowns(text): the large towns whose name starts with it (offline), for the places.
 *   countriesOf(points): the countries the points fall in (the shapes of the map, asked to the browser).
 * With the setting "More detailed maps with OpenStreetMap" (prefs.osm, off unless turned on) the land is instead the
 * pictures of the map of OpenStreetMap (tile.openstreetmap.org, ODbL): then the browser asks its servers for them.
 */
import { h, icon, iconBtn } from './ui.js';
import { getLang, t } from './i18n.js';
import { prefs } from './account.js';

const BASE = '../assets/savoffice/geo/';
const SVGNS = 'http://www.w3.org/2000/svg';
const MAXLAT = 85.05112878;
let world = null, towns = null;
const loadWorld = () => (world ??= fetch(BASE + 'world-50m.json').then((r) => (r.ok ? r.json() : Promise.reject(new Error('map')))).catch((e) => { world = null; throw e; }));
const loadTowns = () => (towns ??= fetch(BASE + 'cities.json').then((r) => (r.ok ? r.json() : { cities: [] })).catch(() => ({ cities: [] })));

/** degrees -> units of the map (0..1000) */
export function merc(lat, lon) {
  const la = (Math.max(-MAXLAT, Math.min(MAXLAT, lat)) * Math.PI) / 180;
  return [((lon + 180) / 360) * 1000, ((1 - Math.log(Math.tan(la) + 1 / Math.cos(la)) / Math.PI) / 2) * 1000];
}
/** units of the map -> [lat, lon] */
export const unmerc = (x, y) => [(Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / 1000))) * 180) / Math.PI, (x / 1000) * 360 - 180];

const OSM = 'https://tile.openstreetmap.org/';
const OSM_MAX = 19;
export const osmOn = () => prefs().osm === true;
const osmCredit = () => h('a', { href: 'https://www.openstreetmap.org/copyright', target: '_blank', rel: 'noopener', onclick: (e) => e.stopPropagation() }, '© OpenStreetMap');
function tileImg(z, x, y) {
  const n = 2 ** z, img = h('img', { src: `${OSM}${z}/${((x % n) + n) % n}/${y}.png`, alt: '', draggable: 'false', decoding: 'async', loading: 'eager' });
  img.addEventListener('error', () => { img.style.visibility = 'hidden'; });
  return img;
}
const svg = (tag, attrs = {}) => { const n = document.createElementNS(SVGNS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); return n; };

// ------------------------------------------------------------------ towns and countries, offline

// the names of the map are English (Natural Earth) and of GeoNames (English or the local one): in Italian the countries
// take the names of the browser, the towns the Italian name where it differs
const NE = { 'United States of America': 'US', Vatican: 'VA', 'Marshall Is.': 'MH', 'N. Mariana Is.': 'MP', 'U.S. Virgin Is.': 'VI', 'S. Geo. and the Is.': 'GS', 'Br. Indian Ocean Ter.': 'IO', 'Saint Helena': 'SH',
  'Pitcairn Is.': 'PN', 'Falkland Is.': 'FK', 'Cayman Is.': 'KY', 'British Virgin Is.': 'VG', 'Turks and Caicos Is.': 'TC', Turkey: 'TR', 'Trinidad and Tobago': 'TT', eSwatini: 'SZ', 'S. Sudan': 'SS', 'Solomon Is.': 'SB',
  'São Tomé and Principe': 'ST', 'St. Vin. and Gren.': 'VC', 'Saint Lucia': 'LC', 'St. Kitts and Nevis': 'KN', 'Cook Is.': 'CK', 'W. Sahara': 'EH', Macedonia: 'MK', Palestine: 'PS', 'St. Pierre and Miquelon': 'PM',
  'Wallis and Futuna Is.': 'WF', 'St-Martin': 'MF', 'St-Barthélemy': 'BL', 'Fr. Polynesia': 'PF', 'Fr. S. Antarctic Lands': 'TF', Åland: 'AX', 'Eq. Guinea': 'GQ', 'Dominican Rep.': 'DO', 'Faeroe Is.': 'FO',
  "Côte d'Ivoire": 'CI', 'Dem. Rep. Congo': 'CD', Congo: 'CG', Macao: 'MO', 'Hong Kong': 'HK', 'Central African Rep.': 'CF', 'Cabo Verde': 'CV', Myanmar: 'MM', 'Bosnia and Herz.': 'BA', 'Heard I. and McDonald Is.': 'HM', 'Antigua and Barb.': 'AG' };
let EN = null;
const codeOf = (name) => {
  if (NE[name]) return NE[name];
  if (!EN) { EN = new Map(); try { const dn = new Intl.DisplayNames(['en'], { type: 'region' }); for (let a = 65; a < 91; a++) for (let b = 65; b < 91; b++) { const c = String.fromCharCode(a, b); try { const n = dn.of(c); if (n && n !== c) EN.set(n, c); } catch { /* not a region */ } } } catch { /* an old browser */ } }
  return EN.get(name) || '';
};
/** The name of a country of the map in the language of the app. */
export function countryName(name) {
  if (getLang() === 'en') return name.replace(/ Is\.$/, ' Islands').replace(/ Rep\./, ' Republic');
  const c = codeOf(name);
  try { const n = c ? new Intl.DisplayNames([getLang()], { type: 'region' }).of(c) : ''; if (n && n !== c) return n; } catch { /* below */ }
  return name;
}
const IT_TOWNS = { Rome: 'Roma', Milan: 'Milano', Naples: 'Napoli', Turin: 'Torino', Florence: 'Firenze', Genoa: 'Genova', Padua: 'Padova', Syracuse: 'Siracusa', London: 'Londra', Paris: 'Parigi', Munich: 'Monaco di Baviera',
  Lisbon: 'Lisbona', Athens: 'Atene', Moscow: 'Mosca', Warsaw: 'Varsavia', Prague: 'Praga', Berlin: 'Berlino', Hamburg: 'Amburgo', 'Frankfurt am Main': 'Francoforte', Barcelona: 'Barcellona', Zaragoza: 'Saragozza',
  Marseille: 'Marsiglia', Lyon: 'Lione', Nice: 'Nizza', Geneva: 'Ginevra', Basel: 'Basilea', Antwerp: 'Anversa', 'The Hague': 'L’Aia', Copenhagen: 'Copenaghen', Stockholm: 'Stoccolma', Edinburgh: 'Edimburgo', Dublin: 'Dublino',
  Kraków: 'Cracovia', Bucharest: 'Bucarest', Belgrade: 'Belgrado', Cairo: 'Il Cairo', Jerusalem: 'Gerusalemme', Beijing: 'Pechino', 'New Delhi': 'Nuova Delhi', 'Mexico City': 'Città del Messico', 'Saint Petersburg': 'San Pietroburgo',
  Strasbourg: 'Strasburgo', Toulouse: 'Tolosa', Dresden: 'Dresda', Nuremberg: 'Norimberga', Stuttgart: 'Stoccarda', Leipzig: 'Lipsia', Aachen: 'Aquisgrana', Kyiv: 'Kiev', Algiers: 'Algeri', Tunis: 'Tunisi', Damascus: 'Damasco',
  Tehran: 'Teheran', 'Cape Town': 'Città del Capo', 'São Paulo': 'San Paolo', Philadelphia: 'Filadelfia', Havana: 'L’Avana', Bern: 'Berna', Lausanne: 'Losanna', Ljubljana: 'Lubiana', Zagreb: 'Zagabria', Split: 'Spalato',
  Rijeka: 'Fiume', Seoul: 'Seul', Porto: 'Oporto', Lille: 'Lilla', Mainz: 'Magonza', Trier: 'Treviri', Salzburg: 'Salisburgo', Tangier: 'Tangeri', Antalya: 'Adalia', Odesa: 'Odessa', Lviv: 'Leopoli', Gdańsk: 'Danzica',
  Wrocław: 'Breslavia', Bogotá: 'Bogotà', Köln: 'Colonia', Sevilla: 'Siviglia', Zürich: 'Zurigo', Thessaloníki: 'Salonicco', İzmir: 'Smirne', Gent: 'Gand', Makkah: 'La Mecca' };
/** The name of a town of the map in the language of the app. */
export const townName = (n) => (getLang() === 'it' && IT_TOWNS[n]) || n;

/** The large towns (≥ 100 000 people) whose name starts with the text, the most populous first: [{n, lat, lon}]. */
export async function findTowns(text, n = 8) {
  const q = text.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (q.length < 2) return [];
  const { cities = [] } = await loadTowns();
  const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const out = [];
  for (const c of cities) if (norm(c[0]).startsWith(q) || norm(townName(c[0])).startsWith(q)) { const [lat, lon] = unmerc(c[1], c[2]); out.push({ n: townName(c[0]), lat: Math.round(lat * 1e4) / 1e4, lon: Math.round(lon * 1e4) / 1e4 }); if (out.length >= n) break; }
  return out;
}

let hit = null;
/** The countries the points [lat, lon] fall in, asked to the browser on the shapes of the map: Map(name -> count). */
export async function countriesOf(points) {
  const out = new Map();
  if (!points.length) return out;
  const wd = await loadWorld();
  if (!hit) {
    const s = svg('svg', { width: 0, height: 0, style: 'position:absolute;width:0;height:0;overflow:hidden' });
    hit = wd.countries.map(([name, d]) => { const p = svg('path', { d }); s.append(p); return [name, p]; });
    document.body.append(s);
  }
  const pt = (x, y) => (window.DOMPoint ? new DOMPoint(x, y) : Object.assign(hit[0][1].ownerSVGElement.createSVGPoint(), { x, y }));
  for (const [lat, lon] of points) {
    const [x, y] = merc(lat, lon);
    for (const [name, p] of hit) {
      const b = p._b ||= p.getBBox();
      if (x < b.x || x > b.x + b.width || y < b.y || y > b.y + b.height) continue;
      if (p.isPointInFill(pt(x, y))) { out.set(name, (out.get(name) || 0) + 1); break; }
    }
  }
  return out;
}

// ------------------------------------------------------------------ the map

/**
 * points: [{lat, lon, label, color, id}] · lines: [{pts: [[lat, lon]…], color}] · countries: names to colour ·
 * onPoint(point) a dot pressed · onPick(lat, lon) a press on the map (choosing a place) · compact: a small map
 * (no zoom buttons, the wheel only with Ctrl or ⌘, so the page still scrolls).
 */
export function geoMap({ points = [], lines = [], countries = [], onPoint, onPick, compact = false, focus = null } = {}) {
  const el = h('div.wmap' + (compact ? '.compact' : ''), { tabindex: '0', role: 'application', 'aria-label': t('map') });
  const stage = svg('svg', { class: 'wsvg', 'aria-hidden': 'true' }), marks = h('div.wmarks'), labels = svg('g', { class: 'wtowns' }), tracks = svg('g', { class: 'wlines' });
  const osm = osmOn(), tiles = osm ? h('div.wtiles') : null;
  if (!osm) stage.append(svg('rect', { class: 'msea', x: -2000, y: -2000, width: 5000, height: 5000 }));
  else el.classList.add('wosm');
  el.append(...(osm ? [tiles] : []), stage, marks, compact ? h('div.wtools.small', iconBtn('maximize', t('map_fit'), () => fit())) : h('div.wtools', iconBtn('plus', t('zoom_in'), () => zoomBy(2)), iconBtn('minus', t('zoom_out'), () => zoomBy(0.5)), iconBtn('maximize', t('map_fit'), () => fit())),
    h('small.wcredit', osm ? osmCredit() : '© Natural Earth · GeoNames'));
  if (onPick) el.classList.add('picking');
  let P = [], L = [];
  const setData = (pts, lns) => {
    P = pts.filter((p) => p.lat !== null && p.lat !== undefined && p.lon !== null && p.lon !== undefined).map((p) => { const [x, y] = merc(p.lat, p.lon); return { ...p, x, y }; });
    L = lns.filter((l) => l.pts?.length > 1).map((l) => ({ ...l, xy: l.pts.map((p) => merc(p[0], p[1])) }));
    tracks.replaceChildren(...L.map((l) => svg('polyline', { points: l.xy.map((p) => p.join(',')).join(' '), style: l.color ? `stroke:${l.color}` : '' })));
    for (const m of pool.values()) m.remove();
    pool.clear();
  };
  let cx = 500, cy = 500, s = 1, W = 0, H = 0, raf = 0, byHand = false;
  const MIN = 1000 / 256 / 2 ** (osm ? OSM_MAX : 16), maxS = () => 1000 / Math.max(200, W || 800);
  const view = () => stage.setAttribute('viewBox', `${cx - (W * s) / 2} ${cy - (H * s) / 2} ${W * s} ${H * s}`);
  const toScreen = (x, y) => [(x - cx) / s + W / 2, (y - cy) / s + H / 2];
  const toMap = (px, py) => [cx + (px - W / 2) * s, cy + (py - H / 2) * s];
  const clamp = () => { s = Math.min(maxS(), Math.max(MIN, s)); cx = Math.min(1000, Math.max(0, cx)); cy = Math.min(1000, Math.max(0, cy)); };
  function fit() {
    const all = [...P.map((p) => [p.x, p.y]), ...L.flatMap((l) => l.xy)];
    if (focus) { [cx, cy] = merc(focus[0], focus[1]); s = 1000 / 256 / 2 ** 10; focus = null; }
    else if (!all.length) { cx = 500; cy = 450; s = maxS(); }
    else {
      const xs = all.map((p) => p[0]), ys = all.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      cx = (x0 + x1) / 2; cy = (y0 + y1) / 2;
      s = Math.max((x1 - x0) / Math.max(1, W - 80), (y1 - y0) / Math.max(1, H - 80), 1000 / 256 / 2 ** 12);
    }
    clamp(); redraw(); setTimeout(drawTowns, 30);
  }
  function zoomBy(k, px = W / 2, py = H / 2) {
    byHand = true;
    const [mx, my] = toMap(px, py);
    s /= k; clamp();
    cx = mx - (px - W / 2) * s; cy = my - (py - H / 2) * s;
    clamp(); redraw();
  }
  const redraw = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(); }); };
  function draw() {
    if (!W) return;
    view();
    stage.style.setProperty('--sw', s);
    place();
    if (osm) drawTiles();
  }
  const tilePool = new Map();
  function drawTiles() {
    const z = Math.max(0, Math.min(OSM_MAX, Math.round(Math.log2(1000 / (256 * s))))), n = 2 ** z, unit = 1000 / n, size = unit / s;
    const [x0, y0] = toMap(0, 0), [x1, y1] = toMap(W, H), seen = new Set();
    for (let tx = Math.floor(x0 / unit); tx <= Math.floor(x1 / unit); tx++) for (let ty = Math.max(0, Math.floor(y0 / unit)); ty <= Math.min(n - 1, Math.floor(y1 / unit)); ty++) {
      const k = `${z}/${tx}/${ty}`;
      seen.add(k);
      let img = tilePool.get(k);
      if (!img) { img = tileImg(z, tx, ty); tilePool.set(k, img); tiles.append(img); }
      const [px, py] = toScreen(tx * unit, ty * unit);
      img.style.transform = `translate(${px}px, ${py}px)`;
      img.style.width = img.style.height = `${size + 0.5}px`;
    }
    for (const [k, img] of tilePool) if (!seen.has(k)) { img.remove(); tilePool.delete(k); }
  }
  // the dots: one button each, kept while it is on the screen
  const pool = new Map();
  function place() {
    const seen = new Set();
    P.forEach((p, i) => {
      const [px, py] = toScreen(p.x, p.y);
      if (px < -20 || py < -20 || px > W + 20 || py > H + 20) return;
      seen.add(i);
      let m = pool.get(i);
      if (!m) {
        m = h('button.wdot', { type: 'button', title: p.label || '', 'aria-label': p.label || t('place'), style: p.color ? `--c:${p.color}` : null }, p.n ? h('b', String(p.n)) : null);
        m.addEventListener('click', (e) => { e.stopPropagation(); onPoint?.(p); });
        if (!onPoint) m.tabIndex = -1;
        pool.set(i, m);
        marks.append(m);
      }
      m.style.transform = `translate(${px}px, ${py}px)`;
    });
    for (const [k, m] of pool) if (!seen.has(k)) { m.remove(); pool.delete(k); }
  }
  let townList = [];
  function drawTowns() {
    labels.replaceChildren();
    if (!townList.length || osm || s > 1000 / 256 / 6) return; // OpenStreetMap writes its own names; far away they only crowd
    const [x0, y0] = toMap(-100, -40), [x1, y1] = toMap(W + 100, H + 40), taken = [];
    let n = 0;
    for (const [en, x, y] of townList) {
      const name = townName(en);
      if (x < x0 || x > x1 || y < y0 || y > y1) continue;
      const [px, py] = toScreen(x, y), wpx = name.length * 6.5 + 14;
      if (taken.some((r) => px < r[0] + r[2] && px + wpx > r[0] && Math.abs(py - r[1]) < 18)) continue;
      taken.push([px, py, wpx]);
      labels.append(svg('circle', { cx: x, cy: y, r: 2.5 * s }));
      const tx = svg('text', { x: x + 6 * s, y: y + 4 * s, 'font-size': 12 * s });
      tx.textContent = name;
      labels.append(tx);
      if (++n >= (compact ? 14 : 50)) break;
    }
  }

  // ---------------------------------------------------------------- moving: mouse, fingers, wheel, keys
  const pts = new Map();
  let start = null, pinch = null, moved = false;
  el.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.wtools, .wdot, .wcredit a')) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    el.setPointerCapture?.(e.pointerId);
    moved = false;
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s }; start = null; return; }
    start = { x: e.clientX, y: e.clientY, cx, cy };
  });
  el.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const r = el.getBoundingClientRect();
    if (pinch && pts.size === 2) {
      const [a, b] = [...pts.values()], k = Math.hypot(a.x - b.x, a.y - b.y) / pinch.d;
      const px = (a.x + b.x) / 2 - r.left, py = (a.y + b.y) / 2 - r.top, [mx, my] = toMap(px, py);
      s = pinch.s / k; clamp(); cx = mx - (px - W / 2) * s; cy = my - (py - H / 2) * s; clamp(); moved = true; redraw(); return;
    }
    if (!start) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
    if (!moved) return;
    cx = start.cx - dx * s; cy = start.cy - dy * s; clamp(); el.classList.add('dragging'); byHand = true; redraw();
  });
  const up = (e) => {
    const was = pts.has(e.pointerId);
    pts.delete(e.pointerId);
    if (pts.size < 2) pinch = null;
    if (!pts.size) {
      if (was && start && !moved && onPick && e.type === 'pointerup') { const r = el.getBoundingClientRect(), [lat, lon] = unmerc(...toMap(e.clientX - r.left, e.clientY - r.top)); onPick(Math.round(lat * 1e5) / 1e5, Math.round(lon * 1e5) / 1e5); }
      start = null; el.classList.remove('dragging'); drawTowns();
    }
  };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('dblclick', (e) => { if (e.target.closest('.wtools, .wdot') || onPick) return; const r = el.getBoundingClientRect(); zoomBy(2, e.clientX - r.left, e.clientY - r.top); });
  let wheelT = 0;
  el.addEventListener('wheel', (e) => {
    if (compact && !e.ctrlKey && !e.metaKey) return; // a small map in a page: the page scrolls, Ctrl or ⌘ zooms
    e.preventDefault();
    const r = el.getBoundingClientRect();
    zoomBy(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0022)), e.clientX - r.left, e.clientY - r.top);
    clearTimeout(wheelT); wheelT = setTimeout(drawTowns, 120);
  }, { passive: false });
  el.addEventListener('keydown', (e) => {
    const step = 80 * s, k = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (k) { e.preventDefault(); cx += k[0]; cy += k[1]; clamp(); redraw(); setTimeout(drawTowns, 30); }
    else if (e.key === '+' || e.key === '=') { e.preventDefault(); zoomBy(2); }
    else if (e.key === '-') { e.preventDefault(); zoomBy(0.5); }
  });
  // until the map is moved by hand, a new size fits the places again (the first size is often taken before the layout)
  const sized = () => { const r = el.getBoundingClientRect(); const was = W; W = r.width; H = r.height; if (!W) return; if (!was || !byHand) fit(); else redraw(); setTimeout(drawTowns, 30); };
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(sized) : null;
  ro?.observe(el);
  for (const b of el.querySelectorAll('.wtools sav-button')) b.addEventListener('click', () => setTimeout(drawTowns, 40));
  setData(points, lines);
  el.update = ({ points: p = [], lines: l = [] } = {}, refit = true) => { setData(p, l); if (refit) fit(); else redraw(); };
  el.fit = fit;
  el.destroy = () => { ro?.disconnect(); cancelAnimationFrame(raf); };
  const visited = new Set(countries);
  if (osm) { stage.append(tracks); requestAnimationFrame(sized); return el; }
  Promise.all([loadWorld(), loadTowns()]).then(([wd, tw]) => {
    const g = svg('g', { class: 'mland' });
    for (const [name, d] of wd.countries) { const p = svg('path', { d, class: visited.has(name) ? 'on' : '' }); p.append(svg('title')); p.firstChild.textContent = countryName(name); g.append(p); }
    stage.append(g, tracks, labels);
    townList = tw.cities || [];
    sized();
  }).catch(() => el.append(h('div.wfail', icon('map'), h('span', t('map_failed')))));
  return el;
}

/** A place written by hand as coordinates, or as an address of a map (OpenStreetMap, Google Maps, geo:): [lat, lon] or null. */
export function coordsOf(text) {
  const s = String(text || '').trim();
  const m = s.match(/@(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)/) || s.match(/[?&](?:q|ll|query|mlat)=(-?\d{1,2}\.\d+)(?:,|&mlon=|%2C)(-?\d{1,3}\.\d+)/) || s.match(/#map=\d+\/(-?\d{1,2}\.\d+)\/(-?\d{1,3}\.\d+)/) || s.match(/^geo:(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)/) || s.match(/^(-?\d{1,2}(?:\.\d+)?)\s*[,; ]\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (!m) return null;
  const lat = parseFloat(m[1]), lon = parseFloat(m[2]);
  return Math.abs(lat) <= 85 && Math.abs(lon) <= 180 ? [lat, lon] : null;
}

/** The address of a place on OpenStreetMap (opened only when pressed). */
export const osmLink = (p) => `https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lon}#map=14/${p.lat}/${p.lon}`;
