/**
 * SavChats — the preview of a link: a banner under a message with the title, the description and the picture of the
 * first address it has (its Open Graph tags). Made while the message is written: the server reads the page (ch.link,
 * lib/links.php: the browser cannot), the picture is made small here, and the preview goes in the message, encrypted;
 * who gets it does not open the site. Settings › Messages › Link previews turns making and showing them on and off.
 */
import { h, icon } from './ui.js';
import { t } from './i18n.js';
import { api } from './store.js';

const URL_ONE = /\b((?:https?:\/\/|www\.)[^\s<>"']+[^\s<>"'.,;:!?)\]])/i;
const MAX_IMG = 90000; // characters of the picture (a data: address) in the message
const MAX_ICON = 12000; // characters of the icon of the site

const loadImg = (url) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
/** The picture of the page, wide enough for the card (JPEG, under MAX_IMG characters). */
async function bigPic(url) {
  const img = await loadImg(url).catch(() => null);
  if (!img || !img.width) return undefined;
  for (const [side, q] of [[720, 0.72], [600, 0.68], [480, 0.64], [360, 0.6], [260, 0.55]]) {
    const k = Math.min(1, side / img.width), cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(img.width * k)); cv.height = Math.max(1, Math.round(Math.min(img.height * k, cv.width * 1.2)));
    cv.getContext('2d').drawImage(img, 0, 0, img.width, Math.min(img.height, img.width * 1.2), 0, 0, cv.width, cv.height);
    const out = cv.toDataURL('image/jpeg', q);
    if (out.length <= MAX_IMG) return out;
  }
  return undefined;
}
/** The icon of the site as a PNG of 64 px (its transparency kept), or undefined. */
async function smallIcon(url) {
  const img = await loadImg(url).catch(() => null);
  if (!img) return undefined;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  try { cv.getContext('2d').drawImage(img, 0, 0, 64, 64); const out = cv.toDataURL('image/png'); return out.length <= MAX_ICON ? out : undefined; } catch { return undefined; }
}

/** The first address of a text, with its scheme (www.… → https://www.…), or ''. */
export function firstLink(text) {
  const m = URL_ONE.exec(String(text || ''));
  if (!m) return '';
  const u = /^www\./i.test(m[1]) ? 'https://' + m[1] : m[1];
  try { const x = new URL(u); return /^https?:$/.test(x.protocol) && x.hostname.includes('.') ? u : ''; } catch { return ''; }
}

const cache = new Map();
/** The preview of an address ({u, t, d, s, i}), or null when the page gives nothing; asked once per address. */
export function makePreview(u) {
  if (!cache.has(u)) cache.set(u, (async () => {
    const r = await api('ch.link', { url: u }).catch(() => null);
    if (!r?.ok || (!r.title && !r.descr)) return null;
    const [i, f] = await Promise.all([r.image ? bigPic(r.image) : undefined, r.icon ? smallIcon(r.icon) : undefined]);
    return cleanPreview({ u, t: r.title, d: r.descr, s: r.site, i, f }, u);
  })());
  if (cache.size > 40) cache.delete(cache.keys().next().value);
  return cache.get(u);
}

/** A preview of a message received, checked: its address must be one of the text. */
export function cleanPreview(p, text) {
  if (!p || typeof p !== 'object') return null;
  const u = String(p.u || '');
  if (!/^https?:\/\/\S{3,2000}$/.test(u)) return null;
  const inText = String(text || '').includes(u) || String(text || '').includes(u.replace(/^https:\/\//, ''));
  if (!inText) return null;
  const s = (x, n) => String(x || '').replace(/\s+/g, ' ').trim().slice(0, n);
  const i = typeof p.i === 'string' && p.i.length <= 100000 && /^data:image\/(jpeg|png|webp|gif|avif);base64,[A-Za-z0-9+/=]+$/.test(p.i) ? p.i : undefined;
  const f = typeof p.f === 'string' && p.f.length <= 16000 && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(p.f) ? p.f : undefined;
  const out = { u, t: s(p.t, 200), d: s(p.d, 300), s: s(p.s, 80), i, f };
  return out.t || out.d ? out : null;
}

/** The banner under a message (or above the box to write, with its ×: `onClose`). */
export function previewView(p, onClose) {
  let host = '';
  try { host = new URL(p.u).hostname.replace(/^www\./, ''); } catch { /* checked before */ }
  // the site: its icon (or a globe) and its name
  const site = h('small.lpsite', p.f ? h('img.lpfav', { src: p.f, alt: '' }) : icon('globe', { class: 'lpfav' }), h('span', p.s || host));
  const body = h('span.lpbody', site, p.t ? h('b.lptitle', p.t) : null, p.d ? h('span.lpdesc', p.d) : null);
  if (onClose) { // above the box to write: small, the picture as a thumbnail
    const pic = p.i ? h('img.lpimg', { src: p.i, alt: '' }) : null;
    return h('div.lp.lpdraft', pic, body, h('button.lpx', { type: 'button', title: t('lp_remove'), 'aria-label': t('lp_remove'), onclick: onClose }, icon('x')));
  }
  // under a message: the picture of the page large on top, when it has one
  return h('a.lp.lpcard' + (p.i ? '.lphas' : ''), { href: p.u, target: '_blank', rel: 'noopener noreferrer nofollow', title: p.u }, p.i ? h('img.lpbig', { src: p.i, alt: '', loading: 'lazy' }) : null, body);
}
