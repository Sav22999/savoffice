/** Files: downloads (PDF, PPTX, PPT, ODP, SAVPRE, pictures) and opening of SAVPRE, PPTX, ODP and PPT files. */
import { state, api, get, h, icon, btn, tile, go, oops, ok, toast, dialog, saveBlob, fileName, uploadPicture, uploadVideo, uid } from './core.js';
import { t } from './i18n.js';
import { zip, unzip } from './zip.js';
import { Deck, fixSlide } from './model.js';
import { context } from './themes.js';
import { mediaUrl } from './render.js';

const usedMedia = (deck) => { const s = new Set(); for (const sl of deck.order()) { if (sl.d.bg?.t === 'i') s.add(sl.d.bg.src); for (const el of Object.values(sl.d.els)) { if (el.src) s.add(el.src); if (el.poster) s.add(el.poster); } } return [...s].filter((x) => x.startsWith('m:') || x.startsWith('l:')); };

/** The pictures of a presentation: src -> {name, blob, w, h, img}. WebP becomes PNG for the programs that do not read it. */
async function loadMedia(deck, convert = true) {
  const out = new Map();
  for (const src of usedMedia(deck)) try {
    let blob = await (await fetch(mediaUrl(src))).blob();
    const img = new Image();
    img.src = URL.createObjectURL(blob);
    await img.decode().catch(() => new Promise((ok, no) => { if (img.complete && img.naturalWidth) ok(); else { img.onload = ok; img.onerror = no; } })); // Safari: decode() of an SVG can fail though it loads
    if (convert && !/image\/(png|jpeg|gif)/.test(blob.type)) { const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0); blob = await new Promise((r) => c.toBlob(r, 'image/png')); }
    out.set(src, { name: src.slice(2) + '.' + (blob.type.split('/')[1] || 'png'), blob, w: img.naturalWidth, h: img.naturalHeight, img });
  } catch { /* a missing picture leaves its place empty */ }
  return out;
}

/** A guest starts (SavOffice.guest): a new presentation from a template, only in memory while the page is open. */
export async function guestNew(meta, slides, title) {
  const L = await import('./local.js'), id = L.newId(), now = new Date().toISOString();
  L.guest.decks.set(id, { id, title: title || t('untitled'), meta, slides, guest: true, created: now, updated: now });
  go('?g=' + id);
}

/** The app's own file: a ZIP with deck.json and the pictures, so it opens elsewhere and without a connection. */
export async function makeSavpre(deck) {
  const media = await loadMedia(deck, false);
  const videos = new Map(), ext = { 'video/quicktime': 'mov', 'video/webm': 'webm', 'video/ogg': 'ogv' };
  for (const sl of deck.order()) for (const el of Object.values(sl.d.els)) if (el.t === 'video' && el.vid?.startsWith('m:') && !videos.has(el.vid)) try { const r = await fetch(mediaUrl(el.vid)); if (!r.ok) continue; const blob = await r.blob(); videos.set(el.vid, { name: el.vid.slice(2) + '.' + (ext[blob.type] || 'mp4'), blob }); } catch { /* left out */ }
  const json = { app: 'SavPresentations', version: 1, title: deck.title, meta: deck.meta, slides: deck.order().map((s) => ({ sid: s.sid, pos: s.pos, d: s.d })), media: Object.fromEntries([...media, ...videos].map(([src, m]) => [src, m.name])) };
  return zip([['mimetype', 'application/vnd.savpresentations', { store: true }], ['deck.json', JSON.stringify(json)], ...[...media.values(), ...videos.values()].map((m) => ['media/' + m.name, m.blob])], 'application/vnd.savpresentations');
}

export async function build(deck, ctx, kind, onProgress) {
  if (kind === 'pdf') return (await import('./export-pdf.js')).exportPdf(deck, ctx, { onProgress });
  if (kind === 'pptx') return (await import('./export-pptx.js')).exportPptx(deck, ctx, await loadMedia(deck));
  // a .ppt carries the presentation too: SavPresentations opens its own file as it was (import-ppt.js)
  if (kind === 'ppt') return (await import('./export-ppt.js')).exportPpt(deck, ctx, await loadMedia(deck), { app: 'SavPresentations', version: 1, title: deck.title, meta: deck.meta, slides: deck.order().map((s) => ({ sid: s.sid, pos: s.pos, d: s.d })) });
  if (kind === 'odp') return (await import('./export-odp.js')).exportOdp(deck, ctx, await loadMedia(deck));
  return makeSavpre(deck);
}

export function downloadMenu(ed) {
  let dlg;
  const card = (kind, ic, label) => { const b = tile(label, async () => {
    if (b.classList.contains('busy')) return;
    b.classList.add('busy');
    try { const out = await build(ed.deck, ed.ctx, kind, () => {}); await saveBlob(out, fileName(ed.deck.title, kind)); dlg.close(true); if (kind === 'pdf' && window.SavOffice?.pdfMade) window.SavOffice.pdfMade(out, fileName(ed.deck.title, kind)); else ok(t('downloaded')); } catch (x) { oops(x); } // a PDF: «Open in SavPdfs»
    b.classList.remove('busy');
  }, { class: 'dl' }, icon(ic), h('b', label), h('small', t('dl_' + kind))); return b; };
  return dialog(t('download'), h('div.dls', card('pdf', 'file-text', 'PDF'), card('pptx', 'presentation', 'PowerPoint (.pptx)'), card('ppt', 'history', 'PowerPoint 97–2003 (.ppt)'), card('odp', 'file-chart-column', 'OpenDocument (.odp)'), card('savpre', 'file-box', 'SavPresentations (.savpre)')), [], { width: '34rem', ref: (d) => (dlg = d) });
}

/** Download from the home, without opening the presentation. */
export async function downloadAs(deckUid) {
  try { const r = await get('deck.get', { d: deckUid }), deck = new Deck(r.deck, r.role); downloadMenu({ deck, ctx: context(deck.meta) }); } catch (e) { oops(e); }
}

/** here: kept in this browser (a local presentation) instead of the account; 'guest': a presentation of a guest (no account,
 *  SavOffice.guest), only in memory while the page is open. */
export async function openFile(file, folder = 0, here = false) {
  state.local = here ? 'new' : ''; // into the account: its pictures too, whatever was open before
  const L = here === 'guest' ? await import('./local.js') : null;
  if (L) L.guest.on = true; // its pictures stay in memory too
  const close = busyBox(t('opening', { name: file.name }));
  try {
    // PowerPoint 97-2003 is not a ZIP: its container comes first
    const head = new Uint8Array(await file.slice(0, 8).arrayBuffer());
    const z = head[0] === 0xd0 && head[1] === 0xcf ? null : await unzip(file);
    const data = !z ? await (await import('./import-ppt.js')).readPpt(new Uint8Array(await file.arrayBuffer()), file.name)
      : z.names.includes('deck.json') ? await readSavpre(z) : z.names.includes('ppt/presentation.xml') ? await (await import('./import-pptx.js')).readPptx(z, file.name)
      : z.names.includes('content.xml') ? await (await import('./import-odp.js')).readOdp(z, file.name) : null;
    if (!data) throw new Error('unknown file');
    const title = data.title || file.name.replace(/\.[^.]+$/, '');
    if (L) { const id = L.newId(); L.guest.decks.set(id, { id, title, meta: data.meta, slides: data.slides, guest: true, created: new Date().toISOString(), updated: new Date().toISOString() }); state.local = ''; close(); return go('?g=' + id); }
    if (here) { const L = await import('./local.js'), id = L.newId(); await L.local.save({ id, title, meta: data.meta, slides: data.slides, created: new Date().toISOString() }); state.local = ''; close(); return go('?l=' + id); }
    const r = await api('deck.create', { title, folder, meta: data.meta, slides: data.slides });
    close();
    go('?d=' + r.uid);
  } catch (e) { state.local = ''; if (L) L.guest.on = false; close(); if (e.code) oops(e); else { console.error(e); toast(t('err_file'), 'danger'); } }
}
function busyBox(text) {
  let dlg;
  dialog('', h('div.center', h('sav-spinner'), h('p', text)), [], { persistent: true, width: '22rem', ref: (d) => { dlg = d; d.setAttribute('no-header', ''); } });
  return () => dlg.close();
}

async function readSavpre(z) {
  const j = JSON.parse(await z.text('deck.json'));
  if (j.app !== 'SavPresentations' || !Array.isArray(j.slides)) return null;
  // the pictures become pictures of who opens the file
  const map = {};
  for (const [src, name] of Object.entries(j.media || {})) {
    const b = /^[a-f0-9]{32}\.[a-z0-9]{3,4}$/.test(name) && (await z.bytes('media/' + name));
    const vid = /\.(mp4|mov|webm|ogv)$/.test(name);
    if (b && vid) try { map[src] = (await uploadVideo(new File([b], name, { type: 'video/mp4' }))).src; } catch (e) { oops(e); }
    else if (b) map[src] = (await uploadPicture(new File([b], name, { type: 'image/' + name.split('.').pop().replace('jpg', 'jpeg') }))).src;
  }
  const slides = j.slides.map((s) => { const d = fixSlide(s.d); if (d.bg?.src) d.bg.src = map[d.bg.src] || ''; for (const el of Object.values(d.els)) { if (el.src) el.src = map[el.src] || ''; if (el.poster) el.poster = map[el.poster] || ''; if (el.vid?.startsWith('m:')) el.vid = map[el.vid] || ''; } return { sid: s.sid, pos: s.pos, d }; });
  return { title: j.title, meta: j.meta, slides };
}
