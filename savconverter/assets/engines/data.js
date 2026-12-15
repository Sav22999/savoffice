/**
 * SavConverter — data and archives.
 *
 *   jsonTable(text) → [[cell…]…]   the rows of a JSON file: a list of objects (one row each, their keys the columns), a
 *                                  list of lists, an object holding such a list, an object of objects (a column "key"
 *                                  first) or one object (key and value); values inside values are written as JSON
 *   toCsv(rows) → string           those rows as CSV, for the reader of SavSpreadsheets
 *   archivePictures(file) → [{file, from}]   the pictures of a ZIP or CBZ (comic book), in the order of their names
 *                                  (page 2 before page 10), the folders of the systems left out
 *
 * A workbook written as JSON is in render/doc.js (writeSheet 'json').
 */
import { unzip } from '../../../savdocuments/assets/zip.js';

const err = (code) => Object.assign(new Error(code), { code });
const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const cell = (v) => (v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : v);

export function jsonTable(text) {
  let j;
  try { j = JSON.parse(String(text).replace(/^\ufeff/, '')); } catch {
    // JSON Lines: one object a line
    try { j = String(text).split(/\r?\n/).filter((l) => l.trim()).map((l) => JSON.parse(l)); } catch { throw err('bad_json'); }
  }
  // an object that holds the list (as {"data": [...]} or {"items": [...]}): the first list of objects or lists in it
  if (isObj(j)) {
    const inner = Object.values(j).find((v) => Array.isArray(v) && v.length && v.every((x) => isObj(x) || Array.isArray(x)));
    if (inner) j = inner;
  }
  if (Array.isArray(j)) {
    if (!j.length) throw err('no_rows');
    if (j.every(Array.isArray)) return j.map((r) => r.map(cell));
    if (j.every(isObj)) {
      const cols = [];
      for (const o of j) for (const k of Object.keys(o)) if (!cols.includes(k)) cols.push(k);
      return [cols, ...j.map((o) => cols.map((k) => cell(o[k])))];
    }
    return [['value'], ...j.map((x) => [cell(x)])];
  }
  if (isObj(j)) {
    const vals = Object.values(j);
    if (vals.length && vals.every(isObj)) {
      const cols = [];
      for (const o of vals) for (const k of Object.keys(o)) if (!cols.includes(k)) cols.push(k);
      return [['key', ...cols], ...Object.entries(j).map(([k, o]) => [k, ...cols.map((c) => cell(o[c]))])];
    }
    return [['key', 'value'], ...Object.entries(j).map(([k, v]) => [k, cell(v)])];
  }
  return [['value'], [cell(j)]];
}

export const toCsv = (rows) => rows.map((r) => r.map((v) => { const s = String(v); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',')).join('\r\n') + '\r\n';

const PIC = { jpg: 'jpg', jpeg: 'jpg', jfif: 'jpg', png: 'png', webp: 'webp', gif: 'gif', bmp: 'bmp', avif: 'avif', tif: 'tiff', tiff: 'tiff', heic: 'heic', heif: 'heic' };
const MIME = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', bmp: 'image/bmp', avif: 'image/avif', tiff: 'image/tiff', heic: 'image/heic' };
const natural = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

export async function archivePictures(file) {
  if (file.size > 1e9) throw err('file_big');
  let files;
  try { files = await unzip(await file.arrayBuffer(), { maxFiles: 5000, maxBytes: 2e9 }); } catch { throw err('bad_file'); }
  const names = [...files.keys()].filter((n) => !/(^|\/)(__MACOSX|\.)/.test(n) && PIC[n.split('.').pop().toLowerCase()]).sort(natural.compare);
  if (!names.length) throw err('no_pictures');
  const out = [];
  for (const n of names) {
    const from = PIC[n.split('.').pop().toLowerCase()];
    out.push({ file: new File([await files.get(n)()], n.split('/').pop(), { type: MIME[from] }), from });
  }
  return out;
}
