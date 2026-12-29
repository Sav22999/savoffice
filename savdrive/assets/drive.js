/**
 * The drive: a side menu (New, My drive, Recent, Starred, Shared, Trash, the space used), the folder with its path, files
 * and folders as cards or rows, selection, menus, moving, uploads with their progress, previews.
 *   #/  My drive · #/f/<id> a folder · #/recent · #/starred · #/shared · #/temp (temporary links: assets/temp.js) · #/trash · #/search/<words> · #/vault[/<id>] (vault.js)
 */
import { qr } from './qr.js';
import { ask, backBtn, btn, chooser, dropBtn, inApp, installed, selBar, renameDialog, bytes, confirm, copyText, ctxAt, dialog, drop, empty, errText, face, fail, h, icon, iconBtn, item, menuAt, mobile, primary, put, scrolls, segmented, select, toast, whole } from './ui.js';
import { getLang, has, t, when } from './i18n.js';
import { eta, duration, aboutLeft } from '../../assets/savoffice/eta.js';
import { S, api, apiAgain, readable, fileUrl, heicThumb, lazyImg, sendCover, setExtraRequests, setUploading, thumbFor, thumbUrl, upload, onOtherTab } from './store.js';
import { videoCover } from '../../assets/savoffice/cover.js';
import { canDecode, decodeJpeg } from '../../assets/savoffice/decode.js';
import { slots } from '../../assets/savoffice/slots.js';
import { upPanel } from '../../assets/savoffice/uppanel.js';
import { down } from './down.js';
import { askClash } from '../../assets/savoffice/upask.js';
import { keepSwitch } from '../../assets/savoffice/keepver.js';
import { PLACES, brand, commands, credit, go, keepVersions, placeHref, prefs, setPrefs, userMenu } from './account.js';
import { APPS, KINDS, NAMES, alsoOf, appOf, blankFile, editorOf, openInApp } from './office.js';
import { APP_PREVIEW, KIT, OFFICE_PREVIEW, SOURCE, cardShows, isArchive, kindOf, lazyApp, lazyFill } from './preview.js';
import { tempDialog, tempView } from './temp.js';
import { versionsDialog } from './versions.js';
import { shareLevels } from '../../assets/savoffice/levels.js';
import { did, historyDialog, HISTORY_ICON, undoKeys, undoSetup, undoText } from '../../assets/savoffice/undo.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';

// ------------------------------------------------------------------ small helpers

export { bytes, kindOf }; // lives in ui.js (the previews use it too); app.js takes it from here
const ext = (name) => (/\.([a-z0-9]+)$/i.exec(name || '')?.[1] || '').toLowerCase();
/**
 * Which kinds of files show what is inside them in the cards (Settings → My drive). Off by default (it is slower), except
 * the pictures peeking out of the folders; the old single switch (previews: true) turns them all on.
 */
export const PREVIEW_KINDS = ['images', 'texts', 'office', 'archives', 'folders'];
export function previewOn(kind) {
  const p = prefs().previews;
  if (p === true) return true;
  if (p && typeof p === 'object' && typeof p[kind] === 'boolean') return p[kind];
  return kind === 'folders';
}
/** A menu without a divider at its ends or two in a row (the groups that have nothing here leave no trace). */
const tidy = (list) => list.filter((v, i, a) => v !== '-' || (a.slice(0, i).some((y) => y && y !== '-' && !y.head) && a.slice(i + 1).some((y) => y && y !== '-') && a.slice(0, i).filter(Boolean).pop() !== '-'));
const appIcon = (app, size = 40) => h('img', { src: `../${app}/icons/favicon.svg`, alt: '', width: size, height: size, class: 'appic' });
const FOLDER_COLORS = ['', '#0a6fb0', '#13a079', '#c45a0c', '#c93a2f', '#86329e', '#c2307a', '#b7791f', '#55646f'];

// ------------------------------------------------------------------ uploads: two at a time, in the panel of the uploads (../../assets/savoffice/uppanel.js)

/** The files: {key, file, folder, name, size, sent, state: wait | run | done | error | skip, abort, opts, send, after, top} */
const queue = [];
/** What an upload does before its files travel, a row each: looking at what is already there, making its folders. */
const preps = [];
let keyN = 0;
/** How many uploaded files the folder waits for before showing them: one by one up to 30, then 5, 10 or 25 at a time; LIVE_WAIT at most. */
const liveBatch = (total) => (total <= 30 ? 1 : total <= 100 ? 5 : total <= 500 ? 10 : 25), LIVE_WAIT = 8000;
let running = false, afterUpload = null, sameForAll = null;
const panel = upPanel({ h, icon, iconBtn, btn, t });
/**
 * A file with this name is already in the folder (it arrived after the upload looked): replace it, keep both ("Name (2)"),
 * or leave this one out. Answers {pick, version}: version false, what the file had is not kept when it is replaced.
 */
const keepOn = keepVersions; // the switch «Keep what it had as a version» starts so (Settings › Drive, or SavPhotos: one setting)
function askConflict(name) {
  if (sameForAll) return Promise.resolve(sameForAll);
  return new Promise((res) => {
    let pick = 'skip';
    const all = h('sav-checkbox', {}, t('conflict_all'));
    const keep = keepSwitch(keepOn());
    dialog({ title: t('conflict_title'), width: '28rem', body: h('div.form', h('p', t('conflict_text', { name })), keep.el, all),
      actions: [{ label: t('conflict_skip'), run: () => { pick = 'skip'; } }, { label: t('conflict_keep'), run: () => { pick = 'keep'; } }, { label: t('conflict_replace'), primary: true, run: () => { pick = 'replace'; } }],
      onclose: () => { const out = { pick, version: keep.on() }; if (all.checked) sameForAll = out; res(out); } });
  });
}
let batchStart = 0;
const pace = eta({ windowMs: 60000, minMs: 4000 }); // the speed of the last minute (../../assets/savoffice/eta.js)
const sending = (q) => q.state === 'run' || q.state === 'wait';
/** The bytes of all the files of the panel (those cancelled, failed or skipped left out), and how many have arrived: the bar on top. */
function totals() {
  const live = queue.filter((q) => q.state !== 'error' && q.state !== 'skip');
  return { max: live.reduce((n, q) => n + q.size, 0) || 1, value: live.reduce((n, q) => n + (q.state === 'done' ? q.size : q.state === 'run' ? q.sent : 0), 0), variant: 'primary' };
}
/** How long the uploads have been going and, from the speed of the last minute, how long they still need. */
function timing() {
  const { max: total, value: sent } = totals();
  pace.add(sent);
  const left = pace.left(total - sent), parts = [t('up_elapsed', { t: duration((Date.now() - batchStart) / 1000) })];
  parts.push(left != null ? t('up_left', { t: duration(aboutLeft(left)) }) : total > sent ? t('up_left_wait') : '');
  return parts.filter(Boolean).join(' · ');
}
/** SavOffice for Mac, Windows and Linux: the uploads going on, for its icon in the menu bar or tray (nothing on the site). */
let told = false;
function tellDesktop() {
  const d = window.SavOfficeDesktop;
  if (!d?.uploads) return;
  const live = queue.filter(sending);
  if (!live.length) { if (told) d.uploads(null); told = false; return; }
  const all = queue.filter((q) => q.state !== 'error' && q.state !== 'skip');
  d.uploads({ left: live.length, n: all.length, size: all.reduce((n, q) => n + q.size, 0), sent: all.reduce((n, q) => n + (q.state === 'done' ? q.size : q.state === 'run' ? q.sent : 0), 0) });
  told = true;
}
setInterval(() => { if (queue.some((q) => q.state === 'run')) drawPanel(); else tellDesktop(); }, 1000);

const ORDER = { run: 0, prep: 1, wait: 2, error: 3, skip: 4, done: 5 };
const MAX_ROWS = 300; // a folder of thousands of files: the panel shows the first ones (what is going on comes first)
/** The uploads under way (their ctrl stops what they still do before the files travel). */
const jobs = new Set();
const cancelOne = (q) => { q.abort.abort(); q.state = 'error'; q.error = t('cancelled'); drawPanel(); };
function stopAll() {
  for (const j of jobs) j.ctrl.abort();
  for (const q of queue) if (sending(q)) { q.abort.abort(); q.state = 'error'; q.error = t('cancelled'); }
  for (const p of preps) if (p.state === 'prep') { p.state = 'error'; p.note = t('cancelled'); }
  drawPanel();
}
function clearPanel() { queue.length = 0; preps.length = 0; drawPanel(); }
function drawPanel() {
  tellDesktop();
  if (!queue.length && !preps.length) { panel.draw(null); batchStart = 0; pace.reset(); return; }
  const left = queue.filter(sending).length, done = queue.filter((q) => q.state === 'done').length;
  const preparing = preps.some((p) => p.state === 'prep');
  if (left && !batchStart) { batchStart = Date.now(); pace.reset(); }
  if (!left) batchStart = 0;
  // what is still going on at the top (the files being sent, the folders being made, then those waiting), what is over under them
  const all = [...preps, ...queue].sort((a, b) => ORDER[a.state] - ORDER[b.state]);
  panel.draw({
    title: left ? t('uploading', { n: left }) : preparing ? t('up_preparing') : t('uploaded', { n: done }),
    time: left ? timing() : null,
    bar: left ? totals() : null,
    // while it uploads: one button stops everything (what is done stays); then the panel can be closed
    actions: left || preparing ? [{ key: 'stop', label: t('cancel_all'), run: stopAll }] : [{ key: 'close', icon: 'x', label: t('close'), run: clearPanel }],
    rows: all.slice(0, MAX_ROWS).map((x) => (x.file ? {
      key: x.key, name: x.name, state: x.state, sent: x.sent, size: x.size,
      icon: x.state === 'done' ? 'check-circle' : x.state === 'error' ? 'alert-circle' : x.state === 'skip' ? 'ban' : kindOf({ name: x.name, mime: x.file?.type || '' }).ic,
      note: x.state === 'error' ? x.error : x.state === 'skip' ? x.note || t('conflict_skipped') : x.state === 'done' ? bytes(x.size) + (x.note ? ' · ' + x.note : '') : null,
      cancel: sending(x) ? { label: t('cancel'), run: () => cancelOne(x) } : null,
    } : { key: x.key, name: x.name, state: x.state, icon: x.state === 'error' ? 'alert-circle' : x.icon, note: x.note })),
    more: all.length > MAX_ROWS ? t('up_more', { n: all.length - MAX_ROWS }) : '',
  });
}
// a reload or a closed tab while files are uploading: the browser asks first (what is not sent yet would be lost)
addEventListener('beforeunload', (e) => { if (queue.some(sending) || preps.some((p) => p.state === 'prep')) { e.preventDefault(); e.returnValue = ''; } });

// ------------------------------------------------------------------ ZIP files extracted here by the server (lib/unzip.php)

/** {key, id, name, opt: {to?, into}, state: wait | run | done | error, sent, size, files, all, skipped: [[name, why]], nSkipped, folder, stop, note} */
const unzips = [];
let unzipping = false, unzipAt = 0, unzipList = false, afterUnzip = null;
const zpanel = upPanel({ h, icon, iconBtn, btn, t }), zpace = eta({ windowMs: 60000, minMs: 4000 });
const zlive = (z) => z.state === 'wait' || z.state === 'run';
const isZip = (x) => x?.kind === 'file' && /\.zip$/i.test(x.name || '') && !x.special && !x.office;
/** The name of the folder «Extract here» makes: the one of the ZIP without .zip. */
const zipBase = (x) => (x.name || '').replace(/\.zip$/i, '') || 'ZIP';
/**
 * ZIP files of the drive extracted one after the other, in a panel of their own. opt: {to (a folder id, null for My drive;
 * left out: next to each ZIP), into: 'folder' (a folder named as the ZIP, the default) or 'here' (straight in)}.
 */
function unzipFiles(list, opt = { into: 'folder' }) {
  for (const x of list) if (!unzips.some((z) => z.id === x.id && zlive(z))) unzips.push({ key: 'z' + ++keyN, id: x.id, name: x.name, opt, state: 'wait', sent: 0, size: 0, files: 0, all: 0, skipped: [], nSkipped: 0 });
  unzipDraw();
  requestAnimationFrame(() => zpanel.raise());
  unzipRun();
}
function unzipStop(z) {
  if (z.state === 'wait') { z.state = 'error'; z.note = t('cancelled'); }
  else if (z.state === 'run') z.stop = true; // the server finishes the file it is on, then stops
  unzipDraw();
}
async function unzipRun() {
  if (unzipping) return;
  unzipping = true;
  try {
    for (let z; (z = unzips.find((x) => x.state === 'wait'));) {
      z.state = 'run';
      unzipDraw();
      try {
        const s = await api('unzip.start', { id: z.id, ...z.opt });
        Object.assign(z, { size: s.total, all: s.files, folder: s.folder, started: true });
        afterUnzip?.(); // its folder shows up at once
        for (;;) {
          if (z.stop) { await api('unzip.cancel', { job: s.job }).catch(() => {}); break; }
          const r = await api('unzip.step', { job: s.job });
          if (r.busy) { await new Promise((ok) => setTimeout(ok, 1500)); continue; } // a step of before is still working
          Object.assign(z, { sent: r.bytes, files: r.files, all: r.all, nSkipped: r.skipped });
          if (r.done || r.error) {
            z.skipped = r.skippedList || [];
            if (r.folder !== undefined) z.folder = r.folder;
            if (r.used !== undefined) setSpace(r.used, r.quota, r.parts, r.sub);
            if (r.error) { z.state = 'error'; z.note = errText({ code: r.error }); } else z.state = 'done';
            break;
          }
          unzipDraw();
        }
      } catch (e) {
        if (!z.stop) { z.state = 'error'; z.note = e.code === 'quota' && e.data?.quota ? t('err_quota_file', { free: bytes(Math.max(0, e.data.quota - e.data.used)) }) : errText(e); }
      }
      if (z.stop) { z.state = 'error'; z.note = t('unzip_stopped'); }
      unzipDraw();
      afterUnzip?.();
    }
  } finally { unzipping = false; }
}
function unzipDraw() {
  if (!unzips.length) { zpanel.draw(null); unzipAt = 0; unzipList = false; return; }
  const live = unzips.filter(zlive), done = unzips.filter((z) => z.state === 'done').length;
  if (live.length && !unzipAt) { unzipAt = Date.now(); zpace.reset(); }
  if (!live.length) unzipAt = 0;
  const ok = unzips.filter((z) => z.state !== 'error' || z.files), total = ok.reduce((n, z) => n + z.size, 0), got = ok.reduce((n, z) => n + (z.state === 'done' ? z.size : z.sent), 0);
  let time = null;
  if (live.length) {
    zpace.add(got);
    const left = live.some((z) => !z.size) ? null : zpace.left(total - got);
    time = [t('up_elapsed', { t: duration((Date.now() - unzipAt) / 1000) }), left != null ? t('up_left', { t: duration(aboutLeft(left)) }) : t('up_left_wait')].join(' · ');
  }
  const skipped = unzips.flatMap((z) => z.skipped), more = unzips.reduce((n, z) => n + z.nSkipped, 0);
  zpanel.draw({
    title: live.length ? t('unzipping', { n: live.length }) : t('unzipped', { n: done }),
    time,
    bar: live.length ? { value: got, max: total || 1, variant: 'primary' } : null,
    actions: live.length ? [{ key: 'stop', label: t('cancel_all'), run: () => unzips.forEach(unzipStop) }] : [{ key: 'close', icon: 'x', label: t('close'), run: () => { unzips.length = 0; unzipDraw(); } }],
    rows: unzips.map((z) => ({
      key: z.key, name: z.name, state: z.state, sent: z.sent, size: z.size || 1,
      icon: z.state === 'done' ? 'check-circle' : z.state === 'error' ? 'alert-circle' : 'file-archive',
      note: z.state === 'done' ? t('unzip_done', { n: z.files }) + (z.nSkipped ? ' · ' + t('unzip_left_out', { n: z.nSkipped }) : '')
        : z.state === 'error' ? z.note + (z.files ? ' · ' + t('unzip_done', { n: z.files }) : '')
          : z.stop ? t('unzip_stopping') : z.state === 'run' && !z.size ? t('unzip_reading') : null,
      cancel: zlive(z) && !z.stop ? { label: t('cancel'), run: () => unzipStop(z) } : null,
      act: z.started && !zlive(z) && (z.state === 'done' || z.files) ? { label: t('open'), run: () => go(z.folder ? '#/f/' + z.folder.id : '#/') } : null, // folder null: My drive
    })),
    // what was left out, and why (password, another method…)
    below: more && !live.length ? [{ key: 'skip', sig: more + '|' + unzipList, render: () => [
      h('div.uskip', h('small.muted', icon('alert-triangle'), ' ', t('unzip_skipped', { n: more })), btn(unzipList ? t('hide') : t('unzip_which'), { size: 'sm', appearance: 'ghost', onclick: () => { unzipList = !unzipList; unzipDraw(); } })),
      unzipList ? h('ul.uskiplist', skipped.map(([name, why]) => h('li', `${name} — ${t('unzip_why_' + why)}`)), more > skipped.length ? h('li.muted', '…') : null) : null] }] : [],
  });
}
setInterval(() => { if (unzips.some((z) => z.state === 'run')) unzipDraw(); }, 1000);
// the steps are asked by this page: leaving it stops the extraction (what is done stays), so the browser asks first
addEventListener('beforeunload', (e) => { if (unzips.some(zlive)) { e.preventDefault(); e.returnValue = ''; } });

/** Files the systems leave in folders (macOS, Windows): never uploaded. */
const JUNK = /^(\.DS_Store|Thumbs\.db|desktop\.ini|\._.*|\.localized|\.Spotlight-V100|\.Trashes|\.fseventsd)$/i;
/** items: [{file, folder, name, opts, skip, note}]: they join the files already travelling (in the same panel) */
function enqueue(items) {
  items = items.filter((x) => !JUNK.test(x.name || x.file.name));
  if (!items.length) return;
  for (const x of items) queue.push({ ...x, key: 'f' + ++keyN, name: x.name || x.file.name, size: x.file.size, sent: 0, state: x.skip ? 'skip' : 'wait', abort: new AbortController() });
  drawPanel();
  if (!items.some((x) => !x.skip)) return;
  if (pool && !pool.over) pool.poke(); else run();
}
/** How many files travel at the same time (like SavPhotos): chosen by the admins (Admin › Settings, 1–10, 2 at the start: auth.config); one that takes long goes on in an extra slot (../../assets/savoffice/slots.js) */
const upParallel = () => { const n = Math.round(Number(S.config?.upParallel)); return n >= 1 && n <= 10 ? n : 2; };
let pool = null;
async function run() {
  if (running) return;
  running = true;
  // the next file still waiting; its state is set to 'run' before any await, so two slots never take the same one
  const take = () => { const q = queue.find((x) => x.state === 'wait'); if (q) q.state = 'run'; return q || null; };
  const send = async (q) => {
    drawPanel();
    try {
      const opts = { name: q.name, signal: q.abort.signal, onProgress: (n) => { q.sent = n; drawPanel(); }, ...(q.opts || {}) };
      let r;
      // a video: its cover drawn meanwhile from the file on this device (nothing travels for it), sent once it has arrived
      // the small picture of what the server cannot read, made here from the file: a frame of a video, a HEIC, a TIFF
      const qk = kindOf({ name: q.name || q.file.name, mime: q.file.type }).k;
      const qn = q.name || q.file.name;
      const cover = q.send ? null : qk === 'video' ? videoCover(q.file) : canDecode(q.file.type, qn) ? decodeJpeg(q.file, q.file.type, qn, 480, 0.8).catch(() => null) : null;
      // q.send: another way to send it (the Vault encrypts it first, vault.js)
      try { r = await (q.send || upload)(q.file, q.folder, opts); } catch (e) {
        if (e.code !== 'name_taken') throw e;
        const { pick: what, version } = await askConflict(q.name);
        if (what === 'skip') { q.state = 'skip'; drawPanel(); return; }
        r = await upload(q.file, q.folder, what === 'replace' ? { ...opts, replace: e.data.existing, version } : { ...opts, conflict: 'rename' });
      }
      q.state = 'done';
      q.item = r.item;
      if (q.opts?.replace) q.note = t('up_replaced');
      else if (r.item?.name && r.item.name !== q.name) q.note = t('up_named', { name: r.item.name });
      if (cover && r.item?.id) await Promise.race([cover.then((b) => (b ? sendCover(r.item.id, b) : null)).catch(() => {}), new Promise((ok) => setTimeout(ok, 4000))]);
      if (r.used !== undefined) setSpace(r.used, r.quota, r.parts, r.sub);
    } catch (e) {
      if (q.state !== 'error') { q.state = 'error'; q.error = e.code === 'quota' || e.code === 'vault_quota' ? t(e.code === 'quota' ? 'err_quota_file' : 'err_vault_quota_file', { free: bytes(Math.max(0, (e.data?.quota || 0) - (e.data?.used || 0))) }) : errText(e); }
    }
    drawPanel();
    // the file appears in the folder at once (from the answer of the upload, no other request); the whole list once at the end
    if (q.state === 'done') (q.after || afterUpload)?.(q);
  };
  // files added while the last ones were finishing start in a new round, never left waiting
  do {
    pool = slots({ take, work: (q) => { setUploading(1); return send(q).finally(() => setUploading(-1)); }, normal: upParallel(), onExtra: setExtraRequests, progress: (q) => [q.sent, q.size] });
    await pool.done;
  } while (queue.some((q) => q.state === 'wait'));
  running = false;
  afterUpload?.(null);
  sameForAll = null;
  const over = () => queue.length && queue.every((q) => q.state === 'done' || q.state === 'skip') && !preps.some((p) => p.state !== 'done') && !jobs.size;
  if (over()) setTimeout(() => { if (over()) clearPanel(); }, 4000);
}

/**
 * Files (and folders) dropped or pasted from the device: folders are walked, and made again in the drive. entries: those of
 * dt.items, taken at once by the caller when it awaits something first (they last only while the event is going on).
 */
async function walkDrop(dt, entries = [...(dt.items || [])].map((i) => i.webkitGetAsEntry?.()).filter(Boolean)) {
  const out = [];
  if (!entries.length) return [...(dt.files || [])].map((file) => ({ file, path: '' }));
  const readAll = (dir) => new Promise((res) => { const r = dir.createReader(), all = []; const next = () => r.readEntries((list) => { if (!list.length) return res(all); all.push(...list); next(); }, () => res(all)); next(); });
  const walk = async (e, path) => {
    if (e.isFile) out.push({ file: await new Promise((res, rej) => e.file(res, rej)), path });
    else if (e.isDirectory) for (const c of await readAll(e)) await walk(c, path ? `${path}/${e.name}` : e.name);
  };
  for (const e of entries) await walk(e, '');
  return out;
}

/**
 * The files that can be read, of those dropped or pasted on "Temporary" (a link holds files): a folder comes as a file that
 * cannot be read, and is left out with a word.
 */
async function onlyFiles(files) {
  const ok = [];
  for (const f of files) if (await readable(f)) ok.push(f);
  if (ok.length < files.length) toast(t('temp_no_folders'), 'warning');
  return ok;
}

/** A row of the panel for a step before the files travel; done(note) / failed(note) when it is over. */
function prep(ic, name, note) {
  const p = { key: 'p' + ++keyN, icon: ic, name, note, state: 'prep' };
  preps.push(p);
  drawPanel();
  return p;
}
const prepDone = (p, note, state = 'done') => { p.state = state; p.note = note; drawPanel(); };
const prepGone = (p) => { const i = preps.indexOf(p); if (i >= 0) preps.splice(i, 1); drawPanel(); };
const cancelled = () => Object.assign(new Error('cancelled'), { code: 'cancelled', silent: true });
const lastPart = (p) => p.slice(p.lastIndexOf('/') + 1), parentPath = (p) => (p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '');
const slices = (a, k) => Array.from({ length: Math.ceil(a.length / k) }, (_, i) => a.slice(i * k, i * k + k));
/** Every folder of the paths (a/b/c gives a, a/b, a/b/c), the outer ones first. */
const allDirs = (paths) => {
  const set = new Set();
  for (const p of paths) if (p) { const parts = p.split('/').filter(Boolean); for (let i = 1; i <= parts.length; i++) set.add(parts.slice(0, i).join('/')); }
  return [...set].sort((a, b) => a.split('/').length - b.split('/').length || a.localeCompare(b));
};
/** Which of the folders and files of an upload are already where it goes (api upload.check), asked in parts. */
async function lookUp(folder, dirs, files) {
  const out = { addOnly: false, dirs: {}, files: {} }, K = 5000;
  for (let i = 0; i === 0 || i < Math.max(dirs.length, files.length); i += K) {
    const r = await apiAgain('upload.check', { folder: folder || null, dirs: dirs.slice(i, i + K), files: files.slice(i, i + K) }, {}, { top: true });
    if (r.addOnly) return { addOnly: true, dirs: {}, files: {} };
    Object.assign(out.dirs, r.dirs || {});
    Object.assign(out.files, r.files || {});
  }
  return out;
}
/**
 * Makes the folders of an upload under `parent`, a level at a time (25 in one request, api folder.batch), each a row of the
 * panel, and returns their ids by path. there: the folders already there to use as they are (path → id); fresh: the
 * outer folders are made new next to those with the same name ("Name (2)") instead of being used again.
 */
async function makeFolders(dirs, parent, there, fresh, job) {
  const ids = { '': parent };
  const levels = new Map();
  for (const d of dirs) { const n = d.split('/').length; levels.set(n, [...(levels.get(n) || []), d]); }
  for (const [, level] of [...levels].sort((a, b) => a[0] - b[0])) {
    const todo = [];
    for (const d of level) {
      if (there[d]) { ids[d] = there[d]; prep('folder', d, t('up_folder_there')).state = 'done'; continue; }
      todo.push({ d, row: prep('folder', d, t('up_folder_making')) });
    }
    for (const part of slices(todo, 25)) {
      if (job.ctrl.signal.aborted) throw cancelled();
      let r;
      // key: sent again after a connection that dropped, the server gives the same answer instead of making the folders twice
      const key = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
      try {
        r = await apiAgain('folder.batch', { key, items: part.map(({ d }) => ({ parent: ids[parentPath(d)] || null, name: lastPart(d), reuse: !(fresh && !d.includes('/')) })) }, {}, { top: true });
      } catch (e) { for (const { row } of part) prepDone(row, errText(e), 'error'); throw e; }
      r.items.forEach((it, i) => {
        const { d, row } = part[i];
        if (it.error) { prepDone(row, errText({ code: it.error }), 'error'); return; }
        ids[d] = it.id;
        prepDone(row, it.reused ? t('up_folder_there') : it.name !== lastPart(d) ? t('up_folder_made_as', { name: it.name }) : t('up_folder_made'));
      });
      // a folder that could not be made: nothing goes on (its files would end up in the wrong place)
      const bad = r.items.find((it) => it.error);
      if (bad) throw Object.assign(new Error(bad.error), { code: bad.error, silent: true });
    }
  }
  return ids;
}
/**
 * Some of what is uploaded is already there: asked once, before anything travels. dirs: the outer folders already there;
 * clash(merge): the files already there (with merge false only those outside the folders, the others go into new ones).
 * Answers {merge, files: replace | keep | skip, version}, or null (Cancel: nothing is uploaded); version false: replaced
 * without keeping what they had.
 */
function askPlan(dirs, clash, { vault = false } = {}) {
  return askClash({ h, put, dialog, t }, dirs, clash, { ...(vault ? { replaceT: 'clash_replace_vault_t' } : {}), version: { on: keepOn(), vault } });
}
/**
 * An upload from the device (chosen, dropped, pasted): the panel opens at once; first what is already there is looked for
 * (and asked about once), then the folders are made, each shown, and the files join the queue.
 * list: [{file, path}] (path: the folders inside the upload that hold the file, "Holidays/2026")
 */
async function uploadAll(list, folder) {
  // the files the systems leave in folders, and the folders of them (__MACOSX), stay out: no empty folder made for them
  list = list.filter((x) => !JUNK.test(x.file.name) && !/(^|\/)(__MACOSX|\.Spotlight-V100|\.Trashes|\.fseventsd)(\/|$)/.test(x.path || ''));
  if (!list.length) return;
  const job = { ctrl: new AbortController() };
  jobs.add(job);
  const look = prep('file-search', t('up_look'), t('up_look_t', { n: list.length }));
  const stop = () => { if (job.ctrl.signal.aborted) throw cancelled(); };
  try {
    const fileKey = (x) => (x.path ? x.path + '/' : '') + x.file.name;
    const dirs = allDirs(list.map((x) => x.path || ''));
    const found = await lookUp(folder, dirs, list.map(fileKey));
    stop();
    const topThere = dirs.filter((d) => !d.includes('/') && found.dirs[d]);
    const clash = (merge) => list.filter((x) => found.files[fileKey(x)] && (merge || !x.path)).map(fileKey);
    let plan = { merge: true, files: 'skip' };
    if (!found.addOnly && (topThere.length || clash(true).length)) {
      // the panel stays while the question is open, saying what it waits for
      look.note = t('up_look_ask');
      drawPanel();
      plan = await askPlan(topThere, clash);
      stop();
      if (!plan) { prepDone(look, t('cancelled'), 'error'); return; } // Cancel: nothing travels
    }
    prepGone(look);
    const ids = await makeFolders(dirs, folder, plan.merge ? found.dirs : {}, !plan.merge, job);
    stop();
    if (dirs.length) afterUpload?.(null); // the folders just made show up before their files travel
    // top: the folder dropped (or chosen) that holds the file, as a card of the folder that is open: its count grows live
    // a file with no path (pasted with ⌘/Ctrl+V, a screenshot, a text) goes into the folder given, like the others at its top
    enqueue(list.map((x) => {
      const base = { file: x.file, folder: ids[x.path || ''] || null, top: x.path ? ids[x.path.split('/')[0]] || null : null };
      const had = (plan.merge || !x.path) && found.files[fileKey(x)];
      if (!had) return base;
      if (plan.files === 'skip') return { ...base, skip: true, note: t('up_skip_there') };
      return { ...base, opts: plan.files === 'replace' ? { replace: had, version: plan.version } : { conflict: 'rename' } };
    }));
  } catch (e) {
    if (look.state === 'prep') prepDone(look, e.code === 'cancelled' ? t('cancelled') : errText(e), 'error');
    if (e.code !== 'cancelled') fail(e);
  } finally {
    jobs.delete(job);
    drawPanel();
  }
}
// the Vault (vault.js) sends its files through the same panel, with its own q.send and q.after; it makes its own folders
// (their names are encrypted there) with the same rows in the panel, and asks the same question about what is there
const upSteps = {
  start() { const job = { ctrl: new AbortController() }; jobs.add(job); return job; },
  end(job) { jobs.delete(job); drawPanel(); },
  prep, done: prepDone, gone: prepGone, ask: askPlan, allDirs, lastPart, parentPath, cancelled,
};
export { upSteps };
export { duration };
export { enqueue as queueUploads, uploadAll as uploadItems, walkDrop, pick as pickFiles, setSpace as showSpace };
const pick = (o = {}) => new Promise((res) => {
  const i = h('input', { type: 'file', multiple: true, webkitdirectory: o.dir || null });
  i.addEventListener('change', () => res([...i.files]));
  i.addEventListener('cancel', () => res([]));
  i.click();
});

// ------------------------------------------------------------------ the space used, in the side menu

let spaceBox = null;
/** The space of the whole of SavOffice (one for each person): the bar, and what each app keeps, largest first. */
// sub: the apps that keep their files in SavDrive (SavPhotos, SavPdfs, SavConverter, SavCompresser), shown under it: their bytes are already in SavDrive's
const APP_NAMES = { savdrive: 'SavDrive', savphotos: 'SavPhotos', savpdfs: 'SavPdfs', savconverter: 'SavConverter', savcompresser: 'SavCompresser', savclasses: 'SavClasses' };
const partRow = (app, b, cls = 'li') => h(cls, app === 'versions' ? icon('file-clock', { class: 'qvic' }) : h('img', { src: `../${app}/icons/favicon.svg`, alt: '', width: 16, height: 16 }), h('span', app === 'versions' ? t('ver_space') : NAMES[app] || APP_NAMES[app] || app), h('b', bytes(b)));
export const spaceParts = (parts, sub) => Object.entries(parts || {}).filter(([, b]) => b > 0).sort((a, b) => b[1] - a[1]).flatMap(([app, b]) => {
  const inner = app === 'savdrive' ? Object.entries(sub || {}).filter(([, x]) => x > 0).sort((x, y) => y[1] - x[1]) : [];
  return [partRow(app, b), ...inner.map(([a, x]) => { const li = partRow(a, x, 'li.qsub'); li.title = a === 'versions' ? t('ver_space_hint') : t('space_in_drive', { app: APP_NAMES[a] || a }); return li; })];
});
export const unlimited = (quota) => quota >= 1e18; // the server sends the largest number it has
/** 'full', 'low' (5% left, at least 50 MB) or '': the rule of every app (../../assets/savoffice/savoffice.js) */
const spaceLow = (used, quota) => window.SavOffice?.spaceLevel?.(used, quota) ?? (unlimited(quota) || !quota ? '' : used >= quota ? 'full' : quota - used <= Math.max(quota * 0.05, 52428800) ? 'low' : '');
function setSpace(used, quota, parts, sub) {
  if (S.user) { S.user.used = used; S.user.quota = quota; if (parts) S.user.parts = parts; if (sub) S.user.sub = sub; }
  // the note of every app when little is left (../../assets/savoffice/savoffice.js): told at once after an upload
  dispatchEvent(new CustomEvent('savoffice-space', { detail: { used, quota } }));
  if (!spaceBox) return;
  const pc = unlimited(quota) ? 0 : quota ? Math.min(100, (used / quota) * 100) : 0, list = spaceParts(parts || S.user?.parts, sub || S.user?.sub);
  put(spaceBox, h('div.qhead', icon('hard-drive'), h('b', t('space'))), unlimited(quota) ? null : h('sav-progress-bar', { value: Math.max(pc, used ? 1 : 0), max: 100, variant: spaceLow(used, quota) === 'full' ? 'danger' : spaceLow(used, quota) ? 'warning' : 'primary', 'aria-label': t('space') }),
    h('small', unlimited(quota) ? t('space_used_unl', { used: bytes(used) }) + ' · ' + t('unlimited').toLowerCase() : t('space_used', { used: bytes(used), quota: bytes(quota) })), spaceLow(used, quota) ? h('small.qwarn', t(spaceLow(used, quota) === 'full' ? 'space_full' : 'space_low')) : null,
    list.length > 1 || (list.length === 1 && !Object.keys(parts || S.user?.parts || {}).includes('savdrive')) ? h('ul.qparts', { 'aria-label': t('space_apps') }, list) : null);
}

// ------------------------------------------------------------------ the screen

const VIEWS = { withme: ['users', 'withme'], recent: ['clock', 'recent'], starred: ['star', 'starred'], shared: ['link', 'shared'], temp: ['timer', 'temp'], trash: ['trash', 'trash'] }; // the icons of the side menu (account.js PLACES)
/** The levels on something of somebody else (lib/access.php), from the weakest; the owner can do everything. */
export const ROLES = ['view', 'read', 'comment', 'add', 'write', 'move', 'delete'];
const LV = { view: 1, read: 2, comment: 3, add: 4, write: 5, move: 6, delete: 7, owner: 9 };
const can = (x, need) => (LV[x?.role || 'owner'] || 0) >= LV[need];
/** What was copied or cut in the drive, to be pasted in another folder: {ids, names, cut}. Kept while the tab lives. */
const CLIP = 'savdrive-clip';
const CLIP_MARK = 'savdrive:clip:'; // what goes into the system clipboard when things are copied or cut here
const clipGet = () => { try { const c = JSON.parse(sessionStorage.getItem(CLIP) || 'null'); return c && Array.isArray(c.ids) && c.ids.length ? c : null; } catch { return null; } };
const clipSet = (c) => { try { if (c) sessionStorage.setItem(CLIP, JSON.stringify(c)); else sessionStorage.removeItem(CLIP); } catch { /* no storage: nothing to paste later */ } };

// ------------------------------------------------------------------ what the apps of SavOffice keep (office.get)

/** The extension of the files of an app ('savdocuments' → 'savdoc'). */
const EXT = Object.fromEntries(Object.entries(APPS).map(([e, a]) => [a, e]));
const appUrl = (app, open = '') => `../${app}/${open || ''}`;
// they look like the items of the drive (cards, rows), with the role "office": nothing can be done to them here but opening
const officeFile = (app, d) => ({ id: `o:${app}:${d[0]}`, kind: 'file', name: `${d[1] || '—'}.${EXT[app] || app}`, size: d[3] || 0, updated: d[4], app, role: 'office', office: { app, open: d[5] } });
const appFolder = (o) => ({ id: 'o:' + o.app, kind: 'folder', name: NAMES[o.app] || o.app, color: '#0a6fb0', count: o.count, size: o.size, updated: o.updated, role: 'office', office: { app: o.app, root: true },
  peek: (o.peek || []).map((p) => ({ name: `${p.name}.${EXT[o.app] || ''}`, app: o.app })) });
/** One place inside the folder of an app: its folders (with what they hold, at any depth) and its items, and the path. */
function officePlace(c, folder) {
  const ids = new Set(c.folders.map((f) => f[0])), parentOf = (f) => (f[2] && ids.has(f[2]) ? f[2] : null);
  const where = (d) => (d[2] && ids.has(d[2]) ? d[2] : null); // an item of a folder that is gone is at the top
  const kids = new Map();
  for (const f of c.folders) { const p = parentOf(f); if (!kids.has(p)) kids.set(p, []); kids.get(p).push(f); }
  const inside = (id, depth = 0) => { const list = c.items.filter((d) => where(d) === id); for (const f of depth < 30 ? kids.get(id) || [] : []) list.push(...inside(f[0], depth + 1)); return list; };
  const here = folder && ids.has(folder) ? folder : null;
  const folders = (kids.get(here) || []).map((f) => {
    const all = inside(f[0]).sort((x, y) => String(y[4] || '').localeCompare(String(x[4] || '')));
    return { id: `o:${c.app}:f:${f[0]}`, kind: 'folder', name: f[1] || '—', color: '#0a6fb0', count: all.length, size: all.reduce((n, d) => n + (d[3] || 0), 0), updated: all[0]?.[4], role: 'office',
      office: { app: c.app, folder: f[0] }, peek: all.slice(0, 2).map((d) => ({ name: `${d[1]}.${EXT[c.app] || ''}`, app: c.app })) };
  });
  const path = [];
  for (let f = here, i = 0; f && i < 30; i++) { const x = c.folders.find((y) => y[0] === f); if (!x) break; path.unshift({ id: x[0], name: x[1] }); f = parentOf(x); }
  return { items: [...folders, ...c.items.filter((d) => where(d) === here).map((d) => officeFile(c.app, d))], path, role: 'office', office: c.app };
}

/** A QR code as SVG (dark on white, with its quiet zone). */
function qrSvg(text, px = 6) {
  const m = qr(text), n = m.length, q = 4, size = (n + q * 2) * px;
  let d = '';
  m.forEach((row, y) => row.forEach((on, x) => { if (on) d += `M${(x + q) * px} ${(y + q) * px}h${px}v${px}h-${px}z`; }));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#141b2b"/></svg>`;
}

export async function home(root, a, b, c) {
  // #/o/<app>[/<folder>]: the folder of an app of SavOffice
  const office = a === 'o' && /^sav[a-z]+$/.test(b || '') ? { app: b, folder: c ? decodeURIComponent(c) : null } : null;
  const where = office ? 'office' : a === 'f' && b ? b : VIEWS[a] ? a : a === 'search' ? 'search' : a === 'vault' ? 'vault' : 'root';
  const q = a === 'search' ? decodeURIComponent(b || '') : '';
  const sel = new Set(), choose = chooser(sel, () => draw());
  let data = { items: [], path: [] }, alive = true, dragging = null, viewer = null; // viewer: the preview open now

  // --- header
  const search = h('sav-input.hsearch', { type: 'search', placeholder: t('search_drive'), value: q, clearable: true, pill: true, 'aria-label': t('search_drive') }, icon('search', { slot: 'prefix' }));
  let to;
  // #/recent/<id>, #/starred/<id>: one of the files there, open (the widget of SavDrive for iPhone)
  const first = (a === 'recent' || a === 'starred') && b ? b : '';
  if (first) history.replaceState(null, '', '#/' + a);
  const pageHash = where === 'search' ? '#/' : location.hash || '#/'; // the address of the place, back once the search is emptied
  search.addEventListener('input', () => { clearTimeout(to); to = setTimeout(() => { const v = search.value.trim(); if (where === 'vault') { if (v) go('#/search/' + encodeURIComponent(v)); return; } if (v) history.replaceState(null, '', '#/search/' + encodeURIComponent(v)); else if (location.hash.startsWith('#/search/')) history.replaceState(null, '', pageHash); load(v); }, 300); });
  search.addEventListener('keydown', (e) => { if (e.key === 'Escape') { search.value = ''; go('#/'); } });

  // --- side menu
  // the folder new things go into: the open one when this person can write there, otherwise their own My drive
  // where uploads and new folders go: also a folder shared with "Add only" (the server gives a name already there "(2)")
  const here = () => (where === 'root' || where === 'search' || VIEWS[where] ? null : can(data, 'add') ? where : null);
  const writable = () => where === 'root' || (!VIEWS[where] && where !== 'search' && can(data, 'add'));
  const newMenu = () => {
    const trig = primary(t('new'), { icon: 'plus', size: 'lg', block: true, slot: 'trigger', class: 'newb' });
    const d = h('sav-dropdown.newd', { placement: 'bottom-start', 'sheet-on-mobile': true, label: t('new') }, trig,
      item('folder', 'folder-plus', t('new_folder')), item('files', 'upload', t('upload_files')), item('dir', 'folder-up', t('upload_folder')), item('temp', 'send', t('temp_new_item')), h('sav-divider'), h('sav-menu-label', 'SavOffice'),
      Object.entries(KINDS).map(([k, x]) => h('sav-menu-item', { value: 'k:' + k }, h('img', { slot: 'prefix', src: `../${x.app}/icons/favicon.svg`, alt: '', width: 20, height: 20, class: 'mimg' }), t(x.k), h('small', { slot: 'suffix', class: 'muted' }, '.' + k))));
    d.addEventListener('sav-select', (e) => {
      const v = String(e.detail.value);
      setTimeout(() => {
        if (v === 'folder') newFolder();
        else if (v === 'files') pick().then((fs) => uploadAll(fs.map((file) => ({ file, path: '' })), here()));
        else if (v === 'dir') pick({ dir: true }).then((fs) => uploadAll(fs.map((file) => ({ file, path: (file.webkitRelativePath || '').split('/').slice(0, -1).join('/') })), here()));
        else if (v === 'temp') newTemp();
        else if (v.startsWith('k:')) newOffice(v.slice(2));
      }, 20);
    });
    return d;
  };
  const placeOf = () => (VIEWS[where] || where === 'vault' ? where : where === 'search' ? null : 'root');
  const HOME = window.SavOffice?.home;
  const navItems = () => {
    const make = (d) => { const x = item(d.id, d.icon, d.label); x.toggleAttribute('current', d.id === placeOf()); return x; };
    return HOME ? HOME.menu('savdrive', PLACES(), make, placeOf()) : PLACES().map(make);
  };
  const nav = h('sav-menu.dnav', { label: t('my_drive'), selectable: true }, navItems());
  nav.addEventListener('sav-select', (e) => { if (e.detail.value) go(placeHref(e.detail.value)); });
  // phones and tablets: the pinned places in the bar at the bottom of SavOffice; the others under "More" (an action sheet)
  const bottom = () => {
    if (!window.SavOffice?.bottomNav) return null;
    const b = HOME ? HOME.bar('savdrive', PLACES()) : { defs: PLACES(), max: 5 };
    return window.SavOffice.bottomNav({ label: t('places'), current: placeOf(), max: b.max,
      items: b.defs.map((d) => ({ value: d.id, icon: d.icon, label: d.label, short: d.short, href: placeHref(d.id) })),
      more: HOME ? [] : [['settings', t('settings'), () => go('#/settings')]] });
  };
  let bnav = bottom();
  const bcurrent = (v) => bnav?.setCurrent(v);
  spaceBox = h('div.quota');
  setSpace(S.user.used || 0, S.user.quota || 0, S.user.parts, S.user.sub);
  // things dragged onto "My drive" move there
  const dropRoot = () => { const r = nav.querySelector('sav-menu-item[value="root"]'); if (r) dropTarget(r, () => null); };
  dropRoot();
  // the places pinned, or their order, chosen again (here, in another tab, from the account): the menus drawn again
  const onHome = (e) => {
    if (e.detail?.app !== 'savdrive' || !nav.isConnected) return;
    nav.replaceChildren(...navItems()); dropRoot();
    const nb = bottom(); if (bnav && nb) { bnav.replaceWith(nb); bnav = nb; }
  };
  addEventListener('savoffice-home', onHome);

  // --- main
  const head = h('div.dhead'), body = h('div.dbody'), main = h('main.hmain.dmain', head, body);
  const view = () => prefs().view || (mobile() ? 'list' : 'grid');
  const sortBy = () => prefs().sort || 'name';

  const ipanel = h('aside.ipanel', { 'aria-label': t('details') });
  const newSlot = where === 'vault' || (where === 'trash' && inApp()) ? h('div.newd') : where === 'temp' && inApp() ? h('div.newd', primary(t('temp_new'), { icon: 'plus', size: 'lg', class: 'newb', onclick: () => newTemp() })) : newMenu(); // the Vault puts its own New there; nothing new is made in the trash
  const hbody = h('div.hbody' + (prefs().info && !mobile() && where !== 'vault' ? '.withinfo' : ''), h('nav.hside', newSlot, nav, spaceBox), main, ipanel);
  put(root, h('div.home.drive', h('header.htop', brand(), search, h('div.spacer'), userMenu()), hbody, credit(), bnav));
  document.title = 'SavDrive';
  // the Vault: the same side menu, everything else of its own (encrypted in the browser, vault.js)
  if (where === 'vault') {
    // the right button on the places of the side menu, as in the rest of the drive: open it, and pin it or move it (SavOffice.home)
    nav.addEventListener('contextmenu', (e) => {
      const place = e.target.closest('sav-menu-item[value]');
      if (!place || !nav.contains(place)) return;
      e.preventDefault();
      const v = place.getAttribute('value'), homeItems = HOME?.context?.(e.target, { open: false }) || [];
      const label = [...place.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim() || place.textContent.trim();
      ctxAt(e.clientX, e.clientY, v === 'so-hm-more' ? homeItems : [['folder-open', t('open'), () => go(placeHref(v))], ...(homeItems.length ? ['-', ...homeItems] : [])], { label });
    });
    const { vaultHome } = await import('./vault.js');
    const stop = await vaultHome({ page: root.firstElementChild, hbody, head, body, main, newSlot, folder: b ? decodeURIComponent(b) : null });
    return () => { stop?.(); spaceBox = null; removeEventListener('savoffice-home', onHome); };
  }

  // files and folders dropped from the device anywhere on the page: into the folder that is open, or the folder card under
  // them (the veil of every app says which one: SavOffice.dropOpen)
  // (the cards of the apps of SavOffice are not folders to upload into)
  const folderAt = (e) => { const n = e.target.closest?.('[data-folder]'), x = n && data.items.find((y) => y.kind === 'folder' && y.id === n.dataset.folder); return x ? { node: n, name: x.name, id: x.id } : null; };
  const stopDrop = window.SavOffice?.dropOpen?.({ icon: 'upload',
    when: () => hbody.isConnected && !dragging && where !== 'trash' && (writable() || !!VIEWS[where]),
    title: () => (where === 'temp' ? t('temp_drop_page') : ''), note: () => t(where === 'temp' ? 'temp_drop_help' : 'up_drop_note'), fail,
    into: (e) => {
      if (where === 'temp') return null;
      return folderAt(e) || { name: here() ? data.path?.at(-1)?.name : t('my_drive') };
    },
    drop: async (e) => {
      if (where === 'temp') return newTemp(await onlyFiles([...(e.dataTransfer.files || [])])); // dropped on "Temporary": files of a new temporary link
      const to = folderAt(e)?.id ?? here();
      uploadAll(await walkDrop(e.dataTransfer), to);
    },
  });
  // Ctrl/⌘+V on the folder: a copied file (or a screenshot) is uploaded; copied text becomes a .txt. Into the open folder,
  // or a new temporary link when on "Temporary". A paste into a field, a dialog or an editable area is left alone.
  const onPaste = async (e) => { // nothing is awaited before preventDefault: the paste stays ours
    if (e.target.closest?.('sav-input, input, textarea, sav-dialog, [contenteditable]')) return;
    if (document.querySelector('sav-dialog')) return;
    if (where === 'trash' || (!writable() && !VIEWS[where])) return;
    const dt = e.clipboardData;
    if (!dt) return;
    // things of the drive put aside: pasted here when the system clipboard holds nothing else, or the mark written into it
    // when they were put aside (copied or cut); something copied afterwards (a text, a picture) is pasted instead
    const txt = dt.getData('text/plain'), c = clipGet();
    if (txt.startsWith(CLIP_MARK)) { e.preventDefault(); if (c && writable()) clipPaste(here()); return; }
    if (c && writable() && !dt.files.length && !txt) { e.preventDefault(); clipPaste(here()); return; }
    const stamp = () => new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    // folders copied in the Finder (or in Explorer) come as files that cannot be read: walked here as when dropped
    const entries = [...(dt.items || [])].filter((it) => it.kind === 'file').map((it) => it.webkitGetAsEntry?.()).filter(Boolean);
    if (entries.some((en) => en.isDirectory)) {
      e.preventDefault();
      if (where === 'temp') return newTemp(await onlyFiles([...(dt.items || [])].filter((it) => it.kind === 'file').map((it) => it.getAsFile()).filter(Boolean)));
      return walkDrop(dt, entries).then((list) => uploadAll(list, here()), fail);
    }
    const files = [...(dt.items || [])].filter((it) => it.kind === 'file').map((it) => it.getAsFile()).filter(Boolean);
    if (files.length) {
      e.preventDefault();
      if (where === 'temp') files.splice(0, files.length, ...(await onlyFiles(files)));
      if (!files.length) return;
      const ext = (m) => ({ 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'image/avif': 'avif', 'image/svg+xml': 'svg' }[m] || (String(m).split('/')[1] || 'bin'));
      const list = files.map((f, i) => (f.name && f.name.toLowerCase() !== 'image.png' ? f : new File([f], `${t('paste_image')} ${stamp()}${i ? '-' + (i + 1) : ''}.${ext(f.type || '')}`, { type: f.type })));
      return where === 'temp' ? newTemp(list) : uploadAll(list.map((f) => ({ file: f })), here());
    }
    const text = dt.getData('text/plain');
    if (text && text.trim()) {
      e.preventDefault();
      const first = text.trim().split('\n')[0].replace(/[\\/:*?"<>|\x00-\x1F]+/g, ' ').trim().slice(0, 40);
      const f = new File([text], `${first || t('paste_text')}.txt`, { type: 'text/plain' });
      return where === 'temp' ? newTemp([f]) : uploadAll([{ file: f }], here());
    }
  };
  addEventListener('paste', onPaste);
  const onKey = (e) => {
    if (e.target.closest?.('sav-input, input, textarea, sav-dialog')) return;
    if ((e.key === 'Delete' || e.key === 'Backspace') && sel.size && where !== 'trash') { e.preventDefault(); trash([...sel]); }
    else if (e.key === 'Escape' && sel.size) { sel.clear(); draw(); }
    else if ((e.ctrlKey || e.metaKey) && e.key === 'a') { e.preventDefault(); data.items.forEach((x) => sel.add(x.id)); draw(); }
    else if ((e.ctrlKey || e.metaKey) && (e.key === 'c' || e.key === 'x') && sel.size && where !== 'trash' && !String(getSelection())) { // the selected things are put aside, as the menu does
      const chosen = data.items.filter((x) => sel.has(x.id)), cut = e.key === 'x';
      if (chosen.length && (cut ? chosen.every((x) => can(x, 'move') && !x.special) : chosen.every((x) => x.kind === 'file' && can(x, 'read') && !x.special))) { clipTake(chosen, cut); keyTook = true; }
    }
  };
  // the copy / cut of the keys: the mark of what was put aside goes into the system clipboard, in place of what it held
  let keyTook = false;
  const onCopy = (e) => { if (!keyTook) return; keyTook = false; const c = clipGet(); if (c?.tok && e.clipboardData) { e.preventDefault(); e.clipboardData.setData('text/plain', c.tok); } };
  addEventListener('copy', onCopy);
  addEventListener('cut', onCopy);
  addEventListener('keydown', onKey);
  // undo (../../assets/savoffice/undo.js): the messages of this app, and ⌘/Ctrl+Z while the drive is on screen
  undoSetup({ toast, fail });
  if (!window.__soUndoKeys) { window.__soUndoKeys = true; undoKeys(() => !!document.querySelector('.drive .dhead')); }

  // a drag on the empty space of the folder draws a rectangle that chooses what it touches (with Ctrl/⌘ or Shift it
  // adds to what is already chosen); a press there without moving lets the choice go. Nothing of the page is selected as text.
  main.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.pointerType !== 'mouse' || e.target.closest('[data-id], sav-button, sav-checkbox, sav-dropdown, sav-breadcrumb, button, a, sav-input, sav-radio-group, .offrow, sav-alert')
      || e.composedPath().some((n) => n.getAttribute?.('part') === 'header')) return; // the head of a section that folds (appsFold)
    e.preventDefault();
    getSelection()?.removeAllRanges();
    const x0 = e.clientX, y0 = e.clientY, keep = e.ctrlKey || e.metaKey || e.shiftKey, base = new Set(keep ? sel : []);
    const box = h('div.band'), nodes = [...body.querySelectorAll('[data-id]')].filter((n) => !n.dataset.id.startsWith('o:')).map((n) => [n, n.getBoundingClientRect()]); // what the apps keep is not chosen
    let moved = false;
    const pick = (ev) => {
      const l = Math.min(x0, ev.clientX), r = Math.max(x0, ev.clientX), t0 = Math.min(y0, ev.clientY), b = Math.max(y0, ev.clientY);
      if (!moved && r - l < 5 && b - t0 < 5) return;
      if (!moved) { moved = true; document.body.append(box); }
      Object.assign(box.style, { left: l + 'px', top: t0 + 'px', width: r - l + 'px', height: b - t0 + 'px' });
      sel.clear();
      base.forEach((id) => sel.add(id));
      for (const [n, rc] of nodes) {
        const hit = rc.left < r && rc.right > l && rc.top < b && rc.bottom > t0;
        if (hit) sel.add(n.dataset.id);
        const on = sel.has(n.dataset.id);
        n.classList.toggle('on', on);
        const c = n.querySelector('sav-checkbox.pick');
        if (c) c.checked = on;
      }
    };
    const up = () => {
      removeEventListener('pointermove', pick);
      removeEventListener('pointerup', up);
      box.remove();
      if (!moved && !keep && sel.size) sel.clear();
      draw();
    };
    addEventListener('pointermove', pick);
    addEventListener('pointerup', up);
  });

  // the right button: a menu of SavDrive that depends on where it is pressed (text fields keep the menu of the browser)
  const editable = (e) => e.composedPath().some((n) => n.localName && (/^(input|textarea|sav-input|sav-textarea|sav-search)$/.test(n.localName) || n.isContentEditable));
  // bar: the ⋮ of the selection bar, without what the bar already shows (download, move, star, trash) and without its head
  const selMenu = (bar = false) => {
    const chosen = data.items.filter((x) => sel.has(x.id)), ids = [...sel], allStar = chosen.every((x) => x.starred), all = (need) => chosen.every((x) => can(x, need));
    if (!chosen.length) return []; // the bar of a selection just undone, asked by the search of actions
    return tidy([bar ? null : { head: t(ids.length === 1 ? 'n_selected_1' : 'n_selected', { n: ids.length }) }, ...(where === 'trash'
      ? [['rotate-ccw', t('restore'), () => restore(ids)], '-', ['trash-2', t('delete_forever'), () => destroy(ids), { danger: true }]]
      : [all('owner') && !chosen.some((x) => x.special) ? ['send', t('temp_link'), () => tempLinkOf(chosen)] : null,
        '-',
        chosen.every((x) => x.kind === 'file' && can(x, 'write')) ? ['copy-plus', t('duplicate'), () => chosen.reduce((p, x) => p.then(() => copy(x)), Promise.resolve())] : null,
        all('move') && !bar ? ['folder-input', t('move'), () => moveDialog(ids)] : null,
        chosen.every((x) => x.kind === 'file' && can(x, 'read') && !x.special) ? ['copy', t('copy'), () => clipTake(chosen, false), { kbd: 'Mod+C' }] : null,
        chosen.every((x) => can(x, 'move') && !x.special) ? ['scissors', t('cut'), () => clipTake(chosen, true), { kbd: 'Mod+X' }] : null,
        all('owner') && !bar ? [allStar ? 'star-off' : 'star', t(allStar ? 'unstar' : 'star'), () => star(ids, !allStar)] : null,
        '-',
        ...(where !== 'trash' && chosen.every((x) => isZip(x) && can(x, 'read')) ? [['file-archive', t(chosen.length > 1 ? 'unzip_each' : 'unzip', { n: chosen.length, name: zipBase(chosen[0]) }), () => unzipFiles(chosen)], ['folder-output', t('unzip_to'), () => unzipDialog(chosen)]] : []),
        chosen.every((x) => x.kind === 'file' && can(x, 'read') && !x.special && convertible(x)) ? ['arrow-right-left', t('cv_with'), () => convertWith(chosen)] : null,
        chosen.every((x) => x.kind === 'file' && can(x, 'read') && !x.special && compressible(x)) ? ['shrink', t('cp_with'), () => compressWith(chosen)] : null,
        chatsItem(chosen),
        '-',
        all('read') && !bar ? ['download', t('download'), () => downloadAll(chosen)] : null,
        all('delete') && !bar ? '-' : null, all('delete') && !bar ? ['trash', t('to_trash'), () => trash(ids), { danger: true }] : null]),
    bar ? null : '-', bar ? null : ['x', t('clear_sel'), () => { sel.clear(); draw(); }]]);
  };
  const upHere = (folder) => [['folder-plus', t('new_folder'), () => newFolder(folder)], ['upload', t('upload_files'), () => pick().then((fs) => uploadAll(fs.map((file) => ({ file, path: '' })), folder))],
    ['folder-up', t('upload_folder'), () => pick({ dir: true }).then((fs) => uploadAll(fs.map((file) => ({ file, path: (file.webkitRelativePath || '').split('/').slice(0, -1).join('/') })), folder))]];
  const areaMenu = () => {
    const viewSort = [{ head: t('view') }, ['grid', t('v_grid'), () => { setPrefs({ view: 'grid' }).catch(() => {}); draw(); }, { check: view() === 'grid' }], ['list', t('v_list'), () => { setPrefs({ view: 'list' }).catch(() => {}); draw(); }, { check: view() === 'list' }],
      { head: t('sort') }, ...['name', 'updated', 'size'].map((k) => ['', t('sort_' + k), () => { setPrefs({ sort: k }).catch(() => {}); draw(); }, { check: sortBy() === k }])];
    const all = data.items.length ? ['square-check', t('select_all'), () => { data.items.forEach((x) => sel.add(x.id)); draw(); }, { kbd: 'Mod+A' }] : null;
    const refresh = ['refresh-cw', t('refresh'), () => load(search.value.trim(), true)];
    if (where === 'trash') return [all, '-', ...viewSort, '-', refresh, ...(data.items.length ? ['-', ['trash-2', t('empty_trash'), emptyTrash, { danger: true }]] : [])];
    if (where === 'temp' && !data.q) return [['send', t('temp_new'), () => newTemp()], '-', refresh];
    if (VIEWS[where] || data.q) return [all, '-', ...viewSort, '-', refresh];
    if (!writable()) return [all, '-', ...viewSort, '-', refresh];
    return [...(clipGet() ? [['clipboard-paste', t('paste_n', { n: clipGet().ids.length }), () => clipPaste(here()), { kbd: 'Mod+V' }], '-'] : []), ...upHere(here()), '-', { head: 'SavOffice' }, ...Object.entries(KINDS).map(([k, x]) => ['file-plus', t(x.k), () => newOffice(k)]), '-', all, '-', ...viewSort, '-', refresh];
  };
  const placesMenu = () => [...PLACES().map((d) => [d.icon, d.label, () => go(placeHref(d.id))]),
    '-', ['settings', t('settings'), () => go('#/settings')], S.user.master ? ['shield', t('admin'), () => go('#/admin')] : null, ['refresh-cw', t('refresh'), () => load(search.value.trim(), true)]];
  const onMenu = (e) => {
    if (editable(e) || e.target.closest('sav-dialog, sav-popover, sav-dropdown, .ctxm')) return;
    e.preventDefault();
    const at = (items, label) => ctxAt(e.clientX, e.clientY, items, { label });
    const it = e.target.closest('[data-id]');
    if (it) {
      const x = data.items.find((y) => y.id === it.dataset.id) || data.extra?.find((y) => y.id === it.dataset.id);
      if (!x || (!x.office && choose.hold(x.id))) return;
      if (sel.has(x.id) && sel.size > 1) return at(selMenu(), t(sel.size === 1 ? 'n_selected_1' : 'n_selected', { n: sel.size }));
      return at(menuOf(x), x.name);
    }
    const crumb = e.target.closest('[data-crumb]');
    if (crumb) {
      if (crumb.dataset.crumb === 'withme') return at([['folder-open', t('open'), () => go('#/withme')]], crumb.textContent);
      const id = crumb.dataset.crumb === 'root' ? null : crumb.dataset.crumb, mine = !data.sharedRoot;
      return at([['folder-open', t('open'), () => go(id ? '#/f/' + id : '#/')], ...(mine || (id === where && writable()) ? ['-', ...upHere(id)] : [])], crumb.textContent);
    }
    const place = e.target.closest('sav-menu-item[value]');
    // pin, move, customise the sections of the side menu (SavOffice.home)
    const homeItems = HOME?.context?.(e.target, { open: false }) || [];
    if (place && nav.contains(place) && place.getAttribute('value') === 'so-hm-more') return at(homeItems, place.firstChild?.textContent?.trim() || t('places'));
    if (place && nav.contains(place)) {
      const v = place.getAttribute('value'), to = v === 'root' ? '#/' : '#/' + v;
      const emptyIt = async () => { if (!(await confirm(t('empty_trash'), t('empty_trash_t'), t('empty_trash')))) return; const r = await api('trash.empty', {}); setSpace(r.used, r.quota, r.parts, r.sub); if (where === 'trash') load('', true); };
      const items = [['folder-open', t('open'), () => go(to)]];
      if (v === 'root') items.push('-', ...upHere(null));
      if (v === 'trash') items.push('-', ['trash-2', t('empty_trash'), emptyIt, { danger: true }]);
      if (v === 'temp') items.push('-', ['send', t('temp_new'), () => newTemp()]);
      if (homeItems.length) items.push('-', ...homeItems);
      return at(items, [...place.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim() || place.textContent.trim());
    }
    if (e.target.closest('.newd')) return at(upHere(here()).concat([['send', t('temp_new_item'), () => newTemp()], '-', { head: 'SavOffice' }], Object.entries(KINDS).map(([k, x]) => ['file-plus', t(x.k), () => newOffice(k)])), t('new'));
    // a thing drawn by another module that says what can be done with it (a temporary link: assets/temp.js)
    for (let n = e.target; n && n !== main && main.contains(n); n = n.parentElement) if (typeof n.soMenu === 'function') return at(n.soMenu(), n.getAttribute('aria-label') || '');
    if (spaceBox && spaceBox.contains(e.target)) return at([['trash', t('trash'), () => go('#/trash')], ['settings', t('space'), () => go('#/settings/space')]], t('space'));
    if (main.contains(e.target)) { if (sel.size > 1) return at(selMenu(), t(sel.size === 1 ? 'n_selected_1' : 'n_selected', { n: sel.size })); return at(areaMenu(), t('my_drive')); }
    return at(placesMenu(), 'SavDrive');
  };
  const page = root.firstElementChild; // before the menu of the app (app.js, on root), which then sees it handled
  page.addEventListener('contextmenu', onMenu);
  page.addEventListener('pointerdown', (e) => choose.down(e), true);
  // q: a file just uploaded (it appears here if it went into this folder); null: the list again, from the server.
  // Shown one by one for a few files, in groups for many (liveBatch: 5, 10 or 25), never waiting more than LIVE_WAIT
  let fresh = [], freshTimer = 0;
  const showFresh = () => {
    clearTimeout(freshTimer);
    freshTimer = 0;
    if (!alive || !fresh.length) { fresh = []; return; }
    const here = where === 'root' ? null : where;
    for (const q of fresh) {
      // a file that went inside a folder shown here (an uploaded folder): its card counts it
      const card = q.top && q.top !== here ? data.items.find((x) => x.id === q.top && x.kind === 'folder') : null;
      if (card) { card.count = (card.count || 0) + 1; card.size = (card.size || 0) + (q.size || 0); continue; }
      if ((q.folder || null) !== here) continue;
      const i = data.items.findIndex((x) => x.id === q.item.id);
      if (i >= 0) data.items[i] = { ...data.items[i], ...q.item }; else data.items.push({ ...q.item, role: data.sharedRoot ? data.role || 'write' : 'owner' });
    }
    fresh = [];
    draw();
  };
  afterUnzip = () => { if (alive) load(search.value.trim(), true); };
  afterUpload = (q) => {
    if (!alive) return;
    if (!q) { fresh = []; clearTimeout(freshTimer); freshTimer = 0; load(search.value.trim(), true); return; }
    if (!q.item || data.q || VIEWS[where]) return;
    fresh.push(q);
    if (fresh.length >= liveBatch(queue.length)) showFresh(); else if (!freshTimer) freshTimer = setTimeout(showFresh, LIVE_WAIT);
  };

  // ---------------------------------------------------------------- loading and drawing

  let opening = true;
  async function load(qq = q, quiet = false) {
    // "Temporary": the temporary links, drawn by assets/temp.js
    if (where === 'temp' && !qq) { data = { items: [], path: [] }; sel.clear(); setCommands([]); return tempView({ head, body, reload: () => load('', true), space: spaceOf }); }
    if (!quiet) put(body, skeleton(view() === 'list' ? 'rows' : 'cards', { head: false }));
    try {
      if (office && !qq) data = officePlace(await api('office.get', undefined, { app: office.app }), office.folder);
      else data = await api('drive.list', undefined, qq ? { q: qq } : { in: where === 'search' || office ? 'root' : where });
      data.q = qq;
      if (!alive) return;
      viewer?.fresh(data.items); // renamed, starred, shared… from the preview: it shows the same things as the page
      if (typeof data.office !== 'string') setSpace(data.used, data.quota, data.parts, data.sub);
      // the place marked in the side menu and the bar: none for the results of a search (typed here too: the page stays, the
      // address changes), which are of the whole drive; inside somebody else's folder the place is "Shared with me"
      const mark = qq || where === 'search' ? null : VIEWS[where] || where === 'vault' ? where : data.sharedRoot ? 'withme' : 'root';
      nav.querySelectorAll('sav-menu-item').forEach((m) => m.toggleAttribute('current', !!mark && m.getAttribute('value') === mark)); bcurrent(mark);
      for (const id of [...sel]) if (!data.items.some((x) => x.id === id)) sel.delete(id);
      draw();
      if (!quiet) { if (opening) scrolls.enter(pageHash); else scrollTo(0, 0); opening = false; } // the results of a search start at the top
    } catch (e) {
      if (!alive) return;
      if (e.code === 'not_found' || e.code === 'in_trash') { toast(t(office ? 'office_gone' : 'err_folder_gone', { app: NAMES[office?.app] || '' }), 'neutral'); go('#/'); return; }
      put(body, empty('cloud-off', errText(e), '', btn(t('retry'), { onclick: () => load(qq) })));
    }
  }

  function title() {
    if (data.q) return h('h1', t('results_for', { q: data.q }));
    if (typeof data.office === 'string') {
      // My drive › the app › its folders; and a way to the app itself
      const app = data.office, crumbs = [{ href: '#/', name: t('my_drive') }, { href: '#/o/' + app, name: NAMES[app] || app }, ...data.path.map((f) => ({ href: `#/o/${app}/${encodeURIComponent(f.id)}`, name: f.name }))];
      if (inApp()) return inner(crumbs.at(-2).href, crumbs.at(-1).name);
      return h('div.crumbwrap', h('sav-breadcrumb.crumbs', { label: t('path') }, crumbs.map((x, i) => h('sav-breadcrumb-item', { href: i === crumbs.length - 1 ? null : x.href }, x.name))),
        h('sav-badge.lvl', { variant: 'neutral', appearance: 'soft', pill: true, title: t('office_note', { app: NAMES[app] || app }) }, appIcon(app, 14), t('office_badge')));
    }
    if (VIEWS[where]) return h('h1', t(VIEWS[where][1]));
    // My drive itself: its name as the title of the page, as the first page of every app (a path starts in a folder)
    if (where === 'root' && !data.sharedRoot && !data.path?.length) return h('h1', t('my_drive'));
    // somebody else's folder starts from "Shared with me"
    const crumbs = [data.sharedRoot ? { id: 'withme', name: t('withme') } : { id: null, name: t('my_drive') }, ...(data.path || [])];
    // your folder, shared here or from a folder above: said once, inside the name of the folder (the last step of the
    // path), a button to «Manage people and levels» of this folder
    const hs = data.here, n = hs ? (hs.people || 0) + (hs.peopleUp || 0) : 0;
    const shTitle = n ? (hs.people ? t('chip_shared') : t('chip_shared_from', { name: hs.upFrom?.name || '' })) + ' · ' + (n === 1 ? t('chip_1') : t('chip_n', { n })) + ' — ' + t('people_manage') : '';
    const chip = n && where !== 'root' ? h('button.shchip' + (hs.people ? '' : '.up'), { type: 'button', title: shTitle, 'aria-label': shTitle, onclick: (e) => { e.stopPropagation(); peopleDialog({ id: where, kind: 'folder', name: data.path?.at(-1)?.name || '', people: hs.people, peopleUp: hs.peopleUp }); } },
      icon('users'), h('span', String(n))) : null;
    const lvl = data.sharedRoot && data.role && data.role !== 'owner' ? h('sav-badge.lvl', { variant: 'neutral', appearance: 'soft', pill: true, title: t('lv_' + data.role + '_t') }, icon('users'), t('lv_' + data.role)) : null;
    if (inApp() && crumbs.length > 1) { const up = crumbs.at(-2).id; return inner(up === 'withme' ? '#/withme' : up ? '#/f/' + up : '#/', crumbs.at(-1).name, chip, lvl); }
    const bc = h('sav-breadcrumb.crumbs', { label: t('path') }, crumbs.map((c, i) => { const x = h('sav-breadcrumb-item', { href: i === crumbs.length - 1 ? null : c.id === 'withme' ? '#/withme' : c.id ? '#/f/' + c.id : '#/', 'data-crumb': c.id || 'root' }, c.name, i === crumbs.length - 1 ? chip : null); if (i < crumbs.length - 1 && c.id !== 'withme' && (!data.sharedRoot || can(data, 'move'))) dropTarget(x, () => c.id); return x; }));
    return h('div.crumbwrap', bc, lvl);
  }
  /** Installed on a phone: the name of the folder with the way back, not the path of a page. */
  const inner = (href, name, ...more) => h('div.crumbwrap.inner', backBtn(href), h('h1', { title: name }, name), more);

  function draw() {
    if (where === 'temp' && !data.q) return; // assets/temp.js draws it
    const items = sorted(data.items);
    setCommands(items);
    drawInfo();
    // My drive: a folder for each app of SavOffice that keeps something; a search: what the apps keep, too
    const apps = [...items.filter((x) => x.special), ...(data.office && typeof data.office !== 'string' ? data.office : []).map(appFolder)];
    const hits = (data.officeHits || []).map((d) => officeFile(d.app, [d.id, d.title, d.folder, d.size, d.updated, d.open]));
    data.extra = [...apps, ...hits];
    const folders = items.filter((x) => x.kind === 'folder' && !x.special), files = [...items.filter((x) => x.kind === 'file'), ...hits];
    // header: the path or the name of the view, or what can be done with the chosen items
    choose.mark(page);
    if (choose.on) {
      const chosen = data.items.filter((x) => sel.has(x.id)), allStar = chosen.every((x) => x.starred), none = !chosen.length, one = chosen.length === 1 ? chosen[0] : null;
      put(head, selBar(() => choose.clear(), t(sel.size === 1 ? 'n_selected_1' : 'n_selected', { n: sel.size }),
        [inApp() && sel.size < data.items.length ? iconBtn('square-check', t('select_all'), () => { data.items.forEach((x) => sel.add(x.id)); draw(); }) : null, none ? null : infoBtn()],
        none ? null : where === 'trash' ? [btn(t('restore'), { icon: 'rotate-ccw', size: 'sm', onclick: () => restore([...sel]) }), btn(t('delete_forever'), { icon: 'trash-2', size: 'sm', variant: 'danger', onclick: () => destroy([...sel]) })]
          : [chosen.every((x) => can(x, 'read')) ? iconBtn('download', chosen.length > 1 ? t('download_n', { n: chosen.length }) : t('download'), () => downloadAll(chosen)) : null,
            one && can(one, 'owner') ? iconBtn('user-plus', t(one.people || one.peopleUp ? 'people_manage' : 'people'), () => peopleDialog(one)) : null,
            one && can(one, 'owner') && !one.special ? iconBtn('link', t(one.shared ? 'link_manage' : 'share_link'), () => shareDialog(one)) : null,
            chosen.every((x) => can(x, 'move')) ? iconBtn('folder-input', t('move'), () => moveDialog([...sel])) : null,
            chosen.every((x) => can(x, 'owner')) ? iconBtn(allStar ? 'star-off' : 'star', t(allStar ? 'unstar' : 'star'), () => star([...sel], !allStar)) : null,
            chosen.every((x) => can(x, 'delete')) ? iconBtn('trash', t('to_trash'), () => trash([...sel])) : null,
            // the rest (temporary link, copy and cut, the other apps…) in its ⋮, as in the menu of the chosen items
            selMenu(true).length ? drop(h('sav-button', { icon: 'ellipsis-vertical', label: t('more'), title: t('more'), appearance: 'ghost', variant: 'neutral', square: true, size: 'sm' }), () => selMenu(true), { placement: 'bottom-end', label: t(sel.size === 1 ? 'n_selected_1' : 'n_selected', { n: sel.size }) }) : null]));
    } else if (inApp()) {
      // a phone: the title and three or four buttons, the rest in ⋮
      const app = typeof data.office === 'string' ? data.office : '';
      put(head, title(), h('span.grow'),
        data.items.some((x) => !x.office) ? iconBtn('square-check', t('choose'), () => choose.start()) : null, where === 'recent' || !data.items.length ? null : dropSort(),
        !data.items.length ? null : iconBtn(view() === 'list' ? 'grid' : 'list', t(view() === 'list' ? 'v_grid' : 'v_list'), () => { setPrefs({ view: view() === 'list' ? 'grid' : 'list' }).catch(() => {}); draw(); }),
        dropBtn('ellipsis-vertical', t('more'), () => [app ? ['external-link', t('open_app', { app: NAMES[app] || app }), () => window.open(appUrl(app), '_blank', 'noopener')] : ['info', t('details'), () => toggleInfo()],
          [HISTORY_ICON, undoText('history'), () => historyDialog()], ...(where === 'trash' && items.length ? ['-', ['trash-2', t('empty_trash'), emptyTrash, { danger: true }]] : [])], { caret: false, placement: 'bottom-end' }));
    } else {
      put(head, title(), h('span.grow'),
        where === 'trash' && items.length ? btn(t('empty_trash'), { icon: 'trash-2', size: 'sm', variant: 'danger', appearance: 'soft', onclick: emptyTrash }) : null,
        typeof data.office === 'string' ? btn(h('span.lbl', t('open_app', { app: NAMES[data.office] || data.office })), { icon: 'external-link', size: 'sm', appearance: 'outline', label: t('open_app', { app: NAMES[data.office] || data.office }), title: t('open_app', { app: NAMES[data.office] || data.office }), onclick: () => window.open(appUrl(data.office), '_blank', 'noopener') }) : null,
        typeof data.office === 'string' ? null : infoBtn(), iconBtn(HISTORY_ICON, undoText('history'), () => historyDialog()), dropSort(), segmented(t('view'), view(), [['grid', 'grid', t('v_grid')], ['list', 'list', t('v_list')]], (v) => { setPrefs({ view: v }).catch(() => {}); draw(); }));
    }
    // what to say when there is nothing of the person's own here (also under the folders of the apps in My drive)
    const emptyState = () => (data.q ? empty('search', t('no_results'), t('no_results_t'))
        : typeof data.office === 'string' ? empty('folder', t('folder_empty'), '')
        : where === 'trash' ? empty('trash', t('trash_empty'), t('trash_empty_t'))
          : where === 'starred' ? empty('star', t('no_starred'), t('no_starred_t'))
            : where === 'shared' ? empty('link', t('no_shared'), t('no_shared_t'))
              : where === 'withme' ? empty('users', t('no_withme'), t('no_withme_t'))
                : !writable() ? empty('folder', t('folder_empty'), '')
              : where === 'recent' ? empty('clock', t('no_recent'), t('no_recent_t'))
                : inApp() ? empty('upload', t(data.path?.length ? 'folder_empty' : 'drive_empty'), t('empty_tap')) // the button + is there
                : empty('upload', t(data.path?.length ? 'folder_empty' : 'drive_empty'), installed ? '' : t(data.path?.length ? 'folder_empty_t' : 'drive_empty_t'), h('div.prow.wrap.cen', primary(t('upload_files'), { icon: 'upload', onclick: () => pick().then((fs) => uploadAll(fs.map((file) => ({ file, path: '' })), here())) }), btn(t('new_folder'), { icon: 'folder-plus', onclick: () => newFolder() }))));
    if (!items.length && !apps.length && !hits.length) {
      put(body, where === 'root' && !data.q ? officeRow() : null, h('div.dempty', emptyState())); // the quick start only in My drive itself
      return;
    }
    // only the folders of the apps (SavPhotos, SavPdfs, SavConverter, SavCompresser, the documents of SavOffice): the empty state below them all the same
    const none = !folders.length && !files.length ? h('div.dempty', emptyState()) : null;
    const note = where === 'trash' ? h('sav-alert.tnote', { variant: 'neutral' }, t('trash_note')) : null;
    if (view() === 'list') {
      const rest = [...items.filter((x) => !x.special), ...hits];
      put(body, note, !VIEWS[where] && !office && !data.q && !data.path?.length ? officeRow() : null, apps.length ? appsFold(h('div.dlist', { role: 'list' }, apps.map(row))) : null,
        rest.length ? h('div.dlist', { role: 'list' }, h('div.lhead', h('span'), h('span', t('name')), h('span.lc-m', t(where === 'trash' ? 'trashed' : where === 'recent' ? 'r_last' : 'modified')), h('span.lc-s', t('size')), h('span')), rest.map(row)) : none);
    } else {
      put(body, note, !VIEWS[where] && !office && !data.q && !data.path?.length ? officeRow() : null,
        apps.length ? appsFold(h('div.dgrid.fgrid', { role: 'list' }, apps.map(card))) : null,
        folders.length ? [h('h2.dsec', t('folders')), h('div.dgrid.fgrid', { role: 'list' }, folders.map(card))] : null,
        files.length ? [h('h2.dsec', t('files')), h('div.dgrid', { role: 'list' }, files.map(card))] : null, none);
    }
  }

  /**
   * The section of the apps (SavOffice, and the folders of SavPhotos, SavPdfs, SavConverter and SavCompresser): it folds away with its head (a button
   * with aria-expanded, from sav-details), and stays as it was left (the settings of the app: foldApps).
   */
  function appsFold(content, summary = t('office_apps'), key = 'foldApps') {
    const d = h('sav-details.dfold', { summary, appearance: 'plain', open: !prefs()[key] || null }, content);
    // only its own events: the menus of the cards inside it say sav-show / sav-hide too
    d.addEventListener('sav-show', (e) => { if (e.target === d) setPrefs({ [key]: false }).catch(() => {}); });
    d.addEventListener('sav-hide', (e) => { if (e.target === d) setPrefs({ [key]: true }).catch(() => {}); });
    return d;
  }

  /** What the search of actions (⌘J / Ctrl+J) offers here: new things, the places, the items of this folder or view. */
  function setCommands(items) {
    const upFiles = () => pick().then((fs) => uploadAll(fs.map((file) => ({ file, path: '' })), here()));
    const upDir = () => pick({ dir: true }).then((fs) => uploadAll(fs.map((file) => ({ file, path: (file.webkitRelativePath || '').split('/').slice(0, -1).join('/') })), here()));
    commands(where === 'trash' || (!writable() && where !== 'temp') ? null : [t('new'), [['folder-plus', t('new_folder'), () => newFolder()], ['upload', t('upload_files'), upFiles], ['folder-up', t('upload_folder'), upDir], ['send', t('temp_new_item'), () => newTemp()],
        ...Object.entries(KINDS).map(([k, x]) => ['file-plus', t('new_kind', { kind: t(x.k) }), () => newOffice(k), null, x.name])]],
      [t('places'), [...PLACES().map((d) => [d.icon, d.label, placeHref(d.id)]),
        where === 'trash' && items.length ? ['trash-2', t('empty_trash'), emptyTrash] : null]],
      // what the right click and the keys do here, asked each time the search opens (what is selected, what was copied)
      [t('in_here'), () => [data.items.length && !data.items.every((x) => sel.has(x.id)) ? ['square-check', t('select_all'), () => { data.items.forEach((x) => sel.add(x.id)); draw(); }, 'Mod+A'] : null, sel.size ? ['x', t('clear_sel'), () => { sel.clear(); draw(); }, 'Esc'] : null,
        where !== 'trash' && !VIEWS[where] && !data.q && writable() && clipGet() ? ['clipboard-paste', t('paste_n', { n: clipGet().ids.length }), () => clipPaste(here()), 'Mod+V'] : null,
        ['refresh-cw', t('refresh'), () => load(search.value.trim(), true)]]],
      items.length ? [t('in_here'), items.slice(0, 60).map((x) => [x.kind === 'folder' ? 'folder' : kindOf(x).ic, x.name, () => open(x), null, x.kind === 'folder' ? t('folder_l') : bytes(x.size)])] : null);
  }

  // ---------------------------------------------------------------- the panel of details (on the right; a window on phones)

  const infoOpen = () => hbody.classList.contains('withinfo');
  const infoBtn = () => { const b = iconBtn('info', t('details'), () => toggleInfo()); b.on(infoOpen()); return b; };
  function toggleInfo() {
    if (mobile()) { const box = h('div.ipanel.indialog'); dialog({ title: t('details'), width: '26rem', body: box, actions: [{ label: t('close') }] }); infoContent().then((c) => put(box, c)).catch(fail); return; }
    const on = !infoOpen();
    hbody.classList.toggle('withinfo', on);
    setPrefs({ info: on }).catch(() => {});
    draw();
  }
  /** Show the details panel for one item (the context-menu "Information"): select it, then open the panel (a dialog on phones). */
  function showInfo(x) { const was = [...sel]; sel.clear(); sel.add(x.id); if (mobile()) { toggleInfo(); sel.clear(); was.forEach((id) => sel.add(id)); return; } draw(); if (!infoOpen()) toggleInfo(); }
  const infoMemo = new Map();
  const getInfo = (id, v) => { const k = id + '|' + (v || ''); if (!infoMemo.has(k)) infoMemo.set(k, api('node.info', undefined, { id }).then((r) => r.info).catch((e) => { infoMemo.delete(k); throw e; })); return infoMemo.get(k); };
  let infoTurn = 0;
  async function drawInfo() {
    if (!infoOpen()) return;
    const n = ++infoTurn;
    try { const c = await infoContent(); if (n === infoTurn) put(ipanel, c); } catch (e) { if (n === infoTurn) put(ipanel, h('p.muted', errText(e))); }
  }
  const dt = (iso) => (iso ? new Date(iso).toLocaleString((getLang() === 'it' ? 'it-IT' : 'en-GB'), { dateStyle: 'medium', timeStyle: 'short' }) : '—');
  /** What the panel shows: the chosen item, the chosen items together, the folder that is open, or the place. */
  async function infoContent() {
    const row = (label, ...v) => (v.filter((x) => x !== null && x !== undefined && x !== '').length ? h('div.irow', h('dt', label), h('dd', { 'data-select': true }, v)) : null);
    const close = mobile() ? null : iconBtn('x', t('close'), () => toggleInfo());
    const chosen = data.items.filter((x) => sel.has(x.id));
    if (chosen.length > 1) {
      const files = chosen.filter((x) => x.kind === 'file').length;
      return [h('div.ihead', h('span.iic', icon('layers')), h('h3', t(chosen.length === 1 ? 'n_selected_1' : 'n_selected', { n: chosen.length })), close),
        h('dl.irows', row(t('size'), bytes(chosen.reduce((a, x) => a + (x.size || 0), 0))), row(t('info_files'), String(files)), row(t('folders'), String(chosen.length - files)))];
    }
    const one = chosen[0] || (!VIEWS[where] && where !== 'search' && where !== 'root' ? { id: where, kind: 'folder' } : null);
    if (!one) {
      return [h('div.ihead', h('span.iic', icon(VIEWS[where]?.[0] || 'hard-drive')), h('h3', data.q ? t('results_for', { q: data.q }) : VIEWS[where] ? t(VIEWS[where][1]) : t('my_drive')), close),
        h('dl.irows', row(t('info_items'), String(data.items.length)), row(t('info_files'), String(data.items.filter((x) => x.kind === 'file').length)), row(t('folders'), String(data.items.filter((x) => x.kind === 'folder').length)),
          where === 'root' ? row(t('space'), unlimited(data.quota) ? t('space_used_unl', { used: bytes(data.used) }) : t('space_used', { used: bytes(data.used), quota: bytes(data.quota) })) : null),
        h('p.muted.small.ihint', t('info_hint'))];
    }
    const x = await getInfo(one.id, one.updated), img = x.image || {}, isFolder = x.kind === 'folder';
    const k = kindOf(x), app = x.app || appOf(x.name), e = ext(x.name);
    const place = [h('a', { href: x.mine ? '#/' : '#/withme' }, x.mine ? t('my_drive') : t('withme')), ...(x.path || []).flatMap((p) => [' › ', h('a', { href: '#/f/' + p.id }, p.name)])];
    // the place: its name (found on the server, without other sites) and the map of SavPhotos (drawn by SavOffice itself)
    const num = (v, d) => Number(v).toLocaleString((getLang() === 'it' ? 'it-IT' : 'en-GB'), { maximumFractionDigits: d });
    const placeName = [img.place, img.region, img.countryName ? img.countryName[getLang() === 'it' ? 1 : 0] : img.country].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(', ');
    const map = img.lat !== undefined ? h('span.iplace', placeName ? h('span', placeName) : null, h('small', `${num(img.lat, 5)}, ${num(img.lon, 5)}` + (img.alt !== undefined ? ` · ${num(img.alt, 0)} m` : '')), h('a', { href: `../savphotos/#/places/${img.lat},${img.lon}` }, t('info_map'))) : null;
    const expo = [img.f ? `ƒ/${num(img.f, 1)}` : '', img.exposure ? `${img.exposure} s` : '', img.iso ? `ISO ${img.iso}` : '', img.focal ? `${num(img.focal, 1)} mm` : ''].filter(Boolean).join(' · ');
    const exifable = !isFolder && (/^image\//.test(x.mime || '') || /\.(dng|cr2|cr3|crw|nef|nrw|arw|srf|sr2|raf|orf|rw2|rwl|pef|srw|3fr|iiq|x3f|erf|kdc|mrw|raw|mp4|mov|m4v)$/i.test(x.name));
    return [h('div.ihead', h('span.iic', isFolder ? h('span.fic', { style: `--fc:${k.c}` }, icon('folder')) : icon(k.ic)), h('h3', { title: x.name }, x.name), close),
      isFolder ? null : h('div.ithumb', thumb(x, true)),
      h('dl.irows',
        row(t('info_kind'), isFolder ? t('folder_l') : (app ? NAMES[app] + ' · ' : '') + (e ? e.toUpperCase() : x.mime || '—')),
        row(t('size'), bytes(x.size)),
        isFolder ? row(t('info_contents'), t('info_contents_n', { files: x.files, folders: x.folders })) : null,
        row(t('info_place'), place),
        row(t('info_created'), dt(x.created)),
        row(t('modified'), dt(x.updated)),
        !isFolder && can(x, 'write') ? row(t('info_version'), h('span', `v${x.ver || 1} · `, h('a', { href: '#', onclick: (e) => { e.preventDefault(); versions(x); } }, t('ver_see')))) : null,
        isFolder ? row(t('info_inner'), x.innerUpdated ? dt(x.innerUpdated) : t('folder_empty')) : null,
        x.opened ? row(t('info_opened'), dt(x.opened)) : null,
        row(t('info_author'), x.linkBy != null ? t(x.linkBy ? 'by_link_name' : 'by_link', { name: x.linkBy }) : x.author),
        x.mine ? null : row(t('info_owner'), x.ownerName),
        x.mine || !x.role ? null : row(t('level'), t('lv_' + x.role)),
        x.mine && x.people ? row(t('info_shared'), x.people === 1 ? t('shared_1') : t('shared_n', { n: x.people })) : null,
        x.mine && x.peopleUp ? row(t('info_shared_up'), x.peopleUp === 1 ? t('shared_1') : t('shared_n', { n: x.peopleUp })) : null, // reached from a folder above
        x.shared ? row(t('info_link'), t(x.linkEnded ? 'info_link_ended' : 'info_link_on')) : null,
        img.width ? row(t('info_dims'), `${img.width} × ${img.height} px`) : null,
        img.taken ? row(t('info_taken'), new Date(img.taken.replace(' ', 'T')).toLocaleString((getLang() === 'it' ? 'it-IT' : 'en-GB'), { dateStyle: 'medium', timeStyle: 'short' })) : null,
        img.camera ? row(t('info_camera'), img.camera) : null,
        img.lens ? row(t('info_lens'), img.lens) : null,
        expo ? row(t('info_exposure'), expo + (img.flash ? ' · ' + t('info_flash') : '')) : null,
        map ? row(t('info_where'), map) : null,
        img.artist || img.copyright ? row(t('info_artist'), [img.artist, img.copyright].filter(Boolean).join(' · ')) : null,
        x.modifiedOnDevice ? row(t('info_device'), dt(x.modifiedOnDevice)) : null),
      h('div.prow.wrap.iact', exifable && can(x, 'read') ? btn(t('info_all'), { size: 'sm', icon: 'list', onclick: () => exifDialog(x) }) : null, x.mine ? btn(t(x.people || x.peopleUp ? 'people_manage' : 'people'), { size: 'sm', icon: 'user-plus', onclick: () => peopleDialog(x) }) : null, can(x, 'read') ? btn(t('comments'), { size: 'sm', icon: 'message-square-text', onclick: () => commentsDialog(x) }) : null)];
  }

  /** Every field written in the file (node.exif): the camera, the date, the place, the author… by section, with a search. */
  async function exifDialog(x) {
    const body = h('div.alld', h('sav-skeleton', { style: 'height:10rem' }));
    dialog({ title: t('info_all'), width: '40rem', body, actions: [{ label: t('close') }] });
    let rows = [];
    try { rows = (await api('node.exif', undefined, { id: x.id })).rows; } catch (e) { put(body, h('p.muted', errText(e))); return; }
    if (!rows.length) { put(body, h('p.muted', t('info_none'))); return; }
    const find = h('sav-input', { type: 'search', size: 'sm', clearable: true, placeholder: t('info_search'), 'aria-label': t('info_search') }, icon('search', { slot: 'prefix' })), list = h('div.alist');
    const draw = () => {
      const q = String(find.value || '').trim().toLowerCase(), secs = new Map();
      for (const [sec, k, v] of rows) if (!q || k.toLowerCase().includes(q) || v.toLowerCase().includes(q)) { if (!secs.has(sec)) secs.set(sec, []); secs.get(sec).push([k, v]); }
      put(list, [...secs].map(([sec, l]) => h('section', h('h4', sec), h('dl', l.map(([k, v]) => h('div', h('dt', k), h('dd', { 'data-select': true }, v)))))));
    };
    find.addEventListener('input', draw);
    put(body, find, list);
    draw();
  }

  function sorted(list) {
    const s = sortBy(), coll = new Intl.Collator(getLang(), { numeric: true, sensitivity: 'base' });
    const by = { name: (x, y) => coll.compare(x.name, y.name), updated: (x, y) => (y.updated || '').localeCompare(x.updated || ''), size: (x, y) => (y.size || 0) - (x.size || 0) }[s] || ((x, y) => coll.compare(x.name, y.name));
    if (where === 'recent') return list;
    return [...list].sort((x, y) => (x.kind === y.kind ? by(x, y) : x.kind === 'folder' ? -1 : 1));
  }
  const dropSort = () => drop(h('sav-button', { icon: 'arrow-up-down', size: 'sm', appearance: 'ghost', variant: 'neutral', caret: !inApp(), square: inApp() || null, title: t('sort'), label: t('sort') }, inApp() ? null : h('span.lbl', t('sort_' + sortBy()))),
    () => ['name', 'updated', 'size'].map((k) => ['', t('sort_' + k), () => { setPrefs({ sort: k }).catch(() => {}); draw(); }, { check: sortBy() === k }]), { placement: 'bottom-end', label: t('sort') });

  /** The quick start: a new file of an app of SavOffice in one press (at the top of My drive). */
  function officeRow() {
    if (prefs().hideOffice || (inApp() && data.items.length)) return null; // installed, the button + has them
    // it folds away like the section of the apps (foldOffice), or goes altogether with its ×
    return h('section.offrow', appsFold(h('div.offlist', Object.entries(KINDS).map(([k, x]) => h('button.offb', { type: 'button', onclick: () => newOffice(k) }, appIcon(x.app, 34), h('span', h('b', t(x.k)), h('small', x.name))))), t('create_office'), 'foldOffice'),
      iconBtn('x', t('hide'), () => { setPrefs({ hideOffice: true }).catch(() => {}); draw(); }));
  }

  // ---------------------------------------------------------------- one item: a card or a row

  const meta = (x) => {
    if (where === 'trash') return t('trashed_when', { when: when(x.trashed) });
    if (x.kind === 'folder') return x.count ? `${t(x.count === 1 ? 'n_items_1' : 'n_items', { n: x.count })} · ${bytes(x.size)}` : t('folder_empty');
    if (where === 'recent') return recentWhy(x); // the size is in the list view and in the details: the card keeps the words whole
    return `${bytes(x.size)} · ${when(x.updated)}`;
  };
  /** In Recent: why a file is there, the latest of opened, changed, added (made or uploaded) */
  const recentWhy = (x) => {
    const o = x.opened || '', u = x.updated || '';
    if (o && o >= u) return t('r_opened', { when: when(o) });
    // made and never changed since (within a minute: an upload writes it in pieces)
    if (x.created && Math.abs(Date.parse(u) - Date.parse(x.created)) < 60000) return t('r_added', { when: when(x.created) });
    return t('r_modified', { when: when(u) });
  };
  const where2 = (x) => x.office && data.q ? h('small.inf', appIcon(x.office.app, 12), NAMES[x.office.app] || x.office.app) : where === 'withme' && x.owner ? h('small.inf', icon('user'), x.owner) : (data.q || ['starred', 'recent', 'shared'].includes(where)) ? h('small.inf', icon('folder'), x.parent?.name || t('my_drive')) : null;
  /** The mark of what is shared: the people of the owner, or the level of this person on something of somebody else. */
  const tag = (x) => x.office ? null : x.role && x.role !== 'owner' ? h('span.rtag', { title: t('lv_' + x.role + '_t') + (x.owner ? ' · ' + t('owned_by', { name: x.owner }) : '') }, icon(x.role === 'view' ? 'eye' : 'users'), h('span', t('lv_' + x.role)))
    : null;
  // how you shared it, always in the same place (the corner of the picture of a card, after the name in a row): people
  // with a level and the link; for you, each a button to its window («Share with people», «Share with a link»)
  const shareMarks = (x, cls) => {
    const mine = where !== 'trash' && can(x, 'owner') && !x.office;
    const mk = (ic, title, openIt, extra = '') => mine
      ? h(`button.${cls}${extra}`, { type: 'button', title, 'aria-label': title, onclick: (e) => { e.stopPropagation(); openIt(x); }, onkeydown: (e) => e.stopPropagation() }, icon(ic))
      : h(`span.${cls}${extra}`, { title }, icon(ic));
    // in the views that mix many places (Recent, Starred, a search…) what reaches it from a folder above shows too, lighter
    const mixed = VIEWS[where] || where === 'search';
    return [x.people && !x.office ? mk('users', x.people === 1 ? t('shared_1') : t('shared_n', { n: x.people }), peopleDialog)
      : x.peopleUp && mixed && !x.office ? mk('users', t('shared_up_from', { name: x.upFrom?.name || '' }), peopleDialog, '.up') : null,
      x.shared ? mk(x.linkEnded ? 'unlink' : 'link', t(x.linkEnded ? 'has_link_ended' : 'has_link'), shareDialog, x.linkEnded ? '.ended' : '') : null].filter(Boolean);
  };
  const cardMarks = (x) => { const m = shareMarks(x, 'cglobe'); return m.length ? h('span.cmarks', m) : null; };
  // the cards show what is inside the kinds of files chosen in Settings (previewOn): a small picture of an image (made by
  // the server), the first lines of a text or JSON file, a document, a spreadsheet or a slide of SavOffice, the index of
  // an archive. They are asked together (thumbFor, file.heads): never a burst of requests to the hosting.
  /** A sheet peeking out of a folder card: the small picture of an image, or the icon and the extension of the file. */
  function peekSheet(f, i, folder) {
    const cls = 'i.fs.fs' + (i + 1);
    if (!f) return h(cls);
    const fk = kindOf(f), fe = ext(f.name), fapp = f.app || appOf(f.name);
    const plain = () => h(cls + '.fpk', { style: `--pc:${fk.c}`, title: f.name }, fapp ? appIcon(fapp, 22) : icon(fk.ic), fe && !fapp ? h('em', fe.slice(0, 5)) : null);
    if (fk.k === 'image' && f.size < 40e6 && previewOn('folders') && can(folder, 'read')) {
      const el = h(cls + '.fpimg', { title: f.name });
      el.append(lazyImg(h('img', { alt: '', decoding: 'async' }), () => thumbFor(f.id, f.updated), () => el.replaceWith(plain())));
      return el;
    }
    return plain();
  }
  function thumb(x, big) {
    const k = kindOf(x), app = x.app || appOf(x.name), e = ext(x.name);
    // a folder: its tile, and on the cards two sheets leaning out from behind it: the first files inside it (pictures
    // first), or two plain sheets of its colour when it is empty
    if (x.kind === 'folder') {
      const peek = big && !x.trashed ? (x.peek || []).slice(0, 2) : [];
      return h('span.fic.fstack' + (peek.length ? '.haspeek' : ''), { style: `--fc:${k.c}` }, peek.length ? [peekSheet(peek[0], 0, x), peekSheet(peek[1], 1, x)] : [h('i.fs.fs1'), h('i.fs.fs2')],
        h('span.ftile' + (x.office?.root || x.special ? '.apptile' : ''), x.office?.root || x.special ? appIcon(x.office?.app || x.special, big ? 44 : 22) : icon('folder')));
    }
    const plainIcon = () => (app ? h('span.tic.app', appIcon(app, big ? 56 : 30)) : h('span.tic', { style: `--fc:${k.c}` }, icon(k.ic), big && e ? h('em', e.slice(0, 5)) : null));
    // what an app keeps: its small picture comes from the app (its session in this browser)
    if (big && x.office && x.kind === 'file' && APP_PREVIEW.includes(x.office.app) && previewOn('office')) return h('span.tic.cwrap', lazyApp(h('span.tic.cprev', plainIcon()), x), h('span.appbadge', appIcon(x.office.app, 22)));
    if (big && can(x, 'read') && !x.trashed) {
      // (a HEIC or TIFF without one: made here from the file, see heicThumb)
      if (k.k === 'image' && x.size < 40e6 && previewOn('images')) return h('span.tic.img', lazyImg(h('img', { alt: '', decoding: 'async' }), () => thumbFor(x.id, x.updated).catch((err) => (canDecode(x.mime, x.name) ? heicThumb(x, can(x, 'write')) : Promise.reject(err))), (im) => im.parentElement?.replaceWith(plainIcon())));
      // a video: its cover (a frame, made at its upload or the first time it is opened), never the video itself; none: its icon
      if (k.k === 'video' && previewOn('images')) return h('span.tic.img.vcov', lazyImg(h('img', { alt: '', decoding: 'async' }), () => thumbFor(x.id, x.updated), (im) => im.parentElement?.replaceWith(plainIcon())), h('span.vplay', { 'aria-hidden': 'true' }, icon('play')));
      if ((k.k === 'text' && x.size < 20e6 && previewOn('texts')) || ((OFFICE_PREVIEW.includes(e) || (k.k !== 'text' && cardShows(x))) && previewOn('office')) || (isArchive(x.name) && e !== '7z' && previewOn('archives'))) return h('span.tic.cwrap', lazyFill(h('span.tic.cprev', plainIcon()), x), app ? h('span.appbadge', appIcon(app, 22)) : null);
    }
    return plainIcon();
  }
  function check(x) {
    if (x.office) return null; // what the apps keep is only opened from here
    const c = h('sav-checkbox.pick', { checked: sel.has(x.id) || null, 'aria-label': t('select_item', { name: x.name }) });
    c.addEventListener('click', (e) => e.stopPropagation());
    c.addEventListener('change', () => { if (c.checked) sel.add(x.id); else sel.delete(x.id); draw(); });
    return c;
  }
  const more = (x) => { const b = drop(h('sav-button', { icon: 'ellipsis-vertical', label: t('more'), appearance: 'ghost', variant: 'neutral', square: true, size: 'sm' }), () => menuOf(x), { placement: 'bottom-end', label: x.name }); b.addEventListener('click', (e) => e.stopPropagation()); return b; };
  // the star is the favourite button of SavComponents: it fills at once when pressed, and goes back if saving fails
  const starBtn = (x) => {
    if (where === 'trash' || !can(x, 'owner')) return null;
    const b = h('sav-favourite-button.starb', { icon: 'star', pressed: x.starred || null, appearance: 'ghost', size: 'sm', label: t('star'), title: t(x.starred ? 'unstar' : 'star') });
    b.classList.toggle('on', !!x.starred);
    b.addEventListener('click', (e) => e.stopPropagation());
    b.addEventListener('change', async (e) => {
      const on = !!e.detail?.pressed;
      b.classList.toggle('on', on); b.title = t(on ? 'unstar' : 'star');
      try { await api('node.star', { ids: [x.id], on }); x.starred = on; if (where === 'starred') load(search.value.trim(), true); } catch (err) { b.toggleAttribute('pressed', !on); b.classList.toggle('on', !on); fail(err); } // back, without a new change
    });
    return b;
  };
  function wire(n, x) {
    n.tabIndex = 0;
    n.setAttribute('role', 'listitem');
    n.setAttribute('aria-label', x.name);
    n.classList.toggle('on', sel.has(x.id));
    n.dataset.id = x.id;
    if (x.kind === 'folder') n.dataset.folder = x.id;
    // a click opens; with Ctrl/⌘ or Shift, or while something is chosen, it chooses
    n.addEventListener('click', (e) => {
      if (choose.ended()) return;
      if (x.office) return open(x);
      if (e.ctrlKey || e.metaKey || e.shiftKey || choose.on) { if (e.shiftKey && sel.size) rangeTo(x); else if (sel.has(x.id)) sel.delete(x.id); else sel.add(x.id); draw(); return; }
      open(x);
    });
    n.addEventListener('keydown', (e) => { if (e.target !== n) return; if (e.key === 'Enter') open(x); else if (e.key === ' ' && !x.office) { e.preventDefault(); if (sel.has(x.id)) sel.delete(x.id); else sel.add(x.id); draw(); } });
    // dragged onto a folder (a card, the path, My drive): moved there
    if (where !== 'trash' && !mobile() && can(x, 'move')) {
      n.draggable = !x.special; // the folders of SavPhotos and SavPdfs stay in My drive (things can still be dropped into it)
      n.addEventListener('dragstart', (e) => { getSelection()?.removeAllRanges(); dragging = sel.has(x.id) ? [...sel] : [x.id]; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', x.name); });
      n.addEventListener('dragend', () => { dragging = null; });
      if (x.kind === 'folder') dropTarget(n, () => x.id, x.id);
    }
    n.classList.toggle('viewonly', x.role === 'view');
    return n;
  }
  function rangeTo(x) {
    const list = sorted(data.items), i = list.findIndex((y) => y.id === x.id);
    let last = list.findIndex((y) => sel.has(y.id));
    if (last < 0) last = i;
    for (let k = Math.max(0, Math.min(last, i)); k <= Math.max(last, i) && k < list.length; k++) sel.add(list[k].id);
  }
  function dropTarget(n, idOf, self) {
    n.addEventListener('dragover', (e) => { if (!dragging || (self && dragging.includes(self))) return; e.preventDefault(); e.stopPropagation(); n.classList.add('over'); });
    n.addEventListener('dragleave', () => n.classList.remove('over'));
    n.addEventListener('drop', (e) => { n.classList.remove('over'); if (!dragging) return; e.preventDefault(); e.stopPropagation(); const ids = dragging; dragging = null; move(ids, idOf()); });
  }
  // a folder is a card as big as the files: its pile of sheets above (they open up on hover), the name and what it holds under it
  const card = (x) => wire(h('div.dcard' + (x.kind === 'folder' ? '.isfo' : ''), check(x), x.kind === 'folder'
    ? [h('div.dthumb.fthumb', { style: `--fc:${kindOf(x).c}` }, thumb(x, true), cardMarks(x)), h('div.dinfo', h('div.dname', h('b', { title: x.name }, x.name), h('small', meta(x)), where2(x), tag(x)), starBtn(x), more(x))]
    : [h('div.dthumb', thumb(x, true), cardMarks(x)), h('div.dinfo', h('div.dname', h('b', { title: x.name }, x.name), h('small', meta(x)), where2(x), tag(x)), starBtn(x), more(x))]), x);
  const row = (x) => wire(h('div.drow', check(x) || h('span', { 'aria-hidden': 'true' }), h('div.rname', /* an empty first cell keeps the columns of the row */ thumb(x), h('div', h('b', { title: x.name }, x.name), where === 'recent' ? [where2(x), h('small.rmeta', recentWhy(x))] : where2(x) || h('small.rmeta', meta(x))), ...shareMarks(x, 'lnk'), tag(x)),
    h('span.lc-m', where === 'recent' && x.kind === 'file' ? recentWhy(x) : when(where === 'trash' ? x.trashed : x.updated)), h('span.lc-s', x.kind === 'folder' ? (x.count ? bytes(x.size) : '—') : bytes(x.size)), h('span.ract', starBtn(x), more(x))), x);

  function menuOf(x) {
    if (x.office) {
      const o = x.office, name = NAMES[o.app] || o.app;
      return x.kind === 'folder' ? [['folder-open', t('open'), () => open(x)], ['external-link', t('open_in', { app: name }), () => window.open(appUrl(o.app), '_blank', 'noopener')]]
        : [['external-link', t('open_in', { app: name }), () => open(x)], { head: t('office_note', { app: name }) }];
    }
    const app = x.app || appOf(x.name);
    if (where === 'trash') return [['rotate-ccw', t('restore'), () => restore([x.id])], '-', ['trash-2', t('delete_forever'), () => destroy([x.id]), { danger: true }]];
    // only what the level of this person allows (the owner can do everything)
    if (!can(x, 'read')) return [{ head: t('lv_view_t') }, x.owner ? ['user', t('owned_by', { name: x.owner }), null, { disabled: true }] : null];
    const owner = can(x, 'owner');
    // grouped as the card menu of SavDocuments: open, share, change and organise, the other apps, download and details, the trash last
    return tidy([
      x.kind === 'folder' ? ['folder-open', t('open'), () => go('#/f/' + x.id)] : app ? ['external-link', t('open_in', { app: NAMES[app] }), () => openApp(x)] : ['eye', t('preview'), () => preview(x)],
      x.kind === 'file' && app ? ['eye', t('preview'), () => preview(x)] : null,
      x.kind === 'file' && !app && editorOf(x.name) ? ['external-link', t('open_in', { app: NAMES[editorOf(x.name)] }), () => openApp(x)] : null, // an .xlsx, a .docx…: edited there, saved back in its format
      x.kind === 'file' && !app && alsoOf(x.name) ? ['external-link', t('open_in', { app: NAMES[alsoOf(x.name)] }), () => openApp(x, alsoOf(x.name))] : null, // a .md, a .txt: a list of SavTasks, saved back
      x.special ? ['external-link', t('open_in', { app: APP_NAMES[x.special] || x.special }), () => window.open(`../${x.special}/`, '_blank', 'noopener')] : null, // the folder of an app: SavPhotos, SavPdfs, SavConverter, SavCompresser, SavClasses
      x.kind === 'file' && !app && ext(x.name) === 'pdf' ? ['external-link', t('pdf_open'), () => openPdf(x)] : null, // read and edited there
      x.parent && (data.q || (VIEWS[where] && where !== 'withme')) ? ['folder', t('show_in_folder'), () => go(x.parent.id ? '#/f/' + x.parent.id : '#/')] : null,
      '-',
      // the ways to share, side by side: with people (accounts, each with a level), with a link anyone can open, for a time
      owner ? ['user-plus', t(x.people || x.peopleUp ? 'people_manage' : 'people'), () => peopleDialog(x)] : null, // already shared, here or from a folder above: «Manage people and levels»
      owner && !x.special ? ['link', t(x.shared ? 'link_manage' : 'share_link'), () => shareDialog(x)] : null, // a file, or a folder to browse (read only)
      owner && !x.special ? ['send', t('temp_link'), () => tempLinkOf([x])] : null,
      ['message-square-text', t('comments'), () => commentsDialog(x)],
      '-',
      can(x, 'write') && !x.special ? ['pencil', t('rename'), () => rename(x)] : null, // the folders of SavPhotos and SavPdfs keep their name and place: their apps find them so
      canEditMedia(x) ? ['sliders-horizontal', t(kindOf(x).k === 'video' ? 'edit_video' : 'edit_image'), () => editMedia(x)] : null,
      x.kind === 'folder' && can(x, 'write') ? ['palette', t('color'), () => colorDialog(x)] : null,
      x.kind === 'file' && can(x, 'write') ? ['copy-plus', t('duplicate'), () => copy(x)] : null,
      can(x, 'move') && !x.special ? ['folder-input', t('move'), () => moveDialog([x.id])] : null,
      // copy and cut put it aside (to be pasted in another folder: the menu of a folder, or of the empty part of the page);
      // only what can be copied (a file that can be read) or moved; «Duplicate» makes the copy right here
      x.kind === 'file' && can(x, 'read') && !x.special ? ['copy', t('copy'), () => clipTake([x], false), { kbd: 'Mod+C' }] : null,
      can(x, 'move') && !x.special ? ['scissors', t('cut'), () => clipTake([x], true), { kbd: 'Mod+X' }] : null,
      x.kind === 'folder' && can(x, 'write') && clipGet() ? ['clipboard-paste', t('paste_here'), () => clipPaste(x.id), { kbd: 'Mod+V' }] : null,
      owner ? [x.starred ? 'star-off' : 'star', t(x.starred ? 'unstar' : 'star'), () => star([x.id], !x.starred)] : null,
      '-',
      // into a folder named as it, next to it (by the server); or where and how it is chosen
      where !== 'trash' && isZip(x) && can(x, 'read') ? ['file-archive', t('unzip', { name: zipBase(x) }), () => unzipFiles([x])] : null,
      where !== 'trash' && isZip(x) && can(x, 'read') ? ['folder-output', t('unzip_to'), () => unzipDialog([x])] : null,
      x.kind === 'file' && can(x, 'read') && !x.special && convertible(x) ? ['arrow-right-left', t('cv_with'), () => convertWith([x])] : null, // another format, in SavConverter
      x.kind === 'file' && can(x, 'read') && !x.special && compressible(x) ? ['shrink', t('cp_with'), () => compressWith([x])] : null, // smaller, in SavCompresser
      chatsItem([x]), // in a chat of SavChats
      '-',
      x.kind === 'file' ? ['download', t('download'), () => download(x)] : ['download', t('download_zip'), () => download(x)],
      x.kind === 'file' && can(x, 'write') && !x.special ? ['file-clock', t('versions'), () => versions(x)] : null, // what it had before each replacement
      ['info', t('details'), () => showInfo(x)],
      can(x, 'delete') ? '-' : null,
      can(x, 'delete') ? ['trash', t('to_trash'), () => trash([x.id]), { danger: true }] : null,
    ]);
  }

  // ---------------------------------------------------------------- actions

  /** The versions of a file (assets/versions.js): a version restored gives the file another content, the space changes */
  const versions = (x) => versionsDialog(x, { live: where !== 'trash', changed: (item, r) => { if (r?.used !== undefined) setSpace(r.used, r.quota, r.parts, r.sub); if (item) load(q, true); } });

  /** A file of yours opened (its preview, SavPdfs, an app of SavOffice): first in Recent (node.opened) */
  const opened = (x) => { if (where === 'trash' || x.kind !== 'file' || !can(x, 'owner')) return; x.opened = new Date().toISOString(); api('node.opened', { id: x.id }).catch(() => {}); };
  const openApp = (x, app) => { opened(x); openInApp(x, app); };
  const openPdf = (x) => { opened(x); window.open(`../savpdfs/?savdrive=${encodeURIComponent(x.id)}`, '_blank', 'noopener'); };
  // «Convert with SavConverter»: what it reads (SavOffice.convertible), opened there in a new tab (at most 100 files)
  const convertible = (x) => !!window.SavOffice?.convertible?.(x.name);
  const convertWith = (xs) => { xs.forEach(opened); window.SavOffice?.convertDrive?.(xs.map((x) => x.id)); };
  // «Compress with SavCompresser»: what it makes smaller (SavOffice.compressible), opened there in a new tab (at most 100 files)
  const compressible = (x) => !!window.SavOffice?.compressible?.(x.name);
  const compressWith = (xs) => { xs.forEach(opened); window.SavOffice?.compressDrive?.(xs.map((x) => x.id)); };
  // «Send in SavChats»: files up to 100 MB (what a chat takes), at most 30 together, opened there to choose the chat
  const chatsOk = (xs) => !!window.SavOffice?.chatsDrive && xs.length > 0 && xs.length <= 30 && xs.every((x) => x.kind === 'file' && can(x, 'read') && !x.special && (x.size || 0) <= 100 * 1048576);
  const chatsWith = (xs) => { window.SavOffice.chatsDrive(xs.map((x) => x.id)); };
  const chatsItem = (xs) => (chatsOk(xs) ? [window.SavOffice.chatsIcon(), window.SavOffice.chatsLabel(), () => chatsWith(xs)] : null);
  function open(x) {
    // what an app keeps: its folders open here, its items in the app (a new tab, as the files of SavOffice)
    if (x.office) {
      if (x.kind === 'folder') return go('#/o/' + x.office.app + (x.office.folder ? '/' + encodeURIComponent(x.office.folder) : ''));
      return window.open(appUrl(x.office.app, x.office.open), '_blank', 'noopener');
    }
    if (where === 'trash') return preview(x);
    if (!can(x, 'read')) return toast(t('lv_view_t'), 'neutral');
    if (x.kind === 'folder') return go('#/f/' + x.id);
    preview(x); // every file opens its preview first; "Open in …" (a PDF: «View or edit in SavPdfs»), download and the rest are there
  }
  // files as they are, folders as a ZIP made by the server (lib/zipstream.php): all in the panel of the downloads, which
  // saves them one at a time (the browser may ask where each one goes)
  const down1 = (x) => (x.kind === 'folder' ? { name: x.name + '.zip', url: `api/?r=folder.zip&id=${encodeURIComponent(x.id)}`, zip: true } : { name: x.name, url: fileUrl(x.id), size: x.size, mime: x.mime });
  const downloadAll = (list) => down(...list.map(down1));
  const download = (x) => down(down1(x));
  // temporary links (assets/temp.js): files uploaded only for the link, or files and folders of the drive
  const spaceOf = (r) => { if (r && r.used !== undefined) setSpace(r.used, r.quota, r.parts, r.sub); };
  const afterTemp = (r) => { spaceOf(r); if (where === 'temp') load('', true); };
  function newTemp(files = []) { tempDialog({ files, onDone: afterTemp }); }
  function tempLinkOf(list) { tempDialog({ items: list, onDone: afterTemp }); }
  const reload = () => load(search.value.trim(), true);
  /** The folder each of these is in now (null: My drive; undefined: not known here, e.g. in Recent), to move them back. */
  const fromOf = (ids) => ids.map((id) => { const x = data.items.find((y) => y.id === id); return x?.parent ? (x.parent.id || null) : (VIEWS[where] || where === 'search' ? undefined : where === 'root' ? null : where); });
  /** Move back: the ones that came from the same folder together. */
  const moveBack = async (ids, from) => {
    const by = new Map();
    ids.forEach((id, i) => { const f = from[i] ?? null; by.set(f, [...(by.get(f) || []), id]); });
    for (const [to, list] of by) await api('node.move', { ids: list, to });
    reload();
  };
  async function newFolder(parent = here()) {
    const name = await ask(t('new_folder'), t('name'), t('untitled_folder'), t('create'));
    if (!name) return;
    try { const r = await api('folder.create', { name, parent }); did(t('h_folder', { name }), async () => { await api('node.trash', { ids: [r.item.id] }); reload(); }, { icon: 'folder-plus' }); reload(); } catch (e) { fail(e); }
  }
  /**
   * SavDrive as an app of its own (SavOffice for the computer, or installed from the browser). There the window of the new
   * file opens with its address, once the file is there: an empty one opened first would belong to SavDrive, and the app
   * would then load inside it. A browser needs the empty one: it lets a page open a window only during the click.
   */
  const INSTALLED = () => installed || !!window.SavOfficeDesktop || navigator.standalone === true || ['standalone', 'fullscreen', 'minimal-ui', 'window-controls-overlay'].some((m) => matchMedia(`(display-mode: ${m})`).matches);
  async function newOffice(k) {
    const x = KINDS[k];
    let name = null, win = null, after = false;
    await new Promise((res) => {
      const i = whole(h('sav-input', { label: t('name'), value: t(x.k + '_new'), maxlength: 200, autofocus: true, enterkeyhint: 'done' }));
      const opn = h('sav-switch', { checked: true }, t('open_after', { app: x.name }));
      dialog({ title: t('new_kind', { kind: t(x.k) }), width: '28rem', body: h('div.form', h('div.kindhead', appIcon(x.app, 44), h('div', h('b', x.name), h('small.muted', t('kind_note', { ext: '.' + k })))), i, opn),
        actions: [{ label: t('cancel') }, { label: t('create'), primary: true, run: () => { const v = i.value.trim(); if (!v) return false; name = v; after = opn.checked; if (after && !INSTALLED()) win = window.open('about:blank', '_blank'); return undefined; } }], onclose: res });
    });
    if (!name) return;
    try {
      const r = await upload(await blankFile(k, name), here(), { conflict: 'rename' });
      if (r.used !== undefined) setSpace(r.used, r.quota, r.parts, r.sub);
      toast(t('created', { name: r.item.name }), 'success');
      if (win) win.location.href = `../${x.app}/?savdrive=${encodeURIComponent(r.item.id)}`; else if (after) openInApp({ id: r.item.id, app: x.app });
      load(search.value.trim(), true);
    } catch (e) { win?.close(); fail(e); }
  }
  async function rename(x) {
    const was = x.name, name = await renameDialog(t('rename'), was, { file: x.kind === 'file' });
    if (!name || name === was) return;
    // the name goes to the file at hand too (as the server keeps it: one already taken gets «(2)»): the preview it was
    // renamed from still had the old one in its title, and the next «Rename» started from that
    const to = async (n) => {
      const { item } = await api('node.rename', { id: x.id, name: n }), now = { id: x.id, name: item.name, mime: item.mime, app: item.app, updated: item.updated };
      viewer?.fresh([now]);
      Object.assign(x, now);
      reload();
      return item.name;
    };
    try { did(t('h_rename', { from: was, name: await to(name) }), () => to(was), { icon: 'pencil' }); } catch (e) { fail(e); }
  }
  /** Pictures the browser reads and writes back (not HEIC, TIFF, GIF, SVG) and videos, of someone who can change them. */
  const canEditMedia = (x) => x?.kind === 'file' && !x.office && can(x, 'write') && (kindOf(x).k === 'video' || (/^image\/(jpeg|png|webp|avif|bmp)$/.test(x.mime || '') && x.size < 40e6));
  /**
   * A picture or a video changed with the editors of SavOffice (../../assets/savoffice/photoedit.js and videoedit.js, the
   * same as in SavPhotos): saved over the file, or as a copy next to it. over: the preview it was opened from (closed when
   * the file itself changes: it would show the old one).
   */
  async function editMedia(x, over = null) {
    const video = kindOf(x).k === 'video';
    for (const v of document.querySelectorAll('sav-dialog.pv sav-video, sav-dialog.pv video')) v.pause?.();
    const open = (signal) => fetch(fileUrl(x.id, true), { credentials: 'same-origin', cache: 'no-store', signal: signal || undefined });
    const save = async (r) => {
      const sent = { signal: r.signal, onProgress: (n) => r.onProgress?.(n, r.blob.size) };
      const file = (name) => new File([r.blob], name, { type: r.blob.type, lastModified: Date.now() });
      let u;
      if (r.replace) u = await upload(file(x.name), null, { ...sent, replace: x.id, version: r.version, base: r.base }); // refused when changed meanwhile: the editor asks
      else {
        // next to the original; where the page does not know its folder (Recent, a search): a copy of it made by the
        // server, right there, which the edited file then becomes
        const to = fromOf([x.id])[0];
        if (to !== undefined) u = await upload(file(r.name), to, { ...sent, conflict: 'rename' });
        // a file somebody shares with this person, its folder not reachable from here (Shared with me, Recent): the copy
        // goes into My drive (made next to it, it would land among the owner's files, out of this person's reach)
        else if (!can(x, 'owner')) u = await upload(file(r.name), null, { ...sent, conflict: 'rename' });
        else {
          const c = await api('node.copy', { id: x.id });
          try { u = await upload(file(c.item.name), null, { ...sent, replace: c.item.id, version: false /* a copy: nothing of it to keep */ }); } catch (e) { api('node.trash', { ids: [c.item.id] }).catch(() => {}); throw e; }
        }
      }
      if (u?.used !== undefined) setSpace(u.used, u.quota, u.parts, u.sub);
      const id = u?.item?.id || x.id;
      if (video && r.cover) await sendCover(id, r.cover).catch(() => {}); // the frame its card shows
      if (r.replace) over?.hide();
      reload();
    };
    try {
      if (video) (await import('../../assets/savoffice/videoedit.js')).editVideo({ name: x.name, mime: x.mime, size: x.size || 0, src: fileUrl(x.id, true), open, save, errText, version: { on: keepOn() } });
      else (await import('../../assets/savoffice/photoedit.js')).editImage({ name: x.name, mime: x.mime, open, save, errText, version: { on: keepOn() } });
    } catch (e) { fail(e); }
  }
  async function copy(x) {
    try { const r = await api('node.copy', { id: x.id }); setSpace(r.used, r.quota, r.parts, r.sub); did(t('copied_as', { name: r.item.name }), async () => { await api('node.trash', { ids: [r.item.id] }); reload(); }, { icon: 'copy-plus' }); reload(); } catch (e) { fail(e); }
  }
  /** Copy or cut: the things are put aside, with a word on what to do next. */
  function clipTake(list, cut) {
    // from: where each was (for «Undo» of a cut), '?' where not known; tok: the mark that goes into the system clipboard
    const tok = CLIP_MARK + Math.random().toString(36).slice(2);
    clipSet({ ids: list.map((x) => x.id), cut, from: fromOf(list.map((x) => x.id)).map((f) => (f === undefined ? '?' : f)), tok });
    navigator.clipboard?.writeText(tok).catch(() => {}); // the menu (no copy event): the same mark, where the browser lets it
    toast(t(cut ? 'cut_done' : 'copy_done', { n: list.length }), 'neutral');
  }
  /** Paste into a folder (null: My drive): what was cut is moved, what was copied is copied. */
  async function clipPaste(to) {
    const c = clipGet();
    if (!c) return;
    try {
      if (c.cut) { await api('node.move', { ids: c.ids, to }); clipSet(null); const from = c.from || []; did(t('moved', { n: c.ids.length }), from.some((f) => f === '?' || f === undefined) || from.length !== c.ids.length ? null : () => moveBack(c.ids, from), { icon: 'folder-input' }); }
      else { let r = null; const made = []; for (const id of c.ids) { r = await api('node.copy', { id, to }); made.push(r.item.id); } if (r) setSpace(r.used, r.quota, r.parts, r.sub); did(t('pasted_n', { n: c.ids.length }), async () => { await api('node.trash', { ids: made }); reload(); }, { icon: 'clipboard-paste' }); }
      sel.clear();
      load(search.value.trim(), true);
    } catch (e) { fail(e); }
  }
  async function star(ids, on) {
    try { await api('node.star', { ids, on }); sel.clear(); did(t(on ? 'h_star' : 'h_unstar', { n: ids.length }), async () => { await api('node.star', { ids, on: !on }); reload(); }, { icon: 'star' }); reload(); } catch (e) { fail(e); }
  }
  async function move(ids, to) {
    const from = fromOf(ids);
    try { await api('node.move', { ids, to }); sel.clear(); did(t('moved', { n: ids.length }), from.some((f) => f === undefined) ? null : () => moveBack(ids, from), { icon: 'folder-input' }); reload(); } catch (e) { fail(e); }
  }
  async function trash(ids) {
    try {
      const r = await api('node.trash', { ids });
      window.SavOffice?.driveFiles?.(r.files, true, r.links); // the documents of the apps opened from these files go to their trash too
      sel.clear();
      did(t('trashed_n', { n: ids.length }), async () => { const b = await api('node.restore', { ids }); window.SavOffice?.driveFiles?.(b?.files, false, b?.links); if (b?.used !== undefined) setSpace(b.used, b.quota, b.parts, b.sub); reload(); }, { variant: 'neutral', icon: 'trash' });
      load(search.value.trim(), true);
    } catch (e) { fail(e); }
  }
  async function restore(ids) {
    try { const r = await api('node.restore', { ids }); window.SavOffice?.driveFiles?.(r.files, false, r.links); setSpace(r.used, r.quota, r.parts, r.sub); sel.clear(); did(t('restored', { n: ids.length }), async () => { const b = await api('node.trash', { ids }); window.SavOffice?.driveFiles?.(b?.files, true); load('', true); }, { icon: 'rotate-ccw' }); load('', true); } catch (e) { fail(e); }
  }
  async function destroy(ids) {
    if (!(await confirm(t('delete_forever'), t('delete_forever_t', { n: ids.length }), t('delete_forever')))) return;
    try { const r = await api('node.delete', { ids }); setSpace(r.used, r.quota, r.parts, r.sub); sel.clear(); did(t('h_deleted', { n: ids.length }), null, { variant: 'neutral', icon: 'trash-2' }); load('', true); } catch (e) { fail(e); }
  }
  async function emptyTrash() {
    if (!(await confirm(t('empty_trash'), t('empty_trash_t'), t('empty_trash')))) return;
    try { const r = await api('trash.empty', {}); setSpace(r.used, r.quota, r.parts, r.sub); load('', true); } catch (e) { fail(e); }
  }

  /** Where to move: the tree of the folders, the ones being moved (and what is inside them) cannot be chosen. */
  async function moveDialog(ids) {
    let folders, mine = true;
    const others = data.items.filter((x) => ids.includes(x.id) && !can(x, 'owner'));
    try { const r = await api('drive.folders', undefined, others.length ? { in: others[0].id } : {}); folders = r.folders; mine = r.mine; } catch (e) { return fail(e); }
    const kids = {}, moving = new Set(ids);
    for (const f of folders) (kids[f.parent || ''] ||= []).push(f);
    let target = null;
    const list = h('sav-menu.mtree', { label: t('move_to'), selectable: true });
    const add = (parent, depth, blocked) => {
      for (const f of (kids[parent] || []).sort((a, b) => a.name.localeCompare(b.name, getLang(), { numeric: true }))) {
        const no = blocked || moving.has(f.id) || f.can === false;
        list.append(h('sav-menu-item', { value: f.id, disabled: no || null, style: `padding-left:${0.4 + depth * 1.1}rem` }, h('span', { slot: 'prefix', class: 'mfi', style: `--fc:${f.color || '#5f7d95'}` }, icon('folder')), f.name));
        add(f.id, depth + 1, no);
      }
    };
    if (mine) list.append(h('sav-menu-item', { value: '' }, icon('hard-drive', { slot: 'prefix' }), t('my_drive')));
    add('', mine ? 1 : 0, false);
    const mark = () => list.querySelectorAll('sav-menu-item').forEach((m) => m.toggleAttribute('current', m.getAttribute('value') === (target || '')));
    list.addEventListener('sav-select', (e) => { target = e.detail.value || null; mark(); });
    mark(); // where they go if nothing is chosen
    dialog({ title: ids.length === 1 ? t('move_1') : t('move_n', { n: ids.length }), width: '28rem', body: h('div.mbox', list), actions: [{ label: t('cancel') }, { label: t('move_here'), primary: true, run: () => move(ids, target) }] });
  }

  /**
   * «Extract to…»: where (every folder this person can add to; the folder of the ZIP at the start) and how: in a folder
   * named as the ZIP (the default) or straight into the folder chosen.
   */
  async function unzipDialog(list) {
    let folders, mine = true;
    try { const r = await api('drive.folders'); folders = r.folders; mine = r.mine; } catch (e) { return fail(e); }
    const kids = {};
    for (const f of folders) (kids[f.parent || ''] ||= []).push(f);
    const first = list[0], start = first.parent ? first.parent.id || null : here();
    let target = folders.some((f) => f.id === start) ? start : null;
    const tree = h('sav-menu.mtree', { label: t('unzip_where'), selectable: true });
    const mark = () => tree.querySelectorAll('sav-menu-item').forEach((m) => m.toggleAttribute('current', m.getAttribute('value') === (target || '')));
    const add = (parent, depth) => {
      for (const f of (kids[parent] || []).sort((a, b) => a.name.localeCompare(b.name, getLang(), { numeric: true }))) {
        tree.append(h('sav-menu-item', { value: f.id, disabled: f.can === false || null, style: `padding-left:${0.4 + depth * 1.1}rem` }, h('span', { slot: 'prefix', class: 'mfi', style: `--fc:${f.color || '#5f7d95'}` }, icon('folder')), f.name));
        add(f.id, depth + 1);
      }
    };
    if (mine) tree.append(h('sav-menu-item', { value: '' }, icon('hard-drive', { slot: 'prefix' }), t('my_drive')));
    add('', mine ? 1 : 0);
    tree.addEventListener('sav-select', (e) => { target = e.detail.value || null; mark(); });
    mark();
    requestAnimationFrame(() => tree.querySelector('sav-menu-item[current]')?.scrollIntoView({ block: 'nearest' }));
    const one = list.length === 1, name = zipBase(first);
    // what: all the ZIP, or only the files and folders ticked in its list (node.archive: what the preview shows)
    let tree2 = null;
    const pick = h('div.zpick', { hidden: true });
    const what = one ? h('sav-radio-group', { label: t('unzip_what'), value: 'all' }, h('sav-radio', { value: 'all' }, t('unzip_all')), h('sav-radio', { value: 'some' }, t('unzip_some'))) : null;
    what?.addEventListener('change', async () => {
      pick.hidden = what.value !== 'some';
      if (what.value !== 'some' || tree2) return;
      tree2 = {};
      put(pick, h('div.zwait', h('sav-spinner')));
      try {
        const a = (await api('node.archive', undefined, { id: first.id })).archive;
        if (a.format !== 'zip' || a.unsupported || !a.entries?.length) return put(pick, h('small.muted', t(a.entries?.length ? 'err_zip_bad' : 'err_zip_empty')));
        put(pick, zipPicker(a, tree2), a.truncated ? h('small.muted.zmore', t('unzip_first', { n: a.entries.length })) : null);
      } catch (e) { put(pick, h('small.muted', errText(e))); }
    });
    const how = h('sav-radio-group', { label: t('unzip_how'), value: 'folder' },
      h('sav-radio', { value: 'folder' }, h('b', one ? t('unzip_in_folder', { name }) : t('unzip_in_folders')), h('br'), h('small.muted', t(one ? 'unzip_in_folder_t' : 'unzip_in_folders_t'))),
      h('sav-radio', { value: 'here' }, h('b', t('unzip_direct')), h('br'), h('small.muted', t('unzip_direct_t'))));
    dialog({ title: one ? t('unzip_title', { name: first.name }) : t('unzip_title_n', { n: list.length }), width: '32rem', body: h('div.form', what, pick, h('div.zlabel', t('unzip_where')), h('div.mbox.zwhere', tree), how),
      actions: [{ label: t('cancel') }, { label: t('unzip_go'), primary: true, run: () => {
        const only = what?.value === 'some' ? tree2?.chosen?.() || [] : null;
        if (only && !only.length) { toast(t('unzip_pick_none'), 'warning'); return false; }
        unzipFiles(list, { to: target, into: how.value === 'here' ? 'here' : 'folder', ...(only ? { only } : {}) });
      } }] });
  }

  /**
   * The list of a ZIP with a box on each file and folder (folders open and close; ticking one takes all it holds).
   * state.chosen(): the paths ticked, without those inside a folder ticked.
   */
  function zipPicker(a, state) {
    const top = { kids: new Map() };
    for (const e of a.entries) {
      const parts = e.path.split('/').filter(Boolean);
      let n = top, path = '';
      parts.forEach((p, i) => {
        path = path ? path + '/' + p : p;
        if (!n.kids.has(p)) n.kids.set(p, { name: p, path, dir: i < parts.length - 1 || e.dir, size: 0, kids: new Map() });
        n = n.kids.get(p);
        if (i === parts.length - 1 && !e.dir) n.size = e.size;
      });
    }
    const boxes = [];
    const row = (n, depth) => {
      const box = h('sav-checkbox', { size: 'sm' }, h('span.zname', icon(n.dir ? 'folder' : kindOf({ name: n.name, mime: '' }).ic), ' ', n.name), n.dir ? null : h('small.muted', ' · ' + bytes(n.size)));
      box._n = n;
      boxes.push(box);
      const kids = n.dir ? h('div.zkids', { hidden: depth > 0 || null }) : null;
      const open = n.dir ? iconBtn(depth > 0 ? 'chevron-right' : 'chevron-down', t('unzip_inside'), (btn2) => { kids.hidden = !kids.hidden; btn2.setAttribute('icon', kids.hidden ? 'chevron-right' : 'chevron-down'); }) : h('span.zsp');
      if (n.dir) {
        // a folder ticked takes everything inside it: its boxes show it and wait
        box.addEventListener('change', () => kids.querySelectorAll('sav-checkbox').forEach((c) => { c.checked = box.checked; c.disabled = box.checked; }));
        for (const k of sorted2(n)) kids.append(row(k, depth + 1));
      }
      return h('div.zitem', h('div.zrow', { style: `padding-left:${depth * 1.1}rem` }, open, box), kids);
    };
    const sorted2 = (n) => [...n.kids.values()].sort((x, y) => (y.dir - x.dir) || x.name.localeCompare(y.name, getLang(), { numeric: true }));
    const list = h('div.zlist', sorted2(top).map((k) => row(k, 0)));
    state.chosen = () => boxes.filter((b) => b.checked && !b.disabled).map((b) => b._n.path);
    return list;
  }

  function colorDialog(x) {
    const was = x.color || '', mine = was && !FOLDER_COLORS.includes(was);
    const pick = async (c) => { d.hide(); try { await api('node.color', { ids: [x.id], color: c }); did(t('h_color', { name: x.name }), async () => { await api('node.color', { ids: [x.id], color: was }); reload(); }, { icon: 'palette' }); reload(); } catch (e) { fail(e); } };
    const grid = h('div.swatches', FOLDER_COLORS.map((c) => h('button.swatch', { type: 'button', style: `--fc:${c || '#5f7d95'}`, 'aria-label': c || t('color_default'), 'aria-pressed': String(was === c), onclick: () => pick(c) }, icon('folder'))));
    // any other colour: the picker of SavComponents; the folder next to it shows it before it is given
    const any = h('sav-color-picker', { label: t('other_color'), 'sheet-on-mobile': true, picker: 'custom', value: was || FOLDER_COLORS[1] }), show = h('span.swatch', { 'aria-hidden': 'true' }, icon('folder'));
    const look = () => { const v = String(any.value || '').toLowerCase(), ok = /^#[0-9a-f]{6}$/.test(v); if (ok) show.style.setProperty('--fc', v); use.disabled = !ok || v === was; return v; };
    const use = btn(t('color_use'), { icon: 'check', onclick: () => pick(look()) });
    for (const e of ['input', 'change']) any.addEventListener(e, look);
    const d = dialog({ title: t('color'), width: '22rem', body: h('div.form', grid, h('div.anyc' + (mine ? '.on' : ''), show, any, use)), actions: [{ label: t('close') }] });
    look();
  }

  /**
   * People and levels of a file or folder (only its owner): who has a level here, and who gets one from a folder above.
   * Changing the level of somebody who gets it from above (also to "No access") makes an exception here, for this and
   * everything inside; "As above" takes the exception away.
   */
  function peopleDialog(x) {
    const box = h('div.pbox');
    // the permissions of SavOffice (../../assets/savoffice/levels.js): each option with its icon and what it allows
    // Add only is for folders (a file has nothing to add to)
    const L = shareLevels(Object.fromEntries(ROLES.filter((r) => r !== 'add' || x.kind === 'folder').map((r) => [r, r])), { folder: x.kind === 'folder' });
    // «As above» only where a folder above gives a level, saying which and from where; «No access» always
    const extra = (above) => [...(above ? [['~', t('lv_inherit') + ' · ' + L.name(above.role), t('lv_inherit_t', { role: L.name(above.role), name: above.name })]] : []), ['none', t('lv_none'), L.text('none')]];
    const roleSel = (value, onpick, above, size = 'sm') => L.select(value === '' ? '~' : value, (v) => onpick(v === '~' ? '' : v), { size, class: 'lvsel', 'aria-label': t('level') }, extra(above));
    // w: {starts, ends} of a level on a schedule (from the form that adds a person, or the one given back by «Undo»)
    const set = async (email, role, notify = false, before, w = {}) => {
      try {
        const r = await api('people.set', { id: x.id, email, role, notify, ...w });
        drawPeople(r.people);
        // what it was before comes back with «Undo» (also from Recent actions)
        if (before !== undefined) did(role === null ? t('h_people_off', { who: email, name: x.name }) : t('h_people', { who: email, level: L.name(role), name: x.name }),
          async () => { const b = await api('people.set', { id: x.id, email, role: before, notify: false }); if (box.isConnected) drawPeople(b.people); reload(); }, { icon: 'user-plus' });
        reload();
        return true;
      } catch (e) { fail(e); }
    };
    // «People»: the email, the permission and «Share», the email to the person (or not) and the schedule, as in every app
    const form = L.people(async (v) => {
      const done = await set(v.email, v.role, v.notify, null, { starts: v.starts, ends: v.ends });
      if (done) toast(L.added(v), 'success');
      return done;
    }, { select: roleSel('read', () => {}, null, 'md') }); // the height of the email field next to it
    // who waits for the start of their level (p.plan): another level, or they no longer get it
    const setPlan = async (p, role) => {
      try {
        const r = await api('people.set', { id: x.id, plan: p.plan, role });
        drawPeople(r.people);
        const soon = (iso) => (iso && new Date(iso) > new Date() ? iso : '');
        // who had it until an end now past: nothing to give back
        if (role === null && !p.expired) did(t('h_people_off', { who: p.email, name: x.name }), async () => {
          const b = await api('people.set', { id: x.id, email: p.email, role: p.role, notify: p.notify, starts: soon(p.starts), ends: soon(p.ends) });
          if (box.isConnected) drawPeople(b.people);
          reload();
        }, { icon: 'user-plus' });
      } catch (e) { fail(e); }
    };
    // when a level starts and ends
    const span = (p) => (p.here && p.role !== 'none' ? L.window(p, async (w) => {
      try { const r = await api('people.window', { id: x.id, ...(p.plan ? { plan: p.plan } : { email: p.email }), ...w }); drawPeople(r.people); reload(); toast(t('settings_saved'), 'success'); } catch (e) { fail(e); throw e; }
    }) : null);
    const drawPeople = (people) => {
      const rows = people.map((p) => {
        if (p.plan) {
          return h('div.prow2', face(p.name || p.email, null, 34), h('div.pwho', h('b', p.name || p.email, L.waiting(p)), p.name ? h('small', p.email) : null, span(p)),
            L.select(p.role, (v) => setPlan(p, v), { size: 'sm', class: 'lvsel', 'aria-label': t('level') }),
            iconBtn('x', t('people_remove'), async () => {
              if (!(await confirm(t('people_remove'), t(x.kind === 'folder' ? 'people_remove_folder_t' : 'people_remove_t', { who: p.name || p.email, name: x.name }), t('people_remove')))) return;
              setPlan(p, null);
            }));
        }
        // set here: what it falls back to without it (a folder above, or nothing); from above: that level, «As above»
        const above = p.here ? p.above : { role: p.role, name: p.from?.name || '' };
        const before = p.here ? p.role : null;
        const off = p.here ? iconBtn(p.above ? 'rotate-ccw' : 'x', p.above ? t('people_back', { role: L.name(p.above.role), name: p.above.name }) : t('people_remove'), async () => {
          // taking a person off is asked first (going back to the level of the folder above is not: they keep access)
          if (!p.above && !(await confirm(t('people_remove'), t(x.kind === 'folder' ? 'people_remove_folder_t' : 'people_remove_t', { who: p.name || p.email, name: x.name }), t('people_remove')))) return;
          set(p.email, null, false, before);
        }) : null;
        return h('div.prow2', face(p.name || p.email, null, 34), h('div.pwho', h('b', p.name || p.email), p.name ? h('small', p.email) : null,
          h('small.muted', p.here ? (p.above ? t('people_here_above', { role: L.name(p.above.role), name: p.above.name }) : t('people_here')) : t('people_from', { name: p.from?.name || '' })), span(p)),
          roleSel(p.here ? p.role : '', (v) => set(p.email, v === '' ? null : v, false, before, p.ends && new Date(p.ends) > new Date() && v !== 'none' ? { ends: p.ends } : {}), above), off);
      });
      put(box, h('p.muted.small', t(x.kind === 'folder' ? 'people_folder_t' : 'people_file_t')), form.el,
        rows.length ? h('div.plist2', rows) : h('p.muted', t('people_none')), L.help());
    };
    dialog({ title: L.title(x.name, x.people || x.peopleUp ? 1 : 0), width: '38rem', body: box, actions: [{ label: t('done') }] }); // «Done» outline: «Share» is the one solid
    put(box, skeleton('panel'));
    api('people.get', undefined, { id: x.id }).then((r) => drawPeople(r.people)).catch(fail);
  }

  /** Comments on a file or folder: everyone who can read sees them; from "comment" up they can write. */
  function commentsDialog(x) {
    const list = h('div.clist'), text = h('sav-textarea', { placeholder: t('comment_ph'), rows: 2, maxlength: 4000, 'aria-label': t('comment_ph') });
    const loadC = async () => {
      try {
        const r = await api('comment.list', undefined, { id: x.id });
        put(list, r.comments.length ? r.comments.map((c) => h('div.cm', face(c.by || '?', null, 30), h('div.cmb', h('div.cmh', h('b', c.by || t('someone')), h('small.muted', when(c.at)), h('span.grow'),
          c.canDelete ? iconBtn('trash', t('delete'), async () => { await api('comment.delete', { id: c.id }); loadC(); }) : null), h('p', c.body)))) : h('p.muted', t('no_comments')));
        text.hidden = sendB.hidden = (LV[r.role] || 0) < LV.comment;
      } catch (e) { fail(e); }
    };
    const sendB = btn(t('comment_send'), { icon: 'send', variant: 'primary', appearance: 'solid', size: 'sm', onclick: async () => { const v = String(text.value || '').trim(); if (!v) return; await api('comment.add', { id: x.id, body: v }); text.value = ''; loadC(); } });
    dialog({ title: t('comments') + ': ' + x.name, width: '32rem', body: h('div.form', list, text, h('div.prow', h('span.grow'), sendB)), actions: [{ label: t('close') }] });
    put(list, skeleton('rows', { n: 3, head: false }));
    loadC();
  }

  function shareDialog(x) {
    const link = (tok) => new URL(`?s=${tok}`, location.href.split('#')[0]).href;
    const fo = x.kind === 'folder', tf = (k) => t(fo && has(k + '_f') ? k + '_f' : k); // a folder: its own words where they differ
    const pad = (n) => String(n).padStart(2, '0');
    const localInput = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    const box = h('div.form');
    const DEFAULT_REL = { mode: 'none', at: null, released: false, open: true, desc: '', show: { name: true, desc: true, size: false, type: false, time: true } };

    const drawShare = (tok, rel) => {
      const sw = h('sav-switch', { checked: !!tok || null }, tf('share_on'));
      sw.addEventListener('change', async () => { try { const on = sw.checked; const r = await api('node.share', { id: x.id, on }); x.shared = !!r.token; x.linkAdd = !!r.add; drawShare(r.token, r.release); did(t(on ? 'h_link_on' : 'h_link_off', { name: x.name }), on ? async () => { await api('node.share', { id: x.id, on: false }); x.shared = false; if (box.isConnected) drawShare(null); reload(); } : null, { icon: 'link' }); reload(); } catch (e) { fail(e); sw.checked = !sw.checked; } });
      // a folder: the link can also let people add (Add only), as the album links of SavPhotos
      const addSw = fo && tok ? h('sav-switch', { checked: x.linkAdd || null }, t('share_add')) : null;
      addSw?.addEventListener('change', async () => { try { const on = addSw.checked; const r = await api('node.share', { id: x.id, on: true, add: on }); x.linkAdd = !!r.add; did(t(on ? 'h_link_add_on' : 'h_link_add_off', { name: x.name }), async () => { const b = await api('node.share', { id: x.id, on: true, add: !on }); x.linkAdd = !!b.add; }); } catch (e) { addSw.checked = !addSw.checked; fail(e); } });
      put(box, h('p.muted', tf('share_text')), sw,
        addSw ? h('div', addSw, h('small.muted.addnote', t('share_add_t'))) : null,
        tok ? h('div.linkrow', h('code', link(tok)), btn(t('copy'), { icon: 'copy', size: 'sm', onclick: () => copyText(link(tok), t('link_copied')) })) : null,
        tok ? qrToggle(link(tok)) : null,
        tok ? embargo(tok, rel || DEFAULT_REL) : null);
    };

    /** The link as a QR code, to open it from a phone: shown on request, with its picture to download (SVG). */
    const qrToggle = (url) => {
      const area = h('div.qrbox', { hidden: true });
      const tg = btn(t('qr_show'), { icon: 'qr-code', size: 'sm', appearance: 'outline', variant: 'neutral', 'aria-expanded': 'false' });
      tg.addEventListener('click', () => {
        const open = area.hidden;
        if (open && !area.firstChild) {
          const svg = qrSvg(url), file = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
          put(area, h('div.qr', { html: svg, role: 'img', 'aria-label': t('qr_show') + ': ' + url }), h('div.stack', h('span.muted.small', t('qr_text')),
            h('sav-button', { icon: 'download', size: 'sm', appearance: 'outline', variant: 'neutral', href: file, download: `${(fo ? x.name : x.name.replace(/\.[^.]+$/, '')) || 'link'} - QR.svg` }, t('qr_download'))));
        }
        area.hidden = !open;
        tg.setAttribute('aria-expanded', String(open));
        tg.lastChild.textContent = t(open ? 'qr_hide' : 'qr_show');
      });
      return h('div.qrwrap', tg, area);
    };

    /** The scheduled release ("embargo") of the link: when it opens, by time or by hand, and what the link shows before then. */
    const embargo = (tok, rel) => {
      const locked = !!rel.released; // released by hand: the settings are frozen until the owner withdraws it ("Ritira")
      let mode = rel.mode;
      const seg = segmented(t('share_avail'), mode, [['none', '=' + t('share_now'), t('share_now')], ['time', '=' + t('share_time'), t('share_time')], ['manual', '=' + t('share_manual'), t('share_manual')]],
        (v) => { mode = v; if (v === 'time') show.time.checked = true; sync(); save(true); }, { show: true, class: 'shavail' }); // a time chosen: its countdown is shown too, unless unticked
      const at = h('sav-date-picker', { mode: 'datetime', 'time-zone': Intl.DateTimeFormat().resolvedOptions().timeZone, label: t('share_when'), value: localInput(rel.at ? new Date(rel.at) : new Date(Date.now() + 86400000)), 'sheet-on-mobile': true, size: 'sm' });
      const desc = h('sav-textarea', { label: t('share_desc'), placeholder: t('share_desc_ph'), rows: 2, maxlength: 2000, size: 'sm', value: rel.desc || '' });
      const cb = (k) => h('sav-checkbox', { checked: rel.show[k] || null, hidden: (fo && k === 'type') || null }, tf('share_show_' + k)); // a folder has no type
      const show = { name: cb('name'), desc: cb('desc'), size: cb('size'), type: cb('type'), time: cb('time') };
      const details = h('div.shbody', at, desc, h('fieldset.shshow', h('legend', t('share_show')), show.name, show.desc, show.size, show.type, show.time));
      // "Orario e conto alla rovescia" riguarda solo il rilascio a data/ora: in manuale non c'è nulla da mostrare
      const sync = () => { at.hidden = mode !== 'time'; show.time.hidden = mode !== 'time'; details.hidden = mode === 'none'; };
      // optional end of availability (any mode): after it the link closes again
      const untilOn = h('sav-switch', { size: 'sm', checked: rel.until ? true : null }, t('share_until'));
      const untilAt = h('sav-date-picker', { mode: 'datetime', 'time-zone': Intl.DateTimeFormat().resolvedOptions().timeZone, label: t('share_until_when'), value: localInput(rel.until ? new Date(rel.until) : new Date(Date.now() + 7 * 86400000)), 'sheet-on-mobile': true, size: 'sm', hidden: !rel.until });
      const untilRow = h('div.shuntil', untilOn, untilAt);
      // No «Apply»: every change is saved by itself (it was easy to forget), the text a moment after the typing stops
      let timer = 0, sent = '';
      const save = (now) => { clearTimeout(timer); timer = setTimeout(run, now ? 0 : 800); };
      const run = async () => {
        if (locked) return;
        try {
          const body = { id: x.id, mode, desc: String(desc.value || '').trim(), show: { name: show.name.checked, desc: show.desc.checked, size: show.size.checked, type: show.type.checked, time: show.time.checked } };
          if (mode === 'time') { const d = new Date(String(at.value || '')); if (!at.value || Number.isNaN(+d)) return; body.at = d.toISOString(); } // a time still being written: saved once it is whole
          if (untilOn.checked) { const du = new Date(String(untilAt.value || '')); if (!untilAt.value || Number.isNaN(+du)) return; body.until = du.toISOString(); }
          const key = JSON.stringify(body);
          if (key === sent) return;
          sent = key;
          const r = await api('node.share.config', body);
          rel = r.release;
          foot(true);
          load(search.value.trim(), true); // a new end can bring an expired link back (and its icon in the drive)
        } catch (e) { sent = ''; fail(e); }
      };
      for (const el of [at, untilAt]) for (const ev of ['change', 'sav-change']) el.addEventListener(ev, () => save(true));
      for (const el of Object.values(show)) el.addEventListener('change', () => save(true));
      untilOn.addEventListener('change', () => { untilAt.hidden = !untilOn.checked; save(true); });
      desc.addEventListener('input', () => save());
      desc.addEventListener('change', () => save(true));
      if (locked) for (const el of [seg, at, desc, show.name, show.desc, show.size, show.type, show.time, untilOn, untilAt]) el.setAttribute('disabled', '');
      // a moment that can be ahead (when() only says how long ago): the day and the time, written out
      const at2 = (iso) => new Date(iso).toLocaleString((document.documentElement.lang === 'it' ? 'it-IT' : 'en-GB'), { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
      // the buttons and the state under the settings, drawn again after each save
      const footBox = h('div.shfoot');
      const foot = (justSaved) => {
        // an end that is set and not reached yet can be brought forward to now, as "Release now" does for the start
        const endNow = rel.until && rel.state !== 'expired' && !locked
          ? btn(t('share_end_now'), { size: 'sm', icon: 'unlink', appearance: 'outline', variant: 'danger', onclick: async () => { try { clearTimeout(timer); const r = await api('node.share.end', { id: x.id }); toast(t('share_ended'), 'success'); drawShare(tok, r.release); load(search.value.trim(), true); } catch (e) { fail(e); } } })
          : null;
        const act = locked
          ? btn(t('share_withdraw'), { size: 'sm', icon: 'rotate-ccw', appearance: 'outline', variant: 'neutral', onclick: async () => { try { const r = await api('node.share.release', { id: x.id, on: false }); toast(t('share_withdrawn'), 'success'); drawShare(tok, r.release); } catch (e) { fail(e); } } })
          : rel.mode !== 'none' && !rel.open
            ? btn(t('share_release_now'), { size: 'sm', icon: 'zap', appearance: 'outline', variant: 'primary', onclick: async () => { try { clearTimeout(timer); await run(); const r = await api('node.share.release', { id: x.id }); toast(t('share_applied'), 'success'); drawShare(tok, r.release); } catch (e) { fail(e); } } })
            : null;
        const status = rel.state === 'expired' ? t('share_ended_at', { date: at2(rel.until) }) : locked ? t('share_locked_note') : rel.mode === 'none' ? (rel.until ? t('share_ends_at', { date: at2(rel.until) }) : '') : rel.open ? t('share_is_open') + (rel.until ? ' · ' + t('share_ends_at', { date: at2(rel.until) }) : '') : rel.mode === 'time' && rel.at ? t('share_opens_at', { date: at2(rel.at) }) : t('share_waiting');
        put(footBox, act || endNow ? h('div.shactions', act, endNow) : null,
          status ? h('small.muted' + (rel.state === 'expired' ? '.shended' : locked ? '.shlock' : '.shstatus'), status) : null,
          locked ? null : h('small.muted.shsaved' + (justSaved ? '.on' : ''), icon('check'), t(justSaved ? 'share_saved' : 'share_autosave')));
      };
      sync();
      foot(false);
      return h('div.embargo', h('hr.shsep'), h('p.muted.small', tf('share_emb_note')), seg, details, untilRow, footBox);
    };

    dialog({ title: t(x.shared ? 'link_manage' : 'share_link') + ': ' + x.name, width: '32rem', body: box, actions: [{ label: t('done'), primary: true }] });
    if (x.shared) api('node.share', { id: x.id, on: true }).then((r) => { x.linkAdd = !!r.add; drawShare(r.token, r.release); }).catch(fail); else drawShare(null);
  }

  /** A file in the preview window (../../assets/savoffice/preview.js); the arrows go to the files next to it. */
  /** The menu of a file under its preview: what the bar of the preview does not show already (open, edit, download, the trash), nor the preview itself. */
  function inPreview(f) {
    const shown = new Set([t('preview'), t('pdf_open'), t('edit_image'), t('edit_video'), t('unzip', { name: zipBase(f) }), t('unzip_to'), t('download'), t('to_trash'), t('details')]);
    if (f.app || editorOf(f.name)) shown.add(t('open_in', { app: NAMES[f.app || editorOf(f.name)] }));
    return tidy(menuOf(f).map((v) => (Array.isArray(v) && shown.has(v[1]) ? null : v)));
  }
  function preview(x) {
    const files = sorted(data.items).filter((y) => y.kind === 'file'), i = files.findIndex((y) => y.id === x.id), live = where !== 'trash';
    const appFor = (f) => f.app || editorOf(f.name), pdf = (f) => !appFor(f) && live && ext(f.name) === 'pdf'; // an .xlsx, a .docx… too: edited in its app
    const d = viewer = KIT.open({
      files: i < 0 ? [x] : files, index: i, source: SOURCE,
      onclose: () => { if (viewer === d) viewer = null; },
      onshow: (f) => {
        opened(f);
        // opened without a cover (uploaded before, or from another app): made now from one frame, for its card
        if (kindOf(f).k === 'video' && can(f, 'write')) thumbFor(f.id, f.updated).catch(() => videoCover(fileUrl(f.id, true)).then((b) => b && sendCover(f.id, b))).catch(() => {});
      },
      // a HEIC or TIFF decoded here: its small picture is made too, for its card
      decoded: (f, blob) => { if (can(f, 'write')) thumbFor(f.id, f.updated).catch(() => decodeJpeg(blob, f.mime, f.name, 480, 0.8).then((b) => sendCover(f.id, b))).catch(() => {}); },
      info: (f, d) => [h('small.muted', `${bytes(f.size)} · ${t('modified')} ${when(f.updated)}`), h('span.grow'),
        appFor(f) && live ? primary(t('open_in', { app: NAMES[appFor(f)] }), { size: 'sm', icon: 'external-link', onclick: () => openApp(f) }) : null,
        pdf(f) ? primary(t('pdf_open'), { size: 'sm', icon: 'external-link', onclick: () => openPdf(f) }) : null,
        live && canEditMedia(f) ? btn(h('span.lbl', t('edit_media')), { size: 'sm', icon: 'sliders-horizontal', label: t(kindOf(f).k === 'video' ? 'edit_video' : 'edit_image'), onclick: () => editMedia(f, d) }) : null,
        live && isZip(f) && can(f, 'read') ? btn(h('span.lbl', t('unzip_short')), { size: 'sm', icon: 'file-archive', label: t('unzip', { name: zipBase(f) }), title: t('unzip', { name: zipBase(f) }), onclick: () => { d.hide(); unzipFiles([f]); } }) : null,
        live && isZip(f) && can(f, 'read') ? btn(h('span.lbl', t('unzip_to')), { size: 'sm', icon: 'folder-output', label: t('unzip_to'), onclick: () => { d.hide(); unzipDialog([f]); } }) : null,
        // as in the viewer of SavPhotos: on phones only their icons (the words in their tooltips)
        btn(h('span.lbl', t('download')), { size: 'sm', icon: 'download', label: t('download'), title: t('download'), onclick: () => download(f) }),
        can(f, 'delete') && live ? btn(h('span.lbl', t('to_trash')), { size: 'sm', icon: 'trash', variant: 'danger', appearance: 'outline', label: t('to_trash'), title: t('to_trash'), onclick: () => { d.hide(); trash([f.id]); } }) : null,
        live ? drop(h('sav-button', { icon: 'ellipsis-vertical', label: t('more'), appearance: 'outline', variant: 'neutral', square: true, size: 'sm' }), () => inPreview(f), { placement: 'top-end', label: f.name }) : null],
      menu: (f, d) => [appFor(f) && live ? ['external-link', t('open_in', { app: NAMES[appFor(f)] }), () => openApp(f)] : null, pdf(f) ? ['external-link', t('pdf_open'), () => openPdf(f)] : null,
        live && can(f, 'read') && convertible(f) ? ['arrow-right-left', t('cv_with'), () => convertWith([f])] : null, live && can(f, 'read') && compressible(f) ? ['shrink', t('cp_with'), () => compressWith([f])] : null, live ? chatsItem([f]) : null, ...(live && isZip(f) && can(f, 'read') ? [['file-archive', t('unzip', { name: zipBase(f) }), () => { d.hide(); unzipFiles([f]); }], ['folder-output', t('unzip_to'), () => { d.hide(); unzipDialog([f]); }]] : []), ['download', t('download'), () => download(f)], 'nav',
        can(f, 'write') && !f.special ? ['file-clock', t('versions'), () => { d.hide(); versions(f); }] : null,
        ...(can(f, 'delete') && live ? ['-', ['trash', t('to_trash'), () => { d.hide(); trash([f.id]); }, { danger: true }]] : []), '-', ['x', t('close'), () => d.hide()]],
    });
  }

  await load(q);
  const asked = first && alive ? data.items.find((x) => x.id === first) : null;
  if (asked) { if (asked.kind === 'folder') go('#/f/' + asked.id); else preview(asked); }
  // Recent stays current: files opened or changed in another tab (at once), in another app or device (every 15 s while it
  // is on show, and when you come back to the tab). Not while a window or a menu is open over it, nor with files chosen
  let liveT = 0;
  const recentAgain = (soon = 0) => {
    if (where !== 'recent' || q) return;
    clearTimeout(liveT);
    liveT = setTimeout(() => { if (alive && !document.hidden && !sel.size && !document.querySelector('sav-dialog[open], .ctxm, sav-dropdown[open]')) load('', true); }, soon);
  };
  const stopTabs = onOtherTab(() => recentAgain(1200));
  const onBack = () => { if (!document.hidden) recentAgain(); };
  addEventListener('visibilitychange', onBack); addEventListener('focus', onBack);
  const liveIv = setInterval(() => { if (!document.hidden) recentAgain(); }, 15000);
  return () => { alive = false; scrolls.leave(pageHash); stopDrop?.(); removeEventListener('savoffice-home', onHome); clearTimeout(liveT); clearInterval(liveIv); stopTabs(); removeEventListener('visibilitychange', onBack); removeEventListener('focus', onBack); afterUpload = null; afterUnzip = null; spaceBox = null; removeEventListener('keydown', onKey); removeEventListener('paste', onPaste); removeEventListener('copy', onCopy); removeEventListener('cut', onCopy); page.removeEventListener('contextmenu', onMenu); document.querySelector('.ctxm')?.remove(); };
}
