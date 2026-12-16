/**
 * SavOffice — background music made by the app itself: a few short pieces written as chords, a rhythm and a few rules, and
 * played by the browser (Web Audio) for exactly as many seconds as needed, with a real ending. Nothing is recorded, nothing
 * is downloaded and nothing belongs to anyone else: whoever makes a video with them can publish it anywhere.
 *
 *   import { TUNES, renderTune } from '../../assets/savoffice/tunes.js';
 *   TUNES                          [{ id, en, it, mood_en, mood_it, … }]
 *   await renderTune(id, seconds)  an AudioBuffer (48 kHz, stereo), the same every time
 */
const RATE = 48000;
const hz = (n) => 440 * 2 ** ((n - 69) / 12); // the number of a key of the piano → its pitch

/** The same "random" numbers every time: a piece never changes by itself. */
const dice = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

/*
 * bars: the chords, one per bar (the notes of the hand on the piano; the first is the bass). key: the notes a melody may use.
 * bpm, swing of the parts: piano (arpeggio), pad (long notes), pluck (a plucked string), bell, bass, beat (0 none, 1 soft, 2 full).
 */
const C = (root, ...up) => [root, ...up.map((x) => root + x)];
const MAJ = [12, 16, 19, 24], MIN = [12, 15, 19, 24], ADD9 = [12, 14, 19, 28], MIN7 = [12, 15, 19, 22], MAJ7 = [12, 16, 19, 23];
export const TUNES = [
  { id: 'dawn', en: 'Dawn', it: 'Alba', mood_en: 'calm piano', mood_it: 'pianoforte calmo', bpm: 72, seed: 11, key: [60, 62, 64, 67, 69, 72, 74, 76], bars: [C(48, ...ADD9), C(45, ...MIN7), C(41, ...MAJ7), C(43, ...MAJ)], piano: 1, pad: 0.7, bell: 0.35, bass: 0.5, beat: 0 },
  { id: 'walk', en: 'A walk', it: 'Passeggiata', mood_en: 'light and serene', mood_it: 'leggera e serena', bpm: 96, seed: 29, key: [62, 64, 66, 69, 71, 74, 76, 78], bars: [C(50, ...ADD9), C(45, ...MAJ), C(47, ...MIN7), C(43, ...MAJ7)], pluck: 1, pad: 0.45, piano: 0.3, bass: 0.65, beat: 1 },
  { id: 'summer', en: 'Summer', it: 'Estate', mood_en: 'bright and cheerful', mood_it: 'solare e allegra', bpm: 116, seed: 47, key: [64, 66, 68, 71, 73, 76, 78, 80], bars: [C(40, ...MAJ), C(47, ...MAJ), C(49, ...MIN7), C(45, ...ADD9)], pluck: 0.8, piano: 0.5, pad: 0.4, bell: 0.3, bass: 0.9, beat: 2 },
  { id: 'letters', en: 'Old letters', it: 'Vecchie lettere', mood_en: 'nostalgic', mood_it: 'nostalgica', bpm: 64, seed: 83, key: [57, 60, 62, 64, 67, 69, 72, 74], bars: [C(45, ...MIN), C(41, ...MAJ7), C(48, ...MAJ), C(43, ...ADD9)], piano: 0.9, pad: 1, bell: 0.2, bass: 0.4, beat: 0 },
  { id: 'lights', en: 'City lights', it: 'Luci di città', mood_en: 'modern, with a beat', mood_it: 'moderna, con ritmo', bpm: 104, seed: 101, key: [60, 63, 65, 67, 70, 72, 75, 77], bars: [C(44, ...MAJ7), C(46, ...MAJ), C(48, ...MIN7), C(43, ...MIN7)], pad: 0.8, pluck: 0.55, bell: 0.4, bass: 1, beat: 2 },
];

/** The echo of a room, made of noise that fades. */
function room(ctx, secs, rnd) {
  const n = Math.round(secs * RATE), b = ctx.createBuffer(2, n, RATE);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let low = 0; for (let i = 0; i < n; i++) { low += ((rnd() * 2 - 1) - low) * 0.35; d[i] = low * (1 - i / n) ** 2.6; } }
  return b;
}

/*
 * A browser keeps every note of a piece alive from the first second to the last, so a whole piece at once is slow. It is
 * played in parts of two bars, all at the same time, each note in the part it begins in; the parts are then added up, and
 * the echo and the loudness are made on the whole. Each part has 4 channels: the sound, and what goes to the echo.
 */
const RING = 5, LEAD = 0.1; // seconds a note can go on after the end of its part; silence before it (a note on the very first sample would click)
export async function renderTune(id, secs) {
  const tune = TUNES.find((x) => x.id === id) || TUNES[0], rnd = dice(tune.seed);
  const ctx = new OfflineAudioContext(2, Math.ceil(secs * RATE), RATE);
  // an ending that falls on the beat: the bars are stretched a little (at most 6 %) to fit the seconds asked
  const raw = 240 / tune.bpm, tail = Math.min(3, secs * 0.15), count = Math.max(2, Math.round((secs - tail) / raw)), bar = Math.max(raw * 0.94, Math.min(raw * 1.06, (secs - tail) / count)), beat = bar / 4;
  const out = ctx.createGain(), comp = ctx.createDynamicsCompressor(), wet = ctx.createConvolver(), send = ctx.createGain();
  wet.buffer = room(ctx, 2.2, rnd); send.gain.value = 0.5;
  comp.threshold.value = -16; comp.ratio.value = 3;
  send.connect(wet).connect(out); out.connect(comp).connect(ctx.destination);
  out.gain.setValueAtTime(0.0001, 0); out.gain.exponentialRampToValueAtTime(0.9, Math.min(1.2, secs / 8));
  out.gain.setValueAtTime(0.9, Math.max(0.1, secs - Math.min(2.4, secs / 5))); out.gain.linearRampToValueAtTime(0, secs - 0.02);

  const span = bar * 2, parts = [];
  const partOf = (t) => {
    const i = Math.max(0, Math.floor(t / span + 1e-9));
    if (parts[i]) return parts[i];
    const c = new OfflineAudioContext(4, Math.ceil((LEAD + span + RING) * RATE), RATE), m = c.createChannelMerger(4), dry = c.createGain(), far = c.createGain();
    c.destination.channelInterpretation = 'discrete';
    [dry, far].forEach((g, k) => { const s = c.createChannelSplitter(2); g.channelCount = 2; g.channelCountMode = 'explicit'; g.connect(s); s.connect(m, 0, k * 2); s.connect(m, 1, k * 2 + 1); });
    m.connect(c.destination);
    return (parts[i] = { c, dry, far, from: i * span - LEAD });
  };

  const closed = (c) => { const g = c.createGain(); g.gain.value = 0; return g; }; // shut until its first event: otherwise a sound that begins a sample before it would click

  /** A voice: its waves ([shape, ratio, level]), how it begins and fades, how bright it is. */
  const voice = (t, note, len, level, { waves, attack = 0.005, decay = 1, bright = 4000, close = bright, pan = 0, echo = 1 }) => {
    if (t >= secs - 0.05 || level <= 0) return;
    const { c: ctx, dry: out, far: send, from } = partOf(t), g = closed(ctx), f = ctx.createBiquadFilter(), p = ctx.createStereoPanner(), end = Math.min(secs, t + len + decay) - from;
    t -= from;
    f.type = 'lowpass'; f.frequency.setValueAtTime(bright, t); f.frequency.exponentialRampToValueAtTime(Math.max(120, close), end);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(level, t + attack); g.gain.setTargetAtTime(0.0001, t + attack + len * 0.35, decay / 3);
    p.pan.value = pan;
    for (const [type, ratio, lv, detune = 0] of waves) { const o = ctx.createOscillator(), w = ctx.createGain(); o.type = type; o.frequency.value = hz(note) * ratio; o.detune.value = detune; w.gain.value = lv; o.connect(w).connect(f); o.start(t); o.stop(end + 0.05); }
    f.connect(g).connect(p); p.connect(out); if (echo) { const s = ctx.createGain(); s.gain.value = echo; p.connect(s).connect(send); }
  };
  const PIANO = { waves: [['triangle', 1, 0.7], ['sine', 2, 0.22], ['sine', 3, 0.08], ['sine', 1, 0.3, 4]], attack: 0.006, decay: 1.5, bright: 3600, close: 700 };
  const PAD = { waves: [['sawtooth', 1, 0.3, -7], ['sawtooth', 1, 0.3, 7], ['triangle', 0.5, 0.3]], attack: bar * 0.35, decay: 1.6, bright: 900, close: 1300, echo: 0.8 };
  const PLUCK = { waves: [['triangle', 1, 0.6], ['sawtooth', 1, 0.16], ['sine', 2, 0.2]], attack: 0.003, decay: 0.55, bright: 4200, close: 500, echo: 0.6 };
  const BELL = { waves: [['sine', 1, 0.7], ['sine', 2.76, 0.12], ['sine', 2, 0.2]], attack: 0.004, decay: 2, bright: 7000, echo: 1.4 };
  const BASS = { waves: [['sine', 1, 0.9], ['triangle', 1, 0.3]], attack: 0.012, decay: 0.5, bright: 700, echo: 0.05 };
  const noise = ctx.createBuffer(1, RATE / 2, RATE); { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1; }
  const hit = (t, level, from, decay, type = 'highpass') => { if (t >= secs - 0.1) return; const { c: ctx, dry: out, from: t0 } = partOf(t), s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = closed(ctx); s.buffer = noise; f.type = type; f.frequency.value = from; t -= t0; g.gain.setValueAtTime(level, t); g.gain.exponentialRampToValueAtTime(0.0001, t + decay); s.connect(f).connect(g).connect(out); s.start(t, rnd() * 0.2, decay + 0.02); };
  const kick = (t, level) => { if (t >= secs - 0.2) return; const { c: ctx, dry: out, from } = partOf(t), o = ctx.createOscillator(), g = closed(ctx); t -= from; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(44, t + 0.11); g.gain.setValueAtTime(level, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28); o.connect(g).connect(out); o.start(t); o.stop(t + 0.3); };

  let last = tune.key[3];
  for (let b = 0; b < count; b++) {
    const t = b * bar, ch = tune.bars[b % tune.bars.length], grow = Math.min(1, 0.55 + b * 0.15), human = () => rnd() * 0.012;
    if (tune.pad) for (const n of ch.slice(1)) voice(t, n, bar, 0.05 * tune.pad, { ...PAD, pan: rnd() * 0.8 - 0.4 });
    if (tune.bass) { voice(t, ch[0], beat * 1.6, 0.3 * tune.bass * grow, BASS); if (tune.beat) voice(t + beat * 2.5, ch[0], beat, 0.22 * tune.bass * grow, BASS); }
    if (tune.piano) [1, 2, 3, 4, 3, 2, 3, 2].forEach((k, i) => { if (i % 2 && rnd() < 0.18) return; voice(t + i * beat * 0.5 + human(), ch[k], beat, (i ? 0.085 : 0.12) * tune.piano * grow, { ...PIANO, pan: -0.25 + k * 0.12 }); });
    if (tune.pluck) [1, 3, 2, 4, 3, 4, 2, 3].forEach((k, i) => { if (!b && i < 4) return; voice(t + i * beat * 0.5 + human(), ch[k] + (i === 3 ? 12 : 0), beat * 0.4, 0.09 * tune.pluck * (i % 2 ? 0.7 : 1), { ...PLUCK, pan: i % 2 ? 0.35 : -0.35 }); });
    // a melody that walks: a note near the last one, from the second bar, more sparse than the rest
    if (b && b < count - 1) for (const at of [0, 1.5, 2, 3]) {
      if (rnd() < 0.42) continue;
      const i = tune.key.indexOf(last), step = Math.round((rnd() - 0.5) * 4), n = tune.key[Math.max(0, Math.min(tune.key.length - 1, i + step))], tune2 = tune.bell ? BELL : PIANO;
      // on the strong beats a note of the chord
      const same = at ? n : tune.key.filter((k) => ch.some((c) => (k - c) % 12 === 0)).sort((x, y) => Math.abs(x - n) - Math.abs(y - n))[0] || n;
      voice(t + at * beat + human(), same + (tune.bell ? 12 : 0), beat, 0.075 * (tune.bell ? 0.6 + tune.bell : 1), { ...tune2, pan: 0.15 });
      last = same;
    }
    if (tune.beat && b) for (let i = 0; i < 8; i++) {
      if (tune.beat === 2 && (i === 0 || i === 4 || (i === 7 && b % 2))) kick(t + i * beat * 0.5, 0.34);
      if (tune.beat === 2 && (i === 2 || i === 6)) { hit(t + i * beat * 0.5, 0.06, 1600, 0.14, 'bandpass'); hit(t + i * beat * 0.5 + 0.008, 0.04, 2600, 0.1); }
      hit(t + i * beat * 0.5 + (i % 2 ? beat * 0.04 : 0), (i % 2 ? 0.028 : 0.016) * (tune.beat === 2 ? 1 : 0.8), 7200, 0.05);
    }
  }
  // the end: the first chord, left to ring
  const t = count * bar, home = tune.bars[0];
  home.forEach((n, i) => voice(t + i * 0.05, n, 1.6, i ? 0.09 : 0.2, { ...(i ? PIANO : BASS), decay: 2.4 }));

  const dry = ctx.createBuffer(2, ctx.length, RATE), far = ctx.createBuffer(2, ctx.length, RATE);
  await Promise.all(parts.filter(Boolean).map(async (x) => {
    const b = await x.c.startRendering(), at = Math.round(x.from * RATE);
    for (let k = 0; k < 4; k++) { const d = (k < 2 ? dry : far).getChannelData(k % 2), s = b.getChannelData(k), n = Math.min(s.length, d.length - at); for (let i = Math.max(0, -at); i < n; i++) d[at + i] += s[i]; }
  }));
  for (const [b, to] of [[dry, out], [far, send]]) { const n = ctx.createBufferSource(); n.buffer = b; n.connect(to); n.start(0); }
  return ctx.startRendering();
}
