/**
 * A page of the engraver (engrave.js) as SVG: in the editor (inline, with the groups of the events to select them) and in the
 * files (SVG, PNG, the pictures of the home). The symbols are defined once and used where they are needed.
 */
import { G } from './glyphs.js';
import { SERIF, SANS } from './engrave.js';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const n3 = (v) => Math.round(v * 1000) / 1000;
const gid = (n) => 'g-' + n.replace(/[^A-Za-z0-9_-]/g, '_');

/**
 * opt: {mm: the size of a staff space in mm (width and height in mm), px: width in pixels, fonts: CSS of the typefaces,
 * ink, paper (colours), groups: the events as <g data-r> (the editor), bg: false for no background}
 */
export function pageSVG(page, opt = {}) {
  const ink = opt.ink || '#111', used = new Set();
  for (const o of page.ops) if (o.k === 'g') used.add(o.n);
  const defs = [...used].map((n) => `<path id="${gid(n)}" d="${G[n][0]}"/>`).join('');
  let body = '', depth = 0;
  for (const o of page.ops) {
    switch (o.k) {
      case 'g': body += `<use href="#${gid(o.n)}" x="${n3(o.x / (o.s || 1))}" y="${n3(o.y / (o.s || 1))}"${o.s && o.s !== 1 ? ` transform="scale(${o.s})"` : ''}${o.nr && opt.groups ? ` data-n="${o.nr}"` : ''}${o.ghost ? ' class="ghost"' : ''}/>`; break;
      case 'l': body += `<line x1="${n3(o.x1)}" y1="${n3(o.y1)}" x2="${n3(o.x2)}" y2="${n3(o.y2)}" stroke-width="${o.w}"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}/>`; break;
      case 'r': body += `<rect x="${n3(o.x)}" y="${n3(o.y)}" width="${n3(o.w)}" height="${n3(o.h)}"/>`; break;
      case 'p': body += `<path d="${o.d}"/>`; break;
      case 'sp': body += `<path d="${o.d}" fill="none" stroke-width="${o.w}"/>`; break;
      case 't': body += `<text x="${n3(o.x)}" y="${n3(o.y)}" font-size="${o.s}"${o.a !== 'start' ? ` text-anchor="${o.a}"` : ''}${o.b ? ' font-weight="700"' : ''}${o.i ? ' font-style="italic"' : ''}${o.f === 'sans' ? ' class="sans"' : ''}>${esc(o.txt)}</text>`; break;
      case 'o': if (opt.groups) { body += `<g data-r="${o.r}">`; depth++; } break;
      case 'c': if (opt.groups && depth) { body += '</g>'; depth--; } break;
    }
  }
  while (depth-- > 0) body += '</g>';
  const size = opt.mm ? ` width="${n3(page.w * opt.mm)}mm" height="${n3(page.h * opt.mm)}mm"` : opt.px ? ` width="${Math.round(opt.px)}" height="${Math.round((opt.px * page.h) / page.w)}"` : '';
  const style = `${opt.fonts || ''}text{font-family:${SERIF.replace(/"/g, "'")};fill:${ink}}text.sans{font-family:${SANS.replace(/"/g, "'")}}line,path[fill=none]{stroke:${ink};stroke-linecap:butt}.ghost{opacity:.35}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n3(page.w)} ${n3(page.h)}"${size} fill="${ink}"><style>${style}</style><defs>${defs}</defs>${opt.bg === false ? '' : `<rect width="100%" height="100%" fill="${opt.paper || '#fff'}"/>`}${body}</svg>`;
}
