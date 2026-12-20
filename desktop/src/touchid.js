/*
 * SavOffice for Mac — the Vault of SavOffice opened with Touch ID (window.SavOfficeDesktop.touchId, app-preload.js; used by
 * ../../savdrive/assets/vaultkeys.js in every app with the Vault). The passkeys of the browsers are not given by macOS to an
 * app that is not a browser signed by Apple, so here it works as in the app for Android: the master key of the Vault stays
 * on this Mac, and only Touch ID gives it back to the page.
 *
 * - Kept in HOME/vault-touchid.json (shared by every app of SavOffice on this Mac), next to the id of that Vault (made by
 *   the page: the account, the Vault, its PIN: a new PIN anywhere turns it off), a SHA-256 of the key (to know it again,
 *   never to open anything) and when Touch ID was last confirmed by the PIN. The key is encrypted with the keychain of
 *   macOS (safeStorage), whose key is not the same in every app (each app of SavOffice has its own name, and its own
 *   «<name> Safe Storage»): so each app keeps its own copy (keys: {name: …}). An app without one yet says 'pin': the PIN
 *   once there (renew) adds its copy, and from then on Touch ID opens the Vault there too.
 * - Touch ID is asked by macOS (systemPreferences.promptTouchID) before the key goes to the page, and when it is turned on.
 * - After 30 days (DAYS) the PIN is asked again: once it opens the Vault, renew() gives Touch ID other 30 days.
 * - Weaker than Android: there the chip of the phone refuses the key without the fingerprint; here this app asks for Touch ID
 *   before using it. A program running as the person could reach the key, after the password of the Mac.
 * - Only the pages of the site of the apps (ORIGIN) can ask.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { app, ipcMain, safeStorage, systemPreferences } = require('electron');
const env = require('./env');

const FILE = path.join(env.HOME, 'vault-touchid.json');
const DAYS = 30;
const MAC = process.platform === 'darwin';

// the keychain of macOS through safeStorage: the asynchronous calls of newer Electron, the older ones otherwise (as finder.js)
const S = safeStorage;
const canCrypt = async () => { try { return !!(S.isAsyncEncryptionAvailable ? await S.isAsyncEncryptionAvailable() : S.isEncryptionAvailable()); } catch { return false; } };
const enc = async (v) => (S.encryptStringAsync ? S.encryptStringAsync(v) : S.encryptString(v));
const dec = async (b) => { const r = S.decryptStringAsync ? await S.decryptStringAsync(b) : S.decryptString(b); return typeof r === 'string' ? r : r?.result ?? ''; };
const sha = (v) => crypto.createHash('sha256').update(String(v)).digest('base64');
// the copy of each app, by its name (SavDrive, SavChats…; SavOffice: the Toolbox); `key`: the one of before, of one app
const me = () => app.getName();
const read = () => { try { const j = JSON.parse(fs.readFileSync(FILE, 'utf8')); return j && j.id && (j.key || j.keys) ? { ...j, keys: j.keys && typeof j.keys === 'object' ? j.keys : {} } : null; } catch { return null; } };
const write = (j) => fs.writeFileSync(FILE, JSON.stringify(j), { mode: 0o600 });
const forget = () => { try { fs.unlinkSync(FILE); } catch { /* none */ } };
const old = (j) => !(Date.now() - (+j.at || 0) < DAYS * 86400000);
const okId = (v) => typeof v === 'string' && /^[A-Za-z0-9+/=]{20,100}$/.test(v);
const okKey = (v) => typeof v === 'string' && /^[A-Za-z0-9+/=]{20,200}$/.test(v);
const reasonOf = (v) => String(v || 'open the Vault').replace(/[\r\n]/g, ' ').slice(0, 120);

/** Touch ID can be used here: a Mac with Touch ID set up, and the keychain. */
async function can() {
  try { return MAC && systemPreferences.canPromptTouchID() && (await canCrypt()); } catch { return false; }
}
/** Touch ID asked by macOS: true when the finger was recognised. */
async function finger(reason) {
  try { await systemPreferences.promptTouchID(reasonOf(reason)); return true; } catch { return false; }
}

/** The key of this app in j, decrypted, or null (none, or one this app cannot open: another app's keychain). */
async function mine(j) {
  for (const k of [j.keys[me()], j.key]) {
    if (!k) continue;
    try { const v = await dec(Buffer.from(k, 'base64')); if (v && sha(v) === j.check) return v; } catch { /* another app's */ }
  }
  return null;
}
/**
 * '' (not on this Mac), 'off', 'on', 'expired' (the PIN once, then it is on again) or 'pin' (turned on in another app of
 * SavOffice: the PIN once here, then on here too) for that Vault.
 */
async function state(id) {
  if (!(await can())) return '';
  const j = read();
  if (!j || j.id !== id) return 'off';
  if (old(j)) return 'expired';
  return j.keys[me()] || (j.key && (await mine(j))) ? 'on' : 'pin';
}
/** Turned on for that Vault (mk: its master key, base64), after Touch ID: 'ok', 'cancelled' or 'failed'. */
async function keep(id, mk, reason) {
  if (!okId(id) || !okKey(mk) || !(await can())) return 'failed';
  if (!(await finger(reason))) return 'cancelled';
  try {
    // the copies of the other apps stay, when they are of this same key
    const j = read(), same = j && j.id === id && j.check === sha(mk);
    write({ id, keys: { ...(same ? j.keys : {}), [me()]: Buffer.from(await enc(mk)).toString('base64') }, check: sha(mk), at: Date.now() });
    return 'ok';
  } catch { forget(); return 'failed'; }
}
/**
 * The master key after Touch ID: {status: ok | cancelled | gone (another Vault, or a new PIN) | expired | pin (no copy of
 * this app yet: the PIN once) | failed, data}.
 */
async function open(id, reason) {
  if (!(await can())) return { status: 'failed' };
  const j = read();
  if (!j || j.id !== id) return { status: 'gone' };
  if (old(j)) return { status: 'expired' };
  if (!j.keys[me()] && !j.key) return { status: 'pin' };
  if (!(await finger(reason))) return { status: 'cancelled' };
  const data = await mine(j);
  if (!data) return { status: 'pin' }; // a copy this app cannot open (of another app, or of before): the PIN once mends it
  // the copy of before (`key`, of one app) becomes the one of this app
  if (!j.keys[me()]) { try { const { key, ...rest } = j; write({ ...rest, keys: { ...j.keys, [me()]: key } }); } catch { /* as it was */ } }
  return { status: 'ok', data };
}
/**
 * The Vault was just opened with the PIN (mk: its master key): Touch ID, when it was on for that key, gets 30 days again,
 * and this app keeps its own copy (turned on in another app, it works here from now on).
 */
async function renew(mk) {
  const j = read();
  if (!j || !okKey(mk) || sha(mk) !== j.check) return false;
  try {
    // (the copy of before, `key`, stays for the app it belongs to)
    write({ ...j, keys: { ...j.keys, [me()]: Buffer.from(await enc(mk)).toString('base64') }, at: Date.now() });
    return true;
  } catch { return false; }
}

/** Only the pages of the site of the apps, never another page that a window might show. */
const ours = (e) => { try { return new URL(e.senderFrame?.url || e.sender.getURL()).origin === env.ORIGIN; } catch { return false; } };
function register() {
  ipcMain.handle('desk-touchid-state', async (e, id) => (ours(e) ? state(String(id || '')) : ''));
  ipcMain.handle('desk-touchid-keep', async (e, id, mk, reason) => (ours(e) ? keep(id, mk, reason) : 'failed'));
  ipcMain.handle('desk-touchid-open', async (e, id, reason) => (ours(e) ? open(String(id || ''), reason) : { status: 'failed' }));
  ipcMain.handle('desk-touchid-renew', (e, mk) => (ours(e) ? renew(String(mk || '')) : false));
  ipcMain.handle('desk-touchid-forget', (e) => { if (ours(e)) forget(); return true; });
}

module.exports = { register };
