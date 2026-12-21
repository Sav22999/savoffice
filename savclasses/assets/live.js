/**
 * A class open, kept up to date while several people are on it (as a board of SavWhiteboard, wb.poll): every few seconds
 * the page asks the server the revision of the class (api cls.poll: it grows at every change, a post, a comment, a piece of
 * work handed in, a grade, its people), more often when somebody else is on it too; when it changed, the page is drawn
 * again where it was (the same section, the same place on the page, the same panel open). Not while the person is in the
 * middle of something the page would lose (a window open, words written and not sent): then as soon as they are done.
 * The teachers also see which other teachers are on the class now.
 *
 *   const stop = live(cid, rev, { onHere: (people) => …, root });      in a screen; stop() when it leaves
 *   keep(sp)                                                          after the screen is drawn: back where it was
 */
import { S, api } from './store.js';

/** This window, among the others of the same person (another tab, another device). */
const client = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');

/** The fields written since the screen was drawn (a press on Send or Save empties or reloads them). */
const written = new Set();
addEventListener('input', (e) => { const f = e.composedPath?.().find((x) => /^(sav-textarea|sav-input|sav-number-input|textarea|input)$/.test(x.localName || '')); if (f) written.add(f); }, true);

/** Whether the person is in the middle of something a new drawing of the page would lose. */
export function idle() {
  if (document.querySelector('sav-dialog[open]')) return false;
  for (const f of written) {
    if (!f.isConnected) { written.delete(f); continue; }
    if (String(f.value ?? '').trim() !== '') return false;
  }
  return true;
}

/**
 * Asks the news of the class $cid now and then (the first time at once, so the others know this window is open). o.onHere(teachers
 * on it, without this person): who to show in the bar; o.onChange(): the page drawn again (by default, where it was).
 * Returns stop().
 */
export function live(cid, rev, o = {}) {
  let timer = 0, stopped = false, asking = false, changed = false, quick = false;
  written.clear();
  const tick = async () => {
    clearTimeout(timer);
    if (stopped) return;
    if (!document.hidden && navigator.onLine && !asking && !changed) {
      asking = true;
      try {
        const r = await api('cls.poll', { cid, client });
        if (stopped) return;
        quick = r.windows > 1;
        o.onHere?.((r.here || []).filter((p) => p.id !== S.user?.id));
        if (r.rev !== rev) changed = true;
      } catch (e) {
        // out of the class, or the class suspended, while it was open: drawn again, it says so
        if (e.code === 'not_found' || e.code === 'cls_suspended') changed = true;
      } finally { asking = false; }
    }
    if (stopped) return;
    if (changed && idle()) { stop(); (o.onChange || redraw)(); return; }
    timer = setTimeout(tick, changed ? 1500 : quick ? 2500 : 8000);
  };
  const onShow = () => { if (!document.hidden) tick(); };
  document.addEventListener('visibilitychange', onShow);
  function stop() { stopped = true; clearTimeout(timer); document.removeEventListener('visibilitychange', onShow); }
  timer = setTimeout(tick, 300);
  return stop;
}

/** The page drawn again by its address, remembering where it was (keep() puts it back). */
export function redraw() {
  const desk = document.querySelector('.space .desk');
  S.keep = { hash: location.hash, top: desk ? desk.scrollTop : 0, y: scrollY, panel: S.panel || null };
  dispatchEvent(new HashChangeEvent('hashchange'));
}

/** After a screen of a class is drawn: the same place on the page and the same panel open as before a live update. */
export function keep(sp) {
  const k = S.keep;
  S.keep = null;
  if (!k || k.hash !== location.hash) return;
  if (k.panel && sp?.openPanel) sp.openPanel(k.panel);
  const desk = sp?.frame?.querySelector('.desk');
  if (desk) desk.scrollTop = k.top;
  scrollTo(0, k.y);
}
