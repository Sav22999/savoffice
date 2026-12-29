/** Home: the templates and examples to start a new score, the scores of the account (grid or list, search, sort), the starred ones, what the account has in the Catalogue (catalog.js) and the trash. */
import { btn, confirm, dialog, drop, empty, fail, h, icon, iconBtn, item, mobile, primary, put, ask, select, tile, toast, touch, inApp } from './ui.js';
import { getLang, t, when } from './i18n.js';
import { S, api, guestId, guests } from './store.js';
import { brand, commands, credit, door, go, nav, prefs, setPrefs, userMenu } from './account.js';
import { EXAMPLES, KEY_NAMES, TEMPLATES, cleanItems, cleanSettings, exampleScore, insName, newScore } from './model.js';
import { layout } from './engrave.js';
import { pageSVG } from './render.js';
import { ACCEPT, readScoreFile, saveSavsco } from './files.js';
import { did, historyDialog, HISTORY_ICON, undoKeys, undoSetup, undoText } from '../../assets/savoffice/undo.js';

/** The home on screen draws itself again (an undo can come after it was left: then the next visit shows it). */
let repaint = () => {};
/** A score of the account by its id, as it is now in the page. */
const byId = (id) => S.scores.find((x) => x.id === id);
/** A score to the trash, also in the page; paint = false when the caller draws the home itself. */
async function toTrash(id, paint = true) {
  await api('sc.trash', { ids: [id] });
  const x = byId(id);
  if (x) x.trashed = new Date().toISOString();
  if (paint) repaint();
}

const it = () => getLang() === 'it';
const TIMES = [[4, 4], [3, 4], [2, 4], [2, 2], [6, 8], [9, 8], [12, 8], [5, 4], [3, 8], [7, 8]];

/** A new score from a template (o: the choices of the window New: key, time, tempo, measures, pickup, title, composer). */
export function fromTemplate(k, o = {}) {
  const tp = TEMPLATES.find((x) => x[0] === k) || TEMPLATES[0];
  const p = prefs();
  return newScore({ it: it(), measures: 16, bpm: 100, page: { size: p.paper || 'a4', sp: p.sp || 1.75 }, ...tp[2](it()), ...o });
}

const previews = new Map();
/** The top of the first page of a score, as a small picture (drawn once for each template). */
export function scorePreview(d, crop = .62, zoom = 1) {
  try {
    const L = layout({ title: d.title, settings: d.settings, items: d.items }, { it: it() }), p = L.pages[0];
    let svg = pageSVG({ ...p, h: Math.min(p.h, p.w * crop) });
    // zoom > 1: the first staves seen closer (the names of the instruments and the first measures), not the whole width
    if (zoom > 1) {
      const tops = L.boxes.filter((b) => b.page === 0).map((b) => b.top), w = p.w / zoom, hh = w * crop, y = Math.max(0, Math.min(...tops) - 7);
      svg = pageSVG({ ...p, h: Math.min(p.h, y + hh + 2) }).replace(/viewBox="[^"]*"/, `viewBox="${(p.w * .035).toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${hh.toFixed(2)}"`);
    }
    return svg.replace('<svg ', '<svg width="100%" height="100%" preserveAspectRatio="xMidYMin slice" ');
  } catch (e) { console.error(e); return ''; }
}
function preview(k, ex) {
  const key = (ex ? 'x:' : '') + k + ':' + getLang();
  if (!previews.has(key)) previews.set(key, scorePreview(ex ? exampleScore(k, it()) : fromTemplate(k, { measures: 8, title: t('t_' + k) }), .62, ex ? 1.25 : 1.9));
  return h('div.paper.tplp', { html: previews.get(key) });
}

export async function create(d, thumb = '') {
  // without an account (SavOffice.guest): a score of this visit only, in memory while the page is open
  if (!S.user) {
    const id = guestId();
    guests.set(id, { id, title: d.title || t('untitled'), settings: cleanSettings(d.settings), list: cleanItems(d.items) });
    return go('#/s/' + id);
  }
  const r = await api('sc.create', { title: d.title || t('untitled'), settings: d.settings, items: d.items, thumb, lang: getLang() });
  S.scores.unshift({ ...r.score, list: undefined, settings: undefined });
  go('#/s/' + r.score.id);
}
const fromTpl = (k) => create(fromTemplate(k, { title: k === 'blank' ? '' : t('t_' + k) }));
const fromExample = (k) => create(exampleScore(k, it()));

export async function openFile(file) {
  const d = await readScoreFile(file);
  await create(d);
  toast(t('opened_file'), 'success');
}

/** «Use it without an account»: a new score (from a template too) or a file of the device, for this visit only (nothing is saved). */
export function guestStart() {
  dialog({ title: t('guest_title'), width: '28rem', body: [h('p', t('guest_text')), h('p.muted.small', t('guest_text2'))],
    actions: [{ label: t('cancel') }, { label: t('open_file'), icon: 'file-up', run: () => { pickScoreFile(); } }, { label: t('new_score'), icon: 'plus', primary: true, run: () => { setTimeout(() => newScore_()); } }] });
}
const pickScoreFile = () => { const f = h('input', { type: 'file', accept: ACCEPT }); f.addEventListener('change', () => f.files[0] && openFile(f.files[0]).catch(fail)); f.click(); };

/**
 * New: a title and a composer, the template (the instruments), then the key, the time signature, the tempo, how many
 * measures and an upbeat. As in SavDocuments and SavPresentations; it is also "All templates".
 */
export function newScore_(start) {
  const p = prefs();
  let pick = start || TEMPLATES[0][0], key = 0, ts = '4/4', bpm = 100, measures = 16, pickup = 0;
  const name = h('sav-input', { label: t('title_l'), placeholder: t('untitled'), maxlength: 160, autofocus: !touch, enterkeyhint: 'go' });
  const comp = h('sav-input', { label: t('composer_l'), value: p.composer || '', maxlength: 120 });
  const cards = {};
  const mark = () => Object.entries(cards).forEach(([k, c]) => c.classList.toggle('on', k === pick));
  const grid = h('div.ppick', TEMPLATES.map(([k]) => (cards[k] = tile(t('t_' + k), () => { pick = k; mark(); }, { class: 'tpl' }, preview(k), h('span.tname', t('t_' + k))))));
  mark();
  const keys = Object.keys(KEY_NAMES).map(Number).sort((a, b) => Math.abs(a) - Math.abs(b) || b - a).map((f) => [String(f), (f > 0 ? f + '♯ · ' : f < 0 ? -f + '♭ · ' : '') + (it() ? KEY_NAMES[f][0].replace(/^[A-G]/, (c) => ({ C: 'Do', D: 'Re', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' })[c]) + ' / ' + KEY_NAMES[f][1].replace(/^[A-G]/, (c) => ({ C: 'Do', D: 'Re', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' })[c]).replace('m', ' min') : KEY_NAMES[f][0] + ' / ' + KEY_NAMES[f][1])]);
  const pickups = () => { const [a, b] = ts.split('/').map(Number); const beat = 1920 / b; return [['0', t('no_pickup')], ...Array.from({ length: Math.max(0, a - 1) }, (_, i) => [String(beat * (i + 1)), t('pickup_n', { n: i + 1, d: b })])]; };
  let pu;
  const puBox = h('div');
  const drawPu = () => { pickup = 0; pu = select(t('pickup_l'), pickups(), '0', (v) => { pickup = +v; }); put(puBox, pu); };
  drawPu();
  const opts = h('div.ngrid',
    select(t('key_l'), keys, '0', (v) => { key = +v; }),
    select(t('time_l'), TIMES.map(([a, b]) => [a + '/' + b, a + '/' + b]), ts, (v) => { ts = v; drawPu(); }),
    h('sav-number-input', { label: t('tempo_l'), value: bpm, min: 20, max: 300, step: 1, size: 'sm', onchange: (e) => { bpm = Math.max(20, Math.min(300, +e.currentTarget.value || 100)); } }),
    h('sav-number-input', { label: t('measures_l'), value: measures, min: 1, max: 400, step: 1, size: 'sm', onchange: (e) => { measures = Math.max(1, Math.min(400, +e.currentTarget.value || 16)); } }),
    puBox);
  const run = () => {
    const [a, b] = ts.split('/').map(Number);
    if (comp.value.trim() !== (p.composer || '')) setPrefs({ composer: comp.value.trim() }).catch(() => {});
    return create(fromTemplate(pick, { title: name.value.trim(), composer: comp.value.trim(), key, ts: [a, b], bpm, measures, pickup })).catch(fail);
  };
  const d = dialog({ title: t('new_score'), width: '48rem', body: h('div.form', h('div.ngrid2', name, comp), h('div', h('span.flabel', t('template_l')), grid), opts), actions: [{ label: t('cancel') }, { label: t('create'), icon: 'plus', primary: true, run }] });
  grid.addEventListener('dblclick', () => d.primary?.click());
}
export { newScore_ as newScore };

/** The sections of the home, in their own order (v: the address, #/<v>; short: the name in the bar at the bottom); Recent is
 *  not pinned at first (SavOffice.home). */
export const sections = () => [['all', '', 'my_scores', 'layout-grid', 'nav_scores'], ['recent', 'recent', 'recent', 'clock'], ['starred', 'starred', 'starred', 'star'], ['withme', 'withme', 'sh_with_me', 'users', 'sh_with_me_s'], ['shared', 'shared', 'sh_section', 'link'], ['templates', 'templates', 'nav_templates', 'library'],
  ['catalog', '', 'catalog', 'globe'], ['published', 'published', 'pubs_title', 'send', 'nav_pubs'], ['trash', 'trash', 'trash', 'trash']]
  .map(([id, v, k, icon, s]) => ({ id, v, icon, label: t(k), short: s ? t(s) : null, keep: id === 'all' || null, off: id === 'recent' || id === 'shared' || null, href: id === 'catalog' ? '?catalog' : '#/' + v }));
/** To a section of the home: the Catalogue has an address of its own (catalog.js). */
const toSection = (d) => (d.id === 'catalog' ? nav('?catalog') : go('#/' + d.v));

/**
 * On phones and tablets, the bar at the bottom (as in SavTasks): the sections of the home pinned in Settings (SavOffice.home),
 * the others and the settings under "More" (SavOffice.bottomNav). current: the id of a section, or 'settings'.
 * Never in the editor, which needs the whole screen. It draws itself again when the sections pinned are chosen again.
 */
export function bottomNav(current) {
  const HOME = window.SavOffice?.home, defs = sections();
  if (!window.SavOffice?.bottomNav) { // without SavOffice: every section and the settings, as before
    const it = (href, ic, label, val) => h('sav-bottom-nav-item', { icon: ic, label, href, value: val, current: current === val || null });
    return h('sav-bottom-nav.hbottom', { label: t('my_scores'), fixed: true }, defs.map((d) => it(d.href, d.icon, d.short || d.label, d.id)), it('#/settings', 'settings', t('settings'), 'settings'));
  }
  const b = HOME ? HOME.bar('savscores', defs) : { defs, max: 5 };
  const nav = window.SavOffice.bottomNav({ label: t('my_scores'), current, max: b.max,
    items: b.defs.map((d) => ({ value: d.id, icon: d.icon, label: d.id === 'published' ? d.label : d.short || d.label, short: d.short, ...(d.id === 'catalog' ? { run: () => toSection(d) } : { href: d.href }) })),
    more: HOME ? [] : [['settings', t('settings'), () => go('#/settings')]] }); // SavOffice.home adds them by itself
  nav.classList.add('hbottom'); // app.css: on phones and tablets it takes the place of the side menu
  const again = (e) => {
    if (e.detail?.app !== 'savscores') return;
    if (!nav.isConnected) return removeEventListener('savoffice-home', again);
    removeEventListener('savoffice-home', again);
    nav.replaceWith(bottomNav(current));
  };
  addEventListener('savoffice-home', again);
  return nav;
}

/** All the templates and the examples, as a page of their own (the bottom bar leads here). */
function templatesView(pickFile) {
  return [h('div.hhead', h('h1', t('nav_templates')), h('span.spacer'), btn(t('open_file'), { size: 'sm', icon: 'file-up', appearance: 'outline', variant: 'neutral', onclick: pickFile, title: t('open_file_t') })),
    h('p.muted.tnote', t('templates_t')),
    h('div.grid.tpls', TEMPLATES.map(([k]) => tile(t('t_' + k), () => newScore_(k), { class: 'tpl' }, preview(k), h('span.tname', t('t_' + k))))),
    h('h2', t('examples')), h('p.muted.tnote', t('examples_t')),
    h('div.grid.tpls', Object.keys(EXAMPLES).map((k) => tile(EXAMPLES[k].title[it() ? 1 : 0], () => fromExample(k).catch(fail), { class: 'tpl' }, preview(k, true), h('span.tname', EXAMPLES[k].title[it() ? 1 : 0]))))];
}

/** view: '' (every score) | 'recent' | 'starred' | 'shared' (its link is on: share.js) | 'templates' | 'published' | 'trash'. Returns what to do when it is left. */
export function homeScreen(root, view = '') {
  const p = prefs(), trash = view === 'trash', tpls = view === 'templates', starred = view === 'starred', shared = view === 'shared', withme = view === 'withme', recent = view === 'recent', published = view === 'published';
  // undo in the home (as in SavDocuments and SavNotebooks): «Undo» in the message, «Recent actions», ⌘/Ctrl+Z while the list is on screen
  undoSetup({ toast, fail });
  if (!window.__soUndoKeys) { window.__soUndoKeys = true; undoKeys(() => !!document.querySelector('.home .hhead')); }
  let q = '', sort = p.sort || 'updated', asList = !!p.list;
  const list = h('div');
  const search = h('sav-input', { type: 'search', placeholder: t('search_scores'), clearable: true, pill: true, 'aria-label': t('search_scores') }, icon('search', { slot: 'prefix' }));
  search.addEventListener('input', () => { q = search.value.trim().toLowerCase(); draw(); });
  search.addEventListener('sav-clear', () => { q = ''; draw(); });

  const pickFile = pickScoreFile;
  const starts = h('sav-card.quick', { appearance: 'elevated' }, h('div.qhead', h('h2', t('start_with')), btn(t('all_templates'), { size: 'sm', appearance: 'ghost', 'icon-end': 'arrow-right', onclick: () => newScore_() })),
    h('div.qrow', TEMPLATES.slice(0, 6).map(([k]) => tile(t('t_' + k), () => fromTpl(k).catch(fail), { class: 'tpl' }, preview(k), h('span.tname', t('t_' + k))))));

  // the favourite button of SavComponents, as in SavDocuments and SavPresentations: the star fills when it is on
  const star = (b) => {
    const x = h('sav-favourite-button.starb', { icon: 'star', appearance: 'ghost', size: 'sm', label: t('starred'), pressed: !!b.starred, class: b.starred ? 'on' : '', onclick: (e) => e.stopPropagation(), onkeydown: (e) => e.stopPropagation() });
    x.addEventListener('change', (e) => { const on = !!e.detail?.pressed; x.classList.toggle('on', on); setStar(b, on, 300); });
    return x;
  };
  // the same for the star of the card and the entry of its menu
  async function setStar(b, on, wait = 0) {
    b.starred = on;
    try { await api('sc.star', { id: b.id, on }); did(t(on ? 'h_star' : 'h_unstar', { name: b.title }), async () => { await api('sc.star', { id: b.id, on: !on }); const x = byId(b.id); if (x) x.starred = !on; repaint(); }, { icon: 'star' }); } catch (err) { b.starred = !on; fail(err); }
    setTimeout(draw, wait);
  }

  // what was taken out of the list without deleting it: «Hidden» in the title (SavOffice.lists, ../../assets/savoffice/savoffice.js)
  const LS = window.SavOffice?.lists?.('savscores', () => { if (list.isConnected) draw(); });
  const into = (b, items) => (LS ? LS.into(items, b.id, b.title) : items);
  const card = (b) => {
    const menu = drop(h('sav-button', { icon: 'ellipsis-vertical', label: t('more'), appearance: 'ghost', variant: 'neutral', size: 'sm', square: true }), trash ? [
      ['rotate-ccw', t('restore'), async () => { await api('sc.restore', { ids: [b.id] }); b.trashed = null; did(t('h_restored', { name: b.title }), () => toTrash(b.id), { icon: 'rotate-ccw' }); draw(); }],
      ['trash-2', t('delete_forever'), async () => { if (!(await confirm(t('delete_forever'), t('delete_forever_t'), t('delete_forever')))) return; await api('sc.delete', { ids: [b.id] }); S.scores = S.scores.filter((x) => x !== b); did(t('h_deleted', { name: b.title }), null, { variant: 'neutral', icon: 'trash-2' }); draw(); }, { danger: true }],
    ] : b.mine === false ? [
      // a score of somebody else: open it, its star, a copy of it into my scores
      ['folder-open', t('open'), () => go('#/s/' + b.id)],
      ['star' + (b.starred ? '-off' : ''), t(b.starred ? 'unstar' : 'star'), () => setStar(b, !b.starred)],
      ['copy-plus', t('open_in'), async () => { const r = await api('shared.copy', { id: b.id }); S.scores.unshift({ ...r.score, mine: true, role: 'owner' }); did(t('h_copied', { name: r.score.title }), () => toTrash(r.score.id), { icon: 'copy-plus' }); draw(); }],
      ['download', t('download'), async () => { const r = await api('sc.get', undefined, { id: b.id, quiet: 1 }); await saveSavsco({ title: r.score.title, settings: r.score.settings, items: r.score.list }); }],
    ] : into(b, [
      ['pencil', t('rename'), async () => { const v = await ask(t('rename'), t('title_l'), b.title); if (!v || v === b.title) return; const was = b.title; const r = await api('sc.save', { id: b.id, base: b.version, title: v, lang: getLang() }); b.version = r.version; b.title = v; draw();
        did(t('h_renamed', { from: was, name: v }), async () => { const x = byId(b.id) || b; const r2 = await api('sc.save', { id: b.id, base: x.version, title: was, lang: getLang() }); x.version = r2.version; x.title = was; repaint(); }, { icon: 'pencil' }); }],
      ['user-plus', t('share') + '…', async () => { const { shareDialog } = await import('./share.js'); shareDialog({ id: b.id, title: b.title, onChange: (on, people) => { b.shared = on; b.people = people; draw(); } }); }],
      ['copy-plus', t('duplicate'), async () => { const r = await api('sc.duplicate', { id: b.id, lang: getLang() }); S.scores.unshift(r.score); did(t('h_copied', { name: r.score.title }), () => toTrash(r.score.id), { icon: 'copy-plus' }); draw(); }],
      // the star of the card, also from the menu (as in SavDocuments)
      ['star' + (b.starred ? '-off' : ''), t(b.starred ? 'unstar' : 'star'), () => setStar(b, !b.starred)],
      ['download', t('download'), async () => { const r = await api('sc.get', undefined, { id: b.id, quiet: 1 }); await saveSavsco({ title: r.score.title, settings: r.score.settings, items: r.score.list }); }],
      '-', ['trash', t('to_trash'), async () => { await toTrash(b.id, false); did(t('h_trashed', { name: b.title }), async () => { await api('sc.restore', { ids: [b.id] }); const x = byId(b.id); if (x) x.trashed = null; repaint(); }, { variant: 'neutral', icon: 'trash' }); draw(); }, { danger: true }],
    ]), { placement: 'bottom-end', label: b.title });
    // as in SavDocuments: when, then how long (and who wrote it)
    const info = [b.mine === false ? t('sh_of', { x: b.owner }) : '', when(b.updated), b.measures === 1 ? t('measures_1') : t('measures_n', { n: b.measures || 0 }), b.composer].filter(Boolean).join(' · ');
    const pic = h('div.thumbw', b.thumb ? h('img', { src: b.thumb, alt: '', loading: 'lazy' }) : icon('file-music'));
    return h('sav-card.card' + (trash ? '.away' : ''), { interactive: !trash || null, onclick: (e) => { if (!trash && !e.composedPath().some((x) => x.localName === 'sav-dropdown')) go('#/s/' + b.id); } },
      h('div.cthumb', pic, b.shared && !trash ? h('span.cshared', { title: t('sh_is_on') }, icon('globe')) : b.people > 0 && !trash ? h('span.cshared', { title: t('sh_people') }, icon('users')) : null), h('div.cinfo', h('div', h('b', b.title), h('small', info)), trash ? null : star(b), menu));
  };

  function draw() {
    const starIt = menu.querySelector('sav-menu-item[value="starred"]');
    if (starIt) count(starIt, S.scores.filter((b) => b.starred && !b.trashed).length);
    if (tpls) return void put(list, templatesView(pickFile));
    if (published) return void import('./catalog.js').then((m) => m.publishedView(list)).catch(fail);
    let ds = S.scores.filter((b) => !!b.trashed === trash && (!starred || b.starred) && (!shared || (b.mine !== false && (b.shared || b.people > 0))) && (withme ? b.mine === false : starred || recent || q || b.mine !== false) && (!q || b.title.toLowerCase().includes(q)));
    // Recent: the latest opened first (or changed, when never opened), up to 50; no sort of its own
    if (recent) ds = ds.sort((a, b) => String(b.opened || b.updated || '').localeCompare(String(a.opened || a.updated || ''))).slice(0, 50);
    else ds = ds.sort(sort === 'title' ? (a, b) => a.title.localeCompare(b.title, getLang()) : sort === 'opened' ? (a, b) => String(b.opened || '').localeCompare(String(a.opened || '')) : (a, b) => String(b.updated).localeCompare(String(a.updated)));
    if (LS) ds = LS.pick(ds, !trash && !starred && !shared && !withme);
    // «Recent actions» (as in SavDrive), in the trash too; first in the row, as in SavDocuments
    const historyB = iconBtn(HISTORY_ICON, undoText('history'), () => historyDialog());
    const head = h('div.hhead', h('h1', LS?.title() ? LS.title() : trash ? t('trash') : q ? t('results_for', { q }) : starred ? t('starred') : shared ? t('sh_section') : withme ? t('sh_with_me') : recent ? t('recent') : t('my_scores')), h('span.spacer'),
      trash ? [historyB, ds.length ? btn(t('empty_trash'), { icon: 'trash-2', size: 'sm', variant: 'danger', appearance: 'soft', onclick: async () => { if (!(await confirm(t('empty_trash'), t('empty_trash_t'), t('delete_forever')))) return; await api('sc.empty_trash', {}); S.scores = S.scores.filter((b) => !b.trashed); did(t('h_emptied'), null, { variant: 'neutral', icon: 'trash-2' }); draw(); } }) : null]
        : [historyB, LS?.button(), recent ? null : drop(h('sav-button', { caret: true, appearance: 'ghost', variant: 'neutral', size: 'sm' }, t('sort_' + sort)), ['updated', 'opened', 'title'].map((k) => ['', t('sort_' + k), () => { sort = k; setPrefs({ sort }).catch(() => {}); draw(); }, { check: sort === k }]), { placement: 'bottom-end' }),
          iconBtn(asList ? 'layout-grid' : 'list', t(asList ? 'as_grid' : 'as_list'), () => { asList = !asList; setPrefs({ list: asList }).catch(() => {}); draw(); }),
          btn(t('open_file'), { size: 'sm', icon: 'file-up', appearance: 'outline', variant: 'neutral', onclick: pickFile, title: t('open_file_t') })]);
    commands([t('new_l'), [['plus', t('new_score'), () => newScore_()], ...TEMPLATES.map(([k, ic]) => [ic, t('t_' + k), () => fromTpl(k).catch(fail)]), ['file-up', t('open_file'), () => pickFile()]]],
      [t('home'), sections().map((d) => [d.icon, d.label, () => toSection(d)])],
      [t('recent'), (LS ? LS.out(S.scores) : S.scores).filter((b) => !b.trashed).slice(0, 80).map((b) => ['file-music', b.title, '#/s/' + b.id])]);
    put(list, head, LS?.only() || trash || starred || shared || withme || recent || q ? null : starts, !LS?.only() && !trash && !starred && !shared && !withme && !recent && !q && ds.length ? h('h2', t('recent')) : null, trash ? h('p.muted.tnote', t('trash_t', { n: S.trashDays })) : null,
      ds.length ? h('div.' + (asList ? 'rows' : 'grid'), ds.map(card))
        : trash ? empty('trash', t('trash_empty'), '') : q ? empty('search', t('nothing_found'), '') : starred ? empty('star', t('empty_starred'), t('empty_starred_t')) : shared ? empty('link', t('sh_empty'), t('sh_empty_t')) : withme ? empty('users', t('sh_with_me_empty'), t('sh_with_me_empty_t')) : recent ? empty('clock', t('empty_recent'), t('empty_recent_t')) : empty('file-music', t('none_yet'), t('none_yet_t')));
  }

  // the sections of the home: which are pinned and in which order is chosen in Settings (SavOffice.home,
  // ../../assets/savoffice/savoffice.js); the others are under «More sections». Recent is not pinned at first.
  // the Catalogue is another place of the app (catalog.js), not a section of the home: under the menu, as a door (the bar at
  // the bottom of phones keeps it among the others)
  const HOME = window.SavOffice?.home, defs = sections().filter((d) => d.id !== 'catalog'), place = view || 'all';
  const it = (v, ic, label) => { const x = item(v, ic, label); x.toggleAttribute('current', v === place); return x; };
  // how many are starred, beside "Starred" (as in SavDocuments)
  const count = (x, n) => { x.querySelector('sav-badge')?.remove(); if (n) x.append(h('sav-badge', { slot: 'suffix', appearance: 'soft', variant: 'neutral', pill: true }, String(n))); };
  const make = (d) => it(d.id, d.icon, d.label);
  const menuItems = () => (HOME ? HOME.menu('savscores', defs, make, place) : defs.map(make));
  const menu = h('sav-menu', { label: t('my_scores'), selectable: true }, menuItems());
  menu.addEventListener('sav-select', (e) => { const d = defs.find((x) => x.id === e.detail.value); if (d) toSection(d); });
  const nav = h('nav.hside', { 'aria-label': t('my_scores') }, trash && inApp() ? null : primary(t('new_l'), { icon: 'plus', size: 'lg', block: true, class: 'newbtn', onclick: () => newScore_() }), menu,
    door('globe', t('catalog'), t('cat_door_t'), '?catalog'));
  put(root, h('div.home', h('header.htop', brand(), h('div.hsearch', search), h('div.spacer'), userMenu()),
    h('div.hbody', nav, h('main.hmain', list)), credit(), bottomNav(place)));
  document.title = (trash ? t('trash') + ' – ' : tpls ? t('nav_templates') + ' – ' : starred ? t('starred') + ' – ' : shared ? t('sh_section') + ' – ' : withme ? t('sh_with_me') + ' – ' : recent ? t('recent') + ' – ' : published ? t('pubs_title') + ' – ' : '') + 'SavScores';
  // the sections pinned, or their order, chosen again (here, in another tab, from the account): the side menu drawn again
  // (the bar at the bottom draws itself again: bottomNav)
  repaint = () => { if (list.isConnected) draw(); };
  const onHome = (e) => { if (e.detail?.app === 'savscores' && list.isConnected) { menu.replaceChildren(...menuItems()); draw(); } };
  addEventListener('savoffice-home', onHome);
  draw();
  void mobile;
  return () => { LS?.stop(); removeEventListener('savoffice-home', onHome); };
}
