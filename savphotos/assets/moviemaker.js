/**
 * SavPhotos — the mini videos: photos and pieces of videos one after the other, with slow movements, soft passages from one
 * to the next, a few words and music, made into an MP4 in this browser (nothing is sent to a server to be worked on).
 *
 *   planMovie({items, secs, title, sub, words, cuts})  who is shown, when, how (the same choices every time)
 *   new Reel(plan, {w, h, side})                       draws any moment of it: draw(ctx, t); the window plays it, the file is made of it
 *   mixMovie(plan, reel, {tune, track, voices})        its sound: the music, and the sound of the videos over it
 *   exportMovie(reel, sound, {fps, bitrate, onStep, signal})  the MP4 (a Blob)
 *
 * The pictures are encoded by the browser (WebCodecs, H.264) and put in the file by ../../assets/savoffice/mp4.js; where the
 * browser cannot encode them, or the sound, FFmpeg does it (../../assets/savoffice/ffmpeg.js: 32 MB, only then).
 */
import { fileUrl, previewUrl, request, thumbFor } from './store.js';
import { canDecode, decodePicture } from '../../assets/savoffice/decode.js';
import { renderTune } from '../../assets/savoffice/tunes.js';

export const CROSS = 0.7; // seconds in which one picture becomes the next
const TITLE = 3, RATE = 48000;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (k) => k * k * (3 - 2 * k);
const aborted = () => Object.assign(new Error('aborted'), { code: 'aborted', silent: true });

// ------------------------------------------------------------------ the plan

/**
 * Which ones to begin with, when there are more than fit: the favourites, some of the videos, then the others spread over the
 * days, never two taken in the same moment (a burst). turn: another version, with others of them.
 */
export function pickBest(items, secs, turn = 0) {
  const want = Math.max(4, Math.round((secs - TITLE) / 2.3)), out = [];
  let last = -1e9;
  const calm = items.filter((x) => { const at = Date.parse(String(x.t || '').replace(' ', 'T')) || 0; if (at && Math.abs(at - last) < 4000 && !x.star) return false; last = at; return true; });
  if (calm.length <= want + 2) return calm.map((x) => x.id);
  const spread = (list, n) => Array.from({ length: Math.min(n, list.length) }, (_, i) => list[Math.floor(((i + ((0.5 + turn * 0.37) % 1)) * list.length) / Math.min(n, list.length))]);
  out.push(...spread(calm.filter((x) => x.star), want));
  out.push(...spread(calm.filter((x) => x.video && !out.includes(x)), Math.min(Math.ceil(want / 4), want - out.length))); // some of the videos too
  out.push(...spread(calm.filter((x) => !out.includes(x)), want - out.length));
  return [...new Set(out)].map((x) => x.id);
}

/** The seconds of a video that can be shown (its length is not always known before it is opened). */
const clipMax = (x, from) => Math.max(1.5, Math.min(9, (x.d || 6) - from));

/**
 * The film: {total, title, segs: [{x, at, len, from, fx, by, cap}]}. at, len: when it is on screen, its passages included;
 * from: where a video starts; fx: how the picture moves; by: how it comes in; cap: the words on it: the ones written by hand
 * (words(x): undefined when nobody did), otherwise the date when the day changes, but only now and then: most pictures have
 * none, and two close to each other never both. The seconds asked are
 * shared among the photos and the videos (longer), between a least and a most: with too many the film gets longer.
 */
export function planMovie({ items, secs, title = '', sub = '', words = () => undefined, date = () => '', cuts = {}, looks = {}, turn = 0 }) {
  const lead = title || sub ? TITLE : 0, n = items.length;
  const list = items.map((x) => { const from = x.video ? cuts[x.id] ?? Math.max(0, Math.min(((x.d || 0) - 4) * 0.35, 30)) : 0; return { x, from, w: x.video ? 1.8 : x.star ? 1.2 : 1, min: x.video ? 2.2 : 1.7, max: x.video ? clipMax(x, from) : 5.5 }; });
  for (const s of list) s.min = Math.min(s.min, s.max);
  const joins = Math.max(0, n - 1) + (lead ? 1 : 0);
  // the seconds shared by weight; who is below its least or above its most keeps that, and the others share what is left
  let left = secs - lead + joins * CROSS, open = [...list];
  while (open.length) {
    const unit = left / open.reduce((a, s) => a + s.w, 0), out = open.filter((s) => unit * s.w < s.min), over = out.length ? out : open.filter((s) => unit * s.w > s.max);
    if (!over.length) { for (const s of open) s.len = unit * s.w; break; }
    for (const s of over) { s.len = out.length ? s.min : s.max; left -= s.len; }
    open = open.filter((s) => !over.includes(s));
  }
  const MOVES = ['in', 'left', 'out', 'up', 'right', 'in'], PASSES = ['fade', 'zoom', 'fade', 'slide'];
  let at = lead ? lead - CROSS : 0, before = '', said = lead ? at : -9;
  const segs = list.map((s, i) => {
    const day = String(s.x.t || '').slice(0, 10), own = words(s.x);
    let cap = own ?? '';
    if (own === undefined && day !== before && at - said >= 4.5) cap = date(s.x, i);
    if (cap) said = at;
    const by = !i ? 'fade' : day !== before ? 'slide' : PASSES[i % PASSES.length];
    before = day;
    const seg = { x: s.x, at, len: s.len, from: s.from, fx: MOVES[(i + turn * 2) % MOVES.length], by, cap, look: looks[s.x.id] };
    at += s.len - CROSS;
    return seg;
  });
  return { total: n ? at + CROSS : lead, lead, title, sub, segs };
}

// ------------------------------------------------------------------ the words

/*
 * How the words look: the typefaces of SavPresentations (open and free, served by this site), each used as it looks best.
 * family: none = the one of the app; size: next to the others; mark: 'line' (two thin lines), 'pen' (a stroke under them);
 * box: on a label ('round', 'plain'); turn: degrees.
 */
export const LOOKS = {
  clean: { title: { weight: 700 }, sub: { weight: 500 }, cap: { weight: 600, size: 0.92 } },
  elegant: { title: { family: 'SP MV Playfair', weight: 700, size: 1.02, mark: 'line' }, sub: { family: 'SP MV Playfair', weight: 400, style: 'italic', size: 1.12 }, cap: { family: 'SP MV Playfair', weight: 400, style: 'italic', size: 1.16 } },
  hand: { title: { family: 'SP MV Caveat', weight: 700, size: 1.42, turn: -3, mark: 'pen', line: 0.95 }, sub: { family: 'SP MV Caveat', weight: 700, size: 1.5, turn: -3 }, cap: { family: 'SP MV Caveat', weight: 700, size: 1.6, turn: -2.5, mark: 'pen', line: 0.95 } },
  script: { title: { family: 'SP MV Dancing', weight: 700, size: 1.3, line: 1.1 }, sub: { family: 'SP MV Dancing', weight: 700, size: 1.35 }, cap: { family: 'SP MV Dancing', weight: 700, size: 1.4 } },
  poster: { title: { family: 'SP MV Bebas', size: 1.55, caps: true, space: 0.03, line: 0.98 }, sub: { family: 'SP MV Bebas', size: 1.25, caps: true, space: 0.16 }, cap: { family: 'SP MV Bebas', size: 1.2, caps: true, space: 0.05, box: 'plain' } },
  label: { title: { family: 'SP MV Fredoka', size: 1.02, box: 'round', turn: -2 }, sub: { family: 'SP MV Fredoka', size: 1.15 }, cap: { family: 'SP MV Fredoka', size: 0.98, box: 'round', turn: 1.5 } },
};
export const SIZES = { s: 0.78, m: 1, l: 1.42 };
export const INKS = { white: '#ffffff', cream: '#ffedc9', sun: '#ffd54a', coral: '#ff9b85', mint: '#a9f0d1', sky: '#a8dcff' };
const FACES = { Playfair: [['playfair-bold', 700], ['playfair-italic', 400, 'italic']], Caveat: [['caveat-bold', 700]], Dancing: [['dancing-bold', 700]], Bebas: [['bebas-regular', 400]], Fredoka: [['fredoka-regular', 400]] };
let faces = null;
/** The typefaces, loaded once (the words are drawn again when they have arrived; the file waits for them). */
export const loadFaces = () => (faces ??= Promise.all(Object.entries(FACES).flatMap(([name, list]) => list.map(async ([file, weight, style = 'normal']) => {
  const f = new FontFace('SP MV ' + name, `url("${new URL(`../../savpresentations/fonts/${file}.woff`, import.meta.url).href}")`, { weight: String(weight), style });
  document.fonts.add(f);
  await f.load().catch(() => {}); // not there: the typeface of the app
}))));

// ------------------------------------------------------------------ the pictures

const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
const event = (el, name, ms) => new Promise((ok, no) => {
  const done = (f, v) => { clearTimeout(timer); el.removeEventListener(name, yes); el.removeEventListener('error', bad); f(v); };
  const yes = () => done(ok), bad = () => done(no, new Error('media')), timer = setTimeout(() => done(no, new Error('timeout')), ms);
  el.addEventListener(name, yes); el.addEventListener('error', bad);
});

async function photoOf(x, side) {
  const res = await request(x.fmt === 'raw' ? previewUrl(x.id) : fileUrl(x.id, true), { credentials: 'same-origin' });
  if (!res.ok) throw new Error('photo');
  const blob = await res.blob();
  let bmp;
  try { bmp = await createImageBitmap(blob); } catch (e) { if (!canDecode(x.mime, x.name)) throw e; return (await decodePicture(blob, x.mime, x.name, side)).bitmap; }
  const k = side / Math.max(bmp.width, bmp.height);
  if (k >= 1) return bmp;
  const small = await createImageBitmap(bmp, { resizeWidth: Math.round(bmp.width * k), resizeHeight: Math.round(bmp.height * k), resizeQuality: 'high' });
  bmp.close();
  return small;
}
async function lowOf(x) { const im = new Image(); im.src = await thumbFor(x); await im.decode(); return im; }

const size = (s) => [s.videoWidth || s.naturalWidth || s.width, s.videoHeight || s.naturalHeight || s.height];

export class Reel {
  constructor(plan, { w, h, style = {}, side = Math.max(w, h) * 1.15, lows = new Map() }) {
    Object.assign(this, { plan, w, h, style, side, lows, big: new Map(), clips: new Map(), blurs: new Map(), files: new Map(), gone: false });
    this.font = getComputedStyle(document.body).fontFamily;
  }

  /** Between one plan and another (the length, the words changed) what was loaded stays. */
  setPlan(plan) { this.plan = plan; const ids = new Set(plan.segs.map((s) => s.x.id)); for (const m of [this.big, this.clips]) for (const id of m.keys()) if (!ids.has(id)) this.drop(id); }
  drop(id) {
    const b = this.big.get(id); this.big.delete(id);
    b?.then((x) => x?.close?.(), () => {});
    const c = this.clips.get(id); this.clips.delete(id);
    if (c) { c.el.pause(); c.el.removeAttribute('src'); c.el.load(); URL.revokeObjectURL(c.url); }
    this.ready?.delete(id);
  }
  close() { this.gone = true; for (const id of [...this.big.keys(), ...this.clips.keys()]) this.drop(id); this.blurs.clear(); this.files.clear(); }

  /** The whole of a video, once: played from memory, and its sound read from it. */
  file(x) {
    if (!this.files.has(x.id)) {
      const p = request(fileUrl(x.id, true), { credentials: 'same-origin' }).then((r) => { if (!r.ok) throw new Error('video'); return r.blob(); });
      this.files.set(x.id, p); p.catch(() => this.files.delete(x.id));
    }
    return this.files.get(x.id);
  }
  /** The small picture of one, at once (while the large one is on its way). */
  low(x) {
    if (!this.lows.has(x.id)) { const o = { im: null }; this.lows.set(x.id, o); lowOf(x).then((im) => { o.im = im; this.onready?.(); }, () => {}); }
    return this.lows.get(x.id).im;
  }
  /** Loads one; gives what is drawn (a picture, or the video itself). Never fails: the small picture stays in its place. */
  load(x) {
    if (x.video) {
      if (!this.clips.has(x.id)) {
        const el = Object.assign(document.createElement('video'), { muted: true, playsInline: true, preload: 'auto' }), c = { el, url: '', ok: false };
        c.p = this.file(x).then(async (b) => { c.url = URL.createObjectURL(b); el.src = c.url; if (el.readyState < 2) await event(el, 'loadeddata', 20000); if (!el.videoWidth) throw new Error('video'); c.ok = true; this.onready?.(); return el; }).catch(() => null);
        this.clips.set(x.id, c);
      }
      return this.clips.get(x.id).p;
    }
    if (!this.big.has(x.id)) {
      this.ready ||= new Map();
      // one after the other: many large photos decoded together would not fit in the memory of a phone
      const p = (this.line = (this.line || Promise.resolve()).then(() => (this.gone || !this.big.has(x.id) ? null : photoOf(x, this.side))).catch(() => null));
      this.big.set(x.id, p);
      p.then((b) => { if (b && this.big.get(x.id) === p) { this.ready.set(x.id, b); this.onready?.(); } });
    }
    return this.big.get(x.id);
  }
  /** Who is on screen at t (one, or two during a passage), and who comes soon. */
  on(t) { return this.plan.segs.filter((s) => t >= s.at && t < s.at + s.len); }
  near(t, ahead = 5) {
    const { segs, lead } = this.plan, soon = segs.filter((s, i) => (s.at < t + ahead && s.at + s.len > t - 0.1) || (!i && t < lead));
    const keep = new Set(segs.filter((s) => s.at < t + ahead + 4 && s.at + s.len > t - 4).map((s) => s.x.id));
    for (const m of [this.big, this.clips]) for (const id of [...m.keys()]) if (!keep.has(id) && !soon.some((s) => s.x.id === id)) this.drop(id);
    return Promise.all(soon.map((s) => this.load(s.x)));
  }

  source(x) { const c = this.clips.get(x.id); return (x.video ? (c?.ok ? c.el : null) : this.ready?.get(x.id)) || this.low(x); }

  /** The picture out of focus, behind the ones of another shape and behind the title: drawn very small, then doubled a few times. */
  blur(x, src, live = false) {
    const b = this.blurs.get(x.id);
    if (b && !live && b.from === src) return b.c;
    const [w, h] = size(src), k = 24 / Math.max(w, h);
    const steps = b?.steps || Array.from({ length: 6 }, (_, i) => canvas(w * k * 2 ** i, h * k * 2 ** i));
    let from = src;
    for (const c of steps) { const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(from, 0, 0, c.width, c.height); from = c; }
    this.blurs.set(x.id, { c: from, from: src, steps });
    return from;
  }
  cover(g, src, zoom = 1, fx = 0.5, fy = 0.5) {
    const [w, h] = size(src), { w: W, h: H } = this, k = Math.max(W / w, H / h) * zoom;
    g.drawImage(src, (W - w * k) * fx, (H - h * k) * fy, w * k, h * k);
  }
  /** One of them, filling the frame, k (0–1) through its time. */
  picture(g, s, k) {
    const src = this.source(s.x);
    if (!src) { g.fillStyle = '#14110a'; g.fillRect(0, 0, this.w, this.h); return; }
    const [w, h] = size(src), { w: W, h: H } = this, same = Math.min((w / h) / (W / H), (W / H) / (w / h)), e = k;
    if (same < 0.6) { // of another shape (an upright photo in a wide film): whole, over itself out of focus
      this.cover(g, this.blur(s.x, src, s.x.video), 1.15);
      g.fillStyle = 'rgb(0 0 0 / .28)'; g.fillRect(0, 0, W, H);
      const z = s.x.video ? 1 : s.fx === 'out' ? 1.05 - 0.05 * e : 1 + 0.05 * e, f = Math.min(W / w, H / h) * z;
      g.save(); g.shadowColor = 'rgb(0 0 0 / .45)'; g.shadowBlur = Math.min(W, H) * 0.04;
      g.drawImage(src, (W - w * f) / 2, (H - h * f) / 2, w * f, h * f); g.restore();
      return;
    }
    if (s.x.video) return this.cover(g, src);
    // a slow movement: closer, farther, to a side, upwards
    const tall = 0.42; // what is cut above and below: a little more below (the faces are above the middle)
    if (s.fx === 'in') this.cover(g, src, 1 + 0.13 * e, 0.5, tall);
    else if (s.fx === 'out') this.cover(g, src, 1.13 - 0.13 * e, 0.5, tall);
    else if (s.fx === 'left') this.cover(g, src, 1.1, 0.15 + 0.7 * e, tall);
    else if (s.fx === 'right') this.cover(g, src, 1.1, 0.85 - 0.7 * e, tall);
    else this.cover(g, src, 1.1, 0.5, 0.75 - 0.6 * e);
  }
  /**
   * Words in the look chosen (LOOKS): kind 'title', 'sub' or 'cap'. x, y: the point they hang from; align: to its left, its
   * right or around it. At most two lines, then smaller. up: they grow upwards from y. Gives the height they take.
   */
  words(g, text, { x, y, px, kind = 'cap', align = 'left', alpha = 1, max, up = false, k = 1 }) {
    if (!text || alpha <= 0) return 0;
    const look = LOOKS[this.style?.look] || LOOKS.clean, f = look[kind] || look.cap, ink = INKS[this.style?.ink] || INKS.white, spaced = f.space || 0;
    if (f.caps) text = text.toLocaleUpperCase();
    px *= f.size || 1;
    g.save();
    g.globalAlpha = alpha; g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.lineJoin = 'round';
    let lines, wide;
    for (;; px *= 0.92) {
      g.font = `${f.style || 'normal'} ${f.weight || 400} ${px}px ${f.family ? `"${f.family}", ` : ''}${this.font}`;
      if ('letterSpacing' in g) g.letterSpacing = spaced * px + 'px';
      lines = [''];
      for (const w of text.split(/\s+/)) { const l = lines[lines.length - 1], n = l ? l + ' ' + w : w; if (!l || g.measureText(n).width <= max) lines[lines.length - 1] = n; else lines.push(w); }
      wide = lines.map((l) => g.measureText(l).width);
      if ((lines.length <= 2 && wide.every((w) => w <= max)) || px < 12) break;
    }
    lines = lines.slice(0, 2);
    const step = px * (f.line || 1.18), most = Math.max(...wide.slice(0, 2)), tall = px + (lines.length - 1) * step, top = up ? y - tall : y, left = align === 'center' ? x - most / 2 : align === 'right' ? x - most : x;
    if (f.turn) { g.translate(left + most / 2, top + tall / 2); g.rotate((f.turn * Math.PI) / 180); g.translate(-left - most / 2, -top - tall / 2); }
    if (f.box) { // on a label of the colour chosen, dark words on it
      const p = px * 0.42;
      g.shadowColor = 'rgb(0 0 0 / .35)'; g.shadowBlur = px * 0.5; g.shadowOffsetY = px * 0.1; g.fillStyle = ink;
      g.beginPath(); if (g.roundRect) g.roundRect(left - p * 1.3, top - p * 0.55, most + p * 2.6, tall + p * 1.35, f.box === 'round' ? px * 0.6 : px * 0.08); else g.rect(left - p * 1.3, top - p * 0.55, most + p * 2.6, tall + p * 1.35); g.fill();
      g.shadowColor = 'transparent'; g.fillStyle = '#1d1a14';
    } else { g.fillStyle = ink; g.shadowColor = 'rgb(0 0 0 / .6)'; g.shadowBlur = px * 0.32; g.shadowOffsetY = px * 0.04; }
    lines.forEach((l, i) => g.fillText(l, align === 'center' ? x - wide[i] / 2 : align === 'right' ? x - wide[i] : x, top + px * 0.84 + i * step));
    if (f.mark === 'line') { // two thin lines, above and below, that open from the middle
      const w = Math.min(most * 0.5, px * 4) * ease(clamp(k)), c = left + most / 2; g.shadowBlur = px * 0.1; g.lineWidth = Math.max(1, px * 0.022); g.strokeStyle = ink;
      for (const yy of [top - px * 0.42, top + tall + px * 0.36]) { g.beginPath(); g.moveTo(c - w / 2, yy); g.lineTo(c + w / 2, yy); g.stroke(); }
    } else if (f.mark === 'pen') { // a stroke of pen under the words, drawn from left to right
      const w = most * 1.04, yy = top + tall + px * 0.1; g.shadowBlur = px * 0.12; g.lineWidth = px * 0.055; g.lineCap = 'round'; g.strokeStyle = ink; g.setLineDash([w * 1.1]); g.lineDashOffset = w * 1.1 * (1 - ease(clamp(k)));
      g.beginPath(); g.moveTo(left - w * 0.01, yy); g.bezierCurveTo(left + w * 0.3, yy - px * 0.14, left + w * 0.62, yy + px * 0.16, left + w, yy - px * 0.05); g.stroke();
    }
    g.restore();
    return tall + (f.mark || f.box ? px * 0.5 : 0);
  }

  /** The film at the moment t. */
  draw(g, t) {
    const { plan, w: W, h: H } = this, base = Math.min(W, H), on = this.on(t);
    g.globalAlpha = 1; g.imageSmoothingQuality = 'high';
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    // the title, over the first picture out of focus
    if (plan.lead && t < plan.lead && plan.segs[0]) {
      const s = plan.segs[0], src = this.source(s.x), k = t / plan.lead;
      if (src) this.cover(g, this.blur(s.x, src), 1.1 + 0.08 * k);
      g.fillStyle = 'rgb(0 0 0 / .38)'; g.fillRect(0, 0, W, H);
    }
    on.forEach((s) => {
      const k = clamp((t - s.at) / s.len), p = ease(clamp((t - s.at) / CROSS)), first = s === plan.segs[0] && !plan.lead, under = on.find((o) => o.at > s.at), q = under ? ease(clamp((t - under.at) / CROSS)) : 0;
      g.save();
      if (!first && p < 1) {
        if (s.by === 'slide') { g.translate(W * (1 - p), 0); g.shadowColor = 'rgb(0 0 0 / .5)'; g.shadowBlur = base * 0.05; g.fillRect(0, 0, W, H); g.shadowBlur = 0; g.beginPath(); g.rect(0, 0, W, H); g.clip(); }
        else { g.globalAlpha = p; if (s.by === 'zoom') { const z = 1.12 - 0.12 * p; g.translate(W / 2, H / 2); g.scale(z, z); g.translate(-W / 2, -H / 2); } }
      }
      if (under?.by === 'slide') g.translate(-W * 0.25 * q, 0);
      else if (under?.by === 'zoom') { const z = 1 + 0.08 * q; g.translate(W / 2, H / 2); g.scale(z, z); g.translate(-W / 2, -H / 2); }
      this.picture(g, s, k);
      g.restore();
      // the words of this one: in after it has come, out before it goes
      if (s.cap) {
        const a = Math.min(clamp((t - s.at - CROSS * 0.7) / 0.5), clamp((s.at + s.len - CROSS - t + 0.35) / 0.5)) * (1 - q);
        if (a > 0) {
          const own = s.look || {}, place = own.place || this.style?.place || 'left', big = SIZES[own.size || this.style?.size] || 1, low = place === 'left' || place === 'center' || place === 'right';
          if (!LOOKS[this.style?.look]?.cap.box && low) {
            const sh = g.createLinearGradient(0, H - base * 0.34, 0, H); sh.addColorStop(0, 'rgb(0 0 0 / 0)'); sh.addColorStop(1, `rgb(0 0 0 / ${0.5 * a})`);
            g.fillStyle = sh; g.fillRect(0, H - base * 0.34, W, base * 0.34);
          }
          const move = (1 - ease(a)) * base * 0.018, at = place === 'left' ? { x: base * 0.075, align: 'left' } : place === 'right' ? { x: W - base * 0.075, align: 'right' } : { x: W / 2, align: 'center' };
          this.words(g, s.cap, { ...at, y: place === 'top' ? base * 0.075 - move : place === 'middle' ? H / 2 - base * 0.03 + move : H - base * 0.075 + move, up: low, px: base * 0.06 * big, alpha: a, max: W * 0.82, k: (t - s.at - CROSS) / 0.9 });
        }
      }
    });
    if (plan.lead && t < plan.lead) {
      const a = Math.min(ease(clamp((t - 0.35) / 0.8)), clamp((plan.lead - 0.15 - t) / 0.55)), up = (1 - ease(clamp((t - 0.35) / 0.9))) * base * 0.03, big = 0.75 + 0.25 * (SIZES[this.style?.size] || 1), px = base * 0.105 * big, k = (t - 0.6) / 1.1;
      // measured first (out of sight), so the two lines stand together in the middle
      const opt = { x: W / 2, align: 'center', max: W * 0.84 }, tall = plan.title ? this.words(g, plan.title, { ...opt, y: -H * 3, px, kind: 'title', alpha: 0.001 }) : 0, small = base * 0.046 * big, gap = plan.title ? small * 0.75 : 0;
      const top = H / 2 - (tall + (plan.sub ? gap + small : 0)) / 2 + up;
      this.words(g, plan.title, { ...opt, y: top, px, kind: 'title', alpha: a, k });
      this.words(g, plan.sub, { ...opt, y: top + tall + gap + up * 0.6, px: small, kind: 'sub', alpha: a * 0.94, k });
    }
    // from black, and to black
    const dark = 1 - Math.min(clamp(t / 0.45), clamp((plan.total - t) / 0.8));
    if (dark > 0) { g.globalAlpha = dark; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
  }

  /** The videos on screen moved exactly to t (for the file), or left to play (for the window). */
  async seek(t) {
    for (const s of this.on(t)) {
      const c = s.x.video && this.clips.get(s.x.id);
      if (!c?.ok) continue;
      const to = Math.min(Math.max(0, (c.el.duration || 1e6) - 0.05), s.from + t - s.at);
      if (Math.abs(c.el.currentTime - to) < 0.004) continue;
      c.el.currentTime = to;
      await event(c.el, 'seeked', 5000).catch(() => {});
    }
  }
  roll(t, playing) {
    const on = new Set(this.on(t).filter((s) => s.x.video).map((s) => s.x.id));
    for (const [id, c] of this.clips) if (!on.has(id) && !c.el.paused) c.el.pause();
    for (const s of this.on(t)) {
      const c = s.x.video && this.clips.get(s.x.id);
      if (!c?.ok) continue;
      const to = Math.min(Math.max(0, (c.el.duration || 1e6) - 0.05), s.from + t - s.at);
      if (Math.abs(c.el.currentTime - to) > (playing ? 0.35 : 0.04) && !c.el.seeking) c.el.currentTime = to;
      if (playing && c.el.paused && to < c.el.duration - 0.1) c.el.play().catch(() => {}); else if (!playing && !c.el.paused) c.el.pause();
    }
  }
}

// ------------------------------------------------------------------ the sound

const SOUND_MAX = 120 * 1048576; // a longer video: its sound is left out (reading it whole would take too much memory)

/**
 * The sound of the film, as long as the film: the music (a piece of tunes.js, or a track of the person), lower while a video
 * speaks. null when there is none.
 */
export async function mixMovie(plan, reel, { tune = '', track = null, voices = true, signal } = {}) {
  const ctx = new OfflineAudioContext(2, Math.max(1, Math.ceil(plan.total * RATE)), RATE);
  const music = track || (tune ? await renderTune(tune, plan.total) : null), said = [];
  if (voices) for (const s of plan.segs) {
    if (!s.x.video || (s.x.size || 0) > SOUND_MAX) continue;
    if (signal?.aborted) throw aborted();
    try {
      const all = await ctx.decodeAudioData(await (await reel.file(s.x)).arrayBuffer());
      let top = 0;
      const d = all.getChannelData(0), a = Math.floor(s.from * all.sampleRate), b = Math.min(d.length, a + Math.floor(s.len * all.sampleRate));
      for (let i = a; i < b; i += 16) top = Math.max(top, Math.abs(d[i]));
      if (top > 0.01) said.push({ s, all });
    } catch { /* no sound in it */ }
  }
  if (!music && !said.length) return null;
  const out = ctx.createDynamicsCompressor(); // never too loud where the two meet
  out.threshold.value = -6; out.ratio.value = 8; out.attack.value = 0.004; out.connect(ctx.destination);
  if (music) {
    const g = ctx.createGain(), n = ctx.createBufferSource(), loud = track ? 0.85 : 1.7; // a tune of ours is made quieter than a recorded track
    n.buffer = music; n.loop = !!track && music.duration < plan.total;
    g.gain.setValueAtTime(track ? 0.0001 : loud, 0);
    if (track) g.gain.linearRampToValueAtTime(loud, Math.min(1, plan.total / 6));
    for (const { s } of said) { // lower a little before the video comes, and back as it goes
      const a = Math.max(0.01, s.at + 0.1), b = s.at + s.len - CROSS;
      g.gain.setTargetAtTime(loud * 0.28, a, 0.18); if (b < plan.total - 2) g.gain.setTargetAtTime(loud, b, 0.35);
    }
    const last = ctx.createGain(), end = Math.min(2.5, plan.total / 4);
    last.gain.setValueAtTime(1, plan.total - end); last.gain.linearRampToValueAtTime(0, plan.total - 0.03);
    n.connect(g).connect(last).connect(out); n.start(0);
  }
  for (const { s, all } of said) {
    const n = ctx.createBufferSource(), g = ctx.createGain(), from = Math.min(s.from, Math.max(0, all.duration - 0.1)), to = Math.min(s.at + s.len, plan.total);
    n.buffer = all;
    g.gain.setValueAtTime(0.0001, s.at); g.gain.linearRampToValueAtTime(0.95, s.at + CROSS);
    g.gain.setValueAtTime(0.95, Math.max(s.at + CROSS, to - CROSS)); g.gain.linearRampToValueAtTime(0.0001, to);
    n.connect(g).connect(out); n.start(s.at, from, s.len);
  }
  return ctx.startRendering();
}

// ------------------------------------------------------------------ the file

const breathe = () => new Promise((ok) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); ok(); }; c.port2.postMessage(0); });

/** A setting of H.264 this browser can encode (the better profiles first), or null. */
async function videoConfig(width, height, fps, bitrate) {
  if (!('VideoEncoder' in window) || !('VideoFrame' in window)) return null;
  const level = width * height > 1280 * 736 ? '28' : '1f';
  for (const codec of ['avc1.6400' + level, 'avc1.4d00' + level, 'avc1.4200' + level]) {
    const c = { codec, width, height, framerate: fps, bitrate, bitrateMode: 'variable', latencyMode: 'quality', avc: { format: 'avc' } };
    try { if ((await VideoEncoder.isConfigSupported(c)).supported) return c; } catch { /* the next one */ }
  }
  return null;
}
async function audioConfig() {
  const c = { codec: 'mp4a.40.2', sampleRate: RATE, numberOfChannels: 2, bitrate: 160000 };
  try { return 'AudioEncoder' in window && (await AudioEncoder.isConfigSupported(c)).supported ? c : null; } catch { return null; }
}
const bytesOf = (chunk) => { const b = new Uint8Array(chunk.byteLength); chunk.copyTo(b); return b; };
const copy = (d) => (ArrayBuffer.isView(d) ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength).slice() : new Uint8Array(d).slice());

async function soundTrack(sound, signal, engine) {
  const cfg = await audioConfig();
  if (cfg) {
    try {
      const samples = [];
      let config = null, broken = null;
      const enc = new AudioEncoder({ output: (c, m) => { if (m?.decoderConfig?.description) config = copy(m.decoderConfig.description); samples.push(bytesOf(c)); }, error: (e) => { broken = e; } });
      enc.configure(cfg);
      const L = sound.getChannelData(0), R = sound.getChannelData(sound.numberOfChannels > 1 ? 1 : 0);
      for (let i = 0; i < L.length; i += 4800) {
        const n = Math.min(4800, L.length - i), d = new Float32Array(n * 2);
        d.set(L.subarray(i, i + n), 0); d.set(R.subarray(i, i + n), n);
        const a = new AudioData({ format: 'f32-planar', sampleRate: RATE, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round((i / RATE) * 1e6), data: d });
        enc.encode(a); a.close();
        if (enc.encodeQueueSize > 40) await breathe();
        if (signal?.aborted) throw aborted();
      }
      await enc.flush(); enc.close();
      if (!broken && config && samples.length) return { rate: RATE, channels: 2, config, samples };
    } catch (e) { if (e.code === 'aborted') throw e; /* FFmpeg instead */ }
  }
  const f = await engine(), { adts } = await import('../../assets/savoffice/mp4.js');
  return adts(await f.toAac(wav(sound)));
}
function wav(a) {
  const n = a.length, b = new DataView(new ArrayBuffer(44 + n * 4)), s = (o, t) => [...t].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
  s(0, 'RIFF'); b.setUint32(4, 36 + n * 4, true); s(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 2, true); b.setUint32(24, RATE, true); b.setUint32(28, RATE * 4, true); b.setUint16(32, 4, true); b.setUint16(34, 16, true); s(36, 'data'); b.setUint32(40, n * 4, true);
  const L = a.getChannelData(0), R = a.getChannelData(a.numberOfChannels > 1 ? 1 : 0);
  for (let i = 0, o = 44; i < n; i++) for (const c of [L, R]) { b.setInt16(o, clamp(c[i], -1, 1) * 32767, true); o += 2; }
  return new Blob([b.buffer], { type: 'audio/wav' });
}

/**
 * The MP4. onStep(step, done 0–1): 'engine' (FFmpeg on its way, only where it is needed), 'pictures', 'sound'. Stopped by
 * `signal`. The pictures are drawn one by one at their exact moment, so a slow device takes longer but loses none.
 */
export async function exportMovie(reel, sound, { fps = 30, bitrate = 2.6e6, onStep = () => {}, signal } = {}) {
  const { mp4File, annexB } = await import('../../assets/savoffice/mp4.js');
  await loadFaces();
  const engine = async () => { const f = await import('../../assets/savoffice/ffmpeg.js'); await f.prepare((a, b) => onStep('engine', a / b)); return f; };
  const stop = () => { if (signal?.aborted) throw aborted(); };
  const { w, h, plan } = reel, c = canvas(w, h), g = c.getContext('2d', { alpha: false }), n = Math.max(1, Math.round(plan.total * fps));
  const frame = async (i, rate = fps) => { const t = i / rate; await reel.near(t, 1.5); await reel.seek(t); stop(); reel.draw(g, t); };
  let video = null;

  const cfg = await videoConfig(w, h, fps, bitrate);
  if (cfg) {
    const samples = [];
    let config = null, broken = null;
    const enc = new VideoEncoder({ output: (k, m) => { if (m?.decoderConfig?.description) config = copy(m.decoderConfig.description); samples.push({ data: bytesOf(k), key: k.type === 'key', t: Math.round((k.timestamp * fps) / 1e6) }); }, error: (e) => { broken = e; } });
    try {
      enc.configure(cfg);
      for (let i = 0; i < n && !broken; i++) {
        await frame(i);
        const f = new VideoFrame(c, { timestamp: Math.round((i * 1e6) / fps), duration: Math.round(1e6 / fps) });
        enc.encode(f, { keyFrame: i % (fps * 2) === 0 }); f.close();
        onStep('pictures', i / n);
        while (enc.encodeQueueSize > 8 && !broken) await new Promise((r) => setTimeout(r, 4));
        if (i % 3 === 0) await breathe();
      }
      if (!broken) await enc.flush();
    } catch (e) { if (e.code === 'aborted') throw e; broken ||= e; } finally { if (enc.state !== 'closed') enc.close(); }
    if (!broken && config && samples.length === n) video = { width: w, height: h, fps, config, samples };
    else console.warn('SavPhotos: this browser could not encode the video', broken);
  }
  if (!video) { // FFmpeg, two seconds at a time (the pictures as JPEG do not all fit in its memory); a smaller picture and fewer of them, or it would take many minutes
    const f = await engine(), all = { config: null, samples: [] }, rate = 24, many = Math.max(1, Math.round(plan.total * rate));
    const k = Math.min(1, 540 / Math.min(w, h)), small = canvas(Math.round((w * k) / 2) * 2, Math.round((h * k) / 2) * 2), sg = small.getContext('2d', { alpha: false });
    sg.imageSmoothingQuality = 'high';
    for (let i = 0; i < many;) {
      const part = [];
      for (const to = Math.min(many, i + rate * 2); i < to; i++) { await frame(i, rate); sg.drawImage(c, 0, 0, small.width, small.height); part.push(await new Promise((ok, no) => small.toBlob((b) => (b ? ok(b) : no(new Error('frame'))), 'image/jpeg', 0.9))); onStep('pictures', i / many); }
      const one = annexB(await f.toH264(part, { fps: rate, crf: 23 }));
      stop();
      all.config ??= one.config; all.samples.push(...one.samples);
    }
    all.samples.forEach((s, i) => { s.t = i; });
    video = { width: small.width, height: small.height, fps: rate, ...all };
  }
  stop();
  onStep('sound', 0);
  const audio = sound ? await soundTrack(sound, signal, engine) : null;
  stop();
  return { blob: mp4File({ video, audio }), width: video.width, height: video.height };
}
