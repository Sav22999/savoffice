/**
 * Codes coming in, and going out to another app:
 *   - scan(): the camera reads the QR code a site shows (or the QR codes of «Transfer accounts» of Google Authenticator,
 *     one after the other, until all their parts are read)
 *   - fromImage(): a picture or a screenshot with a QR code, or a PDF (./pdfread.js)
 *   - editor(): the key typed by hand (the sites give it under «Can't scan?»), and the change of a code
 *   - importDialog(): a file or a text of another app (Aegis, 2FAS, andOTP, Bitwarden, links otpauth://, a backup of
 *     SavAuthenticator), a picture dropped or pasted
 *   - qrDialog(): the QR code of one code, to move it to another app or device
 * Whatever comes in passes through review(): the codes found, those already kept marked, then added together.
 */
import { fromMigration, fromText, fromUri, normalise, opensSavOffice, sameCode, toUri, validSecret, cleanSecret } from './otp.js';
import { canvasOf, qrSvg, readCanvas, readImage } from './qr.js';
import { btn, copyText, dialog, fail, h, icon, select, toast, unToast } from './ui.js';
import { fromPdf } from './pdfread.js';
import { t } from './i18n.js';
import { S, api } from './store.js';
import { addCodes, isOpen, putCode, unlock, vaultError } from './vault.js';
import { isBackup, readBackup } from './backup.js';
import { go } from './account.js';

/** Before anything comes in, the Vault must be open (the codes are encrypted with it). */
async function ready() {
  if (isOpen()) return true;
  if (await unlock()) return true;
  dispatchEvent(new CustomEvent('au-lock')); // the page says why (no Vault, SavDrive not active…)
  return false;
}
const kept = () => [...S.items.values()].filter((x) => x.code).map((x) => x.code); // the trash too: a code there is restored, not added twice

/** What a QR code, a link or a text holds: {codes, skipped, encrypted, batch}. */
function parse(text) {
  const s = String(text || '').trim();
  if (/\s/.test(s)) return fromText(s); // several links, a file
  if (/^otpauth-migration:/i.test(s)) { const r = fromMigration(s); return r ? { ...r, encrypted: false } : { codes: [], skipped: 1 }; }
  if (/^(otpauth|steam):/i.test(s)) { const x = fromUri(s); return { codes: x ? [x] : [], skipped: x ? 0 : 1 }; }
  return fromText(s);
}

/**
 * The warning about the code that opens SavOffice itself, only when it is a real problem: the one of SavAccount when the
 * account is linked to it; the one of SavOffice when there is no other way in (no SavAccount linked, no passkey).
 * look(codes) shows it or hides it.
 */
function loopNote() {
  const text = h('div.small'), note = h('sav-alert.loopn', { variant: 'warning', appearance: 'soft', hidden: true }, icon('triangle-alert', { slot: 'icon' }), h('b', t('loop')), text);
  const u = S.user;
  let last = [], keys = 0, totp = true; // until auth.2fa answers, as if the codes were already the second step
  note.look = (codes) => {
    last = codes;
    const kinds = codes.map(opensSavOffice);
    const why = u?.savLinked ? (kinds.includes('account') ? (u.hasPassword ? 'loop_pw' : 'loop_t') : '') : u?.hasPassword && !keys && kinds.includes('office') ? (totp ? 'loop_own' : 'loop_soon') : '';
    note.hidden = !why;
    if (why) text.textContent = t(why);
  };
  if (u?.hasPassword && !u.savLinked) api('auth.2fa').then((d) => { keys = (d.keys || []).length; totp = d.totp !== false; note.look(last); }, () => { /* not known: the warning stays */ });
  return note;
}

// ------------------------------------------------------------------ the codes found, reviewed and added

/**
 * The codes found, each with a box: those already kept (same secret) are left out unless chosen. One code alone, new:
 * the editor, to check its name before adding it.
 */
export async function review(found, { skipped = 0, encrypted = false, pdf = false } = {}) {
  if (encrypted) { dialog({ title: t('imp_encrypted'), width: '28rem', body: h('p', t('imp_encrypted_t')), actions: [{ label: t('close') }] }); return; }
  const have = kept();
  const list = [];
  for (const c of found) if (!list.some((y) => sameCode(y, c))) list.push(c); // the same code twice in what came in
  if (!list.length) { toast(t(skipped ? 'imp_none_bad' : 'imp_none'), 'danger'); return; }
  if (list.length === 1 && !have.some((y) => sameCode(y, list[0]))) { await editor(null, list[0]); return; }
  const rows = list.map((c) => {
    const dup = have.some((y) => sameCode(y, c));
    const box = h('sav-checkbox', { checked: !dup || null }, h('span.rvname', h('b', c.issuer || c.account || t('no_name')), c.issuer && c.account ? h('small', c.account) : null), dup ? h('sav-badge', { appearance: 'soft', variant: 'neutral', pill: true }, t('imp_already')) : null);
    return { c, box };
  });
  const count = h('p.muted.small'), loop = loopNote();
  const sum = () => { loop.look(rows.filter((r) => r.box.checked).map((r) => r.c)); const n = rows.filter((r) => r.box.checked).length; count.textContent = t('imp_count', { n, all: rows.length }) + (skipped ? ' · ' + t('imp_skipped', { n: skipped }) : ''); };
  rows.forEach((r) => r.box.addEventListener('change', sum));
  sum();
  dialog({
    title: t('imp_title'), width: '32rem', cls: 'rvdlg',
    body: [pdf ? h('sav-alert.rvwarn', { variant: 'warning', appearance: 'soft' }, icon('triangle-alert', { slot: 'icon' }), t('pdf_warn')) : null, loop, count, h('div.rvlist', rows.map((r) => r.box))],
    actions: [{ label: t('cancel') }, { label: t('imp_add'), primary: true, icon: 'plus', run: async () => {
      const pick = rows.filter((r) => r.box.checked).map((r) => r.c);
      if (!pick.length) return false;
      if (S.raw.size + pick.length > S.max) throw Object.assign(new Error(), { code: 'au_full' });
      const n = await addCodes(pick);
      toast(t('imp_done', { n }), 'success');
      go('#/');
      return undefined;
    } }],
  });
}

// ------------------------------------------------------------------ the camera

/**
 * The camera, reading until it finds a QR code with codes. A transfer of Google Authenticator in several QR codes is read
 * part after part (the dialog says how many are left), then everything is reviewed together.
 */
export async function scan() {
  if (!(await ready())) return;
  if (!navigator.mediaDevices?.getUserMedia) { toast(t('cam_none'), 'danger'); return; }
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }); } catch (e) {
    toast(t(e?.name === 'NotAllowedError' ? 'cam_denied' : 'cam_none'), 'danger');
    return;
  }
  const video = h('video', { playsinline: true, muted: true, autoplay: true, class: 'camv' });
  video.srcObject = stream;
  const status = h('p.camst', t('cam_aim'));
  let done = false, timer = 0, busy = false, d;
  const parts = new Map(), codes = [];
  let skipped = 0;
  const stop = () => { done = true; clearTimeout(timer); stream.getTracks().forEach((x) => x.stop()); };
  const finish = () => { stop(); d.hide(); setTimeout(() => review(codes, { skipped }), 250); };
  const tick = async () => {
    if (done) return;
    if (!busy && video.readyState >= 2 && video.videoWidth) {
      busy = true;
      try {
        for (const text of await readCanvas(canvasOf(video, video.videoWidth, video.videoHeight, 900))) {
          if (/^otpauth-migration:/i.test(text)) {
            const r = fromMigration(text);
            if (!r) continue;
            const [i, n] = r.batch;
            if (!parts.has(i)) { parts.set(i, true); codes.push(...r.codes); skipped += r.skipped; navigator.vibrate?.(40); }
            if (parts.size >= n) return finish();
            status.textContent = t('cam_parts', { a: parts.size, b: n });
          } else {
            const r = parse(text);
            if (r.codes.length) { codes.push(...r.codes); return finish(); }
            status.textContent = t('cam_not_code');
          }
        }
      } catch (e) { if (e.code === 'qr_engine') { stop(); d.hide(); fail(e); return; } } finally { busy = false; }
    }
    timer = setTimeout(tick, 180);
  };
  d = dialog({ title: t('add_scan'), width: '30rem', cls: 'camdlg', body: [h('div.camf', video, h('div.camaim', { 'aria-hidden': 'true' })), status], actions: [{ label: t('cancel') }], onclose: stop });
  video.addEventListener('loadeddata', () => { video.play?.().catch(() => {}); tick(); }, { once: true });
}

// ------------------------------------------------------------------ a picture

/** One or more pictures with QR codes (a screenshot of the page of a site, the export of another app). */
export async function fromImages(files) {
  if (!(await ready())) return;
  const codes = [];
  let skipped = 0, none = 0;
  for (const f of files) {
    try {
      const texts = await readImage(f);
      if (!texts.length) none++;
      for (const x of texts) { const r = parse(x); codes.push(...r.codes); skipped += r.skipped; }
    } catch (e) { if (e.code === 'qr_engine') return fail(e); none++; }
  }
  if (!codes.length) { toast(t(none ? 'qr_none' : 'imp_none_bad'), 'danger'); return; }
  await review(codes, { skipped });
}
export function fromImage() {
  const i = h('input', { type: 'file', accept: 'image/*,application/pdf,.pdf', multiple: true, hidden: true });
  i.addEventListener('change', async () => {
    const files = [...i.files]; i.remove();
    if (!files.length || !(await ready())) return;
    const pdfs = files.filter(isPdf), pics = files.filter((f) => !isPdf(f));
    if (pics.length) await fromImages(pics);
    if (pdfs.length) await fromFiles(pdfs).catch(fail);
  });
  document.body.append(i);
  i.click();
}

// ------------------------------------------------------------------ typed by hand, or changed

/**
 * A code typed by hand (x null, seed: what a QR code gave, to check before adding) or the change of a code (x: the code
 * opened, {uid, rev, code}). The key of a code already kept is not shown unless asked (and never needed to rename it).
 */
export async function editor(x, seed) {
  if (!(await ready())) return;
  const c = { ...(x?.code || seed || { type: 'totp', algo: 'SHA1', digits: 6, period: 30, counter: 0 }) };
  const issuer = h('sav-input', { label: t('f_issuer'), value: c.issuer || '', maxlength: 120, placeholder: t('f_issuer_ph'), autocomplete: 'off' });
  const account = h('sav-input', { label: t('f_account'), value: c.account || '', maxlength: 160, placeholder: t('f_account_ph'), autocomplete: 'off' });
  const secret = h('sav-input', { label: t('f_secret'), value: c.secret || '', type: x ? 'password' : 'text', 'password-toggle': !!x || null, help: t('f_secret_t'), autocomplete: 'off', spellcheck: 'false', autocapitalize: 'characters', class: 'mono' });
  const type = select(t('f_type'), [['totp', t('ty_totp')], ['hotp', t('ty_hotp')], ['steam', t('ty_steam')]], c.type);
  const algo = select(t('f_algo'), [['SHA1', 'SHA-1'], ['SHA256', 'SHA-256'], ['SHA512', 'SHA-512']], c.algo);
  const digits = select(t('f_digits'), [['6', '6'], ['7', '7'], ['8', '8']], String(c.type === 'steam' ? 6 : c.digits));
  const period = select(t('f_period'), [['30', t('sec_n', { n: 30 })], ['60', t('sec_n', { n: 60 })], ['15', t('sec_n', { n: 15 })], ...(![15, 30, 60].includes(c.period) ? [[String(c.period), t('sec_n', { n: c.period })]] : [])], String(c.period));
  const counter = h('sav-number-input', { label: t('f_counter'), value: c.counter || 0, min: 0, step: 1, size: 'sm', limits: 'never' });
  const note = h('sav-textarea', { label: t('f_note'), value: c.note || '', maxlength: 1000, rows: 2, help: t('f_note_t') });
  const fav = h('sav-switch', { checked: c.fav || null }, t('nav_favs'));
  const showAll = () => { const ty = type.value; algo.hidden = digits.hidden = ty === 'steam'; period.hidden = ty === 'hotp'; counter.hidden = ty !== 'hotp'; };
  type.addEventListener('change', showAll);
  showAll();
  const custom = !!seed || !!x || c.type !== 'totp';
  const adv = h('sav-details.pfold', { summary: t('f_advanced'), open: custom && (c.type !== 'totp' || c.algo !== 'SHA1' || c.digits !== 6 || c.period !== 30) || null, appearance: 'plain' }, h('div.edgrid', type, algo, digits, period, counter));
  const loop = loopNote(), look = () => loop.look([{ issuer: issuer.value, account: account.value }]);
  for (const f of [issuer, account]) for (const ev of ['input', 'change']) f.addEventListener(ev, look);
  look();
  for (const f of [issuer, account, secret]) f.addEventListener('keydown', (e) => e.stopPropagation());
  dialog({
    title: t(x ? 'edit_title' : 'add_title'), width: '32rem', cls: 'eddlg',
    body: h('div.form', !x && !seed ? h('p.muted.small', t('add_key_t')) : null, loop, issuer, account, secret, adv, note, fav),
    actions: [{ label: t('cancel') }, { label: t(x ? 'save' : 'add'), primary: true, icon: x ? null : 'plus', run: async () => {
      const s = cleanSecret(secret.value);
      if (!validSecret(s)) throw Object.assign(new Error(), { code: 'bad_secret' });
      if (!String(issuer.value || '').trim() && !String(account.value || '').trim()) throw Object.assign(new Error(), { code: 'no_name' });
      const out = normalise({ type: type.value, secret: s, issuer: issuer.value, account: account.value, algo: algo.value, digits: digits.value, period: period.value, counter: counter.value, fav: fav.checked, note: note.value });
      if (!out) throw Object.assign(new Error(), { code: 'bad_secret' });
      if (!x && kept().some((y) => sameCode(y, out))) throw Object.assign(new Error(), { code: 'au_dup' });
      if (!x && S.raw.size >= S.max) throw Object.assign(new Error(), { code: 'au_full' });
      await putCode(out, x);
      toast(t(x ? 'saved' : 'added', { name: out.issuer || out.account }), 'success');
      if (!x && !/^#\/(favourites)?$/.test(location.hash)) go('#/');
      return undefined;
    } }],
  });
  if (!x || !document.documentElement.dataset.installed) setTimeout(() => (x ? issuer : seed ? account : issuer).focus?.(), 150);
}

// ------------------------------------------------------------------ from another app

const read = (f) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result || '')); r.onerror = () => rej(r.error); r.readAsText(f); });

/** A file of another app or of SavAuthenticator (a backup asks its password). */
const isPdf = (f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name || '');

async function fromFiles(files) {
  const images = files.filter((f) => /^image\//.test(f.type));
  if (images.length) return fromImages(images);
  const codes = [];
  let skipped = 0, pdf = false;
  for (const f of files) {
    if (isPdf(f)) {
      // a report or a printout of another app: its text, or else the QR codes on its pages
      if (f.size > 30e6) { toast(t('imp_big'), 'danger'); continue; }
      const wait = toast(t('pdf_reading'), 'neutral', { duration: 0 });
      try {
        const r = await fromPdf(new Uint8Array(await f.arrayBuffer()), { readQr: readCanvas });
        codes.push(...r.codes); skipped += r.skipped; pdf = true;
      } catch (e) {
        if (e?.name === 'PasswordException') toast(t('pdf_locked'), 'danger');
        else if (e?.code === 'qr_engine') fail(e);
        else toast(t('pdf_bad'), 'danger');
      } finally { unToast(wait); }
      continue;
    }
    if (f.size > 5e6) { toast(t('imp_big'), 'danger'); continue; }
    const text = await read(f);
    let j = null;
    try { j = JSON.parse(text); } catch { /* not JSON */ }
    if (j && isBackup(j)) { const list = await readBackup(j); if (!list) return; codes.push(...list); continue; }
    const r = fromText(text);
    if (r.encrypted) return review([], { encrypted: true });
    codes.push(...r.codes);
    skipped += r.skipped;
  }
  if (codes.length || skipped) await review(codes, { skipped, pdf });
  else if (pdf) toast(t('pdf_none'), 'danger');
  else toast(t('imp_none'), 'danger');
}

/** Files dropped on the page: pictures with QR codes, and the exports of other apps. */
export async function fromDropped(files) {
  if (!(await ready())) {
    const why = { vault_none: 'need_vault', not_activated: 'need_drive', no_crypto: 'no_crypto', network: 'vault_offline' }[vaultError];
    if (why) toast(t(why) + '. ' + t(why + '_t', { email: S.user?.email || '' }), 'danger', { duration: 9000 });
    return;
  }
  const pics = files.filter((f) => /^image\//.test(f.type)), rest = files.filter((f) => !pics.includes(f));
  if (pics.length) await fromImages(pics);
  if (rest.length) await fromFiles(rest);
}

/** Codes from another app: a file (dropped or chosen), a text pasted (links otpauth://), a picture pasted. */
export async function importDialog() {
  if (!(await ready())) return;
  const zone = h('sav-dropzone.impz', { multiple: true, accept: '.json,.txt,.2fas,.csv,.pdf,image/*,application/json,application/pdf,text/plain', label: t('imp_drop') });
  const text = h('sav-textarea', { label: t('imp_paste'), rows: 3, placeholder: 'otpauth://totp/…', spellcheck: 'false' });
  let d;
  const take = (files) => { if (!files?.length) return; d.hide(); setTimeout(() => fromFiles([...files]).catch(fail), 200); };
  zone.addEventListener('change', (e) => { const f = [...(e.detail?.files || zone.files || [])]; zone.formResetCallback?.(); take(f); });
  const onPaste = (e) => { const files = [...(e.clipboardData?.files || [])].filter((f) => /^image\//.test(f.type)); if (files.length) { e.preventDefault(); take(files); } };
  addEventListener('paste', onPaste);
  const apps = h('ul.impapps', [['Google Authenticator', 'imp_ga'], ['Aegis', 'imp_aegis'], ['2FAS', 'imp_2fas'], ['Bitwarden', 'imp_bw'], ['Step Two · PDF', 'imp_pdf'], ['andOTP · Ente · Proton · ' + t('imp_others'), 'imp_other']].map(([n, k]) => h('li', h('b', n), ' ', h('span.muted', t(k)))));
  d = dialog({
    title: t('add_import'), width: '34rem', cls: 'impdlg', onclose: () => removeEventListener('paste', onPaste),
    body: [h('p.muted.small', t('imp_intro')), zone, text, h('sav-details.pfold', { summary: t('imp_how'), appearance: 'plain' }, apps)],
    actions: [{ label: t('cancel') }, { label: t('imp_read'), primary: true, run: async () => {
      const v = String(text.value || '').trim();
      if (!v) return false;
      let j = null;
      try { j = JSON.parse(v); } catch { /* not JSON */ }
      if (j && isBackup(j)) { const list = await readBackup(j); if (list) setTimeout(() => review(list), 200); return undefined; }
      const r = parse(v);
      setTimeout(() => review(r.codes, r), 200);
      return undefined;
    } }],
  });
}

// ------------------------------------------------------------------ to another app

/** The QR code of one code (and its key, hidden until asked): another app, another phone, reads it. */
export async function qrDialog(x) {
  const c = x.code, uri = toUri(c);
  const box = h('div.qrbox', { 'aria-label': t('qr_of', { name: c.issuer || c.account }) });
  qrSvg(uri, 240).then((s) => { box.innerHTML = s; }).catch(fail);
  const key = h('sav-input', { label: t('f_secret'), value: c.secret.replace(/(.{4})/g, '$1 ').trim(), type: 'password', 'password-toggle': true, readonly: true, class: 'mono' });
  dialog({
    title: c.issuer || c.account || t('no_name'), width: '24rem', cls: 'qrdlg',
    body: [h('sav-alert', { variant: 'warning', appearance: 'soft' }, icon('triangle-alert', { slot: 'icon' }), t('qr_warn')), box, key],
    actions: [{ label: t('qr_copy_link'), icon: 'link', run: () => { copyText(uri, t('copied')); return false; } }, { label: t('close'), primary: true }],
  });
}

/** The menu «New»: what can bring a code in, as [value, icon, label, run]. */
export const ADD = () => [['scan', 'scan-qr-code', t('add_scan'), scan], ['image', 'image', t('add_image'), fromImage], ['key', 'keyboard', t('add_key'), () => editor(null)], ['import', 'file-input', t('add_import'), importDialog]];
/** The empty page of a new account: the same four ways, as big buttons. */
export const addButtons = () => h('div.addb', ADD().map(([, ic, label, run]) => btn(label, { icon: ic, appearance: 'outline', onclick: () => run() })));
