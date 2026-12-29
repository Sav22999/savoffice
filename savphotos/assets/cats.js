/**
 * The kinds of photo, in this browser: MobileNet v2 (ImageNet, Apache-2.0, vendor/mobilenet/, about 14 MB, served by SavPhotos
 * itself and loaded only when there are photos to look at) runs on the TensorFlow.js inside face-api and tells landscapes,
 * food, plants, cities, vehicles and documents in the small picture of each photo; screenshots come from the file (its name,
 * a PNG with no camera at the size of a screen). Only the kinds go to the server (photos.cats.set), with the look of the photo
 * (its 32 likeliest things for MobileNet, 96 bytes: what the corrections by hand are learnt from, see learn_* in
 * savdrive/lib/photos.php; never the photo). People and animals come
 * from what is found already (faces, animals). Off in the settings: nothing is looked at, the kinds seen go away.
 *   kickCats(): as kickAnimals, the photos never looked at, a few at a time, newest first; a 'savphotos-cats' event {left}
 *   for each, {left: 0, done: true} at the end.
 *   catsPage(): the page Kinds, a card for each kind; a card opens its photos (#/cat/<kind>).
 */
import { api, thumbBg, thumbFor, thumbMissing, whenQuiet } from './store.js';
import { commands, frame, go, prefs } from './account.js';
import { btn, empty, errText, h, icon, installed, put } from './ui.js';
import { getLang, t } from './i18n.js';
import { picture, tfModule } from './faces.js';
import { scanNote, scanning, turn } from './share.js';

const MODEL = new URL('../vendor/mobilenet/model/model.json', import.meta.url).href;
// the classes of ImageNet (0..999; the model gives 1001 scores, the first for "nothing") that make each kind, and how sure
// the model must be of them together
const GROUPS = {"landscape":[449,460,500,525,649,672,718,915,970,972,973,974,975,976,977,978,979,980],"food":[415,441,467,469,504,544,567,582,659,762,809,849,859,891,907,909,923,924,925,926,927,928,929,930,931,932,933,934,935,936,937,938,939,940,941,942,943,944,945,946,947,948,949,950,951,952,953,954,955,956,957,959,960,961,962,963,964,965,966,967,968,969],"plants":[580,738,883,984,985,987,988,989,990,991,992,993,994,995,996,997,998],"city":[424,437,442,454,483,497,498,509,538,562,637,663,668,682,698,704,706,707,727,743,788,821,829,832,835,839,853,858,860,863,865,873,874,880,888,900,919,920],"vehicles":[403,404,405,407,408,436,444,466,468,472,475,479,484,510,511,547,554,555,561,565,569,573,575,576,581,586,609,625,627,628,654,656,661,665,670,671,675,705,717,734,751,757,779,780,802,812,814,817,820,833,847,864,866,867,870,871,895,908,914],"documents":[446,549,692,769,781,798,916,917,918,921,922]};
const MIN = { landscape: 0.3, food: 0.35, plants: 0.4, city: 0.35, vehicles: 0.4, documents: 0.4 };
const WEB_SITE = 916; // "web site": a page or an app on a screen
// the size of the screens of phones, tablets and computers (either way round): a PNG with no camera at one of them
const SCREENS = new Set([640, 720, 750, 768, 800, 828, 1024, 1080, 1125, 1170, 1179, 1200, 1242, 1280, 1284, 1290, 1334, 1366, 1440, 1536, 1600, 1620, 1668, 1792, 1920, 2048, 2160, 2224, 2388, 2436, 2532, 2556, 2560, 2622, 2688, 2732, 2778, 2796, 2880, 3024, 3200, 3840]);
const SHOT_NAME = /screen ?shot|screenshot|schermata|bildschirmfoto|captura|capture d.(é|e)cran|^scr_?\d|^screen_/i;

export const CAT_KINDS = ['people', 'animals', 'landscape', 'food', 'plants', 'city', 'vehicles', 'documents', 'screenshots'];
export const CAT_ICONS = { people: 'smile', animals: 'paw-print', landscape: 'mountain', food: 'utensils', plants: 'flower-2', city: 'landmark', vehicles: 'car', documents: 'file-text', screenshots: 'monitor-smartphone' };
export const catName = (k) => t('cat_' + k);
export const catsOn = () => prefs().cats !== false;

let model = null, loading = null, running = false, again = false, idleUntil = 0;
const tried = new Set();

async function load() {
  if (model) return model;
  loading ??= (async () => { const m = await tfModule(); model = { tf: m.tf, g: await m.tf.loadGraphModel(MODEL) }; return model; })();
  try { return await loading; } catch (e) { loading = null; throw e; }
}

async function small(x) {
  if (thumbMissing(x)) throw Object.assign(new Error('thumb'), { code: 404 });
  try { return await createImageBitmap(await thumbBg(x)); } catch (e) { if (e.code === 404) throw e; }
  return picture(x);
}

/** A screenshot, from the file alone: its name, or a PNG with no camera as big as a screen */
const isShot = (x) => SHOT_NAME.test(x.name || '') || (x.mime === 'image/png' && !x.camera && x.w && x.h && (SCREENS.has(x.w) || SCREENS.has(x.h)) && Math.max(x.w, x.h) / Math.min(x.w, x.h) >= 1.3);

/** What MobileNet sees in a picture: the probability of each of its 1001 classes (0: nothing; i + 1: class i of ImageNet) */
async function probs(bmp) {
  const { tf, g } = await load();
  // the square in the middle, at the size the model looks at (224)
  const side = Math.min(bmp.width, bmp.height), c = Object.assign(document.createElement('canvas'), { width: 224, height: 224 });
  c.getContext('2d').drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, 224, 224);
  const input = tf.tidy(() => tf.expandDims(tf.div(tf.cast(tf.browser.fromPixels(c), 'float32'), 255)));
  try { const out = g.execute(input); const p = await tf.tidy(() => tf.softmax(out)).data(); tf.dispose(out); return p; } finally { input.dispose(); }
}

/** The look of a picture, as kept (base64): its 32 likeliest classes, each 2 bytes (the class) and 1 (√probability × 255) */
function lookBytes(p) {
  const top = Array.from(p.keys()).sort((a, b) => p[b] - p[a]).slice(0, 32), out = new Uint8Array(96);
  top.forEach((c, i) => { out[i * 3] = c & 255; out[i * 3 + 1] = c >> 8; out[i * 3 + 2] = Math.round(Math.sqrt(p[c]) * 255); });
  let s = '';
  for (const b of out) s += String.fromCharCode(b);
  return btoa(s);
}

/** The look of one photo alone (animal recognition, when the kinds of photo are off), or null */
export async function lookOf(x) {
  const bmp = await small(x);
  try { return lookBytes(await probs(bmp)); } finally { bmp.close?.(); }
}

/** The kinds of one photo, and its look: {kinds: ['landscape', 'food'…], look} */
async function look(x) {
  const shot = isShot(x);
  let bmp;
  try { bmp = await small(x); } catch { return { kinds: shot ? ['screenshots'] : [], look: null }; }
  let p;
  try { p = await probs(bmp); } finally { bmp.close?.(); }
  const sum = (ids) => ids.reduce((a, i) => a + p[i + 1], 0);
  const out = new Set();
  for (const [k, ids] of Object.entries(GROUPS)) if (sum(ids) >= MIN[k]) out.add(k);
  if (shot || (x.mime === 'image/png' && !x.camera && p[WEB_SITE + 1] >= 0.25)) { out.add('screenshots'); out.delete('documents'); }
  return { kinds: [...out], look: lookBytes(p) };
}

export async function kickCats(asked = false) {
  if (!catsOn()) return;
  if (asked) { idleUntil = 0; tried.clear(); }
  if (running) { again = true; return; }
  if (Date.now() < idleUntil) return;
  running = true;
  scanning('cats', true);
  let left = 0, progress = false;
  try {
    do {
      again = false;
      for (;;) {
        if (!catsOn()) return;
        await whenQuiet();
        const r = await api('photos.cats.todo', undefined, { limit: 12 + Math.min(28, tried.size) }, { bg: true });
        left = r.left;
        const items = r.items.filter((x) => !tried.has(x.id + ':' + x.v));
        if (!items.length) break;
        for (const x of items) {
          if (!catsOn()) return;
          tried.add(x.id + ':' + x.v);
          await whenQuiet();
          let kinds = [];
          let seen = null;
          // its turn among the recognitions (share.js), then the photo
          try { ({ kinds, look: seen } = await turn('cats', () => look(x))); } catch (e) { if (!model) throw e; }
          // found: what the server kept (the model, corrected by what was learnt and said by hand)
          try { kinds = (await api('photos.cats.set', { id: x.id, v: x.v, kinds, look: seen }, {}, { bg: true })).kinds ?? kinds; progress = true; } catch (e) { if (e.code === 'network' || e.code === 'rate_limited') throw e; continue; }
          dispatchEvent(new CustomEvent('savphotos-cats', { detail: { left: --left, found: kinds } }));
        }
      }
    } while (again);
  } catch (e) {
    if (e?.code !== 'network') console.warn('cats', e);
  } finally {
    running = false;
    scanning('cats', false);
    if (!progress) idleUntil = Date.now() + 5 * 60 * 1000;
    dispatchEvent(new CustomEvent('savphotos-cats', { detail: { left: Math.max(0, left), done: true } }));
  }
}

// ------------------------------------------------------------------ the page Kinds

export async function catsPage(root) {
  let gone = false, data = null;
  const head = h('div.dhead', h('h1', t('cats'))), note = h('div.lnote'), box = h('div.anbox');
  const main = h('main.hmain.dmain', head, note, box);
  frame(root, 'cats', main, { cls: 'photos' });
  document.title = t('cats') + ' – SavPhotos';
  commands([t('cats'), [['refresh-cw', t('look_again'), () => kickCats(true)]]]);
  put(box, h('div.plgrid', Array.from({ length: 4 }, () => h('sav-skeleton', { shape: 'rect', style: 'height:12rem;border-radius:16px' }))));
  async function load() {
    try { data = await api('photos.cats'); } catch (e) { if (!gone) { put(note); put(box, h('div.dempty', empty('cloud-off', errText(e)))); } return; }
    if (gone) return;
    draw();
    if (data.on && data.left > 0 && !running) kickCats();
  }
  function drawNote() {
    if (!data?.on || !data.left) { put(note); return; }
    put(note, scanNote('cats', data.left, t(data.left === 1 ? 'cats_left_1' : 'cats_left', { n: data.left.toLocaleString((getLang() === 'it' ? 'it-IT' : 'en-GB')) }), t('cats_local')));
  }
  function draw() {
    drawNote();
    if (!data.on) { put(box, h('div.dempty', empty('shapes', t('cats_off'), t('cats_off_t'), btn(t('open_settings'), { icon: 'settings', onclick: () => go('#/settings/photos') })))); return; }
    if (!data.kinds.length) { put(box, h('div.dempty', empty('shapes', t('no_cats'), data.left ? t('no_cats_wait') : t('no_cats_t')))); return; }
    const card = (k) => {
      const a = h('a.plcard', { href: '#/cat/' + k.kind },
        (() => { const im = h('span.plimg'); thumbFor(k.cover).then((u) => { im.style.backgroundImage = `url("${u}")`; }, () => im.append(icon('image'))); return im; })(),
        h('span.pltext', h('b', icon(CAT_ICONS[k.kind] || 'shapes'), ' ', catName(k.kind)), h('small', t(k.count === 1 ? 'n_photos_1' : 'n_photos', { n: k.count.toLocaleString((getLang() === 'it' ? 'it-IT' : 'en-GB')) }))));
      a.soMenu = () => [['folder-open', t('open_place'), () => go('#/cat/' + k.kind)], installed ? null : ['app-window', t('new_tab'), () => window.open(a.href, '_blank', 'noopener')]];
      return a;
    };
    put(box, h('p.muted.small', t('cats_t')), h('div.plgrid', data.kinds.map(card)));
  }
  let refresh = 0;
  const progress = (e) => {
    if (!data || gone) return;
    data.left = e.detail.left;
    drawNote();
    if (e.detail.done || (e.detail.found?.length && ++refresh % 4 === 0)) load();
  };
  addEventListener('savphotos-cats', progress);
  addEventListener('savphotos-share', drawNote); // paused, resumed, waiting for the faces
  await load();
  return () => { gone = true; removeEventListener('savphotos-cats', progress); removeEventListener('savphotos-share', drawNote); };
}
