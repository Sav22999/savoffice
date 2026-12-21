/**
 * SavScores inside the other apps of SavOffice: the «Insert media» window (../../assets/savoffice/media.js) of SavDocuments,
 * SavPresentations, SavBooks, SavNotebooks, SavWhiteboard and the others imports this file (../../savscores/assets/embed.js),
 * and so does the module that keeps what was inserted linked (../../assets/savoffice/links.js). It lists the scores of the
 * person (sc.init: same site, the cookie of the session goes with every request to /savscores/) and turns the one picked
 * into a PNG of its first page, engraved by the same code as the app. Nothing of the app that imports it is used: plain DOM
 * and SavComponents.
 *
 *   scoresPanel(onpick, lang)   a grid of the scores; onpick({id, v, title, blob, width, height}) with the PNG
 *   scoreVersions()             Map id -> {v, title, gone}: to know when a linked score changed
 *   scorePng(id)                the PNG of the first page of one score, now
 *   pickScore(lang)             the same grid in a dialog; resolves {id, v, title, blob, width, height} or null
 */
import { pngOf } from './files.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';

const BASE = new URL('../', import.meta.url).href; // the folder of SavScores, wherever the page is
const T = {
  title: ['Insert a score', 'Inserisci uno spartito'], none: ['No scores yet', 'Ancora nessuno spartito'], none_t: ['Write one in SavScores, then come back here.', 'Scrivine uno in SavScores, poi torna qui.'],
  off: ['SavScores does not answer: sign in there and try again.', 'SavScores non risponde: accedi lì e riprova.'], open: ['Open SavScores', 'Apri SavScores'], cancel: ['Cancel', 'Annulla'],
  hint: ['The first page of the score stays linked to SavScores: when you change it there, it is drawn again here too.', 'La prima pagina dello spartito resta collegata a SavScores: quando lo modifichi lì, si ridisegna anche qui.'],
};
const tx = (k, lang) => T[k][lang === 'it' ? 1 : 0];
/** The picture of its empty state, drawn here: the app that shows the scores may not carry this icon, and one it lacks is
 * fetched from the icon set of SavComponents, which the CSP blocks (an empty tile). Registered when it is needed. */
const art = () => { window.Sav?.registerIcon?.('file-music', '<path d="M11.65 22H18a2 2 0 0 0 2-2V8a2.4 2.4 0 0 0-.706-1.706l-3.588-3.588A2.4 2.4 0 0 0 14 2H6a2 2 0 0 0-2 2v10.35"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M8 20v-7l3 1.474"/><circle cx="6" cy="20" r="2"/>'); return 'file-music'; };
const el = (tag, attrs = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (v !== null && v !== undefined && v !== false) n.setAttribute(k, v === true ? '' : v); } n.append(...kids.filter(Boolean)); return n; };
const get = (r, q = '') => fetch(BASE + 'api/?r=' + r + q, { credentials: 'same-origin', cache: 'no-store' }).then((x) => x.json());
const fail = (r) => Object.assign(new Error(r.error || 'server'), { code: r.error || 'server' });

/** The PNG of the first page of one score of the account, down to its last staff (2000 pixels wide). */
export async function scorePng(id) {
  const r = await get('sc.get', '&quiet=1&id=' + encodeURIComponent(id));
  if (!r.ok) throw fail(r);
  const d = { title: r.score.title, settings: r.score.settings, items: r.score.list };
  const g = await pngOf(d, { base: BASE, width: 2000, trim: true });
  return { id: r.score.id, v: r.score.version, title: d.title, blob: g.blob, width: g.width, height: g.height };
}

/** Map id -> {v, title, gone} of the scores of this person: what «linked» objects in other apps compare with (links.js). */
export async function scoreVersions() {
  const r = await get('sc.init');
  if (!r.ok) throw fail(r);
  return new Map((r.scores || []).map((d) => [d.id, { v: d.version, title: d.title, gone: !!d.trashed }]));
}

/** A score never opened in the editor since it was made has no small picture yet: drawn here, when its card is seen. */
function later(id) {
  const box = el('div', { style: 'width:100%;height:100%;display:grid;place-items:center' }, el('sav-icon', { name: 'file-music', style: 'font-size:1.6rem;color:#8a8f99' }));
  const io = new IntersectionObserver(async (es) => {
    if (!es.some((e) => e.isIntersecting)) return;
    io.disconnect();
    try {
      const r = await get('sc.get', '&quiet=1&id=' + encodeURIComponent(id));
      if (!r.ok) return;
      const g = await pngOf({ title: r.score.title, settings: r.score.settings, items: r.score.list }, { base: BASE, width: 480, trim: true });
      box.replaceChildren(el('img', { src: URL.createObjectURL(g.blob), alt: '', style: 'width:100%;height:100%;object-fit:cover;object-position:top' }));
    } catch { /* the icon stays */ }
  });
  io.observe(box);
  return box;
}

/** The shape of the grid while the scores come (skeleton.js), across all its columns. */
function shapeOfGrid() { const s = skeleton('cards', { head: false, n: 6 }); s.style.gridColumn = '1 / -1'; return s; }

export function scoresPanel(onpick, lang = document.documentElement.lang) {
  const grid = el('div', { class: 'sc-embed', style: 'display:grid;grid-template-columns:repeat(auto-fill,minmax(9rem,1fr));gap:.7rem;max-height:52vh;overflow:auto;padding:4px;min-height:6rem' }, shapeOfGrid());
  const empty = (k, t2) => grid.replaceChildren(el('sav-empty-state', { icon: art(), heading: tx(k, lang), text: t2 ? tx(t2, lang) : '', style: 'grid-column:1/-1' }, el('sav-button', { href: BASE, target: '_blank', appearance: 'outline', size: 'sm' }, tx('open', lang))));
  get('sc.init').then((r) => {
    if (!r.ok) return empty('off');
    const list = (r.scores || []).filter((d) => !d.trashed);
    if (!list.length) return empty('none', 'none_t');
    grid.replaceChildren(...list.map((d) => {
      const card = el('sav-card', { interactive: true, role: 'button', tabindex: 0, title: d.title, style: '--sav-radius-lg:12px;cursor:pointer' },
        el('div', { style: 'aspect-ratio:16/10;display:grid;place-items:center;background:#fff;border-radius:8px;overflow:hidden' }, d.thumb && /^data:image\//.test(d.thumb) ? el('img', { src: d.thumb, alt: '', style: 'width:100%;height:100%;object-fit:cover;object-position:top' }) : later(d.id)),
        el('div', { style: 'padding:.4rem .2rem 0;font-size:.85rem;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis' }, d.title));
      const go = async () => {
        if (card.dataset.busy) return;
        card.dataset.busy = 1; card.style.opacity = '.55';
        try { onpick(await scorePng(d.id)); } catch (e) { window.Sav?.toast?.(tx('off', lang), { variant: 'danger' }); console.warn(e); } finally { delete card.dataset.busy; card.style.opacity = ''; }
      };
      card.addEventListener('click', go);
      card.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
      return card;
    }));
  }).catch(() => empty('off'));
  return grid;
}

export function pickScore(lang = document.documentElement.lang) {
  return new Promise((resolve) => {
    let out = null;
    const d = el('sav-dialog', { label: tx('title', lang), style: '--width:min(46rem, calc(100vw - 2rem))', 'sheet-on-mobile': true });
    d.append(scoresPanel((x) => { out = x; d.hide(); }, lang), el('p', { style: 'color:var(--sav-color-text-muted);font-size:.85rem;margin:.6rem 0 0' }, tx('hint', lang)),
      el('sav-button', { slot: 'footer', appearance: 'outline', onclick: () => d.hide() }, tx('cancel', lang)));
    d.addEventListener('sav-after-hide', (e) => { if (e.target !== d) return; d.remove(); resolve(out); });
    document.body.append(d);
    customElements.whenDefined('sav-dialog').then(() => d.show());
  });
}
