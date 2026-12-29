/**
 * A PDF shown in a page of SavOffice (SavDrive's preview, the pages of its share links) with the engine of SavPdfs
 * (its pdf.js, ../../savpdfs/vendor), not with the viewer of the browser: the same pages, the same look, in every browser.
 *
 *   pdfView(src, { title }) -> an element (src: an address of this site, or the bytes as a Blob): a small bar (page n of N, − zoom +, fit the width) over the pages.
 *
 * The pages are placeholders of the right size; only the ones near the view are drawn, at the zoom of the moment and the
 * pixels of the screen, and the far ones are let go. Ctrl and the wheel (the trackpad's pinch too) zoom. When SavPdfs is
 * not on this server, the browser's viewer is used as before; a PDF with a password says to open it in SavPdfs.
 * DOM only, its own texts (by the language of the page), its own style.
 */

const TX = {
  en: { page: 'Page {n} of {m}', out: 'Zoom out', in: 'Zoom in', fit: 'Fit the width', loading: 'Opening the PDF…', locked: 'This PDF is protected by a password: open it in SavPdfs to read it.', bad: 'This PDF cannot be shown.' },
  it: { page: 'Pagina {n} di {m}', out: 'Riduci', in: 'Ingrandisci', fit: 'Adatta alla larghezza', loading: 'Apertura del PDF…', locked: 'Questo PDF è protetto da password: aprilo in SavPdfs per leggerlo.', bad: 'Questo PDF non si può mostrare.' },
};
const tr = (k, v = {}) => (TX[(document.documentElement.lang || 'en').slice(0, 2)] || TX.en)[k].replace(/\{(\w+)\}/g, (m, x) => v[x] ?? m);

const ICONS = { // Lucide (ISC)
  'so-pv-minus': '<path d="M5 12h14"/>',
  'so-pv-plus': '<path d="M5 12h14"/><path d="M12 5v14"/>',
  'so-pv-width': '<path d="M21 12H3"/><path d="m7 8-4 4 4 4"/><path d="m17 8 4 4-4 4"/>',
};
const CSS = `
.so-pv{display:flex;flex-direction:column;min-height:0;background:var(--sav-color-surface-2,#eef1f5);border-radius:12px;overflow:hidden}
.so-pv.pvpdf{background:var(--sav-color-surface-2,#eef1f5)}
.so-pv-bar{display:flex;align-items:center;gap:.25rem;padding:.3rem .5rem;background:var(--sav-color-surface,#fff);border-bottom:1px solid var(--sav-color-border,#dde3ea);font-size:.85rem}
.so-pv-bar .so-pv-count{color:var(--sav-color-text-muted);font-variant-numeric:tabular-nums;margin-right:auto;padding-left:.3rem}
.so-pv-bar .so-pv-zoom{min-width:3.2rem;text-align:center;font-variant-numeric:tabular-nums;color:var(--sav-color-text-muted)}
.so-pv-pages{flex:1;min-height:0;overflow:auto;padding:12px;display:flex;flex-direction:column;align-items:center;gap:12px;outline:none;overscroll-behavior:contain}
.so-pv-pages:focus-visible{box-shadow:inset 0 0 0 2px var(--sav-color-primary,#2563eb)}
.so-pv-page{position:relative;flex:none;background:#fff;box-shadow:0 1px 3px rgb(0 0 0 / .18);max-width:none}
.so-pv-page canvas{position:absolute;inset:0;width:100%;height:100%}
.so-pv-note{margin:auto;padding:1.5rem;text-align:center;color:var(--sav-color-text-muted);max-width:28rem}
`;

let lib = null, ready = false;
/** pdf.js of SavPdfs, with its worker (loaded once, when the first PDF is shown). */
async function pdfjs() {
  if (lib) return lib;
  const base = new URL('../../savpdfs/vendor/', import.meta.url);
  const L = await import(new URL('pdf.min.mjs', base).href);
  L.GlobalWorkerOptions.workerSrc = new URL('pdf.worker.min.mjs', base).href;
  return (lib = L);
}

function setup() {
  if (ready) return;
  ready = true;
  document.head.append(Object.assign(document.createElement('style'), { textContent: CSS }));
  for (const [k, v] of Object.entries(ICONS)) window.Sav?.registerIcon?.(k, v);
}

const el = (tag, cls, ...kids) => { const n = document.createElement(tag); if (cls) n.className = cls; n.append(...kids.filter((k) => k != null)); return n; };
const iconBtn = (name, label, onclick) => {
  const b = document.createElement('sav-button');
  Object.entries({ icon: name, label, title: label, size: 'sm', appearance: 'ghost', variant: 'neutral', square: '' }).forEach(([k, v]) => b.setAttribute(k, v));
  b.addEventListener('click', onclick);
  return b;
};

const KEEP = 10;      // pages drawn at most at once
const GAP = 12;
const MAX_PIXELS = 16e6;

/** The PDF at src, drawn by SavPdfs's engine. */
export function pdfView(src, { title = '' } = {}) {
  setup();
  const count = el('span', 'so-pv-count');
  const zoomTxt = el('span', 'so-pv-zoom');
  const pages = el('div', 'so-pv-pages', el('p', 'so-pv-note', tr('loading')));
  pages.tabIndex = 0;
  const box = el('div', 'so-pv pvpdf', el('div', 'so-pv-bar', count, iconBtn('so-pv-minus', tr('out'), () => zoomBy(1 / 1.25)), zoomTxt, iconBtn('so-pv-plus', tr('in'), () => zoomBy(1.25)), iconBtn('so-pv-width', tr('fit'), () => setZoom(1))), pages);
  box.setAttribute('role', 'document');
  if (title) box.setAttribute('aria-label', title);
  box.querySelector('.so-pv-bar').hidden = true;

  let doc = null, base = null, zoom = 1, slots = [], drawn = new Map(), seen = new Set(), io = null, ro = null, gone = false, lastW = 0;
  const pageW = () => Math.max(120, Math.min(pages.clientWidth - 2 * GAP, 1000)); // the width of a page at "fit the width"
  const close = () => { if (gone) return; gone = true; io?.disconnect(); ro?.disconnect(); clearInterval(watch); doc?.destroy(); };
  // the preview went away (another file, the window closed): let pdf.js and its worker go
  const watch = setInterval(() => { if (!box.isConnected && doc) close(); }, 4000);

  const fallback = () => { // no SavPdfs on this server: the browser's viewer, as before
    close();
    const f = el('iframe', 'pvpdf'); f.src = src instanceof Blob ? URL.createObjectURL(src) : src; f.title = title; f.style.cssText = 'border:0;width:100%;height:100%;flex:1;background:#fff';
    box.querySelector('.so-pv-bar').hidden = true;
    pages.replaceWith(f);
  };
  const note = (text) => { box.querySelector('.so-pv-bar').hidden = true; pages.replaceChildren(el('p', 'so-pv-note', text)); };

  /** Sizes of the placeholders at the zoom of now (a page not drawn yet takes the size of the first one). */
  const layout = () => {
    const w = pageW() * zoom;
    for (const s of slots) { const r = s.ratio || base.ratio; s.el.style.width = `${Math.round(w)}px`; s.el.style.height = `${Math.round(w * r)}px`; }
    zoomTxt.textContent = `${Math.round(zoom * 100)}%`;
  };
  const draw = async (i) => {
    const s = slots[i];
    if (!doc || gone || (drawn.get(i) === zoom)) return;
    drawn.set(i, zoom);
    const z = zoom;
    try {
      const page = await doc.getPage(i + 1);
      const vp1 = page.getViewport({ scale: 1 });
      if (!s.ratio) { s.ratio = vp1.height / vp1.width; layout(); }
      const cssW = pageW() * z, scale = cssW / vp1.width;
      let px = Math.min(window.devicePixelRatio || 1, 3);
      if (vp1.width * scale * px * vp1.height * scale * px > MAX_PIXELS) px = Math.sqrt(MAX_PIXELS / (vp1.width * scale * vp1.height * scale));
      const vp = page.getViewport({ scale: scale * px });
      const c = document.createElement('canvas');
      c.width = Math.floor(vp.width); c.height = Math.floor(vp.height);
      await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
      if (gone || zoom !== z || drawn.get(i) !== z) return;
      s.el.querySelector('canvas')?.remove();
      s.el.append(c);
      // too many drawn: the farthest from the view are let go (drawn again when they come back)
      if (drawn.size > KEEP) {
        const far = [...drawn.keys()].filter((k) => !seen.has(k)).sort((a, b) => Math.abs(b - i) - Math.abs(a - i));
        for (const k of far.slice(0, drawn.size - KEEP)) { slots[k].el.querySelector('canvas')?.remove(); drawn.delete(k); }
      }
    } catch { drawn.delete(i); }
  };
  const redrawSeen = () => { for (const i of seen) draw(i); };
  const current = () => {
    const top = pages.scrollTop + pages.clientHeight / 3;
    let n = 0;
    for (let i = 0; i < slots.length; i++) { if (slots[i].el.offsetTop <= top) n = i; else break; }
    count.textContent = tr('page', { n: n + 1, m: slots.length });
  };
  const setZoom = (z) => {
    if (!doc) return;
    // keep the same place of the document in view
    const at = pages.scrollHeight ? (pages.scrollTop + pages.clientHeight / 2) / pages.scrollHeight : 0;
    zoom = Math.min(5, Math.max(0.25, z));
    drawn.clear();
    for (const s of slots) s.el.querySelector('canvas')?.remove();
    layout();
    pages.scrollTop = at * pages.scrollHeight - pages.clientHeight / 2;
    requestAnimationFrame(() => { redrawSeen(); current(); });
  };
  const zoomBy = (f) => setZoom(Math.round(zoom * f * 100) / 100);

  (async () => {
    let L;
    try { L = await pdfjs(); } catch { return fallback(); }
    try {
      let from = src instanceof Blob ? { data: await src.arrayBuffer() } : { url: src };
      // SavOffice for iPhone, iPad and Mac: a protected PDF is opened with the ciphers of the system (savpdfs/assets/crypt.js)
      if (window.__savofficeIos) {
        const { clearPdf } = await import(new URL('../../savpdfs/assets/crypt.js', import.meta.url).href);
        try { from = { data: await clearPdf(new Uint8Array(from.data || await (await fetch(src)).arrayBuffer())) }; } catch (e) { if (/^pdf_/.test(e.code || '')) return note(tr('locked')); throw e; }
      }
      const task = L.getDocument({ ...from, isEvalSupported: false, enableXfa: false, disableRange: true, disableStream: true });
      let locked = false;
      task.onPassword = () => { locked = true; task.destroy(); };
      try { doc = await task.promise; } catch (e) { if (locked || e?.name === 'PasswordException') return note(tr('locked')); throw e; }
      if (gone) return doc.destroy();
      const first = (await doc.getPage(1)).getViewport({ scale: 1 });
      base = { ratio: first.height / first.width };
      slots = Array.from({ length: doc.numPages }, (_, i) => { const p = el('div', 'so-pv-page'); p.dataset.i = i; p.setAttribute('aria-label', tr('page', { n: i + 1, m: doc.numPages })); return { el: p, ratio: i === 0 ? base.ratio : 0 }; });
      pages.replaceChildren(...slots.map((s) => s.el));
      box.querySelector('.so-pv-bar').hidden = false;
      layout();
      lastW = pages.clientWidth;
      io = new IntersectionObserver((es) => {
        for (const e of es) { const i = +e.target.dataset.i; if (e.isIntersecting) { seen.add(i); draw(i); } else seen.delete(i); }
      }, { root: pages, rootMargin: '600px 0px' });
      slots.forEach((s) => io.observe(s.el));
      pages.addEventListener('scroll', current, { passive: true });
      // Ctrl and the wheel (the trackpad's pinch too): zoom
      pages.addEventListener('wheel', (e) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); zoomBy(e.deltaY < 0 ? 1.1 : 1 / 1.1); }, { passive: false });
      pages.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && (e.key === '+' || e.key === '=')) { e.preventDefault(); zoomBy(1.25); }
        else if ((e.ctrlKey || e.metaKey) && e.key === '-') { e.preventDefault(); zoomBy(1 / 1.25); }
        else if ((e.ctrlKey || e.metaKey) && e.key === '0') { e.preventDefault(); setZoom(1); }
      });
      // the window (or the dialog) changed width: the pages follow it
      ro = new ResizeObserver(() => { if (Math.abs(pages.clientWidth - lastW) > 4) { lastW = pages.clientWidth; setZoom(zoom); } });
      ro.observe(pages);
      current();
    } catch { if (!gone) note(tr('bad')); }
  })();
  return box;
}
