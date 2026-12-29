/**
 * A score as a Standard MIDI File (type 1): a track of tempo, then one track for each part with its instrument (General
 * MIDI program) and channel; the drum set on channel 10. The notes are the ones the player plays (play.js: repeats,
 * endings, jumps, dynamics, ties), so the file sounds as SavScores does.
 */
import { schedule } from './play.js';
import { partsOn } from './model.js';

const PPQ = 480;
const vlq = (n) => { const out = [n & 0x7f]; while ((n >>= 7)) out.unshift((n & 0x7f) | 0x80); return out; };
const str = (s) => [...new TextEncoder().encode(s)];
const u32 = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
function chunk(type, data) { return [...str(type), ...u32(data.length), ...data]; }
function track(events) {
  events.sort((a, b) => a.tick - b.tick || a.order - b.order);
  const out = [];
  let last = 0;
  for (const e of events) { out.push(...vlq(Math.max(0, e.tick - last)), ...e.bytes); last = Math.max(last, e.tick); }
  out.push(0, 0xff, 0x2f, 0);
  return chunk('MTrk', out);
}

export function toMidi(score) {
  // the times in seconds become ticks at a fixed tempo of 120, so changes of tempo are already in the times
  const s = schedule(score), bpm = 120, tps = (PPQ * bpm) / 60;
  const tick = (t) => Math.round(t * tps);
  const on = partsOn(score.settings);
  const head = chunk('MThd', [0, 1, 0, on.length + 1, (PPQ >> 8) & 255, PPQ & 255]);
  const mpq = Math.round(60000000 / bpm);
  const meta = [{ tick: 0, order: 0, bytes: [0xff, 0x51, 3, (mpq >> 16) & 255, (mpq >> 8) & 255, mpq & 255] }, { tick: 0, order: 0, bytes: [0xff, 0x03, ...vlq(str(score.title || 'SavScores').length), ...str(score.title || 'SavScores')] }];
  const tracks = [track(meta)];
  on.forEach((p) => {
    const mine = s.notes.filter((n) => n.part === p.id);
    const ch = mine[0]?.ch ?? 0, program = mine[0]?.program ?? 0, name = p.name || p.ins;
    const ev = [{ tick: 0, order: 0, bytes: [0xff, 0x03, ...vlq(str(name).length), ...str(name)] }];
    if (ch !== 9) ev.push({ tick: 0, order: 1, bytes: [0xc0 | ch, program & 127] });
    ev.push({ tick: 0, order: 1, bytes: [0xb0 | ch, 7, Math.round((p.vol ?? .8) * 127)] });
    for (const n of mine) {
      const a = tick(n.t), b = Math.max(a + 1, tick(n.t + n.dur)), vel = Math.max(1, Math.min(127, Math.round(n.vel * 127))), key = Math.max(0, Math.min(127, n.midi));
      ev.push({ tick: a, order: 3, bytes: [0x90 | ch, key, vel] }, { tick: b, order: 2, bytes: [0x80 | ch, key, 0] });
    }
    tracks.push(track(ev));
  });
  return new Blob([new Uint8Array([...head, ...tracks.flat()])], { type: 'audio/midi' });
}
