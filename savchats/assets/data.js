/**
 * The archive of the account, opened: settings, contacts, chats and messages, as the app uses them; every change written
 * back to the server encrypted (vault.js seal). Changes of the same item close together leave as one write; one changed
 * meanwhile on another device comes back as a conflict, is opened again and merged (merge of the kind).
 *
 *   contact  {id, pub, nick (the name they share), alias, level (1 known from a message, 2 added by its ID, 3 verified in person),
 *            blocked, was (the key before it changed), added, trashed (when it went to the trash), noPres (they hide their status)}
 *   chat     {type: d (two people) | g (group), peer (d: the ID of the other one), gid, name, members, admins, keys (g: the
 *            public keys of the members who are not contacts), creator, left, muted, pinned, archived, timer (seconds:
 *            messages that go by themselves), color, wall, draft, created, trashed (when it went to the trash), noDel, noEdit (the
 *            rules: deleting for everyone, editing off), ruleProp (a change of the rules waiting for everybody's yes: sync.js), nicks {ID: name} (in a group, the names shared
 *            by who is not a contact), told [IDs] (who said their name themself)}
 *
 * The trash: a chat or a contact moved there keeps everything (its messages, its keys, the group it is in) and only gets
 * «trashed», sealed with it, so the server never knows; it leaves the lists, the counts and the notifications. After
 * TRASH_DAYS it is deleted for good the first time the archive is opened (purgeTrash), the way «Delete forever» does it.
 *   message  {mid, me (sent from this account) | from (the ID of who sent it), at, t (text | file | sys), text, reply, file,
 *            st (sending | sent | failed), to (who it was for), dl and rd (who got it, who read it: ID -> time), edited, del,
 *            re (reactions: ID -> emoji), exp (when it goes by itself), hist (the versions before an edit: [{text, at}]), k, by,
 *            who, val, pid (sys: what happened)}
 */
import { plain } from './format.js';
import { S, api, setSkew, tell } from './store.js';
import { isOpen, newUid, open, seal, uidOf } from './vault.js';
import { t } from './i18n.js';

export const SETTINGS_UID = 'settings-v1';
const LOOK = 'savchats-look';

/** The archive opened, once the Vault is open (vault.js onOpen): what ch.init gave, decrypted. */
export async function openArchive() {
  S.contacts.clear(); S.convs.clear(); S.last.clear(); S.msgs.clear();
  let bad = 0;
  for (const x of S.raw.values()) {
    const o = await open(x);
    if (!o) { bad++; continue; }
    if (x.kind === 's') S.prefs = o.prefs || {};
    else if (x.kind === 'k') { if (typeof o.id === 'string') S.contacts.set(o.id, { ...o, uid: x.uid, rev: x.rev }); }
    else if (x.kind === 'c') S.convs.set(x.uid, { ...o, uid: x.uid, rev: x.rev, mark: x.mark });
  }
  for (const x of S.lastRaw || []) { const m = await openMsg(x); if (m) S.last.set(x.conv, m); }
  S.bad = bad;
  keepLook();
  purgeTrash().catch((e) => console.warn('SavChats trash', e));
}

/** Everything the server keeps of the account, read again (encrypted), and opened when the Vault is. */
export async function loadAll() {
  const t0 = Date.now(), r = await api('ch.init'), t1 = Date.now();
  setSkew(r.now, t0, t1);
  S.setup = !!r.setup;
  S.me = r.me;
  S.limits = r.limits || S.limits;
  S.raw = new Map(r.items.map((x) => [x.uid, x]));
  S.lastRaw = r.last || [];
  S.unread = new Map(Object.entries(r.unread || {}));
  S.top = Math.max(S.top || 0, +r.top || 0);
  S.seq = Math.max(S.seq || 0, +r.seq || 0);
  S.loaded = true;
  if (isOpen()) await openArchive();
}

/** A message of the server opened (null: it does not open). */
export async function openMsg(x) {
  const o = await open(x);
  return o ? { ...o, uid: x.uid, rev: x.rev, id: x.id, conv: x.conv } : null;
}

// ------------------------------------------------------------------ writing, in batches

const queue = new Map(); // uid -> {kind, conv, get: () => object to keep, merge}
let timer = 0, running = null;
/**
 * An item to write: the object is asked again when it leaves (the last state wins), its rev is the one kept now.
 * o.now: leave at once (a message that is being sent).
 */
/** The items this session wrote (sync.js catchUp: not news when the server gives them back). */
export const wrote = new Set();
export function save(kind, uid, get, o = {}) {
  wrote.add(uid);
  queue.set(uid, { kind, conv: o.conv, get, merge: o.merge });
  clearTimeout(timer);
  if (o.now) return flush();
  timer = setTimeout(flush, 600);
  return running || Promise.resolve();
}
/** An item waiting here to be written (sync.js catchUp: a change from elsewhere does not overwrite it). */
export const pending = (uid) => queue.has(uid);
export const holderOf = (kind, uid, conv) => (kind === 's' ? { rev: S.settingsRev } : kind === 'k' ? [...S.contacts.values()].find((c) => c.uid === uid) : kind === 'c' ? S.convs.get(uid) : findMsg(conv, uid));
export async function flush() {
  clearTimeout(timer);
  if (running) { await running; if (!queue.size) return; }
  if (!queue.size || !isOpen()) return;
  const batch = [...queue.entries()];
  queue.clear();
  running = (async () => {
    const items = [];
    for (const [uid, q] of batch) {
      const obj = q.get();
      if (!obj) continue;
      // what the server keeps beside the item is not sealed in it (a message: its row id; a chat: its read mark); a contact
      // keeps its id, the SavChats ID
      const { uid: _u, rev, conv: _c, mark: _m, ...clean } = obj;
      if (q.kind === 'm') delete clean.id;
      items.push({ uid, kind: q.kind, conv: q.conv, data: await seal(uid, q.kind, clean), rev: rev || undefined });
    }
    if (!items.length) return;
    const r = await api('ch.put', { items });
    afterPut(r);
    // changed meanwhile somewhere else: the copy there opened, merged with this one, written again
    for (const c of r.conflicts || []) {
      const q = batch.find(([u]) => u === c.uid)?.[1];
      if (!q || c.gone) continue;
      const theirs = await open(c);
      const mine = q.get();
      const merged = q.merge && theirs && mine ? q.merge(theirs, mine) : mine;
      const holder = holderOf(q.kind, c.uid, q.conv);
      if (holder) { Object.assign(holder, merged); holder.rev = c.rev; }
      if (q.kind === 's') S.settingsRev = c.rev;
      queue.set(c.uid, { ...q, get: () => ({ ...(holder || merged), rev: c.rev }) });
    }
  })();
  try { await running; } finally { running = null; }
  if (queue.size) { clearTimeout(timer); timer = setTimeout(flush, 400); }
}
/** The answer of a write: the new revisions kept where the opened copies are. */
export function afterPut(r) {
  for (const x of r.items || []) {
    if (x.kind === 's') S.settingsRev = x.rev;
    else if (x.kind === 'k') { const c = [...S.contacts.values()].find((y) => y.uid === x.uid); if (c) c.rev = x.rev; S.raw.set(x.uid, x); }
    else if (x.kind === 'c') { const c = S.convs.get(x.uid); if (c) c.rev = x.rev; S.raw.set(x.uid, x); }
    else if (x.kind === 'm') { const m = findMsg(x.conv, x.uid); if (m) { m.rev = x.rev; m.id = x.id; } const l = S.last.get(x.conv); if (l && l.uid === x.uid) { l.rev = x.rev; l.id = x.id; } }
  }
}
addEventListener('pagehide', () => { flush().catch(() => {}); });

// ------------------------------------------------------------------ settings

export const DEFAULTS = {
  theme: 'auto', lock: 30, nick: '', shareName: true, sharePresence: true, presence: 'auto', vmsgAudio: true,
  tickSent: true, tickDelivered: true, tickRead: true, showTime: true, clock: 'auto', seconds: false, showDate: false, linkPreview: true, useContacts: true, maps: 'osm', osmMaps: false,
  dateSep: true, names: true, avatars: true, bigEmoji: true, emoji: 'twemoji', bubble: '', theirs: '', shape: 'round', size: 'md', density: 'cozy', wall: 'none',
  enter: true, quickRec: 'voice', plusOrder: [], plusHidden: [], preview: true, photo: 'standard', linkify: true,
  sendDelivered: true, sendRead: true, sendTyping: true, showTyping: true,
  notify: false, notifyText: false, sound: true,
};
export const pref = (k) => (S.prefs?.[k] ?? DEFAULTS[k]);
/** What the page needs before the Vault opens (the theme, how long the Vault stays open): kept in this browser, nothing else. */
export function keepLook() { emojiLook(pref('emoji')); try { localStorage.setItem(LOOK, JSON.stringify({ theme: pref('theme'), lock: pref('lock'), emoji: pref('emoji') })); } catch { /* private mode */ } }
/** The font of the emojis (Settings › Look): html[data-emoji], app.css. */
export const emojiLook = (v) => { document.documentElement.dataset.emoji = ['savemojis', 'system', 'twemoji', 'noto'].includes(v) ? v : 'twemoji'; };
export const look = () => { try { return JSON.parse(localStorage.getItem(LOOK) || '{}'); } catch { return {}; } };
export function setPrefs(p) {
  S.prefs = { ...S.prefs, ...p };
  keepLook();
  window.Sav?.setMode(pref('theme'));
  tell('prefs');
  // the name the contacts see changed (or is no longer shared): they are told (sync.js, after a pause)
  if ('nick' in p || 'shareName' in p) import('./sync.js').then((x) => x.tellName()).catch(() => {});
  if ('presence' in p || 'sharePresence' in p) import('./sync.js').then((x) => x.sendPresence({ force: true })).catch(() => {});
  return save('s', SETTINGS_UID, () => ({ prefs: S.prefs, rev: S.settingsRev }), { merge: (theirs, mine) => ({ prefs: { ...theirs.prefs, ...p, ...mine.prefs } }) });
}
/** The name of this account in SavChats: the one chosen, or the name of the account. */
export const myName = () => (pref('nick') || S.user?.name || '').slice(0, 40);
/** The name the others see: myName, only when it is shared ('' otherwise: they see the ID and the name they give). */
export const nick = () => (pref('shareName') ? myName() : '');

// ------------------------------------------------------------------ contacts

export const contact = (id) => S.contacts.get(id) || null;
/** The name of an ID as this account sees it: the name given, the name they share, or the ID. */
/** The words of a message without their format marks, spoilers covered (format.js): for previews, notifications, quotes. */
export const hideSpoilers = plain;
/** The contact of SavContacts that has this SavChats ID (contacts.js loadBook), when its names and pictures are used. */
export const bookOf = (id) => (pref('useContacts') ? S.book?.get(id) || null : null);
export const nameOf = (id) => { if (id === S.me?.id) return t('you'); const c = contact(id); return c?.alias || bookOf(id)?.name || c?.nick || groupNick(id) || fmtId(id); };
/** The picture of somebody: the one of SavContacts, if any. */
export const photoOf = (id) => bookOf(id)?.photo || null;
/** The name somebody who is not a contact shares in a group of this account (the first group that knows one). */
export function groupNick(id) {
  for (const c of S.convs.values()) if (c.type === 'g' && c.nicks?.[id]) return c.nicks[id];
  return '';
}
export const fmtId = (id) => (id ? id.slice(0, 4) + ' ' + id.slice(4) : '');
export function putContact(c) {
  let x = contact(c.id);
  if (!x) { x = { uid: newUid(), rev: 0, added: Date.now(), level: 1 }; S.contacts.set(c.id, x); }
  Object.assign(x, c);
  tell('contacts');
  return save('k', x.uid, () => contact(c.id), { merge: (theirs, mine) => ({ ...theirs, ...mine, level: Math.max(theirs.level || 1, mine.level || 1) }) });
}
/** A contact moved to the trash, and back (everything of it stays: its key, its level, its name). */
export const trashContact = (id) => putContact({ id, trashed: Date.now() });
export const restoreContact = (id) => putContact({ id, trashed: 0 });
export async function dropContact(id) {
  const x = contact(id);
  if (!x) return;
  S.contacts.delete(id);
  tell('contacts');
  if (x.rev) await api('ch.drop', { uids: [x.uid] });
}

// ------------------------------------------------------------------ chats

/** The chat with one person (made when it is not there yet). */
export function directWith(id) {
  for (const c of S.convs.values()) if (c.type === 'd' && c.peer === id) return c;
  const c = { uid: newUid(), rev: 0, mark: 0, type: 'd', peer: id, created: Date.now() };
  S.convs.set(c.uid, c);
  return c;
}
export const groupOf = (gid) => { for (const c of S.convs.values()) if (c.type === 'g' && c.gid === gid) return c; return null; };
export const convName = (c) => (c.type === 'g' ? c.name || t('group') : nameOf(c.peer));
export function putConv(c, o = {}) {
  if (!S.convs.has(c.uid)) S.convs.set(c.uid, c);
  tell('convs');
  return save('c', c.uid, () => S.convs.get(c.uid), { ...o, merge: (theirs, mine) => ({ ...theirs, ...mine, members: mine.members || theirs.members }) });
}
/** A chat moved to the trash (its messages and keys stay: Restore brings everything back), and back. */
export function trashConv(c) { c.trashed = Date.now(); return putConv(c); } // its unread stay, counted again once restored
export function restoreConv(c) { c.trashed = 0; return putConv(c); }
/**
 * A chat deleted for good (Delete forever, Empty the trash, after TRASH_DAYS): only now a group is left (the others are
 * told), the chat and its messages go from the server and its files lose this account's reference.
 */
export async function deleteConvForever(c) {
  if (c.type === 'g' && !c.left) await (await import('./sync.js')).leaveGroup(c).catch(() => {});
  await flush().catch(() => {}); // what leaving wrote goes first: the drop then takes it away with the chat
  const box = await loadMsgs(c.uid).catch(() => null);
  const files = (box?.list || []).flatMap((m) => filesOf(m).map((f) => f.fuid)).filter(Boolean);
  await dropConv(c);
  if (files.length) await api('ch.file.unref', { uids: files }).catch(() => {});
}
/** What is in the trash: the chats and the contacts, newest first. */
export const trashed = () => ({
  convs: [...S.convs.values()].filter((c) => c.trashed).sort((a, b) => b.trashed - a.trashed),
  contacts: [...S.contacts.values()].filter((k) => k.trashed).sort((a, b) => b.trashed - a.trashed),
});
export const TRASH_DAYS = 30;
let purging = false;
/** What has been in the trash for more than TRASH_DAYS, deleted for good (o.now: a moment other than now, for a test). */
export async function purgeTrash(o = {}) {
  if (purging || !isOpen()) return 0;
  purging = true;
  try {
    const limit = (o.now || Date.now()) - TRASH_DAYS * 86400000, { convs, contacts } = trashed();
    let n = 0;
    for (const c of convs) if (c.trashed < limit) { await deleteConvForever(c); n++; }
    for (const k of contacts) if (k.trashed < limit) { await dropContact(k.id); n++; }
    if (n) tell('all');
    return n;
  } finally { purging = false; }
}
export async function dropConv(c) {
  S.convs.delete(c.uid); S.last.delete(c.uid); S.unread.delete(c.uid); S.msgs.delete(c.uid);
  tell('convs');
  if (c.rev) await api('ch.drop', { uids: [c.uid] });
}
/** The people of a chat other than this account. */
export const others = (c) => (c.type === 'd' ? [c.peer] : (c.members || []).filter((x) => x !== S.me.id));
/** The public key to use for a person of a chat: their contact, or the one the group gave. */
export const pubOf = (id, c) => contact(id)?.pub || c?.keys?.[id] || null;

// ------------------------------------------------------------------ messages

export const findMsg = (conv, uid) => S.msgs.get(conv)?.list.find((m) => m.uid === uid) || (S.last.get(conv)?.uid === uid ? S.last.get(conv) : null);
/** The messages of a chat: the newest page (more: older ones on the server). */
export async function loadMsgs(conv, older = false) {
  const cur = S.msgs.get(conv);
  if (cur && !older) return cur;
  const before = older && cur?.list.length ? Math.min(...cur.list.filter((m) => m.id).map((m) => m.id)) : 0;
  const r = await api('ch.msgs', null, { conv, before: before || undefined, limit: 80 });
  const list = (await Promise.all(r.items.map(openMsg))).filter(Boolean);
  const box = cur && older ? { list: [...list, ...cur.list], more: r.more } : { list, more: r.more };
  // a message that came in meanwhile (kept by the poll before the page loaded) stays
  if (cur && !older) for (const m of cur.list) if (!box.list.some((x) => x.uid === m.uid)) box.list.push(m);
  box.list.sort(order);
  S.msgs.set(conv, box);
  return box;
}
export const order = (a, b) => (a.id && b.id ? a.id - b.id : (a.at || 0) - (b.at || 0));
/** A message added to its chat (in memory), the last one of the chat followed. */
export function addMsg(conv, m) {
  const box = S.msgs.get(conv);
  if (box && !box.list.some((x) => x.uid === m.uid)) { box.list.push(m); box.list.sort(order); }
  const l = S.last.get(conv);
  if (!l || (m.at || 0) >= (l.at || 0)) S.last.set(conv, m);
}
/** A message kept (new or changed): written now when it is one being sent. */
export function putMsg(conv, m, o = {}) {
  addMsg(conv, m);
  return save('m', m.uid, () => findMsg(conv, m.uid) || m, { conv, now: o.now, merge: mergeMsg });
}
/** Two copies of a message merged: who got it and who read it add up, the reactions and edits keep the latest. */
export function mergeMsg(theirs, mine) {
  return { ...theirs, ...mine, dl: { ...theirs.dl, ...mine.dl }, rd: { ...theirs.rd, ...mine.rd }, re: { ...theirs.re, ...mine.re }, del: theirs.del || mine.del, st: mine.st === 'sending' ? theirs.st : mine.st };
}
/** Messages found by their ids (mid), in memory or fetched from the archive. */
export async function msgsByMid(conv, mids) {
  const out = new Map(), need = [];
  for (const mid of mids) {
    const uid = await uidOf(mid);
    const m = conv ? findMsg(conv, uid) : null;
    if (m) out.set(mid, m); else need.push([mid, uid]);
  }
  if (need.length) {
    const r = await api('ch.get', null, { uids: need.map((x) => x[1]).join(',') });
    for (const x of r.items) {
      const m = await openMsg(x);
      if (!m) continue;
      const box = S.msgs.get(x.conv);
      const held = box?.list.find((y) => y.uid === x.uid) || (S.last.get(x.conv)?.uid === x.uid ? S.last.get(x.conv) : null);
      out.set(m.mid, held || m);
    }
  }
  return out;
}
/** A poll as it came in a message: its question, 2–12 answers {id, text}, one or more to choose (nothing if not a poll). */
export const POLL_OPTS = 12;
export function cleanPoll(p) {
  if (!p || typeof p !== 'object') return null;
  const q = String(p.q || '').trim().slice(0, 300);
  const seen = new Set();
  const opts = (Array.isArray(p.opts) ? p.opts : []).slice(0, POLL_OPTS).map((o) => ({ id: String(o?.id || '').slice(0, 8), text: String(o?.text || '').trim().slice(0, 100) })).filter((o) => o.id && o.text && !seen.has(o.id) && seen.add(o.id));
  return q && opts.length >= 2 ? { q, opts, multi: !!p.multi } : null;
}
/** A position as it came in a message: {lat, lon, acc (metres), name} (nothing if it is not one). */
export function cleanLoc(l) {
  if (!l || typeof l !== 'object') return null;
  const lat = Number(l.lat), lon = Number(l.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  const acc = Math.max(0, Math.min(100000, Math.round(Number(l.acc) || 0)));
  const name = String(l.name || '').trim().slice(0, 80);
  return { lat: Math.round(lat * 1e5) / 1e5, lon: Math.round(lon * 1e5) / 1e5, acc, ...(name ? { name } : {}) };
}
/** The words an older SavChats shows for a position (it does not know them): the place and a link to the map. */
export const locFallback = (l) => `📍 ${l.name ? l.name + ' · ' : ''}${l.lat}, ${l.lon} https://www.openstreetmap.org/?mlat=${l.lat}&mlon=${l.lon}#map=16/${l.lat}/${l.lon}`;
/** The files of a message: the ones of an album (several photos and videos sent together), or its one file. */
export const filesOf = (m) => (m?.album?.length ? m.album : m?.file ? [m.file] : []);
/** Messages deleted for good (for this account), with the files only they kept. */
export async function dropMsgs(conv, list) {
  if (!list.length) return;
  const box = S.msgs.get(conv);
  if (box) box.list = box.list.filter((m) => !list.includes(m));
  if (list.includes(S.last.get(conv))) { const rest = box?.list || []; if (rest.length) S.last.set(conv, rest[rest.length - 1]); else S.last.delete(conv); }
  const files = list.flatMap((m) => filesOf(m).map((f) => f.fuid)).filter(Boolean);
  const uids = list.filter((m) => m.rev).map((m) => m.uid);
  if (uids.length) await api('ch.drop', { uids });
  if (files.length) await api('ch.file.unref', { uids: files }).catch(() => {});
  tell('msgs');
}
/** Read up to the last message of a chat (row id kept on the server: the unread are counted there). */
export async function markRead(c) {
  const box = S.msgs.get(c.uid);
  const top = Math.max(0, ...(box?.list || []).map((m) => m.id || 0), S.last.get(c.uid)?.id || 0);
  S.unread.delete(c.uid);
  tell('unread');
  if (top > (c.mark || 0) && c.rev) { c.mark = top; await api('ch.read', { conv: c.uid, mark: top }).catch(() => {}); }
}
