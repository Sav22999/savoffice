/**
 * SavChats — a contact (SavContacts), an event (SavCalendar) or an invitation (SavInvites) sent in a chat as a card.
 * m.t 'card', m.card {k, …}; the text of the message is a summary in words, for an older SavChats.
 *   contact: {name, first, last, company, title, emails: [{label, value}], phones: [{label, value}], birthday}
 *            → «Add to contacts» (con.contact.save of SavContacts, the account of the person who got it)
 *   event:   {title, start, end, allDay, tz, place, descr} → «Add to calendar» (cal.event.save, their first calendar)
 *   invite:  {title, starts, place, path: '/savinvites/?i=…'} → «Open the invitation» (on this site only)
 * What arrives is cleaned (cleanCard): short words, a few items in each list, a path of this site.
 */
import { getLang, t } from './i18n.js';
import { btn, dialog, fail, h, icon, toast } from './ui.js';
import { appLogo } from './suite.js';

/** The app each kind of card comes from, its name and its icon. */
export const CARD_APPS = { contact: ['savcontacts', 'SavContacts', 'user-round'], event: ['savcalendar', 'SavCalendar', 'calendar'], invite: ['savinvites', 'SavInvites', 'mail-open'] };
const APP_NAME = { savcontacts: 'SavContacts', savcalendar: 'SavCalendar', savinvites: 'SavInvites' };
const str = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, n);
const list = (v) => (Array.isArray(v) ? v : []).slice(0, 8).map((x) => ({ label: str(x?.label, 30) || 'other', value: str(x?.value, 190) })).filter((x) => x.value);
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/;

/** A card as it may be kept and shown, or null. */
export function cleanCard(x) {
  if (!x || typeof x !== 'object') return null;
  if (x.k === 'contact') {
    const c = { k: 'contact', name: str(x.name, 200), first: str(x.first, 100), last: str(x.last, 100), company: str(x.company, 160), title: str(x.title, 160), emails: list(x.emails), phones: list(x.phones), birthday: DAY.test(x.birthday || '') ? x.birthday : '' };
    if (!c.name) c.name = [c.first, c.last].filter(Boolean).join(' ');
    return c.name ? c : null;
  }
  if (x.k === 'event') {
    const all = !!x.allDay, ok = (v) => (all ? DAY : ISO).test(String(v || ''));
    if (!ok(x.start)) return null;
    return { k: 'event', title: str(x.title, 255) || t('untitled'), start: x.start, end: ok(x.end) ? x.end : x.start, allDay: all, tz: str(x.tz, 60), place: str(x.place, 255), descr: str(x.descr, 1000) };
  }
  if (x.k === 'invite') {
    const m = /^\/savinvites\/\?i=[a-z0-9]{10}$/.exec(String(x.path || ''));
    if (!m) return null;
    return { k: 'invite', title: str(x.title, 200) || t('untitled'), starts: ISO.test(String(x.starts || '')) ? x.starts : '', place: str(x.place, 255), path: m[0] };
  }
  return null;
}

const loc = () => (getLang() === 'it' ? 'it-IT' : 'en-GB');
/** When an event is, in words: one day, some days, or a start and an end. */
export function whenText(start, end, allDay) {
  if (!start) return '';
  const day = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' };
  if (allDay) {
    const a = new Date(start + 'T00:00:00'), z = new Date(new Date((end || start) + 'T00:00:00') - 86400000);
    return +z > +a ? a.toLocaleDateString(loc(), day) + ' – ' + z.toLocaleDateString(loc(), day) : a.toLocaleDateString(loc(), day);
  }
  const a = new Date(start), z = new Date(end || start), hm = { hour: '2-digit', minute: '2-digit' };
  const one = a.toLocaleString(loc(), { ...day, ...hm });
  if (!(+z > +a)) return one;
  return one + ' – ' + (a.toDateString() === z.toDateString() ? z.toLocaleTimeString(loc(), hm) : z.toLocaleString(loc(), { ...day, ...hm }));
}
/** The name of a card, for a preview, a quote, a notification. */
export const cardName = (k) => (k?.k === 'contact' ? k.name : k?.title) || '';
/** The words of a card for an older SavChats (and for copying). */
export function cardText(k) {
  if (k.k === 'contact') return t('card_contact') + ': ' + [k.name, ...k.phones.map((x) => x.value), ...k.emails.map((x) => x.value)].filter(Boolean).join(' · ');
  if (k.k === 'event') return t('card_event') + ': ' + [k.title, whenText(k.start, k.end, k.allDay), k.place].filter(Boolean).join(' · ');
  return t('card_invite') + ': ' + [k.title, location.origin + k.path].join(' · ');
}

// ---------------------------------------------------------------- the other apps (same site, their cookie)
async function meIn(app) {
  const d = await fetch(`../${app}/api/?r=auth.me`, { credentials: 'same-origin', cache: 'no-store' }).then((r) => r.json()).catch(() => null);
  return d?.user ? d : null;
}
async function get(app, r, q = '') {
  const res = await fetch(`../${app}/api/?r=${r}${q}`, { credentials: 'same-origin', cache: 'no-store' });
  const j = await res.json().catch(() => null);
  if (!res.ok || !j || j.ok === false) throw Object.assign(new Error(j?.error || 'http_' + res.status), { code: j?.error || 'http_' + res.status, app });
  return j;
}
async function post(app, r, body, csrf, again = true) {
  const res = await fetch(`../${app}/api/?r=${r}`, { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf }, body: JSON.stringify(body) });
  const j = await res.json().catch(() => null);
  // the security code of that app changed meanwhile (signed in again there): asked again, and tried once more
  if (again && (res.status === 403 || /csrf/i.test(j?.error || ''))) { const me = await meIn(app); if (me?.csrf) return post(app, r, body, me.csrf, false); }
  if (!res.ok || !j || j.ok === false) throw Object.assign(new Error(j?.error || 'http_' + res.status), { code: j?.error || 'http_' + res.status, app });
  return j;
}
/** What went wrong with another app, said: its reason too (and in the console), so it can be told and fixed. */
function failed(e, app) {
  console.warn('SavChats', app, e);
  const why = String(e?.code || e?.message || '');
  if (why === 'unauthenticated') return toast(t('card_need', { app: APP_NAME[app] || app }), 'neutral');
  toast(t('suite_failed') + (why && why !== 'server' ? ' (' + why + ')' : ''), 'danger');
}

// ---------------------------------------------------------------- choosing what to send
/** What can be chosen: [{label, sub, right, card}] (contacts as the search finds them, events of the next months, invitations). */
async function itemsOf(kind, q = '') {
  if (kind === 'contact') {
    const j = await get('savcontacts', 'con.search', '&limit=50&q=' + encodeURIComponent(q));
    return (j.contacts || []).filter((x) => !x.me).map((x) => ({ label: x.name || '—', sub: x.company || '', card: cleanCard({ k: 'contact', name: x.name, first: x.first, last: x.last, company: x.company, emails: x.emails, phones: x.phones, birthday: x.birthday }) }));
  }
  if (kind === 'event') {
    const from = new Date(Date.now() - 86400000).toISOString(), to = new Date(Date.now() + 119 * 86400000).toISOString();
    const j = await get('savcalendar', 'cal.events', `&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`);
    const seen = new Set();
    return (j.events || []).filter((e) => !seen.has(e.id + e.start) && seen.add(e.id + e.start))
      .sort((a, b) => String(a.start).localeCompare(String(b.start)))
      .map((e) => ({ label: e.title || t('untitled'), sub: e.place || '', right: whenText(e.start, e.end, e.allDay), card: cleanCard({ k: 'event', title: e.title, start: e.start, end: e.end, allDay: e.allDay, tz: e.tz, place: e.place, descr: e.descr }) }));
  }
  const j = await get('savinvites', 'inv.list');
  return (j.events || []).filter((e) => !e.deleted && e.status !== 'draft')
    .map((e) => ({ label: e.title || t('untitled'), sub: e.place || '', right: e.starts ? whenText(e.starts, e.ends, false) : '', card: cleanCard({ k: 'invite', title: e.title, starts: e.starts, place: e.place, path: '/savinvites/?i=' + e.id }) }));
}

/** The window: the contacts, events or invitations of this account; one chosen is sent (send(card)). drive(): SavDrive instead. */
export function cardDialog(kind, { send, drive }) {
  const [app, name, ic] = CARD_APPS[kind];
  const body = h('div.suitepick');
  const d = dialog({ title: t('card_pick_' + kind), width: '34rem', body, actions: [{ label: t('cancel') }] });
  const head = () => h('div.suitehead', appLogo(app, 30), h('b', name));
  const foot = drive ? h('div.prow.wrap', h('span.spacer'), btn(t('suite_drive'), { size: 'sm', icon: 'hard-drive', appearance: 'outline', variant: 'neutral', onclick: () => { d.hide(); drive(); } })) : null;
  (async () => {
    body.replaceChildren(head(), h('p.muted', t('loading')));
    if (!(await meIn(app))) {
      body.replaceChildren(head(), h('p', t('card_signin', { app: name })), h('div.prow.wrap', h('a.sav-link', { href: `../${app}/`, target: '_blank', rel: 'noopener' }, t('suite_open', { app: name })), h('span.spacer'), foot?.lastChild || null));
      return;
    }
    const q = h('sav-input', { label: t('suite_search'), clearable: true });
    const box = h('div.suitedocs', { role: 'listbox', 'aria-label': t('card_pick_' + kind) });
    let all = [], timer = 0, seq = 0;
    const draw = (rows) => box.replaceChildren(...(rows.length ? rows.slice(0, 150).map((x) => h('button.suitedoc', { type: 'button', role: 'option', disabled: !x.card || null, onclick: async () => {
      if (!x.card) return;
      d.hide();
      try { await send(x.card); } catch (e) { console.warn('SavChats card', e); fail(e); }
    } }, icon(ic), h('span.grow', h('b', x.label), x.sub ? h('small.muted', ' · ' + x.sub) : null), x.right ? h('small.muted', x.right) : null)) : [h('p.muted', t('card_none'))]));
    const load = async () => {
      const mine = ++seq, s = String(q.value || '').trim();
      try {
        if (kind === 'contact' || !all.length) all = await itemsOf(kind, kind === 'contact' ? s : '');
      } catch (e) { console.warn('SavChats', app, e); if (mine === seq) box.replaceChildren(h('p', t('suite_failed') + (e?.code ? ' (' + e.code + ')' : ''))); return; }
      if (mine !== seq) return;
      const low = s.toLowerCase();
      draw(kind === 'contact' || !low ? all : all.filter((x) => (x.label + ' ' + x.sub).toLowerCase().includes(low)));
    };
    const later = () => { clearTimeout(timer); timer = setTimeout(load, 220); };
    q.addEventListener('sav-input', later); q.addEventListener('input', later);
    body.replaceChildren(...[head(), q, box, foot].filter(Boolean)); // no «Choose in SavDrive» for invitations
    load();
  })();
  return d;
}

// ---------------------------------------------------------------- a card in a chat
const initials = (s) => String(s || '?').trim().split(/\s+/).slice(0, 2).map((w) => [...w][0] || '').join('').toUpperCase() || '?';

async function addContact(k, b) {
  b.loading = true;
  try {
    const me = await meIn('savcontacts');
    if (!me?.csrf) return toast(t('card_need', { app: 'SavContacts' }), 'neutral');
    const first = k.first || (!k.last ? k.name : '');
    await post('savcontacts', 'con.contact.save', { first, last: k.last, company: k.company, title: k.title, emails: k.emails, phones: k.phones, birthday: k.birthday }, me.csrf);
    toast(t('card_added_contact'), 'success');
    b.disabled = true;
  } catch (e) { failed(e, 'savcontacts'); } finally { b.loading = false; }
}
async function addEvent(k, b) {
  b.loading = true;
  try {
    const me = await meIn('savcalendar');
    if (!me?.csrf) return toast(t('card_need', { app: 'SavCalendar' }), 'neutral');
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    const init = await get('savcalendar', 'cal.init', '&tz=' + encodeURIComponent(tz));
    const cal = (init.calendars || []).find((x) => x.kind === 'local' && x.visible !== false) || (init.calendars || []).find((x) => x.kind === 'local');
    if (!cal) return toast(t('card_nocal'), 'neutral');
    await post('savcalendar', 'cal.event.save', { cal: cal.id, title: k.title, start: k.start, end: k.end, allDay: k.allDay, tz: k.tz || tz, place: k.place, descr: k.descr }, me.csrf);
    toast(t('card_added_event'), 'success');
    b.disabled = true;
  } catch (e) { failed(e, 'savcalendar'); } finally { b.loading = false; }
}
const add = (label, ic, run) => { const b = btn(label, { size: 'sm', icon: ic, appearance: 'outline', variant: 'neutral' }); b.addEventListener('click', (e) => { e.stopPropagation(); run(b); }); return b; };

/** A card in a bubble: what it is, and what can be done with it (not on the side of who sent it). */
export function cardView(m) {
  const k = m.card || {};
  if (k.k === 'contact') {
    const rows = [...k.phones.map((x) => h('a.xrow', { href: 'tel:' + x.value.replace(/[^\d+]/g, '') }, icon('phone'), h('span', x.value))), ...k.emails.map((x) => h('a.xrow', { href: 'mailto:' + x.value }, icon('mail'), h('span', x.value)))];
    return h('div.xcard',
      h('div.xhead', h('span.xav', initials(k.name)), h('span.grow', h('b', k.name), h('small.muted', [k.title, k.company].filter(Boolean).join(' · ') || t('card_contact')))),
      rows.length ? h('div.xrows', rows) : null,
      m.me ? null : add(t('card_add_contact'), 'user-plus', (b) => addContact(k, b)));
  }
  if (k.k === 'event') {
    return h('div.xcard',
      h('div.xhead', h('span.xav.xic', icon('calendar')), h('span.grow', h('b', k.title), h('small.muted', whenText(k.start, k.end, k.allDay)))),
      k.place || k.descr ? h('div.xrows', k.place ? h('span.xrow', icon('map-pin'), h('span', k.place)) : null, k.descr ? h('small.muted.xdesc', k.descr) : null) : null,
      m.me ? null : add(t('card_add_event'), 'calendar', (b) => addEvent(k, b)));
  }
  if (k.k === 'invite') {
    return h('div.xcard',
      h('div.xhead', appLogo('savinvites', 34), h('span.grow', h('b', k.title), h('small.muted', [k.starts ? whenText(k.starts, '', false) : '', k.place].filter(Boolean).join(' · ') || t('card_invite')))),
      h('a.invgo', { href: new URL(k.path, location.origin).href, target: '_blank', rel: 'noopener' }, icon('mail-open'), t('card_open_invite')));
  }
  return null;
}
