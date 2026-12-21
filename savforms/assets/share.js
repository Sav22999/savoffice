/**
 * The window Share of a form, in two clearly separate parts:
 *   - the link to answer: for the people who fill the form in (anybody with it, or signed in, as its settings say);
 *   - the people who work on the form, as in SavDocuments: by email with a permission (Read only: the questions, the
 *     settings and the answers, to look at; Comment: also comments on them; Write: changes them and manages the
 *     answers), writing until a time, access on a schedule, the link for collaborators (anyone signed in who opens it,
 *     while it is on) and single-use links.
 * The second part is the owner's; whoever else opens the window reads whose the form is and what they may do.
 */
import { btn, copyText, dialog, errText, face, fail, h, icon, iconBtn, put, select, toast } from './ui.js';
import { t, when } from './i18n.js';
import { api, formLink, keep } from './store.js';
import { moment } from './time.js';
import { confirmRemove, shareLevels, DOC_LEVELS } from '../../assets/savoffice/levels.js';
import { did } from '../../assets/savoffice/undo.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';

// the permissions of SavOffice (the ones of SavDrive): the same names and words in every app, each with what it allows
const L = shareLevels(DOC_LEVELS);
const roleSel = (value, onChange, o = {}) => L.select(value, onChange, { 'aria-label': t('permission'), class: 'rolesel', ...o });
const HOURS = () => [['1', t('exp_h1')], ['24', t('exp_h24')], ['168', t('exp_d7')], ['720', t('exp_d30')]];
const appBase = () => new URL('./', location.href.split('#')[0]).href;

/**
 * o.F: the form (from the editor: the whole one; from the home: its card), o.isOwner, o.canEdit, o.role; from the editor
 * setAccepting(v) and openSettings(); o.brief: from the home (no switch of the answers); o.after: the home drawn again.
 */
export async function shareDialog(o) {
  const F = o.F, title = F.title || t('untitled');
  const answer = h('section.sh-answer'), team = h('div.sh-team', skeleton('rows', { n: 3, head: false }));
  // «Done» is a neutral outline: the one solid button of the window is «Share» (one solid per window)
  const dlg = dialog({ title: L.title(title, F.people || 0), width: '40rem', cls: 'sharedlg', body: h('div.share', answer, team), actions: [{ label: t('done') }], onclose: () => o.after?.() });
  drawAnswer();
  // what I may do on a form shared with me: Write, Comment or Read only
  const mine = o.canEdit ? 'editor' : o.role === 'commenter' ? 'commenter' : 'viewer';
  if (!o.isOwner) return put(team, h('section', h('h3', icon('users'), ' ', t('sh_team')), h('div.plist', h('div.person', face(F.owner || '?', null, 34), h('div.pinfo', h('b', F.owner || ''), h('small', t('sh_owner_is'))), L.owner())),
    h('sav-alert', { variant: 'neutral', appearance: 'soft' }, icon({ editor: 'pencil', commenter: 'message-square', viewer: 'eye' }[mine], { slot: 'icon' }), h('b', L.name(mine)), ' — ', L.text(mine, { you: true }))));

  /** The link to answer: who answers is not who works on the form. */
  function drawAnswer() {
    const link = formLink(F.id);
    const mail = `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(t('share_mail_body') + '\n\n' + link)}`;
    let accept = null;
    if (o.setAccepting) {
      accept = h('sav-switch', { checked: F.accepting || null, disabled: o.canEdit ? null : true }, t('accepting'));
      accept.addEventListener('change', () => o.setAccepting(accept.checked));
    }
    put(answer, h('h3', icon('send'), ' ', t('sh_answer')), h('p.muted', t('sh_answer_t')),
      h('div.linkrow', h('code', link), btn(t('copy_link'), { icon: 'link', size: 'sm', appearance: 'outline', onclick: () => copyText(link, t('link_copied')) })),
      h('div.prow.wrap', btn(t('open'), { icon: 'external-link', size: 'sm', appearance: 'ghost', href: link, target: '_blank' }), btn(t('by_email'), { icon: 'mail', size: 'sm', appearance: 'ghost', href: mail }),
        navigator.share ? btn(t('share_other'), { icon: 'share-2', size: 'sm', appearance: 'ghost', onclick: () => navigator.share({ title, url: link }).catch(() => {}) }) : null),
      accept ? h('div.sh-who', accept, h('small.muted', [F.settings?.requireSignin ? t('who_signin') : t('who_anyone'), F.closes ? t('deadline_on', { w: moment(F.closes, F.tz) }) : null].filter(Boolean).join(' · ')),
        o.openSettings ? btn(t('more_settings'), { size: 'sm', appearance: 'ghost', icon: 'settings', class: 'start', onclick: () => { dlg.hide?.(); o.openSettings(); } }) : null) : null);
  }

  let fresh = null;
  const call = (r, b) => api(r, { id: F.id, ...b }).then((d) => { draw(d); return d; }).catch((e) => { fail(e); throw e; });
  const named = (d) => {
    const n = d.people.length + (d.linkRole ? 1 : 0) + (d.links || []).filter((l) => !l.used && new Date(l.expires) > new Date()).length;
    dlg.setAttribute('label', L.title(title, n));
    F.people = d.people.length + (d.linkRole ? 1 : 0);
    keep({ id: F.id, people: F.people });
  };

  function draw(d) {
    named(d);
    // «People»: the email, the permission and «Share», the email to the person (or not) and the schedule, as in every app
    const form = L.people(async (v) => { const r = await call('share.add', v); if (r) toast(L.added(v), 'success'); return r; }, { select: roleSel('viewer', null, { size: 'md' }) });
    // who can write can do it until a time: then they only look (writing for a time)
    const until = (p) => L.until(p, async (iso) => { await call('share.until', { person: p.id, plan: p.plan, until: iso }); toast(t('settings_saved'), 'success'); });
    // when the access starts (for who waits: p.plan) and ends
    const span = (p) => L.window(p, async (w) => { await call('share.window', { person: p.id, plan: p.plan, ...w }); toast(t('settings_saved'), 'success'); });
    const person = (p, owner) => h('div.person', face(p.name || p.email, null, 34), h('div.pinfo', h('b', p.name || p.email, L.waiting(p)), h('small', p.pending ? t('pending') : p.email), owner ? null : span(p), owner || p.expired ? null : until(p)),
      owner ? L.owner() : roleSel(p.role, (v) => call('share.role', { person: p.id, plan: p.plan, role: v }).then(() => toast(t('settings_saved'), 'success')).catch(() => {})),
      owner ? null : iconBtn('x', L.word('rm_title'), () => remove(p).catch(() => {})));

    // asked first; then it can be taken back («Recent actions»): the same person with the same permission (and end of the
    // writing, if still to come), without the email of the invitation again
    async function remove(p) {
      const who = p.name || p.email;
      if (!(await confirmRemove(who, title))) return;
      await call('share.remove', { person: p.id, plan: p.plan });
      if (p.expired) return; // who had it until an end now past: nothing to give back
      const ended = p.ended || (p.until && new Date(p.until) <= new Date()), soon = (iso) => (iso && new Date(iso) > new Date() ? iso : '');
      did(t('u_people_off', { who, name: title }), async () => {
        const r = await api('share.add', { id: F.id, email: p.email, role: ended ? 'viewer' : p.role, until: !ended && p.until ? p.until : '', notify: !!(p.plan && p.notify), starts: p.plan ? soon(p.starts) : '', ends: soon(p.ends) });
        if (team.isConnected) draw(r);
      }, { variant: 'neutral', icon: 'users' });
    }

    // the link for collaborators: apart from the link to answer, with a key of its own (the link to answer never opens the editor)
    const access = h('sav-radio-group', { value: d.linkRole ? 'link' : 'private', class: 'access', 'aria-label': t('sh_general') },
      h('sav-radio', { value: 'private' }, h('span.acc', icon('lock'), h('span', h('b', t('v_private')), h('small', t('v_private_t'))))),
      h('sav-radio', { value: 'link' }, h('span.acc', icon('link'), h('span', h('b', t('v_link')), h('small', t('v_link_t'))))));
    access.addEventListener('change', () => call('share.link', { role: access.value === 'link' ? d.linkRole || 'viewer' : null }).catch(() => {}));
    const teamLink = d.linkKey ? appBase() + '#/c/' + d.linkKey : '';
    const linkRole = roleSel(d.linkRole || 'viewer', (v) => call('share.link', { role: v }).catch(() => {}));
    const renew = btn(t('sh_renew'), { icon: 'refresh-cw', size: 'sm', appearance: 'ghost', class: 'start', onclick: async () => { if (await confirmRemove('', title, { link: true })) await call('share.link', { role: d.linkRole, renew: true }).then(() => toast(t('sh_renewed'), 'success')).catch(() => {}); } });

    // single-use links: as many as needed, each with an optional name
    const label = h('sav-input', { placeholder: t('once_label'), maxlength: 60, 'aria-label': t('once_label'), class: 'grow' }), once = roleSel('viewer', null, { size: 'md', class: 'rolesel narrow' }), hours = select(null, HOURS(), '168', null, { size: 'md', 'aria-label': t('once_lasts'), class: 'rolesel narrow' });
    const make = async () => { const r = await call('invite.create', { role: once.value, hours: +hours.value, label: String(label.value || '').trim() }).catch(() => null); if (r) { fresh = r.url; draw(r); } };
    const linkRow = (l) => {
      const dead = l.used || new Date(l.expires) < new Date();
      return h('div.person.lnk' + (dead ? '.dead' : ''), h('span.lic', icon(l.used ? 'circle-check' : 'timer')), h('div.pinfo', h('b', l.label || L.name(l.role)), h('small', l.used ? t('once_used', { name: l.by || '—', when: when(l.used) }) : dead ? t('once_dead') : t('once_until', { when: new Date(l.expires).toLocaleString() }), ' · ', L.name(l.role))),
        iconBtn('x', t('remove'), async () => { if (await confirmRemove('', title, { link: true })) await call('invite.remove', { invite: l.id }).catch(() => {}); }));
    };

    put(team,
      h('h3.sh-head', icon('users'), ' ', t('sh_team')), h('p.muted', t('sh_team_t')),
      form.el,
      h('div.plist', person(d.owner, true), d.people.map((p) => person(p))),
      L.help(),
      h('section', h('h3', t('sh_general')), access, d.linkRole ? h('div.prow.lr', h('span', t('sh_anyone')), linkRole) : null,
        teamLink ? h('div.linkrow', h('code', teamLink), btn(t('copy_link'), { icon: 'link', size: 'sm', appearance: 'outline', onclick: () => copyText(teamLink, t('link_copied')) })) : null, teamLink ? renew : null),
      h('section', h('h3', t('once_title')), h('p.muted', t('once_text')), h('div.prow.inv', label, once, hours, btn(t('create'), { onclick: make })),
        fresh ? h('sav-alert', { variant: 'success', heading: t('once_ready') }, h('div.linkrow', h('code', fresh), btn(t('copy'), { size: 'sm', icon: 'link', onclick: () => copyText(fresh, t('link_copied')) })), h('small', t('once_note'))) : null,
        (d.links || []).map(linkRow)));
  }
  try { draw(await api('share.get', undefined, { id: F.id })); } catch (e) { put(team, h('sav-alert', { variant: 'danger' }, errText(e))); }
}
