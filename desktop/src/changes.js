/**
 * The changes an app lists in its assets/version.js (CHANGES: [{ v, date, items: [[en, it]] }], newest first), read
 * without running the file: a small reader of literals (arrays, objects, strings, numbers). Anything else: [].
 */
function readLiteral(src, at) {
  let i = at;
  const ws = () => {
    for (;;) {
      while (i < src.length && /\s/.test(src[i])) i++;
      if (src.startsWith('//', i)) { const n = src.indexOf('\n', i); i = n < 0 ? src.length : n + 1; continue; }
      if (src.startsWith('/*', i)) { const n = src.indexOf('*/', i + 2); if (n < 0) throw new Error('comment'); i = n + 2; continue; }
      return;
    }
  };
  const str = () => {
    const q = src[i++];
    let out = '';
    while (i < src.length && src[i] !== q) {
      let c = src[i++];
      if (q === '`' && c === '$' && src[i] === '{') throw new Error('template');
      if (c === '\\') {
        c = src[i++];
        if (c === 'n') out += '\n'; else if (c === 't') out += '\t'; else if (c === 'r') out += '\r';
        else if (c === 'u') {
          if (src[i] === '{') { const e = src.indexOf('}', i); out += String.fromCodePoint(parseInt(src.slice(i + 1, e), 16)); i = e + 1; }
          else { out += String.fromCharCode(parseInt(src.slice(i, i + 4), 16)); i += 4; }
        } else if (c === '\n') { /* a line continued */ } else out += c;
      } else {
        if (c === '\n' && q !== '`') throw new Error('string');
        out += c;
      }
    }
    if (src[i++] !== q) throw new Error('string');
    return out;
  };
  const value = (depth) => {
    if (depth > 8) throw new Error('depth');
    ws();
    const c = src[i];
    if (c === '[') {
      i++; const a = [];
      for (;;) { ws(); if (src[i] === ']') { i++; return a; } a.push(value(depth + 1)); ws(); if (src[i] === ',') i++; else if (src[i] !== ']') throw new Error('array'); }
    }
    if (c === '{') {
      i++; const o = {};
      for (;;) {
        ws(); if (src[i] === '}') { i++; return o; }
        let k;
        if (src[i] === '"' || src[i] === "'") k = str();
        else { const m = /^[A-Za-z_$][\w$]*/.exec(src.slice(i, i + 64)); if (!m) throw new Error('key'); k = m[0]; i += k.length; }
        ws(); if (src[i++] !== ':') throw new Error('colon');
        const v = value(depth + 1);
        if (k !== '__proto__') o[k] = v;
        ws(); if (src[i] === ',') i++; else if (src[i] !== '}') throw new Error('object');
      }
    }
    if (c === '"' || c === "'" || c === '`') return str();
    const m = /^(-?\d+(?:\.\d+)?|true|false|null)\b/.exec(src.slice(i, i + 32));
    if (!m) throw new Error('value');
    i += m[0].length;
    return JSON.parse(m[0]);
  };
  return value(0);
}

/** version.js → [{ v, date, items: [[en, it]] }], newest first (at most `max` releases). */
function parseChanges(src, max = 60) {
  const m = /\bCHANGES\s*=\s*/.exec(String(src || ''));
  if (!m) return [];
  let list;
  try { list = readLiteral(src, m.index + m[0].length); } catch { return []; }
  if (!Array.isArray(list)) return [];
  return list.slice(0, max).map((r) => ({
    v: typeof r?.v === 'string' ? r.v : '',
    date: typeof r?.date === 'string' ? r.date : '',
    items: (Array.isArray(r?.items) ? r.items : []).map((x) => (typeof x === 'string' ? [x, x] : Array.isArray(x) ? [String(x[0] ?? ''), String(x[1] ?? x[0] ?? '')] : null)).filter((x) => x && (x[0] || x[1])),
  })).filter((r) => r.v && r.items.length);
}

/** 1.10.0 > 1.9.2 (numbers only; anything after them ignored) */
const vnum = (v) => String(v || '').split('.').map((x) => parseInt(x, 10) || 0);
const vcmp = (a, b) => { const x = vnum(a), y = vnum(b); for (let k = 0; k < Math.max(x.length, y.length, 3); k++) { if ((x[k] || 0) !== (y[k] || 0)) return (x[k] || 0) > (y[k] || 0) ? 1 : -1; } return 0; };

/** The releases after `from` up to `to` (both versions; `from` unknown: only `to`), newest first, at most `max`. */
function changesBetween(changes, from, to, max = 12) {
  if (!to || !Array.isArray(changes)) return [];
  if (from && vcmp(to, from) <= 0) return [];
  return changes.filter((r) => vcmp(r.v, to) <= 0 && (from ? vcmp(r.v, from) > 0 : vcmp(r.v, to) === 0)).slice(0, max);
}

module.exports = { parseChanges, changesBetween, vcmp };
