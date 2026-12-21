/**
 * SavOffice — editing a picture, in this browser, the same in every app (SavPhotos, SavDrive…):
 *
 *   Adjust   brightness, contrast, highlights, shadows, saturation, warmth, tint, sharpness, vignette
 *   Filters  ready-made looks (vivid, warm, cool, faded, black and white, noir, sepia), over which Adjust still works
 *   Crop     free or with a ratio, rotate by quarter turns, mirror, flip, straighten (a few degrees, without empty corners)
 *   Draw     a pen, a highlighter and words written on the picture, in a colour and a size; they stay on the picture
 *            when it is turned or cropped afterwards
 *
 * Nothing leaves the device until it is saved. The app says where the picture is and takes the result:
 *
 *   import { canEditImage, editImage } from '../../assets/savoffice/photoedit.js';
 *   editImage({
 *     name, mime,                       the file as it is called and what it is
 *     open: () => fetch(…),             its bytes (a Response)
 *     save: async ({blob, name, replace, width, height, thumb, base}) => …,
 *                                       replace: over the original (asked first here), otherwise a copy called `name`;
 *                                       base: the revision of the file as it was opened (SavDrive X-SavDrive-Rev), to
 *                                       send with the save over it: refused (code 'changed') when somebody saved it
 *                                       meanwhile, then the window of conflict.js asks (keep both, replace, discard)
 *                                       version: false when the person chose not to keep the original as a version
 *                                       thumb(side) gives the small picture (a JPEG Blob) when the app keeps one
 *     canReplace,                       false: only a copy can be saved (default true)
 *     version: {on},                    over the original, the switch «Keep what it had as a version» (keepver.js),
 *                                       on: how it starts (the settings of the app); without it no switch
 *     errText: (e) => words,            the words of an error of the app (null: the general ones)
 *   });
 *
 * A JPEG keeps its details (date, camera, place: its Exif block, the orientation reset as the pixels are already turned);
 * a PNG stays a PNG, a WebP a WebP where the browser writes it; the others are saved as JPEG.
 */
import { ask, blobOf, el, say, win, words } from './editkit.js';
import { keepSwitch } from './keepver.js';
import { saveGuarded } from './conflict.js';

const tx = words({
  title: ['Edit the picture', 'Modifica l’immagine'], cancel: ['Cancel', 'Annulla'],
  adjust: ['Adjust', 'Regola'], filters: ['Filters', 'Filtri'], crop: ['Crop', 'Ritaglia'], crop_tip: ['Crop and rotate', 'Ritaglia e ruota'], draw: ['Draw', 'Disegna'], reset: ['Start again', 'Ricomincia'],
  b: ['Brightness', 'Luminosità'], c: ['Contrast', 'Contrasto'], hi: ['Highlights', 'Luci'], sh: ['Shadows', 'Ombre'], s: ['Saturation', 'Saturazione'], w: ['Warmth', 'Calore'], ti: ['Tint', 'Tinta'], sharp: ['Sharpness', 'Nitidezza'], vig: ['Vignette', 'Vignettatura'],
  f_none: ['Original', 'Originale'], f_vivid: ['Vivid', 'Vivido'], f_warm: ['Warm', 'Caldo'], f_cool: ['Cool', 'Freddo'], f_fade: ['Faded', 'Sbiadito'], f_mono: ['Black and white', 'Bianco e nero'], f_noir: ['Noir', 'Noir'], f_sepia: ['Sepia', 'Seppia'],
  left: ['Rotate left', 'Ruota a sinistra'], right: ['Rotate right', 'Ruota a destra'], mirror: ['Mirror', 'Specchia'], flip: ['Flip upside down', 'Capovolgi'], straight: ['Straighten', 'Raddrizza'],
  free: ['Free', 'Libero'], original: ['Original', 'Originale'],
  pen: ['Pen', 'Penna'], marker: ['Highlighter', 'Evidenziatore'], text: ['Text', 'Testo'], colour: ['Colour', 'Colore'], other: ['Another colour', 'Un altro colore'], size: ['Size', 'Dimensione'],
  undo: ['Undo the last one', 'Annulla l’ultimo'], clear: ['Remove all', 'Togli tutto'], words: ['Words to write', 'Testo da scrivere'], words_tip: ['Write the words, then touch the picture where they go: keep the finger down to move them.', 'Scrivi il testo, poi tocca l’immagine nel punto in cui va: tieni premuto per spostarlo.'],
  words_first: ['Write the words first', 'Scrivi prima il testo'],
  copy: ['Save as a copy', 'Salva una copia'], replace: ['Replace the original', 'Sostituisci l’originale'], suffix: ['edited', 'modificata'],
  replace_q: ['Replace the original?', 'Sostituire l’originale?'], replace_qt: ['The picture as it is now is replaced by the edited one. To have two files, save a copy.', 'L’immagine com’è ora viene sostituita da quella modificata. Per avere due file, salva una copia.'],
  nothing: ['Nothing changed yet', 'Non hai ancora modificato nulla'], cannot: ['This picture cannot be edited here.', 'Questa immagine non si può modificare qui.'],
  copied: ['Copy saved next to the original', 'Copia salvata accanto all’originale'], replaced: ['Picture replaced', 'Immagine sostituita'],
});

const PREVIEW = 1400; // the longest side of the picture drawn while editing
const MAX_AREA = 16e6; // the biggest picture saved (pixels): Safari on phones draws no larger canvas
const RATIOS = [['free', null], ['original', 0], ['1:1', 1], ['4:3', 4 / 3], ['3:2', 3 / 2], ['16:9', 16 / 9], ['9:16', 9 / 16]];
// [key, icon, lowest value]: the highest is always 100
const SLIDERS = [['b', 'bright', -100], ['c', 'contrast', -100], ['hi', 'high', -100], ['sh', 'shadow', -100], ['s', 'sat', -100], ['w', 'warm', -100], ['ti', 'tint', -100], ['sharp', 'sharp', 0], ['vig', 'vig', 0]];
// a look: what it adds to the sliders; mono: no colours; tone: the colour given to the greys; lift: how light black becomes
const FILTERS = { none: {}, vivid: { s: 38, c: 14 }, warm: { w: 42, s: 8 }, cool: { w: -42, s: 4 }, fade: { c: -22, b: 5, s: -20, lift: 24 }, mono: { mono: true }, noir: { mono: true, c: 40, b: -4 }, sepia: { mono: true, tone: [1.08, 0.95, 0.76], c: 6 } };
const INKS = ['#ffffff', '#111111', '#e5484d', '#f5a524', '#f7d038', '#30a46c', '#0091ff', '#8e4ec6'];
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

// only what the browser itself reads and writes back: not HEIC, TIFF, RAW, GIF or SVG
const EDITABLE = /^image\/(jpeg|png|webp|avif|bmp)$/;
export const canEditImage = (mime) => EDITABLE.test(mime || '');

const fresh = () => ({ rot: 0, flip: false, angle: 0, crop: { x: 0, y: 0, w: 1, h: 1 }, ratio: null, adj: Object.fromEntries(SLIDERS.map(([k]) => [k, 0])), filter: 'none', marks: [] });
const canvasOf = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, w), height: Math.max(1, h) });

// ---------------------------------------------------------------- the pixels

/** Sharper edges: each pixel against the four next to it. amount 0..1 */
function sharpen(img, amount) {
  const { data: d, width: w, height: h } = img, s = new Uint8ClampedArray(d), k = amount * 0.8, c = 1 + 4 * k, row = w * 4;
  for (let y = 1; y < h - 1; y++) {
    let i = y * row + 4;
    for (let x = 1; x < w - 1; x++, i += 4) {
      d[i] = s[i] * c - k * (s[i - 4] + s[i + 4] + s[i - row] + s[i + row]);
      d[i + 1] = s[i + 1] * c - k * (s[i - 3] + s[i + 5] + s[i + 1 - row] + s[i + 1 + row]);
      d[i + 2] = s[i + 2] * c - k * (s[i - 2] + s[i + 6] + s[i + 2 - row] + s[i + 2 + row]);
    }
  }
}

/** The light and the colours of a canvas: the look chosen plus the sliders, then sharpness and the dark corners. */
function tone(g, w, h, st) {
  const f = FILTERS[st.filter] || {}, a = st.adj;
  const v = (k) => Math.max(-100, Math.min(100, (a[k] || 0) + (f[k] || 0)));
  const b = v('b'), c = v('c'), hi = v('hi'), sh = v('sh'), s = v('s'), wm = v('w') * 0.3, ti = v('ti') * 0.25, mono = !!f.mono, lift = f.lift || 0, tn = f.tone || null;
  const sharp = Math.max(0, a.sharp || 0), vig = Math.max(0, a.vig || 0);
  const px = b || c || hi || sh || s || wm || ti || mono || lift || tn;
  if (px || sharp) {
    const img = g.getImageData(0, 0, w, h), d = img.data;
    if (px) {
      // brightness, contrast, highlights and shadows: one value per level (the darkest and the lightest levels stay)
      const lut = new Uint8ClampedArray(256), kb = 1 + b / 100, kc = 1 + c / 100;
      for (let i = 0; i < 256; i++) {
        let x = ((i * kb) - 128) * kc + 128;
        const t = Math.max(0, Math.min(1, x / 255));
        x += sh * 0.7 * (1 - t) * (1 - t) * Math.min(1, t * 5) + hi * 0.7 * t * t * Math.min(1, (1 - t) * 5);
        if (lift) x = lift + (x * (255 - lift)) / 255;
        lut[i] = x;
      }
      const ks = 1 + s / 100;
      for (let i = 0; i < d.length; i += 4) {
        let r = lut[d[i]], gr = lut[d[i + 1]], bl = lut[d[i + 2]];
        if (mono || ks !== 1) {
          const y = 0.299 * r + 0.587 * gr + 0.114 * bl;
          if (mono) { r = y; gr = y; bl = y; } else { r = y + (r - y) * ks; gr = y + (gr - y) * ks; bl = y + (bl - y) * ks; }
        }
        if (tn) { r *= tn[0]; gr *= tn[1]; bl *= tn[2]; }
        if (wm) { r += wm; bl -= wm; }
        if (ti) { gr -= ti; r += ti * 0.5; bl += ti * 0.5; }
        d[i] = r; d[i + 1] = gr; d[i + 2] = bl;
      }
    }
    if (sharp) sharpen(img, sharp / 100);
    g.putImageData(img, 0, 0);
  }
  if (vig) {
    const r = Math.hypot(w, h) / 2, gr = g.createRadialGradient(w / 2, h / 2, r * 0.45, w / 2, h / 2, r);
    gr.addColorStop(0, 'rgb(0 0 0 / 0)');
    gr.addColorStop(1, `rgb(0 0 0 / ${(vig / 100) * 0.8})`);
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  }
}

/**
 * Where each point of the source (sw × sh) goes in the frame: turned by quarter turns, mirrored, then straightened by a
 * few degrees and enlarged just enough to leave no empty corner. The frame is the source, or the source on its side.
 */
function frameOf(sw, sh, st) {
  const side = st.rot % 180 !== 0, fw = side ? sh : sw, fh = side ? sw : sh;
  const a = (st.angle * Math.PI) / 180, z = st.angle ? Math.abs(Math.cos(a)) + Math.max(fw / fh, fh / fw) * Math.abs(Math.sin(a)) : 1;
  const m = new DOMMatrix().translateSelf(fw / 2, fh / 2).rotateSelf(st.angle).scaleSelf(z * (st.flip ? -1 : 1), z).rotateSelf(st.rot).translateSelf(-sw / 2, -sh / 2);
  return { m, fw, fh };
}

/** How a mark made with the picture turned this way stands upright: undone when it is drawn in the space of the source */
const upright = (o) => new DOMMatrix().rotateSelf(o.angle).scaleSelf(o.flip ? -1 : 1, 1).rotateSelf(o.rot).inverse();

/** What was drawn and written, in the space of the source (m: source → canvas) */
function paint(g, m, sw, sh, marks) {
  const u = Math.max(sw, sh);
  for (const k of marks) {
    g.save();
    g.setTransform(m);
    if (k.t === 'text') {
      const o = upright(k.o), px = k.s * u;
      g.translate(k.x * sw, k.y * sh);
      g.transform(o.a, o.b, o.c, o.d, o.e, o.f);
      g.font = `600 ${px}px ${FONT}`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.shadowColor = 'rgb(0 0 0 / .45)'; g.shadowBlur = px * 0.12 * Math.hypot(m.a, m.b);
      g.fillStyle = k.c;
      String(k.text).split('\n').forEach((line, i, all) => g.fillText(line, 0, (i - (all.length - 1) / 2) * px * 1.2));
    } else if (k.p.length) {
      g.lineCap = 'round'; g.lineJoin = 'round';
      g.strokeStyle = k.c;
      g.lineWidth = k.s * u;
      g.globalAlpha = k.t === 'marker' ? 0.42 : 1;
      g.beginPath();
      g.moveTo(k.p[0][0] * sw, k.p[0][1] * sh);
      if (k.p.length === 1) g.lineTo(k.p[0][0] * sw + 0.01, k.p[0][1] * sh);
      for (let i = 1; i < k.p.length; i++) g.lineTo(k.p[i][0] * sw, k.p[i][1] * sh);
      g.stroke();
    }
    g.restore();
  }
}

/** The picture turned, cropped (crop: 0..1 of the frame) and toned, at scale k: {c: the canvas, m: source → canvas, sw, sh} */
function develop(src, st, k = 1, whole = false) {
  const sw = Math.max(1, Math.round(src.width * k)), sh = Math.max(1, Math.round(src.height * k));
  const { m, fw, fh } = frameOf(sw, sh, st), cr = whole ? { x: 0, y: 0, w: 1, h: 1 } : st.crop;
  const x = Math.round(cr.x * fw), y = Math.round(cr.y * fh), w = Math.max(1, Math.round(cr.w * fw)), h = Math.max(1, Math.round(cr.h * fh));
  const c = canvasOf(w, h), g = c.getContext('2d', { willReadFrequently: true });
  const to = new DOMMatrix().translateSelf(-x, -y).multiplySelf(m);
  g.imageSmoothingQuality = 'high';
  g.setTransform(to);
  g.drawImage(src, 0, 0, sw, sh);
  g.setTransform(1, 0, 0, 1, 0, 0);
  tone(g, w, h, st);
  return { c, m: to, sw, sh };
}

/** The whole edit on a canvas */
function render(src, st, k = 1) {
  const d = develop(src, st, k);
  paint(d.c.getContext('2d'), d.m, d.sw, d.sh, st.marks);
  return d.c;
}

// ---------------------------------------------------------------- the details of a JPEG

/** The Exif block (APP1) of a JPEG, its orientation set to 1 and its small picture dropped; null when there is none */
function exifOf(buf) {
  const v = new DataView(buf);
  if (v.byteLength < 4 || v.getUint16(0) !== 0xffd8) return null;
  for (let p = 2; p + 4 <= v.byteLength;) {
    const m = v.getUint16(p), len = v.getUint16(p + 2);
    if ((m & 0xff00) !== 0xff00 || m === 0xffda) break;
    if (m === 0xffe1 && len > 14 && v.getUint32(p + 4) === 0x45786966) { // "Exif"
      const seg = new Uint8Array(buf.slice(p, p + 2 + len)), s = new DataView(seg.buffer), T = 10; // the TIFF header
      const le = s.getUint16(T) === 0x4949, u16 = (o) => s.getUint16(o, le), u32 = (o) => s.getUint32(o, le);
      try {
        const ifd = T + u32(T + 4), n = u16(ifd);
        for (let i = 0; i < n; i++) { const e = ifd + 2 + i * 12; if (u16(e) === 0x0112) s.setUint16(e + 8, 1, le); }
        s.setUint32(ifd + 2 + n * 12, 0, le); // no second directory: its small picture would show the picture as it was
      } catch { return null; }
      return seg;
    }
    p += 2 + len;
  }
  return null;
}

/** A JPEG with this Exif block in place of what the canvas wrote after the start */
async function withExif(jpeg, seg) {
  const b = new Uint8Array(await jpeg.arrayBuffer());
  let p = 2;
  while (p + 4 <= b.length && b[p] === 0xff && (b[p + 1] === 0xe0 || b[p + 1] === 0xe1)) p += 2 + ((b[p + 2] << 8) | b[p + 3]); // its JFIF block goes
  return new Blob([b.subarray(0, 2), seg, b.subarray(p)], { type: 'image/jpeg' });
}

/** The small picture of a canvas, as the uploads make it */
function thumbOf(c, side = 480) {
  const k = Math.min(1, side / Math.max(c.width, c.height));
  const s = canvasOf(Math.round(c.width * k), Math.round(c.height * k));
  s.getContext('2d').drawImage(c, 0, 0, s.width, s.height);
  return blobOf(s, 'image/jpeg', 0.82);
}

// ---------------------------------------------------------------- the editor

export function editImage({ name, mime, open, save, canReplace = true, errText, version = null }) {
  let st = fresh(), src = null, small = null, bytes = null, tab = 'adjust', closed = false, rev = '';
  const pen = { tool: 'pen', colour: INKS[2], size: 30, text: '' };

  const view = el('canvas', { class: 'so-ed-canvas' });
  const cropBox = el('div', { class: 'so-ed-crop', hidden: true }, ['nw', 'ne', 'sw', 'se'].map((k) => el('span', { class: 'so-ed-h ' + k, 'data-h': k })));
  const pic = el('div', { class: 'so-ed-pic' }, view, cropBox);
  const stage = el('div', { class: 'so-ed-stage' }, pic, el('sav-spinner', { class: 'so-ed-spin' }));
  const tabs = el('div', { class: 'so-ed-tabs', role: 'tablist' }), tools = el('div', { class: 'so-ed-tools' });
  const d = win({
    title: tx('title'), cls: 'so-ed-photo', errText,
    body: [stage, tabs, tools],
    actions: [
      { label: tx('cancel') },
      canReplace ? { label: tx('replace'), icon: 'so-e-save', run: () => store(true) } : null,
      { label: tx('copy'), icon: 'so-e-copy', primary: true, run: () => store(false) },
    ].filter(Boolean),
    onclose: () => { closed = true; src?.close?.(); },
  });

  // ---------------------------------------------------------------- drawing
  let frame = 0, kept = null, keptKey = '', live = null;
  /** the picture without what is drawn on it is kept until something else changes: a line being drawn only adds itself */
  function draw() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      if (!small) return;
      const whole = tab === 'crop', key = JSON.stringify([st.rot, st.flip, st.angle, whole || st.crop, st.adj, st.filter]);
      if (key !== keptKey) { kept = develop(small, st, 1, whole); keptKey = key; }
      view.width = kept.c.width; view.height = kept.c.height;
      const g = view.getContext('2d');
      g.drawImage(kept.c, 0, 0);
      paint(g, kept.m, kept.sw, kept.sh, live ? [...st.marks, live] : st.marks);
      cropBox.hidden = !whole;
      pic.classList.toggle('draw', tab === 'draw');
      if (whole) placeBox();
    });
  }
  const placeBox = () => Object.assign(cropBox.style, { left: st.crop.x * 100 + '%', top: st.crop.y * 100 + '%', width: st.crop.w * 100 + '%', height: st.crop.h * 100 + '%' });

  // ---------------------------------------------------------------- the tools
  const range = (label, icon, value, min, max, step, oninput) => {
    const r = el('sav-range', { label, min, max, step, value, 'show-value': true });
    r.addEventListener('input', () => oninput(Number(r.value) || 0));
    return el('div', { class: 'so-ed-row' }, el('sav-icon', { name: 'so-e-' + icon }), r);
  };
  // (a plain title, not a sav-tooltip: the tools are drawn again at each choice, and a tooltip waiting to open would be gone)
  const tool = (icon, label, onclick, on = false) => el('sav-button', { icon: 'so-e-' + icon, label, title: label, square: true, size: 'md', appearance: on ? 'soft' : 'outline', variant: on ? 'primary' : 'neutral', 'aria-pressed': on ? 'true' : null, onclick });
  const turned = () => st.rot % 180 !== 0;
  // the shape of the frame as it is turned now (width / height)
  const aspect = () => (turned() ? src.height / src.width : src.width / src.height);
  // the ratio of a name (width / height); «original»: the one of the frame as it is turned now
  const ratioOf = (n) => { const r = RATIOS.find(([k]) => k === n)?.[1]; return r === 0 ? aspect() : r; };
  /** the biggest box of this ratio in the middle of the frame (r: width / height in pixels; null: the whole frame) */
  function boxFor(r) {
    if (r === null || r === undefined) return { x: 0, y: 0, w: 1, h: 1 };
    const a = aspect();
    let w = 1, hh = a / r;
    if (hh > 1) { hh = 1; w = r / a; }
    return { x: (1 - w) / 2, y: (1 - hh) / 2, w, h: hh };
  }
  // what is seen turns by a quarter: the box turns with it (a mirrored picture counts its turns the other way)
  function turn(by) {
    const c = st.crop;
    st.crop = by > 0 ? { x: 1 - c.y - c.h, y: c.x, w: c.h, h: c.w } : { x: c.y, y: 1 - c.x - c.w, w: c.h, h: c.w };
    st.rot = (st.rot + ((by > 0) !== st.flip ? 90 : 270)) % 360;
    if (st.ratio && st.ratio !== 'free') st.crop = boxFor(ratioOf(st.ratio));
    draw();
  }
  function mirror() { const c = st.crop; st.crop = { ...c, x: 1 - c.x - c.w }; st.flip = !st.flip; st.angle = -st.angle; drawTools(); draw(); }
  function flip() { const c = st.crop; st.crop = { ...c, y: 1 - c.y - c.h }; st.flip = !st.flip; st.rot = (st.rot + 180) % 360; st.angle = -st.angle; drawTools(); draw(); }

  /** the small pictures of the looks: the picture as it is turned and cropped now, without the sliders */
  function filterStrip() {
    const k = Math.min(1, 160 / Math.max(small.width, small.height)), tiny = canvasOf(Math.round(small.width * k), Math.round(small.height * k));
    tiny.getContext('2d').drawImage(small, 0, 0, tiny.width, tiny.height);
    return el('div', { class: 'so-ed-filters', role: 'group', 'aria-label': tx('filters') }, Object.keys(FILTERS).map((n) => {
      const c = develop(tiny, { ...st, adj: fresh().adj, filter: n }).c, side = Math.min(c.width, c.height), sq = canvasOf(side, side);
      sq.getContext('2d').drawImage(c, (c.width - side) / 2, (c.height - side) / 2, side, side, 0, 0, side, side);
      return el('button', { type: 'button', class: 'so-ed-filter', 'aria-pressed': String(st.filter === n), onclick: () => { st.filter = n; drawTools(); draw(); } }, sq, el('span', {}, tx('f_' + n)));
    }));
  }

  function drawTools() {
    const TABS = [['adjust', 'adjust'], ['filters', 'filters'], ['crop', 'crop'], ['draw', 'draw']];
    tabs.replaceChildren(...TABS.map(([id, ic]) => el('sav-button', { icon: 'so-e-' + ic, size: 'sm', title: tx(id === 'crop' ? 'crop_tip' : id), appearance: tab === id ? 'soft' : 'ghost', variant: tab === id ? 'primary' : 'neutral', role: 'tab', 'aria-selected': String(tab === id), 'data-on': tab === id ? '' : null,
      onclick: () => { tab = id; drawTools(); draw(); } }, el('span', { class: 'so-ed-lbl' }, tx(id)))),
    el('span', { class: 'so-ed-grow' }),
    el('sav-button', { icon: 'so-e-left', size: 'sm', appearance: 'ghost', variant: 'neutral', title: tx('reset'), onclick: () => { st = fresh(); drawTools(); draw(); } }, el('span', { class: 'so-ed-lbl' }, tx('reset'))));
    tools.classList.toggle('scroll', tab === 'adjust');
    if (!small) { tools.replaceChildren(); return; }
    if (tab === 'adjust') tools.replaceChildren(el('div', { class: 'so-ed-sliders' }, SLIDERS.map(([k, ic, min]) => range(tx(k), ic, st.adj[k], min, 100, 1, (v) => { st.adj[k] = v; draw(); }))));
    else if (tab === 'filters') tools.replaceChildren(filterStrip());
    else if (tab === 'crop') tools.replaceChildren(el('div', { class: 'so-ed-stack' },
      el('div', { class: 'so-ed-line apart' },
        el('div', { class: 'so-ed-line' }, tool('left', tx('left'), () => turn(-1)), tool('right', tx('right'), () => turn(1)), tool('mirror', tx('mirror'), () => mirror()), tool('flip', tx('flip'), () => flip())),
        el('div', { class: 'so-ed-line' }, RATIOS.map(([n]) => el('sav-button', { size: 'sm', appearance: (st.ratio || 'free') === n ? 'soft' : 'outline', variant: (st.ratio || 'free') === n ? 'primary' : 'neutral',
          onclick: () => { st.ratio = n; st.crop = boxFor(ratioOf(n)); drawTools(); draw(); } }, n === 'free' ? tx('free') : n === 'original' ? tx('original') : n)))),
      range(tx('straight'), 'straight', st.angle, -30, 30, 0.5, (v) => { st.angle = v; draw(); })));
    else {
      const set = (k, v) => { pen[k] = v; drawTools(); };
      const field = el('sav-input', { label: tx('words'), value: pen.text, maxlength: 120, size: 'sm' });
      field.addEventListener('input', () => { pen.text = field.value; });
      field.addEventListener('keydown', (e) => e.stopPropagation());
      // any other colour: the picker of SavComponents, only its swatch (the tools are not drawn again while it is open)
      const any = el('sav-color-picker', { class: 'so-ed-any', compact: true, picker: 'custom', size: 'sm', 'sheet-on-mobile': true, value: pen.colour, title: tx('other'), 'aria-label': tx('other'), 'data-on': INKS.includes(pen.colour) ? null : '' });
      for (const ev of ['input', 'change']) any.addEventListener(ev, () => {
        const v = String(any.value || '').toLowerCase();
        if (!/^#[0-9a-f]{6}$/.test(v)) return;
        pen.colour = v;
        any.toggleAttribute('data-on', !INKS.includes(v));
        any.parentNode?.querySelectorAll('.so-ed-ink').forEach((b) => b.setAttribute('aria-pressed', String(b.title === v)));
      });
      tools.replaceChildren(el('div', { class: 'so-ed-stack' },
        el('div', { class: 'so-ed-line apart' },
          el('div', { class: 'so-ed-line' }, tool('pen', tx('pen'), () => set('tool', 'pen'), pen.tool === 'pen'), tool('marker', tx('marker'), () => set('tool', 'marker'), pen.tool === 'marker'), tool('text', tx('text'), () => set('tool', 'text'), pen.tool === 'text')),
          el('div', { class: 'so-ed-inks', role: 'group', 'aria-label': tx('colour') }, INKS.map((c) => el('button', { type: 'button', class: 'so-ed-ink', style: `background:${c}`, title: c, 'aria-label': tx('colour') + ' ' + c, 'aria-pressed': String(pen.colour === c), onclick: () => set('colour', c) })), any),
          el('div', { class: 'so-ed-line so-ed-end' }, tool('undo', tx('undo'), () => { st.marks.pop(); draw(); }), tool('clear', tx('clear'), () => { st.marks = []; draw(); }))),
        el('div', { class: 'so-ed-sliders two' }, range(tx('size'), pen.tool === 'text' ? 'text' : pen.tool, pen.size, 1, 100, 1, (v) => { pen.size = v; }), pen.tool === 'text' ? field : null),
        pen.tool === 'text' ? el('p', { class: 'so-ed-note' }, el('sav-icon', { name: 'so-e-info' }), el('span', {}, tx('words_tip'))) : null));
    }
  }

  // ---------------------------------------------------------------- the crop box: dragged, or by its corners
  let drag = null;
  cropBox.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation();
    const r = view.getBoundingClientRect();
    drag = { hnd: e.target.dataset.h || 'move', x: e.clientX, y: e.clientY, W: r.width, H: r.height, c: { ...st.crop } };
    cropBox.setPointerCapture(e.pointerId);
  });
  cropBox.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = (e.clientX - drag.x) / drag.W, dy = (e.clientY - drag.y) / drag.H, c = { ...drag.c }, MIN = 0.06;
    if (drag.hnd === 'move') { c.x = Math.min(1 - c.w, Math.max(0, c.x + dx)); c.y = Math.min(1 - c.h, Math.max(0, c.y + dy)); }
    else {
      const l = drag.hnd.includes('w'), tp = drag.hnd.includes('n');
      let x0 = c.x, y0 = c.y, x1 = c.x + c.w, y1 = c.y + c.h;
      if (l) x0 = Math.min(x1 - MIN, Math.max(0, x0 + dx)); else x1 = Math.max(x0 + MIN, Math.min(1, x1 + dx));
      if (tp) y0 = Math.min(y1 - MIN, Math.max(0, y0 + dy)); else y1 = Math.max(y0 + MIN, Math.min(1, y1 + dy));
      // a ratio chosen: the height follows the width (and stays inside the frame)
      const ratio = st.ratio && st.ratio !== 'free' ? ratioOf(st.ratio) : null;
      if (ratio) {
        const want = ratio / aspect();
        let w = x1 - x0, hh = w / want;
        if (tp ? y1 - hh < 0 : y0 + hh > 1) { hh = tp ? y1 : 1 - y0; w = hh * want; if (l) x0 = x1 - w; else x1 = x0 + w; }
        if (tp) y0 = y1 - hh; else y1 = y0 + hh;
      }
      Object.assign(c, { x: x0, y: y0, w: x1 - x0, h: y1 - y0 });
    }
    st.crop = c;
    placeBox();
  });
  const stop = () => { drag = null; };
  cropBox.addEventListener('pointerup', stop);
  cropBox.addEventListener('pointercancel', stop);

  // ---------------------------------------------------------------- the pen, the highlighter and the words
  /** where the pointer is on the source (0..1 of its width and height) */
  function spot(e) {
    const r = view.getBoundingClientRect();
    const p = kept.m.inverse().transformPoint(new DOMPoint(((e.clientX - r.left) / r.width) * view.width, ((e.clientY - r.top) / r.height) * view.height));
    return [p.x / kept.sw, p.y / kept.sh];
  }
  pic.addEventListener('pointerdown', (e) => {
    if (tab !== 'draw' || !kept || e.button > 0) return;
    e.preventDefault();
    const [x, y] = spot(e);
    if (pen.tool === 'text') {
      const text = pen.text.trim();
      if (!text) { say(tx('words_first'), 'neutral'); tools.querySelector('sav-input')?.focus?.(); return; }
      live = { t: 'text', c: pen.colour, s: 0.018 + (pen.size / 100) * 0.13, x, y, text, o: { rot: st.rot, flip: st.flip, angle: st.angle } };
    } else live = { t: pen.tool, c: pen.colour, s: (0.002 + (pen.size / 100) * 0.028) * (pen.tool === 'marker' ? 3 : 1), p: [[x, y]] };
    pic.setPointerCapture(e.pointerId);
    draw();
  });
  pic.addEventListener('pointermove', (e) => {
    if (!live) return;
    const [x, y] = spot(e);
    if (live.t === 'text') { live.x = x; live.y = y; } else live.p.push([x, y]);
    draw();
  });
  const lift = () => { if (!live) return; st.marks.push(live); live = null; draw(); };
  pic.addEventListener('pointerup', lift);
  pic.addEventListener('pointercancel', lift);

  drawTools();

  // ---------------------------------------------------------------- the picture, read once
  (async () => {
    try {
      const res = await open();
      if (!res.ok) throw new Error('load');
      rev = res.headers?.get?.('X-SavDrive-Rev') || ''; // the content seen here: a save over it sends it back
      const blob = await res.blob();
      bytes = mime === 'image/jpeg' ? await blob.arrayBuffer() : null;
      src = await createImageBitmap(blob, { imageOrientation: 'from-image' });
    } catch {
      if (!closed) stage.replaceChildren(el('p', { class: 'so-ed-note' }, el('sav-icon', { name: 'so-e-info' }), el('span', {}, tx('cannot'))));
      return;
    }
    if (closed) { src.close?.(); return; }
    stage.querySelector('.so-ed-spin')?.remove();
    // the source at the size of the screen: what every change is drawn from
    const k = Math.min(1, PREVIEW / Math.max(src.width, src.height));
    small = canvasOf(Math.round(src.width * k), Math.round(src.height * k));
    small.getContext('2d').drawImage(src, 0, 0, small.width, small.height);
    drawTools();
    draw();
  })();

  // ---------------------------------------------------------------- saving
  async function store(replace) {
    if (!src) return false;
    if (JSON.stringify({ ...st, ratio: null }) === JSON.stringify(fresh())) { say(tx('nothing'), 'neutral'); return false; }
    const keep = replace && version ? keepSwitch(version.on !== false) : null;
    if (replace && !(await ask(tx('replace_q'), tx('replace_qt'), tx('replace'), keep?.el))) return false;
    // the whole picture, as big as a phone can draw it
    const f = frameOf(src.width, src.height, st), area = f.fw * f.fh * st.crop.w * st.crop.h, k = Math.min(1, Math.sqrt(MAX_AREA / area));
    const out = render(src, st, k);
    const want = mime === 'image/png' || mime === 'image/webp' ? mime : 'image/jpeg';
    let blob = await blobOf(out, want, 0.92);
    if (blob.type !== want) blob = await blobOf(out, 'image/jpeg', 0.92); // a browser that does not write WebP
    const seg = blob.type === 'image/jpeg' && bytes ? exifOf(bytes) : null;
    if (seg) blob = await withExif(blob, seg);
    const base = String(name).replace(/\.[^.]+$/, ''), ext = { 'image/png': '.png', 'image/webp': '.webp' }[blob.type] || '.jpg';
    const copyName = `${base} (${tx('suffix')})${ext}`;
    // somebody saved the picture meanwhile: asked (keep both, replace, discard); closed, the editor stays open
    const how = await saveGuarded(save, { blob, name: replace ? name : copyName, replace, version: keep ? keep.on() : undefined, base: replace && rev ? rev : undefined, width: out.width, height: out.height, thumb: (side) => thumbOf(out, side) }, { name, copyName, version });
    if (!how) return false;
    if (how !== 'discard') say(tx(how === 'replace' ? 'replaced' : 'copied'), 'success');
    return true;
  }
  return d;
}
