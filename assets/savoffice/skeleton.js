/**
 * Loading skeletons: while a screen of an app loads, the shape of what is coming (its cards, rows, page or calendar) in
 * soft grey with a light sheen, instead of a spinner in the middle of an empty page. The same in every app of SavOffice;
 * made of sav-skeleton (SavComponents), so it follows the theme, the style and «reduce motion».
 *
 *   import { skeleton } from '../../assets/savoffice/skeleton.js';
 *   put(main, skeleton('cards'));                 a home: the title, the bar, a grid of cards
 *   put(list, skeleton('rows', { n: 6 }));         a list: rows with an icon and two lines
 *   put(root, skeleton('page'));                  a document or an editor: the bar and a sheet with text
 *   put(main, skeleton('calendar'));              a month
 *   put(root, skeleton('form'));                  a column of blocks (a form, a page to answer, a settings page)
 *   put(view, skeleton('table'));                 a sheet with columns
 *   put(root, skeleton('split'));                 a list beside the item open (mail, chats, podcasts)
 *   put(box, skeleton('panel'));                  a few lines: a dialog, a side panel, a small part of a page
 *
 * Options: n (how many cards, rows or blocks), head (false: without the title and the bar on top), label (what a screen
 * reader says; «Loading…» by default). The node has role="status" and aria-busy, so it is announced once, not read.
 */

const IT = () => (document.documentElement.lang || navigator.language || 'en').startsWith('it');

const CSS = `
.skel { display: grid; gap: 1.1rem; width: 100%; padding: 1rem 0; animation: skel-in .25s ease-out both; }
.skel.skel-panel { padding: .25rem 0; gap: .7rem; }
/* the whole page of an app (#app, empty until then): off the edges of the window, as wide as the apps' pages */
#app > .skel { max-width: 1680px; margin: 0 auto; padding: 1rem clamp(.8rem, 3vw, 2rem); }
@keyframes skel-in { from { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .skel { animation: none; } }
.skel sav-skeleton { height: .9rem; }
.skel .sk-line { height: .85rem; }
.skel .sk-title { height: 1.6rem; width: min(16rem, 55%); }
.skel .sk-head { display: flex; align-items: center; gap: .6rem; } .skel .sk-head .sk-title { flex: 0 1 auto; min-width: 0; }
.skel .sk-head .sk-grow { flex: 1; }
.skel .sk-btn { width: 6.5rem; height: 2.1rem; flex: none; }
.skel .sk-ico { width: 2.1rem; height: 2.1rem; flex: none; }
.skel .sk-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(13rem, 100%), 1fr)); gap: 1rem; }
.skel .sk-card { display: grid; gap: .55rem; padding: .7rem; border-radius: var(--sav-radius, 12px); box-shadow: inset 0 0 0 1px var(--sav-color-border, #0001); }
.skel .sk-thumb { height: 7.5rem; }
.skel .sk-rows { display: grid; }
.skel .sk-row { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: .9rem; padding: .75rem .25rem; border-top: 1px solid var(--sav-color-border, #0001); }
.skel .sk-row:first-child { border-top: 0; }
.skel .sk-row .sk-av { width: 2.4rem; height: 2.4rem; }
.skel .sk-two { display: grid; gap: .45rem; }
.skel .sk-end { width: 3.5rem; }
.skel .sk-sheet { width: min(100%, 50rem); margin: .5rem auto 0; padding: 2.2rem clamp(1rem, 5vw, 3.5rem); display: grid; gap: .8rem; border-radius: var(--sav-radius, 12px);
  box-shadow: inset 0 0 0 1px var(--sav-color-border, #0001); min-height: 60dvh; align-content: start; }
.skel .sk-sheet .sk-title { margin-bottom: .6rem; }
.skel .sk-tools { display: flex; gap: .45rem; flex-wrap: wrap; justify-content: center; }
.skel .sk-tools sav-skeleton { width: 2rem; height: 2rem; }
.skel .sk-month { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: .4rem; }
.skel .sk-month .sk-dow { height: .8rem; width: 60%; justify-self: center; }
.skel .sk-month .sk-day { height: clamp(3.2rem, 11dvh, 6.5rem); }
.skel .sk-col { width: min(100%, 44rem); margin: 0 auto; display: grid; gap: 1rem; }
.skel .sk-block { display: grid; gap: .65rem; padding: 1.1rem; border-radius: var(--sav-radius, 12px); box-shadow: inset 0 0 0 1px var(--sav-color-border, #0001); }
.skel .sk-banner { height: 7rem; }
.skel .sk-field { height: 2.5rem; }
.skel .sk-table { display: grid; grid-template-columns: 2.5rem repeat(6, minmax(0, 1fr)); gap: 1px; border-radius: var(--sav-radius-sm, 8px); overflow: hidden; }
.skel .sk-table sav-skeleton { height: 1.9rem; --sav-radius-sm: 0; }
.skel .sk-split { display: grid; grid-template-columns: minmax(14rem, 22rem) minmax(0, 1fr); gap: 1.2rem; min-height: 60dvh; }
.skel .sk-split .sk-pane { display: grid; gap: .8rem; align-content: start; padding: 1rem; border-radius: var(--sav-radius, 12px); box-shadow: inset 0 0 0 1px var(--sav-color-border, #0001); }
@media (max-width: 720px) {
  .skel .sk-split { grid-template-columns: 1fr; } .skel .sk-split .sk-pane:last-child { display: none; }
  .skel .sk-table { grid-template-columns: 2rem repeat(3, minmax(0, 1fr)); } .skel .sk-table .sk-wide { display: none; }
  .skel .sk-month .sk-day { height: 3rem; }
}
`;

let styled = false;
function style() {
  if (styled) return;
  styled = true;
  const s = document.createElement('style');
  s.dataset.savoffice = 'skeleton';
  s.textContent = CSS;
  document.head.append(s);
}

/** one sav-skeleton: class, width (a CSS length) and shape */
function bone(cls = 'sk-line', width = '', shape = '') {
  const b = document.createElement('sav-skeleton');
  b.className = cls;
  if (width) b.style.width = width;
  if (shape) b.setAttribute('shape', shape);
  return b;
}
function box(cls, ...kids) {
  const d = document.createElement('div');
  d.className = cls;
  d.append(...kids.flat().filter(Boolean));
  return d;
}
// widths that look like text: never the same twice in a row
const W = ['92%', '78%', '96%', '64%', '88%', '71%', '83%', '58%', '90%', '68%'];
const lines = (n, from = 0) => Array.from({ length: n }, (_, i) => bone('sk-line', W[(i + from) % W.length]));
const head = () => box('sk-head', bone('sk-title'), box('sk-grow'), bone('sk-btn', '', 'rect'), bone('sk-ico', '', 'circle'));

const KINDS = {
  cards: (n = 8) => [box('sk-cards', Array.from({ length: n }, (_, i) => box('sk-card', bone('sk-thumb', '', 'rect'), bone('sk-line', W[i % W.length]), bone('sk-line', '45%'))))],
  rows: (n = 8) => [box('sk-rows', Array.from({ length: n }, (_, i) => box('sk-row', bone('sk-av', '', 'circle'), box('sk-two', bone('sk-line', ['62%', '48%', '70%', '55%'][i % 4]), bone('sk-line', ['34%', '41%', '28%'][i % 3])), bone('sk-line sk-end'))))],
  page: (n = 11) => [box('sk-tools', Array.from({ length: 9 }, () => bone('', '', 'rect'))), box('sk-sheet', bone('sk-title'), lines(n))],
  calendar: () => [box('sk-month', Array.from({ length: 7 }, () => bone('sk-dow')), Array.from({ length: 35 }, () => bone('sk-day', '', 'rect')))],
  form: (n = 3) => [box('sk-col', bone('sk-banner', '', 'rect'), Array.from({ length: n }, (_, i) => box('sk-block', bone('sk-line', ['55%', '40%', '62%'][i % 3]), bone('sk-line', '80%'), bone('sk-field', '', 'rect'))))],
  table: (n = 14) => [box('sk-table', Array.from({ length: n * 7 }, (_, i) => bone(i % 7 > 3 ? 'sk-wide' : '', '', 'rect')))],
  split: (n = 7) => [box('sk-split', box('sk-pane', Array.from({ length: n }, (_, i) => box('sk-row', bone('sk-av', '', 'circle'), box('sk-two', bone('sk-line', ['70%', '52%', '64%'][i % 3]), bone('sk-line', '38%')), null))), box('sk-pane', bone('sk-title'), lines(9, 3)))],
  panel: (n = 4) => lines(n, 2),
};
const WITH_HEAD = new Set(['cards', 'rows', 'calendar', 'table']);

/**
 * The skeleton of a screen. kind: cards | rows | page | calendar | form | table | split | panel.
 * { n, head, label }: see the top of this file.
 */
export function skeleton(kind = 'cards', { n, head: withHead = WITH_HEAD.has(kind), label } = {}) {
  style();
  const make = KINDS[kind] || KINDS.cards;
  const el = box('skel skel-' + (KINDS[kind] ? kind : 'cards'), withHead ? head() : null, make(n));
  el.setAttribute('role', 'status');
  el.setAttribute('aria-busy', 'true');
  el.setAttribute('aria-label', label || (IT() ? 'Caricamento…' : 'Loading…'));
  return el;
}
