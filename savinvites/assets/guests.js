/**
 * The guests of an invitation, for its hosts: how many are coming (people, with who comes along), maybe, not coming and
 * waiting; every answer with its note and the answers to the questions; an answer written by hand (who answered by
 * phone), a reminder to who said "maybe", the CSV for a spreadsheet; who brings what; the board, where the hosts write
 * news (also by email to the guests who left an address). A co-host who only looks or comments (o.role 'viewer',
 * 'commenter') sees all of it and changes nothing; deleting answers for good is for the owner.
 */
import { btn, confirm, dialog, dropBtn, empty, fail, h, icon, iconBtn, installed, mobile, num, put, segmented, select, toast } from './ui.js';
import { t, when } from './i18n.js';
import { S, api, keep } from './store.js';
import { richText } from './invite.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';

const ANS = { yes: ['success', 'circle-check-big'], maybe: ['warning', 'circle-help'], no: ['neutral', 'circle-x'], wait: ['primary', 'hourglass'] };
export const answerBadge = (a) => { if (!ANS[a]) a = 'no'; return h('sav-badge', { variant: ANS[a][0], appearance: 'soft', pill: true }, icon(ANS[a][1], { style: 'margin-right:.25rem' }), t('a_' + a)); };

export async function guestsView(box, E, o = {}) {
  put(box, skeleton('rows', { n: 6, head: false }));
  let R = await api('inv.guests', undefined, { id: E.id });
  let filter = 'all', query = '';
  const own = !o.role || o.role === 'owner', can = own || o.role === 'editor';
  const apply = (res) => { R = { ...R, ...res }; if (res.event) { Object.assign(E, { counts: res.event.counts, state: res.event.state }); keep(res.event); o.refreshHead?.(); } draw(); };
  const qs = () => R.event.settings.questions;
  const answerText = (q, v) => (v == null ? '' : q.t === 'single' ? q.opts.find((x) => x.id === v)?.label || '' : q.t === 'multi' ? v.map((id) => q.opts.find((x) => x.id === id)?.label).filter(Boolean).join(', ') : String(v));

  /** An answer written (or changed) by the hosts. */
  function editGuest(g) {
    const G = g ? { ...g, answers: { ...g.answers } } : { name: '', email: '', answer: 'yes', adults: 0, kids: 0, note: '', answers: {} };
    const name = h('sav-input', { label: t('guest_name'), value: G.name, maxlength: 80, autofocus: !installed() });
    const email = h('sav-input', { label: t('guest_email'), type: 'email', value: G.email, maxlength: 190 });
    // on a phone the four words side by side are cut
    const ans = mobile() ? select(t('answer'), ['yes', 'maybe', 'no', 'wait'].map((k) => [k, t('a_' + k)]), G.answer, (v) => { G.answer = v; }, { size: 'md' })
      : segmented(t('answer'), G.answer, ['yes', 'maybe', 'no', 'wait'].map((k) => [k, '=' + t('a_' + k), t('a_' + k)]), (v) => { G.answer = v; }, { class: 'wide' });
    const ad = num(t('host_adults'), G.adults, (v) => { G.adults = Math.round(v); }, { min: 0, max: 20 });
    const kd = num(t('kids_with'), G.kids, (v) => { G.kids = Math.round(v); }, { min: 0, max: 20 });
    const note = h('sav-textarea', { label: t('note_label'), value: G.note, rows: 2, resize: 'auto', maxlength: 1000 });
    const qf = qs().map((q) => {
      if (q.t === 'single' || q.t === 'multi') return select(q.title, [['', '—'], ...q.opts.map((x) => [x.id, x.label])], q.t === 'single' ? G.answers[q.id] || '' : (G.answers[q.id] || [])[0] || '', (v) => { G.answers[q.id] = q.t === 'single' ? v : v ? [v] : []; });
      const i = h('sav-input', { label: q.title, value: G.answers[q.id] || '', maxlength: 300 }); i.addEventListener('input', () => { G.answers[q.id] = i.value; }); return i;
    });
    dialog({ title: t(g ? 'edit_guest' : 'add_guest'), width: '30rem', body: h('div.form', g?.byHost === false ? h('p.muted.small', t('edit_guest_t')) : null, name, email, ans, h('div.grid2', ad, kd), qf, note),
      actions: [{ label: t('cancel') }, { label: t('save'), primary: true, run: async () => { apply(await api('inv.guest.save', { id: E.id, guest: g?.id, name: name.value, email: email.value, answer: G.answer, adults: G.adults, kids: G.kids, note: note.value, answers: G.answers })); toast(t('saved'), 'success'); } }] });
  }

  /** SavSplits with a group of the event ready to create: its name and who comes (#/new?kind=event&name=…&people=…). */
  // the answers in the trash of the guests are apart: they count for nothing until they are restored
  const live = () => R.guests.filter((g) => !g.deleted), binned = () => R.guests.filter((g) => g.deleted);
  /** To the trash, with Undo in the message. */
  async function trashGuests(ids, name) {
    apply(await api('inv.guest.trash', { id: E.id, guests: ids }));
    const undo = btn(t('undo'), { size: 'sm', appearance: 'ghost', onclick: async () => apply(await api('inv.guest.restore', { id: E.id, guests: ids })) });
    toast(t('guest_trashed', { n: name }), 'neutral', { action: undo });
  }
  const splitsLink = () => S.splitsUrl + '#/new?' + new URLSearchParams({ kind: 'event', name: (R.event.title || '').slice(0, 80), people: live().filter((g) => g.answer === 'yes').map((g) => g.name.replace(/,/g, ' ')).slice(0, 59).join(',') });

  function guestRow(g) {
    const extra = qs().map((q) => [q.title, answerText(q, g.answers[q.id])]).filter(([, v]) => v);
    const brings = R.items.flatMap((i) => (i.by || []).filter((b) => b.guest === g.id).map((b) => (b.qty > 1 ? b.qty + ' × ' : '') + i.label));
    return h('li.grow', h('div.gmain', h('div.gname', h('b', g.name), g.answer !== 'no' && g.adults + g.kids ? h('span.gplus', '+' + (g.adults + g.kids)) : null, g.byHost ? h('small.muted', { title: t('by_host_t') }, icon('pencil')) : null),
      h('div.gmeta', answerBadge(g.answer), g.email ? h('small.muted', g.email) : null, h('small.muted', g.deleted ? t('trashed_on', { d: when(g.deleted) }) : when(g.updated))),
      g.answer !== 'no' && (g.adults || g.kids) ? h('small', [g.adults ? t(g.adults === 1 ? 'one_adult' : 'n_adults', { n: g.adults }) : '', g.kids ? t(g.kids === 1 ? 'one_kid' : 'n_kids', { n: g.kids }) : ''].filter(Boolean).join(' · ')) : null,
      extra.length ? h('dl.gans', extra.map(([k, v]) => [h('dt', k), h('dd', v)])) : null,
      brings.length ? h('small.gbring', icon('gift'), ' ', brings.join(', ')) : null,
      g.note ? h('blockquote.gnote', g.note) : null),
    (g.deleted ? can : can || g.email) ? dropBtn('ellipsis-vertical', t('more'), g.deleted ? [
      ['rotate-ccw', t('restore'), async () => { apply(await api('inv.guest.restore', { id: E.id, guests: [g.id] })); toast(t('restored'), 'success'); }],
      own ? '-' : null, own ? ['trash-2', t('delete_forever'), async () => { if (await confirm(t('delete_forever'), t('delete_guest_t', { n: g.name }), t('delete_forever'))) apply(await api('inv.guest.delete', { id: E.id, guests: [g.id] })); }, { danger: true }] : null,
    ] : [can ? ['pencil', t('edit'), () => editGuest(g)] : null,
      g.email ? ['square-pen', t('write_savmail'), () => window.open(S.mailUrl + '#/compose?to=' + encodeURIComponent(`${g.name} <${g.email}>`), '_blank', 'noopener')] : null,
      ...(can ? ['yes', 'maybe', 'no'].filter((k) => k !== g.answer).map((k) => [ANS[k][1], t('mark_as', { a: t('a_' + k) }), async () => apply(await api('inv.guest.save', { ...g, id: E.id, guest: g.id, answer: k }))]) : []),
      can ? '-' : null, can ? ['trash', t('to_trash'), () => trashGuests([g.id], g.name), { danger: true }] : null], { caret: false, placement: 'bottom-end' }) : null);
  }

  /** The file of the answers for a spreadsheet: a download, the page stays. */
  const downloadCsv = () => { const a = h('a', { href: `api/?r=inv.csv&id=${E.id}`, download: '' }); document.body.append(a); a.click(); a.remove(); };
  async function remindMaybe() {
    if (!(await confirm(t('remind_maybe'), t('remind_maybe_t'), t('send'), false))) return;
    const res = await api('inv.remind', { id: E.id }); toast(res.sent ? t('reminded', { n: res.sent }) : t('reminded_none'), res.sent ? 'success' : 'neutral');
  }
  async function emptyBin() {
    if (!(await confirm(t('empty_trash'), t('empty_guests_t', { n: binned().length }), t('delete_forever')))) return;
    apply(await api('inv.guest.empty_trash', { id: E.id })); toast(t('trash_emptied'), 'success');
  }

  // the page as the group of SavSplits and the answers of SavForms: a way back and the actions on top, the title, the
  // numbers (sav-stat), then the list with its search and filter; things to bring and the board on the side
  function draw() {
    const c = R.event.counts, st = R.event.settings;
    const trash = filter === 'trash';
    let list = trash ? binned() : live().filter((g) => filter === 'all' || g.answer === filter);
    if (query) { const qq = query.toLowerCase(); list = list.filter((g) => (g.name + ' ' + g.email + ' ' + g.note).toLowerCase().includes(qq)); }
    const back = trash ? btn(t('back_guests'), { icon: 'arrow-left', appearance: 'ghost', size: 'sm', onclick: () => { filter = 'all'; draw(); } })
      : btn(t('back_invite'), { icon: 'arrow-left', appearance: 'ghost', size: 'sm', onclick: () => o.back?.() });
    const more = trash ? null : dropBtn('ellipsis-vertical', t('more'), () => [
      c.maybe && can ? ['bell', t('remind_maybe'), remindMaybe] : null,
      live().length ? ['file-spreadsheet', t('download_csv'), downloadCsv] : null,
      ['receipt', t('split_costs'), () => window.open(splitsLink(), '_blank', 'noopener')],
    ], { caret: false, appearance: 'outline', placement: 'bottom-end' });
    const head = h('div.rhead', back, h('span.spacer'), trash ? (binned().length && own ? btn(t('empty_trash'), { size: 'sm', icon: 'trash-2', variant: 'danger', appearance: 'outline', onclick: emptyBin }) : null)
      : [can ? btn(t('add_guest'), { icon: 'plus', size: 'sm', onclick: () => editGuest(null) }) : null, more]);
    const kidsN = live().filter((g) => g.answer === 'yes').reduce((a, g) => a + g.kids, 0);
    const title = h('div.rtitle', h('h1', trash ? t('trash') : t('guests')), h('p.muted', trash ? t('guests_trash_t') : [t('answers_n_line', { n: c.yes }), kidsN === 1 ? t('one_kid') : kidsN ? t('kids_line', { n: kidsN }) : ''].filter(Boolean).join(' · ')));
    const stat = (label, value, ic, caption) => h('sav-stat', { label, value: String(value), icon: ic, caption: caption || null });
    const stats = trash ? null : h('div.gstats', stat(t('stat_yes'), c.heads, 'circle-check-big', st.capacity ? t('cap_line', { a: c.heads, b: st.capacity }) : null), stat(t('stat_maybe'), c.maybe, 'circle-help'), stat(t('stat_no'), c.no, 'circle-x'),
      c.wait || st.capacity ? stat(t('stat_wait'), c.wait, 'hourglass') : null);
    // the search and the filter of the list (as the expenses of SavSplits); the trash of the guests when it has something
    const search = h('sav-input', { type: 'search', placeholder: t('search_guests'), clearable: true, size: 'sm', value: query, 'aria-label': t('search_guests') }, icon('search', { slot: 'prefix' }));
    search.addEventListener('input', () => { query = search.value.trim(); clearTimeout(search._t); search._t = setTimeout(() => { draw(); box.querySelector('.gtool sav-input')?.focus(); }, 250); });
    search.addEventListener('sav-clear', () => { query = ''; draw(); });
    const pick = trash ? null : select(null, [['all', t('all_answers')], ...['yes', 'maybe', 'no', 'wait'].map((k) => [k, t('a_' + k)])], filter, (v) => { filter = v || 'all'; draw(); }, { 'aria-label': t('answer'), class: 'gfilter' });
    const nBin = binned().length;
    const tool = h('div.gtool', search, pick, !trash && nBin ? btn(t('trash_n', { n: nBin }), { size: 'sm', appearance: 'ghost', icon: 'trash', onclick: () => { filter = 'trash'; query = ''; draw(); } }) : null);
    // nothing to search yet: only the empty state, not a search and a filter of nothing
    const guests = h('sav-card.gcard.glistc', trash || live().length || nBin ? tool : null,
      list.length ? h('ul.glist', list.map(guestRow)) : trash ? empty('trash', t('e_trash'), t('guests_trash_e')) : live().length ? empty('search', t('nothing_found'), '')
        : empty('users', t('no_guests'), t(E.status === 'draft' ? 'no_guests_draft' : 'no_guests_t'), E.status !== 'draft' && can ? btn(t('share'), { icon: 'user-plus', onclick: () => o.shareDialog?.() }) : null));
    put(box, h('div.gwrap', head, title, stats, trash ? guests : h('div.gbody', guests, h('div.gcol', bringCard(), boardCard()))));
  }

  function bringCard() {
    const st = R.event.settings;
    if (!st.bring) return h('sav-card.gcard', h('h2', t('bring_title')), h('p.muted.small', t('bring_off')), can ? h('div', btn(t('turn_on'), { size: 'sm', icon: 'gift', onclick: () => o.panel?.('bring') })) : null);
    return h('sav-card.gcard', h('h2', st.bringTitle || t('bring_title')), R.items.length ? h('ul.ilist.gitems', R.items.map((it) => h('li' + (it.taken >= it.qty ? '.full' : ''), h('div.grow',
      h('b', it.label), h('sav-progress-bar', { value: it.taken, max: it.qty, 'aria-label': t('bring_count', { a: it.taken, b: it.qty }), variant: it.taken >= it.qty ? 'success' : 'primary', style: '--height:.4rem' }), h('small.muted', t('bring_count', { a: it.taken, b: it.qty })),
      it.by?.length ? h('small', it.by.map((b) => b.name + (b.qty > 1 ? ' ×' + b.qty : '')).join(', ')) : null)))) : h('p.muted.small', t('no_items')));
  }

  function boardCard() {
    const ta = h('sav-textarea', { rows: 3, resize: 'auto', maxlength: 3000, placeholder: t('news_ph'), 'aria-label': t('news') });
    const mail = h('sav-switch', { size: 'sm', checked: true }, t('news_mail'));
    const posts = R.posts;
    return h('sav-card.gcard', h('h2', t('board')), h('p.muted.small', t('board_host_t')),
      !can ? null : h('div.icompose', ta, h('div.prow.wrap', S.config.mailReady === false ? null : mail, h('div.spacer'), btn(t('news_send'), { icon: 'megaphone', size: 'sm', variant: 'primary', appearance: 'soft', onclick: async () => {
        if (!ta.value.trim()) return;
        const res = await api('inv.post', { id: E.id, body: ta.value, mail: S.config.mailReady !== false && mail.checked });
        R.posts = res.posts; draw(); toast(res.mailed ? t('news_mailed', { n: res.mailed }) : t('news_posted'), 'success');
      } }))),
      posts.length ? h('ul.iposts', posts.map((p) => h('li' + (p.host ? '.host' : ''), h('div.iph', p.host ? h('span.ihost', icon('megaphone'), t('from_hosts')) : null, h('b', p.name), h('small.muted', when(p.when)),
        p.mailed ? h('small.muted', { title: t('mailed_t') }, icon('mail'), ' ', String(p.mailed)) : null, h('span.spacer'),
        !can ? null : iconBtn('trash', t('delete'), async () => { if (!(await confirm(t('delete_post'), t('delete_post_t'), t('delete')))) return; const res = await api('inv.post.delete', { id: E.id, post: p.id }); R.posts = res.posts; draw(); })),
      richText(p.body)))) : h('p.muted.small', t('board_empty')));
  }

  /** For the search of actions (⌘J), asked each time it opens: only what this host can do. */
  o.actions?.(() => {
    const trash = filter === 'trash', to = (f) => () => { filter = f; draw(); }, n = (k) => live().filter((g) => k === 'all' || g.answer === k).length;
    if (trash) return [['arrow-left', t('back_guests'), to('all')], own && binned().length ? ['trash-2', t('empty_trash'), emptyBin] : null,
      ...(can ? binned().slice(0, 40).map((g) => ['rotate-ccw', `${g.name} › ${t('restore')}`, async () => { apply(await api('inv.guest.restore', { id: E.id, guests: [g.id] })); toast(t('restored'), 'success'); }]) : [])];
    return [
      can ? ['plus', t('add_guest'), () => editGuest(null)] : null,
      can && R.event.counts.maybe ? ['bell', t('remind_maybe'), remindMaybe] : null,
      can ? ['megaphone', `${t('board')} › ${t('news')}`, () => { const f = box.querySelector('.icompose sav-textarea'); f?.scrollIntoView({ block: 'center' }); f?.focus(); }, null, t('board_host_t')] : null,
      live().length ? ['file-spreadsheet', t('download_csv'), downloadCsv] : null,
      ['receipt', t('split_costs'), () => window.open(splitsLink(), '_blank', 'noopener'), null, t('split_costs_t')],
      ...['all', 'yes', 'maybe', 'no', 'wait'].filter((k) => k !== filter && n(k)).map((k) => [k === 'all' ? 'users' : ANS[k][1], `${t('answer')} › ${t(k === 'all' ? 'all_answers' : 'a_' + k)}`, to(k), null, String(n(k))]),
      binned().length ? ['trash', t('trash'), () => { query = ''; to('trash')(); }, null, t('guests')] : null,
      ...(can ? live().slice(0, 40).map((g) => ['pencil', `${g.name} › ${t('edit')}`, () => editGuest(g)]) : []),
    ];
  });
  draw();
  return () => {};
}
