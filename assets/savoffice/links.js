/**
 * Objects of another app of SavOffice that stay linked to it: a diagram of SavDiagrams, a board of SavWhiteboard, the first
 * page of a score of SavScores, a chart
 * of SavSpreadsheets put in a document, a slide, a page of notes… Each one keeps two things:
 *   - the link: {a: the app, id: what it is there, v: the version it was drawn from}
 *   - a picture of it as it was then (or, for the cells and charts that a document draws itself, their values).
 * When the page opens and each time the person comes back to it, the app asks this module whether the source changed:
 * a newer version is drawn again and kept; a source that cannot be reached (deleted, not shared any more, no network,
 * a file opened by somebody else) leaves the picture as it was. Printing and PDF use what is drawn: they are static.
 * A file of the app (.savdoc, .savpre…) carries both the link and the picture.
 *
 *   import { cleanLink, check, picture, watchLinks } from '../../assets/savoffice/links.js';
 *   cleanLink(x)        -> {a, id, v} | null          only what a link may hold
 *   check(link)         -> 'same' | 'changed' | 'gone'   one list call per app, kept for a few seconds
 *   picture(link)       -> {blob, width, height, title, v}   the source drawn now (a PNG)
 *   watchLinks(fn)      fn() now, when the page is shown again and when the window gets the focus back (not more than
 *                       once every 10 s); returns a function that stops it
 *   linkOf(from)        the link of something chosen in «Insert media» (its «from»), or null
 *   appName(link), appIcon(link), openUrl(link), openSource(link)   the app of a link; its object opened there (new tab)
 */
const APPS = {
  savdiagrams: { mod: '../../savdiagrams/assets/embed.js', list: 'diagramVersions', draw: (m, id) => m.diagramPng(id) },
  savwhiteboard: { mod: '../../savwhiteboard/assets/embed.js', list: 'boardVersions', draw: (m, id) => m.boardPng(id) },
  savscores: { mod: '../../savscores/assets/embed.js', list: 'scoreVersions', draw: (m, id) => m.scorePng(id) },
  savspreadsheets: {
    mod: '../../savspreadsheets/assets/embed.js', list: 'sheetVersions', key: (id) => id.split('!')[0],
    // a chart of a workbook, as a picture (the cells and the charts that a document draws itself are refreshed by it)
    draw: async (m, id) => { const x = await m.readSource(id); if (x.kind !== 'chart') throw Object.assign(new Error('gone'), { code: 'gone' }); return { blob: await m.chartBlob(x), width: x.w * 2, height: x.h * 2, title: x.title, v: x.v }; },
  },
};
const ID = /^[A-Za-z0-9_-]{4,40}(![a-z0-9]{1,12}!(#[a-z0-9]{4,12}|[A-Z]{1,2}[1-9]\d{0,5}(:[A-Z]{1,2}[1-9]\d{0,5})?))?$/;

export function cleanLink(x) {
  if (typeof x === 'string') { try { x = JSON.parse(x); } catch { return null; } }
  if (!x || typeof x !== 'object' || !APPS[x.a] || typeof x.id !== 'string' || !ID.test(x.id)) return null;
  const v = Number.isInteger(x.v) && x.v >= 0 && x.v < 1e9 ? x.v : 0;
  return { a: x.a, id: x.id, v };
}

/** The name of the app of a link, and where its object opens there (in a new tab: the person changes it there). */
const NAMES = { savdiagrams: ['SavDiagrams', 'workflow', '#/d/'], savwhiteboard: ['SavWhiteboard', 'pen-line', '#/b/'], savscores: ['SavScores', 'file-music', '#/s/'], savspreadsheets: ['SavSpreadsheets', 'table', '#/d/'] };
export const appName = (link) => NAMES[cleanLink(link)?.a]?.[0] || 'SavOffice';
export const appIcon = (link) => NAMES[cleanLink(link)?.a]?.[1] || 'link';
export function openUrl(link) {
  const l = cleanLink(link);
  if (!l) return null;
  const id = APPS[l.a].key ? APPS[l.a].key(l.id) : l.id;
  return new URL(`../../${l.a}/${NAMES[l.a][2]}${encodeURIComponent(id)}`, import.meta.url).href;
}
export function openSource(link) { const u = openUrl(link); if (u) window.open(u, '_blank', 'noopener'); return !!u; }

export function linkOf(from) {
  if (!from) return null;
  return cleanLink(from.from === 'savdiagrams' || from.from === 'savwhiteboard' || from.from === 'savscores' ? { a: from.from, id: from.id, v: from.v } : from.from === 'savspreadsheets' && from.src ? { a: 'savspreadsheets', id: from.src, v: from.v } : null);
}

const mods = new Map(), lists = new Map();
const mod = (a) => { if (!mods.has(a)) mods.set(a, import(new URL(APPS[a].mod, import.meta.url).href).catch((e) => { mods.delete(a); throw e; })); return mods.get(a); };
/** The versions of everything of one app this person can open: one call, kept 8 seconds (a page with many links asks once). */
function versions(a) {
  const k = lists.get(a);
  if (k && Date.now() - k.at < 8000) return k.p;
  const p = mod(a).then((m) => m[APPS[a].list]());
  lists.set(a, { at: Date.now(), p });
  p.catch(() => lists.delete(a));
  return p;
}

export async function check(link) {
  const l = cleanLink(link);
  if (!l) return 'gone';
  let map;
  try { map = await versions(l.a); } catch { return 'gone'; } // not signed in there, no network: the picture stays
  const x = map.get(APPS[l.a].key ? APPS[l.a].key(l.id) : l.id);
  if (!x || x.gone) return 'gone';
  return x.v !== l.v ? 'changed' : 'same';
}

export async function picture(link) {
  const l = cleanLink(link);
  if (!l) throw Object.assign(new Error('gone'), { code: 'gone' });
  const m = await mod(l.a), r = await APPS[l.a].draw(m, l.id);
  return { ...r, v: Number.isInteger(r.v) ? r.v : l.v };
}

export function watchLinks(fn) {
  let last = 0, busy = false;
  const run = async () => {
    if (busy || Date.now() - last < 10000) return;
    busy = true; last = Date.now();
    try { await fn(); } catch (e) { console.warn(e); } finally { busy = false; }
  };
  const vis = () => { if (document.visibilityState === 'visible') run(); };
  document.addEventListener('visibilitychange', vis);
  addEventListener('focus', run);
  setTimeout(run, 600);
  return () => { document.removeEventListener('visibilitychange', vis); removeEventListener('focus', run); };
}
