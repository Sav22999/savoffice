/*
 * SavConverter — service worker. The shell is kept (the app opens quickly, installs as an app and opens offline), with the
 * pages where documents and presentations are converted (render/). Every answer of the API to a GET is kept by
 * ../assets/savoffice/offline-sw.js (network first).
 *   pages, scripts and styles: network first, the kept copy when offline · icons: kept copy first
 * The engine of videos and sounds (vendor/ffmpeg/ffmpeg-core.wasm, 32 MB) is not kept here: assets/engines/media.js keeps it
 * in a cache of its own (savconverter-ffmpeg-<version>), downloaded only when it is needed, and Settings can remove it.
 * The models of the OCR (vendor/tesseract/lang/) are not kept here either: Tesseract.js keeps them in IndexedDB.
 * The files opened from the device (installed app, manifest.webmanifest file_handlers) are a navigation like any other.
 */
importScripts('../assets/savoffice/offline-sw.js');
const CACHE = 'savconverter-26';
const SHELL = ['./', 'manifest.webmanifest', 'icons/favicon.svg', 'icons/icon-192.png', '../assets/sav/sav.css', '../assets/brand/credit.css', '../assets/sav/sav.js', '../assets/savoffice/savoffice.js', '../assets/savoffice/skeleton.js', '../assets/savoffice/uppanel.js', '../assets/savoffice/uppanel.css', '../assets/savoffice/upask.js', '../assets/savoffice/slots.js', '../assets/savoffice/eta.js', '../assets/savoffice/downloads.js', '../identity/identity.css?v=3', '../identity/identity.js?v=4',
  'render/doc.html', 'render/doc.js', 'render/slides.html', 'render/slides.js',
  'vendor/ffmpeg/index.js', 'vendor/ffmpeg/classes.js', 'vendor/ffmpeg/const.js', 'vendor/ffmpeg/errors.js', 'vendor/ffmpeg/types.js', 'vendor/ffmpeg/utils.js', 'vendor/ffmpeg/worker.js', 'vendor/ffmpeg/ffmpeg-core.js',
  'vendor/tesseract/tesseract.esm.min.js', 'vendor/tesseract/worker.min.js',
  ...['account.js', 'app.css', 'app.js', 'changelog.js', 'convert.js', 'drive.js', 'files.js', 'formats.js', 'history.js', 'i18n.js', 'icons.js', 'options.js', 'runner.js', 'shell.js', 'store.js', 'support.js', 'ui.js', 'upload.js', 'version.js', 'engines/apps.js', 'engines/calendar.js', 'engines/contacts.js', 'engines/data.js', 'engines/image.js', 'engines/media.js', 'engines/ocr.js', 'engines/pdf.js', 'engines/run.js', 'engines/subs.js', 'tools.js'].map((f) => 'assets/' + f)];

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => Promise.allSettled(SHELL.map((u) => c.add(u)))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => /^savconverter-\d+$/.test(x) && x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (self.SavOfficeData?.handle(e)) return; // the API: network first, the kept answer when offline
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/api/') || u.pathname.endsWith('.wasm') || u.pathname.endsWith('.traineddata.gz')) return;
  const keep = (r) => { if (r.ok && r.type === 'basic') { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); } return r; };
  if (/\/icons\//.test(u.pathname)) { e.respondWith(caches.match(e.request).then((m) => m || fetch(e.request).then(keep))); return; }
  // no-cache: the scripts asked again to the server (a 304 when nothing changed), never a copy the browser keeps by its own
  e.respondWith((e.request.mode === 'navigate' ? fetch(e.request) : fetch(e.request, { cache: 'no-cache' })).then(keep).catch(() => caches.match(e.request, { ignoreSearch: true }).then((m) => m || (e.request.mode === 'navigate' ? caches.match('./') : Response.error()))));
});
