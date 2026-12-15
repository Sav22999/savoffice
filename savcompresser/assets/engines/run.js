/**
 * SavCompresser — one compression: which engine makes the file smaller.
 *
 *   compress(file, fmt, level, hooks) → {blob, ext} | {same: reason}
 *       hooks: onProgress(0…1), onStage('engine' | 'reading' | 'converting'), onLoad(received, total) while the engine of
 *       videos and sounds downloads, signal (AbortSignal)
 *       same: nothing to do at this level ('no_lossless': no lossless optimisation for this format; 'unreadable')
 *   cancel()   stops what runs (videos and sounds: the worker of ffmpeg is closed)
 * Whether the result is really smaller is decided by runner.js, which keeps the original otherwise.
 */
import { FORMATS } from '../formats.js';

export async function compress(file, fmt, level, hooks = {}) {
  const f = FORMATS[fmt];
  if (!f) throw Object.assign(new Error('no_route'), { code: 'no_route' });
  if (f.engine === 'pdf') return (await import('./pdf.js')).compressPdf(file, level, hooks);
  if (f.engine === 'zip') return (await import('./office.js')).compressZip(file, fmt, level, hooks);
  if (f.engine === 'image') {
    hooks.onStage?.('converting');
    const r = await (await import('./image.js')).compressImage(file, fmt, level);
    hooks.onProgress?.(1);
    return r;
  }
  return (await import('./media.js')).compressMedia(file, fmt, f.engine, level, hooks);
}

export async function cancel() {
  (await import('./media.js')).cancelMedia();
}
