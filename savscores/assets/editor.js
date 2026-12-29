/**
 * The editor of a score: its pages as they will be printed, one under the other, with the bar of the notes above them and
 * the palettes and the properties on the side (panels.js).
 *
 * Writing notes works as in the programs of engraving: N (or the pencil) starts the input; a duration (1…7, or the bar),
 * then the letters A…G write the notes at the cursor, each in the octave nearest to the one before; 0 writes a rest,
 * . adds a dot, + ties, ↑ ↓ move the last note by a semitone (⌘/Ctrl: an octave), ⇧ + a letter adds a note to the chord.
 * A click on the staff writes the note where it is pressed (the pitch from the height). Out of the input, a click selects a
 * note, a rest or a measure; the palettes put on the selection what they hold. Every change goes into the history
 * (undo/redo) and into the next save, which sends only the measures that changed.
 */
import { btn, confirm, ctxAt, dialog, drop, face, fail, h, icon, iconBtn, installed, K, mobile, put, toast } from './ui.js';
import { getLang, t } from './i18n.js';
import { S, api, guests, isGuest } from './store.js';
import { commands, go, ownShortcuts, prefs, setPrefs, userMenu } from './account.js';
import { CLEF_MID, DURS, INSTRUMENT, STEPS, cleanItems, cleanSettings, clone, drumAt, emptyMeasure, fixAll, keyAlters, midiOf, nameOf, plainTicks, restEvent, staffKeys, staffKeysOn, ticksOf, uid, walk } from './model.js';
import { layout, writtenKey } from './engrave.js';
import { G } from './glyphs.js';
// the symbol of each rest (as engrave.js draws them), for the rest that follows the mouse with the Rest tool
const REST_GLYPH = { 1: 'rests.0', 2: 'rests.1', 4: 'rests.2', 8: 'rests.3', 16: 'rests.4', 32: 'rests.5', 64: 'rests.6' };
import { pageSVG } from './render.js';
import * as E from './edit.js';
import { createPlayer } from './play.js';
import { registerMusicIcons } from './musicons.js';
import { comments } from './comments.js';
import { buildPalette, buildProps, instrumentsPanel, pagePanel, soundPanel, transposeDialog } from './panels.js';
import { keep as keepOff, take as takeOff, drop as dropOff } from '../../assets/savoffice/offline-keep.js';

const NS = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs = {}) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); return n; };
const r2 = (v) => Math.round(v * 100) / 100;
const MM = 96 / 25.4;
let player = null;

/** The comments asked for by the link of an email (app.js), once, for this score: the part ('' all of it) or null. */
const cmLink = (id) => { const v = JSON.parse(sessionStorage.getItem('savscores-cm') || 'null'); if (!v || v.id !== id) return null; sessionStorage.removeItem('savscores-cm'); return v.a; };
export async function editorScreen(root, id) {
  registerMusicIcons();
  // guest-…: a score of a visit without an account (SavOffice.guest): only in memory while the page is open
  const guest = isGuest(id);
  if (guest && S.user) { const e = new Error('not_found'); e.code = 'not_found'; throw e; }
  if (guest && !guests.has(id)) { const e = new Error('guest_gone'); e.code = 'guest_gone'; throw e; }
  const D = guest ? { ...guests.get(id), version: 0 } : (await api('sc.get', undefined, { id })).score;
  let guestDirty = false;
  if (D.trashed) { const e = new Error('not_found'); e.code = 'not_found'; throw e; }
  // only through its link (not among the people): its page, where it is looked at, played, downloaded and copied
  // (catalog.js, sharedScreen); the people with Read only or Comment open it here without the tools, to read and comment
  if (!guest && D.role === 'viewer' && !D.listed) { location.replace('./?s=' + D.id); return () => {}; }
  const mine = guest || D.mine !== false;
  let ro = !guest && (D.role === 'viewer' || D.role === 'commenter');
  // a change asked for without the right to make it: a word, at most every few seconds
  let roSaid = 0;
  const roNote = () => { if (Date.now() - roSaid > 4000) { roSaid = Date.now(); toast(t(D.role === 'commenter' ? 'sh_ro_cm' : 'sh_ro'), 'neutral'); } };
  if (!guest) { const c = S.scores?.find((x) => x.id === D.id); if (c) c.opened = new Date().toISOString(); }
  if (window.SavOffice) window.SavOffice.offlineEdit = true;
  // changes made without a network and kept in this browser (offline-keep.js), as in SavDiagrams
  const kept = guest ? null : await takeOff('savscores', D.id), newer = !!kept && Array.isArray(kept.dirty) && kept.version !== D.version, server = kept && !newer ? { list: D.list } : null;
  if (kept && !newer) Object.assign(D, { list: kept.list, title: kept.title, settings: kept.settings });
  if (newer) {
    const mine = new Map(kept.list.map((i) => [i.id, i])), ids = new Set(kept.dirty), there = new Set(D.list.map((i) => i.id));
    D.list = [...D.list.filter((i) => !ids.has(i.id) || mine.has(i.id)).map((i) => (ids.has(i.id) ? mine.get(i.id) : i)), ...kept.dirty.filter((x) => mine.has(x) && !there.has(x)).map((x) => mine.get(x))];
    if (kept.titleDirty) D.title = kept.title;
    if (kept.lookDirty) D.settings = kept.settings;
  }
  const it = getLang() === 'it';
  let P = prefs();

  // ---------------------------------------------------------------- state
  let settings = cleanSettings(D.settings);
  const items = new Map();
  let order = [];
  for (const x of fixAll(cleanItems(D.list), settings)) { items.set(x.id, x); order.push(x.id); }
  if (!order.some((k) => items.get(k).t === 'm')) { const m = emptyMeasure(settings, { ts: [4, 4], key: 0 }); items.set(m.id, m); order.push(m.id); }
  let title = D.title, version = D.version;
  const all = () => order.map((k) => items.get(k)).filter(Boolean);
  const measures = () => all().filter((x) => x.t === 'm');
  const doc = () => ({ title, settings, items: all() });
  const keys = () => staffKeysOn(settings); // the staves on the page: those of an instrument turned off are left alone
  const partOf = (sk) => settings.parts.find((p) => sk.startsWith(p.id + '.'));
  let info = walk(all(), settings);

  /** sel: null | {k: 'ev', id, ni (-1: the whole event)} | {k: 'range', m0, m1, s0, s1}. input: the bar of the notes. */
  let sel = null, caret = null, ghost = null, playAt = null, gone = false, textEd = null;
  // rest: the Rest tool is on (a click on a staff writes a rest of d, as a click writes a note with it off)
  const input = { on: false, d: 4, dt: 0, v: 0, rest: false };
  let zoom = (!installed && P.zoom) || (mobile() ? .8 : 1), lastStep = null;
  /** The language of the names of the notes: chosen in the settings, else the one of the score, else of the app. */
  const noteLang = () => P.noteLang || settings.nl || (it ? 'it' : 'en');
  const hist = [], fut = [], dirty = new Set();
  let orderDirty = false, titleDirty = false, lookDirty = false, viewDirty = false;

  /** Where an event is: {mi, sk, v, ei, e}. */
  function locate(eid) {
    const ms = measures();
    for (let mi = 0; mi < ms.length; mi++) for (const [sk, vs] of Object.entries(ms[mi].s || {})) for (let v = 0; v < vs.length; v++) { const ei = vs[v].findIndex((e) => e.id === eid); if (ei >= 0) return { mi, sk, v, ei, e: vs[v][ei] }; }
    return null;
  }
  const selEv = () => (sel?.k === 'ev' ? locate(sel.id) : null);
  /** The events of a voice, measure after measure: [{mi, ei, e, at}]. */
  function seq(sk, v) {
    const out = [];
    measures().forEach((m, mi) => { let at = 0; (m.s?.[sk]?.[v] || []).forEach((e, ei) => { out.push({ mi, ei, e, at }); at += e.d ? ticksOf(e) : info[mi].len; }); });
    return out;
  }
  /** The events of the selection: one, or every one of a range. */
  function selEvents() {
    if (sel?.k === 'ev') { const x = selEv(); return x ? [x] : []; }
    if (sel?.k === 'range') {
      const out = [], ks = keys(), ms = measures();
      for (let mi = sel.m0; mi <= sel.m1; mi++) for (let s = sel.s0; s <= sel.s1; s++) { const sk = ks[s]; (ms[mi]?.s?.[sk] || []).forEach((voice, v) => voice.forEach((e, ei) => out.push({ mi, sk, v, ei, e }))); }
      return out;
    }
    return [];
  }
  const selMeasure = () => (sel?.k === 'range' ? sel.m0 : selEv()?.mi ?? (caret ? caret.mi : null));
  const selStaff = () => (sel?.k === 'range' ? keys()[sel.s0] : selEv()?.sk ?? caret?.sk ?? keys()[0]);

  // ---------------------------------------------------------------- history and saving
  /** list: [[id, before | null, after | null]]; newOrder; settings before/after. */
  function change(list, newOrder = null, record = true, sets = null) {
    if (ro) { roNote(); return; }
    list = list.filter(([, b, a]) => b !== a);
    // lines whose notes are gone go with them
    const after = new Map(items);
    for (const [k, , a] of list) { if (a) after.set(k, a); else after.delete(k); }
    const ids = new Set();
    for (const x of after.values()) if (x.t === 'm') for (const vs of Object.values(x.s || {})) for (const v of vs) for (const e of v) ids.add(e.id);
    for (const x of after.values()) if (x.t === 'sp' && (!ids.has(x.a) || !ids.has(x.b)) && !list.some(([k, , a]) => k === x.id && !a)) list.push([x.id, x, null]);
    if (!list.length && !newOrder && !sets) return;
    const ob = order.slice();
    for (const [k, , a] of list) { if (a) { if (!items.has(k)) order.push(k); items.set(k, a); } else items.delete(k); dirty.add(k); }
    order = order.filter((x) => items.has(x));
    if (newOrder) { const seen = new Set(newOrder); order = [...newOrder.filter((x) => items.has(x)), ...order.filter((x) => !seen.has(x))]; orderDirty = true; }
    if (sets) { settings = sets[1]; lookDirty = true; }
    if (record) { hist.push({ list, ob, oa: order.slice(), sets }); if (hist.length > 300) hist.shift(); fut.length = 0; }
    afterChange();
  }
  function travel(from, to, back) {
    if (ro) return;
    const e = from.pop();
    if (!e) return;
    for (const [k, b, a] of e.list) { const v = back ? b : a; if (v) items.set(k, v); else items.delete(k); dirty.add(k); }
    order = (back ? e.ob : e.oa).filter((x) => items.has(x));
    for (const x of items.keys()) if (!order.includes(x)) order.push(x);
    orderDirty = true;
    if (e.sets) { settings = back ? e.sets[0] : e.sets[1]; lookDirty = true; }
    to.push(e);
    if (sel?.k === 'ev' && !locate(sel.id)) sel = null;
    afterChange();
  }
  const undo = () => { closeText(); travel(hist, fut, true); };
  const redo = () => { closeText(); travel(fut, hist, false); };
  /** A new list of measures (from edit.js) as changes: what is new, changed, gone, and the order. */
  function applyMeasures(list, extra = [], sets = null) {
    const old = measures(), oldIds = old.map((m) => m.id), newIds = list.map((m) => m.id), ch = [...extra];
    for (const m of list) { const prev = items.get(m.id); if (prev !== m) ch.push([m.id, prev || null, m]); }
    const keep = new Set(newIds);
    for (const m of old) if (!keep.has(m.id)) ch.push([m.id, m, null]);
    const same = oldIds.length === newIds.length && oldIds.every((x, i) => x === newIds[i]);
    change(ch, same ? null : [...newIds, ...all().filter((x) => x.t === 'sp').map((x) => x.id)], true, sets);
  }
  /** A change of one measure: patch of its properties (undefined removes one). */
  function patchMeasure(mi, patch) {
    const m = measures()[mi];
    if (!m) return;
    const n = { ...m, ...patch };
    for (const k of Object.keys(n)) if (n[k] === undefined || n[k] === null) delete n[k];
    change([[m.id, m, n]]);
  }
  /** The settings changed (parts, page, words of the title): the measures made right for new staves. */
  function setSettings(patch) {
    const before = settings, after = cleanSettings({ ...settings, ...patch });
    after.parts.forEach((p, i) => { const q = (patch.parts || settings.parts)[i]; if (q?.id) p.id = q.id; });
    const fixed = fixAll(measures(), after);
    settings = after;
    applyMeasures(fixed, [], [before, after]);
  }
  let lastKeys = keys().join();
  function afterChange() {
    info = walk(all(), settings);
    // staves came or went (an instrument added, moved, turned off): what was selected there no longer is
    const ks = keys();
    if (ks.join() !== lastKeys) {
      lastKeys = ks.join();
      if (sel?.k === 'range' || (sel && !ks.includes(selEv()?.sk))) sel = null;
      if (caret && !ks.includes(caret.sk)) { caret = null; if (input.on) setInput(false); }
    }
    render();
    undoB.button.disabled = !hist.length; redoB.button.disabled = !fut.length;
    refreshProps();
    hearNow();
    queueSave();
  }

  let saving = false, again = false, timer = 0, fails = 0, lastThumb = 0, thumbDirty = false;
  const STATUS = { saved: ['cloud-check', 'saved'], saving: ['cloud-upload', 'saving'], wait: ['cloud-upload', 'saving'], error: ['cloud-off', 'not_saved'], offline: ['cloud-off', 'offline_wait'] };
  const status = h('span.wstatus', { role: 'status' });
  const setStatus = (k) => {
    if (guest) { status.dataset.k = 'guest'; status.replaceChildren(icon('cloud-off'), h('span.lbl', t('guest_note'))); status.title = t('guest_note_t'); return; }
    status.dataset.k = k; status.replaceChildren(icon(STATUS[k][0]), h('span.lbl', t(STATUS[k][1]))); status.title = t(STATUS[k][1]);
  };
  const busy = () => dirty.size || orderDirty || titleDirty || lookDirty;
  function queueSave(delay = 900) {
    if (ro) return;
    if (busy()) { thumbDirty = true; setStatus('wait'); }
    clearTimeout(timer);
    timer = setTimeout(() => flush(), delay);
  }
  async function flush(leaving = false) {
    clearTimeout(timer);
    if (saving) { again = true; return; }
    if (!busy() && !viewDirty && !(leaving && thumbDirty)) { if (status.dataset.k !== 'error' && status.dataset.k !== 'offline') setStatus('saved'); return; }
    if (guest) {
      if (busy()) { guestDirty = true; guests.set(D.id, { id: D.id, title, settings: clone(settings), list: all() }); }
      dirty.clear(); orderDirty = titleDirty = lookDirty = viewDirty = thumbDirty = false;
      setStatus('guest');
      return;
    }
    const put = [], del = [];
    for (const x of dirty) { const i = items.get(x); if (i) put.push(i); else del.push(x); }
    const body = { id: D.id, base: version, lang: getLang() };
    if (put.length) body.put = put;
    if (del.length) body.del = del;
    if (orderDirty) body.order = order.slice();
    if (titleDirty) body.title = title;
    if (lookDirty || viewDirty) body.settings = { ...settings, view: { z: r2(zoom) } };
    const sent = { dirty: new Set(dirty), orderDirty, titleDirty, lookDirty, viewDirty };
    dirty.clear(); orderDirty = titleDirty = lookDirty = viewDirty = false;
    saving = true;
    if (put.length || del.length || sent.orderDirty || sent.titleDirty || sent.lookDirty) setStatus('saving');
    try {
      if (thumbDirty && (leaving || Date.now() - lastThumb > 12000)) { const { thumbnail } = await import('./files.js'); body.thumb = await thumbnail(doc()).catch(() => undefined); lastThumb = Date.now(); thumbDirty = false; }
      const res = await api('sc.save', body);
      version = res.version;
      fails = 0;
      if (!busy()) dropOff('savscores', D.id);
      setStatus(dirty.size ? 'wait' : 'saved');
      const card = S.scores.find((b) => b.id === D.id);
      if (card) Object.assign(card, { title, version, measures: measures().length, updated: res.updated || card.updated }, body.thumb !== undefined ? { thumb: body.thumb } : {});
      if (res.stale && !dirty.size) await refresh();
    } catch (e) {
      for (const x of sent.dirty) dirty.add(x);
      orderDirty ||= sent.orderDirty; titleDirty ||= sent.titleDirty; lookDirty ||= sent.lookDirty; viewDirty ||= sent.viewDirty;
      if (body.thumb !== undefined) thumbDirty = true;
      fails++;
      setStatus(e.code === 'network' ? 'offline' : 'error');
      if (e.code === 'network') keepHere();
      if (e.code === 'score_big' || e.code === 'not_found' || e.code === 'unauthenticated') { fail(e); if (e.code !== 'score_big') return; }
      if (!gone) timer = setTimeout(() => flush(), Math.min(30000, 1500 * 2 ** fails));
    } finally {
      saving = false;
      if (again) { again = false; flush(leaving); }
    }
  }
  const keepHere = () => (guest ? undefined : keepOff('savscores', D.id, { title, settings: clone(settings), list: all(), version, dirty: [...dirty], titleDirty, lookDirty }));
  /** Everything saved now, with a new small picture (before the Catalogue copies the score as the server has it). */
  async function saveNow() {
    thumbDirty = true;
    for (let i = 0; i < 60 && (busy() || saving || thumbDirty); i++) {
      await flush(true);
      if (busy() || saving) await new Promise((r) => setTimeout(r, 150));
    }
    if (busy()) throw Object.assign(new Error('not_saved'), { code: 'not_saved' });
  }
  /** «Publish to the Catalogue» (catalog.js): the score of the account, never one of a visit without an account. */
  const publish = async () => {
    closeText();
    if (guest) return window.SavOffice?.guest?.need?.(t('pub_menu'));
    const { publishDialog } = await import('./catalog.js');
    await publishDialog({ id: D.id, title, composer: settings.composer, desc: settings.desc, save: saveNow });
  };
  /** «Share» (share.js): anybody with the link may look at the score, play it, download it and copy it. What it shows is
   *  what is saved, so what waits to be saved leaves first. */
  const openShare = async () => {
    closeText();
    if (guest) return window.SavOffice?.guest?.need?.(t('share'));
    await saveNow().catch(() => {});
    const { shareDialog } = await import('./share.js');
    shareDialog({ id: D.id, title, publish, onChange: (on, people) => { const was = together(); D.shared = on; D.people = people; const c = S.scores?.find((x) => x.id === D.id); if (c) Object.assign(c, { shared: on, people }); syncShare(); if (!was && together()) poll(); } });
  };
  /** Another window, or another person, saved this score: its measures come here (nothing waits to leave from this one).
   *  quiet: from the polling of working together, without a message each time. */
  async function refresh(quiet) {
    const x = (await api('sc.get', undefined, { id: D.id, quiet: 1 })).score;
    version = x.version;
    if (JSON.stringify(x.list) === JSON.stringify(all()) && JSON.stringify(x.settings.parts) === JSON.stringify(settings.parts)) return;
    settings = cleanSettings(x.settings);
    items.clear(); order = [];
    for (const i of fixAll(cleanItems(x.list), settings)) { items.set(i.id, i); order.push(i.id); }
    title = x.title; titleIn.value = title;
    if (sel?.k === 'ev' && !locate(sel.id)) sel = null;
    info = walk(all(), settings);
    render(); refreshProps();
    if (!quiet) toast(t('stale'), 'neutral');
  }

  // ---------------------------------------------------------------- working together (sc.poll)
  // While other people can change the score (it is shared with somebody, or it is somebody else's), every few seconds:
  // its version (newer: what they saved comes here, when nothing of this window waits to leave), and who else has it
  // open now, with a mark on the measure each one is at. Write that ended: the page of the score, to look at it.
  const client = Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-6).padStart(6, '0');
  const hereBox = h('span.here', { hidden: true });
  let peers = [], pollT = 0, polling = false;
  const together = () => !guest && (!mine || (D.people || 0) > 0);
  async function poll() {
    clearTimeout(pollT);
    if (gone || !together()) return;
    if (!document.hidden && !polling) {
      polling = true;
      try {
        const mi = sel?.k === 'range' ? sel.m0 : sel?.mi ?? (input.on ? caret?.mi : -1) ?? -1;
        const r = await api('sc.poll', { id: D.id, client, mi: mi ?? -1 });
        // Write that ended (or a permission changed): the score stays open without the tools
        if (!mine && r.role !== D.role) { D.role = r.role; const was = ro; ro = r.role === 'viewer' || r.role === 'commenter'; if (ro && !was) { goRo(); toast(t('sh_lost'), 'warning'); } cm?.draw(); }
        if (cm && r.comments !== cm.stamp()) cm.load().catch(() => {});
        // each person once (the same account in two windows: the first one)
        peers = r.here.filter((p, i, all) => all.findIndex((q) => q.name === p.name && q.hue === p.hue) === i);
        put(hereBox, peers.slice(0, 4).map((p) => h('span', { title: p.mi >= 0 ? t('sh_here_at', { x: p.name, n: p.mi + 1 }) : p.name }, face(p.name, p.hue, 26))));
        hereBox.hidden = !peers.length;
        hereBox.title = peers.length ? t('sh_here', { x: [...new Set(peers.map((p) => p.name))].join(', ') }) : '';
        paint();
        if (r.version > version && !dirty.size && !saving && !busy()) await refresh(true);
      } catch {}
      polling = false;
    }
    pollT = setTimeout(poll, peers.length ? 4000 : 8000);
  }
  // ---------------------------------------------------------------- comments (comments.js)
  // on a measure (its id) or on the whole score; a mark with how many are open over the measures that have some
  let cm = null, cmOpen = new Map();
  const cmMi = (a) => measures().findIndex((m) => m.id === a);
  if (!guest) cm = comments({
    id: D.id, role: () => (mine ? 'owner' : D.role),
    here: () => { const mi = selMeasure(); return mi == null ? '' : measures()[mi]?.id || ''; },
    label: (a) => { if (!a) return ''; const i = cmMi(a); return i < 0 ? null : t('cm_measure', { n: i + 1 }); },
    go: (a) => { const i = cmMi(a); if (i < 0) return; select({ k: 'range', m0: i, m1: i, s0: 0, s1: 0 }); scrollToMeasure(i); },
    onChange: (list) => { cmOpen = new Map(); for (const c of list) if (!c.parent && !c.resolved && c.a) cmOpen.set(c.a, (cmOpen.get(c.a) || 0) + 1); syncCmB(); paint(); },
  });
  /** The measure on the screen: the first of its boxes, in the middle of the view. */
  function scrollToMeasure(mi) {
    const b = L?.boxes.find((x) => x.mi === mi), el = b && pageEls[b.page];
    if (!el) return;
    const k = px(), r = el.box.getBoundingClientRect(), sr = scroller.getBoundingClientRect();
    scroller.scrollTo({ top: scroller.scrollTop + r.top - sr.top + b.top * k - sr.height / 3, left: scroller.scrollLeft + r.left - sr.left + b.x0 * k - sr.width / 3, behavior: 'smooth' });
  }
  function markComments() {
    if (!L || !cmOpen.size) return;
    const seen = new Set();
    for (const b of L.boxes) {
      const id = measures()[b.mi]?.id, n = id && cmOpen.get(id);
      if (!n || seen.has(b.mi)) continue;
      seen.add(b.mi);
      const el = pageEls[b.page];
      if (!el?.over) continue;
      const g = svgEl('g', { class: 'cmk', 'data-a': id, transform: `translate(${b.x1 - 1.1} ${b.top - 3.2})` });
      g.append(svgEl('path', { d: 'M-1.3 -1.1h2.6a.5.5 0 0 1 .5.5v1.7a.5.5 0 0 1-.5.5h-1.5l-.9.8v-.8h-.2a.5.5 0 0 1-.5-.5v-1.7a.5.5 0 0 1 .5-.5z', transform: 'scale(.9)' }));
      const tx = svgEl('text', { x: 0, y: .45, 'text-anchor': 'middle' });
      tx.textContent = n > 9 ? '9+' : String(n);
      g.append(tx);
      el.over.append(g);
    }
  }
  const cmB = h('sav-button', { icon: 'message-square', label: t('comments'), title: t('comments'), appearance: 'ghost', variant: 'neutral', size: 'sm', square: true, onclick: () => (tab === 'comments' ? setTab('') : openComments()) });
  const syncCmB = () => { cmB.hidden = guest; cmB.setAttribute('icon', cmOpen.size ? 'message-square-text' : 'message-square'); };
  /** The panel of the comments, on the measure that is selected (or the whole score). */
  function openComments(a) { if (tab !== 'comments') setTab('comments'); cm?.open(a ?? cm.here()); }

  /** The measure each of the others is at, framed on the page in their colour. */
  function markPeers() {
    if (!L) return;
    for (const p of peers) {
      if (p.mi < 0) continue;
      for (const b of L.boxes) {
        if (b.mi !== p.mi) continue;
        const el = pageEls[b.page];
        if (!el?.over) continue;
        el.over.append(svgEl('rect', { class: 'peermi', x: b.x0, y: b.top - 2, width: b.x1 - b.x0, height: 8, rx: .6, stroke: `hsl(${p.hue} 65% 45%)` }));
      }
    }
  }

  // ---------------------------------------------------------------- the pages
  const sheets = h('div.sheets'), scroller = h('div.sscroll', { tabindex: -1 }, sheets);
  let L = null, pageEls = [];
  const px = () => zoom * settings.page.sp * MM; // pixels of a staff space
  function render() {
    L = layout(doc(), { it });
    const k = px();
    L.pages.forEach((p, i) => {
      let el = pageEls[i];
      if (!el) {
        el = { box: h('div.sheet', { 'data-p': i }), svg: h('div.svgw'), over: svgEl('svg', { class: 'over' }) };
        el.box.append(el.svg, el.over);
        sheets.append(el.box);
        pageEls[i] = el;
      }
      const html = pageSVG(p, { groups: true });
      if (el.html !== html) { el.svg.innerHTML = html; el.html = html; }
      el.box.style.width = Math.round(p.w * k) + 'px'; el.box.style.height = Math.round(p.h * k) + 'px';
      el.over.setAttribute('viewBox', `0 0 ${p.w} ${p.h}`);
      el.page = p;
    });
    while (pageEls.length > L.pages.length) pageEls.pop().box.remove();
    paint();
    const nOff = settings.parts.filter((p) => p.off).length;
    pagesLabel.textContent = (L.pages.length === 1 ? t('pages_1') : t('pages_n', { n: L.pages.length })) + (nOff ? ' · ' + (nOff === 1 ? t('off_1') : t('off_n', { n: nOff })) : '');
    drawStrip();
  }
  function resize() { const k = px(); pageEls.forEach((el) => { el.box.style.width = Math.round(el.page.w * k) + 'px'; el.box.style.height = Math.round(el.page.h * k) + 'px'; }); zoomLabel.textContent = Math.round(zoom * 100) + '%'; }
  /** The selection, the cursor, the ghost note and the playback, drawn over the pages. */
  function paint() {
    sheets.querySelectorAll('.sel').forEach((n) => n.classList.remove('sel'));
    for (const el of pageEls) el.over.replaceChildren();
    markPeers();
    markComments();
    const ks = keys();
    if (sel?.k === 'ev') {
      const x = selEv();
      if (x) {
        const ref = `${x.mi}:${x.sk}:${x.v}:${x.ei}`;
        const q = sel.ni >= 0 ? sheets.querySelectorAll(`[data-n="${ref}:${sel.ni}"]`) : sheets.querySelectorAll(`g[data-r="${ref}"]`);
        q.forEach((n) => n.classList.add('sel'));
      }
    }
    if (sel?.k === 'range') for (const b of L.boxes) {
      const s = ks.indexOf(b.sk);
      if (b.mi < sel.m0 || b.mi > sel.m1 || s < sel.s0 || s > sel.s1) continue;
      pageEls[b.page]?.over.append(svgEl('rect', { class: 'rng', x: b.x0, y: b.top - 1, width: b.x1 - b.x0, height: 6 }));
    }
    if (input.on && caret) {
      const b = L.boxes.find((q) => q.mi === caret.mi && q.sk === caret.sk);
      if (b) {
        const x = xAt(b, caret.at);
        pageEls[b.page]?.over.append(svgEl('rect', { class: 'caret' + (input.v ? ' v2' : ''), x: x - .25, y: b.top - 1.5, width: .5, height: 7, rx: .2 }));
      }
    }
    if (ghost && input.on) {
      const b = ghost.box, y = b.top + 2 - ghost.pos * .5, o = pageEls[b.page]?.over;
      if (o) {
        if (!input.rest) for (let p = 6; p <= ghost.pos; p += 2) o.append(svgEl('line', { class: 'gl', x1: ghost.x - .35, x2: ghost.x + 1.65, y1: b.top + 2 - p * .5, y2: b.top + 2 - p * .5 }));
        if (!input.rest) for (let p = -6; p >= ghost.pos; p -= 2) o.append(svgEl('line', { class: 'gl', x1: ghost.x - .35, x2: ghost.x + 1.65, y1: b.top + 2 - p * .5, y2: b.top + 2 - p * .5 }));
        if (input.rest) {
          // the rest that a click writes there: its symbol, on the middle line (a whole rest hangs from the fourth one)
          const g = G[REST_GLYPH[input.d] || 'rests.2'];
          o.append(svgEl('path', { class: 'ghost' + (input.v ? ' v2' : ''), d: g[0], transform: `translate(${ghost.x} ${b.top + (input.d <= 1 ? 1 : 2)})` }));
        } else o.append(svgEl('ellipse', { class: 'ghost' + (input.v ? ' v2' : ''), cx: ghost.x + .65, cy: y, rx: .66, ry: .52 }));
      }
    }
    if (playAt) {
      const a = L.at.get(playAt);
      if (a) pageEls[a.page]?.over.append(svgEl('rect', { class: 'play', x: a.x - .5, y: a.y0, width: 2.3, height: a.y1 - a.y0, rx: .4 }));
    }
  }
  /** The x of a tick in a measure of a staff (between two columns when it is not one of them). */
  function xAt(b, at) {
    const c = b.cols.find((q) => q.at === at);
    if (c) return c.x;
    const before = [...b.cols].reverse().find((q) => q.at < at), after = b.cols.find((q) => q.at > at);
    const x0 = before ? before.x : b.cols[0]?.x ?? b.x0 + 1, a0 = before ? before.at : 0;
    const x1 = after ? after.x : b.x1 - 1, a1 = after ? after.at : b.len;
    return x0 + ((x1 - x0) * (at - a0)) / Math.max(1, a1 - a0);
  }
  function scrollToCaret() {
    const target = caret ? L.boxes.find((q) => q.mi === caret.mi && q.sk === caret.sk) : null;
    const x = selEv(), at = x ? L.at.get(x.e.id) : null;
    const p = target ? { page: target.page, x: xAt(target, caret.at), y: target.top } : at ? { page: at.page, x: at.x, y: (at.y0 + at.y1) / 2 } : null;
    if (!p || !pageEls[p.page]) return;
    const el = pageEls[p.page].box, k = px(), sr = scroller.getBoundingClientRect(), er = el.getBoundingClientRect();
    const cx = er.left + p.x * k - sr.left, cy = er.top + p.y * k - sr.top;
    if (cy < 60 || cy > sr.height - 80) scroller.scrollBy({ top: cy - sr.height / 2, behavior: 'smooth' });
    if (cx < 40 || cx > sr.width - 40) scroller.scrollBy({ left: cx - sr.width / 2, behavior: 'smooth' });
  }

  // ---------------------------------------------------------------- writing
  const keyOf = (mi, sk) => { const p = partOf(sk); return p?.ins === 'drums' ? 0 : writtenKey(info[mi]?.key ?? 0, p?.tr || 0); };
  const midOf = (mi, sk) => CLEF_MID[info[mi]?.clefs[sk]] ?? 34;
  const previewNotes = (notes, sk) => { if (!notes?.length || P.sound === false) return; const p = partOf(sk); notes.forEach((n) => { const drum = p?.ins === 'drums'; ensurePlayer().preview(drum ? (drumAt(n.s)?.[1] ?? 38) : midiOf(n) + (p?.tr || 0), p?.ins || 'piano', .7, digital()); }); };
  const digital = () => P.timbre === 'digital'; // the sound chosen in the settings: recorded instruments, or digital
  const ensurePlayer = () => (player = player || createPlayer());
  /** A note of a letter (0…6) where the input is: the octave nearest the note before, the alteration of the key. */
  function noteFor(letter, mi, sk) {
    const prev = lastStep ?? midOf(mi, sk);
    const s = E.nearest(letter, prev), a = keyAlters(keyOf(mi, sk))[letter];
    return a ? { s, a } : { s };
  }
  /** Writes at the cursor (notes, or null for a rest) and moves the cursor after it. */
  function enter(notes) {
    if (!caret) startCaret();
    if (!caret) return;
    const c = caret, len = plainTicks(input.d, input.dt);
    const drums = partOf(c.sk)?.ins === 'drums';
    if (drums && notes) notes = notes.map((n) => ({ ...n, a: undefined, h: drumAt(n.s)?.[2] || undefined }));
    const r = E.write(measures(), settings, c.mi, c.sk, c.v, c.at, len, { notes: notes ? notes.map((n) => { const x = { s: n.s }; if (n.a) x.a = n.a; if (n.h) x.h = n.h; return x; }) : null });
    let list = r.measures;
    if (r.next.mi >= list.length) list = E.insertMeasures(list, settings, list.length, 1);
    applyMeasures(list);
    sel = r.id ? { k: 'ev', id: r.id, ni: -1 } : sel;
    caret = { ...c, mi: r.next.mi, at: r.next.at };
    if (notes?.length) lastStep = notes[notes.length - 1].s;
    previewNotes(notes, c.sk);
    paint(); refreshProps(); scrollToCaret();
  }
  /** The cursor where the selection is (or at the start). */
  function startCaret() {
    const x = selEv();
    if (x) { caret = { mi: x.mi, sk: x.sk, v: x.v, at: E.startOf(measures()[x.mi].s[x.sk][x.v], info[x.mi].len, x.ei) }; input.v = x.v; return; }
    if (sel?.k === 'range') { caret = { mi: sel.m0, sk: keys()[sel.s0], v: input.v, at: 0 }; return; }
    // the first measure with room, else the start
    caret = { mi: 0, sk: keys()[0], v: input.v, at: 0 };
  }
  function setInput(on) {
    input.on = on;
    if (on) { startCaret(); const x = selEv(); if (x && !x.e.r) lastStep = x.e.n[sel.ni >= 0 ? sel.ni : x.e.n.length - 1].s; }
    else { caret = null; ghost = null; input.rest = false; }
    wrap.classList.toggle('inputting', on);
    syncBar(); paint();
  }
  /** The changes made on the notes of the selection: fn(note, event, where) → note | null (gone). */
  function mapNotes(fn, onlySelectedNote = true) {
    const evs = selEvents().filter((x) => !x.e.r);
    if (!evs.length) return false;
    let list = measures().slice();
    for (const x of evs) {
      const m = list[x.mi], vs = m.s[x.sk].slice(), voice = vs[x.v].slice(), e = voice[x.ei];
      const n = e.n.map((q, i) => (sel?.k === 'ev' && onlySelectedNote && sel.ni >= 0 && i !== sel.ni ? q : fn(q, e, x))).filter(Boolean);
      voice[x.ei] = n.length ? { ...e, n: dedupe(n) } : { id: e.id, d: e.d, ...(e.dt ? { dt: e.dt } : {}), r: 1, ...(e.tp ? { tp: e.tp } : {}) };
      vs[x.v] = voice;
      list[x.mi] = { ...m, s: { ...m.s, [x.sk]: vs } };
    }
    applyMeasures(list);
    return true;
  }
  const dedupe = (ns) => { const seen = new Set(); return ns.filter((n) => (seen.has(n.s) ? false : seen.add(n.s))).sort((a, b) => a.s - b.s); };
  /** The changes made on the events of the selection: fn(event, where) → event. */
  function mapEvents(fn, all = false) {
    const evs = selEvents().filter((x) => all || !x.e.r || x.e.d);
    if (!evs.length) return false;
    let list = measures().slice();
    for (const x of evs) {
      const m = list[x.mi], vs = m.s[x.sk].slice(), voice = vs[x.v].slice();
      const n = fn(voice[x.ei], x);
      if (!n) continue;
      for (const k of Object.keys(n)) if (n[k] === undefined) delete n[k];
      voice[x.ei] = n;
      vs[x.v] = voice;
      list[x.mi] = { ...m, s: { ...m.s, [x.sk]: vs } };
    }
    applyMeasures(list);
    return true;
  }
  function transposeSel(kind, up) {
    const done = mapNotes((n, e, x) => (kind === 'semi' ? E.semitone(n, up, keyOf(x.mi, x.sk)) : kind === 'oct' ? E.octave(n, up) : E.diatonic(n, up, keyOf(x.mi, x.sk))));
    if (done) { const x = selEv(); if (x && !x.e.r) { lastStep = x.e.n[Math.max(0, sel.ni)]?.s ?? lastStep; previewNotes(sel.ni >= 0 ? [x.e.n[sel.ni]].filter(Boolean) : x.e.n, x.sk); } }
  }
  /** A duration for the selected events (or the next notes written). */
  function setDuration(d, dt = input.dt) {
    input.d = d; input.dt = dt;
    syncBar();
    if (input.on) return;
    const x = selEv();
    if (!x) return;
    const at = E.startOf(measures()[x.mi].s[x.sk][x.v], info[x.mi].len, x.ei), e = x.e;
    const extra = { ...e };
    delete extra.d; delete extra.dt; delete extra.n; delete extra.r; delete extra.tp;
    const r = E.write(measures(), settings, x.mi, x.sk, x.v, at, plainTicks(d, dt), { notes: e.r ? null : e.n.map((n) => ({ ...n, ti: undefined })), extra });
    applyMeasures(r.measures);
    sel = { k: 'ev', id: r.id || e.id, ni: sel.ni };
    paint(); refreshProps();
  }
  function toggleDot(n = 1) {
    const dt = input.dt === n ? 0 : n;
    if (input.on || !selEv()) { input.dt = dt; syncBar(); return; }
    const x = selEv();
    setDuration(x.e.d || 4, x.e.dt === n ? 0 : n);
  }
  function toggleTie() {
    const x = selEv();
    if (!x || x.e.r) return;
    if (input.on) {
      // a tied note of the same pitch at the cursor
      const notes = x.e.n;
      mapNotes((n) => ({ ...n, ti: 1 }), false);
      enter(notes.map((n) => ({ s: n.s, a: n.a })));
      return;
    }
    const on = !x.e.n.every((n) => n.ti);
    mapNotes((n) => { const q = { ...n }; if (on) q.ti = 1; else delete q.ti; return q; });
  }
  function setAcc(a) {
    mapNotes((n) => { const q = { ...n }; if (a) q.a = a; else delete q.a; if (a === 0 && n.a === 0) q.ac = 1; return q; });
  }
  function toRest() {
    if (sel?.k === 'range') return clearRange();
    const x = selEv();
    if (!x) return;
    if (sel.ni >= 0 && x.e.n?.length > 1) { mapNotes((n, e) => (e.n.indexOf(n) === sel.ni ? null : n)); sel = { ...sel, ni: -1 }; return; }
    applyMeasures(E.toRest(measures(), settings, x.mi, x.sk, x.v, [x.ei]));
    if (!locate(sel.id)) sel = null;
  }
  function clearRange() {
    const ks = keys(), list = measures().slice();
    for (let mi = sel.m0; mi <= sel.m1; mi++) { const m = list[mi], s = { ...m.s }; for (let si = sel.s0; si <= sel.s1; si++) s[ks[si]] = [[restEvent(0)]]; list[mi] = { ...m, s }; }
    applyMeasures(list);
  }
  function addToChord(letter) {
    const x = selEv();
    if (!x || x.e.r) return;
    const top = x.e.n[x.e.n.length - 1].s, s = E.nearest(letter, top + 3) <= top ? E.nearest(letter, top + 3) + 7 : E.nearest(letter, top + 3);
    const a = keyAlters(keyOf(x.mi, x.sk))[letter];
    mapNotes((n) => n, false);
    addNote({ s, ...(a ? { a } : {}) });
  }
  function addNote(n) {
    const x = selEv();
    if (!x || x.e.r) return;
    const list = measures().slice(), m = list[x.mi], vs = m.s[x.sk].slice(), voice = vs[x.v].slice();
    voice[x.ei] = { ...x.e, n: dedupe([...x.e.n, n]) };
    vs[x.v] = voice; list[x.mi] = { ...m, s: { ...m.s, [x.sk]: vs } };
    applyMeasures(list);
    sel = { k: 'ev', id: x.e.id, ni: voice[x.ei].n.findIndex((q) => q.s === n.s) };
    lastStep = n.s;
    previewNotes([n], x.sk);
    paint(); refreshProps();
  }
  function addInterval(k) {
    const x = selEv();
    if (!x || x.e.r) return;
    const base = x.e.n[sel.ni >= 0 ? sel.ni : x.e.n.length - 1].s, s = base + (k - 1), a = keyAlters(keyOf(x.mi, x.sk))[((s % 7) + 7) % 7];
    addNote({ s, ...(a ? { a } : {}) });
  }
  /** Moving the selection: to the event before / after in the voice (across measures). */
  function step(dir) {
    if (input.on && caret) {
      const list = seq(caret.sk, caret.v), i = list.findIndex((q) => q.mi === caret.mi && q.at === caret.at);
      const j = i < 0 ? list.findIndex((q) => q.mi > caret.mi || (q.mi === caret.mi && q.at > caret.at)) - (dir < 0 ? 1 : 0) : i + dir;
      const q = list[Math.max(0, Math.min(list.length - 1, j))];
      if (q) { caret = { ...caret, mi: q.mi, at: q.at }; sel = { k: 'ev', id: q.e.id, ni: -1 }; }
      paint(); refreshProps(); scrollToCaret(); return;
    }
    const x = selEv();
    if (!x) { if (sel?.k === 'range') { const sk = keys()[sel.s0], list = seq(sk, 0); const q = dir > 0 ? list.find((a) => a.mi === sel.m0) : list.filter((a) => a.mi === sel.m0).pop(); if (q) select({ k: 'ev', id: q.e.id, ni: -1 }); } return; }
    const list = seq(x.sk, x.v), i = list.findIndex((q) => q.e.id === x.e.id), q = list[i + dir];
    if (q) select({ k: 'ev', id: q.e.id, ni: -1 });
  }
  function stepMeasure(dir) {
    const mi = selMeasure() ?? 0, n = Math.max(0, Math.min(measures().length - 1, mi + dir)), si = Math.max(0, keys().indexOf(selStaff()));
    if (input.on) { caret = { ...(caret || { sk: keys()[si], v: input.v }), mi: n, at: 0 }; paint(); scrollToCaret(); return; }
    select({ k: 'range', m0: n, m1: n, s0: si, s1: si });
  }
  function stepStaff(dir) {
    const ks = keys();
    if (input.on && caret) { const i = Math.max(0, Math.min(ks.length - 1, ks.indexOf(caret.sk) + dir)); caret = { ...caret, sk: ks[i], v: 0 }; paint(); return; }
    if (sel?.k === 'range') { const s0 = Math.max(0, Math.min(ks.length - 1, sel.s0 + dir)); select({ ...sel, s0, s1: Math.max(s0, Math.min(ks.length - 1, sel.s1 + dir)) }); return; }
    const x = selEv();
    if (!x) return;
    const i = Math.max(0, Math.min(ks.length - 1, ks.indexOf(x.sk) + dir)), list = seq(ks[i], 0), q = list.find((a) => a.mi === x.mi) ;
    if (q) select({ k: 'ev', id: q.e.id, ni: -1 });
  }
  function chordNote(dir) {
    const x = selEv();
    if (!x || x.e.r) return;
    const i = sel.ni < 0 ? (dir > 0 ? 0 : x.e.n.length - 1) : Math.max(0, Math.min(x.e.n.length - 1, sel.ni + dir));
    select({ k: 'ev', id: x.e.id, ni: i });
  }
  function select(s, quiet) {
    sel = s;
    if (input.on && s?.k === 'ev') { const x = selEv(); if (x) caret = { mi: x.mi, sk: x.sk, v: x.v, at: E.startOf(measures()[x.mi].s[x.sk][x.v], info[x.mi].len, x.ei) }; }
    paint(); refreshProps();
    if (!quiet) scrollToCaret();
    const x = selEv();
    if (x && !x.e.r && !quiet && P.sound !== false && !playing()) previewNotes(sel.ni >= 0 ? [x.e.n[sel.ni]].filter(Boolean) : x.e.n, x.sk);
    if (x && !x.e.r) lastStep = x.e.n[Math.max(0, sel.ni)]?.s ?? lastStep;
    updateStatusLine();
  }
  function tuplet(n) {
    const x = selEv();
    if (!x) return;
    const r = E.tuplet(measures(), settings, x.mi, x.sk, x.v, x.ei, n);
    if (!r) return toast(t('tuplet_no'), 'neutral');
    applyMeasures(r.measures);
    sel = { k: 'ev', id: r.id, ni: -1 };
    if (input.on) { caret = { mi: x.mi, sk: x.sk, v: x.v, at: E.startOf(measures()[x.mi].s[x.sk][x.v], info[x.mi].len, x.ei) }; input.d = measures()[x.mi].s[x.sk][x.v][x.ei].d; syncBar(); }
    paint();
  }
  function flipStem() { mapEvents((e, x) => { if (e.r) return null; const up = e.st ? e.st === 'u' : !(Math.max(...e.n.map((n) => n.s)) + Math.min(...e.n.map((n) => n.s)) - 2 * midOf(x.mi, x.sk) >= 0); return { ...e, st: up ? 'd' : 'u' }; }); }
  function toggleArt(a) {
    const evs = selEvents();
    if (!evs.length) return;
    const on = !evs.every((x) => x.e.art?.includes(a));
    mapEvents((e) => { const s = new Set(e.art || []); if (on) s.add(a); else s.delete(a); return { ...e, art: s.size ? [...s] : undefined }; }, true);
  }
  function setDyn(d) {
    const x = selEvents()[0];
    if (!x) return;
    const on = x.e.dyn !== d;
    mapEvents((e, w) => (w === x || sel?.k === 'ev' ? { ...e, dyn: on ? d : undefined } : null), true);
  }
  function setHead(hd) { mapNotes((n) => { const q = { ...n }; if (hd) q.h = hd; else delete q.h; return q; }, false); }
  function setBeam(b) { mapEvents((e) => ({ ...e, bm: b || undefined }), true); }
  function setStem(s) { mapEvents((e) => (e.r ? null : { ...e, st: s || undefined })); }
  /** A line from the selection to the next note (or across the range selected). */
  function addLine(k) {
    let a = null, b = null;
    if (sel?.k === 'range') {
      const sk = keys()[sel.s0], list = seq(sk, 0).filter((q) => q.mi >= sel.m0 && q.mi <= sel.m1 && (k !== 'slur' || !q.e.r));
      a = list[0]?.e.id; b = list[list.length - 1]?.e.id;
    } else {
      const x = selEv();
      if (!x) return toast(t('select_first'), 'neutral');
      const list = seq(x.sk, x.v), i = list.findIndex((q) => q.e.id === x.e.id);
      a = x.e.id;
      const next = list.slice(i + 1).find((q) => k !== 'slur' || !q.e.r) || list[i + 1];
      b = (k === 'slur' ? next : list[i + 1] ? list.slice(i + 1, i + 4).pop() : null)?.e.id || x.e.id;
      if (k === 'ped' || k === 'cresc' || k === 'dim' || k === '8va' || k === '8vb' || k === 'trill') b = (list[i + 1] || list[i]).e.id;
    }
    if (!a || !b || a === b && k === 'slur') return toast(t('select_two'), 'neutral');
    const l = { id: uid(), t: 'sp', k, a, b };
    change([[l.id, null, l]], [...order, l.id]);
  }
  function removeLinesOf() {
    const ids = new Set(selEvents().map((x) => x.e.id)), list = all().filter((x) => x.t === 'sp' && (ids.has(x.a) || ids.has(x.b)));
    if (list.length) change(list.map((x) => [x.id, x, null]));
  }
  // measures
  function measureProps(patch, mi = selMeasure()) {
    if (mi === null || mi === undefined) return toast(t('select_first'), 'neutral');
    const targets = sel?.k === 'range' && Object.keys(patch).some((k) => ['bl', 'brk', 'volta'].includes(k)) ? Array.from({ length: sel.m1 - sel.m0 + 1 }, (_, i) => sel.m0 + i) : [mi];
    const ms = measures(), list = [];
    for (const i of targets) { const m = ms[i], n = { ...m, ...patch }; for (const k of Object.keys(n)) if (n[k] === undefined || n[k] === null) delete n[k]; list.push([m.id, m, n]); }
    change(list);
  }
  function setTime(ts, tsym) {
    const mi = selMeasure() ?? 0;
    applyMeasures(E.rebar(measures(), settings, mi, ts, tsym));
  }
  function setKey(f) {
    const mi = selMeasure() ?? 0, prev = mi > 0 ? info[mi - 1].key : null;
    measureProps({ key: mi > 0 && prev === f ? undefined : f }, mi);
  }
  function setClef(c) {
    const mi = selMeasure() ?? 0, sk = selStaff();
    if (mi === 0) {
      const parts = clone(settings.parts), p = parts.find((q) => sk.startsWith(q.id + '.'));
      p.staves[+sk.split('.').pop()].clef = c;
      const m = measures()[0];
      if (m.clef?.[sk]) { const n = { ...m, clef: { ...m.clef } }; delete n.clef[sk]; if (!Object.keys(n.clef).length) delete n.clef; change([[m.id, m, n]]); }
      return setSettings({ parts });
    }
    const m = measures()[mi], prevClef = info[mi - 1].clefs[sk], cl = { ...(m.clef || {}) };
    if (prevClef === c) delete cl[sk]; else cl[sk] = c;
    patchMeasure(mi, { clef: Object.keys(cl).length ? cl : undefined });
  }
  function insertMeasures(n = 1, at = selMeasure() ?? measures().length) { applyMeasures(E.insertMeasures(measures(), settings, at, n)); }
  function appendMeasures(n = 1) {
    const ms = measures(), last = ms[ms.length - 1];
    let list = E.insertMeasures(ms, settings, ms.length, n);
    // the final barline moves to the new end
    if (last.bl === 'final') { const l2 = { ...last }; delete l2.bl; list[ms.length - 1] = l2; list[list.length - 1] = { ...list[list.length - 1], bl: 'final' }; }
    applyMeasures(list);
  }
  /** A new measure before (or after) the selected ones; with nothing selected, at the beginning (or at the end). The new one
   *  is selected, so the same key again adds another one; while writing notes the cursor stays where it is. */
  function addMeasure(after) {
    if (ro) { roNote(); return; }
    const count = measures().length, mi = selMeasure(), last = sel?.k === 'range' ? sel.m1 : mi, ks = keys().length;
    const at = after ? (last ?? count - 1) + 1 : mi ?? 0, s0 = sel?.k === 'range' ? sel.s0 : Math.max(0, keys().indexOf(selStaff())), s1 = sel?.k === 'range' ? sel.s1 : s0;
    if (at >= count) appendMeasures(1); else insertMeasures(1, at);
    if (input.on) { if (caret && caret.mi >= at) { caret = { ...caret, mi: caret.mi + 1 }; paint(); } return; }
    select({ k: 'range', m0: at, m1: at, s0: Math.min(s0, ks - 1), s1: Math.min(s1, ks - 1) });
  }
  async function deleteMeasures() {
    const m0 = sel?.k === 'range' ? sel.m0 : selMeasure(), m1 = sel?.k === 'range' ? sel.m1 : m0;
    if (m0 === null || m0 === undefined) return;
    const list = E.removeMeasures(measures(), settings, m0, m1);
    if (!list) return toast(t('last_measure'), 'neutral');
    sel = null;
    applyMeasures(list);
  }
  function nextMark() {
    const used = measures().map((m) => m.mark).filter(Boolean), last = used[used.length - 1];
    if (!last) return 'A';
    if (/^[A-Y]$/.test(last)) return String.fromCharCode(last.charCodeAt(0) + 1);
    if (/^\d+$/.test(last)) return String(+last + 1);
    return last + "'";
  }

  // ---------------------------------------------------------------- words on the notes: lyrics, chord symbols, staff text
  function closeText(commit = true) { if (textEd) { const x = textEd; textEd = null; if (commit) x.commit(); x.el.remove(); } }
  function startText(kind, verse = 0) {
    closeText();
    let x = selEv();
    if (!x) { const list = seq(selStaff(), 0); const q = list.find((a) => a.mi === (selMeasure() ?? 0)); if (q) { sel = { k: 'ev', id: q.e.id, ni: -1 }; x = selEv(); } }
    if (!x) return toast(t('select_first'), 'neutral');
    const a = L.at.get(x.e.id), b = L.boxes.find((q) => q.mi === x.mi && q.sk === x.sk);
    if (!a || !b) return;
    const el = pageEls[a.page].box, k = px();
    const cur = kind === 'lyr' ? (x.e.lyr?.[verse] || '').replace(/[-_]$/, '') : kind === 'ch' ? x.e.ch || '' : x.e.tx || '';
    const box = h('input.tin.' + kind, { value: cur, spellcheck: 'false', autocomplete: 'off', 'aria-label': t(kind === 'lyr' ? 'lyrics' : kind === 'ch' ? 'chord' : 'staff_text') });
    const y = kind === 'lyr' ? b.top + 6.2 + verse * 2.6 : b.top - 4;
    Object.assign(box.style, { left: Math.round((a.x - 1) * k) + 'px', top: Math.round(y * k) + 'px', fontSize: Math.round(2 * k) + 'px' });
    el.append(box);
    const id0 = x.e.id;
    const commit = (suffix = '') => {
      const v = box.value.trim();
      const loc = locate(id0);
      if (!loc) return;
      mapEventsAt(loc, (e) => {
        if (kind === 'lyr') { const l = [...(e.lyr || [])]; while (l.length <= verse) l.push(''); l[verse] = v ? v + suffix : ''; while (l.length && !l[l.length - 1]) l.pop(); return { ...e, lyr: l.length ? l : undefined }; }
        if (kind === 'ch') return { ...e, ch: v || undefined };
        return { ...e, tx: v || undefined };
      });
    };
    textEd = { el: box, commit: () => commit(/-$/.test(box.value) ? '' : '') };
    const go2 = (dir, suffix = '') => {
      commit(suffix);
      textEd.el.remove(); textEd = null;
      const loc = locate(id0);
      if (!loc) return;
      const list = seq(loc.sk, loc.v), i = list.findIndex((q) => q.e.id === id0);
      let j = i + dir;
      if (kind === 'lyr') while (list[j] && (list[j].e.r || isTiedInto(list, j))) j += dir;
      const q = list[j];
      if (!q) return;
      sel = { k: 'ev', id: q.e.id, ni: -1 };
      paint();
      startText(kind, verse);
    };
    box.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape') { e.preventDefault(); closeText(); return; } // Escape keeps what was typed, as Enter
      if (e.key === 'Enter') { e.preventDefault(); closeText(); return; }
      if (e.key === 'Tab') { e.preventDefault(); go2(e.shiftKey ? -1 : 1); return; }
      if (kind === 'lyr' && e.key === ' ' && !e.shiftKey) { e.preventDefault(); go2(1); return; }
      if (kind === 'lyr' && e.key === '-' && box.selectionStart === box.value.length) { e.preventDefault(); go2(1, '-'); return; }
      if (kind === 'lyr' && e.key === '_' && box.selectionStart === box.value.length) { e.preventDefault(); go2(1, '_'); return; }
      if (kind === 'lyr' && (e.key === 'ArrowDown' || e.key === 'ArrowUp') && (e.metaKey || e.ctrlKey)) { e.preventDefault(); commit(); textEd.el.remove(); textEd = null; startText(kind, Math.max(0, Math.min(5, verse + (e.key === 'ArrowDown' ? 1 : -1)))); return; }
      if (kind === 'ch' && e.key === ' ') { e.preventDefault(); go2(1); }
    });
    box.addEventListener('blur', () => setTimeout(() => { if (textEd?.el === box) closeText(); }, 120));
    // focused at once: the keys typed fast after a Space or a - go to the next syllable, never to the score
    box.focus({ preventScroll: true }); box.select();
  }
  const isTiedInto = (list, j) => { const p = list[j - 1]?.e; return p && !p.r && !list[j].e.r && p.n.some((n) => n.ti && list[j].e.n.some((q) => q.s === n.s)); };
  function mapEventsAt(loc, fn) {
    const list = measures().slice(), m = list[loc.mi], vs = m.s[loc.sk].slice(), voice = vs[loc.v].slice();
    const n = fn(voice[loc.ei]);
    for (const k of Object.keys(n)) if (n[k] === undefined) delete n[k];
    voice[loc.ei] = n; vs[loc.v] = voice; list[loc.mi] = { ...m, s: { ...m.s, [loc.sk]: vs } };
    applyMeasures(list);
  }

  // ---------------------------------------------------------------- clipboard
  const CLIP = 'savscores:';
  function copySel(cut) {
    let data = null;
    if (sel?.k === 'range') { const ks = keys().slice(sel.s0, sel.s1 + 1); data = E.copyRange(measures(), sel.m0, sel.m1, ks); if (cut) clearRange(); }
    else { const x = selEv(); if (x) { data = { kind: 'savscores-event', e: clone(x.e) }; if (cut) toRest(); } }
    return data ? CLIP + JSON.stringify(data) : null;
  }
  function pasteData(s) {
    if (!s.startsWith(CLIP)) return false;
    let data;
    try { data = JSON.parse(s.slice(CLIP.length)); } catch { return false; }
    if (data.kind === 'savscores-range') {
      const mi = selMeasure(), si = Math.max(0, keys().indexOf(selStaff()));
      if (mi === null || mi === undefined) return toast(t('select_first'), 'neutral');
      const ks = keys().slice(si, si + data.staves);
      applyMeasures(E.pasteRange(measures(), settings, mi, ks, data));
      select({ k: 'range', m0: mi, m1: Math.min(measures().length - 1, mi + data.measures.length - 1), s0: si, s1: si + ks.length - 1 }, true);
      return true;
    }
    if (data.kind === 'savscores-event') {
      const x = selEv();
      if (!x) return toast(t('select_first'), 'neutral');
      const e = data.e, at = E.startOf(measures()[x.mi].s[x.sk][x.v], info[x.mi].len, x.ei), extra = { ...e };
      delete extra.id; delete extra.d; delete extra.dt; delete extra.n; delete extra.r; delete extra.tp;
      const r = E.write(measures(), settings, x.mi, x.sk, x.v, at, e.d ? plainTicks(e.d, e.dt || 0) : info[x.mi].len, { notes: e.r ? null : e.n, extra });
      applyMeasures(r.measures);
      const nx = seq(x.sk, x.v).find((q) => q.mi === r.next.mi && q.at === r.next.at);
      select(nx ? { k: 'ev', id: nx.e.id, ni: -1 } : { k: 'ev', id: r.id, ni: -1 }, true);
      return true;
    }
    return false;
  }
  function repeatSel() {
    if (sel?.k === 'range') { const n = sel.m1 - sel.m0 + 1, data = E.copyRange(measures(), sel.m0, sel.m1, keys().slice(sel.s0, sel.s1 + 1)); let list = measures(); if (sel.m1 + n >= list.length) list = E.insertMeasures(list, settings, list.length, sel.m1 + n - list.length + 1); applyMeasures(E.pasteRange(list, settings, sel.m1 + 1, keys().slice(sel.s0, sel.s1 + 1), data)); select({ ...sel, m0: sel.m1 + 1, m1: sel.m1 + n }, true); return; }
    const x = selEv();
    if (!x) return;
    const list = seq(x.sk, x.v), i = list.findIndex((q) => q.e.id === x.e.id), nx = list[i + 1];
    if (!nx) return;
    sel = { k: 'ev', id: nx.e.id, ni: -1 };
    pasteData(CLIP + JSON.stringify({ kind: 'savscores-event', e: x.e }));
  }

  // ---------------------------------------------------------------- playback
  const playing = () => !!player?.playing;
  // Pause keeps the place (and the cursor on it): Play goes on from there, unless another note or measure was chosen
  // meanwhile; Stop goes back to the start
  let resume = null, playScale = 1, loopOn = false, playRange = null; // playRange: what is playing ({from, to, startId})
  /** The measures of a section: from a rehearsal mark, a start of repeat, a segno or coda, or the measure after a double or
   *  final barline or an end of repeat, to the measure before the next one. */
  function sectionOf(mi) {
    const ms = measures(), starts = (i) => i === 0 || !!(ms[i].rs || ms[i].mark || ms[i].nav === 'segno' || ms[i].nav === 'coda' || ms[i - 1].re || ms[i - 1].bl === 'double' || ms[i - 1].bl === 'final');
    let a = mi, b = mi;
    while (a > 0 && !starts(a)) a--;
    while (b < ms.length - 1 && !starts(b + 1)) b++;
    return [a, b];
  }
  /** What a way of playing plays: {from, to, startId} for the player (null: it needs a selection that is not there).
   *  start: the whole score · here: from the note or the measures selected (or the beginning) to the end · system: the line
   *  the selection is in · section: its section · selection: the measures selected (the measure of the note). */
  function rangeOf(mode) {
    const x = selEv(), mi = selMeasure();
    if (mode === 'start') return {};
    if (mode === 'here') return sel?.k === 'range' ? { from: sel.m0 } : x ? { startId: x.e.id } : {};
    if (mi == null) return null;
    if (mode === 'system') { const sy = L?.systems?.find((q) => q.list.includes(mi)); return sy ? { from: sy.list[0], to: sy.list[sy.list.length - 1] } : { from: mi, to: mi }; }
    if (mode === 'section') { const [a, b] = sectionOf(mi); return { from: a, to: b }; }
    return sel?.k === 'range' ? { from: sel.m0, to: sel.m1 } : { from: mi, to: mi };
  }
  /** How it plays: the metronome, the chords, the sound and the volume of each instrument. */
  const howPlay = () => ({ metronome: !!P.metronome, chords: !!P.playChords, digital: digital(), mutes: new Set(settings.parts.filter((p) => p.mute).map((p) => p.id)), volumes: Object.fromEntries(settings.parts.map((p) => [p.id, p.vol ?? .8])) });
  /** While playing, what changes in the instruments and in the Sound panel is heard at once, without a stop. */
  let heard = '';
  const partsNow = () => JSON.stringify([settings.parts.map((p) => [p.id, p.ins, p.tr, p.staves.length, p.vol, p.mute, p.off]), !!P.metronome, !!P.playChords]);
  function hearNow() {
    if (!player?.playing || heard === partsNow()) return;
    heard = partsNow();
    player.refresh(doc(), howPlay());
  }
  /** The volume of a part while its bar is dragged: it is saved when it is let go. */
  function tryVolume(id, vol) { if (player?.playing) player.mix({ volumes: { ...howPlay().volumes, [id]: vol } }); }
  /** Another speed: from where the music is. */
  function hearSpeed() {
    const pl = player, scale = (P.tempoScale || 100) / 100;
    if (!pl?.playing || !playRange || scale === playScale) return;
    const at = pl.time * playScale; playScale = scale;
    pl.play(doc(), { ...playRange, fromTime: at / scale, loop: loopOn, scale, ...howPlay() });
  }
  /** Play (Space, the button): pause, or go on from the pause, or play from the selection. play(mode): one of the ways of
   *  the menu ▾, from its beginning (also while playing). */
  function play(mode) {
    const pl = ensurePlayer();
    const scale = (P.tempoScale || 100) / 100;
    if (pl.playing && !mode) { resume = { t: pl.time * playScale, sel, r: playRange }; pl.stop(); syncPlay(); paint(); return; }
    // (the time kept is the one at 100%: the speed may change before Play)
    const back = !mode && resume && resume.sel === sel ? resume : null;
    const r = back ? back.r : rangeOf(mode || 'here');
    if (!r) { toast(t('play_pick'), 'neutral'); return; }
    resume = null; playScale = scale; playRange = r; heard = partsNow();
    pl.onPos = (mk) => { playAt = mk.id; paint(); followPlay(mk.id); };
    pl.onWait = (on) => waitPlay(on);
    pl.onEnd = () => { playAt = null; resume = null; syncPlay(); paint(); };
    pl.play(doc(), { ...r, fromTime: back ? back.t / scale : null, loop: loopOn, scale, ...howPlay() });
    syncPlay();
  }
  /** Play in a loop, on or off: while playing, the same stretch goes on from where it is. */
  function toggleLoop() {
    loopOn = !loopOn;
    syncPlay();
    const pl = player;
    if (pl?.playing && playRange) { const at = pl.time; pl.play(doc(), { ...playRange, fromTime: at, loop: loopOn, scale: playScale, ...howPlay() }); }
    else if (resume) resume = null;
    toast(t(loopOn ? 'loop_on' : 'loop_off'), 'neutral');
  }
  /** The sound of the instruments, recorded or digital (the choice of the settings): while playing, the music goes on from where it is. */
  function setTimbre(v) {
    if ((P.timbre || '') === v) return;
    ed.setPref({ timbre: v || null });
    const pl = player;
    if (pl?.playing && playRange) { const at = pl.time; pl.play(doc(), { ...playRange, fromTime: at, loop: loopOn, scale: playScale, ...howPlay() }); }
    if (tab === 'sound') setTab('sound');
  }
  const timbres = () => [[digital() ? 'audio-lines' : 'check', t('timbre_acoustic'), () => setTimbre('')], [digital() ? 'check' : 'audio-lines', t('timbre_digital'), () => setTimbre('digital')]];
  /** The ways of playing: the menu ▾ of Play, the right click on the score and ⌘J. */
  const playWays = () => { const has = selMeasure() != null; return [
    ['skip-back', t('play_start'), () => play('start'), { kbd: 'Shift+Space' }],
    ['play', t('play_here'), () => play('here'), { disabled: !has }],
    ['rows-3', t('play_system'), () => play('system'), { disabled: !has }],
    ['bookmark', t('play_section'), () => play('section'), { disabled: !has }],
    ['square-dashed', t('play_sel'), () => play('selection'), { disabled: !has }],
  ]; };
  function stopPlay() { if (player?.playing) player.stop(); playAt = null; resume = null; syncPlay(); paint(); }
  function followPlay(eid) {
    const a = L.at.get(eid);
    if (!a || !pageEls[a.page]) return;
    const el = pageEls[a.page].box, k = px(), sr = scroller.getBoundingClientRect(), er = el.getBoundingClientRect();
    const y0 = er.top + a.y0 * k - sr.top, y1 = er.top + a.y1 * k - sr.top;
    if (y0 < 0 || y1 > sr.height) scroller.scrollBy({ top: y0 - 40, behavior: 'smooth' });
  }

  // ---------------------------------------------------------------- the bars
  const undoB = iconBtn('undo-2', t('undo'), () => undo(), { kbd: 'Mod+Z' }), redoB = iconBtn('redo-2', t('redo'), () => redo(), { kbd: 'Mod+Shift+Z' });
  // Play: the main button of the score, as «Present» in SavPresentations; Stop next to it
  const playIc = h('sav-icon', { slot: 'prefix', name: 'play' }), playTx = h('span.ptx', t('play'));
  const playB = h('sav-button', { variant: 'primary', size: 'sm', title: t('play') + ' (' + K('Space') + ')' }, playIc, playTx), stopB = h('sav-button', { variant: 'primary', size: 'sm', square: true, icon: 'square', label: t('stop'), title: t('stop') });
  playB.addEventListener('click', () => play()); stopB.addEventListener('click', () => stopPlay());
  // ▾ beside Play, as beside «Present» in SavPresentations: from the beginning, this line, this section, the selection, loop
  // while the sounds of the instruments are on their way (the first time they play) the button waits
  let waitT = 0;
  const waitPlay = (on) => { clearTimeout(waitT); if (on) waitT = setTimeout(() => playB.setAttribute('loading', ''), 250); else playB.removeAttribute('loading'); };
  const playM = drop(h('sav-button.playm', { variant: 'primary', size: 'sm', square: true, icon: 'chevron-down', label: t('play_more'), title: t('play_more') }), () => [...playWays(), '-', [loopOn ? 'check' : 'repeat', t('play_loop'), () => toggleLoop()], '-', ...timbres()], { placement: 'bottom-end', label: t('play_more') });
  const playG = h('sav-button-group.pgroup', playB, playM, stopB);
  const syncPlay = () => { const on = playing(); playIc.setAttribute('name', on ? 'pause' : 'play'); playTx.textContent = t(on ? 'pause' : 'play'); playB.title = t(on ? 'pause' : 'play') + ' (' + K('Space') + ')' + (loopOn ? ' · ' + t('play_loop') : ''); playG.classList.toggle('looping', loopOn); playM.querySelector('sav-button')?.setAttribute('icon', loopOn ? 'repeat' : 'chevron-down'); }; // ▾ shows the loop while it is on
  const ed = {
    get settings() { return settings; }, get sel() { return sel; }, get input() { return input; }, get info() { return info; }, it, measures, keys, selEvents, selEv, selMeasure, selStaff, partOf,
    setSettings, patchMeasure, measureProps, setTime, setKey, setClef, setAcc, toggleArt, setDyn, setHead, setBeam, setStem, addLine, removeLinesOf, toRest, toggleTie, toggleDot, setDuration, tuplet, flipStem,
    insertMeasures, appendMeasures, addMeasure, deleteMeasures, startText, nextMark, select, setInput, mapEvents, mapNotes, applyMeasures, transposeSel, change, all, order: () => order, keyOf,
    get prefs() { return P; }, noteLang, buildKeys: () => { if (keysBox.firstChild) buildKeys(); }, setPref: (x) => { P = { ...P, ...x }; setPrefs(x).catch(() => {}); hearNow(); }, tryVolume, hearSpeed, play, stopPlay, playing, setTimbre, openPanel: (k) => setTab(k), render: () => { info = walk(all(), settings); render(); },
  };
  // the bar of the notes
  const durB = {};
  const DUR_KEYS = { 1: '7', 2: '6', 4: '5', 8: '4', 16: '3', 32: '2', 64: '1' };
  for (const d of [1, 2, 4, 8, 16, 32, 64]) durB[d] = iconBtn('m-n' + d, t('dur_' + d), () => setDuration(d, 0), { kbd: DUR_KEYS[d] });
  // Note input has its name written out (not only the pencil): without it clicks and letters select and change, they
  // do not write; solid while it is on
  const inBtn = h('sav-button.inb', { size: 'sm', variant: 'neutral', appearance: 'outline', 'aria-pressed': 'false' }, icon('m-pencil', { slot: 'prefix' }), h('span.intx', t('input_mode')));
  inBtn.addEventListener('click', () => setInput(!input.on));
  const inputB = h('sav-tooltip', { content: `${t('input_how_t')} (${K('N')})`, placement: 'bottom', delay: 350 }, inBtn);
  inputB.button = inBtn;
  inputB.on = (v) => { inBtn.variant = v ? 'primary' : 'neutral'; inBtn.appearance = v ? 'solid' : 'outline'; inBtn.setAttribute('aria-pressed', String(!!v)); };
  // what to do to write, when something was tried with Note input off and nothing to change (not more than every few seconds)
  let hinted = 0;
  const inputHint = () => { if (Date.now() - hinted < 6000) return; hinted = Date.now(); toast(t('input_how'), 'neutral'); };
  const dotB = iconBtn('m-dot', t('dot'), () => toggleDot(1), { kbd: '.' }), ddotB = iconBtn('m-ddot', t('ddot'), () => toggleDot(2));
  // Rest, as the durations: a tool. While entering notes it is chosen (or put away) and a click on a staff writes a rest
  // there, as a click writes a note; 0 writes one at once at the cursor, as the letters do for notes. With Note input off
  // the selection becomes a rest; with nothing selected Note input starts with the Rest tool on
  const restTool = (on) => { input.rest = on; if (ghost) paint(); syncBar(); };
  const restKey = () => {
    if (input.on) return enter(null);
    return restOf(0);
  };
  const restOf = (d) => {
    if (input.on) { if (d) { input.d = d; input.dt = 0; } restTool(d ? true : !input.rest); return; }
    if (!selEv() && sel?.k !== 'range') { if (d) { input.d = d; input.dt = 0; } setInput(true); restTool(true); toast(t('rest_click'), 'neutral'); return; }
    if (d) { input.d = d; input.dt = 0; syncBar(); }
    const x = d && selEv();
    if (!x) return toRest();
    // the note selected becomes a rest of that length, in one step (one undo)
    const at = E.startOf(measures()[x.mi].s[x.sk][x.v], info[x.mi].len, x.ei);
    const r = E.write(measures(), settings, x.mi, x.sk, x.v, at, plainTicks(d, 0), { notes: null });
    applyMeasures(r.measures);
    sel = { k: 'ev', id: r.id || x.e.id, ni: -1 };
    paint(); refreshProps();
  };
  // the rests of one length (optional buttons of the bar): the Rest tool with that duration
  const restBs = Object.fromEntries([1, 2, 4, 8, 16, 32, 64].map((d) => [d, iconBtn('m-r' + d, t('rest_' + d), () => restOf(d))]));
  const restB = iconBtn('m-rest', t('rest'), () => restOf(0), { kbd: '0' }), tieB = iconBtn('m-tie', t('tie'), () => toggleTie(), { kbd: '+' });
  const flatB = iconBtn('m-flat', t('flat'), () => setAcc(-1), { kbd: '-' }), natB = iconBtn('m-natural', t('natural'), () => setAcc(0), { kbd: '=' }), sharpB = iconBtn('m-sharp', t('sharp'), () => setAcc(1), { kbd: '↑' });
  const tupB = iconBtn('m-tuplet', t('triplet'), () => tuplet(3), { kbd: 'Mod+3' }), flipB = iconBtn('flip-vertical-2', t('flip'), () => flipStem(), { kbd: 'X' });
  const v1B = h('sav-button.vb', { size: 'sm', appearance: 'ghost', variant: 'neutral', title: t('voice') + ' 1 (' + K('Mod+Alt+1') + ')' }, '1'), v2B = h('sav-button.vb', { size: 'sm', appearance: 'ghost', variant: 'neutral', title: t('voice') + ' 2 (' + K('Mod+Alt+2') + ')' }, '2');
  const setVoice = (v) => { input.v = v; if (caret) caret = { ...caret, v }; syncBar(); paint(); };
  v1B.addEventListener('click', () => setVoice(0)); v2B.addEventListener('click', () => setVoice(1));
  const kbdB = iconBtn('piano', t('keyboard'), () => toggleKeys());
  function syncBar() {
    inputB.on(input.on);
    restB.on(input.on && input.rest);
    for (const [d, b] of Object.entries(restBs)) b.on(input.on && input.rest && +d === input.d);
    for (const [d, b] of Object.entries(durB)) b.on(+d === input.d);
    dotB.on(input.dt === 1); ddotB.on(input.dt === 2);
    for (const [b, v] of [[v1B, 0], [v2B, 1]]) { b.variant = input.v === v ? 'primary' : 'neutral'; b.appearance = input.v === v ? 'soft' : 'ghost'; }
    updateStatusLine();
  }
  // every button of the bar of the notes has an id: which ones the bar shows and in what order is a choice of each person
  // (⋮ → Customise the bars, the window shared by the apps of SavOffice, kept with the account in prefs().bars.tools)
  const NB = { input: inputB, ...Object.fromEntries(Object.entries(durB).map(([d, b]) => ['d' + d, b])), dot: dotB, ddot: ddotB, rest: restB, tie: tieB,
    ...Object.fromEntries(Object.entries(restBs).map(([d, b]) => ['r' + d, b])),
    dflat: iconBtn('m-dflat', t('dflat'), () => setAcc(-2)), flat: flatB, natural: natB, sharp: sharpB, dsharp: iconBtn('m-dsharp', t('dsharp'), () => setAcc(2)),
    voices: h('span.vbs', v1B, v2B), tuplet: tupB, flip: flipB,
    octUp: iconBtn('arrow-up', t('oct_up'), () => transposeSel('oct', true), { kbd: 'Mod+↑' }), octDown: iconBtn('arrow-down', t('oct_down'), () => transposeSel('oct', false), { kbd: 'Mod+↓' }),
    ...Object.fromEntries(['stac', 'ten', 'acc', 'marc', 'ferm'].map((a) => [a, iconBtn('m-' + a, t('art_' + a), () => toggleArt(a))])),
    slur: iconBtn('m-slur', t('slur'), () => addLine('slur')), cresc: iconBtn('m-cresc', t('cresc'), () => addLine('cresc')), dim: iconBtn('m-dim', t('dim'), () => addLine('dim')),
    keyboard: kbdB };
  const NB_ITEMS = [['input', 'm-pencil', t('input_mode')], ...[64, 32, 16, 8, 4, 2, 1].map((d) => ['d' + d, 'm-n' + d, t('dur_' + d)]), ['dot', 'm-dot', t('dot')], ['ddot', 'm-ddot', t('ddot')],
    ['rest', 'm-rest', t('rest')], ...[1, 2, 4, 8, 16, 32, 64].map((d) => ['r' + d, 'm-r' + d, t('rest_' + d)]), ['tie', 'm-tie', t('tie')], ['dflat', 'm-dflat', t('dflat')], ['flat', 'm-flat', t('flat')], ['natural', 'm-natural', t('natural')], ['sharp', 'm-sharp', t('sharp')], ['dsharp', 'm-dsharp', t('dsharp')],
    ['voices', 'layers', t('voices')], ['tuplet', 'm-tuplet', t('triplet')], ['flip', 'flip-vertical-2', t('flip')], ['octUp', 'arrow-up', t('oct_up')], ['octDown', 'arrow-down', t('oct_down')],
    ...['stac', 'ten', 'acc', 'marc', 'ferm'].map((a) => [a, 'm-' + a, t('art_' + a)]), ['slur', 'm-slur', t('slur')], ['cresc', 'm-cresc', t('cresc')], ['dim', 'm-dim', t('dim')], ['keyboard', 'piano', t('keyboard')]];
  const NB_DEF = ['input', '|', 'd32', 'd16', 'd8', 'd4', 'd2', 'd1', 'dot', 'ddot', '|', 'rest', 'tie', '|', 'flat', 'natural', 'sharp', '|', 'voices', '|', 'tuplet', 'flip', '~', 'keyboard'];
  const BARS = window.SavOffice?.bars;
  const barPick = (id, def, items) => (BARS ? BARS.pick(P.bars?.[id], def, items) : def);
  const barList = (id, def, items) => { const l = barPick(id, def, items); return BARS ? BARS.layout(l) : l; };
  const barEl = (k, map) => (k === '|' ? h('span.tsep.so-sep') : k === '_' ? h('i.bgap') : k === '~' ? h('span.spacer') : map[k]);
  const notebar = h('div.nbar');
  const layoutNotes = () => notebar.replaceChildren(...barList('tools', NB_DEF, NB_ITEMS).map((k) => barEl(k, NB)).filter(Boolean));
  layoutNotes();

  // the title bar
  const titleIn = h('sav-input.dtitle', { value: title, maxlength: 160, size: 'sm', 'aria-label': t('rename'), spellcheck: 'false' });
  titleIn.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') titleIn.blur(); });
  titleIn.addEventListener('change', () => { const v = titleIn.value.trim(); if (!v) { titleIn.value = title; return; } if (v === title) return; title = v; titleDirty = true; document.title = title + ' – SavScores'; render(); queueSave(300); });
  const exp = async (name) => { closeText(); const f = await import('./files.js'); try { await f[name](doc()); if (guest && name === 'saveSavsco' && !busy()) guestDirty = false; } catch (e) { fail(e); } };
  const dlList = [['download', t('save_savsco'), () => exp('saveSavsco')], '-', ['file-text', t('save_pdf'), () => exp('savePdf')], ['file-music', t('save_musicxml'), () => exp('saveMusicXML')], ['audio-lines', t('save_midi'), () => exp('saveMidi')], ['image', t('save_png'), () => exp('savePng')], ['file-image', t('save_svg'), () => exp('saveSvg')], '-', ['printer', t('print'), () => exp('printScore'), { kbd: 'Mod+P' }]];
  const downloadB = drop(h('sav-button', { icon: 'download', label: t('download_as'), title: t('download_as'), appearance: 'ghost', variant: 'neutral', size: 'sm', square: true }), dlList, { placement: 'bottom-end', label: t('download_as') });
  // on a phone, in the app, Download is only in ⋮: the title has its room
  const phone = () => installed && matchMedia('(max-width: 640px)').matches;
  downloadB.classList.add('dlb');
  const importFile = () => { const f = h('input', { type: 'file', accept: '.savsco,.musicxml,.mxl,.xml' }); f.addEventListener('change', async () => { if (!f.files[0]) return; try { const { readScoreFile } = await import('./files.js'); const d = await readScoreFile(f.files[0]); appendScore(d); } catch (e) { fail(e); } }); f.click(); };
  const moreList = () => [
    ['file-pen-line', t('score_info'), () => setTab('page')],
    ['users', t('instruments'), () => setTab('instruments'), { kbd: 'I' }],
    ['panel-top', t('page_setup'), () => setTab('page')],
    ['audio-lines', t('mixer'), () => setTab('sound')],
    ['arrow-up-down', t('transpose'), () => transposeDialog(ed)],
    '-',
    mine ? ['user-plus', t('share') + '…', () => openShare()] : null,
    mine ? ['send', t('pub_menu'), () => publish()] : null,
    '-',
    ['plus', t('append_measures'), () => appendMeasures(1), { kbd: 'Mod+B' }], ['m-before', t('insert_measure'), () => addMeasure(false), { kbd: 'Shift+M' }], ['m-after', t('insert_after'), () => addMeasure(true), { kbd: 'M' }], ['trash-2', t('delete_measures'), () => deleteMeasures(), { kbd: 'Mod+Del' }],
    ['file-up', t('add_from_file'), () => importFile()],
    phone() ? ['download', t('download'), () => ctxAt(innerWidth - 248, 60, dlList, { label: t('download_as') })] : null,
    '-', ['square-check', t('select_all'), () => select({ k: 'range', m0: 0, m1: measures().length - 1, s0: 0, s1: keys().length - 1 }, true), { kbd: 'Mod+A' }],
    ['zoom-in', t('zoom_in'), () => setZoom(zoom * 1.15), { kbd: 'Mod+=' }], ['zoom-out', t('zoom_out'), () => setZoom(zoom / 1.15), { kbd: 'Mod+-' }], ['scan', t('zoom_width'), () => fitWidth()],
    document.documentElement.requestFullscreen && !installed ? ['maximize', t(document.fullscreenElement ? 'exit_full' : 'full_screen'), () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())?.catch?.(() => {})] : null,
    !mobile() && BARS ? ['settings-2', BARS.menuLabel(), () => barsDialog()] : null, phone() ? null : ['keyboard', t('shortcuts'), () => shortcuts()],
    ...((() => { const d = window.SavOffice?.driveItem?.(mobile()); return d ? ['-', ['cloud-upload', d.label, d.run]] : []; })()),
  ];
  // «Share» in the title bar: a globe while anybody with the link can open the score
  const shareB = h('sav-button', { icon: 'user-plus', label: t('share'), title: t('share'), appearance: 'ghost', variant: 'neutral', size: 'sm', square: true, onclick: () => openShare() });
  const syncShare = () => { shareB.setAttribute('icon', D.shared ? 'globe' : D.people ? 'users' : 'user-plus'); shareB.title = t(D.shared ? 'sh_is_on' : 'share'); shareB.hidden = !mine; };
  syncShare();
  const moreB = drop(h('sav-button', { icon: 'ellipsis-vertical', label: t('more_tools'), title: t('more_tools'), appearance: 'ghost', variant: 'neutral', size: 'sm', square: true }), moreList, { placement: 'bottom-end', label: t('more_tools') });
  const setTitle = (v) => { if (ro || !v || v === title) return; title = v; titleIn.value = v; titleDirty = true; document.title = title + ' – SavScores'; render(); queueSave(300); };
  // the title bar, as in the other editors of SavOffice: the icon (home), the title with what happened to the saving under
  // it, undo and redo, what goes on the score; on the right Play, download, ⋮ and the account
  const homeA = installed ? iconBtn('arrow-left', t('back_home'), () => go(guest ? '#/welcome' : '#/')) : h('a.ehome', { href: guest ? '#/welcome' : '#/', title: t('back_home'), 'aria-label': t('back_home') }, h('img', { src: 'icons/favicon.svg', width: 30, height: 30, alt: '' }));
  const insB = h('span.ins.mhide', iconBtn('mic-vocal', t('lyrics'), () => startText('lyr'), { kbd: 'Mod+L' }), iconBtn('hash', t('chord'), () => startText('ch'), { kbd: 'Mod+K' }), iconBtn('type', t('staff_text'), () => startText('tx'), { kbd: 'Mod+T' }),
    iconBtn('m-mark', t('rehearsal'), () => measureProps({ mark: nextMark() }), { kbd: 'Mod+M' }), iconBtn('m-before', t('m_before_t'), () => addMeasure(false), { kbd: 'Shift+M' }), iconBtn('m-after', t('m_after_t'), () => addMeasure(true), { kbd: 'M' }), iconBtn('plus', t('append_measures'), () => appendMeasures(1), { kbd: 'Mod+B' }));
  // between the title and ⋮ the buttons each person chose (⋮ → Customise the bars); Play is always there
  const TB = { undo: undoB, redo: redoB, lyrics: insB.children[0], chord: insB.children[1], text: insB.children[2], mark: insB.children[3], before: insB.children[4], after: insB.children[5], append: insB.children[6], play: playG, download: downloadB, comments: cmB, share: shareB };
  const TB_ITEMS = [['undo', 'undo-2', t('undo')], ['redo', 'redo-2', t('redo')], ['lyrics', 'mic-vocal', t('lyrics')], ['chord', 'hash', t('chord')], ['text', 'type', t('staff_text')], ['mark', 'm-mark', t('rehearsal')], ['before', 'm-before', t('insert_measure')], ['after', 'm-after', t('insert_after')], ['append', 'plus', t('append_measures')], ['play', 'play', t('play'), { lock: true }], ['comments', 'message-square', t('comments')], ['download', 'download', t('download_as')], ['share', 'user-plus', t('share')]];
  const TB_DEF = ['undo', 'redo', '|', 'lyrics', 'chord', 'text', 'mark', 'before', 'after', 'append', '~', 'play', '|', 'download', 'comments', 'share'];
  const NARROW = new Set(['lyrics', 'chord', 'text', 'mark', 'before', 'after', 'append', '|', '_']); // not on phones (as before: room for the title)
  const top = h('header.stop'), titleBox = h('div.etitle', { 'data-so-name': '' }, titleIn, status), accountBox = h('span.mhide', userMenu());
  const layoutTitle = () => { let l = barList('title', TB_DEF, TB_ITEMS); if (!l.includes('~')) l = [...l, '~']; top.replaceChildren(homeA, titleBox, ...l.map((k) => { const e = barEl(k, TB); e?.classList.toggle('mhide', NARROW.has(k)); return e; }).filter(Boolean), hereBox, moreB, accountBox); };
  layoutTitle();
  /** Without the tools (Read only, Comment): no undo and nothing to add from the title bar. */
  // on a small phone Comments and Share leave the bar (the bar at the bottom and ⋮ have them), so ⋮ stays on the screen
  const roBits = () => { cmB?.classList.toggle('p430', !ro); shareB.classList.toggle('p400', !ro); for (const b of [TB.undo, TB.redo, TB.lyrics, TB.chord, TB.text, TB.mark, TB.before, TB.after, TB.append]) if (b) b.style.display = ro ? 'none' : ''; };
  roBits();
  syncCmB();
  /** Customising the bars (⋮ → Customise the bars): the window shared by the apps of SavOffice, a tab for each bar. */
  function barsDialog() {
    if (!BARS) return;
    BARS.dialog({ bars: [{ id: 'title', items: TB_ITEMS, def: TB_DEF, before: [[null, title]], after: [['ellipsis-vertical', t('more_tools')], ['user', t('account')]] }, { id: 'tools', items: NB_ITEMS, def: NB_DEF }],
      value: { title: barPick('title', TB_DEF, TB_ITEMS), tools: barPick('tools', NB_DEF, NB_ITEMS) },
      save: async (v) => { ed.setPref({ bars: { ...(P.bars || {}), ...v } }); layoutTitle(); layoutNotes(); syncBar(); } });
  }
  BARS?.attach?.({ title: top, tools: notebar }, barsDialog);

  // the panels, from the rail on the right (as in SavDocuments and SavPresentations): one open at a time, with its title
  // and its close button; on phones the rail is at the bottom and a panel opens as a sheet over the score
  // in the order of the suite: the app's own panels (Instruments, Sound), then Elements (here Palettes), Format, Page; the
  // rail has one short word (≤ 9 letters), the panel its whole title (the fourth item, when it differs)
  // (the comments last; to who can only read and comment, only them)
  const ALL_TABS = [['instruments', 'users', 'instruments', 'instr_rail'], ['sound', 'audio-lines', 'sound_tab'], ['palette', 'shapes', 'palettes'], ['props', 'sliders-horizontal', 'format_tab'], ['page', 'panel-top', 'page_tab'], ...(guest ? [] : [['comments', 'message-square', 'comments', 'cm_rail']])];
  let TABS = ro ? ALL_TABS.filter((x) => x[0] === 'comments') : ALL_TABS;
  let tab = mobile() ? '' : (P.tab === undefined ? 'palette' : P.tab || '');
  if (!TABS.some((x) => x[0] === tab)) tab = mobile() ? '' : ro ? 'comments' : 'palette';
  const rail = h('sav-bottom-nav.rail', { label: t('panels') }), panel = h('aside.epanel');
  let paletteEl = null;
  const drawRail = () => { rail.replaceChildren(...TABS.map(([k, ic, l, short]) => h('sav-bottom-nav-item', { label: t(short || l), icon: ic, value: k, current: tab === k || null }))); queueMicrotask(() => window.SavOffice?.railMore?.(rail)); };
  rail.addEventListener('sav-select', (e) => { e.stopPropagation(); setTab(tab === e.detail.value ? '' : e.detail.value); });
  const panelBody = () => tab === 'comments' ? (cm.draw(), cm.el) : tab === 'palette' ? (paletteEl ||= buildPalette(ed)) : tab === 'props' ? buildProps(ed) : tab === 'instruments' ? instrumentsPanel(ed, () => drawPanel()) : tab === 'page' ? pagePanel(ed, title, setTitle) : soundPanel(ed);
  function drawPanel(fresh) {
    if (!tab) { panel.replaceChildren(); return; }
    const y = fresh ? 0 : panel.querySelector('.pbody')?.scrollTop || 0;
    panel.replaceChildren(h('div.phead', h('h2', t(TABS.find((x) => x[0] === tab)[2])), iconBtn('x', t('close'), () => setTab(''))), h('div.pbody', panelBody()));
    panel.querySelector('.pbody').scrollTop = y;
  }
  let tabStep = null; // on phones and tablets a panel is a sheet over the score: the back of the phone closes it first
  function setTab(k) { tab = k; wrap?.classList.toggle('has-panel', !!k); tabStep?.(); tabStep = k && mobile() ? window.savBack?.open(() => setTab('')) : null; if (!mobile()) ed.setPref({ tab: k }); drawRail(); drawPanel(true); }
  const deepActive = () => { let a = document.activeElement; while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement; return a; };
  const typingInPanel = () => { const a = deepActive(); return a && panel.contains(a.getRootNode().host || a) && /^(INPUT|TEXTAREA)$/.test(a.tagName); };
  /** After a change: the properties follow the selection; the other panels show the score as it is now (not while typing). */
  const refreshProps = () => { if (gone) return; updateStatusLine(); if (!tab || tab === 'palette' || typingInPanel() || panel.querySelector('sav-select[open], sav-popover[open]')) return; drawPanel(); };
  drawRail();

  // on the left the pages, small (as the slides in SavPresentations): one press goes to that page
  const strip = h('div.strip', { role: 'list', 'aria-label': t('pages_tab') });
  // «Add measures» under the pages: soft, as the «Add …» buttons inside the panels of the suite
  const addMB = h('sav-button', { icon: 'plus', appearance: 'soft', variant: 'primary', size: 'sm', block: true, title: t('append_measures') + ' (' + K('Mod+B') + ')' }, t('add_end'));
  addMB.addEventListener('click', () => appendMeasures(1));
  // under it, a new measure next to the selected one
  const sideB = (after) => { const b = h('sav-button', { appearance: 'soft', variant: 'neutral', size: 'sm', block: true, title: t(after ? 'm_after_t' : 'm_before_t') + ' (' + K(after ? 'M' : 'Shift+M') + ')' }, t(after ? 'm_after' : 'm_before')); b.addEventListener('click', () => addMeasure(after)); return b; };
  const left = h('aside.eleft', strip, h('div.addm', addMB, sideB(false), sideB(true)));
  let stripT = 0, curPage = 0;
  const drawStrip = () => { clearTimeout(stripT); stripT = setTimeout(() => {
    if (gone || !L) return;
    while (strip.children.length > L.pages.length) strip.lastChild.remove();
    pageEls.forEach((el, i) => {
      let b = strip.children[i];
      if (!b) { b = h('button.pthumb', { type: 'button', role: 'listitem', 'aria-label': t('page_n', { n: i + 1 }) }, h('span.pn', String(i + 1)), h('span.pimg')); b.addEventListener('click', () => toPage(i)); strip.append(b); }
      const img = b.lastChild;
      if (img.dataset.h !== el.html) { img.innerHTML = el.html; img.dataset.h = el.html; img.style.aspectRatio = `${el.page.w} / ${el.page.h}`; }
      b.classList.toggle('on', i === curPage);
    });
  }, 250); };
  const toPage = (i) => { const el = pageEls[i]; if (el) scroller.scrollTo({ top: el.box.offsetTop - 16, behavior: 'smooth' }); };
  scroller.addEventListener('scroll', () => { const y = scroller.scrollTop + scroller.clientHeight / 3; let i = 0; pageEls.forEach((el, k) => { if (el.box.offsetTop <= y) i = k; }); if (i !== curPage) { curPage = i; [...strip.children].forEach((b, k) => b.classList.toggle('on', k === i)); } }, { passive: true });
  let stripOn = !mobile() && P.strip !== false;
  const toggleStrip = () => { stripOn = !stripOn; wrap.classList.toggle('nostrip', !stripOn); stripB.on(stripOn); ed.setPref({ strip: stripOn }); requestAnimationFrame(() => resize()); };
  const stripB = iconBtn('panel-left', t('toggle_pages'), () => toggleStrip(), { place: 'top' });

  // the status line and the zoom
  const statusLine = h('span.sline');
  const pagesLabel = h('span.muted.small');
  const zoomLabel = h('sav-button.zl', { size: 'sm', appearance: 'ghost', variant: 'neutral', title: t('zoom_100') }, '100%');
  zoomLabel.addEventListener('click', () => setZoom(1));
  const setZoom = (z) => { zoom = Math.max(.3, Math.min(3, z)); resize(); paint(); if (!mobile() && !installed) ed.setPref({ zoom }); }; // a phone or a tablet opens a score as wide as its screen: its zoom is not the one of the computer
  const fitWidth = () => { const w = scroller.clientWidth - 40, p = L.pages[0]; if (p) setZoom(w / (p.w * settings.page.sp * MM)); };
  const foot = h('footer.sfoot', h('span.mhide', stripB), statusLine, h('span.spacer'), pagesLabel, iconBtn('zoom-out', t('zoom_out'), () => setZoom(zoom / 1.15), { place: 'top' }), zoomLabel, iconBtn('zoom-in', t('zoom_in'), () => setZoom(zoom * 1.15), { place: 'top' }));
  function updateStatusLine() {
    const x = selEv();
    let s = '';
    if (input.on) s = t(input.rest ? 'st_rest' : 'st_input', { d: t('dur_' + input.d) + (input.dt ? (input.dt === 2 ? ' ' + t('ddot').toLowerCase() : ' ' + t('dot').toLowerCase()) : ''), v: input.v + 1 });
    else if (x) {
      const p = partOf(x.sk), beat = 1 + Math.floor(E.startOf(measures()[x.mi].s[x.sk][x.v], info[x.mi].len, x.ei) / (1920 / info[x.mi].ts[1]));
      const what = x.e.r ? t('rest') + (x.e.d ? ' · ' + t('dur_' + x.e.d) : '') : (sel.ni >= 0 ? nameOf(x.e.n[sel.ni], noteLang()) : x.e.n.map((n) => nameOf(n, noteLang())).join(' ')) + ' · ' + t('dur_' + x.e.d);
      const pn = (p?.name || INSTRUMENT[p?.ins]?.[it ? 2 : 1] || '') + (p?.staves.length > 1 ? ' (' + (+x.sk.split('.').pop() + 1) + ')' : '');
      s = [`${t('measure')} ${info[x.mi].num || 1}, ${t('beat')} ${beat}`, pn, `${t('voice')} ${x.v + 1}`, what].filter(Boolean).join(' · ');
    } else if (sel?.k === 'range') s = sel.m0 === sel.m1 ? `${t('measure')} ${info[sel.m0]?.num}` : t('measures_sel', { a: info[sel.m0]?.num, b: info[sel.m1]?.num });
    else s = t('st_hint');
    statusLine.textContent = s; statusLine.title = s;
  }

  // the piano keyboard
  const keysBox = h('div.pkeys', { hidden: P.keys !== true });
  function buildKeys() {
    const row = h('div.pkrow');
    for (let m = 36; m <= 96; m++) {
      const black = [1, 3, 6, 8, 10].includes(m % 12);
      const k = h('button.pk' + (black ? '.blk' : ''), { 'data-m': m, title: nameOf({ s: Math.floor(m / 12 - 1) * 7 + [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6][m % 12], a: black ? 1 : 0 }, noteLang()), tabindex: -1 }, m % 12 === 0 ? h('small', nameOf({ s: (m / 12 - 1) * 7 }, noteLang())) : null);
      k.addEventListener('pointerdown', (e) => { e.preventDefault(); keyPressed(m, e.shiftKey); });
      row.append(k);
    }
    put(keysBox, row);
    requestAnimationFrame(() => { const c = keysBox.querySelector('[data-m="60"]'); if (c) keysBox.scrollLeft = c.offsetLeft - keysBox.clientWidth / 2 + 40; });
  }
  function keyPressed(m, chord) {
    const sk = caret?.sk || selStaff(), mi = caret?.mi ?? selMeasure() ?? 0;
    const sp = m % 12, black = [1, 3, 6, 8, 10].includes(sp), oct = Math.floor(m / 12) - 1;
    const key = keyOf(mi, sk), flats = key < 0;
    const steps = flats ? [0, 1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6] : [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6];
    const st = steps[sp], a = black ? (flats ? -1 : 1) : 0;
    const n = { s: oct * 7 + st, ...(a ? { a } : {}) };
    const p = partOf(sk);
    if (!input.on && !chord) { ensurePlayer().preview(m + (p?.tr || 0) * 0, p?.ins || 'piano', .7, digital()); const x = selEv(); if (x && !x.e.r) mapNotes(() => n); else if (!x) inputHint(); return; }
    if (chord || (input.on && false)) return addNote(n);
    if (input.rest) restTool(false); // a key of the piano writes a note: the Rest tool is put away
    enter([n]);
  }
  const toggleKeys = () => { keysBox.hidden = !keysBox.hidden; if (!keysBox.hidden && !keysBox.firstChild) buildKeys(); kbdB.on(!keysBox.hidden); ed.setPref({ keys: !keysBox.hidden }); };

  const wrap = h('div.sc' + (tab ? '.has-panel' : '') + (stripOn ? '' : '.nostrip') + (ro ? '.ro' : ''), top, notebar, h('div.sbody', left, h('div.sedit', scroller, keysBox, foot), panel, rail));
  stripB.on(stripOn);
  drawPanel(true);
  put(root, wrap);
  if (!keysBox.hidden) buildKeys();
  kbdB.on(!keysBox.hidden);

  // ---------------------------------------------------------------- pointer on the pages
  /** The page and the point (in staff spaces) under a pointer event. */
  function pointOf(e) {
    const box = e.target.closest?.('.sheet');
    if (!box) return null;
    const p = +box.dataset.p, r = box.getBoundingClientRect(), k = px();
    return { page: p, x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k };
  }
  function hitAt(pt) {
    let best = null, bd = 1e9;
    for (const hh of L.hits) {
      if (hh.page !== pt.page) continue;
      const dx = Math.max(hh.x - pt.x, 0, pt.x - (hh.x + hh.w)), dy = Math.max(hh.y - pt.y, 0, pt.y - (hh.y + hh.h)), d = Math.hypot(dx, dy);
      if (d < .45 && d < bd) { bd = d; best = hh; }
    }
    return best;
  }
  const boxAt = (pt) => L.boxes.find((b) => b.page === pt.page && pt.x >= b.x0 && pt.x <= b.x1 && pt.y >= b.top - 3.5 && pt.y <= b.top + 7.5);
  /** In the input: the column nearest the pointer (where the note goes) and the pitch from the height. */
  function spotAt(pt) {
    const b = boxAt(pt);
    if (!b) return null;
    let col = b.cols[0] || { at: 0, x: b.x0 + 2 };
    for (const c of b.cols) if (c.x - .8 <= pt.x) col = c;
    const pos = Math.round((b.top + 2 - pt.y) / .5);
    return { box: b, at: col.at, x: col.x, pos: Math.max(-14, Math.min(14, pos)) };
  }
  let drag = null, tapped = null;
  /** The selected note (or chord) sounds, as when the arrows reach it. */
  const soundSel = () => { const x = selEv(); if (x && !x.e.r && P.sound !== false && !playing()) previewNotes(sel.ni >= 0 ? [x.e.n[sel.ni]].filter(Boolean) : x.e.n, x.sk); };
  // a finger that scrolls the score writes and selects nothing: what it touches counts when it is lifted
  let touched = null;
  scroller.addEventListener('pointerdown', (e) => {
    tapped = null;
    if (e.pointerType !== 'touch') return press(e);
    touched = e.isPrimary ? { x: e.clientX, y: e.clientY } : null;
  });
  function press(e) {
    if (e.button === 2) return;
    // the mark of the comments of a measure: its comments
    const mk = e.target.closest?.('.cmk');
    if (mk) { e.preventDefault(); e.stopPropagation(); const i = cmMi(mk.dataset.a); if (i >= 0) select({ k: 'range', m0: i, m1: i, s0: 0, s1: 0 }); openComments(mk.dataset.a); return; }
    const pt = pointOf(e);
    if (!pt) { if (!input.on && e.target === scroller) select(null, true); return; }
    closeText();
    if (input.on) {
      const s = spotAt(pt);
      if (!s) return;
      caret = { mi: s.box.mi, sk: s.box.sk, v: input.v, at: s.at };
      if (input.rest) { enter(null); return; } // the Rest tool: a rest of the duration chosen, where the click is
      lastStep = s.box.mid + s.pos;
      const letter = ((s.box.mid + s.pos) % 7 + 7) % 7;
      const n = { s: s.box.mid + s.pos };
      const a = keyAlters(keyOf(s.box.mi, s.box.sk))[letter];
      if (a) n.a = a;
      if (e.shiftKey) { const x = selEv(); if (x && !x.e.r) { addNote(n); return; } }
      enter([n]);
      return;
    }
    const hh = hitAt(pt);
    if (hh) {
      const [mi, sk, v, ei] = hh.r.split(':'), m = measures()[+mi], ev = m?.s?.[sk]?.[+v]?.[+ei];
      if (!ev) return;
      if (e.shiftKey && sel) { const ks = keys(), a = sel.k === 'range' ? sel : { m0: selEv()?.mi ?? +mi, s0: ks.indexOf(selEv()?.sk ?? sk) }; const s0 = Math.min(a.s0, ks.indexOf(sk)), s1 = Math.max(a.s0, ks.indexOf(sk)); select({ k: 'range', m0: Math.min(a.m0, +mi), m1: Math.max(a.m0, +mi), s0, s1 }, true); return; }
      select({ k: 'ev', id: ev.id, ni: hh.n }, true);
      // a finger may be about to scroll, and browsers let a touch make sound only when it ends: there the note waits for the pointerup
      if (e.pointerType === 'mouse') soundSel(); else tapped = ev.id;
      if (hh.n >= 0) { drag = { y: e.clientY, id: ev.id, ni: hh.n, steps: 0, start: clone(ev.n[hh.n]), mi: +mi, sk }; scroller.setPointerCapture(e.pointerId); }
      return;
    }
    const b = boxAt(pt);
    if (b) {
      const ks = keys(), si = ks.indexOf(b.sk);
      if (e.shiftKey && sel) { const a = sel.k === 'range' ? sel : { m0: selEv()?.mi ?? b.mi, s0: ks.indexOf(selEv()?.sk ?? b.sk) }; select({ k: 'range', m0: Math.min(a.m0, b.mi), m1: Math.max(a.m0, b.mi), s0: Math.min(a.s0, si), s1: Math.max(a.s0, si) }, true); }
      else select({ k: 'range', m0: b.mi, m1: b.mi, s0: si, s1: si }, true);
      return;
    }
    select(null, true);
  }
  scroller.addEventListener('pointermove', (e) => {
    if (drag) {
      const k = px(), steps = Math.round((drag.y - e.clientY) / (k * .5));
      if (steps !== drag.steps) {
        drag.steps = steps;
        const loc = locate(drag.id);
        if (!loc) return;
        const key = keyOf(loc.mi, loc.sk), s = drag.start.s + steps, a = keyAlters(key)[((s % 7) + 7) % 7];
        // (one step of the history for the whole drag: the first change records it, the next ones replace it)
        const list = measures().slice(), m = list[loc.mi], vs = m.s[loc.sk].slice(), voice = vs[loc.v].slice(), ev = voice[loc.ei];
        const ns = ev.n.map((q, i) => (i === drag.ni ? { ...q, s, a: a || undefined } : q));
        for (const q of ns) if (q.a === undefined) delete q.a;
        voice[loc.ei] = { ...ev, n: ns }; vs[loc.v] = voice; list[loc.mi] = { ...m, s: { ...m.s, [loc.sk]: vs } };
        if (drag.recorded) { hist.pop(); }
        applyMeasures(list);
        drag.recorded = true;
        previewNotes([ns[drag.ni]], loc.sk);
      }
      return;
    }
    if (!input.on) return;
    const pt = pointOf(e);
    const s = pt ? spotAt(pt) : null;
    const was = ghost;
    ghost = s;
    if (s || was) paint();
  });
  const endDrag = () => { if (drag) { const d = drag; drag = null; if (d.recorded) { const loc = locate(d.id); if (loc) { const ns = loc.e.n; const n = ns.findIndex((q) => q.s === d.start.s + d.steps); sel = { k: 'ev', id: d.id, ni: n }; paint(); refreshProps(); } } } };
  scroller.addEventListener('pointerup', (e) => { if (touched && Math.hypot(e.clientX - touched.x, e.clientY - touched.y) < 12) press(e); touched = null; const id = tapped, moved = drag?.recorded; tapped = null; endDrag(); if (id && !moved && sel?.id === id) soundSel(); });
  scroller.addEventListener('pointercancel', () => { tapped = touched = null; endDrag(); });
  // in the app two fingers do not enlarge the page: they enlarge the score, drawn at its new size when they are lifted
  if (installed) {
    let two = null;
    const span = (e) => { const [a, b] = e.touches; return { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 }; };
    scroller.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 2) return;
      e.preventDefault();
      touched = null;
      const s = span(e), r = sheets.getBoundingClientRect(), y = (el) => el.box.getBoundingClientRect();
      const el = pageEls.find((q) => y(q).bottom > s.y) || pageEls.at(-1), b = y(el);
      two = { d: s.d, k: 1, z: zoom, el, fx: (s.x - b.left) / b.width, fy: (s.y - b.top) / b.height };
      sheets.style.transformOrigin = `${s.x - r.left}px ${s.y - r.top}px`;
    }, { passive: false });
    scroller.addEventListener('touchmove', (e) => {
      if (!two || e.touches.length !== 2) return;
      e.preventDefault();
      const s = span(e);
      two.k = Math.max(.3, Math.min(3, two.z * s.d / two.d)) / two.z;
      two.x = s.x; two.y = s.y;
      sheets.style.transform = `scale(${two.k})`;
    }, { passive: false });
    const lifted = () => {
      if (!two) return;
      const { k, z, el, fx, fy, x, y } = two;
      two = null;
      sheets.style.transform = '';
      if (x === undefined) return;
      setZoom(z * k);
      const b = el.box.getBoundingClientRect();
      scroller.scrollBy(b.left + fx * b.width - x, b.top + fy * b.height - y);
    };
    for (const ev of ['touchend', 'touchcancel']) scroller.addEventListener(ev, lifted);
  }
  scroller.addEventListener('pointerleave', () => { if (ghost) { ghost = null; paint(); } });
  scroller.addEventListener('dblclick', (e) => {
    const pt = pointOf(e);
    if (!pt || input.on) return;
    const hh = hitAt(pt);
    if (hh) { setInput(true); return; }
    const s = spotAt(pt);
    if (s) { setInput(true); caret = { mi: s.box.mi, sk: s.box.sk, v: input.v, at: s.at }; paint(); }
  });
  scroller.addEventListener('contextmenu', (e) => {
    touched = null;
    const pt = pointOf(e);
    if (!pt) return;
    e.preventDefault();
    const hh = hitAt(pt);
    if (hh && (sel?.k !== 'ev' || !hh.r.endsWith(':' + selEv()?.ei))) { const [mi, sk, v, ei] = hh.r.split(':'); const ev = measures()[+mi]?.s?.[sk]?.[+v]?.[+ei]; if (ev) select({ k: 'ev', id: ev.id, ni: hh.n }, true); }
    else if (!hh) { const b = boxAt(pt); if (b && !(sel?.k === 'range' && b.mi >= sel.m0 && b.mi <= sel.m1)) select({ k: 'range', m0: b.mi, m1: b.mi, s0: keys().indexOf(b.sk), s1: keys().indexOf(b.sk) }, true); }
    const x = selEv();
    ctxAt(e.clientX, e.clientY, [
      ['copy', t('copy'), () => navigator.clipboard?.writeText(copySel(false) || '').catch(() => {}), { kbd: 'Mod+C' }],
      ['scissors', t('cut'), () => navigator.clipboard?.writeText(copySel(true) || '').catch(() => {}), { kbd: 'Mod+X' }],
      ['clipboard-paste', t('paste'), async () => { try { const s = await navigator.clipboard.readText(); if (!pasteData(s)) toast(t('paste_none'), 'neutral'); } catch { toast(t('paste_keys'), 'neutral'); } }, { kbd: 'Mod+V' }],
      '-',
      x ? ['eraser', t('to_rest'), () => toRest(), { kbd: 'Del' }] : ['eraser', t('clear'), () => toRest(), { kbd: 'Del' }],
      x && !x.e.r ? ['mic-vocal', t('lyrics'), () => startText('lyr'), { kbd: 'Mod+L' }] : null,
      x ? ['hash', t('chord'), () => startText('ch'), { kbd: 'Mod+K' }] : null,
      x ? ['type', t('staff_text'), () => startText('tx'), { kbd: 'Mod+T' }] : null,
      x && !x.e.r ? ['spline', t('slur'), () => addLine('slur'), { kbd: 'S' }] : null,
      '-',
      ...playWays().slice(1),
      '-',
      ['m-before', t('insert_measure'), () => addMeasure(false), { kbd: 'Shift+M' }], ['m-after', t('insert_after'), () => addMeasure(true), { kbd: 'M' }], ['trash-2', t('delete_measures'), () => deleteMeasures(), { danger: true }],
    ]);
  });

  // ---------------------------------------------------------------- keyboard
  const typing = (e) => { const p = e.composedPath?.() || []; return p.some((x) => /^(input|textarea|select|sav-input|sav-select|sav-textarea|sav-number-input)$/.test(x.localName || '') || x.isContentEditable) || !!document.querySelector('sav-dialog[open]'); };
  function onKey(e) {
    if (gone || typing(e)) return;
    const mod = e.metaKey || e.ctrlKey, k = e.key, low = k.toLowerCase();
    if (mod && low === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
    if (mod && low === 'y') { e.preventDefault(); redo(); return; }
    if (mod && low === 's') { e.preventDefault(); if (guest) window.SavOffice?.guest?.need?.(t('guest_saving')); else flush(); return; }
    if (mod && low === 'p') { e.preventDefault(); exp('printScore'); return; }
    if (mod && low === 'a') { e.preventDefault(); select({ k: 'range', m0: 0, m1: measures().length - 1, s0: 0, s1: keys().length - 1 }, true); return; }
    if (mod && low === 'b') { e.preventDefault(); appendMeasures(e.shiftKey ? 4 : 1); return; }
    if (mod && low === 'l') { e.preventDefault(); startText('lyr'); return; }
    if (mod && low === 'k') { e.preventDefault(); startText('ch'); return; }
    if (mod && low === 't') { e.preventDefault(); startText('tx'); return; }
    if (mod && low === 'm') { e.preventDefault(); measureProps({ mark: nextMark() }); return; }
    if (mod && e.altKey && (e.code === 'Digit1' || e.code === 'Digit2')) { e.preventDefault(); setVoice(e.code === 'Digit1' ? 0 : 1); return; }
    if (mod && /^Digit[2-9]$/.test(e.code)) { e.preventDefault(); tuplet(+e.code.slice(5)); return; }
    if (mod && (k === '=' || k === '+')) { e.preventDefault(); setZoom(zoom * 1.15); return; }
    if (mod && k === '-') { e.preventDefault(); setZoom(zoom / 1.15); return; }
    if (mod && k === '0') { e.preventDefault(); setZoom(1); return; }
    if (mod && (k === 'Delete' || k === 'Backspace')) { e.preventDefault(); deleteMeasures(); return; }
    if (mod && k === 'ArrowUp' && !e.altKey) { e.preventDefault(); transposeSel('oct', true); return; }
    if (mod && k === 'ArrowDown' && !e.altKey) { e.preventDefault(); transposeSel('oct', false); return; }
    if (mod && e.altKey && (k === 'ArrowUp' || k === 'ArrowDown')) { e.preventDefault(); stepStaff(k === 'ArrowUp' ? -1 : 1); return; }
    if (mod && (k === 'ArrowLeft' || k === 'ArrowRight')) { e.preventDefault(); stepMeasure(k === 'ArrowLeft' ? -1 : 1); return; }
    if (mod) return;
    if (k === ' ') { e.preventDefault(); if (e.shiftKey) play('start'); else play(); return; }
    if (k === 'Escape') { if (input.on) setInput(false); else if (sel) select(null, true); return; }
    if (low === 'n' && !e.shiftKey) { e.preventDefault(); setInput(!input.on); return; }
    if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); toRest(); return; }
    if (k === 'Insert') { e.preventDefault(); addMeasure(e.shiftKey); return; }
    if (low === 'm' && !e.altKey) { e.preventDefault(); addMeasure(!e.shiftKey); return; }
    if (k === 'ArrowUp' || k === 'ArrowDown') { e.preventDefault(); if (e.altKey && e.shiftKey) transposeSel('dia', k === 'ArrowUp'); else if (e.altKey) chordNote(k === 'ArrowUp' ? 1 : -1); else transposeSel('semi', k === 'ArrowUp'); return; }
    if (k === 'ArrowLeft' || k === 'ArrowRight') { e.preventDefault(); if (e.shiftKey && sel) { const mi = selMeasure(), ks = keys(), si = ks.indexOf(selStaff()); const a = sel.k === 'range' ? sel : { m0: mi, m1: mi, s0: si, s1: si }; const m1 = Math.max(a.m0, Math.min(measures().length - 1, a.m1 + (k === 'ArrowRight' ? 1 : -1))); select({ k: 'range', m0: a.m0, m1, s0: a.s0, s1: a.s1 }, true); return; } step(k === 'ArrowLeft' ? -1 : 1); return; }
    if (/^Digit[1-7]$/.test(e.code) && !e.altKey && !e.shiftKey) { e.preventDefault(); setDuration([64, 32, 16, 8, 4, 2, 1][+e.code.slice(5) - 1], 0); return; }
    if (e.altKey && /^Digit[2-9]$/.test(e.code)) { e.preventDefault(); addInterval(+e.code.slice(5)); return; }
    if (k === '0' || e.code === 'Digit0') { e.preventDefault(); restKey(); return; }
    if (k === '.') { e.preventDefault(); toggleDot(1); return; }
    if (k === '+') { e.preventDefault(); toggleTie(); return; }
    if (k === '-' && !e.altKey) { e.preventDefault(); setAcc(-1); return; }
    if (k === '=') { e.preventDefault(); setAcc(0); return; }
    if (k === '#') { e.preventDefault(); setAcc(1); return; }
    if (low === 's' && !e.shiftKey) { e.preventDefault(); addLine('slur'); return; }
    if (k === '<') { e.preventDefault(); addLine('cresc'); return; }
    if (k === '>') { e.preventDefault(); addLine('dim'); return; }
    if (low === 'x' && !e.shiftKey) { e.preventDefault(); flipStem(); return; }
    if (low === 'r' && !e.shiftKey) { e.preventDefault(); repeatSel(); return; }
    if (low === 'i' && !e.shiftKey) { e.preventDefault(); setTab(tab === 'instruments' ? '' : 'instruments'); return; }
    if (low === 'p' && e.shiftKey) { e.preventDefault(); toggleKeys(); return; }
    const L2 = 'cdefgab'.indexOf(low);
    if (L2 >= 0 && !e.altKey && low.length === 1) {
      e.preventDefault();
      if (e.shiftKey) { addToChord(L2); return; }
      if (input.on) { if (input.rest) restTool(false); const c = caret || (startCaret(), caret); if (c) enter([noteFor(L2, c.mi, c.sk)]); return; }
      const x = selEv();
      if (x && !x.e.r) { mapNotes((n) => { const s = E.nearest(L2, n.s), a = keyAlters(keyOf(x.mi, x.sk))[L2]; return { ...n, s, a: a || undefined }; }); const y = selEv(); if (y) previewNotes(y.e.n, y.sk); }
      else if (x) { setInput(true); enter([noteFor(L2, x.mi, x.sk)]); }
      else inputHint();
      return;
    }
  }
  const onCopy = (e) => { if (gone || typing(e) || !sel) return; const d = copySel(e.type === 'cut'); if (d) { e.clipboardData.setData('text/plain', d); e.preventDefault(); } };
  const onPaste = (e) => { if (gone || typing(e)) return; const s = e.clipboardData?.getData('text/plain') || ''; if (s.startsWith(CLIP)) { e.preventDefault(); pasteData(s); } };
  /** A score of a file added at the end of this one (its parts in the order of these; the others left out). */
  function appendScore(d) {
    const ks = staffKeys(settings), theirs = staffKeys(d.settings), list = measures().slice();
    let added = 0;
    for (const m of d.items.filter((x) => x.t === 'm')) {
      const s = {};
      ks.forEach((k, i) => { if (theirs[i]) s[k] = (m.s?.[theirs[i]] || [[restEvent(0)]]).map((v) => v.map((e) => ({ ...clone(e), id: uid() }))); });
      list.push({ ...clone(m), id: uid(), s, clef: undefined });
      added++;
    }
    applyMeasures(fixAll(list, settings).map((m, i) => (i < measures().length ? measures()[i] : m)));
    toast(t('added_n', { n: added }), 'success');
  }
  const onDrop = async (e) => {
    e.preventDefault();
    for (const f of e.dataTransfer?.files || []) if (/\.(savsco|musicxml|mxl|xml)$/i.test(f.name)) { try { const { readScoreFile } = await import('./files.js'); appendScore(await readScoreFile(f)); } catch (x) { fail(x); } }
  };
  wrap.addEventListener('dragover', (e) => e.preventDefault());
  wrap.addEventListener('drop', onDrop);
  const onHide = () => { if (guest) return; if (document.visibilityState === 'hidden') { if (busy()) keepHere(); flush(true); } };
  const onUnload = (e) => { if (!guest && busy()) { keepHere(); flush(true); e.preventDefault(); e.returnValue = ''; } };
  const onResize = () => { if (mobile() && stripOn) { stripOn = false; wrap.classList.add('nostrip'); } };

  function shortcuts() {
    const row = (k, l) => h('div.kb', h('span', l), h('kbd', K(k)));
    dialog({ title: t('shortcuts'), width: '40rem', body: h('div.kbs', row('N', t('input_mode')), row('1 … 7', t('k_durations')), row('A … G', t('k_letters')), row('Shift+A … G', t('k_chord')), row('Alt+2 … 9', t('k_interval')), row('0', t('rest')), row('.', t('dot')), row('+', t('tie')),
      row('↑ ↓', t('k_semitone')), row('Mod+↑ ↓', t('k_octave')), row('Alt+Shift+↑ ↓', t('k_step')), row('- = #', t('k_accidentals')), row('← →', t('k_move')), row('Mod+← →', t('k_measure')), row('Mod+Alt+↑ ↓', t('k_staff')), row('Shift+← →', t('k_extend')),
      row('Mod+Alt+1 / 2', t('voice')), row('Mod+3', t('triplet')), row('X', t('flip')), row('S', t('slur')), row('< >', t('k_hairpins')), row('Mod+L', t('lyrics')), row('Mod+K', t('chord')), row('Mod+T', t('staff_text')), row('Mod+M', t('rehearsal')),
      row('R', t('k_repeat')), row('Mod+C / X / V', t('k_clipboard')), row('Del', t('to_rest')), row('Mod+B', t('append_measures')), row('Shift+M', t('insert_measure')), row('M', t('insert_after')), row('Mod+Del', t('delete_measures')), row('Space', t('play') + ' / ' + t('pause')), row('Shift+Space', t('play_start')), row('I', t('instruments')), row('Shift+P', t('keyboard')), row('Mod+Z', t('undo')), row('Mod+Shift+Z', t('redo')), row('Mod+P', t('print')),
      h('p.muted.small', t('k_hint'))) });
  }

  // a .musicxml, .xml or .mxl opened from SavDrive goes back into that file in its format, never as a .savsco (SavOffice.exporter);
  // an .mxl with more than its score inside (pictures, other parts) is not written over unless the person chooses so
  const MXL = { name: 'MusicXML', lost: { layout: ['Breaks, sizes and positions chosen by the other program', 'Interruzioni, dimensioni e posizioni scelte dall’altro programma'], more: ['Voices beyond the second of a staff, grace notes, figured bass and tablature', 'Voci oltre la seconda di un pentagramma, abbellimenti, basso continuo e intavolature'] } };
  const ZIPPED = { ...MXL, name: 'MusicXML (compressed)', unread: (names) => names.filter((n) => !/^(mimetype|META-INF\/.*)$/i.test(n) && !/\/$/.test(n)).length > 1,
    why: ['This .mxl holds more than its score (pictures or other files)', 'Questo .mxl contiene più della sua partitura (immagini o altri file)'] };
  window.SavOffice?.exporter?.({ key: id, formats: { musicxml: MXL, xml: MXL, mxl: ZIPPED }, make: async (ext) => {
    closeText();
    const f = await import('./files.js');
    if (ext === 'musicxml' || ext === 'xml') return { blob: await f.makeMusicXML(doc()), name: f.fileName(title, ext) };
    if (ext === 'mxl') return { blob: await f.makeMxl(doc()), name: f.fileName(title, 'mxl') };
    return { blob: await f.makeSavsco(doc()), name: f.fileName(title, 'savsco') };
  } });
  if (guest) window.SavOffice?.guest?.start?.({ app: 'SavScores', exportNow: async () => { closeText(); const f = await import('./files.js'); return { blob: await f.makeSavsco(doc()), name: f.fileName(title, 'savsco') }; }, signIn: () => { location.hash = '#/signin'; }, signUp: () => { location.hash = '#/signup'; }, dirty: () => guestDirty || !!busy() });

  if (newer) {
    for (const x of kept.dirty) dirty.add(x);
    titleDirty = !!kept.titleDirty; lookDirty = !!kept.lookDirty;
    toast(t('offline_saving'), 'neutral');
    queueSave(400);
  }
  if (server) {
    for (const x of items.keys()) dirty.add(x);
    for (const i of server.list) if (!items.has(i.id)) dirty.add(i.id);
    orderDirty = titleDirty = lookDirty = true;
    toast(t('offline_saving'), 'neutral');
    queueSave(400);
  }
  addEventListener('keydown', onKey);
  ownShortcuts(shortcuts);
  document.addEventListener('copy', onCopy);
  document.addEventListener('cut', onCopy);
  document.addEventListener('paste', onPaste);
  document.addEventListener('visibilitychange', onHide);
  addEventListener('beforeunload', onUnload);
  addEventListener('resize', onResize);

  // the search of actions: also what is in a closed panel (every palette, the instruments, the sound), has only a key, or was
  // taken off the bars; asked each time it opens, for the instruments of now and for who can no longer write
  const NB_KEYS = { dot: '.', tuplet: 'Mod+3', octUp: 'Mod+Up', octDown: 'Mod+Down', keyboard: 'Shift+P' };
  const plain = (list) => list.filter((x) => Array.isArray(x) && !x[3]?.disabled).map(([ic, l, fn, o]) => [ic, l, fn, o?.kbd || null]);
  const partName = (p) => p.name || INSTRUMENT[p.ins]?.[ed.it ? 2 : 1] || '';
  const setPart = (i, x) => { const parts = clone(settings.parts); parts[i] = { ...parts[i], ...x }; for (const k in x) if (!x[k]) delete parts[i][k]; ed.setSettings({ parts }); };
  const partActions = () => { const on = settings.parts.filter((p) => !p.off).length; return settings.parts.flatMap((p, i) => [
    p.off || on > 1 ? [p.off ? 'eye' : 'eye-off', partName(p) + ' › ' + t(p.off ? 'turn_on' : 'turn_off'), () => setPart(i, { off: p.off ? 0 : 1 }), null, t('instruments')] : null,
    p.off ? null : ['audio-lines', partName(p) + ' › ' + t(p.mute ? 'cmd_unmute' : 'cmd_mute'), () => setPart(i, { mute: p.mute ? 0 : 1 }), null, t('mixer')]]); };
  const soundSwitch = (key, label, on) => ['audio-lines', t(on ? 'cmd_off' : 'cmd_on', { x: t(label) }), () => { ed.setPref({ [key]: !on }); if (tab === 'sound') drawPanel(); }];
  commands([t('notes'), () => (ro ? [] : [['pencil', t('input_mode'), () => setInput(!input.on), 'N'], ...[1, 2, 4, 8, 16, 32, 64].map((d) => ['m-n' + d, t('dur_' + d), () => setDuration(d, 0), DUR_KEYS[d]]),
    ...NB_ITEMS.filter(([k]) => !/^(input|voices|d\d+)$/.test(k)).map(([k, ic, l]) => [ic, l, () => NB[k].click(), NB_KEYS[k]]), ...[0, 1].map((v) => ['layers', t('voice') + ' ' + (v + 1), () => setVoice(v), 'Mod+Alt+' + (v + 1)])])],
    [t('cmd_edit'), () => (ro ? [] : [['undo-2', t('undo'), () => undo(), 'Mod+Z'], ['redo-2', t('redo'), () => redo(), 'Mod+Shift+Z'],
      ...(sel ? [['copy', t('copy'), () => navigator.clipboard?.writeText(copySel(false) || '').catch(() => {}), 'Mod+C'], ['scissors', t('cut'), () => navigator.clipboard?.writeText(copySel(true) || '').catch(() => {}), 'Mod+X'],
        ['eraser', t('to_rest'), () => toRest(), 'Del'], ['repeat', t('k_repeat'), () => repeatSel(), 'R']] : []),
      ['mic-vocal', t('lyrics'), () => startText('lyr'), 'Mod+L'], ['hash', t('chord'), () => startText('ch'), 'Mod+K'], ['type', t('staff_text'), () => startText('tx'), 'Mod+T'], ['m-mark', t('rehearsal'), () => measureProps({ mark: nextMark() }), 'Mod+M']])],
    [t('sec_play'), () => [['play', t('play'), () => play(), 'Space'], ...plain(playWays()), ['repeat', t('play_loop'), () => toggleLoop()], ...timbres().map(([ic, l, fn]) => [ic, l, fn, null, t('timbre')]),
      soundSwitch('metronome', 'metronome', !!P.metronome), soundSwitch('playChords', 'play_chords', !!P.playChords), ro ? null : soundSwitch('sound', 'sound_input', P.sound !== false)]],
    [t('instruments'), () => (ro ? [] : [['plus', t('add_instrument'), () => setTab('instruments')], ...partActions()])],
    [t('more_tools'), () => [...plain(ro ? moreList().slice(moreList().findIndex((x) => x?.[1] === t('select_all')) + 1) : moreList()), ...TABS.filter(([k]) => !['instruments', 'sound', 'page'].includes(k)).map(([k, ic, l]) => [ic, t(l), () => setTab(k)]), ['panel-left', t('toggle_pages'), () => toggleStrip()], ['scan', t('zoom_100'), () => setZoom(1), 'Mod+0']]],
    [t('palettes'), () => (ro ? [] : (window.SavOffice?.buttonsOf?.(buildPalette(ed), 'shapes') || []))],
    [t('download_as'), plain(dlList)]);
  document.title = title + ' – SavScores';
  setStatus('saved');
  render();
  resize();
  // no zoom chosen yet: the page as wide as the space there is (never bigger than its real size)
  if (!P.zoom || mobile() || installed) requestAnimationFrame(() => { const p = L.pages[0], w = scroller.clientWidth - 40; if (p && !gone && w > 200 && p.w * settings.page.sp * MM > w) { zoom = w / (p.w * settings.page.sp * MM); resize(); paint(); } });
  syncBar();
  refreshProps();
  undoB.button.disabled = true; redoB.button.disabled = true;
  // a score made from a template or a file has no small picture yet for the home: it gets one now
  if (!guest && !D.thumb) { thumbDirty = true; viewDirty = true; queueSave(1500); }
  document.fonts?.ready.then(() => { if (!gone) render(); });

  /** From Write to Read only or Comment while the score is open: without the tools from now on. */
  function goRo() { wrap.classList.add('ro'); roBits(); TABS = ALL_TABS.filter((x) => x[0] === 'comments'); setInput?.(false); setTab(mobile() ? '' : 'comments'); }
  if (ro) titleIn.setAttribute('readonly', '');
  const cmWant = cm ? cmLink(id) : null;
  cm?.load().then(() => {
    if (gone || cmWant === null) return;
    const i = cmWant ? cmMi(cmWant) : -1;
    if (i >= 0) { select({ k: 'range', m0: i, m1: i, s0: 0, s1: 0 }); scrollToMeasure(i); }
    openComments(i >= 0 ? cmWant : '');
  }).catch(() => {});
  poll();

  window.__savsco = { ed, get L() { return L; }, enter, setInput, select, locate, measures, undo, redo, get sel() { return sel; }, get caret() { return caret; }, startText, addLine };

  return () => {
    if (guest) window.SavOffice?.guest?.stop?.();
    window.SavOffice?.exporter?.(null);
    closeText();
    stopPlay();
    gone = true;
    clearTimeout(pollT);
    flush(true);
    delete window.__savsco;
    removeEventListener('keydown', onKey);
    ownShortcuts(null);
    document.removeEventListener('copy', onCopy);
    document.removeEventListener('cut', onCopy);
    document.removeEventListener('paste', onPaste);
    document.removeEventListener('visibilitychange', onHide);
    removeEventListener('beforeunload', onUnload);
    removeEventListener('resize', onResize);
    document.querySelector('.ctxm')?.remove();
  };
}
