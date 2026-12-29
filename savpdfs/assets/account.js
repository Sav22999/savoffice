/** Accounts (the same of SavSchedules, SavCalendar, SavDrive, SavReads and the other apps of SavOffice: one account, one session for all): preferences, signing in, the first page. */
import { btn, confirm, dialog, drop, errText, fail, h, icon, phone, primary, put, segmented, select, toast, toggle, face, empty, K } from './ui.js';
import { getLang, setLang, t } from './i18n.js';
import { S, api } from './store.js';
import { heroDeck } from './hero.js';
import { VERSION } from './version.js';
import { forgetAll } from './offline.js';
import { openDevice } from './files.js';

export const go = (x) => { if (location.hash === x) dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = x; };

// ------------------------------------------------------------------ preferences (kept in the account, or in this browser)

/** The settings of SavPdfs: kept in the account (pdf.prefs), and a copy in this browser (the viewer opens with them offline too). */
export const prefs = () => { if (S.user && S.prefs) return S.prefs; try { return JSON.parse(localStorage.getItem('savpdfs-prefs') || '{}'); } catch { return {}; } };
let sending = null, queued = null;
/** Saves the settings; quick changes in a row (a colour, a size…) leave as one request. */
export async function setPrefs(p) {
  const all = { ...prefs(), ...p };
  if (S.user) S.prefs = all;
  try { localStorage.setItem('savpdfs-prefs', JSON.stringify(all)); } catch { /* private mode */ }
  applyTheme();
  if (!S.user) return;
  queued = all;
  if (sending) return sending;
  sending = (async () => { try { while (queued) { const x = queued; queued = null; await api('pdf.prefs', { prefs: x }); } } finally { sending = null; } })();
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

export const brand = (to = '#/') => h('a.brand', { href: to }, h('img', { src: 'icons/favicon.svg', width: 38, height: 38, alt: '' }), h('span', 'Sav', h('b', 'Pdfs')));
/** Italian or English, kept in this browser and in the account. */
export function useLang(l) { setLang(l); if (S.user) { S.user.lang = l; api('auth.profile', { lang: l }).catch(() => {}); } dispatchEvent(new HashChangeEvent('hashchange')); }
/** The language of the footer: the SavComponents language choice, only the two languages of the app, with their own names. */
export const langSwitch = () => { const c = h('sav-language-choice', { 'sheet-on-mobile': true, include: 'it-IT en-GB', value: getLang() === 'it' ? 'it-IT' : 'en-GB', 'native-names': '', 'no-code': '', size: 'sm', 'aria-label': t('language'), class: 'langs' }); c.addEventListener('change', () => { const l = String(c.value || '').slice(0, 2); if (l && l !== getLang()) useLang(l); }); return c; };
/** The language in the bar of the first page: a button with the other language, as in SavDocuments. */
export const langButton = () => btn(h('span.lbl', getLang() === 'it' ? 'English' : 'Italiano'), { icon: 'languages', label: getLang() === 'it' ? 'English' : 'Italiano', class: 'langb', appearance: 'ghost', size: 'sm', onclick: () => useLang(getLang() === 'it' ? 'en' : 'it') });
export const credit = () => h('footer.credit', h('a', { href: 'privacy.html' }, 'Privacy'), h('a', { href: 'terms.html' }, t('terms_c')), h('a', { href: '../', rel: 'noopener' }, 'SavOffice'), h('a.sm-credit', { href: 'https://www.saveriomorelli.com', rel: 'noopener' }, (getLang() === 'it' ? 'Sviluppato da' : 'Developed by') + ' Saverio Morelli'), h('a.vlink', { href: '#/changelog', title: t('changelog') }, 'v' + VERSION), h('span.grow'), langSwitch());
// on phones the footer is not shown: its language, privacy, terms and version are in the menu of the account (assets/savoffice/savoffice.js)
window.SavOffice?.footer?.('SavPdfs', credit, useLang);
/** SavOffice: the button with the apps of the suite (../../assets/savoffice/savoffice.js, loaded by index.php). */
export const appsButton = () => h('savoffice-apps', { current: 'savpdfs' });
export function userMenu() {
  const u = S.user, av = face(u.name, null, 36);
  // the picture of SavAccount, once it has really loaded (a service disconnected there keeps the initials)
  if (u.picture) { const im = new Image(); im.onload = () => av.setAttribute('image', u.picture); im.src = u.picture; }
  av.setAttribute('button', '');
  return h('div.umenu', appsButton(), drop(av, [{ head: u.email }, ['settings', t('settings'), () => go('#/settings')], phone() ? null : ['keyboard', t('shortcuts'), () => showShortcuts()], '-', ['log-out', t('sign_out'), signOut]], { placement: 'bottom-end', label: u.name }));
}
/** The keys of the app, as in SavContacts: in the menu of the account and with ⌘? / Ctrl+?. */
export const showShortcuts = () => shortcutsDialog();
export function shortcutsDialog() {
  const row = ([keys, label]) => h('div.orow', h('div.orow-t', h('b', label)), h('div.orow-c', { style: 'gap:.3rem' }, keys.map((k) => h('sav-kbd', K(k)))));
  dialog({ title: t('shortcuts'), width: '28rem', body: [h('sav-card.ocard', { appearance: 'outlined' }, h('div.orows', [[['←', '→'], t('k_pages')], [['PgUp', 'PgDn'], t('k_pages')], [['Home', 'End'], t('k_ends')], [['+', '−'], t('k_zoom')], [['Mod+0'], t('k_fit')], [['Mod+F'], t('k_find')], [['Mod+P'], t('k_print')], [['F'], t('k_full')], [['Mod+Z', 'Mod+Shift+Z'], t('k_undo')], [['Esc'], t('k_back')], [['Mod+F'], t('search')], [['Mod+?'], t('shortcuts')], [['Mod+J'], t('actions_search')]].map(row)))], actions: [{ label: t('close') }] });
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
  S.user = null; S.csrf = ''; S.prefs = null; S.open = null;
  try { localStorage.removeItem('savpdfs-prefs'); } catch { /* private mode */ }
  await forgetAll(); // the PDFs kept on this device go too
  go('#/welcome');
}

/** The sections of the settings (options.js) for the search of actions: address, icon, name, the settings in it. */
const SETTINGS = [
  ['account', 'user', 'g_account', 'your_name password sign_in_ways @two_step @web_search sign_out'],
  ['viewer', 'book-open', 'g_viewer', 'zoom single_page full_screen auto_hide reset_defaults'],
  ['night', 'moon', 'g_night', 'dark_pages night_light warm_level'],
  ['files', 'hard-drive', 'g_files', 'auto_drive drive_folder'],
  ['look', 'palette', 'look_app', 'theme language ~label'],
  ['data', 'database', 'your_data', 'export_data delete_account'],
];
const settingsPages = () => window.SavOffice?.settingsPages?.(SETTINGS, t) || [];

/**
 * The search of actions (⌘J or Ctrl+J, the same in every app of SavOffice: ../assets/savoffice/savoffice.js): what this
 * screen can do, as groups [label, [[icon, label, run or '#/address', shortcut, description]…]], then the pages of the app.
 */
export function commands(...groups) {
  const item = ([icon, label, to, shortcut, description]) => ({ icon, label, shortcut, description, run: typeof to === 'function' ? to : () => { location.hash = to; } });
  const pages = S.user ? [['clock', t('nav_recent'), '#/'], ['star', t('nav_starred'), '#/starred'], ['bookmark', t('nav_bookmarks'), '#/bookmarks'], ['settings', t('settings'), '#/settings'], ...settingsPages(), ['sparkles', t('changelog'), '#/changelog'], ['log-out', t('sign_out'), () => signOut()]]
    : [['', t('sign_in'), '#/signin'], ['', t('sign_up'), '#/signup'], ['sparkles', t('changelog'), '#/changelog']];
  window.SavOffice?.commands([...groups.filter(Boolean).map(([label, list]) => ({ label, items: typeof list === 'function' ? () => list().filter(Boolean).map(item) : list.filter(Boolean).map(item) })), { label: 'SavPdfs', items: pages.map(item) }]);
}

// ------------------------------------------------------------------ signing in

export function signedIn(r) {
  setUser(r.user, r.csrf);
  const next = sessionStorage.getItem('savpdfs-next');
  sessionStorage.removeItem('savpdfs-next');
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

/** Small PDF pages for the fan of the first page: drawn, not real, the same in both themes. */
function pages() {
  const lines = (y, n, w = [150, 160, 120, 155, 140, 90], c = '#dad4d5') => w.slice(0, n).map((x, i) => `<rect x="22" y="${y + i * 12}" width="${x}" height="5" rx="2.5" fill="${c}"/>`).join('');
  const page = (inner) => h('div.lp-svg', { style: 'background:#fff', html: `<svg viewBox="0 0 200 260" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">${inner}</svg>` });
  // a report: a title, a chart and lines
  const a = page(`<rect x="22" y="24" width="120" height="12" rx="4" fill="#2b2324"/><rect x="22" y="44" width="80" height="6" rx="3" fill="#aaa1a2"/><rect x="22" y="66" width="156" height="78" rx="8" fill="#fceeed"/><rect x="38" y="112" width="16" height="22" rx="3" fill="#c12d00"/><rect x="62" y="96" width="16" height="38" rx="3" fill="#f85228"/><rect x="86" y="84" width="16" height="50" rx="3" fill="#c12d00"/><rect x="110" y="102" width="16" height="32" rx="3" fill="#ffd166"/><rect x="134" y="78" width="16" height="56" rx="3" fill="#c12d00"/>${lines(160, 6)}`);
  // a form being signed: fields, a highlight and a signature
  const b = page(`<rect x="22" y="24" width="96" height="11" rx="4" fill="#2b2324"/>${lines(48, 3)}<rect x="18" y="58" width="150" height="10" rx="3" fill="#ffd166" opacity=".6"/><rect x="22" y="96" width="156" height="22" rx="5" fill="none" stroke="#dad4d5" stroke-width="2"/><rect x="22" y="128" width="156" height="22" rx="5" fill="none" stroke="#dad4d5" stroke-width="2"/><path d="M30 214c14-22 22-26 26-10s8 14 18-6 16-10 20 2 14 4 26-8" fill="none" stroke="#1d4e89" stroke-width="3" stroke-linecap="round"/><rect x="22" y="226" width="110" height="2" fill="#aaa1a2"/>`);
  // a book: two columns of text and a drop cap
  const c = page(`<rect x="22" y="26" width="34" height="34" rx="6" fill="#c12d00"/>${lines(28, 3, [110, 104, 96]).replace(/x="22"/g, 'x="64"')}${lines(70, 12, [156, 150, 156, 140, 156, 152, 120, 156, 148, 156, 132, 90])}`);
  // a page with a photo and a caption
  const d = page(`<rect x="22" y="24" width="156" height="110" rx="8" fill="#bfe3f2"/><circle cx="146" cy="52" r="14" fill="#ffd166"/><path d="M22 134 80 74l40 38 26-20 32 42z" fill="#2f6b4f"/><rect x="22" y="146" width="100" height="6" rx="3" fill="#aaa1a2"/>${lines(170, 6)}`);
  // pages being put in order: thumbnails with numbers
  const e = page(`${[0, 1, 2, 3, 4, 5].map((i) => { const x = 22 + (i % 3) * 54, y = 26 + Math.floor(i / 3) * 96; return `<rect x="${x}" y="${y}" width="46" height="62" rx="5" fill="${i === 4 ? '#fceeed' : '#f3f1f2'}" stroke="${i === 4 ? '#c12d00' : '#e4dfe0'}" stroke-width="2"${i === 4 ? ` transform="rotate(-8 ${x + 23} ${y + 31})"` : ''}/><rect x="${x + 8}" y="${y + 10}" width="30" height="4" rx="2" fill="#d0c8c9"/><rect x="${x + 8}" y="${y + 18}" width="24" height="4" rx="2" fill="#d0c8c9"/><text x="${x + 23}" y="${y + 80}" font-family="Inter,sans-serif" font-size="11" font-weight="700" text-anchor="middle" fill="#6c6264">${i + 1}</text>`; }).join('')}`);
  return [a, b, c, d, e];
}
/**
 * The first page, as in SavDocuments, SavReads and SavPodcasts: a bar with the language and "Sign in", the title with
 * the two buttons, a fan of PDF pages that open up and come forward under the pointer, six features and how it works.
 * Signing in and creating an account have a page of their own (#/signin, #/signup).
 */
export function land(root, mode, note) {
  if (/^#\/(starred|bookmarks|v|settings)\b/.test(location.hash)) sessionStorage.setItem('savpdfs-next', location.hash);
  const top = (...right) => h('header.ltop', brand('#/welcome'), h('div.spacer'), langButton(), appsButton(), ...right);
  document.title = 'SavPdfs';
  if (mode === 'signin' || mode === 'signup') {
    put(root, h('div.authp', top(), h('main.amain', h('div.stack.aw', note || null, authCard(mode))), credit()));
    return () => {};
  }
  const stage = h('div.l-stage', { 'aria-hidden': 'true' }), cards = pages().map((p, i) => h('div.l-card', { style: `--i:${i}` }, h('div.l-in', p, h('div.l-read', h('span.l-time', ['1 / 12', '2 / 3', '48 / 320', '5 / 9', '6 / 6'][i]), h('span.l-bar', h('i', { style: `width:${[8, 66, 15, 55, 100][i]}%` }))))));
  stage.append(...cards);
  const feat = (ic, k) => h('div.feat', icon(ic), h('h3', t(k)), h('p', t(k + '_t')));
  const step = (n, k) => h('li', h('span.num', String(n)), h('div', h('strong', t(k)), h('span.muted', t(k + '_t'))));
  put(root, h('div.landing', top(btn(t('sign_in'), { appearance: 'outline', href: '#/signin' })),
    h('main.lmain', h('section.hero', h('div.hero-t', h('a.kicker', { href: '#/signup' }, icon('file-text'), ' ', t('land_kicker')), h('h1', t('land_title')), h('p', t('land_text')), h('div.prow', primary(t('l_cta'), { size: 'lg', href: '#/signup' }), btn(t('sign_in'), { size: 'lg', appearance: 'ghost', href: '#/signin' })), h('small', t('l_small')),
      // without an account (SavOffice.guest): a PDF of the device, read, changed and downloaded; the tools too
      h('div.lguest', btn(t('guest_try'), { size: 'sm', appearance: 'outline', variant: 'neutral', icon: 'user', onclick: () => guestStart() }), h('small', t('guest_try_t')))), stage),
      h('section.feats', feat('book-open', 'ft_read'), feat('search', 'ft_find'), feat('moon', 'ft_night'), feat('layers', 'ft_pages'), feat('signature', 'ft_write'), feat('shield', 'ft_private')),
      h('section.how', h('h2', t('how_title')), h('ol.steps', step(1, 'how_1'), step(2, 'how_2'), step(3, 'how_3')))), credit()));
  return heroDeck(stage, cards);
}
/** «Use it without an account»: a PDF of the device, or «All tools»; only for this visit (nothing is saved). */
export function guestStart() {
  dialog({ title: t('guest_title'), width: '30rem', body: [h('p', t('guest_text')), h('p.muted.small', t('guest_text2'))],
    actions: [{ label: t('cancel') }, { label: t('tl_title'), icon: 'wrench', run: () => { import('./tools.js').then(({ allTools }) => setTimeout(() => allTools(fail), 250)).catch(() => {}); } }, { label: t('guest_open'), icon: 'file-up', primary: true, run: () => { openDevice().catch(() => {}); } }] });
}
const centered = (root, ...kids) => put(root, h('div.wait', h('sav-card.auth', h('div.stack', kids))));
export const verify = (root, token) => centered(root, empty('mail', t('verify_title'), t('verify_text'), primary(t('verify_btn'), { onclick: async () => { signedIn(await api('auth.verify', { token })); } })));
export function reset(root, token) { const pw = h('sav-input', { label: t('new_password'), type: 'password', 'password-toggle': true, autocomplete: 'new-password', help: t('pw_hint') }); centered(root, h('h2', t('reset_title')), pw, primary(t('save'), { block: true, onclick: async () => { signedIn(await api('auth.reset', { token, password: pw.value })); } })); }
export const unverified = (root) => centered(root, empty('mail', t('unverified'), S.user.email, primary(t('resend'), { onclick: async () => { await api('auth.resend', { lang: getLang() }); toast(t('resent'), 'success'); } }), btn(t('sign_out'), { onclick: signOut })));

