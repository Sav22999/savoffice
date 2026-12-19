/**
 * The little celebration of an invitation: confetti, streamers, hearts, bubbles, stars or petals that fall (or rise) over
 * the page for a few seconds when it opens, and again when a guest says "yes". A canvas above everything, never in the
 * way of the pointer; nothing moves when the system asks for reduced motion.
 */
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Shades of a colour, and the yellow of the suite, for the pieces. */
function shades(color) {
  const n = parseInt(color.slice(1), 16), r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255;
  const mix = (k, w) => `rgb(${Math.round(r + (w - r) * k)},${Math.round(g + (w - g) * k)},${Math.round(b + (w - b) * k)})`;
  return [color, mix(.35, 255), mix(.6, 255), '#ffd166', mix(.25, 0)];
}

export function celebrate(kind, color, o = {}) {
  if (!kind || kind === 'none' || still()) return () => {};
  const cv = document.createElement('canvas');
  cv.className = 'celebrate';
  cv.setAttribute('aria-hidden', 'true');
  (o.into || document.body).append(cv);
  const ctx = cv.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1), cols = shades(color);
  let W = 0, H = 0;
  const size = () => { const r = cv.getBoundingClientRect(); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
  size();
  const up = kind === 'bubbles', count = { confetti: 140, streamers: 46, hearts: 34, bubbles: 40, stars: 44, petals: 46 }[kind] || 80;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const parts = Array.from({ length: count }, () => ({
    x: rnd(0, W), y: up ? H + rnd(0, H * .6) : -rnd(0, H * .7), vx: rnd(-.6, .6), vy: up ? -rnd(.8, 2) : rnd(1.2, 3.2), r: rnd(0, Math.PI * 2), vr: rnd(-.12, .12),
    s: kind === 'confetti' ? rnd(5, 10) : kind === 'streamers' ? rnd(18, 34) : rnd(8, 16), c: cols[Math.floor(Math.random() * cols.length)], w: rnd(0, Math.PI * 2),
  }));
  const shape = (p) => {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.r);
    ctx.fillStyle = p.c;
    ctx.strokeStyle = p.c;
    switch (kind) {
      case 'confetti': ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2.2); break;
      case 'streamers': ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); for (let i = 0; i <= 8; i++) { const y = -p.s / 2 + (p.s * i) / 8, x = Math.sin(i * 1.1 + p.w) * 4; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); break;
      case 'hearts': { const s = p.s / 16; ctx.scale(s, s); ctx.beginPath(); ctx.moveTo(0, 5); ctx.bezierCurveTo(-8, -1, -6, -9, 0, -4); ctx.bezierCurveTo(6, -9, 8, -1, 0, 5); ctx.fill(); break; }
      case 'bubbles': ctx.globalAlpha = .55; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, p.s / 2, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = .25; ctx.fill(); break;
      case 'stars': { ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2, rr = i % 2 ? p.s / 4.5 : p.s / 2; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); break; }
      case 'petals': ctx.globalAlpha = .85; ctx.beginPath(); ctx.ellipse(0, 0, p.s / 2, p.s / 4.5, 0, 0, Math.PI * 2); ctx.fill(); break;
    }
    ctx.restore();
  };
  const t0 = performance.now(), life = o.duration || 5200;
  let raf = 0;
  const tick = (now) => {
    const age = now - t0;
    ctx.clearRect(0, 0, W, H);
    ctx.globalAlpha = 1;
    const fade = age > life - 900 ? Math.max(0, (life - age) / 900) : 1;
    for (const p of parts) {
      p.w += .05;
      p.x += p.vx + Math.sin(p.w) * (kind === 'petals' || kind === 'hearts' ? .9 : .35);
      p.y += p.vy;
      p.r += p.vr;
      if (kind === 'confetti' || kind === 'petals') p.vy = Math.min(p.vy + .02, 3.6);
      ctx.globalAlpha = fade;
      shape(p);
    }
    if (age < life) raf = requestAnimationFrame(tick); else stop();
  };
  const onResize = () => size();
  addEventListener('resize', onResize);
  raf = requestAnimationFrame(tick);
  function stop() { cancelAnimationFrame(raf); removeEventListener('resize', onResize); cv.remove(); }
  return stop;
}
