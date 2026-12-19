/**
 * SavCompresser — the tools, as the ones of SavPdfs: on the home a row of them with «All tools» (toolsRow), which opens all
 * of them with what each does in a window, as «All templates» in SavDocuments (toolsDialog; #/tools opens it too). A tool is a kind of file (only files of that kind can be
 * chosen), a goal (any file, which goes into the list already at its level: no loss, for email, the smallest), or where
 * the files come from (a whole folder, SavDrive).
 */
import { btn, dialog, h, icon, tile } from './ui.js';
import { t } from './i18n.js';
import { ACCEPT, FORMATS, formatsOfKind, tagOf } from './formats.js';
import { enqueue, pickDrive, pickFolder } from './files.js';

/** [id, icon, name, the formats it takes (none: any), the level the files get, what it does instead of choosing files] */
export const TOOLS = [
  ['pdf', 'file-type', 'k_pdf', formatsOfKind('pdf')],
  ['image', 'image', 'k_images', formatsOfKind('image')],
  ['video', 'film', 'k_video', formatsOfKind('video')],
  ['audio', 'audio-lines', 'k_audio', formatsOfKind('audio')],
  ['docs', 'file-text', 'k_docs', formatsOfKind('document')],
  ['lossless', 'gem', 'tl_lossless', null, 'original'],
  ['email', 'mail', 'tl_email', null, 'medium'],
  ['smallest', 'feather', 'tl_smallest', null, 'low'],
  ['folder', 'folder-up', 'tl_folder', null, '', () => pickFolder()],
  ['drive', 'hard-drive', 'tl_drive', null, '', () => pickDrive()],
];
/** How many the row of the home shows (the others are on the page of all of them). */
const ON_HOME = 8;

/** A tool used: the files to choose, into the list (and the page of the compressor on screen). */
export function useTool([, , , fmts, level, run]) {
  if (run) return run();
  const i = Object.assign(document.createElement('input'), { type: 'file', multiple: true, accept: fmts ? fmts.flatMap((f) => FORMATS[f].ext.map((e) => '.' + e)).join(',') : ACCEPT });
  i.addEventListener('change', () => enqueue([...(i.files || [])], { level }), { once: true });
  i.click();
}

/** A tool as a card: its icon on a page of the preview, the name under it (and on the page of all of them, what it does). */
function toolCard(x, long = false, before = null) {
  const [id, ic, k, fmts] = x;
  const what = t(k + '_t') + (fmts ? ' · ' + fmts.map(tagOf).join(', ') : '');
  return tile(t(k), () => { before?.(); useTool(x); }, { class: 'tpl tlcard' + (long ? ' long' : ''), title: what, 'data-tool': id }, h('div.tthumb', h('div.tlpage', icon(ic))), h('span', t(k)), long ? h('small', t(k + '_t')) : null);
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
