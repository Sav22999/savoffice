/**
 * SavPdfs — the PDFs that go into SavDrive, in the panel of the uploads of every app (../../assets/savoffice/uppanel.js),
 * with the same steps as SavDrive:
 *   importPdfs(list): many PDFs, or folders of them, chosen or dropped ([{file, path}], path: the folders inside what was
 *   chosen, "Work/2026"). They go into SavDrive, in its folder SavPdfs (the folders made again inside it): the panel opens
 *   at once, what is already there is looked for and asked about once (../../assets/savoffice/upask.js), each folder made is
 *   a row, then the files travel as many at a time as the admins of SavDrive chose. Each one that arrives becomes a PDF of
 *   the account, linked to its file of SavDrive (pdf.open with driveId): it opens from the home like the others, and what is
 *   changed in it goes back there.
 *   keepHooks: what the viewer gives SavOffice.keepInDrive for one PDF opened from the device: the same question when a PDF
 *   with its name is already in the folder SavPdfs, and its upload as a row of the same panel.
 */
import { btn, dialog, errText, h, icon, iconBtn, put, toast } from './ui.js';
import { t } from './i18n.js';
import { S, api, bytes } from './store.js';
import { driveConfig, driveMe, drivePost } from './drive.js';
import { upPanel } from '../../assets/savoffice/uppanel.js';
import { askClash } from '../../assets/savoffice/upask.js';
import { slots } from '../../assets/savoffice/slots.js';
import { duration, eta, aboutLeft } from '../../assets/savoffice/eta.js';

const FOLDER = 'SavPdfs';
/** Files of the systems nobody chose, and their folders: left out without being counted. */
const JUNK = /^(\.DS_Store|Thumbs\.db|desktop\.ini|\._.*|\.localized)$/i, JUNK_DIR = /(^|\/)(__MACOSX|\.Spotlight-V100|\.Trashes|\.fseventsd)(\/|$)/;
/** Only real PDFs travel this way (a .savpdf opens alone: its bookmarks and page come with it). */
const isPlainPdf = (f) => /\.pdf$/i.test(f?.name || '') || f?.type === 'application/pdf';

// ---------------------------------------------------------------- the panel

const queue = [], preps = [], jobs = new Set();
let keyN = 0, batchStart = 0, pool = null, running = false;
const pace = eta({ windowMs: 60000, minMs: 4000 });
const panel = upPanel({ h, icon, iconBtn, btn, t });
const sending = (q) => q.state === 'run' || q.state === 'wait';
const ORDER = { run: 0, prep: 1, wait: 2, error: 3, skip: 4, done: 5 };
const MAX_ROWS = 300;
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
/** SavOffice for Mac, Windows and Linux: the uploads going on, for its icon in the menu bar or tray (nothing on the site), as SavDrive tells them. */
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
  for (const j of jobs) j.ctrl.abort();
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
    rows: all.slice(0, MAX_ROWS).map((x) => (x.file || x.size !== undefined ? {
      key: x.key, name: x.name, state: x.state, sent: x.sent, size: x.size,
      icon: x.state === 'done' ? 'check-circle' : x.state === 'error' ? 'alert-circle' : x.state === 'skip' ? 'ban' : 'file-text',
      note: x.state === 'error' ? x.error : x.state === 'skip' ? x.note : x.state === 'done' ? bytes(x.size) + (x.note ? ' · ' + x.note : '') : null,
      cancel: sending(x) && x.abort ? { label: t('cancel'), run: () => cancelOne(x) } : null,
    } : { key: x.key, name: x.name, state: x.state, icon: x.state === 'error' ? 'alert-circle' : x.icon, note: x.note })),
    more: all.length > MAX_ROWS ? t('up_more', { n: all.length - MAX_ROWS }) : '',
  });
}
addEventListener('beforeunload', (e) => { if (queue.some(sending) || preps.some((p) => p.state === 'prep')) { e.preventDefault(); e.returnValue = ''; } });
function prep(ic, name, note) { const p = { key: 'p' + ++keyN, icon: ic, name, note, state: 'prep' }; preps.push(p); draw(); return p; }
const prepDone = (p, note, state = 'done') => { p.state = state; p.note = note; draw(); };
const prepGone = (p) => { const i = preps.indexOf(p); if (i >= 0) preps.splice(i, 1); draw(); };
const cancelled = () => Object.assign(new Error('cancelled'), { code: 'cancelled', silent: true });
const lastPart = (p) => p.slice(p.lastIndexOf('/') + 1), parentPath = (p) => (p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '');
const slices = (a, k) => Array.from({ length: Math.ceil(a.length / k) }, (_, i) => a.slice(i * k, i * k + k));
const allDirs = (paths) => {
  const set = new Set();
  for (const p of paths) if (p) { const parts = p.split('/').filter(Boolean); for (let i = 1; i <= parts.length; i++) set.add(parts.slice(0, i).join('/')); }
  return [...set].sort((a, b) => a.split('/').length - b.split('/').length || a.localeCompare(b));
};
const ask = (dirs, clash, opts) => askClash({ h, put, dialog, t }, dirs, clash, opts);
/** Whether the uploads have all ended well: then the panel goes away by itself. */
const over = () => queue.length && queue.every((q) => q.state === 'done' || q.state === 'skip') && !preps.some((p) => p.state !== 'done') && !jobs.size;
const closeSoon = () => { if (over()) setTimeout(() => { if (over()) clear(); }, 4000); };

// ---------------------------------------------------------------- many PDFs into SavDrive

/** One file into SavDrive, in pieces, as SavDrive sends it (upload.start, then upload.chunk); returns its item. */
async function sendFile(q) {
  const st = await drivePost('upload.start', { name: q.name, size: q.size, mime: 'application/pdf', folder: q.folder || null, modified: q.file.lastModified || null, ...(q.opts || {}) }, { signal: q.abort.signal });
  if (st.done) return st;
  let off = 0, tries = 0;
  try {
    while (off < q.size) {
      if (q.abort.signal.aborted) throw Object.assign(new Error('aborted'), { code: 'aborted', silent: true });
      let d;
      try { d = await drivePost('upload.chunk', q.file.slice(off, off + (st.chunk || 4194304)), { query: `&id=${st.upload}&offset=${off}`, signal: q.abort.signal }); } catch (e) {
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
function enqueue(items) {
  for (const x of items) queue.push({ ...x, key: 'f' + ++keyN, name: x.name || x.file.name, size: x.file.size, sent: 0, state: x.skip ? 'skip' : 'wait', abort: new AbortController() });
  draw();
  if (!items.some((x) => !x.skip)) return;
  if (pool && !pool.over) pool.poke(); else run();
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
      q.sent = q.size;
      // a PDF of the account, linked to its file of SavDrive (it opens from there, and its changes go back there)
      const id = r.item?.id;
      if (id) await api('pdf.open', { key: 'drive:' + id, name: r.item.name || q.name, size: q.size, source: 'drive', driveId: id });
      q.state = 'done';
      if (q.opts?.replace) q.note = t('up_replaced');
      else if (r.item?.name && r.item.name !== q.name) q.note = t('up_named', { name: r.item.name });
    } catch (e) {
      if (q.state !== 'error') { q.state = 'error'; q.error = e.code === 'quota' ? t('err_drive_full') : errText(e); }
    }
    draw();
  };
  do {
    pool = slots({ take, work, normal, progress: (q) => [q.sent, q.size] });
    await pool.done;
  } while (queue.some((q) => q.state === 'wait'));
  running = false;
  dispatchEvent(new CustomEvent('savpdfs-imported')); // the home shows them
  const n = queue.filter((q) => q.state === 'done').length;
  if (n) toast(t('imp_done', { n }), 'success');
  closeSoon();
}

/** Many PDFs (or folders of them) chosen or dropped: into SavDrive and the account, as SavDrive uploads (see above). */
export async function importPdfs(list) {
  list = list.filter((x) => !JUNK.test(x.file.name) && !JUNK_DIR.test(x.path || ''));
  const pdfs = list.filter((x) => isPlainPdf(x.file)), others = list.filter((x) => !isPlainPdf(x.file));
  if (!pdfs.length) { toast(t('err_not_pdf'), 'danger'); return; }
  const d = S.user ? await driveMe(true) : null;
  if (!d) { toast(t('imp_no_drive'), 'warning', { duration: 7000 }); return; }
  const job = { ctrl: new AbortController() };
  jobs.add(job);
  const look = prep('file-search', t('up_look'), t('up_look_t', { n: pdfs.length }));
  const stop = () => { if (job.ctrl.signal.aborted) throw cancelled(); };
  try {
    const fileKey = (x) => (x.path ? x.path + '/' : '') + x.file.name;
    const dirs = allDirs(pdfs.map((x) => x.path || ''));
    const base = (await drivePost('folder.create', { name: FOLDER, parent: null, reuse: true })).item.id;
    const found = await drivePost('upload.check', { folder: base, dirs, files: pdfs.map(fileKey) });
    stop();
    const topThere = dirs.filter((x) => !x.includes('/') && found.dirs?.[x]);
    const clash = (merge) => pdfs.filter((x) => found.files?.[fileKey(x)] && (merge || !x.path)).map(fileKey);
    let plan = { merge: true, files: 'skip' };
    if (!found.addOnly && (topThere.length || clash(true).length)) {
      look.note = t('up_look_ask');
      draw();
      plan = await ask(topThere, clash);
      stop();
      if (!plan) { prepDone(look, t('cancelled'), 'error'); return; }
    }
    prepGone(look);
    // the folders, a level at a time (25 in one request), each a row
    const there = plan.merge ? found.dirs || {} : {}, ids = { '': base };
    const levels = new Map();
    for (const x of dirs) { const n = x.split('/').length; levels.set(n, [...(levels.get(n) || []), x]); }
    for (const [, level] of [...levels].sort((a, b) => a[0] - b[0])) {
      const todo = [];
      for (const x of level) {
        if (there[x]) { ids[x] = there[x]; prepDone(prep('folder', x, ''), t('up_folder_there')); continue; }
        todo.push({ x, row: prep('folder', x, t('up_folder_making')) });
      }
      for (const part of slices(todo, 25)) {
        stop();
        let r;
        try { r = await drivePost('folder.batch', { items: part.map(({ x }) => ({ parent: ids[parentPath(x)], name: lastPart(x), reuse: plan.merge || x.includes('/') })) }); } catch (e) { for (const { row } of part) prepDone(row, errText(e), 'error'); throw e; }
        r.items.forEach((it, i) => {
          const { x, row } = part[i];
          if (it.error) { prepDone(row, errText({ code: it.error }), 'error'); return; }
          ids[x] = it.id;
          prepDone(row, it.reused ? t('up_folder_there') : it.name !== lastPart(x) ? t('up_folder_made_as', { name: it.name }) : t('up_folder_made'));
        });
        const bad = r.items.find((it) => it.error);
        if (bad) throw Object.assign(new Error(bad.error), { code: bad.error, silent: true });
      }
    }
    stop();
    enqueue([
      ...pdfs.map((x) => {
        const b = { file: x.file, folder: ids[x.path || ''] || base };
        const had = (plan.merge || !x.path) && found.files?.[fileKey(x)];
        if (!had) return { ...b, opts: { conflict: 'rename' } };
        if (plan.files === 'skip') return { ...b, skip: true, note: t('up_skip_there') };
        return { ...b, opts: plan.files === 'replace' ? { replace: had } : { conflict: 'rename' } };
      }),
      // what is not a PDF is listed, left out
      ...others.map((x) => ({ file: x.file, name: fileKey(x), skip: true, note: t('imp_not_pdf') })),
    ]);
  } catch (e) {
    if (look.state === 'prep') prepDone(look, e.code === 'cancelled' ? t('cancelled') : errText(e), 'error');
    if (e.code !== 'cancelled' && !e.silent) toast(errText(e), 'danger');
  } finally { jobs.delete(job); draw(); }
}

// ---------------------------------------------------------------- one PDF opened from the device (the viewer)

/** For SavOffice.keepInDrive: the question when the name is already in SavPdfs, and the upload as a row of the panel. */
export const keepHooks = () => {
  let q = null;
  return {
    folder: FOLDER,
    ask: async (name) => (await ask([], () => [name], { single: true, skip: 'clash_skip_one', skipT: 'clash_skip_one_t' }))?.files || null,
    progress: {
      start({ name, size, cancel }) { q = { key: 'f' + ++keyN, name, size, sent: 0, state: 'run', abort: { abort: cancel } }; queue.push(q); draw(); },
      sent(n) { if (q) { q.sent = n; draw(); } },
      end(ok, e, item) {
        if (!q) return;
        if (ok) { q.state = 'done'; q.sent = q.size; if (item?.name && item.name !== q.name) q.note = t('up_named', { name: item.name }); } else if (q.state !== 'error') { q.state = 'error'; q.error = e?.code === 'aborted' ? t('cancelled') : errText(e); }
        draw();
        if (ok) closeSoon();
      },
    },
  };
};
