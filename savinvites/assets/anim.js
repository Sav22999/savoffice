/**
 * The little celebration of an invitation: confetti, streamers, hearts, bubbles, stars, petals, snow, balloons, sparkles
 * or fireworks that fall, rise, twinkle or burst over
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
  const up = kind === 'bubbles' || kind === 'balloons', count = { confetti: 140, streamers: 46, hearts: 34, bubbles: 40, stars: 44, petals: 46, snow: 120, balloons: 22, sparkles: 60 }[kind] || 80;
  const rnd = (a, b) => a + Math.random() * (b - a), pick = () => cols[Math.floor(Math.random() * cols.length)];
  let parts;
  if (kind === 'fireworks') {
    // bursts one after the other: each spark leaves its point at its time (d, ms) and falls a little as it fades
    parts = [];
    for (let b = 0; b < 7; b++) {
      const bx = rnd(W * .15, W * .85), by = rnd(H * .12, H * .5), d = b * 600 + rnd(0, 300), c = pick();
      for (let i = 0; i < 34; i++) { const a = (i / 34) * Math.PI * 2, v = rnd(1.6, 3.4); parts.push({ x: bx, y: by, vx: Math.cos(a) * v, vy: Math.sin(a) * v, d, c: i % 5 ? c : '#ffd166', s: rnd(2, 3.2) }); }
    }
  } else {
    parts = Array.from({ length: count }, () => ({
      x: rnd(0, W), y: kind === 'sparkles' ? rnd(0, H) : up ? H + rnd(0, H * .6) : -rnd(0, H * .7), vx: rnd(-.6, .6),
      vy: kind === 'sparkles' ? rnd(-.15, .15) : kind === 'snow' ? rnd(.5, 1.4) : kind === 'balloons' ? -rnd(1, 2.2) : up ? -rnd(.8, 2) : rnd(1.2, 3.2), r: rnd(0, Math.PI * 2), vr: rnd(-.12, .12),
      s: kind === 'confetti' ? rnd(5, 10) : kind === 'streamers' ? rnd(18, 34) : kind === 'snow' ? rnd(2.5, 6) : kind === 'balloons' ? rnd(22, 34) : kind === 'sparkles' ? rnd(8, 18) : rnd(8, 16),
      c: kind === 'snow' ? (Math.random() < .55 ? '#ffffff' : pick()) : pick(), w: rnd(0, Math.PI * 2), d: kind === 'sparkles' ? rnd(0, 2600) : 0,
    }));
  }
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
      case 'snow': ctx.globalAlpha *= .9; ctx.shadowColor = 'rgba(0,0,0,.18)'; ctx.shadowBlur = 3; ctx.beginPath(); ctx.arc(0, 0, p.s / 2, 0, Math.PI * 2); ctx.fill(); break;
      case 'balloons': {
        ctx.rotate(-p.r + Math.sin(p.w) * .12); // upright, swaying
        const rx = p.s / 2.4, ry = p.s / 2;
        ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-2.5, ry + 3); ctx.lineTo(2.5, ry + 3); ctx.lineTo(0, ry - 1); ctx.fill();
        ctx.globalAlpha *= .35; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(-rx * .4, -ry * .4, rx * .22, ry * .3, -.5, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha /= .35; ctx.globalAlpha *= .6; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, ry + 3); ctx.quadraticCurveTo(5, ry + 14, 0, ry + 26); ctx.stroke(); break;
      }
      case 'sparkles': { const k = p.k ?? 1, s = (p.s / 2) * k; ctx.beginPath(); ctx.moveTo(0, -s); ctx.quadraticCurveTo(0, 0, s, 0); ctx.quadraticCurveTo(0, 0, 0, s); ctx.quadraticCurveTo(0, 0, -s, 0); ctx.quadraticCurveTo(0, 0, 0, -s); ctx.fill(); break; }
      case 'fireworks': ctx.beginPath(); ctx.arc(0, 0, p.s, 0, Math.PI * 2); ctx.fill(); break;
    }
    ctx.restore();
  };
  const t0 = performance.now(), life = o.duration || (kind === 'fireworks' ? 6200 : 5200);
  let raf = 0;
  const tick = (now) => {
    const age = now - t0;
    ctx.clearRect(0, 0, W, H);
    ctx.globalAlpha = 1;
    const fade = age > life - 900 ? Math.max(0, (life - age) / 900) : 1;
    for (const p of parts) {
      if (kind === 'fireworks') {
        const a = age - p.d;
        if (a < 0 || a > 1500) continue;
        p.x += p.vx; p.y += p.vy; p.vx *= .985; p.vy = p.vy * .985 + .035;
        ctx.globalAlpha = fade * Math.max(0, 1 - a / 1500);
        shape(p);
        continue;
      }
      if (kind === 'sparkles') {
        // each one twinkles in its place: it grows and shrinks, at its own time
        const a = (age + p.d) % 2600 / 2600;
        p.k = Math.sin(a * Math.PI); p.x += p.vx * .2; p.y += p.vy; p.r += .01;
        ctx.globalAlpha = fade * p.k;
        shape(p);
        continue;
      }
      p.w += .05;
      p.x += p.vx + Math.sin(p.w) * (kind === 'petals' || kind === 'hearts' || kind === 'snow' ? .9 : .35);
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
