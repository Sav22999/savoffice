/**
 * SavOffice — the cover of a video: one of its frames as a small JPEG, for the cards of SavDrive and SavPhotos, so a card
 * never loads the video itself (only the dialog that plays it does). The frame is taken a tenth of the way in (at most at
 * 10 s), past the dark or blank first frames. From a file on this device (an upload: nothing travels) or from an address
 * (a video opened without a cover: the browser asks only the part it needs to show that frame).
 *
 *   import { videoCover } from '../../assets/savoffice/cover.js';
 *   const blob = await videoCover(fileOrUrl);   // a JPEG Blob of at most 480 px, or null when the browser cannot read it
 */
export async function videoCover(src, { side = 480, wait = 15000 } = {}) {
  const v = document.createElement('video');
  const own = typeof src !== 'string' ? URL.createObjectURL(src) : null;
  v.muted = true;
  v.playsInline = true;
  v.preload = 'metadata';
  v.crossOrigin = 'use-credentials';
  try {
    v.src = own || src;
    await event(v, 'loadedmetadata', wait);
    const d = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 0;
    v.currentTime = d ? Math.min(10, d / 10) : 0.1;
    await event(v, 'seeked', wait);
    if (!v.videoWidth || !v.videoHeight) return null;
    const k = Math.min(1, side / Math.max(v.videoWidth, v.videoHeight));
    const c = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(v.videoWidth * k)), height: Math.max(1, Math.round(v.videoHeight * k)) });
    c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
    return await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.8));
  } catch {
    return null;
  } finally {
    v.removeAttribute('src');
    v.load();
    if (own) URL.revokeObjectURL(own);
  }
}

const event = (el, name, ms) => new Promise((ok, no) => {
  const t = setTimeout(() => no(new Error('timeout')), ms);
  el.addEventListener(name, () => { clearTimeout(t); ok(); }, { once: true });
  el.addEventListener('error', () => { clearTimeout(t); no(new Error('video')); }, { once: true });
});
