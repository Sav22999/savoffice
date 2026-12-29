/**
 * The mail: the mailboxes and their folders on the side, the list of messages, the message open.
 *
 * Two kinds of view:
 *   all/<role>          the same folder of every mailbox at once (inbox, drafts, sent, archive, junk, trash): each mailbox
 *                       is asked in parallel (one request each) and the lists are merged by date. "More" asks each
 *                       mailbox for its next page only when its messages run out in the merged list.
 *   <mailbox>/<folder>  one folder of one mailbox.
 * Every row knows its mailbox and folder (a, f), so the actions work the same in both kinds of view.
 * On phones one pane at a time: the list, or the message; the folders in a drawer.
 * A double click on a message opens it in a window of its own, larger, over the list (openWindow).
 */
import { btn, confirm, dialog, drop, dropBtn, empty, errText, fail, face, h, icon, iconBtn, menuAt, mobile, put, toast } from './ui.js';
import { getLang, t } from './i18n.js';
import { S, api, takeState } from './store.js';
import { commands, go, prefs, setPrefs } from './account.js';
import { ROLES, roleBox, shell, sumUnread } from './shell.js';
import { down } from './down.js';
import { kindOf, previewKit } from '../../assets/savoffice/preview.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';

/** How often new mail is checked while the mail is on screen and the tab in front (settings: 30 s … 15 min, or by hand only). */
const every = () => { const v = Number(prefs().every ?? 60); return [30, 60, 120, 300, 600, 900, 0].includes(v) ? v : 60; };
const key = (m) => `${m.a}|${m.f}|${m.uid}`;
const acc = (id) => S.accounts.find((x) => x.id === id);
const enc = encodeURIComponent;

/** The state of the screen; it lives as long as the page (coming back from the settings keeps the folders). */
const M = { filter: '', view: null, rows: [], buf: {}, total: 0, sel: new Set(), open: null, q: '', loading: false, more: false, page: 0, gen: 0 };
/** The message in a window of its own: {m, d: the dialog, show, on}, or null. One at a time. */
let win = null;

/** The locale of the dates: British English or Italian, always with the 24-hour clock (as the rest of the suite). */
const loc = () => (getLang() === 'it' ? 'it-IT' : 'en-GB');
function fmtDate(iso) {
  if (!iso) return '';
  const d = new Date(iso), now = new Date(), l = loc();
  if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString(l, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  if (d.getFullYear() === now.getFullYear()) return d.toLocaleDateString(l, { day: 'numeric', month: 'short' });
  return d.toLocaleDateString(l, { day: '2-digit', month: '2-digit', year: '2-digit' });
}
const longDate = (iso) => iso ? new Date(iso).toLocaleString(loc(), { dateStyle: 'medium', timeStyle: 'short', hourCycle: 'h23' }) : '';
const size = (n) => n < 1024 ? n + ' B' : n < 1048576 ? Math.round(n / 1024) + ' KB' : (n / 1048576).toFixed(1).replace('.0', '') + ' MB';
const who = (p) => p?.name || p?.email || t('nobody');
/** The role of the folder a message is in ('inbox', 'drafts', 'trash'…), or '' for a folder of one's own. */
const roleOf = (m) => S.folders[m.a]?.list?.find((f) => f.raw === m.f)?.role || '';
const isDraft = (m) => m.draft || roleOf(m) === 'drafts';
/** Where a menu opened from another menu appears: at the pointer, or under the thing it is about. */
const at = (e, el) => (e?.clientX ? { x: e.clientX, y: e.clientY } : (({ left, bottom }) => ({ x: left + 16, y: bottom }))(el.getBoundingClientRect()));

// ------------------------------------------------------------------ loading

/** Folders of every mailbox, in parallel; each mailbox that fails says so on the side instead of stopping the others. */
export async function loadFolders() {
  await Promise.all(S.accounts.map(async (a) => {
    try { const r = await api('ml.folders', null, { a: a.id }); S.folders[a.id] = { list: r.folders, special: r.special, err: null, labels: !!r.labels }; a.special = r.special; }
    catch (e) { if (e.code === 'vault_locked') throw e; S.folders[a.id] = { list: S.folders[a.id]?.list || [], special: S.folders[a.id]?.special || a.special || {}, err: e }; }
  }));
}

/** The first page of the view (or the next one: more). */
async function loadList(more = false) {
  const v = M.view, gen = more ? M.gen : ++M.gen;
  M.loading = true;
  if (!more) { M.rows = []; M.buf = {}; M.page = 0; M.more = false; M.total = 0; }
  try {
    if (v.kind === 'box') {
      const r = await api('ml.list', null, { a: v.a, f: v.f, page: more ? M.page + 1 : 0, q: M.q, filter: M.filter });
      if (gen !== M.gen) return;
      if (more) M.page++;
      M.rows.push(...r.messages.map((m) => ({ ...m, a: v.a, f: v.f })));
      M.total = r.total; // null: not known yet (the attachments filter looks at the messages a block at a time)
      M.more = typeof r.more === 'boolean' ? r.more : (M.page + 1) * r.pageSize < r.total;
    } else await fillAll(gen, M.rows.length + 50);
  } finally { if (gen === M.gen) M.loading = false; }
}

/** The merged list of a role: the newest message among the heads of every mailbox, until $want are shown. */
async function fillAll(gen, want) {
  const role = M.view.role;
  for (const a of S.accounts) {
    if (M.buf[a.id]) continue;
    const f = roleBox(a, role);
    M.buf[a.id] = f ? { f, rows: [], page: -1, done: false, total: 0 } : { f: null, rows: [], page: -1, done: true, total: 0 };
  }
  const fetchNext = async (id) => {
    const b = M.buf[id];
    try {
      const r = await api('ml.list', null, { a: id, f: b.f, page: b.page + 1, q: M.q, filter: M.filter.startsWith('label:') ? '' : M.filter });
      b.page++;
      b.rows.push(...r.messages.map((m) => ({ ...m, a: id, f: b.f })));
      b.total = r.total ?? null;
      b.done = typeof r.more === 'boolean' ? !r.more : (b.page + 1) * r.pageSize >= r.total;
    } catch (e) { if (e.code === 'vault_locked') throw e; b.done = true; b.err = e; }
  };
  while (M.rows.length < want) {
    const empty = Object.keys(M.buf).filter((id) => !M.buf[id].done && !M.buf[id].rows.length);
    if (empty.length) { await Promise.all(empty.map(fetchNext)); if (gen !== M.gen) return; continue; }
    let best = null;
    for (const b of Object.values(M.buf)) if (b.rows.length && (!best || String(b.rows[0].date) > String(best.rows[0].date))) best = b;
    if (!best) break;
    M.rows.push(best.rows.shift());
  }
  M.total = Object.values(M.buf).some((b) => b.total === null) ? null : Object.values(M.buf).reduce((s, b) => s + b.total, 0);
  M.more = Object.values(M.buf).some((b) => b.rows.length || !b.done);
  const errs = Object.entries(M.buf).filter(([, b]) => b.err);
  if (errs.length) toast(t('some_failed', { list: errs.map(([id]) => acc(id)?.email).join(', ') }), 'warning');
}

// ------------------------------------------------------------------ actions on messages

/** The messages chosen: the selection, or the one open. */
const picked = () => M.sel.size ? M.rows.filter((m) => M.sel.has(key(m))) : M.open ? M.rows.filter((m) => key(m) === key(M.open)).concat(M.rows.some((m) => key(m) === key(M.open)) ? [] : [M.open]) : [];
/** Groups by mailbox and folder: one request each. */
const groups = (list) => { const g = new Map(); for (const m of list) { const k = m.a + '|' + m.f; if (!g.has(k)) g.set(k, { a: m.a, f: m.f, uids: [] }); g.get(k).uids.push(m.uid); } return [...g.values()]; };

async function act(kind, list = picked(), extra = {}) {
  if (!list.length) return;
  const gone = kind === 'move' || kind === 'delete';
  let forever = true; // a delete moves to the trash; from the trash (or with no trash) the server deletes for good, and says so
  for (const g of groups(list)) {
    if (kind === 'seen' || kind === 'flagged') await api('ml.flag', { a: g.a, f: g.f, uids: g.uids, flag: kind, on: extra.on });
    else if (kind === 'move') await api('ml.move', { a: g.a, f: g.f, uids: g.uids, to: extra.to });
    else if (kind === 'delete') { const r = await api('ml.delete', { a: g.a, f: g.f, uids: g.uids }); if (!r.forever) forever = false; }
  }
  const ks = new Set(list.map(key)), inWin = win && ks.has(key(win.m));
  if (gone) {
    if (inWin) win.d.hide();
    const idx = M.rows.findIndex((m) => ks.has(key(m)));
    M.rows = M.rows.filter((m) => !ks.has(key(m)));
    if (M.total !== null) M.total = Math.max(0, M.total - list.length);
    if (M.open && ks.has(key(M.open))) {
      const next = !mobile() && M.rows[Math.min(idx, M.rows.length - 1)];
      M.open = null;
      if (next) openMessage(next); else showReader();
    }
    M.sel.clear();
    toast(t(kind === 'delete' ? (forever ? 'deleted_n' : 'trashed_n') : 'moved_n', { n: list.length }), 'success');
  } else for (const m of M.rows) if (ks.has(key(m))) m[kind] = !!extra.on;
  if (!gone && inWin) win.m[kind] = !!extra.on;
  if (M.open && ks.has(key(M.open))) M.open[kind] = !!extra.on;
  if (kind === 'flagged') document.querySelectorAll('.reader').forEach((r) => { if (ks.has(r.dataset.k)) r.star(!!extra.on); });
  drawList();
  refreshCounts();
}

// ------------------------------------------------------------------ the screen

let els = null, timer = 0;

export async function mailScreen(root, path, compose) {
  if (!S.accounts.length) { const { reroute } = await import('./app.js'); reroute(); return; }
  // #/m/all/<role> · #/m/<mailbox>/<folder>[/<uid>]
  const [p0 = 'all', p1 = 'inbox', p2 = ''] = path;
  let view = p0 === 'all' ? { kind: 'all', role: ROLES.some((r) => r[0] === p1) ? p1 : 'inbox' } : acc(p0) ? { kind: 'box', a: p0, f: p1 || 'INBOX' } : { kind: 'all', role: 'inbox' };
  // with one mailbox the folders of "all" are simply its own
  if (view.kind === 'all' && S.accounts.length === 1) view = { kind: 'box', a: S.accounts[0].id, f: roleBox(S.accounts[0], view.role) || 'INBOX' };
  const same = M.view && JSON.stringify(M.view) === JSON.stringify(view) && root.contains(els?.list);
  if (!same) { M.view = view; M.sel.clear(); M.q = ''; M.filter = ''; if (!els || !root.contains(els?.list)) build(root); else els.search.value = ''; } // another folder: its whole list, not the last search
  else if (!root.contains(els?.list)) build(root);
  drawNav();
  setTitle();
  // the folders come later on a page opened from its address: then the list says the folder's own name (Spam, not Junk)
  if (!Object.keys(S.folders).length) loadFolders().then(() => { drawNav(); setTitle(); const t1 = els?.head.querySelector('.lttl h1'); if (t1) t1.textContent = viewName(); }).catch(fail);
  if (!same) {
    put(els.list, skeleton('rows', { head: false }));
    els.head.replaceChildren(listHead());
    try { await loadList(); } catch (e) { if (e.code === 'vault_locked') throw e; put(els.list, empty('circle-alert', errText(e), e.data?.server || '', btn(t('retry'), { onclick: () => mailScreen(root, path, compose) }))); return stop; }
    drawList();
  }
  if (p2 && view.kind === 'box') openMessage({ a: view.a, f: view.f, uid: +p2 }, true);
  else if (!p2 && M.open && same) { /* keep it */ } else if (!p2) { M.open = null; showReader(); }
  els.root.dataset.pane = p2 ? 'read' : 'list';
  if (compose) { const { composeDialog } = await import('./compose.js'); composeDialog({ mode: 'new', to: compose.get('to') || '', cc: compose.get('cc') || '', bcc: compose.get('bcc') || '', subject: compose.get('subject') || '', body: compose.get('body') || '' }); history.replaceState(null, '', '#/'); }
  clearInterval(timer);
  if (every()) timer = setInterval(poll, every() * 1000);
  addEventListener('keydown', keys);
  setCommands();
  return stop;
}
function stop() { clearInterval(timer); removeEventListener('keydown', keys); document.body.classList.remove('inapp'); }

function build(root) {
  const list = h('div.mrows', { role: 'listbox', 'aria-multiselectable': 'true', tabindex: '-1' });
  const head = h('div.mlhead');
  const read = h('section.mread', { 'aria-live': 'polite' });
  const search = h('sav-input.msearch', { type: 'search', placeholder: t('search_mail'), clearable: true, pill: true, 'aria-label': t('search_mail') }, icon('search', { slot: 'prefix' }));
  let st = 0;
  search.addEventListener('input', () => { clearTimeout(st); st = setTimeout(() => { if (search.value.trim() === M.q) return; M.q = search.value.trim(); reload(); }, 450); });
  search.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { clearTimeout(st); M.q = search.value.trim(); reload(); } if (e.key === 'Escape') search.blur(); });
  const fab = h('sav-button.so-fab.mfab', { variant: 'primary', appearance: 'solid', icon: 'square-pen', label: t('compose'), onclick: () => openCompose({ mode: 'new' }) });
  const frame = shell(root, { fixed: true, current: current(), search, compose: () => openCompose({ mode: 'new' }) });
  const listPane = h('section.mlist', head, list);
  // the right click on the list outside a message: what the list itself can do
  listPane.soMenu = () => [['square-pen', t('compose'), () => openCompose({ mode: 'new' })], ['refresh-cw', t('refresh'), () => refresh(true).catch(fail)], '-',
    ['square-check', t('select_all'), () => { M.rows.forEach((m) => M.sel.add(key(m))); drawList(); }, { disabled: !M.rows.length }]];
  const r = h('div.mail', { 'data-pane': 'list' }, listPane, read, fab);
  put(frame.main, r);
  els = { root: r, frame, list, head, read, search, listPane };
  // more messages when the end of the list comes into view
  const io = new IntersectionObserver((e) => { if (e[0].isIntersecting && M.more && !M.loading) more(); }, { root: list, rootMargin: '300px' });
  els.sentinel = h('div.msent');
  io.observe(els.sentinel);
  showReader();
}
/** The item of the side menu of this view. */
const current = (v = M.view) => v.kind === 'all' ? 'all:' + v.role : `f:${v.a}:${v.f}`;


function viewName(v = M.view) {
  if (v.kind === 'all') return t('role_' + v.role);
  const f = S.folders[v.a]?.list?.find((x) => x.raw === v.f);
  return f ? (f.role ? t('role_' + f.role) : f.name.split(f.delim || '/').pop()) : v.f === 'INBOX' ? t('role_inbox') : v.f;
}
function setTitle() {
  const unread = M.view.kind === 'all' ? sumUnread(M.view.role) : (S.folders[M.view.a]?.list?.find((x) => x.raw === M.view.f)?.unread || 0);
  document.title = (unread ? `(${unread}) ` : '') + viewName() + ' – SavMail';
}
function drawNav() { els?.frame.setCurrent(current()); }


/**
 * The icon of the sender's domain on the avatar (lib/icons.php fetches it, so the sender never sees the reader): asked once
 * per domain and page; while it comes, and when there is none, the initials stay. Free mail (gmail.com…) keeps the initials.
 */
const FREE = new Set(['gmail.com', 'googlemail.com', 'outlook.com', 'outlook.it', 'hotmail.com', 'hotmail.it', 'live.com', 'live.it', 'msn.com', 'yahoo.com', 'yahoo.it', 'ymail.com', 'rocketmail.com',
  'icloud.com', 'me.com', 'mac.com', 'libero.it', 'virgilio.it', 'tiscali.it', 'alice.it', 'tim.it', 'fastwebnet.it', 'email.it', 'inwind.it', 'iol.it', 'blu.it', 'giallo.it', 'aol.com', 'gmx.com',
  'gmx.net', 'gmx.de', 'gmx.it', 'web.de', 'proton.me', 'protonmail.com', 'protonmail.ch', 'pm.me', 'tutanota.com', 'tuta.io', 'zoho.com', 'mail.com', 'yandex.com', 'yandex.ru', 'qq.com', '163.com',
  'pec.it', 'legalmail.it', 'postecert.it']);
const ICONS = new Map();
function senderIcon(av, email) {
  const dom = String(email || '').split('@')[1]?.toLowerCase();
  if (!dom || FREE.has(dom) || prefs().icons === false || !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(dom)) return av;
  const url = `api/?r=ml.icon&d=${enc(dom)}`;
  let p = ICONS.get(dom);
  if (!p) { p = new Promise((res) => { const im = new Image(); im.onload = () => res(im.naturalWidth > 0); im.onerror = () => res(false); im.src = url; }); ICONS.set(dom, p); }
  p.then((ok) => { if (ok) { av.setAttribute('image', url); av.classList.add('logo'); } });
  return av;
}

// ------------------------------------------------------------------ the list

function listHead() {
  const all = h('sav-checkbox.selall', { 'aria-label': t('select_all') });
  all.addEventListener('change', () => { if (all.checked) M.rows.forEach((m) => M.sel.add(key(m))); else M.sel.clear(); drawList(); });
  const title = h('div.lttl', h('h1', viewName()), h('small.muted.lcount', ''));
  // while messages are chosen their number takes the place of the title (as in SavContacts)
  const selc = h('b.lselc', { 'aria-live': 'polite' });
  // in the Trash the messages go for good (the server does so): its own icon and words
  const inTrash = M.view.kind === 'all' ? M.view.role === 'trash' : roleBox(acc(M.view.a), 'trash') === M.view.f;
  const bulk = h('div.bulk', { hidden: true },
    iconBtn('archive', t('archive'), () => act('move', picked(), { to: 'archive' })),
    iconBtn('octagon-alert', t('spam'), () => act('move', picked(), { to: 'junk' })),
    inTrash ? iconBtn('trash-2', t('delete_forever'), () => act('delete')) : iconBtn('trash', t('to_trash'), () => act('delete')),
    iconBtn('mail-open', t('mark_read'), () => act('seen', picked(), { on: true })),
    iconBtn('mail', t('mark_unread'), () => act('seen', picked(), { on: false })),
    iconBtn('star', t('star'), () => act('flagged', picked(), { on: true })),
    moveMenu(() => picked()));
  els.bulk = bulk; els.selall = all; els.lcount = title.querySelector('.lcount'); els.selc = selc;
  // checking for new mail belongs to the folder on screen: at the end of its row (it turns while it works)
  // the icon is inside the button (not its icon attribute) so that it can turn; while it turns the button does nothing
  const btnR = h('sav-button.lrefresh', { appearance: 'ghost', variant: 'neutral', size: 'sm', square: true, label: t('refresh') }, h('sav-icon', { name: 'refresh-cw' }));
  btnR.addEventListener('click', () => { refresh(true).catch(fail); });
  const again = h('sav-tooltip', { content: t('refresh'), placement: 'bottom', delay: 350 }, btnR);
  els.again = btnR;
  spin(!!refreshing);
  // filtering the list (the mail server does it, over the whole folder): read, unread, starred, attachments, a Gmail label
  const fbtn = h('sav-button.lfilter', { appearance: 'ghost', variant: 'neutral', size: 'sm', square: true, label: t('filter'), title: t('filter') }, h('sav-icon', { name: 'filter' }));
  const fdrop = drop(fbtn, () => {
    // one choice: the chosen one shows a tick in place of its icon (plain items, so the menu closes on a choice)
    const opt = (v, ic, label) => [M.filter === v ? 'check' : ic, label, () => setFilter(v), { style: M.filter === v ? 'font-weight:600' : null }];
    const a = M.view.kind === 'box' ? S.folders[M.view.a] : null;
    const labels = a?.labels ? (a.list || []).filter((f) => !f.role && f.raw !== M.view.f).slice(0, 60) : [];
    return [{ head: t('show') }, opt('', 'inbox', t('f_all')), opt('unread', 'mail', t('f_unread')), opt('read', 'mail-open', t('f_read')), opt('flagged', 'star', t('f_flagged')), opt('att', 'paperclip', t('f_att')),
      labels.length ? '-' : null, labels.length ? { head: t('f_label') } : null, ...labels.map((f) => opt('label:' + f.raw, 'folder', f.name.split(f.delim || '/').join(' › ')))];
  }, { placement: 'bottom-end', label: t('filter') });
  els.filterBtn = fbtn;
  // the Trash and the Spam empty in one go (as «Empty the trash» in the other apps): a soft danger button, after a confirm
  const role = M.view.kind === 'all' ? M.view.role : ['trash', 'junk'].find((r) => roleBox(acc(M.view.a), r) === M.view.f);
  // a square, as the other buttons of this bar (with words it left no room for the folder's name and count): its name in the tip
  const eLabel = t(role === 'trash' ? 'empty_trash' : 'empty_spam');
  els.emptyBtn = role === 'trash' || role === 'junk' ? h('sav-button', { size: 'sm', icon: 'trash-2', square: true, label: eLabel, variant: 'danger', appearance: 'soft', onclick: () => emptyFolder(role).catch(fail) }) : null;
  const emptyTip = els.emptyBtn ? h('sav-tooltip.lempty', { content: eLabel, placement: 'bottom', delay: 350, hidden: true }, els.emptyBtn) : null;
  els.emptyTip = emptyTip;
  return h('div.lbar', all, title, selc, h('div.spacer'), emptyTip, fdrop, again, bulk);
}

/** The star of a message (sav-favourite-button, as in the other apps): in its row and in the bar of the message open. */
function starButton(m, cls = '') {
  const b = h('sav-favourite-button' + cls, { icon: 'star', pressed: !!m.flagged, appearance: 'ghost', size: 'sm', label: t('star') });
  b.addEventListener('change', (e) => { if (e.target !== b) return; act('flagged', [m], { on: b.pressed }).catch((x) => { b.toggleAttribute('pressed', !!m.flagged); fail(x); }); });
  return b;
}

function row(m) {
  const k = key(m), a = acc(m.a), sentish = /^(sent|drafts)$/.test(M.view.kind === 'all' ? M.view.role : (S.folders[m.a]?.list?.find((f) => f.raw === m.f)?.role || ''));
  const person = sentish ? (m.to?.[0] || m.from) : m.from;
  const cb = h('sav-checkbox.rsel', { checked: M.sel.has(k), 'aria-label': t('select') });
  cb.addEventListener('change', () => { cb.checked ? M.sel.add(k) : M.sel.delete(k); markSel(); });
  // always there when the message is starred; otherwise only with the pointer over the row, in place of the date (app.css)
  const star = starButton(m, '.rstar' + (m.flagged ? '.on' : ''));
  star.addEventListener('click', (e) => e.stopPropagation());
  star.addEventListener('keydown', (e) => e.stopPropagation());
  const av = senderIcon(face(who(person), null, 34), person?.email);
  // the avatar chooses the message, by touch too (no pointer over it there to show the box): the whole square, the box only shows it
  const pick = h('div.rpick', { title: t('select') }, av, cb);
  pick.addEventListener('click', (e) => { e.stopPropagation(); M.sel.has(k) ? M.sel.delete(k) : M.sel.add(k); markSel(); });
  const el = h('div.mrow' + (m.seen ? '' : '.unread') + (M.open && key(M.open) === k ? '.active' : '') + (M.sel.has(k) ? '.sel' : ''), { role: 'option', tabindex: 0, 'aria-selected': String(M.sel.has(k)), 'data-k': k },
    pick,
    h('div.rbody',
      h('div.rl1', h('span.rfrom', sentish ? t('to_x', { x: who(person) }) : who(person)), m.draft ? h('span.rdraft', t('draft')) : null, h('span.spacer'),
        m.att ? icon('paperclip', { class: 'ratt', label: t('attachments') }) : null,
        M.view.kind === 'all' && S.accounts.length > 1 ? h('span.adot.small', { style: `--c:${a?.color || '#8f6500'}`, title: a?.email }) : null,
        h('time.rdate', { datetime: m.date || '' }, fmtDate(m.date))),
      h('div.rl2', h('span.rsubj', m.subject || t('no_subject')), m.answered ? icon('reply', { class: 'rans', label: t('answered') }) : null)),
    star);
  // what can be done with this message (with the ones chosen, when it is one of them): its right click and ⌘J (SavOffice.context)
  el.soMenu = (e) => msgItems(M.sel.has(k) && M.sel.size > 1 ? picked() : [m], at(e, el), { open: true });
  el.addEventListener('click', (e) => {
    if (e.shiftKey || e.metaKey || e.ctrlKey) { M.sel.has(k) ? M.sel.delete(k) : M.sel.add(k); markSel(); return; }
    if (e.detail > 1) return; // the second press of a double click: the first one has already opened it
    if (m.draft || (S.folders[m.a]?.list?.find((f) => f.raw === m.f)?.role === 'drafts')) { openDraft(m); return; }
    openMessage(m);
  });
  el.addEventListener('dblclick', (e) => {
    if (onePane() || e.shiftKey || e.metaKey || e.ctrlKey || isDraft(m) || e.target.closest('.rpick, .rstar')) return;
    getSelection()?.removeAllRanges(); // the word that a double click selects
    openWindow(m);
  });
  el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); el.click(); } });
  return el;
}

/**
 * What can be done with some messages, in the same order wherever it is asked: the right click of a row of the list (with
 * open: also opening it) and of the message open (reader: as its bar, «Mark as unread» closes it). pos: where «Move to…»
 * opens its folders. Delete in the Trash deletes forever (the server does so), and says it.
 */
function msgItems(list, pos, o = {}) {
  const one = list.length === 1, m = list[0], draft = one && isDraft(m), all = (r) => list.every((x) => roleOf(x) === r);
  return [
    o.open && one ? ['folder-open', t('open'), () => (draft ? openDraft(m) : openMessage(m))] : null,
    o.open && one && !draft && !onePane() ? ['mail-open', t('open_win'), () => openWindow(m)] : null,
    o.open && one && !draft ? ['app-window', t('new_tab'), () => window.open(`${location.pathname}${location.search}#/m/${enc(m.a)}/${enc(m.f)}/${m.uid}`, '_blank', 'noopener')] : null,
    one ? '-' : { head: t('n_selected', { n: list.length }) },
    one && !draft ? ['reply', t('reply'), () => openCompose({ mode: 'reply', msg: m })] : null, one && !draft ? ['reply-all', t('reply_all'), () => openCompose({ mode: 'all', msg: m })] : null, one && !draft ? ['forward', t('forward'), () => openCompose({ mode: 'forward', msg: m })] : null, one && !draft ? '-' : null,
    list.every((x) => x.seen) ? ['mail', t('mark_unread'), () => act('seen', list, { on: false }).then(() => { if (o.reader) shut(m); }).catch(fail)] : ['mail-open', t('mark_read'), () => act('seen', list, { on: true }).catch(fail)],
    list.every((x) => x.flagged) ? ['star-off', t('unstar'), () => act('flagged', list, { on: false }).catch(fail)] : ['star', t('star'), () => act('flagged', list, { on: true }).catch(fail)], '-',
    ['folder-input', t('move_to') + '…', () => menuAt(pos.x, pos.y, moveItems(list), { label: t('move_to') }), { disabled: new Set(list.map((x) => x.a)).size !== 1 }],
    ['archive', t('archive'), () => act('move', list, { to: 'archive' }).catch(fail), { disabled: all('archive') }], ['octagon-alert', t('spam'), () => act('move', list, { to: 'junk' }).catch(fail), { disabled: all('junk') }], '-',
    all('trash') ? ['trash-2', t('delete_forever'), () => act('delete', list).catch(fail), { danger: true }] : ['trash', t('to_trash'), () => act('delete', list).catch(fail), { danger: true }],
  ].filter(Boolean);
}

const FILTERS = { unread: 'f_unread', read: 'f_read', flagged: 'f_flagged', att: 'f_att' };
function filterName() {
  if (!M.filter) return '';
  if (M.filter.startsWith('label:')) { const raw = M.filter.slice(6), f = M.view.kind === 'box' && S.folders[M.view.a]?.list?.find((x) => x.raw === raw); return t('f_label_x', { x: f ? f.name.split(f.delim || '/').pop() : raw }); }
  return t(FILTERS[M.filter] || 'f_all');
}
/** The filter button stands out while a filter is on. */
function paintFilter() {
  const b = els?.filterBtn;
  if (!b) return;
  b.setAttribute('variant', M.filter ? 'primary' : 'neutral');
  b.setAttribute('appearance', M.filter ? 'soft' : 'ghost');
  b.setAttribute('aria-pressed', String(!!M.filter));
  b.setAttribute('label', M.filter ? `${t('filter')}: ${filterName()}` : t('filter'));
  b.title = b.getAttribute('label');
}
function setFilter(v) {
  if (M.filter === v) return;
  M.filter = v;
  M.sel.clear();
  paintFilter();
  reload();
}

let selBack = null;
function markSel() {
  els.list.querySelectorAll('.mrow').forEach((r) => { const on = M.sel.has(r.dataset.k); r.classList.toggle('sel', on); r.setAttribute('aria-selected', String(on)); const c = r.querySelector('.rsel'); if (c && c.checked !== on) c.checked = on; });
  els.bulk.hidden = !M.sel.size;
  // installed: the back of the phone ends the choice first
  if (M.sel.size && !selBack) selBack = window.savBack?.open(() => { selBack = null; M.sel.clear(); drawList(); }); else if (!M.sel.size && selBack) { const b = selBack; selBack = null; b(); }
  els.selall.checked = M.sel.size > 0 && M.sel.size === M.rows.length;
  els.selall.indeterminate = M.sel.size > 0 && M.sel.size < M.rows.length;
  els.root.classList.toggle('selecting', M.sel.size > 0);
  // in a narrow list (phones, tablets) only the number: the words went under the buttons
  if (els.selc) { els.selc.textContent = M.sel.size ? (els.listPane.clientWidth < 460 ? String(M.sel.size) : t('n_selected', { n: M.sel.size })) : ''; els.selc.setAttribute('aria-label', M.sel.size ? t('n_selected', { n: M.sel.size }) : ''); }
}

function drawList() {
  if (!els) return;
  if (!M.rows.length) put(els.list, empty(M.q ? 'search' : 'inbox', M.q ? t('nothing_found') : t('folder_empty'), M.q ? t('nothing_found_t', { q: M.q }) : ''));
  else put(els.list, M.rows.map(row), M.more ? h('div.mmore', btn(t('load_more'), { size: 'sm', appearance: 'ghost', onclick: () => more() })) : null, els.sentinel);
  if (!M.open) showReader();
  if (els.emptyTip) els.emptyTip.hidden = !M.rows.length;
  if (els.lcount) els.lcount.textContent = [M.total === null ? t('results_more', { n: M.rows.length }) : M.total ? (M.q || M.filter ? t(M.total === 1 ? 'results_1' : 'results_n', { n: M.total }) : t(M.total === 1 ? 'messages_1' : 'messages_n', { n: M.total })) : '', M.filter ? filterName() : ''].filter(Boolean).join(' · ');
  paintFilter();
  markSel();
}

/** Empty the trash / Delete all spam: every message of that folder (of every address in the merged view), for good. */
async function emptyFolder(role) {
  const ids = M.view.kind === 'all' ? S.accounts.filter((a) => roleBox(a, role)).map((a) => a.id) : [M.view.a];
  if (!ids.length || !await confirm(t(role === 'trash' ? 'empty_trash_q' : 'empty_spam_q'), t(role === 'trash' ? 'empty_trash_t' : 'empty_spam_t'), t(role === 'trash' ? 'empty_trash' : 'empty_spam'))) return;
  let n = 0;
  for (const a of ids) n += (await api('ml.empty', { a, role })).n || 0;
  if (win) win.d.hide();
  M.open = null; M.sel.clear();
  toast(t('emptied_n', { n }), 'success');
  await reload();
  refreshCounts();
}
async function more() {
  if (M.loading || !M.more) return;
  try { await loadList(true); drawList(); } catch (e) { fail(e); }
}
async function reload() {
  put(els.list, skeleton('rows', { head: false }));
  try { await loadList(); drawList(); } catch (e) { put(els.list, empty('circle-alert', errText(e), e.data?.server || '')); }
}
async function refreshCounts() {
  await loadFolders().catch(() => {});
  drawNav();
  setTitle();
}
/** By hand (the button) or every few minutes: the counts, and the first page when nothing would move under the pointer. */
/** Only one check at a time: a second press (or the timer) waits for the one under way; the button turns meanwhile. */
let refreshing = null;
function spin(on) {
  const b = els?.again;
  if (!b) return;
  b.classList.toggle('spin', on);
  b.toggleAttribute('aria-busy', on);
  b.setAttribute('aria-disabled', String(on));
}
function refresh(hand) {
  if (refreshing) return refreshing;
  spin(true);
  refreshing = (async () => {
    await refreshCounts();
    const quiet = !M.sel.size && els.list.scrollTop < 40 && M.rows.length <= 50;
    if (hand || quiet) { const keep = M.open; await loadList().catch(fail); M.open = keep; drawList(); }
  })().finally(() => { refreshing = null; spin(false); });
  return refreshing;
}
function poll() { if (document.visibilityState === 'visible' && navigator.onLine !== false) refresh(false).catch(() => {}); }

// ------------------------------------------------------------------ moving

function moveMenu(list) {
  return dropBtn('folder-input', t('move_to'), () => moveItems(list()), { caret: false });
}
/** The folders where some messages can go (all of one mailbox: a message moves only inside its own). */
function moveItems(sel) {
  const ids = [...new Set(sel.map((m) => m.a))];
  if (ids.length !== 1) return [{ head: t('move_one_mailbox') }];
  const F = S.folders[ids[0]]?.list || [];
  return [{ head: t('move_to') }, ...F.filter((f) => !sel.every((m) => m.f === f.raw)).map((f) => [ROLES.find((r) => r[0] === f.role)?.[1] || 'folder', f.role ? t('role_' + f.role) : f.name, () => act('move', sel, { to: f.raw }).catch(fail)])];
}

// ------------------------------------------------------------------ the message

function showReader(content) {
  if (!els) return;
  // nothing open: "pick a message" while the list has some; an empty folder says so once, in the list
  if (!content) put(els.read, M.rows.length ? h('div.rempty', empty('mail', t('pick_message'))) : h('div.rempty'));
  else put(els.read, content);
}

/** On phones the list and the message take turns: there the message is already as large as the screen, no window for it. */
const onePane = () => matchMedia('(max-width: 760px)').matches;

/** A message from its mailbox, which marks it as read. A double click is a click too: the pane and the window then wait for the same answer. */
let asked = null;
function ask(m) {
  const k = key(m);
  if (asked?.k === k) return asked.p;
  const images = prefs().images === 'always' || prefs().imgFrom?.includes(m.from?.email);
  const p = api('ml.msg', null, { a: m.a, f: m.f, uid: m.uid, images: images ? 1 : '' }).then((r) => {
    const inList = M.rows.find((x) => key(x) === k);
    if (inList && !inList.seen) { inList.seen = true; els.list.querySelector(`.mrow[data-k="${CSS.escape(k)}"]`)?.classList.remove('unread'); refreshCounts(); }
    return r.message;
  }).finally(() => { if (asked?.p === p) asked = null; });
  asked = { k, p };
  return p;
}

async function openMessage(m, fromUrl = false) {
  M.open = { ...m };
  els.list.querySelectorAll('.mrow.active').forEach((r) => r.classList.remove('active'));
  els.list.querySelector(`.mrow[data-k="${CSS.escape(key(m))}"]`)?.classList.add('active');
  els.root.dataset.pane = 'read';
  const href = `#/m/${enc(m.a)}/${enc(m.f)}/${m.uid}`;
  if (M.view.kind === 'box' && location.hash !== href) history.replaceState(history.state, '', href);
  // on phones the message is a step of its own: Back closes it
  if (mobile() && !fromUrl && !history.state?.ml) history.pushState({ ml: 1 }, '', location.href);
  showReader(skeleton('page', { n: 9 }));
  try {
    const got = await ask(m);
    if (!M.open || key(M.open) !== key(m)) return;
    Object.assign(M.open, got);
    showReader(reader(M.open));
  } catch (e) {
    if (e.code === 'vault_locked') { dispatchEvent(new Event('savmail-locked')); return; }
    showReader(h('div.rempty', empty('circle-alert', errText(e), e.data?.server || '', btn(t('retry'), { onclick: () => openMessage(m, true) }))));
  }
}

/** Where a message is read: the pane beside the list, or the window (openWindow). on: whether it still shows this one. */
const pane = { show: showReader, on: (m) => M.open === m };

/** The message in a window of its own, over the list, with the same bar and the same keys: a double click on its row, or its menu. */
async function openWindow(m) {
  if (win) return;
  const box = h('div.mwin'), w = win = { m: { ...m }, show: (c) => put(box, c), on: (x) => win === w && w.m === x };
  w.d = dialog({ title: m.subject || t('no_subject'), width: '64rem', cls: 'msgdlg', body: box, onclose: () => { if (win === w) win = null; } });
  const load = async () => {
    w.show(skeleton('page', { n: 9 }));
    try {
      // the click before the double click has asked for it, or it is already in the pane
      const got = M.open && key(M.open) === key(m) && M.open.html !== undefined ? M.open : await ask(m);
      if (win !== w) return;
      w.show(reader(Object.assign(w.m, got), w));
    } catch (e) {
      if (e.code === 'vault_locked') { dispatchEvent(new Event('savmail-locked')); return; }
      w.show(h('div.rempty', empty('circle-alert', errText(e), e.data?.server || '', btn(t('retry'), { onclick: load }))));
    }
  };
  await load();
}

/** A message marked as unread closes wherever it is open. */
function shut(m) {
  if (win && key(win.m) === key(m)) win.d.hide();
  if (M.open && key(M.open) === key(m)) closeMessage();
}

function closeMessage() {
  if (history.state?.ml) { history.back(); return; } // popstate closes it
  doClose();
}
function doClose() {
  M.open = null;
  if (!els) return;
  els.root.dataset.pane = 'list';
  els.list.querySelectorAll('.mrow.active').forEach((r) => r.classList.remove('active'));
  showReader();
  if (M.view.kind === 'box' && /\/\d+$/.test(location.hash)) history.replaceState(null, '', `#/m/${enc(M.view.a)}/${enc(M.view.f)}`);
}
addEventListener('popstate', () => { if (els && M.open && !history.state?.ml) doClose(); });

/** The page shown inside the frame: the safe HTML of the message on white paper, with its own styles. No scripts can run in it. */
function frameDoc(m) {
  const csp = `default-src 'none'; img-src data: ${m.imagesShown ? 'https: http:' : ''}; style-src 'unsafe-inline'; font-src data:`;
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}"><meta name="referrer" content="no-referrer"><base target="_blank">
<style>html{color-scheme:light}body{margin:0;padding:18px 20px;font:15px/1.55 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Inter,Arial,sans-serif;color:#1d1b16;background:#fff;overflow-wrap:anywhere}
img{max-width:100%;height:auto}table{max-width:100%}td,th{overflow-wrap:break-word}td a,th a{overflow-wrap:anywhere}pre{white-space:pre-wrap}blockquote{margin:.6em 0 .6em .3em;padding-left:.9em;border-left:3px solid #e2d9c3;color:#5c5546}
a{color:#7a5600}.plain{white-space:pre-wrap;font:inherit}.plain .q{color:#7a7262}</style><style>${m.css || ''}</style></head><body>${m.html || ''}</body></html>`;
}

/** The message as it is read, in the pane or in its window (w). */
function reader(m, w = pane) {
  const a = acc(m.a);
  const frame = h('iframe.rframe', { sandbox: 'allow-same-origin allow-popups allow-popups-to-escape-sandbox', referrerpolicy: 'no-referrer', title: m.subject || t('message'), srcdoc: frameDoc(m) });
  const fit = () => { try { const d = frame.contentDocument; if (!d?.body) return; frame.style.height = Math.max(90, Math.ceil(d.body.getBoundingClientRect().height)) + 'px'; } catch { /* not ready */ } };
  frame.addEventListener('load', () => {
    fit();
    try {
      const d = frame.contentDocument;
      new ResizeObserver(fit).observe(d.body);
      d.querySelectorAll('img').forEach((i) => i.addEventListener('load', fit));
      // the keys pressed in the frame do not reach the window
      d.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && w !== pane) w.d.hide();
        if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'f' && window.SavOffice?.find?.()) e.preventDefault();
      });
      // a mailto: link writes a message here; the others open in a new tab without saying where they come from
      d.addEventListener('click', (e) => { const l = e.target.closest?.('a[href]'); if (!l) return; const href = l.getAttribute('href'); if (/^mailto:/i.test(href)) { e.preventDefault(); openCompose({ mode: 'new', a: m.a, to: decodeURIComponent(href.slice(7).split('?')[0]) }); } });
    } catch { /* nothing to watch */ }
  });
  const showImages = async (always) => {
    if (always === 'sender') await setPrefs({ imgFrom: [...new Set([...(prefs().imgFrom || []), m.from?.email].filter(Boolean))].slice(-300) });
    const r = await api('ml.msg', null, { a: m.a, f: m.f, uid: m.uid, images: 1, peek: 1 });
    if (w.on(m)) w.show(reader(Object.assign(m, r.message, { imagesShown: true }), w));
  };
  if (prefs().images === 'always' || prefs().imgFrom?.includes(m.from?.email)) m.imagesShown = true;
  const held = m.held > 0 && !m.imagesShown ? h('sav-alert.held', { variant: 'neutral', appearance: 'soft' }, h('sav-icon', { name: 'image-off', slot: 'icon' }),
    h('div', h('b', t('held_n', { n: m.held })), h('div.small.muted', t('held_t'))),
    h('div.prow.wrap', btn(t('show_images'), { size: 'sm', onclick: () => showImages() }), m.from?.email ? btn(t('always_from', { x: m.from.email }), { size: 'sm', appearance: 'ghost', onclick: () => showImages('sender') }) : null)) : null;
  const people = (label, list) => list?.length ? h('div.rppl', h('span.muted', label + ' '), list.map((p, i) => h('span', { title: p.email }, (i ? ', ' : '') + who(p)))) : null;
  // the bar: back stays on the left, what does not fit goes in the "…" menu (the last to go: reply, archive and delete)
  const more = dropBtn('ellipsis', t('more'), () => {
    const r = more.getBoundingClientRect();
    return [tools.filter((x) => x.el.hidden).map(({ it }) => (it === '-' ? it : it[0] === 'move' ? ['folder-input', t('move_to') + '…', () => menuAt(r.left, r.bottom, moveItems([m]), { label: t('move_to') })]
      : it[0] === 'star' ? [m.flagged ? 'star-off' : 'star', t(m.flagged ? 'unstar' : 'star'), it[2]] : it.slice(0, 3)))].flat();
  }, { caret: false, placement: 'bottom-end' });
  const starTip = h('sav-tooltip', { content: t('star'), placement: 'bottom', delay: 350 }, starButton(m));
  starTip.on = (v) => starTip.firstElementChild.toggleAttribute('pressed', !!v);
  const tools = [
    ['reply', t('reply'), () => openCompose({ mode: 'reply', msg: m }), { kbd: 'Alt+Shift+R' }, 9],
    ['reply-all', t('reply_all'), () => openCompose({ mode: 'all', msg: m }), { kbd: 'Alt+Shift+A' }, 4],
    ['forward', t('forward'), () => openCompose({ mode: 'forward', msg: m }), { kbd: 'Alt+Shift+F' }, 6],
    '-',
    ['archive', t('archive'), () => act('move', [m], { to: 'archive' }), { kbd: 'Alt+Shift+E' }, 7],
    ['octagon-alert', t('spam'), () => act('move', [m], { to: 'junk' }), {}, 2],
    [...(roleOf(m) === 'trash' ? ['trash-2', t('delete_forever')] : ['trash', t('to_trash')]), () => act('delete', [m]), { kbd: '#' }, 8],
    '-',
    ['mail', t('mark_unread'), async () => { await act('seen', [m], { on: false }); shut(m); }, { kbd: 'Alt+Shift+U' }, 5],
    ['star', t(m.flagged ? 'unstar' : 'star'), () => act('flagged', [m], { on: !m.flagged }), {}, 3],
    ['move', t('move_to'), null, {}, 1],
  ].map((it) => ({ it, rank: it[4], el: it === '-' ? h('span.tsep') : it[0] === 'move' ? moveMenu(() => [m]) : it[0] === 'star' ? starTip : iconBtn(it[0], it[1], it[2], it[3]) }));
  const row = h('div.rtools', tools.map((x) => x.el));
  const tool = h('div.rtool', iconBtn('arrow-left', t('back'), () => closeMessage(), { class: 'rback' }), h('span.tsep.rbsep'), row, more);
  const fitTools = () => {
    if (!row.clientWidth) return;
    const over = () => row.scrollWidth > row.clientWidth + 1;
    for (const x of tools) x.el.hidden = false;
    more.hidden = true;
    if (!over()) return;
    more.hidden = false;
    for (const x of tools.filter((y) => y.rank).sort((p, q) => p.rank - q.rank)) {
      x.el.hidden = true;
      // a separator only between two groups that still show something
      let before = false, sep = null;
      for (const y of tools) { if (y.it === '-') { y.el.hidden = true; if (before) sep = y.el; } else if (!y.el.hidden) { if (sep) sep.hidden = false; sep = null; before = true; } }
      if (!over()) return;
    }
  };
  const seen = new ResizeObserver(fitTools);
  seen.observe(tool);
  seen.observe(tools[0].el); // its width comes when the button is drawn
  // each attachment: a press shows it (previewAtt), the arrow on its side downloads it at once
  const atts = m.atts?.length ? h('div.ratts', h('div.small.muted', icon('paperclip'), ' ', t(m.atts.length === 1 ? 'attachments_1' : 'attachments_n', { n: m.atts.length })), h('div.attl', m.atts.map((x, i) =>
    Object.assign(h('div.att', { title: x.name },
      h('button.attp', { type: 'button', onclick: () => previewAtt(m, i) }, icon(attIcon(x)), h('span.attn', x.name), h('small', size(x.size))),
      h('button.attd', { type: 'button', onclick: () => saveAtt(m, x), title: t('download'), 'aria-label': `${t('download')} ${x.name}` }, icon('download'))),
    // its right click: the same two things as its press and its arrow
    { soMenu: () => [['eye', t('preview'), () => previewAtt(m, i)], ['download', t('download'), () => saveAtt(m, x)]] })))) : null;
  const art = h('article.reader', { 'data-k': key(m) },
    tool,
    h('div.rscroll',
      h('h1.rtitle', m.subject || t('no_subject')),
      h('div.rhead', senderIcon(face(who(m.from), null, 40), m.from?.email), h('div.grow',
        h('div.rfromline', h('b', who(m.from)), m.from?.name ? h('span.muted', ` <${m.from.email}>`) : null),
        people(t('to'), m.to), people(t('cc'), m.cc)),
        h('div.rside', h('time.muted.small', { datetime: m.date || '' }, longDate(m.date)), S.accounts.length > 1 ? h('span.achip', { style: `--c:${a?.color}` }, a?.email) : null)),
      held, h('div.rpaper', frame), atts,
      m.unsubscribe && /^https:/.test(m.unsubscribe) ? h('p.small.muted.unsub', icon('bell-off'), ' ', h('a', { href: m.unsubscribe, target: '_blank', rel: 'noopener noreferrer' }, t('unsubscribe'))) : null,
      h('div.rquick', btn(t('reply'), { icon: 'reply', onclick: () => openCompose({ mode: 'reply', msg: m }) }), btn(t('forward'), { icon: 'forward', appearance: 'ghost', onclick: () => openCompose({ mode: 'forward', msg: m }) }))));
  // the right click on the message open (its text is in a frame of its own: there the browser's menu): what its bar does
  art.soMenu = (e) => msgItems([m], at(e, art), { reader: true });
  art.star = starTip.on; // starred elsewhere (its row, the pane under the window): act
  return art;
}


// ------------------------------------------------------------------ attachments: preview, or download at once

const attUrl = (m, x) => `api/?r=ml.att&a=${enc(m.a)}&f=${enc(m.f)}&uid=${m.uid}&part=${enc(x.part)}`;
/** An attachment as the previews of SavOffice want a file. */
const attFile = (x) => ({ name: x.name || 'file', size: x.size, mime: x.type, part: x.part });
/** Downloaded, in the panel of the downloads (down.js): one saved after the other. */
const saveAtt = (m, x) => down({ name: x.name || 'file', url: attUrl(m, x), icon: attIcon(x) });
const attIcon = (x) => { const k = kindOf(attFile(x)); return k.k === 'office' ? 'file-text' : k.ic; };
const KIT = previewKit({ ctxAt: (x, y, items, o) => { if (!window.SavOffice?.context?.show?.(x, y, items, o)) menuAt(x, y, items, o); }, dialog, h, icon, iconBtn, put }, { lang: getLang });

/**
 * The attachments of a message in the preview window of SavOffice, the one of SavDrive (../../assets/savoffice/preview.js):
 * one at a time, the arrows go to the others. The file is read as data and shown with a type chosen there, never as a page
 * of this site (an HTML file shows its source); the index of an archive is read by the server (ml.archive).
 */
function previewAtt(m, start) {
  const read = new Map(); // what was read is kept while the window is open: the arrows go back at once
  const get = (x, what, ask) => { const k = what + x.part; if (!read.has(k)) { const p = ask(); read.set(k, p); p.catch(() => read.delete(k)); } return read.get(k); };
  KIT.open({
    files: m.atts.map(attFile), index: start, max: 30 * 1048576, onclose: () => read.clear(),
    source: {
      blob: (x) => get(x, 'b', async () => { const r = await fetch(attUrl(m, x), { cache: 'no-store', credentials: 'same-origin' }); if (!r.ok) throw new Error('preview'); return r.blob(); }),
      archive: (x) => get(x, 'a', () => api('ml.archive', null, { a: m.a, f: m.f, uid: m.uid, part: x.part }).then((r) => r.archive)),
    },
    info: (x) => [h('small.muted', size(x.size)), h('span.grow'), btn(t('download'), { size: 'sm', icon: 'download', onclick: () => saveAtt(m, x) })],
    menu: (x, d) => [['download', t('download'), () => saveAtt(m, x)], 'nav', '-', ['x', t('close'), () => d.hide()]],
  });
}

// ------------------------------------------------------------------ writing

async function openCompose(o) {
  // from the right click of a row the message may not have been opened yet: its text and its attachments are asked first
  if (/^(reply|all|forward)$/.test(o.mode) && o.msg && o.msg.html === undefined) {
    try { o = { ...o, msg: { ...o.msg, ...(M.open && key(M.open) === key(o.msg) && M.open.html !== undefined ? M.open : await ask(o.msg)) } }; } catch (e) { fail(e); return; }
  }
  const { composeDialog } = await import('./compose.js');
  const a = o.a || o.msg?.a || (M.view.kind === 'box' ? M.view.a : S.accounts[0].id);
  composeDialog({ ...o, a, sent: () => { if (/^(sent|drafts)$/.test(M.view.kind === 'all' ? M.view.role : '') || M.view.kind === 'box') setTimeout(() => refresh(false), 800); if (o.msg) { const r = M.rows.find((x) => key(x) === key(o.msg)); if (r && o.mode !== 'forward') { r.answered = true; drawList(); } } } });
}
async function openDraft(m) {
  try {
    const r = await api('ml.msg', null, { a: m.a, f: m.f, uid: m.uid, peek: 1, images: 1 });
    openCompose({ mode: 'draft', msg: { ...m, ...r.message }, a: m.a });
  } catch (e) { fail(e); }
}

// ------------------------------------------------------------------ keys and ⌘J

/** A menu open when the key went down: the key is the menu's (Escape closes it, and only it). */
let inMenu = false;
addEventListener('keydown', () => { inMenu = !!document.querySelector('sav-dropdown[open]'); }, true);
function keys(e) {
  // over a dialog no key of the mail works, except in the window of a message: there they are about that message
  const over = [...document.querySelectorAll('sav-dialog[open]')], w = win && over.length === 1 && over[0] === win.d ? win : null;
  if (inMenu || e.defaultPrevented || e.metaKey || e.ctrlKey || (over.length && !w) || /^(input|textarea|sav-input|sav-chip-input|sav-command)$/i.test(e.target.localName || '') || e.target.isContentEditable) return; // (sav-command: what is typed in the search of actions is not for the mail behind it)
  // a letter is a shortcut only with ⌥⇧ (Alt+Shift), never alone: read from the key itself (on a Mac ⌥ changes the character)
  const L = e.altKey && e.shiftKey && /^Key[A-Z]$/.test(e.code) ? e.code[3].toLowerCase() : null;
  if ((e.altKey && !L) || (!L && /^[a-z]$/i.test(e.key))) return;
  const i = M.open ? M.rows.findIndex((x) => key(x) === key(M.open)) : -1;
  const k = L || e.key, m = w ? w.m : M.open, list = w ? [w.m] : picked();
  if (w && !/^([rafeu#]|Delete)$/.test(k)) return; // Escape closes the window by itself
  if (k === 'c') { e.preventDefault(); openCompose({ mode: 'new' }); }
  else if (k === '/') { e.preventDefault(); els.search.focus(); }
  else if (k === 'ArrowDown' && !L && M.rows[i + 1]) { e.preventDefault(); openMessage(M.rows[i + 1]); }
  else if (k === 'ArrowUp' && !L && i > 0) { e.preventDefault(); openMessage(M.rows[i - 1]); }
  else if (!m && !M.sel.size) return;
  else if (k === 'r' && m?.html !== undefined) openCompose({ mode: 'reply', msg: m });
  else if (k === 'a' && m?.html !== undefined) openCompose({ mode: 'all', msg: m });
  else if (k === 'f' && m?.html !== undefined) openCompose({ mode: 'forward', msg: m });
  else if (k === 'e') act('move', list, { to: 'archive' }).catch(fail);
  else if (k === '#' || k === 'Delete') act('delete', list).catch(fail);
  else if (k === 'u' && m) act('seen', list, { on: false }).then(() => shut(m)).catch(fail);
  else if (k === 'Escape') { if (M.sel.size) { M.sel.clear(); drawList(); } else if (M.open) closeMessage(); }
}

const SHORTCUTS = { reply: 'Alt+Shift+R', 'reply-all': 'Alt+Shift+A', forward: 'Alt+Shift+F', archive: 'Alt+Shift+E', mail: 'Alt+Shift+U', trash: '#', 'trash-2': '#' };
/**
 * What the search of actions offers now (asked each time it opens): the message being written, or the messages chosen, or
 * the one open, with the same items as their right click and the same keys.
 */
function nowCommands() {
  const writing = document.querySelector('sav-dialog.compose[open]');
  if (writing) return writing.actions?.() || [];
  const m = win ? win.m : M.open, chosen = win ? [win.m] : picked(), open = !!m && chosen.length === 1 && key(chosen[0]) === key(m);
  // the message open instead of its row: it has the text too
  const list = open ? [m] : chosen, one = list.length === 1 ? list[0] : null, i = !win && m ? M.rows.findIndex((x) => key(x) === key(m)) : -1;
  return [
    // answering needs the text of the message: only the one open has it
    ...(list.length ? msgItems(list, null, { reader: true }) : []).filter((x) => Array.isArray(x) && x[0] !== 'folder-input' && !x[3]?.disabled && (one?.html !== undefined || !/^(reply|reply-all|forward)$/.test(x[0]))).map(([ic, label, run]) => [ic, label, run, SHORTCUTS[ic]]),
    ...(list.length ? moveItems(list).filter(Array.isArray).slice(0, 40).map(([ic, label, run]) => [ic, `${t('move_to')} › ${label}`, run]) : []),
    ...(open ? [...(m.atts || []).slice(0, 20).map((x, n) => ['eye', `${t('preview')} › ${x.name}`, () => previewAtt(m, n)]),
      !win && !onePane() ? ['mail-open', t('open_win'), () => openWindow(m)] : null,
      m.unsubscribe && /^https:/.test(m.unsubscribe) ? ['bell-off', t('unsubscribe'), () => window.open(m.unsubscribe, '_blank', 'noopener,noreferrer')] : null] : []),
    i >= 0 && M.rows[i + 1] ? ['chevron-down', t('msg_next'), () => openMessage(M.rows[i + 1]), '↓'] : null,
    i > 0 ? ['chevron-up', t('msg_prev'), () => openMessage(M.rows[i - 1]), '↑'] : null,
    !win && M.rows.length && M.sel.size < M.rows.length ? ['square-check', t('select_all'), () => { M.rows.forEach((x) => M.sel.add(key(x))); drawList(); }] : null,
    !win && M.sel.size ? ['x', t('sel_none'), () => { M.sel.clear(); drawList(); }, 'Esc'] : null,
    !win && open && !M.sel.size ? ['arrow-left', t('msg_close'), () => closeMessage(), 'Esc'] : null,
  ];
}
function setCommands() {
  commands([t('message'), nowCommands], [t('mail'), [
    ['square-pen', t('compose'), () => openCompose({ mode: 'new' }), 'Alt+Shift+C'],
    ['search', t('search_mail'), () => els.search.focus(), '/'],
    ['refresh-cw', t('refresh'), () => refresh(true)],
    ...(S.accounts.length > 1 ? ROLES.map(([r, ic]) => [ic, t('all_x', { x: t('role_' + r) }), '#/m/all/' + r]) : ROLES.map(([r, ic]) => roleBox(S.accounts[0], r) ? [ic, t('role_' + r), `#/m/${enc(S.accounts[0].id)}/${enc(roleBox(S.accounts[0], r))}`] : null)),
    ['at-sign', t('g_mailboxes'), '#/addresses'],
  ]]);
}

export { takeState, go, confirm, drop };
