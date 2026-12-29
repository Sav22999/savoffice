/**
 * The home, as in every app of SavOffice (SavDocuments, SavSpreadsheets, SavPresentations): the places on the side under
 * the big «New» (My PDFs, Recent, Favourites, Bookmarks, Trash; on phones in the bar at the bottom), the list of the place
 * as cards with the first page, the name, when it was opened, the star and ⋮ (or as rows), its order, the search of the
 * bar that filters it.
 * A PDF of SavPdfs is one of "your PDFs": it lives in SavDrive (the folder "SavPdfs", or where it was when opened from
 * SavDrive) and the account keeps its name, where the reading got to, the star and the bookmarks. Renaming it, trashing
 * it or restoring it does the same to its file of SavDrive (drive.js). The copy this browser keeps (offline.js) is only a
 * cache, never shown.
 */
import { ask, btn, confirm, drop, empty, fail, h, icon, iconBtn, installed, primary, put, tile, toast } from './ui.js';
import { day, getLang, t, when } from './i18n.js';
import { S, api, setCounts, thumbUrl } from './store.js';
import { commands, go, prefs, setPrefs } from './account.js';
import { frame } from './shell.js';
import { bytesOf, download, fromImages, newBlank, openDevice, openDrive, openFolder, pdfName } from './files.js';
import { driveRename, driveRestore, driveTrash, linkedDriveId, showInDrive } from './drive.js';
import { TOOLS, runTool, toolsRow } from './tools.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';

const VIEWS = { mine: ['nav_mine', 'layout-grid'], recent: ['nav_recent', 'clock'], starred: ['nav_starred', 'star'], trash: ['nav_trash', 'trash'] };
const coll = () => new Intl.Collator(getLang(), { numeric: true, sensitivity: 'base' });
const SORT = {
  opened: (a, b) => (b.opened || '').localeCompare(a.opened || ''),
  added: (a, b) => (b.added || '').localeCompare(a.added || ''),
  name: (a, b) => coll().compare(a.name, b.name),
};

/** The words of a file under its name: when it was opened, its pages. */
const info = (f, view) => [view === 'trash' && f.trashed ? t('trashed_on', { d: when(f.trashed) }) : when(f.opened), f.pages ? t(f.pages === 1 ? 'one_page' : 'n_pages', { n: f.pages }) : null].filter(Boolean).join(' · ');

/** The list of a place: mine | recent | starred | trash. */
export async function filesScreen(root, view = 'mine') {
  if (!VIEWS[view]) view = 'mine';
  const title = t(VIEWS[view][0]);
  document.title = title + ' – SavPdfs';
  let term = S.homeQ || '', mode = prefs().view || 'grid', sort = prefs().sort && SORT[prefs().sort] ? prefs().sort : 'opened', files = [];
  const main = frame(root, view, skeleton(mode === 'list' ? 'rows' : 'cards'));
  const r = await api('pdf.files', null, { view });
  files = r.files;
  setCounts(r);
  // the file of SavDrive of each one, as far as this browser knows (the viewer tells the account when it keeps one)
  for (const f of files) if (!f.driveId) f.driveId = linkedDriveId(f.key);

  const reload = async () => { const x = await api('pdf.files', null, { view }); files = x.files; for (const f of files) if (!f.driveId) f.driveId = linkedDriveId(f.key); setCounts(x); draw(); };
  const stop = (n) => { n.addEventListener('click', (e) => e.stopPropagation()); n.addEventListener('keydown', (e) => e.stopPropagation()); return n; };

  // ------------------------------------------------------------- what can be done to one PDF
  async function rename(f) {
    const base = f.name.replace(/\.pdf$/i, '');
    const n = await ask(t('rename'), t('file_name'), base, t('rename'));
    if (!n || n === base) return;
    const name = pdfName(n);
    const x = await api('pdf.update', { id: f.id, name });
    setCounts(x);
    f.name = name;
    if (f.driveId) driveRename(f.driveId, name).catch(() => toast(t('drive_not_synced'), 'neutral'));
    draw();
  }
  async function star(f, on) {
    const x = await api('pdf.update', { id: f.id, starred: on });
    setCounts(x);
    f.starred = on;
    if (view === 'starred' && !on) files = files.filter((y) => y !== f);
    draw();
  }
  async function trash(f) {
    const x = await api('pdf.trash', { ids: [f.id], on: true });
    setCounts(x);
    if (f.driveId) driveTrash(f.driveId).catch(() => {});
    files = files.filter((y) => y !== f);
    draw();
    toast(t('moved_trash'), 'neutral', { action: btn(t('undo'), { size: 'sm', appearance: 'ghost', onclick: async () => { const y = await api('pdf.trash', { ids: [f.id], on: false }); setCounts(y); if (f.driveId) driveRestore(f.driveId).catch(() => {}); reload(); } }) });
  }
  async function restore(f) {
    const x = await api('pdf.trash', { ids: [f.id], on: false });
    setCounts(x);
    if (f.driveId) driveRestore(f.driveId).catch(() => {});
    files = files.filter((y) => y !== f);
    draw();
    toast(t('restored'), 'success');
  }
  async function forever(f) {
    if (!(await confirm(t('delete_forever'), t('delete_forever_t', { name: f.name }), t('delete_forever')))) return;
    const x = await api('pdf.delete', { ids: [f.id] });
    setCounts(x);
    files = files.filter((y) => y !== f);
    draw();
  }
  async function emptyTrash() {
    if (!(await confirm(t('empty_trash'), t('empty_trash_t', { n: files.length }), t('delete_forever')))) return;
    const x = await api('pdf.empty_trash', {});
    setCounts(x);
    files = [];
    draw();
  }
  async function save(f) {
    const b = await bytesOf(f);
    if (!b) { toast(t('err_cannot_open'), 'danger'); return; }
    download(new Blob([b], { type: 'application/pdf' }), pdfName(f.name));
  }
  const open = async (f) => {
    if (f.trashed) { if (await confirm(t('in_trash'), t('in_trash_t'), t('restore'), false)) await restore(f); return; }
    go('#/v/' + f.id);
  };
  // what was taken out of the list without deleting it: «Hidden» in the title (SavOffice.lists, ../../assets/savoffice/savoffice.js)
  const LS = window.SavOffice?.lists?.('savpdfs', () => { if (main.isConnected) draw(); });
  const cardMenu = (f) => (LS && !f.trashed ? LS.into(menuOf(f), f.id, f.name) : menuOf(f));
  function menuOf(f) {
    if (f.trashed) return [['rotate-ccw', t('restore'), () => restore(f)], '-', ['trash-2', t('delete_forever'), () => forever(f), { danger: true }]];
    // the usual order: open, change, download, the trash last
    return [['folder-open', t('open'), () => open(f)], f.driveId ? ['hard-drive', t('show_drive'), () => showInDrive(f.driveId)] : null, '-',
      ['pencil', t('rename'), () => rename(f)], [f.starred ? 'star-off' : 'star', t(f.starred ? 'unstar' : 'star_add'), () => star(f, !f.starred)], '-',
      ['download', t('download'), () => save(f)], '-', ['trash', t('to_trash'), () => trash(f), { danger: true }]];
  }

  // ------------------------------------------------------------- the cards
  const thumb = (f) => {
    const src = thumbUrl(f);
    return h('div.cthumb', src ? h('img.pthumb', { src, alt: '', loading: 'lazy', onerror: (e) => e.target.replaceWith(h('div.nopv', icon('file-text'))) }) : h('div.nopv', icon('file-text')),
      f.pages > 1 && f.page > 1 && !f.trashed ? h('div.cprog', { title: t('page_of', { n: f.page, total: f.pages }) }, h('i', { style: `width:${Math.round((f.page / f.pages) * 100)}%` })) : null);
  };
  // the favourite button of SavComponents, as in SavDocuments and SavPresentations: the star fills when it is on
  const starBtn = (f) => {
    if (f.trashed) return null;
    const b = stop(h('sav-favourite-button.starb', { icon: 'star', appearance: 'ghost', size: 'sm', label: t('nav_starred'), pressed: !!f.starred, class: f.starred ? 'on' : '' }));
    b.addEventListener('change', (e) => { const on = !!e.detail?.pressed; b.classList.toggle('on', on); star(f, on).catch((x) => { fail(x); draw(); }); });
    return b;
  };
  const more = (f) => stop(drop(h('sav-button', { icon: 'ellipsis-vertical', label: t('more'), appearance: 'ghost', variant: 'neutral', size: 'sm', square: true }), () => cardMenu(f), { placement: 'bottom-end', label: f.name }));
  function card(f) {
    const c = tile(f.name, (e) => { if (!e.target.closest?.('sav-dropdown, .starb')) open(f); }, { class: 'card', 'data-id': f.id }, thumb(f), h('div.cinfo', h('div', h('b', { title: f.name }, f.name), h('small', { title: day(f.opened) }, info(f, view))), starBtn(f), more(f)));
    c.soMenu = () => cardMenu(f); // the right click: the same menu
    return c;
  }

  // ------------------------------------------------------------- the page
  function draw() {
    let list = term ? files.filter((f) => f.name.toLocaleLowerCase().includes(term)) : files;
    if (LS) list = LS.pick(list, view === 'mine' || view === 'recent');
    list = view === 'recent' ? [...list].sort(SORT.opened) : [...list].sort(SORT[sort] || SORT.opened);
    const sortMenu = view === 'recent' || view === 'trash' ? null : drop(h('sav-button', { appearance: 'ghost', variant: 'neutral', size: 'sm', caret: true }, t('sort_' + sort)), () => Object.keys(SORT).map((k) => [null, t('sort_' + k), () => { sort = k; setPrefs({ sort: k }).catch(() => {}); draw(); }, { check: sort === k }]), { placement: 'bottom-end' });
    const viewBtn = iconBtn(mode === 'grid' ? 'list' : 'layout-grid', t(mode === 'grid' ? 'view_list' : 'view_grid'), () => { mode = mode === 'grid' ? 'list' : 'grid'; setPrefs({ view: mode }).catch(() => {}); draw(); });
    const head = h('div.hhead', h('h1', LS?.title() || (term ? t('search') : title)), h('div.spacer'), LS?.button(), sortMenu, viewBtn,
      view === 'trash' ? (files.length ? btn(t('empty_trash'), { size: 'sm', variant: 'danger', appearance: 'outline', onclick: () => emptyTrash() }) : null)
        : btn(t('open_file'), { size: 'sm', icon: 'file-up', appearance: 'outline', variant: 'neutral', onclick: () => openDevice() }));
    const body = [];
    if (view === 'trash' && !term) body.push(h('p.muted.small.tnote', t('trash_note')));
    // where the other apps show their templates: the tools (tools.js)
    if (view === 'mine' && !term && !LS?.only()) { body.push(toolsRow(fail)); if (list.length) body.push(h('h2.hsub', t('nav_mine'))); }
    if (list.length) body.push(h(mode === 'grid' ? 'div.grid' : 'div.rows', list.map(card)));
    else if (term) body.push(empty('search', t('empty_search'), ''));
    else if (view === 'trash') body.push(empty('trash', t('trash_is_empty'), ''));
    else if (view === 'starred') body.push(empty('star', t('no_starred'), t('no_starred_t')));
    else body.push(empty('file-text', t('empty_pdfs'), t('empty_pdfs_t'), h('div.prow.wrap.center', primary(t('open_file'), { icon: 'file-up', onclick: () => openDevice() }), window.SavOffice?.pickDrive ? btn(t('open_drive'), { icon: 'hard-drive', onclick: () => openDrive() }) : null, btn(t('new_blank'), { icon: 'file-plus', appearance: 'ghost', onclick: () => newBlank() }))));
    put(main, head, body);
    commands([t('new'), [['file-up', t('open_device'), () => openDevice()], /^(ios|android)$/.test(installed) ? null : ['folder-up', t('open_folder'), () => openFolder()], window.SavOffice?.pickDrive ? ['hard-drive', t('open_drive'), () => openDrive()] : null, ['file-plus', t('new_blank'), () => newBlank()], ['images', t('new_images'), () => fromImages()]]],
      [t('tl_title'), TOOLS.map(([id, ic, name]) => [ic, t(name), () => runTool(id)?.catch?.(fail)])],
      [t('home'), [...Object.keys(VIEWS).map((v) => [VIEWS[v][1], t(VIEWS[v][0]), v === 'mine' ? '#/' : '#/' + v]), ['bookmark', t('nav_bookmarks'), '#/bookmarks']]],
      [t('nav_mine'), (LS ? LS.out(files) : files).filter((f) => !f.trashed).slice(0, 80).map((f) => ['file-text', f.name, () => go('#/v/' + f.id)])]);
  }
  // the search of the bar filters the list
  const onSearch = () => { if (!main.isConnected) { removeEventListener('pdf-search', onSearch); return; } term = (S.homeQ || '').trim().toLocaleLowerCase(); draw(); };
  addEventListener('pdf-search', onSearch);
  // PDFs added together (upload.js): the list again, with them
  const onImported = () => { if (!main.isConnected) { removeEventListener('savpdfs-imported', onImported); return; } reload().catch(() => {}); };
  addEventListener('savpdfs-imported', onImported);
  term = term.trim().toLocaleLowerCase();
  draw();
  return () => { LS?.stop(); removeEventListener('pdf-search', onSearch); removeEventListener('savpdfs-imported', onImported); };
}

/** Every bookmark, grouped by file: a press opens the file at that page. */
export async function bookmarksScreen(root) {
  document.title = t('nav_bookmarks') + ' – SavPdfs';
  const main = frame(root, 'bookmarks', skeleton('rows'));
  const r = await api('pdf.bookmarks');
  let list = r.bookmarks, term = (S.homeQ || '').trim().toLocaleLowerCase();
  const draw = () => {
    const shown = term ? list.filter((b) => (b.name + ' ' + (b.label || '')).toLocaleLowerCase().includes(term)) : list;
    const head = h('div.hhead', h('h1', t('nav_bookmarks')));
    if (!shown.length) { put(main, head, term ? empty('search', t('empty_search'), '') : empty('bookmark', t('no_bookmarks'), t('no_bookmarks_t'))); return; }
    const groups = new Map();
    for (const b of shown) { if (!groups.has(b.file)) groups.set(b.file, { name: b.name, pages: b.pages, items: [] }); groups.get(b.file).items.push(b); }
    put(main, head, h('div.bmlist', [...groups].map(([fid, g]) => h('section.bmgroup', h('h2.bmfile', icon('file-text'), h('a', { href: '#/v/' + fid }, g.name)),
      h('div.bmrows', g.items.sort((a, b) => a.page - b.page).map((b) => menuOn(fid, b, h('div.bmrow', h('a.bmgo', { href: `#/v/${fid}?p=${b.page}` }, icon('bookmark'), h('b', t('page_n', { n: b.page })), b.label ? h('span.muted', b.label) : null, h('small.muted', when(b.created))),
        iconBtn('trash', t('delete'), () => del(b))))))))));
  };
  const del = async (b) => { const x = await api('pdf.bm.delete', { id: b.id }); setCounts(x); list = list.filter((y) => y.id !== b.id); draw(); };
  // the right click on a bookmark: open the PDF at that page, or delete it
  const menuOn = (fid, b, row) => { row.soMenu = () => [['folder-open', t('open'), () => go(`#/v/${fid}?p=${b.page}`)], '-', ['trash', t('delete'), () => del(b), { danger: true }]]; return row; };
  const onSearch = () => { if (!main.isConnected) { removeEventListener('pdf-search', onSearch); return; } term = (S.homeQ || '').trim().toLocaleLowerCase(); draw(); };
  addEventListener('pdf-search', onSearch);
  draw();
  commands();
  return () => removeEventListener('pdf-search', onSearch);
}
