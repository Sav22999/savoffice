/**
 * SavCompresser — PDFs made smaller with pdf-lib (the copy of SavPdfs: ../../../savpdfs/vendor/pdf-lib.min.js, loaded by
 * its engine.js). The text, the vector drawings, the fonts, the links and the forms stay as they are: only the pictures
 * inside are written again, and what is not needed goes.
 *
 *   compressPdf(file, level, {onProgress, onStage}) → {blob, ext: 'pdf'}
 *
 * Every level: the objects nothing points to any more (old revisions, removed pages), the thumbnails of the pages and the
 * private data of the programs that made the file (PieceInfo) go; the streams written without compression are deflated;
 * the objects are saved in compressed object streams.
 * The lossy levels also write again each picture in colour or grey with 8 bits a channel (JPEG or deflated pixels; the
 * masks, the CMYK, indexed and 1-bit pictures stay): high at most 3000 px on its long side at 80%, medium 2000 px at 65%,
 * low 1300 px at 45%. A picture changes only when the new one is clearly smaller.
 */
import { pdfLib } from '../../../savpdfs/assets/engine.js';
import { deflate, inflate } from './lossless.js';

const PDF_LEVELS = { high: { max: 3000, q: 0.8 }, medium: { max: 2000, q: 0.65 }, low: { max: 1300, q: 0.45 } };
const err = (code) => Object.assign(new Error(code), { code });
const tick = () => new Promise((r) => setTimeout(r, 0));

/** The pixels of a deflated picture without its PNG predictors (DecodeParms Predictor ≥ 10). */
function unpredict(data, w, ch, predictor) {
  if (!predictor || predictor < 10) return data;
  const row = w * ch, rows = Math.floor(data.length / (row + 1)), out = new Uint8Array(rows * row);
  let prev = new Uint8Array(row);
  for (let y = 0, p = 0; y < rows; y++) {
    const f = data[p++], cur = out.subarray(y * row, y * row + row);
    for (let i = 0; i < row; i++) {
      const x = data[p + i], a = i >= ch ? cur[i - ch] : 0, b = prev[i], c = i >= ch ? prev[i - ch] : 0;
      let v = x;
      if (f === 1) v = x + a; else if (f === 2) v = x + b; else if (f === 3) v = x + ((a + b) >> 1);
      else if (f === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); v = x + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c); }
      cur[i] = v & 255;
    }
    p += row;
    prev = cur;
  }
  return out;
}

export async function compressPdf(file, level, { onProgress, onStage } = {}) {
  const P = await pdfLib();
  const { PDFDocument, PDFName, PDFRawStream, PDFDict, PDFArray, PDFRef, PDFNumber, PDFBool } = P;
  onStage?.('reading');
  const bytes = new Uint8Array(await file.arrayBuffer());
  let doc;
  try { doc = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false, throwOnInvalidObject: false }); } catch { throw err('bad_pdf'); }
  if (doc.isEncrypted) throw err('pdf_password');
  const ctx = doc.context, N = (s) => PDFName.of(s);
  const num = (o) => (o instanceof PDFNumber ? o.asNumber() : 0);
  onStage?.('converting');

  // ------------------------------------------------ what nobody sees: thumbnails, private data of the programs
  for (const page of doc.getPages()) { page.node.delete(N('Thumb')); page.node.delete(N('PieceInfo')); }
  doc.catalog.delete(N('PieceInfo'));

  // ------------------------------------------------ the pictures, written again (lossy levels)
  const L = PDF_LEVELS[level];
  if (L) {
    const masks = new Set();
    const all = ctx.enumerateIndirectObjects();
    for (const [, o] of all) {
      if (!(o instanceof PDFRawStream)) continue;
      for (const k of ['SMask', 'Mask']) { const m = o.dict.get(N(k)); if (m instanceof PDFRef) masks.add(m.toString()); }
    }
    const images = all.filter(([ref, o]) => o instanceof PDFRawStream && o.dict.lookup(N('Subtype')) === N('Image') && !masks.has(ref.toString()));
    let done = 0;
    for (const [ref, o] of images) {
      try { await rewriteImage(ref, o); } catch { /* a picture this engine cannot read stays as it is */ }
      onProgress?.((++done / images.length) * 0.8);
      if (done % 4 === 0) await tick();
    }
  }

  /** ASCII85 (Adobe: optional <~, ends at ~>, z for four zeros) to bytes; null when it is not valid. */
  function fromA85(b) {
    const s = new TextDecoder('latin1').decode(b).replace(/^\s*<~/, '').replace(/~>[\s\S]*$/, '').replace(/\s+/g, '');
    const out = [];
    let n = 0, k = 0;
    for (const chr of s) {
      if (chr === 'z' && k === 0) { out.push(0, 0, 0, 0); continue; }
      const c = chr.charCodeAt(0) - 33;
      if (c < 0 || c > 84) return null;
      n = n * 85 + c;
      if (++k === 5) { out.push((n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255); n = 0; k = 0; }
    }
    if (k) { const pad = 5 - k; for (let i = 0; i < pad; i++) n = n * 85 + 84; const t4 = [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]; out.push(...t4.slice(0, 4 - pad)); }
    return new Uint8Array(out);
  }
  /** ASCIIHex (ends at >) to bytes. */
  function fromHex(b) {
    const s = new TextDecoder('latin1').decode(b).replace(/>[\s\S]*$/, '').replace(/[^0-9a-f]/gi, '');
    const out = new Uint8Array(Math.ceil(s.length / 2));
    for (let i = 0; i < out.length; i++) out[i] = parseInt((s.slice(i * 2, i * 2 + 2) + '0').slice(0, 2), 16);
    return out;
  }
  async function rewriteImage(ref, o) {
    const d = o.dict;
    if (d.lookup(N('ImageMask')) === PDFBool.True || d.has(N('Decode')) || d.lookup(N('Mask')) instanceof PDFArray) return;
    if (num(d.lookup(N('BitsPerComponent'))) !== 8) return;
    const w = num(d.lookup(N('Width'))), h = num(d.lookup(N('Height')));
    if (w < 16 || h < 16) return;
    let filters = d.lookup(N('Filter'));
    filters = filters instanceof PDFArray ? filters.asArray().map((f) => ctx.lookup(f)) : filters ? [filters] : [];
    // ASCII85 or ASCIIHex in front of the real filter (some programs write the pictures of a scan so): undone first
    let data = o.contents, parms = d.lookup(N('DecodeParms'));
    while (filters.length > 1 && (filters[0] === N('ASCII85Decode') || filters[0] === N('ASCIIHexDecode'))) {
      data = filters[0] === N('ASCII85Decode') ? fromA85(data) : fromHex(data);
      if (!data) return;
      filters.shift();
    }
    if (filters.length !== 1) return;
    if (parms instanceof PDFArray) parms = ctx.lookup(parms.get(parms.size() - 1)); // the parameters of the last filter
    // the colours: RGB or grey (directly, or by an ICC profile of 3 or 1 components)
    const cs = d.lookup(N('ColorSpace'));
    let ch = 0;
    if (cs === N('DeviceRGB') || cs === N('CalRGB')) ch = 3;
    else if (cs === N('DeviceGray') || cs === N('CalGray')) ch = 1;
    else if (cs instanceof PDFArray && ctx.lookup(cs.get(0)) === N('ICCBased')) { const icc = ctx.lookup(cs.get(1)); ch = icc instanceof PDFRawStream ? num(icc.dict.lookup(N('N'))) : 0; if (ch !== 1 && ch !== 3) ch = 0; }
    if (!ch) return;
    let bitmap;
    if (filters[0] === N('DCTDecode')) bitmap = await createImageBitmap(new Blob([data], { type: 'image/jpeg' }));
    else if (filters[0] === N('FlateDecode')) {
      const pred = parms instanceof PDFDict ? num(parms.lookup(N('Predictor'))) : 0;
      if (pred && pred < 10) return; // TIFF predictor: rare, left alone
      if (parms instanceof PDFDict && (num(parms.lookup(N('Colors'))) || ch) !== ch) return;
      const px = unpredict(await inflate(data), w, ch, pred);
      if (px.length < w * h * ch) return;
      const rgba = new Uint8ClampedArray(w * h * 4);
      for (let i = 0, j = 0; i < w * h; i++, j += ch) {
        const r = px[j], g = ch === 3 ? px[j + 1] : r, b = ch === 3 ? px[j + 2] : r;
        rgba[i * 4] = r; rgba[i * 4 + 1] = g; rgba[i * 4 + 2] = b; rgba[i * 4 + 3] = 255;
      }
      bitmap = await createImageBitmap(new ImageData(rgba, w, h));
    } else return;
    const k = Math.min(1, L.max / Math.max(bitmap.width, bitmap.height)), nw = Math.max(1, Math.round(bitmap.width * k)), nh = Math.max(1, Math.round(bitmap.height * k));
    const c = document.createElement('canvas');
    c.width = nw; c.height = nh;
    const g = c.getContext('2d', { alpha: false });
    g.fillStyle = '#fff'; g.fillRect(0, 0, nw, nh);
    g.imageSmoothingQuality = 'high';
    g.drawImage(bitmap, 0, 0, nw, nh);
    bitmap.close?.();
    const jpg = await new Promise((r) => c.toBlob(r, 'image/jpeg', L.q));
    c.width = c.height = 0;
    if (!jpg) return;
    const out = new Uint8Array(await jpg.arrayBuffer());
    if (out.length > o.contents.length * 0.9) return;
    d.set(N('Filter'), N('DCTDecode'));
    d.delete(N('DecodeParms'));
    d.set(N('Width'), PDFNumber.of(nw));
    d.set(N('Height'), PDFNumber.of(nh));
    d.set(N('BitsPerComponent'), PDFNumber.of(8));
    // the JPEG of the canvas has three components: a grey picture is said to be RGB (it stays grey)
    if (ch === 1) d.set(N('ColorSpace'), N('DeviceRGB'));
    ctx.assign(ref, PDFRawStream.of(d, out));
  }

  // ------------------------------------------------ the objects nothing points to any more
  const seen = new Set(), stack = [ctx.trailerInfo.Root, ctx.trailerInfo.Info].filter(Boolean);
  while (stack.length) {
    const o = stack.pop();
    if (o instanceof PDFRef) { const k = o.toString(); if (seen.has(k)) continue; seen.add(k); const t = ctx.lookup(o); if (t) stack.push(t); continue; }
    if (o instanceof PDFDict) { for (const [, v] of o.entries()) stack.push(v); continue; }
    if (o instanceof PDFArray) { for (const v of o.asArray()) stack.push(v); continue; }
    if (o?.dict instanceof PDFDict) stack.push(o.dict);
  }
  for (const [ref] of ctx.enumerateIndirectObjects()) if (!seen.has(ref.toString())) ctx.delete(ref);

  // ------------------------------------------------ the streams written without compression, deflated
  for (const [ref, o] of ctx.enumerateIndirectObjects()) {
    if (!(o instanceof PDFRawStream) || o.dict.has(N('Filter')) || o.contents.length < 200 || o.dict.lookup(N('Type')) === N('Metadata')) continue;
    const z = await deflate(o.contents);
    if (z.length < o.contents.length * 0.95) { o.dict.set(N('Filter'), N('FlateDecode')); ctx.assign(ref, PDFRawStream.of(o.dict, z)); }
  }
  onProgress?.(0.9);
  const out = await doc.save({ useObjectStreams: true, addDefaultPage: false, objectsPerTick: 200 });
  onProgress?.(1);
  return { blob: new Blob([out], { type: 'application/pdf' }), ext: 'pdf' };
}
