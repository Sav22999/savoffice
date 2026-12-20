/**
 * SavCompresser — the results that go into SavDrive, in the panel of the uploads of every app
 * (../../assets/savoffice/uppanel.js), with the same steps as SavDrive and SavPdfs:
 *   saveToDrive(items): [{job, blob, name, mime}] into the folder SavCompresser of SavDrive. The panel opens at once, the
 *   names already there are asked about once (../../assets/savoffice/upask.js: skip, keep both, replace), then the files
 *   travel as many at a time as the admins of SavDrive chose. Each one that arrives gives its job the id of its file in
 *   SavDrive (job.driveId: «Show in SavDrive», «Open in SavDocuments»…). Resolves when all of them are over.
 */
import { btn, dialog, errText, h, icon, iconBtn, put, toast } from './ui.js';
import { t } from './i18n.js';
import { S, bytes } from './store.js';
import { driveConfig, driveMe, drivePost } from './drive.js';
import { upPanel } from '../../assets/savoffice/uppanel.js';
import { askClash } from '../../assets/savoffice/upask.js';
import { slots } from '../../assets/savoffice/slots.js';
import { duration, eta, aboutLeft } from '../../assets/savoffice/eta.js';

export const FOLDER = 'SavCompresser';

// ---------------------------------------------------------------- the panel

const queue = [], preps = [];
let keyN = 0, batchStart = 0, pool = null, running = false, waiters = [];
const pace = eta({ windowMs: 60000, minMs: 4000 });
const panel = upPanel({ h, icon, iconBtn, btn, t });
const sending = (q) => q.state === 'run' || q.state === 'wait';
const ORDER = { run: 0, prep: 1, wait: 2, error: 3, skip: 4, done: 5 };
function totals() {
  const live = queue.filter((q) => q.state !== 'error' && q.state !== 'skip');
  return { max: live.reduce((n, q) => n + q.size, 0) || 1, value: live.reduce((n, q) => n + (q.state === 'done' ? q.size : q.state === 'run' ? q.sent : 0), 0), variant: 'primary' };
}
function timing() {
  const { max, value } = totals();
  pace.add(value);
  const left = pace.left(max - value);
  return [t('up_elapsed', { t: duration((Date.now() - batchStart) / 1000) }), left != null ? t('up_left', { t: duration(aboutLeft(left)) }) : max > value ? t('up_left_wait') : ''].filter(Boolean).join(' · ');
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
setInterval(() => { if (queue.some((q) => q.state === 'run')) draw(); else tellDesktop(); }, 1000);
const cancelOne = (q) => { q.abort.abort(); q.state = 'error'; q.error = t('cancelled'); draw(); };
function stopAll() {
  for (const q of queue) if (sending(q)) { q.abort.abort(); q.state = 'error'; q.error = t('cancelled'); }
  for (const p of preps) if (p.state === 'prep') { p.state = 'error'; p.note = t('cancelled'); }
  draw();
}
const clear = () => { queue.length = 0; preps.length = 0; draw(); };
function draw() {
  tellDesktop();
  if (!queue.length && !preps.length) { panel.draw(null); batchStart = 0; pace.reset(); return; }
  const left = queue.filter(sending).length, done = queue.filter((q) => q.state === 'done').length, preparing = preps.some((p) => p.state === 'prep');
  if (left && !batchStart) { batchStart = Date.now(); pace.reset(); }
  if (!left) batchStart = 0;
  const all = [...preps, ...queue].sort((a, b) => ORDER[a.state] - ORDER[b.state]);
  panel.draw({
    title: left ? t('uploading', { n: left }) : preparing ? t('up_preparing') : t('uploaded', { n: done }),
    time: left ? timing() : null,
    bar: left ? totals() : null,
    actions: left || preparing ? [{ key: 'stop', label: t('cancel_all'), run: stopAll }] : [{ key: 'close', icon: 'x', label: t('close'), run: clear }],
    rows: all.slice(0, 300).map((x) => (x.size !== undefined ? {
      key: x.key, name: x.name, state: x.state, sent: x.sent, size: x.size,
      icon: x.state === 'done' ? 'check-circle' : x.state === 'error' ? 'alert-circle' : x.state === 'skip' ? 'ban' : 'file',
      note: x.state === 'error' ? x.error : x.state === 'skip' ? x.note : x.state === 'done' ? bytes(x.size) + (x.note ? ' · ' + x.note : '') : null,
      cancel: sending(x) && x.abort ? { label: t('cancel'), run: () => cancelOne(x) } : null,
      act: x.state === 'done' && x.item?.id ? { label: t('show_drive'), run: () => import('./drive.js').then((m) => m.showInDrive(x.item.id)) } : null,
    } : { key: x.key, name: x.name, state: x.state, icon: x.state === 'error' ? 'alert-circle' : x.icon, note: x.note })),
    more: all.length > 300 ? t('up_more', { n: all.length - 300 }) : '',
  });
}
addEventListener('beforeunload', (e) => { if (queue.some(sending) || preps.some((p) => p.state === 'prep')) { e.preventDefault(); e.returnValue = ''; } });
function prep(ic, name, note) { const p = { key: 'p' + ++keyN, icon: ic, name, note, state: 'prep' }; preps.push(p); draw(); return p; }
const prepDone = (p, note, state = 'done') => { p.state = state; p.note = note; draw(); };
const prepGone = (p) => { const i = preps.indexOf(p); if (i >= 0) preps.splice(i, 1); draw(); };
const over = () => queue.length && queue.every((q) => q.state === 'done' || q.state === 'skip') && !preps.some((p) => p.state !== 'done');
const closeSoon = () => { if (over()) setTimeout(() => { if (over()) clear(); }, 4000); };

/** One file into SavDrive, in pieces, as SavDrive sends it (upload.start, then upload.chunk); returns its item. */
async function sendFile(q) {
  const st = await drivePost('upload.start', { name: q.name, size: q.size, mime: q.mime || 'application/octet-stream', folder: q.folder || null, modified: Date.now(), ...(q.opts || {}) }, { signal: q.abort.signal });
  if (st.done) return st;
  let off = 0, tries = 0;
  try {
    while (off < q.size) {
      if (q.abort.signal.aborted) throw Object.assign(new Error('aborted'), { code: 'aborted', silent: true });
      let d;
      try { d = await drivePost('upload.chunk', q.blob.slice(off, off + (st.chunk || 4194304)), { query: `&id=${st.upload}&offset=${off}`, signal: q.abort.signal }); } catch (e) {
        if (e.code !== 'network' || ++tries > 8) throw e;
        await new Promise((r) => setTimeout(r, 1500 * tries)); // a moment without connection: the same piece again
        continue;
      }
      if (d.error === 'offset') { off = d.received; continue; }
      tries = 0;
      if (d.done) return d;
      off = d.received ?? off + (st.chunk || 4194304);
      q.sent = off;
      draw();
    }
    throw Object.assign(new Error('server'), { code: 'server' });
  } catch (e) { if (q.abort.signal.aborted) drivePost('upload.cancel', { id: st.upload }).catch(() => {}); throw e; }
}
async function run() {
  if (running) return;
  running = true;
  const par = Math.round(Number((await driveConfig()).upParallel)), normal = par >= 1 && par <= 10 ? par : 2;
  const take = () => { const q = queue.find((x) => x.state === 'wait'); if (q) q.state = 'run'; return q || null; };
  const work = async (q) => {
    draw();
    try {
      const r = await sendFile(q);
      // the space of SavOffice as SavDrive counts it now: the side follows
      if (Number.isFinite(r.used) && Number.isFinite(r.quota)) { S.space = { used: r.used, quota: r.quota, unlimited: !!r.unlimited }; dispatchEvent(new CustomEvent('cp-counts')); }
      q.sent = q.size;
      q.item = r.item || null;
      q.state = 'done';
      if (q.opts?.replace) q.note = t('up_replaced');
      else if (r.item?.name && r.item.name !== q.name) q.note = t('up_named', { name: r.item.name });
      q.done?.(r.item || null);
    } catch (e) {
      if (q.state !== 'error') { q.state = 'error'; q.error = e.code === 'quota' ? t('err_drive_full') : errText(e); }
      q.done?.(null, e);
    }
    draw();
  };
  do {
    pool = slots({ take, work, normal, progress: (q) => [q.sent, q.size] });
    await pool.done;
  } while (queue.some((q) => q.state === 'wait'));
  running = false;
  closeSoon();
  const w = waiters; waiters = [];
  w.forEach((f) => f());
}

/**
 * The results into SavDrive. items: [{job, blob, name, mime}]. Resolves with how many arrived; each job that arrived has
 * job.driveId (and job.saved.drive = true). No account of SavDrive: a message, nothing sent.
 */
export async function saveToDrive(items) {
  items = items.filter((x) => x?.blob);
  if (!items.length) return 0;
  const d = S.user ? await driveMe(true) : null;
  if (!d) { toast(t('err_no_drive'), 'warning', { duration: 7000 }); return 0; }
  const look = prep('file-search', t('up_look'), t('up_look_t', { n: items.length }));
  let base;
  try {
    base = (await drivePost('folder.create', { name: FOLDER, parent: null, reuse: true })).item.id;
    const found = await drivePost('upload.check', { folder: base, dirs: [], files: items.map((x) => x.name) });
    const clash = () => items.filter((x) => found.files?.[x.name]).map((x) => x.name);
    let plan = { merge: true, files: 'keep' };
    if (!found.addOnly && clash().length) {
      look.note = t('up_look_ask');
      draw();
      plan = await askClash({ h, put, dialog, t }, [], clash, { single: items.length === 1, only: ['keep', 'replace', 'skip'], ...(items.length === 1 ? { skip: 'clash_skip_one', skipT: 'clash_skip_one_t' } : {}) });
      if (!plan) { prepDone(look, t('cancelled'), 'error'); return 0; }
    }
    prepGone(look);
    let arrived = 0;
    const all = items.map((x) => new Promise((res) => {
      const had = found.files?.[x.name];
      const q = { key: 'f' + ++keyN, name: x.name, size: x.blob.size, sent: 0, blob: x.blob, mime: x.mime, folder: base, abort: new AbortController(), state: 'wait',
        opts: !had ? { conflict: 'rename' } : plan.files === 'replace' ? { replace: had } : { conflict: 'rename' },
        done: (item) => { if (item?.id && x.job) { x.job.driveId = item.id; x.job.driveName = item.name || null; x.job.saved = { ...(x.job.saved || {}), drive: true }; arrived++; dispatchEvent(new CustomEvent('cp-queue')); } res(); } };
      if (had && plan.files === 'skip') { q.state = 'skip'; q.note = t('up_skip_there'); res(); }
      queue.push(q);
    }));
    draw();
    run();
    await Promise.all(all);
    if (arrived) toast(t('saved_drive_n', { n: arrived }), 'success');
    return arrived;
  } catch (e) {
    if (look.state === 'prep') prepDone(look, errText(e), 'error');
    if (!e.silent) toast(errText(e), 'danger');
    return 0;
  }
}
