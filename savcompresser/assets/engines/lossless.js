/**
 * SavCompresser — lossless optimisations, byte by byte: what a file carries that nobody sees goes, the picture stays
 * exactly as it was (the level «Original quality»).
 *
 *   stripJpeg(bytes)   JPEG without Exif/XMP/comments/thumbnails and the pictures appended after its end (MPF, trailers);
 *                      the ICC profile and the Adobe marker stay, the orientation is kept in a tiny Exif of its own
 *   stripPng(bytes)    PNG without text, time and Exif chunks; its image data deflated again (kept only when smaller)
 *   stripWebp(bytes)   WebP without its EXIF and XMP chunks (the ICC profile stays)
 *   inflate(bytes) / deflate(bytes)   zlib streams (RFC 1950: the FlateDecode of PDFs and the IDAT of PNGs), by the browser
 *   crc32(bytes)
 * Each returns a Uint8Array, or null when the file is not what it says (the caller keeps the original).
 */

const CRC = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[i] = c; } return t; })();
export const crc32 = (b, c = ~0) => { for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };

async function through(bytes, stream) {
  const out = new Blob([bytes]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}
export const inflate = (b) => through(b, new DecompressionStream('deflate'));
export const deflate = (b) => through(b, new CompressionStream('deflate'));
const concat = (parts) => { const n = parts.reduce((a, p) => a + p.length, 0), o = new Uint8Array(n); let i = 0; for (const p of parts) { o.set(p, i); i += p.length; } return o; };
const ascii = (b, at, n) => String.fromCharCode(...b.subarray(at, at + n));

// ------------------------------------------------------------------ JPEG

/** The orientation (1…8) written in an Exif segment (APP1), or 0. */
function exifOrientation(seg) {
  const t = 10; // after FF E1, length (2), "Exif\0\0"
  if (seg.length < t + 8) return 0;
  const le = seg[t] === 0x49, u16 = (o) => (le ? seg[t + o] | (seg[t + o + 1] << 8) : (seg[t + o] << 8) | seg[t + o + 1]);
  const u32 = (o) => (le ? (seg[t + o] | (seg[t + o + 1] << 8) | (seg[t + o + 2] << 16)) + seg[t + o + 3] * 16777216 : seg[t + o] * 16777216 + ((seg[t + o + 1] << 16) | (seg[t + o + 2] << 8) | seg[t + o + 3]));
  const ifd = u32(4);
  if (t + ifd + 2 > seg.length) return 0;
  const n = u16(ifd);
  for (let i = 0; i < n; i++) {
    const e = ifd + 2 + i * 12;
    if (t + e + 12 > seg.length) break;
    if (u16(e) === 0x0112) { const v = u16(e + 8); return v >= 1 && v <= 8 ? v : 0; }
  }
  return 0;
}

/** A tiny Exif segment with only the orientation (big endian TIFF, one entry). */
function orientationSegment(o) {
  return new Uint8Array([0xff, 0xe1, 0x00, 0x22, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, o, 0, 0, 0, 0, 0, 0]);
}

export function stripJpeg(b) {
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  const out = [b.subarray(0, 2)];
  let p = 2, orient = 0, ended = false, wroteOrient = false;
  const putOrient = () => { if (!wroteOrient && orient > 1) out.push(orientationSegment(orient)); wroteOrient = true; };
  while (p + 1 < b.length) {
    if (b[p] !== 0xff) return null;
    const m = b[p + 1];
    if (m === 0xff) { p++; continue; } // fill bytes
    if (m === 0xd9) { out.push(b.subarray(p, p + 2)); ended = true; break; }
    if ((m >= 0xd0 && m <= 0xd7) || m === 0x01) { out.push(b.subarray(p, p + 2)); p += 2; continue; }
    if (p + 4 > b.length) return null;
    const len = (b[p + 2] << 8) | b[p + 3], seg = b.subarray(p, p + 2 + len);
    if (seg.length < len + 2) return null;
    const app = m >= 0xe0 && m <= 0xef;
    if (m === 0xe1 && ascii(seg, 4, 4) === 'Exif') orient = exifOrientation(seg) || orient;
    const icc = m === 0xe2 && ascii(seg, 4, 11) === 'ICC_PROFILE', keep = (!app && m !== 0xfe) || m === 0xe0 || m === 0xee || icc;
    if (!app && !wroteOrient) putOrient(); // the orientation after the APP segments, before the tables
    if (keep) out.push(seg);
    p += 2 + len;
    if (m === 0xda) {
      // the coded data of a scan: up to the next marker that is not a stuffed byte or a restart
      let q = p;
      while (q + 1 < b.length && !(b[q] === 0xff && b[q + 1] !== 0 && !(b[q + 1] >= 0xd0 && b[q + 1] <= 0xd7))) q++;
      out.push(b.subarray(p, q));
      p = q;
    }
  }
  if (!ended) return null;
  return concat(out);
}

// ------------------------------------------------------------------ PNG

const SIG = [137, 80, 78, 71, 13, 10, 26, 10];
/** The chunks a PNG needs to look the same: the critical ones, transparency, colour, pixel size and the frames of an APNG. */
const KEEP_PNG = new Set(['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'gAMA', 'cHRM', 'sRGB', 'iCCP', 'sBIT', 'pHYs', 'acTL', 'fcTL', 'fdAT']);

export function pngChunk(type, data) {
  const out = new Uint8Array(12 + data.length), v = new DataView(out.buffer);
  v.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  v.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}
export const PNG_SIG = new Uint8Array(SIG);

export async function stripPng(b) {
  if (b.length < 8 || SIG.some((x, i) => b[i] !== x)) return null;
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), kept = [], idat = [];
  let p = 8, end = false;
  while (p + 12 <= b.length) {
    const len = v.getUint32(p), type = ascii(b, p + 4, 4);
    if (p + 12 + len > b.length) return null;
    if (type === 'IDAT') idat.push(b.subarray(p + 8, p + 8 + len));
    if (KEEP_PNG.has(type)) kept.push({ type, raw: b.subarray(p, p + 12 + len) });
    p += 12 + len;
    if (type === 'IEND') { end = true; break; }
  }
  if (!end || !idat.length) return null;
  // the image data deflated again in one chunk; the old one stays when it was smaller (written at a higher level)
  const old = concat(idat);
  let fresh = null;
  try { fresh = await deflate(await inflate(old)); } catch { /* damaged data: left as it is */ }
  const parts = [PNG_SIG];
  let wrote = false;
  for (const c of kept) {
    if (c.type !== 'IDAT') { parts.push(c.raw); continue; }
    if (fresh && fresh.length < old.length) { if (!wrote) parts.push(pngChunk('IDAT', fresh)); wrote = true; } else parts.push(c.raw);
  }
  return concat(parts);
}

// ------------------------------------------------------------------ WebP

export function stripWebp(b) {
  if (b.length < 20 || ascii(b, 0, 4) !== 'RIFF' || ascii(b, 8, 4) !== 'WEBP') return null;
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), parts = [];
  let p = 12;
  while (p + 8 <= b.length) {
    const type = ascii(b, p, 4), len = v.getUint32(p + 4, true), full = 8 + len + (len & 1);
    if (p + 8 + len > b.length) return null;
    if (type !== 'EXIF' && type !== 'XMP ') {
      const c = b.slice(p, p + full);
      if (type === 'VP8X' && c.length > 8) c[8] &= ~0x0c; // the flags: no Exif (0x08), no XMP (0x04)
      parts.push(c);
    }
    p += full;
  }
  const body = concat(parts), head = new Uint8Array(12);
  head.set(b.subarray(0, 12));
  new DataView(head.buffer).setUint32(4, body.length + 4, true);
  return concat([head, body]);
}
