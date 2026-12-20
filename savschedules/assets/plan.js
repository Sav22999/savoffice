/** Kinds, colours, ready-made starts and the slot generator, shared by the home and the editor. */
import { addDays, LOCAL_TZ, mondayOf, todayKey, zoned, keyParts } from './time.js';

export const COLORS = { blue: '#1f56d1', violet: '#6a2cf0', green: '#0e7b58', coral: '#c4461c', amber: '#a16207', pink: '#c2307a', teal: '#0b7685', slate: '#4a5875' };
/** A colour of a schedule: one of the names above, or any other one as #rrggbb. */
export const colorOf = (c) => COLORS[c] || (/^#[0-9a-f]{6}$/.test(c || '') ? c : COLORS.blue);
/** How it is kept: the suggested ones by name. */
export const colorKey = (hex) => Object.keys(COLORS).find((k) => COLORS[k] === hex) || hex;
/** What is written over it: white, or dark on a light colour. */
const inkOver = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2); return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.2 ? '#1c1c1c' : '#fff'; }; // 0.2: where white and #1c1c1c read equally well
/** The colour on an element: --c, and --ci for the words over it. */
export const tintStyle = (c) => `--c:${colorOf(c)};--ci:${inkOver(colorOf(c))}`;
export const tint = (el, c) => { el.style.setProperty('--c', colorOf(c)); el.style.setProperty('--ci', inkOver(colorOf(c))); };
export const KINDS = { poll: { icon: 'vote' }, slots: { icon: 'ticket' }, assign: { icon: 'shuffle' } };

export const BASE = { access: 'open', hidden: false, maybe: true, maxPer: 1, minPer: 0, deadline: null, notify: true, askEmail: 'optional', note: true, tz: LOCAL_TZ, color: 'blue', duration: 60, cap: 1, expected: 0, perPerson: 1, spacing: 'none', spacingHard: false, minGap: 1 };

/** An instant as the server writes it ("2026-12-08T09:00:00Z", no milliseconds): the editor finds its new options by it. */
const isoZ = (ms) => new Date(ms).toISOString().replace('.000Z', 'Z');

/** Slots in a range of days: every `len` minutes (plus `gap`) from `start` to `end`, on the chosen weekdays (0 = Monday). */
export function genSlots({ from, to, weekdays, start, end, len, gap = 0, cap = 1, label = '', tz }) {
  const out = [];
  if (!from || !to || len < 5) return out;
  for (let k = from, guard = 0; k <= to && guard < 400; k = addDays(k, 1), guard++) {
    const [y, m, d] = keyParts(k);
    const wd = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
    if (weekdays && !weekdays.includes(wd)) continue;
    for (let a = start; a + len <= end; a += len + gap) {
      out.push({ start: isoZ(zoned(y, m, d, Math.floor(a / 60), a % 60, tz)), end: isoZ(zoned(y, m, d, Math.floor((a + len) / 60), (a + len) % 60, tz)), label, cap });
      if (out.length >= 400) return out;
    }
  }
  return out;
}

/** Ready-made starts: a kind, some rules and options around the coming days (all of it can be changed). */
export const PRESETS = {
  meeting: { kind: 'poll', icon: 'users', build(tz) { const mon = addDays(mondayOf(todayKey(tz)), 7); return { settings: { maybe: true, duration: 60 }, options: [0, 1, 2].flatMap((i) => [genSlots({ from: addDays(mon, i), to: addDays(mon, i), start: 600, end: 660, len: 60, tz }), genSlots({ from: addDays(mon, i), to: addDays(mon, i), start: 900, end: 960, len: 60, tz })]).flat() }; } },
  dinner: { kind: 'poll', icon: 'party-popper', build(tz) { const mon = addDays(mondayOf(todayKey(tz)), 7); return { settings: { maybe: true }, options: [4, 5, 11, 12].map((i) => ({ day: addDays(mon, i) })) }; } },
  office: { kind: 'slots', icon: 'clock', build(tz) { const mon = addDays(mondayOf(todayKey(tz)), 7); return { settings: { maxPer: 1, duration: 15 }, options: genSlots({ from: mon, to: addDays(mon, 4), weekdays: [1, 3], start: 840, end: 960, len: 15, tz }) }; } },
  interviews: { kind: 'slots', icon: 'message-square-text', build(tz) { const mon = addDays(mondayOf(todayKey(tz)), 7); return { settings: { maxPer: 1, askEmail: 'required', duration: 10 }, options: genSlots({ from: addDays(mon, 2), to: addDays(mon, 2), start: 900, end: 1080, len: 10, gap: 0, tz }) }; } },
  shifts: { kind: 'slots', icon: 'hand', build(tz) { const mon = addDays(mondayOf(todayKey(tz)), 7); return { settings: { maxPer: 0, duration: 240 }, options: genSlots({ from: addDays(mon, 5), to: addDays(mon, 6), start: 540, end: 1020, len: 240, cap: 3, tz }) }; } },
  // one day each for twelve people: twelve working days from next Monday, then each one gets a day of their own
  rota: { kind: 'assign', icon: 'user-round-check', build(tz) { const mon = addDays(mondayOf(todayKey(tz)), 7), days = []; for (let k = mon; days.length < 12; k = addDays(k, 1)) { const [y, m, d] = keyParts(k); if ((new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7 < 5) days.push({ day: k }); } return { settings: { expected: 12, maybe: true }, options: days }; } },
  visits: { kind: 'slots', icon: 'door-open', build(tz) { const mon = addDays(mondayOf(todayKey(tz)), 7); return { settings: { maxPer: 1, duration: 60 }, options: genSlots({ from: addDays(mon, 5), to: addDays(mon, 5), start: 600, end: 1080, len: 60, gap: 0, cap: 10, tz }) }; } },
};
