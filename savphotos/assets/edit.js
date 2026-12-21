/**
 * Editing a photo or a video, in this browser, with the editors of SavOffice (the same as in SavDrive):
 *   a photo  ../../assets/savoffice/photoedit.js: light and colours, filters, crop, rotate, straighten, drawing and words
 *   a video  ../../assets/savoffice/videoedit.js: the beginning and the end cut off, the volume, the light
 * Nothing leaves the device until it is saved: as a copy next to the original (the default), or over the original (asked
 * first: what it was cannot be brought back). SavPhotos gives the file and keeps the result, with its date, its size and
 * its small picture, as an upload does.
 *   canEdit(x): whether this photo or video can be edited here (not a GIF, a RAW, a HEIC or a TIFF).
 *   editPhoto(x, {saved}): the editor; saved({id, replaced}) once it is saved.
 */
import { errText } from './ui.js';
import { keepVersions } from './account.js';
import { S, api, fileUrl, request, toBase64, upload, uploadOne } from './store.js';
import { canDecode } from '../../assets/savoffice/decode.js';

// only what the browser itself reads and writes back: not HEIC, TIFF, RAW or GIF
const EDITABLE = /^image\/(jpeg|png|webp|avif|bmp)$/;
export const canEdit = (x) => !!x && (x.video ? /^video\//.test(x.mime || '') : x.fmt !== 'raw' && EDITABLE.test(x.mime || '') && !canDecode(x.mime, x.name));

export async function editPhoto(x, { saved } = {}) {
  const open = (signal) => request(fileUrl(x.id, true), { credentials: 'same-origin', cache: 'no-store', signal: signal || undefined });
  const save = (r) => keep(x, r, saved);
  if (x.video) return (await import('../../assets/savoffice/videoedit.js')).editVideo({ name: x.name, mime: x.mime, size: x.size || 0, src: fileUrl(x.id, true), open, save, errText, version: keepOn() });
  return (await import('../../assets/savoffice/photoedit.js')).editImage({ name: x.name, mime: x.mime, open, save, errText, version: keepOn() });
}

/** How the switch «Keep what it had as a version» starts when the original is replaced (Settings › Photos, or SavDrive: one setting). */
const keepOn = () => ({ on: keepVersions() });
/** The edited file into SavDrive: over the original, or next to it; then what SavPhotos knows of it (date, size, small picture). */
async function keep(x, r, saved) {
  const it = (await api('photos.item', undefined, { id: x.id }).catch(() => null))?.item;
  const meta = { taken: it?.taken || x.t || null, src: it?.takenFrom === 'meta' ? 'meta' : it?.taken ? 'meta' : null, w: r.width || undefined, h: r.height || undefined, ...(x.video && r.duration ? { d: Math.round(r.duration) } : {}) };
  const thumb = x.video ? r.cover : await r.thumb(480).catch(() => null);
  const file = new File([r.blob], r.name, { type: r.blob.type, lastModified: Date.now() });
  const sent = { signal: r.signal, onProgress: (n) => r.onProgress?.(n, file.size) };
  const added = async (id) => (await api('photos.added', { id, ...meta, thumb: thumb ? await toBase64(thumb) : null }).catch(() => null))?.photo;
  let id;
  if (r.replace) {
    // over the original: its name, folder, albums and star stay
    const u = await upload(file, null, { ...sent, replace: x.id, version: r.version, base: r.base }); // refused when changed meanwhile: the editor asks
    id = u.item?.id || x.id;
    await added(id);
  } else {
    const folder = it?.folder || null;
    let u = null;
    if (file.size <= (S.photos?.oneShot || 0)) u = await uploadOne(file, folder, meta, thumb, r.signal || null).catch((e) => { if (e.code !== 'too_big') throw e; return null; });
    if (!u) { u = await upload(file, folder, sent); u.photo = await added(u.item.id); }
    id = u.item.id;
    if (u.photo) dispatchEvent(new CustomEvent('savphotos-photo', { detail: { photo: u.photo } }));
  }
  // its faces, animals and kind looked at again (the pixels changed)
  if (!x.video) for (const [m, f] of [['./faces.js', 'kickFaces'], ['./animals.js', 'kickAnimals'], ['./cats.js', 'kickCats']]) import(m).then((x2) => x2[f]()).catch(() => {});
  saved?.({ id, replaced: r.replace });
}
