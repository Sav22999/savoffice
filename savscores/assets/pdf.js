/**
 * The pages of the engraver as a vector PDF: the music symbols and every line are drawn as paths (sharp at any size), the
 * words in the standard typefaces of PDF (Times; the same width is asked to the browser to place them). The page streams
 * are compressed when the browser can (CompressionStream).
 */
const n3 = (v) => (Math.round(v * 1000) / 1000).toString();

/** The commands of an SVG path (M L H V C Q Z, absolute and relative) as PDF operators. */
function pathOps(d) {
  const tok = d.match(/[MLHVCQSZmlhvcqsz]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) || [];
  let i = 0, cmd = '', x = 0, y = 0, sx = 0, sy = 0, px = 0, py = 0, out = '';
  const num = () => +tok[i++];
  while (i < tok.length) {
    if (/[A-Za-z]/.test(tok[i])) cmd = tok[i++];
    const rel = cmd === cmd.toLowerCase(), C = cmd.toUpperCase();
    if (C === 'Z') { out += 'h '; x = sx; y = sy; continue; }
    if (C === 'M') { const a = num() + (rel ? x : 0), b = num() + (rel ? y : 0); out += `${n3(a)} ${n3(b)} m `; x = sx = a; y = sy = b; cmd = rel ? 'l' : 'L'; continue; }
    if (C === 'L') { const a = num() + (rel ? x : 0), b = num() + (rel ? y : 0); out += `${n3(a)} ${n3(b)} l `; x = a; y = b; continue; }
    if (C === 'H') { const a = num() + (rel ? x : 0); out += `${n3(a)} ${n3(y)} l `; x = a; continue; }
    if (C === 'V') { const b = num() + (rel ? y : 0); out += `${n3(x)} ${n3(b)} l `; y = b; continue; }
    if (C === 'C') { const a = [num(), num(), num(), num(), num(), num()].map((v, k) => v + (rel ? (k % 2 ? y : x) : 0)); out += `${a.map(n3).join(' ')} c `; px = a[2]; py = a[3]; x = a[4]; y = a[5]; continue; }
    if (C === 'Q') {
      const qx = num() + (rel ? x : 0), qy = num() + (rel ? y : 0), ex = num() + (rel ? x : 0), ey = num() + (rel ? y : 0);
      out += `${n3(x + (2 / 3) * (qx - x))} ${n3(y + (2 / 3) * (qy - y))} ${n3(ex + (2 / 3) * (qx - ex))} ${n3(ey + (2 / 3) * (qy - ey))} ${n3(ex)} ${n3(ey)} c `;
      x = ex; y = ey; continue;
    }
    if (C === 'S') { const a = [num(), num(), num(), num()].map((v, k) => v + (rel ? (k % 2 ? y : x) : 0)); out += `${n3(2 * x - px)} ${n3(2 * y - py)} ${a.map(n3).join(' ')} c `; px = a[0]; py = a[1]; x = a[2]; y = a[3]; continue; }
    i++; // something not understood: skipped
  }
  return out;
}

// the characters of the standard typefaces (WinAnsiEncoding): Latin-1 and the few others it has
const WIN = { 0x20ac: 128, 0x201a: 130, 0x192: 131, 0x201e: 132, 0x2026: 133, 0x2020: 134, 0x2021: 135, 0x2c6: 136, 0x2030: 137, 0x160: 138, 0x2039: 139, 0x152: 140, 0x17d: 142, 0x2018: 145, 0x2019: 146, 0x201c: 147, 0x201d: 148, 0x2022: 149, 0x2013: 150, 0x2014: 151, 0x2dc: 152, 0x2122: 153, 0x161: 154, 0x203a: 155, 0x153: 156, 0x17e: 158, 0x178: 159 };
function pdfString(s) {
  let out = '(';
  for (const ch of String(s).replace(/♭/g, 'b').replace(/♯/g, '#').replace(/♮/g, '')) {
    let c = ch.codePointAt(0);
    if (c > 255) c = WIN[c] ?? 63;
    if (c === 40 || c === 41 || c === 92) out += '\\' + String.fromCharCode(c);
    else if (c < 32 || c > 126) out += '\\' + c.toString(8).padStart(3, '0');
    else out += String.fromCharCode(c);
  }
  return out + ')';
}
let ctx = null;
const widthOf = (txt, size, b, i) => {
  if (!ctx) { try { ctx = document.createElement('canvas').getContext('2d'); } catch { ctx = null; } }
  if (!ctx) return txt.length * size * .5;
  ctx.font = `${i ? 'italic ' : ''}${b ? 700 : 400} ${size * 40}px "Times New Roman", Times, serif`;
  return ctx.measureText(txt).width / 40;
};

async function deflate(bytes) {
  if (typeof CompressionStream === 'undefined') return null;
  try { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()); } catch { return null; }
}

/** pages: the pages of engrave(); sp: the staff space in mm; meta: {title, author}. Returns a Blob. */
export async function pagesToPdf(pages, sp, glyphs, meta = {}) {
  const k = (sp * 72) / 25.4, enc = new TextEncoder(), FONTS = { '00': 'Times-Roman', 10: 'Times-Bold', '01': 'Times-Italic', 11: 'Times-BoldItalic' };
  const objs = [], add = (body) => { objs.push(body); return objs.length; };
  const fontIds = Object.fromEntries(Object.entries(FONTS).map(([key, name]) => [key, add(enc.encode(`<< /Type /Font /Subtype /Type1 /BaseFont /${name} /Encoding /WinAnsiEncoding >>`))]));
  const pagesId = add(null), pageIds = [];
  const glyphCache = new Map(), gp = (n) => { if (!glyphCache.has(n)) glyphCache.set(n, pathOps(glyphs[n]?.[0] || '')); return glyphCache.get(n); };
  for (const p of pages) {
    const W = p.w * k, H = p.h * k;
    let s = `q ${n3(k)} 0 0 ${n3(-k)} 0 ${n3(H)} cm 0 g 0 G 0 J `;
    for (const o of p.ops) {
      switch (o.k) {
        case 'g': if (!o.ghost) s += `q ${n3(o.s || 1)} 0 0 ${n3(o.s || 1)} ${n3(o.x)} ${n3(o.y)} cm ${gp(o.n)}f Q `; break;
        case 'l': s += `${n3(o.w)} w ${o.dash ? `[${o.dash}] 0 d ` : ''}${n3(o.x1)} ${n3(o.y1)} m ${n3(o.x2)} ${n3(o.y2)} l S ${o.dash ? '[] 0 d ' : ''}`; break;
        case 'r': s += `${n3(o.x)} ${n3(o.y)} ${n3(o.w)} ${n3(o.h)} re f `; break;
        case 'p': s += pathOps(o.d) + 'f '; break;
        case 'sp': s += `${n3(o.w)} w ${pathOps(o.d)}S `; break;
        case 't': {
          const key = (o.b ? '1' : '0') + (o.i ? '1' : '0'), w = widthOf(o.txt, o.s, o.b, o.i);
          const x = o.a === 'middle' ? o.x - w / 2 : o.a === 'end' ? o.x - w : o.x;
          s += `BT /F${key} ${n3(o.s)} Tf 1 0 0 -1 ${n3(x)} ${n3(o.y)} Tm ${pdfString(o.txt)} Tj ET `;
          break;
        }
      }
    }
    s += 'Q';
    const raw = enc.encode(s), z = await deflate(raw);
    const stream = z || raw;
    const head = enc.encode(`<< /Length ${stream.length}${z ? ' /Filter /FlateDecode' : ''} >>\nstream\n`), tail = enc.encode('\nendstream');
    const body = new Uint8Array(head.length + stream.length + tail.length);
    body.set(head); body.set(stream, head.length); body.set(tail, head.length + stream.length);
    const cid = add(body);
    const fonts = Object.entries(fontIds).map(([key, id]) => `/F${key} ${id} 0 R`).join(' ');
    pageIds.push(add(enc.encode(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${n3(W)} ${n3(H)}] /Resources << /Font << ${fonts} >> >> /Contents ${cid} 0 R >>`)));
  }
  objs[pagesId - 1] = enc.encode(`<< /Type /Pages /Kids [${pageIds.map((i) => i + ' 0 R').join(' ')}] /Count ${pageIds.length} >>`);
  const info = add(enc.encode(`<< /Title ${pdfString(meta.title || '')} /Author ${pdfString(meta.author || '')} /Creator (SavScores) /Producer (SavScores) >>`));
  const catalog = add(enc.encode(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`));
  const parts = [enc.encode('%PDF-1.5\n%\xE2\xE3\xCF\xD3\n')], offs = [];
  let len = parts[0].length;
  objs.forEach((b, i) => { offs.push(len); const h = enc.encode(`${i + 1} 0 obj\n`), e = enc.encode('\nendobj\n'); parts.push(h, b, e); len += h.length + b.length + e.length; });
  const xref = `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${len}\n%%EOF`;
  parts.push(enc.encode(xref));
  return new Blob(parts, { type: 'application/pdf' });
}
