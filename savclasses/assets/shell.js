/**
 * The frame of every page of the home once signed in, as in SavSplits, SavSchedules and the other apps of SavOffice: the bar
 * at the top (brand, the search, SavOffice, the account), the side with the big button «New» (create or join a class) and the
 * sections of the home (SavOffice.home: which are pinned and in which order is chosen in Settings, the others under «More
 * sections»), the page in the middle and the footer. On phones and tablets the sections are in the bar at the bottom
 * (SavOffice.bottomNav, the pinned ones, the others under «More»). SavClasses has no guests: every page needs an account.
 */
import { btn, drop, face, h, icon, item, put } from './ui.js';
import { t } from './i18n.js';
import { S } from './store.js';
import { brand, credit, go, prefs, userMenu } from './account.js';

/** The sections of the home, in their own order (v: the address, #/<v>); Recent is not pinned at first (SavOffice.home). */
export const sections = () => [['all', '', 'all_classes', 'layout-grid'], ['recent', 'recent', 'recent', 'clock'], ['starred', 'starred', 'starred', 'star'], ['todo', 'todo', 'nav_todo', 'list-checks'],
  ['teaching', 'teaching', 'v_teaching', 'graduation-cap'], ['enrolled', 'enrolled', 'v_enrolled', 'backpack'], ['archived', 'archived', 'v_archived', 'archive']]
  .map(([id, v, k, ic]) => ({ id, v, icon: ic, label: t(k), short: id === 'all' ? t('all_classes_s') : null, keep: id === 'all' || null, off: id === 'recent' || null }));

/** The classes starred by the account (kept with its settings, prefs().starred: their cids). */
export const isStarred = (c) => (prefs().starred || []).includes(c.cid);
let offHome = null; // the listeners of the frame on screen: one frame at a time

/** The big button on top of the side: create a class (who may) or join one. */
export function newButton() {
  const b = h('sav-button.newb', { variant: 'primary', appearance: 'solid', icon: 'plus', size: 'lg', block: true }, t('new')); // as in the other apps: no caret, even though it opens a menu
  return drop(b, () => [S.canCreate ? ['school', t('create_class'), () => import('./home.js').then((m) => m.classDialog()), { kbd: 'Alt+Shift+N' }] : null, ['log-in', t('join_class'), () => import('./home.js').then((m) => m.joinDialog()), { kbd: 'Alt+J' }],
    S.canCreate ? '-' : null, S.canCreate ? ['file-up', t('open_file'), () => import('./files.js').then((m) => m.openFileDialog())] : null], { label: t('new') });
}

/** The small square of the colour of a class, in the menus. */
export const dot = (color) => h('span.cdot', { slot: 'prefix', style: `--c:${color || '#2f7a4c'}` });

/**
 * frame(root, at, ...content): at is the id of one of the sections (all, recent, starred, todo, teaching, enrolled,
 * archived), or { active: that id, search: the search field of the bar (the home) }. Returns the <main>.
 */
export function frame(root, at, ...content) {
  const { active, search } = typeof at === 'string' ? { active: at } : at;
  const HOME = window.SavOffice?.home;
  const count = () => ({ starred: S.classes.filter((c) => !c.archived && isStarred(c)).length, archived: S.classes.filter((c) => c.archived).length });
  const navItems = () => {
    const n = count(), defs = sections();
    const make = (d) => { const x = item(d.v, d.icon, d.label); x.toggleAttribute('current', d.id === active); if (n[d.id]) x.append(h('sav-badge', { slot: 'suffix', appearance: 'soft', variant: 'neutral', pill: true }, String(n[d.id]))); return x; };
    return HOME ? HOME.menu('savclasses', defs, make, active) : defs.map(make);
  };
  const menu = h('sav-menu', { label: t('my_classes'), selectable: true }, navItems());
  menu.addEventListener('sav-select', (e) => { if (e.detail.value != null) go('#/' + e.detail.value); });
  // the link of a class someone shared, or its code: as «Open a link» under the side of SavSplits
  const side = h('nav.hside', { 'aria-label': t('my_classes') }, newButton(), menu, btn(t('join_class'), { icon: 'log-in', block: true, size: matchMedia('(max-width: 900px)').matches ? 'lg' : 'md', class: 'sidelink', onclick: () => import('./home.js').then((m) => m.joinDialog()) }));
  const main = h('main.hmain', content);
  // phones and tablets: the pinned sections in the bar at the bottom of SavOffice, the others under «More» (the side is left out)
  const bottom = () => {
    const defs = sections(), b = HOME ? HOME.bar('savclasses', defs) : { defs, max: 5 };
    return window.SavOffice?.bottomNav?.({ label: t('my_classes'), current: active, max: b.max, items: b.defs.map((d) => ({ value: d.id, icon: d.icon, label: d.label, short: d.short, href: '#/' + d.v })) }) || null;
  };
  let bar = bottom();
  const page = h('div.home', h('header.htop', brand(), search ? h('div.hsearch', search) : null, h('div.spacer'), userMenu()), h('div.hbody', side, main), credit(), bar);
  put(root, page);
  // the counts of the side follow the home (a class starred, made, joined, left, archived); the sections follow the
  // choice of Settings (here, in another tab, from the account)
  if (offHome) offHome();
  const onHome = () => { if (!side.isConnected) { off(); return; } menu.replaceChildren(...navItems()); };
  const onLayout = (e) => { if (e.detail?.app !== 'savclasses') return; if (!side.isConnected) { off(); return; } onHome(); const nb = bottom(); if (bar && nb) bar.replaceWith(nb); else if (nb) page.append(nb); bar = nb; };
  const off = () => { removeEventListener('cls-home', onHome); removeEventListener('savoffice-home', onLayout); if (offHome === off) offHome = null; };
  offHome = off;
  addEventListener('cls-home', onHome);
  addEventListener('savoffice-home', onLayout);
  return main;
}

/** The title of a page with what goes on its right. */
export const head = (title, ...right) => h('div.dhead', h('h1', title), h('span.spacer'), right);

/** A person: their face (the picture of SavAccount when there is one) and their name. */
export function who(p, size = 32) {
  const av = face(p.name || '', null, size); // the same face (and colour) a person has in every app of SavOffice
  if (p.picture) { const im = new Image(); im.onload = () => av.setAttribute('image', p.picture); im.src = p.picture; }
  return av;
}

/** The icon of each kind of post. */
export const KIND_ICON = { post: 'megaphone', work: 'clipboard-list', material: 'book-open' };
/** The kinds of work (all alike: due date, points, opening and closing, copies), each with its icon. */
export const WORK_TYPES = ['assignment', 'test', 'exercise', 'oral', 'project'];
export const WTYPE_ICON = { assignment: 'clipboard-list', test: 'file-pen-line', exercise: 'notebook-pen', oral: 'mic', project: 'lightbulb' };
export const kindIcon = (k, wtype) => icon((k === 'work' && WTYPE_ICON[wtype]) || KIND_ICON[k] || 'file-text');
