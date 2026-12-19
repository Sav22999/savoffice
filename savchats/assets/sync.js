/**
 * Messages on their way: what this browser sends to the others and fetches for this account.
 *
 * Sending: every person of the chat gets an envelope of their own (crypto.js sealFor); the message is kept in the archive of
 * this account in the same request (ch.send). Fetching: while the Vault is open the page asks the server for envelopes every
 * few seconds (more slowly when it is hidden), opens them, keeps what they carry in the archive and only then tells the
 * server it can forget them (ch.ack). The kinds of envelope:
 *   msg    a message {mid, at, g (the group), t, text, reply, file, ttl (seconds it lives), nick (the name of who sends)}
 *   rcpt   got (s: d) or read (s: r) {mids}
 *   typ    writing now {g, on} (of the moment: gone from the server after 30 seconds)
 *   edit   {mid, text} · del {mid} (deleted for everybody) · react {mid, e}
 *   grp    the state of a group, from one of its admins {gid, name, members: [{id, pub}], admins}
 *   leave  {gid}: who sends it left the group · timer {g, ttl}: messages that go by themselves, on or off
 * An envelope that does not open (a key that changed, made up on the way) is thrown away. An envelope from a key that is not
 * the one known for that ID warns the person in the chat (the contact goes back to level 1).
 */
import { S, api, now, tell } from './store.js';
import { isOpen, awake, uidOf } from './vault.js';
import { openFrom, sealFor, newId, fingerprint } from './crypto.js';
import { addMsg, cleanLoc, cleanPoll, locFallback, filesOf, contact, convName, directWith, findMsg, flush, groupOf, msgsByMid, nameOf, nick, others, pref, pubOf, putContact, putConv, putMsg, afterPut, dropMsgs, markRead } from './data.js';
import { newUid, seal } from './vault.js';
import { t } from './i18n.js';

// ------------------------------------------------------------------ sending

/** Envelopes for the people of a chat: [{to, data, eph}] (those without a known key are left out: missing). */
async function envelopes(c, obj, o = {}) {
  const out = [], missing = [];
  for (const id of o.to || others(c)) {
    const pub = pubOf(id, c);
    if (!pub || contact(id)?.blocked) { if (!pub) missing.push(id); continue; }
    out.push({ to: id, data: await sealFor(id, pub, obj), eph: o.eph ? 1 : undefined });
  }
  return { env: out, missing };
}
/** Something sent to the people of a chat (not kept in the archive): a receipt, a reaction, a change of the group… */
export async function sendTo(c, obj, o = {}) {
  if (!isOpen()) return;
  const { env } = await envelopes(c, obj, o);
  if (env.length) await api('ch.send', { env });
}

/** The time a message of this chat lives, in milliseconds (0: for ever). */
const ttlOf = (c) => (c.timer ? c.timer * 1000 : 0);

/**
 * A message of this account sent to a chat: kept in the archive and in an envelope for each person, in one request. When it
 * fails it stays in the chat as not sent (st: failed), to send again.
 */
export async function sendMsg(c, body) {
  awake();
  const at = now(), mid = newId();
  const m = { mid, me: true, at, t: body.t || 'text', text: body.text || '', reply: body.reply || null, file: body.file || null, album: body.album || undefined, poll: body.poll || undefined, loc: body.loc || undefined, st: 'sending', to: others(c), dl: {}, rd: {}, re: {} };
  if (c.timer) m.exp = at + ttlOf(c);
  m.uid = await uidOf(mid);
  m.rev = 0;
  if (!c.rev) await putConv(c, { now: true });
  addMsg(c.uid, m);
  c.archived = false;
  tell('msgs');
  return deliver(c, m);
}
/** Sends (again) a message of this account. */
export async function deliver(c, m) {
  const payload = { k: 'msg', mid: m.mid, at: m.at, g: c.type === 'g' ? c.gid : undefined, t: m.t, text: m.text || (m.poll ? '📊 ' + m.poll.q : m.loc ? locFallback(m.loc) : undefined), reply: m.reply || undefined, file: m.file || undefined, album: m.album?.length ? m.album : undefined, poll: m.poll ? { q: m.poll.q, opts: m.poll.opts, multi: m.poll.multi } : undefined, loc: m.loc || undefined, ttl: c.timer || undefined, nick: nick() };
  try {
    const { env, missing } = await envelopes(c, payload, { to: m.to?.length ? m.to : others(c) });
    m.st = 'sent';
    const { uid: _u, rev, id: _i, conv: _c, ...clean } = m;
    const item = { uid: m.uid, kind: 'm', conv: c.uid, data: await seal(m.uid, 'm', clean), rev: rev || undefined };
    const r = await api('ch.send', { env, items: [item], files: filesOf(m).some((f) => f.fuid) ? filesOf(m).map((f) => f.fuid).filter(Boolean) : undefined });
    afterPut(r);
    for (const x of r.items || []) if (x.uid === m.uid) { m.id = x.id; m.rev = x.rev; }
    if (missing.length || r.missing?.length) m.missing = [...new Set([...missing, ...(r.missing || [])])];
    if (m.id > (c.mark || 0)) { c.mark = m.id; api('ch.read', { conv: c.uid, mark: m.id }).catch(() => {}); }
  } catch (e) {
    m.st = 'failed';
    tell('msgs');
    throw e;
  }
  tell('msgs');
  return m;
}

/** "Writing…" (or, with kind 'rec', "recording a voice message…") told to the people of a chat (at most every 4 seconds
 *  while it lasts, and once when it stops). */
let typedAt = 0, typedConv = null, typedKind = '';
export function typing(c, on, kind = '') {
  if (!pref('sendTyping') || !isOpen()) return;
  const n = Date.now();
  if (on && typedConv === c.uid && typedKind === kind && n - typedAt < 4000) return;
  if (!on && typedConv !== c.uid) return;
  typedAt = on ? n : 0;
  typedConv = on ? c.uid : null;
  typedKind = on ? kind : '';
  sendTo(c, { k: 'typ', g: c.type === 'g' ? c.gid : undefined, on: !!on, rec: on && kind === 'rec' ? true : undefined }, { eph: true }).catch(() => {});
}

/** A reaction to a message ('' takes it away). */
export async function react(c, m, e) {
  m.re = { ...(m.re || {}) };
  if (e) m.re[S.me.id] = e; else delete m.re[S.me.id];
  putMsg(c.uid, m);
  tell('msgs');
  await sendTo(c, { k: 'react', g: c.type === 'g' ? c.gid : undefined, mid: m.mid, e: e || '' });
}
/** A message of this account changed, for everybody. */
export async function editMsg(c, m, text) {
  m.text = text;
  m.edited = now();
  putMsg(c.uid, m);
  tell('msgs');
  await sendTo(c, { k: 'edit', g: c.type === 'g' ? c.gid : undefined, mid: m.mid, text });
}
/** A message of this account deleted for everybody: its words and its file go, a trace stays. */
export async function deleteForAll(c, m) {
  const f = filesOf(m).map((x) => x.fuid).filter(Boolean);
  Object.assign(m, { del: true, text: '', file: null, album: undefined, reply: null, re: {} });
  putMsg(c.uid, m);
  tell('msgs');
  await sendTo(c, { k: 'del', g: c.type === 'g' ? c.gid : undefined, mid: m.mid });
  if (f.length) api('ch.file.unref', { uids: f }).catch(() => {});
}
/** The messages of a chat that live only for a while, on or off (for both people; in a group, only an admin). */
export async function setTimer(c, ttl) {
  c.timer = ttl || 0;
  await putConv(c);
  await sysMsg(c, { k: 'timer', by: S.me.id, val: c.timer });
  await sendTo(c, { k: 'timer', g: c.type === 'g' ? c.gid : undefined, ttl: c.timer });
}

/** A line of the chat about what happened (a key that changed, somebody who joined…), kept like a message. */
export async function sysMsg(c, o) {
  const mid = newId();
  const m = { mid, t: 'sys', at: now(), ...o, uid: await uidOf(mid), rev: 0 };
  if (!c.rev) await putConv(c, { now: true });
  putMsg(c.uid, m);
  tell('msgs');
  return m;
}

// ------------------------------------------------------------------ groups

/** The state of a group sent to its people (and to who was taken out: removed, so they know). */
export async function sendGroup(c, removed = []) {
  const members = await Promise.all((c.members || []).map(async (id) => ({ id, pub: id === S.me.id ? S.me.pub : pubOf(id, c) })));
  const obj = { k: 'grp', gid: c.gid, name: c.name, members: members.filter((x) => x.pub), admins: c.admins || [], at: now() };
  await sendTo(c, obj, { to: [...others(c), ...removed] });
}
/** A new group: its people (IDs with a known key) and its name. */
export async function newGroup(name, ids) {
  const c = { uid: newUid(), rev: 0, mark: 0, type: 'g', gid: newId(), name, members: [S.me.id, ...ids], admins: [S.me.id], creator: S.me.id, keys: {}, created: Date.now() };
  for (const id of ids) { const p = contact(id)?.pub; if (p) c.keys[id] = p; }
  await putConv(c, { now: true });
  await sysMsg(c, { k: 'created', by: S.me.id, val: name });
  await sendGroup(c);
  return c;
}
export const isAdmin = (c, id = S.me.id) => c.type === 'g' && (c.admins || []).includes(id);
/** Leaving a group: the others are told, the chat stays (read only). */
export async function leaveGroup(c) {
  await sendTo(c, { k: 'leave', gid: c.gid });
  c.left = true;
  c.members = (c.members || []).filter((x) => x !== S.me.id);
  c.admins = (c.admins || []).filter((x) => x !== S.me.id);
  await putConv(c);
  await sysMsg(c, { k: 'left', who: S.me.id });
}

// ------------------------------------------------------------------ fetching

let pollTimer = 0, polling = false, started = false, pollNow = null;
const delay = () => (document.hidden ? 20000 : document.hasFocus() ? 2500 : 6000);
/** Fetching starts once the Vault is open; stops by itself while it is closed. */
export function startSync() {
  if (started) { poke(); return; }
  started = true;
  const loop = async () => {
    clearTimeout(pollTimer);
    if (isOpen() && S.setup && navigator.onLine !== false) { try { await poll(); } catch (e) { if (e.code !== 'network') console.warn('SavChats poll', e); } }
    pollTimer = setTimeout(loop, delay());
  };
  pollNow = loop;
  addEventListener('online', poke);
  addEventListener('focus', poke);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) poke(); });
  loop();
}
export const poke = () => { if (pollNow && !polling) { clearTimeout(pollTimer); pollTimer = setTimeout(pollNow, 50); } };

async function poll() {
  if (polling) return;
  polling = true;
  try {
    for (let round = 0; round < 10; round++) {
      const r = await api('ch.poll', {}); // a POST: never an old answer kept for offline use (offline-sw.js keeps GETs)
      if (!r.env.length) break;
      const ctx = { acks: [], receipts: new Map(), touched: new Set(), notes: [] };
      for (const e of r.env) {
        try { await handle(e, ctx); } catch (x) { console.warn('SavChats envelope', x); }
        ctx.acks.push(e.id);
      }
      await flush();
      // got: told to who sent the messages (one envelope each)
      if (pref('sendDelivered')) for (const [key, mids] of ctx.receipts) { const [c, id] = key; await sendTo(c, { k: 'rcpt', s: 'd', mids, g: c.type === 'g' ? c.gid : undefined }, { to: [id] }).catch(() => {}); }
      await api('ch.ack', { ids: ctx.acks });
      tell('msgs');
      notify(ctx.notes);
      if (!r.more) break;
    }
  } finally { polling = false; }
}

/** The key of who sent an envelope, checked against the one known: a new one is noted, the chat warns. */
async function keyCheck(from, pub) {
  const k = contact(from);
  if (!k) return { fresh: true };
  if (k.pub === pub) return {};
  const was = k.pub;
  await putContact({ id: from, pub, was, level: 1 });
  return { changed: true, was };
}

async function handle(e, ctx) {
  const o = await openFrom(e.from, e.pub, e.data);
  if (!o || e.from === S.me.id) return;
  const k = contact(e.from);
  if (k?.blocked) return;
  if (e.eph || o.k === 'typ') return onTyping(e.from, o);
  const key = await keyCheck(e.from, e.pub);
  // the chat it belongs to
  let c;
  if (o.g || o.gid) {
    c = groupOf(o.g || o.gid);
    if (o.k === 'grp') return onGroup(e, o, c);
    if (!c || !(c.members || []).includes(e.from)) return; // not one of its people (any more)
    if (!contact(e.from) && c.keys?.[e.from] !== e.pub) {
      const was = c.keys?.[e.from];
      c.keys = { ...(c.keys || {}), [e.from]: e.pub };
      putConv(c);
      if (was) await sysMsg(c, { k: 'key', who: e.from, val: await fingerprint(e.pub) });
    }
  } else {
    if (o.k === 'grp') return;
    if (key.fresh && o.k !== 'msg') return; // only a message opens a chat with somebody new
    c = directWith(e.from);
    if (key.fresh) await putContact({ id: e.from, pub: e.pub, nick: String(o.nick || '').slice(0, 40), level: 1 });
  }
  if (o.nick && contact(e.from) && contact(e.from).nick !== o.nick) putContact({ id: e.from, nick: String(o.nick).slice(0, 40) });
  if (key.changed) await sysMsg(c, { k: 'key', who: e.from, val: await fingerprint(e.pub) });
  const box = S.typing.get(c.uid);
  if (box) delete box[e.from];
  switch (o.k) {
    case 'msg': return onMsg(c, e, o, ctx);
    case 'rcpt': return onReceipt(c, e.from, o);
    case 'edit': case 'del': case 'react': case 'vote': case 'pollend': return onChange(c, e.from, o);
    case 'leave': return onLeave(c, e.from);
    case 'timer':
      if (c.type === 'g' && !isAdmin(c, e.from)) return;
      c.timer = Math.max(0, Math.min(31536000, +o.ttl || 0));
      await putConv(c);
      return sysMsg(c, { k: 'timer', by: e.from, val: c.timer });
    default:
  }
}

async function onMsg(c, e, o, ctx) {
  if (typeof o.mid !== 'string' || !/^[\w-]{8,32}$/.test(o.mid)) return;
  const uid = await uidOf(o.mid);
  if (findMsg(c.uid, uid)) return; // already kept (fetched twice)
  const at = Math.min(+o.at || now(), now() + 60000);
  const m = { mid: o.mid, from: e.from, at, rx: now(), t: ['text', 'file'].includes(o.t) ? o.t : 'text', text: String(o.text || '').slice(0, 20000), reply: o.reply || null, file: o.file || null, album: Array.isArray(o.album) && o.album.length > 1 ? o.album.slice(0, 20).filter((x) => x && typeof x === 'object' && x.fuid) : undefined, re: {}, uid, rev: 0 };
  if (o.t === 'loc') { const l = cleanLoc(o.loc); if (l) { m.t = 'loc'; m.loc = l; m.text = ''; } } // a position (its text is for an older SavChats)
  if (o.t === 'poll') { const p = cleanPoll(o.poll); if (p) { m.t = 'poll'; m.poll = p; m.votes = {}; m.text = ''; } } // a poll (its text is for an older SavChats: the question)
  if (o.ttl) m.exp = m.rx + Math.min(31536000, +o.ttl) * 1000;
  if (!c.rev) await putConv(c, { now: true });
  if (c.archived && !c.muted) { c.archived = false; putConv(c); }
  // a message brings a chat back out of the trash, as a reply brings a conversation back in mail apps (not a muted one,
  // as with Archived: muted, it stays in the trash and its message is kept with it)
  if (c.trashed && !c.muted) { c.trashed = 0; putConv(c); }
  putMsg(c.uid, m);
  if (S.open !== c.uid || document.hidden) S.unread.set(c.uid, (S.unread.get(c.uid) || 0) + 1);
  const key = [c, e.from];
  let list = null;
  for (const [kk, v] of ctx.receipts) if (kk[0] === c && kk[1] === e.from) list = v;
  if (list) list.push(o.mid); else ctx.receipts.set(key, [o.mid]);
  if (!c.muted) ctx.notes.push({ c, m });
}

async function onReceipt(c, from, o) {
  const mids = (Array.isArray(o.mids) ? o.mids : []).slice(0, 500).filter((x) => typeof x === 'string');
  if (!mids.length) return;
  const found = await msgsByMid(c.uid, mids);
  const at = now();
  for (const m of found.values()) {
    if (!m.me) continue;
    if (o.s === 'r') { m.rd = { ...(m.rd || {}), [from]: m.rd?.[from] || at }; m.dl = { ...(m.dl || {}), [from]: m.dl?.[from] || at }; } else m.dl = { ...(m.dl || {}), [from]: m.dl?.[from] || at };
    putMsg(c.uid, m);
  }
}

async function onChange(c, from, o) {
  const found = await msgsByMid(c.uid, [o.mid]);
  const m = found.get(o.mid);
  if (!m) return;
  if (o.k === 'react') { m.re = { ...(m.re || {}) }; if (o.e && [...String(o.e)].length <= 4) m.re[from] = String(o.e); else delete m.re[from]; }
  else if (o.k === 'vote') {
    // a vote in a poll (still open): only answers it has, one unless more may be chosen; none takes the vote back
    if (m.t !== 'poll' || !m.poll || m.poll.closed || m.del) return;
    const ok = new Set(m.poll.opts.map((x) => x.id));
    let ids = [...new Set((Array.isArray(o.ids) ? o.ids : []).map(String))].filter((x) => ok.has(x));
    if (!m.poll.multi) ids = ids.slice(0, 1);
    m.votes = { ...(m.votes || {}) };
    if (ids.length) m.votes[from] = ids; else delete m.votes[from];
  } else {
    if (m.from !== from) return; // only who wrote it may change or delete it
    if (o.k === 'pollend' && m.poll && !m.poll.closed) m.poll = { ...m.poll, closed: now() };
    if (o.k === 'edit' && !m.del && m.t !== 'poll' && m.t !== 'loc') { m.text = String(o.text || '').slice(0, 20000); m.edited = now(); }
    if (o.k === 'del') { const fs = filesOf(m).map((x) => x.fuid).filter(Boolean); if (fs.length) api('ch.file.unref', { uids: fs }).catch(() => {}); Object.assign(m, { del: true, text: '', file: null, album: undefined, reply: null, re: {} }); }
  }
  putMsg(c.uid, m);
}

async function onGroup(e, o, c) {
  if (typeof o.gid !== 'string' || !/^[\w-]{8,32}$/.test(o.gid)) return;
  const members = (Array.isArray(o.members) ? o.members : []).slice(0, S.limits.group || 64).filter((x) => x && /^[A-HJ-NP-Z2-9]{8}$/.test(x.id) && typeof x.pub === 'string');
  const ids = members.map((x) => x.id);
  if (c) { if (!isAdmin(c, e.from)) return; } // only an admin changes a group
  else {
    if (!ids.includes(S.me.id)) return; // not for this account
    c = { uid: newUid(), rev: 0, mark: 0, type: 'g', gid: o.gid, members: [], admins: [], keys: {}, creator: e.from, created: Date.now() };
    S.convs.set(c.uid, c);
  }
  const before = new Set(c.members || []), wasName = c.name;
  c.name = String(o.name || '').slice(0, 80) || t('group');
  c.members = ids;
  c.admins = (Array.isArray(o.admins) ? o.admins : []).filter((x) => ids.includes(x));
  if (!c.admins.length) c.admins = [e.from];
  c.keys = {};
  for (const x of members) if (x.id !== S.me.id && !contact(x.id)) c.keys[x.id] = x.pub;
  c.left = !ids.includes(S.me.id);
  await putConv(c, { now: true });
  if (!before.size) await sysMsg(c, { k: 'added', by: e.from, who: S.me.id });
  else {
    if (c.left && before.has(S.me.id)) await sysMsg(c, { k: 'removed', by: e.from, who: S.me.id });
    for (const id of ids) if (!before.has(id) && id !== S.me.id) await sysMsg(c, { k: 'added', by: e.from, who: id });
    for (const id of before) if (!ids.includes(id) && id !== S.me.id) await sysMsg(c, { k: 'removed', by: e.from, who: id });
    if (wasName && wasName !== c.name) await sysMsg(c, { k: 'name', by: e.from, val: c.name });
  }
}

async function onLeave(c, from) {
  if (c.type !== 'g' || !(c.members || []).includes(from)) return;
  c.members = c.members.filter((x) => x !== from);
  c.admins = (c.admins || []).filter((x) => x !== from);
  if (!c.admins.length && c.members.length) c.admins = [[...c.members].sort()[0]]; // nobody left to lead: the first ID, the same for everybody
  await putConv(c);
  await sysMsg(c, { k: 'left', who: from });
}

function onTyping(from, o) {
  if (!pref('showTyping')) return;
  const c = o.g ? groupOf(o.g) : [...S.convs.values()].find((x) => x.type === 'd' && x.peer === from);
  if (!c) return;
  const box = S.typing.get(c.uid) || {};
  if (o.on) box[from] = Date.now() + 7000; else delete box[from];
  S.typing.set(c.uid, box);
  const rb = recs.get(c.uid) || new Set();
  if (o.on && o.rec) rb.add(from); else rb.delete(from);
  recs.set(c.uid, rb);
  tell('typing');
}
/** Who is writing in a chat now. */
export const typers = (c) => { const box = S.typing.get(c.uid) || {}, n = Date.now(); return Object.keys(box).filter((id) => box[id] > n); };
const recs = new Map(); // chat -> who is recording a voice message (among the ones writing)
/** Who, of the ones writing in a chat, is recording a voice message. */
export const recorders = (c) => typers(c).filter((id) => recs.get(c.uid)?.has(id));
setInterval(() => { if (S.typing.size) tell('typing'); }, 3000);

// ------------------------------------------------------------------ read

/**
 * The messages of a chat shown on screen: read. The others are told (if this account tells it, Settings › Privacy) which
 * messages, and the unread count goes.
 */
export async function readNow(c) {
  if (document.hidden || !isOpen()) return;
  const box = S.msgs.get(c.uid);
  const fresh = (box?.list || []).filter((m) => !m.me && m.t !== 'sys' && m.from && (m.id || 0) > (c.readSent || c.mark || 0));
  await markRead(c);
  if (!fresh.length) return;
  c.readSent = Math.max(...fresh.map((m) => m.id || 0), c.readSent || 0);
  if (!pref('sendRead')) return;
  const by = new Map();
  for (const m of fresh) by.set(m.from, [...(by.get(m.from) || []), m.mid]);
  for (const [id, mids] of by) await sendTo(c, { k: 'rcpt', s: 'r', mids, g: c.type === 'g' ? c.gid : undefined }, { to: [id] }).catch(() => {});
}

/** Messages that live only for a while and whose time is over: gone from the chat and the archive. */
export async function sweep(c) {
  const box = S.msgs.get(c.uid);
  if (!box) return;
  const n = now(), old = box.list.filter((m) => m.exp && m.exp < n);
  if (old.length) await dropMsgs(c.uid, old);
}

// ------------------------------------------------------------------ notifications

let ctxAudio = null;
function ding() {
  try {
    ctxAudio = ctxAudio || new (window.AudioContext || window.webkitAudioContext)();
    const o = ctxAudio.createOscillator(), g = ctxAudio.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(880, ctxAudio.currentTime); o.frequency.exponentialRampToValueAtTime(1320, ctxAudio.currentTime + 0.08);
    g.gain.setValueAtTime(0.0001, ctxAudio.currentTime); g.gain.exponentialRampToValueAtTime(0.12, ctxAudio.currentTime + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, ctxAudio.currentTime + 0.25);
    o.connect(g).connect(ctxAudio.destination); o.start(); o.stop(ctxAudio.currentTime + 0.3);
  } catch { /* no sound here */ }
}
/** New messages told: a sound, and a notification of the system while the page is not in front (Settings › Notifications). */
function notify(notes) {
  if (!notes.length) return;
  const away = document.hidden || !document.hasFocus();
  const shown = notes.filter((x) => away || S.open !== x.c.uid);
  if (!shown.length) return;
  if (pref('sound')) ding();
  if (!away || !pref('notify') || !('Notification' in window) || Notification.permission !== 'granted') return;
  const last = shown[shown.length - 1];
  const name = convName(last.c);
  const who = last.c.type === 'g' ? nameOf(last.m.from) + ': ' : '';
  const body = pref('notifyText') ? who + (last.m.t === 'loc' ? '📍 ' + (last.m.loc?.name || t('loc_shared')) : last.m.t === 'poll' ? '📊 ' + (last.m.poll?.q || '') : last.m.t === 'file' ? (last.m.album?.length > 1 ? '📷 ' + t(last.m.album.every((f) => /^image\//.test(f.mime || '')) ? 'album_photos' : 'album_media', { n: last.m.album.length }) : last.m.file?.voice ? '🎤 ' + t('voice_msg') : '📎 ' + (last.m.file?.name || t('file'))) : last.m.text) : t(shown.length > 1 ? 'n_new_many' : 'n_new_one', { n: shown.length });
  try {
    const n = new Notification(pref('notifyText') ? name : 'SavChats', { body: body.slice(0, 180), tag: 'savchats-' + last.c.uid, icon: 'icons/icon-192.png', silent: true });
    n.onclick = () => { focus(); location.hash = '#/c/' + last.c.uid; n.close(); };
  } catch { /* not allowed here */ }
}
