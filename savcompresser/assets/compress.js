/**
 * SavCompresser — the page of the compressor (#/): the files to make smaller, each with its quality level, and what
 * happens to them. As the home of SavPdfs: «Tools» at the top (a kind of file, or a goal: no loss, for email, the
 * smallest), under them the list when it has files, otherwise the latest compressions («Recent») and where files come from.
 *
 * A row: the file (its kind, format and size), its level (Original, High, Medium, Low quality), the format it becomes when
 * that changes (WAV → MP3, BMP → PNG…), then its state: waiting, the bar while it compresses, the result (old size → new
 * size, how much smaller, Preview, Download, Save in SavDrive, Open in the app of SavOffice that reads it), the original
 * kept when the result was not smaller, or what went wrong (Try again).
 * Above the list: one level for all of them (with what it means), where the results go (download, SavDrive, both) and
 * «Compress». The compressions run in runner.js and go on while the person moves around the app.
 */
import { btn, dialog, drop, empty, h, icon, iconBtn, inApp, primary, put, toast, touch, errText, mobile } from './ui.js';
import { t, has } from './i18n.js';
import { S, api, bytes, took } from './store.js';
import { commands, prefs, setPrefs } from './account.js';
import { jobRow } from './history.js';
import { TOOLS, toolsRow, useTool } from './tools.js';
import { frame, head } from './shell.js';
import { FORMATS, LEVELS, labelOf, outOf, tagOf } from './formats.js';
import { changed, enqueue, pickDevice, pickDrive, pickFolder } from './files.js';
import { busy, keep, start, stop } from './runner.js';

const KIND_ICON = { pdf: 'file-type', image: 'image', video: 'film', audio: 'audio-lines', document: 'file-text' };
const iconOf = (fmt) => KIND_ICON[FORMATS[fmt]?.kind] || 'file';
/** The app of SavOffice that opens a result, by its format. */
const APP_OF = { pdf: 'savpdfs', docx: 'savdocuments', odt: 'savdocuments', epub: 'savbooks', pptx: 'savpresentations', odp: 'savpresentations', xlsx: 'savspreadsheets', ods: 'savspreadsheets' };
const APP_NAME = { savpdfs: 'SavPdfs', savdocuments: 'SavDocuments', savbooks: 'SavBooks', savpresentations: 'SavPresentations', savspreadsheets: 'SavSpreadsheets' };
const PICTURES = ['png', 'jpg', 'webp', 'avif', 'gif', 'bmp'], CLIPS = ['mp4', 'webm', 'mov', 'mkv'];
const pct = (a, b) => (a > 0 ? Math.max(0, Math.round((1 - b / a) * 100)) : 0);

/** The level of a file (or of all): a menu with the four levels. */
function levelSelect(value, onpick, attrs = {}) {
  const s = h('sav-select', { 'sheet-on-mobile': true, size: 'sm', value, 'aria-label': t('level'), ...attrs }, LEVELS.map((l) => h('option', { value: l }, t('lv_' + l))));
  s.addEventListener('change', () => onpick(String(s.value)));
  return s;
}

export async function compressScreen(root) {
  const main = frame(root, 'compress');
  document.title = t('nav_compress') + ' – SavCompresser';
  const rows = new Map();

  // the tools, as the ones of SavPdfs (tools.js)
  const tools = toolsRow();

  // ---------------------------------------------------------------- empty: the latest compressions, where files come from
  const zone = h('sav-dropzone.czone', { multiple: true, label: t(touch ? 'drop_tap' : 'drop_label'), help: t('drop_help') });
  zone.addEventListener('change', (e) => { const f = [...(e.detail?.files || zone.files || [])]; zone.formResetCallback?.(); enqueue(f); });
  // the four levels, explained once
  const levels = h('div.levels', LEVELS.map((l, i) => h('div.lvl', { 'data-level': l }, h('span.lbar', Array.from({ length: 4 }, (_, k) => h('i', { class: k < 4 - i ? 'on' : '' }))), h('div', h('b', t('lv_' + l)), h('small.muted', t('lv_' + l + '_t'))))));
  const engineNote = h('sav-alert.enote', { variant: 'neutral', appearance: 'soft' }, h('sav-icon', { name: 'cpu', slot: 'icon' }), t('engine_note'));
  import('./engines/media.js').then(async (m) => { if (await m.engineReady()) engineNote.remove(); }).catch(() => {});
  // «Recent»: the last compressions of the account (the history), with «All the history»
  const recent = h('div.recent', { hidden: true });
  let recentAt = 0;
  const drawRecent = async () => {
    if (!S.user || Date.now() - recentAt < 3000) return;
    recentAt = Date.now();
    try {
      const r = await api('cp.jobs', undefined, { kind: 'all' });
      const list = (r.jobs || []).slice(0, mobile() ? 3 : 5);
      recent.hidden = !list.length;
      put(recent, h('div.rhead', h('h2.hsub', t('recent')), btn(t('all_recent'), { size: 'sm', appearance: 'ghost', 'icon-end': 'arrow-right', href: '#/recent' })), h('div.hlist', list.map((j) => jobRow(j, null, { day: true }))));
    } catch { recent.hidden = true; }
  };
  // installed on a phone: the other two ways in are under it, and the button + waits for the first file
  const ways = inApp() && S.user ? h('div.cways', btn('SavDrive', { icon: 'hard-drive', onclick: () => pickDrive() }), btn(t('a_folder'), { icon: 'folder-up', onclick: () => pickFolder() })) : null;
  const emptyBox = h('div.cempty', recent, h('h2.hsub', t('open_files')), zone, ways, levels, engineNote, h('p.muted.small.privacy', icon('shield'), ' ', t('privacy_note')));

  // ---------------------------------------------------------------- the list
  // a guest only downloads (the attribute too: the group reads it again when it enters the page)
  const destSel = h('sav-radio-group.segm.dest', { appearance: 'buttons', size: 'sm', value: S.user ? prefs().dest || 'download' : 'download', 'aria-label': t('dest') },
    h('sav-radio', { value: 'download', title: t('dest_download') }, icon('download'), h('span.lbl', t('dest_download'))),
    h('sav-radio', { value: 'drive', title: t('dest_drive') }, icon('hard-drive'), h('span.lbl', 'SavDrive')),
    h('sav-radio', { value: 'both', title: t('dest_both') }, h('span.lbl', t('dest_both_s'))));
  if (!S.user) destSel.value = 'download';
  destSel.addEventListener('change', () => {
    // a guest: the results are downloaded; SavDrive needs an account (the window of SavOffice says why)
    if (!S.user) { const v = destSel.value; destSel.value = 'download'; if (v !== 'download') window.SavOffice?.guest?.need?.(t('dest_drive')); return; }
    setPrefs({ dest: destSel.value }).catch(() => {});
  });
  const goBtn = primary(t('compress'), { icon: 'shrink', onclick: () => compressAll() });
  // one level for all the files still to do: the buttons say it short, the line under them what it means
  const allLevel = h('sav-radio-group.segm.lvall', { appearance: 'buttons', size: 'sm', value: prefs().level || 'medium', 'aria-label': t('level_all') }, LEVELS.map((l) => h('sav-radio', { value: l, title: t('lv_' + l) }, t('lv_' + l + '_s'))));
  const allHelp = h('small.muted.lvhelp');
  const setHelp = () => { allHelp.textContent = t('lv_' + allLevel.value + '_t'); };
  setHelp();
  allLevel.addEventListener('change', () => {
    const l = allLevel.value;
    for (const j of S.queue) if (['ready', 'error', 'cancelled', 'done'].includes(j.state) && j.level !== l) { j.level = l; if (j.state === 'done') j.state = 'ready'; }
    setHelp();
    setPrefs({ level: l }).catch(() => {});
    changed();
  });
  const totals = h('div.totals', { hidden: true });
  const bar = h('div.cbar', h('div.cbar-l', h('div.lvbox', h('span.flabel', t('level_all')), allLevel, allHelp)), h('div.cbar-r', h('span.flabel.destl', t('dest')), destSel, goBtn));
  const list = h('div.jlist');
  const clearBtn = btn(h('span.lbl', t('clear_list')), { icon: 'list-x', appearance: 'ghost', size: 'sm', label: t('clear_list'), onclick: () => { S.queue = S.queue.filter((j) => j.state === 'running' || j.state === 'waiting'); changed(); } });
  // «Open a file» at the top right, as in SavDocuments and SavPdfs (SavDrive and a folder are in «New» and in ⌘J)
  const openBtn = btn(h('span.lbl', t('open_file')), { icon: 'file-up', size: 'sm', appearance: 'outline', variant: 'neutral', label: t('open_file'), onclick: () => pickDevice() });
  const listBox = h('div.cfull', bar, totals, list);
  put(main, head(t('nav_compress'), clearBtn, inApp() ? null : openBtn), tools, emptyBox, listBox);

  const compressAll = () => {
    const todo = S.queue.filter((j) => ['ready', 'error', 'cancelled'].includes(j.state));
    if (!todo.length) { toast(t(S.queue.length ? 'nothing_todo' : 'add_first'), 'neutral'); return; }
    start(todo);
  };

  // ---------------------------------------------------------------- a row
  const stageText = (j) => {
    if (j.stage === 'engine' && j.load) { const [a, b] = j.load; return a >= b ? t('st_engine_start') : t('st_engine', { a: bytes(a), b: bytes(b) }); }
    if (j.stage === 'engine') return t('st_engine_start');
    if (j.stage === 'reading') return t('st_reading');
    return j.progress > 0.01 ? t('st_converting_p', { p: Math.round(j.progress * 100) }) : t('st_converting');
  };
  const openApp = (j) => {
    const app = APP_OF[j.result.ext];
    if (!app) return;
    if (j.driveId) { window.open(`../${app}/?savdrive=${encodeURIComponent(j.driveId)}`, '_blank', 'noopener'); return; }
    if (app === 'savpdfs' && window.SavOffice?.openInPdfs) { window.SavOffice.openInPdfs(j.result.blob, j.result.name); return; }
    window.SavOffice?.handTo?.(app, j.result.blob, j.result.name);
  };
  const canPreview = (j) => j.result && !j.result.kept && (PICTURES.includes(j.result.ext) || CLIPS.includes(j.result.ext) || FORMATS[j.result.ext]?.kind === 'audio');
  /** The result next to the original: pictures side by side, a video or a sound to play. */
  const preview = (j) => {
    const url = URL.createObjectURL(j.result.blob), ext = j.result.ext, urls = [url];
    let body;
    if (PICTURES.includes(ext)) {
      const before = URL.createObjectURL(j.file);
      urls.push(before);
      const fig = (src, cap) => h('figure.pvfig', h('img.pvimg', { src, alt: cap }), h('figcaption.small.muted', cap));
      body = h('div.pvpair', fig(before, `${t('lv_original_s')} · ${bytes(j.size)}`), fig(url, `${t('lv_' + j.level)} · ${bytes(j.result.blob.size)}`));
    } else body = CLIPS.includes(ext) ? h('video.pvmedia', { src: url, controls: true, playsinline: true }) : h('audio.pvaudio', { src: url, controls: true });
    dialog({ title: j.result.name, width: '60rem', body: h('div.pvbox', body), actions: [{ label: t('close') }, { label: t('download'), icon: 'download', primary: true, run: () => keep(j, 'download') }], onclose: () => urls.forEach((u) => URL.revokeObjectURL(u)) });
  };

  /** The ⋮ of a result: what else it can do (preview, SavDrive, the app of SavOffice that opens it). */
  const resultMore = (j, app) => {
    const d = drop(h('sav-button', { icon: 'ellipsis-vertical', label: t('more'), title: t('more'), appearance: 'ghost', variant: 'neutral', square: true, size: 'sm' }), () => [
      canPreview(j) ? ['eye', t('preview'), () => preview(j)] : null,
      j.saved?.drive ? ['folder-open', t('show_drive'), () => import('./drive.js').then((m) => m.showInDrive(j.driveId))] : ['hard-drive', t('save_drive'), () => keep(j, 'drive')],
      app ? ['external-link', t('open_in', { app: APP_NAME[app] }), () => openApp(j)] : null,
    ], { placement: 'bottom-end', label: j.result.name });
    return d;
  };

  function rowOf(j) {
    const r = { el: h('sav-card.jrow', { appearance: 'outlined', 'data-id': j.id }) };
    r.draw = () => {
      const run = j.state === 'running', wait = j.state === 'waiting', done = j.state === 'done', bad = j.state === 'error', off = j.state === 'cancelled', unsup = j.state === 'unsupported';
      const from = h('div.jfile', h('span.jic', { 'data-kind': j.kind }, icon(iconOf(j.from)), h('span.jtag', j.from ? tagOf(j.from) : '?')),
        h('div.jname', h('b', { title: j.name }, j.name), ' ', h('small', [bytes(j.size), j.from ? labelOf(j.from) : t('unknown_format')].join(' · '))));
      const out = j.from ? outOf(j.from, j.level) : '';
      const pick = unsup ? h('span.muted.small', t('err_unsupported'))
        : (run || wait) ? h('span.jlv', t('lv_' + j.level))
        : levelSelect(j.level, (v) => { j.level = v; if (j.state === 'done') { j.state = 'ready'; j.result = null; } r.draw(); drawList(); }, { class: 'lsel' });
      const becomes = !unsup && out && out !== j.from && FORMATS[out]?.ext[0] !== FORMATS[j.from]?.ext[0] && !done ? h('small.muted.jbec', icon('arrow-right'), ' ', tagOf(out)) : null;
      const remove = run ? iconBtn('square', t('stop'), () => stop(j)) : wait ? iconBtn('x', t('stop'), () => stop(j)) : iconBtn('x', t('remove'), () => { S.queue = S.queue.filter((x) => x !== j); changed(); });
      let state = null;
      if (run) state = h('div.jstate', h('sav-progress-bar', { value: Math.round((j.progress || 0) * 100), indeterminate: !j.progress || (j.stage === 'engine' && !j.load) ? true : null, style: '--height:6px', label: stageText(j) })); // the bar says what happens (its label), once
      else if (wait) state = h('div.jstate', h('small.muted', icon('clock'), ' ', t('st_waiting')));
      else if (done && j.result.kept) {
        state = h('div.jstate.kept', h('small.jkept', icon('info'), ' ', h('b', t('kept_original')), ' · ', t('kept_' + (j.result.why || 'not_smaller'))));
      } else if (done) {
        const app = APP_OF[j.result.ext], p = pct(j.size, j.result.blob.size);
        state = h('div.jstate.ok', h('div.jsave', h('span.jsizes', bytes(j.size), ' ', icon('arrow-right'), ' ', h('b', bytes(j.result.blob.size))), h('sav-badge', { variant: 'success', appearance: 'soft', pill: true }, icon('trending-down'), ' ', t('saved_pc', { pc: p })), h('small.muted', took(j.ms || 0), j.saved?.drive ? [' · ', icon('hard-drive'), ' SavDrive'] : null)),
          h('div.jacts', btn(t('download'), { icon: 'download', size: 'sm', variant: 'primary', appearance: 'soft', onclick: () => keep(j, 'download') }), resultMore(j, app)));
      } else if (bad) state = h('div.jstate', h('small.jbad', icon('circle-alert'), ' ', errOf(j.error)), btn(t('retry'), { size: 'sm', appearance: 'ghost', onclick: () => start([j]) }));
      else if (off) state = h('div.jstate', h('small.muted', t('cancelled')), btn(t('retry'), { size: 'sm', appearance: 'ghost', onclick: () => start([j]) }));
      put(r.el, h('div.jmain', from, h('div.jpick', pick, becomes), state, h('div.jx', remove)));
      r.el.classList.toggle('running', run);
      r.el.classList.toggle('done', done && !j.result?.kept);
      r.el.classList.toggle('kept', done && !!j.result?.kept);
      r.el.classList.toggle('bad', bad || unsup);
    };
    r.draw();
    return r;
  }

  /** Above the list, once something is done: all the sizes before and after. */
  const drawTotals = () => {
    const done = S.queue.filter((j) => j.state === 'done');
    totals.hidden = done.length < 2;
    if (totals.hidden) return;
    const a = done.reduce((n, j) => n + j.size, 0), b = done.reduce((n, j) => n + j.result.blob.size, 0);
    put(totals, icon('trending-down'), ' ', t('total_saved', { a: bytes(a), b: bytes(b), pc: pct(a, b) }));
  };

  const drawList = () => {
    if (!main.isConnected) return off();
    const q = (S.homeQ || '').trim().toLowerCase(), shown = S.queue.filter((j) => !q || j.name.toLowerCase().includes(q));
    emptyBox.hidden = !!S.queue.length;
    root.firstElementChild.classList.toggle('nofiles', !S.queue.length); // app.css: installed on a phone the tools leave the place to the list
    listBox.hidden = !S.queue.length;
    clearBtn.hidden = !S.queue.some((j) => j.state !== 'running' && j.state !== 'waiting');
    if (!S.queue.length) drawRecent();
    const keepIds = new Set(shown.map((j) => j.id));
    for (const [id, r] of rows) if (!keepIds.has(id)) { r.el.remove(); rows.delete(id); }
    const els = shown.map((j) => { let r = rows.get(j.id); if (!r) rows.set(j.id, r = rowOf(j)); else r.draw(); return r.el; });
    list.replaceChildren(...els, ...(q && !shown.length ? [empty('search', t('no_match'), '')] : []));
    const todo = S.queue.filter((j) => ['ready', 'error', 'cancelled'].includes(j.state)).length;
    goBtn.textContent = todo > 1 ? t('compress_n', { n: todo }) : t('compress');
    goBtn.disabled = !todo;
    drawTotals();
  };
  const onJob = (e) => { if (!main.isConnected) return off(); rows.get(e.detail?.id)?.draw(); if (e.detail?.state === 'done') drawTotals(); };
  const off = () => { removeEventListener('cp-queue', drawList); removeEventListener('cp-job', onJob); removeEventListener('cp-search', drawList); removeEventListener('keydown', keys); };
  const keys = (e) => {
    if (document.querySelector('sav-dialog[open]')) return;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'o') { e.preventDefault(); pickDevice(); }
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); compressAll(); }
  };
  addEventListener('cp-queue', drawList);
  addEventListener('cp-job', onJob);
  addEventListener('cp-search', drawList);
  addEventListener('keydown', keys);
  drawList();
  // the search of actions (⌘J), asked each time it opens: how many files to do, the choices not taken now (before any file too)
  commands([t('nav_compress'), () => {
    const todo = S.queue.filter((j) => ['ready', 'error', 'cancelled'].includes(j.state)).length;
    return [['file-up', t('open_file'), () => pickDevice(), 'Mod+O'], ['hard-drive', t('open_drive'), () => pickDrive()], todo ? ['shrink', todo > 1 ? t('compress_n', { n: todo }) : t('compress'), () => compressAll(), 'Mod+Enter'] : null,
      ...LEVELS.filter((l) => l !== allLevel.value).map((l) => ['gauge', `${t('level_all')} › ${t('lv_' + l)}`, () => { allLevel.value = l; allLevel.dispatchEvent(new Event('change')); }, null, t('lv_' + l + '_t')]),
      ...(S.user ? ['download', 'drive', 'both'] : []).filter((d) => d !== destSel.value).map((d) => [d === 'download' ? 'download' : 'hard-drive', `${t('dest')} › ${t('dest_' + d)}`, () => { destSel.value = d; destSel.dispatchEvent(new Event('change')); }])];
  }], [t('tl_title'), TOOLS.map((x) => [x[1], t(x[2]), () => useTool(x)])]);
  return () => off();
}

/** What went wrong, in words (the code of the engine when there is one; the last lines of ffmpeg go to the console). */
function errOf(e) {
  if (!e) return t('err_server');
  if (e.code === 'convert_failed' && e.message) console.warn('SavCompresser:', e.message);
  const k = 'err_' + (e.code || '');
  return has(k) ? t(k) : errText(e);
}

export { busy };
