/**
 * The Vault: the diary is opened and closed in this browser with the Vault of SavDrive (the same Vault and the same PIN:
 * ../../savdrive/assets/vaultcore.js), as the codes of SavAuthenticator and the Vault albums of SavPhotos.
 *
 * Keys (Web Crypto, nothing else): the PIN (or the recovery password) opens the master key of the Vault, as in SavDrive;
 * from it come, by HKDF-SHA-256 with names of their own, the key of the pages (AES-256-GCM), the key of the photos
 * (AES-256-GCM) and the proof the server of SavDiary asks for every change (it keeps only its SHA-256). The master key is
 * wiped as soon as they are made; they live only in the memory of this page, and nothing of them can be read back.
 *
 * Every page is encrypted on its own: a random nonce, its JSON padded to a multiple of 256 bytes (the length tells little),
 * its uid as associated data (a block copied to another row does not open). Every photo too, and its small copy apart:
 * the uid of the photo and which of the two as associated data. Locked, the page keeps only what the server keeps: blocks
 * it cannot read; the photos opened go from memory.
 * "Remember for 30 minutes" spares the PIN meanwhile, in every app that uses the Vault (vaultcore.js, remember).
 * The fingerprint, the face or a passkey can take the place of the PIN (../../savdrive/assets/vaultkeys.js).
 * It locks after some minutes without anything done (Settings › Security), when the person presses Lock, signs out or
 * closes the page.
 */
import { V, vaultSetup, subtle, keysOf, masterFrom, masterFromRecovery, lock as lockCore, lockNow, remember, recall, wish, forget, onLock, touch, vapi, rand, b64, unb64 } from '../../savdrive/assets/vaultcore.js';
import { vaultUi } from '../../savdrive/assets/vaultui.js';
import * as ui from './ui.js';
import { btn, dialog, h, toast } from './ui.js';
import { getLang, t } from './i18n.js';
import { S, api, keepRaw, photoBytes, setProof, tellCounts } from './store.js';
import { normalise } from './model.js';

export const AUTO = [5, 10, 15, 30, 60];
const autoMin = () => { try { const p = S.prefs || JSON.parse(localStorage.getItem('savdiary-prefs') || '{}'); return AUTO.includes(p.lock) ? p.lock : 15; } catch { return 15; } };
vaultSetup({
  base: '../savdrive/api/', request: (url, opts) => fetch(url, { credentials: 'same-origin', ...opts }), csrf: () => S.csrf, lang: getLang,
  autoMin, onAutoLock: () => toast(t('locked_auto'), 'neutral', { icon: 'lock' }), unreadable: () => '—',
});
setProof(() => V.K?.dyProof || '');

const te = new TextEncoder(), td = new TextDecoder();
const hex = (buf) => [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, '0')).join('');
const gcm = (iv, ad) => ({ name: 'AES-GCM', iv, additionalData: te.encode(ad) });
const AAD = (uid) => 'savdiary-page-v1|' + uid;
const PAD = (uid, which) => 'savdiary-photo-v1|' + uid + '|' + which;

export const isOpen = () => !!V.K?.pages;
/** What the Vault said the last time it was asked (null: nothing wrong): vault_none, not_activated, network… */
export let vaultError = null;

/** The keys of SavDiary from the master key of the Vault (its bytes are wiped by the caller). */
async function keysFrom(mk) {
  const base = await subtle.importKey('raw', mk, 'HKDF', false, ['deriveKey', 'deriveBits']);
  const salt = new Uint8Array(32);
  const key = (info) => subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt, info: te.encode(info) }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const pages = await key('savdiary-pages-v1'), photos = await key('savdiary-photos-v1');
  const dyProof = hex(await subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info: te.encode('savdiary-proof-v1') }, base, 256));
  return { pages, photos, dyProof };
}

/** The photos opened (uid|size -> blob: address), gone when the Vault locks. */
const seen = new Map();
/** Locked: the pages opened, their keys and the photos go from memory; the page draws itself again (event dy-lock). */
onLock.add(() => { S.items.clear(); for (const u of seen.values()) if (typeof u === 'string') URL.revokeObjectURL(u); seen.clear(); tellCounts(); dispatchEvent(new CustomEvent('dy-lock')); });
/** Lock pressed, or signing out: closed, and no longer remembered. */
export const lock = () => { if (V.K) lockNow(); else forget(); };

// ------------------------------------------------------------------ one page, encrypted and opened

const cat = (a, b) => { const o = new Uint8Array(a.length + b.length); o.set(a); o.set(b, a.length); return o; };
export async function seal(uid, page) {
  let json = JSON.stringify({ v: 1, ...page });
  json += ' '.repeat((256 - (te.encode(json).length % 256)) % 256);
  const iv = rand(12);
  return b64(cat(iv, new Uint8Array(await subtle.encrypt(gcm(iv, AAD(uid)), V.K.pages, te.encode(json)))));
}
/** A page of the server, opened: {uid, rev, created, updated, trashed, page} or {…, bad: true} when it does not open. */
export async function open(x) {
  const base = { uid: x.uid, rev: x.rev, created: x.created, updated: x.updated, trashed: x.trashed || null };
  try {
    const u = unb64(x.data);
    const page = normalise(JSON.parse(td.decode(await subtle.decrypt(gcm(u.subarray(0, 12), AAD(x.uid)), V.K.pages, u.subarray(12)))));
    return page ? { ...base, page } : { ...base, bad: true };
  } catch { return { ...base, bad: true }; }
}
/** Every page of the server opened again (after a reload, an unlock). */
export async function openAll() {
  if (!isOpen()) return;
  const list = await Promise.all([...S.raw.values()].map(open));
  S.items = new Map(list.map((x) => [x.uid, x]));
  tellCounts();
}
/** The pages kept by the server that this key cannot open (made with a Vault that was reset): they can only be deleted. */
export const foreign = () => S.items.size > 0 && [...S.items.values()].every((x) => x.bad);

// ------------------------------------------------------------------ photos

/** A photo encrypted: the picture and its small copy (JPEG bytes), each on its own. */
export async function sealPhoto(uid, full, thumb) {
  const one = async (bytes, which) => { const iv = rand(12); return b64(cat(iv, new Uint8Array(await subtle.encrypt(gcm(iv, PAD(uid, which)), V.K.photos, bytes)))); };
  return { data: await one(full, 'full'), thumb: await one(thumb, 'thumb') };
}
/** A photo of the diary as an address the page can show (blob:), opened in this browser; kept while the Vault is open. */
export async function photoUrl(uid, which = 'thumb') {
  const k = uid + '|' + which;
  if (seen.has(k)) return seen.get(k);
  const p = (async () => {
    const u = await photoBytes(uid, which);
    if (!isOpen()) throw Object.assign(new Error(), { code: 'dy_locked' });
    const plain = await subtle.decrypt(gcm(u.subarray(0, 12), PAD(uid, which)), V.K.photos, u.subarray(12));
    const url = URL.createObjectURL(new Blob([plain], { type: 'image/jpeg' }));
    if (isOpen()) seen.set(k, url); else URL.revokeObjectURL(url);
    return url;
  })();
  seen.set(k, p);
  try { return await p; } catch (e) { seen.delete(k); throw e; }
}
/** The bytes of a photo, opened (a backup). */
export async function photoPlain(uid, which = 'full') {
  const u = await photoBytes(uid, which);
  return new Uint8Array(await subtle.decrypt(gcm(u.subarray(0, 12), PAD(uid, which)), V.K.photos, u.subarray(12)));
}

// ------------------------------------------------------------------ unlocking

/** The Vault made, its PIN, its recovery password and its passkeys changed, without going to SavDrive (../../savdrive/assets/vaultui.js). */
export const vaults = vaultUi(ui, { lang: getLang, email: () => S.user?.email || '' });
/** The form that makes the Vault, on the page: the diary opens with it as soon as it is made; done() after. */
export const vaultForm = (done) => vaults.setupBox({ why: t('need_vault_t'), done: () => { vaultError = null; done(); }, opened: async (mk, until) => {
  V.K = { ...(await keysOf(mk)), ...(await keysFrom(mk)) };
  V.rememberUntil = until;
  touch();
  await ensureSetup();
  await openAll();
} });

/**
 * Opens the Vault with its PIN, or with the recovery password (a dialog): true when it is open. Without a Vault yet it is
 * made in a dialog (ask: false: vaultError says so, and the page shows the same form, vaultForm). When it cannot be used
 * (SavDrive not active for the account, no network) vaultError says why.
 */
export async function unlock({ ask = true } = {}) {
  if (isOpen()) return true;
  if (!subtle) { vaultError = 'no_crypto'; return false; }
  let st;
  try { st = await vapi('vault.state'); vaultError = null; } catch (e) { vaultError = e.code || 'server'; return false; }
  const openWith = async (mk, keep, until = 0) => {
    try { V.K = { ...(await keysOf(mk)), ...(await keysFrom(mk)) }; V.rememberUntil = until; if (keep) await remember(mk); } finally { mk.fill(0); }
    touch();
    // whoever opens the Vault stops a reset asked by somebody who had lost both the PIN and the recovery password
    if (st.reset) await vapi('vault.keep', {}).catch(() => {});
    await ensureSetup();
    await openAll();
  };
  if (!st.setup) {
    if (!ask) { vaultError = 'vault_none'; return false; }
    await vaults.setupDialog({ why: t('need_vault_t'), opened: async (mk, until) => { st = await vapi('vault.state'); await openWith(mk, false, until); } });
    if (!isOpen()) vaultError = null;
    return isOpen();
  }
  const r = await recall(); // remembered less than 30 minutes ago, here or in another app: no PIN
  if (r) { try { await openWith(r.mk, false, r.until); return true; } catch (e) { lockCore(); vaultError = e.code || 'server'; return false; } }
  // the fingerprint or the passkey, where this device has one (../../savdrive/assets/vaultkeys.js); closed, the PIN
  if (await vaults.openNow(st, (mk) => openWith(mk, wish()))) return true;
  const digits = [6, 8].includes(st.key?.digits) ? st.key.digits : 6;
  return new Promise((res) => {
    let ok = false, recovery = false, pin;
    const field = () => {
      if (recovery) return h('sav-input', { label: t('va_recovery'), placeholder: 'XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX', autocomplete: 'off', spellcheck: 'false', class: 'varec' });
      const f = h('sav-otp.vapin', { label: t('va_pin'), length: digits, type: 'numeric', mask: true });
      f.addEventListener('sav-complete', () => d.primary?.click());
      return f;
    };
    const keep = h('sav-switch', { checked: wish() || null }, t('va_remember'));
    const wrong = h('sav-alert', { variant: 'danger', hidden: true });
    const text = h('p', t('va_unlock_text', { n: digits }));
    const swap = btn(t('va_use_recovery'), { size: 'sm', appearance: 'ghost', icon: 'key-round', onclick: () => {
      recovery = !recovery;
      text.textContent = recovery ? t('va_recovery_text') : t('va_unlock_text', { n: digits });
      swap.textContent = recovery ? t('va_use_pin') : t('va_use_recovery');
      wrong.hidden = true;
      const f = field(); pin.replaceWith(f); pin = f; setTimeout(() => pin.focus?.(), 30);
    } });
    const d = dialog({
      title: t('va_unlock_title'), width: '27rem', cls: 'vadlg',
      body: h('div.vask', text, (pin = field()), keep, h('div.vways', vaults.quick(st, async (mk) => { wish(!!keep.checked); await openWith(mk, keep.checked); ok = true; d.hide(); }), swap), wrong),
      actions: [{ label: t('cancel') }, {
        label: t('va_unlock'), primary: true, icon: 'lock-open', run: async () => {
          const v = String(pin.value || '').trim();
          if (!recovery && !new RegExp(`^\\d{${digits}}$`).test(v)) return false;
          if (recovery && !v) return false;
          const mk = recovery ? await masterFromRecovery(st, v) : await masterFrom(st, v);
          if (!mk) {
            await new Promise((r) => setTimeout(r, 800));
            wrong.textContent = t(recovery ? 'va_wrong_recovery' : 'va_wrong');
            wrong.hidden = false;
            if (!recovery) { const f = field(); pin.replaceWith(f); pin = f; setTimeout(() => pin.focus?.(), 30); }
            return false;
          }
          wish(!!keep.checked);
          await openWith(mk, keep.checked);
          ok = true;
          return undefined;
        },
      }],
      onclose: () => res(ok),
    });
    setTimeout(() => pin.focus?.(), 120);
  });
}

/** The first time the Vault opens here, the server learns the proof of this key (only its SHA-256). */
async function ensureSetup() {
  if (S.setup) return;
  await api('dy.setup', { proof: V.K.dyProof });
  S.setup = true;
}

/**
 * A change of the diary. dy_locked with no page kept: the key of the diary changed (the Vault of SavDrive was made again)
 * and there is nothing to lose, so the server learns the new proof and the change goes again.
 */
async function change(r, body) {
  try { return await api(r, body); } catch (e) {
    if (e.code === 'dy_setup' || (e.code === 'dy_locked' && S.raw.size === 0)) { S.setup = false; await api('dy.setup', { proof: V.K.dyProof }); S.setup = true; return api(r, body); }
    throw e;
  }
}
export const newUid = () => b64(rand(12)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/** A new page, or a change of one ({uid, rev} of the page changed, or only {uid} for a page not saved yet): the page as the server keeps it now. */
export async function putPage(page, was) {
  const id = was?.uid || newUid();
  let r;
  try { r = await change('dy.put', { uid: id, data: await seal(id, page), rev: was?.rev, photos: page.photos.map((p) => p.uid) }); } catch (e) {
    // changed meanwhile on another device: the page as it is now is kept, and the caller says so
    if (e.code === 'conflict' && e.data?.item) { keepRaw([e.data.item]); const y = await open(e.data.item); S.items.set(y.uid, y); tellCounts(); }
    throw e;
  }
  keepRaw([r.item]);
  const x = await open(r.item);
  S.items.set(x.uid, x);
  tellCounts();
  return x;
}
/** Many new pages at once (a backup): how many were added. pages: [{uid?, page}] */
export async function addPages(list) {
  let n = 0;
  for (let i = 0; i < list.length; i += 100) {
    const part = await Promise.all(list.slice(i, i + 100).map(async (p) => { const id = p.uid || newUid(); return { uid: id, data: await seal(id, p.page) }; }));
    const r = await change('dy.import', { items: part });
    keepRaw(r.items);
    for (const x of await Promise.all(r.items.map(open))) S.items.set(x.uid, x);
    n += r.items.length;
  }
  tellCounts();
  return n;
}
/** A photo sent for a page (saved or not yet): {uid, w, h}. A backup brought back keeps the uid of its photos. */
export async function sendPhoto(item, full, thumb, w, h, uid = newUid()) {
  await change('dy.photo.put', { uid, item, ...(await sealPhoto(uid, full, thumb)) });
  return { uid, w, h };
}
/** Photos taken away from a page before it was saved. */
export const dropPhotos = (uids) => (uids.length ? change('dy.photo.drop', { uids }) : null);
/** Into the trash (on) or back from it. */
export async function trashPages(uids, on) {
  const r = await change('dy.trash', { uids, on });
  keepRaw(r.items);
  for (const x of await Promise.all(r.items.map(open))) S.items.set(x.uid, x);
  tellCounts();
}
/** Deleted for good (only pages in the trash), with their photos. */
export async function deletePages(uids) {
  await change('dy.delete', { uids });
  for (const id of uids) { S.raw.delete(id); S.items.delete(id); }
  tellCounts();
}
export async function emptyTrash() {
  await change('dy.empty', {});
  for (const [id, x] of [...S.raw]) if (x.trashed) { S.raw.delete(id); S.items.delete(id); }
  tellCounts();
}
