#!/usr/bin/env node
/*
 * The App Store pictures of SavOffice (iPhone, iPad and Mac), from screens of the app signed in, with sample content:
 *   node tools/store/apple.mjs <raw folder>
 * <raw folder>/<mac|ipad|iphone>/<name>.png, the names of SHOTS below, without the bars of the system (they are drawn):
 * a Mac window of 1440 × 872 points at 2x, a tablet of 1210 × 810 at 2x, a phone of 402 × 790 at 3x.
 * Writes mobile/ios/store/en-US/images/<device>-<n>-<name>.jpg: Mac 2880 × 1800, iPad 13" 2752 × 2064, iPhone 6.9" 1320 × 2868.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../..');
const [RAW] = process.argv.slice(2);
if (!RAW) { console.error('Usage: apple.mjs <raw folder>'); process.exit(1); }
const OUT = path.join(ROOT, 'mobile/ios/store/en-US/images');
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 9700 + Math.floor(Math.random() * 200);
const SIZE = { mac: [2880, 1800], ipad: [2752, 2064], iphone: [1320, 2868] };
// (no prices in these words, «free» included: rule 2.3.7 of the App Store) name, app (its colours), title, line, only on these devices
const SHOTS = [
  ['apps', '', 'SavOffice', '29 apps, one account. Open source, no ads.'],
  ['document', 'savdocuments', 'Real pages', 'Write documents that look right, and open Word files.'],
  ['sheet', 'savspreadsheets', 'Sums that add up', 'Formulas, charts and templates, with Excel files too.'],
  ['slides', 'savpresentations', 'Slides with a point', 'Themes, charts and notes, with PowerPoint files too.'],
  ['calendar', 'savcalendar', 'Your week, clear', 'Calendars for work and family, to share with whoever you like.'],
  ['tasks', 'savtasks', 'One thing at a time', 'Lists, boards and subtasks, alone or together.'],
  ['splits', 'savsplits', 'Who owes whom?', 'Shared expenses of trips and homes, settled in a moment.'],
  ['score', 'savscores', 'Write music, hear it', 'Sheet music played by real instruments, and a catalogue of classics.'],
  ['pdf', 'savpdfs', 'PDFs, your way', 'Read, sign, fill in, merge and compress.'],
  ['diagram', 'savdiagrams', 'Draw how it works', 'Flowcharts, maps and plans, with ready-made shapes.', ['mac', 'ipad']],
  ['invite', 'savinvites', 'Everyone’s invited', 'Invitations with a link: guests answer without an account.', ['iphone']],
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const data = (f) => `data:image/${f.endsWith('.svg') ? 'svg+xml' : 'png'};base64,` + fs.readFileSync(f).toString('base64');
const hex = (h) => h.replace('#', '').match(/../g).map((x) => parseInt(x, 16));
const mix = (a, b, t) => '#' + hex(a).map((x, i) => Math.round(x + (hex(b)[i] - x) * t).toString(16).padStart(2, '0')).join('');
function colours(slug) {
  if (!slug) return { bg: '#f6f4f9', ink: '#4c2bb0', muted: '#5a606e', brush: '#d8ccf8' };
  const m = JSON.parse(fs.readFileSync(path.join(ROOT, slug, 'manifest.webmanifest'), 'utf8')), c = m.theme_color;
  return { bg: mix(c, '#ffffff', .95), ink: mix(c, '#000000', .25), muted: '#4f5563', brush: mix(c, '#ffffff', .76) };
}

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'savoffice-apple-'));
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
await s('Page.navigate', { url: pathToFileURL(path.join(HERE, 'apple.html')).href });
await sleep(1500);

fs.mkdirSync(OUT, { recursive: true });
const made = new Set();
for (const [device, [w, h]] of Object.entries(SIZE)) {
  let n = 0;
  for (const [name, slug, title, sub, only] of SHOTS) {
    if (only && !only.includes(device)) continue;
    await s('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    const cfg = { device, colors: colours(slug), image: data(path.join(RAW, device, name + '.png')), title, sub, seed: 3 + n, ...(slug ? {} : { logo: data(path.join(ROOT, 'assets/brand/savoffice-lockup.svg')) }) };
    const r = await s('Runtime.evaluate', { expression: `render(${JSON.stringify(cfg)})`, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    await sleep(150);
    // a picture without transparency, as the App Store wants it
    const { data: jpg } = await s('Page.captureScreenshot', { format: 'jpeg', quality: 95, clip: { x: 0, y: 0, width: w, height: h, scale: 1 } });
    const file = `${device}-${++n}-${name}.jpg`;
    fs.writeFileSync(path.join(OUT, file), Buffer.from(jpg, 'base64'));
    made.add(file);
    console.log(file, r.result.value.join(' '));
  }
}
for (const f of fs.readdirSync(OUT)) if (/^(mac|ipad|iphone)-\d+-.*\.(png|jpg)$/.test(f) && !made.has(f)) fs.rmSync(path.join(OUT, f));
ws.close();
chrome.kill('SIGKILL');
await sleep(300);
fs.rmSync(profile, { recursive: true, force: true });
process.exit(0);
