#!/usr/bin/env node
/*
 * SavScores — the library of SavOffice: scores of works in the public domain, written out here by hand (our own
 * transcriptions, released under CC0 like everything in the Catalogue), and published in the Catalogue by an
 * administrator from SavOffice Admin (SavScores › Catalogue › Library: master.library, lib/library.php).
 *
 *   node savscores/tools/library.mjs        writes savscores/lib/library.json (checks every measure first) and a .savsco of
 *                                            each piece in savscores/library/ (written again only when its score changed)
 *
 * A piece: {key, title, composer, era, genre, level, about, parts: [{ins, staves: [clef…], name}], key, ts, bpm, unit,
 * tempo, pickup (ticks), music: {'<part>.<staff>': 'measure | measure | …'}, bars: {measure index: {rs, re, volta, bl}}}.
 * A measure: its events, a voice after another one with //. An event: C4q, F#5e., Bb3h~ (tied), C4+E4+G4w (a chord),
 * rq (a rest), R (a rest as long as the measure); !p a dynamic, ^ferm an articulation for the next event; (3 … ) a triplet.
 * Every voice of every measure must be as long as the measure (the upbeat: pickup): the script stops otherwise.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { STEPS, cleanItems, cleanSettings, INSTRUMENT, measureTicks, ticksOf } from '../assets/model.js';
import { zip, unzip, text } from '../assets/zip.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, '../lib/library.json');
const FILES = path.join(HERE, '../library');
const SAVSCO = 'application/vnd.savscores.score+zip';
const L = { w: 1, h: 2, q: 4, e: 8, s: 16, t: 32 };

// ------------------------------------------------------------------ the pieces

/** Bach, Prelude in C: the five notes of each measure (bars 1-32), the same figure twice in each. */
const PRELUDE = [
  'C4 E4 G4 C5 E5', 'C4 D4 A4 D5 F5', 'B3 D4 G4 D5 F5', 'C4 E4 G4 C5 E5', 'C4 E4 A4 E5 A5', 'C4 D4 F#4 A4 D5', 'B3 D4 G4 D5 G5',
  'B3 C4 E4 G4 C5', 'A3 C4 E4 G4 C5', 'D3 A3 D4 F#4 C5', 'G3 B3 D4 G4 B4', 'G3 Bb3 E4 G4 C#5', 'F3 A3 D4 A4 D5', 'F3 Ab3 D4 F4 B4',
  'E3 G3 C4 G4 C5', 'E3 F3 A3 C4 F4', 'D3 F3 A3 C4 F4', 'G2 D3 G3 B3 F4', 'C3 E3 G3 C4 E4', 'C3 G3 Bb3 C4 E4', 'F2 F3 A3 C4 E4',
  'F#2 C3 A3 C4 Eb4', 'Ab2 F3 B3 C4 D4', 'G2 F3 G3 B3 D4', 'G2 E3 G3 C4 E4', 'G2 D3 G3 C4 F4', 'G2 D3 G3 B3 F4', 'G2 Eb3 A3 C4 F#4',
  'G2 E3 G3 C4 G4', 'G2 D3 G3 C4 F4', 'G2 D3 G3 B3 F4', 'C2 C3 G3 Bb3 E4',
].map((x) => x.split(' '));
const prelude = {
  rh: [...PRELUDE.map(([, , a, b, c]) => { const h = `r8 ${a}s ${b}s ${c}s ${a}s ${b}s ${c}s`; return `${h} ${h}`; }),
    'R', `r8 G4s B4s D5s F5s D5s B4s D5s B4s G4s B4s D4s F4s E4s D4s`, '^ferm E4+G4+C5w'],
  lh: [...PRELUDE.map(([n1, n2]) => `${n1}h ${n1}h // r16 ${n2}e.~ ${n2}q r16 ${n2}e.~ ${n2}q`),
    'C2w // r16 C3s F3s A3s C4s F4s C4s A3s C4s A3s F3s A3s F3s D3s F3s D3s', 'C2w // r16 B2s r8 rq rh', '^ferm C2+C3w'],
};

export const PIECES = [
  {
    key: 'bach-prelude-c', title: 'Preludio in Do maggiore, BWV 846', composer: 'Johann Sebastian Bach', era: '1722', genre: 'classical', level: 2,
    about: 'Il primo preludio del Clavicembalo ben temperato, libro I: un accordo spezzato per battuta, sempre con la stessa figura. Completo, 35 battute.',
    parts: [{ ins: 'piano' }], keySig: 0, ts: [4, 4], bpm: 66, tempo: 'Moderato',
    music: { '0.0': prelude.rh.join(' | '), '0.1': prelude.lh.join(' | ') },
  },
  {
    key: 'beethoven-fur-elise', title: 'Per Elisa (Für Elise), prima parte', composer: 'Ludwig van Beethoven', era: '1810', genre: 'classical', level: 2,
    about: 'Il tema della Bagatella in la minore WoO 59, con il suo ritornello e le due volte: la parte che tutti conoscono. Le due sezioni centrali non sono incluse.',
    parts: [{ ins: 'piano' }], keySig: 0, ts: [3, 8], bpm: 56, unit: [4, 1], tempo: 'Poco moto', pickup: 240,
    music: {
      '0.0': '!pp E5s D#5s | E5s D#5s E5s B4s D5s C5s | A4e r16 C4s E4s A4s | B4e r16 E4s G#4s B4s | C5e r16 E4s E5s D#5s | E5s D#5s E5s B4s D5s C5s | A4e r16 C4s E4s A4s | B4e r16 E4s C5s B4s | A4e r8 E5s D#5s | ^ferm A4q.',
      '0.1': 'r8 | R | A2s E3s A3s r16 r8 | E2s E3s G#3s r16 r8 | A2s E3s A3s r16 r8 | R | A2s E3s A3s r16 r8 | E2s E3s G#3s r16 r8 | A2s E3s A3s r16 r8 | ^ferm A2+A3q.',
    },
    bars: { 1: { rs: 1 }, 8: { volta: '1.', re: 2 }, 9: { volta: '2.' } },
  },
  {
    key: 'beethoven-ode-to-joy', title: 'Inno alla gioia (tema)', composer: 'Ludwig van Beethoven', era: '1824', genre: 'classical', level: 1,
    about: 'Il tema del finale della Sinfonia n. 9 in re minore, op. 125, sui versi di Schiller «An die Freude». La melodia, nella sua forma più semplice.',
    parts: [{ ins: 'flute' }], keySig: 2, ts: [4, 4], bpm: 120, tempo: 'Allegro assai',
    music: {
      '0.0': '!mf F#5q F#5q G5q A5q | A5q G5q F#5q E5q | D5q D5q E5q F#5q | F#5q. E5e E5h | F#5q F#5q G5q A5q | A5q G5q F#5q E5q | D5q D5q E5q F#5q | E5q. D5e D5h | '
        + 'E5q E5q F#5q D5q | E5q F#5e G5e F#5q D5q | E5q F#5e G5e F#5q E5q | D5q E5q A4h | F#5q F#5q G5q A5q | A5q G5q F#5q E5q | D5q D5q E5q F#5q | E5q. D5e D5h',
    },
  },
  {
    key: 'petzold-minuet-g', title: 'Minuetto in Sol maggiore, BWV Anh. 114', composer: 'Christian Petzold', era: '1725', genre: 'classical', level: 1,
    about: 'Dal Quaderno di Anna Magdalena Bach, a lungo attribuito a Johann Sebastian Bach. La melodia completa, con le due parti e i loro ritornelli.',
    parts: [{ ins: 'violin' }], keySig: 1, ts: [3, 4], bpm: 112, tempo: 'Allegretto',
    music: {
      '0.0': '!mf D5q G4e A4e B4e C5e | D5q G4q G4q | E5q C5e D5e E5e F#5e | G5q G4q G4q | C5q D5e C5e B4e A4e | B4q C5e B4e A4e G4e | F#4q G4e A4e B4e G4e | A4h. | '
        + 'D5q G4e A4e B4e C5e | D5q G4q G4q | E5q C5e D5e E5e F#5e | G5q G4q G4q | C5q D5e C5e B4e A4e | B4q C5e B4e A4e G4e | A4q B4e A4e G4e F#4e | G4h. | '
        + 'B5q G5e A5e B5e G5e | A5q D5e E5e F#5e D5e | G5q E5e F#5e G5e D5e | C#5q B4e C#5e A4q | A4e B4e C#5e D5e E5e F#5e | G5q F#5q E5q | F#5q A4q C#5q | D5h. | '
        + 'D5q G4e F#4e G4q | E5q G4e F#4e G4q | D5q C5q B4q | A4e G4e F#4e G4e A4q | D4e E4e F#4e G4e A4e B4e | C5q B4q A4q | B4e D5e G4q F#4q | G4h.',
    },
    bars: { 0: { rs: 1 }, 15: { re: 2 }, 16: { rs: 1 }, 31: { re: 2 } },
  },
  {
    key: 'mozart-ah-vous-dirai-je', title: 'Ah, vous dirai-je, maman (tema), K. 265', composer: 'Wolfgang Amadeus Mozart', era: '1781', genre: 'classical', level: 1,
    about: 'Il tema delle dodici variazioni per pianoforte K. 265: una canzone popolare francese, la stessa melodia di «Brilla, brilla, stellina». La melodia, con i ritornelli.',
    parts: [{ ins: 'piano', staves: ['G'] }], keySig: 0, ts: [2, 4], bpm: 100, tempo: 'Allegretto',
    music: {
      '0.0': '!p C5q C5q | G5q G5q | A5q A5q | G5h | F5q F5q | E5q E5q | D5q D5q | C5h | G5q G5q | F5q F5q | E5q E5q | D5h | G5q G5q | F5q F5q | E5q E5q | D5h | '
        + 'C5q C5q | G5q G5q | A5q A5q | G5h | F5q F5q | E5q E5q | D5q D5q | C5h',
    },
    bars: { 0: { rs: 1 }, 7: { re: 2 }, 8: { rs: 1 }, 23: { re: 2 } },
  },
  {
    key: 'pachelbel-canon-d', title: 'Canone in Re maggiore (inizio)', composer: 'Johann Pachelbel', era: '1680 circa', genre: 'classical', level: 2,
    about: 'Il basso ostinato di due battute e la prima voce dei violini nelle prime tre variazioni (minime, semiminime, crome), con un accordo finale. Nell’originale tre violini entrano in canone, a due battute l’uno dall’altro.',
    parts: [{ ins: 'violin' }, { ins: 'cello' }], keySig: 2, ts: [4, 4], bpm: 60, tempo: 'Adagio',
    music: {
      '0.0': 'R | R | !p F#5h E5h | D5h C#5h | B4h A4h | B4h C#5h | D5q C#5q B4q A4q | G4q F#4q G4q E4q | D4e F#4e A4e G4e F#4e D4e F#4e E4e | D4e B3e D4e A4e G4e B4e A4e G4e | ^ferm F#4w',
      '1.0': '!p D3q A2q B2q F#2q | G2q D2q G2q A2q | D3q A2q B2q F#2q | G2q D2q G2q A2q | D3q A2q B2q F#2q | G2q D2q G2q A2q | D3q A2q B2q F#2q | G2q D2q G2q A2q | D3q A2q B2q F#2q | G2q D2q G2q A2q | ^ferm D3w',
    },
  },
  {
    key: 'grieg-mountain-king', title: 'Nell’antro del re della montagna (tema)', composer: 'Edvard Grieg', era: '1875', genre: 'classical', level: 2,
    about: 'Dalle musiche di scena per il Peer Gynt di Ibsen, op. 23 (poi nella Suite n. 1, op. 46): il tema che all’inizio suonano i fagotti, piano e marcato, da ripetere sempre più forte e più veloce.',
    parts: [{ ins: 'bassoon' }], keySig: 2, ts: [4, 4], bpm: 104, tempo: 'Alla marcia e molto marcato',
    music: {
      '0.0': '!pp B2e C#3e D3e E3e F#3e D3e F#3q | F3e C#3e F3q E3e C3e E3q | B2e C#3e D3e E3e F#3e D3e F#3e B3e | A3e F#3e D3e F#3e A3h',
    },
    bars: { 0: { rs: 1 }, 3: { re: 2 } },
  },
];

// ------------------------------------------------------------------ from the letters to a score

function hashId(s) {
  let h = 2166136261;
  for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return h.toString(36);
}

function parseVoice(src, where, ids) {
  const out = [];
  let dyn = '', art = [], tp = null;
  for (const tok of src.trim().split(/\s+/).filter(Boolean)) {
    if (tok === 'R') { out.push({ id: ids(), d: 0, r: 1 }); continue; }
    if (tok[0] === '!') { dyn = tok.slice(1); continue; }
    if (tok[0] === '^') { art.push(tok.slice(1)); continue; }
    if (tok === '(3') { tp = [3, 2, ids()]; continue; }
    if (tok === ')') { tp = null; continue; }
    const m = /^(r|(?:[A-G](?:##|#|bb|b)?\d\+?)+)(w|h|q|e|s|t|\d+)(\.*)(~?)$/.exec(tok);
    if (!m) throw new Error(`${where}: what is «${tok}»?`);
    const d = L[m[2]] || +m[2], dt = m[3].length, e = { id: ids(), d };
    if (dt) e.dt = dt;
    if (m[1] === 'r') e.r = 1;
    else e.n = m[1].split('+').filter(Boolean).map((p) => {
      const x = /^([A-G])(##|#|bb|b)?(\d)$/.exec(p);
      if (!x) throw new Error(`${where}: what note is «${p}»?`);
      const a = { '#': 1, '##': 2, b: -1, bb: -2 }[x[2]] || 0;
      return { s: +x[3] * 7 + STEPS.indexOf(x[1]), ...(a ? { a } : {}), ...(m[4] ? { ti: 1 } : {}) };
    });
    if (tp) e.tp = [...tp];
    if (dyn && !e.r) { e.dyn = dyn; dyn = ''; }
    if (art.length && !e.r) { e.art = art; art = []; }
    out.push(e);
  }
  return out;
}

function build(p) {
  let n = 0;
  const ids = () => hashId(p.key).slice(0, 4) + (n++).toString(36);
  const parts = p.parts.map((x, i) => {
    const ins = INSTRUMENT[x.ins];
    if (!ins) throw new Error(`${p.key}: no instrument ${x.ins}`);
    return { id: 'p' + (i + 1), name: x.name ?? ins[2], abbr: ins[4], ins: ins[0], staves: (x.staves || ins[5]).map((c) => ({ clef: c })), tr: ins[7], vol: .8 };
  });
  const settings = cleanSettings({ composer: p.composer, parts, page: { size: 'a4', sp: 1.75 } });
  const staves = Object.entries(p.music).map(([k, src]) => [parts[+k.split('.')[0]].id + '.' + k.split('.')[1], src.split('|')]);
  const count = staves[0][1].length;
  for (const [k, list] of staves) if (list.length !== count) throw new Error(`${p.key}: ${k} has ${list.length} measures, not ${count}`);
  const all = parts.flatMap((x) => x.staves.map((_, i) => x.id + '.' + i));
  for (const k of all) if (!staves.some(([s]) => s === k)) staves.push([k, Array(count).fill('R')]);
  const full = measureTicks(p.ts), items = [];
  for (let i = 0; i < count; i++) {
    const len = i === 0 && p.pickup ? p.pickup : full;
    const m = { id: ids(), t: 'm', s: {} };
    if (i === 0) {
      m.ts = [...p.ts]; m.key = p.keySig;
      m.tempo = { bpm: p.bpm, bu: p.unit ? p.unit[0] : 4, ...(p.unit?.[1] ? { dot: 1 } : {}), ...(p.tempo ? { text: p.tempo } : {}) };
      if (p.pickup) m.pu = p.pickup;
    }
    Object.assign(m, p.bars?.[i] || {});
    if (i === count - 1) m.bl = 'final';
    for (const [k, list] of staves) {
      const voices = list[i].split('//').map((v, j) => parseVoice(v, `${p.key} ${k} m${i + 1} v${j + 1}`, ids));
      for (const [j, v] of voices.entries()) {
        const sum = v.reduce((a, e) => a + (e.d ? ticksOf(e) : len), 0);
        if (sum !== len) throw new Error(`${p.key} ${k} measure ${i + 1} voice ${j + 1}: ${sum} ticks, not ${len}`);
      }
      m.s[k] = voices;
    }
    items.push(m);
  }
  const clean = cleanItems(items);
  if (clean.length !== items.length) throw new Error(`${p.key}: measures lost in cleaning`);
  return { key: p.key, title: p.title, composer: p.composer, era: p.era, genre: p.genre, level: p.level, about: p.about, settings, items: clean };
}

const out = PIECES.map(build);
fs.writeFileSync(OUT, JSON.stringify(out) + '\n');
console.log(`${out.length} pieces, ${out.reduce((a, x) => a + x.items.length, 0)} measures → ${path.relative(process.cwd(), OUT)}`);
// the .savsco of each piece (files.js, makeSavsco): the same file the app downloads, opened again exactly as it is
fs.mkdirSync(FILES, { recursive: true });
for (const x of out) {
  const json = JSON.stringify({ format: 'savsco', version: 1, app: 'SavScores', exported: '2026-12-21T00:00:00.000Z', title: x.title, settings: x.settings, items: x.items });
  const file = path.join(FILES, x.key + '.savsco');
  let same = false;
  if (fs.existsSync(file)) try { same = text(await (await unzip(fs.readFileSync(file))).get('score.json')()) === json; } catch { /* written again */ }
  if (!same) fs.writeFileSync(file, Buffer.from(await (await zip([['mimetype', SAVSCO, { store: true }], ['score.json', json]], SAVSCO)).arrayBuffer()));
  console.log(`  ${x.key.padEnd(28)} ${String(x.items.length).padStart(3)} measures  library/${x.key}.savsco${same ? '' : ' (written)'}`);
}
