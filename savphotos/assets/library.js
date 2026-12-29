/**
 * The photos: all of them, the favourites, the videos, a search, an album, or the photos to add to an album (pick). By
 * day, newest first, a page at a time; jumping to a month; choosing many and acting on them; the viewer; files dropped
 * on the page are uploaded. The header is the one of a folder of SavDrive: the title, then the tools; what is chosen
 * takes its place.
 */
import { backBtn, btn, bytes, chooser, confirm, dialog, drop, dropBtn, empty, errText, fail, goBack, h, icon, iconBtn, inApp, inner, installed, menuAt, mobile, moreBtn, primary, put, scrolls, segmented, selBar, toast } from './ui.js';
import { getLang, learntText, placeLocal, t } from './i18n.js';
import { LIVE_WAIT, S, api, driveUrl, fileUrl, liveBatch, openTab, thumbFor, whenQuiet } from './store.js';
import { commands, frame, go, pageMenu, prefs, setPrefs, swap } from './account.js';
import { makeGrid, monthLabel, typeKey, typeLabel } from './grid.js';
import { allDetails, detailsRows, placeName, selectionRows } from './details.js';
import { openViewer } from './viewer.js';
import { down } from './down.js';
import { addToAlbum, again, albumMenu, didAdd, shareAlbum } from './albums.js';
import { did, historyDialog, HISTORY_ICON, undoText } from '../../assets/savoffice/undo.js';
import { daysTitle, memTitle, memoriesStrip, togetherName } from './memories.js';
import { assignFaces } from './match.js';
import { leftText, pace } from './share.js';

/** «1 selected» or «{n} selected» */
const nChosen = (n) => t(n === 1 ? 'n_chosen_1' : 'n_chosen', { n });
const TITLES = { all: 'photos', fav: 'favorites', video: 'videos', area: 'area_photos' };
const PLACE = { together: 'memories', cat: 'cats', animal: 'animals', memory: 'memories', all: 'photos', fav: 'favorites', video: 'videos', album: 'albums', pick: 'albums', search: '', person: 'people', place: 'locations', area: 'locations' };
/** The kinds of file that can be left out of the photos (the filter; kept with the settings) */
export const FMTS = ['jpeg', 'png', 'gif', 'heic', 'webp', 'raw', 'video', 'other'];
export const fmtName = (k) => ({ video: t('t_video'), other: t('t_other'), pair: 'JPEG+RAW' }[k] || k.toUpperCase());
const countryName = (cc) => { try { return new Intl.DisplayNames([getLang()], { type: 'region' }).of(cc) || cc; } catch { return cc; } };
/** The label of its kind at the top of a tile, for the kinds chosen in the settings (all of them unless changed) */
const badgeOf = (x) => { const b = prefs().badges; return !Array.isArray(b) || b.includes(typeKey(x)) ? typeLabel(x) : null; };

export async function library(root, mode, arg, { open = '' } = {}) {
  let album = null, person = null, q = mode === 'search' ? decodeURIComponent(arg || '') : '';
  const notFound = () => Object.assign(new Error('not_found'), { code: 'not_found' });
  if (mode === 'album' || mode === 'pick') {
    album = (await api('photos.albums')).albums.find((a) => a.id === arg);
    if (!album) throw notFound();
  }
  // a person gone (merged into another one, or left without faces, e.g. Back after a merge): the one it went into, or People,
  // in place of its page
  if (mode === 'person') {
    const r = await api('photos.person', undefined, { id: arg }).catch((e) => { if (e.code === 'not_found') return {}; throw e; });
    person = r.person;
    if (!person) { swap(r.into ? '#/person/' + r.into : '#/people'); return () => {}; }
  }
  // people together (a memory): their names, you first
  let together = null;
  if (mode === 'together') {
    const ids = String(arg || '').split(','), all = (await api('photos.people')).people;
    together = ids.map((id) => all.find((p) => p.id === id)).filter(Boolean).sort((a, b) => b.me - a.me);
    if (together.length !== ids.length) throw notFound();
  }
  // a place: "IT" (a country) or "IT/Rome" (a town of it)
  const [pcc, ...prest] = mode === 'place' ? String(arg || '').split('/') : [];
  const where = mode === 'place' ? { cc: pcc, place: decodeURIComponent(prest.join('/')) } : null;
  // a memory: its days (from/to), and its place for a trip: "2023-06-02/2023-06-09/IT/Rome"
  const [mfrom, mto, mcc, ...mrest] = mode === 'memory' ? String(arg || '').split('/') : [];
  const mem = mode === 'memory' ? { from: mfrom, to: mto || mfrom, ...(mrest.length ? { cc: mcc, place: decodeURIComponent(mrest.join('/')) } : {}) } : null;
  if (mem && !/^\d{4}-\d\d-\d\d$/.test(mem.from + '') ) throw notFound();
  // the order and the filter chosen (kept with the preferences): newest, oldest, by name, the largest; all, photos, videos, favourites
  let sort = ['old', 'name', 'size'].includes(prefs().sort) ? prefs().sort : 'new', kind = ['photo', 'video'].includes(prefs().kind) ? prefs().kind : 'all', onlyFav = !!prefs().onlyFav;
  const base = () => (mode === 'fav' ? { fav: 1 } : mode === 'video' ? { video: 1 } : mode === 'album' ? { album: arg } : mode === 'person' ? { person: person.id }
    : mode === 'place' ? { cc: where.cc, ...(where.place ? { place: where.place } : {}) } : mem ? { from: mem.from, to: mem.to, mem: 1, ...(mem.place ? { place: mem.place } : {}) } : mode === 'area' ? { bbox: arg } : mode === 'animal' ? { animal: arg } : mode === 'cat' ? { cat: arg } : mode === 'together' ? { people: arg } : q ? { q } : {});
  const query = () => ({ ...base(), ...(sort !== 'new' ? { sort } : {}), ...(kind !== 'all' && mode !== 'video' ? { kind } : {}), ...(onlyFav && mode !== 'fav' ? { fav: 1 } : {}) });
  const sel = new Set();
  let opening = true, size = prefs().size || 'm', next = null, before = '', summary = null, gone = false, scanning = false;

  const head = h('div.dhead'), note = h('div.lnote');
  const main = h('main.hmain.dmain', head, note);
  const choose = chooser(sel, () => { grid.redraw(); grid.choose(choose.on); drawHead(); drawInfo(); }), pageHash = location.hash;
  // the panel of details on the right, as in SavDrive (a window on phones): what is chosen, or the photos of the page
  const aside = h('aside.ipanel', { 'aria-label': t('details') });
  const searchable = !['pick', 'album', 'person', 'place', 'area', 'memory'].includes(mode);
  frame(root, PLACE[mode] ?? '', main, { cls: 'photos' + (mode === 'pick' ? '.picking' : ''), q, aside: mode === 'pick' ? null : aside, info: !!prefs().info && !mobile(),
    onSearch: searchable ? (v) => { q = v; mode = v ? 'search' : 'all'; before = ''; reload(); } : null });
  const hbody = root.querySelector('.hbody');
  const grid = makeGrid({ thumb: (x) => thumbFor(x), sel, pick: mode === 'pick', size, onOpen: (i) => view(i), onSelect: () => { drawHead(); drawInfo(); },
    badge: badgeOf, menu: mode === 'pick' ? null : (i) => tileMenu(i) });
  grid.setByDay(sort === 'new' || sort === 'old');
  const feed = h('sav-infinite-scroll', { 'end-label': t('all_shown'), 'loading-label': t('loading'), 'error-label': t('err_load'), 'retry-label': t('retry'), threshold: 900 }, grid.el);
  // the memories on top of all the photos (on unless turned off in the settings)
  // the first page of photos is asked first: the memories and the totals (loadSummary) after it
  // (and the small pictures of the first screen too: what you see comes before the rest)
  let firstDone;
  const firstPage = new Promise((ok) => { firstDone = ok; }).then(() => whenQuiet(150));
  if (mode === 'all') main.append(memoriesStrip(firstPage));
  main.append(feed);
  grid.skeleton(); // the shape of the photos while the first page is on its way
  grid.band(main); // press and drag to choose many, as in SavDrive

  // ---------------------------------------------------------------- loading
  feed.addEventListener('sav-load', async () => {
    const first = !next;
    try {
      const r = await api('photos.list', undefined, { ...query(), cursor: next || '', before: first ? before : '' });
      if (gone) return;
      if (first) grid.reset();
      grid.append(r.items);
      next = r.next;
      if (first) { drawEmpty(); drawHead(); if (opening) scrolls.enter(pageHash); opening = false; if (r.left > 0) scan(r.left); }
      feed.done(!!next);
    } catch (e) { if (!gone) { feed.fail(); if (e.code !== 'network') fail(e); } } finally { firstDone(); }
  });
  function reload() { next = null; sel.clear(); grid.reset(); grid.skeleton(); feed.reset(); feed.load(); drawHead(); loadSummary(); drawInfo(); }
  // the first page at once (the end of the list is watched afterwards for the next ones)
  if (!next && !grid.items.length) feed.load();

  /** Photos never read yet (just arrived from SavDrive): read a few at a time, then the list again. */
  async function scan(left) {
    if (scanning) return;
    scanning = true;
    // with about how long it still needs (the files read in the last minutes)
    const p = pace({ minMs: 8000, minUnits: 1 }), from = left;
    const say = (n) => { p.add(from - n); const togo = leftText(p, n); put(note, h('sav-alert', { variant: 'neutral' }, h('sav-spinner', { slot: 'icon' }), t('scanning', { n }), togo ? ' ' + togo : null)); };
    say(left);
    try {
      // stops when a round reads nothing (the server keeps a file it cannot read aside, but never ask it in a loop)
      for (let before = Infinity; left > 0 && left < before && !gone;) { before = left; left = (await api('photos.scan', {})).left; say(left); }
      if (!gone) { put(note); reload(); }
    } catch { put(note); } finally { scanning = false; }
  }

  async function loadSummary() {
    try { summary = await api('photos.summary', undefined, query()); } catch { summary = null; }
    if (!gone) { drawHead(); if (!sel.size) drawInfo(); }
  }

  function drawEmpty() {
    if (grid.items.length) return;
    const up = async () => { const { chooseFiles } = await import('./upload.js'); chooseFiles(); };
    const e = mode === 'search' ? empty('search', t('no_results'), t('no_results_t'))
      : mode === 'fav' ? empty('star', t('no_favs'), t('no_favs_t'))
        : mode === 'video' ? empty('film', t('no_videos'), t('no_videos_t'))
          : mode === 'album' ? empty('album', t('album_empty'), t('album_empty_t'), primary(t('add_photos'), { icon: 'image-plus', href: '#/pick/' + album.id }))
            : mode === 'person' || mode === 'place' || mode === 'area' || mode === 'animal' || mode === 'cat' || mode === 'together' ? empty(mode === 'person' ? 'smile' : mode === 'together' ? 'users' : mode === 'animal' ? 'paw-print' : mode === 'cat' ? 'shapes' : 'map-pin', t('nothing_here'), t('nothing_here_t'))
            : before ? empty('calendar', t('no_before'), '', btn(t('back_today'), { onclick: () => { before = ''; reload(); } }))
              : inApp() ? empty('images', t('no_photos'), t('empty_tap')) // the button + is there
              : empty('images', t('no_photos'), t('no_photos_t'), h('div.prow.wrap.cen', primary(t('upload'), { icon: 'upload', onclick: up }), btn(t('open_drive'), { icon: 'hard-drive', href: '../savdrive/' })));
    put(grid.el, h('div.dempty', e));
  }

  // ---------------------------------------------------------------- the header: the title and the tools, or what is chosen
  const title = () => (album ? album.name : person ? person.name || (person.me ? t('me') : t('add_name')) : where ? placeLocal(where.place) || countryName(where.cc) : mode === 'search' ? t('results_for', { q }) : mode === 'animal' ? t('an_' + arg) : mode === 'cat' ? t('cat_' + arg) : together ? togetherName(together) : t(TITLES[mode] || 'photos'));
  const chosen = () => grid.items.filter((x) => sel.has(x.id));
  function drawHead() {
    document.title = title() + ' – SavPhotos';
    if (mode === 'pick') {
      put(head, h('div.selbar.pickbar', iconBtn('x', t('cancel'), () => goBack('#/album/' + album.id)), h('div.grow', h('b', t('pick_title', { name: album.name })), h('small.muted', sel.size ? nChosen(sel.size) : t('pick_hint'))),
        primary(t('add_n', { n: sel.size }), { icon: 'plus', size: 'sm', disabled: !sel.size || null, onclick: async () => {
          const ids = [...sel], r = await api('photos.album.add', { id: album.id, ids });
          didAdd(album, ids, r.added);
          goBack('#/album/' + album.id);
        } })));
      return;
    }
    choose.mark(root.firstElementChild);
    if (choose.on) {
      const list = chosen(), allFav = list.length && list.every((x) => x.star);
      // the other apps of the suite these files can go to
      const cv = list.length && list.every((x) => window.SavOffice?.convertible?.(x.name)) ? ['arrow-right-left', t('cv_with'), () => window.SavOffice.convertDrive(list.map((x) => x.id))] : null;
      const cp = list.length && list.every((x) => window.SavOffice?.compressible?.(x.name)) ? ['shrink', t('cp_with'), () => window.SavOffice.compressDrive(list.map((x) => x.id))] : null;
      // in a chat of SavChats (what a chat takes: up to 100 MB each, at most 30 together)
      const chat = window.SavOffice?.chatsDrive && list.length && list.length <= 30 && list.every((x) => (x.size || 0) <= 100 * 1048576) ? [window.SavOffice.chatsIcon(), window.SavOffice.chatsLabel(), () => window.SavOffice.chatsDrive(list.map((x) => x.id))] : null;
      // installed on a phone: four actions under the thumb, everything else in ⋮
      if (inApp()) return put(head, selBar(() => choose.clear(), nChosen(sel.size), sel.size ? infoBtn() : null, !sel.size ? null : [
        iconBtn(allFav ? 'star-off' : 'star', allFav ? t('unfav') : t('fav'), () => star(list, !allFav)),
        iconBtn('album', t('add_to_album'), () => addToAlbum([...sel], () => choose.clear())),
        list.length === 1 ? iconBtn('download', t('download'), () => download(list[0])) : null,
        iconBtn('trash', t('delete'), () => trash(list)),
        moreBtn(() => [...tileMenu(grid.items.indexOf(list[0])), cv || cp || chat ? '-' : null, cv, cp, chat])]));
      put(head, selBar(() => choose.clear(), nChosen(sel.size), sel.size ? infoBtn() : null, !sel.size ? null : [
        list.length === 1 ? iconBtn('download', t('download'), () => download(list[0])) : null,
        ...[cv, cp, chat].filter(Boolean).map((x) => iconBtn(...x)),
        iconBtn('album', t('add_to_album'), () => addToAlbum([...sel], () => choose.clear())),
        iconBtn('lock', t('va_move_to'), () => toVault(list)),
        iconBtn(allFav ? 'star-off' : 'star', allFav ? t('unfav') : t('fav'), () => star(list, !allFav)),
        mode === 'album' && list.length === 1 ? iconBtn('image', t('set_cover'), () => setCover(list[0])) : null,
        mode === 'album' ? iconBtn('minus-circle', t('remove_from_album'), () => removeFromAlbum(list)) : null,
        mode === 'animal' ? iconBtn('x-circle', t('not_animal', { kind: t('an_' + arg) }), () => notAnimal(list)) : null,
        handKind() ? iconBtn('x-circle', t('not_cat', { kind: t('cat_' + arg) }), () => notKind(list)) : null,
        mode === 'person' && person ? iconBtn('user-x', personNot(), () => notPerson(list)) : null,
        iconBtn('trash', t('delete'), () => trash(list))]));
      return;
    }
    const count = summary?.count ? t(summary.count === 1 ? 'n_items_1' : 'n_items', { n: summary.count.toLocaleString((getLang() === 'it' ? 'it-IT' : 'en-GB')) }) + (summary.videos && mode !== 'video' ? ' · ' + t('n_videos', { n: summary.videos }) : '') + ' · ' + bytes(summary.bytes) : '';
    const months = summary?.months || [];
    const jump = months.length > 1 && sort === 'new' ? drop(h('sav-button', { icon: 'calendar-search', label: before ? null : t('jump'), title: t('jump'), caret: !inApp(), square: inApp() || null, appearance: before ? 'soft' : 'ghost', variant: before ? 'primary' : 'neutral', size: 'sm' }, before ? h('span.lbl', monthLabel(before)) : null), () => {
      const out = [before ? ['arrow-up', t('back_today'), () => { before = ''; reload(); }] : null, before ? '-' : null];
      let year = '';
      for (const m of months.slice(0, 240)) {
        const y = m.ym.slice(0, 4);
        if (y !== year) { out.push({ head: y }); year = y; }
        out.push(['calendar', `${monthLabel(m.ym)} · ${m.n.toLocaleString((getLang() === 'it' ? 'it-IT' : 'en-GB'))}`, () => { before = m.ym; reload(); }]);
      }
      return out;
    }, { placement: 'bottom-end', label: t('jump') }) : null;
    // the title as in SavDrive: a place (a heading), or the path of an album
    const crumbs = (label, list) => inApp() ? inner(list.at(-2)[1], list.at(-1)[0]) : h('div.crumbwrap', h('sav-breadcrumb.crumbs', { label }, list.map(([l, href]) => h('sav-breadcrumb-item', href ? { href } : {}, l))));
    const heading = album ? crumbs(t('albums'), [[t('albums'), '#/albums'], [album.name]])
      : person ? h('div.phead', inApp() ? backBtn('#/people') : null, personHeadFor(person))
        : where ? crumbs(t('locations'), [[t('locations'), '#/places'], [countryName(where.cc), where.place ? '#/place/' + where.cc : null], where.place ? [placeLocal(where.place)] : null].filter(Boolean))
          : mode === 'area' ? crumbs(t('locations'), [[t('locations'), '#/places'], [t('area_photos')]])
          : mode === 'animal' ? crumbs(t('animals'), [[t('animals'), '#/animals'], [t('an_' + arg)]])
          : mode === 'cat' ? crumbs(t('cats'), [[t('cats'), '#/cats'], [t('cat_' + arg)]])
          : together ? crumbs(t('memories'), [[t('memories'), '#/memories'], [togetherName(together)]])
            : mem ? crumbs(t('memories'), [[t('memories'), '#/memories'], [memTitle(mem.from, mem.to, mem.place)]])
            : h('h1', title());
    if (inApp()) {
      // a phone: the title and three buttons, the rest in ⋮
      const some = grid.items.length, sheetOf = (label, items) => { const at = head.getBoundingClientRect(); menuAt(at.right - 8, at.bottom, items(), { label }); };
      const own = person ? personItems() : album ? albumMenu(album, albumChanged) : [];
      return put(head, heading, h('span.grow'),
        (mem || together || person) && some > 1 ? iconBtn('clapperboard', t('mv_make_it'), () => film()) : null,
        album ? iconBtn('user-plus', t(album.shared ? 'share_manage' : 'share'), () => shareAlbum(album, albumChanged)) : null,
        some ? iconBtn('square-check', t('select'), () => choose.start()) : null, album || person ? null : jump, filtered() ? filterMenu() : null,
        moreBtn(() => [...own, own.length ? '-' : null, ['info', t('details'), () => toggleInfo()], ['arrow-up-down', t('sort_by'), () => sheetOf(t('sort_by'), sortItems)], ['funnel', t('filter'), () => sheetOf(t('filter'), filterItems)],
          ['layout-grid', t('grid_size'), () => sheetOf(t('grid_size'), () => [{ head: t('grid_size') }, ...SIZES.map(([k, ic, l]) => [ic, t(l), () => setSize(k), { check: size === k }])])], '-', [HISTORY_ICON, undoText('history'), () => historyDialog()]]));
    }
    put(head, heading, count ? h('small.dcount', count) : null, h('span.grow'),
      (mem || together || person) && grid.items.length > 1 ? (innerWidth > 1150 || innerWidth < 600 ? btn(t('mv_make_it'), { icon: 'clapperboard', size: 'sm', class: 'mvb', onclick: () => film() }) : iconBtn('clapperboard', t('mv_make_it'), () => film(), { class: 'mvb' })) : null,
      person ? dropBtn('ellipsis-vertical', t('more'), () => personItems(), { caret: false, placement: 'bottom-end' }) : null,
      mode === 'album' ? [// on a laptop only its icon (it is also in ⋮), so Share and the tools stay on one row
        innerWidth <= 1440 ? iconBtn('image-plus', t('add_photos'), () => go('#/pick/' + album.id)) : btn(t('add_photos'), { icon: 'image-plus', size: 'sm', href: '#/pick/' + album.id }),
        btn(h('span.lbl', t(album.shared ? 'shared' : 'share')), { icon: 'user-plus', size: 'sm', label: t(album.shared ? 'shared' : 'share'), variant: 'primary', appearance: 'soft', onclick: () => shareAlbum(album, albumChanged) }), // Share: a soft primary with the user-plus, as in the rest of the suite
        dropBtn('ellipsis-vertical', t('more'), () => albumMenu(album, albumChanged), { caret: false, placement: 'bottom-end' })] : null,
      (mobile() || installed) && grid.items.length ? iconBtn('square-check', t('select'), () => choose.start()) : null,
      mode === 'pick' ? null : infoBtn(), iconBtn(HISTORY_ICON, undoText('history'), () => historyDialog()), jump, mode === 'pick' ? null : sortMenu(), mode === 'pick' ? null : filterMenu(),
      segmented(t('grid_size'), size, SIZES.map(([k, ic, l]) => [k, ic, t(l)]), setSize, { class: 'sizes' }));
  }
  const SIZES = [['s', 'grid-3x3', 'size_s'], ['m', 'layout-grid', 'size_m'], ['l', 'grid-2x2', 'size_l']];
  const setSize = (v) => { size = v; grid.setSize(v); setPrefs({ size: v }).catch(() => {}); };
  const albumChanged = (a) => { if (a) { album = a; drawHead(); } else go('#/albums'); };

  /** «Make a video» of the photos of this page (./movie.js), with its name as the title. */
  async function film() {
    const { movieDialog } = await import('./movie.js'), years = [...new Set((summary?.months || []).map((m) => m.ym.slice(0, 4)))].sort(), span = years.length ? (years.length > 1 ? `${years[0]} – ${years.at(-1)}` : years[0]) : '';
    const [a, b] = mem ? (mem.place ? [placeLocal(mem.place), memTitle(mem.from, mem.to, mem.place).split(' · ')[1]] : [daysTitle(mem.from, mem.to)]) : [together ? togetherName(together) : person.name || t('mem_you'), span];
    await movieDialog({ query: base(), kind: mem ? (mem.place ? 'trip' : 'day') : together ? 'group' : 'person', title: a, sub: b || '', dated: !!mem });
  }

  /** The order of the photos: a menu with a tick on the one in use. */
  function sortItems() {
    const set = (v) => { sort = v; setPrefs({ sort: v }).catch(() => {}); before = ''; grid.setByDay(v === 'new' || v === 'old'); reload(); };
    return [{ head: t('sort_by') }, ...[['new', 'clock-arrow-down'], ['old', 'clock-arrow-up'], ['name', 'arrow-down-a-z'], ['size', 'hard-drive']].map(([k, ic]) => [ic, t('sort_' + k), () => set(k), { check: sort === k }])];
  }
  const sortMenu = () => dropBtn('arrow-up-down', t('sort_by'), sortItems, { placement: 'bottom-end', caret: false });
  /** The kinds of file shown (all unless some are left out): one more or one less; at least one stays. */
  const types = () => (Array.isArray(prefs().types) ? prefs().types.filter((k) => FMTS.includes(k)) : FMTS);
  function flipType(k) {
    const cur = new Set(types());
    if (cur.has(k)) cur.delete(k); else cur.add(k);
    if (!cur.size) return;
    setPrefs({ types: cur.size === FMTS.length ? undefined : FMTS.filter((f) => cur.has(f)) }).then(() => { before = ''; reload(); }).catch(fail);
  }
  /** Which photos: all, photos only, videos only, and the favourites only; the button is marked when something is left out. */
  function filterItems() {
    const setKind = (v) => { kind = v; setPrefs({ kind: v }).catch(() => {}); reload(); };
    return [{ head: t('filter') }, ...(mode === 'video' ? [] : [['images', t('kind_all'), () => setKind('all'), { check: kind === 'all' }], ['image', t('kind_photo'), () => setKind('photo'), { check: kind === 'photo' }], ['film', t('kind_video'), () => setKind('video'), { check: kind === 'video' }]]),
      ...(mode === 'fav' ? [] : ['-', ['star', t('only_fav'), () => { onlyFav = !onlyFav; setPrefs({ onlyFav }).catch(() => {}); reload(); }, { check: onlyFav }]]),
      '-', { head: t('file_types') }, ...FMTS.map((k) => [null, fmtName(k), () => flipType(k), { check: types().includes(k) }])];
  }
  const filtered = () => (kind !== 'all' && mode !== 'video') || (onlyFav && mode !== 'fav') || types().length < FMTS.length;
  function filterMenu() {
    const d = dropBtn('funnel', t('filter'), filterItems, { placement: 'bottom-end', caret: false });
    if (filtered()) { const b = d.querySelector('sav-button'); b.variant = 'primary'; b.appearance = 'soft'; }
    return d;
  }

  // ---------------------------------------------------------------- actions (also used by the viewer)
  // each one, in «Recent actions» (../../assets/savoffice/undo.js), with the way back by the same routes
  const didStar = (ids, on) => did(t(on ? 'faved_n' : 'unfaved_n', { n: ids.length }), async () => { await api('node.star', { ids, on: !on }); again(); }, { icon: on ? 'star' : 'star-off' });
  async function star(list, on) {
    const ids = list.map((x) => x.id);
    await api('node.star', { ids, on });
    for (const x of list) { x.star = on || undefined; grid.update(x); }
    if (mode === 'fav' && !on) grid.remove(ids);
    didStar(ids, on);
    drawHead();
    if (mode === 'fav') loadSummary();
  }
  const download = (x) => down({ name: x.name, url: fileUrl(x.id), size: x.size, video: x.video });
  /** Photos moved into a Vault album (./vault.js): encrypted there, then deleted for good here. after(ids moved) */
  async function toVault(list, after) {
    const { moveToVault } = await import('./vault.js');
    await moveToVault(list, (ids) => {
      grid.remove(ids);
      for (const id of ids) sel.delete(id);
      grid.redraw(); drawHead(); drawEmpty(); loadSummary(); refreshSpace();
      after?.(ids);
    });
  }
  async function trash(list) {
    if (!(await confirm(t('delete_q', { n: list.length }), t('delete_t'), t('delete')))) return false;
    const ids = list.map((x) => x.id);
    await api('node.trash', { ids });
    grid.remove(ids);
    // back from the trash of SavDrive where they were (and in their albums again: they never left them)
    did(t(ids.length === 1 ? 'deleted_1' : 'deleted_n', { n: ids.length }), async () => { await api('node.restore', { ids }); again(); refreshSpace(); }, { icon: 'trash' });
    drawEmpty(); loadSummary(); refreshSpace();
    return true;
  }
  /** The name of the person of the page, as on its head. */
  const personLabel = () => person.name || (person.me ? t('me') : t('add_name'));
  const personMine = () => person.me && !person.name;
  const personAnon = () => !person.me && !person.name;
  const personNot = () => (personMine() ? t('pn_not_me') : personAnon() ? t('pn_not_anon') : t('pn_not', { name: personLabel() }));
  /** In a person: "Not {name}" for these photos: their faces of this person are nobody's (with Undo), never theirs again. */
  async function notPerson(list) {
    const ids = list.map((x) => x.id), pid = person.id, name = personLabel();
    const r = await api('photos.person.notthis', { id: pid, photos: ids });
    if (r.person) { person = { ...person, ...r.person }; }
    grid.remove(ids);
    ids.forEach((id) => sel.delete(id));
    drawHead();
    const one = ids.length === 1 ? '_1' : '';
    did(personMine() ? t('pn_done_me' + one, { n: ids.length }) : personAnon() ? t('pn_done_anon' + one, { n: ids.length }) : t('pn_done' + one, { n: ids.length, name }), async () => { await assignFaces({ ids: r.faces, person: pid }); again(); }, { icon: 'user-x' });
    drawEmpty(); loadSummary();
  }
  /** A kind seen in the photos (not People or Animals, which come from faces and animals): it can be taken away by hand */
  function handKind() { return mode === 'cat' && arg !== 'people' && arg !== 'animals'; }
  /** In a kind: "Not food", said by hand for these photos (kept when they are looked at again), with Undo. */
  async function notKind(list) {
    const ids = list.map((x) => x.id), kind = arg;
    const r = await api('photos.cats.hand', { ids, kind, on: false });
    grid.remove(ids);
    ids.forEach((id) => sel.delete(id));
    drawHead();
    if (r.learnt) again(); // photos that look like these changed too
    did(t(ids.length === 1 ? 'not_cat_done_1' : 'not_cat_done', { n: ids.length, kind: t('cat_' + kind) }) + learntText(r), async () => { await api('photos.cats.hand', { ids, kind, on: true }); again(); }, { icon: 'x-circle' });
    drawEmpty(); loadSummary();
  }
  /** In an animal: "Not a cat", said by hand for these photos (kept when they are looked at again), with Undo. */
  async function notAnimal(list) {
    const ids = list.map((x) => x.id), kind = arg;
    const r = await api('photos.animal.hand', { ids, kind, on: false });
    grid.remove(ids);
    ids.forEach((id) => sel.delete(id));
    drawHead();
    if (r.learnt) again(); // photos that look like these changed too
    did(t('not_animal_done', { n: ids.length, kind: t('an_' + kind) }) + learntText(r), async () => { await api('photos.animal.hand', { ids, kind, on: true }); again(); }, { icon: 'x-circle' });
    drawEmpty(); loadSummary();
  }
  async function removeFromAlbum(list) {
    const ids = list.map((x) => x.id), id = album.id;
    const r = await api('photos.album.remove', { id, ids });
    album = r.album;
    grid.remove(ids);
    did(t('removed_n', { n: ids.length }), async () => { await api('photos.album.add', { id, ids }); again(); }, { icon: 'minus-circle' });
    drawEmpty(); loadSummary();
  }
  async function setCover(x) {
    const id = album.id, was = album.cover;
    album = (await api('photos.album.cover', { id, item: x.id })).album;
    did(t('cover_set'), was && was !== x.id ? async () => { await api('photos.album.cover', { id, item: was }); again(); } : null, { icon: 'image' });
  }
  // ---------------------------------------------------------------- the panel of details (on the right; a window on phones), as in SavDrive
  const infoOpen = () => hbody.classList.contains('withinfo');
  function infoBtn() { const on = infoOpen() && !mobile(); return iconBtn('info', t('details'), () => toggleInfo(), on ? { variant: 'primary', appearance: 'soft' } : {}); }
  function toggleInfo(force) {
    if (mobile()) { const box = h('div.ipanel.indialog'); const d = dialog({ title: t('details'), width: '26rem', body: box, actions: [{ label: t('close') }] }); infoContent(true, () => d.hide()).then((c) => put(box, c)).catch((e) => put(box, h('p.muted', errText(e)))); return; }
    const on = force ?? !infoOpen();
    hbody.classList.toggle('withinfo', on);
    setPrefs({ info: on }).catch(() => {});
    drawHead();
    drawInfo();
  }
  /** "Details" of one photo (its right click): it alone is chosen, and the panel opens (a window on phones) */
  function showInfo(x) {
    if (!(sel.has(x.id) && sel.size === 1)) { sel.clear(); sel.add(x.id); grid.redraw(); drawHead(); }
    if (infoOpen() && !mobile()) drawInfo(); else toggleInfo(true);
  }
  const infoMemo = new Map();
  const getItem = (x) => { const k = x.id + '|' + (x.v || ''); if (!infoMemo.has(k)) infoMemo.set(k, api('photos.item', undefined, { id: x.id }).then((r) => r.item).catch((e) => { infoMemo.delete(k); throw e; })); return infoMemo.get(k); };
  let infoTurn = 0;
  async function drawInfo() {
    if (!infoOpen() || gone) return;
    const n = ++infoTurn;
    if (sel.size === 1) put(aside, h('div.ihead', h('sav-skeleton', { style: 'width:100%;height:1.2rem' })), h('sav-skeleton.ithumbsk', { shape: 'rect' }));
    try { const c = await infoContent(false); if (n === infoTurn) put(aside, c); } catch (e) { if (n === infoTurn) put(aside, h('p.muted', errText(e))); }
  }
  async function infoContent(inDialog, closeDialog) {
    const close = inDialog ? null : iconBtn('x', t('close'), () => toggleInfo(false));
    const list = chosen();
    if (list.length > 1) return [h('div.ihead', h('span.iic', icon('layers')), h('h3', nChosen(list.length)), close), selectionRows(list)];
    if (!list.length) {
      const row = (label, v) => (v ? h('div.drow', h('dt', label), h('dd', v)) : null);
      return [h('div.ihead', h('span.iic', icon(person ? 'smile' : where || mode === 'area' ? 'map-pin' : album ? 'album' : 'images')), h('h3', title()), close),
        h('dl.irows', row(t('info_items'), summary ? summary.count.toLocaleString((getLang() === 'it' ? 'it-IT' : 'en-GB')) : ''), row(t('videos'), summary?.videos ? String(summary.videos) : ''), row(t('size'), summary ? bytes(summary.bytes) : ''),
          row(t('info_when'), summary?.months?.length ? `${monthLabel(summary.months[summary.months.length - 1].ym)} – ${monthLabel(summary.months[0].ym)}` : '')),
        h('p.muted.small.ihint', t('info_hint'))];
    }
    const x = list[0], it = await getItem(x);
    const reopen = () => { infoMemo.clear(); if (inDialog) { closeDialog?.(); toggleInfo(true); } else drawInfo(); };
    return [h('div.ihead', h('span.iic', icon(x.video ? 'film' : 'image')), h('h3', { title: it.name }, it.name), close),
      h('button.ithumb', { type: 'button', title: t(x.video ? 'open_video' : 'open_photo'), onclick: () => { closeDialog?.(); view(grid.items.indexOf(x)); } }, (() => { const im = h('img', { alt: '' }); thumbFor(x).then((u) => { im.src = u; }, () => im.replaceWith(icon(x.video ? 'film' : 'image'))); return im; })()),
      detailsRows(it, { onFace: async (f) => { const { nameDialog } = await import('./people.js'); if (await nameDialog({ face: f, onUndo: reopen })) reopen(); }, close: () => closeDialog?.(),
        // the + after the people: the photo opens, ready for the box around the face
        onAddFace: !x.video && prefs().faces !== false && mode !== 'pick' ? () => { closeDialog?.(); view(grid.items.indexOf(x), true); } : null }),
      h('div.prow.wrap.iact', btn(t('all_details'), { size: 'sm', icon: 'list', onclick: () => allDetails(it) }), btn(t('show_in_drive'), { size: 'sm', icon: 'hard-drive', href: driveUrl(it.folder ? '#/f/' + it.folder : '#/') }))];
  }

  // ---------------------------------------------------------------- the right click on a photo (the menu of SavOffice): the photo, or all those chosen with it
  function tileMenu(i) {
    const x = grid.items[i];
    if (!x) return null;
    const many = sel.has(x.id) && sel.size > 1, list = many ? chosen() : [x], allFav = list.every((y) => y.star);
    // in the usual order: open, change, move, download, and the trash last
    return [
      many ? { head: nChosen(list.length) } : null,
      many ? null : ['folder-open', t(x.video ? 'open_video' : 'open_photo'), () => view(i)],
      many || installed ? null : ['app-window', t(x.video ? 'open_video_tab' : 'open_photo_tab'), () => openTab(x.id)],
      many ? null : ['hard-drive', t('show_in_drive'), async () => { const it = await getItem(x); location.href = driveUrl(it.folder ? '#/f/' + it.folder : '#/'); }],
      many ? null : '-',
      [allFav ? 'star-off' : 'star', allFav ? t('unfav') : t('fav'), () => star(list, !allFav)],
      ['album', t('add_to_album'), () => addToAlbum(list.map((y) => y.id))],
      mode === 'album' && !many ? ['image', t('set_cover'), () => setCover(x)] : null,
      mode === 'album' ? ['minus-circle', t('remove_from_album'), () => removeFromAlbum(list)] : null,
      mode === 'animal' ? ['x-circle', t('not_animal', { kind: t('an_' + arg) }), () => notAnimal(list)] : null,
      handKind() ? ['x-circle', t('not_cat', { kind: t('cat_' + arg) }), () => notKind(list)] : null,
      mode === 'person' && person ? ['user-x', personNot(), () => notPerson(list)] : null,
      ['lock', t('va_move_to'), () => toVault(list)],
      '-',
      many ? null : ['download', t('download'), () => download(x)],
      ['info', t('details'), () => (many ? (infoOpen() && !mobile() ? drawInfo() : toggleInfo(true)) : showInfo(x))],
      '-',
      ['trash', t('delete'), () => trash(list), { danger: true }],
    ];
  }

  // ---------------------------------------------------------------- one person: its head and its menu (people.js)
  let personMod = null;
  // the name of its contact in SavContacts (changed there): taken here too, at once and when it changes again
  let stopContacts = null;
  const contactsAgain = (force) => personMod?.syncContacts([person], force).then((ch) => { const x = ch?.get(person.id); if (x && !gone) personChanged(x); });
  import('./people.js').then((m) => { personMod = m; if (person && !gone) { drawHead(); contactsAgain(false); stopContacts = m.onContactsChanged(contactsAgain); } });
  const personChanged = (p, into) => {
    if (!p) { swap(into ? '#/person/' + into.id : '#/people'); return; }
    // fewer (or more) photos: faces taken away or given back (Check the faces one by one): the grid is read again
    const moved = p.count !== undefined && p.count !== person.count;
    person = { ...person, ...p }; drawHead();
    if (moved) again();
  };
  const personHeadFor = (p) => (personMod ? personMod.personHead(p, personChanged) : h('h1', p.name || (p.me ? t('me') : t('add_name'))));
  const personItems = () => (personMod ? personMod.personMenu(person, personChanged) : []);

  // ---------------------------------------------------------------- the viewer
  let facesDirty = false;
  // list: the photos to go through (one photo not among those loaded, #/photo/<id>); else those of the page, more as needed
  function view(i, startAdd = false, list = null) {
    openViewer({
      items: list || grid.items, index: i, startAdd, person: mode === 'person' && person ? person.id : null,
      // names changed from the tags: the page is read again once the viewer is closed
      onclose: () => { if (facesDirty) { facesDirty = false; again(); } },
      more: list ? null : async () => {
        if (!next) return false;
        const r = await api('photos.list', undefined, { ...query(), cursor: next });
        grid.append(r.items); next = r.next;
        return r.items.length > 0;
      },
      actions: {
        star: async (x, on) => { await api('node.star', { ids: [x.id], on }); x.star = on || undefined; grid.update(x); didStar([x.id], on); },
        trash: (x) => trash([x]),
        album: (x) => addToAlbum([x.id]),
        // into a Vault album: encrypted, then gone from here (true: it left the photos)
        vault: (x) => new Promise((res) => { toVault([x], (ids) => res(ids.includes(x.id))).then(() => res(false)); }),
        remove: mode === 'album' ? async (x) => { await removeFromAlbum([x]); return true; } : null,
        cover: mode === 'album' ? (x) => setCover(x) : null,
        face: async (f) => { const { nameDialog } = await import('./people.js'); const p = await nameDialog({ face: f, onUndo: () => { infoMemo.clear(); facesDirty = true; } }); if (p) { infoMemo.clear(); facesDirty = true; } return p; },
        // a name changed from a tag on a face: what is remembered of the photos is read again, the page when it is a person's
        faceChanged: () => { infoMemo.clear(); facesDirty = true; },
        // an earlier version restored: its new picture in the grid, what is remembered of it read again
        changed: (x) => { infoMemo.clear(); grid.update(x); },
      },
    });
  }

  // ---------------------------------------------------------------- files dropped on the page are uploaded (as in SavDrive)
  // (the veil of every app: SavOffice.dropOpen)
  const stopDrop = window.SavOffice?.dropOpen?.({ icon: 'upload',
    when: () => hbody.isConnected && mode !== 'pick', note: () => t(album ? 'upload_files' : 'drop_note'), fail,
    into: () => (album ? { name: album.name } : null),
    drop: async (e) => {
      // what was dropped is read at once (the browser empties it after the event); folders dropped become albums with
      // their names (as with New › A folder); on an album, everything goes into it
      const snap = { entries: [...(e.dataTransfer.items || [])].map((x) => x.webkitGetAsEntry?.()).filter(Boolean), files: [...e.dataTransfer.files] };
      const { fromDrop, startUpload } = await import('./upload.js');
      startUpload(await fromDrop(snap), album);
    },
  });
  // photos just uploaded appear at once, in their place by date (a few at a time, so a long backup does not redraw for
  // each one); at the end of the upload only the counts are read again
  let fresh = [], freshTimer = 0;
  const fits = (p, a) => (mode === 'all' || (mode === 'video' && p.video) || (mode === 'album' && a === album?.id) || (mode === 'search' && p.name.toLowerCase().includes(q.toLowerCase()))) && !before;
  const arrived = (e) => {
    const { photo: p, album: a } = e.detail || {};
    if (!p || !fits(p, a) || grid.items.some((x) => x.id === p.id)) return;
    fresh.push(p);
    // one by one for a few files, in groups for many (store.js liveBatch), and never waiting more than LIVE_WAIT
    if (fresh.length >= liveBatch(e.detail.total || 1)) { clearTimeout(freshTimer); placeFresh(); } else if (!freshTimer) freshTimer = setTimeout(placeFresh, LIVE_WAIT);
  };
  function placeFresh() {
    clearTimeout(freshTimer);
    freshTimer = 0;
    if (gone || !fresh.length) return;
    const add = fresh.filter((p) => !grid.items.some((x) => x.id === p.id));
    fresh = [];
    // older than what is loaded, while more pages are to come: it shows up when the list gets there
    const last = grid.items[grid.items.length - 1];
    const keep = add.filter((p) => !next || !last || p.t >= last.t);
    if (!keep.length) return;
    const all = [...grid.items, ...keep].sort((x, y) => (x.t < y.t ? 1 : x.t > y.t ? -1 : 0));
    grid.reset();
    grid.append(all);
    drawHead();
    clearTimeout(arrived.sum);
    arrived.sum = setTimeout(loadSummary, 2500);
  }
  addEventListener('savphotos-photo', arrived);
  const changed = async (e) => {
    if (e.detail?.live) { placeFresh(); loadSummary(); return; }
    // after an undo the album itself may have changed (its name, its link, its cover) or be gone
    if (e.detail?.undo && album) {
      const r = await api('photos.albums').catch(() => null);
      if (gone) return;
      const a = r?.albums.find((x) => x.id === album.id);
      if (r && !a) { go('#/albums'); return; }
      if (a) album = a;
    }
    if (mode === 'person' && person && !(await personThere())) return;
    reload();
  };
  addEventListener('savphotos-changed', changed);
  /**
   * The person of this page read again (its last tag removed, or merged, from the viewer): when gone, its page gives way to
   * the one it went into, or to People. False then; true when it is still there (or the answer did not come)
   */
  async function personThere() {
    const r = await api('photos.person', undefined, { id: person.id }).catch((e) => (e.code === 'not_found' ? {} : null));
    if (gone) return false;
    if (!r) return true;
    if (r.person) { person = { ...person, ...r.person }; return true; }
    swap(r.into ? '#/person/' + r.into : '#/people');
    return false;
  }
  // a merge taken back (people.js): the photos of this person are not the same any more
  const peopleChanged = (e) => {
    if (mode !== 'person' || !person || gone) return;
    const x = [e.detail?.into, e.detail?.person].find((p) => p?.id === person.id);
    if (x) { person = { ...person, ...x }; reload(); }
  };
  addEventListener('savphotos-people', peopleChanged);
  const keys = (e) => {
    if (e.target.closest?.('sav-input, input, textarea, sav-dialog') || document.querySelector('.viewer')) return;
    if (e.key === 'Escape' && choose.on) choose.clear();
    else if ((e.metaKey || e.ctrlKey) && e.key === 'a' && mode !== 'pick') { e.preventDefault(); for (const x of grid.items) sel.add(x.id); grid.redraw(); drawHead(); }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && sel.size && mode !== 'pick') { e.preventDefault(); trash(chosen()).catch(fail); }
  };
  addEventListener('keydown', keys);

  commands([title(), [
    mode !== 'pick' ? ['upload', t('ctx_upload'), async () => { const { chooseFiles } = await import('./upload.js'); chooseFiles(); }] : null,
    ['square-check', t('select_all'), () => { for (const x of grid.items) sel.add(x.id); grid.redraw(); drawHead(); }],
    mode === 'album' ? ['image-plus', t('add_photos'), '#/pick/' + album.id] : null,
  ]]);

  // the right click on the empty space of the page: what is chosen, or what the page can do (the album, the person…)
  pageMenu(() => {
    if (sel.size && mode !== 'pick') {
      const list = chosen(), allFav = list.every((y) => y.star);
      // as the menu of a photo (tileMenu), for all of them
      return [{ head: nChosen(list.length) },
        [allFav ? 'star-off' : 'star', allFav ? t('unfav') : t('fav'), () => star(list, !allFav)],
        ['album', t('add_to_album'), () => addToAlbum(list.map((y) => y.id))],
        mode === 'album' && list.length === 1 ? ['image', t('set_cover'), () => setCover(list[0])] : null,
        mode === 'album' ? ['minus-circle', t('remove_from_album'), () => removeFromAlbum(list)] : null,
        ['lock', t('va_move_to'), () => toVault(list)], '-',
        list.length === 1 ? ['download', t('download'), () => download(list[0])] : null,
        ['info', t('details'), () => (infoOpen() && !mobile() ? drawInfo() : toggleInfo(true))], '-',
        ['trash', t('delete'), () => trash(list), { danger: true }], '-',
        ['x', t('clear_sel'), () => choose.clear()]];
    }
    const all = ['square-check', t('select_all'), () => { for (const x of grid.items) sel.add(x.id); grid.redraw(); drawHead(); }];
    if (mode === 'pick') return [all];
    return [
      ['upload', t('ctx_upload'), async () => { const { chooseFiles } = await import('./upload.js'); chooseFiles(); }],
      grid.items.length ? all : null,
      ['info', t('details'), () => toggleInfo()],
      ...(mode === 'album' && album ? ['-', ...albumMenu(album, (a) => { if (a) { album = a; drawHead(); } else go('#/albums'); })] : []),
      ...(mode === 'person' && person ? ['-', ...personItems()] : []),
    ];
  });

  drawHead();
  firstPage.then(() => { if (!gone) loadSummary(); });
  // #/photo/<id> (Open the photo in a new tab): the photos, with that one open in the viewer, as a click on it would. Among
  // the photos loaded: with the others around it; else on its own. The address becomes the one of the photos first (no event,
  // the page is already this one): closing the viewer (a step back in the history) then leaves the photos, not this photo
  if (open) firstPage.then(async () => {
    if (gone) return;
    if (/^#\/photo\//.test(location.hash)) history.replaceState(null, '', '#/');
    const i = grid.items.findIndex((y) => y.id === open);
    if (i >= 0) return view(i);
    const it = (await api('photos.item', undefined, { id: open }).catch(() => null))?.item;
    if (!it || it.trashed || gone) { if (!gone) toast(t('err_load'), 'danger'); return; }
    const video = /^video\//.test(it.mime || ''), fmt = it.raw ? 'raw' : video ? 'video' : { 'image/jpeg': 'jpeg', 'image/png': 'png', 'image/gif': 'gif', 'image/heic': 'heic', 'image/heif': 'heic', 'image/webp': 'webp' }[it.mime] || 'other';
    view(0, false, [{ id: it.id, name: it.name, mime: it.mime, size: it.size, t: it.taken, ...(it.w ? { w: it.w, h: it.h } : {}), ...(it.d != null ? { d: it.d } : {}), ...(video ? { video: true } : {}), ...(it.star ? { star: true } : {}), fmt, ext: (it.name.match(/\.([^.]+)$/)?.[1] || '').toUpperCase() }]);
  });
  return () => { gone = true; scrolls.leave(pageHash); stopDrop?.(); stopContacts?.(); clearTimeout(freshTimer); removeEventListener('savphotos-photo', arrived); removeEventListener('savphotos-changed', changed); removeEventListener('savphotos-people', peopleChanged); removeEventListener('keydown', keys); };
}

/** The space in the side menu, after something went to the trash or arrived. */
export async function refreshSpace() {
  try {
    const me = await api('auth.me');
    if (me.user) Object.assign(S.user, { used: me.user.used, quota: me.user.quota, unlimited: me.user.unlimited });
    if (me.user) dispatchEvent(new CustomEvent('savoffice-space', { detail: { used: me.user.used, quota: me.user.quota } })); // the note of every app (savoffice.js)
    const { spaceBox } = await import('./account.js');
    const old = document.querySelector('.hside .quota'), box = spaceBox();
    if (old && box) old.replaceWith(box);
  } catch { /* not important */ }
}
