/**
 * The frame of every page once signed in, as in SavDrive, SavTasks and the other apps of SavOffice: the bar at the top
 * (brand, SavOffice, the account), the side with the big button (create or join a class), the places and the classes
 * of the account (those it teaches, then those it is in); the page in the middle and the footer. On phones and tablets
 * the places are in the bar at the bottom (SavOffice.bottomNav). SavClasses has no guests: every page needs an account.
 */
import { drop, h, icon, item, put } from './ui.js';
import { t } from './i18n.js';
import { S } from './store.js';
import { brand, credit, go, userMenu } from './account.js';

const PLACES = [['classes', 'school', 'nav_classes', '#/'], ['todo', 'list-checks', 'nav_todo', '#/todo'], ['settings', 'settings', 'settings', '#/settings']];
let offHome = null; // the listener of the frame on screen (cls-home): one at a time

/** The big button on top of the side: create a class (who may) or join one. */
export function newButton() {
  const b = h('sav-button.newb', { variant: 'primary', appearance: 'solid', icon: 'plus', size: 'lg', block: true }, t('new')); // as in the other apps: no caret, even though it opens a menu
  return drop(b, () => [S.canCreate ? ['school', t('create_class'), () => import('./home.js').then((m) => m.classDialog())] : null, ['log-in', t('join_class'), () => import('./home.js').then((m) => m.joinDialog()), { kbd: 'Alt+J' }],
    S.canCreate ? '-' : null, S.canCreate ? ['folder-open', t('cla_open_file'), () => import('./files.js').then((m) => m.openFileDialog())] : null], { label: t('new') });
}

/** The small square of the colour of a class, in the menus. */
export const dot = (color) => h('span.cdot', { slot: 'prefix', style: `--c:${color || '#7d5536'}` });

/** frame(root, active, ...content): active is one of PLACES, or 'c:<cid>' for a class. Returns the <main>. */
export function frame(root, active, ...content) {
  const live = () => S.classes.filter((c) => !c.archived);
  const navItems = () => {
    const list = [];
    for (const [id, ic, k] of PLACES.slice(0, 2)) { const x = item(id, ic, t(k)); x.toggleAttribute('current', id === active); list.push(x); }
    const teach = live().filter((c) => c.role === 'teacher'), learn = live().filter((c) => c.role === 'student');
    const add = (label, arr) => { if (!arr.length) return; list.push(h('sav-menu-label', label)); for (const c of arr) { const x = h('sav-menu-item', { value: 'c:' + c.cid }, dot(c.color), h('span.cname', c.name)); x.toggleAttribute('current', active === 'c:' + c.cid); list.push(x); } };
    add(t('teaching'), teach);
    add(t('enrolled'), learn);
    return list;
  };
  const menu = h('sav-menu.dnav', { label: 'SavClasses', selectable: true }, navItems());
  menu.addEventListener('sav-select', (e) => { const v = String(e.detail.value || ''); if (v.startsWith('c:')) go('#/c/' + v.slice(2)); else { const p = PLACES.find((x) => x[0] === v); if (p) go(p[3]); } });
  const side = h('nav.hside', { 'aria-label': 'SavClasses' }, newButton(), menu);
  const main = h('main.hmain', content);
  // phones and tablets: the places in the bar at the bottom, as in every app of SavOffice
  const bottom = () => window.SavOffice?.bottomNav?.({ label: 'SavClasses', current: active.startsWith('c:') ? 'classes' : active, max: 3, items: PLACES.map(([id, ic, k, to]) => ({ value: id, icon: ic, label: t(k), href: to })) }) || null;
  const bar = bottom();
  put(root, h('div.home', h('header.htop', brand(), h('div.spacer'), userMenu()), h('div.hbody', side, main), credit(), bar));
  // the classes of the side follow the home (a class made, joined, left, renamed)
  if (offHome) offHome();
  const onHome = () => { if (!side.isConnected) { off(); return; } menu.replaceChildren(...navItems()); };
  const off = () => { removeEventListener('cls-home', onHome); if (offHome === off) offHome = null; };
  offHome = off;
  addEventListener('cls-home', onHome);
  return main;
}

/** The title of a page with what goes on its right. */
export const head = (title, ...right) => h('div.dhead', h('h1', title), h('span.spacer'), right);

/** A person: their face (the picture of SavAccount when there is one) and their name. */
export function who(p, size = 32) {
  const hue = [...(p.name || '')].reduce((a, c) => (a * 31 + c.codePointAt(0)) % 360, 7);
  const av = h('sav-avatar', { label: p.name, title: p.name, style: `--size:${size}px;--sav-avatar-size:${size}px;background:hsl(${hue} 38% 40%);color:#fff;border-radius:50%` });
  if (p.picture) { const im = new Image(); im.onload = () => av.setAttribute('image', p.picture); im.src = p.picture; }
  return av;
}

/** The icon of each kind of post. */
export const KIND_ICON = { post: 'megaphone', work: 'clipboard-list', material: 'book-open' };
/** The kinds of work (all alike: due date, points, opening and closing, copies), each with its icon. */
export const WORK_TYPES = ['assignment', 'test', 'exercise', 'oral', 'project'];
export const WTYPE_ICON = { assignment: 'clipboard-list', test: 'file-pen-line', exercise: 'notebook-pen', oral: 'mic', project: 'lightbulb' };
export const kindIcon = (k, wtype) => icon((k === 'work' && WTYPE_ICON[wtype]) || KIND_ICON[k] || 'file-text');
