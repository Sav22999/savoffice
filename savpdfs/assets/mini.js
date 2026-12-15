/**
 * A very small writer of PDFs, for what needs no editing engine: a new blank PDF and a PDF made of pictures. Each page is
 * empty or holds one JPEG picture (DCTDecode: the picture goes into the file as it is). Everything else is written by
 * pdf-lib (engine.js), in the edit mode.
 */

export const A4 = [595.28, 841.89];
export const LETTER = [612, 792];

const enc = new TextEncoder();
const num = (x) => (Math.round(x * 100) / 100).toString();

/**
 * pages: [{w, h, img?: {jpeg: Uint8Array, w, h, x, y, dw, dh}}] (points; the picture drawn at x, y, dw × dh) -> Uint8Array.
 * title: the title kept in the file.
 */
export function makePdf(pages, title = '') {
  const parts = [], offsets = [];
  let len = 0;
  const push = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; };
  const obj = (n, body, stream) => {
    offsets[n] = len;
    push(`${n} 0 obj\n`);
    if (stream) { push(body.replace(/>>$/, ` /Length ${stream.length} >>`) + '\nstream\n'); push(stream); push('\nendstream\nendobj\n'); }
    else push(body + '\nendobj\n');
  };
  push('%PDF-1.4\n%âãÏÓ\n');
  // 1 catalog, 2 pages, 3 information, then for each page: the page, its content, its picture
  const kids = pages.map((p, i) => 4 + i * 3);
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Kids [${kids.map((k) => k + ' 0 R').join(' ')}] /Count ${pages.length} >>`);
  const str = (s) => '(' + String(s).replace(/[^\x20-\x7e]/g, '?').replace(/[\\()]/g, '\\$&') + ')';
  const d = new Date(), pad = (n) => String(n).padStart(2, '0');
  obj(3, `<< /Producer (SavPdfs) /Title ${str(title || 'Untitled')} /CreationDate (D:${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z) >>`);
  pages.forEach((p, i) => {
    const n = kids[i], img = p.img;
    const res = img ? `/Resources << /XObject << /Im0 ${n + 2} 0 R >> >>` : '/Resources << >>';
    obj(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(p.w)} ${num(p.h)}] ${res} /Contents ${n + 1} 0 R >>`);
    const content = img ? `q ${num(img.dw)} 0 0 ${num(img.dh)} ${num(img.x)} ${num(img.y)} cm /Im0 Do Q` : '';
    obj(n + 1, '<< >>', enc.encode(content));
    if (img) obj(n + 2, `<< /Type /XObject /Subtype /Image /Width ${img.w} /Height ${img.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode >>`, img.jpeg);
    else obj(n + 2, '<< >>'); // (an empty object keeps the numbers in step)
  });
  const size = 4 + pages.length * 3, start = len;
  let xref = `xref\n0 ${size}\n0000000000 65535 f \n`;
  for (let i = 1; i < size; i++) xref += String(offsets[i] || 0).padStart(10, '0') + ' 00000 n \n';
  push(xref + `trailer\n<< /Size ${size} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${start}\n%%EOF\n`);
  const out = new Uint8Array(len);
  let o = 0;
  for (const b of parts) { out.set(b, o); o += b.length; }
  return out;
}

/** n blank pages of a size ([w, h] in points). */
export const blankPdf = (n = 1, size = A4, title = '') => makePdf(Array.from({ length: Math.max(1, n) }, () => ({ w: size[0], h: size[1] })), title);

/**
 * A picture (a File or Blob of any kind the browser can show) as a JPEG of at most max pixels on its longest side, on
 * white (a transparent PNG has no black behind it): {jpeg, w, h}.
 */
export async function toJpeg(file, max = 2800) {
  const url = URL.createObjectURL(file);
  try {
    const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(Object.assign(new Error('bad_image'), { code: 'bad_image' })); i.src = url; });
    const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
    const w = Math.max(1, Math.round(im.naturalWidth * k)), h = Math.max(1, Math.round(im.naturalHeight * k));
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(im, 0, 0, w, h);
    const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.9));
    return { jpeg: new Uint8Array(await blob.arrayBuffer()), w, h };
  } finally { URL.revokeObjectURL(url); }
}

/**
 * A PDF of pictures, one per page. fit: 'a4' (an A4 page turned as the picture, the picture inside with a margin) |
 * 'letter' | 'image' (the page as large as the picture, at 96 pixels to the inch).
 */
export async function imagesPdf(files, fit = 'a4', margin = 24, title = '') {
  const pages = [];
  for (const f of files) {
    const j = await toJpeg(f);
    if (fit === 'image') {
      const w = j.w * 0.75, h = j.h * 0.75;
      pages.push({ w, h, img: { ...j, x: 0, y: 0, dw: w, dh: h } });
      continue;
    }
    const base = fit === 'letter' ? LETTER : A4, wide = j.w > j.h;
    const W = wide ? base[1] : base[0], H = wide ? base[0] : base[1];
    const k = Math.min((W - 2 * margin) / j.w, (H - 2 * margin) / j.h), dw = j.w * k, dh = j.h * k;
    pages.push({ w: W, h: H, img: { ...j, x: (W - dw) / 2, y: (H - dh) / 2, dw, dh } });
  }
  return makePdf(pages, title);
}
