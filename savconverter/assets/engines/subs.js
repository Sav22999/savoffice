/**
 * SavConverter — subtitles, read and written here (they are text): SubRip (.srt), WebVTT (.vtt), Advanced SubStation
 * (.ass, and the older .ssa when reading), YouTube (.sbv); out also as plain text (.txt, the lines one after the other).
 *
 *   convertSubs(file, from, to) → {blob, ext}
 *   readSubs(text, from) → [{start, end, text}]   start and end in milliseconds; text with \n between lines and only
 *                                                  <i>, <b>, <u> kept as marks
 *   writeSubs(cues, to) → string
 *
 * The subtitles of a video file (Matroska, MP4…) come out through ffmpeg instead (engines/media.js).
 */
const err = (code) => Object.assign(new Error(code), { code });
const MIME = { srt: 'application/x-subrip', vtt: 'text/vtt', ass: 'text/x-ssa', sbv: 'text/plain', txt: 'text/plain' };

/** 01:02:03,456 · 02:03.456 · 0:01:02.45 (centiseconds in ASS) → milliseconds. */
function ms(s) {
  const m = /^\s*(?:(\d+):)?(\d{1,2}):(\d{1,2})(?:[.,](\d{1,3}))?\s*$/.exec(s);
  if (!m) return null;
  const frac = m[4] ? +m[4].padEnd(3, '0') : 0;
  return ((+m[1] || 0) * 3600 + +m[2] * 60 + +m[3]) * 1000 + frac;
}
const two = (n) => String(n).padStart(2, '0');
/** milliseconds → 00:01:02,345 (SRT, sep ',') · 00:01:02.345 (VTT) · 0:01:02.34 (ASS) · 0:01:02.345 (SBV) */
function stamp(t, kind) {
  t = Math.max(0, Math.round(t));
  const h = Math.floor(t / 3600000), m = Math.floor(t / 60000) % 60, s = Math.floor(t / 1000) % 60, f = t % 1000;
  if (kind === 'ass') return `${h}:${two(m)}:${two(s)}.${two(Math.floor(f / 10))}`;
  if (kind === 'sbv') return `${h}:${two(m)}:${two(s)}.${String(f).padStart(3, '0')}`;
  return `${two(h)}:${two(m)}:${two(s)}${kind === 'srt' ? ',' : '.'}${String(f).padStart(3, '0')}`;
}

/** The marks kept between formats: <i>, <b>, <u>; the rest of the tags (fonts, voices, classes) go. */
const cleanTags = (s) => s.replace(/<(\/?)([ibu])(?:\.[^>]*)?>/gi, (x, c, t) => `\u0001${c}${t.toLowerCase()}\u0002`).replace(/<[^>]*>/g, '').replace(/\u0001/g, '<').replace(/\u0002/g, '>');
const ent = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');

function readTimed(text, arrow) {
  const out = [];
  for (const block of text.replace(/\r\n?/g, '\n').split(/\n{2,}/)) {
    const lines = block.split('\n').filter((l, i) => i || l.trim());
    const at = lines.findIndex((l) => arrow.test(l));
    if (at < 0) continue;
    const [a, b] = lines[at].split(arrow), start = ms(a), end = ms(String(b).trim().split(/\s+/)[0]);
    if (start === null || end === null) continue;
    const body = lines.slice(at + 1).join('\n').trim();
    if (body) out.push({ start, end: Math.max(end, start), text: cleanTags(ent(body)) });
  }
  return out;
}

/** ASS and SSA: the lines of [Events] in the order its Format line gives. */
function readAss(text) {
  const out = [];
  let order = null, inEvents = false;
  for (const raw of text.replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trim();
    if (/^\[.+\]$/.test(line)) { inEvents = /^\[events\]$/i.test(line); continue; }
    if (!inEvents) continue;
    if (/^format\s*:/i.test(line)) { order = line.replace(/^format\s*:/i, '').split(',').map((x) => x.trim().toLowerCase()); continue; }
    if (!/^dialogue\s*:/i.test(line)) continue;
    const f = order || ['layer', 'start', 'end', 'style', 'name', 'marginl', 'marginr', 'marginv', 'effect', 'text'];
    const parts = line.replace(/^dialogue\s*:/i, '').split(','), cells = [...parts.slice(0, f.length - 1), parts.slice(f.length - 1).join(',')];
    const get = (k) => cells[f.indexOf(k)] ?? '', start = ms(get('start')), end = ms(get('end'));
    if (start === null || end === null) continue;
    // the codes of ASS: {\i1}…{\i0} kept as marks, the rest dropped; \N a new line, \h a space
    const body = get('text').replace(/\{\\([ibu])1\}/g, '<$1>').replace(/\{\\([ibu])0\}/g, '</$1>').replace(/\{[^}]*\}/g, '').replace(/\\N/g, '\n').replace(/\\n/g, ' ').replace(/\\h/g, ' ').trim();
    if (body) out.push({ start, end: Math.max(end, start), text: body });
  }
  return out.sort((a, b) => a.start - b.start);
}

/** YouTube: "0:00:01.000,0:00:03.500" then the text. */
const readSbv = (text) => readTimed(text.replace(/^(\d+:\d{2}:\d{2}\.\d{3}),(\d+:\d{2}:\d{2}\.\d{3})$/gm, '$1 --> $2'), /\s*-->\s*/);

export function readSubs(text, from) {
  text = String(text).replace(/^\ufeff/, '');
  if (from === 'ass') return readAss(text);
  if (from === 'sbv') return readSbv(text);
  if (from === 'vtt') return readTimed(text.replace(/^WEBVTT[^\n]*\n/, '').replace(/^(NOTE|STYLE|REGION)\b[\s\S]*?(\n\n|$)/gm, ''), /\s*-->\s*/);
  return readTimed(text, /\s*-->\s*/);
}

export function writeSubs(cues, to) {
  const plain = (s) => s.replace(/<[^>]*>/g, '');
  if (to === 'srt') return cues.map((c, i) => `${i + 1}\n${stamp(c.start, 'srt')} --> ${stamp(c.end, 'srt')}\n${c.text}\n`).join('\n');
  if (to === 'vtt') return 'WEBVTT\n\n' + cues.map((c) => `${stamp(c.start, 'vtt')} --> ${stamp(c.end, 'vtt')}\n${c.text.replace(/&/g, '&amp;').replace(/<(?!\/?[ibu]>)/g, '&lt;')}\n`).join('\n');
  if (to === 'sbv') return cues.map((c) => `${stamp(c.start, 'sbv')},${stamp(c.end, 'sbv')}\n${plain(c.text)}\n`).join('\n');
  if (to === 'txt') return cues.map((c) => plain(c.text).replace(/\n/g, ' ')).join('\n') + '\n';
  if (to === 'ass') {
    const head = '[Script Info]\nScriptType: v4.00+\nPlayResX: 1920\nPlayResY: 1080\nScaledBorderAndShadow: yes\nWrapStyle: 0\n\n'
      + '[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\n'
      + 'Style: Default,Arial,64,&H00FFFFFF,&H000000FF,&H00000000,&H80000000,0,0,0,0,100,100,0,0,1,3,1,2,80,80,60,1\n\n'
      + '[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n';
    const body = (s) => s.replace(/<([ibu])>/g, '{\\$11}').replace(/<\/([ibu])>/g, '{\\$10}').replace(/<[^>]*>/g, '').replace(/\n/g, '\\N');
    return head + cues.map((c) => `Dialogue: 0,${stamp(c.start, 'ass')},${stamp(c.end, 'ass')},Default,,0,0,0,,${body(c.text)}`).join('\n') + '\n';
  }
  throw err('no_route');
}

export async function convertSubs(file, from, to) {
  if (file.size > 20e6) throw err('file_big');
  const cues = readSubs(await file.text(), from);
  if (!cues.length) throw err('no_subs');
  return { blob: new Blob([(to === 'ass' ? '\ufeff' : '') + writeSubs(cues, to)], { type: MIME[to] + ';charset=utf-8' }), ext: to };
}
