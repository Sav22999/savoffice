/**
 * Working together on a diagram: the pure part, without the page. The editor keeps two copies of the diagram: the one of
 * the server as last read (base: each item with its version, and their order) and the one on screen (base + what this
 * person changed and did not send yet). What leaves is the difference between the two, as operations (dg.sync of the API,
 * dg_apply_ops of lib/diagrams.php); what comes from the others is merged into both.
 *
 *   key(v)               a text of a value that is the same whatever the order of the keys of its objects
 *   same(a, b)           whether two items (or values) are the same
 *   merge3(base, mine, theirs)   an item changed here (mine) and by someone else (theirs) from the same one (base): what
 *                        this person changed wins, the rest is theirs (two changes of the same property: the one of here)
 *   moves(from, to)      the operations {t:'mov', id, after} that turn the order `from` into `to` (as few as possible)
 *   moveIn(order, id, after)   the same move done on an array (as the server does it)
 */

const sortKeys = (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) : x);
export const key = (v) => JSON.stringify(v ?? null, sortKeys);
export const same = (a, b) => a === b || key(a) === key(b);

export function merge3(base, mine, theirs) {
  if (!theirs) return mine;
  if (!mine) return theirs;
  if (!base || base.t !== mine.t || mine.t !== theirs.t) return mine;
  const out = { ...theirs };
  for (const k of new Set([...Object.keys(base), ...Object.keys(mine)])) {
    if (k === '_' || same(mine[k], base[k])) continue;
    if (mine[k] === undefined) delete out[k]; else out[k] = mine[k];
  }
  return out;
}

/** The longest increasing run of numbers (their indexes), for the fewest moves. */
function lis(seq) {
  const tails = [], prev = new Array(seq.length).fill(-1);
  seq.forEach((v, i) => {
    let lo = 0, hi = tails.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (seq[tails[m]] < v) lo = m + 1; else hi = m; }
    if (lo > 0) prev[i] = tails[lo - 1];
    tails[lo] = i;
  });
  const out = new Set();
  for (let i = tails.length ? tails[tails.length - 1] : -1; i >= 0; i = prev[i]) out.add(i);
  return out;
}

export function moves(from, to) {
  const pos = new Map(from.map((id, k) => [id, k])), list = to.filter((id) => pos.has(id));
  const keep = lis(list.map((id) => pos.get(id))), out = [];
  list.forEach((id, k) => { if (!keep.has(k)) out.push({ t: 'mov', id, after: k ? list[k - 1] : '' }); });
  return out;
}

export function moveIn(order, id, after) {
  const k = order.indexOf(id);
  if (k < 0 || after === id || (after && !order.includes(after))) return order;
  const out = order.slice();
  out.splice(k, 1);
  out.splice(after ? out.indexOf(after) + 1 : 0, 0, id);
  return out;
}
