/**
 * Customising the bars (⋮ → Customise the bars, or a right click on a bar): the window shared by the apps of SavOffice
 * (SavOffice.bars in ../../assets/savoffice/savoffice.js), as in SavDocuments and SavPresentations. Two bars:
 *   title — the bar of the viewer (the back arrow, the logo and the name of the file first, ⋮ and the account last, always);
 *   tools — the bar of the edit mode (Save and Done always stay: they can be moved, not taken away).
 * The choice is kept with the account (prefs().bars = {title: [...], tools: [...]}); a list holds the ids of the buttons,
 * '|' (a separator), '_' (a fixed space) and '~' (an adaptive space: what follows goes to the end of the bar).
 */
import { h } from './ui.js';
import { t } from './i18n.js';
import { prefs, setPrefs } from './account.js';

const B = () => window.SavOffice?.bars || null;

export const VIEW_ITEMS = () => [['side', 'panel-left', t('side')], ['prev', 'chevron-up', t('prev_page')], ['page', 'list-ordered', t('page')], ['next', 'chevron-down', t('next_page')],
  ['zoomout', 'zoom-out', t('zoom_out')], ['zoom', 'scan', t('zoom')], ['zoomin', 'zoom-in', t('zoom_in')], ['find', 'search', t('find')], ['star', 'star', t('star')], ['bookmark', 'bookmark', t('bookmark_page')], ['edit', 'pencil', t('edit')]];
export const VIEW_DEF = ['side', 'prev', 'page', 'next', '|', 'zoomout', 'zoom', 'zoomin', '~', 'find', 'star', 'bookmark', 'edit'];

export const EDIT_ITEMS = () => [['undo', 'undo-2', t('undo')], ['redo', 'redo-2', t('redo')], ['pages', 'layers', t('pages')], ['rotl', 'rotate-ccw', t('rotate_left'), { more: true }], ['rotr', 'rotate-cw', t('rotate_right'), { more: true }], ['dup', 'copy-plus', t('duplicate'), { more: true }], ['del', 'trash', t('delete_pages')],
  ['t_none', 'mouse-pointer-2', t('tool_none')], ['t_text', 'type', t('tool_text')], ['t_image', 'image-plus', t('tool_image')], ['t_draw', 'pen-tool', t('tool_draw')], ['t_highlight', 'highlighter', t('tool_highlight')], ['t_rect', 'square', t('tool_rect'), { more: true }], ['t_sign', 'signature', t('tool_sign')], ['t_retext', 'text-cursor-input', t('tool_retext')], ['form', 'form', t('tool_form')],
  ['save', 'save', t('save'), { lock: true }], ['done', 'check', t('done'), { lock: true }]];
export const EDIT_DEF = ['undo', 'redo', '|', 'pages', 'rotl', 'rotr', 'dup', 'del', '|', 't_none', 't_text', 't_image', 't_draw', 't_highlight', 't_rect', 't_sign', 't_retext', 'form', '~', 'save', 'done'];

/** The list of a bar as the person chose it (or the default), with what is no longer there left out. */
export const barPick = (id, def, items) => { const v = prefs().bars?.[id]; return B() ? (B().choose ? B().choose(prefs().bars, id, def, items) : B().pick(v, def, items)) : def; }; // the list of the view on screen (classic or grouped)
/** The same, ready to lay out: no separator at the ends, none twice in a row. */
export const barList = (id, def, items) => { const l = barPick(id, def, items); return B() ? B().layout(l) : l; };
/** An element of a bar: a button of the map, a separator, a fixed or an adaptive space. */
export const barEl = (k, map) => (k === '|' ? h('i.vsep.so-sep') : k === '_' ? h('i.bgap') : k === '~' ? h('div.spacer') : map[k] || null);

export const canCustomise = () => !!B();
export const customiseLabel = () => B()?.menuLabel?.() || t('toolbar_edit');

/** The window of the bars, on both bars; after(): the bars are laid out again. */
export function toolsDialog(after) {
  const bars = B();
  if (!bars) return;
  bars.dialog({
    bars: [
      { id: 'title', items: VIEW_ITEMS(), def: VIEW_DEF, before: [['arrow-left', t('back')], [null, t('file_name')]], after: [['ellipsis-vertical', t('more')], ['layout-grid', 'SavOffice'], ['user', t('account')]] },
      { id: 'tools', items: EDIT_ITEMS(), def: EDIT_DEF },
    ],
    value: { title: barPick('title', VIEW_DEF, VIEW_ITEMS()), tools: barPick('tools', EDIT_DEF, EDIT_ITEMS()) },
    save: async (v) => { await setPrefs({ bars: { ...(prefs().bars || {}), ...v } }); after?.(); },
  });
}
