/*
 * SavChats — service worker. The shell is kept (the app opens quickly, installs as an app, opens without a connection).
 * The answers of the API to a GET are kept by ../assets/savoffice/offline-sw.js (network first): the archive of ch.init
 * and the messages of ch.msgs as the server keeps them (encrypted), and the state of the Vault of SavDrive, so the chats
 * can be read without a connection once the Vault is open. Nothing kept here can be read without the PIN; signing out
 * deletes it. New messages (ch.poll) are asked with a POST: never an old answer.
 *   pages, scripts and styles: network first, the kept copy when offline · icons: kept copy first
 */
importScripts('../assets/savoffice/offline-sw.js');
const CACHE = 'savchats-25';
const SHELL = ['./', 'manifest.webmanifest', 'icons/favicon.svg', 'icons/icon-192.png', '../assets/sav/sav.css', '../assets/brand/credit.css', '../assets/sav/sav.js', '../assets/savoffice/savoffice.js', '../assets/savoffice/skeleton.js', '../assets/savoffice/decode.js', '../assets/savoffice/report.js', '../identity/identity.css?v=4', '../identity/identity.js?v=5',
  '../savdrive/assets/vaultcore.js', '../savdrive/assets/vaultui.js', '../savdrive/assets/vaultkeys.js', '../savauthenticator/vendor/jsQR.js', '../savauthenticator/vendor/qrcode.js',
  ...['account.js', 'app.css', 'app.js', 'backup.js', 'cards.js', 'changelog.js', 'chats.js', 'contacts.js', 'crypto.js', 'data.js', 'files.js', 'format.js', 'i18n.js', 'icons.js', 'links.js', 'options.js', 'polls.js', 'location.js', 'shell.js', 'store.js', 'suite.js', 'sync.js', 'ui.js', 'vault.js', 'version.js', 'reports.js', 'invites.js'].map((f) => 'assets/' + f)];

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => Promise.allSettled(SHELL.map((u) => c.add(u)))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => /^savchats-\d+$/.test(x) && x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (self.SavOfficeData?.handle(e)) return; // the API: network first, the kept answer when offline
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/api/')) return;
  const keep = (r) => { if (r.ok && r.type === 'basic') { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); } return r; };
  if (/\/icons\//.test(u.pathname)) { e.respondWith(caches.match(e.request).then((m) => m || fetch(e.request).then(keep))); return; }
  // no-cache: the scripts asked again to the server (a 304 when nothing changed), never a copy the browser keeps by its own
  e.respondWith((e.request.mode === 'navigate' ? fetch(e.request) : fetch(e.request, { cache: 'no-cache' })).then(keep).catch(() => caches.match(e.request, { ignoreSearch: true }).then((m) => m || (e.request.mode === 'navigate' ? caches.match('./') : Response.error()))));
});
