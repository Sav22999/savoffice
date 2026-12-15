/**
 * SavCompresser — Office and OpenDocument files and EPUB books (DOCX, XLSX, PPTX, ODT, ODS, ODP, EPUB): they are ZIP
 * archives, and what makes them heavy is almost always the pictures inside. Those are made smaller in their own format and
 * with their own names (the document points to them by name and gives them their size on the page), then the archive is
 * written again. The text, the styles and everything else stay byte for byte.
 *
 *   compressZip(file, fmt, level, {onProgress, onStage}) → {blob, ext}
 *
 * original: the JPEG and PNG pictures lose their metadata (PNG deflated again), the XML is deflated again
 * high / medium / low: the JPEG and PNG pictures as a picture of that level (engines/image.js: 82% full size, 70% at most
 * 2560 px, 50% at most 1600 px; PNG with a palette). Other pictures (EMF, WMF, SVG, GIF, TIFF), videos and sounds stay.
 * The ZIP reader and writer are the ones of SavPdfs (../../../savpdfs/assets/zip.js): the file "mimetype" of OpenDocument
 * and EPUB stays first and stored, as those formats want.
 */
import { unzip, zip } from '../../../savpdfs/assets/zip.js';
import { shrinkBytes } from './image.js';

const MIME = {
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  odt: 'application/vnd.oasis.opendocument.text', ods: 'application/vnd.oasis.opendocument.spreadsheet', odp: 'application/vnd.oasis.opendocument.presentation',
  epub: 'application/epub+zip',
};
/** Already compressed: stored as they are in the archive (deflating them again only costs time). */
const STORED = /\.(jpe?g|png|gif|webp|avif|mp4|m4v|mov|webm|mp3|m4a|aac|ogg|opus|zip|woff2?|odttf)$/i;
const PICTURE = /\.(jpe?g|png)$/i;
const tick = () => new Promise((r) => setTimeout(r, 0));

export async function compressZip(file, fmt, level, { onProgress, onStage } = {}) {
  onStage?.('reading');
  let entries;
  try { entries = await unzip(await file.arrayBuffer(), { maxFiles: 20000, maxBytes: 2e9 }); } catch { throw Object.assign(new Error('bad_file'), { code: 'bad_file' }); }
  onStage?.('converting');
  const names = [...entries.keys()].filter((n) => !n.endsWith('/'));
  // OpenDocument and EPUB: "mimetype" first, never compressed
  names.sort((a, b) => (b === 'mimetype') - (a === 'mimetype'));
  const files = [];
  let i = 0;
  for (const name of names) {
    let data = await entries.get(name)();
    if (PICTURE.test(name)) {
      const smaller = await shrinkBytes(data, /\.png$/i.test(name) ? 'png' : 'jpg', level);
      if (smaller) data = smaller;
      await tick();
    }
    files.push([name, data, { store: name === 'mimetype' || STORED.test(name) }]);
    onProgress?.((++i / names.length) * 0.9);
  }
  const blob = await zip(files, MIME[fmt] || file.type || 'application/zip');
  onProgress?.(1);
  return { blob, ext: fmt };
}
