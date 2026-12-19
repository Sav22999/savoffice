/**
 * A tracker, as a document of SavDocuments or a presentation of SavPresentations: the title bar (its name, saved or not,
 * share, ⋮), the bar of its views with the search, the filters, the order and New; the trackers of the account on the
 * left; its items in the middle with the status bar under them; on the right the panels with their rail (details,
 * fields, look, opening, share, the shopping list of the recipes, backup). Opened from its read-only link it can only be read.
 */
import { btn, confirm, copyText, dialog, drop, empty, fail, h, icon, iconBtn, mobile, primary, put, select, tile, toast } from './ui.js';
import { t, when } from './i18n.js';
import { S, api, loadTracker, photoUrl, setTracker } from './store.js';
import { commands, go, langButton, userMenu } from './account.js';
import { appsButton } from './office.js';
import { TEMPLATE_LIST } from './templates.js';
import { trackerForms } from './schema.js';
import { VIEW_FN, VIEW_ICONS, dateOf, ratingOf, viewsOf } from './views.js';
import { itemWords } from './item.js';
import { fmtNum } from './fields.js';
import { parseLine, stepMinutes } from './kitchen.js';

/** A recipe read from a page of the Internet becomes a new item, its fields filled by their role. */
async function importRecipe(tracker) {
  const url = h('sav-input', { label: t('import_url'), type: 'url', placeholder: 'https://…', autofocus: true });
  url.addEventListener('keydown', (e) => e.stopPropagation());
  dialog({
    title: t('import_recipe'), width: '30rem', body: h('div.form', h('p.muted', t('import_recipe_t')), url),
    actions: [{ label: t('cancel') }, {
      label: t('import'), primary: true, run: async () => {
        const r = (await api('trk.import', { url: url.value.trim() })).recipe, f = tracker.fields, by = (role, type) => f.find((x) => x.role === role) || (type ? f.find((x) => x.type === type) : null), data = {};
        const put1 = (fl, v) => { if (fl && v !== null && v !== undefined && v !== '' && !(Array.isArray(v) && !v.length)) data[fl.k] = v; };
        put1(by('descr'), r.descr);
        const cat = by('category'); if (cat?.type === 'choice' && cat.opts.options.some((o) => o.v === r.category)) put1(cat, [r.category]);
        put1(by('cuisine'), r.cuisine);
        put1(by('tags', 'tags'), r.tags);
        put1(by('prep'), r.prep || null); put1(by('cook'), r.cook || null); put1(by('rest'), r.rest || null);
        put1(by('ingredients', 'ingredients'), r.lines.length ? { sv: r.servings || 4, su: r.servUnit || '', g: [{ n: '', i: r.lines.map(parseLine) }] } : null);
        put1(by('steps', 'steps'), r.steps.map((s) => ({ t: s, p: [], m: stepMinutes(s) })));
        const src = by('source', 'link'); if (src) put1(src, [{ u: r.url, l: r.source || '' }]);
        const made = (await api('trk.item.save', { tracker: tracker.id, title: r.title, data })).item;
        // the picture of the page, kept as the first photo of the recipe
        const cover = by('cover', 'photos');
        if (r.image && cover) { try { const ph = (await api('trk.photo.fetch', { tracker: tracker.id, id: made.id, url: r.image })).photo; data[cover.k] = [ph.id]; await api('trk.item.save', { tracker: tracker.id, id: made.id, data }); } catch { /* the recipe without its picture */ } }
        toast(t('imported', { n: r.title || t('untitled') }), 'success');
        go(`#/t/${tracker.id}/i/${made.id}`);
      },
    }],
  });
}

/** The read-only link of a tracker, for its panel. */
function shareBox(tracker) {
  let code = tracker.share;
  const box = h('div.share'), link = () => `${location.origin}${location.pathname}#/s/${code}`;
  const call = async (mode) => { code = (await api('trk.tracker.share', { id: tracker.id, mode })).share; tracker.share = code; setTracker({ id: tracker.id, share: code }); fill(); };
  const fill = () => put(box, h('p.muted', t('share_tracker_t')), code ? h('div.linkrow', h('code', link()), btn(t('copy'), { size: 'sm', icon: 'copy', onclick: () => copyText(link(), t('link_copied')) })) : null,
    h('div.prow.wrap', code ? null : btn(t('share_make'), { variant: 'primary', appearance: 'solid', size: 'sm', icon: 'link', onclick: () => call('on') }), code ? btn(t('share_new'), { size: 'sm', icon: 'refresh-cw', onclick: () => call('new') }) : null, code ? btn(t('share_off'), { size: 'sm', variant: 'danger', appearance: 'ghost', icon: 'link-2-off', onclick: () => call('off') }) : null),
    tracker.fields.some((f) => f.type === 'checklist' && f.opts?.private) ? h('small.muted', t('share_private_t')) : null);
  fill();
  return box;
}

export async function trackerScreen(root, src, want = '', wantPanel = '') {
  const own = !!src.id;
  if (!own || S.T?.src?.id !== src.id || S.T?.src?.s !== src.s) put(root, h('div.wait', h('sav-spinner', { style: 'font-size:2rem' })));
  await loadTracker(src);
  const tracker = S.T.tracker;
  let views = viewsOf(tracker);
  let view = views.includes(want) ? want : views.includes(tracker.settings?.view) ? tracker.settings.view : 'grid';
  const base = own ? `#/t/${tracker.id}` : `#/s/${src.s}`;
  const key = 'savtrackers-f-' + (tracker.id || src.s);
  let F = (() => { try { return JSON.parse(sessionStorage.getItem(key) || '{}'); } catch { return {}; } })();
  F = { q: F.q || '', star: !!F.star, sort: F.sort || tracker.settings?.sort || 'updated', choice: F.choice || {}, tag: F.tag || '', min: F.min || 0 };
  const keep = () => { try { sessionStorage.setItem(key, JSON.stringify(F)); } catch { /* private mode */ } };

  const ctx = {
    own, href: (it) => `${base}/i/${it.id}`, photo: (pid, small) => photoUrl(pid, small, src),
    star: (it) => api('trk.item.star', { tracker: tracker.id, id: it.id, on: it.starred }).catch(fail),
    watched: async (it, f, [si]) => { const d = JSON.parse(JSON.stringify(it.data)); const s = d[f.k].s[si]; s.w = Math.min(s.n, (s.w || 0) + 1); const r = await api('trk.item.save', { tracker: tracker.id, id: it.id, data: d }); Object.assign(it, r.item); draw(); toast(t('ep_marked', { n: it.title }), 'success'); },
  };

  // ---------------------------------------------------------------- what is shown
  const words = new Map();
  const shown = () => {
    const q = F.q.trim().toLowerCase();
    let list = S.T.items.filter((it) => {
      if (F.star && !it.starred) return false;
      if (q) { if (!words.has(it)) words.set(it, itemWords(tracker.fields, it)); if (!q.split(/\s+/).every((w) => words.get(it).includes(w))) return false; }
      for (const [k, v] of Object.entries(F.choice)) if (v && !(it.data?.[k] || []).includes(v)) return false;
      if (F.tag) { const tf = tracker.fields.filter((f) => f.type === 'tags'); if (!tf.some((f) => (it.data?.[f.k] || []).includes(F.tag))) return false; }
      if (F.min && ratingOf(tracker, it) < F.min) return false;
      return true;
    });
    const by = { title: (a, b) => (a.title || '').localeCompare(b.title || '', undefined, { sensitivity: 'base' }), rating: (a, b) => ratingOf(tracker, b) - ratingOf(tracker, a), created: (a, b) => (b.created || '').localeCompare(a.created || ''), updated: (a, b) => (b.updated || '').localeCompare(a.updated || ''),
      date: (a, b) => (dateOf(tracker, b) || '0').localeCompare(dateOf(tracker, a) || '0'), date_asc: (a, b) => (dateOf(tracker, a) || '9').localeCompare(dateOf(tracker, b) || '9') }[F.sort] || ((a, b) => (b.updated || '').localeCompare(a.updated || ''));
    return [...list].sort(by);
  };

  const body = h('div.tbody'), count = h('small.muted.tcount'), filtersOn = h('div.fchips');
  const choiceFields = () => tracker.fields.filter((f) => f.type === 'choice' && f.opts?.options?.length).slice(0, 4), tagFields = () => tracker.fields.filter((f) => f.type === 'tags');
  let mapEl = null;
  function draw() {
    mapEl?.querySelector?.('.wmap')?.destroy?.();
    const list = shown();
    count.textContent = list.length === S.T.items.length ? t((list.length) === 1 ? 'n_item' : 'n_items', { n: list.length }) : t('n_of_items', { n: list.length, of: S.T.items.length });
    // the filters on, each with its ×
    const chips = [];
    if (F.star) chips.push([t('favourites'), () => { F.star = false; }]);
    for (const [k, v] of Object.entries(F.choice)) { if (!v) continue; const f = tracker.fields.find((x) => x.k === k), o = f?.opts.options.find((x) => x.v === v); if (o) chips.push([`${f.label}: ${o.l}`, () => { delete F.choice[k]; }]); }
    if (F.tag) chips.push(['#' + F.tag, () => { F.tag = ''; }]);
    if (F.min) chips.push([t('rating_min', { n: F.min }), () => { F.min = 0; }]);
    put(filtersOn, chips.map(([l, off]) => h('sav-tag', { size: 'sm', removable: true, 'onsav-remove': () => { off(); keep(); draw(); } }, l)));
    if (!views.includes(view)) view = views[0];
    const node = VIEW_FN[view](tracker, list, ctx);
    if (!S.T.items.length) put(body, empty(tracker.icon || 'list', t('tracker_empty'), own ? t('tracker_empty_t') : '', own ? primary(t('new_item'), { icon: 'plus', onclick: newItem }) : null, own && hasRecipe ? btn(t('import_recipe'), { icon: 'link', onclick: () => importRecipe(tracker) }) : null));
    else if (!list.length) put(body, empty('search-x', t('nothing_found'), t('nothing_found_t'), btn(t('filters_clear'), { onclick: () => { F = { ...F, q: '', star: false, choice: {}, tag: '', min: 0 }; search.value = ''; keep(); draw(); } })));
    else put(body, node);
    mapEl = view === 'map' ? body : null;
  }

  // ---------------------------------------------------------------- the bar
  const hasRecipe = tracker.fields.some((f) => f.type === 'ingredients') && tracker.fields.some((f) => f.type === 'steps');
  async function newItem() {
    const r = await api('trk.item.save', { tracker: tracker.id, title: '', data: {} });
    S.T.items.unshift(r.item);
    go(`${base}/i/${r.item.id}/edit`);
  }
  const search = h('sav-input.eq', { type: 'search', placeholder: t('search_in', { n: tracker.name }), value: F.q, clearable: true, size: 'sm', 'aria-label': t('search') }, icon('search', { slot: 'prefix' }));
  let st = 0;
  search.addEventListener('input', () => { clearTimeout(st); st = setTimeout(() => { F.q = search.value; keep(); draw(); }, 150); });
  search.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') { search.value = ''; F.q = ''; keep(); draw(); search.blur(); } });
  const sortSel = select(null, [['updated', t('sort_updated')], ['created', t('sort_created')], ['date', t('sort_date')], ['date_asc', t('sort_date_asc')], ['title', t('sort_title')], ['rating', t('sort_rating')]], F.sort, (v) => { F.sort = v; keep(); draw(); }, { 'aria-label': t('sort'), size: 'sm', class: 'esort' });
  const filterMenu = drop(h('sav-button.efilt', { icon: 'list-filter', size: 'sm', appearance: 'outline', caret: true, label: t('filters') }, h('span.lbl', t('filters'))), () => [
    ['star', t('favourites_only'), () => { F.star = !F.star; keep(); draw(); }, { check: F.star }],
    ...choiceFields().flatMap((f) => [{ head: f.label }, ...f.opts.options.map((o) => [o.i || 'circle', o.l, () => { F.choice[f.k] = F.choice[f.k] === o.v ? '' : o.v; keep(); draw(); }, { check: F.choice[f.k] === o.v }])]),
    ...tagFields().flatMap((f) => { const all = [...new Set(S.T.items.flatMap((it) => it.data?.[f.k] || []))].sort().slice(0, 20); return all.length ? [{ head: f.label }, ...all.map((w) => ['tag', w, () => { F.tag = F.tag === w ? '' : w; keep(); draw(); }, { check: F.tag === w }])] : []; }),
    tracker.fields.some((f) => f.type === 'rating' && f.role !== 'effort') ? { head: t('rating') } : null,
    ...(tracker.fields.some((f) => f.type === 'rating' && f.role !== 'effort') ? [3, 4, 5].map((n) => ['star', t('rating_min', { n }), () => { F.min = F.min === n ? 0 : n; keep(); draw(); }, { check: F.min === n }]) : []),
  ], { placement: 'bottom-end' });
  // ---------------------------------------------------------------- saving what the panels change (name, look, fields, opening)
  const status = h('span.status', { role: 'status' }, own ? t('saved') : '');
  let timer = 0, saving = null;
  const saveTracker = () => {
    clearTimeout(timer); timer = 0; status.textContent = t('saving');
    tracker.settings.shop = S.T.tracker.settings?.shop || tracker.settings.shop || []; // the shopping list is saved by its own panel
    saving = api('trk.tracker.save', { id: tracker.id, name: tracker.name || t('untitled'), icon: tracker.icon, color: tracker.color, fields: tracker.fields, settings: tracker.settings })
      .then((r) => { setTracker({ id: tracker.id, name: tracker.name, icon: tracker.icon, color: tracker.color, updated: r.tracker.updated }); S.T.tracker = tracker; status.textContent = t('saved'); })
      .catch((e) => { status.textContent = t('not_saved'); fail(e); }).finally(() => { saving = null; });
    return saving;
  };
  const later = () => { status.textContent = t('changed'); clearTimeout(timer); timer = setTimeout(saveTracker, 700); };
  const leave = async (to) => { if (timer) await saveTracker(); else await saving; go(to); };

  // ---------------------------------------------------------------- the title bar, as the editors of SavOffice
  const tpl = TEMPLATE_LIST().find((x) => x[0] === tracker.template);
  const title = h('sav-input.dtitle', { value: tracker.name, placeholder: t('untitled'), maxlength: 120, readonly: !own, size: 'sm', 'aria-label': t('tracker_name'), spellcheck: 'false' });
  title.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') title.blur(); });
  title.addEventListener('input', () => { tracker.name = title.value.trim(); later(); drawRows(); document.title = `${tracker.name || t('untitled')} – SavTrackers`; search.placeholder = t('search_in', { n: tracker.name }); });
  const kind = h('span.etk', { style: `--c:${tracker.color}` }, icon(tracker.icon || 'list-checks'), h('span', own ? tpl ? tpl[3] : t('tpl_own') : t('shared_by', { n: S.T.by || '' })));
  const etitle = h('div.etitle', title, h('div.esub', kind, status));
  const homeA = h('a.ehome', { href: own ? '#/' : base, title: 'SavTrackers', 'aria-label': 'SavTrackers' }, h('img', { src: 'icons/favicon.svg', width: 30, height: 30, alt: '' }));
  const star = own ? h('sav-favourite-button', { icon: 'star', appearance: 'ghost', label: t('starred'), pressed: !!tracker.starred }) : null;
  star?.addEventListener('change', (e) => { tracker.starred = !!e.detail?.pressed; setTracker({ id: tracker.id, starred: tracker.starred }); api('trk.tracker.star', { id: tracker.id, on: tracker.starred }).catch(fail); });
  const shareB = own ? btn(h('span.lbl', t('share')), { icon: 'link', label: t('share'), variant: 'primary', appearance: 'soft', onclick: () => setTab('share', true) }) : null;
  const more = own ? drop(h('sav-button', { icon: 'ellipsis-vertical', appearance: 'ghost', variant: 'neutral', square: true, label: t('more') }), () => [
    ['plus', t('new_item'), () => newItem().catch(fail), { kbd: 'Alt+Shift+N' }], hasRecipe ? ['download', t('import_recipe'), () => importRecipe(tracker)] : null, '-',
    ['list', t('fields'), () => setTab('fields', true)], ['palette', t('tracker_look'), () => setTab('look', true)], ['link', t('share_tracker'), () => setTab('share', true)], hasRecipe ? ['shopping-basket', t('shop_list'), () => setTab('shop', true)] : null,
    '-', { head: t('backup_export') },
    ['archive', t('backup'), () => import('./backup.js').then((m) => m.backup(tracker))], ['hard-drive-upload', t('backup_drive'), () => import('./backup.js').then((m) => m.backup(tracker, 'drive'))],
    ['sheet', t('export_csv'), () => import('./backup.js').then((m) => m.exportAs(tracker, 'csv'))], ['braces', t('export_json'), () => import('./backup.js').then((m) => m.exportAs(tracker, 'json'))],
    '-', ['trash-2', t('tracker_delete'), async () => { if (!(await confirm(t('tracker_delete'), t('tracker_delete_t', { n: tracker.name, c: S.T.items.length }), t('delete_forever')))) return; clearTimeout(timer); timer = 0; await api('trk.tracker.delete', { id: tracker.id }); S.trackers = S.trackers.filter((x) => x.id !== tracker.id); go('#/'); }, { danger: true }],
  ], { placement: 'bottom-end', label: tracker.name }) : null;
  const account = S.user ? userMenu() : h('span.umenu', langButton(), appsButton(), btn(t('sign_in'), { appearance: 'outline', size: 'sm', onclick: () => { sessionStorage.setItem('savtrackers-next', location.hash); go('#/signin'); } }));
  const top = h('header.etop', homeA, etitle, h('div.spacer'), star, shareB, more, account);

  // ---------------------------------------------------------------- the bar of the views (as the bar of the tools of SavDocuments)
  const viewBox = h('div.evsel');
  const setView = (v) => { view = v; history.replaceState(null, '', `${base}/${v}`); drawViews(); draw(); };
  const drawViews = () => {
    const g = h('sav-radio-group.vsel', { appearance: 'buttons', size: 'sm', value: view, 'aria-label': t('view'), onchange: (e) => setView(e.currentTarget.value) },
      views.map((v) => h('sav-radio', { value: v, title: t('view_' + v) }, icon(VIEW_ICONS[v]), h('span.lbl', t('view_' + v)))));
    put(viewBox, g);
  };
  filterMenu.classList.add('efilt');
  const tools = h('div.fmt.ttools', { role: 'toolbar', 'aria-label': t('view') }, viewBox, h('i.sep'), search, h('div.spacer'), filterMenu, sortSel,
    own ? primary(h('span.lbl', t('new_item')), { icon: 'plus', size: 'sm', label: t('new_item'), class: 'enew', onclick: newItem }) : null);

  // ---------------------------------------------------------------- on the left: the trackers of the account (as the slides of SavPresentations)
  const left = h('aside.eleft'), mine = own && S.user ? S.trackers : [];
  const lq = h('sav-input', { type: 'search', size: 'sm', placeholder: t('search_trackers'), clearable: true, 'aria-label': t('search') }, icon('search', { slot: 'prefix' }));
  lq.addEventListener('keydown', (e) => e.stopPropagation());
  const rows = h('div.ilist', { role: 'list' });
  const drawRows = () => {
    const q = (lq.value || '').trim().toLowerCase();
    const list = [...mine].sort((a, b) => (b.starred ? 1 : 0) - (a.starred ? 1 : 0) || (b.last || b.updated || '').localeCompare(a.last || a.updated || ''));
    put(rows, list.filter((x) => !q || (x.name || '').toLowerCase().includes(q)).map((x) => { const on = x.id === tracker.id, c = on ? tracker.color : x.color;
      return h('a.irow', { role: 'listitem', href: '#/t/' + x.id, class: on ? 'on' : '', 'aria-current': on ? 'page' : null, onclick: (e) => { e.preventDefault(); if (!on) leave('#/t/' + x.id); } },
        h('span.ith.ic', { style: `--c:${c}` }, icon((on ? tracker.icon : x.icon) || 'list-checks')), h('span.irt', h('b', on ? tracker.name || t('untitled') : x.name), h('small', t((on ? S.T.items.length : x.count) === 1 ? 'n_item' : 'n_items', { n: on ? S.T.items.length : x.count || 0 }))), x.starred ? icon('star-on', { class: 'ist' }) : null); }));
  };
  lq.addEventListener('input', drawRows); lq.addEventListener('sav-clear', drawRows);
  const hasLeft = mine.length > 0;
  if (hasLeft) { put(left, h('div.phead', h('h2', t('my_trackers')), iconBtn('panel-left-close', t('close'), () => toggleLeft())), h('div.lsearch', lq), rows,
    h('div.lfoot', btn(t('new_tracker'), { icon: 'plus', block: true, onclick: () => import('./home.js').then((m) => m.newTrackerDialog()) }))); drawRows(); }
  const LK = 'savtrackers-left';
  const toggleLeft = (on) => { const v = on ?? !frame.classList.contains('left-open'); frame.classList.toggle('left-open', v && hasLeft); leftB?.on(v && hasLeft); if (!mobile()) localStorage.setItem(LK, v ? '1' : '0'); };

  // ---------------------------------------------------------------- under the items: the status bar
  const leftB = hasLeft ? iconBtn('panel-left', t('my_trackers'), () => toggleLeft(), { place: 'top' }) : null; // lit while the panel is open, as in the other apps
  const bottom = h('div.ebottom', leftB, h('span.epos', count), filtersOn, h('div.spacer'), iconBtn('printer', t('print'), () => print(), { place: 'top' }));

  // ---------------------------------------------------------------- on the right: the panels and their rail (as in SavDocuments)
  const forms = own ? trackerForms(tracker, later, { fields: () => { views = viewsOf(tracker); words.clear(); drawViews(); draw(); }, look: () => { frame.style.setProperty('--tc', tracker.color); kind.style.setProperty('--c', tracker.color); put(kind, icon(tracker.icon || 'list-checks'), h('span', tpl ? tpl[3] : t('tpl_own'))); drawRows(); } }) : null;
  const panel = h('aside.epanel'), rail = h('sav-bottom-nav.rail', { label: t('panels') });
  const TABS = [['details', 'info'], ...(own ? [['fields', 'list'], ['look', 'palette'], ['open', 'door-open'], ['share', 'link'], ...(hasRecipe ? [['shop', 'shopping-basket']] : []), ['backup', 'archive']] : [])];
  const tabName = (k) => ({ fields: t('fields'), look: t('tracker_look'), open: t('tracker_settings'), shop: t('shop_list'), backup: t('backup_export') }[k] || t('tab_' + k));
  let tab = wantPanel || (() => { const v = localStorage.getItem('savtrackers-tpanel'); return mobile() ? '' : v === null ? 'details' : v; })();
  if (!TABS.some((x) => x[0] === tab)) tab = '';
  function drawRail() { queueMicrotask(() => window.SavOffice?.railMore?.(rail)); put(rail, TABS.map(([k, ic]) => h('sav-bottom-nav-item', { label: tabName(k), icon: ic, value: k, current: tab === k }))); }
  rail.addEventListener('sav-select', (e) => { e.stopPropagation(); setTab(e.detail.value); });
  function setTab(k, force) {
    tab = force || tab !== k ? k : '';
    if (!mobile()) localStorage.setItem('savtrackers-tpanel', tab);
    frame.classList.toggle('has-panel', !!tab);
    drawRail(); drawPanel();
  }
  const kv = (label, value) => h('div.kv', h('small.muted', label), h('span', value));
  const appT = (ic, label, text, run) => tile(label, run, { class: 'apt' }, icon(ic), h('div', h('b', label), h('small.muted', text)));
  function drawPanel() {
    if (!tab) return put(panel);
    let body;
    if (tab === 'details') {
      const items = S.T.items, rated = items.map((it) => ratingOf(tracker, it)).filter((v) => v > 0), last = items.reduce((a, it) => (it.updated > a ? it.updated : a), '');
      body = [h('section.psec', kv(t('items_n'), String(items.length)), kv(t('favourites'), String(items.filter((it) => it.starred).length)),
        rated.length ? kv(t('avg_rating'), fmtNum(rated.reduce((a, b) => a + b, 0) / rated.length, 1)) : null, kv(t('with_photos'), String(items.filter((it) => it.cover).length)), kv(t('last_change'), last ? when(last) : '—')),
        h('section.psec', kv(t('template'), tpl ? tpl[3] : t('tpl_own')), kv(t('fields'), String(tracker.fields.length)), !own && S.T.by ? kv(t('shared_by_l'), S.T.by) : null),
        views.includes('stats') ? h('section.psec', btn(t('view_stats'), { icon: VIEW_ICONS.stats, size: 'sm', onclick: () => setView('stats') })) : null];
    } else if (tab === 'fields') body = [forms.fields()];
    else if (tab === 'look') body = [h('p.muted.hint', t('tracker_look_t')), forms.look()];
    else if (tab === 'open') body = [h('p.muted.hint', t('tracker_settings_t')), forms.open()];
    else if (tab === 'share') body = [shareBox(tracker)];
    else if (tab === 'shop') { body = [h('p.muted.hint', t('shop_panel_t'))]; import('./shop.js').then((m) => { if (tab === 'shop') panel.querySelector('.pbody')?.append(m.shopBox(S.T.tracker)); }); }
    else body = [h('p.muted.hint', t('backup_panel_t')), h('div.apts',
      appT('archive', t('backup'), t('backup_t'), () => import('./backup.js').then((m) => m.backup(tracker))), appT('hard-drive-upload', t('backup_drive'), 'SavDrive', () => import('./backup.js').then((m) => m.backup(tracker, 'drive'))),
      appT('sheet', t('export_csv'), t('export_csv_t'), () => import('./backup.js').then((m) => m.exportAs(tracker, 'csv'))), appT('braces', t('export_json'), t('export_json_t'), () => import('./backup.js').then((m) => m.exportAs(tracker, 'json'))),
      hasRecipe ? appT('download', t('import_recipe'), t('import_recipe_short'), () => importRecipe(tracker)) : null)];
    put(panel, h('div.phead', h('h2', tabName(tab)), iconBtn('x', t('close'), () => setTab(tab))), h('div.pbody', body));
  }

  const frame = h('div.writer.trackw', { style: `--tc:${tracker.color}` }, top, tools, h('div.emain', left, h('section.ecenter', h('div.desk', h('div.tpaper', body)), bottom), panel, rail));
  if (hasLeft && !mobile() && localStorage.getItem(LK) !== '0') frame.classList.add('left-open');
  leftB?.on(frame.classList.contains('left-open'));
  if (tab) frame.classList.add('has-panel');
  put(root, frame);
  drawViews(); drawRail(); drawPanel(); draw();
  document.title = `${tracker.name} – SavTrackers`;
  commands([tracker.name, [own ? ['plus', t('new_item'), newItem, 'Alt+Shift+N'] : null, own && hasRecipe ? ['download', t('import_recipe'), () => importRecipe(tracker)] : null, hasLeft ? ['panel-left', t('my_trackers'), () => toggleLeft()] : null,
    ...TABS.map(([k, ic]) => [ic, tabName(k), () => setTab(k, true)]), ...views.map((v) => [VIEW_ICONS[v], t('view_' + v), () => setView(v)])]]);

  const keys = (e) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || document.querySelector('sav-dialog[open], sav-dropdown[open]')) return;
    if (e.composedPath().some((x) => /^(input|textarea|sav-input|sav-textarea|sav-select)$/.test(x.localName || ''))) return;
    if (own && e.code === 'KeyN' && e.altKey && e.shiftKey) { e.preventDefault(); newItem().catch(fail); }
    if (!e.altKey && e.key === '/') { e.preventDefault(); search.focus(); }
  };
  addEventListener('keydown', keys);
  return () => { removeEventListener('keydown', keys); body.querySelector('.wmap')?.destroy?.(); if (timer) saveTracker(); };
}
