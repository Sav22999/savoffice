/**
 * SavConverter — calendars, read and written in the browser as SavCalendar reads and writes them: iCalendar (.ics, from
 * Google, Outlook, Apple, Thunderbird…), the calendar of SavCalendar (.savcal) and spreadsheets (.csv).
 *
 *   SAVCAL: the type of a .savcal (application/vnd.savcalendar.calendar+zip)
 *   readCalendar(file, fmt, opt) → {name, color, descr, tz, events}   fmt: ics | savcal | csv
 *       the model of calendar.json of .savcal (a .savcal read and written again loses nothing). opt.tz: the zone of the
 *       times that do not say one (floating times of an .ics, the dates of a .csv); else the zone of the browser
 *   writeCalendar(cal, fmt, opt) → Blob   fmt: ics | savcal | csv (text/calendar, text/csv, the type of .savcal)
 *       opt.tz: the zone of the dates of a .csv (else the zone of the calendar, else the browser's)
 *   Errors (err.code): bad_file (a file that cannot be read), no_events (read, but not one event in it), file_big (over
 *   20 MB), no_route (a format this module does not know).
 *
 * An event: {uid, title, descr, place, url, allDay, start, end, tz, rrule, exdates, recurId, status, busy, color}. Times
 * in UTC as ISO (2026-03-01T09:00:00Z); whole days as dates (2026-03-01; the end is the day after the last one). rrule:
 * the repetition as SavCalendar keeps it (only the parts it shows); exdates: the occurrences taken away (dates or ISO);
 * recurId: for a changed occurrence, the time of the one it replaces (null for the others); status: confirmed | tentative
 * | cancelled; busy: true unless the event leaves one free; color: #rrggbb or null.
 *
 * .ics is read as savcalendar/lib/ics.php reads it (IANA zones, the names of Windows through its table, the offsets of the
 * VTIMEZONE of the file; alarms and guests left out) and written as its feed is written (a VTIMEZONE for each zone of the
 * events, lines folded at 75 bytes, CRLF). .csv is written with the columns of the export of SavCalendar; read, it may
 * also come from Google Calendar or Outlook (quoted cells, a BOM, «;» or tabs between the cells).
 */
import { zip, unzip, text } from '../../../savdocuments/assets/zip.js';

export const SAVCAL = 'application/vnd.savcalendar.calendar+zip';
const MIME = { ics: 'text/calendar', csv: 'text/csv', savcal: SAVCAL };
const MAX_BYTES = 20e6, MAX_EVENTS = 20000, DAY = 864e5;
const err = (code) => Object.assign(new Error(code), { code });
const enc = new TextEncoder();

// ------------------------------------------------------------------ text and times

const CTRL = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g;
/** trim() as PHP does it: only spaces, tabs, line breaks, NUL and vertical tabs. */
const trim = (s) => s.replace(/^[ \t\n\r\0\x0B]+|[ \t\n\r\0\x0B]+$/g, '');
/** The first n characters (counted as mb_substr counts them). */
const cut = (s, n) => (s.length <= n ? s : Array.from(s).slice(0, n).join(''));
const str = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');
/** One line of text: without control characters, trimmed, cut (s() of the server). */
const line = (v, max) => cut(trim(str(v).replace(CTRL, '')), max);
/** A longer text with its line breaks (multiline() of the server). */
const multi = (v, max) => cut(trim(str(v).replace(/\r\n?/g, '\n').replace(CTRL, '')), max);
const two = (n) => String(n).padStart(2, '0');
/** A time in UTC in milliseconds (years under 100 too, which Date.UTC would move to the 1900s); days and hours roll over. */
function utc(y, mo, d, h = 0, mi = 0, s = 0) {
  const t = new Date(0);
  t.setUTCFullYear(y, mo - 1, d);
  t.setUTCHours(h, mi, s, 0);
  return t.getTime();
}
const daysIn = (y, m) => new Date(utc(y, m + 1, 0)).getUTCDate();
const validDate = (y, m, d) => y >= 1 && m >= 1 && m <= 12 && d >= 1 && d <= daysIn(y, m);
/** Whether a time is between the years 1 and 9999 (ISO writes those with four digits). */
const inRange = (t) => Number.isFinite(t) && t >= -62135596800000 && t < 253402300800000;
const isoZ = (t) => new Date(t).toISOString().slice(0, 19) + 'Z';
const ymd = (t) => new Date(t).toISOString().slice(0, 10);
const hex = (v) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : null);
const isDay = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && validDate(+v.slice(0, 4), +v.slice(5, 7), +v.slice(8, 10));

const names = new Map(), clocks = new Map(), years = new Map();
const CLOCK = { hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' };
/** The name of a zone this browser knows (IANA names, not offsets), as the file writes it; '' when it is unknown. */
function zoneName(tz) {
  if (typeof tz !== 'string' || tz.length > 64 || !/^[A-Za-z][A-Za-z0-9_+\-]*(?:\/[A-Za-z0-9_+\-]+)*$/.test(tz)) return '';
  if (!names.has(tz)) {
    let n = '';
    // the name as written (Asia/Kolkata stays so: Intl may answer Asia/Calcutta), only its capitals put right
    try {
      const r = new Intl.DateTimeFormat('en-US', { timeZone: tz }).resolvedOptions().timeZone;
      n = r.toLowerCase() === tz.toLowerCase() ? r : tz;
    } catch { /* unknown */ }
    names.set(tz, n);
  }
  return names.get(tz);
}
const here = () => zoneName(Intl.DateTimeFormat().resolvedOptions().timeZone) || 'UTC';

/** The offset of a zone from UTC at an instant, in seconds, as Intl tells it (slow: the tables below keep what it says). */
function asked(t, tz) {
  let f = clocks.get(tz);
  if (!f) clocks.set(tz, (f = new Intl.DateTimeFormat('en-US', { ...CLOCK, timeZone: tz })));
  const p = {};
  for (const x of f.formatToParts(t)) p[x.type] = +x.value;
  return Math.round((utc(p.year, p.month, p.day, p.hour % 24, p.minute, p.second) - Math.floor(t / 1000) * 1000) / 1000);
}
/** The offsets of a zone in a year: [[from, offset], …], the first from 1 January; the changes looked for week by week, then to the second. */
function yearOf(tz, y) {
  const key = tz + ' ' + y;
  if (!years.has(key)) {
    const from = utc(y, 1, 1), to = utc(y + 1, 1, 1), list = [[from, asked(from, tz)]];
    for (let t = from, o = list[0][1]; t < to;) {
      const n = Math.min(t + 7 * DAY, to);
      if (asked(n, tz) === o) { t = n; continue; }
      let a = t, b = n;
      while (b - a > 1000) { const m = Math.floor((a + b) / 2000) * 1000; if (asked(m, tz) === o) a = m; else b = m; }
      o = asked(b, tz);
      if (b < to) list.push([b, o]);
      t = b;
    }
    years.set(key, list);
  }
  return years.get(key);
}
/** The offset of a zone from UTC at an instant, in seconds. */
function offset(t, tz) {
  if (tz === 'UTC') return 0;
  const list = yearOf(tz, new Date(t).getUTCFullYear());
  let o = list[0][1];
  for (const [from, off] of list) { if (from > t) break; o = off; }
  return o;
}
/** The changes of offset of a zone in (from, to): [{ts, offset}]. */
function changes(tz, from, to) {
  const out = [];
  let o = offset(from, tz);
  for (let y = new Date(from).getUTCFullYear(); y <= new Date(to).getUTCFullYear(); y++) {
    for (const [ts, off] of tz === 'UTC' ? [] : yearOf(tz, y)) {
      if (ts <= from || ts >= to || off === o) continue;
      out.push({ ts, offset: off });
      o = off;
    }
  }
  return out;
}
/** When the offset in force at t began (null when it did not change in the two years before). */
function since(t, tz) {
  const c = changes(tz, t - 731 * DAY, t + 1);
  return c.length ? c[c.length - 1].ts : null;
}
/** The clock of a zone at an instant: [year, month, day, hour, minute, second]. */
function clock(t, tz) {
  const d = new Date(t + offset(t, tz) * 1000);
  return [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()];
}
/**
 * A clock time of a zone (w: that clock read as UTC, in ms) as an instant, the way PHP reads it: a time in the hour that
 * spring skips moves on by the gap, a time of autumn that comes twice takes the offset PHP takes.
 */
function zoned(w, tz) {
  const cur = offset(w, tz), aft = offset(w - cur * 1000, tz);
  if (cur === aft) return w - cur * 1000;
  const tt = since(w - cur * 1000, tz), x = w - aft * 1000;
  return w - (tt !== null && x >= tt + (cur - aft) * 1000 && x < tt ? cur : aft) * 1000;
}
/** An instant as 20260301T090000 on the clock of a zone ('' = UTC). */
function stamp(t, tz) {
  const c = clock(t, tz || 'UTC');
  return String(c[0]).padStart(4, '0') + two(c[1]) + two(c[2]) + 'T' + two(c[3]) + two(c[4]) + two(c[5]);
}

/** MD5 in hex: the UID the server gives an event without one ('x-' + md5), so both make the same. */
function md5(s) {
  const b = enc.encode(s), n = ((b.length + 8) >> 6) + 1, w = new Uint32Array(n * 16);
  for (let i = 0; i < b.length; i++) w[i >> 2] |= b[i] << ((i % 4) * 8);
  w[b.length >> 2] |= 0x80 << ((b.length % 4) * 8);
  w[n * 16 - 2] = b.length * 8;
  const S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21], K = [];
  for (let i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) | 0;
  const h = [0x67452301, 0xefcdab89 | 0, 0x98badcfe | 0, 0x10325476];
  for (let o = 0; o < w.length; o += 16) {
    let [A, B, C, D] = h;
    for (let i = 0; i < 64; i++) {
      const r = i >> 4, f = r === 0 ? (B & C) | (~B & D) : r === 1 ? (D & B) | (~D & C) : r === 2 ? B ^ C ^ D : C ^ (B | ~D);
      const g = r === 0 ? i : r === 1 ? (5 * i + 1) % 16 : r === 2 ? (3 * i + 5) % 16 : (7 * i) % 16;
      const x = (A + f + K[i] + w[o + g]) | 0, k = S[r * 4 + (i % 4)];
      [A, D, C] = [D, C, B];
      B = (B + ((x << k) | (x >>> (32 - k)))) | 0;
    }
    h[0] = (h[0] + A) | 0; h[1] = (h[1] + B) | 0; h[2] = (h[2] + C) | 0; h[3] = (h[3] + D) | 0;
  }
  return h.map((v) => [0, 8, 16, 24].map((k) => ((v >>> k) & 255).toString(16).padStart(2, '0')).join('')).join('');
}
/** A UID for an event that came without one: the same for the same event, numbered when two are alike. */
function uidFor(e, seen) {
  const base = 'x-' + md5([e.start, e.end, e.title, e.place].join('\n')), n = (seen.get(base) || 0) + 1;
  seen.set(base, n);
  return n > 1 ? base + '-' + n : base;
}

// ------------------------------------------------------------------ the model

/** Only the parts of an RRULE SavCalendar understands, in a fixed order; '' when it is not a repetition it can show. */
function cleanRrule(r) {
  const p = Object.create(null);
  for (const x of trim(str(r).replace(/^RRULE:/i, '')).toUpperCase().split(';')) {
    const i = x.indexOf('=');
    p[i < 0 ? x : x.slice(0, i)] = i < 0 ? '' : x.slice(i + 1);
  }
  if (!['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'].includes(p.FREQ)) return '';
  const out = ['FREQ=' + p.FREQ], has = (k, re) => p[k] !== undefined && re.test(p[k]);
  if (has('INTERVAL', /^\d{1,3}$/) && +p.INTERVAL > 1) out.push('INTERVAL=' + +p.INTERVAL);
  if (has('COUNT', /^\d{1,4}$/) && +p.COUNT > 0) out.push('COUNT=' + +p.COUNT);
  else if (has('UNTIL', /^\d{8}(T\d{6}Z?)?$/)) out.push('UNTIL=' + p.UNTIL);
  // the same lists the server takes, written so that a long wrong one cannot keep the page busy
  if (has('BYDAY', /^(?:[+-]?\d{0,2}(?:MO|TU|WE|TH|FR|SA|SU),?)+$/)) out.push('BYDAY=' + p.BYDAY.replace(/,+$/, ''));
  if (has('BYMONTHDAY', /^-?\d+(?:-\d+|,-?\d+)*,?$/)) out.push('BYMONTHDAY=' + p.BYMONTHDAY.replace(/,+$/, ''));
  if (has('BYMONTH', /^\d+(?:,\d+)*,?$/)) out.push('BYMONTH=' + p.BYMONTH.replace(/,+$/, ''));
  if (has('BYSETPOS', /^-?\d{1,3}$/)) out.push('BYSETPOS=' + p.BYSETPOS);
  if (has('WKST', /^(MO|TU|WE|TH|FR|SA|SU)$/)) out.push('WKST=' + p.WKST);
  return out.join(';');
}

/** An ISO time (with Z, an offset, or none = UTC) in ms, to the second; null when it is not one. */
function utcTime(v) {
  const m = typeof v === 'string' && /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2})(:\d{2}(?:\.\d+)?)?)?\s*(Z|[+-]\d{2}:?\d{2})?$/i.exec(v.trim());
  if (!m) return null;
  const zone = !m[4] || /^z$/i.test(m[4]) ? 'Z' : m[4].length === 5 ? m[4].slice(0, 3) + ':' + m[4].slice(3) : m[4];
  const t = Date.parse(m[1] + 'T' + (m[2] || '00:00') + (m[3] || ':00') + zone);
  return inRange(t) ? Math.floor(t / 1000) * 1000 : null;
}

/** One event as SavCalendar takes it from a .savcal (clean_event of the server), or null when its times are not valid. */
function tidyEvent(x, defTz, seen) {
  if (!x || typeof x !== 'object') return null;
  const all = !!x.allDay, tz = zoneName(x.tz) || defTz;
  let start, end;
  if (all) {
    if (!isDay(x.start)) return null;
    start = x.start;
    end = isDay(x.end) && x.end > start ? x.end : ymd(Date.parse(start) + DAY);
  } else {
    const a = utcTime(x.start), z = utcTime(x.end);
    if (a === null) return null;
    start = isoZ(a);
    end = isoZ(z === null || z < a ? a : z);
  }
  const ex = [];
  for (const v of Array.isArray(x.exdates) ? x.exdates : []) {
    if (isDay(v)) ex.push(v);
    else if (utcTime(v) !== null) ex.push(isoZ(utcTime(v)));
    if (ex.length >= 500) break;
  }
  let rid = null;
  if (typeof x.recurId === 'string' && x.recurId) rid = isDay(x.recurId) ? Date.parse(x.recurId) : utcTime(x.recurId);
  const url = line(x.url, 500), status = x.status === 'tentative' || x.status === 'cancelled' ? x.status : 'confirmed';
  const e = {
    uid: line(x.uid, 255), title: line(x.title, 255), descr: multi(x.descr, 8000), place: line(x.place, 255), url: /^https?:\/\//i.test(url) ? url : '',
    allDay: all, start, end, tz, rrule: cleanRrule(x.rrule), exdates: [...new Set(ex)], recurId: rid === null ? null : all ? ymd(rid) : isoZ(rid),
    status, busy: !('busy' in x) || (!!x.busy && x.busy !== '0'), color: hex(x.color),
  };
  if (!e.uid) e.uid = uidFor(e, seen);
  return e;
}

/** A calendar of the model made safe: what a .savcal holds (and what the writers expect). */
function tidy(c, defTz) {
  const tz = zoneName(c.tz) || defTz, seen = new Map(), events = [];
  for (const x of c.events) {
    const e = tidyEvent(x, tz, seen);
    if (e) events.push(e);
    if (events.length >= MAX_EVENTS) break;
  }
  return { name: line(c.name, 120), color: hex(c.color), descr: line(c.descr, 500), tz, events };
}

// ------------------------------------------------------------------ iCalendar: reading (savcalendar/lib/ics.php)

/** The names of Windows used by Outlook and Exchange → IANA (the table of the server). */
const WINDOWS = {
  'W. Europe Standard Time': 'Europe/Berlin', 'Romance Standard Time': 'Europe/Paris', 'Central Europe Standard Time': 'Europe/Budapest',
  'Central European Standard Time': 'Europe/Warsaw', 'GMT Standard Time': 'Europe/London', 'Greenwich Standard Time': 'Atlantic/Reykjavik',
  'E. Europe Standard Time': 'Europe/Chisinau', 'FLE Standard Time': 'Europe/Kiev', 'GTB Standard Time': 'Europe/Bucharest',
  'Russian Standard Time': 'Europe/Moscow', 'Turkey Standard Time': 'Europe/Istanbul', 'Israel Standard Time': 'Asia/Jerusalem',
  'Eastern Standard Time': 'America/New_York', 'Central Standard Time': 'America/Chicago', 'Mountain Standard Time': 'America/Denver',
  'US Mountain Standard Time': 'America/Phoenix', 'Pacific Standard Time': 'America/Los_Angeles', 'Alaskan Standard Time': 'America/Anchorage',
  'Hawaiian Standard Time': 'Pacific/Honolulu', 'Atlantic Standard Time': 'America/Halifax', 'Canada Central Standard Time': 'America/Regina',
  'SA Pacific Standard Time': 'America/Bogota', 'E. South America Standard Time': 'America/Sao_Paulo', 'Argentina Standard Time': 'America/Buenos_Aires',
  'Mexico Standard Time': 'America/Mexico_City', 'Central America Standard Time': 'America/Guatemala',
  'India Standard Time': 'Asia/Kolkata', 'China Standard Time': 'Asia/Shanghai', 'Tokyo Standard Time': 'Asia/Tokyo', 'Korea Standard Time': 'Asia/Seoul',
  'Singapore Standard Time': 'Asia/Singapore', 'Arabian Standard Time': 'Asia/Dubai', 'Arab Standard Time': 'Asia/Riyadh', 'SE Asia Standard Time': 'Asia/Bangkok',
  'AUS Eastern Standard Time': 'Australia/Sydney', 'E. Australia Standard Time': 'Australia/Brisbane', 'Cen. Australia Standard Time': 'Australia/Adelaide',
  'W. Australia Standard Time': 'Australia/Perth', 'New Zealand Standard Time': 'Pacific/Auckland', 'South Africa Standard Time': 'Africa/Johannesburg',
  'Egypt Standard Time': 'Africa/Cairo', 'Morocco Standard Time': 'Africa/Casablanca', 'W. Central Africa Standard Time': 'Africa/Lagos',
  'UTC': 'UTC', 'Coordinated Universal Time': 'UTC',
};
const PREFER = ['Europe/Rome', 'Europe/London', 'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles', 'Asia/Tokyo', 'Asia/Kolkata',
  'Australia/Sydney', 'UTC'];
const byOffsets = new Map();

/** An IANA zone for a TZID of a file (vtz: the offsets of its VTIMEZONE blocks), or '' when it cannot be told. */
function icsZone(tzid, vtz = new Map()) {
  tzid = tzid.replace(/^[ "']+|[ "']+$/g, '');
  if (tzid === '') return '';
  if (['Z', 'GMT', 'UTC', 'ETC/UTC', 'ETC/GMT'].includes(tzid.toUpperCase())) return 'UTC';
  if (Object.hasOwn(WINDOWS, tzid)) return WINDOWS[tzid];
  if (zoneName(tzid)) return zoneName(tzid);
  // "/mozilla.org/20070129_1/Europe/Rome", "(GMT+01:00) Amsterdam, Berlin…" and friends: an IANA name inside it
  const m = /([A-Z][a-z]+(?:_[A-Za-z]+)*\/[A-Z][A-Za-z_\-]+(?:\/[A-Z][A-Za-z_\-]+)?)/.exec(tzid);
  if (m && zoneName(m[1])) return zoneName(m[1]);
  // the VTIMEZONE of the file: a zone of the same offsets (standard and summer), the most common of them first
  if (!vtz.has(tzid)) return '';
  const [std, dst] = vtz.get(tzid), key = std + '/' + dst;
  if (!byOffsets.has(key)) {
    const jan = Date.UTC(2026, 0, 15, 12), jul = Date.UTC(2026, 6, 15, 12);
    let all = [];
    try { all = Intl.supportedValuesOf('timeZone'); } catch { /* an older browser: the common ones only */ }
    byOffsets.set(key, [...PREFER, ...all].find((z) => {
      const a = asked(jan, z), b = asked(jul, z);
      return dst === null ? a === std && b === std : (a === std && b === dst) || (b === std && a === dst);
    }) || '');
  }
  return byOffsets.get(key);
}

const unescape = (v) => v.replace(/\\([nN,;\\])/g, (m, c) => (c === 'n' || c === 'N' ? '\n' : c));

/** The bytes of an .ics with the folded lines joined before they are read as text (a fold may cut a character in two). */
function unfold(b) {
  const out = new Uint8Array(b.length);
  let n = 0;
  for (let i = 0; i < b.length; i++) {
    const c = b[i];
    if (c === 13 || c === 10) {
      const j = c === 13 && b[i + 1] === 10 ? i + 2 : i + 1;
      if (b[j] === 32 || b[j] === 9) { i = j; continue; }
    }
    out[n++] = c;
  }
  return out.subarray(0, n);
}

/** The lines of a file, unfolded: [[NAME, {PARAM: value}, value], …] */
function icsLines(s) {
  s = s.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '');
  const out = [];
  for (const ln of s.split('\n')) {
    if (ln === '') continue;
    // the name and the parameters end at the first ":" outside quotes
    let q = false, colon = -1;
    for (let i = 0; i < ln.length; i++) {
      const c = ln[i];
      if (c === '"') q = !q;
      else if (c === ':' && !q) { colon = i; break; }
    }
    if (colon < 1) continue;
    const head = ln.slice(0, colon), params = Object.create(null);
    for (const p of head.matchAll(/;([A-Za-z0-9\-]+)=("[^"]*"|[^;]*)/g)) params[p[1].toUpperCase()] = p[2].replace(/^"+|"+$/g, '');
    out.push([(head.split(';').find((x) => x !== '') || '').toUpperCase(), params, ln.slice(colon + 1)]);
  }
  return out;
}

/** An offset like "+0100" or "-053000" in seconds. */
function icsOffset(v) {
  const m = /^([+-])(\d{2})(\d{2})(\d{2})?$/.exec(v.trim());
  if (!m) return null;
  const s = +m[2] * 3600 + +m[3] * 60 + +(m[4] || 0);
  return m[1] === '-' ? -s : s;
}

/** A DURATION (P1D, PT1H30M, P2W…) in seconds. */
function icsDuration(v) {
  const m = /^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(v.trim());
  if (!m) return 0;
  const s = +(m[2] || 0) * 604800 + +(m[3] || 0) * 86400 + +(m[4] || 0) * 3600 + +(m[5] || 0) * 60 + +(m[6] || 0);
  return m[1] === '-' ? -s : s;
}

/**
 * A date or a time of the file: {allDay, utc (ms), tz}. Whole days are midnight UTC of the date (they never move with the
 * zones). A floating time (no zone) is read in tz, the zone of the calendar.
 */
function icsTime(value, params, tz, vtz) {
  value = trim(value);
  if (params.VALUE === 'DATE' || /^\d{8}$/.test(value)) {
    const m = /^(\d{4})(\d{2})(\d{2})/.exec(value);
    if (!m || !validDate(+m[1], +m[2], +m[3])) return null;
    return { allDay: true, utc: utc(+m[1], +m[2], +m[3]), tz };
  }
  const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/.exec(value);
  if (!m) return null;
  const w = utc(+m[1], +m[2], +m[3], +m[4], +m[5], +(m[6] || 0));
  if (m[7]) return { allDay: false, utc: w, tz };
  const zone = params.TZID !== undefined ? icsZone(params.TZID, vtz) || tz : tz;
  if (!zoneName(zone)) return null;
  return { allDay: false, utc: zoned(w, zone), tz: zone };
}

/** One VEVENT as an event of the model (null when it has no start). */
function icsEvent(ev, tz, vtz) {
  if (!ev.DTSTART) return null;
  const a = icsTime(ev.DTSTART[0], ev.DTSTART[1], tz, vtz);
  if (!a) return null;
  const b = ev.DTEND ? icsTime(ev.DTEND[0], ev.DTEND[1], tz, vtz) : null, start = a.utc;
  let end = b ? b.utc : ev.DURATION ? start + icsDuration(ev.DURATION[0]) * 1000 : a.allDay ? start + DAY : start;
  if (!inRange(start)) return null;
  if (end < start || !inRange(end)) end = start;
  if (a.allDay && end <= start) end = start + DAY;
  const txt = (k, max) => (ev[k] ? cut(trim(unescape(ev[k][0]).replace(CTRL, '')), max) : '');
  const status = (ev.STATUS ? ev.STATUS[0] : 'confirmed').toLowerCase();
  const ex = [];
  for (const [x, p] of ev.exdates) {
    // an EXDATE without a zone is in the zone of the start
    const q = Object.assign(Object.create(null), p);
    if (ev.DTSTART[1].TZID !== undefined && q.TZID === undefined) q.TZID = ev.DTSTART[1].TZID;
    const t = icsTime(x, q, a.tz, vtz);
    if (t) ex.push(t.allDay ? ymd(t.utc) : isoZ(t.utc));
  }
  let rid = null;
  if (ev['RECURRENCE-ID']) {
    const r = icsTime(ev['RECURRENCE-ID'][0], ev['RECURRENCE-ID'][1], a.tz, vtz);
    if (r) rid = r.utc;
  }
  const url = txt('URL', 500), uid = txt('UID', 255);
  return {
    uid: uid !== '' ? uid : 'x-' + md5(ev.DTSTART[0] + (ev.SUMMARY ? ev.SUMMARY[0] : '')),
    title: txt('SUMMARY', 255), descr: txt('DESCRIPTION', 8000), place: txt('LOCATION', 255), url: /^https?:\/\//i.test(url) ? url : '',
    allDay: a.allDay, start: a.allDay ? ymd(start) : isoZ(start), end: a.allDay ? ymd(end) : isoZ(end), tz: a.tz,
    rrule: rid !== null || !ev.RRULE ? '' : cleanRrule(ev.RRULE[0]), exdates: [...new Set(ex)], recurId: rid === null ? null : a.allDay ? ymd(rid) : isoZ(rid),
    status: status === 'tentative' || status === 'cancelled' ? status : 'confirmed',
    busy: (ev.TRANSP ? ev.TRANSP[0] : 'OPAQUE').toUpperCase() !== 'TRANSPARENT', color: null,
  };
}

/** The calendar of an .ics file (tz: the zone for floating times when the file does not say one). */
function readIcs(s, tz) {
  const lines = icsLines(s);
  if (!lines.length || lines[0][0] !== 'BEGIN' || lines[0][2].toUpperCase() !== 'VCALENDAR') throw err('bad_file');
  // first the zones of the file and the name and zone of the calendar
  const vtz = new Map();
  let name = '', descr = '', cur = null, sub = null, offs = {};
  for (const [k, , v] of lines) {
    if (k === 'X-WR-CALNAME' && name === '') name = unescape(v);
    if (k === 'X-WR-CALDESC' && descr === '') descr = unescape(v);
    if (k === 'X-WR-TIMEZONE') tz = icsZone(v) || tz;
    if (k === 'BEGIN' && v.toUpperCase() === 'VTIMEZONE') { cur = ''; offs = {}; }
    else if (cur !== null && k === 'TZID') cur = v;
    else if (cur !== null && k === 'BEGIN') sub = v.toUpperCase();
    else if (cur !== null && k === 'TZOFFSETTO' && sub) offs[sub] = icsOffset(v);
    else if (cur !== null && k === 'END' && v.toUpperCase() === 'VTIMEZONE') {
      if (cur !== '') vtz.set(cur, [offs.STANDARD ?? offs.DAYLIGHT ?? 0, offs.STANDARD != null && offs.DAYLIGHT != null ? offs.DAYLIGHT : null]);
      cur = null;
      sub = null;
    }
  }
  const events = [];
  let ev = null, depth = 0;
  for (const [k, p, v] of lines) {
    if (k === 'BEGIN') {
      if (v.toUpperCase() === 'VEVENT' && ev === null) { ev = Object.assign(Object.create(null), { exdates: [] }); depth = 0; } else if (ev !== null) depth++;
      continue;
    }
    if (k === 'END') {
      // the blocks inside an event (VALARM…) are left out
      if (ev !== null && depth > 0) depth--;
      else if (ev !== null && v.toUpperCase() === 'VEVENT') {
        const e = icsEvent(ev, tz, vtz);
        if (e) events.push(e);
        if (events.length >= MAX_EVENTS) break;
        ev = null;
      }
      continue;
    }
    if (ev === null || depth > 0) continue;
    if (k === 'EXDATE') { for (const x of v.split(',')) ev.exdates.push([x, p]); continue; }
    if (!(k in ev)) ev[k] = [v, p];
  }
  return { name: cut(name, 120), color: null, descr: line(descr, 500), tz, events };
}

// ------------------------------------------------------------------ iCalendar: writing (the feed of SavCalendar)

const icsText = (s) => s.replace(/\\/g, '\\\\').replace(/\r\n|\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
const bytes = (ch) => { const c = ch.codePointAt(0); return c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4; };

/** Lines longer than 75 bytes are folded (without cutting a character in two). */
function fold(ln) {
  if (ln.length <= 75 && !/[^\x00-\x7f]/.test(ln)) return ln;
  if (enc.encode(ln).length <= 75) return ln;
  let out = '', cur = '', n = 0;
  for (const ch of ln) {
    const b = bytes(ch);
    if (n + b > (out === '' ? 75 : 74)) { out += (out === '' ? '' : '\r\n ') + cur; cur = ''; n = 0; }
    cur += ch;
    n += b;
  }
  return out + '\r\n ' + cur;
}

/** The short name of a zone at an instant (CET, EDT…), or its offset as the tz database writes it (+04, -0330). */
function abbr(t, tz) {
  for (const l of ['en-US', 'en-GB', 'en-AU', 'en-IN']) {
    const n = new Intl.DateTimeFormat(l, { timeZone: tz, timeZoneName: 'short' }).formatToParts(t).find((p) => p.type === 'timeZoneName')?.value || '';
    if (/^[A-Z]{2,6}$/.test(n)) return n;
  }
  const o = offset(t, tz), a = Math.abs(o);
  return (o < 0 ? '-' : '+') + two(Math.floor(a / 3600)) + (a % 3600 ? two(Math.floor((a % 3600) / 60)) : '');
}

/** A VTIMEZONE with the changes of the zone from the year `from` to `to`, so that every calendar reads the times right. */
function vtimezone(tz, from, to) {
  const begin = utc(from, 1, 1), tr = [{ ts: begin, offset: offset(begin, tz) }, ...changes(tz, begin, utc(to + 1, 1, 1))];
  // summer time: an offset above the lower one of that year (Intl does not say it)
  const isDst = (t) => { const y = new Date(t.ts).getUTCFullYear(); return t.offset > Math.min(offset(utc(y, 1, 15), tz), offset(utc(y, 7, 15), tz)); };
  const fmt = (s) => (s < 0 ? '-' : '+') + two(Math.floor(Math.abs(s) / 3600)) + two(Math.floor((Math.abs(s) % 3600) / 60));
  const out = ['BEGIN:VTIMEZONE', 'TZID:' + tz], last = {};
  let prev = tr[0].offset;
  for (const t of tr) {
    const kind = isDst(t) ? 'DAYLIGHT' : 'STANDARD';
    out.push('BEGIN:' + kind, 'DTSTART:' + stamp(t.ts + prev * 1000, ''), 'TZOFFSETFROM:' + fmt(prev), 'TZOFFSETTO:' + fmt(t.offset), 'TZNAME:' + abbr(t.ts, tz),
      'END:' + kind);
    last[kind] = [out.length - 2, t.ts + prev * 1000];
    prev = t.offset;
  }
  // the last change of each kind goes on every year (as the rules of the zone say today): repetitions years ahead keep their hour
  if (last.DAYLIGHT && last.STANDARD && tr.length > 2) {
    const days = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
    for (const [at, ts] of [last.STANDARD, last.DAYLIGHT].sort((x, y) => y[0] - x[0])) {
      const d = new Date(ts), day = d.getUTCDate(), month = d.getUTCMonth() + 1;
      const nth = day + 7 > daysIn(d.getUTCFullYear(), month) ? -1 : Math.floor((day - 1) / 7) + 1;
      out.splice(at, 0, 'RRULE:FREQ=YEARLY;BYMONTH=' + month + ';BYDAY=' + nth + days[d.getUTCDay()]);
    }
  }
  out.push('END:VTIMEZONE');
  return out;
}

/** The order of the server: the events, then the changed occurrences, each by start. */
const ordered = (events) => [...events].sort((a, b) => (a.recurId !== null) - (b.recurId !== null) || Date.parse(a.start) - Date.parse(b.start));

/** A whole calendar as an .ics file: the times in the zone of each event (with its VTIMEZONE), whole days as dates. */
function writeIcs(c) {
  const now = stamp(Date.now(), '') + 'Z', zones = new Set(), body = [], y = new Date().getUTCFullYear(), years = [y - 1, y + 3];
  for (const e of ordered(c.events)) {
    const a = Date.parse(e.start), b = Date.parse(e.end), etz = e.tz || 'UTC';
    const lines = ['BEGIN:VEVENT', 'UID:' + e.uid, 'DTSTAMP:' + now];
    years[0] = Math.min(years[0], new Date(a).getUTCFullYear());
    if (e.allDay) lines.push('DTSTART;VALUE=DATE:' + stamp(a, '').slice(0, 8), 'DTEND;VALUE=DATE:' + stamp(Math.max(b, a + DAY), '').slice(0, 8));
    else if (etz === 'UTC') lines.push('DTSTART:' + stamp(a, '') + 'Z', 'DTEND:' + stamp(b, '') + 'Z');
    else {
      zones.add(etz);
      lines.push('DTSTART;TZID=' + etz + ':' + stamp(a, etz), 'DTEND;TZID=' + etz + ':' + stamp(b, etz));
    }
    if (e.recurId) {
      const r = Date.parse(e.recurId);
      lines.push(e.allDay ? 'RECURRENCE-ID;VALUE=DATE:' + stamp(r, '').slice(0, 8) : 'RECURRENCE-ID:' + stamp(r, '') + 'Z');
    }
    if (e.rrule) lines.push('RRULE:' + e.rrule);
    for (const x of e.exdates) lines.push(x.length === 10 ? 'EXDATE;VALUE=DATE:' + x.replace(/-/g, '') : 'EXDATE:' + stamp(Date.parse(x), '') + 'Z');
    lines.push('SUMMARY:' + icsText(e.title !== '' ? e.title : '—'));
    if (trim(e.descr) !== '') lines.push('DESCRIPTION:' + icsText(trim(e.descr)));
    if (e.place !== '') lines.push('LOCATION:' + icsText(e.place));
    if (e.url !== '') lines.push('URL:' + e.url);
    lines.push('STATUS:' + e.status.toUpperCase(), 'TRANSP:' + (e.busy ? 'OPAQUE' : 'TRANSPARENT'), 'END:VEVENT');
    for (const l of lines) body.push(l);
  }
  const head = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SavOffice//SavConverter//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'X-WR-CALNAME:' + icsText(c.name)];
  if (c.descr) head.push('X-WR-CALDESC:' + icsText(c.descr));
  head.push('X-WR-TIMEZONE:' + c.tz, 'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H');
  for (const z of zones) head.push(...vtimezone(z, years[0], years[1]));
  return [...head, ...body, 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
}

// ------------------------------------------------------------------ CSV

/** A cell: quoted when it has to be, and a formula (=, +, -, @ first) kept as text (csvCell of the apps of SavOffice). */
const csvCell = (v) => { const s = String(v ?? ''); return /[",;\n\r]/.test(s) || /^[=+\-@]/.test(s) ? '"' + (/^[=+\-@]/.test(s) ? "'" : '') + s.replace(/"/g, '""') + '"' : s; };
const COLUMNS = ['Subject', 'Start Date', 'Start Time', 'End Date', 'End Time', 'All Day Event', 'Description', 'Location', 'Repeats', 'Calendar'];

/** The columns Google Calendar reads when it imports a .csv, as SavCalendar writes them (dates and times in tz). */
function writeCsv(c, tz) {
  const day = (iso) => { const k = clock(Date.parse(iso), tz); return String(k[0]).padStart(4, '0') + '-' + two(k[1]) + '-' + two(k[2]); };
  const hour = (iso) => { const k = clock(Date.parse(iso), tz); return two(k[3]) + ':' + two(k[4]); };
  const rows = [COLUMNS];
  for (const e of ordered(c.events)) {
    const last = e.allDay ? ymd(Date.parse(e.end) - DAY) : '';
    rows.push([e.title, e.allDay ? e.start : day(e.start), e.allDay ? '' : hour(e.start), e.allDay ? last : day(e.end), e.allDay ? '' : hour(e.end),
      e.allDay ? 'True' : 'False', e.descr, e.place, e.rrule, c.name]);
  }
  return '\uFEFF' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

/** The text of a spreadsheet file: UTF-8, UTF-16 (by its BOM) or, when it is not UTF-8, Windows-1252 (older Outlook). */
function decodeCsv(b) {
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b);
  if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('windows-1252').decode(b); }
}

/** The separator of the cells: the one the first line has most of, outside quotes (, ; or a tab). */
function separator(s) {
  const first = s.slice(0, 65536).split(/\r\n|\n|\r/).find((l) => l.trim() !== '') || '', n = { ',': 0, ';': 0, '\t': 0 };
  let q = false;
  for (const c of first) {
    if (c === '"') q = !q;
    else if (!q && (c === ',' || c === ';' || c === '\t')) n[c]++;
  }
  return n[';'] > n[','] && n[';'] >= n['\t'] ? ';' : n['\t'] > n[','] ? '\t' : ',';
}

/** The rows of a CSV: quoted cells (with "" inside, and line breaks), CRLF, LF or CR between the rows. */
function csvRows(s, sep) {
  const rows = [];
  let row = [], cell = '', q = false, quoted = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (c !== '"') cell += c;
      else if (s[i + 1] === '"') { cell += '"'; i++; } else q = false;
      continue;
    }
    // a quote opens a quoted cell only at its start (spaces before it are dropped)
    if (c === '"' && !quoted && cell.trim() === '') { q = quoted = true; cell = ''; continue; }
    if (c !== sep && c !== '\n' && c !== '\r') { cell += c; continue; }
    row.push(cell);
    cell = '';
    quoted = false;
    if (c === sep) continue;
    if (c === '\r' && s[i + 1] === '\n') i++;
    rows.push(row);
    row = [];
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

/** The names a column may have: SavCalendar, Google Calendar and Outlook (English and Italian). */
const COLS = {
  title: ['subject', 'title', 'summary', 'oggetto', 'titolo'],
  startDate: ['startdate', 'start', 'datainizio', 'inizio'],
  startTime: ['starttime', 'orainizio'],
  endDate: ['enddate', 'end', 'datafine', 'fine'],
  endTime: ['endtime', 'orafine'],
  allDay: ['alldayevent', 'allday', 'giornataintera', 'eventogiornataintera', 'eventogiornaliero', 'tuttoilgiorno'],
  descr: ['description', 'descrizione', 'notes', 'note'],
  place: ['location', 'luogo', 'place', 'where'],
  url: ['url', 'link'],
  rrule: ['repeats', 'rrule'],
  busy: ['showtimeas', 'mostracome', 'mostraoracome'],
  calendar: ['calendar', 'calendario'],
};
const norm = (h) => h.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');

/** Whether the dates of a file are day first (13/01/2026, 05.01.2026) or month first (01/13/2026, Google), when not ISO. */
function dateOrder(cells) {
  let dmy = false, mdy = false, dot = false;
  for (const s of cells) {
    const x = /^\s*(\d{1,2})([-/.])(\d{1,2})\2(\d{4}|\d{2})(?!\d)/.exec(s);
    if (!x) continue;
    if (+x[1] > 12) dmy = true;
    else if (+x[3] > 12) mdy = true;
    if (x[2] === '.') dot = true;
  }
  return mdy ? 'mdy' : dmy || dot ? 'dmy' : 'mdy';
}
/** A date of a cell: {y, m, d, rest} (rest: what follows it, a time maybe), or null. */
function cellDate(s, order) {
  s = s.trim();
  const ok = (y, m, d, rest) => (validDate(y, m, d) ? { y, m, d, rest: rest.replace(/^[T\s,]+/i, '') } : null);
  const iso = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)(.*)$/.exec(s);
  if (iso) return ok(+iso[1], +iso[2], +iso[3], iso[4]);
  const x = /^(\d{1,2})([-/.])(\d{1,2})\2(\d{4}|\d{2})(?!\d)(.*)$/.exec(s);
  if (!x) return null;
  const y = x[4].length === 2 ? 2000 + +x[4] : +x[4];
  return order === 'dmy' ? ok(y, +x[3], +x[1], x[5]) : ok(y, +x[1], +x[3], x[5]);
}
/** A time of a cell: [h, m, s, utc] (10:30, 10:30:00, 10.30, 10:30 AM, 10 p.m., 10:30:00Z), or null. */
function cellTime(s) {
  const m = /^(\d{1,2})(?:[:.](\d{2}))?(?:[:.](\d{2}))?(?:[.,]\d+)?\s*(?:([ap])\.?\s*m\.?)?\s*(z)?$/i.exec(s.trim());
  if (!m || (!m[2] && !m[4])) return null;
  let h = +m[1];
  if (m[4]) {
    if (h < 1 || h > 12) return null;
    h = (h % 12) + (m[4].toLowerCase() === 'p' ? 12 : 0);
  }
  const mi = +(m[2] || 0), sec = +(m[3] || 0);
  return h > 23 || mi > 59 || sec > 59 ? null : [h, mi, sec, !!m[5]];
}

/** The calendar of a .csv: the dates and times are read in tz. */
function readCsv(buf, tz) {
  const s = decodeCsv(buf).replace(/^\uFEFF/, '');
  if (s.trim() === '') throw err('bad_file');
  const rows = csvRows(s, separator(s));
  // the header: the first row (of the first ten) with a title and a start date
  let at = -1, col = null;
  for (let i = 0; i < Math.min(rows.length, 10) && at < 0; i++) {
    const heads = rows[i].map(norm), c = {};
    for (const [k, list] of Object.entries(COLS)) {
      for (const n of list) { const j = heads.indexOf(n); if (j >= 0) { c[k] = j; break; } }
    }
    if (c.title !== undefined && c.startDate !== undefined) { at = i; col = c; }
  }
  if (at < 0) throw err('no_events');
  // a cell, with the ' put before a formula by the writers of SavOffice taken away
  const get = (r, k) => (col[k] === undefined ? '' : String(r[col[k]] ?? '').replace(/^'(?=[=+\-@])/, ''));
  const body = rows.slice(at + 1), order = dateOrder(body.flatMap((r) => [get(r, 'startDate'), get(r, 'endDate')]));
  const events = [], seen = new Map();
  let name = '';
  for (const r of body) {
    if (events.length >= MAX_EVENTS) break;
    const sd = cellDate(get(r, 'startDate'), order);
    if (!sd) continue;
    const ed = cellDate(get(r, 'endDate'), order), st = cellTime(get(r, 'startTime') || sd.rest), et = cellTime(get(r, 'endTime') || (ed ? ed.rest : ''));
    const allDay = (col.allDay !== undefined && /^(true|yes|y|1|x|on|vero|si|sì)$/i.test(get(r, 'allDay').trim())) || !st;
    let start, end;
    if (allDay) {
      start = utc(sd.y, sd.m, sd.d);
      const last = ed ? utc(ed.y, ed.m, ed.d) : start;
      // Outlook writes the day after the last one, at midnight; Google and SavCalendar the last day itself
      end = et && !et[0] && !et[1] && !et[2] && last > start ? last : last + DAY;
      if (end <= start) end = start + DAY;
    } else {
      const when = (d, t) => { const w = utc(d.y, d.m, d.d, t[0], t[1], t[2]); return t[3] ? w : zoned(w, tz); };
      start = when(sd, st);
      end = et ? when(ed || sd, et) : start;
      if (end < start && !ed) end += DAY; // 22:00 to 01:00 on one row: the next day
      if (end < start) end = start;
    }
    const url = line(get(r, 'url'), 500);
    const e = {
      uid: '', title: line(get(r, 'title'), 255), descr: multi(get(r, 'descr'), 8000), place: line(get(r, 'place'), 255),
      url: /^https?:\/\//i.test(url) ? url : '',
      allDay, start: allDay ? ymd(start) : isoZ(start), end: allDay ? ymd(end) : isoZ(end), tz, rrule: cleanRrule(get(r, 'rrule')), exdates: [], recurId: null,
      status: 'confirmed', busy: !/^(0|free|libero|disponibile)$/i.test(get(r, 'busy').trim()), color: null,
    };
    e.uid = uidFor(e, seen);
    if (!name) name = line(get(r, 'calendar'), 120);
    events.push(e);
  }
  return { name, color: null, descr: '', tz, events };
}

// ------------------------------------------------------------------ .savcal

/** calendar.json of a .savcal (or that JSON by itself, as SavCalendar also opens it). */
async function readSavcal(buf, tz) {
  let json;
  try {
    if (buf[0] === 0x50 && buf[1] === 0x4b) {
      const f = (await unzip(buf, { maxFiles: 20, maxBytes: 100e6 })).get('calendar.json');
      if (!f) throw err('bad_file');
      json = JSON.parse(text(await f()));
    } else json = JSON.parse(text(buf).replace(/^\uFEFF/, ''));
  } catch (e) {
    throw err(e?.message === 'zip_too_big' ? 'file_big' : 'bad_file');
  }
  if (json?.format !== 'savcal' || !Array.isArray(json.events)) throw err('bad_file');
  return tidy(json, tz);
}

// ------------------------------------------------------------------ in and out

/** A calendar file (File or Blob) as {name, color, descr, tz, events}; fmt: ics | savcal | csv; opt.tz: the zone of times without one. */
export async function readCalendar(file, fmt, opt = {}) {
  if (!['ics', 'savcal', 'csv'].includes(fmt)) throw err('no_route');
  if (!file || typeof file.arrayBuffer !== 'function') throw err('bad_file');
  if (file.size > MAX_BYTES) throw err('file_big');
  const tz = zoneName(opt.tz) || here(), buf = new Uint8Array(await file.arrayBuffer());
  let cal;
  try {
    cal = fmt === 'savcal' ? await readSavcal(buf, tz) : fmt === 'ics' ? readIcs(text(unfold(buf)), tz) : readCsv(buf, tz);
  } catch (e) {
    throw e?.code ? e : err('bad_file');
  }
  if (!cal.events.length) throw err('no_events');
  // no name in the file: the name of the file
  if (!cal.name) cal.name = line(String(file.name || '').replace(/\.[^.]+$/, ''), 120);
  return cal;
}

/** A calendar of the model as a Blob of fmt (ics | savcal | csv); opt.tz: the zone of the dates of a .csv. */
export async function writeCalendar(cal, fmt, opt = {}) {
  if (!['ics', 'savcal', 'csv'].includes(fmt)) throw err('no_route');
  if (!cal || typeof cal !== 'object' || !Array.isArray(cal.events)) throw err('bad_file');
  const c = tidy(cal, here());
  if (fmt === 'ics') return new Blob([writeIcs(c)], { type: MIME.ics });
  if (fmt === 'csv') return new Blob([writeCsv(c, zoneName(opt.tz) || c.tz)], { type: MIME.csv });
  const json = { format: 'savcal', version: 1, app: 'SavConverter', exported: new Date().toISOString(), name: c.name, color: c.color, descr: c.descr, tz: c.tz,
    events: c.events };
  return zip([['mimetype', SAVCAL, { store: true }], ['calendar.json', JSON.stringify(json, null, 1)]], SAVCAL);
}
