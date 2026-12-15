/**
 * The files to make smaller: where they come from (the device, a folder, SavDrive, dragged onto the page, the files of
 * the system for the installed app) and the list of the page of the compressor (S.queue, event cp-queue).
 *
 *   job = {id, file, name, size, from, kind, level, state, progress, stage, result: {blob, ext, name, kept, why}, error,
 *          ms, driveId, saved: {download, drive}}
 *     level: original | high | medium | low (the one chosen for all, then for the file)
 *     state: ready | unsupported | waiting | running | done | error | cancelled
 */
import { toast } from './ui.js';
import { t } from './i18n.js';
import { S } from './store.js';
import { prefs } from './account.js';
import { ACCEPT, FORMATS, LEVELS, formatOf, kindOf } from './formats.js';

/** Files of the systems nobody chose, and their folders: left out without being counted. */
const JUNK = /^(\.DS_Store|Thumbs\.db|desktop\.ini|\._.*|\.localized)$/i, JUNK_DIR = /(^|\/)(__MACOSX|\.Spotlight-V100|\.Trashes|\.fseventsd)(\/|$)/;
const MAX_QUEUE = 300;
let seq = 0;

/** The level a new file gets: the one chosen last for all the files (medium the first time). */
export const defaultLevel = () => (LEVELS.includes(prefs().level) ? prefs().level : 'medium');

export const changed = () => dispatchEvent(new CustomEvent('cp-queue'));

/** Files into the list of the compressor (and its page on screen). */
export function enqueue(files, { open = true, level = '' } = {}) {
  const list = [...files].filter((f) => f && !JUNK.test(f.name || ''));
  if (!list.length) return [];
  const room = MAX_QUEUE - S.queue.length;
  if (room <= 0) { toast(t('q_full', { n: MAX_QUEUE }), 'warning'); return []; }
  if (list.length > room) toast(t('q_full', { n: MAX_QUEUE }), 'warning');
  const jobs = list.slice(0, room).map((file) => {
    const from = formatOf(file), ok = !!FORMATS[from];
    return { id: 'j' + ++seq, file, name: file.name || 'file', size: file.size, from, kind: kindOf(from), level: LEVELS.includes(level) ? level : defaultLevel(), state: ok ? 'ready' : 'unsupported', progress: 0, stage: '', result: null, error: null };
  });
  S.queue.push(...jobs);
  const bad = jobs.filter((j) => j.state === 'unsupported').length;
  if (bad === jobs.length) toast(t('err_unsupported_all'), 'danger');
  changed();
  if (open && location.hash !== '#/' && location.hash !== '' && location.hash !== '#') location.hash = '#/';
  return jobs;
}

const picker = (o) => new Promise((res) => {
  const i = Object.assign(document.createElement('input'), { type: 'file', multiple: true, ...o });
  i.style.display = 'none';
  i.addEventListener('change', () => { res([...(i.files || [])]); i.remove(); }, { once: true });
  i.addEventListener('cancel', () => { res([]); i.remove(); }, { once: true });
  document.body.append(i);
  i.click();
});
/** Files of the device. */
export async function pickDevice() { enqueue(await picker({ accept: ACCEPT })); }
/** A whole folder: what it holds that can be made smaller (the rest is left out, quietly). */
export async function pickFolder() {
  const all = (await picker({ webkitdirectory: true })).filter((f) => !JUNK_DIR.test(f.webkitRelativePath || ''));
  const ok = all.filter((f) => FORMATS[formatOf(f)]);
  if (all.length && !ok.length) { toast(t('err_unsupported_all'), 'danger'); return; }
  enqueue(ok);
  if (all.length > ok.length) toast(t('q_left_out', { n: all.length - ok.length }), 'neutral');
}
/**
 * Several files of SavDrive sent here by «Compress with SavCompresser» (SavDrive, SavPhotos: SavOffice.compressDrive opens
 * ?drive=<id>,<id>…; one file comes as ?savdrive=<id>, through SavOffice.fromDrive). Each is read from SavDrive (same site:
 * its cookie goes with it) and given to `consumer` as the system gives files opened from the device.
 */
export async function fromDriveIds(consumer) {
  const u = new URL(location.href);
  if (!u.searchParams.has('drive')) return;
  const ids = [...new Set((u.searchParams.get('drive') || '').split(',').filter((x) => /^[A-Za-z0-9]{16}$/.test(x)))].slice(0, 100);
  u.searchParams.delete('drive');
  history.replaceState(history.state, '', u.pathname + u.search + u.hash); // a reload does not take them twice
  if (!ids.length) return;
  // the card of SavOffice at the top of the page: which file is coming and how much of it has arrived (big videos take a while)
  const panel = window.SavOffice?.loadPanel?.();
  const files = [];
  let bad = 0;
  for (const [index, id] of ids.entries()) {
    try {
      panel?.set({ index, count: ids.length, name: '', got: 0, total: 0 });
      const r = await fetch('../savdrive/api/?r=file.get&open=1&id=' + id, { credentials: 'same-origin', cache: 'no-store' });
      if (!r.ok) throw new Error('drive');
      const name = decodeURIComponent((/filename\*=UTF-8''([^;]+)/.exec(r.headers.get('Content-Disposition') || '') || [])[1] || 'file');
      panel?.set({ name });
      const blob = window.SavOffice?.readBody ? await window.SavOffice.readBody(r, (got, total) => panel?.set({ got, total })) : await r.blob();
      const f = new File([blob], name, { type: r.headers.get('Content-Type') || '' });
      files.push({ kind: 'file', name, getFile: async () => f });
    } catch { bad++; }
  }
  panel?.close();
  if (bad) toast(t('drive_missing', { n: bad }), files.length ? 'warning' : 'danger');
  if (files.length) consumer({ files });
}

/** Files of SavDrive, chosen in its window (the one of every app of SavOffice). */
export async function pickDrive() {
  if (!S.user) { window.SavOffice?.guest?.need?.(t('open_drive')); return; }
  const S2 = window.SavOffice;
  if (!S2?.pickDrive) { toast(t('err_no_drive'), 'warning'); return; }
  const ext = [...new Set(Object.values(FORMATS).flatMap((f) => f.ext))];
  const files = await S2.pickDrive({ kind: 'any', ext, multiple: true, title: t('open_drive') }).catch(() => []);
  enqueue(files || []);
}

/** Every file of what was dropped, folders walked (webkitGetAsEntry). */
export async function droppedFiles(dt) {
  const items = [...(dt?.items || [])].map((i) => i.webkitGetAsEntry?.()).filter(Boolean);
  if (!items.length) return [...(dt?.files || [])];
  const out = [];
  const walk = async (e, path) => {
    if (out.length >= MAX_QUEUE * 2) return;
    if (e.isFile) { const f = await new Promise((r) => e.file(r, () => r(null))); if (f && !JUNK_DIR.test(path)) out.push(f); return; }
    if (!e.isDirectory || JUNK_DIR.test(path + e.name)) return;
    const reader = e.createReader();
    for (;;) {
      const batch = await new Promise((r) => reader.readEntries(r, () => r([])));
      if (!batch.length) break;
      for (const x of batch) await walk(x, path + e.name + '/');
    }
  };
  for (const e of items) await walk(e, '');
  return out;
}

/** A file to the device: an <a download> (the installed app and the browsers save it in their usual place). */
export function download(blob, name) {
  const url = URL.createObjectURL(blob), a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/** The name of a result: «name (compressed).ext», with the extension of its format. */
export const resultName = (job, ext) => t('name_small', { name: String(job.name).replace(/\.[^.]+$/, '') }) + '.' + ext;
