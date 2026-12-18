/**
 * What SavDiary draws by itself: the faces of the five moods (a colour each, the mouth from sad to smiling) and the figure of
 * the body, whose parts are pressed in a page (editor.js) and coloured by how often they come back (stats.js).
 */
import { MOODS, moodOf } from './model.js';
import { h } from './ui.js';
import { t } from './i18n.js';

const MOUTH = { 1: 'M8.6 17.4q3.4-4 6.8 0', 2: 'M9 16.6q3-2 6 0', 3: 'M9 15.8h6', 4: 'M8.8 14.6q3.2 2.8 6.4 0', 5: 'M8.2 13.8q3.8 5.2 7.6 0z' };
/** The face of a mood (0: an empty circle, nothing said) as SVG markup. */
export function faceSvg(v, size = 28) {
  const m = moodOf(v);
  if (!m) return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-opacity=".45" stroke-width="1.5" stroke-dasharray="2.6 2.4"/></svg>`;
  const ink = '#2b1d12';
  const brows = v === 1 ? `<path d="M6.6 7.4l3.4 1.2M17.4 7.4l-3.4 1.2" stroke="${ink}" stroke-width="1.4" stroke-linecap="round"/>` : '';
  const eyes = v === 5 ? `<path d="M7.2 10.4q1.4-1.8 2.8 0M14 10.4q1.4-1.8 2.8 0" stroke="${ink}" stroke-width="1.5" fill="none" stroke-linecap="round"/>` : `<circle cx="8.7" cy="10" r="1.3" fill="${ink}"/><circle cx="15.3" cy="10" r="1.3" fill="${ink}"/>`;
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="${m.color}"/>${brows}${eyes}<path d="${MOUTH[v]}" stroke="${ink}" stroke-width="1.6" fill="${v === 5 ? ink : 'none'}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
/** The face as an element, named for screen readers. */
export const face = (v, size = 28, o = {}) => h('span.face', { html: faceSvg(v, size), role: o.label === false ? null : 'img', 'aria-label': o.label === false ? null : v ? t(moodOf(v).k) : t('mood_none'), title: o.title === false || !v ? null : t(moodOf(v).k), style: `--s:${size}px` });

/** The five faces to choose from (a radio group of buttons): onpick(v), 0 when the one chosen is pressed again. */
export function moodPicker(value, onpick, o = {}) {
  let cur = value || 0;
  const box = h('div.moods', { role: 'radiogroup', 'aria-label': t('mood') });
  const btns = MOODS.map((m) => {
    const b = h('button.moodb', { type: 'button', role: 'radio', 'aria-checked': String(cur === m.v), 'aria-label': t(m.k), title: t(m.k), tabindex: cur === m.v || (!cur && m.v === 3) ? 0 : -1, style: `--c:${m.color}` }, face(m.v, o.size || 40, { label: false }), o.names === false ? null : h('small', t(m.k)));
    b.addEventListener('click', () => set(cur === m.v ? 0 : m.v, true));
    return b;
  });
  const set = (v, tell) => { cur = v; btns.forEach((b, i) => { b.setAttribute('aria-checked', String(cur === i + 1)); b.tabIndex = cur === i + 1 || (!cur && i === 2) ? 0 : -1; }); if (tell) onpick(cur); };
  box.addEventListener('keydown', (e) => {
    const i = btns.indexOf(document.activeElement);
    if (i < 0) return;
    const n = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? Math.min(4, i + 1) : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? Math.max(0, i - 1) : -1;
    if (n < 0) return;
    e.preventDefault();
    btns[n].focus();
    set(n + 1, true);
  });
  box.append(...btns);
  box.set = (v) => set(v || 0, false);
  return box;
}

/** The parts of the body on the figure (the back and the skin are not drawn: they are chosen by name). */
const PARTS = {
  head: '<ellipse cx="60" cy="25" rx="15" ry="18"/>',
  throat: '<rect x="53" y="42" width="14" height="12" rx="4"/>',
  shoulders: '<path d="M30 66c0-8 5-12 12-12h3v16H30z M90 66c0-8-5-12-12-12h-3v16h15z"/>',
  chest: '<rect x="46" y="55" width="28" height="31" rx="6"/>',
  stomach: '<rect x="46" y="88" width="28" height="22" rx="5"/>',
  belly: '<path d="M46 112h28v20c0 6-4 10-10 10h-8c-6 0-10-4-10-10z"/>',
  arms: '<path d="M30 72h14v12l-4 50H28l2-50z M90 72H76v12l4 50h12l-2-50z"/>',
  hands: '<ellipse cx="33" cy="146" rx="7.5" ry="9"/><ellipse cx="87" cy="146" rx="7.5" ry="9"/>',
  legs: '<path d="M46 143h13l-1 72H46z M61 143h13l0 72H62z"/>',
  feet: '<ellipse cx="51" cy="223" rx="9.5" ry="6"/><ellipse cx="69" cy="223" rx="9.5" ry="6"/>',
};
export const DRAWN = Object.keys(PARTS);

/**
 * The figure. o.picked: the parts chosen; o.heat: part -> 0–1 (how often); o.onpart(part): a press on a part.
 * The figure itself is only a picture for the pointer: the chips next to it (editor.js) say the same and work with the keys.
 */
export function figure(o = {}) {
  const picked = new Set(o.picked || []);
  const svg = Object.entries(PARTS).map(([k, d]) => {
    const heat = o.heat ? o.heat[k] || 0 : null;
    const style = heat !== null ? ` style="--heat:${Math.round(heat * 100) / 100}"` : '';
    return `<g class="bp${picked.has(k) ? ' on' : ''}" data-part="${k}"${style}><title>${t('body_' + k)}</title>${d}</g>`;
  }).join('');
  const el = h('div.figure', { class: o.heat ? 'heat' : 'pick', html: `<svg viewBox="16 2 88 232" aria-hidden="true" focusable="false">${svg}</svg>` });
  if (o.onpart) el.addEventListener('click', (e) => { const g = e.target.closest?.('[data-part]'); if (g) o.onpart(g.dataset.part); });
  el.set = (list) => { const s = new Set(list); el.querySelectorAll('[data-part]').forEach((g) => g.classList.toggle('on', s.has(g.dataset.part))); };
  return el;
}
