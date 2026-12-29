/**
 * The edit mode of the viewer, written with pdf-lib (engine.js; vendor/pdf-lib.min.js). It works on the same screen: a bar
 * of tools under the bar of the viewer, as the other editors of SavOffice (customised with the window of SavOffice.bars:
 * bars.js), and the pages on the side become the pages of the document to choose, move (drag them), rotate, duplicate,
 * delete, extract.
 *
 * What is put on a page (text, pictures, signatures, drawings, highlights, rectangles, a line of text written again) is an
 * object over the page until the PDF is saved or the edit mode is left: it can be chosen again, moved (drag it), resized
 * (its corners), restyled from the strip under the bar, deleted; a text is typed right on the page (a box where it was
 * pressed: Enter for a new line, Esc or a press outside to finish) and a double click types in it again. The objects are
 * written into the PDF by pdf-lib only when it is saved (into a copy: they stay objects while the edit mode is open) and
 * when the edit mode is left (then they become part of the page, as on paper). «Read and select»: a double click on a
 * text of the PDF goes to «Edit text» on that line.
 *
 * «Edit text» does not rewrite the words of the PDF (its fonts often hold only the letters it uses): it covers them with a
 * box of the colour of the page and writes the new words at the same place, at the same size — the interface says so.
 *
 * Every change of the pages (and of the fields of a form: forms.js) is one step: the document is written again by pdf-lib
 * and shown again by pdf.js, at the same page. Undo and redo go back and forth among the steps, the objects included (each
 * step keeps the bytes of the document and the list of the objects; the last UNDO_MAX, within UNDO_BYTES). The objects
 * follow their page (by its reference in the PDF) when the pages are moved; rotating a page writes its objects into it.
 */
import { btn, colorPop, confirm, dialog, drop, errText, fail, h, iconBtn, mobile, phone, put, select, toast, unToast } from './ui.js';
import { t } from './i18n.js';
import { S } from './store.js';
import { pageCanvas, pdfLib } from './engine.js';
import { isPdf, pdfName, pickFiles, unlocked } from './files.js';
import { mediaDialog } from '../../assets/savoffice/media.js';
import { covers, fontDialog, fontFaces, loadFont } from '../../assets/savoffice/fonts.js';
import { EDIT_DEF, EDIT_ITEMS, barEl, barList } from './bars.js';
import { FIELD_KINDS, fieldTools, flatBytes } from './forms.js';

const UNDO_MAX = 40, UNDO_BYTES = 400 * 1024 * 1024;
const FONTS = [['Helvetica', 'Helvetica'], ['HelveticaBold', 'Helvetica Bold'], ['TimesRoman', 'Times'], ['TimesRomanBold', 'Times Bold'], ['Courier', 'Courier'], ['CourierBold', 'Courier Bold']];
/** The fonts of the page as the browser draws them: the same widths as the standard fonts of a PDF. */
const FAM = { Helvetica: 'Helvetica, Arial, "Liberation Sans", Arimo, sans-serif', TimesRoman: '"Times New Roman", Times, "Liberation Serif", Tinos, serif', Courier: '"Courier New", Courier, "Liberation Mono", Cousine, monospace' };
/**
 * Typefaces chosen in the window shared by the apps of SavOffice (../../assets/savoffice/fonts.js: Bunny Fonts or a file
 * of the device): 'x:<name>' (and 'x:<name>|b' for its bold) next to the standard fonts, written into the PDF by
 * fontkit (vendor/fontkit.umd.min.js). The ones of Bunny Fonts are remembered on this device (prefs.fonts).
 */
const CUSTOM = new Map();
const isX = (f) => String(f).startsWith('x:');
const xName = (f) => String(f).slice(2).replace(/\|b$/, '');
const KIND_FAM = { serif: 'serif', monospace: 'monospace', handwriting: 'cursive', display: 'sans-serif', 'sans-serif': 'sans-serif' };
const famOf = (f) => (isX(f) ? `"${xName(f)}", ${KIND_FAM[CUSTOM.get(xName(f))?.c] || 'sans-serif'}` : FAM[String(f).replace(/Bold$/, '')] || FAM.Helvetica);
const boldOf = (f) => (isX(f) ? String(f).endsWith('|b') : /Bold$/.test(f));
/** The menu of the typefaces: the standard ones, those chosen, then «More typefaces…». */
const fontOpts = (cur) => {
  const x = [...CUSTOM.values()].flatMap((f) => [['x:' + f.n, f.n, `font-family:${famOf('x:' + f.n)}`], ...(f.bold ? [['x:' + f.n + '|b', f.n + ' Bold', `font-family:${famOf('x:' + f.n)};font-weight:700`]] : [])]);
  if (cur && isX(cur) && !x.some((o) => o[0] === cur)) x.push([cur, xName(cur)]);
  return [...FONTS.map(([v, l]) => [v, l, `font-family:${famOf(v)};font-weight:${boldOf(v) ? 700 : 400}`]), ...x, ['__more', t('more_fonts'), 'font-weight:600']];
};
let fk = null;
/** fontkit, loaded the first time a typeface of these is written. */
const fontkit = () => (window.fontkit ? Promise.resolve(window.fontkit) : (fk ||= new Promise((res, rej) => {
  const sc = document.createElement('script');
  sc.src = new URL('../vendor/fontkit.umd.min.js', import.meta.url).href;
  sc.onload = () => (window.fontkit ? res(window.fontkit) : rej(err('no_editing')));
  sc.onerror = () => { fk = null; sc.remove(); rej(err('network')); };
  document.head.append(sc);
})));
const TOOLS = [['', 'mouse-pointer-2', 'tool_none'], ['text', 'type', 'tool_text'], ['image', 'image-plus', 'tool_image'], ['draw', 'pen-tool', 'tool_draw'], ['highlight', 'highlighter', 'tool_highlight'], ['rect', 'square', 'tool_rect'], ['sign', 'signature', 'tool_sign'], ['retext', 'text-cursor-input', 'tool_retext']];
const SIZES = [6, 8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 40, 48, 60, 72, 96];
const LH = 1.25; // the height of a line of text, in sizes of its font

const err = (code) => Object.assign(new Error(code), { code });
const hex = (c) => { const m = /^#?([0-9a-f]{6})$/i.exec(c || ''); const n = m ? parseInt(m[1], 16) : 0; return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const rgbHex = (r, g, b) => '#' + [r, g, b].map((x) => Math.round(x).toString(16).padStart(2, '0')).join('');
const clone = (x) => (typeof structuredClone === 'function' ? structuredClone(x) : JSON.parse(JSON.stringify(x)));
const r2 = (x) => Math.round(x * 100) / 100;

/** Where the baseline of the first line falls in a box of text (in sizes of its font), measured on the fonts of this browser. */
const BASE = new Map();
function baseRatio(font) {
  if (BASE.has(font) && !isX(font)) return BASE.get(font);
  const mark = h('span', { style: 'display:inline-block;width:0;height:0;vertical-align:baseline' });
  const probe = h('div', { style: `position:absolute;left:-9999px;top:0;white-space:pre;font:${boldOf(font) ? 700 : 400} 100px/${LH} ${famOf(font)}` }, 'Hg', mark);
  document.body.append(probe);
  const r = mark.offsetTop / 100 || 0.95;
  probe.remove();
  BASE.set(font, r);
  return r;
}

export async function startEdit(ctx) {
  const { V, viewer, edbar, side, box } = ctx;
  if (V.editing) return V.ed;
  const P = await pdfLib();
  const wait = toast(t('edit_loading'), 'neutral', { duration: 60000 });
  let doc;
  try { doc = await P.PDFDocument.load(V.bytes, { updateMetadata: false }); } catch (e) {
    throw /encrypt/i.test(e?.message || '') ? err('edit_locked') : e;
  } finally { unToast(wait); }

  const st = prefsOf();
  for (const f of Array.isArray(st.fonts) ? st.fonts : []) if (f?.n && f.b) { CUSTOM.set(f.n, f); loadFont(f); }
  if (isX(st.font) && !CUSTOM.has(xName(st.font))) st.font = 'Helvetica';
  const E = { tool: '', undo: [], redo: [], sel: new Set(), busy: false, objs: [], pics: new Map(), picN: 0, objN: 0, selId: null, editing: null, editSnap: null, editDirty: false, refs: [] };
  V.editing = true;
  viewer.classList.add('editing');
  // the pages are drawn again with the fields of a form on them (in the viewer they are drawn as fields to fill)
  ctx.redraw();

  // ------------------------------------------------------------- the pages as shown (pdf.js), and their references (pdf-lib)
  let vpDoc = null;
  const vps = new Map();
  /** The viewport of a page at 100% (points, top left): turns the space of the page as shown into the one of the PDF. */
  async function vp(n) {
    if (vpDoc !== V.doc) { vps.clear(); vpDoc = V.doc; }
    if (!vps.has(n)) vps.set(n, (await V.doc.getPage(n)).getViewport({ scale: 1 }));
    return vps.get(n);
  }
  const refsNow = () => { E.refs = doc.getPages().map((p) => p.ref.toString()); };
  const pageOf = (o) => E.refs.indexOf(o.ref) + 1;
  refsNow();

  // ------------------------------------------------------------- steps: undo and redo, with the objects
  const snap = () => ({ bytes: V.bytes, objs: clone(E.objs) });
  function pushUndo(s) {
    E.undo.push(s);
    E.redo = [];
    const size = () => { const seen = new Set(); let n = 0; for (const x of E.undo) if (!seen.has(x.bytes)) { seen.add(x.bytes); n += x.bytes.length; } return n; };
    while (E.undo.length > UNDO_MAX || (E.undo.length > 1 && size() > UNDO_BYTES)) E.undo.shift();
    paintBar();
  }
  const dirty = () => ctx.setDirty(true);
  /** After the document changed (a step, undo, redo): the objects of pages no longer there are let go, all drawn again. */
  async function afterDoc() {
    refsNow();
    E.objs = E.objs.filter((o) => E.refs.includes(o.ref));
    if (E.selId && !byId(E.selId)) E.selId = null;
    if (formOn()) await FT.scan();
    renderAll();
  }

  // ------------------------------------------------------------- one change of the document: written again, shown again
  async function commit(fn, o = {}) {
    if (E.busy) return;
    finishEdit();
    E.busy = true;
    viewer.classList.add('busy');
    const before = snap();
    try {
      const page = await fn(doc);
      const out = await doc.save({ useObjectStreams: false });
      pushUndo(before);
      await ctx.reload(out, { page: page ?? o.page });
      await afterDoc();
      dirty();
      paintBar();
      paintPanel();
      if (o.done) toast(o.done, 'success');
    } catch (e) {
      // the copy of pdf-lib may be half changed: back to the last one shown
      try { doc = await P.PDFDocument.load(V.bytes, { updateMetadata: false }); refsNow(); } catch { /* it stays */ }
      E.objs = before.objs;
      renderAll();
      writeFail(e, 'edit_failed');
    } finally { E.busy = false; viewer.classList.remove('busy'); }
  }
  function writeFail(e, code) {
    if (/WinAnsi|cannot encode/i.test(e?.message || '')) toast(t('err_font_chars'), 'danger');
    else fail(e?.code ? e : Object.assign(e || new Error(code), { code: e?.code || code }));
  }
  async function undoRedo(back) {
    finishEdit();
    const from = back ? E.undo : E.redo, to = back ? E.redo : E.undo;
    if (!from.length || E.busy) return;
    E.busy = true;
    try {
      const s = from.pop();
      to.push(snap());
      const docChanged = s.bytes !== V.bytes;
      if (docChanged) { doc = await P.PDFDocument.load(s.bytes, { updateMetadata: false }); await ctx.reload(s.bytes); }
      E.objs = s.objs;
      E.selId = null;
      await afterDoc();
      dirty();
      paintBar();
      if (docChanged) paintPanel();
    } catch (e) { fail(e); } finally { E.busy = false; }
  }
  /** The pages chosen on the side (0-based, in order), or the page shown. */
  const chosen = () => (E.sel.size ? [...E.sel].sort((a, b) => a - b) : [V.page]).map((n) => n - 1).filter((i) => i >= 0 && i < doc.getPageCount());

  // ------------------------------------------------------------- pages
  const addBlank = () => commit(async (d) => { const i = V.page - 1, { width, height } = d.getPage(i).getSize(); d.insertPage(i + 1, [width, height]); return i + 2; }, { done: t('page_added') });
  // a page turned: its objects are written into it first (they are placed on the page as it is shown now)
  const rotate = (deg) => commit(async (d) => {
    const list = chosen(), refs = new Set(list.map((i) => E.refs[i])), on = E.objs.filter((o) => refs.has(o.ref));
    if (on.length) { await bake(d, on); E.objs = E.objs.filter((o) => !on.includes(o)); }
    for (const i of list) { const p = d.getPage(i); p.setRotation(P.degrees((((p.getRotation().angle + deg) % 360) + 360) % 360)); }
  });
  const duplicate = () => commit(async (d) => { const list = chosen(); for (const i of [...list].reverse()) { const [c] = await d.copyPages(d, [i]); d.insertPage(i + 1, c); } E.sel.clear(); return list[list.length - 1] + 2; }, { done: t('pages_duplicated') });
  async function remove() {
    const list = chosen();
    if (list.length >= doc.getPageCount()) { toast(t('err_last_page'), 'danger'); return; }
    if (list.length > 1 && !(await confirm(t('delete_pages_q', { n: list.length }), t('delete_pages_t'), t('delete')))) return;
    await commit(async (d) => { for (const i of [...list].reverse()) d.removePage(i); E.sel.clear(); return Math.min(list[0] + 1, d.getPageCount()); }, { done: t('pages_deleted', { n: list.length }) });
  }
  const move = (from, to) => commit(async (d) => { if (from === to) return to + 1; const p = d.getPage(from); d.removePage(from); d.insertPage(to, p); E.sel.clear(); return to + 1; });
  /** The bytes of PDFs chosen on the device or in SavDrive. */
  async function choosePdfs(multiple, titleKey) {
    const where = await whereFrom(t(titleKey));
    if (!where) return [];
    return where === 'drive' ? window.SavOffice.pickDrive({ ext: ['pdf'], multiple, title: t(titleKey) }) : pickFiles('.pdf,application/pdf', multiple);
  }
  async function loadOther(f) {
    try { const { bytes } = await unlocked(new Uint8Array(await f.arrayBuffer()), f.name); return await P.PDFDocument.load(bytes, { updateMetadata: false }); } catch (e) { throw e.code ? e : /encrypt/i.test(e?.message || '') ? err('other_locked') : err('bad_pdf'); }
  }
  async function insertPdfs(files, atEnd) {
    files = (files || []).filter(isPdf);
    if (!files.length) return;
    const others = [];
    for (const f of files) others.push(await loadOther(f));
    await commit(async (d) => {
      let at = atEnd ? d.getPageCount() : V.page;
      const first = at + 1;
      for (const o of others) { const pages = await d.copyPages(o, o.getPageIndices()); for (const p of pages) d.insertPage(at++, p); }
      return first;
    }, { done: t(atEnd ? 'merged' : 'pages_inserted') });
  }
  async function insertImages(files) {
    files = (files || []).filter((f) => /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(f.name));
    if (!files.length) return;
    const { toJpeg } = await import('./mini.js');
    const pics = [];
    for (const f of files) pics.push(await toJpeg(f));
    await commit(async (d) => {
      const { width, height } = d.getPage(V.page - 1).getSize();
      let at = V.page;
      const first = at + 1;
      for (const j of pics) {
        const img = await d.embedJpg(j.jpeg), m = 24;
        const W = (j.w > j.h) === (width > height) ? width : height, H = W === width ? height : width;
        const k = Math.min((W - 2 * m) / j.w, (H - 2 * m) / j.h);
        const pg = d.insertPage(at++, [W, H]);
        pg.drawImage(img, { x: (W - j.w * k) / 2, y: (H - j.h * k) / 2, width: j.w * k, height: j.h * k });
      }
      return first;
    }, { done: t('pages_inserted') });
  }
  async function extract() {
    const list = chosen();
    const out = await P.PDFDocument.create();
    const pages = await out.copyPages(doc, list);
    pages.forEach((p) => out.addPage(p));
    const bytes = await out.save();
    const name = pdfName(V.name.replace(/\.pdf$/i, '') + ' – ' + (list.length === 1 ? t('page_n', { n: list[0] + 1 }) : t('pages_n_short', { n: list.length })));
    const file = new File([bytes], name, { type: 'application/pdf' });
    dialog({ title: t('extracted'), width: '28rem', body: h('div.form', h('p', t('extracted_t', { n: list.length, name })), V.lock ? h('p.muted.small', t('tl_in_clear')) : null), actions: [{ label: t('close') }, { label: t('download'), icon: 'download', run: () => { ctx.download(file, name); } }, { label: t('open_it'), primary: true, icon: 'book-open', run: async () => { await ctx.openPdf(file); } }] });
  }
  async function merge() { await insertPdfs(await choosePdfs(true, 'merge_pdfs'), true); }
  async function insertPdfAsk() { await insertPdfs(await choosePdfs(true, 'insert_pdf'), false); }
  // pictures as new pages: «Insert media», the window shared by the apps of SavOffice
  function insertImagesAsk() { mediaDialog({ open: 'image', multiple: true, errText, image: { onFiles: async (files) => { await insertImages(files); } } }); }

  // ------------------------------------------------------------- the objects over the pages
  const color = (c) => P.rgb(...hex(c));
  const byId = (id) => E.objs.find((o) => o.id === id) || null;
  const elOf = (o) => box.querySelector(`.eo[data-id="${o.id}"]`);
  const newId = () => 'o' + (++E.objN) + '-' + Date.now().toString(36);
  function layerOf(n) {
    const pg = V.pages[n];
    let l = pg.querySelector('.edobjs');
    if (!l) { l = h('div.edobjs'); pg.append(l); }
    return l;
  }
  const handles = () => ['nw', 'ne', 'sw', 'se'].map((k) => h('i.eo-h.' + k, { 'data-h': k }));
  /** The elements of an object: the box that covers the old words (Edit text), then the object. */
  function objEls(o) {
    const on = E.selId === o.id, cls = 'div.eo.eo-' + o.kind + (on ? '.sel' : '') + (o.cover ? '.eo-re' : '');
    const out = [];
    if (o.cover) out.push(h('div.eo-cover', { 'data-id': o.id, style: `--x:${o.cover.x};--y:${o.cover.y};--w:${o.cover.w};--h:${o.cover.h};background:${o.cover.color}` }));
    const box2 = `--x:${o.x};--y:${o.y};--w:${o.w};--h:${o.h}`;
    let el;
    if (o.kind === 'text') el = h(cls, { 'data-id': o.id, style: `--x:${o.x};--y:${o.y};--fs:${o.size};color:${o.color};font-family:${famOf(o.font)};font-weight:${boldOf(o.font) ? 700 : 400}` }, h('div.eo-t', o.text || ''));
    else if (o.kind === 'image' || o.kind === 'sign') el = h(cls, { 'data-id': o.id, style: box2 }, h('img', { src: E.pics.get(o.pic)?.url || '', alt: '', draggable: 'false' }));
    else if (o.kind === 'rect') el = h(cls, { 'data-id': o.id, style: `${box2};--bw:${o.width};border-color:${o.color}` });
    else if (o.kind === 'highlight') el = h(cls, { 'data-id': o.id, style: `${box2};background:${o.color}` });
    else if (o.kind === 'draw') {
      const pts = o.pts.map(([x, y]) => r2(x * o.w) + ',' + r2(y * o.h)).join(' ');
      el = h(cls, { 'data-id': o.id, style: box2, html: `<svg viewBox="0 0 ${o.w} ${o.h}" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg"><polyline points="${pts}" fill="none" stroke="${o.color}" stroke-width="${o.width}" stroke-linecap="round" stroke-linejoin="round"/></svg>` });
    }
    if (on) el.append(...handles());
    out.push(el);
    return out;
  }
  function renderAll() {
    box.querySelectorAll('.edobjs').forEach((x) => x.remove());
    for (let n = 1; n < V.pages.length; n++) {
      const list = E.objs.filter((o) => pageOf(o) === n);
      if (!list.length || !V.pages[n]) continue;
      const l = layerOf(n);
      for (const o of list) l.append(...objEls(o));
    }
    FT.render();
  }
  function renderObj(o) {
    box.querySelectorAll(`.edobjs [data-id="${o.id}"]`).forEach((x) => x.remove());
    const n = pageOf(o);
    if (n && byId(o.id)) layerOf(n).append(...objEls(o));
  }
  function pickObj(id) {
    if (E.selId === id) return;
    E.selId = id;
    box.querySelectorAll('.edobjs .eo').forEach((el) => {
      const on = el.dataset.id === id;
      el.classList.toggle('sel', on);
      el.querySelectorAll(':scope > .eo-h').forEach((x) => x.remove());
      if (on) el.append(...handles());
    });
    paintStyle();
  }
  function addObj(o, s = snap()) {
    o.id ||= newId();
    E.objs.push(o);
    if (!o.fresh) pushUndo(s);
    renderObj(o);
    pickObj(o.id);
    if (!o.fresh) dirty();
    return o;
  }
  function delObj(id) {
    const o = byId(id);
    if (!o) return;
    if (E.editing === id) { E.editing = null; E.editSnap = null; }
    pushUndo(snap());
    E.objs = E.objs.filter((x) => x !== o);
    renderObj(o);
    if (E.selId === id) { E.selId = null; paintStyle(); }
    dirty();
  }
  /** A change of style of an object (from the strip under the bar): one step, or part of the typing in progress. */
  let lastNudge = 0;
  function setObj(o, patch, coalesce) {
    if (E.editing === o.id) { E.editDirty = true; Object.assign(o, patch); const el = elOf(o); if (el) { el.style.setProperty('--fs', o.size); el.style.color = o.color; el.style.fontFamily = famOf(o.font); el.style.fontWeight = boldOf(o.font) ? 700 : 400; } }
    else {
      if (!coalesce || Date.now() - lastNudge > 900) pushUndo(snap());
      if (coalesce) lastNudge = Date.now();
      Object.assign(o, patch);
      renderObj(o);
    }
    dirty();
  }

  // ------------------------------------------------------------- typing on the page
  function editText(o, all) {
    if (o.kind !== 'text') return;
    if (E.editing === o.id) return;
    if (E.editing) finishEdit();
    pickObj(o.id);
    const el = elOf(o), te = el?.querySelector('.eo-t');
    if (!te) return;
    E.editing = o.id;
    E.editSnap ||= snap();
    E.editDirty = false;
    try { te.contentEditable = 'plaintext-only'; } catch { /* old browsers */ }
    if (te.contentEditable !== 'plaintext-only') te.contentEditable = 'true';
    te.spellcheck = false;
    te.setAttribute('role', 'textbox');
    te.setAttribute('aria-multiline', 'true');
    te.setAttribute('aria-label', t('tool_text'));
    el.classList.add('editing');
    te.focus({ preventScroll: true });
    const r = document.createRange();
    r.selectNodeContents(te);
    if (!all) r.collapse(false);
    const s = getSelection();
    s.removeAllRanges();
    s.addRange(r);
    te.onkeydown = (ev) => { if (ev.key === 'Escape') { ev.preventDefault(); finishEdit(); } ev.stopPropagation(); };
    te.onpaste = (ev) => { if (te.contentEditable === 'plaintext-only') return; ev.preventDefault(); document.execCommand('insertText', false, ev.clipboardData?.getData('text/plain') || ''); };
    paintStyle();
  }
  function finishEdit() {
    const id = E.editing;
    if (!id) return;
    E.editing = null;
    const o = byId(id), s0 = E.editSnap, styled = E.editDirty;
    E.editSnap = null; E.editDirty = false;
    if (!o) return;
    const el = elOf(o), te = el?.querySelector('.eo-t');
    const txt = te ? te.innerText.replace(/\r/g, '').replace(/​/g, '').replace(/\n+$/, '') : o.text;
    if (te) { te.contentEditable = 'false'; te.onkeydown = te.onpaste = null; }
    el?.classList.remove('editing');
    getSelection()?.removeAllRanges();
    const fresh = o.fresh;
    delete o.fresh;
    // nothing written (a new box left empty, or a line of the PDF opened and left as it was): no object, no step
    if ((!txt.trim() && !o.cover) || (fresh && o.cover && txt === o.orig && !styled)) {
      E.objs = E.objs.filter((x) => x !== o);
      if (!fresh && s0) { pushUndo(s0); dirty(); }
      renderObj(o);
      if (E.selId === id) E.selId = null;
      paintStyle();
      return;
    }
    if (fresh || styled || txt !== o.text) { if (s0) pushUndo(s0); o.text = txt; dirty(); checkChars(o); }
    renderObj(o);
    paintStyle();
  }
  /** The fonts of a PDF write Latin letters only (WinAnsi): said at once, not when saving. */
  let probeDoc = null;
  async function checkChars(o) {
    if (isX(o.font)) return; // a typeface of these writes every letter it has
    try {
      probeDoc ||= await P.PDFDocument.create();
      const f = await probeDoc.embedFont(P.StandardFonts[o.font] || P.StandardFonts.Helvetica);
      f.encodeText(o.text.replace(/\n/g, ''));
    } catch { toast(t('err_font_chars'), 'danger'); }
  }

  // ------------------------------------------------------------- writing the objects with pdf-lib
  async function pdfRect(n, b) {
    const v = await vp(n);
    const [a, c] = v.convertToPdfPoint(b.x, b.y), [e, f] = v.convertToPdfPoint(b.x + b.w, b.y + b.h);
    return { x: Math.min(a, e), y: Math.min(c, f), width: Math.abs(e - a), height: Math.abs(f - c) };
  }
  /** The objects written into the pages of d (a document with the same pages as the one shown). */
  async function bake(d, list) {
    const pages = d.getPages(), refs = pages.map((p) => p.ref.toString());
    const fonts = new Map(), imgs = new Map();
    const font = async (nm) => { if (!fonts.has(nm)) fonts.set(nm, await d.embedFont(P.StandardFonts[nm] || P.StandardFonts.Helvetica)); return fonts.get(nm); };
    /** A line in a typeface of these: pieces each in the file that has its letters (Bunny Fonts: one file per alphabet). */
    const runsOf = async (nm, line) => {
      if (!isX(nm) || !CUSTOM.has(xName(nm))) return [[line, await font(nm)]];
      if (!d.__fk) { d.registerFontkit(await fontkit()); d.__fk = true; }
      const faces = await fontFaces(CUSTOM.get(xName(nm)), boldOf(nm));
      const embed = async (face) => { if (!fonts.has(face)) fonts.set(face, await d.embedFont(await face.bytes(), { subset: true })); return fonts.get(face); };
      const out = [];
      for (const ch of line) {
        const cp = ch.codePointAt(0), face = faces.find((x) => covers(x, cp)) || faces[0];
        if (out.length && out[out.length - 1][1] === face) out[out.length - 1][0] += ch; else out.push([ch, face]);
      }
      return Promise.all(out.map(async ([txt, face]) => [txt, await embed(face)]));
    };
    const at = (o) => refs.indexOf(o.ref);
    // first what covers the old words, then the objects in their order
    for (const o of list) {
      const i = at(o);
      if (i < 0 || !o.cover) continue;
      pages[i].drawRectangle({ ...(await pdfRect(i + 1, o.cover)), color: color(o.cover.color) });
    }
    for (const o of list) {
      const i = at(o);
      if (i < 0) continue;
      const page = pages[i], n = i + 1, v = await vp(n), r = page.getRotation().angle || 0;
      if (o.kind === 'text') {
        const base = baseRatio(o.font), lines = o.text.split('\n');
        for (let k = 0; k < lines.length; k++) {
          if (!lines[k]) continue;
          let dx = 0; // the pieces one after the other, along the line as it is shown
          for (const [txt, f] of await runsOf(o.font, lines[k])) {
            const [X, Y] = v.convertToPdfPoint(o.x + dx, o.y + (base + LH * k) * o.size);
            page.drawText(txt, { x: X, y: Y, size: o.size, font: f, color: color(o.color), rotate: P.degrees(r) });
            dx += f.widthOfTextAtSize(txt, o.size);
          }
        }
      } else if (o.kind === 'image' || o.kind === 'sign') {
        const pic = E.pics.get(o.pic);
        if (!pic) continue;
        if (!imgs.has(o.pic)) imgs.set(o.pic, pic.png ? await d.embedPng(pic.png) : await d.embedJpg(pic.jpeg));
        const [X, Y] = v.convertToPdfPoint(o.x, o.y + o.h);
        page.drawImage(imgs.get(o.pic), { x: X, y: Y, width: o.w, height: o.h, rotate: P.degrees(r) });
      } else if (o.kind === 'rect') {
        const bw = Math.min(o.width, o.w / 2, o.h / 2); // the line inside the box, as on the screen
        page.drawRectangle({ ...(await pdfRect(n, { x: o.x + bw / 2, y: o.y + bw / 2, w: Math.max(0.1, o.w - bw), h: Math.max(0.1, o.h - bw) })), borderColor: color(o.color), borderWidth: bw, borderOpacity: 1 });
      } else if (o.kind === 'highlight') {
        page.drawRectangle({ ...(await pdfRect(n, o)), color: color(o.color), opacity: 0.4, blendMode: P.BlendMode?.Multiply });
      } else if (o.kind === 'draw') {
        const path = o.pts.map(([px, py], k) => { const [X, Y] = v.convertToPdfPoint(o.x + px * o.w, o.y + py * o.h); return (k ? 'L' : 'M') + X.toFixed(2) + ' ' + (-Y).toFixed(2); }).join(' ');
        page.drawSvgPath(path, { x: 0, y: 0, borderColor: color(o.color), borderWidth: o.width, borderOpacity: 1, borderLineCap: P.LineCapStyle?.Round });
      }
    }
  }
  /** The PDF to save: the document with the objects written in (a copy: they stay objects here). */
  async function exportBytes() {
    finishEdit();
    if (!E.objs.length) return V.bytes;
    const d = await P.PDFDocument.load(V.bytes, { updateMetadata: false });
    await bake(d, E.objs);
    return d.save({ useObjectStreams: false });
  }

  // ------------------------------------------------------------- «edit text»: covered, then written again (an object too)
  async function startRetext(n, span) {
    const layer = V.layers.get(n);
    const i = layer?.textDivs?.indexOf(span);
    if (!layer || i == null || i < 0) return;
    if (doc.getPage(n - 1).getRotation().angle) { toast(t('retext_turned'), 'neutral'); return; }
    const page = await V.doc.getPage(n);
    const tc = await page.getTextContent();
    const items = tc.items.filter((x) => x.str !== undefined), it = items[i];
    if (!it || !it.str.trim()) return;
    const [a, b, c, dd, e, f] = it.transform;
    if (Math.abs(b) > 0.01 || Math.abs(c) > 0.01 || a < 0) { toast(t('retext_turned'), 'neutral'); return; }
    const sz = Math.hypot(c, dd) || Math.abs(dd) || 12, w = it.width || sz * it.str.length * 0.5;
    const v = await vp(n);
    const [x1, y1, x2, y2] = v.convertToViewportRectangle([e - sz * 0.05, f - sz * 0.28, e + w + sz * 0.05, f + sz * 0.94]);
    const cover = { x: r2(Math.min(x1, x2)), y: r2(Math.min(y1, y2)), w: r2(Math.abs(x2 - x1)), h: r2(Math.abs(y2 - y1)) };
    const ref = E.refs[n - 1];
    // the same line opened again: its object
    const old = E.objs.find((o) => o.cover && o.ref === ref && Math.abs(o.cover.x - cover.x) < 0.6 && Math.abs(o.cover.y - cover.y) < 0.6);
    if (old) { editText(old, true); return; }
    const family = tc.styles?.[it.fontName]?.fontFamily || 'sans-serif', bold = /bold|black|heavy|semibold/i.test(it.fontName + ' ' + family);
    const guess = (/mono|courier/i.test(family + it.fontName) ? 'Courier' : /serif|times|roman/i.test(family + it.fontName) && !/sans/i.test(family) ? 'TimesRoman' : 'Helvetica') + (bold ? 'Bold' : '');
    const { bg, fg } = sample(n, span);
    const [bx, by] = v.convertToViewportPoint(e, f);
    const size = Math.round(sz * 10) / 10;
    cover.color = bg;
    E.editSnap = snap();
    const o = addObj({ kind: 'text', ref, x: r2(bx), y: r2(by - baseRatio(guess) * size), text: it.str, orig: it.str, font: guess, size, color: fg, cover, fresh: true });
    editText(o, true);
    if (!st.retextSeen) { st.retextSeen = 1; savePrefs(); toast(t('retext_honest'), 'neutral', { duration: 9000 }); }
  }
  /** The colour around a piece of text (the most common one on its border) and the colour of its letters (the farthest from it). */
  function sample(n, span) {
    const out = { bg: '#ffffff', fg: '#1c1c1c' };
    try {
      const cv = V.pages[n].querySelector('canvas.pg-c');
      if (!cv) return out;
      const cr = cv.getBoundingClientRect(), r = span.getBoundingClientRect(), k = cv.width / cr.width;
      const x0 = Math.max(0, Math.floor((r.left - cr.left) * k) - 3), y0 = Math.max(0, Math.floor((r.top - cr.top) * k) - 3);
      const w = Math.min(cv.width - x0, Math.ceil(r.width * k) + 6), hh = Math.min(cv.height - y0, Math.ceil(r.height * k) + 6);
      if (w < 2 || hh < 2) return out;
      const data = cv.getContext('2d').getImageData(x0, y0, w, hh).data;
      const counts = new Map();
      const px = (x, y) => { const o = (y * w + x) * 4; return [data[o], data[o + 1], data[o + 2]]; };
      for (let x = 0; x < w; x++) for (const y of [0, 1, hh - 2, hh - 1]) { const [r1, g, b] = px(x, y), key = (r1 >> 3) + ',' + (g >> 3) + ',' + (b >> 3); counts.set(key, [(counts.get(key)?.[0] || 0) + 1, r1, g, b]); }
      for (let y = 0; y < hh; y++) for (const x of [0, 1, w - 2, w - 1]) { const [r1, g, b] = px(x, y), key = (r1 >> 3) + ',' + (g >> 3) + ',' + (b >> 3); counts.set(key, [(counts.get(key)?.[0] || 0) + 1, r1, g, b]); }
      const best = [...counts.values()].sort((p, q) => q[0] - p[0])[0];
      if (best) out.bg = rgbHex(best[1], best[2], best[3]);
      const [br, bgc, bb] = best ? best.slice(1) : [255, 255, 255];
      let far = -1;
      for (let y = 3; y < hh - 3; y++) for (let x = 3; x < w - 3; x++) { const [r1, g, b] = px(x, y), dist = Math.abs(r1 - br) + Math.abs(g - bgc) + Math.abs(b - bb); if (dist > far) { far = dist; out.fg = rgbHex(r1, g, b); } }
    } catch { /* the defaults */ }
    return out;
  }

  // ------------------------------------------------------------- pictures and signatures: chosen, then placed on the page shown
  async function picOf(f) {
    let p, blob = f;
    if (/png/i.test(f.type) || /\.png$/i.test(f.name || '')) {
      const b = new Uint8Array(await f.arrayBuffer());
      const im = await createImageBitmap(f).catch(() => { throw err('bad_image'); });
      p = { png: b, ratio: im.width / im.height, w: im.width * 0.75 };
      im.close?.();
    } else {
      const { toJpeg } = await import('./mini.js');
      const j = await toJpeg(f);
      p = { jpeg: j.jpeg, ratio: j.w / j.h, w: j.w * 0.75 };
      blob = new Blob([j.jpeg], { type: 'image/jpeg' });
    }
    const id = 'p' + (++E.picN);
    p.url = URL.createObjectURL(blob);
    E.pics.set(id, p);
    return id;
  }
  /** A picture on the page shown, in the middle of what is seen of it, at its size (at most 60% of the page). */
  function placePic(id, kind, natural) {
    const pic = E.pics.get(id), n = Math.min(V.page, E.refs.length), s = V.sizes[n] || V.sizes[1];
    let w = Math.min(natural || pic.w, s.w * 0.6);
    let hh = w / pic.ratio;
    if (hh > s.h * 0.6) { hh = s.h * 0.6; w = hh * pic.ratio; }
    const r = V.pages[n].getBoundingClientRect(), sr = ctx.scroller.getBoundingClientRect();
    const cy = ((Math.max(r.top, sr.top) + Math.min(r.bottom, sr.bottom)) / 2 - r.top) / V.scale;
    const x = (s.w - w) / 2, y = Math.max(0, Math.min(s.h - hh, cy - hh / 2));
    addObj({ kind, ref: E.refs[n - 1], x: r2(x), y: r2(y), w: r2(w), h: r2(hh), pic: id });
  }
  function chooseImage() {
    return new Promise((res) => {
      let done = false;
      const w = mediaDialog({ open: 'image', errText, image: { onFiles: async ([f], from) => { const id = await picOf(f); placePic(id, 'image', from?.width ? from.width * 0.375 : null); done = true; } } });
      w.closed.then(() => res(done));
    });
  }
  function signDialog() {
    return new Promise((res) => {
      let out = null, col = st.sign || '#1d3f8f', drawn = false;
      const cv = h('canvas.signpad', { width: 900, height: 320 });
      const g = cv.getContext('2d');
      const clear = () => { g.clearRect(0, 0, cv.width, cv.height); drawn = false; };
      let last = null;
      const at = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * (cv.width / r.width), (e.clientY - r.top) * (cv.height / r.height)]; };
      cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); last = at(e); drawn = true; g.fillStyle = col; g.beginPath(); g.arc(last[0], last[1], 3, 0, 7); g.fill(); });
      cv.addEventListener('pointermove', (e) => { if (!last) return; const p = at(e); g.strokeStyle = col; g.lineWidth = 6; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(...last); g.lineTo(...p); g.stroke(); last = p; });
      const up = () => { last = null; };
      cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
      let saved = null;
      try { saved = localStorage.getItem('savpdfs-sign'); } catch { /* private mode */ }
      dialog({ title: t('tool_sign'), width: '36rem', body: h('div.form', h('p.muted', t('sign_t')), cv,
        h('div.prow.wrap', btn(t('clear'), { icon: 'eraser', size: 'sm', onclick: clear }), h('div.cf', h('span.flabel', t('colour')), colorPop(t('colour'), col, (v) => { col = v || col; }, { list: ['#1d3f8f', '#1c1c1c', '#0f5f8f', '#b3261e'] })),
          saved ? btn(t('sign_last'), { icon: 'signature', size: 'sm', onclick: (ev, b) => { out = { dataUrl: saved }; b.closest('sav-dialog')?.hide(); } }) : null)),
      actions: [{ label: t('cancel') }, { label: t('sign_use'), primary: true, run: () => {
        if (!drawn) return false;
        // only the part with ink
        const d = g.getImageData(0, 0, cv.width, cv.height).data;
        let x0 = cv.width, y0 = cv.height, x1 = 0, y1 = 0;
        for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3] > 10) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        const c2 = h('canvas', { width: x1 - x0 + 12, height: y1 - y0 + 12 });
        c2.getContext('2d').drawImage(cv, x0 - 6, y0 - 6, c2.width, c2.height, 0, 0, c2.width, c2.height);
        const url = c2.toDataURL('image/png');
        st.sign = col; savePrefs();
        if (S.user) try { localStorage.setItem('savpdfs-sign', url); } catch { /* private mode */ } // a guest's signature is not kept on the device
        out = { dataUrl: url };
      } }], onclose: () => res(out) });
    });
  }
  /** A signature drawn (or the last one) on the page shown; with o, in place of the one of o. */
  async function chooseSign(o) {
    const s = await signDialog();
    if (!s) return false;
    // the bytes of the picture from its data: address (the policy of the page lets fetch() reach this site only)
    const bytes = Uint8Array.from(atob(s.dataUrl.split(',')[1] || ''), (c) => c.charCodeAt(0));
    const id = await picOf(new File([bytes], 'signature.png', { type: 'image/png' }));
    if (o && byId(o.id)) { setObj(o, { pic: id, h: r2(o.w / E.pics.get(id).ratio) }); paintStyle(); } else placePic(id, 'sign', 180);
    return true;
  }

  // ------------------------------------------------------------- the pointer on the pages
  function overlay(n) {
    const pg = V.pages[n];
    let ov = pg.querySelector('.edov');
    if (!ov) {
      const s = V.sizes[n] || V.sizes[1];
      ov = h('div.edov', { html: `<svg viewBox="0 0 ${s.w} ${s.h}" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg"></svg>` });
      pg.append(ov);
    }
    return ov.querySelector('svg');
  }
  const NS = 'http://www.w3.org/2000/svg';
  /** The line of the PDF under the pointer (while words are being selected the end of the text layer covers it: under it). */
  const spanAt = (e) => e.target.closest?.('.textLayer span:not(.markedContent)') || document.elementsFromPoint(e.clientX, e.clientY).find((x) => x.matches?.('.textLayer span:not(.markedContent)')) || null;
  let drag = null, odrag = null, lastPress = null;
  /** The caret where the text was pressed. */
  function placeCaret(e) {
    const r = document.caretRangeFromPoint?.(e.clientX, e.clientY) || (() => { const p = document.caretPositionFromPoint?.(e.clientX, e.clientY); if (!p) return null; const x = document.createRange(); x.setStart(p.offsetNode, p.offset); return x; })();
    if (!r || !r.startContainer.parentElement?.closest('.eo-t')) return;
    r.collapse(true);
    const s = getSelection();
    s.removeAllRanges();
    s.addRange(r);
  }
  /** An object pressed: moved by its body, resized by its corners (a text by its corners changes its size). */
  function grab(e, o, hnd) {
    const el = elOf(o), k = 1 / V.scale, r = el.getBoundingClientRect();
    const s = { cx: e.clientX, cy: e.clientY, o: clone(o), w: r.width * k, h: r.height * k };
    const before = snap();
    odrag = { o, moved: false, move(ev) {
      const dx = (ev.clientX - s.cx) * k, dy = (ev.clientY - s.cy) * k;
      if (!this.moved && Math.hypot(dx, dy) * V.scale < 3) return;
      this.moved = true;
      const a = s.o;
      if (!hnd) { o.x = r2(a.x + dx); o.y = r2(a.y + dy); }
      else if (o.kind === 'text') {
        const nw = hnd.includes('w') ? s.w - dx : s.w + dx, f = Math.max(4 / a.size, Math.min(300 / a.size, nw / s.w));
        o.size = Math.round(a.size * f * 10) / 10;
        if (hnd.includes('w')) o.x = r2(a.x + s.w * (1 - f));
        if (hnd.includes('n')) o.y = r2(a.y + s.h * (1 - f));
      } else {
        let x = a.x, y = a.y, w = a.w, hh = a.h;
        if (hnd.includes('w')) { w = Math.max(4, a.w - dx); x = a.x + a.w - w; } else w = Math.max(4, a.w + dx);
        if (o.kind === 'image' || o.kind === 'sign') { hh = w / (E.pics.get(o.pic)?.ratio || a.w / a.h); if (hnd.includes('n')) y = a.y + a.h - hh; }
        else if (hnd.includes('n')) { hh = Math.max(4, a.h - dy); y = a.y + a.h - hh; } else hh = Math.max(4, a.h + dy);
        Object.assign(o, { x: r2(x), y: r2(y), w: r2(w), h: r2(hh) });
      }
      renderObj(o);
    }, up() { if (this.moved) { pushUndo(before); dirty(); paintStyle(); } } };
    box.setPointerCapture?.(e.pointerId);
  }
  function down(e) {
    if (E.busy || e.button > 0) return;
    if (e.pointerType === 'touch' && !e.isPrimary && E.tool) { cancel(); return; } // a second finger: the pages are moved (viewer.js), nothing is drawn
    if (FT.down(e)) return;
    const oel = e.target.closest?.('.edobjs .eo');
    if (oel) {
      const o = byId(oel.dataset.id);
      if (!o) return;
      const hnd = e.target.closest('.eo-h')?.dataset.h;
      if (E.editing === o.id && !hnd) return; // the caret, in the text being typed
      if (E.editing) finishEdit();
      e.preventDefault();
      // a second press on the same text, soon: typing in it (the pointer is captured, so no dblclick reaches it)
      const now = Date.now(), again = lastPress && lastPress.id === o.id && now - lastPress.at < 450 && Math.hypot(e.clientX - lastPress.x, e.clientY - lastPress.y) < 8;
      lastPress = { id: o.id, at: now, x: e.clientX, y: e.clientY };
      if (again && !hnd && o.kind === 'text') { lastPress = null; editText(o, false); placeCaret(e); return; }
      pickObj(o.id);
      grab(e, o, hnd);
      return;
    }
    if (e.target.closest?.('.edobjs, .edfields')) return;
    const wasEditing = !!E.editing;
    if (wasEditing) finishEdit();
    if (E.selId) pickObj(null);
    if (formOn() && FT.selected()) { FT.clear(); FT.render(); paintStyle(); }
    if (wasEditing && E.tool === 'text') { e.preventDefault(); return; } // a press outside ends the typing
    if (!E.tool || E.tool === 'f:sel') return;
    if (E.tool === 'retext') {
      const span = spanAt(e);
      const at = ctx.pageAt(e.clientX, e.clientY);
      if (span && at) { e.preventDefault(); startRetext(at.n, span).catch(fail); }
      return;
    }
    const at = ctx.pageAt(e.clientX, e.clientY);
    if (!at) return;
    e.preventDefault();
    box.setPointerCapture?.(e.pointerId);
    const ptx = (ev) => { const r = at.el.getBoundingClientRect(); return { x: Math.max(0, Math.min(r.width, ev.clientX - r.left)), y: Math.max(0, Math.min(r.height, ev.clientY - r.top)) }; };
    const p = ptx(e), svg = overlay(at.n), k = 1 / V.scale;
    drag = { n: at.n, a: p, b: p, ptx, svg };
    if (E.tool === 'draw') {
      const s = { pts: [[p.x * k, p.y * k]], color: st.ink, width: st.pen };
      drag.stroke = s;
      drag.el = document.createElementNS(NS, 'polyline');
      drag.el.setAttribute('class', 'stroke');
      Object.entries({ fill: 'none', stroke: s.color, 'stroke-width': s.width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }).forEach(([q, v]) => drag.el.setAttribute(q, v));
      svg.append(drag.el);
    } else if (E.tool !== 'text') {
      drag.el = document.createElementNS(NS, 'rect');
      drag.el.setAttribute('class', 'ghost ' + E.tool.replace(':', '-'));
      svg.append(drag.el);
    }
  }
  function moveP(e) {
    if (FT.move(e)) return;
    if (odrag) { odrag.move(e); return; }
    if (!drag) return;
    const p = drag.ptx(e), k = 1 / V.scale;
    drag.b = p;
    if (drag.stroke) { drag.stroke.pts.push([p.x * k, p.y * k]); drag.el.setAttribute('points', drag.stroke.pts.map((q) => q.join(',')).join(' ')); return; }
    if (!drag.el) return;
    const a = drag.a, x = Math.min(a.x, p.x) * k, y = Math.min(a.y, p.y) * k;
    const w = Math.abs(p.x - a.x) * k, hh = Math.abs(p.y - a.y) * k;
    Object.entries({ x, y, width: w, height: hh }).forEach(([q, v]) => drag.el.setAttribute(q, v));
  }
  async function up() {
    if (FT.dragging()) { await FT.up(); return; }
    if (odrag) { const d0 = odrag; odrag = null; d0.up(); return; }
    const d = drag;
    drag = null;
    if (!d) return;
    const { n, a, b } = d, k = 1 / V.scale, ref = E.refs[n - 1];
    d.el?.remove();
    if (d.stroke) {
      const pts = d.stroke.pts, pad = d.stroke.width / 2 + 0.5;
      const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
      const x = Math.min(...xs) - pad, y = Math.min(...ys) - pad, w = Math.max(...xs) + pad - x, hh = Math.max(...ys) + pad - y;
      addObj({ kind: 'draw', ref, x: r2(x), y: r2(y), w: r2(w), h: r2(hh), color: d.stroke.color, width: d.stroke.width, pts: pts.map(([px, py]) => [Math.round(((px - x) / w) * 1e4) / 1e4, Math.round(((py - y) / hh) * 1e4) / 1e4]) });
      pickObj(null);
      return;
    }
    if (E.tool === 'text') {
      E.editSnap = snap();
      const o = addObj({ kind: 'text', ref, x: r2(b.x * k), y: r2(b.y * k - st.size * 0.62), text: '', font: st.font, size: st.size, color: st.color, fresh: true });
      editText(o);
      return;
    }
    const x = Math.min(a.x, b.x) * k, y = Math.min(a.y, b.y) * k, w = Math.abs(b.x - a.x) * k, hh = Math.abs(b.y - a.y) * k;
    if (E.tool === 'highlight' || E.tool === 'rect') {
      if (w < 2 || hh < 2) return;
      addObj(E.tool === 'highlight' ? { kind: 'highlight', ref, x: r2(x), y: r2(y), w: r2(w), h: r2(hh), color: st.hl } : { kind: 'rect', ref, x: r2(x), y: r2(y), w: r2(w), h: r2(hh), color: st.line, width: st.stroke });
      return;
    }
    if (E.tool.startsWith('f:')) await FT.create(E.tool.slice(2), n, { x: a.x * k, y: a.y * k }, { x: b.x * k, y: b.y * k });
  }
  function dbl(e) {
    if (FT.dbl(e)) return;
    const oel = e.target.closest?.('.edobjs .eo') || document.elementsFromPoint(e.clientX, e.clientY).find((x) => x.matches?.('.edobjs .eo'));
    if (oel) { const o = byId(oel.dataset.id); if (o?.kind === 'text' && E.editing !== o.id) { e.preventDefault(); editText(o, false); placeCaret(e); } return; }
    // «Read and select»: a double click on a line of the PDF goes to «Edit text» on it
    if (!E.tool) {
      const span = spanAt(e), at = ctx.pageAt(e.clientX, e.clientY);
      if (span && at) { e.preventDefault(); getSelection()?.removeAllRanges(); setTool('retext').then(() => startRetext(at.n, span)).catch(fail); }
    }
  }
  const cancel = () => { drag?.el?.remove(); drag = null; odrag = null; };
  box.addEventListener('pointerdown', down);
  box.addEventListener('pointermove', moveP);
  box.addEventListener('pointerup', up);
  box.addEventListener('pointercancel', cancel);
  box.addEventListener('dblclick', dbl);

  // ------------------------------------------------------------- the fields of a form
  const formOn = () => E.tool.startsWith('f:');
  const FT = fieldTools({ P, V, ctx, box, doc: () => doc, commit, vp, on: formOn, tool: () => E.tool, paintStyle: () => paintStyle() });
  FT.F.xfa = !!V.formInfo?.xfaOnly;

  // ------------------------------------------------------------- the bar of the tools (customised: ⋮ → Customise the bars)
  const undoB = iconBtn('undo-2', t('undo'), () => undoRedo(true), { kbd: 'Mod+Z' });
  const redoB = iconBtn('redo-2', t('redo'), () => undoRedo(false), { kbd: 'Mod+Shift+Z' });
  const toolBtns = new Map();
  for (const [k, ic, l] of TOOLS) toolBtns.set(k, iconBtn(ic, t(l), () => setTool(k)));
  const styleBox = h('div.edstyle');
  const pagesMenu = drop(h('sav-button', { icon: 'layers', size: 'sm', appearance: 'ghost', variant: 'neutral', caret: true, label: t('pages') }, h('span.lbl', t('pages'))), () => [
    ['file-plus', t('add_blank'), addBlank], ['file-up', t('insert_pdf'), insertPdfAsk], ['images', t('insert_images'), insertImagesAsk], ['combine', t('merge_pdfs'), merge], '-',
    ['copy-plus', t('duplicate'), duplicate], ['rotate-ccw', t('rotate_left'), () => rotate(-90)], ['rotate-cw', t('rotate_right'), () => rotate(90)], ['file-output', t('extract'), extract], '-',
    ['trash', t('delete_pages'), remove, { danger: true }]], { label: t('pages') });
  const formTrig = h('sav-button', { icon: 'form', size: 'sm', appearance: 'ghost', variant: 'neutral', caret: true, label: t('tool_form') }, h('span.lbl', t('tool_form')));
  const formMenu = drop(formTrig, () => [{ head: t('tool_form') }, [E.tool === 'f:sel' ? 'check' : 'mouse-pointer-2', t('form_select'), () => setTool('f:sel')], '-',
    ...FIELD_KINDS.map(([k, ic, l]) => [E.tool === 'f:' + k ? 'check' : ic, t(l), () => setTool('f:' + k)])], { label: t('tool_form') });
  const hasForm = () => !!V.formInfo?.has || FT.F.list.length > 0;
  const saveMenu = drop(h('sav-button', { icon: 'save', size: 'sm', variant: 'primary', appearance: 'solid', caret: true }, h('span.lbl', t('save'))), () => {
    const d = window.SavOffice?.driveItem?.(false);
    return [['download', t('save_download'), () => saveDownload()], hasForm() ? ['stamp', t('save_flat'), () => saveFlat()] : null, d ? ['cloud-upload', d.label, () => saveDrive(d)] : null];
  }, { placement: 'bottom-end', label: t('save') });
  const doneB = btn(t('done'), { icon: 'check', size: 'sm', onclick: () => stop() });
  const selInfo = h('span.edsel');
  const EB = { undo: undoB, redo: redoB, pages: pagesMenu, rotl: iconBtn('rotate-ccw', t('rotate_left'), () => rotate(-90), { class: 'edwide' }), rotr: iconBtn('rotate-cw', t('rotate_right'), () => rotate(90), { class: 'edwide' }),
    dup: iconBtn('copy-plus', t('duplicate'), duplicate, { class: 'edwide' }), del: iconBtn('trash', t('delete_pages'), remove, { class: 'edwide' }), form: formMenu, save: saveMenu, done: doneB };
  for (const [k] of TOOLS) EB['t_' + (k || 'none')] = toolBtns.get(k);
  const row1 = h('div.edrow');
  function layoutBar() {
    // on an installed phone Save and Done are in the bar above, always in sight
    if (phone()) ctx.editEnd([saveMenu, doneB]);
    const list = barList('tools', EDIT_DEF, EDIT_ITEMS()).filter((k) => !phone() || (k !== 'save' && k !== 'done')), els = list.map((k) => barEl(k, EB)), at = list.indexOf('save');
    if (at >= 0) els.splice(at, 0, selInfo); else els.push(selInfo);
    put(row1, els);
  }
  layoutBar();
  put(edbar, row1, h('div.edrow2', styleBox));
  window.SavOffice?.bars?.attach?.({ tools: row1 }, () => ctx.customise());
  // the classic and the grouped view have their own buttons (SavOffice.bars.choose): laid out again when the view changes
  const relay = () => { if (!row1.isConnected) return removeEventListener('savoffice-bars-mode', relay); layoutBar(); };
  addEventListener('savoffice-bars-mode', relay);
  requestAnimationFrame(() => { if (row1.isConnected && window.SavOffice?.bars?.grouped?.()) layoutBar(); }); // the strip was already on screen: its own buttons once the bar is in it
  edbar.hidden = false;
  function paintBar() {
    undoB.button.disabled = !E.undo.length;
    redoB.button.disabled = !E.redo.length;
    for (const [k, b] of toolBtns) b.on(k === E.tool);
    formTrig.variant = formOn() ? 'primary' : 'neutral';
    formTrig.appearance = formOn() ? 'soft' : 'ghost';
    const sel = E.sel.size;
    selInfo.textContent = sel ? t('n_chosen', { n: sel }) : '';
    paintStyle();
  }
  const tip = (txt) => h('span.edtip', txt);
  const sizeSel = (v, on) => select(null, [...new Set([...SIZES, v])].sort((a, b) => a - b).map((x) => [String(x), x + ' pt']), String(v), (x) => on(+x), { 'aria-label': t('size') });
  /** The menu of the typefaces; «More typefaces…» opens the window shared by the apps of SavOffice. */
  const fontSel = (cur, use) => {
    const s = select(null, fontOpts(cur), cur, async (v) => {
      if (v !== '__more') { st.font = v; savePrefs(); use(v); return; }
      s.value = cur;
      const f = await fontDialog({ included: FONTS.filter(([v2]) => !boldOf(v2)).map(([v2, l]) => ({ n: l, c: v2 === 'TimesRoman' ? 'serif' : v2 === 'Courier' ? 'monospace' : 'sans-serif', css: famOf(v2) })),
        used: [...CUSTOM.values()], current: isX(cur) ? xName(cur) : (FONTS.find((x) => x[0] === cur)?.[1] || ''), label: t('fonts_used'), files: { local: true } });
      if (!f) return;
      const std = FONTS.find(([v2, l]) => l === f.n);
      const key = std ? std[0] : 'x:' + f.n;
      if (!std) { CUSTOM.set(f.n, f); loadFont(f); if (f.b) { st.fonts = [...(st.fonts || []).filter((x) => x.n !== f.n), { n: f.n, c: f.c, b: f.b, bold: !!f.bold }].slice(-12); } }
      st.font = key; savePrefs();
      if (!std) await document.fonts?.load?.(`16px "${f.n}"`).catch(() => {});
      use(key);
      paintStyle();
    }, { 'aria-label': t('font') });
    return s;
  };
  const delB = (o) => btn(t('delete'), { icon: 'trash', size: 'sm', appearance: 'ghost', variant: 'danger', onclick: () => delObj(o.id) });
  /** The strip under the bar: the style of the object chosen, or of what the tool will add. */
  function paintStyle() {
    if (formOn()) { put(styleBox, FT.style()); return; }
    const o = byId(E.selId);
    if (o) {
      if (o.kind === 'text') put(styleBox, fontSel(o.font, (v) => setObj(o, { font: v })), sizeSel(o.size, (v) => { st.size = v; savePrefs(); setObj(o, { size: v }); }),
        colorPop(t('colour'), o.color, (v) => { if (!v) return; st.color = v; savePrefs(); setObj(o, { color: v }); }),
        o.cover ? h('span.edlbl', t('retext_bg'), colorPop(t('retext_bg'), o.cover.color, (v) => { if (v) setObj(o, { cover: { ...o.cover, color: v } }); }, { list: [o.cover.color, '#ffffff', '#fdf8ef', '#f4f4f4'] })) : null,
        delB(o), tip(t(E.editing === o.id ? 'tip_typing' : 'tip_text_sel')));
      else if (o.kind === 'rect') put(styleBox, colorPop(t('colour'), o.color, (v) => { if (v) { st.line = v; savePrefs(); setObj(o, { color: v }); } }), select(null, [1, 2, 3, 5, 8].map((v) => [String(v), v + ' pt']), String(o.width), (v) => { st.stroke = +v; savePrefs(); setObj(o, { width: +v }); }, { 'aria-label': t('thickness') }), delB(o), tip(t('tip_obj')));
      else if (o.kind === 'highlight') put(styleBox, colorPop(t('colour'), o.color, (v) => { if (v) { st.hl = v; savePrefs(); setObj(o, { color: v }); } }, { list: ['#ffd166', '#a6e3a1', '#89c2ff', '#ffa8c5', '#c9b2ff', '#ffb38a'] }), delB(o), tip(t('tip_obj')));
      else if (o.kind === 'draw') put(styleBox, colorPop(t('colour'), o.color, (v) => { if (v) { st.ink = v; savePrefs(); setObj(o, { color: v }); } }), select(null, [1, 2, 3, 5, 8, 12].map((v) => [String(v), v + ' pt']), String(o.width), (v) => { st.pen = +v; savePrefs(); setObj(o, { width: +v }); }, { 'aria-label': t('thickness') }), delB(o), tip(t('tip_obj')));
      else put(styleBox, o.kind === 'sign' ? btn(t('sign_again'), { size: 'sm', icon: 'signature', appearance: 'ghost', onclick: () => chooseSign(o) }) : btn(t('replace_image'), { size: 'sm', icon: 'image-plus', appearance: 'ghost', onclick: () => replaceImage(o) }), delB(o), tip(t('tip_obj')));
      return;
    }
    const k = E.tool;
    if (k === 'text') put(styleBox, fontSel(st.font, () => {}), sizeSel(st.size, (v) => { st.size = v; savePrefs(); }), colorPop(t('colour'), st.color, (v) => { st.color = v || st.color; savePrefs(); }), tip(t('tip_text')));
    else if (k === 'draw') put(styleBox, colorPop(t('colour'), st.ink, (v) => { st.ink = v || st.ink; savePrefs(); }), select(null, [1, 2, 3, 5, 8, 12].map((v) => [String(v), v + ' pt']), String(st.pen), (v) => { st.pen = +v; savePrefs(); }, { 'aria-label': t('thickness') }), tip(t('tip_draw')));
    else if (k === 'highlight') put(styleBox, colorPop(t('colour'), st.hl, (v) => { st.hl = v || st.hl; savePrefs(); }, { list: ['#ffd166', '#a6e3a1', '#89c2ff', '#ffa8c5', '#c9b2ff', '#ffb38a'] }), tip(t('tip_drag')));
    else if (k === 'rect') put(styleBox, colorPop(t('colour'), st.line, (v) => { st.line = v || st.line; savePrefs(); }), select(null, [1, 2, 3, 5, 8].map((v) => [String(v), v + ' pt']), String(st.stroke), (v) => { st.stroke = +v; savePrefs(); }, { 'aria-label': t('thickness') }), tip(t('tip_drag')));
    else if (k === 'retext') put(styleBox, tip(t('tip_retext')));
    else put(styleBox, tip(t(mobile() ? 'tip_none_m' : 'tip_none')));
  }
  function replaceImage(o) {
    mediaDialog({ open: 'image', errText, image: { onFiles: async ([f]) => { const id = await picOf(f); const pic = E.pics.get(id); setObj(o, { pic: id, h: r2(o.w / pic.ratio) }); paintStyle(); } } });
  }
  async function setTool(k) {
    finishEdit();
    if (k.startsWith('f:') && FT.F.xfa) { toast(t('xfa_edit'), 'neutral', { duration: 8000 }); return; }
    const wasForm = formOn();
    if (E.selId) pickObj(null);
    E.tool = k;
    V.tool = k || null;
    viewer.classList.toggle('tooling', !!k && k !== 'retext' && k !== 'f:sel');
    viewer.classList.toggle('retexting', k === 'retext');
    viewer.classList.toggle('formtool', formOn());
    if (formOn()) { if (!wasForm) await FT.scan(); FT.render(); } else if (wasForm) { FT.clear(); FT.render(); }
    paintBar();
    // a picture and a signature are chosen, then put on the page shown, chosen, to move and resize
    if (k === 'image' || k === 'sign') {
      try { await (k === 'image' ? chooseImage() : chooseSign()); } catch (e) { fail(e); }
      E.tool = ''; V.tool = null;
      viewer.classList.remove('tooling');
      paintBar();
    }
  }

  // ------------------------------------------------------------- the pages on the side: choose, drag to move
  const panel = h('div.edpanel');
  const tabsEl = side.querySelector('.vtabs');
  function paintPanel() {
    const n = doc.getPageCount();
    for (const x of [...E.sel]) if (x > n) E.sel.delete(x);
    // with a finger a page is moved by its handle, or the list could not be scrolled
    const touch = matchMedia('(pointer: coarse)').matches;
    const sort = h('sav-sortable.edsort', touch ? { direction: 'grid', columns: mobile() ? '2' : '1', grip: 'end', handle: 'grip' } : { direction: 'vertical' });
    for (let i = 1; i <= n; i++) {
      const pic = h('span.th-pic', { style: `aspect-ratio:${(V.sizes[i] || V.sizes[1]).w} / ${(V.sizes[i] || V.sizes[1]).h}` });
      const cb = h('sav-checkbox', { checked: E.sel.has(i) || null, 'aria-label': t('choose_page', { n: i }), 'data-no-drag': '' });
      cb.addEventListener('click', (e) => e.stopPropagation());
      cb.addEventListener('change', () => { if (cb.checked) E.sel.add(i); else E.sel.delete(i); el.classList.toggle('picked', cb.checked); paintBar(); });
      const el = h('div.th.edth' + (i === V.page ? '.on' : '') + (E.sel.has(i) ? '.picked' : ''), { 'data-id': String(i), 'data-n': i, tabindex: 0 }, pic, h('span.th-n', String(i)), cb);
      el.addEventListener('click', (e) => {
        if (e.shiftKey && E.sel.size) { const last = Math.max(...E.sel); for (let k = Math.min(last, i); k <= Math.max(last, i); k++) E.sel.add(k); }
        else if (e.metaKey || e.ctrlKey) { if (E.sel.has(i)) E.sel.delete(i); else E.sel.add(i); }
        else ctx.goTo(i);
        paintPanel(); paintBar();
      });
      // the right click: on the pages chosen if this is one of them, else on this page alone
      el.soMenu = () => {
        const run = (fn) => () => { if (!E.sel.has(i)) { E.sel.clear(); E.sel.add(i); paintPanel(); paintBar(); } fn(); };
        return [{ head: E.sel.has(i) && E.sel.size > 1 ? t('n_chosen', { n: E.sel.size }) : t('page_n', { n: i }) }, ['copy-plus', t('duplicate'), run(duplicate)], ['rotate-ccw', t('rotate_left'), run(() => rotate(-90))], ['rotate-cw', t('rotate_right'), run(() => rotate(90))], ['file-output', t('extract'), run(extract)], '-', ['trash', t('delete_pages'), run(remove), { danger: true }]];
      };
      sort.append(el);
      pageCanvas(V.doc, i, 110).then((c) => pic.replaceChildren(c)).catch(() => {});
    }
    sort.addEventListener('sav-sort', (e) => { const { from, to } = e.detail; if (from !== to && from != null && to != null) move(from, to); });
    put(panel, h('div.edph', h('b', n === 1 ? t('one_page') : t('pages_count', { n })), btn(t(E.sel.size === n ? 'choose_none' : 'choose_all'), { size: 'sm', appearance: 'ghost', onclick: () => { if (E.sel.size === n) E.sel.clear(); else for (let i = 1; i <= n; i++) E.sel.add(i); paintPanel(); paintBar(); } })), h('p.muted.small', t(touch ? 'drag_pages_m' : 'drag_pages')), sort);
  }
  if (tabsEl) tabsEl.hidden = true;
  side.append(panel);
  if (!mobile()) ctx.toggleSide(true);
  paintPanel();
  paintBar();
  ctx.showBar(true);
  requestAnimationFrame(() => ctx.layout());

  // ------------------------------------------------------------- saving
  async function saveDownload() {
    try {
      const b = await ctx.seal(await exportBytes());
      ctx.download(new Blob([b], { type: 'application/pdf' }), ctx.fileName());
      ctx.setDirty(false);
      await ctx.saved(b);
    } catch (e) { writeFail(e, 'edit_failed'); }
  }
  async function saveFlat() {
    try { ctx.download(new Blob([await ctx.seal(await flatBytes(await exportBytes()))], { type: 'application/pdf' }), ctx.fileName()); } catch (e) { writeFail(e, 'edit_failed'); }
  }
  async function saveDrive(d) {
    try {
      if ((await d.run()) !== true) return; // the exporter of the viewer asks exportBytes(); a guest: the window of the account, nothing saved
      ctx.setDirty(false);
      await ctx.saved(await ctx.seal(await exportBytes()));
    } catch (e) { writeFail(e, 'edit_failed'); }
  }

  // ------------------------------------------------------------- keys of the edit mode
  function onKey(e) {
    if (document.querySelector('sav-dialog[open]')) return;
    const typing = e.composedPath().some((x) => /^(input|textarea|select|sav-input|sav-textarea|sav-number-input|sav-select)$/.test(x.localName || '') || x.isContentEditable);
    if (typing) return;
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); e.stopImmediatePropagation(); undoRedo(!e.shiftKey); }
    else if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); e.stopImmediatePropagation(); undoRedo(false); }
    else if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); e.stopImmediatePropagation(); saveDownload(); }
  }
  addEventListener('keydown', onKey, true);
  /** The keys the viewer passes on (no modifier, not typing): the object chosen. */
  function key(e) {
    if (FT.key(e)) return true;
    const o = byId(E.selId);
    if (!o) { if (e.key === 'Escape' && E.tool) { setTool(''); return true; } return false; }
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); delObj(o.id); return true; }
    if (e.key === 'Escape') { pickObj(null); return true; }
    if (e.key === 'Enter' && o.kind === 'text') { e.preventDefault(); editText(o, false); return true; }
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (dir) { e.preventDefault(); const s = e.shiftKey ? 10 : 1; setObj(o, { x: r2(o.x + dir[0] * s), y: r2(o.y + dir[1] * s) }, true); return true; }
    return false;
  }

  /** Leaving the edit mode: the objects become part of the pages, and the document is shown again (with its fields to fill). */
  async function stop(o = {}) {
    if (!V.editing) return;
    finishEdit();
    let bytes = V.bytes;
    if (!o.quit && E.objs.length) {
      try { await bake(doc, E.objs); bytes = await doc.save({ useObjectStreams: false }); } catch (e) {
        try { doc = await P.PDFDocument.load(V.bytes, { updateMetadata: false }); } catch { /* it stays */ }
        writeFail(e, 'edit_failed');
        return;
      }
    }
    V.editing = false;
    V.tool = null;
    viewer.classList.remove('editing', 'tooling', 'retexting', 'formtool');
    edbar.hidden = true;
    put(edbar);
    panel.remove();
    if (tabsEl) tabsEl.hidden = false;
    box.removeEventListener('pointerdown', down);
    box.removeEventListener('pointermove', moveP);
    box.removeEventListener('pointerup', up);
    box.removeEventListener('pointercancel', cancel);
    box.removeEventListener('dblclick', dbl);
    box.querySelectorAll('.edov, .edobjs, .edfields').forEach((x) => x.remove());
    removeEventListener('keydown', onKey, true);
    V.ed = null;
    ctx.afterEdit?.();
    if (o.quit) { for (const p of E.pics.values()) URL.revokeObjectURL(p.url); return; }
    if (bytes !== V.bytes) { await ctx.reload(bytes); ctx.setDirty(true); } else ctx.redraw();
    for (const p of E.pics.values()) URL.revokeObjectURL(p.url);
    requestAnimationFrame(() => ctx.layout());
    if (V.dirty) toast(t('edit_kept'), 'neutral');
  }
  /** Files dropped on the page while editing: PDFs are inserted after the page shown, pictures become pages. */
  async function takeFiles(list) {
    const pdfs = list.filter(isPdf), pics = list.filter((f) => /^image\//.test(f.type));
    if (pdfs.length) await insertPdfs(pdfs, false);
    if (pics.length) await insertImages(pics);
  }
  /** The right click on the pages in the edit mode (viewer.js): an object (it is chosen) can be deleted; undo, redo, save. */
  function menu(e) {
    const el = e?.target?.closest?.('.edobjs [data-id]'), o = el ? byId(el.dataset.id) : null;
    if (o) pickObj(o.id);
    const d = window.SavOffice?.driveItem?.(false);
    return [['undo-2', t('undo'), () => undoRedo(true), { kbd: 'Mod+Z', disabled: !E.undo.length }], ['redo-2', t('redo'), () => undoRedo(false), { kbd: 'Mod+Shift+Z', disabled: !E.redo.length }], '-',
      ['download', t('save_download'), () => saveDownload(), { kbd: 'Mod+S' }], d ? ['cloud-upload', d.label, () => saveDrive(d)] : null, ['check', t('done'), () => stop()],
      o ? '-' : null, o ? ['trash', t('delete'), () => delObj(o.id), { danger: true }] : null];
  }
  return { stop, takeFiles, key, exportBytes, layoutBar, setTool, menu, objects: () => E.objs.length };

  function prefsOf() {
    let x = {};
    try { x = JSON.parse(localStorage.getItem('savpdfs-edit') || '{}') || {}; } catch { /* private mode */ }
    return { font: 'Helvetica', size: 14, color: '#1c1c1c', ink: '#1d4e89', pen: 3, hl: '#ffd166', line: '#b3261e', stroke: 2, sign: '#1d3f8f', ...x };
  }
  function savePrefs() { try { localStorage.setItem('savpdfs-edit', JSON.stringify(st)); } catch { /* private mode */ } }
}

/** From the device or from SavDrive? (only the device when SavDrive cannot be reached) */
function whereFrom(title) {
  if (!window.SavOffice?.pickDrive) return Promise.resolve('device');
  return new Promise((res) => {
    let v = null;
    dialog({ title, width: '24rem', body: h('p.muted', t('where_from')), actions: [{ label: t('cancel') }, { label: t('from_drive'), icon: 'hard-drive', run: () => { v = 'drive'; } }, { label: t('from_device'), primary: true, icon: 'smartphone', run: () => { v = 'device'; } }], onclose: () => res(v) });
  });
}
