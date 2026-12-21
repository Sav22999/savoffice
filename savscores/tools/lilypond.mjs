#!/usr/bin/env node
/*
 * SavScores — LilyPond to MusicXML, for the library: the music of a LilyPond source in the public domain (the Mutopia
 * Project) read into MusicXML, which the import of the app (assets/musicxml.js) then reads as any other file.
 *
 * Not a LilyPond: only what music sources write — variables, \include, \relative, notes, rests, chords (and q), voices
 * (<< … \\ … >>, \new Voice, \partcombine), \change Staff, \times / \tuplet, \grace (left out), \repeat volta with
 * \alternative (and unfold), \partial and Timing.measurePosition, \key, \time, \clef, \bar, \tempo, tremolos (c4:16,
 * played as the repeated notes), ties, slurs, dynamics, hairpins, the common articulations, \tag / \keepWithTag. Layout
 * (\override, \set, \markup, \header, \paper, \layout) is read past. A \score with \midi and without \layout (the score of
 * the sound) is left out; the others follow each other (the movements of a work).
 *
 *   import { lilypondToMusicXML } from './lilypond.mjs';
 *   const { xml, report } = lilypondToMusicXML('path/to/file.ly', { parts: [{ name: 'Piano', staves: 2 }], title, composer })
 */
import fs from 'node:fs';
import path from 'node:path';

const W = 1920; // ticks of a whole note (480 a quarter, as in SavScores)
const STEP = { c: 0, d: 1, e: 2, f: 3, g: 4, a: 5, b: 6 };
const STEP_NAMES = 'CDEFGAB';

// the names of the notes: nederlands (the default) and english (\include "english.ly")
const NL = (() => {
  const m = {};
  for (const n of 'cdefgab') {
    m[n] = [STEP[n], 0]; m[n + 'is'] = [STEP[n], 1]; m[n + 'isis'] = [STEP[n], 2];
    const fl = n === 'a' ? 'as' : n === 'e' ? 'es' : n + 'es', ffl = n === 'a' ? 'asas' : n === 'e' ? 'eses' : n + 'eses';
    m[fl] = [STEP[n], -1]; m[ffl] = [STEP[n], -2];
    if (n === 'a' || n === 'e') { m[n + 'es'] = [STEP[n], -1]; m[n + 'eses'] = [STEP[n], -2]; }
  }
  m.ases = [5, -2];
  return m;
})();
const EN = (() => {
  const m = {};
  for (const n of 'cdefgab') {
    m[n] = [STEP[n], 0];
    for (const [suf, a] of [['s', 1], ['ss', 2], ['x', 2], ['f', -1], ['ff', -2], ['sharp', 1], ['flat', -1], ['sharpsharp', 2], ['flatflat', -2], ['-sharp', 1], ['-flat', -1], ['-sharpsharp', 2], ['-flatflat', -2]]) m[n + suf] = [STEP[n], a];
  }
  return m;
})();

const DYNS = new Set(['ppp', 'pp', 'p', 'mp', 'mf', 'f', 'ff', 'fff', 'sf', 'sfz', 'fp', 'rf', 'rfz', 'fz']);
const DYN_ALIAS = { sff: 'sfz', sfp: 'sf', spp: 'p', sp: 'p', ffff: 'fff', pppp: 'ppp' };
const ARTS = { staccato: 'stac', staccatissimo: 'stacc', tenuto: 'ten', accent: 'acc', marcato: 'marc', portato: 'port', fermata: 'ferm', trill: 'trill', turn: 'turn', reverseturn: 'turn', prall: 'prall', mordent: 'mord', upbow: 'up', downbow: 'down', open: 'open', stopped: 'stop', arpeggio: 'arp', shortfermata: 'ferm', longfermata: 'ferm', verylongfermata: 'ferm' };
const SHORT_ARTS = { '.': 'stac', '>': 'acc', '-': 'ten', '^': 'marc', '+': 'stop', '_': 'port', '!': 'stacc' };
// post-events with nothing to keep
const POST_NOOP = new Set(['sustainOn', 'sustainOff', 'sostenutoOn', 'sostenutoOff', 'unaCorda', 'treCorde', 'startTrillSpan', 'stopTrillSpan', 'glissando', 'laissezVibrer', 'repeatTie', 'flageolet', 'thumb', 'snappizzicato', 'espressivo', 'segno', 'coda', 'varcoda', 'startTextSpan', 'stopTextSpan', 'harmonic', 'breathe', 'noBeam', 'startGroup', 'stopGroup', 'lheel', 'rheel', 'ltoe', 'rtoe', 'halfopen', 'prallprall', 'prallmordent', 'upprall', 'downprall', 'upmordent', 'downmordent', 'lineprall', 'pralldown', 'prallup', 'signumcongruentiae', 'fermataMarkup']);
const CRESC = new Set(['<', 'cresc', 'crescHairpin', 'crescTextCresc']);
// commands of layout with nothing after them
const ZERO = new Set(['stemUp', 'stemDown', 'stemNeutral', 'slurUp', 'slurDown', 'slurNeutral', 'tieUp', 'tieDown', 'tieNeutral', 'dynamicUp', 'dynamicDown', 'dynamicNeutral', 'voiceOne', 'voiceTwo', 'voiceThree', 'voiceFour', 'oneVoice', 'autoBeamOff', 'autoBeamOn', 'break', 'noBreak', 'pageBreak', 'noPageBreak', 'cadenzaOn', 'cadenzaOff', 'numericTimeSignature', 'defaultTimeSignature', 'hideNotes', 'unHideNotes', 'mergeDifferentlyHeadedOn', 'mergeDifferentlyDottedOn', 'shiftOn', 'shiftOff', 'shiftOnn', 'shiftOnnn', 'textLengthOn', 'textLengthOff', 'phrasingSlurUp', 'phrasingSlurDown', 'tupletUp', 'tupletDown', 'tupletNeutral', 'arpeggioArrowUp', 'arpeggioBracket', 'arpeggioNormal', 'showStaffSwitch', 'hideStaffSwitch', 'improvisationOn', 'improvisationOff', 'xNotesOn', 'xNotesOff', 'compressFullBarRests', 'expandFullBarRests', 'easyHeadsOn', 'easyHeadsOff', 'deadNotesOn', 'deadNotesOff', 'teeny', 'tiny', 'small', 'normalsize', 'large', 'huge', 'balloonLengthOn', 'balloonLengthOff', 'partCombineApart', 'partCombineChords', 'partCombineUnisono', 'partCombineSoloI', 'partCombineSoloII', 'partCombineAutomatic', 'germanChords', 'semiGermanChords', 'italianChords', 'frenchChords', 'startStaff', 'stopStaff', 'bassFigureExtendersOn', 'bassFigureExtendersOff', 'dotsUp', 'dotsDown', 'dotsNeutral', 'textSpannerUp', 'textSpannerDown', 'textSpannerNeutral', 'sustainOn', 'sustainOff', 'ignore', 'default']);

/** Read a LilyPond file into MusicXML. o: {parts: [{name, staves}], title, composer, movements: [{tempo: {text, bpm, unit, dot}}], keep: tag}. */
export function lilypondToMusicXML(file, o = {}) {
  const P = new Parser(file);
  P.top();
  const R = new Runner(P, o);
  for (const sc of P.scores) R.score(sc);
  return { xml: R.musicxml(), report: R.report() };
}

// ------------------------------------------------------------------ reading the text

class Parser {
  constructor(file) {
    this.lang = NL;
    this.vars = new Map(); // name → {kind: 'music' | 'other', node}
    this.scores = [];
    this.lastDur = { log: 2, dots: 0, mul: [1, 1] };
    this.warn = [];
    this.s = this.load(file, new Set());
    this.i = 0;
  }
  /** The text of a file with its \include written into it (a missing one: a file of LilyPond itself, english.ly a language). */
  load(file, seen) {
    // the same file may come in again (a layout included for each movement), never into itself
    if (seen.has(file)) return '';
    seen.add(file);
    let s = fs.readFileSync(file, 'utf8');
    s = stripComments(s);
    const dir = path.dirname(file);
    return s.replace(/\\include\s*"([^"]+)"/g, (m, f) => {
      const p = path.resolve(dir, f);
      if (fs.existsSync(p)) { const t = this.load(p, seen); seen.delete(p); return ' ' + t + ' '; }
      if (/english\.ly$/.test(f)) return ' \\language "english" ';
      return ' ';
    });
  }
  // --- the characters
  ws() { const s = this.s; for (;;) { while (this.i < s.length && /\s/.test(s[this.i])) this.i++; return; } }
  peek(n = 1) { this.ws(); return this.s.substr(this.i, n); }
  eat(t) { this.ws(); if (this.s.startsWith(t, this.i)) { this.i += t.length; return true; } return false; }
  word() { this.ws(); const m = /^[A-Za-z][A-Za-z0-9_-]*/.exec(this.s.slice(this.i, this.i + 80)); if (!m) return null; this.i += m[0].length; return m[0]; }
  cmd() { this.ws(); if (this.s[this.i] !== '\\') return null; const m = /^\\([A-Za-z][A-Za-z-]*[A-Za-z]|[A-Za-z])/.exec(this.s.slice(this.i, this.i + 80)); if (!m) return null; this.i += m[0].length; return m[1]; }
  peekCmd() { const at = this.i; const c = this.cmd(); this.i = at; return c; }
  string() { this.ws(); if (this.s[this.i] !== '"') return null; let j = this.i + 1, out = ''; while (j < this.s.length && this.s[j] !== '"') { if (this.s[j] === '\\') j++; out += this.s[j++]; } this.i = j + 1; return out; }
  number() { this.ws(); const m = /^\d+/.exec(this.s.slice(this.i, this.i + 12)); if (!m) return null; this.i += m[0].length; return +m[0]; }
  braces() { this.ws(); if (this.s[this.i] !== '{') return ''; let d = 0, j = this.i; for (; j < this.s.length; j++) { const c = this.s[j]; if (c === '"') { j++; while (j < this.s.length && this.s[j] !== '"') { if (this.s[j] === '\\') j++; j++; } } else if (c === '{') d++; else if (c === '}') { d--; if (!d) break; } } const out = this.s.slice(this.i + 1, j); this.i = j + 1; return out; }
  /** A Scheme value after #: read past (its text returned). */
  scheme() {
    this.ws();
    const s = this.s; const at = this.i;
    if (s[this.i] !== '#') return '';
    this.i++;
    if (s[this.i] === '#') { this.i++; while (this.i < s.length && /[^\s(){}<>]/.test(s[this.i])) this.i++; return s.slice(at, this.i); }
    if (s[this.i] === "'" || s[this.i] === '`') this.i++;
    if (s[this.i] === '(') { let d = 0; for (; this.i < s.length; this.i++) { const c = s[this.i]; if (c === '"') { this.i++; while (this.i < s.length && s[this.i] !== '"') { if (s[this.i] === '\\') this.i++; this.i++; } } else if (c === '(') d++; else if (c === ')') { d--; if (!d) { this.i++; break; } } } return s.slice(at, this.i); }
    if (s[this.i] === '"') { this.string(); return s.slice(at, this.i); }
    while (this.i < s.length && /[^\s(){}<>]/.test(s[this.i])) this.i++;
    return s.slice(at, this.i);
  }
  /** \markup and what follows it (commands, Scheme, then a {…} or a "string" or a word). */
  markup() {
    for (;;) {
      this.ws();
      const c = this.s[this.i];
      if (c === '{') { this.braces(); return; }
      if (c === '"') { this.string(); return; }
      if (c === '#') { this.scheme(); continue; }
      if (c === '\\') { const n = this.cmd(); if (this.vars.get(n)?.kind === 'other') return; if (n === 'markup') continue; if (['italic', 'bold', 'upright', 'medium', 'large', 'small', 'tiny', 'teeny', 'huge', 'sans', 'roman', 'typewriter', 'smallCaps', 'caps', 'dynamic', 'center-align', 'right-align', 'left-align', 'concat', 'line', 'column', 'hspace', 'vspace', 'raise', 'lower', 'fontsize', 'abs-fontsize', 'with-color', 'with-url', 'override', 'halign', 'translate', 'char', 'musicglyph', 'box', 'circle', 'fill-line', 'general-align', 'magnify', 'normal-text', 'center-column', 'right-column', 'combine', 'super', 'sub', 'natural', 'sharp', 'flat', 'note', 'tied-lyric', 'null', 'fromproperty'].includes(n)) continue; return; }
      const w = this.word(); if (w) return;
      this.i++; return;
    }
  }
  // --- the top
  top(end = null) {
    for (;;) {
      this.ws();
      if (this.i >= this.s.length) return;
      if (end && this.s[this.i] === end) { this.i++; return; }
      const c = this.s[this.i];
      if (c === '#') { this.scheme(); continue; }
      if (c === '\\') {
        const n = this.cmd();
        if (n === 'version' || n === 'sourcefilename' || n === 'sourcefileline') { this.string(); continue; }
        if (n === 'language') { const l = this.string(); this.lang = l === 'english' ? EN : NL; continue; }
        if (n === 'header' || n === 'paper' || n === 'layout' || n === 'midi') { this.braces(); continue; }
        if (n === 'bookpart' || n === 'book') { this.eat('{'); this.top('}'); continue; }
        if (n === 'score') { this.scoreBlock(); continue; }
        if (n === 'markup' || n === 'markuplist') { this.markup(); continue; }
        if (n === 'pointAndClickOff' || n === 'pointAndClickOn') continue;
        // a music at the top: a score by itself
        this.i -= n.length + 1;
        const m = this.music();
        if (m) this.scores.push({ body: m, layout: true, vars: this.vars });
        else this.i += n.length + 1;
        continue;
      }
      const at = this.i, w = this.word();
      if (w && this.eat('=')) { this.assign(w); continue; }
      this.i = at;
      if (c === '{' || c === '<') { const m = this.music(); if (m) this.scores.push({ body: m, layout: true, vars: this.vars }); continue; }
      this.i++;
    }
  }
  assign(name) {
    this.ws();
    const c = this.s[this.i];
    if (c === '#') { this.scheme(); this.vars.set(name, { kind: 'other' }); return; }
    if (c === '"') { this.string(); this.vars.set(name, { kind: 'other' }); return; }
    if (c === '\\') {
      const at = this.i, n = this.cmd();
      if (n === 'markup' || n === 'markuplist') { this.markup(); this.vars.set(name, { kind: 'other' }); return; }
      if (n === 'label') { this.cmd(); this.vars.set(name, { kind: 'other' }); return; }
      if (this.vars.has(n) && !this.isMusicStart()) { this.vars.set(name, this.vars.get(n)); return; }
      if (['with', 'layout', 'midi', 'paper', 'header'].includes(n)) { this.braces(); this.vars.set(name, { kind: 'other' }); return; }
      this.i = at;
    }
    if (/\d/.test(c)) { this.number(); this.vars.set(name, { kind: 'other' }); return; }
    const m = this.music();
    this.vars.set(name, m ? { kind: 'music', node: m } : { kind: 'other' });
  }
  isMusicStart() { this.ws(); return /[{<a-gqrsR]/.test(this.s[this.i] || ''); }
  scoreBlock() {
    this.eat('{');
    let body = null, layout = false, midi = false;
    for (;;) {
      this.ws();
      if (this.i >= this.s.length || this.s[this.i] === '}') { this.i++; break; }
      const at = this.i, n = this.peekCmd();
      if (n === 'layout' || n === 'midi' || n === 'header') { this.cmd(); this.braces(); if (n === 'layout') layout = true; if (n === 'midi') midi = true; continue; }
      this.i = at;
      const m = this.music();
      if (m && !body) body = m; else if (!m) this.i++;
    }
    if (body && !(midi && !layout)) this.scores.push({ body, layout: true, vars: new Map(this.vars) });
  }
  // --- music
  /** One music expression, or null. */
  music() {
    this.ws();
    const s = this.s, c = s[this.i];
    if (c === undefined) return null;
    if (c === '{') { this.i++; return { k: 'seq', list: this.list('}') }; }
    if (s.startsWith('<<', this.i)) { this.i += 2; return this.simultaneous(); }
    if (c === '<') return this.chord();
    if (c === '|') { this.i++; return { k: 'nop' }; }
    if (c === '\\') return this.command();
    if (c === '#') { this.scheme(); return { k: 'nop' }; }
    if (/[a-zR]/.test(c)) return this.note();
    // post-events left on their own (after a bar check, a command): they belong to the event before
    if ('~()[]'.includes(c) || ((c === '-' || c === '^' || c === '_') && this.i + 1 < s.length)) { const ev = { k: 'post' }; this.posts(ev); return ev; }
    return null;
  }
  list(end) {
    const out = [];
    for (;;) {
      this.ws();
      if (this.i >= this.s.length) return out;
      if (this.s[this.i] === end) { this.i++; return out; }
      const m = this.music();
      if (m) out.push(m); else { this.warn.push('skipped ' + JSON.stringify(this.s.slice(this.i, this.i + 20))); this.i++; }
    }
  }
  simultaneous() {
    const groups = [[]];
    for (;;) {
      this.ws();
      if (this.i >= this.s.length) break;
      if (this.s.startsWith('>>', this.i)) { this.i += 2; break; }
      if (this.s.startsWith('\\\\', this.i)) { this.i += 2; groups.push([]); continue; }
      const m = this.music();
      if (m) groups[groups.length - 1].push(m); else { this.warn.push('skipped in << >> ' + JSON.stringify(this.s.slice(this.i, this.i + 20))); this.i++; }
    }
    return groups.length > 1 ? { k: 'voices', groups: groups.map((g) => ({ k: 'seq', list: g })) } : { k: 'sim', list: groups[0] };
  }
  pitch() {
    this.ws();
    const m = /^([a-h][a-z-]*)/.exec(this.s.slice(this.i, this.i + 20));
    if (!m) return null;
    let name = m[1], v = null;
    // the longest name of the language that the text starts with
    for (let n = name.length; n > 0; n--) { if (this.lang[name.slice(0, n)]) { v = this.lang[name.slice(0, n)]; name = name.slice(0, n); break; } }
    if (!v) return null;
    this.i += name.length;
    let oct = 0;
    while (this.s[this.i] === "'" || this.s[this.i] === ',') { oct += this.s[this.i] === "'" ? 1 : -1; this.i++; }
    while (this.s[this.i] === '!' || this.s[this.i] === '?') this.i++;
    let check = null;
    if (this.s[this.i] === '=') { this.i++; check = 0; while (this.s[this.i] === "'" || this.s[this.i] === ',') { check += this.s[this.i] === "'" ? 1 : -1; this.i++; } }
    return { step: v[0], alter: v[1], oct, check };
  }
  duration(keep = true) {
    this.ws();
    const s = this.s;
    let log = null;
    if (s.startsWith('\\breve', this.i)) { this.i += 6; log = -1; }
    else if (s.startsWith('\\longa', this.i)) { this.i += 6; log = -2; }
    else { const m = /^(1|2|4|8|16|32|64|128)(?![0-9])/.exec(s.slice(this.i, this.i + 4)); if (m) { this.i += m[0].length; log = Math.log2(+m[0]); } }
    if (log === null) return null;
    let dots = 0; while (s[this.i] === '.') { dots++; this.i++; }
    let mul = [1, 1];
    for (;;) { const m = /^\s*\*\s*(\d+)(?:\/(\d+))?/.exec(s.slice(this.i, this.i + 12)); if (!m) break; this.i += m[0].length; mul = [mul[0] * +m[1], mul[1] * (+m[2] || 1)]; }
    const d = { log, dots, mul };
    if (keep) this.lastDur = d;
    return d;
  }
  note() {
    this.ws();
    const s = this.s, c = s[this.i];
    let ev;
    if ((c === 'r' || c === 's' || c === 'R' || c === 'q') && !/[a-z]/.test(s[this.i + 1] || '')) {
      this.i++;
      ev = { k: c === 'q' ? 'q' : c === 'R' ? 'mrest' : c === 'r' ? 'rest' : 'skip' };
    } else {
      const p = this.pitch();
      if (!p) { this.i++; return { k: 'nop' }; }
      ev = { k: 'note', pitches: [p] };
    }
    ev.dur = this.duration() || { ...this.lastDur };
    this.posts(ev);
    return ev;
  }
  chord() {
    this.i++;
    const pitches = [];
    for (;;) {
      this.ws();
      if (this.s[this.i] === '>' || this.i >= this.s.length) { this.i++; break; }
      const p = this.pitch();
      if (p) { // a tie or an articulation of one note of the chord: kept for the chord
        const at = this.i; this.ws();
        if (this.s[this.i] === '~') { this.i++; p.tie = true; } else this.i = at;
        while (/^\s*[-^_][.>\-^+_!]/.test(this.s.slice(this.i, this.i + 4)) || /^\s*[-^_]\\[A-Za-z]/.test(this.s.slice(this.i, this.i + 4))) { this.ws(); this.i++; if (this.s[this.i] === '\\') this.cmd(); else this.i++; }
        pitches.push(p);
        continue;
      }
      if (this.s[this.i] === '\\') { this.cmd(); continue; }
      this.i++;
    }
    const ev = { k: 'note', pitches, chord: true };
    ev.dur = this.duration() || { ...this.lastDur };
    this.posts(ev);
    return ev;
  }
  /** What follows an event: ties, slurs, articulations, dynamics, hairpins, a tremolo. */
  posts(ev) {
    const s = this.s;
    ev.arts = ev.arts || [];
    for (;;) {
      this.ws();
      const c = s[this.i];
      if (c === '~') { this.i++; ev.tie = true; continue; }
      if (c === '(') { this.i++; ev.slurOn = (ev.slurOn || 0) + 1; continue; }
      if (c === ')') { this.i++; ev.slurOff = (ev.slurOff || 0) + 1; continue; }
      if (c === '[' || c === ']') { this.i++; continue; }
      if (c === ':' && /\d/.test(s[this.i + 1] || '')) { this.i++; ev.trem = this.number(); continue; }
      if (c === ':') { this.i++; ev.trem = 32; continue; }
      if (c === '-' || c === '^' || c === '_') {
        const n = s[this.i + 1];
        if (n && SHORT_ARTS[n] && !(n === '-' && /\d/.test(s[this.i + 2] || ''))) { this.i += 2; ev.arts.push(SHORT_ARTS[n]); continue; }
        if (n && /\d/.test(n)) { this.i += 1; this.number(); continue; } // a fingering
        if (n === '"') { this.i++; this.string(); continue; }
        if (n === '(' || n === ')' || n === '[' || n === ']' || n === '~') { this.i++; continue; }
        if (n === '\\' && '<>!'.includes(s[this.i + 2])) { const h = s[this.i + 2]; this.i += 3; if (h === '<') ev.wedge = 'cresc'; else if (h === '>') ev.wedge = 'dim'; else ev.wedgeStop = true; continue; }
        if (n === '\\') { this.i++; if (!this.postCmd(ev, true)) return; continue; }
        if (n === '#') { this.i++; this.scheme(); continue; }
        return;
      }
      if (c === '\\') {
        if (s.startsWith('\\(', this.i) || s.startsWith('\\)', this.i)) { this.i += 2; continue; }
        if (s.startsWith('\\<', this.i)) { this.i += 2; ev.wedge = 'cresc'; continue; }
        if (s.startsWith('\\>', this.i)) { this.i += 2; ev.wedge = 'dim'; continue; }
        if (s.startsWith('\\!', this.i)) { this.i += 2; ev.wedgeStop = true; continue; }
        if (s.startsWith('\\\\', this.i)) return;
        const at = this.i;
        if (!this.postCmd(ev, false)) { this.i = at; return; }
        continue;
      }
      return;
    }
  }
  /** A \command after an event, if it is one of its marks (returns false, reading nothing, if it is not). */
  postCmd(ev, forced) {
    const at = this.i, n = this.cmd();
    if (!n) return false;
    const v = this.vars.get(n);
    if (v) { if (v.kind !== 'music' || forced) return true; this.i = at; return false; }
    if (DYNS.has(n) || DYN_ALIAS[n]) { ev.dyn = DYN_ALIAS[n] || n; return true; }
    if (ARTS[n]) { ev.arts.push(ARTS[n]); return true; }
    if (n === 'cresc' || n === 'crescHairpin' || n === 'crescTextCresc') { ev.wedge = 'cresc'; return true; }
    if (n === 'decresc' || n === 'dim' || n === 'dimHairpin' || n === 'dimTextDim' || n === 'dimTextDecresc') { ev.wedge = 'dim'; return true; }
    if (n === 'endcresc' || n === 'enddecresc' || n === 'enddim') { ev.wedgeStop = true; return true; }
    if (POST_NOOP.has(n)) return true;
    if (n === 'markup') { this.markup(); return true; }
    if (n === 'tweak') { this.word(); this.scheme(); this.string(); return true; }
    if (n === 'finger') { this.number(); this.string(); return true; }
    if (forced) return true;
    this.i = at;
    return false;
  }
  /** A \command where a music can be. */
  command() {
    const at = this.i, n = this.cmd();
    if (!n) { this.i++; return { k: 'nop' }; }
    const v = this.vars.get(n);
    if (v) return v.kind === 'music' ? { k: 'ref', name: n } : { k: 'nop' };
    switch (n) {
      case 'relative': { this.ws(); const p = /[a-h]/.test(this.s[this.i]) ? this.pitch() : null; return { k: 'rel', pitch: p, body: this.music() }; }
      case 'absolute': return this.music();
      case 'fixed': { const p = this.pitch(); return { k: 'fixed', pitch: p, body: this.music() }; }
      case 'new': case 'context': {
        const type = this.word();
        let name = null;
        if (this.eat('=')) { name = this.string() ?? this.word(); }
        for (;;) { const a = this.i; const w = this.cmd(); if (w === 'with') { this.braces(); continue; } this.i = a; break; }
        return { k: 'ctx', isNew: n === 'new', type, name, body: this.music() };
      }
      case 'repeat': {
        const type = this.word(), count = this.number() || 2, body = this.music();
        let alts = null;
        const a = this.i;
        if (this.cmd() === 'alternative') { this.eat('{'); alts = this.list('}'); } else this.i = a;
        return { k: 'rep', type, count, body, alts };
      }
      case 'alternative': { this.eat('{'); this.list('}'); return { k: 'nop' }; }
      case 'times': case 'tuplet': case 'scaleDurations': {
        const m = /^\s*(\d+)\/(\d+)/.exec(this.s.slice(this.i, this.i + 12)); this.i += m[0].length;
        let num = +m[1], den = +m[2];
        if (n === 'tuplet') { [num, den] = [den, num]; this.duration(false); }
        return { k: 'tup', num, den, mark: n !== 'scaleDurations', body: this.music() };
      }
      case 'grace': case 'acciaccatura': case 'appoggiatura': case 'slashedGrace': return { k: 'grace', body: this.music() };
      case 'afterGrace': { const main = this.music(); const g = this.music(); return { k: 'seq', list: [main, { k: 'grace', body: g }] }; }
      case 'partial': return { k: 'partial', dur: this.duration(false) };
      case 'key': { const p = this.pitch(); const mode = this.cmd(); return { k: 'key', p, mode }; }
      case 'time': { const m = /^\s*(\d+)(?:,\d+)*\s*\/\s*(\d+)/.exec(this.s.slice(this.i, this.i + 20)); this.i += m[0].length; return { k: 'time', n: +m[1], d: +m[2] }; }
      case 'clef': { const c = this.string() ?? this.word(); return { k: 'clef', v: c }; }
      case 'bar': return { k: 'bar', v: this.string() };
      case 'change': { this.word(); this.eat('='); const name = this.string() ?? this.word(); return { k: 'change', staff: name }; }
      case 'set': case 'unset': case 'override': case 'revert': {
        const pathm = /^\s*([A-Za-z.-]+)(\s*#'[A-Za-z-]+)?(\s*\.\s*[A-Za-z-]+)*/.exec(this.s.slice(this.i, this.i + 80));
        this.i += pathm[0].length;
        const prop = pathm[0].replace(/\s/g, '');
        if (n === 'unset' || n === 'revert') return { k: 'nop' };
        this.eat('=');
        const val = this.value();
        if (/measurePosition$/.test(prop)) { const m = /make-moment\s+(-?\d+)\/(\d+)/.exec(val) || /make-moment\s+(-?\d+)\s+(\d+)/.exec(val); if (m) return { k: 'mpos', v: Math.round((+m[1] / +m[2]) * W) }; }
        return { k: 'nop' };
      }
      case 'once': case 'temporary': this.music(); return { k: 'nop' }; // with the \override (or \set) it is for
      case 'tweak': { this.word(); this.eat('='); this.value(); return { k: 'nop' }; }
      case 'tempo': {
        let text = null, unit = null, bpm = null;
        this.ws();
        if (this.s[this.i] === '"') text = this.string();
        else if (this.s.startsWith('\\markup', this.i)) { this.cmd(); this.markup(); }
        const m = /^\s*(\d+)(\.?)\s*=\s*(\d+)(?:\s*[-~]\s*\d+)?/.exec(this.s.slice(this.i, this.i + 24));
        if (m) { this.i += m[0].length; unit = +m[1]; bpm = +m[3]; if (m[2]) unit = -unit; }
        return { k: 'tempo', text, unit, bpm };
      }
      case 'mark': { this.ws(); if (this.s[this.i] === '"') this.string(); else if (this.s[this.i] === '#') this.scheme(); else { const c = this.cmd(); if (c === 'markup') this.markup(); } return { k: 'nop' }; }
      case 'markup': case 'markuplist': this.markup(); return { k: 'nop' };
      case 'barNumberCheck': case 'ottava': case 'shape': case 'offset': case 'footnote': this.scheme(); if (n === 'shape' || n === 'offset') this.word(); return { k: 'nop' };
      case 'label': this.cmd(); return { k: 'nop' };
      case 'tupletSpan': if (!this.duration(false)) this.cmd(); return { k: 'nop' };
      case 'accidentalStyle': this.string() ?? this.word(); return { k: 'nop' };
      case 'transposition': this.pitch(); return { k: 'nop' };
      case 'tag': { const t = this.scheme().replace(/^#'/, ''); return { k: 'tag', sym: t, body: this.music() }; }
      case 'keepWithTag': { const t = this.scheme().replace(/^#'/, ''); return { k: 'keep', sym: t, body: this.music() }; }
      case 'removeWithTag': { const t = this.scheme().replace(/^#'/, ''); return { k: 'drop', sym: t, body: this.music() }; }
      case 'partcombine': case 'partCombine': { const a = this.music(), b = this.music(); return { k: 'voices', groups: [a, b], combine: true }; }
      case 'unfoldRepeats': case 'articulate': return this.music();
      case 'transpose': throw new Error('\\transpose is not read');
      case 'with': this.braces(); return { k: 'nop' };
      case 'layout': case 'midi': case 'header': case 'paper': this.braces(); return { k: 'nop' };
      case 'breathe': return { k: 'post', arts: ['breath'] };
      case 'language': { const l = this.string(); this.lang = l === 'english' ? EN : NL; return { k: 'nop' }; }
      default: {
        // a mark standing by itself (after a bar check): it belongs to the event before
        if (DYNS.has(n) || DYN_ALIAS[n] || ARTS[n] || n === 'cresc' || n === 'decresc' || n === 'dim') { this.i = at; const ev = { k: 'post' }; this.posts(ev); return ev; }
        return { k: 'nop' };
      }
    }
  }
  /** A value of \set or \override: Scheme, a string, a \markup, a number, a word. */
  value() {
    this.ws();
    const c = this.s[this.i];
    if (c === '#') return this.scheme();
    if (c === '"') return this.string();
    if (c === '\\') { const n = this.cmd(); if (n === 'markup') this.markup(); return n; }
    if (/\d|-/.test(c)) { const m = /^-?[\d.]+/.exec(this.s.slice(this.i)); this.i += m[0].length; return m[0]; }
    return this.word() || '';
  }
}

function stripComments(s) {
  let out = '', i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === '"') { let j = i + 1; while (j < s.length && s[j] !== '"') { if (s[j] === '\\') j++; j++; } out += s.slice(i, j + 1); i = j + 1; continue; }
    if (c === '%' && s[i + 1] === '{') { const j = s.indexOf('%}', i + 2); i = j < 0 ? s.length : j + 2; out += ' '; continue; }
    if (c === '%') { const j = s.indexOf('\n', i); i = j < 0 ? s.length : j; continue; }
    out += c; i++;
  }
  return out;
}

// ------------------------------------------------------------------ playing it through: the events in time

const ticksOf = (d) => {
  const base = d.log === -1 ? W * 2 : d.log === -2 ? W * 4 : W / 2 ** d.log;
  let t = base, add = base; for (let k = 0; k < d.dots; k++) { add /= 2; t += add; }
  return (t * d.mul[0]) / d.mul[1];
};

class Runner {
  constructor(P, o) {
    this.P = P; this.o = o;
    this.staves = []; this.parts = [];
    this.timing = []; // {t, k: time | partial | mpos | bar | rs | re | volta | tempo | end, …}
    this.t0 = 0; // where the score being read begins (the movements follow each other)
    this.uid = 0; this.warn = [...P.warn];
  }
  report() { return { staves: this.staves.length, parts: this.parts.map((p) => p.name), warnings: [...new Set(this.warn)].slice(0, 40) }; }
  score(sc) {
    this.vars = sc.vars;
    this.staffOrder = 0;
    this.scoreStaves = [];
    const cur = { t: this.t0, staff: null, voice: null, part: null, keep: null, rel: null, scale: [1, 1], tup: null, grace: false };
    const end = this.run(sc.body, cur);
    if (end === this.t0 && !this.staves.some((s) => [...s.voices.values()].some((v) => v.length))) return; // nothing in it
    // a movement: the staves of the second are the same as the first's, in their order
    const mv = this.movements = (this.movements || 0) + 1;
    const tp = this.o.movements?.[mv - 1]?.tempo;
    if (tp) this.timing.push({ t: this.t0, k: 'tempo', ...tp, unit: tp.unit || 4 });
    this.timing.push({ t: end, k: 'end' });
    this.t0 = end;
  }
  /** The staff of a score: the n-th of this score is the n-th of the first one (a movement after another). */
  newStaff(name, part) {
    const n = this.staffOrder++;
    let st = this.staves[n];
    if (!st) {
      st = { id: n, name, voices: new Map(), clefs: [], keys: [], part: part || null };
      if (!part) { const p = { name: name || '', staves: [st] }; this.parts.push(p); st.part = p; } else part.staves.push(st);
      this.staves.push(st);
    }
    st.name = name;
    this.scoreStaves.push(st);
    return st;
  }
  staffNamed(name) { return this.scoreStaves.find((s) => s.name === name) || null; }
  voiceOf(st, key) {
    if (!st.voices.has(key)) st.voices.set(key, []);
    return st.voices.get(key);
  }
  /** Read a music from cur.t; cur (time, staff, voice…) goes on with it. Returns the time at its end. */
  run(node, cur) {
    if (!node) return cur.t;
    switch (node.k) {
      case 'nop': return cur.t;
      case 'seq': for (const x of node.list) this.run(x, cur); return cur.t;
      case 'ref': { const v = this.vars.get(node.name); if (v?.kind === 'music') this.run(v.node, cur); return cur.t; }
      case 'sim': {
        // simultaneous: each from the same time; staves at the top, the same voice inside a staff
        const t = cur.t, rel = cur.rel; let end = t, after = null;
        node.list.forEach((x, i) => {
          const c = { ...cur, t, rel: rel ? { p: rel.p } : null };
          this.run(x, c);
          if (rel) { if (i === 0) after = c.rel.p; rel.p = c.rel.p; }
          end = Math.max(end, c.t);
        });
        if (rel && after) rel.p = after;
        cur.t = end; return end;
      }
      case 'voices': {
        const t = cur.t, rel = cur.rel; let end = t, after = null;
        node.groups.forEach((x, i) => {
          const voice = node.combine ? `${cur.voice}|pc${i}` : i === 0 ? cur.voice : `${cur.voice}|${i}`;
          const c = { ...cur, t, voice, rel: rel ? { p: rel.p } : null };
          if (node.combine && cur.rel === null) c.rel = null;
          this.run(x, c);
          if (rel) { if (i === 0) after = c.rel.p; rel.p = c.rel.p; }
          end = Math.max(end, c.t);
        });
        if (rel && after) rel.p = after;
        cur.t = end; return end;
      }
      case 'rel': {
        const start = node.pitch ? absPitch(node.pitch) : { step: 0, alter: 0, oct: 4 };
        const c = { ...cur, rel: { p: start } };
        this.run(node.body, c);
        cur.t = c.t; cur.staff = c.staff; return cur.t;
      }
      case 'fixed': { const c = { ...cur, rel: null, fixed: absPitch(node.pitch) }; this.run(node.body, c); cur.t = c.t; return cur.t; }
      case 'ctx': return this.ctx(node, cur);
      case 'tag': if (cur.keep && cur.keep !== node.sym) return cur.t; if (cur.drop === node.sym) return cur.t; return this.run(node.body, cur);
      case 'keep': { const c = { ...cur, keep: node.sym }; this.run(node.body, c); cur.t = c.t; return cur.t; }
      case 'drop': { const c = { ...cur, drop: node.sym }; this.run(node.body, c); cur.t = c.t; return cur.t; }
      case 'rep': {
        if (node.type !== 'volta') { for (let k = 0; k < node.count; k++) { this.run(node.body, cur); if (node.alts?.length) this.run(node.alts[Math.min(k, node.alts.length - 1)], cur); } return cur.t; }
        const t0 = cur.t;
        if (cur.staff) this.mark({ t: t0, k: 'rs' });
        this.run(node.body, cur);
        if (!node.alts?.length) { if (cur.staff) this.mark({ t: cur.t, k: 're' }); return cur.t; }
        const n = node.alts.length;
        node.alts.forEach((a, i) => {
          const a0 = cur.t;
          this.run(a, cur);
          const nums = i === 0 && node.count > n ? Array.from({ length: node.count - n + 1 }, (_, k) => k + 1) : [i === 0 ? 1 : node.count - n + i + 1];
          if (cur.staff) { this.mark({ t: a0, k: 'volta', end: cur.t, nums, last: i === n - 1 }); if (i < n - 1) this.mark({ t: cur.t, k: 're' }); }
        });
        return cur.t;
      }
      case 'tup': {
        const c = { ...cur, scale: [cur.scale[0] * node.num, cur.scale[1] * node.den], tup: node.mark ? { id: ++this.uid, an: node.den, nn: node.num } : cur.tup };
        this.run(node.body, c);
        cur.t = c.t; cur.staff = c.staff; return cur.t;
      }
      case 'grace': { const c = { ...cur, grace: true }; this.run(node.body, c); return cur.t; }
      case 'partial': this.mark({ t: cur.t, k: 'partial', len: ticksOf(node.dur) }); return cur.t;
      case 'mpos': this.mark({ t: cur.t, k: 'mpos', v: node.v }); return cur.t;
      case 'time': this.mark({ t: cur.t, k: 'time', n: node.n, d: node.d }); return cur.t;
      case 'bar': this.mark({ t: cur.t, k: 'bar', v: node.v }); return cur.t;
      case 'tempo': if (node.bpm || node.text) this.mark({ t: cur.t, k: 'tempo', text: node.text, bpm: node.bpm, unit: node.unit }); return cur.t;
      case 'key': { if (cur.staff) cur.staff.keys.push({ t: cur.t, fifths: fifthsOf(node.p, node.mode) }); return cur.t; }
      case 'clef': { if (cur.staff) cur.staff.clefs.push({ t: cur.t, v: node.v }); return cur.t; }
      // a staff the score makes later (in LilyPond they are all there at once): made now, found again by its name
      case 'change': { let st = this.staffNamed(node.staff); if (!st) { st = this.newStaff(node.staff, cur.staff?.part?.staves.length > 0 && cur.staff.part.staves[0] !== cur.staff ? cur.staff.part : cur.part); st.early = true; } cur.staff = st; return cur.t; }
      case 'post': { const list = cur.staff && cur.voice ? this.voiceOf(cur.staff, cur.voice) : null; const last = list?.[list.length - 1]; if (last) mergePosts(last, node); return cur.t; }
      case 'note': case 'rest': case 'skip': case 'mrest': case 'q': return this.event(node, cur);
      default: this.warn.push('unknown ' + node.k); return cur.t;
    }
  }
  mark(x) { if (!this.timing.some((y) => y.t === x.t && y.k === x.k && JSON.stringify(y) === JSON.stringify(x))) this.timing.push(x); }
  ctx(node, cur) {
    const type = node.type;
    if (type === 'Staff' || type === 'RhythmicStaff' || type === 'TabStaff' || type === 'DrumStaff') {
      let st = node.name ? this.staffNamed(node.name) : null;
      if (st && node.isNew && !st.early) st = null;
      if (st) st.early = false;
      if (!st && !node.isNew && !node.name) st = cur.staff;
      if (!st) st = this.newStaff(node.name, cur.part);
      const c = { ...cur, staff: st, voice: `${st.id}:${++this.uid}` };
      this.run(node.body, c);
      cur.t = Math.max(cur.t, c.t); return cur.t;
    }
    if (type === 'PianoStaff' || type === 'GrandStaff') {
      const part = { name: '', staves: [] };
      const n = this.parts.length, existing = this.movements ? this.partsFrom?.[n] : null;
      const c = { ...cur, part: existing || part };
      if (!existing) { this.parts.push(part); }
      this.run(node.body, c);
      cur.t = Math.max(cur.t, c.t); return cur.t;
    }
    if (type === 'Voice' || type === 'CueVoice') {
      if (!cur.staff) { const st = this.newStaff(null, cur.part); cur = { ...cur, staff: st }; }
      const voice = node.name ? `${cur.staff.id}:v:${node.name}` : `${cur.staff.id}:${++this.uid}`;
      const c = { ...cur, voice };
      this.run(node.body, c);
      cur.t = Math.max(cur.t, c.t); return cur.t;
    }
    if (['Lyrics', 'ChordNames', 'FiguredBass', 'Dynamics', 'NoteNames', 'FretBoards'].includes(type)) return cur.t;
    // Score, StaffGroup, ChoirStaff…: what is inside, as it is
    const c = { ...cur };
    this.run(node.body, c);
    cur.t = Math.max(cur.t, c.t); return cur.t;
  }
  event(node, cur) {
    const dur = Math.round(ticksOf(node.dur) * cur.scale[0] / cur.scale[1]);
    if (!cur.staff) { if (node.k !== 'skip') this.warn.push('a note out of a staff'); cur.t += cur.grace ? 0 : dur; return cur.t; }
    let pitches = null;
    if (node.k === 'note') {
      pitches = [];
      node.pitches.forEach((p, i) => {
        let a;
        if (cur.rel) { const ref = i === 0 ? cur.rel.p : pitches[i - 1]; a = relPitch(p, ref); }
        else a = absPitch(p);
        if (p.check !== null && p.check !== undefined) a = { ...a, oct: 3 + p.check };
        a.tie = !!p.tie;
        pitches.push(a);
      });
      if (cur.rel && pitches.length) cur.rel.p = pitches[0];
      cur.lastChord = pitches;
    } else if (node.k === 'q') {
      pitches = (cur.lastChord || []).map((p) => ({ ...p, tie: false }));
    }
    if (cur.grace) return cur.t;
    if (node.k === 'skip') { cur.t += dur; return cur.t; }
    const list = this.voiceOf(cur.staff, cur.voice);
    const base = { t: cur.t, dur, log: node.dur.log, dots: node.dur.dots, staff: cur.staff, tie: !!node.tie, slurOn: node.slurOn || 0, slurOff: node.slurOff || 0, dyn: node.dyn, wedge: node.wedge, wedgeStop: node.wedgeStop, arts: [...new Set(node.arts || [])], tup: cur.tup && node.dur.mul[0] === node.dur.mul[1] ? cur.tup : null };
    if (node.k === 'mrest') { list.push({ ...base, rest: true, mrest: true }); cur.t += dur; return cur.t; }
    if (node.k === 'rest') { list.push({ ...base, rest: true }); cur.t += dur; return cur.t; }
    // a tremolo: the repeated notes it means
    if (node.trem && node.trem > 0) {
      const each = W / node.trem;
      if (each < dur && dur % each === 0) {
        const k = dur / each;
        for (let j = 0; j < k; j++) list.push({ ...base, t: cur.t + j * each, dur: each, log: Math.log2(node.trem), dots: 0, pitches, tup: null, arts: j ? [] : base.arts, dyn: j ? null : base.dyn, slurOn: j ? 0 : base.slurOn, slurOff: j === k - 1 ? base.slurOff : 0, tie: j === k - 1 ? base.tie : false, wedge: j ? null : base.wedge });
        cur.t += dur; return cur.t;
      }
    }
    list.push({ ...base, pitches });
    cur.t += dur;
    return cur.t;
  }

  // ---------------------------------------------------------------- measures and MusicXML
  measures() {
    const T = [...this.timing].sort((a, b) => a.t - b.t);
    const total = Math.max(this.t0, ...this.staves.flatMap((s) => [...s.voices.values()].flatMap((v) => v.map((e) => e.t + e.dur))));
    const out = [];
    let ts = [4, 4], L = W;
    const tsAt = (t) => { for (const x of T) if (x.k === 'time' && x.t <= t) { ts = [x.n, x.d]; } L = (W / ts[1]) * ts[0]; return L; };
    let start = 0;
    tsAt(0);
    let first = T.find((x) => x.k === 'partial' && x.t === 0);
    let next = first ? first.len : L;
    // a measurePosition inside an ending only hides a barline there (the second ending begins where the first did)
    const inEnding = (t) => T.some((y) => y.k === 'volta' && !y.nums.includes(1) && y.t <= t && t < y.end);
    const cuts = T.filter((x) => (x.k === 'mpos' && !inEnding(x.t)) || x.k === 'partial' || x.k === 'end' || x.k === 'time' || x.k === 'volta' || x.k === 're');
    let altLeft = null;
    while (start < total - 0.5) {
      tsAt(start);
      const cut = cuts.find((x) => x.t > start && x.t < next);
      const end = cut ? cut.t : next;
      out.push({ start, end, ts: [...ts], full: L });
      const was = next;
      start = end;
      tsAt(start);
      const here = T.filter((x) => x.t === start);
      const mp = here.find((x) => x.k === 'mpos' && !inEnding(x.t)), pa = here.find((x) => x.k === 'partial'), mv = here.find((x) => x.k === 'end');
      const v1 = here.find((x) => x.k === 'volta' && x.nums.includes(1)), vn = here.find((x) => x.k === 'volta' && !x.nums.includes(1));
      if (mp) next = start + (mp.v < 0 ? -mp.v : L - mp.v);
      else if (pa) next = start + pa.len;
      else if (vn && altLeft !== null) next = start + altLeft;
      else if (mv || here.some((x) => x.k === 'time') || was <= start) next = start + L;
      else next = was; // a cut in the middle of a measure (an ending, the end of a repeat): the barlines go on where they were
      if (v1) altLeft = next - start;
    }
    return out;
  }
  musicxml() {
    const M = this.measures();
    const T = [...this.timing].sort((a, b) => a.t - b.t);
    for (const st of this.staves) for (const c of st.clefs) { const m = M.find((q) => c.t > q.start && c.t < q.end); if (m) c.t = m.end; }
    const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const partsCfg = this.o.parts || [];
    let x = `<?xml version="1.0" encoding="UTF-8"?>\n<score-partwise version="3.1">\n`;
    if (this.o.title) x += `  <work><work-title>${esc(this.o.title)}</work-title></work>\n`;
    x += `  <identification>${this.o.composer ? `<creator type="composer">${esc(this.o.composer)}</creator>` : ''}</identification>\n  <part-list>\n`;
    this.parts.forEach((p, i) => { x += `    <score-part id="P${i + 1}"><part-name>${esc(partsCfg[i]?.name || p.name || 'Part ' + (i + 1))}</part-name></score-part>\n`; });
    x += '  </part-list>\n';
    this.parts.forEach((p, pi) => {
      x += `  <part id="P${pi + 1}">\n`;
      const staves = p.staves;
      // the events of each staff, voice by voice, cut into the measures (ties where a note crosses a barline)
      const vlist = [];
      staves.forEach((st, si) => {
        let vi = 0;
        for (const evs of splitOverlaps([...st.voices.values()].filter((v) => v.length))) {
          vlist.push({ si, num: si * 4 + (++vi), evs: evs.sort((a, b) => a.t - b.t) });
        }
      });
      // ties: a note tied to the next of its voice
      const keyAt = (st, t) => { let f = 0; for (const k of st.keys) if (k.t <= t) f = k.fifths; return f; };
      const slurN = new Map();
      M.forEach((m, mi) => {
        const implicit = m.end - m.start < m.full;
        x += `    <measure number="${mi + 1}"${implicit ? ' implicit="yes"' : ''}>\n`;
        // left barline: a repeat begins, an ending begins
        const rs = T.find((y) => y.k === 'rs' && y.t === m.start && m.start > 0 || (y.k === 'rs' && y.t === 0 && m.start === 0 && T.some((z) => z.k === 're'))), vo = T.find((y) => y.k === 'volta' && y.t === m.start);
        if ((rs && m.start > 0) || vo) x += `      <barline location="left">${rs && m.start > 0 ? '<bar-style>heavy-light</bar-style><repeat direction="forward"/>' : ''}${vo ? `<ending number="${vo.nums.join(', ')}" type="start">${vo.nums.join('., ')}.</ending>` : ''}</barline>\n`;
        // attributes: at the start, and where something changes
        const prev = M[mi - 1];
        let attr = '';
        if (mi === 0) attr += '<divisions>480</divisions>';
        const k0 = keyAt(staves[0], m.start), kp = prev ? keyAt(staves[0], prev.start) : null;
        if (mi === 0 || k0 !== kp) attr += `<key><fifths>${k0}</fifths></key>`;
        if (mi === 0 || prev.ts.join() !== m.ts.join()) attr += `<time><beats>${m.ts[0]}</beats><beat-type>${m.ts[1]}</beat-type></time>`;
        if (mi === 0 && staves.length > 1) attr += `<staves>${staves.length}</staves>`;
        staves.forEach((st, si) => {
          const c = [...st.clefs].filter((q) => q.t <= m.start).pop(), cp = prev ? [...st.clefs].filter((q) => q.t <= prev.start).pop() : null;
          const cl = c?.v || (partsCfg[pi]?.clefs?.[si]) || (si === 1 ? 'bass' : 'treble');
          if (mi === 0 || (c && c !== cp && c.t === m.start)) attr += clefXml(cl, staves.length > 1 ? si + 1 : null);
        });
        if (attr) x += `      <attributes>${attr}</attributes>\n`;
        // the tempo
        const tp = T.filter((y) => y.k === 'tempo' && y.t >= m.start && y.t < m.end && y.t === m.start).pop();
        if (tp && pi === 0) {
          const unit = Math.abs(tp.unit || 4), dot = tp.unit < 0 || tp.dot;
          const name = { 1: 'whole', 2: 'half', 4: 'quarter', 8: 'eighth', 16: '16th' }[unit] || 'quarter';
          const q = tp.bpm ? Math.round(tp.bpm * (4 / unit) * (dot ? 1.5 : 1)) : null;
          x += `      <direction placement="above"><direction-type>${tp.text ? `<words font-weight="bold">${esc(tp.text)}</words>` : ''}${tp.bpm ? `<metronome><beat-unit>${name}</beat-unit>${dot ? '<beat-unit-dot/>' : ''}<per-minute>${tp.bpm}</per-minute></metronome>` : ''}</direction-type>${q ? `<sound tempo="${q}"/>` : ''}</direction>\n`;
        }
        // the notes, voice by voice
        let pos = m.start, firstVoice = true;
        for (const v of vlist) {
          const inside = v.evs.filter((e) => e.t < m.end && e.t + e.dur > m.start);
          if (!inside.length) continue;
          if (!firstVoice && pos > m.start) x += `      <backup><duration>${pos - m.start}</duration></backup>\n`;
          pos = m.start; firstVoice = false;
          // a clef that changes inside the measure, on this staff
          for (const e of inside) {
            const a = Math.max(e.t, m.start), b = Math.min(e.t + e.dur, m.end);
            if (a > pos) { x += `      <forward><duration>${a - pos}</duration><voice>${v.num}</voice>${staves.length > 1 ? `<staff>${v.si + 1}</staff>` : ''}</forward>\n`; pos = a; }
            if (a < pos) continue;
            const st = staves[v.si];
            const pieces = e.mrest && a === m.start && b === m.end ? [{ dur: b - a, mrest: true }] : fitPieces(b - a, e, a === e.t && b === e.t + e.dur);
            let at = a;
            pieces.forEach((pc, k) => {
              const lastPiece = at + pc.dur === e.t + e.dur;
              x += this.noteXml(e, pc, v, staves.length, { firstPiece: at === e.t, lastPiece, slurN, measureEnd: m.end, events: v.evs });
              at += pc.dur;
            });
            pos = b;
          }
        }
        // right barline
        const re = T.find((y) => y.k === 're' && y.t === m.end), ve = T.find((y) => y.k === 'volta' && y.end === m.end);
        const bar = T.find((y) => y.k === 'bar' && y.t === m.end), endMv = T.find((y) => y.k === 'end' && y.t === m.end);
        let style = bar ? { '|.': 'light-heavy', '||': 'light-light', '.|': 'heavy-light', '|.|': 'light-heavy' }[bar.v] : null;
        if (endMv) style = 'light-heavy';
        if (re || ve || style) x += `      <barline location="right">${re ? '<bar-style>light-heavy</bar-style>' : style ? `<bar-style>${style}</bar-style>` : ''}${ve ? `<ending number="${ve.nums.join(', ')}" type="${ve.last ? 'discontinue' : 'stop'}"/>` : ''}${re ? '<repeat direction="backward"/>' : ''}</barline>\n`;
        x += '    </measure>\n';
      });
      x += '  </part>\n';
    });
    return x + '</score-partwise>\n';
  }
  noteXml(e, pc, v, nStaves, o) {
    const staffTag = nStaves > 1 ? `<staff>${v.si + 1}</staff>` : '';
    let x = '';
    if (o.firstPiece && e.dyn) x += `      <direction placement="below"><direction-type><dynamics><${e.dyn}/></dynamics></direction-type>${staffTag}</direction>\n`;
    if (o.firstPiece && e.wedgeStop) x += `      <direction><direction-type><wedge type="stop" number="${v.num}"/></direction-type>${staffTag}</direction>\n`;
    if (o.firstPiece && e.wedge) x += `      <direction placement="below"><direction-type><wedge type="${e.wedge === 'cresc' ? 'crescendo' : 'diminuendo'}" number="${v.num}"/></direction-type>${staffTag}</direction>\n`;
    const type = { '-2': 'long', '-1': 'breve', 0: 'whole', 1: 'half', 2: 'quarter', 3: 'eighth', 4: '16th', 5: '32nd', 6: '64th', 7: '128th' }[pc.log];
    const list = e.rest || !e.pitches?.length ? [null] : e.pitches;
    const tuplet = e.tup && pc.whole ? e.tup : null;
    list.forEach((p, i) => {
      x += '      <note>';
      if (i > 0) x += '<chord/>';
      if (!p) x += pc.mrest ? '<rest measure="yes"/>' : '<rest/>';
      else x += `<pitch><step>${STEP_NAMES[p.step]}</step>${p.alter ? `<alter>${p.alter}</alter>` : ''}<octave>${p.oct}</octave></pitch>`;
      x += `<duration>${pc.dur}</duration>`;
      // ties: into the next piece of this note, and to the next note (~)
      const tieOn = p && (!o.lastPiece || e.tie || p.tie), tieOff = p && (!o.firstPiece || e._tiedIn?.has(p.step * 100 + p.oct * 10 + p.alter));
      if (tieOff) x += '<tie type="stop"/>';
      if (tieOn) x += '<tie type="start"/>';
      x += `<voice>${v.num}</voice>`;
      if (!pc.mrest && type) x += `<type>${type}</type>` + '<dot/>'.repeat(pc.dots);
      if (tuplet) x += `<time-modification><actual-notes>${tuplet.an}</actual-notes><normal-notes>${tuplet.nn}</normal-notes></time-modification>`;
      x += staffTag;
      let not = '';
      if (tieOff) not += '<tied type="stop"/>';
      if (tieOn) not += '<tied type="start"/>';
      if (i === 0) {
        if (tuplet) {
          const same = o.events.filter((q) => q.tup?.id === tuplet.id);
          if (same[0] === e && o.firstPiece) not += '<tuplet type="start"/>';
          if (same[same.length - 1] === e && o.lastPiece) not += '<tuplet type="stop"/>';
        }
        if (o.firstPiece) for (let k = 0; k < e.slurOn; k++) { const n = (o.slurN.get(v.num) || 0) + 1; o.slurN.set(v.num, n); not += `<slur type="start" number="${n}"/>`; }
        if (o.lastPiece) for (let k = 0; k < e.slurOff; k++) { const n = o.slurN.get(v.num) || 0; if (n > 0) { o.slurN.set(v.num, n - 1); not += `<slur type="stop" number="${n}"/>`; } }
        if (o.firstPiece) {
          const a = e.arts || [];
          const art = a.map((q) => ({ stac: '<staccato/>', stacc: '<staccatissimo/>', ten: '<tenuto/>', acc: '<accent/>', marc: '<strong-accent/>', port: '<detached-legato/>', breath: '<breath-mark/>' }[q])).filter(Boolean).join('');
          const orn = a.map((q) => ({ trill: '<trill-mark/>', turn: '<turn/>', prall: '<inverted-mordent/>', mord: '<mordent/>' }[q])).filter(Boolean).join('');
          const tech = a.map((q) => ({ up: '<up-bow/>', down: '<down-bow/>', open: '<open-string/>', stop: '<stopped/>' }[q])).filter(Boolean).join('');
          if (art) not += `<articulations>${art}</articulations>`;
          if (orn) not += `<ornaments>${orn}</ornaments>`;
          if (tech) not += `<technical>${tech}</technical>`;
          if (a.includes('ferm')) not += '<fermata/>';
          if (a.includes('arp')) not += '<arpeggiate/>';
        }
      }
      if (not) x += `<notations>${not}</notations>`;
      x += '</note>\n';
    });
    return x;
  }
}

/** The voices of a staff, one list each: two events of a voice that overlap become a chord (same start and length), or
 *  the later one goes to a voice of its own. The ties into a note are marked on it (_tiedIn). */
function splitOverlaps(lists) {
  const out = [];
  for (const l of lists) {
    const sorted = [...l].sort((a, b) => a.t - b.t);
    const lanes = [[]];
    for (const e of sorted) {
      let placed = false;
      for (const lane of lanes) {
        const last = lane[lane.length - 1];
        if (!last || last.t + last.dur <= e.t) { lane.push(e); placed = true; break; }
        if (last.t === e.t && last.dur === e.dur && !last.rest && !e.rest) { last.pitches = [...last.pitches, ...e.pitches.filter((p) => !last.pitches.some((q) => q.step === p.step && q.oct === p.oct))]; placed = true; break; }
        if (e.rest) { placed = true; break; } // a rest under a note of the same voice: nothing to add
      }
      if (!placed) lanes.push([e]);
    }
    for (const lane of lanes) {
      // ties: a tied note goes on in the next event of the lane with the same pitch
      for (let i = 0; i < lane.length - 1; i++) {
        const a = lane[i], b = lane[i + 1];
        if (a.rest || b.rest || !a.pitches || !b.pitches) continue;
        for (const p of a.pitches) if (a.tie || p.tie) { const k = p.step * 100 + p.oct * 10 + p.alter; if (b.pitches.some((q) => q.step * 100 + q.oct * 10 + q.alter === k)) (b._tiedIn = b._tiedIn || new Set()).add(k); }
      }
      // a tie with nothing to go into: dropped
      for (let i = 0; i < lane.length; i++) {
        const a = lane[i], b = lane[i + 1];
        if (a.tie && (!b || b.rest || !b._tiedIn)) a.tie = false;
        if (a.pitches) for (const p of a.pitches) if (p.tie && !(b?._tiedIn?.has(p.step * 100 + p.oct * 10 + p.alter))) p.tie = false;
      }
      out.push(lane);
    }
  }
  return out;
}

/** The written pieces of a length: a single note when it can be one (its own value, when it is whole), else tied notes. */
function fitPieces(len, e, whole) {
  if (whole && !e.mrest) {
    const own = Math.round(ticksOf({ log: e.log, dots: e.dots, mul: [1, 1] }));
    if (own === len || e.tup) return [{ dur: len, log: e.log, dots: e.dots, whole: true }];
  }
  const out = [];
  let left = len;
  const vals = [];
  for (let log = 0; log <= 7; log++) for (let dots = 2; dots >= 0; dots--) { const t = ticksOf({ log, dots, mul: [1, 1] }); if (Number.isInteger(t)) vals.push({ t, log, dots }); }
  vals.sort((a, b) => b.t - a.t);
  while (left > 0) {
    const v = vals.find((q) => q.t <= left);
    if (!v) { out.push({ dur: left, log: 7, dots: 0 }); break; }
    out.push({ dur: v.t, log: v.log, dots: v.dots, whole: whole && e.tup });
    left -= v.t;
  }
  return out;
}

function clefXml(v, number) {
  const n = number ? ` number="${number}"` : '';
  const c = String(v || 'treble').replace(/^"|"$/g, '');
  const m = { treble: ['G', 2], violin: ['G', 2], G: ['G', 2], bass: ['F', 4], F: ['F', 4], alto: ['C', 3], C: ['C', 3], tenor: ['C', 4], soprano: ['C', 1], mezzosoprano: ['C', 2], baritone: ['C', 5], french: ['G', 1] };
  const base = c.replace(/_8|\^8|_15|\^15/, '');
  const [sign, line] = m[base] || ['G', 2];
  const oc = /_8$/.test(c) ? -1 : /\^8$/.test(c) ? 1 : 0;
  return `<clef${n}><sign>${sign}</sign><line>${line}</line>${oc ? `<clef-octave-change>${oc}</clef-octave-change>` : ''}</clef>`;
}

/** The pitch of a note written in absolute octaves: c is the C below the middle C (octave 3). */
function absPitch(p) { return { step: p.step, alter: p.alter, oct: 3 + p.oct }; }
/** The pitch of a note in \relative: the octave that puts it nearest the one before (a fourth at most), then its marks. */
function relPitch(p, ref) {
  const r = ref.oct * 7 + ref.step;
  let best = null;
  for (let o = ref.oct - 1; o <= ref.oct + 1; o++) { const a = o * 7 + p.step; if (best === null || Math.abs(a - r) < Math.abs(best - r)) best = a; }
  const abs = best + p.oct * 7;
  return { step: p.step, alter: p.alter, oct: Math.floor(abs / 7) };
}
function fifthsOf(p, mode) {
  if (!p) return 0;
  const LINE = [0, 2, 4, -1, 1, 3, 5]; // fifths of C D E F G A B as major keys
  let f = LINE[p.step] + 7 * p.alter;
  const shift = { major: 0, ionian: 0, minor: -3, aeolian: -3, dorian: -2, phrygian: -4, lydian: 1, mixolydian: -1, locrian: -5 }[mode] ?? 0;
  f += shift;
  while (f > 7) f -= 12; while (f < -7) f += 12;
  return f;
}
function mergePosts(last, node) {
  if (node.tie) last.tie = true;
  if (node.slurOn) last.slurOn += node.slurOn;
  if (node.slurOff) last.slurOff += node.slurOff;
  if (node.dyn) last.dyn = node.dyn;
  if (node.wedge) last.wedge = node.wedge;
  if (node.wedgeStop) last.wedgeStop = true;
  if (node.arts?.length) last.arts = [...new Set([...(last.arts || []), ...node.arts])];
}

// ------------------------------------------------------------------ by itself: node tools/lilypond.mjs file.ly > out.musicxml
if (import.meta.url === `file://${process.argv[1]}`) {
  const { xml, report } = lilypondToMusicXML(process.argv[2], {});
  process.stdout.write(xml);
  console.error(JSON.stringify(report, null, 1));
}
