/**
 * The forms of the account: a row of models to start a new one, then the forms as cards (answers, new ones, whether it
 * takes answers, the deadline), with a search and a few filters. As the homes of the other apps of SavOffice. The forms
 * other people share with the account are there too (whose they are, what one may do), and in «Shared with me».
 */
import { ask, btn, confirm, copyText, dialog, drop as dropDown, dropBtn, empty, fail, h, icon, iconBtn, installed, item, mobile, primary, put, tile, toast } from './ui.js';
import { t, when } from './i18n.js';
import { S, api, drop, formLink, keep } from './store.js';
import { brand, commands, credit, go, prefs, setPrefs, userMenu } from './account.js';
import { models } from './models.js';
import { LOCAL_TZ, rel, shortMoment } from './time.js';

/** A new form from a model (or empty), then its editor. */
export async function createForm(make, color, title = '') {
  const m = make();
  if (title) m.title = title;
  const p = prefs();
  const settings = { ...(m.settings || {}) };
  if (p.notifyNew && settings.notify === undefined) settings.notify = true;
  const r = await api('forms.create', { title: m.title, descr: m.descr, items: m.items, settings, tz: p.tz || LOCAL_TZ, theme: color ? { color } : undefined });
  if (p.calNew === false) await api('forms.save', { id: r.form.id, inCalendar: false }).catch(() => {});
  keep(r.form);
  go('#/e/' + r.form.id);
}

export const stateBadge = (f) => {
  const [variant, ic, key] = { open: ['success', 'door-open', 'st_open'], closed: ['neutral', 'door-closed', f.why === 'deadline' ? 'st_ended' : 'st_closed'], soon: ['warning', 'calendar-clock', 'st_soon'], full: ['warning', 'ban', 'st_full'] }[f.state] || ['neutral', 'circle', 'st_closed'];
  return h('sav-badge', { variant, appearance: 'soft', pill: true }, icon(ic, { style: 'margin-right:.25rem' }), t(key));
};

/** What a form does next, in a few words: "closes in 3 days", "opens tomorrow", "ended 2 Dec". */
export function nextStep(f) {
  if (f.state === 'soon' && f.opens) return t('opens_w', { w: rel(f.opens) });
  if (f.state === 'open' && f.closes) return t('closes_w', { w: rel(f.closes) });
  if (f.why === 'deadline' && f.closes) return t('ended_w', { w: shortMoment(f.closes) });
  return t('changed_w', { w: when(f.updated) });
}

/** The lists of the app drawn again (a form went to the trash or came back, from the home or from its editor). */
const changed = () => dispatchEvent(new CustomEvent('savforms-forms'));

/** A form back from the trash (quiet: from Undo, which needs no message of its own). */
async function restoreForm(f, quiet) {
  const r = await api('forms.restore', { id: f.id });
  S.bin = S.bin.filter((x) => x.id !== f.id); keep({ ...r.form, deleted: null });
  if (!quiet) toast(t('trash_restored'), 'success');
  changed();
}

/** A form to the trash, as in the other apps: no question, Undo in the message, and 30 days to restore it from Trash. */
export async function trashForm(f) {
  const r = await api('forms.trash', { id: f.id });
  S.forms = S.forms.filter((x) => x.id !== f.id); S.bin.unshift(r.form);
  changed();
  const undo = btn(t('undo'), { size: 'sm', appearance: 'ghost', onclick: () => restoreForm(f, true).catch(fail) });
  toast(t('form_trashed', { n: f.title || t('untitled') }), 'neutral', { action: undo });
}

/** The ⋮ of a form in the trash: back, or for good. */
function binMenu(f) {
  return [['rotate-ccw', t('restore_t'), () => restoreForm(f).catch(fail)], '-',
    ['trash-2', t('delete_forever'), async () => {
      if (!(await confirm(t('delete_forever'), f.responses ? t('delete_form_answers', { n: f.responses }) : t('delete_form_text'), t('delete_forever')))) return;
      await api('forms.delete', { id: f.id }); drop(f.id); toast(t('deleted'), 'success'); changed();
    }, { danger: true }]];
}

/** A click on a form in the trash, as in SavInvites and SavTrackers: it opens only once it is restored. */
async function askRestore(f) { if (await confirm(t('in_trash'), t('in_trash_t'), t('restore_t'), false)) await restoreForm(f).catch(fail); }

async function emptyTrash() {
  if (!(await confirm(t('empty_trash'), t('empty_trash_forms', { n: S.bin.length }), t('delete_forever')))) return;
  await api('forms.empty_trash', {}); S.bin = []; toast(t('trash_emptied'), 'success'); changed();
}

/** The star of a form (each person's own, also on a form shared with them), the same for the button of its card and the entry of its menu; false when it failed. */
async function starForm(f, on) {
  try { keep((await api('forms.mark', { id: f.id, starred: on })).form); return true; } catch (err) { fail(err); return false; }
}

/** A form shared with me out of my list (asked first): I lose the access I had. True when it went. */
export async function leaveForm(f) {
  if (!(await confirm(t('leave_form'), t('leave_form_t', { n: f.title || t('untitled'), o: f.owner || '' }), t('leave_form')))) return false;
  await api('forms.leave', { id: f.id });
  drop(f.id);
  toast(t('left_form'), 'success');
  changed();
  return true;
}

export function formMenu(f, after = () => {}) {
  const own = f.mine !== false, edit = own || f.role === 'editor';
  return () => [
    // as the cards of SavDocuments: Open, Rename, …, Duplicate, Star, Download, Copy the link
    ['folder-open', t('open'), () => go('#/e/' + f.id)],
    // the people who work on it, and the link to answer (the window Share of the editor)
    own ? ['user-plus', t(f.people ? 'manage_sharing' : 'share'), () => import('./share.js').then((m) => m.shareDialog({ F: f, isOwner: true, canEdit: true, brief: true, after })).catch(fail)] : null,
    edit ? ['pencil', t('rename'), async () => { const n = await ask(t('rename'), t('form_name'), f.title || ''); if (n == null || n === f.title) return; try { keep((await api('forms.save', { id: f.id, title: n })).form); after(); } catch (e) { fail(e); } }] : null,
    ['chart-column', t('see_answers'), () => go('#/r/' + f.id)],
    ['eye', t('preview'), () => window.open(formLink(f.id), '_blank', 'noopener')],
    ['link', t('copy_link'), () => copyText(formLink(f.id), t('link_copied'))],
    '-',
    edit ? [f.state === 'open' || f.state === 'full' ? 'door-closed' : 'door-open', t(f.state === 'open' || f.state === 'full' ? 'stop_answers' : 'take_answers'), async () => { const r = await api('forms.save', { id: f.id, accepting: !(f.state === 'open' || f.state === 'full') }); keep(r.form); after(); }] : null,
    ['copy-plus', t('duplicate'), async () => { const r = await api('forms.duplicate', { id: f.id }); keep({ ...r.form, role: 'owner', mine: true }); toast(t('duplicated'), 'success'); after(); }],
    // the star of the card, also from the menu (as in SavDocuments)
    ['star' + (f.starred ? '-off' : ''), t(f.starred ? 'unstar' : 'star'), async () => { await starForm(f, !f.starred); after(); }],
    ['download', t('download_savfor'), () => import('./files.js').then((m) => m.saveSavfor(f.id, false))],
    own ? [f.archived ? 'inbox' : 'archive', t(f.archived ? 'unarchive' : 'archive'), async () => { const r = await api('forms.mark', { id: f.id, archived: !f.archived }); keep(r.form); after(); }] : null,
    '-',
    // to the trash, as in the other apps: Undo in the message, Delete forever from Trash; a form of someone else leaves the list
    own ? ['trash', t('to_trash'), () => trashForm(f).catch(fail), { danger: true }] : ['log-out', t('leave_form'), () => leaveForm(f).catch(fail), { danger: true }],
  ].filter(Boolean);
}

/** New: a name and a model, then Create. As in SavDocuments and SavPresentations; it is also "All templates". */
export function newForm() {
  const list = models();
  let pick = list[0][0];
  const name = h('sav-input', { label: t('form_name'), placeholder: t('untitled'), maxlength: 160, autofocus: !installed() }); // installed: the keyboard would cover the models
  const cards = {};
  const mark = () => Object.entries(cards).forEach(([k, c]) => c.classList.toggle('on', k === pick));
  const grid = h('div.mpick', list.map(([k, ic, color]) => (cards[k] = tile(t('m_' + k), () => { pick = k; mark(); }, { class: 'qt mtile', style: `--c:${color}` }, h('div.qpic', icon(ic)), h('div', h('strong', t('m_' + k)), h('small.muted', t('m_' + k + '_t')))))));
  mark();
  const run = () => { const [, , color, make] = list.find((x) => x[0] === pick); return createForm(make, color, name.value.trim()); };
  const d = dialog({ title: t('new_form'), width: '48rem', body: h('div.form', name, h('div', h('span.flabel', t('models_l')), grid)), actions: [{ label: t('cancel') }, { label: t('create'), icon: 'plus', primary: true, run }] });
  grid.addEventListener('dblclick', () => d.primary?.click());
}

/** The sections of the home (filters of the same page), in their own order; Recent is not pinned at first (SavOffice.home). */
export const sections = () => [['all', 'your_forms', 'layout-grid'], ['shared', 'f_shared', 'users'], ['recent', 'recent', 'clock'], ['open', 'f_open', 'door-open'], ['closed', 'f_closed', 'door-closed'], ['starred', 'f_starred', 'star'], ['archived', 'f_archived', 'archive'], ['trash', 'trash', 'trash']]
  .map(([id, k, icon]) => ({ id, icon, label: t(k), short: id === 'all' ? t('your_forms_s') : id === 'shared' ? t('f_shared_s') : null, keep: id === 'all' || null, off: id === 'recent' || null }));

export function homeScreen(root, wantNew = false) {
  let filter = 'all', query = '';
  const listBox = h('div'), main = h('main.hmain'), side = h('nav.hside', { 'aria-label': t('your_forms') });
  const sorts = { updated: (a, b) => (b.updated > a.updated ? 1 : -1), created: (a, b) => (b.created > a.created ? 1 : -1), title: (a, b) => a.title.localeCompare(b.title), answers: (a, b) => b.responses - a.responses };
  // the filters are the menu on the side, as the views of SavDocuments and SavSchedules
  const V = { all: ['your_forms', 'layout-grid'], shared: ['f_shared', 'users'], recent: ['recent', 'clock'], open: ['f_open', 'door-open'], closed: ['f_closed', 'door-closed'], starred: ['f_starred', 'star'], archived: ['f_archived', 'archive'], trash: ['trash', 'trash'] };
  // the sections of the home: which are pinned and in which order is chosen in Settings (SavOffice.home,
  // ../../assets/savoffice/savoffice.js); the others are under «More sections». Recent is not pinned at first.
  const HOME = window.SavOffice?.home;
  const defs = sections();
  // phones and tablets: the pinned sections in the bar at the bottom of SavOffice, the others under "More" (the menu on the side is left out)
  const bottom = () => {
    const b = HOME ? HOME.bar('savforms', defs) : { defs, max: 5 };
    return window.SavOffice?.bottomNav?.({ label: t('your_forms'), current: filter, max: b.max, items: b.defs.map((d) => ({ value: d.id, icon: d.icon, label: d.label, short: d.short, run: () => { filter = d.id; draw(); } })) });
  };
  let bnav = bottom();

  // what was taken out of the list without deleting it: «Hidden» in the title (SavOffice.lists, ../../assets/savoffice/savoffice.js)
  const LS = window.SavOffice?.lists?.('savforms', () => { if (main.isConnected) draw(); });
  const card = (f) => {
    // in the trash: the same card, faded, without the star; a click offers to restore it, its ⋮ restores or deletes for good
    if (f.deleted) {
      return tile(f.title || t('untitled'), () => askRestore(f), { class: 'card formc away', style: `--c:${f.color}` },
        h('div.cthumb', h('div.fsheet', h('i.fband'), h('span', { style: 'width:72%' }), h('span', { style: 'width:46%' }), h('span.fopt'), h('span.fopt'), h('span', { style: 'width:58%' })),
          h('div.tstat', h('strong', String(f.responses)), h('small', t(f.responses === 1 ? 'answer_1' : 'answers_n')))),
        h('div.cinfo', h('div', h('b', f.title || t('untitled')), h('small', t('trashed_on', { d: when(f.deleted) }))),
          h('span', { onclick: (e) => e.stopPropagation(), onkeydown: (e) => e.stopPropagation() }, dropBtn('ellipsis-vertical', t('more'), () => binMenu(f), { caret: false, placement: 'bottom-end' }))));
    }
    // the favourite button of SavComponents, as in the other apps of SavOffice: the star fills at once when it is pressed
    const star = h('sav-favourite-button.starb' + (f.starred ? '.on' : ''), { icon: 'star', pressed: f.starred || null, label: t(f.starred ? 'unstar' : 'star'), appearance: 'ghost', size: 'sm' });
    star.addEventListener('click', (e) => e.stopPropagation());
    star.addEventListener('change', async (e) => { const on = !!e.detail?.pressed; star.classList.toggle('on', on); if (!(await starForm(f, on))) { star.toggleAttribute('pressed', !on); star.classList.toggle('on', !on); } setTimeout(draw, 300); });
    return h('sav-card.card.formc' + (f.archived ? '.away' : ''), { style: `--c:${f.color}` },
      h('a.cthumb', { href: '#/e/' + f.id, 'aria-label': f.title || t('untitled') },
        h('div.fsheet', h('i.fband'), h('span', { style: 'width:72%' }), h('span', { style: 'width:46%' }), h('span.fopt'), h('span.fopt'), h('span', { style: 'width:58%' })),
        h('div.tstat', h('strong', String(f.responses)), h('small', t(f.responses === 1 ? 'answer_1' : 'answers_n')), f.new ? h('sav-badge', { variant: 'primary', appearance: 'solid', pill: true }, t('new_n', { n: f.new })) : null),
        h('div.cbadges', stateBadge(f), f.quiz ? h('sav-badge', { appearance: 'soft', pill: true }, icon('trophy')) : null),
        // shared: with people (my forms), or with me (whose it is)
        f.mine === false || f.people ? h('sav-icon.cshared', { name: 'users', label: t(f.mine === false ? 'f_shared' : 'shared_people'), title: f.mine === false ? t('shared_by', { n: f.owner || '' }) : t('shared_people') }) : null),
      // the state again next to the star: shown only in the list (app.css: .rows .rstate), where the cover is small
      h('div.cinfo', h('div', h('b', f.title || t('untitled')), h('small', f.mine === false ? t('shared_by', { n: f.owner || '' }) + ' · ' + nextStep(f) : nextStep(f))), h('span.rstate', stateBadge(f)), star, dropBtn('ellipsis-vertical', t('more'), () => (LS ? LS.into(formMenu(f, draw)(), f.id, f.title || t('untitled')) : formMenu(f, draw)()), { caret: false, placement: 'bottom-end' })));
  };

  const quick = () => h('sav-card.quick', { appearance: 'elevated' }, h('div.qhead', h('h2', t('start_new')), btn(t('all_templates'), { size: 'sm', appearance: 'ghost', 'icon-end': 'arrow-right', onclick: () => newForm() })),
    h('div.qrow.mrow', models().slice(0, mobile() ? 4 : 6).map(([k, ic, color, make]) => tile(t('m_' + k), () => createForm(make, color).catch(fail), { class: 'qt mtile', style: `--c:${color}` }, h('div.qpic', icon(ic)), h('div', h('strong', t('m_' + k)), h('small.muted', t('m_' + k + '_t')))))));

  function drawSide() {
    const count = { shared: S.forms.filter((f) => f.mine === false).length, starred: S.forms.filter((f) => f.starred && !f.archived).length, archived: S.forms.filter((f) => f.archived).length, trash: S.bin.length };
    const it = (v) => { const x = item(v, V[v][1], t(V[v][0])); x.toggleAttribute('current', filter === v); if (count[v]) x.append(h('sav-badge', { slot: 'suffix', appearance: 'soft', variant: 'neutral', pill: true }, String(count[v]))); return x; };
    const menu = h('sav-menu', { label: t('your_forms'), selectable: true }, HOME ? HOME.menu('savforms', defs, (d) => it(d.id), filter) : defs.map((d) => it(d.id)));
    menu.addEventListener('sav-select', (e) => { if (!V[e.detail.value]) return; filter = e.detail.value; draw(); });
    bnav?.setCurrent(filter);
    const total = S.forms.reduce((a, f) => a + f.responses, 0), fresh = S.forms.reduce((a, f) => a + (f.new || 0), 0); // also of the forms shared with me
    put(side, primary(t('new_l'), { icon: 'plus', size: 'lg', block: true, class: 'newbtn', onclick: () => newForm() }), menu,
      h('div.sidebox', h('div', h('strong', String(total)), h('small.muted', t('answers_n'))), h('div', h('strong', String(fresh)), h('small.muted', t('new_answers')))));
  }

  function draw() {
    drawSide();
    const p = prefs(), sort = sorts[p.sort] ? p.sort : 'updated';
    const bin = filter === 'trash';
    let list = bin ? [...S.bin] : S.forms.filter((f) => (filter === 'archived' ? f.archived : !f.archived));
    if (filter === 'shared') list = list.filter((f) => f.mine === false);
    if (filter === 'open') list = list.filter((f) => f.state === 'open');
    if (filter === 'closed') list = list.filter((f) => f.state !== 'open');
    if (filter === 'starred') list = list.filter((f) => f.starred);
    if (query) list = list.filter((f) => f.title.toLowerCase().includes(query.toLowerCase()));
    // Recent: the forms changed lately, latest first (its own order: no sort menu)
    const recent = filter === 'recent' && !query;
    if (recent) list = list.sort(sorts.updated).slice(0, 50); else if (bin) list.sort((a, b) => (b.deleted > a.deleted ? 1 : -1)); else list.sort(sorts[sort]);
    if (LS) list = LS.pick(list, !['starred', 'archived', 'trash'].includes(filter));
    const sorter = dropDown(h('sav-button', { caret: true, appearance: 'ghost', variant: 'neutral', size: 'sm' }, t('sort_' + sort)), Object.keys(sorts).map((k) => ['', t('sort_' + k), () => setPrefs({ sort: k }).then(draw).catch(fail), { check: sort === k }]), { placement: 'bottom-end' });
    // as SavDocuments and SavSchedules: the cards as a grid or as a list (kept with the account)
    const listed = p.view === 'list';
    const viewBtn = iconBtn(listed ? 'layout-grid' : 'list', t(listed ? 'as_grid' : 'as_list'), () => setPrefs({ view: listed ? 'grid' : 'list' }).then(draw).catch(fail));
    const head = h('div.hhead', h('h1', LS?.title() ? LS.title() : query ? t('results_for', { q: query }) : t(V[filter][0])), h('div.spacer'), LS?.button(),
      bin && list.length ? btn(t('empty_trash'), { size: 'sm', icon: 'trash-2', variant: 'danger', appearance: 'outline', onclick: () => emptyTrash().catch(fail) }) : null,
      recent || bin ? null : sorter, viewBtn, bin ? null : btn(t('open_file'), { size: 'sm', icon: 'file-up', appearance: 'outline', variant: 'neutral', onclick: () => import('./files.js').then((m) => m.openFileDialog()) }));
    const none = bin && !query ? empty('trash', t('trash_empty'), t('trash_empty_t')) : filter === 'shared' && !query ? empty('users', t('no_shared'), t('no_shared_t')) : recent && !list.length ? empty('clock', t('no_recent'), t('no_recent_t')) : S.forms.length ? empty('search', t('nothing_found'), '') : empty('clipboard-list', t('no_forms'), t('no_forms_t'), primary(t('new_l'), { icon: 'plus', onclick: () => newForm() }));
    put(listBox, bin && list.length ? h('p.muted.tnote', t('trash_t')) : null, list.length ? h(listed ? 'div.rows' : 'div.grid', list.map(card)) : none);
    // the search of actions (⌘J / Ctrl+J): the filters are views of the same page
    commands([t('new_l'), [['plus', t('new_form'), () => newForm()], ...models().map(([k, ic, color, make]) => [ic, t('m_' + k), () => createForm(make, color).catch(fail), null, t('m_' + k + '_t')]), ['file-up', t('open_file'), () => import('./files.js').then((m) => m.openFileDialog())]]],
      [t('home'), Object.keys(V).map((v) => [V[v][1], t(V[v][0]), () => { filter = v; draw(); }])],
      [t('recent'), (LS ? LS.out(S.forms) : S.forms).filter((f) => !f.archived).slice(0, 80).map((f) => ['clipboard-list', f.title || t('untitled'), '#/e/' + f.id, null, nextStep(f)])]);
    // as in SavDocuments and SavPresentations: the title, the box to start a new one, then "Recent"
    const home = filter === 'all' && !query && !LS?.only();
    put(main, head, home ? quick() : null, home && list.length ? h('h2', t('recent')) : null, listBox);
  }

  const search = h('sav-input', { type: 'search', placeholder: t('search_forms'), clearable: true, pill: true, 'aria-label': t('search_forms') }, icon('search', { slot: 'prefix' }));
  search.addEventListener('input', () => { query = search.value.trim(); draw(); });
  search.addEventListener('sav-clear', () => { query = ''; draw(); });

  put(root, h('div.home', h('header.htop', brand(), h('div.hsearch', search), h('div.spacer'), userMenu()), h('div.hbody', side, main), credit(), bnav));
  draw();
  if (wantNew) setTimeout(() => newForm(), 50);
  if (S.pendingFile) import('./files.js').then((m) => m.openPending());
  document.title = 'SavForms';
  // the sections pinned, or their order, chosen again (here, in another tab, from the account): the menus drawn again
  const onHome = (e) => {
    if (e.detail?.app !== 'savforms' || !main.isConnected) return;
    const nb = bottom(); if (bnav && nb) { bnav.replaceWith(nb); bnav = nb; }
    draw();
  };
  addEventListener('savoffice-home', onHome);
  // a form to the trash or back (Undo of the message, also once the editor has given its place to the home)
  const onForms = () => { if (main.isConnected) draw(); };
  addEventListener('savforms-forms', onForms);
  return () => { LS?.stop(); removeEventListener('savoffice-home', onHome); removeEventListener('savforms-forms', onForms); };
}
