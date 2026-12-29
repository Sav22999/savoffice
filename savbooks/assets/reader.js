/**
 * The reader: a book on the whole window, page by page. It reads two kinds of books, each made ready by its own function:
 *   ownBook    #/r/<id>: a book of SavBooks. Who can only read it comes here by itself; who writes it comes from «Read». The
 *              pages are the parts of the book (bookParts in book.js), the same of the preview and of the EPUB.
 *   shelfBook  #/e/<id>: an EPUB of somebody else, from the shelf «To read» (shelf.js), as it is (readEpub in epub.js).
 *
 *   pages      one part at a time (cover, title page, a chapter…) flows in columns as wide as the page, one or two side by
 *              side; turning a page moves the flow. Everything is measured in columns, so it does not depend on the device.
 *   place      a paragraph (its block) and a character in it, never a page number: the same words come back on a phone, with a
 *              bigger text, or when the window changes. The percentage comes from the length of the parts.
 *   bookmark   kept in this browser at every page and sent to the account (places in store.js, doc.read)
 *   marks      highlights and notes on the words selected (marks.js)
 *   direction  a book that goes from right to left (book.rtl) has its first column on the right, and turns the other way: every
 *              measure is taken from the side where the lines begin, so the rest does not change
 *   fixed      a page of an EPUB drawn at one size (comics, picture books): scaled to the window, two facing pages together
 */
import { btn, copyText, dialog, drop, empty, fail, h, icon, iconBtn, fromReader, installed, mobile, put, segmented, select, toast, toggle } from './ui.js';
import { t } from './i18n.js';
import { S, api, places } from './store.js';
import { go } from './account.js';
import { can } from './actions.js';
import { THEMES, bookCss, bookParts, coverCanvas, toBookEpub } from './book.js';
import { useFonts } from './fonts.js';
import { fontStack } from './settings.js';
import { download, fileName, imageIds } from './files.js';
import { reportDialog } from './share.js';
import { markCss, readerMarks } from './marks.js';

const FACES = ['Lora', 'EB Garamond', 'Merriweather', 'Source Serif 4', 'Libre Baskerville', 'Inter', 'Open Sans', 'Source Sans 3', 'Noto Sans'];
const LOOK = { size: 100, face: '', line: '', margin: 'm', two: true };
const MARGINS = { s: [14, 28, 1.2], m: [22, 44, 1], l: [34, 64, 0.82] }; // on a phone, on a wide screen, how wide the text can be
const SOLO = ['cover', 'titlepage', 'copyright', 'dedication']; // these stand alone in the middle, also with two pages
/** The same text without accents and capitals, letter by letter: the positions stay the ones of the original. */
const fold = (s) => s.replace(/[^\x00-\x7f]/g, (c) => c.normalize('NFD')[0]).toLowerCase();
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const store = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
const dark = () => { const c = document.documentElement.classList; return c.contains('sav-theme-dark') || (!c.contains('sav-theme-light') && matchMedia('(prefers-color-scheme: dark)').matches); };

/**
 * The rules for a book that comes from outside, over its own style (which is in a layer, so these always win): sizes that fit the
 * page, the typeface and the line spacing chosen, its colours only on the white page.
 */
const outside = (theme, look, H, pad, fs) => `.flow{--k:${fs / 16}}.bk-body{margin:0;padding:0}.flow pre{white-space:pre-wrap;overflow-wrap:anywhere}.flow table{max-width:100%}.flow a{color:${theme === 'night' ? '#9cc3f0' : '#2d5084'}}
.flow img{height:auto}.cover .bk-body,.cover .bk-body *{margin:0!important;padding:0!important;text-align:center!important;text-indent:0!important}.cover img,.cover svg{max-height:${H - 2 * pad}px!important;width:auto;display:block;margin:0 auto!important}
${look.face ? '.flow .bk-html,.flow .bk-html :not(pre,code,kbd,samp,tt,math,math *){font-family:inherit!important}' : ''}
${look.line ? '.flow .bk-html :is(p,li,div,dd,dt,blockquote){line-height:inherit!important}' : ''}
${theme === 'light' ? '' : '.flow .bk-html :not(a,a *,svg *,mark){color:inherit!important;background-color:transparent!important}.flow .bk-html mark{color:#1c1c1c!important}'}`;

/** A part as elements, apart from the page: {body} as text (own books) or {node} (EPUB). */
const dom = (p) => p.node || new DOMParser().parseFromString(p.body, 'text/html').body;

/** A book of SavBooks for the reader. got: what openBook (store.js) answered. */
export async function ownBook(pid, got) {
  const { data, store: files, isLocal } = got, s = data.content.settings, title = data.doc.title, src = (id) => files.imageUrl(id);
  const editor = can(data.doc.role, 'editor') && !data.doc.deleted && (isLocal || !!S.user);
  useFonts(s);
  // every paragraph carries the id of its block: the bookmark and the search are written with it
  const blocks = data.content.blocks.map((b) => (/^[\w-]{1,24}$/.test(b.id) && !/^<div class="(toc|pb)"/.test(b.h) ? { ...b, h: b.h.replace(/^<\w+/, `$& data-b="${b.id}"`) } : b));
  const { parts, meta, bk } = bookParts({ title, settings: s, blocks }, src), css = bookCss(s, bk).replace(/body\{/g, '.flow{');
  async function epub() {
    const b = { title, settings: s, blocks: data.content.blocks, images: {} };
    for (const id of imageIds(b.blocks, s)) { const x = await files.imageBlob(id).catch(() => null); if (x) b.images[id] = x; }
    download(await toBookEpub(b), fileName(title, 'epub'));
  }
  return {
    title, lang: s.lang, parts, css: () => css, cover: await coverCanvas(meta, bk, s, bk.cover ? src(bk.cover) : '', 0.6),
    author: bk.author || '', memory: pid.startsWith('guest-') || !!data.doc.review, notes: (data.comments || []).filter((c) => c.private && c.mine && !c.parent && !c.resolved),
    read: data.read, route: isLocal ? '' : 'doc.read', still: !!data.doc.review, edit: editor ? '#/d/' + pid : '',
    epub: editor || !s.noDownload ? epub : null,
    menu: () => [!editor && !isLocal && S.user ? ['file-text', t('rr_pages'), () => go(`#/d/${pid}/pages`)] : null,
      isLocal ? null : ['link', t('copy_link'), () => copyText(`${location.origin}${location.pathname}?d=${pid}`, t('link_copied'))]],
    report: data.doc.role === 'owner' || isLocal ? null : () => reportDialog(pid),
  };
}
/** An EPUB of the shelf for the reader. got: what openEpub (shelf.js) answered: {epub, blob, book (readEpub), guest}. */
export async function shelfBook(pid, { epub, blob, book, guest }) {
  // at most a moment: a typeface that comes later lays the pages out again
  await Promise.race([book.loadFonts(), new Promise((ok) => setTimeout(ok, 2500))]);
  return {
    title: epub.title, author: epub.author || book.author, memory: guest, rtl: book.rtl, lang: book.lang, parts: book.parts, toc: book.toc, outside: true, fill: book.fill, home: '#/reading',
    css: (p) => `@layer book{${book.css(p)}}`,
    read: epub.read, route: guest ? '' : 'epub.read', still: guest,
    epub: () => download(blob, fileName(epub.title, 'epub')),
    menu: () => [['pencil', t('ep_copy'), () => import('./shelf.js').then((m) => m.copyToWrite(blob, epub.title))]],
    close: () => book.close(),
  };
}

/** book: what ownBook or shelfBook answered. Returns {close}, as the writing screen. */
export async function openReader(root, pid, book) {
  const { title, parts } = book;
  // how long each part is, for the percentage: its letters (a picture counts as some lines), the same on every device
  const home = {}, order = {}, texts = []; // block → part, block → its number, [[block, text]] of the whole book
  const rtl = !!book.rtl;
  let total = 0;
  parts.forEach((p, i) => {
    const d = dom(p);
    p.text = [...d.querySelectorAll('[data-b]')].map((n) => { home[n.dataset.b] = i; order[n.dataset.b] = texts.length; const x = [n.dataset.b, n.textContent]; texts.push(x); return x; });
    p.from = total;
    total += p.len = p.kind === 'fixed' ? 600 * p.leaves : Math.max(book.outside ? 60 : 300, d.textContent.length) + 400 * d.querySelectorAll('img,svg').length;
  });

  let grow = () => {}; // bigger or smaller text (the window of the look, the keys + and −)
  const look = { ...LOOK, ...read('savbooks-reader', {}) };
  let theme = localStorage.getItem('savbooks-rtheme');
  if (!THEMES[theme]) theme = dark() ? 'night' : 'light';
  const st = { part: 0, page: 0, pages: 1, cols: 1, n: 1, pw: 0, W: 0, H: 0, m: 0 };
  /** Where to be after the pages are laid out again (window, look, a picture that arrives): a function that gives the page. */
  let stay = () => 0;

  // ------------------------------------------------------------------ frame

  const host = h('div.rdhost', { 'data-select': '' }) /* words are chosen to copy or highlight them, in the installed app too */, shell = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style'), view = h('div.v'), flow = h('div.flow', { lang: book.lang || null, dir: rtl ? 'rtl' : null });
  view.append(flow);
  shell.append(style, view);
  const chapter = h('small'), where = h('span.rdwhere', { 'aria-live': 'polite' });
  const slider = h('sav-range', { min: 0, max: 1000, step: 1, value: 0, 'aria-label': t('rr_seek'), style: rtl ? 'transform:scaleX(-1)' : null });
  const prevB = iconBtn('chevron-left', t('rr_prev'), () => prev(), { place: 'right', size: 'md' }), nextB = iconBtn('chevron-right', t('rr_next'), () => next(), { place: 'left', size: 'md' });
  const backB = btn(t('rr_back'), { icon: 'undo-2', size: 'sm', appearance: 'soft', variant: 'primary', hidden: true, onclick: () => goBack() });
  if (rtl) [prevB, nextB].forEach((b, i) => { b.button.setAttribute('icon', i ? 'chevron-left' : 'chevron-right'); b.setAttribute('placement', i ? 'right' : 'left'); });
  const stage = h('div.rdstage', h('div.rdside', rtl ? nextB : prevB), host, h('div.rdside', rtl ? prevB : nextB));
  const fullB = document.fullscreenEnabled && !mobile() ? iconBtn('maximize', t('rr_full'), () => full(), { kbd: 'F', size: 'md' }) : null;
  // the logo leads back to the books (as in the writer), no arrow; on phones highlights and search go in ⋮, so the title is not cut
  const phone = matchMedia('(max-width: 640px)').matches;
  const top = h('header.rdtop', installed ? iconBtn('arrow-left', t('home'), () => fromReader(book.home), { size: 'md', place: 'right' }) : h('a.ehome', { href: book.home || '#/', title: t('home'), 'aria-label': t('home') }, h('img', { src: 'icons/favicon.svg', width: 30, height: 30, alt: '' })), h('div.rdtitle', h('b', title), chapter),
    iconBtn('list', t('chapters'), () => contents(), { size: 'md' }), phone ? null : [iconBtn('highlighter', t('mk_title'), () => marks.panel(), { size: 'md' }), iconBtn('search', t('rr_find'), () => finder(), { kbd: 'Mod+F', size: 'md' })], lookPop(), fullB,
    book.edit ? btn(h('span.lbl', t('rr_edit')), { icon: 'pencil', label: t('rr_edit'), appearance: 'soft', variant: 'primary', onclick: () => go(book.edit) }) : null,
    drop(h('sav-button', { icon: 'ellipsis-vertical', appearance: 'ghost', variant: 'neutral', square: true, label: t('more') }), () => menu(), { placement: 'bottom-end', label: title }));
  const foot = h('footer.rdfoot', backB, slider, where);
  const frame = h('div.rd', top, stage, foot);
  put(root, frame);
  document.title = title + ' – SavBooks';

  // ------------------------------------------------------------------ pages

  function skin(bg, W, H) {
    frame.dataset.theme = theme;
    frame.classList.toggle('sav-theme-dark', theme === 'night');
    frame.classList.toggle('sav-theme-light', theme !== 'night');
    frame.style.setProperty('--page', bg);
    host.style.width = W + 'px';
    host.style.height = H + 'px';
  }
  /** Pages drawn at one size: as big as the window allows, the two of a spread side by side (one at a time on a narrow window). */
  function paintFixed() {
    const p = parts[st.part], w = stage.clientWidth - (mobile() ? 0 : 112), H = Math.floor(stage.clientHeight), n = p.leaves > 1 && look.two && w > H * 0.9 ? 2 : 1, [bg] = THEMES[theme];
    const leaves = [...flow.querySelectorAll('.fx')], size = leaves.map((x) => [+x.dataset.w, +x.dataset.h]), k = size.map(([a, b]) => Math.min(H / b, w / n / a)), pw = Math.ceil(Math.max(...size.map(([a], i) => a * k[i])));
    Object.assign(st, { n, pw, W: pw * n, H, m: 0 });
    skin(bg, pw * n, H);
    leaves.forEach((x, i) => { x.style.cssText = `--s:${k[i]};--w:${size[i][0]}px;--h:${size[i][1]}px`; });
    style.textContent = `${book.css(p)}
:host{display:block}style{display:none!important}
.v{width:${pw * n}px;height:${H}px;overflow:hidden;position:relative}
.flow{display:flex;width:${pw * n}px;height:${H}px;transition:transform .26s cubic-bezier(.2,.7,.2,1)}
.fx{flex:none;box-sizing:border-box;width:${pw}px;height:${H}px;display:flex;align-items:center;justify-content:center}
.fx>div{flex:none;width:calc(var(--w)*var(--s));height:calc(var(--h)*var(--s));position:relative;overflow:hidden;contain:strict;isolation:isolate;background:#fff;color:#000}
.fx .bk-html{position:absolute;left:0;top:0;width:var(--w);height:var(--h);transform:scale(var(--s));transform-origin:0 0;--k:1;font:16px/1.2 serif;overflow:hidden}
.fx .bk-body{margin:0;width:100%;height:100%;position:relative}
a{cursor:pointer}::highlight(sb-read){background:#ffd54a;color:#1c1c1c}${markCss(false)}
@media (prefers-reduced-motion:reduce){.flow{transition:none}}`;
  }
  /** The size of the page for this part, and its style. */
  function paint() {
    if (parts[st.part].kind === 'fixed') return paintFixed();
    const w = stage.clientWidth - (mobile() ? 0 : 112), H = Math.floor(stage.clientHeight), fs = 18 * look.size / 100, [small, wide, k] = MARGINS[look.margin] || MARGINS.m;
    const solo = SOLO.includes(parts[st.part].kind), n = look.two && w >= 900 && w > H * 1.1 ? 2 : 1, m = w < 600 ? small : wide;
    const pw = Math.floor(Math.min(w / n, fs * 36 * k + 2 * m)), W = pw * (solo ? 1 : n), [bg, fg] = THEMES[theme], pad = w < 600 ? 14 : 26;
    Object.assign(st, { n: solo ? 1 : n, pw, W, H, m });
    skin(bg, W, H);
    style.textContent = `${book.css(parts[st.part])}
:host{display:block}style{display:none!important}
.v{width:${W}px;height:${H}px;overflow:hidden;position:relative;background:${bg};color:${fg};font-size:${fs}px}
.flow{box-sizing:border-box;height:${H}px;margin:0 ${m}px;padding:${pad}px 0;column-width:${pw - 2 * m}px;column-gap:${2 * m}px;column-fill:auto;font-size:1em;color:${fg};transition:transform .26s cubic-bezier(.2,.7,.2,1);overflow-wrap:break-word;${look.line ? `line-height:${look.line};` : ''}${look.face || book.outside ? `font-family:${fontStack(look.face || 'Lora')};` : ''}}
${look.face ? '.flow h1,.flow h2,.flow h3,.flow h4{font-family:inherit}' : ''}
${book.outside ? outside(theme, look, H, pad, fs) : `.flow section{break-before:auto!important}.flow section>:first-child{margin-top:0}.flow .chap-label{padding-top:${Math.round(H * 0.08)}px}.flow table{font-size:.9em}
.flow .titlepage{margin-top:${Math.round(H * 0.16)}px}.flow .copy{margin-top:${Math.round(H * 0.3)}px}.flow .dedi{margin-top:${Math.round(H * 0.25)}px}`}
.flow img,.flow svg,.flow figure>div{max-width:100%;max-height:${Math.round((H - 2 * pad) * 0.86)}px;object-fit:contain}
.flow p{orphans:2;widows:2}
.cv{height:100%;display:flex;align-items:center;justify-content:center}.cv canvas{max-width:100%;max-height:${H - 2 * pad}px;box-shadow:0 6px 26px rgb(0 0 0/.28);border-radius:3px}
a{cursor:pointer}::highlight(sb-read){background:#ffd54a;color:#1c1c1c}${markCss(theme === 'night')}
${theme === 'night' && !book.outside ? `.flow h1,.flow h2,.flow h3,.flow h4,.flow .chap-label,.flow .ctoc .cl,.flow .titlepage .bser{color:inherit}.flow a{color:#9cc3f0}.flow .ctoc a{color:inherit}
.flow td,.flow th{border-color:#555}.flow table.striped tr:nth-child(even) td,.flow pre{background:#222}.flow .callout{background:#1f262e!important}.flow figure svg{background:#fff;border-radius:6px}.flow math{color:inherit}@media screen{.flow [style*="background"]{color:#1c1c1c}}` : ''}
@media (prefers-reduced-motion:reduce){.flow{transition:none}}`;
  }
  /** The page (of this part) that shows a point: x from the left of the flow, whatever page is on screen. */
  const pageAt = (x) => Math.max(0, Math.floor(Math.floor((x + st.m) / st.pw) / st.n));
  const rects = (o) => { const f = flow.getBoundingClientRect(); return [...o.getClientRects()].map((r) => (rtl ? f.right - r.right : r.left - f.left)); };
  function measure() {
    const cols = parts[st.part].kind === 'fixed' ? parts[st.part].leaves : Math.max(1, Math.round((flow.scrollWidth + 2 * st.m) / st.pw));
    st.cols = cols;
    st.pages = Math.max(1, Math.ceil(cols / st.n));
  }
  function show() {
    st.page = Math.max(0, Math.min(st.pages - 1, st.page));
    flow.style.transform = `translateX(${(rtl ? 1 : -1) * st.page * st.W}px)`;
    const p = parts[st.part], pct = percent();
    flow.classList.toggle('cover', p.kind === 'cover' && !book.cover);
    chapter.textContent = [p.label, p.pages?.[Math.min(p.leaves, (st.page + 1) * st.n) - 1].title || p.title].filter(Boolean).join(' · '); // of two facing pages, the second says where the story is
    const left = Math.max(0, st.cols - (st.page + 1) * st.n); // single pages, also when two are side by side
    where.textContent = `${Math.round(pct * 100)}%` + (p.kind === 'chapter' ? ` · ${left ? t(left === 1 ? 'rr_left1' : 'rr_left', { n: left }) : t('rr_last')}` : '');
    if (!sliding) slider.value = Math.round(pct * 1000);
    prevB.button.disabled = !st.part && !st.page;
    nextB.button.disabled = st.part === parts.length - 1 && st.page === st.pages - 1;
  }
  /** Lays the pages out again and stays on the same words. */
  function relayout() {
    flow.style.transition = 'none';
    paint();
    measure();
    st.page = stay();
    show();
    void flow.offsetWidth;
    flow.style.transition = '';
  }
  /** Shows a part. to: () => page, asked when the pages are known (and again each time they change). */
  function openPart(i, to = () => 0) {
    st.part = Math.max(0, Math.min(parts.length - 1, i));
    const p = parts[st.part];
    if (p.kind === 'cover' && book.cover) { const c = h('div.cv'); c.append(book.cover); flow.replaceChildren(c); } else if (p.node) flow.replaceChildren(document.importNode(p.node, true)); else flow.innerHTML = p.body;
    stay = to;
    relayout();
    marks?.draw();
    const imgs = [...flow.querySelectorAll('img')].filter((x) => !x.complete || x.dataset.z);
    for (const x of imgs) for (const ev of ['load', 'error']) x.addEventListener(ev, () => { if (parts[st.part] === p && x.isConnected) relayout(); }, { once: true });
    book.fill?.(flow); // the pictures of an EPUB take their address now
  }
  const atEnd = () => st.part === parts.length - 1 && st.page === st.pages - 1;
  const percent = () => (atEnd() ? 1 : (parts[st.part].from + parts[st.part].len * st.page / st.pages) / total);

  // ------------------------------------------------------------------ places

  let marks = null; // the highlights: made when everything they use is there

  const blockEl = (id) => (id ? flow.querySelector(`[data-b="${CSS.escape(id)}"]`) : null);
  /** The range of some letters of an element. */
  function letters(el, from, n = 1) {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), r = document.createRange();
    let at = 0, on = false;
    for (let x = w.nextNode(); x; x = w.nextNode()) {
      const l = x.data.length;
      if (!on && from < at + l) { r.setStart(x, from - at); on = true; }
      if (on && from + n <= at + l) { r.setEnd(x, from + n - at); return r; }
      at += l;
    }
    if (on) { r.setEnd(el, el.childNodes.length); return r; }
    return null;
  }
  function pageOf(id, offset) {
    const el = blockEl(id);
    if (!el) return 0;
    const r = offset ? letters(el, offset) : null, x = (r && rects(r)[0]) ?? rects(el)[0];
    return x === undefined ? 0 : pageAt(x);
  }
  /** The first words on the page that is open: {block, offset}; block is '' on the pages without a text of the book. */
  function place() {
    for (const el of flow.querySelectorAll('[data-b]')) {
      const x = rects(el);
      if (!x.length || pageAt(Math.max(...x)) < st.page) continue;
      if (pageAt(x[0]) >= st.page) return { block: pageAt(x[0]) === st.page ? el.dataset.b : '', offset: 0 };
      // it started on a page before: the first of its letters that is on this one
      let lo = 0, hi = el.textContent.length;
      while (lo < hi) { const mid = (lo + hi) >> 1, r = letters(el, mid), y = r && rects(r)[0]; if (y !== undefined && y !== null && pageAt(y) >= st.page) hi = mid; else lo = mid + 1; }
      return { block: el.dataset.b, offset: Math.min(lo, Math.max(0, el.textContent.length - 1)) };
    }
    return { block: '', offset: 0 };
  }
  /** Somewhere in the book, by percentage (0…1). */
  function seek(p) {
    const x = Math.max(0, Math.min(1, p)) * total;
    let i = parts.findIndex((q) => x < q.from + q.len);
    if (i < 0) i = parts.length - 1;
    const k = (x - parts[i].from) / parts[i].len;
    openPart(i, () => Math.min(st.pages - 1, Math.floor(k * st.pages + 1e-6)));
  }
  function goTo({ block, offset = 0, pct = 0 }) {
    if (block && home[block] !== undefined) openPart(home[block], () => pageOf(block, offset));
    else seek(pct / 10000);
  }

  // ------------------------------------------------------------------ turning pages, the bookmark

  let pushT = null, known = book.read?.at || '', back = null, turns = 0;
  /** After each movement of who reads: the words on screen are the ones to stay on, and the bookmark. */
  function settled() {
    const p = place(), k = st.page / st.pages;
    stay = p.block ? () => pageOf(p.block, p.offset) : () => Math.round(k * st.pages);
    CSS.highlights?.delete('sb-read');
    marks?.hide();
    if (book.still) return;
    places.put(pid, { ...p, pct: Math.round(percent() * 10000), at: Date.now(), dirty: !!book.route });
    clearTimeout(pushT);
    if (book.route) pushT = setTimeout(push, 1500);
  }
  async function push(opt) {
    clearTimeout(pushT);
    pushT = null;
    if (!book.route || !navigator.onLine) return;
    try { const r = await places.push(pid, book.route, opt); if (r?.at && typeof r.at === 'string') known = r.at; } catch { /* it stays in this browser and leaves next time */ }
  }
  const turn = (d) => {
    const to = st.page + d;
    if (to >= 0 && to < st.pages) { st.page = to; show(); } else if (d > 0 && st.part < parts.length - 1) openPart(st.part + 1); else if (d < 0 && st.part > 0) openPart(st.part - 1, () => st.pages - 1); else return;
    if (back && ++turns > 3) setBack(null);
    settled();
  };
  const next = () => turn(1), prev = () => turn(-1);
  function setBack(p) { back = p; turns = 0; backB.hidden = !p; }
  /** A jump (contents, search, a link, the slider): «Back» returns to the page of before. */
  function jump(fn) { const from = { ...place(), pct: Math.round(percent() * 10000) }; fn(); settled(); setBack(from); }
  function goBack() { const p = back; setBack(null); if (p) { goTo(p); settled(); } }

  // ------------------------------------------------------------------ contents, search, look, menu

  function panel(label, body, o = {}) {
    const d = h('sav-drawer.rdpanel', { label, placement: o.side || 'start', style: '--size:min(24rem, 92vw)' }, body);
    d.addEventListener('sav-after-hide', (e) => { if (e.target === d) d.remove(); });
    frame.append(d);
    customElements.whenDefined('sav-drawer').then(() => d.show());
    return d;
  }
  function contents() {
    // the contents of an EPUB are its own (more than one entry for a part, on more levels)
    const list = book.toc || parts.map((p, i) => ({ title: p.title, label: p.label, part: i, id: '', depth: 0 })), here = list.findLastIndex((x) => x.part < st.part || (x.part === st.part && (!x.id || idPage(x.id) <= st.page)));
    const d = panel(t('chapters'), h('sav-list.rdtoc', { appearance: 'plain' }, list.map((x, i) => {
      const r = h('sav-list-item', { button: true, description: x.label || null, class: i === here ? 'on' : '', 'aria-current': i === here ? 'true' : null, style: x.depth ? `padding-inline-start:${x.depth * 1.1}rem` : null }, x.title, i && list[i - 1].part === x.part ? null : h('small', { slot: 'suffix' }, `${Math.round(parts[x.part].from / total * 100)}%`));
      r.addEventListener('click', () => { d.hide(); jump(() => openPart(x.part, () => (x.id ? idPage(x.id) : 0))); });
      return r;
    })));
    d.addEventListener('sav-after-show', () => d.querySelector('.on')?.scrollIntoView({ block: 'center' }), { once: true });
  }
  let lastQuery = '';
  function finder() {
    if (frame.querySelector('.rdpanel')) return;
    const q = h('sav-input', { type: 'search', placeholder: t('rr_find'), value: lastQuery, clearable: true, autofocus: true, 'aria-label': t('rr_find') }, icon('search', { slot: 'prefix' })), list = h('div.rdfound');
    const d = panel(t('rr_find'), h('div.stack', q, list), { side: 'end' });
    const run = () => {
      const x = fold((lastQuery = q.value).trim()), found = [];
      if (x.length < 2) return put(list);
      outer: for (const p of parts) for (const [block, text] of p.text) {
        const f = fold(text);
        for (let i = f.indexOf(x); i >= 0; i = f.indexOf(x, i + x.length)) { found.push({ p, block, text, i }); if (found.length >= 200) break outer; }
      }
      return put(list, found.length ? [h('p.muted.small', found.length >= 200 ? t('rr_many') : t(found.length === 1 ? 'rr_found1' : 'rr_found', { n: found.length })), h('sav-list', { appearance: 'plain' }, found.map(({ p, block, text, i }) => {
        const a = Math.max(0, i - 40), b = i + x.length, r = h('sav-list-item', { button: true, description: p.title }, h('span', (a ? '…' : '') + text.slice(a, i), h('mark', text.slice(i, b)), text.slice(b, b + 60) + (b + 60 < text.length ? '…' : '')));
        r.addEventListener('click', () => { d.hide(); jump(() => openPart(home[block], () => pageOf(block, i))); const el = blockEl(block), rg = el && letters(el, i, x.length); if (rg && window.Highlight) CSS.highlights.set('sb-read', Object.assign(new Highlight(rg), { priority: 5 })); });
        return r;
      }))] : empty('search', t('no_match')));
    };
    let wait = null;
    q.addEventListener('input', () => { clearTimeout(wait); wait = setTimeout(run, 200); });
    if (lastQuery) run();
    d.addEventListener('sav-after-show', () => q.focus(), { once: true });
  }
  function lookPop() {
    const b = h('sav-button', { slot: 'trigger', icon: 'a-large-small', label: t('rr_look'), title: t('rr_look'), appearance: 'ghost', variant: 'neutral', square: true });
    const size = h('b.rdsize', look.size + '%');
    const set = (k, v) => { look[k] = v; size.textContent = look.size + '%'; store('savbooks-reader', JSON.stringify(look)); relayout(); };
    grow = (d) => set('size', Math.max(70, Math.min(220, look.size + d)));
    return h('sav-popover', { placement: 'bottom-end', heading: t('rr_look'), 'sheet-on-mobile': true, style: '--width:19rem' }, b, h('div.form',
      segmented(t('rd_theme'), theme, Object.keys(THEMES).map((k) => [k, { light: 'sun', sepia: 'coffee', night: 'moon' }[k], t('rd_' + k)]), (v) => { theme = v; store('savbooks-rtheme', v); relayout(); }, { show: true }),
      h('div.prow', h('span.grow', t('rr_size')), iconBtn('a-arrow-down', t('rd_smaller'), () => grow(-10)), size, iconBtn('a-arrow-up', t('rd_bigger'), () => grow(10))),
      select(t('rr_face'), [['', t('rr_own')], ...FACES.map((f) => [f, f, `font-family:${fontStack(f)}`])], look.face, (v) => set('face', v)),
      select(t('rr_line'), [['', t('rr_own')], ['1.35', t('rr_line_s')], ['1.6', t('rr_line_m')], ['1.9', t('rr_line_l')]], look.line, (v) => set('line', v)),
      select(t('rr_margin'), [['s', t('rr_margin_s')], ['m', t('rr_margin_m')], ['l', t('rr_margin_l')]], look.margin, (v) => set('margin', v)),
      mobile() ? null : toggle(t('rr_two'), look.two, (v) => set('two', v))));
  }
  function menu() {
    return [!S.user ? ['log-in', t('sign_in'), () => go('#/signin')] : null, ...book.menu().filter(Boolean),
      book.epub ? ['download', t('bk_epub'), () => epub()] : null,
      '-', phone ? ['highlighter', t('mk_title'), () => marks.panel()] : null, phone ? ['search', t('rr_find'), () => finder()] : null, ['undo-2', t('rr_start'), () => jump(() => openPart(0))], book.report ? ['flag', t('report'), () => book.report()] : null];
  }
  async function epub() { const n = toast(t('preparing'), 'neutral', { duration: 0 }); try { await book.epub(); } finally { n.remove(); } }
  const full = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});

  // ------------------------------------------------------------------ links, clicks, swipes, keys

  function follow(a) {
    const href = a.getAttribute('href') || '', [file, id] = href.split('#');
    if (/^(https?|mailto|tel):/i.test(href)) return void window.open(href, '_blank', 'noopener');
    const i = file ? parts.findIndex((p) => p.id + '.xhtml' === file || p.ids?.includes(file.slice(0, -6))) : st.part;
    if (i < 0) return undefined;
    // a note is read here, without leaving the page
    const note = id && (a.dataset.note || (/^nota\d+$/.test(id) && parts[i].kind === 'notes' && st.part !== i)) ? noteText(parts[i], id) : '';
    if (note) return void dialog({ title: `${t('i_note')} ${a.textContent.trim().replace(/^[[(]|[\])]$/g, '')}`, width: '30rem', body: h('p.rdnote', note), actions: [{ label: t('close') }, { label: t('rr_notes'), run: () => { jump(() => openPart(i, () => idPage(id))); } }] });
    return jump(() => openPart(i, () => idPage(id || 'bk-' + file.slice(0, -6))));
  }
  /** The words of a note, without the links that go back; '' when what is there is not a note (a chapter, say). */
  function noteText(p, id) {
    let n = dom(p).querySelector('#' + CSS.escape(id));
    // often the name is on a small link, or on an empty one, at the beginning of the note
    if (n && !/^(li|aside|p|div|dd|section|td)$/.test(n.localName)) n = n.closest('li,aside,p,dd,div:not(.bk-body,.bk-html),td');
    if (!n || n.matches('.bk-body,.bk-html')) return '';
    if (n.localName === 'p' && n.parentElement?.matches('li,aside,[data-fn]')) n = n.parentElement;
    const c = n.cloneNode(true);
    c.querySelectorAll('a').forEach((x) => { if (/^[\W\d]*$/.test(x.textContent)) x.remove(); });
    const x = [...(c.querySelector('p') ? c.querySelectorAll('p') : [c])].map((y) => y.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');
    return x.length > 4000 ? '' : x;
  }
  const idPage = (id) => { const el = flow.querySelector('#' + CSS.escape(id)), x = el && rects(el)[0]; return x === undefined || x === null ? 0 : pageAt(x); };
  let down = null, moved = 0, closing = false;
  // a press outside an open menu or panel only closes it: seen before they do (capture on the window), the page stays
  const press = () => { closing = !!frame.querySelector('sav-popover[open], sav-dropdown[open]'); },
    ahead = rtl ? () => prev() : () => next(), behind = rtl ? () => next() : () => prev(); // towards the right, towards the left
  addEventListener('pointerdown', press, true);
  stage.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
  stage.addEventListener('pointerup', (e) => {
    if (!down) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    down = null;
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
    moved = Date.now(); // words being selected with the mouse, or a swipe: not a click
    if (!closing && !marks.busy() && e.pointerType !== 'mouse' && Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.4) { if (dx < 0) ahead(); else behind(); }
  });
  stage.addEventListener('pointercancel', () => { down = null; });
  stage.addEventListener('click', (e) => {
    const path = e.composedPath(), a = path.find((x) => x.localName === 'a');
    if (a) e.preventDefault();
    if (path.some((x) => x.classList?.contains('mkbar')) || Date.now() - moved < 350) return;
    if (a) { marks.hide(); follow(a); return; }
    if (path.some((x) => x.localName === 'sav-button') || closing || marks.click(e)) return;
    const r = stage.getBoundingClientRect(), k = (e.clientX - r.left) / r.width;
    if (k < 0.3) behind(); else if (k > 0.7) ahead(); else frame.classList.toggle('calm'); // in the middle: only the page, or the bars again
  });
  view.addEventListener('scroll', () => { view.scrollLeft = 0; });
  let wheel = 0, wheelT = 0;
  stage.addEventListener('wheel', (e) => {
    if (e.ctrlKey) return;
    e.preventDefault();
    if (Date.now() - wheelT < 380) return;
    wheel += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? (rtl ? -e.deltaX : e.deltaX) : e.deltaY;
    if (Math.abs(wheel) > 50) { if (wheel > 0) next(); else prev(); wheel = 0; wheelT = Date.now(); }
  }, { passive: false });
  let sliding = false;
  slider.addEventListener('input', () => { sliding = true; where.textContent = `${Math.round(slider.value / 10)}%`; });
  slider.addEventListener('change', () => { const v = +slider.value / 1000; sliding = false; jump(() => seek(v)); });
  const keys = (e) => {
    if (e.defaultPrevented || document.querySelector('sav-dialog[open], sav-drawer[open], sav-popover[open], sav-dropdown[open]')) return;
    const mod = e.metaKey || e.ctrlKey, inside = e.composedPath().map((x) => x.localName || '');
    if (mod && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'f') { e.preventDefault(); finder(); return; }
    if (mod || e.altKey || inside.some((x) => /^(input|textarea|sav-input|sav-select|sav-range)$/.test(x))) return;
    if (e.key === ' ' && inside.includes('sav-button')) return;
    if (e.key === 'Escape' && marks.busy()) { getSelection()?.removeAllRanges(); marks.hide(); return; }
    // with words selected: H highlights them, N writes a note on them
    if (/^[hn]$/i.test(e.key) && (e.key.toLowerCase() === 'h' ? marks.add() : marks.note())) { e.preventDefault(); return; }
    const run = { ArrowRight: ahead, PageDown: next, ArrowDown: next, ' ': e.shiftKey ? prev : next, ArrowLeft: behind, PageUp: prev, ArrowUp: prev, Home: () => jump(() => openPart(0)), End: () => jump(() => seek(1)), '+': () => grow(10), '=': () => grow(10), '-': () => grow(-10), f: full, F: full }[e.key];
    if (run) { e.preventDefault(); run(); }
  };
  addEventListener('keydown', keys);
  const ro = new ResizeObserver(() => { if (stage.clientWidth && stage.clientHeight) relayout(); });
  // left and come back: if the book went on somewhere else (the phone), the same page opens here too
  let away = 0;
  const seen = async () => {
    if (document.hidden) { away = Date.now(); if (pushT) push({ keepalive: true }); return; }
    if (!book.route || !S.user?.verified || Date.now() - away < 60e3) return;
    try {
      const { read: r } = await api(book.route, undefined, { doc: pid });
      if (r && r.at !== known && !places.get(pid)?.dirty) { known = r.at; jump(() => goTo(r)); toast(t('rr_moved'), 'neutral'); }
    } catch { /* no connection */ }
    marks.sync();
  };
  document.addEventListener('visibilitychange', seen);

  // ------------------------------------------------------------------ beginning and end

  // the bookmark: what this browser has not sent yet goes first, and the account answers with the newest
  let mark = places.get(pid);
  if (mark?.dirty && book.route && S.user?.verified && !S.offline) mark = await places.push(pid, book.route).catch(() => mark) || mark;
  else if (!mark?.dirty && book.read && !S.offline) mark = book.read;
  mark = mark || book.read;
  if (typeof mark?.at === 'string') known = mark.at;
  await document.fonts.ready.catch(() => {});
  marks = readerMarks({ pid, book, parts, frame, stage, host, shell, flow, order, home, texts, letters, blockEl, pageOf, jump, openPart, panel, part: () => st.part,
    percentOf: (b) => { const p = parts[home[b]], i = p.text.findIndex((x) => x[0] === b); return Math.round((p.from + p.len * p.text.slice(0, i).reduce((n, x) => n + x[1].length, 0) / Math.max(1, p.text.reduce((n, x) => n + x[1].length, 0))) / total * 100); } });
  if (mark && !book.still) goTo(mark); else openPart(0);
  if (mark?.block) { const p = { ...mark }; stay = () => pageOf(p.block, p.offset); }
  ro.observe(stage);
  // a typeface that arrives later changes the lines
  const fonts = () => relayout();
  document.fonts.addEventListener?.('loadingdone', fonts);

  return {
    reader: true,
    close() {
      if (pushT) push({ keepalive: true });
      ro.disconnect();
      removeEventListener('keydown', keys);
      removeEventListener('pointerdown', press, true);
      document.removeEventListener('visibilitychange', seen);
      document.fonts.removeEventListener?.('loadingdone', fonts);
      CSS.highlights?.delete('sb-read');
      marks.close();
      book.close?.();
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    },
  };
}
