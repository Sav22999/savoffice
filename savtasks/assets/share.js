/**
 * Sharing a list (as in SavDocuments: people with a permission, writing until a time and access on a schedule, general
 * access, single-use links), built on the permissions of SavOffice (../../assets/savoffice/levels.js); and reporting a
 * list of someone else (../../assets/savoffice/report.js). The server is lib/share.php and the routes share.*, invite.*.
 */
import { btn, copyText, dialog, errText, face, fail, h, icon, iconBtn, put, select, toast } from './ui.js';
import { t, when } from './i18n.js';
import { S, api, listById } from './store.js';
import { confirmRemove, shareLevels, DOC_LEVELS } from '../../assets/savoffice/levels.js';
import { reportDialog } from '../../assets/savoffice/report.js';
import { syncSoon } from './together.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';

// the permissions of SavOffice (the ones of SavDrive): Read only, Comment and Write, each with what it allows
const L = shareLevels(DOC_LEVELS);
const roleSel = (value, onChange, o = {}) => L.select(value, onChange, { 'aria-label': t('a_access'), class: 'rolesel', ...o });
const HOURS = () => [['1', t('exp_h1')], ['24', t('exp_h24')], ['168', t('exp_d7')], ['720', t('exp_d30')]];
/** «Share» or, once somebody (or the link) has it, «Manage sharing»: the words of the button of a list. */
export const shareTitle = (l) => L.title(l.name, l.shared ? 1 : 0);
export const roleName = (role) => L.name(role);
export const roleText = (role) => L.text(role, { you: true });

/** The window of the sharing of an own list. after(): the list changed (shared or not any more). */
export async function shareDialog(l, after) {
  const body = h('div.share', skeleton('panel', { n: 5 }));
  // «Done» is a neutral outline: the one solid button of the window is «Share» (one solid per window)
  const dlg = dialog({ title: L.title(l.name), width: '38rem', cls: 'sharedlg', body, actions: [{ label: t('done') }] });
  const link = `${location.origin}${location.pathname}#/l/${l.id}`, md = { size: 'md' };
  let fresh = null;
  // how many have it (the title of the window, and whether the list is shared now)
  const named = (d) => {
    const n = d.people.filter((p) => !p.expired).length + (d.visibility === 'link' ? 1 : 0) + (d.links || []).filter((x) => !x.used && new Date(x.expires) > new Date()).length;
    dlg.setAttribute('label', L.title(l.name, n));
    const was = !!l.shared;
    l.shared = d.people.some((p) => !p.expired) || d.visibility === 'link';
    l.visibility = d.visibility; l.linkRole = d.linkRole;
    if (was !== l.shared || l.shared) after?.();
  };
  const call = (r, b) => api(r, { list: l.id, ...b }).then((d) => { draw(d); syncSoon(); return d; }).catch((e) => { fail(e); return null; });

  function draw(d) {
    named(d);
    // «People»: the email, the permission and «Share», the email to the person (or not) and the schedule, as in every app
    const form = L.people(async (v) => { const r = await call('share.add', v); if (r) toast(L.added(v), 'success'); return r; }, { select: roleSel('viewer', null, md) });
    // who can write can do it until a time: then they only read (writing for a time)
    const until = (p) => L.until(p, async (iso) => { const r = await call('share.until', { id: p.id, plan: p.plan, until: iso }); if (!r) throw new Error('until'); toast(t('settings_saved'), 'success'); });
    // when the access starts (for who waits: p.plan) and ends
    const span = (p) => L.window(p, async (w) => { const r = await call('share.window', { id: p.id, plan: p.plan, ...w }); if (!r) throw new Error('window'); toast(t('settings_saved'), 'success'); });
    const person = (p, owner) => h('div.person', face(p.name || p.email, null, 34), h('div.pinfo', h('b', p.name || p.email, L.waiting(p)), h('small', p.pending ? t('pending') : p.email), owner ? null : span(p), owner || p.expired ? null : until(p)),
      owner ? L.owner() : roleSel(p.role, (v) => call('share.role', { id: p.id, plan: p.plan, role: v }).then((r) => { if (r) toast(t('settings_saved'), 'success'); })),
      owner ? null : iconBtn('x', L.word('rm_title'), () => remove(p)));

    // asked first; then it can be taken back from the message: the same person with the same permission (and end of the
    // writing, if still to come), without the email of the invitation again
    async function remove(p) {
      const who = p.name || p.email;
      if (!(await confirmRemove(who, l.name))) return;
      if (!(await call('share.remove', { id: p.id, plan: p.plan }))) return;
      if (p.expired) return; // who had it until an end now past: nothing to give back
      const ended = p.ended || (p.until && new Date(p.until) <= new Date()), soon = (iso) => (iso && new Date(iso) > new Date() ? iso : '');
      const undo = btn(t('undo'), { size: 'sm', appearance: 'ghost', onclick: async () => {
        // who waited waits again (with the email at the start, if chosen); who was in keeps the end of the access still to come
        try { const r = await api('share.add', { list: l.id, email: p.email, role: ended ? 'viewer' : p.role, until: !ended && p.until ? p.until : '', notify: !!(p.plan && p.notify), starts: p.plan ? soon(p.starts) : '', ends: soon(p.ends) }); if (body.isConnected) draw(r); else named(r); } catch (e) { fail(e); }
      } });
      toast(t('u_people_off', { who, name: l.name }), 'neutral', { action: undo });
    }

    // general access: only the people added, or anyone with the link (signed in)
    const access = h('sav-radio-group', { value: d.visibility, class: 'access', 'aria-label': t('sh_general') },
      h('sav-radio', { value: 'private' }, h('span.acc', icon('lock'), h('span', h('b', t('v_private')), h('small', t('v_private_t'))))),
      h('sav-radio', { value: 'link' }, h('span.acc', icon('globe'), h('span', h('b', t('v_link')), h('small', t('v_link_t'))))));
    access.addEventListener('change', () => call('share.visibility', { visibility: access.value, role: d.linkRole }));
    const linkRole = roleSel(d.linkRole, (v) => call('share.visibility', { visibility: 'link', role: v }));

    // single-use links: as many as needed, each with an optional name
    const label = h('sav-input', { placeholder: t('once_label'), maxlength: 60, 'aria-label': t('once_label'), class: 'grow' }), once = roleSel('viewer', null, { ...md, class: 'rolesel narrow' }), hours = select(null, HOURS(), '168', null, { ...md, 'aria-label': t('once_lasts'), class: 'rolesel narrow' });
    const make = async () => { const r = await call('invite.create', { role: once.value, hours: +hours.value, label: label.value.trim() }); if (r) { fresh = r.url; draw(r); } };
    const linkRow = (x) => {
      const dead = x.used || new Date(x.expires) < new Date();
      return h('div.person.lnk' + (dead ? '.dead' : ''), h('span.lic', icon(x.used ? 'circle-check' : 'timer')), h('div.pinfo', h('b', x.label || L.name(x.role)), h('small', x.used ? t('once_used', { name: x.by || '—', when: when(x.used) }) : dead ? t('once_dead') : t('once_until', { when: new Date(x.expires).toLocaleString() }), ' · ', L.name(x.role))),
        iconBtn('x', t('remove'), async () => { if (await confirmRemove('', l.name, { link: true })) await call('invite.remove', { id: x.id }); }));
    };

    put(body,
      form.el,
      h('div.plist', person(d.owner, true), d.people.map((p) => person(p))),
      L.help(),
      h('p.muted.small.shnote', icon('lock'), ' ', t('sh_private_bits')),
      h('section', h('h3', t('sh_general')), access, d.visibility === 'link' ? h('div.prow.lr', h('span', t('sh_anyone')), linkRole) : null, h('div.linkrow', h('code', link), btn(t('copy_link'), { icon: 'link', size: 'sm', appearance: 'outline', onclick: () => copyText(link, t('link_copied')) }))),
      h('section', h('h3', t('once_title')), h('p.muted', t('once_text')), h('div.prow.inv', label, once, hours, btn(t('create'), { onclick: make })),
        fresh ? h('sav-alert', { variant: 'success', heading: t('once_ready') }, h('div.linkrow', h('code', fresh), btn(t('copy'), { size: 'sm', icon: 'link', onclick: () => copyText(fresh, t('link_copied')) })), h('small', t('once_note'))) : null,
        (d.links || []).map(linkRow)));
  }
  try { draw(await api('share.get', undefined, { list: l.id })); } catch (e) { put(body, h('sav-alert', { variant: 'danger' }, errText(e))); }
}

/** «Report» a list of someone else (the administrators of SavOffice review it). */
export function reportList(l) {
  reportDialog({ send: (b) => api('report.add', { kind: 'list', id: l.id, ...b }).catch((e) => { throw new Error(errText(e)); }), signedIn: !!S.user, what: l.name });
}

/** A single-use link opened: the account gets into the list and it opens. */
export async function acceptInvite(token, go) {
  try {
    const r = await api('invite.accept', { token });
    toast(t('invite_ok'), 'success');
    go('#/l/' + r.list);
  } catch (e) {
    toast(e.code === 'token_invalid' ? t('err_token_invalid') : errText(e), 'danger');
    go('#/today');
  }
}

/** Who it is with, for the head of a list of someone else: the owner, and what the account may do there. */
export function sharedBy(l) {
  if (!l || !l.role || l.role === 'owner') return null;
  return h('span.sharedby', { title: roleText(l.role) }, face(l.owner || '?', null, 20), h('span', t(l.review ? 'review_of' : 'shared_by', { name: l.owner || '' })), h('sav-badge', { pill: true, size: 'sm', appearance: 'soft', variant: l.role === 'editor' ? 'primary' : 'neutral' }, roleName(l.role)));
}

