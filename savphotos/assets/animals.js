/**
 * Animal recognition, in this browser: COCO-SSD (SSDLite MobileNet v2, Apache-2.0, vendor/coco-ssd/, about 18 MB, served by
 * SavPhotos itself and loaded only when there are photos to look at) runs on the TensorFlow.js inside face-api and finds dogs,
 * cats, birds, horses… in the small picture of each photo. Only their kinds go to the server (photos.animals.set): it tells
 * that a photo has a dog, never which dog. Off in the settings: nothing is looked at, the animals found go away.
 *   kickAnimals(): as kickFaces, the photos never looked at, a few at a time, newest first; a 'savphotos-animals' event
 *   {left} for each, {left: 0, done: true} at the end.
 *   animalsPage(): the page Animals, a card for each kind; a card opens its photos (#/animal/<kind>).
 */
import { api, thumbBg, thumbFor, thumbMissing, whenQuiet } from './store.js';
import { commands, frame, go, prefs } from './account.js';
import { btn, empty, errText, h, icon, installed, put } from './ui.js';
import { getLang, t } from './i18n.js';
import { picture, tfModule } from './faces.js';
import { scanNote, scanning, turn } from './share.js';

const MODEL = new URL('../vendor/coco-ssd/model/model.json', import.meta.url).href;
// the classes of COCO (the index of the model + 1) that are animals; a higher bar for the rare ones (a toy, a statue, a
// picture on a wall is not a bear)
const KINDS = { 16: 'bird', 17: 'cat', 18: 'dog', 19: 'horse', 20: 'sheep', 21: 'cow', 22: 'elephant', 23: 'bear', 24: 'zebra', 25: 'giraffe' };
const MIN = { bird: 0.55, cat: 0.55, dog: 0.55, horse: 0.6, sheep: 0.6, cow: 0.6, elephant: 0.7, bear: 0.75, zebra: 0.7, giraffe: 0.7 };
const MIN_AREA = 0.008; // a box smaller than this part of the photo is too far to tell
export const ANIMAL_KINDS = Object.values(KINDS);
export const ANIMAL_ICONS = { dog: 'dog', cat: 'cat', bird: 'bird', horse: 'paw-print', sheep: 'paw-print', cow: 'paw-print', elephant: 'paw-print', bear: 'paw-print', zebra: 'paw-print', giraffe: 'paw-print' };
export const animalName = (k) => t('an_' + k);

let model = null, loading = null, running = false, again = false, idleUntil = 0;
const tried = new Set(); // photos already tried in this page: never asked again in a loop (as faces.js)

export const animalsOn = () => prefs().animals !== false;
export const animalsBusy = () => running;

async function load() {
  if (model) return model;
  loading ??= (async () => { const m = await tfModule(); model = { tf: m.tf, g: await m.tf.loadGraphModel(MODEL) }; return model; })();
  try { return await loading; } catch (e) { loading = null; throw e; }
}

/** The small picture of a photo (480 px: more than the model looks at, 300 px); the photo itself when there is none */
async function small(x) {
  // asked with the others (40 in one request, kept in the browser); one known to be missing: the photo is not read either
  if (thumbMissing(x)) throw Object.assign(new Error('thumb'), { code: 404 });
  try { return await createImageBitmap(await thumbBg(x)); } catch (e) { if (e.code === 404) throw e; }
  return picture(x);
}

/** The kinds of animal in one photo: ['dog', 'cat'…] */
async function look(x) {
  const { tf, g } = await load();
  let bmp;
  try { bmp = await small(x); } catch { return []; }
  const k = Math.min(1, 640 / Math.max(bmp.width, bmp.height)), W = Math.max(1, Math.round(bmp.width * k)), H = Math.max(1, Math.round(bmp.height * k));
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
  c.getContext('2d').drawImage(bmp, 0, 0, W, H);
  bmp.close?.();
  const input = tf.tidy(() => tf.expandDims(tf.browser.fromPixels(c)));
  let out;
  try { out = await g.executeAsync(input); } finally { input.dispose(); }
  // as COCO-SSD: the first output, the score of each class for each box; the second, the boxes (top, left, bottom, right; 0..1)
  const [sT, bT] = out, n = sT.shape[1], nc = sT.shape[2];
  const scores = await sT.data(), boxes = await bT.data();
  tf.dispose(out);
  const found = new Set();
  for (let i = 0; i < n; i++) {
    let best = 0, cls = -1;
    for (let j = 0; j < nc; j++) { const v = scores[i * nc + j]; if (v > best) { best = v; cls = j; } }
    const kind = KINDS[cls + 1];
    if (!kind || best < MIN[kind]) continue;
    const [y0, x0, y1, x1] = boxes.subarray(i * 4, i * 4 + 4);
    if ((y1 - y0) * (x1 - x0) >= MIN_AREA) found.add(kind);
  }
  return [...found];
}

export async function kickAnimals(asked = false) {
  if (!animalsOn()) return;
  if (asked) { idleUntil = 0; tried.clear(); }
  if (running) { again = true; return; }
  if (Date.now() < idleUntil) return;
  running = true;
  scanning('animals', true);
  let left = 0, progress = false;
  try {
    do {
      again = false;
      for (;;) {
        if (!animalsOn()) return;
        await whenQuiet();
        const r = await api('photos.animals.todo', undefined, { limit: 12 + Math.min(28, tried.size) }, { bg: true });
        left = r.left;
        const items = r.items.filter((x) => !tried.has(x.id + ':' + x.v));
        if (!items.length) break;
        for (const x of items) {
          if (!animalsOn()) return;
          tried.add(x.id + ':' + x.v);
          await whenQuiet(); // what you look at first: the grid, the pages, the uploads
          let kinds = [], seen;
          const cats = await import('./cats.js');
          // its turn among the recognitions (share.js), then the photo; and the look the corrections by hand are learnt
          // from: made with the kinds of photo, with those off here
          try {
            await turn('animals', async () => {
              kinds = await look(x);
              if (!cats.catsOn()) { try { seen = await cats.lookOf(x); } catch { /* without: the model alone */ } }
            });
          } catch (e) { if (!model) throw e; } // the model did not load: stop, another time
          // found: what the server kept (the model, corrected by what was learnt and said by hand)
          try { kinds = (await api('photos.animals.set', { id: x.id, v: x.v, kinds, look: seen }, {}, { bg: true })).kinds ?? kinds; progress = true; } catch (e) { if (e.code === 'network' || e.code === 'rate_limited') throw e; continue; }
          dispatchEvent(new CustomEvent('savphotos-animals', { detail: { left: --left, found: kinds } }));
        }
      }
    } while (again);
  } catch (e) {
    if (e?.code !== 'network') console.warn('animals', e);
  } finally {
    running = false;
    scanning('animals', false);
    if (!progress) idleUntil = Date.now() + 5 * 60 * 1000;
    dispatchEvent(new CustomEvent('savphotos-animals', { detail: { left: Math.max(0, left), done: true } }));
  }
}

// ------------------------------------------------------------------ the page Animals

export async function animalsPage(root) {
  let gone = false, data = null;
  const head = h('div.dhead', h('h1', t('animals'))), note = h('div.lnote'), box = h('div.anbox');
  const main = h('main.hmain.dmain', head, note, box);
  frame(root, 'animals', main, { cls: 'photos' });
  document.title = t('animals') + ' – SavPhotos';
  commands([t('animals'), [['refresh-cw', t('look_again'), () => kickAnimals(true)]]]);
  // at once: what is going on and where (the first answer can take a moment)
  const busy = (what) => put(note, h('sav-alert', { variant: 'neutral' }, h('sav-spinner', { slot: 'icon' }), h('b', what), h('small.muted', ' ' + t('animals_local'))));
  busy(t('animals_wait'));
  put(box, h('div.plgrid', Array.from({ length: 4 }, () => h('sav-skeleton', { shape: 'rect', style: 'height:12rem;border-radius:16px' }))));
  async function load() {
    try { data = await api('photos.animals'); } catch (e) { if (!gone) { put(note); put(box, h('div.dempty', empty('cloud-off', errText(e)))); } return; }
    if (gone) return;
    draw();
    if (data.on && data.left > 0 && !running) kickAnimals();
  }
  function drawNote() {
    if (!data?.on || !data.left) { put(note); return; }
    put(note, scanNote('animals', data.left, t(data.left === 1 ? 'animals_left_1' : 'animals_left', { n: data.left.toLocaleString((getLang() === 'it' ? 'it-IT' : 'en-GB')) }), t('animals_local')));
  }
  function draw() {
    put(head, h('h1', t('animals')), data.total ? h('small.dcount', t(data.total === 1 ? 'n_photos_1' : 'n_photos', { n: data.total.toLocaleString((getLang() === 'it' ? 'it-IT' : 'en-GB')) })) : null);
    drawNote();
    if (!data.on) { put(box, h('div.dempty', empty('paw-print', t('animals_off'), t('animals_off_t'), btn(t('open_settings'), { icon: 'settings', onclick: () => go('#/settings/photos') })))); return; }
    if (!data.kinds.length) { put(box, h('div.dempty', empty('paw-print', t('no_animals'), data.left ? t('no_animals_wait') : t('no_animals_t')))); return; }
    // a card for each kind, as the places: its newest photo, its name, how many photos
    const card = (k) => {
      const a = h('a.plcard', { href: '#/animal/' + k.kind },
        (() => { const im = h('span.plimg'); thumbFor(k.cover).then((u) => { im.style.backgroundImage = `url("${u}")`; }, () => im.append(icon('image'))); return im; })(),
        h('span.pltext', h('b', icon(ANIMAL_ICONS[k.kind] || 'paw-print'), ' ', animalName(k.kind)), h('small', t(k.count === 1 ? 'n_photos_1' : 'n_photos', { n: k.count.toLocaleString((getLang() === 'it' ? 'it-IT' : 'en-GB')) }))));
      a.soMenu = () => [['folder-open', t('open_place'), () => go('#/animal/' + k.kind)], installed ? null : ['app-window', t('new_tab'), () => window.open(a.href, '_blank', 'noopener')]];
      return a;
    };
    put(box, h('p.muted.small', t('animals_t')), h('div.plgrid', data.kinds.map(card)));
  }
  let refresh = 0;
  const progress = (e) => {
    if (!data || gone) return;
    data.left = e.detail.left;
    drawNote();
    if (e.detail.done || (e.detail.found?.length && ++refresh % 4 === 0)) load();
  };
  addEventListener('savphotos-animals', progress);
  addEventListener('savphotos-share', drawNote); // paused, resumed, waiting for the faces
  await load();
  return () => { gone = true; removeEventListener('savphotos-animals', progress); removeEventListener('savphotos-share', drawNote); };
}
