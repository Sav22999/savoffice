/*
 * SavBooks — service worker. The shell is kept so the app opens without a connection: books of this browser can be
 * opened and changed offline (copies in IndexedDB, see store.js), and what was not saved waits for the network. The API is
 * never cached, except the pictures of the books (they never change).
 *   pages, scripts and styles: network first, the kept copy when offline · fonts and icons: kept copy first
 */
importScripts('../assets/savoffice/offline-sw.js'); // the last answers of the API, for when there is no connection (SavOfficeData)
const CACHE = 'savbooks-72';
const SHELL = ['./', 'manifest.webmanifest', 'icons/favicon.svg', 'icons/icon-192.png', '../assets/sav/sav.css', '../assets/brand/credit.css', '../assets/sav/sav.js', '../assets/savoffice/savoffice.js', '../assets/savoffice/skeleton.js', '../assets/savoffice/links.js', '../assets/savoffice/media.js', '../assets/savoffice/fonts.js', '../assets/savoffice/worldmap.js', '../assets/savoffice/undo.js', '../assets/savoffice/levels.js', '../assets/sav/maps/1.0.0/world.json', '../identity/identity.css?v=3', '../identity/identity.js?v=4',
    ...['account.js', 'actions.js', 'app.css', 'app.js', 'book.js', 'changelog.js', 'cfb.js', 'clean.js', 'doc.css', 'docx.js', 'editor.js', 'epub.js', 'files.js', 'fonts.css', 'fonts.js', 'hero.js', 'home.js', 'i18n.js', 'icons-lib.js', 'icons.js', 'inserts.js', 'marks.js', 'math.js', 'objects.js', 'odf.js', 'options.js', 'page.js', 'panels.js', 'pdf.js', 'plan.js', 'qr.js', 'reader.js', 'ruler.js', 'settings.js', 'shapes.js', 'share.js', 'shelf.js', 'store.js', 'sync.js', 'templates.js', 'thumbs.js', 'ui.js', 'version.js', 'write.js', 'zip.js'].map((f) => 'assets/' + f)];

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => Promise.allSettled(SHELL.map((u) => c.add(u)))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('savbooks-') && x !== CACHE && !x.endsWith('-img')).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (self.SavOfficeData?.handle(e)) return; // the API: network first, the kept answer when offline (../assets/savoffice/offline-sw.js)
    const u = new URL(e.request.url);
    if (e.request.method !== 'GET' || u.origin !== location.origin) return;
    // pictures of the documents never change (a new picture has a new id): kept for working offline
    if (u.pathname.includes('/api/') && u.searchParams.get('r') === 'img' && /^[a-f0-9]{24}$/.test(u.searchParams.get('id') || '')) {
        e.respondWith(caches.open(CACHE + '-img').then((c) => c.match(e.request).then((m) => m || fetch(e.request).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; }))));
        return;
    }
    if (u.pathname.includes('/api/')) return;
    const keep = (r) => {
        if (r.ok) {
            const c = r.clone();
            caches.open(CACHE).then((x) => x.put(e.request, c));
        }
        return r;
    };
    if (/\/(fonts|icons)\//.test(u.pathname)) {
        e.respondWith(caches.match(e.request).then((m) => m || fetch(e.request).then(keep)));
        return;
    }
    // no-cache: the scripts asked again to the server (a 304 when nothing changed), never a copy the browser keeps by its
    // own (the shared ones of /assets/ were kept a year, so a change there did not arrive: Firefox kept the old ones)
    e.respondWith((e.request.mode === 'navigate' ? fetch(e.request) : fetch(e.request, { cache: 'no-cache' })).then(keep).catch(() => caches.match(e.request, {ignoreSearch: true}).then((m) => m || (e.request.mode === 'navigate' ? caches.match('./') : Response.error()))));
});
