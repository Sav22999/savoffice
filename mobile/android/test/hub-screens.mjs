#!/usr/bin/env node
/*
 * SavOffice for Android — the screenshots of SavOffice (the app with all the others in it) for its store pictures
 * (../store-images.mjs savoffice), with the debug build installed, none of the apps on their own, and an account with sample content signed in:
 *   node mobile/android/test/hub-screens.mjs <out folder> <phone|tablet>
 * Writes <out>/savoffice/<kind>-1.png (the grid), then a document, a spreadsheet, SavPresentations,
 * SavDrive and SavPhotos. files/store/ are the samples. It stops when an app shows the page of who is not signed in.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { attach, adb, sleep, ADB } from './cdp.mjs';

const [OUT, KIND = 'phone'] = process.argv.slice(2);
if (!OUT) { console.error('Usage: hub-screens.mjs <out folder> <phone|tablet>'); process.exit(1); }
const HERE = path.dirname(new URL(import.meta.url).pathname);
const PKG = 'com.saverio.savoffice';
const dir = path.join(OUT, 'savoffice');
fs.mkdirSync(dir, { recursive: true });
let n = 0;
const keep = (png) => fs.writeFileSync(path.join(dir, `${KIND}-${++n}.png`), png);

adb('shell', 'am', 'force-stop', PKG);
adb('shell', 'am', 'start', '-W', '-n', `${PKG}/.hub.HomeActivity`);
await sleep(2500);
keep(execFileSync(ADB, [...(process.env.SERIAL ? ['-s', process.env.SERIAL] : []), 'exec-out', 'screencap', '-p'], { maxBuffer: 64e6 }));
// without the bars of the system (needs macOS: sips): a tablet's goes in the listing as it is, a phone's frame has its own
const bars = adb('shell', 'dumpsys', 'window');
const frame = (type) => new RegExp(`type=${type} frame=\\[(\\d+),(\\d+)\\]\\[(\\d+),(\\d+)\\]`).exec(bars)?.slice(1).map(Number);
const y0 = frame('statusBars')?.[3] ?? 0, [x1, yn] = [2, 3].map((k) => frame('navigationBars')[k]), y1 = frame('navigationBars')[1] || yn;
execFileSync('sips', ['-c', String(y1 - y0), String(x1), '--cropOffset', String(y0), '0', path.join(dir, `${KIND}-1.png`)], { stdio: 'ignore' });

for (const [slug, file, mime] of [['savdocuments', 'Trip to Lisbon.md', 'text/markdown'], ['savspreadsheets', 'Budget.csv', 'text/csv'], ['savpresentations'], ['savdrive'], ['savphotos']]) {
  let extra = ['-a', 'android.intent.action.VIEW', '-d', `https://www.savoffice.eu/${slug}/`];
  if (file) {
    const name = file.replace(/ /g, '-');
    adb('push', path.join(HERE, 'files/store', file), `/sdcard/Download/${name}`);
    await sleep(1500);
    const id = /_id=(\d+)/.exec(adb('shell', 'content', 'query', '--uri', 'content://media/external/file', '--projection', '_id', '--where', `"_display_name='${name}'"`))[1];
    extra = ['-a', 'android.intent.action.VIEW', '-d', `content://media/external/file/${id}`, '-t', mime, '--grant-read-uri-permission'];
  }
  adb('shell', 'am', 'start', ...extra, '-n', `${PKG}/.app.open.${slug}`);
  const p = await attach(PKG, { path: `/${slug}/`, timeout: 45000 });
  await p.until(`return document.readyState === 'complete' && document.fonts.status === 'loaded' && document.body.innerText.length > 20`, 45000);
  await sleep(6000);
  if (await p.eval(`return [...document.querySelectorAll('sav-button, button, a')].some((e) => /^Sign in\\b/.test(e.textContent.trim()) && e.getClientRects().length)`)) { console.error(`${slug}: not signed in. Sign in on the device with an account that has sample content, then run it again.`); process.exit(1); }
  // the note for who tries it without an account is not part of the picture
  await p.eval(`for (const e of document.querySelectorAll('body *')) if (!e.children.length && /changes are not saved/.test(e.textContent)) { let b = e; while (b.parentElement && getComputedStyle(b).position !== 'fixed' && getComputedStyle(b).position !== 'absolute') b = b.parentElement; if (b !== document.body && b !== document.documentElement) b.style.display = 'none'; } return 1`);
  await sleep(400);
  const { data } = await p.send('Page.captureScreenshot', { format: 'png' });
  keep(Buffer.from(data, 'base64'));
  p.close();
}
console.log(`${KIND}: ${n} screenshots in ${dir}`);
process.exit(0);
