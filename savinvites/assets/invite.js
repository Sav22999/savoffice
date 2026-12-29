/**
 * The invitation, as the guests see it (#/i/<invitation>, #/i/<invitation>/g/<secret>): anybody with the link, no
 * account needed. On top the invitation itself in its look (picture or pattern, colours, font), when and where, the
 * weather of the day, the moments of the day, the calendar file; then the answer (yes, maybe, no, with who comes along
 * and the questions of the hosts), who is coming, the things to bring and the board.
 *
 * The secret of a guest's answer is kept in this browser (store.js myToken), so the same guest finds it again without
 * the link; the link of the email works on any device. The editor draws the same invitation (renderInvite) as its preview.
 */
import { reportButton, reportDialog } from '../../assets/savoffice/report.js';
import { btn, copyText, dropBtn, empty, errText, fail, h, icon, iconBtn, installed, primary, put, toast } from './ui.js';
import { getLang, softLang, t, when } from './i18n.js';
import { S, api, inviteHash, keepToken, myToken, shareLink } from './store.js';
import { go, langButton } from './account.js';
import { applyLook, kindIcon, weatherLook } from './themes.js';
import { animOpts, celebrate } from './anim.js';
import { moment } from './time.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';

/** Text of the hosts with its line breaks, and the addresses in it as links. */
export function richText(s, tag = 'p') {
  const n = h(tag + '.rich');
  for (const [i, line] of String(s || '').split('\n').entries()) {
    if (i) n.append(h('br'));
    for (const part of line.split(/(https?:\/\/[^\s<>"]+)/g)) n.append(/^https?:\/\//.test(part) ? h('a', { href: part, target: '_blank', rel: 'noopener nofollow ugc' }, part) : part);
  }
  return n;
}

/** "Saturday 20 June 2026" and "18:30" of an ISO moment, on the clock of the zone of the event. */
export const longDay = (iso, tz) => moment(iso, tz, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: undefined, minute: undefined, hourCycle: undefined });
export const clock = (iso, tz) => moment(iso, tz, { weekday: undefined, day: undefined, month: undefined, year: undefined, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const sameDay = (a, b, tz) => longDay(a, tz) === longDay(b, tz);

/** "in 5 days", "tomorrow", "in 3 hours", "today": how long until the event. */
export function countdown(iso) {
  const ms = Date.parse(iso) - Date.now();
  if (ms <= 0) return '';
  const days = Math.floor(ms / 86400000), hours = Math.floor(ms / 3600000);
  if (days >= 2) return t('cd_days', { n: days });
  if (days === 1) return t('cd_tomorrow');
  if (hours >= 1) return t('cd_hours', { n: hours });
  return t('cd_soon');
}

/** The ways to open a place on a map: only when pressed (nothing is asked to a map service before). */
function mapLinks(e) {
  const enc = encodeURIComponent, text = [e.place, e.address].filter(Boolean).join(', ');
  const at = e.lat != null && e.lng != null;
  return [
    ['map', 'OpenStreetMap', () => window.open(at ? `https://www.openstreetmap.org/?mlat=${e.lat}&mlon=${e.lng}#map=17/${e.lat}/${e.lng}` : `https://www.openstreetmap.org/search?query=${enc(text)}`, '_blank', 'noopener')],
    ['navigation', t('directions'), () => window.open(at ? `https://www.openstreetmap.org/directions?route=%3B${e.lat}%2C${e.lng}` : `https://www.openstreetmap.org/search?query=${enc(text)}`, '_blank', 'noopener')],
    '-',
    ['external-link', 'Google Maps', () => window.open(at ? `https://www.google.com/maps/search/?api=1&query=${e.lat},${e.lng}` : `https://www.google.com/maps/search/?api=1&query=${enc(text)}`, '_blank', 'noopener')],
    ['external-link', 'Apple Maps', () => window.open(at ? `https://maps.apple.com/?ll=${e.lat},${e.lng}&q=${enc(e.place || text)}` : `https://maps.apple.com/?q=${enc(text)}`, '_blank', 'noopener')],
  ];
}

/** The words of who invites: "Anna and Marco invite you". */
export const kicker = (e) => (e.hosts ? t('hosts_invite', { h: e.hosts }) : t('k_' + (e.theme?.kind || 'party')));

/** The invitation itself (the card on top of its page, and the preview of the editor). o: {preview} */
export function renderInvite(e, o = {}) {
  const th = e.theme || {}, tz = e.tz || 'UTC';
  const top = th.cover ? h('div.icover', h('img', { src: th.cover, alt: '', style: `object-position:50% ${th.coverY ?? 50}%` })) : h('div.ideco', h('span.ibadge', icon(kindIcon(th.kind))));
  const whenRow = e.starts ? h('div.irow.iwhen', icon('calendar-heart'), h('div', h('b', longDay(e.starts, tz)),
    h('span', clock(e.starts, tz) + (e.ends ? (sameDay(e.starts, e.ends, tz) ? ' – ' + clock(e.ends, tz) : ' – ' + longDay(e.ends, tz) + ', ' + clock(e.ends, tz)) : '')),
    tz !== Intl.DateTimeFormat().resolvedOptions().timeZone ? h('small.itz', t('time_in', { z: tz.replace(/_/g, ' ') })) : null)) : h('div.irow.iwhen.none', icon('calendar-heart'), h('span', t('date_tbd')));
  const left = e.starts && e.state !== 'cancelled' && e.settings?.countdown !== false ? countdown(e.starts) : '';
  const placeText = [e.place, e.address && e.address !== e.place ? e.address : ''].filter(Boolean);
  const whereRow = placeText.length ? h('div.irow.iwhere', icon('map-pin'), h('div', h('b', placeText[0]), placeText[1] ? h('span', placeText[1]) : null),
    o.preview ? null : dropBtn('map', t('open_map'), mapLinks(e), { text: true, caret: true, appearance: 'outline', size: 'sm', placement: 'bottom-end' })) : null;
  const w = e.weather;
  const weather = w ? (() => { const [ic, k] = weatherLook(w.code); return h('div.ichip.iweather', { title: t('weather_t') }, icon(ic), h('span', t(k)), w.max != null ? h('b', `${w.max}° / ${w.min}°`) : null, w.rain ? h('small', t('rain_p', { n: w.rain })) : null); })() : null;
  const parts = (e.parts || []).filter((p) => p.title || p.time);
  const timeline = parts.length ? h('ol.iparts', parts.map((p) => h('li', p.time ? h('span.ipt', clock(p.time, tz)) : null, h('div', h('b', p.title || ''), p.place || p.address ? h('small', [p.place, p.address].filter(Boolean).join(' – ')) : null,
    p.time && e.starts && !sameDay(p.time, e.starts, tz) ? h('small', longDay(p.time, tz)) : null)))) : null;
  const actions = o.preview || !e.starts || e.state === 'cancelled' ? null : h('div.iacts',
    btn(t('add_calendar'), { icon: 'calendar-plus', size: 'sm', appearance: 'outline', href: `api/?r=pub.ics&id=${e.id}` }),
    btn(t('share'), { icon: 'share-2', size: 'sm', appearance: 'outline', onclick: () => shareInvite(e) }));
  return h('article.icard.inv', top, h('div.iin',
    h('p.ikick', kicker(e)),
    h('h1.ititle', e.title || t('untitled')),
    h('div.iinfo', whenRow, whereRow),
    left || weather ? h('div.ichips', left ? h('div.ichip.icd', icon('hourglass'), h('span', left)) : null, weather) : null,
    e.descr ? richText(e.descr, 'div.idescr') : null,
    timeline, actions));
}

/** Sharing the invitation: the system's sheet where there is one, otherwise the link to copy. */
export async function shareInvite(e) {
  const url = shareLink(e.id), text = (e.title || t('untitled')) + (e.starts ? ' – ' + longDay(e.starts, e.tz) : '');
  if (navigator.share) { try { await navigator.share({ title: e.title, text, url }); return; } catch (x) { if (x?.name === 'AbortError') return; } }
  copyText(url, t('link_copied'));
}

const ANS = { yes: ['circle-check-big', 'a_yes'], maybe: ['circle-help', 'a_maybe'], no: ['circle-x', 'a_no'], wait: ['hourglass', 'a_wait'] };

export async function inviteScreen(root, id, linkToken = '') {
  scrollTo(0, 0);
  if (!root.firstElementChild?.classList.contains('skel-form')) put(root, skeleton('form')); // the start may have put it already
  let token = linkToken || myToken(id), r;
  try { r = await api('pub.event', undefined, { id, g: token }); } catch (e) {
    const sus = e.code === 'suspended'; // suspended by the administrators after a report (identity/moderation.php)
    put(root, h('div.ipage', h('main.iwrap', h('section.icard.iplain', empty(sus ? 'ban' : e.code === 'not_found' ? 'circle-x' : 'cloud-off', sus ? t('inv_suspended') : e.code === 'not_found' ? t('inv_missing') : errText(e), sus ? t('inv_suspended_t') : e.code === 'not_found' ? t('inv_missing_t') : '')))));
    return () => {};
  }
  let E = r.event, mine = r.mine, editing = !mine;
  if (!S.user) softLang(E.lang);
  const me = r.me;
  if (linkToken && mine) keepToken(id, linkToken); // the link of the email: remembered in this browser
  if (token && !mine && !linkToken) { keepToken(id, ''); token = ''; } // a secret that does not work any more
  document.title = (E.title || t('untitled')) + ' – SavInvites';
  document.body.classList.add('inviting');
  const page = applyLook(h('div.ipage'), E.theme), main = h('main.iwrap');
  const top = h('header.itop', installed() ? iconBtn('arrow-left', t('back'), () => (history.length > 1 ? history.back() : go('#/')), { class: 'iback' }) : null, h('a.ibrand', { href: './', title: 'SavInvites' }, h('img', { src: 'icons/favicon.svg', width: 22, height: 22, alt: '' }), h('span', 'Sav', h('b', 'Invites'))), h('div.spacer'),
    E.isHost ? btn(t('edit_invite'), { icon: 'pencil', size: 'sm', appearance: 'outline', href: '#/e/' + E.id }) : null, langButton());
  put(root, page);
  // «Report» (DSA): whoever has the link and is not a host (../../assets/savoffice/report.js, report.add of the API)
  const report = E.isHost ? null : reportButton(() => reportDialog({ what: E.title || t('untitled'), signedIn: !!me, send: (b) => api('report.add', { kind: 'event', id: E.id, ...b }) }));
  page.append(top, main, h('footer.ifoot', h('span', t('made_with'), ' ', h('a', { href: './' }, 'SavInvites')), h('a', { href: 'privacy.html' }, 'Privacy'), h('a', { href: 'terms.html' }, t('terms_c')), h('span.muted', t('never_passwords')), report));
  // suspended: only a host (who reads why in the editor) or an administrator reviewing a report gets here
  if (E.suspended) main.before(h('sav-alert.isus', { variant: 'danger', open: true }, icon('ban', { slot: 'icon' }), t('inv_suspended_look')));
  let stopAnim = () => {};
  // the celebration, at the moments the hosts chose (when it opens, when a guest says yes, both)
  const partyWhen = E.theme?.animWhen || 'both'; // not «when»: that name is the date formatter of i18n.js, used by the board
  const party = (at) => { if (partyWhen !== 'both' && partyWhen !== at) return; stopAnim(); stopAnim = celebrate(E.theme?.anim, E.theme?.color || '#c46778', animOpts(E.theme)); };

  // ---------------------------------------------------------------- the answer
  const rsvpBox = h('section.icard.irsvp', { id: 'rsvp' });
  const A = { answer: mine?.answer === 'wait' ? 'yes' : mine?.answer || '', name: mine?.name || me?.name || '', email: mine?.email || me?.email || '', adults: mine?.adults || 0, kids: mine?.kids || 0, note: mine?.note || '', answers: { ...(mine?.answers || {}) } };
  const set = E.settings;
  const errs = {};
  const showErr = (k, code) => { const n = errs[k]; if (!n) return; n.textContent = code ? t('err_' + code) : ''; n.hidden = !code; };
  const errLine = (k) => (errs[k] = h('p.qerr', { hidden: true, role: 'alert' }));

  function summary() {
    const [ic, k] = ANS[mine.answer];
    const withN = mine.adults + mine.kids;
    const link = shareLink(E.id) + inviteHash(E.id, token);
    return [h('div.imine.a-' + mine.answer, h('span.imic', icon(ic)), h('div', h('small', t('your_answer')), h('b', t(k + '_you')),
      mine.answer !== 'no' && withN ? h('span', t(withN === 1 ? 'with_person' : 'with_people', { n: withN })) : null, mine.answer === 'wait' ? h('span', t('wait_t')) : null)),
    h('div.iacts', E.state === 'open' || E.state === 'full' || E.state === 'draft' ? btn(t('change_answer'), { icon: 'pencil', onclick: () => { editing = true; drawRsvp(); } }) : null,
      token ? btn(t('my_link'), { icon: 'link', appearance: 'ghost', onclick: () => copyText(link, t('my_link_copied')) }) : null),
    token ? h('small.muted.ilinkhelp', t('my_link_t')) : null];
  }

  function form() {
    const choice = h('div.ichoice', { role: 'radiogroup', 'aria-label': t('your_answer') }, ['yes', 'maybe', 'no'].filter((k) => k !== 'maybe' || set.maybe).map((k) => {
      const b = h('button.ich.a-' + k + (A.answer === k ? '.on' : ''), { type: 'button', role: 'radio', 'aria-checked': String(A.answer === k), onclick: () => { A.answer = k; showErr('_answer', ''); drawRsvp(); } }, icon(ANS[k][0]), h('span', t(ANS[k][1])));
      return b;
    }));
    const going = A.answer === 'yes' || A.answer === 'maybe';
    const name = h('sav-input', { label: t('your_name'), value: A.name, maxlength: 80, autocomplete: 'name', required: true });
    name.addEventListener('input', () => { A.name = name.value; showErr('_name', ''); });
    const email = set.askEmail !== 'none' ? h('sav-input', { label: t(set.askEmail === 'required' ? 'your_email' : 'your_email_opt'), type: 'email', value: A.email, maxlength: 190, autocomplete: 'email', help: t('email_why') }) : null;
    email?.addEventListener('input', () => { A.email = email.value; showErr('_email', ''); });
    const stepper = (k, label, max) => { const n = h('sav-number-input', { label, value: A[k], min: 0, max, step: 1, size: 'sm' }); n.addEventListener('change', () => { A[k] = Math.max(0, Math.min(max, Math.round(+n.value || 0))); }); return n; };
    const company = going && (set.adults || set.kids) ? h('div.igrid2', set.adults ? stepper('adults', t('adults_with'), set.adults) : null, set.kids ? stepper('kids', t('kids_with'), set.kids) : null) : null;
    const qs = (set.questions || []).filter((q) => q.who === 'all' || going).map((q) => {
      const req = q.req && A.answer === 'yes';
      let c;
      if (q.t === 'short' || q.t === 'long') {
        c = h(q.t === 'long' ? 'sav-textarea' : 'sav-input', { label: q.title + (req ? ' *' : ''), value: A.answers[q.id] || '', maxlength: q.t === 'long' ? 2000 : 300, rows: q.t === 'long' ? 3 : null, resize: q.t === 'long' ? 'auto' : null });
        c.addEventListener('input', () => { A.answers[q.id] = c.value; showErr(q.id, ''); });
      } else if (q.t === 'single') {
        c = h('sav-radio-group', { label: q.title + (req ? ' *' : ''), value: A.answers[q.id] || '' }, q.opts.map((o) => h('sav-radio', { value: o.id }, o.label)));
        c.addEventListener('change', () => { A.answers[q.id] = c.value; showErr(q.id, ''); });
      } else {
        const picked = new Set(A.answers[q.id] || []);
        c = h('fieldset.imulti', h('legend', q.title), q.opts.map((o) => { const x = h('sav-checkbox', { checked: picked.has(o.id) || null }, o.label); x.addEventListener('change', () => { if (x.checked) picked.add(o.id); else picked.delete(o.id); A.answers[q.id] = [...picked]; }); return x; }));
      }
      return h('div.iq', c, errLine(q.id));
    });
    const note = set.note ? h('sav-textarea', { label: t('note_label'), value: A.note, rows: 2, resize: 'auto', maxlength: 1000, placeholder: t('note_ph') }) : null;
    note?.addEventListener('input', () => { A.note = note.value; });
    const hp = h('input.hp', { type: 'text', name: 'website', tabindex: -1, autocomplete: 'off', 'aria-hidden': 'true' }); // only machines fill it in
    const send = primary(t(mine ? 'save_answer' : 'send_answer'), { icon: 'send', size: 'lg', onclick: () => submit(hp.value) });
    const places = E.places != null && E.state === 'open' ? h('small.muted', E.places > 0 ? t('places_left', { n: E.places }) : set.waitlist ? t('places_none_wait') : '') : null;
    return [h('h2', t(mine ? 'change_answer' : 'will_you_come')), set.rsvpBy && E.state === 'open' ? h('p.muted', t('answer_by', { w: moment(set.rsvpBy, E.tz) })) : null, choice, errLine('_answer'),
      A.answer ? h('div.iform', h('div', name, errLine('_name')), email ? h('div', email, errLine('_email')) : null, company, qs, note, hp,
        h('div.iacts', send, mine ? btn(t('cancel'), { appearance: 'ghost', onclick: () => { editing = false; drawRsvp(); } }) : null, places)) : null];
  }

  async function submit(website) {
    if (!A.answer) return showErr('_answer', 'answer_pick');
    if (!A.name.trim()) return showErr('_name', 'answer_name');
    try {
      const res = await api('pub.rsvp', { id: E.id, answer: A.answer, name: A.name, email: A.email, adults: A.adults, kids: A.kids, note: A.note, answers: A.answers, g: token || undefined, website });
      token = res.token || token;
      if (res.token) keepToken(E.id, res.token);
      mine = res.mine;
      E = { ...E, ...res.event, isHost: E.isHost };
      editing = false;
      drawAll();
      rsvpBox.scrollIntoView({ behavior: 'smooth', block: 'start' });
      if (res.answer === 'yes') party('yes');
      toast(t(res.answer === 'wait' ? 'sent_wait' : res.changed ? 'answer_changed' : 'answer_sent'), res.answer === 'wait' ? 'warning' : 'success');
    } catch (e) {
      if (e.data?.field) { showErr(e.data.field, e.code); (errs[e.data.field]?.previousElementSibling || errs[e.data.field])?.scrollIntoView?.({ behavior: 'smooth', block: 'center' }); return; }
      if (e.code === 'csrf') return toast(t('err_csrf'), 'danger');
      fail(e);
    }
  }

  function drawRsvp() {
    const closedWhy = { cancelled: ['ban', 'st_cancelled', 'cancelled_t'], past: ['party-popper', 'st_past', 'past_t'], closed: ['door-closed', 'st_closed', 'closed_t'], full: ['users', 'st_full', 'full_t'] }[E.state];
    if (closedWhy && !(mine && !editing)) {
      if (E.state === 'full' && mine) { put(rsvpBox, form()); return; }
      put(rsvpBox, h('div.istop', icon(closedWhy[0]), h('div', h('b', t(closedWhy[1])), h('span', t(closedWhy[2], { w: set.rsvpBy ? moment(set.rsvpBy, E.tz) : '' })))), mine ? summary() : null);
      return;
    }
    put(rsvpBox, mine && !editing ? summary() : form());
  }

  // ---------------------------------------------------------------- who is coming
  const guestsBox = h('section.icard.iguests');
  function drawGuests() {
    if (!E.counts || (!E.counts.yes && !E.counts.maybe)) { guestsBox.hidden = true; return; }
    guestsBox.hidden = false;
    put(guestsBox, h('h2', t('who_comes')), h('div.icounts', h('div', h('strong', String(E.counts.heads)), h('small', t(E.counts.heads === 1 ? 'person_coming' : 'people_coming'))),
      E.counts.maybe ? h('div', h('strong', String(E.counts.maybe)), h('small', t('maybe_n'))) : null),
    E.guests?.length ? h('div.inames', E.guests.map((g) => h('span.iname.a-' + g.answer, { title: t(ANS[g.answer][1]) }, g.name, g.with ? h('em', '+' + g.with) : null))) : null);
  }

  // ---------------------------------------------------------------- things to bring
  const bringBox = h('section.icard.ibring');
  function drawBring() {
    if (!set.bring || !E.items?.length) { bringBox.hidden = true; return; }
    bringBox.hidden = false;
    const can = mine && mine.answer !== 'no' && E.state !== 'cancelled' && E.state !== 'past';
    const take = async (it, qty) => { try { const res = await api('pub.claim', { id: E.id, g: token || undefined, item: it.id, qty }); E.items = res.items; drawBring(); } catch (e) { fail(e); } };
    put(bringBox, h('h2', set.bringTitle || t('bring_title')), set.bringHide ? h('p.muted.small', t('bring_hidden_t')) : null,
      h('ul.ilist', E.items.map((it) => {
        const left = it.qty - it.taken, full = left <= 0;
        const names = it.by?.length ? h('small', it.by.map((b) => b.name + (b.qty > 1 ? ' ×' + b.qty : '')).join(', ')) : null;
        const ctl = !can ? null : it.mine ? h('div.prow', btn('', { icon: 'minus', size: 'sm', appearance: 'outline', label: t('bring_less'), onclick: () => take(it, it.mine - 1) }), h('b.imy', String(it.mine)),
          left > 0 ? btn('', { icon: 'plus', size: 'sm', appearance: 'outline', label: t('bring_more'), onclick: () => take(it, it.mine + 1) }) : null)
          : full ? h('sav-badge', { variant: 'success', appearance: 'soft', pill: true }, icon('check'), ' ', t('bring_done')) : btn(t('bring_i'), { icon: 'hand-heart', size: 'sm', onclick: () => take(it, 1) });
        return h('li' + (full ? '.full' : ''), h('div.grow', h('div.prow', h('b', it.label), it.link ? h('a.ilink', { href: it.link, target: '_blank', rel: 'noopener nofollow', title: t('open_link') }, icon('external-link')) : null),
          h('div.ibar', h('i', { style: `width:${Math.min(100, (100 * it.taken) / it.qty)}%` })), h('small.muted', t('bring_count', { a: it.taken, b: it.qty })), names), ctl);
      })), !mine ? h('p.muted.small', t('bring_answer_first')) : null);
  }

  // ---------------------------------------------------------------- board
  const boardBox = h('section.icard.iboard');
  function drawBoard() {
    const posts = E.posts || [];
    const canWrite = set.board && mine && E.state !== 'cancelled';
    if (!posts.length && !canWrite) { boardBox.hidden = true; return; }
    boardBox.hidden = false;
    let compose = null;
    if (canWrite) {
      const ta = h('sav-textarea', { rows: 2, resize: 'auto', maxlength: 1000, placeholder: t('board_ph', { n: mine.name }), 'aria-label': t('board_write') });
      const hp = h('input.hp', { type: 'text', tabindex: -1, autocomplete: 'off', 'aria-hidden': 'true' });
      compose = h('div.icompose', ta, hp, btn(t('board_send'), { icon: 'send', size: 'sm', onclick: async () => { if (!ta.value.trim()) return; const res = await api('pub.post', { id: E.id, g: token || undefined, body: ta.value, website: hp.value }); E.posts = res.posts; drawBoard(); } }));
    }
    put(boardBox, h('h2', t('board')), compose, posts.length ? h('ul.iposts', posts.map((p) => h('li' + (p.host ? '.host' : ''),
      h('div.iph', p.host ? h('span.ihost', icon('megaphone'), t('from_hosts')) : null, h('b', p.name), h('small.muted', when(p.when)), h('span.spacer'),
        !p.host && mine && p.guest === mine.id ? btn('', { icon: 'trash', size: 'sm', appearance: 'ghost', label: t('delete'), onclick: async () => { const res = await api('pub.post.delete', { id: E.id, g: token || undefined, post: p.id }); E.posts = res.posts; drawBoard(); } }) : null),
      richText(p.body)))) : h('p.muted.small', t('board_empty')));
  }

  function drawAll() {
    const banners = [
      E.isHost && E.status === 'draft' ? h('sav-alert.ibanner', { variant: 'warning', appearance: 'soft' }, icon('eye', { slot: 'icon' }), t('host_draft'), ' ', h('a', { href: '#/e/' + E.id }, t('edit_invite'))) : null,
      E.isHost && E.status !== 'draft' ? h('sav-alert.ibanner', { variant: 'neutral', appearance: 'soft' }, icon('eye', { slot: 'icon' }), t('host_view'), ' ', h('a', { href: '#/g/' + E.id }, t('see_guests'))) : null,
      E.state === 'cancelled' ? h('sav-alert.ibanner', { variant: 'danger', appearance: 'soft' }, icon('ban', { slot: 'icon' }), t('cancelled_banner')) : null,
    ];
    put(main, banners, renderInvite(E), rsvpBox, guestsBox, bringBox, boardBox);
    drawRsvp(); drawGuests(); drawBring(); drawBoard();
  }
  drawAll();
  // the little celebration when it opens (once per visit of this invitation), not over a cancelled or past one
  if (!['cancelled', 'past'].includes(E.state) && !sessionStorage.getItem('savinvites-seen-' + id)) { try { sessionStorage.setItem('savinvites-seen-' + id, '1'); } catch { /* private */ } setTimeout(() => party('open'), 350); }
  return () => { stopAnim(); document.body.classList.remove('inviting'); };
}
