/**
 * Home: the groups of the account (and My spending, #/spending: assets/budget.js, beside the same side menu), as in SavSchedules, SavDocuments and SavPresentations: the side with "New", the views
 * and two numbers; the title with sort, grid or list and "Open a file"; the box to start a group from a template; the cards.
 */
import { btn, confirm, copyText, dialog, drop, empty, fail, h, icon, iconBtn, item, primary, put, select, tile, toast } from './ui.js';
import { t, when } from './i18n.js';
import { S, api, loadGroups } from './store.js';
import { brand, commands, credit, go, prefs, setPrefs, userMenu } from './account.js';
import { curOptions, money } from './money.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';

/** The templates of a group: [kind, icon, colour]. The condominium starts with a table of thousandths. */
export const KINDS = [['trip', 'plane', '#1f56d1'], ['home', 'house', '#0b7a87'], ['couple', 'heart', '#c2307a'], ['event', 'party-popper', '#6a2cf0'], ['team', 'users', '#0e7b58'], ['condo', 'building', '#4a5875'], ['personal', 'user', '#7a5c3e'], ['generic', 'wallet', '#1a7f37']];
export const kindOf = (k) => KINDS.find((x) => x[0] === k) || KINDS[KINDS.length - 1];
export const groupIcon = (g) => g.icon || kindOf(g.kind)[1];
const linkUrl = (code) => location.origin + location.pathname.replace(/[^/]*$/, '') + '#/j/' + code;

/** What a balance means for the account: "you get back", "you owe", "settled up". */
export function balanceText(v, cur) {
  if (v === null || v === undefined) return [t('not_member'), 'none'];
  if (v > 0) return [t('you_get', { a: money(v, cur) }), 'pos'];
  if (v < 0) return [t('you_owe', { a: money(-v, cur) }), 'neg'];
  return [t('settled'), 'zero'];
}

/** The picture of a card: the icon of the group on its colour, what the account gets back or owes, the kind. */
function thumb(g) {
  // a personal group has no balance: what was spent this month
  if (g.kind === 'personal') return h('div.cthumb', { style: `--c:${g.color}` }, h('div.gtile', icon(groupIcon(g))), h('div.tstat', h('strong', money(g.month || 0, g.currency)), h('small', t('spent_month'))), h('span.ckind', icon('user')));
  const v = g.balance;
  const stat = v === null ? h('div.tstat', h('strong', money(g.total, g.currency)), h('small', t('spent'))) : h('div.tstat', h('strong.' + (v > 0 ? 'pos' : v < 0 ? 'neg' : 'zero'), v ? money(Math.abs(v), g.currency) : t('settled')), h('small', v > 0 ? t('to_get') : v < 0 ? t('to_give') : t('n_expenses', { n: g.expenses })));
  return h('div.cthumb', { style: `--c:${g.color}` }, h('div.gtile', icon(groupIcon(g))), stat, h('span.ckind', icon(kindOf(g.kind)[1])));
}

/** The sections of the home, in their own order (v: the address, #/<v>); Recent is not pinned at first (SavOffice.home). */
export const sections = () => [['all', '', 'all_groups', 'layout-grid'], ['recent', 'recent', 'recent', 'clock'], ['starred', 'starred', 'starred', 'star'], ['spending', 'spending', 'my_spending', 'pie-chart'], ['get', 'get', 'v_get', 'arrow-down-left'], ['owe', 'owe', 'v_owe', 'arrow-up-right'], ['mine', 'mine', 'v_mine', 'user'], ['archived', 'archived', 'archived', 'archive']]
  .map(([id, v, k, icon]) => ({ id, v, icon, label: t(k), short: id === 'spending' ? t('my_spending_s') : id === 'all' ? t('all_groups_s') : null, keep: id === 'all' || null, off: id === 'recent' || null }));

export async function homeScreen(root, view = '') {
  let term = '';
  const mode = () => prefs().view || 'grid';
  const main = h('main.hmain'), side = h('nav.hside', { 'aria-label': t('my_groups') });
  const q = h('sav-input', { type: 'search', placeholder: t('search_groups'), 'aria-label': t('search'), clearable: true, pill: true }, icon('search', { slot: 'prefix' }));
  q.addEventListener('input', () => { term = q.value.trim().toLowerCase(); draw(); });
  q.addEventListener('sav-clear', () => { term = ''; draw(); });
  put(root, h('div.home', h('header.htop', brand(), h('div.hsearch', q), h('div.spacer'), userMenu()), h('div.hbody', side, main), credit()));
  put(main, skeleton('cards'));
  await loadGroups();
  const reload = async () => { await loadGroups(); draw(); };

  const V = {
    '': ['all_groups', 'layout-grid', () => S.groups.filter((g) => !g.archived)],
    recent: ['recent', 'clock', () => S.groups.filter((g) => !g.archived).sort((a, b) => b.updated.localeCompare(a.updated)).slice(0, 50)],
    starred: ['starred', 'star', () => S.groups.filter((g) => !g.archived && g.starred)],
    spending: ['my_spending', 'pie-chart', () => []],
    get: ['v_get', 'arrow-down-left', () => S.groups.filter((g) => !g.archived && g.balance > 0)],
    owe: ['v_owe', 'arrow-up-right', () => S.groups.filter((g) => !g.archived && g.balance < 0)],
    mine: ['v_mine', 'user', () => S.groups.filter((g) => !g.archived && g.owner)],
    archived: ['archived', 'archive', () => S.groups.filter((g) => g.archived)],
  };
  if (!V[view]) view = '';
  // the sections of the home: which are pinned and in which order is chosen in Settings (SavOffice.home,
  // ../../assets/savoffice/savoffice.js); the others are under «More sections». Recent is not pinned at first.
  const HOME = window.SavOffice?.home;
  const defs = sections();
  // phones and tablets: the pinned sections in the bar at the bottom of SavOffice, the others under "More" (the menu on the side is left out)
  let bnav = null;
  const bottom = () => {
    const b = HOME ? HOME.bar('savsplits', defs) : { defs, max: 5 };
    const nb = window.SavOffice?.bottomNav?.({ label: t('my_groups'), current: view || 'all', max: b.max, items: b.defs.map((d) => ({ value: d.id, icon: d.icon, label: d.label, short: d.short, href: '#/' + d.v })) });
    if (!nb) return;
    if (bnav) bnav.replaceWith(nb); else root.firstElementChild?.append(nb);
    bnav = nb;
  };
  bottom();
  const onHome = (e) => { if (e.detail?.app === 'savsplits' && main.isConnected) { bottom(); draw(); } };
  addEventListener('savoffice-home', onHome);

  function drawSide() {
    const count = { starred: V.starred[2]().length, get: V.get[2]().length, owe: V.owe[2]().length, archived: V.archived[2]().length, spending: S.capsOver };
    const it = (v) => { const x = item(v, V[v][1], t(V[v][0])); x.toggleAttribute('current', view === v); if (count[v]) x.append(h('sav-badge', { slot: 'suffix', appearance: 'soft', variant: v === 'spending' ? 'danger' : 'neutral', pill: true, title: v === 'spending' ? t(count[v] === 1 ? 'caps_over_1' : 'caps_over_n', { n: count[v] }) : null }, v === 'spending' ? '!' : String(count[v]))); return x; };
    const make = (d) => it(d.v);
    const menu = h('sav-menu', { label: t('my_groups'), selectable: true }, HOME ? HOME.menu('savsplits', defs, make, view || 'all') : defs.map(make));
    menu.addEventListener('sav-select', (e) => { if (e.detail.value != null) go('#/' + e.detail.value); });
    // the two numbers: in the currency of most groups
    const by = {};
    for (const g of S.groups) if (!g.archived) by[g.currency] = (by[g.currency] || 0) + 1;
    const cur = Object.keys(by).sort((a, b) => by[b] - by[a])[0] || prefs().currency || 'EUR';
    const sum = (f) => S.groups.filter((g) => !g.archived && g.currency === cur && g.balance && f(g.balance)).reduce((a, g) => a + Math.abs(g.balance), 0);
    put(side, primary(t('new_group'), { icon: 'plus', size: 'lg', block: true, class: 'newbtn', onclick: () => newGroupDialog() }), menu,
      h('div.sidebox', h('div', h('strong.pos', money(sum((v) => v > 0), cur)), h('small.muted', t('to_get'))), h('div', h('strong.neg', money(sum((v) => v < 0), cur)), h('small.muted', t('to_give')))),
      // a whole outline button, as Join a class in SavClasses: lined up with «New group» on phones
      btn(t('open_link'), { icon: 'link', block: true, size: matchMedia('(max-width: 900px)').matches ? 'lg' : 'md', class: 'sidelink', onclick: () => joinDialog() }));
  }

  // what was taken out of the list without deleting it: «Hidden» in the title (SavOffice.lists, ../../assets/savoffice/savoffice.js)
  const LS = window.SavOffice?.lists?.('savsplits', () => { if (main.isConnected && view !== 'spending') draw(); });
  function menuOf(g) {
    return [['folder-open', t('open'), () => go('#/g/' + g.id)],
      g.kind === 'personal' ? null : ['link', t('copy_link'), async () => { const d = await api('splits.group', undefined, { id: g.id }); if (d.group.link) copyText(linkUrl(d.group.link), t('link_copied')); else toast(t('share_ask_owner'), 'neutral'); }],
      // the star of the card, also from the menu (as in SavDocuments)
      ['star' + (g.starred ? '-off' : ''), t(g.starred ? 'unstar' : 'star'), () => setStar(g, !g.starred)],
      ['download', t('save_savspl'), async () => { const d = await api('splits.group', undefined, { id: g.id }); (await import('./files.js')).saveSavspl(d); }], '-',
      g.me ? ['archive', t(g.archived ? 'unarchive' : 'archive'), async () => { await api('splits.group.archive', { id: g.id, archived: !g.archived }); toast(t(g.archived ? 'unarchived_done' : 'archived_done'), 'success'); reload(); }] : null,
      g.owner ? ['trash-2', t('delete_group'), async () => { if (await confirm(t('delete_group'), t('delete_group_t', { n: g.name, x: g.expenses }), t('delete_forever'))) { await api('splits.group.delete', { id: g.id }); toast(t('group_deleted'), 'success'); reload(); } }, { danger: true }] : null];
  }

  // the favourite button of SavComponents, as in SavDocuments and SavPresentations: the star fills when it is on
  function star(g) {
    const x = h('sav-favourite-button.starb', { icon: 'star', appearance: 'ghost', size: 'sm', label: t('starred'), pressed: !!g.starred, class: g.starred ? 'on' : '', onclick: (e) => e.stopPropagation(), onkeydown: (e) => e.stopPropagation() });
    x.addEventListener('change', (e) => { const on = !!e.detail?.pressed; x.classList.toggle('on', on); setStar(g, on, 300); });
    return x;
  }
  // the same for the star of the card and the entry of its menu
  async function setStar(g, on, wait = 0) { g.starred = on; try { await api('splits.group.star', { id: g.id, on }); } catch (err) { g.starred = !on; fail(err); } setTimeout(draw, wait); }

  function card(g) {
    // two pieces, as the cards of SavSchedules and SavDocuments, so the line is not cut: the total is on the page of the group
    const meta = [g.kind === 'personal' ? t('personal_title') : t('n_people', { n: g.people }), g.expenses ? when(g.updated) : t('no_expenses_yet')].join(' · ');
    const more = drop(h('sav-button', { icon: 'ellipsis-vertical', label: t('more'), appearance: 'ghost', size: 'sm', square: true }), (LS ? LS.into(menuOf(g), g.id, g.name) : menuOf(g)).filter(Boolean), { placement: 'bottom-end', label: g.name });
    more.addEventListener('click', (e) => e.stopPropagation());
    const badge = g.kind === 'personal' ? h('div.cbadges', h('sav-badge', { variant: 'neutral', appearance: 'soft', pill: true }, icon('user'), ' ', t('personal_badge')))
      : !g.owner && g.me ? h('div.cbadges', h('sav-badge', { variant: 'neutral', appearance: 'soft', pill: true }, icon('users'), ' ', t('shared_with_me'))) : null;
    return tile(g.name, () => go('#/g/' + g.id), { class: 'card' + (g.archived ? ' away' : '') }, thumb(g), badge, h('div.cinfo', h('div', h('b', g.name), h('small', meta)), star(g), more));
  }

  function quick() {
    const tl = ([k, ic, c]) => tile(t('k_' + k), () => newGroupDialog(k), { class: 'qt', style: `--c:${c}` }, h('div.qpic', icon(ic)), h('div', h('strong', t('k_' + k)), h('small.muted', t('k_' + k + '_t'))));
    return h('sav-card.quick', h('div.qhead', h('h2', t('start_new')), btn(t('all_templates'), { size: 'sm', appearance: 'ghost', 'icon-end': 'arrow-right', onclick: () => newGroupDialog() })), h('div.qrow', KINDS.slice(0, 6).map(tl)));
  }

  function draw() {
    drawSide();
    if (view === 'spending') {
      import('./budget.js').then((m) => m.spendingView(main, term)).catch(fail);
      commands([t('my_spending'), [['file-up', t('import_bank'), () => import('./bankcsv.js').then((m) => m.importDialog())], ['target', t('set_caps'), () => import('./budget.js').then((m) => m.capsDialog())], ['tag', t('keywords'), () => import('./budget.js').then((m) => m.keywordsDialog())]]],
        [t('my_groups'), Object.keys(V).map((v) => [V[v][1], t(V[v][0]), '#/' + v])]);
      return;
    }
    let shown = V[view][2]();
    if (term) shown = shown.filter((g) => (g.name + ' ' + g.names.join(' ')).toLowerCase().includes(term));
    const sort = prefs().sort || 'updated';
    // Recent keeps its own order (the latest changed first): no sort menu
    const ordered = view !== 'recent' || !!term;
    if (ordered) shown = [...shown].sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name) : sort === 'balance' ? (b.balance ?? 0) - (a.balance ?? 0) : b.updated.localeCompare(a.updated)));
    if (LS) shown = LS.pick(shown, !['starred', 'archived'].includes(view));
    const sorter = drop(h('sav-button', { caret: true, appearance: 'ghost', variant: 'neutral', size: 'sm' }, t('sort_' + sort)), ['updated', 'balance', 'name'].map((k) => ['', t('sort_' + k), () => setPrefs({ sort: k }).then(draw).catch(fail), { check: sort === k }]), { placement: 'bottom-end' });
    const viewBtn = iconBtn(mode() === 'grid' ? 'list' : 'layout-grid', t(mode() === 'grid' ? 'as_list' : 'as_grid'), () => setPrefs({ view: mode() === 'grid' ? 'list' : 'grid' }).then(draw));
    const head = h('div.hhead', h('h1', LS?.title() ? LS.title() : term ? t('results_for', { q: term }) : t(V[view][0])), h('div.spacer'), LS?.button(), ordered ? sorter : null, viewBtn,
      // on an installed phone the button under the sections has no place of its own: it is here
      document.documentElement.dataset.installed && matchMedia('(max-width: 900px)').matches ? iconBtn('link', t('open_link'), () => joinDialog()) : null, btn(t('open_file'), { size: 'sm', icon: 'file-up', appearance: 'outline', variant: 'neutral', onclick: () => import('./files.js').then((m) => m.openFileDialog()) }));
    const none = term ? empty('search', t('nothing_found'), '') : view === 'archived' ? empty('archive', t('no_archived'), t('no_archived_t')) : view === 'starred' ? empty('star', t('empty_starred'), t('empty_starred_t')) : view === 'recent' ? empty('clock', t('no_recent'), t('no_recent_t')) : view ? empty(V[view][1], t('none_here'), '') : empty('wallet', t('no_groups'), t('no_groups_t'), primary(t('new_group'), { icon: 'plus', onclick: () => newGroupDialog() }));
    put(main, head, view === '' && !term && !LS?.only() ? quick() : null, view === '' && !term && shown.length && !LS?.only() ? h('h2', t('recent')) : null, shown.length ? h('div.' + (mode() === 'grid' ? 'grid' : 'rows'), shown.map(card)) : none);
    commands([t('new_group'), [['plus', t('new_group'), () => newGroupDialog(), 'Alt+Shift+N'], ...KINDS.map(([k, ic]) => [ic, t('k_' + k), () => newGroupDialog(k)]), ['file-up', t('open_file'), () => import('./files.js').then((m) => m.openFileDialog())], ['link', t('open_link'), () => joinDialog()]]],
      [t('my_groups'), Object.keys(V).map((v) => [V[v][1], t(V[v][0]), '#/' + v])],
      [t('recent'), (LS ? LS.out(S.groups) : S.groups).filter((g) => !g.archived).slice(0, 80).map((g) => [groupIcon(g), g.name, '#/g/' + g.id])]);
  }
  draw();
  document.title = t(V[view][0]) + ' – SavSplits';
  if (S.pendingFile) import('./files.js').then((m) => m.openPending());
  const onKey = (e) => { if (e.code === 'KeyN' && e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey && !document.querySelector('sav-dialog[open]') && !e.composedPath().some((x) => /^(input|textarea|sav-input|sav-textarea|sav-select|sav-chip-input)$/.test(x.localName || ''))) { e.preventDefault(); newGroupDialog(); } };
  const onFocus = () => { if (document.visibilityState === 'visible') { if (view === 'spending') S.mine = null; reload().catch(() => {}); } };
  // the budget changed (caps, an import): the numbers again
  const onBudget = () => reload().catch(fail);
  addEventListener('keydown', onKey);
  addEventListener('savsplits-budget', onBudget);
  document.addEventListener('visibilitychange', onFocus);
  if (view === 'spending') S.mine = null; // read again each time the view opens
  return () => { LS?.stop(); removeEventListener('savoffice-home', onHome); removeEventListener('keydown', onKey); removeEventListener('savsplits-budget', onBudget); document.removeEventListener('visibilitychange', onFocus); };
}

/** The link of a group someone shared: pasted here, it opens. */
function joinDialog() {
  const i = h('sav-input', { label: t('join_link'), placeholder: t('join_ph'), help: t('join_link_t'), autofocus: true });
  dialog({ title: t('open_link'), width: '28rem', body: i, actions: [{ label: t('cancel') }, { label: t('open'), primary: true, run: () => {
    const m = String(i.value).match(/(?:#\/j\/)?([A-Za-z0-9]{16})\b/);
    if (!m) throw Object.assign(new Error(), { code: 'link_invalid' });
    go('#/j/' + m[1]);
  } }] });
}

/** New: a name, a template, the currency and the people (the account is one of them); "Create". As in SavSchedules. */
export function newGroupDialog(kind = 'trip', given = {}) {
  let k = KINDS.some(([x]) => x === kind) ? kind : 'trip';
  const name = h('sav-input', { label: t('group_name'), maxlength: 80, autofocus: !document.documentElement.dataset.installed, value: String(given.name || '').slice(0, 80) });
  const cards = {};
  const tables = h('div.condo-t', h('p.muted.small', t('condo_tables_t')),
    ...[['prop', t('tbl_prop'), true], ['stairs', t('tbl_stairs')], ['lift', t('tbl_lift')], ['heat', t('tbl_heat')]].map(([id, label, on]) => h('sav-checkbox', { value: id, checked: on || null, 'data-name': label }, label)));
  const alone = h('sav-alert', { variant: 'neutral', appearance: 'soft' }, icon('user', { slot: 'icon' }), t('personal_only'));
  const mark = () => { Object.entries(cards).forEach(([x, c]) => c.classList.toggle('on', x === k)); name.placeholder = t('k_' + k + '_ph'); tables.hidden = k !== 'condo'; people.hidden = k === 'personal'; alone.hidden = k !== 'personal'; };
  const pre = ([id, ic, c]) => (cards[id] = tile(t('k_' + id), () => { k = id; mark(); }, { class: 'pret', style: `--c:${c}` }, icon(ic), h('div', h('strong', t('k_' + id)), h('small.muted', t('k_' + id + '_t')))));
  const cur = select(t('currency'), curOptions(), prefs().currency || 'EUR', null, { searchable: true });
  const people = h('sav-chip-input', { label: t('others'), multiple: true, placeholder: t('others_ph'), help: t('others_t', { me: S.user.name }), 'max-terms': 59 });
  if (given.people) people.value = String(given.people).split(',').map((x) => x.trim()).filter(Boolean).slice(0, 59).join(',');
  const body = h('div.form', name, h('sav-label', { appearance: 'plain', case: 'normal', variant: 'neutral' }, t('template')), h('div.presets', KINDS.map(pre)), tables, alone, h('div.grid2', cur, h('div')), people,
    h('div', btn(t('open_file'), { icon: 'file-up', size: 'sm', appearance: 'ghost', onclick: () => { d.hide(); import('./files.js').then((m) => m.openFileDialog()); } })));
  mark();
  const d = dialog({ title: t('new_group'), width: '44rem', body, actions: [{ label: t('cancel') }, { label: t('create'), icon: 'plus', primary: true, run: async () => {
    const others = k === 'personal' ? [] : String(people.value || '').split(',').map((x) => x.trim()).filter(Boolean);
    const tbl = k === 'condo' ? [...tables.querySelectorAll('sav-checkbox')].filter((c) => c.checked).map((c) => ({ id: c.value, name: c.dataset.name })) : [];
    const [, ic, color] = kindOf(k);
    const r = await api('splits.group.create', { name: name.value.trim() || name.placeholder, kind: k, icon: ic, color, currency: cur.value || 'EUR', members: [{ name: S.user.name, me: true }, ...others.map((n) => ({ name: n }))], tables: tbl });
    go('#/g/' + r.group.id + (k === 'condo' ? '/people' : ''));
  } }] });
  body.addEventListener('dblclick', (e) => { if (e.target.closest('.pret')) d.primary?.click(); });
}
