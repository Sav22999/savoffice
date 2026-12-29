/*
 * SavPdfs — service worker. The shell is kept (the app opens quickly, installs as an app and opens offline), with pdf.js
 * (vendor/): a PDF kept on this device (IndexedDB, assets/offline.js) opens without a connection too. Every answer of the
 * API to a GET is kept by ../assets/savoffice/offline-sw.js (network first).
 *   pages, scripts and styles: network first, the kept copy when offline · icons: kept copy first
 * The PDFs opened from the files of the device (installed app, manifest.webmanifest file_handlers) are a navigation like any other.
 */
importScripts('../assets/savoffice/offline-sw.js?v=2');
const CACHE = 'savpdfs-84';
const SHELL = ['./', 'manifest.webmanifest', 'icons/favicon.svg', 'icons/icon-192.png', '../assets/sav/sav.css', '../assets/brand/credit.css', '../assets/sav/sav.js', '../assets/savoffice/boot.js', '../assets/savoffice/savoffice.js', '../assets/savoffice/skeleton.js', '../assets/savoffice/links.js', '../assets/savoffice/media.js', '../assets/savoffice/scan.js', '../assets/savoffice/fonts.js', '../assets/savoffice/uppanel.js', '../assets/savoffice/uppanel.css', '../assets/savoffice/upask.js', '../assets/savoffice/slots.js', '../assets/savoffice/eta.js', '../identity/identity.css?v=5', '../identity/identity.js?v=6',
  'vendor/pdf.min.mjs', 'vendor/pdf.worker.min.mjs', 'vendor/pdf-lib.min.js', 'vendor/fontkit.umd.min.js',
  ...['account.js', 'app.css', 'app.js', 'bars.js', 'changelog.js', 'crypt.js', 'drive.js', 'edit.js', 'engine.js', 'files.js', 'forms.js', 'hero.js', 'home.js', 'i18n.js', 'icons.js', 'mini.js', 'notes.js', 'offline.js', 'options.js', 'rc4.js', 'shell.js', 'store.js', 'tools.js', 'ui.js', 'upload.js', 'version.js', 'viewer.js', 'zip.js'].map((f) => 'assets/' + f)];

self.addEventListener('install', (e) => e.waitUntil(self.SavOfficeData.fill(CACHE, SHELL).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('savpdfs-') && x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (self.SavOfficeData?.handle(e)) return; // the API: network first, the kept answer when offline
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/api/')) return;
  const keep = (r) => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); } return r; };
  if (/\/icons\//.test(u.pathname)) { e.respondWith(caches.match(e.request).then((m) => m || fetch(e.request).then(keep))); return; }
  // no-cache: the scripts asked again to the server (a 304 when nothing changed), never a copy the browser keeps by its own
  e.respondWith((e.request.mode === 'navigate' ? fetch(e.request) : fetch(e.request, { cache: 'no-cache' })).then(keep).catch(() => caches.match(e.request, { ignoreSearch: true }).then((m) => m || (e.request.mode === 'navigate' ? caches.match('./') : Response.error()))));
});
