/**
 * The statistics (#/stats[/<period>]): everything is counted here, in this browser, from the pages opened with the Vault
 * (the server could not: it cannot read them). Over a period (30 days, 3 months, a year, everything):
 *   numbers: pages, days written, the current and the longest run of days, the average mood, words
 *   the mood over time (a line), how often each mood, the emotions that came back most (by family), the body,
 *   sleep and energy next to the mood, people, places, tags and weather with the mood they come with,
 *   and a year in little squares, one per day, in the colours chosen for its pages.
 */
import { btn, empty, h, put, segmented, select } from './ui.js';
import { getLang, locale, t } from './i18n.js';
import { pages } from './store.js';
import { commands, go } from './account.js';
import { frame, gate, head, lockBtn } from './shell.js';
import { BODY, FAMILIES, MOODS, addDays, bodyName, dayColors, dayKey, emotionColor, emotionName, marks, moodOf, parseDay, today, topOf, words } from './model.js';
import { face, figure } from './art.js';

const PERIODS = [['30', 30], ['90', 90], ['365', 365], ['all', 0]];
const num = (v, d = 1) => (Number.isFinite(v) ? v.toFixed(d).replace('.', getLang() === 'it' ? ',' : '.') : '—');
const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);

/** Runs of days in a row with at least one page: the current one (ending today or yesterday) and the longest. */
export function streaks(days) {
  const set = new Set(days);
  let best = 0, run = 0, prev = null;
  for (const d of [...set].sort()) { run = prev && addDays(prev, 1) === d ? run + 1 : 1; best = Math.max(best, run); prev = d; }
  let cur = 0, d = set.has(today()) ? today() : addDays(today(), -1);
  while (set.has(d)) { cur++; d = addDays(d, -1); }
  return { cur, best };
}

export function statsScreen(root, want) {
  const main = frame(root, 'stats');
  const box = h('div.statp');
  main.append(box);
  document.title = t('nav_stats') + ' – SavDiary';
  let gone = false;
  let period = PERIODS.some((p) => p[0] === want) ? want : '90';
  let year = +today().slice(0, 4);

  /** A list of bars: [label (node or text), value, colour, after]. */
  const bars = (rows, max = Math.max(1, ...rows.map((r) => r[1]))) => h('div.bars', rows.map(([label, v, c, after]) => h('div.bar', h('span.blabel', label), h('span.btrack', h('span.bfill', { style: `--w:${(v / max) * 100}%;--c:${c || 'var(--sav-color-primary)'}` })), h('span.bval', String(v)), after || null)));
  const card = (title, sub, ...kids) => h('sav-card.scard', { appearance: 'outlined' }, h('div.shead', h('h2', title), sub ? h('p.muted.small', sub) : null), kids);
  /** A row of things (people, places, tags, weather) with how many times and the mood they came with. */
  const withMood = (list, label) => {
    const n = new Map();
    for (const x of list) for (const v of label(x)) { const o = n.get(v) || { c: 0, m: [] }; o.c++; if (x.page.mood) o.m.push(x.page.mood); n.set(v, o); }
    return [...n].sort((a, b) => b[1].c - a[1].c).slice(0, 10);
  };
  const moodTag = (m) => (m.length ? h('span.bmood', { title: t('mood_avg') + ': ' + num(avg(m)) }, face(Math.round(avg(m)), 18, { label: false }), num(avg(m))) : null);

  function draw() {
    if (gone) return;
    commands([t('nav_stats'), PERIODS.filter(([k]) => k !== period).map(([k]) => ['calendar-range', t('p_' + k), () => { period = k; history.replaceState(null, '', '#/stats/' + k); draw(); }])]);
    const top = head(t('nav_stats'), segmented(t('period'), period, PERIODS.map(([k]) => [k, '=' + t('p_' + k + '_s'), t('p_' + k)]), (v) => { period = v; history.replaceState(null, '', '#/stats/' + v); draw(); }), lockBtn());
    const closed = gate(draw);
    if (closed) { put(box, top, closed); return; }
    const days = PERIODS.find((p) => p[0] === period)[1];
    const from = days ? addDays(today(), -(days - 1)) : '0000-00-00';
    const all = pages(), list = all.filter((x) => x.page.date >= from && x.page.date <= today());
    if (!all.length) { put(box, top, empty('chart-line', t('stats_none'), t('stats_none_t'), h('div.prow.center', btn(t('write_today'), { icon: 'pen-line', onclick: () => go('#/new/' + today()) })))); return; }

    // ---------------------------------------------------------------- numbers
    const dayset = [...new Set(list.map((x) => x.page.date))];
    const st = streaks(all.map((x) => x.page.date));
    const moods = list.map((x) => x.page.mood).filter(Boolean);
    const w = list.reduce((a, x) => a + words(x.page.title) + words(x.page.text), 0);
    const tiles = h('div.tiles',
      h('sav-stat', { label: t('pages'), value: String(list.length), icon: 'notebook-pen' }),
      h('sav-stat', { label: t('days_written'), value: String(dayset.length), icon: 'calendar-check', caption: days ? t('of_days', { n: days }) : null }),
      h('sav-stat', { label: t('streak'), value: String(st.cur), unit: ' ' + t(st.cur === 1 ? 'day_1' : 'day_n'), icon: 'flame', caption: t('streak_best', { n: st.best }) }),
      h('sav-stat', { label: t('mood_avg'), value: moods.length ? num(avg(moods)) : '—', unit: moods.length ? ' / 5' : '', icon: 'smile' }),
      h('sav-stat', { label: t('words'), value: w.toLocaleString(locale()), icon: 'whole-word' }));
    if (!list.length) { put(box, top, tiles, empty('calendar-x', t('period_empty'), t('period_empty_t'))); return; }

    // ---------------------------------------------------------------- the mood over time: by day, by week over a year, by month over everything
    const span = days || Math.max(1, Math.round((parseDay(today()) - parseDay(dayset.sort()[0])) / 864e5) + 1);
    const unit = span <= 31 ? 'day' : span <= 400 ? 'week' : 'month';
    const bucket = (k) => { if (unit === 'day') return k; if (unit === 'month') return k.slice(0, 7); const d = parseDay(k); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return dayKey(d); };
    const groups = new Map();
    for (const x of list) if (x.page.mood) { const b = bucket(x.page.date); (groups.get(b) || groups.set(b, []).get(b)).push(x.page.mood); }
    const keys = [...groups.keys()].sort();
    const lab = (k) => (unit === 'month' ? parseDay(k + '-01').toLocaleDateString(locale(), { month: 'short', year: '2-digit' }) : parseDay(k).toLocaleDateString(locale(), { day: 'numeric', month: 'short' }));
    const line = keys.length > 1 ? h('sav-chart-line.mline', { label: t('mood_time'), height: 220, smooth: true, points: keys.length <= 31 || null, min: 1, max: 5 }) : null;
    if (line) line.data = { labels: keys.map(lab), series: [{ name: t('mood'), values: keys.map((k) => Math.round(avg(groups.get(k)) * 10) / 10) }] };
    const moodCard = card(t('mood_time'), t('mood_time_' + unit), line || h('p.muted.small', t('mood_few')),
      bars(MOODS.slice().reverse().map((m) => [h('span.prow', face(m.v, 18, { label: false }), t(m.k)), moods.filter((v) => v === m.v).length, m.color])));

    // ---------------------------------------------------------------- emotions
    const emo = new Map();
    for (const x of list) for (const e of x.page.emotions) emo.set(e, (emo.get(e) || 0) + 1);
    const fam = FAMILIES.map((f) => [f, f.list.reduce((a, e) => a + (emo.get(e) || 0), 0)]).filter((x) => x[1]);
    const famTotal = fam.reduce((a, x) => a + x[1], 0);
    const emoCard = emo.size ? card(t('emotions_top'), t('emotions_top_t'),
      h('div.famstrip', { role: 'img', 'aria-label': fam.map(([f, n]) => `${t('fam_' + f.id)} ${Math.round((n / famTotal) * 100)}%`).join(', ') }, fam.map(([f, n]) => h('span', { style: `--c:${f.color};flex:${n}`, title: `${t('fam_' + f.id)}: ${Math.round((n / famTotal) * 100)}%` }))),
      h('div.famleg', fam.map(([f, n]) => h('span', h('i', { style: `--c:${f.color}` }), `${t('fam_' + f.id)} ${Math.round((n / famTotal) * 100)}%`))),
      bars([...emo].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([e, n]) => [emotionName(e), n, emotionColor(e), moodTag(list.filter((x) => x.page.emotions.includes(e) && x.page.mood).map((x) => x.page.mood))]))) : null;

    // ---------------------------------------------------------------- the body
    const bc = new Map();
    for (const x of list) for (const b of new Set(x.page.body.map(topOf))) bc.set(b, (bc.get(b) || 0) + 1); // a hand with its fingers, once
    const bmax = Math.max(1, ...bc.values());
    const bodyCard = bc.size ? card(t('body'), t('body_stats_t'), h('div.bodystats', figure({ heat: Object.fromEntries(BODY.map((b) => [b, (bc.get(b) || 0) / bmax])) }),
      bars([...bc].sort((a, b) => b[1] - a[1]).map(([b, n]) => [bodyName(b), n, null, moodTag(list.filter((x) => marks(x.page.body, b) && x.page.mood).map((x) => x.page.mood))])))) : null;

    // ---------------------------------------------------------------- sleep and energy next to the mood
    const sl = list.filter((x) => x.page.sleep !== null), en = list.filter((x) => x.page.energy);
    const sleepRows = [[t('sleep_lt6'), (s) => s < 6], [t('sleep_6_7'), (s) => s >= 6 && s < 7.5], [t('sleep_ge75'), (s) => s >= 7.5]].map(([l, f]) => { const g = sl.filter((x) => f(x.page.sleep)); return [l, g.length, null, moodTag(g.filter((x) => x.page.mood).map((x) => x.page.mood))]; });
    const bodyMind = sl.length || en.length ? card(t('sleep_energy'), t('sleep_energy_t'),
      h('div.tiles.small', sl.length ? h('sav-stat', { label: t('sleep_avg'), value: num(avg(sl.map((x) => x.page.sleep))), unit: ' h', icon: 'moon' }) : null,
        en.length ? h('sav-stat', { label: t('energy_avg'), value: num(avg(en.map((x) => x.page.energy))), unit: ' / 5', icon: 'zap' }) : null),
      sl.length ? h('div', h('h3.sub', t('mood_by_sleep')), bars(sleepRows)) : null,
      en.length ? h('div', h('h3.sub', t('mood_by_energy')), bars([5, 4, 3, 2, 1].map((v) => { const g = en.filter((x) => x.page.energy === v); return [t('energy_n', { n: v }), g.length, null, moodTag(g.filter((x) => x.page.mood).map((x) => x.page.mood))]; }).filter((r) => r[1]))) : null) : null;

    // ---------------------------------------------------------------- people, places, tags, weather
    const lists = [['people', 'users'], ['places', 'map-pin'], ['tags', 'hash']].map(([k]) => { const r = withMood(list, (x) => x.page[k]); return r.length ? h('div', h('h3.sub', t(k)), bars(r.map(([v, o]) => [k === 'tags' ? '#' + v : v, o.c, null, moodTag(o.m)]))) : null; }).filter(Boolean);
    const wr = withMood(list, (x) => (x.page.weather ? [x.page.weather] : []));
    if (wr.length) lists.push(h('div', h('h3.sub', t('weather')), bars(wr.map(([v, o]) => [t('w_' + v), o.c, null, moodTag(o.m)]))));
    const whoCard = lists.length ? card(t('with_what'), t('with_what_t'), h('div.cols', lists)) : null;

    // ---------------------------------------------------------------- the year in little squares
    const years = [...new Set(all.map((x) => +x.page.date.slice(0, 4)))].sort((a, b) => b - a);
    if (!years.includes(year)) year = years[0];
    const ofDay = new Map();
    for (const x of all) if (x.page.date.startsWith(year + '-')) { const o = ofDay.get(x.page.date) || { m: [], c: [] }; if (x.page.mood) o.m.push(x.page.mood); if (x.page.color) o.c.push(x.page.color); ofDay.set(x.page.date, o); }
    const grid = h('div.pixels', { role: 'img', 'aria-label': t('year_px_label', { y: year }) },
      h('span'), Array.from({ length: 12 }, (_, i) => h('span.pxm', new Date(year, i, 1, 12).toLocaleDateString(locale(), { month: 'narrow' }))),
      Array.from({ length: 31 }, (_, d) => [h('span.pxd', d % 5 === 0 || d === 30 ? String(d + 1) : ''), Array.from({ length: 12 }, (_, mo) => {
        const dt = new Date(year, mo, d + 1, 12);
        if (dt.getMonth() !== mo) return h('span.px.no');
        const k = `${year}-${String(mo + 1).padStart(2, '0')}-${String(d + 1).padStart(2, '0')}`, o = ofDay.get(k);
        const c = o ? dayColors(o.c) : '';
        return h('a.px', { href: o ? '#/calendar/' + k.slice(0, 7) : null, class: o ? (c ? 'on' : 'some') : '', style: c ? `--bg:${c}` : null, title: dt.toLocaleDateString(locale(), { day: 'numeric', month: 'long' }) + (o?.m.length ? ' · ' + t(moodOf(Math.round(avg(o.m))).k) : '') });
      })]).flat());
    const yearSel = years.length > 1 ? select(null, years.map((v) => [String(v), String(v)]), String(year), (v) => { year = +v; draw(); }, { 'aria-label': t('year') }) : h('b', String(year));
    const pxCard = card(t('year_px'), t('year_px_color'), h('div.prow.wrap.pxbar', yearSel), h('div.pxwrap', grid));

    put(box, top, tiles, h('div.sgrid', moodCard, emoCard, bodyCard, bodyMind, whoCard, pxCard));
  }
  const onLock = () => draw();
  const onCounts = () => draw();
  addEventListener('dy-lock', onLock);
  addEventListener('dy-counts', onCounts);
  draw();
  return () => { gone = true; removeEventListener('dy-lock', onLock); removeEventListener('dy-counts', onCounts); };
}
