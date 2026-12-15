/*
 * SavOffice — the tab bar of SavOffice (common.js, custom tabs; tabs-preload.js: window.SavTabs). It draws the tabs it is
 * told about and asks for the rest: a click selects, the × or a middle click closes, the + opens a new tab, a right click
 * opens the menu of the tab; dragging a tab moves it, dragging it well below the bar puts it in a new window.
 */
const bar = document.getElementById('bar');
const addBtn = document.getElementById('add');
const ICON_X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
let state = null;
let drag = null; // { id, el, x0, dx, moved, out }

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
    el.className = 'tab' + (t.loading ? ' loading' : '');
    el.dataset.id = t.id;
    el.setAttribute('role', 'tab');
    el.setAttribute('aria-selected', String(on));
    el.tabIndex = on ? 0 : -1;
    el.title = t.title;
    const img = document.createElement('img');
    img.src = `../launcher/icons/${encodeURIComponent(t.slug)}.svg`;
    img.alt = '';
    img.draggable = false;
    const label = document.createElement('span');
    label.className = 't';
    label.textContent = t.title;
    const x = document.createElement('span');
    x.className = 'x';
    x.setAttribute('role', 'button');
    x.setAttribute('aria-label', `${state.words?.close || 'Close tab'}: ${t.title}`);
    x.title = state.words?.close || 'Close tab';
    x.innerHTML = ICON_X;
    el.append(img, label, x);
    bar.append(el);
  }
  fit();
  if (had) bar.querySelector(`.tab[data-id="${had}"]`)?.focus();
}

/** Narrow tabs hide their close button; long titles fade out; in the Tilt style each background leans as SavComponents do (3px at the corners). */
function fit() {
  const tabs = [...bar.children];
  bar.classList.toggle('narrow', tabs.some((el) => el.offsetWidth < 96));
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
bar.addEventListener('pointerdown', (e) => {
  const el = tabOf(e);
  if (!el || e.button !== 0) return;
  if (e.target.closest('.x')) return; // closed on click, below
  window.SavTabs.select(el.dataset.id);
  drag = { id: el.dataset.id, el, x0: e.clientX, dx: 0, moved: false, out: false };
  el.setPointerCapture(e.pointerId);
});
bar.addEventListener('pointermove', (e) => {
  if (!drag) return;
  drag.dx = e.clientX - drag.x0;
  if (!drag.moved && Math.abs(drag.dx) < 5 && e.clientY < innerHeight + 20) return;
  drag.moved = true;
  drag.el.classList.add('dragging');
  drag.out = e.clientY > innerHeight + 60 && bar.children.length > 1;
  drag.el.classList.toggle('out', drag.out);
  // the other tabs make room: the dragged one goes where its middle is
  const mid = drag.el.getBoundingClientRect().left - (parseFloat(drag.el.style.translate) || 0) + drag.el.offsetWidth / 2 + drag.dx;
  const others = [...bar.children].filter((x) => x !== drag.el);
  const before = others.find((x) => { const r = x.getBoundingClientRect(); return mid < r.left + r.width / 2; });
  const left0 = drag.el.getBoundingClientRect().left - (parseFloat(drag.el.style.translate) || 0);
  if (before !== drag.el.nextElementSibling || (!before && drag.el.nextElementSibling)) {
    bar.insertBefore(drag.el, before || null);
    // keep it under the pointer after it moved in the list
    const left1 = drag.el.getBoundingClientRect().left - (parseFloat(drag.el.style.translate) || 0);
    drag.x0 += left1 - left0;
    drag.dx = e.clientX - drag.x0;
  }
  drag.el.style.translate = `${drag.dx}px 0`;
});
function endDrag(e) {
  if (!drag) return;
  const d = drag;
  drag = null;
  d.el.style.translate = '';
  d.el.classList.remove('dragging', 'out');
  if (d.moved && e?.type === 'pointerup') {
    if (d.out) window.SavTabs.detach(d.id);
    else window.SavTabs.move(d.id, [...bar.children].indexOf(d.el));
  }
  if (e?.type === 'pointerup') window.SavTabs.focus();
  draw();
}
bar.addEventListener('pointerup', endDrag);
bar.addEventListener('pointercancel', endDrag);
bar.addEventListener('lostpointercapture', (e) => { if (drag) endDrag(e); });

bar.addEventListener('click', (e) => {
  const el = tabOf(e);
  if (el && e.target.closest('.x')) window.SavTabs.close(el.dataset.id);
});
bar.addEventListener('auxclick', (e) => { const el = tabOf(e); if (el && e.button === 1) { e.preventDefault(); window.SavTabs.close(el.dataset.id); } });
bar.addEventListener('mousedown', (e) => { if (e.button === 1) e.preventDefault(); }); // no autoscroll on a middle click
bar.addEventListener('contextmenu', (e) => { const el = tabOf(e); if (el) { e.preventDefault(); window.SavTabs.menu(el.dataset.id); } });
bar.addEventListener('keydown', (e) => {
  const el = tabOf(e);
  if (!el) return;
  const tabs = [...bar.children];
  const i = tabs.indexOf(el);
  let to = null;
  if (e.key === 'ArrowRight') to = tabs[(i + 1) % tabs.length];
  else if (e.key === 'ArrowLeft') to = tabs[(i - 1 + tabs.length) % tabs.length];
  else if (e.key === 'Home') to = tabs[0];
  else if (e.key === 'End') to = tabs[tabs.length - 1];
  else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); window.SavTabs.close(el.dataset.id); return; }
  if (!to) return;
  e.preventDefault();
  to.focus();
  window.SavTabs.select(to.dataset.id);
});
