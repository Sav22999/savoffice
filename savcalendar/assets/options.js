/** Settings: a page of its own, one section at a time chosen on the side, as in the other apps of SavOffice. */
import { btn, confirm, copyText, dialog, empty, fail, h, iconBtn, mobile, primary, put, select, toast } from './ui.js';
import { getLang, setLang, t, when } from './i18n.js';
import { S, api, canWrite } from './store.js';
import { brand, credit, go, prefs, setPrefs, setUser, signOut, userMenu } from './account.js';
import { LOCAL_TZ, ZONES } from './time.js';
import { weekPanel } from './week.js';
import { download } from './files.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';


export function settingsScreen(root, want = '') {
  const u = S.user, p = prefs(), md = { size: 'sm' };
  const saved = () => toast(t('settings_saved'), 'success');
  const save = (x, quiet) => setPrefs(x).then(() => { if (!quiet) saved(); }).catch(fail);
  const row = (label, help, control) => h('div.orow', h('div.orow-t', h('b', label), help ? h('small', help) : null), h('div.orow-c', control));
  const section = (title, text, ...rows) => h('div.osec', h('h2', title), text ? h('p.muted', text) : null, h('sav-card.ocard', { appearance: 'outlined' }, h('div.orows', rows.filter(Boolean))));
  const small = (label, o) => btn(label, { size: 'sm', appearance: 'outline', ...o });
  const sw = (k, label, help, def = true) => { const s = h('sav-switch', { checked: (p[k] ?? def) !== false || null, 'aria-label': label }); s.addEventListener('change', () => save({ [k]: s.checked })); return row(label, help, s); };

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

  // ---------------------------------------------------------------- the calendar
  const cals = S.calendars.filter(canWrite);
  const calendar = () => section(t('g_calendar'), t('g_calendar_t'),
    row(t('timezone'), t('timezone_t'), select(null, ZONES.map((z) => [z, z.replace(/_/g, ' ')]), p.tz || LOCAL_TZ, (v) => save({ tz: v }), { ...md, searchable: true, 'aria-label': t('timezone') })),
    h('div.orow.owide', h('div.orow-t', h('b', t('week_days')), h('small', t('show_days_t'))), weekPanel(() => saved())),
    row(t('default_view'), null, select(null, [['day', t('v_day')], ['week', t('v_week')], ['month', t('v_month')], ['agenda', t('v_agenda')]], p.view || 'week', (v) => save({ view: v }), { ...md, 'aria-label': t('default_view') })),
    row(t('day_starts'), t('day_starts_t'), select(null, Array.from({ length: 13 }, (_, i) => [String(i), String(i).padStart(2, '0') + ':00']), String(p.dayStart ?? 8), (v) => save({ dayStart: +v }), { ...md, 'aria-label': t('day_starts') })),
    row(t('default_length'), null, select(null, [15, 30, 45, 60, 90, 120].map((m) => [String(m), t('minutes_n', { n: m })]), String(p.duration || 60), (v) => save({ duration: +v }), { ...md, 'aria-label': t('default_length') })),
    // the email about a new comment on an event (comment.add in api/index.php)
    sw('mailComments', t('mail_cm'), t('mail_cm_t')),
    cals.length > 1 ? row(t('default_cal'), null, select(null, cals.map((c) => [c.id, c.name]), p.defaultCal || cals[0].id, (v) => save({ defaultCal: v }), { ...md, 'aria-label': t('default_cal') })) : null);

  const office = () => section(t('with_office'), t('from_office_t'),
    sw('schedules', 'SavSchedules', t('sch_layer_long')), sw('proposals', t('show_proposals'), t('show_proposals_t')),
    sw('newsletters', 'SavNewsletters', t('nl_layer_long')),
    sw('tasks', 'SavTasks', t('task_layer_long')), sw('tasksDone', t('show_tasks_done'), t('show_tasks_done_t')),
    sw('forms', 'SavForms', t('form_layer_long')),
    S.classesUrl ? sw('classes', 'SavClasses', t('class_layer_long')) : null,
    S.invitesUrl ? sw('invites', 'SavInvites', t('invite_layer_long')) : null,
    sw('birthdays', 'SavContacts', t('bday_layer_long')),
    S.trackersUrl ? sw('trackers', 'SavTrackers', t('tracker_layer_long')) : null,
    row(t('open_schedules'), null, small(t('open'), { icon: 'external-link', href: S.schedulesUrl })));

  // ---------------------------------------------------------------- look and language
  const look = () => {
    const theme = h('sav-theme-choice', { value: p.theme || 'auto', appearance: 'buttons', size: 'sm', 'aria-label': t('theme') });
    theme.addEventListener('change', (e) => save({ theme: e.detail?.value ?? theme.value }, true));
    return section(t('look_app'), null, row(t('theme'), null, theme), row(t('language'), null, select(null, [['it', 'Italiano'], ['en', 'English']], getLang(), async (v) => { setLang(v); u.lang = v; await api('auth.profile', { lang: v }).catch(fail); go('#/settings/look'); }, { ...md, 'aria-label': t('language') })));
  };

  // ---------------------------------------------------------------- data
  const del = () => {
    const f = u.hasPassword ? h('sav-input', { label: t('password'), type: 'password', 'password-toggle': true, autocomplete: 'current-password' }) : null;
    dialog({ title: t('delete_account'), width: '28rem', body: h('div.form', h('p', t('delete_account_text')), f), actions: [{ label: t('cancel') }, { label: t('delete_forever'), danger: true, run: async () => { await api('auth.delete', { password: f?.value || '' }); S.user = null; S.calendars = []; go('#/welcome'); } }] });
  };
  const data = () => section(t('your_data'), t('your_data_t'),
    row(t('export_data'), t('export_data_t'), small(t('export_data'), { icon: 'download', onclick: async () => { try { const r = await fetch('api/?r=auth.export', { cache: 'no-store' }); if (!r.ok) throw Object.assign(new Error(), { code: 'server' }); download(await r.blob(), 'savcalendar-data.json'); } catch (e) { fail(Object.assign(e, { code: e.code || 'network' })); } } })),
    row(t('delete_account'), t('delete_account_short'), btn(t('delete_account'), { icon: 'trash-2', variant: 'danger', appearance: 'soft', size: 'sm', onclick: del })));

  // ---------------------------------------------------------------- phones and other apps (CalDAV, dav/index.php), as in SavContacts
  const devices = () => {
    const box = h('div.stack', skeleton('panel', { n: 6 }));
    const draw = (d) => {
      const list = d.passwords.length
        ? d.passwords.map((x) => row(x.name, x.used ? t('dav_used', { w: when(x.used) }) : t('dav_never'), btn(t('dav_revoke'), { size: 'sm', appearance: 'outline', icon: 'trash', onclick: async () => {
          if (!(await confirm(t('dav_revoke_q', { n: x.name }), t('dav_revoke_t'), t('dav_revoke')))) return;
          try { draw({ ...d, passwords: (await api('cal.dav.revoke', { id: x.id })).passwords }); } catch (e) { fail(e); }
        } })))
        : [h('div.orow', h('div.orow-t', h('small', t('dav_none'))))];
      put(box, section(t('g_devices'), t('g_devices_t'),
        row(t('dav_server'), t('dav_server_t'), h('div.prow', h('code.dcode', d.url), iconBtn('copy', t('copy'), () => copyText(d.url)))),
        row(t('dav_user'), t('dav_user_t'), h('div.prow', h('code.dcode', d.user), iconBtn('copy', t('copy'), () => copyText(d.user))))),
      h('div.osec', h('div.prow.wrap', h('h2', t('dav_passwords')), h('span.grow'), primary(t('dav_new'), { size: 'sm', icon: 'plus', onclick: () => newPassword(d) })),
        h('p.muted', t('dav_passwords_t')), h('sav-card.ocard', { appearance: 'outlined' }, h('div.orows', list))),
      h('div.osec', h('h2', t('dav_how')), h('p.muted', t('dav_what')), h('sav-card.ocard', { appearance: 'outlined' }, h('div.orows',
        row('iPhone · iPad · Mac', t('dav_ios'), null), row('Android', t('dav_android'), null), row('Thunderbird', t('dav_tb'), null)))));
    };
    /** A new password: shown once, with a button that tries it on this server (the hosting must let WebDAV through). */
    const newPassword = (d) => {
      const name = h('sav-input', { label: t('dav_device'), placeholder: t('dav_device_ph'), maxlength: 60, autofocus: true });
      name.addEventListener('keydown', (e) => e.stopPropagation());
      dialog({ title: t('dav_new'), width: '28rem', body: h('div.form', h('p.muted', t('dav_new_t')), name), actions: [{ label: t('cancel') }, { label: t('create'), primary: true, run: async () => {
        const r = await api('cal.dav.password', { name: name.value });
        draw({ ...d, passwords: r.passwords });
        showPassword(d, r.password);
      } }] });
    };
    const showPassword = (d, pw) => {
      const out = h('div.dtest');
      const test = async () => {
        put(out, h('sav-spinner'));
        const auth = 'Basic ' + btoa(String.fromCharCode(...new TextEncoder().encode(d.user + ':' + pw)));
        let code = 0;
        try { code = (await fetch('dav/', { method: 'PROPFIND', headers: { Authorization: auth, Depth: '0', 'Content-Type': 'application/xml', 'X-SavCalendar-Test': '1' }, body: '<?xml version="1.0"?><d:propfind xmlns:d="DAV:"><d:prop><d:current-user-principal/></d:prop></d:propfind>', cache: 'no-store', credentials: 'omit' })).status; } catch { code = -1; }
        const ok = code === 207;
        put(out, h('sav-alert', { variant: ok ? 'success' : 'danger', appearance: 'soft' }, ok ? t('dav_test_ok') : code === 401 ? t('dav_test_auth') : [405, 501, 403, 400].includes(code) ? t('dav_test_method', { c: code }) : t('dav_test_other', { c: code })));
      };
      dialog({ title: t('dav_ready'), width: '30rem', body: h('div.form', h('p', t('dav_ready_t')), h('div.prow', h('code.dpw', pw), iconBtn('copy', t('copy'), () => copyText(pw))),
        h('div.orows.dsum', row(t('dav_server'), null, h('code.dcode', d.url)), row(t('dav_user'), null, h('code.dcode', d.user))), btn(t('dav_test'), { icon: 'refresh-cw', size: 'sm', onclick: test }), out),
        actions: [{ label: t('done'), primary: true }] });
    };
    api('cal.dav').then(draw).catch((e) => { fail(e); put(box, empty('circle-alert', t('err_server'), '')); });
    return box;
  };

  const SECTIONS = [['account', 'user', t('g_account'), account], ['calendar', 'calendar-days', t('g_calendar'), calendar], ['office', 'grip', t('with_office'), office], ['devices', 'monitor-smartphone', t('g_devices'), devices], ['look', 'palette', t('look_app'), look], ['data', 'database', t('your_data'), data]];
  const tabs = h('sav-tabs.otabs', { placement: mobile() ? null : 'start', active: SECTIONS.some((s) => s[0] === want) ? want : 'account' }, SECTIONS.map(([k, ic, label, body]) => h('sav-tab', { name: k, label, icon: ic }, body())));
  tabs.addEventListener('sav-tab-show', (e) => history.replaceState(null, '', '#/settings/' + e.detail.name));

  put(root, h('div.home.setp', h('header.htop', brand(), h('div.spacer'), userMenu()),
    h('main.smain', h('div.shd', h('h1', t('settings'))), h('p.muted', t('settings_t')), tabs), credit()));
  document.title = t('settings') + ' – SavCalendar';
}
