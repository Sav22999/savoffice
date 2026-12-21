/*
 * SavTrackers — service worker. Only the shell is kept (the app opens quickly and installs as an app); the API is never
 * cached, because balances must always be fresh.
 *   pages, scripts and styles: network first, the kept copy when offline · icons: kept copy first
 */
importScripts('../assets/savoffice/offline-sw.js'); // the last answers of the API, for when there is no connection (SavOfficeData)
const CACHE = 'savtrackers-23';
const SHELL = ['./', 'manifest.webmanifest', 'icons/favicon.svg', 'icons/icon-192.png', '../assets/sav/sav.css', '../assets/brand/credit.css', '../assets/sav/sav.js', '../assets/savoffice/savoffice.js', '../assets/savoffice/skeleton.js', '../assets/savoffice/offline-keep.js', '../assets/savoffice/offline-queue.js', '../identity/identity.css?v=3', '../identity/identity.js?v=4', '../assets/savoffice/geo/world-50m.json', '../assets/savoffice/geo/cities.json',
  '../assets/savoffice/media.js', '../assets/savoffice/report.js', ...['account.js', 'app.css', 'app.js', 'apps.js', 'backup.js', 'changelog.js', 'cook.js', 'fields.js', 'gpx.js', 'hero.js', 'home.js', 'i18n.js', 'icons.js', 'item.js', 'kitchen.js', 'map.js', 'office.js', 'options.js', 'schema.js', 'shop.js', 'store.js', 'templates.js', 'tracker.js', 'ui.js', 'version.js', 'views.js'].map((f) => 'assets/' + f)];

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => Promise.allSettled(SHELL.map((u) => c.add(u)))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('savtrackers-') && x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (self.SavOfficeData?.handle(e)) return; // the API: network first, the kept answer when offline (../assets/savoffice/offline-sw.js)
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/api/')) return;
  const keep = (r) => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); } return r; };
  if (/\/icons\//.test(u.pathname)) { e.respondWith(caches.match(e.request).then((m) => m || fetch(e.request).then(keep))); return; }
  // no-cache: the scripts asked again to the server (a 304 when nothing changed), never a copy the browser keeps by its
    // own (the shared ones of /assets/ were kept a year, so a change there did not arrive: Firefox kept the old ones)
    e.respondWith((e.request.mode === 'navigate' ? fetch(e.request) : fetch(e.request, { cache: 'no-cache' })).then(keep).catch(() => caches.match(e.request, { ignoreSearch: true }).then((m) => m || (e.request.mode === 'navigate' ? caches.match('./') : Response.error()))));
});
