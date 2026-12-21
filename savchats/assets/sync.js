/**
 * Messages on their way: what this browser sends to the others and fetches for this account.
 *
 * Sending: every person of the chat gets an envelope of their own (crypto.js sealFor); the message is kept in the archive of
 * this account in the same request (ch.send). Fetching: while the Vault is open the page asks the server for envelopes every
 * few seconds (more slowly when it is hidden), opens them, keeps what they carry in the archive and only then tells the
 * server it can forget them (ch.ack). The kinds of envelope:
 *   msg    a message {mid, at, g (the group), t, text, reply, file, ttl (seconds it lives), nick (the name of who sends, '' if not shared),
 *          fk (its franking key: crypto.js frankBody; the commitment travels beside the envelope, cm)}
 *   rcpt   got (s: d) or read (s: r) {mids}
 *   typ    writing now {g, on} (of the moment: gone from the server after 30 seconds)
 *   edit   {mid, text} · del {mid} (deleted for everybody) · react {mid, e}
 *   grp    the state of a group, from its owner or an admin {gid, name, members: [{id, pub}], owner, admins, mods, rules}
 *   leave  {gid}: who sends it left the group · timer {g, ttl}: messages that go by themselves, on or off
 *   pres   {s: on | busy | off | na, ask} (of the moment, like typ): the status shared with the contacts, ask: tell me yours
 *   hi     {nick, upd}: who sends it added this account (the empty chat appears on both sides, its name shared if it is),
 *          or (upd) only the name it shares now ('' when it no longer shares one)
 * An envelope that does not open (a key that changed, made up on the way) is thrown away. An envelope from a key that is not
 * the one known for that ID warns the person in the chat (the contact goes back to level 1).
 */
import { S, api, now, tell } from './store.js';
import { isOpen, awake, uidOf } from './vault.js';
import { openFrom, sealFor, newId, fingerprint, frankBody, frankCommit, frankKey } from './crypto.js';
import { wordsOf } from './files.js';
import { hideSpoilers, addMsg, cleanLoc, cleanPoll, locFallback, filesOf, contact, convName, directWith, findMsg, flush, groupOf, msgsByMid, nameOf, nick, others, pref, pubOf, putContact, putConv, putMsg, afterPut, dropMsgs, markRead, wrote, openMsg, pending, holderOf, keepLook, SETTINGS_UID } from './data.js';
import { newUid, seal } from './vault.js';
import { t } from './i18n.js';

// ------------------------------------------------------------------ sending

/**
 * Envelopes for the people of a chat: [{to, data, eph, cm}] (those without a known key are left out: missing). A message
 * is franked (crypto.js frankBody): its key inside the envelope, the commitment cm beside it, for each person their own.
 */
async function envelopes(c, obj, o = {}) {
  const out = [], missing = [];
  const fk = obj.k === 'msg' && !o.eph ? frankKey() : null;
  for (const id of o.to || others(c)) {
    const pub = pubOf(id, c);
    if (!pub || contact(id)?.blocked) { if (!pub) missing.push(id); continue; }
    const x = o.each ? o.each(id, obj) : obj; // each: what only this person gets
    const cm = fk ? await frankCommit(fk, await frankBody(x, S.me.id, id)) : undefined;
    out.push({ to: id, data: await sealFor(id, pub, fk ? { ...x, fk } : x), eph: o.eph ? 1 : undefined, cm });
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
  const m = { mid, me: true, at, t: body.t || 'text', text: body.text || '', reply: body.reply || null, file: body.file || null, album: body.album || undefined, poll: body.poll || undefined, loc: body.loc || undefined, spoiler: body.spoiler ? 1 : undefined, inv: body.inv || undefined, invUrls: body.invUrls || undefined, card: body.card || undefined, lp: body.lp || undefined, st: 'sending', to: others(c), dl: {}, rd: {}, re: {} };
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
  const payload = { k: 'msg', mid: m.mid, at: m.at, g: c.type === 'g' ? c.gid : undefined, t: m.t, text: m.text || (m.poll ? '📊 ' + m.poll.q : m.loc ? locFallback(m.loc) : undefined), reply: m.reply || undefined, file: m.file || undefined, album: m.album?.length ? m.album : undefined, poll: m.poll ? { q: m.poll.q, opts: m.poll.opts, multi: m.poll.multi } : undefined, loc: m.loc || undefined, card: m.card || undefined, lp: m.lp || undefined, spoiler: m.spoiler || undefined, ttl: c.timer || undefined, nick: nick() };
  try {
    // a link to take part (suite.js): each person gets their own, and only it (the words are for an older SavChats)
    const each = m.t === 'inv' ? (id, o) => ({ ...o, inv: { app: m.inv.app, title: m.inv.title, role: m.inv.role, url: m.invUrls?.[id] }, text: `🔗 ${m.inv.title}: ${m.invUrls?.[id] ? location.origin + m.invUrls[id] : ''}` }) : undefined;
    const { env, missing } = await envelopes(c, payload, { to: (m.to?.length ? m.to : others(c)).filter((id) => !each || m.invUrls?.[id]), each });
    m.st = 'sent';
    const { uid: _u, rev, id: _i, conv: _c, ...clean } = m;
    const item = { uid: m.uid, kind: 'm', conv: c.uid, data: await seal(m.uid, 'm', clean), rev: rev || undefined };
    const r = await api('ch.send', { env, items: [item], files: filesOf(m).some((f) => f.fuid) ? filesOf(m).map((f) => f.fuid).filter(Boolean) : undefined });
    afterPut(r);
    for (const x of r.items || []) if (x.uid === m.uid) { m.id = x.id; m.rev = x.rev; }
    if (missing.length || r.missing?.length) m.missing = [...new Set([...missing, ...(r.missing || [])])];
    if (m.id > (c.mark || 0)) { c.mark = m.id; api('ch.read', { conv: c.uid, mark: m.id }).catch(() => {}); }
    hurry(30000); // its two ticks, and the reply, come sooner
  } catch (e) {
    m.st = 'failed';
    tell('msgs');
    throw e;
  }
  tell('msgs');
  return m;
}

/** "Writing…" (or, with a kind, what else is being done: ACTS) told to the people of a chat (at most every 4 seconds
 *  while it lasts, and once when it stops). */
let typedAt = 0, typedConv = null, typedKind = '';
export function typing(c, on, kind = '') {
  if ((!pref('sendTyping') && !c.typ) || !isOpen()) return; // a group may ask everybody to tell it (its rules)
  const n = Date.now();
  if (on && typedConv === c.uid && typedKind === kind && n - typedAt < 4000) return;
  if (!on && typedConv !== c.uid) return;
  typedAt = on ? n : 0;
  typedConv = on ? c.uid : null;
  typedKind = on ? kind : '';
  // rec: what devices before 1.8 understand (a voice message); act: the kind of activity (writing when none)
  sendTo(c, { k: 'typ', g: c.type === 'g' ? c.gid : undefined, on: !!on, rec: on && kind === 'rec' ? true : undefined, act: on && kind ? kind : undefined }, { eph: true }).catch(() => {});
}
/**
 * What can be done in a chat besides writing, told as «is writing» is (same Settings and group rules): recording a voice
 * message or a video message, choosing photos or videos (the send window, SavPhotos), sending them (while they upload).
 */
export const ACTS = ['rec', 'vrec', 'pick', 'sendimg', 'sendvid', 'sendmedia', 'sendvoice', 'sendvmsg', 'sendaud', 'sendfile'];
const doing = []; // what this device is doing now, the last one first told
let doingTimer = 0;
/** Starts an activity in a chat and keeps telling it while it lasts (every 4.5 s); the function returned ends it. */
export function activity(c, kind) {
  const a = { c, kind };
  doing.push(a);
  const beat = () => { const top = doing[doing.length - 1]; if (top) typing(top.c, true, top.kind); };
  beat();
  if (!doingTimer) doingTimer = setInterval(beat, 4500);
  return () => {
    const i = doing.indexOf(a);
    if (i < 0) return;
    doing.splice(i, 1);
    if (doing.length) return beat();
    clearInterval(doingTimer); doingTimer = 0;
    typing(c, false);
  };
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
  if (!canEdit(c, m)) throw Object.assign(new Error('ch_edit_late'), { code: c.noEdit ? 'ch_edit_off' : 'ch_edit_late' });
  m.hist = [...(m.hist || []), { text: m.text, at: m.edited || m.at }].slice(-HIST_MAX); // the versions before stay visible
  m.text = text;
  m.edited = now();
  putMsg(c.uid, m);
  tell('msgs');
  await sendTo(c, { k: 'edit', g: c.type === 'g' ? c.gid : undefined, mid: m.mid, text, at: m.edited });
}
/**
 * The rules of a chat, the same for everybody in it: deleting for everyone and editing can be turned off (when the chat is
 * made, or later: in a group by an admin), and even when on they are possible only for a while after sending (the others
 * refuse a change that comes later, by the time it carries, with a little room for a slow delivery).
 */
export const DEL_WINDOW = 10 * 60000, EDIT_WINDOW = 30 * 60000, HIST_MAX = 20;
const LATE = 2 * 60000;
export const canDeleteAll = (c, m) => !!m.me && !m.del && m.st !== 'failed' && !c.noDel && now() - (m.at || 0) <= DEL_WINDOW;
export const canEdit = (c, m) => !!m.me && !m.del && !['poll', 'loc', 'sys', 'inv', 'card'].includes(m.t) && !!m.text && !c.noEdit && now() - (m.at || 0) <= EDIT_WINDOW;
/**
 * The rules of a chat: noDel (no deleting for everyone), noEdit (no editing); in a group also rcpt (everybody tells when a
 * message arrived and was read, whatever their own Settings › Privacy) and typ (everybody tells when they are writing).
 * Chosen when the chat is made (they hold at once; the others take them only while the chat is new: RULES_INIT); any later
 * change is a proposal (proposeRules).
 */
const RULES_INIT = 10 * 60000;
export const RULE_KEYS = ['noDel', 'noEdit', 'rcpt', 'typ'];
/** The rules asked, cleaned: the group ones only in a group. */
export const cleanRules = (c, r = {}) => Object.fromEntries(RULE_KEYS.filter((k) => c.type === 'g' || (k !== 'rcpt' && k !== 'typ')).map((k) => [k, !!r[k]]));
const sameRules = (c, v) => Object.keys(v).every((k) => !!c[k] === !!v[k]);
export async function initRules(c, r) {
  const v = cleanRules(c, r);
  Object.assign(c, v);
  await putConv(c);
  await sysMsg(c, { k: 'rules', by: S.me.id, val: v });
  await sendTo(c, { k: 'rules', g: c.type === 'g' ? c.gid : undefined, ...v, init: 1 });
}
/**
 * A change of the rules of a chat, proposed by anybody in it. Between two people both must accept it; in a group every
 * admin (the owner too) when there are at least two of them, otherwise at least half of the members (ruleVote). One «no»
 * of those who must all agree, or too many «no» for half to be reached, drops it, and then the same change cannot be proposed
 * again by the same person for RULE_WAIT (another change can). Until it holds, the rules before stay. A new proposal takes
 * the place of one still waiting.
 *   c.ruleProp {pid, by, val, ok: {ID: true | false}, at} · c.ruleNo {by, val, until}: the last one declined
 */
export const RULE_WAIT = 24 * 3600000;
const sameVal = (a = {}, b = {}) => RULE_KEYS.every((k) => !!a[k] === !!b[k]);
export function proposeWait(c, val) {
  const n = c.ruleNo;
  return n && n.by === S.me.id && sameVal(n.val, val) && now() < n.until ? n.until : 0;
}
export async function proposeRules(c, r) {
  const val = cleanRules(c, r), g = c.type === 'g' ? c.gid : undefined;
  if (sameRules(c, val)) { if (c.ruleProp) { c.ruleProp = null; await putConv(c); } return; }
  const wait = proposeWait(c, val);
  if (wait) throw Object.assign(new Error('ch_prop_wait'), { code: 'ch_prop_wait', until: wait });
  const pid = newId();
  c.ruleProp = { pid, by: S.me.id, val, ok: { [S.me.id]: true }, at: now() };
  await putConv(c);
  await sysMsg(c, { k: 'ruleprop', by: S.me.id, pid, val });
  await sendTo(c, { k: 'rulesq', g, pid, ...val });
  await settleRules(c, S.me.id); // a group where this account's yes is enough (half of two people)
}
/** This account says yes or no to the proposal waiting in a chat. */
export async function answerRules(c, yes) {
  const p = c.ruleProp;
  if (!p || p.ok[S.me.id] !== undefined || !ruleVote(c).voters.includes(S.me.id)) return;
  p.ok = { ...p.ok, [S.me.id]: !!yes };
  await sendTo(c, { k: 'rulesa', g: c.type === 'g' ? c.gid : undefined, pid: p.pid, yes: yes ? 1 : 0 });
  await settleRules(c, S.me.id);
}
/** Who decides on a proposal and how many yes it needs (all: every one of them). */
export function ruleVote(c) {
  if (c.type !== 'g') return { voters: [S.me.id, c.peer], need: 2, all: true };
  const members = c.members || [], leaders = members.filter((id) => RANK[roleOf(c, id)] >= 2);
  if (leaders.length >= 2) return { voters: leaders, need: leaders.length, all: true };
  return { voters: members, need: Math.max(1, Math.ceil(members.length / 2)), all: false };
}
export const ruleVoters = (c) => ruleVote(c).voters;
async function settleRules(c, who) {
  const p = c.ruleProp;
  if (!p) return;
  const { voters, need, all } = ruleVote(c);
  const yes = voters.filter((id) => p.ok[id] === true).length, no = voters.filter((id) => p.ok[id] === false).length;
  if ((all && no > 0) || (!all && voters.length - no < need)) {
    const until = now() + RULE_WAIT;
    c.ruleProp = null;
    c.ruleNo = { by: p.by, val: p.val, until };
    await putConv(c);
    await sysMsg(c, { k: 'ruleno', by: who, who: p.by, until });
    return;
  }
  if (yes >= need) {
    Object.assign(c, cleanRules(c, p.val)); c.ruleProp = null;
    await putConv(c);
    await sysMsg(c, { k: 'rules', by: p.by, val: p.val, agreed: 1 });
    return;
  }
  await putConv(c);
}
/** A message of this account deleted for everybody: its words and its file go, a trace stays. */
export async function deleteForAll(c, m) {
  const f = filesOf(m).map((x) => x.fuid).filter(Boolean);
  if (!canDeleteAll(c, m)) throw Object.assign(new Error('ch_del_late'), { code: c.noDel ? 'ch_del_off' : 'ch_del_late' });
  Object.assign(m, { del: true, text: '', file: null, album: undefined, reply: null, re: {}, hist: undefined });
  putMsg(c.uid, m);
  tell('msgs');
  await sendTo(c, { k: 'del', g: c.type === 'g' ? c.gid : undefined, mid: m.mid, at: now() });
  if (f.length) api('ch.file.unref', { uids: f }).catch(() => {});
}
/** A moderator (or admin) of a group changes or deletes somebody else's message, for everybody, at any time; it says who. */
export async function moderate(c, m, what, text) {
  if (m.me || !canModerate(c, what)) throw Object.assign(new Error('ch_no_right'), { code: 'ch_no_right' });
  if (what === 'edit') {
    m.hist = [...(m.hist || []), { text: m.text, at: m.edited || m.at, by: m.editedPrev || undefined }].slice(-HIST_MAX);
    m.text = text; m.edited = now(); m.editedBy = S.me.id; m.editedPrev = S.me.id;
  } else Object.assign(m, { del: true, delBy: S.me.id, text: '', file: null, album: undefined, reply: null, re: {}, hist: undefined });
  putMsg(c.uid, m);
  tell('msgs');
  await sendTo(c, { k: what, g: c.gid, mid: m.mid, text: what === 'edit' ? text : undefined, at: now(), mod: 1 });
}
/** The messages of a chat that live only for a while, on or off (for both people; in a group, only an admin). */
export async function setTimer(c, ttl) {
  c.timer = ttl || 0;
  await putConv(c);
  await sysMsg(c, { k: 'timer', by: S.me.id, val: c.timer });
  await sendTo(c, { k: 'timer', g: c.type === 'g' ? c.gid : undefined, ttl: c.timer });
}

/** Somebody just added: told so (the chat with this account appears for them too, with the name it shares). */
export async function sayHi(id) {
  await sendTo(directWith(id), { k: 'hi', nick: nick() }, { to: [id] });
}
/** The name shared now (or no name) told to every contact, once the changes stop for a moment. */
let nameT = 0;
export function tellName() {
  clearTimeout(nameT);
  nameT = setTimeout(async () => {
    if (!isOpen()) return;
    const n = nick();
    for (const k of [...S.contacts.values()]) {
      if (k.blocked || k.trashed || !k.pub) continue;
      await sendTo(directWith(k.id), { k: 'hi', upd: 1, nick: n }, { to: [k.id] }).catch(() => {});
    }
    // the people of the groups who are not contacts: one envelope each, in the group
    for (const c of [...S.convs.values()]) {
      if (c.type !== 'g' || c.left || c.trashed) continue;
      const to = others(c).filter((id) => !contact(id));
      if (to.length) await sendTo(c, { k: 'hi', g: c.gid, upd: 1, nick: n }, { to }).catch(() => {});
    }
  }, 2500);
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
  const obj = { k: 'grp', gid: c.gid, name: c.name, members: members.filter((x) => x.pub), admins: [...new Set([ownerOf(c), ...(c.admins || [])].filter(Boolean))], owner: ownerOf(c) || undefined, mods: c.mods || {},
    ...Object.fromEntries(RULE_KEYS.map((k) => [k, c[k] ? 1 : undefined])), nicks: groupNicks(c), at: now() };
  await sendTo(c, obj, { to: [...others(c), ...removed] });
}
/** A new group: its people (IDs with a known key) and its name. */
export async function newGroup(name, ids, rules = {}) {
  const c = { uid: newUid(), rev: 0, mark: 0, type: 'g', gid: newId(), name, members: [S.me.id, ...ids], owner: S.me.id, admins: [], mods: {}, creator: S.me.id, keys: {}, created: Date.now() };
  Object.assign(c, cleanRules(c, rules));
  for (const id of ids) { const p = contact(id)?.pub; if (p) c.keys[id] = p; }
  await putConv(c, { now: true });
  await sysMsg(c, { k: 'created', by: S.me.id, val: name });
  if (RULE_KEYS.some((k) => c[k])) await sysMsg(c, { k: 'rules', by: S.me.id, val: cleanRules(c, c) });
  await sendGroup(c);
  return c;
}
/**
 * The roles of a group: owner (one: an admin who also makes admins and hands the group over), admin (a moderator who also
 * adds and removes people, makes moderators and changes the name), moderator (with the permissions given: del, deleting
 * the others' messages for everyone; edit, changing them), user. c.owner, c.admins [IDs], c.mods {ID: {del, edit}}. A
 * group made before the roles has no owner: its creator, if still an admin, or the first admin by ID.
 */
export const RANK = { owner: 3, admin: 2, mod: 1, user: 0 };
export function ownerOf(c) {
  const m = c.members || [];
  if (c.owner && m.includes(c.owner)) return c.owner;
  const adm = (c.admins || []).filter((x) => m.includes(x));
  return adm.includes(c.creator) ? c.creator : [...adm].sort()[0] || null;
}
export function roleOf(c, id = S.me.id) {
  if (c.type !== 'g' || !(c.members || []).includes(id)) return null;
  if (id === ownerOf(c)) return 'owner';
  if ((c.admins || []).includes(id)) return 'admin';
  return c.mods?.[id] ? 'mod' : 'user';
}
export const isAdmin = (c, id = S.me.id) => c.type === 'g' && RANK[roleOf(c, id)] >= 2;
/** May this person moderate the others' messages (what: del | edit)? Admins and the owner always, a moderator if given. */
export const canModerate = (c, what, id = S.me.id) => c.type === 'g' && (isAdmin(c, id) || (roleOf(c, id) === 'mod' && !!c.mods?.[id]?.[what]));
/**
 * The names the people of a group share, as this account knows them (its own, the contacts', the others' from the group):
 * sent with the group, so whoever is not a contact of somebody still sees a name. What a person says of themself (their
 * messages, a hi in the group) wins over what came with the group. c.nicks {ID: name} for who is not a contact.
 */
function groupNicks(c) {
  const out = {};
  const mine = nick();
  if (mine) out[S.me.id] = mine;
  for (const id of c.members || []) {
    if (id === S.me.id) continue;
    const n = contact(id) ? contact(id).nick : c.nicks?.[id];
    if (n) out[id] = String(n).slice(0, 40);
  }
  return out;
}
/** Who takes the group when its owner goes: an admin, else a moderator, else anybody; the first by ID, the same for all. */
function nextOwner(c, gone) {
  const m = (c.members || []).filter((x) => x !== gone);
  const pick = (list) => [...list].filter((x) => m.includes(x) && x !== gone).sort()[0];
  return pick(c.admins || []) || pick(Object.keys(c.mods || {})) || pick(m) || null;
}
/** The owner gone (left, or this account leaving): the next one takes the group, everybody sees it. */
async function handOver(c, gone) {
  if (ownerOf(c) !== gone && c.owner !== gone) return;
  const n = nextOwner(c, gone);
  c.owner = n;
  if (n) { c.admins = (c.admins || []).filter((x) => x !== n); if (c.mods) delete c.mods[n]; }
  await putConv(c);
  if (n) await sysMsg(c, { k: 'owner', who: n, auto: 1 });
}
/** A change of the roles (a person, a role: admin | mod | user, perms for a moderator), from who may make it. */
export async function setRole(c, id, role, perms) {
  const me = roleOf(c), was = roleOf(c, id);
  if (!me || !was || was === 'owner' || id === S.me.id) return;
  const toAdmin = role === 'admin' || was === 'admin';
  if (toAdmin ? me !== 'owner' : RANK[me] < 2) throw Object.assign(new Error('ch_no_right'), { code: 'ch_no_right' });
  c.admins = (c.admins || []).filter((x) => x !== id);
  c.mods = { ...(c.mods || {}) }; delete c.mods[id];
  if (role === 'admin') c.admins.push(id);
  if (role === 'mod') c.mods[id] = { del: !!perms?.del, edit: !!perms?.edit };
  await putConv(c);
  await sysMsg(c, { k: 'role', by: S.me.id, who: id, val: role, perms: role === 'mod' ? c.mods[id] : undefined });
  await sendGroup(c);
}
/** The group handed over to another member by its owner, who stays as an admin. */
export async function giveOwner(c, id) {
  if (roleOf(c) !== 'owner' || !(c.members || []).includes(id) || id === S.me.id) return;
  c.owner = id;
  c.admins = [...(c.admins || []).filter((x) => x !== id && x !== S.me.id), S.me.id];
  if (c.mods) { c.mods = { ...c.mods }; delete c.mods[id]; }
  await putConv(c);
  await sysMsg(c, { k: 'owner', by: S.me.id, who: id });
  await sendGroup(c);
}
/** Leaving a group: the others are told, the chat stays (read only). */
export async function leaveGroup(c) {
  await sendTo(c, { k: 'leave', gid: c.gid });
  await handOver(c, S.me.id); // the owner leaving: the next one takes the group (the others do the same on their side)
  c.left = true;
  c.members = (c.members || []).filter((x) => x !== S.me.id);
  c.admins = (c.admins || []).filter((x) => x !== S.me.id);
  await putConv(c);
  await sysMsg(c, { k: 'left', who: S.me.id });
}

// ------------------------------------------------------------------ status: online, busy, offline, not available

/**
 * The status of this account, told to its contacts (envelopes of the moment, encrypted as everything): online while the app
 * is open (Automatic; away from the page for PRES_IDLE it becomes offline), busy or offline when chosen, na when it is not
 * shared. It goes both ways: who does not share their status sees nobody's. An online or busy that is not said again within
 * PRES_TTL becomes offline (the page was closed).
 */
const PRES_TTL = 3 * 60000, PRES_EVERY = 100000, PRES_IDLE = 2 * 60000;
let presSent = '', presAt = 0, hiddenAt = 0;
export function myPresence() {
  if (!pref('sharePresence')) return 'na';
  const p = pref('presence');
  if (p === 'busy') return 'busy';
  if (p === 'offline') return 'off';
  return document.hidden && hiddenAt && Date.now() - hiddenAt > PRES_IDLE ? 'off' : 'on';
}
/** Who hears the status of this account: its contacts with a key, not blocked nor in the trash. */
const presTo = () => [...S.contacts.values()].filter((k) => k.pub && !k.blocked && !k.trashed).map((k) => k.id);
/** The status told to the contacts, when it changed or to say it again before it runs out (o.ask: and asks theirs). */
export async function sendPresence(o = {}) {
  if (!isOpen() || !S.setup) return;
  const s = myPresence(), live = s === 'on' || s === 'busy';
  if (!o.force && !o.ask && s === presSent && (!live || Date.now() - presAt < PRES_EVERY)) return;
  presSent = s; presAt = Date.now();
  const ids = o.to || presTo();
  const ask = o.ask && pref('sharePresence') ? 1 : undefined; // who does not share does not ask
  for (const id of ids) await sendTo(directWith(id), { k: 'pres', s, ask }, { to: [id], eph: true }).catch(() => {});
}
/** The status of a contact as this account sees it: on, busy, off, na, or null when this account does not share its own. */
export function presenceOf(id) {
  if (!pref('sharePresence')) return null;
  const x = S.presence.get(id), k = contact(id);
  if (x?.s === 'na' || (!x && k?.noPres)) return 'na';
  if (x && (x.s === 'on' || x.s === 'busy') && Date.now() - x.at < PRES_TTL) return x.s;
  return 'off';
}
async function onPresence(from, o) {
  const k = contact(from);
  if (!k || k.blocked) return;
  const s = ['on', 'busy', 'off', 'na'].includes(o.s) ? o.s : 'off';
  S.presence.set(from, { s, at: Date.now() });
  if ((s === 'na') !== !!k.noPres) putContact({ id: from, noPres: s === 'na' }); // kept: it is not said again
  if (o.ask) sendPresence({ to: [from], force: true }).catch(() => {});
  tell('presence');
}
let presCheck = Date.now();
setInterval(() => {
  sendPresence().catch(() => {});
  // somebody whose online or busy ran out since the last look: shown as offline now
  const n = Date.now(), gone = [...S.presence.values()].some((x) => (x.s === 'on' || x.s === 'busy') && x.at + PRES_TTL > presCheck && x.at + PRES_TTL <= n);
  presCheck = n;
  if (gone) tell('presence');
}, 30000);
document.addEventListener('visibilitychange', () => { hiddenAt = document.hidden ? Date.now() : 0; if (!document.hidden) sendPresence().catch(() => {}); });

// ------------------------------------------------------------------ fetching

let pollTimer = 0, polling = false, started = false, pollNow = null, fastUntil = 0;
// every second for a while when an answer is likely (a message just sent or come in, somebody writing): the ticks and the
// replies show almost at once; otherwise every 2.5 s in front, 6 s visible, 20 s in the background
const delay = () => (document.hidden ? 20000 : Date.now() < fastUntil ? 1000 : document.hasFocus() ? 2500 : 6000);
/** Asks the server more often for a while (ms), from now. */
export function hurry(ms = 20000) {
  const was = fastUntil > Date.now();
  fastUntil = Math.max(fastUntil, Date.now() + ms);
  if (!was) poke();
}
/** Fetching starts once the Vault is open; stops by itself while it is closed. */
export function startSync() {
  setTimeout(() => sendPresence({ ask: true }).catch(() => {}), 2000); // this account is here, and the others?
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
      const r = await api('ch.poll', { since: S.top || 0, seq: S.seq || 0 }); // a POST: never an old answer kept for offline use (offline-sw.js keeps GETs)
      await catchUp(r).catch((x) => console.warn('SavChats catch up', x));
      if (!r.env.length) break;
      if (r.env.some((e) => !e.eph)) hurry(15000); // a conversation going on: its receipts and replies follow soon
      const ctx = { acks: [], receipts: new Map(), touched: new Set(), notes: [] };
      for (const e of r.env) {
        try { await handle(e, ctx); } catch (x) { console.warn('SavChats envelope', x); }
        ctx.acks.push(e.id);
      }
      await flush();
      // got: told to who sent the messages (one envelope each)
      for (const [key, mids] of ctx.receipts) { const [c, id] = key; if (!pref('sendDelivered') && !c.rcpt) continue; await sendTo(c, { k: 'rcpt', s: 'd', mids, g: c.type === 'g' ? c.gid : undefined }, { to: [id] }).catch(() => {}); }
      await api('ch.ack', { ids: ctx.acks });
      tell('msgs');
      notify(ctx.notes);
      if (!r.more) break;
    }
  } finally { polling = false; }
}

/**
 * What another session of this account did meanwhile (another tab, the phone): the messages, chats and contacts it kept
 * (an envelope goes to the first session that asks for it) or changed (a reaction, an edit, a tick, a chat renamed, the
 * settings), and the chats it read. Without it, a second session would miss all that until reloaded. A change waiting
 * here to be written is left alone (the write merges the two); one this session already has (same rev) is skipped.
 */
const handled = new Map(); // uid -> rev taken by catchUp (the server gives the last seconds again)
async function catchUp(r) {
  let changed = false, prefs = false;
  const { open } = await import('./vault.js');
  for (const x of r.items || []) {
    S.top = Math.max(S.top || 0, x.id || 0);
    S.seq = Math.max(S.seq || 0, x.seq || 0);
    if (pending(x.uid) || (handled.get(x.uid) || 0) >= (x.rev || 0)) continue;
    if (handled.size > 5000) handled.clear();
    handled.set(x.uid, x.rev || 0);
    if (x.kind === 'm') {
      const c = S.convs.get(x.conv);
      if (!c) continue;
      const box = S.msgs.get(x.conv), inBox = box?.list.find((m) => m.uid === x.uid), last = S.last.get(x.conv);
      const known = inBox || (last?.uid === x.uid ? last : null);
      if (known) {
        if ((x.rev || 0) <= (known.rev || 0)) continue;
        const m = await openMsg(x);
        if (!m) continue;
        for (const k of [inBox, last?.uid === x.uid ? last : null]) if (k) { for (const f of Object.keys(k)) if (!(f in m) && f !== 'st') delete k[f]; Object.assign(k, m); }
        changed = true;
        continue;
      }
      if (wrote.has(x.uid)) continue; // written here, not in memory any more
      const m = await openMsg(x);
      if (!m) continue;
      addMsg(x.conv, m);
      changed = true;
      const seen = S.open === x.conv && !document.hidden;
      if (!m.me && m.t !== 'sys' && (m.id || 0) > (c.mark || 0) && !seen) S.unread.set(x.conv, (S.unread.get(x.conv) || 0) + 1);
    } else if (x.kind === 'c' || x.kind === 'k') {
      const have = x.kind === 'c' ? S.convs.get(x.uid) : holderOf('k', x.uid);
      if (have && (x.rev || 0) <= (have.rev || 0)) continue;
      if (!have && wrote.has(x.uid)) continue;
      const o = await open(x);
      if (!o) continue;
      if (x.kind === 'c') { if (have) Object.assign(have, o, { rev: x.rev }); else S.convs.set(x.uid, { ...o, uid: x.uid, rev: x.rev, mark: x.mark }); }
      else if (typeof o.id === 'string') { const k = have || S.contacts.get(o.id); if (k) Object.assign(k, o, { uid: x.uid, rev: x.rev }); else S.contacts.set(o.id, { ...o, uid: x.uid, rev: x.rev }); }
      S.raw.set(x.uid, x);
      changed = true;
    } else if (x.kind === 's' && x.uid === SETTINGS_UID && (x.rev || 0) > (S.settingsRev || 0)) {
      const o = await open(x);
      if (!o) continue;
      S.prefs = o.prefs || {}; S.settingsRev = x.rev;
      prefs = true;
    }
  }
  // deleted for good elsewhere: a message, a contact, a chat (with its messages), or every message of a chat (x)
  for (const g of r.gone || []) {
    S.seq = Math.max(S.seq || 0, g.seq || 0);
    const key = 'gone:' + g.uid + ':' + g.seq;
    if (handled.has(key)) continue;
    handled.set(key, 1);
    if (g.kind === 'm' && g.conv) {
      const box = S.msgs.get(g.conv), i = box ? box.list.findIndex((m) => m.uid === g.uid) : -1;
      const m = i >= 0 ? box.list[i] : S.last.get(g.conv)?.uid === g.uid ? S.last.get(g.conv) : null;
      if (!m) continue;
      if (i >= 0) box.list.splice(i, 1);
      if (S.last.get(g.conv)?.uid === g.uid) { const l = box?.list.at(-1); if (l) S.last.set(g.conv, l); else S.last.delete(g.conv); }
      const c = S.convs.get(g.conv);
      if (c && !m.me && m.t !== 'sys' && (m.id || 0) > (c.mark || 0) && S.unread.get(g.conv)) { const n = S.unread.get(g.conv) - 1; if (n > 0) S.unread.set(g.conv, n); else S.unread.delete(g.conv); }
      changed = true;
    } else if (g.kind === 'x') {
      if (S.msgs.has(g.uid)) S.msgs.set(g.uid, { list: [], more: false });
      S.last.delete(g.uid); S.unread.delete(g.uid);
      changed = true;
    } else if (g.kind === 'c' && S.convs.has(g.uid)) {
      S.convs.delete(g.uid); S.msgs.delete(g.uid); S.last.delete(g.uid); S.unread.delete(g.uid);
      if (S.open === g.uid) location.hash = '#/';
      changed = true;
    } else if (g.kind === 'k') {
      const k = holderOf('k', g.uid);
      if (k) { S.contacts.delete(k.id); changed = true; }
    }
  }
  // read elsewhere: what is still unread here is only what came after
  for (const [uid, mark] of Object.entries(r.marks || {})) {
    const c = S.convs.get(uid);
    if (!c || !(mark > (c.mark || 0))) continue;
    c.mark = mark;
    const box = S.msgs.get(uid);
    const n = box ? box.list.filter((m) => !m.me && m.t !== 'sys' && (m.id || 0) > mark).length : (S.last.get(uid)?.id || 0) > mark ? S.unread.get(uid) || 0 : 0;
    if (n) S.unread.set(uid, n); else S.unread.delete(uid);
    changed = true;
  }
  if (prefs) { keepLook(); window.Sav?.setMode(pref('theme')); tell('prefs'); }
  if (changed) { tell('convs'); tell('contacts'); tell('msgs'); tell('unread'); }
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
  if (o.k === 'pres') return onPresence(e.from, o);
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
    // only a message, or being added (hi), opens a chat with somebody new
    if (key.fresh && o.k !== 'msg' && !(o.k === 'hi' && !o.upd)) return;
    c = directWith(e.from);
    if (key.fresh) await putContact({ id: e.from, pub: e.pub, nick: String(o.nick || '').slice(0, 40), level: 1 });
  }
  // the name they share (a message or a hi says it; '' when they no longer share one)
  const shared = typeof o.nick === 'string' && ['msg', 'hi'].includes(o.k) ? o.nick.trim().slice(0, 40) : null;
  if (shared !== null && contact(e.from) && (contact(e.from).nick || '') !== shared) putContact({ id: e.from, nick: shared });
  else if (shared !== null && c.type === 'g' && !contact(e.from)) {
    const was = c.nicks?.[e.from] || '', told = (c.told || []).includes(e.from);
    if (was !== shared || !told) {
      c.nicks = { ...(c.nicks || {}) };
      if (shared) c.nicks[e.from] = shared; else delete c.nicks[e.from];
      c.told = [...new Set([...(c.told || []), e.from])];
      putConv(c);
      tell('contacts'); // the names on screen
    }
  }
  if (key.changed) await sysMsg(c, { k: 'key', who: e.from, val: await fingerprint(e.pub) });
  const box = S.typing.get(c.uid);
  if (box) delete box[e.from];
  switch (o.k) {
    case 'msg': return onMsg(c, e, o, ctx);
    case 'rcpt': return onReceipt(c, e.from, o);
    case 'edit': case 'del': case 'react': case 'vote': case 'pollend': return onChange(c, e.from, o);
    case 'leave': return onLeave(c, e.from);
    case 'hi': return c.type === 'd' && !o.upd ? onHi(c, e.from) : undefined;
    case 'timer':
      if (c.type === 'g' && !isAdmin(c, e.from)) return;
      c.timer = Math.max(0, Math.min(31536000, +o.ttl || 0));
      await putConv(c);
      return sysMsg(c, { k: 'timer', by: e.from, val: c.timer });
    case 'rules': { // the rules chosen when the chat was made: only while it is new here
      if (!o.init || Date.now() - (c.created || 0) > RULES_INIT) return;
      if (c.type === 'g' && !isAdmin(c, e.from)) return;
      const v = cleanRules(c, o);
      Object.assign(c, v);
      await putConv(c);
      return sysMsg(c, { k: 'rules', by: e.from, val: v });
    }
    case 'rulesq': { // a change proposed: waits for everybody's yes
      if (typeof o.pid !== 'string' || !/^[\w-]{8,32}$/.test(o.pid) || c.left) return;
      const val = cleanRules(c, o);
      // the same change they had declined from them less than RULE_WAIT ago: not asked again
      if (c.ruleNo && c.ruleNo.by === e.from && sameVal(c.ruleNo.val, val) && now() < c.ruleNo.until) return;
      c.ruleProp = { pid: o.pid, by: e.from, val, ok: { [e.from]: true }, at: now() };
      await putConv(c);
      await sysMsg(c, { k: 'ruleprop', by: e.from, pid: o.pid, val });
      return settleRules(c, e.from);
    }
    case 'rulesa': { // somebody's answer to the proposal waiting
      if (!c.ruleProp || c.ruleProp.pid !== o.pid || c.ruleProp.ok[e.from] !== undefined) return;
      c.ruleProp.ok = { ...c.ruleProp.ok, [e.from]: !!o.yes };
      return settleRules(c, e.from);
    }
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
  if (o.t === 'inv' && o.inv && typeof o.inv === 'object') { // a link to take part in a document of another app (suite.js)
    const { appOf, cleanUrl } = await import('./suite.js');
    const app = String(o.inv.app || ''), url = cleanUrl(app, String(o.inv.url || ''));
    if (appOf(app) && url) { m.t = 'inv'; m.inv = { app, title: String(o.inv.title || '').slice(0, 160), role: ['editor', 'commenter', 'viewer'].includes(o.inv.role) ? o.inv.role : 'viewer', url }; m.text = ''; }
  }
  if (o.t === 'card' && o.card && typeof o.card === 'object') { // a contact, an event, an invitation (cards.js)
    const { cleanCard } = await import('./cards.js');
    const k = cleanCard(o.card);
    if (k) { m.t = 'card'; m.card = k; m.text = ''; }
  }
  if (o.lp && m.t === 'text' && m.text) { const { cleanPreview } = await import('./links.js'); const p = cleanPreview(o.lp, m.text); if (p) m.lp = p; } // the preview of its first link
  if (o.t === 'poll') { const p = cleanPoll(o.poll); if (p) { m.t = 'poll'; m.poll = p; m.votes = {}; m.text = ''; } } // a poll (its text is for an older SavChats: the question)
  if (o.spoiler && (m.file || m.album)) m.spoiler = 1; // pictures and videos hidden until pressed
  // franked (crypto.js): what was sent, its key and the commitment signed by the server, kept for a report that can be checked
  if (typeof o.fk === 'string' && /^[\w-]{43}$/.test(o.fk) && e.fr?.cm && e.fr.tag) {
    const body = await frankBody(o, e.from, S.me.id);
    if ((await frankCommit(o.fk, body).catch(() => '')) === e.fr.cm) m.fr = { body, fk: o.fk, cm: e.fr.cm, tag: e.fr.tag, ts: e.fr.ts };
  }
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

/** Added by somebody: the chat with them kept (empty, with a line that says so) and the name of this account told back. */
async function onHi(c, from) {
  if (!c.rev) await sysMsg(c, { k: 'hi', by: from });
  else if (c.trashed && !c.muted) { c.trashed = 0; putConv(c); }
  await sendTo(c, { k: 'hi', upd: 1, nick: nick() }, { to: [from] }).catch(() => {});
}

async function onReceipt(c, from, o) {
  const mids = (Array.isArray(o.mids) ? o.mids : []).slice(0, 500).filter((x) => typeof x === 'string');
  if (!mids.length) return;
  const found = await msgsByMid(c.uid, mids);
  const at = now();
  for (const m of found.values()) {
    if (!m.me) continue;
    if (o.s === 'p') m.pl = { ...(m.pl || {}), [from]: m.pl?.[from] || at }; // listened to or watched (almost) to the end
    if (o.s === 's') m.so = { ...(m.so || {}), [from]: m.so?.[from] || at }; // a spoiler of it opened
    if (o.s === 'r' || o.s === 'p' || o.s === 's') { m.rd = { ...(m.rd || {}), [from]: m.rd?.[from] || at }; m.dl = { ...(m.dl || {}), [from]: m.dl?.[from] || at }; } else m.dl = { ...(m.dl || {}), [from]: m.dl?.[from] || at };
    putMsg(c.uid, m);
  }
}

async function onChange(c, from, o) {
  const found = await msgsByMid(c.uid, [o.mid]);
  const m = found.get(o.mid);
  if (!m) return;
  if (o.k === 'react') { m.re = { ...(m.re || {}) }; if (o.e && [...String(o.e)].length <= 16 && !/[\s<>]/.test(o.e)) m.re[from] = String(o.e); else delete m.re[from]; }
  else if (o.k === 'vote') {
    // a vote in a poll (still open): only answers it has, one unless more may be chosen; none takes the vote back
    if (m.t !== 'poll' || !m.poll || m.poll.closed || m.del) return;
    const ok = new Set(m.poll.opts.map((x) => x.id));
    let ids = [...new Set((Array.isArray(o.ids) ? o.ids : []).map(String))].filter((x) => ok.has(x));
    if (!m.poll.multi) ids = ids.slice(0, 1);
    m.votes = { ...(m.votes || {}) };
    if (ids.length) m.votes[from] = ids; else delete m.votes[from];
  } else {
    // only who wrote it may change or delete it; in a group also a moderator with that permission (at any time)
    const mod = m.from !== from;
    if (mod && !(o.mod && (o.k === 'edit' || o.k === 'del') && canModerate(c, o.k, from))) return;
    if (o.k === 'pollend' && m.poll && !m.poll.closed) m.poll = { ...m.poll, closed: now() };
    // the rules of the chat: off, or too late after the message was sent (by the time the change carries), it is refused
    const when = Math.min(+o.at || now(), now() + 60000), age = when - (m.at || 0);
    if (!mod && o.k === 'edit' && (c.noEdit || age > EDIT_WINDOW + LATE)) return;
    if (!mod && o.k === 'del' && (c.noDel || age > DEL_WINDOW + LATE)) return;
    if (mod) { if (o.k === 'edit') m.editedBy = from; else m.delBy = from; }
    if (o.k === 'edit' && !m.del && m.t !== 'poll' && m.t !== 'loc' && m.t !== 'inv' && m.t !== 'card') {
      const text = String(o.text || '').slice(0, 20000);
      if (text === m.text) return;
      m.hist = [...(m.hist || []), { text: m.text, at: m.edited || m.at, by: m.editedPrev || undefined }].slice(-HIST_MAX); // the versions before stay visible
      m.text = text; m.edited = when; m.editedPrev = mod ? from : undefined;
    }
    if (o.k === 'del') { m.hist = undefined; const fs = filesOf(m).map((x) => x.fuid).filter(Boolean); if (fs.length) api('ch.file.unref', { uids: fs }).catch(() => {}); Object.assign(m, { del: true, text: '', file: null, album: undefined, reply: null, re: {} }); }
  }
  putMsg(c.uid, m);
}

async function onGroup(e, o, c) {
  if (typeof o.gid !== 'string' || !/^[\w-]{8,32}$/.test(o.gid)) return;
  const members = (Array.isArray(o.members) ? o.members : []).slice(0, S.limits.group || 64).filter((x) => x && /^[A-HJ-NP-Z2-9]{8}$/.test(x.id) && typeof x.pub === 'string');
  const ids = members.map((x) => x.id);
  const admins = (Array.isArray(o.admins) ? o.admins : []).filter((x) => ids.includes(x));
  const mods = {};
  for (const [id, p] of Object.entries(o.mods && typeof o.mods === 'object' ? o.mods : {})) if (ids.includes(id)) mods[id] = { del: !!p?.del, edit: !!p?.edit };
  const fresh = !c;
  if (c) {
    // a change from who may make it: only the owner makes admins and hands the group over; an admin adds and removes
    // users and moderators, makes moderators and renames; otherwise the whole state is refused
    const from = roleOf(c, e.from), owner = ownerOf(c);
    if (RANK[from] < 2) return;
    const newOwner = o.owner && ids.includes(o.owner) ? o.owner : owner;
    const isOwner = from === 'owner';
    if (newOwner !== owner && !isOwner) return;
    const was = new Set((c.admins || []).filter((x) => x !== owner)), now2 = new Set(admins.filter((x) => x !== newOwner));
    const adminsChanged = [...was].some((x) => !now2.has(x) && x !== newOwner && ids.includes(x)) || [...now2].some((x) => !was.has(x) && x !== owner);
    if (adminsChanged && !isOwner) return;
    const removed = (c.members || []).filter((x) => !ids.includes(x));
    if (removed.includes(owner) && !(isOwner && newOwner !== owner)) return; // nobody removes the owner
    if (!isOwner && removed.some((x) => RANK[roleOf(c, x)] >= 2)) return; // an admin does not remove admins
  } else {
    if (!ids.includes(S.me.id)) return; // not for this account
    c = { uid: newUid(), rev: 0, mark: 0, type: 'g', gid: o.gid, members: [], admins: [], mods: {}, keys: {}, creator: e.from, created: Date.now() };
    S.convs.set(c.uid, c);
  }
  const before = new Set(c.members || []), wasName = c.name, rolesBefore = Object.fromEntries((c.members || []).map((x) => [x, roleOf(c, x)])), modsBefore = { ...(c.mods || {}) };
  c.name = String(o.name || '').slice(0, 80) || t('group');
  c.members = ids;
  if (o.owner && ids.includes(o.owner)) c.owner = o.owner; else if (fresh) c.owner = ids.includes(e.from) ? e.from : null;
  c.admins = admins.filter((x) => x !== c.owner);
  c.mods = mods;
  if (!ownerOf(c)) c.owner = e.from;
  c.keys = {};
  for (const x of members) if (x.id !== S.me.id && !contact(x.id)) c.keys[x.id] = x.pub;
  // the shared names that came with the group: only for who is not a contact and has not told us one themself
  const nicks = o.nicks && typeof o.nicks === 'object' ? o.nicks : {};
  c.nicks = Object.fromEntries(Object.entries(c.nicks || {}).filter(([id]) => ids.includes(id)));
  c.told = (c.told || []).filter((id) => ids.includes(id));
  for (const [id, n] of Object.entries(nicks)) {
    if (!ids.includes(id) || id === S.me.id || contact(id) || typeof n !== 'string') continue;
    if (id !== e.from && c.told.includes(id)) continue;
    const v = n.trim().slice(0, 40);
    if (v) c.nicks[id] = v; else delete c.nicks[id];
    if (id === e.from && !c.told.includes(id)) c.told.push(id);
  }
  c.left = !ids.includes(S.me.id);
  // the rules of the group come with it when this account joins; later they change only by a proposal
  if (!before.size) Object.assign(c, cleanRules(c, o));
  await putConv(c, { now: true });
  if (!before.size && !c.left) { // just joined: our name to the people who are not contacts
    const to = ids.filter((id) => id !== S.me.id && !contact(id));
    if (to.length) sendTo(c, { k: 'hi', g: c.gid, upd: 1, nick: nick() }, { to }).catch(() => {});
  }
  if (!before.size) { await sysMsg(c, { k: 'added', by: e.from, who: S.me.id }); if (RULE_KEYS.some((k) => c[k])) await sysMsg(c, { k: 'rules', by: e.from, val: cleanRules(c, c) }); return; }
  if (c.left && before.has(S.me.id)) await sysMsg(c, { k: 'removed', by: e.from, who: S.me.id });
  for (const id of ids) if (!before.has(id) && id !== S.me.id) await sysMsg(c, { k: 'added', by: e.from, who: id });
  for (const id of before) if (!ids.includes(id) && id !== S.me.id) await sysMsg(c, { k: 'removed', by: e.from, who: id });
  if (wasName && wasName !== c.name) await sysMsg(c, { k: 'name', by: e.from, val: c.name });
  // the roles that changed, one line each
  for (const id of ids) {
    if (!before.has(id)) continue;
    const r = roleOf(c, id);
    if (r === rolesBefore[id] && !(r === 'mod' && JSON.stringify(mods[id]) !== JSON.stringify(modsBefore[id]))) continue;
    if (r === 'owner') await sysMsg(c, { k: 'owner', by: e.from, who: id });
    else if (r !== rolesBefore[id]) await sysMsg(c, { k: 'role', by: e.from, who: id, val: r, perms: r === 'mod' ? mods[id] : undefined });
  }
}

async function onLeave(c, from) {
  if (c.type !== 'g' || !(c.members || []).includes(from)) return;
  c.members = c.members.filter((x) => x !== from);
  const wasOwner = ownerOf({ ...c, members: [...c.members, from] }) === from;
  c.admins = (c.admins || []).filter((x) => x !== from);
  if (c.mods) { c.mods = { ...c.mods }; delete c.mods[from]; }
  await putConv(c);
  await sysMsg(c, { k: 'left', who: from });
  if (wasOwner) { c.owner = from; await handOver(c, from); } // the owner went: the next one, the same for everybody
}

function onTyping(from, o) {
  if (!pref('showTyping')) return;
  const c = o.g ? groupOf(o.g) : [...S.convs.values()].find((x) => x.type === 'd' && x.peer === from);
  if (!c) return;
  const box = S.typing.get(c.uid) || {};
  if (o.on) { box[from] = Date.now() + 7000; hurry(15000); } else delete box[from];
  S.typing.set(c.uid, box);
  const ab = acts.get(c.uid) || {};
  const kind = ACTS.includes(o.act) ? o.act : o.rec ? 'rec' : '';
  if (o.on && kind) ab[from] = kind; else delete ab[from];
  acts.set(c.uid, ab);
  tell('typing');
}
/** Who is writing in a chat now. */
export const typers = (c) => { const box = S.typing.get(c.uid) || {}, n = Date.now(); return Object.keys(box).filter((id) => box[id] > n); };
const acts = new Map(); // chat -> {SavChats ID: kind of activity} (among the ones writing; none: writing)
/** What one of the ones writing in a chat is doing: '' (writing) or one of ACTS. */
export const actOf = (c, id) => acts.get(c.uid)?.[id] || '';
/** Who, of the ones writing in a chat, is recording a voice message. */
export const recorders = (c) => typers(c).filter((id) => actOf(c, id) === 'rec');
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
  if (!pref('sendRead') && !c.rcpt) return; // a group may ask everybody to tell it (its rules)
  const by = new Map();
  for (const m of fresh) by.set(m.from, [...(by.get(m.from) || []), m.mid]);
  for (const [id, mids] of by) await sendTo(c, { k: 'rcpt', s: 'r', mids, g: c.type === 'g' ? c.gid : undefined }, { to: [id] }).catch(() => {});
}

/**
 * A voice message, an audio, a video or a video message of somebody else heard or watched (almost) to its end: kept, and
 * told to who sent it as «Listened» / «Watched» (a receipt «p»), with the same rules as Read: only by who tells Read (or in
 * a group whose rules ask everybody), and seen only by who tells it.
 */
export async function markPlayed(c, m) {
  if (!m || m.me || m.played || m.del || !m.from) return;
  m.played = now();
  putMsg(c.uid, m);
  if (!pref('sendRead') && !c.rcpt) return;
  await sendTo(c, { k: 'rcpt', s: 'p', mids: [m.mid], g: c.type === 'g' ? c.gid : undefined }, { to: [m.from] }).catch(() => {});
}
/** A spoiler of a message of somebody else opened (its words or its photo): told to who sent it, once, as Read is. */
export async function markSpoiler(c, m) {
  if (!m || m.me || m.spoilSeen || m.del || !m.from) return;
  m.spoilSeen = now();
  putMsg(c.uid, m);
  if (!pref('sendRead') && !c.rcpt) return;
  await sendTo(c, { k: 'rcpt', s: 's', mids: [m.mid], g: c.type === 'g' ? c.gid : undefined }, { to: [m.from] }).catch(() => {});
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
  const body = pref('notifyText') ? who + (wordsOf(last.m) ?? hideSpoilers(last.m.text)) : t(shown.length > 1 ? 'n_new_many' : 'n_new_one', { n: shown.length });
  try {
    const n = new Notification(pref('notifyText') ? name : 'SavChats', { body: body.slice(0, 180), tag: 'savchats-' + last.c.uid, icon: 'icons/icon-192.png', silent: true });
    n.onclick = () => { focus(); location.hash = '#/c/' + last.c.uid; n.close(); };
  } catch { /* not allowed here */ }
}
