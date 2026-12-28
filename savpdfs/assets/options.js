/** Settings: a page of its own, one section at a time chosen on the side (vertical tabs), as in the other apps of SavOffice. */
import { btn, confirm, dialog, fail, h, mobile, put, select, toast } from './ui.js';
import { getLang, setLang, t } from './i18n.js';
import { S, api } from './store.js';
import { brand, credit, go, prefs, setPrefs, setUser, signOut, userMenu } from './account.js';
import { download } from './files.js';
import { forgetAll } from './offline.js';
import { sections } from './shell.js';

/** What a reset puts back (the settings of the viewer, of the night and of the PDFs). */
const DEFAULTS = { defDir: 'ttb', defZoom: 'auto', defSingle: false, defFull: false, barPos: 'top', autoHide: true, dark: 'off', darkFrom: '21:00', darkTo: '07:00', warm: 'off', warmFrom: '21:00', warmTo: '07:00', warmLevel: 30, autoDrive: true };
const tz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; } };

export function settingsScreen(root, want = '') {
  const u = S.user, p = { ...DEFAULTS, ...prefs() }, md = { size: 'sm' };
  const saved = () => toast(t('settings_saved'), 'success');
  const save = (x, quiet) => setPrefs(x).then(() => { if (!quiet) saved(); }).catch(fail);
  const row = (label, help, control) => h('div.orow', h('div.orow-t', h('b', label), help ? h('small', help) : null), h('div.orow-c', control));
  const section = (title, text, ...rows) => h('div.osec', h('h2', title), text ? h('p.muted', text) : null, h('sav-card.ocard', { appearance: 'outlined' }, h('div.orows', rows.filter(Boolean))));
  const small = (label, o) => btn(label, { size: 'sm', appearance: 'outline', ...o });
  const sw = (k, label, help) => { const s = h('sav-switch', { checked: p[k] !== false || null, 'aria-label': label }); s.addEventListener('change', () => save({ [k]: s.checked })); return row(label, help, s); };
  const pick = (k, label, help, options) => row(label, help, select(null, options, String(p[k]), (v) => save({ [k]: /^\d+$/.test(v) ? +v : v }), { ...md, 'aria-label': label }));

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

  // ---------------------------------------------------------------- the viewer: how a new document opens
  const zoomVal = typeof p.defZoom === 'number' ? 'fixed' : p.defZoom;
  const fixed = h('sav-number-input', { size: 'sm', value: typeof p.defZoom === 'number' ? p.defZoom : 100, min: 10, max: 500, step: 5, 'aria-label': t('zoom') + ' (%)', hidden: zoomVal !== 'fixed' || null, class: 'ozfix' });
  fixed.addEventListener('change', () => { const v = Math.max(10, Math.min(500, Math.round(parseFloat(fixed.value) || 100))); save({ defZoom: v }); });
  const zoomSel = select(null, [['auto', t('z_auto')], ['width', t('z_width')], ['page', t('z_page')], ['fixed', t('z_fixed')]], zoomVal, (v) => { fixed.hidden = v !== 'fixed'; save({ defZoom: v === 'fixed' ? Math.max(10, Math.min(500, Math.round(parseFloat(fixed.value) || 100))) : v }); }, { ...md, 'aria-label': t('zoom') });
  const viewer = () => section(t('g_viewer'), t('g_viewer_t'),
    pick('defDir', t('scroll_dir'), t('scroll_dir_t'), [['ttb', t('dir_ttb')], ['btt', t('dir_btt')], ['ltr', t('dir_ltr')], ['rtl', t('dir_rtl')]]),
    row(t('zoom'), t('zoom_t'), h('div.prow', zoomSel, fixed)),
    sw('defSingle', t('single_page'), t('single_page_t')),
    sw('defFull', t('full_screen'), t('full_screen_t')),
    pick('barPos', t('bar_pos'), t('bar_pos_t'), [['top', t('bar_top')], ['bottom', t('bar_bottom')]]),
    sw('autoHide', t('auto_hide'), t('auto_hide_t')),
    row(t('reset_defaults'), t('reset_defaults_t'), small(t('reset'), { icon: 'rotate-ccw', onclick: async () => { if (!(await confirm(t('reset_q'), t('reset_t'), t('reset'), false))) return; await setPrefs({ ...DEFAULTS }); saved(); go('#/settings/viewer'); } })));

  // ---------------------------------------------------------------- the night: dark filter and night light, with their hours
  const hours = (k, label) => {
    // the times in 24 hours with two digits (08:00), whatever the page's language
    const HM = { 'hour-cycle': '24' };
    const from = h('sav-time-picker', { ...HM, 'sheet-on-mobile': true, label: t('from'), value: p[k + 'From'], step: 15, size: 'sm', 'time-zone': tz() });
    const to = h('sav-time-picker', { ...HM, 'sheet-on-mobile': true, label: t('to'), value: p[k + 'To'], step: 15, size: 'sm', 'time-zone': tz() });
    from.addEventListener('change', () => { if (from.value) save({ [k + 'From']: from.value }); });
    to.addEventListener('change', () => { if (to.value) save({ [k + 'To']: to.value }); });
    const box = h('div.prow.wrap.ohours', { hidden: p[k] !== 'auto' || null }, from, to);
    const mode = h('sav-radio-group', { appearance: 'buttons', size: 'sm', value: p[k], 'aria-label': label, class: 'segm' }, [['off', t('off')], ['on', t('on')], ['auto', t('auto_hours')]].map(([v, l]) => h('sav-radio', { value: v }, l)));
    mode.addEventListener('change', () => { box.hidden = mode.value !== 'auto'; save({ [k]: mode.value }); });
    return [mode, box];
  };
  const [darkMode, darkHours] = hours('dark', t('dark_pages'));
  const [warmMode, warmHours] = hours('warm', t('night_light'));
  const level = h('sav-range', { min: 10, max: 70, step: 5, value: p.warmLevel, 'show-value': true, unit: '%', 'aria-label': t('warm_level') });
  level.addEventListener('change', () => save({ warmLevel: +level.value }, true));
  const night = () => section(t('g_night'), t('g_night_t', { tz: tz().replace(/_/g, ' ') }),
    row(t('dark_pages'), t('dark_pages_t'), h('div.ostack', darkMode, darkHours)),
    row(t('night_light'), t('night_light_t'), h('div.ostack', warmMode, warmHours)),
    row(t('warm_level'), t('warm_level_t'), level));

  // ---------------------------------------------------------------- your PDFs: they live in SavDrive
  const files = () => section(t('g_files'), t('g_files_t'),
    sw('autoDrive', t('auto_drive'), t('auto_drive_t')),
    row(t('drive_folder'), t('drive_folder_t'), small(t('open_in_drive'), { icon: 'hard-drive', onclick: () => window.open('../savdrive/', '_blank', 'noopener') })));

  // ---------------------------------------------------------------- look and language
  const lookApp = () => {
    const theme = h('sav-theme-choice', { value: p.theme || 'auto', appearance: 'buttons', size: 'sm', 'aria-label': t('theme') });
    theme.addEventListener('change', (e) => save({ theme: e.detail?.value ?? theme.value }, true));
    const HOME = window.SavOffice?.home; // the sections of the home: which are pinned, in which order (the others under «More sections»)
    return section(t('look_app'), null, row(t('theme'), null, theme), row(t('language'), null, select(null, [['it', 'Italiano'], ['en', 'English']], getLang(), async (v) => { setLang(v); u.lang = v; await api('auth.profile', { lang: v }).catch(fail); go('#/settings/look'); }, { ...md, 'aria-label': t('language') })),
      HOME ? row(HOME.text('label'), HOME.text('help'), small(HOME.text('customise'), { icon: HOME.icon(), onclick: () => HOME.dialog('savpdfs', sections()) })) : null);
  };

  // ---------------------------------------------------------------- data
  const del = () => {
    const f = u.hasPassword ? h('sav-input', { label: t('password'), type: 'password', 'password-toggle': true, autocomplete: 'current-password' }) : null;
    dialog({ title: t('delete_account'), width: '28rem', body: h('div.form', h('p', t('delete_account_text')), f), actions: [{ label: t('cancel') }, { label: t('delete_forever'), danger: true, run: async () => { await api('auth.delete', { password: f?.value || '' }); S.user = null; await forgetAll(); go('#/welcome'); } }] });
  };
  const data = () => section(t('your_data'), t('your_data_t'),
    row(t('export_data'), t('export_data_t'), small(t('export_data'), { icon: 'download', onclick: async () => { try { const r = await fetch('api/?r=auth.export', { cache: 'no-store' }); if (!r.ok) throw Object.assign(new Error(), { code: 'server' }); download(await r.blob(), 'savpdfs-data.json'); } catch (e) { fail(Object.assign(e, { code: e.code || 'network' })); } } })),
    row(t('delete_account'), t('delete_account_short'), btn(t('delete_account'), { icon: 'trash-2', variant: 'danger', appearance: 'soft', size: 'sm', onclick: del })));

  const SECTIONS = [['account', 'user', t('g_account'), account], ['viewer', 'book-open', t('g_viewer'), viewer], ['night', 'moon', t('g_night'), night], ['files', 'hard-drive', t('g_files'), files], ['look', 'palette', t('look_app'), lookApp], ['data', 'database', t('your_data'), data]];
  const tabs = h('sav-tabs.otabs', { placement: mobile() ? null : 'start', active: SECTIONS.some((s) => s[0] === want) ? want : want === 'recents' ? 'files' : 'account' }, SECTIONS.map(([k, ic, label, body]) => h('sav-tab', { name: k, label, icon: ic }, body())));
  tabs.addEventListener('sav-tab-show', (e) => history.replaceState(null, '', '#/settings/' + e.detail.name));

  put(root, h('div.home.setp', h('header.htop', brand(), h('div.spacer'), userMenu()),
    h('main.smain', h('div.shd', h('h1', t('settings'))), h('p.muted', t('settings_t')), tabs), credit()));
  document.title = t('settings') + ' – SavPdfs';
}
