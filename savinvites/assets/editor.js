/**
 * The editor of an invitation: on the side what it says (the event), how it looks, how guests answer and what they can
 * bring; next to it the invitation as the guests will see it, drawn again at every change. It saves by itself while one
 * works (inv.save, only the parts that changed). Its guests, things to bring and board are the other tab (guests.js).
 * A draft is seen only by its hosts: "Publish" gives it its link.
 */
import { btn, colorPop, confirm, copyText, dialog, dropBtn, fail, field, h, icon, iconBtn, mobile, num, primary, put, segmented, select, toast } from './ui.js';
import { mediaDialog } from '../../assets/savoffice/media.js';
import { t } from './i18n.js';
import { S, api, drop as dropEvent, inviteHash, keep, shareLink } from './store.js';
import { commands, go, userMenu } from './account.js';
import { ANIMS, ANIM_AMOUNT, ANIM_LEN, ANIM_WHEN, FONTS, FONT_STACK, FRAMES, GROUPS, KINDS, PALETTES, PATTERNS, STYLES, applyLook, kindIcon, lookOf, patternCss, styleOf } from './themes.js';
import { animOpts, celebrate } from './anim.js';
import { renderInvite, shareInvite } from './invite.js';
import { stateBadge } from './home.js';
import { LOCAL_TZ, ZONES, fromLocalInput, moment, toLocalInput } from './time.js';

/** A picture made smaller in the browser (at most `side` pixels, JPEG, under the limit of the server) as a data: URL. */
export async function shrinkImage(file, side = 1600, limit = 420000) {
  if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) throw Object.assign(new Error('bad_image'), { code: 'bad_image' });
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
    const w = img.naturalWidth, hgt = img.naturalHeight;
    let s = Math.min(1, side / Math.max(w, hgt));
    for (let q = .86; ; q -= .12) {
      const c = document.createElement('canvas');
      c.width = Math.round(w * s); c.height = Math.round(hgt * s);
      const x = c.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
      x.drawImage(img, 0, 0, c.width, c.height);
      const d = c.toDataURL('image/jpeg', Math.max(.4, q));
      if (d.length * .75 < limit) return d;
      if (q < .5) s *= .75;
    }
  } finally { URL.revokeObjectURL(url); }
}

const uid = () => Math.random().toString(36).slice(2, 10);

/** The window to share an invitation: its link, the system's sheet, and the usual chats. */
export function shareDialog(E) {
  const url = shareLink(E.id), text = (E.title || t('untitled'));
  const enc = encodeURIComponent;
  const link = h('div.linkrow', h('code', url), btn(t('copy'), { icon: 'copy', size: 'sm', onclick: () => copyText(url, t('link_copied')) }));
  dialog({ title: t('share_invite'), width: '32rem', body: h('div.share', h('p.muted', t('share_t')), link,
    h('div.prow.wrap', navigator.share ? btn(t('share_more'), { icon: 'share-2', onclick: () => shareInvite(E) }) : null,
      btn('WhatsApp', { icon: 'message-circle', href: `https://wa.me/?text=${enc(text + ' ' + url)}`, target: '_blank', rel: 'noopener' }),
      btn('Telegram', { icon: 'send', href: `https://t.me/share/url?url=${enc(url)}&text=${enc(text)}`, target: '_blank', rel: 'noopener' }),
      btn(t('email'), { icon: 'mail', href: `mailto:?subject=${enc(text)}&body=${enc(t('share_mail_body', { t: text }) + '\n\n' + url)}` })),
    h('small.muted', t('share_preview_t'))), actions: [{ label: t('open_invite'), run: () => { window.open(inviteHash(E.id), '_blank', 'noopener'); return false; } }, { label: t('close'), primary: true }] });
}

export async function editorScreen(root, id, tab = 'edit') {
  const r = await api('inv.get', undefined, { id });
  const E = r.event;
  let items = r.items.map((i) => ({ id: i.id, label: i.label, qty: i.qty, link: i.link }));
  let pending = {}, timer = 0, saving = null, gone = false, titleField = null;
  const status = h('span.savest', { 'aria-live': 'polite' });
  const setStatus = (k) => { status.textContent = k ? t(k) : ''; status.dataset.s = k; };

  // ---------------------------------------------------------------- saving as one works
  async function flush() {
    clearTimeout(timer);
    if (!Object.keys(pending).length) return saving;
    const body = { id: E.id, ...pending };
    pending = {};
    setStatus('saving');
    saving = api('inv.save', body).then((res) => {
      const x = res.event;
      // the ids the server gave to new questions, choices and moments
      if ('settings' in body) E.settings.questions.forEach((q, i) => { const s = x.settings.questions[i]; if (!s) return; q.id = s.id; (q.opts || []).forEach((o, j) => { if (s.opts?.[j]) o.id = s.opts[j].id; }); });
      if ('parts' in body && x.parts.length === E.parts.length) E.parts.forEach((p, i) => { p.id = x.parts[i].id; });
      if (res.items) items.forEach((it, i) => { if (res.items[i]) it.id = res.items[i].id; });
      Object.assign(E, { state: x.state, status: x.status, counts: x.counts, updated: x.updated, weather: x.weather, lat: x.lat, lng: x.lng });
      keep(x);
      if (!Object.keys(pending).length) setStatus('saved');
      refreshHead();
      paintPreview();
    }).catch((e) => { setStatus('not_saved'); Object.assign(pending, { ...body, ...pending }); delete pending.id; fail(e); });
    return saving;
  }
  const save = (part, now = false) => { Object.assign(pending, part); setStatus('changed'); clearTimeout(timer); timer = setTimeout(flush, now ? 0 : 700); paintPreview(); };
  const saveSettings = (now) => save({ settings: E.settings }, now);
  const saveTheme = () => save({ theme: E.theme });
  const saveItems = () => save({ items });
  const onUnload = (e) => { if (Object.keys(pending).length) { flush(); e.preventDefault(); e.returnValue = ''; } };
  addEventListener('beforeunload', onUnload);

  // ---------------------------------------------------------------- the frame, as in the other editors of SavOffice
  // the bar on top (logo, title, status, actions), the parts of the invitation on the left, the invitation in the middle with
  // its status bar, the panel of what is chosen on the right and its rail (at the bottom on phones)
  const title = h('sav-input.dtitle', { value: E.title || '', maxlength: 200, size: 'sm', placeholder: t('untitled'), 'aria-label': t('f_title'), spellcheck: 'false' });
  title.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') title.blur(); });
  title.addEventListener('input', () => { E.title = title.value; save({ title: title.value }); refreshHead(true); });
  const badge = h('span.ebadge');
  const guestsB = h('sav-button.gbtn', { icon: 'users', appearance: 'ghost', variant: 'neutral', size: 'md', label: t('tab_guests') });
  guestsB.addEventListener('click', () => show(mode === 'guests' ? 'edit' : 'guests'));
  const pubBtn = h('span.epub');
  const refreshHead = (fromTitle) => {
    if (!fromTitle && title.value !== (E.title || '')) title.value = E.title || '';
    if (fromTitle && titleField && titleField.value !== title.value) titleField.value = title.value;
    put(badge, stateBadge(E));
    put(guestsB, h('span.lbl', t('tab_guests')), E.counts.heads ? h('span.tcount', String(E.counts.heads)) : null);
    guestsB.variant = mode === 'guests' ? 'primary' : 'neutral'; guestsB.appearance = mode === 'guests' ? 'soft' : 'ghost';
    put(pubBtn, E.status === 'draft' ? primary(h('span.lbl', t('publish')), { icon: 'send', label: t('publish'), onclick: publish }) : btn(h('span.lbl', t('share')), { icon: 'user-plus', label: t('share'), variant: 'primary', appearance: 'soft', onclick: () => shareDialog(E) }));
    drawOutline();
  };
  async function publish() {
    if (!E.starts) { toast(t('err_date_required'), 'danger'); show('edit'); setTab('event', true); return; }
    save({ status: 'published' }, true);
    await flush();
    if (E.status === 'published') { toast(t('published'), 'success'); shareDialog(E); }
  }
  const openPreview = () => { flush(); window.open(inviteHash(E.id), '_blank', 'noopener'); };
  const downloadInv = async () => { await flush(); (await import('./files.js')).saveSavinv(E.id, false); };
  const moreList = () => [
    ['eye', t('preview'), openPreview],
    E.status !== 'draft' ? ['link', t('copy_link'), () => copyText(shareLink(E.id), t('link_copied'))] : null,
    '-',
    E.status === 'published' ? ['pencil', t('unpublish'), async () => { if (await confirm(t('unpublish'), t('unpublish_t'), t('unpublish'), false)) { save({ status: 'draft' }, true); } }] : null,
    E.status === 'published' ? ['ban', t('cancel_event'), async () => { if (await confirm(t('cancel_event'), t('cancel_event_t'), t('cancel_event'))) { save({ status: 'cancelled' }, true); } }] : null,
    E.status === 'cancelled' ? ['rotate-ccw', t('restore_event'), () => save({ status: 'published' }, true)] : null,
    ['copy-plus', t('duplicate'), async () => { await flush(); const x = await api('inv.duplicate', { id: E.id }); keep(x.event); go('#/e/' + x.event.id); }],
    ['download', t('download_savinv'), downloadInv],
    ['printer', t('print_invite'), openPreview],
    '-', ['trash', t('delete_invite'), async () => {
      const n = E.counts.yes + E.counts.maybe + E.counts.no + E.counts.wait;
      if (!(await confirm(t('delete_invite'), n ? t('delete_invite_guests', { n }) : t('delete_invite_text'), t('delete')))) return;
      pending = {}; await api('inv.delete', { id: E.id }); dropEvent(E.id); go('#/');
    }, { danger: true }],
  ];
  const top = h('header.etop', h('a.ehome', { href: '#/', title: t('back_invites'), 'aria-label': t('back_invites'), onclick: async (e) => { e.preventDefault(); await flush(); go('#/'); } }, h('img', { src: 'icons/favicon.svg', width: 30, height: 30, alt: '' })),
    h('div.etitle', title, h('div.emeta', badge, status)), h('span.spacer'),
    iconBtn('eye', t('preview'), openPreview, { size: 'md' }), guestsB, pubBtn, mobile() ? null : iconBtn('download', t('download_savinv'), () => downloadInv(), { size: 'md' }),
    dropBtn('ellipsis-vertical', t('more'), moreList, { caret: false, placement: 'bottom-end' }), userMenu());
  const left = h('aside.eleft'), center = h('section.ecenter'), panel = h('aside.epanel'), rail = h('sav-bottom-nav.rail', { label: t('panels') });
  const frame = h('div.editor' + (mobile() ? '' : '.left-open'), top, h('div.emain', left, center, panel, rail));
  put(root, frame);

  // ---------------------------------------------------------------- the invitation in the middle, and its status bar
  const prevPage = h('div.ipage.eprevpage');
  const desk = h('div.edesk', prevPage);
  let device = localStorage.getItem('savinvites-device') || 'computer';
  const deviceSeg = segmented(t('preview_on'), device, [['computer', 'monitor', t('on_computer')], ['phone', 'smartphone', t('on_phone')]].map(([k, ic, l]) => [k, ic, l]), (v) => { device = v; try { localStorage.setItem('savinvites-device', v); } catch { /* private */ } desk.classList.toggle('phone', v === 'phone'); }, { size: 'sm', class: 'devseg', icons: true });
  desk.classList.toggle('phone', !mobile() && device === 'phone'); // on a phone the invitation is already as on a phone
  const leftB = iconBtn('panel-left', t('parts_panel'), () => toggleLeft(), { place: 'top' });
  const bottom = h('div.ebottom', leftB, h('small.muted.ebnote', t('preview_t')), h('span.spacer'), mobile() ? null : deviceSeg,
    btn(h('span.lbl', t('play_anim')), { size: 'sm', appearance: 'ghost', icon: 'sparkles', label: t('play_anim'), onclick: () => celebrate(E.theme.anim, E.theme.color, animOpts(E.theme, { into: prevPage })) }));
  let pv = 0;
  function paintPreview() {
    cancelAnimationFrame(pv);
    pv = requestAnimationFrame(() => { applyLook(prevPage, E.theme); put(prevPage, h('div.iwrap', renderInvite({ ...E, state: E.status === 'draft' ? 'open' : E.state }, { preview: true }))); drawOutline(); });
  }
  function toggleLeft(v) { frame.classList.toggle('left-open', v ?? !frame.classList.contains('left-open')); leftB.on(frame.classList.contains('left-open')); }

  // ---------------------------------------------------------------- the parts of the invitation, on the left
  // each one: where it is on the invitation, the panel (and the field) where it changes, and what it says now
  const PARTS = () => [
    ['cover', E.theme.cover ? 'image' : kindIcon(E.theme.kind), t('o_cover'), E.theme.cover ? t('o_cover_pic') : t('k_' + E.theme.kind), 'look', '.icover, .ideco'],
    ['title', 'type', t('o_title'), E.title || t('untitled'), 'event', '.ititle'],
    ['when', 'calendar-heart', t('o_when'), E.starts ? moment(E.starts, E.tz) : t('date_tbd'), 'event', '.iwhen'],
    ['where', 'map-pin', t('o_where'), E.place || E.address || t('o_none'), 'event', '.iwhere'],
    ['parts', 'list-ordered', t('parts'), E.parts.length ? t(E.parts.length === 1 ? 'o_1_parts' : 'o_n_parts', { n: E.parts.length }) : t('o_none'), 'event', '.iparts'],
    ['descr', 'align-left', t('o_descr'), (E.descr || '').trim().split('\n')[0].slice(0, 60) || t('o_none'), 'event', '.idescr'],
    ['style', 'palette', t('o_style'), [t('font_' + E.theme.font), t('pat_' + E.theme.pattern)].join(' · '), 'look', null],
    ['answers', 'user-check', t('p_answers'), t(E.settings.questions.length === 1 ? 'o_1_questions' : 'o_n_questions', { n: E.settings.questions.length }), 'answers', null],
    ['bring', 'gift', t('p_bring'), E.settings.bring ? t(items.length === 1 ? 'o_1_items' : 'o_n_items', { n: items.length }) : t('o_off'), 'bring', null],
  ];
  function drawOutline() {
    put(left, h('div.lhead', h('h2', t('parts_panel')), iconBtn('panel-left-close', t('close'), () => toggleLeft(false))),
      h('nav.outl', { 'aria-label': t('parts_panel') }, PARTS().map(([k, ic, label, sub, tabK, sel]) => h('button.oitem' + (focusK === k ? '.on' : ''), { type: 'button', onclick: () => goPart(k, tabK, sel) },
        h('span.oic', icon(ic)), h('span.otx', h('b', label), h('small', sub))))));
  }
  let focusK = '';
  function goPart(k, tabK, sel) {
    focusK = k;
    if (mode !== 'edit') show('edit');
    setTab(tabK, true);
    drawOutline();
    // the field in the panel, and the piece of the invitation, for a moment
    requestAnimationFrame(() => {
      const f = panel.querySelector(`[data-k="${k}"]`);
      if (f) { f.scrollIntoView({ block: 'start', behavior: 'smooth' }); f.classList.add('flash'); setTimeout(() => f.classList.remove('flash'), 1400); }
      const p = sel && prevPage.querySelector(sel);
      if (p) { p.scrollIntoView({ block: 'center', behavior: 'smooth' }); p.classList.add('iflash'); setTimeout(() => p.classList.remove('iflash'), 1400); }
      if (mobile()) toggleLeft(false);
    });
  }

  // ---------------------------------------------------------------- pieces of the panels
  const row = (label, help, control) => h('div.orow', h('div.orow-t', h('b', label), help ? h('small', help) : null), h('div.orow-c', control));
  const group = (title, ...rows) => h('div.osec', title ? h('h3', title) : null, h('sav-card.ocard', { appearance: 'outlined' }, h('div.orows', rows.filter(Boolean))));
  const sw = (on, label, help, onchange) => { const s = h('sav-switch', { checked: on || null, 'aria-label': label }); s.addEventListener('change', () => onchange(s.checked)); return row(label, help, s); };
  const setSw = (k, label, help, o = {}) => sw(E.settings[k], label, help, (v) => { E.settings[k] = v; saveSettings(); o.then?.(v); });
  const text = (label, value, onchange, o = {}) => { const n = h(o.multi ? 'sav-textarea' : 'sav-input', { label, value: value || '', maxlength: o.max || 200, rows: o.multi ? o.rows || 4 : null, resize: o.multi ? 'auto' : null, placeholder: o.ph || null, help: o.help || null, size: o.size || null }); n.addEventListener('keydown', (e) => e.stopPropagation()); n.addEventListener('input', () => onchange(n.value)); return n; };
  const datePick = (label, iso, onchange, o = {}) => {
    const i = h('sav-date-picker', { 'sheet-on-mobile': true, mode: 'datetime', 'time-zone': E.tz || LOCAL_TZ, value: toLocalInput(iso, E.tz), placeholder: t('not_set'), size: 'sm', label: o.bare ? null : label, 'aria-label': label });
    i.addEventListener('change', () => onchange(fromLocalInput(i.value, E.tz)));
    return o.clear ? h('div.prow.end', i, iso ? iconBtn('x', t('remove'), () => { onchange(null); o.redraw?.(); }) : null) : i;
  };

  // ---------------------------------------------------------------- Event: what, when, where
  function eventTab() {
    const box = h('div.stack');
    const draw = () => put(box,
      (titleField = text(t('f_title'), E.title, (v) => { E.title = v; save({ title: v }); refreshHead(); }, { max: 200 }), titleField.dataset.k = 'title', titleField),
      text(t('f_hosts'), E.hosts, (v) => { E.hosts = v; save({ hosts: v }); }, { max: 200, ph: t('f_hosts_ph'), help: t('f_hosts_t') }),
      h('div.grid2', { 'data-k': 'when' }, datePick(t('f_starts'), E.starts, (v) => { E.starts = v; save({ starts: v }); }), datePick(t('f_ends'), E.ends, (v) => { E.ends = v; save({ ends: v }); }, { clear: true, redraw: draw })),
      select(t('timezone'), ZONES.map((z) => [z, z.replace(/_/g, ' ')]), E.tz || LOCAL_TZ, (v) => { E.tz = v; save({ tz: v }); draw(); }, { searchable: true }),
      h('sav-divider'),
      h('div.stack', { 'data-k': 'where' }, text(t('f_place'), E.place, (v) => { E.place = v; save({ place: v }); }, { max: 200, ph: t('f_place_ph') }),
      text(t('f_address'), E.address, (v) => { E.address = v; save({ address: v }); }, { max: 400, ph: t('f_address_ph') }),
      h('div.prow.wrap', btn(t('find_map'), { icon: 'map-pin', size: 'sm', onclick: () => findPlace(draw) }),
        E.lat != null ? h('sav-badge', { variant: 'success', appearance: 'soft', pill: true }, icon('check'), ' ', t('on_map')) : h('small.muted', t('on_map_t')),
        E.lat != null ? btn(t('remove'), { size: 'sm', appearance: 'ghost', onclick: () => { E.lat = E.lng = null; save({ lat: null, lng: null }); draw(); } }) : null)),
      h('sav-divider'),
      h('div', { 'data-k': 'descr' }, text(t('f_descr'), E.descr, (v) => { E.descr = v; save({ descr: v }); }, { multi: true, max: 5000, rows: 5, ph: t('f_descr_ph') })),
      h('div.osec', { 'data-k': 'parts' }, h('h3', t('parts')), h('p.muted.small', t('parts_t')), partsBox()));
    draw();
    return box;
  }
  function partsBox() {
    const box = h('div.stack');
    const draw = () => put(box, E.parts.map((p, i) => h('div.epart', h('div.grow.stack', h('div.grid2', text(t('part_title'), p.title, (v) => { p.title = v; save({ parts: E.parts }); }, { max: 120, ph: t('part_title_ph'), size: 'sm' }),
      datePick(t('part_time'), p.time, (v) => { p.time = v; save({ parts: E.parts }); })), text(t('part_place'), p.place, (v) => { p.place = v; save({ parts: E.parts }); }, { max: 200, size: 'sm', ph: t('part_place_ph') })),
    iconBtn('trash', t('remove'), () => { E.parts.splice(i, 1); save({ parts: E.parts }); draw(); }))),
    E.parts.length < 8 ? btn(t('add_part'), { icon: 'plus', size: 'sm', appearance: 'outline', onclick: () => { E.parts.push({ id: uid(), title: '', time: E.starts || null, place: '' }); save({ parts: E.parts }); draw(); } }) : null);
    draw();
    return box;
  }
  function findPlace(after) {
    const qIn = h('sav-input', { label: t('find_map_q'), value: [E.place, E.address].filter(Boolean).join(', '), autofocus: true });
    const list = h('div.places');
    const run = async () => {
      put(list, h('sav-spinner'));
      try {
        const res = await api('inv.geocode', undefined, { q: qIn.value });
        put(list, res.places.length ? h('div.stack', res.places.map((p) => btn(h('span.ptxt', h('b', p.name), h('small', p.address)), { appearance: 'outline', class: 'placebtn', onclick: () => {
          E.lat = p.lat; E.lng = p.lng;
          if (!E.address) E.address = p.address;
          if (!E.place) E.place = p.name;
          save({ lat: p.lat, lng: p.lng, address: E.address, place: E.place }, true); d.hide(); after();
        } }))) : h('p.muted', t('find_none')));
      } catch (e) { put(list, h('p.qerr', h('span', t(e.code === 'rate_limited' ? 'err_rate_limited' : 'err_server')))); }
    };
    qIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); run(); } });
    const d = dialog({ title: t('find_map'), width: '34rem', body: h('div.form', h('p.muted.small', t('find_map_t')), h('div.prow.end', qIn, btn(t('search'), { icon: 'search', onclick: run })), list), actions: [{ label: t('close') }] });
    if (qIn.value.trim().length >= 3) run();
  }

  // ---------------------------------------------------------------- Look
  function lookTab() {
    const box = h('div.stack');
    const th = E.theme;
    const draw = () => {
      const kindBtn = ([k, ic, look]) => h('button.kbtn' + (th.kind === k ? '.on' : ''), { type: 'button', style: `--c:${look.color};--b:${look.bg};--k:${look.ink}`, title: t('k_' + k), onclick: () => { Object.assign(th, lookOf(k)); saveTheme(); draw(); } }, icon(ic), h('span', t('k_' + k)));
      const kinds = h('div.kgroups', GROUPS.map(([g, ks]) => h('div.kgroup', h('span.flabel', t('kg_' + g)), h('div.kpick', ks.map((k) => kindBtn(KINDS.find((x) => x[0] === k)))))));
      const cover = th.cover ? h('div.ecover', h('img', { src: th.cover, alt: '', style: `object-position:50% ${th.coverY}%` })) : null;
      const coverY = th.cover ? h('sav-range', { label: t('cover_pos'), value: th.coverY, min: 0, max: 100, step: 1, oninput: (e) => { th.coverY = +e.currentTarget.value; cover.firstChild.style.objectPosition = `50% ${th.coverY}%`; saveTheme(); } }) : null;
      const pal = h('div.pals', PALETTES.map(([c, b, ink]) => h('button.pal' + (th.color === c && th.bg === b ? '.on' : ''), { type: 'button', title: t('palette'), style: `--c:${c};--b:${b};--k:${ink}`, onclick: () => { Object.assign(th, { color: c, bg: b, ink }); saveTheme(); draw(); } }, h('i'))));
      // a ready style: everything of the look but the occasion and the picture
      const cur = styleOf(th);
      const styles = h('div.stys', STYLES.map(([id, l]) => h('button.sty' + (cur === id ? '.on' : ''), { type: 'button', 'aria-pressed': String(cur === id), onclick: () => { Object.assign(th, l); saveTheme(); draw(); celebrate(l.anim, l.color, animOpts(th, { into: prevPage })); } },
        h('span.sty-pic.fr-' + l.frame, { style: `--b:${l.bg};--k:${l.ink};--c:${l.color};--f:${FONT_STACK[l.font]};--p:${patternCss(l.pattern, l.color)}` }, h('b', 'Aa'), h('i')), h('span', t('sty_' + id)))));
      const fonts = h('div.fonts', FONTS.map((f) => h('button.fnt.f-' + f + (th.font === f ? '.on' : ''), { type: 'button', 'aria-pressed': String(th.font === f), style: `--f:${FONT_STACK[f]}`, onclick: () => { th.font = f; saveTheme(); draw(); } },
        h('b', 'Aa'), h('small', t('font_' + f)))));
      const pats = h('div.pats', PATTERNS.map((pt) => h('button.pat' + (th.pattern === pt ? '.on' : ''), { type: 'button', 'aria-pressed': String(th.pattern === pt), onclick: () => { th.pattern = pt; saveTheme(); draw(); } },
        h('span', { style: `--b:${th.bg};--p:${patternCss(pt, th.color)}` }), t('pat_' + pt))));
      const color = (k, label) => h('div.cf', h('span.flabel', label), colorPop(label, th[k], (v) => { th[k] = v; saveTheme(); }, { list: [...new Set(PALETTES.map((p) => p[k === 'color' ? 0 : k === 'bg' ? 1 : 2]))] }));
      put(box,
        group(t('occasion'), h('div.orow.kwrap', kinds), h('small.muted.kh', t('occasion_t'))),
        group(t('styles'), h('div.orow.lookrow', h('small.muted', t('styles_t')), styles)),
        h('div', { 'data-k': 'cover' }, group(t('cover'), cover, coverY, row(t('cover'), t('cover_t'), h('div.prow', btn(t(th.cover ? 'replace_image' : 'choose_image'), { icon: 'image-plus', size: 'sm', onclick: () => mediaDialog({ image: { onFiles: async ([f]) => { th.cover = await shrinkImage(f); saveTheme(); draw(); } } }) }),
          th.cover ? btn(t('remove'), { size: 'sm', appearance: 'ghost', onclick: () => { th.cover = ''; saveTheme(); draw(); } }) : null)))),
        group(t('colours'), h('div.orow', pal), h('div.orow.grid3', color('color', t('c_accent')), color('bg', t('c_back')), color('ink', t('c_ink')))),
        h('div', { 'data-k': 'style' }, group(t('style'),
          h('div.orow.lookrow', h('span.flabel', t('font')), fonts),
          h('div.orow.lookrow', h('span.flabel', t('pattern')), pats),
          row(t('frame'), null, select(null, FRAMES.map((f) => [f, t('frame_' + f)]), th.frame || 'none', (v) => { th.frame = v; saveTheme(); }, { 'aria-label': t('frame') })),
          row(t('anim'), t('anim_t'), h('div.prow', select(null, ANIMS.map((a) => [a, t('anim_' + a)]), th.anim, (v) => { const was = th.anim; th.anim = v; saveTheme(); if ((was === 'none') !== (v === 'none')) draw(); celebrate(v, th.color, animOpts(th, { into: prevPage })); }, { 'aria-label': t('anim') }),
            iconBtn('sparkles', t('play_anim'), () => celebrate(th.anim, th.color, animOpts(th, { into: prevPage }))))),
          // how the celebration plays: when, how long, how many (not shown with no celebration)
          th.anim && th.anim !== 'none' ? row(t('anim_when'), t('anim_when_t'), select(null, ANIM_WHEN.map((v) => [v, t('aw_' + v)]), th.animWhen || 'both', (v) => { th.animWhen = v; saveTheme(); }, { 'aria-label': t('anim_when') })) : null,
          th.anim && th.anim !== 'none' ? row(t('anim_len'), null, segmented(t('anim_len'), th.animLen || 'normal', ANIM_LEN.map((v) => [v, '=' + t('al_' + v), t('al_' + v)]), (v) => { th.animLen = v; saveTheme(); celebrate(th.anim, th.color, animOpts(th, { into: prevPage })); })) : null,
          th.anim && th.anim !== 'none' ? row(t('anim_amount'), null, segmented(t('anim_amount'), th.animAmount || 'normal', ANIM_AMOUNT.map((v) => [v, '=' + t('aa_' + v), t('aa_' + v)]), (v) => { th.animAmount = v; saveTheme(); celebrate(th.anim, th.color, animOpts(th, { into: prevPage })); })) : null)));
    };
    draw();
    return box;
  }

  // ---------------------------------------------------------------- Answers: who, how many, until when, questions
  function answersTab() {
    const st = E.settings, box = h('div.stack');
    const draw = () => {
      const cap = num(null, st.capacity || '', (v) => { st.capacity = Math.max(0, Math.round(+v || 0)); saveSettings(); draw(); }, { min: 0, max: 5000, empty: true, placeholder: t('no_limit'), 'aria-label': t('capacity') });
      const inCal = h('sav-switch', { checked: E.inCalendar || null, 'aria-label': t('in_calendar') });
      inCal.addEventListener('change', () => { E.inCalendar = inCal.checked; save({ inCalendar: inCal.checked }, true); });
      put(box,
        group(t('g_who'),
          setSw('maybe', t('s_maybe'), t('s_maybe_t')),
          row(t('s_adults'), t('s_adults_t'), num(null, st.adults, (v) => { st.adults = Math.round(v); saveSettings(); }, { min: 0, max: 10, 'aria-label': t('s_adults') })),
          row(t('s_kids'), t('s_kids_t'), num(null, st.kids, (v) => { st.kids = Math.round(v); saveSettings(); }, { min: 0, max: 10, 'aria-label': t('s_kids') })),
          row(t('capacity'), t('capacity_t'), cap),
          st.capacity ? setSw('waitlist', t('s_waitlist'), t('s_waitlist_t')) : null,
          row(t('s_rsvp_by'), t('s_rsvp_by_t'), datePick(t('s_rsvp_by'), st.rsvpBy, (v) => { st.rsvpBy = v; saveSettings(true); }, { clear: true, bare: true, redraw: draw })),
          row(t('s_email'), t('s_email_t'), select(null, [['optional', t('email_optional')], ['required', t('email_required')], ['none', t('email_none')]], st.askEmail, (v) => { st.askEmail = v; saveSettings(); }, { 'aria-label': t('s_email') })),
          setSw('note', t('s_note'), t('s_note_t'))),
        group(t('g_page'),
          row(t('s_list'), t('s_list_t'), select(null, [['counts', t('list_counts')], ['all', t('list_all')], ['none', t('list_none')]], st.guestList, (v) => { st.guestList = v; saveSettings(); }, { 'aria-label': t('s_list') })),
          setSw('board', t('s_board'), t('s_board_t')),
          setSw('countdown', t('s_countdown'), null),
          setSw('weather', t('s_weather'), t('s_weather_t'))),
        group(t('g_notify'),
          setSw('notify', t('s_notify'), S.config.mailReady === false ? t('mail_off') : t('s_notify_t', { e: S.user.email })),
          // the link to SavCalendar under the text, the switch alone on the right: in the narrow panel both fit
          h('div.orow', h('div.orow-t', h('b', t('in_calendar')), h('small', t('in_calendar_t')), E.starts ? h('a.olink', { href: S.calendarUrl + '#/day/' + toLocalInput(E.starts, E.tz).slice(0, 10), target: '_blank', rel: 'noopener' }, icon('external-link'), ' ', t('see_in_calendar')) : null), h('div.orow-c', inCal))),
        h('div.osec', h('h3', t('questions')), h('p.muted.small', t('questions_t')), questionsBox()));
    };
    draw();
    return box;
  }
  function questionsBox() {
    const qs = E.settings.questions, box = h('div.stack');
    const draw = () => put(box, qs.map((q, i) => {
      const opts = q.t === 'single' || q.t === 'multi' ? h('div.qopts', (q.opts || []).map((o, j) => h('div.prow', icon(q.t === 'single' ? 'circle' : 'square'),
        h('div.grow', text(null, o.label, (v) => { o.label = v; saveSettings(); }, { max: 200, size: 'sm', ph: t('option_n', { n: j + 1 }) })),
        iconBtn('x', t('remove'), () => { q.opts.splice(j, 1); saveSettings(); draw(); }))),
      btn(t('add_option'), { icon: 'plus', size: 'sm', appearance: 'ghost', onclick: () => { q.opts.push({ id: uid(), label: '' }); saveSettings(); draw(); } })) : null;
      return h('sav-card.qcard', { appearance: 'outlined' }, h('div.stack',
        h('div.prow', h('div.grow', text(null, q.title, (v) => { q.title = v; saveSettings(); }, { max: 300, ph: t('q_title_ph'), size: 'sm' })),
          select(null, [['short', t('qt_short')], ['long', t('qt_long')], ['single', t('qt_single')], ['multi', t('qt_multi')]], q.t, (v) => { q.t = v; if ((v === 'single' || v === 'multi') && !q.opts?.length) q.opts = [{ id: uid(), label: '' }, { id: uid(), label: '' }]; saveSettings(); draw(); }, { 'aria-label': t('q_type') })),
        opts,
        h('div.prow.wrap.qfoot', select(null, [['yes', t('q_who_yes')], ['all', t('q_who_all')]], q.who, (v) => { q.who = v; saveSettings(); }, { 'aria-label': t('q_who'), class: 'qwho' }),
          (() => { const s = h('sav-switch', { checked: q.req || null, size: 'sm' }, t('required')); s.addEventListener('change', () => { q.req = s.checked; saveSettings(); }); return s; })(), h('div.spacer'),
          i > 0 ? iconBtn('arrow-up', t('move_up'), () => { qs.splice(i - 1, 0, qs.splice(i, 1)[0]); saveSettings(); draw(); }) : null,
          i < qs.length - 1 ? iconBtn('arrow-down', t('move_down'), () => { qs.splice(i + 1, 0, qs.splice(i, 1)[0]); saveSettings(); draw(); }) : null,
          iconBtn('trash', t('remove'), () => { qs.splice(i, 1); saveSettings(); draw(); }))));
    }), qs.length < 20 ? btn(t('add_question'), { icon: 'plus', size: 'sm', appearance: 'outline', onclick: () => { qs.push({ id: uid(), t: 'short', title: '', req: false, who: 'yes' }); saveSettings(); draw(); } }) : null);
    draw();
    return box;
  }

  // ---------------------------------------------------------------- Things to bring (or gifts)
  function bringTab() {
    const st = E.settings, box = h('div.stack');
    const draw = () => put(box,
      group(null, setSw('bring', t('s_bring'), t('s_bring_t'), { then: () => draw() }),
        st.bring ? row(t('s_bring_title'), null, text(null, st.bringTitle, (v) => { st.bringTitle = v; saveSettings(); }, { max: 80, ph: t('bring_title'), size: 'sm' })) : null,
        st.bring ? setSw('bringHide', t('s_bring_hide'), t('s_bring_hide_t')) : null),
      st.bring ? h('div.osec', h('h3', t('items')), h('div.stack', items.map((it, i) => h('div.eitem', h('div.grow.stack', h('div.prow', h('div.grow', text(null, it.label, (v) => { it.label = v; saveItems(); }, { max: 200, ph: t('item_ph'), size: 'sm' })),
          num(null, it.qty, (v) => { it.qty = Math.max(1, Math.round(v)); saveItems(); }, { min: 1, max: 999, 'aria-label': t('item_qty'), style: 'max-width:7.5rem' })),
        text(null, it.link, (v) => { it.link = v; saveItems(); }, { max: 500, ph: t('item_link_ph'), size: 'sm' })),
        h('div.stack0', i > 0 ? iconBtn('arrow-up', t('move_up'), () => { items.splice(i - 1, 0, items.splice(i, 1)[0]); saveItems(); draw(); }) : null,
          iconBtn('trash', t('remove'), () => { items.splice(i, 1); saveItems(); draw(); })))),
      items.length < 100 ? btn(t('add_item'), { icon: 'plus', size: 'sm', appearance: 'outline', onclick: () => { items.push({ label: '', qty: 1, link: '' }); draw(); } }) : null)) : null);
    draw();
    return box;
  }

  // ---------------------------------------------------------------- the panels (rail) and the guests
  let leaveGuests = null, panelTab = mobile() ? '' : 'event', mode = 'edit';
  const TABS = [['event', 'calendar-heart', 'p_event', eventTab], ['look', 'palette', 'p_look', lookTab], ['answers', 'user-check', 'p_answers', answersTab], ['bring', 'gift', 'p_bring', bringTab]];
  function drawRail() {
    queueMicrotask(() => window.SavOffice?.railMore?.(rail));
    put(rail, TABS.map(([k, ic, l]) => h('sav-bottom-nav-item', { label: t(l), icon: ic, value: k, badge: k === 'answers' && E.settings.questions.length ? E.settings.questions.length : null, current: mode === 'edit' && panelTab === k })));
  }
  rail.addEventListener('sav-select', (e) => { e.stopPropagation(); if (mode !== 'edit') { show('edit'); setTab(e.detail.value, true); } else setTab(e.detail.value); });
  function setTab(name, force) { panelTab = force ? name : panelTab === name ? '' : name; drawSide(); }
  function drawSide() {
    frame.classList.toggle('has-panel', mode === 'edit' && !!panelTab);
    drawRail();
    titleField = null;
    if (mode !== 'edit' || !panelTab) return put(panel);
    const [, , l, make] = TABS.find((x) => x[0] === panelTab);
    put(panel, h('div.phead', h('h2', t(l)), iconBtn('x', t('close'), () => setTab(panelTab))), h('div.pbody', make()));
    return undefined;
  }
  async function show(v) {
    leaveGuests?.(); leaveGuests = null;
    mode = v;
    history.replaceState(null, '', (v === 'guests' ? '#/g/' : '#/e/') + E.id);
    frame.classList.toggle('guests-on', v === 'guests');
    refreshHead();
    drawSide();
    if (v === 'guests') {
      await flush();
      const { guestsView } = await import('./guests.js');
      if (gone) return;
      const gbox = h('div.eguests');
      put(center, gbox);
      leaveGuests = await guestsView(gbox, E, { refreshHead, shareDialog: () => shareDialog(E) });
      document.title = t('tab_guests') + ' – ' + (E.title || t('untitled'));
      return;
    }
    put(center, desk, bottom);
    paintPreview();
    document.title = (E.title || t('untitled')) + ' – SavInvites';
  }
  commands([t('tab_edit'), [['send', t(E.status === 'draft' ? 'publish' : 'share'), () => (E.status === 'draft' ? publish() : shareDialog(E))], ['eye', t('preview'), openPreview], ['users', t('tab_guests'), () => show('guests')],
    ...TABS.map(([k, ic, l]) => [ic, t(l), () => { show('edit'); setTab(k, true); }]), ['panel-left', t('parts_panel'), () => toggleLeft()]]]);
  toggleLeft(frame.classList.contains('left-open'));
  await show(tab === 'guests' ? 'guests' : 'edit');
  return () => { gone = true; leaveGuests?.(); flush(); removeEventListener('beforeunload', onUnload); };
}

export { kindIcon };
