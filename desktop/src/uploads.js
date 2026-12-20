/*
 * SavOffice for Mac, Windows and Linux — the uploads going on in the apps (SavDrive, SavPhotos, SavPdfs), for the icon of the menu
 * bar or tray (tray.js). The page tells its process through window.SavOfficeDesktop.uploads (app-preload.js); the process
 * writes HOME/Profiles/<slug>/uploads.json, since an app of its own is another process than the Toolbox. Written again
 * every few seconds while it lasts: a file not written for a while, or of a process that is gone, is over.
 *   { pid, at, left (files still to send), n (files in all), sent, size (bytes), since (when it began), eta (seconds still
 *     needed at `at`, from the pace of the last minute as ../../assets/savoffice/eta.js measures it; null while it cannot
 *     be told: too early, or nothing sent for a minute) }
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
// the pace: the bytes sent in the last minute (a slow start, the files checked first, another network are forgotten)
const WINDOW = 60e3, MIN_SPAN = 4e3;
const pace = new Map(); // slug → { since, pts: [[time, sent]] }
function track(slug, st) {
  const t = Date.now();
  let p = pace.get(slug);
  if (!p || !st) { if (!st) return void pace.delete(slug); p = { since: t, pts: [] }; pace.set(slug, p); }
  const last = p.pts[p.pts.length - 1];
  if (last && st.sent < last[1]) p.pts = []; // fewer bytes than before: counted again from here
  if (!last || st.sent !== last[1]) p.pts.push([t, st.sent]);
  while (p.pts.length > 2 && p.pts[1][0] <= t - WINDOW) p.pts.shift();
}
/** Seconds still needed for what is left, or null. */
function etaOf(slug, st) {
  const p = pace.get(slug), t = Date.now();
  if (!p || p.pts.length < 2 || !(st.size > st.sent)) return null;
  const [t0, s0] = p.pts[0], [t1, s1] = p.pts[p.pts.length - 1];
  if (t - t0 < MIN_SPAN || s1 <= s0 || t - t1 > WINDOW) return null;
  return Math.round(((st.size - st.sent) / (s1 - s0)) * ((t - t0) / 1000));
}

function write(slug) {
  const s = now.get(slug);
  try {
    if (!s) { fs.unlinkSync(fileOf(slug)); return; }
    fs.mkdirSync(path.dirname(fileOf(slug)), { recursive: true });
    fs.writeFileSync(fileOf(slug), JSON.stringify({ pid: process.pid, at: Date.now(), ...s, since: pace.get(slug)?.since || Date.now(), eta: etaOf(slug, s) }));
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
    track(slug, st);
    write(slug);
    // the page reloaded or closed while uploading: its uploads stopped with it
    if (st && !watched.has(e.sender)) {
      watched.add(e.sender);
      const wc = e.sender;
      const over = () => { watched.delete(wc); wc.off?.('did-start-navigation', nav); pace.delete(slug); if (now.delete(slug)) write(slug); };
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
/** The uploads going on now, in any app: [{ slug, left, n, sent, size, since, eta, at }] (eta: seconds still needed at `at`, or null). */
function active() {
  const out = [];
  for (const slug of SLUGS) {
    try {
      const j = JSON.parse(fs.readFileSync(fileOf(slug), 'utf8'));
      if (Date.now() - j.at < STALE && alive(j.pid) && j.left > 0) out.push({ slug, left: j.left, n: j.n, sent: j.sent, size: j.size, since: +j.since || +j.at, eta: Number.isFinite(j.eta) ? j.eta : null, at: +j.at });
    } catch { /* none */ }
  }
  return out;
}

module.exports = { register, active };
