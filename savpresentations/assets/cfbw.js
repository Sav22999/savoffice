/**
 * Writing the container of the old Office files (Compound File Binary, "OLE2", version 3: sectors of 512 bytes), without
 * libraries: cfbWrite([[name, bytes], …], clsid) -> Uint8Array, every stream at the root; clsid: the 16 bytes that say
 * which program the file belongs to (PowerPoint will not open a presentation without its own). Streams under 4096 bytes go into the
 * mini stream (as the format asks), the allocation table grows past 109 sectors through the DIFAT. Reading: cfb.js.
 */
const SEC = 512, MINI = 64, CUTOFF = 4096, FREE = 0xffffffff, END = 0xfffffffe, FATSECT = 0xfffffffd, DIFSECT = 0xfffffffc, NONE = 0xffffffff;

/** The order of the directory: shorter names first, then by their capital letters (as the format compares them). */
const cmp = (a, b) => a.length - b.length || (a.toUpperCase() < b.toUpperCase() ? -1 : a.toUpperCase() > b.toUpperCase() ? 1 : 0);

export function cfbWrite(streams, clsid = null) {
  const list = streams.map(([name, data]) => ({ name, data: data instanceof Uint8Array ? data : new Uint8Array(data) })).sort((a, b) => cmp(a.name, b.name));
  // the small streams, one after the other in 64-byte sectors of the mini stream
  const miniFat = [];
  let miniLen = 0;
  for (const s of list) if (s.data.length < CUTOFF) {
    const n = Math.ceil(s.data.length / MINI);
    s.mini = true; s.start = n ? miniFat.length : END;
    for (let i = 0; i < n; i++) miniFat.push(i === n - 1 ? END : miniFat.length + 1);
    s.at = miniLen; miniLen += n * MINI;
  }
  const secs = (n) => Math.ceil(n / SEC);
  // the sectors: the big streams, the mini stream, the mini FAT, the directory, then the FAT and the DIFAT
  const plan = [];
  for (const s of list) if (!s.mini) { s.start = s.data.length ? plan.length : END; s.nsec = secs(s.data.length); for (let i = 0; i < s.nsec; i++) plan.push(s); }
  const miniStart = miniLen ? plan.length : END, miniSecs = secs(miniLen);
  for (let i = 0; i < miniSecs; i++) plan.push('mini');
  const mfStart = miniFat.length ? plan.length : END, mfSecs = secs(miniFat.length * 4);
  for (let i = 0; i < mfSecs; i++) plan.push('minifat');
  const dirStart = plan.length, dirSecs = secs((list.length + 1) * 128);
  for (let i = 0; i < dirSecs; i++) plan.push('dir');
  // FAT and DIFAT sectors are themselves in the FAT: grow them until they cover everything
  let nFat = 0, nDif = 0;
  for (;;) {
    const total = plan.length + nFat + nDif, f = Math.ceil(total / (SEC / 4)), d = f > 109 ? Math.ceil((f - 109) / (SEC / 4 - 1)) : 0;
    if (f === nFat && d === nDif) break;
    nFat = f; nDif = d;
  }
  const fatStart = plan.length, difStart = nDif ? fatStart + nFat : END, total = plan.length + nFat + nDif;
  const fat = new Uint32Array(nFat * (SEC / 4)).fill(FREE);
  const chainOf = (start, n) => { for (let i = 0; i < n; i++) fat[start + i] = i === n - 1 ? END : start + i + 1; };
  for (const s of list) if (!s.mini && s.nsec) chainOf(s.start, s.nsec);
  if (miniSecs) chainOf(miniStart, miniSecs);
  if (mfSecs) chainOf(mfStart, mfSecs);
  chainOf(dirStart, dirSecs);
  for (let i = 0; i < nFat; i++) fat[fatStart + i] = FATSECT;
  for (let i = 0; i < nDif; i++) fat[fatStart + nFat + i] = DIFSECT;

  const out = new Uint8Array(SEC * (1 + total)), v = new DataView(out.buffer), at = (sec) => SEC * (1 + sec);
  // the directory: the root, and the streams as a balanced tree under it (all black but the deepest ones)
  const dir = new Uint8Array(dirSecs * SEC), dv = new DataView(dir.buffer);
  for (let i = 0; i <= dirSecs * (SEC / 128) - 1; i++) { dv.setUint32(i * 128 + 68, NONE, true); dv.setUint32(i * 128 + 72, NONE, true); dv.setUint32(i * 128 + 76, NONE, true); }
  const tree = (lo, hi, depth, color) => {
    if (lo > hi) return NONE;
    const mid = (lo + hi) >> 1;
    color[mid] = depth;
    const l = tree(lo, mid - 1, depth + 1, color), r = tree(mid + 1, hi, depth + 1, color);
    dv.setUint32((mid + 1) * 128 + 68, l, true); dv.setUint32((mid + 1) * 128 + 72, r, true);
    return mid + 1;
  };
  const depth = [], rootChild = tree(0, list.length - 1, 0, depth), deepest = Math.max(0, ...depth), full = Math.floor(Math.log2(list.length + 1));
  const entry = (i, name, type, start, size, child = NONE, red = false) => {
    const o = i * 128;
    for (let k = 0; k < name.length && k < 31; k++) dv.setUint16(o + k * 2, name.charCodeAt(k), true);
    dv.setUint16(o + 64, (Math.min(31, name.length) + 1) * 2, true);
    dir[o + 66] = type; dir[o + 67] = red ? 0 : 1;
    dv.setUint32(o + 76, child, true);
    dv.setUint32(o + 116, start, true); dv.setUint32(o + 120, size, true);
  };
  entry(0, 'Root Entry', 5, miniStart, miniLen, rootChild);
  if (clsid) dir.set(clsid, 80);
  list.forEach((s, i) => entry(i + 1, s.name, 2, s.start, s.data.length, NONE, deepest >= full && depth[i] === deepest && deepest > 0));
  // the header
  out.set([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
  v.setUint16(24, 0x3e, true); v.setUint16(26, 3, true); v.setUint16(28, 0xfffe, true); v.setUint16(30, 9, true); v.setUint16(32, 6, true);
  v.setUint32(44, nFat, true); v.setUint32(48, dirStart, true); v.setUint32(56, CUTOFF, true);
  v.setUint32(60, mfStart, true); v.setUint32(64, mfSecs, true); v.setUint32(68, difStart, true); v.setUint32(72, nDif, true);
  for (let i = 0; i < 109; i++) v.setUint32(76 + i * 4, i < nFat ? fatStart + i : FREE, true);
  // the sectors
  for (const s of list) if (!s.mini && s.nsec) out.set(s.data, at(s.start));
  if (miniSecs) for (const s of list) if (s.mini && s.data.length) out.set(s.data, at(miniStart) + s.at);
  for (let i = 0; i < miniFat.length; i++) v.setUint32(at(mfStart) + i * 4, miniFat[i], true);
  if (mfSecs) for (let i = miniFat.length; i < mfSecs * (SEC / 4); i++) v.setUint32(at(mfStart) + i * 4, FREE, true);
  out.set(dir, at(dirStart));
  for (let i = 0; i < fat.length; i++) v.setUint32(at(fatStart) + i * 4, fat[i], true);
  for (let d = 0; d < nDif; d++) {
    const o = at(fatStart + nFat + d);
    for (let k = 0; k < SEC / 4 - 1; k++) { const f = 109 + d * (SEC / 4 - 1) + k; v.setUint32(o + k * 4, f < nFat ? fatStart + f : FREE, true); }
    v.setUint32(o + SEC - 4, d < nDif - 1 ? fatStart + nFat + d + 1 : END, true);
  }
  return out;
}
