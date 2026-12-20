/**
 * SavChats — the preview of a link: a banner under a message with the title, the description and the picture of the
 * first address it has (its Open Graph tags). Made while the message is written: the server reads the page (ch.link,
 * lib/links.php: the browser cannot), the picture is made small here, and the preview goes in the message, encrypted;
 * who gets it does not open the site. Settings › Messages › Link previews turns making and showing them on and off.
 */
import { h, icon } from './ui.js';
import { t } from './i18n.js';
import { api } from './store.js';
import { fitThumb } from './files.js';

const URL_ONE = /\b((?:https?:\/\/|www\.)[^\s<>"']+[^\s<>"'.,;:!?)\]])/i;
const MAX_IMG = 45000; // characters of the picture (a data: address) in the message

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
    const i = r.image ? await fitThumb(r.image, MAX_IMG).catch(() => undefined) : undefined;
    return cleanPreview({ u, t: r.title, d: r.descr, s: r.site, i }, u);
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
  const i = typeof p.i === 'string' && p.i.length <= 60000 && /^data:image\/(jpeg|png|webp|gif|avif);base64,[A-Za-z0-9+/=]+$/.test(p.i) ? p.i : undefined;
  const out = { u, t: s(p.t, 200), d: s(p.d, 300), s: s(p.s, 80), i };
  return out.t || out.d ? out : null;
}

/** The banner under a message (or above the box to write, with its ×: `onClose`). */
export function previewView(p, onClose) {
  let host = '';
  try { host = new URL(p.u).hostname.replace(/^www\./, ''); } catch { /* checked before */ }
  const body = h('span.lpbody', h('small.lpsite', p.s || host), p.t ? h('b.lptitle', p.t) : null, p.d ? h('span.lpdesc', p.d) : null);
  const pic = p.i ? h('img.lpimg', { src: p.i, alt: '', loading: 'lazy' }) : null;
  if (onClose) return h('div.lp.lpdraft', pic, body, h('button.lpx', { type: 'button', title: t('lp_remove'), 'aria-label': t('lp_remove'), onclick: onClose }, icon('x')));
  return h('a.lp', { href: p.u, target: '_blank', rel: 'noopener noreferrer nofollow', title: p.u }, pic, body);
}
