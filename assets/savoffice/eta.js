/**
 * SavOffice: how long something still needs, estimated from the pace of the last minutes (uploads, recognitions, checks).
 *
 *   const e = eta({ windowMs, minMs, minUnits });
 *   e.add(done)        how much is done so far (bytes, photos, files: it only grows; a smaller number starts again)
 *   e.left(remaining)  seconds still needed for `remaining`, or null while there is not enough to judge (too early, nothing
 *                      done yet, or nothing done for longer than the window)
 *   e.reset()          forget the pace (after a pause, a while in the background, a change of what is done)
 *
 *   aboutLeft(sec)     a time still to go, rounded up as an estimate should be (the same as the menu bar of SavOffice for Mac,
 *                      desktop/src/tray.js): to 5 s under a minute, to 10 s under ten minutes, to the minute beyond
 *   duration(sec)      a length of time, short: "45 s", "3 min 20 s", "1 h 05 min", "30 h 00 min"; past 48 hours "3 days 4 h",
 *                      "5 weeks 2 days", "4 months 1 week", "2 years 3 months" (in the language of the page, en or it)
 *
 * The pace is the one of the last `windowMs` (90 s by default), not the average since the start: a slow start (files being
 * checked first, a model loading) or a change of speed (another network, the faces done and the animals going faster) is
 * forgotten after a while. A stop counts: the time since the last progress is part of the window.
 */

export function eta({ windowMs = 90000, minMs = 5000, minUnits = 0 } = {}) {
  let pts = []; // [time, done], oldest first
  return {
    reset() { pts = []; },
    add(done, now = Date.now()) {
      const last = pts[pts.length - 1];
      if (last && done < last[1]) pts = [];
      else if (last && done === last[1]) return; // nothing new: the gap counts anyway (see left)
      if (last && now - last[0] < 250 && pts.length > 1) pts[pts.length - 1] = [now, done]; // at most 4 points a second
      else pts.push([now, done]);
      // the points older than the window go, but the newest of those stays: the window always starts at its edge
      while (pts.length > 2 && pts[1][0] <= now - windowMs) pts.shift();
    },
    left(remaining, now = Date.now()) {
      if (!(remaining > 0) || pts.length < 2) return null;
      const [t0, d0] = pts[0], [t1, d1] = pts[pts.length - 1];
      const span = now - t0, units = d1 - d0;
      if (span < minMs || units <= 0 || units < minUnits || now - t1 > windowMs) return null;
      return (remaining / units) * (span / 1000);
    },
  };
}

// past 48 hours the time is said in days, weeks, months and years, in the language of the page (<html lang>)
const UNITS = {
  en: { day: ['day', 'days'], week: ['week', 'weeks'], month: ['month', 'months'], year: ['year', 'years'] },
  it: { day: ['giorno', 'giorni'], week: ['settimana', 'settimane'], month: ['mese', 'mesi'], year: ['anno', 'anni'] },
};
/** A time still to go, rounded up: "about 45 s", "about 3 min 20 s", "about 12 min", never under 5 s (see the top). */
export function aboutLeft(sec) {
  const s = Math.max(0, Math.round(sec));
  return s < 60 ? Math.max(5, Math.ceil(s / 5) * 5) : s < 600 ? Math.ceil(s / 10) * 10 : Math.ceil(s / 60) * 60;
}
export function duration(sec, lang = globalThis.document?.documentElement?.lang) {
  sec = Math.max(0, Math.round(sec));
  if (sec < 60) return Math.max(1, sec) + ' s';
  if (sec < 3600) return Math.floor(sec / 60) + ' min' + (sec % 60 && sec < 600 ? ' ' + (sec % 60) + ' s' : '');
  if (sec < 48 * 3600) return Math.floor(sec / 3600) + ' h ' + String(Math.floor((sec % 3600) / 60)).padStart(2, '0') + ' min';
  const u = UNITS[String(lang || '').slice(0, 2)] || UNITS.en;
  const say = (n, k) => `${n} ${u[k][n === 1 ? 0 : 1]}`;
  const both = (n, k, m, l) => say(n, k) + (m ? ' ' + say(m, l) : '');
  const days = Math.floor(sec / 86400), hours = Math.floor((sec % 86400) / 3600);
  if (days < 14) return say(days, 'day') + (hours ? ` ${hours} h` : ''); // "3 days 4 h"
  if (days < 61) return both(Math.floor(days / 7), 'week', days % 7, 'day'); // "5 weeks 2 days"
  const months = Math.floor(days / 30.44);
  if (days < 730) return both(months, 'month', Math.floor((days - months * 30.44) / 7), 'week'); // "4 months 1 week"
  return both(Math.floor(days / 365.25), 'year', Math.floor((days % 365.25) / 30.44), 'month'); // "2 years 3 months"
}
