/*
 * The panel of the icon of SavOffice in the menu bar or tray (tray.js): the installed apps with a search, as the grid of
 * the SavOffice button in the apps; the uploads of SavDrive, SavPhotos and SavPdfs going on; the space of SavDrive; the updates ready;
 * Open SavOffice, Settings and Quit. What it shows is chosen in the settings of SavOffice (S.opts, see settings.js).
 */
const W = {
  it: { find: 'Cerca un’app…', none: 'Nessuna app installata: aprile da SavOffice.', nothing: 'Nessuna app trovata', show: 'Apri SavOffice', quit: 'Esci', left: 'Ancora {left} file su {n} · {pc}%', since: 'In corso da {t}', eta: 'ancora circa {t}', eta_wait: 'stima del tempo rimasto…',
    cloud: 'SavDrive', cloud_t: '{u} di {q} usati', cloud_unl: '{u} usati', cloud_full: 'Spazio quasi esaurito', upd1: '1 aggiornamento pronto', updn: '{n} aggiornamenti pronti', settings: 'Impostazioni' },
  en: { find: 'Find an app…', none: 'No app installed yet: get them in SavOffice.', nothing: 'No app found', show: 'Open SavOffice', quit: 'Quit', left: '{left} of {n} files left · {pc}%', since: 'Going for {t}', eta: 'about {t} left', eta_wait: 'working out the time left…',
    cloud: 'SavDrive', cloud_t: '{u} of {q} used', cloud_unl: '{u} used', cloud_full: 'Almost out of space', upd1: '1 update ready', updn: '{n} updates ready', settings: 'Settings' },
};
const ALL = { search: true, apps: true, cloud: false, uploads: true, updates: true };
let S = { lang: 'en', apps: [], uploads: [], opts: ALL, cloud: null, updates: 0, max: 600 }, query = '';
const O = () => ({ ...ALL, ...(S.opts || {}) });
const t = (k, v = {}) => (W[S.lang] || W.en)[k].replace(/\{(\w+)\}/g, (m, x) => v[x] ?? m);
function h(sel, attrs, ...kids) {
  const [tag, ...cls] = sel.split('.');
  const el = document.createElement(tag || 'div');
  if (cls.length) el.className = cls.join(' ');
  if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) el.append(k);
  return el;
}
/**
 * A length of time, short and rounded as an estimate should be (as ../../assets/savoffice/eta.js writes it): "45 s",
 * "3 min 20 s", "12 min", "1 h 05 min", "3 days 4 h". about: rounded a little more (a time still to go).
 */
function duration(sec, it, about) {
  let s = Math.max(0, Math.round(sec));
  if (about) s = s < 60 ? Math.max(5, Math.ceil(s / 5) * 5) : s < 600 ? Math.ceil(s / 10) * 10 : Math.ceil(s / 60) * 60;
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60), r = s % 60;
  if (m < 10) return r ? `${m} min ${r} s` : `${m} min`;
  if (m < 60) return `${m} min`;
  const hh = Math.floor(m / 60), mm = String(m % 60).padStart(2, '0');
  if (hh < 48) return `${hh} h ${mm} min`;
  const d = Math.floor(hh / 24);
  return `${d} ${it ? 'giorni' : 'days'} ${hh % 24} h`;
}
/** How long an upload has been going, and how long it still needs (estimated by its app: uploads.js), as of now. */
function timing(u) {
  const it = S.lang === 'it', now = Date.now(), parts = [t('since', { t: duration((now - u.since) / 1000, it) })];
  // the estimate was made at u.at: the time passed since then is taken off (never below a few seconds: it ends when it ends)
  parts.push(u.eta != null ? t('eta', { t: duration(Math.max(5, u.eta - (now - u.at) / 1000), it, true) }) : t('eta_wait'));
  return parts.join(' · ');
}
const iconOf = (slug) => h('img', { src: `../launcher/icons/${slug}.svg`, alt: '' });
// not among the icons built into SavComponents, and the panel may not fetch the others (connect-src 'none'): Lucide, here
window.Sav?.registerIcon?.('layout-grid', '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>');
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

const root = document.getElementById('root');
const search = h('sav-input', { type: 'search', placeholder: '', 'aria-label': 'Find', clearable: true });
search.addEventListener('input', () => { query = search.value || ''; drawGrid(); });
search.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { const first = list()[0]; if (first) window.savtray.open(first.slug); }
  if (e.key === 'Escape') { if (query) { search.value = ''; query = ''; drawGrid(); } else window.savtray.hide(); }
});
const grid = h('div.tgrid'), ups = h('div.tups'), extra = h('div.textra');
/** Sizes as in the Toolbox (launcher.js). */
function bytes(n) {
  const u = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0, v = +n || 0;
  while (v >= 1024 && i < u.length - 1) { v /= 1024; i++; }
  return `${v.toLocaleString(S.lang, { maximumFractionDigits: v < 10 && i ? 1 : 0 })} ${u[i]}`;
}
const list = () => S.apps.filter((a) => !query || norm(a.name + ' ' + a.short).includes(norm(query)));

function drawGrid() {
  const l = list();
  grid.replaceChildren(...(S.apps.length ? (l.length ? l.map((a) => h('button.tapp', { title: a.name, onclick: () => window.savtray.open(a.slug) }, iconOf(a.slug), h('span', a.short || a.name)))
    : [h('div.tnone', { style: 'grid-column:1/-1' }, t('nothing'))]) : [h('div.tnone', { style: 'grid-column:1/-1' }, t('none'))]));
  fit();
}
// the times move every second, between the states the tray sends (every 1.5 s, when something changed)
setInterval(() => { for (const el of ups.querySelectorAll('.ttime')) { const u = S.uploads.find((x) => x.slug === el.dataset.slug); if (u) el.textContent = timing(u); } }, 1000);
function drawUps() {
  drawExtra();
  if (!O().uploads) { ups.hidden = true; ups.replaceChildren(); fit(); return; }
  ups.replaceChildren(...S.uploads.map((u) => h('div.tup', { role: 'button', tabindex: '0', title: u.name, onclick: () => window.savtray.open(u.slug) },
    iconOf(u.slug), h('div', h('b', u.name), ' ', h('small', t('left', u))), h('sav-progress-bar', { value: u.pc, max: 100, 'aria-label': u.name }),
    u.since ? h('small.ttime', { 'data-slug': u.slug }, timing(u)) : null)));
  ups.hidden = !S.uploads.length;
  fit();
}
/** The space of SavDrive (always, or only when almost full) and the updates ready. */
function drawExtra() {
  const o = O(), c = S.cloud, full = !!c && !c.unlimited && c.quota > 0 && c.used / c.quota >= 0.95, rows = [];
  if (c && (o.cloud || full)) {
    rows.push(h('div.trow', { role: 'button', tabindex: '0', title: t('cloud'), onclick: () => window.savtray.open('savdrive') },
      iconOf('savdrive'), h('div', h('b', t('cloud')), ' ', h('small', c.unlimited ? t('cloud_unl', { u: bytes(c.used) }) : t('cloud_t', { u: bytes(c.used), q: bytes(c.quota) }))),
      c.unlimited ? null : h('sav-progress-bar', { value: Math.min(100, Math.round((c.used / (c.quota || 1)) * 100)), max: 100, variant: full ? 'danger' : 'primary', 'aria-label': t('cloud') }),
      full ? h('small.terr', t('cloud_full')) : null));
  }
  if (o.updates && S.updates > 0) {
    rows.push(h('div.trow.tupd', { role: 'button', tabindex: '0', onclick: () => window.savtray.show('updates') },
      h('span.tic', h('sav-icon', { name: 'refresh' })), h('b', S.updates === 1 ? t('upd1') : t('updn', { n: S.updates }))));
  }
  extra.replaceChildren(...rows);
  extra.hidden = !rows.length;
}
for (const el of [ups, extra]) el.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.getAttribute('role') === 'button') { e.preventDefault(); e.target.click(); } });
function draw() {
  document.documentElement.lang = S.lang;
  search.setAttribute('placeholder', t('find'));
  root.replaceChildren(...[
    h('div.thead', { role: 'img', 'aria-label': 'SavOffice' }, h('img.lg-light', { src: '../launcher/icons/savoffice-lockup.svg', alt: '' }), h('img.lg-dark', { src: '../launcher/icons/savoffice-lockup-dark.svg', alt: '' })),
    O().search && O().apps ? search : null, ups, extra, O().apps ? grid : null,
    h('div.tfoot', h('sav-button', { size: 'sm', appearance: 'ghost', icon: 'layout-grid', onclick: () => window.savtray.show() }, t('show')),
      h('span.tsp'),
      h('sav-button', { size: 'sm', appearance: 'ghost', icon: 'settings', title: t('settings'), 'aria-label': t('settings'), onclick: () => window.savtray.show('settings') }),
      h('sav-button', { size: 'sm', appearance: 'ghost', icon: 'log-out', onclick: () => window.savtray.quit() }, t('quit'))),
  ].filter(Boolean));
  drawUps(); drawGrid();
}
let fitting = 0;
/** The panel as tall as what it shows, up to S.max (the screen): beyond it the grid of the apps scrolls in the space left,
 * at least about two rows, and the bottom bar (Open SavOffice, Quit) stays inside the window. */
function fit() {
  cancelAnimationFrame(fitting);
  fitting = requestAnimationFrame(() => {
    const max = S.max || 600, inGrid = root.contains(grid);
    const rest = root.getBoundingClientRect().height - (inGrid ? grid.getBoundingClientRect().height : 0);
    const full = rest + (inGrid ? grid.scrollHeight : 0);
    const cap = inGrid && full > max ? Math.max(200, Math.floor(max - rest)) + 'px' : '';
    if (grid.style.maxHeight !== cap) grid.style.maxHeight = cap;
    window.savtray.size(Math.ceil(Math.min(full, Math.max(max, rest + (cap ? parseFloat(cap) : 0)))));
  });
}
new ResizeObserver(fit).observe(root);

if (navigator.userAgent.includes('Mac')) document.documentElement.classList.add('mac');
window.savtray.onState((s) => { const again = s.lang !== S.lang || JSON.stringify(s.opts) !== JSON.stringify(S.opts); S = s; if (again) draw(); else { drawUps(); drawGrid(); } });
window.savtray.onShown((s) => { S = s; query = ''; search.value = ''; draw(); setTimeout(() => search.focus(), 30); });
window.savtray.state().then((s) => { S = s; draw(); });
