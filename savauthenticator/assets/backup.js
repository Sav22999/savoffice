/**
 * Backups made on the device, outside the account:
 *   - encrypted (the one advised): a JSON file whose codes are encrypted with a password chosen at that moment
 *     (PBKDF2-SHA-256, 600 000 rounds, random salt; AES-256-GCM). It opens again in SavAuthenticator, in this account or
 *     another one, even if the Vault is lost: keep it and its password in two different places.
 *   - in clear: the links otpauth:// of the codes, one per line, which almost every other app imports (Aegis, 2FAS, Ente,
 *     Proton…). Whoever has the file has the codes: it is shown only after a warning.
 */
import { normalise, toUri } from './otp.js';
import { confirm, dialog, h, toast } from './ui.js';
import { locale, t } from './i18n.js';
import { S, download } from './store.js';

const te = new TextEncoder(), td = new TextDecoder();
const ITER = 600000;
const b64 = (u) => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const keyOf = async (pass, salt, iterations, use) => crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, await crypto.subtle.importKey('raw', te.encode(pass.normalize('NFC')), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, [use]);
const AAD = te.encode('savauthenticator-backup-v1');
const stamp = () => new Date().toISOString().slice(0, 10);

/** The codes kept now (not those in the trash), in the order of their names. */
const codes = () => [...S.items.values()].filter((x) => !x.trashed && x.code).map((x) => x.code).sort((a, b) => (a.issuer || a.account).localeCompare(b.issuer || b.account));

export const isBackup = (j) => j && j.app === 'SavAuthenticator' && j.kind === 'backup';

/** A password chosen twice (at least 8 characters): the password, or null. */
function choosePassword() {
  return new Promise((res) => {
    let out = null;
    const a = h('sav-input', { label: t('bk_pw'), type: 'password', 'password-toggle': true, autocomplete: 'new-password', help: t('bk_pw_t') });
    const b = h('sav-input', { label: t('bk_pw2'), type: 'password', 'password-toggle': true, autocomplete: 'new-password' });
    dialog({ title: t('bk_enc'), width: '28rem', body: h('div.form', h('p.muted', t('bk_enc_t')), a, b), onclose: () => res(out),
      actions: [{ label: t('cancel') }, { label: t('bk_make'), primary: true, icon: 'download', run: () => {
        const v = String(a.value || '');
        if (v.length < 8) throw Object.assign(new Error(), { code: 'password_short' });
        if (v !== String(b.value || '')) throw Object.assign(new Error(), { code: 'bk_mismatch' });
        out = v;
        return undefined;
      } }] });
  });
}

/** The encrypted backup, downloaded. */
export async function exportEncrypted() {
  const list = codes();
  if (!list.length) return toast(t('bk_nothing'), 'neutral');
  const pass = await choosePassword();
  if (!pass) return;
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: AAD }, await keyOf(pass, salt, ITER, 'encrypt'), te.encode(JSON.stringify({ codes: list }))));
  const file = { app: 'SavAuthenticator', kind: 'backup', v: 1, made: new Date().toISOString(), count: list.length, kdf: 'pbkdf2-sha256', iterations: ITER, salt: b64(salt), iv: b64(iv), data: b64(data) };
  download(new Blob([JSON.stringify(file, null, 1)], { type: 'application/json' }), `savauthenticator-${stamp()}.json`);
  toast(t('bk_done', { n: list.length }), 'success');
}

/** The links in clear, downloaded after a warning. */
export async function exportPlain() {
  const list = codes();
  if (!list.length) return toast(t('bk_nothing'), 'neutral');
  if (!(await confirm(t('bk_plain_q'), t('bk_plain_t'), t('bk_plain_go')))) return;
  download(new Blob([list.map(toUri).join('\n') + '\n'], { type: 'text/plain' }), `savauthenticator-${stamp()}-plain.txt`);
  toast(t('bk_done', { n: list.length }), 'success');
}

/** The codes of a backup of SavAuthenticator, after its password (null: not opened). */
export function readBackup(j) {
  return new Promise((res) => {
    let out = null;
    const pw = h('sav-input', { label: t('bk_pw'), type: 'password', 'password-toggle': true, autocomplete: 'off' });
    const made = j.made ? new Date(j.made).toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' }) : '';
    dialog({ title: t('bk_open'), width: '27rem', body: h('div.form', h('p.muted', t('bk_open_t', { n: j.count ?? '?', date: made })), pw), onclose: () => res(out),
      actions: [{ label: t('cancel') }, { label: t('bk_open_go'), primary: true, run: async () => {
        const v = String(pw.value || '');
        if (!v) return false;
        if (j.kdf !== 'pbkdf2-sha256' || !(j.iterations >= 100000 && j.iterations <= 10000000)) throw Object.assign(new Error(), { code: 'bk_bad' });
        let plain;
        try { plain = JSON.parse(td.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(j.iv), additionalData: AAD }, await keyOf(v, unb64(j.salt), j.iterations, 'decrypt'), unb64(j.data)))); } catch { throw Object.assign(new Error(), { code: 'bk_wrong' }); }
        out = (plain.codes || []).map(normalise).filter(Boolean);
        return undefined;
      } }] });
    setTimeout(() => pw.focus?.(), 150);
  });
}
