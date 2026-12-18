/**
 * The photos of a page: made smaller in this browser (2048 px on the longer side, and a copy of 360 px for the lists), as
 * JPEG, then encrypted with the key of the photos (vault.js) and sent. HEIC and TIFF pictures are read by the decoders of
 * SavOffice (../../assets/savoffice/decode.js). They are shown opened in this browser, never in clear on the server.
 */
import { h, icon, toast, fail, dialog, btn } from './ui.js';
import { t } from './i18n.js';
import { photoUrl, sendPhoto } from './vault.js';

const BIG = 2048, SMALL = 360;

/** A picture of the device as an image the canvas can draw (HEIC and TIFF through the decoders of SavOffice). */
async function bitmapOf(file) {
  try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { /* not a picture the browser reads */ }
  const { canDecode, decodeJpeg } = await import('../../assets/savoffice/decode.js');
  if (!canDecode(file.type, file.name)) throw Object.assign(new Error(), { code: 'photo_kind' });
  return createImageBitmap(await decodeJpeg(file, file.type, file.name, BIG, 0.9));
}
/** The picture drawn at most side px wide or high, as JPEG bytes. */
async function jpeg(bmp, side, q) {
  const k = Math.min(1, side / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * k)), hh = Math.max(1, Math.round(bmp.height * k));
  const c = document.createElement('canvas');
  c.width = w; c.height = hh;
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, hh);
  g.drawImage(bmp, 0, 0, w, hh);
  const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', q));
  return { bytes: new Uint8Array(await blob.arrayBuffer()), w, h: hh };
}
/** One file of the device, made smaller, encrypted and sent for the page item: {uid, w, h}. */
export async function addPhoto(item, file) {
  const bmp = await bitmapOf(file);
  try {
    const big = await jpeg(bmp, BIG, 0.84), small = await jpeg(bmp, SMALL, 0.74);
    return await sendPhoto(item, big.bytes, small.bytes, big.w, big.h);
  } finally { bmp.close?.(); }
}
/** Files chosen on the device (pictures only). */
export function chooseFiles(multiple = true) {
  return new Promise((res) => {
    const i = h('input', { type: 'file', accept: 'image/*,.heic,.heif,.tif,.tiff', multiple: multiple || null, style: 'display:none' });
    i.addEventListener('change', () => { res([...(i.files || [])]); i.remove(); });
    i.addEventListener('cancel', () => { res([]); i.remove(); });
    document.body.append(i);
    i.click();
  });
}

/** A small photo, opened when it comes into view. */
export function thumb(p, o = {}) {
  const img = h('img', { alt: o.alt || t('photo'), loading: 'lazy', decoding: 'async', width: o.size || 96, height: o.size || 96 });
  const box = h(o.button ? 'button.thumb' : 'span.thumb', { type: o.button ? 'button' : null, 'aria-label': o.button ? t('photo_open') : null, style: p.w && p.h ? `--ar:${p.w}/${p.h}` : null }, img);
  const go = () => photoUrl(p.uid, 'thumb').then((u) => { img.src = u; box.classList.add('ready'); }).catch(() => { box.classList.add('broken'); box.replaceChildren(icon('image-off')); });
  if ('IntersectionObserver' in window) { const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); go(); } }, { rootMargin: '200px' }); requestAnimationFrame(() => io.observe(box)); } else go();
  return box;
}

/** The photos of a page, one at a time, as big as the screen allows: arrows to go from one to the next. */
export function viewer(list, at = 0) {
  let i = at;
  const img = h('img.vimg', { alt: '' });
  const count = h('span.vcount');
  const show = async () => {
    count.textContent = list.length > 1 ? `${i + 1} / ${list.length}` : '';
    img.removeAttribute('src');
    img.classList.add('loading');
    try { img.src = await photoUrl(list[i].uid, 'full'); } catch (e) { fail(e); }
    img.classList.remove('loading');
  };
  const step = (n) => { i = (i + n + list.length) % list.length; show(); };
  const nav = list.length > 1 ? [btn('', { icon: 'chevron-left', label: t('previous'), appearance: 'ghost', class: 'vprev', onclick: () => step(-1) }), btn('', { icon: 'chevron-right', label: t('next'), appearance: 'ghost', class: 'vnext', onclick: () => step(1) })] : [];
  const d = dialog({ title: t('photos'), width: '64rem', cls: 'viewer', body: h('div.vbox', img, nav, count), actions: [{ label: t('close') }] });
  d.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); });
  show();
}

/** Files dropped or chosen, sent one after the other; each one done calls added(photo). */
export async function sendAll(item, files, room, added) {
  const pics = files.filter((f) => /^image\//.test(f.type) || /\.(heic|heif|tiff?)$/i.test(f.name));
  if (!pics.length) return;
  if (pics.length > room) toast(t('photos_room', { n: room }), 'neutral');
  for (const f of pics.slice(0, Math.max(0, room))) {
    try { added(await addPhoto(item, f)); } catch (e) { fail(e); if (e.code === 'dy_space' || e.code === 'dy_photos_full') break; }
  }
}
