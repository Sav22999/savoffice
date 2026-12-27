/**
 * The digital sound: one note of an instrument, computed. A note is the sum of its partials, as measured on the real
 * instruments (timbres.js), with what makes them alive: strings that beat and die away each at its own pace, the knock of
 * the hammer or the finger, a vibrato that starts late and is never the same, the breath and the bow; and a drum set.
 * It runs in workers (sounds.js starts them: a message {id, ins, midi} is answered with {id, note}), so that the page
 * never waits; renderNote() is the same without a worker.
 */
import { TIMBRES } from './timbres.js';

export const RATE = 44100;
const TAU = Math.PI * 2, rnd = (a = 1) => (Math.random() * 2 - 1) * a, hz = (m) => 440 * 2 ** ((m - 69) / 12);

/** Held sounds: voices (players or reeds) and how far apart they are (cents), vibrato (cents, times a second), attack (s),
 *  brass (the high partials come later), noise (breath, bow) and its place. */
const HELD = {
  organ: { voices: 1, att: .03, noise: .004, chiff: .05 }, accordion: { voices: 2, apart: 5, att: .05, noise: .003 },
  choir: { voices: 5, apart: 9, vib: 16, rate: 5.4, att: .11, noise: .012 },
  violin: { vib: 15, rate: 5.8, att: .06, noise: .016, body: 2.2, bow: 1 }, viola: { vib: 14, rate: 5.5, att: .07, noise: .016, body: 2.2, bow: 1 },
  cello: { vib: 12, rate: 5.2, att: .07, noise: .014, body: 2, bow: 1 }, contrabass: { vib: 8, rate: 4.8, att: .08, noise: .014, body: 1.6, bow: 1 },
  piccolo: { vib: 7, rate: 5.6, att: .035, noise: .02, trem: .08, chiff: .06 }, flute: { vib: 6, rate: 5.2, att: .045, noise: .022, trem: .12, chiff: .08 },
  recorder: { vib: 3, rate: 4.8, att: .03, noise: .016, trem: .05, chiff: .09 }, oboe: { vib: 8, rate: 5.4, att: .035, noise: .005, trem: .06 },
  clarinet: { att: .04, noise: .006 }, bassoon: { vib: 7, rate: 5, att: .04, noise: .006, trem: .05 },
  sopsax: { vib: 9, rate: 5.2, att: .04, noise: .012, trem: .05 }, altosax: { vib: 9, rate: 5.1, att: .04, noise: .014, trem: .05 },
  tenorsax: { vib: 9, rate: 5, att: .045, noise: .016, trem: .05 }, barisax: { vib: 7, rate: 4.8, att: .05, noise: .016, trem: .04 },
  trumpet: { vib: 4, rate: 5.2, att: .03, noise: .004, brass: 1 }, horn: { att: .05, noise: .005, brass: 1.3 },
  trombone: { att: .045, noise: .005, brass: 1.2 }, tuba: { att: .055, noise: .006, brass: 1 },
};
/** Struck and plucked sounds: strings of a note (cents apart), length, the knock (its place, how strong), stereo. */
const STRUCK = {
  piano: { strings: [-.5, .12, .65], max: 6, knock: [420, .3], wide: 1 }, epiano: { strings: [0], max: 4.5, knock: [900, .06] },
  harpsichord: { strings: [-.8, .7], max: 3.5, knock: [3200, .22] }, harp: { strings: [0], max: 4, knock: [700, .12] },
  guitar: { strings: [-.2, .4], max: 3.6, knock: [260, .28] }, ukulele: { strings: [0, .5], max: 2.2, knock: [480, .25] },
  mandolin: { strings: [-2.2, 1.8], max: 2.4, knock: [1500, .2] }, eguitar: { strings: [0], max: 4, knock: [1100, .08] },
  bassguitar: { strings: [0], max: 3.6, knock: [300, .12] },
};
/** Bars and skins: [ratio of each mode, level, how long it rings (s, for a note around C5)], and the mallet. */
const BARS = {
  xylophone: { modes: [[1, 1, .16], [3, .34, .07], [6.1, .16, .035], [9.8, .07, .02]], knock: [2600, .35], max: 1 },
  marimba: { modes: [[1, 1, .42], [3.98, .16, .1], [9.9, .06, .035]], knock: [600, .18], max: 2.2 },
  vibraphone: { modes: [[1, 1, 1.5], [4, .1, .5], [10.1, .035, .12]], knock: [1200, .06], max: 4, trem: 1 },
  glockenspiel: { modes: [[1, 1, 1.1], [2.71, .3, .5], [5.15, .16, .25], [8.4, .07, .12]], knock: [6000, .12], max: 2.6 },
  timpani: { modes: [[1, 1, .62], [1.5, .62, .5], [1.98, .4, .4], [2.44, .26, .3], [.6, .3, .09], [2.9, .14, .2]], knock: [240, .5], max: 2.6, flat: 1 },
};

/** Filtered noise: a band around fr. */
function noise(N, fr, q) {
  const o = new Float32Array(N), w = TAU * Math.min(fr, 19000) / RATE, al = Math.sin(w) / (2 * q), a0 = 1 + al, b0 = al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < N; i++) { const x = rnd(), y = b0 * (x - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; o[i] = y; }
  return o;
}
/** The spectrum at a note, between the two measured ones around it: {B, amp: [], dec: []}. */
function spectrum(ins, m) {
  const L = TIMBRES[ins];
  let b = L.findIndex((x) => x[0] >= m);
  if (b < 0) b = L.length - 1;
  const a = Math.max(0, L[b][0] <= m ? b : b - 1), A = L[a], Z = L[b], k = A === Z ? 0 : Math.max(0, Math.min(1, (m - A[0]) / (Z[0] - A[0])));
  const n = Math.max(A[2].length, Z[2].length), at = (l, i, d) => l?.[i] ?? d, amp = [], dec = [];
  for (let i = 0; i < n; i++) {
    amp.push(10 ** (-(at(A[2], i, 64) * (1 - k) + at(Z[2], i, 64) * k) / 20));
    dec.push((at(A[3], i, 10) * (1 - k) + at(Z[3], i, 10) * k) / 100);
  }
  return { B: (A[1] * (1 - k) + Z[1] * k) / 1e6, amp, dec };
}
/** One decaying partial added to l and r (its own phase in each ear). */
function ring(l, r, fr, amp, tau, pan, dph) {
  const N = l.length, w = TAU * fr / RATE, c = 2 * Math.cos(w), ph = Math.random() * TAU, k = Math.exp(-1 / (tau * RATE)), end = Math.min(N, Math.ceil(tau * 7 * RATE));
  let s1 = Math.sin(ph - w), s2 = Math.sin(ph - 2 * w), q1 = Math.sin(ph + dph - w), q2 = Math.sin(ph + dph - 2 * w), e = amp;
  const gl = (1 - pan) * 2, gr = pan * 2;
  for (let i = 0; i < end; i++) {
    const s = c * s1 - s2; s2 = s1; s1 = s; e *= k; l[i] += s * e * gl;
    if (r) { const q = c * q1 - q2; q2 = q1; q1 = q; r[i] += q * e * gr; }
  }
}
function knock(l, r, [fr, a], tau = .018) {
  const n = Math.min(l.length, Math.ceil(.12 * RATE)), x = noise(n, fr, .7), y = noise(n, fr * 4.5, .8);
  let pk = 0;
  for (let i = 0; i < Math.min(l.length, RATE / 4); i++) pk = Math.max(pk, Math.abs(l[i]));
  for (let i = 0; i < n; i++) { const t = i / RATE, v = pk * a * (x[i] * 2 * Math.exp(-t / tau) + y[i] * .8 * Math.exp(-t / .005)); l[i] += v; if (r) r[i] += v * .92; }
}
function struck(ins, m) {
  const P = STRUCK[ins], f = hz(m), { B, amp, dec } = spectrum(ins, m), T = Math.max(.8, P.max * 2 ** (-Math.max(0, m - 45) / 34));
  const l = new Float32Array(Math.ceil(T * RATE)), r = P.wide ? new Float32Array(l.length) : null, S = ins === 'piano' && m < 40 ? [0] : P.strings;
  amp.forEach((a, i) => {
    const n = i + 1, fr = n * f * Math.sqrt(1 + B * n * n);
    if (fr > 16000 || a < .0012) return;
    // a string dies away twice: at once as measured, then the rest of it slowly
    for (const c of S) {
      const pan = .5 + (r ? rnd(.16) : 0), tau = Math.max(.03, dec[i]), x = a * (.85 + Math.random() * .3) / S.length, g = fr * 2 ** (c / 1200);
      ring(l, r, g, x * .8, tau * .85, pan, rnd(.7)); ring(l, r, g * (1 + rnd(1e-4)), x * .2, tau * 2.1, pan, rnd(1.4));
    }
  });
  knock(l, r, P.knock);
  return r ? [l, r] : [l];
}
function bar(ins, m) {
  const P = BARS[ins], f = hz(m), k = P.flat ? 1 : 2 ** (-(m - 72) / 22), l = new Float32Array(Math.ceil(Math.max(.4, Math.min(5, P.max * Math.max(.35, k))) * RATE));
  for (const [q, a, d] of P.modes) if (f * q < 17000) { ring(l, null, f * q, a * .8, d * k, .5, 0); ring(l, null, f * q * 1.0006, a * .2, d * k * 1.6, .5, 0); }
  knock(l, null, P.knock, .01);
  if (P.trem) for (let i = 0; i < l.length; i++) l[i] *= 1 + .12 * Math.sin(TAU * 4.6 * i / RATE) * Math.min(1, i / RATE);
  return [l];
}
function held(ins, m) {
  const P = HELD[ins], f = hz(m), { amp } = spectrum(ins, m), N = Math.ceil(3.2 * RATE), o = new Float32Array(N), BL = 64, V = P.voices || 1;
  const max = Math.min(amp.length, Math.floor(16000 / f)), use = [];
  for (let n = 1; n <= max; n++) if (amp[n - 1] > .0016) use.push(n);
  for (let v = 0; v < V; v++) {
    const det = V > 1 ? P.apart * (2 * v / (V - 1) - 1) + rnd(1.5) : 0, rate = (P.rate || 5) * (1 + rnd(.05)), p0 = Math.random() * TAU, late = V > 1 ? Math.random() * .05 : 0;
    const g = new Float64Array(use.length), st = new Float64Array(use.length), ph0 = use.map(() => Math.random() * TAU), body = use.map(() => rnd(P.body || 0) / 8.7);
    let ph = 0, drift = 0, sw = 0;
    for (let i = 0; i < N; i += BL) {
      const t = Math.max(0, i / RATE - late), vs = Math.min(1, Math.max(0, (t - .15) / .45));
      drift += rnd(.45) - drift * .02; sw += rnd(.022) - sw * .03;
      const vb = Math.sin(TAU * rate * t + p0 + drift * .12) * vs, cents = det + (P.vib || 0) * vb + (P.vib || V > 1 ? drift : drift * .35) - (P.bow ? 12 : P.brass ? 22 : 6) * Math.exp(-t / .022);
      const e = (1 - Math.exp(-2.4 * t / P.att)) * (1 + sw) * (1 + (P.trem || 0) * vb), w = TAU * f * 2 ** (cents / 1200) / RATE;
      use.forEach((n, k) => { const a = amp[n - 1] * e * (P.brass || P.bow ? 1 - Math.exp(-t / (P.att * (.25 + (P.brass || .4) * .07 * n))) : 1) * (1 + body[k] * vb); st[k] = (a - g[k]) / BL; });
      for (let j = 0; j < BL && i + j < N; j++) {
        ph += w;
        let s = 0;
        for (let k = 0; k < use.length; k++) { g[k] += st[k]; s += g[k] * Math.sin(use[k] * ph + ph0[k]); }
        o[i + j] += s;
      }
      ph %= TAU;
    }
  }
  let e2 = 0;
  for (let i = RATE >> 1; i < RATE; i++) e2 += o[i] * o[i];
  const lv = Math.sqrt(e2 / (RATE / 2)), a = noise(N, P.bow ? 2400 : Math.min(9000, Math.max(1200, f * 2)), .6), b = noise(N, P.bow ? 5200 : 4200, .5);
  for (let i = 0; i < N; i++) { const t = i / RATE; o[i] += lv * (a[i] + b[i] * .6) * 4 * (P.noise * Math.min(1, t / P.att) + (P.chiff || P.noise) * Math.exp(-t / .028) * Math.min(1, t / .004)); }
  return [o];
}
/** The synthesizer: two saw waves a little apart through a filter that closes. */
function synth(m) {
  const f = hz(m), N = Math.ceil(3.2 * RATE), l = new Float32Array(N), r = new Float32Array(N);
  for (const [c, pan] of [[-7, .3], [6, .7], [0, .5]]) for (let n = 1; n * f < 14000 && n < 48; n++) {
    const w = TAU * n * f * 2 ** (c / 1200) / RATE, p = Math.random() * TAU, a = .5 / n, x0 = n * f;
    for (let i = 0; i < N; i += 1) {
      if (!(i & 63)) { const t = i / RATE; synth.k = a * Math.min(1, t / .008) / (1 + (x0 / (1400 + f * 2 + 5200 * Math.exp(-t / .35))) ** 4); }
      const s = Math.sin(w * i + p) * synth.k; l[i] += s * (1 - pan); r[i] += s * pan;
    }
    if (n > 24 && a < .02) break;
  }
  return [l, r];
}
/** A piece of the drum set (GM key). */
function drum(k) {
  const T = { 36: .5, 38: .4, 37: .16, 42: .12, 44: .16, 46: .7, 49: 2.4, 52: 1.8, 51: 1.8, 43: .8, 48: .6, 39: .35, 56: .5 }[k] || .3, N = Math.ceil(T * RATE), l = new Float32Array(N), r = new Float32Array(N);
  const nz = (fr, q, a, tau, at = 0) => { const x = noise(N, fr, q), y = noise(N, fr * 1.04, q); for (let i = at; i < N; i++) { const e = a * 2 * Math.exp(-(i - at) / RATE / tau); l[i] += x[i] * e; r[i] += y[i] * e; } };
  const tone = (f0, f1, sw, a, tau) => { let p = 0; for (let i = 0; i < N; i++) { const t = i / RATE; p += TAU * (f1 + (f0 - f1) * Math.exp(-t / sw)) / RATE; const s = Math.sin(p) * a * Math.exp(-t / tau) * Math.min(1, t / .0008); l[i] += s; r[i] += s; } };
  // a cymbal: many modes far from any scale, the high ones die first, over a wash of noise
  const metal = (lo, n, a, tau) => { for (let j = 0; j < n; j++) { const fr = lo * (1 + j * .37 + Math.random() * .4) ** 1.12; if (fr < 17000) ring(l, r, fr, a * (.4 + Math.random()) / Math.sqrt(n), tau * (.35 + Math.random() * .9) / (1 + fr / 9000), .35 + Math.random() * .3, rnd(3)); } };
  if (k === 36) { tone(165, 52, .028, 1, .13); nz(2600, .7, .22, .006); nz(110, .8, .3, .05); }
  else if (k === 38) { tone(330, 188, .012, .5, .07); tone(420, 332, .01, .25, .05); nz(1900, .5, .55, .055); nz(5200, .5, .5, .09); }
  else if (k === 37) { tone(1750, 1680, .01, .6, .018); tone(820, 800, .01, .4, .022); nz(2600, 1, .5, .01); }
  else if (k === 42) { metal(4200, 18, .5, .05); nz(9500, .8, .8, .025); } else if (k === 44) { metal(3600, 18, .5, .06); nz(8000, .8, .7, .035); }
  else if (k === 46) { metal(3800, 22, .6, .5); nz(9000, .6, .8, .22); } else if (k === 49) { metal(640, 60, .9, 1.4); nz(6500, .4, .9, .5); }
  else if (k === 52) { metal(480, 60, 1, .8); nz(4800, .4, 1, .35); } else if (k === 51) { metal(900, 40, .5, 1.1); tone(3150, 3140, .01, .28, .25); nz(8500, .8, .35, .08); }
  else if (k === 43) { tone(150, 92, .05, 1, .24); nz(1200, .7, .25, .012); } else if (k === 48) { tone(265, 168, .04, 1, .17); nz(1600, .7, .25, .01); }
  else if (k === 39) { for (const d of [0, 420, 900, 1330]) nz(1250, 1.4, .5, d === 1330 ? .07 : .006, d); } else if (k === 56) { tone(562, 560, .01, .5, .14); tone(846, 845, .01, .45, .11); nz(3000, 1, .2, .006); }
  else nz(2500, 1, .8, .05);
  return [l, r];
}

/** One note: {ch: [Float32Array…], kind, gain} (gain: what brings it to the loudness of the recorded ones). */
export function renderNote(ins, m) {
  const kind = ins === 'drums' ? 'drum' : STRUCK[ins] || BARS[ins] ? 'struck' : 'sus';
  const ch = ins === 'drums' ? drum(m) : ins === 'synth' ? synth(m) : STRUCK[ins] ? struck(ins, m) : BARS[ins] ? bar(ins, m) : held(ins, m);
  const N = ch[0].length, a = Math.round((kind === 'sus' ? .006 : .0008) * RATE), z = Math.round(Math.min(.12, N / RATE / 4) * RATE);
  for (const x of ch) { for (let i = 0; i < a; i++) x[i] *= i / a; if (kind !== 'sus') for (let i = 0; i < z; i++) x[N - 1 - i] *= i / z; }
  const from = kind === 'sus' ? RATE * .3 : 0, to = Math.min(N, RATE * (kind === 'sus' ? 1.8 : kind === 'drum' ? .12 : .5));
  // how loud it is to the ear, roughly: the low part counts less, the high part more (as loud() of ../tools/sounds/proc.py)
  let e = 0, lp = 0, hp = 0, n = 0;
  for (let i = Math.round(from); i < to; i++) { let s = 0; for (const x of ch) s += x[i]; s /= ch.length; lp += (s - lp) * .017; hp += (s - hp) * .23; const y = (s - lp) * .8 + s * .2 + (s - hp) * .6; e += y * y; n++; }
  return { ch, kind, gain: .1 / (Math.sqrt(e / n) + 1e-9) };
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = ({ data: { id, ins, midi } }) => { const note = renderNote(ins, midi); self.postMessage({ id, note }, note.ch.map((x) => x.buffer)); };
