/**
 * The previews of the files of the drive: what its cards show (small) and where the preview window, which is the one of
 * every app (../../assets/savoffice/preview.js), reads them: the first lines of a text, the JSON inside a file of
 * SavOffice, the index of an archive, all read by the server. Read once per version.
 */
import { ctxAt, dialog, h, icon, iconBtn, put } from './ui.js';
import { api, fileUrl, request, thumbUrl } from './store.js';
import { getLang } from './i18n.js';
import { READS, ext, foreignFrom, officeFrom, officeParts, previewKit } from '../../assets/savoffice/preview.js';

export { OFFICE_PREVIEW, READS, isArchive, kindOf } from '../../assets/savoffice/preview.js';

export const KIT = previewKit({ ctxAt, dialog, h, icon, iconBtn, put }, { lang: getLang });
const memo = new Map();

/**
 * What the cards show of a file, asked together with the other cards near the screen: 20 files in one request (file.heads),
 * so a folder of many documents never sends a burst of requests (the hosting answers 429 to too many). Gives {b64, whole},
 * {archive} or null (the card asks it alone, or shows the icon).
 */
const heads = [];
let headTimer = 0;
const headOf = (x) => new Promise((resolve, reject) => wantHead({ id: x.id, resolve, reject }));
function wantHead(w) {
  heads.push(w);
  if (heads.length >= 20) sendHeads(); else if (!headTimer) headTimer = setTimeout(sendHeads, 80);
}
async function sendHeads() {
  clearTimeout(headTimer);
  headTimer = 0;
  const part = heads.splice(0, 20);
  if (heads.length) headTimer = setTimeout(sendHeads, 0);
  if (!part.length) return;
  try {
    const d = await api('file.heads', undefined, { ids: [...new Set(part.map((w) => w.id))].join(',') });
    for (const w of part) {
      if ((d.later || []).includes(w.id)) setTimeout(() => wantHead(w), 1000);
      else w.resolve(d.heads?.[w.id] || null);
    }
  } catch (e) { for (const w of part) w.reject(e); }
}
const bytesOf = (b64) => { const bin = atob(b64), out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out; };

/** The beginning of a text file (a range of its bytes): {text, whole}. */
async function textOf(x, big) {
  const key = `t|${x.id}|${x.updated}|${big}`;
  if (memo.has(key)) return memo.get(key);
  const p = (async () => {
    const whole = x.size <= (big ? 400000 : 60000), hd = big ? null : await headOf(x);
    if (hd?.b64 !== undefined) return { text: new TextDecoder().decode(bytesOf(hd.b64)), whole: hd.whole };
    const r = await request(fileUrl(x.id, true), { cache: 'no-store', headers: whole ? {} : { Range: `bytes=0-${big ? 199999 : 3999}` } }, { lo: !big });
    if (!r.ok && r.status !== 206) throw new Error('preview');
    return { text: await r.text(), whole };
  })();
  memo.set(key, p);
  p.catch(() => memo.delete(key));
  return p;
}

/**
 * The JSON inside a file of SavOffice (a ZIP), with the names of its pictures: read by the server (file.heads), so the
 * size of the file does not matter; the pictures come one at a time when they are drawn (file.part). An older server:
 * the whole file, opened here.
 */
async function officeOf(x) {
  const key = `o|${x.id}|${x.updated}`;
  if (memo.has(key)) return memo.get(key);
  const p = (async () => {
    const hd = await headOf(x);
    if (hd?.json) {
      return officeParts(JSON.parse(hd.json), hd.names, async (path, w) => {
        if (!(hd.names || []).includes(path)) return '';
        const r = await request(`api/?r=file.part&id=${encodeURIComponent(x.id)}&path=${encodeURIComponent(path)}${w ? '&w=' + w : ''}&v=${encodeURIComponent(x.updated || '')}`, { credentials: 'same-origin' }, { lo: true });
        return r.ok ? URL.createObjectURL(await r.blob()) : '';
      });
    }
    if (hd && !hd.b64) throw new Error('preview'); // the server could not read it
    const r = await request(fileUrl(x.id, true), { cache: 'no-store' }, { lo: true });
    if (!r.ok) throw new Error('preview');
    return officeFrom(new Uint8Array(await r.arrayBuffer()));
  })();
  memo.set(key, p);
  p.catch(() => memo.delete(key));
  return p;
}

/**
 * A file of another program (Word, Excel, PowerPoint…) or a drawing of SavOffice, read here whole. The small ones are shown
 * on the cards too, and kept read while the page is open: the cards are drawn again often, and the window opens at once.
 */
const SMALL = 2e6;
// a Keynote, Pages or Numbers file of any size: only the picture inside it is read (in parts, ../../assets/savoffice/preview.js);
// a .savpdf keeps its icon, as a PDF does (its pages only in the window)
export const cardShows = (x) => !!READS[ext(x.name)] && !/^sav(not|pdf)$/.test(ext(x.name)) && (x.size <= SMALL || READS[ext(x.name)] === 'iwork');
function foreignOf(x, big) {
  if (x.size > SMALL || /^[ct]sv$/.test(ext(x.name))) return null; // the preview reads it by itself, and forgets it
  const key = `f|${x.id}|${x.updated}`;
  if (memo.has(key)) return memo.get(key);
  const p = (async () => {
    const r = await request(fileUrl(x.id, true), { credentials: 'same-origin', cache: 'no-store' }, { lo: !big });
    if (!r.ok) throw new Error('preview');
    return foreignFrom(await r.blob(), x.name);
  })();
  memo.set(key, p);
  p.catch((e) => { if (e?.code !== 'bad_file') memo.delete(key); }); // one that cannot be read is not asked again
  return p;
}

/** The index of an archive, as the server read it (lib/archive.php): {format, entries, total, bytes, truncated, …}. */
async function archiveOf(x, big) {
  const key = `a|${x.id}|${x.updated}`;
  if (memo.has(key)) return memo.get(key);
  const alone = () => api('node.archive', undefined, { id: x.id }).then((r) => r.archive);
  const p = big ? alone() : headOf(x).then((hd) => hd?.archive || alone());
  memo.set(key, p);
  p.catch(() => memo.delete(key));
  return p;
}

/** Where the preview of a file of the drive comes from. */
export const SOURCE = { url: (x) => fileUrl(x.id, true), thumb: (x) => thumbUrl(x.id, x.updated), text: textOf, office: officeOf, foreign: foreignOf, archive: archiveOf };

// ------------------------------------------------------------------ what the apps keep (the folders of the apps in My drive)

/*
 * The items of the folders of the apps are not files of the drive: their small pictures come from the apps themselves,
 * as their homes show them (same site: the session of the app goes with the request; without it, the icon stays).
 * Documents, books and spreadsheets: doc.previews (24 at a time) · presentations: home.list · boards: wb.init.
 */
const appGet = (app, r, q = '') => request(`../${app}/api/?r=${r}${q}`, { credentials: 'same-origin', cache: 'no-store' }, { lo: true }).then((res) => (res.ok ? res.json() : null)).catch(() => null);
const homes = new Map();
const appHome = (app, r) => { const k = app + r, m = homes.get(k); if (m && Date.now() - m.at < 60000) return m.p; const p = appGet(app, r); homes.set(k, { at: Date.now(), p }); return p; };
const waits = new Map();
function docPreview(app, id) {
  return new Promise((resolve) => {
    let w = waits.get(app);
    if (!w) { w = { list: [], timer: 0 }; waits.set(app, w); }
    w.list.push({ id, resolve });
    const go = async () => {
      clearTimeout(w.timer); w.timer = 0;
      const part = w.list.splice(0, 24);
      if (w.list.length) w.timer = setTimeout(go, 0);
      const d = await appGet(app, 'doc.previews', '&ids=' + part.map((x) => encodeURIComponent(x.id)).join(','));
      for (const x of part) x.resolve(d?.previews?.[x.id] || null);
    };
    if (w.list.length >= 24) go(); else if (!w.timer) w.timer = setTimeout(go, 80);
  });
}
async function appView(x) {
  const app = x.office.app, id = x.id.split(':').slice(2).join(':');
  if (app === 'savdocuments' || app === 'savbooks') {
    const pv = await docPreview(app, id);
    if (!pv) return null;
    const base = `../${app}/assets/`;
    KIT.pageSheet(base + 'fonts.css');
    const [T, C] = await Promise.all([import(`../../${app}/assets/thumbs.js`), import(`../../${app}/assets/clean.js`)]);
    const blocks = (pv.blocks || []).map((b) => ({ h: C.cleanBlocks(String(b?.h ?? b ?? ''))[0] })).filter((b) => b.h);
    return KIT.shadowBox([base + 'doc.css', base + 'app.css'], T.fluidMini({ settings: pv.settings || {}, blocks }, (i) => `../${app}/api/?r=img&id=${encodeURIComponent(i)}`), '.opage');
  }
  if (app === 'savspreadsheets') {
    const pv = await docPreview(app, id);
    if (!pv) return null;
    const T = await import('../../savspreadsheets/assets/thumbs.js');
    const o = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
    return KIT.shadowBox(['../savspreadsheets/assets/app.css'], T.miniSheet({ ...pv, cells: o(pv.cells), cols: o(pv.cols), rows: o(pv.rows) }), '.osheet');
  }
  if (app === 'savpresentations') {
    const home = await appHome(app, 'home.list'), d = [...(home?.decks || []), ...(home?.shared || [])].find((y) => y.uid === id);
    if (!d?.first || !d.format) return null;
    const [R, T, Lc] = await Promise.all([import('../../savpresentations/assets/render.js'), import('../../savpresentations/assets/themes.js'), import('../../savpresentations/assets/local.js')]);
    if (!KIT.sheets.has('sp-fonts')) { KIT.sheets.add('sp-fonts'); document.head.append(h('style', { html: T.fontFaces().replaceAll('url("fonts/', 'url("../savpresentations/fonts/') })); }
    // its pictures are public by id in SavPresentations
    const fix = (v) => (typeof v === 'string' && /^m:[A-Za-z0-9]{8,64}$/.test(v) ? (Lc.urls.set('sd-' + v.slice(2), '../savpresentations/api/?r=media&id=' + v.slice(2)), 'l:sd-' + v.slice(2))
      : Array.isArray(v) ? v.map(fix) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, y]) => [k, fix(y)])) : v);
    const slide = fix(d.first);
    if (!slide.els || Array.isArray(slide.els)) slide.els = {};
    const ctx = T.context({ format: d.format, theme: { colors: {}, fonts: {}, ...(d.theme || {}) }, opts: {} });
    return KIT.shadowBox(['../savpresentations/assets/app.css'], R.fluidThumb(slide, ctx, { index: 0, count: d.slides || 1 }), '.oslides');
  }
  if (app === 'savwhiteboard') {
    const home = await appHome(app, 'wb.init'), b = (home?.boards || []).find((y) => y.id === id);
    if (!b?.thumb) return null;
    const src = /^(data:image\/|blob:)/.test(b.thumb) ? b.thumb : '../savwhiteboard/' + String(b.thumb).replace(/^\.?\//, '');
    return h('div.oview.oboard', { style: `background:${/^#[0-9a-f]{3,8}$/i.test(b.bg || '') ? b.bg : '#fff'}` }, h('img', { src, alt: '', loading: 'lazy' }));
  }
  if (app === 'savdiagrams') {
    const home = await appHome(app, 'dg.init'), b = (home?.diagrams || []).find((y) => y.id === id);
    if (!b?.thumb || !/^data:image\//.test(b.thumb)) return null;
    return h('div.oview.oboard', { style: `background:${/^#[0-9a-f]{3,8}$/i.test(b.bg || '') ? b.bg : '#fff'}` }, h('img', { src: b.thumb, alt: '', loading: 'lazy' }));
  }
  if (app === 'savscores') {
    const home = await appHome(app, 'sc.init'), b = (home?.scores || []).find((y) => y.id === id);
    if (!b?.thumb || !/^data:image\//.test(b.thumb)) return null;
    return h('div.oview.oboard', { style: 'background:#fff' }, h('img', { src: b.thumb, alt: '', loading: 'lazy', style: 'object-position:top' }));
  }
  return null;
}
/** The small picture of an item of an app, when it comes into view. */
export const APP_PREVIEW = ['savdocuments', 'savbooks', 'savspreadsheets', 'savpresentations', 'savwhiteboard', 'savdiagrams', 'savscores'];
export function lazyApp(holder, x) {
  holder.__fill = async () => { try { const v = await appView(x); if (v) { holder.replaceChildren(v); holder.classList.add('filled'); } } catch (e) { console.warn('SavDrive: no picture from', x.office.app, e); } };
  if (io) io.observe(holder); else holder.__fill();
  return holder;
}

/** Fills `holder` when it comes into view (cards far down are read only if someone scrolls to them). */
const io = 'IntersectionObserver' in window ? new IntersectionObserver((list) => {
  for (const it of list) if (it.isIntersecting) { io.unobserve(it.target); it.target.__fill?.(); }
}, { rootMargin: '200px' }) : null;
export function lazyFill(holder, x) {
  holder.__fill = async () => { try { const v = await KIT.contentView(x, false, SOURCE); if (v) holder.replaceChildren(v); holder.classList.add('filled'); } catch { /* the icon stays */ } };
  if (io) io.observe(holder); else holder.__fill();
  return holder;
}
