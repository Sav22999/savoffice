/**
 * Cooking mode: the whole screen, one step at a time in large letters, the ingredients that step names, its photos, and
 * timers (one per step, several at once, still running while the steps go on, with a sound and a vibration at the end).
 * The screen stays on (Screen Wake Lock) while it is open. ← → or a swipe move between the steps.
 */
import { btn, h, icon, iconBtn, put, toast } from './ui.js';
import { t } from './i18n.js';
import { durText, gallery } from './fields.js';
import { fmtQty, stepIngredients, stepMinutes } from './kitchen.js';

const timers = new Map(); // id -> {label, end, left, run, el}
let tick = 0, wake = null, tray = null;

const mmss = (ms) => { const s = Math.max(0, Math.round(ms / 1000)), m = Math.floor(s / 60); return m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : `${m}:${String(s % 60).padStart(2, '0')}`; };
function ring() {
  try {
    const a = new AudioContext(), o = a.createOscillator(), g = a.createGain();
    o.connect(g); g.connect(a.destination); o.type = 'sine'; o.frequency.value = 880;
    g.gain.setValueAtTime(0.0001, a.currentTime);
    for (let i = 0; i < 4; i++) { g.gain.exponentialRampToValueAtTime(0.4, a.currentTime + i * 0.5 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + i * 0.5 + 0.35); }
    o.start(); o.stop(a.currentTime + 2.1);
  } catch { /* no sound here */ }
  navigator.vibrate?.([300, 150, 300, 150, 300]);
}
function paintTimers() {
  if (!tray) return;
  const now = Date.now();
  put(tray, [...timers.entries()].map(([id, x]) => {
    const left = x.run ? x.end - now : x.left, done = left <= 0;
    if (done && x.run) { x.run = false; x.left = 0; ring(); toast(t('timer_done', { n: x.label }), 'success', { duration: 10000 }); }
    return h('div.ctimer', { class: done ? 'done' : x.run ? 'run' : '' }, icon('timer'), h('div', h('b', mmss(Math.max(0, left))), h('small', x.label)),
      iconBtn(x.run ? 'pause' : 'play', x.run ? t('pause') : t('resume'), () => { if (x.run) { x.left = x.end - Date.now(); x.run = false; } else if (x.left > 0) { x.end = Date.now() + x.left; x.run = true; } paintTimers(); }),
      iconBtn('x', t('remove'), () => { timers.delete(id); paintTimers(); }));
  }));
  tray.hidden = !timers.size;
}
export function startTimer(label, minutes) {
  const id = Math.random().toString(36).slice(2);
  timers.set(id, { label, end: Date.now() + minutes * 60000, left: minutes * 60000, run: true });
  if (!tick) tick = setInterval(() => { paintTimers(); if (!timers.size) { clearInterval(tick); tick = 0; } }, 500);
  paintTimers();
}

async function keepAwake() { try { wake = await navigator.wakeLock?.request('screen'); } catch { wake = null; } }

export function cookMode(tracker, item, ctx) {
  const fields = tracker.fields, stepsF = fields.find((f) => f.type === 'steps'), ingF = fields.find((f) => f.type === 'ingredients');
  const steps = item.data?.[stepsF?.k] || [], ing = ingF ? item.data?.[ingF.k] : null;
  if (!steps.length) return toast(t('cook_nosteps'), 'warning');
  let i = 0;
  const shell = h('div.cook', { role: 'dialog', 'aria-modal': 'true', 'aria-label': t('cook_mode'), tabindex: '-1' });
  tray = h('div.ctray', { hidden: true });
  const body = h('div.cbody');
  const show = () => {
    const s = steps[i], m = s.m || stepMinutes(s.t), used = ing ? stepIngredients(s.t, ing) : [];
    put(body, h('div.cstepn', t('step_of', { n: i + 1, of: steps.length })), h('p.ctext', s.t),
      used.length ? h('div.cings', used.map((x) => h('span', h('b', [x.q !== null && x.q !== undefined ? fmtQty(x.q, x.u) : '', x.u].filter(Boolean).join(' ')), ' ', x.t))) : null,
      gallery(s.p, ctx, { small: true }),
      m ? btn(t('timer_start', { d: durText(m) }), { icon: 'timer', variant: 'primary', appearance: 'solid', size: 'lg', onclick: () => startTimer(t('step_n', { n: i + 1 }), m) }) : null);
    prev.disabled = i === 0; next.textContent = i === steps.length - 1 ? t('cook_end') : t('next');
    bar.style.width = `${((i + 1) / steps.length) * 100}%`;
  };
  const go = (d) => { if (i + d >= steps.length) return close(); i = Math.max(0, Math.min(steps.length - 1, i + d)); show(); };
  const prev = h('sav-button', { size: 'lg', appearance: 'outline', icon: 'arrow-left', onclick: () => go(-1) }, t('previous'));
  const next = h('sav-button', { size: 'lg', variant: 'primary', appearance: 'solid', onclick: () => go(1) }, t('next'));
  const bar = h('i');
  const ingList = ing ? h('sav-details.cingall', { summary: t('ingredients_all'), appearance: 'plain' }, h('ul', ing.g.flatMap((g) => g.i.map((x) => h('li', h('b', [x.q !== null && x.q !== undefined ? fmtQty(x.q, x.u) : '', x.u].filter(Boolean).join(' ')), ' ', x.t))))) : null;
  shell.append(h('header.chead', h('b', item.title || tracker.name), h('span.grow'), iconBtn('x', t('close'), () => close())), h('div.cprog', bar), ingList, body, tray, h('footer.cfoot', prev, next));
  const keys = (e) => { if (e.key === 'ArrowRight') { e.preventDefault(); go(1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); } else if (e.key === 'Escape') { e.preventDefault(); close(); } };
  let x0 = null;
  shell.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  shell.addEventListener('touchend', (e) => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 70) go(dx < 0 ? 1 : -1); x0 = null; });
  const vis = () => { if (document.visibilityState === 'visible' && shell.isConnected) keepAwake(); };
  const closed = window.savBack?.open(() => close()); // "back" of a phone leaves this mode, not the recipe
  function close() {
    closed?.();
    removeEventListener('keydown', keys, true);
    document.removeEventListener('visibilitychange', vis);
    wake?.release?.().catch(() => {}); wake = null;
    shell.remove();
    document.body.classList.remove('cooking');
    // timers still running stay in a corner of the page
    if (timers.size) { tray.classList.add('floating'); document.body.append(tray); }
  }
  addEventListener('keydown', keys, true);
  document.addEventListener('visibilitychange', vis);
  document.querySelector('.ctray.floating')?.remove();
  document.body.append(shell);
  document.body.classList.add('cooking');
  keepAwake();
  show();
  paintTimers();
  shell.focus();
}
