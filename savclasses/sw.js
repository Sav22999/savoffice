/*
 * SavClasses — service worker. The shell is kept (the app opens quickly, installs as an app and opens offline).
 * Every answer of the API to a GET in JSON is kept by ../assets/savoffice/offline-sw.js (network first): the classes,
 * the stream and the work last seen can be read without a connection; posting and handing in need the network. The
 * files of the classes are not kept here. Signing out deletes what is kept.
 *   pages, scripts and styles: network first, the kept copy when offline · icons: kept copy first
 */
importScripts('../assets/savoffice/offline-sw.js');
const CACHE = 'savclasses-29';
const SHELL = ['./', 'manifest.webmanifest', 'icons/favicon.svg', 'icons/icon-192.png', '../assets/sav/sav.css', '../assets/brand/credit.css', '../assets/sav/sav.js', '../assets/savoffice/savoffice.js', '../assets/savoffice/skeleton.js', '../identity/identity.css?v=3', '../identity/identity.js?v=4',
  ...['account.js', 'app.css', 'app.js', 'changelog.js', 'files.js', 'home.js', 'i18n.js', 'icons.js', 'klass.js', 'live.js', 'look.js', 'options.js', 'post.js', 'shell.js', 'space.js', 'store.js', 'todo.js', 'ui.js', 'version.js', 'work.js', 'zip.js'].map((f) => 'assets/' + f)];

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => Promise.allSettled(SHELL.map((u) => c.add(u)))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => /^savclasses-\d+$/.test(x) && x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (u.pathname.includes('/api/') && u.searchParams.get('r') === 'cls.file') return; // the files of the classes: always from the server
  if (self.SavOfficeData?.handle(e)) return; // the API: network first, the kept answer when offline
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/api/')) return;
  const keep = (r) => { if (r.ok && r.type === 'basic') { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); } return r; };
  if (/\/icons\//.test(u.pathname)) { e.respondWith(caches.match(e.request).then((m) => m || fetch(e.request).then(keep))); return; }
  // no-cache: the scripts asked again to the server (a 304 when nothing changed), never a copy the browser keeps by its own
  e.respondWith((e.request.mode === 'navigate' ? fetch(e.request) : fetch(e.request, { cache: 'no-cache' })).then(keep).catch(() => caches.match(e.request, { ignoreSearch: true }).then((m) => m || (e.request.mode === 'navigate' ? caches.match('./') : Response.error()))));
});
