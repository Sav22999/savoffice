#!/usr/bin/env node
/*
 * SavOffice for Android — the automatic test, on an emulator or a device with the DEBUG builds of the apps installed
 * (mobile/android/build.sh, then adb install). It drives the WebViews through DevTools (cdp.mjs) and adb:
 *   node mobile/android/test/smoke.mjs [--out <folder>] [app…]       (SERIAL=<adb serial> for one device)
 *   1. every app opens its web app (no error page), with window.SavOfficeAndroid, window.launchQueue and the SavOffice
 *      button seeing the apps installed;
 *   2. the apps talk to each other: the SavOffice button and a link to another installed app open that app;
 *   3. one sign-in for all: a session cookie in one app reaches the others, and so does signing out (a made-up token:
 *      nothing is signed in on the server);
 *   4. files: "Open with" gives the file to the page (window.launchQueue → /__savoffice/file/…), on a cold start and
 *      with the app already open;
 *   5. Android offers each app for the files it opens;
 *   6. the camera: only the apps that need it (SavAuthenticator, SavChats) ask Android for it, and their page gets it through
 *      getUserMedia once allowed (pm grant: an emulator has a camera of its own); the page of another app does not.
 * It writes summary.md, results.json and a picture of every app.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { attach, adb, sleep } from './cdp.mjs';

const args = process.argv.slice(2);
const outAt = args.indexOf('--out');
const OUT = outAt >= 0 ? args.splice(outAt, 2)[1] : path.join(process.env.TMPDIR || '/tmp', 'savoffice-android-smoke');
const HERE = path.dirname(new URL(import.meta.url).pathname);
const ALL = fs.readdirSync(path.join(HERE, '..')).filter((d) => /^sav(?!office)[a-z]+$/.test(d) && fs.existsSync(path.join(HERE, '..', d, 'app/build.gradle.kts'))).sort();
const APPS = args.length ? args : ALL;
fs.mkdirSync(OUT, { recursive: true });
const results = [];
const step = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ' — ' + detail : ''}`); };
const pkg = (s) => `com.saverio.${s}`;
const top = () => { const m = /topResumedActivity=.*? (com\.[\w.]+)\//.exec(adb('shell', 'dumpsys', 'activity', 'activities')) || /mResumedActivity: .*? (com\.[\w.]+)\//.exec(adb('shell', 'dumpsys', 'activity', 'activities')); return m ? m[1] : ''; };
const start = (s, extra = []) => adb('shell', 'am', 'start', '-W', '-n', `${pkg(s)}/.MainActivity`, ...extra);
const stop = (s) => adb('shell', 'am', 'force-stop', pkg(s));
const shot = (name) => fs.writeFileSync(path.join(OUT, name + '.png'), execFileSync(process.env.ANDROID_HOME ? `${process.env.ANDROID_HOME}/platform-tools/adb` : `${process.env.HOME}/Library/Android/sdk/platform-tools/adb`, [...(process.env.SERIAL ? ['-s', process.env.SERIAL] : []), 'exec-out', 'screencap', '-p'], { maxBuffer: 64e6 }));
const prefs = (s) => { try { return adb('shell', 'run-as', pkg(s), 'cat', 'shared_prefs/savoffice_session.xml'); } catch { return ''; } };
const prefToken = (s) => (/name="token">([^<]*)</.exec(prefs(s)) || [])[1] ?? '';
const home = () => adb('shell', 'input', 'keyevent', 'KEYCODE_HOME');
const PATHS = [...ALL.map((s) => `/${s}/`), '/help/'];

// ---------------------------------------------------------------- 1. every app opens
for (const s of APPS) {
  try {
    stop(s);
    start(s);
    const p = await attach(pkg(s), { path: `/${s}/` });
    const info = await p.until(`if (document.readyState !== 'complete' || !location.href.startsWith('https://www.savoffice.eu/${s}/') || !window.SavOfficeDesktop?.installedNow || document.body.innerText.length < 20) return null; return { url: location.href, title: document.title, bridge: !!window.SavOfficeAndroid, lq: typeof window.launchQueue?.setConsumer, desk: window.SavOfficeDesktop?.platform, installed: window.SavOfficeDesktop?.installedNow?.() || [], offline: !!document.querySelector('h2') && document.body.innerText.includes('connection') && document.body.children.length < 4, body: document.body.innerText.length }`, 40000);
    await sleep(2500);
    shot(`1-${s}`);
    const ok = info.url.startsWith(`https://www.savoffice.eu/${s}/`) && info.bridge && info.lq === 'function' && info.desk === 'android' && info.installed.includes(s) && !info.offline && info.body > 20;
    step(`1 ${s} opens`, ok, `${info.title} · ${info.installed.length} apps seen · ${JSON.stringify({ lq: info.lq, desk: info.desk, offline: info.offline, body: info.body, url: info.url })}`);
    p.close();
  } catch (e) {
    step(`1 ${s} opens`, false, e.message);
  }
}

// ---------------------------------------------------------------- 2. the apps talk to each other
async function opens(from, to, how) {
  stop(to);
  start(from);
  const p = await attach(pkg(from), { path: `/${from}/` });
  await p.until(`return document.readyState === 'complete' && location.pathname === '/${from}/' && !!window.SavOfficeDesktop?.installedNow`, 40000);
  await sleep(1500);
  await p.eval(how === 'button' ? `SavOfficeDesktop.open(${JSON.stringify(to)}); return 1` : `location.href = 'https://www.savoffice.eu/${to}/'; return 1`);
  let now = '';
  for (let i = 0; i < 20 && now !== pkg(to); i++) { await sleep(700); now = top(); }
  const stayed = await p.eval('return location.pathname').catch(() => '?');
  p.close();
  step(`2 ${from} → ${to} (${how})`, now === pkg(to) && stayed === `/${from}/`, `in front: ${now}; ${from} still on ${stayed}`);
}
if (APPS.length > 1) {
  const [a, b] = APPS.includes('savnotes') && APPS.includes('savtasks') ? ['savnotes', 'savtasks'] : APPS;
  await opens(a, b, 'button');
  const [c, d] = APPS.includes('savcalendar') && APPS.includes('savdrive') ? ['savcalendar', 'savdrive'] : [b, a];
  await opens(c, d, 'link');
}

// ---------------------------------------------------------------- 3. one sign-in
if (APPS.length > 1) {
  const [a, b] = APPS.includes('savnotes') && APPS.includes('savdrive') ? ['savnotes', 'savdrive'] : APPS;
  const token = 'smoke' + Math.random().toString(16).slice(2, 14);
  stop(b);
  start(a);
  let p = await attach(pkg(a), { path: `/${a}/` });
  for (const pth of PATHS) await p.setCookie({ name: 'savoffice_auth', value: token, domain: 'www.savoffice.eu', path: pth, secure: true, httpOnly: true, sameSite: 'Lax' });
  p.close();
  home(); // the app goes to the back: it sees its cookie changed and tells the others
  await sleep(3000);
  const told = prefToken(b);
  start(b);
  p = await attach(pkg(b), { path: `/${b}/` });
  const got = (await p.send('Network.getCookies', { urls: [`https://www.savoffice.eu/${b}/`] })).cookies.find((c) => c.name === 'savoffice_auth');
  p.close();
  step(`3 signed in in ${a} → ${b}`, told === token && (got?.value === token || prefToken(b) !== ''), `told: ${told === token}, cookie in ${b}: ${got?.value === token ? 'yes' : got ? 'another (' + got.value.slice(0, 8) + '…)' : 'none'}`);
  // signing out in the first app reaches the second
  start(a);
  p = await attach(pkg(a), { path: `/${a}/` });
  await p.send('Network.deleteCookies', { name: 'savoffice_auth', domain: 'www.savoffice.eu' });
  for (const pth of PATHS) await p.send('Network.deleteCookies', { name: 'savoffice_auth', domain: 'www.savoffice.eu', path: pth });
  p.close();
  home();
  await sleep(3000);
  const out = prefToken(b);
  start(b);
  await sleep(2500);
  p = await attach(pkg(b), { path: `/${b}/` });
  const left = (await p.send('Network.getCookies', { urls: [`https://www.savoffice.eu/${b}/`] })).cookies.find((c) => c.name === 'savoffice_auth');
  p.close();
  step(`3 signed out in ${a} → ${b}`, out === '' && !left, `told: ${out === '' ? 'yes' : 'no'}, cookie left in ${b}: ${left ? 'yes' : 'no'}`);
}

// ---------------------------------------------------------------- 4. files opened with the app
const SAMPLES = path.join(HERE, 'files');
const FILES = { savconverter: ['sample.md', 'text/markdown'], savcompresser: ['sample.pdf', 'application/pdf'], savpdfs: ['sample.pdf', 'application/pdf'], savspreadsheets: ['sample.csv', 'text/csv'], savcalendar: ['sample.ics', 'text/calendar'], savcontacts: ['sample.vcf', 'text/x-vcard'], savnotes: ['sample.savnot', 'application/octet-stream'], savdocuments: ['sample.md', 'text/markdown'] };
function mediaUri(file) {
  adb('push', path.join(SAMPLES, file), `/sdcard/Download/${file}`);
  for (let i = 0; i < 10; i++) {
    const r = adb('shell', 'content', 'query', '--uri', 'content://media/external/file', '--projection', '_id', '--where', `"_display_name='${file}'"`);
    const m = /_id=(\d+)/.exec(r);
    if (m) return `content://media/external/file/${m[1]}`;
    execFileSync('sleep', ['1']);
  }
  throw new Error(`${file}: not in MediaStore`);
}
for (const [s, [file, mime]] of Object.entries(FILES)) {
  if (!APPS.includes(s)) continue;
  try {
    const uri = mediaUri(file);
    const size = fs.statSync(path.join(SAMPLES, file)).size;
    const served = async (p) => p.until(`const r = performance.getEntriesByType('resource').filter((e) => e.name.includes('/__savoffice/file/')).map((e) => e.decodedBodySize); return r.length ? r : null`, 25000).catch(() => []);
    // cold: the app starts with the file
    stop(s);
    adb('shell', 'am', 'start', '-W', '-a', 'android.intent.action.VIEW', '-d', uri, '-t', mime, '--grant-read-uri-permission', '-n', `${pkg(s)}/.MainActivity`);
    let p = await attach(pkg(s), { path: `/${s}/` });
    const cold = await served(p);
    await sleep(3000);
    shot(`4-${s}-file`);
    p.close();
    step(`4 ${s} opens ${file} (cold start)`, cold.length > 0, `read by the page: ${cold.length} time(s)`);
    // warm: the app is open, the file arrives (onNewIntent)
    p = await attach(pkg(s), { path: `/${s}/` });
    await p.eval(`performance.clearResourceTimings(); return 1`);
    adb('shell', 'am', 'start', '-W', '-a', 'android.intent.action.VIEW', '-d', uri, '-t', mime, '--grant-read-uri-permission', '-n', `${pkg(s)}/.MainActivity`);
    const warm = await served(p);
    p.close();
    step(`4 ${s} opens ${file} (already open)`, warm.length > 0, `read by the page: ${warm.length} time(s)`);
  } catch (e) {
    step(`4 ${s} opens ${file}`, false, e.message);
  }
}

// ---------------------------------------------------------------- 5. Android offers each app for its files
const handlers = (ext, mime) => adb('shell', `cmd package query-activities --brief -a android.intent.action.VIEW -d 'content://com.android.externalstorage.documents/document/primary%3ADownload%2Fx.${ext}' -t '${mime}'`).match(/com\.saverio\.sav[a-z]+/g) || [];
// SavConverter reads every one of these too (and pictures, videos, sounds…), so it is offered for all of them; SavCompresser
// for PDFs, Office files, EPUB and pictures
const EXPECT = [
  ['savnot', 'application/octet-stream', ['savnotes', 'savconverter']], ['savdoc', 'application/octet-stream', ['savdocuments', 'savbooks', 'savconverter']], ['savspr', 'application/zip', ['savspreadsheets', 'savconverter']],
  ['savcon', 'application/json', ['savcontacts', 'savconverter']], ['pdf', 'application/pdf', ['savpdfs', 'savconverter', 'savcompresser']], ['docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', ['savdocuments', 'savbooks', 'savconverter', 'savcompresser']],
  ['xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', ['savspreadsheets', 'savconverter', 'savcompresser']], ['pptx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation', ['savpresentations', 'savconverter', 'savcompresser']],
  ['csv', 'text/comma-separated-values', ['savspreadsheets', 'savconverter']], ['ics', 'text/calendar', ['savcalendar', 'savconverter']], ['vcf', 'text/x-vcard', ['savcontacts', 'savconverter']], ['epub', 'application/epub+zip', ['savbooks', 'savconverter', 'savcompresser']],
  ['drawio', 'application/vnd.jgraph.mxfile', ['savdiagrams', 'savconverter']], ['jpg', 'image/jpeg', ['savconverter', 'savcompresser']],
];
for (const [ext, mime, want] of EXPECT) {
  const got = [...new Set(handlers(ext, mime).map((x) => x.replace('com.saverio.', '')))].sort();
  step(`5 .${ext} (${mime.split('/')[1].slice(0, 30)})`, JSON.stringify(got) === JSON.stringify([...want].sort()), got.join(' ') || 'none');
}

// ---------------------------------------------------------------- 6. the camera
const CAMERA = ['savauthenticator', 'savchats']; // as in generate.mjs
const requested = (s) => (adb('shell', 'dumpsys', 'package', pkg(s)).split('requested permissions:')[1] || '').split(/install permissions:|runtime permissions:|User \d+:/)[0];
for (const s of APPS) {
  try {
    const asks = requested(s).includes('android.permission.CAMERA');
    step(`6 ${s} ${CAMERA.includes(s) ? 'asks' : 'does not ask'} for the camera`, asks === CAMERA.includes(s), asks ? 'CAMERA requested' : 'no CAMERA');
  } catch (e) {
    step(`6 ${s} camera permission`, false, e.message);
  }
}
const getCamera = `try { const s = await navigator.mediaDevices.getUserMedia({ video: true }); s.getTracks().forEach((t) => t.stop()); return 'granted'; } catch (e) { return e.name || String(e); }`;
for (const [s, want] of [[APPS.find((x) => CAMERA.includes(x)), true], [APPS.find((x) => !CAMERA.includes(x)), false]]) {
  if (!s) continue;
  try {
    if (want) adb('shell', 'pm', 'grant', pkg(s), 'android.permission.CAMERA');
    stop(s);
    start(s);
    const p = await attach(pkg(s), { path: `/${s}/` });
    await p.until(`return document.readyState === 'complete' && location.pathname.startsWith('/${s}/')`, 40000);
    const got = await p.eval(getCamera);
    p.close();
    step(`6 ${s} ${want ? 'gets' : 'does not get'} the camera (getUserMedia)`, (got === 'granted') === want, got);
  } catch (e) {
    step(`6 ${s} getUserMedia`, false, e.message);
  }
}

const failed = results.filter((r) => !r.ok);
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 1));
fs.writeFileSync(path.join(OUT, 'summary.md'), `# SavOffice for Android — test (${new Date().toISOString().slice(0, 16)})\n\n${results.length - failed.length}/${results.length} passed\n\n| | step | detail |\n|---|---|---|\n${results.map((r) => `| ${r.ok ? '✓' : '✗'} | ${r.name} | ${String(r.detail).replace(/\|/g, '/')} |`).join('\n')}\n`);
console.log(`\n${results.length - failed.length}/${results.length} passed · ${OUT}`);
process.exit(failed.length ? 1 : 0);
