/**
 * The home of the app once signed in, as in the other apps of SavOffice: the bar at the top (brand, the pill search,
 * SavOffice, the account), the side with the big "New" menu, the places with their counts and the state of the Vault; then
 * the page. On phones the places are in the bar at the bottom (SavOffice.bottomNav).
 */
import { h, icon, item, put } from './ui.js';
import { t } from './i18n.js';
import { S, unreadTotal } from './store.js';
import { brand, commands, credit, go, userMenu } from './account.js';
import { isOpen, lock, unlock } from './vault.js';
import { convName } from './data.js';

// the Trash last, as in the other apps of SavOffice (its count: what is in it)
const PLACES = [['chats', 'message-circle', 'nav_chats', '#/'], ['archived', 'archive', 'nav_archived', '#/archived'], ['contacts', 'contact', 'nav_contacts', '#/contacts'], ['trash', 'trash', 'trash', '#/trash'], ['settings', 'settings', 'settings', '#/settings']]; // Settings: privacy, receipts, status… a tap away, on phones too
/** The places of the side, in their own order: which are pinned and in which order is chosen in Settings (SavOffice.home). */
export const sections = () => PLACES.map(([id, ic, k, to]) => ({ id, icon: ic, label: t(k), to, keep: id === 'chats' || null }));
let offHome = null;
const n99 = (n) => (n > 999 ? '999+' : String(n));
const countOf = (k) => (k === 'chats' ? unreadTotal() : k === 'contacts' || k === 'settings' ? 0 : k === 'trash' ? [...S.convs.values()].filter((c) => c.trashed).length + [...S.contacts.values()].filter((x) => x.trashed).length
  : [...S.convs.values()].filter((c) => c.archived && !c.trashed && S.unread.get(c.uid)).length);

/** The search of the bar: it filters the list while typing (event ch-search). ⌘F / Ctrl+F comes here through the search of
 *  the screen of SavOffice (SavOffice.find in ../assets/savoffice/savoffice.js), as in every app of the suite. */
function searchBox() {
  const s = h('sav-input', { type: 'search', placeholder: t('search_ph'), value: S.homeQ || '', clearable: true, pill: true, 'aria-label': t('search') }, icon('search', { slot: 'prefix' }));
  const set = () => { S.homeQ = String(s.value || ''); dispatchEvent(new CustomEvent('ch-search')); };
  s.addEventListener('input', set);
  s.addEventListener('sav-clear', () => { s.value = ''; set(); });
  return h('div.hsearch', s);
}

/**
 * For the search of actions (⌘J / Ctrl+J): what the big «New» makes (the home) and the Vault (locked or opened with Alt+L),
 * as groups of commands() of account.js. A chat open (chats.js) adds its own.
 */
const withContacts = (fn) => () => import('./contacts.js').then((m) => m[fn]());
export const newCommands = () => [t('new'), [['message-circle-plus', t('new_chat'), withContacts('newChatDialog'), 'Alt+N'], ['users', t('new_group'), withContacts('newGroupDialog')],
  ['user-plus', t('add_contact'), withContacts('addContactDialog')], ['mail', t('invite_contact'), withContacts('inviteDialog')], ['file-up', t('open_file'), () => import('./chats.js').then((m) => m.openFile())]]];
export const vaultCommand = () => [isOpen() ? 'lock' : 'lock-open', t('k_lock'), async () => { if (isOpen()) lock(); else if (await unlock()) go(location.hash); }, 'Alt+L'];

/** The chats by name, asked each time the search opens: only while the Vault is open, never the one on screen. */
export const chatCommands = () => [t('nav_chats'), () => (isOpen() ? [...S.convs.values()].filter((c) => (c.rev || S.last.get(c.uid)) && !c.trashed && !c.archived && c.uid !== S.open)
  .sort((a, b) => (S.last.get(b.uid)?.at || b.created || 0) - (S.last.get(a.uid)?.at || a.created || 0)).slice(0, 40).map((c) => [c.type === 'g' ? 'users' : 'message-circle', convName(c), '#/c/' + c.uid]) : [])];

/** The big button on top of the side. */
export function newMenu() {
  const trig = h('sav-button', { variant: 'primary', appearance: 'solid', icon: 'plus', size: 'lg', block: true, slot: 'trigger', class: 'newb' }, t('new'));
  const list = [['chat', 'message-circle-plus', t('new_chat')], ['group', 'users', t('new_group')], ['contact', 'user-plus', t('add_contact')], ['me', 'qr-code', t('my_id')]];
  const d = h('sav-dropdown.newd', { placement: 'bottom-start', 'sheet-on-mobile': true, label: t('new') }, trig, list.map(([v, ic, label]) => item(v, ic, label)));
  d.addEventListener('sav-select', (e) => {
    const v = String(e.detail.value);
    setTimeout(async () => {
      const m = await import('./contacts.js');
      if (v === 'chat') m.newChatDialog();
      if (v === 'group') m.newGroupDialog();
      if (v === 'contact') m.addContactDialog();
      if (v === 'me') m.myProfile();
    }, 20);
  });
  return d;
}

/** The state of the Vault at the bottom of the side: open (with Lock) or closed. */
function vaultBox() {
  const on = isOpen();
  return h('div.vstate', { class: on ? 'on' : '' }, icon(on ? 'lock-open' : 'lock'), h('div', h('b', t(on ? 'vault_open' : 'vault_closed')), h('small', t(on ? 'vault_open_t' : 'vault_closed_t'))),
    on ? h('sav-button', { size: 'sm', appearance: 'ghost', variant: 'neutral', onclick: () => lock() }, t('lock')) : null);
}

/**
 * frame(root, active): the home of the app (Chats, Archived, Contacts), as the home of the other apps of SavOffice: the bar on
 * top, the side menu (the big «New», the places with their counts, the state of the Vault) and the page, returned as main.
 * A chat opened has the screen of an editor instead (chats.js: the chats on the left, the panels on the right).
 */
/** The bar at the bottom on phones (SavOffice.bottomNav): the sections, Settings among them. */
export function bottomBar(active) {
  const HOME = window.SavOffice?.home, defs = sections();
  const b = HOME ? HOME.bar('savchats', defs) : { defs, max: 5 };
  return window.SavOffice?.bottomNav?.({ label: 'SavChats', current: active, max: b.max, items: b.defs.map((d) => ({ value: d.id, icon: d.icon, label: d.label, href: d.to, badge: d.id !== 'trash' && countOf(d.id) ? n99(countOf(d.id)) : null })) }) || null;
}
export function frame(root, active) {
  const badge = (k) => { const n = countOf(k); return n ? h('sav-badge', { slot: 'suffix', appearance: 'soft', variant: k === 'trash' ? 'neutral' : 'primary', pill: true }, n99(n)) : null; };
  const HOME = window.SavOffice?.home, defs = sections();
  const make = (d) => { const x = item(d.id, d.icon, d.label); x.toggleAttribute('current', d.id === active); const b = badge(d.id); if (b) x.append(b); return x; };
  const navItems = () => (HOME ? HOME.menu('savchats', defs, make, active) : defs.map(make));
  const menu = h('sav-menu', { label: 'SavChats', selectable: true }, navItems());
  menu.addEventListener('sav-select', (e) => { const d = defs.find((x) => x.id === e.detail.value); if (d) go(d.to); });
  let vb = vaultBox();
  const side = h('nav.hside', { 'aria-label': 'SavChats' }, newMenu(), menu, vb);
  const main = h('main.hmain');
  const bottom = () => bottomBar(active);
  let bar = bottom();
  const sbox = searchBox();
  put(root, h('div.home.chhome', h('header.htop', brand(), sbox, h('div.spacer'), userMenu()), h('div.hbody', side, main), credit(), bar));
  // the search of actions (⌘J): what the home makes, the search of the bar, the Vault (asked again when it locks or opens)
  const findHome = () => { const f = sbox.querySelector('sav-input'); f?.focus(); f?.select?.(); };
  const reg = () => commands(newCommands(), [t('search'), [['search', t('search_ph'), findHome, 'Mod+F'], vaultCommand()]], chatCommands());
  reg();
  const again = (vault) => {
    if (!side.isConnected) { removeEventListener('ch-change', onChange); removeEventListener('ch-lock', again); return; }
    if (vault) reg(); // (not at every message: the search of actions, open, would be filled again under the fingers)
    for (const [k] of PLACES) { const mi = menu.querySelector(`sav-menu-item[value="${k}"]`); mi?.querySelector('sav-badge')?.remove(); const b = badge(k); if (b) mi?.append(b); }
    const nv = vaultBox(); vb.replaceWith(nv); vb = nv;
    const nb = bottom(); if (bar && nb) { bar.replaceWith(nb); bar = nb; }
    titleCount();
  };
  const onChange = (e) => { if (['unread', 'msgs', 'convs', 'contacts', 'vault', 'all'].includes(e.detail)) again(e.detail === 'vault' || e.detail === 'all'); };
  addEventListener('ch-change', onChange);
  addEventListener('ch-lock', again);
  if (offHome) offHome();
  const off = () => { removeEventListener('savoffice-home', onHome); if (offHome === off) offHome = null; };
  const onHome = (e) => {
    if (!side.isConnected) { off(); return; }
    if (e.detail?.app !== 'savchats') return;
    menu.replaceChildren(...navItems());
    const nb = bottom(); if (bar && nb) { bar.replaceWith(nb); bar = nb; }
  };
  offHome = off;
  addEventListener('savoffice-home', onHome);
  return { main };
}

/** The unread messages in the title of the tab: «(3) SavChats». */
export function titleCount() {
  const n = unreadTotal();
  document.title = (n ? `(${n}) ` : '') + (document.title.replace(/^\(\d+\)\s*/, '') || 'SavChats');
}

/** The title of a page of the home with what goes on its right (as «My documents» in SavDocuments). */
export const head = (title, ...right) => h('div.hhead', h('h1', title), h('span.spacer'), right);
