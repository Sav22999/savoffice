/**
 * The fields of a tracker and its settings, as panels of its page: icon, colour, the view it opens on, the date it is
 * ordered by, and its fields (add, change, move, remove; a section with fields of its own).
 * The type of a field never changes once made (its values would mean something else): a new field takes its place.
 */
import { btn, colorPop, confirm, dialog, drop, h, icon, iconBtn, put, select, tile, toast, toggle } from './ui.js';
import { t } from './i18n.js';
import { BASE_TYPES, SPECIAL_TYPES, TYPE_ICON, newKey } from './fields.js';
import { viewsOf } from './views.js';

export const TRACKER_ICONS = ['list-checks', 'map', 'plane', 'mountain', 'footprints', 'bike', 'car', 'tent', 'chef-hat', 'cooking-pot', 'cake', 'wine', 'coffee', 'clapperboard', 'tv', 'book-open', 'gamepad-2', 'dice-5', 'music', 'headphones', 'mic', 'camera', 'palette', 'brush', 'sprout', 'flower-2', 'trees', 'dumbbell', 'heart-pulse', 'pill', 'dog', 'cat', 'fish', 'bird', 'baby', 'graduation-cap', 'briefcase', 'shopping-bag', 'gift', 'wallet', 'house', 'wrench', 'star', 'trophy', 'medal', 'globe', 'ticket', 'sparkles'];
export const TRACKER_COLORS = ['#a8284f', '#b3261e', '#c2410c', '#a16207', '#4d7c0f', '#2f6f4f', '#0f6e56', '#0e7490', '#1d4e89', '#4338ca', '#7e22ce', '#a1328c', '#a0522d', '#475569'];
const typeName = (ty) => t('type_' + ty);
const optId = () => 'o' + Math.random().toString(36).slice(2, 7).replace(/[^a-z0-9]/g, 'x');

/** A dialog to choose the type of a new field and its name: onmade(field). */
function addFieldDialog(inSection, onmade) {
  let type = 'text';
  const label = h('sav-input', { label: t('field_name'), maxlength: 80, autofocus: true });
  label.addEventListener('keydown', (e) => e.stopPropagation());
  const grid = (list) => h('div.tgrid', list.filter((ty) => !(inSection && ty === 'section')).map((ty) => { const c = tile(typeName(ty), () => { type = ty; box.querySelectorAll('.tile').forEach((x) => x.classList.toggle('on', x.dataset.ty === ty)); if (!label.value) label.placeholder = typeName(ty); }, { 'data-ty': ty, class: ty === type ? 'on' : '' }, h('div.ttile', icon(TYPE_ICON[ty]), h('b', typeName(ty)), h('small', t('typed_' + ty)))); return c; }));
  const box = h('div.form', label, h('h4', t('fields_base')), grid(BASE_TYPES), h('h4', t('fields_special')), grid(SPECIAL_TYPES));
  dialog({ title: t('field_add'), width: '46rem', body: box, actions: [{ label: t('cancel') }, { label: t('add'), primary: true, run: () => { const f = { k: newKey(), type, label: label.value.trim() || typeName(type), role: '', card: false, opts: {} }; if (type === 'section') { f.fields = []; f.opts = { row: '' }; } if (type === 'choice') f.opts = { options: [], multi: false }; onmade(f); if (['choice', 'section'].includes(type)) setTimeout(() => editFieldDialog(f, () => onmade(null)), 300); } }] });
}

/** The options of a field by its type. onsave() after each change. */
function editFieldDialog(f, onsave) {
  const o = f.opts || (f.opts = {});
  const label = h('sav-input', { label: t('field_name'), value: f.label, maxlength: 80 });
  label.addEventListener('keydown', (e) => e.stopPropagation());
  label.addEventListener('input', () => { f.label = label.value.trim() || typeName(f.type); onsave(); });
  const rows = [label];
  if (f.type !== 'section') rows.push(toggle(t('field_card'), f.card, (v) => { f.card = v; onsave(); }), h('small.muted', t('field_card_t')));
  if (f.type === 'number') {
    const unit = h('sav-input', { label: t('unit'), value: o.unit || '', maxlength: 16, size: 'sm', placeholder: 'km, kg, €…' });
    unit.addEventListener('keydown', (e) => e.stopPropagation());
    unit.addEventListener('input', () => { o.unit = unit.value.trim(); onsave(); });
    rows.push(h('div.grid2', unit, select(t('decimals'), [['0', '0'], ['1', '1'], ['2', '2'], ['3', '3']], String(o.dec || 0), (v) => { o.dec = +v; onsave(); })), toggle(t('field_sum'), o.sum, (v) => { o.sum = v; onsave(); }));
  }
  if (f.type === 'duration') rows.push(toggle(t('field_sum'), o.sum, (v) => { o.sum = v; onsave(); }));
  if (f.type === 'rating') rows.push(h('div.grid2', select(t('rating_max'), [['5', '5'], ['10', '10']], String(o.max || 5), (v) => { o.max = +v; onsave(); }), select(t('rating_icon'), [['star', t('ic_star')], ['flame', t('ic_flame')], ['heart', t('ic_heart')], ['circle', t('ic_circle')]], o.icon || 'star', (v) => { o.icon = v; onsave(); })));
  if (f.type === 'log') {
    const act = h('sav-input', { label: t('log_action'), value: o.action || '', maxlength: 40, size: 'sm', placeholder: t('log_add') });
    act.addEventListener('keydown', (e) => e.stopPropagation());
    act.addEventListener('input', () => { o.action = act.value.trim(); onsave(); });
    rows.push(act, toggle(t('log_rated'), o.rated, (v) => { o.rated = v; onsave(); }));
  }
  if (f.type === 'checklist') rows.push(toggle(t('chk_private'), o.private, (v) => { o.private = v; onsave(); }), h('small.muted', t('chk_private_t')));
  if (f.type === 'section') {
    const rn = h('sav-input', { label: t('row_name'), value: o.row || '', maxlength: 40, size: 'sm', placeholder: t('row') });
    rn.addEventListener('keydown', (e) => e.stopPropagation());
    rn.addEventListener('input', () => { o.row = rn.value.trim(); onsave(); });
    rows.push(rn, h('small.muted', t('section_t')));
  }
  if (f.type === 'choice') {
    o.options ||= [];
    const list = h('div.stack.tight');
    const draw = () => put(list, o.options.map((x, i) => {
      const l = h('sav-input', { value: x.l, size: 'sm', class: 'grow', maxlength: 80, 'aria-label': t('option') });
      l.addEventListener('keydown', (e) => e.stopPropagation());
      l.addEventListener('input', () => { x.l = l.value; onsave(); });
      return h('div.prow', colorPop(t('color'), x.c, (c) => { x.c = c; onsave(); }, { none: t('no_color'), list: TRACKER_COLORS }), l, i ? iconBtn('arrow-up', t('move_up'), () => { [o.options[i - 1], o.options[i]] = [o.options[i], o.options[i - 1]]; onsave(); draw(); }) : null, iconBtn('x', t('remove'), () => { o.options.splice(i, 1); onsave(); draw(); }));
    }));
    const adder = h('sav-input', { placeholder: t('option_add_ph'), size: 'sm' }, icon('plus', { slot: 'prefix' }));
    adder.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter' && adder.value.trim()) { o.options.push({ v: optId(), l: adder.value.trim(), c: '', i: '' }); adder.value = ''; onsave(); draw(); } });
    draw();
    rows.push(h('h4', t('options')), list, adder, toggle(t('choice_multi'), o.multi, (v) => { o.multi = v; onsave(); }));
  }
  dialog({ title: `${typeName(f.type)} · ${f.label}`, width: '32rem', body: h('div.form', rows), actions: [{ label: t('done'), primary: true }] });
}

/**
 * The panels of the settings of a tracker, for its page (as the panels of SavDocuments): its fields, its look (colour and
 * icon; the name is in the title bar) and how it opens. tr is changed in place; later() saves it; o.fields() after the
 * fields change, o.look() after the colour or the icon.
 */
export function trackerForms(tr, later, o = {}) {
  const changed = () => { later(); o.fields?.(); };
  const icons = h('div.icgrid', { role: 'radiogroup', 'aria-label': t('icon') }, TRACKER_ICONS.map((ic) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(tr.icon === ic), 'aria-label': ic, class: tr.icon === ic ? 'on' : '', onclick: (e) => { tr.icon = ic; icons.querySelectorAll('button').forEach((b) => { b.classList.toggle('on', b === e.currentTarget); b.setAttribute('aria-checked', String(b === e.currentTarget)); }); later(); o.look?.(); } }, icon(ic))));
  const look = h('div.form', h('div', h('span.flabel', t('color')), colorPop(t('color'), tr.color, (c) => { tr.color = c || '#a8284f'; later(); o.look?.(); }, { list: TRACKER_COLORS })), h('div', h('span.flabel', t('icon')), icons));
  const settingsBox = h('div.form');
  const drawSettings = () => {
    const views = viewsOf(tr), dates = tr.fields.filter((f) => ['date', 'period', 'log'].includes(f.type));
    put(settingsBox, select(t('view_default'), views.map((v) => [v, t('view_' + v)]), views.includes(tr.settings.view) ? tr.settings.view : 'grid', (v) => { tr.settings.view = v; later(); }),
      dates.length ? select(t('date_field'), [['', t('date_auto')], ...dates.map((f) => [f.k, f.label])], tr.settings.date || '', (v) => { tr.settings.date = v; later(); }) : null);
  };
  const list = h('div.flist');
  // the list of the fields, as the reorderable lists of the other apps (SavForms, SavTasks): a grip to drag each row, a click
  // on it to edit it, and one ⋮ with Edit, Move up, Move down and Delete (also its right click); the fields of a section
  // under it, indented, in a list of their own
  const editF = (f) => editFieldDialog(f, () => { changed(); drawList(); });
  const moveF = (arr, i, d) => { [arr[i + d], arr[i]] = [arr[i], arr[i + d]]; changed(); drawList(); };
  const delF = async (arr, i, f) => { if (!(await confirm(t('field_delete'), t('field_delete_t', { n: f.label }), t('delete')))) return; arr.splice(i, 1); changed(); drawList(); drawSettings(); };
  const sortable = (arr, rows) => {
    const s = h('sav-sortable.fsort', { grip: true, handle: 'grip', style: '--gap:0' }, rows);
    s.addEventListener('sav-sort', (e) => { e.stopPropagation(); const { from, to } = e.detail; if (from === to) return; const [x] = arr.splice(from, 1); arr.splice(to, 0, x); changed(); drawList(); });
    s.addEventListener('pointerdown', (e) => e.stopPropagation()); // a row of a section moves in its section only
    return s;
  };
  const fieldRow = (f, arr, i) => {
    const items = () => [['pencil', t('edit'), () => editF(f)], ['arrow-up', t('move_up'), () => moveF(arr, i, -1), { disabled: i === 0 }], ['arrow-down', t('move_down'), () => moveF(arr, i, 1), { disabled: i === arr.length - 1 }],
      '-', ['trash', t('remove'), () => delF(arr, i, f).catch(() => {}), { danger: true }]];
    const more = drop(h('sav-button', { icon: 'ellipsis-vertical', label: t('more'), appearance: 'ghost', size: 'sm', square: true }), items, { placement: 'bottom-end' });
    more.addEventListener('click', (e) => e.stopPropagation());
    const row = h('div.frow', { role: 'button', tabindex: 0, 'aria-label': `${t('edit')}: ${f.label}`, onclick: (e) => { if (!e.target.closest('sav-dropdown')) editF(f); }, onkeydown: (e) => { if (e.key === 'Enter' && e.target === row) editF(f); } },
      h('span.fico', icon(TYPE_ICON[f.type])), h('div.grow', h('b', f.label), h('small.muted', typeName(f.type) + (f.card ? ' · ' + t('on_cards') : '') + (f.type === 'choice' ? ` · ${f.opts.options?.length || 0} ${t('options').toLowerCase()}` : ''))), more);
    row.soMenu = items;
    if (f.type !== 'section') return h('div.fitem', row);
    return h('div.fitem.fsec', row, h('div.fsub', sortable(f.fields || (f.fields = []), (f.fields || []).map((sf, j) => fieldRow(sf, f.fields, j))),
      btn(t('field_add_in', { n: f.label }), { size: 'sm', appearance: 'ghost', icon: 'plus', onclick: () => addFieldDialog(true, (nf) => { if (nf) f.fields.push(nf); changed(); drawList(); drawSettings(); }) })));
  };
  const drawList = () => put(list, tr.fields.length ? sortable(tr.fields, tr.fields.map((f, i) => fieldRow(f, tr.fields, i))) : h('p.muted', t('no_fields_t')));
  const addField = () => addFieldDialog(false, (nf) => { if (nf) tr.fields.push(nf); changed(); drawList(); drawSettings(); });
  drawList();
  drawSettings();
  return {
    fields: () => h('div.fpanel', h('p.muted.hint', t('fields_t')), btn(t('field_add'), { icon: 'plus', size: 'sm', variant: 'primary', appearance: 'soft', onclick: addField }), list),
    look: () => look, open: () => settingsBox, addField,
  };
}
export { toast };
