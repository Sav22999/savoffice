/**
 * The Vault: the codes are opened and closed in this browser with the Vault of SavDrive (the same Vault and the same PIN:
 * ../../savdrive/assets/vaultcore.js), as the Vault albums of SavPhotos.
 *
 * Keys (Web Crypto, nothing else): the PIN (or the recovery password) opens the master key of the Vault, as in SavDrive;
 * from it come, by HKDF-SHA-256 with names of their own, the key of the codes (AES-256-GCM) and the proof the server of
 * SavAuthenticator asks for every change (it keeps only its SHA-256). The master key is wiped as soon as they are made; they
 * live only in the memory of this page, and nothing of them can be read back.
 *
 * Every code is encrypted on its own: a random nonce, its JSON padded to 64 bytes, its uid as associated data (a block copied
 * to another row does not open). Locked, the page keeps only what the server keeps: blocks it cannot read.
 * "Remember for 30 minutes" spares the PIN meanwhile, in every app that uses the Vault (vaultcore.js, remember).
 * The fingerprint, the face or a passkey can take the place of the PIN (../../savdrive/assets/vaultkeys.js).
 * It locks after some minutes without anything done (Settings › Security), when the person presses Lock, signs out or
 * closes the page.
 */
import { V, vaultSetup, subtle, keysOf, masterFrom, masterFromRecovery, lock as lockCore, lockNow, remember, recall, wish, forget, onLock, touch, vapi, rand, b64, unb64 } from '../../savdrive/assets/vaultcore.js';
import { vaultUi } from '../../savdrive/assets/vaultui.js';
import * as ui from './ui.js';
import { forgetKeys, normalise } from './otp.js';
import { btn, dialog, h, toast } from './ui.js';
import { getLang, t } from './i18n.js';
import { S, api, keepRaw, setProof, tellCounts } from './store.js';

export const AUTO = [1, 5, 10, 30, 60];
const autoMin = () => { try { const p = S.prefs || JSON.parse(localStorage.getItem('savauthenticator-prefs') || '{}'); return AUTO.includes(p.lock) ? p.lock : 5; } catch { return 5; } };
vaultSetup({
  base: '../savdrive/api/', request: (url, opts) => fetch(url, { credentials: 'same-origin', ...opts }), csrf: () => S.csrf, lang: getLang,
  autoMin, onAutoLock: () => toast(t('locked_auto'), 'neutral', { icon: 'lock' }), unreadable: () => '—',
});
setProof(() => V.K?.auProof || '');

const te = new TextEncoder(), td = new TextDecoder();
const hex = (buf) => [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, '0')).join('');
const AAD = (uid) => te.encode('savauthenticator-item-v1|' + uid);
const gcm = (iv, uid) => ({ name: 'AES-GCM', iv, additionalData: AAD(uid) });

export const isOpen = () => !!V.K?.codes;
/** What the Vault said the last time it was asked (null: nothing wrong): vault_none, not_activated, network… */
export let vaultError = null;

/** The keys of SavAuthenticator from the master key of the Vault (its bytes are wiped by the caller). */
async function keysFrom(mk) {
  const base = await subtle.importKey('raw', mk, 'HKDF', false, ['deriveKey', 'deriveBits']);
  const salt = new Uint8Array(32);
  const codes = await subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt, info: te.encode('savauthenticator-codes-v1') }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const auProof = hex(await subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info: te.encode('savauthenticator-proof-v1') }, base, 256));
  return { codes, auProof };
}

/** Locked: the codes opened, their keys and the HMAC keys go from memory; the page draws itself again (event au-lock). */
onLock.add(() => { S.items.clear(); forgetKeys(); tellCounts(); dispatchEvent(new CustomEvent('au-lock')); });
/** Lock pressed, or signing out: closed, and no longer remembered. */
export const lock = () => { if (V.K) lockNow(); else forget(); };

// ------------------------------------------------------------------ one code, encrypted and opened

export async function seal(uid, code) {
  let json = JSON.stringify({ v: 1, ...code });
  json += ' '.repeat((64 - (te.encode(json).length % 64)) % 64);
  const iv = rand(12), ct = new Uint8Array(await subtle.encrypt(gcm(iv, uid), V.K.codes, te.encode(json)));
  const out = new Uint8Array(12 + ct.length);
  out.set(iv); out.set(ct, 12);
  return b64(out);
}
/** A code of the server, opened: {uid, rev, created, updated, trashed, code} or {…, bad: true} when it does not open. */
export async function open(x) {
  const base = { uid: x.uid, rev: x.rev, created: x.created, updated: x.updated, trashed: x.trashed || null };
  try {
    const u = unb64(x.data);
    const j = JSON.parse(td.decode(await subtle.decrypt(gcm(u.subarray(0, 12), x.uid), V.K.codes, u.subarray(12))));
    const code = normalise(j);
    return code ? { ...base, code } : { ...base, bad: true };
  } catch { return { ...base, bad: true }; }
}
/** Every code of the server opened again (after a reload, an unlock). */
export async function openAll() {
  if (!isOpen()) return;
  const list = await Promise.all([...S.raw.values()].map(open));
  S.items = new Map(list.map((x) => [x.uid, x]));
  tellCounts();
}
/** The codes kept by the server that this key cannot open (made with a Vault that was reset): they can only be deleted. */
export const foreign = () => S.items.size > 0 && [...S.items.values()].every((x) => x.bad);

// ------------------------------------------------------------------ unlocking

/** The Vault made, its PIN, its recovery password and its passkeys changed, without going to SavDrive (../../savdrive/assets/vaultui.js). */
export const vaults = vaultUi(ui, { lang: getLang, email: () => S.user?.email || '' });
/** The form that makes the Vault, on the page: the codes open with it as soon as it is made; done() after. */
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
  await api('au.setup', { proof: V.K.auProof });
  S.setup = true;
}

/**
 * A change of the codes. au_locked with no code kept: the key of the codes changed (the Vault of SavDrive was made again)
 * and there is nothing to lose, so the server learns the new proof and the change goes again.
 */
async function change(r, body) {
  try { return await api(r, body); } catch (e) {
    if (e.code === 'au_setup' || (e.code === 'au_locked' && S.raw.size === 0)) { S.setup = false; await api('au.setup', { proof: V.K.auProof }); S.setup = true; return api(r, body); }
    throw e;
  }
}
const uid = () => { const b = rand(12); return b64(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };

/** A new code, or a change of one ({uid, rev} of the code changed): the opened code as the server keeps it now. */
export async function putCode(code, was) {
  const id = was?.uid || uid();
  let r;
  try { r = await change('au.put', { uid: id, data: await seal(id, code), rev: was?.rev }); } catch (e) {
    // changed meanwhile on another device: the code as it is now is kept and shown, and the change can be made again
    if (e.code === 'conflict' && e.data?.item) { keepRaw([e.data.item]); const y = await open(e.data.item); S.items.set(y.uid, y); tellCounts(); }
    throw e;
  }
  keepRaw([r.item]);
  const x = await open(r.item);
  S.items.set(x.uid, x);
  tellCounts();
  return x;
}
/** Many new codes at once (an import, a backup): how many were added. */
export async function addCodes(codes) {
  let n = 0;
  for (let i = 0; i < codes.length; i += 200) {
    const part = await Promise.all(codes.slice(i, i + 200).map(async (c) => { const id = uid(); return { uid: id, data: await seal(id, c) }; }));
    const r = await change('au.import', { items: part });
    keepRaw(r.items);
    for (const x of await Promise.all(r.items.map(open))) S.items.set(x.uid, x);
    n += r.items.length;
  }
  tellCounts();
  return n;
}
/** Into the trash (on) or back from it. */
export async function trashCodes(uids, on) {
  const r = await change('au.trash', { uids, on });
  keepRaw(r.items);
  for (const x of await Promise.all(r.items.map(open))) S.items.set(x.uid, x);
  tellCounts();
}
/** Deleted for good (only codes in the trash). */
export async function deleteCodes(uids) {
  await change('au.delete', { uids });
  for (const id of uids) { S.raw.delete(id); S.items.delete(id); }
  tellCounts();
}
export async function emptyTrash() {
  await change('au.empty', {});
  for (const [id, x] of [...S.raw]) if (x.trashed) { S.raw.delete(id); S.items.delete(id); }
  tellCounts();
}
