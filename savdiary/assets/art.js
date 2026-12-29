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
  // its name in the search of actions (⌘J): "Mood › Good"; the one chosen, pressed again, goes
  const said = (m) => `${t('mood')} › ${t(cur === m.v ? 'clear' : m.k)}`;
  const btns = MOODS.map((m) => {
    const b = h('button.moodb', { type: 'button', role: 'radio', 'aria-checked': String(cur === m.v), 'aria-label': t(m.k), title: t(m.k), tabindex: cur === m.v || (!cur && m.v === 3) ? 0 : -1, style: `--c:${m.color}` }, face(m.v, o.size || 40, { label: false }), o.names === false ? null : h('small', t(m.k)));
    b.setAttribute('label', said(m));
    b.addEventListener('click', () => set(cur === m.v ? 0 : m.v, true));
    return b;
  });
  const set = (v, tell) => { cur = v; btns.forEach((b, i) => { b.setAttribute('aria-checked', String(cur === i + 1)); b.setAttribute('label', said(MOODS[i])); b.tabIndex = cur === i + 1 || (!cur && i === 2) ? 0 : -1; }); if (tell) onpick(cur); };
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
  // a figure of nobody in particular: soft, rounded shapes, neither male nor female; the parts that come in pairs one by
  // one, and since the figure faces you, its right side is on your left
  head: '<ellipse cx="60" cy="23.4" rx="13.4" ry="15.4"/>',
  throat: '<path d="M55 40.6 H65 L65.6 50 C63.8 51.6 62 52.2 60 52.2 C58 52.2 56.2 51.6 54.4 50 Z"/>',
  shoulder_r: '<path d="M43 55.5 C35.6 55.8 31.4 60.4 31.4 67.2 L31.3 70.4 H43.2 Z"/>',
  shoulder_l: '<path d="M 77 55.5 C 84.4 55.8 88.6 60.4 88.6 67.2 L 88.7 70.4 H 76.8Z"/>',
  chest: '<path d="M52 54.2 H68 C72.6 54.2 75.6 56.8 75.4 61.2 L74.2 84.2 H45.8 L44.6 61.2 C44.4 56.8 47.4 54.2 52 54.2 Z"/>',
  stomach: '<path d="M46 86.2 H74 L72.8 108.2 H47.2 Z"/>',
  belly: '<path d="M47.2 110.2 H72.8 C73.5 118 75.6 124 75.6 130.2 C75.6 137.2 69 140.6 60 140.6 C51 140.6 44.4 137.2 44.4 130.2 C44.4 124 46.5 118 47.2 110.2 Z"/>',
  arm_r: '<path d="M31.4 72.4 H42.8 L41.6 100 C41.4 104 40.2 106.4 39.6 110 L37.8 132.4 H28.4 L29.2 110 C29.4 105.6 29.9 102.6 30.2 100 Z"/>',
  arm_l: '<path d="M 88.6 72.4 H 77.2 L 78.4 100 C 78.6 104 79.8 106.4 80.4 110 L 82.2 132.4 H 91.6 L 90.8 110 C 90.6 105.6 90.1 102.6 89.8 100Z"/>',
  hand_r: '<path d="M28.2 134.6 H37.9 C39 137.8 39.3 141 39.1 144 C38.7 149 36.1 152.2 33.1 152.2 C30.1 152.2 27.5 149 27.1 144 C26.9 141 27.1 137.8 28.2 134.6 Z"/>',
  hand_l: '<path d="M 91.8 134.6 H 82.1 C 81 137.8 80.7 141 80.9 144 C 81.3 149 83.9 152.2 86.9 152.2 C 89.9 152.2 92.5 149 92.9 144 C 93.1 141 92.9 137.8 91.8 134.6Z"/>',
  leg_r: '<path d="M45.2 142.6 C49.2 144.1 54 144.7 59 144.6 L58.5 176 C58.3 181.6 57.9 184.2 57.7 188 L56.8 216 H48.4 L47.8 188 C47.6 184.2 46.9 181.6 46.7 176 Z"/>',
  leg_l: '<path d="M 74.8 142.6 C 70.8 144.1 66 144.7 61 144.6 L 61.5 176 C 61.7 181.6 62.1 184.2 62.3 188 L 63.2 216 H 71.6 L 72.2 188 C 72.4 184.2 73.1 181.6 73.3 176Z"/>',
  foot_r: '<path d="M48.2 218 H56.9 C57.5 220 57.7 222 57.5 224 C57.1 226.6 55.1 227.6 52.1 227.6 H45.5 C43.3 227.6 42.5 226.1 43.3 224.5 C44.3 222.1 46.5 220.5 48.2 218 Z"/>',
  foot_l: '<path d="M 71.8 218 H 63.1 C 62.5 220 62.3 222 62.5 224 C 62.9 226.6 64.9 227.6 67.9 227.6 H 74.5 C 76.7 227.6 77.5 226.1 76.7 224.5 C 75.7 222.1 73.5 220.5 71.8 218Z"/>',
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

// ------------------------------------------------------------------ the detail of a hand or of the head

/** A left hand, palm towards you (its thumb on your right); the right hand is the same, mirrored. */
const HAND_PARTS = {
  wrist: '<rect x="36" y="134" width="44" height="22" rx="8"/>',
  palm: '<path d="M30 68c0-7 4-11 10-11h36c6 0 10 4 10 11v50c0 9-7 14-16 14H46c-9 0-16-5-16-14z"/>',
  little: '<rect x="31" y="28" width="10" height="29" rx="5"/>',
  ring: '<rect x="43" y="14" width="10.5" height="43" rx="5.25"/>',
  middle: '<rect x="55.5" y="7" width="10.5" height="50" rx="5.25"/>',
  index: '<rect x="68" y="14" width="10" height="43" rx="5"/>',
  thumb: '<path d="M87 94l13.5-24c3-5 9-6.5 12.5-2.5s3.5 8.5.5 13l-15.5 27z"/>',
};
/**
 * The head, the face towards you (so its right side on your left), of nobody in particular: each part has a shape of its
 * own (almond eyes with their pupil, a nose, lips, ears like a C, the chin as the bottom of the face), and the brows and
 * the neck are drawn only as a guide.
 */
const M = (d) => `<path transform="matrix(-1 0 0 1 120 0)" d="${d}"/>`; // the same shape on the other side
const EAR = 'M23 62C16 59 11 64 11 73s5 15 12 12v-6c-3 1-6-2-6-6s3-7 6-6z';
const EYE = 'M35 63c6-7 16-7 22 0-6 7-16 7-22 0z';
const HEAD_PARTS = {
  ear_r: `<path d="${EAR}"/>`,
  ear_l: M(EAR),
  forehead: '<path d="M33 42c2-16 13-26 27-26s25 10 27 26c-8-4-17-6-27-6s-19 2-27 6z"/>',
  eye_r: `<path d="${EYE}"/><circle class="pp" cx="46" cy="63" r="2.6"/>`,
  eye_l: `${M(EYE)}<circle class="pp" cx="74" cy="63" r="2.6"/>`,
  nose: '<path d="M57 66h6l2 16c3 1 5 3 4 6-2 3-6 3-9 2-3 1-7 1-9-2-1-3 1-5 4-6z"/>',
  mouth: '<path d="M45 104c5-4 10-4 15-2 5-2 10-2 15 2-4 7-11 9-15 9s-11-2-15-9z"/>',
  chin: '<path d="M35 120c10-6 40-6 50 0-2 10-13 18-25 18s-23-8-25-18z"/>', // the bottom of the face, along the jaw
};
/**
 * A right foot from above, the toes up: the big toe on the inside (towards the middle of the figure, on your right); the
 * left foot is the same, mirrored. The ankle and the top of the foot are only among the chips.
 */
const FOOT_PARTS = {
  big_toe: '<ellipse cx="80" cy="24" rx="10" ry="13"/>',
  toes: '<ellipse cx="61" cy="17" rx="6.5" ry="8.5"/><ellipse cx="47" cy="22" rx="5.8" ry="7.5"/><ellipse cx="35.5" cy="30" rx="5.2" ry="6.6"/><ellipse cx="26.5" cy="40.5" rx="4.6" ry="5.6"/>',
  ball: '<path d="M23 62c0-11 9-19 24-21 15-2 33-2 42 3 7 4 8 12 7 21-1 7-3 13-6 17H33c-6-5-10-12-10-20z"/>',
  arch: '<path d="M35 86h54c-5 8-7 17-6 28H42c-1-10-3-19-7-28z"/>',
  heel: '<path d="M42 118h42c3 7 4 15 2 23-3 9-11 14-22 14s-20-5-23-14c-2-8-1-16 1-23z"/>',
};
const HEAD_BASE = '<path class="bbase" d="M48 128h24v22H48z"/><path class="bbase" d="M60 8c24 0 38 20 38 48v18c0 34-18 64-38 64S22 108 22 74V56C22 28 36 8 60 8z"/>'
  + '<path class="bguide" d="M36 54c6-4 14-4 20-1M84 54c-6-4-14-4-20-1"/>';

/**
 * The detail of a part (DETAIL in model.js): a hand, a foot or the head, big, its parts to press. o.picked: the parts chosen
 * ('thumb'…); o.onpart(sub). The chips next to it say the same and work with the keys (the back of the head, the ankle and the top of the foot are only there).
 */
export function detailFigure(top, o = {}) {
  const head = top === 'head', parts = head ? HEAD_PARTS : top.startsWith('foot') ? FOOT_PARTS : HAND_PARTS, picked = new Set(o.picked || []);
  const g = Object.entries(parts).map(([k, d]) => `<g class="bp${picked.has(k) ? ' on' : ''}" data-sub="${k}"><title>${t('bd_' + k)}</title>${d}</g>`).join('');
  const inner = head ? HEAD_BASE + g : top === 'hand_r' || top === 'foot_l' ? `<g transform="translate(120 0) scale(-1 1)">${g}</g>` : g;
  const el = h('div.figure.dfig', { class: 'pick', html: `<svg viewBox="0 0 120 ${head ? 152 : 160}" aria-hidden="true" focusable="false">${inner}</svg>` });
  if (o.onpart) el.addEventListener('click', (e) => { const p = e.target.closest?.('[data-sub]'); if (p) o.onpart(p.dataset.sub); });
  el.set = (list) => { const s = new Set(list); el.querySelectorAll('[data-sub]').forEach((p) => p.classList.toggle('on', s.has(p.dataset.sub))); };
  return el;
}
