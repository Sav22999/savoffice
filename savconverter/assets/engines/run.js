/**
 * SavConverter — one conversion, from a file to a format: which engine does it.
 *
 *   convert(file, from, to, opt, hooks) → {blob, ext, count?}
 *       hooks: onProgress(0…1), onStage(stage), onLoad(received, total) for the engine of videos, signal (AbortSignal)
 *   mergeImages(list, to, opt, hooks) → {blob, ext}   several pictures in one file: a PDF, a video or an animation (one
 *                                                     after the other), or a document of their text (OCR)
 *   cancel()                                          stops what runs (videos and sounds: the worker of ffmpeg is
 *                                                     closed; the OCR: its worker)
 *
 * Documents, presentations and spreadsheets are converted in two hidden pages of the same site (render/doc.html, with the
 * base of SavDocuments; render/slides.html, with the base of SavPresentations), opened once and kept: the modules of those
 * apps run there with their stylesheets and fonts, as in the apps themselves. The files of the drawing apps, contacts,
 * calendars, subtitles and data have engines of their own (apps.js, contacts.js, calendar.js, subs.js, data.js); the text
 * of pictures and scans is read by ocr.js.
 */
import { FORMATS } from '../formats.js';
import { support } from '../support.js';

const frames = {};
const err = (code) => Object.assign(new Error(code), { code });

/** The hidden page of a kind of documents ('doc' | 'slides'): its window.cv, once it is ready. */
export function frame(kind) {
  if (frames[kind]) return frames[kind];
  frames[kind] = new Promise((ok, no) => {
    const f = document.createElement('iframe');
    f.src = new URL(`../../render/${kind}.html?v=5`, import.meta.url).href;
    f.className = 'cvframe';
    f.title = 'SavConverter';
    f.tabIndex = -1;
    f.setAttribute('aria-hidden', 'true');
    const late = setTimeout(() => { delete frames[kind]; f.remove(); no(err('engine')); }, 45000);
    f.addEventListener('load', () => {
      const w = f.contentWindow;
      const done = () => { clearTimeout(late); ok(w.cv); };
      if (w?.cv?.ready) done(); else w?.addEventListener('cv-ready', done, { once: true });
    });
    document.body.append(f);
  });
  frames[kind].catch(() => {});
  return frames[kind];
}

const titleOf = (file) => String(file.name || '').replace(/\.[^.]+$/, '') || 'document';
/** A Blob made in a hidden page, as a Blob of this page with the right type. */
const own = (b, to) => new Blob([b], { type: FORMATS[to]?.mime || b?.type || 'application/octet-stream' });
const PAGES = ['png', 'jpg', 'webp'];
const SHEETS = ['xlsx', 'xls', 'ods', 'csv', 'tsv', 'savspr', 'json'];
/** What the text of pictures (OCR) can become. */
export const OCR_DOCS = ['docx', 'odt', 'txt', 'md'];
const VIDEOS = ['mp4', 'webm'];

/** The text of pictures as a document of the format asked. */
async function ocrDocument(pictures, to, title, opt, hooks) {
  const { recognise } = await import('./ocr.js');
  hooks.onStage?.('ocr');
  const res = await recognise(pictures, { langs: opt.ocrLang, onProgress: (p) => hooks.onProgress?.(p * 0.9), signal: hooks.signal });
  const blocks = res.flatMap((r) => r.blocks);
  if (!blocks.length) throw err('no_text_ocr');
  hooks.onStage?.('converting');
  const cv = await frame('doc');
  const d = await cv.fromBlocks(blocks, title);
  return { blob: own(await cv.write(d, to, (p) => hooks.onProgress?.(0.9 + p * 0.1)), to), ext: FORMATS[to].ext[0] };
}

/** A picture as PNG or JPEG for the OCR (it reads only the usual formats). */
async function readable(file, from) {
  if (from === 'png' || from === 'jpg' || from === 'bmp') return file;
  const { convertImage } = await import('./image.js');
  return convertImage(file, from, 'png', { maxSide: 3200 });
}

/** A PDF made of pictures, with their text laid over the pages when asked (opt.ocrPdf: it can be searched). */
async function picturesPdf(list, opt, title, hooks) {
  const img = await import('./image.js');
  hooks.onStage?.('converting');
  const blob = await img.imagesToPdf(list, { fit: opt.fit, margin: opt.margin ?? 24, title }, (p) => hooks.onProgress?.(opt.ocrPdf ? p * 0.3 : p));
  if (!opt.ocrPdf) return { blob, ext: 'pdf' };
  const { textLayer } = await import('./ocr.js');
  hooks.onStage?.('ocr');
  const pics = { count: list.length, get: (k) => readable(list[k].file, list[k].from) };
  const bytes = await textLayer(new Uint8Array(await blob.arrayBuffer()), pics, { langs: opt.ocrLang, onProgress: (p) => hooks.onProgress?.(0.3 + p * 0.7), signal: hooks.signal });
  return { blob: new Blob([bytes], { type: 'application/pdf' }), ext: 'pdf' };
}

export async function convert(file, from, to, opt = {}, hooks = {}) {
  const f = FORMATS[from], { onProgress, onStage, signal } = hooks;
  if (!f?.read) throw err('no_route');
  const check = () => { if (signal?.aborted) throw Object.assign(new Error('cancelled'), { code: 'cancelled', silent: true }); };
  const mime = FORMATS[to]?.mime;

  // ------------------------------------------------ subtitles
  if (f.read === 'subs') { onStage?.('converting'); const r = await (await import('./subs.js')).convertSubs(file, from, to); onProgress?.(1); return r; }

  // ------------------------------------------------ contacts and calendars (a CSV too, when it becomes one of them)
  if (f.read === 'contacts' || (from === 'csv' && (to === 'vcf' || to === 'savcon'))) {
    const c = await import('./contacts.js');
    onStage?.('reading');
    const book = await c.readContacts(file, from);
    onStage?.('converting');
    const blob = await c.writeContacts(book, to, { csv: opt.csvKind || 'google', vcard: opt.vcard || '3.0' });
    onProgress?.(1);
    return { blob, ext: to };
  }
  if (f.read === 'calendar' || (from === 'csv' && (to === 'ics' || to === 'savcal'))) {
    const c = await import('./calendar.js');
    onStage?.('reading');
    const cal = await c.readCalendar(file, from);
    onStage?.('converting');
    const blob = await c.writeCalendar(cal, to, {});
    onProgress?.(1);
    return { blob, ext: to };
  }

  // ------------------------------------------------ the files of the apps of SavOffice that draw, and SavTasks
  if (f.read === 'apps' || to === 'savtas') {
    const a = await import('./apps.js');
    onStage?.('converting');
    const r = to === 'savtas' ? await a.textToTasks(file) : from === 'savwhi' ? await a.boardOut(file, to, opt) : from === 'savnot' ? await a.notesOut(file, to, opt, onProgress) : from === 'savtas' ? await a.tasksOut(file, to) : from === 'savsco' || from === 'musicxml' ? await a.scoreOut(file, to, opt) : await a.diagramOut(file, to, opt);
    onProgress?.(1);
    return { ...r, blob: own(r.blob, r.ext) };
  }

  // ------------------------------------------------ JSON: a table, then written as SavSpreadsheets writes it
  if (f.read === 'data') {
    const { jsonTable, toCsv } = await import('./data.js');
    onStage?.('reading');
    if (file.size > 60e6) throw err('file_big');
    const rows = jsonTable(await file.text());
    check();
    onStage?.('converting');
    const cv = await frame('doc'), book = await cv.readSheet(new File(['\ufeff' + toCsv(rows)], titleOf(file) + '.csv', { type: 'text/csv' }), 'csv');
    book.title = titleOf(file);
    const r = await cv.writeSheet(book, to, onProgress);
    return { ...r, blob: own(r.blob, r.ext) };
  }

  // ------------------------------------------------ ZIP or CBZ of pictures: their pages in one PDF
  if (f.read === 'archive') {
    onStage?.('reading');
    const list = await (await import('./data.js')).archivePictures(file);
    check();
    return picturesPdf(list, { ...opt, fit: opt.fit || (from === 'cbz' ? 'image' : 'a4'), margin: from === 'cbz' ? 0 : 24 }, titleOf(file), hooks);
  }

  // ------------------------------------------------ videos and sounds
  if (f.read === 'media') {
    const { convertMedia } = await import('./media.js');
    return convertMedia(file, from, to, { ...opt, title: titleOf(file) }, { ...hooks, mime });
  }

  // ------------------------------------------------ pictures
  if (f.read === 'image') {
    const toVideo = FORMATS[to]?.kind === 'video';
    // a GIF moves: ffmpeg reads its frames (to a video, or to an animated WebP)
    if (from === 'gif' && (toVideo || to === 'webp')) {
      const m = await import('./media.js');
      return m.convertMedia(file, from, to, { ...opt, title: titleOf(file) }, { ...hooks, mime });
    }
    // an animated WebP: the browser reads its frames (ffmpeg does not)
    if (from === 'webp' && (toVideo || to === 'gif')) {
      const m = await import('./media.js'), n = await m.frameCount(file, 'image/webp');
      if (n > 1 || toVideo) return m.animatedToVideo(file, from, to, opt, { ...hooks, mime });
    }
    // a still picture as a video of a few seconds
    if (toVideo) return (await import('./media.js')).slideshow([{ file, from }], to, opt, { ...hooks, mime });
    if (OCR_DOCS.includes(to)) return ocrDocument([await readable(file, from)], to, titleOf(file), opt, hooks);
    if (to === 'pdf') return picturesPdf([{ file, from }], opt, titleOf(file), hooks);
    const img = await import('./image.js');
    onStage?.('converting');
    const blob = await img.convertImage(file, from, to, opt);
    onProgress?.(1);
    return { blob: own(blob, to), ext: FORMATS[to].ext[0] };
  }

  // ------------------------------------------------ PDF
  if (f.read === 'pdf') {
    const pdf = await import('./pdf.js'), bytes = new Uint8Array(await file.arrayBuffer()), title = titleOf(file);
    check();
    onStage?.('reading');
    // the same PDF with its text recognised and laid over the pages (a scan that can be searched and copied)
    if (to === 'pdf') {
      const { textLayer } = await import('./ocr.js'), pages = await pdf.pageSource(bytes);
      onStage?.('ocr');
      try {
        const out = await textLayer(bytes, pages, { langs: opt.ocrLang, onProgress, signal });
        return { blob: new Blob([out], { type: 'application/pdf' }), ext: 'pdf' };
      } finally { pages.close(); }
    }
    if (PAGES.includes(to) || to === 'cbz') { onStage?.('converting'); return pdf.pdfPages(bytes, to === 'cbz' ? 'jpg' : to, { title, px: +opt.px || (to === 'cbz' ? 1800 : 2000), quality: +opt.quality || 0.9, cbz: to === 'cbz' }, onProgress); }
    if (to === 'savnot') { onStage?.('converting'); return { blob: await pdf.pdfNotes(bytes, title, onProgress), ext: 'savnot' }; }
    if (to === 'savwhi') { onStage?.('converting'); return { blob: await pdf.pdfBoard(bytes, title, onProgress), ext: 'savwhi' }; }
    if (['pptx', 'odp', 'savpre'].includes(to)) {
      const pics = await pdf.pagePictures(bytes, 1920, 'image/jpeg', 0.85, (p) => onProgress?.(p * 0.6));
      check();
      onStage?.('converting');
      const cv = await frame('slides');
      try {
        const data = await cv.fromPictures(pics, title);
        return { blob: own(await cv.write(data, to, (p) => onProgress?.(0.6 + p * 0.4)), to), ext: to };
      } finally { cv.forget?.(); }
    }
    if (SHEETS.includes(to)) {
      const csv = await pdf.pdfCsv(bytes);
      if (!csv.trim()) throw err('no_text');
      check();
      onStage?.('converting');
      const cv = await frame('doc'), book = await cv.readSheet(new File(['\ufeff' + csv], title + '.csv', { type: 'text/csv' }), 'csv');
      book.title = title;
      const r = await cv.writeSheet(book, to);
      return { ...r, blob: own(r.blob, r.ext) };
    }
    // the text of the PDF as a document; a scan (no text in it) is read with the OCR, unless asked not to
    const html = opt.ocr === 'always' ? [] : await pdf.pdfHtml(bytes, (p) => onProgress?.(p * 0.5));
    if (!html.length) {
      if (opt.ocr === 'never') throw err('no_text');
      if (support() && !support().ocr) throw err('nb_ocr'); // a scan, and this browser cannot run the OCR
      const pages = await pdf.pageSource(bytes);
      try { return await ocrDocument(pages, to, title, opt, hooks); } finally { pages.close(); }
    }
    check();
    onStage?.('converting');
    const cv = await frame('doc');
    const d = await cv.fromBlocks(html, title);
    return { blob: own(await cv.write(d, to, (p) => onProgress?.(0.5 + p * 0.5)), to), ext: FORMATS[to].ext[0] };
  }

  // ------------------------------------------------ documents (SavDocuments, SavBooks)
  if (f.read === 'doc') {
    onStage?.('reading');
    const cv = await frame('doc');
    const d = await cv.read(file, from);
    check();
    onStage?.('converting');
    return { blob: own(await cv.write(d, to, onProgress), to), ext: FORMATS[to].ext[0] };
  }

  // ------------------------------------------------ presentations (SavPresentations)
  if (f.read === 'slides') {
    onStage?.('reading');
    const cv = await frame('slides');
    try {
      const data = await cv.read(file, from);
      check();
      onStage?.('converting');
      if (PAGES.includes(to)) {
        const pdfBlob = await cv.write(data, 'pdf', (p) => onProgress?.(p * 0.6));
        const { pdfPages } = await import('./pdf.js');
        return pdfPages(new Uint8Array(await pdfBlob.arrayBuffer()), to, { title: titleOf(file), px: +opt.px || 1920, quality: +opt.quality || 0.9 }, (p) => onProgress?.(0.6 + p * 0.4));
      }
      return { blob: own(await cv.write(data, to, onProgress), to), ext: to };
    } finally { cv.forget?.(); }
  }

  // ------------------------------------------------ spreadsheets (SavSpreadsheets)
  if (f.read === 'sheet') {
    onStage?.('reading');
    const cv = await frame('doc');
    const book = await cv.readSheet(file, from);
    check();
    onStage?.('converting');
    const r = await cv.writeSheet(book, to, onProgress);
    return { ...r, blob: own(r.blob, r.ext) };
  }
  throw err('no_route');
}

/** Several pictures as one file, in the order given: a PDF, a video or an animation, or a document of their text. */
export async function mergeImages(list, to = 'pdf', opt = {}, hooks = {}) {
  const title = opt.title || 'pictures';
  if (to === 'pdf') return picturesPdf(list, opt, title, hooks);
  if (OCR_DOCS.includes(to)) return ocrDocument({ count: list.length, get: (k) => readable(list[k].file, list[k].from) }, to, title, opt, hooks);
  if ([...VIDEOS, 'gif', 'webp'].includes(to)) return (await import('./media.js')).slideshow(list, to, opt, { ...hooks, mime: FORMATS[to]?.mime });
  throw err('no_route');
}

export async function cancel() {
  const [m, o] = await Promise.all([import('./media.js'), import('./ocr.js')]);
  m.cancelMedia();
  o.stopOcr();
}
