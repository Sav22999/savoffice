/**
 * «Insert media»: one window for every app of SavOffice, so inserting a picture, a video or something made in another
 * app of the suite looks and works the same everywhere. Its tabs, always in this order (the ones an app cannot take are
 * left out), with the one of the command that opened it in front:
 *
 *   Picture · Video · SavDrive · SavPhotos · SavDiagrams · SavWhiteboard · SavScores · SavSpreadsheets
 *
 * «Picture» and «Video» hold the area where files are dropped and what the app has of its own (its search of free
 * pictures, the pictures it already keeps, a video by its address…); «From this device» is at the bottom. What comes
 * from another app arrives as a file (a picture or a video of SavDrive or SavPhotos, HEIC and TIFF as JPEG; a diagram of SavDiagrams, the first page of a score of
 * SavScores and a chart of SavSpreadsheets as PNG), so an app that can take a file can take them all; an app that draws tables and charts itself
 * (onSheet) gets the cells or the chart as data.
 *
 *   import { mediaDialog } from '../../assets/savoffice/media.js';
 *   const w = mediaDialog({
 *     open: 'image' | 'video' | 'drive' | 'photos' | 'diagrams' | 'boards' | 'scores' | 'sheets',  the tab in front
 *     multiple,                                                      several pictures at once
 *     image: { tabs: [{label, icon, node: () => node}], onFiles: async (files, from) => …, help },
 *     video: { tabs: […], onFiles: async (files, from) => …, help, onLink: async (v) => … },   only the apps that take videos;
 *                                                      onLink: a video shown from where it is, {kind: 'youtube' | 'vimeo', vid, title, site, page}
 *     onSheet: async (x) => …,     cells or a chart chosen in SavSpreadsheets (../../savspreadsheets/assets/embed.js)
 *     onAny: async (files, from) => …,  pictures and videos chosen together, all to one place (instead of image/video onFiles)
 *     note (a line under the tabs), extra (a node under the tabs), errText: (e) => the words of an error of the app
 *   });
 *   w.close() · await w.closed · w.busy(fn)
 * tabs: what the app has of its own for that kind, made when first seen; icon: 'search' | 'mine' | 'link' (these three have
 * the same name in every app, whatever label is given) or an icon of the app. Who put a key of Brave Search or YouTube in
 * the account finds their tabs too, in every app (websearch.js: from.from is 'web', with title, site and page).
 * from: {from: 'device' | 'web' | 'savdrive' | 'savphotos' | 'savdiagrams' | 'savwhiteboard' | 'savscores' | 'savspreadsheets', title, width, height}. onFiles and
 * onSheet that return false keep the window open; a throw is shown in it.
 */
const IT = () => (document.documentElement.lang || navigator.language || 'en').startsWith('it');
const T = {
  title: ['Insert media', 'Inserisci media'], acct: ['What you keep in SavOffice is here with an account', 'Quello che tieni in SavOffice è qui con un account'], acct_t: ['As a guest you insert pictures and videos from this device.', 'Come ospite inserisci immagini e video da questo dispositivo.'], acct_btn: ['Why an account', 'Perché un account'], image: ['Picture', 'Immagine'], video: ['Video', 'Video'], device: ['From this device', 'Da questo dispositivo'],
  tap_i: ['Tap to choose the pictures', 'Tocca per scegliere le immagini'], tap_v: ['Tap to choose a video', 'Tocca per scegliere un video'], // installed on a phone or a tablet
  drop_i: ['Drop pictures here, or press to choose them', 'Trascina qui le immagini, o premi per sceglierle'], drop_v: ['Drop a video here, or press to choose it', 'Trascina qui un video, o premi per sceglierlo'],
  off: ['This does not answer now: try again in a moment.', 'Ora non risponde: riprova tra poco.'], wrong: ['It did not work: try again.', 'Non ha funzionato: riprova.'],
  no_video: ['Videos cannot be put here: choose a picture.', 'Qui non si possono mettere video: scegli un’immagine.'],
  ph_q: ['Search by file name…', 'Cerca per nome del file…'], ph_all: ['Photos', 'Foto'], ph_fav: ['Favourites', 'Preferiti'], ph_albums: ['Albums', 'Album'],
  ph_more: ['Show more', 'Mostra altre'], ph_insert: ['Insert', 'Inserisci'], ph_in: ['To choose your photos sign in to ', 'Per scegliere le tue foto accedi a '],
  ph_offacct: ['SavPhotos is not on for this account.', 'SavPhotos non è attivo per questo account.'], ph_none: ['There are no photos here.', 'Qui non ci sono foto.'],
  ph_nofind: ['No photo with this name.', 'Nessuna foto con questo nome.'], ph_noalb: ['No albums yet: make them in SavPhotos.', 'Ancora nessun album: si creano in SavPhotos.'],
  ph_err: ['The photo did not open.', 'La foto non si è aperta.'], ph_err_n: ['{n} of the photos did not open: the others are inserted.', '{n} delle foto non si sono aperte: le altre vengono inserite.'], ph_items: ['items', 'elementi'],
  search: ['Search the web', 'Cerca sul web'], mine_image: ['My pictures', 'Le mie immagini'], mine_video: ['My videos', 'I miei video'], link: ['From an address', 'Da un indirizzo'],
};
const ICONS = {
  'so-m-search': '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  'so-m-image': '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
  'so-m-mine': '<path d="M18 22H4a2 2 0 0 1-2-2V6"/><path d="m22 13-1.296-1.296a2.41 2.41 0 0 0-3.408 0L11 18"/><circle cx="12" cy="8" r="2"/><rect width="16" height="16" x="6" y="2" rx="2"/>',
  'so-m-film': '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M7 3v18"/><path d="M3 7.5h4"/><path d="M3 12h18"/><path d="M3 16.5h4"/><path d="M17 3v18"/><path d="M17 7.5h4"/><path d="M17 16.5h4"/>',
  'so-m-globe': '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
  'so-m-link': '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  'so-m-drive': '<line x1="22" x2="2" y1="12" y2="12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/><line x1="6" x2="6.01" y1="16" y2="16"/><line x1="10" x2="10.01" y1="16" y2="16"/>',
  'so-m-board': '<path d="M12 20h9"/><path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z"/>',
  'so-m-flow': '<rect width="8" height="8" x="3" y="3" rx="2"/><path d="M7 11v4a2 2 0 0 0 2 2h4"/><rect width="8" height="8" x="13" y="13" rx="2"/>',
  'so-m-music': '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  'so-m-table': '<path d="M12 3v18"/><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M3 15h18"/>',
  'so-m-photos': '<path d="M18 22H4a2 2 0 0 1-2-2V6"/><path d="m22 13-1.296-1.296a2.41 2.41 0 0 0-3.408 0L11 18"/><circle cx="12" cy="8" r="2"/><rect width="16" height="16" x="6" y="2" rx="2"/>',
  'so-m-upload': '<path d="M12 3v12"/><path d="m17 8-5-5-5 5"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>',
};
const OWN = { search: 'so-m-search', mine: 'so-m-mine', link: 'so-m-link' };
const CSS = `.so-media .so-media-stack{display:grid;gap:.8rem;grid-template-columns:minmax(0,1fr)}.so-media .so-media-tab{min-height:12rem}.so-media sav-tab{--sav-tab-padding:.8rem 0 0}
.so-ph-bar{display:flex;gap:.5rem;align-items:center;flex-wrap:wrap;margin-bottom:.6rem}.so-ph-q{flex:1 1 12rem;min-width:0}.so-ph-path{display:flex;gap:.3rem;align-items:center;font-size:.85rem;margin:-.2rem 0 .5rem;min-height:1.4rem}
.so-ph-path button{all:unset;cursor:pointer;padding:.1rem .4rem;border-radius:.4rem;color:var(--sav-color-primary,#36c)}.so-ph-path button:focus-visible{outline:2px solid var(--sav-color-primary,#36c)}
.so-ph-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(6.5rem,1fr));gap:.4rem;max-height:min(50vh,25rem);min-height:12rem;overflow:auto;align-content:start;padding:2px}
.so-ph-t{all:unset;box-sizing:border-box;cursor:pointer;display:flex;flex-direction:column;gap:.25rem;border-radius:.6rem;min-width:0;position:relative}.so-ph-i{aspect-ratio:1;border-radius:.55rem;overflow:hidden;background:var(--sav-color-surface-2,rgba(128,128,128,.14));display:grid;place-items:center}
.so-ph-i img{width:100%;height:100%;object-fit:cover;display:block}.so-ph-t:focus-visible .so-ph-i,.so-ph-t:hover .so-ph-i{outline:2px solid var(--sav-color-primary,#36c);outline-offset:1px}.so-ph-t[aria-pressed=true] .so-ph-i{outline:3px solid var(--sav-color-primary,#36c);outline-offset:-3px}
.so-ph-t.busy{opacity:.5;pointer-events:none}.so-ph-v{position:absolute;inset:auto .3rem .3rem auto;background:rgba(0,0,0,.6);color:#fff;border-radius:.35rem;font-size:.7rem;padding:.05rem .3rem}.so-ph-n{font-size:.78rem;line-height:1.25;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.so-ph-n small{display:block;color:var(--sav-color-text-muted,#667)}
.so-ph-msg{grid-column:1/-1;align-self:center;text-align:center;color:var(--sav-color-text-muted,#667);padding:2rem 1rem;line-height:1.5}.so-ph-msg a{color:var(--sav-color-primary,#36c)}.so-ph-grid>sav-button{grid-column:1/-1;justify-self:center;margin:.4rem 0}
.so-media .so-media-note{color:var(--sav-color-text-muted,#667);font-size:.82rem;margin:.7rem 0 0}.so-media.so-busy sav-tabs{opacity:.55;pointer-events:none}.so-media .so-media-extra{margin-top:.7rem}`;
const el = (tag, attrs = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (v !== null && v !== undefined && v !== false) n.setAttribute(k, v === true ? '' : v); } n.append(...kids.flat().filter((x) => x !== null && x !== undefined && x !== false)); return n; };
const DIAGRAMS = new URL('../../savdiagrams/assets/embed.js', import.meta.url).href, SHEETS = new URL('../../savspreadsheets/assets/embed.js', import.meta.url).href, BOARDS = new URL('../../savwhiteboard/assets/embed.js', import.meta.url).href, SCORES = new URL('../../savscores/assets/embed.js', import.meta.url).href;
const png = (blob, title, fallback) => new File([blob], (String(title || fallback).replace(/[\\/:*?"<>|]+/g, ' ').trim() || fallback).slice(0, 80) + '.png', { type: 'image/png' });

const PHOTOS = new URL('../../savdrive/api/', import.meta.url).href; // SavPhotos answers from the API of SavDrive (same account)
const papi = (r, q = '') => PHOTOS + '?r=' + r + q;
/**
 * The tab «SavPhotos»: the photos of the account (newest first), its favourites and albums, a search by file name; one
 * press inserts a photo (or, with multiple, they are chosen and inserted together). They arrive as files: HEIC and TIFF
 * as JPEG, since not every app or browser can draw them; RAW files are left out.
 */
function photosPanel({ kind, multiple }, give, tx) {
  const chosen = new Map();
  let view = 'all', album = null, seq = 0, timer = 0;
  const q = el('sav-input', { type: 'search', size: 'sm', clearable: '', placeholder: tx('ph_q'), 'aria-label': tx('ph_q'), autocomplete: 'off', class: 'so-ph-q' });
  const seg = el('sav-button-group', { size: 'sm' });
  const btns = {};
  for (const v of ['all', 'fav', 'albums']) {
    btns[v] = el('sav-button', { size: 'sm', appearance: 'outline', variant: 'neutral', onclick: () => { q.value = ''; album = null; show(v); } }, tx('ph_' + v));
    seg.append(btns[v]);
  }
  const ok = el('sav-button', { size: 'sm', variant: 'primary', appearance: 'solid', disabled: true }, tx('ph_insert'));
  const path = el('div', { class: 'so-ph-path', hidden: true }), grid = el('div', { class: 'so-ph-grid' });
  const box = el('div', {}, el('div', { class: 'so-ph-bar' }, q, seg, multiple ? ok : null), path, grid);
  const msg = (...kids) => grid.replaceChildren(el('p', { class: 'so-ph-msg' }, ...kids));
  const paintOk = () => { ok.disabled = !chosen.size; ok.textContent = tx('ph_insert') + (chosen.size ? ' (' + chosen.size + ')' : ''); };
  const wanted = (x) => (kind === 'image' ? !x.video && x.fmt !== 'raw' : kind === 'video' ? !!x.video : x.fmt !== 'raw');
  const fail = async (r) => {
    if (r.status === 401) return msg(tx('ph_in'), el('a', { href: new URL('../../savphotos/', import.meta.url).href, target: '_blank', rel: 'noopener' }, 'SavPhotos'), '.');
    if (r.status === 403) return msg(tx('ph_offacct'));
    msg(tx('off'));
  };
  /** A photo as a File: HEIC and TIFF become JPEG. */
  const read = async (x) => {
    const r = await fetch(papi('file.get', '&inline=1&id=' + encodeURIComponent(x.id)), { credentials: 'same-origin', cache: 'no-store' });
    if (!r.ok) throw new Error('not found');
    const blob = await r.blob(), mime = x.mime || blob.type || '';
    const dec = await import('./decode.js');
    if (dec.canDecode(mime, x.name)) return new File([await dec.decodeJpeg(blob, mime, x.name, 4096, 0.9)], x.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
    return new File([blob], x.name || 'photo', { type: mime });
  };
  const insert = async (list, tile) => {
    tile?.classList.add('busy'); ok.loading = true;
    try {
      // one after the other (decoding a HEIC takes memory); one that does not open leaves the others in
      const files = [];
      let bad = 0;
      for (const x of list) { try { files.push(await read(x)); } catch (e) { bad++; console.warn('SavPhotos: ' + (x.name || x.id), e); } }
      if (bad) window.Sav?.toast?.(files.length ? tx('ph_err_n').replace('{n}', bad) : tx('ph_err'), { variant: files.length ? 'warning' : 'danger' });
      if (!files.length) return;
      chosen.clear(); paintOk();
      for (const t of grid.querySelectorAll('[aria-pressed=true]')) t.setAttribute('aria-pressed', 'false');
      give(files, list.length === 1 ? { title: list[0].name, width: list[0].w, height: list[0].h } : {});
    } catch (e) { console.warn(e); window.Sav?.toast?.(tx('ph_err'), { variant: 'danger' }); }
    finally { tile?.classList.remove('busy'); ok.loading = false; }
  };
  /** The small pictures, 40 at a time; the ones not drawn yet come in a later round. */
  const thumbs = async (ids, mine) => {
    for (let round = 0; ids.length && round < 6 && mine === seq; round++) {
      const d = await fetch(papi('photos.thumbs', '&ids=' + ids.slice(0, 40).join(',')), { credentials: 'same-origin' }).then((r) => r.json()).catch(() => null);
      if (!d || mine !== seq) return;
      for (const [id, b64] of Object.entries(d.thumbs || {})) {
        const i = b64 && grid.querySelector('[data-id="' + id + '"] .so-ph-i');
        if (i) i.replaceChildren(el('img', { src: 'data:image/jpeg;base64,' + b64, alt: '' }));
      }
      ids = [...ids.slice(40), ...(d.later || [])];
      if (d.later?.length) await new Promise((r) => setTimeout(r, 700));
    }
  };
  const day = (t) => { try { return t ? new Date(String(t).replace(' ', 'T')).toLocaleDateString((document.documentElement.lang === 'it' ? 'it-IT' : 'en-GB'), { day: 'numeric', month: 'long', year: 'numeric' }) : ''; } catch { return ''; } };
  const photoTile = (x) => {
    const b = el('button', { type: 'button', class: 'so-ph-t', 'data-id': x.id, title: [x.name, day(x.t)].filter(Boolean).join(' · '), 'aria-label': x.name },
      el('span', { class: 'so-ph-i' }, el('sav-spinner', { size: 'sm' })), x.video ? el('span', { class: 'so-ph-v' }, '▶') : null);
    if (multiple) b.setAttribute('aria-pressed', chosen.has(x.id) ? 'true' : 'false');
    b.addEventListener('click', () => {
      if (!multiple) return insert([x], b);
      if (chosen.has(x.id)) chosen.delete(x.id); else chosen.set(x.id, x);
      b.setAttribute('aria-pressed', chosen.has(x.id) ? 'true' : 'false'); paintOk();
    });
    return b;
  };
  const albumTile = (a) => {
    const b = el('button', { type: 'button', class: 'so-ph-t', 'data-id': a.cover || '', title: a.name },
      el('span', { class: 'so-ph-i' }, el('sav-icon', { name: 'so-m-photos' })), el('span', { class: 'so-ph-n' }, a.name, el('small', {}, a.count + ' ' + tx('ph_items'))));
    b.addEventListener('click', () => { album = a; q.value = ''; show('album'); });
    return b;
  };
  /** A page of photos (more with the cursor of the answer). */
  async function photos(mine, cursor = '') {
    const find = String(q.value || '').trim();
    const qs = (view === 'fav' ? '&fav=1' : '') + (view === 'album' && album ? '&album=' + encodeURIComponent(album.id) : '') + (kind === 'image' ? '&kind=photo' : kind === 'video' ? '&kind=video' : '')
      + (find ? '&q=' + encodeURIComponent(find) : '') + (cursor ? '&cursor=' + encodeURIComponent(cursor) : '') + '&limit=60';
    const r = await fetch(papi('photos.list', qs), { credentials: 'same-origin', cache: 'no-store' }).catch(() => null);
    if (mine !== seq) return;
    if (!r?.ok) return r ? fail(r) : msg(tx('off'));
    const d = await r.json().catch(() => null);
    if (mine !== seq) return;
    if (!d?.ok) return msg(tx('off'));
    const items = (d.items || []).filter(wanted);
    if (!cursor) grid.replaceChildren();
    grid.querySelector(':scope > sav-button')?.remove();
    if (!cursor && !items.length && !d.next) return msg(find ? tx('ph_nofind') : tx('ph_none'));
    grid.append(...items.map(photoTile));
    if (d.next) grid.append(el('sav-button', { size: 'sm', appearance: 'outline', variant: 'neutral', onclick: (e) => { e.currentTarget.loading = true; photos(mine, d.next); } }, tx('ph_more')));
    thumbs(items.map((x) => x.id), mine);
  }
  async function albums(mine) {
    const r = await fetch(papi('photos.albums'), { credentials: 'same-origin', cache: 'no-store' }).catch(() => null);
    if (mine !== seq) return;
    if (!r?.ok) return r ? fail(r) : msg(tx('off'));
    const d = await r.json().catch(() => null);
    if (mine !== seq) return;
    const list = (d?.albums || []).filter((a) => a.count > 0);
    if (!list.length) return msg(tx('ph_noalb'));
    grid.replaceChildren(...list.map(albumTile));
    thumbs(list.map((a) => a.cover).filter(Boolean), mine);
  }
  function show(v) {
    view = v;
    const mine = ++seq;
    for (const [k, b] of Object.entries(btns)) b.setAttribute('appearance', (k === v || (k === 'albums' && v === 'album')) ? 'solid' : 'outline');
    path.hidden = v !== 'album';
    if (v === 'album') {
      const back = el('button', { type: 'button' }, tx('ph_albums'));
      back.addEventListener('click', () => { album = null; show('albums'); });
      path.replaceChildren(back, el('span', {}, '›'), el('span', {}, album?.name || ''));
    }
    q.hidden = v === 'albums';
    msg(el('sav-spinner', {}));
    if (v === 'albums') albums(mine); else photos(mine);
  }
  const search = () => { clearTimeout(timer); timer = setTimeout(() => { if (view === 'albums') view = 'all'; show(view); }, 250); };
  q.addEventListener('input', search);
  q.addEventListener('sav-clear', () => setTimeout(search));
  ok.addEventListener('click', () => { if (chosen.size && !ok.loading) insert([...chosen.values()]); });
  show('all');
  return box;
}

export function mediaDialog(o = {}) {
  const it = IT(), tx = (k) => T[k][it ? 1 : 0], lang = document.documentElement.lang, SO = window.SavOffice;
  if (!document.getElementById('so-media-css')) document.head.append(Object.assign(document.createElement('style'), { id: 'so-media-css', textContent: CSS }));
  for (const [k, v] of Object.entries(ICONS)) window.Sav?.registerIcon?.(k, v);
  const kinds = { image: o.image || null, video: o.video || null };
  let end;
  const closed = new Promise((r) => { end = r; });
  const err = el('sav-alert', { variant: 'danger', hidden: true, style: 'margin-top:.7rem' });
  const d = el('sav-dialog', { class: 'so-media', label: tx('title'), style: '--width:min(56rem, calc(100vw - 2rem))', 'sheet-on-mobile': true });
  const close = () => d.hide?.();
  const say = (text) => { err.textContent = text; err.hidden = false; };
  /** Runs something of the app with what was chosen: the window waits, closes when it is done, shows what went wrong. */
  const run = async (fn) => {
    d.classList.add('so-busy'); err.hidden = true;
    try { if ((await fn()) !== false) close(); } catch (e) { say(o.errText?.(e) || tx('wrong')); console.warn(e); } finally { d.classList.remove('so-busy'); }
  };
  /** Files, wherever they come from: the pictures to what the app does with pictures, a video to what it does with videos. */
  const give = (files, from) => {
    const list = [...(files || [])].filter(Boolean), pics = list.filter((f) => !f.type || f.type.startsWith('image/')), vids = list.filter((f) => f.type.startsWith('video/'));
    if (o.onAny && list.length) return run(() => o.onAny(o.multiple ? list : list.slice(0, 1), from)); // an app that takes pictures and videos together (SavChats)
    if (pics.length && kinds.image) return run(() => kinds.image.onFiles(o.multiple ? pics : pics.slice(0, 1), from));
    if (vids.length && kinds.video) return run(() => kinds.video.onFiles(vids.slice(0, 1), from));
    if (vids.length) say(tx('no_video'));
  };
  // a tab is filled the first time it is seen: most of them ask the server, or another app of the suite, for a list
  // a guest (SavOffice.guest): the tabs that read the account (SavDrive and the other apps) say why they need one
  const guest = !!SO?.guest?.on?.();
  const acct = (name) => el('div', { class: 'so-media-tab' }, el('sav-empty-state', { heading: tx('acct'), text: tx('acct_t'), icon: 'so-m-drive' },
    el('sav-button', { size: 'sm', appearance: 'outline', variant: 'neutral', onclick: () => { close(); SO.guest.need(name); } }, tx('acct_btn'))));
  const lazy = (make, name) => {
    if (guest) return acct(name);
    const box = el('div', { class: 'so-media-tab' }, el('sav-spinner'));
    new IntersectionObserver((es, io) => { if (!es.some((e) => e.isIntersecting)) return; io.disconnect(); Promise.resolve().then(make).then((n) => box.replaceChildren(...[n].flat().filter(Boolean))).catch((e) => { console.warn(e); box.replaceChildren(el('p', { class: 'so-media-note' }, tx('off'))); }); }).observe(box);
    return box;
  };
  const want = ['image', 'video', 'drive', 'photos', 'diagrams', 'boards', 'scores', 'sheets'].includes(o.open) ? o.open : 'image';
  const tab = (id, label, icon, node) => el('sav-tab', { label, icon, name: id, active: id === want || null }, node);
  /** «Picture» / «Video»: where files are dropped, then what the app has of its own for that kind. */
  const own = (kind) => {
    const k = kinds[kind];
    const drop = el('sav-dropzone', { label: tx((document.documentElement.dataset.installed ? 'tap_' : 'drop_') + (kind === 'video' ? 'v' : 'i')), accept: kind + '/*', multiple: (kind === 'image' && o.multiple) || null, help: k.help || null });
    drop.addEventListener('change', (e) => { const list = [...(e.detail?.files || drop.files || [])]; drop.clear?.(); give(list, { from: 'device' }); });
    const host = el('div', {});
    const fill = (more = [], line = null) => {
      const list = (k.tabs || []).filter(Boolean);
      list.splice(list[0]?.icon === 'search' ? 1 : list.length, 0, ...more); // next to the search of the app
      const node = list.length > 1 ? el('sav-tabs', { appearance: 'segmented' }, list.map((x) => el('sav-tab', { label: OWN[x.icon] ? tx(x.icon === 'mine' ? 'mine_' + kind : x.icon) : x.label, icon: OWN[x.icon] || x.icon || null }, lazy(x.node)))) : list.length ? lazy(list[0].node) : null;
      host.replaceChildren(...[node, line].filter(Boolean));
      host.hidden = !host.firstChild;
    };
    if (guest) { fill(); return el('div', { class: 'so-media-stack' }, drop, host); }
    // the searches with a key of one's own: known in a moment, and the window does not wait for them more than that
    const web = async () => {
      const m = await import('./websearch.js'), onFile = (f, from) => give([f], from), onLink = k.onLink ? (v) => run(() => k.onLink(v)) : null;
      const [more, line] = await Promise.all([m.webTabs(kind, { onFile, onLink }), kind === 'image' || onLink ? m.webLine(kind) : null]);
      return () => fill(more, line);
    };
    if ((k.tabs || []).some(Boolean)) host.append(el('sav-spinner', {}));
    Promise.race([web(), new Promise((ok) => setTimeout(() => ok(null), 2500))]).catch(() => null).then((f) => (f ? f() : fill()));
    const again = () => { web().then((f) => f()).catch(() => {}); };
    document.addEventListener('savoffice-search', again);
    closed.then(() => document.removeEventListener('savoffice-search', again));
    return el('div', { class: 'so-media-stack' }, drop, host);
  };
  const tabs = [
    kinds.image ? tab('image', tx('image'), 'so-m-image', own('image')) : null,
    kinds.video ? tab('video', tx('video'), 'so-m-film', own('video')) : null,
    SO?.drivePanel ? tab('drive', 'SavDrive', 'so-m-drive', lazy(() => SO.drivePanel({ kind: kinds.video ? (kinds.image ? 'media' : 'video') : 'image', multiple: !!o.multiple }, (files) => give(files, { from: 'savdrive' })), 'SavDrive')) : null,
    kinds.image || kinds.video ? tab('photos', 'SavPhotos', 'so-m-photos', lazy(() => photosPanel({ kind: kinds.video ? (kinds.image ? 'media' : 'video') : 'image', multiple: !!o.multiple }, (files, x) => give(files, { from: 'savphotos', ...x }), tx), 'SavPhotos')) : null,
    // what comes from SavDiagrams, SavWhiteboard, SavScores and SavSpreadsheets keeps where it comes from (id, version): the app keeps it linked (links.js)
    kinds.image ? tab('diagrams', 'SavDiagrams', 'so-m-flow', lazy(async () => (await import(DIAGRAMS)).diagramsPanel((g) => give([png(g.blob, g.title, 'diagram')], { from: 'savdiagrams', id: g.id, v: g.v, title: g.title, width: g.width, height: g.height }), lang))) : null,
    kinds.image ? tab('boards', 'SavWhiteboard', 'so-m-board', lazy(async () => (await import(BOARDS)).boardsPanel((g) => give([png(g.blob, g.title, 'board')], { from: 'savwhiteboard', id: g.id, v: g.v, title: g.title, width: g.width, height: g.height }), lang))) : null,
    kinds.image ? tab('scores', 'SavScores', 'so-m-music', lazy(async () => (await import(SCORES)).scoresPanel((g) => give([png(g.blob, g.title, 'score')], { from: 'savscores', id: g.id, v: g.v, title: g.title, width: g.width, height: g.height }), lang))) : null,
    kinds.image || o.onSheet ? tab('sheets', 'SavSpreadsheets', 'so-m-table', lazy(async () => {
      const m = await import(SHEETS);
      // an app that draws tables and charts itself takes them as they are; the others take the chart as a picture
      return m.sheetsPanel((x) => (o.onSheet ? run(() => o.onSheet(x)) : m.chartBlob(x).then((b) => give([png(b, x.title, 'chart')], { from: 'savspreadsheets', src: x.src, v: x.v, title: x.title, width: x.w, height: x.h }))), lang, { only: o.onSheet ? '' : 'chart' });
    })) : null,
  ].filter(Boolean);
  if (!tabs.some((x) => x.hasAttribute('active'))) tabs[0]?.setAttribute('active', '');
  const pick = el('input', { type: 'file', accept: [kinds.image && 'image/*', kinds.video && (kinds.video.accept || 'video/*')].filter(Boolean).join(','), multiple: o.multiple || null, hidden: true });
  pick.addEventListener('change', () => { const list = [...pick.files]; pick.value = ''; give(list, { from: 'device' }); });
  d.append(...[el('sav-tabs', {}, tabs), o.extra ? el('div', { class: 'so-media-extra' }, o.extra) : null, err, o.note ? el('p', { class: 'so-media-note' }, o.note) : null, pick,
    el('sav-button', { slot: 'footer', icon: 'so-m-upload', appearance: 'outline', variant: 'neutral', onclick: () => pick.click() }, tx('device'))].filter(Boolean));
  d.addEventListener('sav-after-hide', (e) => { if (e.target !== d) return; d.remove(); end(); });
  document.body.append(d);
  customElements.whenDefined('sav-dialog').then(() => d.show());
  return { el: d, close, closed, busy: (fn) => run(fn) };
}
