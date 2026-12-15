/**
 * Bars that stick below the top bar (the head of a page with its selection bar, in SavDrive, SavPhotos, SavReads): while
 * the page is scrolled under them they get the class so-stuck, a light shadow (the small shadow of SavComponents), so it
 * shows that something passes beneath. At the top of the page, nothing.
 *
 *   stuck('.dhead')    every element matching it, also the ones drawn later (the head is drawn again often)
 *
 * DOM only, its own style.
 */

const CSS = `.so-stuck{box-shadow:var(--sav-shadow);border-radius:14px;background:color-mix(in oklab,var(--sav-color-bg) 97%,transparent)!important;transition:box-shadow .15s ease}
.so-stuck .selbar{box-shadow:none}`;
const sels = new Set();
let queued = false;

/** Stuck: sticky, the page scrolled, and the element held at its sticky top (not lower, in its own place). */
const check = () => {
  queued = false;
  for (const s of sels) for (const el of document.querySelectorAll(s)) {
    const cs = getComputedStyle(el);
    const top = parseFloat(cs.top);
    const on = cs.position === 'sticky' && !Number.isNaN(top) && window.scrollY > 2 && el.getBoundingClientRect().top <= top + 1;
    if (el.classList.contains('so-stuck') !== on) el.classList.toggle('so-stuck', on);
  }
};
// at most once per frame; a timer too, for a page that draws no frames (in the background)
const queue = () => { if (!queued) { queued = true; requestAnimationFrame(() => queued && check()); setTimeout(() => queued && check(), 120); } };

export function stuck(selector) {
  if (!sels.size) {
    document.head.append(Object.assign(document.createElement('style'), { textContent: CSS }));
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', queue);
    // a head drawn again (another folder, a selection) is checked at once, not at the next scroll
    new MutationObserver(queue).observe(document.body, { childList: true, subtree: true });
  }
  sels.add(selector);
  queue();
}
