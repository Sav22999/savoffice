/** Settings: a page of its own, one section at a time chosen on the side, as in the other apps of SavOffice. */
import { ask, btn, confirm, copyText, dialog, errText, fail, h, icon, mobile, primary, put, select, toast } from './ui.js';
import { getLang, setLang, t } from './i18n.js';
import { S, api, forgetThumbs } from './store.js';
import { PLACES, brand, credit, go, keepVersions, prefs, setKeepVersions, setPrefs, setUser, signOut, userMenu } from './account.js';
import { PREVIEW_KINDS, bytes, previewOn, spaceParts, unlimited } from './drive.js';

export function settingsScreen(root, want = '') {
  const u = S.user, p = prefs(), md = { size: 'sm' };
  const saved = () => toast(t('settings_saved'), 'success');
  const save = (x, quiet) => setPrefs(x).then(() => { if (!quiet) saved(); }).catch(fail);
  const row = (label, help, control) => h('div.orow', h('div.orow-t', h('b', label), help ? h('small', help) : null), h('div.orow-c', control));
  const section = (title, text, ...rows) => h('div.osec', h('h2', title), text ? h('p.muted', text) : null, h('sav-card.ocard', { appearance: 'outlined' }, h('div.orows', rows.filter(Boolean))));
  const small = (label, o) => btn(label, { size: 'sm', appearance: 'outline', ...o });

  const name = h('sav-input', { value: u.name, maxlength: 80, size: 'sm', 'aria-label': t('your_name') });
  name.addEventListener('change', async () => { if (!name.value.trim()) return; try { const r = await api('auth.profile', { name: name.value, lang: getLang() }); setUser({ ...r.user, prefs: prefs() }); saved(); } catch (e) { fail(e); } });
  const password = () => {
    const cur = h('sav-input', { label: t('current_pw'), type: 'password', 'password-toggle': true, autocomplete: 'current-password' }), pw = h('sav-input', { label: t('new_password'), type: 'password', 'password-toggle': true, autocomplete: 'new-password', help: t('pw_hint') });
    dialog({ title: t(u.hasPassword ? 'change_pw' : 'set_pw'), width: '26rem', body: h('div.form', u.hasPassword ? cur : null, pw), actions: [{ label: t('cancel') }, { label: t('save'), primary: true, run: async () => { const r = await api('auth.password', { current: cur.value, password: pw.value }); setUser({ ...r.user, prefs: prefs() }); u.hasPassword = true; saved(); } }] });
  };
  const account = () => section(t('g_account'), u.email,
    row(t('your_name'), t('name_t'), name),
    row(t('password'), t(u.hasPassword ? 'password_t' : 'password_none_t'), small(t(u.hasPassword ? 'change_pw' : 'set_pw'), { onclick: password })),
    window.Identity ? row(t('sign_in_ways'), t('sign_in_ways_t'), small(window.Identity.text('methods'), { icon: 'log-in', onclick: () => window.Identity.methods() })) : null,
    window.Identity ? row(window.Identity.text('two_step'), window.Identity.text('two_step_t'), small(window.Identity.text('two_step_go'), { icon: 'shield-check', onclick: () => window.Identity.twoStep() })) : null,
    window.Identity ? row(window.Identity.text('web_search'), window.Identity.text('web_search_t'), small(window.Identity.text('web_search_go'), { icon: 'search', onclick: () => window.Identity.webSearch() })) : null,
    row(t('sign_out'), t('sign_out_t'), small(t('sign_out'), { icon: 'log-out', onclick: () => signOut() })));

  const space = () => {
    const pc = u.quota ? Math.min(100, (u.used / u.quota) * 100) : 0;
    return section(t('space'), t('space_t'),
      h('div.orow', h('div.orow-t', h('b', unlimited(u.quota) ? t('space_used_unl', { used: bytes(u.used) }) + ' · ' + t('unlimited').toLowerCase() : t('space_used', { used: bytes(u.used), quota: bytes(u.quota) })), unlimited(u.quota) ? null : h('sav-progress-bar', { value: Math.max(pc, u.used ? 1 : 0), max: 100, 'aria-label': t('space') }), Object.keys(u.parts || {}).length ? h('ul.qparts', spaceParts(u.parts, u.sub)) : null, h('small', t('space_more')))),
      row(t('trash'), t('space_trash'), small(t('trash'), { icon: 'trash', onclick: () => go('#/trash') })),
      // the earlier versions of the files (assets/versions.js): their space, and a way to free it
      row(t('ver_space'), u.sub?.versions ? t('ver_space_t', { size: bytes(u.sub.versions) }) : t('ver_space_none'),
        u.sub?.versions ? small(t('ver_clear'), { icon: 'file-clock', onclick: () => import('./versions.js').then((m) => m.clearVersions((r) => { Object.assign(S.user, { used: r.used, quota: r.quota, parts: r.parts, sub: r.sub }); settingsScreen(root, 'space'); })).catch(fail) }) : null),
      // which files are missing or damaged on the server (assets/check.js); under it, when it was last done and what it found
      (() => {
        const last = h('small.chklast');
        const show = () => import('./check.js').then((m) => { last.textContent = m.lastCheckText(); }).catch(() => {});
        show();
        return row(t('chk_row'), h('span', t('chk_row_t'), ' ', last), small(t('chk_open'), { icon: 'file-search', onclick: () => import('./check.js').then((m) => m.checkDialog(show)).catch(fail) }));
      })());
  };

  const drive = () => section(t('g_drive'), null,
    row(t('view'), null, select(null, [['grid', t('v_grid')], ['list', t('v_list')]], p.view || (mobile() ? 'list' : 'grid'), (v) => save({ view: v }), { ...md, 'aria-label': t('view') })),
    row(t('sort'), null, select(null, ['name', 'updated', 'size'].map((k) => [k, t('sort_' + k)]), p.sort || 'name', (v) => save({ sort: v }), { ...md, 'aria-label': t('sort') })),
    // which kinds of files show what is inside them in the cards: one choice for each
    h('div.orow.pvkinds', h('div.orow-t', h('b', t('previews')), h('small', t('previews_t')),
      h('div.pvlist', { role: 'group', 'aria-label': t('previews') }, PREVIEW_KINDS.map((k) => {
        const c = h('sav-checkbox', { checked: previewOn(k) || null, help: t('pv_' + k + '_t') }, t('pv_' + k));
        c.addEventListener('change', () => save({ previews: Object.fromEntries(PREVIEW_KINDS.map((x) => [x, x === k ? !!c.checked : previewOn(x)])) }, true));
        return c;
      })))),
    row(t('create_office'), t('create_office_t'), (() => { const s = h('sav-switch', { checked: !p.hideOffice || null, 'aria-label': t('create_office') }); s.addEventListener('change', () => save({ hideOffice: !s.checked }, true)); return s; })()),
    // how the switch «Keep what it had as a version» starts, wherever a file is replaced (../../assets/savoffice/keepver.js)
    row(t('keep_versions'), t('keep_versions_t'), (() => { const s = h('sav-switch', { checked: keepVersions() || null, 'aria-label': t('keep_versions') }); s.addEventListener('change', () => setKeepVersions(s.checked).catch((e) => { s.checked = !s.checked; fail(e); })); return s; })()));

  const look = () => {
    const theme = h('sav-theme-choice', { value: p.theme || 'auto', appearance: 'buttons', size: 'sm', 'aria-label': t('theme') });
    theme.addEventListener('change', (e) => save({ theme: e.detail?.value ?? theme.value }, true));
    const HOME = window.SavOffice?.home; // the places of the side menu: which are pinned, in which order (the others under «More sections»)
    return section(t('look_app'), null, row(t('theme'), null, theme), row(t('language'), null, select(null, [['it', 'Italiano'], ['en', 'English']], getLang(), async (v) => { setLang(v); u.lang = v; await api('auth.profile', { lang: v }).catch(fail); go('#/settings/look'); }, { ...md, 'aria-label': t('language') })),
      HOME ? row(HOME.text('label'), HOME.text('help'), small(HOME.text('customise'), { icon: HOME.icon(), onclick: () => HOME.dialog('savdrive', PLACES()) })) : null);
  };

  // SavDrive in Finder, Windows and other apps (WebDAV: ../dav/index.php): the address, the email, a password per device
  const finder = () => {
    const box = h('div.osec', h('h2', t('dav_title')), h('p.muted', t('dav_text')), h('sav-skeleton', { style: 'width:100%;height:9rem' }));
    const desk = window.SavOfficeDesktop?.finder;
    let info = null;
    const when = (iso) => (iso ? new Date(iso).toLocaleString((getLang() === 'it' ? 'it-IT' : 'en-GB'), { dateStyle: 'medium', timeStyle: 'short' }) : t('dav_never'));
    const device = () => (/Mac/.test(navigator.platform) ? 'Mac' : /Win/.test(navigator.platform) ? 'Windows' : /iPhone|iPad/.test(navigator.userAgent) ? 'iPhone / iPad' : /Android/.test(navigator.userAgent) ? 'Android' : 'Linux');
    const newKey = async (name) => { const r = await api('dav.create', { name }); info.keys.push(r.item); return r.key; };
    const showKey = (key) => dialog({ title: t('dav_key_title'), width: '30rem', body: h('div.form', h('p', t('dav_key_text')),
      h('div.prow.linkrow', h('sav-input.davkey', { value: key, readonly: true, size: 'sm', class: 'grow', 'aria-label': t('dav_password') }), btn(t('copy'), { icon: 'copy', size: 'sm', onclick: () => copyText(key, t('dav_key_copied')) })),
      h('sav-alert', { variant: 'warning' }, t('dav_key_once'))), actions: [{ label: t('done'), primary: true }], onclose: draw });
    async function create() {
      const name = await ask(t('dav_new'), t('dav_device'), device(), t('create'));
      if (name === null) return;
      try { showKey(await newKey(name.trim() || device())); } catch (e) { fail(e); }
    }
    async function revoke(k) {
      if (!(await confirm(t('dav_revoke_q', { name: k.name || t('dav_unnamed') }), t('dav_revoke_t'), t('dav_revoke')))) return;
      try { await api('dav.revoke', { id: k.id }); info.keys = info.keys.filter((x) => x.id !== k.id); toast(t('dav_revoked'), 'success'); draw(); } catch (e) { fail(e); }
    }
    // SavOffice for Mac: connected and opened in Finder; the password of this Mac is made the first time and kept by the app.
    // While it goes on, a line says which step is happening (told by the app as each one starts) and for how long; an error
    // stays there with its reason and "Try again", never an endless spinner.
    const fst = h('div.davstatus', { role: 'status', 'aria-live': 'polite', hidden: true });
    let busy = false, clock = 0, fb = null; // fb: the button of the drawing on screen (draw() makes a new one)
    const stepLine = (name, since) => {
      const secs = h('span.davsecs');
      const tick = () => { secs.textContent = t('dav_secs', { n: Math.round((Date.now() - since) / 1000) }); };
      tick();
      clearInterval(clock);
      clock = setInterval(() => (fst.isConnected ? tick() : clearInterval(clock)), 1000);
      put(fst, h('sav-spinner'), h('span.davstep', t('dav_st_' + name)), secs);
      fst.hidden = false;
    };
    // once connected: under Locations Finder names a network drive after its server (www.savoffice.eu), which a page or an
    // app cannot change; in Favorites, where the person can drag it, it keeps its own name, SavDrive
    const tipLine = () => { clearInterval(clock); put(fst, h('sav-alert.davtip', { variant: 'neutral' }, icon('info', { slot: 'icon' }), t('dav_sidebar_tip'))); fst.hidden = false; };
    async function inFinder() {
      if (busy) return;
      busy = true;
      if (fb) fb.loading = true;
      const since = Date.now();
      const step = (name) => { if (busy && name) stepLine(name, since); };
      // the app answers in about 2 minutes at most (finder.js); past this, it is the app itself that is not answering
      let stuck;
      const late = new Promise((res) => { stuck = setTimeout(() => res({ ok: false, error: 'stuck' }), 180000); });
      const show = (key) => Promise.race([desk.show({ url: info.url, user: info.user, key }, step), late]);
      try {
        step('start'); // what an older SavOffice for Mac, which tells no steps, leaves on screen
        let r = await show();
        if (!r.ok && (r.error === 'need_key' || r.error === 'auth')) {
          step('newkey');
          r = await show(await newKey(t('dav_this_mac')));
        }
        if (!r.ok) throw Object.assign(new Error('dav_' + r.error), { code: 'dav_' + r.error });
        tipLine();
        toast(t('dav_in_finder'), 'success');
      } catch (e) {
        clearInterval(clock);
        const hint = { dav_cancelled: 'dav_hint_cancelled', dav_mount_timeout: 'dav_hint_window', dav_failed: 'dav_hint_window', dav_net: 'dav_hint_net', dav_timeout: 'dav_hint_net' }[e.code];
        put(fst, h('sav-alert.davfail', { variant: 'danger' }, h('b', errText(e)), hint ? h('div', t(hint)) : null,
          h('div.davfail-a', btn(t('dav_retry'), { size: 'sm', icon: 'refresh-cw', onclick: () => inFinder() }))));
        fst.hidden = false;
      } finally { clearTimeout(stuck); busy = false; draw(); }
    }
    function draw() {
      if (!info) return;
      const keys = info.keys.length ? info.keys.map((k) => h('div.orow.davrow', h('div.orow-t', h('b', k.name || t('dav_unnamed')), h('small', t('dav_made', { when: when(k.created) }) + ' · ' + t('dav_used', { when: when(k.used) }))),
        h('div.orow-c', btn(t('dav_revoke'), { size: 'sm', appearance: 'outline', variant: 'danger', icon: 'trash', onclick: () => revoke(k) }))))
        : [h('div.orow', h('div.orow-t', h('small', t('dav_none'))))];
      fb = desk ? primary(t('dav_show_finder'), { icon: 'hard-drive', size: 'sm', loading: busy || null }) : null;
      fb?.addEventListener('click', () => inFinder());
      put(box, h('h2', t('dav_title')), h('p.muted', t('dav_text')),
        h('sav-card.ocard', { appearance: 'outlined' }, h('div.orows',
          desk ? h('div.orow.davfinder', h('div.orow-t', h('b', t('dav_finder')), h('small', t('dav_finder_t')), fst), h('div.orow-c', fb)) : null,
          h('div.orow', h('div.orow-t', h('b', t('dav_address')), h('small.davurl', { 'data-select': true }, info.url)), h('div.orow-c', btn(t('copy'), { size: 'sm', appearance: 'outline', icon: 'copy', onclick: () => copyText(info.url, t('link_copied')) }))),
          h('div.orow', h('div.orow-t', h('b', t('dav_user')), h('small', { 'data-select': true }, info.user)), h('div.orow-c', btn(t('copy'), { size: 'sm', appearance: 'outline', icon: 'copy', onclick: () => copyText(info.user) }))),
          h('div.orow', h('div.orow-t', h('b', t('dav_passwords')), h('small', t('dav_passwords_t'))), h('div.orow-c', btn(t('dav_new'), { size: 'sm', appearance: 'outline', icon: 'plus', onclick: create }))),
          keys)),
        h('sav-details.davhow', { summary: t('dav_how'), appearance: 'plain' }, h('ul.davsteps', ['mac', 'win', 'linux', 'phone'].map((k) => h('li', h('b', t('dav_how_' + k + '_n')), ' ', t('dav_how_' + k)))),
          h('p', h('a', { href: '../help/savdrive/webdav/', target: '_blank', rel: 'noopener' }, t('dav_guide')))),
        h('p.muted.small', icon('info'), ' ', t('dav_note')));
    }
    fetch('api/?r=dav.list', { credentials: 'same-origin' }).then((r) => r.json()).then((r) => {
      if (!r.ok) throw Object.assign(new Error(r.error), { code: r.error });
      info = r;
      draw();
      // already connected (an older SavOffice for Mac has no state: then nothing is said)
      desk?.state?.({ url: info.url, user: info.user }).then((st) => { if (st?.connected && !busy && fst.hidden) tipLine(); }).catch(() => {});
    }).catch((e) => { put(box, h('h2', t('dav_title')), h('p.muted', errText(e))); });
    return box;
  };

  const del = () => {
    const f = u.hasPassword ? h('sav-input', { label: t('password'), type: 'password', 'password-toggle': true, autocomplete: 'current-password' }) : null;
    dialog({ title: t('delete_account'), width: '28rem', body: h('div.form', h('p', t('delete_account_text')), f), actions: [{ label: t('cancel') }, { label: t('delete_forever'), danger: true, run: async () => { await api('auth.delete', { password: f?.value || '' }); S.user = null; forgetThumbs(); go('#/welcome'); } }] });
  };
  const data = () => section(t('your_data'), t('your_data_t'),
    row(t('export_data'), t('export_data_t'), small(t('export_data'), { icon: 'download', href: 'api/?r=auth.export', download: 'savdrive-data.json' })),
    u.master ? null : row(t('delete_account'), t('delete_account_short'), btn(t('delete_account'), { icon: 'trash-2', variant: 'danger', appearance: 'soft', size: 'sm', onclick: del })));

  const SECTIONS = [['account', 'user', t('g_account'), account], ['space', 'hard-drive', t('space'), space], ['drive', 'folder', t('g_drive'), drive], ['finder', 'monitor-smartphone', t('dav_tab'), finder], ['look', 'palette', t('look_app'), look], ['data', 'database', t('your_data'), data]];
  const tabs = h('sav-tabs.otabs', { placement: mobile() ? null : 'start', active: SECTIONS.some((s) => s[0] === want) ? want : 'account' }, SECTIONS.map(([k, ic, label, body]) => h('sav-tab', { name: k, label, icon: ic }, body())));
  tabs.addEventListener('sav-tab-show', (e) => history.replaceState(null, '', '#/settings/' + e.detail.name));
  put(root, h('div.home.setp', h('header.htop', brand(), h('div.spacer'), userMenu()),
    h('main.smain', h('div.shd', h('h1', t('settings'))), tabs), credit()));
  document.title = t('settings') + ' – SavDrive';
}
