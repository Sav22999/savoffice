/**
 * The frame of every page once signed in, as in SavDrive and the other apps of SavOffice: the bar at the top (brand, the
 * pill search, SavOffice, the account), the side with the big "New" menu, the places with their counts, the feeds in their
 * folders and the tags; the page in the middle and the footer. On phones, as in SavTasks, a bar at the bottom holds the
 * places pinned (four at most: to read, favourites, archive, feeds unless chosen otherwise), "More" the others and the tags;
 * the feeds are chosen on the page of the feeds. The reader has no frame, so no bar: the text has the room.
 * Which places are pinned and in which order is chosen in Settings › Look (SavOffice.home, ../../assets/savoffice/savoffice.js):
 * on the side the others are under «More sections».
 */
import { h, icon, item, put, soItems } from './ui.js';
import { t } from './i18n.js';
import { S } from './store.js';
import { brand, credit, go, userMenu } from './account.js';
import { addFeed, feedActions, folderActions, importDialog, saveDialog, tagActions } from './actions.js';

const PLACES = [['unread', 'inbox', 'nav_unread', '#/'], ['starred', 'star', 'nav_starred', '#/starred'], ['archive', 'archive', 'nav_archive', '#/archive'], ['feeds', 'rss', 'nav_feeds', '#/feeds'], ['highlights', 'highlighter', 'nav_highlights', '#/highlights']];
/** The places as sections of the home (SavOffice.home), in their own order: To read is always pinned. */
export const homeDefs = () => PLACES.map(([id, ic, label, href]) => ({ id, icon: ic, label: t(label), href, keep: id === 'unread' || null }));

const n99 = (n) => (n > 999 ? '999+' : String(n));
const unreadAll = () => S.subs.reduce((a, f) => a + f.unread, 0);
const countOf = (k) => (k === 'feeds' ? unreadAll() : k === 'highlights' ? 0 : S.counts[k] || 0);

/** The search of the bar: Enter searches the articles (or, on the pages of the feeds, the feeds). */
function searchBox(value, feeds) {
  const ph = t(feeds ? 'search_feeds_ph' : 'search_ph');
  const s = h('sav-input.hsearch', { type: 'search', placeholder: ph, value: value || '', clearable: true, pill: true, 'aria-label': ph }, icon('search', { slot: 'prefix' }));
  s.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const v = s.value.trim(); go(feeds ? '#/feeds/q/' + encodeURIComponent(v) : v ? '#/search/' + encodeURIComponent(v) : '#/'); } });
  s.addEventListener('sav-clear', () => go(feeds ? '#/feeds' : '#/'));
  return s;
}

/** The big button on top of the side: what can be made, as in SavDrive. */
function newMenu() {
  const trig = h('sav-button', { variant: 'primary', appearance: 'solid', icon: 'plus', size: 'lg', block: true, slot: 'trigger', class: 'newb' }, t('new'));
  const d = h('sav-dropdown.newd', { placement: 'bottom-start', 'sheet-on-mobile': true, label: t('new') }, trig,
    item('save', 'bookmark-plus', t('save_article')), item('feed', 'rss', t('add_feed')), h('sav-divider'), item('import', 'file-up', t('import_title')));
  d.addEventListener('sav-select', (e) => { const v = String(e.detail.value); setTimeout(() => (v === 'save' ? saveDialog() : v === 'feed' ? addFeed() : importDialog()), 20); });
  return d;
}

/** The feeds followed, in their folders, each with what is unread. */
function feedsList(active) {
  if (!S.subs.length) return null;
  const groups = new Map();
  for (const f of S.subs) { if (!groups.has(f.folder)) groups.set(f.folder, []); groups.get(f.folder).push(f); }
  // the right click (a long press) on a feed or a folder: open it, and what its ⋮ does on its page
  const feed = (f) => Object.assign(h('a.side-feed' + (active === 'f' + f.id ? '.on' : '') + (f.unread ? '.has' : ''), { href: '#/feeds/f/' + f.id, title: f.title },
    f.icon ? h('img.fic', { src: f.icon, alt: '', width: 16, height: 16, loading: 'lazy', onerror: (e) => e.target.replaceWith(icon('rss', { class: 'fic' })) }) : icon('rss', { class: 'fic' }), h('span', f.title), f.unread ? h('b.side-n', n99(f.unread)) : null), { soMenu: () => soItems(feedActions(f, { open: true })) });
  const out = [];
  for (const [folder, list] of [...groups].sort((a, b) => (a[0] === '' ? 1 : b[0] === '' ? -1 : a[0].localeCompare(b[0])))) {
    if (folder === '') { out.push(...list.map(feed)); continue; }
    const n = list.reduce((a, f) => a + f.unread, 0);
    const open = (() => { try { return localStorage.getItem('savreads-fold-' + folder) !== '0'; } catch { return true; } })();
    const det = h('details.side-folder', { open: open || active === 'd' + folder || list.some((f) => active === 'f' + f.id) },
      h('summary', Object.assign(h('a.side-feed.fold' + (active === 'd' + folder ? '.on' : ''), { href: '#/feeds/d/' + encodeURIComponent(folder), title: folder }, icon('folder', { class: 'fic' }), h('span', folder), n ? h('b.side-n', n99(n)) : null), { soMenu: () => soItems(folderActions(folder, { open: true })) })),
      h('div.side-in', list.map(feed)));
    det.addEventListener('toggle', () => { try { localStorage.setItem('savreads-fold-' + folder, det.open ? '1' : '0'); } catch { /* private mode */ } });
    out.push(det);
  }
  return h('div.side-sec.side-feeds', h('div.navh', t('feeds')), h('div.side-list', out));
}

function tagsList(active) {
  if (!S.counts.tags?.length) return null;
  return h('div.side-sec.side-tags', h('div.navh', t('tags')), h('div.side-tagl', S.counts.tags.map((x) => Object.assign(h('a.stag' + (active === 'tag:' + x.name ? '.on' : ''), { href: '#/tag/' + encodeURIComponent(x.name) }, '#' + x.name, h('small', String(x.n))), { soMenu: () => soItems(tagActions(x.name, { open: true })) }))));
}

/**
 * frame(root, active, ...content): active is unread | starred | archive | highlights | feeds | f<id> | d<folder> |
 * tag:<name> | search. Returns the <main>.
 */
export function frame(root, active, ...content) {
  const place = active.startsWith('f') && active !== 'feeds' ? 'feeds' : active.startsWith('d') ? 'feeds' : active;
  const HOME = window.SavOffice?.home;
  const badge = (k) => { const n = countOf(k); return n ? h('sav-badge', { slot: 'suffix', pill: true, size: 'sm', variant: k === 'feeds' ? 'primary' : 'neutral', appearance: k === 'feeds' ? 'soft' : null }, n99(n)) : null; };
  const make = (d) => { const x = item(d.id, d.icon, d.label); x.toggleAttribute('current', d.id === place); const b = badge(d.id); if (b) x.append(b); return x; };
  // the pinned places, then «More sections» with the others (folded unless the place shown is one of them)
  const menuItems = () => (HOME ? HOME.menu('savreads', homeDefs(), make, place) : homeDefs().map(make));
  const menu = h('sav-menu.dnav', { label: 'SavReads', selectable: true }, menuItems());
  menu.addEventListener('sav-select', (e) => { const p = PLACES.find((x) => x[0] === e.detail.value); if (p) go(p[3]); });
  const side = h('nav.hside', { 'aria-label': 'SavReads' }, newMenu(), menu, h('div.side-more', feedsList(active), tagsList(active)));
  const main = h('main.hmain', content);
  const feeds = place === 'feeds';
  const q = location.hash.startsWith('#/search/') ? decodeURIComponent(location.hash.slice(9)) : location.hash.startsWith('#/feeds/q/') ? decodeURIComponent(location.hash.slice(10)) : '';
  const bar = h('sav-bottom-nav.rbottom.so-bnav', { fixed: true, label: 'SavReads' });
  // the pinned places in the bar (four at most: "More" is always there, with the tags), the others under "More"
  let inBar = [], rest = [];
  const splitBar = () => { const b = HOME ? HOME.bar('savreads', homeDefs()) : { defs: homeDefs(), max: 5 }; inBar = b.defs.slice(0, Math.min(4, b.max - 1)); rest = b.defs.slice(inBar.length); };
  splitBar();
  const paintBar = () => put(bar, [...inBar.map((d) => { const n = d.id === 'unread' || d.id === 'feeds' ? countOf(d.id) : 0; return h('sav-bottom-nav-item', { icon: d.icon, label: d.id === 'feeds' ? t('feeds') : d.label, href: d.href, value: d.id, current: d.id === place || null, badge: n ? n99(n) : null }); }), h('sav-bottom-nav-item', { icon: 'so-ellipsis', label: t('more'), value: 'more', current: !inBar.some((d) => d.id === place) || null })]);
  // the places not in the bar, and the tags: "More", the action sheet of SavOffice (as in every app)
  bar.addEventListener('sav-select', (e) => {
    if (e.detail.value !== 'more' || !window.SavOffice?.actionSheet) return;
    window.SavOffice.actionSheet({ title: t('more'), items: [
      ...rest.map((d) => [d.icon, d.label, () => go(d.href), { current: d.id === place }]),
      S.counts.tags?.length ? '-' : null, ...(S.counts.tags || []).map((x) => ['tag', '#' + x.name, () => go('#/tag/' + encodeURIComponent(x.name)), { current: active === 'tag:' + x.name }])] });
    setTimeout(paintBar, 0);
  });
  paintBar();
  put(root, h('div.home', h('header.htop', brand(), searchBox(q, feeds), h('div.spacer'), userMenu()), h('div.hbody', side, main), credit(), bar));
  // the side follows the counts while the page stays
  const again = () => {
    if (!side.isConnected) { removeEventListener('rd-counts', again); return; }
    for (const [k] of PLACES) { const mi = menu.querySelector(`sav-menu-item[value="${k}"]`); mi?.querySelector(':scope > sav-badge')?.remove(); const b = badge(k); if (b) mi?.append(b); }
    put(side.querySelector('.side-more'), feedsList(active), tagsList(active));
    paintBar();
  };
  addEventListener('rd-counts', again);
  // the places pinned, or their order, chosen again (here, in another tab, from the account): the side and the bar drawn again
  const onHome = (e) => {
    if (e.detail?.app !== 'savreads') return;
    if (!side.isConnected) { removeEventListener('savoffice-home', onHome); return; }
    menu.replaceChildren(...menuItems());
    splitBar(); paintBar();
  };
  addEventListener('savoffice-home', onHome);
  return main;
}

/** The title of a page with what goes on its right. */
export const head = (title, ...right) => h('div.dhead', h('h1', title), h('span.spacer'), right);
