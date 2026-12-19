/**
 * The chats: the list (with the last message, the ticks, what is unread, who is writing) and a chat open, with its messages
 * and the box to write. Everything shown is opened in this browser; every look of the messages (ticks, time, bubbles,
 * size, background…) follows Settings › Messages, and each chat may have its own colour and background (its info panel).
 */
import { btn, confirm, dialog, drop, empty, fail, h, icon, iconBtn, menuAt, mobile, put, select, toast, face, hue, copyText } from './ui.js';
import { getLang, has, t } from './i18n.js';
import { S, now, tell, download, size } from './store.js';
import { contact, convName, dropConv, dropMsgs, fmtId, loadMsgs, nameOf, others, pref, putConv, putContact } from './data.js';
import { deleteForAll, deliver, editMsg, isAdmin, leaveGroup, react, readNow, sendMsg, setTimer, sweep, sysMsg, typers, typing, sendGroup } from './sync.js';
import { frame } from './shell.js';
import { go } from './account.js';
import { isOpen, unlock, vaultError, vaultForm, awake } from './vault.js';
import { fetchFile, fromDrive, driveLabel, isAudio, isFetched, isImage, isVideo, suiteActions, upload } from './files.js';

export const REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];
export const TIMERS = [0, 30, 300, 3600, 28800, 86400, 604800, 2592000];
export const COLORS = ['', '#24345a', '#2563eb', '#0e7490', '#0f766e', '#15803d', '#a16207', '#c2410c', '#b91c1c', '#be185d', '#7e22ce', '#475569'];
export const WALLS = ['none', 'dots', 'grid', 'waves', 'paper', 'stars'];

// ------------------------------------------------------------------ time, ticks, names

const hour12 = () => (pref('clock') === '12' ? true : pref('clock') === '24' ? false : undefined);
export const fmtTime = (ms) => new Date(ms).toLocaleTimeString(getLang(), { hour: '2-digit', minute: '2-digit', second: pref('seconds') ? '2-digit' : undefined, hour12: hour12() });
export function fmtDay(ms) {
  const d = new Date(ms), n = new Date(), y = new Date(); y.setDate(n.getDate() - 1);
  if (d.toDateString() === n.toDateString()) return t('today');
  if (d.toDateString() === y.toDateString()) return t('yesterday');
  return d.toLocaleDateString(getLang(), { weekday: 'long', day: 'numeric', month: 'long', year: d.getFullYear() === n.getFullYear() ? undefined : 'numeric' });
}
const fmtWhen = (ms) => { const d = new Date(ms), n = new Date(); if (d.toDateString() === n.toDateString()) return new Date(ms).toLocaleTimeString(getLang(), { hour: '2-digit', minute: '2-digit', hour12: hour12() }); if (now() - ms < 6 * 86400000) return d.toLocaleDateString(getLang(), { weekday: 'short' }); return d.toLocaleDateString(getLang(), { day: 'numeric', month: 'short' }); };
export const TIMER_LABEL = (s) => (!s ? t('timer_off') : s < 60 ? t('sec_n', { n: s }) : s < 3600 ? t('min_n', { n: s / 60 }) : s < 86400 ? t(s === 3600 ? 'hour_1' : 'hour_n', { n: s / 3600 }) : s < 604800 ? t(s === 86400 ? 'day_1' : 'day_n', { n: s / 86400 }) : s < 2592000 ? t('week_1') : t('month_1'));

/** The state of a message of this account: failed, sending, sent, delivered, read (as the settings show it: '' for nothing). */
export function stateOf(m) {
  if (m.st === 'failed') return 'failed';
  if (m.st === 'sending') return 'sending';
  const to = (m.to || []).filter((x) => x !== S.me?.id);
  let s = 'sent';
  if (to.length && to.every((x) => m.rd?.[x])) s = 'read';
  else if (to.length && to.every((x) => m.dl?.[x])) s = 'delivered';
  if (s === 'read' && !pref('tickRead')) s = 'delivered';
  if (s === 'delivered' && !pref('tickDelivered')) s = 'sent';
  if (s === 'sent' && !pref('tickSent')) s = '';
  return s;
}
const ONE = '<path d="M5 8.6l3.6 3.6L17 3.8"/>', TWO = '<path d="M1.5 8.6l3.6 3.6L13.5 3.8"/><path d="M9.6 11.6l.6.6L18.6 3.8"/>';
export function ticks(m) {
  const s = stateOf(m);
  if (!s) return null;
  if (s === 'failed') return h('span.tk.failed', { title: t('st_failed') }, icon('circle-alert'));
  if (s === 'sending') return h('span.tk.sending', { title: t('st_sending') }, icon('clock'));
  return h('span.tk.' + s, { title: t('st_' + s), html: `<svg viewBox="0 0 20 15" width="17" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${s === 'sent' ? ONE : TWO}</svg>` });
}
/** The picture of a person or of a group. */
export function avatar(c, sz = 40) {
  if (c.type === 'g') return h('span.gav', { style: `--h:${hue(c.gid)};width:${sz}px;height:${sz}px` }, icon('users'));
  const id = c.peer || c.id;
  return face(nameOf(id), hue(id), sz);
}
/** The verification of a contact as three dots (1 known from a message, 2 added by its ID, 3 verified in person). */
export function levelDots(level = 1) {
  return h('span.lvl.l' + level, { title: t('level_' + level) }, h('i'), h('i'), h('i'));
}
const preview = (m) => {
  if (!m) return '';
  if (m.del) return t('msg_deleted');
  if (m.t === 'sys') return sysText(m);
  if (m.t === 'file') return (isImage(m.file) ? '📷 ' : isVideo(m.file) ? '🎬 ' : isAudio(m.file) ? '🎵 ' : '📎 ') + (m.text || m.file?.name || t('file'));
  return m.text || '';
};
export function sysText(m) {
  const by = m.by ? nameOf(m.by) : '', who = m.who ? nameOf(m.who) : '';
  // what this account did itself has its own words («Hai creato…», not «Tu ha creato…»)
  const mine = !!m.by && m.by === S.me?.id, k = (key) => (mine && has(key + '_me') ? key + '_me' : key);
  switch (m.k) {
    case 'key': return t('sys_key', { who });
    case 'created': return t(k('sys_created'), { by, name: m.val });
    case 'added': return m.who === S.me?.id ? t('sys_added_you', { by }) : t(k('sys_added'), { by, who });
    case 'removed': return m.who === S.me?.id ? t('sys_removed_you', { by }) : t(k('sys_removed'), { by, who });
    case 'left': return t(m.who === S.me?.id ? 'sys_left_me' : 'sys_left', { who });
    case 'name': return t(k('sys_name'), { by, name: m.val });
    case 'timer': return m.val ? t(k('sys_timer_on'), { by, time: TIMER_LABEL(m.val) }) : t(k('sys_timer_off'), { by });
    default: return '';
  }
}

// ------------------------------------------------------------------ text

const URL_RE = /\b((?:https?:\/\/|www\.)[^\s<>"']+[^\s<>"'.,;:!?)\]])/gi;
/** The words of a message, with its links (only http and https) when the settings say so. */
export function richText(s) {
  const out = [];
  let last = 0;
  if (pref('linkify')) for (const m of s.matchAll(URL_RE)) {
    out.push(s.slice(last, m.index));
    const href = /^www\./i.test(m[0]) ? 'https://' + m[0] : m[0];
    out.push(h('a', { href, target: '_blank', rel: 'noopener noreferrer nofollow' }, m[0]));
    last = m.index + m[0].length;
  }
  out.push(s.slice(last));
  return out;
}
const onlyEmoji = (s) => { const x = s.trim(); return x && x.length <= 16 && /^(\p{Extended_Pictographic}|\p{Emoji_Component}|\u200d|\ufe0f|\s)+$/u.test(x) && [...x.replace(/\s/g, '')].length <= 8; };

// ------------------------------------------------------------------ the screen

let current = null; // the chat open now (uid)

export async function chatsScreen(root, place, openUid) {
  const archived = place === 'archived';
  const c = openUid ? S.convs.get(openUid) : null;
  if (openUid && !c && isOpen()) { go(archived ? '#/archived' : '#/'); return null; }
  S.open = c?.uid || null;
  current = S.open;
  const panes = frame(root, archived ? 'archived' : 'chats', null, null, { open: !!c });
  const drawList = () => put(panes.list, listPane(archived));
  drawList();
  let conv = null;
  if (!isOpen()) put(panes.view, lockedPane());
  else if (c) conv = await convView(panes.view, c);
  else put(panes.view, h('div.cwelcome', empty('message-circle', t('pick_chat'), t('pick_chat_t'), h('div.prow.center', btn(t('new_chat'), { icon: 'message-circle-plus', onclick: async () => (await import('./contacts.js')).newChatDialog() }), btn(t('my_id'), { icon: 'qr-code', appearance: 'ghost', onclick: async () => (await import('./contacts.js')).myProfile() })))));
  document.title = (c ? convName(c) + ' – ' : '') + 'SavChats';
  let raf = 0;
  const onChange = (e) => {
    if (!panes.list.isConnected) return;
    if (['msgs', 'convs', 'unread', 'typing', 'contacts', 'prefs', 'all'].includes(e.detail)) { cancelAnimationFrame(raf); raf = requestAnimationFrame(drawList); }
    if (e.detail === 'vault') go(location.hash);
  };
  const onSearch = () => drawList();
  const onLock = () => { put(panes.view, lockedPane()); drawList(); };
  addEventListener('ch-change', onChange);
  addEventListener('ch-search', onSearch);
  addEventListener('ch-lock', onLock);
  return async () => {
    removeEventListener('ch-change', onChange); removeEventListener('ch-search', onSearch); removeEventListener('ch-lock', onLock);
    await conv?.();
    S.open = null;
    current = null;
  };
}

/** The pane shown while the Vault is closed: open it (or make it), or forget an archive nobody can open any more. */
export function lockedPane() {
  const box = h('div.clocked');
  const draw = () => {
    if (vaultError === 'vault_none') { put(box, h('div.stack.vbox', h('h2', t('need_vault')), vaultForm(() => go(location.hash)))); return; }
    if (vaultError === 'foreign') { put(box, empty('key-round', t('foreign_title'), t('foreign_t'), h('div.prow.center', btn(t('forget_go'), { icon: 'trash-2', variant: 'danger', appearance: 'soft', onclick: async () => { const m = await import('./contacts.js'); if (await m.forgetDialog()) go('#/'); } })))); return; }
    put(box, empty('lock', t('locked_title'), vaultError && vaultError !== 'locked' && has('va_err_' + vaultError) ? t('va_err_' + vaultError) : t('locked_t'), h('div.prow.center', btn(t('va_unlock'), { icon: 'lock-open', variant: 'primary', appearance: 'solid', onclick: async () => { if (await unlock()) go(location.hash); else draw(); } }))));
  };
  draw();
  return box;
}

// ------------------------------------------------------------------ the list

function listPane(archived) {
  const q = (S.homeQ || '').trim().toLowerCase();
  const all = [...S.convs.values()].filter((c) => (c.rev || S.last.get(c.uid)) && !!c.archived === archived);
  const match = (c) => !q || convName(c).toLowerCase().includes(q) || (c.type === 'd' && c.peer.toLowerCase().includes(q.replace(/\s/g, ''))) || preview(S.last.get(c.uid)).toLowerCase().includes(q);
  const list = all.filter(match).sort((a, b) => (!!b.pinned - !!a.pinned) || ((S.last.get(b.uid)?.at || b.created || 0) - (S.last.get(a.uid)?.at || a.created || 0)));
  const head = h('div.lhead', h('h1', t(archived ? 'nav_archived' : 'nav_chats')), h('span.spacer'),
    iconBtn('message-circle-plus', t('new_chat'), async () => (await import('./contacts.js')).newChatDialog(), { kbd: 'Alt+N' }),
    iconBtn('users', t('new_group'), async () => (await import('./contacts.js')).newGroupDialog()));
  if (!isOpen()) return [head, h('div.lempty', empty('lock', t('locked_title'), t('locked_list')))];
  if (!list.length) return [head, h('div.lempty', q ? empty('search', t('no_results'), '') : archived ? empty('archive', t('no_archived'), t('no_archived_t')) : empty('message-circle', t('no_chats'), t('no_chats_t'), h('div.prow.center', btn(t('add_contact'), { icon: 'user-plus', onclick: async () => (await import('./contacts.js')).addContactDialog() }))))];
  const rows = list.map((c) => chatRow(c));
  const box = h('div.clist', { role: 'list' }, rows);
  return [head, box];
}

function chatRow(c) {
  const m = S.last.get(c.uid), n = S.unread.get(c.uid) || 0, who = typers(c);
  const k = c.type === 'd' ? contact(c.peer) : null;
  let line;
  if (who.length && pref('showTyping')) line = h('span.typing', c.type === 'g' ? t('typing_who', { who: nameOf(who[0]) }) : t('typing'));
  else if (m) line = h('span.prev', m.me && m.t !== 'sys' && !m.del ? ticks(m) : null, c.type === 'g' && m.from && m.t !== 'sys' ? h('b', nameOf(m.from) + ': ') : m.me && c.type === 'g' && m.t !== 'sys' ? h('b', t('you') + ': ') : null, pref('preview') ? preview(m) : (m.t === 'sys' ? preview(m) : t('msg_hidden')));
  else line = h('span.prev.muted', c.type === 'g' ? t('group_n', { n: (c.members || []).length }) : fmtId(c.peer));
  const row = h('a.crow', { href: '#/' + (c.archived ? 'archived/' : 'c/') + c.uid, role: 'listitem', class: (c.uid === current ? 'on ' : '') + (n ? 'unread' : ''), 'data-uid': c.uid },
    avatar(c, 46),
    h('div.cmid', h('div.ctop', h('b.cname', convName(c)), k?.level === 3 ? icon('badge-check', { class: 'vok', title: t('level_3') }) : null, c.timer ? icon('timer', { class: 'muted', title: TIMER_LABEL(c.timer) }) : null, h('span.spacer'), m ? h('time', fmtWhen(m.at)) : null),
      h('div.cbot', line, h('span.spacer'), c.muted ? icon('bell-off', { class: 'muted' }) : null, c.pinned ? icon('pin', { class: 'muted' }) : null, n ? h('sav-badge', { variant: c.muted ? 'neutral' : 'primary', pill: true, size: 'sm' }, n > 99 ? '99+' : String(n)) : null)));
  row.addEventListener('contextmenu', (e) => { e.preventDefault(); menuAt(e.clientX, e.clientY, chatMenu(c)); });
  return row;
}
/** What can be done with a chat (right click on the list, the menu of the chat). */
export function chatMenu(c) {
  return [
    [c.pinned ? 'pin-off' : 'pin', t(c.pinned ? 'unpin' : 'pin'), () => { c.pinned = !c.pinned; putConv(c); }],
    [c.muted ? 'bell' : 'bell-off', t(c.muted ? 'unmute' : 'mute'), () => { c.muted = !c.muted; putConv(c); tell('unread'); }],
    [c.archived ? 'archive-arrow-up' : 'archive', t(c.archived ? 'unarchive' : 'archive'), () => { c.archived = !c.archived; putConv(c); if (S.open === c.uid) go(c.archived ? '#/archived/' + c.uid : '#/c/' + c.uid); }],
    S.unread.get(c.uid) ? ['check-check', t('mark_read'), () => import('./data.js').then((d) => d.markRead(c))] : null,
    c.rev ? ['file-down', t('export_chat'), () => import('./backup.js').then((b) => b.exportDialog(c))] : null,
    '-',
    ['eraser', t('clear_chat'), () => clearChat(c)],
    ['trash-2', t('delete_chat'), () => deleteChat(c), { danger: true }],
  ];
}
async function clearChat(c) {
  if (!(await confirm(t('clear_chat_q'), t('clear_chat_t'), t('clear_chat')))) return;
  const box = await loadMsgs(c.uid);
  const files = box.list.map((m) => m.file?.fuid).filter(Boolean);
  await (await import('./store.js')).api('ch.clear', { conv: c.uid });
  if (files.length) (await import('./store.js')).api('ch.file.unref', { uids: files }).catch(() => {});
  box.list = []; box.more = false;
  S.last.delete(c.uid); S.unread.delete(c.uid);
  tell('msgs');
}
async function deleteChat(c) {
  const g = c.type === 'g' && !c.left;
  if (!(await confirm(t('delete_chat_q'), t(g ? 'delete_group_t' : 'delete_chat_t'), t('delete_chat')))) return;
  if (g) await leaveGroup(c).catch(() => {});
  const box = await loadMsgs(c.uid).catch(() => null);
  const files = (box?.list || []).map((m) => m.file?.fuid).filter(Boolean);
  await dropConv(c);
  if (files.length) (await import('./store.js')).api('ch.file.unref', { uids: files }).catch(() => {});
  if (S.open === c.uid) go(c.archived ? '#/archived' : '#/');
}

// ------------------------------------------------------------------ a chat open

async function convView(pane, c) {
  awake();
  const look = () => {
    const color = c.color || pref('bubble');
    pane.style.setProperty('--mine', color || 'var(--sav-color-primary)');
    pane.style.setProperty('--mine-ink', color ? inkOn(color) : 'var(--sav-color-on-primary)');
    if (color) pane.style.setProperty('--mine-read', inkOn(color) === '#fff' ? 'var(--sun)' : '#1f5fd1'); else pane.style.removeProperty('--mine-read'); // the read ticks seen on any bubble
    if (pref('theirs')) pane.style.setProperty('--theirs', pref('theirs')); else pane.style.removeProperty('--theirs');
    pane.dataset.wall = c.wall || pref('wall');
    pane.dataset.shape = pref('shape');
    pane.dataset.size = pref('size');
    pane.dataset.density = pref('density');
  };
  look();
  const header = h('div.vhead');
  const scroller = h('div.vmsgs', { role: 'log', 'aria-live': 'polite' });
  const inner = h('div.vinner');
  scroller.append(inner);
  const banner = h('div.vbanner');
  const composer = h('div.vcomp');
  put(pane, header, banner, scroller, composer);
  let replyTo = null, editing = null, box;
  try { box = await loadMsgs(c.uid); } catch (e) { put(inner, empty('cloud-off', t('err_server'), '')); fail(e); return () => {}; }
  await sweep(c).catch(() => {});

  // ---------------------------------------------------------------- header
  const drawHead = () => {
    const who = typers(c), k = c.type === 'd' ? contact(c.peer) : null;
    const sub = who.length && pref('showTyping') ? h('small.typing', c.type === 'g' ? t('typing_who', { who: who.map(nameOf).join(', ') }) : t('typing'))
      : c.type === 'g' ? h('small', c.left ? t('group_left') : (c.members || []).map(nameOf).join(', '))
        : h('small', levelDots(k?.level || 1), ' ', fmtId(c.peer), c.timer ? [' · ', icon('timer'), ' ', TIMER_LABEL(c.timer)] : null);
    put(header,
      mobile() ? iconBtn('arrow-left', t('back'), () => go(c.archived ? '#/archived' : '#/')) : null,
      h('button.vwho', { type: 'button', onclick: () => infoPanel(c), title: t('chat_info') }, avatar(c, 40), h('span.vname', h('b', convName(c)), sub)),
      h('span.spacer'),
      iconBtn('paperclip', t('attach'), () => pickFiles()),
      iconBtn('info', t('chat_info'), () => infoPanel(c)),
      drop(h('sav-button', { icon: 'ellipsis-vertical', label: t('more'), appearance: 'ghost', variant: 'neutral', square: true, size: 'sm' }), () => chatMenu(c), { placement: 'bottom-end' }));
  };
  drawHead();

  // ---------------------------------------------------------------- what to say first (somebody new, a key changed)
  const drawBanner = () => {
    const k = c.type === 'd' ? contact(c.peer) : null;
    const parts = [];
    if (k?.blocked) parts.push(h('sav-alert', { variant: 'danger', appearance: 'soft' }, h('sav-icon', { name: 'ban', slot: 'icon' }), t('blocked_t'), ' ', btn(t('unblock'), { size: 'sm', appearance: 'outline', onclick: () => putContact({ id: k.id, blocked: false }) })));
    else if (k && k.level === 1 && !k.was) parts.push(h('sav-alert', { variant: 'warning', appearance: 'soft' }, h('sav-icon', { name: 'user-round-search', slot: 'icon' }), t('unknown_t'), h('div.prow.wrap', { style: 'margin-top:.5rem' }, btn(t('add_contact'), { size: 'sm', icon: 'user-plus', onclick: () => putContact({ id: k.id, level: 2 }) }), btn(t('block'), { size: 'sm', appearance: 'ghost', icon: 'ban', onclick: () => putContact({ id: k.id, blocked: true }) }))));
    if (k?.was) parts.push(h('sav-alert', { variant: 'warning', appearance: 'soft' }, h('sav-icon', { name: 'key-round', slot: 'icon' }), t('key_changed_t', { who: nameOf(k.id) }), h('div.prow.wrap', { style: 'margin-top:.5rem' }, btn(t('verify'), { size: 'sm', icon: 'scan-line', onclick: async () => (await import('./contacts.js')).verifyDialog(k.id) }), btn(t('key_ok'), { size: 'sm', appearance: 'ghost', onclick: () => putContact({ id: k.id, was: null }) }))));
    put(banner, parts);
    banner.hidden = !parts.length;
  };
  drawBanner();

  // ---------------------------------------------------------------- messages
  const nearBottom = () => scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 120;
  let firstUnread = Math.max(0, S.unread.get(c.uid) || 0);
  // who is writing: a bubble with three dots moving, at the bottom of the chat (Settings › Privacy › Show who is writing)
  const typeBox = h('div.vtyping', { 'aria-live': 'polite' });
  const drawTyping = () => {
    const who = pref('showTyping') && !c.left ? typers(c) : [];
    const was = !typeBox.hidden;
    const stick = nearBottom();
    typeBox.hidden = !who.length;
    if (!who.length) { typeBox.replaceChildren(); return; }
    const id = who[0], group = c.type === 'g';
    put(typeBox, h('div.msg.them.first.last.typingb', { title: group ? t('typing_who', { who: who.map(nameOf).join(', ') }) : t('typing') },
      group && pref('avatars') ? face(nameOf(id), hue(id), 30) : null,
      h('div.bcol', h('div.bub.dots', { role: 'img', 'aria-label': group ? t('typing_who', { who: who.map(nameOf).join(', ') }) : t('typing') },
        group && pref('names') ? h('div.bname', { style: `--h:${hue(id)}` }, who.length > 1 ? who.map(nameOf).join(', ') : nameOf(id)) : null,
        h('span.tdots', h('i'), h('i'), h('i'))))));
    if (!was && stick) scroller.scrollTop = scroller.scrollHeight;
  };
  const drawMsgs = (stick) => {
    const keep = !stick && !nearBottom(), from = scroller.scrollHeight - scroller.scrollTop;
    const list = box.list.filter((m) => !m.exp || m.exp > now());
    const kids = [];
    if (box.more) kids.push(h('div.vmore', btn(t('older'), { size: 'sm', appearance: 'outline', onclick: async () => { box = await loadMsgs(c.uid, true); drawMsgs(false); } })));
    if (!list.length) kids.push(h('div.vfirst', icon('lock-keyhole'), h('p', t('e2e_note'))));
    let day = '', prev = null;
    const unreadAt = firstUnread ? list.length - firstUnread : -1;
    list.forEach((m, i) => {
      const d = new Date(m.at).toDateString();
      if (pref('dateSep') && d !== day) { kids.push(h('div.vday', h('span', fmtDay(m.at)))); prev = null; }
      day = d;
      if (i === unreadAt && unreadAt > 0) kids.push(h('div.vunread', h('span', t('unread_here'))));
      const next = list[i + 1];
      const same = (a, b) => a && b && a.t !== 'sys' && b.t !== 'sys' && !!a.me === !!b.me && a.from === b.from && Math.abs(a.at - b.at) < 300000 && new Date(a.at).toDateString() === new Date(b.at).toDateString();
      kids.push(bubble(c, m, { first: !same(prev, m), last: !same(m, next) }));
      prev = m;
    });
    put(inner, kids);
    inner.append(typeBox);
    drawTyping();
    if (stick || !keep) scroller.scrollTop = scroller.scrollHeight;
    else scroller.scrollTop = scroller.scrollHeight - from;
  };
  drawMsgs(true);
  requestAnimationFrame(() => { scroller.scrollTop = scroller.scrollHeight; });
  readNow(c).catch(() => {});
  setTimeout(() => { firstUnread = 0; }, 4000);

  function bubble(c, m, o) {
    if (m.t === 'sys') return h('div.vsys', { 'data-mid': m.mid }, h('span', sysText(m), ' · ', fmtTime(m.at)));
    const mine = !!m.me;
    const el = h('div.msg', { class: (mine ? 'me ' : 'them ') + (o.first ? 'first ' : '') + (o.last ? 'last ' : '') + (m.del ? 'del ' : ''), 'data-mid': m.mid });
    const showName = c.type === 'g' && !mine && o.first && pref('names');
    const av = c.type === 'g' && !mine && pref('avatars') ? (o.last ? face(nameOf(m.from), hue(m.from), 30) : h('span.avsp')) : null;
    const b = h('div.bub');
    if (showName) b.append(h('div.bname', { style: `--h:${hue(m.from)}` }, nameOf(m.from)));
    if (m.del) b.append(h('div.btext.deleted', icon('ban'), ' ', t(mine ? 'msg_deleted_me' : 'msg_deleted')));
    else {
      if (m.reply) b.append(h('button.bquote', { type: 'button', onclick: () => jump(m.reply.mid) }, h('b', { style: `--h:${hue(m.reply.from || '')}` }, m.reply.from === S.me.id || m.reply.me ? t('you') : nameOf(m.reply.from)), h('span', m.reply.text || t('file'))));
      if (m.file) b.append(fileView(m));
      if (m.text) {
        const big = pref('bigEmoji') && !m.file && onlyEmoji(m.text);
        b.append(h('div.btext' + (big ? '.bigemoji' : ''), richText(m.text)));
      }
    }
    const meta = h('span.bmeta', m.edited && !m.del ? h('i', t('edited')) : null, m.exp ? icon('timer') : null, pref('showTime') ? h('time', { title: new Date(m.at).toLocaleString(getLang()) }, fmtTime(m.at)) : null, mine && !m.del ? ticks(m) : null);
    b.append(meta);
    if (m.st === 'failed') b.append(h('div.bfail', btn(t('send_again'), { size: 'sm', appearance: 'outline', icon: 'refresh-cw', onclick: async () => { m.st = 'sending'; drawMsgs(); await deliver(c, m); } })));
    const re = Object.entries(m.re || {});
    const reBox = re.length ? h('div.breact', Object.entries(re.reduce((a, [id, e]) => { (a[e] = a[e] || []).push(id); return a; }, {})).map(([e, ids]) => h('button.rchip', { type: 'button', class: ids.includes(S.me.id) ? 'on' : '', title: ids.map(nameOf).join(', '), onclick: () => react(c, m, ids.includes(S.me.id) ? '' : e).catch(fail) }, e, ids.length > 1 ? h('small', String(ids.length)) : null))) : null;
    const tools = m.del ? null : h('div.btools', iconBtn('heart-plus', t('react'), (bt) => reactPop(bt.button || bt, c, m), { place: 'top' }), iconBtn('reply', t('reply'), () => startReply(m), { place: 'top' }), iconBtn('ellipsis', t('more'), (bt, e) => { const r = (bt.button || bt).getBoundingClientRect(); menuAt(r.left, r.bottom, msgMenu(c, m)); }, { place: 'top' }));
    el.append(...[av, h('div.bcol', b, reBox), tools].filter(Boolean)); // (append writes a null as the text "null")
    el.addEventListener('contextmenu', (e) => { if (e.target.closest('a')) return; e.preventDefault(); if (!m.del) menuAt(e.clientX, e.clientY, msgMenu(c, m)); });
    el.addEventListener('dblclick', (e) => { if (!m.del && !e.target.closest('a,button,img,video,audio')) startReply(m); });
    // a long press on phones: the menu of the message
    let press = 0;
    el.addEventListener('touchstart', (e) => { press = setTimeout(() => { const p = e.touches[0]; if (!m.del) menuAt(p.clientX, p.clientY, msgMenu(c, m)); }, 520); }, { passive: true });
    for (const ev of ['touchend', 'touchmove', 'touchcancel']) el.addEventListener(ev, () => clearTimeout(press), { passive: true });
    return el;
  }

  function fileView(m) {
    const f = m.file;
    if (isImage(f)) {
      const img = h('img', { src: f.thumb || '', alt: f.name, loading: 'lazy', style: f.w && f.h ? `aspect-ratio:${f.w}/${f.h}` : null });
      const wrap = h('button.bimg', { type: 'button', title: f.name, onclick: () => viewer(m) }, img);
      if (isFetched(f)) fetchFile(f).then((b) => { img.src = URL.createObjectURL(b); });
      return wrap;
    }
    if ((isVideo(f) || isAudio(f))) {
      const holder = h('div.bmedia');
      const show = async () => { const b = await fetchFile(f, (p) => { bar.value = Math.round(p * 100); }); put(holder, h(isVideo(f) ? 'video' : 'audio', { src: URL.createObjectURL(b), controls: true, preload: 'metadata', playsinline: true })); };
      const bar = h('sav-progress-bar', { value: 0, hidden: true });
      if (isFetched(f)) show(); else put(holder, h('button.bfile', { type: 'button', onclick: async () => { bar.hidden = false; try { await show(); } catch (e) { fail(e); bar.hidden = true; } } }, icon(isVideo(f) ? 'film' : 'audio-lines'), h('span', h('b', f.name), h('small', size(f.size || 0))), icon('play')), bar);
      return holder;
    }
    const bar = h('sav-progress-bar', { value: 0, hidden: true });
    return h('div', h('button.bfile', { type: 'button', title: t('download'), onclick: async () => { bar.hidden = false; try { download(await fetchFile(f, (p) => { bar.value = Math.round(p * 100); }), f.name); } catch (e) { fail(e); } finally { bar.hidden = true; } } }, icon(/pdf$/i.test(f.name) ? 'file-text' : 'file'), h('span', h('b', f.name), h('small', size(f.size || 0))), icon('download')), bar);
  }

  async function viewer(m) {
    const f = m.file;
    const img = h('img.vimg', { src: f.thumb || '', alt: f.name });
    const ring = h('sav-progress-ring', { value: 0, class: 'vring' });
    const d = dialog({ title: f.name, width: '64rem', cls: 'imgdlg', body: h('div.vimgbox', img, ring), actions: [...suiteActions(f).map(([ic, l, run]) => ({ label: l, icon: ic, run: async () => { await run(); return false; } })), { label: t('download'), icon: 'download', run: async () => { download(await fetchFile(f), f.name); return false; } }, { label: t('close'), primary: true }] });
    try { const b = await fetchFile(f, (p) => { ring.value = Math.round(p * 100); }); img.src = URL.createObjectURL(b); } catch (e) { fail(e); } finally { ring.remove(); }
    return d;
  }

  const jump = (mid) => { const el = inner.querySelector(`[data-mid="${CSS.escape(mid)}"]`); if (el) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1200); } };

  function reactPop(anchor, c, m) {
    const r = anchor.getBoundingClientRect();
    const items = REACTIONS.map((e) => h('button.remo', { type: 'button', class: m.re?.[S.me.id] === e ? 'on' : '', onclick: () => { pop.remove(); react(c, m, m.re?.[S.me.id] === e ? '' : e).catch(fail); } }, e));
    const pop = h('div.rpop', { role: 'menu', style: `left:${Math.max(8, Math.min(innerWidth - 300, r.left - 120))}px;top:${Math.max(8, r.top - 56)}px` }, items);
    document.body.append(pop);
    const off = (e) => { if (!pop.contains(e.target)) { pop.remove(); removeEventListener('pointerdown', off, true); } };
    setTimeout(() => addEventListener('pointerdown', off, true), 0);
  }

  function msgMenu(c, m) {
    const mine = !!m.me, txt = m.text;
    return [
      { head: h('div.rrow', REACTIONS.map((e) => h('button.remo', { type: 'button', class: m.re?.[S.me.id] === e ? 'on' : '', onclick: () => { document.querySelector('.ctxm')?.hide?.(); react(c, m, m.re?.[S.me.id] === e ? '' : e).catch(fail); } }, e))) },
      ['reply', t('reply'), () => startReply(m)],
      txt ? ['copy', t('copy'), () => copyText(txt)] : null,
      mine && m.t === 'text' && !m.del ? ['pencil', t('edit'), () => startEdit(m)] : null,
      m.file ? ['download', t('download'), async () => download(await fetchFile(m.file), m.file.name)] : null,
      ...(m.file ? suiteActions(m.file) : []),
      ['info', t('msg_info'), () => msgInfo(c, m)],
      '-',
      ['trash', t('delete_me'), () => deleteMine(c, [m]), { danger: true }],
      mine && !m.del && m.st !== 'failed' ? ['trash-2', t('delete_all'), async () => { if (await confirm(t('delete_all_q'), t('delete_all_t'), t('delete_all'))) await deleteForAll(c, m); }, { danger: true }] : null,
    ];
  }
  async function deleteMine(c, list) {
    if (!(await confirm(t('delete_me_q'), t('delete_me_t'), t('delete_me')))) return;
    await dropMsgs(c.uid, list);
    drawMsgs();
  }
  function msgInfo(c, m) {
    const row = (label, val) => h('div.orow', h('div.orow-t', h('b', label)), h('div.orow-c', val));
    const people = (m.me ? m.to || [] : []).map((id) => row(nameOf(id), h('span.muted', m.rd?.[id] ? t('st_read') + ' · ' + new Date(m.rd[id]).toLocaleString(getLang()) : m.dl?.[id] ? t('st_delivered') + ' · ' + new Date(m.dl[id]).toLocaleString(getLang()) : t('st_sent'))));
    dialog({ title: t('msg_info'), width: '28rem', body: h('sav-card.ocard', { appearance: 'outlined' }, h('div.orows',
      row(t(m.me ? 'sent_at' : 'received_at'), new Date(m.me ? m.at : m.rx || m.at).toLocaleString(getLang())),
      !m.me ? row(t('sent_at'), new Date(m.at).toLocaleString(getLang())) : null,
      m.edited ? row(t('edited'), new Date(m.edited).toLocaleString(getLang())) : null,
      m.exp ? row(t('goes_at'), new Date(m.exp).toLocaleString(getLang())) : null,
      m.file ? row(t('file'), `${m.file.name} · ${size(m.file.size || 0)}`) : null,
      people, row(t('encryption'), h('span.muted', t('e2e_short'))))), actions: [{ label: t('close'), primary: true }] });
  }

  // ---------------------------------------------------------------- writing
  const ta = h('sav-textarea.comp', { rows: 1, resize: 'auto', placeholder: t(c.left ? 'group_left' : 'write'), 'aria-label': t('write'), maxlength: 20000, disabled: c.left || contact(c.peer)?.blocked ? true : null });
  const replyBar = h('div.vreply', { hidden: true });
  const sendBtn = h('sav-button.sendb', { icon: 'send-horizontal', label: t('send'), variant: 'primary', appearance: 'solid', square: true, disabled: c.left ? true : null });
  const attachBtn = drop(h('sav-button', { icon: 'plus', label: t('attach'), appearance: 'ghost', variant: 'neutral', square: true }), [
    ['image', t('attach_photo'), () => pickFiles('image/*,video/*')],
    ['file', t('attach_file'), () => pickFiles()],
    ['hard-drive', driveLabel(), async () => { const files = await fromDrive(); if (files?.length) await sendFiles(files); }],
  ], { placement: 'top-start' });
  put(composer, replyBar, h('div.vrow', attachBtn, ta, sendBtn));
  if (c.draft) { customElements.whenDefined('sav-textarea').then(() => { ta.value = c.draft; }); }
  const showReply = () => {
    const x = editing || replyTo;
    replyBar.hidden = !x;
    if (!x) return;
    put(replyBar, icon(editing ? 'pencil' : 'reply'), h('div.rq', h('b', editing ? t('editing') : x.me ? t('you') : nameOf(x.from)), h('span', x.text || x.file?.name || '')), iconBtn('x', t('cancel'), () => { if (editing) ta.value = ''; replyTo = null; editing = null; showReply(); }));
  };
  const startReply = (m) => { editing = null; replyTo = m; showReply(); ta.focus(); };
  const startEdit = (m) => { replyTo = null; editing = m; ta.value = m.text; showReply(); ta.focus(); };
  const send = async () => {
    const text = String(ta.value || '').replace(/\s+$/, '').replace(/^\n+/, '');
    if (!text.trim() || c.left) return;
    awake();
    typing(c, false);
    if (editing) { const m = editing; editing = null; ta.value = ''; showReply(); if (text !== m.text) await editMsg(c, m, text).catch(fail); drawMsgs(); return; }
    const reply = replyTo ? { mid: replyTo.mid, from: replyTo.me ? S.me.id : replyTo.from, text: (replyTo.text || replyTo.file?.name || '').slice(0, 160) } : null;
    replyTo = null; showReply();
    ta.value = '';
    if (c.draft) { c.draft = ''; putConv(c); }
    try { await sendMsg(c, { text, reply }); } catch (e) { fail(e); }
  };
  sendBtn.addEventListener('click', send);
  ta.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      // Enter sends (Settings › Chats), or only Ctrl/⌘+Enter; Shift+Enter is always a new line
      if (pref('enter') || e.metaKey || e.ctrlKey) { e.preventDefault(); send(); }
    } else if (e.key === 'ArrowUp' && !ta.value) {
      const last = [...box.list].reverse().find((m) => m.me && m.t === 'text' && !m.del);
      if (last) { e.preventDefault(); startEdit(last); }
    } else if (e.key === 'Escape' && (replyTo || editing)) { e.preventDefault(); e.stopPropagation(); if (editing) ta.value = ''; replyTo = null; editing = null; showReply(); }
  });
  let draftT = 0;
  ta.addEventListener('input', () => {
    typing(c, !!ta.value);
    clearTimeout(draftT);
    draftT = setTimeout(() => { if (!editing && (c.draft || '') !== ta.value && c.rev) { c.draft = ta.value.slice(0, 4000); putConv(c); } }, 1500);
  });
  // a picture pasted, or files dropped on the chat: sent
  ta.addEventListener('paste', (e) => { const files = [...(e.clipboardData?.files || [])]; if (files.length) { e.preventDefault(); sendFiles(files); } });
  pane.addEventListener('dragover', (e) => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); pane.classList.add('dropping'); } });
  pane.addEventListener('dragleave', (e) => { if (e.target === pane || !pane.contains(e.relatedTarget)) pane.classList.remove('dropping'); });
  pane.addEventListener('drop', (e) => { pane.classList.remove('dropping'); const files = [...(e.dataTransfer?.files || [])]; if (files.length) { e.preventDefault(); sendFiles(files); } });

  function pickFiles(accept = '') {
    const inp = h('input', { type: 'file', multiple: true, accept: accept || null, hidden: true });
    inp.addEventListener('change', () => { const files = [...inp.files]; inp.remove(); if (files.length) sendFiles(files); });
    document.body.append(inp);
    inp.click();
  }
  async function sendFiles(files) {
    if (c.left) return;
    const caption = String(ta.value || '').trim();
    if (caption && files.length === 1) ta.value = '';
    for (const file of files) {
      const card = h('div.upl', icon('upload'), h('span', file.name), h('sav-progress-bar', { value: 0 }));
      inner.append(card);
      scroller.scrollTop = scroller.scrollHeight;
      try {
        const f = await upload(file, (p) => { card.querySelector('sav-progress-bar').value = Math.round(p * 100); });
        card.remove();
        await sendMsg(c, { t: 'file', file: f, text: files.length === 1 ? caption : '' });
      } catch (e) { card.remove(); fail(e); }
    }
  }
  window.__savchatsSend = sendFiles; // a file handed over by another app goes here (app.js)

  // ---------------------------------------------------------------- following what happens
  const onChange = (e) => {
    if (!pane.isConnected) return;
    const d = e.detail;
    if (d === 'msgs' || d === 'all') { const stick = nearBottom(); box = S.msgs.get(c.uid) || box; drawMsgs(stick); readNow(c).catch(() => {}); drawHead(); }
    if (d === 'typing' || d === 'contacts' || d === 'convs') { drawHead(); drawBanner(); drawTyping(); }
    if (d === 'contacts') ta.toggleAttribute('disabled', !!(c.left || contact(c.peer)?.blocked));
    if (d === 'prefs' || d === 'convs') { look(); drawMsgs(); }
  };
  addEventListener('ch-change', onChange);
  const onVis = () => { if (!document.hidden) readNow(c).catch(() => {}); };
  document.addEventListener('visibilitychange', onVis);
  addEventListener('focus', onVis);
  const tick = setInterval(() => { if (box.list.some((m) => m.exp && m.exp < now())) sweep(c).then(() => drawMsgs()).catch(() => {}); }, 15000);
  if (!mobile()) setTimeout(() => ta.focus(), 60);
  return async () => {
    removeEventListener('ch-change', onChange);
    document.removeEventListener('visibilitychange', onVis);
    removeEventListener('focus', onVis);
    clearInterval(tick);
    clearTimeout(draftT);
    typing(c, false);
    if (window.__savchatsSend === sendFiles) window.__savchatsSend = null;
    if (!editing && c.rev && (c.draft || '') !== String(ta.value || '')) { c.draft = String(ta.value || '').slice(0, 4000); putConv(c); }
  };
}

/** Black or white, whichever reads better on a colour. */
export function inkOn(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return '#fff';
  const n = parseInt(m[1], 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.62 ? '#111' : '#fff';
}

// ------------------------------------------------------------------ the info of a chat

export function infoPanel(c) {
  const d = h('sav-drawer.infod', { label: t('chat_info'), placement: 'end', style: '--size:min(26rem, 100vw)' });
  const draw = () => {
    const k = c.type === 'd' ? contact(c.peer) : null;
    const row = (label, help, control) => h('div.orow', h('div.orow-t', h('b', label), help ? h('small', help) : null), h('div.orow-c', control));
    const sw = (key, label, help, after) => { const s = h('sav-switch', { checked: !!c[key] || null, 'aria-label': label }); s.addEventListener('change', () => { c[key] = s.checked; putConv(c); after?.(); }); return row(label, help, s); };
    const swatch = (val, cur, pick, lbl) => h('button.sw', { type: 'button', class: (val || '') === (cur || '') ? 'on' : '', style: val ? `--c:${val}` : null, title: lbl, 'aria-label': lbl, onclick: () => pick(val) }, val ? null : icon('x'));
    const people = c.type === 'g' ? (c.members || []).map((id) => h('div.mrow', face(nameOf(id), hue(id), 34), h('div.grow', h('b', nameOf(id)), h('small.muted', fmtId(id), isAdmin(c, id) ? ' · ' + t('admin') : '')),
      isAdmin(c) && id !== S.me.id && !c.left ? drop(h('sav-button', { icon: 'ellipsis-vertical', label: t('more'), appearance: 'ghost', variant: 'neutral', square: true, size: 'sm' }), [
        [isAdmin(c, id) ? 'shield-off' : 'shield', t(isAdmin(c, id) ? 'admin_remove' : 'admin_make'), async () => { c.admins = isAdmin(c, id) ? c.admins.filter((x) => x !== id) : [...(c.admins || []), id]; await putConv(c); await sendGroup(c); draw(); }],
        ['user-minus', t('member_remove'), async () => { if (!(await confirm(t('member_remove_q'), t('member_remove_t', { who: nameOf(id) }), t('member_remove')))) return; c.members = c.members.filter((x) => x !== id); c.admins = (c.admins || []).filter((x) => x !== id); await putConv(c); await sysMsg(c, { k: 'removed', by: S.me.id, who: id }); await sendGroup(c, [id]); draw(); }, { danger: true }],
      ], { placement: 'bottom-end' }) : null)) : null;
    put(d,
      h('div.ihead', avatar(c, 72), h('h2', convName(c)), c.type === 'd' ? h('div.prow.center', levelDots(k?.level || 1), h('span.muted', t('level_' + (k?.level || 1)))) : h('span.muted', t('group_n', { n: (c.members || []).length })),
        c.type === 'd' ? h('div.prow.center.wrap', btn(t('contact_open'), { size: 'sm', icon: 'contact', onclick: () => { d.hide(); go('#/contacts/' + c.peer); } }), btn(t('verify'), { size: 'sm', icon: 'scan-line', onclick: async () => (await import('./contacts.js')).verifyDialog(c.peer) })) : null),
      c.type === 'g' && isAdmin(c) && !c.left ? h('div.isec', btn(t('group_rename'), { size: 'sm', icon: 'pencil', onclick: async () => { const { ask } = await import('./ui.js'); const v = await ask(t('group_rename'), t('group_name'), c.name); if (!v || v === c.name) return; c.name = v.slice(0, 80); await putConv(c); await sysMsg(c, { k: 'name', by: S.me.id, val: c.name }); await sendGroup(c); draw(); } }),
        btn(t('member_add'), { size: 'sm', icon: 'user-plus', onclick: async () => { const m = await import('./contacts.js'); const ids = await m.pickContacts(t('member_add'), (c.members || [])); if (!ids.length) return; const room = (S.limits.group || 64) - c.members.length; const add = ids.slice(0, room); c.members = [...c.members, ...add]; c.keys = c.keys || {}; for (const id of add) { const p = contact(id)?.pub; if (p) c.keys[id] = p; } await putConv(c); for (const id of add) await sysMsg(c, { k: 'added', by: S.me.id, who: id }); await sendGroup(c); draw(); } })) : null,
      h('sav-card.ocard', { appearance: 'outlined' }, h('div.orows',
        sw('muted', t('mute'), t('mute_t'), () => tell('unread')),
        sw('pinned', t('pin'), null),
        row(t('timer'), t(c.type === 'g' && !isAdmin(c) ? 'timer_admins' : 'timer_t'), select(null, TIMERS.map((s) => [String(s), TIMER_LABEL(s)]), String(c.timer || 0), async (v) => { await setTimer(c, +v).catch(fail); draw(); }, { size: 'sm', 'aria-label': t('timer'), disabled: (c.type === 'g' && !isAdmin(c)) || c.left ? true : null })))),
      h('div.isec', h('h3', t('chat_color')), h('div.swatches', COLORS.map((x) => swatch(x, c.color, (v) => { c.color = v; putConv(c); draw(); }, x || t('as_settings'))))),
      h('div.isec', h('h3', t('chat_wall')), h('div.walls', ['', ...WALLS].map((w) => h('button.wsw', { type: 'button', 'data-wall': w || pref('wall'), class: (c.wall || '') === w ? 'on' : '', onclick: () => { c.wall = w; putConv(c); draw(); }, title: w ? t('wall_' + w) : t('as_settings') }, w ? null : h('small', t('as_settings')))))),
      people ? h('div.isec', h('h3', t('members')), h('div.mlist', people)) : null,
      h('div.isec.idanger',
        c.type === 'd' && k ? btn(t(k.blocked ? 'unblock' : 'block'), { icon: 'ban', appearance: 'soft', variant: k.blocked ? 'neutral' : 'danger', onclick: async () => { await putContact({ id: k.id, blocked: !k.blocked }); draw(); } }) : null,
        c.type === 'g' && !c.left ? btn(t('group_leave'), { icon: 'log-out', appearance: 'soft', variant: 'danger', onclick: async () => { if (!(await confirm(t('group_leave_q'), t('group_leave_t'), t('group_leave')))) return; await leaveGroup(c); draw(); } }) : null,
        btn(t('clear_chat'), { icon: 'eraser', appearance: 'soft', variant: 'danger', onclick: async () => { await clearChat(c); } }),
        btn(t('delete_chat'), { icon: 'trash-2', appearance: 'soft', variant: 'danger', onclick: async () => { d.hide(); await deleteChat(c); } })));
  };
  draw();
  document.body.append(d);
  d.addEventListener('sav-after-hide', (e) => { if (e.target === d) d.remove(); });
  customElements.whenDefined('sav-drawer').then(() => d.show());
}
