/** Helpers of the interface. Every control is a SavComponent (Soft style); what is composed here is made of them. */
import { getLang, has, t } from './i18n.js';
import { svg } from './icons.js';

export const MAC = /Mac|iPhone|iPad/.test(navigator.platform);
export const mobile = () => matchMedia('(max-width: 900px)').matches;
/** Installed on a phone or a tablet (assets/savoffice/boot.js); inApp: with the one-column layout of phones and small tablets;
 *  touch: a finger has no files to drag and nothing to hover. */
export const installed = !!document.documentElement.dataset.installed, inApp = () => installed && mobile(), touch = installed || matchMedia('(hover: none) and (pointer: coarse)').matches;
/** Ctrl or Cmd, as people read it. */
export const K = (s) => s.replace('Mod', MAC ? '⌘' : 'Ctrl').replace('Alt', MAC ? '⌥' : 'Alt').replace('Shift', MAC ? '⇧' : 'Shift').replace(/\+/g, MAC ? '' : '+');

/** A size as people read it: 1.5 MB. */
export function bytes(n) {
  const u = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0, v = +n || 0;
  while (v >= 1024 && i < u.length - 1) { v /= 1024; i++; }
  return `${v.toLocaleString((getLang() === 'it' ? 'it-IT' : 'en-GB'), { maximumFractionDigits: v < 10 && i ? 1 : 0 })} ${u[i]}`;
}

/** h('div.row', {onclick}, children…) */
export function h(sel, ...kids) {
  const [tag, ...cls] = sel.split('.');
  const n = document.createElement(tag || 'div');
  if (cls.length) n.className = cls.join(' ');
  if (kids[0] && typeof kids[0] === 'object' && !(kids[0] instanceof Node) && !Array.isArray(kids[0])) {
    for (const [k, v] of Object.entries(kids.shift())) {
      if (v === null || v === undefined || v === false) continue;
      if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
      else if (k === 'html') n.innerHTML = v;
      else if (k === 'class') n.className += ' ' + v;
      else n.setAttribute(k, v === true ? '' : v);
    }
  }
  n.append(...kids.flat(5).filter((x) => x !== null && x !== undefined && x !== false));
  return n;
}
export const put = (box, ...kids) => { box.replaceChildren(...kids.flat(5).filter((x) => x !== null && x !== undefined && x !== false)); return box; };
export const icon = (name, attrs = {}) => h('sav-icon', { name, ...attrs });
export const draw = (name, size = 18) => h('span.i', { html: svg(name, size), 'aria-hidden': 'true' });

export const errText = (e) => { const k = 'err_' + (e?.code || e?.message || ''); return has(k) ? t(k) : t('err_server'); };
export const toast = (msg, variant = 'primary', opt = {}) => window.Sav.toast(msg, { variant, placement: 'bottom-start', duration: 4000, ...opt });
export const fail = (e) => { if (e?.silent) return; toast(errText(e), 'danger'); if (!has('err_' + (e?.code || e?.message))) console.error(e); };

/** A press on the controls around the text never takes the caret away from it. */
export const keepCaret = (n) => { n.addEventListener('mousedown', (e) => { if (!e.composedPath().some((x) => /^(input|textarea|sav-input|sav-number-input|sav-select|sav-textarea)$/.test(x.localName || ''))) e.preventDefault(); }); return n; };

/** btn('label', {icon, variant, onclick…}): while an async onclick runs the button is busy. */
export function btn(label, o = {}) {
  const { onclick, variant = 'neutral', appearance = 'outline', size = 'md', ...rest } = o;
  const b = h('sav-button', { variant, appearance, size, ...rest }, label);
  if (onclick) b.addEventListener('click', async (e) => { if (b.loading) return; const r = onclick(e, b); if (r?.then) { b.loading = true; try { await r; } catch (x) { fail(x); } finally { b.loading = false; } } });
  return b;
}
export const primary = (label, o = {}) => btn(label, { variant: 'primary', appearance: 'solid', ...o });
/** Only an icon: its name is the label for screen readers and the tooltip. */
export function iconBtn(name, label, onclick, o = {}) {
  const { place = 'bottom', kbd, ...rest } = o;
  const b = h('sav-button', { icon: name, label, appearance: 'ghost', variant: 'neutral', square: true, size: 'sm', ...rest });
  if (onclick) b.addEventListener('click', (e) => { const r = onclick(b, e); if (r?.catch) r.catch(fail); });
  const tip = h('sav-tooltip', { content: kbd ? `${label} (${K(kbd)})` : label, placement: place, delay: 350 }, b);
  tip.button = b;
  tip.on = (v) => { b.variant = v ? 'primary' : 'neutral'; b.appearance = v ? 'soft' : 'ghost'; b.setAttribute('aria-pressed', String(!!v)); };
  return tip;
}
export const item = (value, ic, label, o = {}) => h('sav-menu-item', { value, variant: o.danger ? 'danger' : null, disabled: o.disabled, type: o.check !== undefined ? 'checkbox' : null, checked: !!o.check, style: o.style }, ic ? icon(ic, { slot: 'prefix' }) : null, label, o.kbd ? h('kbd', { slot: 'suffix' }, K(o.kbd)) : null);

/** items: [icon, label, run, {kbd, danger, check, disabled, style}] | '-' | {head} | Node | falsy */
function fillMenu(d, items) {
  const list = menuList(items, o.label);
  list.forEach((i, n) => d.append(i === '-' ? h('sav-divider') : i instanceof Node ? i : i.head ? h('sav-menu-label', i.head) : item(String(n), i[0], i[1], i[3])));
  d.addEventListener('sav-select', (e) => { const i = list[+e.detail.value]; if (i?.[2]) setTimeout(() => { const r = i[2](); if (r?.catch) r.catch(fail); }, 20); });
  return d;
}
/** The items of a menu. On a phone it is a sheet with its title: a first line that says the same is left out. */
const menuList = (items, label) => { const list = items.filter(Boolean); return list[0]?.head && list[0].head === label && matchMedia('(max-width: 640px)').matches ? list.slice(1) : list; };
/** A menu of a button. items may be a function, asked again every time it opens. */
export function drop(trigger, items, o = {}) {
  trigger.slot = 'trigger';
  const d = h('sav-dropdown', { placement: o.placement || 'bottom-start', label: o.label || trigger.getAttribute('label') || trigger.textContent, 'sheet-on-mobile': o.sheet !== false }, trigger);
  let list = [];
  const build = () => { for (const x of [...d.children]) if (x !== trigger) x.remove(); list = menuList(typeof items === 'function' ? items() : items, d.getAttribute('label')); list.forEach((i, n) => d.append(i === '-' ? h('sav-divider') : i instanceof Node ? i : i.head ? h('sav-menu-label', i.head) : item(String(n), i[0], i[1], i[3]))); };
  if (typeof items === 'function') { for (const ev of ['pointerdown', 'keydown']) trigger.addEventListener(ev, () => { if (!d.open) build(); }, true); } else build();
  d.addEventListener('sav-select', (e) => { e.stopPropagation(); const i = list[+e.detail.value]; if (i?.[2]) setTimeout(() => { const r = i[2](); if (r?.catch) r.catch(fail); }, 20); });
  return d;
}
export const dropBtn = (ic, label, items, o = {}) => drop(h('sav-button', { icon: ic, label: o.text ? null : label, title: label, caret: o.caret !== false, appearance: o.appearance || 'ghost', variant: o.variant || 'neutral', size: o.size || 'sm' }, o.text ? h('span.lbl', label) : null), items, { label, ...o });
/** A menu at a point (right click). */
export function menuAt(x, y, items, o = {}) {
  document.querySelector('.ctxm')?.remove();
  const d = fillMenu(h('sav-dropdown.ctxm', { 'sheet-on-mobile': true, placement: 'bottom-start', style: `left:${x}px;top:${y}px`, label: o.label }, h('span', { slot: 'trigger' })), items);
  d.addEventListener('sav-hide', () => setTimeout(() => d.remove(), 250));
  document.body.append(d);
  requestAnimationFrame(() => d.show());
  return d;
}

/** The menu of a right click (or a long press): the one of SavOffice (sav-context-menu of SavComponents), the same in every
 *  app; a menu at the point when it is not there. items as for menuAt. */
export function ctxAt(x, y, items, o = {}) { if (window.SavOffice?.context?.show?.(x, y, items, o)) return null; return menuAt(x, y, items, o); }
/** Something to press that shows a picture or a sample: a card. */
export function tile(label, onclick, o = {}, ...kids) {
  return h('sav-card', { interactive: true, role: 'button', tabindex: 0, 'aria-label': label, title: label, onclick: (e) => onclick(e), onkeydown: (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) { e.preventDefault(); onclick(e); } }, ...o, class: 'tile ' + (o.class || '') }, ...kids);
}
/** A choice among a few. options: [[value, icon or '=text', label]] */
export const segmented = (label, value, options, onpick, o = {}) => h('sav-radio-group', { appearance: 'buttons', size: 'sm', value: String(value), 'aria-label': label, label: o.show ? label : null, class: 'segm ' + (o.class || ''), onchange: (e) => onpick(e.currentTarget.value) }, options.map(([v, ic, l]) => h('sav-radio', { value: String(v), title: l, 'aria-label': l }, ic[0] === '=' ? ic.slice(1) : icon(ic))));

// ------------------------------------------------------------------ fields of the panels

/** sav-select shows nothing for an option whose value is empty: "" travels as "~" and comes back as "" (also through .value). */
const NONE = '~';
export const select = (label, options, value, onchange, o = {}) => {
  const s = h('sav-select', { 'sheet-on-mobile': true, label: label || null, value: (value ?? '') === '' ? NONE : value, size: 'sm', ...o }, options.map(([v, l, st]) => h('option', { value: v === '' ? NONE : v, style: st }, l)));
  let d = null;
  for (let p = customElements.get('sav-select')?.prototype; p && !d; p = Object.getPrototypeOf(p)) d = Object.getOwnPropertyDescriptor(p, 'value');
  if (d?.get) Object.defineProperty(s, 'value', { configurable: true, get() { const v = d.get.call(this); return v === NONE ? '' : v; }, set(v) { d.set.call(this, (v === '' || v == null) && this.querySelector(`option[value="${NONE}"]`) ? NONE : v ?? ''); } });
  if (onchange) s.addEventListener('change', () => onchange(s.value));
  return s;
};
export const toggle = (label, checked, onchange) => { const s = h('sav-switch', { checked: !!checked, size: 'sm' }, label); s.addEventListener('change', () => onchange(s.checked)); return s; };
export function num(label, value, onchange, o = {}) {
  const n = h('sav-number-input', { label, size: 'sm', limits: 'never', step: 1, ...o, value: value === '' || value === null || value === undefined ? '' : Math.round(value * 100) / 100 });
  n.addEventListener('change', () => { const v = parseFloat(String(n.value).replace(',', '.')); if (Number.isFinite(v)) onchange(Math.max(+(o.min ?? -1e9), Math.min(+(o.max ?? 1e9), v))); else if (o.empty) onchange(''); });
  n.addEventListener('keydown', (e) => e.stopPropagation());
  return n;
}
export const range = (label, value, min, max, step, oninput, unit = '') => h('sav-range', { label, value, min, max, step, unit, 'show-value': true, oninput: (e) => oninput(+e.currentTarget.value) });
export const field = (label, value, onchange, o = {}) => { const i = h('sav-input', { label, value: value ?? '', size: 'sm', ...o }); i.addEventListener('keydown', (e) => e.stopPropagation()); i.addEventListener(o.live ? 'input' : 'change', () => onchange(i.value)); return i; };
export const sec = (title, ...kids) => h('section.psec', title ? h('sav-label', { appearance: 'plain', case: 'normal', variant: 'neutral' }, title) : null, kids);
export const fold = (title, open, ...kids) => h('sav-details.pfold', { summary: title, open, appearance: 'plain' }, h('div.stack', kids));
export const row = (...kids) => h('div.prow', kids);

export const INKS = ['#1c1c1c', '#5f6660', '#9aa29d', '#ffffff', '#b3261e', '#d85a30', '#b7791f', '#0f6e56', '#0f5f8f', '#1d4e89', '#5b4cf0', '#a1328c'];
export const PASTEL = ['#fff3a3', '#ffd9b8', '#ffc9c9', '#d3f3d8', '#cdeaf7', '#e3dcfb', '#f9d5ec', '#eef1ee', '#e4e7e5', '#fdf8ef'];
/** A colour: a palette and any other one. opt: {none: label, list, icon, trigger} */
export function colorPop(label, value, onpick, opt = {}) {
  const sw = opt.trigger || h('sav-button.cbtn', { size: 'sm', appearance: 'outline', variant: 'neutral', label });
  sw.slot = 'trigger';
  // the picker of the panel follows the colour shown, also one given from outside with show_ (the cell just selected)
  let cur = value || '', cp = null;
  const show = (v) => { cur = v || ''; sw.style.setProperty('--c', v || 'transparent'); sw.classList.toggle('none', !v); if (cp && cp.value !== cur && (cur || opt.none)) cp.value = cur; };
  show(value);
  const pop = h('sav-popover', { placement: opt.placement || 'bottom-start', 'sheet-on-mobile': true, heading: label, style: '--width:17rem' }, sw);
  const set = (v) => { show(v); onpick(v); pop.hide(); };
  // the suggested colours are the picker's own swatches (SavComponents): a click on one picks it and closes
  pop.addEventListener('sav-show', () => {
    if (pop.dataset.built) return;
    pop.dataset.built = 1;
    const list = (opt.list || INKS).map((c) => c.toLowerCase());
    cp = h('sav-color-picker', { 'sheet-on-mobile': true, value: cur || (opt.none ? '' : list[0]), placeholder: opt.none || null, swatches: list.join(' '), picker: 'custom', size: 'sm', 'aria-label': label });
    cp.addEventListener('change', (e) => { const v = String(e.detail?.value ?? cp.value).toLowerCase(); if (!/^#[0-9a-f]{6}$/.test(v)) return; if (list.includes(v)) set(v); else { show(v); onpick(v); } });
    pop.append(h('div.cpop', { style: 'display:grid;gap:.75rem' }, cp, opt.none ? btn(opt.none, { size: 'sm', block: true, appearance: 'outline', onclick: () => set('') }) : null));
  });
  pop.show_ = show;
  return pop;
}
export const colorField = (label, value, onpick, opt = {}) => h('div.cf', h('span.flabel', label), colorPop(label, value, onpick, opt));

// ------------------------------------------------------------------ dialogs

/** dialog({title, body, actions: [{label, primary, danger, run}], width}); run returning false keeps it open. */
export function dialog({ title, body, actions = [], width = '30rem', onclose, cls, mandatory }) {
  // mandatory: no overlay/Escape dismiss and no close button — the only way out is an action (e.g. after a required checkbox)
  const d = h('sav-dialog' + (cls ? '.' + cls : ''), { label: title, style: `--width:min(${width}, calc(100vw - 2rem))`, 'sheet-on-mobile': true, ...(mandatory ? { persistent: true, 'no-close': true } : {}) });
  d.append(...[body].flat().filter(Boolean));
  // SavComponents still draws the cross of a no-close dialog (app.css hides it), and Escape closes it
  if (mandatory) d.addEventListener('sav-request-close', (e) => { if (e.target === d) e.preventDefault(); });
  const err = h('sav-alert', { variant: 'danger', hidden: true, class: 'dlg-err' });
  d.append(err);
  for (const a of actions) {
    const b = h('sav-button', { slot: 'footer', icon: a.icon, variant: a.danger ? 'danger' : a.primary ? 'primary' : 'neutral', appearance: a.primary || a.danger ? 'solid' : 'outline' }, a.label);
    b.addEventListener('click', async () => {
      if (b.loading) return;
      b.loading = true;
      try { if ((await a.run?.()) !== false) d.hide(); } catch (e) { err.textContent = errText(e); err.hidden = false; } finally { b.loading = false; }
    });
    if (a.primary) d.primary = b;
    d.append(b);
  }
  document.body.append(d);
  d.addEventListener('sav-after-hide', (e) => { if (e.target !== d) return; d.remove(); onclose?.(); });
  d.addEventListener('keydown', (e) => { if (e.key === 'Enter' && d.primary && /^(sav-input|sav-password)$/.test(e.target.localName) && !e.defaultPrevented) { e.preventDefault(); d.primary.click(); } });
  customElements.whenDefined('sav-dialog').then(() => d.show());
  return d;
}
/** What is chosen: ×, how many, what can be done with it. Installed (app.css) the first two take the bar at the top of the
 *  screen and the actions a bar at the bottom, under the thumb. */
export const selBar = (clear, count, right, acts) => h('div.selbar', iconBtn('x', t('clear_sel'), clear), h('b', count), h('span.grow'), right, h('div.selacts', acts));
/**
 * Choosing files, installed on a phone or a tablet: a finger held on one chooses it, as in the apps for files and photos (its
 * menu is the ⋮), «Select» starts with nothing chosen yet, and going back leaves it. While it lasts the page says .choosing
 * (app.css: the bar at the top, the actions at the bottom, the circles).
 */
export function chooser(sel, redraw) {
  let started = false, finger = false, held = false, step = null;
  const c = {
    get on() { return started || sel.size > 0; },
    start() { started = true; redraw(); },
    clear() { started = false; sel.clear(); redraw(); },
    down(e) { finger = e.pointerType !== 'mouse'; held = false; },
    /** The menu asked on an item: true when it was a finger, and the item is chosen instead. */
    hold(id) {
      if (!installed || !finger) return false;
      if (held) return true; // Android says it twice
      if (sel.has(id)) return false;
      held = true; sel.add(id); navigator.vibrate?.(12); redraw();
      return true;
    },
    /** The tap at the end of a long press is not a tap. */
    ended() { const was = held; held = false; return was; },
    mark(page) {
      if (sel.size) started = false;
      page.classList.toggle('choosing', c.on);
      if (c.on) step ||= window.savBack?.open?.(() => { step = null; c.clear(); }) || null; else if (step) { const done = step; step = null; done(); }
    },
  };
  return c;
}
/** The way back inside an app, which has no button of a browser: the previous page when it is the one above, otherwise that one. */
const at = () => (location.hash.length > 2 ? location.hash : '#/'), trail = [at()];
let returned = false;
addEventListener('hashchange', () => { // each page of the history remembers its place in it, so going back is told from opening the same page again
  const step = history.state?.step ?? trail.length;
  returned = step < trail.length - 1;
  trail.length = Math.min(step, trail.length); trail.push(at());
  if (history.state?.step === undefined) history.replaceState({ ...history.state, step }, '');
});
export const goBack = (href) => { if (trail.length > 1 && trail.at(-2) === href) history.back(); else location.hash = href; };
/** A page is found again where it was left when one comes back to it; opened anew, it starts at its top. */
const lefts = new Map();
export const scrolls = { leave: (page) => lefts.set(page, scrollY), enter: (page) => scrollTo(0, (returned && lefts.get(page)) || 0) };
export const backBtn = (href) => iconBtn('arrow-left', t('back'), () => goBack(href), { class: 'backb' });
export const confirm = (title, text, label, danger = true) => new Promise((res) => { let yes = false; dialog({ title, width: '27rem', body: h('p', text), actions: [{ label: t('cancel') }, { label, danger, primary: !danger, run: () => { yes = true; } }], onclose: () => res(yes) }); });
/** A name that is there already is chosen whole when its window opens: what is typed takes its place, instead of going after it. */
export const whole = (i) => { i.addEventListener('focusin', () => requestAnimationFrame(() => i.select?.()), { once: true }); return i; };
export const ask = (title, label, value = '', okLabel = t('save')) => new Promise((res) => { let out = null; const i = whole(h('sav-input', { label, value, maxlength: 160, autofocus: true, enterkeyhint: 'done' })); dialog({ title, width: '26rem', body: i, actions: [{ label: t('cancel') }, { label: okLabel, primary: true, run: () => { const v = i.value.trim(); if (!v) return false; out = v; } }], onclose: () => res(out) }); });

/** Splits a file name into what comes before its extension and the extension (no dot): «report.final.pdf» → ['report.final', 'pdf'],
 *  «backup.tar.gz» → ['backup', 'tar.gz']; no extension for «.env», «README» or a tail that is not one (spaces, too long). */
export function splitExt(name) {
  const m = /^(.+?)\.(tar\.(?:gz|bz2|xz|zst)|[^.\s]{1,10})$/i.exec(name || '');
  return m ? [m[1], m[2]] : [name || '', ''];
}
/** Rename: for a file the name and its extension are two fields, so the extension is not lost by writing the name;
 *  it can still be changed on purpose, with a word on what that does. clean: what to do with what is written (e.g. no slashes). */
export const renameDialog = (title, value, { file = true, okLabel = t('save'), max = 160, clean = (v) => v } = {}) => new Promise((res) => {
  let out = null;
  const [base, ext] = file ? splitExt(value) : [value, ''];
  const name = whole(h('sav-input.rn-name', { label: t('name'), value: base, maxlength: max, autofocus: true, enterkeyhint: 'done' }));
  if (!file) { dialog({ title, width: '26rem', body: name, actions: [{ label: t('cancel') }, { label: okLabel, primary: true, run: () => { const v = clean(name.value.trim()); if (!v) return false; out = v; } }], onclose: () => res(out) }); return; }
  const ex = h('sav-input.rn-ext', { label: t('extension'), value: ext, maxlength: 20, spellcheck: false, autocapitalize: 'off', autocomplete: 'off' }, h('span.rn-dot', { slot: 'prefix' }, '.'));
  const warn = h('sav-alert.rn-warn', { variant: 'warning', hidden: true });
  const extNow = () => ex.value.trim().replace(/^\.+/, '');
  const look = () => {
    const e = extNow(), changed = e.toLowerCase() !== ext.toLowerCase();
    warn.hidden = !changed;
    if (changed) warn.textContent = !e ? t('ext_gone', { ext }) : !ext ? t('ext_added', { ext: e }) : t('ext_changed', { from: ext, ext: e });
  };
  ex.addEventListener('input', look);
  dialog({
    title, width: '28rem', body: [h('div.rn-row', name, ex), warn],
    actions: [{ label: t('cancel') }, { label: okLabel, primary: true, run: () => {
      const b = name.value.trim(), e = extNow();
      if (!b) return false;
      out = clean(e ? `${b}.${e}` : b);
    } }],
    onclose: () => res(out),
  });
});

export const hue = (n) => [...(n || '')].reduce((a, c) => (a * 31 + c.codePointAt(0)) % 360, 7);
export const face = (name, hh, size = 32) => h('sav-avatar', { label: name, title: name, style: `--size:${size}px;--sav-avatar-size:${size}px;background:hsl(${hh ?? hue(name)} 48% 38%);color:#fff;border-radius:50%` });
export const copyText = async (s, msg) => { try { await navigator.clipboard.writeText(s); toast(msg || t('copied'), 'success'); } catch { dialog({ title: t('copy'), body: h('sav-input', { value: s, readonly: true }) }); } };
export const empty = (ic, heading, text, ...kids) => h('sav-empty-state', { icon: ic, heading, text: text || '' }, ...kids);
