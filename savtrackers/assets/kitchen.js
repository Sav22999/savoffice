/**
 * The kitchen: an ingredient read from a line as people write it ("200 g farina 00", "1 ½ cups sugar", "2 uova"),
 * quantities shown nicely and scaled with the servings, the same ingredients of several recipes added up for the shopping
 * list, and the minutes a step speaks of ("cuocere per 10 minuti", "bake 1 hour"), for its timer.
 */
import { getLang } from './i18n.js';

const FRAC = { '½': 0.5, '⅓': 1 / 3, '⅔': 2 / 3, '¼': 0.25, '¾': 0.75, '⅕': 0.2, '⅛': 0.125 };
const UNITS = ['kg', 'g', 'gr', 'mg', 'l', 'lt', 'dl', 'cl', 'ml', 'cups?', 'tazz[ae]', 'tbsp', 'tsp', 'tablespoons?', 'teaspoons?', 'cucchiai(?:ni)?', 'cucchiai?no', 'cucchiaio', 'oz', 'lb', 'lbs', 'pinch', 'pizzico', 'pizzichi', 'cloves?', 'spicch(?:i|io)', 'slices?', 'fette?', 'bustin[ae]', 'packets?', 'cans?', 'lattin[ae]', 'q\\.?b\\.?', 'mazzett[oi]', 'bunch(?:es)?', 'rametti?', 'sprigs?', 'foglie?', 'leaves', 'vasett[oi]', 'bicchier[ei]', 'glass(?:es)?'];
const UNIT_RE = new RegExp(`^(${UNITS.join('|')})\\.?(?=\\s|$)\\s*`, 'i');

/** A number written as people write it: 1, 1.5, 1,5, ½, 1 ½, 1/2, 1-2 (the first). */
function readQty(s) {
  const m = s.match(/^(\d+(?:[.,]\d+)?)?\s*([½⅓⅔¼¾⅕⅛])?(?:\s*\/\s*(\d+))?(?:\s*[-–]\s*\d+(?:[.,]\d+)?)?\s*/);
  if (!m || (!m[1] && !m[2])) return [null, s];
  let q = m[1] ? parseFloat(m[1].replace(',', '.')) : 0;
  if (m[3] && m[1]) q = q / parseInt(m[3], 10);
  if (m[2]) q += FRAC[m[2]];
  // "1 1/2"
  const rest = s.slice(m[0].length), m2 = !m[3] && m[1] ? rest.match(/^(\d+)\s*\/\s*(\d+)\s*/) : null;
  if (m2) return [q + parseInt(m2[1], 10) / parseInt(m2[2], 10), rest.slice(m2[0].length)];
  return [q, rest];
}

/** "200 g di farina 00 (setacciata)" → {q: 200, u: 'g', t: 'farina 00', note: 'setacciata'} */
export function parseLine(line) {
  let s = String(line || '').trim().replace(/^[-•*·]\s*/, '');
  let note = '';
  const par = s.match(/\s*\(([^)]*)\)\s*$/);
  if (par) { note = par[1].trim(); s = s.slice(0, par.index).trim(); }
  let [q, rest] = readQty(s);
  let u = '';
  const um = rest.match(UNIT_RE);
  if (um && (q !== null || /^q\.?b/i.test(um[1]))) { u = um[1].replace(/\.$/, ''); rest = rest.slice(um[0].length); }
  rest = rest.replace(/^(di|d’|d'|of)\s+/i, '').trim();
  // "farina 00, 200 g" or "Salt to taste": the quantity at the end
  if (q === null) {
    const end = rest.match(/[,:]?\s*(\d+(?:[.,]\d+)?)\s*(kg|g|gr|ml|l|cl|dl)\.?$/i);
    if (end) { q = parseFloat(end[1].replace(',', '.')); u = end[2]; rest = rest.slice(0, end.index).trim(); }
    const qb = rest.match(/[,]?\s*(q\.?b\.?|to taste|quanto basta)$/i);
    if (qb) { u = 'q.b.'; rest = rest.slice(0, qb.index).trim(); }
  }
  return { q: q === null ? null : Math.round(q * 1000) / 1000, u, t: rest || s, note };
}

/** A quantity as it reads best: 0.5 → ½, 1.333 → 1 ⅓, 250 → 250, 1.25 → 1 ¼ (only for counts and spoons, not for grams). */
export function fmtQty(q, unit = '') {
  if (q === null || q === undefined || q === '') return '';
  const fine = /^(g|gr|mg|ml|kg|l|lt|dl|cl)$/i.test(unit);
  if (!fine && q < 20) {
    const whole = Math.floor(q), part = q - whole;
    const near = Object.entries(FRAC).find(([, v]) => Math.abs(v - part) < 0.04);
    if (part < 0.04) return String(whole);
    if (part > 0.96) return String(whole + 1);
    if (near) return (whole ? whole + ' ' : '') + near[0];
  }
  const r = q >= 100 ? Math.round(q) : q >= 10 ? Math.round(q * 2) / 2 : Math.round(q * 100) / 100;
  return r.toLocaleString(getLang() === 'it' ? 'it-IT' : 'en-GB', { maximumFractionDigits: 2 });
}

/** An ingredient as a line again, scaled by k. */
export const ingLine = (x, k = 1) => [x.q !== null && x.q !== undefined ? fmtQty(x.q * k, x.u) : '', x.u, x.t].filter(Boolean).join(' ') + (x.note ? ` (${x.note})` : '');

const BASE = { kg: ['g', 1000], g: ['g', 1], gr: ['g', 1], mg: ['g', 0.001], l: ['ml', 1000], lt: ['ml', 1000], dl: ['ml', 100], cl: ['ml', 10], ml: ['ml', 1] };
const key = (t) => t.toLowerCase().replace(/\s+/g, ' ').replace(/[.,;]+$/, '').trim();

/** The ingredients of several recipes (each [ingredients value, k]) added up: same name and same kind of unit → one line. */
export function shoppingLines(list) {
  const map = new Map();
  for (const [v, k] of list) for (const g of v?.g || []) for (const x of g.i || []) {
    const b = BASE[(x.u || '').toLowerCase()], unit = b ? b[0] : (x.u || '').toLowerCase(), id = key(x.t) + '|' + unit;
    const q = x.q === null || x.q === undefined ? null : x.q * k * (b ? b[1] : 1);
    const old = map.get(id);
    if (old) { old.q = old.q === null || q === null ? (old.q ?? q) : old.q + q; } else map.set(id, { t: x.t, u: b ? b[0] : x.u, q });
  }
  return [...map.values()].map((x) => {
    // back to kg and l when they are many
    if (x.u === 'g' && x.q >= 1000) { x.q /= 1000; x.u = 'kg'; }
    if (x.u === 'ml' && x.q >= 1000) { x.q /= 1000; x.u = 'l'; }
    return ingLine(x);
  });
}

/** The minutes a step speaks of, or null: "10 minuti", "1 ora e mezza", "1 hour 20 min", "bake for 45'" */
export function stepMinutes(text) {
  const s = String(text || '').toLowerCase();
  let m = 0, found = false;
  const h = s.match(/(\d+(?:[.,]\d+)?)\s*(?:ore|ora|hours?|hrs?|h)\b(\s*e\s*mezz[ao]|\s*and a half)?/);
  if (h) { m += parseFloat(h[1].replace(',', '.')) * 60 + (h[2] ? 30 : 0); found = true; }
  const mi = s.match(/(\d+)(?:\s*[-–]\s*(\d+))?\s*(?:minuti|minuto|min|minutes?|mins?|['’](?!\w))/);
  if (mi) { m += parseInt(mi[2] || mi[1], 10); found = true; }
  return found && m > 0 && m < 2000 ? Math.round(m) : null;
}

/** The ingredients a step names, for the cooking mode. */
export function stepIngredients(text, v) {
  const s = String(text || '').toLowerCase();
  const out = [];
  for (const g of v?.g || []) for (const x of g.i || []) {
    const words = key(x.t).split(' ').filter((w) => w.length > 3);
    if (words.length && words.some((w) => s.includes(w.replace(/[ie]$/, '')))) out.push(x);
  }
  return out;
}
