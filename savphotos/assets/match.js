/**
 * Who each face is, decided in this browser. faces.js finds the faces of a photo and what each looks like (128 numbers,
 * the fingerprint); here they are compared with the people of the account (the mean of each one's faces and the faces
 * chosen by hand), and the server only keeps what was decided (photos.faces.set, photos.faces.decide).
 *   loadModel(): the people of the account as matching needs them (photos.faces.model), with the look-alikes found here.
 *   matchPhotos(list, M): the faces of several photos decided together: first each one against the people already known,
 *     then the faces of nobody known grouped among themselves (one new person for each group, never twice in a photo).
 *   storePhotos(list, M): sends them, and keeps the model up to date with what was decided.
 *   relevel(), recheck(uids), redoubt(M), copiesFollow(ids, uid): the faces already kept, decided again here.
 * With Settings › Where faces are recognised: "device and server" (prefs recog = 'server', onDevice() false) the server
 * decides instead, as up to 1.2.10, and these are not used: the browser only finds the faces (faces.js).
 */
import { api } from './store.js';
import { prefs } from './account.js';

// How strict matching a face to a person is (Settings › Recognition precision: prefs 'match', auto unless chosen). Distances
// are euclidean between the 128 numbers of two faces.
//   same:   a face this close to a person (its mean, or a face confirmed by hand) is that person (look-alikes: 0.08 less)
//   margin: from 'ask' on, a second person nearer than this to the first one too: SavPhotos asks ("Who is this?"), or gives
//           the face to the nearest when neither has a name
//   ask:    a face nearer than this to one person is that person, even with another one near too
//   weak:   the only match a small or uncertain face gets (weakFace)
//   mean, refs (auto only): a mean made of many faces lies nearer to everybody, strangers too, and the nearest of many faces
//           chosen by hand is near a stranger more easily: with n faces the mean is measured as if 'same' were
//           mean * (1 - 1/sqrt(n)) less, with k faces chosen by hand those as if it were refs * log2(k) less
// 'loose' is what SavPhotos did up to 1.2.3, when it gave many faces to the wrong person.
export const LEVELS = {
  auto: { same: 0.47, margin: 0.07, ask: 0.32, weak: 0.36, mean: 0.04, refs: 0.008 },
  strictest: { same: 0.43, margin: 0.10, ask: 0.30, weak: 0.34 },
  strict: { same: 0.46, margin: 0.08, ask: 0.32, weak: 0.36 },
  balanced: { same: 0.49, margin: 0.06, ask: 0.34, weak: 0.38 },
  loose: { same: 0.52, margin: 0.05, ask: 0.36, weak: 0.40 },
};
const SURE = 0.40;        // this close: sure enough to count in the mean of the person (else it never drifts it); 0.06 under 'same' at most
const ALIKE = 0.42;       // two people whose means are this close look alike by themselves (twins): stricter, and it asks.
                          // The means of different people are much nearer than their faces: 0.58 marked half an account
const WEAK_SCORE = 750;   // a face found with less certainty than this (0..1000)…
const WEAK_SIZE = 350;    // …or smaller than this (1/10000 of the photo, both sides): its fingerprint is not reliable.
                          // It is never asked, never a new person; only a very near match ('weak' of the level) places it
const ALIKE_GAP = 0.10;   // a face of one of two look-alikes this close to the other too: SavPhotos asks
const COPY = 0.20;        // a face this near to one chosen by hand is the same picture (a copy, RAW+JPEG, a burst): it follows
const NOT_FACE = 0.40;    // this near to one said not to be a face: the same thing, found again
const NOT_PERSON = 0.45;  // this near to one said by hand not to be a person: never that person again
const MAX_PER_PHOTO = 40;
const MODEL_AGE = 2 * 60 * 1000; // the people are asked again after this long (names, merges and tags change them)
// the version of these rules: the questions asked before are looked at again once (redoubt)
export const RULES = 2;

/** 128 numbers <-> base64 of their 512 bytes (float32, little endian, as the server keeps them). */
export function vecOf(s) {
  if (typeof s !== 'string') return null;
  let bin;
  try { bin = atob(s); } catch { return null; }
  if (bin.length !== 512) return null;
  const u = new Uint8Array(512);
  for (let i = 0; i < 512; i++) u[i] = bin.charCodeAt(i);
  const v = new Float32Array(u.buffer);
  return v.every(Number.isFinite) ? v : null;
}
export function b64Of(v) {
  const u = new Uint8Array(Float32Array.from(v).buffer);
  let s = '';
  for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]);
  return btoa(s);
}
export function dist(a, b) {
  let s = 0;
  for (let i = 0; i < 128; i++) { const d = a[i] - b[i]; s += d * d; }
  return Math.sqrt(s);
}
/** A face whose fingerprint is not reliable: found with little certainty (s 0..1000), or small (w, h 0..10000). */
export const weakFace = (s, w, h) => s < WEAK_SCORE || (w < WEAK_SIZE && h < WEAK_SIZE);
const rulesNow = () => LEVELS[prefs().match] || LEVELS.auto;
/** Whether this browser decides who the faces are (Settings › Where faces are recognised: on this device, the default). */
export const onDevice = () => prefs().recog !== 'server';

// [share of a covered by b, intersection over union] of two boxes [x, y, w, h]
function cover(a, b) {
  const ix = Math.max(0, Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]));
  const iy = Math.max(0, Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]));
  const i = ix * iy;
  return [i / Math.max(1, a[2] * a[3]), i / Math.max(1, a[2] * a[3] + b[2] * b[3] - i)];
}

/**
 * The people of the account as matching needs them: {rules, people: Map uid -> {v, n, refs, alike: Set, named}, not: the
 * faces said not to be faces, notp: Map uid -> faces said not to be them, seen: the version of the rules its questions
 * were asked with}. Look-alikes are marked by hand (alike) or found here: among the people with a few faces (the largest
 * 150, to stay quick), means closer than ALIKE, one of the two with a name (between two without one there is nothing to ask).
 */
export async function loadModel() {
  const r = await api('photos.faces.model', undefined, {}, { bg: true });
  const people = new Map();
  for (const p of r.people || []) {
    const v = vecOf(p.v);
    if (v) people.set(p.id, { v, n: p.n | 0, refs: (p.refs || []).map(vecOf).filter(Boolean), alike: new Set(p.alike || []), named: !!p.named });
  }
  const big = [...people.keys()].filter((k) => people.get(k).n >= 5).sort((a, b) => people.get(b).n - people.get(a).n).slice(0, 150);
  for (let i = 0; i < big.length; i++) for (let j = i + 1; j < big.length; j++) {
    const a = people.get(big[i]), b = people.get(big[j]);
    if ((a.named || b.named) && dist(a.v, b.v) < ALIKE) { a.alike.add(big[j]); b.alike.add(big[i]); }
  }
  for (const p of people.values()) for (const k of [...p.alike]) if (!people.has(k)) p.alike.delete(k);
  const notp = new Map(Object.entries(r.notp || {}).map(([k, l]) => [k, l.map(vecOf).filter(Boolean)]));
  return { rules: rulesNow(), people, not: (r.not || []).map(vecOf).filter(Boolean), notp, seen: r.rules | 0, at: Date.now() };
}
/** The model again when it is old (or another precision was chosen meanwhile). */
export async function freshModel(M) {
  return !M || Date.now() - M.at > MODEL_AGE || M.rules !== rulesNow() ? loadModel() : M;
}

/**
 * How near a face is to each person (the mean, or the nearest face chosen by hand), the nearest first: [[uid, distance]].
 * With 'auto' the distances are stretched for a person with many faces or many chosen by hand (LEVELS: mean, refs), so
 * that they are all compared with the same 'same'.
 */
export function near(vec, people, r) {
  const out = [];
  for (const [pid, p] of people) {
    let km = 1, kr = 1;
    if (r.mean !== undefined) {
      km = r.same / (r.same - r.mean * (1 - 1 / Math.sqrt(Math.max(1, p.n || 1))));
      kr = r.same / (r.same - r.refs * Math.log2(Math.max(1, p.refs.length)));
    }
    let d = dist(vec, p.v) * km;
    for (const x of p.refs) { const e = dist(vec, x) * kr; if (e < d) d = e; }
    if (d < r.same + ALIKE_GAP) out.push([pid, d]);
  }
  return out.sort((a, b) => a[1] - b[1]);
}

/**
 * Who a face is, among the people not already in the same photo (taken: one person is never twice in a photo, the
 * strongest help with twins photographed together): {person: uid or null (somebody new), doubt: [uids] when it may be
 * more than one of them (then SavPhotos asks), sure: counts in the mean, none: too poor a face to say}.
 */
export function decide(list, people, taken, weak, r) {
  const nr = list.filter((c) => !taken.has(c[0]));
  const same = r.same;
  // a small or uncertain face: only a very near match places it; never asked, never somebody new (none: nobody's)
  if (weak) return nr.length && nr[0][1] < r.weak ? { person: nr[0][0], doubt: null, sure: false } : { person: null, doubt: null, sure: false, none: true };
  if (!nr.length) return { person: null, doubt: null, sure: true };
  const [p1, d1] = nr[0];
  const alike = people.get(p1)?.alike || new Set();
  const limit = alike.size ? same - 0.08 : same;
  // asked only about people with a name (or "Me"): between people without one, the nearest (they can be merged later)
  const ask = (ids) => (ids.some((id) => people.get(id)?.named) ? { person: null, doubt: ids, sure: false } : { person: p1, doubt: null, sure: false });
  // one of two look-alikes, and the other is near too: ask
  const twins = nr.filter((c) => c[0] !== p1 && alike.has(c[0]) && c[1] < d1 + ALIKE_GAP);
  if (alike.size && d1 < same && twins.length) return ask([p1, ...twins.slice(0, 3).map((c) => c[0])]);
  // near enough for anyone else, but this person looks like somebody: not decided alone, asked ("Is this Luca?")
  if (alike.size && d1 >= limit && d1 < same) return ask([p1]);
  if (d1 >= limit) return { person: null, doubt: null, sure: true };
  // two people almost as near (and not very near to the first): ask
  if (nr[1] && d1 >= r.ask && nr[1][1] < same && nr[1][1] - d1 < r.margin) return ask([p1, nr[1][0]]);
  return { person: p1, doubt: null, sure: d1 < Math.min(SURE, same - 0.06) && !alike.size };
}

/**
 * The faces of one photo, together: the nearest match is decided first, then the others without the people already
 * taken. known: the people of faces in it chosen by hand (kept). For each face (same order), decide().
 */
export function photoDecide(vecs, people, known, weak, r) {
  const nears = vecs.map((v) => near(v, people, r));
  const order = vecs.map((_, i) => i).sort((a, b) => (nears[a][0]?.[1] ?? 9) - (nears[b][0]?.[1] ?? 9));
  const taken = new Set(known);
  const out = [];
  for (const k of order) {
    out[k] = decide(nears[k], people, taken, !!weak[k], r);
    if (out[k].person) taken.add(out[k].person);
  }
  return out;
}

/**
 * The faces found in several photos, decided together. list: [{x (the photo: id, v), faces: [{b, s, d, c}] as faces.js
 * finds them, hand: [{f: face id, p: person uid | null, b: [x, y, w, h] 0..10000}] (the faces chosen by hand, kept),
 * off: [[x, y, w, h]] (tags taken away there by hand)}]. Each photo gets .send: the faces to keep, {b, s, d, c} with either
 * hand (a face chosen by hand found again: it takes the new box and picture, the person stays) or p (a person's uid, '+k'
 * for a new person of this batch, null), sure, doubt ([uids]: SavPhotos asks). Returns the new people: Map '+k' -> {v, n}.
 */
export function matchPhotos(list, M) {
  const r = M.rules;
  const loose = []; // the faces of nobody known, of all the photos
  for (const [pi, P] of list.entries()) {
    P.send = [];
    // first what each face is (read and checked), then who: all the faces of the photo together
    const all = [];
    for (const f of (P.faces || []).slice(0, MAX_PER_PHOTO)) {
      if (!Array.isArray(f?.b) || f.b.length !== 4) continue;
      const vec = vecOf(f.d);
      if (!vec) continue;
      if (M.not.some((v) => dist(vec, v) < NOT_FACE)) continue; // said not to be a person
      const box = f.b.map((v) => Math.max(0, Math.min(10000, Math.round(Number(v) * 10000))));
      if (box[2] < 50 || box[3] < 50) continue;
      all.push({ f, vec, box, s: Math.max(0, Math.min(1000, Math.round((Number(f.s) || 0) * 1000))) });
    }
    // a face chosen by hand found again: it takes the new box and picture (the person stays). One that held two heads (a box
    // made before they were told apart: its picture shows both) keeps the one most like its person; the other head becomes
    // a face of its own
    const hand = (P.hand || []).map((m) => ({ ...m }));
    const used = new Map(); // face index -> true (taken by a face chosen by hand), false (a head set free from one)
    for (const m of hand) {
      const inn = [];
      all.forEach((f, i) => { if (used.has(i)) return; const [share, iou] = cover(f.box, m.b); if (share > 0.6 || iou > 0.4) inn.push([i, iou]); });
      if (!inn.length) continue;
      const pv = m.p ? M.people.get(m.p)?.v : null;
      let pick = inn[0];
      for (const c of inn) if (pv ? dist(all[c[0]].vec, pv) < dist(all[pick[0]].vec, pv) : c[1] > pick[1]) pick = c;
      const f = all[pick[0]];
      P.send.push({ ...f.f, hand: m.f });
      used.set(pick[0], true);
      if (inn.length > 1) for (const c of inn) if (c !== pick) used.set(c[0], false); // the other head: free
      m.b = f.box;
    }
    const ok = all.filter((f, i) => {
      if (used.get(i) === true) return false;
      if (!used.has(i) && hand.some((m) => cover(f.box, m.b)[1] > 0.4)) return false; // the same face as one chosen by hand
      return !(P.off || []).some((b) => cover(f.box, b)[1] > 0.4); // a tag taken away there by hand
    });
    const known = hand.filter((m) => m.p).map((m) => m.p);
    photoDecide(ok.map((f) => f.vec), M.people, known, ok.map((f) => weakFace(f.s, f.box[2], f.box[3])), r).forEach((d, i) => {
      const f = ok[i];
      let { person, doubt, sure, none } = d;
      // a face like one said by hand not to be this person: never them again (nobody's, until it is named)
      if (person && M.notp.get(person)?.some((v) => dist(f.vec, v) < NOT_PERSON)) { person = null; doubt = null; sure = false; none = true; }
      if (doubt || none) person = null; // SavPhotos asks: nobody's until the answer; or a face too poor to say
      const out = { ...f.f, p: person, sure: !!sure, doubt: doubt || null };
      P.send.push(out);
      if (!person && !doubt && !none) loose.push({ pi, f, out });
    });
  }
  // the faces of nobody known, of all the photos together: grouped, the surest faces first, each near enough to a group (and
  // not in a photo it already has) joining the nearest one; every group is one new person
  const groups = [];
  loose.sort((a, b) => b.f.s - a.f.s);
  for (const c of loose) {
    let best = null, bd = r.same;
    for (const g of groups) {
      if (g.photos.has(c.pi)) continue;
      const d = dist(c.f.vec, g.v);
      if (d < bd) { bd = d; best = g; }
    }
    if (!best) {
      best = { key: '+' + groups.length, v: Float32Array.from(c.f.vec), sum: Float32Array.from(c.f.vec), n: 0, photos: new Set() };
      groups.push(best);
      c.out.sure = true;
    } else {
      c.out.sure = bd < Math.min(SURE, r.same - 0.06);
    }
    if (best.n) { for (let i = 0; i < 128; i++) best.sum[i] += c.f.vec[i]; best.v = best.sum.map((x) => x / (best.n + 1)); }
    best.n++;
    best.photos.add(c.pi);
    c.out.p = best.key;
  }
  return new Map(groups.map((g) => [g.key, { v: g.v, n: g.n }]));
}

/**
 * The photos decided by matchPhotos() kept by the server, a few at a time; the model learns what was decided (a sure face
 * moves the mean of its person, a new person is known from now on). Returns {[photo id]: faces kept | 'stale' | 'skip'}.
 */
export async function storePhotos(list, fresh, M) {
  const uid = new Map(); // '+k' -> the uid the server gave
  const out = {};
  for (let i = 0; i < list.length; i += 6) {
    const part = list.slice(i, i + 6);
    const need = {};
    const photos = part.map((P) => ({
      id: P.x.id, v: P.x.v,
      faces: P.send.map((f) => {
        if (f.hand) return { b: f.b, s: f.s, d: f.d, c: f.c, hand: f.hand };
        let p = f.p;
        if (p && p[0] === '+') { if (uid.has(p)) p = uid.get(p); else need[p] = b64Of(fresh.get(p).v); }
        return { b: f.b, s: f.s, d: f.d, c: f.c, p, sure: f.sure, doubt: f.doubt };
      }),
    }));
    const r = await api('photos.faces.set', { photos, fresh: need }, {}, { bg: true });
    for (const [k, u] of Object.entries(r.fresh || {})) uid.set(k, u);
    Object.assign(out, r.photos || {});
  }
  // what the model learns (as the server will have it: only a face it is sure of moves the mean)
  for (const P of list) {
    if (typeof out[P.x.id] !== 'number') continue;
    for (const f of P.send) {
      if (f.hand || !f.p || f.p[0] === '+') continue;
      const p = M.people.get(f.p);
      if (!p) continue;
      if (f.sure) { const v = vecOf(f.d); if (v) p.v = p.v.map((a, i) => (a * p.n + v[i]) / (p.n + 1)); }
      p.n++;
    }
  }
  for (const [k, g] of fresh) if (uid.has(k)) M.people.set(uid.get(k), { v: g.v, n: g.n, refs: [], alike: new Set(), named: false });
  return out;
}

/** Faces kept, as photos.faces.list gives them, a page at a time: {faces: [{id, n, p, d, s, w, h, m, q}], ctx, next}. */
async function* pages(query) {
  let after = 0;
  for (;;) {
    const r = await api('photos.faces.list', undefined, { ...query, after }, { bg: true });
    yield r;
    if (!r.next) return;
    after = r.next;
  }
}
// the changes decided ([{id, p, sure, doubt}], new people '+k' with fresh: Map '+k' -> vec) kept by the server
async function send(changes, fresh, extra = {}) {
  let out = { fresh: {} };
  for (let i = 0; i < changes.length || (i === 0 && extra.rules); i += 300) {
    const part = changes.slice(i, i + 300);
    const need = {};
    for (const c of part) if (c.p && c.p[0] === '+') { if (out.fresh[c.p]) c.p = out.fresh[c.p]; else need[c.p] = b64Of(fresh.get(c.p)); }
    const r = await api('photos.faces.decide', { changes: part, fresh: need, ...(i + 300 >= changes.length ? extra : {}) });
    Object.assign(out.fresh, r.fresh || {});
    out = { ...r, fresh: out.fresh };
  }
  return out;
}

/**
 * The faces SavPhotos put by itself on people with a name (or "Me") looked at again with the precision chosen now
 * (Settings › Recognition precision): one no longer near enough to its person is decided again among all the people
 * (another person, a question "Who is this?", somebody new without a name, or nobody's for a poor face). Faces chosen by
 * hand stay. onPage({moved, asked}) after each part. {moved, asked, doubts}.
 */
export async function relevel(onPage) {
  if (!onDevice()) {
    // with "device and server": the server does it, a part at a time
    let after = 0, moved = 0, asked = 0, doubts;
    for (;;) {
      const r = await api('photos.faces.relevel', { after });
      moved += r.moved || 0; asked += r.asked || 0; after = r.after; doubts = r.doubts;
      onPage?.({ moved, asked });
      if (r.done) return { moved, asked, doubts };
    }
  }
  const M = await loadModel();
  const r = M.rules;
  let moved = 0, asked = 0, doubts, made = 0;
  const fresh = new Map();
  for await (const pg of pages({ mode: 'named' })) {
    const changes = [];
    for (const f of pg.faces) {
      const vec = vecOf(f.d);
      const own = M.people.get(f.p);
      if (!vec || !own) continue;
      const weak = weakFace(f.s, f.w, f.h);
      // still near enough to its own person (measured as decide() would): it stays, quickly
      const mine = near(vec, new Map([[f.p, own]]), r);
      const limit = weak ? r.weak : own.alike.size ? r.same - 0.08 : r.same;
      if (mine.length && mine[0][1] < limit) continue;
      // the people of the other faces of the photo: one person is never twice in a photo
      const taken = new Set((pg.ctx[f.n] || []).filter((o) => o[0] !== f.id && o[1]).map((o) => o[1]));
      const d = decide(near(vec, M.people, r), M.people, taken, weak, r);
      if (!d.doubt && d.person === f.p) continue;
      if (d.doubt) { changes.push({ id: f.id, p: null, sure: false, doubt: d.doubt }); asked++; }
      else if (d.none) changes.push({ id: f.id, p: null, sure: false, doubt: null });
      else if (d.person) changes.push({ id: f.id, p: d.person, sure: d.sure, doubt: null });
      else {
        const k = '+' + made++;
        fresh.set(k, vec);
        M.people.set(k, { v: vec, n: 1, refs: [], alike: new Set(), named: false });
        changes.push({ id: f.id, p: k, sure: true, doubt: null });
      }
      moved++;
    }
    if (changes.length) {
      const x = await send(changes, fresh);
      doubts = x.doubts;
      // the new people known by their uid from now on (later faces may join them)
      for (const [k, u] of Object.entries(x.fresh)) { const p = M.people.get(k); if (p) { M.people.delete(k); M.people.set(u, p); } fresh.delete(k); }
    }
    onPage?.({ moved, asked });
  }
  return { moved, asked, doubts };
}

/**
 * The faces SavPhotos placed by itself among these people (uids) looked at again (after two were marked as looking alike,
 * or asked from a person): the doubtful ones are asked ("Who is this?"), the others stay. How many are now asked.
 */
export async function recheck(uids) {
  if (!uids.length) return 0;
  // with "device and server": the server looks again at the first person and its look-alikes (the others given here)
  if (!onDevice()) return (await api('photos.person.recheck', { id: uids[0] })).asked || 0;
  const M = await loadModel();
  const r = M.rules;
  const mine = new Set(uids);
  let asked = 0;
  const changes = [];
  const fresh = new Map();
  for await (const pg of pages({ mode: 'people', ids: uids.join(',') })) {
    const byNode = new Map();
    for (const f of pg.faces) { const v = vecOf(f.d); if (v) { if (!byNode.has(f.n)) byNode.set(f.n, []); byNode.get(f.n).push({ ...f, vec: v }); } }
    for (const [node, faces] of byNode) {
      const known = (pg.ctx[node] || []).filter((o) => o[2] && o[1]).map((o) => o[1]);
      photoDecide(faces.map((f) => f.vec), M.people, known, faces.map((f) => weakFace(f.s, f.w, f.h)), r).forEach((d, i) => {
        const f = faces[i];
        if (d.doubt) { changes.push({ id: f.id, p: null, sure: false, doubt: d.doubt }); asked++; }
        else if (d.none) changes.push({ id: f.id, p: null, sure: false, doubt: null }); // too poor a face to say who it is
        else if (d.person && d.person !== f.p) changes.push({ id: f.id, p: d.person, sure: d.sure, doubt: null });
        else if (!d.person && !mine.has(f.p)) { fresh.set('+' + f.id, f.vec); changes.push({ id: f.id, p: '+' + f.id, sure: true, doubt: null }); }
        else changes.push({ id: f.id, p: f.p, sure: !!(d.sure && d.person === f.p), doubt: null });
      });
    }
  }
  if (changes.length) await send(changes, fresh);
  return asked;
}

/**
 * The questions asked before the rules of now (RULES), once for each account: each face asked about is decided again, and
 * asked only if it still has to be.
 */
export async function redoubt(M) {
  if (M.seen >= RULES) return;
  const r = M.rules;
  const changes = [];
  const fresh = new Map();
  for await (const pg of pages({ mode: 'doubts' })) {
    const byNode = new Map();
    for (const f of pg.faces) { const v = vecOf(f.d); if (v) { if (!byNode.has(f.n)) byNode.set(f.n, []); byNode.get(f.n).push({ ...f, vec: v }); } }
    for (const [node, faces] of byNode) {
      const known = (pg.ctx[node] || []).filter((o) => !o[3] && o[1]).map((o) => o[1]);
      photoDecide(faces.map((f) => f.vec), M.people, known, faces.map((f) => weakFace(f.s, f.w, f.h)), r).forEach((d, i) => {
        const f = faces[i];
        if (d.doubt) { changes.push({ id: f.id, p: null, sure: false, doubt: d.doubt }); return; }
        let p = d.person;
        if (!p && !d.none) { p = '+' + f.id; fresh.set(p, f.vec); }
        changes.push({ id: f.id, p, sure: !!d.sure, doubt: null });
      });
    }
  }
  await send(changes, fresh, { rules: RULES });
  M.seen = RULES;
}

/**
 * The same face in other photos (copies, RAW+JPEG, bursts: nearer than COPY to one of these, just chosen by hand for the
 * person uid) placed by itself in a person without a name, or asked about: follows the answer. How many followed.
 */
const seenVec = new Map(); // face id -> its fingerprint (a face SavPhotos placed by itself never changes it)
export async function copiesFollow(ids, uid) {
  if (!ids?.length || !uid) return 0;
  const vecs = async (list) => {
    const miss = list.filter((id) => !seenVec.has(id));
    for (let i = 0; i < miss.length; i += 1000) {
      const r = await api('photos.faces.list', undefined, { mode: 'ids', ids: miss.slice(i, i + 1000).join(',') }, { bg: true });
      for (const f of r.faces) { const v = vecOf(f.d); if (v) seenVec.set(f.id, v); }
    }
  };
  // the faces chosen now (chosen by hand: their fingerprint may change, so always asked)
  const r0 = await api('photos.faces.list', undefined, { mode: 'ids', ids: ids.slice(0, 1000).join(',') }, { bg: true });
  const mine = r0.faces.map((f) => vecOf(f.d)).filter(Boolean);
  if (!mine.length) return 0;
  const changes = [];
  let taken = null;
  for await (const pg of pages({ mode: 'copies', person: uid })) {
    taken ??= new Set(pg.taken || []); // the photos where the person already is: never twice in a photo
    await vecs(pg.faces.map((f) => f.id));
    for (const f of pg.faces) {
      const v = seenVec.get(f.id);
      if (!v || taken.has(f.n) || !mine.some((m) => dist(v, m) < COPY)) continue;
      taken.add(f.n);
      changes.push({ id: f.id, p: uid, sure: true, doubt: null });
    }
  }
  if (changes.length) await send(changes, new Map());
  return changes.length;
}

/**
 * photos.face.assign (these faces are a person, by hand), then their copies in other photos follow, in the background (with
 * "device and server" the server makes them follow itself).
 */
export async function assignFaces(body) {
  const r = await api('photos.face.assign', body);
  if (onDevice() && r.person?.id && body.ids?.length) copiesFollow(body.ids, r.person.id).catch((e) => console.warn('faces', e));
  return r;
}
