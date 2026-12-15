/**
 * E-books of other people, as they are: reads an EPUB (2 or 3) for the reader (reader.js), without turning it into a book of
 * SavBooks (that is fromEpub in files.js, for who wants to change it).
 *
 * A file that comes from outside is never trusted:
 *   text     written again from a list of tags and attributes: no scripts, frames, forms, events, addresses inside the site
 *   style    read by the browser as rules, then written again: only for the page (the reader keeps it in a layer of its own
 *            inside a shadow root), without url(), @import, !important, fixed positions; sizes follow the ones chosen
 *   files    only what is inside the EPUB: no picture, style or typeface is asked to another site
 * Text protected with DRM cannot be read (epub_drm).
 */
import { text, unzip } from './zip.js';

export const EPUB_MAX = 60e6;
const MIMES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', avif: 'image/avif', bmp: 'image/bmp' };
const DC = 'http://purl.org/dc/elements/1.1/', OPS = 'http://www.idpf.org/2007/ops', XLINK = 'http://www.w3.org/1999/xlink', SVG = 'http://www.w3.org/2000/svg', MATH = 'http://www.w3.org/1998/Math/MathML';
const bad = (code) => Object.assign(new Error(code), { code });
const one = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const etype = (n) => `${n.getAttribute?.('epub:type') || n.getAttributeNS?.(OPS, 'type') || ''} ${n.getAttribute?.('role') || ''}`;
const xml = (s) => new DOMParser().parseFromString(s, 'application/xml');
/** A page: as XML, with the names of characters (&nbsp;…) that XML does not know made into the characters; as HTML when it is not well written. */
const chars = {};
function page(src) {
  const s = src.replace(/&([a-z][a-z0-9]{1,30});/gi, (m, n) => (/^(amp|lt|gt|quot|apos)$/.test(n) ? m : (chars[n] ??= new DOMParser().parseFromString(m, 'text/html').body.textContent)));
  const d = xml(s);
  if (!d.querySelector('parsererror') && /^(html|svg)$/.test(d.documentElement.localName)) return d;
  // <title/> or <a id="x"/> are closed for XML only: for HTML they would swallow what follows
  return new DOMParser().parseFromString(src.replace(/<(title|script|style|a|span|div|p|i|b|em|strong|td|th|li|sup|sub)\b([^<>]*)\/>/gi, '<$1$2></$1>'), 'text/html');
}
const tags = (n, name) => [...(n?.getElementsByTagNameNS('*', name) || [])];
const unuri = (s) => { try { return decodeURIComponent(s); } catch { return s; } };
/** The text of a file of the book: UTF-8, or UTF-16 when it says so with its first bytes. */
const str = (b) => (b[0] === 0xff && b[1] === 0xfe ? new TextDecoder('utf-16le').decode(b) : b[0] === 0xfe && b[1] === 0xff ? new TextDecoder('utf-16be').decode(b) : text(b)).replace(/^﻿/, '');
/** "a/b/" + "../c.xhtml" → "a/c.xhtml" */
const join = (base, rel) => { const out = []; for (const x of (rel[0] === '/' ? rel : base + rel).split('/')) { if (x === '..') out.pop(); else if (x && x !== '.') out.push(x); } return out.join('/'); };
const dirOf = (p) => p.replace(/[^/]+$/, '');

// ------------------------------------------------------------------ text

const KEEP = new Set(('p div span h1 h2 h3 h4 h5 h6 hgroup section article aside header footer main nav address blockquote pre figure figcaption hr br wbr ul ol li dl dt dd table caption colgroup col thead tbody tfoot tr th td '
  + 'a em strong b i u s small sub sup cite q code kbd samp var mark abbr dfn del ins bdi bdo ruby rt rp rb rtc time data img center font big tt strike').split(' '));
const DROP = new Set('script style link meta base title head template iframe frame frameset embed applet form input button select textarea option label fieldset audio video source track canvas map area portal slot dialog'.split(' '));
const BLOCKS = new Set('p div h1 h2 h3 h4 h5 h6 hgroup section article aside header footer main nav address blockquote pre figure figcaption ul ol li dl dt dd table hr details summary center'.split(' '));
const ATTRS = new Set('id class title lang dir alt colspan rowspan span start value reversed type datetime cite scope align valign color size face open'.split(' '));
const SVG_TAGS = new Set('svg g path rect circle ellipse line polyline polygon text tspan textPath defs use symbol linearGradient radialGradient stop clipPath mask pattern title desc marker image'.split(' '));
const MATH_TAGS = /^(math|m[a-z]+|semantics|annotation)$/;
const VALUE_OK = (v) => !/url\(|javascript:|expression\(|[<>\\]/i.test(v);

/** Writes the children of a node again, only with what a page of a book needs. cx: {base, part, link, image, id(), idOf} */
function copy(from, to, cx, depth = 0) {
  if (depth > 120) { to.append(from.textContent); return; }
  const doc = to.ownerDocument;
  for (const n of from.childNodes) {
    if (n.nodeType === 3 || n.nodeType === 4) { to.append(n.data); continue; }
    if (n.nodeType !== 1) continue;
    const ns = n.namespaceURI, k = n.localName, low = k.toLowerCase();
    if (ns === SVG || ns === MATH) { const v = foreign(n, cx, doc); if (v) to.append(v); continue; }
    if (low === 'object') { copy(n, to, cx, depth + 1); continue; } // what it has for who cannot show it
    if (DROP.has(low) || n.hasAttribute('hidden')) continue;
    if (/pagebreak/.test(etype(n)) && !one(n.textContent).replace(/^[\divxlc]+$/i, '')) { if (n.id) to.append(Object.assign(doc.createElement('span'), { id: n.id })); continue; }
    if (!KEEP.has(low)) { copy(n, to, cx, depth + 1); continue; } // an unknown tag: its words stay
    if (low === 'img') { const i = picture(n.getAttribute('src'), n.getAttribute('alt'), cx, doc); if (i) { attrs(n, i); to.append(i); } continue; }
    const el = doc.createElement(low);
    attrs(n, el);
    if (low === 'a') link(n, el, cx);
    const ty = etype(n);
    if (/\b(footnote|endnote|rearnote|doc-footnote|doc-endnote)\b/.test(ty)) el.dataset.fn = '1';
    if (low === 'br' || low === 'hr' || low === 'wbr' || low === 'col') { to.append(el); continue; }
    copy(n, el, cx, depth + 1);
    to.append(el);
  }
}
function attrs(n, el) {
  for (const a of n.attributes) {
    const k = a.name.toLowerCase();
    if (k === 'style') { const st = styleOf(n.getAttribute('style')); if (st) el.setAttribute('style', st); } else if (k === 'xml:lang') el.setAttribute('lang', a.value); else if ((ATTRS.has(k) || (inlineFree && /^(width|height)$/.test(k))) && !a.namespaceURI) el.setAttribute(k, a.value);
  }
  // the names of the reader are its own
  if (el.hasAttribute('class')) el.setAttribute('class', el.getAttribute('class').split(/\s+/).filter((c) => c && !/^(v|flow|cv|fx|bk-.*)$/.test(c)).join(' '));
}
function link(n, el, cx) {
  const href = (n.getAttribute('href') || n.getAttributeNS(XLINK, 'href') || '').trim();
  if (/^(https?:|mailto:)/i.test(href)) { el.setAttribute('href', href); return; }
  if (!href || /^[a-z][\w+.-]*:/i.test(href)) return;
  const to = cx.link(href);
  if (!to) return;
  el.setAttribute('href', to);
  // the reference to a note: read in a window, without leaving the page
  if (/\b(noteref|doc-noteref)\b/.test(etype(n)) || ((n.closest('sup') || n.querySelector('sup')) && /^\W*(\d{1,4}|[*†‡a-z])\W*$/i.test(one(n.textContent)))) el.dataset.note = '1';
}
function picture(src, alt, cx, doc) {
  const path = src && cx.image(src);
  if (!path) return alt ? Object.assign(doc.createElement('span'), { textContent: alt }) : null;
  const i = doc.createElement('img');
  i.setAttribute('alt', alt || '');
  i.dataset.z = path; // its address comes when the page is shown (fill)
  return i;
}
/** SVG and MathML: the drawing only. An SVG that just wraps a picture (the usual cover) becomes the picture. */
function foreign(n, cx, doc) {
  const math = n.namespaceURI === MATH, pics = math ? [] : tags(n, 'image');
  if (!math && pics.length === 1 && !n.querySelector('path,text,rect,circle,polygon')) {
    const i = picture(pics[0].getAttributeNS(XLINK, 'href') || pics[0].getAttribute('href'), one(tags(n, 'title')[0]?.textContent), cx, doc);
    if (i && inlineFree) i.setAttribute('style', 'display:block;width:100%;height:100%;object-fit:contain');
    return i;
  }
  const go = (x, deep) => {
    const k = x.localName;
    if (deep > 60 || x.namespaceURI !== n.namespaceURI || !(math ? MATH_TAGS.test(k) : SVG_TAGS.has(k)) || k === 'image') return null;
    const y = doc.createElementNS(n.namespaceURI, k);
    for (const a of x.attributes) {
      const v = a.value;
      if (/^on/i.test(a.localName) || a.localName === 'style' || a.name === 'xmlns' || a.prefix === 'xmlns' || (!VALUE_OK(v) && !/^url\(#[\w.-]+\)$/.test(v))) continue;
      if (a.localName === 'href') { if (/^#[\w.-]+$/.test(v)) y.setAttribute('href', v); continue; }
      if (a.namespaceURI) continue;
      y.setAttribute(a.name, v);
    }
    for (const c of x.childNodes) { if (c.nodeType === 3) y.append(c.data); else if (c.nodeType === 1) { const z = go(c, deep + 1); if (z) y.append(z); } }
    return y;
  };
  return go(n, 0);
}

/** Every paragraph, title, item, table and picture gets a name that is always the same for this file: the bookmark uses it. */
function nameBlocks(body, part) {
  let n = 0;
  const name = (el) => { el.dataset.b = 'e' + part.toString(36).padStart(3, '0') + (n++).toString(36).padStart(4, '0'); };
  const visit = (el) => {
    if (el.matches('img,svg')) { name(el); return; }
    if (el.localName === 'table' || el.localName === 'pre') { name(el); return; }
    const kids = [...el.children].some((c) => BLOCKS.has(c.localName) || c.querySelector('p,div,h1,h2,h3,h4,h5,h6,ul,ol,table,blockquote'));
    if (!kids) { if (one(el.textContent) || el.querySelector('img,svg')) name(el); return; }
    for (const c of [...el.childNodes]) {
      if (c.nodeType === 3 && c.data.trim()) { const s = el.ownerDocument.createElement('span'); c.replaceWith(s); s.append(c); name(s); } else if (c.nodeType === 1) visit(c);
    }
  };
  for (const c of [...body.childNodes]) { if (c.nodeType === 3 && c.data.trim()) { const s = body.ownerDocument.createElement('span'); c.replaceWith(s); s.append(c); name(s); } else if (c.nodeType === 1) visit(c); }
}

// ------------------------------------------------------------------ style

const NO_PROP = /^(position|top|right|bottom|left|inset.*|z-index|column.*|writing-mode|-webkit-writing-mode|direction|unicode-bidi|overflow.*|cursor|pointer-events|user-select|-webkit-user-select|animation.*|transition.*|transform.*|filter|backdrop-filter|will-change|contain.*|content-visibility|zoom|height|min-height|max-height|block-size|min-block-size|max-block-size|view-transition.*|anchor.*|--.*)$/;
const WORDS = { 'xx-small': 9, 'x-small': 10, small: 13, medium: 16, large: 18, 'x-large': 24, 'xx-large': 32 };
/** Fixed sizes of the text (px, pt, rem, words) follow the size chosen in the reader: --k is how much bigger it is than 16 px. */
const scaled = (v) => {
  const m = v.match(/^([\d.]+)(px|rem|pt|pc|in|cm|mm)$/);
  const px = m ? +m[1] * { px: 1, rem: 16, pt: 4 / 3, pc: 16, in: 96, cm: 96 / 2.54, mm: 96 / 25.4 }[m[2]] : WORDS[v];
  return px === undefined ? v : `calc(${Math.round(px * 100) / 100}px * var(--k))`;
};
const family = (v, fonts) => v.split(',').map((x) => { const n = x.trim().replace(/^["']|["']$/g, ''); return fonts[n.toLowerCase()] ? `"${fonts[n.toLowerCase()]}"` : x.trim(); }).join(', ');
function cleanDecl(st, fonts, page = false) {
  let out = '';
  for (let i = 0; i < st.length; i++) {
    const p = st[i];
    let v = st.getPropertyValue(p).trim();
    if (!v || NO_PROP.test(p) || !VALUE_OK(v)) continue;
    // the page has its own margins, width and colours
    if (page && /^(margin|padding|width|min-width|max-width|inline-size|background|border|display|float|color$)/.test(p)) continue;
    if (p === 'float' && !/^(left|right|none)$/.test(v)) continue;
    if (p === 'display' && /^(flex|grid|inline-flex|inline-grid|contents|fixed)/.test(v)) continue;
    if (p === 'font-size' || (p === 'line-height' && /[a-z]$/.test(v) && !/em$/.test(v))) v = scaled(v);
    if (p === 'font-family' && fonts) v = family(v, fonts);
    out += `${p}:${v};`;
  }
  return out;
}
/**
 * A page of fixed size places everything by itself, so there its style keeps positions, sizes and layers: it can move only inside
 * its own page, which cuts what goes out (contain: strict in reader.js), never over the reader.
 */
const NO_FREE = /^(cursor|pointer-events|user-select|-webkit-user-select|animation.*|transition.*|backdrop-filter|will-change|contain.*|content-visibility|zoom|view-transition.*|anchor.*|position-.*|--.*)$/;
function freeDecl(st, fonts) {
  let out = '';
  for (let i = 0; i < st.length; i++) {
    const p = st[i];
    let v = st.getPropertyValue(p).trim();
    if (!v || NO_FREE.test(p) || !VALUE_OK(v)) continue;
    if (p === 'position' && /^(fixed|sticky)$/.test(v)) v = 'absolute';
    if (p === 'font-family' && fonts) v = family(v, fonts);
    out += `${p}:${v};`;
  }
  return out;
}
let probe = null;
/** The style="" of an element. The probe is never in the page. */
let inlineFonts = null, inlineFree = false;
function styleOf(css) {
  probe ||= document.implementation.createHTMLDocument('').createElement('div');
  probe.style.cssText = css || '';
  return (inlineFree ? freeDecl : cleanDecl)(probe.style, inlineFonts);
}
/** "a, b:is(c, d)" → ["a", "b:is(c, d)"] */
function commas(sel) {
  const out = [''];
  let deep = 0, quote = '';
  for (const c of sel) {
    if (quote) { if (c === quote) quote = ''; } else if (c === '"' || c === "'") quote = c; else if (c === '(' || c === '[') deep++; else if (c === ')' || c === ']') deep--;
    if (c === ',' && !deep && !quote) out.push(''); else out[out.length - 1] += c;
  }
  return out.map((x) => x.trim()).filter(Boolean);
}
/**
 * One selector of the book, only for what is inside its page: html and body are elements of the reader (.bk-html, .bk-body),
 * everything else is looked for under them ("*" included). What speaks of the host or of other namespaces goes.
 */
function selector(sel) {
  if (/:host|::slotted|::part|::highlight|\||\.flow\b|\.cv\b|\.bk-/i.test(sel)) return '';
  const x = sel.replace(/(^|[\s>+~(])(html|:root)(?![\w-])/gi, '$1.bk-html').replace(/(^|[\s>+~(])body(?![\w-])/gi, '$1.bk-body');
  return x.startsWith('.bk-html') ? x : '.bk-html ' + x;
}
function cleanRules(rules, fonts, free) {
  let out = '';
  for (const r of rules) {
    if (r instanceof CSSStyleRule) {
      // "body, p": the page itself and what is in it follow different rules
      const list = commas(r.selectorText).map(selector).filter(Boolean), page = list.filter((x) => /^(\.bk-html\S*|\.bk-html\S*( | > )\.bk-body\S*)$/.test(x)), rest = list.filter((x) => !page.includes(x));
      for (const [l, isPage] of [[rest, false], [page, true]]) { const d = !l.length ? '' : free ? freeDecl(r.style, fonts) : cleanDecl(r.style, fonts, isPage); if (d) out += `${l.join(',')}{${d}}`; }
    } else if (r instanceof CSSMediaRule) {
      const m = r.media.mediaText;
      if (/[{}<;]/.test(m) || /amzn/i.test(m)) continue;
      const d = cleanRules(r.cssRules, fonts, free);
      if (d) out += `@media ${m}{${d}}`;
    }
  }
  return out;
}

// ------------------------------------------------------------------ the file

/** {title, author, lang, cover (path), parts ({id, kind, title, node}), toc, css(part), fill(node), image(path), fixed, rtl (pages from right to left), loadFonts(), close()}. A part of kind fixed holds one page drawn at its own size or two facing ones (leaves). Throws file_invalid, epub_drm. */
export async function readEpub(buf) {
  const z = await unzip(buf, { maxFiles: 20000, maxBytes: 400e6 }).catch((e) => { throw e.message === 'zip_too_big' ? bad('file_too_big') : bad('file_invalid'); });
  // names written with other capitals than in the package happen
  const names = new Map([...z.keys()].map((k) => [k.toLowerCase(), k])), find = (p) => (z.has(p) ? p : names.get(p.toLowerCase()) || '');
  const read = async (p) => { const f = find(p); return f ? str(await z.get(f)()) : null; };
  const cont = await read('META-INF/container.xml'), opfPath = cont && unuri(tags(xml(cont), 'rootfile')[0]?.getAttribute('full-path') || '');
  const opf = opfPath && xml(await read(opfPath) || '');
  if (!opf || !tags(opf, 'spine').length) throw bad('file_invalid');

  // encrypted files: typefaces only masked (two known ways, undone with the identifier of the book: see unmask) are fine; anything else is DRM
  const masked = new Map(), enc = await read('META-INF/encryption.xml');
  if (enc) for (const d of tags(xml(enc), 'EncryptedData')) {
    const way = tags(d, 'EncryptionMethod')[0]?.getAttribute('Algorithm') || '', path = unuri(tags(d, 'CipherReference')[0]?.getAttribute('URI') || '');
    if (!/idpf\.org\/2008\/embedding|ns\.adobe\.com\/pdf\/enc/i.test(way) || !/\.(otf|ttf|woff2?)$/i.test(path)) throw bad('epub_drm');
    masked.set(find(path), /idpf/i.test(way) ? 'idpf' : 'adobe');
  }

  /** A typeface as it was before being masked: its first bytes are combined with a key made from the identifier (EPUB 3.3, § 4.3). */
  async function unmask(f, data) {
    const ids = [...opf.getElementsByTagNameNS(DC, 'identifier')], idpf = masked.get(f) === 'idpf';
    let key;
    if (idpf) {
      const id = ids.find((n) => n.id && n.id === tags(opf, 'package')[0]?.getAttribute('unique-identifier')) || ids[0];
      key = new Uint8Array(await crypto.subtle.digest('SHA-1', new TextEncoder().encode((id?.textContent || '').replace(/[ \t\r\n]/g, ''))));
    } else {
      const id = ids.map((n) => n.textContent.replace(/^\s*urn:uuid:/i, '').replace(/[^0-9a-f]/gi, '')).find((x) => x.length === 32);
      if (!id) return data;
      key = Uint8Array.from(id.match(/../g), (x) => parseInt(x, 16));
    }
    const out = Uint8Array.from(data);
    for (let i = 0; i < Math.min(idpf ? 1040 : 1024, out.length); i++) out[i] ^= key[i % key.length];
    return out;
  }

  const dir = dirOf(opfPath), items = {}, metas = tags(opf, 'meta');
  for (const it of tags(opf, 'item')) items[it.getAttribute('id')] = { path: find(join(dir, unuri(it.getAttribute('href') || ''))), type: it.getAttribute('media-type') || '', props: (it.getAttribute('properties') || '').split(/\s+/) };
  const dc = (k) => [...opf.getElementsByTagNameNS(DC, k)].map((n) => one(n.textContent)).filter(Boolean);
  const titles = [...opf.getElementsByTagNameNS(DC, 'title')], isSub = (n) => n.id && metas.some((m) => m.getAttribute('refines') === '#' + n.id && one(m.textContent) === 'subtitle');
  const title = one((titles.find((n) => !isSub(n)) || titles[0])?.textContent), author = dc('creator').join(', '), lang = /^[a-z]{2,3}(-[\w-]{1,12})?$/i.test(dc('language')[0] || '') ? dc('language')[0] : '';
  const fixed = metas.some((m) => /rendition:layout/.test(m.getAttribute('property') || '') && /pre-paginated/.test(m.textContent)) || metas.some((m) => m.getAttribute('name') === 'fixed-layout' && m.getAttribute('content') === 'true');

  // the files in reading order; the ones out of it (notes, often) go at the end, so their links work
  const refs = tags(opf, 'itemref').map((r) => ({ it: items[r.getAttribute('idref')], side: r.getAttribute('linear') === 'no', props: r.getAttribute('properties') || '' })).filter((r) => r.it?.path && /x?html|svg|xml/.test(r.it.type));
  const spine = [...refs.filter((r) => !r.side), ...refs.filter((r) => r.side)].slice(0, 4000);
  if (!spine.length) throw bad('file_invalid');
  const partOf = new Map();
  spine.forEach((r, i) => { if (!partOf.has(r.it.path)) partOf.set(r.it.path, i); });
  /** The address of a link seen from a file → "p3.xhtml#id", the addresses the reader follows. */
  const linkFrom = (file) => (href) => { const [f, id] = href.split('#'), i = f ? partOf.get(find(join(dirOf(file), unuri(f)))) : partOf.get(file); return i === undefined ? '' : `p${i}.xhtml${id ? '#' + unuri(id) : ''}`; };

  // contents: the nav of EPUB 3, or the NCX of EPUB 2
  const toc = [], nav = Object.values(items).find((x) => x.props.includes('nav') && x.path), ncx = items[tags(opf, 'spine')[0].getAttribute('toc')] || Object.values(items).find((x) => x.type === 'application/x-dtbncx+xml');
  const entry = (label, href, depth) => { const m = label && href && toc.length < 3000 ? href.match(/^p(\d+)\.xhtml(?:#(.*))?$/) : null; if (m) toc.push({ title: label.slice(0, 200), depth, part: +m[1], id: m[2] || '' }); };
  if (nav) {
    const d = xml(await read(nav.path) || ''), root = tags(d, 'nav').find((n) => /\btoc\b/.test(etype(n))) || tags(d, 'nav')[0], to = linkFrom(nav.path);
    const walk = (ol, depth) => { for (const li of [...(ol?.children || [])].filter((x) => x.localName === 'li')) { const a = [...li.children].find((x) => x.localName === 'a'); if (a) entry(one(a.textContent), to(a.getAttribute('href') || ''), depth); walk([...li.children].find((x) => x.localName === 'ol'), Math.min(5, depth + 1)); } };
    walk(tags(root, 'ol')[0], 0);
  }
  if (!toc.length && ncx?.path) {
    const to = linkFrom(ncx.path), walk = (n, depth) => { for (const p of [...n.children].filter((x) => x.localName === 'navPoint')) { const kid = (k) => [...p.children].find((x) => x.localName === k); entry(one(kid('navLabel')?.textContent), to(kid('content')?.getAttribute('src') || ''), depth); walk(p, Math.min(5, depth + 1)); } }, map = tags(xml(await read(ncx.path) || ''), 'navMap')[0];
    if (map) walk(map, 0);
  }

  // styles: each file read once, with what it imports; typefaces get a name of their own, so they touch nothing else
  const sheets = new Map(), fonts = {}, faces = [], stamp = 'bk' + Math.random().toString(36).slice(2, 8);
  async function sheet(path, depth = 0) {
    const file = find(path);
    if (!file || depth > 4) return [];
    if (!sheets.has(file)) {
      sheets.set(file, []);
      const src = await read(file), list = [];
      for (const m of src.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/@import\s+(?:url\()?\s*["']?([^"')\s;]+)/gi)) if (!/^[a-z]+:/i.test(m[1])) list.push(...await sheet(join(dirOf(file), unuri(m[1])), depth + 1));
      list.push(parse(src, dirOf(file)));
      sheets.set(file, list.filter(Boolean));
    }
    return sheets.get(file);
  }
  function parse(src, base) {
    try {
      const s = new CSSStyleSheet();
      s.replaceSync(src);
      for (const r of s.cssRules) if (r instanceof CSSFontFaceRule) { const n = r.style.getPropertyValue('font-family').trim().replace(/^["']|["']$/g, ''); if (n) { fonts[n.toLowerCase()] = `${stamp}-${n.replace(/[^\w -]/g, '')}`; faces.push({ n, r, base }); } }
      return { s, base };
    } catch { return null; }
  }

  // ------------------------------------------------------------------ parts

  const inert = document.implementation.createHTMLDocument(''), parts = [], sources = [];
  for (const { it, props } of spine) {
    const d = page(await read(it.path) || ''), list = [], still = /layout-pre-paginated/.test(props) || (fixed && !/layout-reflowable/.test(props));
    for (const n of [...tags(d, 'link'), ...tags(d, 'style')]) {
      if (n.localName === 'style') { const x = parse(n.textContent, dirOf(it.path)); if (x) list.push(x); } else if (/stylesheet/i.test(n.getAttribute('rel') || '') && !/alternate/i.test(n.getAttribute('rel') || '') && n.getAttribute('href')) list.push(...await sheet(join(dirOf(it.path), unuri(n.getAttribute('href')))));
    }
    sources.push({ d, list, path: it.path, props, size: still ? pageSize(d) : null });
  }
  /** The size a fixed page is drawn at: its viewport, the box of its drawing, or the one said for the whole book. */
  function pageSize(d) {
    const v = tags(d, 'meta').find((m) => m.getAttribute('name') === 'viewport')?.getAttribute('content') || '', box = (d.documentElement.localName === 'svg' ? d.documentElement : tags(d, 'svg')[0])?.getAttribute('viewBox')?.trim().split(/[\s,]+/).map(Number);
    const all = metas.find((m) => m.getAttribute('name') === 'original-resolution')?.getAttribute('content')?.match(/(\d+)\D+(\d+)/);
    const [w, hh] = [[v.match(/width\s*=\s*([\d.]+)/i)?.[1], v.match(/height\s*=\s*([\d.]+)/i)?.[1]], box ? [box[2], box[3]] : [], all ? [all[1], all[2]] : []].map((x) => x.map(Number)).find((x) => x[0] >= 50 && x[1] >= 50 && x[0] < 2e4 && x[1] < 2e4) || [];
    return w ? [w, hh] : null;
  }
  inlineFonts = fonts; // known only now that every style has been read
  for (const [i, { d, list, path, size, props }] of sources.entries()) {
    inlineFree = !!size;
    const body = d.documentElement.localName === 'svg' ? d : tags(d, 'body')[0] || d.documentElement, html = inert.createElement('div'), leaf = inert.createElement('div');
    copy(body, leaf, { link: linkFrom(path), image: (s) => { const p = /^[a-z][\w+.-]*:/i.test(s) ? '' : find(join(dirOf(path), unuri(s.split('#')[0]))); return MIMES[p.split('.').pop().toLowerCase()] ? p : ''; } });
    nameBlocks(leaf, i);
    if (body.attributes) attrs(body, leaf);
    leaf.classList.add('bk-body');
    html.className = 'bk-html';
    if (lang) html.lang = lang;
    const way = (body.getAttribute?.('dir') || d.documentElement.getAttribute?.('dir') || '').toLowerCase();
    if (way === 'rtl') html.dir = 'rtl';
    html.append(leaf);
    const words = one(leaf.textContent).length, pics = leaf.querySelectorAll('img,svg').length, heads = leaf.querySelector('h1,h2,h3'), first = toc.find((x) => x.part === i);
    parts.push({ id: 'p' + i, node: html, words, pics, label: '', list, first: !!first, title: first?.title || '', head: one(heads?.textContent).slice(0, 120), kind: size ? 'fixed' : !words && pics === 1 ? 'cover' : 'text', size, spread: props.match(/spread-(left|right|center)/)?.[1] || '' });
  }
  inlineFonts = null;
  inlineFree = false;
  if (!parts.some((p) => p.words || p.pics)) throw bad('file_invalid');
  // the name of each part: its entry in the contents, or the chapter it goes on from
  let name = '';
  parts.forEach((p, i) => {
    name = p.title ||= (!toc.length && p.head) || name || p.head || title;
    // a chapter that is whole in its file: «pages left in the chapter» can be said
    if (p.kind === 'text' && p.first && (parts[i + 1]?.first || i === parts.length - 1)) p.kind = 'chapter';
    p.css = null;
  });

  const coverItem = Object.values(items).find((x) => x.props.includes('cover-image')) || items[metas.find((m) => m.getAttribute('name') === 'cover')?.getAttribute('content')];
  let cover = coverItem && MIMES[coverItem.path.split('.').pop().toLowerCase()] ? coverItem.path : '';
  if (!cover && /^(cover|fixed)$/.test(parts[0].kind)) cover = parts[0].node.querySelector('img')?.dataset.z || '';

  // ------------------------------------------------------------------ facing pages

  // the pages of fixed size go two by two, as in the open book: the first stands alone, unless the book says where each one goes
  const rtl = tags(opf, 'spine')[0].getAttribute('page-progression-direction') === 'rtl', alone = metas.some((m) => /rendition:spread/.test(m.getAttribute('property') || '') && /none/.test(m.textContent));
  const before = rtl ? 'right' : 'left', after = rtl ? 'left' : 'right', shown = [], moved = [];
  let side = after;
  parts.forEach((p, i) => {
    if (p.kind !== 'fixed') { moved[i] = shown.push(p) - 1; side = after; return; }
    const at = p.spread || side, leaf = inert.createElement('div'), frame = inert.createElement('div'), open = shown[shown.length - 1];
    side = at === before ? after : before;
    leaf.className = 'fx';
    leaf.id = 'bk-' + p.id;
    [leaf.dataset.w, leaf.dataset.h] = p.size;
    p.node.dataset.p = p.id;
    frame.append(p.node);
    leaf.append(frame);
    if (!alone && at === after && open?.half) {
      open.node.append(leaf);
      Object.assign(open, { half: false, leaves: 2, ids: [...open.ids, p.id], pages: [...open.pages, p] });
      moved[i] = shown.length - 1;
      return;
    }
    const node = inert.createElement('div');
    node.style.display = 'contents';
    node.append(leaf);
    moved[i] = shown.push({ id: p.id, ids: [p.id], pages: [p], leaves: 1, half: at === before, kind: 'fixed', node, title: p.title, label: '', head: p.head }) - 1;
  });
  const index = (toc.length ? toc : parts.filter((p) => p.head).map((p) => ({ title: p.head, depth: 0, part: +p.id.slice(1), id: '' }))).map((x) => ({ ...x, part: moved[x.part], id: x.id || (parts[x.part].kind === 'fixed' ? 'bk-' + parts[x.part].id : '') }));

  // ------------------------------------------------------------------ pictures and typefaces, when they are needed

  const urls = new Map(), mine = [];
  const blobOf = async (path) => { const f = find(path), type = MIMES[f.split('.').pop().toLowerCase()]; return f && type ? new Blob([await z.get(f)()], { type }) : null; };
  const image = (path) => { if (!urls.has(path)) urls.set(path, blobOf(path).then((b) => (b ? URL.createObjectURL(b) : '')).catch(() => '')); return urls.get(path); };
  return {
    title, author, lang, cover, parts: shown, fixed, rtl, image: blobOf,
    toc: index,
    /** The style of a part, for the layer of the book. */
    css: (p) => (p.css ??= (p.pages || [p]).map((q) => {
      const x = [...new Set(q.list)].map((y) => cleanRules(y.s.cssRules, fonts, !!q.size)).join('\n');
      return q.size ? x.replaceAll('.bk-html', `.bk-html[data-p="${q.id}"]`) : x; // two facing pages: each one its own style
    }).join('\n')),
    /** Gives their address to the pictures of a part that is on screen. */
    fill: (node) => { for (const i of node.querySelectorAll('img[data-z]')) image(i.dataset.z).then((u) => { if (u) i.src = u; else i.dispatchEvent(new Event('error')); }); },
    /** The typefaces inside the book, at most 40. */
    async loadFonts() {
      await Promise.all(faces.slice(0, 40).map(async ({ n, r, base }) => {
        for (const m of r.style.getPropertyValue('src').matchAll(/url\(\s*["']?([^"')]+)/g)) {
          const f = /^[a-z][\w+.-]*:/i.test(m[1]) ? '' : find(join(base, unuri(m[1].split(/[?#]/)[0])));
          if (!f || !/\.(otf|ttf|woff2?)$/i.test(f)) continue;
          try {
            const data = await z.get(f)(), x = new FontFace(fonts[n.toLowerCase()], masked.has(f) ? await unmask(f, data) : data, { weight: r.style.getPropertyValue('font-weight') || 'normal', style: r.style.getPropertyValue('font-style') || 'normal' });
            await x.load();
            document.fonts.add(x);
            mine.push(x);
            return;
          } catch { /* the next address, or the typeface of the reader */ }
        }
      }));
    },
    close() { for (const u of urls.values()) u.then((x) => x && URL.revokeObjectURL(x)); for (const f of mine) document.fonts.delete(f); },
  };
}

/** A small picture of the cover (JPEG, for the shelf): the one of the book, or the one given by draw(). */
export async function epubThumb(b, draw) {
  const cv = document.createElement('canvas'), blob = b.cover ? await b.image(b.cover).catch(() => null) : null;
  if (blob) {
    try {
      const url = URL.createObjectURL(blob), i = new Image();
      await new Promise((ok, no) => { i.onload = ok; i.onerror = no; i.src = url; });
      URL.revokeObjectURL(url);
      const k = Math.min(1, 480 / (i.naturalHeight || 480));
      cv.width = Math.max(1, Math.min(960, Math.round((i.naturalWidth || 300) * k)));
      cv.height = Math.max(1, Math.round((i.naturalHeight || 480) * k));
      const x = cv.getContext('2d');
      x.fillStyle = '#fff';
      x.fillRect(0, 0, cv.width, cv.height);
      x.drawImage(i, 0, 0, cv.width, cv.height);
      return cv.toDataURL('image/jpeg', 0.82);
    } catch { /* a broken picture: the drawn one */ }
  }
  return (await draw()).toDataURL('image/jpeg', 0.82);
}
