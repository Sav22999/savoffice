/**
 * The frame of every page once signed in, as in SavPdfs, SavDrive and the other apps of SavOffice: the bar at the top
 * (brand, the pill search, SavOffice, the account), the side with the big "New" menu and the places with their counts; the
 * page in the middle and the footer. On phones and tablets the places are in the bar at the bottom (SavOffice.bottomNav)
 * and the side becomes a row with "New". A guest (no account) has the compressor alone, under a bar with «Sign in».
 */
import { h, icon, inApp, item, put } from './ui.js';
import { getLang, t } from './i18n.js';
import { S } from './store.js';
import { appsButton, brand, credit, go, langButton, userMenu } from './account.js';
import { pickDevice, pickDrive, pickFolder } from './files.js';

const PLACES = [['compress', 'shrink', 'nav_compress', '#/'], ['recent', 'clock', 'nav_recent', '#/recent'], ['history', 'history', 'nav_history', '#/history'], ['pdf', 'file-type', 'nav_pdfs', '#/history/pdf'], ['image', 'image', 'nav_images', '#/history/image'], ['video', 'film', 'nav_videos', '#/history/video'], ['audio', 'audio-lines', 'nav_audio', '#/history/audio'], ['document', 'file-text', 'nav_documents', '#/history/document']];
/** The places of the side, in their own order: which are pinned and in which order is chosen in Settings (SavOffice.home). */
export const sections = () => PLACES.map(([id, ic, k, to]) => ({ id, icon: ic, label: t(k), to, keep: id === 'compress' || null, off: id === 'recent' || null })); // Recent unpinned until chosen, as in every app but SavDrive
let offHome = null; // the listener of the frame on screen (savoffice-home): one at a time
const COUNT = { history: 'all', pdf: 'pdf', image: 'image', video: 'video', audio: 'audio', document: 'document' };
/** As in SavDocuments: 5,1 MB di 524 MB */
const size = (n) => (n < 1048576 ? `${Math.round(n / 1024)} KB` : n < 1073741824 ? `${(n / 1048576).toFixed(n < 10485760 ? 1 : 0)} MB` : `${(n / 1073741824).toFixed(1)} GB`).replace('.', getLang() === 'it' ? ',' : '.');
const n99 = (n) => (n > 999 ? '999+' : String(n));

/** The search of the bar, as in the other apps: it filters the list of the page while typing (event cp-search). */
function searchBox() {
  const s = h('sav-input', { type: 'search', placeholder: t('search_ph'), value: S.homeQ || '', clearable: true, pill: true, 'aria-label': t('search') }, icon('search', { slot: 'prefix' }));
  const set = () => { S.homeQ = String(s.value || ''); dispatchEvent(new CustomEvent('cp-search')); };
  s.addEventListener('input', set);
  s.addEventListener('sav-clear', () => { s.value = ''; set(); });
  return h('div.hsearch', s);
}

/** The big button on top of the side: where the files to compress come from, as «New» in SavPdfs. */
export function newMenu() {
  const trig = h('sav-button', { variant: 'primary', appearance: 'solid', icon: 'plus', size: 'lg', block: true, slot: 'trigger', class: 'newb' }, t('new'));
  const d = h('sav-dropdown.newd', { placement: 'bottom-start', 'sheet-on-mobile': true, label: t('new') }, trig,
    item('device', 'file-up', t('open_device')), item('folder', 'folder-up', t('open_folder')), item('drive', 'hard-drive', t('open_drive')),
    inApp() ? [h('sav-divider'), item('tools', 'arrow-right', t('tl_all'))] : null);
  d.addEventListener('sav-select', (e) => { const v = String(e.detail.value); setTimeout(() => { if (v === 'tools') return import('./tools.js').then((m) => m.toolsDialog()); const r = v === 'device' ? pickDevice() : v === 'folder' ? pickFolder() : pickDrive(); r?.catch?.(() => {}); }, 20); });
  return d;
}

/** frame(root, active, ...content): active is one of PLACES. Returns the <main>. */
export function frame(root, active, ...content) {
  // a guest (no account, SavOffice.guest): only the compressor; no places, no space; SavOffice and «Sign in» in the bar
  if (!S.user) {
    const main = h('main.hmain', content);
    put(root, h('div.home.guest', h('header.htop', brand('#/welcome'), h('div.spacer'), langButton(), appsButton(), h('sav-button', { appearance: 'outline', variant: 'neutral', href: '#/signin' }, t('sign_in'))), h('div.hbody', main), credit()));
    return main;
  }
  const badge = (k) => { const n = COUNT[k] ? S.counts[COUNT[k]] || 0 : 0; return n ? h('sav-badge', { slot: 'suffix', appearance: 'soft', variant: 'neutral', pill: true }, n99(n)) : null; };
  const HOME = window.SavOffice?.home, defs = sections();
  const make = (d) => {
    const x = item(d.id, d.icon, d.label);
    x.toggleAttribute('current', d.id === active);
    const b = badge(d.id);
    if (b) x.append(b);
    return x;
  };
  const navItems = () => (HOME ? HOME.menu('savcompresser', defs, make, active) : defs.map(make));
  const menu = h('sav-menu.dnav', { label: 'SavCompresser', selectable: true }, navItems());
  menu.addEventListener('sav-select', (e) => { const d = defs.find((x) => x.id === e.detail.value); if (d) go(d.to); });
  // the space of SavOffice, as in SavDocuments: one for every app, the space of SavDrive (where the results can go)
  const quota = () => {
    const sp = S.space;
    if (!sp?.quota) return null;
    const pct = sp.unlimited ? 0 : Math.min(100, (sp.used / sp.quota) * 100);
    return h('div.quota', h('sav-progress-bar', { value: pct, style: '--height:6px', label: t('space') }), h('small', t('space_used', { a: size(sp.used), b: sp.unlimited ? '∞' : size(sp.quota) })));
  };
  let q = quota();
  const side = h('nav.hside', { 'aria-label': 'SavCompresser' }, newMenu(), menu, q);
  const main = h('main.hmain', content);
  // phones and tablets: the pinned places in the bar at the bottom, as in every app of SavOffice; the others under "More"
  const bottom = () => {
    const b = HOME ? HOME.bar('savcompresser', defs) : { defs, max: 5 };
    return window.SavOffice?.bottomNav?.({ label: 'SavCompresser', current: active, max: b.max, items: b.defs.map((d) => ({ value: d.id, icon: d.icon, label: d.label, href: d.to, badge: !COUNT[d.id] || !S.counts[COUNT[d.id]] ? null : n99(S.counts[COUNT[d.id]]) })) }) || null;
  };
  let bar = bottom();
  put(root, h('div.home', h('header.htop', brand(), searchBox(), h('div.spacer'), userMenu()), h('div.hbody', side, main), credit(), bar));
  // the side follows the counts while the page stays
  const again = () => {
    if (!side.isConnected) { removeEventListener('cp-counts', again); return; }
    const nq = quota();
    if (q) q.replaceWith(nq || ''); else if (nq) side.append(nq);
    q = nq;
    for (const [k] of PLACES) { const mi = menu.querySelector(`sav-menu-item[value="${k}"]`); mi?.querySelector('sav-badge')?.remove(); const b = badge(k); if (b) mi?.append(b); }
    // phones and tablets: the bar at the bottom carries the counts too
    const nb = bottom(); if (bar && nb) { bar.replaceWith(nb); bar = nb; }
  };
  addEventListener('cp-counts', again);
  // the places pinned, or their order, chosen again (here, in another tab, from the account): the menus drawn again
  if (offHome) offHome();
  const off = () => { removeEventListener('savoffice-home', onHome); if (offHome === off) offHome = null; };
  const onHome = (e) => {
    if (!side.isConnected) { off(); return; }
    if (e.detail?.app !== 'savcompresser') return;
    menu.replaceChildren(...navItems());
    const nb = bottom(); if (bar && nb) { bar.replaceWith(nb); bar = nb; }
  };
  offHome = off;
  addEventListener('savoffice-home', onHome);
  return main;
}

/** The title of a page with what goes on its right. */
export const head = (title, ...right) => h('div.dhead', h('h1', title), h('span.spacer'), right);
