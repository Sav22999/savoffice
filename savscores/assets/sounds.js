/**
 * The notes the player plays: «acoustic», recorded on real instruments (../sounds/1/<instrument>-<layer>.bin, one file for
 * an instrument, fetched the first time it plays: authors and licences in ../sounds/CREDITS.txt), or «digital», computed
 * by modelled.js in workers. An instrument whose recordings do not arrive (no connection) plays with the digital ones.
 *
 * A file: the length of its header (4 bytes), the header {kind, notes: [[pitch, gain, start, length]…]} as JSON, then the
 * notes one after the other, each an MP3. kind: sus (a held note, played on in a loop), struck (it dies away), drum.
 * A recorded note is decoded only when a score needs it, and serves the pitches around it.
 */
import { renderNote, RATE } from './modelled.js';

const DIR = new URL('../sounds/1/', import.meta.url).href;
const VOICES = new Set(['soprano', 'alto', 'tenor', 'bass', 'voice']);
/** Instruments recorded twice, softly and loudly: under this strength the soft notes play. */
const SOFT = { piano: .6, trumpet: .6, drums: .6 };
/** The pieces of the drum set that are not recorded: another one, a little higher or lower. */
const DRUM = { 35: [36, .92], 40: [38, 1.04], 41: [43, .84], 45: [43, 1.2], 47: [48, .88], 50: [48, 1.13], 57: [49, 1.08], 53: [51, 1.1], 59: [51, 1.05] };
const DRUMS = [36, 37, 38, 39, 42, 43, 44, 46, 48, 49, 51, 52, 56];
const nameOf = (ins) => (VOICES.has(ins) ? 'choir' : ins);

// ------------------------------------------------------------------ recorded

const packs = new Map(); // file -> promise of {kind, notes, data}; one that failed is asked again the next time
function pack(file) {
  let p = packs.get(file);
  if (!p) {
    p = (async () => {
      const r = await fetch(DIR + file + '.bin');
      if (!r.ok) throw new Error('sound ' + r.status);
      const data = await r.arrayBuffer(), n = new DataView(data).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, n)));
      return { kind: h.kind, notes: h.notes, data, at: 4 + n };
    })();
    p.catch(() => packs.delete(file));
    packs.set(file, p);
  }
  return p;
}
const decode = (ac, data) => new Promise((ok, no) => { const p = ac.decodeAudioData(data, ok, no); p?.catch?.(no); });
/** Where the sound begins in a decoded note: browsers leave more or less silence before an MP3. */
function startOf(buf) {
  const x = buf.getChannelData(0), n = Math.min(x.length, Math.round(buf.sampleRate * .12));
  let pk = 0, i = 0;
  for (let k = 0; k < Math.min(x.length, buf.sampleRate); k++) pk = Math.max(pk, Math.abs(x[k]));
  while (i < n && Math.abs(x[i]) < pk * .012) i++;
  return Math.max(0, i / buf.sampleRate - .002);
}

// ------------------------------------------------------------------ digital

let workers = null, seq = 0, turn = 0;
const waiting = new Map();
/** One note from a worker (without workers, here). */
function model(ins, midi) {
  if (!workers) {
    workers = [];
    try {
      for (let i = 0; i < Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)); i++) {
        const w = new Worker(new URL('./modelled.js', import.meta.url), { type: 'module' });
        w.onmessage = ({ data }) => { waiting.get(data.id)?.ok(data.note); waiting.delete(data.id); };
        // a browser that cannot run it: what was asked is made here
        w.onerror = () => { workers = []; for (const x of waiting.values()) x.ok(renderNote(x.ins, x.midi)); waiting.clear(); };
        workers.push(w);
      }
    } catch { workers = []; }
  }
  if (!workers.length) return Promise.resolve(renderNote(ins, midi));
  return new Promise((ok) => { const id = ++seq; waiting.set(id, { ok, ins, midi }); workers[turn++ % workers.length].postMessage({ id, ins, midi }); });
}

// ------------------------------------------------------------------ a held note, held on

/** The end of a note joined to a place in it where the wave is the same, so that it goes on in a loop unheard. */
function hold(ac, n) {
  if (n.loop || n.kind !== 'sus') return;
  const b = n.buf, sr = b.sampleRate, x = b.getChannelData(0), end = b.length - Math.round(.05 * sr), X = Math.round(.09 * sr), len = end / sr - n.off;
  if (len < .7) return;
  // the loop is long (a short one is heard as a tremolo): from the first part of the note, once it has begun
  const from = Math.round((n.off + Math.max(.25, len * .3)) * sr) + X, to = Math.min(end - Math.round(.35 * sr), from + Math.round(.24 * sr)), W = Math.min(X, Math.round(.06 * sr));
  let best = -2, at = from;
  for (let step = 4, a = from, z = to; step; step = step === 4 ? 1 : 0) {
    for (let s = a; s < z; s += step) {
      let c = 0, e = 1e-9, f = 1e-9;
      for (let k = 1; k < W; k += 5) { const p = x[end - k], q = x[s - k]; c += p * q; e += p * p; f += q * q; }
      const v = c / Math.sqrt(e * f);
      if (v > best) { best = v; at = s; }
    }
    a = Math.max(from, at - 4); z = Math.min(to, at + 5);
  }
  const rms = (i) => { let e = 1e-9; const w = Math.round(.2 * sr); for (let k = 1; k < w; k++) e += x[i - k] ** 2; return Math.sqrt(e / w); };
  const lift = Math.max(.5, Math.min(2.5, rms(at) / rms(end))), out = ac.createBuffer(b.numberOfChannels, end, sr);
  for (let ch = 0; ch < b.numberOfChannels; ch++) {
    const s = b.getChannelData(ch), o = out.getChannelData(ch);
    o.set(s.subarray(0, end));
    for (let i = at; i < end; i++) o[i] *= 1 + (lift - 1) * (i - at) / (end - at); // as loud at its end as where it goes back
    for (let k = 1; k <= X; k++) { const w = 1 - k / X; o[end - k] = o[end - k] * (1 - w) + s[at - k] * w; }
  }
  n.buf = out; n.loop = [at / sr, end / sr];
}

// ------------------------------------------------------------------ the bank

/**
 * createBank(ac): load(list, digital) gets the notes of a list ({ins, midi, vel, dur}) ready, get(x, digital) gives one, at
 * once: {buf, off, kind, gain, rate, loop} (null when it is not ready), ins the name of its sound.
 */
export function createBank(ac) {
  const notes = new Map(), offline = new Set(); // offline: the files that did not come, played by the digital sound
  /** What plays a note: [key, how to make it, its pitch, more speed]. */
  function find(x, digital) {
    let ins = nameOf(x.ins), rate = 1, midi = x.midi;
    if (ins === 'drums') { const d = DRUM[midi] || [DRUMS.includes(midi) ? midi : 37, 1]; [midi, rate] = d; }
    const file = ins + '-' + (SOFT[ins] && x.vel < SOFT[ins] ? 'p' : 'f');
    if (digital || ins === 'synth' || offline.has(file)) {
      // the digital notes are made every three semitones
      const m = ins === 'drums' ? midi : Math.max(21, Math.min(108, Math.round(midi / 3) * 3));
      return { key: 'd:' + ins + ':' + m, ins, m, midi, rate, digital: true };
    }
    return { key: null, file, ins, midi, rate };
  }
  const nearest = (list, m) => list.reduce((a, b) => (Math.abs(b[0] - m) < Math.abs(a[0] - m) ? b : a));
  async function one(x, digital) {
    let w = find(x, digital), p = null;
    if (!w.digital) {
      try { p = await pack(w.file); } catch { offline.add(w.file); w = find(x, digital); }
    }
    const q = p && nearest(p.notes, w.midi), key = w.key || w.file + ':' + q[0];
    if (!notes.has(key)) {
      notes.set(key, (async () => {
        if (w.digital) {
          const n = await model(w.ins, w.m), buf = ac.createBuffer(n.ch.length, n.ch[0].length, RATE);
          n.ch.forEach((c, i) => buf.getChannelData(i).set(c));
          return { pitch: w.m, buf, off: 0, kind: n.kind, gain: n.gain };
        }
        const buf = await decode(ac, p.data.slice(p.at + q[2], p.at + q[2] + q[3]));
        return { pitch: q[0], buf, off: startOf(buf), kind: p.kind, gain: q[1] };
      })().then((n) => { notes.set(key, n); return n; }, (e) => { notes.delete(key); throw e; }));
    }
    const n = await notes.get(key);
    if (n.kind === 'sus' && x.dur > n.buf.duration - n.off - .3) hold(ac, n);
    return n;
  }
  return {
    async load(list, digital, still = () => true) {
      const seen = new Map();
      for (const x of list) { const w = find(x, digital), k = (w.key || w.file + ':' + w.midi), o = seen.get(k); if (!o) seen.set(k, { ...x }); else o.dur = Math.max(o.dur || 0, x.dur || 0); }
      const all = [...seen.values()];
      // a few at a time: the first notes come first, and the page stays quick
      let i = 0;
      const lane = async () => { while (i < all.length && still()) { const x = all[i++]; try { await one(x, digital); } catch { /* that note stays silent */ } } };
      await Promise.all(Array.from({ length: 6 }, lane));
    },
    get(x, digital) {
      const w = find(x, digital);
      let n = null;
      if (w.digital) n = notes.get(w.key);
      else { // the nearest of those decoded
        let bd = 13;
        for (const [k, v] of notes) if (v.buf && k.startsWith(w.file + ':')) { const d = Math.abs(v.pitch - w.midi); if (d < bd) { bd = d; n = v; } }
      }
      if (!n?.buf) return null;
      return { ...n, ins: w.ins, rate: w.rate * (w.ins === 'drums' ? 1 : 2 ** ((x.midi - n.pitch) / 12)) };
    },
    /** The files that did not come are asked again (a new Play). */
    retry() { offline.clear(); },
    /** Lets go of the notes decoded for other scores, when there are many. */
    tidy(max = 260) { if (notes.size > max) for (const [k, v] of notes) { if (notes.size <= max / 2) break; if (v.buf) notes.delete(k); } },
  };
}
