/**
 * SavConverter — presentations, inside the hidden page render/slides.html (base: the folder of SavPresentations). The page
 * that holds it calls window.cv (same origin). The importers and exporters are the ones of SavPresentations; their pictures
 * are kept only in the memory of this page (SavPresentations' local media in «guest» mode: nothing reaches its server).
 *
 *   cv.read(file, fmt)              pptx, ppt, odp, savpre → {title, meta, slides}
 *   cv.fromPictures(pics, title)    pictures [{w, h, blob}] (the pages of a PDF) → slides, one picture each as background
 *   cv.write(data, fmt, onProgress) {title, meta, slides} → a Blob: pdf, pptx, odp, savpre
 */
import { state } from '../../savpresentations/assets/core.js';
import { local, guest } from '../../savpresentations/assets/local.js';
import { unzip } from '../../savpresentations/assets/zip.js';
import { Deck, fixSlide } from '../../savpresentations/assets/model.js';
import { context, fontFaces } from '../../savpresentations/assets/themes.js';
import { mediaUrl } from '../../savpresentations/assets/render.js';

// the pictures of a presentation opened here are local (never uploaded) and only in memory
state.local = 'converter';
guest.on = true;
const style = document.createElement('style');
style.textContent = fontFaces();
document.head.append(style);

const rid = () => 'abcdefghijklmnopqrstuvwxyz'[Math.random() * 26 | 0] + Array.from(crypto.getRandomValues(new Uint8Array(9)), (b) => (b % 36).toString(36)).join('');
const typeOf = (name) => ({ jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', ogv: 'video/ogg' })[String(name).split('.').pop().toLowerCase()] || 'application/octet-stream';

/** A .savpre: its deck.json, its pictures kept in memory as local media (as SavPresentations does when it opens one here). */
async function readSavpre(z) {
  const j = JSON.parse(await z.text('deck.json'));
  if (j.app !== 'SavPresentations' || !Array.isArray(j.slides)) throw Object.assign(new Error('file'), { code: 'bad_file' });
  const map = {};
  for (const [src, name] of Object.entries(j.media || {})) {
    if (!/^[A-Za-z0-9._-]{1,80}$/.test(name)) continue;
    const b = await z.bytes('media/' + name).catch(() => null);
    if (!b) continue;
    const blob = new Blob([b], { type: typeOf(name) });
    let w = 0, h = 0;
    if (blob.type.startsWith('image/')) { const bmp = await createImageBitmap(blob).catch(() => null); w = bmp?.width || 0; h = bmp?.height || 0; bmp?.close?.(); }
    map[src] = (await local.putMedia(blob, { w, h, name, video: blob.type.startsWith('video/') })).src;
  }
  const slides = j.slides.map((s) => {
    const d = fixSlide(s.d);
    if (d.bg?.src) d.bg.src = map[d.bg.src] || '';
    for (const el of Object.values(d.els || {})) { if (el.src) el.src = map[el.src] || ''; if (el.poster) el.poster = map[el.poster] || ''; if (el.vid && map[el.vid]) el.vid = map[el.vid]; }
    return { sid: s.sid, pos: s.pos, d };
  });
  return { title: j.title, meta: j.meta, slides };
}

async function read(file, fmt) {
  const name = file.name || 'presentation.' + fmt;
  const head = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  if (fmt === 'ppt' || (head[0] === 0xd0 && head[1] === 0xcf)) return (await import('../../savpresentations/assets/import-ppt.js')).readPpt(new Uint8Array(await file.arrayBuffer()), name);
  const z = await unzip(file);
  if (z.names.includes('deck.json')) return readSavpre(z);
  if (z.names.includes('ppt/presentation.xml')) return (await import('../../savpresentations/assets/import-pptx.js')).readPptx(z, name);
  if (z.names.includes('content.xml')) return (await import('../../savpresentations/assets/import-odp.js')).readOdp(z, name);
  throw Object.assign(new Error('file'), { code: 'bad_file' });
}

/** Pictures (the pages of a PDF, drawn) as slides: the shape of the first one, each picture filling its slide. */
async function fromPictures(pics, title) {
  const first = pics[0] || { w: 1280, h: 720 };
  const r = first.w / first.h, id = Math.abs(r - 16 / 9) < 0.02 ? '16-9' : Math.abs(r - 4 / 3) < 0.02 ? '4-3' : 'custom';
  const H = 720, W = Math.max(200, Math.min(4000, Math.round(H * r)));
  const slides = [];
  for (let i = 0; i < pics.length; i++) {
    const p = pics[i], m = await local.putMedia(p.blob, { w: Math.round(p.w), h: Math.round(p.h), name: `page-${i + 1}.jpg` });
    slides.push({ sid: rid(), pos: i + 1, d: fixSlide({ bg: { t: 'i', src: m.src }, els: {} }) });
  }
  const meta = { format: { id, w: W, h: H }, theme: { id: 'paper', colors: {}, fonts: {} }, fonts: [], opts: { numbers: false, footer: '', tr: 'fade', download: true, copy: true, comments: true, loop: false, auto: 0 } };
  return { title, meta, slides };
}

/** The pictures used by the slides, as the exporters of PowerPoint and OpenDocument want them (PNG, JPEG or GIF). */
async function mediaOf(deck) {
  const srcs = new Set();
  for (const s of deck.order()) {
    if (s.d.bg?.src) srcs.add(s.d.bg.src);
    for (const el of Object.values(s.d.els || {})) { if (el.src) srcs.add(el.src); if (el.poster) srcs.add(el.poster); }
  }
  const out = new Map();
  for (const src of srcs) try {
    const url = mediaUrl(src);
    if (!url) continue;
    let blob = await (await fetch(url)).blob();
    if (blob.type.startsWith('video/')) continue;
    const img = new Image();
    img.src = URL.createObjectURL(blob);
    await img.decode().catch(() => new Promise((ok, no) => { if (img.complete && img.naturalWidth) ok(); else { img.onload = ok; img.onerror = no; } }));
    if (!/image\/(png|jpeg|gif)/.test(blob.type)) { const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0); blob = await new Promise((r) => c.toBlob(r, 'image/png')); }
    out.set(src, { name: rid() + '.' + (blob.type.split('/')[1] || 'png'), blob, w: img.naturalWidth, h: img.naturalHeight, img });
  } catch { /* a picture that cannot be read leaves its place empty */ }
  return out;
}

async function write(data, fmt, onProgress) {
  const meta = JSON.parse(JSON.stringify(data.meta || {}));
  meta.theme ||= { id: 'paper', colors: {}, fonts: {} };
  meta.format ||= { id: '16-9', w: 1280, h: 720 };
  const deck = new Deck({ uid: 'converter', title: data.title || '', meta, slides: data.slides || [], status: 'active' }, 'owner');
  const ctx = context(deck.meta);
  await document.fonts.ready.catch(() => {});
  if (fmt === 'pdf') return (await import('../../savpresentations/assets/export-pdf.js')).exportPdf(deck, ctx, { onProgress: (a, b) => onProgress?.(b ? a / b : a), onlyVisible: true });
  if (fmt === 'pptx') return (await import('../../savpresentations/assets/export-pptx.js')).exportPptx(deck, ctx, await mediaOf(deck));
  if (fmt === 'odp') return (await import('../../savpresentations/assets/export-odp.js')).exportOdp(deck, ctx, await mediaOf(deck));
  if (fmt === 'savpre') return (await import('../../savpresentations/assets/files.js')).makeSavpre(deck);
  throw Object.assign(new Error('format'), { code: 'no_route' });
}

/** What this page keeps in memory goes when a conversion is over. */
function forget() {
  for (const [id] of guest.media) guest.media.delete(id);
}

window.cv = { read, fromPictures, write, forget, ready: true };
window.dispatchEvent(new Event('cv-ready'));
