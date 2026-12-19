/**
 * The frame of every page once signed in, as in the other apps of SavOffice: the bar at the top (brand, the pill search,
 * SavOffice, the account), the side with the big "New" menu, the places with their counts and the state of the Vault; then
 * the page. In SavChats the page has two panes: the list (chats or contacts) and what is open (a chat, a contact). On phones
 * the places are in the bar at the bottom (SavOffice.bottomNav) and one pane shows at a time.
 */
import { h, icon, item, put } from './ui.js';
import { t } from './i18n.js';
import { S, unreadTotal } from './store.js';
import { brand, credit, go, userMenu } from './account.js';
import { isOpen, lock } from './vault.js';

const PLACES = [['chats', 'message-circle', 'nav_chats', '#/'], ['archived', 'archive', 'nav_archived', '#/archived'], ['contacts', 'contact', 'nav_contacts', '#/contacts']];
/** The places of the side, in their own order: which are pinned and in which order is chosen in Settings (SavOffice.home). */
export const sections = () => PLACES.map(([id, ic, k, to]) => ({ id, icon: ic, label: t(k), to, keep: id === 'chats' || null }));
let offHome = null;
const n99 = (n) => (n > 999 ? '999+' : String(n));
const countOf = (k) => (k === 'chats' ? unreadTotal() : k === 'contacts' ? 0 : [...S.convs.values()].filter((c) => c.archived && S.unread.get(c.uid)).length);

/** The search of the bar: it filters the list while typing (event ch-search). */
function searchBox() {
  const s = h('sav-input', { type: 'search', placeholder: t('search_ph'), value: S.homeQ || '', clearable: true, pill: true, 'aria-label': t('search') }, icon('search', { slot: 'prefix' }));
  const set = () => { S.homeQ = String(s.value || ''); dispatchEvent(new CustomEvent('ch-search')); };
  s.addEventListener('input', set);
  s.addEventListener('sav-clear', () => { s.value = ''; set(); });
  addEventListener('keydown', function f(e) { if (!s.isConnected) { removeEventListener('keydown', f); return; } if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'f' && !document.querySelector('sav-dialog[open]')) { e.preventDefault(); s.focus(); } });
  return h('div.hsearch', s);
}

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
 * frame(root, active, list, view): active is one of PLACES; list the left pane, view the right one (null: nothing open).
 * o.open: on phones the view is shown instead of the list. Returns {list, view} (the two panes, to fill again).
 */
export function frame(root, active, listPane, viewPane, o = {}) {
  const badge = (k) => { const n = countOf(k); return n ? h('sav-badge', { slot: 'suffix', appearance: 'soft', variant: 'primary', pill: true }, n99(n)) : null; };
  const HOME = window.SavOffice?.home, defs = sections();
  const make = (d) => { const x = item(d.id, d.icon, d.label); x.toggleAttribute('current', d.id === active); const b = badge(d.id); if (b) x.append(b); return x; };
  const navItems = () => (HOME ? HOME.menu('savchats', defs, make, active) : defs.map(make));
  const menu = h('sav-menu.dnav', { label: 'SavChats', selectable: true }, navItems());
  menu.addEventListener('sav-select', (e) => { const d = defs.find((x) => x.id === e.detail.value); if (d) go(d.to); });
  let vb = vaultBox();
  const side = h('nav.hside', { 'aria-label': 'SavChats' }, newMenu(), menu, vb);
  const list = h('section.cpane', listPane), view = h('section.cview', viewPane);
  const body = h('div.hbody.chbody', { class: o.open ? 'opened' : '' }, side, list, view);
  const bottom = () => {
    if (o.open) return null; // a chat open on a phone: the whole height for it
    const b = HOME ? HOME.bar('savchats', defs) : { defs, max: 5 };
    return window.SavOffice?.bottomNav?.({ label: 'SavChats', current: active, max: b.max, items: b.defs.map((d) => ({ value: d.id, icon: d.icon, label: d.label, href: d.to, badge: countOf(d.id) ? n99(countOf(d.id)) : null })) }) || null;
  };
  let bar = bottom();
  put(root, h('div.home.chhome', { class: o.open ? 'opened' : '' }, h('header.htop', brand(), searchBox(), h('div.spacer'), userMenu()), body, o.open ? null : credit(), bar));
  const again = () => {
    if (!side.isConnected) { removeEventListener('ch-change', onChange); removeEventListener('ch-lock', again); return; }
    for (const [k] of PLACES) { const mi = menu.querySelector(`sav-menu-item[value="${k}"]`); mi?.querySelector('sav-badge')?.remove(); const b = badge(k); if (b) mi?.append(b); }
    const nv = vaultBox(); vb.replaceWith(nv); vb = nv;
    const nb = bottom(); if (bar && nb) { bar.replaceWith(nb); bar = nb; }
    const n = unreadTotal();
    document.title = (n ? `(${n}) ` : '') + (document.title.replace(/^\(\d+\)\s*/, '') || 'SavChats');
  };
  const onChange = (e) => { if (['unread', 'msgs', 'convs', 'vault', 'all'].includes(e.detail)) again(); };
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
  return { list, view };
}

/** The title of a pane with what goes on its right. */
export const head = (title, ...right) => h('div.dhead', h('h1', title), h('span.spacer'), right);
