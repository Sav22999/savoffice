/**
 * A tracker: its items in one of its views, with the search, the filters (favourites, the choices, the tags, a rating at
 * least), the order, a new item (N), a recipe from a link, the shopping list, the link to share it and its backups.
 * Opened from its read-only link it can only be read.
 */
import { btn, confirm, copyText, dialog, drop, empty, fail, h, icon, iconBtn, primary, put, segmented, select, toast } from './ui.js';
import { t } from './i18n.js';
import { S, api, loadTracker, photoUrl, setTracker } from './store.js';
import { brand, commands, credit, go, userMenu } from './account.js';
import { VIEW_FN, VIEW_ICONS, dateOf, ratingOf, viewsOf } from './views.js';
import { itemWords } from './item.js';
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
  const search = h('sav-input.hsearch', { placeholder: t('search_in', { n: tracker.name }), value: F.q, clearable: true, size: 'sm', 'aria-label': t('search') }, icon('search', { slot: 'prefix' }));
  let st = 0;
  search.addEventListener('input', () => { clearTimeout(st); st = setTimeout(() => { F.q = search.value; keep(); draw(); }, 150); });
  search.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') { search.value = ''; F.q = ''; keep(); draw(); search.blur(); } });
  const viewSel = segmented(t('view'), view, views.map((v) => [v, VIEW_ICONS[v], t('view_' + v)]), (v) => { view = v; history.replaceState(null, '', `${base}/${v}`); draw(); }, { class: 'vsel' });
  const sortSel = select(null, [['updated', t('sort_updated')], ['created', t('sort_created')], ['date', t('sort_date')], ['date_asc', t('sort_date_asc')], ['title', t('sort_title')], ['rating', t('sort_rating')]], F.sort, (v) => { F.sort = v; keep(); draw(); }, { 'aria-label': t('sort'), style: 'width:11rem' });
  const filterMenu = drop(h('sav-button', { icon: 'list-filter', size: 'sm', appearance: 'outline', caret: true }, t('filters')), () => [
    ['star', t('favourites_only'), () => { F.star = !F.star; keep(); draw(); }, { check: F.star }],
    ...choiceFields.flatMap((f) => [{ head: f.label }, ...f.opts.options.map((o) => [o.i || 'circle', o.l, () => { F.choice[f.k] = F.choice[f.k] === o.v ? '' : o.v; keep(); draw(); }, { check: F.choice[f.k] === o.v }])]),
    ...tagFields.flatMap((f) => { const all = [...new Set(S.T.items.flatMap((it) => it.data?.[f.k] || []))].sort().slice(0, 20); return all.length ? [{ head: f.label }, ...all.map((w) => ['tag', w, () => { F.tag = F.tag === w ? '' : w; keep(); draw(); }, { check: F.tag === w }])] : []; }),
    tracker.fields.some((f) => f.type === 'rating' && f.role !== 'effort') ? { head: t('rating') } : null,
    ...(tracker.fields.some((f) => f.type === 'rating' && f.role !== 'effort') ? [3, 4, 5].map((n) => ['star', t('rating_min', { n }), () => { F.min = F.min === n ? 0 : n; keep(); draw(); }, { check: F.min === n }]) : []),
  ], { placement: 'bottom-start' });
  const more = own ? drop(h('sav-button', { icon: 'ellipsis', label: t('more'), appearance: 'ghost', size: 'sm', square: true }), () => [
    ['sliders-horizontal', t('edit_fields'), () => go(`${base}/fields`)], ['link', t('share_tracker'), () => shareTracker(tracker)],
    hasRecipe ? ['shopping-basket', t('shop_list'), () => import('./shop.js').then((m) => m.shopDialog(S.T.tracker))] : null,
    hasRecipe ? ['download', t('import_recipe'), () => importRecipe(tracker)] : null,
    '-', { head: t('backup_export') },
    ['archive', t('backup'), () => import('./backup.js').then((m) => m.backup(tracker))], ['hard-drive-upload', t('backup_drive'), () => import('./backup.js').then((m) => m.backup(tracker, 'drive'))],
    ['sheet', t('export_csv'), () => import('./backup.js').then((m) => m.exportAs(tracker, 'csv'))], ['braces', t('export_json'), () => import('./backup.js').then((m) => m.exportAs(tracker, 'json'))],
    '-', ['trash-2', t('tracker_delete'), async () => { if (!(await confirm(t('tracker_delete'), t('tracker_delete_t', { n: tracker.name, c: S.T.items.length }), t('delete_forever')))) return; await api('trk.tracker.delete', { id: tracker.id }); S.trackers = S.trackers.filter((x) => x.id !== tracker.id); go('#/'); }, { danger: true }],
  ], { placement: 'bottom-end' }) : null;

  const top = h('header.htop', brand(own ? '#/' : base), search, h('div.spacer'), S.user ? userMenu() : btn(t('sign_in'), { appearance: 'outline', size: 'sm', href: '#/signin' }));
  const head = h('div.thead', h('div.ttitle', h('span.tico', { style: `--c:${tracker.color}` }, icon(tracker.icon || 'list')), h('div', h('h1', tracker.name), own ? count : h('small.muted', t('shared_by', { n: S.T.by || '' })))),
    h('span.grow'), hasRecipe && own ? iconBtn('shopping-basket', t('shop_list'), () => import('./shop.js').then((m) => m.shopDialog(S.T.tracker))) : null,
    own ? primary(t('new_item'), { icon: 'plus', size: 'sm', onclick: newItem }) : null, more);
  const tools = h('div.ttools', viewSel, h('span.grow'), filterMenu, sortSel);
  put(root, h('div.home.trackp', { style: `--tc:${tracker.color}` }, top, h('main.tmain', own ? h('div.tback', btn(t('my_trackers'), { icon: 'arrow-left', appearance: 'ghost', size: 'sm', href: '#/' })) : null, head, tools, filtersOn, body), credit()));
  draw();
  document.title = `${tracker.name} – SavTrackers`;
  commands([tracker.name, [own ? ['plus', t('new_item'), newItem, 'N'] : null, own && hasRecipe ? ['download', t('import_recipe'), () => importRecipe(tracker)] : null, own ? ['sliders-horizontal', t('edit_fields'), `${base}/fields`] : null, own ? ['link', t('share_tracker'), () => shareTracker(tracker)] : null, ...views.map((v) => [VIEW_ICONS[v], t('view_' + v), () => { view = v; viewSel.value = v; draw(); }])]]);

  const keys = (e) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('sav-dialog[open], sav-dropdown[open]')) return;
    if (e.composedPath().some((x) => /^(input|textarea|sav-input|sav-textarea|sav-select)$/.test(x.localName || ''))) return;
    if (e.key === 'n' && own) { e.preventDefault(); newItem().catch(fail); }
    if (e.key === '/') { e.preventDefault(); search.focus(); }
  };
  addEventListener('keydown', keys);
  return () => { removeEventListener('keydown', keys); body.querySelector('.wmap')?.destroy?.(); };
}
