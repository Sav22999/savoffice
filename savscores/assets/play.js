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
  let i = 0, pass = 1, rs = 0, lastRe = -1, after = false, fine = false, toCoda = false;
  while (i < n && out.length < 5000) {
    const m = measures[i];
    if (m.rs && pass === 1) rs = i;
    if (m.volta && !has(m.volta, pass)) { i++; continue; }
    if (!m.volta && i > lastRe && pass > 1 && !m.re) pass = 1;
    out.push(i);
    if (fine && m.nav === 'fine') break;
    if (toCoda && m.nav === 'tocoda' && coda > i) { i = coda; toCoda = false; continue; }
    if (m.re && !after) { if (pass < m.re) { pass++; lastRe = i; i = rs; continue; } pass = 1; }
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
 * start); beats for the metronome; total length. opt: {from: index of measure, chords: play the chord symbols}
 */
export function schedule(score, opt = {}) {
  const { settings } = score, measures = score.items.filter((x) => x.t === 'm'), info = walk(score.items, settings);
  const parts = settings.parts, partOf = {};
  for (const p of parts) p.staves.forEach((_, i) => { partOf[p.id + '.' + i] = p; });
  // ottava lines: the events between their two ends sound an octave away
  const shift = new Map(), lines = score.items.filter((x) => x.t === 'sp' && (x.k === '8va' || x.k === '8vb'));
  if (lines.length) {
    const seq = {};
    info.forEach((w) => { for (const [sk, vs] of Object.entries(w.m.s || {})) vs.forEach((v) => v.forEach((e) => (seq[sk] = seq[sk] || []).push(e.id))); });
    for (const l of lines) for (const list of Object.values(seq)) { const a = list.indexOf(l.a), b = list.indexOf(l.b); if (a >= 0 && b >= a) for (let k = a; k <= b; k++) shift.set(list[k], l.k === '8va' ? 12 : -12); }
  }
  const order = playOrder(measures);
  const notes = [], marks = [], beats = [];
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
          if (v === 0 || !e.hid) marks.push({ t: et, id: e.id, mi, sk });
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
              const prev = ties.get(key);
              if (prev && !drums) { prev.dur += len * spt * fermata; if (!n.ti) { prev.dur *= gate; ties.delete(key); } return; }
              const x = { t: et + (art.includes('arp') ? e.n.indexOf(n) * .035 : 0), dur: len * spt * fermata, midi, vel, part: p.id, ins: p.ins, sound: ins[8], ch: drums ? 9 : parts.indexOf(p) % 15 + (parts.indexOf(p) % 15 >= 9 ? 1 : 0), program: ins[6], id: e.id, sk };
              notes.push(x);
              if (n.ti && !drums) ties.set(key, x); else x.dur *= drums ? 1 : gate;
            });
          }
          if (e.ch && opt.chords && v === 0 && sk === Object.keys(m.s)[0]) for (const md of chordNotes(e.ch)) notes.push({ t: et, dur: Math.max(.3, len * spt * .9), midi: md, vel: .45, part: '_chords', ins: 'piano', sound: 'piano', ch: 15, program: 0, id: e.id, sk });
          at += len;
        });
      });
    }
    t += w.len * spt;
  }
  for (const x of ties.values()) x.dur *= .92;
  marks.sort((a, b) => a.t - b.t);
  return { notes: notes.sort((a, b) => a.t - b.t), marks, beats, total: t };
}

// ------------------------------------------------------------------ the synthesizer

const freq = (m) => 440 * 2 ** ((m - 69) / 12);
let ac = null, master = null, noiseBuf = null;
function audio() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    ac = new AC();
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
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
  const vib = (o, depth, rate = 5.2, delay = .25) => { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = rate; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(depth, t + delay + .2); l.connect(lg).connect(o.detune); l.start(t); l.stop(end + 1); nodes.push(l); };
  const v = Math.max(.05, vel);
  let stopAt = end + 1.2;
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
      env(g, t, .02, v * .32, 0, 1, end, .05); stopAt = end + .4; break;
    }
    case 'strings': case 'synth': {
      const filt = lp(sound === 'synth' ? 3500 : Math.min(5000, f * 5));
      const [o1, g1] = osc(sound === 'synth' ? 'square' : 'sawtooth', f, .4, -6), [o2, g2] = osc('sawtooth', f, .4, 6);
      g1.connect(filt); g2.connect(filt); filt.connect(g);
      if (sound === 'strings') { vib(o1, 12); vib(o2, 12); }
      env(g, t, sound === 'synth' ? .01 : .09, v * .3, .3, .85, end, .18);
      o1.start(t); o2.start(t); break;
    }
    case 'voice': {
      const [o, og] = osc('sawtooth', f, 1);
      const mix = c.createGain(); mix.gain.value = .6;
      for (const [fr, q, a] of [[700, 6, 1], [1150, 8, .6], [2600, 10, .25]]) { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = fr; b.Q.value = q; const bg = c.createGain(); bg.gain.value = a; og.connect(b).connect(bg).connect(mix); }
      mix.connect(g); vib(o, 18, 5.4, .3);
      env(g, t, .08, v * .9, .2, .8, end, .15); o.start(t); break;
    }
    case 'flute': {
      const [o, og] = osc('sine', f, .8), [o2, og2] = osc('triangle', f, .15);
      og.connect(g); og2.connect(g); vib(o, 10); vib(o2, 10);
      const n = c.createBufferSource(); n.buffer = noiseBuf; n.loop = true; const nb = c.createBiquadFilter(); nb.type = 'bandpass'; nb.frequency.value = f * 2; nb.Q.value = 2; const ng = c.createGain(); ng.gain.value = .04; n.connect(nb).connect(ng).connect(g); n.start(t); nodes.push(n);
      env(g, t, .06, v * .45, .2, .85, end, .08); o.start(t); o2.start(t); break;
    }
    case 'reed': {
      const filt = lp(Math.min(4000, f * 6), 1.2);
      const [o, og] = osc('square', f, .35), [o2, og2] = osc('sawtooth', f, .15, 4);
      og.connect(filt); og2.connect(filt); filt.connect(g); vib(o, 8, 5, .4);
      env(g, t, .04, v * .4, .2, .85, end, .07); o.start(t); o2.start(t); break;
    }
    case 'brass': {
      const filt = lp(400, 1.5);
      const [o, og] = osc('sawtooth', f, .5), [o2, og2] = osc('sawtooth', f, .3, 7);
      og.connect(filt); og2.connect(filt); filt.connect(g);
      filt.frequency.setValueAtTime(400, t); filt.frequency.linearRampToValueAtTime(Math.min(6000, f * (4 + v * 6)), t + .06); filt.frequency.setTargetAtTime(Math.min(4000, f * 4), t + .06, .3);
      env(g, t, .04, v * .42, .2, .8, end, .08); o.start(t); o2.start(t); break;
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
    default: { const [o, og] = osc('triangle', f, .5); og.connect(g); env(g, t, .01, v * .4, .2, .7, end, .1); o.start(t); }
  }
  for (const n of nodes) n.stop(stopAt);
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
 * The player: play(score, {from, scale, metronome, chords, mutes, volumes}), stop(), pause/resume by play again, onPos(mark)
 * called as the music goes on, onEnd() at the end. preview(midi, ins) plays one note (entering notes).
 */
export function createPlayer() {
  let timer = 0, raf = 0, sched = null, idx = 0, base = 0, offset = 0, playing = false, nodes = [], out = null, onPos = null, onEnd = null, mk = 0, bk = 0, opts = {};
  const stopAll = () => { for (const n of nodes) { try { n.stop(); } catch { /* already stopped */ } } nodes = []; if (out) { try { out.disconnect(); } catch { /* gone */ } } out = null; };
  function tick() {
    if (!playing) return;
    const now = ac.currentTime - base + offset, ahead = now + .35;
    while (idx < sched.notes.length && sched.notes[idx].t < ahead) {
      const x = sched.notes[idx++];
      if (x.t < offset - .01) continue;
      if (opts.mutes?.has(x.part)) continue;
      const vol = opts.volumes?.[x.part] ?? .8, at = base + x.t - offset;
      if (x.sound === 'drums') drum(x.midi, x.vel * vol * 1.2, Math.max(ac.currentTime, at), out);
      else nodes.push(...voice(x.sound, x.midi, x.vel * vol * 1.15, Math.max(ac.currentTime, at), x.dur, out));
    }
    if (opts.metronome) while (bk < sched.beats.length && sched.beats[bk].t < ahead) {
      const b = sched.beats[bk++];
      if (b.t < offset - .01) continue;
      const o = ac.createOscillator(), g = ac.createGain(), at = Math.max(ac.currentTime, base + b.t - offset);
      o.frequency.value = b.strong ? 1600 : 1100; g.gain.setValueAtTime(.25, at); g.gain.exponentialRampToValueAtTime(.001, at + .05);
      o.connect(g).connect(out); o.start(at); o.stop(at + .06);
    }
    if (nodes.length > 600) nodes = nodes.slice(-300);
  }
  function frame() {
    if (!playing) return;
    const now = ac.currentTime - base + offset;
    let last = null;
    while (mk < sched.marks.length && sched.marks[mk].t <= now + .02) last = sched.marks[mk++];
    if (last) onPos?.(last, now);
    if (now > sched.total + .3) { stop(); onEnd?.(); return; }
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
      sched = schedule(score, { from: o.from, scale: o.scale, chords: o.chords });
      offset = o.fromTime || (sched.marks[0]?.t ?? 0);
      if (o.from) offset = sched.marks.find((x) => x.mi === o.from)?.t ?? offset;
      if (o.startId) { const m = sched.marks.find((x) => x.id === o.startId); if (m) offset = m.t; }
      idx = sched.notes.findIndex((x) => x.t >= offset - .01); if (idx < 0) idx = sched.notes.length;
      mk = sched.marks.findIndex((x) => x.t >= offset - .01); if (mk < 0) mk = sched.marks.length;
      bk = sched.beats.findIndex((x) => x.t >= offset - .01); if (bk < 0) bk = sched.beats.length;
      out = ac.createGain(); out.connect(master);
      base = ac.currentTime + .08;
      playing = true;
      tick();
      timer = setInterval(tick, 40);
      raf = requestAnimationFrame(frame);
      return sched;
    },
    stop,
    /** The time (seconds from the start) the player is at. */
    get time() { return playing ? ac.currentTime - base + offset : 0; },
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
