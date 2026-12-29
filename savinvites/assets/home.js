/**
 * The invitations of the account: a row of occasions to start a new one, then the invitations as cards (their look, the
 * day, who is coming, the new answers), with a search and a few sections on the side. As the homes of the other apps of
 * SavOffice.
 */
import { btn, confirm, copyText, dialog, drop as dropDown, dropBtn, empty, fail, h, icon, iconBtn, installed, item, mobile, primary, put, tile, toast } from './ui.js';
import { t, when } from './i18n.js';
import { S, api, drop, inviteHash, keep, shareLink, toTrash } from './store.js';
import { brand, commands, credit, go, prefs, setPrefs, userMenu } from './account.js';
import { GROUPS, KINDS, inkAccent, kindIcon, lookOf, model, onColor, patternCss } from './themes.js';
import { LOCAL_TZ, ZONES, fromLocalInput } from './time.js';
import { clock, longDay } from './invite.js';

/** A new invitation of a kind (its look and what it starts with), then its editor. extra: {title, starts} */
export async function createEvent(kind, extra = {}) {
  const m = model(kind), p = prefs();
  const settings = { ...m.settings };
  if (p.notifyNew) settings.notify = true;
  if (p.weatherNew === false) settings.weather = false;
  const r = await api('inv.create', { title: extra.title || m.title, descr: extra.descr || m.descr, tz: extra.tz || p.tz || LOCAL_TZ, theme: lookOf(kind), settings, items: m.items, parts: m.parts,
    starts: extra.starts || undefined, ends: extra.ends || undefined, place: extra.place || undefined, address: extra.address || undefined });
  if (p.calNew === false) await api('inv.save', { id: r.event.id, inCalendar: false }).catch(() => {});
  keep(r.event);
  go('#/e/' + r.event.id);
}

export const stateBadge = (e) => {
  const [variant, ic, key] = { draft: ['warning', 'pencil', 'st_draft'], open: ['success', 'send', 'st_open'], closed: ['neutral', 'door-closed', 'st_closed'], full: ['warning', 'users', 'st_full'], past: ['neutral', 'party-popper', 'st_past'], cancelled: ['danger', 'ban', 'st_cancelled'] }[e.state] || ['neutral', 'circle', 'st_open'];
  return h('sav-badge', { variant, appearance: 'soft', pill: true }, icon(ic, { style: 'margin-right:.25rem' }), t(key));
};

/** The day of an event in a few words: "Sat 20 Jun · 18:30" (on the clock of its zone). */
export const dayLine = (e) => (e.starts ? new Intl.DateTimeFormat(document.documentElement.lang === 'it' ? 'it-IT' : 'en-GB', { timeZone: e.tz, weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(e.starts)) + ' · ' + clock(e.starts, e.tz) : t('date_tbd'));

export function eventMenu(e, after = () => {}) {
  return () => [
    ['pencil', t('edit'), () => go('#/e/' + e.id)],
    ['users', t('see_guests'), () => go('#/g/' + e.id)],
    ['eye', t('preview'), () => window.open(inviteHash(e.id), '_blank', 'noopener')],
    e.status !== 'draft' ? ['link', t('copy_link'), () => copyText(shareLink(e.id), t('link_copied'))] : null,
    '-',
    ['copy-plus', t('duplicate'), async () => { const r = await api('inv.duplicate', { id: e.id }); keep(r.event); toast(t('duplicated'), 'success'); after(); }],
    // the star of the card, also from the menu (as in SavForms, SavSchedules and SavDocuments)
    ['star' + (e.starred ? '-off' : ''), t(e.starred ? 'unstar' : 'star'), async () => { try { keep((await api('inv.save', { id: e.id, starred: !e.starred })).event); } catch (err) { fail(err); } after(); }],
    ['download', t('download_savinv'), () => import('./files.js').then((m) => m.saveSavinv(e.id, false))],
    [e.archived ? 'inbox' : 'archive', t(e.archived ? 'unarchive' : 'archive'), async () => { const r = await api('inv.save', { id: e.id, archived: !e.archived }); keep(r.event); after(); }],
    // the people who organise it with the owner (only the owner shares)
    e.shared ? null : ['users-round', t('cohosts'), () => import('./cohosts.js').then((m) => m.cohostsDialog(e))],
    '-',
    // to the trash, as in the other apps: Undo in the message, and 30 days to restore it from Trash; a co-host takes it
    // away from their own list (it stays for the others)
    e.shared ? ['log-out', t('ch_leave'), async () => { if (!(await confirm(t('ch_leave'), t('ch_leave_t'), t('ch_leave')))) return; await api('inv.leave', { id: e.id }); drop(e.id); toast(t('ch_left'), 'success'); after(); }, { danger: true }]
      : ['trash', t('to_trash'), () => toTrash(e, after), { danger: true }],
  ];
}

/** The ⋮ of an invitation in the trash: back, or for good. */
export function trashMenu(e, after = () => {}) {
  return () => [
    ['rotate-ccw', t('restore'), async () => { keep((await api('inv.restore', { id: e.id })).event); toast(t('restored'), 'success'); after(); }],
    '-',
    ['trash-2', t('delete_forever'), async () => {
      const n = e.counts.yes + e.counts.maybe + e.counts.no + e.counts.wait;
      if (!(await confirm(t('delete_forever'), n ? t('delete_invite_guests', { n }) : t('delete_invite_text'), t('delete_forever')))) return;
      await api('inv.delete', { id: e.id }); drop(e.id); toast(t('deleted'), 'success'); after();
    }, { danger: true }],
  ];
}

/** A click on an invitation in the trash, as in SavDocuments and SavPdfs: it opens only once it is restored. */
async function askRestore(e, after) {
  if (!(await confirm(t('in_trash'), t('in_trash_t'), t('restore'), false))) return;
  try { keep((await api('inv.restore', { id: e.id })).event); toast(t('restored'), 'success'); } catch (err) { fail(err); }
  after();
}

/** New: a name and an occasion, then Create. As in SavForms; it is also "All occasions". */
/** What another app gave (#/new?…): when it starts and ends, as the moments the server keeps. A day alone starts at noon, on the clock of its zone. */
function given(w) {
  const tz = ZONES.includes(w.tz) ? w.tz : prefs().tz || LOCAL_TZ;
  const iso = (x) => (x && !Number.isNaN(Date.parse(x)) ? new Date(x).toISOString() : undefined);
  const starts = iso(w.start) || (/^\d{4}-\d{2}-\d{2}$/.test(w.day) ? fromLocalInput(w.day + 'T12:00', tz) : undefined);
  return { title: w.title.slice(0, 200), descr: w.descr.slice(0, 5000), place: w.place.slice(0, 200), address: w.address.slice(0, 400), tz, starts, ends: starts ? iso(w.end) : undefined };
}

export function newEvent(want) {
  const from = want && typeof want === 'object' ? given(want) : null;
  if (from) want = want.kind;
  let pick = KINDS.some((k) => k[0] === want) ? want : KINDS[0][0];
  const name = h('sav-input', { label: t('inv_name'), placeholder: t('untitled'), maxlength: 160, autofocus: !installed(), value: from?.title || '' }); // installed: the keyboard would cover the occasions
  // what came from the other app, said in the window: the date (and the place) the invitation will start with
  const note = from && (from.starts || from.place) ? h('sav-alert', { variant: 'primary', appearance: 'soft' }, icon('calendar-heart', { slot: 'icon' }), [from.starts ? longDay(from.starts, from.tz) + ' · ' + clock(from.starts, from.tz) : '', from.place].filter(Boolean).join(' · ')) : null;
  const findDate = from?.starts ? null : h('small.muted.ndate', t('no_date_yet'), ' ', h('a', { href: S.schedulesUrl + '#/new/poll', target: '_blank', rel: 'noopener' }, t('find_date')));
  const cards = {};
  const mark = () => Object.entries(cards).forEach(([k, c]) => c.classList.toggle('on', k === pick));
  const kindTile = ([k, ic, look]) => (cards[k] = tile(t('k_' + k), () => { pick = k; mark(); }, { class: 'qt mtile', style: `--c:${look.color};--b:${look.bg}` }, h('div.qpic', icon(ic)), h('div', h('strong', t('k_' + k)), h('small.muted', t('k_' + k + '_t')))));
  // the occasions in their groups, each with its title; a search and the groups as chips (as «All templates» of SavDocuments)
  KINDS.forEach(kindTile);
  const grid = h('div.mpick');
  let cat = 'all', qq = '';
  const fill = () => {
    const has = (k) => !qq || (t('k_' + k) + ' ' + t('k_' + k + '_t')).toLowerCase().includes(qq);
    const parts = GROUPS.filter(([g]) => cat === 'all' || g === cat).map(([g, ks]) => [g, ks.filter(has)]).filter(([, ks]) => ks.length);
    put(grid, parts.length ? parts.map(([g, ks]) => [h('h4.mgroup', t('kg_' + g)), ...ks.map((k) => cards[k])]).flat() : h('p.muted.mnone', t('nothing_found')));
  };
  const find = h('sav-input', { type: 'search', size: 'sm', clearable: true, placeholder: t('search_occasions'), 'aria-label': t('search_occasions') }, icon('search', { slot: 'prefix' }));
  find.addEventListener('keydown', (e) => e.stopPropagation());
  find.addEventListener('input', () => { qq = find.value.trim().toLowerCase(); fill(); });
  find.addEventListener('sav-clear', () => { qq = ''; fill(); });
  const chips = h('sav-chip-group', { 'aria-label': t('occasion'), required: true, value: 'all' }, h('sav-chip', { value: 'all', selected: true }, t('all_kinds')), GROUPS.map(([g]) => h('sav-chip', { value: g }, t('kg_' + g))));
  chips.addEventListener('change', (e) => { cat = e.detail?.value || chips.value || 'all'; fill(); });
  fill();
  mark();
  const d = dialog({ title: t('new_invite'), width: '50rem', body: h('div.form', note, name, h('div.mfind', h('span.flabel', t('occasion')), find, chips, grid), findDate), actions: [{ label: t('cancel') }, { label: t('create'), icon: 'plus', primary: true, run: () => createEvent(pick, { ...(from || {}), title: name.value.trim() }) }] });
  grid.addEventListener('dblclick', () => d.primary?.click());
}

/** The sections of the home, in their own order (v: the address, #/<v>), as in SavDocuments and SavSchedules; Recent is
 *  not pinned at first (SavOffice.home). Occasions is the page of every occasion to start from (the templates of the others). */
export const sections = () => [['all', '', 'your_invites', 'layout-grid'], ['recent', 'recent', 'recent', 'clock'], ['upcoming', 'upcoming', 'f_upcoming', 'calendar-heart'], ['drafts', 'drafts', 'f_drafts', 'pencil'], ['past', 'past', 'f_past', 'history'],
  ['shared', 'shared', 'f_shared', 'users-round'], ['starred', 'starred', 'f_starred', 'star'], ['archived', 'archived', 'f_archived', 'archive'], ['trash', 'trash', 'trash', 'trash']]
  .map(([id, v, k, ic]) => ({ id, v, icon: ic, label: t(k), short: id === 'all' ? t('your_invites_s') : null, keep: id === 'all' || null, off: id === 'recent' || null }));
/** The section of an address (#/<v>): '' or an unknown one is "Your invitations". */
export const sectionOf = (v) => sections().find((s) => s.v === v)?.id || 'all';

/** The small picture of an invitation in its card: its colours, its pattern, its sign and the day. */
export function thumb(e) {
  const d = e.starts ? new Date(e.starts) : null;
  const part = (o) => new Intl.DateTimeFormat(document.documentElement.lang === 'it' ? 'it-IT' : 'en-GB', { timeZone: e.tz, ...o }).format(d);
  return h('div.ithumb', { style: `--ic:${e.color};--ict:${inkAccent(e.color, '#ffffff', '#1a1014')};--ion:${onColor(e.color)};--ibg:${e.bg};--ipat:${patternCss(e.pattern || lookOf(e.kind).pattern, e.color)}` },
    h('span.ibadge', icon(kindIcon(e.kind))), d ? h('div.idate', h('small', part({ month: 'short' })), h('strong', part({ day: 'numeric' }))) : null);
}

/** What a section with nothing in it says: [icon, key] (key_t its line). */
const EMPTY = { shared: ['users-round', 'e_shared'], trash: ['trash', 'e_trash'], recent: ['clock', 'e_recent'], upcoming: ['calendar-heart', 'e_upcoming'], drafts: ['pencil', 'e_drafts'], past: ['history', 'e_past'], starred: ['star', 'e_starred'], archived: ['archive', 'e_archived'] };

export function homeScreen(root, wantNew = false, view = '') {
  // «All occasions» is the window of New (as «All templates» in the other apps): its old page opens it on the home
  if (view === 'occasions') { history.replaceState(null, '', '#/'); view = ''; wantNew = true; }
  let filter = sectionOf(view), query = '';
  const mode = () => (prefs().view === 'list' ? 'list' : 'grid');
  const goSec = (id) => go('#/' + (sections().find((s) => s.id === id)?.v ?? ''));
  const listBox = h('div'), main = h('main.hmain'), side = h('nav.hside', { 'aria-label': t('your_invites') });
  const now = new Date().toISOString();
  const upcoming = (e) => e.state !== 'past' && e.state !== 'cancelled' && e.status !== 'draft';
  const sorts = { date: (a, b) => { const ua = a.starts && a.starts >= now, ub = b.starts && b.starts >= now; if (ua !== ub) return ua ? -1 : 1; return ua ? (a.starts > b.starts ? 1 : -1) : ((b.starts || '') > (a.starts || '') ? 1 : -1); },
    updated: (a, b) => (b.updated > a.updated ? 1 : -1), title: (a, b) => a.title.localeCompare(b.title), answers: (a, b) => b.counts.heads - a.counts.heads };
  const V = Object.fromEntries(sections().map((s) => [s.id, [s.label, s.icon]]));
  const HOME = window.SavOffice?.home;
  const defs = sections();
  const bottom = () => {
    const b = HOME ? HOME.bar('savinvites', defs) : { defs, max: 5 };
    return window.SavOffice?.bottomNav?.({ label: t('your_invites'), current: filter, max: b.max, items: b.defs.map((d) => ({ value: d.id, icon: d.icon, label: d.label, short: d.short, href: '#/' + d.v })) });
  };
  let bnav = bottom();
  // what was taken out of the list without deleting it: «Hidden» in the title (SavOffice.lists)
  const LS = window.SavOffice?.lists?.('savinvites', () => { if (main.isConnected) draw(); });

  // a card as in SavDocuments and SavSplits (tile): the picture edge to edge on top, then the title and one line under it
  // (the day, and who comes), the star and ⋮; the whole card opens the invitation
  const inMenu = (x) => !!x.target.closest?.('sav-dropdown, .starb');
  const card = (e) => {
    // in the trash: no link (its page is gone for the guests too), only Restore and Delete forever
    if (e.deleted) return tile(e.title || t('untitled'), (x) => { if (!inMenu(x)) askRestore(e, draw); }, { class: 'card invc away', style: `--c:${e.color}`, 'data-id': e.id },
      h('div.cthumb', thumb(e)), h('div.cinfo', h('div', h('b', e.title || t('untitled')), h('small', dayLine(e) + ' · ' + t('trashed_on', { d: when(e.deleted) }))),
        dropBtn('ellipsis-vertical', t('more'), trashMenu(e, draw), { caret: false, placement: 'bottom-end' })));
    const star = h('sav-favourite-button.starb' + (e.starred ? '.on' : ''), { icon: 'star', pressed: e.starred || null, label: t(e.starred ? 'unstar' : 'star'), appearance: 'ghost', size: 'sm' });
    star.addEventListener('click', (x) => x.stopPropagation());
    star.addEventListener('change', async (x) => { const on = !!x.detail?.pressed; star.classList.toggle('on', on); try { keep((await api('inv.save', { id: e.id, starred: on })).event); } catch (err) { star.toggleAttribute('pressed', !on); star.classList.toggle('on', !on); fail(err); } setTimeout(draw, 300); });
    const c = e.counts;
    // the day is on the picture: under the title the time and who comes (a draft: its day, or that it has none yet)
    const line = e.status === 'draft' || !e.starts ? dayLine(e) : [clock(e.starts, e.tz), t('counts_line', { y: c.heads, m: c.maybe }) + (c.wait ? ' · ' + t('wait_n', { n: c.wait }) : '')].join(' · ');
    return tile(e.title || t('untitled'), (x) => { if (!inMenu(x)) go((e.status === 'draft' ? '#/e/' : '#/g/') + e.id); }, { class: 'card invc' + (e.archived ? ' away' : ''), style: `--c:${e.color}`, 'data-id': e.id },
      h('div.cthumb', thumb(e), h('div.cbadges', stateBadge(e), e.new ? h('sav-badge', { variant: 'primary', appearance: 'solid', pill: true }, t('new_n', { n: e.new })) : null,
        // of someone else, who made this account a co-host
        e.shared ? h('sav-badge', { variant: 'neutral', appearance: 'soft', pill: true, title: t(e.role === 'viewer' ? 'ch_by_view' : e.role === 'commenter' ? 'ch_by_cm' : 'ch_by_edit', { n: e.owner || '' }) }, icon('users-round', { style: 'margin-right:.25rem' }), e.owner || '') : null)),
      h('div.cinfo', h('div', h('b', e.title || t('untitled')), h('small', line)),
        star, dropBtn('ellipsis-vertical', t('more'), () => (LS ? LS.into(eventMenu(e, draw)(), e.id, e.title || t('untitled')) : eventMenu(e, draw)()), { caret: false, placement: 'bottom-end' })));
  };

  const kindTile = ([k, ic, look]) => tile(t('k_' + k), () => createEvent(k).catch(fail), { class: 'qt mtile', style: `--c:${look.color};--b:${look.bg}` }, h('div.qpic', icon(ic)), h('div', h('strong', t('k_' + k)), h('small.muted', t('k_' + k + '_t'))));
  const quick = () => h('sav-card.quick', { appearance: 'elevated' }, h('div.qhead', h('h2', t('start_new')), btn(t('all_occasions'), { size: 'sm', appearance: 'ghost', 'icon-end': 'arrow-right', onclick: () => newEvent() })),
    h('div.qrow.mrow', KINDS.slice(0, mobile() ? 4 : 6).map(kindTile)));
  function drawSide() {
    const live = S.events.filter((e) => !e.deleted);
    const count = { shared: live.filter((e) => e.shared && !e.archived).length, trash: S.events.length - live.length, drafts: live.filter((e) => e.status === 'draft' && !e.archived).length, starred: live.filter((e) => e.starred && !e.archived).length, archived: live.filter((e) => e.archived).length };
    const it = (v) => { const x = item(v, V[v][1], V[v][0]); x.toggleAttribute('current', filter === v); if (count[v]) x.append(h('sav-badge', { slot: 'suffix', appearance: 'soft', variant: 'neutral', pill: true }, String(count[v]))); return x; };
    const menu = h('sav-menu', { label: t('your_invites'), selectable: true }, HOME ? HOME.menu('savinvites', defs, (d) => it(d.id), filter) : defs.map((d) => it(d.id)));
    menu.addEventListener('sav-select', (x) => { if (V[x.detail.value]) goSec(x.detail.value); });
    bnav?.setCurrent(filter);
    const coming = live.filter(upcoming).reduce((a, e) => a + e.counts.heads, 0), fresh = live.reduce((a, e) => a + (e.new || 0), 0);
    put(side, primary(t('new_l'), { icon: 'plus', size: 'lg', block: true, class: 'newbtn', onclick: () => newEvent() }), menu,
      h('div.sidebox', h('div', h('strong', String(coming)), h('small.muted', t('people_upcoming'))), h('div', h('strong', String(fresh)), h('small.muted', t('new_answers')))));
  }

  async function emptyTrash() {
    const n = S.events.filter((e) => e.deleted).length;
    if (!(await confirm(t('empty_trash'), t('empty_trash_t', { n }), t('delete_forever')))) return;
    await api('inv.empty_trash', {});
    S.events.filter((e) => e.deleted).forEach((e) => drop(e.id));
    toast(t('trash_emptied'), 'success');
    draw();
  }

  function draw() {
    drawSide();
    const p = prefs(), sort = sorts[p.sort] ? p.sort : 'date';
    const live = S.events.filter((e) => !e.deleted), trash = filter === 'trash';
    let list = trash ? S.events.filter((e) => e.deleted) : live.filter((e) => (filter === 'archived' ? e.archived : !e.archived));
    if (filter === 'upcoming') list = list.filter(upcoming);
    if (filter === 'drafts') list = list.filter((e) => e.status === 'draft');
    if (filter === 'past') list = list.filter((e) => e.state === 'past' || e.state === 'cancelled');
    if (filter === 'starred') list = list.filter((e) => e.starred);
    if (filter === 'shared') list = list.filter((e) => e.shared);
    const recent = filter === 'recent' && !query;
    if (query) { const qq = query.toLowerCase(); list = list.filter((e) => (e.title + ' ' + e.place + ' ' + e.hosts).toLowerCase().includes(qq)); }
    // Recent keeps its own order (the latest changed first), as in the other apps: no sort menu
    list.sort(recent ? sorts.updated : sorts[sort]);
    if (recent) list = list.slice(0, 50);
    if (LS) list = LS.pick(list, !['starred', 'archived', 'trash'].includes(filter));
    const sorter = dropDown(h('sav-button', { caret: true, appearance: 'ghost', variant: 'neutral', size: 'sm' }, t('sort_' + sort)), Object.keys(sorts).map((k) => ['', t('sort_' + k), () => setPrefs({ sort: k }).then(draw).catch(fail), { check: sort === k }]), { placement: 'bottom-end' });
    const viewBtn = iconBtn(mode() === 'grid' ? 'list' : 'layout-grid', t(mode() === 'grid' ? 'as_list' : 'as_grid'), () => setPrefs({ view: mode() === 'grid' ? 'list' : 'grid' }).then(draw).catch(fail));
    const head = h('div.hhead', h('h1', LS?.title() ? LS.title() : query ? t('results_for', { q: query }) : V[filter][0]), h('div.spacer'), [LS?.button(), recent ? null : sorter, viewBtn],
      trash ? (list.length ? btn(t('empty_trash'), { size: 'sm', icon: 'trash-2', variant: 'danger', appearance: 'outline', onclick: emptyTrash }) : null)
      : btn(t('open_file'), { size: 'sm', icon: 'file-up', appearance: 'outline', variant: 'neutral', onclick: () => import('./files.js').then((m) => m.openFileDialog()) }));
    const none = query ? empty('search', t('nothing_found'), '') : !live.length && !trash ? empty('party-popper', t('no_invites'), t('no_invites_t'), primary(t('new_l'), { icon: 'plus', onclick: () => newEvent() }))
      : EMPTY[filter] ? empty(EMPTY[filter][0], t(EMPTY[filter][1]), t(EMPTY[filter][1] + '_t')) : empty('search', t('nothing_found'), '');
    put(listBox, list.length ? h('div.' + (mode() === 'grid' ? 'grid' : 'rows'), list.map(card)) : none);
    commands([t('new_l'), [['plus', t('new_invite'), () => newEvent()], ['party-popper', t('all_occasions'), () => newEvent()], ...KINDS.map(([k, ic]) => [ic, t('k_' + k), () => createEvent(k).catch(fail), null, t('k_' + k + '_t')]), ['file-up', t('open_file'), () => import('./files.js').then((m) => m.openFileDialog())]]],
      [t('home'), defs.map((d) => [d.icon, d.label, '#/' + d.v])],
      [t('recent'), (LS ? LS.out(live) : live).filter((e) => !e.archived).slice(0, 80).map((e) => [kindIcon(e.kind), e.title || t('untitled'), (e.status === 'draft' ? '#/e/' : '#/g/') + e.id, null, dayLine(e)])]);
    const home = filter === 'all' && !query && !LS?.only();
    put(main, head, home ? quick() : null, home && list.length ? h('h2', t('recent')) : null, trash && list.length ? h('p.muted.tnote', t('trash_t')) : null, listBox);
    document.title = (query ? t('results_for', { q: query }) : V[filter][0]) + ' – SavInvites';
  }

  const search = h('sav-input', { type: 'search', placeholder: t('search_invites'), clearable: true, pill: true, 'aria-label': t('search_invites') }, icon('search', { slot: 'prefix' }));
  search.addEventListener('input', () => { query = search.value.trim(); draw(); });
  search.addEventListener('sav-clear', () => { query = ''; draw(); });

  put(root, h('div.home', h('header.htop', brand(), h('div.hsearch', search), h('div.spacer'), userMenu()), h('div.hbody', side, main), credit(), bnav));
  draw();
  if (filter === 'all' && !query) document.title = 'SavInvites';
  if (wantNew) setTimeout(() => newEvent(wantNew === true ? undefined : wantNew), 50);
  if (S.pendingFile) import('./files.js').then((m) => m.openPending());
  const onHome = (x) => {
    if (x.detail?.app !== 'savinvites' || !main.isConnected) return;
    const nb = bottom(); if (bnav && nb) { bnav.replaceWith(nb); bnav = nb; }
    draw();
  };
  addEventListener('savoffice-home', onHome);
  return () => { LS?.stop(); removeEventListener('savoffice-home', onHome); };
}
