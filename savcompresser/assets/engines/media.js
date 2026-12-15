/**
 * SavCompresser — videos, sounds and animated GIFs, with ffmpeg.wasm (FFmpeg 0.12.10 for the browser, single thread, in a
 * Web Worker; GPL-2.0-or-later). The engine is not copied here: it is the one SavConverter vendors
 * (../../../savconverter/vendor/ffmpeg/, with its licences), and its 32 MB are kept in the same Cache Storage
 * (savconverter-ffmpeg-<version>), so a browser that has it for one app has it for both.
 *
 *   engineReady()                    whether the engine is already kept in this browser
 *   prepare(onLoad)                  loads it once (downloaded the first time, onLoad(received, total))
 *   compressMedia(file, fmt, kind, level, {onProgress, onStage, onLoad, signal}) → {blob, ext} | {same: reason}
 *   encodeWebp(pngBlob, quality)     a WebP where the canvas cannot write one (Safari)
 *   cancelMedia()                    stops what runs (the engine is loaded again next time)
 *
 * The levels (the same names for every kind of file):
 *   video  original: the streams copied as they are into the same container, without metadata, subtitles or extra
 *                    tracks (nothing is encoded again) · high: H.264 CRF 23, same size, AAC 160 kbps ·
 *                    medium: CRF 28, at most 1080p, AAC 128 kbps · low: CRF 33, at most 720p, AAC 96 kbps
 *          MP4, M4V, MOV and MKV keep their container; WebM stays WebM (VP8 + Opus); the others become MP4.
 *   audio  original: lossy sounds copied without tags and cover art; WAV, AIFF, FLAC and CAF become FLAC at the highest
 *                    compression (lossless) · high / medium / low: 192 / 128 / 64 kbps (Opus 128 / 96 / 48) in the
 *                    same format (MP3, M4A/AAC, Ogg Vorbis, Opus); the lossless ones and the others become MP3.
 *   gif    original: no lossless optimisation here (the file stays) · high: 256 colours · medium: 128 colours, at most
 *                    720 px wide, 15 frames a second · low: 64 colours, 480 px, 10 frames a second
 * The input is mounted read-only (WORKERFS), never copied into the memory of the engine.
 */

const VERSION = '0.12.10';
const BASE = new URL('../../../savconverter/vendor/ffmpeg/', import.meta.url);
const CORE = new URL('ffmpeg-core.js', BASE).href, WASM = new URL('ffmpeg-core.wasm', BASE).href;
export const ENGINE_CACHE = 'savconverter-ffmpeg-' + VERSION; // shared with SavConverter
export const ENGINE_LICENCE = new URL('LICENSE-ffmpeg-core.txt', BASE).href;
const WASM_SIZE = 32232419;

let ff = null, loading = null, wasmUrl = null, logs = [], running = null, uses = 0;
const err = (code, msg) => Object.assign(new Error(msg || code), { code });
const aborted = () => Object.assign(new Error('cancelled'), { code: 'cancelled', silent: true });

export async function engineReady() {
  try { return !!(await (await caches.open(ENGINE_CACHE)).match(WASM)); } catch { return false; }
}

async function wasmBlob(onLoad) {
  let cache = null;
  try { cache = await caches.open(ENGINE_CACHE); } catch { /* private mode: downloaded every time */ }
  const kept = cache && (await cache.match(WASM));
  if (kept) { onLoad?.(1, 1); return kept.blob(); }
  const res = await fetch(WASM, { cache: 'force-cache' });
  if (!res.ok) throw err('engine_missing');
  const total = +res.headers.get('Content-Length') || WASM_SIZE, reader = res.body?.getReader();
  let blob;
  if (!reader) blob = await res.blob();
  else {
    const parts = [];
    let got = 0;
    for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; onLoad?.(got, Math.max(total, got)); }
    blob = new Blob(parts, { type: 'application/wasm' });
  }
  if (cache) cache.put(WASM, new Response(blob, { headers: { 'Content-Type': 'application/wasm' } })).catch(() => {});
  return blob;
}

export function prepare(onLoad) {
  if (ff?.loaded) return Promise.resolve(ff);
  if (loading) return loading;
  loading = (async () => {
    const { FFmpeg } = await import(new URL('index.js', BASE).href);
    if (!wasmUrl) wasmUrl = URL.createObjectURL(await wasmBlob(onLoad));
    const x = new FFmpeg();
    x.on('log', ({ message }) => { logs.push(message); if (logs.length > 400) logs.splice(0, 200); running?.(message); });
    await x.load({ coreURL: CORE, wasmURL: wasmUrl });
    ff = x;
    return ff;
  })();
  loading.catch(() => {}).finally(() => { loading = null; });
  return loading;
}

export function cancelMedia() {
  if (!ff) return;
  try { ff.terminate(); } catch { /* gone */ }
  ff = null;
  uses = 0;
}

const secs = (s) => { const m = /(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(s); return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] : null; };

/** What ffmpeg says of a file when it opens it: codecs, duration, size, frames a second, bit rate of the sound. */
async function probe(x, path) {
  logs = [];
  await x.exec(['-hide_banner', '-i', path]).catch(() => {});
  const text = logs.join('\n'), vline = /Stream #\S+.*?Video: (.*)/.exec(text)?.[1] || '', aline = /Stream #\S+.*?Audio: (.*)/.exec(text)?.[1] || '';
  const size = /, (\d{2,5})x(\d{2,5})/.exec(vline);
  return {
    v: /^(\w+)/.exec(vline)?.[1] || null, a: /^(\w+)/.exec(aline)?.[1] || null,
    dur: secs(/Duration: (\d+:\d+:\d+(?:\.\d+)?)/.exec(text)?.[1] || ''),
    w: size ? +size[1] : 0, h: size ? +size[2] : 0, fps: +(/([\d.]+) fps/.exec(vline)?.[1] || 0),
    ab: +(/(\d+) kb\/s/.exec(aline)?.[1] || 0),
  };
}

const VIDEO = { high: { crf: 23, maxH: 0, ab: 160, vp8: [10, '4M'], opus: 128 }, medium: { crf: 28, maxH: 1080, ab: 128, vp8: [20, '2M'], opus: 96 }, low: { crf: 33, maxH: 720, ab: 96, vp8: [32, '1M'], opus: 64 } };
const AUDIO = { high: 192, medium: 128, low: 64 };
const OPUS = { high: 128, medium: 96, low: 48 };
const GIF = { high: { colours: 256, w: 0, fps: 0 }, medium: { colours: 128, w: 720, fps: 15 }, low: { colours: 64, w: 480, fps: 10 } };
/** What a video becomes: its own container when H.264 fits in it, WebM stays WebM, the rest MP4. */
export const videoOut = (fmt) => (['mp4', 'mov', 'mkv', 'webm'].includes(fmt) ? fmt : 'mp4');
const LOSSLESS_AUDIO = ['wav', 'aiff', 'flac', 'caf'];
/** What a sound becomes at a level. */
export function audioOut(fmt, level) {
  if (level === 'original') return LOSSLESS_AUDIO.includes(fmt) ? 'flac' : fmt;
  if (['mp3', 'ogg', 'opus'].includes(fmt)) return fmt;
  if (fmt === 'm4a' || fmt === 'aac') return fmt;
  if (fmt === 'weba') return 'opus';
  return 'mp3';
}

/** The arguments of ffmpeg for one compression (IN the file, OUT the result), or null when this level has nothing to do. */
function argsFor(kind, fmt, level, info, IN, OUT, out) {
  const clean = ['-map_metadata', '-1', '-map_chapters', '-1', '-fflags', '+bitexact'];
  if (kind === 'gif') {
    if (level === 'original') return null;
    const G = GIF[level] || GIF.medium;
    const f = [G.fps && info.fps > G.fps ? `fps=${G.fps}` : '', G.w ? `scale='min(${G.w},iw)':-2:flags=lanczos` : ''].filter(Boolean).join(',');
    return ['-i', IN, '-filter_complex', `${f ? f + ',' : ''}split[a][b];[a]palettegen=max_colors=${G.colours}:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`, '-loop', '0', OUT];
  }
  if (kind === 'audio') {
    const a = ['-i', IN, '-vn', '-sn', '-dn', '-map', '0:a:0', ...clean];
    if (level === 'original') return out === 'flac' ? [...a, '-c:a', 'flac', '-compression_level', '12', OUT] : [...a, '-c:a', 'copy', ...(out === 'mp3' ? ['-write_xing', '1', '-id3v2_version', '0'] : []), OUT];
    const kb = AUDIO[level] || 128;
    if (out === 'mp3') return [...a, '-c:a', 'libmp3lame', '-b:a', kb + 'k', '-id3v2_version', '0', OUT];
    if (out === 'm4a') return [...a, '-c:a', 'aac', '-b:a', kb + 'k', '-movflags', '+faststart', OUT];
    if (out === 'aac') return [...a, '-c:a', 'aac', '-b:a', kb + 'k', '-f', 'adts', OUT];
    if (out === 'ogg') return [...a, '-c:a', 'libvorbis', '-b:a', kb + 'k', OUT];
    if (out === 'opus') return [...a, '-c:a', 'libopus', '-b:a', (OPUS[level] || 96) + 'k', OUT];
    throw err('no_route');
  }
  // video
  const fast = out === 'mp4' || out === 'mov' ? ['-movflags', '+faststart'] : [];
  if (level === 'original') return ['-i', IN, '-map', '0:v:0', '-map', '0:a?', '-c', 'copy', '-sn', '-dn', ...clean, ...fast, OUT];
  const V = VIDEO[level] || VIDEO.medium;
  const scale = V.maxH && info.h > V.maxH && info.h <= info.w ? `scale=-2:${V.maxH}` : V.maxH && info.w > V.maxH && info.w < info.h ? `scale=${V.maxH}:-2` : 'scale=trunc(iw/2)*2:trunc(ih/2)*2';
  const map = ['-map', '0:v:0', '-map', '0:a:0?', '-sn', '-dn'];
  if (out === 'webm') return ['-i', IN, ...map, '-c:v', 'libvpx', '-deadline', 'realtime', '-cpu-used', '8', '-crf', String(V.vp8[0]), '-b:v', V.vp8[1], '-vf', scale, '-c:a', 'libopus', '-b:a', V.opus + 'k', ...clean, OUT];
  return ['-i', IN, ...map, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', String(V.crf), '-pix_fmt', 'yuv420p', '-vf', scale, '-c:a', 'aac', '-b:a', (info.ab && info.ab < V.ab ? Math.max(64, info.ab) : V.ab) + 'k', ...clean, ...fast, OUT];
}

/**
 * kind: video | audio | gif. Returns {blob, ext}, or {same: reason} when this level has nothing to do for the file.
 * The memory of the engine only grows: after many files a large video can find it full and the engine breaks (an error
 * without a code). Then a fresh engine takes the file once more; a video encoded again always starts on a fresh one.
 */
export async function compressMedia(file, fmt, kind, level, hooks = {}) {
  if (kind === 'video' && level !== 'original' && uses > 0) cancelMedia();
  try { return await once(file, fmt, kind, level, hooks); } catch (e) {
    if (e?.code || hooks.signal?.aborted) throw e;
    cancelMedia();
    try { return await once(file, fmt, kind, level, hooks); } catch (e2) {
      if (e2?.code) throw e2;
      cancelMedia();
      throw err('convert_failed', String(e2?.message || e2));
    }
  }
}

async function once(file, fmt, kind, level, { onProgress, onStage, onLoad, signal } = {}) {
  const out = kind === 'gif' ? 'gif' : kind === 'audio' ? audioOut(fmt, level) : videoOut(fmt);
  if (kind === 'gif' && level === 'original') return { same: 'no_lossless' };
  onStage?.('engine');
  const x = await prepare(onLoad);
  uses++;
  if (signal?.aborted) throw aborted();
  const id = Math.random().toString(36).slice(2, 8), dir = '/in' + id, inName = 'input.' + (fmt || 'bin'), IN = `${dir}/${inName}`, OUT = `/out-${id}.${out}`;
  await x.createDir(dir);
  await x.mount('WORKERFS', { files: [new File([file], inName, { type: file.type })] }, dir);
  const stop = () => cancelMedia();
  signal?.addEventListener('abort', stop, { once: true });
  try {
    onStage?.('reading');
    const info = await probe(x, IN);
    if (kind === 'video' && !info.v) throw err('no_video');
    if (kind === 'audio' && !info.a) throw err('no_audio');
    const args = argsFor(kind, fmt, level, info, IN, OUT, out);
    if (!args) return { same: 'no_lossless' };
    onStage?.('converting');
    logs = [];
    const dur = info.dur || 0;
    running = (m) => { const tm = /time=(\d+:\d+:\d+(?:\.\d+)?)/.exec(m); if (tm && dur) onProgress?.(Math.max(0, Math.min(0.999, secs(tm[1]) / dur))); };
    const pr = ({ progress }) => { if (!dur && progress > 0 && progress <= 1) onProgress?.(progress); };
    x.on('progress', pr);
    let ret;
    try { ret = await x.exec(args); } finally { x.off('progress', pr); running = null; }
    if (signal?.aborted) throw aborted();
    if (ret !== 0) {
      // the streams could not be copied into the same container (rare codecs): nothing is gained without encoding again
      if (level === 'original') return { same: 'no_lossless' };
      throw err('convert_failed', logs.slice(-6).join('\n'));
    }
    const data = await x.readFile(OUT);
    await x.deleteFile(OUT).catch(() => {});
    onProgress?.(1);
    return { blob: new Blob([data], { type: MIME_OUT[out] || 'application/octet-stream' }), ext: out };
  } catch (e) {
    if (signal?.aborted || !ff) throw aborted();
    throw e;
  } finally {
    signal?.removeEventListener('abort', stop);
    if (ff === x) { await x.unmount(dir).catch(() => {}); await x.deleteDir(dir).catch(() => {}); }
  }
}

const MIME_OUT = { mp4: 'video/mp4', mov: 'video/quicktime', mkv: 'video/x-matroska', webm: 'video/webm', gif: 'image/gif', mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg', opus: 'audio/ogg', flac: 'audio/flac', webp: 'image/webp' };

/** A WebP from a PNG, where the canvas cannot write WebP (Safari). quality: 0…1. */
export async function encodeWebp(pngBlob, quality = 0.8) {
  const x = await prepare(), id = Math.random().toString(36).slice(2, 8), dir = '/img' + id, OUT = `/img-${id}.webp`;
  await x.createDir(dir);
  await x.mount('WORKERFS', { files: [new File([pngBlob], 'in.png', { type: 'image/png' })] }, dir);
  try {
    if ((await x.exec(['-i', `${dir}/in.png`, '-c:v', 'libwebp', '-quality', String(Math.round(quality * 100)), OUT])) !== 0) throw err('encode');
    const data = await x.readFile(OUT);
    await x.deleteFile(OUT).catch(() => {});
    return new Blob([data], { type: 'image/webp' });
  } finally { await x.unmount(dir).catch(() => {}); await x.deleteDir(dir).catch(() => {}); }
}
