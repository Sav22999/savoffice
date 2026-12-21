/** Sharing: who can open a presentation, invitations, single-use links; reports. */
import {ago, api, btn, copyText, dialog, get, go, h, icon, iconBtn, ok, oops, state} from './core.js';
import {t} from './i18n.js';
import {confirmRemove, shareLabel, shareLevels, DOC_LEVELS} from '../../assets/savoffice/levels.js';
import {did} from '../../assets/savoffice/undo.js';
import {skeleton} from '../../assets/savoffice/skeleton.js';

const ROLES = ['viewer', 'commenter', 'editor'];
// the permissions of SavOffice (the ones of SavDrive): the same names and words in every app, each with what it allows
const L = shareLevels(DOC_LEVELS);
const roleSelect = (value, onchange, attrs) => L.select(value, onchange, {class: 'rolesel', 'aria-label': t('general_access'), ...attrs});
export const deckUrl = (uid) => new URL('?d=' + uid, location.origin + location.pathname).href;

/** How many it is shared with (people, invitations, who has it on a schedule, anyone with the link, single-use links still to be used): «Share» or «Manage sharing». */
export const sharedCount = (s) => s.members.length + s.invites.length + (s.plans || []).length + (s.access === 'link' ? 1 : 0) + s.links.filter((l) => !l.used && new Date(l.expires) > new Date()).length;

/**
 * ed: the editor, when opened from there (what viewers can do, permissions of single pages). As in SavDocuments: people
 * first, then who else can open it in one choice, then the links that work once; separated by lines, with Done at the end.
 * o.shared: how many it is shared with, when known (the title says «Manage sharing»); o.onShare(n) and ed.onShare(n): told after each change.
 */
export async function shareDialog(uid, title, ed = null, o = {}) {
    const body = h('div.share', skeleton('panel'));
    const head = (n) => L.title(title, n); // the same words in every app
    let dlg = null;
    // «Done» is a neutral outline: the one solid button of the window is «Share» (one solid per window)
    const p = dialog(head(o.shared ?? ed?.shared ?? 0), body, [[t('done'), true, {appearance: 'outline', variant: 'neutral'}]], {width: '38rem', class: 'sharedlg', ref: (d) => (dlg = d)});
    const run = (action, data, msg) => api(action, {d: uid, ...data}).then(async (r) => { if (msg) ok(msg); await load(); return r; }).catch(oops);
    let fresh = '';
    async function load() {
        let s;
        try { s = await get('share.get', {d: uid}); } catch (e) { body.replaceChildren(h('sav-alert', {variant: 'danger'}, t('err_' + e.code))); return; }
        const owner = s.role === 'owner', n = sharedCount(s);
        dlg?.setAttribute('label', head(n));
        ed?.onShare?.(n);
        o.onShare?.(n);
        // «People»: the email, the permission and «Share», the email to the person (or not) and the schedule, as in every app
        const form = L.people(async (v) => { const r = await run('share.invite', v, L.added(v)); return r; }, {select: roleSelect('viewer', null, {size: 'md'})});
        // who can write can do it until a time: then they only look (writing for a time)
        // who: a member (user), an invitation by address (email) or who waits for the start of their access (plan)
        const by = (m, pend) => (m.plan ? {plan: m.plan} : pend ? {email: m.email} : {user: m.id});
        const until = (m, pend) => m.owner ? null : L.until(m, async (iso) => { const r = await run('share.until', {...by(m, pend), until: iso}, t('saved')); if (!r) throw new Error('until'); }, {readonly: !owner});
        const span = (m, pend) => m.owner ? null : L.window(m, async (w) => { const r = await run('share.window', {...by(m, pend), ...w}, t('saved')); if (!r) throw new Error('window'); }, {readonly: !owner});
        const person = (m, pend) => h('div.person', h('sav-avatar', {'auto-text': true, label: m.name || m.email, style: `--size:34px;background:${m.color || '#8a93ab'};color:#fff;border-radius:50%`}),
            h('div.pinfo', h('b', m.name || m.email, L.waiting(m)), h('small', pend && !m.plan ? t('pending_invite') : m.email), span(m, pend), m.expired ? null : until(m, pend)),
            m.owner ? L.owner() : owner ? roleSelect(m.role, (v) => run('share.role', {...by(m, pend), role: v}, t('saved'))) : h('span.muted', L.name(m.role)),
            owner && !m.owner && iconBtn('x', L.word('rm_title'), () => remove(m, pend), {size: 'sm'}));
        // taken away only once asked; then it can be given back: the same permission (and end of the writing), its
        // permissions on single pages, no new email
        const remove = async (m, pend) => {
            if (!(await confirmRemove(m.name || m.email, title))) return;
            const who = pend ? 'e:' + m.email : 'u:' + m.id, whom = by(m, pend);
            let rules = [];
            try { rules = m.plan ? [] : (await get('page.rules', {d: uid})).rules.filter((r) => r.who === who); } catch { /* they go away with the person */ }
            if (!(await run('share.remove', whom))) return;
            if (m.expired) return; // who had it until an end now past: nothing to give back
            const soon = (iso) => (iso && new Date(iso) > new Date() ? iso : '');
            did(t('u_share_off', {who: m.name || m.email, title}), async () => {
                // who waited waits again (with the email at the start, if chosen); who was in keeps the end of the access still to come
                const live = m.role === 'editor' && !m.ended && m.until && new Date(m.until) > new Date();
                await api('share.invite', {d: uid, email: m.email, role: m.ended ? 'viewer' : m.role, until: live ? m.until : '', notify: !!(m.plan && m.notify), starts: m.plan ? soon(m.starts) : '', ends: soon(m.ends)});
                const pages = {};
                for (const r of rules) (pages[r.role] ||= []).push(r.sid);
                for (const [role, list] of Object.entries(pages)) await api('page.rule', {d: uid, pages: list, who, role}).catch(() => {});
                if (body.isConnected) await load();
            }, {variant: 'neutral', icon: 'user'});
        };
        // who else, as in SavDocuments: only the people added, or anyone with the link (then with which permission)
        const access = h('sav-radio-group', {value: s.access === 'link' ? 'link' : 'private', class: 'access', disabled: !owner || null, 'aria-label': t('general_access')},
            h('sav-radio', {value: 'private'}, h('span.acc', icon('lock'), h('span', h('b', t('access_only_people')), h('small', t('access_only_people_t'))))),
            h('sav-radio', {value: 'link'}, h('span.acc', icon('globe'), h('span', h('b', t('access_link')), h('small', t('access_link_t'))))));
        access.addEventListener('change', () => run('share.access', {access: access.value, role: s.linkRole || 'viewer'}, t('saved')));
        const linkRole = roleSelect(ROLES.includes(s.linkRole) ? s.linkRole : 'viewer', (v) => run('share.access', {access: 'link', role: v}, t('saved')), {size: 'md', disabled: !owner || null, 'aria-label': t('anyone_can')});
        // what who only looks can do: settings of the presentation, changed from the editor
        const viewers = ed?.deck.canEdit && h('div.vsw', ...[['comments', 'opt_comments'], ['download', 'opt_download'], ['copy', 'opt_copy']].map(([k, l]) => h('sav-switch', {checked: ed.deck.meta.opts[k] !== false, onchange: (e) => ed.deck.do({k: 'deck.set', p: {opts: {[k]: e.target.checked}}})}, t(l))));
        // links that work once: as many as needed, each with a name, a permission and a duration
        const lrole = roleSelect('viewer', null, {size: 'md'}), hours = h('sav-select', { 'sheet-on-mobile': true, size: 'md', value: '168', class: 'rolesel', 'aria-label': t('link_valid')}, ...[[1, 'h1'], [24, 'h24'], [168, 'd7'], [720, 'd30']].map(([v, k]) => h('option', {value: v}, t('exp_' + k))));
        const label = h('sav-input', {placeholder: t('link_label'), maxlength: 60, class: 'grow', 'aria-label': t('link_label')});
        const make = async () => { try { const r = await api('share.link', {d: uid, role: lrole.value, hours: +hours.value, label: label.value}); fresh = r.url; await load(); copyText(r.url); } catch (e) { oops(e); } };
        const linkRow = (l) => {
            const dead = l.used || new Date(l.expires) < new Date();
            return h('div.person.lnk', {class: dead ? 'dead' : ''}, h('span.lic', icon(l.used ? 'circle-check' : 'timer')), h('div.pinfo', h('b', l.label || L.name(l.role)),
                h('small', l.used ? t('link_used_by', {name: l.by || '—', when: ago(l.used)}) : dead ? t('link_dead') : t('link_until', {when: new Date(l.expires).toLocaleString()}), ' · ', L.name(l.role))),
                owner && iconBtn('x', t('remove'), async () => { if (await confirmRemove('', title, {link: true})) await run('share.unlink', {id: l.id}); }, {size: 'sm'}));
        };
        const sep = () => h('sav-divider');
        // what is missing (no editor open, not the owner) leaves nothing, not the words «undefined» or «null»
        body.replaceChildren(...[
            owner ? form.el : h('sav-alert', t('share_owner_only')),
            h('div.people', person({...s.owner, owner: 1}), ...s.members.map((m) => person(m)), ...s.invites.map((m) => person(m, true)), ...(s.plans || []).map((m) => person(m, true))),
            L.help(),
            sep(),
            h('section', h('h3', t('general_access')), access, s.access === 'link' ? h('div.prow.lr', h('span', t('anyone_can')), linkRole) : null,
                h('div.linkrow', h('code', deckUrl(uid)), btn(t('copy_link'), () => copyText(deckUrl(uid)), {icon: 'link', size: 'sm', appearance: 'outline', variant: 'neutral'}))),
            viewers && sep(), viewers && h('section', h('h3', t('viewers')), viewers),
            ed && owner && sep(), ed && owner && h('section', h('div.row', h('div.grow', h('h3', t('page_rules')), h('p.muted', t('page_rules_share_t'))), btn(t('manage'), () => import('./pages.js').then((m) => m.pageRulesDialog(ed)), {size: 'sm', icon: 'key-round', appearance: 'outline', variant: 'neutral'}))),
            owner && sep(),
            owner && h('section', h('h3', t('single_links')), h('p.muted', t('single_links_t')), h('div.row.inv', label), h('div.row.inv', lrole, hours, btn(t('create_link'), make, {icon: 'link', appearance: 'outline', variant: 'neutral'})),
                fresh && h('div.row.inv', h('sav-input', {value: fresh, readonly: true, class: 'grow', 'aria-label': t('link_ready')}), btn(t('copy'), () => copyText(fresh), {icon: 'copy', appearance: 'outline', variant: 'neutral'})), fresh && h('small.muted', t('link_once')),
                s.links.length ? h('sav-details', {summary: t('links_made', {n: s.links.length}), appearance: 'plain'}, h('div', ...s.links.map(linkRow))) : null)].filter(Boolean));
    }
    load();
    return p;
}

/** The page of a single-use link: it is used up only after a press, so previews in chats do not burn it. */
export function joinScreen(app, token) {
    document.body.classList.add('authp');
    const b = btn(t('join_button'), async () => {
        b.loading = true;
        try {
            const r = await api('share.accept', {token});
            go('?d=' + r.uid);
        } catch (e) {
            oops(e);
            b.loading = false;
            box.replaceChildren(h('sav-empty-state', {
                heading: t('join_bad'),
                text: t('err_' + e.code),
                icon: 'link-2'
            }, btn(t('home'), () => go('./'))));
        }
    }, {size: 'lg', block: true});
    const box = h('div.aform', h('div.bigicon', icon('link')), h('h1', t('join_title')), h('p', t('join_text', {email: state.user.email})), b);
    app.append(h('main.amain', h('sav-card.acard', {appearance: 'elevated'}, box)));
}

export function reportDialog(uid) {
    const reason = h('sav-select', { 'sheet-on-mobile': true,
        label: t('report_reason'),
        value: 'spam'
    }, ...['spam', 'phishing', 'abuse', 'illegal', 'copyright', 'other'].map((r) => h('option', {value: r}, t('reason_' + r))));
    const note = h('sav-textarea', {label: t('report_note'), rows: 3, maxlength: 1000});
    return dialog(t('report'), h('div.stack', h('p.muted', t('report_t')), reason, note), [[t('cancel'), null, {
        appearance: 'outline',
        variant: 'neutral'
    }], [t('send'), async () => {
        await api('report.create', {d: uid, reason: reason.value, note: note.value});
        ok(t('report_sent'));
    }]], {width: '28rem'});
}
