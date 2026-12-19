/**
 * SavPhotos — «Make a video» of a memory. It opens on a film that is ready, put together from what the memory is and from its
 * photos (tasteOf), and plays it: it can be made as it is, another version can be asked, or everything can be chosen
 * («Customize»): which photos and videos, how long, its shape, its title, the words on the pictures and the music. Then it is
 * made in this browser (./moviemaker.js) and can be downloaded, shared from the device, kept in SavPhotos or sent with a link.
 */
import { api, fileUrl, thumbFor } from './store.js';
import { btn, bytes, clock, copyText, dialog, errText, fail, h, icon, iconBtn, primary, put, segmented, select, toast, toggle } from './ui.js';
import { getLang, t } from './i18n.js';
import { monthLabel } from './grid.js';
import { TUNES } from '../../assets/savoffice/tunes.js';
import { INKS, LOOKS, Reel, exportMovie, loadFaces, mixMovie, pickBest, planMovie } from './moviemaker.js';

const SHAPES = { v: [9, 16], h: [16, 9], s: [1, 1] };
const LENGTHS = [15, 30, 60], MOST = 80; // seconds; photos and videos in one film
const FREE_MUSIC = 'https://mixkit.co/free-stock-music/';
const sizeOf = (shape, sharp) => { const [a, b] = SHAPES[shape], short = sharp ? 1080 : 720; return a === b ? [short, short] : a > b ? [(short * 16) / 9, short] : [short, (short * 16) / 9]; };
const longDay = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString((getLang() === 'it' ? 'it-IT' : 'en-GB'), { day: 'numeric', month: 'long', year: 'numeric' });

/** The photos of a memory, oldest first. With very many (someone over the years), some from months spread over the time. */
async function photosOf(query) {
  const r = await api('photos.list', undefined, { ...query, sort: 'old', limit: 400 });
  if (!r.next) return r.items;
  const { months } = await api('photos.summary', undefined, query), all = [...months].reverse(), n = Math.min(12, all.length), out = new Map();
  const some = [...new Set(Array.from({ length: n }, (_, i) => all[Math.round((i * (all.length - 1)) / Math.max(1, n - 1))]))];
  for (const m of some) {
    const [y, mo] = m.ym.split('-').map(Number), end = String(new Date(Date.UTC(y, mo, 0)).getUTCDate()).padStart(2, '0');
    const from = [query.from, m.ym + '-01'].filter(Boolean).sort().pop(), to = [query.to, `${m.ym}-${end}`].filter(Boolean).sort()[0];
    for (const x of (await api('photos.list', undefined, { ...query, sort: 'old', limit: 36, from, to })).items) out.set(x.id, x);
  }
  return [...out.values()].sort((a, b) => String(a.t).localeCompare(String(b.t)));
}

// What suits each kind of memory: the looks of the words and the tunes, the best first; «Another version» goes on from there.
const TASTES = {
  day: [['elegant', 'clean', 'hand', 'script'], ['dawn', 'letters', 'walk']],
  trip: [['hand', 'poster', 'elegant', 'clean'], ['walk', 'summer', 'lights', 'dawn']],
  person: [['script', 'elegant', 'hand', 'label'], ['letters', 'dawn', 'walk']],
  group: [['label', 'hand', 'poster', 'clean'], ['lights', 'walk', 'summer']],
  birthday: [['label', 'script', 'hand', 'poster'], ['summer', 'walk', 'lights']],
};

/** The colours of the words that go with some pictures: warm, cold, green or neither. */
async function inksFor(list) {
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), sum = [0, 0, 0];
  c.width = c.height = 8;
  await Promise.all(list.map(async (x) => {
    try {
      const im = new Image(); im.src = await thumbFor(x); await im.decode();
      g.drawImage(im, 0, 0, 8, 8);
      const d = g.getImageData(0, 0, 8, 8).data;
      for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) sum[k] += d[i + k] / 64 / list.length;
    } catch { /* no thumbnail: the others decide */ }
  }));
  const [r, gr, b] = sum;
  return r - b > 22 ? ['cream', 'sun', 'white'] : gr - (r + b) / 2 > 8 ? ['white', 'mint', 'cream'] : b - r > 14 ? ['white', 'sky', 'cream'] : ['white', 'cream', 'coral'];
}

/**
 * The film a memory gets by itself: the n-th version (0: the first one, always the same for the same memory). Its length
 * comes from how many photos there are, its shape from how most of them were taken, its words, colours and music from the
 * kind of memory, the season and the pictures.
 */
async function tasteOf(items, kind, n) {
  const [looks, songs] = TASTES[kind] || TASTES.day, tall = items.filter((x) => x.h > x.w).length > items.length / 2, months = items.map((x) => Number(String(x.t || '').slice(5, 7))).filter(Boolean);
  const hot = months.length && months.filter((m) => m >= 6 && m <= 8).length > months.length * 0.6, tunes = hot && kind !== 'person' ? ['summer', ...songs.filter((x) => x !== 'summer')] : songs;
  const some = Array.from({ length: Math.min(6, items.length) }, (_, i) => items[Math.floor(((i + 0.5) * items.length) / Math.min(6, items.length))]), inks = await inksFor(some), look = looks[n % looks.length];
  return { secs: items.length <= 7 ? 15 : 30, shape: tall ? 'v' : 'h', tune: tunes[n % tunes.length], turn: n, style: { look, size: 'm', place: tall || look === 'script' ? 'center' : 'left', ink: look === 'label' && n === 0 ? 'white' : inks[n % inks.length] } };
}

/** query: the filters of photos.list; kind: of memory (TASTES); title, sub: the words it begins with; dated: they already say the day. */
export async function movieDialog({ query, kind = 'day', title, sub = '', dated = false }) {
  const body = h('div.mv', h('div.mvload', h('sav-spinner'), h('p.muted', t('mv_loading'))));
  const stop = new AbortController();
  let player = null;
  const d = dialog({ title: t('mv_title'), width: '66rem', cls: 'mvd', body, onclose: () => { stop.abort(); player?.close(); } });
  // the buttons at once: on a phone the window (a sheet) takes the ones it finds when it opens
  const make = h('sav-button', { slot: 'footer', variant: 'primary', icon: 'clapperboard' }, t('mv_make'));
  const cancel = h('sav-button', { slot: 'footer', variant: 'neutral', appearance: 'outline' }, t('cancel'));
  const custom = h('sav-button', { slot: 'footer', variant: 'neutral', appearance: 'outline', icon: 'sliders-horizontal' }, t('mv_custom'));
  make.disabled = custom.disabled = true;
  cancel.addEventListener('click', () => d.hide());
  d.append(cancel, custom, make);
  let items;
  try { items = (await photosOf(query)).filter((x) => !/svg/.test(x.mime || '')); } catch (e) { put(body, h('sav-alert', { variant: 'danger' }, errText(e))); return; }
  if (stop.signal.aborted) return;
  if (!items.length) { put(body, h('p.muted', t('nothing_here'))); return; }

  let version = 0, touched = false, shaped = false; // shaped: the shape was chosen by hand, another version keeps it
  const st = { secs: 30, shape: 'h', sharp: false, title, sub, words: true, voices: true, tune: '', turn: 0, track: null, trackName: '', cuts: {}, caps: {}, looks: {}, style: {}, ...(await tasteOf(items, kind, version)) };
  if (stop.signal.aborted) return;
  loadFaces().then(() => player?.redraw());
  const sel = new Set(pickBest(items, st.secs, st.turn));
  const days = new Set(items.map((x) => String(x.t || '').slice(0, 10)));
  const years = new Set([...days].map((x) => x.slice(0, 4)));
  // the date when the day changes (the month, when the photos are of many years), never for a memory of one day: its title
  // says it; where to write it is decided by the plan: only on a few
  const date = (x, i) => (!st.words || days.size < 2 || !x.t || (!i && dated) ? '' : years.size > 1 ? monthLabel(String(x.t).slice(0, 7)) : longDay(String(x.t).slice(0, 10)));
  const plan = () => planMovie({ items: items.filter((x) => sel.has(x.id)), secs: st.secs, title: st.title.trim(), sub: st.sub.trim(), words: (x) => st.caps[x.id], date, cuts: st.cuts, looks: st.looks, turn: st.turn });

  player = makePlayer(st.style, () => ({ tune: st.tune, track: st.track, voices: st.voices }));
  const info = h('p.mvinfo.muted.small'), count = h('b'), grid = h('div.mvgrid', { role: 'group', 'aria-label': t('mv_which') });
  const ready = h('p.mvsum');
  make.addEventListener('click', () => produce().catch(fail));

  /** Something changed: the plan again, the film from where it is. */
  function update(sound = true) {
    const p = plan(), [w, hh] = sizeOf(st.shape, st.sharp);
    player.set(p, st.shape, sound);
    count.textContent = t(sel.size === 1 ? 'mv_count_1' : 'mv_count', { n: sel.size, all: items.length });
    const rate = rateOf() + (st.tune || st.track || st.voices ? 160000 : 0);
    info.textContent = t('mv_about', { len: clock(p.total), size: bytes((p.total * rate) / 8), px: `${w} × ${hh}` }) + (p.total > st.secs + 2 ? ' ' + t('mv_longer') : '');
    ready.textContent = [clock(p.total), t(sel.size === 1 ? 'n_items_1' : 'n_items', { n: sel.size }), t('mv_l_' + st.style.look), tuneName()].filter(Boolean).join(' · ');
    make.disabled = !sel.size;
  }
  const rateOf = () => (st.sharp ? 5.2e6 : 2.6e6) * (st.shape === 's' ? 0.7 : 1);

  // ---------------------------------------------------------------- which photos
  const tiles = new Map();
  function tile(x) {
    const im = h('img', { alt: '', loading: 'lazy' });
    const b = h('button.mvt', { type: 'button', title: x.name, onclick: () => { if (sel.has(x.id)) sel.delete(x.id); else if (sel.size >= MOST) return toast(t('mv_most', { n: MOST }), 'warning'); else sel.add(x.id); mark(x); update(); } },
      im, x.video ? h('span.mvdur', icon('play'), x.d ? clock(x.d) : '') : null, h('span.mvck', icon('check')));
    const edit = iconBtn('pencil', t(x.video ? 'mv_edit_video' : 'mv_edit_photo'), () => adjust(x), { class: 'mvpen' });
    const box = h('div.mvtile', b, edit);
    const show = () => thumbFor(x).then((u) => { im.src = u; }, () => im.classList.add('noimg'));
    if (seen) { box.show = show; seen.observe(box); } else show();
    tiles.set(x.id, { box, b });
    mark(x);
    return box;
  }
  const seen = 'IntersectionObserver' in window ? new IntersectionObserver((l) => { for (const e of l) if (e.isIntersecting) { seen.unobserve(e.target); e.target.show(); } }, { rootMargin: '200px' }) : null;
  function mark(x) { if (!tiles.has(x.id)) return; const { box, b } = tiles.get(x.id), on = sel.has(x.id); box.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', x.name); box.classList.toggle('cap', !!st.caps[x.id]); }
  const choose = (ids) => { sel.clear(); for (const id of ids.slice(0, MOST)) sel.add(id); items.forEach(mark); update(); };

  /** The words on one of them (its own size and place, if it needs them), and where a video starts. */
  function adjust(x) {
    player.pause();
    const at = plan().segs.find((s) => s.x.id === x.id), look = { ...(st.looks[x.id] || {}) }, cap = h('sav-input', { label: t('mv_cap'), help: t('mv_cap_t'), value: st.caps[x.id] ?? (at?.cap || ''), maxlength: 90 });
    let from = st.cuts[x.id] ?? at?.from ?? 0, video = null, range = null;
    if (x.video) {
      const len = Math.max(0, (x.d || 0) - 1.5), says = h('output', clock(from));
      video = h('video.mvclip', { src: fileUrl(x.id, true) + '#t=' + from, muted: true, playsinline: true, controls: true, preload: 'metadata' });
      range = h('sav-range', { label: t('mv_from'), min: 0, max: Math.max(0.1, len), step: 0.1, value: from });
      range.addEventListener('input', () => { from = Number(range.value) || 0; says.textContent = clock(from); video.pause(); video.currentTime = from; });
      range = h('div.mvfrom', range, says);
    }
    const same = ['same', t('mv_same')], set = (k) => (v) => { if (v === 'same') delete look[k]; else look[k] = v; };
    dialog({ title: t(x.video ? 'mv_edit_video' : 'mv_edit_photo'), width: '30rem', body: h('div.mvadj', video, range, cap,
      h('div.mvtwo', select(t('mv_size'), [same, ...sizes()], look.size || 'same', set('size')), select(t('mv_place'), [same, ...places()], look.place || 'same', set('place')))), actions: [{ label: t('cancel') }, { label: t('done'), primary: true, run: () => {
      const v = cap.value.trim();
      if (v !== (at?.cap || '') || st.caps[x.id] !== undefined) st.caps[x.id] = v;
      if (x.video) st.cuts[x.id] = from;
      st.looks[x.id] = look;
      sel.add(x.id); mark(x); update();
      const s = plan().segs.find((y) => y.x.id === x.id);
      if (s) player.show(s.at + Math.min(s.len / 2, 1.6));
    } }] });
  }
  const sizes = () => [['s', t('mv_small')], ['m', t('mv_medium')], ['l', t('mv_large')]];
  const places = () => [['left', t('mv_p_left')], ['center', t('mv_p_center')], ['right', t('mv_p_right')], ['middle', t('mv_p_middle')], ['top', t('mv_p_top')]];

  /** How the words look: a sample of each in its own typeface, the size, the place and the colour. */
  function wordsBox() {
    const paint = () => { for (const b of box.querySelectorAll('.mvlook')) b.setAttribute('aria-pressed', String(b.dataset.k === st.style.look)); for (const b of box.querySelectorAll('.mvink')) b.setAttribute('aria-pressed', String(b.dataset.k === st.style.ink)); player.redraw(); };
    const looks = Object.entries(LOOKS).map(([k, l]) => h('button.mvlook', { type: 'button', 'data-k': k, onclick: () => { st.style.look = k; paint(); } }, h('span', { class: 'mvs-' + k, style: l.title.family ? `font-family:"${l.title.family}",var(--sav-font)` : null }, t('mv_l_' + k))));
    const inks = Object.entries(INKS).map(([k, c]) => h('button.mvink', { type: 'button', 'data-k': k, style: `background:${c}`, title: t('mv_i_' + k), 'aria-label': t('mv_i_' + k), onclick: () => { st.style.ink = k; paint(); } }));
    const box = h('section.mvwords', { 'aria-label': t('mv_words') }, h('span.mvl', t('mv_words')), h('div.mvlooks', looks),
      h('div.mvrow', segmented(t('mv_size'), st.style.size, sizes().map(([k, l]) => [k, '=' + k.toUpperCase(), l]), (v) => { st.style.size = v; player.redraw(); }, { class: 'mvsizes' }), h('div.mvinks', { role: 'group', 'aria-label': t('mv_ink') }, inks),
        select(null, places(), st.style.place, (v) => { st.style.place = v; player.redraw(); }, { 'aria-label': t('mv_place') })), h('p.muted.small', t('mv_words_t')));
    queueMicrotask(paint);
    return box;
  }

  // ---------------------------------------------------------------- the choices
  const field = (label, ...kids) => h('div.mvf', h('span.mvl', label), kids);
  const tuneName = () => { const x = TUNES.find((y) => y.id === st.tune); return st.track ? st.trackName : x ? `${getLang() === 'it' ? x.it : x.en}` : t('mv_no_music'); };
  const name = h('sav-input', { label: t('mv_name'), value: st.title, maxlength: 80, size: 'sm' }), under = h('sav-input', { label: t('mv_under'), value: st.sub, maxlength: 80, size: 'sm' });
  for (const [f, k] of [[name, 'title'], [under, 'sub']]) f.addEventListener('input', () => { st[k] = f.value; update(false); });
  const file = h('input', { type: 'file', accept: 'audio/*', hidden: true });
  const tunes = () => [['none', t('mv_no_music')], ...TUNES.map((x) => [x.id, `${getLang() === 'it' ? x.it : x.en} · ${getLang() === 'it' ? x.mood_it : x.mood_en}`]), ['own', st.track ? st.trackName : t('mv_own')]];
  const music = h('div');
  const drawMusic = () => put(music, select(t('mv_music'), tunes(), st.track ? 'own' : st.tune || 'none', (v) => {
    if (v === 'own') { file.click(); drawMusic(); return; } // the choice is made when a file is given
    st.tune = v === 'none' ? '' : v; st.track = null; drawMusic(); update();
  }));
  file.addEventListener('change', async () => {
    const f = file.files[0];
    file.value = '';
    if (!f) return;
    try {
      const ctx = new OfflineAudioContext(2, 1, 48000);
      st.track = await ctx.decodeAudioData(await f.arrayBuffer()); st.trackName = f.name; st.tune = '';
      drawMusic(); update();
    } catch { toast(t('mv_bad_track'), 'danger'); }
  });
  const controls = () => h('div.mvc', name, under,
    field(t('mv_len'), segmented(t('mv_len'), st.secs, LENGTHS.map((s) => [s, '=' + t('mv_secs', { n: s }), t('mv_secs', { n: s })]), (v) => { const auto = touched ? null : pickBest(items, Number(v), st.turn); st.secs = Number(v); if (auto) choose(auto); else update(); })),
    field(t('mv_shape'), segmented(t('mv_shape'), st.shape, [['v', '=9:16', t('mv_shape_v')], ['h', '=16:9', t('mv_shape_h')], ['s', '=1:1', t('mv_shape_s')]], reshape)),
    music, h('p.muted.small.mvnote', t('mv_music_t'), ' ', h('a', { href: FREE_MUSIC, target: '_blank', rel: 'noopener noreferrer' }, 'Mixkit'), '.'), file,
    items.some((x) => x.video) ? toggle(t('mv_voices'), st.voices, (v) => { st.voices = v; update(); }) : null,
    days.size > 1 ? toggle(t('mv_dates'), st.words, (v) => { st.words = v; update(false); }) : null,
    toggle(t('mv_sharp'), st.sharp, (v) => { st.sharp = v; update(false); }), info);
  grid.addEventListener('click', (e) => { if (e.target.closest('.mvt')) touched = true; });

  // ---------------------------------------------------------------- the two views
  /** The film that is ready: to look at, to make as it is, to ask again or to customize. */
  function readyView() {
    player.pause();
    const other = btn(t('mv_other'), { icon: 'sparkles', title: t('mv_other_t'), onclick: async () => {
      player.pause();
      const { style, ...rest } = await tasteOf(items, kind, ++version);
      if (shaped) delete rest.shape;
      Object.assign(st, rest, { track: null, trackName: '' }); Object.assign(st.style, style); // the player holds this object
      touched = false; choose(pickBest(items, st.secs, st.turn)); player.play(true);
    } });
    const shape = segmented(t('mv_shape'), st.shape, [['v', '=' + t('mv_tall'), t('mv_shape_v')], ['h', '=' + t('mv_wide'), t('mv_shape_h')], ...(st.shape === 's' ? [['s', '=' + t('mv_shape_s'), t('mv_shape_s')]] : [])], reshape);
    put(body, h('div.mvready', player.el, h('div.prow.wrap.cen', shape, other), ready, h('p.muted.small', t('mv_ready_t'))));
    custom.textContent = t('mv_custom'); custom.setAttribute('icon', 'sliders-horizontal'); custom.view = editView;
  }
  /** Another shape: the same film, from where it is. */
  function reshape(v) {
    const { at, on } = player.where();
    st.shape = v; shaped = true; update(false);
    if (sel.size) player.show(at);
    if (on) player.play();
  }
  /** Everything that can be chosen. */
  function editView() {
    player.pause();
    if (!tiles.size) put(grid, items.map(tile));
    drawMusic();
    put(body, h('div.mvtop', h('div.mvleft', player.el, wordsBox()), controls()),
      h('div.mvhead', count, h('span.grow'), btn(t('mv_auto'), { size: 'sm', appearance: 'ghost', icon: 'sparkles', onclick: () => { touched = false; choose(pickBest(items, st.secs, st.turn)); } }),
        btn(t('mv_all'), { size: 'sm', appearance: 'ghost', onclick: () => { touched = true; choose(items.map((x) => x.id)); if (items.length > MOST) toast(t('mv_most', { n: MOST }), 'neutral'); } }), btn(t('mv_none'), { size: 'sm', appearance: 'ghost', onclick: () => { touched = true; choose([]); } })), grid);
    custom.textContent = t('mv_back'); custom.setAttribute('icon', 'arrow-left'); custom.view = readyView;
  }
  custom.addEventListener('click', () => { custom.view(); update(false); });
  custom.disabled = false;
  readyView(); update();
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) player.play(true);

  // ---------------------------------------------------------------- made
  async function produce() {
    const p = plan(), [w, hh] = sizeOf(st.shape, st.sharp), job = new AbortController(), bar = h('sav-progress-bar', { value: 0, label: t('mv_making') }), says = h('p'), old = [...body.childNodes];
    player.pause();
    const back = () => { put(body, old); make.hidden = custom.hidden = false; cancel.textContent = t('cancel'); working = false; };
    let working = true;
    make.hidden = custom.hidden = true;
    put(body, h('div.mvwork', icon('clapperboard'), says, bar, h('p.muted.small', t('mv_keep'))));
    stop.signal.addEventListener('abort', () => job.abort(), { once: true });
    const halt = (e) => { if (!working) return; e.stopImmediatePropagation(); job.abort(); };
    cancel.addEventListener('click', halt, true);
    const lock = await navigator.wakeLock?.request('screen').catch(() => null);
    const reel = new Reel(p, { w, h: hh, style: { ...st.style } });
    const step = (k, v) => { bar.value = Math.round(k === 'pictures' ? 4 + v * 92 : k === 'sound' ? 97 : v * 100); says.textContent = t('mv_s_' + k); };
    try {
      step('prepare', 0);
      const sound = await mixMovie(p, reel, { tune: st.tune, track: st.track, voices: st.voices, signal: job.signal });
      const { blob, width, height } = await exportMovie(reel, sound, { bitrate: rateOf(), onStep: step, signal: job.signal });
      working = false;
      const face = Object.assign(document.createElement('canvas'), { width: w / 2, height: hh / 2 }), still = new Reel(p, { w: w / 2, h: hh / 2, style: st.style });
      await still.near(1.4, 0.1); still.draw(face.getContext('2d'), Math.min(1.4, p.total / 2)); still.close();
      result(blob, p, width, height, back, face.toDataURL('image/jpeg', 0.8));
    } catch (e) {
      if (stop.signal.aborted) return;
      back();
      if (e.code !== 'aborted') { console.error(e); toast(t('mv_failed'), 'danger'); }
    } finally { cancel.removeEventListener('click', halt, true); reel.close(); lock?.release?.().catch(() => {}); }
  }

  function result(blob, p, w, hh, back, poster) {
    const name = (st.title.trim() || t('mv_file')).replace(/[\\/:*?"<>|\x00-\x1f]+/g, ' ').trim().slice(0, 80) + '.mp4', f = new File([blob], name, { type: 'video/mp4', lastModified: Date.now() });
    const url = URL.createObjectURL(blob);
    stop.signal.addEventListener('abort', () => URL.revokeObjectURL(url), { once: true });
    let saved = null;
    /** In SavPhotos, once: the link needs it there too. */
    const keep = async () => { if (!saved) { const { sendNow } = await import('./upload.js'); saved = await sendNow(f); } return saved; };
    const save = btn(t('mv_save'), { icon: 'images', onclick: async () => { await keep(); save.disabled = true; save.textContent = t('mv_saved'); toast(t('mv_saved_t'), 'success'); } });
    const can = !!navigator.canShare?.({ files: [f] });
    cancel.textContent = t('close');
    put(body, h('div.mvdone', h('sav-video.mvres', { src: url, poster, label: name, ratio: `${w}:${hh}`, style: `--ar:${w / hh}` }), h('p.muted', `${clock(p.total)} · ${w} × ${hh} · ${bytes(blob.size)}`),
      h('div.prow.wrap.cen', primary(t('download'), { icon: 'download', href: url, download: name }),
        can ? btn(t('mv_share'), { icon: 'share-2', onclick: () => navigator.share({ files: [f], title: st.title }).catch((e) => { if (e.name !== 'AbortError') throw e; }) }) : null, save,
        btn(t('mv_link'), { icon: 'link', title: t('mv_link_t'), onclick: async () => { const id = await keep(); save.disabled = true; save.textContent = t('mv_saved'); const r = await api('node.share', { id, on: true }); await copyText(new URL('../savdrive/#/s/' + r.token, location.href).href, t('mv_link_ok')); } }),
        btn(t('mv_again'), { icon: 'pencil', appearance: 'ghost', onclick: () => { URL.revokeObjectURL(url); back(); } })), h('p.muted.small', t('mv_link_t'))));
  }
}

/** The film in the window: the same drawing as the file, with its sound; the clock of the sound drives the pictures. */
function makePlayer(style, soundOf) {
  const cv = h('canvas.mvcv', { role: 'img', 'aria-label': t('mv_preview') }), play = h('sav-button.mvplay', { icon: 'play', label: t('mv_play'), square: true, size: 'sm', variant: 'neutral', appearance: 'ghost' });
  const bar = h('input.mvbar', { type: 'range', min: 0, max: 1, step: 0.01, value: 0, 'aria-label': t('mv_where') }), time = h('small.mvtime');
  const big = h('button.mvbig', { type: 'button', 'aria-label': t('mv_play'), tabindex: '-1' }, icon('play'));
  const el = h('div.mvp', h('div.mvstage', cv, big), h('div.mvctl', play, bar, time)), lows = new Map();
  let reel = null, plan = null, at = 0, playing = false, mix = null, ac = null, node = null, zero = 0, raf = 0, gen = 0, seekT = 0;
  const g = cv.getContext('2d', { alpha: false });
  const paint = () => { if (!reel) return; reel.draw(g, at); bar.value = at; time.textContent = `${clock(at)} / ${clock(plan.total)}`; };
  const now = () => (ac && node ? Math.max(0, ac.currentTime - zero) : (performance.now() / 1000 - zero));
  const still = () => { if (!reel || playing) return; reel.roll(at, false); reel.near(at).catch(() => {}); paint(); clearTimeout(seekT); seekT = setTimeout(() => { if (!playing && reel) paint(); }, 350); };
  function tick() {
    if (!playing) return;
    at = now();
    if (at >= plan.total) { pause(); at = 0; poster(); return; }
    reel.near(at).catch(() => {}); reel.roll(at, true); paint();
    raf = requestAnimationFrame(tick);
  }
  const face = (on) => { big.hidden = on; play.icon = on ? 'pause' : 'play'; play.setAttribute('icon', on ? 'pause' : 'play'); play.setAttribute('label', t(on ? 'mv_pause' : 'mv_play')); };
  function pause() { playing = false; cancelAnimationFrame(raf); try { node?.stop(); } catch { /* ended */ } node = null; face(false); reel?.roll(at, false); }
  /** Where a film that is not playing stands: its title, not the black it begins with. */
  function poster() { at = Math.min(1.3, plan.total / 2); still(); }
  /** auto: by itself when the window opens; where the browser wants a touch before any sound it waits for it. */
  async function start(auto = false) {
    if (!plan?.segs.length || playing) return;
    const n = gen;
    ac ||= new (window.AudioContext || window.webkitAudioContext)();
    const awake = Promise.resolve(ac.resume?.()).catch(() => {});
    if (auto) { await Promise.race([awake, new Promise((r) => setTimeout(r, 400))]); if (n !== gen || ac.state !== 'running') return; }
    play.loading = true; big.hidden = true;
    try {
      const from = bar.dataset.fresh ? 0 : at; // its title stays on screen until everything is ready
      const soon = reel.near(from).catch(() => {});
      mix ||= mixMovie(plan, reel, soundOf());
      const [sound] = await Promise.all([mix.catch(() => null), Promise.race([soon, new Promise((r) => setTimeout(r, 4000))])]);
      if (n !== gen || !reel || !el.isConnected) return;
      clearTimeout(seekT); delete bar.dataset.fresh; at = from; playing = true; face(true);
      if (sound) { node = ac.createBufferSource(); node.buffer = sound; node.connect(ac.destination); node.start(0, at); zero = ac.currentTime - at; } else { node = null; zero = performance.now() / 1000 - at; }
      tick();
    } finally { play.loading = false; if (!playing) big.hidden = false; }
  }
  play.addEventListener('click', () => (playing ? pause() : start()));
  for (const x of [cv, big]) x.addEventListener('click', () => (playing ? pause() : start()));
  bar.addEventListener('input', () => { const was = playing; if (was) pause(); delete bar.dataset.fresh; at = Number(bar.value); still(); if (was) { clearTimeout(bar.again); bar.again = setTimeout(() => start(), 250); } });
  return {
    el, play: start,
    pause() { gen++; if (playing) pause(); }, // one that is about to begin, too
    where: () => ({ at, on: playing }),
    redraw() { if (reel && !playing) paint(); },
    show(t) { if (playing) pause(); delete bar.dataset.fresh; at = Math.min(t, plan.total); still(); },
    set(p, shape, sound) {
      const was = plan; gen++;
      if (playing) pause();
      plan = p;
      if (sound || !was || Math.abs(was.total - p.total) > 0.01) mix = null;
      const [w, hh] = sizeOf(shape, false), k = 0.75;
      if (!reel || cv.width !== Math.round(w * k) || cv.height !== Math.round(hh * k)) { cv.width = Math.round(w * k); cv.height = Math.round(hh * k); cv.style.aspectRatio = `${w}/${hh}`; cv.parentNode.style.setProperty('--ar', `${w}/${hh}`); reel?.close(); reel = new Reel(p, { w: cv.width, h: cv.height, style, lows }); reel.onready = () => { if (!playing) paint(); }; } else reel.setPlan(p);
      bar.max = p.total; bar.dataset.fresh = '1';
      if (p.segs.length) poster(); else { g.fillStyle = '#000'; g.fillRect(0, 0, cv.width, cv.height); time.textContent = ''; }
    },
    close() { gen++; pause(); reel?.close(); reel = null; ac?.close?.().catch(() => {}); },
  };
}
