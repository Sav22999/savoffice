#!/usr/bin/env node
/*
 * SavOffice for Android — screenshots of the apps as they open on this device (the debug builds installed), for the store
 * pictures (../store-images.mjs): only the page of the WebView (DevTools), without the bars of the system.
 *   node mobile/android/test/screens.mjs <out folder> <phone|tablet> [app…]
 * Writes <out>/<app>/<kind>-1.png (the start), -2.png (one screen further down), -3.png (the SavOffice button open, with
 * the other apps of the suite installed on the device).
 */
import fs from 'node:fs';
import path from 'node:path';
import { attach, adb, sleep } from './cdp.mjs';

const [OUT, KIND = 'phone', ...only] = process.argv.slice(2);
if (!OUT) { console.error('Usage: screens.mjs <out folder> <phone|tablet> [app…]'); process.exit(1); }
const HERE = path.dirname(new URL(import.meta.url).pathname);
const APPS = only.length ? only : fs.readdirSync(path.join(HERE, '..')).filter((d) => /^sav(?!office)[a-z]+$/.test(d) && fs.existsSync(path.join(HERE, '..', d, 'app/build.gradle.kts'))).sort();

for (const s of APPS) {
  const pkg = `com.saverio.${s}`;
  try {
    adb('shell', 'am', 'force-stop', pkg);
    adb('shell', 'am', 'start', '-W', '-n', `${pkg}/.MainActivity`);
    const p = await attach(pkg, { path: `/${s}/`, timeout: 45000 });
    await p.until(`return document.readyState === 'complete' && location.pathname === '/${s}/' && document.fonts.status === 'loaded' && document.body.innerText.length > 20`, 45000);
    await sleep(4000); // pictures and animations of the first screen
    const dir = path.join(OUT, s);
    fs.mkdirSync(dir, { recursive: true });
    const snap = async (n) => {
      const { data } = await p.send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(dir, `${KIND}-${n}.png`), Buffer.from(data, 'base64'));
    };
    await p.eval(`scrollTo(0, 0); return 1`);
    await snap(1);
    const moved = await p.eval(`const h = innerHeight * 0.85; const el = [...document.querySelectorAll('*')].find((e) => e.scrollHeight > e.clientHeight + 200 && /(auto|scroll)/.test(getComputedStyle(e).overflowY)); if (document.scrollingElement.scrollHeight > innerHeight + 200) { scrollTo(0, h); return 'page'; } if (el) { el.scrollTop = h; return 'box'; } return ''`);
    if (moved) { await sleep(1800); await snap(2); }
    await p.eval(`scrollTo(0, 0); return 1`);
    const opened = await p.eval(`const b = document.querySelector('savoffice-apps sav-button[slot="trigger"], savoffice-apps sav-popover sav-button'); if (!b) return false; b.click(); return true`);
    if (opened) { await sleep(1800); await snap(3); await p.eval(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return 1`); }
    p.close();
    console.log(`${s}: ${1 + (moved ? 1 : 0) + (opened ? 1 : 0)} screenshots`);
  } catch (e) {
    console.log(`${s}: ✗ ${e.message}`);
  }
}
process.exit(0);
