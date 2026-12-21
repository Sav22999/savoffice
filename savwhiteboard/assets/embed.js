/**
 * SavWhiteboard inside the other apps of SavOffice: «Insert media» (../../assets/savoffice/media.js) shows the boards of
 * the person, and a board inserted there stays linked to it (../../assets/savoffice/links.js): it is drawn again when the
 * board changes. Same site: the cookie of the session goes with every request to /savwhiteboard/.
 *
 *   boardsPanel(onpick, lang)   a grid of the boards; onpick({id, v, title, blob, width, height}) with the PNG
 *   boardPng(id)                that PNG for one board (twice its size, 3000 pixels at most): {id, v, title, blob, width, height}
 *   boardVersions()             Map id -> {v, title, gone} of the boards this person can open
 */
import { rasterize } from './files.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';

const BASE = new URL('../', import.meta.url).href; // the folder of SavWhiteboard, wherever the page is
const T = {
  none: ['No boards yet', 'Ancora nessuna lavagna'], none_t: ['Draw one in SavWhiteboard, then come back here.', 'Disegnane una in SavWhiteboard, poi torna qui.'],
  off: ['SavWhiteboard does not answer: sign in there and try again.', 'SavWhiteboard non risponde: accedi lì e riprova.'], open: ['Open SavWhiteboard', 'Apri SavWhiteboard'],
};
const tx = (k, lang) => T[k][String(lang || '').startsWith('it') ? 1 : 0];
// its drawing here: the app that shows the boards may not carry this icon (else fetched from the icon set, which the CSP blocks)
window.Sav?.registerIcon?.('pen-line', '<path d="M13 21h8"/><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/>');
const el = (tag, attrs = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (v !== null && v !== undefined && v !== false) n.setAttribute(k, v === true ? '' : v); } n.append(...kids.filter(Boolean)); return n; };
const get = (r, q = '') => fetch(BASE + 'api/?r=' + r + q, { credentials: 'same-origin', cache: 'no-store' }).then((x) => x.json());
const blobOf = (c) => new Promise((r) => c.toBlob(r, 'image/png'));

export async function boardPng(id) {
  const r = await get('wb.get', '&quiet=1&id=' + encodeURIComponent(id));
  if (!r.ok) throw Object.assign(new Error(r.error || 'server'), { code: r.error || 'server' });
  const c = await rasterize(r.board.list, r.board.settings, { max: 3000, scale: 2, base: BASE });
  return { id: r.board.id, v: r.board.version, title: r.board.title, blob: await blobOf(c), width: c.width, height: c.height };
}

export async function boardVersions() {
  const r = await get('wb.init');
  if (!r.ok) throw Object.assign(new Error(r.error || 'server'), { code: r.error || 'server' });
  return new Map([...(r.boards || []), ...(r.shared || [])].map((b) => [b.id, { v: b.version, title: b.title, gone: !!b.trashed }]));
}

/** A board never opened in the editor since it was made has no small picture yet: drawn here, when its card is seen. */
function later(id) {
  const box = el('div', { style: 'width:100%;height:100%;display:grid;place-items:center' }, el('sav-icon', { name: 'pen-line', style: 'font-size:1.6rem;color:#8a8f99' }));
  const io = new IntersectionObserver(async (es) => {
    if (!es.some((e) => e.isIntersecting)) return;
    io.disconnect();
    try {
      const r = await get('wb.get', '&quiet=1&id=' + encodeURIComponent(id));
      if (!r.ok || !r.board.list?.length) return;
      const c = await rasterize(r.board.list, r.board.settings, { max: 480, scale: 1, base: BASE });
      box.replaceChildren(el('img', { src: c.toDataURL('image/png'), alt: '', style: 'width:100%;height:100%;object-fit:contain' }));
    } catch { /* the icon stays */ }
  });
  io.observe(box);
  return box;
}

/** The shape of the grid while the boards come (skeleton.js), across all its columns. */
function shapeOfGrid() { const s = skeleton('cards', { head: false, n: 6 }); s.style.gridColumn = '1 / -1'; return s; }

export function boardsPanel(onpick, lang = document.documentElement.lang) {
  const grid = el('div', { style: 'display:grid;grid-template-columns:repeat(auto-fill,minmax(9rem,1fr));gap:.7rem;max-height:52vh;overflow:auto;padding:4px;min-height:6rem' }, shapeOfGrid());
  const empty = (k, t2) => grid.replaceChildren(el('sav-empty-state', { icon: 'pen-line', heading: tx(k, lang), text: t2 ? tx(t2, lang) : '', style: 'grid-column:1/-1' }, el('sav-button', { href: BASE, target: '_blank', appearance: 'outline', size: 'sm' }, tx('open', lang))));
  get('wb.init').then((r) => {
    if (!r.ok) return empty('off');
    const list = [...(r.boards || []), ...(r.shared || [])].filter((b) => !b.trashed && b.items > 0);
    if (!list.length) return empty('none', 'none_t');
    grid.replaceChildren(...list.map((b) => {
      const card = el('sav-card', { interactive: true, role: 'button', tabindex: 0, title: b.title, style: '--sav-radius-lg:12px;cursor:pointer' },
        el('div', { style: `aspect-ratio:16/10;display:grid;place-items:center;background:${/^#[0-9a-f]{6}$/i.test(b.bg) ? b.bg : '#fff'};border-radius:8px;overflow:hidden` }, b.thumb && /^data:image\//.test(b.thumb) ? el('img', { src: b.thumb, alt: '', style: 'width:100%;height:100%;object-fit:contain' }) : later(b.id)),
        el('div', { style: 'padding:.4rem .2rem 0;font-size:.85rem;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis' }, b.title));
      const go = async () => {
        if (card.dataset.busy) return;
        card.dataset.busy = 1; card.style.opacity = '.55';
        try { onpick(await boardPng(b.id)); } catch (e) { window.Sav?.toast?.(tx('off', lang), { variant: 'danger' }); console.warn(e); } finally { delete card.dataset.busy; card.style.opacity = ''; }
      };
      card.addEventListener('click', go);
      card.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
      return card;
    }));
  }).catch(() => empty('off'));
  return grid;
}
