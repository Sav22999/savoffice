/**
 * Choosing a typeface: the window shared by the apps of SavOffice (../../assets/savoffice/fonts.js): included ones, the
 * catalog of Bunny Fonts searched inside the app (loaded from fonts.bunny.net when a presentation uses one), and
 * typefaces from file kept in the account (5 MB at most). The ones that are not included go into meta.fonts of the
 * presentation, so it looks the same for everybody. Here a typeface is {id: key of FONTS | 'b:<slug>' | 'f:<id>', n, c},
 * with 'cursive' for the handwriting ones.
 */
import { api, get, state } from './core.js';
import { t } from './i18n.js';
import { EXTRA, FONTS, registerFonts } from './themes.js';
import { fontDialog as sharedFonts } from '../../assets/savoffice/fonts.js';

const toShared = (c) => (c === 'cursive' ? 'handwriting' : c || 'sans-serif');
const fromShared = (c) => (c === 'handwriting' ? 'cursive' : c || 'sans-serif');

/** Adds a typeface to the presentation (if it is not included and not there yet). */
export function addDeckFont(deck, f) {
  if (!f || FONTS[f.id] || (deck.meta.fonts || []).some((x) => x.id === f.id)) return;
  deck.do({ k: 'deck.set', p: { fonts: [...(deck.meta.fonts || []), { id: f.id, n: f.n, c: f.c || 'sans-serif' }].slice(-24) } });
}

/** The dialog. Resolves with {id, n, c} or null, once the dialog has closed (so the page has its focus back). */
export function fontDialog({ current = '', used = [] } = {}) {
  registerFonts(used);
  const included = Object.entries(FONTS).map(([id, f]) => ({ id, n: f[0], c: toShared(f[1]), css: `"SP ${f[0]}", ${f[1]}` }));
  const byName = new Map(included.map((f) => [f.n, f.id]));
  const mine = used.filter((f) => !FONTS[f.id]).map((f) => ({ n: f.n, c: toShared(f.c), ...(f.id[0] === 'b' ? { b: f.id.slice(2) } : { f: f.id.slice(2) }) }));
  const files = state.user ? {
    list: async () => (await get('font.list')).fonts.map((f) => ({ ...f, c: toShared(EXTRA['f:' + f.id]?.[1]) })),
    upload: async (file, name) => {
      let j;
      try {
        const r = await fetch(`api/?r=font.upload&name=${encodeURIComponent(name)}`, { method: 'POST', credentials: 'same-origin', headers: { 'X-CSRF-Token': state.csrf, 'Content-Type': 'application/octet-stream' }, body: file });
        j = await r.json().catch(() => ({}));
      } catch { j = { error: 'network' }; }
      if (!j.ok) throw new Error(j.error ? t('err_' + j.error) : 'network');
      return j.font;
    },
    remove: (id) => api('font.delete', { id }),
    url: (id) => `api/?r=font&id=${id}`,
  } : null;
  const curName = FONTS[current]?.[0] || EXTRA[current]?.[0] || '';
  return sharedFonts({ included, used: mine, current: curName, label: t('fonts_deck'), files }).then((f) => {
    if (!f) return null;
    const id = byName.get(f.n) || (f.b ? 'b:' + f.b : f.f ? 'f:' + f.f : null);
    if (!id) return null;
    const out = { id, n: f.n, c: fromShared(f.c) };
    registerFonts([out]);
    return out;
  });
}
