/**
 * SavConverter — the page of the converter (#/): the files to convert, each with the format it becomes, and what happens
 * to them. As the home of SavPdfs: «Tools» at the top (the usual conversions: HEIC → JPG, Word → PDF, a video → GIF…),
 * under them the list when it has files, otherwise the latest conversions («Recent») and where files come from.
 *
 * A row: the file (its kind and format), «→», the format of the result (grouped as the menu of targets of formats.js),
 * the options of that conversion, then its state: waiting, the bar while it converts, the result (size, time, Download,
 * Save in SavDrive, Open in the app of SavOffice that reads it) or what went wrong (Try again).
 * Above the list: one format for all of them, several pictures in one PDF, where the results go (download, SavDrive, both)
 * and «Convert». The conversions run in runner.js and go on while the person moves around the app.
 */
import { btn, dialog, drop, empty, h, icon, iconBtn, inApp, primary, put, select, toast, touch, K, errText, mobile } from './ui.js';
import { t, has } from './i18n.js';
import { S, api, bytes, took } from './store.js';
import { commands, prefs, setPrefs } from './account.js';
import { jobRow } from './history.js';
import { TOOLS, toolsRow, useTool } from './tools.js';
import { frame, head } from './shell.js';
import { APP_NAME, APP_OF, FORMATS, MERGE_TO, labelOf, nameOf, readable, tagOf, targets } from './formats.js';
import { changed, enqueue, pickDevice, pickDrive, pickFolder } from './files.js';
import { busy, dropResults, joinable, keep, optionsOf, start, stop } from './runner.js';
import { blockOf, jobBlock, loadSupport, readBlock, support } from './support.js';

const KIND_ICON = { document: 'file-text', image: 'image', video: 'film', audio: 'audio-lines' };
const READ_ICON = { pdf: 'file-type', slides: 'presentation', sheet: 'table', subs: 'captions', contacts: 'contact', calendar: 'calendar', data: 'file-code', archive: 'file-archive' };
const FMT_ICON = { savwhi: 'pen-tool', savdia: 'workflow', drawio: 'workflow', savnot: 'notebook-pen', savtas: 'list-checks' };
export const iconOf = (fmt) => FMT_ICON[fmt] || READ_ICON[FORMATS[fmt]?.read] || KIND_ICON[FORMATS[fmt]?.kind] || 'file';
const GROUPS = { doc: 'g_doc', slides: 'g_slides', sheet: 'g_sheet', pages: 'g_pages', app: 'g_app', image: 'g_image', video: 'g_video', audio: 'g_audio',
  anim: 'g_anim', frames: 'g_frames', subs: 'g_subs', ocr: 'g_ocr', contacts: 'g_contacts', calendar: 'g_calendar' };
/** The name of a target in its menu: what it is when the format alone does not say it (a PDF that can be searched, an animated GIF). */
const targetName = (x) => (x.group === 'ocr' && x.to === 'pdf' ? t('t_pdf_ocr') : x.group === 'anim' ? t('t_anim', { f: tagOf(x.to) }) : x.group === 'frames' ? t('t_frames', { f: tagOf(x.to) }) : nameOf(x.to));

/** The menu of the formats a job can become, grouped; those this browser cannot make are there, greyed, and say so. */
function targetSelect(job, onpick) {
  const list = targets(job.from).map((x) => ({ ...x, no: x.to !== job.to && !!blockOf(job.from, x.to, job.opt, job.anim) }));
  const groups = [];
  for (const x of list) { let g = groups.find((y) => y.k === x.group); if (!g) groups.push(g = { k: x.group, items: [] }); g.items.push(x); }
  const s = h('sav-select', { 'sheet-on-mobile': true, size: 'sm', value: job.to, 'aria-label': t('to_format'), class: 'tsel' },
    groups.map((g) => h('optgroup', { label: t(GROUPS[g.k] || 'g_doc') }, g.items.map((x) => h('option', { value: x.to, disabled: x.no || null }, `${targetName(x)}${x.no ? ' · ' + t('nb_short') : x.experimental ? ' · ' + t('experimental') : ''}`)))));
  s.addEventListener('change', () => onpick(String(s.value)));
  return s;
}

/** The note under a row: what the conversion keeps or loses (a PDF as text, pictures of the pages…). */
function noteOf(job) {
  const x = targets(job.from).find((y) => y.to === job.to);
  return x?.note && has(x.note) ? t(x.note) : '';
}

export async function convertScreen(root) {
  await loadSupport(); // what this browser can do (support.js): asked once
  const main = frame(root, 'convert');
  document.title = t('nav_convert') + ' – SavConverter';
  const rows = new Map();

  // the tools, as the ones of SavPdfs (tools.js)
  const tools = toolsRow();

  // ---------------------------------------------------------------- empty: the latest conversions, where files come from
  const zone = h('sav-dropzone.czone', { multiple: true, label: t(touch ? 'drop_tap' : 'drop_label'), help: t('drop_help') });
  zone.addEventListener('change', (e) => { const f = [...(e.detail?.files || zone.files || [])]; zone.formResetCallback?.(); enqueue(f); });
  const engineNote = h('sav-alert.enote', { variant: 'neutral', appearance: 'soft' }, h('sav-icon', { name: 'cpu', slot: 'icon' }), t('engine_note'));
  import('./engines/media.js').then(async (m) => { if (await m.engineReady()) engineNote.remove(); }).catch(() => {});
  // «Recent»: the last conversions of the account (the history), with «All the history»
  const recent = h('div.recent', { hidden: true });
  let recentAt = 0;
  const drawRecent = async () => {
    if (!S.user || Date.now() - recentAt < 3000) return;
    recentAt = Date.now();
    try {
      const r = await api('cv.jobs', undefined, { kind: 'all' });
      const list = (r.jobs || []).slice(0, mobile() ? 3 : 5);
      recent.hidden = !list.length;
      put(recent, h('div.rhead', h('h2.hsub', t('recent')), btn(t('all_recent'), { size: 'sm', appearance: 'ghost', 'icon-end': 'arrow-right', href: '#/recent' })), h('div.hlist', list.map((j) => jobRow(j, null, { day: true }))));
    } catch { recent.hidden = true; }
  };
  // installed on a phone: the other two ways in are under it, and the button + waits for the first file
  const ways = inApp() && S.user ? h('div.cways', btn('SavDrive', { icon: 'hard-drive', onclick: () => pickDrive() }), btn(t('a_folder'), { icon: 'folder-up', onclick: () => pickFolder() })) : null;
  const emptyBox = h('div.cempty', recent, h('h2.hsub', t('open_files')), zone, ways, engineNote, h('p.muted.small.privacy', icon('shield'), ' ', t('privacy_note')));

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
  const goBtn = primary(t('convert'), { icon: 'arrow-right-left', onclick: () => convertAll() });
  const allBox = h('div.allfmt');
  const mergeSw = h('sav-switch', { size: 'sm', checked: S.merge || null, title: t('merge_t') }, t('merge'));
  mergeSw.addEventListener('change', () => { S.merge = mergeSw.checked; });
  const bar = h('div.cbar', h('div.cbar-l', allBox, mergeSw), h('div.cbar-r', h('span.flabel.destl', t('dest')), destSel, goBtn));
  const list = h('div.jlist');
  const clearBtn = btn(h('span.lbl', t('clear_list')), { icon: 'list-x', appearance: 'ghost', size: 'sm', label: t('clear_list'), onclick: () => { dropResults(S.queue.filter((j) => j.state !== 'running' && j.state !== 'waiting')); S.queue = S.queue.filter((j) => j.state === 'running' || j.state === 'waiting'); changed(); } });
  // «Open a file» at the top right, as in SavDocuments and SavPdfs (SavDrive and a folder are in «New» and in ⌘J)
  const openBtn = btn(h('span.lbl', t('open_file')), { icon: 'file-up', size: 'sm', appearance: 'outline', variant: 'neutral', label: t('open_file'), onclick: () => pickDevice() });
  const listBox = h('div.cfull', bar, list);
  const title = head(t('nav_convert'), clearBtn, inApp() ? null : openBtn);
  put(main, title, tools, emptyBox, listBox);

  const convertAll = () => {
    const todo = S.queue.filter((j) => j.to && ['ready', 'error', 'cancelled'].includes(j.state));
    if (!todo.length) { toast(t(S.queue.length ? 'nothing_todo' : 'add_first'), 'neutral'); return; }
    const no = todo.filter((j) => jobBlock(j)), ok = todo.filter((j) => !no.includes(j));
    if (no.length) {
      dialog({ title: t('nb_title'), width: '32rem', body: [h('p', t('nb_text')), h('ul.clist.nbl', no.slice(0, 6).map((j) => h('li', h('b', `${j.name} → ${tagOf(j.to)}`), h('br'), h('small.muted', t('nb_' + jobBlock(j)))))), no.length > 6 ? h('p.muted.small', '+' + (no.length - 6)) : null],
        actions: ok.length ? [{ label: t('cancel') }, { label: t('nb_others'), primary: true, run: () => go(ok) }] : [{ label: t('close'), primary: true }] });
      return;
    }
    go(todo);
  };
  const go = (todo) => {
    const exp = todo.filter((j) => targets(j.from).find((x) => x.to === j.to)?.experimental);
    if (exp.length && !S.expOk) {
      dialog({ title: t('exp_conv_title'), width: '30rem', body: [h('p', t('exp_conv_text')), h('ul.clist', exp.slice(0, 5).map((j) => h('li', `${j.name} → ${tagOf(j.to)}`)))], actions: [{ label: t('cancel') }, { label: t('convert_anyway'), primary: true, run: () => { S.expOk = true; start(todo); } }] });
      return;
    }
    start(todo);
  };

  /** «One format for all»: the targets every waiting file can become. */
  const drawAll = () => {
    const ready = S.queue.filter((j) => ['ready', 'error', 'cancelled'].includes(j.state) && j.to);
    // the switch appears when at least two pictures become the same format that can hold them all
    const joins = S.queue.filter(joinable);
    mergeSw.checked = !!S.merge; // a tool can turn it on («Pictures to PDF»)
    mergeSw.hidden = !MERGE_TO.some((to) => joins.filter((j) => j.to === to).length > 1);
    // with nothing to choose for all, the left of the bar says what is in the list (never an empty strip)
    const none = () => { const n = S.queue.length; put(allBox, n > 1 ? h('span.qsum', t('res_files', { n, s: bytes(S.queue.reduce((a, j) => a + (j.size || 0), 0)) })) : null); bar.firstChild.hidden = n < 2 && mergeSw.hidden; };
    bar.firstChild.hidden = false;
    if (ready.length < 2) { none(); return; }
    let common = null;
    for (const j of ready) { const set = new Set(targets(j.from).map((x) => x.to)); common = common ? common.filter((x) => set.has(x)) : [...set]; }
    common = (common || []).filter((x) => ready.every((j) => !blockOf(j.from, x, j.opt, j.anim)));
    if (!common.length) { none(); return; }
    const same = ready.every((j) => j.to === ready[0].to) ? ready[0].to : '';
    put(allBox, select(null, [['', t('all_to')], ...common.map((x) => [x, nameOf(x)])], same, (v) => { if (!v) return; for (const j of ready) j.to = v; changed(); }, { 'aria-label': t('all_to'), class: 'allsel' }));
  };

  // ---------------------------------------------------------------- a row
  const stageText = (j) => {
    if (j.stage === 'engine' && j.load) { const [a, b] = j.load; return a >= b ? t('st_engine_start') : t('st_engine', { a: bytes(a), b: bytes(b) }); }
    if (j.stage === 'engine') return t('st_engine_start');
    if (j.stage === 'reading') return t('st_reading');
    if (j.stage === 'ocr') return j.progress > 0.01 ? t('st_ocr_p', { p: Math.round(j.progress * 100) }) : t('st_ocr');
    return j.progress > 0.01 ? t('st_converting_p', { p: Math.round(j.progress * 100) }) : t('st_converting');
  };
  const openApp = (j) => {
    const app = APP_OF[j.result.ext];
    if (!app) return;
    if (j.driveId) { window.open(`../${app}/?savdrive=${encodeURIComponent(j.driveId)}`, '_blank', 'noopener'); return; }
    if (app === 'savpdfs' && window.SavOffice?.openInPdfs) { window.SavOffice.openInPdfs(j.result.blob, j.result.name); return; }
    window.SavOffice?.handTo?.(app, j.result.blob, j.result.name);
  };
  const preview = (j) => {
    const url = URL.createObjectURL(j.result.blob), kind = FORMATS[j.result.ext]?.kind, ext = j.result.ext;
    const body = ['png', 'jpg', 'webp', 'avif', 'gif', 'bmp', 'ico', 'svg'].includes(ext) ? h('img.pvimg', { src: url, alt: j.result.name })
      : kind === 'video' && ['mp4', 'webm', 'mov', 'mkv'].includes(ext) ? h('video.pvmedia', { src: url, controls: true, playsinline: true })
      : kind === 'audio' ? h('audio.pvaudio', { src: url, controls: true }) : null;
    if (!body) return;
    dialog({ title: j.result.name, width: '52rem', body: h('div.pvbox', body), actions: [{ label: t('close') }, { label: t('download'), icon: 'download', primary: true, run: () => keep(j, 'download') }], onclose: () => URL.revokeObjectURL(url) });
  };
  const canPreview = (j) => j.result && (['png', 'jpg', 'webp', 'avif', 'gif', 'bmp', 'ico', 'svg', 'mp4', 'webm', 'mov', 'mkv'].includes(j.result.ext) || FORMATS[j.result.ext]?.kind === 'audio');

  /** The ⋮ of a result: what else it can do (preview, SavDrive, the app of SavOffice that opens it), as in SavCompresser. */
  const resultMore = (j, app) => drop(h('sav-button', { icon: 'ellipsis-vertical', label: t('more'), title: t('more'), appearance: 'ghost', variant: 'neutral', square: true, size: 'sm' }), () => [
    canPreview(j) ? ['eye', t('preview'), () => preview(j)] : null,
    j.saved?.drive ? ['folder-open', t('show_drive'), () => import('./drive.js').then((m) => m.showInDrive(j.driveId))] : ['hard-drive', t('save_drive'), () => keep(j, 'drive')],
    app ? ['external-link', t('open_in', { app: APP_NAME[app] }), () => openApp(j)] : null,
  ], { placement: 'bottom-end', label: j.result.name });

  function rowOf(j) {
    const r = { el: h('sav-card.jrow', { appearance: 'outlined', 'data-id': j.id }) };
    r.draw = () => {
      const run = j.state === 'running', wait = j.state === 'waiting', done = j.state === 'done', bad = j.state === 'error', off = j.state === 'cancelled', unsup = j.state === 'unsupported';
      const from = h('div.jfile', h('span.jic', { 'data-kind': j.kind }, icon(j.combo ? 'images' : iconOf(j.from)), h('span.jtag', j.combo ? '+' + j.combo.length : j.from ? tagOf(j.from) : '?')),
        h('div.jname', h('b', { title: j.name }, j.name), ' ', h('small', [bytes(j.size), j.from ? labelOf(j.from) : t('unknown_format')].join(' · '))));
      const why = unsup ? j.why : !run && !wait && !done && jobBlock(j); // what this browser lacks for it
      const pick = unsup ? h('span.muted.small', t(j.why ? 'nb_title' : 'err_unsupported')) : (j.combo || run || wait || done) ? h('span.jto', tagOf(j.to)) : targetSelect(j, (v) => { j.to = v; j.opt = {}; r.draw(); drawAll(); });
      const opts = !unsup && !run && !wait && !done && hasOptions(j) ? iconBtn('sliders-horizontal', t('options'), () => optionsDialog(j, r)) : null;
      const remove = run ? iconBtn('square', t('stop'), () => stop(j)) : wait ? iconBtn('x', t('stop'), () => stop(j)) : iconBtn('x', t('remove'), () => { dropResults([j]); S.queue = S.queue.filter((x) => x !== j); changed(); });
      let state = null;
      if (run) state = h('div.jstate', h('sav-progress-bar', { value: Math.round((j.progress || 0) * 100), indeterminate: !j.progress || j.stage === 'engine' && !j.load ? true : null, style: '--height:6px', label: stageText(j) })); // the bar says what happens (its label), once
      else if (wait) state = h('div.jstate', h('small.muted', icon('clock'), ' ', t('st_waiting')));
      else if (done) {
        const app = APP_OF[j.result.ext];
        state = h('div.jstate.ok', h('small.jok', icon('circle-check'), ' ', j.result.count ? t('res_files', { n: j.result.count, s: bytes(j.result.blob.size) }) : bytes(j.result.blob.size), ' · ', took(j.ms || 0), j.saved?.drive ? [' · ', icon('hard-drive'), ' SavDrive'] : null),
          h('div.jacts', btn(t('download'), { icon: 'download', size: 'sm', variant: 'primary', appearance: 'soft', onclick: () => keep(j, 'download') }), resultMore(j, app)));
      } else if (bad) state = h('div.jstate', h('small.jbad', icon('circle-alert'), ' ', errOf(j.error)), btn(t('retry'), { size: 'sm', appearance: 'ghost', onclick: () => start([j]) }));
      else if (off) state = h('div.jstate', h('small.muted', t('cancelled')), btn(t('retry'), { size: 'sm', appearance: 'ghost', onclick: () => start([j]) }));
      const note = !why && !unsup && !done && !run && noteOf(j);
      const exp = !done && targets(j.from).find((x) => x.to === j.to)?.experimental;
      put(r.el, h('div.jmain', from, h('span.jarrow', icon('arrow-right')), h('div.jpick', pick, opts), state, h('div.jx', remove)),
        why ? h('div.jnote', h('small.jwarn', icon('circle-alert'), ' ', t('nb_' + why)))
          : note || exp ? h('div.jnote', exp ? h('sav-badge', { variant: 'warning', appearance: 'soft', pill: true }, t('experimental')) : null, note ? h('small.muted', note) : null) : null);
      r.el.classList.toggle('running', run);
      r.el.classList.toggle('done', done);
      r.el.classList.toggle('bad', bad || unsup);
    };
    r.draw();
    return r;
  }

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
    // what can start here (what this browser cannot do says why under its file, and is not counted)
    const todo = S.queue.filter((j) => j.to && ['ready', 'error', 'cancelled'].includes(j.state) && !jobBlock(j)).length;
    goBtn.textContent = todo > 1 ? t('convert_n', { n: todo }) : t('convert');
    goBtn.disabled = !todo;
    drawAll();
  };
  const onJob = (e) => { if (!main.isConnected) return off(); rows.get(e.detail?.id)?.draw(); };
  const off = () => { removeEventListener('cv-queue', drawList); removeEventListener('cv-job', onJob); removeEventListener('cv-search', drawList); removeEventListener('keydown', keys); };
  const keys = (e) => {
    if (document.querySelector('sav-dialog[open]')) return;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'o') { e.preventDefault(); pickDevice(); }
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); convertAll(); }
  };
  addEventListener('cv-queue', drawList);
  addEventListener('cv-job', onJob);
  addEventListener('cv-search', drawList);
  addEventListener('keydown', keys);
  drawList();
  // the search of actions (⌘J), asked each time it opens: how many files to do, the choices not taken now (before any file too)
  commands([t('nav_convert'), () => {
    const todo = S.queue.filter((j) => j.to && ['ready', 'error', 'cancelled'].includes(j.state) && !jobBlock(j)).length;
    return [['file-up', t('open_file'), () => pickDevice(), 'Mod+O'], ['hard-drive', t('open_drive'), () => pickDrive()], todo ? ['arrow-right-left', todo > 1 ? t('convert_n', { n: todo }) : t('convert'), () => convertAll(), 'Mod+Enter'] : null,
      ...(S.user ? ['download', 'drive', 'both'] : []).filter((d) => d !== destSel.value).map((d) => [d === 'download' ? 'download' : 'hard-drive', `${t('dest')} › ${t('dest_' + d)}`, () => { destSel.value = d; destSel.dispatchEvent(new Event('change')); }])];
  }], [t('tl_title'), TOOLS.map((x) => [x[1], t(x[2]), () => useTool(x)])]);
  return () => off();
}

/** What went wrong, in words (the code of the engine when there is one; the last lines of ffmpeg go to the console). */
function errOf(e) {
  if (!e) return t('err_server');
  if (e.code === 'convert_failed' && e.message) console.warn('SavConverter:', e.message);
  const k = 'err_' + (e.code || '');
  return has(k) ? t(k) : errText(e);
}

/** Whether a conversion has options worth a window. */
function hasOptions(j) {
  const f = FORMATS[j.from], toK = FORMATS[j.to]?.kind, x = targets(j.from).find((y) => y.to === j.to), g = x?.group;
  if (f?.read === 'media') return g !== 'subs';
  if (f?.read === 'image') return !((j.from === 'gif' || j.from === 'webp') && toK === 'video');
  if (f?.read === 'archive') return true;
  if (f?.read === 'pdf') return ['pages', 'doc', 'ocr'].includes(g) || j.to === 'cbz';
  if (f?.read === 'slides') return g === 'pages';
  if (f?.read === 'contacts') return j.to === 'csv' || j.to === 'vcf';
  if (f?.read === 'apps') return (['savwhi', 'savdia', 'drawio'].includes(j.from) && ['png', 'jpg', 'webp'].includes(j.to)) || (j.from === 'savnot' && g === 'pages');
  return false;
}

/** The options of one conversion: what fits its kind; «for every file like this one» and «as the default» too. */
function optionsDialog(j, r) {
  const o = optionsOf(j), toK = FORMATS[j.to]?.kind, from = FORMATS[j.from], fromK = from?.kind, out = {}, rows = [];
  const group = targets(j.from).find((y) => y.to === j.to)?.group;
  const noOcr = !!support() && !support().ocr; // this browser cannot run the OCR: its choices say so
  const row = (label, help, control) => h('div.orow', h('div.orow-t', h('b', label), help ? h('small', help) : null), h('div.orow-c', control));
  const sel = (k, label, help, options, v) => { out[k] = v; rows.push(row(label, help, select(null, options, String(v), (x) => { out[k] = /^\d+(\.\d+)?$/.test(x) ? +x : x; }, { 'aria-label': label }))); };
  /** A number of seconds (or another number), written by hand. */
  const num = (k, label, help, v, { min = 0, max = 86400, step = 1 } = {}) => {
    out[k] = v;
    const i = h('sav-input', { type: 'number', size: 'sm', min, max, step, value: String(v), 'aria-label': label, class: 'onum' });
    i.addEventListener('input', () => { const n = parseFloat(String(i.value).replace(',', '.')); out[k] = Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : 0; });
    rows.push(row(label, help, i));
    return i;
  };
  const colour = (k, label, help, v, swatches) => {
    out[k] = v;
    const cp = h('sav-color-picker', { value: v, size: 'sm', swatches, 'aria-label': label });
    cp.addEventListener('change', (e) => { const x = String(e.detail?.value ?? cp.value); if (/^#[0-9a-f]{6}$/i.test(x)) out[k] = x; });
    rows.push(row(label, help, cp));
  };
  const lang = () => sel('ocrLang', t('o_ocr_lang'), t('o_ocr_lang_t'), [['ita+eng', t('ocr_ita_eng')], ['ita', t('ocr_ita')], ['eng', t('ocr_eng')]], o.ocrLang || 'ita+eng');
  const media = from?.read === 'media';
  const anim = media && (group === 'anim'), framesOut = media && group === 'frames';
  const videoOut = media && toK === 'video';
  const audioToVideo = fromK === 'audio' && toK === 'video';
  // ---------------------------------------------------------------- videos and sounds
  if (videoOut && !audioToVideo) {
    sel('quality', t('o_vquality'), t('o_vquality_t'), [['fast', t('q_fast')], ['balanced', t('q_balanced')], ['small', t('q_small')]], typeof o.quality === 'string' ? o.quality : 'balanced');
    const c = h('sav-switch', { checked: o.compat || null, 'aria-label': t('o_compat') });
    out.compat = !!o.compat;
    c.addEventListener('change', () => { out.compat = c.checked; });
    rows.push(row(t('o_compat'), t('o_compat_t'), c));
  }
  if (anim) {
    num('start', t('o_start'), t('o_start_t'), +o.start || 0, { max: 86400, step: 0.5 });
    num('length', t('o_length'), t('o_length_t'), +o.length || 0, { max: 3600, step: 0.5 });
    sel('fps', t('o_fps'), t('o_fps_t'), [['8', '8'], ['12', '12'], ['15', '15'], ['24', '24']], o.fps || 12);
  }
  if (framesOut) {
    out.frames = o.frames === 'one' ? 'one' : 'every';
    const every = h('div', { hidden: out.frames !== 'every' || null }), at = h('div', { hidden: out.frames !== 'one' || null });
    const mode = h('sav-radio-group', { appearance: 'buttons', size: 'sm', value: out.frames, 'aria-label': t('o_frames'), class: 'segm' }, [['every', t('o_frames_every')], ['one', t('o_frames_one')]].map(([v, l]) => h('sav-radio', { value: v }, l)));
    rows.push(row(t('o_frames'), t('o_frames_t'), mode));
    sel('every', t('o_every'), t('o_every_t'), [['1', '1 s'], ['2', '2 s'], ['5', '5 s'], ['10', '10 s'], ['30', '30 s'], ['60', '1 min']], o.every || 5);
    every.append(rows.pop());
    num('at', t('o_at'), t('o_at_t'), +o.at || 0, { step: 0.5 });
    at.append(rows.pop());
    rows.push(every, at);
    mode.addEventListener('change', () => { out.frames = mode.value; every.hidden = out.frames !== 'every'; at.hidden = out.frames !== 'one'; });
  }
  if ((videoOut || audioToVideo || anim || framesOut)) sel('height', anim ? t('o_anim_size') : t('o_height'), audioToVideo ? t('o_height_av') : anim ? t('o_anim_size_t') : t('o_height_t'),
    audioToVideo ? [['480', '480p'], ['720', '720p'], ['1080', '1080p']] : [['0', anim ? t('o_anim_auto') : t('o_same')], ['1080', '1080p'], ['720', '720p'], ['480', '480p'], ['360', '360p'], ...(anim ? [['240', '240p']] : [])], audioToVideo ? (o.height || 720) : o.height || 0);
  if (toK === 'audio' || audioToVideo || (videoOut && !anim)) if (!['wav', 'flac', 'aiff'].includes(j.to)) sel('audioRate', t('o_arate'), t('o_arate_t'), [['128', '128 kbps'], ['192', '192 kbps'], ['256', '256 kbps'], ['320', '320 kbps']], o.audioRate || 192);
  if (audioToVideo) {
    out.bg = o.bg || 'wave';
    const pic = h('div.prow.wrap', { hidden: out.bg !== 'picture' || null });
    const picName = h('small.muted', o.picture?.name || t('o_no_picture'));
    pic.append(btn(t('o_pick_picture'), { size: 'sm', icon: 'image', onclick: () => { const i = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*' }); i.addEventListener('change', () => { if (i.files?.[0]) { out.picture = i.files[0]; picName.textContent = i.files[0].name; } }, { once: true }); i.click(); } }), picName);
    const bg = h('sav-radio-group', { appearance: 'buttons', size: 'sm', value: out.bg, 'aria-label': t('o_bg'), class: 'segm' }, [['wave', t('o_bg_wave')], ['picture', t('o_bg_picture')], ['colour', t('o_bg_colour')]].map(([v, l]) => h('sav-radio', { value: v }, l)));
    bg.addEventListener('change', () => { out.bg = bg.value; pic.hidden = out.bg !== 'picture'; });
    rows.push(row(t('o_bg'), t('o_bg_t'), h('div.ostack', bg, pic)));
    colour('colour', t('o_colour'), t('o_colour_t'), o.colour || '#0b7d47', '#0b7d47 #1c1c1c #ffffff #1d4e89 #b3261e #5b4cf0');
  }
  // ---------------------------------------------------------------- pictures
  const pics = from?.read === 'image', imgOut = pics && toK === 'image' && !(S.merge && ['gif', 'webp'].includes(j.to)), pagesOut = ['png', 'jpg', 'webp'].includes(j.to) && (['pdf', 'slides'].includes(from?.read) || j.from === 'savnot');
  const drawing = ['savwhi', 'savdia', 'drawio'].includes(j.from) && ['png', 'jpg', 'webp'].includes(j.to);
  const slideshow = pics && (toK === 'video' || (S.merge && ['gif', 'webp'].includes(j.to)));
  if ((imgOut || pagesOut || drawing) && ['jpg', 'webp', 'avif'].includes(j.to)) {
    out.quality = typeof o.quality === 'number' ? o.quality : 0.9;
    const q = h('sav-range', { min: 30, max: 100, step: 5, value: Math.round(out.quality * 100), 'show-value': true, unit: '%', 'aria-label': t('o_iquality') });
    q.addEventListener('change', () => { out.quality = +q.value / 100; });
    rows.push(row(t('o_iquality'), t('o_iquality_t'), q));
  }
  if ((imgOut && j.to !== 'ico') || drawing) sel('maxSide', t('o_max'), t('o_max_t'), [['0', t('o_same')], ['4096', '4096 px'], ['2048', '2048 px'], ['1600', '1600 px'], ['1080', '1080 px'], ['800', '800 px'], ['512', '512 px']], o.maxSide || 0);
  if (imgOut && (j.to === 'jpg' || j.to === 'bmp')) colour('background', t('o_bgcolor'), t('o_bgcolor_t'), o.background || '#ffffff', '#ffffff #000000 #f4f4f4');
  if (imgOut && j.to === 'ico') {
    out.icoSizes = o.icoSizes || [16, 32, 48, 256];
    const g = h('div.prow.wrap', [16, 24, 32, 48, 64, 128, 256].map((sz) => { const c = h('sav-checkbox', { checked: out.icoSizes.includes(sz) || null, size: 'sm' }, String(sz)); c.addEventListener('change', () => { out.icoSizes = c.checked ? [...out.icoSizes, sz] : out.icoSizes.filter((x) => x !== sz); }); return c; }));
    rows.push(row(t('o_ico'), t('o_ico_t'), g));
  }
  if (slideshow) {
    sel('secs', t('o_secs'), t('o_secs_t'), [['1', '1 s'], ['2', '2 s'], ['3', '3 s'], ['5', '5 s'], ['10', '10 s']], o.secs || (S.merge ? 3 : 5));
    sel('height', t('o_height'), t('o_slides_size_t'), [['480', '480p'], ['720', '720p'], ['1080', '1080p']], o.height || 720);
    colour('colour', t('o_around'), t('o_around_t'), o.colour === '#0b7d47' ? '#000000' : o.colour || '#000000', '#000000 #ffffff #1c1c1c #0b7d47 #1d4e89');
  }
  if (pagesOut || j.to === 'cbz') sel('px', t('o_px'), t('o_px_t'), [['1000', '1000 px'], ['2000', '2000 px'], ['3000', '3000 px']], o.px || (j.to === 'cbz' ? 1800 : 2000));
  if ((pics || from?.read === 'archive') && j.to === 'pdf') {
    sel('fit', t('o_fit'), t('o_fit_t'), [['a4', 'A4'], ['letter', 'Letter'], ['image', t('o_fit_image')]], o.fit || (j.from === 'cbz' ? 'image' : 'a4'));
    if (pics && noOcr) rows.push(row(t('o_ocr_pdf'), t('nb_ocr'), h('sav-switch', { disabled: true, 'aria-label': t('o_ocr_pdf') })));
    else if (pics) {
      const sw = h('sav-switch', { checked: o.ocrPdf || null, 'aria-label': t('o_ocr_pdf') });
      out.ocrPdf = !!o.ocrPdf;
      rows.push(row(t('o_ocr_pdf'), t('o_ocr_pdf_t'), sw));
      lang();
      const lr = rows[rows.length - 1];
      lr.hidden = !out.ocrPdf;
      sw.addEventListener('change', () => { out.ocrPdf = sw.checked; lr.hidden = !sw.checked; });
    }
  }
  // ---------------------------------------------------------------- the text of pictures and scans (OCR)
  if (group === 'ocr') lang();
  if (from?.read === 'pdf' && group === 'doc') {
    if (noOcr) sel('ocr', t('o_ocr'), t('nb_ocr'), [['never', t('ocr_never')]], 'never');
    else { sel('ocr', t('o_ocr'), t('o_ocr_t'), [['auto', t('ocr_auto')], ['always', t('ocr_always')], ['never', t('ocr_never')]], o.ocr || 'auto'); lang(); }
  }
  // ---------------------------------------------------------------- contacts
  if (from?.read === 'contacts' && j.to === 'csv') sel('csvKind', t('o_csv_kind'), t('o_csv_kind_t'), [['google', 'Google'], ['outlook', 'Outlook']], o.csvKind || 'google');
  if (from?.read === 'contacts' && j.to === 'vcf') sel('vcard', t('o_vcard'), t('o_vcard_t'), [['3.0', 'vCard 3.0'], ['4.0', 'vCard 4.0']], o.vcard || '3.0');
  if (!rows.length) return;
  const all = h('sav-checkbox', { size: 'sm' }, t('o_all_like'));
  const def = h('sav-checkbox', { size: 'sm' }, t('o_default'));
  dialog({ title: t('options_of', { name: `${tagOf(j.from)} → ${tagOf(j.to)}` }), width: '34rem', body: [h('sav-card.ocard', { appearance: 'outlined' }, h('div.orows', rows)), h('div.stack.oafter', all, S.user ? def : null)],
    actions: [{ label: t('cancel') }, { label: t('apply'), primary: true, run: () => {
      const same = all.checked ? S.queue.filter((x) => x.from === j.from && x.to === j.to && !['running', 'waiting', 'done'].includes(x.state)) : [j];
      for (const x of same) x.opt = { ...x.opt, ...out };
      if (def.checked) {
        const p = {};
        if (out.quality && typeof out.quality === 'string') p.vQuality = out.quality;
        if ('height' in out && !audioToVideo && !anim && !slideshow) p.vHeight = out.height;
        if ('compat' in out) p.vCompat = out.compat;
        if (out.audioRate) p.aRate = out.audioRate;
        if (typeof out.quality === 'number') p.iQuality = out.quality;
        if ('maxSide' in out) p.iMax = out.maxSide;
        if (out.fit) p.pdfFit = out.fit;
        if (out.px) p.pagePx = out.px;
        if (out.ocrLang) p.ocrLang = out.ocrLang;
        setPrefs(p).catch(() => {});
      }
      changed();
      r.draw();
    } }] });
}

export { busy };
