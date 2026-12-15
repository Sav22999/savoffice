/**
 * The files to convert: where they come from (the device, a folder, SavDrive, dragged onto the page, the files of the
 * system for the installed app) and the list of the page of the converter (S.queue, event cv-queue).
 *
 *   job = {id, file, name, size, from, to, opt, state, progress, stage, result: {blob, ext, name, count}, error, ms,
 *          driveId, saved: {download, drive}}
 *     state: ready (waiting for its format) | unsupported (why: what this browser lacks, support.js) | running | done | error | cancelled
 */
import { toast } from './ui.js';
import { t } from './i18n.js';
import { S } from './store.js';
import { prefs } from './account.js';
import { ACCEPT, FORMATS, formatOf, kindOf, targets } from './formats.js';
import { blockOf, readBlock, webpMoves } from './support.js';

/** Files of the systems nobody chose, and their folders: left out without being counted. */
const JUNK = /^(\.DS_Store|Thumbs\.db|desktop\.ini|\._.*|\.localized)$/i, JUNK_DIR = /(^|\/)(__MACOSX|\.Spotlight-V100|\.Trashes|\.fseventsd)(\/|$)/;
const MAX_QUEUE = 300;
let seq = 0;

/** What a file of that format usually becomes (the last one chosen for that format wins). */
const USUAL = { pdf: 'docx', docx: 'pdf', doc: 'pdf', odt: 'pdf', rtf: 'docx', savdoc: 'pdf', md: 'pdf', html: 'pdf', txt: 'pdf', epub: 'pdf', fb2: 'epub', savboo: 'epub',
  pptx: 'pdf', ppt: 'pptx', odp: 'pdf', savpre: 'pdf', xlsx: 'csv', xls: 'xlsx', ods: 'xlsx', csv: 'xlsx', tsv: 'xlsx', savspr: 'xlsx',
  png: 'jpg', jpg: 'png', webp: 'jpg', avif: 'jpg', gif: 'mp4', bmp: 'png', ico: 'png', tiff: 'jpg', svg: 'png', heic: 'jpg',
  mp4: 'mp3', webm: 'mp4', mov: 'mp4', mkv: 'mp4', avi: 'mp4', wmv: 'mp4', flv: 'mp4', '3gp': 'mp4', mpeg: 'mp4', ts: 'mp4', ogv: 'mp4',
  mp3: 'wav', wav: 'mp3', m4a: 'mp3', aac: 'mp3', ogg: 'mp3', opus: 'mp3', flac: 'mp3', aiff: 'mp3', wma: 'mp3', amr: 'mp3', weba: 'mp3', caf: 'mp3',
  json: 'xlsx', savwhi: 'png', savdia: 'png', drawio: 'savdia', savnot: 'pdf', savtas: 'csv', vcf: 'csv', savcon: 'vcf', ics: 'csv', savcal: 'ics',
  srt: 'vtt', vtt: 'srt', ass: 'srt', sbv: 'srt', zip: 'pdf', cbz: 'pdf' };
/** The format it becomes when added: one this browser can make ('' when it can make none). */
export function defaultTarget(from) {
  const list = targets(from).map((x) => x.to).filter((to) => !blockOf(from, to)), last = prefs().last?.[from];
  if (last && list.includes(last)) return last;
  return list.includes(USUAL[from]) ? USUAL[from] : list[0] || '';
}

export const changed = () => dispatchEvent(new CustomEvent('cv-queue'));

/** Files into the list of the converter (and the page of the converter on screen). to: the format they become, when
 * they can (a tool of the home: HEIC → JPG, Word → PDF…); the others get their usual one. */
export function enqueue(files, { open = true, to: want = '' } = {}) {
  const list = [...files].filter((f) => f && !JUNK.test(f.name || ''));
  if (!list.length) return [];
  const room = MAX_QUEUE - S.queue.length;
  if (room <= 0) { toast(t('q_full', { n: MAX_QUEUE }), 'warning'); return []; }
  if (list.length > room) toast(t('q_full', { n: MAX_QUEUE }), 'warning');
  const jobs = list.slice(0, room).map((file) => {
    const from = formatOf(file), all = targets(from), to = all.length ? (want && all.some((x) => x.to === want) && !blockOf(from, want) ? want : defaultTarget(from)) : '';
    // why: this browser cannot read it, or cannot make any of its formats (the file stays in the list, with the reason)
    const why = all.length && (readBlock(from) || (!to && blockOf(from, all[0].to))) || '';
    return { id: 'j' + ++seq, file, name: file.name || 'file', size: file.size, from, kind: kindOf(from), to: why ? '' : to, opt: {}, state: to && !why ? 'ready' : 'unsupported', why, progress: 0, stage: '', result: null, error: null };
  });
  S.queue.push(...jobs);
  const bad = jobs.filter((j) => j.state === 'unsupported');
  if (bad.length === jobs.length) toast(t(bad.every((j) => j.why) ? 'nb_files' : 'err_unsupported_all'), 'danger');
  // a WebP that moves needs more than one that does not (its frames read by the browser): known from its header
  for (const j of jobs) if (j.from === 'webp' && j.state === 'ready') webpMoves(j.file).then((a) => { if (a) { j.anim = true; changed(); } });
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
/** A whole folder: what it holds that can be converted (the rest is left out, quietly). */
export async function pickFolder() {
  const all = (await picker({ webkitdirectory: true })).filter((f) => !JUNK_DIR.test(f.webkitRelativePath || ''));
  const ok = all.filter((f) => FORMATS[formatOf(f)]?.read);
  if (all.length && !ok.length) { toast(t('err_unsupported_all'), 'danger'); return; }
  enqueue(ok);
  if (all.length > ok.length) toast(t('q_left_out', { n: all.length - ok.length }), 'neutral');
}
/**
 * Several files of SavDrive sent here by «Convert with SavConverter» (SavDrive, SavPhotos: SavOffice.convertDrive opens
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
  const ext = [...new Set(Object.values(FORMATS).filter((f) => f.read).flatMap((f) => f.ext))];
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

/** The name of a result: the name of the file with the new extension (a ZIP when there are several files); a PDF made searchable keeps its name with «(OCR)». */
export const resultName = (job, ext) => String(job.name).replace(/\.[^.]+$/, '') + (job.from === ext ? ' (OCR)' : '') + '.' + ext;
