/**
 * The occasions of SavInvites: for each one a look (colour, background, ink, font, pattern, animation) and what a new
 * invitation starts with (title, text, companions, questions, things to bring). Everything can be changed afterwards.
 * Also the patterns of the backgrounds (drawn here as small SVG tiles in the colour of the invitation) and the weather.
 */
import { t } from './i18n.js';

/** [kind, icon, look] — the order of the "new invitation" tiles. */
export const KINDS = [
  ['birthday', 'cake', { color: '#e0532f', bg: '#fff4ea', ink: '#3d1a0c', font: 'rounded', pattern: 'confetti', anim: 'confetti' }],
  ['kids', 'party-popper', { color: '#1f8fd1', bg: '#eef8ff', ink: '#0f2a3d', font: 'rounded', pattern: 'dots', anim: 'bubbles' }],
  ['wedding', 'gem', { color: '#b08a3e', bg: '#fbf8f2', ink: '#3b3226', font: 'script', pattern: 'leaves', anim: 'petals' }],
  ['graduation', 'graduation-cap', { color: '#9b1c2e', bg: '#fbf3ea', ink: '#3a1414', font: 'serif', pattern: 'leaves', anim: 'confetti' }],
  ['baptism', 'baby', { color: '#5b8fc9', bg: '#f2f7fd', ink: '#1d2e44', font: 'serif', pattern: 'stars', anim: 'bubbles' }],
  ['communion', 'church', { color: '#8a7bd1', bg: '#f6f4fd', ink: '#2a2547', font: 'serif', pattern: 'stars', anim: 'petals' }],
  ['babyshower', 'baby', { color: '#d9739b', bg: '#fff3f7', ink: '#4a1f30', font: 'rounded', pattern: 'hearts', anim: 'hearts' }],
  ['aperitivo', 'martini', { color: '#e0702f', bg: '#fff5ec', ink: '#3d1d0c', font: 'sans', pattern: 'waves', anim: 'bubbles' }],
  ['dinner', 'utensils', { color: '#0f6e56', bg: '#f2f8f5', ink: '#12302a', font: 'serif', pattern: 'grid', anim: 'stars' }],
  ['bachelor', 'crown', { color: '#6a2cf0', bg: '#f4f0ff', ink: '#1e1240', font: 'rounded', pattern: 'stars', anim: 'streamers' }],
  ['party', 'party-popper', { color: '#c2307a', bg: '#fff0f6', ink: '#3b0f26', font: 'rounded', pattern: 'confetti', anim: 'streamers' }],
  ['meeting', 'users', { color: '#4a5875', bg: '#f3f5f8', ink: '#1d2433', font: 'sans', pattern: 'none', anim: 'none' }],
];
export const kindIcon = (k) => (KINDS.find((x) => x[0] === k) || KINDS[KINDS.length - 2])[1];
export const lookOf = (k) => ({ kind: k, ...(KINDS.find((x) => x[0] === k) || KINDS[KINDS.length - 2])[2] });

/** Ready colours for the editor: [accent, background, ink]. */
export const PALETTES = [
  ['#c46778', '#fbf1ee', '#3a1d26'], ['#e0532f', '#fff4ea', '#3d1a0c'], ['#b08a3e', '#fbf8f2', '#3b3226'], ['#9b1c2e', '#fbf3ea', '#3a1414'],
  ['#1f8fd1', '#eef8ff', '#0f2a3d'], ['#5b8fc9', '#f2f7fd', '#1d2e44'], ['#0f6e56', '#f2f8f5', '#12302a'], ['#6a2cf0', '#f4f0ff', '#1e1240'],
  ['#c2307a', '#fff0f6', '#3b0f26'], ['#e0702f', '#fff5ec', '#3d1d0c'], ['#4a5875', '#f3f5f8', '#1d2433'], ['#f5c451', '#1c1626', '#fbf3e4'],
  ['#e8a0b4', '#24131b', '#fbe9ef'], ['#7fd1c7', '#0f2427', '#e6f6f4'],
];
export const FONTS = ['serif', 'script', 'rounded', 'sans'];
export const PATTERNS = ['none', 'confetti', 'dots', 'waves', 'hearts', 'stars', 'leaves', 'grid'];
export const ANIMS = ['none', 'confetti', 'streamers', 'hearts', 'bubbles', 'stars', 'petals'];

const q = (t_, title, opts, o = {}) => ({ t: t_, title, req: !!o.req, who: o.who || 'yes', ...(opts ? { opts: opts.map((label) => ({ label })) } : {}) });

/**
 * What a new invitation of a kind starts with (texts in the language of the app).
 * {title, descr, settings, items, parts}
 */
export function model(kind) {
  const m = { title: t('m_' + kind), descr: t('m_' + kind + '_d'), settings: { adults: 1, kids: 0, questions: [] }, items: [], parts: [] };
  const s = m.settings;
  switch (kind) {
    case 'birthday': s.adults = 1; s.kids = 2; break;
    case 'kids': s.adults = 2; s.kids = 3; s.questions = [q('short', t('q_allergies'))]; s.bring = true; s.bringTitle = t('bring_gifts'); s.bringHide = true; break;
    case 'wedding':
      s.adults = 1; s.kids = 2; s.guestList = 'none'; s.askEmail = 'optional';
      s.questions = [q('single', t('q_menu'), [t('q_menu_meat'), t('q_menu_fish'), t('q_menu_veg')], { req: true }), q('short', t('q_allergies')), q('single', t('q_ride'), [t('q_ride_no'), t('q_ride_need'), t('q_ride_offer')])];
      s.bring = true; s.bringTitle = t('bring_list_wedding'); s.bringHide = true;
      m.parts = [{ title: t('p_ceremony') }, { title: t('p_reception') }];
      break;
    case 'graduation': s.adults = 1; s.kids = 1; m.parts = [{ title: t('p_proclamation') }, { title: t('p_party') }]; break;
    case 'baptism': case 'communion': s.adults = 2; s.kids = 3; s.questions = [q('short', t('q_allergies'))]; m.parts = [{ title: t('p_ceremony') }, { title: t('p_lunch') }]; s.bring = true; s.bringTitle = t('bring_gifts'); s.bringHide = true; break;
    case 'babyshower': s.adults = 1; s.kids = 1; s.bring = true; s.bringTitle = t('bring_gifts'); s.bringHide = true; m.items = [t('it_diapers'), t('it_bodysuits'), t('it_blanket')].map((label) => ({ label, qty: 1 })); break;
    case 'aperitivo': s.adults = 2; s.guestList = 'all'; s.bring = true; s.bringTitle = t('bring_title'); m.items = [[t('it_drinks'), 3], [t('it_snacks'), 3], [t('it_ice'), 1]].map(([label, qty]) => ({ label, qty })); break;
    case 'dinner': s.adults = 1; s.questions = [q('short', t('q_allergies'))]; s.guestList = 'all'; break;
    case 'bachelor': s.adults = 0; s.guestList = 'all'; s.maybe = true; s.questions = [q('single', t('q_ride'), [t('q_ride_no'), t('q_ride_need'), t('q_ride_offer')])]; break;
    case 'party': s.adults = 2; s.guestList = 'all'; s.bring = true; s.bringTitle = t('bring_title'); m.items = [[t('it_drinks'), 4], [t('it_snacks'), 4], [t('it_music'), 1]].map(([label, qty]) => ({ label, qty })); break;
    case 'meeting': s.adults = 0; s.guestList = 'all'; s.questions = [q('short', t('q_topics'), null, { who: 'all' })]; break;
  }
  return m;
}

// ------------------------------------------------------------------ backgrounds

const enc = (svg) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
/** The pattern of the background as a CSS image, in the colour of the invitation (faint). */
export function patternCss(pattern, color) {
  const c = color, o = 'fill-opacity="0.16"', so = 'stroke-opacity="0.18"';
  const tile = (w, hh, body) => enc(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${hh}" viewBox="0 0 ${w} ${hh}">${body}</svg>`);
  switch (pattern) {
    case 'confetti': return tile(120, 120, `<g fill="${c}" ${o}><rect x="12" y="18" width="10" height="4" rx="2" transform="rotate(25 17 20)"/><circle cx="70" cy="22" r="3"/><rect x="92" y="60" width="10" height="4" rx="2" transform="rotate(-35 97 62)"/><circle cx="30" cy="80" r="2.5"/><rect x="55" y="95" width="9" height="4" rx="2" transform="rotate(60 59 97)"/><path d="M100 14l3 6 6 1-4.5 4 1 6-5.5-3-5.5 3 1-6-4.5-4 6-1z"/><circle cx="8" cy="110" r="2"/></g>`);
    case 'dots': return tile(28, 28, `<circle cx="14" cy="14" r="2.6" fill="${c}" ${o}/>`);
    case 'waves': return tile(80, 28, `<path d="M0 14c10-9 30-9 40 0s30 9 40 0" fill="none" stroke="${c}" stroke-width="2.5" ${so}/>`);
    case 'hearts': return tile(70, 70, `<path d="M20 26c-4-6-13-4-13 3 0 6 13 13 13 13s13-7 13-13c0-7-9-9-13-3z" fill="${c}" ${o}/><path d="M53 58c-2.5-3.5-8-2.5-8 2 0 3.5 8 8 8 8s8-4.5 8-8c0-4.5-5.5-5.5-8-2z" fill="${c}" ${o}/>`);
    case 'stars': return tile(90, 90, `<g fill="${c}" ${o}><path d="M22 12l2.6 6.4 6.9.5-5.3 4.4 1.7 6.7-5.9-3.7-5.9 3.7 1.7-6.7-5.3-4.4 6.9-.5z"/><circle cx="70" cy="30" r="2"/><path d="M64 62l1.6 3.8 4.1.3-3.2 2.7 1 4-3.5-2.2-3.5 2.2 1-4-3.2-2.7 4.1-.3z"/><circle cx="20" cy="72" r="1.6"/></g>`);
    case 'leaves': return tile(110, 110, `<g fill="none" stroke="${c}" stroke-width="2" ${so} stroke-linecap="round"><path d="M18 90c10-22 28-36 52-42"/><path d="M30 74c-8-4-10-12-6-18 7 2 10 10 6 18zM46 62c-6-6-6-14-1-19 6 4 7 12 1 19zM60 54c-2-8 2-15 8-17 3 7 0 14-8 17z"/><path d="M84 20c6 10 8 20 4 30"/></g>`);
    case 'grid': return tile(36, 36, `<path d="M36 0H0v36" fill="none" stroke="${c}" stroke-width="1" ${so}/>`);
    default: return 'none';
  }
}
export const FONT_STACK = {
  serif: '"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif',
  script: '"Snell Roundhand", "Segoe Script", "Apple Chancery", "URW Chancery L", "Brush Script MT", cursive',
  rounded: 'ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", "Nunito", "Varela Round", system-ui, sans-serif',
  sans: 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif',
};

/** The look of an invitation on the box that holds it: colours, font, pattern (CSS variables, read by app.css). */
export function applyLook(box, th) {
  box.style.setProperty('--ic', th.color);
  box.style.setProperty('--ibg', th.bg);
  box.style.setProperty('--iink', th.ink);
  box.style.setProperty('--ifont', FONT_STACK[th.font] || FONT_STACK.serif);
  box.style.setProperty('--ipat', patternCss(th.pattern, th.color));
  // a dark background: the cards of the page are dark too
  box.classList.toggle('idark', luminance(th.bg) < .35);
  for (const f of FONTS) box.classList.toggle('font-' + f, th.font === f);
  return box;
}
export function luminance(hex) {
  const n = parseInt(String(hex).slice(1), 16);
  if (!Number.isFinite(n)) return 1;
  const ch = (x) => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; };
  return .2126 * ch(n >> 16 & 255) + .7152 * ch(n >> 8 & 255) + .0722 * ch(n & 255);
}

// ------------------------------------------------------------------ weather (the codes of the World Meteorological Organization)

/** [icon, text key] of a WMO weather code. */
export function weatherLook(code) {
  if (code === 0) return ['sun', 'w_clear'];
  if (code <= 2) return ['cloud-sun', 'w_partly'];
  if (code === 3) return ['cloud', 'w_cloudy'];
  if (code <= 48) return ['cloud-fog', 'w_fog'];
  if (code <= 57) return ['cloud-drizzle', 'w_drizzle'];
  if (code <= 67 || (code >= 80 && code <= 82)) return ['cloud-rain', 'w_rain'];
  if (code <= 77 || code === 85 || code === 86) return ['cloud-snow', 'w_snow'];
  return ['cloud-lightning', 'w_storm'];
}
