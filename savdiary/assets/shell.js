/**
 * The frame of every page once signed in, as in SavDrive, SavAuthenticator and the other apps of SavOffice: the bar at the
 * top (brand, the pill search, SavOffice, the account), the side with the big "Write" button and the places with their
 * counts; the page in the middle and the footer. On phones and tablets the places are in the bar at the bottom
 * (SavOffice.bottomNav). SavDiary has no guests: every page needs an account.
 * gate(): what a page shows while the Vault is closed (why, and the button that opens it).
 */
import { btn, empty, errText, h, icon, iconBtn, item, primary, put } from './ui.js';
import { t } from './i18n.js';
import { S, counts } from './store.js';
import { brand, credit, go, userMenu } from './account.js';
import { isOpen, lock, unlock, vaultError, vaultForm, foreign } from './vault.js';
import { today } from './model.js';

const PLACES = [['diary', 'book-open', 'nav_diary', '#/'], ['calendar', 'calendar-days', 'nav_calendar', '#/calendar'], ['stats', 'chart-line', 'nav_stats', '#/stats'], ['favs', 'star', 'nav_favs', '#/favourites'], ['trash', 'trash-2', 'nav_trash', '#/trash']];
/** The places of the side, in their own order: which are pinned and in which order is chosen in Settings (SavOffice.home). */
export const sections = () => PLACES.map(([id, ic, k, to]) => ({ id, icon: ic, label: t(k), to, keep: id === 'diary' || null }));
let offHome = null; // the listener of the frame on screen (savoffice-home): one at a time
const n99 = (n) => (n > 999 ? '999+' : String(n));

/** The search of the bar, as in the other apps: it filters the pages while typing (event dy-search), and leads to the diary. */
function searchBox(active) {
  const s = h('sav-input', { type: 'search', placeholder: t('search_ph'), value: S.homeQ || '', clearable: true, pill: true, 'aria-label': t('search') }, icon('search', { slot: 'prefix' }));
  const set = () => { S.homeQ = String(s.value || ''); if (active !== 'diary' && active !== 'favs' && active !== 'trash' && S.homeQ) { sessionStorage.setItem('savdiary-q', S.homeQ); go('#/'); return; } dispatchEvent(new CustomEvent('dy-search')); };
  s.addEventListener('input', set);
  s.addEventListener('sav-clear', () => { s.value = ''; set(); });
  return h('div.hsearch', s);
}

/** The big button on top of the side: the page of today (or of another day). */
export function writeButton() {
  return h('sav-button.newb', { variant: 'primary', appearance: 'solid', icon: 'pen-line', size: 'lg', block: true, onclick: () => go('#/new/' + today()) }, t('write'));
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
  const navItems = () => (HOME ? HOME.menu('savdiary', defs, make, active) : defs.map(make));
  const menu = h('sav-menu.dnav', { label: 'SavDiary', selectable: true }, navItems());
  menu.addEventListener('sav-select', (e) => { const d = defs.find((x) => x.id === e.detail.value); if (d) go(d.to); });
  let vb = vaultBox();
  const side = h('nav.hside', { 'aria-label': 'SavDiary' }, writeButton(), menu, vb);
  const main = h('main.hmain', content);
  // phones and tablets: the pinned places in the bar at the bottom, as in every app of SavOffice; the others under "More"
  const bottom = () => {
    const b = HOME ? HOME.bar('savdiary', defs) : { defs, max: 5 };
    return window.SavOffice?.bottomNav?.({ label: 'SavDiary', current: active, max: b.max, items: b.defs.map((d) => ({ value: d.id, icon: d.icon, label: d.label, href: d.to, badge: d.id === 'trash' || !counts()[d.id] ? null : n99(counts()[d.id]) })) }) || null;
  };
  let bar = bottom();
  // on phones the button to write floats over the page, above the bar at the bottom
  const fab = active === 'diary' || active === 'calendar' || active === 'favs' ? h('sav-button.fab', { variant: 'primary', appearance: 'solid', icon: 'pen-line', size: 'lg', label: t('write'), onclick: () => go('#/new/' + today()) }) : null;
  put(root, h('div.home', h('header.htop', brand(), searchBox(active), h('div.spacer'), userMenu()), h('div.hbody', side, main), credit(), fab, bar));
  // the side follows the counts and the Vault while the page stays
  const again = () => {
    if (!side.isConnected) { removeEventListener('dy-counts', again); removeEventListener('dy-lock', again); return; }
    for (const [k] of PLACES) { const mi = menu.querySelector(`sav-menu-item[value="${k}"]`); mi?.querySelector('sav-badge')?.remove(); const b = badge(k); if (b) mi?.append(b); }
    const nv = vaultBox(); vb.replaceWith(nv); vb = nv;
    const nb = bottom(); if (bar && nb) { bar.replaceWith(nb); bar = nb; }
  };
  addEventListener('dy-counts', again);
  addEventListener('dy-lock', again);
  // the places pinned, or their order, chosen again (here, in another tab, from the account): the menus drawn again
  if (offHome) offHome();
  const off = () => { removeEventListener('savoffice-home', onHome); if (offHome === off) offHome = null; };
  const onHome = (e) => {
    if (!side.isConnected) { off(); return; }
    if (e.detail?.app !== 'savdiary') return;
    menu.replaceChildren(...navItems());
    const nb = bottom(); if (bar && nb) { bar.replaceWith(nb); bar = nb; }
  };
  offHome = off;
  addEventListener('savoffice-home', onHome);
  return main;
}

/** Lock, next to the title of a page while the Vault is open (on phones the only one: the side is hidden). */
export const lockBtn = () => { if (!isOpen()) return null; const b = iconBtn('lock', t('lock'), () => lock(), { kbd: 'Alt+L' }); b.classList.add('dlock'); return b; };

/** The title of a page with what goes on its right. */
export const head = (title, ...right) => h('div.dhead', h('h1', title), h('span.spacer'), right);

let asked = false; // the PIN asked once by itself; then only with the button
export const askAgain = () => { asked = false; };
let vaultMaker = null; // the form that makes the Vault, kept while the page is drawn again
/**
 * What a page shows while the Vault is closed: null when it is open and the pages can be read. redraw() draws the page
 * again once the Vault opened (or failed). The PIN is asked by itself once per visit.
 */
export function gate(redraw) {
  if (isOpen()) {
    if (foreign()) return empty('key-round', t('foreign'), t('foreign_long'), h('div.prow.center.wrap', btn(t('forget_go'), { icon: 'trash-2', variant: 'danger', appearance: 'soft', onclick: () => go('#/settings/security') })));
    return null;
  }
  const tryUnlock = async () => { asked = true; await unlock({ ask: false }); redraw(); };
  const why = vaultError;
  if (!asked && !why) setTimeout(tryUnlock, 0);
  if (why === 'vault_none') return (vaultMaker ||= h('div', { style: 'max-width:30rem;margin:0 auto;padding:1rem 0' }, h('h2', { style: 'margin:0 0 1rem;text-align:center' }, t('need_vault')), vaultForm(() => { vaultMaker = null; asked = false; redraw(); })));
  if (why === 'not_activated') return empty('hard-drive', t('need_drive'), t('need_drive_t', { email: S.user.email }), btn(t('retry'), { icon: 'refresh-cw', onclick: () => { asked = false; redraw(); } }));
  if (why === 'no_crypto') return empty('shield-alert', t('no_crypto'), t('no_crypto_t'));
  if (why && why !== 'cancelled') return empty(why === 'network' ? 'wifi-off' : 'cloud-off', t(why === 'network' ? 'vault_offline' : 'vault_err'), why === 'network' ? t('vault_offline_t') : errText({ code: why }), btn(t('retry'), { icon: 'refresh-cw', onclick: tryUnlock }));
  const n = counts().diary;
  return h('div.locked', empty('lock', t('locked_title'), n ? t(n === 1 ? 'locked_n1' : 'locked_n', { n }) : t('locked_t'), h('div.prow.center', primary(t('va_unlock'), { icon: 'lock-open', onclick: tryUnlock }))));
}
