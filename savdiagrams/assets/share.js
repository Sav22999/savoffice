/**
 * Sharing a diagram, as in SavDocuments: people by email with a permission (Read only or Write, writing until a time,
 * access on a schedule), general access (only the people added, or anyone with the link) and single-use links. The
 * permissions are the ones of SavOffice (../../assets/savoffice/levels.js): viewer = Read only, commenter = Comment,
 * editor = Write.
 */
import { btn, copyText, dialog, errText, face, fail, h, icon, iconBtn, put, select, toast } from './ui.js';
import { t, when } from './i18n.js';
import { api } from './store.js';
import { confirmRemove, shareLevels, DOC_LEVELS } from '../../assets/savoffice/levels.js';
import { did } from '../../assets/savoffice/undo.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';

const L = shareLevels(DOC_LEVELS);
const roleSel = (value, onChange, o = {}) => L.select(value, onChange, { 'aria-label': t('sh_access'), class: 'rolesel', ...o });
const HOURS = () => [['1', t('exp_h1')], ['24', t('exp_h24')], ['168', t('exp_d7')], ['720', t('exp_d30')]];

/** W: {id, title} of the diagram (from the editor or from the home); onChange(numberOfPeopleAndLinks) after each change. */
export async function shareDialog(W) {
  const { id } = W, title = W.title || '';
  const body = h('div.share', skeleton('panel', { n: 6 }));
  // «Done» is a neutral outline: the one solid button of the window is «Share» (one solid per window)
  const dlg = dialog({ title: L.title(title), width: '38rem', cls: 'sharedlg', body, actions: [{ label: t('done') }] });
  const count = (d) => d.people.length + (d.visibility === 'link' ? 1 : 0) + (d.links || []).filter((l) => !l.used && new Date(l.expires) > new Date()).length;
  const link = `${location.origin}${location.pathname}?d=${id}`, md = { size: 'md' };
  let fresh = null;
  const call = (r, b) => api(r, { id, ...b }).then((d) => { draw(d); return d; }).catch(fail);

  function draw(d) {
    // «Share» or, once somebody (or a link) has it, «Manage sharing»
    dlg.setAttribute('label', L.title(title, count(d)));
    W.onChange?.(d);
    // «People»: the email, the permission and «Share», the email to the person (or not) and the schedule, as in every app
    const form = L.people(async (v) => { const r = await call('share.add', v); if (r) toast(L.added(v), 'success'); return r; }, { select: roleSel('viewer', null, md) });
    // who can write can do it until a time: then they only look
    const until = (p) => L.until(p, async (iso) => { const r = await call('share.until', { person: p.id, plan: p.plan, until: iso }); if (!r) throw new Error('until'); toast(t('settings_saved'), 'success'); });
    // when the access starts (for who waits: p.plan) and ends
    const span = (p) => L.window(p, async (w) => { const r = await call('share.window', { person: p.id, plan: p.plan, ...w }); if (!r) throw new Error('window'); toast(t('settings_saved'), 'success'); });
    const person = (p, owner) => h('div.person', face(p.name || p.email, null, 34), h('div.pinfo', h('b', p.name || p.email, L.waiting(p)), h('small', p.pending ? t('sh_pending') : p.email), owner ? null : span(p), owner || p.expired ? null : until(p)),
      owner ? L.owner() : roleSel(p.role, (v) => call('share.role', { person: p.id, plan: p.plan, role: v }).then(() => toast(t('settings_saved'), 'success'))),
      owner ? null : iconBtn('x', L.word('rm_title'), () => remove(p)));

    // asked first; then it can be taken back («Recent actions»): the same person with the same permission (and end of the
    // writing, if still to come), without the email of the invitation again
    async function remove(p) {
      const who = p.name || p.email;
      if (!(await confirmRemove(who, title))) return;
      if (!(await call('share.remove', { person: p.id, plan: p.plan }))) return;
      if (p.expired) return; // who had it until an end now past: nothing to give back
      const ended = p.ended || (p.until && new Date(p.until) <= new Date()), soon = (iso) => (iso && new Date(iso) > new Date() ? iso : '');
      did(t('u_people_off', { who, name: title || t('untitled') }), async () => {
        const r = await api('share.add', { id, email: p.email, role: ended ? 'viewer' : p.role, until: !ended && p.until ? p.until : '', notify: !!(p.plan && p.notify), starts: p.plan ? soon(p.starts) : '', ends: soon(p.ends) });
        if (body.isConnected) draw(r);
      }, { variant: 'neutral', icon: 'users' });
    }

    // general access: only the people added, or anyone with the link (with a permission; without an account, only to look)
    const access = h('sav-radio-group', { value: d.visibility, class: 'access', 'aria-label': t('sh_general') },
      h('sav-radio', { value: 'private' }, h('span.acc', icon('lock'), h('span', h('b', t('v_private')), h('small', t('v_private_t'))))),
      h('sav-radio', { value: 'link' }, h('span.acc', icon('globe'), h('span', h('b', t('v_link')), h('small', t('v_link_t'))))));
    access.addEventListener('change', () => call('share.visibility', { visibility: access.value, role: d.linkRole }));
    const linkRole = roleSel(d.linkRole, (v) => call('share.visibility', { visibility: 'link', role: v }));

    // single-use links: as many as needed, each with an optional name
    const label = h('sav-input', { placeholder: t('once_label'), maxlength: 60, 'aria-label': t('once_label'), class: 'grow' }), once = roleSel('viewer', null, { ...md, class: 'rolesel narrow' }), hours = select(null, HOURS(), '168', null, { ...md, 'aria-label': t('once_lasts'), class: 'rolesel narrow' });
    const make = async () => { const r = await call('invite.create', { role: once.value, hours: +hours.value, label: label.value.trim() }); if (r) { fresh = r.url; draw(r); } };
    const linkRow = (l) => {
      const dead = l.used || new Date(l.expires) < new Date();
      return h('div.person.lnk' + (dead ? '.dead' : ''), h('span.lic', icon(l.used ? 'circle-check' : 'timer')), h('div.pinfo', h('b', l.label || L.name(l.role)), h('small', l.used ? t('once_used', { name: l.by || '—', when: when(l.used) }) : dead ? t('once_dead') : t('once_until', { when: new Date(l.expires).toLocaleString() }), ' · ', L.name(l.role))),
        iconBtn('x', t('remove'), async () => { if (await confirmRemove('', title, { link: true })) await call('invite.remove', { link: l.id }); }));
    };

    put(body,
      form.el,
      h('div.plist', person(d.owner, true), d.people.map((p) => person(p))),
      L.help(),
      h('section', h('h3', t('sh_general')), access, d.visibility === 'link' ? h('div.prow.lr', h('span', t('sh_anyone')), linkRole) : null, h('div.linkrow', h('code', link), btn(t('copy_link'), { icon: 'link', size: 'sm', appearance: 'outline', onclick: () => copyText(link, t('link_copied')) }))),
      h('section', h('h3', t('once_title')), h('p.muted', t('once_text')), h('div.prow.inv', label, once, hours, btn(t('create'), { onclick: make })),
        fresh ? h('sav-alert', { variant: 'success', heading: t('once_ready') }, h('div.linkrow', h('code', fresh), btn(t('copy'), { size: 'sm', icon: 'link', onclick: () => copyText(fresh, t('link_copied')) })), h('small', t('once_note'))) : null,
        (d.links || []).map(linkRow)));
  }
  try { draw(await api('share.get', undefined, { id })); } catch (e) { put(body, h('sav-alert', { variant: 'danger' }, errText(e))); }
}
