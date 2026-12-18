/**
 * SavConverter — videos and sounds, with ffmpeg.wasm (vendor/ffmpeg/: FFmpeg 0.12.10 for the browser, single thread, in a
 * Web Worker; GPL-2.0-or-later, see vendor/ffmpeg/LICENSE-ffmpeg-core.txt).
 *
 *   engineReady()                 whether the engine (32 MB) is already kept in this browser
 *   prepare(onLoad)               loads it once: from the cache of the browser (Cache Storage), or downloaded with its
 *                                 progress (onLoad(received, total)); kept for the next time, offline too
 *   convertMedia(file, from, to, opt, {onProgress, signal, onStage}) → {blob, ext, count?}
 *       opt: quality (fast | balanced | small), height (0 = as it is, 1080, 720, 480), audioRate (kbps), fps (gif, webp),
 *            start, length (seconds: the part of a video that becomes a GIF or an animated WebP; length 0 = to the end),
 *            frames (video → png | jpg: 'every' = one picture every `every` seconds, a ZIP; 'one' = the picture at `at`),
 *            bg (audio → video: wave | picture | colour), picture (a File, for bg = picture), colour ('#0b7d47'),
 *            compat (true: always encoded again; false: the streams copied as they are when the new container takes them)
 *       a video also gives its first subtitles (srt, vtt, ass) when it has some written as text
 *   slideshow(pictures, to, opt, hooks) → {blob, ext}   pictures [{file, from}] one after the other: mp4 | webm (a video),
 *                                 gif | webp (animated); opt.secs a picture, opt.height, opt.colour (around the pictures)
 *   animatedToVideo(file, from, to, opt, hooks)  an animated WebP (its frames read by the browser, ImageDecoder) → mp4 |
 *                                 webm | gif
 *   imageViaFfmpeg(file, to)      a picture the canvas cannot write (TIFF, GIF), through ffmpeg
 *   cancelMedia()                 stops the conversion that is running (the engine is loaded again next time)
 *
 * The file is never copied into the memory of the engine: it is mounted read-only (WORKERFS), so long videos fit. A video
 * or a sound is written straight into the private storage of the site (OPFS, a folder of the engine's worker mounted as
 * 'OPFS': vendor/ffmpeg/worker.js), so a result of several gigabytes never has to fit in memory: it comes back as a File
 * of that storage, kept until the page lets it go (forgetResult) or is closed (then the next conversion, in any page,
 * deletes it: sweep). Where that
 * storage cannot be written (old browsers, private windows) the result lives in the memory of the engine until it is
 * read back: then a copy of streams bigger than MEM_MAX is refused at once, and running out of memory is said in words.
 *
 *   forgetResult(blob)            a result the page no longer shows: its file in the storage of the site goes (later,
 *                                 so that a download still going on can end)
 */

const VERSION = '0.12.10';
const BASE = new URL('../../vendor/ffmpeg/', import.meta.url);
const CORE = new URL('ffmpeg-core.js', BASE).href, WASM = new URL('ffmpeg-core.wasm', BASE).href;
const CACHE = 'savconverter-ffmpeg-' + VERSION;
const WASM_SIZE = 32232419; // when the server does not say it (Content-Length): the progress still moves

let ff = null, loading = null, wasmUrl = null, logs = [], running = null;

// ------------------------------------------------------------------ the results, on the disk
const RESULTS = 'savconverter-results', DAY = 86400000, MB = 1048576;
/** The most the memory of the engine is asked to hold (a result read back is copied twice more on its way to the page). */
const MEM_MAX = 1500 * MB;
/** Above this, an MP4 or MOV keeps its index at the end: moving it to the beginning reads and writes the whole file again. */
const FASTSTART_MAX = 1000 * MB;
const err = (code) => Object.assign(new Error(code), { code });
let resultsDir = null;
const mine = new Map(), names = new WeakMap(); // mine: name → lets go of its lock
const LOCK = 'savconverter-result:';
/** The folder of the results in the private storage of the site (null where there is none). */
function results() {
  if (!resultsDir) resultsDir = (async () => {
    try { return navigator.storage?.getDirectory ? await (await navigator.storage.getDirectory()).getDirectoryHandle(RESULTS, { create: true }) : null; } catch { return null; }
  })();
  return resultsDir;
}
/**
 * What no open page uses any more goes: each page holds a lock (Web Locks) on each result it keeps, which the browser
 * lets go when the page closes, so a page closed all at once leaves nothing behind for long. Without Web Locks: what is
 * older than a day.
 */
async function sweep(dir) {
  let held = null;
  try { held = new Set(((await navigator.locks?.query())?.held || []).map((l) => l.name)); } catch { /* none */ }
  try {
    for await (const name of dir.keys()) {
      if (mine.has(name)) continue;
      if (held ? !held.has(LOCK + name) : !(Date.now() - parseInt(name, 10) < DAY)) await dir.removeEntry(name).catch(() => {});
    }
  } catch { /* the folder is read again next time */ }
}
/** This page keeps that result: a lock tells the other pages (resolved once it is held). */
function hold(name) {
  if (!navigator.locks) { mine.set(name, () => {}); return Promise.resolve(); }
  return new Promise((ok) => {
    navigator.locks.request(LOCK + name, () => new Promise((free) => { mine.set(name, free); ok(); })).catch(() => { if (!mine.has(name)) mine.set(name, () => {}); ok(); });
  });
}
/** A result's file goes (once more a moment later when the engine that wrote it, just stopped, still holds it). */
const unlinkResult = (name) => {
  mine.get(name)?.();
  mine.delete(name);
  results().then((dir) => dir?.removeEntry(name).catch(() => new Promise((r) => setTimeout(r, 3000)).then(() => dir.removeEntry(name)))).catch(() => {});
};
export function forgetResult(blob) {
  const name = blob && names.get(blob);
  if (!name) return;
  names.delete(blob);
  setTimeout(() => unlinkResult(name), 10 * 60000);
}
// the page closed: its results are of no use to anybody (what cannot go now goes with the next page, after a day)
addEventListener('pagehide', (e) => { if (!e.persisted) for (const name of [...mine.keys()]) unlinkResult(name); });

/**
 * Where ffmpeg writes the result: a file of the private storage of the site (mounted in the engine), or the memory of the
 * engine. expect: about how big it will be, when it is known (the streams copied as they are); 0 when it is not.
 * The free space is not asked first: some browsers tell a made-up quota (Brave: about 2 GB); a disk really full stops
 * the writing with QuotaExceededError, said as no_space.
 */
async function place(x, id, ext, expect) {
  const dir = await results();
  if (dir) {
    await sweep(dir);
    const name = `${Date.now()}-${id}.${ext}`, mnt = '/res' + id;
    await hold(name);
    try {
      await x.createDir(mnt);
      await x.mount('OPFS', { dir: RESULTS, files: [{ name: 'out.' + ext, as: name }] }, mnt);
      return { path: `${mnt}/out.${ext}`, mnt, name, dir };
    } catch {
      // this browser cannot write there from the engine (no synchronous handles): the memory of the engine
      await x.deleteDir(mnt).catch(() => {});
      unlinkResult(name);
    }
  }
  if (expect > MEM_MAX) throw err('too_big_memory');
  return { path: `/out-${id}.${ext}` };
}
/** The result written by ffmpeg, as a Blob of the right type (a File of the disk when it went there). */
async function takeResult(x, out, mime) {
  if (!out.mnt) {
    const data = await x.readFile(out.path);
    await x.deleteFile(out.path).catch(() => {});
    return new Blob([data], { type: mime });
  }
  await x.unmount(out.mnt);
  await x.deleteDir(out.mnt).catch(() => {});
  out.mnt = null;
  const file = await (await out.dir.getFileHandle(out.name)).getFile();
  const blob = new Blob([file], { type: mime });
  names.set(blob, out.name);
  return blob;
}
/** A result that will not be given (failed, stopped): its file goes now. */
async function dropResult(x, out) {
  if (!out) return;
  if (out.mnt && ff === x) { await x.unmount(out.mnt).catch(() => {}); await x.deleteDir(out.mnt).catch(() => {}); }
  if (out.name) unlinkResult(out.name);
}
/** What the worker says when the disk or the memory is full, as a code the page can say in words. */
function limitOf(e) {
  const msg = String(e?.message || e || '');
  if (/QuotaExceeded|quota|no space/i.test(msg)) return 'no_space';
  if (/allocation failed|out of memory|Array buffer|Invalid typed array length|RangeError/i.test(msg)) return 'too_big_memory';
  return null;
}

export async function engineReady() {
  try { return !!(await (await caches.open(CACHE)).match(WASM)); } catch { return false; }
}

/** The bytes of the engine: kept in Cache Storage after the first time (it is 32 MB: never twice). */
async function wasmBlob(onLoad) {
  let cache = null;
  try { cache = await caches.open(CACHE); } catch { /* private mode: downloaded every time */ }
  const kept = cache && (await cache.match(WASM));
  if (kept) { onLoad?.(1, 1); return kept.blob(); }
  const res = await fetch(WASM, { cache: 'force-cache' });
  if (!res.ok) throw Object.assign(new Error('engine'), { code: 'engine_missing' });
  const total = +res.headers.get('Content-Length') || WASM_SIZE, reader = res.body?.getReader();
  let blob;
  if (!reader) blob = await res.blob();
  else {
    const parts = [];
    let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value);
      got += value.length;
      onLoad?.(got, Math.max(total, got));
    }
    blob = new Blob(parts, { type: 'application/wasm' });
  }
  if (cache) cache.put(WASM, new Response(blob, { headers: { 'Content-Type': 'application/wasm' } })).catch(() => {});
  // the old versions of the engine go
  try { for (const k of await caches.keys()) if (k.startsWith('savconverter-ffmpeg-') && k !== CACHE) caches.delete(k); } catch { /* nothing */ }
  return blob;
}

/** The engine, loaded once (onLoad: the download of its 32 MB the first time). */
export function prepare(onLoad) {
  if (ff?.loaded) return Promise.resolve(ff);
  if (loading) return loading;
  loading = (async () => {
    const { FFmpeg } = await import('../../vendor/ffmpeg/index.js');
    if (!wasmUrl) wasmUrl = URL.createObjectURL(await wasmBlob(onLoad));
    const x = new FFmpeg();
    x.on('log', ({ message }) => { logs.push(message); if (logs.length > 400) logs.splice(0, 200); running?.log?.(message); });
    await x.load({ coreURL: CORE, wasmURL: wasmUrl });
    ff = x;
    return ff;
  })();
  loading.catch(() => {}).finally(() => { loading = null; });
  return loading;
}

/** Stops what runs now: the worker is closed (a new one starts with the next conversion, from the kept engine). */
export function cancelMedia() {
  if (!ff) return;
  try { ff.terminate(); } catch { /* gone */ }
  ff = null;
  running?.cancel?.();
}

/** The engine broke inside (WebAssembly traps: memory, signatures…): it is dropped, the next conversion gets a new one. */
const crashed = (e) => ((e instanceof Error && !e.code) || typeof e === 'string') && /RuntimeError|memory access|signature mismatch|unreachable|out of bounds/i.test(String(e));
function drop(x) { if (x && ff === x) { try { x.terminate(); } catch { /* gone */ } ff = null; } }
const broken = (e) => Object.assign(new Error(String(e?.message || e)), { code: 'engine_crash' });
/** Runs fn once more, with a new engine, when the first one broke inside. */
async function again(fn) {
  try { return await fn(); } catch (e) { if (e?.code !== 'engine_crash') throw e; return fn(); }
}
/** A new engine for what is known to need a clean one (the encoder of animated WebP keeps state between runs). */
async function renew(onLoad) { drop(ff); return prepare(onLoad); }

const secs = (s) => { const m = /(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(s); return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] : null; };
const even = 'scale=trunc(iw/2)*2:trunc(ih/2)*2';
const fit = (hgt) => (hgt ? `scale=-2:'min(${hgt},ih)'` : even);
const PRESET = { fast: ['ultrafast', 26], balanced: ['veryfast', 23], small: ['medium', 28] };
const COPY_OK = { mp4: ['h264', 'hevc', 'aac', 'mp3', 'av1', 'opus', 'alac', 'flac'], mov: ['h264', 'hevc', 'aac', 'mp3', 'prores', 'alac', 'pcm_s16le', 'pcm_s24le'], mkv: ['h264', 'hevc', 'vp8', 'vp9', 'av1', 'aac', 'mp3', 'opus', 'vorbis', 'flac', 'ac3', 'pcm_s16le'], webm: ['vp8', 'vp9', 'av1', 'opus', 'vorbis'] };

/** The codecs of a file, read from what ffmpeg says when it opens it (-i alone). */
async function probe(x, path) {
  logs = [];
  await x.exec(['-hide_banner', '-i', path]).catch(() => {});
  const text = logs.join('\n');
  const v = /Stream #\S+.*?Video: (\w+)/.exec(text)?.[1] || null, a = /Stream #\S+.*?Audio: (\w+)/.exec(text)?.[1] || null;
  const dur = secs(/Duration: (\d+:\d+:\d+(?:\.\d+)?)/.exec(text)?.[1] || '');
  const size = /Video: .*?, (\d{2,5})x(\d{2,5})/.exec(text), s = /Stream #\S+.*?Subtitle: (\w+)/.exec(text)?.[1] || null;
  return { v, a, s, dur, w: size ? +size[1] : 0, h: size ? +size[2] : 0 };
}

/** The arguments of ffmpeg for a result of format `to` (the file is IN, the result OUT). */
function argsFor(to, info, opt, IN, OUT, extra = {}) {
  const [preset, crf] = PRESET[opt.quality] || PRESET.balanced, ab = `${opt.audioRate || 192}k`, hgt = +opt.height || 0;
  const x264 = ['-c:v', 'libx264', '-preset', preset, '-crf', String(crf), '-pix_fmt', 'yuv420p'];
  const vf = (more) => ['-vf', [fit(hgt), more].filter(Boolean).join(',')];
  const audioOnly = { mp3: ['-c:a', 'libmp3lame', '-b:a', ab], m4a: ['-c:a', 'aac', '-b:a', ab, '-movflags', '+faststart'], aac: ['-c:a', 'aac', '-b:a', ab, '-f', 'adts'],
    wav: ['-c:a', 'pcm_s16le'], flac: ['-c:a', 'flac'], ogg: ['-c:a', 'libvorbis', '-q:a', String(opt.audioRate >= 256 ? 7 : opt.audioRate <= 128 ? 3 : 5)], opus: ['-c:a', 'libopus', '-b:a', `${Math.min(256, opt.audioRate || 128)}k`],
    aiff: ['-c:a', 'pcm_s16be'], wma: ['-c:a', 'wmav2', '-b:a', ab] };
  if (audioOnly[to]) return ['-i', IN, '-vn', '-map', '0:a:0?', ...audioOnly[to], OUT];
  if (to === 'gif' || to === 'webp') {
    // an animation: the part chosen (start, length), fewer frames a second, at most 640 pixels wide unless asked
    const fps = Math.max(4, Math.min(30, +opt.fps || 12)), w = hgt ? `-2:'min(${hgt},ih)'` : `'min(640,iw)':-2`;
    const part = [...(+opt.start > 0 ? ['-ss', String(+opt.start)] : []), ...(+opt.length > 0 ? ['-t', String(+opt.length)] : [])];
    if (to === 'webp') return [...part, '-i', IN, '-an', '-vf', `fps=${fps},scale=${w}:flags=lanczos`, '-c:v', 'libwebp_anim', '-lossless', '0', '-q:v', opt.quality === 'small' ? '55' : '75', '-loop', '0', OUT];
    return [...part, '-i', IN, '-filter_complex', `fps=${fps},scale=${w}:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4`, '-loop', '0', OUT];
  }
  // the streams copied as they are when the new container takes them and nothing has to change (fast, no loss)
  const fast = (to === 'mp4' || to === 'mov') && !extra.big ? ['-movflags', '+faststart'] : [];
  if (!opt.compat && !hgt && extra.copy !== false && COPY_OK[to] && info.v && COPY_OK[to].includes(info.v) && (!info.a || COPY_OK[to].includes(info.a))) {
    return ['-i', IN, '-map', '0:v:0', '-map', '0:a:0?', '-c', 'copy', ...fast, OUT];
  }
  const map = ['-map', '0:v:0', '-map', '0:a:0?'];
  if (to === 'mp4' || to === 'mov' || to === 'mkv' || to === 'flv') return ['-i', IN, ...map, ...x264, ...vf(), '-c:a', 'aac', '-b:a', ab, ...fast, OUT];
  if (to === 'webm') return ['-i', IN, ...map, '-c:v', 'libvpx', '-deadline', 'realtime', '-cpu-used', opt.quality === 'small' ? '4' : '8', '-b:v', opt.quality === 'small' ? '900k' : '1600k', '-crf', '10', ...vf(), '-c:a', 'libvorbis', '-q:a', '5', OUT];
  if (to === 'avi') return ['-i', IN, ...map, '-c:v', 'mpeg4', '-vtag', 'xvid', '-q:v', opt.quality === 'small' ? '7' : '4', ...vf(), '-c:a', 'libmp3lame', '-b:a', ab, OUT];
  if (to === 'wmv') return ['-i', IN, ...map, '-c:v', 'wmv2', '-q:v', opt.quality === 'small' ? '7' : '4', ...vf(), '-c:a', 'wmav2', '-b:a', ab, OUT];
  if (to === 'mpeg') return ['-i', IN, ...map, '-c:v', 'mpeg2video', '-q:v', opt.quality === 'small' ? '6' : '3', ...vf(), '-c:a', 'mp2', '-b:a', ab, '-f', 'mpeg', OUT];
  throw Object.assign(new Error('format'), { code: 'no_route' });
}

/** A sound that becomes a video: its wave drawn, a picture, or a plain colour behind it. */
function audioToVideo(to, info, opt, IN, OUT, PIC) {
  const ab = `${opt.audioRate || 192}k`, colour = String(opt.colour || '#0b7d47').replace('#', '0x'), size = opt.height === 480 ? '854x480' : opt.height === 1080 ? '1920x1080' : '1280x720';
  const [wv, hv] = size.split('x');
  const still = opt.bg === 'picture' || opt.bg === 'colour';
  const venc = to === 'webm' ? ['-c:v', 'libvpx', '-deadline', 'realtime', '-cpu-used', '8', '-b:v', still ? '300k' : '900k'] : ['-c:v', 'libx264', '-preset', 'veryfast', ...(still ? ['-tune', 'stillimage'] : []), '-crf', '28', '-pix_fmt', 'yuv420p'];
  const aenc = to === 'webm' ? ['-c:a', 'libvorbis', '-q:a', '5'] : ['-c:a', 'aac', '-b:a', ab];
  const tail = [...venc, ...aenc, '-shortest', ...(to === 'webm' ? [] : ['-movflags', '+faststart']), OUT];
  if (still && opt.bg === 'picture' && PIC) {
    return ['-loop', '1', '-framerate', '2', '-i', PIC, '-i', IN, '-map', '0:v', '-map', '1:a:0', '-vf', `scale=${wv}:${hv}:force_original_aspect_ratio=decrease,pad=${wv}:${hv}:(ow-iw)/2:(oh-ih)/2:color=${colour},format=yuv420p`, '-r', '2', ...tail];
  }
  if (opt.bg === 'colour') {
    return ['-f', 'lavfi', '-i', `color=c=${colour}:s=${size}:r=2`, '-i', IN, '-map', '0:v', '-map', '1:a:0', '-r', '2', ...tail];
  }
  // the wave of the sound, in the colours of the app on the chosen background
  return ['-i', IN, '-filter_complex', `color=c=${colour}:s=${size}:r=20[bg];[0:a]showwaves=s=${wv}x${Math.round(hv / 2)}:mode=cline:rate=20:colors=0xffffff|0xffd166[w];[bg][w]overlay=0:(H-h)/2:shortest=1,format=yuv420p[v]`, '-map', '[v]', '-map', '0:a:0', ...tail];
}

/**
 * Runs one conversion. onStage('engine' | 'reading' | 'converting'), onProgress(0…1), signal: an AbortSignal (or cancel
 * through cancelMedia()). Returns the result as a Blob of the right type.
 */
export function convertMedia(file, from, to, opt = {}, hooks = {}) { return again(() => mediaOnce(file, from, to, opt, hooks)); }
async function mediaOnce(file, from, to, opt = {}, { onProgress, onStage, onLoad, signal, mime } = {}) {
  onStage?.('engine');
  const x = await (to === 'webp' ? renew(onLoad) : prepare(onLoad));
  if (signal?.aborted) throw aborted();
  const id = Math.random().toString(36).slice(2, 8), dir = '/in' + id, picDir = '/pic' + id, frameDir = '/fr' + id;
  const ext = to === 'mpeg' ? 'mpg' : to, inName = 'input.' + (from || 'bin');
  let OUT = `/out-${id}.${ext}`, out = null;
  const IN = `${dir}/${inName}`;
  await x.createDir(dir);
  await x.mount('WORKERFS', { files: [new File([file], inName, { type: file.type })] }, dir);
  let PIC = null;
  if (opt.bg === 'picture' && opt.picture) {
    await x.createDir(picDir);
    const pn = 'cover.' + ((/\.([a-z0-9]+)$/i.exec(opt.picture.name || '')?.[1] || 'jpg').toLowerCase());
    await x.mount('WORKERFS', { files: [new File([opt.picture], pn, { type: opt.picture.type })] }, picDir);
    PIC = `${picDir}/${pn}`;
  }
  const off = () => signal?.removeEventListener('abort', stop);
  const stop = () => cancelMedia();
  signal?.addEventListener('abort', stop, { once: true });
  try {
    onStage?.('reading');
    const info = await probe(x, IN);
    if (!info.v && !info.a) throw Object.assign(new Error('media'), { code: 'bad_media' });
    const isAudioSrc = !info.v || ['mp3', 'wav', 'm4a', 'aac', 'ogg', 'opus', 'flac', 'aiff', 'wma', 'amr', 'weba', 'caf'].includes(from);
    // the subtitles of the video (the first ones), when they are text (those drawn as pictures cannot become text)
    if (SUBS[to]) {
      if (!info.s) throw Object.assign(new Error('media'), { code: 'no_subs' });
      if (/dvd_sub|pgs|dvb_sub|xsub/.test(info.s)) throw Object.assign(new Error('media'), { code: 'subs_pictures' });
      onStage?.('converting');
      logs = [];
      // -copyts: the times as the video has them (not moved by where its first stream starts)
      if ((await x.exec(['-copyts', '-i', IN, '-map', '0:s:0', '-c:s', SUBS[to], OUT])) !== 0) throw Object.assign(new Error(logs.slice(-6).join('\n')), { code: 'convert_failed' });
      const data = await x.readFile(OUT);
      await x.deleteFile(OUT).catch(() => {});
      onProgress?.(1);
      return { blob: new Blob([data], { type: mime || 'text/plain' }), ext: to };
    }
    // pictures of the video: one, or one every few seconds (a ZIP)
    if ((to === 'png' || to === 'jpg') && info.v && !isAudioSrc) return await frames(x, IN, info, to, opt, frameDir, { onProgress, onStage });
    const videoOut = ['mp4', 'webm', 'mov', 'mkv', 'avi', 'wmv', 'flv', 'mpeg', 'gif', 'webp'].includes(to);
    if (videoOut && !info.v && !isAudioSrc) throw Object.assign(new Error('media'), { code: 'no_video' });
    if (!videoOut && !info.a) throw Object.assign(new Error('media'), { code: 'no_audio' });
    const big = file.size > FASTSTART_MAX;
    const build = (copy) => (videoOut && isAudioSrc && to !== 'gif' && to !== 'webp' ? audioToVideo(to, info, opt, IN, OUT, PIC) : argsFor(to, info, opt, IN, OUT, { copy, big }));
    // the result on the disk (or in memory): with the streams copied it is about as big as the file
    out = await place(x, id, ext, build(true).includes('copy') ? file.size : 0);
    OUT = out.path;
    onStage?.('converting');
    const run = async (args) => {
      logs = [];
      // a part of the video (GIF, WebP): the progress goes over that part only
      const dur = (to === 'gif' || to === 'webp') && +opt.length > 0 ? Math.min(+opt.length, Math.max(0.1, (info.dur || 0) - (+opt.start || 0))) : (to === 'gif' || to === 'webp') && +opt.start > 0 ? Math.max(0.1, (info.dur || 0) - +opt.start) : info.dur || 0;
      running = { log: (m) => { const tm = /time=(\d+:\d+:\d+(?:\.\d+)?)/.exec(m); if (tm && dur) onProgress?.(Math.max(0, Math.min(0.999, secs(tm[1]) / dur))); }, cancel: () => {} };
      const pr = ({ progress }) => { if (!dur && progress > 0 && progress <= 1) onProgress?.(progress); };
      x.on('progress', pr);
      try { return await x.exec(args); } finally { x.off('progress', pr); running = null; }
    };
    let args = build(true), ret = await run(args);
    // the copy of the streams was refused (a codec the container does not take after all): encoded again
    // (not when the disk or the memory is full: encoding again would only fill it again, much more slowly)
    if (ret !== 0 && args.includes('copy') && !limitOf(logs.slice(-6).join('\n'))) { await x.deleteFile(OUT).catch(() => {}); args = build(false); ret = await run(args); }
    if (signal?.aborted) throw aborted();
    if (ret !== 0) throw Object.assign(new Error(logs.slice(-6).join('\n')), { code: limitOf(logs.slice(-6).join('\n')) || 'convert_failed' });
    const blob = await takeResult(x, out, mime || 'application/octet-stream');
    if (!blob.size) throw Object.assign(new Error('empty'), { code: (to === 'gif' || to === 'webp') && +opt.start > 0 ? 'bad_start' : 'convert_failed' });
    onProgress?.(1);
    out = null;
    return { blob, ext: to };
  } catch (e) {
    await dropResult(x, out);
    // the disk or the memory full in the middle of ffmpeg: that engine is left (it stopped half-way), the next is new
    const limit = !signal?.aborted && limitOf(e);
    if (limit) { drop(x); throw err(limit); }
    if (crashed(e) && !signal?.aborted) { drop(x); throw broken(e); }
    if (signal?.aborted || !ff) throw aborted();
    throw e;
  } finally {
    off();
    if (ff === x) {
      await x.unmount(dir).catch(() => {}); await x.deleteDir(dir).catch(() => {});
      if (PIC) { await x.unmount(picDir).catch(() => {}); await x.deleteDir(picDir).catch(() => {}); }
    }
  }
}

const SUBS = { srt: 'srt', vtt: 'webvtt', ass: 'ass' };
const MAX_FRAMES = 500;

/** Pictures of a video: the one at opt.at seconds, or one every opt.every seconds (at most 500) in a ZIP. */
async function frames(x, IN, info, to, opt, dir, { onProgress, onStage }) {
  onStage?.('converting');
  const hgt = +opt.height || 0, scale = hgt ? `scale=-2:'min(${hgt},ih)'` : 'scale=iw:ih', q = to === 'jpg' ? ['-q:v', String(Math.round(2 + (1 - (+opt.quality || 0.9)) * 20))] : [];
  const name = String(opt.title || 'video').replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'video';
  if (opt.frames === 'one') {
    const at = Math.max(0, Math.min(+opt.at || 0, Math.max(0, (info.dur || 1) - 0.05))), OUT = `${dir}.${to}`;
    logs = [];
    if ((await x.exec(['-ss', String(at), '-i', IN, '-frames:v', '1', '-vf', scale, ...q, OUT])) !== 0) throw Object.assign(new Error(logs.slice(-6).join('\n')), { code: 'convert_failed' });
    const data = await x.readFile(OUT);
    await x.deleteFile(OUT).catch(() => {});
    if (!data?.length) throw Object.assign(new Error('empty'), { code: 'bad_start' });
    onProgress?.(1);
    return { blob: new Blob([data], { type: to === 'jpg' ? 'image/jpeg' : 'image/png' }), ext: to };
  }
  // never more than MAX_FRAMES pictures: the gap grows with a long video
  const every = Math.max(+opt.every || 5, (info.dur || 0) / MAX_FRAMES);
  await x.createDir(dir);
  try {
    logs = [];
    running = { log: (m) => { const tm = /time=(\d+:\d+:\d+(?:\.\d+)?)/.exec(m); if (tm && info.dur) onProgress?.(Math.max(0, Math.min(0.95, secs(tm[1]) / info.dur))); }, cancel: () => {} };
    let ret;
    try { ret = await x.exec(['-i', IN, '-an', '-vf', `fps=1/${every},${scale}`, ...q, '-frames:v', String(MAX_FRAMES), `${dir}/f%04d.${to}`]); } finally { running = null; }
    const names = (await x.listDir(dir)).filter((e) => !e.isDir && e.name.endsWith('.' + to)).map((e) => e.name).sort();
    if (ret !== 0 && !names.length) throw Object.assign(new Error(logs.slice(-6).join('\n')), { code: 'convert_failed' });
    if (!names.length) throw Object.assign(new Error('empty'), { code: 'convert_failed' });
    const type = to === 'jpg' ? 'image/jpeg' : 'image/png';
    if (names.length === 1) { const data = await x.readFile(`${dir}/${names[0]}`); onProgress?.(1); return { blob: new Blob([data], { type }), ext: to }; }
    const { zip } = await import('../../../savdocuments/assets/zip.js'), pad = Math.max(2, String(names.length).length), files = [];
    for (let i = 0; i < names.length; i++) {
      const t = Math.round(i * every), stamp = `${Math.floor(t / 60)}m${String(t % 60).padStart(2, '0')}s`;
      files.push([`${name}-${String(i + 1).padStart(pad, '0')}-${stamp}.${to}`, await x.readFile(`${dir}/${names[i]}`), { store: true }]);
    }
    onProgress?.(1);
    return { blob: new Blob([await zip(files)], { type: 'application/zip' }), ext: 'zip', count: names.length };
  } finally {
    for (const e of await x.listDir(dir).catch(() => [])) if (!e.isDir) await x.deleteFile(`${dir}/${e.name}`).catch(() => {});
    await x.deleteDir(dir).catch(() => {});
  }
}

/** Runs one command with the progress over `dur` seconds; the result read back (or an error with the last lines of ffmpeg). */
async function runTo(x, args, OUT, dur, onProgress) {
  logs = [];
  running = { log: (m) => { const tm = /time=(\d+:\d+:\d+(?:\.\d+)?)/.exec(m); if (tm && dur) onProgress?.(Math.max(0, Math.min(0.999, secs(tm[1]) / dur))); }, cancel: () => {} };
  let ret;
  try { ret = await x.exec(args); } finally { running = null; }
  if (ret !== 0) throw Object.assign(new Error(logs.slice(-6).join('\n')), { code: 'convert_failed' });
  const data = await x.readFile(OUT);
  await x.deleteFile(OUT).catch(() => {});
  return data;
}
const evenSize = (w, h) => [Math.max(2, Math.round(w / 2) * 2), Math.max(2, Math.round(h / 2) * 2)];

/** The arguments that encode numbered pictures (or a list of frames) into `to`. */
function animArgs(to, input, OUT, { total, secs: one }) {
  if (to === 'gif') return [...input, '-filter_complex', 'split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4', '-loop', '0', OUT];
  if (to === 'webp') return [...input, '-c:v', 'libwebp_anim', '-lossless', '0', '-q:v', '78', '-loop', '0', OUT];
  const venc = to === 'webm' ? ['-c:v', 'libvpx', '-deadline', 'realtime', '-cpu-used', '8', '-b:v', '1500k'] : ['-c:v', 'libx264', '-preset', 'veryfast', ...(one >= 1 ? ['-tune', 'stillimage'] : []), '-crf', '23', '-pix_fmt', 'yuv420p'];
  return [...input, '-vf', 'fps=25,format=yuv420p', ...venc, ...(total ? ['-t', String(total)] : []), ...(to === 'webm' ? [] : ['-movflags', '+faststart']), OUT];
}

/** Pictures one after the other, each on a frame of the same size (the colour around it), as a video or an animation. */
export function slideshow(pics, to, opt = {}, hooks = {}) { return again(() => slideOnce(pics, to, opt, hooks)); }
async function slideOnce(pics, to, opt = {}, { onProgress, onStage, onLoad, signal, mime } = {}) {
  onStage?.('engine');
  const x = await (to === 'webp' ? renew(onLoad) : prepare(onLoad));
  if (signal?.aborted) throw aborted();
  onStage?.('reading');
  const { decode } = await import('./image.js');
  const secsEach = Math.max(0.2, Math.min(60, +opt.secs || (pics.length > 1 ? 3 : 5))), anim = to === 'gif' || to === 'webp';
  const side = Math.min(anim ? 640 : 1920, +opt.height || (anim ? 480 : 720));
  const files = [];
  let W = 0, H = 0;
  for (let i = 0; i < pics.length; i++) {
    const { bitmap, width, height } = await decode(pics[i].file, pics[i].from);
    try {
      if (!W) { const r = width / height; [W, H] = evenSize(r > 1.1 ? side * 16 / 9 : r < 0.9 ? side : side, r > 1.1 ? side : r < 0.9 ? side * 16 / 9 : side); }
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d'), k = Math.min(W / width, H / height), dw = width * k, dh = height * k;
      g.fillStyle = opt.colour || '#000000'; g.fillRect(0, 0, W, H);
      g.imageSmoothingQuality = 'high';
      g.drawImage(bitmap, (W - dw) / 2, (H - dh) / 2, dw, dh);
      const blob = await new Promise((r) => c.toBlob(r, anim ? 'image/png' : 'image/jpeg', 0.92));
      files.push(new File([blob], `p${String(files.length + 1).padStart(4, '0')}.${anim ? 'png' : 'jpg'}`));
    } finally { bitmap.close?.(); }
    onProgress?.(((i + 1) / pics.length) * 0.3);
    if (signal?.aborted) throw aborted();
  }
  // a video: the last picture twice, so that it stays its whole time before the end
  if (!anim) files.push(new File([files[files.length - 1]], `p${String(files.length + 1).padStart(4, '0')}.jpg`));
  const id = Math.random().toString(36).slice(2, 8), dir = '/ss' + id, OUT = `/ss-${id}.${to}`;
  await x.createDir(dir);
  await x.mount('WORKERFS', { files }, dir);
  const stop = () => cancelMedia();
  signal?.addEventListener('abort', stop, { once: true });
  try {
    onStage?.('converting');
    const total = pics.length * secsEach;
    const input = ['-framerate', `1/${secsEach}`, '-i', `${dir}/p%04d.${anim ? 'png' : 'jpg'}`];
    const data = await runTo(x, animArgs(to, input, OUT, { total: anim ? 0 : total, secs: secsEach }), OUT, total, (p) => onProgress?.(0.3 + p * 0.7));
    onProgress?.(1);
    return { blob: new Blob([data], { type: mime || 'application/octet-stream' }), ext: to };
  } catch (e) {
    if (crashed(e) && !signal?.aborted) { drop(x); throw broken(e); }
    if (signal?.aborted || !ff) throw aborted();
    throw e;
  } finally {
    signal?.removeEventListener('abort', stop);
    if (ff === x) { await x.unmount(dir).catch(() => {}); await x.deleteDir(dir).catch(() => {}); }
  }
}

/** Whether a picture moves (more than one frame), as the browser reads it; null when it cannot tell (no ImageDecoder). */
export async function frameCount(file, type) {
  if (!('ImageDecoder' in window)) return null;
  try {
    const dec = new ImageDecoder({ data: await file.arrayBuffer(), type });
    await dec.tracks.ready;
    await dec.completed;
    const n = dec.tracks.selectedTrack?.frameCount || 1;
    dec.close();
    return n;
  } catch { return null; }
}

/** An animated WebP (ffmpeg does not read its animation): its frames read by the browser, then encoded with their times. */
export function animatedToVideo(file, from, to, opt = {}, hooks = {}) { return again(() => animOnce(file, from, to, opt, hooks)); }
async function animOnce(file, from, to, opt = {}, hooks = {}) {
  if (!('ImageDecoder' in window)) throw Object.assign(new Error('anim'), { code: 'no_anim_decoder' });
  const { onProgress, onStage, onLoad, signal, mime } = hooks;
  const type = file.type || 'image/' + from;
  let dec;
  try { dec = new ImageDecoder({ data: await file.arrayBuffer(), type }); await dec.tracks.ready; await dec.completed; } catch { throw Object.assign(new Error('decode'), { code: 'decode' }); }
  const n = dec.tracks.selectedTrack?.frameCount || 1;
  if (n < 2) { dec.close(); return slideOnce([{ file, from }], to, opt, hooks); }
  onStage?.('engine');
  const x = await (to === 'webp' ? renew(onLoad) : prepare(onLoad));
  onStage?.('reading');
  const files = [];
  let list = 'ffconcat version 1.0\n', total = 0, W = 0, H = 0, last = '';
  try {
    for (let i = 0; i < Math.min(n, 3000); i++) {
      const { image } = await dec.decode({ frameIndex: i });
      try {
        if (!W) [W, H] = evenSize(image.displayWidth, image.displayHeight);
        const c = document.createElement('canvas'); c.width = W; c.height = H;
        const g = c.getContext('2d');
        if (to !== 'gif' && to !== 'webp') { g.fillStyle = opt.colour || '#ffffff'; g.fillRect(0, 0, W, H); }
        g.drawImage(image, 0, 0, W, H);
        const name = `f${String(i + 1).padStart(4, '0')}.png`, d = Math.max(0.02, (image.duration || 100000) / 1e6);
        files.push(new File([await new Promise((r) => c.toBlob(r, 'image/png'))], name));
        list += `file ${name}\nduration ${d.toFixed(3)}\n`;
        total += d; last = name;
      } finally { image.close(); }
      onProgress?.(((i + 1) / n) * 0.3);
      if (signal?.aborted) throw aborted();
    }
  } finally { dec.close(); }
  // the concat reader forgets the time of the last frame unless it is named again
  list += `file ${last}\n`;
  files.push(new File([list], 'list.txt'));
  const id = Math.random().toString(36).slice(2, 8), dir = '/an' + id, OUT = `/an-${id}.${to}`;
  await x.createDir(dir);
  await x.mount('WORKERFS', { files }, dir);
  const stop = () => cancelMedia();
  signal?.addEventListener('abort', stop, { once: true });
  try {
    onStage?.('converting');
    const input = ['-f', 'concat', '-safe', '0', '-i', `${dir}/list.txt`];
    const data = await runTo(x, animArgs(to, input, OUT, { total: to === 'gif' || to === 'webp' ? 0 : total, secs: 0 }), OUT, total, (p) => onProgress?.(0.3 + p * 0.7));
    onProgress?.(1);
    return { blob: new Blob([data], { type: mime || 'application/octet-stream' }), ext: to };
  } catch (e) {
    if (crashed(e) && !signal?.aborted) { drop(x); throw broken(e); }
    if (signal?.aborted || !ff) throw aborted();
    throw e;
  } finally {
    signal?.removeEventListener('abort', stop);
    if (ff === x) { await x.unmount(dir).catch(() => {}); await x.deleteDir(dir).catch(() => {}); }
  }
}

const aborted = () => Object.assign(new Error('cancelled'), { code: 'cancelled', silent: true });

/** A picture ffmpeg writes and the canvas does not (TIFF, an animated GIF from a still is just one frame): PNG in, `to` out. */
export async function imageViaFfmpeg(pngBlob, to, { onLoad, mime } = {}) {
  const x = await (to === 'webp' ? renew(onLoad) : prepare(onLoad)), id = Math.random().toString(36).slice(2, 8), dir = '/img' + id, OUT = `/img-${id}.${to}`;
  await x.createDir(dir);
  await x.mount('WORKERFS', { files: [new File([pngBlob], 'in.png', { type: 'image/png' })] }, dir);
  try {
    const args = to === 'gif' ? ['-i', `${dir}/in.png`, '-filter_complex', 'split[a][b];[a]palettegen[p];[b][p]paletteuse', OUT]
      : to === 'tiff' ? ['-i', `${dir}/in.png`, '-c:v', 'tiff', '-compression_algo', 'deflate', OUT]
      : ['-i', `${dir}/in.png`, OUT];
    if ((await x.exec(args)) !== 0) throw Object.assign(new Error(logs.slice(-4).join('\n')), { code: 'convert_failed' });
    const data = await x.readFile(OUT);
    await x.deleteFile(OUT).catch(() => {});
    return new Blob([data], { type: mime || 'application/octet-stream' });
  } finally { await x.unmount(dir).catch(() => {}); await x.deleteDir(dir).catch(() => {}); }
}

/** A picture the browser cannot open (rare formats): ffmpeg reads it and gives a PNG. */
export async function decodeViaFfmpeg(file, ext) {
  const x = await prepare(), id = Math.random().toString(36).slice(2, 8), dir = '/dec' + id, OUT = `/dec-${id}.png`, name = 'in.' + (ext || 'bin');
  await x.createDir(dir);
  await x.mount('WORKERFS', { files: [new File([file], name)] }, dir);
  try {
    if ((await x.exec(['-i', `${dir}/${name}`, '-frames:v', '1', OUT])) !== 0) throw Object.assign(new Error('decode'), { code: 'decode' });
    const data = await x.readFile(OUT);
    await x.deleteFile(OUT).catch(() => {});
    return new Blob([data], { type: 'image/png' });
  } finally { await x.unmount(dir).catch(() => {}); await x.deleteDir(dir).catch(() => {}); }
}
