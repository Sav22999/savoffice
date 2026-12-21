/**
 * Listening to a score: the notes in time (repeats, first and second endings, D.C. and D.S. al Fine / al Coda, tempo
 * changes, dynamics, ties, staccato, ottava lines, transposing instruments) played by a small synthesizer made with Web
 * Audio: piano, organ, strings, voices, flutes, reeds, brass, plucked strings, mallets, bells and a drum set.
 * schedule(score) is also what midi.js writes into a MIDI file.
 */
import { DRUMS, INSTRUMENT, chordNotes, drumAt, midiOf, ticksOf, walk } from './model.js';

const DYN = { ppp: .22, pp: .3, p: .42, mp: .54, mf: .66, f: .78, ff: .9, fff: 1, fp: .78, sf: .95, sfz: .98, fz: .95, rf: .9, rfz: .95 };
const ACCENTS = new Set(['sf', 'sfz', 'fz', 'rf', 'rfz', 'fp']);

/** The order in which the measures are played: repeats, endings, jumps. */
export function playOrder(measures) {
  const n = measures.length, out = [], jumped = new Set();
  const segno = measures.findIndex((m) => m.nav === 'segno'), coda = measures.findIndex((m) => m.nav === 'coda');
  const has = (v, pass) => { const nums = String(v).match(/\d+/g); return !nums || nums.map(Number).includes(pass); };
  // after a D.C. or D.S. the repeats are not taken again: of first and second endings only the last one is played
  const lastEnding = (k) => { let e = k; while (e + 1 < n && measures[e + 1].volta) e++; return measures[k].volta === measures[e].volta; };
  let i = 0, pass = 1, rs = 0, lastRe = -1, after = false, fine = false, toCoda = false;
  while (i < n && out.length < 5000) {
    const m = measures[i];
    if (m.rs && pass === 1) rs = i;
    if (m.volta && (after ? !lastEnding(i) : !has(m.volta, pass))) { i++; continue; }
    // out of the endings: a later end of repeat without a start goes back here, not to the start of the repeat before
    if (!m.volta && i > lastRe && pass > 1 && !m.re) { pass = 1; if (!after) rs = i; }
    out.push(i);
    if (fine && m.nav === 'fine') break;
    if (toCoda && m.nav === 'tocoda' && coda > i) { i = coda; toCoda = false; continue; }
    if (m.re && !after) { if (pass < m.re) { pass++; lastRe = i; i = rs; continue; } pass = 1; rs = i + 1; }
    if (['dc', 'dcfine', 'ds', 'dsfine', 'dscoda'].includes(m.nav) && !jumped.has(i)) {
      jumped.add(i); after = true; fine = /fine/.test(m.nav); toCoda = m.nav === 'dscoda';
      i = m.nav.startsWith('dc') ? 0 : Math.max(0, segno); pass = 1; continue;
    }
    i++;
  }
  return out;
}

/**
 * Every note to play: {t, dur (seconds), midi, vel, part, ch, id, sk}; marks: {t, id, mi} for the cursor (one per event
 * start); beats for the metronome; bars: {mi, t, end} each measure as it is played (repeats and jumps counted); total
 * length. opt: {from: index of measure, chords: play the chord symbols}
 */
export function schedule(score, opt = {}) {
  const { settings } = score, measures = score.items.filter((x) => x.t === 'm'), info = walk(score.items, settings);
  const parts = settings.parts, partOf = {}, staffNo = {};
  let staves = 0;
  for (const p of parts) p.staves.forEach((_, i) => { partOf[p.id + '.' + i] = p; staffNo[p.id + '.' + i] = staves++; });
  // ottava lines: the events between their two ends sound an octave away
  const shift = new Map(), lines = score.items.filter((x) => x.t === 'sp' && (x.k === '8va' || x.k === '8vb'));
  if (lines.length) {
    const seq = {};
    info.forEach((w) => { for (const [sk, vs] of Object.entries(w.m.s || {})) vs.forEach((v) => v.forEach((e) => (seq[sk] = seq[sk] || []).push(e.id))); });
    for (const l of lines) for (const list of Object.values(seq)) { const a = list.indexOf(l.a), b = list.indexOf(l.b); if (a >= 0 && b >= a) for (let k = a; k <= b; k++) shift.set(list[k], l.k === '8va' ? 12 : -12); }
  }
  const order = playOrder(measures);
  const notes = [], marks = [], beats = [], bars = [];
  let t = 0, qbpm = 100;
  const dyn = {}, ties = new Map();
  const tempoOf = (tp) => tp.bpm * (4 / tp.bu) * (tp.dot ? 1.5 : 1);
  // the tempo in force at the first measure played
  for (let k = 0; k <= (order[0] ?? 0); k++) if (measures[k]?.tempo) qbpm = tempoOf(measures[k].tempo);
  const startAt = opt.from ? Math.max(0, order.indexOf(opt.from)) : 0;
  for (let k = 0; k < order.length; k++) {
    const mi = order[k], w = info[mi], m = w.m;
    if (m.tempo) qbpm = tempoOf(m.tempo);
    const spt = 60 / (qbpm * (opt.scale || 1) * 480);
    if (k < startAt) { for (const [sk, vs] of Object.entries(m.s || {})) vs.forEach((v) => v.forEach((e) => { if (e.dyn && !ACCENTS.has(e.dyn)) dyn[sk] = DYN[e.dyn]; })); continue; }
    const beat = w.ts[1] === 8 && w.ts[0] % 3 === 0 && w.ts[0] > 3 ? 720 : 1920 / w.ts[1];
    for (let b = 0; b < w.len; b += beat) beats.push({ t: t + b * spt, strong: b === 0 });
    for (const [sk, vs] of Object.entries(m.s || {})) {
      const p = partOf[sk];
      if (!p) continue;
      const ins = INSTRUMENT[p.ins] || INSTRUMENT.piano, drums = p.ins === 'drums';
      vs.forEach((voice, v) => {
        let at = 0;
        voice.forEach((e) => {
          const len = e.d ? ticksOf(e) : w.len, et = t + at * spt;
          // rest and o (staff from the top, then voice): which of the events starting together the cursor shows
          if (v === 0 || !e.hid) marks.push({ t: et, id: e.id, mi, sk, rest: !!e.r, o: staffNo[sk] * 8 + v });
          if (e.dyn) { if (ACCENTS.has(e.dyn)) { /* that note only */ } else dyn[sk] = DYN[e.dyn]; }
          if (!e.r) {
            let vel = ACCENTS.has(e.dyn) ? DYN[e.dyn] : dyn[sk] ?? DYN.mf;
            const art = e.art || [];
            if (art.includes('acc')) vel = Math.min(1, vel * 1.25);
            if (art.includes('marc')) vel = Math.min(1, vel * 1.35);
            let gate = .92;
            if (art.includes('stac')) gate = .45; if (art.includes('stacc')) gate = .28; if (art.includes('port')) gate = .7; if (art.includes('ten')) gate = 1;
            const fermata = art.includes('ferm') ? 1.8 : 1;
            e.n.forEach((n) => {
              const key = sk + ':' + v + ':' + n.s;
              const midi = drums ? (drumAt(n.s)?.[1] ?? 38) : midiOf(n) + p.tr + (shift.get(e.id) || 0);
              // a tie joins only the note that starts where the tied one ends; a tie left open (another pitch, a rest
              // between) is let go, so a later note of the same pitch is not swallowed by it
              let prev = ties.get(key);
              if (prev && Math.abs(prev.end - et) > 1e-6) { prev.dur *= .92; ties.delete(key); prev = null; }
              if (prev && !drums) { prev.dur += len * spt * fermata; prev.end = et + len * spt; if (!n.ti) { prev.dur *= gate; ties.delete(key); } return; }
              const x = { t: et + (art.includes('arp') ? e.n.indexOf(n) * .035 : 0), dur: len * spt * fermata, midi, vel, part: p.id, ins: p.ins, sound: ins[8], ch: drums ? 9 : parts.indexOf(p) % 15 + (parts.indexOf(p) % 15 >= 9 ? 1 : 0), program: ins[6], id: e.id, sk };
              notes.push(x);
              if (n.ti && !drums) { ties.set(key, x); x.end = et + len * spt; } else x.dur *= drums ? 1 : gate;
            });
          }
          if (e.ch && opt.chords && v === 0 && sk === Object.keys(m.s)[0]) for (const md of chordNotes(e.ch)) notes.push({ t: et, dur: Math.max(.3, len * spt * .9), midi: md, vel: .45, part: '_chords', ins: 'piano', sound: 'piano', ch: 15, program: 0, id: e.id, sk });
          at += len;
        });
      });
    }
    bars.push({ mi, t, end: t + w.len * spt });
    t += w.len * spt;
  }
  for (const x of ties.values()) x.dur *= .92;
  for (const x of notes) delete x.end;
  // at the same time a note before a rest (a rest of a whole measure stands in its middle), the top staff first
  marks.sort((a, b) => Math.abs(a.t - b.t) > 1e-6 ? a.t - b.t : a.rest - b.rest || a.o - b.o);
  return { notes: notes.sort((a, b) => a.t - b.t), marks, beats, bars, total: t };
}

// ------------------------------------------------------------------ the synthesizer

const freq = (m) => 440 * 2 ** ((m - 69) / 12);
let ac = null, master = null, noiseBuf = null;
function audio() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    ac = new AC();
    const comp = ac.createDynamicsCompressor();
    // a limiter more than a compressor: many parts and chords together never go over the top, where the sound breaks
    comp.threshold.value = -12; comp.knee.value = 6; comp.ratio.value = 12; comp.attack.value = .002; comp.release.value = .2;
    master = ac.createGain();
    master.gain.value = .55;
    master.connect(comp).connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}
const env = (g, t, a, peak, dec, sus, end, rel) => {
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + a);
  if (dec) g.gain.setTargetAtTime(peak * sus, t + a, dec);
  g.gain.setTargetAtTime(0, end, rel);
};

/** One note of a sound, from t for dur seconds, into out. Returns the nodes to stop. */
function voice(sound, midi, vel, t, dur, out) {
  const c = ac, f = freq(midi), g = c.createGain(), nodes = [];
  g.connect(out);
  const end = t + Math.max(.05, dur);
  const osc = (type, fr, gain = 1, det = 0) => { const o = c.createOscillator(); o.type = type; o.frequency.value = fr; o.detune.value = det; const og = c.createGain(); og.gain.value = gain; o.connect(og); nodes.push(o); return [o, og]; };
  const lp = (fr, q = .7) => { const x = c.createBiquadFilter(); x.type = 'lowpass'; x.frequency.value = fr; x.Q.value = q; return x; };
  // the vibrato: one slow oscillator a note, for all its oscillators (one each made a quartet hundreds of them at once)
  const vib = (os, depth, rate = 5.2, delay = .25) => { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = rate; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(depth, t + delay + .2); l.connect(lg); for (const o of [].concat(os)) lg.connect(o.detune); l.start(t); nodes.push(l); };
  const v = Math.max(.05, vel);
  // a note stops when its release has died away (five times its time: under 1%), not later: in a fast passage with many
  // parts the notes that still rang silently were hundreds, too many for the browser, which crackled
  let stopAt = end + .6;
  const rel = (r) => { stopAt = end + r * 5 + .02; };
  switch (sound) {
    case 'piano': case 'epiano': {
      const decay = Math.max(.35, 2.6 - (midi - 40) * .03), filt = lp(Math.min(9000, f * (sound === 'epiano' ? 4 : 7) * (.6 + v)));
      const [o1, g1] = osc('triangle', f, .7), [o2, g2] = osc(sound === 'epiano' ? 'sine' : 'sine', f * 2, sound === 'epiano' ? .35 : .22, 3), [o3, g3] = osc('sine', f, .5, -4);
      g1.connect(filt); g2.connect(filt); g3.connect(filt); filt.connect(g);
      filt.frequency.setTargetAtTime(f * 2, t + .02, decay * .5);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * .55, t + .006); g.gain.setTargetAtTime(v * .05, t + .006, decay);
      g.gain.setTargetAtTime(0, end, .12);
      [o1, o2, o3].forEach((o) => o.start(t));
      stopAt = end + .8;
      break;
    }
    case 'organ': {
      for (const [m2, a] of [[1, .5], [2, .3], [3, .15], [4, .12], [.5, .2]]) { const [o, og] = osc('sine', f * m2, a); og.connect(g); o.start(t); }
      env(g, t, .02, v * .32, 0, 1, end, .05); rel(.05); break;
    }
    case 'strings': case 'synth': {
      const filt = lp(sound === 'synth' ? 3500 : Math.min(5000, f * 5));
      const [o1, g1] = osc(sound === 'synth' ? 'square' : 'sawtooth', f, .4, -6), [o2, g2] = osc('sawtooth', f, .4, 6);
      g1.connect(filt); g2.connect(filt); filt.connect(g);
      if (sound === 'strings') vib([o1, o2], 12);
      env(g, t, sound === 'synth' ? .01 : .09, v * .3, .3, .85, end, .18); rel(.18);
      o1.start(t); o2.start(t); break;
    }
    case 'voice': {
      const [o, og] = osc('sawtooth', f, 1);
      const mix = c.createGain(); mix.gain.value = .6;
      for (const [fr, q, a] of [[700, 6, 1], [1150, 8, .6], [2600, 10, .25]]) { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = fr; b.Q.value = q; const bg = c.createGain(); bg.gain.value = a; og.connect(b).connect(bg).connect(mix); }
      mix.connect(g); vib(o, 18, 5.4, .3);
      env(g, t, .08, v * .9, .2, .8, end, .15); rel(.15); o.start(t); break;
    }
    case 'flute': {
      const [o, og] = osc('sine', f, .8), [o2, og2] = osc('triangle', f, .15);
      og.connect(g); og2.connect(g); vib([o, o2], 10);
      const n = c.createBufferSource(); n.buffer = noiseBuf; n.loop = true; const nb = c.createBiquadFilter(); nb.type = 'bandpass'; nb.frequency.value = f * 2; nb.Q.value = 2; const ng = c.createGain(); ng.gain.value = .04; n.connect(nb).connect(ng).connect(g); n.start(t); nodes.push(n);
      env(g, t, .06, v * .45, .2, .85, end, .08); rel(.08); o.start(t); o2.start(t); break;
    }
    case 'reed': {
      const filt = lp(Math.min(4000, f * 6), 1.2);
      const [o, og] = osc('square', f, .35), [o2, og2] = osc('sawtooth', f, .15, 4);
      og.connect(filt); og2.connect(filt); filt.connect(g); vib(o, 8, 5, .4);
      env(g, t, .04, v * .4, .2, .85, end, .07); rel(.07); o.start(t); o2.start(t); break;
    }
    case 'brass': {
      const filt = lp(400, 1.5);
      const [o, og] = osc('sawtooth', f, .5), [o2, og2] = osc('sawtooth', f, .3, 7);
      og.connect(filt); og2.connect(filt); filt.connect(g);
      filt.frequency.setValueAtTime(400, t); filt.frequency.linearRampToValueAtTime(Math.min(6000, f * (4 + v * 6)), t + .06); filt.frequency.setTargetAtTime(Math.min(4000, f * 4), t + .06, .3);
      env(g, t, .04, v * .42, .2, .8, end, .08); rel(.08); o.start(t); o2.start(t); break;
    }
    case 'pluck': {
      const filt = lp(Math.min(8000, f * 8));
      const [o, og] = osc('sawtooth', f, .45), [o2, og2] = osc('triangle', f, .4, -3);
      og.connect(filt); og2.connect(filt); filt.connect(g);
      filt.frequency.setTargetAtTime(f * 1.5, t + .01, .25);
      const decay = Math.max(.3, 1.6 - (midi - 40) * .02);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * .5, t + .004); g.gain.setTargetAtTime(0, t + .004, decay * .5);
      g.gain.setTargetAtTime(0, end, .08);
      o.start(t); o2.start(t); stopAt = end + .6; break;
    }
    case 'mallet': case 'bell': {
      const ratios = sound === 'bell' ? [[1, .6], [2.76, .25], [5.4, .1]] : [[1, .7], [4, .15], [10, .04]];
      for (const [r, a] of ratios) { const [o, og] = osc('sine', f * r, a); og.connect(g); o.start(t); }
      const dec = sound === 'bell' ? 1.4 : .35;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * .5, t + .003); g.gain.setTargetAtTime(0, t + .003, dec);
      stopAt = t + dec * 6; break;
    }
    default: { const [o, og] = osc('triangle', f, .5); og.connect(g); env(g, t, .01, v * .4, .2, .7, end, .1); rel(.1); o.start(t); }
  }
  for (const n of nodes) { n.stop(stopAt); n._end = stopAt; }
  // the gain of the note leaves the mix when it is over (else every note of the piece stayed connected to it)
  nodes[0]?.addEventListener('ended', () => { try { g.disconnect(); } catch { /* gone */ } });
  return nodes;
}

/** A piece of the drum set (GM key). */
function drum(midi, vel, t, out) {
  const c = ac, g = c.createGain(), v = Math.max(.1, vel);
  g.connect(out);
  const noise = (type, fr, q, dec, a = 1) => { const n = c.createBufferSource(); n.buffer = noiseBuf; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = fr; b.Q.value = q; const ng = c.createGain(); ng.gain.setValueAtTime(v * a, t); ng.gain.exponentialRampToValueAtTime(.001, t + dec); n.connect(b).connect(ng).connect(g); n.start(t); n.stop(t + dec + .05); };
  const tone = (f0, f1, dec, a = 1, type = 'sine') => { const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dec * .6); const og = c.createGain(); og.gain.setValueAtTime(v * a, t); og.gain.exponentialRampToValueAtTime(.001, t + dec); o.connect(og).connect(g); o.start(t); o.stop(t + dec + .05); };
  if (midi === 35 || midi === 36) tone(150, 45, .4, 1.4);
  else if (midi === 38 || midi === 40) { noise('bandpass', 1800, .8, .18, .9); tone(220, 160, .1, .5); }
  else if (midi === 37) { tone(1700, 1500, .04, .6, 'square'); }
  else if (midi === 39) { for (const d of [0, .012, .024]) { const n = c.createBufferSource(); n.buffer = noiseBuf; const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = 1200; const ng = c.createGain(); ng.gain.setValueAtTime(v * .8, t + d); ng.gain.exponentialRampToValueAtTime(.001, t + d + .09); n.connect(b).connect(ng).connect(g); n.start(t + d); n.stop(t + d + .12); } }
  else if (midi === 42 || midi === 44) noise('highpass', 7500, .7, .06, .55);
  else if (midi === 46) noise('highpass', 7000, .7, .35, .5);
  else if (midi === 49 || midi === 52 || midi === 57) noise('highpass', 5000, .5, 1.3, .5);
  else if (midi === 51 || midi === 59) { noise('highpass', 8000, 1.5, .5, .3); tone(3400, 3300, .4, .08); }
  else if (midi === 56) { tone(540, 540, .25, .3, 'square'); tone(800, 800, .25, .2, 'square'); }
  else if ([41, 43, 45, 47, 48, 50].includes(midi)) { const f0 = { 41: 90, 43: 110, 45: 140, 47: 160, 48: 190, 50: 220 }[midi]; tone(f0 * 1.5, f0, .35, 1); }
  else noise('bandpass', 2500, 1, .1, .6);
}

/**
 * The player: play(score, {from, to, startId, fromTime, loop, scale, metronome, chords, mutes, volumes}), stop(), onPos(mark)
 * called as the music goes on, onEnd() at the end. What it plays is a stretch of the score's time [t0, t1): from the start
 * of measure `from` (or the note `startId`) to the end of measure `to` (the first time they are played, repeats and jumps
 * counted), else from the beginning to the end; fromTime (a pause) starts inside it. With loop the stretch plays again and
 * again until stop(). preview(midi, ins) plays one note (entering notes).
 */
export function createPlayer() {
  let timer = 0, raf = 0, sched = null, playing = false, nodes = [], out = null, onPos = null, onEnd = null, opts = {};
  // the stretch: t0…t1 in the score's time, start where the first lap begins (t0, or the place of a pause), base the audio
  // clock at start; the first lap is start…t1, the next ones t0…t1
  let t0 = 0, t1 = 0, start = 0, base = 0, loop = false, cut = Infinity, crowd = 1;
  // what is still to give to the audio clock (the lap and the next note, the next beat) and the cursor (its lap, next mark)
  const N = { lap: 0, i: 0 }, B = { lap: 0, i: 0 };
  let mLap = 0, mk = 0;
  const first = (list, t) => { const i = list.findIndex((x) => x.t >= t - .01); return i < 0 ? list.length : i; };
  /** The audio clock at which a lap begins, minus the score's time of its beginning: + x.t gives the clock of x. */
  const lapAt = (k) => base + (k ? t1 - start + (k - 1) * (t1 - t0) - t0 : -start);
  /** Where the music is: [lap, time of the score]. */
  const where = () => {
    const v = ac.currentTime - base;
    if (!loop || v < t1 - start) return [0, start + v];
    const w = v - (t1 - start), k = Math.floor(w / (t1 - t0));
    return [k + 1, t0 + w - k * (t1 - t0)];
  };
  const stopAll = () => { for (const n of nodes) { try { n.stop(); } catch { /* already stopped */ } } nodes = []; if (out) { try { out.disconnect(); } catch { /* gone */ } } out = null; };
  /** One note into the synthesizer at the time of the audio clock it falls on (late: what is left of it, from now). */
  function sound(x, at, dur) {
    const vol = (opts.volumes?.[x.part] ?? .8) * crowd;
    if (x.sound === 'drums') drum(x.midi, x.vel * vol * 1.2, at, out);
    else nodes.push(...voice(x.sound, x.midi, x.vel * vol * 1.15, at, dur, out));
  }
  /** The events of a list (notes, beats) whose time comes before `ahead`, lap after lap, each given once to play(x, at). */
  function feed(list, st, ahead, play) {
    for (;;) {
      const x = list[st.i];
      if (!x || x.t >= t1 - 1e-6) {
        // the end of the stretch: the next lap, once its beginning is near enough
        if (!loop || lapAt(st.lap + 1) + t0 >= ahead) return;
        st.lap++; st.i = first(list, t0); continue;
      }
      const at = lapAt(st.lap) + x.t;
      if (at >= ahead) return;
      st.i++;
      play(x, at);
    }
  }
  // The notes are given to the audio clock ahead of time, in the timer: when the timer comes late (a busy page, a tab in
  // the background, where timers run once a second at most) the notes whose time has gone are not all started at
  // once on the same instant: a short note that is over is left out, a long one plays what is left of it.
  function tick() {
    if (!playing) return;
    const cur = ac.currentTime, ahead = cur + (document.hidden ? 2.5 : .6);
    feed(sched.notes, N, ahead, (x, at) => {
      if (opts.mutes?.has(x.part)) return;
      const dur = Math.min(x.dur, cut - x.t); // a stretch ends where it ends: no note rings into the next lap
      if (at >= cur - .03) sound(x, Math.max(cur, at), dur);
      else if (x.sound !== 'drums' && at + dur > cur + .15) sound(x, cur, at + dur - cur);
    });
    if (opts.metronome) feed(sched.beats, B, ahead, (b, at) => {
      if (at < cur - .03) return;
      const o = ac.createOscillator(), g = ac.createGain();
      at = Math.max(cur, at);
      o.frequency.value = b.strong ? 1600 : 1100; g.gain.setValueAtTime(.25, at); g.gain.exponentialRampToValueAtTime(.001, at + .05);
      o.connect(g).connect(out); o.start(at); o.stop(at + .06);
    });
    // the nodes that have played are let go (they stop by themselves): those still to come stay, for stop()
    if (nodes.length > 600) nodes = nodes.filter((n) => (n._end ?? Infinity) > ac.currentTime);
  }
  function frame() {
    if (!playing) return;
    const [k, now] = where();
    // a new lap: the cursor goes back to the beginning of the stretch, the only time it goes back but at a repeat
    if (k !== mLap) { mLap = k; mk = first(sched.marks, t0); }
    // of the events that start together the cursor goes on the first one (sorted in schedule: a note, the top staff), not
    // on the last, often the rest of a whole measure in its middle, which made it start there and then go back
    let last = null;
    while (mk < sched.marks.length && sched.marks[mk].t <= now + .02 && sched.marks[mk].t < t1 - 1e-6) {
      const x = sched.marks[mk++];
      if (!last || x.t - last.t > 1e-6) last = x;
    }
    if (last) onPos?.(last, now);
    if (!loop && now > t1 + .3) { stop(); onEnd?.(); return; }
    raf = requestAnimationFrame(frame);
  }
  function stop() {
    playing = false;
    clearInterval(timer); cancelAnimationFrame(raf);
    stopAll();
  }
  return {
    get playing() { return playing; },
    set onPos(f) { onPos = f; }, set onEnd(f) { onEnd = f; },
    play(score, o = {}) {
      stop();
      audio();
      opts = o;
      sched = schedule(score, { scale: o.scale, chords: o.chords });
      // many parts together are quieter each (a quartet by 3 dB, an orchestra more): their sum stays under the limiter
      crowd = 1 / Math.sqrt(Math.max(1, new Set(sched.notes.map((x) => x.part)).size / 2));
      // the stretch: the first time measure `from` (or the note) is played, to the end of the first `to` after it
      t0 = 0; t1 = sched.total;
      if (o.from != null) { const b = sched.bars.find((x) => x.mi === o.from); if (b) t0 = b.t; }
      if (o.startId) { const m = sched.marks.find((x) => x.id === o.startId && x.t >= t0 - 1e-6) || sched.marks.find((x) => x.id === o.startId); if (m) t0 = m.t; }
      if (o.to != null) { const b = sched.bars.find((x) => x.mi === o.to && x.end > t0 + 1e-6); if (b) t1 = b.end; }
      if (t1 - t0 < .05) t1 = sched.total;
      loop = !!o.loop && t1 - t0 > .2;
      // the notes are cut at the end of a stretch that is not the whole score (and of every lap)
      cut = loop || t1 < sched.total - 1e-6 ? t1 : Infinity;
      start = o.fromTime != null ? Math.max(t0, Math.min(o.fromTime, t1)) : t0;
      N.lap = B.lap = mLap = 0;
      N.i = first(sched.notes, start); B.i = first(sched.beats, start); mk = first(sched.marks, start);
      out = ac.createGain(); out.connect(master);
      base = ac.currentTime + .08;
      playing = true;
      // played again from a pause in the middle of a long note: the rest of it sounds, as it was
      for (let k = 0; k < N.i; k++) { const x = sched.notes[k], end = Math.min(x.t + x.dur, cut); if (x.sound !== 'drums' && !opts.mutes?.has(x.part) && x.t >= t0 - .01 && end > start + .15) sound(x, base, end - start); }
      tick();
      timer = setInterval(tick, 40);
      raf = requestAnimationFrame(frame);
      return { ...sched, t0, t1 };
    },
    stop,
    /** The time (seconds of the score) the player is at. */
    get time() { return playing ? where()[1] : 0; },
    /** The stretch played: [t0, t1], and whether it loops. */
    get range() { return { t0, t1, loop }; },
    preview(midi, ins = 'piano', vel = .7) {
      audio();
      const o = ac.createGain(); o.connect(master);
      const sound = INSTRUMENT[ins]?.[8] || 'piano';
      if (sound === 'drums') drum(midi, vel, ac.currentTime + .01, o);
      else voice(sound, midi, vel, ac.currentTime + .01, .5, o);
      setTimeout(() => { try { o.disconnect(); } catch { /* gone */ } }, 3000);
    },
  };
}
export { DRUMS };
