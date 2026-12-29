/** Home: the papers to start a new board, the boards of the account (grid or list, search, sort), the starred ones (its own and shared with it) and the trash. */
import { btn, confirm, dialog, drop, empty, fail, h, icon, iconBtn, item, mobile, primary, put, ask, tile, toast, touch, inApp } from './ui.js';
import { getLang, t, when } from './i18n.js';
import { S, api, guestBoard } from './store.js';
import { brand, commands, credit, go, prefs, setPrefs, userMenu } from './account.js';
import { TEMPLATES, defaultSettings, isDark } from './model.js';
import { patternSVG } from './render.js';
import { readSavwhi, saveSavwhi, toServer } from './files.js';
import { did, historyDialog, HISTORY_ICON, undoKeys, undoSetup, undoText } from '../../assets/savoffice/undo.js';

/** The home on screen draws itself again (an undo can come after it was left: then the next visit shows it). */
let repaint = () => {};
/** A board of the account (or shared with it) by its id, as it is now in the page. */
const byId = (id) => S.boards.find((x) => x.id === id) || (S.shared || []).find((x) => x.id === id);

/** A small square of paper: the background with its watermark. */
function paper(s, cls = '') {
  const pat = patternSVG('tp' + Math.random().toString(36).slice(2, 7), { ...s, pc: '' }, s.gap * .7, .9);
  const id = pat ? /id="([^"]+)"/.exec(pat)[1] : '';
  return h('div.paper' + cls, { html: `<svg viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice"><defs>${pat}</defs><rect width="160" height="100" fill="${s.bg}"/>${pat ? `<rect width="160" height="100" fill="url(#${id})"/>` : ''}</svg>` });
}

export async function create(settings, title = '', items = [], thumb = '') {
  // a guest (no account, SavOffice.guest): a board of this visit only, in the memory of the page
  if (!S.user) return go('#/b/' + guestBoard({ title: title || t('untitled'), settings, list: items }));
  const r = await api('wb.create', { title: title || t('untitled'), settings, items, thumb, lang: getLang() });
  S.boards.unshift({ ...r.board, list: undefined, settings: undefined });
  go('#/b/' + r.board.id);
}

export async function openFile(file) {
  const b = await readSavwhi(file);
  await create(b.settings, b.title, S.user ? await toServer(b.items) : b.items); // its pictures become pictures of the account (a guest's stay inside the board)
  toast(t('opened_file'), 'success');
}

/** The device's own window to choose a .savwhi. */
export function pickBoardFile() { const f = h('input', { type: 'file', accept: '.savwhi,application/vnd.savwhiteboard.board+zip,application/json' }); f.addEventListener('change', () => f.files[0] && openFile(f.files[0]).catch(fail)); f.click(); }

/** «Use it without an account»: a new board or a .savwhi of the device, for this visit only (nothing is saved). */
export function guestStart() {
  dialog({ title: t('guest_title'), width: '34rem', body: [h('p', t('guest_text')), h('p.muted.small', t('guest_text2'))],
    actions: [{ label: t('cancel') }, { label: t('guest_open'), icon: 'file-up', run: () => { pickBoardFile(); } }, { label: t('guest_new'), icon: 'plus', primary: true, run: () => { setTimeout(() => newBoard(), 60); } }] });
}

/** New: a name and a paper, then Create. As in SavDocuments and SavPresentations; it is also "All templates". */
export function newBoard(start) {
  let pick = start || TEMPLATES[0][0];
  const name = h('sav-input', { label: t('title_l'), placeholder: t('untitled'), maxlength: 160, autofocus: !touch, enterkeyhint: 'go' });
  const cards = {};
  const mark = () => Object.entries(cards).forEach(([k, c]) => c.classList.toggle('on', k === pick));
  const grid = h('div.ppick', TEMPLATES.map(([k, , st]) => (cards[k] = tile(t('t_' + k), () => { pick = k; mark(); }, { class: 'tpl' }, paper(st, isDark(st.bg) ? '.dk' : ''), h('span.tname', t('t_' + k))))));
  mark();
  const run = () => create({ ...defaultSettings(prefs()), ...TEMPLATES.find((x) => x[0] === pick)[2] }, name.value.trim());
  const d = dialog({ title: t('new_board'), width: '44rem', body: h('div.form', name, h('div', h('span.flabel', t('paper_l')), grid)), actions: [{ label: t('cancel') }, { label: t('create'), icon: 'plus', primary: true, run }] });
  grid.addEventListener('dblclick', () => d.primary?.click());
}

/** The sections of the home, in their own order (v: the address, #/<v>); Recent is not pinned at first (SavOffice.home).
 *  Templates as in SavDiagrams, SavDocuments and SavPresentations: every paper, on a page of the home. */
export const sections = () => [['all', '', 'my_boards', 'layout-grid'], ['recent', 'recent', 'recent', 'clock'], ['starred', 'starred', 'starred', 'star'], ['templates', 'templates', 'nav_templates', 'layout-template'], ['trash', 'trash', 'trash', 'trash']]
  .map(([id, v, k, icon]) => ({ id, v, icon, label: t(k), short: id === 'all' ? t('my_boards_s') : null, keep: id === 'all' || null, off: id === 'recent' || null }));

/** Every paper, as a page of the home (as the Templates of SavDiagrams); «All templates» is the New window instead. */
function templatesView(pickFile) {
  return [h('div.hhead', h('h1', t('nav_templates')), h('span.spacer'), btn(t('open_file'), { size: 'sm', icon: 'file-up', appearance: 'outline', variant: 'neutral', onclick: pickFile })),
    h('p.muted.tnote', t('templates_t')),
    h('div.grid.tpls', TEMPLATES.map(([k, , s]) => tile(t('t_' + k), () => create({ ...defaultSettings(), ...s }, '').catch(fail), { class: 'tpl' }, paper(s, isDark(s.bg) ? '.dk' : ''), h('span.tname', t('t_' + k)))))];
}

/** view: '' (the boards of the account) | 'recent' | 'starred' | 'templates' | 'trash'. Returns what to do when it is left. */
export function homeScreen(root, view = '') {
  const p = prefs(), trash = view === 'trash', starred = view === 'starred', recent = view === 'recent', tpls = view === 'templates';
  // undo in the home only (the board has its own): «Undo» in the message, «Recent actions», ⌘/Ctrl+Z while the list is on screen
  undoSetup({ toast, fail });
  if (!window.__soUndoKeys) { window.__soUndoKeys = true; undoKeys(() => !!document.querySelector('.home .hhead')); }
  let q = '', sort = p.sort || 'updated', asList = !!p.list;
  const list = h('div');
  const search = h('sav-input', { type: 'search', placeholder: t('search_boards'), clearable: true, pill: true, 'aria-label': t('search_boards') }, icon('search', { slot: 'prefix' }));
  search.addEventListener('input', () => { q = search.value.trim().toLowerCase(); draw(); });
  search.addEventListener('sav-clear', () => { q = ''; draw(); });

  const pickFile = pickBoardFile;
  // as in SavDocuments and SavPresentations: a few papers, and all of them in the New window
  const starts = h('sav-card.quick', { appearance: 'elevated' }, h('div.qhead', h('h2', t('start_with')), btn(t('all_templates'), { size: 'sm', appearance: 'ghost', 'icon-end': 'arrow-right', onclick: () => newBoard() })),
    h('div.qrow', TEMPLATES.slice(0, mobile() ? 6 : 8).map(([k, , s]) => tile(t('t_' + k), () => create({ ...defaultSettings(), ...s }, '').catch(fail), { class: 'tpl' }, paper(s, isDark(s.bg) ? '.dk' : ''), h('span.tname', t('t_' + k))))));

  // the favourite button of SavComponents, as in SavDocuments and SavPresentations: the star fills when it is on
  const star = (b) => {
    const x = h('sav-favourite-button.starb', { icon: 'star', appearance: 'ghost', size: 'sm', label: t('starred'), pressed: !!b.starred, class: b.starred ? 'on' : '', onclick: (e) => e.stopPropagation(), onkeydown: (e) => e.stopPropagation() });
    x.addEventListener('change', (e) => { const on = !!e.detail?.pressed; x.classList.toggle('on', on); setStar(b, on, 300); });
    return x;
  };
  // the same for the star of the card and the entry of its menu
  async function setStar(b, on, wait = 0) {
    b.starred = on;
    try { await api('wb.star', { id: b.id, on }); did(t(on ? 'h_star' : 'h_unstar', { name: b.title }), async () => { await api('wb.star', { id: b.id, on: !on }); const x = byId(b.id); if (x) x.starred = !on; repaint(); }, { icon: 'star' }); } catch (err) { b.starred = !on; fail(err); }
    setTimeout(draw, wait);
  }
  // the star of the card, also from the menu (as in SavDocuments)
  const starItem = (b) => ['star' + (b.starred ? '-off' : ''), t(b.starred ? 'unstar' : 'star'), () => setStar(b, !b.starred)];

  // what was taken out of the list without deleting it: «Hidden» in the title (SavOffice.lists, ../../assets/savoffice/savoffice.js)
  const LS = window.SavOffice?.lists?.('savwhiteboard', () => { if (list.isConnected) draw(); });
  const into = (b, items) => (LS ? LS.into(items, b.id, b.title) : items);
  const card = (b) => {
    const menu = drop(h('sav-button', { icon: 'ellipsis-vertical', label: t('more'), appearance: 'ghost', variant: 'neutral', size: 'sm', square: true }), trash ? [
      ['rotate-ccw', t('restore'), async () => { await api('wb.restore', { ids: [b.id] }); b.trashed = null; did(t('h_restored', { name: b.title }), () => toTrash(b.id), { icon: 'rotate-ccw' }); draw(); }],
      ['trash-2', t('delete_forever'), async () => { if (!(await confirm(t('delete_forever'), t('delete_forever_t'), t('delete_forever')))) return; await api('wb.delete', { ids: [b.id] }); S.boards = S.boards.filter((x) => x !== b); did(t('h_deleted', { name: b.title }), null, { variant: 'neutral', icon: 'trash-2' }); draw(); }, { danger: true }],
    ] : into(b, [
      ['folder-open', t('open'), () => go('#/b/' + b.id)],
      ['pencil', t('rename'), async () => { const v = await ask(t('rename'), t('title_l'), b.title); if (!v || v === b.title) return; const was = b.title; await api('wb.save', { id: b.id, base: b.version, title: v, lang: getLang() }).then((r) => { b.version = r.version; b.title = v; draw(); });
        did(t('h_renamed', { from: was, name: v }), async () => { const x = byId(b.id) || b; const r = await api('wb.save', { id: b.id, base: x.version, title: was, lang: getLang() }); x.version = r.version; x.title = was; repaint(); }, { icon: 'pencil' }); }],
      ['copy-plus', t('duplicate'), async () => { const r = await api('wb.duplicate', { id: b.id, lang: getLang() }); S.boards.unshift(r.board); did(t('h_copied', { name: r.board.title }), () => toTrash(r.board.id), { icon: 'copy-plus' }); draw(); }],
      starItem(b),
      ['download', t('save_savwhi'), async () => { const r = await api('wb.get', undefined, { id: b.id, quiet: 1 }); await saveSavwhi({ title: r.board.title, settings: r.board.settings, items: r.board.list }); }],
      '-', ['trash', t('to_trash'), async () => { await toTrash(b.id, false); did(t('h_trashed', { name: b.title }), async () => { await api('wb.restore', { ids: [b.id] }); const x = byId(b.id); if (x) x.trashed = null; repaint(); }, { variant: 'neutral', icon: 'trash' }); draw(); }, { danger: true }],
    ]), { placement: 'bottom-end', label: b.title });
    const info = b.items === 0 ? t('items_0') : b.items === 1 ? t('items_1') : t('items_n', { n: b.items });
    const pic = b.thumb ? h('div.thumbw', { style: `background:${b.bg}` }, h('img', { src: b.thumb, alt: '', loading: 'lazy' })) : paper({ bg: b.bg, pat: b.pat, gap: 24 }, isDark(b.bg) ? '.dk' : '');
    return h('sav-card.card' + (trash ? '.away' : ''), { interactive: !trash || null, onclick: (e) => { if (!trash && !e.composedPath().some((x) => x.localName === 'sav-dropdown')) go('#/b/' + b.id); } },
      h('div.cthumb', pic), h('div.cinfo', h('div', h('b', b.title), h('small', info + ' · ' + when(b.updated)), b.suspended ? h('small.wcard-sus', icon('ban'), t('suspended_mark')) : null), trash ? null : star(b), menu));
  };

  function draw() {
    if (tpls) {
      const starIt = menu.querySelector('sav-menu-item[value="starred"]');
      if (starIt) count(starIt, [...S.boards.filter((b) => !b.trashed), ...(S.shared || [])].filter((b) => b.starred).length);
      return void put(list, templatesView(pickFile));
    }
    // Starred: the account's own boards and the ones shared with it, together
    // Recent: the own and the shared, the latest opened first (or changed, when never opened), up to 50; no sort of its own
    let boards = (starred || recent ? [...S.boards.filter((b) => !b.trashed), ...(S.shared || [])].filter((b) => recent || b.starred) : S.boards.filter((b) => !!b.trashed === trash)).filter((b) => !q || b.title.toLowerCase().includes(q));
    // (a shared board: when it was opened here in this visit, else when it changed; its «opened» is its owner's)
    const last = (b) => String((b.shared ? b.seen : b.opened) || b.updated || '');
    if (recent) boards = boards.sort((a, b) => last(b).localeCompare(last(a))).slice(0, 50);
    else boards = boards.sort(sort === 'title' ? (a, b) => a.title.localeCompare(b.title, getLang()) : sort === 'opened' ? (a, b) => String(b.opened || '').localeCompare(String(a.opened || '')) : (a, b) => String(b.updated).localeCompare(String(a.updated)));
    // (the shared boards under the list count with it)
    const below = !trash && !starred && !recent ? (S.shared || []).filter((b) => !q || b.title.toLowerCase().includes(q)) : [];
    if (LS) boards = LS.pick([...boards, ...below], !trash && !starred);
    const shared = LS ? boards.filter((b) => below.includes(b)) : below;
    if (LS) boards = boards.filter((b) => !below.includes(b));
    // «Recent actions» (as in SavDrive), in the trash too: what was restored or deleted there
    const historyB = iconBtn(HISTORY_ICON, undoText('history'), () => historyDialog());
    const head = h('div.hhead', h('h1', LS?.title() ? LS.title() : trash ? t('trash') : q ? t('results_for', { q }) : starred ? t('starred') : recent ? t('recent') : t('my_boards')), h('span.spacer'),
      trash ? [historyB, boards.length ? btn(t('empty_trash'), { icon: 'trash-2', size: 'sm', variant: 'danger', appearance: 'soft', onclick: async () => { if (!(await confirm(t('empty_trash'), t('empty_trash_t'), t('delete_forever')))) return; await api('wb.empty_trash', {}); S.boards = S.boards.filter((b) => !b.trashed); did(t('h_emptied'), null, { variant: 'neutral', icon: 'trash-2' }); draw(); } }) : null]
        : [LS?.button(), historyB, recent ? null : drop(h('sav-button', { caret: true, appearance: 'ghost', variant: 'neutral', size: 'sm' }, t('sort_' + sort)), ['updated', 'opened', 'title'].map((k) => ['', t('sort_' + k), () => { sort = k; setPrefs({ sort }).catch(() => {}); draw(); }, { check: sort === k }]), { placement: 'bottom-end' }),
          iconBtn(asList ? 'layout-grid' : 'list', t(asList ? 'as_grid' : 'as_list'), () => { asList = !asList; setPrefs({ list: asList }).catch(() => {}); draw(); }),
          btn(t('open_file'), { size: 'sm', icon: 'file-up', appearance: 'outline', variant: 'neutral', onclick: pickFile })]);
    // the search of actions (⌘J / Ctrl+J)
    commands([t('new_l'), [['plus', t('new_board'), () => newBoard()], ...TEMPLATES.map(([k, ic, st]) => [ic, t('t_' + k), () => create({ ...defaultSettings(), ...st }, '').catch(fail)]), ['file-up', t('open_file'), () => pickFile()]]],
      [t('home'), sections().map((d) => [d.icon, d.label, '#/' + d.v])],
      [t('recent'), (LS ? LS.out(S.boards) : S.boards).filter((b) => !b.trashed).slice(0, 80).map((b) => ['whiteboard', b.title, '#/b/' + b.id])]);
    // as in SavDocuments and SavPresentations: the title, the box to start a new one, then "Recent"
    const starIt = menu.querySelector('sav-menu-item[value="starred"]');
    if (starIt) count(starIt, [...S.boards.filter((b) => !b.trashed), ...(S.shared || [])].filter((b) => b.starred).length);
    put(list, head, LS?.only() || trash || starred || recent || q ? null : starts, !LS?.only() && !trash && !starred && !recent && !q && boards.length ? h('h2', t('recent')) : null, trash ? h('p.muted.tnote', t('trash_t', { n: S.trashDays })) : null,
      boards.length ? h('div.' + (asList ? 'rows' : 'grid'), boards.map((b) => (b.shared ? sharedCard(b) : card(b))))
        : trash ? empty('trash', t('trash_empty'), '') : q ? empty('search', t('nothing_found'), '') : starred ? empty('star', t('empty_starred'), t('empty_starred_t')) : recent ? empty('clock', t('empty_recent'), t('empty_recent_t')) : empty('whiteboard', t('none_yet'), t('none_yet_t')),
      // the boards of others shared with this person: open, or a copy of one's own
      shared.length ? [h('h2', t('shared_with_me')), h('div.' + (asList ? 'rows' : 'grid'), shared.map(sharedCard))] : null);
  }
  /** A board to the trash, also in the page; paint = false when the caller draws the home itself. */
  async function toTrash(id, paint = true) {
    await api('wb.trash', { ids: [id] });
    const x = byId(id);
    if (x) x.trashed = new Date().toISOString();
    if (paint) repaint();
  }
  const sharedCard = (b) => {
    const menu = drop(h('sav-button', { icon: 'ellipsis-vertical', label: t('more'), appearance: 'ghost', variant: 'neutral', size: 'sm', square: true }), into(b, [
      ['folder-open', t('open'), () => go('#/b/' + b.id)],
      ['copy-plus', t('duplicate'), async () => { const r = await api('wb.duplicate', { id: b.id, lang: getLang() }); S.boards.unshift(r.board); did(t('h_copied', { name: r.board.title }), () => toTrash(r.board.id), { icon: 'copy-plus' }); draw(); }],
      starItem(b),
    ]), { placement: 'bottom-end', label: b.title });
    const pic = b.thumb ? h('div.thumbw', { style: `background:${b.bg}` }, h('img', { src: b.thumb, alt: '', loading: 'lazy' })) : paper({ bg: b.bg, pat: b.pat, gap: 24 }, isDark(b.bg) ? '.dk' : '');
    return h('sav-card.card', { interactive: true, onclick: (e) => { if (!e.composedPath().some((x) => x.localName === 'sav-dropdown')) go('#/b/' + b.id); } },
      h('div.cthumb', pic), h('div.cinfo', h('div', h('b', b.title), h('small', t(b.role === 'viewer' ? 'shared_by_view' : b.role === 'commenter' ? 'shared_by_comment' : 'shared_by_edit', { n: b.owner || '' }) + ' · ' + t('changed_w', { w: when(b.updated) }))), star(b), menu));
  };

  // the sections of the home: which are pinned and in which order is chosen in Settings (SavOffice.home,
  // ../../assets/savoffice/savoffice.js); the others are under «More sections». Recent is not pinned at first.
  const HOME = window.SavOffice?.home, defs = sections(), place = view || 'all';
  const it = (v, ic, label) => { const x = item(v, ic, label); x.toggleAttribute('current', v === place); return x; };
  // how many are starred, beside "Starred" (as in SavDocuments)
  const count = (x, n) => { x.querySelector('sav-badge')?.remove(); if (n) x.append(h('sav-badge', { slot: 'suffix', appearance: 'soft', variant: 'neutral', pill: true }, String(n))); };
  const make = (d) => it(d.id, d.icon, d.label);
  const menuItems = () => (HOME ? HOME.menu('savwhiteboard', defs, make, place) : defs.map(make));
  const menu = h('sav-menu', { label: t('my_boards'), selectable: true }, menuItems());
  menu.addEventListener('sav-select', (e) => { const d = defs.find((x) => x.id === e.detail.value); if (d) go('#/' + d.v); });
  const nav = h('nav.hside', { 'aria-label': t('my_boards') }, trash && inApp() ? null : primary(t('new_l'), { icon: 'plus', size: 'lg', block: true, class: 'newbtn', onclick: () => newBoard() }), menu);
  // phones and tablets: the pinned sections in the bar at the bottom of SavOffice, the others under "More" (the menu on the side is left out)
  const bottom = () => {
    const b = HOME ? HOME.bar('savwhiteboard', defs) : { defs, max: 5 };
    return window.SavOffice?.bottomNav?.({ label: t('my_boards'), current: place, max: b.max, items: b.defs.map((d) => ({ value: d.id, icon: d.icon, label: d.short || d.label, href: '#/' + d.v })) }) || null;
  };
  let bnav = bottom();
  put(root, h('div.home', h('header.htop', brand(), h('div.hsearch', search), h('div.spacer'), userMenu()),
    h('div.hbody', nav, h('main.hmain', list)), credit(), bnav));
  document.title = (trash ? t('trash') + ' – ' : tpls ? t('nav_templates') + ' – ' : starred ? t('starred') + ' – ' : recent ? t('recent') + ' – ' : '') + 'SavWhiteboard';
  repaint = () => { if (list.isConnected) draw(); };
  // the sections pinned, or their order, chosen again (here, in another tab, from the account): the menus drawn again
  const onHome = (e) => {
    if (e.detail?.app !== 'savwhiteboard' || !list.isConnected) return;
    menu.replaceChildren(...menuItems());
    const nb = bottom(); if (bnav && nb) { bnav.replaceWith(nb); bnav = nb; }
    draw();
  };
  addEventListener('savoffice-home', onHome);
  draw();
  void mobile;
  return () => { LS?.stop(); removeEventListener('savoffice-home', onHome); };
}
