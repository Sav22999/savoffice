/**
 * SavOffice admin portal: signing in on a page of the portal (users/), with the API of SavDrive, where the session of
 * SavOffice lives (its sign-in passes the maintenance gate). SavAccount comes back to the page named by `page` (the pages
 * of identity_setup in savdrive/api/index.php), with ?sav=…; backFromSavAccount() reads it and cleans the address.
 */

const IT = document.documentElement.lang === 'it';
const W = {
  email: ['Email', 'Email'],
  password: ['Password', 'Password'],
  go: ['Sign in', 'Accedi'],
  sav: ['Sign in with SavAccount', 'Accedi con SavAccount'],
  or: ['or', 'oppure'],
  bad: ['Wrong email or password.', 'Email o password sbagliate.'],
  many: ['Too many attempts: try again in 15 minutes.', 'Troppi tentativi: riprova tra 15 minuti.'],
  disabled: ['This account is disabled.', 'Questo account è disattivato.'],
  error: ['Something went wrong: {e}', 'Qualcosa è andato storto: {e}'],
  sav_back: ['SavAccount did not sign in to an account of SavOffice ({r}): sign in to SavDrive once to link it, then come back.', 'SavAccount non ha aperto un account di SavOffice ({r}): accedi una volta a SavDrive per collegarlo, poi torna qui.'],
};
const t = (k, v = {}) => W[k][IT ? 1 : 0].replace(/\{(\w+)\}/g, (_, x) => v[x] ?? '');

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

const toast = (msg, variant) => window.Sav?.toast?.(msg, { variant, duration: 8000, closable: true });

/** Two-step verification: its window is the one of every app (../identity/identity.js), loaded only when it is asked. */
async function secondStep(answer) {
  if (!window.Identity) {
    document.head.append(h('link', { rel: 'stylesheet', href: '/identity/identity.css?v=3' }));
    await new Promise((res, rej) => document.head.append(h('script', { src: '/identity/identity.js?v=4', onload: res, onerror: () => rej(new Error('identity.js')) })));
    window.Identity.setup({ name: 'SavOffice', lang: () => document.documentElement.lang, api: '/savdrive/api/index.php' });
  }
  return window.Identity.second(answer, { onCancel() {} });
}

/** The form: email and password, and SavAccount when SavDrive offers it. onDone runs once signed in. */
export function signInForm({ onDone, page = 'admin' }) {
  const email = h('sav-input', { type: 'email', label: t('email'), autocomplete: 'username', required: true });
  const pw = h('sav-input', { type: 'password', label: t('password'), autocomplete: 'current-password', 'password-toggle': true, required: true });
  const go = h('sav-button', { variant: 'primary', icon: 'log-in' }, t('go')); // not type=submit: Enter and the click send it once
  const err = h('div.gerr', { role: 'alert' });
  const form = h('form.gform', { novalidate: true }, email, pw, err, h('div.gact', go));
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (go.loading) return;
    err.textContent = '';
    if (!email.value || !pw.value) { err.textContent = t('bad'); return; }
    go.loading = true;
    try {
      const res = await fetch('/savdrive/api/?r=auth.login', { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: email.value, password: pw.value }) });
      let j = await res.json().catch(() => null);
      if (j?.error === 'second_step') j = await secondStep(j);
      if (!res.ok || !j?.ok) {
        err.textContent = j?.error === 'rate_limited' ? t('many') : j?.error === 'disabled' ? t('disabled') : j?.error === 'bad_credentials' ? t('bad') : t('error', { e: j?.error || 'HTTP ' + res.status });
        go.loading = false;
        return;
      }
      pw.value = '';
      onDone?.();
    } catch (e) {
      err.textContent = e.code === 'second_cancelled' ? '' : t('error', { e: e.message });
      go.loading = false;
    }
  });
  go.addEventListener('click', () => { form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit', { cancelable: true })); });
  const box = h('div.gsign', form);
  fetch('/savdrive/api/?r=auth.config', { credentials: 'same-origin', cache: 'no-store' }).then((r) => r.json()).then((c) => {
    if (!c?.savAccount) return;
    const sav = h('sav-button', { appearance: 'outline', icon: 'log-in' }, t('sav'));
    sav.addEventListener('click', async () => {
      sav.loading = true;
      try {
        const r = await fetch('/savdrive/api/?r=auth.sav.start', { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'login', page }) });
        const j = await r.json();
        if (j?.url) { location.href = j.url; return; }
        throw new Error(j?.error || 'HTTP ' + r.status);
      } catch (e) {
        toast(t('error', { e: e.message }), 'danger');
        sav.loading = false;
      }
    });
    box.append(h('div.gor', h('span', t('or'))), h('div.gact', sav));
  }).catch(() => {});
  return box;
}

/** Back from SavAccount: ?sav=in signed in; anything else says why not. Then the address is cleaned. */
export function backFromSavAccount() {
  const back = new URLSearchParams(location.search).get('sav');
  if (!back) return;
  if (back !== 'in') setTimeout(() => toast(t('sav_back', { r: back }), 'warning'), 600);
  const u = new URL(location.href);
  u.searchParams.delete('sav');
  history.replaceState(null, '', u.pathname + u.search + u.hash);
}
