/**
 * SavConverter — the conversions of the list (S.queue), one at a time, in the order of the list. They go on while the
 * person moves around the app (the list lives in S); the page of the converter only draws them (events cv-queue for the
 * whole list, cv-job for one row: {detail: job}).
 *
 *   start(jobs)       the jobs given (ready, failed or stopped ones) are converted, after those already waiting
 *   stop(job)         stops a job (videos and sounds: the worker of ffmpeg is closed; the others are left to end, unseen)
 *   busy()            whether something runs or waits
 *   keep(job, where)  a result kept again: 'download' or 'drive' (the buttons of a row)
 *   dropResults(jobs) jobs that leave the list: their results kept on the disk of the site go (videos, engines/media.js)
 *
 * Where a result goes is chosen in the page (prefs.dest: download | drive | both). Each conversion that ends well is
 * remembered in the history of the account (cv.job.add), with its file in SavDrive when it went there. Without an account
 * (a guest) the results are only downloaded and nothing is remembered.
 */
import { toast } from './ui.js';
import { t } from './i18n.js';
import { S, api, setCounts } from './store.js';
import { prefs } from './account.js';
import { download, resultName, changed } from './files.js';
import { FORMATS, MERGE_TO } from './formats.js';
import { saveToDrive } from './upload.js';
import { jobBlock } from './support.js';

let running = false;
/** Where the results go: as chosen, or only downloaded without an account. */
const where = () => (S.user ? prefs().dest || 'download' : 'download');
const picked = {}; // format chosen for each source format in this batch
const tick = (job) => dispatchEvent(new CustomEvent('cv-job', { detail: job }));
export const busy = () => S.queue.some((j) => j.state === 'running' || j.state === 'waiting');
/** Android apps older than the bridge that saves in pieces (window.__savofficeSavesBig) take a file of the page in one
 *  piece, in their memory: what is bigger than this cannot be saved from them. */
const APP_SAVE_MAX = 250 * 1048576;
const oldApp = () => !!window.SavOfficeAndroid && !window.__savofficeSavesBig;

export function dropResults(jobs) {
  const disk = jobs.map((j) => j.result?.blob).filter((b) => b instanceof Blob && b.size > 0);
  if (disk.length) import('./engines/media.js').then((m) => disk.forEach((b) => m.forgetResult(b))).catch(() => {});
}

/** The options of a conversion: the ones of the job, over the defaults chosen in the settings. */
export function optionsOf(job) {
  const p = prefs();
  return { quality: p.vQuality || 'balanced', height: +p.vHeight || 0, audioRate: +p.aRate || 192, fps: 12, compat: !!p.vCompat, bg: 'wave', colour: '#0b7d47',
    imgQuality: +p.iQuality || 0.9, maxSide: +p.iMax || 0, fit: p.pdfFit || 'a4', px: +p.pagePx || 2000,
    start: 0, length: 0, frames: 'every', every: 5, at: 0, secs: 0, ocr: 'auto', ocrLang: p.ocrLang || 'ita+eng', ocrPdf: false, csvKind: 'google', ...job.opt,
    // the quality of pictures is a number (0…1); the one of videos a word
    ...(FORMATS[job.to]?.kind === 'image' || ['png', 'jpg', 'webp'].includes(job.to) ? { quality: job.opt.quality ?? (+p.iQuality || 0.9) } : {}) };
}

/** Pictures (not archives) waiting, which can be joined into one file of the format they all become. */
export const joinable = (j) => j.kind === 'image' && FORMATS[j.from]?.read === 'image' && MERGE_TO.includes(j.to) && ['ready', 'error', 'cancelled'].includes(j.state) && !j.combo && !jobBlock(j);

export function start(jobs) {
  // what this browser cannot do never starts (the page says why under each file)
  const no = jobs.filter((j) => jobBlock(j));
  if (no.length) { toast(t('nb_skipped', { n: no.length }), 'warning'); jobs = jobs.filter((j) => !no.includes(j)); }
  // several pictures into one file (the switch of the page): one job for all those that become the same format, in the
  // order of the list (a PDF, a video, an animation, a document of their text)
  if (S.merge) for (const to of MERGE_TO) {
    const merge = jobs.filter((j) => joinable(j) && j.to === to);
    if (merge.length < 2 || jobBlock({ combo: merge, to, opt: merge[0].opt })) continue; // a joined file this browser cannot make: each on its own
    const at = S.queue.indexOf(merge[0]), base = String(merge[0].name).replace(/\.[^.]+$/, '');
    const combo = { id: merge[0].id + 'm', combo: merge.map((j) => ({ file: j.file, from: j.from })), name: t('merged_name', { name: base, n: merge.length - 1 }) + '.' + FORMATS[to].ext[0], size: merge.reduce((n, j) => n + j.size, 0), from: merge[0].from, kind: 'image', to, opt: { ...merge[0].opt }, state: 'ready', progress: 0, stage: '', result: null, error: null };
    S.queue = S.queue.filter((j) => !merge.includes(j));
    S.queue.splice(Math.max(0, at), 0, combo);
    jobs = [...jobs.filter((j) => !merge.includes(j)), combo];
  }
  let n = 0;
  for (const j of jobs) if (j.to && ['ready', 'error', 'cancelled'].includes(j.state)) { j.state = 'waiting'; j.progress = 0; j.error = null; j.stage = ''; n++; }
  changed();
  if (n) pump();
}

export async function stop(job) {
  if (job.state === 'waiting') { job.state = 'cancelled'; tick(job); changed(); return; }
  if (job.state !== 'running') return;
  job.ctrl?.abort();
  (await import('./engines/run.js')).cancel(); // the workers of ffmpeg and of the OCR stop (the others are left to end, unseen)
  job.state = 'cancelled';
  tick(job);
  changed();
}

/** One result remembered in the history of the account (the side counts it). */
async function remember(job) {
  if (!job.result || job.remembered || !S.user) return; // a guest: nothing is remembered
  job.remembered = true;
  const dest = job.saved?.drive && job.saved?.download ? 'both' : job.saved?.drive ? 'drive' : 'download';
  try {
    const r = await api('cv.job.add', { kind: job.kind, src: { name: job.name, fmt: job.combo ? 'images' : job.from, size: job.size }, out: { name: job.driveName || job.result.name, fmt: job.result.ext, size: job.result.blob.size }, dest, driveId: job.driveId || null, ms: Math.round(job.ms || 0) });
    job.historyId = r.job?.id || null;
    setCounts(r);
  } catch { /* the history can miss one: the result is there */ }
}

async function runOne(job) {
  const { convert, mergeImages } = await import('./engines/run.js');
  if (job.result) dropResults([job]);
  job.state = 'running'; job.progress = 0; job.stage = ''; job.error = null; job.result = null; job.saved = {}; job.driveId = null; job.driveName = null; job.remembered = false;
  const ctrl = new AbortController();
  job.ctrl = ctrl;
  tick(job);
  const t0 = performance.now();
  const hooks = { signal: ctrl.signal, onProgress: (p) => { job.progress = p; tick(job); }, onStage: (s) => { job.stage = s; tick(job); }, onLoad: (a, b) => { job.stage = 'engine'; job.load = [a, b]; tick(job); } };
  try {
    const o = optionsOf(job);
    const r = job.combo ? await mergeImages(job.combo, job.to, { ...o, margin: 24, title: job.name.replace(/\.[^.]+$/, '') }, hooks) : await convert(job.file, job.from, job.to, o, hooks);
    if (ctrl.signal.aborted) throw Object.assign(new Error('cancelled'), { code: 'cancelled' });
    job.ms = performance.now() - t0;
    job.result = { ...r, name: job.combo ? job.name : resultName(job, r.ext) };
    job.state = 'done';
    job.progress = 1;
    picked[job.from] = job.to; // what the person chose for this format comes first next time (saved once, at the end)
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
      if (dest === 'download' || dest === 'both') keep(job, 'download', true);
      if (dest === 'download') remember(job);
    }
  } finally { running = false; changed(); }
  // the results that go into SavDrive leave together (one question about the names already there), then are remembered
  const dest = where();
  const toDrive = dest === 'drive' || dest === 'both' ? batch.filter((j) => j.result && !j.saved?.drive) : [];
  if (toDrive.length) {
    await saveToDrive(toDrive.map((j) => ({ job: j, blob: j.result.blob, name: j.result.name, mime: FORMATS[j.result.ext]?.mime || j.result.blob.type })));
    for (const j of toDrive) remember(j);
  }
  if (Object.keys(picked).length) {
    const last = { ...(prefs().last || {}), ...picked };
    for (const k of Object.keys(picked)) delete picked[k];
    import('./account.js').then((m) => m.setPrefs({ last })).catch(() => {});
  }
  const ok = batch.length, bad = S.queue.filter((j) => j.state === 'error').length;
  if (ok > 1 || bad) toast(bad ? t('done_some', { n: ok, m: bad }) : t('done_all', { n: ok }), bad ? 'warning' : 'success');
  changed();
}

/** A result kept again by hand: downloaded, or into SavDrive (then the history knows where it is). */
export async function keep(job, where, quiet) {
  if (!job.result) return;
  if (where === 'download') {
    if (oldApp() && job.result.blob.size > APP_SAVE_MAX) { toast(t('app_save_big'), 'warning'); return; }
    download(job.result.blob, job.result.name);
    job.saved = { ...(job.saved || {}), download: true };
    if (!quiet) tick(job);
    return;
  }
  if (!S.user) { window.SavOffice?.guest?.need?.(t('save_drive')); return; }
  const n = await saveToDrive([{ job, blob: job.result.blob, name: job.result.name, mime: FORMATS[job.result.ext]?.mime || job.result.blob.type }]);
  if (n && job.remembered && job.historyId) {
    // already in the history as a download: it is there again, now with its file in SavDrive
    try { await api('cv.job.remove', { ids: [job.historyId] }); } catch { /* the old line stays */ }
    job.remembered = false;
  }
  if (n) remember(job);
  tick(job);
}

addEventListener('beforeunload', (e) => { if (busy()) { e.preventDefault(); e.returnValue = ''; } });
