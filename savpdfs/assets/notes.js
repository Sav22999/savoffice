/**
 * Highlights, comments and notes on the text of a PDF, in the viewer (not in the edit mode).
 *
 * The text of the pages can be selected (the text layer of pdf.js); a selection offers, in a small bar next to it (a row at
 * the bottom on phones) and in its right-click menu (SavOffice.context, with Copy): Highlight (a few colours), Comment (a
 * highlight with words attached) and Note (a sticky note next to it). They are written as real annotations of the PDF, so
 * they travel with the file and every reader shows them:
 *   Highlight: /QuadPoints from the rectangles of the selection (one per line, turned into the space of the PDF by the
 *   viewport of pdf.js, whatever the rotation of the page), /C, /Contents (the comment), /T (who), /M (when), /NM, an
 *   appearance of its own (multiplied, as a marker) and a /Popup when it has a comment;
 *   Note: a /Text annotation (icon Comment) with /Contents, its appearance and a /Popup.
 * They are written by pdf-lib (low level: context.obj, register, the /Annots of the page) into the bytes of the document,
 * which is then shown again (it is changed: Save, download, SavDrive and .savpdf take them). A press on a highlight or a
 * note opens it: its words can be changed, or it can be deleted. The side lists them (Notes) to go to each one.
 */
import { autofocus, btn, colorPop, dialog, h, mobile, put, segmented, toast, empty, icon } from './ui.js';
import { t } from './i18n.js';
import { prefs, setPrefs } from './account.js';
import { S } from './store.js';
import { pdfLib } from './engine.js';
import { filledBytes } from './forms.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';

export const HL_COLORS = ['#ffd84d', '#7ee081', '#7cc4ff', '#ff8fb8'];
const KINDS = new Set(['Highlight', 'Text', 'Underline', 'StrikeOut', 'Squiggly', 'FreeText']);
/** The sizes of the window of a comment or a note (app.css, .nwin): the last one chosen holds for all of them. */
const SIZES = ['s', 'm', 'l'];
/** That window, with its size to choose in the title. ta: the field of the words, as high as the size says. */
function noteDialog(o, ta) {
  const now = SIZES.includes(prefs().noteSize) ? prefs().noteSize : 's';
  const d = dialog({ ...o, cls: 'nwin' });
  const pick = segmented(t('nsize'), now, SIZES.map((k) => [k, '=' + k.toUpperCase(), t('nsize_' + k)]), (v) => {
    d.dataset.size = v;
    if (ta.native) ta.native.style.height = ''; // the height given by dragging its corner
    setPrefs({ noteSize: v }).catch(() => { /* kept in this browser */ });
  }, { class: 'nsize' });
  pick.slot = 'header-actions';
  pick.addEventListener('click', (e) => { if (e.detail) ta.focus(); }); // back to the words (not from the keyboard)
  d.dataset.size = now;
  d.append(pick);
  return d;
}
const hex = (c) => { const m = /^#?([0-9a-f]{6})$/i.exec(c || ''); const n = m ? parseInt(m[1], 16) : 0; return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const n2 = (x) => (Math.round(x * 100) / 100).toString();

/**
 * ctx: the one of the viewer (V, viewer, scroller, box, side, tabs, pageAt, reload, setDirty, goTo, viewport).
 * Gives back { pageAnnots(n, annots), list: node of the side, refresh(), destroy() }.
 */
export function setupNotes(ctx) {
  const { V, viewer, scroller } = ctx;
  V.annots = new Map();
  let busy = false;

  // ------------------------------------------------------------- the selection
  const bar = h('div.vselbar', { hidden: true, role: 'toolbar', 'aria-label': t('sel_actions') });
  const keepSel = (b) => { b.addEventListener('pointerdown', (e) => e.preventDefault()); b.addEventListener('mousedown', (e) => e.preventDefault()); return b; };
  const tool = (ic, label, run) => keepSel(h('sav-button', { icon: ic, size: 'sm', appearance: 'ghost', variant: 'neutral', title: label, label, onclick: run }));
  const swatch = (c) => keepSel(h('button.vsw', { type: 'button', title: t('highlight') + ' ' + c, 'aria-label': t('highlight'), style: `--c:${c}`, onclick: () => highlight(c) }));
  const mine = h('span.vmine'); // the last colour chosen with the picker, ready for the next words
  put(bar, tool('copy', t('copy'), () => copySel()), h('i.vselsep'), HL_COLORS.map(swatch), mine, tool('rainbow', t('other_color'), () => otherColor()), h('i.vselsep'), tool('message-square-text', t('comment'), () => comment()), tool('sticky-note', t('note'), () => note()));
  viewer.append(bar);

  /** The selection on the pages, as rectangles of each page (CSS pixels of the page as shown), merged one per line. */
  function selected() {
    const s = getSelection();
    if (!s || s.isCollapsed || !s.rangeCount || V.editing) return null;
    const text = String(s).replace(/\s+/g, ' ').trim();
    if (!text) return null;
    const r = s.getRangeAt(0), anc = r.commonAncestorContainer, el = anc.nodeType === 1 ? anc : anc.parentElement;
    if (!el || !ctx.box.contains(el)) return null;
    const per = new Map();
    for (const c of r.getClientRects()) {
      if (c.width < 1 || c.height < 1) continue;
      const at = ctx.pageAt(c.left + c.width / 2, c.top + c.height / 2);
      if (!at) continue;
      const b = at.el.getBoundingClientRect(), x = { x: c.left - b.left, y: c.top - b.top, w: c.width, h: c.height };
      if (!per.has(at.n)) per.set(at.n, []);
      per.get(at.n).push(x);
    }
    if (!per.size) return null;
    for (const [n, list] of per) {
      list.sort((a, b) => a.y - b.y || a.x - b.x);
      const out = [];
      for (const q of list) {
        const last = out[out.length - 1];
        // the same line: tops and bottoms close, touching or overlapping
        if (last && Math.abs(last.y - q.y) < Math.min(last.h, q.h) * 0.5 && Math.abs(last.y + last.h - q.y - q.h) < Math.min(last.h, q.h) * 0.5 && q.x <= last.x + last.w + Math.max(4, q.h * 0.6)) {
          const x0 = Math.min(last.x, q.x), x1 = Math.max(last.x + last.w, q.x + q.w), y0 = Math.min(last.y, q.y), y1 = Math.max(last.y + last.h, q.y + q.h);
          Object.assign(last, { x: x0, y: y0, w: x1 - x0, h: y1 - y0 });
        } else out.push({ ...q });
      }
      per.set(n, out);
    }
    return { text, per, rect: r.getBoundingClientRect() };
  }
  let selTimer = 0;
  function paintBar() {
    const sel = selected();
    if (!sel) { bar.hidden = true; return; }
    bar.hidden = false;
    bar.classList.toggle('m', mobile());
    if (mobile()) { bar.style.left = bar.style.top = ''; return; }
    const vr = viewer.getBoundingClientRect(), r = sel.rect, bw = bar.offsetWidth || 260, bh = bar.offsetHeight || 40;
    let x = r.left + r.width / 2 - bw / 2 - vr.left, y = r.top - bh - 10 - vr.top;
    if (y < (ctx.topSpace?.() || 60)) y = r.bottom + 10 - vr.top;
    x = Math.max(8, Math.min(vr.width - bw - 8, x));
    y = Math.max(8, Math.min(vr.height - bh - 8, y));
    bar.style.left = x + 'px';
    bar.style.top = y + 'px';
  }
  const onSel = () => { clearTimeout(selTimer); selTimer = setTimeout(paintBar, 160); };
  document.addEventListener('selectionchange', onSel);
  scroller.addEventListener('scroll', () => { if (!bar.hidden) paintBar(); }, { passive: true });

  async function copySel() {
    const s = String(getSelection() || '');
    try { await navigator.clipboard.writeText(s); toast(t('copied'), 'success'); } catch { document.execCommand('copy'); }
  }

  // ------------------------------------------------------------- writing them (pdf-lib)
  const author = () => S.user?.name || '';
  async function write(fn) {
    if (busy) return;
    busy = true;
    try {
      const P = await pdfLib();
      // what the fields of a form hold goes into the bytes first: showing the document again would lose it
      const base = await filledBytes(V);
      const d = await P.PDFDocument.load(base, { updateMetadata: false });
      const page = await fn(P, d);
      const out = await d.save({ useObjectStreams: false });
      getSelection()?.removeAllRanges();
      bar.hidden = true;
      await ctx.reload(out, { page, keepScroll: true }); // the page stays where it was, not back at its top
      ctx.setDirty(true);
    } catch (e) {
      console.error(e);
      toast(/encrypt/i.test(e?.message || '') ? t('err_edit_locked') : t('err_note_failed'), 'danger');
    } finally { busy = false; }
  }
  /** The rectangles of the selection on one page, in the space of the PDF: quads (TL, TR, BL, BR as the text reads) and the box around them. */
  async function quadsOf(n, rects) {
    const vp = await ctx.viewport(n);
    const quads = [], xs = [], ys = [];
    for (const q of rects) {
      const tl = vp.convertToPdfPoint(q.x, q.y), tr = vp.convertToPdfPoint(q.x + q.w, q.y), bl = vp.convertToPdfPoint(q.x, q.y + q.h), br = vp.convertToPdfPoint(q.x + q.w, q.y + q.h);
      quads.push([...tl, ...tr, ...bl, ...br]);
      for (const p of [tl, tr, bl, br]) { xs.push(p[0]); ys.push(p[1]); }
    }
    return { quads, rect: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
  }
  function base(P, d, page, sub, rect, { color, contents, name }) {
    const o = { Type: 'Annot', Subtype: sub, Rect: rect.map((x) => +n2(x)), F: 4, P: page.ref, C: hex(color).map((x) => +n2(x)), M: P.PDFString.fromDate(new Date()), NM: P.PDFString.of('savpdfs-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7)) };
    if (author()) o.T = P.PDFHexString.fromText(author());
    if (contents) o.Contents = P.PDFHexString.fromText(contents);
    if (name) o.Name = name;
    return o;
  }
  /** A popup for the words of an annotation: what readers open to show them. */
  function popup(P, d, page, parent, rect) {
    const w = page.getSize().width, x = Math.min(rect[2] + 8, w - 10);
    const ref = d.context.register(d.context.obj({ Type: 'Annot', Subtype: 'Popup', Parent: parent, Rect: [x, rect[3] - 90, Math.min(x + 180, w), rect[3]].map((v) => +n2(v)), Open: false, F: 28 }));
    page.node.addAnnot(ref);
    return ref;
  }
  async function addHighlight(sel, color, contents) {
    await write(async (P, d) => {
      let first = null;
      for (const [n, rects] of sel.per) {
        const page = d.getPage(n - 1), { quads, rect } = await quadsOf(n, rects), [r, g, b] = hex(color);
        // the appearance: the quads filled with the colour, multiplied with the page (the words stay readable)
        const ops = quads.map((q) => `${n2(q[0])} ${n2(q[1])} m ${n2(q[2])} ${n2(q[3])} l ${n2(q[6])} ${n2(q[7])} l ${n2(q[4])} ${n2(q[5])} l h f`).join('\n');
        const gs = d.context.obj({ Type: 'ExtGState', BM: 'Multiply', ca: 1, CA: 1 });
        const ap = d.context.register(d.context.stream(`/GS0 gs ${n2(r)} ${n2(g)} ${n2(b)} rg\n${ops}`, { Type: 'XObject', Subtype: 'Form', BBox: rect.map((x) => +n2(x)), Resources: { ExtGState: { GS0: gs } } }));
        const dict = d.context.obj({ ...base(P, d, page, 'Highlight', rect, { color, contents }), QuadPoints: quads.flat().map((x) => +n2(x)), AP: { N: ap } });
        const ref = d.context.register(dict);
        page.node.addAnnot(ref);
        if (contents) dict.set(P.PDFName.of('Popup'), popup(P, d, page, ref, rect));
        first ??= n;
      }
      return first;
    });
  }
  async function addNote(sel, contents, color = '#ffd84d') {
    // next to the end of the selection: at the right of its last line, at its top
    const [n, rects] = [...sel.per].pop(), last = rects[rects.length - 1];
    const vp = await ctx.viewport(n), [px, py] = vp.convertToPdfPoint(last.x + last.w + 4, last.y);
    await write(async (P, d) => {
      const page = d.getPage(n - 1), { width } = page.getSize(), s = 20;
      const x = Math.max(0, Math.min(width - s, px)), rect = [x, py - s, x + s, py];
      const [r, g, b] = hex(color);
      // a little speech bubble, so the note is seen in every reader (and drawn by pdf.js on the canvas)
      const icon2 = `${n2(r)} ${n2(g)} ${n2(b)} rg 0.35 0.3 0.1 RG 0.8 w 1 5 m 1 18 l 19 18 l 19 5 l 9 5 l 5 1 l 6 5 l h B 0.35 0.3 0.1 rg 4 13 m 16 13 l 16 12 l 4 12 l f 4 9.5 m 13 9.5 l 13 8.5 l 4 8.5 l f`;
      const ap = d.context.register(d.context.stream(icon2, { Type: 'XObject', Subtype: 'Form', BBox: [0, 0, s, s] }));
      const dict = d.context.obj({ ...base(P, d, page, 'Text', rect, { color, contents, name: 'Comment' }), Open: false, AP: { N: ap } });
      const ref = d.context.register(dict);
      page.node.addAnnot(ref);
      dict.set(P.PDFName.of('Popup'), popup(P, d, page, ref, rect));
      return n;
    });
  }

  // ------------------------------------------------------------- the actions of a selection
  function askText(title, value = '', okLabel = t('save'), extra) {
    return new Promise((res) => {
      let out = null;
      const ta = h('sav-textarea', { label: t('comment_text'), value, rows: 4, autofocus: true, maxlength: 4000 });
      ta.addEventListener('keydown', (e) => e.stopPropagation());
      noteDialog({ title, body: h('div.form' + (extra ? '.quoted' : ''), ta, extra || null), actions: [{ label: t('cancel') }, { label: okLabel, primary: true, run: () => { const v = String(ta.value || '').trim(); if (!v) return false; out = v; } }], onclose: () => res(out) }, ta);
    });
  }
  let lastColor = HL_COLORS[0];
  async function highlight(color = lastColor) { const sel = selected(); if (!sel) return; lastColor = color; await addHighlight(sel, color, ''); }
  /** Any other colour: chosen in a window with the picker of SavComponents, for the words selected now. */
  function otherColor() {
    const sel = selected();
    if (!sel) return;
    const cp = h('sav-color-picker', { label: t('colour'), 'sheet-on-mobile': true, picker: 'custom', value: lastColor, swatches: HL_COLORS.join(' ') });
    const quote = h('blockquote.vquote', sel.text.length > 240 ? sel.text.slice(0, 240) + '…' : sel.text);
    dialog({ title: t('highlight'), width: '24rem', body: h('div.form', quote, cp), actions: [{ label: t('cancel') }, { label: t('highlight'), primary: true, run: () => {
      const v = String(cp.value || '').toLowerCase();
      if (!/^#[0-9a-f]{6}$/.test(v)) return false;
      lastColor = v;
      if (!HL_COLORS.includes(v)) put(mine, swatch(v));
      addHighlight(sel, v, '');
      return true;
    } }] });
  }
  async function comment() {
    const sel = selected();
    if (!sel) return;
    let col = lastColor;
    const quote = h('blockquote.vquote', sel.text.length > 240 ? sel.text.slice(0, 240) + '…' : sel.text);
    const colors = h('div.prow', h('span.flabel', t('colour')), colorPop(t('colour'), col, (v) => { if (v) col = v; }, { list: HL_COLORS }));
    const v = await askText(t('comment_add'), '', t('add'), h('div', quote, colors));
    if (v) { lastColor = col; await addHighlight(sel, col, v); }
  }
  async function note() {
    const sel = selected();
    if (!sel) return;
    const v = await askText(t('note_add'), '', t('add'));
    if (v) await addNote(sel, v);
  }
  // the right click on the selected text: these first, then what SavOffice.context has for a selection (Copy…)
  const offCtx = window.SavOffice?.context?.add?.((target) => {
    if (V.editing || !ctx.box.contains(target) || !selected()) return null;
    return [['highlighter', t('highlight'), () => highlight()], ['message-square-text', t('comment'), () => comment()], ['sticky-note', t('note'), () => note()], '-'];
  });

  // ------------------------------------------------------------- the annotations already on the pages: opened with a press
  /** The highlights and notes of a page (from pdf.js), kept to find them under the pointer and to list them. */
  function pageAnnots(n, annots) { V.annots.set(n, annots.filter((a) => KINDS.has(a.subtype) && !a.hidden)); }
  function boxesOf(a) {
    const q = a.quadPoints, out = [];
    if (q?.length >= 8) for (let i = 0; i + 7 < q.length; i += 8) { const xs = [q[i], q[i + 2], q[i + 4], q[i + 6]], ys = [q[i + 1], q[i + 3], q[i + 5], q[i + 7]]; out.push([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]); }
    else if (Array.isArray(q) && q[0]?.length) for (const quad of q) { const xs = quad.map((p) => p.x), ys = quad.map((p) => p.y); out.push([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]); }
    if (!out.length && a.rect) out.push(a.rect);
    return out;
  }
  let down = null;
  scroller.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
  scroller.addEventListener('click', async (e) => {
    if (V.editing || V.tool || !down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6 || String(getSelection() || '').trim() || e.target.closest('a, .annotationLayer section, .vselbar')) return;
    const at = ctx.pageAt(e.clientX, e.clientY);
    if (!at) return;
    const list = V.annots.get(at.n);
    if (!list?.length) return;
    const vp = await ctx.viewport(at.n), [px, py] = vp.convertToPdfPoint(at.x, at.y), pad = 2;
    const hit = [...list].reverse().find((a) => boxesOf(a).some(([x0, y0, x1, y1]) => px >= x0 - pad && px <= x1 + pad && py >= y0 - pad && py <= y1 + pad));
    if (hit) openAnnot(at.n, hit);
  });
  /** An annotation opened: who and when, its words to change, Delete. */
  async function openAnnot(n, a) {
    let out = null;
    const kind = a.subtype === 'Text' ? t('note') : a.subtype === 'Highlight' ? (a.contentsObj?.str ? t('comment') : t('highlight')) : a.subtype;
    const who = [a.titleObj?.str, a.modificationDate ? dateOf(a.modificationDate) : ''].filter(Boolean).join(' · ');
    const ta = h('sav-textarea', { label: t('comment_text'), value: a.contentsObj?.str || '', rows: 4, maxlength: 4000, autofocus });
    ta.addEventListener('keydown', (e) => e.stopPropagation());
    noteDialog({ title: kind + ' · ' + t('page_n', { n }), body: h('div.form', who ? h('p.muted.small', who) : null, ta),
      actions: [{ label: t('delete'), danger: true, icon: 'trash', run: () => { out = { del: true }; } }, { label: t('cancel') }, { label: t('save'), primary: true, run: () => { out = { text: String(ta.value || '').trim() }; } }],
      onclose: async () => {
        if (!out) return;
        await write(async (P, d) => {
          const m = /^(\d+)R(\d*)$/.exec(a.id || '');
          if (!m) throw new Error('no ref');
          const ref = P.PDFRef.of(+m[1], +(m[2] || 0)), dict = d.context.lookup(ref, P.PDFDict), page = d.getPage(n - 1);
          if (out.del) {
            const pop = dict.get(P.PDFName.of('Popup'));
            const annots = page.node.Annots();
            for (let i = annots.size() - 1; i >= 0; i--) { const r = annots.get(i); if (r instanceof P.PDFRef && (r.toString() === ref.toString() || (pop && r.toString() === pop.toString()))) annots.remove(i); }
            d.context.delete(ref);
            if (pop instanceof P.PDFRef) d.context.delete(pop);
          } else {
            if (out.text) dict.set(P.PDFName.of('Contents'), P.PDFHexString.fromText(out.text)); else dict.delete(P.PDFName.of('Contents'));
            dict.set(P.PDFName.of('M'), P.PDFString.fromDate(new Date()));
            if (out.text && !dict.get(P.PDFName.of('Popup'))) { const r = dict.lookup(P.PDFName.of('Rect'), P.PDFArray).asArray().map((x) => x.asNumber()); dict.set(P.PDFName.of('Popup'), popup(P, d, page, ref, r)); }
          }
          return n;
        });
      } }, ta);
  }
  const dateOf = (s) => { const x = /^D:(\d{4})(\d{2})?(\d{2})?(\d{2})?(\d{2})?/.exec(s || ''); return x ? new Date(+x[1], (+x[2] || 1) - 1, +x[3] || 1, +x[4] || 0, +x[5] || 0).toLocaleString() : ''; };

  // ------------------------------------------------------------- the side: the list of the notes
  const listPane = h('div.vnotes');
  let run = 0;
  async function refresh() {
    const me = ++run;
    put(listPane, skeleton('panel'));
    const all = [];
    for (let n = 1; n <= V.n; n++) {
      if (me !== run) return;
      let list = V.annots.get(n);
      if (!list) { try { const page = await V.doc.getPage(n); pageAnnots(n, await page.getAnnotations({ intent: 'display' })); list = V.annots.get(n); } catch { list = []; } }
      for (const a of list) all.push([n, a]);
    }
    if (me !== run) return;
    if (!all.length) { put(listPane, empty('message-square-text', t('no_notes'), t('no_notes_t'))); return; }
    put(listPane, h('div.vnl', all.map(([n, a]) => {
      const c = a.color ? `rgb(${a.color[0]} ${a.color[1]} ${a.color[2]})` : '#ffd84d';
      const kind = a.subtype === 'Text' ? t('note') : a.subtype === 'Highlight' ? (a.contentsObj?.str ? t('comment') : t('highlight')) : a.subtype;
      return h('button.vni', { type: 'button', onclick: () => { goToAnnot(n, a); if (mobile()) ctx.toggleSide(false); } },
        h('span.vni-c', { style: `--c:${c}` }, icon(a.subtype === 'Text' ? 'sticky-note' : a.contentsObj?.str ? 'message-square-text' : 'highlighter')),
        h('span.vni-t', h('b', kind + ' · ' + t('page_n', { n })), a.contentsObj?.str ? h('small', a.contentsObj.str) : null, a.titleObj?.str ? h('small.muted', a.titleObj.str) : null));
    })));
  }
  async function goToAnnot(n, a) {
    const page = await V.doc.getPage(n), vp = page.getViewport({ scale: V.scale }), r = a.rect || [0, 0, 0, 0];
    const [, y0] = vp.convertToViewportPoint(r[0], r[3]), [, y1] = vp.convertToViewportPoint(r[2], r[1]);
    ctx.goTo(n, { y: Math.max(0, Math.min(y0, y1) - 80) });
  }

  return {
    pageAnnots, list: listPane, refresh,
    hide() { bar.hidden = true; },
    destroy() { document.removeEventListener('selectionchange', onSel); offCtx?.(); bar.remove(); },
  };
}
