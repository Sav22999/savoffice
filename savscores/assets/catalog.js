/**
 * The Catalogue of SavScores: scores everybody can find, play, download and copy, under CC0 (terms.html).
 *
 * Its pages have real addresses, so they can be found by search engines and shared (index.php writes their words for them):
 *   ?catalog                 the scores: search, instrument, genre, level, sort (&q= &ins= &genre= &level= &sort= &composer=)
 *   ?catalog=collections     the public collections · ?catalog=composers  the composers
 *   ?c=<id>                  a published score: its pages, Play, download, copy, like, add to a collection, report
 *   ?collection=<id>         a collection
 * In the app: #/published (what the account published, its collections, what it likes: publishedView, from the home) and
 * the window «Publish to the Catalogue» of the editor (publishDialog). API: pub.* and col.* (api/index.php, lib/catalog.php).
 */
import { btn, confirm, copyText, dialog, drop, empty, errText, fail, h, icon, iconBtn, put, select, toast } from './ui.js';
import { getLang, t, when } from './i18n.js';
import { S, api } from './store.js';
import { brand, commands, credit, door, nav, prefs, setPrefs, userMenu } from './account.js';
import { INSTRUMENTS, insName, keyName } from './model.js';
import { reportDialog } from '../../assets/savoffice/report.js';

const it = () => getLang() === 'it';
export const GENRES = ['classical', 'folk', 'sacred', 'children', 'christmas', 'jazz', 'pop', 'study', 'other'];
// the reasons of the Report window that can be about a score: copyright first, the usual one
const REASONS = ['copyright', 'illegal', 'abuse', 'spam', 'privacy', 'other'];
const SPEEDS = [50, 75, 100, 125, 150];
/** The account can act in the Catalogue (signed in, its address confirmed). */
const member = () => !!S.user?.verified;

/** A link of the Catalogue: a real address (a new tab, a search engine), opened in place by a plain click. */
const link = (sel, url, ...kids) => h(sel, { href: url, onclick: (e) => { if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); nav(url); } }, ...kids);
/** The address of the list with these filters. */
const listUrl = ({ view, ...o } = {}) => '?catalog' + (view ? '=' + view : '') + Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== '' && v !== 0).map(([k, v]) => `&${k}=${encodeURIComponent(v)}`).join('');
/** To a page of the app (#/…), out of the Catalogue. */
const toApp = (hash) => nav('./' + hash);
/** To sign in or create an account, and back here afterwards (account.js, signedIn). */
const toAuth = (m) => { sessionStorage.setItem('savscores-back', location.search); toApp('#/' + m); };
/** For somebody without an account: what a free SavOffice account gives, and the way to it. */
const invite = (cls = '') => h('sav-card.inv' + cls, { appearance: 'outlined' }, h('div.invb', icon('cloud-check'), h('div', h('b', t('inv_t')), h('p.muted.small', t('inv_d')))),
  h('div.inva', btn(t('inv_up'), { size: 'sm', variant: 'primary', appearance: 'solid', onclick: () => toAuth('signup') }), btn(t('sign_in'), { size: 'sm', appearance: 'outline', onclick: () => toAuth('signin') })));
/**
 * «Open in SavScores»: with an account, a copy into the scores of the account (copy: on the server, it returns the id of
 * the new score); without one, the score opened at once in the editor, as a score of this visit (nothing is saved).
 */
async function openIn(d, copy) {
  if (!member()) { const { create } = await import('./home.js'); history.replaceState(null, '', './'); return create({ title: d.title, settings: d.settings, items: d.items }); }
  const id = await copy();
  toast(t('pub_copied'), 'success');
  toApp('#/s/' + id);
}
function needAccount(text) {
  dialog({ title: t('need_account'), width: '28rem', body: h('p', text), actions: [{ label: t('cancel') }, { label: t('sign_up'), run: () => toAuth('signup') }, { label: t('sign_in'), primary: true, run: () => toAuth('signin') }] });
}

const nOf = (n, one, many) => t(n === 1 ? one : many, { n: (n || 0).toLocaleString(it() ? 'it-IT' : 'en-GB') });
const levelBadge = (l) => (l ? h('sav-badge.lvlb', { size: 'sm', variant: l === 1 ? 'success' : l === 2 ? 'warning' : 'danger', pill: true }, t('lvl_' + l)) : null);
const insList = (ins) => ins.map((k) => insName(k, it())).join(', ');
/** What SavScores publishes itself (its library: kind «sys», lib/library.php), not a user of the Catalogue. */
const sysBadge = () => h('sav-badge.sysb', { size: 'sm', variant: 'primary', pill: true, title: t('kind_sys') }, icon('check'), 'SavScores');
/** A score of an external source (OpenScore, lib/external.php): not in SavScores, imported when it is opened. */
const extBadge = () => h('sav-badge.extb', { size: 'sm', appearance: 'soft', variant: 'warning', pill: true, title: t('ext_head') }, icon('external-link'), t('ext_b'));

// ------------------------------------------------------------------ the small pictures

/** The picture of a published score: its own, or (never opened in the editor) the top of its first page, drawn here when seen. */
function thumb(p) {
  const box = h('div.thumbw');
  if (p.thumb) { box.append(h('img', { src: p.thumb, alt: '', loading: 'lazy' })); return box; }
  box.append(icon('file-music'));
  const io = new IntersectionObserver(async (es) => {
    if (!es.some((e) => e.isIntersecting)) return;
    io.disconnect();
    try {
      const r = await api('pub.get', undefined, { id: p.id, peek: 1 }); // the first measures: enough for the picture
      const { scorePreview } = await import('./home.js');
      const svg = scorePreview({ title: r.score.title, settings: r.score.settings, items: r.score.list }, .62, 1.25);
      if (svg) put(box, h('div.paper', { html: svg }));
    } catch { /* the icon stays */ }
  });
  io.observe(box);
  return box;
}

/** A published score in a grid. o.menu: a menu of its own (the owner); o.away: drawn faded (suspended). */
function scoreCard(p, o = {}) {
  const url = '?c=' + p.id, meta = [p.composer, p.era].filter(Boolean).join(' · ');
  const away = p.status && p.status !== 'active';
  return h('sav-card.card.pcard' + (away ? '.away' : ''), { interactive: true, onclick: (e) => { if (e.composedPath().some((x) => x.localName === 'sav-dropdown' || x.localName === 'a')) return; nav(url); } },
    h('div.cthumb', thumb(p), h('div.pbadges', p.kind === 'sys' ? sysBadge() : null, levelBadge(p.level), away ? h('sav-badge', { size: 'sm', variant: 'danger', pill: true }, t('pub_suspended_b')) : null)),
    h('div.cinfo', h('div', link('a.ptitle', url, p.title), h('small', meta || t('by_x', { x: p.by })),
      h('small.pstats', meta ? t('by_x', { x: p.by }) : null, p.likes ? h('span.plikes', icon('heart'), String(p.likes)) : null)), o.menu || null));
}

/** A score of an external source in a grid: no picture (it is drawn only when opened), where it comes from. */
function extCard(x) {
  const url = '?x=' + x.id;
  return h('sav-card.card.pcard.ecard', { interactive: true, onclick: (e) => { if (e.composedPath().some((y) => y.localName === 'a')) return; nav(url); } },
    h('div.cthumb', h('div.thumbw.ethumb', icon(x.kind === 'quartet' ? 'users' : 'mic-vocal'), h('small', x.source.name)), h('div.pbadges', extBadge())),
    h('div.cinfo', h('div', link('a.ptitle', url, x.title), h('small', [x.composer, x.set].filter(Boolean).join(' · ')),
      h('small.pstats', t('ext_from', { x: x.source.name })))));
}

/** A collection in a grid: the pictures of its first scores, its name, how many, by whom. */
function colCard(c, o = {}) {
  const url = '?collection=' + c.id;
  const pics = c.thumbs?.length ? h('div.cmosaic.n' + Math.min(4, c.thumbs.length), c.thumbs.slice(0, 4).map((src) => h('img', { src, alt: '', loading: 'lazy' }))) : h('div.thumbw', icon('library-big'));
  return h('sav-card.card.ccard', { interactive: true, onclick: (e) => { if (e.composedPath().some((x) => x.localName === 'sav-dropdown' || x.localName === 'a')) return; nav(url); } },
    h('div.cthumb', pics, o.own ? h('div.pbadges', h('sav-badge', { size: 'sm', appearance: 'soft', variant: c.public ? 'primary' : 'neutral', pill: true }, t(c.public ? 'col_public' : 'col_private')),
      c.status === 'suspended' ? h('sav-badge', { size: 'sm', variant: 'danger', pill: true }, t('col_suspended_b')) : null) : null),
    h('div.cinfo', h('div', link('a.ptitle', url, c.title), h('small', [nOf(c.count, 'col_1', 'col_n'), o.own ? null : t('by_x', { x: c.by })].filter(Boolean).join(' · '))), o.menu || null));
}

// ------------------------------------------------------------------ the screen

/** The shape of the page in soft grey while it loads (assets/skel.js, the same the page draws before the app): a score or
 *  a list; note: a line under it (what it waits for). */
function skeleton(kind, note) {
  const box = h('div', { html: window.savSkel?.(kind, true) || '' });
  if (note) (box.querySelector('.sk-info') || box.firstElementChild || box).append(h('p.muted.small.sk-wait', note));
  return box.firstElementChild ? [...box.children] : h('div.sload', h('sav-spinner'));
}

/** The page of the Catalogue the address asks for, with the bar and the menu around it. Returns what to do when it is left. */
export async function catalogScreen(root) {
  const q = new URLSearchParams(location.search), view = q.get('catalog') || '';
  if (q.get('s')) return sharedScreen(root, q.get('s'));
  const where = q.get('c') ? 'score' : q.get('x') ? 'ext' : q.get('collection') ? 'col' : view === 'collections' ? 'cols' : view === 'composers' ? 'composers' : 'list';
  const main = h('main.hmain.cmain', skeleton(where === 'score' || where === 'ext' ? 'score' : 'list'));
  const search = h('sav-input', { type: 'search', placeholder: t('cat_search'), clearable: true, pill: true, 'aria-label': t('cat_search'), value: where === 'list' ? q.get('q') || '' : '' }, icon('search', { slot: 'prefix' }));
  search.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); nav(listUrl({ q: search.value.trim() })); } });
  search.addEventListener('sav-clear', () => { if (q.get('q')) nav(listUrl()); });
  const menu = h('sav-menu', { label: t('catalog'), selectable: true },
    [['list', 'globe', t('cat_all'), listUrl()], ['cols', 'library-big', t('cat_cols'), listUrl({ view: 'collections' })], ['composers', 'feather', t('cat_composers'), listUrl({ view: 'composers' })]]
      .map(([v, ic, label]) => h('sav-menu-item', { value: v, current: (where === v || (v === 'list' && (where === 'score' || where === 'ext')) || (v === 'cols' && where === 'col')) || null }, icon(ic, { slot: 'prefix' }), label)));
  menu.addEventListener('sav-select', (e) => {
    const v = e.detail.value;
    nav(v === 'cols' ? listUrl({ view: 'collections' }) : v === 'composers' ? listUrl({ view: 'composers' }) : listUrl());
  });
  // the way back to the scores of the account: another place, as the door to the Catalogue in the home
  const side = h('nav.hside', { 'aria-label': t('catalog') }, menu,
    member() ? door('layout-grid', t('my_scores'), t('mine_door_t'), './#/') : h('sav-card.catcta', { appearance: 'outlined' }, h('b', t('cat_cta')), h('p.muted.small', t('cat_cta_t')), btn(t('sign_up'), { size: 'sm', variant: 'primary', appearance: 'solid', onclick: () => toAuth('signup') })));
  put(root, h('div.home.catalog', h('header.htop', brand(member() ? './#/' : './'), h('div.hsearch', search), h('div.spacer'), userMenu()), h('div.hbody', side, main), credit()));
  document.title = t('catalog') + ' · SavScores';
  commands([t('catalog'), [['globe', t('cat_all'), () => nav(listUrl())], ['library-big', t('cat_cols'), () => nav(listUrl({ view: 'collections' }))], ['feather', t('cat_composers'), () => nav(listUrl({ view: 'composers' }))],
    member() ? ['send', t('pubs_title'), () => toApp('#/published')] : null]]);
  let leave = null;
  try {
    if (where === 'score') leave = await scorePage(main, q.get('c'));
    else if (where === 'ext') leave = await extPage(main, q.get('x'));
    else if (where === 'col') await colPage(main, q.get('collection'));
    else if (where === 'cols') await colsView(main);
    else if (where === 'composers') await composersView(main);
    else await listView(main, q);
  } catch (e) {
    if (!e.code) console.error(e);
    const gone = e.code === 'pub_not_found' || e.code === 'col_not_found';
    put(main, empty(gone ? 'search-x' : 'cloud-off', gone ? t(e.code === 'col_not_found' ? 'col_gone' : 'pub_gone') : errText(e), gone ? t('pub_gone_t') : '', btn(t('back_catalog'), { href: listUrl(), onclick: (ev) => { ev.preventDefault(); nav(listUrl()); } })));
  }
  return () => leave?.();
}

// ------------------------------------------------------------------ the list

async function listView(main, q) {
  const f = { q: q.get('q') || '', ins: q.get('ins') || '', genre: q.get('genre') || '', level: +q.get('level') || 0, sort: q.get('sort') || '', composer: q.get('composer') || '' };
  const go2 = (o) => nav(listUrl({ ...f, ...o }));
  const plain = !f.q && !f.ins && !f.genre && !f.level && !f.composer;
  const insOpts = [['', t('f_any_ins')], ...INSTRUMENTS.map((x) => [x[0], x[it() ? 2 : 1]]).sort((a, b) => a[1].localeCompare(b[1], getLang()))];
  const filters = h('div.cfilters',
    select('', insOpts, f.ins, (v) => go2({ ins: v }), { 'aria-label': t('f_ins') }),
    select('', [['', t('f_any_genre')], ...GENRES.map((g) => [g, t('g_' + g)])], f.genre, (v) => go2({ genre: v }), { 'aria-label': t('f_genre') }),
    select('', [['', t('f_any_level')], ...[1, 2, 3].map((l) => [String(l), t('lvl_' + l)])], f.level ? String(f.level) : '', (v) => go2({ level: +v || 0 }), { 'aria-label': t('f_level') }),
    h('span.spacer'),
    drop(h('sav-button', { caret: true, appearance: 'ghost', variant: 'neutral', size: 'sm' }, t('sort_' + (f.sort || 'recent'))), ['recent', 'popular', 'title'].map((k) => ['', t('sort_' + k), () => go2({ sort: k === 'recent' ? '' : k }), { check: (f.sort || 'recent') === k }]), { placement: 'bottom-end' }),
    plain ? null : btn(t('f_clear'), { size: 'sm', appearance: 'ghost', icon: 'x', onclick: () => nav(listUrl(f.composer ? { composer: f.composer } : {})) }));
  const title = f.composer ? t('composer_of', { x: f.composer }) : f.q ? t('results_for', { q: f.q }) : t('catalog');
  document.title = title + ' · SavScores';
  const grid = h('div.grid'), more = h('div.cmore');
  let page = 0;
  const load = async () => {
    const r = await api('pub.list', undefined, { q: f.q, ins: f.ins, genre: f.genre, level: f.level || '', sort: f.sort, composer: f.composer, page });
    grid.append(...r.scores.map((p) => scoreCard(p)));
    put(more, r.more ? btn(t('cat_more'), { onclick: async () => { page++; await load(); } }) : null);
    return r.scores.length;
  };
  // the external sources (OpenScore), searched at the same time: after the scores of SavScores, in a section of their own
  const extQ = plain ? {} : { q: f.q, composer: f.composer, ins: f.ins, genre: f.genre, level: f.level || '' };
  const extP = api('ext.search', undefined, extQ).catch(() => null);
  const first = await load(), ext = await extP;
  // the first page of the Catalogue: some collections and the composers before the latest scores
  let extra = null;
  if (plain && first) {
    const [cols, comps] = await Promise.all([api('pub.cols').catch(() => ({ cols: [] })), api('pub.composers').catch(() => ({ composers: [] }))]);
    const top = comps.composers.slice().sort((a, b) => b.n - a.n).slice(0, 14);
    extra = [cols.cols.length ? [h('div.chead', h('h2', t('cat_cols')), link('a.small', listUrl({ view: 'collections' }), t('see_all'))), h('div.grid.cols4', cols.cols.slice(0, 4).map((c) => colCard(c)))] : null,
      top.length ? [h('div.chead', h('h2', t('cat_composers')), link('a.small', listUrl({ view: 'composers' }), t('see_all'))), h('div.cchips', top.map((c) => composerChip(c)))] : null,
      h('h2', t(f.sort === 'popular' ? 'sort_popular' : f.sort === 'title' ? 'sort_title' : 'cat_latest'))];
  }
  let outside = null;
  if (ext?.scores.length) {
    const eGrid = h('div.grid.egrid', ext.scores.map(extCard)), eMore = h('div.cmore');
    let ePage = 0;
    const moreExt = (more) => put(eMore, more ? btn(t('cat_more'), { onclick: async () => { ePage++; const r = await api('ext.search', undefined, { ...extQ, page: ePage }); eGrid.append(...r.scores.map(extCard)); moreExt(r.more); } }) : null);
    moreExt(ext.more);
    outside = h('section.cext', h('div.chead', h('h2', icon('external-link'), ' ', t('ext_head')), plain ? null : h('small.muted', nOf(ext.total, 'ext_n1', 'ext_n'))),
      h('p.muted.small.extnote', plain ? t('ext_featured_t', { n: ext.total.toLocaleString(it() ? 'it-IT' : 'en-GB') }) : t('ext_note')), eGrid, eMore);
  }
  put(main, member() ? null : invite('.invtop'), h('div.hhead', f.composer ? link('a.cback', listUrl({ view: 'composers' }), icon('arrow-left'), t('cat_composers')) : null, h('h1', title)),
    plain ? h('p.muted.tnote', t('cat_intro')) : null, filters, extra,
    first ? [grid, more] : plain ? empty('globe', t('cat_none'), t('cat_none_t')) : outside ? h('p.muted.small', t('ext_none_here')) : empty('search', t('cat_nothing'), t('cat_nothing_t')),
    outside);
}

const composerChip = (c) => link('a.cchip', listUrl({ composer: c.name }), h('span', c.name), h('small', String(c.n)));

async function colsView(main) {
  document.title = t('cat_cols') + ' · SavScores';
  const r = await api('pub.cols');
  put(main, h('div.hhead', h('h1', t('cat_cols'))), h('p.muted.tnote', t('cols_t')),
    r.cols.length ? h('div.grid', r.cols.map((c) => colCard(c))) : empty('library-big', t('cols_none'), t('cols_none_t')));
}

async function composersView(main) {
  document.title = t('cat_composers') + ' · SavScores';
  const [r, ext] = await Promise.all([api('pub.composers'), api('ext.composers').catch(() => ({ composers: [] }))]);
  const groups = new Map();
  for (const c of r.composers.slice().sort((a, b) => a.name.localeCompare(b.name, getLang()))) {
    const k = c.name.normalize('NFD')[0].toUpperCase().replace(/[^A-Z]/, '#');
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(c);
  }
  put(main, h('div.hhead', h('h1', t('cat_composers'))),
    r.composers.length ? [...groups].map(([k, list]) => h('section.cgroup', h('h2', k), h('div.cchips', list.map(composerChip)))) : empty('feather', t('composers_none'), t('cat_none_t')),
    ext.composers.length ? h('section.cgroup.cext', h('h2', icon('external-link'), ' ', t('ext_composers')), h('p.muted.small.extnote', t('ext_note')),
      h('div.cchips', ext.composers.map(composerChip))) : null);
}

// ------------------------------------------------------------------ a score

/**
 * The pages of a score as they are printed, and the ways of playing it of the editor: a note chosen on the pages (a click;
 * Shift+click: the measures from it to another), Play (Space) plays from it or goes on from a pause, its menu plays from
 * the beginning (Shift+Space), from the choice, its line, its section, the measures chosen, in a loop; Stop goes back to
 * the beginning. The note being played is marked on the pages. o.played: called the first time it plays. stop(): when
 * the page is left.
 */
async function viewer(d, o = {}) {
  const [{ layout }, { pageSVG }, { createPlayer }] = await Promise.all([import('./engrave.js'), import('./render.js'), import('./play.js')]);

  // the pages, as they are printed; the note being played is marked on them
  const pagesBox = h('div.ppages');
  let L = null, boxes = [], mark = null;
  const draw = () => {
    L = layout(d, { it: it() });
    boxes = L.pages.map((pg) => h('div.ppage', { html: pageSVG(pg) }));
    put(pagesBox, boxes);
    mark = null;
  };
  draw();
  document.fonts?.ready.then(() => { if (pagesBox.isConnected && !player?.playing) draw(); });
  const NS = 'http://www.w3.org/2000/svg';
  const markAt = (eid) => {
    mark?.remove(); mark = null;
    const a = eid && L.at.get(eid), svg = a && boxes[a.page]?.querySelector('svg');
    if (!svg) return;
    mark = document.createElementNS(NS, 'rect');
    for (const [k, v] of Object.entries({ class: 'pmark', x: a.x - .5, y: a.y0, width: 2.3, height: a.y1 - a.y0, rx: .4 })) mark.setAttribute(k, v);
    svg.append(mark);
    const box = boxes[a.page].getBoundingClientRect(), k = box.width / L.pages[a.page].w, y0 = box.top + a.y0 * k, y1 = box.top + a.y1 * k;
    if (y0 < 70 || y1 > innerHeight - 20) scrollBy({ top: y0 - 110, behavior: 'smooth' });
  };

  // ---- the choice: a note ({k: 'ev', id, mi}) or measures ({k: 'range', m0, m1}), shown on the pages
  const measures = d.items.filter((x) => x.t === 'm');
  let sel = null, selMarks = [];
  const showSel = () => {
    for (const x of selMarks) x.remove();
    selMarks = [];
    const add = (page, at) => { const svg = boxes[page]?.querySelector('svg'); if (!svg) return; const r = document.createElementNS(NS, 'rect'); for (const [k, v] of Object.entries({ class: 'psel', rx: .5, ...at })) r.setAttribute(k, v); svg.prepend(r); selMarks.push(r); };
    if (sel?.k === 'ev') { const a = L.at.get(sel.id); if (a) add(a.page, { x: a.x - 1, y: a.y0, width: 3.4, height: a.y1 - a.y0 }); }
    if (sel?.k === 'range') for (const b of L.boxes) if (b.mi >= sel.m0 && b.mi <= sel.m1) add(b.page, { x: b.x0, y: b.top - 1.5, width: b.x1 - b.x0, height: 7 });
  };
  const choose = (x) => { sel = x; showSel(); };
  /** The page and the point (in the units of the layout) under a pointer. */
  const pointOf = (e) => {
    const pg = e.target.closest?.('.ppage'), i = boxes.indexOf(pg);
    if (i < 0) return null;
    const r = pg.getBoundingClientRect(), k = r.width / L.pages[i].w;
    return { page: i, x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k };
  };
  const noteAt = (pt) => {
    let best = null, bd = 1e9;
    for (const x of L.hits) {
      if (x.page !== pt.page) continue;
      const dx = Math.max(x.x - pt.x, 0, pt.x - (x.x + x.w)), dy = Math.max(x.y - pt.y, 0, pt.y - (x.y + x.h)), dd = Math.hypot(dx, dy);
      if (dd < .6 && dd < bd) { bd = dd; best = x; }
    }
    if (!best) return null;
    const [mi, sk, v, ei] = best.r.split(':'), ev = measures[+mi]?.s?.[sk]?.[+v]?.[+ei];
    return ev ? { k: 'ev', id: ev.id, mi: +mi } : null;
  };
  const measureAt = (pt) => L.boxes.find((b) => b.page === pt.page && pt.x >= b.x0 && pt.x <= b.x1 && pt.y >= b.top - 3.5 && pt.y <= b.top + 7.5);
  pagesBox.addEventListener('click', (e) => {
    const pt = pointOf(e);
    if (!pt) return;
    const n = noteAt(pt), b = n ? null : measureAt(pt), mi = n ? n.mi : b?.mi;
    if (mi == null) return choose(null);
    const was = sel?.k === 'ev' ? sel.mi : sel?.k === 'range' ? sel.m0 : null;
    if (e.shiftKey && was != null) return choose({ k: 'range', m0: Math.min(was, mi), m1: Math.max(was, mi) });
    choose(n || { k: 'range', m0: mi, m1: mi });
  });
  pagesBox.addEventListener('dblclick', (e) => { const pt = pointOf(e), n = pt && noteAt(pt); if (n) { choose(n); play('here'); } });

  /** Its section: from a rehearsal mark, a start of repeat, a segno or coda, or after a double or final barline or an end of
   *  repeat, to the measure before the next one (as in the editor). */
  const sectionOf = (mi) => {
    const ms = measures, starts = (i) => i === 0 || !!(ms[i].rs || ms[i].mark || ms[i].nav === 'segno' || ms[i].nav === 'coda' || ms[i - 1].re || ms[i - 1].bl === 'double' || ms[i - 1].bl === 'final');
    let a = mi, b = mi;
    while (a > 0 && !starts(a)) a--;
    while (b < ms.length - 1 && !starts(b + 1)) b++;
    return [a, b];
  };
  /** What a way of playing plays: {from, to, startId} (null: it needs a choice that is not there). */
  const rangeOf = (mode) => {
    if (mode === 'start') return {};
    if (mode === 'here') return sel?.k === 'range' ? { from: sel.m0 } : sel ? { startId: sel.id } : {};
    const mi = sel?.k === 'range' ? sel.m0 : sel?.mi;
    if (mi == null) return null;
    if (mode === 'system') { const sy = L.systems.find((q) => q.list.includes(mi)); return sy ? { from: sy.list[0], to: sy.list[sy.list.length - 1] } : { from: mi, to: mi }; }
    if (mode === 'section') { const [a, b] = sectionOf(mi); return { from: a, to: b }; }
    return sel.k === 'range' ? { from: sel.m0, to: sel.m1 } : { from: mi, to: mi };
  };

  // ---- Play (pause and go on), its menu, Stop, the speed
  let player = null, counted = false, speed = 100, scale = 1, loopOn = false, range = null, resume = null;
  const playIc = h('sav-icon', { slot: 'prefix', name: 'play' }), playTx = h('span', t('play'));
  const playB = h('sav-button', { variant: 'primary', size: 'md', title: t('play') + ' (Space)' }, playIc, playTx);
  const stopB = h('sav-button', { variant: 'primary', size: 'md', square: true, icon: 'square', label: t('stop'), title: t('stop') });
  const digital = () => prefs().timbre === 'digital'; // the sound of the instruments, as in the settings
  const ways = () => [
    ['skip-back', t('play_start'), () => play('start')],
    ['play', t('play_here'), () => play('here'), { disabled: !sel }],
    ['rows-3', t('play_system'), () => play('system'), { disabled: !sel }],
    ['bookmark', t('play_section'), () => play('section'), { disabled: !sel }],
    ['square-dashed', t('play_sel'), () => play('selection'), { disabled: !sel }],
    '-', [loopOn ? 'check' : 'repeat', t('play_loop'), () => toggleLoop()],
    '-', [digital() ? 'audio-lines' : 'check', t('timbre_acoustic'), () => setTimbre('')], [digital() ? 'check' : 'audio-lines', t('timbre_digital'), () => setTimbre('digital')],
  ];
  const playM = drop(h('sav-button', { variant: 'primary', size: 'md', square: true, icon: 'chevron-down', label: t('play_more'), title: t('play_more') }), ways, { placement: 'bottom-end', label: t('play_more') });
  const group = h('sav-button-group.pgroup', playB, playM, stopB);
  const sync = () => {
    const on = !!player?.playing;
    playIc.name = on ? 'pause' : 'play'; playTx.textContent = t(on ? 'pause' : 'play');
    group.classList.toggle('looping', loopOn);
    playM.querySelector('sav-button')?.setAttribute('icon', loopOn ? 'repeat' : 'chevron-down');
  };
  const opts = (r, fromTime) => {
    const parts = d.settings.parts;
    return { ...r, fromTime, loop: loopOn, scale, digital: digital(), mutes: new Set(parts.filter((x) => x.mute).map((x) => x.id)), volumes: Object.fromEntries(parts.map((x) => [x.id, x.vol ?? .8])) };
  };
  let waitT = 0;
  /** Play: pause, or go on from the pause, or play from the choice (or the beginning). play(mode): a way of the menu. */
  const play = (mode) => {
    player ||= createPlayer();
    if (player.playing && !mode) { resume = { t: player.time * scale, sel, r: range }; player.stop(); return sync(); }
    // (the time kept is the one at 100%: the speed may change before Play)
    const back = !mode && resume && resume.sel === sel ? resume : null;
    const r = back ? back.r : rangeOf(mode || 'here');
    if (!r) return toast(t('play_pick_c'), 'neutral');
    resume = null; range = r; scale = speed / 100;
    player.onPos = (mk) => markAt(mk.id);
    // the sounds of the instruments are on their way (the first time they play): the button waits
    player.onWait = (on) => { clearTimeout(waitT); if (on) waitT = setTimeout(() => playB.setAttribute('loading', ''), 250); else playB.removeAttribute('loading'); };
    player.onEnd = () => { markAt(null); resume = null; sync(); };
    player.play(d, opts(r, back ? back.t / scale : null));
    sync();
    if (!counted) { counted = true; o.played?.(); }
  };
  const stop = () => { if (player?.playing) player.stop(); resume = null; markAt(null); sync(); };
  /** Recorded or digital instruments: while playing, the music goes on from where it is. */
  const setTimbre = (v) => {
    if ((prefs().timbre || '') === v) return;
    setPrefs({ timbre: v || null })?.catch?.(() => {});
    if (player?.playing && range) player.play(d, opts(range, player.time));
  };
  /** In a loop, on or off: while playing, the same stretch goes on from where it is. */
  const toggleLoop = () => {
    loopOn = !loopOn;
    if (player?.playing && range) player.play(d, opts(range, player.time));
    else resume = null;
    sync();
    toast(t(loopOn ? 'loop_on' : 'loop_off'), 'neutral');
  };
  playB.addEventListener('click', () => play());
  stopB.addEventListener('click', () => stop());
  const speedSel = select('', SPEEDS.map((v) => [String(v), v + '%']), '100', (v) => {
    const was = scale;
    speed = +v || 100;
    if (player?.playing) { const at = player.time * was; scale = speed / 100; player.play(d, opts(range, at / scale)); }
  }, { 'aria-label': t('tempo_scale'), class: 'pspeed' });

  const onKey = (e) => {
    if (e.target.closest?.('sav-input, sav-textarea, input, textarea, sav-dialog') || document.querySelector('sav-dialog[open]')) return;
    if (e.code === 'Space') { e.preventDefault(); play(e.shiftKey ? 'start' : undefined); }
    else if (e.key === 'Escape' && sel) choose(null);
  };
  addEventListener('keydown', onKey);
  return { pagesBox, playB: group, speedSel, play, stop: () => { removeEventListener('keydown', onKey); if (player?.playing) player.stop(); } };
}

async function scorePage(main, id) {
  const r = await api('pub.get', undefined, { id }), p = r.score;
  let cols = r.cols;
  const d = { title: p.title, settings: p.settings, items: p.list };
  document.title = p.title + (p.composer ? ' – ' + p.composer : '') + ' · ' + t('catalog');
  const V = await viewer(d, { played: () => { if (p.status !== 'suspended') api('pub.played', { id: p.id }).catch(() => {}); } }), { pagesBox, playB, speedSel, play } = V;

  // what can be done with it
  const doc = () => d;
  const exp = async (name) => { const f = await import('./files.js'); await f[name](doc()); };
  const dlB = drop(h('sav-button', { variant: 'neutral', appearance: 'outline', caret: true }, icon('download', { slot: 'prefix' }), t('download')),
    [['download', t('save_savsco'), () => exp('saveSavsco')], '-', ['file-text', t('save_pdf'), () => exp('savePdf')], ['file-music', t('save_musicxml'), () => exp('saveMusicXML')], ['audio-lines', t('save_midi'), () => exp('saveMidi')], ['image', t('save_png'), () => exp('savePng')], '-', ['printer', t('print'), () => exp('printScore')]], { label: t('download_as') });
  const copyB = btn(t('open_in'), { icon: 'file-pen-line', title: t(member() ? 'open_in_m' : 'open_in_g'), onclick: () => openIn(d, async () => {
    const x = await api('pub.copy', { id: p.id });
    S.scores?.unshift(x.score);
    return x.score.id;
  }).catch(fail) });
  const likeN = h('span.lcount', p.likes ? String(p.likes) : '');
  const likeB = h('sav-favourite-button', { icon: 'heart', appearance: 'outline', label: t('like'), pressed: !!p.liked, title: t('like') });
  likeB.addEventListener('change', async (e) => {
    if (!member()) { likeB.pressed = false; return needAccount(t('need_like')); }
    const on = !!e.detail?.pressed;
    try { const x = await api('pub.like', { id: p.id, on }); p.likes = x.likes; p.liked = on; likeN.textContent = x.likes ? String(x.likes) : ''; } catch (err) { likeB.pressed = !on; fail(err); }
  });
  const colItems = () => member() ? [...cols.map((c) => [c.has ? 'check' : 'list-plus', c.title, () => toggleCol(c)]), cols.length ? '-' : null, ['plus', t('new_col'), () => colDialog(null, { add: p.id }).then((c) => { if (c) { cols.unshift({ id: c.id, title: c.title, has: true }); toast(t('col_added', { x: c.title }), 'success'); } })]]
    : [['log-in', t('sign_in'), () => needAccount(t('need_like'))]];
  const toggleCol = async (c) => { await api(c.has ? 'col.remove' : 'col.add', { id: c.id, pub: p.id }); c.has = !c.has; toast(t(c.has ? 'col_added' : 'col_removed', { x: c.title }), 'success'); };
  const colB = drop(h('sav-button', { variant: 'neutral', appearance: 'outline', caret: true }, icon('library-big', { slot: 'prefix' }), t('add_col')), colItems, { label: t('add_col') });
  const shareB = iconBtn('share-2', t('share'), () => share(location.href, p.title));
  const reportB = p.mine ? null : iconBtn('flag', t('report'), () => report('score', p.id, p.title));
  const blockB = p.mine || p.kind === 'sys' ? null : blockBtn({ id: p.id }, p);

  // the owner: change it (its score, then «Update the publication»), or take it out
  const own = p.mine ? h('div.pown', p.score ? btn(t('pub_mine_edit'), { size: 'sm', icon: 'pencil', onclick: () => toApp('#/s/' + p.score) }) : null,
    btn(t('pub_unpublish'), { size: 'sm', icon: 'eye-off', variant: 'danger', appearance: 'outline', onclick: async () => { if (await unpublish(p)) nav(listUrl()); } })) : null;

  const row = (k, v) => (v ? h('div.irow', h('dt', t(k)), h('dd', v)) : null);
  const info = h('aside.pinfo',
    link('a.cback', listUrl(), icon('arrow-left'), t('back_catalog')),
    h('h1', p.title),
    p.composer ? h('p.pcomp', p.composer, p.era ? h('span.muted', ' (' + p.era + ')') : null) : null,
    p.kind === 'sys' ? h('div.psys', sysBadge(), h('span', h('b', t('kind_sys')), h('small.muted', t('kind_sys_t')))) : null,
    p.status === 'suspended' ? h('sav-alert', { variant: 'danger', open: true }, t('pub_suspended_t'), p.note ? h('div.small', p.note) : null) : null,
    h('div.pplay', playB, speedSel),
    h('p.muted.small.playhint', t('play_tap')),
    h('div.pacts', copyB, dlB, h('span.plike', likeB, likeN), colB, shareB, reportB, blockB),
    p.blocked ? h('p.muted.small', t('author_blocked', { x: p.by })) : null,
    h('p.muted.small.openhint', t(member() ? 'open_in_m' : 'open_in_g')),
    member() ? null : invite(),
    own,
    h('dl.pdl', row('info_ins', insList(p.ins)), row('info_key', keyName(p.key, it())), row('info_time', p.time), row('info_measures', String(p.measures)), row('info_genre', p.genre ? t('g_' + p.genre) : ''), row('info_level', p.level ? t('lvl_' + p.level) : '')),
    p.about ? h('section.pdesc', h('h2', t('pub_desc_h')), p.about.split(/\n\s*\n/).map((x) => h('p.pabout', x.trim()))) : null,
    p.origin ? h('p.small', icon('git-branch'), ' ', link('a', '?c=' + p.origin.id, t('based_on', { x: p.origin.title, y: p.origin.by }))) : null,
    h('div.plic', h('sav-badge', { appearance: 'soft', variant: 'primary', pill: true }, t(p.kind === 'own' ? 'kind_own' : 'kind_pd')), h('a', { href: 'https://creativecommons.org/publicdomain/zero/1.0/' + (it() ? 'deed.it' : ''), target: '_blank', rel: 'license noopener' }, 'CC0'),
      h('p.muted.small', t('cc0_t'))),
    h('p.muted.small', t('published_by', { x: p.by }), ' · ', when(p.published), ' · ', [nOf(p.plays, 'plays_1', 'plays_n'), nOf(p.copies, 'copies_1', 'copies_n')].join(' · ')));
  put(main, h('div.pscore', info, pagesBox));
  commands([p.title, [['play', t('play'), () => play()], ['file-pen-line', t('open_in'), () => copyB.click()], ['file-text', t('save_pdf'), () => exp('savePdf')], ['share-2', t('share'), () => share(location.href, p.title)]]]);
  return V.stop;
}

// ------------------------------------------------------------------ a score of an external source

/**
 * A score of an external source (OpenScore): its file read through the server (api ext.file) and imported here as a .mxl
 * opened in SavScores would be, then shown as the scores of the Catalogue, with what can be done with it (play, copy into
 * my scores, download) and a warning: it is not in SavScores, and the import may have lost or changed part of it.
 */
async function extPage(main, id) {
  const x = (await api('ext.get', undefined, { id })).score;
  document.title = x.title + (x.composer ? ' – ' + x.composer : '') + ' · ' + t('catalog');
  put(main, skeleton('score', t('ext_loading', { x: x.source.name })));
  const fileUrl = 'api/?r=ext.file&id=' + encodeURIComponent(x.id);
  const orig = h('p.small.elinks', h('a', { href: x.source.page, target: '_blank', rel: 'noopener' }, icon('external-link'), ' ', t('ext_orig')), ' · ',
    h('a', { href: x.source.file, target: '_blank', rel: 'noopener' }, t('ext_github')), ' · ', h('a', { href: fileUrl, download: x.id + '.mxl' }, t('ext_mxl')));
  let d;
  try {
    const { readScoreFile } = await import('./files.js');
    // the file is kept by the browser a long while (the source is read at a fixed commit): a copy that cannot be read is read again from the server once
    const read = async (cache) => { const res = await fetch(fileUrl, { cache }); if (!res.ok) throw new Error('ext_unreachable'); return readScoreFile(new File([await res.blob()], x.id + '.mxl')); };
    const got = await read('default').catch(() => read('reload'));
    d = { title: x.title, settings: got.settings, items: got.items };
  } catch (e) {
    console.warn(e);
    put(main, h('div.pext', link('a.cback', listUrl(), icon('arrow-left'), t('back_catalog')),
      empty('cloud-off', t('ext_fail'), t('ext_fail_t'), orig)));
    return null;
  }
  const V = await viewer(d), { pagesBox, playB, speedSel, play } = V;
  const exp = async (name) => { const f = await import('./files.js'); await f[name](d); };
  const dlB = drop(h('sav-button', { variant: 'neutral', appearance: 'outline', caret: true }, icon('download', { slot: 'prefix' }), t('download')),
    [['download', t('save_savsco'), () => exp('saveSavsco')], '-', ['file-text', t('save_pdf'), () => exp('savePdf')], ['file-music', t('save_musicxml'), () => exp('saveMusicXML')], ['audio-lines', t('save_midi'), () => exp('saveMidi')], ['image', t('save_png'), () => exp('savePng')],
      '-', ['file-down', t('ext_mxl'), () => { const a = h('a', { href: fileUrl, download: x.id + '.mxl' }); a.click(); }], '-', ['printer', t('print'), () => exp('printScore')]], { label: t('download_as') });
  // into my scores: a new score of the account (or of this visit, without one), as a file opened in SavScores
  const copyB = btn(t('open_in'), { icon: 'file-pen-line', title: t(member() ? 'open_in_m' : 'open_in_g'), onclick: () => openIn(d, async () => {
    const x = await api('sc.create', { title: d.title, settings: d.settings, items: d.items, lang: getLang() });
    S.scores?.unshift({ ...x.score, list: undefined, settings: undefined });
    return x.score.id;
  }).catch(fail) });
  const shareB = iconBtn('share-2', t('share'), () => share(location.href, x.title));
  // among the favourites of the account, with the scores of the Catalogue (#/published)
  const likeB = h('sav-favourite-button', { icon: 'heart', appearance: 'outline', label: t('like'), pressed: !!x.liked, title: t('like') });
  likeB.addEventListener('change', async (e) => {
    if (!member()) { likeB.pressed = false; return needAccount(t('need_like')); }
    const on = !!e.detail?.pressed;
    try { await api('ext.like', { id: x.id, on }); x.liked = on; toast(t(on ? 'liked_on' : 'liked_off'), 'success'); } catch (err) { likeB.pressed = !on; fail(err); }
  });
  const row = (k, v) => (v ? h('div.irow', h('dt', t(k)), h('dd', v)) : null);
  const measures = d.items.filter((m) => m.t === 'm').length;
  const info = h('aside.pinfo',
    link('a.cback', listUrl(), icon('arrow-left'), t('back_catalog')),
    h('div.pbadges.inline', extBadge()),
    h('h1', x.title),
    x.composer ? h('p.pcomp', link('a', listUrl({ composer: x.composer }), x.composer), x.era ? h('span.muted', ' (' + x.era + ')') : null) : null,
    h('sav-alert.extwarn', { variant: 'warning', open: true }, icon('info', { slot: 'icon' }), h('b', t('ext_warn_h')), h('div.small', t('ext_warn', { x: x.source.name }))),
    h('div.pplay', playB, speedSel),
    h('p.muted.small.playhint', t('play_tap')),
    h('div.pacts', copyB, dlB, h('span.plike', likeB), shareB),
    h('p.muted.small.openhint', t(member() ? 'open_in_m' : 'open_in_g')),
    member() ? null : invite(),
    h('dl.pdl', row('info_set', x.set), row('info_words', x.lyricist ? x.lyricist + (x.lang ? ' (' + x.lang + ')' : '') : ''), row('info_ins', insList(x.ins)),
      row('info_movements', x.movements ? String(x.movements) : ''), row('info_measures', String(measures)), row('info_source', x.source.name)),
    h('div.plic', h('sav-badge', { appearance: 'soft', variant: 'primary', pill: true }, t('kind_pd')), h('a', { href: 'https://creativecommons.org/publicdomain/zero/1.0/' + (it() ? 'deed.it' : ''), target: '_blank', rel: 'license noopener' }, 'CC0'),
      h('p.muted.small', t('ext_credit', { x: x.source.name }), ' ', h('a', { href: x.source.site, target: '_blank', rel: 'noopener' }, x.source.site.replace(/^https?:\/\//, '').replace(/\/$/, '')))),
    orig);
  put(main, h('div.pscore', info, pagesBox));
  commands([x.title, [['play', t('play'), () => play()], ['file-pen-line', t('open_in'), () => copyB.click()], ['file-text', t('save_pdf'), () => exp('savePdf')]]]);
  return V.stop;
}

// ------------------------------------------------------------------ a score shared with a link

/**
 * A score shared with a link (?s=<id>, share.js): not in the Catalogue, so without its menu. Whoever has the link looks
 * at it, plays it, downloads it, copies it into their scores (or opens it in the editor without an account) and can
 * report it; its owner also sees whether the link works, changes the score and the sharing.
 */
async function sharedScreen(root, id) {
  const main = h('main.hmain.cmain.smain', skeleton('score'));
  put(root, h('div.home.catalog.shared', h('header.htop', brand(member() ? './#/' : './'), h('div.spacer'), userMenu()), main, credit()));
  document.title = 'SavScores';
  let leave = null;
  try {
    leave = await sharedPage(main, id);
  } catch (e) {
    if (!e.code) console.error(e);
    const gone = e.code === 'shared_not_found';
    put(main, empty(gone ? 'search-x' : 'cloud-off', gone ? t('shared_gone') : errText(e), gone ? t('shared_gone_t') : '',
      btn(t(member() ? 'my_scores' : 'cat_all'), { href: member() ? './#/' : '?catalog' })));
  }
  return () => leave?.();
}

async function sharedPage(main, id) {
  const p = (await api('shared.get', undefined, { id })).score;
  const d = { title: p.title, settings: p.settings, items: p.list };
  document.title = p.title + (p.composer ? ' – ' + p.composer : '') + ' · SavScores';
  const V = await viewer(d), { pagesBox, playB, speedSel, play } = V;
  const exp = async (name) => { const f = await import('./files.js'); await f[name](d); };
  const dlB = drop(h('sav-button', { variant: 'neutral', appearance: 'outline', caret: true }, icon('download', { slot: 'prefix' }), t('download')),
    [['download', t('save_savsco'), () => exp('saveSavsco')], '-', ['file-text', t('save_pdf'), () => exp('savePdf')], ['file-music', t('save_musicxml'), () => exp('saveMusicXML')], ['audio-lines', t('save_midi'), () => exp('saveMidi')], ['image', t('save_png'), () => exp('savePng')], '-', ['printer', t('print'), () => exp('printScore')]], { label: t('download_as') });
  const copyB = p.mine ? null : btn(t('open_in'), { icon: 'file-pen-line', title: t(member() ? 'open_in_m' : 'open_in_g'), onclick: () => openIn(d, async () => {
    const x = await api('shared.copy', { id: p.id });
    S.scores?.unshift(x.score);
    return x.score.id;
  }).catch(fail) });
  const url = location.origin + location.pathname + '?s=' + p.id;
  const shareB = iconBtn('share-2', t('share'), () => share(url, p.title));
  const reportB = p.mine ? null : iconBtn('flag', t('report'), () => reportDialog({ what: p.title, signedIn: !!S.user, reasons: REASONS, send: (b) => api('report.add', { kind: 'sharedscore', id: p.id, ...b }).catch((e) => { throw new Error(errText(e)); }) }));
  // its owner: the score in the editor, and who can open it
  const sharing = async () => { const { shareDialog } = await import('./share.js'); shareDialog({ id: p.id, title: p.title, onChange: (on) => { p.shared = on; state(); } }); };
  const stateBox = h('div');
  const state = () => put(stateBox, p.suspended ? h('sav-alert', { variant: 'danger', open: true }, t('sh_suspended'))
    : p.mine && !p.shared ? h('sav-alert', { variant: 'warning', open: true }, icon('lock', { slot: 'icon' }), t('shared_off')) : null);
  state();
  const own = !p.mine && p.role === 'editor' ? h('div.pown', btn(t('pub_mine_edit'), { size: 'sm', icon: 'pencil', onclick: () => toApp('#/s/' + p.id) }))
    : !p.mine && p.role === 'commenter' ? h('div.pown', btn(t('cm_send'), { size: 'sm', icon: 'message-square', onclick: () => toApp('#/s/' + p.id) })) : p.mine ? h('div.pown', btn(t('pub_mine_edit'), { size: 'sm', icon: 'pencil', onclick: () => toApp('#/s/' + p.id) }), btn(t('sh_manage'), { size: 'sm', icon: 'user-plus', onclick: sharing })) : null;
  const m0 = d.items.find((x) => x.t === 'm') || {};
  const row = (k, v) => (v ? h('div.irow', h('dt', t(k)), h('dd', v)) : null);
  const info = h('aside.pinfo',
    h('div.sby', icon('link'), h('span', t('shared_by', { x: p.by }))),
    h('h1', p.title),
    p.composer ? h('p.pcomp', p.composer) : null,
    stateBox,
    h('div.pplay', playB, speedSel),
    h('p.muted.small.playhint', t('play_tap')),
    h('div.pacts', copyB, dlB, shareB, reportB),
    copyB ? h('p.muted.small.openhint', t(member() ? 'open_in_m' : 'open_in_g')) : null,
    member() || p.mine ? null : invite(),
    own,
    h('dl.pdl', row('info_ins', insList([...new Set(p.parts)])), row('info_key', m0.key != null ? keyName(m0.key, it()) : ''), row('info_time', Array.isArray(m0.ts) ? m0.ts.join('/') : ''),
      row('info_measures', String(p.measures)), row('info_words', p.settings.lyricist || '')),
    p.settings.desc ? h('section.pdesc', p.settings.desc.split(/\n\s*\n/).map((x) => h('p.pabout', x.trim()))) : null,
    h('p.muted.small', t('shared_note')));
  put(main, h('div.pscore', info, pagesBox));
  commands([p.title, [['play', t('play'), () => play()], copyB ? ['file-pen-line', t('open_in'), () => copyB.click()] : null, ['file-text', t('save_pdf'), () => exp('savePdf')], ['share-2', t('share'), () => share(url, p.title)]].filter(Boolean)]);
  return V.stop;
}

/** Share an address: the sheet of the device where there is one, otherwise the link is copied. */
async function share(url, title) {
  if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ title, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  copyText(url, t('link_copied'));
}

/** Out of the Catalogue, after saying what that means. True when it was taken out. */
async function unpublish(p) {
  if (!(await confirm(t('pub_unpublish'), t('pub_unpublish_t'), t('pub_unpublish')))) return false;
  await api('pub.unpublish', { id: p.id });
  toast(t('pub_unpublished'), 'success');
  return true;
}

/**
 * Report a published score ({kind: 'score', id}) or a public collection ({kind: 'collection', id}): the Report window of
 * every app of SavOffice (../../assets/savoffice/report.js), reviewed by the masters in SavOffice Admin.
 */
function report(kind, id, what) {
  reportDialog({ what, signedIn: !!S.user, reasons: REASONS, send: (b) => api('report.add', { kind, id, ...b }).catch((e) => { throw new Error(errText(e)); }) });
}

/**
 * «Block the author» of a score ({id}) or of a collection ({col}); x: it, with its author (by) and whether it is blocked
 * already. The Catalogue then leaves out what they publish, for this account only; the list is in the settings.
 */
function blockBtn(of, x) {
  if (x.blocked) return iconBtn('undo-2', t('unblock_x', { x: x.by }), () => blockedDialog(() => nav(location.search)));
  return iconBtn('ban', t('block_author'), async () => {
    if (!member()) return needAccount(t('need_block'));
    if (!(await confirm(t('block_x', { x: x.by }), t('block_author_t'), t('block')))) return;
    try { await api('pub.block', of); } catch (e) { return fail(e); }
    toast(t('author_blocked', { x: x.by }), 'success');
    nav(listUrl());
  });
}

/** The authors blocked by the account, to see them again (also from the settings). onchange: after one was taken out. */
export async function blockedDialog(onchange) {
  let { authors } = await api('pub.blocked');
  const box = h('div');
  const draw = () => put(box, authors.length ? h('sav-list', { appearance: 'plain' }, authors.map((a) => h('sav-list-item', a.name, btn(t('unblock'), { size: 'sm', appearance: 'outline', slot: 'suffix', onclick: async () => {
    try { await api('pub.block', { off: a.id }); } catch (e) { return fail(e); }
    authors = authors.filter((y) => y !== a);
    draw();
    toast(t('author_unblocked', { x: a.name }), 'success');
    onchange?.();
  } })))) : h('p.muted', t('blocked_none')));
  draw();
  dialog({ title: t('blocked_authors'), width: '28rem', body: h('div', h('p.muted.small', t('blocked_authors_t')), box), actions: [{ label: t('close'), primary: true }] });
}

// ------------------------------------------------------------------ collections

/** A new collection (o.add: a published score to put in it) or the words of one (c). Resolves the collection, or null. */
export function colDialog(c, o = {}) {
  return new Promise((res) => {
    let out = null;
    const name = h('sav-input', { label: t('col_title_l'), value: c?.title || '', maxlength: 120, autofocus: true });
    const about = h('sav-textarea', { label: t('col_about_l'), value: c?.about || '', rows: 3, maxlength: 1000 });
    const by = h('sav-input', { label: t('pub_byname'), value: c?.by || prefs().pubName || S.user?.name || '', maxlength: 80, help: t('pub_byname_t') });
    const pub = h('sav-switch', { checked: c ? !!c.public : true }, t('col_public_l'));
    dialog({ title: c ? t('col_edit') : t('new_col'), width: '30rem', body: h('div.form', name, about, pub, by),
      actions: [{ label: t('cancel') }, { label: c ? t('save') : t('create'), primary: true, run: async () => {
        const x = await api('col.save', { id: c?.id, title: name.value.trim(), about: about.value.trim(), byname: by.value.trim(), public: pub.checked, add: o.add });
        out = x.col;
      } }], onclose: () => res(out) });
  });
}

async function colPage(main, id) {
  const r = await api('pub.col', undefined, { id }), c = r.col, own = c.mine;
  document.title = c.title + ' · ' + t('catalog');
  let list = r.scores;
  const box = h('div');
  const drawList = () => {
    if (!list.length) return put(box, empty('library-big', t('col_empty'), t('col_empty_t')));
    if (!own) return put(box, h('div.grid', list.map((p) => scoreCard(p))));
    // the owner: in order, dragged by the handle (sav-sortable), each with «Take out»
    const sort = h('sav-sortable.csort', { grip: '', handle: 'grip', 'aria-label': t('col_reorder') }, list.map((p) => h('div.crow', { 'data-id': p.id, 'aria-label': p.title },
      h('div.crthumb', thumb(p)), h('div.crt', link('a.ptitle', '?c=' + p.id, p.title), h('small.muted', [p.composer, t('by_x', { x: p.by })].filter(Boolean).join(' · '))),
      iconBtn('x', t('col_remove'), async () => { await api('col.remove', { id: c.id, pub: p.id }); list = list.filter((x) => x !== p); drawList(); }))));
    sort.addEventListener('sav-sort', (e) => { const order = e.detail.order; list = order.map((pid) => list.find((x) => x.id === pid)).filter(Boolean); api('col.order', { id: c.id, pubs: order }).catch(fail); });
    put(box, h('p.muted.small', t('col_reorder')), sort);
  };
  drawList();
  const head = h('div.colhead',
    link('a.cback', listUrl({ view: 'collections' }), icon('arrow-left'), t('cat_cols')),
    h('div.hhead', h('h1', c.title), own ? h('sav-badge', { appearance: 'soft', variant: c.public ? 'primary' : 'neutral', pill: true }, t(c.public ? 'col_public' : 'col_private')) : null, h('span.spacer'),
      c.public ? iconBtn('share-2', t('share'), () => share(location.href, c.title)) : null,
      own ? btn(t('col_edit'), { size: 'sm', icon: 'pencil', onclick: async () => { const x = await colDialog(c); if (x) nav(location.search); } }) : null,
      own ? btn(t('col_delete'), { size: 'sm', icon: 'trash-2', variant: 'danger', appearance: 'outline', onclick: async () => { if (!(await confirm(t('col_delete'), t('col_delete_t'), t('col_delete')))) return; await api('col.delete', { id: c.id }); toApp('#/published'); } }) : null,
      own ? null : iconBtn('flag', t('report'), () => report('collection', c.id, c.title)),
      own ? null : blockBtn({ col: c.id }, c)),
    c.status === 'suspended' ? h('sav-alert', { variant: 'danger', open: true }, t('col_suspended_t'), c.note ? h('div.small', c.note) : null) : null,
    c.about ? h('p.pabout', c.about) : null,
    h('p.muted.small', [t('col_by', { x: c.by }), nOf(c.count, 'col_1', 'col_n')].join(' · ')));
  put(main, head, box);
}

// ------------------------------------------------------------------ in the home: what the account has in the Catalogue

/** #/published: the scores published by the account, its collections, the ones it likes. Draws into box. */
export async function publishedView(box) {
  put(box, skeleton('list'));
  const r = await api('pub.mine');
  const browse = btn(t('browse'), { size: 'sm', icon: 'globe', appearance: 'outline', variant: 'neutral', onclick: () => nav(listUrl()) });
  const pubMenu = (p) => drop(h('sav-button', { icon: 'ellipsis-vertical', label: t('more'), appearance: 'ghost', variant: 'neutral', size: 'sm', square: true }), [
    ['globe', t('pub_open'), () => nav('?c=' + p.id)],
    p.score ? ['pencil', t('pub_mine_edit'), () => toApp('#/s/' + p.score)] : null,
    ['link', t('copy_link'), () => copyText(new URL('?c=' + p.id, location.href).href, t('link_copied'))],
    '-', ['eye-off', t('pub_unpublish'), async () => { if (await unpublish(p)) publishedView(box); }, { danger: true }],
  ], { placement: 'bottom-end', label: p.title });
  const colMenu = (c) => drop(h('sav-button', { icon: 'ellipsis-vertical', label: t('more'), appearance: 'ghost', variant: 'neutral', size: 'sm', square: true }), [
    ['pencil', t('col_edit'), async () => { if (await colDialog(c)) publishedView(box); }],
    c.public ? ['link', t('copy_link'), () => copyText(new URL('?collection=' + c.id, location.href).href, t('link_copied'))] : null,
    '-', ['trash-2', t('col_delete'), async () => { if (!(await confirm(t('col_delete'), t('col_delete_t'), t('col_delete')))) return; await api('col.delete', { id: c.id }); publishedView(box); }, { danger: true }],
  ], { placement: 'bottom-end', label: c.title });
  put(box, h('div.hhead', h('h1', t('pubs_title')), h('span.spacer'), browse),
    h('h2', t('pubs_mine')),
    r.pubs.length ? [r.pubs.some((p) => p.status === 'suspended') ? h('sav-alert', { variant: 'warning', open: true }, t('pubs_suspended')) : null, h('div.grid', r.pubs.map((p) => scoreCard(p, { menu: pubMenu(p) })))]
      : empty('send', t('pubs_none'), t('pubs_none_t')),
    h('div.chead', h('h2', t('cols_mine')), btn(t('new_col'), { size: 'sm', icon: 'plus', appearance: 'ghost', onclick: async () => { if (await colDialog(null)) publishedView(box); } })),
    r.cols.length ? h('div.grid', r.cols.map((c) => colCard(c, { own: true, menu: colMenu(c) }))) : h('p.muted.small', t('cols_mine_none')),
    h('h2', t('liked')),
    r.liked.length || r.liked_ext?.length ? h('div.grid', r.liked.map((p) => scoreCard(p)), (r.liked_ext || []).map((x) => extCard(x))) : h('p.muted.small', t('liked_none')));
}

// ------------------------------------------------------------------ in the editor: «Publish to the Catalogue»

/**
 * The window that publishes a score, or publishes it again, or takes it out. o: {id: the score, title, composer, save: a
 * function that saves what is still to save (the Catalogue copies the score as the server has it), desc: the description
 * written in the score}.
 */
export async function publishDialog(o) {
  const r = await api('pub.of', undefined, { id: o.id });
  const was = r.pub, P = prefs();
  const title = h('sav-input', { label: t('title_l'), value: was?.title || o.title || '', maxlength: 160 });
  const comp = h('sav-input', { label: t('composer_l'), value: was?.composer ?? o.composer ?? '', maxlength: 120 });
  const era = h('sav-input', { label: t('info_era'), value: was?.era || '', maxlength: 40, placeholder: t('info_era_ph') });
  const by = h('sav-input', { label: t('pub_byname'), value: was?.by || P.pubName || r.name || '', maxlength: 80, help: t('pub_byname_t') });
  const kind = h('sav-radio-group', { label: t('pub_kind'), value: was?.kind || 'own' }, h('sav-radio', { value: 'own' }, t('pub_kind_own_t')), h('sav-radio', { value: 'pd' }, t('pub_kind_pd_t')));
  const genre = select(t('info_genre'), [['', t('pub_not_said')], ...GENRES.map((g) => [g, t('g_' + g)])], was?.genre || '');
  const level = select(t('info_level'), [['0', t('pub_not_said')], ...[1, 2, 3].map((l) => [String(l), t('lvl_' + l)])], String(was?.level || 0));
  // the description of the piece: what was published, or the one written in the score (Title and credits)
  const about = h('sav-textarea', { label: t('pub_about'), value: was?.about || o.desc || '', rows: 5, maxlength: 4000, resize: 'auto', help: t('pub_about_t') });
  const agree = h('sav-checkbox', { checked: !!was || null }, t('pub_agree'), ' ', h('a', { href: 'terms.html#catalog', target: '_blank' }, t('pub_rules')));
  const suspended = was?.status === 'suspended';
  const state = was ? h('sav-alert', { variant: suspended ? 'danger' : 'success', open: true }, suspended ? [t('pub_suspended_t'), was.note ? h('div.small', was.note) : null] : [t('pub_since', { d: new Date(was.published).toLocaleDateString(it() ? 'it-IT' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) }), ' ', h('a', { href: '?c=' + was.id, target: '_blank' }, t('pub_open'))]) : null;
  const body = h('div.form.pubform', state, h('p', t(was ? 'pub_copy_note' : 'pub_lead')), was ? null : h('p.muted.small', t('pub_copy_note')),
    h('div.ngrid2', title, comp), h('div.ngrid2', era, by), kind, h('div.ngrid2', genre, level), about, agree);
  const actions = [{ label: t('cancel') }];
  if (was) actions.push({ label: t('pub_unpublish'), danger: true, run: async () => { if (!(await unpublish(was))) return false; } });
  if (!suspended) actions.push({ label: t(was ? 'pub_update' : 'pub_do'), icon: 'send', primary: true, run: async () => {
    if (!agree.checked) throw Object.assign(new Error('agree_required'), { code: 'agree_required' });
    await o.save?.();
    const x = await api('pub.publish', { id: o.id, title: title.value.trim(), composer: comp.value.trim(), era: era.value.trim(), byname: by.value.trim(), kind: kind.value, genre: genre.value, level: +level.value || 0, about: about.value.trim(), agree: true, lang: getLang() });
    if (by.value.trim() !== P.pubName) setPrefs({ pubName: by.value.trim() }).catch(() => {});
    if (was) return void toast(t('pub_updated'), 'success', { duration: 6000 });
    const url = new URL('?c=' + x.pub.id, location.href).href;
    setTimeout(() => dialog({ title: t('pub_done_title'), width: '30rem', body: [h('p', t('pub_done_t')), h('sav-input', { value: url, readonly: true, 'aria-label': t('copy_link') })],
      actions: [{ label: t('close') }, { label: t('copy_link'), icon: 'link', run: () => copyText(url, t('link_copied')) }, { label: t('pub_open'), icon: 'globe', primary: true, run: () => { open(url, '_blank', 'noopener'); } }] }), 50);
  } });
  dialog({ title: t('pub_title'), width: '40rem', body, actions });
}
