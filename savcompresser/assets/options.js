/** Settings: a page of its own, one section at a time chosen on the side (vertical tabs), as in the other apps of SavOffice. */
import { btn, confirm, dialog, fail, h, mobile, put, select, toast } from './ui.js';
import { getLang, setLang, t } from './i18n.js';
import { S, api, bytes } from './store.js';
import { brand, credit, go, prefs, setPrefs, setUser, signOut, userMenu } from './account.js';
import { download } from './files.js';
import { sections } from './shell.js';
import { ENGINE_CACHE, ENGINE_LICENCE } from './engines/media.js';

/** What a reset puts back (the compressions). */
const DEFAULTS = { dest: 'download', level: 'medium' };

export function settingsScreen(root, want = '') {
  const u = S.user, p = { ...DEFAULTS, ...prefs() }, md = { size: 'sm' };
  const saved = () => toast(t('settings_saved'), 'success');
  const save = (x, quiet) => setPrefs(x).then(() => { if (!quiet) saved(); }).catch(fail);
  const row = (label, help, control) => h('div.orow', h('div.orow-t', h('b', label), help ? h('small', help) : null), h('div.orow-c', control));
  const section = (title, text, ...rows) => h('div.osec', h('h2', title), text ? h('p.muted', text) : null, h('sav-card.ocard', { appearance: 'outlined' }, h('div.orows', rows.filter(Boolean))));
  const small = (label, o) => btn(label, { size: 'sm', appearance: 'outline', ...o });
  const sw = (k, label, help) => { const s = h('sav-switch', { checked: !!p[k] || null, 'aria-label': label }); s.addEventListener('change', () => save({ [k]: s.checked })); return row(label, help, s); };
  const pick = (k, label, help, options) => row(label, help, select(null, options, String(p[k]), (v) => save({ [k]: /^\d+(\.\d+)?$/.test(v) ? +v : v }), { ...md, 'aria-label': label }));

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
    window.Identity ? row(window.Identity.text('two_step'), window.Identity.text('two_step_t'), small(window.Identity.text('two_step_go'), { icon: 'shield', onclick: () => window.Identity.twoStep() })) : null,
    window.Identity ? row(window.Identity.text('web_search'), window.Identity.text('web_search_t'), small(window.Identity.text('web_search_go'), { icon: 'search', onclick: () => window.Identity.webSearch() })) : null,
    row(t('sign_out'), t('sign_out_t'), small(t('sign_out'), { icon: 'log-out', onclick: () => signOut() })));

  // ---------------------------------------------------------------- compression: the level of new files, where results go
  // the running total of the account (shown at the top of the history): what it says now, and a way back to zero
  const totals = () => {
    const x = S.totals, said = h('small', x?.files ? t('tot_now', { a: bytes(x.in), b: bytes(x.out), n: x.files.toLocaleString((getLang() === 'it' ? 'it-IT' : 'en-GB')) }) : t('tot_none'));
    const b = small(t('tot_reset'), { icon: 'rotate-ccw', disabled: !x?.files || null, onclick: async () => {
      if (!(await confirm(t('tot_reset_q'), t('tot_reset_t'), t('tot_reset'), false))) return;
      try { S.totals = (await api('cp.totals.reset', {})).totals; toast(t('tot_reset_done'), 'success'); go('#/settings/compression'); } catch (e) { fail(e); } // drawn again: closing the sheet can have drawn the page anew
    } });
    return h('div.orow', h('div.orow-t', h('b', t('tot_title')), h('small', t('tot_title_t')), said), h('div.orow-c', b));
  };
  const compression = () => section(t('g_comp'), t('g_comp_t'),
    pick('level', t('level_default'), t('level_default_t'), [['original', t('lv_original')], ['high', t('lv_high')], ['medium', t('lv_medium')], ['low', t('lv_low')]]),
    pick('dest', t('dest'), t('dest_t'), [['download', t('dest_download')], ['drive', t('dest_drive')], ['both', t('dest_both')]]),
    totals(),
    row(t('reset_defaults'), t('reset_defaults_t'), small(t('reset'), { icon: 'rotate-ccw', onclick: async () => { if (!(await confirm(t('reset_q'), t('reset_t'), t('reset'), false))) return; await setPrefs({ ...DEFAULTS }); saved(); go('#/settings/compression'); } })));

  // ---------------------------------------------------------------- the engine of videos and sounds (ffmpeg.wasm, the one of SavConverter), kept in this browser
  const state = h('small', t('engine_checking'));
  const getBtn = small(t('engine_get'), { icon: 'download', hidden: true, onclick: async (e, b) => { const m = await import('./engines/media.js'); await m.prepare((a, z) => { b.textContent = t('engine_getting', { a: bytes(a), b: bytes(z) }); }); b.textContent = t('engine_get'); check(); } });
  const delBtn = small(t('engine_forget'), { icon: 'trash-2', hidden: true, onclick: async () => { try { await caches.delete(ENGINE_CACHE); } catch { /* nothing kept */ } toast(t('engine_forgotten'), 'neutral'); check(); } });
  const check = async () => { const m = await import('./engines/media.js'), ok = await m.engineReady(); state.textContent = ok ? t('engine_ready') : t('engine_not_ready'); getBtn.hidden = ok; delBtn.hidden = !ok; };
  const engine = () => { check(); return section(t('g_engine'), t('g_engine_t'), row(t('engine_video'), state, h('div.prow', getBtn, delBtn)), row(t('engine_licence'), t('engine_licence_t'), small(t('engine_licence_open'), { icon: 'external-link', href: ENGINE_LICENCE, target: '_blank' }))); };

  // ---------------------------------------------------------------- with SavOffice: the results in SavDrive (as «With SavOffice» in SavForms and SavTasks)
  const office = () => section(t('with_office'), t('with_office_t'),
    row(t('drive_folder'), t('drive_folder_t'), small(t('open_in_drive'), { icon: 'hard-drive', onclick: () => window.open('../savdrive/', '_blank', 'noopener') })));

  // ---------------------------------------------------------------- look and language
  const lookApp = () => {
    const theme = h('sav-theme-choice', { value: p.theme || 'auto', appearance: 'buttons', size: 'sm', 'aria-label': t('theme') });
    theme.addEventListener('change', (e) => save({ theme: e.detail?.value ?? theme.value }, true));
    const HOME = window.SavOffice?.home; // the sections of the home: which are pinned, in which order (the others under «More sections»)
    return section(t('look_app'), null, row(t('theme'), null, theme), row(t('language'), null, select(null, [['it', 'Italiano'], ['en', 'English']], getLang(), async (v) => { setLang(v); u.lang = v; await api('auth.profile', { lang: v }).catch(fail); go('#/settings/look'); }, { ...md, 'aria-label': t('language') })),
      HOME ? row(HOME.text('label'), HOME.text('help'), small(HOME.text('customise'), { icon: HOME.icon(), onclick: () => HOME.dialog('savcompresser', sections()) })) : null);
  };

  // ---------------------------------------------------------------- data
  const del = () => {
    const f = u.hasPassword ? h('sav-input', { label: t('password'), type: 'password', 'password-toggle': true, autocomplete: 'current-password' }) : null;
    dialog({ title: t('delete_account'), width: '28rem', body: h('div.form', h('p', t('delete_account_text')), f), actions: [{ label: t('cancel') }, { label: t('delete_forever'), danger: true, run: async () => { await api('auth.delete', { password: f?.value || '' }); S.user = null; go('#/welcome'); } }] });
  };
  const data = () => section(t('your_data'), t('your_data_t'),
    row(t('export_data'), t('export_data_t'), small(t('export_data'), { icon: 'download', onclick: async () => { try { const r = await fetch('api/?r=auth.export', { cache: 'no-store' }); if (!r.ok) throw Object.assign(new Error(), { code: 'server' }); download(await r.blob(), 'savcompresser-data.json'); } catch (e) { fail(Object.assign(e, { code: e.code || 'network' })); } } })),
    row(t('delete_account'), t('delete_account_short'), btn(t('delete_account'), { icon: 'trash-2', variant: 'danger', appearance: 'soft', size: 'sm', onclick: del })));

  const SECTIONS = [['account', 'user', t('g_account'), account], ['compression', 'shrink', t('g_comp'), compression], ['engine', 'cpu', t('g_engine'), engine], ['office', 'grip', t('with_office'), office], ['look', 'palette', t('look_app'), lookApp], ['data', 'database', t('your_data'), data]];
  const tabs = h('sav-tabs.otabs', { placement: mobile() ? null : 'start', active: want === 'files' ? 'office' : SECTIONS.some((s) => s[0] === want) ? want : 'account' }, SECTIONS.map(([k, ic, label, body]) => h('sav-tab', { name: k, label, icon: ic }, body())));
  tabs.addEventListener('sav-tab-show', (e) => history.replaceState(null, '', '#/settings/' + e.detail.name));

  put(root, h('div.home.setp', h('header.htop', brand(), h('div.spacer'), userMenu()),
    h('main.smain', h('div.shd', h('h1', t('settings'))), h('p.muted', t('settings_t')), tabs), credit()));
  document.title = t('settings') + ' – SavCompresser';
}
