/** SavPhotos — the app: start and addresses. No other module imports this one. */
import { btn, empty, errText, fail, h, primary, put, toast } from './ui.js';
import { registerIcons } from './icons.js';
import { getLang, setLang, t } from './i18n.js';
import { S, api } from './store.js';
import { applyTheme, brand, commands, credit, driveWaiting, land, langButton, setUser, unverified, userMenu, waiting } from './account.js';
import { CHANGES, VERSION } from './version.js';
import { stuck } from '../../assets/savoffice/stuck.js';
import { undoKeys, undoSetup } from '../../assets/savoffice/undo.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';
stuck('.dhead'); // the head of the page, stuck below the top bar: a light shadow while the page scrolls under it

const root = document.getElementById('app');
let leave = null, turn = 0;

async function boot() {
  registerIcons();
  setLang(getLang());
  applyTheme();
  // undo (../../assets/savoffice/undo.js): the messages of this app, and ⌘/Ctrl+Z while the photos or the albums are on screen
  undoSetup({ toast, fail });
  undoKeys(() => !!document.querySelector('.photos:not(.picking) .dhead') && !document.querySelector('sav-dialog[open], sav-drawer[open]'));
  put(root, h('div', { style: 'padding:0 1rem' }, skeleton('cards'))); // while the account is asked: the shape of the photos, not an empty page
  try {
    S.config = await api('auth.config');
    if (S.config.installed) {
      const me = await api('auth.me');
      if (me.user) {
        setUser(me.user, me.csrf);
        if (me.user.verified && me.user.activated) S.photos = await api('photos.me');
        applyTheme();
      }
    }
  } catch (e) {
    S.config = S.config?.installed ? S.config : { installed: false, down: true };
    if (e.code !== 'network') console.error(e);
  }
  addEventListener('hashchange', route);
  // the right click says "Refresh" (as in SavDrive): the page's contents are read again, the page itself is not reloaded
  window.SavOffice?.context?.refresh?.(() => route());
  route();
  // faces never looked at (face recognition, on unless turned off): looked at in this browser a little after the start
  if (S.photos?.allowed) setTimeout(() => import('./faces.js').then((m) => m.kickFaces()).catch(() => {}), 5000);
  // the animals after the faces have started (the same TensorFlow.js, the GPU shared)
  if (S.photos?.allowed) setTimeout(() => import('./animals.js').then((m) => m.kickAnimals()).catch(() => {}), 9000);
  // the kinds of photo after them (the same TensorFlow.js)
  if (S.photos?.allowed) setTimeout(() => import('./cats.js').then((m) => m.kickCats()).catch(() => {}), 15000);
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}

async function route() {
  const [, a = '', b = ''] = location.hash.split('/'), n = ++turn;
  leave?.();
  leave = null;
  commands();
  document.querySelectorAll('sav-dialog:not(.keep)').forEach((d) => d.hide?.());
  document.querySelector('.viewer')?.close?.();
  try {
    document.title = 'SavPhotos';
    if (a === 'a' && b) { const { publicAlbum } = await import('./albums.js'); return await publicAlbum(root, b); }
    if (a === 'changelog') return changelog();
    if (!S.config.installed) return put(root, h('div.wait', empty('cloud-off', t(S.config.down ? 'err_network' : 'not_ready'), '', btn(t('retry'), { onclick: () => location.reload() }))));
    if (!S.user) return land(root);
    if (!S.user.verified) return unverified(root);
    if (!S.user.activated) return driveWaiting(root);
    if (!S.photos) S.photos = await api('photos.me');
    if (!S.photos.allowed) return waiting(root);
    let x;
    if (a === 'settings') { const { settingsScreen } = await import('./options.js'); return settingsScreen(root, b); }
    // the administration of SavPhotos is in SavOffice Admin (../admin/settings/): the menu item and old links go there
    if (a === 'admin' && S.user.master) { location.replace(`../admin/settings/${getLang() === 'it' ? '?lang=it' : ''}#/savphotos`); return; }
    const { library } = await import('./library.js');
    if (a === 'albums') { const { albumList } = await import('./albums.js'); x = await albumList(root); }
    else if (a === 'memories') { const { memoriesPage } = await import('./memories.js'); x = await memoriesPage(root); }
    else if (a === 'memory' && b) x = await library(root, 'memory', location.hash.slice('#/memory/'.length));
    else if (a === 'people') { const { peoplePage } = await import('./people.js'); x = await peoplePage(root); }
    else if (a === 'person' && b) x = await library(root, 'person', b);
    else if (a === 'animals') { const { animalsPage } = await import('./animals.js'); x = await animalsPage(root); }
    else if (a === 'animal' && b) x = await library(root, 'animal', b);
    else if (a === 'cats') { const { catsPage } = await import('./cats.js'); x = await catsPage(root); }
    else if (a === 'cat' && b) x = await library(root, 'cat', b);
    else if (a === 'together' && b) x = await library(root, 'together', b);
    else if (a === 'places') { const { placesPage } = await import('./places.js'); x = await placesPage(root, b); }
    else if (a === 'place' && b) x = await library(root, 'place', location.hash.slice('#/place/'.length));
    else if (a === 'area' && b) x = await library(root, 'area', b);
    else if (a === 'duplicates') { const { dupesPage } = await import('./dupes.js'); x = await dupesPage(root); }
    else if (a === 'album' && b) x = await library(root, 'album', b);
    else if (a === 'vault') { const { vaultPage } = await import('./vault.js'); x = await vaultPage(root); }
    else if (a === 'valbum' && b) { const { vaultAlbumPage } = await import('./vault.js'); x = await vaultAlbumPage(root, b); }
    else if (a === 'pick' && b) x = await library(root, 'pick', b);
    else if (a === 'favorites') x = await library(root, 'fav');
    else if (a === 'videos') x = await library(root, 'video');
    else if (a === 'search' && b) x = await library(root, 'search', location.hash.slice('#/search/'.length));
    else if (a === 'photo' && b) x = await library(root, 'all', null, { open: decodeURIComponent(b) });
    else x = await library(root, 'all');
    if (n === turn) leave = x; else x?.();
  } catch (e) {
    if (n !== turn) return;
    if (!e.code) console.error(e);
    if (e.code === 'photos_off') { S.photos = { allowed: false }; return waiting(root); }
    if (e.code === 'not_activated') { if (S.user) S.user.activated = false; return driveWaiting(root); }
    if (e.code === 'unauthenticated') { S.user = null; S.photos = null; return land(root); }
    put(root, h('div.wait', empty('cloud-off', errText(e), '', h('div.prow', primary(t('home'), { href: '#/' }), btn(t('retry'), { onclick: () => route() })))));
  }
}

function changelog() {
  const it = getLang() === 'it', day = (d) => new Date(d + 'T12:00:00').toLocaleDateString((getLang() === 'it' ? 'it-IT' : 'en-GB'), { day: 'numeric', month: 'long', year: 'numeric' });
  put(root, h('div.home.setp', h('header.htop', brand(S.user ? '#/' : '#/welcome'), h('div.spacer'), S.user ? userMenu() : langButton()),
    h('main.smain.chlog', h('div.shd', h('h1', t('changelog'))), h('p.muted', t('changelog_t', { v: VERSION })),
      h('div.vlist', CHANGES.map((c) => h('section.vcard', h('div.vhead', h('sav-badge', { variant: c.v === VERSION ? 'primary' : 'neutral', appearance: 'soft', pill: true }, 'v' + c.v), c.v === VERSION ? h('small.vnow', t('current_v')) : null, h('span.grow'), h('time', { datetime: c.date }, day(c.date))), h('ul', c.items.map((x) => h('li', x[it ? 1 : 0]))))))), credit()));
  document.title = t('changelog') + ' – SavPhotos';
}

boot();
