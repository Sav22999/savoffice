/**
 * SavOffice — FFmpeg in the browser, for the apps that cut or change a video (videoedit.js). It is the engine SavConverter
 * keeps (../../savconverter/vendor/ffmpeg/: ffmpeg.wasm 0.12, MIT, with the single-thread FFmpeg core 0.12.10,
 * GPL-2.0-or-later: the licences are next to it), in a Web Worker. Its 32 MB are downloaded the first time and kept in
 * the same Cache Storage as SavConverter, so whoever used one has it for the other.
 *
 *   engineReady()           whether the engine is already kept in this browser
 *   prepare(onLoad)         loads it once (onLoad(received, total) while it is downloaded)
 *   run(file, name, attempts, {onProgress, length})
 *                           attempts(info) → [{ext, way, args: (IN, OUT) => [...]}], tried in this order until one
 *                           works; info: {v, a, dur, w, h} (the codecs, the seconds and the size of the file);
 *                           length: the seconds of the result (for the progress). Gives {data, ext, way, info}
 *   toAac(wav), toH264(jpegs, {fps, crf})
 *                           the sound (a WAV file) as raw AAC, pictures (JPEG files) as raw H.264: for the browsers that
 *                           cannot encode them by themselves (the mini videos of SavPhotos)
 *   stopEngine()            stops what runs now (the engine is loaded again from the cache the next time)
 *
 * The file is never copied into the memory of the engine: it is mounted read-only (WORKERFS), so long videos fit; only the
 * result lives there until it is read back.
 */
const VERSION = '0.12.10';
const BASE = new URL('../../savconverter/vendor/ffmpeg/', import.meta.url);
const CORE = new URL('ffmpeg-core.js', BASE).href, WASM = new URL('ffmpeg-core.wasm', BASE).href;
const CACHE = 'savconverter-ffmpeg-' + VERSION; // the name SavConverter uses: one copy of the engine for both
const WASM_SIZE = 32232419; // when the server does not say it (Content-Length): the progress still moves

let ff = null, loading = null, wasmUrl = null, logs = [], onLog = null;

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
  return blob;
}

export function prepare(onLoad) {
  if (ff?.loaded) return Promise.resolve(ff);
  if (loading) return loading;
  loading = (async () => {
    let FFmpeg;
    try { ({ FFmpeg } = await import(new URL('index.js', BASE).href)); } catch { throw Object.assign(new Error('engine'), { code: 'engine_missing' }); }
    if (!wasmUrl) wasmUrl = URL.createObjectURL(await wasmBlob(onLoad));
    const x = new FFmpeg();
    x.on('log', ({ message }) => { logs.push(message); if (logs.length > 400) logs.splice(0, 200); onLog?.(message); });
    await x.load({ coreURL: CORE, wasmURL: wasmUrl });
    ff = x;
    return ff;
  })();
  loading.catch(() => {}).finally(() => { loading = null; });
  return loading;
}

export function stopEngine() {
  if (!ff) return;
  try { ff.terminate(); } catch { /* gone */ }
  ff = null;
}

const secs = (s) => { const m = /(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(s); return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] : null; };

/** The codecs of a file, read from what ffmpeg says when it opens it (-i alone). */
async function probe(x, path) {
  logs = [];
  await x.exec(['-hide_banner', '-i', path]).catch(() => {});
  const text = logs.join('\n');
  const v = /Stream #\S+.*?Video: (\w+)/.exec(text)?.[1] || null, a = /Stream #\S+.*?Audio: (\w+)/.exec(text)?.[1] || null;
  const size = /Video: .*?, (\d{2,5})x(\d{2,5})/.exec(text);
  return { v, a, dur: secs(/Duration: (\d+:\d+:\d+(?:\.\d+)?)/.exec(text)?.[1] || ''), w: size ? +size[1] : 0, h: size ? +size[2] : 0 };
}

export async function run(file, name, attempts, { onProgress, length } = {}) {
  const x = await prepare();
  const dir = '/in' + Date.now().toString(36), ext = (/\.([a-z0-9]{1,5})$/i.exec(name || '')?.[1] || 'mp4').toLowerCase(), IN = `${dir}/in.${ext}`;
  await x.createDir(dir);
  await x.mount('WORKERFS', { files: [new File([file], 'in.' + ext, { type: file.type })] }, dir);
  try {
    const info = await probe(x, IN);
    if (!info.v) throw Object.assign(new Error('no video'), { code: 'convert_failed' });
    for (const a of attempts(info)) {
      const OUT = 'out.' + a.ext, dur = length || info.dur || 0;
      logs = [];
      onLog = (m) => { const tm = /time=(\d+:\d+:\d+(?:\.\d+)?)/.exec(m); if (tm && dur) onProgress?.(Math.max(0, Math.min(0.999, secs(tm[1]) / dur)), a.way); };
      onProgress?.(0, a.way);
      let ret;
      try { ret = await x.exec(a.args(IN, OUT)); } finally { onLog = null; }
      if (ret === 0) {
        const data = await x.readFile(OUT);
        await x.deleteFile(OUT).catch(() => {});
        if (data.length > 512) return { data, ext: a.ext, way: a.way, info };
      } else await x.deleteFile(OUT).catch(() => {});
    }
    throw Object.assign(new Error(logs.slice(-6).join('\n')), { code: 'convert_failed' });
  } catch (e) {
    if (ff !== x) throw Object.assign(new Error('aborted'), { code: 'aborted', silent: true }); // stopped meanwhile
    if (!e?.code) { stopEngine(); throw Object.assign(new Error(String(e?.message || e)), { code: 'convert_failed' }); } // the engine fell (memory): a new one next time
    throw e;
  } finally {
    if (ff === x) { await x.unmount(dir).catch(() => {}); await x.deleteDir(dir).catch(() => {}); }
  }
}

/** One command on one file, read from where it is; gives the bytes it writes. */
async function once(blob, ext, args) {
  const x = await prepare(), dir = '/on' + Date.now().toString(36), out = 'on.' + ext[1];
  await x.createDir(dir);
  await x.mount('WORKERFS', { files: [new File([blob], 'in.' + ext[0])] }, dir);
  logs = [];
  try {
    if (await x.exec(args(`${dir}/in.${ext[0]}`, out)) !== 0) throw Object.assign(new Error(logs.slice(-6).join('\n')), { code: 'convert_failed' });
    const data = await x.readFile(out);
    await x.deleteFile(out).catch(() => {});
    return data;
  } catch (e) {
    if (ff !== x) throw Object.assign(new Error('aborted'), { code: 'aborted', silent: true });
    throw e?.code ? e : Object.assign(new Error(String(e?.message || e)), { code: 'convert_failed' });
  } finally {
    if (ff === x) { await x.unmount(dir).catch(() => {}); await x.deleteDir(dir).catch(() => {}); }
  }
}
export const toAac = (wav) => once(wav, ['wav', 'aac'], (i, o) => ['-i', i, '-vn', '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-ac', '2', '-f', 'adts', o]);
export const toH264 = (jpegs, { fps = 30, crf = 24 } = {}) => once(new Blob(jpegs), ['mjpeg', 'h264'], (i, o) => ['-f', 'mjpeg', '-r', String(fps), '-i', i, '-an', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', String(crf), '-bf', '0', '-pix_fmt', 'yuv420p', '-x264-params', 'slices=1', '-f', 'h264', o]);
