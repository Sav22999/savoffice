/**
 * The occasions of SavInvites: for each one a look (colour, background, ink, font, pattern, animation) and what a new
 * invitation starts with (title, text, companions, questions, things to bring). Everything can be changed afterwards.
 * Also the patterns of the backgrounds (drawn here as small SVG tiles in the colour of the invitation) and the weather.
 */
import { t } from './i18n.js';

/** [kind, icon, look] — the order of the "new invitation" tiles (within their groups, GROUPS). */
export const KINDS = [
  ['birthday', 'cake', { color: '#c4461c', bg: '#fff4ea', ink: '#3d1a0c', font: 'rounded', pattern: 'confetti', anim: 'confetti' }],
  ['kids', 'party-popper', { color: '#1f8fd1', bg: '#eef8ff', ink: '#0f2a3d', font: 'rounded', pattern: 'dots', anim: 'bubbles' }],
  ['wedding', 'gem', { color: '#b08a3e', bg: '#fbf8f2', ink: '#3b3226', font: 'script', pattern: 'leaves', anim: 'petals', frame: 'double' }],
  ['graduation', 'graduation-cap', { color: '#9b1c2e', bg: '#fbf3ea', ink: '#3a1414', font: 'serif', pattern: 'leaves', anim: 'cannons', frame: 'line' }],
  ['baptism', 'baby', { color: '#5b8fc9', bg: '#f2f7fd', ink: '#1d2e44', font: 'serif', pattern: 'stars', anim: 'bubbles', frame: 'line' }],
  ['communion', 'church', { color: '#8a7bd1', bg: '#f6f4fd', ink: '#2a2547', font: 'serif', pattern: 'stars', anim: 'petals', frame: 'corners' }],
  ['babyshower', 'baby', { color: '#d9739b', bg: '#fff3f7', ink: '#4a1f30', font: 'rounded', pattern: 'clouds', anim: 'hearts' }],
  ['aperitivo', 'martini', { color: '#e0702f', bg: '#fff5ec', ink: '#3d1d0c', font: 'sans', pattern: 'glasses', anim: 'bubbles' }],
  ['dinner', 'utensils', { color: '#0f6e56', bg: '#f2f8f5', ink: '#12302a', font: 'serif', pattern: 'grid', anim: 'stars' }],
  ['bachelor', 'crown', { color: '#6a2cf0', bg: '#f4f0ff', ink: '#1e1240', font: 'rounded', pattern: 'stars', anim: 'streamers' }],
  ['party', 'party-popper', { color: '#c2307a', bg: '#fff0f6', ink: '#3b0f26', font: 'rounded', pattern: 'confetti', anim: 'streamers' }],
  ['meeting', 'users', { color: '#4a5875', bg: '#f3f5f8', ink: '#1d2433', font: 'sans', pattern: 'none', anim: 'none' }],
  ['anniversary', 'heart', { color: '#b8325a', bg: '#fff2f5', ink: '#3d1020', font: 'script', pattern: 'hearts', anim: 'petals', frame: 'corners' }],
  ['engagement', 'heart-handshake', { color: '#c06c84', bg: '#fdf2f5', ink: '#3e1c27', font: 'script', pattern: 'rings', anim: 'sparkles', frame: 'line' }],
  ['confirmation', 'flame', { color: '#c2452d', bg: '#fdf5ef', ink: '#3a1a10', font: 'serif', pattern: 'stars', anim: 'petals', frame: 'line' }],
  ['retirement', 'armchair', { color: '#2f7d6d', bg: '#f1f8f5', ink: '#123029', font: 'classic', pattern: 'leaves', anim: 'lanterns' }],
  ['housewarming', 'house', { color: '#3f8f5f', bg: '#f2f8f1', ink: '#173322', font: 'rounded', pattern: 'leaves', anim: 'confetti', frame: 'line' }],
  ['bbq', 'drumstick', { color: '#d9480f', bg: '#fff4eb', ink: '#3b1a08', font: 'display', pattern: 'checks', anim: 'confetti' }],
  ['farewell', 'plane', { color: '#2563eb', bg: '#eff4ff', ink: '#0f1f45', font: 'sans', pattern: 'waves', anim: 'streamers' }],
  ['reunion', 'users-round', { color: '#7c5cbf', bg: '#f5f1fd', ink: '#24183d', font: 'rounded', pattern: 'dots', anim: 'confetti' }],
  ['gamenight', 'dices', { color: '#16a34a', bg: '#effbf2', ink: '#0e2b18', font: 'display', pattern: 'grid', anim: 'stars', frame: 'dashed' }],
  ['movienight', 'popcorn', { color: '#e0453a', bg: '#1a1414', ink: '#f7ecec', font: 'display', pattern: 'film', anim: 'shooting' }],
  ['watchparty', 'tv', { color: '#15803d', bg: '#f0f9f2', ink: '#0f2a18', font: 'display', pattern: 'stripes', anim: 'confetti' }],
  ['concert', 'music', { color: '#8a5cf6', bg: '#17112b', ink: '#efe9ff', font: 'display', pattern: 'music', anim: 'notes' }],
  ['christmas', 'tree-pine', { color: '#c0392b', bg: '#f6f3ee', ink: '#1f3b2c', font: 'classic', pattern: 'trees', anim: 'snow', frame: 'double' }],
  ['newyear', 'sparkles', { color: '#d4af37', bg: '#121212', ink: '#f5f1e6', font: 'classic', pattern: 'sparkles', anim: 'fireworks', frame: 'double' }],
  ['easter', 'egg', { color: '#7fae3a', bg: '#fbfaf0', ink: '#2c3a14', font: 'rounded', pattern: 'eggs', anim: 'butterflies', frame: 'line' }],
  ['halloween', 'ghost', { color: '#f97316', bg: '#1b1220', ink: '#fbeee0', font: 'hand', pattern: 'bats', anim: 'bats' }],
  ['workshop', 'presentation', { color: '#0e7490', bg: '#eff8fa', ink: '#0b2a33', font: 'sans', pattern: 'grid', anim: 'none' }],
  ['opening', 'store', { color: '#c2307a', bg: '#fff0f6', ink: '#3b0f26', font: 'display', pattern: 'confetti', anim: 'cannons', frame: 'thick' }],
];
/** The occasions in groups, for the pickers: [group, kinds]. The first six are the quick tiles of the home. */
export const GROUPS = [
  ['family', ['birthday', 'kids', 'wedding', 'graduation', 'baptism', 'communion', 'confirmation', 'babyshower', 'anniversary', 'engagement', 'retirement']],
  ['friends', ['party', 'aperitivo', 'dinner', 'bbq', 'housewarming', 'bachelor', 'farewell', 'reunion', 'gamenight', 'movienight', 'watchparty', 'concert']],
  ['year', ['christmas', 'newyear', 'easter', 'halloween']],
  ['work', ['meeting', 'workshop', 'opening']],
];
// the kinds in the order of their groups
KINDS.sort((a, b) => GROUPS.flatMap((g) => g[1]).indexOf(a[0]) - GROUPS.flatMap((g) => g[1]).indexOf(b[0]));
const kindRow = (k) => KINDS.find((x) => x[0] === k) || KINDS.find((x) => x[0] === 'party');
export const kindIcon = (k) => kindRow(k)[1];
export const lookOf = (k) => ({ kind: k, frame: 'none', ...kindRow(k)[2] });

/** Ready colours for the editor: [accent, background, ink]. */
export const PALETTES = [
  ['#c46778', '#fbf1ee', '#3a1d26'], ['#c4461c', '#fff4ea', '#3d1a0c'], ['#b08a3e', '#fbf8f2', '#3b3226'], ['#9b1c2e', '#fbf3ea', '#3a1414'],
  ['#1f8fd1', '#eef8ff', '#0f2a3d'], ['#5b8fc9', '#f2f7fd', '#1d2e44'], ['#0f6e56', '#f2f8f5', '#12302a'], ['#6a2cf0', '#f4f0ff', '#1e1240'],
  ['#c2307a', '#fff0f6', '#3b0f26'], ['#e0702f', '#fff5ec', '#3d1d0c'], ['#4a5875', '#f3f5f8', '#1d2433'], ['#f5c451', '#1c1626', '#fbf3e4'],
  ['#e8a0b4', '#24131b', '#fbe9ef'], ['#7fd1c7', '#0f2427', '#e6f6f4'], ['#d4af37', '#121212', '#f5f1e6'], ['#ff3ea5', '#120b1f', '#f4eaff'],
  ['#5f8a4e', '#f4f7ee', '#24331d'], ['#c0592b', '#f3e7d3', '#3b2a1e'], ['#c0392b', '#f6f3ee', '#1f3b2c'], ['#222222', '#ffffff', '#1a1a1a'],
];
export const FONTS = ['serif', 'classic', 'script', 'hand', 'rounded', 'sans', 'display', 'type'];
export const PATTERNS = ['none', 'confetti', 'dots', 'polka', 'stars', 'sparkles', 'moons', 'hearts', 'rings', 'flowers', 'leaves', 'balloons', 'gifts', 'clouds', 'music', 'film',
  'glasses', 'lemons', 'cherries', 'palms', 'shells', 'waves', 'snow', 'trees', 'eggs', 'bats', 'stripes', 'checks', 'zigzag', 'argyle', 'scales', 'terrazzo', 'grid'];
export const ANIMS = ['none', 'confetti', 'cannons', 'streamers', 'balloons', 'bubbles', 'fireworks', 'sparkles', 'golddust', 'stars', 'shooting', 'hearts', 'petals', 'flowers', 'rice',
  'butterflies', 'leaves', 'snow', 'lanterns', 'notes', 'bats'];
/** When the celebration plays, how long it lasts, how many pieces (theme.animWhen, animLen, animAmount). */
export const ANIM_WHEN = ['both', 'open', 'yes'];
export const ANIM_LEN = ['short', 'normal', 'long'];
export const ANIM_AMOUNT = ['few', 'normal', 'many'];
/** The frame around the card of the invitation. */
export const FRAMES = ['none', 'line', 'double', 'corners', 'dashed', 'thick'];

/**
 * Ready styles: a whole look in one press (colours, font, pattern, celebration, frame); the occasion and the picture stay.
 * [id, look] — the name is t('sty_' + id).
 */
export const STYLES = [
  ['elegant', { color: '#b08a3e', bg: '#fbf8f2', ink: '#3b3226', font: 'classic', pattern: 'none', anim: 'petals', frame: 'double' }],
  ['minimal', { color: '#222222', bg: '#ffffff', ink: '#1a1a1a', font: 'sans', pattern: 'none', anim: 'none', frame: 'none' }],
  ['starry', { color: '#f5c451', bg: '#141a33', ink: '#f3f0e6', font: 'classic', pattern: 'sparkles', anim: 'shooting', frame: 'corners' }],
  ['gala', { color: '#d4af37', bg: '#121212', ink: '#f5f1e6', font: 'classic', pattern: 'none', anim: 'golddust', frame: 'double' }],
  ['romantic', { color: '#c2185b', bg: '#fff1f4', ink: '#3d0f1f', font: 'script', pattern: 'hearts', anim: 'hearts', frame: 'corners' }],
  ['garden', { color: '#5f8a4e', bg: '#f4f7ee', ink: '#24331d', font: 'hand', pattern: 'flowers', anim: 'butterflies', frame: 'line' }],
  ['pastel', { color: '#e79ac0', bg: '#fdf3f8', ink: '#4a2a3a', font: 'rounded', pattern: 'dots', anim: 'bubbles', frame: 'line' }],
  ['balloons', { color: '#ff8a1f', bg: '#fff8ef', ink: '#3a230c', font: 'rounded', pattern: 'balloons', anim: 'balloons', frame: 'none' }],
  ['sea', { color: '#1f7fb8', bg: '#eef7fb', ink: '#0e2a3d', font: 'rounded', pattern: 'waves', anim: 'bubbles', frame: 'line' }],
  ['tropical', { color: '#ff6b4a', bg: '#fff6e8', ink: '#1f3b36', font: 'display', pattern: 'palms', anim: 'confetti', frame: 'thick' }],
  ['picnic', { color: '#d64545', bg: '#fffaf3', ink: '#3a1f1f', font: 'hand', pattern: 'checks', anim: 'confetti', frame: 'dashed' }],
  ['vintage', { color: '#c0592b', bg: '#f3e7d3', ink: '#3b2a1e', font: 'type', pattern: 'stripes', anim: 'none', frame: 'dashed' }],
  ['boho', { color: '#a0623a', bg: '#efe4d2', ink: '#3d2b1f', font: 'hand', pattern: 'zigzag', anim: 'leaves', frame: 'corners' }],
  ['winter', { color: '#c0392b', bg: '#f6f3ee', ink: '#1f3b2c', font: 'classic', pattern: 'snow', anim: 'snow', frame: 'double' }],
  ['neon', { color: '#ff3ea5', bg: '#120b1f', ink: '#f4eaff', font: 'display', pattern: 'grid', anim: 'fireworks', frame: 'thick' }],
  ['music', { color: '#8a5cf6', bg: '#17112b', ink: '#efe9ff', font: 'display', pattern: 'music', anim: 'notes', frame: 'none' }],
];
const STYLE_KEYS = ['color', 'bg', 'ink', 'font', 'pattern', 'anim', 'frame'];
/** The id of the ready style an invitation has as it is (nothing changed since), or ''. */
export const styleOf = (th) => (STYLES.find(([, l]) => STYLE_KEYS.every((k) => String(l[k]).toLowerCase() === String(th[k] ?? (k === 'frame' ? 'none' : '')).toLowerCase())) || [''])[0];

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
    case 'anniversary': s.adults = 1; s.kids = 1; s.questions = [q('short', t('q_allergies'))]; break;
    case 'engagement': s.adults = 1; s.kids = 1; s.guestList = 'all'; break;
    case 'confirmation': s.adults = 2; s.kids = 3; s.questions = [q('short', t('q_allergies'))]; m.parts = [{ title: t('p_ceremony') }, { title: t('p_lunch') }]; s.bring = true; s.bringTitle = t('bring_gifts'); s.bringHide = true; break;
    case 'retirement': s.adults = 1; s.guestList = 'all'; break;
    case 'housewarming': s.adults = 2; s.kids = 2; s.guestList = 'all'; s.bring = true; s.bringTitle = t('bring_title'); m.items = [[t('it_drinks'), 3], [t('it_snacks'), 3], [t('it_dessert'), 1]].map(([label, qty]) => ({ label, qty })); break;
    case 'bbq': s.adults = 2; s.kids = 2; s.guestList = 'all'; s.questions = [q('short', t('q_allergies'))]; s.bring = true; s.bringTitle = t('bring_title'); m.items = [[t('it_meat'), 3], [t('it_veggies'), 2], [t('it_bread'), 1], [t('it_drinks'), 3], [t('it_charcoal'), 1]].map(([label, qty]) => ({ label, qty })); break;
    case 'farewell': s.adults = 1; s.guestList = 'all'; s.maybe = true; break;
    case 'reunion': s.adults = 1; s.guestList = 'all'; s.maybe = true; break;
    case 'gamenight': s.adults = 0; s.guestList = 'all'; s.bring = true; s.bringTitle = t('bring_title'); m.items = [[t('it_games'), 2], [t('it_snacks'), 2], [t('it_drinks'), 2]].map(([label, qty]) => ({ label, qty })); break;
    case 'movienight': s.adults = 0; s.guestList = 'all'; s.questions = [q('short', t('q_movie'), null, { who: 'all' })]; s.bring = true; s.bringTitle = t('bring_title'); m.items = [[t('it_popcorn'), 1], [t('it_drinks'), 2]].map(([label, qty]) => ({ label, qty })); break;
    case 'watchparty': s.adults = 0; s.guestList = 'all'; s.bring = true; s.bringTitle = t('bring_title'); m.items = [[t('it_snacks'), 3], [t('it_drinks'), 3]].map(([label, qty]) => ({ label, qty })); break;
    case 'concert': s.adults = 1; s.guestList = 'all'; s.maybe = true; break;
    case 'christmas': s.adults = 2; s.kids = 3; s.questions = [q('short', t('q_allergies'))]; s.bring = true; s.bringTitle = t('bring_title'); m.items = [[t('it_dessert'), 2], [t('it_wine'), 2]].map(([label, qty]) => ({ label, qty })); break;
    case 'newyear': s.adults = 1; s.guestList = 'all'; s.maybe = true; s.bring = true; s.bringTitle = t('bring_title'); m.items = [[t('it_bubbly'), 3], [t('it_snacks'), 3], [t('it_lentils'), 1]].map(([label, qty]) => ({ label, qty })); break;
    case 'easter': s.adults = 2; s.kids = 3; s.guestList = 'all'; s.bring = true; s.bringTitle = t('bring_title'); m.items = [[t('it_snacks'), 3], [t('it_drinks'), 3], [t('it_dessert'), 1]].map(([label, qty]) => ({ label, qty })); break;
    case 'halloween': s.adults = 2; s.kids = 3; s.guestList = 'all'; s.questions = [q('short', t('q_costume'))]; break;
    case 'workshop': s.adults = 0; s.askEmail = 'required'; s.guestList = 'none'; s.questions = [q('short', t('q_expect'), null, { who: 'yes' })]; break;
    case 'opening': s.adults = 1; s.kids = 1; s.guestList = 'none'; break;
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
    case 'sparkles': return tile(80, 80, `<g fill="${c}" ${o}><path d="M20 8c1 7 3 9 10 10-7 1-9 3-10 10-1-7-3-9-10-10 7-1 9-3 10-10z"/><path d="M60 46c.7 4.5 2 5.8 6.5 6.5-4.5.7-5.8 2-6.5 6.5-.7-4.5-2-5.8-6.5-6.5 4.5-.7 5.8-2 6.5-6.5z"/><circle cx="62" cy="16" r="1.6"/><circle cx="18" cy="62" r="1.4"/></g>`);
    case 'flowers': { const fl = (x, y, r) => [0, 72, 144, 216, 288].map((a) => `<circle cx="${(x + Math.cos(a * Math.PI / 180) * r).toFixed(1)}" cy="${(y + Math.sin(a * Math.PI / 180) * r).toFixed(1)}" r="${(r * .75).toFixed(1)}"/>`).join('') + `<circle cx="${x}" cy="${y}" r="${(r * .55).toFixed(1)}" fill-opacity="0.3"/>`;
      return tile(96, 96, `<g fill="${c}" ${o}>${fl(24, 26, 6)}${fl(70, 68, 4.5)}</g>`); }
    case 'balloons': return tile(100, 120, `<g fill="${c}" ${o}><ellipse cx="26" cy="30" rx="11" ry="14"/><path d="M24 44h4l-2 4z"/><ellipse cx="74" cy="78" rx="9" ry="11.5"/><path d="M72.5 89.5h3l-1.5 3z"/></g><g fill="none" stroke="${c}" stroke-width="1.2" ${so}><path d="M26 48c-4 8 4 14 0 24"/><path d="M74 92.5c-3 7 3 11 0 19"/></g>`);
    case 'snow': return tile(90, 90, `<g fill="none" stroke="${c}" stroke-width="1.6" stroke-linecap="round" ${so}><path d="M24 12v24M13.6 18l20.8 12M13.6 30l20.8-12M24 12l-3 3M24 12l3 3M24 36l-3-3M24 36l3-3"/><path d="M66 54v16M59 58l14 8M59 66l14-8"/></g><g fill="${c}" ${o}><circle cx="70" cy="20" r="2"/><circle cx="18" cy="70" r="2.2"/><circle cx="46" cy="46" r="1.4"/></g>`);
    case 'music': return tile(96, 96, `<g fill="${c}" ${o}><ellipse cx="20" cy="38" rx="6" ry="4.5" transform="rotate(-20 20 38)"/><rect x="24.6" y="12" width="2.2" height="26"/><path d="M26.8 12c6 3 9 6 8 13-2-4-5-5-8-5z"/><ellipse cx="62" cy="80" rx="5" ry="3.8" transform="rotate(-20 62 80)"/><ellipse cx="80" cy="74" rx="5" ry="3.8" transform="rotate(-20 80 74)"/><path d="M65.8 79V59l18-5v20h-2.2V57l-13.6 3.8V79z"/></g>`);
    case 'stripes': return tile(24, 24, `<path d="M-6 6l12-12M0 24L24 0M18 30l12-12" stroke="${c}" stroke-width="5" ${so}/>`);
    case 'checks': return tile(40, 40, `<g fill="${c}" fill-opacity="0.1"><rect width="20" height="40"/><rect width="40" height="20"/></g>`);
    case 'zigzag': return tile(48, 24, `<path d="M0 16l12-8 12 8 12-8 12 8" fill="none" stroke="${c}" stroke-width="2.2" stroke-linejoin="round" ${so}/>`);
    case 'polka': return tile(60, 60, `<g fill="${c}" ${o}><circle cx="15" cy="15" r="7"/><circle cx="45" cy="45" r="7"/></g>`);
    case 'moons': return tile(96, 96, `<g fill="${c}" ${o}><path d="M30 12a14 14 0 1 0 12 22 11 11 0 1 1-12-22z"/><path d="M70 58a8 8 0 1 0 7 12.5 6.4 6.4 0 1 1-7-12.5z"/><circle cx="72" cy="22" r="1.8"/><circle cx="20" cy="74" r="1.6"/><circle cx="50" cy="46" r="1.2"/></g>`);
    case 'rings': return tile(80, 80, `<g fill="none" stroke="${c}" stroke-width="2.2" ${so}><circle cx="20" cy="24" r="9"/><circle cx="32" cy="24" r="9"/><circle cx="56" cy="60" r="6"/><circle cx="64" cy="60" r="6"/></g><path d="M32 13l2-3 2 3-2 2z" fill="${c}" ${o}/>`);
    case 'gifts': return tile(96, 96, `<g fill="${c}" ${o}><rect x="12" y="24" width="24" height="18" rx="2"/><rect x="10" y="18" width="28" height="7" rx="2"/><rect x="60" y="62" width="18" height="14" rx="2"/><rect x="58" y="57" width="22" height="6" rx="2"/></g><g fill="none" stroke="${c}" stroke-width="2" ${so}><path d="M24 18v24M69 57v19M24 18c-6-8-12-2-6 0M24 18c6-8 12-2 6 0M69 57c-4-6-9-1-4 0M69 57c4-6 9-1 4 0"/></g>`);
    case 'clouds': return tile(120, 90, `<g fill="${c}" ${o}><path d="M20 38a8 8 0 0 1 4-15 11 11 0 0 1 21-2 8 8 0 0 1 7 13 6 6 0 0 1-4 4z"/><path d="M78 72a5.5 5.5 0 0 1 3-10 7.5 7.5 0 0 1 14-1.5 5.5 5.5 0 0 1 5 9 4 4 0 0 1-3 2.5z"/></g>`);
    case 'film': return tile(60, 44, `<path fill="${c}" fill-opacity="0.14" fill-rule="evenodd" d="M0 8h60v28H0z M5 11h6v5H5z M20 11h6v5h-6z M35 11h6v5h-6z M50 11h6v5h-6z M5 28h6v5H5z M20 28h6v5h-6z M35 28h6v5h-6z M50 28h6v5h-6z"/>`);
    case 'glasses': return tile(96, 96, `<g fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" ${so}><path d="M12 16h22L23 30zM23 30v14M16 44h14"/><path d="M66 50h10l-1 14a4 4 0 0 1-8 0zM71 68v12M66 80h10"/></g><circle cx="27" cy="20" r="2.2" fill="${c}" ${o}/>`);
    case 'lemons': return tile(100, 100, `<g fill="${c}" ${o}><path d="M11 32c5-8 11-11 18-11s13 3 18 11c-5 8-11 11-18 11s-13-3-18-11z"/><path d="M8 32l4-2.4v4.8zM50 32l-4-2.4v4.8z"/><path d="M60 74c3.5-5.5 8-8 13-8s9.5 2.5 13 8c-3.5 5.5-8 8-13 8s-9.5-2.5-13-8z"/><path d="M58 74l3-1.8v3.6zM88 74l-3-1.8v3.6z"/></g><g fill="none" stroke="${c}" stroke-width="1.6" ${so}><path d="M40 22c3-6 9-7 13-5-3 5-8 7-13 5zM40 22l6-3"/><path d="M80 67c2-4 6-5 9-3.5-2 3.5-6 5-9 3.5z"/></g>`);
    case 'cherries': return tile(90, 90, `<g fill="${c}" ${o}><circle cx="18" cy="40" r="6"/><circle cx="34" cy="44" r="6"/><circle cx="64" cy="76" r="4.5"/><circle cx="75" cy="78" r="4.5"/></g><g fill="none" stroke="${c}" stroke-width="1.8" ${so}><path d="M18 34c2-10 6-16 12-20M34 38c-2-10-2-18-4-24M30 14c4-4 10-4 12 0-4 3-9 3-12 0z"/><path d="M64 71.5c1-6 4-10 7-12M75 73.5c-1-6-2-10-4-14"/></g>`);
    case 'palms': return tile(120, 120, `<g fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round" ${so}><path d="M30 86c3-15 3-30-2-44"/><path d="M28 42c-8-7-18-7-24-1M28 42c8-8 18-8 25-2M28 42c-4-10-12-14-21-13M28 42c4-10 12-13 21-11"/><path d="M90 108c2-9 2-18-1-26M89 82c-5-4-11-4-15 0M89 82c5-5 11-5 15-1M89 82c-2-6-7-8-12-8"/></g>`);
    case 'shells': return tile(84, 84, `<g fill="${c}" ${o}><path d="M24 36L10 22a19 19 0 0 1 28 0z"/><path d="M60 72l-9-9a12.5 12.5 0 0 1 18 0z"/></g><g fill="none" stroke="${c}" stroke-width="1.2" ${so}><path d="M24 36L16 16M24 36L24 13M24 36L32 16"/><path d="M60 72l-5-13M60 72v-15M60 72l5-13"/></g>`);
    case 'trees': return tile(90, 100, `<g fill="${c}" ${o}><path d="M24 10l11 15h-5l8 11h-6l8 12H10l8-12h-6l8-11h-5z"/><rect x="21.5" y="48" width="5" height="6"/><path d="M68 56l7 10h-3l5 7h-4l5 8H58l5-8h-4l5-7h-3z"/><rect x="66.5" y="81" width="3" height="4"/></g><circle cx="70" cy="22" r="1.8" fill="${c}" ${o}/>`);
    case 'eggs': return tile(90, 100, `<g fill="${c}" ${o}><path d="M24 14c-7 0-12 10-12 17a12 12 0 0 0 24 0c0-7-5-17-12-17z"/><path d="M66 56c-5 0-8.5 7-8.5 12a8.5 8.5 0 0 0 17 0c0-5-3.5-12-8.5-12z"/></g><g fill="none" stroke="${c}" stroke-width="1.6" ${so}><path d="M12.5 30l4-3 4 3 4-3 4 3 4-3 3 2.5"/><path d="M58 66l3-2 3 2 3-2 3 2 3-2"/></g>`);
    case 'bats': return tile(110, 90, `<g fill="${c}" ${o}><path d="M8 28q6-10 16-4l2-4 2 4 2-4 2 4q10-6 16 4-5-2-8 2-3-3-6 0-3-2-6 1-3-3-6-1-3-3-6 0-3-4-8-2z"/><path d="M62 66q4-7 11-3l1.5-3 1.5 3 1.5-3 1.5 3q7-4 11 3-3.5-1.5-5.5 1.5-2-2-4 0-2-1.5-4 .5-2-2-4-.5-2-2-4 0-2-3-5.5-1.5z"/></g>`);
    case 'argyle': return tile(40, 60, `<path d="M20 0l20 30-20 30L0 30z" fill="${c}" fill-opacity="0.09"/><path d="M0 0l40 60M40 0L0 60" stroke="${c}" stroke-width="1" stroke-dasharray="3 4" ${so}/>`);
    case 'scales': return tile(40, 20, `<path d="M0 20a20 20 0 0 1 40 0M-20 10a20 20 0 0 1 40 0M20 10a20 20 0 0 1 40 0" fill="none" stroke="${c}" stroke-width="1.4" ${so}/>`);
    case 'terrazzo': return tile(110, 110, `<g fill="${c}"><path d="M14 18l9-3 4 7-6 6-8-2z" fill-opacity="0.16"/><path d="M62 12l6 2-1 6-7 1z" fill-opacity="0.1"/><path d="M84 40l10 2 2 8-8 4-6-6z" fill-opacity="0.13"/><path d="M30 62l6-4 6 5-3 7-8 0z" fill-opacity="0.1"/><path d="M70 82l8-2 3 6-6 5-6-3z" fill-opacity="0.16"/><path d="M12 92l5 1 0 5-6 1z" fill-opacity="0.12"/><circle cx="50" cy="38" r="2.4" fill-opacity="0.14"/><circle cx="96" cy="92" r="2" fill-opacity="0.1"/><circle cx="40" cy="100" r="1.6" fill-opacity="0.16"/></g>`);
    default: return 'none';
  }
}
export const FONT_STACK = {
  serif: '"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif',
  script: '"Snell Roundhand", "Segoe Script", "Apple Chancery", "URW Chancery L", "Brush Script MT", cursive',
  rounded: 'ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", "Nunito", "Varela Round", system-ui, sans-serif',
  sans: 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif',
  classic: 'Didot, "Bodoni 72", "Bodoni MT", "Big Caslon", "Hoefler Text", "Times New Roman", serif',
  hand: '"Bradley Hand", "Segoe Print", "Chalkboard SE", "Comic Neue", "Marker Felt", cursive',
  display: '"Avenir Next Condensed", "DIN Condensed", Bahnschrift, "Arial Narrow", "Roboto Condensed", Impact, sans-serif',
  type: '"American Typewriter", "Courier Prime", "Courier New", Courier, monospace',
};

/** The look of an invitation on the box that holds it: colours, font, pattern (CSS variables, read by app.css). */
export function applyLook(box, th) {
  box.style.setProperty('--ic', th.color);
  box.style.setProperty('--ibg', th.bg);
  box.style.setProperty('--iink', th.ink);
  box.style.setProperty('--ion', onColor(th.color));
  box.style.setProperty('--ict', inkAccent(th.color, th.bg, th.ink));
  box.style.setProperty('--ifont', FONT_STACK[th.font] || FONT_STACK.serif);
  box.style.setProperty('--ipat', patternCss(th.pattern, th.color));
  // a dark background: the cards of the page are dark too
  box.classList.toggle('idark', luminance(th.bg) < .35);
  for (const f of FONTS) box.classList.toggle('font-' + f, th.font === f);
  for (const f of FRAMES) box.classList.toggle('frame-' + f, (th.frame || 'none') === f);
  return box;
}
/** The colour of what is written on the accent: dark on a light accent (a yellow, a gold), white otherwise. */
// .19: where white and #1a1014 read equally well on the colour
export const onColor = (hex) => (luminance(hex) > .19 ? '#1a1014' : '#fff');
const contrast = (a, b) => { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
const mixHex = (a, b, t) => { const n = (h) => parseInt(h.slice(1), 16), p = n(a), q = n(b); return '#' + [16, 8, 0].map((s) => Math.round((p >> s & 255) * (1 - t) + (q >> s & 255) * t).toString(16).padStart(2, '0')).join(''); };
/** The accent as words and icons: mixed toward the ink until it reads at 4.5:1 on the background and on the white or dark cards. */
export function inkAccent(color, bg, ink) {
  if (!/^#[0-9a-f]{6}$/i.test(color || '') || !/^#[0-9a-f]{6}$/i.test(bg || '') || !/^#[0-9a-f]{6}$/i.test(ink || '')) return color;
  const card = luminance(bg) < .35 ? mixHex(bg, '#000000', .18) : mixHex(bg, '#ffffff', .88);
  for (let t = 0; t < 1; t += .05) { const c = mixHex(color, ink, t); if (Math.min(contrast(c, bg), contrast(c, card)) >= 4.5) return c; }
  return ink;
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
