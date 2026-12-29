/**
 * The frame of every page once signed in, as in the other apps of SavOffice: the bar at the top (brand, search, SavOffice,
 * the account), the places on the side with the podcasts followed (on phones, a bar at the bottom instead), the page in
 * the middle and the footer. Which places are pinned and in which order is chosen in Settings › Look (SavOffice.home,
 * ../../assets/savoffice/savoffice.js): on the side the others are under «More sections», in the bar under "More".
 */
import { h, icon, item, primary, put } from './ui.js';
import { t } from './i18n.js';
import { S } from './store.js';
import { brand, credit, go, guestMenu, userMenu } from './account.js';
import { cover, podMenu } from './eps.js';
import { needAccount } from './guest.js';

const ALL_PLACES = [['home', 'home', 'nav_home', '#/'], ['discover', 'compass', 'nav_discover', '#/discover'], ['library', 'library', 'nav_library', '#/library'], ['queue', 'list-music', 'nav_queue', '#/queue']];
/** The places as sections of the home (SavOffice.home), in their own order: Home is always pinned. */
export const homeDefs = (places = ALL_PLACES) => places.map(([id, ic, k, href]) => ({ id, icon: ic, label: t(k), href, keep: id === 'home' || null }));

/** The search of the bar: Enter opens Discover with the words (or the address of a feed). */
function searchBox(value = '') {
  const s = h('sav-input.hs', { type: 'search', placeholder: t('search_ph'), value, clearable: true, pill: true, 'aria-label': t('search_ph') }, icon('search', { slot: 'prefix' }));
  s.addEventListener('keydown', (e) => { if (e.key === 'Enter' && s.value.trim()) go('#/discover/' + encodeURIComponent(s.value.trim())); });
  return s;
}

/** The podcasts followed, on the side: the newest first, with how many new episodes. */
function following(active) {
  if (!S.subs.length) return null;
  // the right click (a long press) on one: the menu of a podcast (open, its settings, unfollow)
  return h('div.side-subs', h('div.navh', t('following')), h('div.side-list', S.subs.slice(0, 200).map((p) => Object.assign(h('a.side-pod' + (active === 'p' + p.id ? '.on' : ''), { href: '#/p/' + p.id, title: p.title },
    cover(p.thumb, p.title, 'xs'), h('span', p.title), p.new ? h('b.side-new', String(p.new > 99 ? '99+' : p.new)) : null), { soMenu: podMenu(p) }))));
}

/** In the installed app, on the pages opened from another one (a podcast, an episode, an author): an arrow back, and the title once its place has scrolled away. */
const inner = () => document.documentElement.dataset.installed && /^#\/(p|e|author|category)\//.test(location.hash);
function backArrow() {
  return h('a.eback', { href: S.user ? '#/' : '#/discover', 'aria-label': t('back'), onclick: (e) => { if (S.turns > 1) { e.preventDefault(); history.back(); } } }, icon('arrow-left'));
}
function titleOf(main) {
  const name = h('b.hname', { 'aria-hidden': 'true' });
  const follow = () => {
    if (!name.isConnected) { removeEventListener('scroll', follow); return; }
    const h1 = main.querySelector('h1');
    name.textContent = h1 && h1.getBoundingClientRect().bottom < name.parentNode.offsetHeight ? h1.textContent : '';
  };
  addEventListener('scroll', follow, { passive: true });
  return name;
}

/**
 * frame(root, active, ...content): active is home | discover | library | queue | p<id> (a podcast) | settings.
 * Returns the <main>, where the page can put more later.
 */
export function frame(root, active, ...content) {
  // a guest has no home of their own (it is Discover); Library and Queue open the window that says an account is needed
  const PLACES = S.user ? ALL_PLACES : ALL_PLACES.slice(1);
  const HOME = window.SavOffice?.home, defs = () => homeDefs(PLACES);
  const make = (d) => { const x = item(d.id, d.icon, d.label); x.toggleAttribute('current', d.id === active); if (d.id === 'queue' && S.queue.length) x.append(h('sav-badge', { slot: 'suffix', pill: true, size: 'sm', variant: 'neutral', appearance: 'soft' }, String(S.queue.length))); return x; };
  // the pinned places, then «More sections» with the others (folded unless the place shown is one of them)
  const menuItems = () => (HOME ? HOME.menu('savpodcasts', defs(), make, active) : defs().map(make));
  const menu = h('sav-menu', { label: 'SavPodcasts', selectable: true }, menuItems());
  // a guest stays on the page: Library and Queue only say that they need an account
  const locked = (k) => !S.user && k !== 'discover';
  menu.addEventListener('sav-select', (e) => {
    const p = PLACES.find((x) => x[0] === e.detail.value);
    if (!p) return;
    if (!locked(p[0])) return go(p[3]);
    menu.querySelectorAll('sav-menu-item').forEach((x) => x.toggleAttribute('current', x.getAttribute('value') === active));
    needAccount(t(p[2]));
  });
  // as the New button of the other apps: the main thing to do, adding a podcast
  const side = h('nav.hside', { 'aria-label': 'SavPodcasts' }, primary(t('add_podcast'), { icon: 'plus', size: 'lg', block: true, class: 'newbtn', onclick: () => go('#/discover') }), menu, following(active));
  const main = h('main.hmain', content);
  // the bar at the bottom: the pinned places; with some left out, the last place is "More" (the action sheet of SavOffice)
  const bottom = h('sav-bottom-nav.bnav.so-bnav', { fixed: true, label: 'SavPodcasts' });
  const paintBar = () => {
    const b = HOME ? HOME.bar('savpodcasts', defs()) : { defs: defs(), max: 5 };
    const fits = b.defs.length <= b.max, shown = fits ? b.defs : b.defs.slice(0, b.max - 1), rest = fits ? [] : b.defs.slice(b.max - 1);
    const open = (d) => (locked(d.id) ? needAccount(d.label) : go(d.href));
    const more = rest.length ? h('sav-bottom-nav-item', { icon: 'so-ellipsis', label: t('more'), value: 'so-more', current: rest.some((d) => d.id === active) || null,
      onclick: () => { window.SavOffice?.actionSheet?.({ title: t('more'), items: rest.map((d) => [d.icon, d.label, () => open(d), { current: d.id === active }]) }); setTimeout(paintBar, 0); } }) : null;
    put(bottom, shown.map((d) => h('sav-bottom-nav-item', { icon: d.icon, label: d.label, value: d.id, href: locked(d.id) ? null : d.href, current: d.id === active, badge: d.id === 'queue' && S.queue.length ? String(S.queue.length) : null, onclick: locked(d.id) ? () => needAccount(d.label) : null })), more);
  };
  paintBar();
  const q = location.hash.startsWith('#/discover/') ? decodeURIComponent(location.hash.split('/')[2] || '') : '';
  put(root, h('div.home', h('header.htop', { class: inner() ? 'inner' : '' }, inner() ? backArrow() : null, brand(), h('div.hsearch', searchBox(q)), inner() ? titleOf(main) : null, h('div.spacer'), S.user ? userMenu() : guestMenu()), h('div.hbody', side, main), credit(), bottom));
  // the side follows the podcasts followed and the queue while the page stays
  const again = () => { if (!side.isConnected) { removeEventListener('pod-subs', again); removeEventListener('pod-queue', again); return; } const f = following(active); side.querySelector('.side-subs')?.remove(); if (f) side.append(f); const qi = menu.querySelector('sav-menu-item[value="queue"]'); qi?.querySelector('sav-badge')?.remove(); if (S.queue.length) qi?.append(h('sav-badge', { slot: 'suffix', pill: true, size: 'sm', variant: 'neutral', appearance: 'soft' }, String(S.queue.length))); const bq = bottom.querySelector('sav-bottom-nav-item[value="queue"]'); if (bq && S.queue.length) bq.setAttribute('badge', String(S.queue.length)); else bq?.removeAttribute('badge'); };
  addEventListener('pod-subs', again);
  addEventListener('pod-queue', again);
  // the places pinned, or their order, chosen again (here, in another tab, from the account): the side and the bar drawn again
  const onHome = (e) => {
    if (e.detail?.app !== 'savpodcasts') return;
    if (!side.isConnected) { removeEventListener('savoffice-home', onHome); return; }
    menu.replaceChildren(...menuItems()); paintBar();
  };
  addEventListener('savoffice-home', onHome);
  return main;
}

/** The title of a page with what goes on its right. */
export const head = (title, ...right) => h('div.hhead', h('h1', title), h('span.spacer'), right);
export const section = (title, ...right) => h('div.shead2', h('h2', title), h('span.spacer'), right);
