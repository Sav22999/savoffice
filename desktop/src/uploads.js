/*
 * SavOffice for Mac, Windows and Linux — the uploads going on in the apps (SavDrive, SavPhotos, SavPdfs), for the icon of the menu
 * bar or tray (tray.js). The page tells its process through window.SavOfficeDesktop.uploads (app-preload.js); the process
 * writes HOME/Profiles/<slug>/uploads.json, since an app of its own is another process than the Toolbox. Written again
 * every few seconds while it lasts: a file not written for a while, or of a process that is gone, is over.
 *   { pid, at, left (files still to send), n (files in all), sent, size (bytes) }
 */
const fs = require('fs');
const path = require('path');
const { app, ipcMain } = require('electron');
const env = require('./env');
const { SLUGS } = require('./store');

const fileOf = (slug) => path.join(env.HOME, 'Profiles', slug, 'uploads.json');
const STALE = 30e3, BEAT = 10e3;
const now = new Map(); // slug → the last state told by a page of this process
const watched = new WeakSet();
const num = (v) => (Number.isFinite(+v) && +v >= 0 ? Math.round(+v) : 0);

function write(slug) {
  const s = now.get(slug);
  try {
    if (!s) { fs.unlinkSync(fileOf(slug)); return; }
    fs.mkdirSync(path.dirname(fileOf(slug)), { recursive: true });
    fs.writeFileSync(fileOf(slug), JSON.stringify({ pid: process.pid, at: Date.now(), ...s }));
  } catch { /* gone already, or not writable: the icon simply does not show it */ }
}

/** In every process (the Toolbox with its windows, each app of its own): what the pages tell. */
function register() {
  ipcMain.on('desk-uploads', (e, s) => {
    // the app from the address of the page (ORIGIN/<slug>/…): the same for an app of its own and a window of the Toolbox
    let slug = null;
    try { slug = new URL(e.sender.getURL()).pathname.split('/')[1]; } catch { return; }
    if (!SLUGS.has(slug)) return;
    const st = s && num(s.left) > 0 ? { left: num(s.left), n: Math.max(num(s.n), num(s.left)), sent: num(s.sent), size: num(s.size) } : null;
    if (st) now.set(slug, st); else now.delete(slug);
    write(slug);
    // the page reloaded or closed while uploading: its uploads stopped with it
    if (st && !watched.has(e.sender)) {
      watched.add(e.sender);
      const wc = e.sender;
      const over = () => { watched.delete(wc); wc.off?.('did-start-navigation', nav); if (now.delete(slug)) write(slug); };
      // a new page in the window, not a change of its #address (the apps move between their pages that way)
      const nav = (ev, url, inPlace, mainFrame) => { if (!(ev?.isSameDocument ?? inPlace) && (ev?.isMainFrame ?? mainFrame) !== false) over(); };
      wc.on('did-start-navigation', nav);
      wc.once('destroyed', over);
    }
  });
  setInterval(() => { for (const slug of now.keys()) write(slug); }, BEAT).unref?.();
  app.on('will-quit', () => { for (const slug of [...now.keys()]) { now.delete(slug); write(slug); } });
}

const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
/** The uploads going on now, in any app: [{ slug, left, n, sent, size }]. */
function active() {
  const out = [];
  for (const slug of SLUGS) {
    try {
      const j = JSON.parse(fs.readFileSync(fileOf(slug), 'utf8'));
      if (Date.now() - j.at < STALE && alive(j.pid) && j.left > 0) out.push({ slug, left: j.left, n: j.n, sent: j.sent, size: j.size });
    } catch { /* none */ }
  }
  return out;
}

module.exports = { register, active };
