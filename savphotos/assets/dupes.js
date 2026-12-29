/**
 * The copies: photos that are the same file (the same content) or the same picture (a smaller or more compressed copy, the
 * one sent by a chat, an edit of the size), found on the server after they arrive (photos.dupes). For each group one is
 * kept, chosen by a rule (the largest file, the best quality: the default; the most pixels; the oldest; the newest) or by
 * a press on the one to keep; the others are merged into it (its albums, favourite, date and place when it has none) and
 * go to the trash of SavDrive, from where they come back with Undo. "Don't report again" remembers the photos of a group
 * two by two: they are not shown together again, unless a new copy of one of them arrives; then the group comes back with
 * the new one marked, and the photos already said apart are kept (one never goes to the trash for the other).
 */
import { btn, bytes, confirm, dialog, dropBtn, empty, errText, h, icon, iconBtn, inApp, installed, put, selBar, select, toast } from './ui.js';
import { getLang, placeLocal, t } from './i18n.js';
import { api, openTab, thumbFor } from './store.js';
import { commands, frame, go, pageMenu, prefs, setPrefs } from './account.js';
import { takenLabel, typeLabel } from './grid.js';
import { did } from '../../assets/savoffice/undo.js';
import { again } from './albums.js';
import { bandSelect } from './band.js';
import { leftText, pace } from './share.js';
import { refreshSpace } from './library.js';

const RULES = ['size', 'pixels', 'oldest', 'newest'];
const pick = (rule, items) => {
  const px = (x) => (x.w || 0) * (x.h || 0), when = (x) => x.t || '9999';
  const by = { size: (a, b) => b.size - a.size || px(b) - px(a), pixels: (a, b) => px(b) - px(a) || b.size - a.size, oldest: (a, b) => when(a).localeCompare(when(b)) || b.size - a.size, newest: (a, b) => when(b).localeCompare(when(a)) || b.size - a.size }[rule];
  return [...items].sort(by)[0].id;
};

export async function dupesPage(root) {
  let gone = false, data = null, rule = RULES.includes(prefs().dupeRule) ? prefs().dupeRule : 'size';
  const keep = new Map(); // group (its first id) -> the id kept, when chosen by hand
  const sel = new Set(); // the groups chosen (gkey): merged or not reported again together
  const gkey = (g) => g.items.map((x) => x.id).sort().join(',');
  const chosen = () => data.groups.filter((g) => sel.has(gkey(g)));
  const head = h('div.dhead'), note = h('div.lnote'), box = h('div.dubox');
  const main = h('main.hmain.dmain', head, note, box);
  frame(root, 'duplicates', main, { cls: 'photos' });
  document.title = t('duplicates') + ' – SavPhotos';
  commands();
  // the title and what is going on at once: the first answer can take a while with many photos
  put(head, h('h1', t('duplicates')));
  const busy = (what) => put(note, h('sav-alert', { variant: 'neutral' }, h('sav-spinner', { slot: 'icon' }), h('b', what), h('small.muted', ' ' + t('dupes_why'))));
  busy(t('dupes_wait'));
  put(box, h('div.dulist', Array.from({ length: 3 }, () => h('sav-skeleton.dusk', { shape: 'rect' }))));

  // the copies shown as they are found: at once those known so far, then, while the photos just arrived are prepared (a few
  // at a time), the new ones are added at the end; the groups already on screen stay where they are (one that grew is
  // updated in its place). run: a newer load (after a merge, an undo…) stops the one before
  let run = 0;
  async function load() {
    const me = ++run;
    const still = () => !gone && me === run;
    try {
      let fresh = await api('photos.dupes', undefined, { quick: 1 });
      const p = pace({ minMs: 8000, minUnits: 1 }), from = fresh.left || 0; // about how long the preparing still needs
      while (still()) {
        data = { ...fresh, groups: inPlace(data?.groups, fresh.groups) };
        if (!(fresh.left > 0)) break;
        p.add(Math.max(0, from - fresh.left));
        busy(t(fresh.left === 1 ? 'dupes_scanning_1' : 'dupes_scanning', { n: fresh.left.toLocaleString((getLang() === 'it' ? 'it-IT' : 'en-GB')) }) + (leftText(p, fresh.left) ? ' ' + leftText(p, fresh.left) : ''));
        draw();
        await api('photos.dupes.scan', {});
        if (!still()) return;
        fresh = await api('photos.dupes', undefined, { quick: 1 });
      }
    } catch (e) { if (still()) { put(note); if (data) draw(); else put(box, h('div.dempty', empty('cloud-off', errText(e)))); if (data) toast(errText(e), 'danger'); } return; }
    if (!still()) return;
    put(note);
    draw();
  }
  /** the groups in the order already on screen: each old group replaced by the new one with any of its photos, the new
   *  groups at the end, those gone (merged, said apart) left out */
  function inPlace(old, fresh) {
    if (!old?.length) return fresh;
    const of = new Map();
    fresh.forEach((g, i) => g.items.forEach((x) => { if (!of.has(x.id)) of.set(x.id, i); }));
    const used = new Set(), out = [];
    for (const g of old) {
      const i = g.items.map((x) => of.get(x.id)).find((j) => j !== undefined && !used.has(j));
      if (i !== undefined) { used.add(i); out.push(fresh[i]); }
    }
    fresh.forEach((g, i) => { if (!used.has(i)) out.push(g); });
    return out;
  }
  // the one kept: chosen by hand, or by the rule; in a group that came back, among the photos already there (the new copy
  // is the one that goes, the ones said apart stay)
  const shown = new Map(); // what a group shows → its element on screen
  const kept = (g) => { const old = new Set((g.apart || []).flat()); return keep.get(g.items[0].id) || pick(rule, old.size ? g.items.filter((x) => old.has(x.id)) : g.items); };
  // the photos said not to be copies of id (a group that came back with a new copy)
  const apart = (g, id) => new Set((g.apart || []).filter((p) => p.includes(id)).map((p) => (p[0] === id ? p[1] : p[0])));
  // what goes to the trash: every photo but the one kept and those said apart from it
  const trashOf = (g) => { const k = kept(g), no = apart(g, k); return g.items.filter((x) => x.id !== k && !no.has(x.id)); };
  function draw() {
    const groups = data.groups;
    // the choice keeps only groups still there (after a merge, an undo, a new scan)
    const keys = new Set(groups.map(gkey));
    for (const k of sel) if (!keys.has(k)) sel.delete(k);
    if (!groups.length) {
      drawHead(); shown.clear();
      // still photos to prepare: none so far, not "no copies"
      if (data.left > 0) put(box, h('p.muted.dnone', t('dupes_none_yet')));
      else put(box, h('div.dempty', empty('check-circle', t('no_dupes'), t('no_dupes_t'))));
      return;
    }
    // the groups already on screen are kept as they are (their pictures are not loaded again, nothing jumps), unless what
    // they show changed (the photo kept, a photo more)
    const now = new Map(), els = groups.map((g) => {
      const v = gkey(g) + '|' + kept(g) + '|' + JSON.stringify(g.apart || []);
      const el = shown.get(v) || group(g);
      now.set(v, el);
      return el;
    });
    shown.clear(); now.forEach((el, v) => shown.set(v, el));
    const list = box.querySelector(':scope > .dulist');
    if (list && box.querySelector(':scope > .duhint')) list.replaceChildren(...els);
    else put(box, h('p.muted.small.duhint', t('dupes_hint')), h('div.dulist', els));
    drawHead();
  }
  /** the header: the counts, the rule and Merge all; or, with groups chosen, what can be done with them */
  function drawHead() {
    const groups = data.groups;
    box.querySelectorAll('.dugroup').forEach((el) => { const on = sel.has(el.dataset.k); el.classList.toggle('on', on); const c = el.querySelector('sav-checkbox.dupick'); if (c && c.checked !== on) c.checked = on; });
    box.querySelector('.dulist')?.classList.toggle('choosing', sel.size > 0);
    root.firstElementChild.classList.toggle('choosing', sel.size > 0);
    if (sel.size) {
      const list = chosen(), n = list.reduce((a, g) => a + trashOf(g).length, 0);
      put(head, selBar(() => { sel.clear(); drawHead(); }, t(sel.size === 1 ? 'n_groups_chosen_1' : 'n_groups_chosen', { n: sel.size }), null, [
        btn(h('span.lbl', t('not_dupes')), { icon: 'eye-off', label: t('not_dupes'), size: 'sm', appearance: 'ghost', onclick: () => ignoreMany(list) }),
        btn(h('span.lbl', t('merge')), { icon: 'merge', label: t('merge'), size: 'sm', variant: 'primary', appearance: 'solid', disabled: !n || null, onclick: () => merge(list) })]));
      return;
    }
    const extra = groups.reduce((a, g) => a + trashOf(g).length, 0), free = groups.reduce((a, g) => a + trashOf(g).reduce((b, x) => b + x.size, 0), 0);
    put(head, h('h1', t('duplicates')), groups.length ? h('small.dcount', t('dupes_count', { groups: t(groups.length === 1 ? 'n_groups_1' : 'n_groups', { n: groups.length }), copies: t(extra === 1 ? 'n_copies_1' : 'n_copies', { n: extra }), size: bytes(free) })) : null, h('span.grow'),
      groups.length ? select(null, RULES.map((r) => [r, t('keep_' + r)]), rule, (v) => { rule = v; keep.clear(); setPrefs({ dupeRule: v }).catch(() => {}); draw(); }, { 'aria-label': t('keep_rule'), class: 'durule' }) : null,
      groups.length ? btn(h('span.lbl', t('merge_all')), { icon: 'merge', label: t('merge_all'), variant: 'primary', appearance: 'solid', size: 'sm', onclick: () => merge(groups) }) : null,
      groups.length ? dropBtn('ellipsis-vertical', t('more'), () => [
        ['square-check', t('choose_all_groups'), () => { groups.forEach((g) => sel.add(gkey(g))); drawHead(); }],
        ['eye-off', t('not_dupes_all'), () => ignoreMany(groups, true)],
      ], { caret: false, placement: 'bottom-end' }) : null);
  }
  function group(g) {
    const k = kept(g), stays = apart(g, k), seen = new Set((g.apart || []).flat());
    const tile = (x) => {
      const on = x.id === k, stay = stays.has(x.id);
      const im = h('span.duimg');
      thumbFor(x).then((u) => { im.style.backgroundImage = `url("${u}")`; }, () => im.append(icon(x.video ? 'film' : 'image')));
      // in a group of 3 or more: this one is not a copy of the others (it leaves the group, the others stay together)
      const out = g.items.length > 2 ? iconBtn('circle-slash', t('not_a_copy'), () => notCopy(g, x), { class: 'duout', place: 'top', appearance: 'solid', variant: 'neutral' }) : null;
      const w = h('div.dutw', out, h('button.dutile' + (on ? '.keep' : stay ? '.stay' : ''), { type: 'button', 'aria-pressed': String(on), title: t(on ? 'kept' : 'keep_this'), onclick: () => { if (band.swallow) { band.swallow = false; return; } keep.set(g.items[0].id, x.id); draw(); } },
        im, h('span.dutag', icon(on ? 'check' : stay ? 'eye-off' : 'trash'), t(on ? 'kept' : stay ? 'stays_apart' : 'to_trash')),
        g.apart && !seen.has(x.id) ? h('span.dunew', t('dupe_new')) : null,
        h('span.dutext', h('b', x.name), h('small', [typeLabel(x), bytes(x.size), x.w ? `${x.w} × ${x.h}` : ''].filter(Boolean).join(' · ')), h('small', [takenLabel(x.t), placeLocal(x.place)].filter(Boolean).join(' · ')))));
      // the right click on a photo: keep it, take it out (3 or more), or look at it
      w.soMenu = () => [
        on ? null : ['check', t('keep_this'), () => { keep.set(g.items[0].id, x.id); draw(); }],
        g.items.length > 2 ? ['circle-slash', t('not_a_copy'), () => notCopy(g, x)] : null,
        installed ? null : ['app-window', t(x.video ? 'open_video_tab' : 'open_photo_tab'), () => openTab(x.id)],
        '-', ...groupMenu(g)];
      return w;
    };
    const k0 = gkey(g);
    const pickBox = h('sav-checkbox.pick.dupick', { checked: sel.has(k0) || null, 'aria-label': t('choose_group') });
    pickBox.addEventListener('change', () => { if (pickBox.checked) sel.add(k0); else sel.delete(k0); drawHead(); });
    const sec = h('section.dugroup' + (sel.has(k0) ? '.on' : ''), { 'data-k': k0 }, h('div.duhead', pickBox, h('sav-badge', { variant: g.same ? 'primary' : 'neutral', appearance: 'soft', pill: true }, t(g.same ? 'dupe_same' : 'dupe_alike')), h('span.grow'),
      btn(t('not_dupes'), { size: 'sm', appearance: 'ghost', icon: 'eye-off', title: t('not_dupes_t', { n: g.items.length }), onclick: () => ignore(g) }), btn(t('merge'), { size: 'sm', icon: 'merge', onclick: () => merge([g]) })),
    g.apart ? h('p.dunote', icon('info'), t('dupe_back')) : null,
    h('div.dutiles', g.items.map(tile)));
    // the right click on the group (outside its photos): choose it, merge it, do not report it again
    sec.soMenu = () => groupMenu(g);
    return sec;
  }
  /** what can be done with one group; on one of many groups chosen, with all of them */
  function groupMenu(g) {
    const k = gkey(g);
    if (sel.has(k) && sel.size > 1) return chosenMenu();
    return [
      [sel.has(k) ? 'x' : 'square-check', t(sel.has(k) ? 'unchoose_group' : 'choose_group'), () => { if (sel.has(k)) sel.delete(k); else sel.add(k); drawHead(); }],
      trashOf(g).length ? ['merge', t('merge'), () => merge([g])] : null,
      ['eye-off', t('not_dupes'), () => ignore(g)],
    ];
  }
  const chosenMenu = () => { const list = chosen(); return [{ head: t(list.length === 1 ? 'n_groups_chosen_1' : 'n_groups_chosen', { n: list.length }) },
    list.some((g) => trashOf(g).length) ? ['merge', t('merge'), () => merge(list)] : null, ['eye-off', t('not_dupes'), () => ignoreMany(list)], '-', ['x', t('clear_sel'), () => { sel.clear(); drawHead(); }]]; };
  async function merge(groups) {
    const plan = groups.map((g) => ({ keep: kept(g), remove: trashOf(g).map((x) => x.id) })).filter((p) => p.remove.length);
    if (!plan.length) return;
    const n = plan.reduce((a, p) => a + p.remove.length, 0);
    if (groups.length > 1 && !(await confirm(t('merge_all_q', { n }), t('merge_all_t'), t('merge_all'), false))) return;
    const r = await api('photos.dupes.merge', { groups: plan });
    const ids = r.trashed || [];
    did(t(ids.length === 1 ? 'merged_1' : 'merged_n', { n: ids.length }), ids.length ? async () => { await api('node.restore', { ids }); again(); refreshSpace(); } : null, { icon: 'merge' });
    const done = new Set(groups);
    data.groups = data.groups.filter((g) => !done.has(g));
    sel.clear();
    refreshSpace();
    draw();
  }
  async function notCopy(g, x) {
    const ids = g.items.map((y) => y.id);
    await api('photos.dupes.ignore', { ids, one: x.id });
    did(t('not_a_copy_done', { name: x.name }), async () => { await api('photos.dupes.unignore', { ids, one: x.id }); await load(); }, { icon: 'circle-slash' });
    await load();
  }
  /** "Don't report again" for many groups at once (the chosen ones, or all with a question first), with Undo. */
  async function ignoreMany(groups, ask = false) {
    if (!groups.length) return;
    if (ask && !(await confirm(t('not_dupes_all_q', { n: groups.length }), t('not_dupes_all_t'), t('not_dupes'), false))) return;
    const gs = groups.map((g) => g.items.map((x) => x.id));
    await api('photos.dupes.ignore', { groups: gs });
    const done = new Set(groups);
    data.groups = data.groups.filter((g) => !done.has(g));
    sel.clear();
    did(t(gs.length === 1 ? 'not_dupes_groups_1' : 'not_dupes_groups', { n: gs.length }), async () => { await api('photos.dupes.unignore', { groups: gs }); await load(); }, { icon: 'eye-off' });
    draw();
  }
  async function ignore(g) {
    const ids = g.items.map((x) => x.id);
    await api('photos.dupes.ignore', { ids });
    data.groups = data.groups.filter((x) => x !== g);
    // with Undo: they are reported again
    did(t('not_dupes_done', { n: ids.length }), async () => { await api('photos.dupes.unignore', { ids }); await load(); }, { icon: 'eye-off' });
    draw();
  }
  // the right click on the empty space: the groups chosen, or all of them
  pageMenu(() => {
    if (!data?.groups?.length) return null;
    if (sel.size) return chosenMenu();
    return [['merge', t('merge_all'), () => merge(data.groups)], ['square-check', t('choose_all_groups'), () => { data.groups.forEach((g) => sel.add(gkey(g))); drawHead(); }], ['eye-off', t('not_dupes_all'), () => ignoreMany(data.groups, true)]];
  });
  // the rectangle of SavDrive: press and drag with the mouse (also starting on a group) chooses the groups it touches
  const band = bandSelect(main, { sel, item: '.dugroup', items: () => [...box.querySelectorAll('.dugroup')].map((el) => [el.dataset.k, el]), onChange: () => drawHead(), onEmpty: () => { sel.clear(); drawHead(); } });
  const changed = () => load();
  addEventListener('savphotos-changed', changed);
  // Escape: no group chosen; Ctrl/⌘+A: every group
  const keys = (e) => {
    if (!data?.groups?.length || e.target.closest?.('sav-input, input, textarea, sav-dialog, sav-dropdown')) return;
    if (e.key === 'Escape' && sel.size) { sel.clear(); drawHead(); }
    else if ((e.metaKey || e.ctrlKey) && e.key === 'a') { e.preventDefault(); data.groups.forEach((g) => sel.add(gkey(g))); drawHead(); }
  };
  addEventListener('keydown', keys);
  await load();
  return () => { gone = true; removeEventListener('savphotos-changed', changed); removeEventListener('keydown', keys); };
}

/** After an upload (the copies on unless turned off): the photos that arrived are prepared, then a message when some are copies. */
export async function dupesAfterUpload() {
  if (prefs().dupes === false) return;
  try {
    let left = 1;
    for (let i = 0; left > 0 && i < 200; i++) left = (await api('photos.dupes.scan', {})).left;
    const r = await api('photos.dupes');
    if (!r.groups.length) return;
    dialog({ title: t('dupes_found'), width: '26rem', body: h('p', t(r.groups.length === 1 ? 'dupes_found_t1' : 'dupes_found_t', { n: r.groups.length, size: bytes(r.bytes) })),
      actions: [{ label: t('later') }, { label: t('review'), primary: true, run: () => { go('#/duplicates'); } }] });
  } catch { /* not important */ }
}
