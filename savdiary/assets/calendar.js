/**
 * The calendar (#/calendar[/YYYY-MM]): one month, each day in the colours chosen for its pages (side by side when there are
 * several; never the colour of the mood), with the face of its mood. A day pressed opens its page (or a list when it has more than one); a day without
 * a page starts one. Under it, the month in short: pages, average mood, the emotions that came back most.
 */
import { btn, drop, h, icon, iconBtn, put } from './ui.js';
import { getLang, locale, t } from './i18n.js';
import { pages } from './store.js';
import { commands, go, prefs } from './account.js';
import { frame, gate, head, lockBtn } from './shell.js';
import { dayColors, emotionColor, emotionName, monthName, moodOf, parseDay, today } from './model.js';
import { face } from './art.js';

export function calendarScreen(root, ym) {
  const main = frame(root, 'calendar');
  const box = h('div.calp');
  main.append(box);
  let gone = false;
  const now = today();
  let [y, m] = /^\d{4}-\d{2}$/.test(ym || '') ? ym.split('-').map(Number) : [+now.slice(0, 4), +now.slice(5, 7)];
  const key = () => `${y}-${String(m).padStart(2, '0')}`;

  function move(n) { m += n; if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; } history.replaceState(null, '', '#/calendar/' + key()); draw(); }

  function draw() {
    if (gone) return;
    document.title = monthName(y, m) + ' – SavDiary';
    commands([t('nav_calendar'), [['pen-line', t('write_today'), '#/new/' + now, 'Alt+N'], ['chevron-left', t('prev_month'), () => move(-1), 'Alt+←'], ['chevron-right', t('next_month'), () => move(1), 'Alt+→'], ['calendar-check', t('today'), () => { y = +now.slice(0, 4); m = +now.slice(5, 7); move(0); }]]]);
    const right = [
      lockBtn(),
    ];
    const top = head(t('nav_calendar'), right);
    const closed = gate(draw);
    if (closed) { put(box, top, closed); return; }
    // the pages of each day of the month
    const days = new Map();
    for (const x of pages()) if (x.page.date.startsWith(key() + '-')) { const d = days.get(x.page.date) || []; d.push(x); days.set(x.page.date, d); }
    const first = (prefs().weekStart ?? 1) === 0 ? 0 : 1;
    const start = new Date(y, m - 1, 1, 12), lead = (start.getDay() - first + 7) % 7, n = new Date(y, m, 0).getDate();
    const names = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 7 + first + i, 12).toLocaleDateString(locale(), { weekday: 'short' }));
    const cells = [];
    for (let i = 0; i < lead; i++) cells.push(h('div.cday.out'));
    for (let d = 1; d <= n; d++) {
      const k = `${key()}-${String(d).padStart(2, '0')}`, list = (days.get(k) || []).sort((a, b) => (a.page.time || '').localeCompare(b.page.time || ''));
      const moods = list.map((x) => x.page.mood).filter(Boolean), avg = moods.length ? moods.reduce((a, b) => a + b, 0) / moods.length : 0;
      // the colour of the day is the one chosen for its pages, never the mood: several pages, several colours side by side
      const colors = list.map((x) => x.page.color).filter(Boolean), bg = dayColors(colors, 34, 'var(--sav-color-surface)');
      const label = parseDay(k).toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' }) + (list.length ? ' · ' + t(list.length === 1 ? 'pages_1' : 'pages_n', { n: list.length }) : '') + (avg ? ' · ' + t(moodOf(Math.round(avg)).k) : '');
      const inner = [h('span.cnum', String(d)), avg ? face(Math.round(avg), 22, { label: false }) : list.length ? icon('notebook-pen', { class: 'cnoface' }) : null, list.length > 1 ? h('span.ccount', String(list.length)) : null];
      const cls = ['cday', list.length ? 'has' : '', k === now ? 'today' : '', k > now ? 'future' : '', bg ? 'tinted' : ''].filter(Boolean).join(' ');
      const attrs = { class: cls, style: bg ? `--c:${colors[0]};--bg:${bg}` : null, 'aria-label': label, title: label };
      if (list.length > 1) {
        const trig = h('button', { type: 'button', ...attrs }, inner);
        cells.push(drop(trig, () => [{ head: parseDay(k).toLocaleDateString(locale(), { day: 'numeric', month: 'long' }) }, ...list.map((x) => [x.page.mood ? 'smile' : 'file-text', [x.page.time, x.page.title || x.page.text.slice(0, 40) || t('page')].filter(Boolean).join(' · '), () => go('#/page/' + x.uid)]), '-', ['plus', t('new_same_day'), () => go('#/new/' + k)]], { placement: 'bottom' }));
      } else cells.push(h('button', { type: 'button', ...attrs, onclick: () => go(list.length ? '#/page/' + list[0].uid : '#/new/' + k) }, inner));
    }
    // the month in short
    const all = [...days.values()].flat(), ms = all.map((x) => x.page.mood).filter(Boolean);
    const emo = new Map();
    for (const x of all) for (const e of x.page.emotions) emo.set(e, (emo.get(e) || 0) + 1);
    const top3 = [...emo].sort((a, b) => b[1] - a[1]).slice(0, 5);
    const sum = all.length ? h('sav-card.msum', { appearance: 'outlined' }, h('div.msumin',
      h('div', h('small.muted', t('pages')), h('b', String(all.length))),
      h('div', h('small.muted', t('days_written')), h('b', String(days.size))),
      ms.length ? h('div', h('small.muted', t('mood_avg')), h('b.prow', face(Math.round(ms.reduce((a, b) => a + b, 0) / ms.length), 22), (ms.reduce((a, b) => a + b, 0) / ms.length).toFixed(1).replace('.', getLang() === 'it' ? ',' : '.'))) : null,
      top3.length ? h('div.mtop', h('small.muted', t('emotions_top')), h('div.emos', top3.map(([e, c]) => h('span.emo', { style: `--c:${emotionColor(e)}` }, emotionName(e), h('small', ' ' + c))))) : null)) : h('p.muted.center.small', t('month_empty'));
    put(box, top,
      // Today, the arrows, then the month: the order of SavCalendar
      h('div.calnav', btn(t('today'), { size: 'sm', onclick: () => { y = +now.slice(0, 4); m = +now.slice(5, 7); move(0); } }), iconBtn('chevron-left', t('prev_month'), () => move(-1), { kbd: 'Alt+←' }), iconBtn('chevron-right', t('next_month'), () => move(1), { kbd: 'Alt+→' }), h('h2', monthName(y, m))),
      h('div.cal', { role: 'grid', 'aria-label': monthName(y, m) }, names.map((x) => h('div.cwd', x)), cells),
      h('p.muted.small.calnote', t('cal_note')),
      sum);
  }
  const onLock = () => draw();
  const onCounts = () => draw();
  const onKey = (e) => {
    if (e.defaultPrevented || document.querySelector('sav-dialog[open]') || /^(input|textarea)$/i.test(e.target.tagName) || /^sav-(input|command)/.test(e.target.localName || '')) return; // (nor what is typed in the search of actions)
    if (e.key === 'ArrowLeft' && e.altKey) { e.preventDefault(); move(-1); }
    if (e.key === 'ArrowRight' && e.altKey) { e.preventDefault(); move(1); }
  };
  addEventListener('dy-lock', onLock);
  addEventListener('dy-counts', onCounts);
  addEventListener('keydown', onKey);
  draw();
  return () => { gone = true; removeEventListener('dy-lock', onLock); removeEventListener('dy-counts', onCounts); removeEventListener('keydown', onKey); };
}
