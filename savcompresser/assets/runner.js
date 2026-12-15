/**
 * SavCompresser — the compressions of the list (S.queue), one at a time, in the order of the list. They go on while the
 * person moves around the app (the list lives in S); the page only draws them (events cp-queue for the whole list,
 * cp-job for one row: {detail: job}).
 *
 *   start(jobs)       the jobs given (ready, failed or stopped ones) are compressed, after those already waiting
 *   stop(job)         stops a job (videos and sounds: the worker of ffmpeg is closed; the others are left to end, unseen)
 *   busy()            whether something runs or waits
 *   keep(job, where)  a result kept again: 'download' or 'drive' (the buttons of a row)
 *
 * A result that is not smaller than the file it came from (by 1% at least) is not kept: the job ends with the original file
 * (result.kept = true, and why: 'not_smaller', 'no_lossless'), which is never downloaded or saved again by itself.
 * Where the results go is chosen in the page (prefs.dest: download | drive | both). Each compression that ends is
 * remembered in the history of the account (cp.job.add), with its file in SavDrive when it went there. Without an account
 * (a guest) the results are only downloaded and nothing is remembered.
 */
import { toast } from './ui.js';
import { t } from './i18n.js';
import { S, api, setCounts } from './store.js';
import { prefs } from './account.js';
import { download, resultName, changed } from './files.js';
import { FORMATS } from './formats.js';
import { saveToDrive } from './upload.js';

let running = false;
/** Where the results go (prefs.dest); a guest only downloads. */
const where = () => (S.user ? prefs().dest || 'download' : 'download');
const tick = (job) => dispatchEvent(new CustomEvent('cp-job', { detail: job }));
export const busy = () => S.queue.some((j) => j.state === 'running' || j.state === 'waiting');

export function start(jobs) {
  let n = 0;
  for (const j of jobs) if (['ready', 'error', 'cancelled', 'done'].includes(j.state)) { j.state = 'waiting'; j.progress = 0; j.error = null; j.stage = ''; n++; }
  changed();
  if (n) pump();
}

export async function stop(job) {
  if (job.state === 'waiting') { job.state = 'cancelled'; tick(job); changed(); return; }
  if (job.state !== 'running') return;
  job.ctrl?.abort();
  if (['video', 'audio', 'gif'].includes(FORMATS[job.from]?.engine)) (await import('./engines/run.js')).cancel();
  job.state = 'cancelled';
  tick(job);
  changed();
}

/** One compression remembered in the history of the account (the side counts it). */
async function remember(job) {
  if (!job.result || job.remembered || !S.user) return; // a guest: nothing is remembered
  job.remembered = true;
  const dest = job.saved?.drive && job.saved?.download ? 'both' : job.saved?.drive ? 'drive' : 'download';
  try {
    // again: the same result remembered a second time (now in SavDrive too): the total has it already
    const r = await api('cp.job.add', { again: !!job.counted, kind: job.kind, level: job.level, kept: !!job.result.kept, src: { name: job.name, fmt: job.from, size: job.size }, out: { name: job.driveName || job.result.name, fmt: job.result.ext, size: job.result.blob.size }, dest, driveId: job.driveId || null, ms: Math.round(job.ms || 0) });
    job.historyId = r.job?.id || null;
    job.counted = true;
    setCounts(r);
  } catch { /* the history can miss one: the result is there */ }
}

async function runOne(job) {
  const { compress } = await import('./engines/run.js');
  job.state = 'running'; job.progress = 0; job.stage = ''; job.error = null; job.result = null; job.saved = {}; job.driveId = null; job.driveName = null; job.remembered = false; job.counted = false;
  const ctrl = new AbortController();
  job.ctrl = ctrl;
  tick(job);
  const t0 = performance.now();
  const hooks = { signal: ctrl.signal, onProgress: (p) => { job.progress = p; tick(job); }, onStage: (s) => { job.stage = s; tick(job); }, onLoad: (a, b) => { job.stage = 'engine'; job.load = [a, b]; tick(job); } };
  try {
    const r = await compress(job.file, job.from, job.level, hooks);
    if (ctrl.signal.aborted) throw Object.assign(new Error('cancelled'), { code: 'cancelled' });
    job.ms = performance.now() - t0;
    // not smaller, or by less than 1% (or nothing to do at this level): the original stays, and the row says so
    if (!r.blob || r.blob.size > job.size * 0.99) job.result = { blob: job.file, ext: FORMATS[job.from]?.ext[0] || job.from, name: job.name, kept: true, why: r.same || 'not_smaller' };
    else job.result = { blob: r.blob, ext: r.ext, name: resultName(job, r.ext), kept: false };
    job.state = 'done';
    job.progress = 1;
  } catch (e) {
    if (ctrl.signal.aborted || e.code === 'cancelled') job.state = 'cancelled';
    else { job.state = 'error'; job.error = e; if (!e.code) console.warn(e); }
  } finally { job.ctrl = null; tick(job); }
}

async function pump() {
  if (running) return;
  running = true;
  const batch = [];
  try {
    for (let job = S.queue.find((j) => j.state === 'waiting'); job; job = S.queue.find((j) => j.state === 'waiting')) {
      await runOne(job);
      if (job.state !== 'done') continue;
      batch.push(job);
      const dest = where();
      if (job.result.kept) { remember(job); continue; } // the person has that file already: nothing to download or save
      if (dest === 'download' || dest === 'both') keep(job, 'download', true);
      if (dest === 'download') remember(job);
    }
  } finally { running = false; changed(); }
  // the results that go into SavDrive leave together (one question about the names already there), then are remembered
  const dest = where();
  const toDrive = dest === 'drive' || dest === 'both' ? batch.filter((j) => j.result && !j.result.kept && !j.saved?.drive) : [];
  if (toDrive.length) {
    await saveToDrive(toDrive.map((j) => ({ job: j, blob: j.result.blob, name: j.result.name, mime: j.result.blob.type || FORMATS[j.result.ext]?.mime })));
    for (const j of toDrive) remember(j);
  }
  const ok = batch.length, bad = S.queue.filter((j) => j.state === 'error').length;
  if (ok > 1 || bad) {
    const before = batch.reduce((n, j) => n + j.size, 0), after = batch.reduce((n, j) => n + j.result.blob.size, 0);
    toast(bad ? t('done_some', { n: ok, m: bad }) : t('done_all', { n: ok, pc: before ? Math.round((1 - after / before) * 100) : 0 }), bad ? 'warning' : 'success');
  }
  changed();
}

/** A result kept again by hand: downloaded, or into SavDrive (then the history knows where it is). */
export async function keep(job, where, quiet) {
  if (!job.result) return;
  if (where === 'download') {
    download(job.result.blob, job.result.name);
    job.saved = { ...(job.saved || {}), download: true };
    if (!quiet) tick(job);
    return;
  }
  if (!S.user) { window.SavOffice?.guest?.need?.(t('save_drive')); return; }
  const n = await saveToDrive([{ job, blob: job.result.blob, name: job.result.name, mime: job.result.blob.type || FORMATS[job.result.ext]?.mime }]);
  if (n && job.remembered && job.historyId) {
    // already in the history as a download: it is there again, now with its file in SavDrive
    try { await api('cp.job.remove', { ids: [job.historyId] }); } catch { /* the old line stays */ }
    job.remembered = false;
  }
  if (n) remember(job);
  tick(job);
}

addEventListener('beforeunload', (e) => { if (busy()) { e.preventDefault(); e.returnValue = ''; } });
