/**
 * The search of pictures and videos on the whole web, with the person's own keys of Brave Search and YouTube: the tabs
 * «Insert media» (media.js) adds next to what the app has of its own. The keys are put once in the settings of the account
 * (../../identity/websearch.js) and work in every app; the searches go through the server (../../identity/websearch.php).
 *
 *   webTabs('image' | 'video', { onFile: (file, from) => …, onLink: (video) => … }) → Promise<[{label, icon, node}]>
 *   webLine(kind): the line that says the search exists, for who has no key yet, or null
 *
 * A picture arrives as a file, as from the device, with from = {from: 'web', title, site, page}; a video as {kind:
 * 'youtube' | 'vimeo', vid, title, site, page}, since videos are shown from where they are and never copied.
 */
const IT = () => (document.documentElement.lang || navigator.language || 'en').startsWith('it');
const T = {
  q_image: ['Search pictures…', 'Cerca immagini…'], q_video: ['Search videos…', 'Cerca video…'], go: ['Search', 'Cerca'], more: ['Show more', 'Mostra altri'],
  none: ['Nothing found: try other words.', 'Nessun risultato: prova con altre parole.'],
  hint_image: ['Pictures of the whole web, found by Brave Search with your key.', 'Immagini di tutto il web, trovate da Brave Search con la tua chiave.'],
  hint_video: ['Videos of YouTube and Vimeo, found by Brave Search with your key.', 'Video di YouTube e Vimeo, trovati da Brave Search con la tua chiave.'],
  hint_youtube: ['Videos of YouTube, found with your key.', 'Video di YouTube, trovati con la tua chiave.'],
  rights: ['Results may be protected by copyright: before you publish them, check that you may use them.', 'I risultati possono essere protetti dal diritto d’autore: prima di pubblicarli controlla di poterli usare.'],
  free: ['Creative Commons only', 'Solo Creative Commons'], small: ['The site gave only a small picture: that one is in.', 'Il sito ha dato solo l’immagine piccola: è stata inserita quella.'],
  key: ['Your key', 'La tua chiave'], terms: ['YouTube Terms', 'Termini di YouTube'], privacy: ['Google Privacy Policy', 'Privacy di Google'],
  line_image: ['Need more pictures? ', 'Ti servono altre immagini? '], line_video: ['Need more videos? ', 'Ti servono altri video? '], line_go: ['Search the whole web with your own key', 'Cerca in tutto il web con una tua chiave'],
};
const NAMES = { brave: 'Brave Search', youtube: 'YouTube' }, CAN = { brave: ['image', 'video'], youtube: ['video'] };
const CSS = `.so-web-bar{display:flex;gap:.5rem;align-items:center;flex-wrap:wrap;margin-bottom:.6rem}.so-web-bar sav-input{flex:1 1 12rem;min-width:0}
.so-web .so-ph-i{aspect-ratio:4/3}.so-web-v .so-ph-i{aspect-ratio:16/9}.so-web .so-ph-grid{grid-template-columns:repeat(auto-fill,minmax(8.5rem,1fr));min-height:9rem}.so-web .so-ph-n{white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.so-web .so-ph-t{align-self:start}.so-web-s{font-size:.72rem;color:var(--sav-color-text-muted,#667);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.so-media .so-web-foot{color:var(--sav-color-text-muted,#667);font-size:.8rem;line-height:1.45;margin:.6rem 0 0}.so-web-foot a,.so-web-foot button,.so-web-line button{all:unset;cursor:pointer;color:var(--sav-color-primary,#36c);text-decoration:underline;text-underline-offset:.15em}
.so-web-foot a:focus-visible,.so-web-foot button:focus-visible,.so-web-line button:focus-visible{outline:2px solid var(--sav-color-primary,#36c);outline-offset:2px;border-radius:.2rem}.so-media .so-web-line{color:var(--sav-color-text-muted,#667);font-size:.85rem;margin:0}`;
const tx = (k) => T[k][IT() ? 1 : 0];
const el = (tag, attrs = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (v !== null && v !== undefined && v !== false) n.setAttribute(k, v === true ? '' : v); } n.append(...kids.flat().filter((x) => x !== null && x !== undefined && x !== false)); return n; };

let keys = null; // the answer of the account, asked once for each page
document.addEventListener('savoffice-search', (e) => { keys = Promise.resolve(e.detail); });
/** {brave: {hint}|null, youtube: …}, or null when it cannot be known (a guest, no connection). */
export const webKeys = () => (keys ||= window.Identity?.web ? window.Identity.web.call('auth.search').then((d) => d.keys).catch(() => { keys = null; return null; }) : Promise.resolve(null));

const nameOf = (title, mime) => (String(title || '').replace(/[\\/:*?"<>|\s]+/g, ' ').trim().slice(0, 80) || 'image') + '.' + ({ 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' }[mime] || 'jpg');

function panel(service, kind, { onFile, onLink }) {
  const web = window.Identity.web;
  let run = 0, text = '', rest = [], next = null;
  const q = el('sav-input', { type: 'search', size: 'sm', clearable: '', enterkeyhint: 'search', placeholder: tx('q_' + kind), 'aria-label': tx('q_' + kind), autocomplete: 'off', maxlength: 100 });
  const go = el('sav-button', { size: 'sm', variant: 'primary', appearance: 'solid', icon: 'so-m-search' }, tx('go'));
  const free = service === 'youtube' ? el('sav-switch', { size: 'sm' }, tx('free')) : null;
  const grid = el('div', { class: 'so-ph-grid', 'aria-live': 'polite' });
  const msg = (s) => grid.replaceChildren(el('p', { class: 'so-ph-msg' }, s));
  const box = el('div', { class: 'so-web' + (kind === 'video' ? ' so-web-v' : '') }, el('div', { class: 'so-web-bar' }, q, go, free), grid,
    el('p', { class: 'so-web-foot' }, tx('rights') + ' ', service === 'youtube' ? [el('a', { href: 'https://www.youtube.com/t/terms', target: '_blank', rel: 'noopener noreferrer' }, tx('terms')), ' · ', el('a', { href: 'https://policies.google.com/privacy', target: '_blank', rel: 'noopener noreferrer' }, tx('privacy')), ' · '] : null,
      el('button', { type: 'button', onclick: () => window.Identity.webSearch() }, tx('key'))));
  msg(tx(service === 'youtube' ? 'hint_youtube' : 'hint_' + kind));

  const tile = (x) => {
    const img = x.thumb ? el('img', { src: web.url('auth.search.thumb') + '&x=' + encodeURIComponent(x.thumb), alt: '', loading: 'lazy', draggable: 'false' }) : null;
    const b = el('button', { type: 'button', class: 'so-ph-t', title: [x.title, x.site, x.w && x.h ? x.w + ' × ' + x.h : ''].filter(Boolean).join(' · '), 'aria-label': [x.title, x.site].filter(Boolean).join(' · ') || tx('q_' + kind) },
      el('span', { class: 'so-ph-i' }, img), x.time ? el('span', { class: 'so-web-time' }, x.time) : null, el('span', { class: 'so-ph-n' }, x.title), el('span', { class: 'so-web-s' }, x.site));
    img?.addEventListener('error', () => {
      if (kind !== 'image') return img.remove();
      b.remove(); // a picture that cannot be seen cannot be chosen
      if (!grid.querySelector('.so-ph-t')) { if (rest.length) draw(); else msg(tx('none')); }
    });
    b.addEventListener('click', async () => {
      if (b.classList.contains('busy')) return;
      b.classList.add('busy');
      try {
        if (kind === 'video') { await onLink({ kind: x.kind, vid: x.vid, title: x.title, site: x.site, page: x.page }); return; }
        const r = await fetch(web.url('auth.search.file'), { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ x: x.file }) });
        if (!r.ok) throw Object.assign(new Error('picture'), { code: (await r.json().catch(() => ({}))).error || 'server' });
        const blob = await r.blob();
        if (r.headers.get('X-Small')) window.Sav?.toast?.(tx('small'), { variant: 'neutral' });
        await onFile(new File([blob], nameOf(x.title, blob.type), { type: blob.type }), { from: 'web', title: x.title, site: x.site, page: x.page });
      } catch (e) { window.Sav?.toast?.(web.errText(e), { variant: 'danger' }); } finally { b.classList.remove('busy'); }
    });
    return b;
  };
  /** The pictures come all together: 30 are drawn at a time. */
  const draw = () => {
    grid.querySelector(':scope > sav-button')?.remove();
    grid.append(...rest.splice(0, 30).map(tile));
    if (rest.length || next) grid.append(el('sav-button', { size: 'sm', appearance: 'outline', variant: 'neutral', onclick: (e) => { if (rest.length) return draw(); e.currentTarget.loading = true; return load(run); } }, tx('more')));
  };
  async function load(mine) {
    try {
      const d = await web.call('auth.search.find&' + new URLSearchParams({ service, kind, q: text, ...(next ? { page: next } : {}), ...(free?.checked ? { free: 1 } : {}) }));
      if (mine !== run) return;
      const first = !next;
      rest = d.items; next = d.next;
      if (first) grid.replaceChildren();
      if (first && !rest.length) { next = null; return msg(tx('none')); }
      draw();
    } catch (e) {
      if (mine !== run) return;
      if (next) { grid.querySelector(':scope > sav-button')?.remove(); next = null; window.Sav?.toast?.(web.errText(e), { variant: 'danger' }); } else msg(web.errText(e));
    }
  }
  // each search counts on the person's plan: it starts when asked, never while writing
  const start = () => {
    const s = String(q.value || '').trim();
    if (s.length < 2) return q.focus();
    text = s; next = null; rest = [];
    grid.replaceChildren(el('p', { class: 'so-ph-msg' }, el('sav-spinner', {})));
    return load(++run);
  };
  q.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); start(); } });
  go.addEventListener('click', start);
  free?.addEventListener('change', () => { if (text) start(); });
  return box;
}

const style = () => { if (!document.getElementById('so-web-css')) document.head.append(Object.assign(document.createElement('style'), { id: 'so-web-css', textContent: CSS + '.so-web-time{position:absolute;inset:.3rem .3rem auto auto;background:rgba(0,0,0,.7);color:#fff;border-radius:.35rem;font-size:.7rem;padding:.05rem .3rem}' })); };

export async function webTabs(kind, o) {
  const have = await webKeys();
  if (!have || (kind === 'video' && !o.onLink)) return [];
  style();
  return Object.keys(CAN).filter((s) => have[s] && CAN[s].includes(kind)).map((s) => ({ label: NAMES[s], icon: s === 'youtube' ? 'so-m-film' : 'so-m-globe', node: () => panel(s, kind, o) }));
}

/** For who has an account and no key for this kind: one line that opens the settings of the keys. */
export async function webLine(kind) {
  const have = await webKeys();
  if (!have || Object.keys(CAN).some((s) => have[s] && CAN[s].includes(kind))) return null;
  style();
  return el('p', { class: 'so-web-line' }, tx('line_' + kind), el('button', { type: 'button', onclick: () => window.Identity.webSearch() }, tx('line_go')));
}
