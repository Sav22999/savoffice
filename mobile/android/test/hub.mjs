#!/usr/bin/env node
/*
 * SavOffice for Android — the automatic test of SavOffice, the app with all the others in it (savoffice/, hub/), on an
 * emulator or a device with its DEBUG build installed:
 *   node mobile/android/test/hub.mjs [--only 1,4] [--out <folder>] [--alone <savnotes debug apk>]       (SERIAL=<adb serial> for one device)
 *   1. every app opens its page, in a task of its own, and sees all the others;
 *   2. the apps open each other, and "All the apps" is the grid;
 *   3. one sign-in: a cookie put in one page is in the others, and a page already open is opened again (a made-up token);
 *   4. files: "Open with" and "Share" reach the page, on a cold start and with the app open;
 *   5. Android offers SavOffice for the files of each app;
 *   6. the camera: only for the pages of SavAuthenticator and SavChats; the microphone: only for SavChats;
 *   7. the process of the pages stops: the app stays, and the page comes back;
 *   8. (--alone) SavNotebooks installed on its own: it alone is offered for its files and links, and SavOffice again once it is
 *      removed. It is installed and REMOVED by the test: use a device where SavNotebooks is not installed.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { attach, adb, sleep, ADB } from './cdp.mjs';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args.splice(i, 2)[1] : d; };
const OUT = opt('--out', path.join(process.env.TMPDIR || '/tmp', 'savoffice-android-hub'));
const ALONE = opt('--alone', '');
const ONLY = opt('--only', '').split(',').filter(Boolean);
const runs = (n) => !ONLY.length || ONLY.includes(String(n));
const HERE = path.dirname(new URL(import.meta.url).pathname);
const PKG = 'com.saverio.savoffice', SITE = 'https://www.savoffice.eu';
const APPS = JSON.parse(fs.readFileSync(path.join(HERE, '../../../desktop/src/catalog.json'), 'utf8'));
const NAME = Object.fromEntries(APPS.map((a) => [a.slug, a.name]));
// the class of a page in SavOffice: CLASS of generate.mjs (SavNotebooks was SavNotes)
const CLASS = (a) => ({ savnotes: 'SavNotes' })[a.slug] || a.name;
fs.mkdirSync(OUT, { recursive: true });
const results = [];
const step = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ' — ' + detail : ''}`); };
const safe = async (name, fn) => { try { await fn(); } catch (e) { step(name, false, e.message.split('\n')[0]); } };
const shell = (...a) => adb('shell', ...a);
const stop = () => shell('am', 'force-stop', PKG);
const grid = () => shell('am', 'start', '-W', '-n', `${PKG}/.hub.HomeActivity`);
const link = (s, pkg = PKG) => shell('am', 'start', '-a', 'android.intent.action.VIEW', '-d', `${SITE}/${s}/`, '-p', pkg);
const top = () => (/topResumedActivity=.*? (com\.[\w.]+\/[\w.$]+)/.exec(shell('dumpsys', 'activity', 'activities')) || [])[1] || '';
const inFront = async (want) => { let now = ''; for (let i = 0; i < 20; i++) { now = top(); if (now.endsWith(want)) return now; await sleep(500); } return now; };
const shot = (name) => fs.writeFileSync(path.join(OUT, name + '.png'), execFileSync(ADB, [...(process.env.SERIAL ? ['-s', process.env.SERIAL] : []), 'exec-out', 'screencap', '-p'], { maxBuffer: 64e6 }));
const page = (s) => attach(PKG, { path: `/${s}/`, timeout: 40000 });
const ready = (p, s) => p.until(`return document.readyState === 'complete' && location.pathname.startsWith('/${s}/') && !!window.SavOfficeDesktop?.installedNow && document.body.innerText.length > 20`, 40000);

// ---------------------------------------------------------------- 1. every app
stop();
grid();
await sleep(1500);
shot('grid');
if (runs(1)) for (const app of APPS) {
  const { slug, name } = app;
  await safe(`1 ${slug} opens`, async () => {
    link(slug);
    const now = await inFront(`Apps$${CLASS(app)}`);
    const p = await page(slug);
    await ready(p, slug);
    const i = await p.eval(`return { seen: SavOfficeDesktop.installedNow().length, ua: navigator.userAgent.includes(' ${name}App/Android SavOffice/Android'), own: !!window['${name}Android'], lq: typeof launchQueue?.setConsumer }`);
    p.close();
    await sleep(1200);
    shot(`1-${slug}`);
    step(`1 ${slug} opens`, now.endsWith(`Apps$${CLASS(app)}`) && i.seen === APPS.length && i.ua && i.own && i.lq === 'function', JSON.stringify(i));
  });
}
if (runs(1)) {
  const tasks = new Set((shell('dumpsys', 'activity', 'recents').match(/com\.saverio\.savoffice\.sav\w+/g) || []));
  step('1 each app is a task of its own', tasks.size >= APPS.length, `${tasks.size} tasks among the recent apps`);
  const mem = /TOTAL PSS:\s+(\d+)/.exec(shell('dumpsys', 'meminfo', PKG));
  console.log(`  memory with ${APPS.length} apps open: ${mem ? Math.round(mem[1] / 1024) : '?'} MB (without the process of the pages)`);
}

// ---------------------------------------------------------------- 2. each other
if (runs(2)) await safe('2 savnotes → savtasks', async () => {
  stop(); link('savnotes');
  const p = await page('savnotes'); await ready(p, 'savnotes');
  await p.eval(`SavOfficeDesktop.open('savtasks'); return 1`);
  const a = await inFront('Apps$SavTasks');
  step('2 savnotes → savtasks (button)', a.endsWith('Apps$SavTasks'), a);
  link('savnotes'); await inFront('Apps$SavNotes'); await sleep(2500);
  const q = await page('savnotes'); await ready(q, 'savnotes');
  await q.eval(`location.href = '${SITE}/savdrive/'; return 1`);
  const b = await inFront('Apps$SavDrive');
  step('2 savnotes → savdrive (link)', b.endsWith('Apps$SavDrive'), `${b}; savnotes still on ${await q.eval('return location.pathname')}`);
  link('savnotes'); await inFront('Apps$SavNotes'); await sleep(2500);
  const r = await page('savnotes'); await ready(r, 'savnotes');
  await r.eval('SavOfficeDesktop.toolbox(); return 1');
  const c = await inFront('HomeActivity');
  step('2 "All the apps" is the grid', c.endsWith('HomeActivity'), c);
  p.close(); q.close(); r.close();
});

// ---------------------------------------------------------------- 3. one sign-in
if (runs(3)) await safe('3 one sign-in', async () => {
  stop(); link('savdrive');
  let d = await page('savdrive'); await ready(d, 'savdrive');
  await d.eval('window.__old = 1; return 1');
  link('savnotes');
  const n = await page('savnotes'); await ready(n, 'savnotes');
  const token = 'hub' + Math.random().toString(16).slice(2, 14);
  for (const s of [...APPS.map((a) => a.slug), 'help']) await n.setCookie({ name: 'savoffice_auth', value: token, domain: 'www.savoffice.eu', path: `/${s}/`, secure: true, httpOnly: true, sameSite: 'Lax' });
  n.close();
  shell('am', 'start', '-n', `${PKG}/.app.open.savdrive`); // back to SavDrive as the grid does: no address
  await sleep(3000);
  d.close(); d = await page('savdrive'); await ready(d, 'savdrive');
  const got = (await d.cookies()).find((c) => c.name === 'savoffice_auth' && c.path === '/savdrive/');
  step('3 signed in in savnotes → savdrive', got?.value === token || got === undefined, got ? 'the same session' : 'the server refused the made-up token');
  step('3 the page that was open is opened again', (await d.eval('return window.__old')) !== 1);
  await d.eval('window.__old = 1; return 1');
  shell('am', 'start', '-n', `${PKG}/.app.open.savnotes`); await sleep(1500);
  shell('am', 'start', '-n', `${PKG}/.app.open.savdrive`); await sleep(2500);
  step('3 nothing is opened again when nothing changed', (await d.eval('return window.__old')) === 1);
  for (const s of [...APPS.map((a) => a.slug), 'help']) await d.send('Network.deleteCookies', { name: 'savoffice_auth', domain: 'www.savoffice.eu', path: `/${s}/` });
  d.close();
});

// ---------------------------------------------------------------- 4. files
const uriOf = (file) => {
  adb('push', path.join(HERE, 'files', file), `/sdcard/Download/${file}`);
  for (let i = 0; i < 10; i++) {
    const m = /_id=(\d+)/.exec(shell('content', 'query', '--uri', 'content://media/external/file', '--projection', '_id', '--where', `"_display_name='${file}'"`));
    if (m) return `content://media/external/file/${m[1]}`;
    execFileSync('sleep', ['1']);
  }
  throw new Error(`${file}: not in MediaStore`);
};
const served = (p) => p.until(`const r = performance.getEntriesByType('resource').filter((e) => e.name.includes('/__savoffice/file/') && e.responseStatus === 200); return r.length || null`, 25000).catch(() => 0);
if (runs(4)) for (const [s, [file, mime]] of Object.entries({ savpdfs: ['sample.pdf', 'application/pdf'], savspreadsheets: ['sample.csv', 'text/csv'], savcalendar: ['sample.ics', 'text/calendar'], savnotes: ['sample.savnot', 'application/octet-stream'], savdocuments: ['sample.md', 'text/markdown'] })) {
  await safe(`4 ${s} opens ${file}`, async () => {
    const uri = uriOf(file);
    const open = (how) => shell('am', 'start', '-a', `android.intent.action.${how}`, ...(how === 'SEND' ? ['--eu', 'android.intent.extra.STREAM', uri] : ['-d', uri]), '-t', mime, '--grant-read-uri-permission', '-n', `${PKG}/.app.open.${s}`);
    stop(); open('VIEW');
    let p = await page(s); await ready(p, s);
    const cold = await served(p);
    await sleep(2500); shot(`4-${s}`);
    step(`4 ${s} opens ${file} (cold start)`, cold > 0, `read ${cold} time(s)`);
    await p.eval('performance.clearResourceTimings(); return 1'); open('VIEW');
    const warm = await served(p);
    step(`4 ${s} opens ${file} (already open)`, warm > 0, `read ${warm} time(s)`);
    await p.eval('performance.clearResourceTimings(); return 1'); open('SEND');
    const shared = await served(p);
    // the page starts again right after it got the file (a new version of the site): the file is not lost
    await p.eval(`setTimeout(() => { history.replaceState(null, '', '/${s}/'); location.reload(); }, 50); return 1`);
    await sleep(1500);
    const again = await served(p);
    step(`4 ${s} gets ${file} again if the page starts again`, again > 0, `read ${again} time(s)`);
    step(`4 ${s} is given ${file} (shared)`, shared > 0, `read ${shared} time(s)`);
    p.close();
  });
}

// ---------------------------------------------------------------- 5. offered for the files
const offered = (ext, mime) => [...new Set((shell(`cmd package query-activities --brief -a android.intent.action.VIEW -d 'content://com.android.externalstorage.documents/document/primary%3ADownload%2Fx.${ext}' -t '${mime}'`).match(/com\.saverio\.[\w.]+\/[\w.]+/g) || []))].map((x) => (x.startsWith(PKG + '/') ? 'hub:' : 'own:') + x.split(/[./]/).filter((y) => y in NAME).pop()).filter((x) => !x.endsWith('undefined')).sort(); // (other apps of the same author too)
if (runs(5)) for (const [ext, mime, want] of [
  ['savnot', 'application/octet-stream', ['savconverter', 'savnotes']], ['pdf', 'application/pdf', ['savcompresser', 'savconverter', 'savpdfs']],
  ['docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', ['savbooks', 'savcompresser', 'savconverter', 'savdocuments']], ['ics', 'text/calendar', ['savcalendar', 'savconverter']],
]) {
  const got = offered(ext, mime);
  step(`5 .${ext}`, JSON.stringify(got) === JSON.stringify(want.map((w) => 'hub:' + w)), got.join(' ') || 'none');
}

// ---------------------------------------------------------------- 6. the camera and the microphone
if (runs(6)) await safe('6 camera', async () => {
  shell('pm', 'grant', PKG, 'android.permission.CAMERA');
  shell('pm', 'grant', PKG, 'android.permission.RECORD_AUDIO');
  // what a page gets: the kinds of its tracks (video, audio), or the name of the error
  const ask = (c) => `try { const s = await navigator.mediaDevices.getUserMedia(${JSON.stringify(c)}); const k = s.getTracks().map((t) => t.kind).sort().join('+'); s.getTracks().forEach((t) => t.stop()); return k; } catch (e) { return e.name || String(e); }`;
  for (const [s, cam, mic] of [['savauthenticator', true, false], ['savchats', true, true], ['savnotes', false, false]]) {
    stop(); link(s);
    const p = await page(s); await ready(p, s);
    const v = await p.eval(ask({ video: true })), a = await p.eval(ask({ audio: true })), both = await p.eval(ask({ video: true, audio: true }));
    p.close();
    step(`6 ${s} ${cam ? 'gets' : 'does not get'} the camera`, (v === 'video') === cam, v);
    step(`6 ${s} ${mic ? 'gets' : 'does not get'} the microphone`, (a === 'audio') === mic, a);
    if (cam && mic) step(`6 ${s} gets both for a video message`, both === 'audio+video', both);
  }
});

// ---------------------------------------------------------------- 7. the process of the pages stops
if (runs(7)) await safe('7 the pages stop', async () => {
  stop(); link('savtasks');
  let p = await page('savtasks'); await ready(p, 'savtasks');
  link('savnotes');
  p.close(); p = await page('savnotes'); await ready(p, 'savnotes');
  const pid = shell('pidof', PKG).trim();
  p.send('Page.crash').catch(() => {});
  await sleep(4000); p.close();
  const q = await page('savnotes'); await ready(q, 'savnotes'); q.close();
  step('7 the page in front comes back, the app never closed', shell('pidof', PKG).trim() === pid && top().endsWith('Apps$SavNotes'), top());
  shell('am', 'start', '-n', `${PKG}/.app.open.savtasks`);
  const r = await page('savtasks'); await ready(r, 'savtasks'); r.close();
  step('7 the one behind comes back when it is seen', top().endsWith('Apps$SavTasks'), top());
});

// ---------------------------------------------------------------- 8. an app installed on its own too
if (ALONE && runs(8)) await safe('8 savnotes on its own', async () => {
  if (shell('pm', 'list', 'packages', 'com.saverio.savnotes').includes('savnotes')) throw new Error('SavNotebooks is already installed on this device: not touched');
  adb('install', ALONE);
  try {
    link('savnotes'); // before SavOffice has looked: the link already goes to the app
    step('8 a link given to SavOffice goes on to SavNotebooks', (await inFront('com.saverio.savnotes/.MainActivity')).startsWith('com.saverio.savnotes/'), top());
    grid(); await sleep(2000);
    const got = offered('savnot', 'application/octet-stream');
    step('8 its files are offered once, by SavNotebooks', got.includes('own:savnotes') && !got.includes('hub:savnotes'), got.join(' '));
    shell('input', 'keyevent', 'KEYCODE_HOME');
  } finally { adb('uninstall', 'com.saverio.savnotes'); }
  await sleep(3000);
  const back = offered('savnot', 'application/octet-stream');
  step('8 SavNotebooks removed: SavOffice is offered again', back.includes('hub:savnotes'), back.join(' '));
});

stop();
const failed = results.filter((r) => !r.ok);
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 1));
console.log(`\n${results.length - failed.length}/${results.length} passed · ${OUT}`);
process.exit(failed.length ? 1 : 0);
