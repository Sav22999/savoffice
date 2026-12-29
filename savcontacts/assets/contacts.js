/**
 * The address book: the frame of SavDrive (header with the pill search, the apps and the account; the side menu with the
 * big "New", the places and the groups), the list in the page, and a contact in a dialog in the middle (a sheet from the
 * bottom on phones), as "New" opens. On phones a bar at the bottom (as SavTasks): contacts, favourites, birthdays, groups.
 *   places: #/ all · #/fav · #/birthdays · #/duplicates · #/trash · #/g/<group>; a contact open: <place>/c/<id>
 * The screen stays while only the open contact changes, so the list keeps its scroll and its selection.
 */
import { K, btn, colorPop, confirm, dialog, drop, empty, fail, favBtn, h, icon, iconBtn, item, primary, put, toast, copyText, mobile } from './ui.js';
import { getLang, locale, t, when } from './i18n.js';
import { S, api, contact, group, loadChanges, putContact, setGroups, relinkPhotos } from './store.js';
import { brand, commands, credit, go, homeDefs, prefs, setPrefs, userMenu } from './account.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';
import { CHATS_RE, LABELS, avatar, bdayShown, chatsOf, chatsShown, birthdayText, daysText, fold, fullName, haystack, labelText, letterOf, nameNode, nextBirthday, relText, sortContacts, subline } from './people.js';

const enc = encodeURIComponent;
let cur = null; // the screen on show: {key, show(cid), page}

export const placeHash = (v) => (v.kind === 'all' ? '#/' : v.kind === 'group' ? '#/g/' + v.id : '#/' + v.kind);
const hashOf = (v, cid) => placeHash(v) + (cid ? (v.kind === 'all' ? 'c/' : '/c/') + cid : '');
/** How complete a contact is: the one to keep when copies are merged */
const score = (c) => ['first', 'last', 'company', 'title', 'birthday', 'notes'].filter((k) => c[k]).length + c.emails.length + c.phones.length + c.addresses.length + c.urls.length + (c.photo ? 2 : 0);

export function contactsScreen(root, view, cid) {
  const key = view.kind + ':' + (view.id || '');
  if (cur && cur.key === key && root.contains(cur.page)) { cur.show(cid); return cur.leave; }
  cur?.leave?.();
  cur = build(root, view, key);
  cur.show(cid);
  return cur.leave;
}
/** Draws again what is on show (after a change made elsewhere: an import, the settings). */
export const redraw = () => cur?.redrawAll?.();

function build(root, view, key) {
  const sel = new Set();
  let q = '', open = null, trash = null, sets = null, shown = [];

  // ---------------------------------------------------------------- header
  const search = h('sav-input.hsearch', { type: 'search', placeholder: t('search_contacts'), clearable: true, pill: true, 'aria-label': t('search_contacts') }, icon('search', { slot: 'prefix' }));
  let st;
  search.addEventListener('input', () => { clearTimeout(st); st = setTimeout(() => { q = fold(search.value.trim()); drawList(); }, 120); });
  search.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') { search.value = ''; q = ''; drawList(); search.blur(); } if (e.key === 'Enter' || e.key === 'ArrowDown') { const r = list.querySelector('.crow'); if (r) { e.preventDefault(); r.focus(); if (e.key === 'Enter') r.click(); } } });

  // ---------------------------------------------------------------- side menu
  const HOME = window.SavOffice?.home;
  const side = h('nav.hside', { 'aria-label': t('all_contacts') });
  const newMenu = () => {
    const trig = primary(t('new'), { icon: 'plus', size: 'lg', block: true, slot: 'trigger', class: 'newb' });
    const d = h('sav-dropdown.newd', { placement: 'bottom-start', 'sheet-on-mobile': true, label: t('new') }, trig,
      item('contact', 'user-plus', t('new_contact'), { kbd: 'Alt+Shift+N' }), item('group', 'tag-plus', t('new_group')), h('sav-divider'), item('import', 'file-up', t('import_file')));
    d.addEventListener('sav-select', (e) => {
      const v = String(e.detail.value);
      setTimeout(() => { if (v === 'contact') newContact(); else if (v === 'group') groupDialog(); else if (v === 'import') import('./files.js').then((m) => m.importDialog()); }, 20);
    });
    return d;
  };
  const drawSide = () => {
    const mi = (value, ic, label, count) => { const x = h('sav-menu-item', { value }, typeof ic === 'string' ? icon(ic, { slot: 'prefix' }) : ic, h('span.mlab', label), count ? h('sav-badge', { slot: 'suffix', variant: 'neutral', appearance: 'soft', pill: true }, String(count)) : null); if (value === key) x.setAttribute('current', ''); return x; };
    const soon = S.contacts.filter((c) => { return bdayShown(nextBirthday(c)); }).length;
    const counts = { birthdays: soon, trash: S.trash };
    const make = (d) => mi(d.id + ':', d.icon, d.label, counts[d.id] || 0);
    // the pinned places, then «More sections» with the others (folded unless the place shown is one of them)
    const places = h('sav-menu.dnav', { label: t('all_contacts'), selectable: true }, HOME ? HOME.menu('savcontacts', homeDefs(), make, view.kind) : homeDefs().map(make));
    places.addEventListener('sav-select', (e) => { if (e.detail.value) nav(String(e.detail.value)); });
    const groups = h('sav-menu', { label: t('groups'), selectable: true }, S.groups.map((g) => mi('group:' + g.id, h('span.gdot', { slot: 'prefix', style: `--g:${g.color}` }), g.name, S.contacts.filter((c) => c.groups.includes(g.id)).length)));
    groups.addEventListener('sav-select', (e) => nav(String(e.detail.value)));
    // the right click on a place or a group of the side menu
    for (const x of [...places.querySelectorAll('sav-menu-item:not(.so-hm-more)'), ...groups.children]) {
      const [k, id] = String(x.getAttribute('value') || '').split(':');
      const g = k === 'group' ? group(id) : null, to = placeHash({ kind: k, id });
      x.soMenu = () => [['folder-open', t('open'), () => go(to)], ['app-window', t('new_tab'), () => window.open(location.pathname + to, '_blank', 'noopener')],
        k === 'all' ? '-' : null, k === 'all' ? ['user-plus', t('new_contact'), () => newContact().catch(fail)] : null, k === 'all' ? ['file-up', t('import_file'), () => import('./files.js').then((m) => m.importDialog())] : null,
        k === 'trash' && S.trash ? '-' : null, k === 'trash' && S.trash ? ['trash-2', t('empty_trash'), () => emptyTrash().catch(fail), { danger: true }] : null,
        ...(g ? ['-', ['pencil', t('rename'), () => groupDialog(g)], ['download', t('export'), () => import('./files.js').then((m) => m.exportDialog({ group: g.id }))], '-', ['trash', t('delete_group'), () => deleteGroup(g).catch(fail), { danger: true }]] : [])];
    }
    put(side, newMenu(), places,
      mobile() ? null : [h('div.navh', h('span', t('groups')), iconBtn('plus', t('new_group'), () => groupDialog(), { place: 'right' })), groups]);
  };
  const nav = (v) => { const [k, id] = v.split(':'); go(placeHash({ kind: k, id })); };

  // ---------------------------------------------------------------- the panes
  const list = h('div.crows', { role: 'listbox', 'aria-label': t('all_contacts'), 'aria-multiselectable': 'true' });
  const head = h('div.dhead');
  // the right click on the empty space of the list or on its header (a row, a card, a field have their own)
  list.soMenu = () => pageItems();
  head.soMenu = () => pageItems();
  const clist = h('section.clist', head, list);
  const panes = h('div.cpanes.single', clist);
  const main = h('main.hmain', panes);
  // phones: the bar at the bottom (as SavTasks); its last place, "More", opens the groups and the other places in an action sheet
  const bottom = h('sav-bottom-nav.cbottom.so-bnav', { label: t('all_contacts'), fixed: true });
  const page = h('div.home.cont', h('header.htop', brand(), search, h('div.spacer'), userMenu()), h('div.hbody', side, main), credit(), bottom);
  put(root, page);
  // the pinned places in the bar (three at most, as before: "More" is always there, with the groups), the others under "More"
  let barRest = [];
  const drawBottom = () => {
    const soon = S.contacts.filter((c) => { return bdayShown(nextBirthday(c)); }).length;
    const b = HOME ? HOME.bar('savcontacts', homeDefs()) : { defs: homeDefs(), max: 5 };
    const inBar = b.defs.slice(0, Math.min(3, b.max - 1));
    barRest = b.defs.slice(inBar.length);
    const it = (k, ic, label, badge) => h('sav-bottom-nav-item', { icon: ic, label, href: k ? placeHash({ kind: k }) : null, value: k || 'more', current: (k ? view.kind === k : !inBar.some((d) => d.id === view.kind)) || null, badge: badge || null });
    put(bottom, ...inBar.map((d) => it(d.id, d.icon, d.label, d.id === 'birthdays' ? soon : 0)), it('', 'so-ellipsis', t('more')));
  };
  bottom.addEventListener('click', (e) => { const i = e.target.closest('sav-bottom-nav-item'); if (i && !i.getAttribute('href')) openDrawer(); });
  /** Every group, and the places that are not in the bar (duplicates and trash, unless chosen otherwise): "More", the action
   *  sheet of SavComponents (as in every app of SavOffice). */
  function openDrawer() {
    const on = (k, id) => view.kind === k && (!id || String(view.id) === String(id));
    window.SavOffice?.actionSheet?.({ title: t('more'), items: [
      ...S.groups.map((g) => ['tag', g.name, () => nav('group:' + g.id), { current: on('group', g.id) }]),
      S.groups.length && barRest.length ? '-' : null, ...barRest.map((d) => [d.icon, d.label, () => nav(d.id + ':'), { current: on(d.id) }]),
      '-', ['tag-plus', t('new_group'), () => groupDialog()]] });
  }

  // ---------------------------------------------------------------- what the place holds
  const title = () => ({ all: t('all_contacts'), fav: t('favorites'), birthdays: t('birthdays'), duplicates: t('duplicates'), trash: t('trash') })[view.kind] || group(view.id)?.name || '';
  function base() {
    if (view.kind === 'trash') return trash || [];
    let l = S.contacts;
    if (view.kind === 'fav') l = l.filter((c) => c.favorite);
    if (view.kind === 'group') l = l.filter((c) => c.groups.includes(view.id));
    if (view.kind === 'birthdays') return l.filter((c) => c.birthday).map((c) => [c, nextBirthday(c)]).sort((a, b) => a[1].days - b[1].days || fullName(a[0]).localeCompare(fullName(b[0]))).map((x) => x[0]);
    l = sortContacts(l);
    // your own card at the top of every contact, as on phones
    if (view.kind === 'all') { const me = l.find((c) => c.me); if (me) l = [me, ...l.filter((c) => c !== me)]; }
    return l;
  }
  const filtered = () => (q ? base().filter((c) => q.split(/\s+/).every((w) => haystack(c).includes(w))) : base());

  // ---------------------------------------------------------------- the list
  let selBack = null;
  function drawHead() {
    const n = sel.size;
    head.classList.toggle('sel', n > 0);
    // installed: the back of the phone ends the choice first
    if (n && !selBack) selBack = window.savBack?.open(() => { selBack = null; sel.clear(); drawList(); }); else if (!n && selBack) { const b = selBack; selBack = null; b(); }
    panes.classList.toggle('selecting', n > 0);
    if (n) {
      const inTrash = view.kind === 'trash';
      put(head, iconBtn('x', t('clear_sel'), () => { sel.clear(); drawList(); }), h('div.ttl', h('h1', t('n_selected', { n }))),
        inTrash ? [btn(t('restore'), { size: 'sm', icon: 'rotate-ccw', onclick: () => restore([...sel]) }), iconBtn('trash-2', t('delete_forever'), () => purge([...sel]))]
          : [n > 1 ? iconBtn('merge', t('merge'), () => mergeDialog([...sel])) : null, iconBtn('star', t('star'), () => bulk('star')), groupMenu([...sel]), view.kind === 'group' ? iconBtn('tag', t('remove_from_group'), () => bulk('group.remove', view.id)) : null,
            iconBtn('download', t('export'), () => import('./files.js').then((m) => m.exportDialog({ ids: [...sel] }))), iconBtn('trash', t('delete_contact'), () => remove([...sel]))]);
      return;
    }
    const count = shown.length;
    // the actions of this place; the ⋮ menu only when there is something in it (the trash has its button in sight instead)
    const moreItems = () => [
      view.kind !== 'trash' && view.kind !== 'duplicates' ? ['square-check', t('select_all'), () => { shown.forEach((c) => sel.add(c.id)); drawList(); }, { kbd: 'Mod+A' }] : null,
      view.kind !== 'trash' && view.kind !== 'duplicates' ? ['download', t('export'), () => import('./files.js').then((m) => m.exportDialog(view.kind === 'group' ? { group: view.id } : {}))] : null,
      view.kind === 'all' ? ['file-up', t('import_file'), () => import('./files.js').then((m) => m.importDialog())] : null,
      view.kind === 'group' ? '-' : null,
      view.kind === 'group' ? ['pencil', t('rename'), () => groupDialog(group(view.id))] : null,
      view.kind === 'group' ? ['trash', t('delete_group'), () => deleteGroup(group(view.id)), { danger: true }] : null,
    ];
    const more = moreItems().some(Boolean) ? drop(h('sav-button', { icon: 'ellipsis-vertical', label: t('more'), appearance: 'ghost', variant: 'neutral', square: true, size: 'sm' }), moreItems, { placement: 'bottom-end', label: t('more') }) : null;
    const sortBtn = view.kind === 'birthdays' || view.kind === 'trash' || view.kind === 'duplicates' ? null
      : drop(h('sav-button', { icon: 'arrow-up-down', label: t('sort_by'), appearance: 'ghost', variant: 'neutral', square: true, size: 'sm', title: t('sort_by') }), () => [
        ['', t('sort_first'), () => setPrefs({ sort: 'first' }).then(drawList), { check: prefs().sort !== 'last' }], ['', t('sort_last'), () => setPrefs({ sort: 'last' }).then(drawList), { check: prefs().sort === 'last' }]], { placement: 'bottom-end', label: t('sort_by') });
    put(head, view.kind === 'group' ? h('span.gdot', { style: `--g:${group(view.id)?.color}` }) : null,
      h('div.ttl', h('h1', q ? t('results_for', { q: search.value.trim() }) : title()), h('small', count === 1 ? t('one_contact') : t('n_contacts', { n: count.toLocaleString((getLang() === 'it' ? 'it-IT' : 'en-GB')) }))), sortBtn,
      view.kind === 'trash' && trash?.length && !q ? btn(t('empty_trash'), { icon: 'trash-2', size: 'sm', variant: 'danger', appearance: 'soft', onclick: () => emptyTrash().catch(fail) }) : null, more);
  }

  let chunk = 0, sentinel = null, io = null;
  function drawList() {
    if (view.kind === 'duplicates') return drawDups();
    shown = filtered();
    for (const id of [...sel]) if (!shown.some((c) => c.id === id)) sel.delete(id);
    drawHead();
    io?.disconnect();
    if (!shown.length) {
      const e = q ? empty('search', t('nothing_found'), '') : ({
        all: empty('contact', t('no_contacts'), t('no_contacts_t'), h('div.prow', primary(t('new_contact'), { icon: 'user-plus', onclick: () => newContact() }), btn(t('import_file'), { icon: 'file-up', onclick: () => import('./files.js').then((m) => m.importDialog()) }))),
        fav: empty('star', t('no_favorites'), t('no_favorites_t')), birthdays: empty('cake', t('no_birthdays'), t('no_birthdays_t')), trash: empty('trash', t('trash_empty'), t('trash_t')),
      })[view.kind] || empty('tag', t('empty_group'), t('empty_group_t'));
      put(list, e);
      return;
    }
    put(list);
    // the birthdays coming (as many days ahead as the settings say) at the top of the home, until closed for today
    if (view.kind === 'all' && !q) { const b = bdayNotice(); if (b) list.append(b); }
    chunk = 0;
    more();
  }
  function bdayNotice() {
    const today = new Date().toISOString().slice(0, 10);
    if (localStorage.getItem('savcontacts-bday-closed') === today) return null;
    const soon = S.contacts.map((c) => [c, nextBirthday(c)]).filter(([, n]) => bdayShown(n)).sort((a, b) => a[1].days - b[1].days);
    if (!soon.length) return null;
    // today's birthdays first and larger, with a quick way to send wishes; then the ones coming
    const todays = soon.filter(([, n]) => n.days === 0), later = soon.filter(([, n]) => n.days > 0);
    const wish = (c) => {
      const email = c.emails[0]?.value, phone = c.phones.find((p) => p.label === 'mobile')?.value || c.phones[0]?.value;
      return [email ? btn(t('send_wishes'), { size: 'sm', icon: 'mail', href: '../savmail/#/compose?to=' + enc(`${fullName(c)} <${email}>`) + '&subject=' + enc(t('wishes_subject')) }) : null,
        phone ? btn(t('call'), { size: 'sm', icon: 'phone', href: 'tel:' + phone.replace(/[^\d+]/g, '') }) : null];
    };
    const al = h('sav-alert.bdnote' + (todays.length ? '.bdtoday' : ''), { variant: todays.length ? 'success' : 'primary', appearance: todays.length ? 'filled-outlined' : 'soft', closable: true }, h('sav-icon', { name: todays.length ? 'party-popper' : 'cake', slot: 'icon' }),
      todays.map(([c, n]) => h('div.bdnow', h('a.bdnowl', { href: hashOf(view, c.id) }, avatar(c, 40), h('span', h('b', t('bday_today', { name: c.nickname || fullName(c) })), n.age ? h('small', t('turns', { n: n.age })) : null)), h('div.bdwish', wish(c)))),
      later.length ? h('b.bdlater', t(todays.length ? (later.length === 1 ? 'bday_also_1' : 'bday_also') : (later.length === 1 ? 'bday_soon_1' : 'bday_soon'), { n: later.length })) : null,
      later.length ? h('div.bdlist', later.slice(0, 8).map(([c, n]) => h('a.bditem', { href: hashOf(view, c.id) }, avatar(c, 24), h('span', fullName(c)), h('small', [daysText(n.days) || n.date.toLocaleDateString(locale(), { day: 'numeric', month: 'short' }), n.age ? t('turns', { n: n.age }) : ''].filter(Boolean).join(' · '))))) : null,
      later.length > 8 ? h('a.bdmore', { href: placeHash({ kind: 'birthdays' }) }, t('see_all_bdays')) : null);
    al.addEventListener('sav-after-hide', () => { localStorage.setItem('savcontacts-bday-closed', today); al.remove(); });
    al.addEventListener('sav-hide', () => { localStorage.setItem('savcontacts-bday-closed', today); });
    return al;
  }
  // the rows come 250 at a time, the next ones when the end of the list comes into sight
  function more() {
    sentinel?.remove();
    const from = chunk * 250, part = shown.slice(from, from + 250);
    chunk++;
    let last = from ? letterOf(shown[from - 1]) : null;
    const frag = document.createDocumentFragment();
    for (const c of part) {
      if (view.kind === 'all' && !q && c.me) frag.append(h('div.letter', { 'aria-hidden': 'true' }, t('me')));
      else if (view.kind !== 'birthdays' && view.kind !== 'trash' && !q) { const l = letterOf(c); if (l !== last || (from === 0 && shown[0]?.me && c === shown[1])) { frag.append(h('div.letter', { 'aria-hidden': 'true' }, l)); last = l; } }
      frag.append(row(c));
    }
    list.append(frag);
    if (from + 250 < shown.length) {
      sentinel = h('div', { style: 'height:1px' });
      list.append(sentinel);
      io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); more(); } }, { root: mobile() ? null : list, rootMargin: '400px' });
      io.observe(sentinel);
    }
  }
  function row(c) {
    const box = h('sav-checkbox.csel', { checked: sel.has(c.id), 'aria-label': t('select'), size: 'sm' });
    box.addEventListener('click', (e) => e.stopPropagation());
    box.addEventListener('change', () => { box.checked ? sel.add(c.id) : sel.delete(c.id); r.classList.toggle('sel', box.checked); drawHead(); });
    const nb = view.kind === 'birthdays' ? nextBirthday(c) : null;
    const r = h('div.crow', { role: 'option', tabindex: -1, 'data-id': c.id, 'aria-selected': String(open === c.id), class: (open === c.id ? 'active ' : '') + (sel.has(c.id) ? 'sel' : '') },
      h('div.cpick', avatar(c, 38), box),
      h('div.cbody', h('div.cname', nameNode(c), nextBirthday(c)?.days === 0 && view.kind !== 'trash' ? h('sav-icon.cbtoday', { name: 'cake', title: t('today_b') }) : null, c.nickname ? h('span.cnk', '“' + c.nickname + '”') : null, c.me ? h('sav-badge.cme', { size: 'sm', variant: 'primary', appearance: 'soft' }, t('me')) : c.relation ? h('sav-badge.crel', { size: 'sm', variant: 'neutral', appearance: 'soft' }, relText(c.relation)) : null), h('div.csub' + (!nb && view.kind !== 'trash' && !c.title && !c.company ? '.plain' : ''), nb ? birthdayText(c) + (nb.age ? ' · ' + t('turns', { n: nb.age }) : '') : view.kind === 'trash' ? t('changed', { w: when(c.deleted) }) : subline(c))),
      view.kind !== 'birthdays' && view.kind !== 'trash' ? h('div.cmore', h('span', c.emails[0]?.value || ''), h('span', c.phones[0]?.value || '')) : null,
      h('div.cside', nb ? h('span.cdays' + (nb.days === 0 ? '.today' : bdayShown(nb) ? '.soon' : ''), daysText(nb.days) || nb.date.toLocaleDateString(locale(), { day: 'numeric', month: 'short' })) : null, view.kind !== 'trash' ? favBtn(c.favorite, (on) => setStar(c, on), { place: 'left' }) : null));
    r.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || panes.classList.contains('selecting')) { box.checked = !box.checked; box.dispatchEvent(new Event('change')); return; }
      go(hashOf(view, c.id));
    });
    // what can be done with this contact (with the ones chosen, when it is one of them): its right click and ⌘J (SavOffice.context)
    r.soMenu = () => {
      const ids = sel.has(c.id) && sel.size > 1 ? [...sel] : [c.id], one = ids.length === 1, run = (p) => Promise.resolve(p).catch(fail);
      const items = view.kind === 'trash'
        ? [['rotate-ccw', t('restore'), () => run(restore(ids))], ['trash-2', t('delete_forever'), () => run(purge(ids)), { danger: true }]]
        : [one ? ['folder-open', t('open'), () => go(hashOf(view, c.id))] : { head: t('n_selected', { n: ids.length }) }, one ? ['app-window', t('new_tab'), () => window.open(location.pathname + hashOf(view, c.id), '_blank', 'noopener')] : null,
          one ? ['pencil', t('edit'), () => run(edit(c))] : null, one ? ['square-check', t('select'), () => { sel.add(c.id); drawList(); }] : null,
          one && c.emails[0]?.value ? ['mail', t('write_email'), () => { location.href = 'mailto:' + c.emails[0].value; }] : null, one && c.phones[0]?.value ? ['phone', t('call'), () => { location.href = 'tel:' + c.phones[0].value.replace(/\s+/g, ''); }] : null,
          one ? [c.me ? 'x' : 'circle-user', t(c.me ? 'not_me' : 'this_is_me'), () => run(setMe(c, !c.me))] : null, '-',
          ...starItems(ids), ...groupItems(ids), '-',
          one ? null : ['merge', t('merge') + '…', () => mergeDialog(ids)],
          ['download', t('export'), () => run(import('./files.js').then((m) => m.exportDialog({ ids })))], ['trash', t('delete_contact'), () => run(remove(ids)), { danger: true }]];
      return items.filter(Boolean);
    };
    r.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); r.click(); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); step(e.key === 'ArrowDown' ? 1 : -1, r); }
    });
    return r;
  }
  function step(d, from) {
    const rows = [...list.querySelectorAll('.crow')];
    const i = rows.indexOf(from || list.querySelector('.crow.active') || rows[0]);
    const n = rows[Math.max(0, Math.min(rows.length - 1, i + d))];
    if (n) { n.focus(); go(hashOf(view, n.dataset.id)); }
  }
  const mark = () => list.querySelectorAll('.crow').forEach((r) => { const on = r.dataset.id === open; r.classList.toggle('active', on); r.setAttribute('aria-selected', String(on)); });

  // ---------------------------------------------------------------- the card
  let dlg = null;
  const cread = h('div.cardbox');
  /** The dialog of the open contact: made once, its content changes while moving from one contact to the next. */
  function cardDialog(c) {
    if (!dlg) {
      dlg = h('sav-dialog.cdlg.keep', { 'sheet-on-mobile': true, style: '--width:min(42rem, calc(100vw - 2rem))' }, cread);
      dlg.addEventListener('sav-after-hide', (e) => {
        if (e.target !== dlg) return;
        dlg.remove(); dlg = null;
        if (open) go(hashOf(view, null)); // closed with ×, Escape or a tap outside: back to the list
      });
      document.body.append(dlg);
      customElements.whenDefined('sav-dialog').then(() => dlg?.show());
    }
    dlg.setAttribute('label', fullName(c));
    return dlg;
  }
  function show(cid) {
    open = cid || null;
    mark();
    if (view.kind === 'duplicates') return;
    const c = open ? (view.kind === 'trash' ? (trash || []).find((x) => x.id === open) : contact(open)) : null;
    if (!c) { open = null; dlg?.hide(); document.title = title() + ' – SavContacts'; return; }
    document.title = fullName(c) + ' – SavContacts';
    drawCard(c);
    list.querySelector(`.crow[data-id="${c.id}"]`)?.scrollIntoView({ block: 'nearest' });
  }
  function drawCard(c) {
    const inTrash = !!c.deleted;
    const field = (ic, label, value, href, extra = []) => {
      const f = h('div.cfield', icon(ic), h('div.fv', href ? h('a', { href, rel: 'noopener', target: /^https?:/.test(href) ? '_blank' : null }, value) : h('span', value), label ? h('small', label) : null),
        h('div.fa', iconBtn('copy', t('copy_v'), () => copyText(value)), extra));
      // its right click: copy it, and what its link does (write, call, open), and for an email SavMail too (the card's own
      // actions are on the rest of the card)
      f.soMenu = () => [['copy', t('copy_v'), () => copyText(value)],
        href?.startsWith('mailto:') ? ['mail', t('write_email'), () => { location.href = href; }] : null,
        href?.startsWith('mailto:') ? ['square-pen', t('write_savmail'), () => { location.href = '../savmail/#/compose?to=' + enc(`${fullName(c)} <${value}>`); }] : null,
        href?.startsWith('tel:') ? ['phone', t('call'), () => { location.href = href; }] : null,
        /^https?:/.test(href || '') ? ['external-link', t('open_link'), () => window.open(href, '_blank', 'noopener')] : null,
        ic === 'map-pin' ? ['external-link', t('open_map'), () => window.open('https://www.openstreetmap.org/search?query=' + enc(value.replace(/\n/g, ', ')), '_blank', 'noopener')] : null];
      return f;
    };
    const sec = (title, kids) => (kids.length ? h('section.csec', h('h3', title), kids) : null);
    const nb = nextBirthday(c);
    const star = favBtn(c.favorite, (on) => setStar(c, on), { kbd: 'Alt+Shift+S' });
    // the star and Edit in sight, everything else (the groups too) under ⋮
    const party = partyUrl(c);
    const moreMenu = drop(h('sav-button', { icon: 'ellipsis-vertical', label: t('more'), appearance: 'ghost', variant: 'neutral', square: true, size: 'sm' }), () => [
      ...groupItems([c.id]), '-',
      party ? ['party-popper', t('plan_party'), () => window.open(party, '_blank', 'noopener')] : null,
      [c.me ? 'x' : 'circle-user', t(c.me ? 'not_me' : 'this_is_me'), () => setMe(c, !c.me).catch(fail)], '-',
      ['download', t('export'), () => import('./files.js').then((m) => m.exportDialog({ ids: [c.id], one: fullName(c) }))],
      ['copy', t('copy_v'), () => copyText([fullName(c), ...c.emails.map((x) => x.value), ...c.phones.map((x) => x.value)].join('\n'))],
      ['printer', t('print'), () => print()], '-',
      ['trash', t('delete_contact'), () => remove([c.id]), { danger: true, kbd: 'Delete' }]].filter(Boolean), { placement: 'bottom-end', label: t('more') });
    const tool = h('div.ctool', { slot: 'header-actions' },
      inTrash ? [btn(t('restore'), { size: 'sm', icon: 'rotate-ccw', onclick: () => restore([c.id]) }), btn(t('delete_forever'), { size: 'sm', icon: 'trash-2', variant: 'danger', appearance: 'soft', onclick: () => purge([c.id]) })]
        : [star, iconBtn('pencil', t('edit_contact'), () => edit(c), { kbd: 'Alt+Shift+E' }), moreMenu]);
    const email = c.emails[0]?.value, phone = c.phones.find((p) => p.label === 'mobile')?.value || c.phones[0]?.value;
    const groups = c.groups.map(group).filter(Boolean);
    // the SavChats ID (a link of SavChats among the websites): the chat with them, opened in SavChats
    const chatsId = chatsOf(c), chatsHref = chatsId ? '../savchats/#/add/' + chatsId : null, chatsIc = window.SavOffice?.chatsIcon?.() || 'globe';
    const sub = [c.title, c.department, c.company].filter(Boolean).join(' · ');
    const d = cardDialog(c);
    d.querySelector(':scope > .ctool')?.remove();
    d.append(tool);
    // the card itself takes the focus when the dialog opens (not the star, whose tooltip would cover the card)
    const art = h('article.card', { tabindex: -1, autofocus: true }, h('div.cscroll',
      h('div.chero', avatar(c, 88), h('div', c.nickname ? h('div.cnick', '“' + c.nickname + '”') : null,
        c.me || c.relation ? h('div.crelh', h('sav-icon', { name: c.me ? 'circle-user' : 'heart-handshake' }), c.me ? t('this_is_me') : relText(c.relation)) : null, sub ? h('div.muted', sub) : null,
        groups.length ? h('div.cchips', groups.map((g) => h('a.gchip', { href: placeHash({ kind: 'group', id: g.id }), style: `--g:${g.color}` }, h('span.gdot'), g.name))) : null,
        !c.nickname && !c.me && !c.relation && !sub && !groups.length ? h('div.muted', fullName(c)) : null)),
      !inTrash && (email || phone || chatsId) ? h('div.cact', chatsId ? btn(t('write_savchats'), { icon: chatsIc, size: 'sm', href: chatsHref, target: '_blank' }) : null, email ? btn(t('send_email'), { icon: 'mail', size: 'sm', href: 'mailto:' + email }) : null, email ? btn(t('write_savmail'), { icon: 'square-pen', size: 'sm', href: '../savmail/#/compose?to=' + enc(`${fullName(c)} <${email}>`), target: '_blank' }) : null,
        phone ? btn(t('call'), { icon: 'phone', size: 'sm', href: 'tel:' + phone.replace(/[^\d+]/g, '') }) : null) : null,
      sec(t('emails'), c.emails.map((x) => field('mail', labelText(x.label), x.value, 'mailto:' + x.value))),
      sec(t('phones'), c.phones.map((x) => field(x.label === 'mobile' ? 'smartphone' : 'phone', labelText(x.label), x.value, 'tel:' + x.value.replace(/[^\d+]/g, '')))),
      sec(t('addresses'), c.addresses.map((a) => { const text = [a.street, [a.code, a.city, a.region].filter(Boolean).join(' '), a.country].filter(Boolean).join('\n'); return field('map-pin', labelText(a.label), text, null, [iconBtn('external-link', t('open_map'), () => window.open('https://www.openstreetmap.org/search?query=' + enc(text.replace(/\n/g, ', ')), '_blank', 'noopener'))]); })),
      chatsId ? sec('SavChats', [field(chatsIc, t('chats_id'), chatsShown(chatsId), null, [iconBtn('external-link', t('write_savchats'), () => window.open(chatsHref, '_blank'))])]) : null,
      sec(t('urls'), c.urls.filter((x) => !CHATS_RE.test(x.value || '')).map((x) => field('globe', labelText(x.label), x.value, /^https?:\/\//i.test(x.value) ? x.value : null))),
      // the next birthday as a party of SavInvites, ready to create: a button in sight, as «See in SavPhotos»
      c.birthday ? sec(t('birthday'), [field('cake', [nb?.age ? t('turns', { n: nb.age }) : '', daysText(nb?.days ?? 99)].filter(Boolean).join(' · '), birthdayText(c), null),
        party ? btn(t('plan_party'), { size: 'sm', appearance: 'outline', icon: 'party-popper', href: party, target: '_blank', class: 'cparty' }) : null].filter(Boolean)) : null,
      c.notes ? h('section.csec', h('h3', t('notes')), h('div.cnotes', c.notes)) : null,
      inTrash ? null : photosBox(c),
      c.extra ? h('section.csec', h('h3', t('extra_fields')), h('p.muted.small', t('extra_fields_t')), otherBox(c)) : null,
      h('div.cmeta', [t('created', { w: when(c.created) }), t('changed', { w: when(c.updated) })].join(' · '))));
    art.soMenu = () => cardItems(c);
    // the bar of the card (its name, star, groups, edit, ⋮) is outside the article: its right click is the card's too
    d.soMenu = () => cardItems(c);
    put(cread, art);
  }
  /** The next birthday of a contact as a party of SavInvites, ready to create (none in the trash or without a birthday) */
  function partyUrl(c) {
    const nb = c.deleted ? null : nextBirthday(c);
    if (!nb) return null;
    return '../savinvites/#/new?' + new URLSearchParams({ kind: 'birthday', title: t('party_for', { n: c.nickname || c.first || fullName(c) }), day: `${nb.date.getFullYear()}-${String(nb.date.getMonth() + 1).padStart(2, '0')}-${String(nb.date.getDate()).padStart(2, '0')}`, from: 'savcontacts' });
  }
  /** The photos of SavPhotos where this person is (the person linked to this contact there): a few, then all of them in SavPhotos */
  function photosBox(c) {
    const box = h('section.csec.cphotos', { hidden: true });
    const D = '../savdrive/api/';
    fetch(`${D}?r=photos.contact&contact=${enc(c.id)}&limit=6`, { cache: 'no-store', credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null)).then((d) => {
      if (!d?.person || !d.items?.length || open !== c.id) return;
      const all = '../savphotos/#/person/' + d.person.id;
      put(box, h('h3', t('in_savphotos')),
        h('div.cpgrid', d.items.map((x) => h('a.cpimg', { href: all, target: '_blank', rel: 'noopener', title: x.name },
          (() => { const im = h('img', { src: `${D}?r=photos.thumb&id=${enc(x.id)}&v=${enc(x.v || '')}`, alt: x.name || '', loading: 'lazy' }); im.addEventListener('error', () => im.closest('a')?.remove()); return im; })(),
          x.video ? h('sav-icon.cpvid', { name: 'play' }) : null))),
        btn(d.person.count > d.items.length ? t('see_more_photos', { n: d.person.count }) : t('see_in_savphotos'), { size: 'sm', appearance: 'outline', icon: 'images', href: all, target: '_blank' }));
      box.hidden = false;
    }).catch(() => {});
    return box;
  }
  function otherBox(c) {
    const pre = h('pre.cother', '…');
    api('con.contact', undefined, { id: c.id }).then((r) => { pre.textContent = (r.other || []).map((l) => l.replace(/^o?item\d+\./i, '')).join('\n'); }).catch(() => pre.remove());
    return pre;
  }

  // ---------------------------------------------------------------- duplicates
  async function drawDups() {
    head.classList.remove('sel');
    document.title = t('duplicates') + ' – SavContacts';
    put(list, skeleton('rows', { n: 6, head: false }));
    if (!sets) { try { sets = (await api('con.duplicates')).sets; } catch (e) { fail(e); sets = []; } }
    const live = sets.map((s) => s.map(contact).filter(Boolean)).filter((s) => s.length > 1);
    // one solid button on the screen: «Merge all» when there are several sets, otherwise the Merge of the only one
    const many = live.length > 1;
    put(head, h('div.ttl', h('h1', t('duplicates')), h('small', live.length ? t('merge_t') : '')), many ? primary(t('merge_all', { n: live.length }), { size: 'sm', icon: 'merge', onclick: async () => {
      if (!(await confirm(t('merge_all_q'), t('merge_all_t'), t('merge'), false))) return;
      for (const s of live) { const ids = s.slice().sort((a, b) => score(b) - score(a)).map((c) => c.id); await mergeIds(ids, true); }
      toast(t('merged'), 'success'); sets = null; drawDups(); drawSide();
    } }) : null);
    if (!live.length) { put(list, empty('merge', t('no_dups'), t('no_dups_t'))); return; }
    put(list, h('div.dupl', live.map((s) => {
      const best = s.slice().sort((a, b) => score(b) - score(a))[0];
      let keep = best.id;
      const radios = keepPicker(s, keep, (v) => { keep = v; });
      const doMerge = async () => {
        await mergeIds([keep, ...s.map((c) => c.id).filter((x) => x !== keep)]);
        sets = sets.filter((x) => !x.includes(keep)); drawDups(); drawSide();
      };
      const card = h('sav-card.dset', { appearance: 'outlined' }, radios, h('div.prow', btn(t('open'), { size: 'sm', icon: 'folder-open', href: '#/c/' + keep }), many ? btn(t('merge'), { size: 'sm', icon: 'merge', variant: 'primary', appearance: 'soft', onclick: doMerge }) : primary(t('merge'), { size: 'sm', icon: 'merge', onclick: doMerge })));
      // its right click: merge into the one chosen, or open one of them
      card.soMenu = () => [['merge', t('merge'), () => doMerge().catch(fail)], '-', ...s.map((c) => ['folder-open', t('open') + ' · ' + fullName(c), () => go('#/c/' + c.id)])];
      return card;
    })));
  }
  /** The contacts to merge, each with a round button: the one ticked is kept, the others fill in what it lacks */
  function keepPicker(s, keep, onpick) {
    const radios = h('sav-radio-group', { value: keep, 'aria-label': t('keep_this') }, s.map((c) => h('div.drow', h('sav-radio', { value: c.id, 'aria-label': t('keep_this') }), avatar(c, 34),
      h('div', h('b', fullName(c)), h('small', [...new Set([subline(c), ...c.emails.map((x) => x.value), ...c.phones.map((x) => x.value)].filter(Boolean))].slice(0, 3).join(' · '))))));
    radios.addEventListener('change', () => onpick(radios.value));
    return radios;
  }
  /** Two or more contacts chosen in the list, the same person: which one to keep (the most complete, to start with), then merged */
  function mergeDialog(ids) {
    const s = ids.map(contact).filter(Boolean);
    if (s.length < 2) return fail({ code: 'merge_two' });
    if (s.length > 20) return fail({ code: 'merge_many' });
    let keep = s.slice().sort((a, b) => score(b) - score(a))[0].id;
    dialog({ title: t('merge_n', { n: s.length }), width: '30rem', cls: 'mergedlg', body: [h('p.mnote', t('merge_t') + ' ' + t('merge_trash')), h('div.dset.mlist', keepPicker(s, keep, (v) => { keep = v; }))],
      actions: [{ label: t('cancel') }, { label: t('merge'), icon: 'merge', primary: true, run: async () => {
        await mergeIds([keep, ...s.map((c) => c.id).filter((x) => x !== keep)]);
        sel.clear(); sets = null; refresh(); go(hashOf(view.kind === 'trash' || view.kind === 'duplicates' ? { kind: 'all' } : view, keep));
      } }] });
  }
  async function mergeIds(ids, quiet) {
    const r = await api('con.merge', { ids });
    relinkPhotos(ids.slice(1), r.contact?.id || ids[0]);
    S.contacts = S.contacts.filter((c) => !ids.slice(1).includes(c.id));
    S.trash += ids.length - 1;
    putContact(r.contact);
    if (!quiet) toast(t('merged'), 'success');
  }

  // ---------------------------------------------------------------- actions
  const refresh = () => { drawSide(); drawBottom(); drawList(); show(open); };
  // the star (sav-favourite-button) is already pressed: the rest follows a moment later, so its animation is seen and
  // the open contact is not drawn again
  let starLater = 0;
  // ---------------------------------------------------------------- the right click (and a long press): what fits where it is
  /** Favourite or not, for one or many contacts */
  const starItems = (ids) => { const all = ids.every((id) => contact(id)?.favorite); return [[all ? 'star-off' : 'star', t(all ? 'unstar' : 'star'), () => (ids.length === 1 ? setStar(contact(ids[0]), !all) : starMany(ids, !all)).catch(fail)]]; };
  async function starMany(ids, on) { for (const id of ids) { const r = await api('con.contact.star', { id, on }); putContact(r.contact); } refresh(); }
  /** The groups, each with a tick when all those contacts are in it: a press adds them, or takes them out */
  const groupItems = (ids) => [{ head: t('add_to_group') }, ...S.groups.map((g) => {
    const all = ids.every((id) => contact(id)?.groups.includes(g.id));
    return ['', g.name, async () => { const r = await api('con.bulk', { ids, do: all ? 'group.remove' : 'group.add', group: g.id }); r.contacts.forEach(putContact); refresh(); }, { check: all }];
  }), ['tag-plus', t('new_group') + '…', () => groupDialog(null, ids)]];
  /** The empty space of the list and its header: what is chosen, or what this place can do */
  function pageItems() {
    const run = (p) => Promise.resolve(p).catch(fail);
    if (sel.size) {
      const ids = [...sel];
      if (view.kind === 'trash') return [{ head: t('n_selected', { n: ids.length }) }, ['rotate-ccw', t('restore'), () => run(restore(ids))], ['trash-2', t('delete_forever'), () => run(purge(ids)), { danger: true }], '-', ['x', t('clear_sel'), () => { sel.clear(); drawList(); }]];
      return [{ head: t('n_selected', { n: ids.length }) }, ...starItems(ids), ...groupItems(ids),
        view.kind === 'group' ? ['tag', t('remove_from_group'), () => run(bulk('group.remove', view.id))] : null, '-',
        ids.length > 1 ? ['merge', t('merge') + '…', () => mergeDialog(ids)] : null,
        ['download', t('export'), () => run(import('./files.js').then((m) => m.exportDialog({ ids })))], ['trash', t('delete_contact'), () => run(remove(ids)), { danger: true }], '-',
        ['x', t('clear_sel'), () => { sel.clear(); drawList(); }]];
    }
    if (view.kind === 'trash') return trash?.length ? [['trash-2', t('empty_trash'), () => run(emptyTrash()), { danger: true }]] : null;
    if (view.kind === 'duplicates') return null;
    const g = view.kind === 'group' ? group(view.id) : null;
    return [['user-plus', t('new_contact'), () => run(newContact()), { kbd: 'Alt+Shift+N' }],
      shown.length ? ['square-check', t('select_all'), () => { shown.forEach((c) => sel.add(c.id)); drawList(); }, { kbd: 'Mod+A' }] : null,
      view.kind === 'all' ? ['file-up', t('import_file'), () => run(import('./files.js').then((m) => m.importDialog()))] : null,
      shown.length ? ['download', t('export'), () => run(import('./files.js').then((m) => m.exportDialog(g ? { group: g.id } : {})))] : null,
      view.kind !== 'birthdays' ? '-' : null,
      view.kind !== 'birthdays' ? { head: t('sort_by_h') } : null,
      view.kind !== 'birthdays' ? ['', t('sort_first'), () => setPrefs({ sort: 'first' }).then(drawList), { check: prefs().sort !== 'last' }] : null,
      view.kind !== 'birthdays' ? ['', t('sort_last'), () => setPrefs({ sort: 'last' }).then(drawList), { check: prefs().sort === 'last' }] : null,
      ...(g ? ['-', ['pencil', t('rename'), () => groupDialog(g)], ['trash', t('delete_group'), () => run(deleteGroup(g)), { danger: true }]] : [])];
  }
  /** The card of a contact (outside its fields): what its buttons do */
  function cardItems(c) {
    const run = (p) => Promise.resolve(p).catch(fail);
    if (c.deleted) return [['rotate-ccw', t('restore'), () => run(restore([c.id]))], ['trash-2', t('delete_forever'), () => run(purge([c.id])), { danger: true }]];
    const party = partyUrl(c);
    return [['pencil', t('edit'), () => run(edit(c)), { kbd: 'Alt+Shift+E' }], [c.me ? 'x' : 'circle-user', t(c.me ? 'not_me' : 'this_is_me'), () => run(setMe(c, !c.me))],
      party ? ['party-popper', t('plan_party'), () => window.open(party, '_blank', 'noopener')] : null, '-', ...starItems([c.id]), ...groupItems([c.id]), '-',
      ['download', t('export'), () => run(import('./files.js').then((m) => m.exportDialog({ ids: [c.id], one: fullName(c) })))],
      ['copy', t('copy_v'), () => copyText([fullName(c), ...c.emails.map((x) => x.value), ...c.phones.map((x) => x.value)].join('\n'))],
      ['printer', t('print'), () => print()], '-', ['trash', t('delete_contact'), () => run(remove([c.id])), { danger: true, kbd: 'Delete' }]];
  }
  /** "this is me": the card of the owner of the account (one at most) */
  async function setMe(c, on) {
    const { id, extra, created, updated, deleted, photo, ...rest } = c;
    const r = await api('con.contact.save', { ...rest, id, me: on, relation: on ? '' : c.relation });
    putContact(r.contact);
    if (on) toast(t('me_set', { name: fullName(r.contact) }), 'success');
    refresh();
  }
  async function setStar(c, on) {
    const r = await api('con.contact.star', { id: c.id, on });
    putContact(r.contact);
    clearTimeout(starLater);
    starLater = setTimeout(() => { drawSide(); drawBottom(); drawList(); if (open === c.id) document.querySelector('.ctool .starb')?.set(r.contact.favorite); }, 350);
  }
  async function bulk(doWhat, gid) {
    const ids = [...sel];
    const r = await api('con.bulk', { ids, do: doWhat, group: gid });
    r.contacts.forEach(putContact);
    if (doWhat === 'group.remove') sel.clear();
    refresh();
  }
  async function remove(ids) {
    await api('con.contact.delete', { ids });
    const gone = S.contacts.filter((c) => ids.includes(c.id));
    S.contacts = S.contacts.filter((c) => !ids.includes(c.id));
    S.trash += gone.length; trash = null;
    ids.forEach((id) => sel.delete(id));
    const al = toast(ids.length === 1 ? t('deleted_one') : t('deleted_n', { n: ids.length }), 'neutral', { duration: 7000 });
    const undo = h('sav-button', { size: 'sm', appearance: 'outline', variant: 'neutral', style: 'margin-inline-start:.7rem' }, t('undo'));
    undo.addEventListener('click', () => { al.remove(); restore(ids, gone).catch(fail); });
    al?.append(undo);
    if (ids.includes(open)) go(hashOf(view, null)); else refresh();
  }
  async function restore(ids, back) {
    await api('con.contact.restore', { ids });
    const list2 = back || (trash || []).filter((c) => ids.includes(c.id));
    list2.forEach((c) => putContact({ ...c, deleted: null }));
    S.trash = Math.max(0, S.trash - ids.length);
    if (trash) trash = trash.filter((c) => !ids.includes(c.id));
    ids.forEach((id) => sel.delete(id));
    toast(t('restored'), 'success');
    if (view.kind === 'trash' && ids.includes(open)) go(hashOf(view, null)); else refresh();
  }
  async function purge(ids) {
    if (!(await confirm(t('delete_forever_q'), t('delete_forever_t'), t('delete_forever')))) return;
    await api('con.contact.purge', { ids });
    trash = (trash || []).filter((c) => !ids.includes(c.id));
    S.trash = trash.length;
    ids.forEach((id) => sel.delete(id));
    if (ids.includes(open)) go(hashOf(view, null)); else refresh();
  }
  async function emptyTrash() {
    if (!(await confirm(t('empty_trash'), t('empty_trash_t'), t('delete_forever')))) return;
    await api('con.trash.empty', {});
    trash = []; S.trash = 0; sel.clear();
    go(hashOf(view, null)); refresh();
  }
  async function edit(c) {
    const { openEditor } = await import('./editor.js');
    const r = await openEditor(c);
    if (r) { putContact(r); refresh(); }
  }
  async function newContact() {
    const { openEditor } = await import('./editor.js');
    const r = await openEditor(null, { groups: view.kind === 'group' ? [view.id] : [], favorite: view.kind === 'fav' });
    if (r) { putContact(r); go(hashOf(view.kind === 'trash' || view.kind === 'duplicates' ? { kind: 'all' } : view, r.id)); if (cur?.key === key) refresh(); }
  }
  /** The groups of some contacts: a press adds them all to a group, or takes them out when they all are in it already. */
  function groupMenu(ids, c) {
    const trig = h('sav-button', { icon: 'tag', label: t('add_to_group'), title: t('add_to_group'), appearance: 'ghost', variant: 'neutral', square: true, size: 'sm' });
    return drop(trig, () => {
      const items = S.groups.map((g) => {
        const all = ids.every((id) => contact(id)?.groups.includes(g.id));
        return ['', g.name, async () => { const r = await api('con.bulk', { ids, do: all ? 'group.remove' : 'group.add', group: g.id }); r.contacts.forEach(putContact); refresh(); }, { check: all }];
      });
      return [{ head: t('add_to_group') }, ...items, items.length ? '-' : null, ['tag-plus', t('new_group') + '…', () => groupDialog(null, ids)]];
    }, { placement: 'bottom-end', label: t('add_to_group') });
  }
  function groupDialog(g = null, add = []) {
    const name = h('sav-input', { label: t('group_name'), value: g?.name || '', maxlength: 60, autofocus: true });
    let color = g?.color || '';
    const cp = colorPop(t('group_color'), color || '#4338ca', (v) => { color = v; }, { list: ['#4338ca', '#0b7a87', '#1a7f37', '#b7791f', '#c4362f', '#c2307a', '#6a2cf0', '#0a78c2', '#4a5875', '#8f6500'] });
    dialog({ title: g ? t('rename') : t('new_group'), width: '26rem', body: h('div.form', name, h('div', h('span.flabel', t('group_color')), cp)), actions: [{ label: t('cancel') }, { label: g ? t('save') : t('create'), primary: true, run: async () => {
      const r = await api('con.group.save', { id: g?.id, name: name.value, color: color || undefined, add });
      setGroups(r.groups);
      if (add.length) add.forEach((id) => { const c = contact(id); if (c && !c.groups.includes(r.id)) c.groups.push(r.id); });
      if (!g && !add.length) go(placeHash({ kind: 'group', id: r.id })); else refresh();
    } }] });
  }
  async function deleteGroup(g) {
    if (!g || !(await confirm(t('delete_group'), t('delete_group_t'), t('delete')))) return;
    const r = await api('con.group.delete', { id: g.id });
    setGroups(r.groups);
    S.contacts.forEach((c) => { c.groups = c.groups.filter((x) => x !== g.id); });
    go('#/');
  }

  // ---------------------------------------------------------------- keys and the search of actions
  const onKey = (e) => {
    const other = [...document.querySelectorAll('sav-dialog[open], sav-drawer[open], sav-dropdown[open]')].some((d) => d !== dlg);
    if (e.defaultPrevented || other || e.target.closest?.('sav-input, input, textarea, sav-textarea, [contenteditable]')) return;
    const c = open ? contact(open) : null;
    // a letter is a shortcut only with ⌥⇧ (Alt+Shift), never alone: read from the key itself (on a Mac ⌥ changes the character)
    const L = e.altKey && e.shiftKey && !e.metaKey && !e.ctrlKey && /^Key[A-Z]$/.test(e.code) ? e.code[3].toLowerCase() : null;
    if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); search.focus(); }
    else if (L === 'n') { e.preventDefault(); newContact(); }
    else if (L === 'e' && c) { e.preventDefault(); edit(c); }
    else if (L === 's' && c) { e.preventDefault(); const fb = document.querySelector('.ctool sav-favourite-button'); if (fb) fb.toggle(); else setStar(c, !c.favorite).catch(fail); }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && (sel.size || c) && view.kind !== 'trash') { e.preventDefault(); remove(sel.size ? [...sel] : [c.id]).catch(fail); }
    else if (e.key === 'ArrowDown' && view.kind !== 'duplicates') { e.preventDefault(); step(1); }
    else if (e.key === 'ArrowUp' && view.kind !== 'duplicates') { e.preventDefault(); step(-1); }
    else if ((e.metaKey || e.ctrlKey) && e.key === 'a' && view.kind !== 'duplicates') { e.preventDefault(); shown.forEach((x) => sel.add(x.id)); drawList(); }
    else if (e.key === 'Escape' && !dlg) { if (sel.size) { sel.clear(); drawList(); } }
  };
  addEventListener('keydown', onKey);
  commands([t('all_contacts'), [['user-plus', t('new_contact'), () => newContact(), 'Alt+Shift+N'], ['tag-plus', t('new_group'), () => groupDialog()], ['file-up', t('import_file'), () => import('./files.js').then((m) => m.importDialog())],
    ['download', t('export'), () => import('./files.js').then((m) => m.exportDialog({}))], ['search', t('search_contacts'), () => search.focus(), '/'],
    ['star', t('favorites'), '#/fav'], ['cake', t('birthdays'), '#/birthdays'], ['merge', t('duplicates'), '#/duplicates'], ['trash', t('trash'), '#/trash']]]);

  const redrawAll = () => { sets = null; trash = view.kind === 'trash' ? null : trash; start(); };
  async function start() {
    drawSide();
    drawBottom();
    if (view.kind === 'trash' && !trash) { put(list, skeleton('rows', { n: 6, head: false })); try { trash = (await api('con.trash')).contacts; } catch (e) { fail(e); trash = []; } }
    drawList();
    show(open);
  }
  let wasMobile = mobile();
  const onResize = () => { if (mobile() !== wasMobile) { wasMobile = mobile(); drawSide(); } };
  addEventListener('resize', onResize);
  // the places pinned, or their order, chosen again (here, in another tab, from the account): the side and the bar drawn again
  const onHome = (e) => { if (e.detail?.app === 'savcontacts') { drawSide(); drawBottom(); } };
  addEventListener('savoffice-home', onHome);
  // new and changed contacts (from the phone, another tab, another app) appear by themselves: every 30 seconds while the
  // page is in sight, and at once when it comes back in sight
  let polling = false;
  const poll = async () => {
    if (document.hidden || polling || !navigator.onLine) return;
    polling = true;
    try {
      const was = open ? JSON.stringify(contact(open)) : null;
      if (!(await loadChanges())) return;
      sets = null;
      if (view.kind === 'trash') trash = null;
      drawSide(); drawBottom();
      if (view.kind === 'trash') await start(); else drawList();
      // the contact open: gone to the trash elsewhere → the list; changed → drawn again
      if (open && !contact(open) && view.kind !== 'trash') go(hashOf(view, null));
      else if (open && JSON.stringify(contact(open)) !== was) show(open);
    } catch { /* offline, or signed out: the next time */ } finally { polling = false; }
  };
  const pollTimer = setInterval(poll, 30000);
  const onSeen = () => { if (!document.hidden) poll(); };
  document.addEventListener('visibilitychange', onSeen);
  start();
  return { key, page, show, redrawAll, leave: () => { clearInterval(pollTimer); document.removeEventListener('visibilitychange', onSeen); open = null; dlg?.hide(); removeEventListener('keydown', onKey); removeEventListener('resize', onResize); removeEventListener('savoffice-home', onHome); io?.disconnect(); if (cur?.page === page) cur = null; } };
}

/** The keys of the address book. */
export function shortcutsDialog() {
  const row = (keys, label) => h('div.orow', h('div.orow-t', h('b', label)), h('div.orow-c', keys.map((k) => h('sav-kbd', K(k)))));
  dialog({ title: t('shortcuts'), width: '28rem', body: h('sav-card.ocard', { appearance: 'outlined' }, h('div.orows', row(['Alt+Shift+N'], t('k_new')), row(['/', 'Mod+F'], t('k_search')), row(['↑', '↓'], t('k_move')), row(['Alt+Shift+E'], t('k_edit')), row(['Alt+Shift+S'], t('k_star')), row(['Delete'], t('k_del')), row(['Mod+A'], t('select_all')), row(['Mod+?'], t('shortcuts')), row(['Mod+J'], t('actions_search')))), actions: [{ label: t('close') }] });
}
