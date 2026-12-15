/**
 * Typefaces. Three sources, all open and free, chosen in the window shared by the apps of SavOffice
 * (../../assets/savoffice/fonts.js):
 *   - included: served by SavDocuments (assets/fonts.css, fonts/), nothing to download;
 *   - Bunny Fonts: the whole catalog of fonts.bunny.net searched inside the app, loaded from there when a document uses one;
 *   - from file: TrueType, OpenType, WOFF, WOFF2 up to 5 MB, kept in the account (api font.*).
 * A document lists in settings.fonts the typefaces that are not included, so it looks the same for everybody who opens it.
 */
import { h } from './ui.js';
import { t } from './i18n.js';
import { S, api } from './store.js';
import { BUILTIN, FONTS, KINDS, fontStack } from './settings.js';
import { fontDialog as sharedFonts } from '../../assets/savoffice/fonts.js';

const BUNNY = 'https://fonts.bunny.net';
export const KIND_LIST = ['sans-serif', 'serif', 'display', 'handwriting', 'monospace'];
const loaded = new Set();

/** Makes a typeface usable on the page (and remembers its kind for the fallback). */
export function loadFont(f) {
  if (!f?.n || BUILTIN[f.n]) return;
  KINDS[f.n] = f.c || 'sans-serif';
  const key = f.b ? 'b:' + f.b : 'f:' + f.f;
  if (!f.b && !f.f) return;
  if (loaded.has(key)) return;
  loaded.add(key);
  if (f.b) document.head.append(h('link', { rel: 'stylesheet', href: `${BUNNY}/css?family=${encodeURIComponent(f.b)}:400,400i,700,700i&display=swap` }));
  else if ('FontFace' in window) new FontFace(f.n, `url(api/?r=font&id=${f.f})`, { display: 'swap' }).load().then((x) => document.fonts.add(x)).catch(() => loaded.delete(key));
}
export const useFonts = (s) => (s?.fonts || []).forEach(loadFont);
/** The list of a document with one more typeface (the included ones are never listed). */
export const withFont = (list, f) => (BUILTIN[f.n] ? list || [] : [...(list || []).filter((x) => x.n !== f.n), { n: f.n, c: f.c || 'sans-serif', ...(f.b ? { b: f.b } : { f: f.f }) }].slice(-24));
/** Options for a typeface menu: included ones, then those of the document, then "More typefaces…". */
export const fontOptions = (docFonts = []) => [...FONTS.map((f) => [f, f, `font-family:${fontStack(f)}`]), ...docFonts.filter((f) => !BUILTIN[f.n]).map((f) => [f.n, f.n, `font-family:${fontStack(f.n)}`]), ['__more', t('more_fonts'), 'font-weight:600']];

/**
 * Choosing a typeface: the window shared by the apps of SavOffice (included, Bunny Fonts, from file). onpick({n, c, b?|f?})
 * receives the choice; the caller adds it to the document (withFont) and uses it.
 */
export function fontDialog({ current = '', used = [], onpick }) {
  const files = S.user ? {
    list: async () => (await api('font.list')).fonts.map((f) => ({ ...f, c: KINDS[f.name] || 'sans-serif' })),
    upload: async (file, name) => {
      const r = await fetch(`api/?r=font.upload&name=${encodeURIComponent(name)}`, { method: 'POST', headers: { 'X-CSRF-Token': S.csrf, 'Content-Type': 'application/octet-stream' }, body: file }).catch(() => null);
      const j = r ? await r.json().catch(() => ({})) : { error: 'network' };
      if (!j.ok) throw new Error(j.error ? t('err_' + j.error) : 'network');
      return j.font;
    },
    remove: (id) => api('font.delete', { id }),
    url: (id) => `api/?r=font&id=${id}`,
  } : null;
  return sharedFonts({ included: FONTS.map((n) => ({ n, c: BUILTIN[n], css: fontStack(n) })), used, current, label: t('fonts_doc'), files })
    .then((f) => { if (f) { loadFont(f); onpick?.(f); } return f; });
}
