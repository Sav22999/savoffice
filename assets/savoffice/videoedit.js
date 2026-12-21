/**
 * SavOffice — the few simple changes to a video, in this browser, the same in every app (SavPhotos, SavDrive…):
 *
 *   Trim    the beginning and the end cut off (two handles on a bar, or «Start here» and «End here» while it plays)
 *   Sound   louder or quieter (0–300 %), or no sound at all
 *   Light   brightness, contrast, saturation
 *
 * The video is changed by FFmpeg in the browser (ffmpeg.js: 32 MB, downloaded the first time), so it never goes to a
 * server to be worked on. Trimming alone copies the pictures and the sound as they are: fast, nothing lost (the cut falls
 * on the key picture just before the point chosen). The sound alone writes only the sound again. The light writes every
 * picture again (H.264, at most 1920 pixels on the long side; 1280 on phones): slow, minutes for a long video.
 *
 *   import { canEditVideo, editVideo } from '../../assets/savoffice/videoedit.js';
 *   editVideo({
 *     name, mime, size,                 the file
 *     src,                              its address, played while editing (of this site)
 *     open: (signal) => fetch(…),       its bytes (a Response), asked only when it is saved
 *     save: async ({blob, name, replace, width, height, duration, cover, onProgress, signal, base}) => …,
 *                                       base: the revision of the file when the editor opened (SavDrive X-SavDrive-Rev):
 *                                       a save over it is refused (code 'changed') when somebody saved it meanwhile,
 *                                       then the window of conflict.js asks (keep both, replace, discard)
 *                                       replace: over the original, otherwise a copy called `name`; cover: a frame as
 *                                       a small JPEG (or null); onProgress(sent, total) while it travels
 *     canReplace, errText, version,     as in photoedit.js (save gets version too)
 *   });
 */
import { ask, el, narrow, readAll, say, win, words } from './editkit.js';
import { keepSwitch } from './keepver.js';
import { saveGuarded } from './conflict.js';
import { videoCover } from './cover.js';

const tx = words({
  title: ['Edit the video', 'Modifica il video'], cancel: ['Cancel', 'Annulla'],
  trim: ['Trim', 'Accorcia'], sound: ['Sound', 'Audio'], light: ['Light', 'Luce'], reset: ['Start again', 'Ricomincia'],
  from: ['Start', 'Inizio'], to: ['End', 'Fine'], length: ['Length', 'Durata'], from_here: ['Start here', 'Inizia da qui'], to_here: ['End here', 'Finisci qui'],
  knob_from: ['Where the video starts', 'Punto in cui inizia il video'], knob_to: ['Where the video ends', 'Punto in cui finisce il video'],
  trim_tip: ['Drag the two handles, or play the video and choose where it starts and ends.', 'Trascina le due maniglie, oppure riproduci il video e scegli dove inizia e dove finisce.'],
  vol: ['Volume', 'Volume'], mute: ['Remove the sound', 'Togli l’audio'],
  b: ['Brightness', 'Luminosità'], c: ['Contrast', 'Contrasto'], s: ['Saturation', 'Saturazione'],
  light_tip: ['Changing the light writes the whole video again: it takes much longer than trimming (minutes for a long video) and the video is saved at 1080p at most.', 'Cambiare la luce riscrive tutto il video: richiede molto più tempo dell’accorciarlo (minuti per un video lungo) e il video viene salvato al massimo a 1080p.'],
  copy: ['Save as a copy', 'Salva una copia'], replace: ['Replace the original', 'Sostituisci l’originale'], suffix: ['edited', 'modificato'],
  replace_q: ['Replace the original?', 'Sostituire l’originale?'], replace_qt: ['The video as it is now is replaced by the edited one. To have two files, save a copy.', 'Il video com’è ora viene sostituito da quello modificato. Per avere due file, salva una copia.'],
  nothing: ['Nothing changed yet', 'Non hai ancora modificato nulla'], cannot: ['This video cannot be edited here: the browser cannot play it.', 'Questo video non si può modificare qui: il browser non riesce a riprodurlo.'],
  too_big: ['This video is too large to be edited in this browser (at most {max}).', 'Questo video è troppo grande per essere modificato in questo browser (al massimo {max}).'],
  too_long: ['The part chosen is too large to be made in this browser (at most {max}): choose a shorter one.', 'La parte scelta è troppo grande per essere creata in questo browser (al massimo {max}): scegline una più breve.'],
  w_engine: ['Downloading the video engine (32 MB, only the first time)…', 'Scarico il motore video (32 MB, solo la prima volta)…'], w_engine_start: ['Starting the video engine…', 'Avvio il motore video…'],
  w_read: ['Reading the video…', 'Leggo il video…'], w_copy: ['Trimming the video…', 'Accorcio il video…'], w_audio: ['Changing the sound…', 'Modifico l’audio…'], w_full: ['Writing the video again: this is the slow part…', 'Riscrivo il video: questa è la parte lenta…'],
  w_save: ['Saving…', 'Salvo…'], w_keep: ['Keep this window open until it has finished. «Cancel» stops it.', 'Tieni aperta questa finestra finché non ha finito. «Annulla» lo interrompe.'],
  e_engine_missing: ['The video engine could not be loaded. Check the connection and try again.', 'Non è stato possibile caricare il motore video. Controlla la connessione e riprova.'],
  e_convert_failed: ['This video could not be changed: its format is not one the engine can write.', 'Non è stato possibile modificare questo video: il suo formato non è tra quelli che il motore sa scrivere.'],
  e_load: ['The video could not be read. Try again.', 'Non è stato possibile leggere il video. Riprova.'],
  copied: ['Copy saved next to the original', 'Copia salvata accanto all’originale'], replaced: ['Video replaced', 'Video sostituito'],
  copied_format: ['Saved as a copy in MP4: the original has another format and stays as it is', 'Salvato come copia in MP4: l’originale ha un altro formato e resta com’è'],
});

const EXT = /\.(mp4|m4v|mov|webm|mkv|avi|3gp|ogv|mpe?g|ts|wmv|flv)$/i;
export const canEditVideo = (mime, name) => /^video\//.test(mime || '') || EXT.test(name || '');

const MIME = { mp4: 'video/mp4', m4v: 'video/x-m4v', mov: 'video/quicktime', webm: 'video/webm', mkv: 'video/x-matroska' };
const FAMILY = { mp4: 'mp4', m4v: 'mp4', mov: 'mov', mkv: 'mkv', webm: 'webm' };
const MIN = 0.5; // the shortest video (seconds)
const size = (n) => (n >= 1e9 ? (n / 1e9).toFixed(1) + ' GB' : Math.round(n / 1e6) + ' MB');
const clock = (s) => { const m = Math.floor(s / 60), r = s - m * 60; return `${m}:${r < 10 ? '0' : ''}${r.toFixed(1)}`; };
const fresh = (dur) => ({ start: 0, end: dur, vol: 100, mute: false, b: 0, c: 0, s: 0 });

/** The size, the length and a frame of the video made, when this browser can play it */
async function describe(blob) {
  const v = document.createElement('video'), url = URL.createObjectURL(blob);
  let out = { width: 0, height: 0, duration: 0 };
  try {
    v.muted = true; v.playsInline = true; v.preload = 'metadata'; v.src = url;
    await new Promise((ok, no) => { v.onloadedmetadata = ok; v.onerror = no; setTimeout(no, 12000); });
    out = { width: v.videoWidth, height: v.videoHeight, duration: Number.isFinite(v.duration) ? v.duration : 0 };
  } catch { /* a format the browser does not play: saved all the same */ } finally { v.removeAttribute('src'); v.load(); URL.revokeObjectURL(url); }
  // a frame drawn before the browser had it ready is an empty picture (a very small file): asked once more
  let cover = await videoCover(blob).catch(() => null);
  if (cover && cover.size < 2500) cover = (await videoCover(blob).catch(() => null)) || cover;
  return { ...out, cover };
}

export function editVideo({ name, mime, size: bytes = 0, src, open, save, canReplace = true, errText, version = null }) {
  const phone = narrow() || /Android|iPhone|iPad|iPod/.test(navigator.userAgent);
  const MAX_IN = phone ? 7e8 : 2e9, MAX_OUT = phone ? 3e8 : 1.2e9, SIDE = phone ? 1280 : 1920;
  const ext = (/\.([a-z0-9]{1,5})$/i.exec(name || '')?.[1] || 'mp4').toLowerCase();
  let st = fresh(0), dur = 0, tab = 'trim', closed = false, working = null, ac = null, gain = null, rev = '';
  // the revision of the file as it is seen now (only the headers are asked, the video plays from src): a save over it
  // sends it back, and is refused when somebody saved the file meanwhile
  { const probe = new AbortController(); Promise.resolve().then(() => open(probe.signal)).then((r) => { rev = r?.headers?.get?.('X-SavDrive-Rev') || ''; }).catch(() => {}).finally(() => probe.abort()); }

  const v = el('video', { class: 'so-ed-video', controls: true, playsinline: true, preload: 'metadata', src });
  const stage = el('div', { class: 'so-ed-stage' }, v, el('sav-spinner', { class: 'so-ed-spin' }));
  const tabs = el('div', { class: 'so-ed-tabs', role: 'tablist' }), tools = el('div', { class: 'so-ed-tools' });
  const own = (e) => (e?.code && tx('e_' + e.code) !== 'e_' + e.code ? tx('e_' + e.code) : e?.code === 'too_big' || e?.code === 'too_long' ? e.message : errText?.(e));
  const d = win({
    title: tx('title'), cls: 'so-ed-vid', errText: own,
    body: [stage, tabs, tools],
    actions: [
      { label: tx('cancel') },
      canReplace ? { label: tx('replace'), icon: 'so-e-save', run: () => store(true) } : null,
      { label: tx('copy'), icon: 'so-e-copy', primary: true, run: () => store(false) },
    ].filter(Boolean),
    onclose: () => {
      closed = true;
      v.pause(); v.removeAttribute('src'); v.load();
      ac?.close?.().catch(() => {});
      if (working) { working.abort(); import('./ffmpeg.js').then((m) => m.stopEngine()).catch(() => {}); }
    },
  });
  const note = (icon, text) => el('p', { class: 'so-ed-note' }, el('sav-icon', { name: 'so-e-' + icon }), el('span', {}, text));
  const stopHere = (text) => { stage.replaceChildren(note('info', text)); tabs.replaceChildren(); tools.replaceChildren(); dur = 0; };

  // ---------------------------------------------------------------- what is heard and seen while editing
  /** the volume chosen: above 100 % (and where the browser does not let a page set the volume) through Web Audio */
  function hear() {
    const k = st.mute ? 0 : st.vol / 100;
    if (!gain && k > 1) {
      try { ac = new (window.AudioContext || window.webkitAudioContext)(); gain = ac.createGain(); ac.createMediaElementSource(v).connect(gain).connect(ac.destination); } catch { gain = null; }
    }
    if (gain) { v.volume = 1; gain.gain.value = k; ac.resume?.().catch(() => {}); } else { try { v.volume = Math.min(1, k); } catch { /* not settable */ } }
    v.muted = k === 0;
  }
  const kb = () => 1 + st.b / 200, kc = () => 1 + st.c / 200, ks = () => 1 + st.s / 100;
  const see = () => { v.style.filter = st.b || st.c || st.s ? `brightness(${kb()}) contrast(${kc()}) saturate(${ks()})` : ''; };

  // ---------------------------------------------------------------- the bar: the part kept, between two handles
  const sel = el('div', { class: 'so-ed-sel' }), head = el('div', { class: 'so-ed-head' });
  const knob = (side) => el('div', { class: 'so-ed-knob', role: 'slider', tabindex: '0', 'aria-label': tx('knob_' + side), 'data-side': side });
  const ka = knob('from'), kz = knob('to');
  const track = el('div', { class: 'so-ed-track' }, sel, head, ka, kz);
  const times = el('div', { class: 'so-ed-times' });
  function place() {
    if (!dur) return;
    const a = (st.start / dur) * 100, z = (st.end / dur) * 100;
    Object.assign(sel.style, { left: a + '%', width: Math.max(0, z - a) + '%' });
    ka.style.left = a + '%'; kz.style.left = z + '%';
    head.style.left = Math.max(0, Math.min(100, (v.currentTime / dur) * 100)) + '%';
    for (const [k, t] of [[ka, st.start], [kz, st.end]]) { k.setAttribute('aria-valuemin', '0'); k.setAttribute('aria-valuemax', dur.toFixed(1)); k.setAttribute('aria-valuenow', t.toFixed(1)); k.setAttribute('aria-valuetext', clock(t)); }
    times.replaceChildren(el('span', {}, tx('from') + ' ', el('b', {}, clock(st.start))), el('span', {}, tx('to') + ' ', el('b', {}, clock(st.end))), el('span', {}, tx('length') + ' ', el('b', {}, clock(st.end - st.start))));
  }
  /** a handle moved to this second (the other one stays at least MIN away); the video shows that moment */
  function setEdge(side, t) {
    const min = Math.min(MIN, dur);
    if (side === 'from') st.start = Math.max(0, Math.min(t, st.end - min)); else st.end = Math.min(dur, Math.max(t, st.start + min));
    seek(side === 'from' ? st.start : st.end);
    place();
  }
  // one seek at a time: the next one waits for the frame of the last (a phone cannot follow every movement of the finger)
  let seeking = false, wanted = null;
  function seek(t) {
    if (seeking) { wanted = t; return; }
    seeking = true;
    v.currentTime = t;
  }
  v.addEventListener('seeked', () => { seeking = false; if (wanted !== null) { const t = wanted; wanted = null; seek(t); } });
  let drag = null;
  const at = (e) => { const r = track.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * dur; };
  track.addEventListener('pointerdown', (e) => {
    if (!dur || e.button > 0) return;
    e.preventDefault();
    drag = e.target.dataset?.side || 'head';
    v.pause();
    track.setPointerCapture(e.pointerId);
    if (drag === 'head') seek(at(e)); else e.target.focus?.();
  });
  track.addEventListener('pointermove', (e) => { if (!drag) return; if (drag === 'head') { seek(at(e)); place(); } else setEdge(drag, at(e)); });
  const drop = () => { drag = null; };
  track.addEventListener('pointerup', drop);
  track.addEventListener('pointercancel', drop);
  for (const k of [ka, kz]) k.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
    if (!step) return;
    e.preventDefault(); e.stopPropagation();
    setEdge(k.dataset.side, (k.dataset.side === 'from' ? st.start : st.end) + step * (e.shiftKey ? 1 : 0.1));
  });
  // played: only the part kept
  v.addEventListener('play', () => { if (dur && (v.currentTime < st.start - 0.05 || v.currentTime >= st.end - 0.05)) v.currentTime = st.start; if (gain) ac.resume?.().catch(() => {}); });
  v.addEventListener('timeupdate', () => { if (!dur) return; if (!v.paused && v.currentTime >= st.end) { v.pause(); v.currentTime = st.end; } place(); });

  // ---------------------------------------------------------------- the tools
  const range = (label, icon, value, min, max, step, oninput, unit = null) => {
    const r = el('sav-range', { label, min, max, step, value, unit, 'show-value': true });
    r.addEventListener('input', () => oninput(Number(r.value) || 0));
    return el('div', { class: 'so-ed-row' }, el('sav-icon', { name: 'so-e-' + icon }), r);
  };
  function drawTools() {
    if (!dur) return;
    tabs.replaceChildren(...[['trim', 'trim'], ['sound', 'vol'], ['light', 'bright']].map(([id, ic]) => el('sav-button', { icon: 'so-e-' + ic, size: 'sm', title: tx(id), appearance: tab === id ? 'soft' : 'ghost', variant: tab === id ? 'primary' : 'neutral', role: 'tab', 'aria-selected': String(tab === id), 'data-on': tab === id ? '' : null,
      onclick: () => { tab = id; drawTools(); } }, el('span', { class: 'so-ed-lbl' }, tx(id)))),
    el('span', { class: 'so-ed-grow' }),
    el('sav-button', { icon: 'so-e-left', size: 'sm', appearance: 'ghost', variant: 'neutral', title: tx('reset'), onclick: () => { st = fresh(dur); hear(); see(); place(); drawTools(); } }, el('span', { class: 'so-ed-lbl' }, tx('reset'))));
    if (tab === 'trim') {
      tools.replaceChildren(el('div', { class: 'so-ed-trim' }, track,
        el('div', { class: 'so-ed-line apart' }, times,
          el('div', { class: 'so-ed-line' },
            el('sav-button', { icon: 'so-e-from', size: 'sm', appearance: 'outline', variant: 'neutral', onclick: () => setEdge('from', v.currentTime) }, tx('from_here')),
            el('sav-button', { icon: 'so-e-to', size: 'sm', appearance: 'outline', variant: 'neutral', onclick: () => setEdge('to', v.currentTime) }, tx('to_here')))),
        note('info', tx('trim_tip'))));
      place();
    } else if (tab === 'sound') {
      const sw = el('sav-switch', { checked: st.mute || null }, tx('mute'));
      sw.addEventListener('change', () => { st.mute = !!sw.checked; hear(); drawTools(); });
      tools.replaceChildren(el('div', { class: 'so-ed-stack' },
        st.mute ? null : el('div', { class: 'so-ed-sliders two' }, range(tx('vol'), 'vol', st.vol, 0, 300, 5, (x) => { st.vol = x; hear(); }, '%')),
        sw));
    } else {
      tools.replaceChildren(el('div', { class: 'so-ed-stack' },
        el('div', { class: 'so-ed-sliders' }, ['b', 'c', 's'].map((k) => range(tx(k), { b: 'bright', c: 'contrast', s: 'sat' }[k], st[k], -100, 100, 1, (x) => { st[k] = x; see(); }))),
        note('warn', tx('light_tip'))));
    }
  }

  // ---------------------------------------------------------------- the video, as soon as the browser knows its length
  if (bytes > MAX_IN) stopHere(tx('too_big', { max: size(MAX_IN) }));
  else {
    v.addEventListener('loadedmetadata', () => {
      if (closed || dur) return;
      if (!Number.isFinite(v.duration) || v.duration < MIN || !v.videoWidth) { stopHere(tx('cannot')); return; }
      dur = v.duration;
      st = fresh(dur);
      stage.querySelector('.so-ed-spin')?.remove();
      drawTools();
    });
    v.addEventListener('error', () => { if (!closed && !dur) stopHere(tx('cannot')); });
  }

  // ---------------------------------------------------------------- what FFmpeg is asked
  function attempts(info) {
    const cut = st.start > 0.05 || st.end < dur - 0.05, len = st.end - st.start, fam = FAMILY[ext] || null;
    const head0 = ['-hide_banner', ...(st.start > 0.05 ? ['-ss', st.start.toFixed(3)] : [])], tail = cut ? ['-t', len.toFixed(3)] : [];
    const light = !!(st.b || st.c || st.s), loud = !st.mute && st.vol !== 100 && !!info.a;
    const fast = (e) => (FAMILY[e] === 'mp4' || FAMILY[e] === 'mov' ? ['-movflags', '+faststart'] : []);
    const list = [];
    // only cut (or the sound taken off): the pictures and the sound copied as they are
    if (!light && !loud) list.push({ ext, way: 'copy', args: (IN, OUT) => [...head0, '-i', IN, ...tail, '-map', '0:v:0', ...(st.mute ? [] : ['-map', '0:a?']), '-c', 'copy', '-map_metadata', '0', ...fast(ext), OUT] });
    // only the sound changes: the pictures copied, the sound written again
    else if (!light && fam) list.push({ ext, way: 'audio', args: (IN, OUT) => [...head0, '-i', IN, ...tail, '-map', '0:v:0', '-map', '0:a:0', '-c:v', 'copy', '-af', `volume=${(st.vol / 100).toFixed(2)}`, '-c:a', fam === 'webm' ? 'libopus' : 'aac', '-b:a', '192k', '-map_metadata', '0', ...fast(ext), OUT] });
    // everything written again (the light, or a file that could not be copied): H.264 and AAC
    const out = fam && fam !== 'webm' ? ext : 'mp4';
    const vf = [`scale='if(gt(iw,ih),min(${SIDE},iw),-2)':'if(gt(iw,ih),-2,min(${SIDE},ih))'`, 'scale=trunc(iw/2)*2:trunc(ih/2)*2', 'format=yuv420p',
      st.b ? `lutyuv=y=(val-16)*${kb().toFixed(3)}+16:u=(val-128)*${kb().toFixed(3)}+128:v=(val-128)*${kb().toFixed(3)}+128` : null,
      st.c || st.s ? `eq=contrast=${kc().toFixed(3)}:saturation=${ks().toFixed(3)}` : null].filter(Boolean).join(',');
    list.push({ ext: out, way: 'full', args: (IN, OUT) => [...head0, '-i', IN, ...tail, '-map', '0:v:0', ...(st.mute || !info.a ? ['-an'] : ['-map', '0:a:0', ...(loud ? ['-af', `volume=${(st.vol / 100).toFixed(2)}`] : []), '-c:a', 'aac', '-b:a', '192k']),
      '-vf', vf, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22', '-g', '60', '-pix_fmt', 'yuv420p', '-map_metadata', '0', ...fast(out), OUT] });
    return list;
  }

  // ---------------------------------------------------------------- saving
  async function store(replace) {
    if (!dur) return false;
    if (JSON.stringify(st) === JSON.stringify(fresh(dur))) { say(tx('nothing'), 'neutral'); return false; }
    const len = st.end - st.start, guess = bytes * (len / dur);
    if (guess > MAX_OUT) throw Object.assign(new Error(tx('too_long', { max: size(MAX_OUT) })), { code: 'too_long' });
    const keep = replace && version ? keepSwitch(version.on !== false) : null;
    if (replace && !(await ask(tx('replace_q'), tx('replace_qt'), tx('replace'), keep?.el))) return false;
    v.pause();
    const ctrl = new AbortController(), line = el('p', {}), bar = el('sav-progress-bar', { value: 0, max: 100 });
    const step = (text, part = null) => { line.textContent = text; if (part === null) bar.setAttribute('indeterminate', ''); else { bar.removeAttribute('indeterminate'); bar.setAttribute('value', String(Math.round(part * 100))); } bar.setAttribute('aria-label', text); };
    const quit = () => { if (closed || ctrl.signal.aborted) throw Object.assign(new Error('aborted'), { code: 'aborted', silent: true }); };
    working = ctrl;
    tabs.replaceChildren();
    tools.replaceChildren(el('div', { class: 'so-ed-work' }, line, bar, el('p', { class: 'so-ed-note' }, el('sav-icon', { name: 'so-e-info' }), el('span', {}, tx('w_keep')))));
    try {
      const F = await import('./ffmpeg.js').catch(() => { throw Object.assign(new Error('engine'), { code: 'engine_missing' }); });
      const kept = await F.engineReady();
      step(tx(kept ? 'w_engine_start' : 'w_engine'), kept ? null : 0);
      await F.prepare((got, total) => { if (!kept) step(tx('w_engine'), got / total); });
      quit();
      step(tx('w_read'), 0);
      const file = await readAll(await open(ctrl.signal), (got, total) => step(tx('w_read'), total ? got / total : null), ctrl.signal).catch((e) => { throw e?.code ? e : Object.assign(new Error('load'), { code: ctrl.signal.aborted ? 'aborted' : 'load', silent: ctrl.signal.aborted }); });
      quit();
      const r = await F.run(file, name, attempts, { length: len, onProgress: (p, way) => step(tx('w_' + way), p) });
      quit();
      const blob = new Blob([r.data], { type: MIME[r.ext] || mime || 'video/mp4' });
      step(tx('w_save'), null);
      const info = await describe(blob);
      quit();
      // over the original only when the format is still the same (a file keeps its name): otherwise a copy
      const over = replace && r.ext === ext, base = String(name).replace(/\.[^.]+$/, ''), copyName = `${base} (${tx('suffix')}).${r.ext}`;
      // somebody saved the video meanwhile: asked (keep both, replace, discard); closed, the editor stays open
      const how = await saveGuarded(save, { blob, name: over ? name : copyName, replace: over, version: over && keep ? keep.on() : undefined, base: over && rev ? rev : undefined, width: info.width, height: info.height, duration: info.duration || len, cover: info.cover,
        onProgress: (sent, total) => step(tx('w_save'), total ? sent / total : null), signal: ctrl.signal }, { name, copyName, version });
      if (!how) { if (!closed) drawTools(); return false; }
      if (how !== 'discard') say(tx(how === 'replace' ? 'replaced' : replace && !over ? 'copied_format' : 'copied'), 'success');
      return true;
    } catch (e) {
      if (!closed) drawTools();
      if (closed || ctrl.signal.aborted) throw Object.assign(e instanceof Error ? e : new Error('aborted'), { silent: true });
      throw e;
    } finally { working = null; }
  }
  return d;
}
