/**
 * Editing an invitation together (the server side is lib/collab.php). The editor changes the invitation (E) as it always
 * did; this compares it with what the server last confirmed and sends only the parts that changed, each with the version
 * it was changed from. What the others changed comes back with every answer. When two people change the same part at the
 * same time, the server refuses the second change: here the two are merged (two texts changed in different places keep
 * both changes; the fields of a question, a moment or a thing to bring are merged one by one) and the result is sent
 * again, so nobody's change is lost; when they really overlap, the last one stays.
 */
import { api } from './store.js';

export const LISTS = ['parts', 'questions', 'items'];
const SCALARS = ['title', 'hosts', 'descr', 'starts', 'ends', 'tz', 'place', 'address', 'geo', 'status', 'inCalendar'];
const ABC = 'abcdefghijklmnopqrstuvwxyz0123456789';
const rand = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => ABC[b % 36]).join('');
/** The code of a new thing to bring (the server keeps it: 10 letters and digits). */
export const itemCode = () => rand(10);

/** JSON with the keys in order: the same value always gives the same text. */
export function S(x) {
  if (x === undefined) x = null;
  if (Array.isArray(x)) return '[' + x.map(S).join(',') + ']';
  if (x && typeof x === 'object') return '{' + Object.keys(x).sort().filter((k) => x[k] !== undefined).map((k) => JSON.stringify(k) + ':' + S(x[k])).join(',') + '}';
  return JSON.stringify(x);
}
const clone = (x) => (x === undefined ? null : JSON.parse(JSON.stringify(x)));

/** Two changes of one text: both, when they touch different words; null when they overlap. */
export function merge3(base, mine, theirs) {
  if (mine === theirs || theirs === base) return mine;
  if (mine === base) return theirs;
  const tok = (s) => s.match(/\s+|\S+/g) || [];
  const B = tok(base), edit = (X) => {
    let p = 0, s = 0;
    while (p < B.length && p < X.length && B[p] === X[p]) p++;
    while (s < B.length - p && s < X.length - p && B[B.length - 1 - s] === X[X.length - 1 - s]) s++;
    return { from: p, to: B.length - s, put: X.slice(p, X.length - s) };
  };
  const a = edit(tok(mine)), b = edit(tok(theirs));
  const [x, y] = a.from <= b.from ? [a, b] : [b, a];
  if (x.to > y.from || (x.from === y.from && x.to === y.to)) return null;
  return [...B.slice(0, x.from), ...x.put, ...B.slice(x.to, y.from), ...y.put, ...B.slice(y.to)].join('');
}

const plain = (x) => x && typeof x === 'object' && !Array.isArray(x);
const withIds = (a) => Array.isArray(a) && a.every((x) => plain(x) && 'id' in x);

/** Mine and theirs, both changed from base: texts word by word, objects field by field, lists of things with an id thing by thing. */
export function merge(b, m, t) {
  if (S(m) === S(t) || S(t) === S(b)) return m;
  if (S(m) === S(b)) return t;
  if (typeof m === 'string' && typeof t === 'string') return merge3(typeof b === 'string' ? b : '', m, t) ?? m;
  if (withIds(m) && withIds(t)) {
    const B = new Map((withIds(b) ? b : []).map((x) => [x.id, x])), M = new Map(m.map((x) => [x.id, x])), T = new Set(t.map((x) => x.id));
    const out = [];
    for (const x of t) {
      const mm = M.get(x.id), bb = B.get(x.id);
      if (mm) out.push(merge(bb, mm, x));
      else if (!bb || S(bb) !== S(x)) out.push(x); // new for them, or removed here but changed by them: it stays
    }
    m.forEach((x, i) => {
      // new here; or removed by them but changed here: it stays
      if (!T.has(x.id) && (!B.has(x.id) || S(B.get(x.id)) !== S(x))) out.splice(Math.min(out.length, i), 0, x);
    });
    return out;
  }
  if (plain(m) && plain(t)) {
    const o = {};
    for (const k of new Set([...Object.keys(m), ...Object.keys(t)])) {
      if (!(k in m) && plain(b) && k in b) continue; // removed here
      const v = k in m ? (k in t ? merge(plain(b) ? b[k] : undefined, m[k], t[k]) : m[k]) : t[k];
      if (v !== undefined) o[k] = v;
    }
    return o;
  }
  return m;
}

/** Puts src into target keeping the objects that are there (the fields of the editor hold on to them). */
function assignDeep(target, src) {
  for (const k of Object.keys(target)) if (!(k in src)) delete target[k];
  for (const [k, v] of Object.entries(src)) {
    if (withIds(v) && Array.isArray(target[k])) {
      const old = new Map(target[k].filter(plain).map((x) => [x.id, x]));
      target[k] = v.map((x) => { const o = old.get(x.id); if (o) { assignDeep(o, x); return o; } return clone(x); });
    } else target[k] = clone(v);
  }
  return target;
}

export function keysOf(E) {
  return [...SCALARS, ...Object.keys(E.theme).map((k) => 'theme.' + k), ...Object.keys(E.settings).filter((k) => k !== 'questions').map((k) => 'settings.' + k)];
}
export function getKey(E, k) {
  if (k === 'geo') return E.lat != null && E.lng != null ? { lat: +E.lat, lng: +E.lng } : null;
  if (k.startsWith('theme.')) return E.theme[k.slice(6)];
  if (k.startsWith('settings.')) return E.settings[k.slice(9)];
  return E[k];
}
function setKey(E, k, v) {
  if (k === 'geo') { E.lat = v ? v.lat : null; E.lng = v ? v.lng : null; return; }
  if (k.startsWith('theme.')) { E.theme[k.slice(6)] = clone(v); return; }
  if (k.startsWith('settings.')) { E.settings[k.slice(9)] = clone(v); return; }
  E[k] = clone(v);
}
export const listOf = (E, l) => (l === 'parts' ? E.parts : l === 'questions' ? E.settings.questions : E.items);
const byTime = (a, b) => ((a.time || '') < (b.time || '') ? -1 : (a.time || '') > (b.time || '') ? 1 : 0);

export class Sync {
  /** E: the invitation (with E.items, E.rev, E.vers); on: {state, remote, people, brief, weather, role, reload, gone, bad, comments (their stamp)} */
  constructor(E, on) {
    this.E = E;
    this.on = on;
    this.client = rand(12);
    this.rev = E.rev || 0;
    this.role = E.role;
    this.part = '';
    this.people = [];
    this.K = new Map(); // what the server confirmed: key → version (an element is known to the server when it is here)
    this.R = new Map(); // key → the value here when it last agreed with the server (S text)
    this.moves = [];
    const vers = E.vers || {};
    for (const k of keysOf(E)) { this.K.set(k, vers[k] || 0); this.R.set(k, S(getKey(E, k))); }
    for (const l of LISTS) for (const el of listOf(E, l)) { const key = l + ':' + el.id; this.K.set(key, vers[key] || 0); this.R.set(key, S(el)); }
    this.vis = () => this.tick(document.hidden ? 30000 : 300);
    document.addEventListener('visibilitychange', this.vis);
    this.online = () => this.tick(0);
    addEventListener('online', this.online);
    this.tick(1200);
  }

  get pending() { return !!this.flying || this.diff(true).length > 0; }

  stop() {
    this.stopped = true;
    clearTimeout(this.timer);
    document.removeEventListener('visibilitychange', this.vis);
    removeEventListener('online', this.online);
  }

  /** Something changed here: it leaves in a moment (now: at once). */
  changed(now) { this.on.state('changed'); this.tick(now ? 0 : 700); }
  /** A thing of a list moved up or down (the order is sent only for these). */
  moved(l, id) { this.moves.push({ l, id }); this.changed(); }
  /** The panel open here, for the others (presence). */
  at(part) { if (part !== this.part) { this.part = part; this.tick(400); } }

  /** What differs from the server: the operations to send. peek: only to know if there is something. */
  diff(peek) {
    const E = this.E, ops = [];
    for (const k of keysOf(E)) {
      const v = getKey(E, k), raw = S(v);
      if (raw !== this.R.get(k)) { ops.push({ t: 'set', k, v: this.K.get(k) || 0, val: clone(v), _key: k, _raw: raw }); if (peek) return ops; }
    }
    for (const l of LISTS) {
      const arr = listOf(E, l), here = new Set();
      arr.forEach((el, i) => {
        const key = l + ':' + el.id, raw = S(el);
        here.add(key);
        if (!this.K.has(key)) { if (raw !== this.R.get(key)) ops.push({ t: 'ins', l, id: el.id, after: i ? arr[i - 1].id : '', val: clone(el), _key: key, _raw: raw }); }
        else if (raw !== this.R.get(key)) ops.push({ t: 'upd', l, id: el.id, v: this.K.get(key), val: clone(el), _key: key, _raw: raw });
      });
      for (const key of this.K.keys()) if (key.startsWith(l + ':') && !here.has(key)) ops.push({ t: 'del', l, id: key.slice(l.length + 1), _key: key });
      if (peek && ops.length) return ops;
    }
    if (peek) return this.moves.length ? [1] : ops;
    for (const { l, id } of this.moves.splice(0)) {
      const arr = listOf(E, l), i = arr.findIndex((x) => x.id === id);
      if (i >= 0 && this.K.has(l + ':' + id)) ops.push({ t: 'mov', l, id, after: i ? arr[i - 1].id : '' });
    }
    return ops;
  }

  tick(ms) {
    if (this.stopped) return;
    const at = Date.now() + ms;
    if (this.timer && this.due <= at && this.due > Date.now() - 50) return;
    clearTimeout(this.timer);
    this.due = at;
    this.timer = setTimeout(() => this.run(), ms);
  }

  next() { return this.diff(true).length ? 800 : document.hidden ? 30000 : this.people.length ? 2500 : 8000; }

  async run() {
    this.timer = null;
    if (this.stopped || this.busy) return;
    this.busy = true;
    // who only looks or comments sends no change of the invitation (the server would refuse it)
    const ops = this.role === 'editor' || this.role === 'owner' ? this.diff() : [];
    this.flying = ops.length ? ops : null;
    if (ops.length) this.on.state('saving');
    try {
      const d = await api('inv.sync', { id: this.E.id, client: this.client, rev: this.rev, part: this.part, ops: ops.map(({ _key, _raw, ...o }) => o) });
      if (this.stopped) return;
      this.flying = null;
      this.fails = 0;
      const sent = new Map(ops.filter((o) => o._key).map((o) => [o._key, o]));
      const seen = new Set();
      for (const a of d.applied) {
        const key = a.k || a.l + ':' + (a.was || a.id), o = sent.get(key);
        seen.add(key);
        if (a.t === 'del') { this.K.delete(key); this.R.delete(key); continue; }
        if (a.t === 'mov') continue;
        let nk = key;
        if (a.was) { const el = listOf(this.E, a.l).find((x) => x.id === a.was); if (el) el.id = a.id; nk = a.l + ':' + a.id; this.R.delete(key); }
        this.K.set(nk, a.v);
        if (o) this.R.set(nk, a.was ? S(listOf(this.E, a.l).find((x) => x.id === a.id)) : o._raw);
      }
      const bad = [];
      for (const r of d.refused) { const key = r.k || r.l + ':' + r.id; seen.add(key); if (r.bad) bad.push(r.bad); this.reconcile(r, sent.get(key)); }
      // sent and neither applied nor refused (e.g. a thing to bring with no name yet): kept here until it changes again
      for (const [key, o] of sent) if (!seen.has(key) && o._raw !== undefined) this.R.set(key, o._raw);
      const touched = this.receive(d.ops || []);
      for (const r of d.refused) touched.add((r.k || r.l).split('.')[0]);
      this.rev = d.rev;
      this.people = d.people || [];
      this.on.people(this.people);
      this.on.brief(d.brief);
      this.on.comments?.(d.comments);
      if (d.weather) this.on.weather(d.weather);
      if (touched.size) this.on.remote(touched);
      for (const c of new Set([...bad, ...(d.errors || [])])) this.on.bad(c);
      if (d.role !== this.role) { this.role = d.role; this.on.role(d.role); }
      if (d.reload) { this.on.reload(); return; }
      this.on.state(this.diff(true).length ? 'changed' : 'saved');
    } catch (e) {
      if (this.stopped) return;
      this.flying = null;
      if (['network', 'server', 'rate_limited'].includes(e.code)) {
        this.fails = (this.fails || 0) + 1;
        this.on.state(e.code === 'network' ? 'offline' : 'not_saved');
        this.busy = false;
        this.tick(Math.min(30000, 2000 * this.fails));
        return;
      }
      this.stop();
      this.on.gone(e);
      return;
    } finally {
      this.busy = false;
    }
    this.tick(this.next());
  }

  /** The server has another version of a part that changed here too: the two merged, sent again if they differ. */
  reconcile(r, sent) {
    const E = this.E, key = r.k || r.l + ':' + r.id;
    this.K.set(key, r.v);
    if (r.k) {
      if (r.same) { if (sent) this.R.set(key, sent._raw); return; }
      if (r.bad) { setKey(E, key, r.val); this.R.set(key, S(getKey(E, key))); return; }
      const base = this.R.has(key) ? JSON.parse(this.R.get(key)) : null;
      setKey(E, key, merge(base, getKey(E, key), r.val));
      this.R.set(key, S(r.val));
      return;
    }
    const arr = listOf(E, r.l), el = arr.find((x) => x.id === r.id);
    if (!el) { this.R.delete(key); this.K.delete(key); return; }
    if (r.same) { if (sent) this.R.set(key, sent._raw); return; }
    const base = this.R.has(key) ? JSON.parse(this.R.get(key)) : null;
    assignDeep(el, merge(base, clone(el), r.val));
    this.R.set(key, S(r.val));
  }

  /** The changes of the others. Returns what they touched (keys and lists), for the editor to draw again. */
  receive(ops) {
    const E = this.E, touched = new Set();
    for (const o of ops) {
      if (o.t === 'set') {
        const k = o.k;
        if (!keysOf(E).includes(k) && !k.startsWith('theme.') && !k.startsWith('settings.')) continue;
        const mine = getKey(E, k);
        if (!this.R.has(k) || S(mine) === this.R.get(k)) setKey(E, k, o.val);
        else setKey(E, k, merge(JSON.parse(this.R.get(k)), mine, o.val));
        this.R.set(k, S(o.val)); // merged with a change made here: what differs from theirs leaves again
        this.K.set(k, o.v);
        touched.add(k.split('.')[0]);
        continue;
      }
      const l = o.l, key = l + ':' + o.id;
      if (!LISTS.includes(l)) continue;
      const arr = listOf(E, l);
      let i = arr.findIndex((x) => x.id === o.id);
      const at = (after) => (after === '' ? 0 : (arr.findIndex((x) => x.id === after) + 1) || arr.length);
      if (o.t === 'ins' || (o.t === 'upd' && i < 0)) {
        if (i < 0) { arr.splice(o.t === 'ins' ? at(o.after) : arr.length, 0, clone(o.val)); i = arr.findIndex((x) => x.id === o.id); }
        else assignDeep(arr[i], o.val);
        this.K.set(key, o.v);
        this.R.set(key, S(arr[i]));
      } else if (o.t === 'upd') {
        const el = arr[i];
        if (!this.R.has(key) || S(el) === this.R.get(key)) { assignDeep(el, o.val); this.R.set(key, S(el)); }
        else { assignDeep(el, merge(JSON.parse(this.R.get(key)), clone(el), o.val)); this.R.set(key, S(o.val)); }
        this.K.set(key, o.v);
      } else if (o.t === 'del') {
        // changed here meanwhile: it stays, and goes back to the server as new
        if (i >= 0 && (!this.R.has(key) || S(arr[i]) === this.R.get(key))) arr.splice(i, 1);
        this.K.delete(key);
        this.R.delete(key);
      } else if (o.t === 'mov' && i >= 0) {
        const [el] = arr.splice(i, 1);
        arr.splice(at(o.after), 0, el);
      }
      if (l === 'parts') arr.sort(byTime);
      touched.add(l);
    }
    return touched;
  }

  /** Everything here sent (before leaving, downloading, duplicating…). */
  async flush() {
    for (let i = 0; i < 20 && !this.stopped && (this.busy || this.diff(true).length); i++) {
      clearTimeout(this.timer);
      this.timer = null;
      if (this.busy) await new Promise((r) => setTimeout(r, 120)); else await this.run();
    }
  }
}
