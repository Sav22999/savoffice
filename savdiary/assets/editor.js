/**
 * A page of the diary (#/page/<uid>, a new one #/new/<YYYY-MM-DD>): the day and the time, the title, the five faces of the
 * mood, the text, then the fields chosen in Settings › Diary: emotions, colour of the day, the body, energy and sleep,
 * weather, places, people, tags, photos. It saves by itself a moment after every change (encrypted in this browser first:
 * vault.js), and before leaving; a new page is saved only once it says something.
 * Changed meanwhile on another device: the page says so, and keeps one of the two.
 */
import { btn, colorPop, dialog, drop, empty, fail, h, icon, iconBtn, put, toast } from './ui.js';
import { t } from './i18n.js';
import { S, pages } from './store.js';
import { commands, go, prefs } from './account.js';
import { frame, gate } from './shell.js';
import { dropPhotos, isOpen, newUid, putPage, trashPages } from './vault.js';
import { BODY, COLORS, DETAIL, FAMILIES, FIELDS, WEATHER, blank, bodyName, emotionName, geoMap, geoText, isDay, isKnown, longDay, marks, said, today, topOf } from './model.js';
import { detailFigure, figure, moodPicker } from './art.js';
import { chooseFiles, sendAll, thumb, viewer } from './photos.js';
import { used } from './diary.js';

/** Installed on a phone or a tablet the page has a bar of its own, with the way back, in the place of the one of the app (app.css). */
const APP = !!document.documentElement.dataset.installed;

export async function editorScreen(root, uid, newDay) {
  const main = frame(root, 'diary');
  main.classList.add('editing');
  const box = h('div.editp');
  main.append(box);
  let gone = false, x = null, p = null, id = uid, timer = 0, saving = null, again = false, dirty = false, status = null, sentHere = [];

  /** The page as the server keeps it now (null: never saved). */
  const load = () => {
    if (uid) { x = S.items.get(uid) || null; p = x?.page ? structuredClone(x.page) : null; }
    else { id ||= newUid(); p = blank(isDay(newDay) ? newDay : today()); if (!newDay || newDay === today()) p.time = new Date().toTimeString().slice(0, 5); }
  };

  // ---------------------------------------------------------------- saving
  const show = (k) => { if (!status) return; status.dataset.k = k; status.replaceChildren(icon(k === 'saved' ? 'cloud-check' : k === 'saving' ? 'loader' : k === 'error' ? 'cloud-alert' : 'pencil'), h('span', t('st_' + k))); };
  const touched = () => { dirty = true; show('dirty'); clearTimeout(timer); timer = setTimeout(save, 900); };
  async function save() {
    clearTimeout(timer);
    if (saving) { again = true; return saving; }
    if (!dirty || !isOpen()) return null;
    if (!x && !said(p)) { dirty = false; show('dirty'); return null; }
    dirty = false;
    show('saving');
    saving = (async () => {
      try {
        x = await putPage(p, x ? { uid: x.uid, rev: x.rev } : { uid: id });
        if (!uid) { uid = x.uid; history.replaceState(null, '', '#/page/' + uid); }
        sentHere = [];
        show(dirty ? 'dirty' : 'saved');
      } catch (e) {
        dirty = true;
        if (e.code === 'conflict') { show('error'); conflict(); } else { show('error'); fail(e); }
      } finally { saving = null; }
      if (again && !gone) { again = false; if (dirty) await save(); }
    })();
    return saving;
  }
  /** Changed on another device meanwhile: keep this one (over the other) or open the other. */
  function conflict() {
    const theirs = S.items.get(id);
    dialog({ title: t('conflict'), width: '28rem', body: h('p', t('conflict_t')), actions: [
      { label: t('conflict_theirs'), run: () => { dirty = false; uid = id; load(); draw(); } },
      { label: t('conflict_mine'), primary: true, run: async () => { x = theirs; dirty = true; await save(); } },
    ] });
  }

  // ---------------------------------------------------------------- the fields
  const shown = (k) => (prefs().fields || {})[k] !== false;
  const sec = (k, ic, title, ...kids) => h('sav-card.fcard', { appearance: 'outlined', 'data-f': k }, h('div.fhead', icon(ic), h('h3', title)), kids);

  function emotionsField() {
    const groups = FAMILIES.map((f) => {
      const g = h('sav-chip-group', { multiple: true, 'aria-label': t('fam_' + f.id), size: 'sm' }, f.list.map((e) => h('sav-chip', { value: e, size: 'sm', selected: p.emotions.includes(e) || null, class: 'cchip', style: `--c:${f.color}` }, emotionName(e))));
      g.addEventListener('change', () => {
        const on = new Set([...g.querySelectorAll('sav-chip[selected]')].map((c) => c.getAttribute('value')));
        p.emotions = [...p.emotions.filter((e) => !f.list.includes(e)), ...f.list.filter((e) => on.has(e))];
        touched();
      });
      return h('div.fam', { style: `--c:${f.color}` }, h('span.famn', t('fam_' + f.id)), g);
    });
    const own = h('sav-chip-input', { label: t('em_own'), placeholder: t('em_own_ph'), size: 'sm', value: '', 'max-terms': 12 }, used('emotions').filter((e) => !isKnown(e)).slice(0, 50).map((e) => h('option', e)));
    customElements.whenDefined('sav-chip-input').then(() => { own.value = p.emotions.filter((e) => !isKnown(e)); });
    own.addEventListener('change', () => { const list = [].concat(own.value || []).map(String).map((s) => s.trim()).filter(Boolean); p.emotions = [...p.emotions.filter(isKnown), ...list]; touched(); });
    return sec('emotions', 'heart', t('emotions'), h('div.fams', groups), own);
  }

  function colorField() {
    const row = h('div.swatches.big');
    const paint = () => row.querySelectorAll('.sw').forEach((b) => { const on = b.dataset.c === p.color; b.setAttribute('aria-pressed', String(on)); b.replaceChildren(on ? icon('check') : ''); });
    const pick = (c) => { p.color = c; paint(); other.show_?.(COLORS.includes(c) ? '' : c); touched(); };
    for (const c of COLORS) row.append(h('button.sw', { type: 'button', 'data-c': c, style: `--c:${c}`, label: `${t('color')} › ${c}`, 'aria-label': c, title: c, onclick: () => pick(p.color === c ? '' : c) }));
    const other = colorPop(t('color_other'), COLORS.includes(p.color) ? '' : p.color, (c) => { p.color = c; paint(); touched(); }, { none: t('color_none'), list: COLORS, trigger: h('sav-button.cbtn', { size: 'sm', appearance: 'outline', variant: 'neutral', icon: 'palette' }, t('color_other')) });
    paint();
    return sec('color', 'palette', t('color'), h('p.muted.small', t('color_t')), row, h('div.prow', other, btn(t('color_none'), { size: 'sm', appearance: 'ghost', onclick: () => pick('') })));
  }

  /**
   * The body: the figure and the chips of its parts; a hand or the head chosen opens its detail beside them (a dashed line
   * from the part to it), where the whole stays chosen until some of its parts are, and comes back when none is left.
   */
  function bodyField() {
    const has = (k) => marks(p.body, k);
    let open = null; // the part whose detail is shown
    const fig = figure({ picked: BODY.filter(has), onpart: (k) => { if (DETAIL[k] && has(k) && open !== k) { open = k; paint(); } else toggle(k); } });
    const g = h('sav-chip-group', { multiple: true, 'aria-label': t('body'), size: 'sm' }, BODY.map((b) => h('sav-chip', { value: b, size: 'sm', selected: has(b) || null }, bodyName(b))));
    const panel = h('div.bdetail');
    const line = h('div.bline', { 'aria-hidden': 'true' });
    const row = h('div.bodyrow', fig, panel, g, line);
    const toggle = (k) => {
      if (has(k)) { p.body = p.body.filter((b) => topOf(b) !== k); if (open === k) open = null; }
      else { p.body = [...p.body, k]; if (DETAIL[k]) open = k; }
      paint(); touched();
    };
    g.addEventListener('change', () => {
      const on = new Set([...g.querySelectorAll('sav-chip[selected]')].map((c) => c.getAttribute('value')));
      const k = BODY.find((b) => on.has(b) !== has(b));
      if (k) toggle(k);
    });
    /** A part of the detail pressed: with none of them left, the whole again. */
    const sub = (k, s) => {
      const key = k + '.' + s, others = p.body.filter((b) => topOf(b) !== k), subs = p.body.filter((b) => b.startsWith(k + '.'));
      const next = subs.includes(key) ? subs.filter((b) => b !== key) : [...subs, key];
      p.body = [...others, ...(next.length ? next : [k])];
      paint(); touched();
    };
    const whole = (k) => { p.body = [...p.body.filter((b) => topOf(b) !== k), k]; paint(); touched(); };
    function detail(k) {
      const picked = p.body.filter((b) => b.startsWith(k + '.')).map((b) => b.split('.')[1]);
      const dfig = detailFigure(k, { picked, onpart: (s) => sub(k, s) });
      const all = h('sav-chip', { value: '*', size: 'sm', selected: p.body.includes(k) || null }, t(k === 'head' ? 'bd_whole_head' : k.startsWith('foot') ? 'bd_whole_foot' : 'bd_whole_hand'));
      const chips = h('sav-chip-group', { multiple: true, 'aria-label': bodyName(k), size: 'sm' }, all, DETAIL[k].map((s) => h('sav-chip', { value: s, size: 'sm', selected: picked.includes(s) || null }, t('bd_' + s))));
      chips.addEventListener('change', () => {
        const on = new Set([...chips.querySelectorAll('sav-chip[selected]')].map((c) => c.getAttribute('value')));
        const changed = DETAIL[k].find((s) => on.has(s) !== picked.includes(s));
        if (changed) sub(k, changed); else whole(k); // «whole» pressed: it takes the place of the parts (and stays, when alone)
      });
      return h('div.bdcard', h('div.bdhead', h('b', bodyName(k)), iconBtn('x', t('bd_close'), () => { open = null; paint(); })),
        h('p.muted.small', t(k.startsWith('foot') ? 'bd_t_foot' : 'bd_t')), h('div.bdbody', dfig, chips));
    }
    function paint() {
      if (open && !has(open)) open = null;
      fig.set(BODY.filter(has));
      g.querySelectorAll('sav-chip').forEach((c) => c.toggleAttribute('selected', has(c.getAttribute('value'))));
      panel.replaceChildren(open ? detail(open) : '');
      panel.hidden = !open;
      row.classList.toggle('detailed', !!open);
      requestAnimationFrame(drawLine);
    }
    /** The dashed line from the part in the figure to its detail. */
    function drawLine() {
      line.replaceChildren();
      if (!open || !row.isConnected) return;
      const part = fig.querySelector(`[data-part="${open}"]`), card = panel.firstElementChild;
      if (!part || !card) return;
      const o = row.getBoundingClientRect(), a = part.getBoundingClientRect(), c = card.getBoundingClientRect();
      const x1 = a.left + a.width / 2 - o.left, y1 = a.top + a.height / 2 - o.top;
      const side = c.left - o.left > x1 + 8; // the detail beside the figure, or under it
      const x2 = side ? c.left - o.left : Math.min(Math.max(x1, c.left - o.left + 24), c.right - o.left - 24);
      const y2 = side ? Math.min(Math.max(y1, c.top - o.top + 24), c.bottom - o.top - 24) : c.top - o.top;
      const d = side ? `M${x1} ${y1}C${(x1 + x2) / 2} ${y1} ${(x1 + x2) / 2} ${y2} ${x2} ${y2}` : `M${x1} ${y1}C${x1} ${(y1 + y2) / 2} ${x2} ${(y1 + y2) / 2} ${x2} ${y2}`;
      line.innerHTML = `<svg width="${o.width}" height="${o.height}"><path d="${d}"/><circle cx="${x1}" cy="${y1}" r="2.5"/></svg>`;
    }
    new ResizeObserver(() => drawLine()).observe(row);
    paint();
    return sec('body', 'person-standing', t('body'), h('p.muted.small', t('body_t')), row);
  }

  function rating(label, value, ic, onchange) {
    const r = h('sav-rating', { value: value || 0, icon: ic, 'aria-label': label, class: 'rate' });
    const clear = iconBtn('x', t('clear'), () => { r.value = 0; onchange(0); clear.hidden = true; });
    clear.hidden = !value;
    r.addEventListener('change', (e) => { const v = +(e.detail?.value ?? r.value) || 0; onchange(v); clear.hidden = !v; });
    return h('div.ratew', r, clear);
  }
  function energyField() {
    return sec('energy', 'zap', t('energy'), h('p.muted.small', t('energy_t')), rating(t('energy'), p.energy, 'zap', (v) => { p.energy = v; touched(); }));
  }
  function sleepField() {
    const n = h('sav-number-input', { label: t('sleep_h'), size: 'sm', min: 0, max: 24, step: 0.5, value: p.sleep ?? '', placeholder: '—', limits: 'never' });
    n.addEventListener('keydown', (e) => e.stopPropagation());
    n.addEventListener('change', () => { const v = parseFloat(String(n.value).replace(',', '.')); p.sleep = Number.isFinite(v) ? Math.max(0, Math.min(24, Math.round(v * 2) / 2)) : null; touched(); });
    return sec('sleep', 'moon', t('sleep'), h('div.sleeprow', n, h('div', h('span.flabel', t('sleep_q')), rating(t('sleep_q'), p.sleepQ, 'star', (v) => { p.sleepQ = v; touched(); }))));
  }
  function weatherField() {
    const row = h('div.weather', { role: 'group', 'aria-label': t('weather') });
    const paint = () => row.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.w === p.weather)));
    for (const [w, ic] of WEATHER) row.append(h('button.wb', { type: 'button', 'data-w': w, label: `${t('weather')} › ${t('w_' + w)}`, title: t('w_' + w), 'aria-label': t('w_' + w), onclick: () => { p.weather = p.weather === w ? '' : w; paint(); touched(); } }, icon(ic), h('small', t('w_' + w))));
    paint();
    return sec('weather', 'cloud-sun', t('weather'), row);
  }
  /** Places, people, tags: chips, with what the other pages already say as suggestions. */
  /**
   * The position: taken from the device only when the button is pressed (the browser asks for the permission the first time),
   * kept in the page and encrypted like the rest; the map opens OpenStreetMap only when pressed.
   */
  function geoBlock() {
    const box = h('div.geo', { 'aria-live': 'polite' });
    let busy = false;
    const take = () => {
      if (!navigator.geolocation) { toast(t('geo_none'), 'danger'); return; }
      busy = true; paint();
      navigator.geolocation.getCurrentPosition((pos) => {
        busy = false;
        p.geo = { lat: Math.round(pos.coords.latitude * 1e5) / 1e5, lon: Math.round(pos.coords.longitude * 1e5) / 1e5, acc: Math.round(pos.coords.accuracy || 0) };
        paint(); touched();
      }, (e) => { busy = false; paint(); toast(t(e.code === 1 ? 'geo_denied' : 'geo_fail'), 'danger'); }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 });
    };
    const paint = () => {
      if (p.geo) {
        box.replaceChildren(icon('locate-fixed', { class: 'geoic' }),
          h('div.geotxt', h('b', geoText(p.geo)), p.geo.acc ? h('small.muted', t('geo_acc', { m: p.geo.acc })) : null),
          h('a.geomap', { href: geoMap(p.geo), target: '_blank', rel: 'noopener noreferrer', title: t('geo_map_t') }, icon('external-link'), t('geo_map')),
          iconBtn('locate-fixed', t('geo_again'), take), iconBtn('x', t('geo_remove'), () => { p.geo = null; paint(); touched(); }));
      } else box.replaceChildren(btn(busy ? t('geo_busy') : t('geo_add'), { icon: 'locate-fixed', size: 'sm', variant: 'primary', appearance: 'soft', disabled: busy, onclick: take }), h('small.muted', t('geo_t')));
    };
    paint();
    return box;
  }
  function chipsField(k, ic) {
    const c = h('sav-chip-input', { 'aria-label': t(k), placeholder: t(k + '_ph'), size: 'sm', 'max-terms': 40 }, used(k).slice(0, 80).map((v) => h('option', v)));
    customElements.whenDefined('sav-chip-input').then(() => { c.value = p[k]; });
    c.addEventListener('change', () => { p[k] = [...new Set([].concat(c.value || []).map(String).map((s) => (k === 'tags' ? s.replace(/^#+/, '') : s).trim()).filter(Boolean))]; touched(); });
    if (k === 'places' && shown('location')) return sec(k, ic, t(k), c, h('div.geobox', h('span.flabel', t('location')), geoBlock()));
    return sec(k, ic, t(k), c);
  }
  function photosField() {
    const grid = h('div.pgrid');
    const add = btn(t('photo_add'), { icon: 'image-plus', size: 'sm', variant: 'primary', appearance: 'soft', onclick: async () => more(await chooseFiles()) });
    const note = h('p.muted.small.pnote');
    const paint = () => {
      grid.replaceChildren(...p.photos.map((ph) => h('div.pitem', thumb(ph, { size: 120, button: true }), iconBtn('x', t('photo_remove'), () => removePhoto(ph), { class: 'prm' }))));
      grid.querySelectorAll('.thumb').forEach((b, i) => b.addEventListener('click', () => viewer(p.photos, i)));
      add.disabled = p.photos.length >= S.perPage;
      note.textContent = t('photos_note', { n: S.perPage });
    };
    const more = async (files) => {
      if (!files.length) return;
      add.loading = true;
      try { await sendAll(id, files, S.perPage - p.photos.length, (ph) => { p.photos = [...p.photos, ph]; sentHere.push(ph.uid); paint(); touched(); }); } finally { add.loading = false; }
    };
    const removePhoto = async (ph) => {
      p.photos = p.photos.filter((y) => y.uid !== ph.uid);
      paint();
      touched();
      if (!x && sentHere.includes(ph.uid)) dropPhotos([ph.uid])?.catch(() => {});
    };
    paint();
    const card = sec('photos', 'image', t('photos'), grid, h('div.prow.wrap', add, note));
    // pictures dropped on the page join it
    card.more = more;
    return card;
  }

  // ---------------------------------------------------------------- the page
  let photoCard = null;
  function draw() {
    if (gone) return;
    const closed = gate(() => { load(); draw(); });
    if (closed) { put(box, closed); return; }
    if (!p) { load(); }
    if (!p) { put(box, empty('file-x', t('page_gone'), t('page_gone_t'), h('div.prow.center', btn(t('back_list'), { icon: 'arrow-left', onclick: () => go('#/') })))); return; }
    document.title = (p.title || longDay(p.date)) + ' – SavDiary';
    status = h('span.status', { role: 'status', 'aria-live': 'polite' });
    show(x && !dirty ? 'saved' : 'dirty');
    const date = h('sav-date-picker.edatep', { value: p.date, size: 'sm', 'aria-label': t('day'), max: '2100-12-31' });
    date.addEventListener('change', () => { if (isDay(date.value)) { p.date = date.value; dayName.textContent = longDay(p.date); touched(); } });
    const time = h('sav-time-picker.etimep', { value: p.time || '', size: 'sm', clearable: true, placeholder: t('time'), 'aria-label': t('time'), step: 5 });
    time.addEventListener('change', () => { p.time = /^\d{2}:\d{2}$/.test(time.value || '') ? time.value : ''; touched(); });
    const dayName = h('span.dayname', longDay(p.date));
    const fav = h('sav-favourite-button', { icon: 'star', pressed: p.fav || null, appearance: 'ghost', size: 'sm', label: t('star') });
    fav.addEventListener('change', (e) => { p.fav = !!e.detail?.pressed; touched(); });
    const menu = drop(h('sav-button', { icon: 'ellipsis-vertical', label: t('more'), appearance: 'ghost', variant: 'neutral', square: true, size: 'sm' }), () => [
      ['calendar-days', t('see_day'), () => go('#/calendar/' + p.date.slice(0, 7))],
      ['copy', t('copy_text'), async () => { try { await navigator.clipboard.writeText([p.title, p.text].filter(Boolean).join('\n\n')); toast(t('copied'), 'success'); } catch (e) { fail(e); } }],
      x ? '-' : null, x ? ['trash', t('to_trash'), () => toTrash(), { danger: true }] : null], { placement: 'bottom-end' });
    const title = h('input.etitlei', { type: 'text', value: p.title, placeholder: t('title_ph'), maxlength: 200, 'aria-label': t('title') });
    title.addEventListener('input', () => { p.title = title.value; touched(); });
    const text = h('sav-textarea.wtext', { value: p.text, placeholder: t('text_ph'), rows: 10, resize: 'auto', 'aria-label': t('text'), spellcheck: 'true' });
    text.addEventListener('input', () => { p.text = String(text.value ?? ''); touched(); });
    const mood = moodPicker(p.mood, (v) => { p.mood = v; touched(); }, { size: 42 });
    const others = pages().filter((y) => y.page.date === p.date && y.uid !== (x?.uid || id));
    const sameDay = others.length ? h('p.muted.small.sameday', icon('files'), ' ', t(others.length === 1 ? 'same_day_1' : 'same_day_n', { n: others.length }), ' ', ...others.slice(0, 3).flatMap((y, i) => [i ? ', ' : '', h('a', { href: '#/page/' + y.uid }, y.page.title || y.page.time || t('page'))])) : null;
    const fields = [];
    if (shown('emotions')) fields.push(emotionsField());
    if (shown('color')) fields.push(colorField());
    if (shown('body')) fields.push(bodyField());
    if (shown('energy')) fields.push(energyField());
    if (shown('sleep')) fields.push(sleepField());
    if (shown('weather')) fields.push(weatherField());
    for (const [k, ic] of [['places', 'map-pin'], ['people', 'users'], ['tags', 'hash']]) if (shown(k)) fields.push(chipsField(k, ic));
    if (!shown('places') && shown('location')) fields.splice(fields.length - (shown('people') ? 1 : 0) - (shown('tags') ? 1 : 0), 0, sec('location', 'locate-fixed', t('location'), geoBlock()));
    photoCard = shown('photos') ? photosField() : null;
    if (photoCard) fields.push(photoCard);
    const hidden = FIELDS.filter((k) => !shown(k)), dates = h('div.edates', date, time);
    put(box,
      // back to the calendar, the statistics… it was opened from: a small «← Calendar» above the page; from the diary itself
      // none: the logo leads there (Esc too)
      !APP && fromName() ? h('div.backl', btn(fromName(), { icon: 'arrow-left', appearance: 'ghost', size: 'sm', title: t('back_list') + ' (Esc)', onclick: () => back() })) : null,
      h('div.ebar', APP ? iconBtn('arrow-left', fromName() || t('back_list'), () => back(), { class: 'ebackb' }) : dates, h('span.spacer'), status, fav, menu),
      h('sav-card.writer', { appearance: 'outlined' }, h('div.wtop', dayName, APP ? dates : null, sameDay), title, h('div.moodrow', h('span.flabel', t('mood_q')), mood), text),
      h('div.fields', fields),
      hidden.length ? h('p.muted.small.center.hiddenf', t('fields_hidden', { n: hidden.length }), ' ', h('a', { href: '#/settings/diary' }, t('fields_choose'))) : null);
    if (!uid && !p.text && !APP) setTimeout(() => text.focus?.(), 60); // on a phone the keyboard would cover the mood and the fields
    // the search of actions (⌘J), asked each time it opens; nothing of the page is offered once the Vault is locked
    commands([t('page'), () => (!isOpen() || !p ? [] : [
      ['save', t('save'), () => save(), 'Mod+S'], ['arrow-left', t('back_list'), () => back(), 'Esc'],
      [p.fav ? 'star-off' : 'star', t(p.fav ? 'unstar' : 'star_add'), () => { p.fav = !p.fav; fav.toggleAttribute('pressed', p.fav); touched(); }],
      photoCard && p.photos.length < S.perPage ? ['image-plus', t('photo_add'), async () => photoCard.more(await chooseFiles())] : null,
      ...fields.map((c) => [c.querySelector('.fhead sav-icon')?.getAttribute('name') || '', `${t('go_field')} › ${c.querySelector('.fhead h3').textContent}`, () => c.scrollIntoView({ block: 'center', behavior: 'smooth' })]),
      ['calendar-days', t('see_day'), () => go('#/calendar/' + p.date.slice(0, 7))],
      x ? ['trash', t('to_trash'), () => toTrash()] : null,
    ])]);
  }

  /** The name of the view the page was opened from, when it is not the diary itself. */
  const fromName = () => { const k = { calendar: 'nav_calendar', stats: 'nav_stats', favourites: 'nav_favs', trash: 'nav_trash' }[(S.from || '').split('/')[1]]; return k ? t(k) : ''; };
  /** Back to the list the page was opened from (the diary, the calendar, the statistics…). */
  const back = async () => { await save(); go(S.from || '#/'); };
  async function toTrash() {
    if (!x) return;
    await save();
    try {
      await trashPages([x.uid], true);
      const was = x;
      toast(t('trashed_1', { days: S.trashDays }), 'neutral', { action: btn(t('undo'), { size: 'sm', appearance: 'ghost', onclick: async () => { await trashPages([was.uid], false); go('#/page/' + was.uid); } }) });
      go('#/');
    } catch (e) { fail(e); }
  }

  // ---------------------------------------------------------------- keys, leaving, pictures dropped
  const onKey = (e) => {
    if (e.defaultPrevented) return;
    if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 's') { e.preventDefault(); dirty = dirty || !x; save().then(() => { if (x) toast(t('st_saved'), 'success', { duration: 1500 }); }); }
    if (e.key === 'Escape' && !document.querySelector('sav-dialog[open], sav-drawer[open], sav-popover[open], sav-dropdown[open]') && !e.composedPath().some((n) => /^(sav-date-picker|sav-time-picker|sav-chip-input|sav-command)$/.test(n.localName || ''))) { e.preventDefault(); back(); }
  };
  const onUnload = (e) => { if (dirty || saving) { save(); e.preventDefault(); e.returnValue = ''; } };
  const onHide = () => { if (document.hidden && dirty) save(); }; // an app put aside may be closed without a word
  const onDrop = (e) => { if (!photoCard || !e.dataTransfer?.files?.length) return; e.preventDefault(); photoCard.more([...e.dataTransfer.files]); };
  const onOver = (e) => { if (photoCard && [...(e.dataTransfer?.types || [])].includes('Files')) e.preventDefault(); };
  const onLock = () => { p = null; draw(); }; // locked: what was written goes from memory (it was saved)
  // the page changed on another device and was read again (the list, on return): shown only if nothing is being written here
  addEventListener('keydown', onKey);
  addEventListener('beforeunload', onUnload);
  document.addEventListener('visibilitychange', onHide);
  box.addEventListener('drop', onDrop);
  box.addEventListener('dragover', onOver);
  addEventListener('dy-lock', onLock);
  load();
  draw();
  return async () => {
    try { await save(); } catch { /* said already */ }
    gone = true;
    clearTimeout(timer);
    removeEventListener('keydown', onKey);
    removeEventListener('beforeunload', onUnload);
    document.removeEventListener('visibilitychange', onHide);
    removeEventListener('dy-lock', onLock);
    // a new page left without anything in it: the photos sent for it go
    if (!x && sentHere.length) dropPhotos(sentHere)?.catch(() => {});
  };
}
