/** Accounts (the same of SavSchedules, SavCalendar, SavTasks…: one account, one session for all): preferences, signing in, the first page. */
import { btn, dialog, drop, empty, errText, face, h, icon, primary, put, segmented, toast } from './ui.js';
import { getLang, setLang, t } from './i18n.js';
import { S, api } from './store.js';
import { heroDeck } from './hero.js';
import { appsButton } from './office.js';
import { VERSION } from './version.js';

export const go = (x) => { if (location.hash === x) dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = x; };

// ------------------------------------------------------------------ preferences (kept in the account, or in this browser)

/** The settings of SavTrackers: kept in the account (trk.prefs), and a copy in this browser for the first page. */
export const prefs = () => { if (S.user && S.prefs) return S.prefs; try { return JSON.parse(localStorage.getItem('savtrackers-prefs') || '{}'); } catch { return {}; } };
export async function setPrefs(p) {
  const all = { ...prefs(), ...p };
  if (S.user) S.prefs = all;
  try { localStorage.setItem('savtrackers-prefs', JSON.stringify(all)); } catch { /* private mode */ }
  applyTheme();
  if (S.user) await api('trk.prefs', { prefs: all });
}
export const applyTheme = () => window.Sav?.setMode(prefs().theme || 'auto');
export function setUser(u, csrf) {
  S.user = u;
  if (csrf) S.csrf = csrf;
  if (u) setLang(u.lang);
  applyTheme();
}

// ------------------------------------------------------------------ pieces of every page

export const brand = (to = '#/') => h('a.brand', { href: to }, h('img', { src: 'icons/favicon.svg', width: 38, height: 38, alt: '' }), h('span', 'Sav', h('b', 'Trackers')));
/** Italian or English, kept in this browser and in the account. */
export function useLang(l) { setLang(l); if (S.user) { S.user.lang = l; api('auth.profile', { lang: l }).catch(() => {}); } dispatchEvent(new HashChangeEvent('hashchange')); }
/** The language of the footer: the SavComponents language choice, only the two languages of the app, with their own names. */
export const langSwitch = () => { const c = h('sav-language-choice', { 'sheet-on-mobile': true, include: 'it-IT en-GB', value: getLang() === 'it' ? 'it-IT' : 'en-GB', 'native-names': '', 'no-code': '', size: 'sm', 'aria-label': t('language'), class: 'langs' }); c.addEventListener('change', () => { const l = String(c.value || '').slice(0, 2); if (l && l !== getLang()) useLang(l); }); return c; };
/** The language in the bar of the first page: a button with the other language, as in SavDocuments. */
export const langButton = () => btn(h('span.lbl', getLang() === 'it' ? 'English' : 'Italiano'), { icon: 'languages', label: getLang() === 'it' ? 'English' : 'Italiano', class: 'langb', appearance: 'ghost', size: 'sm', onclick: () => useLang(getLang() === 'it' ? 'en' : 'it') });
export const credit = () => h('footer.credit', h('a', { href: 'privacy.html' }, 'Privacy'), h('a', { href: 'terms.html' }, t('terms_c')), h('a', { href: '../', rel: 'noopener' }, 'SavOffice'), h('a.sm-credit', { href: 'https://www.saveriomorelli.com', rel: 'noopener' }, (getLang() === 'it' ? 'Sviluppato da' : 'Developed by') + ' Saverio Morelli'), h('a.vlink', { href: '#/changelog', title: t('changelog') }, 'v' + VERSION), h('span.grow'), langSwitch());
// on phones the footer is not shown: its language, privacy, terms and version are in the menu of the account (assets/savoffice/savoffice.js)
window.SavOffice?.footer?.('SavTrackers', credit, useLang);
export function userMenu() {
  const u = S.user, av = face(u.name, null, 36);
  // the picture of SavAccount, once it has really loaded (a service disconnected there keeps the initials)
  if (u.picture) { const im = new Image(); im.onload = () => av.setAttribute('image', u.picture); im.src = u.picture; }
  av.setAttribute('button', '');
  return h('div.umenu', appsButton(), drop(av, [{ head: u.email }, ['layout-grid', t('my_trackers'), () => go('#/')], ['settings', t('settings'), () => go('#/settings')], document.documentElement.dataset.installed ? null : ['keyboard', t('shortcuts'), () => shortcutsDialog()], '-', ['log-out', t('sign_out'), signOut]], { placement: 'bottom-end', label: u.name }));
}
/** The keys of the app. */
export function shortcutsDialog() {
  const K = (s) => s.replace('Mod', /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl');
  const rows = [['Mod+J', t('k_commands')], ['Alt+Shift+N', t('k_new')], ['/', t('k_search')], ['Mod+S', t('k_save')], ['Esc', t('k_close')], ['← →', t('k_steps')], ['Mod+?', t('shortcuts')]];
  dialog({ title: t('shortcuts'), width: '26rem', body: h('div.keys', rows.map(([k, l]) => h('div.krow', h('span', l), h('kbd', K(k))))), actions: [{ label: t('close'), primary: true }] });
}
// ⌘? / Ctrl+? opens the keys on every page of the app, never over a dialog
addEventListener('keydown', (e) => {
  if (e.defaultPrevented || !(e.metaKey || e.ctrlKey) || e.altKey || !(e.key === '?' || (e.shiftKey && e.code === 'Slash'))) return;
  if (document.querySelector('sav-dialog[open], sav-drawer[open]')) return;
  e.preventDefault();
  shortcutsDialog();
});
export async function signOut() {
  await api('auth.logout', {}).catch(() => {});
  S.user = null; S.csrf = ''; S.trackers = []; S.bin = []; S.T = null; S.prefs = {}; S.ready = false;
  go('#/welcome');
}

/** The sections of the settings (options.js) for the search of actions: address, icon, name, the settings in it. */
const SETTINGS = [
  ['account', 'user', 'g_account', 'your_name password sign_in_ways @two_step @web_search sign_out'],
  ['trackers', 'layout-grid', 'g_trackers', 'default_tpl osm'],
  ['office', 'grip', 'with_office', '=SavCalendar =SavDrive'],
  ['look', 'palette', 'look_app', 'theme language ~label'],
  ['data', 'database', 'your_data', 'export_data open_backup delete_account'],
];
const settingsPages = () => window.SavOffice?.settingsPages?.(SETTINGS, t) || [];

/**
 * The search of actions (⌘J or Ctrl+J, the same in every app of SavOffice: ../assets/savoffice/savoffice.js): what this
 * screen can do, as groups [label, [[icon, label, run or '#/address', shortcut, description]…]], then the pages of the app.
 */
export function commands(...groups) {
  const item = ([icon, label, to, shortcut, description]) => ({ icon, label, shortcut, description, run: typeof to === 'function' ? to : () => { location.hash = to; } });
  const pages = S.user ? [['layout-grid', t('my_trackers'), '#/'], ['settings', t('settings'), '#/settings'], ...settingsPages(), ['sparkles', t('changelog'), '#/changelog'], ['log-out', t('sign_out'), () => signOut()]]
    : [['log-in', t('sign_in'), '#/signin'], ['user-plus', t('sign_up'), '#/signup'], ['sparkles', t('changelog'), '#/changelog']];
  window.SavOffice?.commands([...groups.filter(Boolean).map(([label, list]) => ({ label, items: typeof list === 'function' ? () => list().filter(Boolean).map(item) : list.filter(Boolean).map(item) })), { label: 'SavTrackers', items: pages.map(item) }]);
}

// ------------------------------------------------------------------ signing in

export function signedIn(r) {
  setUser(r.user, r.csrf);
  const next = sessionStorage.getItem('savtrackers-next');
  sessionStorage.removeItem('savtrackers-next');
  go(next || '#/');
}
function authCard(mode) {
  const box = h('sav-card.auth'), inner = h('div.stack');
  box.append(inner);
  const draw = () => {
    const err = h('sav-alert', { variant: 'danger', hidden: true }), show = (e) => { err.textContent = errText(e); err.hidden = false; };
    const name = h('sav-input', { label: t('your_name'), maxlength: 80, autocomplete: 'name' }), email = h('sav-input', { label: t('email'), type: 'email', autocomplete: 'email', help: mode === 'signup' ? t('email_fixed') : null });
    const pw = h('sav-input', { label: t('password'), type: 'password', 'password-toggle': true, autocomplete: mode === 'signup' ? 'new-password' : 'current-password', help: mode === 'signup' ? t('pw_hint') : null });
    const terms = h('sav-checkbox', {}, t('accept') + ' ', h('a', { href: 'terms.html', target: '_blank' }, t('terms')), ` ${t('and_privacy')} `, h('a', { href: 'privacy.html', target: '_blank' }, t('privacy')));
    const submit = primary(t(mode === 'signup' ? 'sign_up' : 'sign_in'), { block: true });
    const run = async () => {
      if (submit.loading) return;
      submit.loading = true;
      err.hidden = true;
      try {
        if (mode === 'signup') { await api('auth.register', { name: name.value, email: email.value, password: pw.value, acceptTerms: terms.checked, lang: getLang() }); put(inner, empty('mail', t('check_email'), t('check_email_text'))); } else signedIn(await api('auth.login', { email: email.value, password: pw.value }));
      } catch (e) { show(e); } finally { submit.loading = false; }
    };
    submit.addEventListener('click', run);
    const form = h('div.form', mode === 'signup' ? name : null, email, pw, mode === 'signup' ? terms : null, err, submit);
    form.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.localName === 'sav-input') run(); });
    const sav = window.Identity?.button(S.config.savAccount) || null;
    put(inner, segmented(t('sign_in'), mode, [['signin', '=' + t('sign_in'), t('sign_in')], ['signup', '=' + t('sign_up'), t('sign_up')]], (v) => { mode = v; draw(); }, { class: 'wide' }), form,
      mode === 'signin' ? btn(t('forgot'), { size: 'sm', appearance: 'ghost', onclick: () => { forgot(); } }) : !S.config.mailReady && S.config.installed ? h('p.muted.small', t('mail_off')) : null,
      sav ? [h('sav-divider', t('or')), sav, h('p.muted.small.center', t('google_terms'))] : null);
  };
  draw();
  if (!S.config.installed) put(inner, empty('cloud-off', t(S.config.down ? 'err_network' : 'not_ready'), S.config.down ? '' : t('err_not_installed')));
  return box;
}
function forgot() {
  const email = h('sav-input', { label: t('email'), type: 'email', autofocus: !document.documentElement.dataset.installed });
  dialog({ title: t('forgot'), body: h('div.form', h('p.muted', t('forgot_text')), email), actions: [{ label: t('cancel') }, { label: t('send_link'), primary: true, run: async () => { await api('auth.forgot', { email: email.value, lang: getLang() }); toast(t('link_sent'), 'success'); } }] });
}

// ------------------------------------------------------------------ first page

/** Small pages of trackers for the fan of the first page: drawn, not real, the same in both themes. */
function pages() {
  const it = getLang() === 'it';
  const bar = (title, c, ic) => h('div.lp-bar', h('i.lp-dot', { style: `background:${c}` }, icon(ic)), h('b', title));
  const stars = (n) => h('span.lp-stars', '★'.repeat(n) + '☆'.repeat(5 - n));
  // a trip on the map, its days
  const trip = h('div.lp', bar(it ? 'Cammino di Santiago' : 'Camino de Santiago', '#2f6f4f', 'map'), h('div.lp-map', h('i', { style: 'left:18%;top:62%' }), h('i', { style: 'left:38%;top:48%' }), h('i', { style: 'left:58%;top:52%' }), h('i', { style: 'left:80%;top:30%' }), h('span.lp-line', { html: '<svg viewBox="0 0 100 60" preserveAspectRatio="none"><path d="M18 37 L38 29 L58 31 L80 18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="3 2"/></svg>' })),
    ...[['1', it ? 'Pamplona' : 'Pamplona', '24 km', 3], ['2', 'Logroño', '28 km', 4], ['3', 'Burgos', '31 km', 5]].map(([d, n, km, f]) => h('div.lp-day', h('span.lp-num', d), h('b', n), h('small', km), h('em', { class: 'lp-eff' }, '●'.repeat(f) + '○'.repeat(5 - f)))));
  // a recipe and its ingredients, scaled
  const ing = (q, n) => h('div.lp-ing', h('b', q), h('span', n));
  const recipe = h('div.lp', bar(it ? 'Tiramisù' : 'Tiramisu', '#a0522d', 'chef-hat'), h('div.lp-serv', h('span', '−'), h('b', it ? '6 porzioni' : '6 servings'), h('span', '+')), ing('500 g', 'mascarpone'), ing('6', it ? 'uova' : 'eggs'), ing('300 g', it ? 'savoiardi' : 'ladyfingers'), ing('150 g', it ? 'zucchero' : 'sugar'), h('div.lp-timer', icon('timer'), h('b', '12:00')));
  // series and their episodes
  const serie = (n, w, of, c) => h('div.lp-ser', h('div', h('b', n), h('small', `${w}/${of}`)), h('div.lp-track', h('i', { style: `width:${(w / of) * 100}%;background:${c}` })));
  const series = h('div.lp', bar(it ? 'Serie TV' : 'TV series', '#4338ca', 'tv'), serie('Dark', 26, 26, '#4338ca'), serie(it ? 'La casa' : 'The house', 14, 20, '#7e22ce'), serie('Lupin', 3, 10, '#0e7490'), serie('Fargo', 7, 41, '#b3261e'));
  // films as covers
  const film = (c, t, n) => h('div.lp-film', h('i', { style: `background:${c}` }), h('b', t), stars(n));
  const films = h('div.lp', bar('Film', '#b3261e', 'clapperboard'), h('div.lp-films', film('linear-gradient(135deg,#1d4e89,#5b4cf0)', 'Arrival', 5), film('linear-gradient(135deg,#a16207,#b3261e)', 'Dune', 4), film('linear-gradient(135deg,#0f6e56,#4d7c0f)', 'Totoro', 5), film('linear-gradient(135deg,#475569,#1c1c1c)', 'Heat', 4)));
  // the numbers of a year
  const num = (v, l) => h('div.lp-n', h('b', v), h('small', l));
  const stats = h('div.lp', bar(it ? 'Statistiche' : 'Statistics', '#a828a0', 'chart-column'), h('div.lp-nums', num('14', it ? 'paesi' : 'countries'), num('1.284', 'km'), num('62', it ? 'giorni' : 'days'), num('★ 4,6', it ? 'media' : 'average')), h('div.lp-bars', [30, 55, 42, 80, 64, 95, 50].map((v) => h('i', { style: `height:${v}%` }))));
  return [stats, films, series, recipe, trip];
}
/**
 * The first page, as in the other apps of SavOffice: a bar with the language and "Sign in", the title with the two
 * buttons, a fan of small pages that open up and come forward under the pointer, six features and how it works.
 */
export function land(root, mode, note) {
  if (/^#\/(t|settings)\b/.test(location.hash)) sessionStorage.setItem('savtrackers-next', location.hash);
  const top = (...right) => h('header.ltop', brand('#/welcome'), h('div.spacer'), langButton(), appsButton(), ...right);
  document.title = 'SavTrackers';
  if (mode === 'signin' || mode === 'signup') {
    put(root, h('div.authp', top(), h('main.amain', h('div.stack.aw', note || null, authCard(mode))), credit()));
    return () => {};
  }
  const stage = h('div.l-stage', { 'aria-hidden': 'true' }), cards = pages().map((p, i) => h('div.l-card', { style: `--i:${i}` }, h('div.l-in', p)));
  stage.append(...cards);
  const feat = (ic, k) => h('div.feat', icon(ic), h('h3', t(k)), h('p', t(k + '_t')));
  const step = (n, k) => h('li', h('span.num', String(n)), h('div', h('strong', t(k)), h('span.muted', t(k + '_t'))));
  put(root, h('div.landing', top(btn(t('sign_in'), { appearance: 'outline', href: '#/signin' })),
    h('main.lmain', h('section.hero', h('div.hero-t', h('span.kicker', icon('grip'), ' ', t('land_kicker')), h('h1', t('land_title')), h('p', t('land_text')), h('div.prow', primary(t('l_cta'), { size: 'lg', href: '#/signup' }), btn(t('sign_in'), { size: 'lg', appearance: 'ghost', href: '#/signin' })), h('small', t('l_small'))), stage),
      h('section.feats', feat('layout-template', 'ft_tpl'), feat('map', 'ft_map'), feat('chef-hat', 'ft_cook'), feat('tv', 'ft_series'), feat('chart-column', 'ft_stats'), feat('shield', 'ft_free')),
      h('section.how', h('h2', t('how_title')), h('ol.steps', step(1, 'how_1'), step(2, 'how_2'), step(3, 'how_3')))), credit()));
  return heroDeck(stage, cards);
}
const centered = (root, ...kids) => put(root, h('div.wait', h('sav-card.auth', h('div.stack', kids))));
export const verify = (root, token) => centered(root, empty('mail', t('verify_title'), t('verify_text'), primary(t('verify_btn'), { onclick: async () => { signedIn(await api('auth.verify', { token })); } })));
export function reset(root, token) { const pw = h('sav-input', { label: t('new_password'), type: 'password', 'password-toggle': true, autocomplete: 'new-password', help: t('pw_hint') }); centered(root, h('h2', t('reset_title')), pw, primary(t('save'), { block: true, onclick: async () => { signedIn(await api('auth.reset', { token, password: pw.value })); } })); }
export const unverified = (root) => centered(root, empty('mail', t('unverified'), S.user.email, primary(t('resend'), { onclick: async () => { await api('auth.resend', { lang: getLang() }); toast(t('resent'), 'success'); } }), btn(t('sign_out'), { onclick: signOut })));
