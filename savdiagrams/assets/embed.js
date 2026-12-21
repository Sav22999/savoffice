/**
 * SavDiagrams inside the other apps of SavOffice: "Insert a diagram" of SavDocuments and SavPresentations import this file
 * (../../savdiagrams/assets/embed.js). It lists the diagrams of the person (dg.init: same site, the cookie of the session
 * goes with every request to /savdiagrams/) and turns the one picked into a PNG drawn by the same renderer as the app
 * (shapes.js, with its fonts). Nothing of the app that imports it is used: plain DOM and SavComponents.
 *
 *   diagramsPanel(onpick, lang)  a grid of the diagrams; onpick({id, v, title, blob, width, height}) with the PNG
 *   diagramVersions()            Map id -> {v, title, gone}: to know when a linked diagram changed
 *   pickDiagram(lang)            the same grid in a dialog; resolves {title, blob, width, height} or null
 */
import { pngOf, rasterize } from './files.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';

const BASE = new URL('../', import.meta.url).href; // the folder of SavDiagrams, wherever the page is
const T = {
  title: ['Insert a diagram', 'Inserisci un diagramma'], none: ['No diagrams yet', 'Ancora nessun diagramma'], none_t: ['Draw one in SavDiagrams, then come back here.', 'Disegnane uno in SavDiagrams, poi torna qui.'],
  off: ['SavDiagrams does not answer: sign in there and try again.', 'SavDiagrams non risponde: accedi lì e riprova.'], open: ['Open SavDiagrams', 'Apri SavDiagrams'], cancel: ['Cancel', 'Annulla'],
  hint: ['The diagram stays linked to SavDiagrams: when you change it there, it is drawn again here too.', 'Il diagramma resta collegato a SavDiagrams: quando lo modifichi lì, si ridisegna anche qui.'],
};
const tx = (k, lang) => T[k][lang === 'it' ? 1 : 0];
/** The picture of its empty state, drawn here: the app that shows the diagrams may not carry this icon, and one it lacks is
 * fetched from the icon set of SavComponents, which the CSP blocks (an empty tile). Registered when it is needed. */
const art = () => { window.Sav?.registerIcon?.('workflow', '<rect width="8" height="8" x="3" y="3" rx="2"/><path d="M7 11v4a2 2 0 0 0 2 2h4"/><rect width="8" height="8" x="13" y="13" rx="2"/>'); return 'workflow'; };
const el = (tag, attrs = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (v !== null && v !== undefined && v !== false) n.setAttribute(k, v === true ? '' : v); } n.append(...kids.filter(Boolean)); return n; };
const get = (r, q = '') => fetch(BASE + 'api/?r=' + r + q, { credentials: 'same-origin', cache: 'no-store' }).then((x) => x.json());

/** The PNG of one diagram of the account (twice its size, at most 3000 pixels on its longest side). */
export async function diagramPng(id) {
  const r = await get('dg.get', '&quiet=1&id=' + encodeURIComponent(id));
  if (!r.ok) throw Object.assign(new Error(r.error || 'server'), { code: r.error || 'server' });
  const d = { title: r.diagram.title, settings: r.diagram.settings, items: r.diagram.list };
  return { id: r.diagram.id, v: r.diagram.version, title: d.title, ...(await pngOf(d, { base: BASE, max: 3000, scale: 2 })) };
}

/** Map id -> {v, title, gone} of the diagrams of this person: what «linked» objects in other apps compare with (../../assets/savoffice/links.js). */
export async function diagramVersions() {
  const r = await get('dg.init');
  if (!r.ok) throw Object.assign(new Error(r.error || 'server'), { code: r.error || 'server' });
  return new Map((r.diagrams || []).map((d) => [d.id, { v: d.version, title: d.title, gone: !!d.trashed }]));
}

/** A diagram never opened in the editor since it was made has no small picture yet: drawn here, when its card is seen. */
function later(id) {
  const box = el('div', { style: 'width:100%;height:100%;display:grid;place-items:center' }, el('sav-icon', { name: 'workflow', style: 'font-size:1.6rem;color:#8a8f99' }));
  const io = new IntersectionObserver(async (es) => {
    if (!es.some((e) => e.isIntersecting)) return;
    io.disconnect();
    try {
      const r = await get('dg.get', '&quiet=1&id=' + encodeURIComponent(id));
      if (!r.ok || !r.diagram.list?.length) return;
      const c = await rasterize(r.diagram.list, r.diagram.settings, { max: 480, scale: 1, base: BASE });
      box.replaceChildren(el('img', { src: c.toDataURL('image/png'), alt: '', style: 'width:100%;height:100%;object-fit:contain' }));
    } catch { /* the icon stays */ }
  });
  io.observe(box);
  return box;
}

/** The shape of the grid while the diagrams come (skeleton.js), across all its columns. */
function shapeOfGrid() { const s = skeleton('cards', { head: false, n: 6 }); s.style.gridColumn = '1 / -1'; return s; }

export function diagramsPanel(onpick, lang = document.documentElement.lang) {
  const grid = el('div', { class: 'dg-embed', style: 'display:grid;grid-template-columns:repeat(auto-fill,minmax(9rem,1fr));gap:.7rem;max-height:52vh;overflow:auto;padding:4px;min-height:6rem' }, shapeOfGrid());
  const empty = (k, t2) => grid.replaceChildren(el('sav-empty-state', { icon: art(), heading: tx(k, lang), text: t2 ? tx(t2, lang) : '', style: 'grid-column:1/-1' }, el('sav-button', { href: BASE, target: '_blank', appearance: 'outline', size: 'sm' }, tx('open', lang))));
  get('dg.init').then((r) => {
    const list = (r.diagrams || []).filter((d) => !d.trashed && d.items > 0);
    if (!r.ok) return empty('off');
    if (!list.length) return empty('none', 'none_t');
    grid.replaceChildren(...list.map((d) => {
      const card = el('sav-card', { interactive: true, role: 'button', tabindex: 0, title: d.title, style: '--sav-radius-lg:12px;cursor:pointer' },
        el('div', { style: `aspect-ratio:16/10;display:grid;place-items:center;background:${/^#[0-9a-f]{6}$/i.test(d.bg) ? d.bg : '#fff'};border-radius:8px;overflow:hidden` }, d.thumb && /^data:image\//.test(d.thumb) ? el('img', { src: d.thumb, alt: '', style: 'width:100%;height:100%;object-fit:contain' }) : later(d.id)),
        el('div', { style: 'padding:.4rem .2rem 0;font-size:.85rem;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis' }, d.title));
      const go = async () => {
        if (card.dataset.busy) return;
        card.dataset.busy = 1; card.style.opacity = '.55';
        try { onpick(await diagramPng(d.id)); } catch (e) { window.Sav?.toast?.(tx('off', lang), { variant: 'danger' }); console.warn(e); } finally { delete card.dataset.busy; card.style.opacity = ''; }
      };
      card.addEventListener('click', go);
      card.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
      return card;
    }));
  }).catch(() => empty('off'));
  return grid;
}

export function pickDiagram(lang = document.documentElement.lang) {
  return new Promise((resolve) => {
    let out = null;
    const d = el('sav-dialog', { label: tx('title', lang), style: '--width:min(46rem, calc(100vw - 2rem))', 'sheet-on-mobile': true });
    d.append(diagramsPanel((x) => { out = x; d.hide(); }, lang), el('p', { style: 'color:var(--sav-color-text-muted);font-size:.85rem;margin:.6rem 0 0' }, tx('hint', lang)),
      el('sav-button', { slot: 'footer', appearance: 'outline', onclick: () => d.hide() }, tx('cancel', lang)));
    d.addEventListener('sav-after-hide', (e) => { if (e.target !== d) return; d.remove(); resolve(out); });
    document.body.append(d);
    customElements.whenDefined('sav-dialog').then(() => d.show());
  });
}
