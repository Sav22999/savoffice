/**
 * Rich Text Format (.rtf), writing and reading, without libraries: an .rtf opened from SavDrive is saved back as an .rtf.
 *   writing: paragraphs with their alignment, indent and spacing; headings (styles «heading 1–4», so Word and LibreOffice
 *            see them as headings), Title, Subtitle, Quote, Code and Callout; bold, italic, underline, strikethrough,
 *            superscript and subscript, small capitals, colours, highlight, sizes and typefaces of the text; links; lists
 *            (bullets, numbers, check boxes, one inside another); tables; lines; pictures (PNG or JPEG); footnotes; page
 *            breaks; header and footer with their fields; page size and margins.
 *   reading: the same things back, so a file written here opens as it was (written again, it does not change). What a file
 *            written elsewhere may have and is not read (rtfUnread): embedded objects, drawn shapes, comments and pictures
 *            that are not PNG or JPEG; such a file is not written over unless the person chooses so.
 */
import { cleanBlocks, esc, newId } from './clean.js';
import { DEFAULTS, FONTS, SIZES, pageMM } from './settings.js';
import { prepare } from './odf.js';

const TW = 56.6929; // twips in a millimetre
const tw = (mm) => Math.round(mm * TW);
const WIN = '€\x81‚ƒ„…†‡ˆ‰Š‹Œ\x8dŽ\x8f\x90‘’“”•–—˜™š›œ\x9džŸ';
const cp1252 = (n) => (n >= 0x80 && n < 0xa0 ? WIN[n - 0x80] : String.fromCharCode(n));
const hexOf = (c) => {
  const v = String(c || '').trim(), m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(v), r = /^rgba?\((\d+)[ ,]+(\d+)[ ,]+(\d+)/i.exec(v);
  if (m) return '#' + (m[1].length === 3 ? [...m[1]].map((x) => x + x).join('') : m[1]).toLowerCase();
  if (r) return '#' + [r[1], r[2], r[3]].map((x) => Math.min(255, +x).toString(16).padStart(2, '0')).join('');
  return '';
};
const knownFont = (f) => FONTS.find((x) => x.toLowerCase() === String(f || '').toLowerCase());
// the styles a file of SavDocuments names (Word and LibreOffice know the headings by these names)
const STYLE = { h1: 1, h2: 2, h3: 3, h4: 4, quote: 10, code: 11, callout: 12, title: 15, subtitle: 16 };
const LINE = 1.18; // the spacing of a line of Word, in SavDocuments (as in docx.js)

/** Text as RTF: the special characters escaped, the others as \uN? (any program reads them). */
const rtfText = (s) => String(s).replace(/[\\{}]/g, '\\$&').replace(/\t/g, '\\tab ').replace(/\r?\n/g, '\\line ')
  .replace(/[^\x20-\x7e]/g, (c) => { const n = c.charCodeAt(0); return n < 0x20 ? '' : `\\u${n > 32767 ? n - 65536 : n}?`; });

// ------------------------------------------------------------------ writing

export async function toRtf(d) {
  const s = { ...DEFAULTS, ...d.settings }, [pw, ph] = pageMM(s), textW = tw(pw - s.ml - s.mr), fs = s.fontSize || 11;
  const { blocks, pics } = await prepare(d);
  const fonts = [s.font || 'Calibri', s.headFont || s.font || 'Calibri', 'Courier New'];
  const colors = ['', hexOf(s.color) || '#1c1c1c', hexOf(s.headColor) || hexOf(s.color) || '#1c1c1c', hexOf(s.accent) || '#0f6e56', '#eef4fb', '#b9c4bd'];
  const fontIx = (f) => { const n = String(f || '').split(',')[0].replace(/["']/g, '').trim(); if (!n) return 0; let i = fonts.indexOf(n); if (i < 0) i = fonts.push(n) - 1; return i; };
  const colorIx = (c) => { const h = hexOf(c); if (!h) return 0; let i = colors.indexOf(h); if (i < 0) i = colors.push(h) - 1; return i; };
  const half = (pt) => Math.round(pt * 2);
  const base = `\\f0\\fs${half(fs)}\\cf1 `, head = (l) => `\\b\\f1\\cf2\\fs${half(fs * [1.9, 1.5, 1.25, 1.1][l - 1])} `;
  let pageBefore = false;
  /** The start of a paragraph: its style, then the spacing of the document. */
  const para = (props = '') => { const p = `\\pard\\plain${props}${pageBefore ? '\\pagebb' : ''}\\sa${Math.round((s.gap ?? 8) * 20)}\\sl${Math.round(((s.line || 1.5) / LINE) * 240)}\\slmult1`; pageBefore = false; return p; };
  const alignOf = (n) => ({ center: '\\qc', right: '\\qr', end: '\\qr', justify: '\\qj' })[n.style?.textAlign] || '';
  const ptOf = (v) => { const m = /^([\d.]+)(pt|px|em)$/.exec(v || ''); return m ? +m[1] * (m[2] === 'px' ? 0.75 : m[2] === 'em' ? fs : 1) : 0; };
  const indentOf = (n) => (ptOf(n.style?.marginLeft) ? `\\li${Math.round(ptOf(n.style.marginLeft) * 20)}` : '') + (ptOf(n.style?.textIndent) ? `\\fi${Math.round(ptOf(n.style.textIndent) * 20)}` : '');

  /** The text of an element with its look: a group for each change. */
  const inline = (n) => [...n.childNodes].map((c) => {
    if (c.nodeType === 3) return rtfText(c.nodeValue.replace(/[ \t\r\n]+/g, ' '));
    if (c.nodeType !== 1) return '';
    const k = c.localName, inner = () => inline(c);
    if (k === 'br') return '\\line ';
    if (k === 'img') return picture(c.getAttribute('data-i'), 0);
    if (k === 'strong' || k === 'b') return `{\\b ${inner()}}`;
    if (k === 'em' || k === 'i') return `{\\i ${inner()}}`;
    if (k === 'u') return `{\\ul ${inner()}}`;
    if (k === 's') return `{\\strike ${inner()}}`;
    if (k === 'sub') return `{\\sub ${inner()}}`;
    if (k === 'code') return `{\\f2 ${inner()}}`;
    if (k === 'sup') {
      if (!c.hasAttribute('data-note')) return `{\\super ${inner()}}`;
      const note = new DOMParser().parseFromString(`<body>${c.getAttribute('data-note')}</body>`, 'text/html').body;
      return `{\\super\\chftn}{\\footnote\\pard\\plain\\f0\\fs${half(fs * 0.85)} {\\super\\chftn} ${inline(note)}}`;
    }
    if (k === 'a') {
      const href = c.getAttribute('href') || '';
      return href ? `{\\field{\\*\\fldinst{HYPERLINK "${rtfText(href.replace(/"/g, '%22'))}"}}{\\fldrslt{\\ul\\cf3 ${inner()}}}}` : inner();
    }
    let pre = '';
    const st = c.style || {};
    if (st.color && colorIx(st.color)) pre += `\\cf${colorIx(st.color)}`;
    if (st.backgroundColor && colorIx(st.backgroundColor)) pre += `\\chcbpat${colorIx(st.backgroundColor)}`;
    if (ptOf(st.fontSize)) pre += `\\fs${half(ptOf(st.fontSize))}`;
    if (st.fontFamily) pre += `\\f${fontIx(st.fontFamily)}`;
    if (st.fontVariant === 'small-caps') pre += '\\scaps';
    return pre ? `{${pre} ${inner()}}` : inner();
  }).join('');

  /** A picture of the document, as wide as on the page (pct: its share of the width of the text). */
  function picture(id, pct) {
    const p = pics[id];
    if (!p) return '';
    let hex = '';
    for (const b of p.data) hex += (b < 16 ? '0' : '') + b.toString(16);
    const w = Math.round(Math.min(textW, pct ? (textW * pct) / 100 : p.w * 15)), h = Math.round((w * p.h) / p.w);
    return `{\\pict${p.ext === 'png' ? '\\pngblip' : '\\jpegblip'}\\picw${p.w}\\pich${p.h}\\picwgoal${w}\\pichgoal${h}\n${hex.replace(/.{128}/g, '$&\n')}}`;
  }

  /**
   * A list and the lists inside it: a paragraph for each item. Each list of the document is a list of the \\listtable
   * (Word, LibreOffice and TextEdit number it themselves), its levels numbered or with bullets as its lists inside are;
   * the item also carries its bullet or number as text (\\listtext), for the programs that do not number. A list of
   * check boxes is written as its boxes, ☐ or ☑, before the text.
   */
  const lists = [];
  function list(n, lvl, out, ls = 0) {
    const ordered = n.localName === 'ol', check = n.classList.contains('check');
    if (!check && !ls) {
      const kinds = [];
      const walk = (x, l) => { if (kinds[l] == null) kinds[l] = x.localName === 'ol'; for (const li of x.children) for (const y of li.children) if (y.localName === 'ul' || y.localName === 'ol') walk(y, l + 1); };
      walk(n, 0);
      ls = lists.push(kinds) ;
    }
    let i = +(n.getAttribute('start') || 1);
    for (const li of n.children) {
      if (li.localName !== 'li') continue;
      const own = li.cloneNode(true);
      own.querySelectorAll(':scope > ul, :scope > ol').forEach((x) => x.remove());
      if (check) out.push(`${para(`\\li${360 * (lvl + 1)}\\fi-360`)}${base}${li.hasAttribute('data-c') ? '\\u9745?' : '\\u9744?'}\\tab ${inline(own)}\\par\n`);
      else out.push(`${para(`\\ls${ls}\\ilvl${Math.min(8, lvl)}\\li${360 * (lvl + 1)}\\fi-360`)}${base}{\\listtext ${ordered ? `${i}.` : lvl % 2 ? '\\u9702?' : '\\u8226?'}\\tab}${inline(own)}\\par\n`);
      for (const sub of li.children) if (sub.localName === 'ul' || sub.localName === 'ol') list(sub, lvl + 1, out, sub.classList.contains('check') ? 0 : ls);
      i++;
    }
  }

  function table(n, out) {
    const rows = [...n.querySelectorAll(':scope > tbody > tr, :scope > tr')];
    const cols = Math.max(1, ...rows.map((r) => [...r.children].reduce((a, c) => a + (+c.getAttribute('colspan') || 1), 0)));
    const ws = [...n.querySelectorAll(':scope > colgroup > col')].map((c) => parseFloat(c.style.width) || 0);
    const edges = [];
    let at = 0;
    for (let c = 0; c < cols; c++) { at += ws.length === cols && ws[c] ? (textW * ws[c]) / 100 : textW / cols; edges.push(Math.round(at)); }
    const line = n.classList.contains('bare') ? '' : '\\brdrs\\brdrw10\\brdrcf5';
    const pb = pageBefore ? '\\pagebb' : '';
    pageBefore = false;
    for (const r of rows) {
      let row = '\\trowd\\trgaph108\\trleft0', cells = '', col = 0;
      for (const c of r.children) {
        col += +c.getAttribute('colspan') || 1;
        const bg = colorIx(c.style.backgroundColor);
        row += (line ? `\\clbrdrt${line}\\clbrdrl${line}\\clbrdrb${line}\\clbrdrr${line}` : '') + (bg ? `\\clcbpat${bg}` : '') + `\\cellx${edges[Math.min(col, cols) - 1]}`;
        const parts = [...c.childNodes].some((x) => x.nodeType === 1 && /^(p|h\d|ul|ol)$/.test(x.localName)) ? [...c.children] : [c];
        const body = parts.map((x) => (c.localName === 'th' ? `{\\b ${inline(x)}}` : inline(x))).join(`\\par\\pard\\plain\\intbl${alignOf(c)}${base}`);
        cells += `\\pard\\plain\\intbl${pb && !cells && r === rows[0] ? pb : ''}${alignOf(c)}${base}${body}\\cell\n`;
      }
      out.push(`${row}\n${cells}\\row\n`);
    }
  }

  function block(n, out) {
    const k = n.localName;
    if (k === 'p') {
      const cls = n.classList, al = alignOf(n) + indentOf(n);
      if (cls.contains('title')) return out.push(`${para(`\\s${STYLE.title}${al}`)}\\b\\f1\\cf2\\fs${half(fs * 2.6)} ${inline(n)}\\par\n`);
      if (cls.contains('subtitle')) return out.push(`${para(`\\s${STYLE.subtitle}${al}`)}\\f1\\cf3\\fs${half(fs * 1.35)} ${inline(n)}\\par\n`);
      const size = cls.contains('lead') ? `\\fs${half(fs * 1.15)} ` : cls.contains('small') ? `\\fs${half(fs * 0.85)} ` : '';
      return out.push(`${para(al)}${base}${size}${inline(n)}\\par\n`);
    }
    if (/^h[1-4]$/.test(k)) {
      const l = +k[1];
      return out.push(`${para(`\\s${l}\\outlinelevel${l - 1}\\keepn\\sb${Math.round(fs * 20)}${alignOf(n)}`)}${head(l)}${inline(n)}\\par\n`);
    }
    if (k === 'ul' || k === 'ol') return list(n, 0, out);
    if (k === 'table') return table(n, out);
    if (k === 'hr') return out.push(`${para('\\brdrb\\brdrs\\brdrw10\\brsp40\\brdrcf5')}${base}\\par\n`);
    if (k === 'pre') return out.push(`${para(`\\s${STYLE.code}\\cbpat4`)}\\f2\\fs${half(fs * 0.9)}\\cf1 ${rtfText(n.textContent)}\\par\n`);
    if (k === 'figure') {
      const img = n.querySelector('img'), cap = n.querySelector('figcaption');
      const a = { l: '', r: '\\qr' }[n.getAttribute('data-a')] ?? '\\qc';
      if (img) out.push(`${para(a)}${base}${picture(img.getAttribute('data-i'), +(n.getAttribute('data-w') || 0))}\\par\n`);
      if (cap && cap.textContent.trim()) out.push(`${para('\\qc')}${base}\\i\\fs${half(fs * 0.85)} ${inline(cap)}\\par\n`);
      return;
    }
    if (k === 'blockquote') {
      const kids = [...n.children].some((x) => x.localName === 'p') ? [...n.children] : [n];
      for (const x of kids) out.push(`${para(`\\s${STYLE.quote}\\li720`)}${base}\\i ${inline(x)}\\par\n`);
      return;
    }
    if (k === 'div') {
      if (n.classList.contains('pb')) { pageBefore = true; return; }
      if (n.classList.contains('vfill')) return out.push(`${para()}${base}\\par\n`);
      if (n.classList.contains('toc')) return;
      if (n.classList.contains('callout')) {
        const kids = [...n.children].some((x) => /^(p|ul|ol|h\d)$/.test(x.localName)) ? [...n.children] : [n];
        for (const x of kids) out.push(`${para(`\\s${STYLE.callout}\\li240\\ri240\\cbpat4`)}${base}${inline(x)}\\par\n`);
        return;
      }
      for (const x of n.children) block(x, out); // beside: its picture, then its text
      return;
    }
    out.push(`${para()}${base}${inline(n)}\\par\n`);
  }

  const doc = new DOMParser(), body = [];
  for (const b of blocks) for (const n of doc.parseFromString(b.h, 'text/html').body.children) block(n, body);
  // header and footer: left, centre and right on tab stops; {page}, {pages} and {date} as fields
  const field = (x) => (x === '{page}' ? '{\\field{\\*\\fldinst PAGE}{\\fldrslt 1}}' : x === '{pages}' ? '{\\field{\\*\\fldinst NUMPAGES}{\\fldrslt 1}}' : x === '{date}' ? '{\\field{\\*\\fldinst DATE}{\\fldrslt 1}}' : x === '{title}' ? rtfText(d.title || '') : rtfText(x));
  const band = (z = {}) => (z.l || z.c || z.r ? `\\pard\\plain\\tqc\\tx${Math.round(textW / 2)}\\tqr\\tx${textW}\\f0\\fs${half(fs * 0.85)}\\cf1 ` + [z.l, z.c, z.r].map((t) => (t || '').split(/(\{page\}|\{pages\}|\{title\}|\{date\})/).map(field).join('')).join('\\tab ') + '\\par' : '');
  const hb = band(s.header), fb = band(s.footer);
  // the tables of the typefaces and colours come last: the text added the ones it uses
  const rgb = (c) => `\\red${parseInt(c.slice(1, 3), 16)}\\green${parseInt(c.slice(3, 5), 16)}\\blue${parseInt(c.slice(5, 7), 16)};`;
  const sty = (n, props, name) => `{\\s${n}${props}\\sbasedon0\\snext0 ${name};}`;
  const top = `{\\rtf1\\ansi\\ansicpg1252\\deff0\\uc1\n`
    + `{\\fonttbl${fonts.map((f, i) => `{\\f${i}${i === 2 ? '\\fmodern' : '\\fswiss'}\\fcharset0 ${rtfText(f)};}`).join('')}}\n`
    + `{\\colortbl;${colors.slice(1).map(rgb).join('')}}\n`
    + `{\\stylesheet{\\s0\\f0\\fs${half(fs)} Normal;}${[1, 2, 3, 4].map((l) => sty(l, `\\outlinelevel${l - 1}\\keepn${head(l).trim()}`, `heading ${l}`)).join('')}`
    + sty(STYLE.quote, `\\li720\\i\\f0\\fs${half(fs)}`, 'Quote') + sty(STYLE.code, `\\f2\\fs${half(fs * 0.9)}`, 'Code') + sty(STYLE.callout, `\\li240\\ri240\\f0\\fs${half(fs)}`, 'Callout')
    + sty(STYLE.title, `\\b\\f1\\fs${half(fs * 2.6)}`, 'Title') + sty(STYLE.subtitle, `\\f1\\fs${half(fs * 1.35)}`, 'Subtitle') + '}\n'
    + (lists.length ? `{\\*\\listtable${lists.map((kinds, k) => `{\\list\\listtemplateid${k + 1}\\listhybrid${Array.from({ length: 9 }, (_, l) => (kinds[l] ?? false)
      ? `{\\listlevel\\levelnfc0\\levelnfcn0\\leveljc0\\leveljcn0\\levelfollow0\\levelstartat1\\levelspace0\\levelindent0{\\leveltext\\'02\\'0${l}.;}{\\levelnumbers\\'01;}\\fi-360\\li${360 * (l + 1)}\\lin${360 * (l + 1)} }`
      : `{\\listlevel\\levelnfc23\\levelnfcn23\\leveljc0\\leveljcn0\\levelfollow0\\levelstartat1\\levelspace0\\levelindent0{\\leveltext\\'01${l % 2 ? '\\u9702 ?' : '\\u8226 ?'};}{\\levelnumbers;}\\fi-360\\li${360 * (l + 1)}\\lin${360 * (l + 1)} }`).join('')}{\\listname ;}\\listid${k + 1}}`).join('')}}\n`
      + `{\\*\\listoverridetable${lists.map((_, k) => `{\\listoverride\\listid${k + 1}\\listoverridecount0\\ls${k + 1}}`).join('')}}\n` : '')
    + `{\\*\\generator SavDocuments;}{\\info{\\title ${rtfText(d.title || '')}}}\n`
    + `\\paperw${tw(pw)}\\paperh${tw(ph)}\\margl${tw(s.ml)}\\margr${tw(s.mr)}\\margt${tw(s.mt)}\\margb${tw(s.mb)}${s.landscape ? '\\landscape' : ''}\\headery${tw(s.mt / 2)}\\footery${tw(s.mb / 2)}${s.firstPage ? '' : '\\titlepg'}\\pgnstart${s.startPage || 1}\n`
    + (hb ? `{\\header ${hb}}\n` : '') + (fb ? `{\\footer ${fb}}\n` : '');
  return new Blob([top, body.join(''), '}\n'], { type: 'application/rtf' });
}

// ------------------------------------------------------------------ reading

const SKIP = new Set(['fonttbl', 'colortbl', 'stylesheet', 'info', 'listtable', 'listoverridetable', 'rsidtbl', 'themedata', 'colorschememapping', 'datastore', 'latentstyles', 'generator', 'xmlnstbl', 'mmathPr', 'pgdsctbl', 'nonshppict', 'object', 'headerl', 'headerf', 'footerl', 'footerf', 'bkmkstart', 'bkmkend', 'annotation', 'atnid', 'atnauthor', 'atndate', 'atrfstart', 'atrfend', 'pnseclvl', 'shp', 'shpinst', 'shptxt', 'sp', 'sn', 'sv', 'docvar', 'wgrffmtfilter', 'revtbl', 'filetbl', 'protusertbl', 'background', 'pgptbl', 'xe', 'tc', 'template', 'userprops', 'ftnsep', 'ftnsepc', 'aftnsep', 'aftnsepc', 'fldtype', 'formfield', 'datafield']);
// the groups of \* that are read (the others are skipped, as RTF asks)
const STARRED = new Set(['footnote', 'fldinst', 'shppict', 'pn', 'listtext']);
const HIGHLIGHT = ['', '#000000', '#0000ff', '#00ffff', '#00ff00', '#ff00ff', '#ff0000', '#ffff00', '', '#000080', '#008080', '#008000', '#800080', '#800000', '#808000', '#808080', '#c0c0c0'];

/** Where the group that opens at `at` ends (the index of its «}»). */
function groupEnd(src, at) {
  for (let i = at, depth = 0; i < src.length; i++) {
    const c = src[i];
    if (c === '\\') { i++; continue; }
    if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return i;
  }
  return src.length - 1;
}
/** The groups right inside the group of a table of the file ({\fonttbl …}, {\stylesheet …}): their text. */
function tableEntries(src, word) {
  const at = src.indexOf('{\\' + word);
  if (at < 0) return [];
  const end = groupEnd(src, at), out = [];
  for (let i = at + 1; i < end; i++) {
    if (src[i] === '\\') { i++; continue; }
    if (src[i] === '{') { const e = groupEnd(src, i); out.push(src.slice(i + 1, e)); i = e; }
  }
  return out;
}
const entryName = (t) => t.replace(/\{[^{}]*\}/g, '').replace(/\\'[0-9a-f]{2}/gi, '').replace(/\\[a-z]+-?\d* ?/gi, '').replace(/;\s*$/, '').trim();

/**
 * Whether an .rtf has parts SavDocuments does not read (they would be lost if it were written over): embedded objects,
 * drawn shapes, comments, pictures that are not PNG or JPEG (the copies Word adds for older programs do not count).
 */
export function rtfUnread(text) {
  let t = text, i;
  while ((i = t.indexOf('{\\nonshppict')) >= 0) t = t.slice(0, i) + t.slice(groupEnd(t, i) + 1);
  return /\\(object|shp|annotation|atrfstart)(?![a-z])|\\(emfblip|wmetafile|macpict|dibitmap|wbitmap)(?![a-z])/.test(t);
}

/** An .rtf as a document: {title, settings, blocks, images}. */
export function fromRtf(buf) {
  const src = typeof buf === 'string' ? buf : new TextDecoder('latin1').decode(buf);
  if (!/^\s*\{\\rtf/.test(src)) throw new Error('file_invalid');
  // what the tables of the file name: colours, typefaces, styles (headings, quotes, title…)
  const colors = [''], fonts = {}, styles = {};
  const ct = /\{\\colortbl\s*(;?)([^}]*)\}/.exec(src);
  if (ct) { if (!ct[1]) colors.length = 0; for (const c of ct[2].split(';').slice(0, -1)) { const r = /\\red(\d+)/.exec(c), g = /\\green(\d+)/.exec(c), b = /\\blue(\d+)/.exec(c); colors.push(r || g || b ? '#' + [r, g, b].map((x) => (+(x?.[1] || 0)).toString(16).padStart(2, '0')).join('') : ''); } }
  for (const e of tableEntries(src, 'fonttbl')) { const n = /^\s*\\f(\d+)/.exec(e); if (n) fonts[n[1]] = entryName(e); }
  for (const e of tableEntries(src, 'stylesheet')) {
    const n = /^\s*(?:\\\*)?\s*\\s(\d+)(?!\d)/.exec(e);
    if (!n) continue;
    const name = entryName(e).toLowerCase(), lv = /^heading\s*(\d)/.exec(name), ol = /\\outlinelevel(\d)/.exec(e);
    styles[n[1]] = lv ? 'h' + Math.min(4, +lv[1]) : ol && +ol[1] < 4 ? 'h' + (+ol[1] + 1) : /^(quote|intense quote|citazione|quotations)/.test(name) ? 'q' : /^(code|html preformatted|preformatted text|codice)/.test(name) ? 'pre'
      : /^callout/.test(name) ? 'callout' : /^(title|titolo)$/.test(name) ? 'title' : /^(subtitle|sottotitolo)$/.test(name) ? 'subtitle' : '';
  }
  // the lists of the \\listtable: which of their levels are numbered (\\levelnfc 23 is a bullet, 255 nothing)
  const listKinds = {}, lsList = {};
  for (const e of tableEntries(src, '*\\listtable')) { const id = /\\listid(-?\d+)/.exec(e.replace(/\{[\s\S]*\}/g, ''))?.[1] ?? /\\listid(-?\d+)\s*$/.exec(e)?.[1]; if (id != null) listKinds[id] = [...e.matchAll(/\\levelnfc(\d+)/g)].map((m) => !['23', '255'].includes(m[1])); }
  for (const e of tableEntries(src, '*\\listoverridetable')) { const id = /\\listid(-?\d+)/.exec(e)?.[1], ls = /\\ls(\d+)/.exec(e)?.[1]; if (id != null && ls != null) lsList[ls] = id; }
  const settings = structuredClone(DEFAULTS), images = {}, items = [];
  const num = (re, d) => { const m = re.exec(src); return m ? +m[1] : d; };
  const mm = (t) => Math.round(t / TW);
  const pw = mm(num(/\\paperw(\d+)/, tw(210))), ph = mm(num(/\\paperh(\d+)/, tw(297)));
  settings.size = 'custom';
  for (const [n, [w, h]] of Object.entries(SIZES)) if (settings.size === 'custom' && Math.abs(Math.min(pw, ph) - w) <= 2 && Math.abs(Math.max(pw, ph) - h) <= 2) settings.size = n;
  settings.landscape = /\\landscape(?![a-z])/.test(src) || pw > ph;
  settings.w = Math.min(pw, ph); settings.h = Math.max(pw, ph);
  for (const [k, re] of [['ml', /\\margl(\d+)/], ['mr', /\\margr(\d+)/], ['mt', /\\margt(\d+)/], ['mb', /\\margb(\d+)/]]) settings[k] = mm(num(re, tw(DEFAULTS[k])));
  if (/\\titlepg(?![a-z])/.test(src)) settings.firstPage = false;
  const sp = /\\pgnstart(\d+)/.exec(src); if (sp) settings.startPage = +sp[1] || 1;
  const title = entryName((/\{\\title\s+([^}]*)\}/.exec(src)?.[1] || '').replace(/\\u(-?\d+)\??/g, (m, n) => String.fromCharCode((+n + 65536) % 65536)).replace(/\\'([0-9a-f]{2})/gi, (m, h) => cp1252(parseInt(h, 16))));

  // how much text has each size, typeface and colour (in the text and in the headings): the most is the document's
  const count = { fs: new Map(), f: new Map(), cf: new Map(), hf: new Map(), hcf: new Map(), sa: new Map(), sl: new Map() };
  const add = (m, k, n) => m.set(k, (m.get(k) || 0) + n);
  const most = (m, d) => [...m].sort((a, b) => b[1] - a[1])[0]?.[0] ?? d;
  const fresh = () => ({ b: 0, i: 0, u: 0, s: 0, sup: 0, sub: 0, fs: 24, f: '0', cf: 0, cb: '', caps: 0, href: '' });
  const freshPara = () => ({ align: '', style: '', outline: -1, list: false, ls: 0, lvl: 0, li: 0, fi: 0, intbl: false, pagebb: false, ordered: null, border: false, sa: null, sl: null });
  let st = { f: fresh(), dest: '', uc: 1 }, pp = freshPara();
  const stack = [];
  let chunks = [], fieldInst = '', pntext = '', note = null, band = null, pict = null, hex = [];
  let rows = [], row = [], cell = [];
  const isHead = () => pp.outline >= 0 || /^(h\d|title|subtitle)$/.test(pp.style);
  const put = (t) => {
    if (!t) return;
    if (band) { band.text += t; return; }
    if (note) { note.push({ t, f: { ...st.f } }); return; }
    if (isHead()) { add(count.hf, st.f.f, t.length); add(count.hcf, st.f.cf, t.length); }
    else { add(count.fs, st.f.fs, t.length); add(count.f, st.f.f, t.length); add(count.cf, st.f.cf, t.length); }
    const last = chunks.at(-1), f = st.f;
    if (last && last.t != null && JSON.stringify(last.f) === JSON.stringify(f)) last.t += t; else chunks.push({ t, f: { ...f } });
  };
  const closeTable = () => { if (row.length) rows.push(row); row = []; if (rows.length) items.push({ type: 'table', rows }); rows = []; };
  const endPara = () => {
    const p = { ...pp, chunks, pntext };
    chunks = []; pntext = '';
    if (pp.intbl) { if (pp.pagebb && !rows.length && !row.length && !cell.length) items.push({ type: 'pb' }); cell.push(p); return; }
    if (rows.length || row.length) closeTable();
    if (pp.pagebb) items.push({ type: 'pb' });
    if (!isHead() && !pp.list) { if (pp.sa != null) add(count.sa, pp.sa, 1); if (pp.sl != null) add(count.sl, pp.sl, 1); }
    items.push({ type: 'p', ...p });
  };
  const textW = tw((settings.landscape ? settings.h : settings.w) - settings.ml - settings.mr);
  const figure = () => {
    if (!pict?.kind || hex.length < 16) return;
    const hs = hex.join(''), bytes = new Uint8Array(hs.length >> 1);
    for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hs.substr(i * 2, 2), 16);
    const id = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
    images[id] = new Blob([bytes], { type: pict.kind });
    const goal = pict.wgoal ? (pict.wgoal * (pict.scalex || 100)) / 100 : 0;
    chunks.push({ img: id, w: goal ? Math.min(100, Math.round((goal / textW) * 100)) : 0, f: { ...st.f } });
  };
  const text = (ch) => { if (st.dest === 'fldinst') fieldInst += ch; else if (st.dest === 'pntext') pntext += ch; else if (st.dest !== 'skip' && st.dest !== 'pn' && st.dest !== 'pict') put(ch); };
  const body = () => st.dest === '' || st.dest === 'link';

  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (c === '{') { stack.push(st); st = { ...st, f: { ...st.f }, first: true, star: false, href: undefined, field: undefined, skipChars: 0 }; continue; }
    if (c === '}') {
      const was = st;
      st = stack.pop() || st;
      if (was.dest !== st.dest) {
        if (was.dest === 'pict') { figure(); pict = null; hex = []; }
        else if (was.dest === 'footnote' && note) { const n = note; note = null; chunks.push({ note: n, f: { ...st.f } }); }
        else if ((was.dest === 'header' || was.dest === 'footer') && band) {
          const p = band.text.replace(/[ \n]+$/, '').split('\t');
          settings[band.kind] = p.length > 2 ? { l: p[0], c: p[1], r: p.slice(2).join(' ') } : p.length === 2 ? { l: p[0], c: '', r: p[1] } : { l: '', c: p[0], r: '' };
          for (const k of 'lcr') settings[band.kind][k] = settings[band.kind][k].trim().slice(0, 120);
          band = null;
        } else if (was.dest === 'fldinst') { st.href = /HYPERLINK\s+(?:\\l\s+)?"([^"]*)"/.exec(fieldInst)?.[1] || ''; st.field = /^\s*(PAGE|NUMPAGES|DATE)\b/.exec(fieldInst)?.[1] || ''; }
      }
      continue;
    }
    if (c === '\\') {
      const m = /^([a-z]+)(-?\d+)? ?|^'([0-9a-f]{2})|^([\s\S])/i.exec(src.slice(i + 1, i + 40));
      if (!m) continue;
      i += m[0].length;
      if (m[3]) { if (st.skipChars) { st.skipChars--; continue; } text(cp1252(parseInt(m[3], 16))); continue; }
      if (m[4]) {
        const sym = m[4];
        if (sym === '*') { st.star = true; continue; }
        if (sym === '\n' || sym === '\r') { if (body()) endPara(); continue; } // \<line end> is a \par
        text(sym === '~' ? '\u00a0' : sym === '_' ? '\u2011' : /[\\{}]/.test(sym) ? sym : '');
        continue;
      }
      const w = m[1], n = m[2] === undefined ? null : +m[2];
      // the first word of a group says what it holds
      if (st.first) {
        st.first = false;
        if (SKIP.has(w) || (st.star && !STARRED.has(w))) { st.dest = 'skip'; continue; }
      }
      if (st.dest === 'skip') continue;
      if (st.dest === 'pict') {
        if (w === 'pngblip') pict.kind = 'image/png'; else if (w === 'jpegblip') pict.kind = 'image/jpeg';
        else if (w === 'picwgoal') pict.wgoal = n; else if (w === 'picscalex') pict.scalex = n;
        else if (/^(emfblip|wmetafile|macpict|dibitmap|wbitmap|pmmetafile)$/.test(w)) pict.kind = '';
        continue;
      }
      if (st.dest === 'pn') {
        if (w === 'pnlvlblt') pp.ordered = false; else if (/^(pndec|pnucltr|pnlcltr|pnucrm|pnlcrm)$/.test(w)) pp.ordered = true;
        continue;
      }
      const para = body();
      switch (w) {
        case 'par': if (para) endPara(); else if (note) put('\n'); break;
        case 'line': put('\n'); break;
        case 'tab': if (st.dest === 'pntext') pntext += '\t'; else put('\t'); break;
        case 'emdash': text('—'); break; case 'endash': text('–'); break; case 'bullet': text('•'); break;
        case 'lquote': text('‘'); break; case 'rquote': text('’'); break; case 'ldblquote': text('“'); break; case 'rdblquote': text('”'); break;
        case 'u': text(String.fromCharCode(((n ?? 0) + 65536) % 65536)); st.skipChars = st.uc; break;
        case 'uc': st.uc = n ?? 1; break;
        case 'pard': if (para) pp = freshPara(); break;
        case 'plain': st.f = fresh(); break;
        case 'b': st.f.b = n === 0 ? 0 : 1; break; case 'i': st.f.i = n === 0 ? 0 : 1; break;
        case 'ul': st.f.u = n === 0 ? 0 : 1; break; case 'uld': case 'uldb': case 'ulw': case 'uldash': case 'ulth': st.f.u = 1; break; case 'ulnone': st.f.u = 0; break;
        case 'strike': case 'striked': st.f.s = n === 0 ? 0 : 1; break;
        case 'super': st.f.sup = 1; st.f.sub = 0; break; case 'sub': st.f.sub = 1; st.f.sup = 0; break; case 'nosupersub': st.f.sup = st.f.sub = 0; break;
        case 'scaps': st.f.caps = n === 0 ? 0 : 1; break;
        case 'fs': st.f.fs = n || 24; break;
        case 'f': st.f.f = String(n ?? 0); break;
        case 'cf': st.f.cf = n || 0; break;
        case 'chcbpat': case 'cb': st.f.cb = n ? colors[n] || '' : ''; break;
        case 'highlight': st.f.cb = n ? HIGHLIGHT[n] || '' : ''; break;
        case 'ql': if (para) pp.align = ''; break; case 'qc': if (para) pp.align = 'center'; break; case 'qr': if (para) pp.align = 'right'; break; case 'qj': if (para) pp.align = 'justify'; break;
        case 's': if (para) pp.style = styles[n] || ''; break;
        case 'outlinelevel': if (para && n != null && n < 4) pp.outline = n; break;
        case 'li': if (para) pp.li = n || 0; break; case 'fi': if (para) pp.fi = n || 0; break;
        case 'sa': if (para) pp.sa = n || 0; break; case 'sl': if (para && n > 0) pp.sl = n; break;
        case 'ilvl': if (para) pp.lvl = Math.min(4, n || 0); break;
        case 'ls': if (para) { pp.list = true; pp.ls = n || 0; } break;
        case 'brdrb': if (para) pp.border = true; break;
        case 'pagebb': if (para) pp.pagebb = true; break;
        case 'page': if (para) { if (chunks.length) endPara(); items.push({ type: 'pb' }); } break;
        case 'intbl': if (para) pp.intbl = true; break;
        case 'cell': if (para) { endPara(); row.push(cell); cell = []; } break;
        case 'nestcell': if (para) endPara(); break;
        case 'row': if (para) { if (cell.length) { row.push(cell); cell = []; } rows.push(row); row = []; } break;
        case 'pntext': case 'listtext': st.dest = 'pntext'; pp.list = true; pntext = ''; break;
        case 'pn': st.dest = 'pn'; pp.list = true; break;
        case 'pict': st.dest = 'pict'; pict = { kind: '' }; hex = []; break;
        case 'footnote': note = []; st.dest = 'footnote'; break;
        case 'header': case 'headerr': band = { kind: 'header', text: '' }; st.dest = 'header'; break;
        case 'footer': case 'footerr': band = { kind: 'footer', text: '' }; st.dest = 'footer'; break;
        case 'field': st.href = ''; st.field = ''; break;
        case 'fldinst': st.dest = 'fldinst'; fieldInst = ''; break;
        case 'fldrslt': {
          // the result of a field: a link carries its address; the page numbers and the date of a header become {page}, {pages}, {date}
          const outer = stack.at(-1) || {};
          if (outer.href) { st.f.href = outer.href; if (st.dest === '') st.dest = 'link'; }
          if (outer.field && band) { band.text += { PAGE: '{page}', NUMPAGES: '{pages}', DATE: '{date}' }[outer.field]; st.dest = 'skip'; }
          break;
        }
        default: break;
      }
      continue;
    }
    if (st.dest === 'skip' || st.dest === 'pn') continue;
    if (st.dest === 'pict') { if (/[0-9a-f]/i.test(c)) hex.push(c); continue; }
    if (c === '\r' || c === '\n') continue;
    if (st.skipChars) { st.skipChars--; continue; }
    if (st.first) st.first = false;
    text(c);
  }
  if (chunks.length) endPara();
  closeTable();

  // the look of the document: what most of its text has
  const fs = most(count.fs, 22), font = most(count.f, '0'), ink = most(count.cf, 0), hfont = most(count.hf, font), hink = most(count.hcf, ink);
  settings.fontSize = Math.max(6, Math.min(40, fs / 2));
  settings.font = knownFont(fonts[font]) || (/times|cambria|georgia|garamond/i.test(fonts[font] || '') ? 'Times New Roman' : DEFAULTS.font);
  settings.headFont = knownFont(fonts[hfont]) || settings.font;
  if (colors[ink]) settings.color = colors[ink];
  settings.headColor = colors[hink] || settings.color;
  const sa = most(count.sa, null), sl = most(count.sl, null);
  if (sa != null) settings.gap = Math.min(40, Math.round(sa / 20));
  if (sl != null) settings.line = Math.max(1, Math.min(3, Math.round((sl / 240) * LINE * 100) / 100));

  const run = (list, o = {}) => list.map((k) => {
    if (k.img) return `<img data-i="${k.img}">`;
    if (k.note) return `<sup class="fn" data-n="${esc(k.note.map((x) => x.t || '').join('').replace(/\s+/g, ' ').trim())}"></sup>`;
    let h = esc(k.t).replace(/\n/g, '<br>');
    const f = k.f, color = colors[f.cf] || '', ff = knownFont(fonts[f.f]);
    const style = (color && !o.noColor && color !== (o.head ? colors[hink] : colors[ink]) && !f.href && color !== '#000000' ? `color:${color};` : '') + (f.cb && f.cb !== '#ffffff' && !o.pre ? `background-color:${f.cb};` : '')
      + (!o.head && !o.pre && f.fs !== (o.size || fs) ? `font-size:${f.fs / 2}pt;` : '') + (!o.head && !o.pre && ff && f.f !== font && ff !== settings.font ? `font-family:'${ff}';` : '') + (f.caps ? 'font-variant:small-caps;' : '');
    if (style) h = `<span style="${style}">${h}</span>`;
    if (f.sup) h = `<sup>${h}</sup>`; if (f.sub) h = `<sub>${h}</sub>`;
    if (f.s) h = `<s>${h}</s>`; if (f.u && !f.href) h = `<u>${h}</u>`;
    if (f.i && !o.noI) h = `<em>${h}</em>`; if (f.b && !o.head) h = `<strong>${h}</strong>`;
    if (f.href) h = `<a href="${esc(f.href)}">${h}</a>`;
    return h;
  }).join('');
  const html = [], lists = []; // the lists open: [{tag, lvl}]
  const closeLists = () => { while (lists.length) html.push(`</li></${lists.pop().tag}>`); };
  for (const it of items) {
    // a box before the text: an item of a list of check boxes
    const box = it.type === 'p' && !it.list && /^([☐☑])\t/.exec(it.chunks[0]?.t || '');
    if (box) { Object.assign(it, { list: true, pntext: box[1], ordered: false, lvl: it.li > 360 ? Math.min(4, Math.round(it.li / 360) - 1) : 0 }); it.chunks[0].t = it.chunks[0].t.slice(2); }
    if (it.type !== 'p' || !it.list) closeLists();
    if (it.type === 'pb') { html.push('<div class="pb"></div>'); continue; }
    if (it.type === 'table') { html.push('<table><tbody>' + it.rows.map((r) => '<tr>' + r.map((c) => `<td${c[0]?.align ? ` style="text-align:${c[0].align}"` : ''}>${c.map((p) => run(p.chunks)).filter(Boolean).join('<br>') || '<br>'}</td>`).join('') + '</tr>').join('') + '</tbody></table>'); continue; }
    const only = it.chunks.length === 1 && it.chunks[0].img ? it.chunks[0] : null;
    if (only) { html.push(`<figure data-a="${{ center: 'c', right: 'r' }[it.align] || 'l'}"${only.w && only.w < 100 ? ` data-w="${only.w}"` : ''}><img data-i="${only.img}"></figure>`); continue; }
    if (it.border && !it.chunks.length) { html.push('<hr>'); continue; }
    const al = it.align ? ` style="text-align:${it.align}"` : '';
    const level = it.style?.startsWith('h') ? +it.style[1] : it.outline >= 0 ? it.outline + 1 : 0;
    if (level) { html.push(`<h${level}${al}>${run(it.chunks, { head: true }) || '<br>'}</h${level}>`); continue; }
    if (it.list) {
      const mark = it.pntext.replace(/\t/g, '').trim(), check = /^[☐☑]$/.test(mark), kinds = listKinds[lsList[it.ls]];
      const ordered = !check && (kinds?.[it.lvl] ?? it.ordered ?? /^[\dA-Za-z]{1,4}[.)]$/.test(mark));
      const lvl = it.lvl || (it.li > 360 ? Math.min(4, Math.round(it.li / 360) - 1) : 0), tag = ordered ? 'ol' : 'ul';
      while (lists.length && lists.at(-1).lvl > lvl) html.push(`</li></${lists.pop().tag}>`);
      // a list ends where another one begins (another \\ls), or where the kind of the items changes
      if (lists.length && lvl === 0 && lists[0].ls !== it.ls) closeLists();
      if (lists.length && lists.at(-1).lvl === lvl) { if (lists.at(-1).tag !== tag || lists.at(-1).check !== check) html.push(`</li></${lists.pop().tag}>`); else html.push('</li>'); }
      if (!lists.length || lists.at(-1).lvl < lvl) { html.push(`<${tag}${check ? ' class="check"' : ''}>`); lists.push({ tag, lvl, check, ls: it.ls }); }
      html.push(`<li${mark === '☑' ? ' data-c="1"' : ''}>${run(it.chunks) || '<br>'}`);
      continue;
    }
    if (it.style === 'q') { html.push(`<blockquote><p>${run(it.chunks, { noI: true }) || '<br>'}</p></blockquote>`); continue; }
    if (it.style === 'pre') { html.push(`<pre>${run(it.chunks, { pre: true }).replace(/<br>/g, '\n').replace(/<(?!\/?(strong|em|u|s|sub|sup|a)\b)[^>]+>/g, '') || '<br>'}</pre>`); continue; }
    if (it.style === 'callout') { html.push(`<div class="callout">${run(it.chunks) || '<br>'}</div>`); continue; }
    if (it.style === 'title' || it.style === 'subtitle') { html.push(`<p class="${it.style}"${al}>${run(it.chunks, { head: true, noColor: it.style === 'subtitle' }) || '<br>'}</p>`); continue; }
    const sizes = it.chunks.filter((k) => k.t?.trim()).map((k) => k.f.fs), one = sizes.length && sizes.every((x) => x === sizes[0]) ? sizes[0] : 0;
    const cls = one && Math.abs(one / 2 - (fs / 2) * 1.15) < 0.3 ? 'lead' : one && Math.abs(one / 2 - (fs / 2) * 0.85) < 0.3 ? 'small' : '';
    const sty = (it.align ? `text-align:${it.align};` : '') + (it.li > 0 ? `margin-left:${Math.round(it.li / 20)}pt;` : '') + (it.fi > 0 ? `text-indent:${Math.round(it.fi / 20)}pt;` : '');
    html.push(`<p${cls ? ` class="${cls}"` : ''}${sty ? ` style="${sty}"` : ''}>${run(it.chunks, cls ? { size: one } : {}) || '<br>'}</p>`);
  }
  closeLists();
  const blocks = cleanBlocks(html.join('')).map((h) => ({ id: newId(), h }));
  return { title, settings, blocks: blocks.length ? blocks : [{ id: newId(), h: '<p><br></p>' }], images };
}
