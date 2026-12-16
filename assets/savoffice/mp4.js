/**
 * SavOffice — a small writer of MP4 files: one H.264 picture track and one AAC sound track, already encoded (by the browser
 * with WebCodecs, or by ./ffmpeg.js), put together in a file that any phone, computer or chat plays. The index is at the
 * beginning (it plays while it downloads) and picture and sound are interleaved every half second.
 *
 *   import { mp4File, annexB, adts } from '../../assets/savoffice/mp4.js';
 *   mp4File({
 *     video: { width, height, fps, config, samples: [{ data, key, t }] },   config: the avcC box; t: its number on screen
 *     audio: { rate, channels, config, samples: [Uint8Array] },             config: the AudioSpecificConfig (or no audio)
 *   }) → Blob
 *   annexB(bytes)   a raw .h264 stream → { config, samples }
 *   adts(bytes)     a raw .aac stream → { rate, channels, config, samples }
 */

const enc = new TextEncoder();
const u8 = (...a) => Uint8Array.from(a);
const u16 = (n) => u8((n >> 8) & 255, n & 255);
const u32 = (n) => u8((n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255);
const zero = (n) => new Uint8Array(n);
const join = (parts) => {
  let n = 0;
  for (const p of parts) n += p.length;
  const out = new Uint8Array(n);
  n = 0;
  for (const p of parts) { out.set(p, n); n += p.length; }
  return out;
};
const box = (name, ...parts) => { const body = join(parts); return join([u32(body.length + 8), enc.encode(name), body]); };
const full = (name, version, flags, ...parts) => box(name, u8(version, (flags >> 16) & 255, (flags >> 8) & 255, flags & 255), ...parts);
/** A table of numbers of 32 bits, written at once (they can be thousands). */
const table = (nums) => { const b = new Uint8Array(nums.length * 4), v = new DataView(b.buffer); nums.forEach((n, i) => v.setUint32(i * 4, n)); return b; };
const MATRIX = join([u32(0x10000), zero(12), u32(0x10000), zero(12), u32(0x40000000)]);
/** [a, a, b, …] → [[2, a], [1, b], …] */
const runs = (list) => { const out = []; for (const x of list) { const l = out[out.length - 1]; if (l && l[1] === x) l[0]++; else out.push([1, x]); } return out; };

const SCALE = 600; // of the whole film
/** A descriptor of MPEG-4 (the size on one byte: they are short). */
const desc = (tag, ...parts) => { const b = join(parts); return join([u8(tag, b.length), b]); };

function trak(tr, id, dur) {
  const vid = tr.kind === 'v';
  const entry = vid
    ? box('avc1', zero(6), u16(1), zero(16), u16(tr.width), u16(tr.height), u32(0x480000), u32(0x480000), u32(0), u16(1), zero(32), u16(24), u16(0xffff),
      box('avcC', tr.config), box('colr', enc.encode('nclx'), u16(1), u16(1), u16(1), u8(0)))
    : box('mp4a', zero(6), u16(1), zero(8), u16(tr.channels), u16(16), u32(0), u16(tr.rate), u16(0),
      full('esds', 0, 0, desc(3, u16(0), u8(0), desc(4, u8(0x40, 0x15, 0, 0, 0), u32(0), u32(0), desc(5, tr.config)), desc(6, u8(2)))));
  const late = vid ? tr.samples.map((s, i) => (s.t ?? i) - i) : []; // pictures not in the order they are shown
  const shift = -Math.min(0, ...late.map((x) => x)); // (the encoder asked for none, but may do it)
  const stbl = box('stbl',
    full('stsd', 0, 0, u32(1), entry),
    full('stts', 0, 0, u32(1), u32(tr.samples.length), u32(tr.step)),
    late.some((x) => x) ? full('ctts', 0, 0, ...(() => { const r = runs(late.map((x) => (x + shift) * tr.step)); return [u32(r.length), table(r.flat())]; })()) : zero(0),
    vid ? full('stss', 0, 0, ...(() => { const k = tr.samples.map((s, i) => (s.key ? i + 1 : 0)).filter(Boolean); return [u32(k.length), table(k)]; })()) : zero(0),
    full('stsc', 0, 0, ...(() => { const r = []; tr.chunks.forEach((c, i) => { if (!r.length || r[r.length - 1][1] !== c.n) r.push([i + 1, c.n, 1]); }); return [u32(r.length), table(r.flat())]; })()),
    full('stsz', 0, 0, u32(0), u32(tr.samples.length), table(tr.samples.map((s) => s.data.length))),
    full('stco', 0, 0, u32(tr.chunks.length), table(tr.chunks.map((c) => c.at))));
  return box('trak',
    full('tkhd', 0, 3, zero(8), u32(id), zero(4), u32(Math.round(dur * SCALE)), zero(8), u16(0), u16(0), u16(vid ? 0 : 0x100), u16(0), MATRIX, u32((tr.width || 0) * 65536), u32((tr.height || 0) * 65536)),
    box('mdia',
      full('mdhd', 0, 0, zero(8), u32(tr.scale), u32(tr.samples.length * tr.step), u16(0x55c4), u16(0)),
      full('hdlr', 0, 0, u32(0), enc.encode(vid ? 'vide' : 'soun'), zero(12), enc.encode((vid ? 'Video' : 'Sound') + '\0')),
      box('minf', vid ? full('vmhd', 0, 1, zero(8)) : full('smhd', 0, 0, zero(4)), box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))), stbl)));
}

export function mp4File({ video, audio }) {
  const tracks = [{ kind: 'v', ...video, scale: video.fps * 1000, step: 1000 }];
  if (audio?.samples.length) tracks.push({ kind: 'a', ...audio, samples: audio.samples.map((data) => ({ data })), scale: audio.rate, step: 1024 });
  const secs = (tr) => (tr.samples.length * tr.step) / tr.scale, dur = Math.max(...tracks.map(secs));
  // half a second of pictures, half a second of sound, and so on
  const order = [];
  for (const tr of tracks) { tr.next = 0; tr.chunks = []; }
  for (let until = 0.5; tracks.some((tr) => tr.next < tr.samples.length); until += 0.5) for (const tr of tracks) {
    const to = Math.min(tr.samples.length, Math.round((until * tr.scale) / tr.step));
    if (to <= tr.next) continue;
    const list = tr.samples.slice(tr.next, to), size = list.reduce((a, s) => a + s.data.length, 0), c = { n: list.length, at: 0, size };
    tr.chunks.push(c); order.push([c, list]); tr.next = to;
  }
  const ftyp = box('ftyp', enc.encode('isom'), u32(0x200), enc.encode('isomiso2avc1mp41'));
  const moov = () => box('moov', full('mvhd', 0, 0, zero(8), u32(SCALE), u32(Math.round(dur * SCALE)), u32(0x10000), u16(0x100), zero(10), MATRIX, zero(24), u32(tracks.length + 1)), ...tracks.map((tr, i) => trak(tr, i + 1, secs(tr))));
  // the size of the index does not depend on the addresses in it: made once to know where the rest begins
  let at = ftyp.length + moov().length + 8;
  const data = [];
  let total = 8;
  for (const [c, list] of order) { c.at = at; at += c.size; total += c.size; for (const s of list) data.push(s.data); }
  return new Blob([ftyp, moov(), u32(total), enc.encode('mdat'), ...data], { type: 'video/mp4' });
}

/** The units of a raw H.264 stream (between the 00 00 01 marks). */
function* units(b) {
  let from = -1;
  for (let i = 0; i + 2 < b.length; i++) {
    if (b[i + 2] > 1) { i += 2; continue; }
    if (b[i] === 0 && b[i + 1] === 0 && b[i + 2] === 1) {
      if (from >= 0) { let end = i; while (end > from && b[end - 1] === 0) end--; yield b.subarray(from, end); }
      from = i + 3; i += 2;
    }
  }
  if (from >= 0) yield b.subarray(from);
}
/** A raw H.264 stream (one slice per picture, no reordering) as the samples of an MP4. */
export function annexB(bytes) {
  let sps = null, pps = null;
  const samples = [];
  for (const n of units(bytes)) {
    const type = n[0] & 31;
    if (type === 7) sps ??= n.slice(); else if (type === 8) pps ??= n.slice();
    else if (type === 5 || type === 1) {
      const unit = join([u32(n.length), n]);
      if (n[1] & 128) samples.push({ data: unit, key: type === 5 }); // it begins a picture (first_mb_in_slice = 0)
      else if (samples.length) { const s = samples[samples.length - 1]; s.data = join([s.data, unit]); }
    }
  }
  if (!sps || !pps) throw new Error('h264');
  return { config: join([u8(1, sps[1], sps[2], sps[3], 0xff, 0xe1), u16(sps.length), sps, u8(1), u16(pps.length), pps]), samples };
}

const RATES = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350];
/** A raw AAC stream (ADTS) as the samples of an MP4. */
export function adts(b) {
  const samples = [];
  let config = null, rate = 0, channels = 0;
  for (let i = 0; i + 7 <= b.length;) {
    if (b[i] !== 0xff || (b[i + 1] & 0xf0) !== 0xf0) { i++; continue; }
    const size = ((b[i + 3] & 3) << 11) | (b[i + 4] << 3) | (b[i + 5] >> 5), head = b[i + 1] & 1 ? 7 : 9;
    if (size <= head || i + size > b.length) break;
    if (!config) {
      const type = (b[i + 2] >> 6) + 1, fi = (b[i + 2] >> 2) & 15;
      channels = ((b[i + 2] & 1) << 2) | (b[i + 3] >> 6);
      rate = RATES[fi];
      config = u8((type << 3) | (fi >> 1), ((fi & 1) << 7) | (channels << 3));
    }
    samples.push(b.slice(i + head, i + size));
    i += size;
  }
  return { rate, channels, config, samples };
}
