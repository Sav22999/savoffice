/*
 * SavOffice — once, after the move from www.illerom.eu to www.savoffice.eu (December 2026): what this profile kept only under the
 * old address (documents made offline, changes not yet sent…) comes to the new one, through the page the site has for the
 * browsers (../../recover/), in a window nobody sees. Nothing is deleted. Offline, or if it fails, it is tried at the next start.
 */
const fs = require('fs');
const path = require('path');
const { BrowserWindow } = require('electron');
const { ORIGIN, PROFILE } = require('./env');

const OLD = 'https://www.illerom.eu/savoffice/recover.html';
const KEPT = path.join(PROFILE, 'IndexedDB', 'https_www.illerom.eu_0.indexeddb.leveldb');
const DONE = path.join(PROFILE, 'recovered.json');

/** Resolves when it is done, or after `ms` at most (it then goes on by itself). */
async function recover(ms = 10000) {
  if (!fs.existsSync(KEPT) || fs.existsSync(DONE)) return;
  const win = new BrowserWindow({ show: false, webPreferences: { contextIsolation: true, sandbox: true } });
  win.webContents.setWindowOpenHandler(({ url }) => (url === OLD ? { action: 'allow', overrideBrowserWindowOptions: { show: false } } : { action: 'deny' }));
  const work = (async () => {
    try {
      await win.loadURL(`${ORIGIN}/recover/`);
      const state = await win.webContents.executeJavaScript(`new Promise((done) => {
        const out = document.getElementById('out'), end = () => { if (['done', 'none', 'error'].includes(out.dataset.state)) done(out.dataset.state); };
        new MutationObserver(end).observe(out, { attributes: true });
        document.getElementById('go').click();
      })`, true);
      if (state !== 'error') fs.writeFileSync(DONE, JSON.stringify({ state, at: Date.now() }));
      console.log('SavOffice: from the old address:', state);
    } catch (e) { console.log('SavOffice: from the old address: not now:', e.message); } finally { if (!win.isDestroyed()) win.destroy(); }
  })();
  const limit = setTimeout(() => { if (!win.isDestroyed()) win.destroy(); }, 90000);
  work.finally(() => clearTimeout(limit));
  await Promise.race([work, new Promise((r) => setTimeout(r, ms))]);
}

module.exports = { recover };
