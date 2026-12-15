/**
 * Cropping a picture: a frame over it, moved and resized with the mouse, a finger or the keyboard (arrows move it, Shift+arrows
 * resize it), free or with a fixed shape. The result is a new picture (the original stays among the pictures of the document,
 * so Undo brings it back).
 */
import { dialog, h, segmented } from './ui.js';
import { t } from './i18n.js';

const RATIOS = [['free', '=' + t('crop_free')], ['orig', '=' + t('crop_orig')], ['1', '=1:1'], ['4/3', '=4:3'], ['3/2', '=3:2'], ['16/9', '=16:9']];

/** src: the address of the picture. Resolves to the cropped picture (Blob), or null when nothing changes. */
export async function cropDialog(src) {
  const blob = await (await fetch(src, { credentials: 'same-origin' })).blob();
  const bmp = await createImageBitmap(blob);
  const W = bmp.width, H = bmp.height;
  let box = { x: 0, y: 0, w: W, h: H }, ratio = null;

  const img = h('img.crop-img', { src: URL.createObjectURL(blob), alt: '', draggable: false });
  const frame = h('div.crop-box', { tabindex: 0, role: 'group', 'aria-label': t('crop_hint') }, ...['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].map((k) => h('span.crop-h', { 'data-k': k })));
  const stage = h('div.crop-stage', img, frame);
  const size = h('span.muted.crop-size');
  const paint = () => {
    const k = img.clientWidth / W || 0;
    Object.assign(frame.style, { left: box.x * k + 'px', top: box.y * k + 'px', width: box.w * k + 'px', height: box.h * k + 'px' });
    size.textContent = `${Math.round(box.w)} × ${Math.round(box.h)} px`;
  };
  const fit = (b, keep) => { // inside the picture, at least 16 px, with the chosen shape
    let { x, y, w, h: hh } = b;
    w = Math.max(16, Math.min(W, w));
    hh = Math.max(16, Math.min(H, hh));
    if (ratio) {
      if (keep === 'h') w = hh * ratio; else hh = w / ratio;
      if (w > W) { w = W; hh = w / ratio; }
      if (hh > H) { hh = H; w = hh * ratio; }
    }
    x = Math.max(0, Math.min(W - w, x));
    y = Math.max(0, Math.min(H - hh, y));
    return { x, y, w, h: hh };
  };
  const setRatio = (v) => {
    ratio = v === 'free' ? null : v === 'orig' ? W / H : v.split('/').reduce((a, b) => a / b);
    if (!ratio) return paint();
    const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
    let w = box.w, hh = w / ratio;
    if (hh > box.h) { hh = box.h; w = hh * ratio; }
    box = fit({ x: cx - w / 2, y: cy - hh / 2, w, h: hh });
    paint();
  };

  // dragging: the frame moves, a handle resizes it (the opposite corner stays)
  frame.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    frame.focus({ preventScroll: true });
    frame.setPointerCapture(e.pointerId);
    const k = e.target.dataset?.k || 'move', k0 = img.clientWidth / W, sx = e.clientX, sy = e.clientY, b0 = { ...box };
    frame.onpointermove = (ev) => {
      const dx = (ev.clientX - sx) / k0, dy = (ev.clientY - sy) / k0;
      if (k === 'move') { box = fit({ ...b0, x: b0.x + dx, y: b0.y + dy }); return paint(); }
      let { x, y, w, h: hh } = b0;
      if (k.includes('e')) w = Math.min(W - x, b0.w + dx);
      if (k.includes('s')) hh = Math.min(H - y, b0.h + dy);
      if (k.includes('w')) { const nx = Math.max(0, Math.min(b0.x + b0.w - 16, b0.x + dx)); w = b0.x + b0.w - nx; x = nx; }
      if (k.includes('n')) { const ny = Math.max(0, Math.min(b0.y + b0.h - 16, b0.y + dy)); hh = b0.y + b0.h - ny; y = ny; }
      if (ratio) { // the shape stays: the side moved most decides, the corner opposite the handle stays put
        const byH = k === 'n' || k === 's' || (k.length === 2 && Math.abs(dy) * ratio > Math.abs(dx));
        if (byH) w = hh * ratio; else hh = w / ratio;
        if (k.includes('w')) x = b0.x + b0.w - w;
        if (k.includes('n')) y = b0.y + b0.h - hh;
        if (k === 'n' || k === 's') x = b0.x + (b0.w - w) / 2;
        if (k === 'e' || k === 'w') y = b0.y + (b0.h - hh) / 2;
        if (x < 0 || y < 0 || x + w > W + 0.5 || y + hh > H + 0.5) return;
      }
      box = { x, y, w: Math.max(16, w), h: Math.max(16, hh) };
      paint();
    };
    frame.onpointerup = frame.onpointercancel = () => { frame.onpointermove = frame.onpointerup = frame.onpointercancel = null; };
  });
  frame.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!d) return;
    e.preventDefault();
    e.stopPropagation();
    const step = Math.max(1, Math.round(Math.max(W, H) / (e.altKey ? 400 : 60)));
    box = e.shiftKey ? fit({ ...box, w: box.w + d[0] * step, h: box.h + d[1] * step }, d[1] ? 'h' : 'w') : fit({ ...box, x: box.x + d[0] * step, y: box.y + d[1] * step });
    paint();
  });

  const shape = segmented(t('crop_shape'), 'free', RATIOS.map(([v, l]) => [v, l, l.slice(1)]), setRatio, { show: true, class: 'crop-ratio' });
  let out = null;
  return new Promise((resolve) => {
    const d = dialog({
      title: t('crop'), width: '46rem', cls: 'crop-dlg',
      body: h('div.stack', stage, h('div.prow.wrap.crop-bar', shape, size), h('p.muted.hint', t('crop_hint'))),
      actions: [
        { label: t('crop_reset'), icon: 'rotate-ccw', run: () => { box = { x: 0, y: 0, w: W, h: H }; ratio = null; shape.value = 'free'; paint(); return false; } },
        { label: t('cancel') },
        { label: t('crop'), icon: 'crop', primary: true, run: async () => {
          const b = { x: Math.round(box.x), y: Math.round(box.y), w: Math.round(box.w), h: Math.round(box.h) };
          if (b.x === 0 && b.y === 0 && b.w === W && b.h === H) return;
          const c = document.createElement('canvas');
          c.width = b.w;
          c.height = b.h;
          c.getContext('2d').drawImage(bmp, b.x, b.y, b.w, b.h, 0, 0, b.w, b.h);
          const jpeg = blob.type === 'image/jpeg';
          out = await new Promise((r) => c.toBlob(r, jpeg ? 'image/jpeg' : 'image/png', 0.92));
        } },
      ],
      onclose: () => { URL.revokeObjectURL(img.src); bmp.close?.(); resolve(out); },
    });
    const ro = new ResizeObserver(paint);
    ro.observe(img);
    d.addEventListener('sav-after-hide', () => ro.disconnect());
    img.decode?.().then(paint, paint);
  });
}
