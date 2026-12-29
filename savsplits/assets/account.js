/** Accounts (the same of SavSchedules, SavCalendar, SavTasks…: one account, one session for all): preferences, signing in, the first page. */
import { btn, dialog, drop, empty, errText, face, h, icon, primary, put, segmented, toast } from './ui.js';
import { getLang, setLang, t } from './i18n.js';
import { S, api } from './store.js';
import { heroDeck } from './hero.js';
import { appsButton } from './office.js';
import { VERSION } from './version.js';

export const go = (x) => { if (location.hash === x) dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = x; };

// ------------------------------------------------------------------ preferences (kept in the account, or in this browser)

/** The settings of SavSplits: kept in the account (splits.prefs), and a copy in this browser for the first page. */
export const prefs = () => { if (S.user && S.prefs) return S.prefs; try { return JSON.parse(localStorage.getItem('savsplits-prefs') || '{}'); } catch { return {}; } };
export async function setPrefs(p) {
  const all = { ...prefs(), ...p };
  if (S.user) S.prefs = all;
  try { localStorage.setItem('savsplits-prefs', JSON.stringify(all)); } catch { /* private mode */ }
  applyTheme();
  if (S.user) await api('splits.prefs', { prefs: all });
}
export const applyTheme = () => window.Sav?.setMode(prefs().theme || 'auto');
export function setUser(u, csrf) {
  S.user = u;
  if (csrf) S.csrf = csrf;
  if (u) setLang(u.lang);
  applyTheme();
}

// ------------------------------------------------------------------ pieces of every page

export const brand = (to = '#/') => h('a.brand', { href: to }, h('img', { src: 'icons/favicon.svg', width: 38, height: 38, alt: '' }), h('span', 'Sav', h('b', 'Splits')));
/** Italian or English, kept in this browser and in the account. */
export function useLang(l) { setLang(l); if (S.user) { S.user.lang = l; api('auth.profile', { lang: l }).catch(() => {}); } dispatchEvent(new HashChangeEvent('hashchange')); }
/** The language of the footer: the SavComponents language choice, only the two languages of the app, with their own names. */
export const langSwitch = () => { const c = h('sav-language-choice', { 'sheet-on-mobile': true, include: 'it-IT en-GB', value: getLang() === 'it' ? 'it-IT' : 'en-GB', 'native-names': '', 'no-code': '', size: 'sm', 'aria-label': t('language'), class: 'langs' }); c.addEventListener('change', () => { const l = String(c.value || '').slice(0, 2); if (l && l !== getLang()) useLang(l); }); return c; };
/** The language in the bar of the first page: a button with the other language, as in SavDocuments. */
export const langButton = () => btn(h('span.lbl', getLang() === 'it' ? 'English' : 'Italiano'), { icon: 'languages', label: getLang() === 'it' ? 'English' : 'Italiano', class: 'langb', appearance: 'ghost', size: 'sm', onclick: () => useLang(getLang() === 'it' ? 'en' : 'it') });
export const credit = () => h('footer.credit', h('a', { href: 'privacy.html' }, 'Privacy'), h('a', { href: 'terms.html' }, t('terms_c')), h('a', { href: '../', rel: 'noopener' }, 'SavOffice'), h('a.sm-credit', { href: 'https://www.saveriomorelli.com', rel: 'noopener' }, (getLang() === 'it' ? 'Sviluppato da' : 'Developed by') + ' Saverio Morelli'), h('a.vlink', { href: '#/changelog', title: t('changelog') }, 'v' + VERSION), h('span.grow'), langSwitch());
// on phones the footer is not shown: its language, privacy, terms and version are in the menu of the account (assets/savoffice/savoffice.js)
window.SavOffice?.footer?.('SavSplits', credit, useLang);
export function userMenu() {
  const u = S.user, av = face(u.name, null, 36);
  // the picture of SavAccount, once it has really loaded (a service disconnected there keeps the initials)
  if (u.picture) { const im = new Image(); im.onload = () => av.setAttribute('image', u.picture); im.src = u.picture; }
  av.setAttribute('button', '');
  return h('div.umenu', appsButton(), drop(av, [{ head: u.email }, ['layout-grid', t('my_groups'), () => go('#/')], ['settings', t('settings'), () => go('#/settings')], document.documentElement.dataset.installed ? null : ['keyboard', t('shortcuts'), () => import('./group.js').then((m) => m.shortcutsDialog())], '-', ['log-out', t('sign_out'), signOut]], { placement: 'bottom-end', label: u.name }));
}
// ⌘? / Ctrl+? opens the keys on every page of the app, also while writing (as ⌘J), never over a dialog
addEventListener('keydown', (e) => {
  if (e.defaultPrevented || !(e.metaKey || e.ctrlKey) || e.altKey || !(e.key === '?' || (e.shiftKey && e.code === 'Slash'))) return;
  if (document.querySelector('sav-dialog[open], sav-drawer[open]')) return;
  e.preventDefault();
  import('./group.js').then((m) => m.shortcutsDialog());
});
export async function signOut() {
  await api('auth.logout', {}).catch(() => {});
  S.user = null; S.csrf = ''; S.groups = []; S.G = null; S.prefs = {}; S.ready = false;
  go('#/welcome');
}

/** The sections of the settings (options.js) for the search of actions: address, icon, name, the settings in it. */
const SETTINGS = [
  ['account', 'user', 'g_account', 'your_name password sign_in_ways @two_step @web_search sign_out'],
  ['groups', 'plus', 'g_groups', 'default_currency'],
  ['mail', 'mail', 'g_mail', 'mail_cm'],
  ['look', 'palette', 'look_app', 'theme language ~label'],
  ['data', 'database', 'your_data', 'export_data open_file delete_account'],
];
const settingsPages = () => window.SavOffice?.settingsPages?.(SETTINGS, t) || [];

/**
 * The search of actions (⌘J or Ctrl+J, the same in every app of SavOffice: ../assets/savoffice/savoffice.js): what this
 * screen can do, as groups [label, [[icon, label, run or '#/address', shortcut, description]…]], then the pages of the app.
 */
export function commands(...groups) {
  const item = ([icon, label, to, shortcut, description]) => ({ icon, label, shortcut, description, run: typeof to === 'function' ? to : () => { location.hash = to; } });
  const pages = S.user ? [['layout-grid', t('my_groups'), '#/'], ['settings', t('settings'), '#/settings'], ...settingsPages(), ['sparkles', t('changelog'), '#/changelog'], ['log-out', t('sign_out'), () => signOut()]]
    : [['log-in', t('sign_in'), '#/signin'], ['user-plus', t('sign_up'), '#/signup'], ['sparkles', t('changelog'), '#/changelog']];
  window.SavOffice?.commands([...groups.filter(Boolean).map(([label, list]) => ({ label, items: typeof list === 'function' ? () => list().filter(Boolean).map(item) : list.filter(Boolean).map(item) })), { label: 'SavSplits', items: pages.map(item) }]);
}

// ------------------------------------------------------------------ signing in

export function signedIn(r) {
  setUser(r.user, r.csrf);
  const next = sessionStorage.getItem('savsplits-next');
  sessionStorage.removeItem('savsplits-next');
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

const C = { gold: '#b7791f', green: '#0e8d24', red: '#c4362f', blue: '#1f56d1', violet: '#6a2cf0', teal: '#0b7a87', pink: '#c2307a' };
/** Small pages of a group for the fan of the first page: drawn, not real, the same in both themes. */
function pages() {
  const it = getLang() === 'it', eur = (n) => new Intl.NumberFormat(it ? 'it-IT' : 'en-GB', { style: 'currency', currency: 'EUR' }).format(n);
  const bar = (title, c = C.gold, ic = 'wallet') => h('div.lp-bar', h('i.lp-dot', { style: `background:${c}` }, icon(ic)), h('b', title));
  // the balances of a trip
  const person = (name, v, w) => h('div.lp-bal', h('span.lp-av', { style: `background:hsl(${[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 360} 45% 42%)` }, name[0]), h('b', name), h('div.lp-track', h('i', { class: v < 0 ? 'neg' : 'pos', style: `width:${w}%` })), h('em', { class: v < 0 ? 'neg' : 'pos' }, (v > 0 ? '+' : '') + eur(v)));
  const balances = h('div.lp', bar(t('p_trip'), C.blue, 'plane'), h('div.lp-sec', t('balances')), person('Anna', 106.65, 92), person('Bruno', -93.33, 80), person('Carla', -13.32, 14));
  // a few expenses
  const row = (c, title, who, n) => h('div.lp-exp', h('i.lp-cat', { style: `--c:${c}` }), h('div', h('b', title), h('small', who)), h('strong', eur(n)));
  const list = h('div.lp', bar(t('p_flat'), C.teal, 'house'), row(C.gold, t('p_rent'), t('p_paid_by', { n: 'Anna' }), 1200), row(C.green, t('p_shop'), t('p_paid_by', { n: 'Luca' }), 64.2), row(C.violet, t('p_bills'), t('p_paid_by', { n: 'Sara' }), 88.9), row(C.pink, t('p_dinner'), t('p_paid_by', { n: 'Luca' }), 42));
  // who pays whom
  const pay = (a, b, n) => h('div.lp-pay', h('span.lp-av.sm', a[0]), icon('arrow-right'), h('span.lp-av.sm.to', b[0]), h('b', eur(n)), h('i.lp-ok', icon('check')));
  const settle = h('div.lp.lp-settle', bar(t('p_settle'), C.green, 'hand-coins'), pay('Bruno', 'Anna', 93.33), pay('Carla', 'Anna', 13.32), h('small.lp-note', t('p_two_payments')));
  // a table of thousandths
  const share = (n, v) => h('div.lp-q', h('span', n), h('i', { style: `width:${v / 4}%` }), h('b', String(v)));
  const condo = h('div.lp', bar(t('p_condo'), '#4a5875', 'building'), h('div.lp-sec', t('p_thousandths')), share(it ? 'Interno 1' : 'Flat 1', 250), share(it ? 'Interno 2' : 'Flat 2', 350), share(it ? 'Interno 3' : 'Flat 3', 400), h('div.lp-tot', h('span', it ? 'Ascensore' : 'Lift'), h('b', eur(700))));
  // a bill of several items, written as it is read
  const sum = h('div.lp.lp-sum', h('div.lp-calc', h('small', t('amount')), h('code', it ? '12,50 + 8 + 3×2' : '12.50 + 8 + 3×2'), h('strong', '= ' + eur(26.5))), h('div.lp-chips', h('i', '÷ 3'), h('b', eur(8.84)), h('b', eur(8.83)), h('b', eur(8.83))));
  return [sum, condo, settle, list, balances];
}
/**
 * The first page, as in the other apps of SavOffice: a bar with the language and "Sign in", the title with the two
 * buttons, a fan of small pages that open up and come forward under the pointer, six features and how it works.
 * Signing in and creating an account have a page of their own (#/signin, #/signup).
 */
export function land(root, mode, note) {
  if (/^#\/(g|j|settings)\b/.test(location.hash)) sessionStorage.setItem('savsplits-next', location.hash);
  const top = (...right) => h('header.ltop', brand('#/welcome'), h('div.spacer'), langButton(), appsButton(), ...right);
  document.title = 'SavSplits';
  if (mode === 'signin' || mode === 'signup') {
    put(root, h('div.authp', top(), h('main.amain', h('div.stack.aw', note || null, authCard(mode))), credit()));
    return () => {};
  }
  const stage = h('div.l-stage', { 'aria-hidden': 'true' }), cards = pages().map((p, i) => h('div.l-card', { style: `--i:${i}` }, h('div.l-in', p)));
  // not pages: a small window of SavSplits at work (../assets/savoffice/savoffice.js), the fan of pages only if that script is missing
  const scene = window.SavOffice?.scene?.('splits');
  if (scene) stage.replaceChildren(scene); else stage.append(...cards);
  const feat = (ic, k) => h('div.feat', icon(ic), h('h3', t(k)), h('p', t(k + '_t')));
  const step = (n, k) => h('li', h('span.num', String(n)), h('div', h('strong', t(k)), h('span.muted', t(k + '_t'))));
  put(root, h('div.landing', top(btn(t('sign_in'), { appearance: 'outline', href: '#/signin' })),
    h('main.lmain', h('section.hero', h('div.hero-t', h('span.kicker', icon('grip'), ' ', t('land_kicker')), h('h1', t('land_title')), h('p', t('land_text')), h('div.prow', primary(t('l_cta'), { size: 'lg', href: '#/signup' }), btn(t('sign_in'), { size: 'lg', appearance: 'ghost', href: '#/signin' })), h('small', t('l_small'))), stage),
      h('section.feats', feat('split', 'ft_split'), feat('hand-coins', 'ft_settle'), feat('link', 'ft_link'), feat('globe', 'ft_cur'), feat('building', 'ft_condo'), feat('shield', 'ft_free')),
      h('section.how', h('h2', t('how_title')), h('ol.steps', step(1, 'how_1'), step(2, 'how_2'), step(3, 'how_3')))), credit()));
  return scene ? () => {} : heroDeck(stage, cards);
}
const centered = (root, ...kids) => put(root, h('div.wait', h('sav-card.auth', h('div.stack', kids))));
export const verify = (root, token) => centered(root, empty('mail', t('verify_title'), t('verify_text'), primary(t('verify_btn'), { onclick: async () => { signedIn(await api('auth.verify', { token })); } })));
export function reset(root, token) { const pw = h('sav-input', { label: t('new_password'), type: 'password', 'password-toggle': true, autocomplete: 'new-password', help: t('pw_hint') }); centered(root, h('h2', t('reset_title')), pw, primary(t('save'), { block: true, onclick: async () => { signedIn(await api('auth.reset', { token, password: pw.value })); } })); }
export const unverified = (root) => centered(root, empty('mail', t('unverified'), S.user.email, primary(t('resend'), { onclick: async () => { await api('auth.resend', { lang: getLang() }); toast(t('resent'), 'success'); } }), btn(t('sign_out'), { onclick: signOut })));
