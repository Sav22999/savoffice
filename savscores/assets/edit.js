/**
 * Changes to a score that do not need the screen: writing an event at a point of a voice (what was there is cut, the rest
 * becomes rests, what goes past the barline continues tied in the next measure), tuplets, durations, a new time signature
 * that pours the music into measures of the new length, measures added and taken away, pitches.
 *
 * They work on the list of measures (items with t: 'm', in order) and give back measures as new objects: the editor turns
 * them into changes of its history.
 */
import { CLEF_MID, WHOLE, clone, emptyMeasure, keyAlters, measureTicks, plainTicks, restEvent, spell, staffKeys, ticksOf, uid, walk, midiOf } from './model.js';

/** Durations that fill [from, to) of a measure (or of a tuplet, in its own ticks): {d, dt}. Rests never dotted; notes may be. */
export function fill(from, to, dots = false) {
  const out = [];
  let p = from;
  while (p < to - .5) {
    let d = 1;
    for (; d <= 64; d *= 2) { const L = WHOLE / d; if (p % L === 0 && p + L <= to) break; }
    if (d > 64) break;
    const L = WHOLE / d;
    if (dots && d < 64 && p + L * 1.5 <= to && p % (L * 2) === 0) { out.push({ d, dt: 1 }); p += L * 1.5; continue; }
    out.push({ d });
    p += L;
  }
  return out;
}

// the beat of a compound measure (6/8: a dotted quarter) while write() works in it: the rests it leaves follow the beats
// (8th 8th 8th | dotted quarter, not 8th quarter quarter, which hides the second beat). 0 elsewhere: powers of two do it
let BEAT = 0;
const compoundBeat = (ts) => (ts && ts[1] >= 8 && ts[0] > 3 && ts[0] % 3 === 0 ? (3 * WHOLE) / ts[1] : 0);
/** The rests that fill [from, to): by the beats of a compound measure, a whole beat as one dotted rest. */
function restFill(from, to, ratio) {
  if (!BEAT || ratio) return fill(from, to);
  const out = [];
  let p = from;
  while (p < to - .5) {
    const next = Math.min(to, (Math.floor(p / BEAT) + 1) * BEAT);
    if (p % BEAT === 0 && next - p === BEAT) out.push({ d: WHOLE / (BEAT / 1.5), dt: 1 });
    else out.push(...fill(p, next));
    p = next;
  }
  return out;
}
const tickLen = (e, len) => (e.d ? ticksOf(e) : len);
const withoutUndef = (e) => { for (const k of Object.keys(e)) if (e[k] === undefined) delete e[k]; return e; };

/** The pieces of an event cut to [from, to): the first keeps it (id, words), the others are tied copies; rests stay rests. */
function pieces(e, from, to, ratio = null) {
  const ds = e.r ? restFill(from, to, ratio) : fill(from, to, true);
  return ds.map((x, j) => {
    if (e.r) return restEvent(x.d, { ...(x.dt ? { dt: x.dt } : {}), ...(ratio ? { tp: ratio } : {}), ...(e.hid ? { hid: 1 } : {}) });
    const base = j === 0 ? { ...e } : { id: uid(), n: e.n };
    return withoutUndef({ ...base, id: j === 0 ? e.id : base.id, d: x.d, dt: x.dt, tp: ratio || undefined, n: e.n.map((n) => withoutUndef({ ...n, ti: j < ds.length - 1 ? 1 : undefined })) });
  });
}
/** Rests for [from, to). */
const rests = (from, to, ratio = null, hid = false) => restFill(from, to, ratio).map((x) => restEvent(x.d, { ...(x.dt ? { dt: x.dt } : {}), ...(ratio ? { tp: ratio } : {}), ...(hid ? { hid: 1 } : {}) }));

/** The full timeline of a voice (an empty voice 2 is made of hidden rests to write into). */
function timelineOf(voice, len, v) {
  let list = voice && voice.length ? voice : rests(0, len, null, v > 0);
  if (list.length === 1 && list[0].d === 0) list = rests(0, len, null, !!list[0].hid);
  let at = 0;
  return list.map((e) => { const l = tickLen(e, len); const x = { e, at, len: l }; at += l; return x; });
}

/**
 * Writes into one voice of one measure, at tick a, an event made by make(d, dt, ratio) that lasts L ticks (never past len).
 * Inside a tuplet the event takes its place in the tuplet. Returns {voice, id, end} (end: the tick where it ends).
 */
export function writeInMeasure(voice, len, v, a, L, make, nominal = L) {
  const tl = timelineOf(voice, len, v);
  const at = tl.find((x) => x.at <= a && x.at + x.len > a);
  // inside a tuplet: its own time (n in the time of m), the event as long as asked in that time
  if (at?.e.tp) {
    const tp = at.e.tp, gid = tp[2], grp = tl.filter((x) => x.e.tp?.[2] === gid && x.e.tp[0] === tp[0]);
    const gs = grp[0].at, ge = grp[grp.length - 1].at + grp[grp.length - 1].len, k = tp[0] / tp[1];
    const inner = grp.map((x) => ({ e: x.e, at: Math.round((x.at - gs) * k), len: Math.round(x.len * k) }));
    const gl = Math.round((ge - gs) * k), na = Math.round((a - gs) * k), nl = Math.min(nominal, gl - na);
    const r = rewrite(inner, gl, na, nl, (d, dt) => make(d, dt, tp), tp);
    const out = [...tl.filter((x) => x.at < gs).map((x) => x.e), ...r.list, ...tl.filter((x) => x.at >= ge).map((x) => x.e)];
    return { voice: out, id: r.id, end: gs + Math.round((na + nl) / k), inTuplet: true };
  }
  const b = Math.min(len, a + L);
  // a tuplet that the new event covers in part goes as a whole (rests where the event is not)
  let list = tl;
  const touched = new Set(tl.filter((x) => x.e.tp && x.at < b && x.at + x.len > a).map((x) => x.e.tp[2]));
  if (touched.size) {
    list = [];
    for (const x of tl) {
      if (!x.e.tp || !touched.has(x.e.tp[2])) { list.push(x); continue; }
      const last = list[list.length - 1];
      if (last?.grp === x.e.tp[2]) last.len += x.len;
      else list.push({ e: restEvent(4), at: x.at, len: x.len, grp: x.e.tp[2], fake: true });
    }
  }
  const r = rewrite(list, len, a, b - a, (d, dt) => make(d, dt, null), null);
  return { voice: r.list, id: r.id, end: b };
}

/** The common part: a timeline [{e, at, len}] of total length len, [a, a + l) replaced by the new event. */
function rewrite(tl, len, a, l, make, ratio) {
  const b = a + l, out = [];
  let id = null;
  for (const x of tl) {
    const xa = x.at, xb = x.at + x.len;
    if (xb <= a) { out.push(...(x.fake ? rests(xa, xb) : [x.e])); continue; }
    if (xa >= b) {
      if (id === null) { out.push(...newEvents()); }
      out.push(...(x.fake ? rests(xa, xb) : [x.e]));
      continue;
    }
    if (xa < a) out.push(...(x.fake ? rests(xa, a) : pieces(x.e, xa, a, ratio)));
    if (id === null) out.push(...newEvents());
    if (xb > b) out.push(...rests(b, xb, ratio, !!x.e.hid));
  }
  if (id === null) out.push(...newEvents());
  return { list: out, id };
  function newEvents() {
    // as long as asked: one event when its duration exists, else tied pieces
    const ds = fillExact(a, b);
    const list = ds.map((x, j) => {
      const e = make(x.d, x.dt);
      if (j > 0) e.id = uid();
      if (j > 0) { delete e.lyr; delete e.ch; delete e.dyn; delete e.tx; delete e.art; }
      if (!e.r && j < ds.length - 1) e.n = e.n.map((n) => ({ ...n, ti: 1 }));
      return e;
    });
    id = list[0]?.id || '';
    return list;
  }
}
/** [a, b) as one duration (with dots) when it can be, else as pieces. */
function fillExact(a, b) {
  const l = b - a;
  for (const d of [1, 2, 4, 8, 16, 32, 64]) for (const dt of [0, 1, 2]) if (plainTicks(d, dt) === l) return [{ d, dt }];
  return fill(a, b, true);
}

// ------------------------------------------------------------------ writing across measures

/**
 * Writes an event in voice v of staff sk at measure mi, tick a, lasting L ticks; past the barline it goes on tied in the
 * next measures (added at the end when there are none). spec: {notes: [{s, a}] | null (a rest), d, dt, extra: {…}}
 * Returns {measures: the new list, changed: Set of indices, id: the first event, next: {mi, at}, added: n}.
 */
export function write(measures, settings, mi, sk, v, a, L, spec) {
  const list = measures.slice(), changed = new Set();
  let info = walk(list, settings), m = mi, at = a, left = L, first = null, added = 0;
  while (left > 0) {
    if (m >= list.length) { list.push(emptyMeasure(settings)); added++; info = walk(list, settings); }
    const w = info[m], len = w.len, take = Math.min(left, len - at);
    if (take <= 0) { m++; at = 0; continue; }
    const cur = list[m], vs = (cur.s?.[sk] || [[restEvent(0)]]).slice();
    const isFirst = first === null, more = left - take > 0;
    const make = (d, dt, ratio) => withoutUndef({
      id: uid(), d, dt: dt || undefined, ...(ratio ? { tp: ratio } : {}),
      ...(spec.notes ? { n: spec.notes.map((n) => withoutUndef({ ...n, ti: more ? 1 : n.ti })) } : { r: 1 }),
      ...(isFirst ? spec.extra || {} : {}),
    });
    BEAT = compoundBeat(w.ts);
    const r = writeInMeasure(vs[v], len, v, at, take, make, left);
    BEAT = 0;
    vs[v] = r.voice;
    while (vs.length <= v) vs.push([]);
    list[m] = { ...cur, s: { ...cur.s, [sk]: tidy(vs, len, !spec.notes) } }; // a rest written stays as written
    changed.add(m);
    if (isFirst) first = r.id;
    if (r.inTuplet) { at = r.end; left = 0; } // inside a tuplet: it ends there, at the latest with the tuplet
    else { left -= r.end - at; at = r.end; }
    if (at >= len) { m++; at = 0; }
  }
  return { measures: list, changed, id: first, next: { mi: m, at }, added };
}
/**
 * The voices of a staff tidied: voice 2 gone when it holds only rests, voice 1 a whole rest when empty. keep: rests were
 * written on purpose (Rest, 0, a rest of a length): they stay as written, in voice 1 and in voice 2 (its visible ones).
 */
export function tidy(vs, len, keep = false) {
  const out = vs.map((x) => x || []);
  const v1 = out[0];
  const plain = (e) => e.r && !e.dyn && !e.lyr && !e.ch && !e.tx;
  if (!v1.length || (!keep && v1.length > 0 && v1.every((e) => plain(e) && !e.tp))) out[0] = [v1.length === 1 && v1[0].d === 0 ? v1[0] : restEvent(0)];
  if (out[1] && out[1].every((e) => plain(e) && (!keep || e.hid))) out.length = 1;
  void len;
  return out;
}

/** Where the event e starts in its measure. */
export function startOf(voice, len, ei) {
  let at = 0;
  for (let i = 0; i < ei; i++) at += tickLen(voice[i], len);
  return at;
}

/** A tuplet of n in place of the event (n in the time of the nearest power of two below n): the first part keeps what it had. */
export function tuplet(measures, settings, mi, sk, v, ei, n) {
  const list = measures.slice(), info = walk(list, settings), len = info[mi].len, cur = list[mi];
  const vs = (cur.s?.[sk] || [[restEvent(0)]]).slice(), voice = timelineOf(vs[v], len, v).map((x) => x.e);
  const e = voice[ei];
  if (!e || e.tp) return null;
  const total = tickLen(e, len);
  let m = 1;
  while (m * 2 < n) m *= 2;
  if (n === 2) m = 3;
  // each part: total / m, as a duration
  const each = total / m, d = WHOLE / each;
  if (!Number.isInteger(d) || d > 64 || d < 1 || ![1, 2, 4, 8, 16, 32, 64].includes(d)) return null;
  const gid = uid().slice(1, 6), tp = [n, m, gid];
  const parts = Array.from({ length: n }, (_, j) => (j === 0 && !e.r ? withoutUndef({ ...e, d, dt: undefined, tp, n: e.n.map((x) => withoutUndef({ ...x, ti: undefined })) }) : restEvent(d, { tp })));
  const out = [...voice.slice(0, ei), ...parts, ...voice.slice(ei + 1)];
  vs[v] = out;
  list[mi] = { ...cur, s: { ...cur.s, [sk]: tidy(vs, len) } };
  return { measures: list, id: parts[0].id };
}

/** The event becomes a rest of the same length (in a tuplet, of the tuplet); a whole rest when the measure is all rests. */
export function toRest(measures, settings, mi, sk, v, eis) {
  const list = measures.slice(), info = walk(list, settings), len = info[mi].len, cur = list[mi];
  const vs = (cur.s?.[sk] || [[restEvent(0)]]).slice();
  const set = new Set(eis);
  vs[v] = (vs[v] || []).map((e, i) => (set.has(i) && !e.r ? withoutUndef({ id: e.id, d: e.d, dt: e.dt, r: 1, tp: e.tp, ...(v > 0 ? {} : {}) }) : e));
  list[mi] = { ...cur, s: { ...cur.s, [sk]: tidy(vs, len) } };
  return list;
}

// ------------------------------------------------------------------ time signatures: the music poured again

/**
 * A new time signature from measure mi (until the next one): the music of every voice goes on in measures of the new length,
 * notes cut at the barlines and tied. Measures are added when the music needs more of them.
 */
export function rebar(measures, settings, mi, ts, tsym) {
  let list = measures.slice();
  const info = walk(list, settings);
  let end = info.findIndex((w, i) => i > mi && w.m.ts);
  if (end < 0) end = list.length;
  const newLen = measureTicks(ts), keys = staffKeys(settings);
  // what each voice holds from mi to end, as one stream
  const streams = {};
  for (const sk of keys) {
    streams[sk] = [[], []];
    for (let i = mi; i < end; i++) {
      const len = info[i].len, vs = list[i].s?.[sk] || [[]];
      for (let v = 0; v < 2; v++) {
        const tl = timelineOf(vs[v] || [], len, v);
        for (const x of tl) {
          const last = streams[sk][v][streams[sk][v].length - 1];
          // a tuplet travels whole: it keeps its notes only when it fits in a measure
          if (x.e.tp && last?.grp && last.gid === x.e.tp[2] && last.m === i) { last.grp.push(x.e); last.len += x.len; }
          else if (x.e.tp) streams[sk][v].push({ grp: [x.e], gid: x.e.tp[2], m: i, len: x.len, e: restEvent(4) });
          else streams[sk][v].push({ e: x.e, len: x.len });
        }
      }
    }
  }
  const total = Math.max(0, ...keys.map((k) => streams[k][0].reduce((a, x) => a + x.len, 0)));
  const need = Math.max(1, Math.ceil(total / newLen - 1e-9));
  const have = end - mi;
  if (need > have) {
    const add = Array.from({ length: need - have }, () => emptyMeasure(settings));
    list = [...list.slice(0, end), ...add, ...list.slice(end)];
    end += need - have;
  }
  const firstM = { ...list[mi], ts: [...ts] };
  if (tsym) firstM.tsym = tsym; else delete firstM.tsym;
  delete firstM.pu;
  list[mi] = firstM;
  const out = {};
  for (const sk of keys) {
    out[sk] = [];
    for (let v = 0; v < 2; v++) {
      const ms = [];
      let cur = [], pos = 0;
      const push = (e) => { cur.push(e); };
      const nextM = () => { ms.push(cur); cur = []; pos = 0; };
      for (const x of streams[sk][v]) {
        let left = x.len, firstPiece = true;
        if (x.grp && x.len <= newLen - pos) { x.grp.forEach(push); pos += x.len; if (pos >= newLen) nextM(); continue; }
        while (left > 0) {
          const room = newLen - pos;
          if (room <= 0) { nextM(); continue; }
          const take = Math.min(room, left);
          if (take === x.len && !x.e.r && firstPiece) { push(x.e); }
          else {
            const e = x.e;
            const ps = e.r ? rests(pos, pos + take) : pieces({ ...e, n: e.n.map((n) => ({ ...n, ti: take < left ? 1 : n.ti })) }, pos, pos + take);
            if (!firstPiece) for (const p of ps) { p.id = uid(); delete p.lyr; delete p.ch; delete p.dyn; delete p.tx; delete p.art; }
            if (!e.r && take < left) ps[ps.length - 1].n = ps[ps.length - 1].n.map((n) => ({ ...n, ti: 1 }));
            ps.forEach(push);
          }
          pos += take; left -= take; firstPiece = false;
          if (pos >= newLen) nextM();
        }
      }
      if (cur.length) { ms.push(cur); }
      out[sk][v] = ms;
    }
  }
  for (let i = mi; i < end; i++) {
    const k = i - mi, s = {};
    for (const sk of keys) {
      const v1 = out[sk][0][k] || [], v2 = out[sk][1][k] || [];
      const p1 = v1.reduce((a, e) => a + tickLen(e, newLen), 0);
      const full1 = p1 < newLen ? [...v1, ...rests(p1, newLen)] : v1;
      const p2 = v2.reduce((a, e) => a + tickLen(e, newLen), 0);
      const full2 = v2.length ? (p2 < newLen ? [...v2, ...rests(p2, newLen, null, true)] : v2) : [];
      s[sk] = tidy(full2.length ? [full1, full2] : [full1], newLen);
    }
    list[i] = { ...list[i], s };
  }
  return list;
}

// ------------------------------------------------------------------ measures

export function insertMeasures(measures, settings, at, n = 1) {
  const add = Array.from({ length: n }, () => emptyMeasure(settings));
  // before the first one: the time signature, the key and the tempo of the beginning stay at the beginning
  if (at === 0 && n && measures.length) {
    const first = { ...measures[0] };
    for (const k of ['ts', 'tsym', 'key', 'tempo']) if (first[k] !== undefined) { add[0][k] = first[k]; delete first[k]; }
    return [...add, first, ...measures.slice(1)];
  }
  return [...measures.slice(0, at), ...add, ...measures.slice(at)];
}
/** Measures taken away: what they started (time signature, key, clefs) moves to the measure after them. */
export function removeMeasures(measures, settings, from, to) {
  if (to - from + 1 >= measures.length) return null;
  const gone = measures.slice(from, to + 1), list = [...measures.slice(0, from), ...measures.slice(to + 1)];
  const next = list[from];
  if (next) {
    const carry = {};
    for (const g of gone) { if (g.ts) { carry.ts = g.ts; carry.tsym = g.tsym; } if (g.key !== undefined) carry.key = g.key; if (g.clef) carry.clef = { ...(carry.clef || {}), ...g.clef }; if (g.tempo) carry.tempo = g.tempo; }
    const n = { ...next };
    if (carry.ts && !n.ts) { n.ts = carry.ts; if (carry.tsym) n.tsym = carry.tsym; }
    if (carry.key !== undefined && n.key === undefined) n.key = carry.key;
    if (carry.clef) n.clef = { ...carry.clef, ...(n.clef || {}) };
    if (carry.tempo && !n.tempo) n.tempo = carry.tempo;
    list[from] = n;
  }
  if (from === 0 && list[0] && !list[0].ts) list[0] = { ...list[0], ts: [4, 4] };
  return list;
}
/** Content of the measures from..to on the staves keys, to copy (events with new ids when pasted). */
export function copyRange(measures, from, to, keys) {
  return { kind: 'savscores-range', staves: keys.length, measures: measures.slice(from, to + 1).map((m) => keys.map((k) => clone(m.s?.[k] || [[restEvent(0)]]))) };
}
export function pasteRange(measures, settings, mi, keys, clip) {
  let list = measures.slice();
  const fresh = (vs) => vs.map((v) => v.map((e) => ({ ...clone(e), id: uid() })));
  clip.measures.forEach((stavesData, k) => {
    const i = mi + k;
    if (i >= list.length) list.push(emptyMeasure(settings));
    const s = { ...list[i].s };
    stavesData.forEach((vs, j) => { if (keys[j]) s[keys[j]] = fresh(vs); });
    list[i] = { ...list[i], s };
  });
  return list;
}

// ------------------------------------------------------------------ pitches

/** The step of a letter (0…6) as near as possible to the note before. */
export const nearest = (letter, prev) => { let best = null; for (let s = prev - 7; s <= prev + 7; s++) if (((s % 7) + 7) % 7 === letter && (best === null || Math.abs(s - prev) < Math.abs(best - prev))) best = s; return best; };
/** A semitone up or down, spelled with sharps going up and flats going down (in the key when it can be). */
export function semitone(n, up, key) {
  const m = midiOf(n) + (up ? 1 : -1);
  const ka = keyAlters(key);
  // the same letter when it stays within a sharp or a flat, else the next one in the key
  for (const s of [n.s, n.s + (up ? 1 : -1)]) { const base = midiOf({ s, a: 0 }), a = m - base; if (Math.abs(a) <= 1 && (a === ka[((s % 7) + 7) % 7] || a === 0 || (up ? a === 1 : a === -1))) { if (s === n.s && a === n.a) continue; return { ...n, s, a: a || undefined }; } }
  const sp = spell(m, up ? 1 : -1);
  return { ...n, s: sp.s, a: sp.a || undefined };
}
export const octave = (n, up) => ({ ...n, s: Math.max(0, Math.min(76, n.s + (up ? 7 : -7))) });
export const diatonic = (n, up, key) => { const s = n.s + (up ? 1 : -1); const a = keyAlters(key)[((s % 7) + 7) % 7]; return withoutUndef({ ...n, s, a: a || undefined }); };
export const midStep = (clef) => CLEF_MID[clef] ?? 34;
