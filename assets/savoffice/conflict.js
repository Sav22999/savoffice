/**
 * SavOffice — «This file changed meanwhile»: the window shown when a save over a file of SavDrive is refused because
 * somebody else (or this person, from another device or window) saved a new content after this one was opened
 * (SavDrive upload.start base → 409 changed). Nothing has been written over it yet; the person chooses:
 *
 *   copy      Keep both: their version stays, mine is saved as a copy next to it
 *   replace   Replace with mine: mine takes its place; what it had stays as a version (the switch of keepver.js)
 *   discard   Discard mine: the file stays as it is now
 *
 * The same window in every app: the editors that save through SavOffice (../savoffice.js saveToDrive) and the editors of
 * pictures and videos (photoedit.js, videoedit.js).
 *
 *   import { askConflict } from '../../assets/savoffice/conflict.js';
 *   const r = await askConflict({ name, by, at, mine, version: {on}, copy: true, discard: true });
 *   r: {choice: 'copy' | 'replace' | 'discard', version: true | false} or null (closed: decided later, nothing saved)
 *
 * by, at, mine: who made the content of now, when (ISO) and whether it was this same account (from the 409 of SavDrive).
 */
import { keepSwitch } from './keepver.js';

const IT = () => (document.documentElement.lang || navigator.language || 'en').toLowerCase().startsWith('it');
const T = {
  title: ['This file changed meanwhile', 'Il file è cambiato nel frattempo'],
  by: ['{by} saved a new version of «{name}» {when}, while you were changing it. Nothing has been written over it.', '{by} ha salvato una nuova versione di «{name}» {when}, mentre la stavi modificando. Non è stato sovrascritto nulla.'],
  mine: ['A new version of «{name}» was saved {when} from another device or window, while you were changing it here. Nothing has been written over it.', 'Una nuova versione di «{name}» è stata salvata {when} da un altro dispositivo o da un’altra finestra, mentre la stavi modificando qui. Non è stato sovrascritto nulla.'],
  someone: ['Someone', 'Qualcuno'],
  q: ['What should happen to your changes?', 'Cosa vuoi fare delle tue modifiche?'],
  copy: ['Keep both', 'Mantieni entrambi'], copy_t: ['The new version stays as it is; yours is saved as a copy next to it.', 'La nuova versione resta com’è; la tua viene salvata come copia accanto.'],
  replace: ['Replace with mine', 'Sostituisci con la mia'], replace_t: ['Your version takes the place of the one saved meanwhile.', 'La tua versione prende il posto di quella salvata nel frattempo.'],
  discard: ['Discard mine', 'Scarta la mia'], discard_t: ['Your changes are not saved: the file stays as it is now.', 'Le tue modifiche non vengono salvate: il file resta com’è ora.'],
  later: ['Decide later', 'Decidi dopo'], go: ['Continue', 'Continua'],
  today: ['at {t}', 'alle {t}'], day: ['on {d}', 'il {d}'],
};
const w = (k, v = {}) => T[k][IT() ? 1 : 0].replace(/\{(\w+)\}/g, (m, x) => v[x] ?? m);
const CSS = `.so-cf .so-cf-stack{display:grid;gap:.85rem;grid-template-columns:minmax(0,1fr)}.so-cf p{margin:0;line-height:1.45}
.so-cf sav-radio small{color:var(--sav-color-text-muted,#667)}.so-cf sav-radio-group{display:grid;gap:.5rem}`;

const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== null && v !== undefined && v !== false) n.setAttribute(k, v === true ? '' : v);
  n.append(...kids.flat().filter((x) => x !== null && x !== undefined && x !== false));
  return n;
};
/** «at 14:05» today, otherwise «on 3 March, 14:05». */
function whenOf(iso) {
  const d = new Date(iso || '');
  if (Number.isNaN(+d)) return '';
  const loc = IT() ? 'it-IT' : 'en-GB', now = new Date();
  const time = d.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' });
  return d.toDateString() === now.toDateString() ? w('today', { t: time }) : w('day', { d: d.toLocaleString(loc, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) });
}

export function askConflict({ name = '', by = '', at = null, mine = false, version = { on: true }, copy = true, discard = true } = {}) {
  if (!document.getElementById('so-cf-css')) document.head.append(Object.assign(document.createElement('style'), { id: 'so-cf-css', textContent: CSS }));
  return new Promise((res) => {
    let out = null;
    const radio = (v) => el('sav-radio', { value: v }, el('b', {}, w(v)), el('br'), el('small', {}, w(v + '_t')));
    const first = copy ? 'copy' : 'replace';
    const pick = el('sav-radio-group', { label: w('q'), value: first }, copy ? radio('copy') : null, radio('replace'), discard ? radio('discard') : null);
    // under Replace: whether the version saved meanwhile stays among the versions of the file
    const keep = version ? keepSwitch(version.on !== false) : null;
    const showKeep = () => { if (keep) keep.el.hidden = (pick.value || first) !== 'replace'; };
    pick.addEventListener('change', showKeep);
    pick.addEventListener('sav-change', showKeep);
    showKeep();
    const text = mine ? w('mine', { name, when: whenOf(at) }) : w('by', { by: by || w('someone'), name, when: whenOf(at) });
    const d = el('sav-dialog', { class: 'so-cf', label: w('title'), style: '--width:min(32rem, calc(100vw - 2rem))', 'sheet-on-mobile': true },
      el('div', { class: 'so-cf-stack' }, el('p', {}, text), pick, keep?.el || null));
    const later = el('sav-button', { appearance: 'outline', variant: 'neutral', slot: 'footer' }, w('later'));
    const go = el('sav-button', { variant: 'primary', slot: 'footer' }, w('go'));
    later.addEventListener('click', () => d.hide());
    go.addEventListener('click', () => { out = { choice: pick.value || first, version: keep ? keep.on() : true }; d.hide(); });
    d.append(later, go);
    d.addEventListener('sav-after-hide', (e) => { if (e.target !== d) return; d.remove(); res(out); });
    document.body.append(d);
    customElements.whenDefined('sav-dialog').then(() => d.show());
  });
}

/**
 * A save over a file of SavDrive, with the window when it was refused (the editors of pictures and videos): save(r) as
 * the editor would call it, r.base the revision it started from. Returns how it ended: 'replace' (saved over the file),
 * 'copy' (saved as copyName, at first or chosen in the window), 'discard' (nothing saved: the person dropped it), or null
 * (the window closed: decided later, the editor stays open). Other errors are thrown as they come.
 */
export async function saveGuarded(save, r, { name = '', copyName = '', version = null } = {}) {
  for (let i = 0; ; i++) {
    try { await save(r); return r.replace ? 'replace' : 'copy'; } catch (e) {
      if (e?.code !== 'changed' || !r.replace || i > 3) throw e;
      const d = e.data || {};
      const ans = await askConflict({ name, by: d.by, at: d.at, mine: !!d.mine, version: version ? { on: r.version !== false && version.on !== false } : null, copy: !!copyName });
      if (!ans) return null;
      if (ans.choice === 'discard') return 'discard';
      r = ans.choice === 'copy' ? { ...r, name: copyName, replace: false, version: undefined, base: undefined } : { ...r, base: d.rev, version: version ? ans.version : r.version };
    }
  }
}
