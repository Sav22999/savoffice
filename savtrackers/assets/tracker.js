/**
 * A tracker, as the page of a group in SavSplits (and of a schedule in SavSchedules): the bar (back, fields, share, new,
 * more), the title with its template, four numbers, then its views as tabs in a card, each with the search, the filters
 * (favourites, the choices, the tags, a rating at least) and the order. A recipe from a link, the shopping list, the link
 * to share it and its backups. Opened from its read-only link it can only be read.
 */
import { btn, confirm, copyText, dialog, drop, empty, fail, h, icon, iconBtn, primary, put, select, toast } from './ui.js';
import { t, when } from './i18n.js';
import { S, api, loadTracker, photoUrl, setTracker } from './store.js';
import { brand, commands, credit, go, langButton, userMenu } from './account.js';
import { appsButton } from './office.js';
import { TEMPLATE_LIST } from './templates.js';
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

function shareTracker(tracker) {
  let code = tracker.share;
  const box = h('div.share'), link = () => `${location.origin}${location.pathname}#/s/${code}`;
  const call = async (mode) => { code = (await api('trk.tracker.share', { id: tracker.id, mode })).share; tracker.share = code; setTracker({ id: tracker.id, share: code }); fill(); };
  const fill = () => put(box, h('p.muted', t('share_tracker_t')), code ? h('div.linkrow', h('code', link()), btn(t('copy'), { size: 'sm', icon: 'copy', onclick: () => copyText(link(), t('link_copied')) })) : null,
    h('div.prow.wrap', code ? null : btn(t('share_make'), { variant: 'primary', appearance: 'solid', size: 'sm', icon: 'link', onclick: () => call('on') }), code ? btn(t('share_new'), { size: 'sm', icon: 'refresh-cw', onclick: () => call('new') }) : null, code ? btn(t('share_off'), { size: 'sm', variant: 'danger', appearance: 'ghost', icon: 'link-2-off', onclick: () => call('off') }) : null),
    tracker.fields.some((f) => f.type === 'checklist' && f.opts?.private) ? h('small.muted', t('share_private_t')) : null);
  fill();
  dialog({ title: t('share_tracker'), width: '32rem', body: box, actions: [{ label: t('close'), primary: true }] });
}

export async function trackerScreen(root, src, want = '') {
  const own = !!src.id;
  if (!own || S.T?.src?.id !== src.id || S.T?.src?.s !== src.s) put(root, h('div.wait', h('sav-spinner', { style: 'font-size:2rem' })));
  await loadTracker(src);
  const { tracker } = S.T, views = viewsOf(tracker);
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
  const choiceFields = tracker.fields.filter((f) => f.type === 'choice' && f.opts?.options?.length).slice(0, 4), tagFields = tracker.fields.filter((f) => f.type === 'tags');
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
  const sortSel = select(null, [['updated', t('sort_updated')], ['created', t('sort_created')], ['date', t('sort_date')], ['date_asc', t('sort_date_asc')], ['title', t('sort_title')], ['rating', t('sort_rating')]], F.sort, (v) => { F.sort = v; keep(); draw(); }, { 'aria-label': t('sort'), size: 'sm', style: 'width:11rem' });
  const filterMenu = drop(h('sav-button', { icon: 'list-filter', size: 'sm', appearance: 'outline', caret: true }, t('filters')), () => [
    ['star', t('favourites_only'), () => { F.star = !F.star; keep(); draw(); }, { check: F.star }],
    ...choiceFields.flatMap((f) => [{ head: f.label }, ...f.opts.options.map((o) => [o.i || 'circle', o.l, () => { F.choice[f.k] = F.choice[f.k] === o.v ? '' : o.v; keep(); draw(); }, { check: F.choice[f.k] === o.v }])]),
    ...tagFields.flatMap((f) => { const all = [...new Set(S.T.items.flatMap((it) => it.data?.[f.k] || []))].sort().slice(0, 20); return all.length ? [{ head: f.label }, ...all.map((w) => ['tag', w, () => { F.tag = F.tag === w ? '' : w; keep(); draw(); }, { check: F.tag === w }])] : []; }),
    tracker.fields.some((f) => f.type === 'rating' && f.role !== 'effort') ? { head: t('rating') } : null,
    ...(tracker.fields.some((f) => f.type === 'rating' && f.role !== 'effort') ? [3, 4, 5].map((n) => ['star', t('rating_min', { n }), () => { F.min = F.min === n ? 0 : n; keep(); draw(); }, { check: F.min === n }]) : []),
  ], { placement: 'bottom-end' });
  const shop = () => import('./shop.js').then((m) => m.shopDialog(S.T.tracker));
  const more = own ? drop(h('sav-button', { icon: 'ellipsis-vertical', label: t('more'), appearance: 'ghost', size: 'sm', square: true }), () => [
    hasRecipe ? ['shopping-basket', t('shop_list'), shop] : null,
    hasRecipe ? ['download', t('import_recipe'), () => importRecipe(tracker)] : null,
    hasRecipe ? '-' : null, { head: t('backup_export') },
    ['archive', t('backup'), () => import('./backup.js').then((m) => m.backup(tracker))], ['hard-drive-upload', t('backup_drive'), () => import('./backup.js').then((m) => m.backup(tracker, 'drive'))],
    ['sheet', t('export_csv'), () => import('./backup.js').then((m) => m.exportAs(tracker, 'csv'))], ['braces', t('export_json'), () => import('./backup.js').then((m) => m.exportAs(tracker, 'json'))],
    '-', ['trash-2', t('tracker_delete'), async () => { if (!(await confirm(t('tracker_delete'), t('tracker_delete_t', { n: tracker.name, c: S.T.items.length }), t('delete_forever')))) return; await api('trk.tracker.delete', { id: tracker.id }); S.trackers = S.trackers.filter((x) => x.id !== tracker.id); go('#/'); }, { danger: true }],
  ], { placement: 'bottom-end' }) : null;

  const top = h('header.htop', brand(own ? '#/' : base), h('div.spacer'),
    S.user ? userMenu() : [langButton(), appsButton(), btn(t('sign_in'), { appearance: 'outline', size: 'sm', onclick: () => { sessionStorage.setItem('savtrackers-next', location.hash); go('#/signin'); } })]);
  const head = h('div.rhead', own ? btn(t('my_trackers'), { icon: 'arrow-left', appearance: 'ghost', size: 'sm', onclick: () => go('#/') }) : null, h('span.spacer'),
    own ? btn(t('fields'), { icon: 'sliders-horizontal', size: 'sm', class: 'rlb', label: t('fields'), onclick: () => go(`${base}/fields`) }) : null,
    own ? btn(t('share'), { icon: 'link', size: 'sm', class: 'rlb', label: t('share'), onclick: () => shareTracker(tracker) }) : null,
    own ? primary(t('new_item'), { icon: 'plus', size: 'sm', class: 'addb', onclick: newItem }) : null, more);
  const tpl = TEMPLATE_LIST().find((x) => x[0] === tracker.template);
  const last = S.T.items.reduce((a, it) => (it.updated > a ? it.updated : a), '');
  const title = h('div.rtitle', h('span.rk', icon(tracker.icon || 'list-checks'), tpl ? tpl[3] : t('tpl_own')), h('h1', tracker.name),
    h('p.muted', own ? [count, last ? ' · ' + t('changed_w', { w: when(last) }) : ''] : t('shared_by', { n: S.T.by || '' })));
  // four numbers: how many, the favourites, the average rating (or the ones with photos), the last change
  const stat = (label, value, ic) => h('sav-card.stat', h('div.sti', icon(ic)), h('div', h('small.muted', label), h('strong', value)));
  const rated = S.T.items.map((it) => ratingOf(tracker, it)).filter((v) => v > 0);
  const stats = h('div.stats', stat(t('items_n'), String(S.T.items.length), tracker.icon || 'list-checks'), stat(t('favourites'), String(S.T.items.filter((it) => it.starred).length), 'star'),
    rated.length ? stat(t('avg_rating'), fmtNum(rated.reduce((a, b) => a + b, 0) / rated.length, 1), 'star-half') : stat(t('with_photos'), String(S.T.items.filter((it) => it.cover).length), 'image'),
    stat(t('last_change'), last ? when(last) : '—', 'clock'));
  // the views as tabs; the search, the filters and the order go with the tab open
  const tools = h('div.etools', search, h('span.grow'), filterMenu, sortSel);
  const tabs = h('sav-tabs.gtabs', { active: view }, views.map((v) => h('sav-tab', { name: v, label: t('view_' + v), icon: VIEW_ICONS[v] }, h('div.tabbody', { 'data-tab': v }))));
  const fill = () => { const box = tabs.querySelector(`.tabbody[data-tab="${view}"]`); tabs.querySelectorAll('.tabbody').forEach((b) => { if (b !== box) b.replaceChildren(); }); box?.replaceChildren(tools, filtersOn, body); draw(); };
  const setView = (v) => { view = v; if (tabs.active !== v) tabs.active = v; history.replaceState(null, '', `${base}/${v}`); fill(); };
  tabs.addEventListener('sav-tab-show', (e) => { if (e.target !== tabs) return; setView(e.detail.name); });
  const fab = own ? h('sav-button.fab', { variant: 'primary', appearance: 'solid', icon: 'plus', label: t('new_item'), size: 'lg', onclick: () => newItem().catch(fail) }) : null;
  // phones and tablets: the views in the bar at the bottom of SavOffice (the row of tabs is left out)
  const bnav = window.SavOffice?.bottomNav?.({ label: tracker.name, current: view, items: views.map((v) => ({ value: v, icon: VIEW_ICONS[v], label: t('view_' + v), run: () => setView(v) })) });
  put(root, h('div.home.resp.trackp', { style: `--c:${tracker.color};--tc:${tracker.color}` }, top, h('main.rmain', head, title, stats, h('div.rbody.solo', h('sav-card.tcard', tabs))), credit(), fab, bnav));
  fill();
  document.title = `${tracker.name} – SavTrackers`;
  commands([tracker.name, [own ? ['plus', t('new_item'), newItem, 'Alt+Shift+N'] : null, own && hasRecipe ? ['download', t('import_recipe'), () => importRecipe(tracker)] : null, own && hasRecipe ? ['shopping-basket', t('shop_list'), shop] : null, own ? ['sliders-horizontal', t('edit_fields'), `${base}/fields`] : null, own ? ['link', t('share_tracker'), () => shareTracker(tracker)] : null, ...views.map((v) => [VIEW_ICONS[v], t('view_' + v), () => setView(v)])]]);

  const keys = (e) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || document.querySelector('sav-dialog[open], sav-dropdown[open]')) return;
    if (e.composedPath().some((x) => /^(input|textarea|sav-input|sav-textarea|sav-select)$/.test(x.localName || ''))) return;
    if (own && e.code === 'KeyN' && e.altKey && e.shiftKey) { e.preventDefault(); newItem().catch(fail); }
    if (!e.altKey && e.key === '/') { e.preventDefault(); search.focus(); }
  };
  addEventListener('keydown', keys);
  return () => { removeEventListener('keydown', keys); body.querySelector('.wmap')?.destroy?.(); };
}
