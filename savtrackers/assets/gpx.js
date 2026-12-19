/**
 * GPS tracks: a GPX file (or a KML, or a GeoJSON line) read in the browser, made simpler (at most MAX points, the shape
 * kept: Douglas–Peucker), and what it says: km, metres up and down (on the elevation smoothed, ignoring the jitter of
 * the GPS), the time on the move, the day it began. Nothing of the file leaves but the simplified line and the numbers.
 */
const MAX = 1500;
const R = 6371.0088;

const rad = (d) => (d * Math.PI) / 180;
/** km between two points [lat, lon]. */
export const dist = (a, b) => { const dLat = rad(b[0] - a[0]), dLon = rad(b[1] - a[1]), s = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLon / 2) ** 2; return 2 * R * Math.asin(Math.min(1, Math.sqrt(s))); };

/** [[lat, lon, ele|null, time ms|null]…] from the text of a file. */
function points(text, name) {
  const s = text.trim();
  if (s.startsWith('{')) {
    const j = JSON.parse(s), out = [];
    const take = (c) => { for (const p of c) if (Array.isArray(p) && typeof p[0] === 'number') out.push([p[1], p[0], typeof p[2] === 'number' ? p[2] : null, null]); else if (Array.isArray(p)) take(p); };
    const geo = (g) => { if (!g) return; if (g.type === 'FeatureCollection') g.features.forEach((x) => geo(x.geometry)); else if (g.type === 'Feature') geo(g.geometry); else if (/LineString/.test(g.type)) take(g.coordinates); };
    geo(j);
    return { pts: out, name: j.name || j.features?.[0]?.properties?.name || name };
  }
  const doc = new DOMParser().parseFromString(s, 'application/xml');
  if (doc.querySelector('parsererror')) throw Object.assign(new Error(), { code: 'gpx_bad' });
  const out = [];
  if (doc.documentElement.localName === 'kml') {
    for (const c of doc.getElementsByTagNameNS('*', 'coordinates')) for (const t of c.textContent.trim().split(/\s+/)) { const [lon, lat, ele] = t.split(',').map(Number); if (Number.isFinite(lat) && Number.isFinite(lon)) out.push([lat, lon, Number.isFinite(ele) ? ele : null, null]); }
    for (const c of doc.getElementsByTagNameNS('*', 'coord')) { const [lon, lat, ele] = c.textContent.trim().split(/\s+/).map(Number); if (Number.isFinite(lat)) out.push([lat, lon, Number.isFinite(ele) ? ele : null, null]); }
    return { pts: out, name: doc.getElementsByTagNameNS('*', 'name')[0]?.textContent?.trim() || name };
  }
  let list = [...doc.getElementsByTagNameNS('*', 'trkpt')];
  if (!list.length) list = [...doc.getElementsByTagNameNS('*', 'rtept')];
  if (!list.length) list = [...doc.getElementsByTagNameNS('*', 'wpt')];
  for (const p of list) {
    const lat = parseFloat(p.getAttribute('lat')), lon = parseFloat(p.getAttribute('lon'));
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const e = parseFloat(p.getElementsByTagNameNS('*', 'ele')[0]?.textContent), tm = Date.parse(p.getElementsByTagNameNS('*', 'time')[0]?.textContent || '');
    out.push([lat, lon, Number.isFinite(e) ? e : null, Number.isFinite(tm) ? tm : null]);
  }
  const trk = doc.getElementsByTagNameNS('*', 'trk')[0] || doc.documentElement;
  return { pts: out, name: [...trk.children].find((c) => c.localName === 'name')?.textContent?.trim() || name };
}

/** Douglas–Peucker on the plane (good enough at the scale of a day), keeping at most MAX points. */
function simplify(pts) {
  if (pts.length <= MAX) return pts;
  const k = Math.cos(rad(pts[0][0]));
  const xy = pts.map((p) => [p[1] * k, p[0]]);
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const seg = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy; let t = l ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l : 0; t = Math.max(0, Math.min(1, t)); const x = a[0] + t * dx - p[0], y = a[1] + t * dy - p[1]; return x * x + y * y; };
  let eps = 1e-10, out;
  for (let round = 0; round < 30; round++) {
    keep.fill(0); keep[0] = keep[pts.length - 1] = 1;
    const stack = [[0, pts.length - 1]];
    while (stack.length) {
      const [i, j] = stack.pop();
      let best = -1, bi = -1;
      for (let m = i + 1; m < j; m++) { const d = seg(xy[m], xy[i], xy[j]); if (d > best) { best = d; bi = m; } }
      if (best > eps && bi > 0) { keep[bi] = 1; stack.push([i, bi], [bi, j]); }
    }
    out = pts.filter((_, i) => keep[i]);
    if (out.length <= MAX) break;
    eps *= 4;
  }
  return out;
}

/** What a track says, computed on all its points (before it is made simpler). */
export function measure(pts) {
  let km = 0, up = 0, down = 0, moving = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = dist(pts[i - 1], pts[i]);
    km += d;
    const t0 = pts[i - 1][3], t1 = pts[i][3];
    if (t0 && t1 && t1 > t0) { const h = (t1 - t0) / 3600000; if (h < 0.5 && d / h > 1) moving += t1 - t0; } // still for long, or slower than 1 km/h: a pause
  }
  // elevation: smoothed over a few points, then only changes of at least 3 m count (the GPS jitters)
  const ele = pts.map((p) => p[2]).filter((e) => e !== null);
  if (ele.length > 2) {
    const sm = ele.map((_, i) => { const a = ele.slice(Math.max(0, i - 2), i + 3); return a.reduce((x, y) => x + y, 0) / a.length; });
    let ref = sm[0];
    for (const e of sm) { if (e - ref >= 3) { up += e - ref; ref = e; } else if (ref - e >= 3) { down += ref - e; ref = e; } }
  }
  const times = pts.map((p) => p[3]).filter(Boolean);
  const total = times.length > 1 ? times[times.length - 1] - times[0] : 0;
  return { km: Math.round(km * 100) / 100, up: Math.round(up), down: Math.round(down), min: Math.round((moving || total) / 60000) || null, start: times.length ? new Date(times[0]).toISOString() : '' };
}

/** A file → the value of a GPS track field: {n, pts: [[lat, lon, ele]], km, up, down, min, start}. */
export async function readTrack(file) {
  if (file.size > 40 * 1048576) throw Object.assign(new Error(), { code: 'gpx_big' });
  const { pts, name } = points(await file.text(), file.name.replace(/\.(gpx|kml|geojson|json)$/i, ''));
  if (pts.length < 2) throw Object.assign(new Error(), { code: 'gpx_empty' });
  const m = measure(pts);
  return { n: (name || '').slice(0, 160), pts: simplify(pts).map((p) => [Math.round(p[0] * 1e5) / 1e5, Math.round(p[1] * 1e5) / 1e5, p[2] === null ? null : Math.round(p[2])]), ...m };
}

/** The elevation along the track, for its little chart: [[km from the start, ele]…]. */
export function profile(pts) {
  const out = [];
  let km = 0;
  pts.forEach((p, i) => { if (i) km += dist(pts[i - 1], p); if (p[2] !== null && p[2] !== undefined) out.push([km, p[2]]); });
  return out;
}

/** The track as a .gpx file again (to take it to another app). */
export function toGpx(v, name = 'track') {
  const esc = (s) => String(s).replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
  const pts = (v.pts || []).map((p) => `<trkpt lat="${p[0]}" lon="${p[1]}">${p[2] !== null && p[2] !== undefined ? `<ele>${p[2]}</ele>` : ''}</trkpt>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="SavTrackers" xmlns="http://www.topografix.com/GPX/1/1">\n<trk><name>${esc(v.n || name)}</name><trkseg>\n${pts}\n</trkseg></trk>\n</gpx>\n`;
}
