#!/usr/bin/env node
/*
 * SavOffice for Android — the pictures of the Google Play listing of each app, drawn by tools/store/frame.html (the same
 * frame, brush stroke and credit picture as the other apps) in Chrome headless, from screenshots of the Android app:
 *   node mobile/android/store-images.mjs <raw folder> [app…]
 * <raw folder>/<app>/phone-<n>.png (a phone, portrait) and tablet-<n>.png (a tablet, landscape), as test/screens.mjs
 * takes them. Writes <app>/store/en-US/images/ (the layout of fastlane):
 *   phoneScreenshots/1…n.png   1080 × 1920: each phone screenshot in the frame, with a line of the app (details.js), and
 *                              last the picture that says who made it
 *   tenInchScreenshots/, sevenInchScreenshots/   the tablet screenshots as they are
 *   featureGraphic.png         1024 × 500      icon.png   512 × 512
 * <raw folder>/<app>/captions.json, when it is there: [[title, line, icon], …], the words of each phone screenshot in its
 * order, for pictures that do not follow the lines of details.js; icon (optional) is a name of the icons of SavComponents.
 * The screenshots show the app in use: signed in, with sample data, never the page of who has no account.
 * SavOffice, the app with all the others in it: node … <raw folder> savoffice (test/hub-screens.mjs takes its screenshots);
 * its pictures are in mobile/android/savoffice/store/.
 * An app whose listing pictures already exist (SavDocuments…) is skipped unless named.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const [RAW, ...only] = process.argv.slice(2);
if (!RAW) { console.error('Usage: store-images.mjs <raw folder> [app…]'); process.exit(1); }
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 9700 + Math.floor(Math.random() * 200);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const data = (f) => `data:image/${f.endsWith('.svg') ? 'svg+xml' : 'png'};base64,` + fs.readFileSync(f).toString('base64');
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'desktop/src/catalog.json'), 'utf8'));
const src = fs.readFileSync(path.join(ROOT, 'desktop/src/launcher/details.js'), 'utf8');
const details = JSON.parse(src.slice(src.indexOf('{'), src.lastIndexOf('}') + 1));
const savIcons = fs.readFileSync(path.join(ROOT, 'assets/sav/sav.js'), 'utf8');
/** the drawing of an icon of SavComponents, by its name */
function drawing(name) {
  const m = new RegExp(`\\n\\s*'?${name}'?: '(<[^\\n]*?)',?(?: *//[^\\n]*)?\\n`).exec(savIcons);
  if (!m) throw new Error(`no icon "${name}" in SavComponents`);
  return m[1];
}
const ICONS = ['file-text', 'layout-template', 'chart-column', 'cloud-off', 'download', 'palette', 'layout-grid'];

// colours of the frame from the colours of the app: its background, its colour (and a darker one), a light brush
const hex = (h) => h.replace('#', '').match(/../g).map((x) => parseInt(x, 16));
const mix = (a, b, t) => '#' + hex(a).map((x, i) => Math.round(x + (hex(b)[i] - x) * t).toString(16).padStart(2, '0')).join('');
function colours(slug, color) {
  const m = JSON.parse(fs.readFileSync(path.join(ROOT, slug, 'manifest.webmanifest'), 'utf8'));
  const c = m.theme_color || color;
  return { bg: m.background_color || mix(c, '#ffffff', 0.94), ink: mix(c, '#000000', 0.25), ink2: c, muted: '#5a606e', brush: mix(c, '#ffffff', 0.78) };
}

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'savoffice-store-'));
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--hide-scrollbars', '--no-first-run', '--allow-file-access-from-files', 'about:blank'], { stdio: 'ignore' });
let ws, seq = 0;
const pending = new Map();
const send = (method, params = {}, sessionId) => new Promise((ok, no) => { const id = ++seq; pending.set(id, { ok, no }); ws.send(JSON.stringify({ id, method, params, sessionId })); });
for (let i = 0; i < 60 && !ws; i++) { try { ws = new WebSocket((await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json()).webSocketDebuggerUrl); } catch { await sleep(250); } }
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data), p = m.id && pending.get(m.id); if (p) { pending.delete(m.id); m.error ? p.no(new Error(m.error.message)) : p.ok(m.result); } });
const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
const s = (m, p) => send(m, p, sessionId);
await s('Page.enable');
await s('Page.navigate', { url: pathToFileURL(path.join(ROOT, 'tools/store/frame.html')).href });
await sleep(2000);

/** a file written only when it changes (the checkout may sit in a folder kept by iCloud or OneDrive) */
function put(file, buf) {
  if (fs.existsSync(file) && fs.readFileSync(file).equals(buf)) return;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, buf);
}
async function draw(cfg, w, h, file) {
  await s('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  const r = await s('Runtime.evaluate', { expression: `render(${JSON.stringify(cfg)})`, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  await sleep(150);
  const { data: png } = await s('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: w, height: h, scale: 1 } });
  put(file, Buffer.from(png, 'base64'));
}

const photo = data(path.join(ROOT, 'tools/store/saverio.png'));
// SavOffice: the grid first, then the apps of its screenshots
const HUB = {
  slug: 'savoffice', name: 'SavOffice', en: { tag: `${catalog.length} apps, one account.` },
  colors: { bg: '#f6f4f9', ink: '#4c2bb0', ink2: '#6a3fe0', muted: '#5a606e', brush: '#d8ccf8' },
  icons: ['layout-grid', 'file-text', 'chart-column', 'layout-template', 'cloud', 'palette'],
  feat: [['Documents', 'Write, with Word files too'], ['Spreadsheets', 'From a budget to an Excel file'], ['Presentations', 'Slides with charts, photos and notes'], ['Drive', 'Your files and folders, everywhere'], ['Photos', 'Day by day, in albums and memories']],
};
for (const app of [...catalog, HUB]) {
  const { slug, name } = app, hub = app === HUB;
  const out = hub ? path.join(HERE, slug, 'store/en-US/images') : path.join(ROOT, slug, 'store', 'en-US', 'images');
  if (only.length ? !only.includes(slug) : fs.existsSync(path.join(out, 'featureGraphic.png'))) continue;
  const raw = path.join(RAW, slug);
  const phones = fs.existsSync(raw) ? fs.readdirSync(raw).filter((f) => /^phone-\d+\.png$/.test(f)).sort() : [];
  const tablets = fs.existsSync(raw) ? fs.readdirSync(raw).filter((f) => /^tablet-\d+\.png$/.test(f)).sort() : [];
  const colors = app.colors || colours(slug, app.color);
  const iconFile = path.join(ROOT, hub ? '.' : slug, 'icons/icon-512.png');
  const lockup = data(path.join(ROOT, 'assets/brand', hub ? 'savoffice-lockup.svg' : `savoffice-apps/${slug}-lockup.svg`));
  const feat = app.feat || details[slug].en.feat;
  const words = path.join(raw, 'captions.json');
  const captions = fs.existsSync(words) ? JSON.parse(fs.readFileSync(words, 'utf8')) : [];
  // an app with no new screenshots keeps its own: only the last picture (who made it) and the feature graphic are drawn again
  const kept = path.join(out, 'phoneScreenshots');
  let n = phones.length || !fs.existsSync(kept) ? 0 : Math.max(0, fs.readdirSync(kept).filter((f) => /^\d+\.png$/.test(f)).length - 1);
  for (const [i, f] of phones.entries()) {
    const [title, sub, own] = captions[i] || (i === 0 ? [name, app.en.tag] : feat[(i - 1) % feat.length]);
    await draw({ kind: 'shot', lang: 'en', colors, image: data(path.join(raw, f)), icon: own ? drawing(own) : (app.icons || ICONS)[i % (app.icons || ICONS).length], title, sub, ...(title === name ? { logo: lockup } : {}), seed: 3 + i, tilt: i % 2 ? 4 : -4 }, 1080, 1920, path.join(out, 'phoneScreenshots', `${++n}.png`));
  }
  await draw({ kind: 'credit', lang: 'en', colors, big: ['Free.', 'Open.', 'No ads.'], hl: 2, photo, lockup, name, url: hub ? 'savoffice.eu' : `savoffice.eu/${slug}` }, 1080, 1920, path.join(out, 'phoneScreenshots', `${++n}.png`));
  for (const [i, f] of tablets.entries()) {
    for (const d of ['tenInchScreenshots', 'sevenInchScreenshots']) put(path.join(out, d, `${i + 1}.png`), fs.readFileSync(path.join(raw, f)));
  }
  // older screenshots beyond the new ones go
  const extra = (d, keep) => { const dir = path.join(out, d); if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir)) if (!(parseInt(f, 10) <= keep)) fs.rmSync(path.join(dir, f)); };
  // (the tablet screenshots are kept when no new ones are given: they are not drawn in the frame)
  extra('phoneScreenshots', n); if (tablets.length) { extra('tenInchScreenshots', tablets.length); extra('sevenInchScreenshots', tablets.length); }
  await draw({ kind: 'feature', lang: 'en', colors, lockup, name, tagline: app.en.tag.replace(/\.$/, '') }, 1024, 500, path.join(out, 'featureGraphic.png'));
  put(path.join(out, 'icon.png'), fs.readFileSync(iconFile));
  console.log(`${slug}: ${n} phone, ${tablets.length} tablet screenshots, feature graphic, icon`);
}
ws.close();
chrome.kill('SIGKILL');
await sleep(300);
fs.rmSync(profile, { recursive: true, force: true });
process.exit(0);
