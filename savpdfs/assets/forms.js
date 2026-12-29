/**
 * PDF forms (AcroForm).
 *
 * In the viewer the fields are filled on the page: the annotation layer of pdf.js (renderForms) draws inputs, check boxes,
 * radio buttons, drop-down menus and lists over the canvas (drawn with AnnotationMode.ENABLE_FORMS, so without the
 * fields), and keeps what is typed in the document's annotationStorage. Saving writes the values into the PDF with pdf-lib
 * (getForm(): set on the fields, which stay fillable, with their appearance drawn again; pdf.js saveDocument when pdf-lib
 * cannot). «Flatten» (pdf-lib) turns the fields into part of the page.
 *
 * In the edit mode (fieldTools, called by edit.js) the fields can be added (text, multi-line text, check box, radio
 * group, drop-down menu, list, signature), chosen, moved and resized (drag them), renamed, changed (value, options,
 * required, read-only, font size) and deleted. Every change is one step of the edit mode (pdf-lib, then shown again).
 *
 * A PDF whose form is XFA only (made by Adobe LiveCycle / Designer) has no AcroForm fields: pdf.js and pdf-lib cannot fill
 * or edit it, and the app says so.
 */
import { autofocus, btn, confirm, dialog, h, toast } from './ui.js';
import { t } from './i18n.js';
import { pdfLib } from './engine.js';

// ------------------------------------------------------------- the viewer
/** The links of pdf.js are not used here (the viewer draws its own): what the annotation layer needs of them. */
const NO_LINKS = { externalLinkEnabled: false, isInPresentationMode: false, pagesCount: 0, page: 1, rotation: 0, eventBus: null,
  getDestinationHash: () => '#', getAnchorUrl: () => '#', addLinkAttributes() {}, goToDestination() {}, goToPage() {}, executeNamedAction() {}, executeSetOCGState() {}, navigateTo() {} };

/** Are there fields on this page? Then they are drawn over it, ready to be filled. */
export async function formLayer(V, L, n, page, annots) {
  const widgets = annots.filter((a) => a.subtype === 'Widget' && a.fieldType && !a.hidden);
  const d = V.pages[n];
  d.querySelector('.annotationLayer')?.remove();
  if (!widgets.length || V.editing) return;
  if (V.fieldObjs === undefined) V.fieldObjs = await V.doc.getFieldObjects().catch(() => null);
  const div = h('div.annotationLayer');
  d.append(div);
  const viewport = page.getViewport({ scale: 1 }).clone({ dontFlip: true });
  const layer = new L.AnnotationLayer({ div, accessibilityManager: null, annotationCanvasMap: null, annotationEditorUIManager: null, page, viewport });
  await layer.render({ annotations: widgets, linkService: NO_LINKS, downloadManager: null, imageResourcesPath: '', renderForms: true, enableScripting: false, hasJSActions: false, fieldObjects: V.fieldObjs, annotationStorage: V.doc.annotationStorage });
  // the keys typed in a field are the field's, not the viewer's shortcuts
  div.addEventListener('keydown', (e) => { if (e.key !== 'Escape' && !((e.metaKey || e.ctrlKey) && /^[sp]$/i.test(e.key))) e.stopPropagation(); });
}

/** What the fields of the document hold, written into the PDF (the bytes as they are when nothing was filled). */
export async function filledBytes(V) {
  const st = V.doc.annotationStorage;
  if (!st?.size) return V.bytes;
  // pdf-lib first: it writes the values on the fields themselves (pdf.js writes them on the widgets of fields with kids,
  // where some readers do not look); pdf.js when pdf-lib cannot (letters its fonts cannot write, an odd form)
  try { return await pdfLibFill(V); } catch (e) {
    console.warn('pdf-lib could not fill the form, pdf.js saves it', e);
    return V.doc.saveDocument();
  }
}
/** pdf-lib sets the values of the annotation storage (keyed by the ids of the widgets: "12R") into the fields; their
 *  appearance is drawn again when saving (updateFieldAppearances). */
async function pdfLibFill(V) {
  const P = await pdfLib();
  const d = await P.PDFDocument.load(V.bytes, { updateMetadata: false });
  const vals = V.doc.annotationStorage.serializable?.map || new Map();
  const idOf = (ref) => (ref ? ref.objectNumber + 'R' + (ref.generationNumber ? ref.generationNumber : '') : '');
  const form = d.getForm();
  for (const f of form.getFields()) {
    const ws = f.acroField.getWidgets();
    ws.forEach((w, i) => {
      const v = vals.get(idOf(d.context.getObjectRef(w.dict)))?.value;
      if (v === undefined) return;
      try {
        if (f instanceof P.PDFTextField) f.setText(String(v ?? ''));
        else if (f instanceof P.PDFCheckBox) { if (v === true || v === 'Yes' || v === 'On') f.check(); else f.uncheck(); }
        else if (f instanceof P.PDFRadioGroup) { if (v === true) { const o = f.getOptions(); if (o[i] != null) f.select(o[i]); } }
        else if (f instanceof P.PDFDropdown || f instanceof P.PDFOptionList) { const list = [v].flat().filter((x) => x != null).map(String); if (list.length) f.select(list.length > 1 ? list : list[0]); else f.clear(); }
      } catch (e) { if (/WinAnsi|encode/i.test(e?.message || '')) throw e; console.warn(e); }
    });
  }
  return d.save();
}

/** The same PDF with the fields turned into part of the pages (no longer fillable). */
export async function flatBytes(bytes) {
  const P = await pdfLib();
  const d = await P.PDFDocument.load(bytes, { updateMetadata: false });
  const form = d.getForm();
  try { form.flatten(); } catch {
    // fields with no appearance of their own: drawn again first
    const font = await d.embedFont(P.StandardFonts.Helvetica);
    for (const f of form.getFields()) { try { form.markFieldAsDirty(f.ref); } catch { /* it stays */ } }
    form.updateFieldAppearances(font);
    form.flatten({ updateFieldAppearances: false });
  }
  return d.save();
}

/** Does the document have a form, and is it XFA only (which cannot be filled or edited here)? */
export async function formInfo(doc) {
  let fields = null, xfa = false;
  try { fields = await doc.getFieldObjects(); } catch { /* none */ }
  try { const { info } = await doc.getMetadata(); xfa = !!info?.IsXFAPresent; } catch { /* no */ }
  const has = !!fields && Object.keys(fields).length > 0;
  return { has, xfaOnly: xfa && !has, fields };
}

// ------------------------------------------------------------- the edit mode
export const FIELD_KINDS = [['text', 'rectangle-ellipsis', 'field_text'], ['textarea', 'text-wrap', 'field_textarea'], ['check', 'square-check', 'field_check'], ['radio', 'circle-dot', 'field_radio'], ['dropdown', 'square-chevron-down', 'field_dropdown'], ['list', 'list', 'field_list'], ['sig', 'signature', 'field_sig']];
const DEF_SIZE = { text: [180, 22], textarea: [220, 66], check: [14, 14], radio: [120, 54], dropdown: [150, 22], list: [150, 66], sig: [180, 50] };

/**
 * The tools of the fields, for edit.js. A: { P, doc(), commit(fn), V, ctx, box, styleBox, setTool, paintStyle, vp(n) }.
 * Gives back { scan(), render(), down(e) -> handled, empty(e, at, kind) -> handled, selected(), clear(), style(), key(e) }.
 */
export function fieldTools(A) {
  const { P } = A;
  const F = { list: [], sel: null, vps: new Map(), xfa: false };
  const kindOf = (f) => (f instanceof P.PDFTextField ? (f.isMultiline() ? 'textarea' : 'text') : f instanceof P.PDFCheckBox ? 'check' : f instanceof P.PDFRadioGroup ? 'radio' : f instanceof P.PDFDropdown ? 'dropdown' : f instanceof P.PDFOptionList ? 'list' : f instanceof P.PDFSignature ? 'sig' : 'button');
  const kindLabel = (k) => t(FIELD_KINDS.find((x) => x[0] === k)?.[2] || 'field_button');

  /** Every widget of every field: its page and its rectangle in the space of the page as shown (points, top left). */
  async function scan() {
    F.list = [];
    let form;
    const d = A.doc();
    if (!d.catalog.lookupMaybe(P.PDFName.of('AcroForm'), P.PDFDict)) return; // no form: none made just to look
    try { form = d.getForm(); } catch (e) { console.warn(e); return; }
    const pages = d.getPages(), byRef = new Map(pages.map((p, i) => [p.ref.toString(), i]));
    const annotPage = new Map();
    pages.forEach((p, i) => { const a = p.node.Annots(); if (!a) return; for (let k = 0; k < a.size(); k++) { const r = a.get(k); if (r instanceof P.PDFRef) annotPage.set(r.toString(), i); } });
    for (const f of form.getFields()) {
      let ws = [];
      try { ws = f.acroField.getWidgets(); } catch { continue; }
      ws.forEach((w, wi) => {
        const ref = d.context.getObjectRef(w.dict);
        let i = ref ? annotPage.get(ref.toString()) : undefined;
        if (i === undefined) { const pr = w.P(); if (pr) i = byRef.get(pr.toString()); }
        if (i === undefined) return;
        F.list.push({ name: f.getName(), kind: kindOf(f), wi, n: i + 1, r: w.getRectangle() });
      });
    }
    for (const x of F.list) {
      const vp = await A.vp(x.n);
      const [a, b, c, e] = vp.convertToViewportRectangle([x.r.x, x.r.y, x.r.x + x.r.width, x.r.y + x.r.height]);
      Object.assign(x, { x: Math.min(a, c), y: Math.min(b, e), w: Math.abs(c - a), h: Math.abs(e - b) });
    }
    if (F.sel && !F.list.some((x) => x.name === F.sel.name && x.wi === F.sel.wi)) F.sel = null;
  }
  const fieldOf = (d, name) => { try { return d.getForm().getField(name); } catch { return null; } };

  /** The boxes of the fields over the pages (only while a tool of the fields is chosen). */
  function render() {
    A.box.querySelectorAll('.edfields').forEach((x) => x.remove());
    if (!A.on()) return;
    for (let n = 1; n < A.V.pages.length; n++) {
      const pg = A.V.pages[n];
      if (!pg) continue;
      const layer = h('div.edfields');
      for (const x of F.list.filter((y) => y.n === n)) {
        const on = F.sel && F.sel.name === x.name && F.sel.wi === x.wi;
        const el = h('div.edfld' + (on ? '.sel' : ''), { 'data-name': x.name, 'data-wi': x.wi, title: x.name + ' · ' + kindLabel(x.kind), style: `--x:${x.x};--y:${x.y};--w:${x.w};--h:${x.h}` },
          h('span.edfld-n', x.name), on ? ['nw', 'ne', 'sw', 'se'].map((k) => h('i.eo-h.' + k, { 'data-h': k })) : null);
        layer.append(el);
      }
      pg.append(layer);
    }
  }
  const pageEl = (n) => A.V.pages[n];
  /** A box of the page as shown (points) -> the rectangle of pdf-lib. */
  async function toPdfRect(n, x, y, w, hh) {
    const vp = await A.vp(n);
    const [a, b] = vp.convertToPdfPoint(x, y), [c, e] = vp.convertToPdfPoint(x + w, y + hh);
    return { x: Math.min(a, c), y: Math.min(b, e), width: Math.abs(c - a), height: Math.abs(e - b) };
  }
  /** After a change of a field: its appearance drawn again (or, when pdf-lib cannot, the viewers asked to draw it). */
  async function redraw(d, f) {
    try { const font = await d.embedFont(P.StandardFonts.Helvetica); if (f) d.getForm().markFieldAsDirty(f.ref); d.getForm().updateFieldAppearances(font); } catch (e) {
      console.warn(e);
      try { d.getForm().acroForm.dict.set(P.PDFName.of('NeedAppearances'), P.PDFBool.True); } catch { /* it stays */ }
    }
  }

  // ------------------------------------------------------------- the pointer
  let drag = null;
  /** A press on the box of a field: chosen, then moved or resized. */
  function down(e) {
    const el = e.target.closest?.('.edfld');
    if (!el || !A.on()) return false;
    e.preventDefault();
    e.stopPropagation();
    const x = F.list.find((y) => y.name === el.dataset.name && y.wi === +el.dataset.wi);
    if (!x) return true;
    const was = F.sel && F.sel.name === x.name && F.sel.wi === x.wi;
    F.sel = { name: x.name, wi: x.wi };
    if (!was) { render(); A.paintStyle(); }
    const hnd = e.target.closest('.eo-h')?.dataset.h, k = 1 / A.V.scale, s = { cx: e.clientX, cy: e.clientY, x: x.x, y: x.y, w: x.w, h: x.h };
    const live = A.box.querySelector(`.edfld[data-name="${CSS.escape(x.name)}"][data-wi="${x.wi}"]`);
    drag = { x, moved: false, move(ev) {
      const dx = (ev.clientX - s.cx) * k, dy = (ev.clientY - s.cy) * k;
      if (!this.moved && Math.hypot(dx, dy) * A.V.scale < 3) return;
      this.moved = true;
      let { x: nx, y: ny, w, h: hh } = s;
      if (!hnd) { nx += dx; ny += dy; } else {
        if (hnd.includes('w')) { nx = s.x + Math.min(dx, s.w - 6); w = s.w - (nx - s.x); } else w = Math.max(6, s.w + dx);
        if (hnd.includes('n')) { ny = s.y + Math.min(dy, s.h - 6); hh = s.h - (ny - s.y); } else hh = Math.max(6, s.h + dy);
      }
      Object.assign(x, { x: nx, y: ny, w, h: hh });
      live?.setAttribute('style', `--x:${nx};--y:${ny};--w:${w};--h:${hh}`);
    } };
    A.box.setPointerCapture?.(e.pointerId);
    return true;
  }
  function move(e) { if (!drag) return false; drag.move(e); return true; }
  async function up() {
    const d0 = drag;
    drag = null;
    if (!d0) return false;
    if (d0.moved) {
      const x = d0.x, r = await toPdfRect(x.n, x.x, x.y, x.w, x.h);
      await A.commit(async (d) => { const f = fieldOf(d, x.name); const w = f?.acroField.getWidgets()[x.wi]; if (!w) return x.n; w.setRectangle(r); await redraw(d, f); return x.n; });
    }
    return true;
  }
  function dbl(e) { const el = e.target.closest?.('.edfld'); if (!el || !A.on()) return false; e.preventDefault(); props(); return true; }

  /** A rectangle drawn on an empty part of a page with a tool of the fields: a new field there (a tap: its usual size). */
  async function create(kind, n, a, b) {
    let x = Math.min(a.x, b.x), y = Math.min(a.y, b.y), w = Math.abs(b.x - a.x), hh = Math.abs(b.y - a.y);
    if (w < 6 || hh < 6) { [w, hh] = DEF_SIZE[kind]; x = b.x - (kind === 'check' ? w / 2 : 0); y = b.y - hh / 2; }
    if (kind === 'check') { const s = Math.max(8, Math.min(w, hh)); w = hh = s; }
    const v = await fieldDialog({ kind, name: freeName(kind), value: '', options: kind === 'radio' ? [t('field_opt_n', { n: 1 }), t('field_opt_n', { n: 2 })] : kind === 'dropdown' || kind === 'list' ? [t('field_opt_n', { n: 1 }), t('field_opt_n', { n: 2 }), t('field_opt_n', { n: 3 })] : [], required: false, readOnly: false, size: 0 }, true);
    if (!v) return;
    const r = await toPdfRect(n, x, y, w, hh);
    await A.commit(async (d) => {
      const form = d.getForm(), page = d.getPage(n - 1), font = await d.embedFont(P.StandardFonts.Helvetica);
      const look = { font, borderColor: P.rgb(0.55, 0.57, 0.62), borderWidth: 1, backgroundColor: P.rgb(1, 1, 1) };
      let f;
      if (kind === 'text' || kind === 'textarea') {
        f = form.createTextField(v.name);
        if (kind === 'textarea') f.enableMultiline();
        if (v.value) f.setText(v.value);
        f.addToPage(page, { ...r, ...look });
        if (v.size > 0) f.setFontSize(v.size); // after addToPage: the field needs its appearance (/DA) first
      } else if (kind === 'check') {
        f = form.createCheckBox(v.name);
        f.addToPage(page, { ...r, ...look });
        if (v.checked) f.check();
      } else if (kind === 'radio') {
        f = form.createRadioGroup(v.name);
        const opts = v.options.length ? v.options : ['1'], rowH = r.height / opts.length, s = Math.max(8, Math.min(16, rowH * 0.8)), fs = v.size || Math.max(7, Math.min(12, s * 0.85));
        opts.forEach((o, i) => {
          const yy = r.y + r.height - (i + 1) * rowH + (rowH - s) / 2;
          f.addOptionToPage(o, page, { x: r.x, y: yy, width: s, height: s, ...look });
          page.drawText(o, { x: r.x + s + 4, y: yy + (s - fs * 0.7) / 2, size: fs, font, color: P.rgb(0.1, 0.1, 0.1) });
        });
        if (v.value && opts.includes(v.value)) f.select(v.value);
      } else if (kind === 'dropdown' || kind === 'list') {
        f = kind === 'dropdown' ? form.createDropdown(v.name) : form.createOptionList(v.name);
        f.setOptions(v.options);
        if (v.value && v.options.includes(v.value)) f.select(v.value);
        f.addToPage(page, { ...r, ...look });
        if (v.size > 0) f.setFontSize(v.size);
      } else if (kind === 'sig') {
        const ctx = d.context;
        const ap = ctx.register(ctx.stream(`0.55 0.57 0.62 RG 1 w 0.5 0.5 ${(r.width - 1).toFixed(2)} ${(r.height - 1).toFixed(2)} re S`, { Type: 'XObject', Subtype: 'Form', BBox: [0, 0, r.width, r.height] }));
        const wref = ctx.register(ctx.obj({ Type: 'Annot', Subtype: 'Widget', FT: 'Sig', T: P.PDFString.of(v.name), Rect: [r.x, r.y, r.x + r.width, r.y + r.height], F: 4, P: page.ref, MK: { BC: [0.55, 0.57, 0.62] }, AP: { N: ap } }));
        page.node.addAnnot(wref);
        form.acroForm.addField(wref);
        f = form.getField(v.name);
      }
      if (f) { if (v.required) f.enableRequired(); if (v.readOnly) f.enableReadOnly(); }
      F.sel = { name: v.name, wi: 0 };
      return n;
    }, { done: t('field_added') });
  }
  function freeName(kind) {
    const base = t(FIELD_KINDS.find((x) => x[0] === kind)[2]).replace(/[.\s]+/g, '_');
    const names = new Set(F.list.map((x) => x.name));
    for (let i = 1; ; i++) if (!names.has(base + '_' + i)) return base + '_' + i;
  }

  /** The window of a field: name, value, options, required, read-only, font size. Gives back what was chosen, or null. */
  function fieldDialog(v, fresh) {
    return new Promise((res) => {
      let out = null;
      const k = v.kind, choice = k === 'dropdown' || k === 'list' || k === 'radio';
      const name = h('sav-input', { label: t('field_name'), value: v.name, maxlength: 120, autofocus, help: t('field_name_t') });
      const opts = choice ? h('sav-textarea', { label: t('field_options'), value: v.options.join('\n'), rows: 4, help: k === 'radio' && !fresh ? t('field_radio_fixed') : t('field_options_t'), readonly: k === 'radio' && !fresh ? true : null }) : null;
      const val = k === 'check' ? h('sav-switch', { checked: !!v.checked || null, size: 'sm' }, t('field_checked')) : k === 'sig' ? null : h(k === 'textarea' ? 'sav-textarea' : 'sav-input', { label: t(choice ? 'field_default_choice' : 'field_default'), value: v.value || '', rows: k === 'textarea' ? 3 : null });
      const req = h('sav-switch', { checked: v.required || null, size: 'sm' }, t('field_required'));
      const ro = h('sav-switch', { checked: v.readOnly || null, size: 'sm' }, t('field_readonly'));
      const size = k === 'text' || k === 'textarea' || k === 'dropdown' || k === 'list' || (k === 'radio' && fresh) ? h('sav-number-input', { label: t('field_font_size'), value: v.size || 0, min: 0, max: 72, step: 1, size: 'sm', help: t('field_font_auto') }) : null;
      for (const x of [name, opts, val, size]) x?.addEventListener('keydown', (e) => e.stopPropagation());
      dialog({ title: fresh ? t('field_new', { kind: kindLabel(k) }) : kindLabel(k), width: '30rem', body: h('div.form', name, opts, val, size, h('div.prow.wrap', req, ro)),
        actions: [{ label: t('cancel') }, { label: fresh ? t('add') : t('save'), primary: true, run: () => {
          const nm = String(name.value || '').trim().replace(/\./g, '_');
          if (!nm) throw Object.assign(new Error('field_name_empty'), { code: 'field_name_empty' });
          if (nm !== v.name && F.list.some((x) => x.name === nm)) throw Object.assign(new Error('field_exists'), { code: 'field_exists' });
          if (fresh && F.list.some((x) => x.name === nm)) throw Object.assign(new Error('field_exists'), { code: 'field_exists' });
          const options = opts ? [...new Set(String(opts.value || '').split('\n').map((s) => s.trim()).filter(Boolean))] : [];
          if (choice && !options.length) throw Object.assign(new Error('field_no_options'), { code: 'field_no_options' });
          out = { name: nm, options, value: val && k !== 'check' ? String(val.value || '') : '', checked: k === 'check' ? !!val.checked : false, required: !!req.checked, readOnly: !!ro.checked, size: size ? Math.max(0, Math.min(72, parseFloat(size.value) || 0)) : 0 };
        } }], onclose: () => res(out) });
    });
  }

  /** The window of the field chosen: what it is now, then the changes written. */
  async function props() {
    const s = F.sel;
    if (!s) return;
    const f = fieldOf(A.doc(), s.name);
    if (!f) return;
    const k = kindOf(f);
    if (k === 'button') { toast(t('field_button_t'), 'neutral'); return; }
    let value = '', checked = false, options = [], size = 0;
    try {
      if (k === 'text' || k === 'textarea') value = f.getText() || '';
      if (k === 'check') checked = f.isChecked();
      if (k === 'radio') { value = f.getSelected() || ''; options = f.getOptions(); }
      if (k === 'dropdown' || k === 'list') { value = f.getSelected()?.[0] || ''; options = f.getOptions(); }
      const da = f.acroField.getDefaultAppearance?.() || '';
      size = +(/(\d+(?:\.\d+)?)\s+Tf/.exec(da)?.[1] || 0);
    } catch (e) { console.warn(e); }
    const v = await fieldDialog({ kind: k, name: s.name, value, checked, options, required: f.isRequired(), readOnly: f.isReadOnly(), size }, false);
    if (!v) return;
    await A.commit(async (d) => {
      const g = fieldOf(d, s.name);
      if (!g) return null;
      if (v.name !== s.name) g.acroField.setPartialName(v.name);
      if (k === 'text' || k === 'textarea') { g.setText(v.value || undefined); if (v.size > 0 && v.size !== size) g.setFontSize(v.size); }
      if (k === 'check') { if (v.checked) g.check(); else g.uncheck(); }
      if (k === 'radio') { if (v.value && g.getOptions().includes(v.value)) g.select(v.value); else if (!v.value) g.clear(); }
      if (k === 'dropdown' || k === 'list') {
        g.setOptions(v.options);
        if (v.value && v.options.includes(v.value)) g.select(v.value); else g.clear();
        if (v.size > 0 && v.size !== size) g.setFontSize(v.size);
      }
      if (v.required) g.enableRequired(); else g.disableRequired();
      if (v.readOnly) g.enableReadOnly(); else g.disableReadOnly();
      await redraw(d, g);
      F.sel = { name: v.name, wi: s.wi };
      const at = F.list.find((x) => x.name === s.name && x.wi === s.wi);
      return at?.n;
    }, { done: t('field_saved') });
  }
  async function remove() {
    const s = F.sel;
    if (!s) return;
    const count = F.list.filter((x) => x.name === s.name).length;
    if (count > 1 && !(await confirm(t('field_delete_q'), t('field_delete_t', { name: s.name, n: count }), t('delete')))) return;
    const at = F.list.find((x) => x.name === s.name && x.wi === s.wi);
    F.sel = null;
    await A.commit(async (d) => {
      const g = fieldOf(d, s.name);
      if (!g) return at?.n;
      // the widgets taken off the pages too (pdf-lib 1.17 leaves some of them in /Annots, pointing at nothing)
      const refs = new Set(g.acroField.getWidgets().map((w) => d.context.getObjectRef(w.dict)?.toString()).filter(Boolean));
      d.getForm().removeField(g);
      for (const p of d.getPages()) {
        const a = p.node.Annots();
        if (!a) continue;
        for (let i = a.size() - 1; i >= 0; i--) { const r = a.get(i); if (r instanceof P.PDFRef && refs.has(r.toString())) a.remove(i); }
      }
      return at?.n;
    }, { done: t('field_deleted') });
  }

  /** The strip under the bar: the field chosen, or what to do. */
  function style() {
    if (F.xfa) return [h('span.edtip', t('xfa_edit'))];
    if (!F.sel) return [h('span.edtip', t(A.tool() === 'f:sel' ? 'tip_form_sel' : 'tip_form_add'))];
    const x = F.list.find((y) => y.name === F.sel.name && y.wi === F.sel.wi);
    return [h('span.edfname', h('b', F.sel.name), x ? h('small', kindLabel(x.kind)) : null), btn(t('field_props'), { icon: 'settings-2', size: 'sm', onclick: () => props() }), btn(t('delete'), { icon: 'trash', size: 'sm', appearance: 'ghost', variant: 'danger', onclick: () => remove() }), h('span.edtip', t('tip_form_move'))];
  }
  function key(e) {
    if (!F.sel || !A.on()) return false;
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); remove(); return true; }
    if (e.key === 'Escape') { F.sel = null; render(); A.paintStyle(); return true; }
    if (e.key === 'Enter') { e.preventDefault(); props(); return true; }
    return false;
  }
  return { F, scan, render, down, move, up, dbl, create, style, key, dragging: () => !!drag, selected: () => F.sel, clear() { F.sel = null; } };
}
