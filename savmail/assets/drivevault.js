/**
 * The Vault of SavOffice opens SavMail, and nothing else does (the same Vault, PIN and recovery password as in SavDrive, SavPhotos and
 * SavAuthenticator: ../../savdrive/assets/vaultcore.js).
 *
 * The PIN never leaves this browser: it opens the master key of the Vault here, and from it comes, by HKDF-SHA-256 with a
 * name of SavMail's own, the key sent to the server of SavMail (ml.vault.link, ml.unlock), which locks and opens with it
 * the key of the addresses (lib/vault.php). Nothing else of the Vault can be had back from that key. The master key is
 * wiped as soon as it is made, and the Vault itself does not stay open in this page. "Remember for 30 minutes" spares the PIN
 * meanwhile, in every app that uses the Vault (vaultcore.js, remember): then a press is enough. The fingerprint, the face or
 * a passkey can take the place of the PIN, which always works too (../../savdrive/assets/vaultkeys.js).
 */
import { V, vaultSetup, subtle, keysOf, masterFrom, masterFromRecovery, lock, remember, recall, wish, forget, vapi, b64 } from '../../savdrive/assets/vaultcore.js';
import { vaultUi } from '../../savdrive/assets/vaultui.js';
import * as ui from './ui.js';
import { btn, errText, h, primary, put, toast } from './ui.js';
import { getLang, t } from './i18n.js';
import { S, api, takeState } from './store.js';

vaultSetup({ base: '../savdrive/api/', request: (url, opts) => fetch(url, { credentials: 'same-origin', ...opts }), csrf: () => S.csrf, lang: getLang });

const b64url = (buf) => b64(buf).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/** The key of SavMail, from the master key of the Vault (32 bytes, base64url). */
async function mailKey(mk) {
  const base = await subtle.importKey('raw', mk, 'HKDF', false, ['deriveBits']);
  return b64url(new Uint8Array(await subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: new TextEncoder().encode('savmail-vault-key-v1') }, base, 256)));
}

/** The Vault of the account (vault.state), or {why}: no_crypto, vault_none, not_activated, network… */
export async function vaultState() {
  if (!subtle) return { why: 'no_crypto' };
  try { const st = await vapi('vault.state'); return st.setup && st.key ? st : { why: 'vault_none' }; } catch (e) { return { why: e.code || 'server' }; }
}
/** Why the Vault cannot be used, in words. */
export const whyText = (why) => t(['no_crypto', 'vault_none', 'not_activated', 'network'].includes(why) ? 'dv_' + why : 'dv_error');

/** The key of SavMail when the Vault is remembered (less than 30 minutes ago, here or in another app), or null. */
async function rememberedKey() {
  const r = await recall();
  if (!r) return null;
  try { return await mailKey(r.mk); } finally { r.mk.fill(0); }
}
/** The Vault no longer remembered: SavMail locked on this device must not open again without the PIN. */
export const forgetVault = () => { askedKey = true; return forget(); };
let askedKey = false; // the fingerprint or the passkey asked by itself once, when the page opens; then with its button

/** The Vault is remembered: one press, without the PIN (asked again if the time is over meanwhile: late()). */
function openBox({ label, done, late }) {
  const wrong = h('sav-alert', { variant: 'danger', hidden: true });
  const go = primary(label, { block: true, icon: 'lock-open', onclick: async () => {
    wrong.hidden = true;
    try { const key = await rememberedKey(); if (!key) return void late(); await done(key); } catch (e) { wrong.textContent = errText(e); wrong.hidden = false; }
  } });
  const box = h('div.vask', h('p.muted', t('dv_open_text')), wrong, go);
  box.focusPin = () => setTimeout(() => go.focus?.(), 120);
  return box;
}

/** What opens SavMail with the Vault: one press when it is remembered, otherwise its PIN. Put in slot (and drawn again there). */
export async function vaultPanel(slot, st, o) {
  const pin = () => {
    const b = pinBox(st, o);
    put(slot, b);
    b.focusPin();
    if (!askedKey) { askedKey = true; b.openNow(); }
  };
  const r = await recall();
  if (!r) return pin();
  r.mk.fill(0);
  const b = openBox({ ...o, late: pin });
  put(slot, b);
  return b.focusPin();
}

/**
 * The PIN of the Vault (or its recovery password), with its button. done(key) gets the key of SavMail: it may fail (the
 * error is shown here). Returns the element, with focusPin().
 */
function pinBox(st, { label, text, done }) {
  const digits = [6, 8].includes(st.key.digits) ? st.key.digits : 6;
  let recovery = false, pin;
  const wrong = h('sav-alert', { variant: 'danger', hidden: true });
  const say = (msg) => { wrong.textContent = msg; wrong.hidden = !msg; };
  const go = primary(label, { block: true, icon: 'lock-open' });
  const field = () => {
    const f = recovery
      ? h('sav-input', { label: t('dv_recovery'), placeholder: 'XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX', autocomplete: 'off', spellcheck: 'false' })
      : h('sav-otp.vapin', { label: t('dv_pin'), length: digits, type: 'numeric', mask: true });
    if (recovery) f.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); run(); } });
    else f.addEventListener('sav-complete', () => run());
    return f;
  };
  const keep = h('sav-switch', { checked: wish() || null }, t('dv_remember'));
  const again = () => { const f = field(); pin.replaceWith(f); pin = f; setTimeout(() => pin.focus?.(), 30); };
  const note = h('p.muted');
  const words = () => { note.textContent = recovery ? t('dv_recovery_t') : text(digits); };
  const swap = btn(t('dv_use_recovery'), { size: 'sm', appearance: 'ghost', icon: 'key-round', onclick: () => {
    if (go.loading) return;
    recovery = !recovery;
    swap.textContent = t(recovery ? 'dv_use_pin' : 'dv_use_recovery');
    say('');
    words();
    again();
  } });
  /** The master key of the Vault (wiped here), from the PIN or from the fingerprint: SavMail opens with the key made from it. */
  async function opened(mk) {
    let key;
    try {
      key = await mailKey(mk);
      // whoever opens the Vault stops a reset asked by somebody who had lost both the PIN and the recovery password
      wish(!!keep.checked);
      if (st.reset || keep.checked) V.K = await keysOf(mk);
      if (st.reset) await vapi('vault.keep', {}).catch(() => {});
      if (keep.checked) await remember(mk);
    } finally { mk.fill(0); lock(); }
    await done(key);
  }
  async function run() {
    const v = String(pin.value || '').trim();
    if (go.loading || (recovery ? !v : !new RegExp(`^\\d{${digits}}$`).test(v))) return;
    go.loading = true;
    say('');
    try {
      const mk = recovery ? await masterFromRecovery(st, v) : await masterFrom(st, v);
      if (!mk) {
        await new Promise((r) => setTimeout(r, 800));
        say(t(recovery ? 'dv_wrong_recovery' : 'dv_wrong'));
        if (!recovery) again();
        return;
      }
      await opened(mk);
    } catch (e) {
      say(errText(e));
      if (!recovery) again();
    } finally { go.loading = false; }
  }
  go.addEventListener('click', run);
  words();
  // the same order as the window of the Vault in the other apps: the PIN, 30 minutes, the other ways, the button
  const box = h('div.vask', note, (pin = field()), keep, h('div.vways', vaults.quick(st, opened), swap), wrong, go);
  box.openNow = () => vaults.openNow(st, opened);
  box.focusPin = () => setTimeout(() => pin.focus?.(), 120);
  return box;
}

/** The Vault opens SavMail from now on (the first thing, before any address): the state of SavMail as it is after. */
/** Whether this browser keeps SavMail open after it is closed (Settings › Security; on at first): only this browser knows it. */
const KEEP = 'savmail-keep-open';
export const keepOpen = () => { try { return localStorage.getItem(KEEP) !== '0'; } catch { return true; } };
export async function setKeepOpen(keep) {
  if (S.vault === 'open') await api('ml.device.keep', { keep });
  try { if (keep) localStorage.removeItem(KEEP); else localStorage.setItem(KEEP, '0'); } catch { /* it holds for the key of now */ }
}

const link = async (key) => { takeState(await api('ml.vault.link', { key, remember: keepOpen() })); S.vaultGone = false; };

/**
 * What stands before the addresses, drawn in slot: the Vault of SavOffice made here when the account has none, otherwise its
 * PIN (or one press when it is remembered); then SavMail is connected to it. done() after; whether this device
 * stays open; text(n): the words over the PIN; other: what to show under a Vault that cannot be used now.
 */
export async function vaultStep(slot, { text, label, done, other }) {
  put(slot, h('sav-spinner'));
  const again = () => vaultStep(slot, { text, label, done, other });
  const st = await vaultState();
  if (st.why === 'vault_none') {
    let made = false;
    return put(slot, vaults.setupBox({ why: t('dv_why'), opened: async (mk) => { await link(await mailKey(mk)); made = true; }, done: () => (made ? (toast(t('dv_connected'), 'success'), done()) : again()) }));
  }
  if (st.why) return put(slot, h('div.stack', h('sav-alert', { variant: 'warning', appearance: 'soft' }, whyText(st.why)), h('div.prow.wrap', st.why === 'no_crypto' ? null : btn(t('retry'), { icon: 'refresh-cw', onclick: again }), other)));
  return vaultPanel(slot, st, { label, text, done: async (key) => { await link(key); toast(t('dv_connected'), 'success'); done(); } });
}

/** The PIN, the recovery password and the passkeys of the Vault changed from here: they change in every app (../../savdrive/assets/vaultui.js). */
export const vaults = vaultUi(ui, { lang: getLang, email: () => S.user?.email || '' });

/**
 * Whether the Vault connected is still there: deleted, or made again, it no longer opens SavMail on a new device. Asked once
 * per page, only where SavMail is open: there it can still be connected to the Vault of now, and nothing is lost.
 */
export async function vaultGone() {
  if (S.vault !== 'open' || !S.unlock.linked) return false;
  const st = await vaultState();
  S.vaultGone = st.why === 'vault_none' || (!!st.key && Date.parse(st.key.created) > Date.parse(S.unlock.linked));
  return S.vaultGone;
}
