/**
 * The co-hosts of an invitation: the people who organise it with its owner (as sharing a document in SavDocuments: by
 * email with a permission, writing until a time, access on a schedule, single-use links). Apart from the link of the
 * invitation, which is for the guests and is shared from «Share».
 */
import { btn, copyText, dialog, errText, face, fail, h, icon, iconBtn, put, select, toast } from './ui.js';
import { getLang, t, when } from './i18n.js';
import { api } from './store.js';
import { confirmRemove, shareLevels, DOC_LEVELS } from '../../assets/savoffice/levels.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';

// the permissions of SavOffice, with the words of every app: Read only (viewer), Comment (commenter) and Write (editor)
const L = shareLevels(DOC_LEVELS);
const roleSel = (value, onChange, o = {}) => L.select(value, onChange, { 'aria-label': t('ch_role'), class: 'rolesel', ...o });
const HOURS = () => [['1', t('exp_h1')], ['24', t('exp_h24')], ['168', t('exp_d7')], ['720', t('exp_d30')]];

/** E: the invitation (id, title). after(n): how many people (and live links) have it now. */
export async function cohostsDialog(E, after = () => {}) {
  const title = E.title || t('untitled');
  const body = h('div.share', skeleton('rows', { n: 3, head: false }));
  const dlg = dialog({ title: t('ch_title', { t: title }), width: '38rem', cls: 'sharedlg', body, actions: [{ label: t('done') }] });
  let fresh = null;
  const md = { size: 'md' };
  const call = (r, b) => api(r, { id: E.id, ...b }).then((d) => { draw(d); return d; }).catch(fail);

  function draw(d) {
    after(d.people.length + (d.links || []).filter((l) => !l.used && new Date(l.expires) > new Date()).length);
    const form = L.people(async (v) => { const r = await call('share.add', v); if (r) toast(L.added(v), 'success'); return r; }, { select: roleSel('editor', null, md) });
    const until = (p) => L.until(p, async (iso) => { const r = await call('share.until', { person: p.id, plan: p.plan, until: iso }); if (!r) throw new Error('until'); toast(t('saved'), 'success'); });
    const span = (p) => L.window(p, async (w) => { const r = await call('share.window', { person: p.id, plan: p.plan, ...w }); if (!r) throw new Error('window'); toast(t('saved'), 'success'); });
    const person = (p, owner) => h('div.person', face(p.name || p.email, null, 34), h('div.pinfo', h('b', p.name || p.email, L.waiting(p)), h('small', p.pending ? t('ch_pending') : p.email), owner ? null : span(p), owner || p.expired ? null : until(p)),
      owner ? L.owner() : roleSel(p.role, (v) => call('share.role', { person: p.id, plan: p.plan, role: v }).then(() => toast(t('saved'), 'success'))),
      owner ? null : iconBtn('x', L.word('rm_title'), async () => { if (await confirmRemove(p.name || p.email, title)) call('share.remove', { person: p.id, plan: p.plan }); }));

    const label = h('sav-input', { placeholder: t('once_label'), maxlength: 60, 'aria-label': t('once_label'), class: 'grow' }), once = roleSel('editor', null, { ...md, class: 'rolesel' });
    const hours = select(null, HOURS(), '168', null, { ...md, 'aria-label': t('once_lasts'), class: 'rolesel narrow' });
    const make = async () => { const r = await call('invite.create', { role: once.value, hours: +hours.value, label: label.value.trim() }); if (r) { fresh = r.url; draw(r); } };
    /** When a link stops working, in the language of the app: «28 Dec, 09:31». */
    const untilText = (iso) => new Date(iso).toLocaleString(getLang() === 'it' ? 'it-IT' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    const linkRow = (l) => {
      const dead = l.used || new Date(l.expires) < new Date();
      return h('div.person.lnk' + (dead ? '.dead' : ''), h('span.lic', icon(l.used ? 'circle-check' : 'timer')), h('div.pinfo', h('b', l.label || L.name(l.role)),
        h('small', l.used ? t('once_used', { name: l.by || '—', when: when(l.used) }) : dead ? t('once_dead') : t('once_until', { when: untilText(l.expires) }), ' · ', L.name(l.role))),
      iconBtn('x', t('remove'), async () => { if (await confirmRemove('', title, { link: true })) await call('invite.remove', { link: l.id }); }));
    };
    put(body,
      h('sav-alert.chnote', { variant: 'neutral', appearance: 'soft', open: true }, icon('users-round', { slot: 'icon' }), t('ch_text')),
      form.el,
      h('div.plist', person(d.owner, true), d.people.map((p) => person(p))),
      L.help(),
      h('section', h('h3', t('once_title')), h('p.muted', t('ch_once_text')), h('div.prow.inv', label, once, hours, btn(t('create'), { onclick: make })),
        fresh ? h('sav-alert', { variant: 'success', heading: t('once_ready') }, h('div.linkrow', h('code', fresh), btn(t('copy'), { size: 'sm', icon: 'link', onclick: () => copyText(fresh, t('link_copied')) })), h('small', t('once_note'))) : null,
        (d.links || []).map(linkRow)));
  }
  try { draw(await api('share.get', undefined, { id: E.id })); } catch (e) { put(body, h('sav-alert', { variant: 'danger', open: true }, errText(e))); }
  return dlg;
}
