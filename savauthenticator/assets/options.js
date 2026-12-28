/** Settings: a page of its own, one section at a time chosen on the side (vertical tabs), as in the other apps of SavOffice. */
import { btn, confirm, dialog, fail, h, mobile, put, select, toast } from './ui.js';
import { getLang, setLang, t } from './i18n.js';
import { S, api, download, forgetUsed } from './store.js';
import { brand, credit, go, prefs, setPrefs, setUser, signOut, userMenu } from './account.js';
import { sections } from './shell.js';
import { AUTO, foreign, isOpen, lock, unlock, vaults } from './vault.js';
import { exportEncrypted, exportPlain } from './backup.js';
import { importDialog } from './add.js';
import { SORTS, sortOf } from './codes.js';

/** What a reset puts back. */
const DEFAULTS = { sort: 'az', hide: false, next: true, lock: 5 };

export function settingsScreen(root, want = '') {
  const u = S.user, p = { ...DEFAULTS, ...prefs() }, md = { size: 'sm' };
  const saved = () => toast(t('settings_saved'), 'success');
  const save = (x, quiet) => setPrefs(x).then(() => { if (!quiet) saved(); }).catch(fail);
  const row = (label, help, control) => h('div.orow', h('div.orow-t', h('b', label), help ? h('small', help) : null), h('div.orow-c', control));
  const section = (title, text, ...rows) => h('div.osec', h('h2', title), text ? h('p.muted', text) : null, h('sav-card.ocard', { appearance: 'outlined' }, h('div.orows', rows.filter(Boolean))));
  const small = (label, o) => btn(label, { size: 'sm', appearance: 'outline', ...o });
  const sw = (k, label, help) => { const s = h('sav-switch', { checked: !!p[k] || null, 'aria-label': label }); s.addEventListener('change', () => save({ [k]: s.checked })); return row(label, help, s); };
  const pick = (k, label, help, options, now = p[k]) => row(label, help, select(null, options, String(now), (v) => save({ [k]: /^\d+(\.\d+)?$/.test(v) ? +v : v }), { ...md, 'aria-label': label }));
  /** What needs the Vault open asks for the PIN first. */
  const withVault = (run) => async () => { if (isOpen() || (await unlock())) return run(); toast(t('locked_title'), 'neutral'); return undefined; };

  // ---------------------------------------------------------------- account (the same of SavSchedules)
  const name = h('sav-input', { value: u.name, maxlength: 80, size: 'sm', 'aria-label': t('your_name') });
  name.addEventListener('keydown', (e) => e.stopPropagation());
  name.addEventListener('change', async () => { if (!name.value.trim()) return; try { const r = await api('auth.profile', { name: name.value, lang: getLang() }); setUser(r.user); saved(); } catch (e) { fail(e); } });
  const password = () => {
    const cur = h('sav-input', { label: t('current_pw'), type: 'password', 'password-toggle': true, autocomplete: 'current-password' }), pw = h('sav-input', { label: t('new_password'), type: 'password', 'password-toggle': true, autocomplete: 'new-password', help: t('pw_hint') });
    dialog({ title: t(u.hasPassword ? 'change_pw' : 'set_pw'), width: '26rem', body: h('div.form', u.hasPassword ? cur : null, pw), actions: [{ label: t('cancel') }, { label: t('save'), primary: true, run: async () => { const r = await api('auth.password', { current: cur.value, password: pw.value }); setUser(r.user); u.hasPassword = true; saved(); } }] });
  };
  const account = () => section(t('g_account'), u.email,
    h('sav-alert', { variant: 'neutral', appearance: 'soft', class: 'shared' }, h('sav-icon', { name: 'grip', slot: 'icon' }), t('shared_account')),
    row(t('your_name'), t('name_t'), name),
    row(t('password'), t(u.hasPassword ? 'password_t' : 'password_none_t'), small(t(u.hasPassword ? 'change_pw' : 'set_pw'), { onclick: password })),
    window.Identity ? row(t('sign_in_ways'), t('sign_in_ways_t'), small(window.Identity.text('methods'), { icon: 'log-in', onclick: () => window.Identity.methods() })) : null,
    window.Identity ? row(window.Identity.text('two_step'), window.Identity.text('two_step_t'), small(window.Identity.text('two_step_go'), { icon: 'shield-check', onclick: () => window.Identity.twoStep() })) : null,
    window.Identity ? row(window.Identity.text('web_search'), window.Identity.text('web_search_t'), small(window.Identity.text('web_search_go'), { icon: 'search', onclick: () => window.Identity.webSearch() })) : null,
    row(t('sign_out'), t('sign_out_t'), small(t('sign_out'), { icon: 'log-out', onclick: () => signOut() })));

  // ---------------------------------------------------------------- codes: order, hidden, next
  const codes = () => section(t('g_codes'), t('g_codes_t'),
    pick('sort', t('sort'), t('sort_t'), SORTS.map((k) => [k, t('sort_' + k)]), sortOf(prefs())),
    sw('hide', t('hide'), t('hide_t')),
    sw('next', t('show_next'), t('show_next_t')),
    row(t('used_reset'), t('used_reset_t'), small(t('reset'), { icon: 'rotate-ccw', onclick: () => { forgetUsed(); toast(t('used_reset_done'), 'success'); } })),
    row(t('reset_defaults'), t('reset_defaults_t'), small(t('reset'), { icon: 'rotate-ccw', onclick: async () => { if (!(await confirm(t('reset_q'), t('reset_t'), t('reset'), false))) return; await setPrefs({ ...DEFAULTS }); saved(); go('#/settings/codes'); } })));

  // ---------------------------------------------------------------- security: the Vault, the clock, codes nobody can open
  const skew = Math.round(S.skew / 1000);
  const security = () => section(t('g_security'), t('g_security_t'),
    h('sav-alert', { variant: 'neutral', appearance: 'soft', class: 'shared' }, h('sav-icon', { name: 'lock-keyhole', slot: 'icon' }), t('sec_how')),
    pick('lock', t('autolock'), t('autolock_t'), AUTO.map((m) => [String(m), t(m === 1 ? 'min_1' : 'min_n', { n: m })])),
    row(t(isOpen() ? 'vault_open' : 'vault_closed'), t(isOpen() ? 'vault_open_t' : 'vault_closed_t'), isOpen() ? small(t('lock'), { icon: 'lock', onclick: () => { lock(); go('#/settings/security'); } }) : small(t('va_unlock'), { icon: 'lock-open', onclick: async () => { if (await unlock()) go('#/settings/security'); } })),
    row(t('vault_pin'), t('vault_pin_t'), h('div.prow.wrap', small(t('vault_change'), { icon: 'key-round', onclick: () => vaults.newPin() }), small(t('vault_new_rec'), { icon: 'refresh-cw', onclick: () => vaults.newRecoveryPassword() }))),
    row(t('vault_keys'), t('vault_keys_t'), small(t('vault_keys_go'), { icon: 'fingerprint', onclick: () => vaults.keys() })),
    row(t('clock'), skew ? t(skew > 0 ? 'skew_behind' : 'skew_ahead', { n: Math.abs(skew) }) : t('clock_ok'), null),
    row(t('forget'), t(isOpen() && foreign() ? 'forget_now' : 'forget_short'), btn(t('forget_go'), { icon: 'trash-2', variant: 'danger', appearance: 'soft', size: 'sm', onclick: async () => { const { forgetDialog } = await import('./codes.js'); if (await forgetDialog()) go('#/'); } })));

  // ---------------------------------------------------------------- backup: outside the account
  const backup = () => section(t('g_backup'), t('g_backup_t'),
    row(t('bk_enc'), t('bk_enc_short'), small(t('bk_make'), { icon: 'download', onclick: withVault(exportEncrypted) })),
    row(t('bk_plain'), t('bk_plain_short'), small(t('bk_plain_go'), { icon: 'file-text', onclick: withVault(exportPlain) })),
    row(t('add_import'), t('imp_short'), small(t('add_import'), { icon: 'file-input', onclick: () => importDialog() })));

  // ---------------------------------------------------------------- look and language
  const lookApp = () => {
    const theme = h('sav-theme-choice', { value: p.theme || 'auto', appearance: 'buttons', size: 'sm', 'aria-label': t('theme') });
    theme.addEventListener('change', (e) => save({ theme: e.detail?.value ?? theme.value }, true));
    const HOME = window.SavOffice?.home; // the places of the side: which are pinned, in which order (the others under «More»)
    return section(t('look_app'), null, row(t('theme'), null, theme), row(t('language'), null, select(null, [['it', 'Italiano'], ['en', 'English']], getLang(), async (v) => { setLang(v); u.lang = v; await api('auth.profile', { lang: v }).catch(fail); go('#/settings/look'); }, { ...md, 'aria-label': t('language') })),
      HOME ? row(HOME.text('label'), HOME.text('help'), small(HOME.text('customise'), { icon: HOME.icon(), onclick: () => HOME.dialog('savauthenticator', sections()) })) : null);
  };

  // ---------------------------------------------------------------- data
  const del = () => {
    const f = u.hasPassword ? h('sav-input', { label: t('password'), type: 'password', 'password-toggle': true, autocomplete: 'current-password' }) : null;
    dialog({ title: t('delete_account'), width: '28rem', body: h('div.form', h('p', t('delete_account_text')), h('sav-alert', { variant: 'warning', appearance: 'soft' }, t('delete_codes_warn')), f), actions: [{ label: t('cancel') }, { label: t('delete_forever'), danger: true, run: async () => { await api('auth.delete', { password: f?.value || '' }); lock(); S.user = null; go('#/welcome'); } }] });
  };
  const data = () => section(t('your_data'), t('your_data_t'),
    row(t('export_data'), t('export_data_t'), small(t('export_data'), { icon: 'download', onclick: async () => { try { const r = await fetch('api/?r=auth.export', { cache: 'no-store' }); if (!r.ok) throw Object.assign(new Error(), { code: 'server' }); download(await r.blob(), 'savauthenticator-data.json'); } catch (e) { fail(Object.assign(e, { code: e.code || 'network' })); } } })),
    row(t('delete_account'), t('delete_account_short'), btn(t('delete_account'), { icon: 'trash-2', variant: 'danger', appearance: 'soft', size: 'sm', onclick: del })));

  const SECTIONS = [['account', 'user', t('g_account'), account], ['codes', 'shield-check', t('g_codes'), codes], ['security', 'lock-keyhole', t('g_security'), security], ['backup', 'archive', t('g_backup'), backup], ['look', 'palette', t('look_app'), lookApp], ['data', 'database', t('your_data'), data]];
  const tabs = h('sav-tabs.otabs', { placement: mobile() ? null : 'start', active: SECTIONS.some((s) => s[0] === want) ? want : 'account' }, SECTIONS.map(([k, ic, label, body]) => h('sav-tab', { name: k, label, icon: ic }, body())));
  tabs.addEventListener('sav-tab-show', (e) => history.replaceState(null, '', '#/settings/' + e.detail.name));

  put(root, h('div.home.setp', h('header.htop', brand(), h('div.spacer'), userMenu()),
    h('main.smain', h('div.shd', h('h1', t('settings'))), h('p.muted', t('settings_t')), tabs), credit()));
  document.title = t('settings') + ' – SavAuthenticator';
}
