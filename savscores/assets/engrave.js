/**
 * The engraver: a score laid out on pages and drawn. engrave(score) → {pages, hits, boxes, at}
 *   pages  [{w, h, ops}] in units of the staff space; ops is what is drawn (svg.js and pdf.js turn it into SVG or PDF):
 *          {k: 'g', n, x, y, s} a symbol of glyphs.js · {k: 'l', x1, y1, x2, y2, w, dash} a line · {k: 'r', x, y, w, h} a filled
 *          box · {k: 'p', d} a filled path · {k: 'sp', d, w} a stroked path · {k: 't', x, y, s, txt, a (anchor), b (bold), i,
 *          f (serif | sans)} a text · {k: 'o', r} … {k: 'c'} a group of an event (r: "measure:staff:voice:event")
 *   hits   what can be pressed: [{page, x, y, w, h, r, n}] (n: the note of a chord, -1 a rest)
 *   boxes  each measure on each staff: [{page, mi, sk, x0, x1, top, mid, clef, cols: [{at, x}], len, sys}]
 *   at     where every event is drawn, for the cursor of the playback: id → {page, x, y0, y1}
 *
 * The rules are the usual ones of engraving, kept simple: spacing by the square root of the durations, beams by the beats of
 * the time signature, stems by the note farthest from the middle line, accidentals as long as the measure, ties and slurs
 * as crescents, lyrics centred under the notes, systems justified to the width of the page.
 */
import { G } from './glyphs.js';
import { CLEF_MID, WHOLE, keyAlters, measureTicks, nameOf, partsOn, prettyChord, ticksOf, walk } from './model.js';

const STAFF_LINE = .13, STEM = .12, BEAM = .5, BEAM_GAP = .75, LEDGER = .16, THIN = .16, THICK = .5;
const PAPER = { a4: [210, 297], letter: [215.9, 279.4] };
export const SERIF = '"IBM Plex Serif", Georgia, "Times New Roman", serif', SANS = 'Inter, system-ui, sans-serif';

// ------------------------------------------------------------------ measuring text

let ctx = null;
/** The width of a text in staff spaces. */
export function textW(txt, size, o = {}) {
  if (!txt) return 0;
  if (!ctx) { try { ctx = (typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(8, 8) : document.createElement('canvas')).getContext('2d'); } catch { ctx = null; } }
  if (!ctx) return String(txt).length * size * .52;
  ctx.font = `${o.i ? 'italic ' : ''}${o.b ? 700 : 400} ${size * 50}px ${o.f === 'sans' ? SANS : SERIF}`;
  return ctx.measureText(String(txt)).width / 50;
}

const gw = (n) => G[n]?.[1] || 0;
const headOf = (e, n) => {
  const s = e.d === 1 ? 0 : e.d === 2 ? 1 : 2, h = n?.h;
  if (h === 'x') return 'noteheads.s' + s + 'cross';
  if (h === 'd') return 'noteheads.s' + s + 'diamond';
  if (h === 's') return 'noteheads.s' + s + 'slash';
  if (h === 't') return s === 0 ? 'noteheads.s0triangle' : 'noteheads.u' + s + 'triangle';
  return 'noteheads.s' + s;
};
const REST = { 0: 'rests.0', 1: 'rests.0', 2: 'rests.1', 4: 'rests.2', 8: 'rests.3', 16: 'rests.4', 32: 'rests.5', 64: 'rests.6' };
const ACC = { '-2': 'accidentals.flatflat', '-1': 'accidentals.flat', 0: 'accidentals.natural', 1: 'accidentals.sharp', 2: 'accidentals.doublesharp' };
const flagsOf = (d) => (d >= 8 ? Math.log2(d) - 2 : 0);
const spaceFor = (dt) => 3.8 * Math.sqrt(Math.max(30, dt) / 480);

/** The fifths of an interval of semitones (how a key moves when written for a transposing instrument). */
const FIFTHS = [0, -5, 2, -3, 4, -1, 6, 1, -4, 3, -2, 5];
export const writtenKey = (key, tr) => { if (!tr) return key; let k = key + FIFTHS[(((-tr) % 12) + 12) % 12]; if (k > 7) k -= 12; if (k < -7) k += 12; return k; };

const SHARP_POS = [4, 1, 5, 2, -1, 3, 0], FLAT_POS = [0, 3, -1, 2, -2, 1, -3], SHARP_STEP = [3, 0, 4, 1, 5, 2, 6], FLAT_STEP = [6, 2, 5, 1, 4, 0, 3];
/** Where the accidentals of a key go on a clef: positions in half spaces from the middle line. */
function keyPositions(fifths, clef) {
  if (clef === 'perc') return [];
  const mid = CLEF_MID[clef] ?? 34, n = Math.abs(fifths), out = [];
  for (let i = 0; i < n; i++) {
    const tpos = (fifths > 0 ? SHARP_POS : FLAT_POS)[i], step = (fifths > 0 ? SHARP_STEP : FLAT_STEP)[i];
    // the same letter on this clef, as near as it can be to where the treble clef has it
    let best = null;
    for (let s = mid - 9; s <= mid + 9; s++) if (((s % 7) + 7) % 7 === step && (best === null || Math.abs(s - mid - tpos) < Math.abs(best - tpos))) best = s - mid;
    out.push(best);
  }
  return out;
}
const keyWidth = (n) => n * 1.0;

/** A clef: its symbol, where it sits (half spaces from the middle line) and the small 8. */
const CLEF_DRAW = { G: ['clefs.G', -2], G8: ['clefs.G', -2, 'b'], G8a: ['clefs.G', -2, 'a'], F: ['clefs.F', 2], F8: ['clefs.F', 2, 'b'], C1: ['clefs.C', -4], C3: ['clefs.C', 0], C4: ['clefs.C', 2], perc: ['clefs.percussion', 0] };
const clefWidth = (c, small) => gw(CLEF_DRAW[c][0] + (small ? '_change' : '')) || 2.6;
const tsWidth = (ts, sym) => { if (sym) return 1.8; const w = (n) => String(n).split('').reduce((a, c) => a + gw(['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'][+c]), 0); return Math.max(w(ts[0]), w(ts[1])); };
const DIGITS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];

// ------------------------------------------------------------------ preparing a measure (everything that does not need x)

/**
 * The events of a staff in a measure, ready to be drawn: positions of the notes, stems, beams, accidentals, dots.
 * Returns {voices: [[ev]]}, ev = {e, v, ei, at, len, pos: [half spaces], up, acc: [glyph | null], shift: [-1|0|1], beam, flags}.
 */
function prepStaff(m, info, sk, clef, key, carry) {
  const vs = m.s?.[sk] || [[]], mid = CLEF_MID[clef] ?? 34, two = vs.length > 1 && vs[1].length && !vs[1].every((e) => e.hid);
  const out = vs.map((voice, v) => {
    let at = 0;
    return voice.map((e, ei) => { const len = e.d ? ticksOf(e) : info.len; const x = { e, v, ei, at, len, pos: (e.n || []).map((n) => n.s - mid) }; at += len; return x; });
  });
  // accidentals: what the key says, then what the measure changed, in the order the notes come (both voices); tied notes
  // carry on without one
  const alters = keyAlters(key), state = new Map();
  const all = out.flat().filter((x) => !x.e.r).sort((a, b) => a.at - b.at || a.v - b.v);
  for (const x of all) {
    x.acc = x.e.n.map((n) => {
      const cont = carry.has(x.e.id + ':' + n.s);
      const want = state.has(n.s) ? state.get(n.s) : alters[((n.s % 7) + 7) % 7];
      state.set(n.s, n.a || 0);
      if (clef === 'perc') return null;
      if (cont && (n.a || 0) === want) return null;
      return (n.a || 0) !== want || n.ac ? ACC[n.a || 0] : null;
    });
  }
  for (const [v, voice] of out.entries()) {
    // beams: by the beats of the time signature, broken by rests and by what the person chose
    const [tn, td] = info.ts, compound = td === 8 && tn % 3 === 0 && tn > 3;
    const beat = compound ? 720 : td === 8 ? (tn % 3 === 0 ? 720 : 480) : td === 2 ? 960 : 480;
    const big = !compound && td === 4 && (tn === 4 || tn === 2) ? 960 : beat;
    const groups = [];
    let cur = null;
    const close = () => { if (cur && cur.length > 1) groups.push(cur); cur = null; };
    for (const x of voice) {
      const beamable = !x.e.r && x.e.d >= 8;
      if (!beamable) { if (!(x.e.r && x.e.bm === 'j' && cur)) close(); continue; }
      const gl = x.e.tp ? 1e9 : big;
      const newGroup = !cur || x.e.bm === 'b' || (x.e.bm !== 'j' && ((x.at % beat === 0 && (x.at % gl === 0 || cur.some((y) => y.e.d >= 16) || x.e.d >= 16)) || (cur[0].e.tp?.[2] || '') !== (x.e.tp?.[2] || '')));
      if (newGroup) { close(); cur = [x]; } else cur.push(x);
    }
    close();
    for (const g of groups) for (const x of g) x.beam = g;
    // stems: the voice decides when there are two; else the note farthest from the middle line, the same for a whole beam
    for (const x of voice) {
      if (x.e.r || x.e.d === 1 || x.up !== undefined) continue;
      const group = x.beam || [x];
      let up;
      const forced = group.find((y) => y.e.st);
      if (forced) up = forced.e.st === 'u';
      else if (two) up = v === 0;
      else { const hi = Math.max(...group.flatMap((y) => y.pos)), lo = Math.min(...group.flatMap((y) => y.pos)); up = hi + lo < 0; }
      for (const y of group) y.up = up;
    }
    for (const x of voice) {
      if (x.e.r) continue;
      if (x.up === undefined) x.up = two ? v === 0 : (Math.max(...x.pos) + Math.min(...x.pos)) < 0;
      // heads a second apart: one of them on the other side of the stem
      const order = x.pos.map((p, i) => i).sort((a, b) => (x.up ? x.pos[a] - x.pos[b] : x.pos[b] - x.pos[a]));
      x.shift = x.pos.map(() => 0);
      let prev = null;
      for (const i of order) { if (prev !== null && Math.abs(x.pos[i] - x.pos[prev]) === 1 && !x.shift[prev]) x.shift[i] = x.up ? 1 : -1; prev = i; }
      x.flags = x.beam ? 0 : flagsOf(x.e.d);
    }
  }
  return { voices: out, two, mid };
}

/** How much room an event needs to the left and right of where it stands (its x: the left side of the main head). */
function extent(x) {
  if (x.e.r) { const w = x.e.d === 0 ? 0 : gw(REST[x.e.d]); return [0, w + (x.e.dt ? .5 + .5 * x.e.dt : 0)]; }
  const hw = gw(headOf(x.e, x.e.n[0]));
  let left = x.shift.some((s) => s < 0) ? hw - STEM : 0, right = hw + (x.shift.some((s) => s > 0) ? hw - STEM : 0);
  const accs = x.acc.filter(Boolean);
  if (accs.length) left += accColumns(x).width + .2;
  if (x.e.art?.includes('arp')) left += 1.2;
  if (x.e.dt) right += .4 + .5 * x.e.dt;
  if (x.flags && x.up) right += .9;
  return [left, right];
}
/** The columns of the accidentals of a chord: the top one nearest, the others further left when they would touch. */
function accColumns(x) {
  if (x._cols) return x._cols;
  const list = x.pos.map((p, i) => ({ p, i, g: x.acc[i] })).filter((a) => a.g).sort((a, b) => b.p - a.p);
  const cols = [];
  for (const a of list) {
    let c = 0;
    while (cols[c] && cols[c].some((b) => Math.abs(b.p - a.p) < 6)) c++;
    (cols[c] = cols[c] || []).push(a);
    a.col = c;
  }
  const widths = cols.map((c) => Math.max(...c.map((a) => gw(a.g))) + .15);
  const off = [];
  let acc = 0;
  for (const w of widths) { acc += w; off.push(acc); }
  x._cols = { list, off, width: acc };
  return x._cols;
}

// ------------------------------------------------------------------ the engraver

export function engrave(score, opt = {}) {
  const { settings } = score, items = score.items || [];
  const it = !!opt.it;
  const parts = partsOn(settings), staves = [];
  for (const p of parts) p.staves.forEach((s, i) => staves.push({ key: p.id + '.' + i, part: p, idx: i, n: p.staves.length }));
  const info = walk(items, settings);
  const lines = items.filter((x) => x.t === 'sp');
  const partOfKey = (sk) => parts.find((p) => sk.startsWith(p.id + '.'));
  const evAt = new Map(); // event id → {mi, sk, v, ei}
  info.forEach((w, mi) => { for (const [sk, vs] of Object.entries(w.m.s || {})) vs.forEach((voice, v) => voice.forEach((e, ei) => evAt.set(e.id, { mi, sk, v, ei }))); });

  // ties: which notes arrive tied (no accidental again)
  const carry = new Set();
  info.forEach((w, mi) => {
    for (const [sk, vs] of Object.entries(w.m.s || {})) vs.forEach((voice, v) => voice.forEach((e, ei) => {
      if (e.r) return;
      const nx = voice[ei + 1] || info[mi + 1]?.m.s?.[sk]?.[v]?.[0];
      if (nx && !nx.r) for (const n of e.n) if (n.ti && nx.n.some((q) => q.s === n.s)) carry.add(nx.id + ':' + n.s);
    }));
  });

  // ---------------------------------------------------------------- each measure: its columns and their room
  const prepared = info.map((w, mi) => {
    const st = {};
    for (const s of staves) st[s.key] = prepStaff(w.m, w, s.key, w.clefs[s.key], s.part.ins === 'drums' ? 0 : writtenKey(w.key, s.part.tr), carry);
    const cols = new Map();
    let lyrMax = {};
    for (const s of staves) for (const voice of st[s.key].voices) for (const x of voice) {
      if (x.e.d === 0) continue;
      const c = cols.get(x.at) || { at: x.at, left: 0, right: 0, lyr: [], ch: [], tx: [], dy: [] };
      const [l, r] = extent(x);
      c.left = Math.max(c.left, l);
      c.right = Math.max(c.right, r);
      if (x.e.lyr) x.e.lyr.forEach((t, k) => { if (t) c.lyr.push({ sk: s.key, k, w: textW(t.replace(/[-_]$/, ''), 2) + (/-$/.test(t) ? 1.2 : 0) }); });
      if (x.e.ch) c.ch.push({ sk: s.key, w: textW(prettyChord(x.e.ch), 2.1) + .8 });
      if (x.e.tx) c.tx.push({ sk: s.key, w: textW(x.e.tx, 1.8, { i: 1 }) + .8 });
      if (x.e.dyn) c.dy.push({ sk: s.key, w: x.e.dyn.length * 1.15 + .4 });
      cols.set(x.at, c);
      void lyrMax;
    }
    const list = [...cols.values()].sort((a, b) => a.at - b.at);
    if (!list.length) list.push({ at: 0, left: 0, right: 0, lyr: [], ch: [], tx: [], dy: [], whole: true });
    const ideal = [], min = [];
    for (let i = 0; i < list.length; i++) {
      const next = list[i + 1], dt = (next ? next.at : w.len) - list[i].at;
      ideal.push(list[i].whole ? Math.max(4, spaceFor(w.len) * 1.2) : spaceFor(dt));
      min.push(next ? list[i].right + next.left + .35 : list[i].right + .8);
    }
    // lyrics, chord symbols, staff texts and dynamics: one after the other on the same line need their room
    const room = (key, pad) => {
      const last = {};
      list.forEach((c, i) => {
        for (const x of c[key]) {
          const id = x.sk + ':' + (x.k ?? 0);
          if (last[id]) {
            const [j, wj] = last[id], need = (key === 'lyr' ? (wj + x.w) / 2 : wj) + pad;
            let have = 0;
            for (let q = j; q < i; q++) have += Math.max(min[q], ideal[q]);
            if (have < need) min[i - 1] = Math.max(min[i - 1], ideal[i - 1] + need - have);
          }
          last[id] = [i, x.w];
        }
      });
      return last;
    };
    room('lyr', 1.2);
    room('ch', .4);
    room('tx', .4);
    room('dy', .3);
    const lyrLead = Math.max(0, ...list[0].lyr.map((x) => x.w / 2 - 1.2));
    const lyrTail = Math.max(0, ...list.flatMap((c, i) => (i === list.length - 1 ? c.lyr.map((x) => x.w / 2) : [])));
    if (lyrTail) min[list.length - 1] = Math.max(min[list.length - 1], lyrTail + .6);
    return { w, st, cols: list, ideal, min, lead: Math.max(list[0].left, lyrLead) };
  });

  // what changes at the start of a measure (not the first of a system): clef, key, time signature
  const changes = (mi, startOfSystem) => {
    const w = info[mi], p = info[mi - 1];
    const o = { clef: {}, key: null, ts: null };
    for (const s of staves) if (p && w.clefs[s.key] !== p.clefs[s.key]) o.clef[s.key] = w.clefs[s.key];
    if (p && (w.key !== p.key || w.m.key !== undefined && mi === 0)) o.key = [p.key, w.key];
    if (mi === 0 || (w.m.ts && p && (w.ts[0] !== p.ts[0] || w.ts[1] !== p.ts[1] || w.tsym !== p.tsym))) o.ts = [w.ts, w.tsym];
    if (startOfSystem) o.clef = {};
    return o;
  };
  const changeWidth = (mi, start) => {
    const c = changes(mi, start);
    let wd = 0;
    if (Object.keys(c.clef).length) wd += Math.max(...Object.values(c.clef).map((x) => clefWidth(x, true))) + .6;
    if (c.key && !start) { const n = Math.max(...staves.map((s) => (s.part.ins === 'drums' ? 0 : Math.abs(writtenKey(c.key[1], s.part.tr)) + (c.key[1] === 0 ? Math.abs(writtenKey(c.key[0], s.part.tr)) : 0)))); if (n) wd += keyWidth(n) + .7; }
    if (c.ts) wd += tsWidth(...c.ts) + .9;
    if (info[mi].m.rs) wd += 1.7;
    return wd;
  };
  const headerWidth = (mi) => {
    const w = info[mi];
    const clefW = Math.max(...staves.map((s) => clefWidth(w.clefs[s.key]))), keyN = Math.max(0, ...staves.map((s) => (s.part.ins === 'drums' ? 0 : Math.abs(writtenKey(w.key, s.part.tr)))));
    return .7 + clefW + .8 + (keyN ? keyWidth(keyN) + .6 : 0);
  };

  // ---------------------------------------------------------------- the page and the systems
  const sp = settings.page.sp, [pw0, ph0] = PAPER[settings.page.size] || PAPER.a4, [pwm, phm] = settings.page.land ? [ph0, pw0] : [pw0, ph0];
  const PW = pwm / sp, PH = phm / sp, ML = 15 / sp, MR = 15 / sp, MT = 13 / sp, MB = 14 / sp;
  const nameW = (p, first) => textW(first ? p.name : p.abbr, 1.9);
  const indentFirst = Math.max(0, ...parts.map((p) => nameW(p, true))), indentNext = Math.max(0, ...parts.map((p) => nameW(p, false)));
  const bracketW = (parts.length > 1 ? 1.4 : 0) + (parts.some((p) => p.staves.length > 1) ? 1.6 : 0);
  const contentW = PW - ML - MR;
  const natural = (mi, start) => { const p = prepared[mi]; return 1.2 + changeWidth(mi, start) + p.lead + p.ideal.reduce((a, x, i) => a + Math.max(x, p.min[i]), 0); };

  const systems = [];
  let mi = 0;
  while (mi < info.length) {
    const first = !systems.length, nameIndent = first ? indentFirst : indentNext, indent = nameIndent + (nameIndent ? 1.2 : 0) + bracketW;
    const avail = contentW - indent - headerWidth(mi);
    const list = [];
    let used = 0;
    while (mi < info.length) {
      const wd = natural(mi, !list.length);
      if (list.length && used + wd > avail) break;
      list.push(mi);
      used += wd;
      mi++;
      if (info[mi - 1].m.brk) break;
    }
    systems.push({ list, indent, avail, used, brk: info[mi - 1].m.brk });
  }

  // ---------------------------------------------------------------- vertical room of each staff in each system
  const posY = (pos) => 2 - pos * .5; // y from the top line of a staff
  for (const sys of systems) {
    sys.above = {}; sys.below = {}; sys.lyrics = {}; sys.chords = {};
    for (const s of staves) {
      let hi = 4, lo = -4, verses = 0, chords = false, dyn = false, hair = false, words = false, ped = false;
      for (const mi2 of sys.list) {
        const pst = prepared[mi2].st[s.key];
        for (const voice of pst.voices) for (const x of voice) {
          if (x.e.tx) words = true;
          if (x.e.r) continue;
          const top = Math.max(...x.pos), bot = Math.min(...x.pos);
          hi = Math.max(hi, top + (x.up ? 7 : 2)); lo = Math.min(lo, bot - (x.up ? 2 : 7));
          if (x.e.lyr) verses = Math.max(verses, x.e.lyr.length);
          if (x.e.ch) chords = true;
          if (x.e.dyn) dyn = true;
          if (x.e.tp) { if (x.up) hi = Math.max(hi, top + 12); else lo = Math.min(lo, bot - 12); } // the number of the tuplet, past the stems
          if (x.e.art?.some((a) => ['ferm', 'trill', 'mord', 'prall', 'turn', 'up', 'down', 'open', 'stop', 'marc'].includes(a))) hi = Math.max(hi, top + 9);
        }
      }
      for (const l of lines) { const a = evAt.get(l.a); if (a && a.sk === s.key && sys.list.includes(a.mi)) { if (l.k === 'cresc' || l.k === 'dim') hair = true; if (l.k === 'ped') ped = true; if (l.k === '8vb') lo = Math.min(lo, -13); if (l.k === '8va' || l.k === 'trill') hi = Math.max(hi, 11); } }
      // over the notes: the chord symbols, then the staff texts in a row of their own (the tempo, the rehearsal mark and the words of the measure go above all of them)
      const aboveSS = Math.max(0, (hi - 4) * .5) + (chords ? 3.2 : 0) + (words ? 3.2 : 0);
      const names = settings.nshow && s.part.ins !== 'drums' ? 2.2 : 0;
      // under the notes: the dynamics and hairpins, then the pedal, then the names of the notes and the lyrics
      const pedRow = ped ? 2.8 : 0;
      const belowSS = Math.max(0, (-lo - 4) * .5) + (dyn || hair ? 3 : 0) + pedRow + names + verses * 2.6 + (verses ? .6 : 0);
      const namesAt = Math.max(4 + 1.2, 4 + Math.max(0, (-lo - 4) * .5) + 1) + (dyn || hair ? 3 : 0) + pedRow + 1.4;
      sys.above[s.key] = aboveSS; sys.below[s.key] = belowSS; sys.lyrics[s.key] = { verses, at: namesAt - 1.4 + names + 2, names: namesAt }; sys.chords[s.key] = chords; sys.dynRow = { ...(sys.dynRow || {}), [s.key]: dyn || hair };
      sys.lowY = { ...(sys.lowY || {}), [s.key]: 4 + Math.max(0, (-lo - 4) * .5) };
      sys.highY = { ...(sys.highY || {}), [s.key]: -Math.max(0, (hi - 4) * .5) };
    }
    // the tops of the staves inside the system
    let y = 0;
    sys.tops = {};
    sys.row = sys.list.some((m) => info[m].m.tempo && !info[m].m.tempo.hide || info[m].m.mark || info[m].m.text || info[m].m.nav);
    sys.volta = sys.list.some((m) => info[m].m.volta);
    // words or a D.C. followed by a rehearsal mark or a tempo (in the next measure, or a D.C. after words in the same one) may need a second row
    const anchored = (m) => m && ((m.tempo && !m.tempo.hide) || m.mark), loose = (m) => m && (m.text || (m.nav && !['segno', 'coda'].includes(m.nav)));
    sys.rows = sys.row ? (sys.list.some((mi, k) => (loose(info[mi].m) && anchored(info[sys.list[k + 1]]?.m)) || (info[mi].m.text && loose({ nav: info[mi].m.nav }))) ? 2 : 1) : 0;
    sys.extraTop = Math.max(sys.above[staves[0].key], 2) + (sys.row || sys.volta ? 3.2 : 0) + (sys.rows === 2 ? 3.2 : 0) + (sys.row && sys.volta ? 3.4 : 0);
    staves.forEach((s, i) => {
      if (i) { const p = staves[i - 1], samePart = p.part === s.part; y += 4 + Math.max(samePart ? 3.5 : 4.5, sys.below[p.key] + sys.above[s.key] + 1); }
      sys.tops[s.key] = y;
    });
    sys.height = y + 4;
    sys.extraBottom = sys.below[staves[staves.length - 1].key];
  }

  // ---------------------------------------------------------------- pages
  const pages = [];
  const titleH = (score.title ? 5.6 : 0) + (settings.sub ? 3 : 0) + (settings.composer || settings.lyricist ? 3 : 0) + (score.title || settings.composer ? 2 : 0);
  let page = null, y = 0;
  const newPage = () => { page = { w: PW, h: PH, ops: [], systems: [] }; pages.push(page); y = MT + (pages.length === 1 ? titleH : 1.5); };
  newPage();
  systems.forEach((sys, i) => {
    const need = sys.extraTop + sys.height + sys.extraBottom;
    if (page.systems.length && (y + need > PH - MB || systems[i - 1]?.brk === 'page')) newPage();
    sys.page = pages.length - 1;
    sys.y = y + sys.extraTop;
    page.systems.push(sys);
    y += need + 3.5;
  });
  // vertical justification of full pages: the room left goes between the systems
  pages.forEach((pg, pi) => {
    if (pi === pages.length - 1 || pg.systems.length < 2) return;
    const last = pg.systems[pg.systems.length - 1], bottom = last.y + last.height + last.extraBottom, left = PH - MB - bottom;
    if (left <= 0 || left > PH * .35) return;
    pg.systems.forEach((s, k) => { s.y += (left * k) / (pg.systems.length - 1); });
  });

  // ---------------------------------------------------------------- drawing
  const hits = [], boxes = [], at = new Map();
  // how high and how low the notes of each system go (ledger lines, stems): the mark of the note being played covers them
  const reach = new Map();
  let ops = null, pageIndex = 0;
  const glyph = (n, x, y2, s = 1) => { if (G[n]) ops.push({ k: 'g', n, x, y: y2, s }); };
  const line = (x1, y1, x2, y2, w, dash) => ops.push({ k: 'l', x1, y1, x2, y2, w, ...(dash ? { dash } : {}) });
  const rect = (x, y2, w, h) => ops.push({ k: 'r', x, y: y2, w, h });
  const path = (d) => ops.push({ k: 'p', d });
  const spath = (d, w) => ops.push({ k: 'sp', d, w });
  const text = (txt, x, y2, s, o = {}) => { if (txt) ops.push({ k: 't', x, y: y2, s, txt: String(txt), a: o.a || 'start', ...(o.b ? { b: 1 } : {}), ...(o.i ? { i: 1 } : {}), f: o.f || 'serif' }); };
  const glyphText = (txt, x, y2, s = 1) => { let cx = x; for (const c of txt) { const n = c >= '0' && c <= '9' ? DIGITS[+c] : c; if (G[n]) { glyph(n, cx, y2, s); cx += gw(n) * s; } else cx += .5 * s; } return cx - x; };
  const glyphTextW = (txt, s = 1) => [...txt].reduce((a, c) => a + (gw(c >= '0' && c <= '9' ? DIGITS[+c] : c) || .5) * s, 0);
  const f2 = (n) => Math.round(n * 1000) / 1000;
  /** A crescent from (x1, y1) to (x2, y2), bulging by h (negative: up). */
  const curve = (x1, y1, x2, y2, h, thick = .18) => {
    const dx = x2 - x1, c1x = x1 + dx * .25, c2x = x1 + dx * .75;
    const c1y = y1 + h * 1.33, c2y = y2 + h * 1.33, t = h < 0 ? -thick : thick;
    path(`M${f2(x1)} ${f2(y1)}C${f2(c1x)} ${f2(c1y)} ${f2(c2x)} ${f2(c2y)} ${f2(x2)} ${f2(y2)}C${f2(c2x)} ${f2(c2y + t)} ${f2(c1x)} ${f2(c1y + t)} ${f2(x1)} ${f2(y1)}Z`);
  };

  // title, composer, numbers of the pages, copyright
  pages.forEach((pg, pi) => {
    ops = pg.ops;
    let ty = MT;
    if (pi === 0) {
      if (score.title) { ty += 3.6; text(score.title, PW / 2, ty, 3.6, { a: 'middle', b: 1 }); ty += 1.6; }
      if (settings.sub) { ty += 2.2; text(settings.sub, PW / 2, ty, 2.2, { a: 'middle' }); ty += .8; }
      if (settings.composer || settings.lyricist) { ty += 2.4; if (settings.composer) text(settings.composer, PW - MR, ty, 1.9, { a: 'end' }); if (settings.lyricist) text(settings.lyricist, ML, ty, 1.9, { i: 1 }); }
    } else text(String(pi + 1), pi % 2 ? ML : PW - MR, MT - 2.5, 1.8, { a: pi % 2 ? 'start' : 'end' });
    if (settings.copy && pi === 0) text(settings.copy, PW / 2, PH - MB / 2, 1.5, { a: 'middle' });
  });

  // where each event is drawn (for ties, slurs, hairpins across measures)
  const placed = new Map(); // event id → {x, y (top line), up, stemEnd, headW, sys, sk, pos, mi, ys: [y of heads]}

  for (const sys of systems) {
    ops = pages[sys.page].ops;
    pageIndex = sys.page;
    curSys = sys;
    const x0 = ML + sys.indent, first = systems[0] === sys;
    const top = (sk) => sys.y + sys.tops[sk];
    const lastStaff = staves[staves.length - 1];
    const sysBottom = top(lastStaff.key) + 4;
    const right = PW - MR;

    // stretch: widths with the stretch factor f, f chosen to fill the line (the last system only if it is long enough)
    const widthAt = (f) => sys.list.reduce((a, mi2, k) => { const p = prepared[mi2]; return a + 1.2 + changeWidth(mi2, k === 0) + p.lead + p.ideal.reduce((b, x, i) => b + Math.max(p.min[i], x * f), 0); }, 0);
    const target = right - x0 - headerWidth(sys.list[0]);
    let f = 1;
    const lastSys = systems[systems.length - 1] === sys;
    if (!lastSys || widthAt(1) > target * .6) { let lo = .5, hi = 8; for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; if (widthAt(m) > target) hi = m; else lo = m; } f = lo; }
    const stretched = lastSys && f === 1;

    // staff lines, names, brackets, the line at the start
    const sysRight = stretched ? x0 + headerWidth(sys.list[0]) + widthAt(1) : right;
    sys._left = x0 + headerWidth(sys.list[0]);
    sys._right = sysRight;
    for (const s of staves) for (let l = 0; l < 5; l++) line(x0, top(s.key) + l, sysRight, top(s.key) + l, STAFF_LINE);
    if (staves.length > 1) line(x0, top(staves[0].key), x0, sysBottom, THIN);
    for (const p of parts) {
      const t0 = top(p.id + '.0'), t1 = top(p.id + '.' + (p.staves.length - 1)) + 4, nm = first ? p.name : p.abbr;
      if (nm) text(nm, ML + (first ? indentFirst : indentNext), (t0 + t1) / 2 + .7, 1.9, { a: 'end' });
      if (p.staves.length > 1) brace(x0 - .35, t0, t1);
    }
    if (parts.length > 1) { const bx = x0 - (parts.some((p) => p.staves.length > 1) ? 2.2 : .8); rect(bx - .5, top(staves[0].key) - .2, .5, sysBottom - top(staves[0].key) + .4); glyph('brackettips.up', bx - .5, top(staves[0].key) - .2); glyph('brackettips.down', bx - .5, sysBottom + .2); }

    // the header: clef and key of every staff
    let hx = x0 + .7;
    const w0 = info[sys.list[0]];
    for (const s of staves) drawClef(w0.clefs[s.key], hx, top(s.key), false);
    hx += Math.max(...staves.map((s) => clefWidth(w0.clefs[s.key]))) + .8;
    const keyN = Math.max(0, ...staves.map((s) => (s.part.ins === 'drums' ? 0 : Math.abs(writtenKey(w0.key, s.part.tr)))));
    for (const s of staves) if (s.part.ins !== 'drums') drawKey(writtenKey(w0.key, s.part.tr), w0.clefs[s.key], hx, top(s.key));
    hx += keyN ? keyWidth(keyN) + .6 : 0;
    // the number of the first measure, from the second system
    if (!first && w0.num > 1) text(String(w0.num), x0, top(staves[0].key) - 1.6, 1.5, { i: 1 });

    let mx = hx;
    // the row of marks over the system (rehearsal marks, tempos, words, D.C.…): each starts after the one before, also across measures
    const rowEnd = [!first && w0.num > 1 ? x0 + textW(String(w0.num), 1.5, { i: 1 }) + .6 : -Infinity, -Infinity];
    /** The row (0 the lowest) where a block from x, w wide, fits; if none, x is moved after the lowest row. */
    const fit = (x, w) => { for (let r = 0; r < Math.max(1, sys.rows); r++) if (x >= rowEnd[r] + .8) { rowEnd[r] = x + w; return [r, x]; } const nx = rowEnd[0] + .8; rowEnd[0] = nx + w; return [0, nx]; };
    sys.list.forEach((mi2, k) => {
      const P = prepared[mi2], w = P.w, m = w.m, start = mx;
      let cx = mx;
      // changes at the start of the measure
      const ch = changes(mi2, k === 0);
      if (Object.keys(ch.clef).length) { for (const [sk, c] of Object.entries(ch.clef)) drawClef(c, cx + .2, top(sk), true); cx += Math.max(...Object.values(ch.clef).map((c) => clefWidth(c, true))) + .6; }
      if (ch.key && k > 0) {
        let wmax = 0;
        for (const s of staves) {
          if (s.part.ins === 'drums') continue;
          const nk = writtenKey(ch.key[1], s.part.tr), ok = writtenKey(ch.key[0], s.part.tr), c = w.clefs[s.key];
          let kx = cx;
          if (nk === 0 && ok !== 0) { for (const p of keyPositions(ok, c)) { glyph('accidentals.natural', kx, top(s.key) + posY(p)); kx += 1; } }
          kx += drawKey(nk, c, kx, top(s.key));
          wmax = Math.max(wmax, kx - cx);
        }
        if (wmax) cx += wmax + .7;
      }
      if (ch.ts) { for (const s of staves) drawTime(ch.ts[0], ch.ts[1], cx, top(s.key)); cx += tsWidth(...ch.ts) + .9; }
      // a start repeat comes after a new clef, key or time signature (as in printed music), or on the barline itself
      if (m.rs) { const rx = cx > start ? cx - .3 : start + .1; barRepeat(rx, true); cx = rx + 1.7; }
      cx += 1.2 + P.lead;
      // the columns
      const xs = new Map();
      let px = cx;
      P.cols.forEach((c, i) => { xs.set(c.at, px); px += Math.max(P.min[i], P.ideal[i] * f); });
      const end = px;
      for (const s of staves) boxes.push({ page: pageIndex, mi: mi2, sk: s.key, x0: start, x1: end, top: top(s.key), mid: CLEF_MID[w.clefs[s.key]] ?? 34, clef: w.clefs[s.key], cols: P.cols.map((c) => ({ at: c.at, x: xs.get(c.at) })), len: w.len, sys: systems.indexOf(sys) });
      // events
      for (const s of staves) drawStaff(P.st[s.key], s, mi2, xs, cx - P.lead - .8, end, top(s.key), sys);
      // above the system: tempo, rehearsal mark, words, signs, volta
      const tt = top(staves[0].key) - Math.max(2.4, sys.above[staves[0].key] + 1.4);
      // the mark, the tempo, a segno or coda and the words of the measure make one block, from the start of the measure
      const markW = m.mark ? textW(m.mark, 2.2, { b: 1 }) + 1 : 0, showTempo = m.tempo && !m.tempo.hide, sign = m.nav === 'segno' || m.nav === 'coda';
      const firstX = P.cols[0] ? xs.get(P.cols[0].at) : cx;
      const parts = [];
      if (m.mark) parts.push(['mark', markW]);
      if (showTempo) parts.push(['tempo', tempoW(m.tempo)]);
      if (sign) parts.push(['sign', 2.4]);
      if (m.text) parts.push(['text', textW(m.text, 1.9, { i: 1 })]);
      if (parts.length) {
        const bx0 = m.mark ? start - .1 : firstX, bw = parts.reduce((a, [, w], q) => a + w + (q ? (parts[q - 1][0] === 'mark' ? Math.max(.9, firstX - (start - .1) - markW) : 1) : 0), 0);
        const [r, bx] = fit(bx0, bw), y = tt - r * 3.2;
        let ax = bx;
        parts.forEach(([kind, w], q) => {
          if (q) ax += parts[q - 1][0] === 'mark' ? Math.max(.9, firstX - (start - .1) - markW) : 1;
          if (kind === 'mark') { rect(ax, y - 2.6, w, .12); rect(ax, y + .5, w, .12); rect(ax, y - 2.6, .12, 3.2); rect(ax + w, y - 2.6, .12, 3.22); text(m.mark, ax + w / 2, y - .1, 2.2, { a: 'middle', b: 1 }); }
          else if (kind === 'tempo') drawTempo(m.tempo, ax, y);
          else if (kind === 'sign') glyph('scripts.' + m.nav, ax, y - 1);
          else text(m.text, ax, y, 1.9, { i: 1 });
          ax += w;
        });
      }
      if (m.nav && !sign) {
        // D.C., D.S., Fine…: at the end of the measure, in the row of marks
        const NAV = { fine: 'Fine', dc: 'D.C.', dcfine: 'D.C. al Fine', ds: 'D.S.', dsfine: 'D.S. al Fine', dscoda: 'D.S. al Coda', tocoda: it ? 'Al Coda' : 'To Coda' }, nw = textW(NAV[m.nav], 1.9, { i: 1 });
        const [r, nx] = fit(end - .4 - nw, nw);
        text(NAV[m.nav], nx, tt - r * 3.2, 1.9, { i: 1 });
      }
      if (m.volta) {
        // over the row of marks when the system has one, so the bracket never crosses a mark, a tempo or words
        const vy = sys.row ? tt - 6 - (sys.rows === 2 ? 3.2 : 0) : top(staves[0].key) - Math.max(3.2, sys.above[staves[0].key] + 2.2);
        const prevSame = k > 0 && info[mi2 - 1]?.m.volta === m.volta, nextSame = sys.list[k + 1] !== undefined && info[mi2 + 1]?.m.volta === m.volta;
        line(start + .2, vy, end - .3, vy, .14);
        if (!prevSame) { line(start + .2, vy, start + .2, vy + 2, .14); text(m.volta, start + .6, vy + 1.9, 1.7); }
        if (!nextSame && /^1/.test(m.volta)) line(end - .3, vy, end - .3, vy + 2, .14);
      }
      // the barline at the end
      const last = k === sys.list.length - 1, kind = m.re ? 'rep' : m.bl || (mi2 === info.length - 1 ? 'final' : 'single');
      barline(kind, end, staves, top, m.re && info[mi2 + 1]?.m.rs && !last);
      mx = end;
    });
  }

  // lines between notes: slurs, hairpins, ottava, pedal, trill (drawn once everything is placed)
  for (const l of lines) {
    const a = placed.get(l.a), b = placed.get(l.b);
    if (!a || !b) continue;
    const segs = [];
    if (a.sys === b.sys) segs.push([a, b, true, true]);
    else {
      const sa = systems[a.sys], sb = systems[b.sys];
      segs.push([a, { ...a, x: sa._right - 1, end: true }, true, false]);
      for (let q = a.sys + 1; q < b.sys; q++) { const sq = systems[q]; segs.push([{ ...a, sys: q, x: sq._left, y: sq.y + sq.tops[a.sk] }, { ...a, sys: q, x: sq._right - 1, y: sq.y + sq.tops[a.sk] }, false, false]); }
      segs.push([{ ...b, x: sb._left - .5 }, b, false, true]);
    }
    for (const [p, q, s0, s1] of segs) {
      ops = pages[systems[p.sys].page].ops;
      const T = p.y, sysq = systems[p.sys];
      if (l.k === 'slur') {
        const above = !(a.up && b.up);
        const ya = above ? (p.up && s0 ? p.stemEnd - .6 : p.topY - 1) : (!p.up && s0 ? p.stemEnd + .6 : p.botY + 1);
        const yb = above ? (q.up && s1 ? q.stemEnd - .6 : q.topY - 1) : (!q.up && s1 ? q.stemEnd + .6 : q.botY + 1);
        const x1 = s0 ? p.x + p.headW / 2 : p.x, x2 = s1 ? q.x + q.headW / 2 : q.x;
        let h = Math.min(2.2, .7 + (x2 - x1) * .05);
        // what lies between must stay under (or over) the slur
        for (const [, z] of placed) if (z.sys === p.sys && z.sk === p.sk && z.x > x1 && z.x < x2) { const lim = above ? z.topY - .8 : z.botY + .8, base = ya + ((yb - ya) * (z.x - x1)) / Math.max(1, x2 - x1); if (above && lim < base - h) h = Math.min(4, base - lim); if (!above && lim > base + h) h = Math.min(4, lim - base); }
        curve(x1, ya, x2, yb, above ? -h : h, .2);
      } else if (l.k === 'cresc' || l.k === 'dim') {
        // next to a dynamic at either end, not over it
        const dw = (d) => (d ? d.length * 1.15 : 0);
        const yy = Math.max(T + 4 + 2.4, (sysq.lowY?.[p.sk] ?? 4) + T + 1.6) + 0.4, o = .55;
        let x1 = s0 && p.dyn ? p.x + p.headW / 2 + dw(p.dyn) / 2 + .5 : p.x, x2 = s1 ? (q.dyn && q !== p ? q.x + q.headW / 2 - dw(q.dyn) / 2 - .5 : q.x + q.headW) : q.x;
        if (x2 - x1 < 2) x2 = x1 + 2;
        const open = l.k === 'cresc' ? [s0 ? 0 : o * .5, s1 ? o : o * .5] : [s0 ? o : o * .5, s1 ? 0 : o * .5];
        line(x1, yy - open[0], x2, yy - open[1], .13); line(x1, yy + open[0], x2, yy + open[1], .13);
      } else if (l.k === '8va' || l.k === '8vb') {
        const up = l.k === '8va', yy = up ? Math.min(T - 2.5, p.topY - 2) : Math.max(T + 6.5, p.botY + 3), x2 = s1 ? q.x + q.headW : q.x;
        let xs2 = p.x;
        if (s0) { glyph('eight', p.x, yy + (up ? .9 : .9), .8); text(up ? 'va' : 'vb', p.x + 1.3, yy + .9, 1.4, { i: 1 }); xs2 = p.x + 3.2; }
        line(xs2, yy - .9 + (up ? 0 : 0), x2, yy - .9, .12, '.5 .4');
        if (s1) line(x2, yy - .9, x2, yy + (up ? .4 : -2.2), .12);
      } else if (l.k === 'ped') {
        // a row of its own, under the dynamics and the hairpins
        const yy = Math.max(T + 4 + 2.6, (sysq.lowY?.[p.sk] ?? 4) + T + 1.8) + .5 + (sysq.dynRow?.[p.sk] ? 2.8 : 0), x2 = s1 ? q.x + q.headW : q.x;
        if (s0) glyph('pedal.Ped', p.x - .6, yy);
        if (s1) glyph('pedal.*', x2, yy);
      } else if (l.k === 'trill') {
        const yy = Math.min(T - 2.2, p.topY - 2), x2 = s1 ? q.x + q.headW : q.x;
        let xs2 = p.x;
        if (s0) { glyph('scripts.trill', p.x, yy); xs2 = p.x + 2.4; }
        let d = `M${f2(xs2)} ${f2(yy - .4)}`;
        for (let x = xs2; x < x2 - .6; x += .6) d += `L${f2(x + .3)} ${f2(yy - .8)}L${f2(x + .6)} ${f2(yy - .4)}`;
        spath(d, .14);
      }
    }
  }

  for (const a of at.values()) {
    const r = reach.get(a.sys);
    if (r) { a.y0 = Math.min(a.y0, r.lo - .4); a.y1 = Math.max(a.y1, r.hi + .4); }
    delete a.sys;
  }
  return { pages: pages.map((p) => ({ w: p.w, h: p.h, ops: p.ops })), hits, boxes, at, systems: systems.map((s) => ({ page: s.page, y: s.y, h: s.height, list: s.list, x0: s._left, x1: s._right })), size: [pwm, phm], sp };

  // ================================================================ drawing helpers (hoisted)

  function brace(x, t0, t1) {
    const h2 = t1 - t0, w = Math.min(1.6, .45 + h2 * .06), mid = (t0 + t1) / 2;
    const d = `M${f2(x)} ${f2(t0)}C${f2(x - w * 1.3)} ${f2(t0 + h2 * .12)} ${f2(x + w * .4)} ${f2(mid - h2 * .12)} ${f2(x - w)} ${f2(mid)}C${f2(x + w * .4)} ${f2(mid + h2 * .12)} ${f2(x - w * 1.3)} ${f2(t1 - h2 * .12)} ${f2(x)} ${f2(t1)}`
      + `C${f2(x - w * .8)} ${f2(t1 - h2 * .12)} ${f2(x + w * .9)} ${f2(mid + h2 * .14)} ${f2(x - w * .78)} ${f2(mid)}C${f2(x + w * .9)} ${f2(mid - h2 * .14)} ${f2(x - w * .8)} ${f2(t0 + h2 * .12)} ${f2(x)} ${f2(t0)}Z`;
    path(d);
  }
  function drawClef(c, x, t, small) {
    const [g, pos, eight] = CLEF_DRAW[c] || CLEF_DRAW.G, n = g + (small ? '_change' : '');
    glyph(n, x, t + posY(pos));
    if (eight) { const s = small ? .55 : .65, w = gw(n), ey = eight === 'b' ? t + posY(pos) + (c[0] === 'F' ? 4.3 : 4.9) * (small ? .8 : 1) : t + posY(pos) - (small ? 5.2 : 6.2); glyph('eight', x + w / 2 - gw('eight') * s / 2, ey, s); }
  }
  /** The key: returns its width. */
  function drawKey(f, clef, x, t) {
    const ps = keyPositions(f, clef), g = f > 0 ? 'accidentals.sharp' : 'accidentals.flat';
    ps.forEach((p, i) => glyph(g, x + i * 1.0, t + posY(p)));
    return ps.length * 1.0;
  }
  function drawTime(ts, sym, x, t) {
    if (sym === 'c' || sym === 'cut') { glyph(sym === 'c' ? 'timesig.C44' : 'timesig.C22', x, t + 2); return; }
    const w = tsWidth(ts, '');
    for (const [txt, yy] of [[String(ts[0]), t + 2], [String(ts[1]), t + 4]]) { const ww = glyphTextW(txt); glyphText(txt, x + (w - ww) / 2, yy); }
  }
  function tempoW(tp) {
    const s = .7, head = tp.bu === 1 ? 'noteheads.s0' : tp.bu === 2 ? 'noteheads.s1' : 'noteheads.s2';
    return (tp.text ? textW(tp.text, 2, { b: 1 }) + .8 : 0) + gw(head) * s + (tp.bu >= 8 ? .7 : .2) + (tp.dot ? .5 : 0) + .3 + textW('= ' + tp.bpm, 2);
  }
  function drawTempo(tp, x, y2) {
    let cx = x;
    if (tp.text) { text(tp.text, cx, y2, 2, { b: 1 }); cx += textW(tp.text, 2, { b: 1 }) + .8; }
    const s = .7, head = tp.bu === 1 ? 'noteheads.s0' : tp.bu === 2 ? 'noteheads.s1' : 'noteheads.s2';
    glyph(head, cx, y2 - .35, s);
    if (tp.bu > 1) { line(cx + gw(head) * s - .05, y2 - .35, cx + gw(head) * s - .05, y2 - 2.8, .1); if (tp.bu >= 8) glyph('flags.u' + Math.log2(tp.bu), cx + gw(head) * s - .1, y2 - 2.8, s); }
    cx += gw(head) * s + (tp.bu >= 8 ? .7 : .2);
    if (tp.dot) { glyph('dots.dot', cx + .1, y2 - .35, s); cx += .5; }
    text('= ' + tp.bpm, cx + .3, y2, 2);
    return cx + .3 + textW('= ' + tp.bpm, 2) - x;
  }
  function barRepeat(x, startSide) {
    for (const s of staves) {
      const t = curTop(s.key);
      if (startSide) { rect(x, t, THICK, 4); line(x + THICK + .45, t, x + THICK + .45, t + 4, THIN); glyph('dots.dot', x + THICK + .8, t + 1.5); glyph('dots.dot', x + THICK + .8, t + 2.5); }
    }
  }
  function curTop(sk) { return curSys.y + curSys.tops[sk]; }
  function barline(kind, x, list, top, both) {
    for (const p of parts) {
      const t0 = top(p.id + '.0'), t1 = top(p.id + '.' + (p.staves.length - 1)) + 4;
      if (kind === 'none') continue;
      if (kind === 'double') { line(x - .55, t0, x - .55, t1, THIN); line(x, t0, x, t1, THIN); }
      else if (kind === 'final') { line(x - .85, t0, x - .85, t1, THIN); rect(x - THICK, t0, THICK, t1 - t0); }
      else if (kind === 'rep') {
        line(x - .85, t0, x - .85, t1, THIN); rect(x - THICK, t0, THICK, t1 - t0);
        for (let i = 0; i < p.staves.length; i++) { const t = top(p.id + '.' + i); glyph('dots.dot', x - 1.7, t + 1.5); glyph('dots.dot', x - 1.7, t + 2.5); }
      } else if (kind === 'dashed') line(x, t0, x, t1, THIN, '.5 .35');
      else line(x, t0, x, t1, THIN);
    }
    void both; void list;
  }

  function drawStaff(pst, s, mi2, xs, mStart, mEnd, T, sys) {
    curSys = sys;
    const sk = s.key, drums = s.part.ins === 'drums';
    const yOf = (p) => T + posY(p);
    for (const voice of pst.voices) {
      const drawnBeams = new Set();
      for (const x of voice) {
        const e = x.e, ref = `${mi2}:${sk}:${x.v}:${x.ei}`;
        let ex = e.d === 0 ? (mStart + mEnd) / 2 - gw('rests.0') / 2 : xs.get(x.at);
        if (ex === undefined) continue;
        ops.push({ k: 'o', r: ref });
        if (e.r) {
          if (!e.hid || opt.hidden) {
            const shift = pst.two ? (x.v === 0 ? 4 : -4) : 0, g = REST[e.d];
            const ry = yOf((e.d <= 1 ? 2 : 0) + shift);
            glyph(g, ex, ry);
            if (e.dt) for (let k = 0; k < e.dt; k++) glyph('dots.dot', ex + gw(g) + .35 + k * .5, yOf((e.d <= 1 ? 2 : 0) + shift + 1));
            const b = G[g][2];
            hits.push({ page: pageIndex, x: ex + b[0], y: ry + b[1], w: b[2] - b[0], h: b[3] - b[1], r: ref, n: -1, hid: e.hid ? 1 : 0 });
            if (e.hid) ops[ops.length - 1].ghost = 1;
          }
          at.set(e.id, { page: pageIndex, x: ex, y0: sys.y - 1, y1: sys.y + sys.height + 1, sy: sys.y, sys });
          placed.set(e.id, { x: ex, y: T, up: true, stemEnd: T, headW: 1.3, sys: systems.indexOf(sys), sk, topY: T, botY: T + 4, mi: mi2, dyn: e.dyn });
          drawMarks(x, ex, T, sk, sys, ref, 1.3, T, T + 4, true);
          ops.push({ k: 'c' });
          continue;
        }
        const head0 = headOf(e, e.n[0]), hw = gw(head0);
        // ledger lines
        const hiP = Math.max(...x.pos), loP = Math.min(...x.pos);
        const lx0 = ex - .35 + (x.shift.some((q) => q < 0) ? -(hw - STEM) : 0), lx1 = ex + hw + .35 + (x.shift.some((q) => q > 0) ? hw - STEM : 0);
        for (let p = 6; p <= hiP; p += 2) line(lx0, yOf(p), lx1, yOf(p), LEDGER);
        for (let p = -6; p >= loP; p -= 2) line(lx0, yOf(p), lx1, yOf(p), LEDGER);
        // heads, accidentals, dots
        const cols = accColumns(x), accLeft = ex - (x.shift.some((q) => q < 0) ? hw - STEM : 0) - .2;
        e.n.forEach((n, i) => {
          const g = headOf(e, n), hx = ex + x.shift[i] * (hw - STEM), hy = yOf(x.pos[i]);
          ops.push({ k: 'g', n: g, x: hx, y: hy, s: 1, nr: ref + ':' + i });
          hits.push({ page: pageIndex, x: hx, y: hy - .55, w: gw(g), h: 1.1, r: ref, n: i });
          if (e.d >= 1 && drums && false) void 0;
        });
        for (const a of cols.list) glyph(a.g, accLeft - cols.off[a.col], yOf(a.p));
        if (e.dt) {
          const dx = ex + hw + (x.shift.some((q) => q > 0) ? hw - STEM : 0) + .35;
          const used = new Set();
          for (const p of x.pos) { let dp = p % 2 === 0 ? p + 1 : p; if (used.has(dp)) dp -= 2; used.add(dp); for (let k = 0; k < e.dt; k++) glyph('dots.dot', dx + k * .5, yOf(dp)); }
        }
        if (e.art?.includes('arp')) { const yTop = yOf(hiP) - .6, yBot = yOf(loP) + .6, ax = accLeft - (cols.list.length ? cols.width : 0) - 1; for (let yy = yTop; yy < yBot; yy += 1) glyph('scripts.arpeggio', ax, yy + 1); }
        // the stem
        let stemEnd = null;
        const stemX = x.up ? ex + hw - STEM / 2 : ex + STEM / 2;
        if (e.d >= 2) {
          const far = x.up ? hiP : loP, near = x.up ? loP : hiP;
          let len = 7 + Math.max(0, x.flags - 2) * 1.5;
          // reach at least the middle line
          if (x.up && far + len < 0) len = -far;
          if (!x.up && far - len > 0) len = far;
          stemEnd = yOf(x.up ? far + len : far - len);
          if (x.beam) stemEnd = beamEnd(x, voice, drawnBeams, xs, yOf);
          line(stemX, yOf(near), stemX, stemEnd, STEM);
          if (x.flags) glyph((x.up ? 'flags.u' : 'flags.d') + (x.flags + 2), stemX - STEM / 2, stemEnd);
        }
        const ys = x.pos.map(yOf), topY = Math.min(...ys, stemEnd ?? Infinity) , botY = Math.max(...ys, stemEnd ?? -Infinity);
        at.set(e.id, { page: pageIndex, x: ex, y0: sys.y - 1, y1: sys.y + sys.height + 1, sy: sys.y, sys });
        { const r = reach.get(sys) || { lo: Infinity, hi: -Infinity }; r.lo = Math.min(r.lo, topY - .6); r.hi = Math.max(r.hi, botY + .6); reach.set(sys, r); }
        placed.set(e.id, { x: ex, y: T, up: x.up, stemEnd: stemEnd ?? (x.up ? Math.min(...ys) : Math.max(...ys)), headW: hw, sys: systems.indexOf(sys), sk, topY: Math.min(...ys), botY: Math.max(...ys), mi: mi2, ys, pos: x.pos, n: e.n, dyn: e.dyn });
        drawMarks(x, ex, T, sk, sys, ref, hw, topY, botY, false, stemEnd, stemX);
        ops.push({ k: 'c' });
      }
      // beams of the voice
      for (const g of drawnBeams) drawBeam(g, xs, yOf);
      // tuplets
      const seen = new Set();
      for (const x of voice) {
        const tp = x.e.tp;
        if (!tp || seen.has(x)) continue;
        const grp = [];
        for (const y of voice.slice(voice.indexOf(x))) { if (y.e.tp?.[2] === tp[2] && y.e.tp[0] === tp[0]) { grp.push(y); seen.add(y); } else break; }
        const xa = xs.get(grp[0].at), lastX = grp[grp.length - 1], xb = xs.get(lastX.at) + 1.3;
        const notes = grp.filter((y) => !y.e.r), up = notes.length ? notes[0].up : true;
        const ends = grp.map((y) => placed.get(y.e.id)).filter(Boolean);
        const yy = up ? Math.min(T - 1, ...ends.map((p) => Math.min(p.stemEnd, p.topY))) - 1.2 : Math.max(T + 5, ...ends.map((p) => Math.max(p.stemEnd, p.botY))) + 1.2;
        const beamed = notes.length === grp.length && grp.every((y) => y.beam && y.beam === grp[0].beam);
        const num = String(tp[0]), nw = glyphTextW(num, .7), cxm = (xa + xb) / 2;
        if (!beamed) { line(xa, yy + (up ? .6 : -.6), xa, yy, .12); line(xb, yy + (up ? .6 : -.6), xb, yy, .12); line(xa, yy, cxm - nw / 2 - .3, yy, .12); line(cxm + nw / 2 + .3, yy, xb, yy, .12); }
        glyphText(num, cxm - nw / 2, yy + .7, .7);
      }
      // ties
      for (const x of voice) {
        if (x.e.r) continue;
        const nx = voice[voice.indexOf(x) + 1];
        x.e.n.forEach((n, i) => {
          if (!n.ti) return;
          const a = placed.get(x.e.id);
          let b = nx ? placed.get(nx.e.id) : null;
          if (!nx) { const nm = info[mi2 + 1]?.m.s?.[sk]?.[x.v]?.[0]; if (nm && !nm.r && nm.n.some((q) => q.s === n.s)) b = { pending: nm.id }; else return; }
          else if (nx.e.r || !nx.e.n.some((q) => q.s === n.s)) return;
          const down = x.e.n.length > 1 ? i < x.e.n.length / 2 : x.up;
          const y1 = yOf(x.pos[i]) + (down ? .55 : -.55), x1 = a.x + a.headW + .15;
          ties.push({ x1, y1, down, s: n.s, sys: systems.indexOf(sys), page: pageIndex, to: b.pending || nx.e.id, sk });
        });
      }
    }
    void drums;
  }

  /** The end of the stem of x on its beam (the beam is worked out once for the whole group). */
  function beamEnd(x, voice, drawn, xs, yOf) {
    const g = x.beam;
    if (!g._line) {
      const up = g[0].up, minLen = 6 + (Math.max(...g.map((y) => flagsOf(y.e.d))) - 1) * 1.5;
      const pts = g.map((y) => ({ x: xs.get(y.at) + (up ? gw(headOf(y.e, y.e.n[0])) - STEM / 2 : STEM / 2), p: up ? Math.max(...y.pos) : Math.min(...y.pos) }));
      const firstP = pts[0].p, lastP = pts[pts.length - 1].p, inner = pts.slice(1, -1).map((q) => q.p);
      let rise = (lastP - firstP) * .5 * .5;
      if (inner.some((p) => (up ? p > Math.max(firstP, lastP) : p < Math.min(firstP, lastP)))) rise = 0;
      rise = Math.max(-1, Math.min(1, rise));
      const x0 = pts[0].x, x1 = pts[pts.length - 1].x, k = x1 > x0 ? -rise / (x1 - x0) : 0;
      // y of the beam at x: y0 + k (x - x0); y0 such that every stem is long enough and reaches the middle line
      let y0 = up ? Infinity : -Infinity;
      for (const q of pts) {
        const need = up ? yOf(q.p + minLen) : yOf(q.p - minLen), mid = yOf(0);
        const lim = up ? Math.min(need, q.p < -4 ? mid : need) : Math.max(need, q.p > 4 ? mid : need);
        const y0q = lim - k * (q.x - x0);
        y0 = up ? Math.min(y0, y0q) : Math.max(y0, y0q);
      }
      g._line = { x0, y0, k, up, pts };
    }
    drawn.add(g);
    const L = g._line, sx = xs.get(x.at) + (L.up ? gw(headOf(x.e, x.e.n[0])) - STEM / 2 : STEM / 2);
    return L.y0 + L.k * (sx - L.x0);
  }
  function drawBeam(g, xs, yOf) {
    const L = g._line;
    if (!L) return;
    const xsAt = g.map((y) => xs.get(y.at) + (L.up ? gw(headOf(y.e, y.e.n[0])) - STEM / 2 : STEM / 2));
    const yAt = (x) => L.y0 + L.k * (x - L.x0);
    const band = (xa, xb, lvl) => {
      const off = (L.up ? 1 : -1) * lvl * BEAM_GAP, h = L.up ? BEAM : -BEAM;
      const ya = yAt(xa) + off, yb = yAt(xb) + off;
      path(`M${f2(xa - STEM / 2)} ${f2(ya)}L${f2(xb + STEM / 2)} ${f2(yb)}L${f2(xb + STEM / 2)} ${f2(yb + h)}L${f2(xa - STEM / 2)} ${f2(ya + h)}Z`);
    };
    band(xsAt[0], xsAt[xsAt.length - 1], 0);
    const lv = g.map((y) => flagsOf(y.e.d));
    for (let L2 = 2; L2 <= Math.max(...lv); L2++) {
      let i = 0;
      while (i < g.length) {
        if (lv[i] < L2) { i++; continue; }
        let j = i;
        while (j + 1 < g.length && lv[j + 1] >= L2 && !(g[j + 1].e.bm === 'b')) j++;
        if (j > i) band(xsAt[i], xsAt[j], L2 - 1);
        else { const left = i > 0 && (i === g.length - 1 || (g[i - 1].e.dt)); const xa = left ? xsAt[i] - 1.1 : xsAt[i], xb = left ? xsAt[i] : xsAt[i] + 1.1; band(xa, xb, L2 - 1); }
        i = j + 1;
      }
    }
  }

  /** Articulations, dynamics, lyrics, chord symbols and words of an event. */
  function drawMarks(x, ex, T, sk, sys, ref, hw, topY, botY, rest, stemEnd, stemX) {
    const e = x.e, cx = ex + hw / 2;
    // near the head, on the side away from the stem
    const near = (e.art || []).filter((a) => ['stac', 'stacc', 'ten', 'acc', 'port'].includes(a));
    if (near.length && !rest) {
      const below = x.up;
      let yy = below ? botY + .9 : topY - .9;
      for (const a of near) {
        let g = { stac: 'scripts.staccato', ten: 'scripts.tenuto', acc: 'scripts.sforzato', stacc: below ? 'scripts.dstaccatissimo' : 'scripts.ustaccatissimo', port: below ? 'scripts.dportato' : 'scripts.uportato' }[a];
        // inside the staff, staccato and tenuto go in a space
        let py = yy;
        if (py > T && py < T + 4 && (a === 'stac' || a === 'ten')) { const rel = py - T, sp2 = Math.round(rel - .5) + .5; py = T + sp2; }
        if (a === 'acc' && py > T - .5 && py < T + 4.5) py = below ? Math.max(py, T + 5) : Math.min(py, T - 1);
        const b = G[g][2];
        glyph(g, cx - (b[0] + b[2]) / 2, py);
        yy += below ? 1.1 : -1.1;
      }
    }
    // above the staff
    const far = (e.art || []).filter((a) => ['ferm', 'trill', 'mord', 'prall', 'turn', 'up', 'down', 'open', 'stop', 'marc'].includes(a));
    if (far.length) {
      let yy = Math.min(T - 1.2, topY - 1.4, stemEnd !== undefined && stemEnd !== null && x.up ? stemEnd - 1 : Infinity);
      for (const a of far) {
        const g = { ferm: 'scripts.ufermata', trill: 'scripts.trill', mord: 'scripts.mordent', prall: 'scripts.prall', turn: 'scripts.turn', up: 'scripts.upbow', down: 'scripts.downbow', open: 'scripts.open', stop: 'scripts.stopped', marc: 'scripts.umarcato' }[a];
        const b = G[g][2];
        glyph(g, cx - (b[0] + b[2]) / 2, yy - b[3]);
        yy -= (b[3] - b[1]) + .5;
      }
    }
    if (e.art?.includes('breath')) glyph('scripts.rcomma', ex + hw + 1.2, T - .6);
    // dynamics, under the staff
    if (e.dyn) {
      const yy = Math.max(T + 4 + 2.6, (sys.lowY?.[sk] ?? 4) + T + 1.8) + .5, w = glyphTextW(e.dyn);
      glyphText(e.dyn, cx - w / 2, yy);
    }
    // chord symbols, over the staff
    if (e.ch) {
      const yy = T - Math.max(1.6, (sys.highY?.[sk] ? -sys.highY[sk] : 0) + 1.6);
      drawChord(prettyChord(e.ch), ex, yy);
    }
    if (e.tx) text(e.tx, ex, T - Math.max(1.8, (sys.highY?.[sk] ? -sys.highY[sk] : 0) + 1.8) - (sys.chords[sk] ? 3.2 : 0), 1.8, { i: 1 });
    // the names of the notes, under the staff (the highest note first)
    if (settings.nshow && !rest && sys.lyrics[sk].names && partOfKey(sk)?.ins !== 'drums') {
      const ns = [...e.n].sort((a, b) => b.s - a.s).map((n) => nameOf(n, settings.nl || (it ? 'it' : 'en'), false));
      text(ns.join(' '), cx, T + sys.lyrics[sk].names, ns.join('').length > 6 ? 1.2 : 1.45, { a: 'middle', f: 'sans' });
    }
    // lyrics
    if (e.lyr) e.lyr.forEach((syl, k) => {
      if (!syl) return;
      const yy = T + sys.lyrics[sk].at + k * 2.6, show = syl.replace(/[-_]$/, ''), w = textW(show, 2);
      text(show, cx, yy, 2, { a: 'middle' });
      lyricEnds.push({ id: e.id, sk, k, sys: systems.indexOf(sys), page: pageIndex, x0: cx - w / 2, x1: cx + w / 2, y: yy, hy: /-$/.test(syl), ext: /_$/.test(syl), mi: x.v * 0 + 0, v: x.v });
    });
    void ref; void stemX;
  }
  function drawChord(txt, x, y2) {
    const m = /^([A-G])([♯♭]?)(.*?)(?:\/([A-G])([♯♭]?))?$/.exec(txt);
    if (!m) { text(txt, x, y2, 2.1, { b: 0 }); return; }
    let cx = x;
    text(m[1], cx, y2, 2.2); cx += textW(m[1], 2.2);
    if (m[2]) { glyph(m[2] === '♯' ? 'accidentals.sharp' : 'accidentals.flat', cx + .1, y2 - 1.6, .62); cx += .8; }
    if (m[3]) { text(m[3], cx + .05, y2 - .5, 1.6); cx += textW(m[3], 1.6) + .1; }
    if (m[4]) { text('/' + m[4], cx, y2, 2.2); cx += textW('/' + m[4], 2.2); if (m[5]) glyph(m[5] === '♯' ? 'accidentals.sharp' : 'accidentals.flat', cx + .1, y2 - 1.6, .62); }
  }
}

// state shared by the helpers while drawing (they are hoisted inside engrave, so they read these from the module)
let curSys = null;
const ties = [], lyricEnds = [];

/** engrave(), then the ties and the hyphens of the lyrics, which need to know where the next notes are. */
export function layout(score, opt = {}) {
  ties.length = 0; lyricEnds.length = 0;
  const r = engrave(score, opt);
  finish(r);
  return r;
}

function finish(r) {
  const f2 = (n) => Math.round(n * 1000) / 1000;
  const sysOf = r.systems;
  // ties: to the next head of the same note, or to the end of the system and from the start of the next one
  for (const t of ties) {
    const to = r.at.get(t.to);
    const ops = r.pages[t.page].ops;
    const curveTo = (opsX, x1, y1, x2, down) => {
      const h = Math.min(1, .35 + (x2 - x1) * .06) * (down ? 1 : -1), dx = x2 - x1, th = down ? .16 : -.16;
      opsX.push({ k: 'p', d: `M${f2(x1)} ${f2(y1)}C${f2(x1 + dx * .25)} ${f2(y1 + h * 1.3)} ${f2(x1 + dx * .75)} ${f2(y1 + h * 1.3)} ${f2(x2)} ${f2(y1)}C${f2(x1 + dx * .75)} ${f2(y1 + h * 1.3 + th)} ${f2(x1 + dx * .25)} ${f2(y1 + h * 1.3 + th)} ${f2(x1)} ${f2(y1)}Z` });
    };
    if (!to) continue;
    // the system of the note tied to: by its top (sy; y0 and y1 are the mark of the note played, which reaches past it)
    const toSys = sysOf.findIndex((s) => s.page === to.page && Math.abs(to.sy - s.y) < .01);
    if (toSys === t.sys || toSys < 0) curveTo(ops, t.x1, t.y1, to.x - .15, t.down);
    else {
      const a = sysOf[t.sys], b = sysOf[toSys];
      curveTo(ops, t.x1, t.y1, Math.max(t.x1 + 1.5, (a.x1 || t.x1 + 3) - .5), t.down);
      const yy = t.y1 - a.y + b.y;
      curveTo(r.pages[to.page].ops, Math.max((b.x0 || to.x - 3), to.x - 3), yy, to.x - .15, t.down);
    }
  }
  // lyrics: a hyphen between two syllables of a word, a line under a syllable held over more notes
  const byLine = new Map();
  for (const l of lyricEnds) { const k = l.sk + ':' + l.k + ':' + l.v; if (!byLine.has(k)) byLine.set(k, []); byLine.get(k).push(l); }
  for (const list of byLine.values()) {
    list.forEach((l, i) => {
      const nx = list[i + 1], ops = r.pages[l.page].ops;
      if (l.hy && nx && nx.sys === l.sys) {
        const gap = nx.x0 - l.x1;
        if (gap > .6) { const mx = (l.x1 + nx.x0) / 2, w = Math.min(1, gap * .5); ops.push({ k: 'l', x1: mx - w / 2, y1: l.y - .6, x2: mx + w / 2, y2: l.y - .6, w: .14 }); }
      } else if (l.ext) {
        const until = nx && nx.sys === l.sys ? nx.x0 - 1 : l.x1 + 3;
        if (until > l.x1 + .4) ops.push({ k: 'l', x1: l.x1 + .3, y1: l.y + .2, x2: until, y2: l.y + .2, w: .12 });
      }
    });
  }
}
