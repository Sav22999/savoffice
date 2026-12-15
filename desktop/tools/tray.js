/*
 * SavOffice — draws the pictures of the icons in the menu bar (macOS) or the tray (Windows, Linux) into src/tray/, with
 * Electron itself (as tools/brand.js). The mark in colour, as the rules of the logo want (savoffice.eu/logos/:
 * one colour only on its own colours), with a quarter of its height free around it where there is room. While something
 * uploads, a ring turns over its bottom-right corner: an exception to those rules chosen on purpose, for this icon only.
 *   trayMac.png, @2x            macOS: the mark of 16 pt in colour, in 24 pt (the free space of a quarter around it)
 *   tray.png, @2x               Windows and Linux: the mark in colour, 16 px (the tray gives the space between icons)
 *   trayBusyMac<0-7>.png        macOS: the same with the ring of the uploads, 8 steps
 *   trayBusy<0-7>.png           Windows and Linux: the same
 *   …Black, …White              the same in one colour (the mark of one colour of the logos, #1d1d22 or #ececf1, the ring
 *                               too), for who chooses it in the settings (trayLook): trayMacBlack.png, trayBusyMacWhite3.png;
 *                               on macOS "automatic" is the black one as a template image, which the system tints
 *   electron tools/tray.js  (run again only when the mark changes; the pictures are kept in the repository)
 */
const fs = require('fs');
const path = require('path');
const { app, BrowserWindow } = require('electron');

const out = path.join(__dirname, '..', 'src', 'tray');
const COLOUR = fs.readFileSync(path.join(__dirname, '..', '..', 'icons', 'favicon.svg'), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
// the looks: in colour, or in one colour (the colour of the mark and of the ring)
const LOOKS = { '': null, Black: '#1d1d22', White: '#ececf1' };
let MARK = COLOUR, RING = '#646af9';
/** The mark as it is (the file of SavOffice), size px inside a canvas of box px. */
const mark = (size, box) => `<div style="width:${box}px;height:${box}px;display:grid;place-items:center"><img style="width:${size}px;height:${size}px" src="data:image/svg+xml;base64,${Buffer.from(MARK).toString('base64')}"></div>`;
/** The mark with the ring of the uploads (step 0-7) over its bottom-right corner, the mark cut out around the ring. */
const busy = (step, size, box) => {
  const r = size * 0.3, cx = (box + size) / 2 - r, cy = cx, w = Math.max(1.6, size * 0.11);
  const m = `radial-gradient(circle at ${cx - (box - size) / 2}px ${cy - (box - size) / 2}px, transparent ${r + w}px, #000 ${r + w + 0.6}px)`;
  return `<div style="position:relative;width:${box}px;height:${box}px;display:grid;place-items:center">
    <img style="width:${size}px;height:${size}px;-webkit-mask:${m};mask:${m}" src="data:image/svg+xml;base64,${Buffer.from(MARK).toString('base64')}">
    <svg style="position:absolute;left:0;top:0" width="${box}" height="${box}" viewBox="0 0 ${box} ${box}">
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${RING}" stroke-opacity=".35" stroke-width="${w}"/>
      <path d="M${cx} ${cy - r}a${r} ${r} 0 0 1 ${r} ${r}" fill="none" stroke="${RING}" stroke-width="${w}" stroke-linecap="round" transform="rotate(${step * 45} ${cx} ${cy})"/>
    </svg></div>`;
};

async function png(markup, size) { // markup: HTML drawn in a size × size page
  const win = new BrowserWindow({ width: size, height: size, show: false, transparent: true, frame: false, useContentSize: true, webPreferences: { offscreen: true } });
  win.webContents.setFrameRate(1);
  await win.loadURL('data:text/html;base64,' + Buffer.from(`<!doctype html><html><head><style>html,body{margin:0;width:${size}px;height:${size}px;overflow:hidden;background:transparent}svg,div{display:block}</style></head><body>${markup}</body></html>`).toString('base64'));
  await new Promise((r) => setTimeout(r, 250));
  const pic = await win.webContents.capturePage({ x: 0, y: 0, width: size, height: size });
  win.destroy();
  return pic.resize({ width: size, height: size, quality: 'best' }).toPNG();
}

app.on('window-all-closed', () => {});
app.whenReady().then(async () => {
  fs.mkdirSync(out, { recursive: true });
  const write = async (name, draw, size) => {
    fs.writeFileSync(path.join(out, `${name}.png`), await png(draw(1), size));
    fs.writeFileSync(path.join(out, `${name}@2x.png`), await png(draw(2), size * 2));
  };
  for (const [look, ink] of Object.entries(LOOKS)) {
    MARK = ink ? COLOUR.replace(/fill="#[0-9a-f]{6}"/gi, `fill="${ink}"`) : COLOUR;
    RING = ink || '#646af9';
    await write(`trayMac${look}`, (k) => mark(16 * k, 24 * k), 24);
    await write(`tray${look}`, (k) => mark(16 * k, 16 * k), 16);
    for (let i = 0; i < 8; i++) {
      await write(`trayBusyMac${look}${i}`, (k) => busy(i, 16 * k, 24 * k), 24);
      await write(`trayBusy${look}${i}`, (k) => busy(i, 16 * k, 16 * k), 16);
    }
  }
  console.log('drawn: the icon of the menu bar and of the tray, in colour, black and white, with the 8 steps of the ring of the uploads');
  app.quit();
}).catch((e) => { console.error(e?.stack || e); app.exit(1); });
