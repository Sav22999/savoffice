/**
 * The Vault (#/vault, #/vault/<folder>): a place of the drive where files and names are encrypted in this browser before
 * they leave it. The server (lib/vault.php) keeps only what it cannot read.
 *
 * It opens with a PIN of 6 or 8 digits, asked every time the person comes into the Vault ("Remember for 30 minutes"
 * spares it meanwhile, in every app that uses the Vault: vaultcore.js, remember). A PIN is short: whoever holds the database can try all of them offline, so it keeps the Vault from
 * people who get the files, a backup or a session, not from a determined operator of the server (8 digits slow them down).
 *
 * The fingerprint, the face or a passkey can open it in the place of the PIN, which always works too (vaultkeys.js).
 *
 * Keys (Web Crypto, nothing else):
 *   - the master key: 32 random bytes made here the first time, never sent in clear and kept only in memory
 *     while the Vault is open (as keys that cannot be read back) and, when the person asks to remember it for 30 minutes,
 *     encrypted with its two halves apart (vaultcore.js, remember); it is sent wrapped (AES-GCM) with a key derived from the
 *     PIN (PBKDF2-SHA-256, 600 000 rounds, random salt) and with a recovery password (20 random bytes shown once, at the
 *     start, as 32 letters and digits; HKDF-SHA-256; it stays valid when the PIN changes)
 *   - PIN and recovery password both lost: a reset deletes the Vault after 30 days unless it is stopped (lib/vault.php)
 *   - from the master key (HKDF): the key of the names, and a proof the server asks for every change (it keeps only its
 *     SHA-256: a stolen session alone cannot empty, rename or lock the Vault)
 *   - every file has its own random key, kept inside its encrypted name; the file is encrypted in pieces (AES-256-GCM, one
 *     piece = one piece of the upload, 4 MB less the tag), the nonce is the number of the piece and a mark on the last one,
 *     so pieces cannot be reordered, cut or swapped between files
 *   - the names (with type, size and the key of the file) are padded to 32 bytes before they are encrypted
 * The Vault closes when the person leaves it (unless remembered), after some minutes without anything done in the page,
 * when the person presses Lock (which also ends the 30 minutes), signs out or closes the page. What the server can see: how many files and folders, their encrypted sizes, the folders they
 * are in, when they changed.
 */
import { backBtn, btn, bytes, chooser, confirm, copyText, ctxAt, dialog, drop, dropBtn, empty, errText, fail, h, icon, iconBtn, inApp, menuAt, mobile, primary, put, renameDialog, segmented, selBar, toast, whole } from './ui.js';
import { getLang, t, when } from './i18n.js';
import { S, api, lazyImg, request } from './store.js';
import { commands, go, prefs, setPrefs } from './account.js';
import { down } from './down.js';
import { KIT, OFFICE_PREVIEW, READS } from './preview.js';
import { kindOf, pickFiles, queueUploads, showSpace, upSteps, walkDrop } from './drive.js';

// the keys, the names and the files (shared with the Vault albums of SavPhotos): ./vaultcore.js
import * as ui from './ui.js';
import { vaultUi } from './vaultui.js';
import { V, vaultSetup, subtle, makeVault, pinWrap, newRecovery, keysOf, masterFrom, masterFromRecovery, seal, nodes, onLock, lock, lockNow, remember as rememberVault, recall, wish, touch, vapi, plain, loadAll as loadCore, kids, inside, pathOf, sendFile, getFile, thumbOf as previewOf, canThumb, unseal, dropThumb } from './vaultcore.js';
import { versionsDialog } from '../../assets/savoffice/versions.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';

const AUTO = [5, 10, 30, 60];
const autoMin = () => (AUTO.includes(prefs().vaultLock) ? prefs().vaultLock : 10);
vaultSetup({ base: 'api/', request, csrf: () => S.csrf, lang: getLang, chunk: () => S.config.chunk, autoMin, onAutoLock: () => toast(t('vault_locked_auto'), 'neutral'), unreadable: () => t('vault_unreadable'), cancelUpload: (id) => api('upload.cancel', { id }).catch(() => {}) });
S.vaultLock = lockNow;
/** The fingerprint, the face and the passkeys that open the Vault in the place of the PIN (vaultkeys.js): the same windows in every app. */
const keyUi = vaultUi(ui, { lang: getLang, email: () => S.user?.email || '' });
let askedKey = false; // asked by itself once, when the page opens; then with its button
/** The most the Vault can keep (the admins choose it, inside the space of the account), from the last answer that told it. */
let vq = null;
const keepLimit = (r) => { if (r && r.vaultQuota !== undefined) vq = { quota: r.vaultQuota, unlimited: !!r.vaultUnlimited, space: r.quota, versions: r.vaultVersions || 0 }; };
/** The space of the drive shown, and the limit of the Vault kept. */
const spaceOf = (r) => { keepLimit(r); showSpace(r.used, r.quota, r.parts); };
/** Every file and folder of the Vault, read again (and the space of the drive shown). */
async function loadAll() { const r = await loadCore(); spaceOf(r); return r; }
/** What the Vault keeps against its limit: shown only when the limit is smaller than the space (otherwise the space says it all). */
function limitBar() {
  if (!capped()) return null;
  const used = [...nodes.values()].reduce((n, x) => n + (x.kind === 'file' ? x.csize || 0 : 0), vq.versions || 0), pc = vq.quota ? Math.min(100, (used / vq.quota) * 100) : 100;
  const text = t('vault_space', { used: bytes(used), quota: bytes(vq.quota) });
  return h('div.vspace', { title: t('vault_space_t') }, icon('lock'), h('small', text),
    h('sav-progress-bar', { value: Math.max(pc, used ? 1 : 0), max: 100, variant: pc >= 100 ? 'danger' : pc > 85 ? 'warning' : 'primary', 'aria-label': text }));
}

const save = (blob, name) => { const u = URL.createObjectURL(blob), a = h('a', { href: u, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); };
/** A file, decrypted here: in the panel of the downloads, which forgets it as soon as it is saved. */
const download = (x) => down({ name: x.name, size: x.size, mime: x.mime, make: (o) => getFile(x, o) });
/** A folder (or many things) as a ZIP made here, in clear: what is decrypted never goes back to the server. */
async function downloadZip(list, zipName) {
  const files = [];
  const walk = (x, base) => { if (x.kind === 'file') files.push([base + x.name, x]); else for (const c of kids(x.id)) walk(c, base + x.name + '/'); };
  for (const x of list) walk(x, '');
  if (!files.length) return toast(t('zip_empty'), 'neutral');
  const total = files.reduce((n, [, x]) => n + x.size, 0);
  if (total > 1.5e9) return toast(t('vault_zip_big'), 'danger');
  down({ name: zipName, size: total, zip: true, make: async ({ signal, onProgress }) => {
    const { zip } = await import('./zip.js');
    let doneB = 0;
    const entries = [];
    for (const [path, x] of files) {
      const blob = await getFile(x, { signal, onProgress: (s) => onProgress(doneB + s) });
      entries.push([path, new Uint8Array(await blob.arrayBuffer()), { store: true }]);
      doneB += x.size;
    }
    return zip(entries, 'application/zip');
  } });
}

// ------------------------------------------------------------------ the screen

const FACTS = [['lock', 'vf_enc', 'vf_enc_t'], ['key', 'vf_pass', 'vf_pass_t'], ['eye-off', 'vf_none', 'vf_none_t'], ['hard-drive', 'vf_space', 'vf_space_t']];
// the space: with the most the Vault can keep, when it is less than the whole space
const capped = () => vq && !vq.unlimited && vq.quota < vq.space;
const facts = () => h('ul.vfacts', FACTS.map(([ic, a, b]) => h('li', h('span.vfi', icon(ic)), h('div', h('b', t(a)), h('small', t(b) + (b === 'vf_space_t' && capped() ? ' ' + t('vf_space_limit', { q: bytes(vq.quota) }) : ''))))));
const err = () => h('sav-alert.verr', { variant: 'danger', hidden: true });
const showErr = (box, msg) => { box.textContent = msg; box.hidden = !msg; };
const pwInput = (label, auto = 'current-password') => h('sav-input', { label, type: 'password', 'password-toggle': true, autocomplete: auto });
/** The PIN: only digits, one box each (the OTP field of SavComponents), never shown. */
const DIGITS = [6, 8];
const pinField = (label, digits) => h('sav-otp.vpin', { label, length: digits, type: 'numeric', mask: true });
const pinOk = (v, digits) => new RegExp(`^\\d{${digits}}$`).test(v || '');
const no = (code) => Object.assign(new Error(code), { code });
/** 6 or 8 digits: changes the boxes of the fields given. */
const digitsChoice = (value, fields, onpick) => segmented(t('vault_pin_len'), value, DIGITS.map((d) => [d, '=' + t('vault_digits', { n: d }), t('vault_digits', { n: d })]), (v) => { for (const f of fields) f.setAttribute('length', v); onpick(+v); }, { show: true, class: 'vlen' });

/** Shows the recovery password once: it can be copied or saved as a text file, and the person says they kept it. */
function showRecovery(code) {
  return new Promise((res) => {
    const kept = h('sav-checkbox', {}, t('vault_rec_kept'));
    const file = () => save(new Blob([`${t('vault_rec_file', { email: S.user?.email || '' })}\n\n${code}\n`], { type: 'text/plain' }), 'savdrive-vault-recovery-password.txt');
    dialog({ title: t('vault_rec_title'), width: '32rem', mandatory: true, body: h('div.form', h('p', t('vault_rec_text')), h('code.vcode', { 'data-select': true }, code), h('div.prow.wrap', btn(t('copy'), { icon: 'copy', size: 'sm', onclick: () => copyText(code, t('vault_rec_copied')) }), btn(t('vault_rec_save'), { icon: 'download', size: 'sm', onclick: file })),
      h('sav-alert', { variant: 'warning' }, t('vault_rec_warn')), kept),
    actions: [{ label: t('done'), primary: true, run: () => { if (!kept.checked) throw no('vault_rec_confirm'); } }], onclose: res });
  });
}

export async function vaultHome({ page, hbody, head, body, main, newSlot, folder }) {
  let alive = true, st = null, dragging = null;
  const sel = new Set(), choose = chooser(sel, () => draw());
  const view = () => prefs().view || (mobile() ? 'list' : 'grid');
  const navItem = hbody.querySelector('sav-menu-item[value="vault"]'), navIcon = navItem?.querySelector('sav-icon');
  if (mobile()) requestAnimationFrame(() => navItem?.scrollIntoView({ block: 'nearest', inline: 'center' })); // the places are a row on phones
  const digitsOf = () => (DIGITS.includes(st?.key?.digits) ? st.key.digits : 6);

  if (!subtle) { put(body, h('div.dempty', empty('lock', t('vault_no_crypto'), t('vault_no_crypto_t')))); put(head, h('h1', t('vault'))); return () => {}; }

  // --- New (in the side menu): only while the Vault is open
  const newBtn = primary(t('new'), { icon: 'plus', size: 'lg', block: true, class: 'newb' });
  const newDrop = drop(newBtn, () => [['folder-plus', t('new_folder'), () => newFolder()], ['upload', t('upload_files'), () => upFiles()], ['folder-up', t('upload_folder'), () => upDir()]], { label: t('new') });
  newDrop.style.display = 'block';
  put(newSlot, newDrop);
  const upFiles = () => pickFiles().then((fs) => uploadList(fs.map((file) => ({ file, path: '' })), folder));
  const upDir = () => pickFiles({ dir: true }).then((fs) => uploadList(fs.map((file) => ({ file, path: (file.webkitRelativePath || '').split('/').slice(0, -1).join('/') })), folder));

  function redraw() {
    if (!alive) return;
    newBtn.disabled = !V.K;
    if (navIcon) navIcon.name = V.K ? 'unlock' : 'lock';
    sel.clear(); choose.mark(page);
    if (!st.setup) return setupView();
    if (!V.K) return unlockView();
    if (folder && !nodes.has(folder)) { folder = null; history.replaceState(null, '', '#/vault'); }
    draw();
  }
  onLock.add(redraw);

  // ---------------------------------------------------------------- first time: a PIN (and the recovery password, shown once)

  function setupView() {
    commands([t('places'), [['hard-drive', t('my_drive'), '#/'], ['trash', t('trash'), '#/trash']]]);
    put(head, h('h1', t('vault')), h('span.grow'));
    let digits = 6;
    const pin = pinField(t('vault_pin'), digits), again = pinField(t('vault_pin_again'), digits);
    const len = digitsChoice(digits, [pin, again], (d) => { digits = d; });
    const understood = h('sav-checkbox', {}, t('vault_understand'));
    const box = err();
    const create = primary(t('vault_create'), { icon: 'lock', onclick: async () => {
      showErr(box, '');
      if (!pinOk(pin.value, digits)) return showErr(box, t('vault_pin_short', { n: digits }));
      if (pin.value !== again.value) return showErr(box, t('vault_pin_differ'));
      if (!understood.checked) return showErr(box, t('vault_understand_need'));
      let mk = null;
      try {
        const r = await makeVault(pin.value, digits);
        mk = r.mk;
        V.K = await keysOf(mk);
        nodes.clear();
        st = await vapi('vault.state');
        touch();
        await showRecovery(r.code);
        toast(t('vault_ready'), 'success');
        redraw();
      } catch (e) { showErr(box, errText(e)); } finally { mk?.fill(0); }
    } });
    put(body, h('div.vwrap', h('sav-card.vlcard', { appearance: 'outlined' },
      h('div.vhero', h('span.vbig', icon('lock')), h('div', h('h2', t('vault_setup_title')), h('p.muted', t('vault_setup_text')))), facts(),
      h('div.form.vform', len, pin, again, h('small.muted', t('vault_pin_help')), h('sav-alert', { variant: 'neutral', heading: t('vault_rec_next') }, icon('key', { slot: 'icon' }), t('vault_rec_next_t', { days: st.resetDays || 30 })),
        understood, box, h('div.prow', h('span.grow'), create)))));
  }

  // ---------------------------------------------------------------- locked: the PIN, every time the Vault is opened

  const longDate = (iso) => new Date(iso).toLocaleString((getLang() === 'it' ? 'it-IT' : 'en-GB'), { dateStyle: 'long', timeStyle: 'short' });
  /** A reset under way (PIN and recovery password lost): when it deletes everything, and the way to stop it. */
  function resetAlert() {
    if (!st.reset) return null;
    return h('sav-alert.vreset', { variant: 'danger', heading: t('vault_reset_on') }, icon('alert-triangle', { slot: 'icon' }),
      h('p', t('vault_reset_on_t', { date: longDate(st.reset.due) })), btn(t('vault_reset_stop'), { size: 'sm', icon: 'undo-2', onclick: () => keepVault(true) }));
  }
  async function keepVault(say) {
    const r = await vapi('vault.keep', {});
    st.reset = r.reset;
    if (say) toast(t('vault_reset_stopped'), 'success');
    redraw();
  }
  function unlockView() {
    commands([t('places'), [['hard-drive', t('my_drive'), '#/'], ['trash', t('trash'), '#/trash']]]);
    put(head, h('h1', t('vault')), h('span.grow'), h('sav-badge', { variant: 'neutral', appearance: 'soft', pill: true }, icon('lock'), t('vault_locked')));
    // a wrong PIN: a new empty field takes the place of the old one
    const fresh = () => { const f = pinField(t('vault_pin'), digitsOf()); f.addEventListener('sav-complete', () => go2.click()); return f; }; // the last digit opens it, as a code does
    let pin = fresh();
    const box = err();
    const remember = h('sav-switch', { checked: prefs().vaultRemember ? true : null }, t('vault_remember'));
    let trying = false;
    const go2 = primary(t('vault_unlock'), { icon: 'unlock', block: true, onclick: async () => {
      if (trying || !pinOk(pin.value, digitsOf())) return;
      trying = true;
      showErr(box, '');
      try {
        const mk = await masterFrom(st, pin.value);
        if (!mk) { await new Promise((r) => setTimeout(r, 800)); showErr(box, t('vault_wrong')); const f = fresh(); pin.replaceWith(f); pin = f; setTimeout(() => pin.focus?.(), 30); return; }
        if (!!prefs().vaultRemember !== remember.checked) setPrefs({ vaultRemember: remember.checked }).catch(() => {});
        wish(!!remember.checked);
        await openWith(mk, remember.checked);
      } finally { trying = false; }
    } });
    const withKey = async (mk) => { wish(!!remember.checked); await openWith(mk, remember.checked); };
    const said = h('p.muted', t('vault_unlock_text', { n: st.count, d: digitsOf() }));
    // the count read when the page opened may be old (files added before it was locked): asked again
    vapi('vault.state').then((s) => { if (alive && s?.key) st.key = s.key; if (alive && s && s.count !== st.count) { st.count = s.count; said.textContent = t('vault_unlock_text', { n: s.count, d: digitsOf() }); } }).catch(() => {});
    put(body, h('div.vwrap', h('sav-card.vlcard.vsmall', { appearance: 'outlined' },
      h('div.vhero', h('span.vbig', icon('lock')), h('div', h('h2', t('vault_unlock_title')), said)),
      h('div.vask', resetAlert(), pin, remember, h('div.vways', keyUi.quick(st, withKey), btn(t('vault_forgot'), { appearance: 'ghost', size: 'sm', icon: 'key', onclick: forgot })), box, go2),
      h('sav-details.vabout', { summary: t('vault_about'), appearance: 'plain' }, facts()))));
    setTimeout(() => pin.focus?.(), 80);
    // opened and remembered meanwhile in another tab or app, or this page brought back by the browser: no PIN
    reopen().then((open) => {
      if (open || askedKey || !alive) return;
      askedKey = true;
      keyUi.openNow(st, withKey); // closed: the PIN is there
    }).catch(() => {});
  }
  /** Remembered (here or in another app, less than 30 minutes ago): open without the PIN. True when it is open. */
  async function reopen() {
    const r = await recall();
    if (!r) return false;
    if (!alive || V.K) { r.mk.fill(0); return !!V.K; }
    await openWith(r.mk, false, r.until);
    return true;
  }
  /** Open: whoever opens the Vault remembers it, so a reset under way stops by itself. until: remembered already, to then. */
  async function openWith(mk, remember = false, until = 0) {
    askedKey = true; // once open, Lock must not bring the fingerprint back by itself
    try { V.K = await keysOf(mk); V.rememberUntil = until; if (remember) await rememberVault(mk); } finally { mk.fill(0); }
    touch();
    if (st.reset) { try { await keepVault(false); toast(t('vault_reset_stopped'), 'success'); } catch (e) { fail(e); } }
    try { await loadAll(); } catch (e) { fail(e); }
    redraw();
  }
  /** A lost PIN: the recovery password sets a new one (and opens the Vault). */
  function forgot() {
    let digits = digitsOf();
    const code = h('sav-input', { label: t('vault_rec_key'), placeholder: 'XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX', autocomplete: 'off', spellcheck: 'false' });
    const pin = pinField(t('vault_pin_new'), digits), again = pinField(t('vault_pin_again'), digits);
    const lost = btn(t('vault_lost_all'), { appearance: 'ghost', size: 'sm', icon: 'circle-help', onclick: () => { d.hide(); setTimeout(forgetAll, 300); } });
    const d = dialog({ title: t('vault_forgot'), width: '32rem', body: h('div.form', h('p.muted', t('vault_forgot_text')), code, digitsChoice(digits, [pin, again], (x) => { digits = x; }), pin, again, st.reset ? null : h('div.prow', lost)),
      actions: [{ label: t('cancel') }, { label: t('vault_unlock'), primary: true, run: async () => {
        if (!pinOk(pin.value, digits)) throw no('vault_pin_short');
        if (pin.value !== again.value) throw no('vault_pin_differ');
        const mk = await masterFromRecovery(st, code.value);
        if (!mk) throw no('vault_rec_wrong');
        try {
          V.K = await keysOf(mk);
          await vapi('vault.rekey', await pinWrap(pin.value, digits, mk));
          st = await vapi('vault.state'); // the recovery password keeps working (a new one can be made in the settings of the Vault)
        } catch (e) { V.K = null; throw e; } finally { mk.fill(0); }
        V.rememberUntil = 0;
        touch();
        if (st.reset) await keepVault(false).catch(fail);
        await loadAll().catch(fail);
        toast(t('vault_pin_changed'), 'success');
        redraw();
      } }] });
  }
  /**
   * PIN and recovery password both lost: nobody can open the Vault, so the only way is to empty it. It is not done at once
   * (a stolen session must never destroy it): it starts a countdown, told by email, that opening the Vault or a press
   * stops; at its end the server deletes everything and a new Vault can be made.
   */
  function forgetAll() {
    const days = st.resetDays || 30, due = longDate(new Date(Date.now() + days * 86400000).toISOString());
    const pw = S.user.hasPassword ? pwInput(t('vault_account_pw')) : null, sure = h('sav-checkbox', {}, t('vault_lost_sure', { date: due }));
    dialog({ title: t('vault_lost_title'), width: '32rem', body: h('div.form', h('p', t('vault_lost_t', { days })), h('ul.vsteps', ['vault_lost_1', 'vault_lost_2', 'vault_lost_3', 'vault_lost_4'].map((k) => h('li', t(k, { days, date: due })))), pw, sure),
      actions: [{ label: t('cancel') }, { label: t('vault_lost_go'), danger: true, run: async () => {
        if (!sure.checked) throw no('vault_lost_confirm');
        const r = await vapi('vault.forget', { password: pw?.value || '' });
        st.reset = r.reset;
        toast(t('vault_reset_started', { date: longDate(r.reset.due) }), 'neutral', { duration: 8000 });
        redraw();
      } }] });
  }

  // ---------------------------------------------------------------- settings of the Vault

  /** Asks the PIN again (changes need the master key, which is never kept as bytes). */
  const withMaster = (title, intro, extra, run) => {
    const pin = pinField(t('vault_pin_current'), digitsOf());
    dialog({ title, width: '30rem', body: h('div.form', intro ? h('p.muted', intro) : null, pin, extra), actions: [{ label: t('cancel') }, { label: t('save'), primary: true, run: async () => {
      const mk = await masterFrom(st, pin.value);
      if (!mk) throw no('vault_wrong');
      try {
        const out = await run(mk);
        if (V.K && V.rememberUntil) { await rememberVault(mk); touch(); } // a new PIN makes the server forget it: remembered again here
        return out;
      } finally { mk.fill(0); }
    } }] });
  };
  function changePin() {
    let digits = digitsOf();
    const pin = pinField(t('vault_pin_new'), digits), again = pinField(t('vault_pin_again'), digits);
    withMaster(t('vault_change_pin'), t('vault_change_pin_t'), [digitsChoice(digits, [pin, again], (d) => { digits = d; }), pin, again], async (mk) => {
      if (!pinOk(pin.value, digits)) throw no('vault_pin_short');
      if (pin.value !== again.value) throw no('vault_pin_differ');
      await vapi('vault.rekey', await pinWrap(pin.value, digits, mk)); // the recovery password keeps working
      st = await vapi('vault.state');
      toast(t('vault_pin_changed'), 'success');
    });
  }
  /** A new recovery password (the old one stops working), shown once. */
  const newRecoveryPassword = () => withMaster(t('vault_rec_new'), t('vault_rec_new_t'), null, async (mk) => {
    const r = await newRecovery(mk);
    await vapi('vault.rekey', { wrapRecovery: r.wrap });
    st = await vapi('vault.state');
    setTimeout(() => showRecovery(r.code), 300);
  });
  /** At once, from an open Vault only (the server asks the proof) and with the password of the account. */
  function resetVault() {
    // deleting the Vault asks for its PIN again (checked here against the stored key), then the account password and a tick
    const pin = pinField(t('vault_pin'), digitsOf());
    const pw = S.user.hasPassword ? pwInput(t('vault_account_pw')) : null, sure = h('sav-checkbox', {}, t('vault_delete_sure'));
    dialog({ title: t('vault_delete'), width: '30rem', body: h('div.form', h('p', t('vault_delete_t')), pin, pw, sure), actions: [{ label: t('cancel') }, { label: t('vault_delete'), danger: true, run: async () => {
      if (!sure.checked) throw no('vault_delete_confirm');
      if (!pinOk(pin.value, digitsOf())) throw no('vault_wrong');
      const mk = await masterFrom(st, pin.value);
      if (!mk) throw no('vault_wrong');
      mk.fill(0);
      const r = await vapi('vault.reset', { password: pw?.value || '' });
      spaceOf(r);
      lockNow();
      st = await vapi('vault.state');
      toast(t('vault_deleted'), 'neutral');
      redraw();
    } }] });
  }
  const aboutVault = () => dialog({ title: t('vault_about'), width: '34rem', body: h('div.form', h('p.muted', t('vault_setup_text')), facts(), h('p.small.muted', t('vault_tech'))), actions: [{ label: t('close'), primary: true }] });
  const settingsItems = () => [{ head: t('vault') }, ['key', t('vault_change_pin'), changePin], ['refresh-cw', t('vault_rec_new'), newRecoveryPassword], ['fingerprint', t('vault_keys'), () => keyUi.keys().then(async () => { st = await vapi('vault.state'); }).catch(fail)],
    { head: t('vault_auto') }, ...AUTO.map((m) => ['', t('vault_auto_n', { n: m }), () => { setPrefs({ vaultLock: m }).catch(() => {}); touch(); }, { check: autoMin() === m }]),
    '-', ['info', t('vault_about'), aboutVault], ['trash-2', t('vault_delete'), resetVault, { danger: true }]];

  // ---------------------------------------------------------------- the open Vault: folders and files

  const coll = () => new Intl.Collator(getLang(), { numeric: true, sensitivity: 'base' });
  function items() {
    const s = prefs().sort || 'name', c = coll();
    const by = { name: (x, y) => c.compare(x.name, y.name), updated: (x, y) => (y.updated || '').localeCompare(x.updated || ''), size: (x, y) => total(y) - total(x) }[s] || ((x, y) => c.compare(x.name, y.name));
    return kids(folder).sort((x, y) => (x.kind === y.kind ? by(x, y) : x.kind === 'folder' ? -1 : 1));
  }
  const total = (x) => (x.kind === 'file' ? x.size : inside(x.id).reduce((n, y) => n + (y.kind === 'file' ? y.size : 0), 0));
  const meta = (x) => { if (x.kind === 'folder') { const n = kids(x.id).length; return n ? `${t(n === 1 ? 'n_items_1' : 'n_items', { n })} · ${bytes(total(x))}` : t('folder_empty'); } return `${bytes(x.size)} · ${when(x.updated)}`; };
  const thumbOf = (x, big) => {
    if (x.kind === 'folder') return h('span.fic.fstack', { style: '--fc:#5f7d95' }, h('i.fs.fs1'), h('i.fs.fs2'), h('span.ftile', icon('folder')));
    const k = kindOf(x), e = (/\.([a-z0-9]+)$/i.exec(x.name)?.[1] || '').toLowerCase();
    const plainIcon = () => h('span.tic', { style: `--fc:${x.bad ? '#c93a2f' : k.c}` }, icon(x.bad ? 'alert-triangle' : k.ic), big && e ? h('em', e.slice(0, 5)) : null);
    // a picture or a video on the cards: a small preview made here from the file decrypted, kept only in this page while the
    // Vault is open (vaultcore.js); none: its icon
    if (big && canThumb(x)) {
      const video = x.mime.startsWith('video/');
      return h('span.tic.img' + (video ? '.vcov' : ''), lazyImg(h('img', { alt: '', decoding: 'async' }), () => previewOf(x).then((u) => u || Promise.reject(new Error('none'))), (im) => im.parentElement?.replaceWith(plainIcon())),
        video ? h('span.vplay', { 'aria-hidden': 'true' }, icon('play')) : null);
    }
    return plainIcon();
  };
  const check = (x) => { const c = h('sav-checkbox.pick', { checked: sel.has(x.id) || null, 'aria-label': t('select_item', { name: x.name }) }); c.addEventListener('click', (e) => e.stopPropagation()); c.addEventListener('change', () => { if (c.checked) sel.add(x.id); else sel.delete(x.id); draw(); }); return c; };
  const more = (x) => { const b = drop(h('sav-button', { icon: 'ellipsis-vertical', label: t('more'), appearance: 'ghost', variant: 'neutral', square: true, size: 'sm' }), () => menuOf(x), { placement: 'bottom-end', label: x.name }); b.addEventListener('click', (e) => e.stopPropagation()); return b; };
  function wire(n, x) {
    n.tabIndex = 0;
    n.setAttribute('role', 'listitem');
    n.setAttribute('aria-label', x.name);
    n.classList.toggle('on', sel.has(x.id));
    n.dataset.id = x.id;
    n.addEventListener('click', (e) => { if (choose.ended()) return; if (e.ctrlKey || e.metaKey || e.shiftKey || choose.on) { if (sel.has(x.id)) sel.delete(x.id); else sel.add(x.id); draw(); return; } openItem(x); });
    n.addEventListener('keydown', (e) => { if (e.target !== n) return; if (e.key === 'Enter') openItem(x); else if (e.key === ' ') { e.preventDefault(); if (sel.has(x.id)) sel.delete(x.id); else sel.add(x.id); draw(); } });
    if (!mobile()) {
      n.draggable = true;
      n.addEventListener('dragstart', (e) => { dragging = sel.has(x.id) ? [...sel] : [x.id]; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', x.name); });
      n.addEventListener('dragend', () => { dragging = null; });
      if (x.kind === 'folder') dropTarget(n, () => x.id, x.id);
    }
    return n;
  }
  function dropTarget(n, idOf, self) {
    n.addEventListener('dragover', (e) => { if (!dragging || (self && dragging.includes(self))) return; e.preventDefault(); e.stopPropagation(); n.classList.add('over'); });
    n.addEventListener('dragleave', () => n.classList.remove('over'));
    n.addEventListener('drop', (e) => { n.classList.remove('over'); if (!dragging) return; e.preventDefault(); e.stopPropagation(); const ids = dragging; dragging = null; move(ids, idOf()); });
  }
  const lockTag = () => h('span.cglobe', { title: t('vault_enc_badge') }, icon('lock'));
  const card = (x) => wire(h('div.dcard' + (x.kind === 'folder' ? '.isfo' : ''), check(x), x.kind === 'folder'
    ? [h('div.dthumb.fthumb', { style: '--fc:#5f7d95' }, thumbOf(x, true)), h('div.dinfo', h('div.dname', h('b', { title: x.name }, x.name), h('small', meta(x))), more(x))]
    : [h('div.dthumb', thumbOf(x, true), lockTag()), h('div.dinfo', h('div.dname', h('b', { title: x.name }, x.name), h('small', meta(x))), more(x))]), x);
  const row = (x) => wire(h('div.drow', check(x), h('div.rname', thumbOf(x), h('div', h('b', { title: x.name }, x.name), h('small.rmeta', meta(x)))),
    h('span.lc-m', when(x.updated)), h('span.lc-s', x.kind === 'folder' ? (kids(x.id).length ? bytes(total(x)) : '—') : bytes(x.size)), h('span.ract', more(x))), x);

  function menuOf(x) {
    // as in the drive: open, change, move, download, and deleting last
    return [x.kind === 'folder' ? ['folder-open', t('open'), () => openItem(x)] : canShow(x) ? ['eye', t('preview'), () => preview(x)] : null,
      x.kind === 'folder' || canShow(x) ? '-' : null, ['pencil', t('rename'), () => rename(x)], ['folder-input', t('move'), () => moveDialog([x.id])],
      '-', x.kind === 'file' ? ['download', t('download'), () => download(x)] : ['download', t('download_zip'), () => downloadZip([x], x.name + '.zip')],
      x.kind === 'file' ? ['file-clock', t('versions'), () => versions(x)] : null,
      '-', ['trash-2', t('delete_forever'), () => destroy([x.id]), { danger: true }]];
  }

  function title() {
    const crumbs = [{ id: null, name: t('vault') }, ...pathOf(folder).map((x) => ({ id: x.id, name: x.name }))];
    // installed on a phone: the name, with the way back in a folder; that it is encrypted is said by the lock and by the note
    if (inApp()) { const up = crumbs.at(-2); return h('div.crumbwrap.inner', up ? backBtn(up.id ? '#/vault/' + up.id : '#/vault') : null, h('h1', { title: crumbs.at(-1).name }, crumbs.at(-1).name)); }
    // the Vault itself: its name as the title, as My drive; inside a folder, the path
    const bc = crumbs.length === 1 ? h('h1', t('vault')) : h('sav-breadcrumb.crumbs', { label: t('path') }, crumbs.map((c, i) => { const x = h('sav-breadcrumb-item', { href: i === crumbs.length - 1 ? null : c.id ? '#/vault/' + c.id : '#/vault' }, c.name); if (i < crumbs.length - 1) dropTarget(x, () => c.id); return x; }));
    return h('div.crumbwrap', bc, h('sav-badge.lvl.venc', { variant: 'success', appearance: 'soft', pill: true, title: t('vault_enc_t') }, icon('lock'), t('vault_enc_badge')));
  }
  function draw() {
    if (!alive || !V.K) return;
    const list = items();
    setCommands(list);
    choose.mark(page);
    if (choose.on) {
      const chosen = [...sel].map((id) => nodes.get(id)).filter(Boolean);
      put(head, selBar(() => choose.clear(), t(sel.size === 1 ? 'n_selected_1' : 'n_selected', { n: sel.size }),
        inApp() && sel.size < list.length ? iconBtn('square-check', t('select_all'), () => { list.forEach((x) => sel.add(x.id)); draw(); }) : null,
        !chosen.length ? null : [iconBtn('download', t('download'), () => (chosen.length === 1 && chosen[0].kind === 'file' ? download(chosen[0]) : downloadZip(chosen, (pathOf(folder).pop()?.name || t('vault')) + '.zip'))),
        iconBtn('folder-input', t('move'), () => moveDialog([...sel])), iconBtn('trash-2', t('delete_forever'), () => destroy([...sel]))]));
    } else {
      const until = V.rememberUntil ? new Date(V.rememberUntil).toLocaleTimeString((getLang() === 'it' ? 'it-IT' : 'en-GB'), { hour: '2-digit', minute: '2-digit' }) : '';
      const lockB = iconBtn('lock', t('vault_lock'), () => { lockNow(); toast(t('vault_locked_now'), 'neutral'); });
      if (inApp()) put(head, title(), h('span.grow'), list.length ? iconBtn('square-check', t('choose'), () => choose.start()) : null, dropSort(),
        iconBtn(view() === 'list' ? 'grid' : 'list', t(view() === 'list' ? 'v_grid' : 'v_list'), () => { setPrefs({ view: view() === 'list' ? 'grid' : 'list' }).catch(() => {}); draw(); }),
        lockB, dropBtn('settings', t('vault_settings'), () => [until ? { head: t('vault_until', { time: until }) } : null, ...settingsItems()], { caret: false, placement: 'bottom-end' }));
      else put(head, title(), h('span.grow'), until ? h('sav-badge.vuntil', { variant: 'neutral', appearance: 'soft', pill: true, title: t('vault_until_t') }, icon('clock'), t('vault_until', { time: until })) : null, dropSort(), segmented(t('view'), view(), [['grid', 'grid', t('v_grid')], ['list', 'list', t('v_list')]], (v) => { setPrefs({ view: v }).catch(() => {}); draw(); }),
        lockB, dropBtn('settings', t('vault_settings'), settingsItems, { caret: false, placement: 'bottom-end' }));
    }
    const note = prefs().vaultNote === false ? null : h('sav-alert.vnote', { variant: 'neutral', closable: true }, icon('lock', { slot: 'icon' }), t('vault_note'));
    note?.addEventListener('sav-close', () => setPrefs({ vaultNote: false }).catch(() => {}));
    if (!list.length) {
      put(body, note, limitBar(), h('div.dempty', empty('lock', folder ? t('folder_empty') : t('vault_empty'), inApp() ? t('vault_empty_tap') : t('vault_empty_t'), inApp() ? null : h('div.prow.wrap.cen', primary(t('upload_files'), { icon: 'upload', onclick: upFiles }), btn(t('new_folder'), { icon: 'folder-plus', onclick: () => newFolder() })))));
      return;
    }
    const folders = list.filter((x) => x.kind === 'folder'), files = list.filter((x) => x.kind === 'file');
    if (view() === 'list') put(body, note, limitBar(), h('div.dlist', { role: 'list' }, h('div.lhead', h('span'), h('span', t('name')), h('span.lc-m', t('modified')), h('span.lc-s', t('size')), h('span')), list.map(row)));
    else put(body, note, limitBar(), folders.length ? [h('h2.dsec', t('folders')), h('div.dgrid.fgrid', { role: 'list' }, folders.map(card))] : null, files.length ? [h('h2.dsec', t('files')), h('div.dgrid', { role: 'list' }, files.map(card))] : null);
  }
  const dropSort = () => drop(h('sav-button', { icon: 'arrow-up-down', size: 'sm', appearance: 'ghost', variant: 'neutral', caret: !inApp(), square: inApp() || null, title: t('sort'), label: t('sort') }, inApp() ? null : h('span.lbl', t('sort_' + (prefs().sort || 'name')))),
    () => ['name', 'updated', 'size'].map((k) => ['', t('sort_' + k), () => { setPrefs({ sort: k }).catch(() => {}); draw(); }, { check: (prefs().sort || 'name') === k }]), { placement: 'bottom-end', label: t('sort') });
  function setCommands(list) {
    commands([t('vault'), [['folder-plus', t('new_folder'), () => newFolder()], ['upload', t('upload_files'), upFiles], ['folder-up', t('upload_folder'), upDir], ['lock', t('vault_lock'), () => lockNow()], list.length ? ['square-check', t('select_all'), () => { items().forEach((x) => sel.add(x.id)); draw(); }, 'Mod+A'] : null]],
      [t('places'), [['hard-drive', t('my_drive'), '#/'], ['clock', t('recent'), '#/recent'], ['trash', t('trash'), '#/trash']]],
      list.length ? [t('in_here'), list.slice(0, 60).map((x) => [x.kind === 'folder' ? 'folder' : kindOf(x).ic, x.name, () => openItem(x), null, x.kind === 'folder' ? t('folder_l') : bytes(x.size)])] : null);
  }

  // ---------------------------------------------------------------- actions

  const canShow = (x) => x.kind === 'file' && !x.bad && x.size < 300e6 && (/^(image\/(png|jpeg|gif|webp|avif|bmp)|video\/(mp4|webm|ogg)|audio\/)/.test(x.mime) || /^(text|pdf)$/.test(kindOf(x).k) || OFFICE_PREVIEW.includes(extOf(x.name)) || !!READS[extOf(x.name)]);
  const extOf = (name) => (/\.([a-z0-9]+)$/i.exec(name || '')?.[1] || '').toLowerCase();
  function openItem(x) {
    if (x.kind === 'folder') return go('#/vault/' + x.id);
    if (canShow(x)) return preview(x);
    download(x);
  }
  /** A picture, a video, music, a text, a PDF or a document, decrypted here and shown from memory (nothing of it goes to the server). */
  function preview(x) {
    KIT.open({
      files: [x], source: { blob: getFile },
      info: (f, d) => [h('small.muted', `${bytes(f.size)} · ${t('modified')} ${when(f.updated)}`), h('span.grow'), h('sav-badge', { variant: 'success', appearance: 'soft', pill: true }, icon('lock'), t('vault_local')),
        btn(t('download'), { size: 'sm', icon: 'download', onclick: () => download(f) }), btn(t('delete_forever'), { size: 'sm', icon: 'trash-2', variant: 'danger', appearance: 'outline', onclick: () => { d.hide(); destroy([f.id]); } })],
      menu: (f, d) => [['download', t('download'), () => download(f)], ['file-clock', t('versions'), () => versions(f)], '-', ['trash-2', t('delete_forever'), () => { d.hide(); destroy([f.id]); }, { danger: true }], '-', ['x', t('close'), () => d.hide()]],
    });
  }
  /**
   * The versions of a file (vault.versions): the window of the drive, but everything is read here. A version keeps its
   * name, its type and its own key encrypted (meta), and its bytes encrypted with that key, as they were.
   */
  function versions(x) {
    const files = new Map(); // id of a version -> the version as a file of the Vault (its key, its pieces)
    const asFile = async (v) => {
      let m;
      try { m = await unseal(v.meta); } catch { m = { n: x.name, bad: true }; }
      const f = { id: `${x.id}@${v.id}`, of: x.id, version: v.id, kind: 'file', parent: null, name: String(m.n || x.name), mime: m.t || '', size: m.s ?? v.size,
        csize: v.size, seg: m.b, key: m.k, modified: m.m || null, created: v.replaced, updated: v.at, bad: !!m.bad, meta: m };
      files.set(v.id, f);
      return f;
    };
    versionsDialog(x, {
      ui, lang: getLang, vault: true,
      api: async (r, body) => {
        if (r === 'file.versions') {
          const a = await vapi('vault.versions', undefined, { id: x.id });
          const now = nodes.get(x.id);
          if (now) a.current.size = now.size; // in clear, as the list shows it
          a.versions = await Promise.all(a.versions.map(async (v) => { const f = await asFile(v); return { ...v, name: f.name, mime: f.mime, size: f.size }; }));
          return a;
        }
        if (r === 'version.restore') {
          // the content of the version with the name the file has now: its meta sealed again here
          const f = files.get(body.v), now = nodes.get(x.id);
          if (!f || f.bad) throw Object.assign(new Error('vault_corrupt'), { code: 'vault_corrupt' });
          const answer = await vapi('vault.version.restore', { id: x.id, v: body.v, meta: await seal({ ...f.meta, n: now?.name || x.name }) });
          dropThumb(x.id);
          await loadAll();
          if (alive) draw();
          return answer;
        }
        return vapi('vault.' + r, body); // version.keep, version.delete
      },
      url: () => '',
      small: (v) => { const f = files.get(v.id); return canThumb(f) ? previewOf(f, 120) : ''; },
      current: (y) => { const n = nodes.get(y.id); return canThumb(n) ? previewOf(n) : ''; },
      kind: kindOf,
      look: (file, bar, v) => KIT.open({ files: [{ ...files.get(v.id), name: file.name }], index: 0, source: { blob: getFile }, info: (ff, pd) => bar(() => pd.hide()) }),
      down: (item, v) => { const f = files.get(v.id); down({ name: item.name, size: f.size, mime: f.mime, make: (o) => getFile(f, o) }); },
      changed: (r) => { if (r?.used !== undefined) spaceOf(r); },
    });
  }
  const nameDialog = (title2, value, ok) => new Promise((res) => {
    let out = null;
    const i = whole(h('sav-input', { label: t('name'), value, maxlength: 255, autofocus: true, enterkeyhint: 'done' }));
    dialog({ title: title2, width: '26rem', body: i, actions: [{ label: t('cancel') }, { label: ok, primary: true, run: () => { const v = i.value.trim().replace(/[\\/\x00-\x1f]/g, '_'); if (!v) return false; out = v; return undefined; } }], onclose: () => res(out) });
  });
  async function newFolder(parent = folder) {
    const name = await nameDialog(t('new_folder'), t('untitled_folder'), t('create'));
    if (!name || !V.K) return;
    try { const r = await vapi('vault.folder', { parent, meta: await seal({ n: name }) }); nodes.set(r.item.id, await plain(r.item)); draw(); } catch (e) { fail(e); }
  }
  async function rename(x) {
    const name = await renameDialog(t('rename'), x.name, { file: x.kind === 'file', max: 255, clean: (v) => v.replace(/[\\/\x00-\x1f]/g, '_') });
    if (!name || name === x.name || !V.K) return;
    const m = x.kind === 'file' ? { n: name, t: x.mime, s: x.size, b: x.seg, k: x.key, m: x.modified } : { n: name };
    try { await vapi('vault.rename', { id: x.id, meta: await seal(m) }); x.name = name; x.updated = new Date().toISOString(); draw(); } catch (e) { fail(e); }
  }
  async function move(ids, to) {
    try { await vapi('vault.move', { ids, to: to || null }); for (const id of ids) { const x = nodes.get(id); if (x) x.parent = to || null; } sel.clear(); toast(t('moved', { n: ids.length }), 'success'); draw(); } catch (e) { fail(e); }
  }
  async function destroy(ids) {
    if (!(await confirm(t('delete_forever'), t(ids.length === 1 ? 'vault_delete_items_1' : 'vault_delete_items', { n: ids.length }), t('delete_forever')))) return;
    try {
      const r = await vapi('vault.delete', { ids });
      for (const id of ids) for (const y of [nodes.get(id), ...inside(id)]) if (y) nodes.delete(y.id);
      spaceOf(r);
      sel.clear();
      draw();
    } catch (e) { fail(e); }
  }
  function moveDialog(ids) {
    const moving = new Set(ids);
    let target = null;
    const list = h('sav-menu.mtree', { label: t('move_to'), selectable: true });
    list.append(h('sav-menu-item', { value: '' }, icon('lock', { slot: 'prefix' }), t('vault')));
    const add = (parent, depth, blocked) => {
      for (const f of kids(parent).filter((x) => x.kind === 'folder').sort((a, b) => coll().compare(a.name, b.name))) {
        const no = blocked || moving.has(f.id);
        list.append(h('sav-menu-item', { value: f.id, disabled: no || null, style: `padding-left:${0.4 + depth * 1.1}rem` }, h('span', { slot: 'prefix', class: 'mfi', style: '--fc:#5f7d95' }, icon('folder')), f.name));
        add(f.id, depth + 1, no);
      }
    };
    add(null, 1, false);
    list.addEventListener('sav-select', (e) => { target = e.detail.value || null; list.querySelectorAll('sav-menu-item').forEach((m) => m.toggleAttribute('current', m.getAttribute('value') === (target || ''))); });
    dialog({ title: t('move_n', { n: ids.length }), width: '28rem', body: h('div.mbox', list), actions: [{ label: t('cancel') }, { label: t('move_here'), primary: true, run: () => move(ids, target) }] });
  }
  /**
   * Files (and the folders of their paths, made again in the Vault) go through the panel of the uploads of the drive, as
   * there: what is already in the Vault is looked for first (here, in the names read in this browser: the server cannot)
   * and asked about once, then each folder is made as a row of the panel, then the files join the queue.
   */
  async function uploadList(list, parent) {
    list = list.filter((x) => !/(^|\/)(__MACOSX|\.Spotlight-V100|\.Trashes|\.fseventsd)(\/|$)/.test(x.path || ''));
    if (!list.length || !V.K) return;
    const { start, end, prep, done, ask, allDirs, lastPart, parentPath, cancelled } = upSteps;
    const job = start();
    const low = (v) => String(v).toLowerCase();
    const kid = (pid, name, kind) => kids(pid).find((x) => x.kind === kind && low(x.name) === low(name)) || null;
    // a name free in a folder ("photo (2).jpg"), also against the names given in this upload
    const given = new Map();
    const freeName = (pid, name) => {
      const taken = new Set([...kids(pid).map((x) => low(x.name)), ...(given.get(pid) || [])]);
      const dot = name.lastIndexOf('.'), [base, ext] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ''];
      let out = name;
      for (let i = 2; taken.has(low(out)); i++) out = `${base} (${i})${ext}`;
      given.set(pid, [...(given.get(pid) || []), low(out)]);
      return out;
    };
    try {
      const root = parent || null, fileKey = (x) => (x.path ? x.path + '/' : '') + x.file.name;
      const dirs = allDirs(list.map((x) => x.path || ''));
      const there = {}, had = {};
      for (const d of dirs) { const pp = parentPath(d), pid = pp ? there[pp] : root; if (pp && !pid) continue; const f = kid(pid, lastPart(d), 'folder'); if (f) there[d] = f.id; }
      for (const x of list) { const pid = x.path ? there[x.path] : root; if (x.path && !pid) continue; const f = kid(pid, x.file.name, 'file'); if (f) had[fileKey(x)] = f.id; }
      const topThere = dirs.filter((d) => !d.includes('/') && there[d]);
      const clash = (merge) => list.filter((x) => had[fileKey(x)] && (merge || !x.path)).map(fileKey);
      let plan = { merge: true, files: 'skip' };
      if (topThere.length || clash(true).length) {
        plan = await ask(topThere, clash, { vault: true });
        if (!plan) return; // Cancel: nothing travels
      }
      // the folders, a row each in the panel; a folder already there is used as it is (or, chosen so, a new one next to it)
      const ids = { '': root };
      for (const d of dirs) {
        if (job.ctrl.signal.aborted || !V.K) throw cancelled();
        const pid = ids[parentPath(d)], fresh = !plan.merge && !d.includes('/');
        const same = fresh ? null : (plan.merge && there[d]) || kid(pid, lastPart(d), 'folder')?.id;
        if (same) { ids[d] = same; done(prep('folder', d, ''), t('up_folder_there')); continue; }
        const row = prep('folder', d, t('up_folder_making')), name = fresh ? freeName(pid, lastPart(d)) : lastPart(d);
        try {
          const r = await vapi('vault.folder', { parent: pid, meta: await seal({ n: name }) });
          const n = await plain(r.item);
          nodes.set(n.id, n);
          ids[d] = n.id;
          done(row, name !== lastPart(d) ? t('up_folder_made_as', { name }) : t('up_folder_made'));
        } catch (e) { done(row, errText(e), 'error'); throw e; }
      }
      if (dirs.length) draw();
      const stNow = st;
      queueUploads(list.map((x) => {
        const folder = ids[x.path || ''] || null;
        const base = { file: x.file, folder, send: (file, f, opts) => sendFile(file, f, opts, stNow), after: arrived };
        const old = (plan.merge || !x.path) && had[fileKey(x)];
        if (!old) return base;
        if (plan.files === 'skip') return { ...base, skip: true, note: t('up_skip_there') };
        if (plan.files === 'keep') return { ...base, name: freeName(folder, x.file.name) };
        // replace: once the new one has arrived the file takes its content, and what it had becomes a version (or, chosen
        // so, the old one goes for ever)
        return { ...base, opts: { replace: old }, after: (q) => { arrived(q); if (plan.version === false) dropOld(old); else supersede(old, q.item?.id); } };
      }));
    } catch (e) { if (e.code !== 'cancelled') fail(e); } finally { end(job); }
  }
  /** A file replaced by one just uploaded, without keeping a version: deleted for ever (the Vault has no trash). */
  async function dropOld(id) {
    try {
      const r = await vapi('vault.delete', { ids: [id] });
      nodes.delete(id);
      if (r.used !== undefined) spaceOf(r);
      if (alive && !sel.size) draw();
    } catch (e) { fail(e); }
  }
  /** A file replaced by one just uploaded: it keeps its id and its place with the new content; what it had becomes a version. */
  async function supersede(old, id) {
    if (!id) return;
    try {
      const r = await vapi('vault.supersede', { old, new: id });
      const was = nodes.get(old), now = nodes.get(id);
      nodes.delete(id);
      if (now) nodes.set(old, { ...now, id: old, parent: was?.parent ?? now.parent, created: was?.created ?? now.created });
      dropThumb(old);
      spaceOf(r);
      if (alive && !sel.size) draw();
    } catch (e) { fail(e); }
  }
  let redrawSoon = 0;
  function arrived(q) {
    if (!V.K || !q.item) return;
    nodes.set(q.item.id, { id: q.item.id, kind: 'file', parent: q.item.parent || null, name: q.item.name, mime: q.item.mime, size: q.item.size, csize: q.item.csize, seg: q.item.seg, key: q.item.key, modified: q.item.modified, created: q.item.created, updated: q.item.updated });
    if (!alive) return;
    clearTimeout(redrawSoon);
    redrawSoon = setTimeout(() => { if (!sel.size) draw(); }, 300);
  }

  // ---------------------------------------------------------------- the page: files dropped in, keys, the right button

  const folderAt = (e) => { const c = e.target.closest?.('[data-id]'), x = c && nodes.get(c.dataset.id); return x?.kind === 'folder' ? { node: c, name: x.name, id: x.id } : null; };
  const stopDrop = window.SavOffice?.dropOpen?.({ icon: 'upload',
    when: () => hbody.isConnected && !dragging && !!V.K, note: () => t('vault_drop_note'), fail,
    into: (e) => folderAt(e) || { name: pathOf(folder).pop()?.name || t('vault') },
    drop: async (e) => { const to = folderAt(e)?.id ?? folder; uploadList(await walkDrop(e.dataTransfer), to); },
  });
  const onKey = (e) => {
    if (!V.K || e.target.closest?.('sav-input, input, textarea, sav-dialog, sav-password')) return;
    if ((e.key === 'Delete' || e.key === 'Backspace') && sel.size) { e.preventDefault(); destroy([...sel]); }
    else if (e.key === 'Escape' && sel.size) { sel.clear(); draw(); }
    else if ((e.ctrlKey || e.metaKey) && e.key === 'a') { e.preventDefault(); items().forEach((x) => sel.add(x.id)); draw(); }
  };
  addEventListener('keydown', onKey);
  const onMenu = (e) => {
    if (!V.K || e.target.closest('sav-dialog, sav-popover, sav-dropdown, .ctxm, sav-input, sav-password') || !main.contains(e.target)) return;
    e.preventDefault();
    const it = e.target.closest('[data-id]'), x = it && nodes.get(it.dataset.id);
    // more than one chosen (and the pointer on one of them, or on the empty space): what the bar of the selection does
    if (sel.size > 1 && (!x || sel.has(x.id))) {
      const chosen = [...sel].map((id) => nodes.get(id)).filter(Boolean);
      return ctxAt(e.clientX, e.clientY, [{ head: t(sel.size === 1 ? 'n_selected_1' : 'n_selected', { n: sel.size }) }, ['folder-input', t('move'), () => moveDialog([...sel])],
        ['download', t('download'), () => downloadZip(chosen, (pathOf(folder).pop()?.name || t('vault')) + '.zip')], '-', ['trash-2', t('delete_forever'), () => destroy([...sel]), { danger: true }],
        '-', ['x', t('clear_sel'), () => { sel.clear(); draw(); }]], { label: t(sel.size === 1 ? 'n_selected_1' : 'n_selected', { n: sel.size }) });
    }
    if (x) return choose.hold(x.id) || ctxAt(e.clientX, e.clientY, menuOf(x), { label: x.name });
    const pref = (o) => { setPrefs(o).catch(() => {}); draw(); };
    ctxAt(e.clientX, e.clientY, [['folder-plus', t('new_folder'), () => newFolder()], ['upload', t('upload_files'), upFiles], ['folder-up', t('upload_folder'), upDir], '-',
      items().length ? ['square-check', t('select_all'), () => { items().forEach((y) => sel.add(y.id)); draw(); }, { kbd: 'Mod+A' }] : null, '-',
      { head: t('view') }, ['grid', t('v_grid'), () => pref({ view: 'grid' }), { check: view() === 'grid' }], ['list', t('v_list'), () => pref({ view: 'list' }), { check: view() === 'list' }],
      { head: t('sort') }, ...['name', 'updated', 'size'].map((k) => ['', t('sort_' + k), () => pref({ sort: k }), { check: (prefs().sort || 'name') === k }]), '-',
      ['refresh-cw', t('refresh'), () => loadAll().then(draw, fail)], ['lock', t('vault_lock'), () => lockNow()]], { label: t('vault') });
  };
  const onDown = (e) => choose.down(e);
  page.addEventListener('contextmenu', onMenu);
  page.addEventListener('pointerdown', onDown, true);

  put(body, skeleton(view() === 'list' ? 'rows' : 'cards', { head: false }));
  try {
    st = await vapi('vault.state');
    spaceOf(st);
    if (V.K) await loadAll(); else if (st.setup) await reopen();
  } catch (e) {
    put(body, empty('cloud-off', errText(e), '', btn(t('retry'), { onclick: () => go('#/vault') })));
    return () => { alive = false; stopDrop?.(); onLock.delete(redraw); };
  }
  document.title = t('vault') + ' – SavDrive';
  redraw();
  return () => {
    alive = false;
    onLock.delete(redraw);
    // the PIN is asked every time the Vault is opened again, unless it was remembered; going into one of its folders keeps it open
    setTimeout(() => { if (V.K && !V.rememberUntil && !location.hash.startsWith('#/vault')) lock(); }, 0);
    clearTimeout(redrawSoon);
    stopDrop?.();
    removeEventListener('keydown', onKey);
    page.removeEventListener('contextmenu', onMenu);
  };
}
