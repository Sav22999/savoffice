/** Accounts (the same of SavSchedules, SavDrive and every app of SavOffice: one account, one session for all): preferences, signing in, the first page, and the page for who is not an admin while the app is an experiment. SavDiary has no guests: the diary lives in the account. */
import { btn, dialog, drop, errText, h, icon, primary, put, segmented, toast, face, empty, K } from './ui.js';
import { getLang, locale, setLang, t } from './i18n.js';
import { S, api } from './store.js';
import { VERSION } from './version.js';
import { isOpen, lock, unlock } from './vault.js';
import { face as moodFace } from './art.js';
import { emotionColor, emotionName } from './model.js';

export const go = (x) => { if (location.hash === x) dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = x; };

// ------------------------------------------------------------------ preferences (kept in the account, or in this browser)

/** The settings of SavDiary: kept in the account (au.prefs), and a copy in this browser. */
export const prefs = () => { if (S.user && S.prefs) return S.prefs; try { return JSON.parse(localStorage.getItem('savdiary-prefs') || '{}'); } catch { return {}; } };
let sending = null, queued = null;
/** Saves the settings; quick changes in a row (a format, a quality…) leave as one request. */
export async function setPrefs(p) {
  const all = { ...prefs(), ...p };
  if (S.user) S.prefs = all;
  try { localStorage.setItem('savdiary-prefs', JSON.stringify(all)); } catch { /* private mode */ }
  applyTheme();
  if (!S.user) return;
  queued = all;
  if (sending) return sending;
  sending = (async () => { try { while (queued) { const x = queued; queued = null; await api('dy.prefs', { prefs: x }); } } finally { sending = null; } })();
  return sending;
}
export const applyTheme = () => window.Sav?.setMode(prefs().theme || 'auto');
export function setUser(u, csrf) {
  S.user = u;
  if (csrf) S.csrf = csrf;
  if (u) setLang(u.lang);
  applyTheme();
}

// ------------------------------------------------------------------ pieces of every page

export const brand = (to = '#/') => h('a.brand', { href: to }, h('img', { src: 'icons/favicon.svg', width: 38, height: 38, alt: '' }), h('span', 'Sav', h('b', 'Diary')));
/** Italian or English, kept in this browser and in the account. */
export function useLang(l) { setLang(l); if (S.user) { S.user.lang = l; api('auth.profile', { lang: l }).catch(() => {}); } dispatchEvent(new HashChangeEvent('hashchange')); }
/** The language of the footer: the SavComponents language choice, only the two languages of the app, with their own names. */
export const langSwitch = () => { const c = h('sav-language-choice', { 'sheet-on-mobile': true, include: 'it-IT en-GB', value: getLang() === 'it' ? 'it-IT' : 'en-GB', 'native-names': '', 'no-code': '', size: 'sm', 'aria-label': t('language'), class: 'langs' }); c.addEventListener('change', () => { const l = String(c.value || '').slice(0, 2); if (l && l !== getLang()) useLang(l); }); return c; };
/** The language in the bar of the first page: a button with the other language, as in SavDocuments. */
export const langButton = () => btn(h('span.lbl', getLang() === 'it' ? 'English' : 'Italiano'), { icon: 'languages', label: getLang() === 'it' ? 'English' : 'Italiano', class: 'langb', appearance: 'ghost', size: 'sm', onclick: () => useLang(getLang() === 'it' ? 'en' : 'it') });
export const credit = () => h('footer.credit', h('a', { href: 'privacy.html' }, 'Privacy'), h('a', { href: 'terms.html' }, t('terms_c')), h('a', { href: '../', rel: 'noopener' }, 'SavOffice'), h('a.sm-credit', { href: 'https://www.saveriomorelli.com', rel: 'noopener' }, (getLang() === 'it' ? 'Sviluppato da' : 'Developed by') + ' Saverio Morelli'), h('a.vlink', { href: '#/changelog', title: t('changelog') }, 'v' + VERSION), h('span.grow'), langSwitch());
// on phones the footer is not shown: its language, privacy, terms and version are in the menu of the account (assets/savoffice/savoffice.js)
window.SavOffice?.footer?.('SavDiary', credit, useLang);
/** SavOffice: the button with the apps of the suite (../../assets/savoffice/savoffice.js, loaded by index.php). */
export const appsButton = () => h('savoffice-apps', { current: 'savdiary' });
export function userMenu() {
  const u = S.user, av = face(u.name, null, 36);
  // the picture of SavAccount, once it has really loaded (a service disconnected there keeps the initials)
  if (u.picture) { const im = new Image(); im.onload = () => av.setAttribute('image', u.picture); im.src = u.picture; }
  av.setAttribute('button', '');
  return h('div.umenu', appsButton(), drop(av, [{ head: u.email }, ['settings', t('settings'), () => go('#/settings')], document.documentElement.dataset.installed ? null : ['keyboard', t('shortcuts'), () => showShortcuts()], '-', ['log-out', t('sign_out'), signOut]], { placement: 'bottom-end', label: u.name }));
}
/** The keys of the app, as in the other apps: in the menu of the account and with ⌘? / Ctrl+?. */
export function showShortcuts() {
  const row = ([keys, label]) => h('div.orow', h('div.orow-t', h('b', label)), h('div.orow-c', { style: 'gap:.3rem' }, keys.map((k) => h('sav-kbd', K(k)))));
  dialog({ title: t('shortcuts'), width: '28rem', body: [h('sav-card.ocard', { appearance: 'outlined' }, h('div.orows', [[['Alt+N'], t('k_new')], [['Mod+S'], t('k_save')], [['Alt+L'], t('k_lock')], [['Esc'], t('k_back')], [['Alt+←', 'Alt+→'], t('k_month')], [['Mod+F'], t('search')], [['Mod+?'], t('shortcuts')], [['Mod+J'], t('actions_search')]].map(row)))], actions: [{ label: t('close') }] });
}
// ⌘? / Ctrl+? opens them on every page of the app, also while writing (as ⌘J), never over a dialog
addEventListener('keydown', (e) => {
  if (e.defaultPrevented || !(e.metaKey || e.ctrlKey) || e.altKey || !(e.key === '?' || (e.shiftKey && e.code === 'Slash'))) return;
  if (document.querySelector('sav-dialog[open], sav-drawer[open]')) return;
  e.preventDefault();
  showShortcuts();
});
export async function signOut() {
  await api('auth.logout', {}).catch(() => {});
  lock();
  S.user = null; S.csrf = ''; S.prefs = null; S.raw = new Map(); S.items = new Map(); S.loaded = false;
  try { localStorage.removeItem('savdiary-prefs'); localStorage.removeItem('savdiary-used'); } catch { /* private mode */ }
  go('#/welcome');
}

/** The sections of the settings (options.js) for the search of actions: address, icon, name, the settings in it. */
const SETTINGS = [
  ['account', 'user', 'g_account', 'your_name password sign_in_ways @two_step @web_search sign_out'],
  ['diary', 'book-open', 'g_diary', 'g_fields week_start space reset_defaults'],
  ['security', 'lock-keyhole', 'g_security', 'autolock vault_pin vault_keys forget'],
  ['backup', 'archive', 'g_backup', 'bk_enc bk_md bk_json bk_import'],
  ['look', 'palette', 'look_app', 'theme language ~label'],
  ['data', 'database', 'your_data', 'export_data delete_account'],
];
const settingsPages = () => window.SavOffice?.settingsPages?.(SETTINGS, t) || [];

/**
 * The search of actions (⌘J or Ctrl+J, the same in every app of SavOffice: ../assets/savoffice/savoffice.js): what this
 * screen can do, as groups [label, [[icon, label, run or '#/address', shortcut, description]…]], then the pages of the app.
 */
export function commands(...groups) {
  const item = ([ic, label, to, shortcut, description]) => ({ icon: ic, label, shortcut, description, run: typeof to === 'function' ? to : () => { location.hash = to; } });
  const pages = S.user ? [['book-open', t('nav_diary'), '#/'], ['calendar-days', t('nav_calendar'), '#/calendar'], ['chart-line', t('nav_stats'), '#/stats'], ['star', t('nav_favs'), '#/favourites'], ['trash-2', t('nav_trash'), '#/trash'], ['settings', t('settings'), '#/settings'], ...settingsPages(), ['sparkles', t('changelog'), '#/changelog'], ['log-out', t('sign_out'), () => signOut()]]
    : [['', t('sign_in'), '#/signin'], ['', t('sign_up'), '#/signup'], ['sparkles', t('changelog'), '#/changelog']];
  window.SavOffice?.commands([...groups.filter(Boolean).map(([label, list]) => ({ label, items: typeof list === 'function' ? () => list().filter(Boolean).map(item) : list.filter(Boolean).map(item) })), { label: 'SavDiary', items: () => [S.user ? [isOpen() ? 'lock' : 'lock-open', t(isOpen() ? 'lock' : 'va_unlock'), () => (isOpen() ? lock() : unlock()), 'Alt+L'] : null, ...pages].filter(Boolean).map(item) }]);
}

// ------------------------------------------------------------------ signing in

export function signedIn(r) {
  setUser(r.user, r.csrf);
  const next = sessionStorage.getItem('savdiary-next');
  sessionStorage.removeItem('savdiary-next');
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

/**
 * The first page: a few pages of a diary that come one after the other, with their mood, their colour and their emotions
 * (made up: nobody's diary).
 */
const SAMPLES = [
  { d: 0, mood: 5, color: '#ffc53d', it: ['Il mare, finalmente', 'Primo bagno dell’anno con Giulia. Acqua gelida, ma ne valeva la pena.'], en: ['The sea, at last', 'First swim of the year with Giulia. Freezing water, but worth it.'], emo: ['joy', 'gratitude'], w: 'sun' },
  { d: 1, mood: 3, color: '#3ea7e0', it: ['Giornata lunga', 'Riunioni una dopo l’altra. La sera una passeggiata mi ha rimesso a posto.'], en: ['A long day', 'Meetings one after the other. A walk in the evening put me right.'], emo: ['stress', 'relief'], w: 'cloud' },
  { d: 2, mood: 4, color: '#30a46c', it: ['Corsa al parco', 'Otto chilometri senza fermarmi. Gambe stanche, testa leggera.'], en: ['A run in the park', 'Eight kilometres without stopping. Tired legs, light head.'], emo: ['pride', 'calm'], w: 'partly' },
  { d: 3, mood: 2, color: '#8e4ec6', it: ['Non ho dormito', 'Pensieri che girano. Domani provo a scrivere prima di andare a letto.'], en: ['I did not sleep', 'Thoughts going round. Tomorrow I will try writing before bed.'], emo: ['anxiety', 'worry'], w: 'rain' },
];
function stage() {
  const it = getLang() === 'it';
  const rows = SAMPLES.map((x, i) => {
    const d = new Date(); d.setDate(d.getDate() - x.d);
    return h('div.l-page', { style: `--i:${i};--day:${x.color}` },
      h('div.edate', h('b', String(d.getDate())), h('small', d.toLocaleDateString(locale(), { weekday: 'short' }))),
      h('div.ebody', h('div.ehead', moodFace(x.mood, 22, { label: false }), h('strong.etitle', x[it ? 'it' : 'en'][0])), h('p.etext', x[it ? 'it' : 'en'][1]),
        h('div.emos', x.emo.map((e) => h('span.emo', { style: `--c:${emotionColor(e)}` }, emotionName(e))))));
  });
  return h('div.l-stage', { 'aria-hidden': 'true' }, rows);
}
/**
 * The first page, as in the other apps of SavOffice: a bar with the language and "Sign in", the title with the two
 * buttons, a few pages of a diary, six features and how it works. Signing in and creating an account
 * have a page of their own (#/signin, #/signup).
 */
export function land(root, mode, note) {
  if (/^#\/(favourites|trash|settings|calendar|stats|page|new)\b/.test(location.hash)) sessionStorage.setItem('savdiary-next', location.hash);
  const top = (...right) => h('header.ltop', brand('#/welcome'), h('div.spacer'), langButton(), appsButton(), ...right);
  document.title = 'SavDiary';
  if (mode === 'signin' || mode === 'signup') {
    put(root, h('div.authp', top(), h('main.amain', h('div.stack.aw', note || null, authCard(mode))), credit()));
    return () => {};
  }
  const feat = (ic, k) => h('div.feat', icon(ic), h('h3', t(k)), h('p', t(k + '_t')));
  const step = (n, k) => h('li', h('span.num', String(n)), h('div', h('strong', t(k)), h('span.muted', t(k + '_t'))));
  put(root, h('div.landing', top(btn(t('sign_in'), { appearance: 'outline', href: '#/signin' })),
    h('main.lmain', h('section.hero', h('div.hero-t', h('a.kicker', { href: '#/signup' }, icon('lock-keyhole'), ' ', t('land_kicker')), h('h1', t('land_title')), h('p', t('land_text')), h('div.prow', primary(t('l_cta'), { size: 'lg', href: '#/signup' }), btn(t('sign_in'), { size: 'lg', appearance: 'ghost', href: '#/signin' })), h('small', t('l_small'))), stage()),
      h('section.feats', feat('lock-keyhole', 'ft_e2e'), feat('smile', 'ft_mood'), feat('person-standing', 'ft_body'), feat('calendar-days', 'ft_cal'), feat('chart-line', 'ft_stats'), feat('image', 'ft_photos')),
      h('section.how', h('h2', t('how_title')), h('ol.steps', step(1, 'how_1'), step(2, 'how_2'), step(3, 'how_3')))), credit()));
  return () => {};
}

// ------------------------------------------------------------------ the pages of the links of the emails

const centered = (root, ...kids) => put(root, h('div.wait', h('sav-card.auth', h('div.stack', kids))));
export const verify = (root, token) => centered(root, empty('mail', t('verify_title'), t('verify_text'), primary(t('verify_btn'), { onclick: async () => { signedIn(await api('auth.verify', { token })); } })));
export function reset(root, token) { const pw = h('sav-input', { label: t('new_password'), type: 'password', 'password-toggle': true, autocomplete: 'new-password', help: t('pw_hint') }); centered(root, h('h2', t('reset_title')), pw, primary(t('save'), { block: true, onclick: async () => { signedIn(await api('auth.reset', { token, password: pw.value })); } })); }
export const unverified = (root) => centered(root, empty('mail', t('unverified'), S.user.email, primary(t('resend'), { onclick: async () => { await api('auth.resend', { lang: getLang() }); toast(t('resent'), 'success'); } }), btn(t('sign_out'), { onclick: signOut })));

/** Only while EXPERIMENT_MASTERS_ONLY is on: the admins of SavOffice use it; who else signs in reads it here. */
export function adminOnly(root) {
  document.title = 'SavDiary';
  put(root, h('div.home.setp', h('header.htop', brand(), h('div.spacer'), userMenu()),
    h('div.wait', h('sav-card.auth.expcard', h('div.stack', empty('flask-conical', t('exp_title'), t('exp_text')),
      h('div.prow.center.wrap', primary(t('exp_back'), { icon: 'grip', href: '../' }), btn(t('sign_out'), { icon: 'log-out', onclick: signOut }))))), credit()));
}
