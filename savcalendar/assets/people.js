/**
 * Other people: the guests of an event and the people a calendar is shared with (lib/people.php on the server).
 *
 * Guests: anyone with an email address. They get an invitation by email that their own calendar (Gmail, Outlook, Apple…)
 * understands, and a page where they answer yes, maybe or no; the answers come back here. Sharing: a calendar of one's
 * own, to see it, to add events or also to change them, by email, by its link or by single-use links; as a document of
 * SavDocuments (share.js there).
 */
import { btn, confirm, copyText, dialog, errText, face, fail, h, icon, put, select, toast } from './ui.js';
import { t, when } from './i18n.js';
import { S, api, calById } from './store.js';
import { confirmRemove, shareLevels } from '../../assets/savoffice/levels.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';

// the permissions of SavOffice (the ones of SavDrive): the same names and words in every app, each with what it allows.
// A calendar: Read only (view), Comment (comment: Read only, and the comments on the events), Add only (add: new events,
// and the ones the person made) and Write (edit). The link of a calendar (anyone with it) has no Comment: L_LINK
export const CAL_LEVELS = { view: 'read', comment: 'comment', add: 'add', edit: 'write' };
export const L = shareLevels(CAL_LEVELS);
const L_LINK = shareLevels({ view: 'read', add: 'add', edit: 'write' });
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const STATUS_ICON = { accepted: 'circle-check', tentative: 'circle-help', declined: 'circle-x', 'needs-action': 'clock' };
/** A small button for a row that goes away when it is pressed: no tooltip (it would try to open on a removed row). */
const rowBtn = (name, label, onclick) => h('sav-button', { icon: name, label, title: label, appearance: 'ghost', variant: 'neutral', square: true, size: 'sm', onclick: () => Promise.resolve(onclick()).catch(fail) });

// ------------------------------------------------------------------ the guests of an event

/** "4 guests · 2 yes, 1 maybe, 1 no" */
export function guestsSummary(list) {
  const n = (s) => list.filter((g) => g.status === s).length;
  const parts = [['accepted', 'g_yes_n'], ['tentative', 'g_maybe_n'], ['declined', 'g_no_n'], ['needs-action', 'g_wait_n']].filter(([s]) => n(s)).map(([s, k]) => t(k, { n: n(s) }));
  return `${t(list.length === 1 ? 'guests_1' : 'guests_n', { n: list.length })} · ${parts.join(', ')}`;
}

/** The guests in the detail of an event: who, their answer and their note. */
export function guestsList(list) {
  return h('ul.glist', list.map((g) => h('li.ginv', face(g.name || g.email, null, 28),
    h('div.pinfo', h('b', g.name || g.email), h('small', g.name ? g.email : ''), g.note ? h('small.gnote', '“' + g.note + '”') : null),
    h('span.gst.' + g.status, { title: g.answered ? when(g.answered) : '' }, icon(STATUS_ICON[g.status] || 'clock'), ' ', t('gs_' + g.status)))));
}

/**
 * The guests in the editor: an address (or several, separated by commas or spaces) and Enter; each one can be taken
 * away. value(): [{email, name}]. The organizer is whoever owns the calendar (not on the list).
 */
export function guestsField(initial = []) {
  let list = initial.map((g) => ({ email: g.email, name: g.name || '', status: g.status }));
  const input = h('sav-input', { type: 'email', inputmode: 'email', label: t('guests'), placeholder: t('guests_add_ph'), 'aria-label': t('guests_add'), class: 'grow' }, icon('user-plus', { slot: 'prefix' }));
  const chips = h('div.gchips');
  const note = h('small.muted.gnote2');
  const draw = () => {
    put(chips, list.map((g) => h('span.gchip', { title: g.email }, g.status ? icon(STATUS_ICON[g.status], { class: 'gs ' + g.status, label: t('gs_' + g.status) }) : icon('mail'), h('span', g.name || g.email),
      rowBtn('x', t('remove') + ' ' + g.email, () => { list = list.filter((x) => x !== g); draw(); }))));
    note.textContent = list.length ? t(initial.length ? 'guests_note_edit' : 'guests_note') : '';
  };
  const take = (quiet) => {
    const parts = String(input.value || '').split(/[\s,;]+/).map((x) => x.trim().toLowerCase()).filter(Boolean);
    const bad = parts.filter((x) => !EMAIL.test(x));
    for (const p of parts) if (EMAIL.test(p) && !list.some((g) => g.email === p) && p !== String(S.user?.email || '').toLowerCase()) list.push({ email: p, name: '' });
    input.value = bad.join(' ');
    if (bad.length && !quiet) toast(t('err_bad_email'), 'danger');
    draw();
  };
  input.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); take(); } });
  input.addEventListener('change', () => take());
  draw();
  const el = h('div.gfield', h('div.prow.end', input, btn(t('add'), { onclick: () => take() })), chips, note);
  // on saving: what is still typed is added; what is not an address stops the saving (the dialog says why)
  return { el, value: () => { take(true); if (String(input.value || '').trim()) { input.focus(); throw Object.assign(new Error(), { code: 'bad_email' }); } return list.map((g) => ({ email: g.email, name: g.name })); } };
}

// ------------------------------------------------------------------ sharing a calendar of one's own

/**
 * The window of the sharing, the same as in SavDocuments (share.js there): the people (with the email, the schedule of
 * the access and writing until a time), the general access (only the people added, or anyone with the link, with its
 * permission: whoever has no account only reads it, on a page and in other calendars) and single-use links.
 * onchange(state): {shares, link, links} after every change (the side shows how it is shared).
 */
export async function shareDialog(c, onchange) {
  const body = h('div.share', skeleton('rows', { n: 3, head: false }));
  // «Done» is a neutral outline: the one solid button of the window is «Share» (one solid per window)
  const dlg = dialog({ title: L.title(c.name), width: '38rem', cls: 'sharedlg', body, actions: [{ label: t('done') }] });
  const call = (r, b) => api(r, { id: c.id, ...b }).then((d) => { draw(d); onchange?.(d); return d; }).catch(fail);
  const me = S.user || {}, md = { size: 'md' };
  const roleSel = (value, onChange, o = {}) => L.select(value, onChange, { 'aria-label': t('share_role'), class: 'rolesel', ...o });
  let fresh = null;
  const live = (l) => !l.used && new Date(l.expires) > new Date();
  function draw(d) {
    const link = d.link || { role: 'none' }, links = d.links || [];
    dlg.setAttribute('label', L.title(c.name, d.shares.length + (link.role !== 'none' ? 1 : 0) + links.filter(live).length)); // the same words in every app
    const off = d.suspended; // suspended by the administrators: nothing new can be shared until they restore it
    // «People»: the email, the permission and «Share», the email of the invitation (or not: it waits in their SavCalendar)
    // and the schedule (the invitation and its email come at the start), as in every app
    const form = off ? null : L.people(async (v) => { const x = await call('cal.share.add', v); if (x) toast(L.added(v), 'success'); return x; }, { select: roleSel('view', null, md) });
    // who: a share already made (share) or who waits for the start of theirs (plan)
    const who = (p) => (p.plan ? { plan: p.id } : { share: p.id });
    // when the share starts (for who waits) and ends
    const span = (p) => L.window(p, async (w) => { const x = await call('cal.share.window', { ...who(p), ...w }); if (!x) throw new Error('window'); toast(t('saved'), 'success'); });
    // who can change events can do it until a time: then they only read (writing for a time)
    const until = (p) => (p.expired ? null : L.until(p, async (iso) => { const x = await call('cal.share.until', { ...who(p), until: iso }); if (!x) throw new Error('until'); toast(t('saved'), 'success'); }));
    const person = (p) => h('div.person', face(p.name || p.email, null, 34),
      h('div.pinfo', h('b', p.name || p.email, L.waiting(p)), h('small', p.plan ? p.email : p.accepted ? (p.name ? p.email : t('share_accepted')) : t('share_pending')), span(p), until(p)),
      roleSel(p.role, (v) => call('cal.share.role', { ...who(p), role: v }).then((x) => x && toast(t('saved'), 'success'))),
      p.accepted || p.plan ? null : rowBtn('send', t('share_resend'), () => call('cal.share.add', { email: p.email, role: p.role, resend: true }).then((x) => x && toast(t('share_sent'), 'success'))),
      // asked first with the window of SavOffice (the same in every app). Not undoable: adding them again sends a new invitation to accept
      rowBtn('x', L.word('rm_title'), async () => { if (await confirmRemove(p.name || p.email, c.name)) call('cal.share.remove', who(p)); }));

    // general access: only the people added, or anyone with the link (without an account: read only, on a page)
    const access = h('sav-radio-group', { value: link.role === 'none' ? 'private' : 'link', class: 'access', 'aria-label': t('sh_general'), disabled: off ? true : null },
      h('sav-radio', { value: 'private' }, h('span.acc', icon('lock'), h('span', h('b', t('v_private')), h('small', t('v_private_t'))))),
      h('sav-radio', { value: 'link' }, h('span.acc', icon('globe'), h('span', h('b', t('v_link')), h('small', t('v_link_t'))))));
    access.addEventListener('change', () => call('cal.share.link', { role: access.value === 'link' ? 'view' : 'none' }));
    const linkRole = L_LINK.select(link.role === 'none' ? 'view' : link.role, (v) => call('cal.share.link', { role: v }), { 'aria-label': t('share_role'), class: 'rolesel', ...md });
    const general = h('section', h('h3', t('sh_general')), access,
      link.url ? [h('div.prow.lr', h('span', t('sh_anyone')), linkRole),
        h('div.linkrow', h('code', link.url), btn(t('copy_link'), { icon: 'link', size: 'sm', appearance: 'outline', onclick: () => copyText(link.url, t('link_copied')) })),
        h('div.prow', btn(t('link_new'), { icon: 'refresh-cw', size: 'sm', appearance: 'ghost', title: t('link_new_t'), onclick: async () => { if (await confirm(t('link_new'), t('link_new_t'), t('link_new'), false)) call('cal.share.link', { role: link.role, reset: true }); } }))] : null);

    // single-use links: as many as needed, each with an optional name
    const label = h('sav-input', { placeholder: t('once_label'), maxlength: 60, 'aria-label': t('once_label'), class: 'grow' }), once = roleSel('view', null, { ...md, class: 'rolesel narrow' });
    const hours = select(null, [['1', t('exp_h1')], ['24', t('exp_h24')], ['168', t('exp_d7')], ['720', t('exp_d30')]], '168', null, { ...md, 'aria-label': t('once_lasts'), class: 'rolesel narrow' });
    label.addEventListener('keydown', (e) => e.stopPropagation());
    const make = async () => { const r = await call('cal.invite.create', { role: once.value, hours: +hours.value, label: label.value.trim() }); if (r) { fresh = r.url; draw(r); } };
    const linkRow = (l) => {
      const dead = !live(l);
      return h('div.person.lnk' + (dead ? '.dead' : ''), h('span.lic', icon(l.used ? 'circle-check' : 'timer')), h('div.pinfo', h('b', l.label || L.name(l.role)), h('small', l.used ? t('once_used', { name: l.by || '—', when: when(l.used) }) : dead ? t('once_dead') : t('once_until', { when: new Date(l.expires).toLocaleString() }), ' · ', L.name(l.role))),
        rowBtn('x', t('remove'), async () => { if (await confirmRemove('', c.name, { link: true })) await call('cal.invite.remove', { link: l.id }); }));
    };
    put(body,
      off ? h('sav-alert', { variant: 'danger', appearance: 'soft' }, icon('ban', { slot: 'icon' }), h('b', t('suspended_cal')), ' ', t('suspended_share'), off.note ? h('div', '“' + off.note + '”') : null) : h('p.muted', t('share_t')),
      form?.el,
      h('div.plist', h('div.person', face(me.name || me.email || '?', null, 34), h('div.pinfo', h('b', me.name || me.email), h('small', me.email || '')), L.owner()), d.shares.map(person)),
      L.help(),
      general,
      off ? null : h('section', h('h3', t('once_title')), h('p.muted', t('once_text')), h('div.prow.inv', label, once, hours, btn(t('create'), { onclick: make })),
        fresh ? h('sav-alert', { variant: 'success', heading: t('once_ready') }, h('div.linkrow', h('code', fresh), btn(t('copy'), { size: 'sm', icon: 'link', onclick: () => copyText(fresh, t('link_copied')) })), h('small', t('once_note'))) : null,
        links.map(linkRow)),
      h('sav-alert', { variant: 'neutral', appearance: 'soft' }, icon('info', { slot: 'icon' }), t('share_how')));
  }
  try { draw(await api('cal.share.list', undefined, { id: c.id })); } catch (e) { put(body, h('sav-alert', { variant: 'danger' }, errText(e))); }
}

// ------------------------------------------------------------------ a calendar shared with this account

/** A link of an email (#/share/<token>): what it is, then accept or say no. */
export async function shareLink(token, done) {
  let r;
  try { r = (await api('cal.share.peek', undefined, { token })).share; } catch (e) { fail(e); return; }
  if (r.state === 'own') { toast(t('share_is_own'), 'neutral'); return; }
  if (r.state === 'mine') { toast(t('share_already'), 'neutral'); return; }
  if (r.state === 'taken') { dialog({ title: t('share_title_in'), width: '26rem', body: h('p', t('err_share_taken')), actions: [{ label: t('close'), primary: true }] }); return; }
  invitation({ token, name: r.name, owner: r.owner, role: r.role, color: r.color, email: r.email }, done);
}

/** Accept or say no to a calendar shared with this account (from the link, or from the side of the calendar). */
export function invitation(x, done) {
  const other = x.email && S.user?.email && x.email.toLowerCase() !== S.user.email.toLowerCase();
  dialog({ title: t('share_title_in'), width: '28rem',
    body: h('div.form', h('div.prow', h('i.cdot.big', { style: `--c:${x.color || '#c93a2f'}` }), h('div.pinfo', h('b', x.name), h('small', t(x.role === 'edit' ? 'share_in_edit' : x.role === 'add' ? 'share_in_add' : x.role === 'comment' ? 'share_in_comment' : 'share_in_view', { who: x.owner })))),
      other ? h('sav-alert', { variant: 'warning', appearance: 'soft' }, icon('circle-alert', { slot: 'icon' }), t('share_other_email', { email: x.email })) : null),
    actions: [
      { label: t('share_decline'), run: async () => { await api('cal.share.decline', { token: x.token }); S.invites = (S.invites || []).filter((i) => i.token !== x.token); toast(t('share_declined'), 'neutral'); done?.(); } },
      { label: t('share_accept'), primary: true, icon: 'check', run: async () => {
        const r = await api('cal.share.accept', { token: x.token });
        if (!calById(r.calendar.id)) S.calendars.push(r.calendar);
        S.invites = (S.invites || []).filter((i) => i.token !== x.token);
        toast(t('share_added', { name: r.calendar.name }), 'success');
        done?.();
      } }] });
}
