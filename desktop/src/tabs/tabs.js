/*
 * SavOffice — the tab bar of SavOffice (common.js, custom tabs; tabs-preload.js: window.SavTabs). It draws the tabs it is
 * told about and asks for the rest: a click selects, the × or a middle click closes, the + opens a new tab, a right click
 * opens the menu of the tab (pin, unpin, move left or right); dragging a tab moves it among the tabs of its own group (the
 * pinned ones, on the left, or the others), a placeholder showing where it lands; dragging it well below the bar puts it
 * in a new window. A pinned tab is small and has no ×.
 */
const bar = document.getElementById('bar');
const addBtn = document.getElementById('add');
const ICON_X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
let state = null;
let drag = null; // { id, el, x0, dx, moved, out, ph, base, lo, hi }

const html = document.documentElement;
function chrome(st) {
  for (const c of [...html.classList]) if (c.startsWith('sav-style-')) html.classList.remove(c);
  html.classList.add('sav-style-' + (st.style || 'soft'));
  html.lang = st.lang || 'it';
  document.body.classList.toggle('mac', !!st.mac);
  document.body.classList.toggle('full', !!st.full);
  bar.setAttribute('aria-label', st.words?.tabs || 'Tabs');
  addBtn.setAttribute('aria-label', st.words?.add || 'New tab');
  addBtn.title = st.words?.add || 'New tab';
}

function draw() {
  if (!state || drag) return;
  const had = document.activeElement?.closest?.('.tab')?.dataset.id;
  bar.textContent = '';
  for (const t of state.tabs) {
    const on = t.id === state.active;
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'tab' + (t.loading ? ' loading' : '') + (t.pinned ? ' pin' : '') + (t.pinned && t.plain ? ' bare' : '');
    el.dataset.id = t.id;
    el.setAttribute('role', 'tab');
    el.setAttribute('aria-selected', String(on));
    if (t.pinned) el.setAttribute('aria-label', `${t.title}, ${state.words?.pinned || 'pinned'}`);
    el.tabIndex = on ? 0 : -1;
    el.title = t.title;
    const img = document.createElement('img');
    img.src = `../launcher/icons/${encodeURIComponent(t.slug)}.svg`;
    img.alt = '';
    img.draggable = false;
    const label = document.createElement('span');
    label.className = 't';
    label.textContent = t.title;
    el.append(img, label);
    if (!t.pinned) {
      const x = document.createElement('span');
      x.className = 'x';
      x.setAttribute('role', 'button');
      x.setAttribute('aria-label', `${state.words?.close || 'Close tab'}: ${t.title}`);
      x.title = state.words?.close || 'Close tab';
      x.innerHTML = ICON_X;
      el.append(x);
    }
    bar.append(el);
  }
  fit();
  if (had) bar.querySelector(`.tab[data-id="${had}"]`)?.focus();
}

/** Narrow tabs hide their close button; long titles fade out; in the Tilt style each background leans as SavComponents do (3px at the corners). */
function fit() {
  const tabs = [...bar.querySelectorAll('.tab')];
  bar.classList.toggle('narrow', tabs.some((el) => !el.classList.contains('pin') && el.offsetWidth < 96));
  const tilt = html.classList.contains('sav-style-tilt');
  for (const el of tabs) {
    el.style.setProperty('--_lean', tilt ? `${(Math.atan2(-3, el.offsetWidth) * 180) / Math.PI}deg` : '0deg');
    const t = el.querySelector('.t');
    el.classList.toggle('long', !!t && t.scrollWidth > t.clientWidth + 1);
  }
}
new ResizeObserver(fit).observe(bar);

window.SavTabs.onState((st) => { state = st; chrome(st); draw(); });
addBtn.addEventListener('click', () => window.SavTabs.add());

const tabOf = (e) => e.target.closest('.tab');
const pinned = (el) => el.classList.contains('pin');
bar.addEventListener('pointerdown', (e) => {
  const el = tabOf(e);
  if (!el || e.button !== 0) return;
  if (e.target.closest('.x')) return; // closed on click, below
  window.SavTabs.select(el.dataset.id);
  // in front at once (the bar is not drawn again while a tab may be dragged)
  for (const x of bar.querySelectorAll('.tab')) { x.setAttribute('aria-selected', String(x === el)); x.tabIndex = x === el ? 0 : -1; }
  drag = { id: el.dataset.id, el, x0: e.clientX, dx: 0, moved: false, out: false, ph: null };
  el.setPointerCapture(e.pointerId);
});

/**
 * The drag starts: the tab leaves the row and follows the pointer above it; a placeholder as wide as the tab takes its
 * place, and moves among the tabs of its group to show where it will land. The tab cannot leave its group: its left
 * and right ends (lo, hi) hold it, unless it is pulled well below the bar to a window of its own.
 */
function lift(d) {
  const r = d.el.getBoundingClientRect(), b = bar.getBoundingClientRect();
  d.ph = document.createElement('div');
  d.ph.className = 'ph' + (pinned(d.el) ? ' pin' : '');
  d.ph.style.width = `${r.width}px`;
  d.ph.setAttribute('aria-hidden', 'true');
  bar.insertBefore(d.ph, d.el);
  d.w = r.width;
  d.base = r.left - b.left;
  d.el.classList.add('dragging');
  bar.classList.add('sorting');
  Object.assign(d.el.style, { position: 'absolute', left: `${d.base}px`, bottom: '0', width: `${r.width}px` });
  const group = peers(d);
  const ends = [...group, d.ph].map((x) => x.getBoundingClientRect());
  d.lo = Math.min(...ends.map((x) => x.left)) - b.left;
  d.hi = Math.max(...ends.map((x) => x.right)) - b.left;
}
/** The other tabs of the group of the dragged one (pinned or not), in order. */
const peers = (d) => [...bar.querySelectorAll('.tab')].filter((x) => x !== d.el && pinned(x) === pinned(d.el));
/** Moves the placeholder, the tabs it passes sliding to their new place (FLIP). */
function slide(d, before, after) {
  const group = peers(d);
  const was = new Map(group.map((x) => [x, x.getBoundingClientRect().left]));
  if (before) bar.insertBefore(d.ph, before); else after.after(d.ph);
  for (const x of group) {
    const by = was.get(x) - x.getBoundingClientRect().left;
    if (!by) continue;
    x.style.transition = 'none';
    x.style.translate = `${by}px 0`;
    x.getBoundingClientRect(); // from where it was…
    x.style.transition = '';
    x.style.translate = ''; // …to its new place
  }
}
bar.addEventListener('pointermove', (e) => {
  if (!drag) return;
  drag.dx = e.clientX - drag.x0;
  if (!drag.moved && Math.abs(drag.dx) < 5 && e.clientY < innerHeight + 20) return;
  if (!drag.moved) { drag.moved = true; lift(drag); }
  drag.out = e.clientY > innerHeight + 60 && bar.querySelectorAll('.tab').length > 1;
  drag.el.classList.toggle('out', drag.out);
  bar.classList.toggle('detaching', drag.out);
  // inside its group (out of the bar it follows the pointer freely, to a new window)
  let x = drag.base + drag.dx;
  if (!drag.out) x = Math.max(drag.lo, Math.min(drag.hi - drag.w, x));
  drag.el.style.left = `${x}px`;
  // the placeholder goes before the first tab of the group whose middle is right of the middle of the dragged one, as
  // the pointer would put it (held at an end, the tab can still pass a wider or narrower neighbour)
  const mid = bar.getBoundingClientRect().left + drag.base + drag.dx + drag.w / 2;
  const group = peers(drag);
  if (!group.length) return;
  const before = group.find((o) => { const r = o.getBoundingClientRect(); return mid < r.left + r.width / 2; });
  // the neighbours of a tab, the dragged one left out (it stays where it was in the list, out of the row)
  const prev = (x) => (x.previousElementSibling === drag.el ? drag.el.previousElementSibling : x.previousElementSibling);
  const next = (x) => (x.nextElementSibling === drag.el ? drag.el.nextElementSibling : x.nextElementSibling);
  if (before) { if (prev(before) !== drag.ph) slide(drag, before, null); }
  else { const last = group[group.length - 1]; if (next(last) !== drag.ph) slide(drag, null, last); }
});
function endDrag(e) {
  if (!drag) return;
  const d = drag;
  drag = null;
  let index = -1;
  if (d.ph) {
    index = [...bar.children].filter((x) => x !== d.el).indexOf(d.ph);
    d.ph.replaceWith(d.el);
  }
  for (const k of ['position', 'left', 'bottom', 'width', 'translate']) d.el.style[k] = '';
  d.el.classList.remove('dragging', 'out');
  bar.classList.remove('detaching', 'sorting');
  for (const x of bar.querySelectorAll('.tab')) x.style.translate = '';
  if (d.moved && e?.type === 'pointerup') {
    if (d.out) window.SavTabs.detach(d.id);
    else if (index >= 0) window.SavTabs.move(d.id, index);
  }
  if (e?.type === 'pointerup') window.SavTabs.focus();
  draw();
}
bar.addEventListener('pointerup', endDrag);
bar.addEventListener('pointercancel', endDrag);
bar.addEventListener('lostpointercapture', (e) => { if (drag) endDrag(e); });
document.addEventListener('keydown', (e) => { if (drag && e.key === 'Escape') { drag.moved = false; endDrag(); } }); // a drag given up: back where it was

bar.addEventListener('click', (e) => {
  const el = tabOf(e);
  if (el && e.target.closest('.x')) window.SavTabs.close(el.dataset.id);
});
bar.addEventListener('auxclick', (e) => { const el = tabOf(e); if (el && e.button === 1) { e.preventDefault(); if (!pinned(el)) window.SavTabs.close(el.dataset.id); } });
bar.addEventListener('mousedown', (e) => { if (e.button === 1) e.preventDefault(); }); // no autoscroll on a middle click
bar.addEventListener('contextmenu', (e) => { const el = tabOf(e); if (el) { e.preventDefault(); window.SavTabs.menu(el.dataset.id); } });
bar.addEventListener('keydown', (e) => {
  const el = tabOf(e);
  if (!el) return;
  const tabs = [...bar.querySelectorAll('.tab')];
  const i = tabs.indexOf(el);
  let to = null;
  if (e.key === 'ArrowRight') to = tabs[(i + 1) % tabs.length];
  else if (e.key === 'ArrowLeft') to = tabs[(i - 1 + tabs.length) % tabs.length];
  else if (e.key === 'Home') to = tabs[0];
  else if (e.key === 'End') to = tabs[tabs.length - 1];
  else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); if (!pinned(el)) window.SavTabs.close(el.dataset.id); return; }
  if (!to) return;
  e.preventDefault();
  to.focus();
  window.SavTabs.select(to.dataset.id);
});
