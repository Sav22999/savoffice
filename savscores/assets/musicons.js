/**
 * Icons drawn with the music symbols themselves (glyphs.js): durations, rests, accidentals, clefs, articulations,
 * dynamics… for the bar of the notes and the palettes. They are registered as icons of SavComponents (sav-icon name="m-…"),
 * filled with currentColor, so they follow the theme like the other icons.
 */
import { G } from './glyphs.js';

const n3 = (v) => Math.round(v * 1000) / 1000;
/** parts: [[glyph, x, y, scale]] or {l: [x1, y1, x2, y2, w]} lines, in staff spaces; box: [x, y, w, h] that fills the icon. */
/** A line as a filled shape (a stroke would take the stroke width of the icons around it: sav-icon draws every line 2 wide). */
function bar([x1, y1, x2, y2], w) {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / len * w / 2, ny = (x2 - x1) / len * w / 2, ex = (x2 - x1) / len * w / 2, ey = (y2 - y1) / len * w / 2;
  const pt = (x, y) => `${n3(x)} ${n3(y)}`;
  return `<path d="M${pt(x1 - ex + nx, y1 - ey + ny)}L${pt(x2 + ex + nx, y2 + ey + ny)}L${pt(x2 + ex - nx, y2 + ey - ny)}L${pt(x1 - ex - nx, y1 - ey - ny)}Z" fill="currentColor"/>`;
}
function icon(parts, box) {
  const [bx, by, bw, bh] = box, k = 20 / Math.max(bw, bh), ox = 2 + (20 - bw * k) / 2 - bx * k, oy = 2 + (20 - bh * k) / 2 - by * k;
  const body = parts.map((p) => (p.l ? bar(p.l, Math.max(p.l[4] || .14, 1.6 / k))
    : p.d ? `<path d="${p.d}" fill="currentColor"/>`
      : `<path d="${G[p[0]][0]}" transform="translate(${n3(p[1])} ${n3(p[2])}) scale(${p[3] || 1})" fill="currentColor"/>`)).join('');
  return `<g transform="translate(${n3(ox)} ${n3(oy)}) scale(${n3(k)})" stroke="none">${body}</g>`;
}
const note = (d) => {
  const head = d === 1 ? 'noteheads.s0' : d === 2 ? 'noteheads.s1' : 'noteheads.s2', w = G[head][1];
  if (d === 1) return icon([[head, 0, 0]], [-.6, -2.6, w + 1.2, 3.2]);
  const parts = [[head, 0, 0], { l: [w - .06, 0, w - .06, -3.5, .14] }];
  if (d >= 8) parts.push(['flags.u' + Math.log2(d), w - .12, -3.5]);
  return icon(parts, [-.2, -3.7, 2.8, 4.4]);
};
const glyph = (n, s = 1, pad = .3) => { const b = G[n][2]; return icon([[n, 0, 0, s]], [b[0] * s - pad, b[1] * s - pad, (b[2] - b[0]) * s + pad * 2, (b[3] - b[1]) * s + pad * 2]); };
const DIG = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const word = (txt, s = 1) => {
  const parts = [];
  let x = 0;
  for (const c of txt) { const n = c >= '0' && c <= '9' ? DIG[+c] : c; parts.push([n, x, 0, s]); x += G[n][1] * s; }
  const ys = [...txt].map((c) => G[c >= '0' && c <= '9' ? DIG[+c] : c][2]);
  return icon(parts, [-.3, Math.min(...ys.map((b) => b[1])) * s - .3, x + .6, (Math.max(...ys.map((b) => b[3])) - Math.min(...ys.map((b) => b[1]))) * s + .6]);
};
const time = (a, b) => { const w = (t) => [...t].reduce((x, c) => x + G[DIG[+c]][1], 0), W = Math.max(w(a), w(b)); const parts = []; let x = (W - w(a)) / 2; for (const c of a) { parts.push([DIG[+c], x, 2]); x += G[DIG[+c]][1]; } x = (W - w(b)) / 2; for (const c of b) { parts.push([DIG[+c], x, 4]); x += G[DIG[+c]][1]; } return icon(parts, [-.3, -.2, W + .6, 4.4]); };

export const MUSIC_ICONS = {
  'm-n1': note(1), 'm-n2': note(2), 'm-n4': note(4), 'm-n8': note(8), 'm-n16': note(16), 'm-n32': note(32), 'm-n64': note(64),
  'm-dot': icon([['dots.dot', 0, 0, 1.6]], [-.3, -.7, 1.3, 1.4]),
  'm-ddot': icon([['dots.dot', 0, 0, 1.4], ['dots.dot', 1, 0, 1.4]], [-.3, -.7, 2, 1.4]),
  'm-rest': glyph('rests.2'), 'm-r1': glyph('rests.0', 1, .6), 'm-r2': glyph('rests.1', 1, .6), 'm-r4': glyph('rests.2'), 'm-r8': glyph('rests.3'), 'm-r16': glyph('rests.4'), 'm-r32': glyph('rests.5'), 'm-r64': glyph('rests.6'),
  'm-tie': icon([{ d: 'M0 0C.8 1.1 3.2 1.1 4 0C3.2 .8 .8 .8 0 0Z' }], [-.2, -1, 4.4, 2.2]),
  'm-slur': icon([{ d: 'M0 1C.9-.7 3.1-.7 4 1C3.1-.4 .9-.4 0 1Z' }], [-.2, -.8, 4.4, 2.4]),
  'm-flat': glyph('accidentals.flat'), 'm-natural': glyph('accidentals.natural'), 'm-sharp': glyph('accidentals.sharp'),
  'm-dflat': glyph('accidentals.flatflat'), 'm-dsharp': glyph('accidentals.doublesharp', 1, .6),
  'm-clefG': glyph('clefs.G'), 'm-clefF': glyph('clefs.F', 1, .6), 'm-clefC': glyph('clefs.C'), 'm-clefP': glyph('clefs.percussion', 1, .8),
  'm-stac': glyph('scripts.staccato', 1, .8), 'm-stacc': glyph('scripts.ustaccatissimo', 1, .6), 'm-ten': glyph('scripts.tenuto', 1, .8), 'm-acc': glyph('scripts.sforzato', 1, .4),
  'm-marc': glyph('scripts.umarcato', 1, .4), 'm-port': glyph('scripts.uportato', 1, .5), 'm-ferm': glyph('scripts.ufermata', 1, .3), 'm-trill': glyph('scripts.trill', 1, .3),
  'm-mord': glyph('scripts.mordent', 1, .4), 'm-prall': glyph('scripts.prall', 1, .4), 'm-turn': glyph('scripts.turn', 1, .4), 'm-up': glyph('scripts.upbow', 1, .4), 'm-down': glyph('scripts.downbow', 1, .4),
  'm-open': glyph('scripts.open', 1, .5), 'm-stop': glyph('scripts.stopped', 1, .5), 'm-breath': glyph('scripts.rcomma', 1, .5), 'm-arp': icon([['scripts.arpeggio', 0, 0], ['scripts.arpeggio', 0, 1], ['scripts.arpeggio', 0, 2], ['scripts.arpeggio', 0, 3]], [-.8, -1.3, 2.4, 4.6]),
  'm-segno': glyph('scripts.segno', 1, .3), 'm-coda': glyph('scripts.coda', 1, .3), 'm-ped': glyph('pedal.Ped', 1, .3),
  'm-cresc': icon([{ l: [0, 0, 4, -.7, .16] }, { l: [0, 0, 4, .7, .16] }], [-.2, -1, 4.4, 2]), 'm-dim': icon([{ l: [0, -.7, 4, 0, .16] }, { l: [0, .7, 4, 0, .16] }], [-.2, -1, 4.4, 2]),
  'm-tuplet': icon([['three', 1.4, 0, .8], { l: [0, -1, 0, -1.9, .14] }, { l: [0, -1.9, 1.2, -1.9, .14] }, { l: [2.8, -1.9, 4, -1.9, .14] }, { l: [4, -1.9, 4, -1, .14] }], [-.2, -2.2, 4.4, 2.4]),
  'm-hx': glyph('noteheads.s2cross', 1, .4), 'm-hd': glyph('noteheads.s2diamond', 1, .4), 'm-hs': glyph('noteheads.s2slash', 1, .4), 'm-ht': glyph('noteheads.u2triangle', 1, .4), 'm-hn': glyph('noteheads.s2', 1, .4),
  'm-c44': glyph('timesig.C44', 1, .3), 'm-c22': glyph('timesig.C22', 1, .3),
  'm-mark': '<rect x="3.5" y="3.5" width="17" height="17" rx="2.5"/><path d="m8.5 16.5 3.5-9 3.5 9M9.8 13.2h4.4"/>',
  'm-pencil': '<path d="M12 20h9"/><path d="M16.4 3.6a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4Z"/><path d="M5 11a2 2 0 1 0 0-.01" fill="currentColor" stroke="none"/>',
};
for (const d of ['ppp', 'pp', 'p', 'mp', 'mf', 'f', 'ff', 'fff', 'sf', 'sfz', 'fp', 'fz', 'rf', 'rfz']) MUSIC_ICONS['m-d-' + d] = word(d);
for (const [a, b] of [['2', '4'], ['3', '4'], ['4', '4'], ['5', '4'], ['6', '4'], ['2', '2'], ['3', '2'], ['3', '8'], ['6', '8'], ['9', '8'], ['12', '8'], ['5', '8'], ['7', '8']]) MUSIC_ICONS[`m-t${a}-${b}`] = time(a, b);

export function registerMusicIcons() {
  for (const [k, v] of Object.entries(MUSIC_ICONS)) window.Sav?.registerIcon(k, v);
}
/** An icon as an inline SVG (for the places that are not sav-icon). */
export const musicSvg = (name, size = 20) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${MUSIC_ICONS[name] || ''}</svg>`;

/** A small staff with a key signature (for the palette of the keys). */
export function keySvg(fifths, size = 44) {
  const SH = [4, 1, 5, 2, -1, 3, 0], FL = [0, 3, -1, 2, -2, 1, -3], n = Math.abs(fifths), g = fifths > 0 ? 'accidentals.sharp' : 'accidentals.flat';
  const w = 1.2 + Math.max(1, n) * 1.0 + .6;
  let body = '';
  for (let l = 0; l < 5; l++) body += `<line x1="0" y1="${l}" x2="${n3(w)}" y2="${l}" stroke="currentColor" stroke-width=".12" opacity=".6"/>`;
  for (let i = 0; i < n; i++) body += `<path d="${G[g][0]}" transform="translate(${n3(.6 + i)} ${n3(2 - (fifths > 0 ? SH : FL)[i] * .5)})" fill="currentColor"/>`;
  // the same size of staff for every key: as high as size × 0.6, as wide as its accidentals
  const ht = Math.round(size * .6);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round((ht * w) / 6)}" height="${ht}" viewBox="0 -1 ${n3(w)} 6">${body}</svg>`;
}
