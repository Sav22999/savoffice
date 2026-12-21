/** Sharing a document (as in SavPresentations: people, general access, what viewers can do, single-use links), and reporting one. */
import { btn, copyText, dialog, errText, face, fail, h, icon, iconBtn, put, select, toast } from './ui.js';
import { t, when } from './i18n.js';
import { api } from './store.js';
import { confirmRemove, shareLevels, DOC_LEVELS } from '../../assets/savoffice/levels.js';
import { did } from '../../assets/savoffice/undo.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';

// the permissions of SavOffice (the ones of SavDrive): the same names and words in every app, each with what it allows
const L = shareLevels(DOC_LEVELS, { dlSwitch: true }); // downloading can be turned off for who reads (settings of the document)
const roleSel = (value, onChange, o = {}) => L.select(value, onChange, { 'aria-label': t('a_access'), class: 'rolesel', ...o });
const HOURS = () => [['1', t('exp_h1')], ['24', t('exp_h24')], ['168', t('exp_d7')], ['720', t('exp_d30')]];

/** How many it is shared with (people, anyone with the link, single-use links still to be used): «Share» or «Manage sharing». */
export const sharedCount = (d) => (d.people?.length || 0) + (d.visibility === 'link' ? 1 : 0) + (d.links || []).filter((l) => !l.used && new Date(l.expires) > new Date()).length;

/** W: the open document (pid, title, and from the editor the settings of what viewers can do); from the home only pid and title. W.onShare(n): told how many it is shared with, after each change. */
export async function shareDialog(W) {
  const { pid } = W, title = W.title || W.doc?.title || '';
  const body = h('div.share', skeleton('panel'));
  const head = (n) => L.title(title, n); // the same words in every app
  // «Done» is a neutral outline: the one solid button of the window is «Share» (one solid per window)
  const dlg = dialog({ title: head(W.shared || 0), width: '38rem', cls: 'sharedlg', body, actions: [{ label: t('done') }] });
  const link = `${location.origin}${location.pathname}#/d/${pid}`, md = { size: 'md' };
  let fresh = null;
  const call = (r, b) => api(r, { doc: pid, ...b }).then((d) => { draw(d); return d; }).catch(fail);

  function draw(d) {
    const n = sharedCount(d);
    dlg.setAttribute('label', head(n));
    W.onShare?.(n);
    // people
    // «People»: the email, the permission and «Share», the email to the person (or not) and the schedule, as in every app
    const form = L.people(async (v) => { const r = await call('share.add', v); if (r) toast(L.added(v), 'success'); return r; }, { select: roleSel('viewer', null, md) });
    // who can write can do it until a time: then they only read (writing for a time)
    const until = (p) => L.until(p, async (iso) => { const r = await call('share.until', { id: p.id, plan: p.plan, until: iso }); if (!r) throw new Error('until'); toast(t('settings_saved'), 'success'); });
    // when the access starts (for who waits: p.plan) and ends
    const span = (p) => L.window(p, async (w) => { const r = await call('share.window', { id: p.id, plan: p.plan, ...w }); if (!r) throw new Error('window'); toast(t('settings_saved'), 'success'); });
    const person = (p, owner) => h('div.person', face(p.name || p.email, null, 34), h('div.pinfo', h('b', p.name || p.email, L.waiting(p)), h('small', p.pending ? t('pending') : p.email), owner ? null : span(p), owner || p.expired ? null : until(p)),
      owner ? L.owner() : roleSel(p.role, (v) => call('share.role', { id: p.id, plan: p.plan, role: v }).then(() => toast(t('settings_saved'), 'success'))),
      owner ? null : iconBtn('x', L.word('rm_title'), () => remove(p)));
    // taken away only once asked; then it can be given back (the same permission, no new email)
    const remove = async (p) => {
      if (!(await confirmRemove(p.name || p.email, title))) return;
      if (!(await call('share.remove', { id: p.id, plan: p.plan }))) return;
      if (p.expired) return; // who had it until an end now past: nothing to give back
      const soon = (iso) => (iso && new Date(iso) > new Date() ? iso : '');
      did(t('u_share_off', { who: p.name || p.email, title }), async () => {
        // who waited waits again (with the email at the start, if chosen); who was in keeps the end of the access still to come
        const live = p.role === 'editor' && !p.ended && p.until && new Date(p.until) > new Date();
        const r = await api('share.add', { doc: pid, email: p.email, role: p.ended ? 'viewer' : p.role, until: live ? p.until : '', notify: !!(p.plan && p.notify), starts: p.plan ? soon(p.starts) : '', ends: soon(p.ends) });
        if (body.isConnected) draw(r);
      }, { variant: 'neutral', icon: 'user' });
    };

    // general access
    const access = h('sav-radio-group', { value: d.visibility, class: 'access', 'aria-label': t('sh_general') },
      h('sav-radio', { value: 'private' }, h('span.acc', icon('lock'), h('span', h('b', t('v_private')), h('small', t('v_private_t'))))),
      h('sav-radio', { value: 'link' }, h('span.acc', icon('globe'), h('span', h('b', t('v_link')), h('small', t('v_link_t'))))));
    access.addEventListener('change', () => call('share.visibility', { visibility: access.value, role: d.linkRole }));
    const linkRole = roleSel(d.linkRole, (v) => call('share.visibility', { visibility: 'link', role: v }));

    // what who only reads may do (from the editor: they are settings of the document)
    const s = W.settings?.();
    const viewers = s ? h('section', h('h3', t('sh_viewers')), ...[['noComments', 'sh_comments'], ['noDownload', 'sh_download'], ['noCopy', 'sh_copy']].map(([k, l]) => { const x = h('sav-switch', { checked: !s[k] || null }, t(l)); x.addEventListener('change', () => W.setSettings({ [k]: !x.checked })); return x; })) : null;

    // single-use links: as many as needed, each with an optional name
    const label = h('sav-input', { placeholder: t('once_label'), maxlength: 60, 'aria-label': t('once_label'), class: 'grow' }), once = roleSel('viewer', null, { ...md, class: 'rolesel narrow' }), hours = select(null, HOURS(), '168', null, { ...md, 'aria-label': t('once_lasts'), class: 'rolesel narrow' });
    const make = async () => { const r = await call('invite.create', { role: once.value, hours: +hours.value, label: label.value.trim() }); if (r) { fresh = r.url; draw(r); } };
    const linkRow = (l) => {
      const dead = l.used || new Date(l.expires) < new Date();
      return h('div.person.lnk' + (dead ? '.dead' : ''), h('span.lic', icon(l.used ? 'circle-check' : 'timer')), h('div.pinfo', h('b', l.label || L.name(l.role)), h('small', l.used ? t('once_used', { name: l.by || '—', when: when(l.used) }) : dead ? t('once_dead') : t('once_until', { when: new Date(l.expires).toLocaleString() }), ' · ', L.name(l.role))), iconBtn('x', t('remove'), async () => { if (await confirmRemove('', title, { link: true })) await call('invite.remove', { id: l.id }); }));
    };

    put(body,
      form.el,
      h('div.plist', person(d.owner, true), d.people.map((p) => person(p))),
      L.help(),
      h('section', h('h3', t('sh_general')), access, d.visibility === 'link' ? h('div.prow.lr', h('span', t('sh_anyone')), linkRole) : null, h('div.linkrow', h('code', link), btn(t('copy_link'), { icon: 'link', size: 'sm', appearance: 'outline', onclick: () => copyText(link, t('link_copied')) }))),
      viewers,
      h('section', h('h3', t('once_title')), h('p.muted', t('once_text')), h('div.prow.inv', label, once, hours, btn(t('create'), { onclick: make })),
        fresh ? h('sav-alert', { variant: 'success', heading: t('once_ready') }, h('div.linkrow', h('code', fresh), btn(t('copy'), { size: 'sm', icon: 'copy', onclick: () => copyText(fresh, t('link_copied')) })), h('small', t('once_note'))) : null,
        (d.links || []).map(linkRow)));
  }
  try { draw(await api('share.get', undefined, { doc: pid })); } catch (e) { put(body, h('sav-alert', { variant: 'danger' }, errText(e))); }
}

export function reportDialog(pid) {
  const why = select(t('reason'), ['spam', 'phishing', 'illegal', 'other'].map((k) => [k, t('rep_' + k)]), 'spam', null, { size: 'md' }), note = h('sav-textarea', { label: t('rep_note'), rows: 3, maxlength: 1000 });
  dialog({ title: t('rep_title'), body: h('div.form', why, note), actions: [{ label: t('cancel') }, { label: t('rep_send'), primary: true, run: async () => { await api('report.add', { doc: pid, reason: why.value, note: note.value }); toast(t('rep_sent'), 'success'); } }] });
}
