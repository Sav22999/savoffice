/**
 * The Vault opened without typing the PIN: with a passkey (Touch ID, Face ID, Windows Hello, the password manager, a
 * security key) in the browsers, with the fingerprint or the face in the apps for Android. The PIN always works too. Shared
 * by every app that uses the Vault, as vaultcore.js; its windows are in vaultui.js.
 *
 * Neither of them is a sign-in: they give a secret that unwraps the master key here, as the PIN does.
 *   - a passkey: made for the Vault alone, with the extension PRF of WebAuthn. After the fingerprint, the face or the PIN of
 *     the device it gives a secret of 32 bytes, always the same for that passkey, that nobody else can have. From it comes
 *     (HKDF-SHA-256) the key that wraps the master key (AES-256-GCM); the server keeps the wrapped key next to the id of the
 *     passkey (lib/vault.php, vault_passkeys) and never sees the secret. So a passkey opens the Vault on every device that
 *     has it, in every app, and removed here it opens it nowhere
 *   - the app for Android (a WebView has no passkeys): a key of the Android Keystore that wants the fingerprint or the face
 *     at every use and is destroyed when one is added to the device. The master key encrypted with it stays in that app, on
 *     that device (mobile/android/core: Biometrics.java, through window.SavOfficeAndroid)
 *   - SavOffice for Mac (macOS gives passkeys only to the browsers): Touch ID. The master key stays on that Mac, encrypted
 *     with its keychain, and the app gives it back after Touch ID; the PIN again every 30 days, and a new PIN turns it off
 *     (desktop/src/touchid.js, through window.SavOfficeDesktop.touchId)
 */
import { b64, rand, subtle, unb64, unwrap, vapi, wrap } from './vaultcore.js';

const te = new TextEncoder();
const oops = (code) => Object.assign(new Error(code), { code });
const RP = () => ({ id: location.hostname, name: 'SavOffice Vault' });
/** What every passkey is asked (it answers with a secret of its own): never to be changed, or the passkeys made so far open nothing. */
const asked = async () => new Uint8Array(await subtle.digest('SHA-256', te.encode('savoffice-vault-passkey-v1')));
/** This Vault of this account (a Vault made again is another one). */
const vaultId = async (st, email) => new Uint8Array(await subtle.digest('SHA-256', te.encode(`savoffice-vault|${email}|${st.key.created}`)));
/** The person closed the window of the system, or let it expire: nothing to say. */
const closed = (e) => e?.name === 'NotAllowedError' || e?.name === 'AbortError';

/** The app for Android, when it can do it. */
const A = () => (typeof window.SavOfficeAndroid?.bioState === 'function' ? window.SavOfficeAndroid : null);
/** SavOffice for Mac, when it has Touch ID for the Vault. */
const M = () => (typeof window.SavOfficeDesktop?.touchId?.state === 'function' ? window.SavOfficeDesktop.touchId : null);
/** This Vault of this account with this PIN, for Touch ID: a new PIN, on any device, makes it another one (turned off). */
const macId = async (st, email) => b64(new Uint8Array(await subtle.digest('SHA-256', te.encode(`savoffice-vault-mac|${email}|${st.key.created}|${st.key.wrapPass}`))));
/**
 * 'android' (the app: fingerprint or face), 'mac' (SavOffice for Mac: Touch ID), 'web' (passkeys) or '' (neither: SavOffice
 * for Windows and Linux and a Mac without Touch ID, where the systems give no passkeys to the app, an older browser, a device
 * without a fingerprint or a face set up).
 */
export async function keysKind() {
  if (!subtle) return '';
  if (A()) return A().bioState('') === '' ? '' : 'android';
  if (M()) { try { return (await M().state('')) === '' ? '' : 'mac'; } catch { return ''; } }
  if (window.SavOfficeDesktop || window.SavOfficeAndroid || !window.PublicKeyCredential || !navigator.credentials?.create) return '';
  try { return (await window.PublicKeyCredential.getClientCapabilities?.())?.['extension:prf'] === false ? '' : 'web'; } catch { return 'web'; }
}

// ------------------------------------------------------------------ passkeys

async function wrapKey(secret) {
  const base = await subtle.importKey('raw', secret, 'HKDF', false, ['deriveKey']);
  return subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: te.encode('savoffice-vault-passkey-v1') }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
/** One of these passkeys (ids in base64), chosen and used by the person: {cred, secret}. */
async function use(ids) {
  const c = await navigator.credentials.get({ publicKey: {
    challenge: rand(32), rpId: RP().id, userVerification: 'required', timeout: 120000,
    allowCredentials: ids.map((id) => ({ type: 'public-key', id: unb64(id) })), extensions: { prf: { eval: { first: await asked() } } },
  } });
  return { cred: b64(c.rawId), secret: c.getClientExtensionResults().prf?.results?.first || null };
}

/** A name people recognise in the list: the system and the browser the passkey was made with. */
function deviceName() {
  const u = navigator.userAgent, has = (re) => re.test(u);
  const system = has(/iPhone/) ? 'iPhone' : has(/iPad/) || (has(/Macintosh/) && navigator.maxTouchPoints > 1) ? 'iPad' : has(/Macintosh/) ? 'Mac' : has(/Windows/) ? 'Windows' : has(/Android/) ? 'Android' : has(/CrOS/) ? 'ChromeOS' : has(/Linux/) ? 'Linux' : '';
  const browser = has(/Edg/) ? 'Edge' : has(/OPR\//) ? 'Opera' : has(/Firefox|FxiOS/) ? 'Firefox' : has(/Chrome|CriOS/) ? 'Chrome' : has(/Safari/) ? 'Safari' : '';
  return [system, browser].filter(Boolean).join(' · ') || 'Passkey';
}
/** A passkey no longer of use: the password manager of the system is told, where it listens. */
function drop(cred) {
  try { window.PublicKeyCredential?.signalUnknownCredential?.({ rpId: RP().id, credentialId: cred.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') })?.catch?.(() => {}); } catch { /* not there */ }
}

/**
 * A new passkey for the Vault (mk: its master key, not wiped here; the Vault is open, so vapi sends its proof): the list of
 * the passkeys after. Errors: key_cancelled, key_have (this device has one already), key_none (no secret with it), key_failed.
 */
export async function addPasskey(st, mk, email) {
  let c, secret;
  try {
    c = await navigator.credentials.create({ publicKey: {
      rp: RP(), challenge: rand(32), user: { id: await vaultId(st, email), name: email, displayName: 'SavOffice Vault' }, timeout: 120000, attestation: 'none',
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], excludeCredentials: (st.key.passkeys || []).map((p) => ({ type: 'public-key', id: unb64(p.cred) })),
      authenticatorSelection: { residentKey: 'preferred', userVerification: 'required' }, extensions: { prf: { eval: { first: await asked() } } },
    } });
    const prf = c.getClientExtensionResults().prf;
    // some give the secret at once, others only when the passkey is used
    secret = prf?.results?.first || (prf?.enabled ? (await use([b64(c.rawId)])).secret : null);
  } catch (e) {
    if (c) drop(b64(c.rawId));
    throw oops(e?.name === 'InvalidStateError' ? 'key_have' : closed(e) ? 'key_cancelled' : 'key_failed');
  }
  const cred = b64(c.rawId);
  if (!secret) { drop(cred); throw oops('key_none'); }
  try {
    const r = await vapi('vault.passkey.add', { cred, name: deviceName(), wrap: await wrap(await wrapKey(secret), mk) });
    return r.passkeys;
  } catch (e) { drop(cred); throw e; }
}
/** That passkey opens the Vault no more, on any device (the Vault is open): the list after. */
export async function removePasskey(p) {
  const r = await vapi('vault.passkey.remove', { id: p.id });
  drop(p.cred);
  return r.passkeys;
}

// ------------------------------------------------------------------ the app for Android

const waiting = new Map();
let calls = 0;
/** One question to the app: {status: ok | cancelled | gone | failed, data}. */
const ask = (f, ...args) => new Promise((res) => {
  window.__savofficeBio = (n, status, data) => { const done = waiting.get(n); waiting.delete(n); done?.({ status, data }); };
  const n = ++calls;
  waiting.set(n, res);
  A()[f](n, ...args);
});
const bioId = async (st, email) => b64(await vaultId(st, email));
/**
 * Touch ID in SavOffice for Mac for this Vault: '' (not there), 'off', 'on', 'expired' (the PIN once, then on again) or 'pin'
 * (turned on in another app of SavOffice on this Mac: the PIN once in this one, then on here too).
 */
const macState = async (st, email) => (M() && st.key ? M().state(await macId(st, email)) : '');
/** Whether the fingerprint, the face or Touch ID opens this Vault in this app. */
export const bioOn = async (st, email) => (M() ? (await macState(st, email)) === 'on' : !!A() && !!st.key && A().bioState(await bioId(st, email)) === 'on');
/**
 * From now on (mk: not wiped here). title, cancel: the words of the window of Android; reason: of the one of macOS ("SavOffice
 * is trying to …"). Errors: key_cancelled, key_failed.
 */
export async function bioKeep(st, mk, email, { title, cancel, reason }) {
  if (M()) {
    const s = await M().keep(await macId(st, email), b64(mk), reason);
    if (s !== 'ok') throw oops(s === 'cancelled' ? 'key_cancelled' : 'key_failed');
    return;
  }
  const r = await ask('bioKeep', await bioId(st, email), b64(mk), title, cancel);
  if (r.status !== 'ok') throw oops(r.status === 'cancelled' ? 'key_cancelled' : 'key_failed');
}
/** Only the PIN again in this app. */
export const bioForget = async () => { if (M()) await M().forget(); else A()?.bioForget(); };

// ------------------------------------------------------------------ opening

/** How the Vault can be opened here without the PIN: {kind ('': not on this device), can: something is set up}. */
export async function keysState(st, email) {
  const kind = await keysKind();
  if (kind === 'mac') { const s = await macState(st, email); return { kind, can: s === 'on', expired: s === 'expired', here: s === 'pin' }; }
  return { kind, can: kind === 'android' ? await bioOn(st, email) : kind === 'web' && !!st.key?.passkeys?.length };
}
/**
 * The master key, after the fingerprint, the face or the passkey (whoever gets it wipes it); null when the person closed the
 * window. Errors: key_gone (the fingerprints of the device changed: only the PIN, then set up again), key_gone_mac (a new PIN),
 * key_here (Touch ID turned on in another app of SavOffice for Mac: the PIN once here),
 * key_expired (30 days: the PIN once), key_none, key_failed.
 */
export async function masterFromKeys(st, email, { title, cancel, reason }) {
  if (M()) {
    const r = await M().open(await macId(st, email), reason);
    if (r?.status === 'ok') return unb64(r.data);
    if (r?.status === 'cancelled') return null;
    throw oops(r?.status === 'expired' ? 'key_expired' : r?.status === 'pin' ? 'key_here' : r?.status === 'gone' ? 'key_gone_mac' : 'key_failed');
  }
  if (A()) {
    const r = await ask('bioOpen', await bioId(st, email), title, cancel);
    if (r.status === 'ok') return unb64(r.data);
    if (r.status === 'cancelled') return null;
    throw oops(r.status === 'gone' ? 'key_gone' : 'key_failed');
  }
  let x;
  try { x = await use(st.key.passkeys.map((p) => p.cred)); } catch (e) { if (closed(e)) return null; throw oops('key_failed'); }
  const p = st.key.passkeys.find((y) => y.cred === x.cred);
  if (!p || !x.secret) throw oops('key_none');
  let mk;
  try { mk = await unwrap(await wrapKey(x.secret), p.wrap); } catch { throw oops('key_failed'); }
  return mk;
}
