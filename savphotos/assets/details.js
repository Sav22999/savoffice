/**
 * The details of a photo or a video, the same in the viewer and in the panel of details (as in SavDrive): when it was taken,
 * the file and its kind, the camera, the lens and the exposure, the place (its name, found on the server without any service
 * on the internet, and a small map), the people in it, the albums, its folder in SavDrive, who made it; "All the details":
 * every field written in the file. And the summary of many chosen together.
 */
import { btn, bytes, clock, dialog, empty, h, icon, toast } from './ui.js';
import { getLang, learntText, placeLocal, t } from './i18n.js';
import { api, driveUrl, faceUrl } from './store.js';
import { fmtOf, takenLabel, typeLabel } from './grid.js';
import { miniMap } from './map.js';

const dt = (iso) => (iso ? new Date(iso).toLocaleString((getLang() === 'it' ? 'it-IT' : 'en-GB'), { dateStyle: 'medium', timeStyle: 'short' }) : '');
const num = (n, d = 1) => Number(n).toLocaleString((getLang() === 'it' ? 'it-IT' : 'en-GB'), { maximumFractionDigits: d });
/** ƒ/2.8 · 1/125 s · ISO 200 · 50 mm */
export function exposureLine(e = {}) {
  return [e.f ? `ƒ/${num(e.f)}` : '', e.exposure ? `${e.exposure} s` : '', e.iso ? `ISO ${e.iso}` : '', e.focal ? `${num(e.focal)} mm` + (e.focal35 && Math.abs(e.focal35 - e.focal) > 1 ? ` (${t('eq35', { n: e.focal35 })})` : '') : '', e.bias ? `${e.bias > 0 ? '+' : ''}${num(e.bias)} EV` : ''].filter(Boolean).join(' · ');
}
export const placeName = (it) => [placeLocal(it.place), placeLocal(it.region), it.countryName ? it.countryName[getLang() === 'it' ? 1 : 0] : it.country].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(', ');

/**
 * The facts of one photo (photos.item), each {ic, label, main, sub, node}: drawn by detailsList (icons, the viewer) or
 * detailsRows (label and value, the panel). o.onFace(face): a face pressed; o.onAddFace(): "Add a person" (a dashed circle
 * with + after the faces, the only one when none was found); o.close(): before leaving for another page.
 */
export function facts(it, o = {}) {
  const e = it.exif || {}, video = String(it.mime || '').startsWith('video/');
  const mp = it.w && it.h && !video ? ` · ${num((it.w * it.h) / 1e6)} MP` : '';
  const from = { modified: t('taken_modified'), file: t('taken_file'), mp4: t('taken_mp4') }[it.takenFrom] || null;
  const out = [];
  out.push({ ic: 'calendar', label: t('info_taken'), main: takenLabel(it.taken) || '—', sub: [from, e.offset ? 'UTC' + e.offset : ''].filter(Boolean).join(' · ') });
  out.push({ ic: video ? 'film' : 'image', label: t('info_file'), main: it.name, sub: [typeLabel({ video, fmt: fmtOf(it.mime, it.name), ext: (it.name.split('.').pop() || '').toUpperCase(), pair: it.companions?.length > 0 && !it.raw }), bytes(it.size), it.w ? `${it.w} × ${it.h}${mp}` : '', it.d ? clock(it.d) : ''].filter(Boolean).join(' · ') });
  if (it.companions?.length) out.push({ ic: 'layers', label: t('info_companions'), main: it.companions.map((c) => c.name).join(', '), sub: t(it.raw ? 'companion_jpeg' : 'companion_raw') });
  if (it.camera || e.lens) out.push({ ic: 'camera', label: t('info_camera'), main: it.camera || e.lens, sub: it.camera ? e.lens : '' });
  const ex = exposureLine(e);
  if (ex) out.push({ ic: 'target', label: t('info_exposure'), main: ex, sub: [e.flash ? t('flash_on') : e.flash === false ? t('flash_off') : '', e.program ? t('prog_' + e.program) : '', e.metering ? t('meter_' + e.metering) : '', e.wb ? t('wb_' + e.wb) : ''].filter(Boolean).join(' · ') });
  if (it.lat !== null && it.lat !== undefined) {
    const name = placeName(it), coords = `${num(it.lat, 5)}, ${num(it.lon, 5)}` + (e.alt !== undefined ? ` · ${num(e.alt, 0)} m` : '') + (e.dir !== undefined ? ` · ${e.dir}°` : '');
    out.push({ ic: 'map-pin', label: t('info_where'), main: name || coords, sub: name ? coords : '', node: miniMap(it.lat, it.lon, { label: t('show_on_map'), onclick: () => { o.close?.(); location.hash = `#/places/${it.lat},${it.lon}`; } }) });
  }
  if (it.faces?.length || o.onAddFace) {
    out.push({ ic: 'users', label: t('people'), node: h('div.ifaces', (it.faces || []).map((f) => h('button.iface', { type: 'button', title: f.name || (f.me ? t('me') : t('add_name')), onclick: () => o.onFace?.(f) },
      h('img', { src: faceUrl(f.id), alt: '', loading: 'lazy' }), h('span', f.name || (f.me ? t('me') : t('add_name'))))),
      o.onAddFace ? h('button.iface.iadd', { type: 'button', title: t('face_add'), 'aria-label': t('face_add'), onclick: () => o.onAddFace() }, h('span.iaddc', icon('plus')), h('span', t('face_add_short'))) : null) });
  }
  // the kinds of the photo (Kinds), each opening its photos
  // (shown also without kinds when they can be changed by hand: "Change" picks them)
  if (it.cats?.length || (it.catsHand && o.onKinds)) out.push({ ic: 'shapes', label: t('info_kinds'), node: h('div.ichips', it.cats.map((k) => h('a.ichip', { href: '#/cat/' + k, onclick: () => o.close?.() }, t('cat_' + k))),
    it.catsHand && o.onKinds ? h('button.ichip.iedit', { type: 'button', onclick: () => kindsDialog(it, o.onKinds) }, icon('pencil'), t('cats_change')) : null) });
  if (it.albums?.length) out.push({ ic: 'album', label: t('in_albums'), node: h('div.ichips', it.albums.map((a) => h('a.ichip', { href: '#/album/' + a.id, onclick: () => o.close?.() }, a.name))) });
  if (it.addedBy != null) out.push({ ic: 'image-plus', label: t('added_by'), main: it.addedBy || t('added_anon'), sub: t('added_link') });
  out.push({ ic: 'hard-drive', label: t('info_folder'), main: it.path?.length ? it.path.map((p) => p.name).join(' › ') : t('my_drive'), node: h('a', { href: driveUrl(it.folder ? '#/f/' + it.folder : '#/') }, t('show_in_drive')) });
  if (it.modified) out.push({ ic: 'clock', label: t('info_modified_dev'), main: dt(it.modified) });
  out.push({ ic: 'upload', label: t('info_uploaded'), main: dt(it.created) });
  if (e.artist || e.copyright) out.push({ ic: 'copyright', label: t('info_author'), main: e.artist || e.copyright, sub: e.artist ? e.copyright : '' });
  const text = [e.title, e.caption || e.desc].filter(Boolean);
  if (text.length || e.keywords) out.push({ ic: 'type', label: t('info_caption'), main: text[0] || '', sub: [text[1], e.keywords ? (Array.isArray(e.keywords) ? e.keywords.join(', ') : e.keywords) : ''].filter(Boolean).join(' · ') });
  if (e.software) out.push({ ic: 'terminal', label: t('info_software'), main: e.software });
  return out;
}

/** The facts with their icons, a column or more (the viewer). */
export function detailsList(it, o = {}) {
  return h('div.ilist', facts(it, o).map((f) => h('div.irow' + (f.node?.classList?.contains('minimap') ? '.imap' : ''), icon(f.ic), h('div', f.main ? h('b', f.main) : h('small.ilabel', f.label), f.sub ? h('small', f.sub) : null, f.node || null))),
    h('div.irow', icon('list'), h('div', btn(t('all_details'), { size: 'sm', appearance: 'outline', onclick: () => allDetails(it) }))));
}
/** The facts as label and value (the panel of details, as in SavDrive). */
export function detailsRows(it, o = {}) {
  return h('dl.irows', facts(it, o).map((f) => h('div.drow', h('dt', f.label), h('dd', f.main ? h('span', f.main) : null, f.sub ? h('small', f.sub) : null, f.node || null))));
}

/** Every field written in the file (photos.exif), by section, with a search. */
export async function allDetails(it) {
  const body = h('div.alld', h('sav-skeleton', { style: 'height:12rem' }));
  dialog({ title: t('all_details'), width: '40rem', body, actions: [{ label: t('close') }] });
  let rows = [];
  try { rows = (await api('photos.exif', undefined, { id: it.id })).rows; } catch { body.replaceChildren(h('p.muted', t('err_load'))); return; }
  if (!rows.length) { body.replaceChildren(empty('help-circle', t('no_exif'), t('no_exif_t'))); return; }
  const find = h('sav-input', { type: 'search', size: 'sm', placeholder: t('search'), clearable: true, 'aria-label': t('search') }, icon('search', { slot: 'prefix' }));
  const list = h('div.alist');
  const draw = () => {
    const q = String(find.value || '').trim().toLowerCase(), secs = new Map();
    for (const [s, k, v] of rows) if (!q || k.toLowerCase().includes(q) || v.toLowerCase().includes(q)) { if (!secs.has(s)) secs.set(s, []); secs.get(s).push([k, v]); }
    list.replaceChildren(...[...secs].map(([s, l]) => h('section', h('h4', s), h('dl', l.map(([k, v]) => h('div', h('dt', k), h('dd', v)))))));
    if (!secs.size) list.append(h('p.muted', t('no_results')));
  };
  find.addEventListener('input', draw);
  body.replaceChildren(find, list);
  draw();
}

/** Many chosen together: how many, how large, from when to when, which kinds, how many with a place. */
export function selectionRows(list) {
  const photos = list.filter((x) => !x.video).length, ts = list.map((x) => x.t).filter(Boolean).sort(), kinds = new Map();
  for (const x of list) { const k = typeLabel(x) || '—'; kinds.set(k, (kinds.get(k) || 0) + 1); }
  const row = (label, v) => (v ? h('div.drow', h('dt', label), h('dd', v)) : null);
  return h('dl.irows', row(t('size'), bytes(list.reduce((a, x) => a + (x.size || 0), 0))), row(t('photos'), photos ? String(photos) : ''), row(t('videos'), list.length - photos ? String(list.length - photos) : ''),
    row(t('info_when'), ts.length ? (ts[0].slice(0, 10) === ts[ts.length - 1].slice(0, 10) ? takenLabel(ts[0].slice(0, 10)) : `${takenLabel(ts[0].slice(0, 10))} – ${takenLabel(ts[ts.length - 1].slice(0, 10))}`) : ''),
    row(t('info_kinds'), [...kinds].map(([k, n]) => `${k} ${n}`).join(' · ')), row(t('info_located'), String(list.filter((x) => x.geo).length)));
}

/**
 * The kinds of one photo changed by hand (People and Animals come from the faces and the animals found, so they are not
 * here): each kind on or off, kept when the photo is looked at again. done(): something changed.
 */
async function kindsDialog(it, done) {
  const { CAT_KINDS, CAT_ICONS } = await import('./cats.js');
  const kinds = CAT_KINDS.filter((k) => k !== 'people' && k !== 'animals');
  const had = new Set(it.cats || []);
  const boxes = kinds.map((k) => [k, h('sav-checkbox', { checked: had.has(k) || null }, h('span.kcheck', icon(CAT_ICONS[k] || 'shapes'), t('cat_' + k)))]);
  dialog({
    title: t('cats_change_t'), width: '24rem',
    body: [h('p.muted.small', t('cats_change_text')), h('div.kchecks', boxes.map(([, b]) => b))],
    actions: [{ label: t('cancel') }, { label: t('save'), primary: true, run: async () => {
      const changed = boxes.filter(([k, b]) => !!b.checked !== had.has(k));
      let learnt = 0;
      for (const [k, b] of changed) learnt += (await api('photos.cats.hand', { ids: [it.id], kind: k, on: !!b.checked })).learnt || 0;
      if (changed.length) { toast(t('cats_changed') + learntText({ learnt }), 'success'); done?.(); }
    } }],
  });
}

