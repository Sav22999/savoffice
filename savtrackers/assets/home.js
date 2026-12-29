/**
 * Home: the trackers of the account, as in SavSplits, SavSchedules, SavDocuments and SavPresentations: the side with "New",
 * the sections and two numbers; the title with sort, grid or list and "Open a backup"; the box to start a tracker from a
 * template; the cards.
 */
import { btn, confirm, copyText, dialog, drop, empty, fail, h, icon, iconBtn, item, primary, put, tile, toast } from './ui.js';
import { t, when } from './i18n.js';
import { S, api, loadHome } from './store.js';
import { brand, commands, credit, go, prefs, setPrefs, userMenu } from './account.js';
import { TEMPLATES, TEMPLATE_LIST } from './templates.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';

const tplName = (k) => TEMPLATE_LIST().find((x) => x[0] === k)?.[3] || t('tpl_own');
const openBackup = () => import('./backup.js').then((m) => m.restoreDialog());

/** New: a template (as in New group of SavSplits) and the name; "Create". A tracker of one's own opens on its fields. */
export function newTrackerDialog(pre = '') {
  pre = pre || prefs().tpl || 'trips';
  let pick = TEMPLATES[pre] ? pre : 'trips';
  const name = h('sav-input', { label: t('tracker_name'), maxlength: 120, autofocus: !document.documentElement.dataset.installed });
  name.addEventListener('keydown', (e) => e.stopPropagation());
  const cards = {};
  const mark = () => { Object.entries(cards).forEach(([k, c]) => c.classList.toggle('on', k === pick)); name.placeholder = pick === 'blank' ? t('tracker_name_ph') : tplName(pick); };
  const pre1 = ([k, ic, c, label, text]) => (cards[k] = tile(label, () => { pick = k; mark(); }, { class: 'pret', style: `--c:${c}` }, icon(ic), h('div', h('strong', label), h('small.muted', text))));
  const body = h('div.form', name, h('sav-label', { appearance: 'plain', case: 'normal', variant: 'neutral' }, t('template')), h('div.presets', TEMPLATE_LIST().map(pre1)),
    h('div', btn(t('open_backup'), { icon: 'file-up', size: 'sm', appearance: 'ghost', onclick: () => { d.hide(); openBackup(); } })));
  mark();
  const d = dialog({
    title: t('new_tracker'), width: '46rem', body,
    actions: [{ label: t('cancel') }, {
      label: t('create'), icon: 'plus', primary: true, run: async () => {
        const tp = TEMPLATES[pick]();
        const n = name.value.trim() || tp.name || name.placeholder;
        const r = await api('trk.tracker.save', { name: n, icon: tp.icon, color: tp.color, template: pick, fields: tp.fields, settings: { ...tp.settings, shop: [] } });
        S.trackers.push({ ...r.tracker, count: 0, covers: [] });
        go(pick === 'blank' ? `#/t/${r.tracker.id}/fields` : `#/t/${r.tracker.id}`);
      },
    }],
  });
  body.addEventListener('dblclick', (e) => { if (e.target.closest('.pret')) d.primary?.click(); });
}

/** The sections of the home, in their own order (v: the address, #/<v>); Recent is not pinned at first (SavOffice.home). */
export const sections = () => [['all', '', 'all_trackers', 'layout-grid'], ['recent', 'recent', 'recent', 'clock'], ['starred', 'starred', 'starred', 'star'], ['trash', 'trash', 'trash', 'trash']]
  .map(([id, v, k, ic]) => ({ id, v, icon: ic, label: t(k), short: id === 'all' ? t('all_trackers_s') : null, keep: id === 'all' || null, off: id === 'recent' || null }));

/** The picture of a card: the icon of the tracker on its colour, how many items, the template. */
function thumb(tr) {
  const tpl = TEMPLATE_LIST().find((x) => x[0] === tr.template);
  return h('div.cthumb', { style: `--c:${tr.color}` }, h('div.gtile', icon(tr.icon || 'list-checks')),
    h('div.tstat', h('strong', String(tr.count || 0)), h('small', t(tr.count === 1 ? 'item_1' : 'items_word'))), h('span.ckind', icon(tpl?.[1] || 'layout-template')));
}

export async function homeScreen(root, view = '') {
  let term = '';
  const mode = () => prefs().view || 'grid';
  const main = h('main.hmain'), side = h('nav.hside', { 'aria-label': t('my_trackers') });
  const q = h('sav-input', { type: 'search', placeholder: t('search_trackers'), 'aria-label': t('search'), clearable: true, pill: true }, icon('search', { slot: 'prefix' }));
  q.addEventListener('input', () => { term = q.value.trim().toLowerCase(); draw(); });
  q.addEventListener('sav-clear', () => { term = ''; draw(); });
  q.addEventListener('keydown', (e) => e.stopPropagation());
  put(root, h('div.home', h('header.htop', brand(), h('div.hsearch', q), h('div.spacer'), userMenu()), h('div.hbody', side, main), credit()));
  if (!S.ready) { put(main, skeleton('cards')); await loadHome(); }
  const reload = async () => { await loadHome(); if (main.isConnected) draw(); };

  const V = {
    '': ['all_trackers', 'layout-grid', () => S.trackers],
    recent: ['recent', 'clock', () => [...S.trackers].filter((x) => x.count).sort((a, b) => (b.last || '').localeCompare(a.last || '')).slice(0, 50)],
    starred: ['starred', 'star', () => S.trackers.filter((x) => x.starred)],
    trash: ['trash', 'trash', () => S.bin],
  };
  if (!V[view]) view = '';
  const HOME = window.SavOffice?.home;
  const defs = sections();
  // phones and tablets: the pinned sections in the bar at the bottom of SavOffice (the menu on the side is left out)
  let bnav = null;
  const bottom = () => {
    const b = HOME ? HOME.bar('savtrackers', defs) : { defs, max: 5 };
    const nb = window.SavOffice?.bottomNav?.({ label: t('my_trackers'), current: view || 'all', max: b.max, items: b.defs.map((d) => ({ value: d.id, icon: d.icon, label: d.label, short: d.short, href: '#/' + d.v })) });
    if (!nb) return;
    if (bnav) bnav.replaceWith(nb); else root.firstElementChild?.append(nb);
    bnav = nb;
  };
  bottom();
  const onHome = (e) => { if (e.detail?.app === 'savtrackers' && main.isConnected) { bottom(); draw(); } };
  addEventListener('savoffice-home', onHome);

  function drawSide() {
    const count = { starred: V.starred[2]().length, trash: S.bin.length };
    const it = (v) => { const x = item(v, V[v][1], t(V[v][0])); x.toggleAttribute('current', view === v); if (count[v]) x.append(h('sav-badge', { slot: 'suffix', appearance: 'soft', variant: 'neutral', pill: true }, String(count[v]))); return x; };
    const make = (d) => it(d.v);
    const menu = h('sav-menu', { label: t('my_trackers'), selectable: true }, HOME ? HOME.menu('savtrackers', defs, make, view || 'all') : defs.map(make));
    menu.addEventListener('sav-select', (e) => { if (e.detail.value != null) go('#/' + e.detail.value); });
    const items = S.trackers.reduce((a, x) => a + (x.count || 0), 0);
    put(side, primary(t('new_tracker'), { icon: 'plus', size: 'lg', block: true, class: 'newbtn', onclick: () => newTrackerDialog() }), menu,
      h('div.sidebox', h('div', h('strong', String(S.trackers.length)), h('small.muted', t('trackers_word'))), h('div', h('strong', String(items)), h('small.muted', t('items_word')))));
  }

  // what was taken out of the list without deleting it: «Hidden» in the title (SavOffice.lists, ../../assets/savoffice/savoffice.js)
  const LS = window.SavOffice?.lists?.('savtrackers', () => { if (main.isConnected) draw(); });
  // the read-only link of a tracker, as the other addresses of the app
  const linkOf = (tr) => `${location.origin}${location.pathname}?s=${tr.share}`;
  function menuOf(tr) {
    return [['folder-open', t('open'), () => go('#/t/' + tr.id)], ['sliders-horizontal', t('edit_fields'), () => go(`#/t/${tr.id}/fields`)],
      tr.share ? ['link', t('copy_link'), () => copyText(linkOf(tr), t('link_copied'))] : null,
      // the star of the card, also from the menu (as in SavSplits, SavSchedules and SavDocuments)
      ['star' + (tr.starred ? '-off' : ''), t(tr.starred ? 'unstar' : 'star'), () => setStar(tr, !tr.starred)],
      ['download', t('backup'), () => import('./backup.js').then((m) => m.backup(tr))], '-',
      // to the trash, as in the other apps: Undo in the message, and 30 days to restore it from Trash
      ['trash', t('to_trash'), () => toTrash(tr).catch(fail), { danger: true }]];
  }
  /** The ⋮ of a tracker in the trash: back, or for good. */
  function binMenu(tr) {
    return [['rotate-ccw', t('restore_t'), () => restore(tr).catch(fail)], '-',
      ['trash-2', t('delete_forever'), async () => { if (!(await confirm(t('delete_forever'), t('tracker_delete_t', { n: tr.name, c: tr.count || 0 }), t('delete_forever')))) return; await api('trk.tracker.delete', { id: tr.id }); S.bin = S.bin.filter((x) => x.id !== tr.id); toast(t('trash_emptied'), 'success'); draw(); }, { danger: true }]];
  }
  async function toTrash(tr) {
    await api('trk.tracker.trash', { id: tr.id });
    S.trackers = S.trackers.filter((x) => x.id !== tr.id); S.bin.unshift({ ...tr, deleted: new Date().toISOString() }); draw();
    const undo = btn(t('undo'), { size: 'sm', appearance: 'ghost', onclick: () => restore(tr, true).catch(fail) });
    toast(t('tracker_trashed', { n: tr.name }), 'neutral', { action: undo });
  }
  async function restore(tr, quiet) {
    await api('trk.tracker.restore', { id: tr.id });
    S.bin = S.bin.filter((x) => x.id !== tr.id); S.trackers.push({ ...tr, deleted: null });
    if (!quiet) toast(t('trash_restored'), 'success');
    if (main.isConnected) draw();
  }
  /** A click on a tracker in the trash, as in SavInvites and SavDocuments: it opens only once it is restored. */
  async function askRestore(tr) { if (await confirm(t('in_trash'), t('in_trash_t'), t('restore_t'), false)) await restore(tr).catch(fail); }
  async function emptyTrash() {
    if (!(await confirm(t('empty_trash'), t('empty_trash_trk', { n: S.bin.length }), t('delete_forever')))) return;
    await api('trk.tracker.empty_trash', {}); S.bin = []; toast(t('trash_emptied'), 'success'); draw();
  }
  // the favourite button of SavComponents, as in SavSplits and SavDocuments: the star fills when it is on
  function star(tr) {
    const x = h('sav-favourite-button.starb', { icon: 'star', appearance: 'ghost', size: 'sm', label: t('starred'), pressed: !!tr.starred, class: tr.starred ? 'on' : '', onclick: (e) => e.stopPropagation(), onkeydown: (e) => e.stopPropagation() });
    x.addEventListener('change', (e) => { const on = !!e.detail?.pressed; x.classList.toggle('on', on); setStar(tr, on, 300); });
    return x;
  }
  // the same for the star of the card and the entry of its menu
  async function setStar(tr, on, wait = 0) { tr.starred = on; try { await api('trk.tracker.star', { id: tr.id, on }); } catch (err) { tr.starred = !on; fail(err); } setTimeout(draw, wait); }
  function card(tr) {
    if (tr.deleted) {
      const bm = drop(h('sav-button', { icon: 'ellipsis-vertical', label: t('more'), appearance: 'ghost', size: 'sm', square: true }), binMenu(tr), { placement: 'bottom-end' });
      bm.addEventListener('click', (e) => e.stopPropagation());
      return tile(tr.name, () => askRestore(tr), { class: 'card away' }, thumb(tr), h('div.cinfo', h('div', h('b', tr.name), h('small', t('trashed_on', { d: when(tr.deleted) }))), bm));
    }
    const meta = [tplName(tr.template), tr.count ? t('changed_w', { w: when(tr.last) }) : t('no_items_yet')].join(' · ');
    const more = drop(h('sav-button', { icon: 'ellipsis-vertical', label: t('more'), appearance: 'ghost', size: 'sm', square: true }), (LS ? LS.into(menuOf(tr), tr.id, tr.name) : menuOf(tr)).filter(Boolean), { placement: 'bottom-end' });
    more.addEventListener('click', (e) => e.stopPropagation());
    return tile(tr.name, () => go('#/t/' + tr.id), { class: 'card' }, thumb(tr), h('div.cinfo', h('div', h('b', tr.name), h('small', meta)), star(tr), more));
  }
  function quick() {
    const tl = ([k, ic, c, label, text]) => tile(label, () => newTrackerDialog(k), { class: 'qt', style: `--c:${c}` }, h('div.qpic', icon(ic)), h('div', h('strong', label), h('small.muted', text)));
    return h('sav-card.quick', h('div.qhead', h('h2', t('start_new')), btn(t('all_templates'), { size: 'sm', appearance: 'ghost', 'icon-end': 'arrow-right', onclick: () => newTrackerDialog() })), h('div.qrow', TEMPLATE_LIST().slice(0, 6).map(tl)));
  }

  function draw() {
    drawSide();
    let shown = V[view][2]();
    if (term) shown = shown.filter((x) => x.name.toLowerCase().includes(term));
    const sort = prefs().sort || 'updated';
    const ordered = view !== 'recent' || !!term;
    if (ordered) shown = [...shown].sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name) : sort === 'items' ? (b.count || 0) - (a.count || 0) : (b.last || b.updated || '').localeCompare(a.last || a.updated || '')));
    if (LS) shown = LS.pick(shown, view !== 'starred' && view !== 'trash');
    const sorter = drop(h('sav-button', { caret: true, appearance: 'ghost', variant: 'neutral', size: 'sm' }, t('hsort_' + sort)), ['updated', 'items', 'name'].map((k) => ['', t('hsort_' + k), () => setPrefs({ sort: k }).then(draw).catch(fail), { check: sort === k }]), { placement: 'bottom-end' });
    const viewBtn = iconBtn(mode() === 'grid' ? 'list' : 'layout-grid', t(mode() === 'grid' ? 'as_list' : 'as_grid'), () => setPrefs({ view: mode() === 'grid' ? 'list' : 'grid' }).then(draw));
    const bin = view === 'trash';
    const head = h('div.hhead', h('h1', LS?.title() ? LS.title() : term ? t('results_for', { q: term }) : t(V[view][0])), h('div.spacer'), LS?.button(),
      bin && shown.length ? btn(t('empty_trash'), { size: 'sm', icon: 'trash-2', variant: 'danger', appearance: 'outline', onclick: () => emptyTrash().catch(fail) }) : null, ordered ? sorter : null, viewBtn,
      bin ? null : btn(t('open_backup'), { size: 'sm', icon: 'file-up', appearance: 'outline', variant: 'neutral', onclick: openBackup }));
    const none = term ? empty('search', t('nothing_found'), '') : bin ? empty('trash', t('trash_empty'), t('trash_empty_t')) : view === 'starred' ? empty('star', t('empty_starred'), t('empty_starred_t')) : view === 'recent' ? empty('clock', t('no_recent'), t('no_recent_t'))
      : empty('layout-template', t('home_empty'), t('home_empty_t'), primary(t('new_tracker'), { icon: 'plus', onclick: () => newTrackerDialog() }));
    put(main, head, view === '' && !term && !LS?.only() ? quick() : null, view === '' && !term && shown.length && !LS?.only() ? h('h2', t('my_trackers')) : null, bin && shown.length ? h('p.muted.tnote', t('trash_t')) : null,
      shown.length ? h('div.' + (mode() === 'grid' ? 'grid' : 'rows'), shown.map(card)) : none);
    commands([t('new_tracker'), [['plus', t('new_tracker'), () => newTrackerDialog(), 'Alt+Shift+N'], ...TEMPLATE_LIST().map(([k, ic, , label]) => [ic, label, () => newTrackerDialog(k)]), ['file-up', t('open_backup'), openBackup]]],
      [t('my_trackers'), Object.keys(V).map((v) => [V[v][1], t(V[v][0]), '#/' + v])],
      [t('recent'), (LS ? LS.out(S.trackers) : S.trackers).slice(0, 80).map((x) => [x.icon || 'list-checks', x.name, '#/t/' + x.id])]);
  }
  draw();
  document.title = t(V[view][0]) + ' – SavTrackers';
  // a backup opened from SavDrive or the device before signing in
  if (S.pendingFile) { const f = S.pendingFile; S.pendingFile = null; import('./backup.js').then((m) => m.restore(f)); }
  const onKey = (e) => { if (e.code === 'KeyN' && e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey && !document.querySelector('sav-dialog[open]') && !e.composedPath().some((x) => /^(input|textarea|sav-input|sav-textarea|sav-select|sav-chip-input)$/.test(x.localName || ''))) { e.preventDefault(); newTrackerDialog(); } };
  const onFocus = () => { if (document.visibilityState === 'visible') reload().catch(() => {}); };
  addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', onFocus);
  return () => { LS?.stop(); removeEventListener('savoffice-home', onHome); removeEventListener('keydown', onKey); document.removeEventListener('visibilitychange', onFocus); };
}
export { dialog };
