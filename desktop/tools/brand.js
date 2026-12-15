/*
 * SavOffice — draws the pictures of the app with Electron itself (no other program needed), into build/:
 *   build/icon.icns            the icon of SavOffice: the three bars of the mark on a tile shaped as macOS wants it
 *   build/apps/<slug>.icns     the icon of each app on the same tile (for the icons in ~/Applications/SavOffice)
 *   build/background.tiff      the window of the DMG: "drag SavOffice to Applications", for normal and Retina screens
 *   electron tools/brand.js    (npm run brand; npm run dist runs it first)
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { app, BrowserWindow, nativeImage } = require('electron');

const here = path.join(__dirname, '..');
const repo = path.join(here, '..');
const out = path.join(here, 'build');
const catalog = require(path.join(here, 'src', 'catalog.json'));
const svgOf = (file) => fs.readFileSync(file, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
const dataUrl = (svg) => 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');

/**
 * An HTML page drawn at w × h, as a picture. In pieces of TILE px at most: on Windows and Linux a window cannot be larger
 * than the screen (768 px high on the machines that build), so a 1024 px page came back cut at the bottom and, made
 * 1024 px again, stretched: the icons of SavOffice and of every app looked cut and pulled down.
 */
const TILE = 512;
async function render(html, w, h) {
  if (w <= TILE && h <= TILE) return piece(html, w, h, 0, 0, w, h);
  const all = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y += TILE) for (let x = 0; x < w; x += TILE) {
    const tw = Math.min(TILE, w - x), th = Math.min(TILE, h - y), bmp = (await piece(html, w, h, x, y, tw, th)).toBitmap();
    for (let r = 0; r < th; r++) bmp.copy(all, ((y + r) * w + x) * 4, r * tw * 4, (r + 1) * tw * 4);
  }
  return nativeImage.createFromBitmap(all, { width: w, height: h });
}
/** The part tw × th at (x, y) of the page w × h. */
async function piece(html, w, h, x, y, tw, th) {
  const win = new BrowserWindow({ width: tw, height: th, show: false, transparent: true, frame: false, useContentSize: true, webPreferences: { offscreen: true } });
  win.webContents.setFrameRate(1);
  await win.loadURL('data:text/html;base64,' + Buffer.from(`<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;width:${tw}px;height:${th}px;overflow:hidden;background:transparent}#page{position:absolute;left:${-x}px;top:${-y}px;width:${w}px;height:${h}px;overflow:hidden}</style></head><body><div id="page">${html}</div></body></html>`).toString('base64'));
  await new Promise((r) => setTimeout(r, 400));
  const [cw, ch] = win.getContentSize();
  const img = await win.webContents.capturePage({ x: 0, y: 0, width: tw, height: th });
  win.destroy();
  // never a picture made to fit: a window smaller than asked would give a cut and stretched icon again
  if (cw < tw || ch < th) throw new Error(`brand: the window is ${cw}×${ch}, smaller than the ${tw}×${th} asked`);
  const out = img.resize({ width: tw, height: th, quality: 'best' });
  if (out.toBitmap().length !== tw * th * 4) throw new Error('brand: the picture of a piece has the wrong size');
  return out;
}

/**
 * The tile of macOS (1024 grid: 824 × 824 at 100, corner 185, a soft shadow), with a mark inside.
 * tint: the colour that lightly warms the tile; size: how big the mark is on the tile.
 */
const tile = (mark, tint, size) => `
  <div style="position:absolute;left:100px;top:100px;width:824px;height:824px;border-radius:185px;
    background:linear-gradient(160deg,#ffffff 0%,color-mix(in oklab,${tint} 7%,#f7f5fa) 100%);
    box-shadow:0 22px 34px -6px rgb(30 20 50 / .32),0 2px 6px rgb(30 20 50 / .16),inset 0 -6px 0 color-mix(in oklab,${tint} 10%,#e9e5ef),inset 0 0 0 1.5px rgb(255 255 255 / .9)"></div>
  <img src="${dataUrl(mark)}" style="position:absolute;left:${512 - size / 2}px;top:${512 - size / 2}px;width:${size}px;height:${size}px">`;

const MAC = process.platform === 'darwin';

/**
 * Checks that an icon is whole and in proportion, or stops the build: a picture cut at the bottom and stretched (what a
 * window smaller than the page gave on Windows and Linux) would otherwise go out in every installer.
 * The tile is drawn at 100..924 on the 1024 grid, with a shadow below that ends before 1000: so the opaque part of the
 * drawing must begin at 100 on the left, on the right and at the top, and the last rows must be empty.
 */
function bounds(img) {
  const { width: w, height: h } = img.getSize(), px = img.toBitmap(); // BGRA or RGBA: the alpha is the 4th byte either way
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] > 200) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return { w, h, x0, y0, x1, y1 };
}
function checkTile(img, name, k = 1, off = 0) {
  const b = bounds(img), near = (v, want) => Math.abs(v - want) <= 3 * k + 1;
  const fail = (why) => { throw new Error(`brand: the icon of ${name} is not right (${why}): ${JSON.stringify(b)}`); };
  if (b.w !== b.h) fail('not square');
  if (!near(b.x0, (100 - off) * k) || !near(b.x1, (923 - off) * k) || !near(b.y0, (100 - off) * k)) fail('the tile is not where it is drawn');
  // the shadow is soft: below the tile there is a little of it, never as far as the edge (a stretched picture fills it)
  if (b.y1 < (920 - off) * k || b.y1 > (960 - off) * k) fail('cut or stretched at the bottom');
  if (Math.abs((b.x1 - b.x0) - (Math.min(b.y1, (923 - off) * k) - b.y0)) > 4 * k + 1) fail('not in proportion');
}
/** Every picture in a .ico is a square PNG of the size its entry says. */
function checkIco(file) {
  const d = fs.readFileSync(file), n = d.readUInt16LE(4);
  if (d.readUInt16LE(2) !== 1 || !n) throw new Error(`brand: ${file} is not an icon`);
  for (let i = 0; i < n; i++) {
    const e = 6 + i * 16, size = d.readUInt8(e) || 256, at = d.readUInt32LE(e + 12);
    if (d.readUInt32BE(at) !== 0x89504e47) throw new Error(`brand: ${file}, picture ${i}: not a PNG`);
    const w = d.readUInt32BE(at + 16), h = d.readUInt32BE(at + 20);
    if (w !== size || h !== size || (d.readUInt8(e + 1) || 256) !== size) throw new Error(`brand: ${file}, picture ${i}: ${w}×${h}, not ${size}×${size}`);
  }
}
/** A PNG written here: square, of the size asked. */
function checkPng(file, size) {
  const d = fs.readFileSync(file), w = d.readUInt32BE(16), h = d.readUInt32BE(20);
  if (w !== size || h !== size) throw new Error(`brand: ${file} is ${w}×${h}, not ${size}×${size}`);
}

/** A Windows .ico made of PNGs (16 to 256 px), as Windows Vista and later read them. */
function ico(big, file) {
  const sizes = [16, 24, 32, 48, 64, 128, 256];
  const pngs = sizes.map((n) => big.resize({ width: n, height: n, quality: 'best' }).toPNG());
  const head = Buffer.alloc(6 + 16 * sizes.length);
  head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4);
  let offset = head.length;
  sizes.forEach((n, i) => {
    const e = 6 + i * 16;
    head.writeUInt8(n >= 256 ? 0 : n, e); head.writeUInt8(n >= 256 ? 0 : n, e + 1); head.writeUInt8(0, e + 2); head.writeUInt8(0, e + 3);
    head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6); head.writeUInt32LE(pngs[i].length, e + 8); head.writeUInt32LE(offset, e + 12);
    offset += pngs[i].length;
  });
  fs.writeFileSync(file, Buffer.concat([head, ...pngs]));
}

/** The icon of an app (or of SavOffice) for every system: .icns (macOS, only there: iconutil), .ico (Windows), .png. */
async function icon(html, base) {
  const big = MAC ? await icns(html, base + '.icns') : await render(html, 1024, 1024), name = path.basename(base);
  checkTile(big, name);
  // Windows and Linux show an icon as it is, with no room around it: the tile of macOS, drawn with a wide margin for its
  // shadow, looked small there. Their pictures keep a thin margin only (the .png of macOS stays as the tile is drawn).
  const tight = big.crop({ x: 64, y: 64, width: 896, height: 896 });
  checkTile(tight, name + ' (Windows, Linux)', 1, 64);
  fs.writeFileSync(base + '.png', (MAC ? big : tight).resize({ width: 512, height: 512, quality: 'best' }).toPNG());
  checkPng(base + '.png', 512);
  ico(tight, base + '.ico');
  checkIco(base + '.ico');
  return big;
}

async function icns(html, file) {
  const big = await render(html, 1024, 1024);
  const set = file.replace(/\.icns$/, '.iconset');
  fs.rmSync(set, { recursive: true, force: true });
  fs.mkdirSync(set, { recursive: true });
  for (const s of [16, 32, 128, 256, 512]) {
    fs.writeFileSync(path.join(set, `icon_${s}x${s}.png`), big.resize({ width: s, height: s, quality: 'best' }).toPNG());
    fs.writeFileSync(path.join(set, `icon_${s}x${s}@2x.png`), big.resize({ width: s * 2, height: s * 2, quality: 'best' }).toPNG());
  }
  execFileSync('iconutil', ['-c', 'icns', set, '-o', file]);
  fs.rmSync(set, { recursive: true, force: true });
  return big;
}

/** The window of the DMG (660 × 420; Finder puts the two icons at 170,215 and 490,215 — see package.json, "dmg"). */
const dmg = (k, mark) => `
  <div style="position:absolute;inset:0;zoom:${k};font-family:-apple-system,'SF Pro Text',system-ui,sans-serif;color:#1b1724;overflow:hidden;
    background:radial-gradient(120% 90% at 50% 0%,#ffffff 0%,#f6f3fa 55%,#ece6f5 100%)">
    <img src="${dataUrl(mark)}" style="position:absolute;right:-150px;bottom:-170px;width:340px;height:340px;opacity:.06;transform:rotate(-6deg)">
    <img src="${dataUrl(mark)}" style="position:absolute;left:-60px;top:-80px;width:200px;height:200px;opacity:.05;transform:rotate(8deg)">
    <div style="position:absolute;top:34px;left:0;right:0;display:flex;align-items:center;justify-content:center;gap:10px">
      <img src="${dataUrl(mark)}" style="width:30px;height:30px"><span style="font-size:24px;font-weight:700;letter-spacing:-.02em">SavOffice</span>
    </div>
    <div style="position:absolute;top:76px;left:0;right:0;text-align:center;font-size:13.5px;line-height:1.5;color:#5d5670">
      Trascina SavOffice nella cartella Applicazioni<br><span style="color:#8a8399">Drag SavOffice to the Applications folder</span>
    </div>
    <svg width="660" height="420" viewBox="0 0 660 420" style="position:absolute;inset:0">
      <defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#646af9"/><stop offset=".5" stop-color="#199388"/><stop offset="1" stop-color="#de365a"/></linearGradient></defs>
      <path d="M262 214 C 300 180, 360 180, 398 214" fill="none" stroke="url(#g)" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 13"/>
      <path d="M386 196 L402 217 L377 222" fill="none" stroke="#de365a" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
    <div style="position:absolute;bottom:18px;left:0;right:0;text-align:center;font-size:11px;color:#9a93a8;letter-spacing:.02em">savoffice.eu/savoffice</div>
  </div>`;

app.on('window-all-closed', () => {}); // a window at a time: the app stays until the end
app.whenReady().then(async () => {
  fs.mkdirSync(path.join(out, 'apps'), { recursive: true });
  fs.mkdirSync(path.join(out, 'icons'), { recursive: true });
  const mark = svgOf(path.join(repo, 'icons/favicon.svg'));
  // SavOffice: icon.icns (macOS), icon.ico (Windows), icon.png and icons/<n>x<n>.png (Linux); apps/savoffice.png (its windows)
  const big = await icon(tile(mark, '#646af9', 600), path.join(out, 'apps', 'savoffice'));
  if (MAC) fs.copyFileSync(path.join(out, 'apps', 'savoffice.icns'), path.join(out, 'icon.icns'));
  fs.copyFileSync(path.join(out, 'apps', 'savoffice.ico'), path.join(out, 'icon.ico'));
  const flat = MAC ? big : big.crop({ x: 64, y: 64, width: 896, height: 896 }); // Windows and Linux: the thin margin (icon())
  fs.writeFileSync(path.join(out, 'icon.png'), flat.toPNG());
  for (const n of [16, 32, 48, 64, 128, 256, 512]) { fs.writeFileSync(path.join(out, 'icons', `${n}x${n}.png`), flat.resize({ width: n, height: n, quality: 'best' }).toPNG()); checkPng(path.join(out, 'icons', `${n}x${n}.png`), n); }
  checkIco(path.join(out, 'icon.ico'));
  // each app: its .icns (macOS), .ico (Windows), .png (Linux and the windows)
  for (const a of catalog) await icon(tile(svgOf(path.join(repo, a.slug, 'icons/favicon.svg')), a.color, 600), path.join(out, 'apps', a.slug));
  if (MAC) {
    const one = await render(dmg(1, mark), 660, 420);
    const two = await render(dmg(2, mark), 1320, 840);
    fs.writeFileSync(path.join(out, 'background.png'), one.toPNG());
    fs.writeFileSync(path.join(out, 'background@2x.png'), two.toPNG());
    execFileSync('tiffutil', ['-cathidpicheck', path.join(out, 'background.png'), path.join(out, 'background@2x.png'), '-out', path.join(out, 'background.tiff')]);
  }
  console.log(`drawn and checked: SavOffice and ${catalog.length} app icons${MAC ? ' (.icns too), the background of the DMG' : ''}`);
  app.quit();
}).catch((e) => { console.error(e?.stack || e); app.exit(1); }); // a wrong icon stops the build
