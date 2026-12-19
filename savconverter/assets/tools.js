/**
 * SavConverter — the tools, as the ones of SavPdfs: on the home a row of them with «All tools» (toolsRow), which opens all
 * of them with what each does in a window, as «All templates» in SavDocuments (toolsDialog; #/tools opens it too). A tool is a usual conversion: only the files it takes can be
 * chosen, and they go into the list already with its format (HEIC → JPG, Word → PDF, a video → GIF…); «Pictures to PDF»
 * joins them into one PDF.
 */
import { btn, dialog, h, icon, tile } from './ui.js';
import { t } from './i18n.js';
import { S } from './store.js';
import { FORMATS, readable } from './formats.js';
import { enqueue } from './files.js';

/** [id, icon, name, the formats it takes, the format they become, pictures joined in one PDF] */
export const TOOLS = [
  ['heic', 'image', 'tl_heic', ['heic'], 'jpg'],
  ['img2pdf', 'images', 'tl_img2pdf', readable('image'), 'pdf', true],
  ['word2pdf', 'file-text', 'tl_word2pdf', ['docx', 'doc', 'odt', 'rtf'], 'pdf'],
  ['pdf2word', 'file-type', 'tl_pdf2word', ['pdf'], 'docx'],
  ['slides2pdf', 'presentation', 'tl_slides2pdf', ['pptx', 'ppt', 'odp'], 'pdf'],
  ['video2gif', 'film', 'tl_video2gif', readable('video'), 'gif'],
  ['video2mp3', 'file-music', 'tl_video2mp3', readable('video'), 'mp3'],
  ['audio2mp3', 'audio-lines', 'tl_audio2mp3', readable('audio'), 'mp3'],
  // on the page of all of them
  ['pdf2jpg', 'file-image', 'tl_pdf2jpg', ['pdf'], 'jpg'],
  ['photo2text', 'scan-text', 'tl_photo2text', ['jpg', 'png', 'heic', 'webp'], 'docx'],
  ['sheet2pdf', 'table', 'tl_sheet2pdf', ['xlsx', 'xls', 'ods'], 'pdf'],
  ['csv2xlsx', 'file-spreadsheet', 'tl_csv2xlsx', ['csv', 'tsv'], 'xlsx'],
  ['video2mp4', 'video', 'tl_video2mp4', readable('video').filter((f) => f !== 'mp4'), 'mp4'],
  ['subs', 'captions', 'tl_subs', ['srt', 'ass', 'sbv'], 'vtt'],
  ['contacts', 'contact', 'tl_contacts', ['vcf'], 'csv'],
  ['calendar', 'calendar', 'tl_calendar', ['ics'], 'csv'],
].filter((x) => x[3].every((f) => FORMATS[f])); // only formats this version knows
/** How many the row of the home shows (the others are on the page of all of them). */
const ON_HOME = 8;

/** A tool used: the files to choose, into the list with its format (and the page of the converter on screen). */
export function useTool([, , , fmts, to, join]) {
  const i = Object.assign(document.createElement('input'), { type: 'file', multiple: true, accept: fmts.flatMap((f) => FORMATS[f].ext.map((e) => '.' + e)).join(',') });
  i.addEventListener('change', () => { if (join) S.merge = true; enqueue([...(i.files || [])], { to }); }, { once: true });
  i.click();
}

/** A tool as a card: its icon on a page of the preview, the name under it (and on the page of all of them, what it does). */
function toolCard(x, long = false, before = null) {
  const [id, ic, k] = x;
  return tile(t(k), () => { before?.(); useTool(x); }, { class: 'tpl tlcard' + (long ? ' long' : ''), title: t(k + '_t'), 'data-tool': id }, h('div.tthumb', h('div.tlpage', icon(ic))), h('span', t(k)), long ? h('small', t(k + '_t')) : null);
}

/** The block of the home: «Tools», a row of them and «All tools». */
export const toolsRow = () => h('sav-card.quick', { appearance: 'elevated' },
  h('div.qhead', h('h2', t('tl_title')), btn(t('tl_all'), { size: 'sm', appearance: 'ghost', 'icon-end': 'arrow-right', onclick: () => toolsDialog() })),
  h('div.qrow', TOOLS.slice(0, ON_HOME).map((x) => toolCard(x))));

/** «All tools»: every tool with what it does, in a window over the page (as «All templates» in SavDocuments); a tool chosen closes it. */
export function toolsDialog() {
  let d = null;
  d = dialog({ title: t('tl_all'), width: '56rem', cls: 'tldlg', body: [h('p.muted.small.tlintro', t('tl_intro')), h('div.grid.tpls.tlgrid', TOOLS.map((x) => toolCard(x, true, () => d?.hide())))], actions: [{ label: t('close') }] });
  return d;
}
