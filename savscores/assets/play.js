/**
 * Listening to a score: the notes in time (repeats, first and second endings, D.C. and D.S. al Fine / al Coda, tempo
 * changes, dynamics, ties, staccato, ottava lines, transposing instruments) played with the notes of sounds.js (recorded
 * on real instruments, or digital ones) in a little room, each part in its place from left to right.
 * schedule(score) is also what midi.js writes into a MIDI file.
 */
import { DRUMS, INSTRUMENT, chordNotes, drumAt, midiOf, ticksOf, walk } from './model.js';
import { createBank } from './sounds.js';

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
      if (!p || p.off) continue;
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

// ------------------------------------------------------------------ the sound

/** How long a note rings when it is let go (s): dampers, the string left, the room; free: it is never damped. */
const RELEASE = { piano: .09, epiano: .1, harpsichord: .07, guitar: .12, ukulele: .1, mandolin: .1, eguitar: .1, bassguitar: .07, harp: .55, vibraphone: .5, timpani: .5, organ: .06, choir: .14, violin: .08, viola: .08, cello: .09, contrabass: .1, synth: .09 };
const FREE = new Set(['xylophone', 'marimba', 'glockenspiel', 'drums']);
/** The pieces of the drum set, one against the other. */
const KIT = { 36: 1.25, 38: .95, 37: .5, 42: .32, 44: .28, 46: .4, 49: .75, 52: .65, 51: .4, 43: 1, 48: 1, 39: .6, 56: .4 };
/** Recorded without a vibrato: a light one, that comes late (depth as a part of the speed). */
const VIBRATO = { cello: .0042 };

/** The room: the first reflections, then a tail that gets darker as it dies away. */
function room(c) {
  const sr = c.sampleRate, N = Math.round(1.9 * sr), b = c.createBuffer(2, N, sr), z = Math.round(.012 * sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    let lp = 0;
    for (let i = z; i < N; i++) { const t = i / sr, k = Math.min(.92, .35 + t * .5); lp = lp * k + (Math.random() * 2 - 1) * (1 - k); d[i] = lp * Math.exp(-t / .3) * Math.min(1, (t - .012) / .02) / Math.sqrt((1 - k) / (1 + k)); }
    [[.011, .9], [.017, -.7], [.023, .6], [.031, -.5], [.041, .4]].forEach(([t, a]) => { d[Math.round(t * (ch ? 1.13 : 1) * sr)] += a * 4; });
  }
  return b;
}
/** Where the music goes: {in, bank}: a little room, then a limiter. Also for an OfflineAudioContext. */
export function stage(c) {
  const input = c.createGain(), wet = c.createGain(), cv = c.createConvolver(), comp = c.createDynamicsCompressor();
  // a limiter more than a compressor: many parts and chords together never go over the top, where the sound breaks
  comp.threshold.value = -10; comp.knee.value = 6; comp.ratio.value = 12; comp.attack.value = .002; comp.release.value = .2;
  input.gain.value = .9; wet.gain.value = .24; cv.buffer = room(c);
  input.connect(comp); input.connect(cv).connect(wet).connect(comp); comp.connect(c.destination);
  return { in: input, bank: createBank(c) };
}
let ac = null, out0 = null;
function audio() {
  if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); out0 = stage(ac); }
  if (ac.state !== 'running') ac.resume();
  return ac;
}

/** One note of the bank (x: {ins, midi, vel}), at t for dur seconds, into `to`. Returns its source (null: not ready). */
export function strike(c, bank, x, vol, t, dur, to, digital) {
  const n = bank.get(x, digital);
  if (!n) return null;
  const s = c.createBufferSource(), g = c.createGain(), v = Math.max(.05, Math.min(1, x.vel)), free = FREE.has(n.ins) || (n.ins === 'piano' && x.midi > 88);
  s.buffer = n.buf;
  // never twice exactly the same note
  s.playbackRate.value = n.rate * (n.ins === 'drums' ? 1 + (Math.random() - .5) * .02 : 2 ** ((Math.random() - .5) * 4 / 1200));
  if (n.loop) { s.loop = true; [s.loopStart, s.loopEnd] = n.loop; }
  const level = n.gain * vol * v ** 1.4 * (n.ins === 'drums' ? KIT[n.pitch] ?? .6 : 1) * (.96 + Math.random() * .08);
  // a soft note is darker too, not only quieter
  const soft = v < .62 && n.ins !== 'drums' && n.ins !== 'organ';
  if (soft) { const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = .3; lp.frequency.value = Math.min(18000, 900 + 440 * 2 ** ((x.midi - 69) / 12) * 2 + 13000 * (v / .62) ** 2.4); s.connect(lp).connect(g); } else s.connect(g);
  g.connect(to);
  const end = t + Math.max(.06, dur), rel = RELEASE[n.ins] ?? .06, long = n.loop ? Infinity : (n.buf.duration - n.off) / n.rate;
  g.gain.setValueAtTime(level, t);
  let stop = t + long;
  if (!free) { g.gain.setTargetAtTime(0, end, rel); stop = Math.min(stop, end + rel * 7); }
  if (VIBRATO[n.ins] && !digital && dur > .4) {
    const l = c.createOscillator(), lg = c.createGain();
    l.frequency.value = 5.1 + Math.random() * .5; lg.gain.setValueAtTime(0, t + .18); lg.gain.linearRampToValueAtTime(VIBRATO[n.ins] * n.rate, t + .6);
    l.connect(lg).connect(s.playbackRate); l.start(t); l.stop(stop);
  }
  s.start(t, n.off); s.stop(stop);
  s._end = stop;
  // the gain of the note leaves the mix when it is over (else every note of the piece stayed connected to it)
  s.addEventListener('ended', () => { try { g.disconnect(); } catch { /* gone */ } });
  return s;
}

/**
 * The player: play(score, {from, to, startId, fromTime, loop, scale, metronome, chords, mutes, volumes}), stop(), onPos(mark)
 * called as the music goes on, onEnd() at the end. While it plays: mix({volumes, metronome}) changes them at once;
 * refresh(score, opts) goes on with other instruments (added, turned off, changed, silenced…), without a stop. What it plays is a stretch of the score's time [t0, t1): from the start
 * of measure `from` (or the note `startId`) to the end of measure `to` (the first time they are played, repeats and jumps
 * counted), else from the beginning to the end; fromTime (a pause) starts inside it. With loop the stretch plays again and
 * again until stop(). digital: the computed sound, not the recorded one. The notes that are not there yet are fetched first:
 * meanwhile it is playing, and onWait(true) … onWait(false) are called. preview(midi, ins) plays one note (entering notes).
 */
export function createPlayer() {
  let timer = 0, raf = 0, sched = null, playing = false, nodes = [], out = null, places = {}, onPos = null, onEnd = null, onWait = null, opts = {};
  // waiting: the notes are being fetched, the music has not begun; run: which Play it is (one stopped meanwhile never begins)
  let waiting = false, run = 0, lastPreview = 0;
  // the stretch: t0…t1 in the score's time, start where the first lap begins (t0, or the place of a pause), base the audio
  // clock at start; the first lap is start…t1, the next ones t0…t1
  let t0 = 0, t1 = 0, start = 0, base = 0, loop = false, cut = Infinity, crowd = 1;
  // what is still to give to the audio clock (the lap and the next note, the next beat) and the cursor (its lap, next mark)
  const N = { lap: 0, i: 0 }, B = { lap: 0, i: 0 };
  // given: up to where (audio clock) the notes were given; looks: what each part sounds like (see refresh); fresh: which refresh it is
  let mLap = 0, mk = 0, given = 0, looks = {}, fresh = 0;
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
  const stopAll = () => {
    if (out) {
      // let go in a few hundredths of a second: cut at once it clicks
      const o = out, ns = nodes, now = ac.currentTime;
      o.gain.setValueAtTime(1, now); o.gain.linearRampToValueAtTime(0, now + .03);
      setTimeout(() => { for (const n of ns) { try { n.stop(); } catch { /* already stopped */ } } try { o.disconnect(); } catch { /* gone */ } }, 60);
    }
    nodes = []; out = null; places = {};
  };
  const levelOf = (part) => (opts.volumes?.[part] ?? .8) * crowd;
  const panOf = (part) => { const list = [...new Set(sched.notes.map((x) => x.part))], n = list.length; return n > 1 ? (list.indexOf(part) / (n - 1) - .5) * Math.min(.9, .3 + n * .12) : 0; };
  /** Where a part sits, from left to right, as on a stage, and its volume. */
  function placeOf(part) {
    if (!places[part]) {
      const pan = ac.createStereoPanner(), vol = ac.createGain();
      pan.pan.value = panOf(part); vol.gain.value = levelOf(part);
      vol.connect(pan).connect(out);
      places[part] = { vol, pan };
    }
    return places[part].vol;
  }
  /** The volumes of now, also for the notes that are sounding. */
  function levels() { for (const [part, p] of Object.entries(places)) { p.vol.gain.setTargetAtTime(levelOf(part), ac.currentTime, .02); p.pan.pan.setTargetAtTime(panOf(part), ac.currentTime, .02); } }
  /** A part falls silent now: the notes it was given are taken back. */
  function hush(part) {
    const p = places[part], ns = nodes.filter((n) => n._part === part);
    nodes = nodes.filter((n) => n._part !== part);
    if (!p) return;
    delete places[part];
    p.vol.gain.setTargetAtTime(0, ac.currentTime, .012);
    setTimeout(() => { for (const n of ns) { try { n.stop(); } catch { /* already stopped */ } } try { p.pan.disconnect(); } catch { /* gone */ } }, 90);
  }
  const crowdOf = () => 1 / Math.sqrt(Math.max(1, new Set(sched.notes.map((x) => x.part)).size / 2));
  /** What makes a part sound as it does, but its volume: another look, and its notes are given again. */
  const looksOf = (score, o) => Object.fromEntries([...score.settings.parts.filter((p) => !p.off && !o.mutes?.has(p.id)).map((p) => [p.id, [p.ins, p.tr, p.staves.length].join()]), ...(o.chords ? [['_chords', 'piano']] : [])]);
  /** One note at the time of the audio clock it falls on (late: what is left of it, from now). */
  function sound(x, at, dur) {
    const n = strike(ac, out0.bank, x, 1, at, dur, placeOf(x.part), opts.digital);
    if (n) { n._part = x.part; nodes.push(n); }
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
  function give(x, at, cur) {
    const dur = Math.min(x.dur, cut - x.t); // a stretch ends where it ends: no note rings into the next lap
    if (at >= cur - .03) sound(x, Math.max(cur, at), dur);
    else if (x.sound !== 'drums' && at + dur > cur + .15) sound(x, cur, at + dur - cur);
  }
  function tick() {
    if (!playing || waiting) return;
    const cur = ac.currentTime, ahead = cur + (document.hidden ? 2.5 : .6);
    feed(sched.notes, N, ahead, (x, at) => { if (!opts.mutes?.has(x.part)) give(x, at, cur); });
    given = Math.max(given, ahead);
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
    playing = false; run++;
    if (waiting) { waiting = false; onWait?.(false); }
    clearInterval(timer); cancelAnimationFrame(raf);
    stopAll();
  }
  return {
    get playing() { return playing; },
    set onPos(f) { onPos = f; }, set onEnd(f) { onEnd = f; }, set onWait(f) { onWait = f; },
    play(score, o = {}) {
      stop();
      audio();
      opts = o;
      sched = schedule(score, { scale: o.scale, chords: o.chords });
      // many parts together are quieter each (a quartet by 3 dB, an orchestra more): their sum stays under the limiter
      crowd = crowdOf(); looks = looksOf(score, o); given = 0; fresh++;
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
      out = ac.createGain(); out.connect(out0.in);
      playing = waiting = true;
      const me = ++run, on = () => playing && me === run, bank = out0.bank;
      const begin = () => {
        if (!on() || !waiting) return;
        waiting = false; onWait?.(false);
        base = ac.currentTime + .08;
        // played again from a pause in the middle of a long note: the rest of it sounds, as it was
        for (let k = 0; k < N.i; k++) { const x = sched.notes[k], end = Math.min(x.t + x.dur, cut); if (x.sound !== 'drums' && !opts.mutes?.has(x.part) && x.t >= t0 - .01 && end > start + .15) sound(x, base, end - start); }
        tick();
        timer = setInterval(tick, 40);
        raf = requestAnimationFrame(frame);
      };
      // the notes of the first seconds, then the music begins, and the others come while it plays; when the recordings are
      // too slow to come it begins with the digital sound
      bank.retry(); bank.tidy();
      const need = sched.notes.filter((x) => !opts.mutes?.has(x.part) && x.t < t1 && (loop || x.t + x.dur > start - .01)), soon = need.filter((x) => x.t + x.dur > start - .01 && x.t < start + 8);
      onWait?.(true);
      let late = 0;
      bank.load(soon, opts.digital, on).then(() => { clearTimeout(late); begin(); if (on()) bank.load(need, opts.digital, on); });
      if (!opts.digital) late = setTimeout(() => { if (on() && waiting) { opts = { ...opts, digital: true }; bank.load(soon, true, on).then(() => { begin(); if (on()) bank.load(need, true, on); }); } }, 9000);
      return { ...sched, t0, t1 };
    },
    stop,
    /** Other volumes, or the metronome, from this moment: {volumes, metronome}. */
    mix(o) {
      if (!playing) return;
      opts = { ...opts, ...o };
      levels();
    },
    /**
     * The same music with other instruments, from where it is and without a stop: only the parts that change are given again
     * (o: as in play). When its times are no longer the ones that are playing (measures or a tempo changed), it plays again from here.
     */
    refresh(score, o = {}) {
      if (!playing) return;
      const next = { ...opts, ...o }, s = schedule(score, { scale: next.scale, chords: next.chords });
      const moved = s.bars.length !== sched.bars.length || s.bars.some((b, i) => b.mi !== sched.bars[i].mi || Math.abs(b.t - sched.bars[i].t) > 1e-6) || Math.abs(s.total - sched.total) > 1e-6;
      if (moved || waiting || !!next.digital !== !!opts.digital) return this.play(score, { ...next, fromTime: this.time });
      const me = ++fresh, was = run, on = () => playing && run === was && fresh === me, now = looksOf(score, next), bank = out0.bank;
      const swap = () => {
        if (!on()) return;
        const changed = new Set([...Object.keys(looks), ...Object.keys(now)].filter((k) => looks[k] !== now[k])), cur = ac.currentTime, [k, at] = where();
        sched = s; opts = next; looks = now; crowd = crowdOf();
        for (const part of changed) hush(part);
        // the notes between now and what was already given, only of the parts that changed; and the ones that are sounding
        const mine = (x) => changed.has(x.part) && now[x.part] !== undefined;
        N.lap = k; N.i = first(sched.notes, at);
        for (let i = 0; i < N.i; i++) { const x = sched.notes[i]; if (x.t >= t0 - .01 && mine(x)) give(x, lapAt(k) + x.t, cur); }
        feed(sched.notes, N, given, (x, a) => { if (mine(x)) give(x, a, cur); });
        mk = first(sched.marks, at);
        levels();
        tick();
      };
      // a part that begins to sound waits for its recordings, while the others go on
      const need = s.notes.filter((x) => now[x.part] !== undefined && now[x.part] !== looks[x.part] && x.t < t1 && (loop || x.t + x.dur > this.time));
      if (!need.length) return swap();
      const soon = need.filter((x) => x.t < this.time + 8);
      Promise.race([bank.load(soon, next.digital, on), new Promise((ok) => setTimeout(ok, 6000))]).then(() => { swap(); if (on()) bank.load(need, next.digital, on); });
    },
    /** The time (seconds of the score) the player is at. */
    get time() { return !playing ? 0 : waiting ? start : where()[1]; },
    /** The stretch played: [t0, t1], and whether it loops. */
    get range() { return { t0, t1, loop }; },
    preview(midi, ins = 'piano', vel = .7, digital = false) {
      audio();
      const x = { midi, ins, vel, dur: .7 }, asked = performance.now(), bank = out0.bank;
      const go = () => { const o = ac.createGain(); o.connect(out0.in); strike(ac, bank, x, .8, ac.currentTime + .005, .7, o, digital); setTimeout(() => { try { o.disconnect(); } catch { /* gone */ } }, 6000); };
      lastPreview = asked;
      // ready: at once; the first of an instrument waits for its recordings, and is left out when others came after it
      bank.load([x], digital).then(() => { if (performance.now() - asked < 120 || (lastPreview - asked < 30 && performance.now() - asked < 2500)) go(); });
    },
  };
}
export { DRUMS };
