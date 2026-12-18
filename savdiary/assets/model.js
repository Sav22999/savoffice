/**
 * A page of the diary, and what it may say: the mood (five steps), the emotions (in six families, and any other one written
 * by hand), the colour of the day, the parts of the body where something is felt, the energy, the sleep, the weather, the
 * places, the people and the tags. Everything here is kept inside the page, encrypted (vault.js): the server sees none of it.
 *
 * A page: { date: 'YYYY-MM-DD', time: 'HH:MM' | '', title, text, mood: 0–5 (0: not said), emotions: [id or own word],
 *   color: '#rrggbb' | '', body: [part], energy: 0–5, sleep: hours | null, sleepQ: 0–5, weather: '' | id,
 *   places: [], geo: {lat, lon, acc} | null (where the device was, only when asked), people: [], tags: [], photos: [{uid, w, h}], fav }
 */
import { getLang, t } from './i18n.js';

/** The five moods, from the worst to the best: their colour (the same on every screen), and the face drawn for each. */
export const MOODS = [
  { v: 1, k: 'mood_1', color: '#d64545' },
  { v: 2, k: 'mood_2', color: '#ec8a3c' },
  { v: 3, k: 'mood_3', color: '#e2b93b' },
  { v: 4, k: 'mood_4', color: '#86bf4f' },
  { v: 5, k: 'mood_5', color: '#2d9d6c' },
];
export const moodOf = (v) => MOODS[v - 1] || null;
export const moodColor = (v) => moodOf(Math.round(v))?.color || '';

/** The families of the emotions, each with its colour, and the emotions in each (names as nouns: no gender in Italian). */
export const FAMILIES = [
  { id: 'joy', color: '#e9a92a', list: ['joy', 'gratitude', 'pride', 'excitement', 'love', 'hope'] },
  { id: 'calm', color: '#3aa38a', list: ['calm', 'relaxation', 'contentment', 'relief'] },
  { id: 'sadness', color: '#5a82c2', list: ['sadness', 'loneliness', 'disappointment', 'nostalgia', 'guilt', 'boredom'] },
  { id: 'fear', color: '#8c6ac0', list: ['anxiety', 'worry', 'fear', 'insecurity', 'stress', 'overwhelm'] },
  { id: 'anger', color: '#d2574a', list: ['anger', 'frustration', 'irritation', 'jealousy'] },
  { id: 'surprise', color: '#d673a6', list: ['surprise', 'confusion', 'curiosity', 'wonder'] },
];
const FAMILY = new Map(FAMILIES.flatMap((f) => f.list.map((e) => [e, f])));
export const familyOf = (e) => FAMILY.get(e) || null;
export const isKnown = (e) => FAMILY.has(e);
/** The name of an emotion: from the list, or as it was written. */
export const emotionName = (e) => (FAMILY.has(e) ? t('em_' + e) : e);
export const emotionColor = (e) => FAMILY.get(e)?.color || '#8a8f98';

/** The parts of the body (the figure of art.js draws the same ones, back included). */
export const BODY = ['head', 'throat', 'shoulder_r', 'shoulder_l', 'chest', 'stomach', 'belly', 'back', 'arm_r', 'arm_l', 'hand_r', 'hand_l', 'leg_r', 'leg_l', 'foot_r', 'foot_l', 'skin'];
/** The pairs of 1.0, chosen together: a page that had one has both sides now. */
const PAIRS = { shoulders: ['shoulder_r', 'shoulder_l'], arms: ['arm_r', 'arm_l'], hands: ['hand_r', 'hand_l'], legs: ['leg_r', 'leg_l'], feet: ['foot_r', 'foot_l'] };
/**
 * The parts with a detail of their own: a hand, a foot or the head as a whole ('hand_r'), or some of its parts ('hand_r.thumb');
 * never both: a part chosen turns the whole off, and with none chosen the whole is chosen again.
 */
const HAND = ['thumb', 'index', 'middle', 'ring', 'little', 'palm', 'wrist'];
const FOOT = ['big_toe', 'toes', 'ball', 'arch', 'heel', 'ankle', 'instep'];
export const DETAIL = { head: ['forehead', 'eye_r', 'eye_l', 'ear_r', 'ear_l', 'nose', 'mouth', 'chin', 'nape'], hand_r: HAND, hand_l: HAND, foot_r: FOOT, foot_l: FOOT };
/** Parts of the head there were in 1.2.0: a temple is the forehead now, a cheek the whole head. */
const GONE = { 'head.temple_r': 'head.forehead', 'head.temple_l': 'head.forehead', 'head.cheek_r': 'head', 'head.cheek_l': 'head' };
/** The part of the figure a choice belongs to ('hand_r.thumb' → 'hand_r'). */
export const topOf = (b) => String(b).split('.')[0];
/** Whether a page marked a part of the figure, as a whole or in some of its parts. */
export const marks = (body, top) => body.some((b) => topOf(b) === top);
const lower = (s) => s.charAt(0).toLocaleLowerCase() + s.slice(1);
export const bodyName = (b) => {
  const [top, sub] = String(b).split('.');
  if (!sub) return t('body_' + top);
  return top === 'head' ? t('bd_' + sub) : `${t('body_' + top)} · ${lower(t('bd_' + sub))}`;
};
const validBody = (b) => { const [top, sub, more] = String(b).split('.'); return more === undefined && BODY.includes(top) && (sub === undefined || (DETAIL[top] || []).includes(sub)); };

/** The weather of the day, each with its icon. */
export const WEATHER = [['sun', 'sun'], ['partly', 'cloud-sun'], ['cloud', 'cloud'], ['rain', 'cloud-rain'], ['storm', 'cloud-lightning'], ['snow', 'snowflake'], ['fog', 'cloud-fog'], ['wind', 'wind'], ['hot', 'thermometer-sun'], ['cold', 'thermometer-snowflake']];
export const weatherIcon = (w) => (WEATHER.find((x) => x[0] === w) || [])[1] || '';

/** The colours offered for the colour of the day (any other one can be chosen too). */
export const COLORS = ['#e5484d', '#f76b15', '#ffc53d', '#9bd158', '#30a46c', '#12a594', '#3ea7e0', '#3e63dd', '#8e4ec6', '#d6409f', '#a07553', '#7c818b'];

/** The fields of a page that can be hidden in Settings › Diary (the text, the day and the mood always show). */
export const FIELDS = ['emotions', 'color', 'body', 'energy', 'sleep', 'weather', 'places', 'location', 'people', 'tags', 'photos'];

// ------------------------------------------------------------------ days

const pad = (n) => String(n).padStart(2, '0');
/** A day as YYYY-MM-DD, in the time of this device. */
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => dayKey();
export const parseDay = (k) => { const [y, m, d] = String(k).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1, 12); };
export const addDays = (k, n) => { const d = parseDay(k); d.setDate(d.getDate() + n); return dayKey(d); };
export const isDay = (k) => /^\d{4}-\d{2}-\d{2}$/.test(k || '') && dayKey(parseDay(k)) === k;
export const longDay = (k) => parseDay(k).toLocaleDateString(getLang(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const shortDay = (k) => parseDay(k).toLocaleDateString(getLang(), { day: 'numeric', month: 'short', year: parseDay(k).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
export const monthName = (y, m) => new Date(y, m - 1, 1, 12).toLocaleDateString(getLang(), { month: 'long', year: 'numeric' });
export const weekdayShort = (k) => parseDay(k).toLocaleDateString(getLang(), { weekday: 'short' });

// ------------------------------------------------------------------ a page, checked

const str = (v, max) => (typeof v === 'string' ? v : '').slice(0, max);
const list = (v, max = 40, len = 60) => [...new Set((Array.isArray(v) ? v : []).filter((x) => typeof x === 'string').map((x) => x.trim().slice(0, len)).filter(Boolean))].slice(0, max);
const int = (v, lo, hi) => { const n = Math.round(+v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : lo; };

/** A page as it should be (what a backup, an older version or another device sends is checked here); null when it is not one. */
export function normalise(x) {
  if (!x || typeof x !== 'object') return null;
  const date = isDay(x.date) ? x.date : null;
  if (!date) return null;
  const sl = x.sleep === null || x.sleep === undefined || x.sleep === '' ? null : Math.max(0, Math.min(24, Math.round(+x.sleep * 2) / 2));
  return {
    date, time: /^\d{2}:\d{2}$/.test(x.time || '') ? x.time : '',
    title: str(x.title, 200), text: str(x.text, 200000),
    mood: int(x.mood, 0, 5), emotions: list(x.emotions, 30, 40),
    color: /^#[0-9a-f]{6}$/i.test(x.color || '') ? x.color.toLowerCase() : '',
    body: [...new Set(list(x.body).flatMap((b) => PAIRS[b] || [GONE[b] || b]))].filter(validBody).filter((b, _, all) => b.includes('.') || !all.some((y) => y.startsWith(b + '.'))), energy: int(x.energy, 0, 5),
    sleep: Number.isFinite(sl) ? sl : null, sleepQ: int(x.sleepQ, 0, 5),
    weather: WEATHER.some((w) => w[0] === x.weather) ? x.weather : '',
    places: list(x.places), geo: geo(x.geo), people: list(x.people), tags: list(x.tags).map((s) => s.replace(/^#/, '')).filter(Boolean),
    photos: (Array.isArray(x.photos) ? x.photos : []).filter((p) => p && /^[A-Za-z0-9_-]{8,24}$/.test(p.uid || '')).slice(0, 8).map((p) => ({ uid: p.uid, w: int(p.w, 0, 20000), h: int(p.h, 0, 20000) })),
    fav: !!x.fav,
  };
}
export const blank = (date = today()) => normalise({ date });
/** A position: latitude and longitude to 5 decimals (about a metre), the accuracy in metres; anything else is none. */
function geo(g) {
  const lat = +g?.lat, lon = +g?.lon;
  if (!g || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return { lat: Math.round(lat * 1e5) / 1e5, lon: Math.round(lon * 1e5) / 1e5, acc: int(g.acc, 0, 1e6) };
}
/** A position written for people, and its place on OpenStreetMap (opened only when pressed). */
export const geoText = (g) => `${g.lat.toFixed(5)}, ${g.lon.toFixed(5)}`;
export const geoMap = (g) => `https://www.openstreetmap.org/?mlat=${g.lat}&mlon=${g.lon}#map=16/${g.lat}/${g.lon}`;
/** Whether a page says anything at all (an empty new page is never saved). */
export const said = (p) => !!(p.title.trim() || p.text.trim() || p.mood || p.emotions.length || p.color || p.body.length || p.energy || p.sleep !== null || p.sleepQ || p.weather || p.places.length || p.geo || p.people.length || p.tags.length || p.photos.length);

/** Letters without accents and in lower case, to search. */
export const fold = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const words = (s) => (String(s || '').match(/[\p{L}\p{N}’']+/gu) || []).length;
/** What a page is called in a list: its title, or its first line. */
export const headOf = (p) => p.title.trim() || p.text.trim().split('\n')[0].slice(0, 120);
/** Everything a page says, as one text to search. */
export const searchText = (p) => fold([p.title, p.text, ...p.emotions.map(emotionName), ...p.places, ...p.people, ...p.tags.map((x) => '#' + x), ...p.body.map(bodyName), p.mood ? t(moodOf(p.mood).k) : ''].join(' \n '));

/** The order of the pages: the newest day first, and in a day the latest time (or the latest written) first. */
export const byDay = (a, b) => b.page.date.localeCompare(a.page.date) || (b.page.time || '').localeCompare(a.page.time || '') || String(b.created).localeCompare(String(a.created));

/**
 * The colours chosen for the pages of one day, as a background: the whole of it with one colour, halves with two,
 * thirds with three… (pages without a colour are left out). `strength` mixes each colour with `base`; '' with none.
 */
export function dayColors(colors, strength = 100, base = 'transparent') {
  if (!colors.length) return '';
  const tint = (c) => (strength >= 100 ? c : `color-mix(in oklab, ${c} ${strength}%, ${base})`);
  if (colors.length === 1) return tint(colors[0]);
  const step = 100 / colors.length, at = (n) => +(n * step).toFixed(3) + '%';
  return `linear-gradient(90deg, ${colors.map((c, i) => `${tint(c)} ${at(i)} ${at(i + 1)}`).join(', ')})`;
}
