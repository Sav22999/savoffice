/**
 * The settings of SavPhotos, arranged as those of SavDrive (tabs on the side, rows in a card): the account (the one of
 * SavDrive) first, then which photos, the grid, the look and the data.
 */
import { btn, confirm, dialog, errText, fail, h, mobile, put, select, toast, toggle } from './ui.js';
import { TYPE_KEYS } from './grid.js';
import { FMTS, fmtName } from './library.js';
import { getLang, setLang, t } from './i18n.js';
import { S, API, api, driveUrl } from './store.js';
import { brand, credit, go, homeDefs, keepVersions, prefs, setKeepVersions, setPrefs, signOut, userMenu } from './account.js';
import { SCANS, reshare } from './share.js';

// the precisions of recognition, from the default to the least strict (LEVELS in match.js)
const MATCH = ['auto', 'strictest', 'strict', 'balanced', 'loose'];

export function settingsScreen(root, want = '') {
  const u = S.user, p = prefs(), md = { size: 'sm' };
  const saved = () => toast(t('settings_saved'), 'success');
  const save = (x, quiet) => setPrefs(x).then(() => { if (!quiet) saved(); }).catch(fail);
  const row = (label, help, control) => h('div.orow', h('div.orow-t', h('b', label), help ? h('small', help) : null), h('div.orow-c', control));
  const section = (title, text, ...rows) => h('div.osec', h('h2', title), text ? h('p.muted', text) : null, h('sav-card.ocard', { appearance: 'outlined' }, h('div.orows', rows.filter(Boolean))));
  const small = (label, o) => btn(label, { size: 'sm', appearance: 'outline', ...o });

  const photos = () => section(t('s_photos'), t('s_source_t'),
    row(t('s_source'), p.source !== 'all' ? t('s_folder_t') : t('s_all_t'), select(null, [['folder', t('s_folder')], ['all', t('s_all')]], p.source === 'all' ? 'all' : 'folder', (v) => save({ source: v }), { ...md, 'aria-label': t('s_source') })),
    row(t('grid_size'), t('s_size_t'), select(null, [['s', t('size_s')], ['m', t('size_m')], ['l', t('size_l')]], p.size || 'm', (v) => save({ size: v }), { ...md, 'aria-label': t('grid_size') })),
    row(t('file_types'), t('s_types_t'), checks(FMTS, Array.isArray(p.types) ? p.types : FMTS, fmtName, (v) => save({ types: v.length === FMTS.length ? undefined : v }), true)),
    // how the switch «Keep what it had as a version» starts, when a photo is replaced (../../assets/savoffice/keepver.js)
    row(t('keep_versions'), t('keep_versions_t'), (() => { const s = h('sav-switch', { checked: keepVersions() || null, 'aria-label': t('keep_versions') }); s.addEventListener('change', () => setKeepVersions(s.checked).catch((e) => { s.checked = !s.checked; fail(e); })); return s; })()));

  /** Checkboxes, one for each kind of file; least: at least one stays on. */
  function checks(keys, on, name, done, least) {
    const box = h('div.ochecks', keys.map((k) => h('sav-checkbox', { value: k, checked: on.includes(k) || null, size: 'sm' }, name(k))));
    box.addEventListener('change', (e) => {
      const v = [...box.querySelectorAll('sav-checkbox')].filter((c) => c.checked).map((c) => c.value || c.getAttribute('value'));
      if (least && !v.length) { e.target.checked = true; return; }
      done(v);
    });
    return box;
  }

  // the label of the kind of file at the top of each photo (JPEG, PNG, HEIC, RAW, JPEG+RAW…): for the kinds chosen, all unless changed
  const labels = () => section(t('s_labels'), t('s_labels_t'),
    row(t('s_labels_show'), t('s_labels_show_t'), checks(TYPE_KEYS.map((k) => k[0]), Array.isArray(p.badges) ? p.badges : TYPE_KEYS.map((k) => k[0]), (k) => TYPE_KEYS.find((x) => x[0] === k)[1] || t('t_' + k), (v) => save({ badges: v }))));

  const sw = (label, on, fn) => { const x = toggle(null, on, fn); x.setAttribute('aria-label', label); return x; };
  // the copies and the faces: both on unless turned off; the faces found go away when it is turned off
  const smart = () => {
    // the photos said not to be copies of each other ("Don't report again"): how many pairs, and reporting them again
    const ignored = h('div.orow', { hidden: true });
    api('photos.dupes.ignored').then(({ pairs }) => {
      if (!pairs) return;
      const help = h('small', t(pairs === 1 ? 's_ignored_t1' : 's_ignored_t', { n: pairs }));
      const reset = btn(t('s_ignored_reset'), { size: 'sm', appearance: 'outline', icon: 'eye', onclick: async () => { await api('photos.dupes.unignore', { all: true }).catch(fail); toast(t('s_ignored_done'), 'success'); ignored.hidden = true; } });
      put(ignored, h('div.orow-t', h('b', t('s_ignored')), help), h('div.orow-c', reset));
      ignored.hidden = false;
    }).catch(() => {});
    const faces = sw(t('s_faces'), p.faces !== false, async (on) => {
      if (!on) {
        if (!(await confirm(t('faces_off_q'), t('faces_off_qt'), t('turn_off')))) { faces.checked = true; return; }
        await api('photos.faces.reset', {}).catch(fail);
      }
      await save({ faces: on });
      rescan.hidden = recog.hidden = match.hidden = relevel.hidden = !on;
      if (on) import('./faces.js').then((m) => m.kickFaces()).catch(() => {});
    });
    // every photo looked at again for faces (a better search, or faces missed): the names and the faces chosen by hand stay
    const rescan = row(t('s_rescan'), t('s_rescan_t'), btn(t('s_rescan_btn'), { size: 'sm', appearance: 'outline', icon: 'scan-face', onclick: async () => {
      if (!(await confirm(t('rescan_q'), t('rescan_qt'), t('s_rescan_btn'), false))) return;
      const r = await api('photos.faces.rescan', {}).catch(fail);
      if (!r) return;
      toast(t('rescan_started', { n: (r.photos || 0).toLocaleString((getLang() === 'it' ? 'it-IT' : 'en-GB')) }), 'success', { duration: 7000 });
      import('./faces.js').then((m) => m.kickFaces(true)).catch(() => {});
    } }));
    rescan.classList.add('osub');
    rescan.hidden = p.faces === false;
    // who decides whose each face is: this browser (match.js, the default) or the server (as up to 1.2.10). The faces are
    // found in the browser either way; the help under it says what each one gives and costs
    const where = () => (prefs().recog === 'server' ? 'server' : 'device');
    const recog = row(t('s_recog'), t('recog_' + where() + '_t'), select(null, ['device', 'server'].map((k) => [k, t('recog_' + k)]), where(), (v) => {
      recog.querySelector('.orow-t small').textContent = t('recog_' + v + '_t');
      save({ recog: v });
    }, { ...md, 'aria-label': t('s_recog') }));
    recog.classList.add('osub');
    recog.hidden = p.faces === false;
    // how strict matching a face to a person is (match.js, LEVELS): Auto unless chosen. It counts for the
    // photos looked at from now on; "Check the people already found" applies it to the faces already given to a person
    const level = () => (MATCH.includes(prefs().match) ? prefs().match : 'auto');
    const match = row(t('s_match'), t('match_' + level() + '_t'), select(null, MATCH.map((k) => [k, t('match_' + k)]), level(), (v) => {
      match.querySelector('.orow-t small').textContent = t('match_' + v + '_t');
      save({ match: v });
    }, { ...md, 'aria-label': t('s_match') }));
    match.classList.add('osub');
    match.hidden = p.faces === false;
    const relevel = row(t('s_relevel'), t('s_relevel_t'), btn(t('s_rescan_btn'), { size: 'sm', appearance: 'outline', icon: 'users', onclick: async () => {
      if (!(await confirm(t('relevel_q'), t('relevel_qt', { level: t('match_' + level()) }), t('s_rescan_btn'), false))) return;
      try {
        // decided in this browser (match.js), a part at a time
        const { moved, asked } = await (await import('./match.js')).relevel();
        const n = moved.toLocaleString((getLang() === 'it' ? 'it-IT' : 'en-GB'));
        toast(moved ? t(moved === 1 ? 'relevel_done_1' : 'relevel_done', { n }) + (asked ? ' ' + t(asked === 1 ? 'relevel_asked_1' : 'relevel_asked', { n: asked.toLocaleString((getLang() === 'it' ? 'it-IT' : 'en-GB')) }) : '') : t('relevel_done_0'), 'success', { duration: 8000 });
      } catch (err) { fail(err); }
    } }));
    relevel.classList.add('osub');
    relevel.hidden = p.faces === false;
    // recognition from zero for what is chosen (people, animals, kinds of photo), with the corrections by hand of it. Cannot
    // be undone: a box to tick before the button works. Not a sub-row of the faces: it is about all three
    const wipe = row(t('s_wipe'), t('s_wipe_t'), btn(t('s_wipe_btn'), { size: 'sm', appearance: 'outline', variant: 'danger', icon: 'trash-2', onclick: () => wipeAll() }));
    async function wipeAll() {
      const { people = [] } = await api('photos.people').catch(() => ({}));
      const named = people.filter((x) => x.name || x.me).length;
      const pick = (k, label, help) => h('div.wpick', h('sav-checkbox', { checked: true, 'data-k': k }, label), h('small', help));
      const list = h('div.wpicks', pick('faces', t('wipe_faces'), people.length ? t(named === 1 ? 'wipe_count_1' : 'wipe_count', { n: people.length, k: named }) : t('wipe_faces_t')),
        pick('animals', t('wipe_animals'), t('wipe_animals_t')), pick('cats', t('wipe_cats'), t('wipe_cats_t')));
      const sure = h('sav-checkbox', {}, t('wipe_sure'));
      const chosen = () => Object.fromEntries([...list.querySelectorAll('sav-checkbox')].map((c) => [c.dataset.k, !!c.checked]));
      const d = dialog({
        title: t('wipe_q'), width: '32rem',
        body: [h('p', t('wipe_qt')), list, h('hr.wsep'), sure],
        actions: [{ label: t('cancel') }, {
          label: t('s_wipe_btn'), danger: true, run: async () => {
            const w = chosen();
            if (!sure.checked || !Object.values(w).some(Boolean)) return false;
            await api('photos.faces.wipe', w);
            toast(t('wipe_done'), 'success', { duration: 7000 });
            const q = prefs();
            if (w.faces && q.faces !== false) import('./faces.js').then((m) => m.kickFaces(true)).catch(() => {});
            if (w.animals && q.animals !== false) import('./animals.js').then((m) => m.kickAnimals(true)).catch(() => {});
            if (w.cats && q.cats !== false) import('./cats.js').then((m) => m.kickCats(true)).catch(() => {});
          },
        }],
      });
      const go = [...d.querySelectorAll('sav-button')].pop();
      const check = () => { go.disabled = !sure.checked || !Object.values(chosen()).some(Boolean); };
      check();
      d.addEventListener('change', check);
    }
    // the animals: on unless turned off; the animals found go away when it is turned off
    const animals = sw(t('s_animals'), p.animals !== false, async (on) => {
      if (!on) {
        if (!(await confirm(t('animals_off_q'), t('animals_off_qt'), t('turn_off')))) { animals.checked = true; return; }
        await api('photos.animals.reset', {}).catch(fail);
      }
      await save({ animals: on });
      arescan.hidden = !on;
      if (on) import('./animals.js').then((m) => m.kickAnimals(true)).catch(() => {});
    });
    // every photo looked at again for animals: what was found stays until each photo is looked at again
    const arescan = row(t('s_arescan'), t('s_arescan_t'), btn(t('s_rescan_btn'), { size: 'sm', appearance: 'outline', icon: 'paw-print', onclick: async () => {
      if (!(await confirm(t('arescan_q'), t('arescan_qt'), t('s_rescan_btn'), false))) return;
      const r = await api('photos.animals.rescan', {}).catch(fail);
      if (!r) return;
      toast(t('arescan_started', { n: (r.photos || 0).toLocaleString((getLang() === 'it' ? 'it-IT' : 'en-GB')) }), 'success', { duration: 7000 });
      import('./animals.js').then((m) => m.kickAnimals(true)).catch(() => {});
    } }));
    arescan.classList.add('osub');
    arescan.hidden = p.animals === false;
    // the kinds of photo: on unless turned off; the kinds seen go away when it is turned off
    const cats = sw(t('s_cats'), p.cats !== false, async (on) => {
      if (!on) {
        if (!(await confirm(t('cats_off_q'), t('cats_off_qt'), t('turn_off')))) { cats.checked = true; return; }
        await api('photos.cats.reset', {}).catch(fail);
      }
      await save({ cats: on });
      crescan.hidden = !on;
      if (on) import('./cats.js').then((m) => m.kickCats(true)).catch(() => {});
    });
    const crescan = row(t('s_crescan'), t('s_crescan_t'), btn(t('s_rescan_btn'), { size: 'sm', appearance: 'outline', icon: 'shapes', onclick: async () => {
      if (!(await confirm(t('crescan_q'), t('crescan_qt'), t('s_rescan_btn'), false))) return;
      const r = await api('photos.cats.rescan', {}).catch(fail);
      if (!r) return;
      toast(t('crescan_started', { n: (r.photos || 0).toLocaleString((getLang() === 'it' ? 'it-IT' : 'en-GB')) }), 'success', { duration: 7000 });
      import('./cats.js').then((m) => m.kickCats(true)).catch(() => {});
    } }));
    crescan.classList.add('osub');
    crescan.hidden = p.cats === false;
    // how the recognitions share this device (share.js): together, faces first (50/25/25), or the faces before the others;
    // and those paused
    const ord = p.scanOrder === 'faces' ? 'faces' : 'share';
    const order = row(t('s_scan'), t('scan_' + ord + '_t'), select(null, [['share', t('scan_share')], ['faces', t('scan_faces')]], ord, (v) => {
      order.querySelector('.orow-t small').textContent = t('scan_' + v + '_t');
      save({ scanOrder: v });
      reshare();
    }, { ...md, 'aria-label': t('s_scan') }));
    const pause = row(t('s_pause'), t('s_pause_t'), checks(SCANS, Array.isArray(p.scanPaused) ? p.scanPaused : [], (k) => t('scan_n_' + k), (v) => { save({ scanPaused: v }); reshare(); }));
    // where the memories are: also on top of Photos, or only in their own page (Memories in the menu)
    // what is not shown again among the memories: a list, each shown again with a tap
    const memHidden = row(t('s_mem_hidden'), t('s_mem_hidden_t'), btn(t('s_mem_hidden_btn'), { size: 'sm', appearance: 'outline', icon: 'eye', onclick: () => hiddenMemories() }));
    memHidden.classList.add('osub');
    memHidden.hidden = p.memories === false;
    const memHome = row(t('s_mem_home'), t('s_mem_home_t'), sw(t('s_mem_home'), p.memoriesHome !== false, (on) => save({ memoriesHome: on })));
    memHome.classList.add('osub');
    memHome.hidden = p.memories === false;
    return section(t('s_smart'), t('s_smart_t'),
      row(t('s_memories'), t('s_memories_t'), sw(t('s_memories'), p.memories !== false, (on) => { memHome.hidden = !on; memHidden.hidden = !on; save({ memories: on }); import('./memories.js').then((m) => m.forgetMemories()).catch(() => {}); })),
      memHome,
      memHidden,
      row(t('s_dupes'), t('s_dupes_t'), sw(t('s_dupes'), p.dupes !== false, (on) => save({ dupes: on }))),
      ignored,
      row(t('s_faces'), t('s_faces_t'), faces),
      recog,
      match,
      relevel,
      rescan,
      row(t('s_animals'), t('s_animals_t'), animals),
      arescan,
      row(t('s_cats'), t('s_cats_t'), cats),
      crescan,
      order,
      pause,
      wipe,
      row(t('s_face_contacts'), t('s_face_contacts_t'), sw(t('s_face_contacts'), p.faceContacts !== false, (on) => save({ faceContacts: on }))));
  };

  // the maps: drawn here (nothing leaves SavOffice) unless OpenStreetMap is chosen, which is more detailed
  const maps = () => section(t('s_maps'), null,
    row(t('s_osm'), t('s_osm_t'), sw(t('s_osm'), p.osm === true, (on) => save({ osm: on }))));

  const look = () => {
    const HOME = window.SavOffice?.home;
    const theme = h('sav-theme-choice', { value: p.theme || u.prefs?.theme || 'auto', appearance: 'buttons', size: 'sm', 'aria-label': t('theme') });
    theme.addEventListener('change', (e) => save({ theme: e.detail?.value ?? theme.value }, true));
    return section(t('s_look'), null, row(t('theme'), t('s_theme_t'), theme),
      row(t('language'), t('s_lang_t'), select(null, [['it', 'Italiano'], ['en', 'English']], getLang(), async (v) => { setLang(v); u.lang = v; await api('auth.profile', { lang: v }).catch(fail); go('#/settings/look'); }, { ...md, 'aria-label': t('language') })),
      // the places of the side menu: which are pinned, in which order (the others under «More sections»)
      HOME ? row(HOME.text('label'), HOME.text('help'), small(HOME.text('customise'), { icon: HOME.icon(), onclick: () => HOME.dialog('savphotos', homeDefs()) })) : null);
  };

  const account = () => section(t('g_account'), u.email,
    row(t('s_drive'), t('s_drive_t', { email: u.email }), small(t('open_drive_settings'), { icon: 'hard-drive', href: driveUrl('#/settings') })),
    row(t('sign_out'), null, small(t('sign_out'), { icon: 'log-out', onclick: () => signOut() })));

  // the account of SavOffice, the same in every app: deleted by SavDrive, which keeps it (auth.delete)
  const del = () => {
    const f = u.hasPassword ? h('sav-input', { label: t('password'), type: 'password', 'password-toggle': true, autocomplete: 'current-password' }) : null;
    dialog({ title: t('delete_account'), width: '28rem', body: h('div.form', h('p', t('delete_account_text')), f), actions: [{ label: t('cancel') }, { label: t('delete_forever'), danger: true, run: async () => { await api('auth.delete', { password: f?.value || '' }); await signOut(); } }] });
  };
  const data = () => section(t('s_account'), null,
    row(t('export_data'), t('export_data_t'), small(t('export_data'), { icon: 'download', href: API + '?r=photos.export', download: 'savphotos-data.json' })),
    u.master ? null : row(t('delete_account'), t('delete_account_short'), btn(t('delete_account'), { icon: 'trash-2', variant: 'danger', appearance: 'soft', size: 'sm', onclick: del })));

  const SECTIONS = [['account', 'user', t('g_account'), account], ['photos', 'images', t('s_photos'), () => [photos(), labels(), smart(), maps()]], ['look', 'palette', t('s_look'), look], ['data', 'database', t('s_account'), data]];
  const tabs = h('sav-tabs.otabs', { placement: mobile() ? null : 'start', active: SECTIONS.some((s) => s[0] === want) ? want : 'account' }, SECTIONS.map(([k, ic, label, body]) => h('sav-tab', { name: k, label, icon: ic }, body())));
  tabs.addEventListener('sav-tab-show', (e) => history.replaceState(null, '', '#/settings/' + e.detail.name));
  put(root, h('div.home.setp', h('header.htop', brand(), h('div.spacer'), userMenu()),
    h('main.smain', h('div.shd', h('h1', t('settings'))), tabs), credit()));
  document.title = t('settings') + ' – SavPhotos';
}

/** The memories not shown again: each one (a memory, a person, a place) shown again with a tap. */
async function hiddenMemories() {
  const list = h('div.mhlist');
  const label = (x) => (x.what === 'person' ? t('mem_hid_person', { name: x.name || t('add_name') }) : x.what === 'place' ? t('mem_hid_place', { place: x.value }) : t('mem_hid_one', { what: memKeyText(x.value) }));
  async function draw() {
    let r;
    try { r = await api('photos.memories.hidden'); } catch (e) { put(list, h('p.muted', errText(e))); return; }
    if (!r.hidden.length) { put(list, h('p.muted', t('mem_hid_none'))); return; }
    put(list, r.hidden.map((x) => h('div.mhrow', h('span', label(x)), btn(t('mem_show_again'), { size: 'sm', appearance: 'outline', icon: 'eye', onclick: async () => {
      await api('photos.memories.hide', { what: x.what, value: x.value, on: false }).catch(fail);
      import('./memories.js').then((m) => m.forgetMemories()).catch(() => {});
      draw();
    } }))));
  }
  dialog({ title: t('s_mem_hidden'), width: '30rem', body: list, actions: [{ label: t('close') }] });
  draw();
}
/** A memory hidden on its own, in words: its day, its trip, the person or people of it */
function memKeyText(k) {
  const [kind, rest] = [k.slice(0, k.indexOf(':')), k.slice(k.indexOf(':') + 1)];
  if (kind === 'day') return new Date(rest + 'T12:00:00').toLocaleDateString((getLang() === 'it' ? 'it-IT' : 'en-GB'), { day: 'numeric', month: 'long', year: 'numeric' });
  if (kind === 'trip') { const [, place, ym] = rest.split('|'); return `${place} · ${ym}`; }
  return t(kind === 'group' ? 'mem_together' : 'mem_people');
}

