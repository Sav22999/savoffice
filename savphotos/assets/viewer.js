/**
 * The viewer: the preview of SavDrive (a large dialog, the arrows on the sides, the actions under the photo), made for
 * photos: keys (← → Esc, I for the details, F for favourite), swipes on phones, double click or double tap, Ctrl + wheel
 * or two fingers to zoom, and the details (date taken, camera, place, albums, the folder in SavDrive). Back closes it.
 */
import { bytes, btn, clock, confirm, dialog, drop, empty, fail, h, icon, iconBtn, installed, put, toast } from './ui.js';
import { prefs } from './account.js';
import { getLang, t } from './i18n.js';
import { API, api, driveUrl, fileUrl, openTab, previewUrl, pubFileUrl, sendThumb, thumbFor, thumbUrl } from './store.js';
import { takenLabel } from './grid.js';
import { down } from './down.js';
import { canDecode, decodeJpeg } from '../../assets/savoffice/decode.js';
import { detailsList } from './details.js';
import { canEdit } from './edit.js';
import { did } from '../../assets/savoffice/undo.js';

/**
 * openViewer({items, index, more, actions, pub, person, onclose, startAdd}): items is the list of the page (it grows when more() loads
 * the next page); startAdd: open on "Add a person" (the box to draw over the face); actions: {star(x, on), trash(x) -> true when gone, album(x), remove(x), cover(x), face(f) -> the person, or null}; pub: the token of an album
 * shared with a link (then nothing can be changed).
 */
export function openViewer({ items, index, more, actions = {}, pub = null, person = null, onclose = null, startAdd = false }) {
  let i = index, infoOn = !pub && localStorage.getItem('savphotos-info') === '1', closed = false;
  // the names of the people on their faces (on unless turned off; remembered); person: the page of that person (its tag stands out)
  let tagsOn = !pub && localStorage.getItem('savphotos-tags') !== '0', tagFaces = [];
  // a RAW is shown by the JPEG inside it (photos.preview); downloaded as it is
  const full = (x) => (pub ? pubFileUrl(pub, x.id, true) : x.fmt === 'raw' ? previewUrl(x.id) : fileUrl(x.id, true));
  const dl = (x) => down({ name: x.name, url: pub ? pubFileUrl(pub, x.id) : fileUrl(x.id), size: x.size, video: x.video });

  const frame = h('div.pvstage.vframe'), bar = h('div.pvinfo'), info = h('div.pvdetails'), tags = h('div.vtags', { hidden: true });
  // "Add a person": a box drawn over a face the search missed
  const addLayer = h('div.vadd', { hidden: true });
  let adding = false;
  const prev = iconBtn('chevron-left', t('previous'), () => step(-1), { class: 'pvnav l' }), next = iconBtn('chevron-right', t('next'), () => step(1), { class: 'pvnav r' });
  const stage = h('div.pvwrap.vstage', prev, frame, next);
  const d = dialog({ title: '', width: '76rem', cls: 'pv', body: [stage, bar, info], onclose: () => close(true) });
  d.classList.add('viewer');
  d.close = () => d.hide();
  history.pushState({ savphotosViewer: 1 }, '');

  // ---------------------------------------------------------------- one photo
  let zoom = 1, px = 0, py = 0, media = null;
  const apply = () => { if (media?.localName === 'img') media.style.transform = zoom === 1 ? '' : `translate(${px}px, ${py}px) scale(${zoom})`; stage.classList.toggle('zoomed', zoom > 1); };
  const resetZoom = () => { zoom = 1; px = py = 0; apply(); };

  /**
   * The versions of a photo (the window of SavDrive, ../../assets/savoffice/versions.js): what it was before each edit or
   * replacement, to look at, download, restore, keep or delete. A version restored is shown at once, here and in the grid.
   */
  const versions = (x) => import('../../assets/savoffice/versions.js').then(({ versionsDialog }) => versionsDialog(x, {
    ui: { bytes, confirm, dialog, drop, empty, fail, h, icon, iconBtn, put, toast }, lang: getLang, api,
    url: (id, v, inline = false, small = false) => `${API}?r=file.version&id=${encodeURIComponent(id)}&v=${encodeURIComponent(v)}${inline ? '&inline=1' : ''}${small ? '&thumb=1' : ''}`,
    current: (y) => thumbUrl(y), kind: (y) => ({ ic: /^video\//.test(y.mime || '') ? 'film' : 'image' }),
    look: (f, bar) => {
      const what = /^video\//.test(f.mime || '') ? h('video', { src: f.src, controls: true, playsinline: true }) : h('img', { src: f.src, alt: f.name });
      const dd = dialog({ title: f.name, width: '56rem', body: h('div.verlook', what, h('div.verbar', bar(() => dd.hide()))) });
    },
    down: (item) => down(item),
    changed: (r, restored) => {
      if (!restored || !r?.item) return;
      x.v = r.v || x.v; x.size = r.item.size; delete x.noThumb;
      actions.changed?.(x);
      if (items[i] === x && !closed) show();
    },
  })).catch(fail);

  function show() {
    const x = items[i];
    if (!x) return d.hide();
    resetZoom();
    d.setAttribute('label', takenLabel(x.t) || x.name);
    prev.hidden = i <= 0;
    next.hidden = i >= items.length - 1 && !more;
    if (x.video) {
      media = h('sav-video.pvvid', { src: full(x), label: x.name, ratio: x.w && x.h ? `${x.w}:${x.h}` : null, style: x.w && x.h ? `--vw:${x.w};--vh:${x.h}` : null });
      // its picture before it plays: the small picture, asked as the others (one known to be missing is not asked again)
      if (!x.noThumb) { const mv = media; thumbFor(x, pub).then((u) => mv.setAttribute('poster', u), () => {}); }
      put(frame, media);
      if (x.noThumb && !pub) repairPoster(x);
    } else {
      // the small picture at once, the photo itself over it when it has arrived
      const low = h('img.pvimg.vlow', { alt: '', draggable: 'false' });
      thumbFor(x, pub).then((u) => { low.src = u; }, () => low.remove());
      media = h('img.pvimg.vimg', { src: full(x), alt: x.name, draggable: 'false', decoding: 'async' });
      // a skeleton in the place of the photo until the first picture is there (the small one, or the whole one)
      const spin = h('sav-skeleton.vload', { shape: 'rect', 'aria-hidden': 'true' });
      low.addEventListener('load', () => spin.remove(), { once: true });
      low.addEventListener('load', () => placeTags(), { once: true });
      media.addEventListener('load', () => { low.remove(); spin.remove(); media.classList.add('ready'); placeTags(); });
      const noPreview = () => { spin.remove(); media.remove(); media = low; frame.append(h('div.vnote', icon('image-off'), h('span', t('no_preview')), btn(t('download_original'), { size: 'sm', icon: 'download', onclick: () => dl(x) }))); };
      // a HEIC or TIFF this browser cannot draw: the photo is read and drawn here (../../assets/savoffice/decode.js)
      const mine = media;
      mine.addEventListener('error', async () => {
        if (mine.dataset.heic || !canDecode(x.mime, x.name)) return noPreview();
        mine.dataset.heic = '1';
        try {
          const res = await fetch(full(x), { credentials: 'same-origin' });
          if (!res.ok) throw new Error('heic');
          const jpg = await decodeJpeg(await res.blob(), x.mime, x.name, 4096, 0.9);
          if (media !== mine) return; // another photo is shown meanwhile
          mine.src = URL.createObjectURL(jpg);
        } catch { if (media === mine) noPreview(); }
      });
      put(frame, low, media, spin, tags, addLayer);
    }
    stopAdding();
    drawBar(x);
    drawTags(x);
    if (infoOn) drawInfo(x); else put(info);
    for (const k of [i + 1, i - 1]) { const y = items[k]; if (y && !y.video) { const im = new Image(); im.src = full(y); } }
    if (i >= items.length - 3 && more) more().then((got) => { if (got && !closed) next.hidden = i >= items.length - 1; }).catch(() => {});
  }

  /** under the photo, as in the preview of SavDrive: what it is, then what can be done with it */
  function drawBar(x) {
    const a = actions;
    const fav = !pub && a.star ? h('sav-favourite-button', { pressed: x.star || null, label: t('fav'), appearance: 'ghost', size: 'sm' }) : null;
    fav?.addEventListener('change', async () => { const on = fav.hasAttribute('pressed'); try { await a.star(x, on); } catch (e) { fail(e); fav.toggleAttribute('pressed', !on); } });
    const moreB = !pub ? drop(h('sav-button', { icon: 'ellipsis-vertical', label: t('more'), appearance: 'outline', variant: 'neutral', square: true, size: 'sm' }), () => [
      canAddFace(x) ? ['user-plus', t('face_add'), () => startAdding()] : null,
      canAddFace(x) ? ['scan-face', t('face_again'), () => lookAgain(x)] : null,
      a.album ? ['album', t('add_to_album'), () => a.album(x)] : null,
      a.vault ? ['lock', t('va_move_to'), async () => { if (await a.vault(x)) gone(x); }] : null,
      a.cover ? ['image', t('set_cover'), () => a.cover(x)] : null,
      a.remove ? ['minus-circle', t('remove_from_album'), async () => { if (await a.remove(x)) gone(x); }] : null,
      ['hard-drive', t('show_in_drive'), async () => { const it = await api('photos.item', undefined, { id: x.id }); location.href = driveUrl(it.item.folder ? '#/f/' + it.item.folder : '#/'); }],
      ['file-clock', t('versions'), () => versions(x)],
      window.SavOffice?.convertible?.(x.name) ? ['arrow-right-left', t('cv_with'), () => window.SavOffice.convertDrive([x.id])] : null,
      window.SavOffice?.compressible?.(x.name) ? ['shrink', t('cp_with'), () => window.SavOffice.compressDrive([x.id])] : null,
      window.SavOffice?.chatsDrive && (x.size || 0) <= 100 * 1048576 ? [window.SavOffice.chatsIcon(), window.SavOffice.chatsLabel(), () => window.SavOffice.chatsDrive([x.id])] : null,
    ], { placement: 'top-end', label: x.name }) : null;
    put(bar, h('small.muted.pvmeta', [x.name, bytes(x.size), x.d ? clock(x.d) : ''].filter(Boolean).join(' · ')), h('span.grow'),
      fav,
      !pub && canEdit(x) ? btn(h('span.lbl', t('ed_btn')), { size: 'sm', icon: 'sliders-horizontal', label: t('ed_btn'), onclick: () => openEditor(x) }) : null,
      tagFaces.length ? btn(h('span.lbl', t('tags')), { size: 'sm', icon: 'tag', label: t(tagsOn ? 'tags_hide' : 'tags_show'), appearance: tagsOn ? 'soft' : 'outline', variant: tagsOn ? 'primary' : 'neutral', onclick: () => toggleTags() }) : null,
      !pub ? btn(h('span.lbl', t('details')), { size: 'sm', icon: 'info', label: t('details'), appearance: infoOn ? 'soft' : 'outline', variant: infoOn ? 'primary' : 'neutral', onclick: () => toggleInfo() }) : null,
      btn(h('span.lbl', t('download')), { size: 'sm', icon: 'download', label: t('download'), onclick: () => dl(x) }),
      !pub && a.trash ? btn(h('span.lbl', t('delete')), { size: 'sm', icon: 'trash', label: t('delete'), variant: 'danger', appearance: 'outline', onclick: async () => { if (await a.trash(x)) gone(x); } }) : null,
      moreB);
  }

  // the right click on the photo or the video: what the bar under it does, and more
  stage.soMenu = () => {
    const x = items[i], a = actions;
    if (!x) return null;
    // as the menu of a photo in the grid: open, change, move, download, the trash last
    return [
      i > 0 ? ['chevron-left', t('previous'), () => step(-1)] : null,
      i < items.length - 1 || more ? ['chevron-right', t('next'), () => step(1)] : null,
      '-',
      // in SavPhotos, a new tab of it with this photo in the viewer; in an album shared by a link, the file itself
      installed ? null : ['app-window', t(x.video ? 'open_video_tab' : 'open_photo_tab'), () => (pub ? window.open(full(x), '_blank', 'noopener') : openTab(x.id))],
      !pub ? ['hard-drive', t('show_in_drive'), async () => { const it = await api('photos.item', undefined, { id: x.id }); location.href = driveUrl(it.item.folder ? '#/f/' + it.item.folder : '#/'); }] : null,
      !pub ? ['file-clock', t('versions'), () => versions(x)] : null, // what it was before each edit or replacement
      // into another format (JPG, PNG, PDF, a GIF from a video…): SavConverter, in a new tab, reads it from SavDrive
      !pub && window.SavOffice?.convertible?.(x.name) ? ['arrow-right-left', t('cv_with'), () => window.SavOffice.convertDrive([x.id])] : null,
      // lighter, at the quality chosen there: SavCompresser, in a new tab, reads it from SavDrive
      !pub && window.SavOffice?.compressible?.(x.name) ? ['shrink', t('cp_with'), () => window.SavOffice.compressDrive([x.id])] : null,
      // in a chat of SavChats, encrypted there before it leaves: SavChats, in a new tab, reads it from SavDrive
      !pub && window.SavOffice?.chatsDrive && (x.size || 0) <= 100 * 1048576 ? [window.SavOffice.chatsIcon(), window.SavOffice.chatsLabel(), () => window.SavOffice.chatsDrive([x.id])] : null,
      '-',
      !pub && canEdit(x) ? ['sliders-horizontal', t('ed_btn'), () => openEditor(x)] : null,
      !pub && a.star ? [x.star ? 'star-off' : 'star', t(x.star ? 'unfav' : 'fav'), async () => { const on = !x.star; await a.star(x, on); drawBar(x); }] : null,
      !pub && a.album ? ['album', t('add_to_album'), () => a.album(x)] : null,
      !pub && a.cover ? ['image', t('set_cover'), () => a.cover(x)] : null,
      !pub && a.remove ? ['minus-circle', t('remove_from_album'), async () => { if (await a.remove(x)) gone(x); }] : null,
      !pub && a.vault ? ['lock', t('va_move_to'), async () => { if (await a.vault(x)) gone(x); }] : null,
      '-',
      tagFaces.length ? ['tag', t('tags_menu'), () => toggleTags(), { check: tagsOn }] : null,
      canAddFace(x) ? ['user-plus', t('face_add'), () => startAdding()] : null,
      canAddFace(x) ? ['scan-face', t('face_again'), () => lookAgain(x)] : null,
      '-',
      ['download', t('download'), () => dl(x)],
      !pub ? ['info', t('details'), () => toggleInfo(), { check: infoOn }] : null,
      !pub && a.trash ? '-' : null,
      !pub && a.trash ? ['trash', t('delete'), async () => { if (await a.trash(x)) gone(x); }, { danger: true }] : null,
    ];
  };

  /** a photo that left the list (trash, out of the album): the next one, or the one before, or the viewer closes */
  function gone(x) {
    const k = items.indexOf(x);
    if (k >= 0) items.splice(k, 1);
    if (!items.length) return d.hide();
    if (i >= items.length) i = items.length - 1;
    show();
  }

  // ---------------------------------------------------------------- the names on the faces
  // what SavPhotos knows of a photo (photos.item), asked once per photo while the viewer is open; fresh: asked again
  const itemMemo = new Map();
  const itemOf = (x, fresh) => {
    if (fresh) itemMemo.delete(x.id);
    if (!itemMemo.has(x.id)) itemMemo.set(x.id, api('photos.item', undefined, { id: x.id }).then((r) => r.item, (e) => { itemMemo.delete(x.id); throw e; }));
    return itemMemo.get(x.id);
  };
  const tagName = (f) => f.name || (f.me ? t('me') : '');
  /** a tag on each face that belongs to a person: its name under the face (above it near the bottom), its menu on a tap */
  async function drawTags(x, fresh) {
    put(tags); tags.hidden = true; tagFaces = [];
    if (pub || x.video) return;
    let it;
    try { it = await itemOf(x, fresh); } catch { return; }
    if (items[i] !== x || closed) return;
    tagFaces = (it.faces || []).filter((f) => f.person);
    drawBar(x);
    if (!tagsOn || !tagFaces.length) return;
    put(tags, tagFaces.map((f) => tagFor(x, f)));
    placeTags();
  }
  function tagFor(x, f) {
    const [fx, fy, fw, fh] = f.box, name = tagName(f), up = fy + fh > 0.86;
    const b = h('button.vtag', { type: 'button', class: [!name ? 'anon' : '', f.person === person ? 'cur' : ''].filter(Boolean).join(' ') || null, title: name || t('add_name') }, name || t('tag_who'));
    const wrap = drop(b, () => tagMenu(x, f), { placement: up ? 'top' : 'bottom', label: name || t('tag_who') });
    wrap.classList.add('vtagw');
    if (up) wrap.classList.add('up');
    wrap.style.left = ((fx + fw / 2) * 100).toFixed(2) + '%';
    wrap.style.top = ((up ? fy : fy + fh) * 100).toFixed(2) + '%';
    // the face of this tag is outlined while the pointer (or the focus) is on it
    const ring = h('span.vring', { style: `left:${fx * 100}%;top:${fy * 100}%;width:${fw * 100}%;height:${fh * 100}%` });
    const on = (v) => ring.classList.toggle('on', v);
    for (const [ev, v] of [['pointerenter', true], ['pointerleave', false], ['focusin', true], ['focusout', false]]) b.addEventListener(ev, () => on(v));
    return [ring, wrap];
  }
  function tagMenu(x, f) {
    const name = tagName(f), who = name || t('this_person');
    const changed = async (p) => { if (!p) return; actions.faceChanged?.(); await drawTags(x, true); if (infoOn) drawInfo(x); };
    return [
      ['folder-open', t('tag_open', { name: who }), () => leave('#/person/' + f.person)],
      ['pencil', name ? t('tag_rename', { name }) : t('add_name'), async () => {
        const { nameDialog } = await import('./people.js');
        const p = (await api('photos.person', undefined, { id: f.person })).person;
        await changed(await nameDialog({ person: p }));
      }],
      ['scan-face', t('tag_other'), async () => { const { nameDialog } = await import('./people.js'); await changed(await nameDialog({ face: f, onUndo: () => changed({}) })); }],
      '-',
      ['tag-x', t('tag_remove'), () => removeTag(x, f, false)],
      ['ban', t('tag_notface'), () => removeTag(x, f, true)],
      '-',
      ['eye-off', t('tags_hide'), () => toggleTags()],
    ];
  }
  /** a face tag taken away from this photo (never found there again); notface: it is not a face (never found anywhere again). With Undo */
  async function removeTag(x, f, notface) {
    const again = async () => { actions.faceChanged?.(); if (items[i] === x && !closed) { await drawTags(x, true); if (infoOn) drawInfo(x); } };
    try {
      const { off } = await api('photos.face.remove', { id: f.id, notface });
      await again();
      did(t(notface ? 'tag_notface_done' : 'tag_removed'), async () => { await api('photos.face.restore', { off }); await again(); }, { icon: 'tag-x' });
    } catch (e) { fail(e); }
  }
  /** the tags (and the layer to add a face) over the photo as it is drawn (the photo fits the stage: its place worked out from its size) */
  function placeTags() {
    const im = media?.localName === 'img' ? (media.naturalWidth ? media : frame.querySelector('img.vlow')) : null;
    if (!im?.naturalWidth) { tags.hidden = true; return; }
    const W = frame.clientWidth, H = frame.clientHeight, s = Math.min(W / im.naturalWidth, H / im.naturalHeight);
    const w = im.naturalWidth * s, hh = im.naturalHeight * s;
    const at = { left: (W - w) / 2 + 'px', top: (H - hh) / 2 + 'px', width: w + 'px', height: hh + 'px' };
    Object.assign(addLayer.style, at);
    if (!tags.childElementCount) { tags.hidden = true; return; }
    Object.assign(tags.style, at);
    tags.hidden = false;
  }
  new ResizeObserver(() => placeTags()).observe(frame);
  // a tap on a tag (or in its menu), or a box drawn to add a face, is not a swipe, a double tap or a zoom of the photo under it
  for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'dblclick', 'wheel']) { tags.addEventListener(ev, (e) => e.stopPropagation()); addLayer.addEventListener(ev, (e) => e.stopPropagation()); }

  // ---------------------------------------------------------------- a person the search missed, added by hand
  const canAddFace = (x) => !pub && x && !x.video && prefs().faces !== false;
  /** the layer over the photo: drag a box around the face (a tap: a box of a usual size there), then who it is */
  function startAdding() {
    const x = items[i];
    if (!canAddFace(x) || adding) return;
    adding = true;
    const hint = h('div.vaddhint', h('span', t('face_add_hint')), btn(t('cancel'), { size: 'sm', appearance: 'ghost', onclick: () => stopAdding() }));
    put(addLayer, hint);
    addLayer.hidden = false;
    placeTags();
    let start = null, box = null;
    const at = (e) => { const r = addLayer.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)), r]; };
    addLayer.onpointerdown = (e) => {
      if (e.target.closest('.vaddhint') || busy) return;
      e.preventDefault();
      try { addLayer.setPointerCapture(e.pointerId); } catch { /* a pointer already gone */ }
      start = at(e);
      box?.remove();
      box = h('span.vaddbox');
      addLayer.append(box);
    };
    addLayer.onpointermove = (e) => {
      if (!start) return;
      const [x1, y1] = at(e), [x0, y0] = start;
      Object.assign(box.style, { left: Math.min(x0, x1) * 100 + '%', top: Math.min(y0, y1) * 100 + '%', width: Math.abs(x1 - x0) * 100 + '%', height: Math.abs(y1 - y0) * 100 + '%' });
    };
    let busy = false;
    addLayer.onpointerup = async (e) => {
      if (!start) return;
      const [x1, y1, r] = at(e), [x0, y0] = start;
      start = null;
      let b = [Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)];
      // a tap (or a very small box): a square of a usual face size around it
      if (b[2] * r.width < 16 || b[3] * r.height < 16) {
        const side = 0.16 * Math.min(r.width, r.height), w = side / r.width, hh = side / r.height;
        b = [Math.max(0, Math.min(1 - w, x1 - w / 2)), Math.max(0, Math.min(1 - hh, y1 - hh / 2)), w, hh];
      }
      Object.assign(box.style, { left: b[0] * 100 + '%', top: b[1] * 100 + '%', width: b[2] * 100 + '%', height: b[3] * 100 + '%' });
      box.classList.add('busy');
      busy = true;
      try { await addFace(x, b); } catch (err) { fail(err); } finally { busy = false; stopAdding(); }
    };
    addLayer.onpointercancel = () => { start = null; box?.remove(); box = null; };
  }
  /** this photo looked at again for faces now (names and faces chosen by hand stay), its tags drawn again */
  async function lookAgain(x) {
    const wait = toast(t('face_again_busy'), 'info', { duration: 0 });
    try {
      const { lookAgain: again } = await import('./faces.js');
      const n = await again(x);
      actions.faceChanged?.();
      toast(t(n === 1 ? 'face_again_done_1' : 'face_again_done', { n }), 'success');
      if (items[i] === x && !closed) { await drawTags(x, true); if (infoOn) drawInfo(x); }
    } catch (e) { fail(e); } finally { wait?.hide?.(); wait?.remove?.(); }
  }
  function stopAdding() {
    if (!adding) return;
    adding = false;
    addLayer.hidden = true;
    addLayer.onpointerdown = addLayer.onpointermove = addLayer.onpointerup = addLayer.onpointercancel = null;
    put(addLayer);
  }
  /** the face in that box read in this browser, kept, then who it is (cancelled: it is taken away again) */
  async function addFace(x, b) {
    const { readFace } = await import('./faces.js');
    const f = await readFace(x, b);
    if (items[i] !== x || closed) return;
    const { face } = await api('photos.face.add', { id: x.id, v: x.v, ...f });
    const { nameDialog } = await import('./people.js');
    const p = await nameDialog({ face: { id: face.id, person: face.person, name: null, me: false, added: true }, title: t('face_add_who') });
    if (!p) { await api('photos.face.drop', { id: face.id }).catch(() => {}); return; }
    actions.faceChanged?.();
    toast(t('face_added'), 'success');
    await drawTags(x, true);
    if (infoOn) drawInfo(x);
  }
  function toggleTags() {
    tagsOn = !tagsOn;
    try { localStorage.setItem('savphotos-tags', tagsOn ? '1' : '0'); } catch { /* private mode */ }
    const x = items[i];
    drawBar(x);
    if (tagsOn) drawTags(x); else { put(tags); tags.hidden = true; }
  }
  /** to another page of SavPhotos: the viewer closes first (its step in the history goes), then the page changes */
  function leave(hash) {
    let done = false;
    const go = () => { if (!done) { done = true; location.hash = hash; } };
    addEventListener('popstate', go, { once: true });
    setTimeout(go, 400);
    d.hide();
  }

  // ---------------------------------------------------------------- editing
  /** the editor over the viewer; saved over the original: the page is read again (new content, new small picture) */
  async function openEditor(x) {
    const { editPhoto } = await import('./edit.js');
    for (const v of stage.querySelectorAll('sav-video, video')) v.pause?.(); // a video goes on in its editor, not behind it
    editPhoto(x, { saved: ({ replaced }) => { if (replaced) { d.hide(); setTimeout(() => dispatchEvent(new CustomEvent('savphotos-changed', { detail: {} })), 300); } } });
  }

  // ---------------------------------------------------------------- details
  function toggleInfo() {
    infoOn = !infoOn;
    try { localStorage.setItem('savphotos-info', infoOn ? '1' : '0'); } catch { /* private mode */ }
    drawBar(items[i]);
    if (infoOn) drawInfo(items[i]); else put(info);
    if (infoOn && installed) requestAnimationFrame(() => info.scrollIntoView({ block: 'nearest', behavior: 'smooth' })); // under the photo, which fills the screen
  }
  async function drawInfo(x) {
    // the shape of the details while they are on their way
    put(info, h('div.ilist', Array.from({ length: 4 }, () => h('div.irow', h('sav-skeleton', { style: 'width:1.1rem;height:1.1rem' }), h('div', h('sav-skeleton', { style: 'width:70%;height:.9rem' }), h('sav-skeleton', { style: 'width:45%;height:.7rem;margin-top:.3rem' }))))));
    let it;
    try { it = (await api('photos.item', undefined, { id: x.id })).item; } catch { put(info, h('p.muted', t('err_load'))); return; }
    if (items[i] !== x || !infoOn) return;
    put(info, detailsList(it, { close: () => d.hide(), onFace: actions.face ? async (f) => { if (await actions.face(f)) { drawInfo(x); if (items[i] === x && !closed) drawTags(x, true); } } : null, onKinds: pub ? null : () => { actions.faceChanged?.(); drawInfo(x); },
      // the + after the people: the box drawn over the photo (above the details: brought into view on a phone)
      onAddFace: canAddFace(x) ? () => { stage.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); startAdding(); } : null }));
  }

  // ---------------------------------------------------------------- moving and closing
  async function step(dir) {
    const k = i + dir;
    if (k < 0) return;
    if (k >= items.length) { if (!more || !(await more().catch(() => false)) || k >= items.length) return; }
    i = k;
    show();
  }
  function close(fromDialog) {
    if (closed) return;
    closed = true;
    setTimeout(() => onclose?.(), 0);
    removeEventListener('popstate', pop);
    if (!fromDialog) d.hide();
    if (history.state?.savphotosViewer) history.back();
  }
  const pop = () => { if (!closed) { closed = true; removeEventListener('popstate', pop); d.hide(); } };
  addEventListener('popstate', pop);
  d.addEventListener('keydown', (e) => {
    if (e.target.closest?.('sav-dropdown, sav-input')) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
    else if (e.key === 'Escape' && zoom > 1) { e.preventDefault(); e.stopPropagation(); resetZoom(); }
    // letters only with ⌥⇧ (Alt+Shift), never alone (read from the key: on a Mac ⌥ changes the character)
    else if (e.altKey && e.shiftKey && !e.metaKey && !e.ctrlKey && e.code === 'KeyI' && !pub) { e.preventDefault(); toggleInfo(); }
    else if (e.altKey && e.shiftKey && !e.metaKey && !e.ctrlKey && e.code === 'KeyN' && tagFaces.length) { e.preventDefault(); toggleTags(); }
    else if (e.altKey && e.shiftKey && !e.metaKey && !e.ctrlKey && e.code === 'KeyF' && !pub && actions.star) bar.querySelector('sav-favourite-button')?.toggle?.();
    else if ((e.key === 'Delete' || e.key === 'Backspace') && actions.trash && !pub) { e.preventDefault(); const x = items[i]; actions.trash(x).then((ok) => ok && gone(x)).catch(fail); }
  });

  // ---------------------------------------------------------------- touch, mouse and wheel
  const pts = new Map();
  let start = null, pinch = null, lastTap = 0;
  const zoomAt = (z, cx, cy) => {
    const r = frame.getBoundingClientRect(), ox = cx - (r.left + r.width / 2), oy = cy - (r.top + r.height / 2);
    const nz = Math.min(6, Math.max(1, z));
    px = ox - ((ox - px) * nz) / zoom; py = oy - ((oy - py) * nz) / zoom; zoom = nz;
    if (zoom === 1) px = py = 0;
    apply();
  };
  frame.addEventListener('pointerdown', (e) => {
    if (e.target.closest('sav-video, a')) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    frame.setPointerCapture?.(e.pointerId);
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: zoom }; start = null; return; }
    start = { x: e.clientX, y: e.clientY, px, py, t: Date.now() };
  });
  frame.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && pts.size === 2) { const [a, b] = [...pts.values()]; zoomAt((pinch.z * Math.hypot(a.x - b.x, a.y - b.y)) / pinch.d, (a.x + b.x) / 2, (a.y + b.y) / 2); return; }
    if (!start) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (zoom > 1) { px = start.px + dx; py = start.py + dy; apply(); return; }
    if (Math.abs(dx) > Math.abs(dy)) frame.style.transform = `translateX(${dx * 0.5}px)`;
  });
  const up = (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    if (pinch) { if (pts.size < 2) pinch = null; return; }
    if (!start) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y, quick = Date.now() - start.t < 250;
    frame.style.transform = '';
    const s = start; start = null;
    if (zoom === 1 && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) return step(dx < 0 ? 1 : -1);
    if (quick && Math.abs(dx) < 8 && Math.abs(dy) < 8) {
      const now = Date.now();
      if (now - lastTap < 320 && media?.localName === 'img') { if (zoom > 1) resetZoom(); else zoomAt(2.5, s.x, s.y); lastTap = 0; } else lastTap = now;
    }
  };
  frame.addEventListener('pointerup', up);
  frame.addEventListener('pointercancel', up);
  frame.addEventListener('wheel', (e) => { if (media?.localName !== 'img' || (!e.ctrlKey && zoom === 1)) return; e.preventDefault(); zoomAt(zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15), e.clientX, e.clientY); }, { passive: false });

  // ---------------------------------------------------------------- a video without its small picture: made here, from the video
  async function repairPoster(x) {
    try {
      const v = document.createElement('video');
      v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = full(x);
      await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = no; setTimeout(no, 15000); });
      v.currentTime = Math.min(1, (v.duration || 2) / 10);
      await new Promise((ok, no) => { v.onseeked = ok; setTimeout(no, 8000); });
      const k = Math.min(1, 480 / Math.max(v.videoWidth, v.videoHeight));
      const c = Object.assign(document.createElement('canvas'), { width: Math.round(v.videoWidth * k), height: Math.round(v.videoHeight * k) });
      c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
      const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.8));
      v.removeAttribute('src'); v.load();
      if (blob) { await sendThumb(x.id, blob); x.noThumb = false; }
    } catch { /* it stays without one */ }
  }

  show();
  if (startAdd) startAdding();
  return d;
}
