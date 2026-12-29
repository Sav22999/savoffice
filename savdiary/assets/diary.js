/**
 * The diary (#/, #/favourites, #/trash): the pages from the newest day, by month, each a card with its day, its colour, its
 * mood, its first lines, its emotions and its photos. On top, «How are you today?» with the five faces, while today has no
 * page. Filters (by mood, emotion, colour, part of the body, tag, person, place, period, photos) and the search of the bar
 * narrow it; what is chosen stays while the app is open (S.filter).
 */
import { btn, confirm, drop, empty, fail, h, icon, iconBtn, put, soItems, toast } from './ui.js';
import { getLang, locale, t } from './i18n.js';
import { S, counts, loadRaw, pages } from './store.js';
import { commands, go } from './account.js';
import { frame, gate, head, lockBtn } from './shell.js';
import { deletePages, emptyTrash, isOpen, lock, openAll, putPage, trashPages } from './vault.js';
import { BODY, MOODS, blank, bodyName, byDay, emotionColor, emotionName, fold, geoText, headOf, marks, monthName, moodOf, parseDay, searchText, today, weatherIcon, weekdayShort } from './model.js';
import { face, moodPicker } from './art.js';
import { thumb } from './photos.js';

const TITLES = { diary: 'nav_diary', favs: 'nav_favs', trash: 'nav_trash' };
const STEP = 40; // pages drawn at a time; «Show more» draws the next ones

/** Whether a page passes the filters chosen (f) and the words searched (q). */
export function passes(x, f, q) {
  const p = x.page;
  if (f.moods?.length && !f.moods.includes(p.mood)) return false;
  if (f.emotions?.length && !f.emotions.some((e) => p.emotions.includes(e))) return false;
  if (f.colors?.length && !f.colors.includes(p.color)) return false;
  if (f.body?.length && !f.body.some((b) => marks(p.body, b))) return false; // a hand counts with its fingers
  if (f.tags?.length && !f.tags.some((e) => p.tags.includes(e))) return false;
  if (f.people?.length && !f.people.some((e) => p.people.includes(e))) return false;
  if (f.places?.length && !f.places.some((e) => p.places.includes(e))) return false;
  if (f.from && p.date < f.from) return false;
  if (f.to && p.date > f.to) return false;
  if (f.photos && !p.photos.length) return false;
  if (q && !searchText(p).includes(q)) return false;
  return true;
}
const active = (f) => Object.entries(f).filter(([, v]) => (Array.isArray(v) ? v.length : !!v)).length;
/** Everything the pages say of one kind (tags, people, places, emotions written by hand…), the most used first. */
export function used(kind) {
  const n = new Map();
  for (const x of pages()) for (const v of x.page[kind]) n.set(v, (n.get(v) || 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], getLang())).map((x) => x[0]);
}

/** One page as a card of the list. */
export function card(x, o = {}) {
  const p = x.page, d = parseDay(p.date);
  if (!p) return null;
  const title = headOf(p), text = p.title.trim() ? p.text.trim() : p.text.trim().split('\n').slice(1).join('\n').trim();
  const emo = p.emotions.slice(0, 4).map((e) => h('span.emo', { style: `--c:${emotionColor(e)}` }, emotionName(e)));
  if (p.emotions.length > 4) emo.push(h('span.emo.more', '+' + (p.emotions.length - 4)));
  const facts = [
    p.weather ? h('span.fact', { title: t('w_' + p.weather) }, icon(weatherIcon(p.weather))) : null,
    p.energy ? h('span.fact', { title: t('energy') }, icon('zap'), String(p.energy)) : null,
    p.sleep !== null ? h('span.fact', { title: t('sleep') }, icon('moon'), t('hours_n', { n: String(p.sleep).replace('.', getLang() === 'it' ? ',' : '.') })) : null,
    p.places.length ? h('span.fact', { title: t('places') }, icon('map-pin'), p.places.slice(0, 2).join(', ')) : null,
    p.geo && !p.places.length ? h('span.fact', { title: t('location') }, icon('locate-fixed'), geoText(p.geo)) : null,
    p.people.length ? h('span.fact', { title: t('people') }, icon('users'), p.people.slice(0, 2).join(', ') + (p.people.length > 2 ? ' +' + (p.people.length - 2) : '')) : null,
    p.tags.length ? h('span.fact.tags', p.tags.slice(0, 3).map((x) => '#' + x).join(' ')) : null,
    p.body.length ? h('span.fact', { title: t('body') }, icon('person-standing'), p.body.slice(0, 2).map(bodyName).join(', ') + (p.body.length > 2 ? ' +' + (p.body.length - 2) : '')) : null,
  ].filter(Boolean);
  const pics = p.photos.length ? h('div.cpics', p.photos.slice(0, 3).map((ph) => thumb(ph, { size: 72 })), p.photos.length > 3 ? h('span.cpmore', '+' + (p.photos.length - 3)) : null) : null;
  const el = h('a.entry', { href: x.trashed ? null : '#/page/' + x.uid, style: p.color ? `--day:${p.color}` : null, class: p.color ? 'colored' : '', 'data-uid': x.uid },
    h('div.edate', h('b', String(d.getDate())), h('small', weekdayShort(p.date)), p.time ? h('small.etime', p.time) : null),
    h('div.ebody',
      h('div.ehead', p.mood ? face(p.mood, 22) : null, h('strong.etitle', title || h('span.muted', t('no_text'))), p.fav ? icon('star', { class: 'efav', label: t('star') }) : null),
      text ? h('p.etext', text.slice(0, 400)) : null,
      emo.length ? h('div.emos', emo) : null,
      facts.length ? h('div.facts', facts) : null,
      pics),
    o.menu ? h('span.emenu', { onclick: (e) => e.preventDefault() }, o.menu) : null);
  return el;
}

export async function diaryScreen(root, place = 'diary') {
  const main = frame(root, place);
  document.title = t(TITLES[place]) + ' – SavDiary';
  const box = h('div.diaryp');
  main.append(box);
  let gone = false, shown = STEP;
  // a search started from another page goes on here
  const carried = sessionStorage.getItem('savdiary-q');
  if (carried) { sessionStorage.removeItem('savdiary-q'); S.homeQ = carried; const s = document.querySelector('.hsearch sav-input'); if (s) s.value = carried; }

  const list = () => {
    const q = fold((S.homeQ || '').trim());
    const f = place === 'trash' ? {} : S.filter;
    return [...S.items.values()].filter((x) => (place === 'trash' ? !!x.trashed : !x.trashed) && x.page && (place !== 'favs' || x.page.fav) && passes(x, f, q))
      .sort(place === 'trash' ? (a, b) => String(b.trashed).localeCompare(String(a.trashed)) : byDay);
  };

  // ---------------------------------------------------------------- what a page can do from the list
  async function toTrash(xs) {
    try {
      await trashPages(xs.map((x) => x.uid), true);
      toast(t(xs.length === 1 ? 'trashed_1' : 'trashed', { n: xs.length, days: S.trashDays }), 'neutral', { action: btn(t('undo'), { size: 'sm', appearance: 'ghost', onclick: () => restore(xs) }) });
    } catch (e) { fail(e); }
  }
  async function restore(xs) { try { await trashPages(xs.map((x) => x.uid), false); toast(t('restored'), 'success'); } catch (e) { fail(e); } }
  async function forever(xs) {
    if (!(await confirm(t('forever_q'), t('forever_t'), t('delete_forever')))) return;
    try { await deletePages(xs.map((x) => x.uid)); } catch (e) { fail(e); }
  }
  async function star(x) { try { await putPage({ ...x.page, fav: !x.page.fav }, x); } catch (e) { fail(e); } }
  // the same items in the ⋮ of a card and in its right click (SavOffice.context reads el.soMenu)
  const itemsOf = (x) => (x.trashed ? [['rotate-ccw', t('restore'), () => restore([x])], '-', ['trash-2', t('delete_forever'), () => forever([x]), { danger: true }]]
    : [['folder-open', t('open'), () => go('#/page/' + x.uid)], [x.page.fav ? 'star-off' : 'star', t(x.page.fav ? 'unstar' : 'star_add'), () => star(x)], ['calendar-days', t('see_day'), () => go('#/calendar/' + x.page.date.slice(0, 7))], '-', ['trash', t('to_trash'), () => toTrash([x]), { danger: true }]]);
  const menuOf = (x) => drop(h('sav-button', { icon: 'ellipsis-vertical', label: t('more'), appearance: 'ghost', variant: 'neutral', square: true, size: 'sm', class: 'emore' }), () => itemsOf(x), { placement: 'bottom-end', label: x.page.title?.slice(0, 48) || parseDay(x.page.date).toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' }) }); // (the label: which page, in the search of actions)
  const cardOf = (x) => { const c = card(x, { menu: menuOf(x) }); if (c) c.soMenu = () => soItems(itemsOf(x)); return c; };

  // ---------------------------------------------------------------- the filters
  function filterPanel() {
    const f = S.filter;
    const set = (k, v) => { S.filter = { ...S.filter, [k]: v }; shown = STEP; draw(); };
    const chips = (k, options, label) => {
      if (!options.length) return null;
      const g = h('sav-chip-group', { multiple: true, 'aria-label': label, size: 'sm' }, options.map(([v, l, c, ic]) => h('sav-chip', { value: String(v), selected: (f[k] || []).map(String).includes(String(v)) || null, size: 'sm', style: c ? `--c:${c}` : null, class: c ? 'cchip' : null }, ic ? Object.assign(ic, { slot: 'prefix' }) : null, l))); // the face in the place of the chip's icon, next to its label
      g.addEventListener('change', () => { const vals = [...g.querySelectorAll('sav-chip[selected]')].map((c) => c.getAttribute('value')); set(k, k === 'moods' ? vals.map(Number) : vals); });
      return h('div.fsec', h('span.flabel', label), g);
    };
    const usedEmo = used('emotions');
    const colors = [...new Set(pages().map((x) => x.page.color).filter(Boolean))];
    const date = (k, label) => { const d = h('sav-date-picker', { label, value: f[k] || '', clearable: true, size: 'sm', max: today() }); d.addEventListener('change', () => set(k, d.value || '')); return d; };
    const ph = h('sav-switch', { checked: !!f.photos || null, size: 'sm' }, t('f_photos'));
    ph.addEventListener('change', () => set('photos', ph.checked));
    return h('div.fpanel',
      chips('moods', MOODS.map((m) => [m.v, t(m.k), m.color, face(m.v, 16, { label: false })]).reverse(), t('mood')),
      chips('emotions', usedEmo.map((e) => [e, emotionName(e), emotionColor(e)]), t('emotions')),
      colors.length ? h('div.fsec', h('span.flabel', t('color')), h('div.swatches', colors.map((c) => { const on = (f.colors || []).includes(c); return h('button.sw', { type: 'button', style: `--c:${c}`, 'aria-pressed': String(on), 'aria-label': c, title: c, onclick: () => set('colors', on ? f.colors.filter((x) => x !== c) : [...(f.colors || []), c]) }, on ? icon('check') : null); }))) : null,
      chips('body', BODY.filter((b) => pages().some((x) => marks(x.page.body, b))).map((b) => [b, bodyName(b)]), t('body')),
      chips('tags', used('tags').slice(0, 40).map((v) => [v, '#' + v]), t('tags')),
      chips('people', used('people').slice(0, 40).map((v) => [v, v]), t('people')),
      chips('places', used('places').slice(0, 40).map((v) => [v, v]), t('places')),
      h('div.fsec', h('span.flabel', t('period')), h('div.prow.wrap.fdates', date('from', t('from')), date('to', t('to')))),
      h('div.fsec', ph),
      active(f) ? btn(t('f_clear'), { icon: 'x', size: 'sm', appearance: 'ghost', onclick: () => { S.filter = {}; shown = STEP; draw(); } }) : null);
  }
  function filterButton() {
    const n = active(S.filter);
    const b = h('sav-button', { icon: 'sliders-horizontal', appearance: n ? 'soft' : 'ghost', variant: n ? 'primary' : 'neutral', size: 'sm', slot: 'trigger' }, h('span.lbl', t('filters')), n ? h('sav-badge', { pill: true, variant: 'primary', appearance: 'solid' }, String(n)) : null);
    const pop = h('sav-popover.fpop', { placement: 'bottom-end', 'sheet-on-mobile': true, heading: t('filters'), style: '--width:24rem' }, b);
    pop.addEventListener('sav-show', () => { pop.querySelector('.fpanel')?.remove(); pop.append(filterPanel()); });
    return pop;
  }
  /** The filters for the search of actions: by mood, only with photos, away with all of them. */
  function filterCommands() {
    const f = S.filter, on = (v) => (f.moods || []).includes(v);
    const set = (k, v) => { S.filter = { ...S.filter, [k]: v }; shown = STEP; draw(); };
    return [
      ...MOODS.slice().reverse().filter((m) => !on(m.v)).map((m) => ['sliders-horizontal', `${t('filters')} › ${t(m.k)}`, () => set('moods', [m.v]), null, t('mood')]),
      f.photos ? null : ['image', `${t('filters')} › ${t('f_photos')}`, () => set('photos', true)],
      active(f) ? ['x', t('f_clear'), () => { S.filter = {}; shown = STEP; draw(); }] : null,
    ];
  }
  /** What is filtered now, as chips that take each away. */
  function activeChips() {
    const f = S.filter, out = [];
    const off = (k, v) => { S.filter = { ...f, [k]: Array.isArray(f[k]) ? f[k].filter((x) => x !== v) : (typeof f[k] === 'boolean' ? false : '') }; shown = STEP; draw(); };
    const chip = (k, v, label, c) => h('sav-chip', { removable: true, selected: true, size: 'sm', style: c ? `--c:${c}` : null, class: c ? 'cchip' : null, 'onsav-remove': () => off(k, v) }, label);
    for (const v of f.moods || []) out.push(chip('moods', v, t(moodOf(v).k), moodOf(v).color));
    for (const v of f.emotions || []) out.push(chip('emotions', v, emotionName(v), emotionColor(v)));
    for (const v of f.colors || []) out.push(chip('colors', v, h('span.swdot', { style: `--c:${v}` }), v));
    for (const v of f.body || []) out.push(chip('body', v, bodyName(v)));
    for (const v of f.tags || []) out.push(chip('tags', v, '#' + v));
    for (const v of f.people || []) out.push(chip('people', v, v));
    for (const v of f.places || []) out.push(chip('places', v, v));
    if (f.from) out.push(chip('from', f.from, t('from') + ' ' + parseDay(f.from).toLocaleDateString(locale())));
    if (f.to) out.push(chip('to', f.to, t('to') + ' ' + parseDay(f.to).toLocaleDateString(locale())));
    if (f.photos) out.push(chip('photos', true, t('f_photos')));
    return out.length ? h('div.fchips', out, btn(t('f_clear'), { size: 'sm', appearance: 'ghost', onclick: () => { S.filter = {}; draw(); } })) : null;
  }

  /** «How are you today?»: while today has no page, a face starts it. */
  function todayCard() {
    if (place !== 'diary' || pages().some((x) => x.page.date === today()) || S.homeQ || active(S.filter)) return null;
    const pick = moodPicker(0, async (v) => {
      if (!v) return;
      try { const x = await putPage({ ...blank(), mood: v }); go('#/page/' + x.uid); } catch (e) { fail(e); }
    }, { size: 38 });
    // no button of its own: «Write» on the side (the round button on phones) already starts today's page
    return h('sav-card.todayc', { appearance: 'outlined' }, h('div.todayin', h('div', h('h2', t('today_q')), h('p.muted', parseDay(today()).toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' }))), pick));
  }

  // ---------------------------------------------------------------- the page
  function draw() {
    if (gone) return;
    commands([t(TITLES[place]), () => [['pen-line', t('write_today'), '#/new/' + today(), 'Alt+N'], ...(isOpen() && place !== 'trash' ? filterCommands() : [])]]);
    const right = [];
    if (isOpen() && place !== 'trash') right.push(filterButton());
    if (isOpen() && place === 'trash' && counts().trash) right.push(btn(t('empty_trash'), { icon: 'trash-2', size: 'sm', variant: 'danger', appearance: 'outline', onclick: async () => { if (!(await confirm(t('empty_trash_q'), t('empty_trash_t'), t('empty_trash')))) return; try { await emptyTrash(); } catch (e) { fail(e); } } }));
    right.push(lockBtn());
    const top = head(t(TITLES[place]), right);
    const notes = S.offline ? h('sav-alert.cnote', { variant: 'neutral', appearance: 'soft' }, h('sav-icon', { name: 'wifi-off', slot: 'icon' }), t('offline_note')) : null;
    const closed = gate(draw);
    if (closed) { put(box, top, notes, closed); return; }
    const all = list();
    const q = (S.homeQ || '').trim();
    const chipsRow = place !== 'trash' ? activeChips() : null;
    if (!all.length) {
      const none = q || active(S.filter) ? empty('search-x', t('no_match'), t('no_match_t'))
        : place === 'trash' ? empty('trash', t('trash_empty'), t('trash_empty_t', { n: S.trashDays }))
          : place === 'favs' ? empty('star', t('favs_empty'), t('favs_empty_t'))
            : h('div.first', empty('book-heart', t('first_title'), t('first_t')), h('p.muted.small.center', t('first_safe')));
      put(box, top, notes, chipsRow, todayCard(), none);
      return;
    }
    // by month, the newest first
    const groups = [];
    let cur = null;
    for (const x of all.slice(0, shown)) {
      const key = place === 'trash' ? 'trash' : x.page.date.slice(0, 7);
      if (!cur || cur.key !== key) { cur = { key, list: [] }; groups.push(cur); }
      cur.list.push(x);
    }
    const found = q || active(S.filter) ? h('p.muted.small.found', t(all.length === 1 ? 'found_1' : 'found_n', { n: all.length })) : null;
    put(box, top, notes, chipsRow, todayCard(), found, place === 'trash' ? h('p.muted.small.tnote', t('trash_note', { n: S.trashDays })) : null,
      groups.map((g) => h('section.month', g.key !== 'trash' ? h('h2.mhead', monthName(+g.key.slice(0, 4), +g.key.slice(5))) : null, h('div.entries', g.list.map(cardOf)))),
      all.length > shown ? h('div.more', btn(t('show_more', { n: Math.min(STEP, all.length - shown) }), { onclick: () => { shown += STEP; draw(); } })) : null);
    // in the installed app the list goes on by itself, as the end of it comes near
    const end = document.documentElement.dataset.installed && box.querySelector('.more');
    if (end) new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); if (end.isConnected) { shown += STEP; draw(); } } }, { rootMargin: '500px' }).observe(end);
  }

  // ---------------------------------------------------------------- following what changes
  const onLock = () => draw();
  const onSearch = () => { shown = STEP; draw(); };
  let pending = 0;
  const onCounts = () => { if (!pending) pending = setTimeout(() => { pending = 0; draw(); }, 0); };
  // back to the page (another app, another tab): the pages read again, so what changed on another device shows
  let lastSync = Date.now();
  const onVisible = async () => {
    if (document.visibilityState !== 'visible' || gone || Date.now() - lastSync < 30000) return;
    lastSync = Date.now();
    try { await loadRaw(); if (isOpen()) await openAll(); draw(); } catch { /* offline: what is kept stays */ }
  };
  addEventListener('dy-lock', onLock);
  addEventListener('dy-search', onSearch);
  addEventListener('dy-counts', onCounts);
  document.addEventListener('visibilitychange', onVisible);
  draw();
  return () => {
    gone = true;
    removeEventListener('dy-lock', onLock);
    removeEventListener('dy-search', onSearch);
    removeEventListener('dy-counts', onCounts);
    clearTimeout(pending);
    document.removeEventListener('visibilitychange', onVisible);
  };
}

/** Forgetting the pages nobody can open (made with a Vault that no longer exists): Settings › Security. */
export function forgetDialog() {
  return import('./ui.js').then(({ dialog }) => new Promise((res) => {
    const pw = S.user.hasPassword ? h('sav-input', { label: t('password'), type: 'password', 'password-toggle': true, autocomplete: 'current-password' }) : null;
    let ok = false;
    dialog({ title: t('forget_q'), width: '28rem', body: h('div.form', h('p', t('forget_t')), pw), onclose: () => res(ok),
      actions: [{ label: t('cancel') }, { label: t('forget_go'), danger: true, run: async () => {
        const { api } = await import('./store.js');
        await api('dy.forget', { password: pw?.value || '' });
        S.raw.clear(); S.items.clear(); S.setup = false;
        ok = true;
        lock();
        toast(t('forget_done'), 'success');
      } }] });
  }));
}
