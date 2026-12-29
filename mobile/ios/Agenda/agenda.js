/**
 * The day in a widget (Today.swift): the items of SavCalendar in the next days, chosen as its page does (occurrences in
 * savcalendar/assets/calendar.js). generate.mjs puts this after time.js and rrule.js of SavCalendar, in Widgets/calendar.js.
 */
function agenda(start, answer, days, deviceTz, lang) {
  const A = JSON.parse(start), D = JSON.parse(answer), prefs = A.prefs || {}, it = lang === 'it';
  const tz = prefs.tz || deviceTz, today = todayKey(tz), last = addDays(today, days);
  const at = (k) => { const [y, m, d] = keyParts(k); return zoned(y, m, d, 0, 0, tz); };
  const a = at(today), b = at(last), out = [];
  const cals = new Map((A.calendars || []).filter((c) => c.visible).map((c) => [c.id, c]));
  const norm = (e, x) => (e.allDay ? x.slice(0, 10) : String(Date.parse(x)));
  const changed = new Set((D.events || []).filter((e) => e.recurId).map((e) => `${e.cal}|${e.uid}|${norm(e, e.recurId)}`));
  const add = (e, start, end, color, title = e.title) => {
    const s = e.allDay ? at(start.slice(0, 10)) : Date.parse(start), en = e.allDay ? at(end.slice(0, 10)) : Date.parse(end);
    if (!(en > a && s < b) && !(s === en && s >= a && s < b)) return;
    const first = dayKey(s, tz), day = first < today ? today : first, m = /(sav[a-z]+)\/(?:index\.php)?#\/([^?]*)$/.exec(e.link || '');
    out.push({ id: `${e.id || ''}@${start}`, title: title || (it ? 'Senza titolo' : 'Untitled'), color: e.color || color || '#8a8f98', allDay: !!e.allDay, done: !!(e.done || e.handed),
      start: s, end: en, day, slug: m ? m[1] : 'savcalendar', route: m ? m[2] : 'day/' + day });
  };
  for (const e of D.events || []) {
    const cal = cals.get(e.cal);
    if (!cal || e.status === 'cancelled') continue;
    if (e.rrule) { for (const x of expand(e, a, b)) if (!changed.has(`${e.cal}|${e.uid}|${norm(e, x.start)}`)) add(e, x.start, x.end, cal.color); } else add(e, e.start, e.end, cal.color);
  }
  for (const kind of ['schedules', 'newsletters', 'tasks', 'forms', 'classes', 'invites', 'trackers']) if (prefs[kind] !== false) for (const e of D[kind] || []) add(e, e.start, e.end, kind === 'newsletters' ? '#c2307a' : '');
  if (prefs.birthdays !== false) for (const e of D.birthdays || []) add(e, e.start, e.end, '', (it ? 'Compleanno di ' : 'Birthday of ') + e.name + (e.age ? ` (${e.age})` : ''));
  const late = (x) => x.allDay && x.slug === 'savtasks'; // the tasks without an hour after what has one: a widget has few rows
  out.sort((x, y) => (x.day < y.day ? -1 : x.day > y.day ? 1 : 0) || late(x) - late(y) || y.allDay - x.allDay || x.start - y.start);
  return JSON.stringify({ tz, today, items: out.slice(0, 60) });
}
