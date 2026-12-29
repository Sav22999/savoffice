/**
 * SavChats — the emoji picker: by category (the set of the Emoji add-on, emoji-data.js, loaded the first time), the ones
 * used last on top, a search by name in English and Italian. Drawn with the emoji font chosen in Settings › Look (the
 * whole app follows it: html[data-emoji]). Used by the box to write (stays open, one emoji after the other) and by the
 * reactions (closes at the first).
 */
import { h } from './ui.js';
import { getLang, t } from './i18n.js';

const RECENT = 'savchats-emoji-recent';
export const recent = () => { try { return (JSON.parse(localStorage.getItem(RECENT) || '[]') || []).filter((x) => typeof x === 'string').slice(0, 24); } catch { return []; } };
// the recent ones keep {{skin_tone}}: they follow the tone chosen
const used = (e) => { try { localStorage.setItem(RECENT, JSON.stringify([e, ...recent().filter((x) => x !== e)].slice(0, 24))); } catch { /* private mode */ } };
// the skin tone of the emojis of people: their names in emoji-data.js have {{skin_tone}} where it goes (also inside a
// sequence), put with the tone chosen in the picker ('' the yellow one), kept in this browser
const SKIN = 'savchats-emoji-skin', TONES = ['', '\u{1F3FB}', '\u{1F3FC}', '\u{1F3FD}', '\u{1F3FE}', '\u{1F3FF}'];
const skin = () => { try { const s = localStorage.getItem(SKIN) || ''; return TONES.includes(s) ? s : ''; } catch { return ''; } };
const toned = (e, s = skin()) => (e.includes('{{skin_tone}}') ? e.split('{{skin_tone}}').join(s) : one(e, s));
// one person or hand kept without {{skin_tone}}, or with a tone of its own (a recent one saved so): the tone chosen
const one = (e, s) => { const b = String(e).replace(/\uFE0F/g, '').replace(/\p{Emoji_Modifier}/gu, ''); return /^\p{Emoji_Modifier_Base}$/u.test(b) ? b + s : e; };
/** An emoji of one person or hand (👍, 🙏…) with the skin tone chosen in the picker; any other as it is (the quick
 *  reactions). */
export const withSkin = (e) => one(e, skin());
const fold = (x) => String(x).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

let data = null;
const load = () => (data ||= import('./emoji-data.js').then((x) => x.EMOJI_CATS));

let open = null;
/** Closes the picker open, if any. */
export function closePicker() { open?.(); }

/**
 * Opens the picker next to `anchor`; `onPick(emoji)` for each one chosen. `stay`: it stays open after a choice (the box
 * to write). On a narrow screen it is a sheet at the bottom.
 */
export async function emojiPicker(anchor, onPick, { stay = false } = {}) {
  if (open) { const was = open.anchor; closePicker(); if (was === anchor) return; }
  const it = getLang() === 'it';
  const q = h('sav-input.emoq', { type: 'search', size: 'sm', clearable: '', placeholder: t('emoji_search'), 'aria-label': t('emoji_search'), autocomplete: 'off' }, h('sav-icon', { slot: 'prefix', name: 'search' }));
  const tabs = h('div.emotabs', { role: 'tablist', 'aria-label': t('emoji_cats') });
  const grid = h('div.emogrid', h('p.muted.emowait', t('loading')));
  // the skin tones: one of six, the emojis of people drawn again with it
  const tones = h('div.emoskin', { role: 'radiogroup', 'aria-label': t('emoji_skin') });
  const drawTones = () => tones.replaceChildren(...TONES.map((s, i) => h('button.emotone', { type: 'button', role: 'radio', 'aria-checked': String(skin() === s), title: t('emoji_skin_' + i), 'aria-label': t('emoji_skin_' + i),
    onclick: () => { try { localStorage.setItem(SKIN, s); } catch { /* private mode */ } drawTones(); if (typeof draw === 'function') draw(); } }, '\u{1F44B}' + s)));
  drawTones();
  const pop = h('div.emopop', { role: 'dialog', 'aria-label': t('emoji_pick') }, h('div.emotop', q, tones), tabs, grid);
  document.body.append(pop);
  const r0 = anchor.getBoundingClientRect(); // the anchor may go (a menu that closes): its place when the picker opened
  const place = () => {
    if (matchMedia('(max-width: 640px)').matches) { pop.classList.add('sheet'); pop.style.left = pop.style.top = ''; return; }
    pop.classList.remove('sheet');
    const r = anchor.isConnected && anchor.getBoundingClientRect().width ? anchor.getBoundingClientRect() : r0, w = pop.offsetWidth, ht = pop.offsetHeight;
    const left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2));
    const top = r.top - ht - 8 >= 8 ? r.top - ht - 8 : Math.min(innerHeight - ht - 8, r.bottom + 8);
    pop.style.left = left + 'px'; pop.style.top = Math.max(8, top) + 'px';
  };
  place();
  const off = (e) => { if (!pop.contains(e.target) && !anchor.contains(e.target)) close(); };
  const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); anchor.focus?.(); } };
  const closed = window.savBack?.open(() => close());
  const close = () => { closed?.(); pop.remove(); removeEventListener('pointerdown', off, true); removeEventListener('keydown', key, true); removeEventListener('resize', place); if (open === close) open = null; };
  close.anchor = anchor; open = close;
  setTimeout(() => addEventListener('pointerdown', off, true), 0);
  addEventListener('keydown', key, true);
  addEventListener('resize', place);

  const cats = await load().catch(() => null);
  if (!pop.isConnected) return;
  if (!cats) { grid.replaceChildren(h('p.muted.emowait', t('emoji_error'))); return; }
  const name = new Map();
  for (const c of cats) for (const [e, en, itn, words] of c.list) name.set(e, { n: it ? itn : en, s: fold(`${en} ${itn} ${words}`) });
  const cell = (e) => { const x = toned(e); return h('button.emo', { type: 'button', title: name.get(e)?.n || '', 'aria-label': name.get(e)?.n || x, onclick: () => { used(e); onPick(toned(e)); if (!stay) close(); } }, x); };
  const section = (id, title, list) => h('section.emosec', { id: 'emo-' + id }, h('h3.emoh', title), h('div.emocells', list.map(cell)));
  const all = () => {
    const r = recent();
    return [r.length ? section('recent', t('emoji_recent'), r) : null, ...cats.map((c, i) => section(i, it ? c.it : c.en, c.list.map((x) => x[0])))].filter(Boolean);
  };
  const go = (id) => { const s = grid.querySelector('#emo-' + id); if (s) grid.scrollTop = s.offsetTop - grid.offsetTop; };
  tabs.replaceChildren(...[...(recent().length ? [['recent', '🕒', t('emoji_recent')]] : []), ...cats.map((c, i) => [i, c.e, it ? c.it : c.en])]
    .map(([id, e, label]) => h('button.emotab', { type: 'button', role: 'tab', title: label, 'aria-label': label, onclick: () => { if (q.value) { q.value = ''; draw(); } go(id); } }, e)));
  var draw = () => { // var: the tones above draw again with it
    const s = fold((q.value || '').trim());
    if (!s) { grid.replaceChildren(...all()); return; }
    const hits = [...name].filter(([, x]) => x.s.includes(s)).sort((a, b) => (fold(a[1].n).startsWith(s) ? 0 : 1) - (fold(b[1].n).startsWith(s) ? 0 : 1)).slice(0, 160).map(([e]) => e);
    grid.replaceChildren(hits.length ? section('found', t('emoji_found'), hits) : h('p.muted.emowait', t('emoji_none')));
    grid.scrollTop = 0;
  };
  q.addEventListener('input', draw); q.addEventListener('sav-input', draw); q.addEventListener('sav-clear', () => setTimeout(draw, 0));
  draw(); place();
  if (!matchMedia('(pointer: coarse)').matches) setTimeout(() => q.focus?.(), 30);
}
