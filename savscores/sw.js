/*
 * SavScores — service worker. Only the shell is kept (the app opens quickly and installs as an app); the API is never
 * cached, because scores must always be fresh.
 *   pages, scripts and styles: network first, the kept copy when offline · icons and typefaces: kept copy first
 */
importScripts('../assets/savoffice/offline-sw.js'); // the last answers of the API, for when there is no connection (SavOfficeData)
const CACHE = 'savscores-47', SOUNDS = 'savscoressounds-1'; // SOUNDS: the recorded instruments, kept through the updates (sounds/1/)
const SHELL = ['./', 'manifest.webmanifest', 'icons/favicon.svg', 'icons/icon-192.png', '../assets/sav/sav.css', '../assets/brand/credit.css', '../assets/sav/sav.js', '../assets/savoffice/savoffice.js', '../assets/savoffice/offline-keep.js', '../assets/savoffice/offline-queue.js', '../identity/identity.css?v=4', '../identity/identity.js?v=5',
  '../assets/savoffice/links.js', '../assets/savoffice/media.js', '../assets/savoffice/undo.js',
  ...['account.js', 'app.css', 'app.js', 'catalog.js', 'changelog.js', 'edit.js', 'editor.js', 'embed.js', 'engrave.js', 'files.js', 'glyphs.js', 'hero.js', 'home.js', 'i18n.js', 'icons.js', 'midi.js', 'model.js', 'musicons.js', 'musicxml.js', 'office.js', 'options.js', 'panels.js', 'pdf.js', 'play.js', 'render.js', 'share.js', 'comments.js', 'skel.js', 'sounds.js', 'modelled.js', 'timbres.js', 'store.js', 'ui.js', 'version.js', 'zip.js'].map((f) => 'assets/' + f)];

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => Promise.allSettled(SHELL.map((u) => c.add(u)))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('savscores-') && x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (self.SavOfficeData?.handle(e)) return; // the API: network first, the kept answer when offline (../assets/savoffice/offline-sw.js)
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/api/')) return;
  // a recorded instrument never changes under its name: kept the first time it plays, then it also plays offline
  if (u.pathname.includes('/sounds/1/')) { e.respondWith(caches.open(SOUNDS).then((c) => c.match(e.request).then((m) => m || fetch(e.request).then((r) => { if (r.status === 200) c.put(e.request, r.clone()); return r; })))); return; }
  const keep = (r) => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); } return r; };
  if (/\/(icons|fonts)\//.test(u.pathname)) { e.respondWith(caches.match(e.request).then((m) => m || fetch(e.request).then(keep))); return; }
  // no-cache: the scripts asked again to the server (a 304 when nothing changed), never a copy the browser keeps by its
    // own (the shared ones of /assets/ were kept a year, so a change there did not arrive: Firefox kept the old ones)
    e.respondWith((e.request.mode === 'navigate' ? fetch(e.request) : fetch(e.request, { cache: 'no-cache' })).then(keep).catch(() => caches.match(e.request, { ignoreSearch: true }).then((m) => m || (e.request.mode === 'navigate' ? caches.match('./') : Response.error()))));
});
