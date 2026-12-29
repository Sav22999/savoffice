/** Accounts (the same of SavSchedules, SavDrive and every app of SavOffice: one account, one session for all): signing in, the first page, and the page for who may not use it while it is kept to the admins (EXPERIMENT_MASTERS_ONLY). SavChats has no guests: everything lives in the account, encrypted. */
import { btn, dialog, drop, errText, h, icon, primary, put, segmented, toast, face, empty, K } from './ui.js';
import { getLang, setLang, t } from './i18n.js';
import { S, api } from './store.js';
import { VERSION } from './version.js';
import { isOpen, lock } from './vault.js';
import { look, emojiLook } from './data.js';

export const go = (x) => { if (location.hash === x) dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = x; };

export const applyTheme = () => { window.Sav?.setMode((S.prefs?.theme) || look().theme || 'auto'); emojiLook(S.prefs?.emoji || look().emoji); };
export function setUser(u, csrf) {
  S.user = u;
  if (csrf) S.csrf = csrf;
  if (u) setLang(u.lang);
  applyTheme();
}

// ------------------------------------------------------------------ pieces of every page

export const brand = (to = '#/') => h('a.brand', { href: to }, h('img', { src: 'icons/favicon.svg', width: 38, height: 38, alt: '' }), h('span', 'Sav', h('b', 'Chats')));
/** Italian or English, kept in this browser and in the account. */
export function useLang(l) { setLang(l); if (S.user) { S.user.lang = l; api('auth.profile', { lang: l }).catch(() => {}); } dispatchEvent(new HashChangeEvent('hashchange')); }
/** The language of the footer: the SavComponents language choice, only the two languages of the app, with their own names. */
export const langSwitch = () => { const c = h('sav-language-choice', { 'sheet-on-mobile': true, include: 'it-IT en-GB', value: getLang() === 'it' ? 'it-IT' : 'en-GB', 'native-names': '', 'no-code': '', size: 'sm', 'aria-label': t('language'), class: 'langs' }); c.addEventListener('change', () => { const l = String(c.value || '').slice(0, 2); if (l && l !== getLang()) useLang(l); }); return c; };
/** The language in the bar of the first page: a button with the other language, as in SavDocuments. */
export const langButton = () => btn(h('span.lbl', getLang() === 'it' ? 'English' : 'Italiano'), { icon: 'languages', label: getLang() === 'it' ? 'English' : 'Italiano', class: 'langb', appearance: 'ghost', size: 'sm', onclick: () => useLang(getLang() === 'it' ? 'en' : 'it') });
export const credit = () => h('footer.credit', h('a', { href: 'privacy.html' }, 'Privacy'), h('a', { href: 'terms.html' }, t('terms_c')), h('a', { href: '../', rel: 'noopener' }, 'SavOffice'), h('a.sm-credit', { href: 'https://www.saveriomorelli.com', rel: 'noopener' }, (getLang() === 'it' ? 'Sviluppato da' : 'Developed by') + ' Saverio Morelli'), h('a.vlink', { href: '#/changelog', title: t('changelog') }, 'v' + VERSION), h('span.grow'), langSwitch());
// on phones the footer is not shown: its language, privacy, terms and version are in the menu of the account (assets/savoffice/savoffice.js)
window.SavOffice?.footer?.('SavChats', credit, useLang);
/** SavOffice: the button with the apps of the suite (../../assets/savoffice/savoffice.js, loaded by index.php). */
export const appsButton = () => h('savoffice-apps', { current: 'savchats' });
export function userMenu() {
  const u = S.user, av = face(u.name, null, 36);
  // the picture of SavAccount, once it has really loaded (a service disconnected there keeps the initials)
  if (u.picture) { const im = new Image(); im.onload = () => av.setAttribute('image', u.picture); im.src = u.picture; }
  av.setAttribute('button', '');
  return h('div.umenu', appsButton(), drop(av, () => [{ head: u.email }, ['qr-code', t('my_id'), () => import('./contacts.js').then((m) => m.myProfile())], ['settings', t('settings'), () => go('#/settings')], document.documentElement.dataset.installed ? null : ['keyboard', t('shortcuts'), () => showShortcuts()], isOpen() ? ['lock', t('lock'), () => lock()] : null, '-', ['log-out', t('sign_out'), signOut]], { placement: 'bottom-end', label: u.name }));
}
/** The keys of the app, as in the other apps: in the menu of the account and with ⌘? / Ctrl+?. */
export function showShortcuts() {
  const row = ([keys, label]) => h('div.orow', h('div.orow-t', h('b', label)), h('div.orow-c', { style: 'gap:.3rem' }, keys.map((k) => h('sav-kbd', K(k)))));
  dialog({ title: t('shortcuts'), width: '28rem', body: [h('sav-card.ocard', { appearance: 'outlined' }, h('div.orows', [[['Alt+N'], t('k_new')], [['Alt+K'], t('k_contacts')], [['Alt+L'], t('k_lock')], [['Enter'], t('k_send')], [['Shift+Enter'], t('k_line')], [['↑'], t('k_edit_last')], [['Esc'], t('k_back')], [['Mod+F'], t('k_find')], [['Mod+?'], t('shortcuts')], [['Mod+J'], t('actions_search')]].map(row)))], actions: [{ label: t('close') }] });
}
// ⌘? / Ctrl+? opens them on every page of the app, also while writing (as ⌘J), never over a dialog
addEventListener('keydown', (e) => {
  if (e.defaultPrevented || !(e.metaKey || e.ctrlKey) || e.altKey || !(e.key === '?' || (e.shiftKey && e.code === 'Slash'))) return;
  if (document.querySelector('sav-dialog[open], sav-drawer[open]')) return;
  e.preventDefault();
  showShortcuts();
});
export async function signOut() {
  const { flush } = await import('./data.js');
  await flush().catch(() => {});
  await api('auth.logout', {}).catch(() => {});
  lock();
  S.user = null; S.csrf = ''; S.prefs = {}; S.raw = new Map(); S.loaded = false; S.me = null; S.setup = false;
  try { localStorage.removeItem('savchats-look'); } catch { /* private mode */ }
  go('#/welcome');
}

/** The sections of the settings (options.js) for the search of actions: address, icon, name, the settings in it. */
const SETTINGS = [
  ['account', 'user', 'g_account', 'your_name password sign_in_ways @two_step @web_search sign_out'],
  ['messages', 'message-square-text', 'g_messages', 'tick_sent show_time seconds show_date date_sep bubble_color theirs_color wall show_names show_avatars use_contacts big_emoji linkify link_preview osm_maps reset_look'],
  ['chats', 'messages-square', 'g_chats', 'enter_sends list_preview files_space'],
  ['privacy', 'eye-off', 'g_privacy', 'share_name nick my_pres send_delivered send_read send_typing show_typing blocked_list'],
  ['notify', 'bell', 'g_notify', 'notify notify_text sound'],
  ['security', 'lock-keyhole', 'g_security', 'autolock my_id fingerprint vault_pin vault_keys forget'],
  ['look', 'palette', 'look_app', 'theme language ~label'],
  ['data', 'database', 'your_data', 'export_all import_title export_data delete_account'],
];
const settingsPages = () => window.SavOffice?.settingsPages?.(SETTINGS, t) || [];

/**
 * The search of actions (⌘J or Ctrl+J, the same in every app of SavOffice: ../assets/savoffice/savoffice.js): what this
 * screen can do, as groups [label, [[icon, label, run or '#/address', shortcut, description]…]], then the pages of the app.
 */
export function commands(...groups) {
  const item = ([ic, label, to, shortcut, description]) => ({ icon: ic, label, shortcut, description, run: typeof to === 'function' ? to : () => { location.hash = to; } });
  const pages = S.user ? [['message-circle', t('nav_chats'), '#/'], ['archive', t('nav_archived'), '#/archived'], ['contact', t('nav_contacts'), '#/contacts', 'Alt+K'], ['trash', t('trash'), '#/trash'], ['qr-code', t('my_id'), () => import('./contacts.js').then((m) => m.myProfile())], ['settings', t('settings'), '#/settings'], ...settingsPages(), ['sparkles', t('changelog'), '#/changelog'], ['log-out', t('sign_out'), () => signOut()]]
    : [['', t('sign_in'), '#/signin'], ['', t('sign_up'), '#/signup'], ['sparkles', t('changelog'), '#/changelog']];
  window.SavOffice?.commands([...groups.filter(Boolean).map(([label, list]) => ({ label, items: typeof list === 'function' ? () => list().filter(Boolean).map(item) : list.filter(Boolean).map(item) })), { label: 'SavChats', items: pages.map(item) }]);
}

// ------------------------------------------------------------------ signing in

export function signedIn(r) {
  setUser(r.user, r.csrf);
  const next = sessionStorage.getItem('savchats-next');
  sessionStorage.removeItem('savchats-next');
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

/** The first page: a short conversation that writes itself, as it looks in the app (made up: nobody behind it). */
function stage() {
  const lines = t('l_demo').split('|');
  // a small window of SavChats, as the opening picture of the other apps (SavOffice.scene): its bar, then the chat
  const box = h('div.l-stage', { 'aria-hidden': 'true' }), win = h('div.l-win');
  const head = h('div.l-head', h('span.l-av', 'A'), h('div', h('b', 'Anna'), h('small', h('sav-icon', { name: 'shield-check' }), ' ', t('l_verified'))));
  const list = h('div.l-msgs');
  win.append(h('div.l-bar', h('i'), h('i'), h('i'), h('span', 'SavChats')), head, list);
  box.append(win);
  let i = 0, timer = 0;
  const add = () => {
    clearTimeout(timer);
    if (!box.isConnected) return;
    if (i >= lines.length) { i = 0; list.replaceChildren(); }
    const mine = i % 2 === 1, txt = lines[i];
    const time = new Date(Date.now() - (lines.length - i) * 60000).toLocaleTimeString(getLang() === 'it' ? 'it-IT' : 'en-GB', { hour: '2-digit', minute: '2-digit' });
    const el = h('div.l-msg' + (mine ? '.me' : ''), h('span', txt), h('small', time, mine ? h('span.l-ticks', { html: '<svg viewBox="0 0 24 16" width="18" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M1.5 8.5l4 4L14 4"/><path d="M10 12.5l.6.6L19 4"/></svg>' }) : null));
    list.querySelector('.l-dots')?.remove();
    list.append(el);
    i++;
    // the other person writes: three dots before their answer
    if (i < lines.length && i % 2 === 0) timer = setTimeout(() => { if (!box.isConnected) return; list.append(h('div.l-msg.l-dots', h('span.tdots', h('i'), h('i'), h('i')))); timer = setTimeout(add, 1300); }, 500);
    else timer = setTimeout(add, i >= lines.length ? 4200 : 1700);
  };
  // started once the window is on the page (add() stops when it is not: the page changed), all at once for less motion
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  requestAnimationFrame(() => { if (!box.isConnected) return; add(); if (still) { clearTimeout(timer); for (let k = 1; k < lines.length; k++) add(); clearTimeout(timer); } });
  return box;
}
/**
 * The first page, as in the other apps of SavOffice: a bar with the language and "Sign in", the title with the two buttons,
 * a conversation that writes itself, six features and how it works. Signing in and creating an account have a page of
 * their own (#/signin, #/signup).
 */
export function land(root, mode, note) {
  if (/^#\/(c|add|contacts|archived|settings)\b/.test(location.hash)) sessionStorage.setItem('savchats-next', location.hash);
  const top = (...right) => h('header.ltop', brand('#/welcome'), h('div.spacer'), langButton(), appsButton(), ...right);
  document.title = 'SavChats';
  if (mode === 'signin' || mode === 'signup') {
    put(root, h('div.authp', top(), h('main.amain', h('div.stack.aw', note || null, authCard(mode))), credit()));
    return () => {};
  }
  const feat = (ic, k) => h('div.feat', icon(ic), h('h3', t(k)), h('p', t(k + '_t')));
  const step = (n, k) => h('li', h('span.num', String(n)), h('div', h('strong', t(k)), h('span.muted', t(k + '_t'))));
  put(root, h('div.landing', top(btn(t('sign_in'), { appearance: 'outline', href: '#/signin' })),
    h('main.lmain', h('section.hero', h('div.hero-t', h('span.kicker', icon('grip'), ' ', t('land_kicker')), h('h1', t('land_title')), h('p', t('land_text')), h('div.prow', primary(t('l_cta'), { size: 'lg', href: '#/signup' }), btn(t('sign_in'), { size: 'lg', appearance: 'ghost', href: '#/signin' })), h('small', t('l_small'))), stage()),
      h('section.feats', feat('lock-keyhole', 'ft_e2e'), feat('fingerprint-pattern', 'ft_id'), feat('badge-check', 'ft_verify'), feat('sliders-horizontal', 'ft_custom'), feat('users', 'ft_groups'), feat('heart-handshake', 'ft_free')),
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
  document.title = 'SavChats';
  put(root, h('div.home.setp', h('header.htop', brand(), h('div.spacer'), userMenu()),
    h('div.wait', h('sav-card.auth.expcard', h('div.stack', empty('lock', t('exp_title'), t('exp_text')),
      h('div.prow.center.wrap', primary(t('exp_back'), { icon: 'grip', href: '../' }), btn(t('sign_out'), { icon: 'log-out', onclick: signOut }))))), credit()));
}
