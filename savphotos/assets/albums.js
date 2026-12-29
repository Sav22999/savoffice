/**
 * Albums: the list, a new one, adding photos to one (from the photos chosen or the viewer), the link to share one, and the
 * page of an album shared with a link (anyone can see it and download its photos, with or without an account).
 */
import { reportButton, reportDialog } from '../../assets/savoffice/report.js';
import { ask, btn, chooser, copyText, ctxAt, dialog, drop, empty, errText, fail, h, icon, iconBtn, inApp, installed, menuAt, moreBtn, primary, put, selBar, toast } from './ui.js';
import { bandSelect } from './band.js';
import { getLang, t } from './i18n.js';
import { API, LIVE_WAIT, S, api, liveBatch, pubFileUrl, thumbFor } from './store.js';
import { brand, commands, credit, frame, go, langButton, pageMenu, toDrive, userMenu } from './account.js';
import { makeGrid } from './grid.js';
import { openViewer } from './viewer.js';
import { down } from './down.js';
import { did, historyDialog, HISTORY_ICON, undoText } from '../../assets/savoffice/undo.js';
import { addButton, sendToAlbum } from './pubadd.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';

/** After an undo: the page on screen reads its photos and albums again (the viewer closes first: its list is the page's). */
export const again = () => { document.querySelector('sav-dialog.pv')?.close?.(); dispatchEvent(new CustomEvent('savphotos-changed', { detail: { undo: true } })); };
/** An album made just now, in «Recent actions»: undone by deleting it (its photos stay). */
const didMade = (label, a) => did(label, async () => { await api('photos.album.delete', { id: a.id }); again(); }, { icon: 'album' });
/**
 * Photos added to an album: the message, and in «Recent actions» undone by taking them out again; only when all of them
 * were new to the album (which ones were in it already is not known), otherwise listed as not to be undone.
 */
export function didAdd(a, ids, added) {
  if (!added) return toast(t('already_in', { name: a.name }), 'neutral');
  did(t('added_n', { n: added, name: a.name }), added === ids.length ? async () => { await api('photos.album.remove', { id: a.id, ids }); again(); } : null, { icon: 'image-plus' });
}

/** One small picture of an album, filled when it arrives (the shape of a photo meanwhile). */
const pic = (x) => {
  const im = h('img', { alt: '' });
  thumbFor(x).then((u) => { im.src = u; }, () => im.replaceWith(h('span.noimg', icon('image'))));
  return im;
};
/**
 * The cover of an album: a mosaic of up to 4 of its photos (the chosen cover first): one fills the card, two side by
 * side, three as one big and two small, four as a grid. size 'sm' (the rows of a list): only the first one.
 */
const cover = (a, size = 'lg') => {
  const list = (a.covers?.length ? a.covers : a.cover ? [{ id: a.cover, v: a.coverV }] : []).slice(0, size === 'sm' ? 1 : 4);
  if (!list.length) return h('span.noimg' + (size === 'sm' ? '.sm' : ''), icon('album'));
  if (list.length === 1) return pic(list[0]);
  return h('div.amos', { 'data-n': list.length }, list.map(pic));
};
/**
 * The cover of an album card: the chosen cover large in front, and the next two photos of the album peeking out from
 * behind it, leaning left and right (they open up on hover); every photo with round corners. No photos: the icon.
 */
const prints = (a) => {
  const list = (a.covers?.length ? a.covers : a.cover ? [{ id: a.cover, v: a.coverV }] : []).slice(0, 3);
  if (!list.length) return h('span.noimg', icon('album'));
  // drawn from the back: the third (left), the second (right), the cover (front)
  return list.map((x, i) => h('span.prt.p' + i, pic(x))).reverse();
};
const countText = (a) => (a.count ? t(a.count === 1 ? 'n_items_1' : 'n_items', { n: a.count.toLocaleString((getLang() === 'it' ? 'it-IT' : 'en-GB')) }) : t('album_none'));

/** A new album, then the photos to put in it. */
export async function newAlbum() {
  const name = await ask(t('new_album'), t('album_name'), '', t('create'));
  if (!name) return;
  const r = await api('photos.album.create', { name });
  didMade(t('h_album_new', { name: r.album.name }), r.album);
  go('#/pick/' + r.album.id);
}

// ------------------------------------------------------------------ what can be done with an album (its page and its card)

/** A new name: the album as it is now, or null. */
export async function renameAlbum(album) {
  const name = await ask(t('rename'), t('album_name'), album.name);
  if (!name || name === album.name) return null;
  const a = (await api('photos.album.rename', { id: album.id, name })).album;
  const was = album.name;
  did(t('h_renamed', { from: was, name: a.name }), async () => { await api('photos.album.rename', { id: album.id, name: was }); again(); }, { icon: 'pencil' });
  return a;
}
/**
 * Deletes albums, asking what becomes of their photos: they leave the album and stay in SavPhotos and SavDrive, or they go
 * to the trash of SavDrive too (30 days, they can be put back from there). True when they are gone.
 */
export function deleteAlbums(albums) {
  return new Promise((res) => {
    let gone = false;
    const photos = albums.reduce((n, a) => n + (a.count || 0), 0), one = albums.length === 1;
    const choice = h('sav-radio-group', { value: 'keep', label: t('del_what') },
      h('sav-radio', { value: 'keep' }, h('b', t('del_keep')), h('br'), h('small.muted', t('del_keep_t'))),
      h('sav-radio', { value: 'trash', disabled: !photos || null }, h('b', t('del_trash', { n: photos })), h('br'), h('small.muted', t('del_trash_t'))));
    dialog({ title: one ? t('delete_album_q', { name: albums[0].name }) : t('delete_albums_q', { n: albums.length }), width: '30rem', body: h('div.form', choice),
      actions: [{ label: t('cancel') }, { label: one ? t('delete_album') : t('delete_albums'), danger: true, run: async () => {
        const withPhotos = choice.value === 'trash';
        let trashed = 0;
        for (const a of albums) trashed += (await api('photos.album.delete', { id: a.id, photos: withPhotos })).trashed || 0;
        // no route brings an album back: listed in «Recent actions» as not to be undone
        did(withPhotos ? (one ? t('album_photos_trashed', { p: trashed }) : t('albums_photos_trashed', { n: albums.length, p: trashed })) : one ? t('album_deleted') : t('albums_deleted_n', { n: albums.length }), null, { icon: 'trash-2' });
        if (trashed) { dispatchEvent(new Event('savphotos-changed')); import('./library.js').then((m) => m.refreshSpace()).catch(() => {}); }
        gone = true;
      } }],
      onclose: () => res(gone) });
  });
}
/** Deletes an album (asking what becomes of its photos): true when it is gone. */
export const deleteAlbum = (album) => deleteAlbums([album]);
const down1 = (album, pub = null) => ({ name: album.name + '.zip', zip: true, url: `${API}?r=${pub ? `photos.pub.zip&t=${pub}` : `photos.album.zip&id=${encodeURIComponent(album.id)}`}` });
/** An album as a ZIP made by the server (one request), in the panel of the downloads. pub: the token of a link. */
export const downloadAlbum = (album, pub = null) => down(down1(album, pub));
/** Many albums: one ZIP each (empty albums are left out), saved one at a time. */
export function downloadAlbums(albums) {
  const list = albums.filter((a) => a.count);
  if (!list.length) return toast(t('zip_empty'), 'danger');
  down(...list.map((a) => down1(a)));
}
/** what the photos of an album are kept from (each a box): the search of people, animals, kinds, copies, and Memories */
const NOSCAN = ['faces', 'animals', 'cats', 'dupes', 'memories'];
export function noscanDialog(album, done) {
  // many albums chosen: each box is applied to each of them; a box that only some of them have stays as it is for each,
  // unless it is pressed (then it is the same for all)
  const all = Array.isArray(album) ? album : [album], one = all.length === 1 ? all[0] : null;
  const has = (k) => all.filter((a) => (a.noscan || []).includes(k)).length;
  const touched = new Set();
  const boxes = NOSCAN.map((k) => {
    const n = has(k), c = h('sav-checkbox', { checked: n === all.length && n > 0, 'data-k': k }, t('ns_' + k));
    const mixed = n > 0 && n < all.length ? h('small.nsmixed', t('ns_mixed', { k: n, n: all.length })) : null;
    c.addEventListener('change', () => { touched.add(k); if (mixed) mixed.hidden = true; });
    return h('div.wpick', c, h('small', t('ns_' + k + '_t')), mixed);
  });
  dialog({
    title: one ? t('ns_title', { name: one.name }) : t('ns_title_n', { n: all.length }), width: '30rem',
    body: [h('p', t('ns_text')), h('div.wpicks', boxes)],
    actions: [{ label: t('cancel') }, {
      label: t('save'), primary: true, run: async () => {
        const on = new Set(boxes.map((b) => b.querySelector('sav-checkbox')).filter((c) => c.checked).map((c) => c.dataset.k));
        const back = new Set(), out = [];
        for (const a of all) {
          const was = a.noscan || [];
          const kinds = NOSCAN.filter((k) => (has(k) > 0 && has(k) < all.length && !touched.has(k) ? was.includes(k) : on.has(k)));
          const r = await api('photos.album.noscan', { id: a.id, kinds });
          for (const k of was) if (!kinds.includes(k)) back.add(k);
          out.push(r.album);
        }
        // a search no longer kept from these photos: it looks at them now
        if (back.has('faces')) import('./faces.js').then((m) => m.kickFaces(true)).catch(() => {});
        if (back.has('animals')) import('./animals.js').then((m) => m.kickAnimals(true)).catch(() => {});
        if (back.has('cats')) import('./cats.js').then((m) => m.kickCats(true)).catch(() => {});
        toast(t('ns_saved'), 'success');
        done?.(one ? out[0] : out);
      },
    }],
  });
}

/** The menu of an album, the same on its card (⋮ and right click) and on its page. changed(album | null): after a change.
 *  open: on its card, how to open it first. In the usual order: open, change, share, download, deleting last. */
export const albumMenu = (album, changed, open = false) => [
  { head: album.name },
  ...(open ? [['folder-open', t('open'), () => go('#/album/' + album.id)], installed ? null : ['app-window', t('new_tab'), () => window.open('#/album/' + album.id, '_blank', 'noopener')], '-'] : []),
  ['image-plus', t('add_photos'), () => go('#/pick/' + album.id)],
  ['pencil', t('rename'), async () => { const a = await renameAlbum(album); if (a) { album = a; changed?.(a); } }],
  ['eye-off', t('ns_menu'), () => noscanDialog(album, (a) => { album = a; changed?.(a); })],
  '-',
  ['user-plus', album.shared ? t('share_manage') : t('share'), () => shareAlbum(album, (a) => { album = a; changed?.(a); })],
  album.count ? ['download', t('download_zip'), () => downloadAlbum(album)] : null,
  '-',
  ['trash-2', t('delete_album'), async () => { if (await deleteAlbum(album)) changed?.(null); }, { danger: true }],
];

/**
 * The albums as the cards of SavDrive: the cover above, the name and how many photos under it, ⋮ and the right click for
 * the rest. Many can be chosen as in SavDrive (the box of a card, Ctrl/⌘ or Shift, a rectangle drawn with the mouse):
 * then the bar of what is chosen takes the place of the header. Returns what to undo when the page is left.
 */
export async function albumList(root) {
  // while the albums are on their way: the shape of their cards (sav-skeleton)
  const head = h('div.dhead'), body = h('div.dbody', h('div.dgrid', { 'aria-hidden': 'true' }, Array.from({ length: 4 }, () => h('div.dcard.albc.askel', h('div.dthumb.albstage', h('sav-skeleton', { shape: 'rect', style: 'width:100%;height:100%' })), h('div.dinfo', h('div.dname', h('sav-skeleton', { style: 'width:70%;height:.9rem' }), h('sav-skeleton', { style: 'width:40%;height:.7rem;margin-top:.35rem' })))))));
  const main = h('main.hmain.dmain', head, body);
  frame(root, 'albums', main, { cls: 'photos' });
  document.title = t('albums') + ' – SavPhotos';
  const sel = new Set();
  let list = [], cards = new Map(), gridEl = null, anchor = -1;
  const choose = chooser(sel, () => sync());
  commands([t('albums'), [['plus', t('new_album'), newAlbum], ['square-check', t('select_all'), () => { list.forEach((a) => sel.add(a.id)); sync(); }]]]);

  /** the header: the title and "New album", or what is chosen and what can be done with it */
  function drawHead() {
    choose.mark(root.firstElementChild);
    if (choose.on) {
      const one = sel.size === 1 ? list.find((a) => sel.has(a.id)) : null;
      put(head, selBar(() => choose.clear(), t(sel.size === 1 ? 'n_albums_chosen_1' : 'n_albums_chosen', { n: sel.size }),
        inApp() && sel.size < list.length ? iconBtn('square-check', t('select_all'), () => { list.forEach((a) => sel.add(a.id)); sync(); }) : null, !sel.size ? null : [
        one ? iconBtn('image-plus', t('add_photos'), () => go('#/pick/' + one.id)) : null,
        one ? iconBtn('pencil', t('rename'), async () => { const a = await renameAlbum(one); if (a) changed(one)(a); }) : null,
        iconBtn('user-plus', t('share'), () => shareChosen()),
        list.some((a) => sel.has(a.id) && a.count) ? iconBtn('download', sel.size > 1 ? t('download_albums_n', { n: sel.size }) : t('download_zip'), () => downloadAlbums(list.filter((a) => sel.has(a.id)))) : null,
        iconBtn('eye-off', t('ns_menu'), () => noscanChosen()),
        iconBtn('trash-2', t(sel.size > 1 ? 'delete_albums' : 'delete_album'), () => deleteChosen())]));
      return;
    }
    if (inApp()) return put(head, h('h1', t('albums')), h('span.grow'), list.length ? iconBtn('square-check', t('select'), () => choose.start()) : null, moreBtn([[HISTORY_ICON, undoText('history'), () => historyDialog()]]));
    put(head, h('h1', t('albums')), h('span.grow'), list.length > 1 ? iconBtn('square-check', t('select_all'), () => { list.forEach((a) => sel.add(a.id)); sync(); }) : null, iconBtn(HISTORY_ICON, undoText('history'), () => historyDialog()));
  }
  /** what can be done with the albums chosen: the bar of the header, and the right click */
  const chosenItems = () => {
    const list = [...sel].map((id) => list0().find((a) => a.id === id)).filter(Boolean), one = list.length === 1 ? list[0] : null;
    return [{ head: t(list.length === 1 ? 'n_albums_chosen_1' : 'n_albums_chosen', { n: list.length }) },
      one ? ['image-plus', t('add_photos'), () => go('#/pick/' + one.id)] : null,
      one ? ['pencil', t('rename'), async () => { const a = await renameAlbum(one); if (a) changed(one)(a); }] : null,
      ['eye-off', t('ns_menu'), () => noscanChosen()], '-',
      ['user-plus', one ? (one.shared ? t('share_manage') : t('share')) : t('share_albums_n', { n: list.length }), () => shareChosen()],
      list.some((a) => a.count) ? ['download', list.length > 1 ? t('download_albums_n', { n: list.length }) : t('download_zip'), () => downloadAlbums(list)] : null,
      ['square-check', t('select_all'), () => { list0().forEach((a) => sel.add(a.id)); sync(); }], '-',
      ['trash-2', t(one ? 'delete_album' : 'delete_albums'), () => deleteChosen(), { danger: true }], '-',
      ['x', t('clear_sel'), () => { sel.clear(); sync(); }]];
  };
  const list0 = () => list;
  // the right click on the empty space: what is chosen, or a new album and choosing them all
  pageMenu(() => (sel.size ? chosenItems() : [['plus', t('new_album'), newAlbum], list.length ? ['square-check', t('select_all'), () => { list.forEach((a) => sel.add(a.id)); sync(); }] : null]));
  /** the cards and the header as the choice is now */
  function sync() {
    for (const [id, c] of cards) { const on = sel.has(id); c.classList.toggle('on', on); const p = c.querySelector('sav-checkbox.pick'); if (p) p.checked = on; }
    gridEl?.classList.toggle('selecting', sel.size > 0);
    drawHead();
  }
  /** the albums changed by a dialog of many: their cards again */
  const many = (out) => { const by = new Map((Array.isArray(out) ? out : [out]).filter(Boolean).map((a) => [a.id, a])); list = list.map((x) => by.get(x.id) || x); draw(); };
  function shareChosen() {
    const chosen = list.filter((a) => sel.has(a.id));
    if (chosen.length === 1) shareAlbum(chosen[0], (a) => changed(chosen[0])(a)); else if (chosen.length) shareAlbums(chosen, many);
  }
  function noscanChosen() {
    const chosen = list.filter((a) => sel.has(a.id));
    if (chosen.length) noscanDialog(chosen.length === 1 ? chosen[0] : chosen, many);
  }
  async function deleteChosen() {
    const chosen = list.filter((a) => sel.has(a.id));
    if (!chosen.length) return;
    if (!(await deleteAlbums(chosen))) return;
    list = list.filter((a) => !sel.has(a.id));
    sel.clear();
    draw();
  }
  const draw = () => {
    cards = new Map();
    if (!list.length) { gridEl = null; put(body, h('div.dempty', empty('album', t('no_albums'), t('no_albums_t'), primary(t('new_album'), { icon: 'plus', onclick: () => newAlbum() })))); drawHead(); return; }
    gridEl = h('div.dgrid.albums', { role: 'list' }, list.map(card));
    put(body, gridEl);
    sync();
  };
  // after a change from a menu: the card again, or without it
  const changed = (old) => (a) => { list = a ? list.map((x) => (x.id === old.id ? a : x)) : list.filter((x) => x.id !== old.id); if (!a) sel.delete(old.id); draw(); };
  function card(a, i) {
    const more = drop(h('sav-button', { icon: 'ellipsis-vertical', label: t('more'), appearance: 'ghost', variant: 'neutral', square: true, size: 'sm' }), () => albumMenu(a, changed(a), true), { placement: 'bottom-end', label: a.name });
    more.addEventListener('click', (e) => e.stopPropagation());
    const pick = h('sav-checkbox.pick', { 'aria-label': t('select_item', { name: a.name }) });
    pick.addEventListener('click', (e) => e.stopPropagation());
    pick.addEventListener('change', () => { if (pick.checked) sel.add(a.id); else sel.delete(a.id); anchor = i; sync(); });
    const c = h('div.dcard.albc', { role: 'listitem', tabindex: '0', 'data-id': a.id, 'aria-label': a.name,
      onclick: (e) => {
        if (choose.ended() || e.target.closest('sav-dropdown, .ashared') || band.swallow) { band.swallow = false; return; }
        // choosing: with Ctrl/⌘ or Shift, or while something is already chosen (as in SavDrive)
        if (e.metaKey || e.ctrlKey || e.shiftKey || choose.on) {
          if (e.shiftKey && anchor >= 0) { const [x, z] = anchor < i ? [anchor, i] : [i, anchor]; for (let k = x; k <= z; k++) sel.add(list[k].id); } else if (sel.has(a.id)) sel.delete(a.id); else sel.add(a.id);
          anchor = i;
          sync();
          return;
        }
        go('#/album/' + a.id);
      },
      onkeydown: (e) => { if (e.key === 'Enter' && e.target === e.currentTarget) go('#/album/' + a.id); },
      // on one of many albums chosen: what can be done with all of them; otherwise the menu of this album
      onpointerdown: (e) => choose.down(e),
      oncontextmenu: (e) => { e.preventDefault(); if (choose.hold(a.id)) return; const many = sel.has(a.id) && sel.size > 1; ctxAt(e.clientX, e.clientY, many ? chosenItems() : albumMenu(a, changed(a), true), { label: many ? t(sel.size === 1 ? 'n_albums_chosen_1' : 'n_albums_chosen', { n: sel.size }) : a.name }); } },
    // the cover: large in front, two more photos of the album peeking out from behind it (they open up on hover)
    pick, h('div.dthumb.albstage', { 'data-n': Math.min(3, (a.covers || []).length || (a.cover ? 1 : 0)) }, prints(a),
      a.count ? h('span.albchip', icon('images'), String(a.count - (a.videos || 0)), a.videos ? [icon('film'), String(a.videos)] : null) : null,
      // shared with a link: the mark of SavDrive, and a press manages the link
      a.shared ? h('button.ashared.cglobe', { type: 'button', title: t('has_link'), 'aria-label': t('has_link'), onclick: (e) => { e.stopPropagation(); shareAlbum(a, (x) => changed(a)(x)); }, onkeydown: (e) => e.stopPropagation() }, icon('link')) : null),
    h('div.dinfo', h('div.dname', h('b', a.name), h('small', countText(a))), more));
    cards.set(a.id, c);
    return c;
  }
  // the rectangle of SavDrive: press and drag with the mouse, also starting on a card
  const band = bandSelect(main, { sel, items: () => [...cards], onChange: () => sync(), onEmpty: () => { sel.clear(); sync(); } });
  const keys = (e) => {
    if (e.target.closest?.('sav-input, input, textarea, sav-dialog, sav-dropdown')) return;
    if (e.key === 'Escape' && sel.size) { sel.clear(); sync(); }
    else if ((e.metaKey || e.ctrlKey) && e.key === 'a' && list.length) { e.preventDefault(); list.forEach((a) => sel.add(a.id)); sync(); }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && sel.size) { e.preventDefault(); deleteChosen().catch(fail); }
  };
  addEventListener('keydown', keys);

  // ---------------------------------------------------------------- files dropped, as on the page of the photos
  // on the page: uploaded, a folder becomes an album with its name; on the card of an album: everything goes into it
  // (the veil of every app, which says the album: SavOffice.dropOpen)
  const albumAt = (e) => { const c = e.target.closest?.('.albc[data-id]'), a = c && cards.get(c.dataset.id) === c && list.find((x) => x.id === c.dataset.id); return a ? { node: c, name: a.name, album: a } : null; };
  const stopDrop = window.SavOffice?.dropOpen?.({ icon: 'upload',
    when: () => main.isConnected, note: (to) => t(to ? 'upload_files' : 'drop_note'), fail, into: albumAt,
    drop: async (e) => {
      const into = albumAt(e)?.album || null;
      // read at once: the browser empties what was dropped right after the event
      const snap = { entries: [...(e.dataTransfer.items || [])].map((x) => x.webkitGetAsEntry?.()).filter(Boolean), files: [...e.dataTransfer.files] };
      const { fromDrop, startUpload } = await import('./upload.js');
      startUpload(await fromDrop(snap), into);
    },
  });

  // while photos are uploaded: the album of a folder shows up at once, and its count and cover follow each photo that
  // goes in (drawn again a few at a time)
  let later = 0, waiting = 0;
  // drawn again one photo at a time for a few, in groups for many (store.js liveBatch), never waiting more than LIVE_WAIT
  const now = () => { clearTimeout(later); later = 0; waiting = 0; draw(); };
  const soon = (total = 1) => { if (++waiting >= liveBatch(total)) now(); else if (!later) later = setTimeout(now, LIVE_WAIT); };
  const onAlbum = (e) => {
    const { album: a, gone } = e.detail || {};
    if (gone) { list = list.filter((x) => x.id !== gone); sel.delete(gone); soon(); return; }
    if (!a) return;
    const i = list.findIndex((x) => x.id === a.id);
    if (i >= 0) list[i] = a; else list.unshift(a);
    now(); // a new album shows at once
  };
  const onPhoto = (e) => {
    const { photo: p, album: id } = e.detail || {};
    const a = id && list.find((x) => x.id === id);
    if (!a || !p) return;
    a.count = (a.count || 0) + 1;
    if (p.video) a.videos = (a.videos || 0) + 1;
    // the mosaic of the cover fills up as photos go in (up to 4)
    a.covers ||= a.cover ? [{ id: a.cover, v: a.coverV }] : [];
    if (a.covers.length < 4 && !a.covers.some((c) => c.id === p.id)) a.covers.push({ id: p.id, v: p.v });
    if (!a.cover) { a.cover = p.id; a.coverV = p.v; }
    soon(e.detail.total);
  };
  addEventListener('savphotos-album', onAlbum);
  addEventListener('savphotos-photo', onPhoto);
  // the upload ended: what is still waiting shows now; after an undo, the albums again
  const onEnd = async (e) => {
    if (!e.detail?.undo) { if (waiting) now(); return; }
    try { list = (await api('photos.albums')).albums; } catch { return; }
    for (const id of sel) if (!list.some((a) => a.id === id)) sel.delete(id);
    draw();
  };
  addEventListener('savphotos-changed', onEnd);

  drawHead();
  list = (await api('photos.albums')).albums;
  draw();
  return () => { clearTimeout(later); removeEventListener('keydown', keys); removeEventListener('savphotos-album', onAlbum); removeEventListener('savphotos-photo', onPhoto); removeEventListener('savphotos-changed', onEnd); stopDrop?.(); };
}

/** Adds photos (ids) to an album chosen in a list, or to a new one. */
export async function addToAlbum(ids, after) {
  let albums = [];
  // while the albums are on their way: the shape of their rows
  const box = h('div.alist', Array.from({ length: 3 }, () => h('div.arow.askel', h('span.acov', h('sav-skeleton', { shape: 'rect', style: 'width:100%;height:100%' })), h('span.grow', h('sav-skeleton', { style: 'width:60%;height:.9rem' }), h('sav-skeleton', { style: 'width:30%;height:.7rem;margin-top:.3rem' })))));
  const name = h('sav-input', { label: t('new_album'), placeholder: t('album_name'), maxlength: 120, size: 'sm', class: 'grow' });
  const d = dialog({ title: t(ids.length === 1 ? 'add_one_to' : 'add_n_to', { n: ids.length }), width: '28rem', body: [box, h('div.prow.newa', name, primary(t('create'), { icon: 'plus', size: 'sm', onclick: async () => {
    const v = name.value.trim();
    if (!v) { name.focus?.(); return; }
    const r = await api('photos.album.create', { name: v, ids });
    didMade(t('h_album_new_n', { n: r.added ?? ids.length, name: r.album.name }), r.album);
    d.hide(); after?.();
  } }))], actions: [{ label: t('cancel') }] });
  try { albums = (await api('photos.albums')).albums; } catch (e) { fail(e); }
  put(box, albums.length ? albums.map((a) => h('button.arow', { type: 'button', onclick: async (e) => {
    const b = e.currentTarget;
    if (b.disabled) return;
    b.disabled = true;
    try {
      const r = await api('photos.album.add', { id: a.id, ids });
      didAdd(a, ids, r.added);
      d.hide(); after?.();
    } catch (x) { fail(x); b.disabled = false; }
  } }, h('span.acov', cover(a, 'sm')), h('span.grow', h('b', a.name), h('small.muted', countText(a))), icon('plus'))) : h('p.muted.small', t('no_albums_yet')));
}

/** The link of an album: on or off, and to copy. done(album) gets the album as it is now. */
export function shareAlbum(album, done) {
  const url = () => new URL('?a=' + album.token, location.href.split('#')[0]).href;
  const body = h('div.form');
  const draw = () => {
    const sw = h('sav-switch', { checked: album.shared || null }, t('share_on'));
    sw.addEventListener('change', async () => {
      try {
        const on = sw.checked;
        album = (await api('photos.album.share', { id: album.id, on })).album; done?.(album); draw();
        // turned off, the link cannot come back (a new one is made): not to be undone
        did(t(on ? 'h_link_on' : 'h_link_off', { name: album.name }), on ? async () => { album = (await api('photos.album.share', { id: album.id, on: false })).album; if (body.isConnected) { done?.(album); draw(); } again(); } : null, { icon: 'link' });
      } catch (e) { fail(e); sw.checked = !sw.checked; }
    });
    // who has the link can also add photos and videos (never change or remove them): they go into a folder of yours
    const add = album.shared ? h('sav-switch', { checked: album.canAdd || null }, t('share_add')) : null;
    add?.addEventListener('change', async () => {
      try { album = (await api('photos.album.share', { id: album.id, on: true, add: add.checked })).album; done?.(album); draw(); } catch (e) { fail(e); add.checked = !add.checked; }
    });
    const addNote = add ? h('p.muted.small.addnote', t(album.canAdd ? 'share_add_on' : 'share_add_t')) : null;
    put(body, h('p.muted', t('share_t')), sw, add, addNote, album.shared ? h('div.prow.linkrow', h('sav-input', { value: url(), readonly: true, size: 'sm', class: 'grow', 'aria-label': t('link') }), btn(t('copy'), { icon: 'copy', size: 'sm', onclick: () => copyText(url(), t('link_copied')) })) : null,
      album.shared ? h('p.muted.small', t('share_note')) : null);
  };
  draw();
  dialog({ title: t('share_album', { name: album.name }), width: '30rem', body, actions: [{ label: t('done'), primary: true }] });
}

/**
 * The links of many albums at once: each one with its switch and its link to copy, all of them on or off, all the links
 * copied together. done(albums changed) after each change.
 */
export function shareAlbums(albums, done) {
  let list = albums.slice();
  const urlOf = (a) => new URL('?a=' + a.token, location.href.split('#')[0]).href;
  const body = h('div.form');
  const setOne = async (a, on) => {
    const r = (await api('photos.album.share', { id: a.id, on })).album;
    list = list.map((x) => (x.id === a.id ? r : x));
    return r;
  };
  const setAll = async (on) => {
    const todo = list.filter((a) => !!a.shared !== on);
    try { for (const a of todo) await setOne(a, on); } catch (e) { fail(e); }
    done?.(list); draw();
    if (todo.length) did(t(on ? 'h_links_on' : 'h_links_off', { n: todo.length }), on ? async () => { for (const a of todo) await api('photos.album.share', { id: a.id, on: false }).catch(() => {}); again(); } : null, { icon: 'link' });
  };
  function draw() {
    const shared = list.filter((a) => a.shared);
    put(body, h('p.muted', t('share_t')),
      h('div.shrows', list.map((a) => {
        const sw = h('sav-switch', { checked: a.shared || null }, h('b', a.name));
        sw.addEventListener('change', async () => { try { await setOne(a, sw.checked); done?.(list); draw(); } catch (e) { fail(e); sw.checked = !sw.checked; } });
        return h('div.shrow', sw, h('span.grow'), a.shared ? iconBtn('copy', t('copy'), () => copyText(urlOf(list.find((x) => x.id === a.id)), t('link_copied'))) : null);
      })),
      h('div.prow', btn(t('share_all_on'), { icon: 'link', size: 'sm', disabled: shared.length === list.length || null, onclick: () => setAll(true) }),
        btn(t('share_all_off'), { icon: 'link-2-off', size: 'sm', disabled: !shared.length || null, onclick: () => setAll(false) }), h('span.grow'),
        shared.length ? btn(t('copy_links', { n: shared.length }), { icon: 'copy', size: 'sm', onclick: () => copyText(shared.map((a) => `${a.name}: ${urlOf(a)}`).join('\n'), t('links_copied')) }) : null),
      shared.length ? h('p.muted.small', t('share_note')) : null);
  }
  draw();
  dialog({ title: t('share_albums_n', { n: list.length }), width: '32rem', body, actions: [{ label: t('done'), primary: true }] });
}

/** The page of an album shared with a link. */
export async function publicAlbum(root, tok) {
  if (!/^[a-f0-9]{32}$/.test(tok)) throw Object.assign(new Error('not_found'), { code: 'not_found' });
  const top = () => h('header.htop', brand(S.user ? '#/' : '#/welcome'), h('div.spacer'), S.user ? userMenu() : [langButton(), btn(t('sign_in'), { appearance: 'outline', size: 'sm', onclick: () => toDrive('signin') })]);
  put(root, h('div.home.pubp', top(), h('main.pubm', skeleton('cards'))));
  let r;
  try { r = await api('photos.pub.album', undefined, { t: tok }); } catch {
    put(root, h('div.home.pubp', top(), h('div.wait', empty('link-2-off', t('pub_gone'), t('pub_gone_t'))), credit()));
    return;
  }
  let next = r.next;
  const again = () => publicAlbum(root, tok); // after adding: the album as it is now
  const open = (i) => openViewer({ items: grid.items, index: i, pub: tok, more: loadMore });
  // the right click on a photo of the shared album: open it, in a new tab, or download the original
  const menu = (i) => { const x = grid.items[i]; if (!x) return null; return [
    ['folder-open', t(x.video ? 'open_video' : 'open_photo'), () => open(i)],
    installed ? null : ['app-window', t(x.video ? 'open_video_tab' : 'open_photo_tab'), () => window.open(pubFileUrl(tok, x.id, true), '_blank', 'noopener')], '-',
    ['download', t('download'), () => down({ name: x.name, url: pubFileUrl(tok, x.id), size: x.size, video: x.video })]]; };
  const grid = makeGrid({ thumb: (x) => thumbFor(x, tok), onOpen: open, menu });
  async function loadMore() {
    if (!next) return false;
    const p = await api('photos.pub.album', undefined, { t: tok, cursor: next });
    grid.append(p.items); next = p.next;
    return p.items.length > 0;
  }
  const feed = h('sav-infinite-scroll', { 'end-label': t('all_shown'), 'loading-label': t('loading'), 'error-label': t('err_load'), 'retry-label': t('retry'), threshold: 900 }, grid.el);
  feed.addEventListener('sav-load', async () => { try { await loadMore(); feed.done(!!next); } catch { feed.fail(); } });
  grid.append(r.items);
  const addB = r.album.canAdd ? addButton(tok, again) : null;
  // the right click on the empty space of the page: what its buttons do
  pageMenu(() => [addB ? ['image-plus', t('pub_add'), () => addB.click()] : null, r.items.length ? ['download', t('download_all'), () => downloadAlbum(r.album, tok)] : null]);
  // «Report» (DSA): who opened the link (../../assets/savoffice/report.js; report.send of SavDrive, which keeps the reports of its links)
  const repB = reportButton(() => reportDialog({ what: r.album.name, signedIn: false, send: (b) => api('report.send', { t: tok, category: b.reason, detail: b.note, email: b.email }) }));
  put(root, h('div.home.pubp', top(), h('main.pubm', h('div.dhead', h('h1', r.album.name), h('small.dcount', t('pub_by', { name: r.album.owner }) + ' · ' + countText(r.album)), h('span.grow'), r.items.length ? btn(h('span.lbl', t('download_all')), { icon: 'download', size: 'sm', label: t('download_all'), onclick: () => downloadAlbum(r.album, tok) }) : null, addB, repB),
    r.album.canAdd ? h('p.muted.small.pubaddt', t('pub_can_add')) : null, r.items.length ? feed : h('div.dempty', empty('album', t('album_empty'), r.album.canAdd ? t('pub_add_first') : ''))), credit()));
  // files dropped on the page are added too, when the owner allows it
  if (r.album.canAdd) {
    const page = root.querySelector('.pubp');
    window.SavOffice?.dropOpen?.({ icon: 'upload', when: () => page.isConnected, fail, into: () => ({ name: r.album.name }), note: t('upload_files'), drop: (e) => sendToAlbum(tok, [...e.dataTransfer.files], again) });
  }
  if (!next && feed.isConnected) feed.done(false); // (an empty album has no list on the page)
  document.title = r.album.name + ' – SavPhotos';
}
