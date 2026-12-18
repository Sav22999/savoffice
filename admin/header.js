/**
 * SavOffice admin portal: the head shared by its pages (index.php, users/, settings/, help/), drawn as in the apps of SavOffice:
 * the language with sav-language-choice, the account with the avatar of the apps (a sav-avatar button with its menu).
 */

const IT = document.documentElement.lang === 'it';
const W = {
  language: ['Language', 'Lingua'],
  account: ['Account', 'Account'],
  signed_in: ['Signed in as', 'Collegato come'],
  sign_out: ['Sign out', 'Esci'],
};
const t = (k) => W[k][IT ? 1 : 0];

function h(tag, attrs, ...kids) {
  const [name, ...cls] = tag.split('.');
  const el = document.createElement(name);
  if (cls.length) el.className = cls.join(' ');
  if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) el.append(k instanceof Node ? k : String(k));
  return el;
}

/** The language: sav-language-choice in place of the IT/EN links (they stay for those without JavaScript). */
export function language() {
  const old = document.querySelector('.atop .alang');
  if (!old || old.dataset.done) return;
  const c = h('sav-language-choice', { 'sheet-on-mobile': true, include: 'it-IT en-GB', value: IT ? 'it-IT' : 'en-GB', 'native-names': '', 'no-code': '', size: 'sm', 'aria-label': t('language'), class: 'alangc' });
  c.addEventListener('change', () => {
    const l = String(c.value || '').slice(0, 2);
    if (!l || l === (IT ? 'it' : 'en')) return;
    const u = new URL(location.href);
    u.searchParams.set('lang', l);
    location.href = u.toString(); // the hash (the place inside the page) stays
  });
  old.dataset.done = '1';
  old.replaceWith(c);
  // on a phone the header has room for the avatar only: the language goes into its folded menu, with the sections
  const narrow = matchMedia('(max-width: 560px)');
  const place = () => { if (narrow.matches) c.removeAttribute('slot'); else c.setAttribute('slot', 'actions'); };
  narrow.addEventListener('change', place);
  place();
}

/** The icon of Sign out (the one of the apps), drawn here: not every page registers it for sav-icon. */
function logOut() {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  for (const [k, v] of Object.entries({ slot: 'prefix', width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) s.setAttribute(k, v);
  s.innerHTML = '<path d="m16 17 5-5-5-5"/><path d="M21 12H9"/><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>';
  return s;
}

/** The colour of the avatar, from the name: the same as in the apps (SavDrive, SavTasks… ui.js). */
const hue = (n) => [...(n || '')].reduce((a, c) => (a * 31 + c.codePointAt(0)) % 360, 7);

/**
 * The account, top right: the avatar of the apps; its menu says who is signed in and has Sign out.
 * profile(null) empties it.
 */
export function profile(who, onSignOut) {
  const box = document.getElementById('who');
  if (!box) return;
  if (!who || !(who.email || who.name)) { box.replaceChildren(); return; }
  const name = who.name || who.email;
  const av = h('sav-avatar', { slot: 'trigger', button: true, label: name, title: `${t('signed_in')} ${name}`, 'auto-text': true, style: `--size:34px;--sav-avatar-size:34px;background:hsl(${hue(name)} 48% 38%);--text-color:#fff;border-radius:50%` });
  // the picture of SavAccount, once it has really loaded (otherwise the initials stay)
  if (who.picture) { const im = new Image(); im.onload = () => av.setAttribute('image', who.picture); im.src = who.picture; }
  const menu = h('sav-dropdown', { placement: 'bottom-end', 'sheet-on-mobile': true, label: t('account') }, av,
    h('sav-menu-label', t('signed_in')),
    h('div.wwho', who.name ? h('b', who.name) : null, who.email ? h('span', who.email) : null),
    onSignOut ? [h('sav-divider'), h('sav-menu-item', { value: 'out' }, logOut(), t('sign_out'))] : null);
  menu.addEventListener('sav-select', (e) => { if (e.detail?.value === 'out') onSignOut?.(); });
  box.replaceChildren(menu);
}

language();
