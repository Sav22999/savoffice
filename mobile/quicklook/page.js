/*
 * SavOffice — what the Quick Look extensions of SavOffice show (iPhone, iPad, Mac): the file, drawn by the same module as the
 * previews of SavDrive (assets/savoffice/preview.js). The extension answers at savoffice-preview://app/: this page and the
 * modules from its own bundle, the file at quicklook/file. Nothing comes from the network and nothing leaves the device.
 *   page.html?name=Report.savdoc&lang=it          the preview (the file: quicklook/file)
 *   thumb.html?thumb=1&lang=it                    the small pictures: drawThumb(name, id) for each (quicklook/file?id=…)
 * What happens is said with webkit.messageHandlers.drawn: {ready}, {ok, height, why, id}.
 */
import { previewKit, foreignFrom, READS, ext } from '../assets/savoffice/preview.js';

const q = new URLSearchParams(location.search), name = q.get('name') || '', lang = q.get('lang') === 'it' ? 'it' : 'en', thumb = q.has('thumb');
document.documentElement.lang = lang;
if (thumb) document.documentElement.className = 'thumb sav-theme-light';

/** h('div.a.b', {attr, onclick}, ...children), as in the ui.js of the apps. */
function h(sel, ...kids) {
  const [tag, ...cls] = sel.split('.'), n = document.createElement(tag || 'div');
  if (cls.length) n.className = cls.join(' ');
  if (kids[0] && typeof kids[0] === 'object' && !(kids[0] instanceof Node) && !Array.isArray(kids[0])) {
    for (const [k, v] of Object.entries(kids.shift())) {
      if (v === null || v === undefined || v === false) continue;
      if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
      else if (k === 'html') n.innerHTML = v;
      else if (k === 'class') n.className += ' ' + v;
      else n.setAttribute(k, v === true ? '' : v);
    }
  }
  n.append(...kids.flat(5).filter((x) => x !== null && x !== undefined && x !== false));
  return n;
}
const put = (box, ...kids) => { box.replaceChildren(...kids.flat(5).filter((x) => x !== null && x !== undefined && x !== false)); return box; };
const icon = (n, attrs = {}) => h('sav-icon', { name: n, ...attrs });

const stage = document.getElementById('stage'), kit = previewKit({ h, icon, put }, { lang: () => lang });
/** The styles still on their way (a view brings its own). */
const sheets = (root) => [...root.querySelectorAll('link[rel="stylesheet"]')].filter((l) => !l.sheet).map((l) => new Promise((ok) => { l.addEventListener('load', ok); l.addEventListener('error', ok); }));
const settled = async () => {
  await Promise.race([Promise.all([...sheets(document), ...[...stage.querySelectorAll('*')].flatMap((n) => (n.shadowRoot ? sheets(n.shadowRoot) : []))]), new Promise((r) => setTimeout(r, 4000))]);
  await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 3000))]);
  await Promise.all([...stage.querySelectorAll('img')].map((i) => i.decode?.().catch(() => {})));
  // a page nobody sees yet (Quick Look shows it when it says it is drawn) never gets a frame
  await Promise.race([new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))), new Promise((r) => setTimeout(r, 120))]);
};
/** The first page of a PDF (a .savpdf, a notebook), as a picture. */
async function firstPage(blob) {
  const L = await import('../savpdfs/vendor/pdf.min.mjs');
  L.GlobalWorkerOptions.workerSrc = new URL('../savpdfs/vendor/pdf.worker.min.mjs', import.meta.url).href;
  const doc = await L.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise, page = await doc.getPage(1);
  const c = document.createElement('canvas'), viewport = page.getViewport({ scale: (innerWidth * Math.min(devicePixelRatio || 1, 2)) / page.getViewport({ scale: 1 }).width });
  c.width = viewport.width; c.height = viewport.height;
  await page.render({ intent: 'print', canvasContext: c.getContext('2d'), viewport }).promise;
  return c;
}
/** The pages of a PDF are drawn a moment after its frame. */
const pdfDrawn = async () => { for (let n = 0; n < 60 && stage.querySelector('.so-pv') && !stage.querySelector('.so-pv canvas'); n++) await new Promise((ok) => setTimeout(ok, 100)); };
const say = (m) => { if (m.ok !== undefined) document.documentElement.dataset.drawn = m.ok ? '1' : '0'; window.webkit?.messageHandlers?.drawn?.postMessage({ height: Math.ceil(stage.getBoundingClientRect().height), ...m }); };

if (thumb) {
  let last = '';
  /** The small picture of a file: the extension calls it for each file of a folder, one after the other. */
  window.drawThumb = async (name, id) => {
    try {
      const blob = await (await fetch('file?id=' + id)).blob(), kind = READS[ext(name)];
      const read = /^(drawing|score|savpdf)$/.test(kind) ? await foreignFrom(blob, name) : null;
      URL.revokeObjectURL(last);
      const v = read?._as === 'pdf' ? await firstPage(read.blob) : read?._as === 'picture' ? h('img', { src: (last = URL.createObjectURL(read.blob)), alt: '' })
        : await kit.contentView({ name, size: blob.size, mime: '' }, false, { blob: async () => blob });
      if (!v) throw new Error('nothing to draw');
      put(stage, v);
      await settled();
      say({ id, ok: true });
    } catch (e) { say({ id, ok: false, why: String(e?.stack || e) }); }
  };
  say({ ready: true });
  if (q.has('name')) window.drawThumb(name, '');
} else {
  try {
    const blob = await (await fetch('file')).blob();
    await kit.show(stage, { name, size: blob.size, mime: '' }, { source: { blob: async () => blob } });
    await pdfDrawn();
    await settled();
    say({ ok: !stage.querySelector('.pvnone') });
  } catch (e) {
    put(stage, kit.noneView({ name }));
    say({ ok: false, why: String(e?.stack || e) });
  }
}
