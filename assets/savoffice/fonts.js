/**
 * Choosing a typeface: one window for every app of SavOffice (SavDocuments, SavBooks, SavPresentations, SavPdfs…), so
 * it looks and works the same everywhere. Three sources, all open and free:
 *   - Included: the typefaces the app serves itself (nothing to download), with the ones the document already uses first;
 *   - Bunny Fonts: the whole catalog of fonts.bunny.net (about 2000 families), searched inside the app and loaded from
 *     there when a document uses one (the page needs fonts.bunny.net in style-src, font-src and connect-src);
 *   - From file: TrueType, OpenType, WOFF or WOFF2 up to 5 MB, kept in the account by the app (files.list/upload/remove),
 *     or only used here (files.local: SavPdfs writes it into the PDF itself).
 *
 *   import { fontDialog, loadFont, bunnyCss, fontFile } from '../../assets/savoffice/fonts.js';
 *   const f = await fontDialog({
 *     included: [{ n, c, css }],          the app's own: name, kind, the font-family that shows it
 *     used: [{ n, c, b? | f? }],          the ones of this document that are not included
 *     current: 'Name',                    marked in the lists
 *     label: 'In this document',          the heading of `used`
 *     files: { list: async () => [{ id, name, bytes }], upload: async (file, name) => ({ id, name }), remove: async (id),
 *              url: (id) => address of the file } | { local: true } | null,
 *     note: 'what a typeface from file does here'
 *   });                                   -> { n, c, b? (Bunny slug), bold? (it has a bold) | f? (id of a file) | blob? (local file) } or null
 * c, the kind: sans-serif | serif | display | handwriting | monospace (the categories of Bunny Fonts).
 *   loadFont(f, url?)    makes it usable on the page (Bunny: its stylesheet; a file: a FontFace)
 *   fontFaces(f, bold?)  the files of a typeface with the letters each one has (Bunny: one per alphabet), to embed it (SavPdfs)
 */
const IT = () => (document.documentElement.lang || navigator.language || 'en').startsWith('it');
const T = {
  title: ['Typefaces', 'Caratteri'], inc: ['Included', 'Inclusi'], used: ['In this document', 'In questo documento'], file: ['From file', 'Da file'],
  mine: ['Your typefaces', 'I tuoi caratteri'], search: ['Search among about 2000 typefaces', 'Cerca tra circa 2000 caratteri'],
  bunny_t: ['Open and free typefaces from Bunny Fonts (fonts.bunny.net), loaded from there when a document uses them.', 'Caratteri liberi e gratuiti di Bunny Fonts (fonts.bunny.net), caricati da lì quando un documento li usa.'],
  off: ['Bunny Fonts cannot be reached now.', 'Bunny Fonts non è raggiungibile adesso.'], none_found: ['No typeface with this name.', 'Nessun carattere con questo nome.'],
  file_t: ['A typeface of yours (TrueType, OpenType, WOFF or WOFF2, at most 5 MB): it is kept in your account and whoever opens your documents sees it. Use only typefaces you may share.', 'Un tuo carattere (TrueType, OpenType, WOFF o WOFF2, al massimo 5 MB): resta nel tuo account e chi apre i tuoi documenti lo vede. Usa solo caratteri che puoi condividere.'],
  local_t: ['A typeface of yours (TrueType, OpenType, WOFF or WOFF2, at most 5 MB), written into the file with the text. Use only typefaces you may share.', 'Un tuo carattere (TrueType, OpenType, WOFF o WOFF2, al massimo 5 MB), scritto nel file insieme al testo. Usa solo caratteri che puoi condividere.'],
  choose: ['Choose the file', 'Scegli il file'], name: ['Name', 'Nome'], name_ph: ['e.g. My Typeface', 'es. Il mio carattere'], add: ['Add and use', 'Aggiungi e usa'],
  none: ['No typeface from file yet.', 'Ancora nessun carattere da file.'], use: ['Use', 'Usa'], del: ['Delete', 'Elimina'], more: ['Show {n} more', 'Mostra altri {n}'],
  close: ['Close', 'Chiudi'], all: ['All', 'Tutti'], kind: ['Kind', 'Tipo'], big: ['The file is larger than 5 MB.', 'Il file supera i 5 MB.'],
  bad: ['This is not a TrueType, OpenType, WOFF or WOFF2 typeface.', 'Non è un carattere TrueType, OpenType, WOFF o WOFF2.'], failed: ['It could not be done.', 'Non è stato possibile.'],
  'sans-serif': ['Sans serif', 'Senza grazie'], serif: ['Serif', 'Con grazie'], display: ['Display', 'Decorativo'], handwriting: ['Handwriting', 'Calligrafico'], monospace: ['Monospace', 'Monospaziato'],
};
const w = (k, v = {}) => (T[k] ? T[k][IT() ? 1 : 0] : k).replace(/\{(\w+)\}/g, (m, x) => v[x] ?? m);
export const KINDS = ['sans-serif', 'serif', 'display', 'handwriting', 'monospace'];
export const BUNNY = 'https://fonts.bunny.net';
const NAME = /^[A-Za-z0-9][A-Za-z0-9 -]{0,59}$/, SLUG = /^[a-z0-9][a-z0-9-]{0,59}$/;
const CSS = `.so-fonts sav-tab{--sav-tab-padding:.6rem 0 0}.so-fonts .so-f-stack{display:grid;gap:.7rem;grid-template-columns:minmax(0,1fr)}
.so-fonts .so-f-list{max-height:46vh;overflow:auto}.so-fonts h4{font-size:.85rem;color:var(--sav-color-text-muted);margin:.4rem 0 0;font-weight:600}
.so-fonts .so-f-kind{font-family:var(--sav-font);font-size:.74rem;font-weight:400;font-style:normal;letter-spacing:0;text-transform:none;color:var(--sav-color-text-muted)}
.so-fonts .so-f-row{display:flex;gap:.5rem;align-items:center;flex-wrap:wrap}.so-fonts .so-f-row>.so-f-grow{flex:1 1 12rem;min-width:0}
.so-fonts .so-f-two{display:grid;gap:.6rem;grid-template-columns:repeat(auto-fit,minmax(11rem,1fr))}.so-fonts p{margin:0;color:var(--sav-color-text-muted);font-size:var(--sav-font-size-sm,.85rem)}
.so-fonts .so-f-file{display:flex;align-items:center;gap:.6rem;padding:.4rem .6rem;border:1px solid var(--sav-color-border);border-radius:10px}.so-fonts .so-f-file>div{flex:1;min-width:0;display:grid}.so-fonts .so-f-file small{color:var(--sav-color-text-muted)}
.so-fonts .so-f-wait{display:grid;place-items:center;padding:1.5rem}`;
const el = (tag, attrs = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (v !== null && v !== undefined && v !== false) n.setAttribute(k, v === true ? '' : v); } n.append(...kids.flat().filter((x) => x !== null && x !== undefined && x !== false)); return n; };
const mb = (n) => `${(n / 1048576).toFixed(n < 1048576 ? 2 : 1)} MB`.replace('.', IT() ? ',' : '.');
const say = (msg, variant = 'danger') => (window.Sav?.toast ? window.Sav.toast({ message: msg, variant }) : alert(msg));

/** The address of the stylesheet of a family of Bunny Fonts (regular, italic, bold, bold italic). */
export const bunnyCss = (slug, weights = '400,400i,700,700i') => `${BUNNY}/css?family=${encodeURIComponent(slug)}:${weights}&display=swap`;

const loaded = new Set();
/** Makes a typeface usable on the page: a family of Bunny Fonts by its stylesheet, a file by a FontFace. url(id) gives the address of a file of the account. */
export function loadFont(f, url) {
  if (!f?.n) return;
  if (f.b && SLUG.test(f.b)) {
    if (loaded.has('b:' + f.b)) return;
    loaded.add('b:' + f.b);
    document.head.append(el('link', { rel: 'stylesheet', href: bunnyCss(f.b) }));
  } else if ((f.f || f.blob) && 'FontFace' in window) {
    const key = f.f ? 'f:' + f.f : 'l:' + f.n;
    if (loaded.has(key)) return;
    loaded.add(key);
    const src = f.blob ? f.blob.arrayBuffer() : Promise.resolve(`url(${url ? url(f.f) : `api/?r=font&id=${encodeURIComponent(f.f)}`})`);
    src.then((s) => new FontFace(f.n, s, { display: 'swap' }).load()).then((x) => document.fonts.add(x)).catch(() => loaded.delete(key));
  }
}

let catalog = null;
/** The catalog of Bunny Fonts, asked once per visit and only when its tab is opened. */
function bunnyList() {
  catalog ||= fetch(`${BUNNY}/list`).then((r) => { if (!r.ok) throw new Error('network'); return r.json(); })
    .then((d) => Object.entries(d).map(([b, v]) => ({ b, n: v.familyName, c: KINDS.includes(v.category) ? v.category : 'sans-serif', bold: !!v.isVariable || (v.weights || []).some((x) => x >= 600) })).filter((x) => NAME.test(x.n) && SLUG.test(x.b)).sort((a, b) => a.n.localeCompare(b.n)))
    .catch((e) => { catalog = null; throw e; });
  return catalog;
}

/** «U+0000-00FF, U+0131, U+4??» -> [[from, to], …] */
const ranges = (txt) => String(txt || '').split(',').map((x) => x.trim().replace(/^U\+/i, '')).filter(Boolean).map((x) => {
  if (x.includes('?')) return [parseInt(x.replace(/\?/g, '0'), 16), parseInt(x.replace(/\?/g, 'F'), 16)];
  const [a, b] = x.split('-'); return [parseInt(a, 16), parseInt(b || a, 16)];
}).filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b));
const faceCache = new Map();
/**
 * The files of a typeface, to embed it in a file (SavPdfs): Bunny Fonts splits a family by alphabet (latin, latin-ext,
 * cyrillic, greek…), each file with the letters of its unicode-range, so a text takes the file that has each letter.
 *   fontFaces(f, bold?, url?) -> [{ ranges: [[from, to]] | null (every letter), bytes: async () => Uint8Array }] (latin first)
 *   covers(face, codePoint) -> whether that file has the letter
 * A family without its bold gives its regular files. A file of the device or of the account is one face with every letter.
 */
export async function fontFaces(f, bold = false, url) {
  const one = (get) => [{ ranges: null, bytes: get }];
  if (f.blob) return one(async () => new Uint8Array(await f.blob.arrayBuffer()));
  if (f.f) return one(async () => { const r = await fetch(url ? url(f.f) : `api/?r=font&id=${encodeURIComponent(f.f)}`, { credentials: 'same-origin' }); if (!r.ok) throw new Error('network'); return new Uint8Array(await r.arrayBuffer()); });
  if (!f.b || !SLUG.test(f.b)) throw new Error('font');
  const key = f.b + (bold ? ':700' : ':400');
  if (!faceCache.has(key)) faceCache.set(key, (async () => {
    const css = await (await fetch(bunnyCss(f.b, bold ? '700' : '400'))).text();
    const faces = css.split('@font-face').slice(1).map((b) => {
      const src = (b.match(/url\(([^)]+\.woff)\)/) || b.match(/url\(([^)]+\.woff2)\)/) || [])[1];
      if (!src) return null;
      const href = new URL(src.replace(/["']/g, ''), BUNNY).href;
      let got = null;
      return { ranges: ranges((b.match(/unicode-range:\s*([^;]+);/) || [])[1]) || null, latin: /\/\*\s*latin\s*\*\//.test(b),
        bytes: () => (got ||= fetch(href).then((r) => { if (!r.ok) throw new Error('network'); return r.arrayBuffer(); }).then((x) => new Uint8Array(x))) };
    }).filter(Boolean);
    faces.forEach((x) => { if (x.ranges && !x.ranges.length) x.ranges = null; });
    return faces.sort((a, b) => b.latin - a.latin);
  })().catch((e) => { faceCache.delete(key); throw e; }));
  const faces = await faceCache.get(key);
  if (!faces.length) { if (bold) return fontFaces(f, false, url); throw new Error('font'); }
  return faces;
}
export const covers = (face, cp) => !face.ranges || face.ranges.some(([a, b]) => cp >= a && cp <= b);
/** The bytes of the file of a typeface with its Latin letters (the first of fontFaces). */
export async function fontFile(f, bold = false, url) { return (await fontFaces(f, bold, url))[0].bytes(); }

/** The window. Resolves with the typeface chosen, once the window has closed (so the page has its focus back), or null. */
export function fontDialog({ included = [], used = [], current = '', label = '', files = null, note = '' } = {}) {
  if (!document.getElementById('so-fonts-css')) document.head.append(Object.assign(document.createElement('style'), { id: 'so-fonts-css', textContent: CSS }));
  let picked = null, d = null;
  const url = files?.url;
  const pick = (f) => { loadFont(f, url); const { css, ...out } = f; picked = out; d?.hide(); };
  const family = (f) => f.css || `"${f.n}", ${f.c === 'serif' ? 'serif' : f.c === 'monospace' ? 'monospace' : f.c === 'handwriting' ? 'cursive' : 'sans-serif'}`;
  const row = (f) => el('sav-menu-item', { value: f.n, current: f.n === current || null, style: `font-family:${family(f)};font-size:1.05rem` }, f.n, el('span', { slot: 'suffix', class: 'so-f-kind' }, w(KINDS.includes(f.c) ? f.c : 'sans-serif')));
  const menu = (list, lbl) => { const map = new Map(list.map((f) => [f.n, f])), m = el('sav-menu', { label: lbl }, list.map(row)); m.addEventListener('sav-select', (e) => { const f = map.get(e.detail.value); if (f) pick(f); }); return m; };

  // included, with those of the document first
  const incNames = new Set(included.map((f) => f.n)), mine = used.filter((f) => f?.n && !incNames.has(f.n));
  mine.forEach((f) => loadFont(f, url));
  const inc = el('div', { class: 'so-f-stack' }, mine.length ? [el('h4', {}, label || w('used')), menu(mine, label || w('used')), el('h4', {}, w('inc'))] : null, el('div', { class: 'so-f-list' }, menu(included, w('inc'))));

  // Bunny Fonts: what is seen is loaded, so each name shows in its own typeface
  const q = el('sav-input', { type: 'search', placeholder: w('search'), clearable: true, size: 'sm', 'aria-label': w('search'), class: 'so-f-grow' });
  const kind = el('sav-select', { value: 'all', size: 'sm', 'sheet-on-mobile': true, 'aria-label': w('kind') }, el('option', { value: 'all' }, w('all')), KINDS.map((c) => el('option', { value: c }, w(c))));
  const list = el('div', { class: 'so-f-list' }), seen = new Set();
  const look = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    look.unobserve(e.target);
    const b = e.target._b;
    if (!b || seen.has(b) || loaded.has('b:' + b)) return;
    seen.add(b);
    document.head.append(el('link', { rel: 'stylesheet', href: bunnyCss(b, '400') }));
  }), { rootMargin: '120px' });
  let all = [], shown = 60;
  async function draw() {
    if (!all.length) {
      list.replaceChildren(el('div', { class: 'so-f-wait' }, el('sav-spinner')));
      try { all = await bunnyList(); } catch { list.replaceChildren(el('sav-empty-state', { heading: w('off'), icon: 'cloud-off' })); return; }
    }
    const s = String(q.value || '').trim().toLowerCase(), k = kind.value, hits = all.filter((f) => (k === 'all' || f.c === k) && (!s || f.n.toLowerCase().includes(s)));
    const m = menu(hits.slice(0, shown), 'Bunny Fonts');
    [...m.children].forEach((x, i) => { x._b = hits[i].b; look.observe(x); });
    const more = hits.length > shown ? el('sav-button', { size: 'sm', appearance: 'ghost', variant: 'neutral', onclick: () => { shown += 60; draw(); } }, w('more', { n: hits.length - shown })) : null;
    list.replaceChildren(hits.length ? m : el('sav-empty-state', { heading: w('none_found'), icon: 'search' }), more || '');
  }
  let qT = 0;
  q.addEventListener('input', () => { clearTimeout(qT); qT = setTimeout(() => { shown = 60; draw(); }, 180); });
  q.addEventListener('sav-clear', () => { shown = 60; draw(); });
  kind.addEventListener('change', () => { shown = 60; draw(); });
  const bunny = el('div', { class: 'so-f-stack' }, el('p', {}, w('bunny_t')), el('div', { class: 'so-f-row' }, q, kind), list);

  // from file: kept in the account, or used only here (local)
  let fromFile = null, drawFiles = null;
  if (files) {
    const name = el('sav-input', { label: w('name'), maxlength: 60, placeholder: w('name_ph'), size: 'sm' });
    const fkind = el('sav-select', { label: w('kind'), value: 'sans-serif', size: 'sm', 'sheet-on-mobile': true }, KINDS.map((c) => el('option', { value: c }, w(c))));
    const chosen = el('small', { style: 'color:var(--sav-color-text-muted)' });
    const box = el('div', { class: 'so-f-stack' });
    let file = null;
    const choose = () => new Promise((res) => {
      const i = el('input', { type: 'file', accept: '.ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff,font/woff2', style: 'display:none' });
      i.addEventListener('change', () => { const f = i.files?.[0]; i.remove(); res(f || null); });
      document.body.append(i); i.click();
    }).then((f) => {
      if (!f) return;
      if (f.size > 5242880) return say(w('big'));
      if (!/\.(ttf|otf|woff2?)$/i.test(f.name)) return say(w('bad'));
      file = f;
      chosen.textContent = `${f.name} · ${mb(f.size)}`;
      if (!name.value) name.value = f.name.replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' ').replace(/[^A-Za-z0-9 ]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60);
    });
    const add = async (b) => {
      if (!file) return choose();
      const n = String(name.value || '').trim().replace(/[^A-Za-z0-9 -]/g, '').slice(0, 60) || 'Font';
      if (files.local) return pick({ n, c: fkind.value, blob: file });
      b.loading = true;
      try { const x = await files.upload(file, n); pick({ n: x.name || n, c: fkind.value, f: x.id }); } catch (e) { say(e?.message && e.message !== 'network' ? e.message : w('failed')); } finally { b.loading = false; }
    };
    drawFiles = async () => {
      if (files.local || !files.list) return;
      let l = [];
      try { l = await files.list(); } catch { /* offline */ }
      l.forEach((f) => loadFont({ n: f.name, f: f.id }, url));
      box.replaceChildren(...(l.length ? l.map((f) => el('div', { class: 'so-f-file' }, el('div', {}, el('b', { style: `font-family:"${f.name}"` }, f.name), el('small', {}, mb(f.bytes || 0))),
        el('sav-button', { size: 'sm', appearance: 'outline', variant: 'neutral', onclick: () => pick({ n: f.name, c: f.c || 'sans-serif', f: f.id }) }, w('use')),
        el('sav-button', { size: 'sm', appearance: 'ghost', variant: 'danger', icon: 'trash', square: true, label: w('del'), onclick: async () => { try { await files.remove(f.id); drawFiles(); } catch { say(w('failed')); } } }))) : [el('p', {}, w('none'))]));
    };
    const addB = el('sav-button', { size: 'sm', icon: 'plus', variant: 'primary', onclick: (e) => add(e.currentTarget) }, w('add'));
    fromFile = el('div', { class: 'so-f-stack' }, el('p', {}, note || w(files.local ? 'local_t' : 'file_t')),
      el('div', { class: 'so-f-row' }, el('sav-button', { size: 'sm', icon: 'file-up', appearance: 'outline', variant: 'neutral', onclick: () => choose() }, w('choose')), chosen),
      el('div', { class: 'so-f-two' }, name, fkind), el('div', {}, addB), files.local ? null : [el('h4', {}, w('mine')), box]);
  }

  const tabs = el('sav-tabs', {}, el('sav-tab', { label: w('inc') }, inc), el('sav-tab', { label: 'Bunny Fonts' }, bunny), fromFile ? el('sav-tab', { label: w('file') }, fromFile) : null);
  let bunnyOn = false;
  tabs.addEventListener('sav-tab-show', (e) => { if (!bunnyOn && e.detail?.index === 1) { bunnyOn = true; draw(); } });
  d = el('sav-dialog', { class: 'so-fonts', label: w('title'), 'sheet-on-mobile': true, style: '--width:min(36rem, calc(100vw - 2rem))' }, tabs,
    el('sav-button', { slot: 'footer', appearance: 'outline', variant: 'neutral', onclick: () => d.hide() }, w('close')));
  const closed = new Promise((res) => d.addEventListener('sav-after-hide', (e) => { if (e.target !== d) return; look.disconnect(); d.remove(); res(picked); }));
  document.body.append(d);
  customElements.whenDefined('sav-dialog').then(() => d.show());
  drawFiles?.();
  return closed;
}
