/*
 * SavPhotos — service worker. The shell is kept so the app opens at once; the photos and the API (../savdrive/api/)
 * always come from the network (nothing of an account is kept in the browser).
 *   pages, scripts and styles: network first, the kept copy when offline · icons: kept copy first
 */
importScripts('../assets/savoffice/offline-sw.js'); // the last answers of the API, for when there is no connection (SavOfficeData)
const CACHE = 'savphotos-120';
const SHELL = ['./', 'manifest.webmanifest', 'icons/favicon.svg', 'icons/icon-192.png', '../assets/sav/sav.css', '../assets/brand/credit.css', '../assets/sav/sav.js', '../assets/savoffice/savoffice.js', '../assets/savoffice/skeleton.js', '../assets/savoffice/decode.js', '../assets/savoffice/stuck.js', '../assets/savoffice/undo.js', '../assets/savoffice/slots.js', '../assets/savoffice/uppanel.js', '../assets/savoffice/uppanel.css', '../assets/savoffice/upask.js', '../assets/savoffice/keepver.js', '../assets/savoffice/versions.js', '../assets/savoffice/eta.js', '../assets/savoffice/downloads.js', '../assets/savoffice/mp4.js', '../assets/savoffice/tunes.js',
    '../assets/savoffice/photoedit.js', '../assets/savoffice/videoedit.js', '../assets/savoffice/ffmpeg.js', ...['account.js', 'albums.js', 'app.css', 'app.js', 'band.js', 'details.js', 'down.js', 'dupes.js', 'faces.js', 'grid.js', 'i18n.js', 'icons.js', 'library.js', 'map.js', 'match.js', 'memories.js', 'movie.js', 'moviemaker.js', 'options.js', 'people.js', 'places.js', 'share.js', 'store.js', 'ui.js', 'upload.js', 'vault.js', 'version.js', 'viewer.js', 'animals.js', 'cats.js', 'edit.js', 'pubadd.js'].map((f) => 'assets/' + f)];

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => Promise.allSettled(SHELL.map((u) => c.add(u)))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('savphotos-') && x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (self.SavOfficeData?.handle(e)) return; // the API: network first, the kept answer when offline (../assets/savoffice/offline-sw.js)
    const u = new URL(e.request.url);
    // only the shell of this app: the API, the photos and every other site go straight to the network
    if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/api/') || !(u.pathname.startsWith(new URL('./', location).pathname) || u.pathname.startsWith('/assets/'))) return;
    const keep = (r) => {
        if (r.ok) {
            const c = r.clone();
            caches.open(CACHE).then((x) => x.put(e.request, c));
        }
        return r;
    };
    // icons, the models of face recognition (vendor/, about 12 MB) and the maps (geo/): the kept copy first, they never change in place
    if (/\/icons\/|\/vendor\/|\/savoffice\/geo\//.test(u.pathname)) {
        e.respondWith(caches.match(e.request).then((m) => m || fetch(e.request).then(keep)));
        return;
    }
    // no-cache: the scripts asked again to the server (a 304 when nothing changed), never a copy the browser keeps by its
    // own (the shared ones of /assets/ were kept a year, so a change there did not arrive: Firefox kept the old ones)
    e.respondWith((e.request.mode === 'navigate' ? fetch(e.request) : fetch(e.request, { cache: 'no-cache' })).then(keep).catch(() => caches.match(e.request, {ignoreSearch: true}).then((m) => m || (e.request.mode === 'navigate' ? caches.match('./') : Response.error()))));
});
