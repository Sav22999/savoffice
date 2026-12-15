/*
 * SavOffice for Mac — SavDrive in Finder: "Show in Finder" in the settings of SavDrive (window.SavOfficeDesktop.finder,
 * app-preload.js) connects to the WebDAV address of SavDrive (../../savdrive/dav/index.php) as Finder's Go › Connect to
 * Server does, then opens it: SavDrive shows under Locations, as a drive.
 *
 * - The page gives the address and the email, and a WebDAV password the first time (made for this Mac by SavDrive, shown
 *   nowhere): it is kept here, encrypted with the keychain of macOS (safeStorage), in HOME/drive-key.json, so that the next
 *   time the drive is connected again without asking. A password revoked in SavDrive is noticed before connecting
 *   ('auth'): the page then makes a new one.
 * - Only the WebDAV address of the site of the apps (ORIGIN/savdrive/dav/), never another one.
 * - macOS only for now: elsewhere the page shows the address to connect by hand.
 * - Every real step is told to the page while it happens ('desk-finder-step': check, key, verify, mount, slow, open), so
 *   the wait is never a silent spinner; each step that can hang has a time limit and ends in an error the page explains.
 *   The first time, macOS itself asks to confirm the server (its "Connect" button): the page says so during 'mount'.
 */
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const { ipcMain, net, safeStorage, shell } = require('electron');
const env = require('./env');

const FILE = path.join(env.HOME, 'drive-key.json');
const MAC = process.platform === 'darwin';
const okUrl = (u) => typeof u === 'string' && u.startsWith(env.ORIGIN + '/savdrive/dav/') && !/[\s"\\]/.test(u);

// the keychain of macOS through safeStorage: the asynchronous calls of newer Electron, the older ones otherwise
const S = safeStorage;
const canCrypt = async () => (S.isAsyncEncryptionAvailable ? S.isAsyncEncryptionAvailable() : S.isEncryptionAvailable());
const enc = async (v) => (S.encryptStringAsync ? S.encryptStringAsync(v) : S.encryptString(v));
const dec = async (b) => { const r = S.decryptStringAsync ? await S.decryptStringAsync(b) : S.decryptString(b); return typeof r === 'string' ? r : r?.result ?? ''; };
async function readKey(user) {
  try {
    const j = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    if (j.user !== user || !(await canCrypt())) return null;
    return (await dec(Buffer.from(j.key, 'base64'))) || null;
  } catch { return null; }
}
async function saveKey(user, key) {
  if (!(await canCrypt())) return; // never in clear: the next time a new password is made
  try { fs.writeFileSync(FILE, JSON.stringify({ user, key: Buffer.from(await enc(key)).toString('base64') }), { mode: 0o600 }); } catch { /* not kept */ }
}
const forget = () => { try { fs.unlinkSync(FILE); } catch { /* none */ } };

const MOUNT_MS = 120000; // macOS connecting the drive, at most (a window of macOS may be waiting for the person)
const SLOW_MS = 20000; // then the page says it is still going, and why it may be
const CHECK_MS = 20000; // SavDrive answering the check of the password, at most
const run = (cmd, args, timeout = MOUNT_MS) => new Promise((ok) => execFile(cmd, args, { timeout }, (err, out, errOut) => ok({ err, out: String(out || ''), errOut: String(errOut || '') })));
/** Where that address is connected now ("/Volumes/SavDrive"), or null. */
async function mountedAt(url) {
  const { out } = await run('/sbin/mount', []);
  const want = url.replace(/\/+$/, '');
  for (const line of out.split('\n')) {
    const m = line.match(/^(\S+) on (.+) \((webdav|[^)]*webdav[^)]*)\)$/);
    if (m && m[1].replace(/\/+$/, '') === want) return m[2];
  }
  return null;
}
/** The password still works (a PROPFIND of the drive): 'ok', 'auth' (wrong or revoked), 'timeout' or 'net'. */
async function check(url, user, key) {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), CHECK_MS);
  try {
    const r = await net.fetch(url, { method: 'PROPFIND', signal: stop.signal, headers: { Depth: '0', Authorization: 'Basic ' + Buffer.from(`${user}:${key}`).toString('base64') } });
    return r.status === 207 ? 'ok' : r.status === 401 ? 'auth' : 'net';
  } catch { return stop.signal.aborted ? 'timeout' : 'net'; } finally { clearTimeout(timer); }
}

/**
 * {url, user, key?}: connects SavDrive and opens it in Finder; step(name) is called at each step as it starts. Answers
 * {ok: true} or {ok: false, error}: 'platform', 'bad_request', 'need_key' (no password kept for this account: the page
 * makes one and calls again with it), 'auth' (the password does not work any more: the page makes a new one), 'net',
 * 'timeout' (SavDrive did not answer), 'cancelled' (the person said no in the window of macOS), 'mount_timeout' (macOS
 * did not finish in MOUNT_MS), 'failed'.
 */
async function show({ url, user, key } = {}, step = () => {}) {
  if (!MAC) return { ok: false, error: 'platform' };
  if (!okUrl(url) || typeof user !== 'string' || !user) return { ok: false, error: 'bad_request' };
  step('check');
  const there = await mountedAt(url);
  if (there) { step('open'); await shell.openPath(there); return { ok: true }; }
  let pass = typeof key === 'string' && key ? key : '';
  if (!pass) { step('key'); pass = await readKey(user); } // the keychain of macOS may ask first
  if (!pass) return { ok: false, error: 'need_key' };
  step('verify');
  const c = await check(url, user, pass);
  if (c !== 'ok') { if (c === 'auth') forget(); return { ok: false, error: c }; }
  if (key) await saveKey(user, key);
  // the same as Finder's Connect to Server; the password goes as an argument of the script, never inside its text
  step('mount');
  const slow = setTimeout(() => step('slow'), SLOW_MS);
  const r = await run('/usr/bin/osascript', ['-e', 'on run argv', '-e', 'mount volume (item 1 of argv) as user name (item 2 of argv) with password (item 3 of argv)', '-e', 'end run', url, user, pass]);
  clearTimeout(slow);
  const at = await mountedAt(url);
  if (!at) {
    const said = `${r.errOut} ${r.err?.message || ''}`;
    const error = r.err?.killed ? 'mount_timeout' : /-128\b/.test(said) ? 'cancelled' : 'failed';
    return { ok: false, error, detail: said.trim().slice(0, 200) };
  }
  step('open');
  await shell.openPath(at);
  return { ok: true };
}

/** Disconnects the drive (if connected) and forgets the password kept here. */
async function disconnect({ url } = {}) {
  if (!MAC || !okUrl(url)) return { ok: false };
  const at = await mountedAt(url);
  if (at) await run('/usr/sbin/diskutil', ['unmount', at]);
  forget();
  return { ok: true };
}

function register() {
  ipcMain.handle('desk-finder-show', (e, o) => show(o || {}, (name) => { if (!e.sender.isDestroyed()) e.sender.send('desk-finder-step', { step: name }); }));
  ipcMain.handle('desk-finder-off', (e, o) => disconnect(o || {}));
  ipcMain.handle('desk-finder-state', async (e, o) => ({ mac: MAC, connected: MAC && okUrl(o?.url) ? !!(await mountedAt(o.url)) : false, kept: MAC && !!(await readKey(String(o?.user || ''))) }));
}

module.exports = { register, show, disconnect };
