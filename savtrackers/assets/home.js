/** The home: the trackers of the account (favourites first), a new one from a template, a backup to open. */
import { btn, confirm, dialog, drop, empty, fail, h, icon, iconBtn, primary, put, tile } from './ui.js';
import { t, when } from './i18n.js';
import { S, api, photoUrl } from './store.js';
import { brand, commands, credit, go, userMenu } from './account.js';
import { TEMPLATES, TEMPLATE_LIST } from './templates.js';

/** A new tracker from a template (its name can change at once). */
export function newTrackerDialog(pre = '') {
  let pick = pre || 'trips';
  const name = h('sav-input', { label: t('tracker_name'), maxlength: 120, placeholder: TEMPLATE_LIST().find((x) => x[0] === pick)?.[3] || '' });
  name.addEventListener('keydown', (e) => e.stopPropagation());
  const grid = h('div.tplgrid', TEMPLATE_LIST().map(([k, ic, c, label, text]) => tile(label, () => { pick = k; grid.querySelectorAll('.tile').forEach((x) => x.classList.toggle('on', x.dataset.k === k)); name.placeholder = k === 'blank' ? t('tracker_name_ph') : label; }, { 'data-k': k, class: k === pick ? 'on' : '' },
    h('div.tpl', { style: `--c:${c}` }, h('span.tico', icon(ic)), h('b', label), h('small', text)))));
  dialog({
    title: t('new_tracker'), width: '44rem', body: h('div.form', grid, name),
    actions: [{ label: t('cancel') }, {
      label: t('create'), primary: true, run: async () => {
        const tp = TEMPLATES[pick]();
        const n = name.value.trim() || tp.name;
        if (!n) { name.setAttribute('help', t('err_name_required')); return false; }
        const r = await api('trk.tracker.save', { name: n, icon: tp.icon, color: tp.color, template: pick, fields: tp.fields, settings: { ...tp.settings, shop: [] } });
        S.trackers.push({ ...r.tracker, count: 0, covers: [] });
        go(pick === 'blank' ? `#/t/${r.tracker.id}/fields` : `#/t/${r.tracker.id}`);
      },
    }],
  });
}

function card(tr) {
  const src = { id: tr.id };
  const cover = h('div.tkcover', { style: `--c:${tr.color}` }, tr.covers?.length ? h('div.tkimgs', { class: 'n' + Math.min(3, tr.covers.length) }, tr.covers.slice(0, 3).map((p) => h('img', { src: photoUrl(p, true, src), alt: '', loading: 'lazy' }))) : null, h('span.tkicon', icon(tr.icon || 'list')));
  const star = iconBtn('star', t('favourite'), (b, e) => { e?.preventDefault(); e?.stopPropagation(); tr.starred = !tr.starred; star.on(tr.starred); star.classList.toggle('on', tr.starred); api('trk.tracker.star', { id: tr.id, on: tr.starred }).catch(fail); });
  star.classList.add('starb'); star.classList.toggle('on', !!tr.starred); star.on(tr.starred);
  const menu = drop(h('sav-button', { icon: 'ellipsis-vertical', label: t('more'), appearance: 'ghost', size: 'sm', square: true, onclick: (e) => { e.preventDefault(); e.stopPropagation(); } }), [
    ['arrow-up-right', t('open'), () => go('#/t/' + tr.id)], ['sliders-horizontal', t('edit_fields'), () => go(`#/t/${tr.id}/fields`)], '-',
    ['trash-2', t('tracker_delete'), async () => { if (!(await confirm(t('tracker_delete'), t('tracker_delete_t', { n: tr.name, c: tr.count }), t('delete_forever')))) return; await api('trk.tracker.delete', { id: tr.id }); S.trackers = S.trackers.filter((x) => x.id !== tr.id); go('#/'); }, { danger: true }],
  ], { placement: 'bottom-end' });
  menu.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); });
  return h('a.tkcard', { href: '#/t/' + tr.id, style: `--c:${tr.color}` }, cover, h('div.cinfo', h('div', h('b', tr.name), h('small', t((tr.count) === 1 ? 'n_item' : 'n_items', { n: tr.count }) + (tr.count ? ' · ' + when(tr.last) : ''))), star, menu));
}

export async function homeScreen(root) {
  const list = [...S.trackers].sort((a, b) => (b.starred ? 1 : 0) - (a.starred ? 1 : 0));
  const top = h('header.htop', brand(), h('div.spacer'), userMenu());
  const tpls = h('div.tplrow', TEMPLATE_LIST().map(([k, ic, c, label]) => tile(label, () => newTrackerDialog(k), {}, h('div.tplmini', { style: `--c:${c}` }, h('span.tico', icon(ic)), h('b', label)))));
  put(root, h('div.home', top, h('main.hmain2',
    h('div.hhead', h('h1', t('my_trackers')), h('span.spacer'), btn(t('open_backup'), { icon: 'archive-restore', size: 'sm', appearance: 'ghost', onclick: () => import('./backup.js').then((m) => m.restoreDialog()) }), primary(t('new_tracker'), { icon: 'plus', size: 'sm', onclick: () => newTrackerDialog() })),
    list.length ? h('div.tkgrid', list.map(card)) : empty('layout-template', t('home_empty'), t('home_empty_t')),
    h('section.quick', h('h2', t('start_from')), tpls)), credit()));
  document.title = 'SavTrackers';
  commands([t('my_trackers'), [['plus', t('new_tracker'), () => newTrackerDialog(), 'N'], ['archive-restore', t('open_backup'), () => import('./backup.js').then((m) => m.restoreDialog())], ...list.map((tr) => [tr.icon || 'list', tr.name, '#/t/' + tr.id])]]);
  const keys = (e) => { if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('sav-dialog[open]')) return; if (e.composedPath().some((x) => /^(input|textarea|sav-input)$/.test(x.localName || ''))) return; if (e.key === 'n') { e.preventDefault(); newTrackerDialog(); } };
  addEventListener('keydown', keys);
  // a .savtra dropped anywhere on the home opens as a new tracker
  window.SavOffice?.dropOpen?.({ accept: '.savtra', fail, when: () => location.hash === '' || location.hash === '#/', open: ([f]) => import('./backup.js').then((m) => m.restore(f)) });
  // a backup opened from SavDrive or the device before signing in
  if (S.pendingFile) { const f = S.pendingFile; S.pendingFile = null; import('./backup.js').then((m) => m.restore(f)); }
  return () => removeEventListener('keydown', keys);
}
