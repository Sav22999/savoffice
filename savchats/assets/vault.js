/**
 * The Vault: SavChats opens and closes in this browser with the Vault of SavDrive (the same Vault and the same PIN:
 * ../../savdrive/assets/vaultcore.js), as SavDiary, SavAuthenticator and the Vault albums of SavPhotos.
 *
 * Keys (Web Crypto, nothing else). The PIN (or the recovery password) opens the master key of the Vault, as in SavDrive; from
 * it come, by HKDF-SHA-256 with names of their own:
 *   - the key of the archive (AES-256-GCM): settings, contacts, chats and messages, each item on its own (a random nonce, its
 *     JSON padded, its uid and kind as associated data: a block copied to another row does not open);
 *   - the key of the private key (AES-256-GCM): the private key of the account (ECDH P-256, made in this browser the first
 *     time) is kept by the server only encrypted with it (keybox), so every device of the account has the same identity;
 *   - the key of the names (HMAC-SHA-256): the uid of a message in the archive is an HMAC of its id, the same on every device
 *     (a message fetched by two devices at once is kept once) and telling the server nothing;
 *   - the key of the .savcha files (AES-256-GCM): a chat or the whole archive exported (backup.js), opened again only
 *     by this account with the same Vault;
 *   - the proof the server asks for every change (it keeps only its SHA-256).
 * The master key is wiped as soon as they are made; they live only in the memory of this page, the private key as a key that
 * cannot be read back. The messages between two people use other keys, made from their two keys (crypto.js).
 * "Remember for 30 minutes" spares the PIN meanwhile, in every app that uses the Vault (vaultcore.js, remember).
 * The fingerprint, the face or a passkey can take the place of the PIN (../../savdrive/assets/vaultkeys.js).
 * It locks after some minutes without anything done (Settings › Security), when the person presses Lock, signs out or closes
 * the page; while it is closed nothing arrives (the messages wait on the server, encrypted).
 */
import { V, vaultSetup, subtle, keysOf, masterFrom, masterFromRecovery, lock as lockCore, lockNow, remember, recall, wish, forget, onLock, touch, vapi, rand, b64, unb64 } from '../../savdrive/assets/vaultcore.js';
import { vaultUi } from '../../savdrive/assets/vaultui.js';
import * as ui from './ui.js';
import { btn, dialog, h, toast } from './ui.js';
import { getLang, t } from './i18n.js';
import { S, api, setProof, tell } from './store.js';

export const AUTO = [5, 10, 15, 30, 60, 240];
const autoMin = () => { try { const p = JSON.parse(localStorage.getItem('savchats-look') || '{}'); return AUTO.includes(p.lock) ? p.lock : 15; } catch { return 15; } };
vaultSetup({
  base: '../savdrive/api/', request: (url, opts) => fetch(url, { credentials: 'same-origin', ...opts }), csrf: () => S.csrf, lang: getLang,
  autoMin, onAutoLock: () => toast(t('locked_auto'), 'neutral', { icon: 'lock' }), unreadable: () => '—',
});
setProof(() => V.K?.chProof || '');

const te = new TextEncoder(), td = new TextDecoder();
const hex = (buf) => [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, '0')).join('');
export const b64u = (u) => b64(u).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export { rand, b64, unb64, subtle };

export const isOpen = () => !!(V.K?.arch && V.K?.priv);
/** What the Vault said the last time it was asked (null: nothing wrong): vault_none, not_activated, network, foreign… */
export let vaultError = null;

/** The keys of SavChats from the master key of the Vault (its bytes are wiped by the caller). */
async function keysFrom(mk) {
  const base = await subtle.importKey('raw', mk, 'HKDF', false, ['deriveKey', 'deriveBits']);
  const salt = new Uint8Array(32), info = (s) => ({ name: 'HKDF', hash: 'SHA-256', salt, info: te.encode(s) });
  const aes = { name: 'AES-GCM', length: 256 };
  return {
    arch: await subtle.deriveKey(info('savchats-archive-v1'), base, aes, false, ['encrypt', 'decrypt']),
    box: await subtle.deriveKey(info('savchats-keybox-v1'), base, aes, false, ['encrypt', 'decrypt']),
    names: await subtle.deriveKey(info('savchats-names-v1'), base, { name: 'HMAC', hash: 'SHA-256', length: 256 }, false, ['sign']),
    exp: await subtle.deriveKey(info('savchats-export-v1'), base, aes, false, ['encrypt', 'decrypt']),
    chProof: hex(await subtle.deriveBits(info('savchats-proof-v1'), base, 256)),
  };
}

/** Locked: everything opened goes from memory; the page draws itself again (event ch-lock). */
onLock.add(() => {
  S.contacts.clear(); S.convs.clear(); S.last.clear(); S.msgs.clear(); S.typing.clear(); S.prefs = {};
  dispatchEvent(new CustomEvent('ch-lock'));
});
/** Lock pressed, or signing out: closed, and no longer remembered. */
export const lock = () => { if (V.K) lockNow(); else forget(); };

// ------------------------------------------------------------------ one item of the archive, encrypted and opened

const AAD = (uid, kind) => te.encode(`savchats-item-v1|${kind}|${uid}`);
/** An item of the archive encrypted: JSON padded to 64 bytes (a message to 256), its uid and kind bound to it. */
export async function seal(uid, kind, obj) {
  let json = JSON.stringify({ v: 1, ...obj });
  const block = kind === 'm' ? 256 : 64;
  json += ' '.repeat((block - (te.encode(json).length % block)) % block);
  const iv = rand(12), ct = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv, additionalData: AAD(uid, kind) }, V.K.arch, te.encode(json)));
  const out = new Uint8Array(12 + ct.length);
  out.set(iv); out.set(ct, 12);
  return b64(out);
}
/** An item of the server opened: its object, or null when it does not open (made with another Vault). */
export async function open(x) {
  try {
    const u = unb64(x.data);
    return JSON.parse(td.decode(await subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12), additionalData: AAD(x.uid, x.kind) }, V.K.arch, u.subarray(12))));
  } catch { return null; }
}
/** A random uid (16 characters). */
/** Bytes sealed with the key of the .savcha files (a random nonce first). */
export async function sealExport(bytes) {
  const iv = rand(12), ct = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv, additionalData: te.encode('savchats-savcha-v1') }, V.K.exp, bytes));
  const out = new Uint8Array(12 + ct.length);
  out.set(iv); out.set(ct, 12);
  return out;
}
/** Bytes of a .savcha opened (null: made with another Vault, or damaged). */
export async function openExport(box) {
  try { return new Uint8Array(await subtle.decrypt({ name: 'AES-GCM', iv: box.slice(0, 12), additionalData: te.encode('savchats-savcha-v1') }, V.K.exp, box.slice(12))); } catch { return null; }
}
export const newUid = () => b64u(rand(12));
/** The uid of a message in the archive: an HMAC of its id, the same on every device of the account. */
export async function uidOf(mid) {
  const s = new Uint8Array(await subtle.sign('HMAC', V.K.names, te.encode('m|' + mid)));
  return b64u(s.subarray(0, 15));
}

// ------------------------------------------------------------------ the keys of the account

/**
 * The first time: the keys of the account made in this browser (ECDH P-256), the private one kept by the server only
 * encrypted with the key of the Vault; the server gives the SavChats ID. Afterwards: the private key opened from it.
 */
async function ensureKeys() {
  if (!S.setup || !S.me?.keybox) {
    const pair = await subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
    const pkcs8 = new Uint8Array(await subtle.exportKey('pkcs8', pair.privateKey));
    const iv = rand(12), ct = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv, additionalData: te.encode('savchats-keybox-v1') }, V.K.box, pkcs8));
    pkcs8.fill(0);
    const box = new Uint8Array(12 + ct.length);
    box.set(iv); box.set(ct, 12);
    const pub = b64(new Uint8Array(await subtle.exportKey('spki', pair.publicKey)));
    const r = await api('ch.setup', { proof: V.K.chProof, pub, keybox: b64(box) });
    S.me = r.me;
    S.setup = true;
  }
  const u = unb64(S.me.keybox);
  let pkcs8;
  try { pkcs8 = new Uint8Array(await subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12), additionalData: te.encode('savchats-keybox-v1') }, V.K.box, u.subarray(12))); } catch { throw Object.assign(new Error('foreign'), { code: 'foreign' }); }
  try { V.K.priv = await subtle.importKey('pkcs8', pkcs8, { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']); } finally { pkcs8.fill(0); }
}

/** The archive opened once the keys are there (the app sets it: data.js openArchive). */
let afterOpen = async () => {};
export const onOpen = (f) => { afterOpen = f; };

async function opened(mk, until, keep) {
  try { V.K = { ...(await keysOf(mk)), ...(await keysFrom(mk)) }; V.rememberUntil = until || 0; if (keep) await remember(mk); } finally { mk.fill(0); }
  touch();
  try { await ensureKeys(); } catch (e) { if (e.code === 'foreign') { vaultError = 'foreign'; V.K.priv = null; tell('vault'); return; } lockCore(); throw e; }
  vaultError = null;
  await afterOpen();
  tell('vault');
}

// ------------------------------------------------------------------ unlocking

/** The Vault made, its PIN, its recovery password and its passkeys changed, without going to SavDrive (../../savdrive/assets/vaultui.js). */
export const vaults = vaultUi(ui, { lang: getLang, email: () => S.user?.email || '' });
/** The form that makes the Vault, on the page: SavChats opens with it as soon as it is made; done() after. */
export const vaultForm = (done) => vaults.setupBox({ why: t('need_vault_t'), done: () => { done(); }, opened: (mk, until) => opened(new Uint8Array(mk), until, false) });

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
    if (st.reset) await vapi('vault.keep', {}).catch(() => {}); // whoever opens the Vault stops a reset asked by somebody who had lost both
    await opened(mk, until, keep);
  };
  if (!st.setup) {
    if (!ask) { vaultError = 'vault_none'; return false; }
    await vaults.setupDialog({ why: t('need_vault_t'), opened: async (mk, until) => { st = await vapi('vault.state'); await openWith(new Uint8Array(mk), false, until); } });
    return isOpen();
  }
  const r = await recall(); // remembered less than 30 minutes ago, here or in another app: no PIN
  if (r) { try { await openWith(r.mk, false, r.until); return isOpen(); } catch (e) { lockCore(); vaultError = e.code || 'server'; return false; } }
  // the fingerprint or the passkey, where this device has one (../../savdrive/assets/vaultkeys.js); closed, the PIN
  if (!ask) return false; // asked without a window: only what was remembered
  if (await vaults.openNow(st, (mk) => openWith(mk, wish()))) return isOpen();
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
      onclose: () => res(ok && isOpen()),
    });
    setTimeout(() => pin.focus?.(), 120);
  });
}

/** Keeps the Vault awake while the person uses SavChats (a message written, read, a chat opened). */
export const awake = () => { if (V.K) touch(); };
