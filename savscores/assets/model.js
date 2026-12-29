/**
 * The score and what it may contain. A score is {title, settings, items}:
 *
 * settings  {sub, composer, lyricist, copy, desc, parts, page, view} (desc: the description of the piece, what it is and means)
 *   parts   [{id, name, abbr, ins, staves: [{clef}], tr, vol, mute, off}]: off, turned off for now (not drawn, not played, its notes stay); ins the instrument (INSTRUMENTS), tr the transposition
 *           in semitones from what is written to what sounds (a clarinet in B♭: -2), vol 0…1
 *   page    {size: a4 | letter, sp: the staff space in mm, land: landscape}
 * items     the measures in order (t: 'm') and the lines between two notes (t: 'sp'), each with an id made here.
 *   measure {id, t: 'm', ts: [n, d] a time signature from here, tsym: 'c' | 'cut', key: fifths -7…7 from here, clef: {staff: clef}
 *           changes of clef at its start, bl: barline at its end (single | double | final | dashed | none), rs: a repeat starts,
 *           re: a repeat ends (times), volta: '1.' over it, tempo: {bpm, bu, dot, text}, mark: rehearsal mark, text: words
 *           above, nav: segno | coda | fine | dc | dcfine | ds | dsfine | dscoda | tocoda, brk: sys | page (a break after it),
 *           pu: its length in ticks when it is shorter (an upbeat), s: {staff: [voice 1, voice 2]}}
 *           staff: '<part id>.<staff index>'; a voice is a list of events
 *   event   {id, d: 1 2 4 8 16 32 64 (0: a rest as long as the measure), dt: dots, r: 1 a rest, n: [notes], tp: [n, m, group]
 *           n in the time of m, st: u | d stem, bm: b (a new beam starts) | j (joined to the one before), art: [articulations],
 *           dyn: dynamic, lyr: [syllable of each verse; '-' at the end joins it to the next one, '_' holds it], ch: chord
 *           symbol, tx: words, hid: 1 hidden (a rest of voice 2), g: 1 a grace note}
 *   note    {s: the step (octave * 7 + C D E F G A B 0…6, C4 = 28), a: alteration -2…2, ti: 1 tied to the next, ac: 1 the
 *           accidental always shown, h: x | d | s | t the shape of the head}
 *   line    {id, t: 'sp', k: slur | cresc | dim | 8va | 8vb | ped | trill, a: event id, b: event id}
 *
 * Ticks: a quarter is 480. The same rules live in lib/scores.php (clean): keep them in step.
 */

export const Q = 480, WHOLE = 1920;
export const DURS = [1, 2, 4, 8, 16, 32, 64];
export const CLEFS = ['G', 'G8', 'G8a', 'F', 'F8', 'C1', 'C3', 'C4', 'perc'];
export const BARS = ['single', 'double', 'final', 'dashed', 'none'];
export const NAVS = ['segno', 'coda', 'fine', 'dc', 'dcfine', 'ds', 'dsfine', 'dscoda', 'tocoda'];
export const ARTS = ['stac', 'stacc', 'ten', 'acc', 'marc', 'port', 'ferm', 'trill', 'mord', 'prall', 'turn', 'up', 'down', 'open', 'stop', 'breath', 'arp'];
export const DYNS = ['ppp', 'pp', 'p', 'mp', 'mf', 'f', 'ff', 'fff', 'sf', 'sfz', 'fp', 'rf', 'rfz', 'fz'];
export const LINES = ['slur', 'cresc', 'dim', '8va', '8vb', 'ped', 'trill'];
export const HEADS = ['x', 'd', 's', 't'];
export const STEPS = 'CDEFGAB';
const SEMI = [0, 2, 4, 5, 7, 9, 11];

/** The step of the middle line of each clef, and how much higher it sounds than written (in octaves: G8 is written an octave up). */
export const CLEF_MID = { G: 34, G8: 27, G8a: 41, F: 22, F8: 15, C1: 30, C3: 28, C4: 26, perc: 34 };

export const uid = () => 'x' + Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => (b % 36).toString(36)).join('');
export const clone = (x) => (typeof structuredClone === 'function' ? structuredClone(x) : JSON.parse(JSON.stringify(x)));

// ------------------------------------------------------------------ pitches and durations

export const midiOf = (n) => Math.floor(n.s / 7) * 12 + 12 + SEMI[((n.s % 7) + 7) % 7] + (n.a || 0);
/** The languages of the names of the notes: [key, label, names of C…B]. German writes B for B♭ and H for B, -is / -es. */
export const NOTE_LANGS = [
  ['en', 'English (C D E)', ['C', 'D', 'E', 'F', 'G', 'A', 'B']],
  ['it', 'Italiano (Do Re Mi)', ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si']],
  ['de', 'Deutsch (C D E … H)', ['C', 'D', 'E', 'F', 'G', 'A', 'H']],
  ['fr', 'Français (Do Ré Mi)', ['Do', 'Ré', 'Mi', 'Fa', 'Sol', 'La', 'Si']],
  ['es', 'Español / Português (Do Re Mi)', ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si']],
];
/** The name of a note in a language (true / false: Italian / English, as before); octave: with its number. */
export const nameOf = (n, lang = 'en', octave = true) => {
  const L = lang === true ? 'it' : lang === false ? 'en' : lang;
  const st = ((n.s % 7) + 7) % 7, a = n.a || 0, oct = octave ? String(Math.floor(n.s / 7)) : '';
  if (L === 'de') {
    if (st === 6 && a === -1) return 'B' + oct;
    const base = ['C', 'D', 'E', 'F', 'G', 'A', 'H'][st];
    if (!a) return base + oct;
    if (a > 0) return base + 'is'.repeat(a) + oct;
    return (st === 2 || st === 5 ? base + 's' : base + 'es') + (a === -2 ? 'es' : '') + oct;
  }
  const names = (NOTE_LANGS.find((x) => x[0] === L) || NOTE_LANGS[0])[2];
  return names[st] + ['𝄫', '♭', '', '♯', '𝄪'][a + 2] + oct;
};
/** The spelling of a MIDI note with sharps or flats (by the key): {s, a}. */
export function spell(midi, fifths = 0) {
  const pc = ((midi % 12) + 12) % 12, oct = Math.floor(midi / 12) - 1;
  const sharp = [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0], [3, 0], [3, 1], [4, 0], [4, 1], [5, 0], [5, 1], [6, 0]];
  const flat = [[0, 0], [1, -1], [1, 0], [2, -1], [2, 0], [3, 0], [4, -1], [4, 0], [5, -1], [5, 0], [6, -1], [6, 0]];
  const [st, a] = (fifths < 0 ? flat : sharp)[pc];
  return { s: oct * 7 + st, a };
}
/** The alteration of each step (0…6) in a key. */
export function keyAlters(fifths) {
  const out = [0, 0, 0, 0, 0, 0, 0];
  const sharps = [3, 0, 4, 1, 5, 2, 6], flats = [6, 2, 5, 1, 4, 0, 3];
  for (let i = 0; i < Math.abs(fifths); i++) out[(fifths > 0 ? sharps : flats)[i]] = fifths > 0 ? 1 : -1;
  return out;
}
export const KEY_NAMES = { '-7': ['C♭', 'A♭m'], '-6': ['G♭', 'E♭m'], '-5': ['D♭', 'B♭m'], '-4': ['A♭', 'Fm'], '-3': ['E♭', 'Cm'], '-2': ['B♭', 'Gm'], '-1': ['F', 'Dm'], 0: ['C', 'Am'], 1: ['G', 'Em'], 2: ['D', 'Bm'], 3: ['A', 'F♯m'], 4: ['E', 'C♯m'], 5: ['B', 'G♯m'], 6: ['F♯', 'D♯m'], 7: ['C♯', 'A♯m'] };
const IT_NOTE = { C: 'Do', D: 'Re', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' };
export const keyName = (f, it) => { const [M, m] = KEY_NAMES[f]; const tr = (x) => (it ? x.replace(/^[A-G]/, (c) => IT_NOTE[c]) : x); return it ? `${tr(M)} maggiore / ${tr(m.replace('m', ''))} minore` : `${M} major / ${m.replace('m', '')} minor`; };

/** The length of an event in ticks (null: a rest as long as its measure). */
export function ticksOf(e) {
  if (!e.d) return null;
  let x = (WHOLE / e.d) * (2 - 1 / 2 ** (e.dt || 0));
  if (e.tp) x = (x * e.tp[1]) / e.tp[0];
  return Math.round(x);
}
export const plainTicks = (d, dt = 0) => Math.round((WHOLE / d) * (2 - 1 / 2 ** dt));
export const measureTicks = (ts) => Math.round((WHOLE / ts[1]) * ts[0]);

/** Durations that fill [from, to) in a measure, the longest that start on their own multiple (rests in the empty places). */
export function fillDurations(from, to, ratio = null) {
  const out = [], k = ratio ? ratio[0] / ratio[1] : 1;
  let p = Math.round(from * k);
  const end = Math.round(to * k);
  while (p < end) {
    let d = 1;
    for (; d <= 64; d *= 2) { const L = WHOLE / d; if (p % L === 0 && p + L <= end) break; }
    if (d > 64) { out.push({ d: 64, rest: end - p }); break; }
    out.push({ d });
    p += WHOLE / d;
  }
  return out.filter((x) => !x.rest).map((x) => x.d);
}

// ------------------------------------------------------------------ instruments

/**
 * The instruments: [key, en, it, abbreviation en, it, clefs, GM program, transposition (written → sounding), sound].
 * sound: the family of its sound (its notes are in sounds.js, by the key of the instrument).
 */
export const INSTRUMENTS = [
  ['piano', 'Piano', 'Pianoforte', 'Pno.', 'Pf.', ['G', 'F'], 0, 0, 'piano', 'keys'],
  ['epiano', 'Electric piano', 'Piano elettrico', 'E.Pno.', 'P.el.', ['G', 'F'], 4, 0, 'epiano', 'keys'],
  ['organ', 'Organ', 'Organo', 'Org.', 'Org.', ['G', 'F'], 19, 0, 'organ', 'keys'],
  ['harpsichord', 'Harpsichord', 'Clavicembalo', 'Hpschd.', 'Clav.', ['G', 'F'], 6, 0, 'pluck', 'keys'],
  ['accordion', 'Accordion', 'Fisarmonica', 'Acc.', 'Fis.', ['G', 'F'], 21, 0, 'reed', 'keys'],
  ['soprano', 'Soprano', 'Soprano', 'S.', 'S.', ['G'], 52, 0, 'voice', 'voices'],
  ['alto', 'Alto', 'Contralto', 'A.', 'C.', ['G'], 52, 0, 'voice', 'voices'],
  ['tenor', 'Tenor', 'Tenore', 'T.', 'T.', ['G8'], 52, 0, 'voice', 'voices'],
  ['bass', 'Bass', 'Basso', 'B.', 'B.', ['F'], 52, 0, 'voice', 'voices'],
  ['voice', 'Voice', 'Voce', 'V.', 'V.', ['G'], 52, 0, 'voice', 'voices'],
  ['violin', 'Violin', 'Violino', 'Vln.', 'Vl.', ['G'], 40, 0, 'strings', 'strings'],
  ['viola', 'Viola', 'Viola', 'Vla.', 'Vla.', ['C3'], 41, 0, 'strings', 'strings'],
  ['cello', 'Cello', 'Violoncello', 'Vc.', 'Vc.', ['F'], 42, 0, 'strings', 'strings'],
  ['contrabass', 'Double bass', 'Contrabbasso', 'Cb.', 'Cb.', ['F'], 43, -12, 'strings', 'strings'],
  ['harp', 'Harp', 'Arpa', 'Hp.', 'Arp.', ['G', 'F'], 46, 0, 'pluck', 'strings'],
  ['guitar', 'Guitar', 'Chitarra', 'Gtr.', 'Chit.', ['G8'], 24, 0, 'pluck', 'strings'],
  ['eguitar', 'Electric guitar', 'Chitarra elettrica', 'E.Gtr.', 'Chit.el.', ['G8'], 27, 0, 'pluck', 'strings'],
  ['bassguitar', 'Bass guitar', 'Basso elettrico', 'B.Gtr.', 'B.el.', ['F8'], 33, 0, 'pluck', 'strings'],
  ['ukulele', 'Ukulele', 'Ukulele', 'Uke', 'Uk.', ['G'], 24, 0, 'pluck', 'strings'],
  ['mandolin', 'Mandolin', 'Mandolino', 'Mand.', 'Mand.', ['G'], 25, 0, 'pluck', 'strings'],
  ['piccolo', 'Piccolo', 'Ottavino', 'Picc.', 'Ott.', ['G'], 72, 12, 'flute', 'winds'],
  ['flute', 'Flute', 'Flauto', 'Fl.', 'Fl.', ['G'], 73, 0, 'flute', 'winds'],
  ['recorder', 'Recorder', 'Flauto dolce', 'Rec.', 'Fl.d.', ['G'], 74, 12, 'flute', 'winds'],
  ['oboe', 'Oboe', 'Oboe', 'Ob.', 'Ob.', ['G'], 68, 0, 'reed', 'winds'],
  ['clarinet', 'Clarinet in B♭', 'Clarinetto in Si♭', 'Cl.', 'Cl.', ['G'], 71, -2, 'reed', 'winds'],
  ['bassoon', 'Bassoon', 'Fagotto', 'Bsn.', 'Fg.', ['F'], 70, 0, 'reed', 'winds'],
  ['sopsax', 'Soprano saxophone', 'Sax soprano', 'S.Sax.', 'Sax.S.', ['G'], 64, -2, 'reed', 'winds'],
  ['altosax', 'Alto saxophone', 'Sax contralto', 'A.Sax.', 'Sax.C.', ['G'], 65, -9, 'reed', 'winds'],
  ['tenorsax', 'Tenor saxophone', 'Sax tenore', 'T.Sax.', 'Sax.T.', ['G'], 66, -14, 'reed', 'winds'],
  ['barisax', 'Baritone saxophone', 'Sax baritono', 'Bar.Sax.', 'Sax.Bar.', ['G'], 67, -21, 'reed', 'winds'],
  ['trumpet', 'Trumpet in B♭', 'Tromba in Si♭', 'Tpt.', 'Tr.', ['G'], 56, -2, 'brass', 'brass'],
  ['horn', 'Horn in F', 'Corno in Fa', 'Hn.', 'Cor.', ['G'], 60, -7, 'brass', 'brass'],
  ['trombone', 'Trombone', 'Trombone', 'Tbn.', 'Trb.', ['F'], 57, 0, 'brass', 'brass'],
  ['tuba', 'Tuba', 'Tuba', 'Tba.', 'Tb.', ['F'], 58, 0, 'brass', 'brass'],
  ['timpani', 'Timpani', 'Timpani', 'Timp.', 'Timp.', ['F'], 47, 0, 'mallet', 'perc'],
  ['xylophone', 'Xylophone', 'Xilofono', 'Xyl.', 'Xil.', ['G'], 13, 12, 'mallet', 'perc'],
  ['glockenspiel', 'Glockenspiel', 'Glockenspiel', 'Glk.', 'Glock.', ['G'], 9, 24, 'bell', 'perc'],
  ['marimba', 'Marimba', 'Marimba', 'Mar.', 'Mar.', ['G', 'F'], 12, 0, 'mallet', 'perc'],
  ['vibraphone', 'Vibraphone', 'Vibrafono', 'Vib.', 'Vib.', ['G'], 11, 0, 'bell', 'perc'],
  ['drums', 'Drum set', 'Batteria', 'D.S.', 'Batt.', ['perc'], 0, 0, 'drums', 'perc'],
  ['synth', 'Synthesizer', 'Sintetizzatore', 'Synth.', 'Sint.', ['G'], 81, 0, 'synth', 'keys'],
];
export const INSTRUMENT = Object.fromEntries(INSTRUMENTS.map((x) => [x[0], x]));
export const FAMILIES = ['keys', 'voices', 'strings', 'winds', 'brass', 'perc'];
export const insName = (k, it) => (INSTRUMENT[k] ? INSTRUMENT[k][it ? 2 : 1] : k);

/**
 * Where the pieces of a drum set are written (the step, on the percussion clef as on the treble one) and their GM key:
 * [step, MIDI, head, en, it].
 */
export const DRUMS = [
  [27, 36, '', 'Bass drum', 'Cassa'], [28, 35, '', 'Bass drum 2', 'Cassa 2'], [31, 41, '', 'Low tom', 'Tom basso'], [32, 43, '', 'Floor tom', 'Timpano'],
  [33, 38, '', 'Snare', 'Rullante'], [35, 45, '', 'Mid tom', 'Tom medio'], [36, 48, '', 'High tom', 'Tom alto'], [26, 44, 'x', 'Pedal hi-hat', 'Hi-hat a pedale'],
  [37, 51, 'x', 'Ride cymbal', 'Ride'], [38, 42, 'x', 'Closed hi-hat', 'Hi-hat chiuso'], [39, 46, 'x', 'Open hi-hat', 'Hi-hat aperto'], [40, 49, 'x', 'Crash cymbal', 'Crash'],
  [34, 37, 'x', 'Side stick', 'Bacchetta sul cerchio'], [30, 39, 'x', 'Hand clap', 'Battito di mani'], [41, 52, 'x', 'China cymbal', 'China'], [29, 56, 't', 'Cowbell', 'Campanaccio'],
];
export const drumAt = (s) => DRUMS.find((d) => d[0] === s);

// ------------------------------------------------------------------ cleaning (what a file or the server may bring)

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const clamp = (v, a, b, def) => (isNum(v) ? Math.max(a, Math.min(b, Math.round(v))) : def);
const str = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').slice(0, max) : '');
const id = (v) => (typeof v === 'string' && /^[A-Za-z0-9_-]{1,24}$/.test(v) ? v : '');
const pick = (v, list, def) => (list.includes(v) ? v : def);
export const MAX_ITEMS = 6000, MAX_PARTS = 40;

export function cleanNote(n) {
  if (!n || typeof n !== 'object') return null;
  const o = { s: clamp(n.s, 0, 76, 34) };
  const a = clamp(n.a, -2, 2, 0);
  if (a) o.a = a;
  if (n.ti) o.ti = 1;
  if (n.ac) o.ac = 1;
  if (HEADS.includes(n.h)) o.h = n.h;
  return o;
}
export function cleanEvent(e) {
  if (!e || typeof e !== 'object') return null;
  const o = { id: id(e.id) || uid(), d: e.d === 0 ? 0 : pick(e.d, DURS, 4) };
  const dt = clamp(e.dt, 0, 2, 0);
  if (dt && o.d) o.dt = dt;
  const notes = Array.isArray(e.n) ? e.n.slice(0, 12).map(cleanNote).filter(Boolean) : [];
  if (e.r || !notes.length || !o.d) o.r = 1; else o.n = notes.sort((a, b) => a.s - b.s);
  if (Array.isArray(e.tp) && o.d) { const n = clamp(e.tp[0], 2, 15, 3), m = clamp(e.tp[1], 1, 16, 2); if (n !== m) o.tp = [n, m, id(e.tp[2]) || 't']; }
  if (e.st === 'u' || e.st === 'd') o.st = e.st;
  if (e.bm === 'b' || e.bm === 'j') o.bm = e.bm;
  if (Array.isArray(e.art)) { const a = [...new Set(e.art.filter((x) => ARTS.includes(x)))]; if (a.length) o.art = a; }
  if (DYNS.includes(e.dyn)) o.dyn = e.dyn;
  if (Array.isArray(e.lyr)) { const l = e.lyr.slice(0, 6).map((x) => str(x, 60)); while (l.length && !l[l.length - 1]) l.pop(); if (l.length) o.lyr = l; }
  if (str(e.ch, 24).trim()) o.ch = str(e.ch, 24).trim();
  if (str(e.tx, 120).trim()) o.tx = str(e.tx, 120).trim();
  if (e.hid && o.r) o.hid = 1;
  if (e.g && !o.r && o.d >= 8) o.g = 1;
  return o;
}
export function cleanMeasure(m) {
  const o = { id: id(m.id) || uid(), t: 'm' };
  if (Array.isArray(m.ts)) { const n = clamp(m.ts[0], 1, 32, 4), d = pick(m.ts[1], [1, 2, 4, 8, 16, 32], 4); o.ts = [n, d]; }
  if (o.ts && (m.tsym === 'c' || m.tsym === 'cut')) o.tsym = m.tsym;
  if (isNum(m.key)) o.key = clamp(m.key, -7, 7, 0);
  if (m.clef && typeof m.clef === 'object') { const c = {}; for (const [k, v] of Object.entries(m.clef)) if (/^[A-Za-z0-9_-]{1,24}\.\d$/.test(k) && CLEFS.includes(v)) c[k] = v; if (Object.keys(c).length) o.clef = c; }
  if (BARS.includes(m.bl) && m.bl !== 'single') o.bl = m.bl;
  if (m.rs) o.rs = 1;
  if (m.re) o.re = clamp(m.re, 2, 10, 2);
  if (str(m.volta, 12).trim()) o.volta = str(m.volta, 12).trim();
  if (m.tempo && typeof m.tempo === 'object') {
    const t = { bpm: clamp(m.tempo.bpm, 10, 400, 100), bu: pick(m.tempo.bu, [1, 2, 4, 8, 16], 4) };
    if (m.tempo.dot) t.dot = 1;
    if (str(m.tempo.text, 60).trim()) t.text = str(m.tempo.text, 60).trim();
    if (m.tempo.hide) t.hide = 1;
    o.tempo = t;
  }
  if (str(m.mark, 8).trim()) o.mark = str(m.mark, 8).trim();
  if (str(m.text, 120).trim()) o.text = str(m.text, 120).trim();
  if (NAVS.includes(m.nav)) o.nav = m.nav;
  if (m.brk === 'sys' || m.brk === 'page') o.brk = m.brk;
  if (isNum(m.pu) && m.pu > 0) o.pu = clamp(m.pu, 30, 7680, 480);
  o.s = {};
  if (m.s && typeof m.s === 'object') for (const [k, vs] of Object.entries(m.s)) {
    if (!/^[A-Za-z0-9_-]{1,24}\.\d$/.test(k) || !Array.isArray(vs)) continue;
    o.s[k] = vs.slice(0, 2).map((v) => (Array.isArray(v) ? v.slice(0, 256).map(cleanEvent).filter(Boolean) : []));
  }
  return o;
}
export function cleanLine(x) {
  if (!LINES.includes(x.k) || !id(x.a) || !id(x.b)) return null;
  return { id: id(x.id) || uid(), t: 'sp', k: x.k, a: x.a, b: x.b };
}
export function cleanItems(list) {
  const out = [], seen = new Set();
  for (const x of Array.isArray(list) ? list : []) {
    if (!x || typeof x !== 'object') continue;
    const c = x.t === 'm' ? cleanMeasure(x) : x.t === 'sp' ? cleanLine(x) : null;
    if (!c || seen.has(c.id)) continue;
    seen.add(c.id);
    out.push(c);
    if (out.length >= MAX_ITEMS) break;
  }
  return out;
}
export function cleanPart(p, i) {
  const ins = INSTRUMENT[p?.ins] ? p.ins : 'piano';
  const staves = Array.isArray(p?.staves) && p.staves.length ? p.staves.slice(0, 4).map((s) => ({ clef: pick(s?.clef, CLEFS, 'G') })) : INSTRUMENT[ins][5].map((c) => ({ clef: c }));
  return { id: id(p?.id) || 'p' + (i + 1), name: str(p?.name, 60), abbr: str(p?.abbr, 20), ins, staves, tr: clamp(p?.tr, -36, 36, 0), vol: isNum(p?.vol) ? Math.max(0, Math.min(1, p.vol)) : .8, ...(p?.mute ? { mute: 1 } : {}), ...(p?.off ? { off: 1 } : {}) };
}
export function cleanSettings(s) {
  s = s && typeof s === 'object' ? s : {};
  const parts = (Array.isArray(s.parts) ? s.parts : []).slice(0, MAX_PARTS).map(cleanPart);
  const seen = new Set();
  for (const p of parts) { while (seen.has(p.id)) p.id = 'p' + uid().slice(1, 6); seen.add(p.id); }
  if (parts.length && parts.every((p) => p.off)) delete parts[0].off; // one is always on
  const pg = s.page && typeof s.page === 'object' ? s.page : {};
  const out = { sub: str(s.sub, 160), composer: str(s.composer, 120), lyricist: str(s.lyricist, 120), copy: str(s.copy, 200), parts: parts.length ? parts : [cleanPart({ ins: 'piano' }, 0)],
    page: { size: pick(pg.size, ['a4', 'letter'], 'a4'), sp: isNum(pg.sp) ? Math.max(1, Math.min(3, Math.round(pg.sp * 100) / 100)) : 1.75, ...(pg.land ? { land: 1 } : {}) } };
  // the description of the piece (its story, what it means, how to play it): shown in the Catalogue when it is published
  const desc = str(s.desc, 4000).trim();
  if (desc) out.desc = desc;
  // the names of the notes written under them (nshow), in a language (nl)
  if (NOTE_LANGS.some((x) => x[0] === s.nl)) out.nl = s.nl;
  if (s.nshow) out.nshow = 1;
  if (s.view && typeof s.view === 'object') out.view = { z: isNum(s.view.z) ? Math.max(.25, Math.min(4, s.view.z)) : 1, ...(s.view.mode === 'scroll' ? { mode: 'scroll' } : {}) };
  return out;
}
const keysOf = (parts) => parts.flatMap((p) => p.staves.map((_, i) => p.id + '.' + i));
export const staffKeys = (settings) => keysOf(settings.parts);
/** The instruments that are on, and their staves: what is drawn, played, printed and selected. */
export const partsOn = (settings) => settings.parts.filter((p) => !p.off);
export const staffKeysOn = (settings) => keysOf(partsOn(settings));

// ------------------------------------------------------------------ making scores

export const restEvent = (d, extra = {}) => ({ id: uid(), d, r: 1, ...extra });
/** A measure with a whole rest on every staff. */
export function emptyMeasure(settings, extra = {}) {
  const s = {};
  for (const k of staffKeys(settings)) s[k] = [[restEvent(0)]];
  return { id: uid(), t: 'm', ...extra, s };
}
export function makePart(ins, it, i, extra = {}) {
  const x = INSTRUMENT[ins] || INSTRUMENT.piano;
  return { id: 'p' + (i + 1) + uid().slice(1, 4), name: x[it ? 2 : 1], abbr: x[it ? 4 : 3], ins: x[0], staves: x[5].map((c) => ({ clef: c })), tr: x[7], vol: .8, ...extra };
}
export function defaultSettings(p = {}) {
  return cleanSettings({ parts: [], page: { size: p.paper || 'a4', sp: p.sp || 1.75 } });
}

/**
 * A melody written in a few letters, for the templates and the examples: "C5q D5e. r8 [F] G5h~ | …". A token is a note
 * (letter, # or b, octave) or r (a rest), then the duration (w h q e s t, or 1 2 4 8 16 32), dots, ~ (a tie to the next);
 * [Am] puts a chord symbol on the next event, "word" a syllable of the lyrics, | ends the measure (not needed: it is counted).
 */
export function melody(src, ts = [4, 4]) {
  const measures = [[]];
  let room = measureTicks(ts), chord = '', words = [];
  const L = { w: 1, h: 2, q: 4, e: 8, s: 16, t: 32 };
  for (const tok of src.trim().split(/\s+/)) {
    if (tok === '|') continue;
    if (tok[0] === '[') { chord = tok.slice(1, -1); continue; }
    if (tok[0] === '"') { words.push(tok.slice(1, -1).replace(/_/g, ' ')); continue; }
    const m = /^(r|[A-G](?:##|#|bb|b)?\d)(w|h|q|e|s|t|\d+)(\.*)(~?)$/.exec(tok);
    if (!m) continue;
    const d = L[m[2]] || +m[2], dt = m[3].length, e = { id: uid(), d };
    if (dt) e.dt = dt;
    if (m[1] === 'r') e.r = 1;
    else {
      const st = STEPS.indexOf(m[1][0]), oct = +m[1].slice(-1), acc = m[1].slice(1, -1);
      e.n = [{ s: oct * 7 + st, ...(acc ? { a: acc === '#' ? 1 : acc === '##' ? 2 : acc === 'b' ? -1 : -2 } : {}), ...(m[4] ? { ti: 1 } : {}) }];
      if (words.length) { e.lyr = [words.shift()]; }
    }
    if (chord) { e.ch = chord; chord = ''; }
    measures[measures.length - 1].push(e);
    room -= plainTicks(d, dt);
    if (room <= 0) { measures.push([]); room = measureTicks(ts); }
  }
  if (!measures[measures.length - 1].length) measures.pop();
  return measures;
}

/** A new score: parts (instrument keys), key, time, tempo, measures, an upbeat; contents: {staff index: [measures of events]}. */
export function newScore({ it = false, ins = ['piano'], key = 0, ts = [4, 4], tsym, bpm = 100, tempoText = '', measures = 16, pickup = 0, title = '', composer = '', sub = '', lyricist = '', contents = {}, page } = {}) {
  const parts = ins.map((k, i) => (typeof k === 'string' ? makePart(k, it, i) : makePart(k.ins, it, i, k)));
  const settings = cleanSettings({ sub, composer, lyricist, parts, page });
  const keys = staffKeys(settings);
  const items = [];
  const n = Math.max(measures, ...Object.values(contents).map((x) => x.length + (pickup ? 0 : 0)));
  for (let i = 0; i < n; i++) {
    const m = emptyMeasure(settings, i === 0 ? { ts: [...ts], key, tempo: { bpm, bu: ts[1] === 8 && ts[0] % 3 === 0 && ts[0] > 3 ? 4 : 4, ...(ts[1] === 8 && ts[0] % 3 === 0 && ts[0] > 3 ? { dot: 1 } : {}), ...(tempoText ? { text: tempoText } : {}) }, ...(tsym ? { tsym } : {}), ...(pickup ? { pu: pickup } : {}) } : {});
    for (const [si, list] of Object.entries(contents)) if (list[i]?.length) m.s[keys[+si]] = [list[i].map((e) => ({ ...e, id: uid() }))];
    items.push(m);
  }
  if (!items.length) items.push(emptyMeasure(settings, { ts: [...ts], key, tempo: { bpm, bu: 4 } }));
  const last = items[items.length - 1];
  last.bl = 'final';
  return { title, settings, items: fixAll(items, settings) };
}

/** The templates of a new score: [key, icon, (it) → options of newScore]. */
export const TEMPLATES = [
  ['blank', 'music', (it) => ({ ins: ['piano'] })],
  ['melody', 'music-2', (it) => ({ ins: [{ ins: 'voice', name: it ? 'Melodia' : 'Melody', abbr: '' }] })],
  ['voice_piano', 'mic-vocal', (it) => ({ ins: ['voice', 'piano'] })],
  ['choir', 'users', (it) => ({ ins: ['soprano', 'alto', 'tenor', 'bass'] })],
  ['choir_piano', 'users-round', (it) => ({ ins: ['soprano', 'alto', 'tenor', 'bass', 'piano'] })],
  ['quartet', 'audio-lines', (it) => ({ ins: ['violin', { ins: 'violin', name: it ? 'Violino II' : 'Violin II', abbr: it ? 'Vl. II' : 'Vln. II' }, 'viola', 'cello'] })],
  ['lead', 'list-music', (it) => ({ ins: [{ ins: 'voice', name: '', abbr: '' }] })],
  ['guitar', 'guitar', (it) => ({ ins: ['guitar'] })],
  ['band', 'drum', (it) => ({ ins: ['trumpet', 'altosax', 'tenorsax', 'piano', 'bassguitar', 'drums'] })],
  ['winds', 'wind', (it) => ({ ins: ['flute', 'oboe', 'clarinet', 'horn', 'bassoon'] })],
  ['orchestra', 'theater', (it) => ({ ins: ['flute', 'oboe', 'clarinet', 'bassoon', 'horn', 'trumpet', 'timpani', 'violin', { ins: 'violin', name: it ? 'Violino II' : 'Violin II', abbr: it ? 'Vl. II' : 'Vln. II' }, 'viola', 'cello', 'contrabass'] })],
  ['drums', 'drum', (it) => ({ ins: ['drums'] })],
];

/** Melodies in the public domain, for the first page and the examples. */
export const EXAMPLES = {
  ode: { title: ['Ode to Joy', 'Inno alla gioia'], composer: 'L. van Beethoven', key: 0, ts: [4, 4], bpm: 108,
    src: '[C] E5q E5q F5q G5q [G] G5q F5q E5q D5q [C] C5q C5q D5q E5q [G] E5q. D5e D5h [C] E5q E5q F5q G5q [G] G5q F5q E5q D5q [C] C5q C5q D5q E5q [G] D5q. [C] C5e C5h' },
  twinkle: { title: ['Twinkle, Twinkle, Little Star', 'Brilla, brilla, stellina'], composer: '', key: 0, ts: [4, 4], bpm: 96,
    src: '[C] C5q C5q G5q G5q [F] A5q A5q [C] G5h [F] F5q F5q [C] E5q E5q [G] D5q D5q [C] C5h [C] G5q G5q [F] F5q F5q [C] E5q E5q [G] D5h' },
  jacques: { title: ['Frère Jacques', 'Fra Martino'], composer: '', key: 2, ts: [4, 4], bpm: 112,
    src: 'D5q E5q F#5q D5q D5q E5q F#5q D5q F#5q G5q A5h F#5q G5q A5h A5e B5e A5e G5e F#5q D5q A5e B5e A5e G5e F#5q D5q D5q A4q D5h D5q A4q D5h' },
  greensleeves: { title: ['Greensleeves', 'Greensleeves'], composer: '', key: -2, ts: [6, 8], bpm: 60,
    src: 'r4 r8 r8 r8 G4e [Gm] Bb4q C5e D5e. Eb5s D5e [F] C5q A4e F4e. G4s A4e [Gm] Bb4q G4e G4e. F#4s G4e [D] A4q F#4e D4q G4e' },
};
export function exampleScore(k, it = false) {
  const x = EXAMPLES[k];
  return newScore({ it, ins: [{ ins: 'piano', name: '', abbr: '', staves: [{ clef: 'G' }] }], key: x.key, ts: x.ts, bpm: x.bpm, measures: 0, title: x.title[it ? 1 : 0], composer: x.composer, contents: { 0: melody(x.src, x.ts) } });
}

// ------------------------------------------------------------------ the measures, one after the other

/**
 * What holds at each measure: time signature, key, the clef of each staff, its length, where it starts (ticks from the start)
 * and its number. walk(items, settings) → [{m, i, ts, tsym, key, clefs: {staff: clef}, len, at, num}].
 */
export function walk(items, settings) {
  const out = [];
  let ts = [4, 4], tsym = '', key = 0, at = 0, num = 1;
  const clefs = {};
  for (const p of settings.parts) p.staves.forEach((s, i) => { clefs[p.id + '.' + i] = s.clef; });
  let i = 0;
  for (const m of items) {
    if (m.t !== 'm') continue;
    if (m.ts) { ts = m.ts; tsym = m.tsym || ''; }
    if (m.key !== undefined) key = m.key;
    if (m.clef) Object.assign(clefs, m.clef);
    const full = measureTicks(ts), len = m.pu && m.pu < full ? m.pu : full;
    out.push({ m, i, ts, tsym, key, clefs: { ...clefs }, len, full, at, num: m.pu && i === 0 ? 0 : num });
    if (!(m.pu && i === 0)) num++;
    at += len;
    i++;
  }
  return out;
}
export const measuresOf = (items) => items.filter((x) => x.t === 'm');

/** The events of a voice with where each starts in the measure: [{e, at, len}]. */
export function timeline(voice, len) {
  let at = 0;
  return (voice || []).map((e) => { const l = e.d ? ticksOf(e) : len; const x = { e, at, len: l }; at += l; return x; });
}
export const voiceLen = (voice, len) => (voice || []).reduce((a, e) => a + (e.d ? ticksOf(e) : len), 0);

/**
 * A voice made right for a measure of len ticks: a whole rest when it holds nothing, rests at the end when it is short, the
 * end cut when it is long, tuplets that lost a part made of rests again.
 */
export function fixVoice(voice, len, first) {
  let v = (voice || []).filter(Boolean);
  const plain = (e) => e.r && !e.dyn && !e.lyr?.length && !e.ch && !e.tx;
  if (!v.length) return first ? [restEvent(0)] : [];
  if (v.every(plain)) {
    // only rests: a whole rest (voice 2: nothing). Several rests in a row in voice 1, and the visible rests of voice 2,
    // stay as written: Rest writes them on purpose, and an edition may print them so
    const kept = first ? v.length > 1 && !v.some((e) => e.d === 0) : v.some((e) => !e.hid);
    if (!kept) return first ? [v.length === 1 && v[0].d === 0 ? v[0] : restEvent(0)] : [];
  }
  v = v.map((e) => (e.d === 0 && !e.r ? { ...e, d: 1 } : e));
  if (v.some((e) => e.d === 0) && v.length > 1) v = v.filter((e) => e.d !== 0);
  if (v.length === 1 && v[0].d === 0) return v;
  const out = [];
  let at = 0;
  for (const e of v) {
    const l = ticksOf(e);
    if (at + l > len) {
      // what does not fit: the first part of it as rests, or of its own length cut down
      const ds = fillDurations(at, len);
      ds.forEach((d, j) => out.push(e.r ? restEvent(d) : { ...e, d, dt: undefined, tp: undefined, id: j ? uid() : e.id, n: e.n.map((n) => ({ ...n, ...(j < ds.length - 1 ? { ti: 1 } : {}) })) }));
      at = len;
      break;
    }
    out.push(e);
    at += l;
  }
  if (at < len) for (const d of fillDurations(at, len)) out.push(restEvent(d));
  return out.map((e) => { const x = { ...e }; for (const k of Object.keys(x)) if (x[k] === undefined) delete x[k]; return x; });
}
/** Every measure made right after a change of time signature, parts or upbeat. */
export function fixAll(items, settings) {
  const keys = staffKeys(settings), w = walk(items, settings);
  let k = 0;
  return items.map((m) => {
    if (m.t !== 'm') return m;
    const info = w[k++], s = {};
    for (const key of keys) {
      const vs = m.s?.[key] || [];
      const v1 = fixVoice(vs[0], info.len, true), v2 = vs[1]?.length ? fixVoice(vs[1], info.len, false) : [];
      s[key] = v2.length && !v2.every((e) => e.r && e.d === 0) ? [v1, v2] : [v1];
    }
    return { ...m, s };
  });
}

// ------------------------------------------------------------------ chord symbols

/** A chord symbol read: {root: step 0…6, a, kind, bass} or null; and written back with ♭ and ♯. */
export function parseChord(txt) {
  const m = /^([A-G])(#|b|♯|♭)?([^/]*)(?:\/([A-G])(#|b|♯|♭)?)?$/.exec(String(txt || '').trim());
  if (!m) return null;
  const al = (x) => (x === '#' || x === '♯' ? 1 : x === 'b' || x === '♭' ? -1 : 0);
  return { root: STEPS.indexOf(m[1]), a: al(m[2]), kind: m[3] || '', bass: m[4] ? { root: STEPS.indexOf(m[4]), a: al(m[5]) } : null };
}
export const prettyChord = (txt) => String(txt || '').replace(/^([A-G])#/, '$1♯').replace(/^([A-G])b/, '$1♭').replace(/\/([A-G])#/, '/$1♯').replace(/\/([A-G])b/, '/$1♭');
/** The notes of a chord symbol, for playing it (semitones above the root, and the root as MIDI near C3). */
export function chordNotes(txt) {
  const c = parseChord(txt);
  if (!c) return [];
  const k = c.kind.replace(/\s/g, '');
  let iv = [0, 4, 7];
  if (/^(m|min|-)(?!aj)/.test(k)) iv = [0, 3, 7];
  if (/dim|°|o(?!m)/.test(k)) iv = [0, 3, 6];
  if (/aug|\+/.test(k)) iv = [0, 4, 8];
  if (/sus2/.test(k)) iv = [0, 2, 7];
  if (/sus4|sus(?!2)/.test(k)) iv = [0, 5, 7];
  if (/ø|m7b5/.test(k)) iv = [0, 3, 6, 10];
  else if (/maj7|M7|Δ/.test(k)) iv = [...iv, 11];
  else if (/dim7|°7/.test(k)) iv = [0, 3, 6, 9];
  else if (/7|9|11|13/.test(k)) iv = [...iv, 10];
  if (/6/.test(k) && !/b6/.test(k)) iv = [...iv, 9];
  if (/9/.test(k)) iv = [...iv, 14];
  const root = 48 + SEMI[c.root] + c.a;
  const out = iv.map((x) => root + x);
  if (c.bass) out.unshift(36 + SEMI[c.bass.root] + c.bass.a);
  return out;
}
