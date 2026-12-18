/**
 * Copies of the diary made on the device, outside the account:
 *   - encrypted backup (the one advised): a JSON file whose pages (and photos, if wanted) are encrypted with a password chosen
 *     at that moment (PBKDF2-SHA-256, 600 000 rounds, random salt; AES-256-GCM). It opens again in SavDiary, in this account
 *     or another one, even if the Vault is lost: keep it and its password in two different places.
 *   - Markdown: every page as text, one after the other, to read or print anywhere (no photos). In clear: after a warning.
 *   - JSON: every page as data, for other programs (no photos). In clear: after a warning.
 */
import { confirm, dialog, errText, h, toast } from './ui.js';
import { getLang, t } from './i18n.js';
import { S, download, pages } from './store.js';
import { addPages, newUid, photoPlain, sendPhoto } from './vault.js';
import { bodyName, emotionName, geoText, longDay, moodOf, normalise } from './model.js';
import { b64, unb64 } from '../../savdrive/assets/vaultcore.js';

const te = new TextEncoder(), td = new TextDecoder();
const ITER = 600000;
const keyOf = async (pass, salt, iterations, use) => crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, await crypto.subtle.importKey('raw', te.encode(pass.normalize('NFC')), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, [use]);
const AAD = te.encode('savdiary-backup-v1');
const stamp = () => new Date().toISOString().slice(0, 10);
/** The pages kept now (not those in the trash), the oldest day first. */
const kept = () => pages().sort((a, b) => a.page.date.localeCompare(b.page.date) || (a.page.time || '').localeCompare(b.page.time || ''));

export const isBackup = (j) => j && j.app === 'SavDiary' && j.kind === 'backup';

/** A password chosen twice (at least 8 characters), and whether the photos go too: {pass, photos} or null. */
function choosePassword() {
  return new Promise((res) => {
    let out = null;
    const a = h('sav-input', { label: t('bk_pw'), type: 'password', 'password-toggle': true, autocomplete: 'new-password', help: t('bk_pw_t') });
    const b = h('sav-input', { label: t('bk_pw2'), type: 'password', 'password-toggle': true, autocomplete: 'new-password' });
    const ph = h('sav-switch', { checked: true }, t('bk_photos'));
    const hasPhotos = kept().some((x) => x.page.photos.length);
    dialog({ title: t('bk_enc'), width: '28rem', body: h('div.form', h('p.muted', t('bk_enc_t')), a, b, hasPhotos ? ph : null), onclose: () => res(out),
      actions: [{ label: t('cancel') }, { label: t('bk_make'), primary: true, icon: 'download', run: () => {
        const v = String(a.value || '');
        if (v.length < 8) throw Object.assign(new Error(), { code: 'password_short' });
        if (v !== String(b.value || '')) throw Object.assign(new Error(), { code: 'bk_mismatch' });
        out = { pass: v, photos: hasPhotos && !!ph.checked };
        return undefined;
      } }] });
  });
}

/** The encrypted backup, downloaded. */
export async function exportEncrypted() {
  const list = kept();
  if (!list.length) return toast(t('bk_nothing'), 'neutral');
  const c = await choosePassword();
  if (!c) return;
  const photos = {};
  if (c.photos) {
    const all = list.flatMap((x) => x.page.photos);
    const note = toast(t('bk_photos_wait', { n: all.length }), 'neutral', { duration: 60000 });
    for (const p of all) {
      try { photos[p.uid] = { full: b64(await photoPlain(p.uid, 'full')), thumb: b64(await photoPlain(p.uid, 'thumb')) }; } catch { /* a photo that cannot be read stays out */ }
    }
    note?.close?.();
  }
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const plain = te.encode(JSON.stringify({ pages: list.map((x) => ({ uid: x.uid, created: x.created, page: x.page })), photos }));
  const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: AAD }, await keyOf(c.pass, salt, ITER, 'encrypt'), plain));
  const file = { app: 'SavDiary', kind: 'backup', v: 1, made: new Date().toISOString(), count: list.length, photos: Object.keys(photos).length, kdf: 'pbkdf2-sha256', iterations: ITER, salt: b64(salt), iv: b64(iv), data: b64(data) };
  download(new Blob([JSON.stringify(file)], { type: 'application/json' }), `savdiary-${stamp()}-backup.json`);
  toast(t('bk_done', { n: list.length }), 'success');
}

/** One page as Markdown. */
function md(p) {
  const facts = [
    p.mood ? `${t('mood')}: ${t(moodOf(p.mood).k)}` : '',
    p.emotions.length ? `${t('emotions')}: ${p.emotions.map(emotionName).join(', ')}` : '',
    p.color ? `${t('color')}: ${p.color}` : '',
    p.body.length ? `${t('body')}: ${p.body.map(bodyName).join(', ')}` : '',
    p.energy ? `${t('energy')}: ${p.energy}/5` : '',
    p.sleep !== null ? `${t('sleep')}: ${p.sleep} h${p.sleepQ ? ` (${p.sleepQ}/5)` : ''}` : '',
    p.weather ? `${t('weather')}: ${t('w_' + p.weather)}` : '',
    p.places.length ? `${t('places')}: ${p.places.join(', ')}` : '',
    p.geo ? `${t('location')}: ${geoText(p.geo)}` : '',
    p.people.length ? `${t('people')}: ${p.people.join(', ')}` : '',
    p.tags.length ? `${t('tags')}: ${p.tags.map((x) => '#' + x).join(' ')}` : '',
  ].filter(Boolean);
  return `## ${longDay(p.date)}${p.time ? ' · ' + p.time : ''}${p.title ? ' — ' + p.title : ''}\n\n${facts.map((f) => `- ${f}`).join('\n')}${facts.length ? '\n\n' : ''}${p.text.trim()}\n`;
}
/** Every page in clear, as Markdown or JSON, after a warning. */
export async function exportPlain(kind = 'md') {
  const list = kept();
  if (!list.length) return toast(t('bk_nothing'), 'neutral');
  if (!(await confirm(t('bk_plain_q'), t('bk_plain_t'), t('bk_plain_go')))) return;
  if (kind === 'json') download(new Blob([JSON.stringify({ app: 'SavDiary', kind: 'pages', made: new Date().toISOString(), pages: list.map((x) => x.page) }, null, 1)], { type: 'application/json' }), `savdiary-${stamp()}-plain.json`);
  else download(new Blob([`# SavDiary\n\n${list.map((x) => md(x.page)).join('\n')}`], { type: 'text/markdown' }), `savdiary-${stamp()}.md`);
  toast(t('bk_done', { n: list.length }), 'success');
}

/** The pages of a backup of SavDiary, after its password: {pages, photos} or null. */
function readBackup(j) {
  return new Promise((res) => {
    let out = null;
    const pw = h('sav-input', { label: t('bk_pw'), type: 'password', 'password-toggle': true, autocomplete: 'off' });
    const made = j.made ? new Date(j.made).toLocaleDateString(getLang(), { day: 'numeric', month: 'long', year: 'numeric' }) : '';
    dialog({ title: t('bk_open'), width: '27rem', body: h('div.form', h('p.muted', t('bk_open_t', { n: j.count ?? '?', date: made })), pw), onclose: () => res(out),
      actions: [{ label: t('cancel') }, { label: t('bk_open_go'), primary: true, run: async () => {
        const v = String(pw.value || '');
        if (!v) return false;
        if (j.kdf !== 'pbkdf2-sha256' || !(j.iterations >= 100000 && j.iterations <= 10000000)) throw Object.assign(new Error(), { code: 'bk_bad' });
        let plain;
        try { plain = JSON.parse(td.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(j.iv), additionalData: AAD }, await keyOf(v, unb64(j.salt), j.iterations, 'decrypt'), unb64(j.data)))); } catch { throw Object.assign(new Error(), { code: 'bk_wrong' }); }
        out = { pages: (plain.pages || []).map((x) => ({ uid: /^[A-Za-z0-9_-]{8,24}$/.test(x.uid || '') ? x.uid : null, page: normalise(x.page) })).filter((x) => x.page), photos: plain.photos || {} };
        return undefined;
      } }] });
    setTimeout(() => pw.focus?.(), 150);
  });
}

/** A backup chosen on the device, brought back: pages already here are left as they are. */
export function importDialog() {
  const i = h('input', { type: 'file', accept: '.json,application/json', style: 'display:none' });
  i.addEventListener('change', async () => {
    const f = i.files?.[0];
    i.remove();
    if (!f) return;
    let j;
    try { j = JSON.parse(await f.text()); } catch { toast(t('err_bk_bad'), 'danger'); return; }
    if (!isBackup(j)) { toast(t('err_bk_bad'), 'danger'); return; }
    const r = await readBackup(j);
    if (!r) return;
    const fresh = r.pages.filter((x) => !x.uid || !S.raw.has(x.uid));
    if (!fresh.length) { toast(t('bk_all_here'), 'neutral'); return; }
    const note = toast(t('bk_importing', { n: fresh.length }), 'neutral', { duration: 120000 });
    try {
      // the photos first, under the name the pages know them by
      for (const x of fresh) {
        x.uid ||= newUid();
        const kept = [];
        for (const p of x.page.photos) {
          const ph = r.photos[p.uid];
          if (!ph) continue;
          try { kept.push(await sendPhoto(x.uid, unb64(ph.full), unb64(ph.thumb), p.w, p.h, p.uid)); } catch (e) { if (e.code === 'dy_space') throw e; }
        }
        x.page.photos = kept;
      }
      const n = await addPages(fresh);
      toast(t('bk_imported', { n }), 'success');
    } catch (e) { toast(errText(e), 'danger'); } finally { note?.close?.(); }
  });
  document.body.append(i);
  i.click();
}
