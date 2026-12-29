/** Accounts (the same of SavSchedules, SavDrive and every app of SavOffice: one account, one session for all): preferences, signing in, the first page, and the page for who is not an admin while the app is an experiment. */
import { btn, dialog, drop, errText, h, icon, primary, put, segmented, toast, face, empty, K } from './ui.js';
import { getLang, setLang, t } from './i18n.js';
import { S, api } from './store.js';
import { VERSION } from './version.js';
import { sections } from './shell.js';

export const go = (x) => { if (location.hash === x) dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = x; };

// ------------------------------------------------------------------ preferences (kept in the account, or in this browser)

/** The settings of SavCompresser: kept in the account (cp.prefs), and a copy in this browser. */
export const prefs = () => { if (S.user && S.prefs) return S.prefs; try { return JSON.parse(localStorage.getItem('savcompresser-prefs') || '{}'); } catch { return {}; } };
let sending = null, queued = null;
/** Saves the settings; quick changes in a row (a format, a quality…) leave as one request. */
export async function setPrefs(p) {
  const all = { ...prefs(), ...p };
  if (S.user) S.prefs = all;
  try { localStorage.setItem('savcompresser-prefs', JSON.stringify(all)); } catch { /* private mode */ }
  applyTheme();
  if (!S.user) return;
  queued = all;
  if (sending) return sending;
  sending = (async () => { try { while (queued) { const x = queued; queued = null; await api('cp.prefs', { prefs: x }); } } finally { sending = null; } })();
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

export const brand = (to = '#/') => h('a.brand', { href: to }, h('img', { src: 'icons/favicon.svg', width: 38, height: 38, alt: '' }), h('span', 'Sav', h('b', 'Compresser')));
/** Italian or English, kept in this browser and in the account. */
export function useLang(l) { setLang(l); if (S.user) { S.user.lang = l; api('auth.profile', { lang: l }).catch(() => {}); } dispatchEvent(new HashChangeEvent('hashchange')); }
/** The language of the footer: the SavComponents language choice, only the two languages of the app, with their own names. */
export const langSwitch = () => { const c = h('sav-language-choice', { 'sheet-on-mobile': true, include: 'it-IT en-GB', value: getLang() === 'it' ? 'it-IT' : 'en-GB', 'native-names': '', 'no-code': '', size: 'sm', 'aria-label': t('language'), class: 'langs' }); c.addEventListener('change', () => { const l = String(c.value || '').slice(0, 2); if (l && l !== getLang()) useLang(l); }); return c; };
/** The language in the bar of the first page: a button with the other language, as in SavDocuments. */
export const langButton = () => btn(h('span.lbl', getLang() === 'it' ? 'English' : 'Italiano'), { icon: 'languages', label: getLang() === 'it' ? 'English' : 'Italiano', class: 'langb', appearance: 'ghost', size: 'sm', onclick: () => useLang(getLang() === 'it' ? 'en' : 'it') });
export const credit = () => h('footer.credit', h('a', { href: 'privacy.html' }, 'Privacy'), h('a', { href: 'terms.html' }, t('terms_c')), h('a', { href: '../', rel: 'noopener' }, 'SavOffice'), h('a.sm-credit', { href: 'https://www.saveriomorelli.com', rel: 'noopener' }, (getLang() === 'it' ? 'Sviluppato da' : 'Developed by') + ' Saverio Morelli'), h('a.vlink', { href: '#/changelog', title: t('changelog') }, 'v' + VERSION), h('span.grow'), langSwitch());
// on phones the footer is not shown: its language, privacy, terms and version are in the menu of the account (assets/savoffice/savoffice.js)
window.SavOffice?.footer?.('SavCompresser', credit, useLang);
/** SavOffice: the button with the apps of the suite (../../assets/savoffice/savoffice.js, loaded by index.php). */
export const appsButton = () => h('savoffice-apps', { current: 'savcompresser' });
export function userMenu() {
  const u = S.user, av = face(u.name, null, 36);
  // the picture of SavAccount, once it has really loaded (a service disconnected there keeps the initials)
  if (u.picture) { const im = new Image(); im.onload = () => av.setAttribute('image', u.picture); im.src = u.picture; }
  av.setAttribute('button', '');
  return h('div.umenu', appsButton(), drop(av, [{ head: u.email }, ['settings', t('settings'), () => go('#/settings')], ['keyboard', t('shortcuts'), () => showShortcuts()], '-', ['log-out', t('sign_out'), signOut]], { placement: 'bottom-end', label: u.name }));
}
/** The keys of the app, as in the other apps: in the menu of the account and with ⌘? / Ctrl+?. */
export function showShortcuts() {
  const row = ([keys, label]) => h('div.orow', h('div.orow-t', h('b', label)), h('div.orow-c', { style: 'gap:.3rem' }, keys.map((k) => h('sav-kbd', K(k)))));
  dialog({ title: t('shortcuts'), width: '28rem', body: [h('sav-card.ocard', { appearance: 'outlined' }, h('div.orows', [[['Mod+O'], t('k_open')], [['Mod+Enter'], t('k_compress')], [['Esc'], t('k_back')], [['Mod+F'], t('search')], [['Mod+?'], t('shortcuts')], [['Mod+J'], t('actions_search')]].map(row)))], actions: [{ label: t('close') }] });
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
  S.user = null; S.csrf = ''; S.prefs = null; S.queue = [];
  guestStop();
  try { localStorage.removeItem('savcompresser-prefs'); } catch { /* private mode */ }
  go('#/welcome');
}

/** The sections of the settings (options.js) for the search of actions: address, icon, name, the settings in it. */
const SETTINGS = [
  ['account', 'user', 'g_account', 'your_name password sign_in_ways @two_step @web_search sign_out'],
  ['compression', 'shrink', 'g_comp', 'level_default dest reset_defaults'],
  ['engine', 'cpu', 'g_engine', 'engine_video engine_licence'],
  ['office', 'grip', 'with_office', 'drive_folder'],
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
  const pages = S.user ? [...sections().map((d) => [d.icon, d.label, d.to]), ['settings', t('settings'), '#/settings'], ...settingsPages(), ['sparkles', t('changelog'), '#/changelog'], ['log-out', t('sign_out'), () => signOut()]]
    : [['', t('sign_in'), '#/signin'], ['', t('sign_up'), '#/signup'], guestAllowed() ? ['user', t('guest_try'), () => guestStart()] : null, ['sparkles', t('changelog'), '#/changelog']].filter(Boolean);
  window.SavOffice?.commands([...groups.filter(Boolean).map(([label, list]) => ({ label, items: typeof list === 'function' ? () => list().filter(Boolean).map(item) : list.filter(Boolean).map(item) })), { label: 'SavCompresser', items: pages.map(item) }]);
}

// ------------------------------------------------------------------ signing in

export function signedIn(r) {
  setUser(r.user, r.csrf);
  const next = sessionStorage.getItem('savcompresser-next');
  sessionStorage.removeItem('savcompresser-next');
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

/** The compressions of the first page: a file and its size, then the size it gets, one row after the other (the bar: what is left). */
const SAMPLES = [['PDF', 24.6, 3.1, 'file-type'], ['MP4', 480, 61, 'film'], ['JPG', 6.2, 1.4, 'image'], ['PNG', 2.8, 0.7, 'image'], ['WAV', 52, 4.7, 'audio-lines'], ['PPTX', 38, 9.5, 'file-text'], ['MOV', 920, 140, 'film'], ['DOCX', 12, 2.2, 'file-text']];
const mb = (n) => (n < 1 ? Math.round(n * 1000) + ' KB' : (n < 10 ? n.toFixed(1) : String(Math.round(n))) + ' MB').replace('.', getLang() === 'it' ? ',' : '.');
function stage() {
  const rows = SAMPLES.map(([f, a, b, ic], i) => h('div.l-conv', { style: `--i:${i};--left:${Math.max(6, Math.round((b / a) * 100))}%` }, h('span.l-ic', icon(ic)), h('span.l-tag', `${f} ${mb(a)}`), h('span.l-arrow', icon('arrow-right')), h('span.l-tag.to', mb(b)), h('span.l-bar', h('i'))));
  const box = h('div.l-stage', { 'aria-hidden': 'true' }, rows);
  // one row at a time «compresses»: its bar shrinks to what is left, then the next one
  let n = 0, timer = null;
  const step = () => { if (!box.isConnected) { clearInterval(timer); return; } rows.forEach((r, i) => r.classList.toggle('on', i === n % rows.length)); rows.forEach((r, i) => r.classList.toggle('done', i < n % rows.length)); n++; };
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) { step(); timer = setInterval(step, 1400); } else rows.forEach((r) => r.classList.add('done'));
  return box;
}
/**
 * The first page, as in the other apps of SavOffice: a bar with the language and "Sign in", the title with the two
 * buttons, compressions that run one after the other, six features and how it works. Signing in and creating an account
 * have a page of their own (#/signin, #/signup).
 */
export function land(root, mode, note) {
  if (/^#\/(history|settings)\b/.test(location.hash)) sessionStorage.setItem('savcompresser-next', location.hash);
  const top = (...right) => h('header.ltop', brand('#/welcome'), h('div.spacer'), langButton(), appsButton(), ...right);
  document.title = 'SavCompresser';
  if (mode === 'signin' || mode === 'signup') {
    put(root, h('div.authp', top(), h('main.amain', h('div.stack.aw', note || null, authCard(mode))), credit()));
    return () => {};
  }
  const feat = (ic, k) => h('div.feat', icon(ic), h('h3', t(k)), h('p', t(k + '_t')));
  const step = (n, k) => h('li', h('span.num', String(n)), h('div', h('strong', t(k)), h('span.muted', t(k + '_t'))));
  put(root, h('div.landing', top(btn(t('sign_in'), { appearance: 'outline', href: '#/signin' })),
    h('main.lmain', h('section.hero', h('div.hero-t', h('a.kicker', { href: '#/signup' }, icon('shrink'), ' ', t('land_kicker')), h('h1', t('land_title')), h('p', t('land_text')), h('div.prow', primary(t('l_cta'), { size: 'lg', href: '#/signup' }), btn(t('sign_in'), { size: 'lg', appearance: 'ghost', href: '#/signin' })), h('small', t('l_small'))), stage()),
      h('section.feats', feat('file-type', 'ft_pdf'), feat('image', 'ft_images'), feat('film', 'ft_video'), feat('audio-lines', 'ft_audio'), feat('file-text', 'ft_docs'), feat('shield', 'ft_private')),
      h('section.how', h('h2', t('how_title')), h('ol.steps', step(1, 'how_1'), step(2, 'how_2'), step(3, 'how_3')))), credit()));
  // without an account (SavOffice.guest): the compressor at once, the results downloaded, nothing kept
  if (guestAllowed()) root.querySelector('.hero-t')?.append(h('div.lguest', btn(t('guest_try'), { size: 'sm', appearance: 'outline', variant: 'neutral', icon: 'user', onclick: () => guestStart() }), h('small', t('guest_try_t'))));
  return () => {};
}

// ------------------------------------------------------------------ without an account (SavOffice.guest)

const UNLOCK = 'savcompresser-unlocked', GUEST = 'savcompresser-guest';
/**
 * Whether the compressor can be used without an account here: for everybody, unless EXPERIMENT_MASTERS_ONLY is turned on
 * again (then only on a device where an admin has used it, so the guest visit can be tried there and nobody else finds
 * it). A guest never reaches the server (the compressions run in the page), so this only keeps an experiment out of sight.
 */
export function guestAllowed() {
  if (S.config?.mastersOnly === false) return true;
  try { return localStorage.getItem(UNLOCK) === '1'; } catch { return false; }
}
/** An admin used the app on this device: the guest visit opens here too (see guestAllowed). */
export function unlockGuests() { try { localStorage.setItem(UNLOCK, '1'); } catch { /* private mode */ } }
/** The guest visit of this tab (it stays while the tab is open, a reload too). */
export const guestOn = () => { try { return !S.user && guestAllowed() && sessionStorage.getItem(GUEST) === '1'; } catch { return false; } };
export function guestStart(to = '#/') {
  try { sessionStorage.setItem(GUEST, '1'); } catch { /* private mode: this page only */ }
  S.guest = true;
  go(to);
}
export function guestStop() { try { sessionStorage.removeItem(GUEST); } catch { /* private mode */ } S.guest = false; window.SavOffice?.guest?.stop?.(); }
const centered = (root, ...kids) => put(root, h('div.wait', h('sav-card.auth', h('div.stack', kids))));
export const verify = (root, token) => centered(root, empty('mail', t('verify_title'), t('verify_text'), primary(t('verify_btn'), { onclick: async () => { signedIn(await api('auth.verify', { token })); } })));
export function reset(root, token) { const pw = h('sav-input', { label: t('new_password'), type: 'password', 'password-toggle': true, autocomplete: 'new-password', help: t('pw_hint') }); centered(root, h('h2', t('reset_title')), pw, primary(t('save'), { block: true, onclick: async () => { signedIn(await api('auth.reset', { token, password: pw.value })); } })); }
export const unverified = (root) => centered(root, empty('mail', t('unverified'), S.user.email, primary(t('resend'), { onclick: async () => { await api('auth.resend', { lang: getLang() }); toast(t('resent'), 'success'); } }), btn(t('sign_out'), { onclick: signOut })));

/** Only while EXPERIMENT_MASTERS_ONLY is on: the admins of SavOffice use it; who else signs in reads it here. */
export function adminOnly(root) {
  document.title = 'SavCompresser';
  put(root, h('div.home.setp', h('header.htop', brand(), h('div.spacer'), userMenu()),
    h('div.wait', h('sav-card.auth.expcard', h('div.stack', empty('flask-conical', t('exp_title'), t('exp_text')),
      h('div.prow.center.wrap', primary(t('exp_back'), { icon: 'grip', href: '../' }), btn(t('sign_out'), { icon: 'log-out', onclick: signOut }))))), credit()));
}
