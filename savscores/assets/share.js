/**
 * Sharing a score, as in SavDiagrams and SavDocuments: people by email with a permission (Read only or Write, writing
 * until a time, access on a schedule), general access (only the people added, or anybody with the link, who can look at
 * it, listen to it, download it and copy it), and single-use links. The permissions are the ones of SavOffice
 * (../../assets/savoffice/levels.js): viewer = Read only, editor = Write. The Catalogue (catalog.js) is the other way,
 * for everybody.
 */
import { btn, copyText, dialog, errText, face, fail, h, icon, iconBtn, put, select, toast } from './ui.js';
import { t, when } from './i18n.js';
import { api } from './store.js';
import { confirmRemove, shareLevels, VIEWER_EDITOR } from '../../assets/savoffice/levels.js';
import { did } from '../../assets/savoffice/undo.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';

const L = shareLevels(VIEWER_EDITOR);
const roleSel = (value, onChange, o = {}) => L.select(value, onChange, { 'aria-label': t('sh_access'), class: 'rolesel', ...o });
const HOURS = () => [['1', t('exp_h1')], ['24', t('exp_h24')], ['168', t('exp_d7')], ['720', t('exp_d30')]];

/** The link of a score: the copy that a device can share in its own sheet, the address otherwise. */
export async function shareLink(url, title) {
  if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ title, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  copyText(url, t('link_copied'));
}

/** How many reach the score besides its owner: the people, the link, the single-use links still to use. */
const count = (d) => d.people.length + (d.shared ? 1 : 0) + (d.links || []).filter((l) => !l.used && new Date(l.expires) > new Date()).length;

/** o: {id, title, publish?: () => «Publish to the Catalogue», onChange?(shared, people)} */
export async function shareDialog(o) {
  const { id } = o, title = o.title || t('untitled');
  const body = h('div.share.scshare', skeleton('panel', { n: 5 }));
  const dlg = dialog({ title: L.title(title), width: '38rem', cls: 'sharedlg', body, actions: [{ label: t('done') }] });
  const md = { size: 'md' };
  let fresh = null, busy = false;
  const call = (r, b) => api(r, { id, ...b }).then((d) => { draw(d); return d; }).catch((e) => { fail(e); return null; });

  function draw(d) {
    dlg.setAttribute('label', L.title(title, count(d)));
    o.onChange?.(d.shared, d.people.length);
    // «People»: the email, the permission and «Share», the email to the person (or not) and the schedule, as in every app
    const form = L.people(async (v) => { const r = await call('share.add', v); if (r) toast(L.added(v), 'success'); return r; }, { select: roleSel('editor', null, md) });
    const until = (p) => L.until(p, async (iso) => { const r = await call('share.until', { person: p.id, plan: p.plan, until: iso }); if (!r) throw new Error('until'); toast(t('settings_saved'), 'success'); });
    const span = (p) => L.window(p, async (w) => { const r = await call('share.window', { person: p.id, plan: p.plan, ...w }); if (!r) throw new Error('window'); toast(t('settings_saved'), 'success'); });
    const person = (p, owner) => h('div.person', face(p.name || p.email, null, 34), h('div.pinfo', h('b', p.name || p.email, L.waiting(p)), h('small', p.pending ? t('sh_pending') : p.email), owner ? null : span(p), owner || p.expired ? null : until(p)),
      owner ? L.owner() : roleSel(p.role, (v) => call('share.role', { person: p.id, plan: p.plan, role: v }).then((r) => { if (r) toast(t('settings_saved'), 'success'); })),
      owner ? null : iconBtn('x', L.word('rm_title'), () => remove(p)));

    // asked first; then it can be taken back («Recent actions»): the same person with the same permission, without the
    // email of the invitation again
    async function remove(p) {
      const who = p.name || p.email;
      if (!(await confirmRemove(who, title))) return;
      if (!(await call('share.remove', { person: p.id, plan: p.plan }))) return;
      if (p.expired) return;
      const ended = p.ended || (p.until && new Date(p.until) <= new Date()), soon = (iso) => (iso && new Date(iso) > new Date() ? iso : '');
      did(t('u_people_off', { who, name: title }), async () => {
        const r = await api('share.add', { id, email: p.email, role: ended ? 'viewer' : p.role, until: !ended && p.until ? p.until : '', notify: !!(p.plan && p.notify), starts: p.plan ? soon(p.starts) : '', ends: soon(p.ends) });
        if (body.isConnected) draw(r);
      }, { variant: 'neutral', icon: 'users' });
    }

    // general access: only the people added, or anybody with the link (who can only look, listen and copy)
    const access = h('sav-radio-group', { value: d.shared ? 'link' : 'private', class: 'access', 'aria-label': t('sh_who') },
      h('sav-radio', { value: 'private' }, h('span.acc', icon('lock'), h('span', h('b', t('sh_private')), h('small', t('sh_private_t'))))),
      h('sav-radio', { value: 'link' }, h('span.acc', icon('globe'), h('span', h('b', t('sh_link')), h('small', t('sh_link_t'))))));
    access.addEventListener('change', async () => {
      if (busy) return;
      busy = true;
      const on = access.value === 'link', r = await call('sc.share', { on });
      busy = false;
      if (r) toast(t(on ? 'sh_on' : 'sh_off'), 'success');
    });

    // single-use links: as many as needed, each with an optional name
    const label = h('sav-input', { placeholder: t('once_label'), maxlength: 60, 'aria-label': t('once_label'), class: 'grow' }), once = roleSel('editor', null, { ...md, class: 'rolesel narrow' }), hours = select(null, HOURS(), '168', null, { ...md, 'aria-label': t('once_lasts'), class: 'rolesel narrow' });
    const make = async () => { const r = await call('invite.create', { role: once.value, hours: +hours.value, label: label.value.trim() }); if (r) { fresh = r.url; draw(r); } };
    const linkRow = (l) => {
      const dead = l.used || new Date(l.expires) < new Date();
      return h('div.person.lnk' + (dead ? '.dead' : ''), h('span.lic', icon(l.used ? 'circle-check' : 'timer')), h('div.pinfo', h('b', l.label || L.name(l.role)), h('small', l.used ? t('once_used', { name: l.by || '—', when: when(l.used) }) : dead ? t('once_dead') : t('once_until', { when: new Date(l.expires).toLocaleString() }), ' · ', L.name(l.role))),
        iconBtn('x', t('remove'), async () => { if (await confirmRemove('', title, { link: true })) await call('invite.remove', { link: l.id }); }));
    };

    put(body,
      d.suspended ? h('sav-alert', { variant: 'danger', open: true }, h('b', t('sh_suspended')), d.note ? h('div.small', d.note) : null) : null,
      form.el,
      h('div.plist', person(d.owner, true), d.people.map((p) => person(p))),
      L.help(),
      h('section', h('h3', t('sh_who')), access,
        d.shared ? h('div.linkrow', h('code', d.url), btn(t('copy_link'), { icon: 'link', size: 'sm', appearance: 'outline', onclick: () => shareLink(d.url, title) }),
          btn(t('sh_look'), { icon: 'external-link', size: 'sm', appearance: 'ghost', href: d.url, target: '_blank' })) : null,
        h('p.muted.small', t('sh_same'))),
      h('section', h('h3', t('once_title')), h('p.muted', t('once_text')), h('div.prow.inv', label, once, hours, btn(t('create'), { onclick: make })),
        fresh ? h('sav-alert', { variant: 'success', heading: t('once_ready'), open: true }, h('div.linkrow', h('code', fresh), btn(t('copy'), { size: 'sm', icon: 'link', onclick: () => copyText(fresh, t('link_copied')) })), h('small', t('once_note'))) : null,
        (d.links || []).map(linkRow)),
      o.publish ? h('p.muted.small', t('sh_catalog'), ' ', h('a', { href: '#', onclick: (e) => { e.preventDefault(); document.querySelectorAll('sav-dialog').forEach((x) => x.hide?.()); o.publish(); } }, t('pub_menu'))) : null);
  }
  try { draw(await api('sc.share', { id })); } catch (e) { put(body, h('sav-alert', { variant: 'danger', open: true }, errText(e))); }
}
