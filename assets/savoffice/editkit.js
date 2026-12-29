/**
 * SavOffice — what the editors of pictures and videos share (photoedit.js, videoedit.js): their window, their words in
 * two languages, their styles and their icons, so editing looks and works the same in SavPhotos, in SavDrive and in any
 * other app that opens them. Nothing here knows where a file is kept: the app gives the file and takes the result.
 *
 *   words(T)                      T: {key: [english, italian]} → tx(key, {name: value})
 *   el(tag, attrs, ...kids)       a node (on… attributes are listeners)
 *   win({title, cls, width, body, actions, onclose, errText})
 *                                 the window: actions [{label, icon, primary, run}]; an action without run closes it; run
 *                                 that returns false keeps it open, one that throws is shown in it (errText(e))
 *   ask(title, text, label, extra) a question: true when confirmed (extra: a node under the text, such as a switch)
 *   say(message, variant)         a short note at the edge of the screen
 *   blobOf(canvas, type, quality) the canvas as a file
 *   readAll(response, onProgress) the whole answer as a Blob, with its progress (received, total)
 */
import { ICONS } from './editicons.js';

export const IT = () => (document.documentElement.lang || navigator.language || 'en').startsWith('it');
export const words = (T) => (k, vars) => {
  let s = T[k] ? T[k][IT() ? 1 : 0] ?? T[k][0] : k;
  if (vars) for (const [a, b] of Object.entries(vars)) s = s.replaceAll('{' + a + '}', b);
  return s;
};
export const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (v !== null && v !== undefined && v !== false) n.setAttribute(k, v === true ? '' : v);
  }
  n.append(...kids.flat(3).filter((x) => x !== null && x !== undefined && x !== false));
  return n;
};
export const narrow = () => matchMedia('(max-width: 900px)').matches;

const tx = words({
  cancel: ['Cancel', 'Annulla'],
  failed: ['It did not work. Try again.', 'Non ha funzionato. Riprova.'],
});

const CSS = `
.so-ed-stage { position: relative; display: grid; place-items: center; min-height: 12rem; height: clamp(12rem, calc(100dvh - 27rem), 34rem); background: var(--sav-color-surface-2); border-radius: 14px; overflow: hidden; padding: .8rem; }
.so-ed-pic { position: relative; max-width: 100%; max-height: 100%; display: inline-block; line-height: 0; touch-action: none; }
.so-ed-pic.draw { cursor: crosshair; }
.so-ed-canvas { max-width: 100%; max-height: calc(clamp(12rem, calc(100dvh - 27rem), 34rem) - 1.6rem); display: block; }
.so-ed-crop { position: absolute; box-shadow: 0 0 0 9999px rgb(0 0 0 / .5); outline: 2px solid #fff; cursor: move; touch-action: none; background-image: linear-gradient(rgb(255 255 255 / .35) 1px, transparent 1px), linear-gradient(90deg, rgb(255 255 255 / .35) 1px, transparent 1px); background-size: 33.333% 33.333%; background-position: -1px -1px; }
.so-ed-h { position: absolute; width: 1.5rem; height: 1.5rem; border: 3px solid #fff; touch-action: none; }
.so-ed-h.nw { left: -4px; top: -4px; border-right: 0; border-bottom: 0; cursor: nwse-resize; } .so-ed-h.ne { right: -4px; top: -4px; border-left: 0; border-bottom: 0; cursor: nesw-resize; }
.so-ed-h.sw { left: -4px; bottom: -4px; border-right: 0; border-top: 0; cursor: nesw-resize; } .so-ed-h.se { right: -4px; bottom: -4px; border-left: 0; border-top: 0; cursor: nwse-resize; }
.so-ed-spin { position: absolute; }
.so-ed-tabs { display: flex; align-items: center; gap: .3rem; margin: .7rem 0 .5rem; flex-wrap: wrap; }
.so-ed-grow { flex: 1; min-width: 0; }
.so-ed-tools { min-height: 5.2rem; }
.so-ed-sliders { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .4rem 1.4rem; }
.so-ed-sliders.two { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.so-ed-row { display: grid; grid-template-columns: 1.2rem minmax(0, 1fr); align-items: center; gap: .6rem; color: var(--sav-color-text-muted); }
.so-ed-line { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; min-width: 0; }
.so-ed-line.apart { justify-content: space-between; }
.so-ed-stack { display: grid; gap: .7rem; }
.so-ed-filters { display: flex; gap: .6rem; overflow-x: auto; padding: .2rem .1rem .5rem; scrollbar-width: thin; }
.so-ed-filter { flex: 0 0 auto; display: grid; gap: .3rem; justify-items: center; padding: .25rem; border: 0; background: none; color: inherit; font: inherit; font-size: .8rem; border-radius: 12px; cursor: pointer; }
.so-ed-filter canvas { width: 4.6rem; height: 4.6rem; object-fit: cover; border-radius: 10px; display: block; outline: 2px solid transparent; outline-offset: 2px; background: var(--sav-color-surface-2); }
.so-ed-filter[aria-pressed="true"] canvas { outline-color: var(--sav-color-primary); }
.so-ed-filter[aria-pressed="true"] { color: var(--sav-color-primary); font-weight: 600; }
.so-ed-filter:focus-visible canvas { outline-color: var(--sav-color-focus, var(--sav-color-primary)); }
.so-ed-inks { display: flex; flex-wrap: wrap; align-items: center; gap: .35rem; }
.so-ed-any { border-radius: 10px; } .so-ed-any[data-on] { box-shadow: 0 0 0 2px var(--sav-color-primary); }
.so-ed-ink { width: 1.7rem; height: 1.7rem; border-radius: 50%; border: 2px solid var(--sav-color-surface, #fff); box-shadow: 0 0 0 1px var(--sav-color-border); padding: 0; cursor: pointer; }
.so-ed-ink[aria-pressed="true"] { box-shadow: 0 0 0 2px var(--sav-color-primary); }
.so-ed-note { display: grid; grid-template-columns: 1.1rem minmax(0, 1fr); gap: .5rem; align-items: start; margin: 0; font-size: .86rem; color: var(--sav-color-text-muted); }
.so-ed-note sav-icon { margin-top: .1rem; }
.so-ed-err { margin-top: .6rem; }
.so-ed-video { max-width: 100%; max-height: calc(clamp(12rem, calc(100dvh - 27rem), 34rem) - 1.6rem); display: block; border-radius: 8px; background: #000; }
.so-ed-trim { display: grid; gap: .5rem; }
.so-ed-track { position: relative; height: 2.6rem; border-radius: 10px; background: var(--sav-color-surface-2); touch-action: none; user-select: none; -webkit-user-select: none; }
.so-ed-sel { position: absolute; top: 0; bottom: 0; background: color-mix(in srgb, var(--sav-color-primary) 22%, transparent); border-block: 3px solid var(--sav-color-primary); }
.so-ed-knob { position: absolute; top: 0; bottom: 0; width: 1.1rem; margin-left: -.55rem; background: var(--sav-color-primary); border-radius: 6px; cursor: ew-resize; touch-action: none; display: grid; place-items: center; }
.so-ed-knob::before { content: ''; width: 2px; height: 1rem; border-radius: 2px; background: rgb(255 255 255 / .9); }
.so-ed-knob::after { content: ''; position: absolute; inset: -.5rem -.7rem; }
.so-ed-knob:focus-visible { outline: 2px solid var(--sav-color-focus, var(--sav-color-primary)); outline-offset: 2px; }
.so-ed-head { position: absolute; top: -3px; bottom: -3px; width: 2px; margin-left: -1px; background: var(--sav-color-text); pointer-events: none; border-radius: 2px; }
.so-ed-times { display: flex; flex-wrap: wrap; align-items: center; gap: .4rem .8rem; font-size: .86rem; color: var(--sav-color-text-muted); font-variant-numeric: tabular-nums; }
.so-ed-times b { color: var(--sav-color-text); }
.so-ed-work { display: grid; gap: .6rem; padding: .4rem 0; }
.so-ed-work p { margin: 0; }
@media (max-width: 900px) { .so-ed-sliders { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 600px) {
  .so-ed-sliders, .so-ed-sliders.two { grid-template-columns: minmax(0, 1fr); }
  .so-ed-stage { height: clamp(10rem, 32dvh, 22rem); } .so-ed-canvas, .so-ed-video { max-height: calc(clamp(10rem, 32dvh, 22rem) - 1.6rem); }
  .so-ed-tools.scroll { max-height: 11.5rem; overflow-y: auto; overscroll-behavior: contain; padding-right: .2rem; }
  .so-ed-tabs sav-button:not([data-on]) .so-ed-lbl { display: none; }
  .so-ed-tabs { flex-wrap: nowrap; }
  .so-ed-inks { order: 3; flex-basis: 100%; justify-content: space-between; }
  .so-ed-end { margin-left: auto; }
}
/* a phone on its side: the picture and, beside it, what changes it */
@media (max-height: 500px) and (min-width: 601px) {
  sav-dialog.so-ed::part(body) { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.3fr); grid-template-rows: auto minmax(0, 1fr); gap: 0 1rem; align-items: start; }
  .so-ed-stage { grid-row: 1 / -1; position: sticky; top: 0; min-height: 0; height: calc(100dvh - 12rem); } .so-ed-canvas, .so-ed-video { max-height: calc(100dvh - 13.6rem); }
  .so-ed-tabs { margin-top: 0; flex-wrap: nowrap; } .so-ed-tabs sav-button:not([data-on]) .so-ed-lbl { display: none; }
}
`;

let made = false;
function ready() {
  if (made) return;
  made = true;
  document.head.append(Object.assign(document.createElement('style'), { id: 'so-edit-css', textContent: CSS }));
  for (const [k, v] of Object.entries(ICONS)) window.Sav?.registerIcon?.(k, v);
}

export const say = (message, variant = 'primary') => window.Sav?.toast?.(message, { variant, placement: narrow() ? 'top-center' : 'bottom-start', duration: 4000 });
export const blobOf = (c, type, q) => new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('encode'))), type, q));

export function win({ title, cls = '', width = '60rem', body, actions = [], onclose, errText }) {
  ready();
  const d = el('sav-dialog', { class: 'so-ed ' + cls, label: title, style: `--width:min(${width}, calc(100vw - 2rem))`, 'sheet-on-mobile': true });
  const err = el('sav-alert', { variant: 'danger', hidden: true, class: 'so-ed-err' });
  d.append(...[body].flat().filter(Boolean), err);
  const buttons = [];
  let busy = false;
  for (const a of actions) {
    const b = el('sav-button', { slot: 'footer', icon: a.icon || null, variant: a.primary ? 'primary' : 'neutral', appearance: a.primary ? 'solid' : 'outline' }, a.label);
    b.addEventListener('click', async () => {
      if (!a.run) { d.hide(); return; } // closing stops what is running (onclose)
      if (busy) return;
      busy = true; b.loading = true; err.hidden = true;
      for (const x of buttons) if (x.run && x.b !== b) x.b.disabled = true;
      try { if ((await a.run()) !== false) d.hide(); } catch (e) {
        if (!e?.silent) { err.textContent = (errText && errText(e)) || tx('failed'); err.hidden = false; if (!errText?.(e)) console.error(e); }
      } finally { busy = false; b.loading = false; for (const x of buttons) x.b.disabled = false; }
    });
    buttons.push({ b, run: a.run });
    d.append(b);
  }
  document.body.append(d);
  d.addEventListener('sav-after-hide', (e) => { if (e.target !== d) return; d.remove(); onclose?.(); });
  customElements.whenDefined('sav-dialog').then(() => d.show());
  d.fail = (message) => { err.textContent = message; err.hidden = !message; };
  return d;
}

export const ask = (title, text, label, extra = null) => new Promise((res) => {
  let yes = false;
  win({ title, width: '27rem', body: extra ? el('div', { class: 'so-ed-ask', style: 'display: grid; gap: .9rem' }, el('p', { style: 'margin: 0' }, text), extra) : el('p', {}, text), actions: [{ label: tx('cancel') }, { label, primary: true, run: () => { yes = true; } }], onclose: () => res(yes) });
});

/** The whole answer of the server as a Blob: its pieces are joined every 32 MB, so a long video does not stay in memory twice. */
export async function readAll(res, onProgress, signal) {
  if (!res.ok) throw Object.assign(new Error('load'), { code: 'load' });
  const total = +res.headers.get('Content-Length') || 0, type = res.headers.get('Content-Type') || '', reader = res.body?.getReader();
  if (!reader) return res.blob();
  let parts = [], held = 0, got = 0;
  const done = [];
  for (;;) {
    if (signal?.aborted) { reader.cancel().catch(() => {}); throw Object.assign(new Error('aborted'), { code: 'aborted', silent: true }); }
    const { done: end, value } = await reader.read();
    if (end) break;
    parts.push(value); held += value.length; got += value.length;
    if (held >= 32 * 1048576) { done.push(new Blob(parts)); parts = []; held = 0; }
    onProgress?.(got, Math.max(total, got));
  }
  return new Blob([...done, ...parts], { type });
}
