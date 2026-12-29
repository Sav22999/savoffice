/** Home: the papers to start a new notebook, the notebooks of the account as covers on a shelf (grid or list, search, sort), the starred ones, the notebooks with a tag and the trash. */
import { btn, colorRow, confirm, dialog, drop, empty, fail, h, icon, iconBtn, item, autofocus, mobile, primary, put, ask, tile, toast } from './ui.js';
import { getLang, t, when } from './i18n.js';
import { S, api, guestId, guests } from './store.js';
import { brand, commands, credit, go, prefs, setPrefs, userMenu } from './account.js';
import { COVERS, SIZES, TEMPLATES, cleanSettings, defaultSettings, isDark, newSheet, pageSize } from './model.js';
import { paperSVG } from './render.js';
import { readSavnot, saveSavnot } from './files.js';
import { allTags, tagHref, tagsDialog } from './tags.js';
import { did, historyDialog, HISTORY_ICON, undoKeys, undoSetup, undoText } from '../../assets/savoffice/undo.js';

/** The home on screen draws itself again (an undo can come after it was left: then the next visit shows it). */
let repaint = () => {};
/** A notebook of the account by its id, as it is now in the page. */
const byId = (id) => S.notebooks.find((x) => x.id === id);
/** A notebook to the trash, also in the page; paint = false when the caller draws the home itself. */
async function toTrash(id, paint = true) {
  await api('nb.trash', { ids: [id] });
  const x = byId(id);
  if (x) x.trashed = new Date().toISOString();
  if (paint) repaint();
}

/** A small piece of paper: its colour with its watermark. */
function paper(s, w = 160, hh = 110) {
  const p = paperSVG('tp' + Math.random().toString(36).slice(2, 7), { ...s, pc: '' }, w, hh, .8);
  return h('div.paper' + (isDark(s.bg) ? '.dk' : ''), { html: `<svg viewBox="0 0 ${w} ${hh}" preserveAspectRatio="xMidYMid slice"><defs>${p.defs}</defs>${p.body}</svg>` });
}

/** The cover of a notebook: its colour, the elastic band, a label with the title and the edge of the sheets inside. */
function cover(b) {
  const [w, hh] = pageSize(b), dark = isDark(b.cover);
  return h('div.cover' + (dark ? '' : '.light'), { style: `--cv:${b.cover};aspect-ratio:${w}/${hh}` },
    h('span.cpages'), h('span.cspine'), h('span.cband'),
    h('div.clabel', h('b', b.title), h('small', b.sheets === 1 ? t('sheets_1') : t('sheets_n', { n: b.sheets }))),
    h('div.cpaper', paper(b.paper || { bg: '#ffffff', pat: 'lines', gap: 30 }, 60, 30)));
}

export async function create(settings, title = '', sheets = [], tags = []) {
  // without an account (SavOffice.guest): a notebook of this visit only, in memory while the page is open
  if (!S.user) {
    const id = guestId(), st = cleanSettings(settings);
    guests.set(id, { id, title: title || t('untitled'), settings: st, list: sheets.length ? sheets : [newSheet(st.paper)] });
    return go('#/n/' + id);
  }
  const r = await api('nb.create', { title: title || t('untitled'), settings, sheets, tags, lang: getLang() });
  S.notebooks.unshift({ ...r.notebook, list: undefined, settings: undefined });
  go('#/n/' + r.notebook.id);
}

export async function openFile(file) {
  const b = await readSavnot(file);
  await create(b.settings, b.title, b.sheets, b.tags);
  toast(t('opened_file'), 'success');
}

/** «Use it without an account»: a new notebook or a .savnot of the device, for this visit only (nothing is saved). */
export function guestStart() {
  dialog({ title: t('guest_title'), width: '28rem', body: [h('p', t('guest_text')), h('p.muted.small', t('guest_text2'))],
    actions: [{ label: t('cancel') }, { label: t('open_file'), icon: 'file-up', run: () => { pickSavnot(); } }, { label: t('new_notebook'), icon: 'plus', primary: true, run: () => { setTimeout(() => newNotebook()); } }] });
}
const pickSavnot = () => { const f = h('input', { type: 'file', accept: '.savnot,application/vnd.savnotes.notebook+zip,application/json' }); f.addEventListener('change', () => f.files[0] && openFile(f.files[0]).catch(fail)); f.click(); };

/** A new notebook: title, cover, size of the sheets and paper. */
export function newNotebook(paperPick) {
  const p = prefs(), s = defaultSettings({ ...(p.nb || {}), paper: paperPick || p.nb?.paper });
  s.cover = COVERS[Math.floor(Math.random() * COVERS.length)];
  const name = h('sav-input', { label: t('title_l'), placeholder: t('untitled'), maxlength: 160, autofocus });
  const { group: covers, row: coverRow } = colorRow(COVERS, s.cover, t('cover'));
  const size = h('sav-select', { 'sheet-on-mobile': true, label: t('page_size'), value: s.size, size: 'sm' }, Object.keys(SIZES).map((k) => h('option', { value: k }, t('size_' + k))));
  const orient = h('sav-radio-group', { appearance: 'buttons', size: 'sm', value: s.orient, label: t('orient') }, h('sav-radio', { value: 'p' }, t('portrait')), h('sav-radio', { value: 'l' }, t('landscape')));
  let pick = TEMPLATES.find(([, , x]) => x.pat === s.paper.pat && x.bg === s.paper.bg)?.[0] || TEMPLATES[0][0];
  const papers = h('div.ppick', TEMPLATES.map(([k, , x]) => { const b = tile(t('t_' + k), () => { pick = k; papers.querySelectorAll('.tile').forEach((y) => y.classList.toggle('on', y === b)); }, { class: 'tpl' + (k === pick ? ' on' : '') }, paper(x), h('span.tname', t('t_' + k))); return b; }));
  const preview = h('div.npreview');
  const show = () => put(preview, cover({ title: name.value.trim() || t('untitled'), cover: covers.value, size: size.value, orient: orient.value, sheets: 1, paper: TEMPLATES.find((x) => x[0] === pick)[2] }));
  for (const x of [name, covers, size, orient]) { x.addEventListener('input', show); x.addEventListener('change', show); }
  papers.addEventListener('click', () => setTimeout(show));
  show();
  dialog({ title: t('new_notebook'), width: '40rem', cls: 'newnb', body: h('div.nform', h('div.form', name, h('div', h('span.flabel', t('cover')), coverRow), h('div.grid2', size, orient), h('div', h('span.flabel', t('paper')), papers)), preview),
    actions: [{ label: t('cancel') }, { label: t('create'), primary: true, run: async () => {
      const st = { ...s, cover: covers.value, size: size.value, orient: orient.value, paper: { ...TEMPLATES.find((x) => x[0] === pick)[2], pc: '' } };
      setPrefs({ nb: { size: st.size, orient: st.orient, paper: st.paper } }).catch(() => {});
      await create(st, name.value.trim());
    } }] });
}

/** The sections of the home, in their own order (v: the address, #/<v>); Recent is not pinned at first (SavOffice.home). The tags stay as they are. */
export const sections = () => [['all', '', 'my_notebooks', 'notebook'], ['recent', 'recent', 'recent', 'clock'], ['starred', 'starred', 'starred', 'star'], ['withme', 'withme', 'sh_with_me', 'users'], ['trash', 'trash', 'trash', 'trash']]
  .map(([id, v, k, icon]) => ({ id, v, icon, label: t(k), short: id === 'all' || id === 'withme' ? t(k + '_s') : null, keep: id === 'all' || null, off: id === 'recent' || null }));

/** view: '' (every notebook) | 'recent' | 'starred' | 'withme' (shared by other people: share.js) | 'trash' | 'tag' with tag, the name of the tag. Returns what to do when it is left. */
export function homeScreen(root, view = '', tag = '') {
  const p = prefs(), trash = view === 'trash', starred = view === 'starred', withme = view === 'withme', recent = view === 'recent', byTag = view === 'tag' ? tag.toLowerCase() : '';
  // undo in the home only (the notebook has its own): «Undo» in the message, «Recent actions», ⌘/Ctrl+Z while the list is on screen
  undoSetup({ toast, fail });
  if (!window.__soUndoKeys) { window.__soUndoKeys = true; undoKeys(() => !!document.querySelector('.home .hhead')); }
  let q = '', sort = p.sort || 'updated', asList = !!p.list;
  const list = h('div');
  const search = h('sav-input', { type: 'search', placeholder: t('search_notebooks'), clearable: true, pill: true, 'aria-label': t('search_notebooks') }, icon('search', { slot: 'prefix' }));
  search.addEventListener('input', () => { q = search.value.trim().toLowerCase(); draw(); });
  search.addEventListener('sav-clear', () => { q = ''; draw(); });

  const pickFile = pickSavnot;
  const quick = (k, s) => create({ ...defaultSettings({ ...(p.nb || {}), paper: s }), cover: COVERS[Math.floor(Math.random() * COVERS.length)] }, '').catch(fail);
  // as in SavDocuments and SavPresentations: a few papers, and all of them (with cover and size) in the New window
  const starts = h('sav-card.quick', { appearance: 'elevated' }, h('div.qhead', h('h2', t('start_with')), btn(t('all_templates'), { size: 'sm', appearance: 'ghost', 'icon-end': 'arrow-right', onclick: () => newNotebook() })),
    h('div.qrow', TEMPLATES.slice(0, mobile() ? 6 : 8).map(([k, , s]) => tile(t('t_' + k), () => quick(k, s), { class: 'tpl' }, paper(s), h('span.tname', t('t_' + k))))));

  // the favourite button of SavComponents, as in SavDocuments and SavPresentations: the star fills when it is on
  const star = (b) => {
    const x = h('sav-favourite-button.starb', { icon: 'star', appearance: 'ghost', size: 'sm', label: t('starred'), pressed: !!b.starred, class: b.starred ? 'on' : '', onclick: (e) => e.stopPropagation(), onkeydown: (e) => e.stopPropagation() });
    x.addEventListener('change', (e) => { const on = !!e.detail?.pressed; x.classList.toggle('on', on); setStar(b, on, 300); });
    return x;
  };
  // the same for the star of the card and the entry of its menu
  async function setStar(b, on, wait = 0) {
    b.starred = on;
    try { await api('nb.star', { id: b.id, on }); did(t(on ? 'h_star' : 'h_unstar', { name: b.title }), async () => { await api('nb.star', { id: b.id, on: !on }); const x = byId(b.id); if (x) x.starred = !on; repaint(); }, { icon: 'star' }); } catch (err) { b.starred = !on; fail(err); }
    setTimeout(draw, wait);
  }

  // what was taken out of the list without deleting it: «Hidden» in the title (SavOffice.lists, ../../assets/savoffice/savoffice.js)
  const LS = window.SavOffice?.lists?.('savnotes', () => { if (list.isConnected) draw(); });
  const into = (b, items) => (LS ? LS.into(items, b.id, b.title) : items);
  const card = (b) => {
    const menu = drop(h('sav-button', { icon: 'ellipsis-vertical', label: t('more'), appearance: 'ghost', variant: 'neutral', size: 'sm', square: true }), trash ? [
      ['rotate-ccw', t('restore'), async () => { await api('nb.restore', { ids: [b.id] }); b.trashed = null; did(t('h_restored', { name: b.title }), () => toTrash(b.id), { icon: 'rotate-ccw' }); draw(); }],
      ['trash-2', t('delete_forever'), async () => { if (!(await confirm(t('delete_forever'), t('delete_forever_t'), t('delete_forever')))) return; await api('nb.delete', { ids: [b.id] }); S.notebooks = S.notebooks.filter((x) => x !== b); did(t('h_deleted', { name: b.title }), null, { variant: 'neutral', icon: 'trash-2' }); draw(); }, { danger: true }],
    ] : b.mine === false ? [
      // a notebook of somebody else: open it, its star, download it
      ['folder-open', t('open'), () => go('#/n/' + b.id)],
      ['star' + (b.starred ? '-off' : ''), t(b.starred ? 'unstar' : 'star'), () => setStar(b, !b.starred)],
      ['download', t('download'), async () => { const r = await api('nb.get', undefined, { id: b.id, quiet: 1 }); await saveSavnot({ title: r.notebook.title, settings: r.notebook.settings, sheets: r.notebook.list, tags: [] }); }],
    ] : into(b, [
      ['folder-open', t('open'), () => go('#/n/' + b.id)],
      ['user-plus', t('share') + '…', async () => { const { shareDialog } = await import('./share.js'); shareDialog({ id: b.id, title: b.title, onChange: (people) => { b.people = people; draw(); } }); }],
      ['pencil', t('rename'), async () => { const v = await ask(t('rename'), t('title_l'), b.title); if (!v || v === b.title) return; const was = b.title; const r = await api('nb.save', { id: b.id, base: b.version, title: v, lang: getLang() }); b.version = r.version; b.title = v; draw();
        did(t('h_renamed', { from: was, name: v }), async () => { const x = byId(b.id) || b; const r2 = await api('nb.save', { id: b.id, base: x.version, title: was, lang: getLang() }); x.version = r2.version; x.title = was; repaint(); }, { icon: 'pencil' }); }],
      ['tag', t('tags'), () => { const was = [...(b.tags || [])]; tagsDialog([b], (tags) => { draw(); if (String(tags) !== String(was)) did(t('h_tags', { name: b.title }), async () => { const r = await api('nb.tags', { ids: [b.id], tags: was }); const x = byId(b.id); if (x) x.tags = r.tags; repaint(); }, { icon: 'tag' }); }); }],
      ['copy-plus', t('duplicate'), async () => { const r = await api('nb.duplicate', { id: b.id, lang: getLang() }); S.notebooks.unshift(r.notebook); did(t('h_copied', { name: r.notebook.title }), () => toTrash(r.notebook.id), { icon: 'copy-plus' }); draw(); }],
      // the star of the card, also from the menu (as in SavDocuments)
      ['star' + (b.starred ? '-off' : ''), t(b.starred ? 'unstar' : 'star'), () => setStar(b, !b.starred)],
      ['download', t('download'), async () => { const r = await api('nb.get', undefined, { id: b.id, quiet: 1 }); await saveSavnot({ title: r.notebook.title, settings: r.notebook.settings, sheets: r.notebook.list, tags: r.notebook.tags }); }],
      '-', ['trash', t('to_trash'), async () => { await toTrash(b.id, false); did(t('h_trashed', { name: b.title }), async () => { await api('nb.restore', { ids: [b.id] }); const x = byId(b.id); if (x) x.trashed = null; repaint(); }, { variant: 'neutral', icon: 'trash' }); draw(); }, { danger: true }],
    ]), { placement: 'bottom-end', label: b.title });
    const info = (b.mine === false ? t('sh_of', { x: b.owner }) + ' · ' : b.people > 0 ? t('sh_people_n', { n: b.people }) + ' · ' : '') + when(b.updated) + ' · ' + (b.sheets === 1 ? t('sheets_1') : t('sheets_n', { n: b.sheets })); // as in SavDocuments: when, then how long
    const tags = trash ? null : (b.tags || []).map((x) => h('a.nbtag', { href: tagHref(x), onclick: (e) => e.stopPropagation() }, '#' + x));
    // data-id: the right click (a long press) finds the ⋮ of this card (SavOffice.context: a card, a row, [data-id]…)
    return h('div.nbcard' + (trash ? '.away' : ''), { 'data-id': b.id, tabindex: trash ? null : '0', role: trash ? null : 'link', 'aria-label': b.title, onclick: (e) => { if (!trash && !e.composedPath().some((x) => x.localName === 'sav-dropdown')) go('#/n/' + b.id); }, onkeydown: (e) => { if (!trash && e.key === 'Enter' && e.target === e.currentTarget) go('#/n/' + b.id); } },
      h('div.cwrap', cover(b)), h('div.cinfo', h('div', h('b', b.title), h('small', info), tags?.length ? h('span.nbtags', tags) : null), trash ? null : star(b), menu));
  };

  function draw() {
    // the search finds the title and the tags (#tag looks only at the tags)
    const tq = q.startsWith('#') ? q.slice(1) : '';
    const hit = (b) => !q || (tq ? (b.tags || []).some((x) => x.toLowerCase().includes(tq)) : b.title.toLowerCase().includes(q) || (b.tags || []).some((x) => x.toLowerCase().includes(q)));
    let nbs = S.notebooks.filter((b) => !!b.trashed === trash && (!starred || b.starred) && (withme ? b.mine === false : starred || recent || q || byTag || b.mine !== false) && (!byTag || (b.tags || []).some((x) => x.toLowerCase() === byTag)) && hit(b));
    // Recent: the latest opened first (or changed, when never opened), up to 50; no sort of its own
    if (recent) nbs = nbs.sort((a, b) => String(b.opened || b.updated || '').localeCompare(String(a.opened || a.updated || ''))).slice(0, 50);
    else nbs = nbs.sort(sort === 'title' ? (a, b) => a.title.localeCompare(b.title, getLang()) : sort === 'opened' ? (a, b) => String(b.opened || '').localeCompare(String(a.opened || '')) : (a, b) => String(b.updated).localeCompare(String(a.updated)));
    if (LS) nbs = LS.pick(nbs, !trash && !starred && !withme);
    // «Recent actions» (as in SavDrive), in the trash too: what was restored or deleted there; first in the row, as in SavDocuments
    const historyB = iconBtn(HISTORY_ICON, undoText('history'), () => historyDialog());
    const head = h('div.hhead', h('h1', LS?.title() ? LS.title() : trash ? t('trash') : q ? t('results_for', { q }) : byTag ? '#' + tag : starred ? t('starred') : withme ? t('sh_with_me') : recent ? t('recent') : t('my_notebooks')), h('span.spacer'),
      trash ? [historyB, nbs.length ? btn(t('empty_trash'), { icon: 'trash-2', size: 'sm', variant: 'danger', appearance: 'soft', onclick: async () => { if (!(await confirm(t('empty_trash'), t('empty_trash_t'), t('delete_forever')))) return; await api('nb.empty_trash', {}); S.notebooks = S.notebooks.filter((b) => !b.trashed); did(t('h_emptied'), null, { variant: 'neutral', icon: 'trash-2' }); draw(); } }) : null]
        : [historyB, LS?.button(), recent ? null : drop(h('sav-button', { caret: true, appearance: 'ghost', variant: 'neutral', size: 'sm' }, t('sort_' + sort)), ['updated', 'opened', 'title'].map((k) => ['', t('sort_' + k), () => { sort = k; setPrefs({ sort }).catch(() => {}); draw(); }, { check: sort === k }]), { placement: 'bottom-end' }),
          iconBtn(asList ? 'layout-grid' : 'list', t(asList ? 'as_grid' : 'as_list'), () => { asList = !asList; setPrefs({ list: asList }).catch(() => {}); draw(); }),
          byTag ? drop(h('sav-button', { icon: 'ellipsis-vertical', label: t('more'), appearance: 'ghost', variant: 'neutral', size: 'sm', square: true }), [
            ['pencil', t('rename_tag'), async () => {
              const v = (await ask(t('rename_tag'), t('tag_name'), tag))?.replace(/[,#]/g, ' ').trim(); if (!v || v === tag) return;
              // the undo: the name back; when the new name was already a tag (the two merged), each notebook gets its own tags back
              const vk = v.toLowerCase(), merged = v.toLowerCase() !== byTag && S.notebooks.some((b) => (b.tags || []).some((x) => x.toLowerCase() === vk));
              const was = merged ? S.notebooks.filter((b) => (b.tags || []).some((x) => x.toLowerCase() === byTag || x.toLowerCase() === vk)).map((b) => [b.id, [...b.tags]]) : null;
              await api('nb.tags.rename', { from: tag, to: v }); renameTag(tag, v);
              did(t('h_tag_renamed', { from: tag, name: v }), async () => {
                if (was) for (const [id, tags] of was) { const r = await api('nb.tags', { ids: [id], tags }); const x = byId(id); if (x) x.tags = r.tags; }
                else { await api('nb.tags.rename', { from: v, to: tag }); renameTag(v, tag); }
                if (location.hash === tagHref(v)) go(tagHref(tag)); else repaint();
              }, { icon: 'tag' });
              go(tagHref(v)); }],
            ['trash-2', t('delete_tag'), async () => { if (!(await confirm(t('delete_tag'), t('delete_tag_t'), t('delete')))) return; await api('nb.tags.delete', { from: tag }); renameTag(tag, ''); did(t('h_tag_deleted', { name: tag }), null, { variant: 'neutral', icon: 'trash-2' }); go('#/'); }, { danger: true }],
          ], { placement: 'bottom-end', label: '#' + tag }) : null,
          btn(t('open_file'), { size: 'sm', icon: 'file-up', appearance: 'outline', variant: 'neutral', onclick: pickFile })]);
    // the search of actions (⌘J / Ctrl+J)
    commands([t('new_l'), [['plus', t('new_notebook'), () => newNotebook()], ...TEMPLATES.map(([k, ic, s]) => [ic, t('t_' + k), () => quick(k, s)]), ['file-up', t('open_file'), () => pickFile()]]],
      [t('home'), sections().map((d) => [d.icon, d.label, '#/' + d.v])],
      [t('tags'), allTags().map((x) => ['tag', '#' + x.name, tagHref(x.name)])],
      [t('recent'), (LS ? LS.out(S.notebooks) : S.notebooks).filter((b) => !b.trashed).slice(0, 80).map((b) => ['notebook', b.title, '#/n/' + b.id])]);
    // as in SavDocuments and SavPresentations: the title, the box to start a new one, then "Recent"
    paintTags();
    const starIt = menu.querySelector('sav-menu-item[value="starred"]');
    if (starIt) count(starIt, S.notebooks.filter((b) => b.starred && !b.trashed).length);
    put(list, head, LS?.only() || trash || starred || withme || recent || q || byTag ? null : starts, !LS?.only() && !trash && !starred && !withme && !recent && !q && !byTag && nbs.length ? h('h2', t('recent')) : null, trash ? h('p.muted.tnote', t('trash_t', { n: S.trashDays })) : null,
      nbs.length ? h('div.' + (asList ? 'rows' : 'shelf'), nbs.map(card))
        : trash ? empty('trash', t('trash_empty'), '') : q ? empty('search', t('nothing_found'), '') : byTag ? empty('tag', t('empty_tag'), '') : recent ? empty('clock', t('empty_recent'), t('empty_recent_t')) : starred ? empty('star', t('empty_starred'), t('empty_starred_t')) : withme ? empty('users', t('sh_with_me_empty'), t('sh_with_me_empty_t')) : empty('notebook', t('none_yet'), t('none_yet_t')));
  }

  /** A tag written again (to '': taken away) in the notebooks of the page, as the server did. */
  function renameTag(from, to) {
    const k = from.toLowerCase();
    for (const b of S.notebooks) {
      if (!(b.tags || []).some((x) => x.toLowerCase() === k)) continue;
      const out = [];
      for (const x of b.tags.map((x) => (x.toLowerCase() === k ? to : x))) if (x && !out.some((y) => y.toLowerCase() === x.toLowerCase())) out.push(x);
      b.tags = out;
    }
  }

  // the tags on the side (on phones a row that scrolls, under the button New), as in SavReads
  const tagBox = h('div.side-tags');
  function paintTags() {
    const list = trash ? [] : allTags();
    tagBox.hidden = !list.length;
    put(tagBox, h('div.navh', t('tags')), h('div.side-tagl', list.map((x) => h('a.stag' + (x.name.toLowerCase() === byTag ? '.on' : ''), { href: x.name.toLowerCase() === byTag ? '#/' : tagHref(x.name), 'aria-current': x.name.toLowerCase() === byTag ? 'page' : null }, '#' + x.name, h('small', String(x.n))))));
  }

  // the sections of the home: which are pinned and in which order is chosen in Settings (SavOffice.home,
  // ../../assets/savoffice/savoffice.js); the others are under «More sections». Recent is not pinned at first.
  const HOME = window.SavOffice?.home, defs = sections();
  const place = byTag ? null : view || 'all';
  const it = (v, ic, label) => { const x = item(v, ic, label); x.toggleAttribute('current', v === place); return x; };
  // how many are starred, beside "Starred" (as in SavDocuments)
  const count = (x, n) => { x.querySelector('sav-badge')?.remove(); if (n) x.append(h('sav-badge', { slot: 'suffix', appearance: 'soft', variant: 'neutral', pill: true }, String(n))); };
  const make = (d) => it(d.id, d.icon, d.label);
  const menuItems = () => (HOME ? HOME.menu('savnotes', defs, make, place) : defs.map(make));
  const menu = h('sav-menu', { label: t('my_notebooks'), selectable: true }, menuItems());
  menu.addEventListener('sav-select', (e) => { const d = defs.find((x) => x.id === e.detail.value); if (d) go('#/' + d.v); });
  const nav = h('nav.hside', { 'aria-label': t('my_notebooks') }, primary(t('new_l'), { icon: 'plus', size: 'lg', block: true, class: 'newbtn', onclick: () => newNotebook() }), menu, tagBox);
  // phones and tablets: the pinned sections in the bar at the bottom of SavOffice, the others under "More" (the menu on the side is left out)
  const bottom = () => {
    const b = HOME ? HOME.bar('savnotes', defs) : { defs, max: 5 };
    return window.SavOffice?.bottomNav?.({ label: t('my_notebooks'), current: byTag ? 'all' : place, max: b.max, items: b.defs.map((d) => ({ value: d.id, icon: d.icon, label: d.label, short: d.short, href: '#/' + d.v })) }) || null;
  };
  let bnav = bottom();
  put(root, h('div.home', h('header.htop', brand(), h('div.hsearch', search), h('div.spacer'), userMenu()),
    h('div.hbody', nav, h('main.hmain', list)), credit(), bnav));
  document.title = (trash ? t('trash') + ' – ' : starred ? t('starred') + ' – ' : withme ? t('sh_with_me') + ' – ' : recent ? t('recent') + ' – ' : byTag ? '#' + tag + ' – ' : '') + 'SavNotebooks';
  repaint = () => { if (list.isConnected) draw(); };
  // the sections pinned, or their order, chosen again (here, in another tab, from the account): the menus drawn again
  const onHome = (e) => {
    if (e.detail?.app !== 'savnotes' || !list.isConnected) return;
    menu.replaceChildren(...menuItems());
    const nb = bottom(); if (bnav && nb) { bnav.replaceWith(nb); bnav = nb; }
    draw();
  };
  addEventListener('savoffice-home', onHome);
  draw();
  return () => { LS?.stop(); removeEventListener('savoffice-home', onHome); };
}
