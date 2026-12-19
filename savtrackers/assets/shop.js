/** The shopping list of a tracker of recipes: what the recipes added, to tick off at the shop, copy or share. */
import { btn, copyText, dialog, fail, h, icon, iconBtn, put } from './ui.js';
import { t } from './i18n.js';
import { S, api, setTracker } from './store.js';
import { toTasks } from './apps.js';

/** The list itself, for the panel of a tracker of recipes (and the window opened from a recipe). */
export function shopBox(tracker = S.T?.tracker) {
  let list = (tracker.settings.shop || []).map((x) => ({ ...x }));
  const box = h('div.shop');
  const save = async () => { const r = await api('trk.tracker.save', { id: tracker.id, settings: { ...tracker.settings, shop: list } }); setTracker(r.tracker); tracker = r.tracker; };
  const later = (() => { let tm = 0; return () => { clearTimeout(tm); tm = setTimeout(() => save().catch(fail), 500); }; })();
  const text = () => list.filter((x) => !x.d).map((x) => '• ' + x.t).join('\n');
  const draw = () => {
    const adder = h('sav-input', { placeholder: t('shop_add_ph'), size: 'sm' }, icon('plus', { slot: 'prefix' }));
    adder.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter' && adder.value.trim()) { list.push({ t: adder.value.trim(), d: false, g: '' }); later(); draw(); box.querySelector('sav-input')?.focus(); } });
    const groups = new Map();
    list.forEach((x, i) => { const g = x.g || ''; if (!groups.has(g)) groups.set(g, []); groups.get(g).push([x, i]); });
    put(box, adder, list.length ? h('div.shopl', [...groups.entries()].map(([g, rows]) => h('div.shopg', g ? h('small.muted', g) : null, rows.map(([x, i]) => {
      const c = h('sav-checkbox', { checked: x.d || null }, x.t);
      c.addEventListener('change', () => { x.d = c.checked; later(); });
      return h('div.prow', c, h('span.grow'), iconBtn('x', t('remove'), () => { list.splice(i, 1); later(); draw(); }));
    })))) : h('p.muted.center.pad', t('shop_empty')),
    list.length ? h('div.prow.wrap', btn(t('shop_clear_done'), { size: 'sm', appearance: 'ghost', icon: 'check-check', onclick: () => { list = list.filter((x) => !x.d); later(); draw(); } }), btn(t('shop_clear'), { size: 'sm', appearance: 'ghost', variant: 'danger', icon: 'trash-2', onclick: () => { list = []; later(); draw(); } }), h('span.grow'),
      btn(t('to_tasks'), { size: 'sm', icon: 'list-checks', onclick: () => toTasks(`${t('shop_list')} · ${tracker.name}`, list.filter((x) => !x.d).map((x) => x.t)) }), btn(t('copy'), { size: 'sm', icon: 'copy', onclick: () => copyText(text()) }), navigator.share ? btn(t('share'), { size: 'sm', icon: 'share-2', onclick: () => navigator.share({ title: t('shop_list'), text: text() }).catch(() => {}) }) : null) : null);
  };
  draw();
  return box;
}
export const shopDialog = (tracker = S.T?.tracker) => dialog({ title: t('shop_list'), width: '30rem', body: shopBox(tracker), actions: [{ label: t('close'), primary: true }] });
