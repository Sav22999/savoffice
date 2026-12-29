/** Home: the templates to start a new diagram, the diagrams of the account (grid or list, search, sort), the starred ones, the ones other
 *  people share with this account (Shared with me) and the trash. */
import { btn, confirm, copyText, dialog, drop, empty, fail, h, icon, iconBtn, item, mobile, primary, put, ask, tile, toast, touch, inApp } from './ui.js';
import { getLang, t, when } from './i18n.js';
import { S, api, guestId, guests } from './store.js';
import { brand, commands, credit, go, prefs, setPrefs, userMenu } from './account.js';
import { TEMPLATES, cleanItems, cleanSettings, defaultSettings } from './model.js';
import { diagramSVG } from './shapes.js';
import { layoutTree } from './layout.js';
import { ACCEPT, readDiagramFile, saveSavdia } from './files.js';
import { did, historyDialog, HISTORY_ICON, undoKeys, undoSetup, undoText } from '../../assets/savoffice/undo.js';
import { reportDialog } from '../../assets/savoffice/report.js';
import { shareLabel } from '../../assets/savoffice/levels.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';

/** The home on screen draws itself again (an undo can come after it was left: then the next visit shows it). */
let repaint = () => {};
/** A diagram of the account by its id, as it is now in the page. */
const byId = (id) => S.diagrams.find((x) => x.id === id);
/** A diagram of this account (not one shared with it by someone else). */
const own = (b) => b.mine !== false;

/** The items of a template, laid out when it is a tree (org chart, mind map). */
export function fromTemplate(k) {
  const tp = TEMPLATES.find((x) => x[0] === k) || TEMPLATES[0], d = tp[2](getLang() === 'it');
  let list = d.items;
  if (d.tree) {
    const { moves, ends } = layoutTree(list, d.tree.root, d.tree.dir);
    list = list.map((i) => (moves.has(i.id) ? { ...i, ...moves.get(i.id) } : ends.has(i.id) ? { ...i, ...ends.get(i.id) } : i));
  }
  return list;
}
const previews = new Map();
/** A small picture of a template, drawn once. */
function preview(k) {
  if (!previews.has(k)) previews.set(k, k === 'blank' ? '' : diagramSVG(fromTemplate(k), defaultSettings(), { pad: 24 }).replace(/width="\d+" height="\d+"/, 'width="100%" height="100%" preserveAspectRatio="xMidYMid meet"'));
  return h('div.paper.tplp', { html: previews.get(k) || `<svg viewBox="0 0 160 100"><rect width="160" height="100" fill="#fff"/><path d="M80 38v24M68 50h24" stroke="#4352d6" stroke-width="3" stroke-linecap="round"/></svg>` });
}

export async function create(settings, title = '', items = [], thumb = '') {
  // without an account (SavOffice.guest): a diagram of this visit only, in memory while the page is open
  if (!S.user) {
    const id = guestId();
    guests.set(id, { id, title: title || t('untitled'), settings: cleanSettings(settings), list: cleanItems(items) });
    return go('#/d/' + id);
  }
  const r = await api('dg.create', { title: title || t('untitled'), settings, items, thumb, lang: getLang() });
  S.diagrams.unshift({ ...r.diagram, list: undefined, settings: undefined });
  go('#/d/' + r.diagram.id);
}
const fromTpl = (k, title = '') => create(defaultSettings(prefs()), title || (k === 'blank' ? '' : t('t_' + k)), fromTemplate(k));

export async function openFile(file) {
  const d = await readDiagramFile(file);
  await create(d.settings, d.title, d.items);
  toast(t('opened_file'), 'success');
}

/** «Use it without an account»: a new diagram (from a template too) or a file of the device, for this visit only (nothing is saved). */
export function guestStart() {
  dialog({ title: t('guest_title'), width: '28rem', body: [h('p', t('guest_text')), h('p.muted.small', t('guest_text2'))],
    actions: [{ label: t('cancel') }, { label: t('open_file'), icon: 'file-up', run: () => { pickDiagramFile(); } }, { label: t('new_diagram'), icon: 'plus', primary: true, run: () => { setTimeout(() => newDiagram()); } }] });
}
const pickDiagramFile = () => { const f = h('input', { type: 'file', accept: ACCEPT }); f.addEventListener('change', () => f.files[0] && openFile(f.files[0]).catch(fail)); f.click(); };

/**
 * From the sketch to the diagram: the boards of SavWhiteboard (same account, same session), one to pick; its shapes,
 * texts and arrows become a diagram (sketch.js). Resolves {title, items} or null.
 */
export function pickBoard() {
  // the boards are those of the account: a guest gets the window that says so (SavOffice.guest)
  if (!S.user) { window.SavOffice?.guest?.need?.(t('from_board')); return Promise.resolve(null); }
  return new Promise((res) => {
    let out = null;
    const wait = skeleton('cards', { head: false, n: 6 });
    wait.style.gridColumn = '1 / -1'; // across all the columns of the grid
    const grid = h('div.bpick', wait);
    const d = dialog({ title: t('from_board'), width: '44rem', body: [h('p.muted', t('from_board_t')), grid], actions: [{ label: t('cancel') }], onclose: () => res(out) });
    fetch('../savwhiteboard/api/?r=wb.init', { cache: 'no-store', headers: { 'X-Lang': getLang() } }).then((r) => r.json()).then((r) => {
      const boards = (r.boards || []).filter((b) => !b.trashed);
      if (!r.ok || !boards.length) return put(grid, empty('whiteboard', t(r.ok ? 'no_boards' : 'boards_off'), '', btn('SavWhiteboard', { href: '../savwhiteboard/', target: '_blank', icon: 'external-link' })));
      put(grid, boards.map((b) => tile(b.title, async () => {
        try {
          const g = await fetch('../savwhiteboard/api/?r=wb.get&quiet=1&id=' + encodeURIComponent(b.id), { cache: 'no-store' }).then((x) => x.json());
          if (!g.ok) throw Object.assign(new Error(g.error), { code: g.error });
          const { fromBoard } = await import('./sketch.js');
          out = fromBoard({ title: g.board.title, items: g.board.list });
          d.hide();
        } catch (e) { fail(e); }
      }, { class: 'tpl' }, h('div.thumbw', { style: `background:${b.bg || '#fff'}` }, b.thumb ? h('img', { src: b.thumb, alt: '', loading: 'lazy' }) : null), h('span.tname', b.title))));
    }).catch(() => put(grid, empty('cloud-off', t('boards_off'), '')));
  });
}
export async function fromBoardScreen() {
  const d = await pickBoard();
  if (d) { await create(defaultSettings(prefs()), d.title, d.items); toast(t('sketch_done'), 'success'); }
}
/** #/from-board/<id>: SavWhiteboard sends a board here ("Turn into a diagram"). */
export async function convertBoard(bid) {
  const g = await fetch('../savwhiteboard/api/?r=wb.get&quiet=1&id=' + encodeURIComponent(bid), { cache: 'no-store' }).then((x) => x.json()).catch(() => null);
  if (!g?.ok) throw Object.assign(new Error('board_missing'), { code: 'board_missing' });
  const { fromBoard } = await import('./sketch.js');
  const d = fromBoard({ title: g.board.title, items: g.board.list });
  history.replaceState(null, '', '#/');
  await create(defaultSettings(prefs()), d.title, d.items);
  toast(t('sketch_done'), 'success');
}

/** New: a name and a template, then Create. As in SavDocuments and SavPresentations; it is also "All templates". */
export function newDiagram(start) {
  let pick = start || TEMPLATES[0][0];
  const name = h('sav-input', { label: t('title_l'), placeholder: t('untitled'), maxlength: 160, autofocus: !touch, enterkeyhint: 'go' });
  const cards = {};
  const mark = () => Object.entries(cards).forEach(([k, c]) => c.classList.toggle('on', k === pick));
  const grid = h('div.ppick', TEMPLATES.map(([k]) => (cards[k] = tile(t('t_' + k), () => { pick = k; mark(); }, { class: 'tpl' }, preview(k), h('span.tname', t('t_' + k))))));
  mark();
  const d = dialog({ title: t('new_diagram'), width: '46rem', body: h('div.form', name, h('div', h('span.flabel', t('template_l')), grid)), actions: [{ label: t('cancel') }, { label: t('create'), icon: 'plus', primary: true, run: () => fromTpl(pick, name.value.trim()) }] });
  grid.addEventListener('dblclick', () => d.primary?.click());
}

/** The sections of the home, in their own order (v: the address, #/<v>; short: the name in the bar at the bottom); Recent is
 *  not pinned at first (SavOffice.home). */
export const sections = () => [['all', '', 'my_diagrams', 'layout-grid', 'nav_diagrams'], ['recent', 'recent', 'recent', 'clock'], ['starred', 'starred', 'starred', 'star'], ['shared', 'shared', 'shared', 'users', 'shared_s'], ['templates', 'templates', 'nav_templates', 'layout-template'], ['trash', 'trash', 'trash', 'trash']]
  .map(([id, v, k, icon, s]) => ({ id, v, icon, label: t(k), short: s ? t(s) : null, keep: id === 'all' || null, off: id === 'recent' || null }));

/**
 * On phones and tablets, the bar at the bottom (as in SavTasks): the sections of the home pinned in Settings (SavOffice.home),
 * the others and the settings under "More" (SavOffice.bottomNav). current: the id of a section, or 'settings'.
 * Never in the editor, which needs the whole screen. It draws itself again when the sections pinned are chosen again.
 */
export function bottomNav(current) {
  const HOME = window.SavOffice?.home, defs = sections();
  if (!window.SavOffice?.bottomNav) { // without SavOffice: every section and the settings, as before
    const it = (v, ic, label, val) => h('sav-bottom-nav-item', { icon: ic, label, href: '#/' + v, value: val, current: current === val || null });
    return h('sav-bottom-nav.hbottom', { label: t('my_diagrams'), fixed: true }, defs.map((d) => it(d.v, d.icon, d.short || d.label, d.id)), it('settings', 'settings', t('settings'), 'settings'));
  }
  const b = HOME ? HOME.bar('savdiagrams', defs) : { defs, max: 5 };
  const nav = window.SavOffice.bottomNav({ label: t('my_diagrams'), current, max: b.max,
    items: b.defs.map((d) => ({ value: d.id, icon: d.icon, label: d.short || d.label, href: '#/' + d.v })),
    more: HOME ? [] : [['settings', t('settings'), () => go('#/settings')]] }); // SavOffice.home adds them by itself
  nav.classList.add('hbottom'); // app.css: on phones and tablets it takes the place of the side menu
  const again = (e) => {
    if (e.detail?.app !== 'savdiagrams') return;
    if (!nav.isConnected) return removeEventListener('savoffice-home', again);
    removeEventListener('savoffice-home', again);
    nav.replaceWith(bottomNav(current));
  };
  addEventListener('savoffice-home', again);
  return nav;
}

/** All the templates, as a page of their own (the bottom bar leads here). */
function templatesView(pickFile) {
  return [h('div.hhead', h('h1', t('nav_templates')), h('span.spacer'), btn(t('open_file'), { size: 'sm', icon: 'file-up', appearance: 'outline', variant: 'neutral', onclick: pickFile, title: t('open_file_t') })),
    h('p.muted.tnote', t('templates_t')),
    h('div.grid.tpls', TEMPLATES.map(([k]) => tile(t('t_' + k), () => fromTpl(k).catch(fail), { class: 'tpl' }, preview(k), h('span.tname', t('t_' + k)))),
      tile(t('from_board'), () => fromBoardScreen().catch(fail), { class: 'tpl' }, h('div.paper.tplp.wbp', h('img', { src: '../savwhiteboard/icons/favicon.svg', alt: '', width: 40, height: 40 })), h('span.tname', t('from_board'))))];
}

/** view: '' (every diagram) | 'recent' | 'starred' | 'templates' | 'trash'. Returns what to do when it is left. */
export function homeScreen(root, view = '') {
  const p = prefs(), trash = view === 'trash', tpls = view === 'templates', starred = view === 'starred', recent = view === 'recent', shared = view === 'shared';
  // undo in the home only (the editor has its own): «Undo» in the message, «Recent actions», ⌘/Ctrl+Z while the list is on
  // screen (as in SavWhiteboard and SavPresentations)
  undoSetup({ toast, fail });
  if (!window.__soUndoKeys) { window.__soUndoKeys = true; undoKeys(() => !!document.querySelector('.home .hhead')); }
  let q = '', sort = p.sort || 'updated', asList = !!p.list;
  const list = h('div');
  const search = h('sav-input', { type: 'search', placeholder: t('search_diagrams'), clearable: true, pill: true, 'aria-label': t('search_diagrams') }, icon('search', { slot: 'prefix' }));
  search.addEventListener('input', () => { q = search.value.trim().toLowerCase(); draw(); });
  search.addEventListener('sav-clear', () => { q = ''; draw(); });

  const pickFile = pickDiagramFile;
  const starts = h('sav-card.quick', { appearance: 'elevated' }, h('div.qhead', h('h2', t('start_with')), btn(t('all_templates'), { size: 'sm', appearance: 'ghost', 'icon-end': 'arrow-right', onclick: () => newDiagram() })),
    // a few, as in SavDocuments and SavPresentations (all of them in «All templates»), and the sketch of SavWhiteboard
    h('div.qrow', TEMPLATES.slice(0, mobile() ? 5 : 7).map(([k]) => tile(t('t_' + k), () => fromTpl(k).catch(fail), { class: 'tpl' }, preview(k), h('span.tname', t('t_' + k)))),
      tile(t('from_board'), () => fromBoardScreen().catch(fail), { class: 'tpl' }, h('div.paper.tplp.wbp', h('img', { src: '../savwhiteboard/icons/favicon.svg', alt: '', width: 40, height: 40 })), h('span.tname', t('from_board')))));

  // the favourite button of SavComponents, as in SavDocuments and SavPresentations: the star fills when it is on
  const star = (b) => {
    const x = h('sav-favourite-button.starb', { icon: 'star', appearance: 'ghost', size: 'sm', label: t('starred'), pressed: !!b.starred, class: b.starred ? 'on' : '', onclick: (e) => e.stopPropagation(), onkeydown: (e) => e.stopPropagation() });
    x.addEventListener('change', (e) => { const on = !!e.detail?.pressed; x.classList.toggle('on', on); setStar(b, on, 300); });
    return x;
  };
  // the same for the star of the card and the entry of its menu
  async function setStar(b, on, wait = 0) {
    b.starred = on;
    try { await api('dg.star', { id: b.id, on }); did(t(on ? 'h_star' : 'h_unstar', { name: b.title }), async () => { await api('dg.star', { id: b.id, on: !on }); const x = byId(b.id); if (x) x.starred = !on; repaint(); }, { icon: 'star' }); } catch (err) { b.starred = !on; fail(err); }
    setTimeout(draw, wait);
  }
  /** A diagram to the trash, also in the page; paint = false when the caller draws the home itself. */
  async function toTrash(id, paint = true) {
    await api('dg.trash', { ids: [id] });
    const x = byId(id);
    if (x) x.trashed = new Date().toISOString();
    if (paint) repaint();
  }

  // what was taken out of the list without deleting it: «Hidden» in the title (SavOffice.lists, ../../assets/savoffice/savoffice.js)
  const LS = window.SavOffice?.lists?.('savdiagrams', () => { if (list.isConnected) draw(); });
  const into = (b, items) => (LS ? LS.into(items, b.id, b.title) : items);
  const card = (b) => {
    const menu = drop(h('sav-button', { icon: 'ellipsis-vertical', label: t('more'), appearance: 'ghost', variant: 'neutral', size: 'sm', square: true }), trash ? [
      ['rotate-ccw', t('restore'), async () => { await api('dg.restore', { ids: [b.id] }); b.trashed = null; did(t('h_restored', { name: b.title }), () => toTrash(b.id), { icon: 'rotate-ccw' }); draw(); }],
      ['trash-2', t('delete_forever'), async () => { if (!(await confirm(t('delete_forever'), t('delete_forever_t'), t('delete_forever')))) return; await api('dg.delete', { ids: [b.id] }); S.diagrams = S.diagrams.filter((x) => x !== b); did(t('h_deleted', { name: b.title }), null, { variant: 'neutral', icon: 'trash-2' }); draw(); }, { danger: true }],
    ] : into(b, [
      ['folder-open', t('open'), () => go('#/d/' + b.id)],
      // Share (the owner, as in SavDocuments): «Manage sharing» once somebody or a link has it
      own(b) && !b.suspended ? ['user-plus', shareLabel((b.people || 0) + (b.visibility === 'link' ? 1 : 0)), async () => { const { shareDialog } = await import('./share.js'); shareDialog({ id: b.id, title: b.title, onChange: (d) => { b.people = d.people.length; b.visibility = d.visibility; } }); }] : null,
      // the title, by whoever can change the diagram (dg.rename: the people who have it open see it at once)
      b.role === 'owner' || b.role === 'editor' ? ['pencil', t('rename'), async () => { const v = await ask(t('rename'), t('title_l'), b.title); if (!v || v === b.title) return; const was = b.title; await api('dg.rename', { id: b.id, title: v, lang: getLang() }).then((r) => { b.version = r.version; b.title = r.title; draw(); });
        did(t('h_renamed', { from: was, name: v }), async () => { const x = byId(b.id) || b; const r = await api('dg.rename', { id: b.id, title: was, lang: getLang() }); x.version = r.version; x.title = was; repaint(); }, { icon: 'pencil' }); }] : null,
      ['copy-plus', t('duplicate'), async () => { const r = await api('dg.duplicate', { id: b.id, lang: getLang() }); S.diagrams.unshift(r.diagram); did(t('h_copied', { name: r.diagram.title }), () => toTrash(r.diagram.id), { icon: 'copy-plus' }); draw(); }],
      // the star of the card, also from the menu (as in SavDocuments)
      ['star' + (b.starred ? '-off' : ''), t(b.starred ? 'unstar' : 'star'), () => setStar(b, !b.starred)],
      ['download', t('save_savdia'), async () => { const r = await api('dg.get', undefined, { id: b.id, quiet: 1 }); await saveSavdia({ title: r.diagram.title, settings: r.diagram.settings, items: r.diagram.list }); }],
      ['link', t('copy_link'), () => copyText(`${location.origin}${location.pathname}?d=${b.id}`, t('link_copied'))],
      '-', own(b) ? ['trash', t('to_trash'), async () => { await toTrash(b.id, false); did(t('h_trashed', { name: b.title }), async () => { await api('dg.restore', { ids: [b.id] }); const x = byId(b.id); if (x) x.trashed = null; repaint(); }, { variant: 'neutral', icon: 'trash' }); draw(); }, { danger: true }]
        // a diagram of someone else: Report (DSA, ../../assets/savoffice/report.js) and Remove from my list
        : ['flag', t('report'), () => reportDialog({ what: b.title, signedIn: true, send: (x) => api('report.add', { kind: 'diagram', id: b.id, ...x }) })],
      own(b) ? null : ['log-out', t('leave'), async () => { await api('dg.leave', { id: b.id }); S.diagrams = S.diagrams.filter((x) => x !== b); toast(t('h_left', { name: b.title }), 'neutral'); draw(); }, { danger: true }],
    ]), { placement: 'bottom-end', label: b.title });
    const info = [own(b) ? null : t('by_owner', { name: b.owner || '' }), b.items === 0 ? t('items_0') : b.items === 1 ? t('items_1') : t('items_n', { n: b.items })].filter(Boolean).join(' · ');
    const pic = h('div.thumbw', { style: `background:${b.bg}` }, b.thumb ? h('img', { src: b.thumb, alt: '', loading: 'lazy' }) : icon('workflow'));
    // shared by its owner (people or the link), or suspended by the administrators: a mark on the picture
    const mark = b.suspended ? h('sav-badge.cmark', { variant: 'danger', appearance: 'soft', pill: true }, icon('ban', { slot: 'prefix' }), t('suspended'))
      : own(b) && (b.people || b.visibility === 'link') ? h('sav-badge.cmark', { variant: 'neutral', appearance: 'soft', pill: true, title: t('shared_badge') }, icon(b.visibility === 'link' ? 'globe' : 'users')) : null;
    return h('sav-card.card' + (trash ? '.away' : ''), { interactive: !trash || null, onclick: (e) => { if (!trash && !e.composedPath().some((x) => x.localName === 'sav-dropdown')) go('#/d/' + b.id); } },
      h('div.cthumb', pic, mark), h('div.cinfo', h('div', h('b', b.title), h('small', info + ' · ' + when(b.updated))), trash ? null : star(b), menu));
  };

  function draw() {
    const starIt = menu.querySelector('sav-menu-item[value="starred"]'), sharedIt = menu.querySelector('sav-menu-item[value="shared"]');
    if (starIt) count(starIt, S.diagrams.filter((b) => b.starred && !b.trashed).length);
    if (sharedIt) count(sharedIt, S.diagrams.filter((b) => !own(b)).length);
    if (tpls) return void put(list, templatesView(pickFile));
    // My diagrams and the trash: the own ones; Shared with me: of the others; Recent, Starred and a search: both
    let ds = S.diagrams.filter((b) => !!b.trashed === trash && (!starred || b.starred) && (shared ? !own(b) : trash || (!recent && !starred && !q) ? own(b) : true) && (!q || b.title.toLowerCase().includes(q)));
    // Recent: the latest opened first (or changed, when never opened), up to 50; no sort of its own
    if (recent) ds = ds.sort((a, b) => String(b.opened || b.updated || '').localeCompare(String(a.opened || a.updated || ''))).slice(0, 50);
    else ds = ds.sort(sort === 'title' ? (a, b) => a.title.localeCompare(b.title, getLang()) : sort === 'opened' ? (a, b) => String(b.opened || '').localeCompare(String(a.opened || '')) : (a, b) => String(b.updated).localeCompare(String(a.updated)));
    if (LS) ds = LS.pick(ds, !trash && !starred);
    // «Recent actions» (as in SavWhiteboard and SavPresentations), in the trash too: what was restored or deleted there
    const historyB = iconBtn(HISTORY_ICON, undoText('history'), () => historyDialog());
    const head = h('div.hhead', h('h1', LS?.title() ? LS.title() : trash ? t('trash') : q ? t('results_for', { q }) : starred ? t('starred') : recent ? t('recent') : shared ? t('shared') : t('my_diagrams')), h('span.spacer'),
      trash ? [historyB, ds.length ? btn(t('empty_trash'), { icon: 'trash-2', size: 'sm', variant: 'danger', appearance: 'soft', onclick: async () => { if (!(await confirm(t('empty_trash'), t('empty_trash_t'), t('delete_forever')))) return; await api('dg.empty_trash', {}); S.diagrams = S.diagrams.filter((b) => !b.trashed); did(t('h_emptied'), null, { variant: 'neutral', icon: 'trash-2' }); draw(); } }) : null]
        : [LS?.button(), historyB, recent ? null : drop(h('sav-button', { caret: true, appearance: 'ghost', variant: 'neutral', size: 'sm' }, t('sort_' + sort)), ['updated', 'opened', 'title'].map((k) => ['', t('sort_' + k), () => { sort = k; setPrefs({ sort }).catch(() => {}); draw(); }, { check: sort === k }]), { placement: 'bottom-end' }),
          iconBtn(asList ? 'layout-grid' : 'list', t(asList ? 'as_grid' : 'as_list'), () => { asList = !asList; setPrefs({ list: asList }).catch(() => {}); draw(); }),
          btn(t('open_file'), { size: 'sm', icon: 'file-up', appearance: 'outline', variant: 'neutral', onclick: pickFile, title: t('open_file_t') })]);
    commands([t('new_l'), [['plus', t('new_diagram'), () => newDiagram()], ...TEMPLATES.map(([k, ic]) => [ic, t('t_' + k), () => fromTpl(k).catch(fail)]), ['whiteboard', t('from_board'), () => fromBoardScreen().catch(fail)], ['file-up', t('open_file'), () => pickFile()]]],
      [t('home'), sections().map((d) => [d.icon, d.label, '#/' + d.v])],
      [t('recent'), (LS ? LS.out(S.diagrams) : S.diagrams).filter((b) => !b.trashed).slice(0, 80).map((b) => ['workflow', b.title, '#/d/' + b.id])]);
    put(list, head, LS?.only() || trash || starred || recent || shared || q ? null : starts, !LS?.only() && !trash && !starred && !recent && !shared && !q && ds.length ? h('h2', t('recent')) : null, trash ? h('p.muted.tnote', t('trash_t', { n: S.trashDays })) : null,
      ds.length ? h('div.' + (asList ? 'rows' : 'grid'), ds.map(card))
        : trash ? empty('trash', t('trash_empty'), '') : q ? empty('search', t('nothing_found'), '') : starred ? empty('star', t('empty_starred'), t('empty_starred_t')) : recent ? empty('clock', t('empty_recent'), t('empty_recent_t')) : shared ? empty('users', t('empty_shared'), t('empty_shared_t')) : empty('workflow', t('none_yet'), t('none_yet_t')));
  }

  // the sections of the home: which are pinned and in which order is chosen in Settings (SavOffice.home,
  // ../../assets/savoffice/savoffice.js); the others are under «More sections». Recent is not pinned at first.
  const HOME = window.SavOffice?.home, defs = sections(), place = view || 'all';
  const it = (v, ic, label) => { const x = item(v, ic, label); x.toggleAttribute('current', v === place); return x; };
  // how many are starred, beside "Starred" (as in SavDocuments)
  const count = (x, n) => { x.querySelector('sav-badge')?.remove(); if (n) x.append(h('sav-badge', { slot: 'suffix', appearance: 'soft', variant: 'neutral', pill: true }, String(n))); };
  const make = (d) => it(d.id, d.icon, d.label);
  const menuItems = () => (HOME ? HOME.menu('savdiagrams', defs, make, place) : defs.map(make));
  const menu = h('sav-menu', { label: t('my_diagrams'), selectable: true }, menuItems());
  menu.addEventListener('sav-select', (e) => { const d = defs.find((x) => x.id === e.detail.value); if (d) go('#/' + d.v); });
  const nav = h('nav.hside', { 'aria-label': t('my_diagrams') }, trash && inApp() ? null : primary(t('new_l'), { icon: 'plus', size: 'lg', block: true, class: 'newbtn', onclick: () => newDiagram() }), menu);
  put(root, h('div.home', h('header.htop', brand(), h('div.hsearch', search), h('div.spacer'), userMenu()),
    h('div.hbody', nav, h('main.hmain', list)), credit(), bottomNav(place)));
  document.title = (trash ? t('trash') + ' – ' : tpls ? t('nav_templates') + ' – ' : starred ? t('starred') + ' – ' : recent ? t('recent') + ' – ' : shared ? t('shared') + ' – ' : '') + 'SavDiagrams';
  repaint = () => { if (list.isConnected) draw(); };
  // the sections pinned, or their order, chosen again (here, in another tab, from the account): the side menu drawn again
  // (the bar at the bottom draws itself again: bottomNav)
  const onHome = (e) => { if (e.detail?.app === 'savdiagrams' && list.isConnected) { menu.replaceChildren(...menuItems()); draw(); } };
  addEventListener('savoffice-home', onHome);
  draw();
  return () => { LS?.stop(); removeEventListener('savoffice-home', onHome); };
}
