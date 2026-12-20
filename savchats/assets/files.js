/**
 * Files in a chat: a photo, a video, a document… encrypted in this browser with a key of their own (crypto.js) and sent in
 * pieces of 2 MB; the message carries the key, the name, the kind, the size and, for a picture, a small preview (so it shows
 * at once, before the file is fetched). Fetched and opened only when the person looks at it; kept in memory meanwhile.
 *
 * With the other apps of SavOffice (the same account, the same site):
 *   - a file of SavDrive sent in a chat (SavOffice.pickDrive), and a file of a chat kept in SavDrive (its upload API);
 *   - a file of a chat opened in the app that reads it (SavOffice.handTo: SavPdfs, SavDocuments, SavSpreadsheets…, every app
 *     of the suite that takes files), converted with SavConverter or made smaller with SavCompresser;
 *   - a file handed to SavChats by another app (?handoff=…) or opened from SavDrive (?savdrive=…): SavOffice.fromDrive gives
 *     it here, and the person chooses the chat.
 */
import { S, api, putPart, getPart, size } from './store.js';
import { PIECE, fileKey, keyOf, openPiece, sealPiece, newId } from './crypto.js';
import { awake } from './vault.js';
import { V } from '../../savdrive/assets/vaultcore.js';
import { pref } from './data.js';
import { getLang, t } from './i18n.js';
import { toast } from './ui.js';

const IMG = /^image\/(png|jpeg|gif|webp|avif|bmp)$/;
export const isImage = (f) => IMG.test(f?.mime || f?.type || '');
export const isVideo = (f) => /^video\/(mp4|webm|quicktime|ogg)$/.test(f?.mime || f?.type || '');
export const isAudio = (f) => /^audio\//.test(f?.mime || f?.type || '');

// ------------------------------------------------------------------ voice messages

/** A voice message: recorded in the chat, with its length (seconds) and the shape of its sound (48 levels 0–15, in hex). */
export const isVoice = (f) => !!f?.voice && isAudio(f);
/** A video message: recorded in the chat with the front camera (in a circle), with its length; with or without sound. */
export const isVidMsg = (f) => !!f?.vmsg && isVideo(f);
export const fmtDur = (s) => { s = Math.max(0, Math.round(Number(s) || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const waveOf = (f) => { const w = [...String(f?.wave || '').slice(0, 96)].map((ch) => parseInt(ch, 16) || 0); return w.length ? w : Array(48).fill(3); };
/** The words for a file in a quote, a preview, a notification: a voice message has no name of its own. */
export const fileLabel = (f) => (!f ? '' : isVoice(f) ? t('voice_msg') + (f.dur ? ' · ' + fmtDur(f.dur) : '') : isVidMsg(f) ? t('video_msg') + (f.dur ? ' · ' + fmtDur(f.dur) : '') : f.name || t('file'));
/** The words for several photos and videos sent together. */
export const albumText = (list) => t(list.every(isImage) ? 'album_photos' : list.every(isVideo) ? 'album_videos' : 'album_media', { n: list.length });
/** The words for the file(s) of a message, in a quote or a preview. */
export const labelOf = (m) => (m?.t === 'loc' ? m.loc?.name || t('loc_shared') : m?.t === 'poll' ? m.poll?.q || t('poll') : m?.t === 'inv' ? m.inv?.title || '' : m?.t === 'card' ? (m.card?.k === 'contact' ? m.card.name : m.card?.title) || '' : m?.spoiler ? t('spoiler_media') : m?.album?.length > 1 ? albumText(m.album) : fileLabel(m?.file));
/** The icon of what a message holds, before its words in a preview or a quote (an SVG of the app, not an emoji); null for words. */
export function kindOf(m) {
  if (!m || m.del) return null;
  if (m.t === 'poll') return 'vote';
  if (m.t === 'loc') return 'map-pin';
  if (m.t === 'inv') return 'link';
  if (m.t === 'card') return m.card?.k === 'contact' ? 'user-round' : m.card?.k === 'event' ? 'calendar' : 'mail-open';
  if (m.t !== 'file' || !m.file) return null;
  if (m.spoiler) return 'eye-off';
  if (isVoice(m.file)) return 'mic';
  if (isVidMsg(m.file)) return 'video';
  if (m.album?.length > 1) return 'images';
  return isImage(m.file) ? 'image' : isVideo(m.file) ? 'film' : isAudio(m.file) ? 'music' : 'paperclip';
}
export const KINDS = ['user-round', 'calendar', 'mail-open', 'vote', 'map-pin', 'link', 'eye-off', 'mic', 'video', 'images', 'image', 'film', 'music', 'paperclip'];
/** A quote written before 1.9, with an emoji in front: its icon and the words after it. */
const OLD = { '📊': 'vote', '📍': 'map-pin', '🔗': 'link', '🙈': 'eye-off', '🎤': 'mic', '📹': 'video', '📷': 'image', '🎬': 'film', '🎵': 'music', '📎': 'paperclip' };
export function splitKind(text) {
  const s = String(text || ''), m = /^(\p{Extended_Pictographic})\uFE0F?\s+/u.exec(s);
  return m && OLD[m[1]] ? [OLD[m[1]], s.slice(m[0].length)] : [null, s];
}
/** The words of a message for a notification of the system (no icons there): what it is, then its words. */
export function wordsOf(m) {
  if (m.t === 'poll') return t('poll') + ': ' + (m.poll?.q || '');
  if (m.t === 'loc') return t('loc_menu') + ': ' + (m.loc?.name || t('loc_shared'));
  if (m.t === 'inv') return m.inv?.title || '';
  if (m.t === 'card') return t(m.card?.k === 'contact' ? 'card_contact' : m.card?.k === 'event' ? 'card_event' : 'card_invite') + ': ' + labelOf(m);
  if (m.t === 'file') return m.spoiler ? t('spoiler_media') : isVoice(m.file) || isVidMsg(m.file) ? fileLabel(m.file) : String(m.text || '').trim() ? null : labelOf(m);
  return null; // the words of the message
}
/** An album: at most 20 photos and videos in one message (the files the server links to one message). */
export const ALBUM = 20;
/** How many characters the preview of photo i of an album of n may take: they travel in one message (at most ~200 000
 *  characters encrypted), so ~100 000 for them all, more for the first four (the ones the bubble shows). */
export const albumBudget = (n, i) => Math.min(40000, Math.floor(n <= 4 ? 100000 / n : i < 4 ? 15000 : 40000 / (n - 4)));
/** A preview made smaller until it takes at most `max` characters (nothing if it cannot). */
export async function fitThumb(url, max) {
  if (!url || url.length <= max) return url;
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; }).catch(() => null);
  if (!img) return undefined;
  for (const [side, q] of [[300, 0.62], [240, 0.6], [180, 0.58], [140, 0.55], [110, 0.5], [80, 0.45]]) {
    const k = Math.min(1, side / Math.max(img.width, img.height));
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(img.width * k)); cv.height = Math.max(1, Math.round(img.height * k));
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    const out = cv.toDataURL('image/jpeg', q);
    if (out.length <= max) return out;
  }
  return undefined;
}
/** What this browser records: Opus in WebM or Ogg; AAC in MP4 on Safari. */
const VOICE_MIME = typeof MediaRecorder === 'undefined' ? '' : ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4', 'audio/webm'].find((m) => MediaRecorder.isTypeSupported?.(m)) || '';
export const canRecord = () => !!(VOICE_MIME && window.isSecureContext && navigator.mediaDevices?.getUserMedia);
export const MAX_VOICE = 15 * 60;

/** The levels heard while recording, made into 48 bars (the loudest is the tallest). */
function shape(levels, n = 48) {
  if (!levels.length) return '';
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = Math.floor((i * levels.length) / n), b = Math.max(a + 1, Math.floor(((i + 1) * levels.length) / n));
    out.push(Math.max(...levels.slice(a, b)));
  }
  const top = Math.max(...out) || 1;
  return out.map((v) => Math.max(1, Math.round((v / top) * 15)).toString(16)).join('');
}

/**
 * A voice message being recorded: the microphone heard (its level every 0.1 s goes to onLevel, for the bars moving),
 * stop() gives the file with its length and its shape, cancel() throws it away. Nothing leaves the browser meanwhile.
 */
export async function recordVoice(onLevel = () => {}) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  let rec;
  try { rec = new MediaRecorder(stream, { mimeType: VOICE_MIME, audioBitsPerSecond: 32000 }); } catch (e) { stream.getTracks().forEach((x) => x.stop()); throw e; }
  const parts = [];
  rec.ondataavailable = (e) => { if (e.data?.size) parts.push(e.data); };
  const AC = window.AudioContext || window.webkitAudioContext;
  const ac = AC ? new AC() : null, an = ac?.createAnalyser();
  if (an) { an.fftSize = 1024; ac.createMediaStreamSource(stream).connect(an); }
  const buf = new Float32Array(1024), levels = [], t0 = performance.now();
  const secs = () => (performance.now() - t0) / 1000;
  const iv = setInterval(() => {
    let l = 0.15;
    if (an) { an.getFloatTimeDomainData(buf); let s = 0; for (const v of buf) s += v * v; l = Math.min(1, Math.sqrt(s / buf.length) * 5); }
    levels.push(l);
    onLevel(l, secs());
  }, 100);
  rec.start(250);
  const end = () => { clearInterval(iv); stream.getTracks().forEach((x) => x.stop()); ac?.close().catch(() => {}); };
  return {
    secs,
    cancel: () => { rec.onstop = null; try { rec.stop(); } catch { /* stopped */ } end(); },
    stop: () => new Promise((res) => {
      const dur = Math.round(secs() * 10) / 10;
      rec.onstop = () => {
        end();
        const mime = VOICE_MIME.split(';')[0], ext = mime === 'audio/mp4' ? 'm4a' : mime === 'audio/ogg' ? 'ogg' : 'webm';
        const d = new Date(), p = (n) => String(n).padStart(2, '0');
        const name = `${t('voice_file')}-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.${ext}`;
        res({ file: new File(parts, name, { type: mime }), dur, wave: shape(levels) });
      };
      try { rec.stop(); } catch { rec.onstop(); }
    }),
  };
}

// ------------------------------------------------------------------ video messages

/** What this browser records for a video message: WebM (VP9 or VP8, Opus) or MP4 on Safari. */
const VIDEO_MIME = typeof MediaRecorder === 'undefined' ? '' : ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4;codecs=avc1,mp4a', 'video/mp4'].find((m) => MediaRecorder.isTypeSupported?.(m)) || '';
export const canRecordVideo = () => !!(VIDEO_MIME && window.isSecureContext && navigator.mediaDevices?.getUserMedia);
export const MAX_VIDEO_MSG = 60;
/**
 * The front camera, square, for a video message: with the microphone when asked and when it can be had (else only the
 * picture: a video message without sound is fine, for who does not or cannot speak). {stream, audio}.
 */
export async function openCamera(audio = true) {
  const video = { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 480 }, aspectRatio: { ideal: 1 }, frameRate: { ideal: 30, max: 30 } };
  if (audio) {
    try { return { stream: await navigator.mediaDevices.getUserMedia({ video, audio: { echoCancellation: true, noiseSuppression: true } }), audio: true }; } catch (e) { if (e?.name === 'NotAllowedError' && !(await camAllowed())) throw e; }
  }
  return { stream: await navigator.mediaDevices.getUserMedia({ video }), audio: false };
}
const camAllowed = async () => { try { return (await navigator.permissions?.query({ name: 'camera' }))?.state !== 'denied'; } catch { return true; } };
/** A video message being recorded from that stream: stop() gives {file, dur}, cancel() throws it away. Nothing leaves the browser meanwhile. */
export function recordVideo(stream) {
  const withAudio = stream.getAudioTracks().length > 0;
  const mime = withAudio ? VIDEO_MIME : VIDEO_MIME.replace(/,opus|,mp4a/, '');
  let rec;
  try { rec = new MediaRecorder(stream, { mimeType: MediaRecorder.isTypeSupported(mime) ? mime : VIDEO_MIME, videoBitsPerSecond: 900000, audioBitsPerSecond: 48000 }); } catch { rec = new MediaRecorder(stream); }
  const parts = [], t0 = performance.now();
  const secs = () => (performance.now() - t0) / 1000;
  rec.ondataavailable = (e) => { if (e.data?.size) parts.push(e.data); };
  rec.start(500);
  return {
    secs,
    cancel: () => { rec.onstop = null; try { rec.stop(); } catch { /* stopped */ } },
    stop: () => new Promise((res) => {
      const dur = Math.round(secs() * 10) / 10;
      rec.onstop = () => {
        const type = (rec.mimeType || VIDEO_MIME).split(';')[0] || 'video/webm', ext = type === 'video/mp4' ? 'mp4' : 'webm';
        const d = new Date(), p = (n) => String(n).padStart(2, '0');
        const name = `${t('video_file')}-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.${ext}`;
        res({ file: new File(parts, name, { type }), dur, audio: withAudio });
      };
      try { rec.stop(); } catch { rec.onstop(); }
    }),
  };
}

/** A picture made smaller (the longer side at most `side` pixels), as JPEG or WebP; null when the browser cannot read it. */
async function shrink(file, side, quality = 0.85, type = 'image/jpeg') {
  let bmp;
  try { bmp = await createImageBitmap(file); } catch { return null; }
  const k = Math.min(1, side / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
  const g = c.getContext('2d');
  if (type === 'image/jpeg') { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); }
  g.drawImage(bmp, 0, 0, c.width, c.height);
  const w = bmp.width, hh = bmp.height;
  bmp.close?.();
  const blob = await new Promise((res) => c.toBlob(res, type, quality));
  return blob ? { blob, w, h: hh, cw: c.width, ch: c.height } : null;
}
const dataUrl = (blob) => new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => res(''); r.readAsDataURL(blob); });

/**
 * A file sent: encrypted and uploaded in pieces. onProgress(0…1). Returns what the message carries:
 * {fuid, name, mime, size, key, parts, w, h, thumb}.
 */
/** A frame of a video (near its start), as a small JPEG: the preview of a video sent. Null when the browser cannot read it. */
function videoFrame(file, max = 360) {
  return new Promise((res) => {
    const url = URL.createObjectURL(file), v = document.createElement('video');
    let done = false;
    const end = (x) => { if (done) return; done = true; clearTimeout(tm); v.removeAttribute('src'); v.load(); URL.revokeObjectURL(url); res(x); };
    const tm = setTimeout(() => end(null), 6000);
    v.muted = true; v.playsInline = true; v.preload = 'auto';
    v.addEventListener('loadedmetadata', () => { v.currentTime = Math.min(0.5, (v.duration || 1) / 3); }, { once: true });
    v.addEventListener('seeked', () => {
      try {
        const k = Math.min(1, max / Math.max(v.videoWidth, v.videoHeight || 1));
        const w = Math.max(1, Math.round(v.videoWidth * k)), hh = Math.max(1, Math.round(v.videoHeight * k));
        if (!v.videoWidth) return end(null);
        const cv = document.createElement('canvas'); cv.width = w; cv.height = hh;
        cv.getContext('2d').drawImage(v, 0, 0, w, hh);
        cv.toBlob((b) => end(b ? { blob: b, w: v.videoWidth, h: v.videoHeight } : null), 'image/jpeg', 0.7);
      } catch { end(null); }
    }, { once: true });
    v.addEventListener('error', () => end(null), { once: true });
    v.src = url;
  });
}

export async function upload(file, onProgress = () => {}, signal) {
  let blob = file, name = file.name || 'file', mime = file.type || 'application/octet-stream', w, hh, thumb;
  if (IMG.test(mime) && mime !== 'image/gif') {
    // pictures: a small preview always; the picture itself made lighter unless Settings › Chats keep the original
    const tb = await shrink(file, 360, 0.7);
    if (tb) { thumb = await dataUrl(tb.blob); w = tb.w; hh = tb.h; }
    if (pref('photo') !== 'original' && file.size > 400000) {
      const big = await shrink(file, 2560, 0.86);
      if (big && big.blob.size < file.size) { blob = big.blob; mime = 'image/jpeg'; name = name.replace(/\.(png|webp|avif|bmp|heic|heif)$/i, '') .replace(/(\.jpe?g)?$/i, '.jpg'); }
    }
  }
  if (/^video\//.test(mime)) { const tb = await videoFrame(file).catch(() => null); if (tb) { thumb = await dataUrl(tb.blob); w = tb.w; hh = tb.h; } } // its preview, as for pictures
  if (blob.size > (S.limits.file || 104857600)) throw Object.assign(new Error('ch_file_big'), { code: 'ch_file_big' });
  const { key, b64: k64 } = await fileKey();
  const parts = Math.max(1, Math.ceil(blob.size / PIECE));
  const fuid = newId();
  await api('ch.file.new', { uid: fuid, parts });
  V.busy++;
  try {
    for (let n = 0; n < parts; n++) {
      if (signal?.aborted) throw Object.assign(new Error('cancelled'), { code: 'cancelled', silent: true });
      const piece = new Uint8Array(await blob.slice(n * PIECE, (n + 1) * PIECE).arrayBuffer());
      await putPart(fuid, n, await sealPiece(key, n, piece));
      awake();
      onProgress((n + 1) / parts);
    }
  } finally { V.busy--; }
  return { fuid, name: name.slice(0, 200), mime, size: blob.size, key: k64, parts, w, h: hh, thumb };
}

const opened = new Map(); // fuid -> Blob (only while the page stays)
addEventListener('ch-lock', () => opened.clear());
/** The file of a message, fetched and opened (kept in memory for the next time). */
export async function fetchFile(f, onProgress = () => {}) {
  if (opened.has(f.fuid)) return opened.get(f.fuid);
  const key = await keyOf(f.key);
  const out = [];
  let parts = f.parts || 1;
  V.busy++;
  try {
    for (let n = 0; n < parts; n++) {
      const r = await getPart(f.fuid, n);
      parts = r.parts || parts;
      out.push(await openPiece(key, n, r.bytes));
      onProgress((n + 1) / parts);
    }
  } finally { V.busy--; }
  const blob = new Blob(out, { type: f.mime || 'application/octet-stream' });
  opened.set(f.fuid, blob);
  return blob;
}
export const isFetched = (f) => opened.has(f?.fuid);
export const label = (f) => `${f.name} · ${size(f.size || 0)}`;

// ------------------------------------------------------------------ the other apps of SavOffice

/** The app of the suite that reads a file of this kind (it takes it through SavOffice.handTo / fromDrive). */
const OPEN_WITH = [
  [/\.pdf$/i, 'savpdfs', 'SavPdfs'],
  [/\.(docx?|odt|rtf|md|markdown|html?|txt|savdoc)$/i, 'savdocuments', 'SavDocuments'],
  [/\.(xlsx|xlsm|xls|ods|csv|tsv|savspr)$/i, 'savspreadsheets', 'SavSpreadsheets'],
  [/\.(pptx?|odp|savpre)$/i, 'savpresentations', 'SavPresentations'],
  [/\.(vcf|vcard|savcon)$/i, 'savcontacts', 'SavContacts'],
  [/\.(ics|ical|savcal)$/i, 'savcalendar', 'SavCalendar'],
  [/\.(epub|fb2|savboo)$/i, 'savbooks', 'SavBooks'],
  [/\.(savdia|drawio)$/i, 'savdiagrams', 'SavDiagrams'],
  [/\.savwhi$/i, 'savwhiteboard', 'SavWhiteboard'],
  [/\.savnot$/i, 'savnotes', 'SavNotebooks'],
  [/\.savtas$/i, 'savtasks', 'SavTasks'],
  [/\.savfor$/i, 'savforms', 'SavForms'],
  [/\.savsch$/i, 'savschedules', 'SavSchedules'],
  [/\.savspl$/i, 'savsplits', 'SavSplits'],
  [/\.savrea$/i, 'savreads', 'SavReads'],
  [/\.savnew$/i, 'savnewsletters', 'SavNewsletters'],
  [/\.savinv$/i, 'savinvites', 'SavInvites'],
  [/\.(musicxml|mxl|mid|midi|savsco)$/i, 'savscores', 'SavScores'],
];
export const openerOf = (name) => { const x = OPEN_WITH.find(([re]) => re.test(name || '')); return x ? { app: x[1], name: x[2] } : null; };

/** The actions of the suite for the file of a message: [[icon, label, run]]. */
export function suiteActions(f) {
  const SO = window.SavOffice, out = [];
  const get = () => fetchFile(f);
  if (/\.savcha$/i.test(f.name || '')) out.push(['archive-arrow-up', t('import_title'), async () => (await import('./backup.js')).importDialog(new File([await get()], f.name))]);
  const op = openerOf(f.name);
  if (op && SO?.handTo) out.push(['external-link', t('open_in', { app: op.name }), async () => SO.handTo(op.app, await get(), f.name)]);
  out.push(['hard-drive', t('save_drive'), () => saveToDrive(f)]);
  if (SO?.convertible?.(f.name)) out.push(['arrow-right-left', t('convert_with'), async () => SO.convertFile(await get(), f.name)]);
  if (SO?.compressible?.(f.name)) out.push(['shrink', t('compress_with'), async () => SO.compressFile(await get(), f.name)]);
  return out;
}

/** The account in SavDrive (its cookie on this site): its csrf, when it can use the drive. */
async function driveMe() {
  const d = await fetch('../savdrive/api/?r=auth.me', { credentials: 'same-origin', cache: 'no-store' }).then((r) => r.json()).catch(() => null);
  return d?.user?.activated ? d : null;
}
/** A file of a chat kept in SavDrive (at the top of the drive, with the name it has; a name already there gets a number). */
export async function saveToDrive(f) {
  return saveBlobToDrive(await fetchFile(f), f.name);
}
/** Any file kept in SavDrive (a .savcha too). */
export async function saveBlobToDrive(blob, name) {
  const d = await driveMe();
  if (!d) { toast(t('drive_off'), 'neutral', { action: Object.assign(document.createElement('a'), { href: '../savdrive/', textContent: 'SavDrive', target: '_blank' }) }); return; }
  const f = { name };
  const post = async (r, body, query = '') => {
    const raw = body instanceof Blob;
    const res = await fetch('../savdrive/api/?r=' + r + query, { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': raw ? 'application/octet-stream' : 'application/json', 'X-CSRF-Token': d.csrf, 'X-Lang': getLang() }, body: raw ? body : JSON.stringify(body) });
    const j = await res.json().catch(() => ({ ok: false, error: 'server' }));
    if (!res.ok && j.error !== 'offset') throw Object.assign(new Error(j.error || 'server'), { code: j.error === 'quota' ? 'drive_full' : 'drive_failed' });
    return j;
  };
  const st = await post('upload.start', { name: f.name, size: blob.size, mime: blob.type, folder: null, conflict: 'rename' });
  if (!st.done) {
    let off = 0;
    for (;;) {
      const r = await post('upload.chunk', blob.slice(off, off + (st.chunk || 4194304)), `&id=${st.upload}&offset=${off}`);
      if (r.done) break;
      off = r.received;
    }
  }
  toast(t('saved_drive'), 'success', { action: Object.assign(document.createElement('a'), { href: '../savdrive/', textContent: t('open'), target: '_blank' }) });
}

/**
 * Several files of SavDrive sent here together («Send in SavChats» in SavDrive and SavPhotos: SavOffice.chatsDrive opens
 * ?drive=<id>,<id>…; one file comes as ?savdrive=<id>, through SavOffice.fromDrive). Each is read from SavDrive (same
 * site: its cookie goes with it), then sent in the chat the person chooses.
 */
export async function fromDriveIds() {
  const u = new URL(location.href);
  if (!u.searchParams.has('drive')) return [];
  const ids = [...new Set((u.searchParams.get('drive') || '').split(',').filter((x) => /^[A-Za-z0-9]{16}$/.test(x)))].slice(0, 30);
  u.searchParams.delete('drive');
  history.replaceState(history.state, '', u.pathname + u.search + u.hash); // a reload does not take them twice
  const panel = ids.length ? window.SavOffice?.loadPanel?.() : null;
  const files = [];
  let bad = 0;
  for (const [index, id] of ids.entries()) {
    try {
      panel?.set({ index, count: ids.length, name: '', got: 0, total: 0 });
      const r = await fetch('../savdrive/api/?r=file.get&open=1&id=' + id, { credentials: 'same-origin', cache: 'no-store' });
      if (!r.ok) throw new Error('drive');
      const name = decodeURIComponent((/filename\*=UTF-8''([^;]+)/.exec(r.headers.get('Content-Disposition') || '') || [])[1] || 'file');
      panel?.set({ name });
      const blob = window.SavOffice?.readBody ? await window.SavOffice.readBody(r, (got, total) => panel?.set({ got, total })) : await r.blob();
      files.push(new File([blob], name, { type: r.headers.get('Content-Type') || blob.type || '' }));
    } catch { bad++; }
  }
  panel?.close();
  if (bad) toast(t('drive_missing', { n: bad }), files.length ? 'warning' : 'danger');
  return files;
}

/** Files chosen in SavDrive, to send in a chat ([] when the window is closed). */
export async function fromDrive() {
  if (!window.SavOffice?.pickDrive) return [];
  return window.SavOffice.pickDrive({ multiple: true, title: t('from_drive') });
}
export const driveLabel = () => window.SavOffice?.driveLabel?.() || t('from_drive');
