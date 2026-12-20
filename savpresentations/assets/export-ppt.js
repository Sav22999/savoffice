/**
 * PPT (PowerPoint 97-2003, binary), written without libraries: every element becomes a native object of PowerPoint, as in
 * the PPTX (export-pptx.js): text boxes with their paragraphs and runs (typeface, size, bold, italic, underline, colour,
 * superscript, alignment, line spacing, bullets), shapes (the usual ones as themselves, the others as free forms), lines
 * with their heads, pictures with their crop, rotation and flips, the background of each slide (colour, gradient,
 * picture) and the speaker notes. The records follow [MS-PPT] and [MS-ODRAW]; the container is written by cfbw.js.
 *
 * The presentation itself also travels in a stream of its own ("SavPresentations": deck.json and which picture is which),
 * with a check of the stream of PowerPoint: SavPresentations opens its own file exactly as it was (charts, tables,
 * animations…), while a file changed by another program is read from what that program wrote (import-ppt.js).
 * Not in the PowerPoint part: links, shadows, strikethrough, highlight, letter spacing, transitions, animations.
 */
import { cfbWrite } from './cfbw.js';
import { checkOf } from './cfb.js';
import { sorted, decorOf } from './render.js';
import { slideContext, styleOf, gradient, fontName } from './themes.js';
import { shapePath } from './shapes.js';
import { expandSlide } from './parts.js';
import { paragraphs, isEmpty } from './richtext.js';

const MU = 6, EMU = 9525; // master units (576 an inch) and EMU in a CSS pixel
const mu = (v) => Math.round(v * MU), emu = (v) => Math.round(v * EMU);

// ------------------------------------------------------------------ bytes
const cat = (parts) => { const list = parts.flat(Infinity).filter(Boolean), n = list.reduce((a, p) => a + p.length, 0), out = new Uint8Array(n); let o = 0; for (const p of list) { out.set(p, o); o += p.length; } return out; };
const u8 = (...v) => Uint8Array.from(v.map((x) => x & 255));
const u16 = (v) => u8(v, v >> 8);
const u32 = (v) => u8(v, v >> 8, v >> 16, v >> 24);
const hex = (h) => Uint8Array.from(h.match(/../g).map((x) => parseInt(x, 16)));
const utf16 = (s) => { const out = new Uint8Array(s.length * 2); for (let i = 0; i < s.length; i++) { out[i * 2] = s.charCodeAt(i) & 255; out[i * 2 + 1] = s.charCodeAt(i) >> 8; } return out; };
/** A record: its header (version, instance, type, length) and its body. */
const rec = (type, ver, inst, ...body) => { const b = cat(body); return cat([u16((ver & 15) | (inst << 4)), u16(type), u32(b.length), b]); };
const box = (type, inst, ...kids) => rec(type, 15, inst, ...kids);

// the parts PowerPoint writes in every file and that do not depend on the presentation (from a file of PowerPoint)
const KINSOKU = hex('2f00c80f0c0000003000d20f0400000001000000');
const CF_DEFAULTS = hex('0000a40f080000008000400000000000');
const PF_DEFAULTS = hex('0000a50f0c000000000000082e00000002000000');
const SI_DEFAULTS = hex('0000a90f0a000000070000000000000c0000');
const LEVELS = '00000000010000000500002001200100000000000500004002400200000000000500006003600300000000000500008004800400000000';
const MASTER_STYLES = [
  '0000a30f3e0000000100fffd3f000000222001006400000000ff00005a00000000000000000040020000000007000000ffffef0000000200ffff0200ffff2c00000000010000',
  '1000a30f760000000500fffd3f000300222001006400000000ff00005a00b0ff00009000000040020000000007000000ffffef0000000000ffff0000ffff1c0000000001000000250000d8ffb001200100000200180000050000d002400200000200140000050000f0036003000002001200000500001005800400000000',
  '2000a30f6e0000000500fffd3f000000222001006400000000ff000064001e0000000000000040020000000007000000ffffef0000000000ffff0000ffff0c' + LEVELS,
  '4000a30f6e0000000500fffd3f000000222001006400000000ff00006400000000000000000040020000000007000000ffffef0000000000ffff0000ffff12' + LEVELS,
  '5000a30f5200000005000000010900000200010000000000000001000109000002000100200100000000020001090000020001004002000000000300010900000200010060030000000004000109000002000100800400000000',
  '6000a30f0c000000010000000000000000000000',
  '7000a30f3e0000000500000000000000000002001800010000000000000002001400020000000000000002001200030000000000000002001000040000000000000002001000',
  '8000a30f3e0000000500000000000000000002001400010000000000000002001200020000000000000002001000030000000000000002000e00040000000000000002000e00',
].map(hex);
const DOC_STYLE = hex('4000a30f6e0000000500fffd3f000000222001006400000000ff00006400000000000000000040020000000007000000ffffef0000000000ffff0000ffff12' + LEVELS);
const DGG_OPT = hex('6300' + '0bf0' + '24000000' + '810104000008830100000008bf0110001000c00101000008ff0108000800010202000008');
const SPLIT_COLORS = hex('4000' + '1ef1' + '10000000' + 'ffff00000000ff0080808000f7000010');

// ------------------------------------------------------------------ OfficeArt
/** The colour of a property (OfficeArtCOLORREF): red, green, blue. */
const colorref = (h) => { const n = parseInt(String(h || '#000000').slice(1, 7), 16) || 0; return ((n >> 16) & 255) | (((n >> 8) & 255) << 8) | ((n & 255) << 16); };
const alphaOf = (h) => (String(h || '').length === 9 ? parseInt(h.slice(7), 16) / 255 : 1);
/** The properties of a shape (OfficeArtFOPT): [id, value] or [id, bytes] for the complex ones, in the order of their ids. */
function fopt(props) {
  const list = props.filter(Boolean).sort((a, b) => (a[0] & 0x3fff) - (b[0] & 0x3fff));
  const head = [], tail = [];
  for (const [id, val] of list) {
    if (val instanceof Uint8Array) { head.push(u16(id | 0x8000), u32(val.length)); tail.push(val); } else head.push(u16(id), u32(val >>> 0));
  }
  return rec(0xf00b, 3, list.length, head, tail);
}
const fixed = (v) => Math.round(v * 65536);
/** An array of a property (IMsoArray): count, count, size of one, the elements. */
const msoArray = (items, size) => cat([u16(items.length), u16(items.length), u16(size), items]);

// MSOSPT: the shapes PowerPoint has by name
const SPT = { rect: 1, round: 2, ellipse: 3, diamond: 4, triangle: 5, rtriangle: 6 };

/** Fill properties: colour, gradient or nothing; o: the opacity of the element. */
function fillProps(f, sc, o = 1) {
  if (!f) return [[0x01bf, 0x00100000]];
  const g = gradient(f);
  if (g) {
    const a = sc.color(g.a), b = sc.color(g.b);
    return [[0x0180, 7], [0x0181, colorref(a)], [0x0182, fixed(alphaOf(a) * o)], [0x0183, colorref(b)], [0x0184, fixed(alphaOf(b) * o)], [0x018b, fixed(-((g.ang - 90 + 360) % 360))], [0x018c, 0], [0x01bf, 0x00100010]];
  }
  const c = sc.color(f), a = alphaOf(c) * o;
  return [[0x0180, 0], [0x0181, colorref(c)], a < 1 ? [0x0182, fixed(a)] : null, [0x01bf, 0x00100010]];
}
/** Line properties: none, or colour, width, dashes and heads. */
function lineProps(el, sc, sw, color) {
  if (!sw) return [[0x01ff, 0x00080000]];
  const c = sc.color(color), a = alphaOf(c) * (el.o ?? 1);
  return [[0x01c0, colorref(c)], a < 1 ? [0x01c1, fixed(a)] : null, [0x01cb, emu(sw)], el.dash === 'dash' ? [0x01ce, 1] : el.dash === 'dot' ? [0x01ce, 2] : null,
    el.h1 ? [0x01d0, el.h1 === 'dot' ? 5 : 1] : null, el.h2 ? [0x01d1, el.h2 === 'dot' ? 5 : 1] : null, el.cap ? [0x01d7, 0] : null, [0x01ff, 0x00080008]];
}
/** A free form: its path as vertices and segments (pVertices, pSegmentInfo), in master units of its box. */
function freeform(cmds, open) {
  const pts = [], segs = [];
  for (const [c, ...v] of cmds) {
    if (c === 'M') { pts.push([v[0], v[1]]); segs.push(0x4000); } else if (c === 'L') { pts.push([v[0], v[1]]); segs.push(0x0001); } else if (c === 'C') { pts.push([v[0], v[1]], [v[2], v[3]], [v[4], v[5]]); segs.push(0x2001); } else if (c === 'Z' && !open) segs.push(0x6001);
  }
  segs.push(0x8000);
  return [[0x0144, 4], [0x0145, msoArray(pts.map(([px, py]) => cat([u32(mu(px)), u32(mu(py))])), 8)], [0x0146, msoArray(segs.map(u16), 2)]];
}
/** The place of a shape (ClientAnchor: top, left, right, bottom); a shape turned by about a quarter keeps its box turned too. */
function anchor(el) {
  let { x, y, w, h } = el;
  const r = (((el.r || 0) % 180) + 180) % 180;
  if (r >= 45 && r < 135) { const cx = x + w / 2, cy = y + h / 2; [w, h] = [h, w]; x = cx - w / 2; y = cy - h / 2; }
  return rec(0xf010, 0, 0, u16(mu(y)), u16(mu(x)), u16(mu(x + w)), u16(mu(y + h)));
}

// ------------------------------------------------------------------ text
/**
 * The text of an element (ClientTextbox): the characters, then the runs of its paragraphs (alignment, spacing, bullets)
 * and of its characters (typeface, size, bold, italic, underline, colour, raised or lowered).
 */
function textbox(el, sc, fontRef, kind = 4, extra = null) {
  const st = styleOf(el, sc);
  const ps = paragraphs(isEmpty(el.html) ? '' : el.html, {});
  if (!ps.length) return null;
  let text = '';
  const pf = [], cf = [], nums = [];
  ps.forEach((p, pi) => {
    const runs = p.runs.filter((r) => r.br || r.t), lev = Math.min(4, p.level || 0);
    // a numbered list: its numbers as text (PowerPoint 97 numbers only through an extension of later versions)
    nums.length = p.list ? lev + 1 : 0;
    if (p.list === 'ol') { nums[lev] = (nums[lev] || 0) + 1; runs.unshift({ ...(runs[0] || {}), br: 0, t: nums[lev] + '. ' }); }
    let pLen = 0;
    const counted = [];
    for (const r of runs) {
      let t = r.br ? '\x0b' : r.t.replace(/[\r\n]+/g, ' ').replace(/\t/g, ' ');
      if (st.caps) t = t.toUpperCase();
      text += t; pLen += t.length;
      counted.push([r, t.length]);
    }
    const last = pi === ps.length - 1;
    if (!last) { text += '\r'; pLen += 1; }
    if (!counted.length) counted.push([{}, 0]);
    counted[counted.length - 1][1] += last ? 1 : 1; // the end of the paragraph belongs to its last run
    if (last) pLen += 1;
    for (const [r, n] of counted) if (n) cf.push([n, r]);
    pf.push([pLen, p]);
  });
  const ind = Math.round(st.size * 1.2);
  const pfRuns = pf.map(([n, p]) => {
    const lev = Math.min(4, p.level || 0), al = { left: 0, center: 1, right: 2, justify: 3 }[p.align || st.align] ?? 0;
    // masks: bullet flags, bullet character, bullet typeface, alignment, line spacing, space before and after, margins
    const list = p.list === 'ul', masks = 0x1 | 0x2 | 0x10 | 0x80 | 0x100 | 0x400 | 0x800 | 0x1000 | 0x2000 | 0x4000;
    return cat([u32(n), u16(lev), u32(masks), u16(list ? 0x3 : 0x2), u16(lev % 2 ? 0x25e6 : 0x2022), u16(fontRef('Arial')),
      u16(al), u16(Math.round((st.lh || 1.2) * 83)), u16(0), u16(0), u16(p.list ? mu(ind * (lev + 1)) : 0), u16(p.list ? mu(ind * lev) : 0)]);
  });
  const cfRuns = cf.map(([n, r]) => {
    const bold = r.b || st.bold, italic = r.i || st.italic, under = r.u || st.under;
    const size = Math.max(1, Math.round(st.size * (r.k || 1) * 0.75)), c = sc.color(r.c || st.color);
    const pos = r.sup ? 30 : r.sub ? -25 : 0;
    // PowerPoint turns on bold, italic or underline whenever their bit is in the mask, whatever the value: only those on go in
    const style = (bold ? 1 : 0) | (italic ? 2 : 0) | (under ? 4 : 0), masks = style | 0x10000 | 0x20000 | 0x40000 | (pos ? 0x80000 : 0);
    const n24 = parseInt(String(c).slice(1, 7), 16) || 0;
    return cat([u32(n), u32(masks), style ? u16(style) : null, u16(fontRef(fontName(sc.font(r.f || st.font)))), u16(size), u8(n24 >> 16, n24 >> 8, n24, 0xfe), pos ? u16(pos) : null]);
  });
  return rec(0xf00d, 15, 0, rec(0x0f9f, 0, 0, u32(kind)), rec(0x0fa0, 0, 0, utf16(text)), rec(0x0fa1, 0, 0, pfRuns, cfRuns));
}

// ------------------------------------------------------------------ pictures
/** A picture as a BLIP of the Pictures stream, and its entry in the store of the drawings. */
async function blipOf(m) {
  let blob = m.blob;
  if (!/image\/(png|jpeg)/.test(blob.type)) { const c = document.createElement('canvas'); c.width = m.w; c.height = m.h; c.getContext('2d').drawImage(m.img, 0, 0); blob = await new Promise((r) => c.toBlob(r, 'image/png')); }
  const data = new Uint8Array(await blob.arrayBuffer()), png = blob.type === 'image/png';
  const uid = new Uint8Array(await crypto.subtle.digest('SHA-256', data)).slice(0, 16);
  const blip = rec(png ? 0xf01e : 0xf01d, 0, png ? 0x6e0 : 0x46a, uid, u8(0xff), data);
  return { blip, uid, type: png ? 6 : 5 };
}

// ------------------------------------------------------------------ the presentation
/** media: src -> {name, blob, w, h, img} (files.js); embed: the presentation as SavPresentations keeps it, for its own stream. */
export async function exportPpt(deck, ctx, media, embed = null) {
  const slides = deck.order();
  // the typefaces used (FontCollection): the body and the headings first, Arial for the bullets
  const fonts = [fontName(ctx.fonts.body), fontName(ctx.fonts.head), 'Arial'];
  const fontRef = (name) => { let i = fonts.indexOf(name); if (i < 0) i = fonts.push(name) - 1; return i; };
  // the pictures: one BLIP each, in the order they are first met
  const blips = [], blipIx = new Map();
  const pib = async (src) => {
    const m = src && media.get(src);
    if (!m) return 0;
    if (!blipIx.has(src)) { blips.push({ ...(await blipOf(m)), refs: 0 }); blipIx.set(src, blips.length); }
    blips[blipIx.get(src) - 1].refs++;
    return blipIx.get(src);
  };
  const clusters = [];
  /** A drawing (OfficeArtDgContainer) of shapes: the group of the slide, its shapes, the background (ids one after the other). */
  const drawing = (shapes, bg) => {
    const dgid = clusters.length + 1, base = dgid * 1024, n = shapes.length + 1 + (bg ? 1 : 0);
    const group = box(0xf004, 0, rec(0xf009, 1, 0, u32(0), u32(0), u32(0), u32(0)), rec(0xf00a, 2, 0, u32(base), u32(0x5)));
    const sps = shapes.map((s, i) => box(0xf004, 0, rec(0xf00a, 2, s.spt, u32(base + 1 + i), u32(0xa00 | (s.flipH ? 0x40 : 0) | (s.flipV ? 0x80 : 0))), fopt(s.props), s.data, anchor(s.box), s.text));
    const back = bg ? box(0xf004, 0, rec(0xf00a, 2, 1, u32(base + n - 1), u32(0xc00)), fopt([...bg, [0x01ff, 0x00080000], [0x033f, 0x00010001]])) : null;
    clusters.push([dgid, n]);
    return box(0x040c, 0, box(0xf002, 0, rec(0xf008, 0, dgid, u32(n), u32(base + n - 1)), box(0xf003, 0, group, sps), back));
  };
  // the scheme as PowerPoint maps a theme: background, text, shadow, title, fill (accent 1), accent (2), hyperlinks
  const colorScheme = (inst, c) => rec(0x07f0, 0, inst, ...[c.bg, c.fg, c.surface, c.fg, c.accent, c.accent2, c.accent, c.muted].map((h) => { const n = parseInt(String(h || '#000000').slice(1, 7), 16) || 0; return u8(n >> 16, n >> 8, n, 0); }));

  // the shapes of a slide
  const slideShapes = async (s) => {
    const sc = slideContext(ctx, s.d), d = expandSlide(s.d, sc), out = [];
    const one = async (el) => {
      const o = el.o ?? 1, rot = el.r ? [0x0004, fixed(el.r)] : null;
      if (el.t === 'shape' && el.shape === 'line') {
        const sw = el.sw ?? 3 * sc.s;
        return out.push({ spt: 20, box: { x: el.x, y: el.y + el.h / 2, w: el.w, h: 0, r: el.r }, props: [rot, [0x01bf, 0x00100000], ...lineProps(el, sc, sw, el.stroke || el.fill || '@fg')] });
      }
      if (el.t === 'shape' || el.t === 'text') {
        const shape = el.t === 'text' ? 'rect' : el.shape || 'rect', st = styleOf(el, sc), pad = emu(st.pad), rad = el.rad || 0;
        const spt = el.cmds ? 0 : el.t === 'text' ? 202 : shape === 'rect' && rad ? 2 : SPT[shape] ?? 0;
        const geo = spt === 0 ? freeform(el.cmds || shapePath(shape, el.w, el.h, rad), el.open) : spt === 2 ? [[0x0147, Math.round(Math.min(10800, ((rad || Math.min(el.w, el.h) * 0.16) / Math.min(el.w, el.h)) * 21600))]] : [];
        if (spt === 0) geo.push([0x0142, mu(el.w)], [0x0143, mu(el.h)]);
        // a shape of SavPresentations drawn as a free form keeps its name (wzName), so it is that shape again when read back
        if (spt === 0 && !el.cmds) geo.push([0x0380, utf16(shape + '\0')]);
        const sw = el.stroke || el.t === 'shape' ? el.sw || 0 : 0;
        const text = textbox(el, sc, fontRef);
        return out.push({ spt, flipH: el.flip, box: el, text, props: [rot, ...geo, [0x0081, pad], [0x0082, pad], [0x0083, pad], [0x0084, pad], [0x0085, 0], [0x0087, { top: 0, middle: 1, bottom: 2 }[st.va] ?? 0],
          ...fillProps(el.open ? null : el.fill, sc, o), ...lineProps(el, sc, sw, el.stroke || '@fg')] });
      }
      // pictures and the posters of videos
      const m = media.get(el.t === 'video' ? el.poster : el.src), ix = m ? await pib(el.t === 'video' ? el.poster : el.src) : 0;
      if (!m || !ix) return out.push({ spt: 1, box: el, props: [rot, ...fillProps(el.t === 'video' ? '#14181b' : '@surface', sc, o), [0x01ff, 0x00080000]] });
      let q = el;
      const crop = [];
      if (el.fit === 'contain') { const f = Math.min(el.w / m.w, el.h / m.h), w = m.w * f, h = m.h * f; q = { ...el, x: el.x + (el.w - w) * (el.fx ?? 0.5), y: el.y + (el.h - h) * (el.fy ?? 0.5), w, h }; } else {
        const f = Math.max(el.w / m.w, el.h / m.h), z = el.zoom || 1, fx = el.fx ?? 0.5, fy = el.fy ?? 0.5, iw = m.w * f * z, ih = m.h * f * z, ox = fx * el.w + ((el.w - m.w * f) * fx - fx * el.w) * z, oy = fy * el.h + ((el.h - m.h * f) * fy - fy * el.h) * z;
        const c = (v) => fixed(Math.max(0, v));
        crop.push([0x0100, c(-oy / ih)], [0x0101, c((ih + oy - el.h) / ih)], [0x0102, c(-ox / iw)], [0x0103, c((iw + ox - el.w) / iw)]);
      }
      out.push({ spt: 75, flipH: el.flip, box: q, props: [rot, ...crop, [0x4104, ix], [0x01bf, 0x00100000], ...(el.sw && el.stroke ? lineProps(el, sc, el.sw, el.stroke) : [[0x01ff, 0x00080000]])] });
    };
    const { under, over } = decorOf(d, sc, deck.index(s.sid), deck.slides.size), b = sc.bg;
    let bg;
    if (b.t === 'g') bg = fillProps(`g|${b.ang ?? 135}|${b.a}|${b.b}`, sc);
    else if (b.t === 'i' && media.get(b.src)) {
      // a picture behind everything, covering the slide (PowerPoint leaves a picture fill of the background blank)
      bg = fillProps('@bg', sc);
      await one({ t: 'image', src: b.src, x: 0, y: 0, w: ctx.W, h: ctx.H, fx: b.fx, fy: b.fy });
      if (b.dim) await one({ t: 'shape', shape: 'rect', x: 0, y: 0, w: ctx.W, h: ctx.H, fill: '@bg', o: b.dim });
    } else bg = fillProps(b.c || '@bg', sc);
    for (const el of [...under, ...sorted(d), ...over]) await one(el);
    return { shapes: out, bg };
  };

  // the persist objects: 1 the document, 2 the master, then each slide and its notes, the notes master last
  const objs = [];
  const masterColors = ctx.variant('content').colors;
  const master = box(0x03f8, 0, rec(0x03ef, 2, 0, u32(1), hex('0102070908000000'), u32(0), u32(0), u16(2), u16(0)), colorScheme(6, masterColors), MASTER_STYLES,
    drawing([], fillProps('@bg', slideContext(ctx, { variant: 'content' }))), colorScheme(1, masterColors));
  const hasNotes = slides.some((s) => s.d.notes);
  const slideRecs = [], notesRecs = [];
  for (let i = 0; i < slides.length; i++) {
    const s = slides[i], { shapes, bg } = await slideShapes(s), c = slideContext(ctx, s.d).colors;
    const notesId = s.d.notes ? 0x100 + i : 0;
    // a hidden slide: SlideShowSlideInfoAtom with fHidden, and no transition
    const hidden = s.d.hide ? rec(0x03f9, 0, 0, u32(0), u32(0), u8(0, 0), u16(0x4), u8(0, 0, 0, 0)) : null;
    slideRecs.push(box(0x03ee, 0, rec(0x03ef, 2, 0, u32(0x10), u32(0), u32(0), u32(0x80000000), u32(notesId), u16(0x0003), u16(0)), hidden, drawing(shapes, bg), colorScheme(1, c)));
    if (s.d.notes) {
      // the notes: a text box with them, under the picture of the slide that PowerPoint draws itself
      const sc = slideContext(ctx, { variant: 'content' }), lines = String(s.d.notes).split('\n').map((l) => `<p>${l.replace(/[&<>]/g, (k) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[k])}</p>`).join('');
      const tb = { t: 'text', x: 60, y: 520, w: 600, h: 380, html: lines, size: 16, color: '#000000', font: ctx.fonts.body, pad: 4 };
      // the body of the notes (a placeholder of the notes, so PowerPoint shows them under the slide)
      const shape = { spt: 202, box: tb, data: box(0xf011, 0, rec(0x0bc3, 0, 0, u32(1), u8(12, 0), u16(0))), text: textbox(tb, sc, fontRef, 2), props: [[0x0081, emu(4)], [0x0082, emu(4)], [0x0083, emu(4)], [0x0084, emu(4)], [0x0085, 0], [0x01bf, 0x00100000], [0x01ff, 0x00080000]] };
      notesRecs.push({ i, rec: box(0x03f0, 0, rec(0x03f1, 1, 0, u32(0x100 + i), u16(0x0003), u16(0)), drawing([shape], null), colorScheme(1, c)) });
    }
  }
  const notesMaster = hasNotes ? box(0x03f0, 0, rec(0x03f1, 1, 0, u32(0), u16(0x0003), u16(0)), drawing([], null), colorScheme(1, masterColors)) : null;

  // the store of the pictures and the Pictures stream
  let delay = 0;
  const fbse = blips.map((b) => { const r = rec(0xf007, 2, b.type, u8(b.type, b.type), b.uid, u16(0xff), u32(b.blip.length), u32(b.refs), u32(delay), u8(0, 0, 0, 0)); delay += b.blip.length; return r; });
  const pictures = blips.length ? cat(blips.map((b) => b.blip)) : null;
  const nShapes = clusters.reduce((a, c) => a + c[1], 0), spidMax = Math.max(...clusters.map(([g, n]) => g * 1024 + n));
  const dgg = box(0x040b, 0, box(0xf000, 0, rec(0xf006, 0, 0, u32(spidMax), u32(clusters.length + 1), u32(nShapes), u32(clusters.length), clusters.map(([g, n]) => cat([u32(g), u32(n)]))),
    blips.length ? box(0xf001, blips.length, fbse) : null, DGG_OPT, SPLIT_COLORS));

  // the document: its size, the typefaces and text defaults, the drawings, the lists of the master, slides and notes
  const fontEntity = (name, i) => { const face = new Uint8Array(64); face.set(utf16(name.slice(0, 31))); return rec(0x0fb7, 0, i, face, u8(0, 0, 4, 0x22)); };
  const persistSlide = (id, ref, flags) => rec(0x03f3, 0, 0, u32(ref), u32(flags), u32(0), u32(id), u32(0));
  let pid = slides.length + 3;
  for (const n of notesRecs) n.pid = pid++;
  const notesMasterId = hasNotes ? pid : 0;
  const document = box(0x03e8, 0,
    rec(0x03e9, 1, 0, u32(mu(ctx.W)), u32(mu(ctx.H)), u32(4320), u32(5760), u32(5), u32(10), u32(notesMasterId), u32(0), u16(1), u16(6), u8(0, 0, 0, 1)),
    box(0x03f2, 0, KINSOKU, box(0x07d5, 0, fonts.map(fontEntity)), CF_DEFAULTS, PF_DEFAULTS, SI_DEFAULTS, DOC_STYLE),
    dgg,
    box(0x0ff0, 1, persistSlide(0x80000000, 2, 0)),
    box(0x0ff0, 0, slides.map((s, i) => persistSlide(0x100 + i, i + 3, 4))),
    notesRecs.length ? box(0x0ff0, 2, notesRecs.map((n) => persistSlide(0x100 + n.i, n.pid, 0))) : null,
    rec(0x03ea, 0, 0));
  // the stream: the objects, then where each one starts (PersistDirectoryAtom) and the last edit (UserEditAtom)
  objs.push(document, master, ...slideRecs, ...notesRecs.map((n) => n.rec));
  if (notesMaster) objs.push(notesMaster);
  const offsets = [];
  let at = 0;
  for (const o of objs) { offsets.push(at); at += o.length; }
  const persist = rec(0x1772, 0, 0, u32(1 | (objs.length << 20)), offsets.map(u32));
  const userEdit = rec(0x0ff5, 0, 0, u32(0x100), u16(0), u8(0, 3), u32(0), u32(at), u32(1), u32(objs.length + 1), u16(1), u16(0));
  const stream = cat([objs, persist, userEdit]);
  const user = 'SavPresentations';
  const current = rec(0x0ff6, 0, 0, u32(0x14), u32(0xe391c05f), u32(at + persist.length), u16(user.length), u16(0x03f4), u8(3, 0), u16(0), u8(...[...user].map((c) => c.charCodeAt(0))), u32(8), utf16(user));
  const streams = [['PowerPoint Document', stream], ['Current User', current], ['\x05SummaryInformation', summary(deck.title || '')]];
  if (pictures) streams.push(['Pictures', pictures]);
  if (embed) streams.push(['SavPresentations', new TextEncoder().encode(JSON.stringify({ ...embed, check: checkOf(stream), pictures: Object.fromEntries(blipIx) }))]);
  // the class of a PowerPoint 97-2003 presentation, {64818D10-4F9B-11CF-86EA-00AA00B929E8}
  return new Blob([cfbWrite(streams, hex('108d81649b4fcf1186ea00aa00b929e8'))], { type: 'application/vnd.ms-powerpoint' });
}

/**
 * The properties of the file (SummaryInformation, [MS-OLEPS]): its title and the program that wrote it, in UTF-8.
 * PowerPoint asks to repair a presentation that has no property stream at all.
 */
function summary(title) {
  const str = (s) => { const b = new TextEncoder().encode(s + '\0'), pad = (4 - (b.length % 4)) % 4; return cat([u32(0x1e), u32(b.length), b, new Uint8Array(pad)]); };
  const props = [[1, cat([u32(2), u16(65001), u16(0)])], [2, str(title.slice(0, 255))], [0x12, str('SavPresentations')]];
  let at = 8 + props.length * 8;
  const index = props.map(([id, v]) => { const r = cat([u32(id), u32(at)]); at += v.length; return r; });
  const section = cat([u32(at), u32(props.length), index, props.map((p) => p[1])]);
  return cat([u16(0xfffe), u16(0), u32(0x00020006), new Uint8Array(16), u32(1), hex('e0859ff2f94f6810ab9108002b27b3d9'), u32(48), section]);
}
