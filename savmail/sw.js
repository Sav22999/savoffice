/*
 * SavMail — service worker. Only the shell is kept (the app opens quickly and installs as an app); the API is never
 * cached: mail is always read fresh from the mail servers, and nothing of it is ever written on the device.
 *   pages, scripts and styles: network first, the kept copy when offline · icons and typefaces: kept copy first
 */
importScripts('../assets/savoffice/offline-sw.js'); // the last answers of the API, for when there is no connection (SavOfficeData)
const CACHE = 'savmail-74';
const SHELL = ['./', 'manifest.webmanifest', 'icons/favicon.svg', 'icons/icon-192.png', '../assets/sav/sav.css', '../assets/brand/credit.css', '../assets/sav/sav.js', '../assets/savoffice/savoffice.js', '../assets/savoffice/skeleton.js', '../assets/savoffice/downloads.js', '../assets/savoffice/uppanel.js', '../assets/savoffice/uppanel.css', '../assets/savoffice/eta.js', '../identity/identity.css?v=3', '../identity/identity.js?v=4', '../savdrive/assets/vaultcore.js', '../savdrive/assets/vaultui.js', '../savdrive/assets/vaultkeys.js', '../assets/savoffice/decode.js', '../assets/savoffice/preview.js', '../assets/savoffice/foreign.js', '../assets/savoffice/appfiles.js', '../assets/savoffice/preview.css', '../assets/savoffice/pdfview.js', '../savdrive/assets/office.js', '../savdrive/assets/zip.js',
  ...['account.js', 'addresses.js', 'app.css', 'app.js', 'changelog.js', 'compose.js', 'down.js', 'drivevault.js', 'hero.js', 'i18n.js', 'icons.js', 'mail.js', 'office.js', 'options.js', 'shell.js', 'store.js', 'ui.js', 'vault.js', 'version.js'].map((f) => 'assets/' + f)];

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => Promise.allSettled(SHELL.map((u) => c.add(u)))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('savmail-') && x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (self.SavOfficeData?.handle(e)) return; // the API: network first, the kept answer when offline (../assets/savoffice/offline-sw.js)
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/api/')) return;
  const keep = (r) => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); } return r; };
  if (/\/(icons|fonts)\//.test(u.pathname)) { e.respondWith(caches.match(e.request).then((m) => m || fetch(e.request).then(keep))); return; }
  // no-cache: the scripts asked again to the server (a 304 when nothing changed), never a copy the browser keeps by its
    // own (the shared ones of /assets/ were kept a year, so a change there did not arrive: Firefox kept the old ones)
    e.respondWith((e.request.mode === 'navigate' ? fetch(e.request) : fetch(e.request, { cache: 'no-cache' })).then(keep).catch(() => caches.match(e.request, { ignoreSearch: true }).then((m) => m || (e.request.mode === 'navigate' ? caches.match('./') : Response.error()))));
});
