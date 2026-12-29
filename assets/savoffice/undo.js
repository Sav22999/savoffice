/**
 * Undo in the apps of SavOffice, the same everywhere. What was just done is said by a message with «Undo»; the last
 * actions stay in «Recent actions», where each can be taken back on its own; ⌘/Ctrl+Z takes back the last one.
 * Only for this visit (a reload starts again). Something that cannot be taken back (deleted for ever) is listed
 * without the button. If an action cannot be undone any more (the thing is gone, changed meanwhile), the error says so.
 * DOM only, its own words (by <html lang>), icons and style.
 *
 *   import { did, undoSetup, undoKeys, historyDialog, HISTORY_ICON } from '../../assets/savoffice/undo.js';
 *   undoSetup({ toast, fail })     optional: the app's own message (msg, variant, opt) and error handler (err)
 *   did('Moved to the trash', async () => { await api('restore', …); reload(); }, { variant: 'neutral', icon: 'trash-2' })
 *   did('Deleted for ever', null)  listed, cannot be undone
 *   undoKeys(() => onTheList)      ⌘/Ctrl+Z, only while the function says so (never in a field or an editor)
 *   iconBtn(HISTORY_ICON, undoText('history'), historyDialog)    the button of «Recent actions», in the app's own style
 */
const IT = () => (document.documentElement.lang || navigator.language || 'en').startsWith('it');
const T = {
  undo: ['Undo', 'Annulla'],
  history: ['Recent actions', 'Azioni recenti'],
  none: ['Nothing done yet in this visit.', 'Ancora nulla in questa visita.'],
  note: ['Each one can be undone on its own; ⌘/Ctrl+Z undoes the last. The list starts again when the page is reloaded.', 'Ognuna si può annullare da sola; ⌘/Ctrl+Z annulla l’ultima. L’elenco riparte quando ricarichi la pagina.'],
  note_app: ['Each one can be undone on its own. The list starts again when the app is opened again.', 'Ognuna si può annullare da sola. L’elenco riparte quando riapri l’app.'],
  undone: ['Undone: {what}', 'Annullato: {what}'],
  undone_s: ['undone', 'annullata'],
  never: ['cannot be undone', 'non si può annullare'],
  close: ['Close', 'Chiudi'],
  now: ['just now', 'adesso'],
  min: ['{n} min ago', '{n} min fa'],
  failed: ['It could not be undone.', 'Non è stato possibile annullarlo.'],
};
/** The words of this module, for the app (e.g. the label of its button: undoText('history')). */
export const undoText = (k, v = {}) => (T[k === 'note' && document.documentElement.dataset.installed ? 'note_app' : k]?.[IT() ? 1 : 0] || k).replace(/\{(\w+)\}/g, (_, x) => v[x] ?? '');
const tx = undoText;

export const HISTORY_ICON = 'so-history';
const ICONS = {
  'so-history': '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
  'so-undo': '<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/>',
  'so-done': '<path d="M20 6 9 17l-5-5"/>',
};
const CSS = `.so-un-rows{display:grid;gap:.1rem;max-height:min(60vh,28rem);overflow:auto;margin:0 -.3rem}
.so-un-row{display:flex;align-items:center;gap:.7rem;padding:.5rem .3rem}.so-un-row+.so-un-row{border-top:1px solid var(--sav-color-border,#e3e6ea)}
.so-un-txt{display:grid;flex:1;min-width:0;line-height:1.3}.so-un-txt b{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.so-un-txt small,.so-un-note,.so-un-none{color:var(--sav-color-text-muted,#667)}.so-un-txt small{font-size:.8rem}.so-un-note{font-size:.85rem;margin:.8rem 0 0}
.so-un-ic{width:2rem;height:2rem;flex:none;display:grid;place-items:center;border-radius:50%;background:var(--sav-color-surface-2,#f1f3f5);color:var(--sav-color-text-muted,#667)}
.so-un-row.undone b{text-decoration:line-through;color:var(--sav-color-text-muted,#667);font-weight:500}
sav-alert[toast] .so-un-btn{margin:.3rem 0 0 .9rem;vertical-align:middle}`;

const el = (tag, attrs = {}, ...kids) => {
  if (typeof attrs === 'string' || attrs instanceof Node || Array.isArray(attrs)) { kids.unshift(attrs); attrs = {}; }
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
    else if (v !== null && v !== undefined && v !== false) n.setAttribute(k, v === true ? '' : v);
  }
  n.append(...kids.flat().filter((x) => x !== null && x !== undefined && x !== false));
  return n;
};
const icon = (name) => el('sav-icon', { name, 'aria-hidden': 'true' });
let ready = false;
function setup() {
  if (ready) return;
  ready = true;
  document.head.append(Object.assign(document.createElement('style'), { id: 'so-un-css', textContent: CSS }));
  for (const [k, v] of Object.entries(ICONS)) window.Sav?.registerIcon?.(k, v);
}

const LOG = []; // newest first
const MAX = 30;
const watchers = new Set();
const changed = () => watchers.forEach((f) => f());
const cfg = {
  toast: (msg, variant = 'primary', opt = {}) => window.Sav?.toast?.(msg, { variant, placement: 'bottom-start', duration: 4000, ...opt }),
  fail: (e) => cfg.toast(e?.message && !/^[a-z_]+$/.test(e.message) ? e.message : tx('failed'), 'danger'),
};

/** The app's own message and error handler (both optional). */
export function undoSetup(o = {}) { if (o.toast) cfg.toast = o.toast; if (o.fail) cfg.fail = o.fail; setup(); }

/**
 * Something was done: its words (shown in the message and in the list) and how to take it back (async, or null).
 * o.variant: the look of the message; o.icon: the icon of its line in the list (an icon the app has registered).
 */
export function did(label, undo, o = {}) {
  setup();
  const e = { label, undo, at: Date.now(), state: 'done', icon: o.icon || 'so-done' };
  LOG.unshift(e);
  if (LOG.length > MAX) LOG.pop();
  changed();
  const tt = cfg.toast(label, o.variant || 'success', { duration: undo ? 7000 : 4000 });
  if (undo && tt?.append) {
    const b = el('sav-button', { class: 'so-un-btn undo', size: 'sm', appearance: 'outline', variant: 'neutral' }, tx('undo'));
    b.addEventListener('click', () => { tt.remove?.(); undoOne(e); });
    tt.append(b);
  }
  return e;
}

/** Take back one action (once): true when it worked. */
export async function undoOne(e) {
  if (!e || e.state !== 'done' || !e.undo) return false;
  e.state = 'busy';
  changed();
  try {
    await e.undo();
    e.state = 'undone';
    changed();
    cfg.toast(tx('undone', { what: e.label }), 'neutral');
    return true;
  } catch (x) { e.state = 'done'; changed(); cfg.fail(x); return false; }
}

/** The newest action that can still be taken back. */
export const undoLast = () => undoOne(LOG.find((e) => e.state === 'done' && e.undo));
export const hasHistory = () => LOG.length > 0;

/** ⌘/Ctrl+Z takes back the last action, while active() says so; never in a field, an editor or a dialog. */
export function undoKeys(active = () => true) {
  addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== 'z' || e.defaultPrevented) return;
    const path = e.composedPath();
    if (path.some((x) => x.isContentEditable || /^(input|textarea|select|sav-input|sav-textarea|sav-select|sav-dialog|sav-drawer)$/.test(x.localName || ''))) return;
    if (String(getSelection()) || !active()) return;
    if (!LOG.some((x) => x.state === 'done' && x.undo)) return;
    e.preventDefault();
    undoLast();
  });
}

const ago = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? tx('now') : m < 60 ? tx('min', { n: m }) : new Date(t).toLocaleTimeString(IT() ? 'it-IT' : 'en-GB', { hour: '2-digit', minute: '2-digit' }); };

/** «Recent actions»: the list, newest first, each with its «Undo» while it can be taken back. */
export function historyDialog() {
  setup();
  const box = el('div');
  const row = (e) => {
    const b = e.undo && e.state !== 'undone' ? el('sav-button', { size: 'sm', appearance: 'outline', variant: 'neutral', loading: e.state === 'busy' || null }, icon('so-undo'), tx('undo')) : null;
    b?.addEventListener('click', () => undoOne(e));
    return el('div', { class: 'so-un-row' + (e.state === 'undone' ? ' undone' : '') }, el('span', { class: 'so-un-ic' }, icon(e.state === 'undone' ? 'so-undo' : e.icon)),
      el('div', { class: 'so-un-txt' }, el('b', e.label), el('small', ago(e.at) + (e.state === 'undone' ? ' · ' + tx('undone_s') : !e.undo ? ' · ' + tx('never') : ''))), b);
  };
  const draw = () => box.replaceChildren(LOG.length ? el('div', { class: 'so-un-rows' }, LOG.map(row)) : el('p', { class: 'so-un-none' }, tx('none')), el('p', { class: 'so-un-note' }, tx('note')));
  draw();
  watchers.add(draw);
  const d = el('sav-dialog', { label: tx('history'), style: '--width:min(32rem, calc(100vw - 2rem))', 'sheet-on-mobile': true }, box);
  const ok = el('sav-button', { variant: 'primary', slot: 'footer' }, tx('close'));
  ok.addEventListener('click', () => d.hide());
  d.append(ok);
  d.addEventListener('sav-after-hide', (e) => { if (e.target === d) { watchers.delete(draw); d.remove(); } });
  document.body.append(d);
  customElements.whenDefined('sav-dialog').then(() => d.show());
  return d;
}
