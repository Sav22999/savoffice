/**
 * A spelling checker that reads the dictionaries of Hunspell (.aff + .dic), as LibreOffice, Firefox and Chrome do: is this word
 * right, and which words are near a wrong one. Nothing here knows about pages: it runs in worker.js, and in Node for the tests.
 *
 *   const d = new Speller(aff, dic); d.ok('perché') → true; d.suggest('perchè') → ['perché', …]
 *
 * The forms are not written out (the Italian dictionary has 95,000 roots and millions of forms): a word loses its endings and
 * its beginnings one by one until a root with that rule is found. Not done: what no dictionary in use here has (COMPLEXPREFIXES,
 * PHONE, a second beginning).
 */
const NONE = '';
const up1 = (w) => w.charAt(0).toUpperCase() + w.slice(1), low1 = (w) => w.charAt(0).toLowerCase() + w.slice(1);

export class Speller {
  constructor(aff, dic) {
    this.words = new Map(); // root → the flags of each of its entries: [Set, Set…]
    this.pfx = new Map();
    this.sfx = new Map(); // what a rule adds → its rules: [{f, strip, re, cont}]
    this.cross = {};
    this.rep = [];
    this.map = [];
    this.iconv = [];
    this.alias = null;
    this.comp = { min: 3, rules: [] };
    this.try = 'esianrtolcdugmphbyfvkwz';
    this.key = 'qwertyuiop|asdfghjkl|zxcvbnm';
    this.kind = 'char';
    this.sets = new Map();
    this.readAff(aff);
    this.readDic(dic);
  }

  // ------------------------------------------------------------------ the two files

  flags(s) {
    if (!s) return null;
    if (this.alias && /^\d+$/.test(s)) return this.alias[+s - 1] || null;
    let set = this.sets.get(s);
    if (!set) {
      set = new Set(this.kind === 'long' ? s.match(/../gs) || [] : this.kind === 'num' ? s.split(',') : [...s]);
      this.sets.set(s, set);
    }
    return set;
  }

  readAff(text) {
    const left = {}; // PFX and SFX: how many lines a rule still has
    for (const line of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
      const p = line.trim().split(/\s+/), k = p[0];
      if (!k || k[0] === '#') continue;
      if (k === 'PFX' || k === 'SFX') {
        const id = k + p[1];
        if (!left[id]) { left[id] = +p[3] || 0; this.cross[id] = p[2] === 'Y'; continue; }
        left[id]--;
        const [add, cont] = (p[3] || '0').split('/'), a = add === '0' ? NONE : add, cond = p[4] || '.';
        const e = { f: p[1], strip: p[2] === '0' ? NONE : p[2], re: cond === '.' ? null : when(cond, k === 'SFX'), cont: this.flags(cont) };
        const m = k === 'PFX' ? this.pfx : this.sfx;
        if (m.has(a)) m.get(a).push(e); else m.set(a, [e]);
      } else if (k === 'FLAG') this.kind = { long: 'long', num: 'num' }[p[1]] || 'char';
      else if (k === 'AF') { if (!this.alias) this.alias = []; else this.alias.push(new Set(this.kind === 'long' ? p[1].match(/../gs) : this.kind === 'num' ? p[1].split(',') : [...p[1]])); }
      else if (k === 'TRY') this.try = p[1];
      else if (k === 'KEY') this.key = p[1];
      else if (k === 'REP' && p.length > 2) this.rep.push([new RegExp(p[1].replace(/[.*+?()[\]{}|\\]/g, '\\$&').replace(/_/g, ' '), 'g'), p[2].replace(/_/g, ' ')]);
      else if (k === 'MAP' && !/^\d+$/.test(p[1])) this.map.push([...p[1].replace(/[()]/g, '')]);
      else if (k === 'ICONV' && p.length > 2) this.iconv.push([p[1], p[2]]);
      else if (['NOSUGGEST', 'FORBIDDENWORD', 'NEEDAFFIX', 'KEEPCASE', 'ONLYINCOMPOUND', 'COMPOUNDFLAG', 'COMPOUNDBEGIN', 'COMPOUNDMIDDLE', 'COMPOUNDEND', 'COMPOUNDPERMITFLAG', 'CIRCUMFIX'].includes(k)) this[k] = p[1];
      else if (k === 'COMPOUNDMIN') this.comp.min = +p[1] || 1;
      else if (k === 'COMPOUNDRULE' && !/^\d+$/.test(p[1])) this.comp.rules.push(p[1]);
      else if (k === 'CHECKSHARPS') this.sharps = true;
    }
    this.sfxMax = Math.max(0, ...[...this.sfx.keys()].map((s) => s.length));
    this.pfxMax = Math.max(0, ...[...this.pfx.keys()].map((s) => s.length));
    this.compound = !!(this.COMPOUNDFLAG || this.COMPOUNDBEGIN);
  }

  readDic(text) {
    const none = new Set();
    for (const raw of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
      if (!raw || raw[0] === '\t' || raw[0] === '#' || raw[0] === ' ') continue;
      if (raw[0] === '/' ) continue; // the notes at the head of the Italian one
      const line = raw.split(/[\t ]/, 1)[0], at = line.search(/(?<!\\)\//);
      const w = (at < 0 ? line : line.slice(0, at)).replace(/\\\//g, '/'), f = at < 0 ? none : this.flags(line.slice(at + 1)) || none;
      if (!w || /^\d+$/.test(w)) continue;
      const had = this.words.get(w);
      if (had) had.push(f); else this.words.set(w, [f]);
    }
  }

  // ------------------------------------------------------------------ is it right

  /** The entries of the root r that pass the test. */
  root(r, test) { const l = this.words.get(r); return !!l && l.some(test); }

  /** Is w a form of a root? part: '' alone, or its place in a compound word ('B', 'M', 'E'). */
  form(w, part = NONE) {
    const bad = this.FORBIDDENWORD, need = this.NEEDAFFIX, only = this.ONLYINCOMPOUND;
    const place = part ? [this.COMPOUNDFLAG, { B: this.COMPOUNDBEGIN, M: this.COMPOUNDMIDDLE, E: this.COMPOUNDEND }[part]].filter(Boolean) : null;
    // in a compound word the permission is of the root or of the ending
    const fits = (set, ...conts) => (place ? place.some((x) => set.has(x) || conts.some((c) => c?.has(x))) : !(only && (set.has(only) || conts.some((c) => c?.has(only)))));
    const good = (set) => !(bad && set.has(bad));
    if (this.root(w, (s) => good(s) && !(need && s.has(need)) && fits(s))) return true;
    // the endings (and an ending on an ending)
    const ends = (x, pre, cont) => {
      for (let n = Math.min(this.sfxMax, x.length); n >= 0; n--) {
        const list = this.sfx.get(x.slice(x.length - n));
        if (!list) continue;
        const stem = x.slice(0, x.length - n);
        for (const e of list) {
          const r = stem + e.strip;
          if (!r || (e.re && !e.re.test(r)) || (pre && !this.cross['SFX' + e.f])) continue;
          if (cont && !e.cont?.has(cont)) continue; // under an ending: this one must allow it
          if (pre && this.CIRCUMFIX && !!pre.cont?.has(this.CIRCUMFIX) !== !!e.cont?.has(this.CIRCUMFIX)) continue;
          if (!pre && this.CIRCUMFIX && e.cont?.has(this.CIRCUMFIX)) continue;
          if (!cont && need && e.cont?.has(need) && !pre) continue;
          if (this.root(r, (s) => s.has(e.f) && good(s) && (!pre || s.has(pre.f) || e.cont?.has(pre.f)) && fits(s, e.cont, pre?.cont))) return true;
          if (!cont && this.twice.has(e.f) && ends(r, pre, e.f)) return true;
        }
      }
      return false;
    };
    if (ends(w, null, NONE)) return true;
    for (let n = Math.min(this.pfxMax, w.length - 1); n >= 0; n--) {
      const list = this.pfx.get(w.slice(0, n));
      if (!list) continue;
      const rest = w.slice(n);
      for (const p of list) {
        const r = p.strip + rest;
        if (p.re && !p.re.test(r)) continue;
        if (this.root(r, (s) => s.has(p.f) && good(s) && !(need && s.has(need) && !p.cont) && !(this.CIRCUMFIX && p.cont?.has(this.CIRCUMFIX)) && fits(s, p.cont))) return true;
        if (this.cross['PFX' + p.f] && ends(r, p, NONE)) return true;
      }
    }
    return false;
  }

  /** The endings that can go on another ending. */
  get twice() {
    if (!this._twice) { this._twice = new Set(); for (const l of this.sfx.values()) for (const e of l) if (e.cont) for (const f of e.cont) if (('SFX' + f) in this.cross) this._twice.add(f); }
    return this._twice;
  }

  forbidden(w) { return !!this.FORBIDDENWORD && this.root(w, (s) => s.has(this.FORBIDDENWORD)); }

  /** A word made of words (German): each part a form that may stand there. A noun inside is written small. */
  joined(w, from = NONE, depth = 0) {
    const min = this.comp.min;
    if (depth > 3 || w.length < min * 2 - (depth ? min : 0)) return false;
    if (depth && this.partOk(w, 'E')) return true;
    for (let i = min; i <= w.length - min; i++) {
      if (this.partOk(w.slice(0, i), depth ? 'M' : 'B') && this.joined(w.slice(i), from, depth + 1)) return true;
    }
    return false;
  }

  partOk(p, where) {
    const k = where + p, c = (this.parts ||= new Map());
    let v = c.get(k);
    if (v === undefined) {
      if (c.size > 20000) c.clear();
      v = this.form(p, where);
      c.set(k, v);
    }
    return v;
  }

  exact(w) { return !this.forbidden(w) && (this.form(w) || (this.compound && w.length < 60 && this.joined(w))); }

  /** Is the word right, as it is written here (at the start of a sentence, all in capitals)? */
  ok(word) {
    let w = word;
    for (const [a, b] of this.iconv) if (w.includes(a)) w = w.split(a).join(b);
    const c = (this.seen ||= new Map()), had = c.get(w);
    if (had !== undefined) return had;
    if (c.size > 50000) c.clear();
    const v = this.check(w);
    c.set(w, v);
    return v;
  }

  check(w) {
    if (this.exact(w)) return true;
    const low = w.toLowerCase();
    if (low === w) return false;
    if (w === w.toUpperCase() && w.length > 1) return this.exact(low) || this.exact(up1(low)) || low.split("'").length === 2 && this.exact(low.replace(/'(.)/, (m, x) => "'" + x.toUpperCase())) || (!!this.sharps && low.includes('ss') && this.exact(low.replace('ss', 'ß')));
    if (w === up1(low)) return this.exact(low);
    return false;
  }

  // ------------------------------------------------------------------ which words are near

  suggest(word, max = 6) {
    let w = word;
    for (const [a, b] of this.iconv) if (w.includes(a)) w = w.split(a).join(b);
    const caps = w.length > 1 && w === w.toUpperCase(), first = !caps && w.charAt(0) !== w.charAt(0).toLowerCase();
    const base = caps ? w.toLowerCase() : w, out = new Map(), t0 = Date.now();
    const show = (s) => (caps ? s.toUpperCase() : first ? up1(s) : s);
    const quiet = this.NOSUGGEST;
    const add = (s, score) => {
      if (s === w || /^[-']|-$/.test(s) || (quiet && this.root(s, (f) => f.has(quiet)))) return;
      const v = show(s);
      if (v !== w && (!out.has(v) || out.get(v) > score)) out.set(v, score);
    };
    const probe = (s, score) => { if (s && this.exact(s)) add(s, score); else if (first && s && this.exact(low1(s))) add(low1(s), score); };
    const list = first ? [low1(base), base] : [base, up1(base)];
    for (const b of list) {
      const pen = b === list[0] ? 0 : 0.4;
      probe(b, pen);
      for (const [x, y] of SLIPS) if (b.includes(x)) probe(b.replace(x, y), 0.6 + pen);
      // what people of this language get wrong, as the dictionary says
      for (const [re, to] of this.rep) for (const m of b.matchAll(re)) { const s = b.slice(0, m.index) + to + b.slice(m.index + m[0].length); if (s.includes(' ')) { if (s.split(' ').every((x) => this.exact(x))) add(s, 1.2 + pen); } else probe(s, 0.8 + pen); }
      // the same letter with another accent
      for (let i = 0; i < b.length; i++) for (const s of same(b[i])) probe(b.slice(0, i) + s + b.slice(i + 1), 0.5 + pen + (i === b.length - 1 ? 0 : 0.2));
      this.near(b, (s, score) => probe(s, score + pen));
      // a space forgotten
      for (let i = 1; i < b.length; i++) { const x = b.slice(0, i), y = b.slice(i); if ((x.length > 1 || /[aeoiuè]/i.test(x)) && (y.length > 1 || /[aeoiuè]/i.test(y)) && this.exact(x) && this.exact(y)) add(x + ' ' + y, 2.2 + pen + 2 / Math.min(x.length, y.length)); }
      if (out.size >= max && pen === 0) break;
    }
    // nothing near enough: two mistakes in the same word
    if (![...out.values()].some((s) => s < 2) && base.length > 3) {
      const seen = new Set(), b = list[0];
      this.near(b, (s1, a) => { if (Date.now() - t0 > 350 || seen.has(s1)) return; seen.add(s1); this.near(s1, (s2, c) => { if (!seen.has(s2)) { seen.add(s2); probe(s2, a + c + 0.6); } }, true); });
    }
    return [...out].sort((a, b) => a[1] - b[1] || Math.abs(a[0].length - w.length) - Math.abs(b[0].length - w.length)).slice(0, max).map((x) => x[0]);
  }

  /** Every word one mistake away, with how likely that mistake is (less is likelier). few: only the commonest letters. */
  near(b, say, few = false) {
    const letters = few ? [...this.try.slice(0, 14)] : [...new Set(this.try.toLowerCase() + "'")], n = b.length;
    for (let i = 0; i < n - 1; i++) if (b[i] !== b[i + 1]) say(b.slice(0, i) + b[i + 1] + b[i] + b.slice(i + 2), 1);
    for (let i = 0; i < n; i++) say(b.slice(0, i) + b.slice(i + 1), b[i] === b[i + 1] || b[i] === b[i - 1] ? 0.7 : 1.3);
    for (let i = 0; i <= n; i++) {
      for (const c of letters) {
        // a double letter forgotten is the commonest mistake of all
        say(b.slice(0, i) + c + b.slice(i), c === b[i] || c === b[i - 1] ? 0.7 : i === 0 ? 1.8 : 1.35);
        if (i < n && c !== b[i]) say(b.slice(0, i) + c + b.slice(i + 1), (this.beside(c, b[i]) ? 1.2 : 1.6) + (i === 0 ? 0.6 : 0));
      }
    }
  }

  beside(a, b) {
    if (!this.keys) { this.keys = new Map(); this.key.split('|').forEach((row, y) => [...row].forEach((c, x) => { if (!this.keys.has(c)) this.keys.set(c, [x, y]); })); }
    const p = this.keys.get(a), q = this.keys.get(b);
    return !!p && !!q && Math.abs(p[0] - q[0]) <= 1 && Math.abs(p[1] - q[1]) <= 1;
  }
}

// slips the dictionaries do not list
const SLIPS = [['aqu', 'acqu'], ['cqu', 'qu'], ['quo', 'cuo'], ['cuo', 'quo'], ['scenz', 'scienz'], ['ngn', 'gn'], ['nb', 'mb'], ['np', 'mp'], ['aü', 'äu'], ['nt', "n't"], ['wi', 'whi'], ['we', 'whe'], ['ie', 'ei'], ['ei', 'ie']];
const FAMILY = ['aàáâäãåąă', 'eèéêëę', 'iìíîï', 'oòóôöõ', 'uùúûü', 'cçć', 'nñń', 'yýÿ', 'sßśș', 'lł', 'zźż', 'tț'];
/** The condition of a rule as an expression (a «-» inside [ ] is a letter, not a range). The same few come back all the time. */
const conds = new Map();
const when = (cond, end) => {
  const k = (end ? '$' : '^') + cond;
  if (!conds.has(k)) { const c = cond.replace(/\[[^\]]*\]/g, (x) => x.replace(/-/g, '\\-')); conds.set(k, new RegExp(end ? `(?:${c})$` : `^(?:${c})`, 'u')); }
  return conds.get(k);
};
const same = (c) => { const f = FAMILY.find((x) => x.includes(c)); return f ? [...f].filter((x) => x !== c) : []; };
