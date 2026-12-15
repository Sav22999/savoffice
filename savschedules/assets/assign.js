/**
 * Kind "assign": everyone says, for each slot, whether they are available (2), could free themselves (1) or are not
 * available (nothing); then each person gets one slot of their own. This module finds the ways of doing it.
 *
 * The best solution is a minimum-cost assignment (Hungarian method). In order of importance it:
 *   1. places as many people as possible;
 *   2. forces as few people as possible into a slot they said they are not available for (only when forcing is allowed);
 *   3. uses as few "I could free myself" as possible;
 *   4. when someone must free themselves or be forced, it is preferably who answered last: answering first gives priority.
 * The other solutions come in order of cost from Murty's method (each one differs from the others in at least one person),
 * within a time budget, so that a large schedule never freezes the page.
 */

const BIG = Infinity; // a forbidden pair

/**
 * Minimum-cost assignment of n rows to m ≥ n columns (e-maxx Hungarian, O(n²m)). cost[i][j] ≥ BIG means forbidden.
 * Returns {cols: column of each row, cost} or null when there is no allowed assignment.
 */
function hungarian(cost, n, m) {
  const u = new Float64Array(n + 1), v = new Float64Array(m + 1), p = new Int32Array(m + 1), way = new Int32Array(m + 1);
  for (let i = 1; i <= n; i++) {
    p[0] = i;
    let j0 = 0;
    const minv = new Float64Array(m + 1).fill(Infinity), used = new Uint8Array(m + 1);
    do {
      used[j0] = 1;
      const i0 = p[j0], row = cost[i0 - 1];
      let delta = Infinity, j1 = 0;
      for (let j = 1; j <= m; j++) {
        if (used[j]) continue;
        const cur = row[j - 1] - u[i0] - v[j];
        if (cur < minv[j]) { minv[j] = cur; way[j] = j0; }
        if (minv[j] < delta) { delta = minv[j]; j1 = j; }
      }
      if (j1 === 0 || delta === Infinity) return null;
      for (let j = 0; j <= m; j++) {
        if (used[j]) { u[p[j]] += delta; v[j] -= delta; } else minv[j] -= delta;
      }
      j0 = j1;
    } while (p[j0] !== 0);
    do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0);
  }
  const cols = new Int32Array(n);
  for (let j = 1; j <= m; j++) if (p[j]) cols[p[j] - 1] = j - 1;
  let total = 0;
  for (let i = 0; i < n; i++) { const c = cost[i][cols[i]]; if (c >= BIG) return null; total += c; }
  return { cols, cost: total };
}

/**
 * people: [{id, choices: {optionId: 1|2}}] in the order they answered (the first has priority).
 * options: [{id}] (the slots, one person each). force: a person may get a slot they are not available for.
 * Returns {best, more(limit, ms) → further solutions, describe(map)}; a solution is
 * {map: Map(personId → optionId), placed, available, maybe, forced, out: [personId], cost}.
 */
export function solver(people, options, { force = false } = {}) {
  const n = people.length, m = options.length, cols = m + n; // a column per slot, then one "left out" column per person
  // each level costs more than everything below it put together, so the order of importance holds for any n
  const MAYBE = n * n + 1, FORCED = n * (MAYBE + 2 * n) + 1, OUT = n * (FORCED + 2 * n) + 1;
  const base = people.map((p, r) => {
    const w = n - r; // who answered first weighs more: their sacrifices cost more
    const row = new Float64Array(cols).fill(BIG);
    options.forEach((o, j) => { const v = p.choices[o.id]; row[j] = v === 2 ? 0 : v === 1 ? MAYBE + w : force ? FORCED + w : BIG; });
    row[m + r] = OUT + w;
    return row;
  });
  const solve = (fixed, banned) => {
    // fixed: [row, col] pairs that must stay; banned: [row, col] pairs that may not be used
    const cost = base.map((r) => Float64Array.from(r));
    for (const [i, j] of banned) cost[i][j] = BIG;
    for (const [i, j] of fixed) { for (let c = 0; c < cols; c++) if (c !== j) cost[i][c] = BIG; for (let k = 0; k < n; k++) if (k !== i) cost[k][j] = BIG; }
    return n ? hungarian(cost, n, cols) : { cols: new Int32Array(0), cost: 0 };
  };
  const describe = (map) => {
    const out = [];
    let available = 0, maybe = 0, forced = 0;
    for (const p of people) {
      const o = map.get(p.id);
      if (o == null) { out.push(p.id); continue; }
      const v = p.choices[o];
      if (v === 2) available++; else if (v === 1) maybe++; else forced++;
    }
    return { placed: n - out.length, available, maybe, forced, out };
  };
  const toSolution = (res) => {
    const map = new Map();
    people.forEach((p, i) => { const c = res.cols[i]; if (c < m) map.set(p.id, options[c].id); });
    return { map, cost: res.cost, ...describe(map) };
  };

  const first = solve([], []);
  const best = first ? toSolution(first) : { map: new Map(), cost: 0, ...describe(new Map()) };
  // Murty: a queue of subproblems, each with its best solution; the cheapest one is the next solution
  const queue = first ? [{ res: first, fixed: [], banned: [] }] : [];
  let found = 0, worse = false;
  /** The next solutions as good as the best in what matters (as many placed, as few forced); fewer "could free myself" may differ. */
  const more = (limit = 20, ms = 900) => {
    const until = performance.now() + ms, out = [];
    while (queue.length && !worse && out.length < limit && performance.now() < until) {
      queue.sort((a, b) => a.res.cost - b.res.cost);
      const { res, fixed, banned } = queue.shift();
      const sol = toSolution(res);
      // in order of cost: once one places fewer people or forces more, all the next ones do too
      if (sol.placed < best.placed || sol.forced > best.forced) { worse = true; break; }
      if (found++) out.push(sol);
      const fixedRows = new Set(fixed.map(([i]) => i));
      const nextFixed = [...fixed];
      for (let i = 0; i < n; i++) {
        if (fixedRows.has(i)) continue;
        const nb = [...banned, [i, res.cols[i]]];
        const r2 = solve(nextFixed, nb);
        if (r2) queue.push({ res: r2, fixed: [...nextFixed], banned: nb });
        nextFixed.push([i, res.cols[i]]);
        if (performance.now() > until + ms) break; // a very large schedule: stop splitting, keep what is there
      }
    }
    return out;
  };
  return { best, more, describe, done: () => worse || !queue.length };
}

// ====================================================================== more than one slot each, and how they sit
//
// The rules of the owner (settings of the schedule):
//   perPerson    slots each person gets (1 = one each, as always; 0 = all the slots, shared out evenly)
//   spacing      none · near (the slots of a person come one after the other in the list) · far (at least minGap
//                other slots between two slots of the same person)
//   spacingHard  false: preferred (kept when possible) · true: required (never broken: a person rather gets fewer slots)
// With one slot each the rules change nothing, and the exact solver above is used. Otherwise the search below:
// a start from the Hungarian method (one row per place of a person), starts built for the rule, then local search
// (moving and swapping slots) and small shakes, within a time budget. In order of importance it:
//   0. never breaks a required rule;  1. leaves as few people as possible without a slot;  2. gives as many slots as
//   possible;  3. shares them out as evenly as possible;  4. forces as few as possible;  5. keeps a preferred rule;
//   6. uses as few "I could free myself" as possible;  7. answering first gives priority.

/** The rules of an assignment from its settings. */
export function rulesOf(set = {}) {
  const per = set.perPerson == null || !Number.isFinite(+set.perPerson) ? 1 : Math.max(0, Math.floor(+set.perPerson));
  const spacing = set.spacing === 'near' || set.spacing === 'far' ? set.spacing : 'none';
  return { per, spacing, hard: spacing !== 'none' && !!set.spacingHard, gap: Math.max(1, Math.floor(+set.minGap || 1)) };
}
/** Slots each person should get: the number set, or (0) all the slots shared out evenly. */
export const seatsOf = (R, m, n) => (R.per > 0 ? R.per : Math.max(1, Math.ceil(m / Math.max(1, n))));
/** How far the sorted slot positions of one person are from the rule (0 = kept). */
export function breaks(list, R) {
  if (list.length < 2 || R.spacing === 'none') return 0;
  if (R.spacing === 'near') return list[list.length - 1] - list[0] + 1 - list.length; // the holes in their run
  let b = 0;
  for (let i = 1; i < list.length; i++) { const d = list[i] - list[i - 1]; if (d <= R.gap) b += R.gap + 1 - d; }
  return b;
}
/** What a rule asks that the slots cannot give, before anyone answers: {short: slots missing, span: slots one person needs (far)}. */
export function ruleLimits(set, m, n) {
  const R = rulesOf(set), K = seatsOf(R, m, n), out = { seats: K, short: 0, span: 0 };
  if (n && R.per > 0) out.short = Math.max(0, n * K - m);
  if (R.spacing === 'far' && R.hard && K > 1) { out.span = 1 + (K - 1) * (R.gap + 1); if (out.span > m) out.span = -out.span; }
  return out;
}

/** A small seeded random generator: the same answers give the same recommended solution at every refresh. */
const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let x = Math.imul(seed ^ (seed >>> 15), 1 | seed); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
const lexLess = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] < b[i]; return false; };
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/**
 * people: [{id, choices}] in the order they answered; options: [{id}] in the order of the slots (the order that says
 * which slots are next to each other); set: the settings of the schedule. Returns {best, more, done, describe, rules};
 * a solution is {occ: Map(optionId → personId), placed, filled, available, maybe, forced, out, short, hardB, softB, count}.
 */
export function planner(people, options, set = {}, { force = false, budget = 600 } = {}) {
  const R = rulesOf(set), n = people.length, m = options.length, K = Math.max(1, Math.min(seatsOf(R, m, n), m || 1));
  const idx = new Map(options.map((o, j) => [o.id, j]));
  // the least each one should get: the number set, or (shared out) the even share rounded down
  const want = R.per > 0 ? K : Math.floor(m / Math.max(1, n));
  const describe = (occ) => {
    const lists = new Map(people.map((p) => [p.id, []]));
    for (const [oid, pid] of occ) if (lists.has(pid) && idx.has(oid)) lists.get(pid).push(idx.get(oid));
    let available = 0, maybe = 0, forced = 0, filled = 0;
    const out = [], short = [], hardB = [], softB = [], count = new Map();
    for (const p of people) {
      const list = lists.get(p.id).sort((a, b) => a - b);
      count.set(p.id, list.length);
      filled += list.length;
      for (const j of list) { const v = p.choices[options[j].id]; if (v === 2) available++; else if (v === 1) maybe++; else forced++; }
      if (!list.length) out.push(p.id); else if (list.length < want) short.push(p.id);
      if (breaks(list, R)) (R.hard ? hardB : softB).push(p.id);
    }
    return { placed: n - out.length, filled, available, maybe, forced, out, short, hardB, softB, count, seats: K, want };
  };
  const fromMap = (sol) => { const occ = new Map(); for (const [p, o] of sol.map) occ.set(o, p); return { occ, cost: sol.cost, ...describe(occ) }; };
  if (K === 1) {
    // one slot each: the rules change nothing, the exact solver (with its list of other solutions) does it all
    const sv = solver(people, options, { force });
    return { best: fromMap(sv.best), more: (limit, ms) => sv.more(limit, ms).map(fromMap), done: sv.done, describe, rules: R, seats: K };
  }

  const av = people.map((p) => Int8Array.from(options, (o) => (p.choices[o.id] === 2 ? 2 : p.choices[o.id] === 1 ? 1 : 0)));
  const ok = (p, j) => force || av[p][j] > 0;
  const W = people.map((_, r) => n - r);
  const L = 8, ZERO = new Array(L).fill(0);
  const pcost = (p, list) => {
    let mb = 0, fo = 0;
    for (const j of list) { const v = av[p][j]; if (v === 1) mb++; else if (v === 0) fo++; }
    const un = Math.max(0, K - list.length), b = breaks(list, R);
    return [R.hard ? b : 0, list.length ? 0 : 1, un, un * un, fo, R.hard ? 0 : b, mb, W[p] * (mb + fo + un)];
  };
  const cmp = (a, b) => { for (let i = 0; i < L; i++) if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1; return 0; };
  const without = (list, j) => list.filter((x) => x !== j);
  const withIn = (list, j) => { const o = []; let put = false; for (const x of list) { if (!put && j < x) { o.push(j); put = true; } o.push(x); } if (!put) o.push(j); return o; };

  // a state: the owner of each slot, the sorted slots of each person, their costs and the total
  const make = (own) => {
    const lists = Array.from({ length: n }, () => []);
    own.forEach((p, j) => { if (p >= 0) lists[p].push(j); });
    const pc = lists.map((l, p) => pcost(p, l)), tot = ZERO.slice();
    for (const c of pc) for (let i = 0; i < L; i++) tot[i] += c[i];
    return { own: Int32Array.from(own), lists, pc, tot };
  };
  const copy = (st) => ({ own: Int32Array.from(st.own), lists: st.lists.map((l) => l.slice()), pc: st.pc.map((c) => c.slice()), tot: st.tot.slice() });
  /** ch: [[person, new list]], moved: [[slot, new owner]]; applied when it costs less. */
  const tryChange = (st, ch, moved) => {
    const d = ZERO.slice(), nc = [];
    for (const [p, l] of ch) { const c = pcost(p, l); nc.push(c); for (let i = 0; i < L; i++) d[i] += c[i] - st.pc[p][i]; }
    if (cmp(d, ZERO) >= 0) return false;
    ch.forEach(([p, l], k) => { st.lists[p] = l; st.pc[p] = nc[k]; });
    for (const [j, p] of moved) st.own[j] = p;
    for (let i = 0; i < L; i++) st.tot[i] += d[i];
    return true;
  };

  const rand = rng(0x5a17 + n * 131 + m);
  const shuffled = (a) => { const x = a.slice(); for (let i = x.length - 1; i > 0; i--) { const k = Math.floor(rand() * (i + 1)); [x[i], x[k]] = [x[k], x[i]]; } return x; };
  const slotsAll = Array.from({ length: m }, (_, j) => j);
  const until = now() + budget;

  /** Local search: a slot to someone else (or free), two slots swapping their people, until nothing is better. */
  const improve = (st, stop) => {
    for (let better = true; better && now() < stop;) {
      better = false;
      const order = shuffled(slotsAll);
      for (const j of order) {
        const a = st.own[j];
        for (let b = -1; b < n; b++) {
          if (b === a || (b >= 0 && (!ok(b, j) || st.lists[b].length >= K))) continue;
          const ch = [];
          if (a >= 0) ch.push([a, without(st.lists[a], j)]);
          if (b >= 0) ch.push([b, withIn(st.lists[b], j)]);
          if (tryChange(st, ch, [[j, b]])) { better = true; break; }
        }
        const a2 = st.own[j];
        for (const k of order) {
          const c = st.own[k];
          if (k === j || c === a2 || (a2 >= 0 && !ok(a2, k)) || (c >= 0 && !ok(c, j))) continue;
          const ch = [];
          if (a2 >= 0) ch.push([a2, withIn(without(st.lists[a2], j), k)]);
          if (c >= 0) ch.push([c, withIn(without(st.lists[c], k), j)]);
          if (tryChange(st, ch, [[j, c], [k, a2]])) { better = true; break; }
        }
        if (now() > stop) break;
      }
    }
    return st;
  };

  /** A required rule is never broken: a person who breaks it keeps the best part of their slots (the others go free). */
  const repair = (st) => {
    if (!R.hard) return st;
    const own = Int32Array.from(st.own);
    st.lists.forEach((list, p) => {
      if (!breaks(list, R)) return;
      let keep = [];
      if (R.spacing === 'near') {
        // the longest run, then the one with fewer "free myself" or forced
        const runs = [];
        for (const j of list) { const r = runs[runs.length - 1]; if (r && j === r[r.length - 1] + 1) r.push(j); else runs.push([j]); }
        const bad = (r) => r.reduce((a, j) => a + (av[p][j] === 2 ? 0 : 1), 0);
        keep = runs.sort((x, y) => y.length - x.length || bad(x) - bad(y) || x[0] - y[0])[0];
      } else {
        for (const j of list) if (!keep.length || j - keep[keep.length - 1] > R.gap) keep.push(j);
      }
      const k = new Set(keep);
      for (const j of list) if (!k.has(j)) own[j] = -1;
    });
    return make(own);
  };

  // ---------------------------------------------------------------- starts
  /** The Hungarian method with a row for each place of each person: exact for everything but how the slots sit. */
  const seatStart = () => {
    const r = n * K, cols = m + r;
    if (r * r * cols > 1.2e8) return null; // too big for the page: the other starts do it
    const E = r * (2 * n + 2) + 1, F = r * (E + n) + 1, U = F * r * K + 1, P = U * (r + 1);
    if (P * r > 1e15) return null;
    const cost = [];
    for (let p = 0; p < n; p++) for (let k = 0; k < K; k++) {
      const row = new Float64Array(cols).fill(BIG);
      for (let j = 0; j < m; j++) { const v = av[p][j]; row[j] = v === 2 ? 0 : v === 1 ? n + 1 + W[p] : force ? E + W[p] : BIG; }
      row[m + p * K + k] = U + F * (2 * (K - k) - 1) + (k === 0 ? P : 0) + W[p];
      cost.push(row);
    }
    const res = hungarian(cost, r, cols);
    if (!res) return null;
    const own = new Int32Array(m).fill(-1);
    for (let i = 0; i < r; i++) if (res.cols[i] < m) own[res.cols[i]] = Math.floor(i / K);
    return own;
  };
  /** Near: each person in turn takes a run of slots (where they can), packed from the left or the best one anywhere. */
  const blockStart = (order, packed) => {
    const own = new Int32Array(m).fill(-1);
    const lens = new Map(order.map((p, i) => [p, R.per > 0 ? K : Math.floor(m / n) + (i < m % n ? 1 : 0)]));
    let ptr = 0;
    for (const p of order) {
      const len = Math.min(lens.get(p), m);
      let best = null;
      for (let s = packed ? ptr : 0; s < m; s++) {
        let e = s, bad = 0;
        while (e < m && e - s < len && own[e] < 0 && ok(p, e)) { bad += av[p][e] === 2 ? 0 : 1; e++; }
        const got = e - s;
        if (got && (!best || got > best.got || (got === best.got && bad < best.bad))) best = { s, got, bad };
        if (packed && best && best.got === len) break;
      }
      if (!best) continue;
      for (let j = best.s; j < best.s + best.got; j++) own[j] = p;
      ptr = best.s + best.got;
    }
    return own;
  };
  /** Far: the slots in order, each to whoever can take it and waited longest since their last one. */
  const spreadStart = () => {
    const own = new Int32Array(m).fill(-1), last = new Array(n).fill(-1e9), cnt = new Array(n).fill(0);
    for (let j = 0; j < m; j++) {
      let pick = -1, key = null;
      for (let p = 0; p < n; p++) {
        if (!ok(p, j) || cnt[p] >= K) continue;
        const far = j - last[p] > R.gap;
        if (R.hard && !far) continue;
        const k = [far ? 0 : 1, cnt[p], 2 - av[p][j], -(j - last[p]), p];
        if (!key || lexLess(k, key)) { pick = p; key = k; }
      }
      if (pick >= 0) { own[j] = pick; last[pick] = j; cnt[pick]++; }
    }
    return own;
  };
  /** When nothing else fits: in turns, each person takes the best free slot they can. */
  const greedyStart = () => {
    const own = new Int32Array(m).fill(-1);
    for (let k = 0; k < K; k++) for (let p = 0; p < n; p++) {
      let pick = -1;
      for (let j = 0; j < m; j++) if (own[j] < 0 && ok(p, j) && (pick < 0 || av[p][j] > av[p][pick])) pick = j;
      if (pick >= 0) own[pick] = p;
    }
    return own;
  };

  const people0 = Array.from({ length: n }, (_, p) => p);
  const loose = seatStart();
  const starts = [loose || greedyStart()];
  if (R.spacing === 'near') {
    const orders = [people0, people0.slice().reverse()];
    for (let i = 0; i < 6; i++) orders.push(shuffled(people0));
    for (const o of orders) starts.push(blockStart(o, true), blockStart(o, false));
  } else if (R.spacing === 'far') starts.push(spreadStart());

  // ---------------------------------------------------------------- search
  const pool = new Map(); // distinct good solutions, for the list of the others
  const keyOf = (st) => st.own.join(',');
  const keep = (st) => { const k = keyOf(st); if (!pool.has(k)) pool.set(k, { tot: st.tot.slice(), own: Int32Array.from(st.own) }); };
  let best = null;
  // each start has its share of the time; the rest goes to the shakes
  const share = Math.max(25, budget / (starts.length + 3));
  for (const own of starts) {
    if (best && now() > until) break;
    const stop = Math.min(until, now() + share), st = improve(repair(improve(make(own), stop)), stop);
    keep(st);
    if (!best || cmp(st.tot, best.tot) < 0) best = copy(st);
  }
  /** A shake: a few slots to someone else at random, then local search again. */
  const shake = (from, stop) => {
    const st = copy(from), k = 2 + Math.floor(rand() * Math.min(6, Math.max(1, m / 3)));
    for (let i = 0; i < k; i++) {
      const j = Math.floor(rand() * m), b = Math.floor(rand() * (n + 1)) - 1, a = st.own[j];
      if (b === a || (b >= 0 && (!ok(b, j) || st.lists[b].length >= K))) continue;
      if (a >= 0) { st.lists[a] = without(st.lists[a], j); st.pc[a] = pcost(a, st.lists[a]); }
      if (b >= 0) { st.lists[b] = withIn(st.lists[b], j); st.pc[b] = pcost(b, st.lists[b]); }
      st.own[j] = b;
    }
    st.tot = ZERO.slice();
    for (const c of st.pc) for (let i = 0; i < L; i++) st.tot[i] += c[i];
    return improve(repair(improve(st, stop)), stop);
  };
  for (let round = 0; round < 40 && now() < until; round++) { const st = shake(best, until); keep(st); if (cmp(st.tot, best.tot) < 0) best = copy(st); }
  best = repair(best); // never needed after the search, kept as a guarantee

  const toSol = (own, tot) => { const occ = new Map(); own.forEach((p, j) => { if (p >= 0) occ.set(options[j].id, people[p].id); }); return { occ, cost: tot, ...describe(occ) }; };
  const bestSol = toSol(best.own, best.tot);
  if (loose && R.spacing !== 'none') bestSol.loose = describe(toSol(loose, null).occ); // what could be given without the rule
  // the others: as complete as the best (no required rule broken, as many placed and given, as few forced)
  const same = (t) => t[0] === 0 && t[1] === best.tot[1] && t[2] === best.tot[2] && t[4] === best.tot[4];
  const shown = new Set([keyOf(best)]);
  let exhausted = false;
  const more = (limit = 20, ms = 900) => {
    const stop = now() + ms, found = [];
    const take = () => {
      for (const [k, x] of [...pool].sort((a, b) => cmp(a[1].tot, b[1].tot))) {
        if (found.length >= limit) break;
        if (shown.has(k) || !same(x.tot) || breaksHard(x.own)) continue;
        shown.add(k);
        found.push(toSol(x.own, x.tot));
      }
    };
    take();
    let tries = 0;
    while (found.length < limit && now() < stop && tries < 60) {
      const before = pool.size, list = [...pool.values()].filter((x) => same(x.tot));
      const from = list.length ? list[Math.floor(rand() * list.length)] : best;
      keep(shake(make(from.own), stop));
      tries++;
      if (pool.size > before) take();
    }
    if (!found.length) exhausted = true;
    return found;
  };
  const breaksHard = (own) => { if (!R.hard) return false; const l = Array.from({ length: n }, () => []); own.forEach((p, j) => { if (p >= 0) l[p].push(j); }); return l.some((x) => breaks(x, R) > 0); };
  return { best: bestSol, more, done: () => exhausted, describe, rules: R, seats: K };
}

/** How many slots have a different person in b than in a (both Map(optionId → personId)). */
export const changes = (a, b) => { let k = 0; for (const [o, p] of b) if (a.get(o) !== p) k++; for (const o of a.keys()) if (!b.has(o)) k++; return k; };
