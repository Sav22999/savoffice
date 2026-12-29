/**
 * Settings: a page of its own, one section at a time chosen on the side (vertical tabs), as in the other apps of SavOffice.
 * Every setting of SavChats is kept in the archive, encrypted with the Vault like everything else (data.js setPrefs); only
 * the theme and how long the Vault stays open are also kept in this browser, to be used before it opens. The look of the
 * messages has a preview that follows every change.
 */
import { btn, confirm, dialog, fail, h, mobile, put, select, toast, face, hue } from './ui.js';
import { getLang, setLang, t } from './i18n.js';
import { S, api, download, size } from './store.js';
import { brand, credit, go, setUser, signOut, userMenu } from './account.js';
import { bottomBar, sections } from './shell.js';
import { AUTO, isOpen, lock, unlock, vaults } from './vault.js';
import { DEFAULTS, fmtId, pref, setPrefs } from './data.js';
import { nameIn, shareSwitch } from './contacts.js';
import { PLUS, plusItems, COLORS, WALLS, fmtTime, fmtStamp, inkOn, richText, ticks, ticksLegend, presenceLegend, lockedPane } from './chats.js';
import { fingerprint } from './crypto.js';

export async function settingsScreen(root, want = '') {
  const u = S.user, md = { size: 'sm' };
  const saved = () => toast(t('settings_saved'), 'success');
  const save = (x, quiet = true) => { setPrefs(x).then(() => { if (!quiet) saved(); }).catch(fail); };
  const row = (label, help, control) => h('div.orow', h('div.orow-t', h('b', label), help ? h('small', help) : null), h('div.orow-c', control));
  const section = (title, text, ...rows) => h('div.osec', h('h2', title), text ? h('p.muted', text) : null, h('sav-card.ocard', { appearance: 'outlined' }, h('div.orows', rows.filter(Boolean))));
  const small = (label, o) => btn(label, { size: 'sm', appearance: 'outline', ...o });
  const sw = (k, label, help) => { const s = h('sav-switch', { checked: pref(k) ? true : null, 'aria-label': label }); s.addEventListener('change', () => save({ [k]: s.checked })); return row(label, help, s); };
  // a tick that goes both ways: off (and not to be turned on here) while this account does not tell it to the others
  const both = (k, send, label, help) => {
    if (pref(send)) return sw(k, label, help);
    return row(label, t('tick_off_privacy'), h('sav-switch', { checked: null, disabled: true, 'aria-label': label }));
  };
  const pick = (k, label, help, options) => row(label, help, select(null, options, String(pref(k)), (v) => save({ [k]: /^\d+$/.test(v) ? +v : v }), { ...md, 'aria-label': label }));
  const open = isOpen();
  const needVault = (title) => h('div.osec', h('h2', title), h('sav-card.ocard', { appearance: 'outlined' }, h('div.orows', h('div', lockedPane()))));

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

  // ---------------------------------------------------------------- the look of the messages, with a preview
  const messages = () => {
    if (!open) return needVault(t('g_messages'));
    const pv = h('div.cview.preview');
    const drawPv = () => {
      const color = pref('bubble');
      pv.style.setProperty('--mine', color || 'var(--sav-color-primary)');
      pv.style.setProperty('--mine-ink', color ? inkOn(color) : 'var(--sav-color-on-primary)');
      if (color) pv.style.setProperty('--mine-read', inkOn(color) === '#fff' ? 'var(--sun)' : '#1f5fd1'); else pv.style.removeProperty('--mine-read');
      if (pref('theirs')) pv.style.setProperty('--theirs', pref('theirs')); else pv.style.removeProperty('--theirs');
      Object.assign(pv.dataset, { wall: pref('wall'), shape: pref('shape'), size: pref('size'), density: pref('density') });
      const at = Date.now() - 3 * 60000;
      const sample = (mine, text, st, ago, o = {}) => {
        const m = { me: mine, at: at + ago * 60000, st: 'sent', to: ['X'], dl: st >= 1 ? { X: 1 } : {}, rd: st >= 2 ? { X: 1 } : {} };
        if (st === -1) m.st = 'sending';
        const meta = h('span.bmeta', o.edited ? h('i', t('edited')) : null, pref('showTime') ? h('time', fmtStamp(m.at)) : null, mine ? ticks(m) : null);
        return h('div.msg', { class: mine ? 'me' : 'them', 'data-pv': mine ? 'me' : o.big ? 'big' : 'them' }, !mine && pref('avatars') && o.group ? face('Anna', hue('ANNA2345'), 30) : null,
          h('div.bcol', h('div.bub', !mine && pref('names') && o.group ? h('div.bname', { style: `--h:${hue('ANNA2345')}` }, 'Anna') : null, h('div.btext' + (o.big && pref('bigEmoji') ? '.bigemoji' : ''), richText(text)), meta)));
      };
      put(pv, h('div.vmsgs', h('div.vinner',
        pref('dateSep') ? h('div.vday', h('span', t('today'))) : null,
        sample(false, t('pv_1'), 0, 0, { group: true }),
        sample(true, t('pv_2'), 2, 1),
        sample(true, t('pv_3'), 1, 2, { edited: true }),
        sample(false, '🎉', 0, 2, { big: true, group: true }),
        sample(true, t('pv_4'), 0, 3),
        sample(true, t('pv_5'), -1, 3),
        pref('showTyping') ? h('div.msg.them.first.last', h('div.bcol', h('div.bub.dots', { title: t('typing') }, h('span.tdots', h('i'), h('i'), h('i'))))) : null)));
      // first and last of a group, as in a chat: the bubbles of the same side one after the other
      const ms = [...pv.querySelectorAll('.vinner > .msg[data-pv]')];
      ms.forEach((m, i) => { const same = (x) => x && x.dataset.pv === m.dataset.pv && m.dataset.pv !== 'big'; m.classList.toggle('first', !same(ms[i - 1])); m.classList.toggle('last', !same(ms[i + 1])); });
    };
    drawPv();
    addEventListener('ch-change', function f(e) { if (!pv.isConnected) { removeEventListener('ch-change', f); return; } if (e.detail === 'prefs') drawPv(); });
    const swatch = (k, val, label) => h('button.sw', { type: 'button', class: (pref(k) || '') === val ? 'on' : '', style: val ? `--c:${val}` : null, title: label, 'aria-label': label, onclick: (e) => { save({ [k]: val }); e.currentTarget.parentElement.querySelectorAll('.sw').forEach((x) => x.classList.toggle('on', x === e.currentTarget)); } }, val ? null : h('small', 'A'));
    const walls = h('div.walls', WALLS.map((w) => h('button.wsw', { type: 'button', 'data-wall': w, class: pref('wall') === w ? 'on' : '', title: t('wall_' + w), onclick: (e) => { save({ wall: w }); walls.querySelectorAll('.wsw').forEach((x) => x.classList.toggle('on', x === e.currentTarget)); } })));
    return h('div.osec.withpv', h('h2', t('g_messages')), h('p.muted', t('g_messages_t')),
      h('div.pvwrap', pv),
      h('sav-card.ocard', { appearance: 'outlined' }, h('div.orows',
        h('div.osub', t('ticks'), ' ', ticksLegend('bottom', false)),
        sw('tickSent', t('tick_sent'), t('tick_sent_t')),
        both('tickDelivered', 'sendDelivered', t('tick_delivered'), t('tick_delivered_t')),
        both('tickRead', 'sendRead', t('tick_read'), t('tick_read_t')),
        h('div.osub', t('time')),
        sw('showTime', t('show_time'), t('show_time_t')),
        pick('clock', t('clock'), t('clock_t'), [['auto', t('clock_auto')], ['24', t('clock_24')], ['12', t('clock_12')]]),
        sw('seconds', t('seconds'), t('seconds_t')),
        sw('showDate', t('show_date'), t('show_date_t')),
        sw('dateSep', t('date_sep'), t('date_sep_t')),
        h('div.osub', t('bubbles')),
        row(t('bubble_color'), t('bubble_color_t'), h('div.swatches', COLORS.map((c) => swatch('bubble', c, c || t('as_theme'))))),
        row(t('theirs_color'), t('theirs_color_t'), h('div.swatches', ['', '#e8edf5', '#e9f5ee', '#fbf0e4', '#f3e8f8', '#eef0f2'].map((c) => swatch('theirs', c, c || t('as_theme'))))),
        pick('shape', t('shape'), t('shape_t'), [['round', t('shape_round')], ['tail', t('shape_tail')], ['square', t('shape_square')]]),
        pick('size', t('text_size'), null, [['sm', t('size_sm')], ['md', t('size_md')], ['lg', t('size_lg')], ['xl', t('size_xl')]]),
        pick('density', t('density'), t('density_t'), [['cozy', t('density_cozy')], ['compact', t('density_compact')]]),
        row(t('wall'), t('wall_t'), walls),
        h('div.osub', t('in_groups')),
        sw('names', t('show_names'), t('show_names_t')),
        sw('avatars', t('show_avatars'), t('show_avatars_t')),
        sw('useContacts', t('use_contacts'), t('use_contacts_t')),
        h('div.osub', t('content')),
        pick('emoji', t('emoji_font'), t('emoji_font_t'), [['twemoji', 'Twemoji'], ['savemojis', 'SavEmojis Color'], ['noto', 'Noto Color Emoji'], ['system', t('emoji_system')]]),
        sw('bigEmoji', t('big_emoji'), t('big_emoji_t')),
        sw('linkify', t('linkify'), t('linkify_t')),
        sw('linkPreview', t('link_preview'), t('link_preview_t')),
        sw('osmMaps', t('osm_maps'), t('osm_maps_t')),
        pick('maps', t('maps'), t('maps_t'), [['osm', 'OpenStreetMap'], ['device', t('maps_device')], ['google', 'Google Maps'], ['apple', 'Apple Maps']]),
        row(t('reset_look'), t('reset_look_t'), small(t('reset'), { icon: 'rotate-ccw', onclick: async () => { const keys = ['tickSent', 'tickDelivered', 'tickRead', 'showTime', 'clock', 'seconds', 'showDate', 'dateSep', 'names', 'avatars', 'emoji', 'bigEmoji', 'linkPreview', 'bubble', 'theirs', 'shape', 'size', 'density', 'wall', 'linkify']; await setPrefs(Object.fromEntries(keys.map((k) => [k, DEFAULTS[k]]))); saved(); go('#/settings/messages'); } })))));
  };

  // ---------------------------------------------------------------- the order of the menu + (dragged by the handle, or Space and the arrows)
  const plusRow = () => {
    const box = h('div.plusbox');
    const draw = () => {
      const list = h('sav-sortable.plusorder', { grip: '', handle: 'grip', 'aria-label': t('plus_order') },
        plusItems().map((x) => {
          // the switch: shown in the menu or not (plusHidden)
          const on = h('sav-switch', { checked: x.hidden ? null : true, size: 'sm', 'aria-label': t('plus_show', { item: x.label() }), title: t('plus_show', { item: x.label() }) });
          const it = h('div.plusitem', { 'data-id': x.id, 'aria-label': x.label(), class: x.hidden ? 'off' : '' }, h('sav-icon', { name: x.icon, 'aria-hidden': 'true' }), h('span', x.label()), on);
          on.addEventListener('change', () => {
            const off = new Set(Array.isArray(pref('plusHidden')) ? pref('plusHidden') : []);
            on.checked ? off.delete(x.id) : off.add(x.id);
            it.classList.toggle('off', !on.checked);
            save({ plusHidden: PLUS.map((p) => p.id).filter((id) => off.has(id)) });
          });
          return it;
        }));
      list.addEventListener('sav-sort', (e) => save({ plusOrder: e.detail.order.filter((id) => PLUS.some((x) => x.id === id)) }));
      put(box, list);
    };
    draw();
    const reset = small(t('reset'), { icon: 'rotate-ccw', onclick: () => { save({ plusOrder: [], plusHidden: [] }); draw(); } });
    return h('div.orow.orow-wide', h('div.prow', h('div.orow-t', h('b', t('plus_order')), h('small', t('plus_order_t'))), reset), box);
  };
  // ---------------------------------------------------------------- chats: writing, files, the list
  const chats = () => (!open ? needVault(t('g_chats')) : section(t('g_chats'), t('g_chats_t'),
    sw('enter', t('enter_sends'), t('enter_sends_t')),
    pick('quickRec', t('quick_rec'), t('quick_rec_t'), [['voice', t('voice_msg')], ['video', t('vmsg_menu')], ['none', t('quick_none')]]),
    plusRow(),
    sw('preview', t('list_preview'), t('list_preview_t')),
    pick('photo', t('photo_quality'), t('photo_quality_t'), [['standard', t('photo_standard')], ['original', t('photo_original')]]),
    row(t('files_space'), t('files_space_t'), h('span', `${size(S.space.used || 0)} / ${size(S.space.total || 0)}`))));

  // ---------------------------------------------------------------- privacy: what the others learn
  const privacy = () => {
    if (!open) return needVault(t('g_privacy'));
    const nickIn = nameIn({ 'aria-label': t('nick') });
    // the status shown to the contacts (both ways: who hides it sees nobody's), and which one
    const presSel = select(null, [['auto', t('my_pres_auto')], ['busy', t('pres_busy')], ['offline', t('my_pres_off')]], pref('presence'), (v) => save({ presence: v }), { ...md, 'aria-label': t('my_pres'), disabled: pref('sharePresence') ? null : true });
    const presSw = h('sav-switch', { checked: pref('sharePresence') ? true : null, 'aria-label': t('share_pres') });
    presSw.addEventListener('change', () => { save({ sharePresence: !!presSw.checked }); presSel.disabled = !presSw.checked; });
    return section(t('g_privacy'), t('g_privacy_t'),
      row(t('share_name'), t('share_name_t'), shareSwitch(nickIn)),
      row(t('nick'), t('nick_t'), nickIn),
      row(h('span', t('share_pres'), ' ', presenceLegend('bottom')), t('share_pres_t'), presSw),
      row(t('my_pres'), t('my_pres_t'), presSel),
      sw('sendDelivered', t('send_delivered'), t('send_delivered_t')),
      sw('sendRead', t('send_read'), t('send_read_t')),
      sw('sendTyping', t('send_typing'), t('send_typing_t')),
      sw('showTyping', t('show_typing'), t('show_typing_t')),
      row(t('blocked_list'), t('blocked_list_t'), h('span', String([...S.contacts.values()].filter((c) => c.blocked).length))));
  };

  // ---------------------------------------------------------------- notifications
  const notifications = () => {
    if (!open) return needVault(t('g_notify'));
    const can = 'Notification' in window;
    const s = h('sav-switch', { checked: pref('notify') && can && Notification.permission === 'granted' ? true : null, disabled: can ? null : true, 'aria-label': t('notify') });
    s.addEventListener('change', async () => {
      if (s.checked && Notification.permission !== 'granted') {
        const p = await Notification.requestPermission().catch(() => 'denied');
        if (p !== 'granted') { s.checked = false; toast(t('notify_denied'), 'neutral'); return; }
      }
      save({ notify: s.checked }, false);
    });
    return section(t('g_notify'), t('g_notify_t'),
      row(t('notify'), t(can ? 'notify_t' : 'notify_none'), s),
      sw('notifyText', t('notify_text'), t('notify_text_t')),
      sw('sound', t('sound'), t('sound_t')),
      h('sav-alert', { variant: 'neutral', appearance: 'soft' }, h('sav-icon', { name: 'info', slot: 'icon' }), t('notify_open_only')));
  };

  // ---------------------------------------------------------------- security: the Vault, the ID, the keys
  const security = async () => {
    const fp = open && S.me?.pub ? await fingerprint(S.me.pub) : '';
    return section(t('g_security'), t('g_security_t'),
      h('sav-alert', { variant: 'neutral', appearance: 'soft', class: 'shared' }, h('sav-icon', { name: 'lock-keyhole', slot: 'icon' }), t('sec_how')),
      row(t('autolock'), t('autolock_t'), select(null, AUTO.map((m) => [String(m), m >= 60 ? t(m === 60 ? 'hour_1' : 'hour_n', { n: m / 60 }) : t('min_n', { n: m })]), String(pref('lock')), (v) => { if (open) save({ lock: +v }); else { try { localStorage.setItem('savchats-look', JSON.stringify({ ...JSON.parse(localStorage.getItem('savchats-look') || '{}'), lock: +v })); } catch { /* private */ } } }, { ...md, 'aria-label': t('autolock') })),
      row(t(open ? 'vault_open' : 'vault_closed'), t(open ? 'vault_open_t' : 'vault_closed_t'), open ? small(t('lock'), { icon: 'lock', onclick: () => { lock(); go('#/settings/security'); } }) : small(t('va_unlock'), { icon: 'lock-open', onclick: async () => { if (await unlock()) go('#/settings/security'); } })),
      S.me?.id ? row(t('my_id'), t('my_id_short'), h('div.prow', h('code.idc', fmtId(S.me.id)), small(t('show'), { icon: 'qr-code', onclick: async () => (await import('./contacts.js')).myProfile() }))) : null,
      fp ? row(t('fingerprint'), t('fingerprint_t'), h('code.fpc', fp)) : null,
      row(t('vault_pin'), t('vault_pin_t'), h('div.prow.wrap', small(t('vault_change'), { icon: 'key-round', onclick: () => vaults.newPin() }), small(t('vault_new_rec'), { icon: 'refresh-cw', onclick: () => vaults.newRecoveryPassword() }))),
      row(t('vault_keys'), t('vault_keys_t'), small(t('vault_keys_go'), { icon: 'fingerprint-pattern', onclick: () => vaults.keys() })),
      row(t('forget'), t('forget_short'), btn(t('forget_go'), { icon: 'trash-2', variant: 'danger', appearance: 'soft', size: 'sm', onclick: async () => { const { forgetDialog } = await import('./contacts.js'); if (await forgetDialog()) go('#/'); } })));
  };

  // ---------------------------------------------------------------- look and language
  const lookApp = () => {
    const theme = h('sav-theme-choice', { value: pref('theme') || 'auto', appearance: 'buttons', size: 'sm', 'aria-label': t('theme') });
    theme.addEventListener('change', (e) => { const v = e.detail?.value ?? theme.value; if (open) save({ theme: v }); else { window.Sav?.setMode(v); try { localStorage.setItem('savchats-look', JSON.stringify({ ...JSON.parse(localStorage.getItem('savchats-look') || '{}'), theme: v })); } catch { /* private */ } } });
    const HOME = window.SavOffice?.home;
    return section(t('look_app'), null, row(t('theme'), null, theme), row(t('language'), null, select(null, [['it', 'Italiano'], ['en', 'English']], getLang(), async (v) => { setLang(v); u.lang = v; await api('auth.profile', { lang: v }).catch(fail); go('#/settings/look'); }, { ...md, 'aria-label': t('language') })),
      HOME ? row(HOME.text('label'), HOME.text('help'), small(HOME.text('customise'), { icon: HOME.icon(), onclick: () => HOME.dialog('savchats', sections()) })) : null);
  };

  // ---------------------------------------------------------------- data
  const del = () => {
    const f = u.hasPassword ? h('sav-input', { label: t('password'), type: 'password', 'password-toggle': true, autocomplete: 'current-password' }) : null;
    dialog({ title: t('delete_account'), width: '28rem', body: h('div.form', h('p', t('delete_account_text')), h('sav-alert', { variant: 'warning', appearance: 'soft' }, t('delete_chats_warn')), f), actions: [{ label: t('cancel') }, { label: t('delete_forever'), danger: true, run: async () => { await api('auth.delete', { password: f?.value || '' }); lock(); S.user = null; go('#/welcome'); } }] });
  };
  const data = () => section(t('your_data'), t('your_data_t'),
    open ? row(t('export_all'), t('export_all_short'), small(t('export_all'), { icon: 'file-down', onclick: async () => (await import('./backup.js')).exportDialog(null) })) : null,
    open ? row(t('import_title'), t('import_short'), small(t('import_pick'), { icon: 'archive-arrow-up', onclick: async () => (await import('./backup.js')).importDialog() })) : null,
    row(t('export_data'), t('export_data_t'), small(t('export_data'), { icon: 'download', onclick: async () => { try { const r = await fetch('api/?r=auth.export', { cache: 'no-store' }); if (!r.ok) throw Object.assign(new Error(), { code: 'server' }); download(await r.blob(), 'savchats-data.json'); } catch (e) { fail(Object.assign(e, { code: e.code || 'network' })); } } })),
    row(t('delete_account'), t('delete_account_short'), btn(t('delete_account'), { icon: 'trash-2', variant: 'danger', appearance: 'soft', size: 'sm', onclick: del })));

  const SECTIONS = [['account', 'user', t('g_account'), account], ['messages', 'message-square-text', t('g_messages'), messages], ['chats', 'messages-square', t('g_chats'), chats], ['privacy', 'eye-off', t('g_privacy'), privacy], ['notify', 'bell', t('g_notify'), notifications], ['security', 'lock-keyhole', t('g_security'), security], ['look', 'palette', t('look_app'), lookApp], ['data', 'database', t('your_data'), data]];
  const bodies = await Promise.all(SECTIONS.map(([, , , f]) => f()));
  const tabs = h('sav-tabs.otabs', { placement: mobile() ? null : 'start', active: SECTIONS.some((s) => s[0] === want) ? want : 'account' }, SECTIONS.map(([k, ic, label], i) => h('sav-tab', { name: k, label, icon: ic }, bodies[i])));
  tabs.addEventListener('sav-tab-show', (e) => history.replaceState(null, '', '#/settings/' + e.detail.name));

  put(root, h('div.home.setp', h('header.htop', brand(), h('div.spacer'), userMenu()),
    h('main.smain', h('div.shd', h('h1', t('settings'))) /* back to the chats: the logo, or the bar at the bottom on phones */, h('p.muted', t('settings_t')), tabs), credit(), document.documentElement.dataset.installed ? null : bottomBar('settings')));
  document.title = t('settings') + ' – SavChats';
}
