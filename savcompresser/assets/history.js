/**
 * SavCompresser — the history (#/history, #/history/<kind>): the compressions of the account, the newest first, by day.
 * Each one: the file it came from and the result (names, formats, sizes, how much smaller), its quality level, when, how
 * long it took and where the result went; a line says when the original was kept because the result was not smaller. A result kept in SavDrive is shown there or opened in its app; a line can leave the history (the file stays where
 * it is). The files themselves were never kept here: a downloaded result is on the device that downloaded it.
 * At the top of the whole history, the running total of the account (only for the account to see: three numbers, kept
 * when the history is emptied): how much it has compressed, into how much, how much it saved.
 */
import { btn, confirm, drop, empty, h, icon, primary, put, toast, fail } from './ui.js';
import { getLang, t } from './i18n.js';
import { S, api, bytes, setCounts, sizeParts, took } from './store.js';
import { commands, go } from './account.js';
import { frame, head } from './shell.js';
import { FORMATS, tagOf } from './formats.js';
import { showInDrive } from './drive.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';

const KIND_ICON = { pdf: 'file-type', image: 'image', video: 'film', audio: 'audio-lines', document: 'file-text' };
const TITLE = { recent: 'nav_recent', all: 'nav_history', pdf: 'nav_pdfs', image: 'nav_images', video: 'nav_videos', audio: 'nav_audio', document: 'nav_documents' };
const APP_OF = { pdf: 'savpdfs', docx: 'savdocuments', odt: 'savdocuments', epub: 'savbooks', pptx: 'savpresentations', odp: 'savpresentations', xlsx: 'savspreadsheets', ods: 'savspreadsheets' };
const APP_NAME = { savpdfs: 'SavPdfs', savdocuments: 'SavDocuments', savbooks: 'SavBooks', savpresentations: 'SavPresentations', savspreadsheets: 'SavSpreadsheets' };
const pct = (a, b) => (a > 0 ? Math.max(0, Math.round((1 - b / a) * 100)) : 0);

const dayOf = (iso) => { const d = new Date(iso); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };
function dayLabel(iso) {
  const d = new Date(iso), now = new Date(), y = new Date(now); y.setDate(now.getDate() - 1);
  if (dayOf(iso) === dayOf(now.toISOString())) return t('today');
  if (dayOf(iso) === dayOf(y.toISOString())) return t('yesterday');
  return d.toLocaleDateString((getLang() === 'it' ? 'it-IT' : 'en-GB'), { weekday: 'long', day: 'numeric', month: 'long', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
}
/** How many results «Recent» shows. */
const RECENT = 30;
const timeOf = (iso) => new Date(iso).toLocaleTimeString((getLang() === 'it' ? 'it-IT' : 'en-GB'), { hour: '2-digit', minute: '2-digit' });

/** The menu of a compression of the history (its right click): where its result is, the app that opens it, out of the list. */
function jobActions(j, remove) {
  const app = APP_OF[j.out.fmt];
  return [
    j.driveId ? ['folder-open', t('show_drive'), () => showInDrive(j.driveId)] : null,
    j.driveId && app ? ['external-link', t('open_in', { app: APP_NAME[app] }), () => window.open(`../${app}/?savdrive=${encodeURIComponent(j.driveId)}`, '_blank', 'noopener')] : null,
    ['shrink', t('compress_again'), () => go('#/')],
    remove ? '-' : null,
    remove ? ['trash', t('remove_history'), () => remove(j)] : null,
  ];
}

/**
 * A compression as a line (the history, and «Recent» on the home): the result and the file it came from, the level, how
 * much smaller, when (day: with its day, on the home), where it went, and its buttons. remove: how it leaves the list (none on the home).
 */
export function jobRow(j, remove, { day = false } = {}) {
  const where = j.dest === 'both' ? ['download', 'hard-drive'] : j.dest === 'drive' ? ['hard-drive'] : ['download'];
  const el = h('div.hrow', { tabindex: 0 },
    h('span.jic', { 'data-kind': j.kind }, icon(KIND_ICON[j.kind] || 'file'), h('span.jtag', tagOf(j.out.fmt || '?'))),
    h('div.hname', h('b', { title: j.out.name }, j.out.name), h('small.muted', { title: j.src.name }, j.kept ? `${bytes(j.src.size)} · ${t('kept_original')}` : `${bytes(j.src.size)} → ${bytes(j.out.size)}`)),
    h('span.htags', h('span.tag', t('lv_' + (j.level || 'medium') + '_s')), j.kept ? h('sav-badge', { variant: 'neutral', appearance: 'soft', pill: true }, '0%') : h('sav-badge', { variant: 'success', appearance: 'soft', pill: true }, '−' + pct(j.src.size, j.out.size) + '%')),
    h('small.muted.hwhen', day ? dayLabel(j.created) + ' · ' : '', timeOf(j.created), j.ms ? ' · ' + took(j.ms) : ''),
    h('span.hwhere', { title: t('where_' + (j.dest === 'both' ? 'both' : j.dest === 'drive' ? 'drive' : 'download')) }, where.map((w) => icon(w))),
    // its ⋮: the same menu as its right click, as a row of SavDrive
    h('div.hacts', drop(h('sav-button', { icon: 'ellipsis-vertical', label: t('more'), title: t('more'), appearance: 'ghost', variant: 'neutral', square: true, size: 'sm' }), () => jobActions(j, remove), { placement: 'bottom-end', label: j.out.name })));
  // its right click, a long press, Shift F10 and «For the selection» of ⌘J: the menu of SavOffice at the pointer, with
  // what any page can do after these items (as on a card of SavDocuments)
  el.soMenu = () => jobActions(j, remove);
  return el;
}

export async function historyScreen(root, kind = 'all') {
  if (!TITLE[kind]) kind = 'all';
  // recent: the latest results, the newest first, each with its day (as «Recent» in SavPdfs); the rest: the history by day
  const recent = kind === 'recent';
  const main = frame(root, kind === 'all' ? 'history' : kind);
  document.title = t(TITLE[kind]) + ' – SavCompresser';
  const list = h('div.hlist', skeleton('rows', { head: false, n: 6 }));
  const clearBtn = btn(h('span.lbl', t('clear_history')), { icon: 'trash-2', appearance: 'ghost', size: 'sm', label: t('clear_history'), onclick: async () => {
    if (!(await confirm(t('clear_history_q'), t('clear_history_t'), t('clear_history')))) return;
    try { setCounts(await api('cp.jobs.clear', {})); jobs = []; draw(); toast(t('history_cleared'), 'success'); } catch (e) { fail(e); }
  } });
  const sums = h('div.htotals', { hidden: true });
  put(main, head(t(TITLE[kind]), recent ? null : clearBtn), h('p.muted.hnote', t(recent ? 'recent_note' : 'history_note')), kind === 'all' ? sums : null, list);
  let jobs = [];
  try { const r = await api('cp.jobs', undefined, { kind: recent ? 'all' : kind }); jobs = (r.jobs || []).slice(0, recent ? RECENT : undefined); setCounts(r); } catch (e) { if (!main.isConnected) return () => {}; throw e; }

  const remove = async (j) => {
    try { setCounts(await api('cp.job.remove', { ids: [j.id] })); jobs = jobs.filter((x) => x.id !== j.id); draw(); toast(t('removed_history'), 'neutral'); } catch (e) { fail(e); }
  };
  const rowOf = (j) => jobRow(j, remove);
  // the running total: shown once something came out smaller
  const drawSums = () => {
    const x = S.totals;
    sums.hidden = !x?.files;
    if (!x?.files) return;
    const stat = (label, n, icon, more) => { const [v, unit] = sizeParts(n); return h('sav-stat', { label, value: v, unit, icon, ...more }); };
    const since = x.since ? new Date(x.since).toLocaleDateString((getLang() === 'it' ? 'it-IT' : 'en-GB'), { day: 'numeric', month: 'long', year: 'numeric' }) : '';
    put(sums,
      stat(t('tot_in'), x.in, 'files', { caption: t(x.files === 1 ? 'tot_files_1' : 'tot_files', { n: x.files.toLocaleString((getLang() === 'it' ? 'it-IT' : 'en-GB')) }) }),
      stat(t('tot_out'), x.out, 'shrink', { caption: since ? t('tot_since', { d: since }) : '' }),
      stat(t('tot_saved'), x.in - x.out, 'trending-down', { change: '−' + pct(x.in, x.out) + '%', trend: 'down', invert: true }));
  };
  const draw = () => {
    if (!main.isConnected) return off();
    drawSums();
    const q = (S.homeQ || '').trim().toLowerCase(), shown = jobs.filter((j) => !q || j.out.name.toLowerCase().includes(q) || j.src.name.toLowerCase().includes(q));
    clearBtn.hidden = !jobs.length;
    if (!jobs.length) { put(list, empty('history', t('history_empty'), t('history_empty_t'), h('div.prow.center', primary(t('compress_a_file'), { icon: 'shrink', href: '#/' })))); return; }
    if (!shown.length) { put(list, empty('search', t('no_match'), '')); return; }
    const out = [];
    let day = '';
    if (recent) { put(list, shown.map((j) => jobRow(j, remove, { day: true })), jobs.length >= RECENT ? h('div.prow.center.hmore', btn(t('all_history'), { appearance: 'ghost', 'icon-end': 'arrow-right', href: '#/history' })) : null); return; }
    for (const j of shown) { const d = dayOf(j.created); if (d !== day) { day = d; out.push(h('h2.hday', dayLabel(j.created))); } out.push(rowOf(j)); }
    put(list, out);
  };
  const off = () => removeEventListener('cp-search', draw);
  addEventListener('cp-search', draw);
  draw();
  commands([t(TITLE[kind]), () => [!recent && jobs.length ? ['trash-2', t('clear_history'), () => clearBtn.click()] : null]]);
  return off;
}

export { FORMATS };
