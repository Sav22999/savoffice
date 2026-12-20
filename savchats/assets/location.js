/**
 * The position: sent only when the person chooses it (+ › Position), taken from the device at that moment (the browser asks
 * for the permission the first time) and encrypted as every message: {lat, lon, acc (metres), name}. It is the position of
 * that moment, once: nothing follows where the person goes afterwards.
 * Shown on a small map drawn here without any service on the internet: the countries of Natural Earth and the large towns of
 * GeoNames, the files SavTrackers and SavPhotos use (../assets/savoffice/geo/), with the nearest large town. OpenStreetMap
 * opens only when «Open the map» is pressed.
 */
import { btn, copyText, dialog, fail, h, icon, put } from './ui.js';
import { getLang, t } from './i18n.js';
import { sendMsg } from './sync.js';
import { pref } from './data.js';

const BASE = '../assets/savoffice/geo/';
const SVGNS = 'http://www.w3.org/2000/svg';
const MAXLAT = 85.05112878;
let world = null, towns = null;
// the countries with their box (x0, y0, x1, y1), worked out once: a map draws only the ones it shows
const loadWorld = () => (world ??= fetch(BASE + 'world-50m.json').then((r) => (r.ok ? r.json() : Promise.reject(new Error('map')))).then((wd) => wd.countries.map(([name, d]) => {
  const n = d.match(/-?\d+(?:\.\d+)?/g)?.map(Number) || [];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i + 1 < n.length; i += 2) { x0 = Math.min(x0, n[i]); x1 = Math.max(x1, n[i]); y0 = Math.min(y0, n[i + 1]); y1 = Math.max(y1, n[i + 1]); }
  return { name, d, box: [x0, y0, x1, y1] };
})).catch((e) => { world = null; throw e; }));
const loadTowns = () => (towns ??= fetch(BASE + 'cities.json').then((r) => (r.ok ? r.json() : { cities: [] })).then((x) => x.cities || []).catch(() => []));

/** degrees -> units of the map (0..1000, Web Mercator) */
function merc(lat, lon) {
  const la = (Math.max(-MAXLAT, Math.min(MAXLAT, lat)) * Math.PI) / 180;
  return [((lon + 180) / 360) * 1000, ((1 - Math.log(Math.tan(la) + 1 / Math.cos(la)) / Math.PI) / 2) * 1000];
}
const unmerc = (x, y) => [(Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / 1000))) * 180) / Math.PI, (x / 1000) * 360 - 180];
/** kilometres between two points */
function km(a, b) {
  const r = Math.PI / 180, dl = (b.lat - a.lat) * r, dn = (b.lon - a.lon) * r;
  const s = Math.sin(dl / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dn / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(s)));
}
// the names in Italian of the large towns that have one (as in SavTrackers)
const IT_TOWNS = { Rome: 'Roma', Milan: 'Milano', Naples: 'Napoli', Turin: 'Torino', Florence: 'Firenze', Genoa: 'Genova', Padua: 'Padova', Syracuse: 'Siracusa', London: 'Londra', Paris: 'Parigi', Munich: 'Monaco di Baviera',
  Lisbon: 'Lisbona', Athens: 'Atene', Moscow: 'Mosca', Warsaw: 'Varsavia', Prague: 'Praga', Berlin: 'Berlino', Hamburg: 'Amburgo', 'Frankfurt am Main': 'Francoforte', Barcelona: 'Barcellona', Zaragoza: 'Saragozza',
  Marseille: 'Marsiglia', Lyon: 'Lione', Nice: 'Nizza', Geneva: 'Ginevra', Basel: 'Basilea', Antwerp: 'Anversa', 'The Hague': 'L’Aia', Copenhagen: 'Copenaghen', Stockholm: 'Stoccolma', Edinburgh: 'Edimburgo', Dublin: 'Dublino',
  Kraków: 'Cracovia', Bucharest: 'Bucarest', Belgrade: 'Belgrado', Cairo: 'Il Cairo', Jerusalem: 'Gerusalemme', Beijing: 'Pechino', 'New Delhi': 'Nuova Delhi', 'Mexico City': 'Città del Messico', 'Saint Petersburg': 'San Pietroburgo',
  Strasbourg: 'Strasburgo', Toulouse: 'Tolosa', Dresden: 'Dresda', Nuremberg: 'Norimberga', Stuttgart: 'Stoccarda', Leipzig: 'Lipsia', Aachen: 'Aquisgrana', Kyiv: 'Kiev', Algiers: 'Algeri', Tunis: 'Tunisi', Damascus: 'Damasco',
  Tehran: 'Teheran', 'Cape Town': 'Città del Capo', 'São Paulo': 'San Paolo', Philadelphia: 'Filadelfia', Havana: 'L’Avana', Bern: 'Berna', Lausanne: 'Losanna', Ljubljana: 'Lubiana', Zagreb: 'Zagabria', Split: 'Spalato',
  Rijeka: 'Fiume', Seoul: 'Seul', Porto: 'Oporto', Lille: 'Lilla', Mainz: 'Magonza', Trier: 'Treviri', Salzburg: 'Salisburgo', Tangier: 'Tangeri', Antalya: 'Adalia', Odesa: 'Odessa', Lviv: 'Leopoli', Gdańsk: 'Danzica',
  Wrocław: 'Breslavia', Bogotá: 'Bogotà', Köln: 'Colonia', Sevilla: 'Siviglia', Zürich: 'Zurigo', Thessaloníki: 'Salonicco', İzmir: 'Smirne', Gent: 'Gand', Makkah: 'La Mecca' };
/** The name of a town of the map in the language of the app. */
const townName = (n) => (getLang() === 'it' && IT_TOWNS[n]) || n;

export const coords = (l) => `${l.lat.toFixed(5)}, ${l.lon.toFixed(5)}`;
export const osmLink = (l) => `https://www.openstreetmap.org/?mlat=${l.lat}&mlon=${l.lon}#map=16/${l.lat}/${l.lon}`;
/** This device: iPhone, iPad and Mac open Apple Maps from maps.apple.com; Android opens the app chosen there from geo:. */
const apple = () => /iPhone|iPad|iPod|Macintosh|Mac OS X/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const android = () => /Android/i.test(navigator.userAgent);
const where = (l) => encodeURIComponent(l.name || `${l.lat},${l.lon}`);
const LINKS = {
  osm: osmLink,
  google: (l) => `https://www.google.com/maps/search/?api=1&query=${l.lat},${l.lon}`,
  apple: (l) => `https://maps.apple.com/?ll=${l.lat},${l.lon}&q=${where(l)}`,
  geo: (l) => `geo:${l.lat},${l.lon}?q=${l.lat},${l.lon}(${where(l)})`,
};
/**
 * Where «Open the map» goes (Settings › Messages › Maps): OpenStreetMap, Google Maps, Apple Maps, or the maps of this
 * device (Apple Maps on Apple devices, the app chosen on Android, Google Maps in the browser elsewhere).
 */
export function mapLink(l) {
  const k = pref('maps') || 'osm';
  if (k === 'device') return (apple() ? LINKS.apple : android() ? LINKS.geo : LINKS.google)(l);
  return (LINKS[k] || osmLink)(l);
}
const mapAttrs = (l) => { const href = mapLink(l); return /^geo:/.test(href) ? { href } : { href, target: '_blank', rel: 'noopener noreferrer' }; };
const MAP_NAME = { osm: 'OpenStreetMap', google: 'Google Maps', apple: 'Apple Maps' };
const mapTitle = () => { const k = pref('maps') || 'osm'; return k === 'device' ? t('loc_open_dev') : t('loc_open_t', { app: MAP_NAME[k] || 'OpenStreetMap' }); };
/** The words of a position: its name, or «Position». */
export const locName = (l) => l?.name || t('loc_shared');

/** The nearest large town (≥ 100 000 people) and how far, within 300 km. */
async function nearTown(l) {
  const list = await loadTowns();
  let best = null, bd = Infinity;
  for (const c of list) { const [lat, lon] = unmerc(c[1], c[2]); const d = km(l, { lat, lon }); if (d < bd) { bd = d; best = c[0]; } }
  return best && bd < 300 ? { town: townName(best), km: bd } : null;
}
const nearText = (n) => (n.km < 2 ? t('loc_in', { town: n.town }) : t('loc_near', { km: Math.round(n.km).toLocaleString(getLang() === 'it' ? 'it-IT' : 'en-GB'), town: n.town }));

const svg = (tag, attrs = {}) => { const n = document.createElementNS(SVGNS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); return n; };
// Settings › Messages › More detailed maps (off unless turned on): the pictures of the map of OpenStreetMap (ODbL) around
// the point, as in SavPhotos; then the browser asks the servers of OpenStreetMap for them (they see that area)
const OSM_TILES = 'https://tile.openstreetmap.org/';
function osmMap(l) {
  const z = 15, n = 2 ** z, [mx, my] = merc(l.lat, l.lon), px = (mx / 1000) * 256 * n, py = (my / 1000) * 256 * n;
  const tx = Math.floor(px / 256), ty = Math.floor(py / 256), layer = h('div.ltiles', { 'aria-hidden': 'true' });
  for (let dx = -2; dx <= 2; dx++) for (let dy = -1; dy <= 1; dy++) {
    const y = ty + dy;
    if (y < 0 || y >= n) continue;
    const img = h('img', { src: `${OSM_TILES}${z}/${(((tx + dx) % n) + n) % n}/${y}.png`, alt: '', draggable: 'false', decoding: 'async', referrerpolicy: 'strict-origin', // OpenStreetMap refuses tiles asked without the site they are for (its policy): only the origin goes, never the page
      style: `left:calc(50% + ${Math.round((tx + dx) * 256 - px)}px);top:calc(50% + ${Math.round(y * 256 - py)}px)` });
    img.addEventListener('error', () => { img.style.visibility = 'hidden'; });
    layer.append(img);
  }
  layer.append(h('small.lcredit', '© OpenStreetMap'));
  return layer;
}
/** A small map around the point (about 200 km wide), the point in the middle (a pin drawn over it, in the page). */
function miniMap(l) {
  if (pref('osmMaps')) return osmMap(l);
  const [x, y] = merc(l.lat, l.lon), W = 5, H = 2.6;
  const box = [x - W / 2, y - H / 2, x + W / 2, y + H / 2];
  const s = svg('svg', { viewBox: `${box[0]} ${box[1]} ${W} ${H}`, class: 'lmap', preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': 'true' });
  s.append(svg('rect', { x: box[0], y: box[1], width: W, height: H, class: 'lsea' }));
  const over = (b) => b[0] < box[2] && b[2] > box[0] && b[1] < box[3] && b[3] > box[1];
  loadWorld().then((list) => {
    const g = svg('g', { class: 'lland' });
    for (const c of list) if (over(c.box)) g.append(svg('path', { d: c.d }));
    s.insertBefore(g, s.children[1] || null);
  }).catch(() => {});
  loadTowns().then((list) => {
    const g = svg('g', { class: 'ltowns' });
    for (const c of list) {
      if (c[1] < box[0] || c[1] > box[2] || c[2] < box[1] || c[2] > box[3]) continue;
      g.append(svg('circle', { cx: c[1], cy: c[2], r: W / 140 }));
      const tx = svg('text', { x: c[1] + W / 90, y: c[2] + W / 200, 'font-size': W / 26 });
      tx.textContent = townName(c[0]);
      g.append(tx);
      if (g.childElementCount > 24) break;
    }
    s.append(g);
  });
  return s;
}
const mapBox = (l, link) => h(link ? 'a.lmapbox' : 'div.lmapbox', link ? { ...mapAttrs(l), title: mapTitle() } : {}, miniMap(l), icon('map-pin', { class: 'lpin' }));

/** A position in its bubble: the small map, its name, the nearest town, the coordinates, Open the map and Copy. */
export function locView(m) {
  const l = m.loc, near = h('small.lnear');
  nearTown(l).then((n) => { if (n) near.textContent = nearText(n); }).catch(() => {});
  return h('div.bloc',
    mapBox(l, true),
    h('div.linfo', h('b', icon('map-pin'), ' ', locName(l)), near, h('small.lcoord', coords(l) + (l.acc ? ' · ± ' + t('loc_m', { m: l.acc }) : ''))),
    h('div.lacts',
      h('a.lact', { ...mapAttrs(l), title: mapTitle() }, icon('external-link'), t('loc_open')),
      h('button.lact', { type: 'button', onclick: () => copyText(coords(l), t('loc_copied')) }, icon('copy'), t('loc_copy'))));
}

/** The window of Position: the device asked where it is, the place shown, a name if one wants, Send. */
export function locDialog(c) {
  let here = null;
  const box = h('div.lnew', { 'aria-live': 'polite' });
  const name = h('sav-input', { label: t('loc_name'), size: 'sm', maxlength: 80, placeholder: t('loc_name_ph') });
  const again = () => btn(t('loc_again'), { icon: 'locate-fixed', size: 'sm', appearance: 'outline', variant: 'neutral', onclick: take });
  function take() {
    here = null;
    if (!navigator.geolocation) { put(box, h('p.lerr', icon('triangle-alert'), t('loc_none'))); return; }
    put(box, h('div.lwait', h('sav-spinner'), t('loc_wait')));
    navigator.geolocation.getCurrentPosition((p) => {
      here = { lat: Math.round(p.coords.latitude * 1e5) / 1e5, lon: Math.round(p.coords.longitude * 1e5) / 1e5, acc: Math.round(p.coords.accuracy || 0) };
      const near = h('small.lnear');
      nearTown(here).then((n) => { if (n) near.textContent = nearText(n); }).catch(() => {});
      put(box, mapBox(here, false), h('div.lhere', h('div.linfo', near, h('small.lcoord', coords(here) + (here.acc ? ' · ± ' + t('loc_m', { m: here.acc }) : ''))), again()));
    }, (e) => {
      put(box, h('p.lerr', icon('triangle-alert'), t(e.code === 1 ? 'loc_denied' : 'loc_fail')), again());
    }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 30000 });
  }
  take();
  dialog({ title: t('loc_title'), width: '28rem', cls: 'locdlg', body: [box, name, h('p.lnote', t('loc_note'))], actions: [
    { label: t('cancel') },
    { label: t('send'), icon: 'send-horizontal', primary: true, run: () => {
      if (!here) throw Object.assign(new Error('loc_not_yet'), { code: 'loc_not_yet' });
      sendMsg(c, { t: 'loc', loc: { ...here, name: String(name.value || '').trim().slice(0, 80) || undefined } }).catch(fail);
    } }] });
}
