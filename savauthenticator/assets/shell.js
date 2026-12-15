/**
 * The frame of every page once signed in, as in SavDrive, SavCompresser and the other apps of SavOffice: the bar at the top
 * (brand, the pill search, SavOffice, the account), the side with the big "New" menu and the places with their counts; the
 * page in the middle and the footer. On phones and tablets the places are in the bar at the bottom (SavOffice.bottomNav)
 * and the side becomes a row with "New". SavAuthenticator has no guests: every page needs an account.
 */
import { h, icon, item, put } from './ui.js';
import { t } from './i18n.js';
import { S, counts } from './store.js';
import { brand, credit, go, userMenu } from './account.js';
import { ADD } from './add.js';
import { isOpen, lock } from './vault.js';

const PLACES = [['codes', 'shield-check', 'nav_codes', '#/'], ['favs', 'star', 'nav_favs', '#/favourites'], ['trash', 'trash-2', 'nav_trash', '#/trash']];
/** The places of the side, in their own order: which are pinned and in which order is chosen in Settings (SavOffice.home). */
export const sections = () => PLACES.map(([id, ic, k, to]) => ({ id, icon: ic, label: t(k), to, keep: id === 'codes' || null }));
let offHome = null; // the listener of the frame on screen (savoffice-home): one at a time
const n99 = (n) => (n > 999 ? '999+' : String(n));

/** The search of the bar, as in the other apps: it filters the codes while typing (event au-search). */
function searchBox() {
  const s = h('sav-input', { type: 'search', placeholder: t('search_ph'), value: S.homeQ || '', clearable: true, pill: true, 'aria-label': t('search') }, icon('search', { slot: 'prefix' }));
  const set = () => { S.homeQ = String(s.value || ''); dispatchEvent(new CustomEvent('au-search')); };
  s.addEventListener('input', set);
  s.addEventListener('sav-clear', () => { s.value = ''; set(); });
  return h('div.hsearch', s);
}

/** The big button on top of the side: the ways a code comes in (camera, picture, key, another app). */
export function newMenu() {
  const trig = h('sav-button', { variant: 'primary', appearance: 'solid', icon: 'plus', size: 'lg', block: true, slot: 'trigger', class: 'newb' }, t('new'));
  const list = ADD();
  const d = h('sav-dropdown.newd', { placement: 'bottom-start', 'sheet-on-mobile': true, label: t('new') }, trig, list.map(([v, ic, label]) => item(v, ic, label)));
  d.addEventListener('sav-select', (e) => { const x = list.find((y) => y[0] === String(e.detail.value)); if (x) setTimeout(() => { const r = x[3](); r?.catch?.(() => {}); }, 20); });
  return d;
}

/** The state of the Vault at the bottom of the side: open (with Lock) or closed. */
function vaultBox() {
  const on = isOpen();
  return h('div.vstate', { class: on ? 'on' : '' }, icon(on ? 'lock-open' : 'lock'), h('div', h('b', t(on ? 'vault_open' : 'vault_closed')), h('small', t(on ? 'vault_open_t' : 'vault_closed_t'))),
    on ? h('sav-button', { size: 'sm', appearance: 'ghost', variant: 'neutral', onclick: () => lock() }, t('lock')) : null);
}

/** frame(root, active, ...content): active is one of PLACES. Returns the <main>. */
export function frame(root, active, ...content) {
  const badge = (k) => { const n = counts()[k] || 0; return n && k !== 'trash' ? h('sav-badge', { slot: 'suffix', appearance: 'soft', variant: 'neutral', pill: true }, n99(n)) : null; };
  const HOME = window.SavOffice?.home, defs = sections();
  const make = (d) => {
    const x = item(d.id, d.icon, d.label);
    x.toggleAttribute('current', d.id === active);
    const b = badge(d.id);
    if (b) x.append(b);
    return x;
  };
  const navItems = () => (HOME ? HOME.menu('savauthenticator', defs, make, active) : defs.map(make));
  const menu = h('sav-menu.dnav', { label: 'SavAuthenticator', selectable: true }, navItems());
  menu.addEventListener('sav-select', (e) => { const d = defs.find((x) => x.id === e.detail.value); if (d) go(d.to); });
  let vb = vaultBox();
  const side = h('nav.hside', { 'aria-label': 'SavAuthenticator' }, newMenu(), menu, vb);
  const main = h('main.hmain', content);
  // phones and tablets: the pinned places in the bar at the bottom, as in every app of SavOffice; the others under "More"
  const bottom = () => {
    const b = HOME ? HOME.bar('savauthenticator', defs) : { defs, max: 5 };
    return window.SavOffice?.bottomNav?.({ label: 'SavAuthenticator', current: active, max: b.max, items: b.defs.map((d) => ({ value: d.id, icon: d.icon, label: d.label, href: d.to, badge: d.id === 'trash' || !counts()[d.id] ? null : n99(counts()[d.id]) })) }) || null;
  };
  let bar = bottom();
  put(root, h('div.home', h('header.htop', brand(), searchBox(), h('div.spacer'), userMenu()), h('div.hbody', side, main), credit(), bar));
  // the side follows the counts and the Vault while the page stays
  const again = () => {
    if (!side.isConnected) { removeEventListener('au-counts', again); removeEventListener('au-lock', again); return; }
    for (const [k] of PLACES) { const mi = menu.querySelector(`sav-menu-item[value="${k}"]`); mi?.querySelector('sav-badge')?.remove(); const b = badge(k); if (b) mi?.append(b); }
    const nv = vaultBox(); vb.replaceWith(nv); vb = nv;
    const nb = bottom(); if (bar && nb) { bar.replaceWith(nb); bar = nb; }
  };
  addEventListener('au-counts', again);
  addEventListener('au-lock', again);
  // the places pinned, or their order, chosen again (here, in another tab, from the account): the menus drawn again
  if (offHome) offHome();
  const off = () => { removeEventListener('savoffice-home', onHome); if (offHome === off) offHome = null; };
  const onHome = (e) => {
    if (!side.isConnected) { off(); return; }
    if (e.detail?.app !== 'savauthenticator') return;
    menu.replaceChildren(...navItems());
    const nb = bottom(); if (bar && nb) { bar.replaceWith(nb); bar = nb; }
  };
  offHome = off;
  addEventListener('savoffice-home', onHome);
  return main;
}

/** The title of a page with what goes on its right. */
export const head = (title, ...right) => h('div.dhead', h('h1', title), h('span.spacer'), right);
