/**
 * The little celebration of an invitation: confetti, streamers, hearts, bubbles, stars, petals, snow, balloons, sparkles,
 * fireworks, autumn leaves, butterflies, lanterns, music notes, flowers, bats, thrown rice, confetti cannons, shooting
 * stars or gold dust, over the page for a few seconds when it opens and/or when a guest says "yes" (as the hosts chose:
 * when, how long, how many). A canvas above everything, never in the way of the pointer; nothing moves when the system
 * asks for reduced motion.
 */
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Shades of a colour, and the yellow of the suite, for the pieces. */
function shades(color) {
  const n = parseInt(String(color).slice(1), 16) || 0xc46778, r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255;
  const mix = (k, w) => `rgb(${Math.round(r + (w - r) * k)},${Math.round(g + (w - g) * k)},${Math.round(b + (w - b) * k)})`;
  return [color, mix(.35, 255), mix(.6, 255), '#ffd166', mix(.25, 0)];
}

/** How long and how many, as the hosts chose them (theme.animLen, theme.animAmount). */
export const LEN = { short: .6, normal: 1, long: 1.9 };
export const AMOUNT = { few: .5, normal: 1, many: 1.8 };
/** The options of a theme for celebrate(): {len, amount}. */
export const animOpts = (th = {}, more = {}) => ({ len: LEN[th.animLen] || 1, amount: AMOUNT[th.animAmount] || 1, ...more });

// own colours of some celebrations (not the ones of the invitation)
const AUTUMN = ['#d9622b', '#e8a33d', '#b5452b', '#c98a2e', '#8f3b1f'];
const WARM = ['#ffb347', '#ff9a3c', '#ffcf70', '#ff7b54'];
const RICE = ['#fffaf0', '#f5ecd7', '#ffffff', '#efe3c8'];
const GOLD = ['#ffd166', '#f5c451', '#e6b422', '#fff3c4', '#d4af37'];
const NOTES = ['♪', '♫', '♬', '♩'];

// how many pieces of each, before the hosts' "how many"
const COUNT = { confetti: 140, streamers: 46, hearts: 34, bubbles: 40, stars: 44, petals: 46, snow: 120, balloons: 22, sparkles: 60, leaves: 40, butterflies: 24,
  lanterns: 16, notes: 30, flowers: 34, bats: 16, rice: 160, cannons: 180, shooting: 9, golddust: 150 };
// the ones that rise from the bottom
const RISE = ['bubbles', 'balloons', 'butterflies', 'lanterns', 'notes'];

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
  const lenK = Math.max(.3, Math.min(3, o.len || 1)), amtK = Math.max(.2, Math.min(3, o.amount || 1));
  const life = o.duration || Math.round((kind === 'fireworks' || kind === 'shooting' ? 6200 : 5200) * lenK);
  const rnd = (a, b) => a + Math.random() * (b - a), pick = (list = cols) => list[Math.floor(Math.random() * list.length)];
  const count = Math.max(4, Math.round((COUNT[kind] || 80) * amtK));
  const up = RISE.includes(kind);
  // the moments spread over the time of the celebration (fireworks, shooting stars, cannon volleys)
  const spread = Math.max(1, life - 1700);
  let parts = [];

  if (kind === 'fireworks') {
    // bursts one after the other: each spark leaves its point at its time (d, ms) and falls a little as it fades
    const bursts = Math.max(2, Math.round(7 * amtK * lenK));
    for (let b = 0; b < bursts; b++) {
      const bx = rnd(W * .15, W * .85), by = rnd(H * .12, H * .5), d = (b / bursts) * spread + rnd(0, 300), c = pick();
      for (let i = 0; i < 34; i++) { const a = (i / 34) * Math.PI * 2, v = rnd(1.6, 3.4); parts.push({ x: bx, y: by, vx: Math.cos(a) * v, vy: Math.sin(a) * v, d, c: i % 5 ? c : '#ffd166', s: rnd(2, 3.2) }); }
    }
  } else if (kind === 'shooting') {
    // stars that cross the sky from the top right, one after the other, with their tail
    const n = Math.max(3, Math.round(count * lenK));
    for (let i = 0; i < n; i++) parts.push({ x: rnd(W * .3, W * 1.15), y: rnd(-H * .1, H * .35), vx: -rnd(9, 14), vy: rnd(3.5, 6.5), d: (i / n) * spread + rnd(0, 300), s: rnd(70, 140), c: pick([cols[0], cols[1], cols[3], cols[4]]), r: 0 });
  } else if (kind === 'cannons') {
    // two cannons in the bottom corners, in volleys: the confetti fly up and fall back
    const volleys = Math.max(1, Math.round(2 * lenK));
    for (let i = 0; i < count; i++) {
      const left = i % 2 === 0, v = Math.floor((i / count) * volleys);
      parts.push({ x: left ? -5 : W + 5, y: H * rnd(.88, 1.02), vx: (left ? 1 : -1) * rnd(2.5, 7.5) * Math.max(.6, Math.min(1.6, W / 900)), vy: -Math.sqrt(2 * .22 * H * rnd(.45, 1)),
        d: (v / volleys) * spread + rnd(0, 220), s: rnd(6, 11), c: pick(), r: rnd(0, 6.28), vr: rnd(-.2, .2), w: rnd(0, 6.28) });
    }
  } else if (kind === 'rice') {
    // thrown from below, by handfuls: up, then down
    for (let i = 0; i < count; i++) parts.push({ x: rnd(W * .15, W * .85), y: H + 6, vx: rnd(-2.6, 2.6), vy: -Math.sqrt(2 * .16 * H * rnd(.45, .95)), d: rnd(0, spread * .8), s: rnd(2.8, 4.2), c: pick(RICE), r: rnd(0, 6.28), vr: rnd(-.25, .25) });
  } else if (kind === 'bats') {
    // they fly across, from one side or the other, flapping
    for (let i = 0; i < count; i++) { const left = Math.random() < .5; parts.push({ x: left ? -rnd(30, W * .8) : W + rnd(30, W * .8), y: rnd(H * .05, H * .75), vx: (left ? 1 : -1) * rnd(1.8, 3.6), vy: rnd(-.4, .4), s: rnd(28, 46), c: pick([cols[4], '#241a2e', cols[0]]), f: rnd(0, 6.28), w: rnd(0, 6.28), r: 0, vr: 0 }); }
  } else {
    parts = Array.from({ length: count }, () => {
      const p = { x: rnd(0, W), y: up ? H + rnd(0, H * .6) : -rnd(0, H * .7), vx: rnd(-.6, .6), vy: up ? -rnd(.8, 2) : rnd(1.2, 3.2), r: rnd(0, Math.PI * 2), vr: rnd(-.12, .12), s: rnd(8, 16), c: pick(), w: rnd(0, Math.PI * 2), f: rnd(0, 6.28), d: 0 };
      switch (kind) {
        case 'confetti': p.s = rnd(5, 10); break;
        case 'streamers': p.s = rnd(18, 34); break;
        case 'snow': p.vy = rnd(.5, 1.4); p.s = rnd(2.5, 6); p.c = Math.random() < .55 ? '#ffffff' : pick(); break;
        case 'balloons': p.vy = -rnd(1, 2.2); p.s = rnd(22, 34); break;
        case 'sparkles': p.y = rnd(0, H); p.vy = rnd(-.15, .15); p.s = rnd(8, 18); p.d = rnd(0, 2600); break;
        case 'leaves': p.vy = rnd(.9, 2.2); p.s = rnd(14, 24); p.vr = rnd(-.05, .05); p.c = pick(AUTUMN); break;
        case 'flowers': p.vy = rnd(1, 2.4); p.s = rnd(12, 20); p.vr = rnd(-.04, .04); break;
        case 'butterflies': p.y = rnd(H * .35, H * 1.15); p.vy = -rnd(.9, 1.8); p.vx = rnd(-1.2, 1.2); p.s = rnd(16, 24); p.r = 0; p.vr = 0; break; // some already in sight
        case 'lanterns': p.y = H + rnd(0, H * .3); p.vy = -rnd(.7, 1.4); p.vx = rnd(-.3, .3); p.s = rnd(16, 26); p.r = 0; p.vr = 0; p.c = pick(WARM); break;
        case 'notes': p.vy = -rnd(.9, 1.9); p.s = rnd(18, 30); p.r = 0; p.vr = 0; p.g = pick(NOTES); break;
        case 'golddust': p.vy = rnd(.35, 1.1); p.s = rnd(1.4, 3.4); p.vr = 0; p.c = pick(GOLD); break;
      }
      return p;
    });
  }

  const shape = (p) => {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.r || 0);
    ctx.fillStyle = p.c;
    ctx.strokeStyle = p.c;
    switch (kind) {
      case 'confetti': ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2.2); break;
      case 'cannons': ctx.scale(1, Math.cos(p.w)); ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2.2); break; // turning over as it flies
      case 'streamers': ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); for (let i = 0; i <= 8; i++) { const y = -p.s / 2 + (p.s * i) / 8, x = Math.sin(i * 1.1 + p.w) * 4; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); break;
      case 'hearts': { const s = p.s / 16; ctx.scale(s, s); ctx.beginPath(); ctx.moveTo(0, 5); ctx.bezierCurveTo(-8, -1, -6, -9, 0, -4); ctx.bezierCurveTo(6, -9, 8, -1, 0, 5); ctx.fill(); break; }
      case 'bubbles': ctx.globalAlpha *= .55; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, p.s / 2, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha *= .45; ctx.fill(); break;
      case 'stars': { ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2, rr = i % 2 ? p.s / 4.5 : p.s / 2; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); break; }
      case 'petals': ctx.globalAlpha *= .85; ctx.beginPath(); ctx.ellipse(0, 0, p.s / 2, p.s / 4.5, 0, 0, Math.PI * 2); ctx.fill(); break;
      case 'snow': ctx.globalAlpha *= .9; ctx.shadowColor = 'rgba(0,0,0,.18)'; ctx.shadowBlur = 3; ctx.beginPath(); ctx.arc(0, 0, p.s / 2, 0, Math.PI * 2); ctx.fill(); break;
      case 'balloons': {
        ctx.rotate(-p.r + Math.sin(p.w) * .12); // upright, swaying
        const rx = p.s / 2.4, ry = p.s / 2, a = ctx.globalAlpha;
        ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-2.5, ry + 3); ctx.lineTo(2.5, ry + 3); ctx.lineTo(0, ry - 1); ctx.fill();
        ctx.globalAlpha = a * .35; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(-rx * .4, -ry * .4, rx * .22, ry * .3, -.5, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = a * .6; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, ry + 3); ctx.quadraticCurveTo(5, ry + 14, 0, ry + 26); ctx.stroke(); break;
      }
      case 'sparkles': { const k = p.k ?? 1, s = (p.s / 2) * k; ctx.beginPath(); ctx.moveTo(0, -s); ctx.quadraticCurveTo(0, 0, s, 0); ctx.quadraticCurveTo(0, 0, 0, s); ctx.quadraticCurveTo(0, 0, -s, 0); ctx.quadraticCurveTo(0, 0, 0, -s); ctx.fill(); break; }
      case 'fireworks': ctx.beginPath(); ctx.arc(0, 0, p.s, 0, Math.PI * 2); ctx.fill(); break;
      case 'leaves': {
        const s = p.s / 2;
        ctx.scale(Math.cos(p.w * 1.6), 1); // it flutters as it falls
        ctx.beginPath(); ctx.moveTo(0, -s); ctx.quadraticCurveTo(s * .95, -s * .1, 0, s); ctx.quadraticCurveTo(-s * .95, -s * .1, 0, -s); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,.22)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -s * .9); ctx.lineTo(0, s * 1.25); ctx.stroke(); break;
      }
      case 'flowers': {
        const r = p.s / 4;
        for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; ctx.beginPath(); ctx.arc(Math.cos(a) * r, Math.sin(a) * r, r * .95, 0, Math.PI * 2); ctx.fill(); }
        ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(0, 0, r * .7, 0, Math.PI * 2); ctx.fill(); break;
      }
      case 'butterflies': {
        ctx.rotate(Math.atan2(p.vx, -p.vy) * .5); // looking where it goes
        const s = p.s / 2, k = .25 + .75 * Math.abs(Math.sin(p.f)); // the wings open and close
        ctx.save(); ctx.scale(k, 1);
        ctx.beginPath(); ctx.ellipse(-s * .55, -s * .3, s * .55, s * .45, -.5, 0, Math.PI * 2); ctx.ellipse(s * .55, -s * .3, s * .55, s * .45, .5, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha *= .8; ctx.beginPath(); ctx.ellipse(-s * .4, s * .35, s * .35, s * .3, .4, 0, Math.PI * 2); ctx.ellipse(s * .4, s * .35, s * .35, s * .3, -.4, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        ctx.fillStyle = 'rgba(40,25,30,.8)'; ctx.beginPath(); ctx.ellipse(0, 0, s * .09, s * .6, 0, 0, Math.PI * 2); ctx.fill(); break;
      }
      case 'lanterns': {
        ctx.rotate(Math.sin(p.w) * .08);
        const rx = p.s / 2.6, ry = p.s / 2;
        ctx.shadowColor = p.c; ctx.shadowBlur = 18;
        ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(255,246,214,.7)'; ctx.beginPath(); ctx.ellipse(0, ry * .2, rx * .5, ry * .55, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(90,40,20,.55)'; ctx.fillRect(-rx * .45, ry * .88, rx * .9, ry * .18); break;
      }
      case 'notes': ctx.rotate(Math.sin(p.w) * .25); ctx.font = `700 ${p.s}px "Segoe UI Symbol", "Apple Symbols", serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.g, 0, 0); break;
      case 'bats': {
        const s = p.s / 2, k = Math.sin(p.f); // the wings beat
        ctx.scale(p.vx < 0 ? -1 : 1, 1.7); // taller wings than the path below
        ctx.beginPath();
        ctx.moveTo(0, -s * .15);
        ctx.quadraticCurveTo(-s * .5, -s * (.2 + .6 * k), -s, -s * .35 * k);
        ctx.quadraticCurveTo(-s * .8, s * .05, -s * .62, s * .1); ctx.quadraticCurveTo(-s * .5, -s * .05, -s * .35, s * .18); ctx.quadraticCurveTo(-s * .2, s * .02, 0, s * .25);
        ctx.quadraticCurveTo(s * .2, s * .02, s * .35, s * .18); ctx.quadraticCurveTo(s * .5, -s * .05, s * .62, s * .1); ctx.quadraticCurveTo(s * .8, s * .05, s, -s * .35 * k);
        ctx.quadraticCurveTo(s * .5, -s * (.2 + .6 * k), 0, -s * .15);
        ctx.fill();
        ctx.beginPath(); ctx.ellipse(0, 0, s * .16, s * .26, 0, 0, Math.PI * 2); ctx.fill(); break;
      }
      case 'rice': ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 2.5; ctx.beginPath(); ctx.ellipse(0, 0, p.s, p.s / 2.4, 0, 0, Math.PI * 2); ctx.fill(); break; // white grains: a shadow to be seen on light backgrounds
      case 'shooting': {
        const v = Math.hypot(p.vx, p.vy), tx = (-p.vx / v) * p.s, ty = (-p.vy / v) * p.s;
        const g = ctx.createLinearGradient(0, 0, tx, ty); g.addColorStop(0, p.c); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.strokeStyle = g; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(tx, ty); ctx.stroke();
        ctx.shadowColor = p.c; ctx.shadowBlur = 12; ctx.beginPath(); ctx.arc(0, 0, 3.4, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, 1.5, 0, Math.PI * 2); ctx.fill(); break;
      }
      case 'golddust': ctx.globalAlpha *= .45 + .55 * Math.abs(Math.sin(p.w * 3)); ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 6; ctx.beginPath(); ctx.arc(0, 0, p.s / 2, 0, Math.PI * 2); ctx.fill(); break;
    }
    ctx.restore();
  };

  // what flows (falls or rises) comes in again from its edge while the celebration lasts, when it lasts long
  const refill = lenK > 1.05;
  const t0 = performance.now();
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
      if (kind === 'shooting') {
        const a = age - p.d;
        if (a < 0 || a > 1200) continue;
        p.x += p.vx; p.y += p.vy;
        ctx.globalAlpha = fade * Math.min(1, a / 120, (1200 - a) / 400);
        shape(p);
        continue;
      }
      if (kind === 'rice' || kind === 'cannons') {
        if (age < p.d) continue;
        p.vy += kind === 'rice' ? .16 : .22; p.vx *= .992;
        if (kind === 'cannons' && p.vy > 0) { p.vy = Math.min(p.vy, 2.6); p.x += Math.sin(p.w) * .6; } // the confetti float down
        p.x += p.vx; p.y += p.vy; p.r += p.vr; p.w += .18;
        ctx.globalAlpha = fade;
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
      if (kind === 'bats') {
        p.f += .38; p.w += .05;
        p.x += p.vx; p.y += p.vy + Math.sin(p.w * 2) * .8;
        if (refill && age < life - 1500 && (p.vx > 0 ? p.x > W + 40 : p.x < -40)) { p.x = p.vx > 0 ? -40 : W + 40; p.y = rnd(H * .05, H * .75); }
        ctx.globalAlpha = fade;
        shape(p);
        continue;
      }
      p.w += .05;
      p.f = (p.f || 0) + .32;
      const sway = kind === 'petals' || kind === 'hearts' || kind === 'snow' || kind === 'flowers' ? .9 : kind === 'leaves' ? 1.5 : kind === 'butterflies' ? 1.3 : kind === 'golddust' ? .5 : .35;
      p.x += p.vx + Math.sin(p.w) * sway;
      p.y += p.vy;
      p.r += p.vr;
      if (kind === 'confetti' || kind === 'petals') p.vy = Math.min(p.vy + .02, 3.6);
      if (refill && age < life - 1500) {
        if (!up && p.y > H + 40) { p.y = -30; p.x = rnd(0, W); }
        else if (up && p.y < -60) { p.y = H + 40; p.x = rnd(0, W); }
      }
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
