/**
 * Maps without any service on the internet: the countries of Natural Earth 1:50m (world-atlas, public domain) and the large
 * towns of GeoNames (CC BY 4.0), already projected in Web Mercator on a square of 1000 × 1000 units, in
 * ../assets/savoffice/geo/ (made by savphotos/tools/prep-geo.mjs). Drawn here as SVG: nothing leaves the server.
 *   miniMap(lat, lon, {onclick}): a small map around a place, with a pin (the details of a photo)
 *   worldMap({points, onArea, thumb}): the map of the photos, to move and zoom, with the photos grouped by where they are
 * With the setting "More detailed maps with OpenStreetMap" (prefs.osm, off unless turned on) the land is instead the
 * pictures of the map of OpenStreetMap (tile.openstreetmap.org, ODbL): then the browser asks its servers for them.
 */
import { h, icon, iconBtn } from './ui.js';
import { placeLocal, t } from './i18n.js';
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

// OpenStreetMap, only when chosen in the settings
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
function land(data) {
  const g = svg('g', { class: 'mland' });
  for (const [name, d] of data.countries) { const p = svg('path', { d }); p.append(svg('title')); p.firstChild.textContent = name; g.append(p); }
  return g;
}

/** A small map around a place (about a region wide), with a pin and the nearest large towns. */
export function miniMap(lat, lon, o = {}) {
  const box = h('div.minimap', { role: o.onclick ? 'button' : 'img', tabindex: o.onclick ? '0' : null, 'aria-label': o.label || t('on_map'), title: o.label || null });
  if (o.onclick) { box.addEventListener('click', o.onclick); box.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); o.onclick(); } }); }
  box.append(h('sav-skeleton', { shape: 'rect', 'aria-hidden': 'true' }));
  if (osmOn()) {
    // the tiles around the place (about a town wide), the place in the middle
    const z = o.osmZoom || 13, [mx, my] = merc(lat, lon), px = (mx / 1000) * 256 * 2 ** z, py = (my / 1000) * 256 * 2 ** z;
    const tx = Math.floor(px / 256), ty = Math.floor(py / 256), layer = h('div.mtiles');
    for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) {
      const y = ty + dy;
      if (y < 0 || y >= 2 ** z) continue;
      const img = tileImg(z, tx + dx, y);
      img.style.left = `calc(50% + ${Math.round((tx + dx) * 256 - px)}px)`;
      img.style.top = `calc(50% + ${Math.round(y * 256 - py)}px)`;
      layer.append(img);
    }
    box.replaceChildren(layer, h('span.mtpin'), h('small.mtcredit', osmCredit()));
    return box;
  }
  Promise.all([loadWorld(), loadTowns()]).then(([wd, tw]) => {
    const [x, y] = merc(lat, lon), w = 1000 / 2 ** (o.zoom || 6), hh = w / 2;
    const s = svg('svg', { viewBox: `${x - w / 2} ${y - hh / 2} ${w} ${hh}`, preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': 'true' });
    s.append(svg('rect', { class: 'msea', x: x - w, y: y - hh, width: w * 2, height: hh * 2 }), land(wd));
    // the largest towns in sight, not on top of each other nor of the pin
    const g = svg('g', { class: 'mtowns' }), placed = [[x, y]];
    for (const [name, cx, cy] of tw.cities) {
      if (Math.abs(cx - x) > w * 0.45 || Math.abs(cy - y) > hh * 0.42) continue;
      if (placed.some(([px, py]) => Math.abs(px - cx) < w * 0.22 && Math.abs(py - cy) < hh * 0.16)) continue;
      placed.push([cx, cy]);
      g.append(svg('circle', { cx, cy, r: w * 0.008 }));
      const tx = svg('text', { x: cx + w * 0.014, y: cy + w * 0.011, 'font-size': w * 0.04 });
      tx.textContent = placeLocal(name);
      g.append(tx);
      if (placed.length > 4) break;
    }
    s.append(g, svg('circle', { class: 'mhalo', cx: x, cy: y, r: w * 0.05 }), svg('circle', { class: 'mpin', cx: x, cy: y, r: w * 0.018, 'stroke-width': w * 0.008 }));
    box.replaceChildren(s);
  }).catch(() => box.replaceChildren(h('span.mnone', icon('map-pin'))));
  return box;
}

/**
 * The map of the photos: points [[id, lat, lon, v, taken]]; the photos close together on the screen are one group, shown with
 * the newest photo of it and how many there are. A group pressed: zoomed in on it, or, when it is one place already (or the
 * map cannot get closer), onArea([south, west, north, east]) opens its photos. thumb({id, v}) -> promise of a picture address.
 * Moves with the mouse (drag, wheel, double click), with fingers (drag, pinch) and with + − and the keys (arrows, + −).
 */
export function worldMap({ points = [], onArea, thumb, focus = null }) {
  const el = h('div.wmap', { tabindex: '0', role: 'application', 'aria-label': t('map') });
  const stage = svg('svg', { class: 'wsvg', 'aria-hidden': 'true' }), marks = h('div.wmarks'), labels = svg('g', { class: 'wtowns' });
  const osm = osmOn(), tiles = osm ? h('div.wtiles') : null;
  const bg = svg('rect', { class: 'msea', x: -2000, y: -2000, width: 5000, height: 5000 });
  if (!osm) stage.append(bg);
  if (osm) el.classList.add('wosm');
  el.append(...(osm ? [tiles] : []), stage, marks, h('div.wtools', iconBtn('plus', t('zoom_in'), () => zoomBy(2)), iconBtn('minus', t('zoom_out'), () => zoomBy(0.5)), iconBtn('maximize', t('map_fit'), () => fit())),
    h('small.wcredit', osm ? osmCredit() : '© Natural Earth · GeoNames'));
  const P = points.map((p) => { const [x, y] = merc(p[1], p[2]); return { id: p[0], v: p[3], t: p[4], lat: p[1], lon: p[2], x, y }; });
  let cx = 500, cy = 500, s = 1, W = 0, H = 0, raf = 0;
  const MIN = 1000 / 256 / 2 ** (osm ? OSM_MAX : 16), maxS = () => 1000 / Math.max(200, W || 800); // closest: a few hundred metres; farthest: the whole world in the width

  function view() { stage.setAttribute('viewBox', `${cx - (W * s) / 2} ${cy - (H * s) / 2} ${W * s} ${H * s}`); }
  const toScreen = (x, y) => [(x - cx) / s + W / 2, (y - cy) / s + H / 2];
  const toMap = (px, py) => [cx + (px - W / 2) * s, cy + (py - H / 2) * s];
  function clamp() { s = Math.min(maxS(), Math.max(MIN, s)); cx = Math.min(1000, Math.max(0, cx)); cy = Math.min(1000, Math.max(0, cy)); }
  function fit() {
    if (focus) { [cx, cy] = focus; s = 1000 / 256 / 2 ** 9; focus = null; }
    else if (!P.length) { cx = 500; cy = 450; s = maxS(); }
    else {
      const xs = P.map((p) => p.x), ys = P.map((p) => p.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      cx = (x0 + x1) / 2; cy = (y0 + y1) / 2;
      s = Math.max((x1 - x0) / Math.max(1, W - 120), (y1 - y0) / Math.max(1, H - 120), 1000 / 256 / 2 ** 11);
    }
    clamp(); lastKey = ''; redraw();
  }
  function zoomBy(k, px = W / 2, py = H / 2) {
    const [mx, my] = toMap(px, py);
    s /= k; clamp();
    cx = mx - (px - W / 2) * s; cy = my - (py - H / 2) * s;
    clamp(); redraw();
  }
  const redraw = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(); }); };

  // ---------------------------------------------------------------- the groups of photos and the towns, for what is in sight
  let lastKey = '';
  function draw() {
    if (!W) return;
    view();
    stage.style.setProperty('--sw', s);
    const key = `${Math.round(Math.log2(s) * 4)}`;
    // the groups are made again only when the zoom changed; moving the map moves them
    if (key !== lastKey) { lastKey = key; groups = cluster(); }
    place();
    if (osm) drawTiles();
  }
  // the tiles of OpenStreetMap in sight, at the zoom closest to the one of the map (kept while they stay in sight)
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
  let groups = [];
  function cluster() {
    const cell = 64 * s, map = new Map();
    for (const p of P) {
      const k = Math.floor(p.x / cell) + ':' + Math.floor(p.y / cell);
      let g = map.get(k);
      if (!g) map.set(k, (g = { list: [], x: 0, y: 0 }));
      g.list.push(p); g.x += p.x; g.y += p.y;
    }
    // groups that ended up too close (on the two sides of a line of the grid) become one
    const out = [];
    for (const g of map.values()) {
      g.x /= g.list.length; g.y /= g.list.length;
      const near = out.find((o) => Math.abs(o.x - g.x) < cell * 0.8 && Math.abs(o.y - g.y) < cell * 0.8);
      if (near) { const n = near.list.length + g.list.length; near.x = (near.x * near.list.length + g.x * g.list.length) / n; near.y = (near.y * near.list.length + g.y * g.list.length) / n; near.list.push(...g.list); } else out.push(g);
    }
    for (const g of out) g.top = g.list.reduce((a, b) => ((b.t || '') > (a.t || '') ? b : a));
    return out;
  }
  const pool = new Map(); // id of the photo on top -> its marker, kept while it stays on the screen
  function place() {
    const seen = new Set();
    for (const g of groups) {
      const [px, py] = toScreen(g.x, g.y);
      if (px < -60 || py < -60 || px > W + 60 || py > H + 60) continue;
      const k = g.top.id + '|' + g.list.length;
      seen.add(k);
      let m = pool.get(k);
      if (!m) {
        m = h('button.wmk', { type: 'button', 'aria-label': t(g.list.length === 1 ? 'n_items_1' : 'n_items', { n: g.list.length }) }, h('span.wimg'), g.list.length > 1 ? h('b.wcount', g.list.length > 999 ? Math.round(g.list.length / 100) / 10 + 'k' : String(g.list.length)) : null);
        const im = m.firstChild;
        thumb?.({ id: g.top.id, v: g.top.v }).then((u) => { im.style.backgroundImage = `url("${u}")`; }, () => im.append(icon('image')));
        m.addEventListener('click', (e) => { e.stopPropagation(); open(m._g); });
        pool.set(k, m);
        marks.append(m);
      }
      m._g = g;
      m.style.transform = `translate(${px}px, ${py}px)`;
    }
    for (const [k, m] of pool) if (!seen.has(k)) { m.remove(); pool.delete(k); }
  }
  let townList = [];
  function drawTowns() {
    labels.replaceChildren();
    if (!townList.length || osm) return; // OpenStreetMap writes its own names
    // the largest towns first, as many as fit without touching (in pixels), only from a zoom where they help
    if (s > 1000 / 256 / 6) return;
    const [x0, y0] = toMap(-100, -40), [x1, y1] = toMap(W + 100, H + 40), taken = [];
    let n = 0;
    for (const [name, x, y] of townList) {
      if (x < x0 || x > x1 || y < y0 || y > y1) continue;
      const [px, py] = toScreen(x, y), wpx = name.length * 6.5 + 14;
      if (taken.some((r) => px < r[0] + r[2] && px + wpx > r[0] && Math.abs(py - r[1]) < 18)) continue;
      taken.push([px, py, wpx]);
      labels.append(svg('circle', { cx: x, cy: y, r: 2.5 * s }));
      const tx = svg('text', { x: x + 6 * s, y: y + 4 * s, 'font-size': 12 * s });
      tx.textContent = placeLocal(name);
      labels.append(tx);
      if (++n >= 60) break;
    }
  }

  function open(g) {
    const xs = g.list.map((p) => p.x), ys = g.list.map((p) => p.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const small = Math.max(x1 - x0, y1 - y0) < 40 * s || s <= MIN * 1.01 || g.list.length === 1;
    if (small) {
      const pad = 1e-4 + Math.max(x1 - x0, y1 - y0) * 0.05, [n, w] = unmerc(x0 - pad, y0 - pad), [so, e] = unmerc(x1 + pad, y1 + pad);
      onArea?.([so, w, n, e].map((v) => Math.round(v * 1e5) / 1e5));
      return;
    }
    cx = (x0 + x1) / 2; cy = (y0 + y1) / 2;
    s = Math.max((x1 - x0) / Math.max(1, W - 140), (y1 - y0) / Math.max(1, H - 140)); clamp();
    lastKey = ''; redraw(); setTimeout(drawTowns, 30);
  }

  // ---------------------------------------------------------------- moving: mouse, fingers, wheel, keys
  const pts = new Map();
  let start = null, pinch = null, moved = false;
  el.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.wtools, .wmk, .wcredit a')) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    el.setPointerCapture?.(e.pointerId);
    moved = false;
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; start = null; return; }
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
    if (Math.abs(dx) + Math.abs(dy) > 3) moved = true;
    cx = start.cx - dx * s; cy = start.cy - dy * s; clamp(); el.classList.add('dragging'); redraw();
  });
  const up = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; if (!pts.size) { start = null; el.classList.remove('dragging'); drawTowns(); } };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('dblclick', (e) => { if (e.target.closest('.wtools, .wmk')) return; const r = el.getBoundingClientRect(); zoomBy(2, e.clientX - r.left, e.clientY - r.top); });
  let wheelT = 0;
  el.addEventListener('wheel', (e) => {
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
  const sized = () => { const r = el.getBoundingClientRect(); const was = W; W = r.width; H = r.height; if (!W) return; if (!was) fit(); else { lastKey = ''; redraw(); } setTimeout(drawTowns, 30); };
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(sized) : null;
  ro?.observe(el);
  // the zoom buttons and the end of a move draw the towns again
  for (const b of el.querySelectorAll('.wtools sav-button')) b.addEventListener('click', () => setTimeout(drawTowns, 40));

  // the right click on the map: zoom where the pointer is, all the photos again, the photos of what is in sight
  el.soMenu = (e) => {
    const r = el.getBoundingClientRect(), px = e?.clientX != null ? e.clientX - r.left : W / 2, py = e?.clientY != null ? e.clientY - r.top : H / 2;
    const [la0, lo0] = unmerc(...toMap(0, H)), [la1, lo1] = unmerc(...toMap(W, 0));
    return [
      ['plus', t('zoom_in'), () => zoomBy(2, px, py)],
      ['minus', t('zoom_out'), () => zoomBy(0.5, px, py)],
      ['maximize', t('map_fit'), () => fit()],
      onArea ? ['images', t('map_in_view'), () => onArea([la0, Math.max(-180, lo0), la1, Math.min(180, lo1)].map((v) => Math.round(v * 1e5) / 1e5))] : null,
    ];
  };
  if (osm) { requestAnimationFrame(sized); el.destroy = () => { ro?.disconnect(); cancelAnimationFrame(raf); }; return el; }
  Promise.all([loadWorld(), loadTowns()]).then(([wd, tw]) => {
    stage.append(land(wd), labels);
    townList = tw.cities || [];
    sized();
  }).catch(() => el.append(h('div.wfail', icon('map'), h('span', t('map_failed')))));
  el.destroy = () => { ro?.disconnect(); cancelAnimationFrame(raf); };
  return el;
}
