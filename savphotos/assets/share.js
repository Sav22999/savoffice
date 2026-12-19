/**
 * SavPhotos: the recognitions share this device. Faces, animals and kinds of photo each look at the photos with their own
 * model (faces.js, animals.js, cats.js); run together, they would slow each other down, faces most of all. Here one model works
 * at a time, and the next to work is the one that used least of its share of the time: faces 2, animals 1, kinds 1 (half the
 * time to the faces, a quarter to each of the others; once the faces are done, half each; and so on).
 *
 * Chosen in the settings (prefs):
 *   scanOrder: 'share' (the default, as above) or 'faces' (faces first: animals and kinds wait until no face is left to look for)
 *   scanPaused: ['faces', 'animals', 'cats']: those wait until they are resumed (what was found stays)
 *
 *   turn(what, job): waits for the turn of 'faces' | 'animals' | 'cats', then runs job() (one photo) and counts its time
 *   scanning(what, on): a recognition starts or stops looking (its loop), to know what the others wait for
 *   scanState(what): 'paused' | 'waiting' (for the faces to finish) | null
 *   setPaused(what, on): pauses or resumes one, saved in the prefs
 *   shareStats(): the time each one used so far (ms)
 *   reshare(): the settings changed: who may work now. A 'savphotos-share' event whenever the state of one may have changed
 *   scanNote(what, left, text, help): the note on top of People, Animals and Kinds while photos are left: looking (with
 *     Pause, and about how long it still needs), paused (with Resume) or waiting for the faces
 *   pace(opts) / leftText(p, left): an estimate of the time left (../../assets/savoffice/eta.js), as a sentence ('' when it
 *     cannot tell yet); also used while the dates are read (library.js) and the photos prepared for Duplicates (dupes.js)
 */
import { prefs, setPrefs } from './account.js';
import { btn, h, icon } from './ui.js';
import { getLang, t } from './i18n.js';
import { duration, eta } from '../../assets/savoffice/eta.js';

export const SCANS = ['faces', 'animals', 'cats'];
const WEIGHT = { faces: 2, animals: 1, cats: 1 };
const used = { faces: 0, animals: 0, cats: 0 }; // time used (ms) / weight
const spent = { faces: 0, animals: 0, cats: 0 }; // time used (ms), as it was
const waiting = new Map(); // what -> {ok: start its turn, since: when it asked}
const seen = {}; // what -> when it last asked for or ended a turn
const HOLD = 1500, AWAY = 5000, DEBT = 1000; // ms: how long a turn is kept for one behind; away this long, it starts level; owed at most
let holdTimer = 0;
const looking = new Set(); // the recognitions whose loop runs (scanning)
let busy = null; // the one working now

const idle = () => new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(() => r(), { timeout: 1500 }) : setTimeout(r, 60)));
const paused = (what) => (Array.isArray(prefs().scanPaused) ? prefs().scanPaused : []).includes(what);

export function scanState(what) {
  if (paused(what)) return 'paused';
  if (what !== 'faces' && prefs().scanOrder === 'faces' && looking.has('faces') && !paused('faces') && prefs().faces !== false) return 'waiting';
  return null;
}

export async function turn(what, job) {
  // back after a pause or a while away (nothing to look at, the page busy): no time owed to it, it starts level with the others;
  // otherwise at most DEBT owed (no long burst of one after a short break)
  const now = performance.now();
  level(what, now - (seen[what] ?? -Infinity) > AWAY || paused(what) ? 0 : DEBT);
  seen[what] = now;
  // faces first: the faces start looking now, if they have anything to look at (when they have nothing, they stop at once)
  if (what !== 'faces' && prefs().scanOrder === 'faces' && prefs().faces !== false && !looking.has('faces')) {
    try { (await import('./faces.js')).kickFaces(); } catch { /* not loaded: the others go on */ }
  }
  await idle(); // what you do first: the page (before the turn: the others are not kept waiting meanwhile)
  await new Promise((ok) => { waiting.set(what, { ok, since: performance.now() }); pump(); });
  try {
    const t0 = performance.now();
    try { return await job(); } finally { const ms = performance.now() - t0; spent[what] += ms; used[what] += ms / WEIGHT[what]; }
  } finally {
    seen[what] = performance.now();
    busy = null;
    pump();
  }
}

/** Level with the others at work, but for at most debt: what it did not use while away is not owed to it */
function level(what, debt) {
  const others = SCANS.filter((k) => k !== what && (waiting.has(k) || busy === k || performance.now() - (seen[k] ?? -Infinity) < AWAY));
  if (others.length) used[what] = Math.max(used[what], Math.min(...others.map((k) => used[k])) - debt);
}

function pump() {
  clearTimeout(holdTimer);
  if (busy) return;
  const ready = [...waiting.keys()].filter((k) => !scanState(k)).sort((a, b) => used[a] - used[b]);
  if (!ready.length) return;
  const next = ready[0], since = waiting.get(next).since, now = performance.now();
  // one behind on its share that has just finished a photo (it asks for the next one in a moment): kept for it a little
  const owed = SCANS.some((k) => k !== next && !waiting.has(k) && !scanState(k) && looking.has(k) && used[k] < used[next] && now - (seen[k] ?? -Infinity) < HOLD);
  if (owed && now - since < HOLD) { holdTimer = setTimeout(pump, HOLD - (now - since) + 5); return; }
  busy = next;
  const { ok } = waiting.get(next);
  waiting.delete(next);
  ok();
}

/** The time each recognition used since SavPhotos was opened, in ms: {faces, animals, cats} */
export const shareStats = () => ({ ...spent });

export function scanning(what, on) {
  if (on === looking.has(what)) return;
  if (on) looking.add(what); else { looking.delete(what); paces[what].reset(); }
  reshare();
}

export function reshare() {
  pump();
  dispatchEvent(new CustomEvent('savphotos-share'));
}

export async function setPaused(what, on) {
  const list = (Array.isArray(prefs().scanPaused) ? prefs().scanPaused : []).filter((k) => k !== what && SCANS.includes(k));
  if (on) list.push(what);
  const p = setPrefs({ scanPaused: list });
  reshare(); // at once: the prefs are already changed here
  await p;
}

// the pace of each recognition: the photos it finished in the last 3 minutes of real time, so its share of the device
// (the others working too) is in it. Each 'savphotos-<what>' event without done is one photo finished.
export const pace = (o) => eta({ windowMs: 180000, minMs: 20000, minUnits: 3, ...o });
export const leftText = (p, left) => { const s = p.left(left); return s == null ? '' : t('scan_eta', { t: duration(s) }); };
const paces = Object.fromEntries(SCANS.map((k) => [k, pace()]));
const finished = { faces: 0, animals: 0, cats: 0 };
for (const k of SCANS) addEventListener('savphotos-' + k, (e) => { if (!e.detail?.done) paces[k].add(++finished[k]); });
// in the background the browser slows the page down (or stops it): the pace starts again when it comes back
document.addEventListener('visibilitychange', () => { if (document.hidden) for (const k of SCANS) paces[k].reset(); });

export function scanNote(what, left, text, help) {
  if (!left) return null;
  const n = left.toLocaleString((getLang() === 'it' ? 'it-IT' : 'en-GB')), state = scanState(what);
  const one = left === 1 ? '_1' : '';
  const toggle = (on) => btn(t(on ? 'scan_pause' : 'scan_resume'), { size: 'sm', appearance: on ? 'ghost' : 'outline', icon: on ? 'pause' : 'play', onclick: () => setPaused(what, on) });
  if (state) paces[what].reset(); // paused or waiting: the time it stands still is not its pace
  if (state === 'paused') return h('sav-alert.scannote', { variant: 'neutral' }, icon('pause', { slot: 'icon' }), h('span', t('scan_paused' + one, { n })), ' ', toggle(false));
  if (state === 'waiting') return h('sav-alert.scannote', { variant: 'neutral' }, icon('clock', { slot: 'icon' }), h('span', t('scan_waiting' + one, { n })), ' ', toggle(true));
  // about how long it still needs, once it has looked at a few photos (only while it is looking: not while it rests)
  const togo = looking.has(what) ? leftText(paces[what], left) || t('scan_eta_wait') : '';
  return h('sav-alert.scannote', { variant: 'neutral' }, h('sav-spinner', { slot: 'icon' }), h('b', text), togo ? h('span.scaneta', ' ' + togo) : null, help ? h('small.muted', ' ' + help) : null, ' ', toggle(true));
}
