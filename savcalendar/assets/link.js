/**
 * A calendar seen from outside, read-only, on a page of its own:
 *   #/l/<token>                 the link of a calendar (anyone with it, with or without an account): its events month by
 *                               month; signed in, «Add to my calendars» keeps it with the permission of the link
 *   #/join/<token>              a single-use link: the account that opens it first gets the calendar
 *   #/review/<kind>/<id>        a master looks at a calendar or an event that was reported (SavOffice Admin → Reports),
 *                               only while the report is open: every look is written in the log of the administrators
 * Whoever sees it can report the calendar, or one of its events (../../assets/savoffice/report.js).
 */
import { btn, copyText, dialog, empty, errText, h, icon, iconBtn, inApp, primary, put, toast } from './ui.js';
import { t, getLang } from './i18n.js';
import { S, api, calById } from './store.js';
import { brand, credit, go, prefs } from './account.js';
import { addDays, dayKey, dayLabel, keyParts, LOCAL_TZ, monthLabel, todayKey, zoned, clock } from './time.js';
import { describe, expand } from './rrule.js';
import { whenText } from './event.js';
import { reportButton, reportDialog } from '../../assets/savoffice/report.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';

const iso = (ms) => new Date(ms).toISOString().replace('.000Z', 'Z');
const tzNow = () => (S.user ? prefs().tz : '') || LOCAL_TZ;

/** The occurrences of some events in [a, b): every event once, or every time it repeats (as the calendar does). */
function occurrences(events, color, a, b, tz) {
  const out = [], changed = new Map();
  const norm = (e, x) => (e.allDay ? x.slice(0, 10) : String(Date.parse(x)));
  const day0 = (k) => { const [y, m, d] = keyParts(k); return zoned(y, m, d, 0, 0, tz); };
  for (const e of events) if (e.recurId) { if (!changed.has(e.uid)) changed.set(e.uid, new Set()); changed.get(e.uid).add(norm(e, e.recurId)); }
  const add = (e, start, end) => {
    const o = { e, key: e.id + '@' + start, title: e.title || t('no_title'), color: e.color || color, allDay: !!e.allDay, source: 'link' };
    if (o.allDay) { o.startKey = start.slice(0, 10); o.endKey = end.slice(0, 10) > o.startKey ? end.slice(0, 10) : addDays(o.startKey, 1); o.s = day0(o.startKey); o.en = day0(o.endKey); }
    else { o.s = Date.parse(start); o.en = Math.max(o.s, Date.parse(end)); o.startKey = dayKey(o.s, tz); o.endKey = addDays(dayKey(Math.max(o.s, o.en - 1), tz), 1); }
    if ((o.en > a && o.s < b) || (o.s === o.en && o.s >= a && o.s < b)) out.push(o);
  };
  for (const e of events) {
    if (e.status === 'cancelled') continue;
    if (e.rrule) { const skip = changed.get(e.uid); for (const x of expand(e, a, b)) if (!skip?.has(norm(e, x.start))) add(e, x.start, x.end); }
    else add(e, e.start, e.end);
  }
  return out.sort((x, y) => x.s - y.s || (y.en - y.s) - (x.en - x.s));
}

/** One event, read-only: what it says, and «Report» (not for a master, who decides in SavOffice Admin). */
function eventDialog(o, tz, report) {
  const e = o.e, line = (ic, ...kids) => h('div.eline', icon(ic), h('div', ...kids));
  const rule = e.rrule ? describe(e.rrule, t, getLang()) : '';
  dialog({ title: t('event'), width: '30rem', cls: 'edlg',
    body: h('div.edetail', { style: `--c:${o.color}` },
      h('div.ehead', h('span.esw'), h('div', h('h2', o.title), h('div.muted', whenText(o, tz)))),
      rule ? line('repeat', rule) : null,
      e.place ? line('map-pin', e.place) : null,
      e.url ? line('link', h('a', { href: e.url, target: '_blank', rel: 'noopener noreferrer nofollow' }, e.url)) : null,
      e.descr ? line('text', h('p.edescr', String(e.descr).split(/(https?:\/\/[^\s<>"]+)/g).map((x, i) => (i % 2 ? h('a', { href: x, target: '_blank', rel: 'noopener noreferrer nofollow' }, x) : x)))) : null,
      report ? h('div.prow', reportButton(() => report(e))) : null),
    actions: [{ label: t('close'), primary: true }] });
}

/**
 * The page: the calendar, its month (back and forth), what the person can do with it. src: {info(), events(from, to)};
 * o.review: a master looking at a report; o.token: the link (for joining, the feed and the reports).
 */
async function page(root, src, o = {}) {
  let info;
  try { info = await src.info(); } catch (e) {
    const gone = e.code === 'suspended';
    put(root, h('div.wait', empty(gone ? 'ban' : 'calendar-x', t(gone ? 'link_suspended' : 'link_gone'), t(gone ? 'link_suspended_t' : 'link_gone_t'), primary(t(S.user ? 'home' : 'sign_in'), { href: S.user ? '#/' : '#/signin' }))));
    return () => {};
  }
  const c = info.calendar, tz = tzNow();
  document.title = c.name + ' – SavCalendar';
  let k = todayKey(tz).slice(0, 8) + '01', turn = 0;
  const list = h('div.lklist'), title = h('h2.lkmonth');
  const report = o.review ? null : (ev) => reportDialog({ send: (b) => api('report.add', { link: o.token, ...(ev ? { event: ev.id } : {}), ...b }), signedIn: !!S.user, what: ev ? ev.title || t('no_title') : c.name });
  async function load() {
    const n = ++turn, [y, m] = keyParts(k), a = zoned(y, m, 1, 0, 0, tz), next = addDays(k, 40).slice(0, 8) + '01', [y2, m2] = keyParts(next), b = zoned(y2, m2, 1, 0, 0, tz);
    title.textContent = monthLabel(k).charAt(0).toUpperCase() + monthLabel(k).slice(1);
    put(list, skeleton('rows', { n: 5, head: false }));
    let r;
    try { r = await src.events(iso(a), iso(b)); } catch (e) { if (n === turn) put(list, h('sav-alert', { variant: 'danger' }, errText(e))); return; }
    if (n !== turn) return;
    const occ = occurrences(r.events, c.color, a, b, tz), days = [];
    // every day of the month with what touches it (an event over more days on each of them)
    for (let d = k; d < next; d = addDays(d, 1)) {
      const items = occ.filter((x) => x.startKey <= d && x.endKey > d);
      if (items.length) days.push(h('section.lkday' + (d === todayKey(tz) ? '.today' : ''), h('h3', dayLabel(d, { weekday: 'long', day: 'numeric', month: 'long' })),
        items.map((x) => h('button.lkrow', { type: 'button', style: `--c:${x.color}`, onclick: () => eventDialog(x, tz, report) }, h('span.lktime', x.allDay ? t('all_day') : x.startKey === d ? clock(x.s, tz) : '…'),
          h('i.lkbar'), h('span.lkt', h('b', x.title), x.e.place ? h('small.muted', x.e.place) : null)))));
    }
    put(list, days.length ? days : empty('calendar', t('link_empty'), ''));
  }
  const step = (n) => { const [y, m] = keyParts(k), x = new Date(Date.UTC(y, m - 1 + n, 1)); k = x.toISOString().slice(0, 10); load(); };

  // what the person can do: keep it among their calendars (signed in), sign in first, or open it (theirs already)
  const role = t(c.role === 'edit' ? 'link_can_edit' : c.role === 'add' ? 'link_can_add' : 'link_can_view');
  const join = async () => {
    const r = await api('cal.link.join', { t: o.token });
    if (S.calendars.length && !calById(r.calendar.id)) S.calendars.push(r.calendar);
    toast(t('share_added', { name: r.calendar.name }), 'success');
    go('#/');
  };
  const acts = o.review ? [] : info.state === 'in' ? [primary(t('share_accept'), { icon: 'calendar-plus', onclick: () => join().catch((e) => toast(errText(e), 'danger')) })]
    : info.state === 'out' ? [primary(t('link_signin'), { icon: 'log-in', onclick: () => { sessionStorage.setItem('savcalendar-next', location.hash); go('#/signin'); } })]
    : [primary(t('link_open'), { icon: 'calendar', href: '#/' })];
  if (info.feed) acts.push(btn(t('link_subscribe'), { icon: 'rss', onclick: () => copyText(info.feed.replace(/^https?:\/\//, 'webcal://'), t('link_copied')), title: t('link_subscribe_t') }));
  put(root, h('div.lkpage',
    h('header.ltop', inApp() && !o.review ? iconBtn('arrow-left', t('back'), () => (history.length > 1 ? history.back() : go('#/')), { class: 'lkback' }) : null, brand(S.user ? '#/' : '#/welcome'), h('div.spacer'), S.user ? null : btn(t('sign_in'), { appearance: 'outline', href: '#/signin', onclick: () => sessionStorage.setItem('savcalendar-next', location.hash) })),
    h('main.lkmain',
      o.review ? h('sav-alert', { variant: 'warning', appearance: 'soft' }, icon('eye', { slot: 'icon' }), h('b', t('review_title')), ' ', t('review_t')) : null,
      o.review && info.suspended ? h('sav-alert', { variant: 'danger', appearance: 'soft' }, icon('ban', { slot: 'icon' }), t('review_suspended', { note: info.suspended.note || '—' })) : null,
      h('div.lkhead', h('i.cdot.big', { style: `--c:${c.color}` }), h('div', h('h1', c.name), h('div.muted', c.owner ? t('link_by', { who: c.owner }) : '', c.owner && !o.review ? ' · ' : '', o.review ? '' : role), c.descr ? h('p.muted', c.descr) : null)),
      acts.length ? h('div.prow.lkacts', acts) : null,
      info.event ? h('div.lkone', h('button.lkrow', { type: 'button', style: `--c:${c.color}`, onclick: () => eventDialog(single(info.event, c.color, tz), tz, null) }, h('span.lktime', ''), h('i.lkbar'), h('span.lkt', h('b', info.event.title || t('no_title')), h('small.muted', whenText(single(info.event, c.color, tz), tz)))))
        : [h('div.lknav', iconBtn('chevron-left', t('previous'), () => step(-1)), title, iconBtn('chevron-right', t('next'), () => step(1)), btn(t('today'), { size: 'sm', onclick: () => { k = todayKey(tz).slice(0, 8) + '01'; load(); } })), list],
      report ? h('div.lkfoot', reportButton(() => report(null))) : null),
    credit()));
  if (!info.event) await load();
  return () => { turn++; };
}

/** An event alone (a master looking at a reported one): its first time, as the calendar shows it. */
function single(e, color, tz) {
  const day0 = (x) => { const [y, m, d] = keyParts(x); return zoned(y, m, d, 0, 0, tz); };
  const o = { e, title: e.title || t('no_title'), color: e.color || color, allDay: !!e.allDay };
  if (o.allDay) { o.startKey = e.start; o.endKey = e.end > e.start ? e.end : addDays(e.start, 1); o.s = day0(o.startKey); o.en = day0(o.endKey); }
  else { o.s = Date.parse(e.start); o.en = Math.max(o.s, Date.parse(e.end)); o.startKey = dayKey(o.s, tz); o.endKey = addDays(dayKey(Math.max(o.s, o.en - 1), tz), 1); }
  return o;
}

export const linkScreen = (root, token) => page(root, { info: () => api('cal.link.peek', undefined, { t: token }), events: (from, to) => api('cal.link.events', undefined, { t: token, from, to }) }, { token });

export const reviewScreen = (root, kind, id) => page(root, { info: () => api('cal.review', undefined, { kind, id }), events: (from, to) => api('cal.review', undefined, { kind: 'calendar', id, from, to }) }, { review: true });

/** A single-use link opened (signed in): the calendar is added at once, then the calendar opens. */
export async function joinLink(token) {
  try {
    const r = await api('cal.invite.accept', { token });
    if (r.own) toast(t('share_is_own'), 'neutral');
    else if (r.calendar) { if (S.calendars.length && !calById(r.calendar.id)) S.calendars.push(r.calendar); toast(t('share_added', { name: r.calendar.name }), 'success'); }
  } catch (e) {
    dialog({ title: t('share_title_in'), width: '26rem', body: h('p', errText(e)), actions: [{ label: t('close'), primary: true }] });
  }
}
