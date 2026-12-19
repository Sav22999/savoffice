/**
 * The fields of a tracker and its settings: name, icon, colour, the view it opens on, the date it is ordered by, and its
 * fields (add, change, move, remove; a section with fields of its own). Saved by itself a moment after each change.
 * The type of a field never changes once made (its values would mean something else): a new field takes its place.
 */
import { btn, colorPop, confirm, dialog, fail, h, icon, iconBtn, mobile, put, select, tile, toast, toggle } from './ui.js';
import { t } from './i18n.js';
import { S, api, loadTracker, setTracker } from './store.js';
import { brand, commands, credit, go, userMenu } from './account.js';
import { BASE_TYPES, SPECIAL_TYPES, TYPE_ICON, newKey } from './fields.js';
import { VIEW_ICONS, viewsOf } from './views.js';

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

export async function fieldsScreen(root, id) {
  if (S.T?.src?.id !== id) await loadTracker({ id });
  const tr = JSON.parse(JSON.stringify(S.T.tracker));
  const status = h('small.muted.savestate');
  let timer = 0, saving = null;
  const save = () => { clearTimeout(timer); status.textContent = t('saving'); saving = api('trk.tracker.save', { id: tr.id, name: tr.name || t('untitled'), icon: tr.icon, color: tr.color, fields: tr.fields, settings: tr.settings }).then((r) => { setTracker(r.tracker); status.textContent = t('saved'); }).catch((e) => { status.textContent = t('not_saved'); fail(e); }); return saving; };
  const later = () => { status.textContent = t('changed'); clearTimeout(timer); timer = setTimeout(save, 700); };

  const name = h('sav-input', { label: t('tracker_name'), value: tr.name, maxlength: 120, size: 'sm' });
  name.addEventListener('keydown', (e) => e.stopPropagation());
  name.addEventListener('input', () => { tr.name = name.value.trim(); later(); });
  const icons = h('div.icgrid', { role: 'radiogroup', 'aria-label': t('icon') }, TRACKER_ICONS.map((ic) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(tr.icon === ic), 'aria-label': ic, class: tr.icon === ic ? 'on' : '', onclick: (e) => { tr.icon = ic; icons.querySelectorAll('button').forEach((b) => { b.classList.toggle('on', b === e.currentTarget); b.setAttribute('aria-checked', String(b === e.currentTarget)); }); later(); } }, icon(ic))));
  const look = h('div.form', name, h('div', h('span.flabel', t('color')), colorPop(t('color'), tr.color, (c) => { tr.color = c || '#a8284f'; root.querySelector('.trackp, .fieldsp')?.style.setProperty('--tc', tr.color); later(); }, { list: TRACKER_COLORS })), h('div', h('span.flabel', t('icon')), icons));
  const settingsBox = h('div.form');
  const drawSettings = () => {
    const views = viewsOf(tr), dates = tr.fields.filter((f) => ['date', 'period', 'log'].includes(f.type));
    put(settingsBox, select(t('view_default'), views.map((v) => [v, t('view_' + v)]), views.includes(tr.settings.view) ? tr.settings.view : 'grid', (v) => { tr.settings.view = v; later(); }),
      dates.length ? select(t('date_field'), [['', t('date_auto')], ...dates.map((f) => [f.k, f.label])], tr.settings.date || '', (v) => { tr.settings.date = v; later(); }) : null);
  };

  const list = h('div.flist');
  const fieldRow = (f, arr, i, inSec) => {
    const row = h('div.frow', h('span.fico', icon(TYPE_ICON[f.type])), h('div.grow', h('b', f.label), h('small.muted', typeName(f.type) + (f.card ? ' · ' + t('on_cards') : '') + (f.type === 'choice' ? ` · ${f.opts.options?.length || 0} ${t('options').toLowerCase()}` : ''))),
      iconBtn('pencil', t('edit'), () => editFieldDialog(f, () => { later(); drawList(); })),
      i ? iconBtn('arrow-up', t('move_up'), () => { [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]]; later(); drawList(); }) : null,
      i < arr.length - 1 ? iconBtn('arrow-down', t('move_down'), () => { [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]]; later(); drawList(); }) : null,
      iconBtn('trash-2', t('remove'), async () => { if (!(await confirm(t('field_delete'), t('field_delete_t', { n: f.label }), t('delete')))) return; arr.splice(i, 1); later(); drawList(); drawSettings(); }));
    if (f.type !== 'section') return row;
    return h('div.fsec', row, h('div.fsub', (f.fields || []).map((sf, j) => fieldRow(sf, f.fields, j, true)), btn(t('field_add_in', { n: f.label }), { size: 'sm', appearance: 'ghost', icon: 'plus', onclick: () => addFieldDialog(true, (nf) => { if (nf) f.fields.push(nf); later(); drawList(); drawSettings(); }) })));
  };
  const drawList = () => put(list, tr.fields.length ? tr.fields.map((f, i) => fieldRow(f, tr.fields, i)) : h('p.muted', t('no_fields_t')));
  drawList();
  drawSettings();

  const top = h('header.htop', brand(), h('div.spacer'), userMenu());
  // as the settings of the app (and of the other apps of SavOffice): one section at a time, chosen on the side
  const sec = (title, text, ...kids) => h('div.osec', h('h2', title), text ? h('p.muted', text) : null, h('sav-card.ocard.pad', { appearance: 'outlined' }, ...kids));
  const add = btn(t('field_add'), { icon: 'plus', size: 'sm', variant: 'primary', appearance: 'solid', onclick: () => addFieldDialog(false, (nf) => { if (nf) tr.fields.push(nf); later(); drawList(); drawSettings(); }) });
  const SECTIONS = [['fields', 'list', t('fields'), () => h('div.osec', h('div.prow', h('h2.grow', t('fields')), add), h('p.muted', t('fields_t')), h('sav-card.ocard.pad', { appearance: 'outlined' }, list))],
    ['look', 'palette', t('tracker_look'), () => sec(t('tracker_look'), t('tracker_look_t'), look)], ['open', 'door-open', t('tracker_settings'), () => sec(t('tracker_settings'), t('tracker_settings_t'), settingsBox)]];
  const want = new URLSearchParams(location.hash.split('?')[1] || '').get('s');
  const tabs = h('sav-tabs.otabs', { placement: mobile() ? null : 'start', active: SECTIONS.some((x) => x[0] === want) ? want : 'fields' }, SECTIONS.map(([k, ic, label, body]) => h('sav-tab', { name: k, label, icon: ic }, body())));
  put(root, h('div.home.setp.fieldsp', { style: `--tc:${tr.color}` }, top, h('main.smain',
    h('div.shd', btn(tr.name || t('back'), { icon: 'arrow-left', appearance: 'ghost', onclick: async () => { await (saving || (timer && save())); go(`#/t/${tr.id}`); } }), h('h1', t('edit_fields')), h('span.grow'), status),
    h('p.muted', t('tracker_fields_t')), tabs), credit()));
  document.title = `${t('edit_fields')} – ${tr.name}`;
  commands([tr.name, [['plus', t('field_add'), () => addFieldDialog(false, (nf) => { if (nf) tr.fields.push(nf); later(); drawList(); drawSettings(); })], ['arrow-left', tr.name, `#/t/${tr.id}`]]]);
  return () => { if (timer) save(); };
}
export { toast };
