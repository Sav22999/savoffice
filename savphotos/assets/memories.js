/**
 * SavPhotos — Memories: this day in the years before, the trips (a month in a place that is not the usual one), someone over
 * the years, people together (you and someone, or a few people). Chosen again by the server every day (photos.memories); on
 * unless turned off in the settings. A memory opens as the photos of its days (#/memory/<from>/<to>[/<country>/<place>]), of
 * its person (#/person/<id>) or of its people together (#/together/<id,id>). Each can be hidden for good: that memory, every
 * memory with one of its people, or of its place (photos.memories.hide), and each can become a short video (./movie.js).
 */
import { btn, dialog, empty, errText, fail, h, icon, iconBtn, installed, put, toast } from './ui.js';
import { getLang, placeLocal, t } from './i18n.js';
import { api, thumbFor } from './store.js';
import { commands, frame, prefs } from './account.js';
import { monthLabel } from './grid.js';

const pad = (n) => String(n).padStart(2, '0');
/** The day of the device (not of the server): the memories of «this day» are the ones of the person's day. */
export const localDay = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const longDate = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString((getLang() === 'it' ? 'it-IT' : 'en-GB'), { day: 'numeric', month: 'long', year: 'numeric' });
const photos = (n) => t(n === 1 ? 'n_items_1' : 'n_items', { n: n.toLocaleString((getLang() === 'it' ? 'it-IT' : 'en-GB')) });

/** Where a memory opens. */
export function memHref(m) {
  if (m.kind === 'person' || m.kind === 'birthday') return '#/person/' + m.person.id;
  if (m.kind === 'group') return '#/together/' + m.people.map((p) => p.id).join(',');
  return `#/memory/${m.from}/${m.to}` + (m.place ? `/${m.cc || 'XX'}/${encodeURIComponent(m.place)}` : '');
}

/** "You & Anna", "Anna, Marco & Giulia": the names of people together, you first */
export function togetherName(people) {
  const names = people.map((p) => (p.me ? t('mem_you') : p.name || t('add_name')));
  return names.length > 1 ? t('mem_and', { a: names.slice(0, -1).join(', '), b: names[names.length - 1] }) : names[0] || '';
}

/** Its title and the line under it. */
export function memText(m) {
  if (m.kind === 'birthday') {
    const name = m.person.me && !m.person.name ? t('mem_you') : m.person.name || t('add_name');
    const days = Math.round((new Date(m.day + 'T12:00:00') - new Date(localDay() + 'T12:00:00')) / 864e5);
    const when = days <= 0 ? t('mem_bday_today') : days === 1 ? t('mem_bday_tomorrow') : t('mem_bday_in', { n: days });
    return [t(m.age ? 'mem_bday_age' : 'mem_bday', { name, n: m.age }), `${when} · ${new Date(m.day + 'T12:00:00').toLocaleDateString((getLang() === 'it' ? 'it-IT' : 'en-GB'), { day: 'numeric', month: 'long' })} · ` + photos(m.count)];
  }
  if (m.kind === 'group') return [togetherName(m.people), (m.span[0] === m.span[1] ? `${m.span[0]}` : `${m.span[0]} – ${m.span[1]}`) + ' · ' + photos(m.count)];
  if (m.kind === 'day') return [t(m.years === 1 ? 'mem_year_ago' : 'mem_years_ago', { n: m.years }), longDate(m.from) + ' · ' + photos(m.count)];
  if (m.kind === 'trip') {
    const a = monthLabel(m.from.slice(0, 7)), b = monthLabel(m.to.slice(0, 7));
    return [placeLocal(m.place), (a === b ? a : `${a} – ${b}`) + ' · ' + photos(m.count)];
  }
  const who = m.person.name || (m.person.me ? t('me') : '');
  return [t(m.person.me && !m.person.name ? 'mem_you_years' : 'mem_person_years', { name: who }), `${m.span[0]} – ${m.span[1]} · ` + photos(m.count)];
}

/** The title of the photos of a memory opened from its address (#/memory/…): what the library shows on top. */
export function memTitle(from, to, place) {
  if (place) { const a = monthLabel(from.slice(0, 7)), b = monthLabel(to.slice(0, 7)); return `${placeLocal(place)} · ${a === b ? a : a + ' – ' + b}`; }
  return from === to ? longDate(from) : `${longDate(from)} – ${longDate(to)}`;
}

/** The photos of a memory, as photos.list filters them. */
const memQuery = (m) => (m.kind === 'person' || m.kind === 'birthday' ? { person: m.person.id } : m.kind === 'group' ? { people: m.people.map((p) => p.id).join(',') } : { from: m.from, to: m.to, mem: 1, ...(m.place ? { place: m.place } : {}) });
/** «Make a video» of a memory (./movie.js), with the words it begins with. */
export async function memoryMovie(m) {
  const { movieDialog } = await import('./movie.js');
  const [a, b] = memText(m), sub = b.split(' · ')[0];
  return movieDialog({ query: memQuery(m), kind: m.kind, title: m.kind === 'day' ? longDate(m.from) : m.kind === 'birthday' ? m.person.name || t('mem_you') : a, sub: m.kind === 'day' ? a : m.kind === 'birthday' ? '' : sub, dated: m.kind === 'day' || m.kind === 'trip' });
}

/** The words a video of those days begins with: "10 – 13 August 2023", and the place under it. */
export function daysTitle(from, to) {
  const f = new Intl.DateTimeFormat((getLang() === 'it' ? 'it-IT' : 'en-GB'), { day: 'numeric', month: 'long', year: 'numeric' });
  return from === to || !f.formatRange ? longDate(from) : f.formatRange(new Date(from + 'T12:00:00'), new Date(to + 'T12:00:00'));
}

const KIND_ICON = { day: 'calendar', trip: 'map', person: 'smile', group: 'users', birthday: 'cake' };

/**
 * "Don't show again": only this memory, every memory with one of its people (not you), or of its place. gone(): hidden.
 */
export function hideDialog(m, gone) {
  const [title] = memText(m);
  const people = (m.kind === 'person' || m.kind === 'birthday' ? [m.person] : m.kind === 'group' ? m.people : []).filter((p) => !p.me);
  const choices = [['memory', m.key, t('mem_hide_this')], ...people.map((p) => ['person', p.id, t('mem_hide_person', { name: p.name || t('add_name') })]), ...(m.kind === 'trip' ? [['place', m.place, t('mem_hide_place', { place: m.place })]] : [])];
  const group = h('sav-radio-group', { label: t('mem_hide_what'), value: '0' }, choices.map(([, , label], i) => h('sav-radio', { value: String(i) }, label)));
  dialog({
    title: t('mem_hide_t'), width: '28rem',
    body: [h('p.muted.small', t('mem_hide_text', { title })), group],
    actions: [{ label: t('cancel') }, { label: t('mem_hide_btn'), primary: true, icon: 'eye-off', run: async () => {
      const [what, value] = choices[Number(group.value) || 0];
      await api('photos.memories.hide', { what, value, on: true });
      forgetMemories();
      toast(t('mem_hidden'), 'success');
      gone?.();
    } }],
  });
}

/** A memory as a card: up to 4 photos together, its title on them; its menu (⋮, right click): open, don't show again. */
function card(m, again) {
  const [title, sub] = memText(m), cv = m.covers || [];
  const a = h('a.mcard', { href: memHref(m), title: `${title} · ${sub}` },
    h('div.mmos.n' + Math.min(4, Math.max(1, cv.length)), cv.slice(0, 4).map((x) => { const im = h('img', { alt: '' }); thumbFor(x).then((u) => { im.src = u; }, () => im.classList.add('noimg')); return im; })),
    h('span.mkind', icon(KIND_ICON[m.kind] || 'heart')), h('div.mtext', h('b', title), h('small', sub)));
  const film = () => memoryMovie(m).catch(fail), reel = iconBtn('clapperboard', t('mv_make_it'), null, { class: 'mmore mfilm' + (m.key ? ' mbeside' : '') });
  reel.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); film(); });
  a.append(reel);
  if (!m.key) return a;
  const hide = () => hideDialog(m, again);
  const more = iconBtn('eye-off', t('mem_hide_t'), (b, e) => { e?.preventDefault?.(); hide(); }, { class: 'mmore' });
  more.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); });
  a.append(more);
  a.soMenu = () => [['folder-open', t('open_place'), () => { location.hash = memHref(m); }], installed ? null : ['app-window', t('new_tab'), () => window.open(a.href, '_blank', 'noopener')], ['clapperboard', t('mv_make_it'), film], '-', ['eye-off', t('mem_hide_t'), hide]];
  return a;
}

/**
 * The birthdays of the next 14 days in SavContacts, for the memories ("contact:day:age,…"); '' when SavContacts is not
 * there or answers late (the memories do not wait more than 3 s)
 */
async function birthdays(day) {
  const to = new Date(day + 'T12:00:00'); to.setDate(to.getDate() + 14);
  const end = `${to.getFullYear()}-${pad(to.getMonth() + 1)}-${pad(to.getDate())}`;
  const ask = fetch(`../savcontacts/api/?r=con.birthdays&from=${day}&to=${end}`, { cache: 'no-store', credentials: 'same-origin' }).then((x) => (x.ok ? x.json() : null)).catch(() => null);
  const d = await Promise.race([ask, new Promise((r) => setTimeout(() => r(null), 3000))]);
  return (d?.birthdays || []).slice(0, 20).map((b) => `${b.id}:${b.day}` + (b.age ? ':' + b.age : '')).join(',');
}

let cache = null; // {day, list}: asked once a day while the app is open (photos added meanwhile: «Look again»)
async function load(force = false) {
  const day = localDay();
  if (!force && cache?.day === day) return cache.r;
  const r = await api('photos.memories', undefined, { today: day, bdays: await birthdays(day) });
  cache = { day, r };
  return r;
}
export const forgetMemories = () => { cache = null; };

/** The row of memories on top of the photos (none when off, or when there are none): this day first, then the others. */
/** after: a promise to wait for before asking (the first page of photos goes first) */
export function memoriesStrip(after = Promise.resolve()) {
  const box = h('section.mstrip', { hidden: true, 'aria-label': t('memories') });
  if (prefs().memories === false || prefs().memoriesHome === false) return box; // off, or only in their own page
  const draw = (r) => {
    if (!r.on || !r.memories.length) return;
    // one hidden: the row again without it (none left: the row goes)
    const again = () => load().then((r2) => { if (!r2.memories.length) { box.hidden = true; return; } put(box.querySelector('.mrow'), r2.memories.slice(0, 8).map((m) => card(m, again))); }).catch(() => {});
    put(box, h('div.mshead', h('h3', icon('heart'), t('memories')), h('a.mall', { href: '#/memories' }, t('see_all'))), h('div.mrow', r.memories.slice(0, 8).map((m) => card(m, again))));
    box.hidden = false;
  };
  if (cache?.day === localDay()) draw(cache.r); // known already: in its place at once, so the photos are found where they were left
  else after.catch(() => {}).then(() => load()).then(draw).catch(() => {});
  return box;
}

/** The page of the memories, by kind. */
export async function memoriesPage(root) {
  const head = h('div.dhead'), box = h('div.mbox');
  frame(root, 'memories', h('main.hmain.dmain', head, box), { cls: 'photos' });
  document.title = t('memories') + ' – SavPhotos';
  commands([t('memories'), [['refresh-cw', t('refresh'), () => draw(true)]]]);
  put(head, h('h1', t('memories')), h('span.grow'), btn(h('span.lbl', t('refresh')), { size: 'sm', appearance: 'ghost', icon: 'refresh-cw', label: t('refresh'), onclick: () => draw(true) }));
  async function draw(force) {
    put(box, h('div.mgrid', Array.from({ length: 6 }, () => h('div.mcard', h('sav-skeleton', { style: 'width:100%;aspect-ratio:4/3;border-radius:14px' })))));
    let r;
    try { r = await load(force); } catch (e) { put(box, h('div.dempty', empty('cloud-off', errText(e)))); return; }
    if (!r.on) { put(box, h('div.dempty', empty('heart', t('mem_off'), t('mem_off_t'), btn(t('open_settings'), { icon: 'settings', href: '#/settings/photos' })))); return; }
    if (!r.memories.length) { put(box, h('div.dempty', empty('heart', t('mem_none'), t('mem_none_t')))); return; }
    const sec = (kind, label) => { const l = r.memories.filter((m) => m.kind === kind); return l.length ? h('section', h('h3.dayh', h('span', label)), h('div.mgrid', l.map((m) => card(m, () => draw(false))))) : null; };
    put(box, sec('birthday', t('mem_bdays')), sec('day', t('mem_day')), sec('group', t('mem_together')), sec('trip', t('mem_trips')), sec('person', t('mem_people')));
  }
  await draw(false);
}
