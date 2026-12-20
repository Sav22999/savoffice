/**
 * Opening a PPT (PowerPoint 97-2003, binary), without libraries: [MS-PPT] records with the drawings of [MS-ODRAW] inside.
 * Each slide keeps its shapes with their place, turn and flips (rectangles, rounded ones, ellipses, triangles, stars,
 * arrows… free forms as paths, lines with their heads, groups opened up), their fill (colour, gradient, picture) and line,
 * the text with its paragraphs and runs (typeface, size, bold, italic, underline, colour, raised or lowered, alignment,
 * line spacing, bullets) over the styles of the master, the pictures with their crop (PNG, JPEG, BMP), the background,
 * the shapes of the master behind the slide, hidden slides and the speaker notes.
 *
 * A file SavPresentations wrote carries the presentation itself too ("SavPresentations" stream, export-ppt.js): while the
 * stream of PowerPoint is still the one it wrote, that opens, exactly as it was. pptUnread says what a file has that this
 * reader leaves out (objects, charts, tables, animations, transitions, links, comments, metafile pictures): such a file
 * is not written over from SavDrive (editor.js).
 */
import {cfb, checkOf} from './cfb.js';
import {makeSlide} from './layouts.js';
import {context, FONTS} from './themes.js';
import {uid, uploadPicture} from './core.js';
import {esc} from './richtext.js';
import {fixSlide} from './model.js';
import {SHAPES} from './shapes.js';

const MU = 6; // master units in a CSS pixel (576 an inch)
const WIN = '€\x81‚ƒ„…†‡ˆ‰Š‹Œ\x8dŽ\x8f\x90‘’“”•–—˜™š›œ\x9džŸ';
const latin = (u8) => { let s = ''; for (const c of u8) s += c >= 0x80 && c < 0xa0 ? WIN[c - 0x80] : String.fromCharCode(c); return s; };
const hex2 = (n) => n.toString(16).padStart(2, '0');
const rgbHex = (r, g, b) => '#' + hex2(r & 255) + hex2(g & 255) + hex2(b & 255);
// MSOSPT, the shapes of PowerPoint, as those of SavPresentations (shapes.js); the others become rectangles
const SPT = {1: 'rect', 2: 'round', 3: 'ellipse', 4: 'diamond', 5: 'triangle', 6: 'rtriangle', 7: 'parallelogram', 8: 'trapezoid', 9: 'hexagon', 10: 'octagon', 11: 'plus', 12: 'star', 13: 'arrow', 15: 'homeplate', 21: 'round', 23: 'ring', 55: 'chevron', 56: 'pentagon', 58: 'burst', 59: 'burst', 60: 'burst', 61: 'speech', 62: 'speech', 64: 'wave', 69: 'arrow2', 71: 'burst', 72: 'burst', 74: 'heart', 92: 'burst', 95: 'arch', 106: 'cloud', 184: 'moon', 187: 'star4'};
const LINES = new Set([20, 32, 33, 34, 35, 36, 37, 38, 39, 40]);
/** The name of a shape (wzName): a shape of SavPresentations drawn as a free form by export-ppt.js carries its own. */
const nameOf = (pr) => { const d = pr.get(0x0380)?.data; if (!d) return ''; const s = new TextDecoder('utf-16le').decode(d); return s.slice(0, s.indexOf('\0') < 0 ? s.length : s.indexOf('\0')); };


/** The records of the stream of PowerPoint: {type, ver, inst, start, len, end}, and the children of a container. */
function reader(doc) {
  const v = new DataView(doc.buffer, doc.byteOffset, doc.byteLength);
  const at = (p) => {
    if (p < 0 || p + 8 > doc.length) return null;
    const vi = v.getUint16(p, true), len = v.getUint32(p + 4, true);
    return {type: v.getUint16(p + 2, true), ver: vi & 15, inst: vi >> 4, start: p + 8, len: Math.min(len, doc.length - p - 8), end: p + 8 + Math.min(len, doc.length - p - 8)};
  };
  const kids = (r) => {
    const out = [];
    for (let p = r.start; p + 8 <= r.end;) { const k = at(p); if (!k) break; out.push(k); p = k.end; }
    return out;
  };
  const find = (r, type, inst) => kids(r).find((k) => k.type === type && (inst == null || k.inst === inst));
  const deep = (r, type, out = []) => { for (const k of kids(r)) { if (k.type === type) out.push(k); if (k.ver === 15) deep(k, type, out); } return out; };
  return {v, at, kids, find, deep, bytes: (r) => doc.subarray(r.start, r.end)};
}

/** Where each persist object starts: the edits from the last one back (UserEditAtom), each with its persist directory. */
function persistMap(R, doc, current) {
  const map = new Map(), seen = new Set();
  let edit = current && current.length >= 20 ? new DataView(current.buffer, current.byteOffset).getUint32(16, true) : -1, docRef = 0;
  if (!(edit >= 0 && R.at(edit)?.type === 0x0ff5)) { // without Current User: the last edit in the stream
    edit = -1;
    for (let p = 0, k; (k = R.at(p)); p = k.end) if (k.type === 0x0ff5) edit = p;
  }
  while (edit >= 0 && !seen.has(edit)) {
    seen.add(edit);
    const u = R.at(edit);
    if (!u || u.type !== 0x0ff5 || u.len < 20) break;
    if (!docRef) docRef = R.v.getUint32(u.start + 16, true);
    const pd = R.at(R.v.getUint32(u.start + 12, true));
    if (pd?.type === 0x1772) for (let p = pd.start; p + 4 <= pd.end;) {
      const w = R.v.getUint32(p, true), id = w & 0xfffff, n = w >>> 20;
      p += 4;
      for (let i = 0; i < n && p + 4 <= pd.end; i++, p += 4) if (!map.has(id + i)) map.set(id + i, R.v.getUint32(p, true));
    }
    const last = R.v.getUint32(u.start + 8, true);
    edit = last ? last : -1;
  }
  return {map, docRef};
}

/** The properties of a shape (OfficeArtFOPT and its secondary and tertiary): pid -> {op, data}. */
function props(R, sp) {
  const out = new Map();
  for (const r of R.kids(sp)) {
    if (r.type !== 0xf00b && r.type !== 0xf121 && r.type !== 0xf122) continue;
    let p = r.start, extra = r.start + r.inst * 6;
    for (let i = 0; i < r.inst && p + 6 <= r.end; i++, p += 6) {
      const id = R.v.getUint16(p, true), op = R.v.getUint32(p + 2, true), pid = id & 0x3fff;
      let data = null;
      if (id & 0x8000) { data = R.bytes({start: extra, end: Math.min(r.end, extra + op)}); extra += op; }
      if (!out.has(pid)) out.set(pid, {op, data});
    }
  }
  return out;
}

/** The paragraph and character runs of a TextPFException and a TextCFException: their fields, and where the next one starts. */
function pfAt(v, p, end) {
  const m = v.getUint32(p, true), o = {};
  p += 4;
  const u16 = () => { const x = p + 2 <= end ? v.getUint16(p, true) : 0; p += 2; return x; }, i16 = () => { const x = p + 2 <= end ? v.getInt16(p, true) : 0; p += 2; return x; };
  if (m & 0xf) { const f = u16(); if (m & 1) o.bullet = !!(f & 1); }
  if (m & 0x80) o.bulletChar = u16();
  if (m & 0x10) u16();
  if (m & 0x40) i16();
  if (m & 0x20) p += 4;
  if (m & 0x800) o.align = u16();
  if (m & 0x1000) o.lineSpacing = i16();
  if (m & 0x2000) o.before = i16();
  if (m & 0x4000) o.after = i16();
  if (m & 0x100) o.left = i16();
  if (m & 0x400) o.indent = i16();
  if (m & 0x8000) u16();
  if (m & 0x100000) { const n = u16(); p += n * 4; }
  if (m & 0x10000) u16();
  if (m & 0xe0000) u16();
  if (m & 0x200000) u16();
  return {o, p};
}
function cfAt(v, p, end) {
  const m = v.getUint32(p, true), o = {};
  p += 4;
  const u16 = () => { const x = p + 2 <= end ? v.getUint16(p, true) : 0; p += 2; return x; };
  if (m & 0xffff) { const s = u16(); if (m & 1) o.b = !!(s & 1); if (m & 2) o.i = !!(s & 2); if (m & 4) o.u = !!(s & 4); }
  if (m & 0x10000) o.font = u16();
  if (m & 0x200000) u16();
  if (m & 0x400000) u16();
  if (m & 0x800000) u16();
  if (m & 0x20000) o.size = u16();
  if (m & 0x40000) { o.color = p + 4 <= end ? [v.getUint8(p), v.getUint8(p + 1), v.getUint8(p + 2), v.getUint8(p + 3)] : null; p += 4; }
  if (m & 0x80000) { o.pos = p + 2 <= end ? v.getInt16(p, true) : 0; p += 2; }
  if (m & 0x100000) p += 4;
  if (m & 0x1000000) u16();
  if (m & 0x2000000) u16();
  if (m & 0x4000000) p += 4;
  return {o, p};
}

/** The styles of a master by text type (TextMasterStyleAtom): [{pf, cf}] by indent level. */
function masterStyles(R, master) {
  const out = {};
  for (const r of R.kids(master).filter((k) => k.type === 0x0fa3)) {
    const levels = [];
    let p = r.start;
    const n = R.v.getUint16(p, true);
    p += 2;
    for (let i = 0; i < n && i < 5 && p < r.end; i++) {
      let lvl = i;
      if (r.inst >= 5) { lvl = R.v.getUint16(p, true); p += 2; }
      const pf = pfAt(R.v, p, r.end);
      const cf = cfAt(R.v, pf.p, r.end);
      p = cf.p;
      levels[lvl] = {pf: pf.o, cf: cf.o};
    }
    out[r.inst] = levels;
  }
  return out;
}

/**
 * What a .ppt has that this reader leaves out, so that it is not written over: OLE objects and charts, sounds and
 * films, links (ExObjList), animations, transitions, comments, tables, metafile pictures. A file SavPresentations wrote
 * and nobody changed has nothing of the kind.
 */
export function pptUnread(bytes) {
  try {
    const f = cfb(bytes), doc = f.stream('PowerPoint Document');
    if (!doc) return true;
    if (own(f, doc)) return false;
    const R = reader(doc), {map, docRef} = persistMap(R, doc, f.stream('Current User'));
    const objs = [...map.values()].map((o) => R.at(o)).filter(Boolean);
    const dr = map.has(docRef) && R.at(map.get(docRef));
    if (dr && R.find(dr, 0x0409)) return true; // objects, charts, media and links
    for (const o of objs) {
      if (o.type !== 0x03ee) continue;
      // animations (old and new), comments, tables, transitions
      if (R.deep(o, 0x0ff1).length || R.deep(o, 0xf144).length || R.deep(o, 0x2ee0).length) return true;
      const ss = R.find(o, 0x03f9);
      if (ss && ss.len >= 10 && R.v.getUint8(ss.start + 9)) return true;
      for (const sp of R.deep(o, 0xf004)) { const pr = props(R, sp); if (pr.has(0x03a0) || pr.has(0x03a1)) return true; }
    }
    const pics = f.stream('Pictures'), P = pics && reader(pics);
    if (P) for (let p = 0, k; (k = P.at(p)); p = k.end) if (k.type >= 0xf01a && k.type <= 0xf01c) return true;
    return false;
  } catch { return true; }
}

/** The presentation SavPresentations keeps in its own file, while the stream of PowerPoint is still the one it wrote. */
function own(f, doc) {
  const s = f.stream('SavPresentations');
  if (!s) return null;
  try { const j = JSON.parse(new TextDecoder().decode(s)); return j && j.check === checkOf(doc) && Array.isArray(j.slides) ? j : null; } catch { return null; }
}

/** The pictures of the file, by their number in the store (1, 2…): {type, bytes} or null (metafiles are not drawn). */
function pictureStore(f, R, dgg) {
  const pics = f.stream('Pictures'), out = [null];
  const blip = (r, src) => {
    if (!r) return null;
    const T = {0xf01d: 'image/jpeg', 0xf02a: 'image/jpeg', 0xf01e: 'image/png', 0xf01f: 'dib', 0xf029: 'image/tiff'}[r.type];
    if (!T) return null;
    const twoUids = [0x46b, 0x6e3, 0x6e1, 0x7a9, 0x6e5].includes(r.inst), data = src.subarray(r.start + (twoUids ? 33 : 17), r.end);
    if (T !== 'dib') return {type: T, bytes: data};
    // a DIB: a BMP with its file header
    const dv = new DataView(data.buffer, data.byteOffset, data.byteLength), hs = dv.getUint32(0, true), bits = dv.getUint16(14, true), used = hs >= 36 ? dv.getUint32(32, true) : 0;
    const pal = (used || (bits <= 8 ? 1 << bits : 0)) * 4 + (hs === 40 && dv.getUint32(16, true) === 3 ? 12 : 0), out2 = new Uint8Array(14 + data.length), o = new DataView(out2.buffer);
    out2.set([0x42, 0x4d]); o.setUint32(2, out2.length, true); o.setUint32(10, 14 + hs + pal, true); out2.set(data, 14);
    return {type: 'image/bmp', bytes: out2};
  };
  const store = dgg && R.find(dgg, 0xf001);
  if (!store) return out;
  const P = pics && reader(pics);
  for (const e of R.kids(store)) {
    if (e.type === 0xf007) {
      const size = R.v.getUint32(e.start + 20, true), delay = R.v.getUint32(e.start + 28, true), name = R.v.getUint8(e.start + 33);
      const inside = e.start + 36 + name < e.end ? R.at(e.start + 36 + name) : null;
      out.push(inside ? blip(inside, R.bytes({start: 0, end: R.v.byteLength})) : P && size ? blip(P.at(delay), pics) : null);
    } else out.push(blip(e, R.bytes({start: 0, end: R.v.byteLength})));
  }
  return out;
}

export async function readPpt(bytes, name) {
  const f = cfb(bytes), doc = f.stream('PowerPoint Document');
  if (!doc) throw new Error('unknown file');
  const title = name.replace(/\.ppt$/i, '');
  const mine = own(f, doc);
  if (mine) return readOwn(f, mine, title);
  try {
    const out = await readDrawn(f, doc, title);
    if (out?.slides.length) return out;
  } catch (e) { console.warn('ppt', e); }
  return readTexts(f, doc, title);
}

/** The file SavPresentations wrote: its presentation, with the pictures taken from the file. */
async function readOwn(f, j, title) {
  const R = reader(f.stream('PowerPoint Document')), {map, docRef} = persistMap(R, f.stream('PowerPoint Document'), f.stream('Current User'));
  const dr = R.at(map.get(docRef)), dg = dr && R.find(dr, 0x040b), store = pictureStore(f, R, dg && R.find(dg, 0xf000));
  const srcs = {};
  for (const [src, ix] of Object.entries(j.pictures || {})) {
    const p = store[ix];
    if (p) try { srcs[src] = (await uploadPicture(new File([p.bytes], 'picture.' + p.type.split('/')[1], {type: p.type}))).src; } catch { /* left empty */ }
  }
  const slides = j.slides.map((s) => {
    const d = fixSlide(s.d);
    if (d.bg?.src) d.bg.src = srcs[d.bg.src] || '';
    if (d.bg?.t === 'i' && !d.bg.src) delete d.bg;
    for (const el of Object.values(d.els)) { if (el.src) el.src = srcs[el.src] || ''; if (el.poster) el.poster = srcs[el.poster] || ''; if (el.vid?.startsWith('m:') || el.vid?.startsWith('l:')) el.vid = ''; }
    return {sid: s.sid, pos: s.pos, d};
  });
  return {title: j.title || title, meta: j.meta, slides};
}

/** Any other file: the drawings of its slides. */
async function readDrawn(f, doc, title) {
  const R = reader(doc), {map, docRef} = persistMap(R, doc, f.stream('Current User'));
  const obj = (id) => (map.has(id) ? R.at(map.get(id)) : null);
  const dr = obj(docRef);
  if (!dr || dr.type !== 0x03e8) return null;
  // size, typefaces, defaults of the shapes, pictures
  let W = 960, H = 720;
  const da = R.find(dr, 0x03e9);
  if (da) { W = Math.round(R.v.getInt32(da.start, true) / MU); H = Math.round(R.v.getInt32(da.start + 4, true) / MU); }
  W = Math.max(200, Math.min(4000, W)); H = Math.max(200, Math.min(4000, H));
  const env = R.find(dr, 0x03f2), fonts = [];
  const fc = env && R.find(env, 0x07d5);
  if (fc) for (const fe of R.kids(fc).filter((k) => k.type === 0x0fb7)) { let s = new TextDecoder('utf-16le').decode(R.bytes({start: fe.start, end: fe.start + 64})); s = s.slice(0, s.indexOf('\0') < 0 ? 32 : s.indexOf('\0')); fonts[fe.inst] = s; }
  const docStyles = env ? masterStyles(R, env) : {};
  const dgr = R.find(dr, 0x040b), dgg = dgr && R.find(dgr, 0xf000);
  const store = pictureStore(f, R, dgg);
  const uploads = new Map();
  const picture = async (ix) => {
    const p = store[ix];
    if (!p) return null;
    if (!uploads.has(ix)) uploads.set(ix, (async () => { try { return (await uploadPicture(new File([p.bytes], 'picture.' + p.type.split('/')[1], {type: p.type}))).src; } catch { return null; } })());
    return uploads.get(ix);
  };
  // the slides in their order (SlideListWithText), their texts kept there, the notes by slide
  const lists = R.kids(dr).filter((k) => k.type === 0x0ff0);
  const slideRefs = [], outline = new Map(), notesById = new Map();
  for (const l of lists.filter((k) => k.inst === 0)) {
    let cur = null;
    for (const k of R.kids(l)) {
      if (k.type === 0x03f3) { cur = {ref: R.v.getUint32(k.start, true), id: R.v.getUint32(k.start + 12, true), texts: []}; slideRefs.push(cur); }
      else if (cur && k.type === 0x0f9f) cur.texts.push({type: R.v.getUint32(k.start, true), recs: []});
      else if (cur && cur.texts.length) cur.texts[cur.texts.length - 1].recs.push(k);
    }
  }
  for (const l of lists.filter((k) => k.inst === 2)) for (const k of R.kids(l)) if (k.type === 0x03f3) notesById.set(R.v.getUint32(k.start + 12, true), R.v.getUint32(k.start, true));
  const masters = new Map();
  for (const l of lists.filter((k) => k.inst === 1)) for (const k of R.kids(l)) if (k.type === 0x03f3) masters.set(R.v.getUint32(k.start + 12, true), obj(R.v.getUint32(k.start, true)));
  for (const s of slideRefs) outline.set(s.ref, s.texts);

  const firstMaster = [...masters.values()].find((m) => m?.type === 0x03f8) || [...masters.values()].find(Boolean);
  // the shapes of the masters by their id: a placeholder of a slide takes from its shape what it does not say (hspMaster)
  const masterShapes = new Map();
  for (const m of masters.values()) if (m) for (const sp of R.deep(m, 0xf004)) { const fsp = R.find(sp, 0xf00a); if (fsp) masterShapes.set(R.v.getUint32(fsp.start, true), props(R, sp)); }
  /** A title master (a slide among the masters) has the styles of its own master. */
  const stylesOf = (m) => { for (let i = 0; m && i < 3; i++) { if (m.type === 0x03f8) return masterStyles(R, m); const a = R.find(m, 0x03ef); m = a && masters.get(R.v.getUint32(a.start + 12, true)); } return firstMaster ? masterStyles(R, firstMaster) : {}; };
  const schemeOf = (c) => { const r = c && R.kids(c).find((k) => k.type === 0x07f0 && k.inst === 1); return r ? [0, 1, 2, 3, 4, 5, 6, 7].map((i) => rgbHex(R.v.getUint8(r.start + i * 4), R.v.getUint8(r.start + i * 4 + 1), R.v.getUint8(r.start + i * 4 + 2))) : ['#ffffff', '#000000', '#808080', '#000000', '#bbe0e3', '#333399', '#009999', '#99cc00']; };
  const theme = schemeOf(firstMaster);
  const fontId = (n) => {
    if (!n) return null;
    const l = n.toLowerCase(), m = Object.entries(FONTS).find(([, v]) => v[0].toLowerCase() === l);
    if (m) return m[0];
    return /georgia|times|garamond|cambria|serif|palatino|book/i.test(l) && !/sans/i.test(l) ? 'ptserif' : /courier|mono|consol/i.test(l) ? 'mono' : null;
  };

  /** A slide, a master or a notes page: its elements (and background). */
  const drawn = async (cont, scheme, styles, texts, opts = {}) => {
    const els = [];
    let bg = null;
    // OfficeArt colours: RGB, or a colour of the scheme of the slide
    const color = (c, fallback) => {
      if (c == null) return fallback;
      const fl = c >>> 24;
      if (fl & 0x08) return scheme[c & 255] || fallback;
      if (fl & 0x10) return fallback;
      return rgbHex(c, c >> 8, c >> 16);
    };
    const textColor = (ci, fallback) => (!ci ? fallback : ci[3] === 0xfe ? rgbHex(ci[0], ci[1], ci[2]) : ci[3] < 8 ? scheme[ci[3]] : fallback);
    const dg = R.find(cont, 0x040c), dgc = dg && R.find(dg, 0xf002);
    if (!dgc) return {els, bg};
    let outlineIx = 0;
    const shape = async (sp, tr) => {
      const fsp = R.find(sp, 0xf00a);
      if (!fsp) return;
      const spt = fsp.inst, flags = R.v.getUint32(fsp.start + 4, true);
      if (flags & 0x8) return; // deleted
      // what the shape says, else its shape in the master, else the defaults of the format (not those for new shapes)
      const pr = props(R, sp), chain = [pr];
      for (let m = pr.get(0x0301)?.op, i = 0; m && masterShapes.has(m) && i < 4; i++) { const q = masterShapes.get(m); chain.push(q); m = q.get(0x0301)?.op; }
      const get = (pid, d) => { for (const q of chain) if (q.has(pid)) return q.get(pid).op; return d; };
      // a flag of a set of booleans counts where its "use" bit is on: else the master shape says it
      const bool = (pid, bit) => { for (const q of chain) { const x = q.get(pid)?.op; if (x != null && x & (bit << 16)) return !!(x & bit); } return null; };
      // fill and line
      const filled = bool(0x01bf, 0x10) ?? (spt !== 202 && spt !== 75 && !LINES.has(spt));
      const fillType = get(0x0180, 0), op = (pid) => { const x = get(pid, 65536); return Math.max(0, Math.min(1, x / 65536)); };
      const alpha = (hex, o) => (o < 0.995 ? hex + hex2(Math.round(o * 255)) : hex);
      let fill = '';
      if (filled) {
        const a = color(get(0x0181, 0xffffff), '#ffffff'), b = color(get(0x0183, 0xffffff), '#ffffff');
        if (fillType >= 4 && fillType <= 8) { const ang = Math.round(((90 - (get(0x018b, 0) | 0) / 65536) % 360 + 360) % 360), focus = get(0x018c, 0) | 0; fill = focus >= 50 ? `g|${ang}|${alpha(b, op(0x0184))}|${alpha(a, op(0x0182))}` : `g|${ang}|${alpha(a, op(0x0182))}|${alpha(b, op(0x0184))}`; }
        else if ((fillType === 2 || fillType === 3) && pr.has(0x0186)) fill = 'pic:' + get(0x0186, 0);
        else fill = alpha(a, op(0x0182));
      }
      const lined = bool(0x01ff, 0x8) ?? (spt !== 202 && spt !== 75);
      const sw = lined ? Math.max(0.5, get(0x01cb, 9525) / 9525) : 0, stroke = lined ? alpha(color(get(0x01c0, 0), '#000000'), op(0x01c1)) : '';
      // the background
      if (flags & 0x400) {
        if (fill.startsWith('pic:')) { const src = await picture(+fill.slice(4)); if (src) bg = {t: 'i', src}; }
        else if (fill.startsWith('g|')) { const q = fill.split('|'); bg = {t: 'g', ang: +q[1], a: q[2].slice(0, 7), b: q[3].slice(0, 7)}; }
        else if (fill) bg = {t: 'c', c: fill.slice(0, 7)};
        return;
      }
      // the place: in the slide, or in the group (ChildAnchor) taken to the slide
      let box = null;
      const ca = R.find(sp, 0xf010), ch = R.find(sp, 0xf00f);
      if (ch && tr) { const [l, t, r, b] = [0, 4, 8, 12].map((o) => R.v.getInt32(ch.start + o, true)); box = tr(l, t, r, b); }
      else if (ca) { const big = ca.len >= 16, g = (i) => (big ? R.v.getInt32(ca.start + i * 4, true) : R.v.getInt16(ca.start + i * 2, true)); box = {x: g(1) / MU, y: g(0) / MU, w: (g(2) - g(1)) / MU, h: (g(3) - g(0)) / MU}; }
      if (!box || (flags & 0x4)) return;
      const rot = ((get(0x0004, 0) | 0) / 65536) % 360, rr = ((rot % 180) + 180) % 180;
      if (rr >= 45 && rr < 135) { const cx = box.x + box.w / 2, cy = box.y + box.h / 2; box = {x: cx - box.h / 2, y: cy - box.w / 2, w: box.h, h: box.w}; }
      const round = (v) => Math.round(v * 10) / 10;
      const el = {x: round(box.x), y: round(box.y), w: round(Math.max(1, box.w)), h: round(Math.max(1, box.h))};
      if (rot) el.r = round(rot > 180 ? rot - 360 : rot < -180 ? rot + 360 : rot);
      if (flags & 0x40) el.flip = 1;
      const cd = R.find(sp, 0xf011), ph = cd && R.find(cd, 0x0bc3), phType = ph ? R.v.getUint8(ph.start + 4) : 0;
      if (opts.master && ph) return; // the placeholders of a master only give the styles
      if (phType >= 7 && phType <= 10) return; // date, number, footer, header: from the settings of the presentation
      // a picture
      if (pr.has(0x0104) || spt === 75) {
        const src = await picture(get(0x0104, 0));
        if (!src) return;
        const c = (pid) => Math.max(0, (get(pid, 0) | 0) / 65536), t = c(0x0100), b = c(0x0101), l = c(0x0102), r = c(0x0103);
        Object.assign(el, {t: 'image', src, fit: 'cover', fx: l + r > 0 ? Math.max(0, Math.min(1, l / (l + r))) : .5, fy: t + b > 0 ? Math.max(0, Math.min(1, t / (t + b))) : .5});
        const z = Math.min(1 / (1 - l - r || 1), 1 / (1 - t - b || 1));
        if (z > 1.02) el.zoom = Math.min(8, round(z));
        if (lined && pr.has(0x01ff)) { el.stroke = stroke; el.sw = round(sw); }
        els.push(el);
        return;
      }
      // a line
      if (LINES.has(spt)) {
        const fh = flags & 0x40 ? -1 : 1, fv = flags & 0x80 ? -1 : 1, len = Math.hypot(el.w, el.h), a = Math.atan2(el.h * fh * fv, el.w) * 180 / Math.PI, cx = el.x + el.w / 2, cy = el.y + el.h / 2;
        Object.assign(el, {t: 'shape', shape: 'line', x: round(cx - len / 2), y: round(cy - 12), w: round(Math.max(2, len)), h: 24, r: round(a + (el.r || 0)) || undefined, stroke: stroke || '#000000', sw: round(sw || 1)});
        delete el.flip;
        if (get(0x01d1, 0)) el.h2 = get(0x01d1, 0) === 5 ? 'dot' : 'arrow';
        if (get(0x01d0, 0)) el.h1 = get(0x01d0, 0) === 5 ? 'dot' : 'arrow';
        if (get(0x01ce, 0)) el.dash = get(0x01ce, 0) === 2 ? 'dot' : 'dash';
        els.push(el);
        return;
      }
      // the text
      const tb = R.find(sp, 0xf00d);
      let html = null;
      if (tb) {
        let type = 4, recs = R.kids(tb);
        const th = recs.find((k) => k.type === 0x0f9f);
        if (th) type = R.v.getUint32(th.start, true);
        const ref = recs.find((k) => k.type === 0x0f9e);
        if (ref && texts) { const o = texts[R.v.getUint32(ref.start, true)] || texts[outlineIx]; if (o) { type = o.type; recs = o.recs; } }
        if (ref) outlineIx++;
        html = textHtml(recs, type, phType);
      }
      if (fill.startsWith('pic:')) fill = '@surface';
      if (!fill && !stroke && (!html || !html.html)) return;
      const named = SHAPES.includes(nameOf(pr)) ? nameOf(pr) : null;
      const preset = named || (spt === 0 || (pr.has(0x0145) && !SPT[spt] && spt !== 202) ? null : SPT[spt] || 'rect');
      const isText = (spt === 202 || preset === 'rect') && !fill && !stroke;
      if (isText) el.t = 'text';
      else {
        Object.assign(el, {t: 'shape', shape: preset || 'rect', fill});
        if (stroke) { el.stroke = stroke; el.sw = round(sw); }
        if (preset === 'round') el.rad = round(Math.min(el.w, el.h) * Math.min(.5, get(0x0147, 3600) / 21600));
        if (!preset) { const cmds = pathOf(pr, el.w, el.h); if (cmds) { el.cmds = cmds; if (!cmds.some((c) => c[0] === 'Z')) { el.open = 1; el.fill = ''; } } }
      }
      if (html?.html) {
        const anchor = get(0x0087, 0) % 3, pad = get(0x0081, 91440) / 9525;
        Object.assign(el, {role: html.title ? 'heading' : 'body', html: html.html, size: html.size, color: html.color, align: html.align, va: ['top', 'middle', 'bottom'][anchor] || 'top', lh: html.lh, bold: html.bold ? 1 : 0, italic: html.italic ? 1 : 0, pad: round(pad)});
        if (html.font) el.font = html.font;
      }
      els.push(el);
    };
    /** The text of a shape as SavPresentations keeps it: html with its paragraphs and runs, and the common style. */
    const textHtml = (recs, type, phType) => {
      const tr0 = recs.find((k) => k.type === 0x0fa0 || k.type === 0x0fa8);
      if (!tr0) return null;
      let text = tr0.type === 0x0fa0 ? new TextDecoder('utf-16le').decode(R.bytes(tr0)) : latin(R.bytes(tr0));
      if (!text.replace(/[\s*]/g, '')) return null;
      const base = type === 6 ? 0 : type === 5 || type === 7 || type === 8 ? 1 : type;
      // the style of a level: the one of its kind of text (title, body, other), with what the centred, half and quarter
      // kinds change, over the defaults of the document
      const lv = (n) => {
        const d = docStyles[4]?.[n] || docStyles[4]?.[0] || {pf: {}, cf: {}}, b = styles[base]?.[n] || styles[base]?.[0] || {pf: {}, cf: {}}, x = type !== base ? styles[type]?.[n] || {pf: {}, cf: {}} : {pf: {}, cf: {}};
        return {pf: {...d.pf, ...b.pf, ...x.pf}, cf: {...d.cf, ...b.cf, ...x.cf}};
      };
      // the runs (StyleTextPropAtom): paragraphs, then characters
      const st = recs.find((k) => k.type === 0x0fa1), paras = [], chars = [];
      if (st) {
        let p = st.start, left = text.length + 1;
        while (left > 0 && p + 6 <= st.end) { const n = R.v.getUint32(p, true), level = R.v.getUint16(p + 4, true), x = pfAt(R.v, p + 6, st.end); paras.push({n, level, ...x.o}); p = x.p; left -= n; if (!n) break; }
        left = text.length + 1;
        while (left > 0 && p + 8 <= st.end) { const n = R.v.getUint32(p, true), x = cfAt(R.v, p + 4, st.end); chars.push({n, ...x.o}); p = x.p; left -= n; if (!n) break; }
      }
      if (!paras.length) paras.push({n: text.length + 1, level: 0});
      if (!chars.length) chars.push({n: text.length + 1});
      // each character with its run and paragraph
      const runAt = (list, i) => { let a = 0; for (const r of list) { a += r.n; if (i < a) return r; } return list[list.length - 1]; };
      const parts = [], lines = text.split('\r');
      let ci = 0, maxSize = 0;
      for (const line of lines) {
        const pf = runAt(paras, ci), L = lv(pf.level || 0), P = {...L.pf, ...pf}, runs = [];
        for (let k = 0; k < line.length; k++) {
          const c = runAt(chars, ci + k), C = {...L.cf, ...c}, size = (C.size || 18) / 0.75;
          maxSize = Math.max(maxSize, size);
          const key = JSON.stringify([C.b, C.i, C.u, C.font, size, C.color, C.pos]);
          if (runs.length && runs[runs.length - 1].key === key) runs[runs.length - 1].t += line[k];
          else runs.push({key, t: line[k], b: C.b, i: C.i, u: C.u, font: C.font, size, color: textColor(C.color, scheme[type === 0 || type === 6 ? 3 : 1]), pos: C.pos});
        }
        parts.push({P, runs, level: pf.level || 0});
        ci += line.length + 1;
      }
      const all = parts.flatMap((p) => p.runs).filter((r) => r.t.trim());
      if (!all.length) return null;
      const color0 = all[0].color, font0 = all[0].font, bold = all.every((r) => r.b), italic = all.every((r) => r.i);
      const aligns = parts.map((p) => ['left', 'center', 'right', 'justify'][p.P.align || 0] || 'left'), align = aligns.sort((a, b) => aligns.filter((x) => x === b).length - aligns.filter((x) => x === a).length)[0];
      let html = '', list = false;
      for (const p of parts) {
        let inner = '';
        for (const r of p.runs) {
          let s = esc(r.t).replace(/\x0b/g, '<br>').replace(/\t/g, ' ');
          let at = '';
          if (r.color && r.color !== color0) at += ` data-c="${r.color}"`;
          if (r.size && r.size < maxSize - 0.01) at += ` data-s="${Math.round(r.size / maxSize * 100) / 100}"`;
          if (r.font !== font0 && fontId(fonts[r.font])) at += ` data-f="${fontId(fonts[r.font])}"`;
          if (at) s = `<span${at}>${s}</span>`;
          if (r.b && !bold) s = `<b>${s}</b>`;
          if (r.i && !italic) s = `<i>${s}</i>`;
          if (r.u) s = `<u>${s}</u>`;
          if (r.pos > 0) s = `<sup>${s}</sup>`; else if (r.pos < 0) s = `<sub>${s}</sub>`;
          inner += s;
        }
        const al = ['left', 'center', 'right', 'justify'][p.P.align || 0];
        if (p.P.bullet && inner) {
          if (!list) { html += '<ul>'; list = true; }
          html += `<li>${inner}</li>`;
        } else {
          if (list) { html += '</ul>'; list = false; }
          html += `<p${al && al !== align ? ` data-a="${al}"` : ''}>${inner}</p>`;
        }
      }
      if (list) html += '</ul>';
      const ls = parts[0].P.lineSpacing;
      return {html: html.replace(/(<p><\/p>)+$/, ''), size: Math.round(maxSize * 10) / 10, color: color0, align, font: fontId(fonts[font0]), bold, italic, lh: ls > 0 ? Math.round(ls / 100 * 1.2 * 100) / 100 : 1.2, title: base === 0 || phType === 13 || phType === 15};
    };
    /** A group and the shapes in it; tr: from the coordinates of the group to the slide. */
    const group = async (g, tr) => {
      const list = R.kids(g).filter((k) => k.type === 0xf004 || k.type === 0xf003);
      const head = list[0]?.type === 0xf004 ? list[0] : null;
      let inner = tr;
      if (head) {
        const pr = props(R, head);
        if (pr.has(0x03a0) || pr.has(0x03a1)) { /* a table: its cells are shapes */ }
        const fg = R.find(head, 0xf009), fsp = R.find(head, 0xf00a), patriarch = fsp && R.v.getUint32(fsp.start + 4, true) & 0x4;
        if (fg && !patriarch) {
          const [l, t, r, b] = [0, 4, 8, 12].map((o) => R.v.getInt32(fg.start + o, true));
          let outer = null;
          const ca = R.find(head, 0xf010), ch = R.find(head, 0xf00f);
          if (ch && tr) { const [a1, b1, c1, d1] = [0, 4, 8, 12].map((o) => R.v.getInt32(ch.start + o, true)); outer = tr(a1, b1, c1, d1); }
          else if (ca) { const big = ca.len >= 16, q = (i) => (big ? R.v.getInt32(ca.start + i * 4, true) : R.v.getInt16(ca.start + i * 2, true)); outer = {x: q(1) / MU, y: q(0) / MU, w: (q(2) - q(1)) / MU, h: (q(3) - q(0)) / MU}; }
          if (outer && r !== l && b !== t) { const sx = outer.w / (r - l), sy = outer.h / (b - t); inner = (a1, b1, c1, d1) => ({x: outer.x + (a1 - l) * sx, y: outer.y + (b1 - t) * sy, w: (c1 - a1) * sx, h: (d1 - b1) * sy}); }
        }
      }
      for (const k of list) { if (k === head) continue; if (k.type === 0xf003) await group(k, inner); else await shape(k, inner); }
    };
    for (const k of R.kids(dgc)) { if (k.type === 0xf003) await group(k, null); else if (k.type === 0xf004) await shape(k, null); }
    return {els, bg};
  };

  const slides = [];
  for (const s of slideRefs.slice(0, 300)) {
    const sl = obj(s.ref);
    if (!sl || sl.type !== 0x03ee) continue;
    const sa = R.find(sl, 0x03ef), masterId = sa ? R.v.getUint32(sa.start + 12, true) : 0, notesId = sa ? R.v.getUint32(sa.start + 16, true) : 0, fl = sa ? R.v.getUint16(sa.start + 20, true) : 7;
    const master = masters.get(masterId) || firstMaster, mScheme = schemeOf(master), scheme = fl & 2 ? mScheme : schemeOf(sl), styles = stylesOf(master);
    const own2 = await drawn(sl, scheme, styles, outline.get(s.ref));
    let bg = own2.bg, under = [];
    if (master && (fl & 1 || (fl & 4) || !bg)) {
      const m = await drawn(master, scheme, styles, null, {master: true});
      if (fl & 1) under = m.els;
      if ((fl & 4) || !bg) bg = m.bg || bg;
    }
    const els = {};
    [...under, ...own2.els].forEach((e, i) => { els[uid()] = {...e, z: i + 1}; });
    // a picture over the whole slide behind everything is its background (as export-ppt.js writes it)
    const first = Object.entries(els)[0];
    if (first && first[1].t === 'image' && Math.abs(first[1].x) < 1 && Math.abs(first[1].y) < 1 && Math.abs(first[1].w - W) < 2 && Math.abs(first[1].h - H) < 2 && !first[1].r) { bg = {t: 'i', src: first[1].src, ...(first[1].fx !== .5 ? {fx: first[1].fx} : {}), ...(first[1].fy !== .5 ? {fy: first[1].fy} : {})}; delete els[first[0]]; }
    const d = {layout: 'blank', variant: 'plain', els};
    if (bg) d.bg = bg;
    const ss = R.find(sl, 0x03f9);
    if (ss && ss.len >= 12 && R.v.getUint16(ss.start + 10, true) & 4) d.hide = 1;
    // the notes: the text of their body
    const nref = notesById.get(notesId), nc = nref && obj(nref);
    if (nc) {
      const n = await drawn(nc, scheme, {}, null);
      const t = n.els.filter((e) => e.html).map((e) => e.html.replace(/<br>/g, '\n').replace(/<\/(p|li)>/g, '\n').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')).join('\n').trim();
      if (t) d.notes = t;
    }
    slides.push({sid: uid(), pos: slides.length + 1, d});
  }
  return {
    title,
    meta: {
      format: {id: Math.abs(W / H - 16 / 9) < .02 ? '16-9' : Math.abs(W / H - 4 / 3) < .02 ? '4-3' : 'custom', w: W, h: H},
      // the scheme of PowerPoint: background, text, shadow, title, fill, accent, hyperlink, followed hyperlink
      theme: {id: 'paper', colors: {bg: theme[0], fg: theme[1], accent: theme[4], accent2: theme[5], surface: theme[2]}, fonts: {}},
      opts: {}
    },
    slides
  };
}

/** A free form (pVertices, pSegmentInfo, the geometry box) as the path of SavPresentations in a box w × h. */
function pathOf(pr, w, h) {
  const arr = (pid) => { const x = pr.get(pid)?.data; if (!x || x.length < 6) return null; const v = new DataView(x.buffer, x.byteOffset, x.byteLength); return {v, n: v.getUint16(0, true), size: v.getUint16(4, true), at: 6}; };
  const V = arr(0x0145);
  if (!V) return null;
  const pts = [];
  const sz = V.size === 0xfff0 ? 4 : V.size;
  for (let i = 0; i < V.n && V.at + (i + 1) * sz <= V.v.byteLength; i++) {
    const o = V.at + i * sz;
    pts.push(sz === 4 ? [V.v.getInt16(o, true), V.v.getInt16(o + 2, true)] : [V.v.getInt32(o, true), V.v.getInt32(o + 4, true)]);
  }
  const g = (pid, d) => (pr.has(pid) ? pr.get(pid).op | 0 : d), l = g(0x0140, 0), t = g(0x0141, 0), r = g(0x0142, 21600), b = g(0x0143, 21600);
  const X = (p) => Math.round(((p[0] - l) / ((r - l) || 1)) * w * 10) / 10, Y = (p) => Math.round(((p[1] - t) / ((b - t) || 1)) * h * 10) / 10;
  const S = arr(0x0146), cmds = [];
  let k = 0;
  const next = () => pts[k++];
  if (!S) { pts.forEach((p, i) => cmds.push([i ? 'L' : 'M', X(p), Y(p)])); return cmds.length > 1 ? cmds : null; }
  for (let i = 0; i < S.n && S.at + (i + 1) * 2 <= S.v.byteLength; i++) {
    const seg = S.v.getUint16(S.at + i * 2, true), type = seg >> 13, n = Math.max(1, seg & 0x1fff);
    if (type === 2) { const p = next(); if (p) cmds.push(['M', X(p), Y(p)]); }
    else if (type === 0) for (let j = 0; j < n; j++) { const p = next(); if (p) cmds.push(['L', X(p), Y(p)]); }
    else if (type === 1) for (let j = 0; j < n; j++) { const a = next(), b2 = next(), c = next(); if (a && b2 && c) cmds.push(['C', X(a), Y(a), X(b2), Y(b2), X(c), Y(c)]); }
    else if (type === 3) cmds.push(['Z']);
    else if (type === 4) break;
  }
  return cmds.length > 1 ? cmds : null;
}

/** The texts alone, on the layouts of SavPresentations, for a file whose drawings cannot be read. */
function readTexts(f, doc, title) {
  const R = reader(doc);
  const textOf = (r) => (r.type === 0x0fa0 ? new TextDecoder('utf-16le').decode(R.bytes(r)) : latin(R.bytes(r))).replace(/\r/g, '\n').replace(/[\x0b]/g, '\n').replace(/[\x00-\x08\x0e-\x1f]/g, '');
  const texts = (r, out = []) => {
    let kind = 8;
    for (const k of R.kids(r)) {
      if (k.ver === 0xf) texts(k, out);
      else if (k.type === 0x0f9f) kind = R.v.getUint32(k.start, true);
      else if (k.type === 0x0fa0 || k.type === 0x0fa8) { const t = textOf(k).trim(); if (t && t !== '*') out.push({kind, t}); }
    }
    return out;
  };
  const top = [];
  for (let p = 0, k; (k = R.at(p)); p = k.end) top.push(k);
  const fromList = [];
  for (const r of top) if (r.ver === 0xf) for (const lst of R.kids(r).filter((x) => x.type === 0x0ff0 && x.inst === 0)) {
    let cur = null, kind = 8;
    for (const x of R.kids(lst)) {
      if (x.type === 0x03f3) { cur = []; fromList.push(cur); kind = 8; }
      else if (x.type === 0x0f9f) kind = R.v.getUint32(x.start, true);
      else if ((x.type === 0x0fa0 || x.type === 0x0fa8) && cur) { const t = textOf(x).trim(); if (t) cur.push({kind, t}); }
    }
  }
  const fromSlides = [], notes = [];
  const scan = (r) => { for (const k of R.kids(r)) { if (k.type === 0x03ee) fromSlides.push(texts(k)); else if (k.type === 0x03f0) notes.push(texts(k).filter((x) => x.kind === 2 || x.kind === 1 || x.kind === 8).map((x) => x.t).join('\n')); else if (k.ver === 0xf && k.type !== 0x03ef) scan(k); } };
  scan({start: 0, end: doc.length});
  const n = Math.max(fromList.length, fromSlides.length);
  if (!n) throw new Error('unknown file');
  const meta = {format: {id: '4-3', w: 1024, h: 768}, theme: {id: 'paper', colors: {bg: '#ffffff', fg: '#111111', accent: '#1f6feb', accent2: '#e8590c', surface: '#f3f4f6'}, fonts: {}}, opts: {}};
  for (const r of top) if (r.type === 0x03e8 && r.ver === 0xf) for (const a of R.kids(r)) if (a.type === 0x03e9 && a.len >= 8) {
    const w = Math.round(R.v.getInt32(a.start, true) / MU), h = Math.round(R.v.getInt32(a.start + 4, true) / MU);
    if (w > 200 && h > 200 && w < 4000 && h < 4000) meta.format = {id: Math.abs(w / h - 16 / 9) < .02 ? '16-9' : Math.abs(w / h - 4 / 3) < .02 ? '4-3' : 'custom', w, h};
  }
  const ctx = context(meta), slides = [];
  for (let i = 0; i < n; i++) {
    const list = (fromList[i]?.length ? fromList[i] : fromSlides[i]) || [];
    const t = list.find((x) => x.kind === 0 || x.kind === 5)?.t || '', rest = list.filter((x) => x.t !== t);
    const lines = rest.map((x) => x.t).join('\n').split('\n').map((l) => l.trim()).filter(Boolean);
    const cover = i === 0 && rest.length <= 1 && (rest[0]?.t.length || 0) < 120;
    const s = cover ? makeSlide('cover', ctx, {title: t || lines[0] || '', subtitle: t ? lines.join(' ') : lines.slice(1).join(' ')}) : makeSlide('title-body', ctx, {title: t, body: lines.length > 1 ? lines.map((l) => '- ' + l).join('\n') : lines[0] || ''});
    if (notes[i]) s.d.notes = notes[i];
    slides.push({sid: s.sid, pos: i + 1, d: s.d});
  }
  return {title, meta, slides};
}
