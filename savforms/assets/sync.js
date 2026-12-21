/**
 * Working together on a form, as in SavDocuments. What changed here is found by comparing the form with what the server
 * last said (base: each question with its version, each part of the form, the order): it leaves as operations
 * (forms.sync, lib/collab.php) a moment after one stops typing, and comes back with what the others did. When two people
 * change the same question the two changes are merged (field by field, choice by choice, inside a text); only where both
 * changed the very same thing does the last one stay. Also who has the form open, and on which question.
 */
import { api } from './store.js';

/** The parts of a form that travel as {t:'meta'} (each with its own version). */
export const META = ['title', 'descr', 'theme', 'settings', 'accepting', 'opens', 'closes', 'tz', 'inCalendar'];

const hex = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, '0')).join('');
const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const clone = (x) => (x === undefined ? undefined : structuredClone(x));
/** JSON with the keys in order: two copies of the same thing read the same. */
export const stable = (v) => JSON.stringify(v === undefined ? null : v, (k, x) => (isObj(x) ? Object.keys(x).sort().reduce((o, y) => { o[y] = x[y]; return o; }, {}) : x));
const same = (a, b) => stable(a) === stable(b);
const keyed = (a) => Array.isArray(a) && a.every((x) => isObj(x) && typeof x.id === 'string');

/** Two changes of one text: both kept when they touch different places; where they overlap, mine. */
function mergeText(base, mine, theirs) {
  const span = (a, b) => {
    let p = 0;
    while (p < a.length && p < b.length && a[p] === b[p]) p++;
    let s = 0;
    while (s < a.length - p && s < b.length - p && a[a.length - 1 - s] === b[b.length - 1 - s]) s++;
    return [p, a.length - s, b.slice(p, b.length - s)];
  };
  const [p1, e1, i1] = span(base, mine), [p2, e2, i2] = span(base, theirs);
  if (e1 <= p2) return base.slice(0, p1) + i1 + base.slice(e1, p2) + i2 + base.slice(e2);
  if (e2 <= p1) return base.slice(0, p2) + i2 + base.slice(e2, p1) + i1 + base.slice(e1);
  return mine;
}

/** Two changes of a list of choices (rows, columns): by their ids; added by either, kept; deleted by one and changed by the other, kept. */
function mergeList(base, mine, theirs) {
  const B = new Map(base.map((x) => [x.id, x])), M = new Map(mine.map((x) => [x.id, x])), T = new Map(theirs.map((x) => [x.id, x]));
  const keep = (id) => {
    if (M.has(id) && T.has(id)) return merge3(B.get(id), M.get(id), T.get(id));
    if (M.has(id)) return B.has(id) && same(B.get(id), M.get(id)) ? null : clone(M.get(id)); // they deleted it: gone, unless I changed it
    return B.has(id) && same(B.get(id), T.get(id)) ? null : clone(T.get(id));
  };
  // the order of whoever changed it (mine when both did); the ones only the other has go after their neighbour there
  const order = (l) => l.map((x) => x.id).filter((id) => B.has(id));
  const mineMoved = !same(order(mine).filter((id) => T.has(id)), order(base).filter((id) => M.has(id) && T.has(id)));
  const [first, second] = mineMoved ? [mine, theirs] : [theirs, mine];
  const out = [];
  for (const x of first) { const v = keep(x.id); if (v) out.push(v); }
  second.forEach((x, i) => {
    if (out.some((y) => y.id === x.id)) return;
    const v = keep(x.id);
    if (!v) return;
    let at = 0;
    for (let j = i - 1; j >= 0; j--) { const k = out.findIndex((y) => y.id === second[j].id); if (k >= 0) { at = k + 1; break; } }
    out.splice(at, 0, v);
  });
  return out;
}

/** What two people made of the same thing (a question, a part of the form), from the version both started from. */
export function merge3(base, mine, theirs) {
  if (same(mine, theirs) || same(base, mine)) return clone(theirs);
  if (same(base, theirs)) return clone(mine);
  if (typeof base === 'string' && typeof mine === 'string' && typeof theirs === 'string') return mergeText(base, mine, theirs);
  if (isObj(mine) && isObj(theirs)) {
    const b = isObj(base) ? base : {};
    // a question that became another kind on one side: that one, whole
    if (mine.t !== undefined && theirs.t !== undefined && mine.t !== theirs.t) return clone(mine.t !== b.t ? mine : theirs);
    const out = {};
    for (const k of new Set([...Object.keys(theirs), ...Object.keys(mine)])) {
      const inM = k in mine, inT = k in theirs, inB = k in b;
      if (!inM) { if (!(inB && same(b[k], theirs[k]))) out[k] = clone(theirs[k]); continue; } // taken away by me (unless they changed it)
      if (!inT) { if (!(inB && same(b[k], mine[k]))) out[k] = clone(mine[k]); continue; }
      out[k] = merge3(b[k], mine[k], theirs[k]);
    }
    return out;
  }
  if (keyed(mine) && keyed(theirs)) return mergeList(keyed(base) ? base : [], mine, theirs);
  return clone(mine);
}

/** The longest run of `list` already in order in `ref` (the ones that need not move). */
function inPlace(list, ref) {
  const at = list.map((id) => ref.indexOf(id));
  const tails = [], prev = new Array(at.length).fill(-1), idx = [];
  at.forEach((v, i) => {
    let lo = 0, hi = tails.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (at[tails[m]] < v) lo = m + 1; else hi = m; }
    if (lo > 0) prev[i] = tails[lo - 1];
    tails[lo] = i;
    idx[lo] = i;
  });
  const keep = new Set();
  for (let i = tails[tails.length - 1] ?? -1; i >= 0; i = prev[i]) keep.add(list[i]);
  return keep;
}

export class FormSync {
  /**
   * F: the form of the editor (forms.get), changed here when the others change it. canEdit: whether this person may write.
   * on: item(id), structure(), meta(k), state('saved'|'saving'|'not_saved'|'offline'), people(list), info(d), role(r),
   * reload(), error(e) (stops).
   */
  constructor({ F, canEdit, on }) {
    Object.assign(this, { F, canEdit, on });
    this.client = hex(6);
    this.rev = F.rev || 0;
    this.item = '';
    this.people = [];
    this.flying = false;
    const v = F.vers || {};
    this.base = new Map(F.items.map((q) => [q.id, { q: clone(q), v: v[q.id] || 1 }]));
    this.order = F.items.map((q) => q.id);
    this.meta = Object.fromEntries(META.map((k) => [k, { val: clone(F[k]), v: v['~' + k] || 1 }]));
    this.vis = () => this.tick(0);
    document.addEventListener('visibilitychange', this.vis);
    this.online = () => this.tick(0);
    addEventListener('online', this.online);
    this.tick(1500);
  }

  stop() {
    this.stopped = true;
    clearTimeout(this.timer);
    document.removeEventListener('visibilitychange', this.vis);
    removeEventListener('online', this.online);
  }

  /** Something changed here: it leaves in a moment (now: at once). */
  changed(now = false) {
    this.halt = false;
    if (!this.canEdit) return;
    this.on.state('saving');
    this.tick(now ? 0 : 700);
  }

  /** The question this person is on (or 'head'), for the others. */
  where(item) {
    if (item === this.item) return;
    this.item = item || '';
    this.tick(this.dirty() ? 700 : 400);
  }

  get pending() { return this.flying || this.dirty(); }

  dirty() { return this.canEdit && !this.halt && this.ops(true).length > 0; }

  /** The operations that bring the server to what is here. quick: only whether there is any. */
  ops(quick = false) {
    const F = this.F, out = [], local = F.items.map((q) => q.id), here = new Set(local);
    // new questions, in their order (each after the one before it here), then the ones taken away
    const fresh = new Set();
    local.forEach((id, i) => {
      if (this.base.has(id)) return;
      fresh.add(id);
      out.push({ t: 'ins', id, after: i ? local[i - 1] : '', q: clone(F.items[i]) });
    });
    if (quick && out.length) return out;
    for (const id of this.order) if (this.base.has(id) && !here.has(id)) out.push({ t: 'del', id });
    if (quick && out.length) return out;
    // moves: what the server will have after those, against what is here; only the ones out of place move
    const predicted = this.order.filter((id) => here.has(id));
    for (const o of out) if (o.t === 'ins') { const j = o.after ? predicted.indexOf(o.after) : -1; predicted.splice(j + 1, 0, o.id); }
    if (predicted.join() !== local.join()) {
      const keep = inPlace(local, predicted);
      local.forEach((id, i) => { if (!keep.has(id)) out.push({ t: 'mov', id, after: i ? local[i - 1] : '' }); });
    }
    if (quick && out.length) return out;
    for (const q of F.items) {
      const b = this.base.get(q.id);
      if (b && !fresh.has(q.id) && !same(q, b.q)) { out.push({ t: 'set', id: q.id, q: clone(q), v: b.v }); if (quick) return out; }
    }
    for (const k of META) if (!same(F[k], this.meta[k].val)) { out.push({ t: 'meta', k, val: clone(F[k]), v: this.meta[k].v }); if (quick) return out; }
    return out;
  }

  tick(ms) {
    if (this.stopped) return;
    const at = Date.now() + ms;
    if (this.timer && this.at <= at && this.at > Date.now() - 50) return;
    clearTimeout(this.timer);
    this.at = at;
    this.timer = setTimeout(() => this.run(), ms);
  }

  next() {
    return this.dirty() ? 1100 : document.hidden ? 40000 : this.people.length ? 2200 : 7000;
  }

  async run() {
    this.timer = null;
    if (this.stopped || this.busy) return;
    this.busy = true;
    const F = this.F;
    const ops = this.canEdit && !this.halt ? this.ops() : [];
    const sent = new Map(ops.filter((o) => o.q).map((o) => [o.id, o.q]));
    const sentMeta = Object.fromEntries(ops.filter((o) => o.t === 'meta').map((o) => [o.k, o.val]));
    const shape = F.items.map((q) => q.id).join();
    this.flying = ops.length > 0;
    if (ops.length) this.on.state('saving');
    try {
      const d = await api('forms.sync', { id: F.id, client: this.client, rev: this.rev, item: this.item, ops });
      if (this.stopped) return;
      this.flying = false;
      this.fails = 0;
      if (d.role !== (F.role || 'owner')) { this.on.role(d.role); return; }
      const mineNow = new Set(d.applied.filter((a) => a.t === 'set' || a.t === 'ins').map((a) => a.id));
      for (const a of d.applied) {
        if (a.t === 'set' || a.t === 'ins') this.base.set(a.id, { q: clone(sent.get(a.id) ?? a.q), v: a.v });
        else if (a.t === 'del') this.base.delete(a.id);
        else if (a.t === 'meta') this.meta[a.k] = { val: clone(a.k in sentMeta ? sentMeta[a.k] : a.val), v: a.v };
      }
      if (d.reload) { this.on.reload(); return; }
      let moved = false;
      const placed = new Map(); // the questions that came from the others: after which one
      // refused first (the change of the others it met is older than what they send now)
      for (const r of d.refused) {
        if (r.t === 'meta') { if (r.error) this.on.error({ code: r.error, soft: true }); this.take('meta', r.k, r.val, r.v, !!r.error); }
        else moved = this.take('item', r.id, r.q, r.v) || moved;
      }
      for (const o of d.ops) {
        if (o.t === 'set' || o.t === 'ins') { if (this.take('item', o.id, o.q, o.v)) { placed.set(o.id, o.after || ''); moved = true; } }
        else if (o.t === 'meta') this.take('meta', o.k, o.val, o.v);
        else if (o.t === 'del') {
          if (mineNow.has(o.id)) continue; // changed here after it was deleted: the server has it again
          this.base.delete(o.id);
          const i = F.items.findIndex((q) => q.id === o.id);
          // deleted by someone while it was being changed here: it stays, and comes back when saved
          if (i >= 0 && !(sent.has(o.id) || this.changedHere(o.id))) { F.items.splice(i, 1); moved = true; }
        }
      }
      // the order of the server, when nothing was moved here meanwhile; the questions it does not have stay where they are
      if (F.items.map((q) => q.id).join() === shape) {
        const byId = new Map(F.items.map((q) => [q.id, q]));
        const next = d.order.filter((id) => byId.has(id)).map((id) => byId.get(id));
        F.items.forEach((q, i) => { if (!d.order.includes(q.id)) next.splice(Math.min(i, next.length), 0, q); });
        if (next.map((q) => q.id).join() !== F.items.map((q) => q.id).join()) { F.items.splice(0, F.items.length, ...next); moved = true; }
      } else {
        // moved here meanwhile: that order stays, the new ones of the others go after their neighbour
        for (const [id, after] of placed) {
          const i = F.items.findIndex((q) => q.id === id);
          const [q] = F.items.splice(i, 1);
          F.items.splice(after ? F.items.findIndex((x) => x.id === after) + 1 : 0, 0, q);
        }
      }
      this.order = d.order;
      this.rev = d.rev;
      if (moved) this.on.structure();
      this.on.info(d);
      this.people = d.people || [];
      this.on.people(this.people);
      this.on.state(this.halt ? 'not_saved' : this.dirty() ? 'saving' : 'saved');
    } catch (e) {
      this.flying = false;
      if (this.stopped) return;
      if (['network', 'server', 'rate_limited'].includes(e.code)) {
        this.fails = (this.fails || 0) + 1;
        this.on.state(e.code === 'network' ? 'offline' : 'not_saved');
        this.busy = false;
        this.tick(Math.min(30000, 2000 * this.fails));
        return;
      }
      if (['not_found', 'forbidden', 'suspended', 'unauthenticated', 'csrf'].includes(e.code)) { this.on.error(e); this.stop(); return; }
      // a change the server cannot keep (too big, no space left): said once, tried again at the next change
      this.halt = true;
      this.on.state('not_saved');
      this.on.error(e);
    } finally {
      this.busy = false;
    }
    this.tick(this.next());
  }

  changedHere(id) {
    const q = this.F.items.find((x) => x.id === id), b = this.base.get(id);
    return !!q && (!b || !same(q, b.q));
  }

  /**
   * What the server has of a question (kind 'item') or a part ('meta'), at version v: here it is merged with what was
   * changed and not saved yet. Returns true when a question appeared.
   */
  take(kind, key, theirs, v, force = false) {
    const F = this.F;
    if (kind === 'meta') {
      const b = this.meta[key];
      if (!force && b.v >= v) return false;
      const mine = F[key], val = force || same(mine, b.val) ? clone(theirs) : merge3(b.val, mine, theirs);
      this.meta[key] = { val: clone(theirs), v };
      if (!same(val, mine)) { F[key] = val; this.on.meta(key); }
      return false;
    }
    const b = this.base.get(key);
    if (b && b.v >= v) return false;
    const i = F.items.findIndex((q) => q.id === key);
    if (i < 0) {
      if (b) { this.base.set(key, { q: clone(theirs), v }); return false; } // deleted here, not saved yet: it stays deleted
      this.base.set(key, { q: clone(theirs), v });
      F.items.push(clone(theirs)); // its place comes with the order of the server
      return true;
    }
    const mine = F.items[i];
    const val = b && !same(mine, b.q) ? merge3(b.q, mine, theirs) : clone(theirs);
    this.base.set(key, { q: clone(theirs), v });
    if (!same(val, mine)) {
      Object.keys(mine).forEach((k) => delete mine[k]);
      Object.assign(mine, val);
      this.on.item(key);
    }
    return false;
  }

  /** Everything changed here sent (leaving the editor, ⌘S, a file made from it). */
  async flush() {
    for (let i = 0; i < 20 && this.pending && !this.stopped && !this.halt; i++) {
      clearTimeout(this.timer);
      this.timer = null;
      if (this.busy) await new Promise((r) => setTimeout(r, 120)); else await this.run();
    }
  }
}
