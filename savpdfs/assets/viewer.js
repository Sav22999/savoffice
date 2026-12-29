/**
 * The viewer: a PDF on a page of its own (#/v/<id>), drawn by pdf.js.
 *
 * The pages are placeholders of the right size; only the ones in view (and their neighbours) are drawn, at the zoom of the
 * moment and the pixels of the screen, and the far ones are let go. Over each drawn page: the text of the page (the text
 * layer of pdf.js: select and copy it, find words in it) and its links (an address outside asks before it opens).
 * Scroll: down (top → bottom) or up (bottom → top), left to right or right to left; one page at a time or all of them.
 * Zoom: −/+, a pinch, Ctrl and the wheel (the trackpad's pinch too), fit the width or the page, or the automatic one.
 * The side: thumbnails, the outline of the document, the bookmarks. The dark filter (colours turned round) and the warm
 * night light, each on, off or by itself at the hours of the settings. The bar hides while reading and comes back with a
 * tap, the pointer near it or a key.
 * Where the reading got to and how the document is shown (scroll, zoom, one page) are kept in the account: it opens again
 * there, on every device. The edit mode (edit.js) works on the same screen. The fields of a form are filled on the page
 * (forms.js) and written into the PDF when it is saved. The bar is customised (⋮ → Customise the bars: bars.js).
 */
import { btn, confirm, copyText, dialog, drop, dropBtn, empty, errText, autofocus, fail, favBtn, h, icon, iconBtn, installed, layer, mobile, phone, primary, put, toast, toList, unToast } from './ui.js';
import { t } from './i18n.js';
import { S, api, setCounts } from './store.js';
import { appsButton, commands, go, prefs, setPrefs, showShortcuts, userMenu } from './account.js';
import { askPassword, bytesOf, download, openFile, pdfName, pickFiles, savpdfName, sealed, toSavpdf, unlocked } from './files.js';
import { lockMay, lockName } from './crypt.js';
import { CSS_UNITS, openDoc, pageCanvas, pdfjs, thumbOf } from './engine.js';
import { ROOM, keep } from './offline.js';
import { driveRename, driveTrash, linkedDriveId, revOf, setRev } from './drive.js';
import { VIEW_DEF, VIEW_ITEMS, barEl, barList, canCustomise, customiseLabel, toolsDialog } from './bars.js';
import { filledBytes, flatBytes, formInfo, formLayer } from './forms.js';
import { setupNotes } from './notes.js';
import { TOOLS, mb, runTool, toolsDialog as pdfTools } from './tools.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';

/** Brings a thumbnail into view inside its own list (scrollIntoView would move the whole page too, and cut the bar at the top). */
function inSide(el, center) {
  let box = el?.parentElement;
  while (box && !(box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
  if (!box || box === document.documentElement || box === document.body) return;
  const a = el.getBoundingClientRect(), b = box.getBoundingClientRect();
  if (center) box.scrollTop += a.top - b.top - (b.height - a.height) / 2;
  else if (a.top < b.top) box.scrollTop += a.top - b.top; else if (a.bottom > b.bottom) box.scrollTop += a.bottom - b.bottom;
}

const ZOOMS = [10, 25, 33, 50, 67, 75, 80, 90, 100, 110, 125, 150, 175, 200, 250, 300, 400, 500];
const GAP = 12;                // between the pages (CSS pixels)
/** A PDF of SavDrive (not a .savpdf): what it does not keep, for its «.PDF» button (SavOffice.exporter formats). */
const PDF_FORMAT = { pdf: { name: 'PDF', lost: { marks: ['The bookmarks and the page where you were: SavPdfs keeps them in your account, the PDF file does not (a .savpdf does)', 'I segnalibri e la pagina a cui eri: li tiene SavPdfs nel tuo account, il file PDF no (un .savpdf sì)'] } } };
const MAX_PIXELS = 16e6;       // of one canvas (Safari on phones draws nothing beyond about 16.7 million)
const KEEP_DRAWN = 12;         // pages drawn at most at once: the farthest ones are let go

/** Is the time now (HH:MM) between from and to? (a range that goes past midnight too: 21:00 → 07:00) */
export function inHours(from, to, d = new Date()) {
  const m = (s) => { const x = /^(\d{1,2}):(\d{2})$/.exec(s || ''); return x ? +x[1] * 60 + +x[2] : null; };
  const a = m(from), b = m(to), n = d.getHours() * 60 + d.getMinutes();
  if (a === null || b === null || a === b) return false;
  return a < b ? n >= a && n < b : n >= a || n < b;
}
/** The dark filter and the night light now: on, off, or by themselves at their hours. */
export function nightNow(p = prefs()) {
  const on = (mode, from, to) => mode === 'on' || (mode === 'auto' && inHours(from, to));
  return { dark: on(p.dark || 'off', p.darkFrom || '21:00', p.darkTo || '07:00'), warm: on(p.warm || 'off', p.warmFrom || '21:00', p.warmTo || '07:00'), level: Math.max(10, Math.min(70, p.warmLevel || 30)) };
}

/** A PDF of the account that cannot be read now (its file of SavDrive is gone, or there is no connection): said plainly. */
function missingScreen(root, f) {
  put(root, h('div.home.setp', h('header.htop', h('a.brand', { href: '#/' }, h('img', { src: 'icons/favicon.svg', width: 38, height: 38, alt: '' }), h('span', 'Sav', h('b', 'Pdfs'))), h('div.spacer'), userMenu()),
    h('main.wait', empty('file-x', t('cannot_open_title', { name: f.name }), t('cannot_open_t'), h('div.prow.wrap.center', primary(t('retry'), { icon: 'refresh-cw', onclick: () => dispatchEvent(new HashChangeEvent('hashchange')) }), btn(t('home'), { href: '#/', appearance: 'ghost' }))))));
  document.title = f.name + ' – SavPdfs';
}

export async function viewerScreen(root, id) {
  const want = +((location.hash.split('?')[1] || '').match(/(?:^|&)p=(\d+)/) || [])[1] || 0;
  put(root, h('div', { style: 'padding:0 1rem' }, skeleton('page')));
  // ------------------------------------------------------------- the file and its bytes
  let file = null, bookmarks = [], bytes = null, name = 'document.pdf';
  if (S.open && String(S.open.id) === String(id)) ({ file, bookmarks, bytes, name } = S.open);
  else if (id === 'local') { go('#/'); return null; }
  else {
    const r = await api('pdf.get', null, { id });
    file = r.file; bookmarks = r.bookmarks; name = file.name;
    bytes = await bytesOf(file);
    if (!bytes) { missingScreen(root, file); return null; }
    S.open = { id: file.id, bytes, name, key: file.key, file, bookmarks, driveId: file.driveId };
  }
  bookmarks ||= [];
  // a protected PDF: from here on its bytes are in clear, and lock protects them again in everything that goes out. One that
  // crypt.js cannot read is still shown by pdf.js, only to be read (not in SavOffice for iPhone, iPad and Mac: crypt.js, rc4)
  let opened, lock = S.open?.bytes === bytes ? S.open.lock || null : null, readOnly = false;
  try {
    if (!lock) {
      try { ({ bytes, lock } = await unlocked(bytes, name)); } catch (e) {
        if (['cancelled', 'pdf_cert', 'pdf_lock_kind'].includes(e.code)) throw e;
        if (window.__savofficeIos) throw Object.assign(e, { code: 'pdf_lock_kind' });
        console.warn('a protected PDF that can only be read', e);
        readOnly = true;
      }
    }
    opened = await openDoc(bytes, { ask: (wrong) => askPassword(name, wrong) });
  } catch (e) {
    if (e.code === 'cancelled') { go('#/'); return null; }
    put(root, h('div.wait', empty('file-text', errText(e), name, h('div.prow', primary(t('home'), { href: '#/' })))));
    return null;
  }
  const L = await pdfjs();
  const p0 = prefs(), fv = file?.view || {};
  // ------------------------------------------------------------- the state of the screen
  const V = {
    id: file?.id ?? 'local', file, name, bytes, lock, doc: opened.doc, password: opened.password, n: opened.doc.numPages,
    sizes: [], pages: [], drawn: new Map(), text: new Map(), layers: new Map(), links: new Set(),
    dir: fv.dir || p0.defDir || 'ttb', single: fv.single ?? !!p0.defSingle, zoom: fv.zoom ?? (p0.defZoom || 'auto'), scale: 1,
    page: 1, dirty: false, editing: false, bookmarks, alive: true,
  };
  const locked = !!V.password || readOnly;
  /** A PDF that needs a password to open: nothing of it goes to the server, not even the picture of its first page. */
  const secret = () => !!(V.lock?.pw || V.password);
  const seal = (b) => sealed(b, V.lock);
  // a guest (no account, SavOffice.guest): the PDF lives only in this page; what needs an account says so
  const guest = !S.user && !file;
  const needAccount = (what) => window.SavOffice?.guest?.need?.(what);
  document.title = name + ' – SavPdfs';

  // ------------------------------------------------------------- the frame
  const viewer = h('div.viewer', { 'data-bar': p0.barPos || 'top' });
  const scroller = h('div.vscroll', { tabindex: -1 });
  const box = h('div.vpages');
  scroller.append(box);
  const side = h('aside.vside', { hidden: true, 'aria-label': t('side') });
  const warm = h('div.vwarm', { 'aria-hidden': 'true' });
  const pageIn = h('sav-input.vpin', { size: 'sm', value: '1', inputmode: 'numeric', 'aria-label': t('page'), autocomplete: 'off' });
  const pageOf = h('span.vpof', '/ ' + V.n);
  const pageBtn = h('button.vpbtn', { type: 'button', title: t('go_page') }, '1 / ' + V.n);
  const zoomLbl = h('span.vzl', '100%');
  const zoomBtn = drop(h('sav-button', { appearance: 'ghost', variant: 'neutral', size: 'sm', caret: true, label: t('zoom'), class: 'vzb' }, zoomLbl), () => [
    [V.zoom === 'auto' ? 'check' : null, t('z_auto'), () => zoomTo('auto')], [V.zoom === 'width' ? 'check' : null, t('z_width'), () => zoomTo('width'), { kbd: 'Mod+0' }], [V.zoom === 'page' ? 'check' : null, t('z_page'), () => zoomTo('page')], '-',
    ...[50, 75, 100, 125, 150, 200, 300, 400].map((z) => [V.zoom === z ? 'check' : null, z + '%', () => zoomTo(z)]), ['sliders-horizontal', t('z_other'), () => zoomDialog()]], { placement: 'bottom', label: t('zoom') });
  // the bookmark of the page and the star of the PDF: the favourite button of SavComponents, as in the other apps
  const bmBtn = favBtn(false, async () => { try { await toggleBookmark(); } finally { paintBookmark(); } }, { icon: 'bookmark', label: t('bookmark_page'), tips: [t('bookmark_add'), t('bookmark_remove')], kbd: 'Mod+D' });
  const starBtn = favBtn(!!file?.starred, (on) => setStar(on), { label: t('star') });
  const findBtn = iconBtn('search', t('find'), () => (find.hidden ? openFind() : closeFind()), { kbd: 'Mod+F' }); // pressed again, the search closes
  const sideBtn = iconBtn('panel-left', t('side'), () => toggleSide(), {});
  const editBtn = btn(h('span.lbl', t('edit')), { icon: 'pencil', size: 'sm', appearance: 'soft', variant: 'primary', label: t('edit'), class: 'vedb', onclick: () => startEdit() });
  const moreBtn = dropBtn('ellipsis-vertical', t('more'), () => moreItems(), { caret: false, placement: 'bottom-end' });
  // the name of the PDF: renamed by writing in it, as the title of the other editors of SavOffice (its file of SavDrive too)
  const nameIn = h('sav-input.dtitle', { value: name.replace(/\.pdf$/i, ''), maxlength: 200, readonly: !file || null, size: 'sm', 'aria-label': t('rename'), spellcheck: 'false', title: name });
  nameIn.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); nameIn.blur(); scroller.focus({ preventScroll: true }); } if (e.key === 'Escape') { nameIn.value = V.name.replace(/\.pdf$/i, ''); nameIn.blur(); } });
  nameIn.addEventListener('change', () => renameTo(nameIn.value));
  /**
   * Under the name, as in SavDocuments and the other editors: saved (cloud-check) · saving… (refresh-cw) · not saved
   * (cloud-off: the save failed, or the edit mode not ended yet) · only on this device (hard-drive: without the account).
   */
  const status = h('span.status', { role: 'status' });
  const note = (k) => {
    V.note = k;
    if (guest && k !== 'saving') { status.dataset.s = 'guest'; status.title = t('guest_text2'); put(status, icon('cloud-off'), h('span', t('guest_note'))); return; }
    const s = k || (V.file ? 'saved' : 'local');
    status.dataset.s = s;
    put(status, icon({ saved: 'cloud-check', saving: 'refresh-cw', unsaved: 'cloud-off', local: 'hard-drive' }[s]), h('span', t({ saved: 'saved', saving: 'saving', unsaved: 'unsaved', local: 'local_note' }[s])));
  };
  note(null);
  // data-so-name: a .pdf of SavDrive shows «.PDF» right after it (its file is not a .savpdf: ../../assets/savoffice/savoffice.js)
  const title = h('div.vtitle', { 'data-so-name': '' }, nameIn, status);
  // the fields of a form filled: saved from here (in the edit mode its bar has its own Save)
  const formSave = drop(h('sav-button', { icon: 'save', size: 'sm', variant: 'primary', appearance: 'solid', caret: true, class: 'vfsave', hidden: true }, h('span.lbl', t('save'))), () => formSaveItems(), { placement: 'bottom-end', label: t('save') });
  const bar = h('header.vbar');
  // the logo leads home; the arrow only where the logo is hidden (phones: app.css .mback)
  const backB = iconBtn('arrow-left', t('back_list'), () => (installed ? toList() : go('#/'))); backB.classList.add('mback');
  const barLeft = h('div.vgrp', backB, h('a.vbrand', { href: '#/', title: 'SavPdfs' }, h('img', { src: 'icons/favicon.svg', width: 26, height: 26, alt: 'SavPdfs' })), title);
  const barAcct = h('div.vacct', S.user ? userMenu() : appsButton());
  // what the bar can hold (⋮ → Customise the bars): the back arrow, the logo, the name, ⋮ and the account always stay
  const VB = { side: sideBtn, prev: iconBtn('chevron-up', t('prev_page'), () => step(-1), { class: 'vprev' }), page: [h('div.vpage', pageIn, pageOf), pageBtn], next: iconBtn('chevron-down', t('next_page'), () => step(1), { class: 'vnext' }),
    zoomout: iconBtn('zoom-out', t('zoom_out'), () => zoomStep(-1), { kbd: '-', class: 'vzo' }), zoom: zoomBtn, zoomin: iconBtn('zoom-in', t('zoom_in'), () => zoomStep(1), { kbd: '+', class: 'vzi' }), find: findBtn, star: file && !phone() ? starBtn : null /* on an installed phone it is in the ⋮; without the account there are no favourites */, bookmark: bmBtn, edit: editBtn };
  /** The bar: what comes before the first adaptive space in the middle, the rest at the end (before ⋮ and the account). */
  function layoutBar() {
    const list = V.edEnd ? ['~', 'side', 'page'] : barList('title', VIEW_DEF, VIEW_ITEMS()), cut = list.indexOf('~');
    const mid = cut < 0 ? [] : list.slice(0, cut), end = cut < 0 ? list : list.slice(cut + 1);
    put(bar, barLeft, h('div.vgrp.vmid', mid.map((k) => barEl(k, VB))), h('div.vgrp.vend', end.map((k) => barEl(k, VB)), V.edEnd || formSave, moreBtn, barAcct));
  }
  layoutBar();
  const customise = () => toolsDialog(() => { layoutBar(); paintDir(); V.ed?.layoutBar?.(); });
  window.SavOffice?.bars?.attach?.({ title: bar }, () => customise());
  // the bar of the search: words, n / total, previous and next, case and whole words
  const fq = h('sav-input.vfq', { type: 'search', size: 'sm', placeholder: t('find_ph'), clearable: true, 'aria-label': t('find') }, icon('search', { slot: 'prefix' }));
  const fcount = h('span.vfc');
  const fcase = h('sav-button', { size: 'sm', appearance: 'ghost', variant: 'neutral', title: t('match_case'), 'aria-pressed': 'false', class: 'vft' }, 'Aa');
  const fword = h('sav-button', { size: 'sm', appearance: 'ghost', variant: 'neutral', title: t('whole_words'), 'aria-pressed': 'false', class: 'vft' }, h('span.ww', 'ab'));
  const find = h('div.vfind', { hidden: true }, fq, fcount, iconBtn('chevron-up', t('find_prev'), () => findStep(-1), { kbd: 'Shift+Enter' }), iconBtn('chevron-down', t('find_next'), () => findStep(1), { kbd: 'Enter' }), fcase, fword, Object.assign(iconBtn('x', t('close'), () => closeFind(), { kbd: 'Esc' }), { className: 'vfx' }));

  // ------------------------------------------------------------- the menus (⋮ → «Show the menus»)
  // The grouped view of the bars, as in every app of SavOffice (SavOffice.bars.ribbon, the same choice for all of them in
  // this browser): File · Edit · Tools · View · More under the bar of the file; the bar of the edit mode is the Tools tab.
  // While not editing, Tools holds the button that starts it (this line is hidden in the classic view).
  const idleEdit = () => { put(edbar, h('div.vedidle', btn(t('edit'), { size: 'sm', icon: 'pencil', appearance: 'outline', variant: 'neutral', onclick: () => startEdit() }), h('small.muted', t('edit_hint_menus')))); edbar.classList.add('idle'); edbar.hidden = false; };
  const RB = window.SavOffice?.bars;
  const rbFile = () => { const drive = window.SavOffice?.driveItem?.(prefs().autoDrive === false); return [['download', t('download'), () => saveOut()], ['package', t('save_savpdf'), () => saveSavpdf()], ['share-2', t('share'), () => share()], window.SavOffice?.chatsMake ? [window.SavOffice.chatsIcon(), window.SavOffice.chatsLabel(), () => sendChats()] : null, ['printer', t('print'), () => printDoc()], drive ? ['cloud-upload', drive.label, drive.run] : null, V.formInfo?.has ? ['stamp', t('save_flat'), () => downloadFlat()] : null, '-', ['info', t('properties'), () => info()]]; };
  const rbEdit = () => [V.editing ? null : ['pencil', t('edit'), () => startEdit()], ['search', t('find'), () => openFind()], V.file ? ['star', t(V.file.starred ? 'unstar' : 'star_add'), () => starBtn.button.toggle()] : null, ['bookmark', t(isMarked() ? 'bookmark_remove' : 'bookmark_add'), () => bmBtn.button.toggle()], ['file-text', t('page_text'), () => pageTextDialog()]];
  const rbView = () => { const n = nightNow(), dark = nightOver.dark ?? n.dark, wm = nightOver.warm ?? n.warm; return [['panel-left', t('side'), () => toggleSide()], '-', ...[['ttb', 'arrow-down', 'dir_ttb'], ['btt', 'arrow-up', 'dir_btt'], ['ltr', 'arrow-right', 'dir_ltr'], ['rtl', 'arrow-left', 'dir_rtl']].map(([d, ic, l]) => [V.dir === d ? 'check' : ic, t(l), () => { setDir(d); rb?.refresh(); }]), [V.single ? 'check' : 'file', t('single_page'), () => { setSingle(!V.single); rb?.refresh(); }], '-', ['move-horizontal', t('z_width'), () => zoomTo('width')], ['scan', t('z_page'), () => zoomTo('page')], '-', [dark ? 'check' : 'moon', t('dark_pages'), () => { nightOver.dark = !dark; applyNight(); rb?.refresh(); }], [wm ? 'check' : 'sun-moon', t('night_light'), () => { nightOver.warm = !wm; applyNight(); rb?.refresh(); }], canFull ? ['maximize', t('full_screen'), () => toggleFull()] : null]; };
  // the tools of the home on this PDF (tools.js): what they make is a new PDF; organise, edit and sign open the edit mode
  const curPdf = async () => ({ name: V.name, bytes: await plainBytes(), lock: V.lock, id: V.file?.id, edit: (tool) => editWith(tool) });
  const rbTools = () => TOOLS.filter(([id]) => id !== 'images').map(([id, ic, name]) => [ic, t(name), () => runTool(id, curPdf).catch(fail)]);
  const rbMore = () => [['chevron-first', t('first_page'), () => goTo(1)], ['chevron-last', t('last_page'), () => goTo(V.n)], ['list-ordered', t('go_page'), () => goDialog()], '-', canCustomise() ? ['settings-2', customiseLabel(), () => customise()] : null, guest ? null : ['settings', t('settings'), () => go('#/settings/viewer')]];
  let rb = null;
  const edbar = h('div.vedit', { hidden: true });
  const top = h('div.vtop', bar, find, edbar);
  const body = h('div.vbody', side, scroller);
  put(viewer, top, body, warm);
  put(root, viewer);
  viewer.classList.toggle('locked', locked);

  // ------------------------------------------------------------- sizes, zoom, layout
  const horiz = () => V.dir === 'ltr' || V.dir === 'rtl';
  const topSpace = () => (viewer.dataset.bar === 'top' ? top.offsetHeight : 0);
  const bottomSpace = () => (viewer.dataset.bar === 'bottom' ? top.offsetHeight : 0);
  const size = (n) => V.sizes[n] || V.sizes[1] || { w: 612, h: 792 };
  /** CSS pixels per point for a zoom: auto | width | page | a percentage. */
  function scaleFor(z, n = V.page) {
    const s = size(n), aw = Math.max(80, scroller.clientWidth - 2 * GAP), ah = Math.max(80, scroller.clientHeight - topSpace() - bottomSpace() - 2 * GAP);
    if (typeof z === 'number') return (Math.max(10, Math.min(500, z)) / 100) * CSS_UNITS;
    const fw = aw / s.w, fp = Math.min(aw / s.w, ah / s.h);
    if (z === 'width') return fw;
    if (z === 'page') return fp;
    return horiz() || V.single ? fp : Math.min(fw, 1.25 * CSS_UNITS); // auto
  }
  const pct = () => Math.round((V.scale / CSS_UNITS) * 100);
  function layout() {
    viewer.style.setProperty('--top', top.offsetHeight + 'px');
    box.style.setProperty('--gap', GAP + 'px');
    box.style.paddingTop = topSpace() + GAP + 'px';
    box.style.paddingBottom = bottomSpace() + GAP + 'px';
    for (let i = 1; i <= V.n; i++) {
      const d = V.pages[i], s = size(i);
      d.style.width = Math.round(s.w * V.scale) + 'px';
      d.style.height = Math.round(s.h * V.scale) + 'px';
      d.style.setProperty('--scale-factor', V.scale);
    }
    zoomLbl.textContent = pct() + '%';
  }
  function paintDir() {
    viewer.dataset.dir = V.dir;
    viewer.classList.toggle('single', V.single);
    const rev = V.dir === 'btt' || V.dir === 'rtl';
    for (let i = 1; i <= V.n; i++) V.pages[i].style.order = rev ? String(V.n - i) : '';
    bar.querySelector('sav-button.vprev')?.setAttribute('icon', horiz() ? 'chevron-left' : 'chevron-up');
    bar.querySelector('sav-button.vnext')?.setAttribute('icon', horiz() ? 'chevron-right' : 'chevron-down');
  }
  function buildPages() {
    V.pages = [null];
    const list = [];
    for (let i = 1; i <= V.n; i++) { const d = h('div.pg', { 'data-n': i }, h('span.pg-n', String(i))); V.pages.push(d); list.push(d); }
    put(box, list);
    V.drawn.clear(); V.layers.clear(); V.links.clear();
    paintDir();
  }

  // ------------------------------------------------------------- drawing the pages
  let pumping = false, again = false, zoomTimer = 0;
  /** The pages in view now, the most visible first. */
  function inView() {
    const r = scroller.getBoundingClientRect(), y0 = r.top + topSpace(), y1 = r.bottom - bottomSpace(), out = [];
    for (let i = 1; i <= V.n; i++) {
      if (V.single && i !== V.page) continue;
      const b = V.pages[i].getBoundingClientRect();
      const w = Math.min(b.right, r.right) - Math.max(b.left, r.left), hh = Math.min(b.bottom, y1) - Math.max(b.top, y0);
      if (w > 0 && hh > 0) out.push([i, w * hh]);
    }
    return out.sort((a, b) => b[1] - a[1]).map((x) => x[0]);
  }
  function wanted() {
    const v = inView(), set = new Set(v);
    for (const n of v) { if (n > 1) set.add(n - 1); if (n < V.n) set.add(n + 1); }
    if (!v.length) set.add(V.page);
    return [...v, ...[...set].filter((n) => !v.includes(n))];
  }
  async function draw(n) {
    if (!V.alive) return;
    const d = V.pages[n], st = V.drawn.get(n);
    if (st && st.scale === V.scale) return;
    st?.task?.cancel?.();
    const page = await V.doc.getPage(n);
    if (!V.alive) return;
    const v1 = page.getViewport({ scale: 1 });
    if (!V.sizes[n] || Math.abs(V.sizes[n].w - v1.width) > .5 || Math.abs(V.sizes[n].h - v1.height) > .5) { V.sizes[n] = { w: v1.width, h: v1.height }; d.style.width = Math.round(v1.width * V.scale) + 'px'; d.style.height = Math.round(v1.height * V.scale) + 'px'; }
    let k = V.scale * Math.min(2.5, window.devicePixelRatio || 1);
    if (v1.width * k * v1.height * k > MAX_PIXELS) k = Math.sqrt(MAX_PIXELS / (v1.width * v1.height));
    const vp = page.getViewport({ scale: k });
    const c = h('canvas.pg-c');
    c.width = Math.max(1, Math.floor(vp.width));
    c.height = Math.max(1, Math.floor(vp.height));
    const task = page.render({ canvasContext: c.getContext('2d', { alpha: false }), viewport: vp, annotationMode: V.editing ? L.AnnotationMode.ENABLE : L.AnnotationMode.ENABLE_FORMS });
    const scale = V.scale;
    V.drawn.set(n, { scale, task });
    try { await task.promise; } catch (e) { if (e?.name === 'RenderingCancelledException') return; V.drawn.delete(n); throw e; }
    if (V.drawn.get(n)?.task !== task) return;
    V.drawn.set(n, { scale, done: true });
    const old = d.querySelector('canvas.pg-c');
    if (old) old.replaceWith(c); else d.prepend(c);
    d.classList.add('drawn');
    if (!V.layers.has(n)) textLayer(n, page).catch(() => {});
    if (!V.links.has(n)) linkLayer(n, page).catch(() => {});
  }
  /** Lets go the drawn pages farthest from the ones wanted. */
  function letGo(keepSet) {
    if (V.drawn.size <= KEEP_DRAWN) return;
    const far = [...V.drawn.keys()].filter((n) => !keepSet.has(n)).sort((a, b) => Math.abs(b - V.page) - Math.abs(a - V.page));
    for (const n of far.slice(0, V.drawn.size - KEEP_DRAWN)) {
      V.drawn.get(n)?.task?.cancel?.();
      V.drawn.delete(n);
      const d = V.pages[n];
      d.querySelector('canvas.pg-c')?.remove();
      d.classList.remove('drawn');
      if (Math.abs(n - V.page) > 20) { V.layers.get(n)?.cancel?.(); V.layers.delete(n); d.querySelector('.textLayer')?.remove(); }
    }
  }
  async function pump() {
    if (pumping) { again = true; return; }
    pumping = true;
    try {
      do {
        again = false;
        const list = wanted();
        for (const n of list) { if (again || !V.alive) break; await draw(n).catch((e) => console.warn(e)); }
        letGo(new Set(list));
      } while (again && V.alive);
    } finally { pumping = false; }
  }

  // ------------------------------------------------------------- the text of a page, its links
  async function textLayer(n, page) {
    const d = V.pages[n];
    d.querySelector('.textLayer')?.remove();
    const div = h('div.textLayer', { 'data-select': '' }); // its words are chosen, copied and highlighted in the installed app too
    d.append(div);
    const layer = new L.TextLayer({ textContentSource: page.streamTextContent(), container: div, viewport: page.getViewport({ scale: V.scale }) });
    V.layers.set(n, layer);
    await layer.render();
    div.append(h('div.endOfContent'));
    // while words are being selected the end of the layer covers the page (the selection does not jump to its end); every
    // time, not only the first one (the pointer let go anywhere ends it)
    div.addEventListener('mousedown', () => { div.classList.add('selecting'); addEventListener('pointerup', () => div.classList.remove('selecting'), { once: true }); });
    paintHits(n);
  }
  async function linkLayer(n, page) {
    V.links.add(n);
    const annots = await page.getAnnotations({ intent: 'display' });
    V.pages[n].querySelector('.linkLayer')?.remove();
    formLayer(V, L, n, page, annots).catch((e) => console.warn(e));
    NT?.pageAnnots(n, annots);
    const vp = page.getViewport({ scale: 1 });
    const links = annots.filter((a) => a.subtype === 'Link' && (a.url || a.unsafeUrl || a.dest || a.action));
    if (!links.length) return;
    const div = h('div.linkLayer');
    for (const a of links) {
      const [x1, y1, x2, y2] = vp.convertToViewportRectangle(a.rect);
      const l = Math.min(x1, x2) / vp.width * 100, tp = Math.min(y1, y2) / vp.height * 100, w = Math.abs(x2 - x1) / vp.width * 100, hh = Math.abs(y2 - y1) / vp.height * 100;
      const url = a.url || a.unsafeUrl || '';
      const el = h('a.lnk', { href: url || '#', title: url || t('link_inside'), style: `left:${l}%;top:${tp}%;width:${w}%;height:${hh}%`, rel: 'noopener noreferrer' });
      el.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); follow(a); });
      div.append(el);
    }
    V.pages[n].append(div);
  }
  async function follow(a) {
    const url = a.url || a.unsafeUrl;
    if (url) {
      if (/^(javascript|data|file|vbscript):/i.test(url)) return;
      if (await confirm(t('link_q'), h('span', t('link_t'), h('code.lurl', url)), t('link_open'), false)) window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }
    if (a.dest) return goDest(a.dest);
    if (a.action === 'NextPage') step(1); else if (a.action === 'PrevPage') step(-1); else if (a.action === 'FirstPage') goTo(1); else if (a.action === 'LastPage') goTo(V.n);
  }
  /** A place inside the document (a link, a line of the outline): its page, and how far down when it says so. */
  async function goDest(dest) {
    try {
      const d = typeof dest === 'string' ? await V.doc.getDestination(dest) : dest;
      if (!Array.isArray(d)) return;
      const ref = d[0], idx = typeof ref === 'object' && ref ? await V.doc.getPageIndex(ref) : Number.isInteger(ref) ? ref : 0;
      const n = idx + 1;
      let y = 0;
      if (d[1]?.name === 'XYZ' && typeof d[3] === 'number') { const page = await V.doc.getPage(n); const vp = page.getViewport({ scale: V.scale }); y = Math.max(0, vp.convertToViewportPoint(d[2] || 0, d[3])[1]); }
      else if ((d[1]?.name === 'FitH' || d[1]?.name === 'FitBH') && typeof d[2] === 'number') { const page = await V.doc.getPage(n); const vp = page.getViewport({ scale: V.scale }); y = Math.max(0, vp.convertToViewportPoint(0, d[2])[1]); }
      goTo(n, { y });
    } catch (e) { console.warn(e); }
  }

  // ------------------------------------------------------------- moving between pages
  let saveTimer = 0;
  function setPage(n) {
    if (n === V.page && pageBtn.textContent === `${n} / ${V.n}`) return;
    V.page = n;
    pageIn.value = String(n);
    pageBtn.textContent = `${n} / ${V.n}`;
    pageOf.textContent = '/ ' + V.n;
    paintBookmark();
    side.querySelectorAll('.th.on').forEach((x) => x.classList.remove('on'));
    const th = side.querySelector(`.th[data-n="${n}"]`);
    if (th) { th.classList.add('on'); if (!side.hidden) inSide(th); }
    clearTimeout(saveTimer);
    if (V.file && !V.editing) saveTimer = setTimeout(() => api('pdf.update', { id: V.file.id, page: n }).catch(() => {}), 1200);
  }
  function goTo(n, o = {}) {
    n = Math.max(1, Math.min(V.n, Math.round(n) || 1));
    if (V.single) {
      V.page = 0;
      setPage(n);
      for (let i = 1; i <= V.n; i++) V.pages[i].classList.toggle('cur', i === n);
      scroller.scrollTo({ top: o.y ? Math.max(0, V.pages[n].offsetTop - topSpace() - GAP + o.y) : 0, left: 0 });
    } else {
      const d = V.pages[n];
      if (horiz()) scroller.scrollTo({ left: d.offsetLeft - GAP, top: o.y ? d.offsetTop - topSpace() - GAP + o.y : scroller.scrollTop, behavior: o.smooth ? 'smooth' : 'instant' });
      else scroller.scrollTo({ top: d.offsetTop - topSpace() - GAP / 2 + (o.y || 0), behavior: o.smooth ? 'smooth' : 'instant' });
      setPage(n);
    }
    pump();
  }
  const step = (k) => goTo(V.page + k);
  let scrollRaf = 0;
  scroller.addEventListener('scroll', () => {
    if (scrollRaf) return;
    scrollRaf = requestAnimationFrame(() => {
      scrollRaf = 0;
      if (!V.single) { const v = inView(); if (v.length) setPage(v[0]); }
      pump();
      readingScroll();
    });
  }, { passive: true });

  // ------------------------------------------------------------- zoom
  function zoomTo(z, ax, ay) {
    const nsc = scaleFor(z);
    const r = scroller.getBoundingClientRect();
    if (ax == null) { ax = r.left + r.width / 2; ay = r.top + topSpace() + (r.height - topSpace()) / 2; }
    const pg = pageAt(ax, ay)?.el || V.pages[V.page], pr = pg.getBoundingClientRect();
    const fx = (ax - pr.left) / (pr.width || 1), fy = (ay - pr.top) / (pr.height || 1);
    V.zoom = z;
    V.scale = nsc;
    layout();
    const nr = pg.getBoundingClientRect();
    scroller.scrollLeft += nr.left + fx * nr.width - ax;
    scroller.scrollTop += nr.top + fy * nr.height - ay;
    clearTimeout(zoomTimer);
    zoomTimer = setTimeout(() => { pump(); saveView(); }, 160);
  }
  function zoomStep(k) {
    const z = pct();
    const next = k > 0 ? ZOOMS.find((x) => x > z + 1) : [...ZOOMS].reverse().find((x) => x < z - 1);
    if (next) zoomTo(next);
  }
  function zoomDialog() {
    const n = h('sav-number-input', { label: t('zoom') + ' (%)', value: pct(), min: 10, max: 500, step: 1, 'button-step': 5, size: 'sm', autofocus });
    dialog({ title: t('zoom'), width: '22rem', body: n, actions: [{ label: t('cancel') }, { label: t('ok'), primary: true, run: () => { const v = parseFloat(n.value); if (!Number.isFinite(v)) return false; zoomTo(Math.max(10, Math.min(500, Math.round(v)))); } }] });
  }
  /** The page under a point of the screen, and where on it (CSS pixels from its top left corner). */
  function pageAt(x, y) {
    for (let i = 1; i <= V.n; i++) {
      if (V.single && i !== V.page) continue;
      const b = V.pages[i].getBoundingClientRect();
      if (x >= b.left && x <= b.right && y >= b.top && y <= b.bottom) return { n: i, el: V.pages[i], x: x - b.left, y: y - b.top, w: b.width, h: b.height };
    }
    return null;
  }
  // Ctrl and the wheel (and the pinch of a trackpad, which the browser sends as one): zoom where the pointer is
  let wheelZ = null, wheelRaf = 0;
  scroller.addEventListener('wheel', (e) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const f = Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0025));
    wheelZ = { f: (wheelZ?.f || 1) * f, x: e.clientX, y: e.clientY };
    if (wheelRaf) return;
    wheelRaf = requestAnimationFrame(() => { wheelRaf = 0; const w = wheelZ; wheelZ = null; zoomTo(Math.max(10, Math.min(500, Math.round(pct() * w.f))), w.x, w.y); });
  }, { passive: false });
  // two fingers: the pages follow the pinch at once (a transform), the real zoom comes when the fingers leave
  let pinch = null, pan = null;
  const dist = (a, b) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  scroller.addEventListener('touchstart', (e) => {
    // with a tool one finger draws: two move the pages
    if (V.tool) { pan = e.touches.length === 2 ? { x: (e.touches[0].clientX + e.touches[1].clientX) / 2, y: (e.touches[0].clientY + e.touches[1].clientY) / 2 } : null; return; }
    if (e.touches.length !== 2) return;
    const [a, b] = e.touches, br = box.getBoundingClientRect();
    pinch = { d0: dist(a, b), x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2, r: 1 };
    box.style.transformOrigin = `${pinch.x - br.left}px ${pinch.y - br.top}px`;
  }, { passive: true });
  scroller.addEventListener('touchmove', (e) => {
    if (pan && e.touches.length === 2) { const x = (e.touches[0].clientX + e.touches[1].clientX) / 2, y = (e.touches[0].clientY + e.touches[1].clientY) / 2; if (e.cancelable) e.preventDefault(); scroller.scrollBy(pan.x - x, pan.y - y); pan = { x, y }; return; }
    if (!pinch || e.touches.length !== 2) return;
    e.preventDefault();
    const [a, b] = e.touches;
    pinch.r = Math.max(10 / pct(), Math.min(500 / pct(), dist(a, b) / pinch.d0));
    box.style.transform = `scale(${pinch.r})`;
  }, { passive: false });
  const pinchEnd = () => {
    if (!pinch) return;
    const p = pinch;
    pinch = null;
    box.style.transform = '';
    if (Math.abs(p.r - 1) > 0.02) zoomTo(Math.max(10, Math.min(500, Math.round(pct() * p.r))), p.x, p.y);
  };
  scroller.addEventListener('touchend', (e) => { if (e.touches.length < 2) pinchEnd(); });
  scroller.addEventListener('touchcancel', pinchEnd);
  // one page at a time: a swipe turns it
  let swipe = null;
  scroller.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' && V.single && !V.tool) swipe = { x: e.clientX, y: e.clientY, at: Date.now() }; });
  scroller.addEventListener('pointerup', (e) => {
    const s = swipe;
    swipe = null;
    if (!s || pinch || Date.now() - s.at > 700) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (horiz() || V.dir === 'ttb' || V.dir === 'btt') {
      if (Math.abs(dx) > 60 && Math.abs(dy) < 50 && scroller.scrollWidth <= scroller.clientWidth + 2) step((dx < 0 ? 1 : -1) * (V.dir === 'rtl' ? -1 : 1));
    }
  });

  // ------------------------------------------------------------- the view: scroll, one page, kept for the document
  function saveView() {
    if (!V.file) return;
    const view = { dir: V.dir, zoom: V.zoom, single: V.single };
    V.file.view = view;
    api('pdf.update', { id: V.file.id, view }).catch(() => {});
  }
  function setDir(d) { V.dir = d; paintDir(); V.scale = scaleFor(V.zoom); layout(); goTo(V.page); saveView(); }
  function setSingle(v) { V.single = v; paintDir(); V.scale = scaleFor(V.zoom); layout(); goTo(V.page); saveView(); }

  // ------------------------------------------------------------- the side: thumbnails, outline, bookmarks
  let thumbsIO = null;
  const thumbsPane = h('div.thumbs');
  const outlinePane = h('div.outline');
  const bmPane = h('div.bms');
  const notesPane = h('div.notes-pane');
  let NT = null; // highlights, comments and notes on the text (notes.js)
  function buildThumbs() {
    thumbsIO?.disconnect();
    thumbsIO = new IntersectionObserver((list) => {
      for (const x of list) if (x.isIntersecting && !x.target.dataset.done) {
        x.target.dataset.done = '1';
        const n = +x.target.dataset.n;
        pageCanvas(V.doc, n, 120).then((c) => { x.target.querySelector('.th-pic').replaceChildren(c); }).catch(() => { delete x.target.dataset.done; });
      }
    }, { root: thumbsPane, rootMargin: '300px 0px' });
    const list = [];
    for (let i = 1; i <= V.n; i++) {
      const s = size(i);
      const b = h('button.th' + (i === V.page ? '.on' : ''), { type: 'button', 'data-n': i, title: t('page_n', { n: i }) }, h('span.th-pic', { style: `aspect-ratio:${s.w} / ${s.h}` }), h('span.th-n', String(i)));
      b.addEventListener('click', () => { goTo(i); if (mobile()) toggleSide(false); });
      list.push(b);
      thumbsIO.observe(b);
    }
    put(thumbsPane, list);
  }
  async function buildOutline() {
    let items = null;
    try { items = await V.doc.getOutline(); } catch { /* none */ }
    if (!items?.length) { put(outlinePane, empty('list-tree', t('no_outline'), t('no_outline_t'))); return; }
    const dests = [];
    const tree = h('sav-tree', { label: t('outline') });
    const add = (parent, list, depth) => {
      for (const it of list) {
        const v = String(dests.length);
        dests.push(it);
        const node = h('sav-tree-item', { label: it.title || '—', value: v, expanded: depth < 1 && it.items?.length && list.length < 12 ? true : null });
        parent.append(node);
        if (it.items?.length) add(node, it.items, depth + 1);
      }
    };
    add(tree, items, 0);
    tree.addEventListener('sav-select', (e) => {
      const it = dests[+e.detail.value];
      if (!it) return;
      if (it.dest) goDest(it.dest); else if (it.url) follow({ url: it.url });
      if (mobile()) toggleSide(false);
    });
    put(outlinePane, tree);
  }
  function buildBookmarks() {
    const addB = btn(t(isMarked() ? 'bookmark_remove' : 'bookmark_add'), { icon: isMarked() ? 'bookmark-minus' : 'bookmark-plus', size: 'sm', block: true, appearance: 'soft', variant: isMarked() ? 'neutral' : 'primary', onclick: () => toggleBookmark() });
    if (!V.file) { put(bmPane, empty('bookmark', t('no_bookmarks'), t('bm_need_account'))); return; }
    if (!V.bookmarks.length) { put(bmPane, addB, empty('bookmark', t('no_bookmarks_here'), t('no_bookmarks_here_t'))); return; }
    put(bmPane, addB, h('div.bmi-list', V.bookmarks.map((b) => {
      const pic = h('span.bmi-pic');
      pageCanvas(V.doc, Math.min(V.n, b.page), 56).then((c) => pic.replaceChildren(c)).catch(() => {});
      const bmMenu = () => [['pencil', t('rename'), () => renameBookmark(b)], '-', ['trash', t('delete'), () => deleteBookmark(b), { danger: true }]];
      const row = h('div.bmi', h('button.bmi-go', { type: 'button', onclick: () => { goTo(b.page); if (mobile()) toggleSide(false); } }, pic, h('span.bmi-t', h('b', t('page_n', { n: b.page })), b.label ? h('small', b.label) : null)),
        dropBtn('ellipsis-vertical', t('more'), bmMenu, { caret: false, placement: 'bottom-end' }));
      row.soMenu = bmMenu; // the right click: the same menu
      return row;
    })));
  }
  const tabs = h('sav-tabs.vtabs', { appearance: 'segmented', active: 'thumbs' },
    h('sav-tab', { name: 'thumbs', label: t('thumbs') }, thumbsPane),
    h('sav-tab', { name: 'outline', label: t('outline') }, outlinePane),
    h('sav-tab', { name: 'bookmarks', label: t('bookmarks') }, bmPane),
    h('sav-tab', { name: 'notes', label: t('notes_tab') }, notesPane));
  let notesShown = false;
  tabs.addEventListener('sav-tab-show', (e) => { notesShown = e.detail?.name === 'notes'; if (notesShown) NT?.refresh(); });
  const sideHead = h('div.vside-h', h('b', t('side')), iconBtn('x', t('close'), () => toggleSide(false)));
  put(side, sideHead, tabs);
  let sideBuilt = false;
  let sideDone = null, findDone = null, editDone = null; // what the back of the system closes first, on phones and tablets
  function toggleSide(v = side.hidden) {
    side.hidden = !v;
    sideDone?.(); sideDone = v && mobile() ? layer(() => toggleSide(false)) : null;
    sideBtn.on(v);
    viewer.classList.toggle('sideopen', v);
    if (v && !sideBuilt) { sideBuilt = true; buildThumbs(); buildOutline(); buildBookmarks(); }
    if (v) inSide(side.querySelector(`.th[data-n="${V.page}"]`), true);
    if (!mobile()) { setPrefs({ side: v }).catch(() => {}); requestAnimationFrame(() => { if (typeof V.zoom === 'string') { V.scale = scaleFor(V.zoom); layout(); goTo(V.page); } pump(); }); }
  }
  side.addEventListener('click', (e) => { if (e.target === side && mobile()) toggleSide(false); });

  // ------------------------------------------------------------- bookmarks
  const isMarked = (n = V.page) => V.bookmarks.some((b) => b.page === n);
  function paintBookmark() { bmBtn.on(isMarked()); }
  /** The PDF among the favourites (Preferiti) or not, as the star of its card at home. */
  async function setStar(on) {
    if (!V.file) return;
    const r = await api('pdf.update', { id: V.file.id, starred: on });
    V.file.starred = on;
    if (r?.file) Object.assign(V.file, r.file);
    setCounts(r);
    starBtn.on(on);
  }
  /** ⋮ → Move to the trash: the PDF and its file of SavDrive, as from its card at home; then the home. */
  async function toTrash() {
    if (!V.file) return;
    if (V.dirty && !(await confirm(t('leave_q'), t('leave_t'), t('leave_anyway')))) return;
    setCounts(await api('pdf.trash', { ids: [V.file.id], on: true }));
    const did = V.file.driveId || linkedDriveId(V.file.key);
    if (did) driveTrash(did).catch(() => {});
    V.dirty = false;
    toast(t('moved_trash'), 'neutral');
    go('#/');
  }
  async function toggleBookmark() {
    if (!V.file) { if (guest) needAccount(t('bookmarks')); else toast(t('bm_need_account'), 'neutral'); return; }
    const r = isMarked() ? await api('pdf.bm.delete', { file: V.file.id, page: V.page }) : await api('pdf.bm.add', { file: V.file.id, page: V.page });
    toast(t(isMarked() ? 'bm_removed' : 'bm_added', { n: V.page }), 'success');
    V.bookmarks = r.bookmarks;
    setCounts(r);
    paintBookmark();
    if (sideBuilt) buildBookmarks();
  }
  function renameBookmark(b) {
    const i = h('sav-input', { label: t('bm_label'), value: b.label || '', maxlength: 200, autofocus });
    dialog({ title: t('rename'), width: '24rem', body: i, actions: [{ label: t('cancel') }, { label: t('save'), primary: true, run: async () => { const r = await api('pdf.bm.rename', { id: b.id, label: i.value }); V.bookmarks = r.bookmarks; buildBookmarks(); } }] });
  }
  async function deleteBookmark(b) { const r = await api('pdf.bm.delete', { id: b.id }); V.bookmarks = r.bookmarks; setCounts(r); paintBookmark(); buildBookmarks(); }

  // ------------------------------------------------------------- finding words
  const F = { q: '', cs: false, ww: false, hits: [], idx: -1, run: 0 };
  /** The text of a page as one string, with where each piece of the text layer starts in it. */
  async function pageText(n) {
    if (V.text.has(n)) return V.text.get(n);
    const page = await V.doc.getPage(n);
    const tc = await page.getTextContent();
    let str = '';
    const starts = [], items = [];
    for (const it of tc.items) { if (it.str === undefined) continue; starts.push(str.length); items.push(it.str); str += it.str; if (it.hasEOL) str += ' '; }
    const x = { str, starts, items };
    V.text.set(n, x);
    return x;
  }
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  async function runFind() {
    const run = ++F.run, q = F.q;
    clearHits();
    F.hits = []; F.idx = -1;
    if (!q) { fcount.textContent = ''; return; }
    let re;
    try { re = new RegExp((F.ww ? '(?<![\\p{L}\\p{N}_])' : '') + esc(q).replace(/\s+/g, '\\s+') + (F.ww ? '(?![\\p{L}\\p{N}_])' : ''), 'gu' + (F.cs ? '' : 'i')); } catch { return; }
    fcount.textContent = t('finding');
    for (let n = 1; n <= V.n; n++) {
      if (run !== F.run || !V.alive) return;
      const { str } = await pageText(n);
      for (const m of str.matchAll(re)) { if (!m[0].length) continue; F.hits.push({ n, a: m.index, b: m.index + m[0].length }); }
      if (n % 20 === 0) fcount.textContent = t('finding_n', { n: F.hits.length, p: n, total: V.n });
      if (F.idx < 0 && F.hits.length) { F.idx = F.hits.findIndex((x) => x.n >= V.page); if (F.idx < 0) F.idx = 0; showHit(); }
    }
    if (run !== F.run) return;
    for (const n of V.layers.keys()) paintHits(n);
    paintCount();
  }
  const paintCount = () => { fcount.textContent = F.q ? (F.hits.length ? t('n_of', { n: F.idx + 1, total: F.hits.length }) : t('no_matches')) : ''; fcount.classList.toggle('none', !!F.q && !F.hits.length); };
  /** The words found on one page, marked in its text layer (the one chosen in another colour). */
  function paintHits(n) {
    const layer = V.layers.get(n), x = V.text.get(n);
    if (!layer) return;
    const divs = layer.textDivs, strs = layer.textContentItemsStr;
    V.pages[n].querySelectorAll('.textLayer .hl').forEach((m) => { const sp = m.parentNode; if (sp && sp.dataset.i) sp.textContent = strs[+sp.dataset.i]; });
    if (!x || !F.q) return;
    const per = new Map();
    F.hits.forEach((hit, k) => {
      if (hit.n !== n) return;
      for (let i = 0; i < x.starts.length; i++) {
        const s = x.starts[i], e = s + x.items[i].length;
        if (e <= hit.a || s >= hit.b) continue;
        if (!per.has(i)) per.set(i, []);
        per.get(i).push([Math.max(0, hit.a - s), Math.min(x.items[i].length, hit.b - s), k === F.idx]);
      }
    });
    for (const [i, ranges] of per) {
      const div = divs[i];
      if (!div) continue;
      const str = strs[i];
      div.dataset.i = i;
      div.textContent = '';
      let at = 0;
      for (const [a, b, sel] of ranges.sort((p, q) => p[0] - q[0])) {
        if (a > at) div.append(str.slice(at, a));
        div.append(h('span.hl' + (sel ? '.sel' : ''), str.slice(Math.max(a, at), b)));
        at = Math.max(at, b);
      }
      if (at < str.length) div.append(str.slice(at));
    }
  }
  function clearHits() { for (const n of V.layers.keys()) { const layer = V.layers.get(n); V.pages[n].querySelectorAll('.textLayer .hl').forEach((m) => { const sp = m.parentNode; if (sp?.dataset.i) sp.textContent = layer.textContentItemsStr[+sp.dataset.i]; }); } }
  async function showHit() {
    const hit = F.hits[F.idx];
    if (!hit) return;
    paintCount();
    const old = V.page;
    if (hit.n !== V.page || V.single) goTo(hit.n);
    for (const n of new Set([old, hit.n])) paintHits(n);
    for (let i = 0; i < 40; i++) {
      const el = V.pages[hit.n].querySelector('.hl.sel');
      if (el) { el.scrollIntoView({ block: 'center', inline: 'center' }); return; }
      if (!V.layers.has(hit.n)) await new Promise((r) => setTimeout(r, 80)); else { paintHits(hit.n); await new Promise((r) => setTimeout(r, 40)); }
    }
  }
  function findStep(k) { if (!F.hits.length) return; const prev = F.hits[F.idx]?.n; F.idx = (F.idx + k + F.hits.length) % F.hits.length; if (prev && prev !== F.hits[F.idx].n) paintHits(prev); showHit(); }
  let findTimer = 0;
  fq.addEventListener('input', () => { clearTimeout(findTimer); findTimer = setTimeout(() => { F.q = String(fq.value || '').trim(); runFind(); }, 280); });
  fq.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); if (F.q !== String(fq.value || '').trim()) { F.q = String(fq.value || '').trim(); runFind(); } else findStep(e.shiftKey ? -1 : 1); } if (e.key === 'Escape') closeFind(); });
  fq.addEventListener('sav-clear', () => { F.q = ''; runFind(); });
  const toggleOpt = (b, k) => b.addEventListener('click', () => { F[k] = !F[k]; b.setAttribute('aria-pressed', String(F[k])); b.variant = F[k] ? 'primary' : 'neutral'; b.appearance = F[k] ? 'soft' : 'ghost'; runFind(); });
  toggleOpt(fcase, 'cs'); toggleOpt(fword, 'ww');
  function openFind() { if (find.hidden) findDone = layer(() => closeFind()); find.hidden = false; findBtn.on(true); showBar(true); requestAnimationFrame(() => { fq.focus(); layout(); }); const sel = String(getSelection() || '').trim(); if (sel && sel.length < 80 && !fq.value) { fq.value = sel; F.q = sel; runFind(); } }
  function closeFind() { findDone?.(); findDone = null; find.hidden = true; findBtn.on(false); F.q = ''; fq.value = ''; F.run++; clearHits(); F.hits = []; fcount.textContent = ''; layout(); }

  // ------------------------------------------------------------- dark filter, night light (with their hours)
  let nightOver = {};
  function applyNight() {
    const n = nightNow();
    const dark = nightOver.dark ?? n.dark, wm = nightOver.warm ?? n.warm;
    viewer.classList.toggle('night', dark);
    warm.hidden = !wm;
    warm.style.setProperty('--warm', String(n.level / 100));
  }
  const nightTimer = setInterval(applyNight, 30000);

  // ------------------------------------------------------------- the bar hides while reading
  let hideTimer = 0;
  // on phones only: on a wide screen the bar always stays (it holds the tools, and there is room for the page)
  // only phones and tablets (a finger: pointer coarse): with a mouse the bar always stays, also in a narrow window
  const autoHide = () => mobile() && matchMedia('(pointer: coarse)').matches && prefs().autoHide !== false;
  function showBar(stay) {
    viewer.classList.remove('barhidden');
    clearTimeout(hideTimer);
    if (!stay && !installed) hideBarSoon(); // installed it holds the way back: it goes when the pages are read, not by itself
  }
  function hideBarSoon() {
    clearTimeout(hideTimer);
    if (!autoHide()) return;
    hideTimer = setTimeout(() => {
      if (!find.hidden || V.editing || !side.hidden && mobile() || document.querySelector('sav-dropdown[open], sav-popover[open], sav-dialog[open]') || top.matches(':hover, :focus-within')) return;
      viewer.classList.add('barhidden');
    }, installed ? 900 : 2600);
  }
  function readingScroll() { if (installed && !tapAt) return; if (autoHide() && !viewer.classList.contains('barhidden')) hideBarSoon(); }
  viewer.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || !viewer.classList.contains('barhidden')) return;
    const r = viewer.getBoundingClientRect();
    if (viewer.dataset.bar === 'bottom' ? e.clientY > r.bottom - 90 : e.clientY < r.top + 90) showBar();
  });
  // a tap on the pages (not a selection, not a link) shows or hides the bar
  let tapAt = null;
  scroller.addEventListener('pointerdown', (e) => { tapAt = { x: e.clientX, y: e.clientY, t: Date.now() }; });
  scroller.addEventListener('click', (e) => {
    if (!tapAt || V.tool || Math.hypot(e.clientX - tapAt.x, e.clientY - tapAt.y) > 8 || Date.now() - tapAt.t > 400 || String(getSelection() || '') || e.target.closest('a, .annotationLayer section')) return;
    if (!autoHide()) return;
    if (viewer.classList.contains('barhidden')) showBar(); else if (e.pointerType !== 'mouse') { clearTimeout(hideTimer); viewer.classList.add('barhidden'); }
  });

  // ------------------------------------------------------------- full screen
  const canFull = !!(!installed && document.fullscreenEnabled && viewer.requestFullscreen);
  const toggleFull = () => { if (!canFull) return; if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); else viewer.requestFullscreen().catch(() => {}); };
  const onFull = () => { requestAnimationFrame(() => { if (typeof V.zoom === 'string') { V.scale = scaleFor(V.zoom); layout(); goTo(V.page); } }); };
  document.addEventListener('fullscreenchange', onFull);

  // ------------------------------------------------------------- the file: share, print, download, its text
  const fileName = () => pdfName(V.name);
  /** The PDF as it is to be saved: with the objects of the edit mode written in, and with what the fields of its form hold. */
  async function plainBytes() {
    if (V.ed?.exportBytes) return V.ed.exportBytes();
    return filledBytes(V);
  }
  /** The same as the file that leaves the app: protected again, when the PDF is. */
  const outBytes = async () => seal(await plainBytes());
  /** A new name: for the account, the file of SavDrive and the bar (the download takes it too). */
  async function renameTo(v) {
    const base = String(v || '').trim().replace(/\.pdf$/i, '');
    if (!base || !V.file) { nameIn.value = V.name.replace(/\.pdf$/i, ''); return; }
    const n = pdfName(base);
    if (n === V.name) return;
    try {
      const r = await api('pdf.update', { id: V.file.id, name: n });
      V.name = n; V.file.name = n; nameIn.title = n; if (S.open && String(S.open.id) === String(V.id)) S.open.name = n;
      document.title = n + ' – SavPdfs';
      if (r.file) Object.assign(V.file, r.file);
      if (V.file.driveId) driveRename(V.file.driveId, n).catch(() => toast(t('drive_not_synced'), 'neutral'));
    } catch (e) { nameIn.value = V.name.replace(/\.pdf$/i, ''); fail(e); }
  }
  /** Downloaded (the fields filled stay fillable): the version kept from now on. */
  async function saveOut() {
    try {
      const p = await plainBytes(), b = await seal(p);
      download(new Blob([b], { type: 'application/pdf' }), fileName());
      if (p !== V.bytes || V.dirty) { await ctx.saved(b); formSaved(); }
    } catch (e) { fail(e); }
  }
  /** Downloaded with the fields turned into part of the pages (no longer fillable). */
  async function downloadFlat() {
    try { download(new Blob([await seal(await flatBytes(await plainBytes()))], { type: 'application/pdf' }), fileName()); } catch (e) { fail(e); }
  }
  function formSaveItems() {
    const drive = window.SavOffice?.driveItem?.(prefs().autoDrive === false);
    return [['download', t('save_download'), () => saveOut()], ['stamp', t('save_flat'), () => downloadFlat()], drive ? ['cloud-upload', drive.label, async () => { if ((await drive.run()) !== true) return; /* a guest: the window of the account */ await ctx.saved(await outBytes()); formSaved(); }] : null];
  }
  /** What the fields hold is saved: the button goes away until they change again. */
  function formSaved() {
    formSave.querySelector('sav-button').hidden = true;
    ctx.setDirty(false);
    try { V.doc.annotationStorage.resetModified(); } catch { /* old pdf.js */ }
  }
  /** The fields of the document: typing in them marks it changed and shows Save; an XFA form is said not to be fillable. */
  async function watchForm() {
    V.fieldObjs = undefined;
    const st = V.doc.annotationStorage;
    st.onSetModified = () => { if (V.editing) return; ctx.setDirty(true); formSave.querySelector('sav-button').hidden = false; };
    st.onResetModified = () => {};
    V.formInfo = await formInfo(V.doc);
    if (V.formInfo.xfaOnly && !V.xfaSaid) { V.xfaSaid = true; toast(t('xfa_only'), 'neutral', { duration: 10000 }); }
  }
  /** .savpdf: the PDF with its bookmarks and the page of now, to open again in SavPdfs anywhere */
  async function saveSavpdf() {
    try { download(await toSavpdf(await outBytes(), { name: V.name, page: V.page, bookmarks: V.bookmarks }), savpdfName(V.name)); } catch (e) { fail(e); }
  }
  async function share() {
    let bytes;
    try { bytes = await outBytes(); } catch (e) { fail(e); return; }
    const f = new File([bytes], fileName(), { type: 'application/pdf' });
    if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f], title: V.name }); } catch (e) { if (e?.name !== 'AbortError') fail(e); } return; }
    download(new Blob([bytes], { type: 'application/pdf' }), fileName());
    toast(t('share_dl'), 'neutral');
  }
  // «Send in SavChats»: the PDF as it is now, in a chat chosen there (SavChats opens at once, the file follows)
  const sendChats = () => window.SavOffice.chatsMake(async () => ({ blob: new Blob([await outBytes()], { type: 'application/pdf' }), name: fileName() })).catch(fail);
  async function printDoc() {
    if (V.n > 300 && !(await confirm(t('print_big_q'), t('print_big_t', { n: V.n }), t('print'), false))) return;
    const out = h('div.vprint');
    document.body.append(out);
    const note = toast(t('print_prep', { n: 0, total: V.n }), 'neutral', { duration: 600000 });
    const urls = [];
    try {
      for (let n = 1; n <= V.n; n++) {
        const c = await pageCanvas(V.doc, n, 800, 1.6);
        const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9));
        const u = URL.createObjectURL(b);
        urls.push(u);
        const im = h('img', { src: u, alt: '' });
        out.append(im);
        if (n % 5 === 0 && note) note.textContent = t('print_prep', { n, total: V.n });
      }
      await Promise.all([...out.querySelectorAll('img')].map((i) => i.decode().catch(() => {})));
    } finally { unToast(note); }
    const clean = () => { out.remove(); urls.forEach((u) => URL.revokeObjectURL(u)); };
    addEventListener('afterprint', () => setTimeout(clean, 500), { once: true });
    print();
    setTimeout(() => { if (out.isConnected && !matchMedia('print').matches) clean(); }, 120000);
  }
  async function pageTextDialog(n = V.page) {
    const page = await V.doc.getPage(n);
    const tc = await page.getTextContent();
    const text = tc.items.map((x) => (x.str || '') + (x.hasEOL ? '\n' : '')).join('').replace(/[ \t]+\n/g, '\n').trim();
    const ta = h('sav-textarea', { value: text, readonly: true, rows: 14, 'aria-label': t('page_text') });
    dialog({ title: t('page_text_n', { n }), width: '40rem', body: text ? ta : h('p.muted', t('page_no_text')), actions: [{ label: t('close') }, text ? { label: t('copy_all'), primary: true, icon: 'copy', run: () => { copyText(text); } } : null].filter(Boolean) });
  }
  function goDialog() {
    const i = h('sav-number-input', { label: t('page_of_n', { total: V.n }), value: V.page, min: 1, max: V.n, step: 1, size: 'sm', autofocus });
    dialog({ title: t('go_page'), width: '22rem', body: h('div.form', i, h('div.prow', btn(t('first_page'), { icon: 'chevron-first', size: 'sm', onclick: () => { goTo(1); i.closest('sav-dialog')?.hide(); } }), btn(t('last_page'), { icon: 'chevron-last', size: 'sm', onclick: () => { goTo(V.n); i.closest('sav-dialog')?.hide(); } }))),
      actions: [{ label: t('cancel') }, { label: t('go'), primary: true, run: () => { const v = parseInt(i.value, 10); if (!v) return false; goTo(v); } }] });
  }
  function info() {
    Promise.all([V.doc.getMetadata(), seal(V.bytes)]).then(([{ info: m }, out]) => {
      const L = V.lock, no = L ? Object.entries(lockMay(L)).filter(([, ok]) => !ok).map(([k]) => t('may_' + k)) : [];
      const prot = L ? [lockName(L), t(L.pw ? 'lock_pw' : 'lock_free'), no.length ? t('lock_limits', { what: no.join(', ').toLowerCase() }) : null].filter(Boolean).join(' · ') : locked ? t('yes') : null;
      const row = (k, v) => (v ? h('div.orow', h('div.orow-t', h('b', k)), h('div.orow-c', h('span', String(v)))) : null);
      const date = (s) => { const x = /^D:(\d{4})(\d{2})?(\d{2})?(\d{2})?(\d{2})?/.exec(s || ''); return x ? new Date(+x[1], (+x[2] || 1) - 1, +x[3] || 1, +x[4] || 0, +x[5] || 0).toLocaleString() : ''; };
      dialog({ title: t('properties'), width: '30rem', body: h('sav-card.ocard', { appearance: 'outlined' }, h('div.orows', row(t('file_name'), V.name), row(t('pages'), V.n), row(t('size'), mb(out.length, 2)), row(t('doc_title'), m?.Title), row(t('author'), m?.Author), row(t('subject'), m?.Subject), row(t('creator'), m?.Creator), row(t('producer'), m?.Producer), row(t('created'), date(m?.CreationDate)), row(t('modified'), date(m?.ModDate)), row(t('pdf_version'), m?.PDFFormatVersion), row(t('protected'), prot))), actions: [{ label: t('close') }] });
    }).catch(fail);
  }

  // ------------------------------------------------------------- the ⋮ menu
  function moreItems() {
    const n = nightNow(), dark = nightOver.dark ?? n.dark, wm = nightOver.warm ?? n.warm;
    const dirs = [['ttb', 'arrow-down', 'dir_ttb'], ['btt', 'arrow-up', 'dir_btt'], ['ltr', 'arrow-right', 'dir_ltr'], ['rtl', 'arrow-left', 'dir_rtl']];
    const drive = window.SavOffice?.driveItem?.(prefs().autoDrive === false);
    return [
      // the copy in SavDrive first, as in the other editors of SavOffice (a PDF linked to its file has the cloud button)
      drive ? ['cloud-upload', drive.label, drive.run] : null, drive ? '-' : null,
      phone() && !V.editing ? ['pencil', t('edit'), () => startEdit()] : null,
      ['wrench', t('tl_title') + '…', () => pdfTools(curPdf, fail)], '-',
      ...(phone() && V.file ? [['star', t(V.file.starred ? 'unstar' : 'star_add'), () => starBtn.button.toggle()], '-'] : []),
      { head: t('view') },
      ...dirs.map(([d, ic, l]) => [V.dir === d ? 'check' : ic, t(l), () => setDir(d)]),
      [V.single ? 'check' : 'file', t('single_page'), () => setSingle(!V.single)],
      mobile() ? ['zoom-in', t('zoom') + ' · ' + pct() + '%', () => zoomDialog()] : null,
      mobile() ? ['move-horizontal', t('z_width'), () => zoomTo('width')] : null,
      mobile() ? ['scan', t('z_page'), () => zoomTo('page')] : null,
      [dark ? 'check' : 'moon', t('dark_pages'), () => { nightOver.dark = !dark; applyNight(); }],
      [wm ? 'check' : 'sun-moon', t('night_light'), () => { nightOver.warm = !wm; applyNight(); }],
      canFull ? ['maximize', t('full_screen'), toggleFull, { kbd: 'F' }] : null,
      '-',
      ['chevron-first', t('first_page'), () => goTo(1), { kbd: 'Home' }],
      ['chevron-last', t('last_page'), () => goTo(V.n), { kbd: 'End' }],
      ['list-ordered', t('go_page'), () => goDialog()],
      mobile() && !installed ? ['pencil', t('edit'), () => startEdit()] : null,
      ['file-text', t('page_text'), () => pageTextDialog()],
      '-',
      ['download', t('download'), () => saveOut()],
      ['package', t('save_savpdf'), () => saveSavpdf()],
      ['share-2', t('share'), () => share()],
      window.SavOffice?.chatsMake ? [window.SavOffice.chatsIcon(), window.SavOffice.chatsLabel(), () => sendChats()] : null,
      ['printer', t('print'), () => printDoc(), { kbd: 'Mod+P' }],
      V.formInfo?.has ? ['stamp', t('save_flat'), () => downloadFlat()] : null,
      ['info', t('properties'), () => info()],
      '-',
      !mobile() && canCustomise() ? ['settings-2', customiseLabel(), () => customise()] : null,
      !mobile() && RB?.modeItem ? (() => { const m = RB.modeItem(); return [m.icon, m.label, m.run]; })() : null,
      phone() ? null : ['keyboard', t('shortcuts'), () => showShortcuts()],
      guest ? null : ['settings', t('settings'), () => go('#/settings/viewer')], // a guest: the settings are of an account
      // the trash last, as in SavDocuments (its file of SavDrive goes there too)
      V.file ? '-' : null, V.file ? ['trash', t('to_trash'), () => toTrash(), { danger: true }] : null,
    ];
  }

  // ------------------------------------------------------------- keys
  const typing = (e) => e.composedPath().some((x) => /^(input|textarea|select|sav-input|sav-textarea|sav-number-input|sav-select)$/.test(x.localName || '') || x.isContentEditable);
  function onKey(e) {
    if (!V.alive || document.querySelector('sav-dialog[open]')) return;
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === 'f') { e.preventDefault(); openFind(); return; }
    if (mod && e.key.toLowerCase() === 'p') { e.preventDefault(); printDoc(); return; }
    if (mod && e.key.toLowerCase() === 'd' && !V.editing) { e.preventDefault(); bmBtn.button.toggle(); return; } // as a click: the bookmark fills with its little jump
    if (mod && (e.key === '0')) { e.preventDefault(); zoomTo('width'); return; }
    if (mod && (e.key === '=' || e.key === '+')) { e.preventDefault(); zoomStep(1); return; }
    if (mod && e.key === '-') { e.preventDefault(); zoomStep(-1); return; }
    if (typing(e) || mod || e.altKey) return;
    if (V.editing && V.ed?.key?.(e)) return;
    const k = e.key;
    const rtl = V.dir === 'rtl';
    if (k === 'PageDown' || (k === 'ArrowRight' && !rtl) || (k === 'ArrowLeft' && rtl) || (V.single && (k === 'ArrowDown' || k === ' '))) { e.preventDefault(); step(1); }
    else if (k === 'PageUp' || (k === 'ArrowLeft' && !rtl) || (k === 'ArrowRight' && rtl) || (V.single && k === 'ArrowUp')) { e.preventDefault(); step(-1); }
    else if (k === 'Home') { e.preventDefault(); goTo(1); }
    else if (k === 'End') { e.preventDefault(); goTo(V.n); }
    else if (k === '+' || k === '=') { e.preventDefault(); zoomStep(1); }
    else if (k === '-') { e.preventDefault(); zoomStep(-1); }
    else if (k === 'f' || k === 'F') { e.preventDefault(); toggleFull(); }
    else if (k === 'Escape') { if (!find.hidden) closeFind(); else if (!side.hidden && mobile()) toggleSide(false); else if (!V.editing && !document.fullscreenElement) go('#/'); }
    else return;
    showBar();
  }
  addEventListener('keydown', onKey);
  pageIn.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { const v = parseInt(pageIn.value, 10); if (v) goTo(v); pageIn.blur(); } if (e.key === 'Escape') { pageIn.value = String(V.page); pageIn.blur(); } });
  pageIn.addEventListener('change', () => { const v = parseInt(pageIn.value, 10); if (v && v !== V.page) goTo(v); });
  pageBtn.addEventListener('click', () => goDialog());

  // ------------------------------------------------------------- the window changes size: the fit zooms follow
  const ro = new ResizeObserver(() => { if (!autoHide()) viewer.classList.remove('barhidden'); if (typeof V.zoom === 'string') { const s = scaleFor(V.zoom); if (Math.abs(s - V.scale) > 0.002) { const pg = V.page; V.scale = s; layout(); goTo(pg); } } else layout(); pump(); });

  // ------------------------------------------------------------- a new copy of the document (after a change of the edit mode)
  /** Shows other bytes in place of these (the edit mode, undo, redo): at the same page, as near as there is. */
  async function reload(newBytes, o = {}) { // o.page: the page to show; o.keepScroll: exactly where it was (a note added: the same pages, the same place)
    const keepPage = o.page ?? V.page, at = o.keepScroll ? [scroller.scrollTop, scroller.scrollLeft] : null;
    const { doc } = await openDoc(newBytes, { password: V.password });
    try { await V.doc.destroy(); } catch { /* gone */ }
    V.doc = doc; V.bytes = newBytes; V.n = doc.numPages; V.sizes = []; V.text.clear(); V.layers.clear(); V.links.clear(); V.drawn.clear();
    formSave.querySelector('sav-button').hidden = true;
    V.annots?.clear();
    await watchForm();
    const p1 = await doc.getPage(1); const v1 = p1.getViewport({ scale: 1 }); V.sizes[1] = { w: v1.width, h: v1.height };
    await allSizes();
    buildPages();
    V.scale = scaleFor(V.zoom);
    layout();
    if (at) { scroller.scrollTop = at[0]; scroller.scrollLeft = at[1]; pump(); } else goTo(Math.min(V.n, keepPage));
    if (sideBuilt) { buildThumbs(); buildOutline(); buildBookmarks(); if (notesShown) NT?.refresh(); }
    if (F.q) runFind();
    if (S.open && String(S.open.id) === String(V.id)) Object.assign(S.open, { bytes: newBytes, lock: V.lock });
  }
  /** The size of every page (asked in small groups, so that a long document opens at once). */
  async function allSizes(from = 2) {
    for (let i = from; i <= V.n && V.alive; i++) {
      const pg = await V.doc.getPage(i);
      const v = pg.getViewport({ scale: 1 });
      V.sizes[i] = { w: v.width, h: v.height };
      if (i % 40 === 0) await new Promise((r) => setTimeout(r, 0));
    }
  }

  // the menus, now that everything they show is there
  if (RB?.ribbon) { idleEdit(); rb = RB.ribbon({ before: find, start: 'view', tabs: [{ id: 'file', items: rbFile }, { id: 'edit', items: rbEdit }, { id: 'insert', label: t('edit_tools'), node: edbar }, { id: 'tools', label: t('tl_tab'), items: rbTools }, { id: 'view', items: rbView }, { id: 'more', items: rbMore }] }); }

  // ------------------------------------------------------------- the edit mode
  const ctx = {
    V, viewer, scroller, box, side, tabs, edbar, bar, title, reload, goTo, pageAt, layout, pump, toggleSide, showBar,
    /** The edit mode ended: its bar is empty again (in the menus, Tools offers to start it). */
    editEnd(els) { V.edEnd = els; layoutBar(); },
    afterEdit() { if (V.edEnd) { V.edEnd = null; layoutBar(); } editDone?.(); editDone = null; if (RB?.ribbon) { idleEdit(); rb?.show('view'); } },
    scaleFor, size, fileName, seal, download, customise, outBytes, topSpace,
    /** The pages drawn again (the edit mode draws the fields on them, the viewer as fields to fill). */
    redraw() { V.drawn.clear(); V.links.clear(); V.pages.forEach((d) => d?.querySelector('.annotationLayer')?.remove()); pump(); },
    viewport: async (n, scale = V.scale) => (await V.doc.getPage(n)).getViewport({ scale }),
    setDirty(v) {
      V.dirty = v; viewer.classList.toggle('dirty', v);
      // linked to a file of SavDrive: the change goes there a few seconds later (not while the edit mode is open: Done
      // writes it). Meanwhile the title says «saving…», as in the other apps; «changes not saved» only when it cannot go.
      clearTimeout(V.driveT);
      const auto = v && V.file && prefs().autoDrive !== false && !V.editing && !!window.SavOffice?.saveToDrive;
      note(v ? (auto ? 'saving' : 'unsaved') : null);
      if (!auto) {
        // without the account nothing can keep the changes: said once, with what to do
        if (v && !V.file && !guest && !V.toldLocal) { V.toldLocal = true; /* a guest: the bar of SavOffice.guest says it */ toast(t('changes_local'), 'neutral', { duration: 9000 }); }
        return;
      }
      const run = async () => {
        if (V.editing) return note('unsaved');
        const r = await window.SavOffice.saveToDrive(true).catch(() => false);
        if (r === 'busy') V.driveT = setTimeout(run, 1500); // another save was running: once more in a moment
        // (false: not saved, e.g. the file changed in SavDrive meanwhile and the person chooses later: «not saved»)
        else if (V.dirty) note(r ? 'saving' : 'unsaved'); // saved, but changed again meanwhile: the next save follows
      };
      V.driveT = setTimeout(run, 4000);
    },
    /** After a save: this version is the one the PDF opens from now on (the cache of this browser, its picture new). */
    async saved(bytes) { // (as they were saved: protected, when the PDF is)
      if (!V.file) return;
      await keep(V.file.key, V.name, new Blob([bytes], { type: 'application/pdf' }), ROOM);
      const thumb = secret() ? '' : await thumbOf(V.doc);
      api('pdf.update', { id: V.file.id, pages: V.n, size: bytes.length, thumb }).then((r) => { if (r.file) V.file = Object.assign(V.file, r.file); }).catch(() => {});
    },
    openPdf: (f) => openFile(f),
  };
  /** Organise, edit, sign (a tool, or a PDF opened for one of them from the home): the edit mode, with the pages or the signature. */
  async function editWith(tool) {
    if (!V.editing) await startEdit();
    if (!V.editing) return;
    if (tool === 'organize') toggleSide(true);
    else if (tool === 'sign') await V.ed?.setTool?.('sign');
  }
  async function startEdit() {
    if (locked) { toast(t('edit_locked'), 'neutral'); return; }
    try {
      // what the fields hold is written into the document first: the edit mode works on the PDF with those values
      NT?.hide();
      if (V.doc.annotationStorage.size) { const b = await filledBytes(V); if (b !== V.bytes) { await reload(b); ctx.setDirty(true); } }
      const m = await import('./edit.js');
      edbar.classList.remove('idle');
      V.ed = await m.startEdit(ctx);
      // the back of the system ends the changes, which stay (as Done); if they cannot be written the edit mode stays
      const edLayer = () => { editDone = layer(() => { editDone = null; V.ed?.stop?.().then(() => { if (V.editing) edLayer(); }).catch(fail); }); };
      edLayer();
      rb?.show('insert');
    } catch (e) { if (e.code === 'no_editing') { dialog({ title: t('edit'), width: '26rem', body: [h('sav-alert', { variant: 'neutral', appearance: 'soft' }, h('sav-icon', { name: 'sparkles', slot: 'icon' }), t('err_no_editing')), h('p.muted', { style: 'margin-top:.8rem' }, t('no_editing_t'))], actions: [{ label: t('ok'), primary: true }] }); return; } fail(e); }
  }
  viewer.takeFiles = (list) => V.ed?.takeFiles?.(list);
  // the right click on the pages: what the ⋮ and the menus have for this PDF, in the usual order (with words chosen, the
  // highlight, comment and note of notes.js and the Copy of SavOffice only); in the edit mode, what edit.js offers
  scroller.soMenu = (e) => {
    if (V.editing) return V.ed?.menu?.(e) || [];
    if (String(getSelection() || '').trim()) return [];
    const at = e ? pageAt(e.clientX, e.clientY) : null;
    return [['search', t('find'), () => openFind(), { kbd: 'Mod+F' }], V.file ? ['bookmark', t(isMarked() ? 'bookmark_remove' : 'bookmark_add'), () => bmBtn.button.toggle(), { kbd: 'Mod+D' }] : null,
      ['file-text', t('page_text'), () => pageTextDialog(at?.n || V.page)], locked ? null : '-', locked ? null : ['pencil', t('edit'), () => startEdit()], '-',
      ['share-2', t('share'), () => share()], window.SavOffice?.chatsMake ? [window.SavOffice.chatsIcon(), window.SavOffice.chatsLabel(), () => sendChats()] : null, ['download', t('download'), () => saveOut()], ['printer', t('print'), () => printDoc(), { kbd: 'Mod+P' }], '-', ['info', t('properties'), () => info()]];
  };
  if (!locked) { NT = setupNotes(ctx); notesPane.append(NT.list); } else put(notesPane, empty('lock', t('notes_locked'), ''));

  // ------------------------------------------------------------- start
  const p1 = await V.doc.getPage(1);
  const v1 = p1.getViewport({ scale: 1 });
  V.sizes[1] = { w: v1.width, h: v1.height };
  buildPages();
  await watchForm();
  applyNight();
  if (prefs().side && !mobile()) toggleSide(true);
  await new Promise((r) => requestAnimationFrame(r));
  V.scale = scaleFor(V.zoom);
  layout();
  const startPage = Math.min(V.n, want || file?.page || 1);
  goTo(startPage);
  ro.observe(scroller);
  // the bars change height (the strip of the edit mode wraps on narrow screens): the pages start below them
  const roTop = new ResizeObserver(() => { if (V.alive) layout(); });
  roTop.observe(top);
  scroller.focus({ preventScroll: true });
  if (!installed) hideBarSoon();
  allSizes().then(() => { if (!V.alive) return; const pg = V.page; layout(); if (pg > 1) goTo(pg); });
  // the full screen of the settings: it needs a press of the person, so only when the document was opened by one just now
  if (p0.defFull && navigator.userActivation?.isActive && canFull) viewer.requestFullscreen().catch(() => {});
  // the picture of the first page and the number of pages, for the recent files
  if (V.file && (!V.file.thumb !== secret() || V.file.pages !== V.n)) setTimeout(async () => { const thumb = secret() ? '' : await thumbOf(V.doc); if (V.alive || thumb) api('pdf.update', { id: V.file.id, thumb, pages: V.n }).catch(() => {}); }, 900);
  // the document can be saved into SavDrive (over the file it came from, or as a copy) from the ⋮ menu and ⌘J
  if (V.file && window.SavOffice?.exporter) {
    if (V.file.driveId) await linkDrive(V.file, await seal(V.bytes));
    // its own file is the .savpdf (the PDF with its bookmarks and the page of now); a .pdf of SavDrive goes back as a PDF,
    // and says so with «.PDF» after its name
    window.SavOffice.exporter({ key: V.file.key, button: false /* it lives in SavDrive and saves itself: «Saved» under the name says so */, formats: PDF_FORMAT,
      make: async (ext) => (ext === 'pdf' ? { blob: new Blob([await outBytes()], { type: 'application/pdf' }), name: fileName() } : { blob: await toSavpdf(await outBytes(), { name: V.name, page: V.page, bookmarks: V.bookmarks }), name: savpdfName(V.name) }),
      // the revision of SavDrive the bytes of this browser come from: a save over a file changed meanwhile is refused and
      // the window of ../../assets/savoffice/conflict.js asks (keep both, replace, discard)
      rev: () => revOf(V.file.key),
      // «Discard mine»: the PDF opens again from SavDrive as it is now, without asking to keep these changes
      discard: () => { V.dirty = false; clearTimeout(V.driveT); },
      saved: (item) => {
        if (item?.rev) setRev(V.file.key, item.rev);
        // «Keep both»: from now on the PDF is its copy in SavDrive
        if (item?.id && item.id !== V.file.driveId) { V.file.driveId = item.id; if (S.open && String(S.open.id) === String(V.id)) S.open.driveId = item.id; api('pdf.update', { id: V.file.id, driveId: item.id, ...(item.name ? { name: item.name.replace(/\.savpdf$/i, '.pdf') } : {}) }).catch(() => {}); }
        if (V.dirty && !V.editing) { ctx.setDirty(false); outBytes().then((b) => ctx.saved(b)).catch(() => {}); }
      } }); // saved in SavDrive: the copy on this device (the recent file) is this version too
    // a PDF opened from the device (or made here) goes into SavDrive at once, in the folder SavPdfs, and stays linked to
    // it: from then on what changes (pages, text, highlights, notes, fields) goes back there on its own (settings: off)
    // the account learns which file of SavDrive it is, so the home can rename it, trash it, show it in SavDrive and open it
    // on another device
    const tell = (id) => { if (!id || id === V.file.driveId) return; V.file.driveId = id; api('pdf.update', { id: V.file.id, driveId: id }).catch(() => {}); };
    tell(linkedDriveId(V.file.key));
    // a PDF with its name already in SavPdfs: asked first (replace, keep both, not kept); its upload in the panel (upload.js)
    if (!V.file.driveId && prefs().autoDrive !== false) import('./upload.js').then((m) => window.SavOffice.keepInDrive?.(m.keepHooks())).then((it) => tell(it?.id)).catch(() => {});
  }
  commands([t('tl_title'), TOOLS.filter(([id]) => id !== 'images').map(([id, ic, name]) => [ic, t(name), () => runTool(id, curPdf).catch(fail)])], [V.name, [['search', t('find'), () => openFind(), 'Mod+F'], ['bookmark', t('bookmark_page'), () => bmBtn.button.toggle(), 'Mod+D'], V.file ? ['star', t('star'), () => starBtn.button.toggle()] : null, ['pencil', t('edit'), () => startEdit()], ['download', t('download'), () => saveOut()], ['share-2', t('share'), () => share()], ['printer', t('print'), () => printDoc(), 'Mod+P'], ['file-text', t('page_text'), () => pageTextDialog()], ['list-ordered', t('go_page'), () => goDialog()], ['moon', t('dark_pages'), () => { nightOver.dark = !(nightOver.dark ?? nightNow().dark); applyNight(); }], ['sun-moon', t('night_light'), () => { nightOver.warm = !(nightOver.warm ?? nightNow().warm); applyNight(); }], canFull ? ['maximize', t('full_screen'), toggleFull, 'F'] : null, ['info', t('properties'), () => info()]]]);
  const beforeUnload = (e) => { if (V.dirty) { e.preventDefault(); e.returnValue = ''; } };
  addEventListener('beforeunload', beforeUnload);
  // a guest: the bar that invites to an account; signing in from it brings this PDF along, as it is now (SavOffice.guest).
  // It is kept for the account before going to sign in: leaving the viewer then asks nothing.
  const toAccount = (to) => () => { V.dirty = false; go(to); };
  if (guest) window.SavOffice?.guest?.start?.({ app: 'SavPdfs', exportNow: async () => ({ blob: new Blob([await outBytes()], { type: 'application/pdf' }), name: fileName() }), signIn: toAccount('#/signin'), signUp: toAccount('#/signup'), dirty: () => V.dirty });

  // ------------------------------------------------------------- leaving
  // a PDF opened from the home for «Organise», «Edit» or «Sign» (tools.js)
  { let want = null; try { want = sessionStorage.getItem('savpdfs-tool'); sessionStorage.removeItem('savpdfs-tool'); } catch { /* private mode */ } if (want) setTimeout(() => editWith(want).catch(fail), 300); }
  return async () => {
    if (V.dirty && !(await confirm(t('leave_q'), t('leave_t'), t('leave_anyway')))) return false;
    V.alive = false;
    for (const done of [sideDone, findDone, editDone]) done?.();
    if (guest) window.SavOffice?.guest?.stop?.();
    clearTimeout(saveTimer); clearTimeout(hideTimer); clearInterval(nightTimer);
    if (V.file && !V.editing) api('pdf.update', { id: V.file.id, page: V.page }).catch(() => {});
    removeEventListener('keydown', onKey);
    removeEventListener('beforeunload', beforeUnload);
    document.removeEventListener('fullscreenchange', onFull);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    ro.disconnect();
    roTop.disconnect();
    thumbsIO?.disconnect();
    V.ed?.stop?.({ quit: true });
    NT?.destroy();
    window.SavOffice?.exporter?.(null);
    for (const [, st] of V.drawn) st.task?.cancel?.();
    try { await V.doc.destroy(); } catch { /* gone */ }
    return true;
  };
}

/**
 * A file of SavDrive among the recent files: it is linked to it in this browser (as SavOffice does when SavDrive opens a
 * file in an app: localStorage savoffice-drive-links), so «Save in SavDrive» writes over it instead of making a copy.
 */
async function linkDrive(f, bytes) {
  try {
    const app = 'savpdfs', key = app + ':' + f.key, all = JSON.parse(localStorage.getItem('savoffice-drive-links') || '{}') || {};
    if (all[key]?.id === f.driveId) return;
    const d = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    // the name of its file in SavDrive, which may be a .savpdf (the name in SavPdfs is the one of the PDF)
    let name = f.name;
    try { const i = await fetch(new URL('../../savdrive/api/?r=node.info&id=' + encodeURIComponent(f.driveId), import.meta.url), { credentials: 'same-origin', cache: 'no-store' }).then((r) => r.json()); if (i?.info?.name) name = i.info.name; } catch { /* the name in SavPdfs */ }
    all[key] = { id: f.driveId, name, href: location.pathname + location.search + '#/v/' + f.id, h: [...d].map((x) => x.toString(16).padStart(2, '0')).join('') };
    localStorage.setItem('savoffice-drive-links', JSON.stringify(all));
  } catch { /* private mode */ }
}

