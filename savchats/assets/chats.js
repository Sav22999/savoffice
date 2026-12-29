/**
 * The chats: the list (with the last message, the ticks, what is unread, who is writing) and a chat open, with its messages
 * and the box to write. Everything shown is opened in this browser; every look of the messages (ticks, time, bubbles,
 * size, background…) follows Settings › Messages, and each chat may have its own colour and background (its info panel).
 *
 * The screens follow the other apps of SavOffice: the home (the side menu, the list as the page) and, for a chat open, the
 * screen of an editor (SavDocuments): the bar on top with the chat, the list of the chats as a panel on the left that can be
 * closed (as the outline), the messages in the middle, the panels on the right chosen on the rail (Info, Members, Photos and
 * files, Search, Look). On phones one thing at a time: the list, the chat, a panel.
 */
import { backCloses, btn, confirm, ctxAt, dialog, drop, empty, fail, h, icon, iconBtn, menuAt, mobile, put, select, sharedLongPress, toast, face, hue, copyText } from './ui.js';
import { getLang, has, t } from './i18n.js';
import { S, now, tell, download, size } from './store.js';
import { hideSpoilers, photoOf, setPrefs, contact, convName, deleteConvForever, dropContact, dropMsgs, filesOf, fmtId, loadMsgs, nameOf, others, pref, putConv, putContact, restoreContact, restoreConv, trashConv, trashed, TRASH_DAYS } from './data.js';
import { markPlayed, markSpoiler, activity, actOf, canDeleteAll, canEdit, canModerate, cleanRules, deleteForAll, deliver, editMsg, giveOwner, isAdmin, leaveGroup, moderate, presenceOf, proposeRules, proposeWait, answerRules, roleOf, RANK, ruleVote, ruleVoters, setRole, react, readNow, recorders, sendMsg, setTimer, sweep, sysMsg, typers, typing, sendGroup } from './sync.js';
import { chatCommands, frame, head, newCommands, titleCount, vaultCommand } from './shell.js';
import { commands, go, showShortcuts, userMenu } from './account.js';
import { isOpen, unlock, vaultError, vaultForm, awake } from './vault.js';
import { pollDialog, pollView, closePoll } from './polls.js';
import { locDialog, locName, locView } from './location.js';
import { inviteView } from './suite.js';
import { cardView, cardText, cardDialog } from './cards.js';
import { emojiPicker, closePicker, withSkin } from './emoji.js';
import { firstLink, makePreview, previewView, cleanPreview } from './links.js';
import { draw as drawFormat, hasMarks, MARKS } from './format.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';
import { canRecordVideo, isVidMsg, MAX_VIDEO_MSG, openCamera, recordVideo, ALBUM, albumBudget, albumText, canRecord, fetchFile, fileLabel, fitThumb, labelOf, kindOf, KINDS, splitKind, saveToDrive, fmtDur, fromDrive, driveLabel, isAudio, isFetched, isImage, isVideo, isVoice, MAX_VOICE, recordVoice, suiteActions, upload, waveOf } from './files.js';

export const REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];
export const TIMERS = [0, 30, 300, 3600, 28800, 86400, 604800, 2592000];
export const COLORS = ['', '#24345a', '#2563eb', '#0e7490', '#0f766e', '#15803d', '#a16207', '#c2410c', '#b91c1c', '#be185d', '#7e22ce', '#475569'];
export const WALLS = ['none', 'dots', 'grid', 'waves', 'paper', 'stars'];

// ------------------------------------------------------------------ time, ticks, names

const hour12 = () => (pref('clock') === '12' ? true : pref('clock') === '24' ? false : undefined);
export const fmtTime = (ms) => new Date(ms).toLocaleTimeString(getLang() === 'it' ? 'it-IT' : 'en-GB', { hour: '2-digit', minute: '2-digit', second: pref('seconds') ? '2-digit' : undefined, hour12: hour12() });
/** The time of a message in its bubble; with Settings › Messages › Always show the date, its day too (the year when not this one). */
export const fmtStamp = (ms) => {
  if (!pref('showDate')) return fmtTime(ms);
  const d = new Date(ms), L = getLang() === 'it' ? 'it-IT' : 'en-GB';
  return d.toLocaleDateString(L, { day: 'numeric', month: 'short', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }) + ', ' + fmtTime(ms);
};
export function fmtDay(ms) {
  const d = new Date(ms), n = new Date(), y = new Date(); y.setDate(n.getDate() - 1);
  if (d.toDateString() === n.toDateString()) return t('today');
  if (d.toDateString() === y.toDateString()) return t('yesterday');
  return d.toLocaleDateString(getLang() === 'it' ? 'it-IT' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: d.getFullYear() === n.getFullYear() ? undefined : 'numeric' });
}
const fmtWhen = (ms) => { const d = new Date(ms), n = new Date(); if (d.toDateString() === n.toDateString()) return new Date(ms).toLocaleTimeString(getLang() === 'it' ? 'it-IT' : 'en-GB', { hour: '2-digit', minute: '2-digit', hour12: hour12() }); if (now() - ms < 6 * 86400000) return d.toLocaleDateString(getLang() === 'it' ? 'it-IT' : 'en-GB', { weekday: 'short' }); return d.toLocaleDateString(getLang() === 'it' ? 'it-IT' : 'en-GB', { day: 'numeric', month: 'short' }); };
export const TIMER_LABEL = (s) => (!s ? t('timer_off') : s < 60 ? t('sec_n', { n: s }) : s < 3600 ? t('min_n', { n: s / 60 }) : s < 86400 ? t(s === 3600 ? 'hour_1' : 'hour_n', { n: s / 3600 }) : s < 604800 ? t(s === 86400 ? 'day_1' : 'day_n', { n: s / 86400 }) : s < 2592000 ? t('week_1') : t('month_1'));

/** The state of a message of this account: failed, sending, sent, delivered, read (as the settings show it: '' for nothing). */
export function stateOf(m, c) {
  if (m.st === 'failed') return 'failed';
  if (m.st === 'sending') return 'sending';
  const to = (m.to || []).filter((x) => x !== S.me?.id);
  let s = 'sent';
  if (to.length && playKind(m) && to.every((x) => m.pl?.[x])) s = playKind(m); // listened to / watched, by all
  else if (to.length && to.every((x) => m.rd?.[x])) s = 'read';
  else if (to.length && to.every((x) => m.dl?.[x])) s = 'delivered';
  if ((s === 'heard' || s === 'seen' || s === 'read') && !seesRead(c)) s = 'delivered';
  if (s === 'delivered' && !seesDelivered(c)) s = 'sent';
  if (s === 'sent' && !pref('tickSent')) s = '';
  return s;
}
/** What a message is to be heard or watched as: 'heard' (a voice message, an audio), 'seen' (a video, a video message), or null. */
export function playKind(m) {
  if (!m || m.t !== 'file' || !m.file || m.album?.length > 1) return null;
  return isVoice(m.file) || isAudio(m.file) ? 'heard' : isVideo(m.file) ? 'seen' : null;
}
/**
 * Receipts go both ways: who does not tell when they got or read a message (Settings › Privacy) does not see it from the
 * others either; and each can be hidden in Settings › Messages.
 */
export const seesDelivered = (c) => pref('tickDelivered') && (pref('sendDelivered') || !!c?.rcpt); // a group whose rules ask everybody
export const seesRead = (c) => pref('tickRead') && (pref('sendRead') || !!c?.rcpt);
const ONE = '<path d="M5 8.6l3.6 3.6L17 3.8"/>', TWO = '<path d="M1.5 8.6l3.6 3.6L13.5 3.8"/><path d="M9.6 11.6l.6.6L18.6 3.8"/>';
/** Read: the two ticks cut out of a filled badge, so it differs from Delivered by its shape too, not only by its colour. */
const READ = '<rect x=".5" y=".5" width="25" height="15" rx="7.5" fill="currentColor" stroke="none"/><g class="tkon" transform="translate(3.2 1.6) scale(.95 .82)"><path d="M1.5 8.6l3.6 3.6L13.5 3.8"/><path d="M9.6 11.6l.6.6L18.6 3.8"/></g>';
const tickSvg = (s) => (s === 'read' || s === 'heard' || s === 'seen' ? `<svg viewBox="0 0 26 16" width="22" height="13.5" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">${READ}</svg>`
  : `<svg viewBox="0 0 20 15" width="17" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${s === 'sent' ? ONE : TWO}</svg>`);
/** What the ticks mean, with the ticks themselves: in a small window by an «i» (the settings, the details of a chat). */
export function ticksLegend(placement = 'bottom', withLabel = true) {
  const one = (s, pic) => h('div.tklrow', h('span.tklpic', pic), h('span', h('b', t('st_' + s)), h('small', t('tkl_' + s))));
  const pic = (s) => h('span.tk.' + s, { html: tickSvg(s) });
  return h('sav-info-tip.tklegend', { heading: t('tkl_title'), label: withLabel ? t('tkl_label') : null, placement, size: 'sm', style: '--width: 22rem' },
    h('div.tkl', one('sending', h('span.tk.sending', icon('clock'))), one('sent', pic('sent')), one('delivered', pic('delivered')), one('read', pic('read')),
      one('heard', playedTicks('heard')), one('seen', playedTicks('seen')), one('failed', h('span.tk.failed', icon('circle-alert'))),
      h('p.tklnote', t('tkl_both'))));
}
/** The status of a contact: a coloured dot and its word (nothing when this account does not share its own). */
export function presDot(id, withWord = true) {
  const s = presenceOf(id);
  if (!s) return null;
  return h('span.pres.p-' + s, { title: t('pres_' + s) }, h('i'), withWord ? h('span', t('pres_' + s)) : null);
}
/** What the statuses mean, and that they go both ways. */
export function presenceLegend(placement = 'bottom', withLabel = false) {
  const one = (s) => h('div.tklrow', h('span.tklpic', h('span.pres.p-' + s, h('i'))), h('span', h('b', t('pres_' + s)), h('small', t('presl_' + s))));
  return h('sav-info-tip.preslegend', { heading: t('presl_title'), label: withLabel ? t('presl_title') : null, placement, size: 'sm', style: '--width: 22rem' },
    h('div.tkl', one('on'), one('busy'), one('off'), one('na'), h('p.tklnote', t('presl_both'))));
}
/** The three dots of a contact explained: what each level means and how to go up. */
export function levelsHelp(placement = 'bottom') {
  const one = (l) => h('div.tklrow', h('span.tklpic', levelDots(l)), h('span', h('b', t('level_' + l)), h('small', t('lvl_how_' + l))));
  return h('sav-info-tip.lvlhelp', { heading: t('lvl_title'), placement, size: 'sm', style: '--width: 22rem' }, h('div.tkl', one(1), one(2), one(3), h('p.tklnote', t('lvl_key'))));
}
/** The ticks of a message of this account as a button: pressed, what they mean and how far the message got (statusPop). */
function tickButton(m, c) {
  const tk = ticks(m, c);
  if (!tk) return null;
  const b = h('button.tkbtn', { type: 'button', title: t('st_info'), 'aria-label': t('st_info') + ': ' + (tk.getAttribute('aria-label') || tk.title || '') }, tk);
  b.addEventListener('click', (e) => { e.stopPropagation(); statusPop(m, c, b); });
  return b;
}
/**
 * How far a message of this account got, as a line of time: Sent, Delivered, Read (and Listened / Watched, Spoiler opened),
 * each with its time; the steps not reached yet in grey; in a group how many of how many. Opened from its ticks, in a
 * popover made only then (the ticks go in it as its trigger, and back when it closes).
 */
function statusPop(m, c, b) {
  if (b.closest('sav-popover')) return;
  const L = getLang() === 'it' ? 'it-IT' : 'en-GB';
  const when = (ms) => { const d = new Date(ms); return d.toDateString() === new Date().toDateString() ? d.toLocaleTimeString(L, { hour: '2-digit', minute: '2-digit' }) : d.toLocaleString(L, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); };
  const to = (m.to || []).filter((x) => x !== S.me?.id), k = to.length, group = k > 1;
  const s = stateOf(m, c) || 'sent';
  const step = (key, map, shown, ic) => {
    const got = to.filter((x) => map?.[x]), n = got.length, all = k && n === k;
    const last = n ? Math.max(...got.map((x) => +map[x] || 0)) : 0;
    let variant = 'neutral', text = t('tl_not_yet');
    if (!shown) text = t('tl_hidden');
    else if (all) { variant = 'success'; text = when(last); }
    else if (n) { variant = 'primary'; text = t('tl_some', { n, k }); }
    return h('sav-timeline-item', { heading: t('st_' + key) + (group && shown && n && all ? ' · ' + t('tl_all', { k }) : ''), time: text, variant: variant === 'primary' ? null : variant, icon: ic || null, class: n || variant === 'success' ? 'tlon' : 'tloff' });
  };
  const failed = m.st === 'failed', sending = m.st === 'sending';
  const items = [
    h('sav-timeline-item', { heading: t(failed ? 'st_failed' : sending ? 'st_sending' : 'st_sent'), time: when(m.at), variant: failed ? 'danger' : sending ? 'warning' : 'success', class: 'tlon' }),
    failed || sending ? null : step('delivered', { ...(m.dl || {}), ...Object.fromEntries(Object.entries(m.rd || {}).filter(([x]) => !m.dl?.[x])) }, seesDelivered(c)),
    failed || sending ? null : step('read', m.rd, seesRead(c)),
    failed || sending || !playKind(m) ? null : step(playKind(m), m.pl, seesRead(c), playKind(m) === 'heard' ? 'headphones' : 'eye'),
    failed || sending || !(m.spoiler || /\|\|/.test(m.text || '')) ? null : (() => { const x = step('read', m.so, seesRead(c), 'eye'); x.setAttribute('heading', t('spoiler_opened') + (x.getAttribute('heading') || '').replace(/^[^·]*/, '')); return x; })(),
  ].filter(Boolean);
  const pop = h('sav-popover.tlpop', { placement: 'top-end', heading: t('st_title'), 'sheet-on-mobile': '' },
    h('div.tlbody', h('p.tlnow', h('b', t('st_' + s)), h('span', t('tkl_' + s))), h('sav-timeline', { label: t('st_title') }, items), h('small.muted.tlnote', t('tkl_both'))));
  const spot = b.parentNode, next = b.nextSibling;
  b.slot = 'trigger';
  spot.insertBefore(pop, next);
  pop.prepend(b);
  pop.addEventListener('sav-hide', (e) => {
    if (e.target !== pop) return;
    setTimeout(() => { if (!pop.isConnected) return; b.removeAttribute('slot'); pop.replaceWith(b); b.focus?.(); }, 250);
  });
  customElements.whenDefined('sav-popover').then(() => requestAnimationFrame(() => (pop.show ? pop.show() : pop.setAttribute('open', ''))));
}
/** A spoiler of this account opened by the others: a small open eye by the time (who and when: Message info). Rules of Read. */
function spoilSeen(m, c) {
  const n = Object.keys(m.so || {}).length;
  if (!n || !seesRead(c)) return null;
  const to = (m.to || []).filter((x) => x !== S.me?.id).length;
  const said = c.type === 'g' && to > 1 ? t('spoiler_opened_n', { n, k: to }) : t('spoiler_opened');
  return h('span.spseen', { title: said, role: 'img', 'aria-label': said }, icon('eye'));
}
/** Listened to / watched: the badge of Read with headphones or an eye beside it (a shape more, not a colour). */
const playedTicks = (s, title) => h('span.tk.read.played', { title: title || t('st_' + s), role: 'img', 'aria-label': t('st_' + s) }, h('span', { html: tickSvg('read') }), icon(s === 'heard' ? 'headphones' : 'eye'));
export function ticks(m, c) {
  const s = stateOf(m, c);
  if (!s) return null;
  if (s === 'heard' || s === 'seen') return playedTicks(s);
  if (s === 'failed') return h('span.tk.failed', { title: t('st_failed') }, icon('circle-alert'));
  if (s === 'sending') return h('span.tk.sending', { title: t('st_sending') }, icon('clock'));
  return h('span.tk.' + s, { title: t('st_' + s), role: 'img', 'aria-label': t('st_' + s), html: tickSvg(s) });
}
/** The picture of one person: yours shows the initials and colour of your account, as the avatar at the top (nameOf says "You"). */
/** The items of the menu + of a chat, in their first order: each one with its id (kept in plusOrder), icon and words. */
export const PLUS = [
  { id: 'photo', icon: 'image', label: () => t('attach_photo') },
  { id: 'file', icon: 'file', label: () => t('attach_file') },
  { id: 'drive', icon: 'hard-drive', label: () => driveLabel() },
  { id: 'photos', icon: 'images', label: () => t('from_photos') },
  { id: 'suite', icon: 'layout-grid', label: () => t('suite_menu') },
  { id: 'voice', icon: 'mic', label: () => t('voice_msg') },
  { id: 'video', icon: 'video', label: () => t('vmsg_menu') },
  { id: 'contact', icon: 'user-round', label: () => t('card_contact') },
  { id: 'loc', icon: 'map-pin', label: () => t('loc_menu') },
  { id: 'poll', icon: 'vote', label: () => t('poll_new') },
];
/** The items of +, in the order chosen (the ones it does not name, as a new one, after them in their first order), each
 *  with hidden: true when it is not to be shown (plusHidden). */
export function plusItems() {
  const at = new Map((Array.isArray(pref('plusOrder')) ? pref('plusOrder') : []).map((id, i) => [id, i]));
  const off = new Set(Array.isArray(pref('plusHidden')) ? pref('plusHidden') : []);
  return PLUS.map((x, i) => ({ ...x, i, hidden: off.has(x.id) })).sort((a, b) => (at.get(a.id) ?? 100 + a.i) - (at.get(b.id) ?? 100 + b.i));
}
export const personFace = (id, sz) => (id === S.me?.id && S.user?.name ? face(S.user.name, null, sz) : face(nameOf(id), hue(id), sz, photoOf(id)));
/** The picture of a person or of a group. */
export function avatar(c, sz = 40) {
  if (c.type === 'g') return h('span.gav', { style: `--h:${hue(c.gid)};width:${sz}px;height:${sz}px` }, icon('users'));
  return personFace(c.peer || c.id, sz);
}
/** The verification of a contact as three dots (1 known from a message, 2 added by its ID, 3 verified in person). */
export function levelDots(level = 1) {
  return h('span.lvl.l' + level, { title: t('level_' + level) }, h('i'), h('i'), h('i'));
}
/** The words of the last message of a chat (its icon apart: kindOf). */
const preview = (m) => {
  if (!m) return '';
  if (m.del) return t('msg_deleted');
  if (m.t === 'sys') return sysText(m);
  if (m.t === 'file' && (isVoice(m.file) || isVidMsg(m.file))) return fileLabel(m.file);
  if (m.t === 'poll' || m.t === 'loc' || m.t === 'inv' || m.t === 'card' || m.t === 'file') return (m.t === 'file' && !m.spoiler && hideSpoilers(m.text)) || labelOf(m);
  return hideSpoilers(m.text);
};
/** An icon of the kind of message, before its words (a small SVG of the app). */
/** The words of a quote, with the icon of what it quotes (from its kind, or from the emoji of a quote before 1.9). */
const quoteBits = (r) => { const [old, words] = splitKind(r.text); const k = KINDS.includes(r.k) ? r.k : old; return [kindIcon(k), words || t('file')]; };
const kindIcon = (k) => (k ? icon(k, { class: 'kicon', 'aria-hidden': 'true' }) : null);
/** The proposal waiting in a chat: what it changes, who accepted, and Accept / Decline for who has not answered yet. */
export function proposalBox(c, after) {
  const p = c.ruleProp;
  if (!p) return null;
  const { voters, need, all } = ruleVote(c), yes = voters.filter((id) => p.ok[id] === true).length;
  const mine = p.by === S.me?.id, asked = voters.includes(S.me?.id) && p.ok[S.me?.id] === undefined;
  const go = (v) => async () => { await answerRules(c, v).catch(fail); after?.(); };
  return h('div.rprop', h('div.rproph', icon('scale'), h('span', h('b', mine ? t('prop_mine') : t('prop_theirs', { who: nameOf(p.by) })), h('small', rulesDesc(p.val, c.type === 'g')))),
    h('small.muted', c.type !== 'g' ? t('prop_count', { n: yes, of: need }) : t(all ? 'prop_who_admins' : 'prop_who_half', { n: yes, need })),
    asked ? h('div.prow.wrap', btn(t('prop_yes'), { size: 'sm', icon: 'check', variant: 'primary', appearance: 'solid', onclick: go(true) }), btn(t('prop_no'), { size: 'sm', icon: 'x', appearance: 'outline', onclick: go(false) })) : null);
}
/** The rules in words: deleting and editing allowed or not; in a group, whether receipts and «is writing» are for all. */
export function rulesDesc(v = {}, group = 'rcpt' in v) {
  const parts = [t(v.noDel ? 'rules_del_off' : 'rules_del_on'), t(v.noEdit ? 'rules_edit_off' : 'rules_edit_on')];
  if (group) parts.push(t(v.rcpt ? 'rules_rcpt_on' : 'rules_rcpt_off'), t(v.typ ? 'rules_typ_on' : 'rules_typ_off'));
  return parts.join('; ');
}
const modPermsText = (p = {}) => [p.del ? t('perm_del') : null, p.edit ? t('perm_edit') : null].filter(Boolean).join(', ') || t('perm_none');
/** What the roles of a group can do (by an «i» in Members). */
export function rolesLegend() {
  const one = (r) => h('div.tklrow', h('span.tklpic', h('span.rbadge.r-' + r, t('role_' + r))), h('span', h('small', t('rolel_' + r))));
  return h('sav-info-tip.roleslegend', { heading: t('rolel_title'), placement: 'left', size: 'sm', style: '--width: 24rem' }, h('div.tkl', one('owner'), one('admin'), one('mod'), one('user'), h('p.tklnote', t('rolel_rules'))));
}
/** A line about the rules of a chat: what is on and off now. */
function rulesText(m, mine, by) {
  const what = rulesDesc(m.val);
  if (m.k === 'ruleprop') return t(mine ? 'sys_prop_me' : 'sys_prop', { by, what });
  if (m.k === 'ruleno') {
    const when = m.until ? new Date(m.until).toLocaleString(getLang() === 'it' ? 'it-IT' : 'en-GB', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : '';
    const base = t(mine ? 'sys_propno_me' : 'sys_propno', { by });
    if (!when) return base;
    return base.replace(/[.!]?$/, '.') + ' ' + (m.who === S.me?.id ? t('prop_again_me', { when }) : t('prop_again', { who: nameOf(m.who), when }));
  }
  return t(m.agreed ? 'sys_rules_agreed' : mine ? 'sys_rules_me' : 'sys_rules', { by, what });
}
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
    case 'hi': return mine ? t('sys_hi_me', { who }) : t('sys_hi', { by });
    case 'rules': case 'ruleprop': case 'ruleno': return rulesText(m, mine, by);
    case 'owner': return m.auto ? t(m.who === S.me?.id ? 'sys_owner_auto_me' : 'sys_owner_auto', { who }) : t(m.who === S.me?.id ? 'sys_owner_you' : mine ? 'sys_owner_me' : 'sys_owner', { by, who });
    case 'role': return t(m.who === S.me?.id ? 'sys_role_you' : mine ? 'sys_role_me' : 'sys_role', { by, who, role: t('role_' + m.val).toLowerCase() }) + (m.val === 'mod' && m.perms ? ' (' + modPermsText(m.perms) + ')' : '');
    case 'timer': return m.val ? t(k('sys_timer_on'), { by, time: TIMER_LABEL(m.val) }) : t(k('sys_timer_off'), { by });
    default: return '';
  }
}

// ------------------------------------------------------------------ text

const URL_RE = /\b((?:https?:\/\/|www\.)[^\s<>"']+[^\s<>"'.,;:!?)\]])/gi;
/** The words of a message, with its links (only http and https) when the settings say so. */
export function richText(s) {
  // the format of the words (format.js): bold, italic, underline, overline, strikethrough, spoiler, code, quotes, links with words
  return hasMarks(s) ? drawFormat(s, { text: linkText, spoiler: spoilerNode }) : linkText(s);
}
/** Words covered as a spoiler (strongly blurred) until pressed; pressed again they are covered back. */
function spoilerNode(kids) {
  const sp = h('span.spoiler', { role: 'button', tabindex: 0, 'aria-label': t('spoiler_show'), 'aria-expanded': 'false', title: t('spoiler_show') }, ...kids);
  const flip = (e) => { if (e.target.closest('a') && sp.classList.contains('shown')) return; e.preventDefault(); e.stopPropagation(); const on = sp.classList.toggle('shown'); sp.setAttribute('aria-expanded', String(on)); sp.setAttribute('aria-label', t(on ? 'spoiler_hide' : 'spoiler_show')); sp.title = t(on ? 'spoiler_hide' : 'spoiler_show'); };
  sp.addEventListener('click', flip);
  sp.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') flip(e); });
  return sp;
}
function linkText(s) {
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
const APP = document.documentElement.dataset.installed; // the installed app has no tabs
// On iPhone and iPad the keyboard goes over the page instead of making it shorter: while it is open the chat takes the height that is
// left (app.css), so its title stays at the top and the box over the keys
if (APP === 'ios' && window.visualViewport) {
  const fit = () => {
    const root = document.documentElement, keys = root.hasAttribute('data-keyboard') && document.querySelector('.writer');
    root.style.setProperty('--left-h', keys ? visualViewport.height + 'px' : '100dvh');
    if (keys) scrollTo(0, 0);
  };
  visualViewport.addEventListener('resize', () => requestAnimationFrame(fit));
  new MutationObserver(fit).observe(document.documentElement, { attributes: true, attributeFilter: ['data-keyboard'] });
}
const revealed = new Set(); // the spoiler pictures pressed (mid), while the page stays

export async function chatsScreen(root, place, openUid) {
  const archived = place === 'archived', bin = place === 'trash';
  const c = openUid ? S.convs.get(openUid) : null;
  if (openUid && !c && isOpen()) { go(archived ? '#/archived' : '#/'); return null; }
  // a chat in the trash does not open: the trash does, and offers to restore it
  if (c?.trashed && isOpen()) { S.askRestore = c.uid; go('#/trash'); return null; }
  if (c && isOpen()) return chatScreen(root, c, archived);
  S.open = null;
  current = null;
  const { main } = frame(root, bin ? 'trash' : archived ? 'archived' : 'chats');
  const draw = () => put(main, bin ? trashList() : homeList(archived));
  draw();
  document.title = t(bin ? 'trash' : archived ? 'nav_archived' : 'nav_chats') + ' – SavChats';
  if (bin && S.askRestore) { const w = S.convs.get(S.askRestore); S.askRestore = null; if (w?.trashed) setTimeout(() => askRestore(w), 60); }
  titleCount();
  let raf = 0;
  const onChange = (e) => {
    if (!main.isConnected) return;
    if (['msgs', 'convs', 'unread', 'typing', 'contacts', 'prefs', 'all', 'presence'].includes(e.detail)) { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); }
    if (e.detail === 'vault') go(location.hash);
  };
  addEventListener('ch-change', onChange);
  addEventListener('ch-search', draw);
  addEventListener('ch-lock', draw);
  return () => { removeEventListener('ch-change', onChange); removeEventListener('ch-search', draw); removeEventListener('ch-lock', draw); };
}

/** The page of the home: Chats or Archived, as «My documents» in SavDocuments. */
function homeList(archived) {
  // on the right of the title, as in the homes of the other apps: «Open a file» (a .savcha: a chat or the archive brought back);
  // a new chat or group is in the big «New» of the side, as everything new in the suite
  const top = head(t(archived ? 'nav_archived' : 'nav_chats'), btn(t('open_file'), { size: 'sm', icon: 'file-up', appearance: 'outline', variant: 'neutral', onclick: () => openFile() }));
  if (!isOpen()) return [top, lockedPane()];
  const { list, q } = chatsOf(archived);
  if (!list.length) return [top, h('div.hempty', q ? empty('search', t('no_results'), '') : archived ? empty('archive', t('no_archived'), t('no_archived_t'))
    : empty('message-circle', t('no_chats'), t('no_chats_t'), h('div.prow.center', btn(t('add_contact'), { icon: 'user-plus', variant: 'primary', appearance: 'solid', onclick: async () => (await import('./contacts.js')).addContactDialog() }), btn(t('my_id'), { icon: 'qr-code', appearance: 'outline', variant: 'neutral', onclick: async () => (await import('./contacts.js')).myProfile() }))))];
  return [top, h('div.clist.hlist', { role: 'list', 'aria-label': t(archived ? 'nav_archived' : 'nav_chats') }, list.map((c) => chatRow(c)))];
}

// ------------------------------------------------------------------ the trash

/** The page of the Trash, as in SavSchedules: the chats and the contacts moved there, Empty the trash on the right of the title. */
function trashList() {
  const { convs, contacts } = trashed(), n = convs.length + contacts.length;
  const top = head(t('trash'), isOpen() && n ? btn(t('empty_trash'), { size: 'sm', icon: 'trash-2', variant: 'danger', appearance: 'outline', onclick: () => emptyTrash() }) : null);
  if (!isOpen()) return [top, lockedPane()];
  const q = (S.homeQ || '').trim().toLowerCase();
  const cs = convs.filter((c) => !q || convName(c).toLowerCase().includes(q)), ks = contacts.filter((k) => !q || nameOf(k.id).toLowerCase().includes(q) || k.id.toLowerCase().includes(q.replace(/\s/g, '')));
  if (!cs.length && !ks.length) return [top, h('div.hempty', q && n ? empty('search', t('no_results'), '') : empty('trash', t('trash_empty'), t('trash_t')))];
  const left = (x) => { const d = Math.max(1, Math.ceil((x.trashed + TRASH_DAYS * 86400000 - Date.now()) / 86400000)); return d === 1 ? t('trash_left_1') : t('trash_left', { n: d }); };
  const row = (pic, name, sub, x, ask, menu) => { const r = h('a.crow.binrow', { href: '#/trash', role: 'listitem', onclick: (e) => { e.preventDefault(); ask(); } }, pic, h('div.cmid', h('div.ctop', h('b.cname', name), h('span.spacer'), h('time', left(x))), h('div.cbot', h('span.prev', sub)))); r.soMenu = menu; return r; };
  const chatRows = cs.map((c) => row(avatar(c, 46), convName(c), c.type === 'g' ? t('group_n', { n: (c.members || []).length }) : fmtId(c.peer), c, () => askRestore(c), () => binMenu(c)));
  const contactRows = ks.map((k) => row(face(nameOf(k.id), hue(k.id), 46, photoOf(k.id)), nameOf(k.id), fmtId(k.id), k, () => askRestoreContact(k), () => binContactMenu(k)));
  const group = (title, rows) => (rows.length ? [cs.length && ks.length ? h('h2.binsub', title) : null, h('div.clist.hlist', { role: 'list', 'aria-label': title }, rows)] : null);
  return [top, h('p.muted.tnote', t('trash_t'), ' ', t('trash_back_note')), group(t('nav_chats'), chatRows), group(t('nav_contacts'), contactRows)];
}
/** A chat in the trash: Restore, Delete forever (its right click, the menu of its row). */
const binMenu = (c) => [['rotate-ccw', t('restore'), () => restoreChat(c)], '-', ['trash-2', t('delete_forever'), () => deleteForever(c), { danger: true }]];
const binContactMenu = (k) => [['rotate-ccw', t('restore'), () => { restoreContact(k.id); toast(t('restored'), 'success'); }], '-', ['trash-2', t('delete_forever'), () => deleteContactForever(k), { danger: true }]];
async function restoreChat(c, open = false) {
  await restoreConv(c);
  toast(t('restored'), 'success');
  if (open) go('#/' + (c.archived ? 'archived/' : 'c/') + c.uid);
}
/** A press on a chat in the trash: restore it (and open it)? */
async function askRestore(c) { if (await confirm(t('restore_chat_q'), t('restore_chat_t'), t('restore'), false)) await restoreChat(c, true); }
async function askRestoreContact(k) { if (await confirm(t('restore_contact_q'), t('restore_contact_t'), t('restore'), false)) { await restoreContact(k.id); toast(t('restored'), 'success'); } }
async function deleteForever(c) {
  if (!(await confirm(t('delete_forever'), t(c.type === 'g' && !c.left ? 'forever_group_t' : 'forever_chat_t'), t('delete_forever')))) return;
  await deleteConvForever(c);
  toast(t('deleted_forever'), 'neutral');
}
async function deleteContactForever(k) {
  if (!(await confirm(t('delete_forever'), t('forever_contact_t'), t('delete_forever')))) return;
  await dropContact(k.id);
  toast(t('deleted_forever'), 'neutral');
}
async function emptyTrash() {
  const { convs, contacts } = trashed(), n = convs.length + contacts.length;
  if (!n || !(await confirm(t('empty_trash'), t('empty_trash_t', { n }), t('empty_trash')))) return;
  for (const c of convs) await deleteConvForever(c).catch(fail);
  for (const k of contacts) await dropContact(k.id).catch(fail);
  tell('all');
  toast(t('trash_emptied'), 'neutral');
}

/** Open a file: a .savcha (a chat or the whole archive exported) is brought back, as in Settings › Your data. */
export const openFile = async () => { if (!isOpen() && !(await unlock())) return; (await import('./backup.js')).importDialog().catch(fail); };

/** The chats of a place, pinned first then the newest, filtered by the search. */
function chatsOf(archived, term = S.homeQ) {
  const q = (term || '').trim().toLowerCase();
  const all = [...S.convs.values()].filter((c) => (c.rev || S.last.get(c.uid)) && !c.trashed && !!c.archived === archived);
  const match = (c) => !q || convName(c).toLowerCase().includes(q) || (c.type === 'd' && c.peer.toLowerCase().includes(q.replace(/\s/g, ''))) || preview(S.last.get(c.uid)).toLowerCase().includes(q);
  return { q, list: all.filter(match).sort((a, b) => (!!b.pinned - !!a.pinned) || ((S.last.get(b.uid)?.at || b.created || 0) - (S.last.get(a.uid)?.at || a.created || 0))) };
}

// ------------------------------------------------------------------ a chat open: the screen of an editor

const LEFT_KEY = 'savchats-left';
const leftPref = () => { try { const v = localStorage.getItem(LEFT_KEY); return v === null ? innerWidth > 1100 : v === '1'; } catch { return innerWidth > 1100; } };
/** The panels of the rail, in this order (Members only in a group). */
const tabsOf = (c) => [['info', 'info'], ...(c.type === 'g' ? [['members', 'users']] : []), ['media', 'images'], ['find', 'search'], ['look', 'palette']];
let lastTab = '';

async function chatScreen(root, c, archived) {
  S.open = c.uid;
  current = c.uid;
  const home = archived ? '#/archived' : '#/';
  const left = h('aside.eleft'), center = h('section.ecenter.cview'), panel = h('aside.epanel'), rail = h('sav-bottom-nav.rail', { label: t('panels') });
  const who = h('div.vtop');
  const leftBtn = iconBtn('panel-left', t('chat_list'), () => toggleLeft(), { class: 'lefttog' });
  // phones: the arrow of SavMail's message on a phone (its icon only, no «Back to…» words): back to the list it came from,
  // through the history when it came from there (the list as it was), else to it
  const homeA = mobile() || APP ? iconBtn('arrow-left', t(archived ? 'nav_archived' : 'nav_chats'), () => { if (S.from === home || (!archived && S.from === '#')) history.back(); else go(home); }) : h('a.ehome', { href: home, title: t(archived ? 'nav_archived' : 'nav_chats'), 'aria-label': t(archived ? 'nav_archived' : 'nav_chats') }, h('img', { src: 'icons/favicon.svg', width: 30, height: 30, alt: '' }));
  const top = h('header.etop', homeA, mobile() ? null : leftBtn, who, userMenu());
  const screen = h('div.writer.chwriter', top, h('div.emain', left, center, panel, rail));
  put(root, screen);
  document.title = convName(c) + ' – SavChats';

  // ---- the chats, on the left (as the outline of SavDocuments): closed and opened again, remembered in this browser
  let leftOn = !mobile() && leftPref(), term = '';
  const find = h('sav-input', { type: 'search', size: 'sm', placeholder: t('search_ph'), clearable: true, pill: true, 'aria-label': t('search') }, icon('search', { slot: 'prefix' }));
  find.addEventListener('input', () => { term = String(find.value || ''); drawLeft(); });
  find.addEventListener('sav-clear', () => { term = ''; drawLeft(); });
  const lbox = h('div.clist.llist', { role: 'list' });
  const toggleLeft = () => { leftOn = !leftOn; try { localStorage.setItem(LEFT_KEY, leftOn ? '1' : '0'); } catch {} drawLeft(); };
  function drawLeft() {
    screen.classList.toggle('left-open', leftOn);
    leftBtn.on(leftOn); // lit while the panel is open, as in the other apps
    if (!leftOn) return;
    if (!left.firstChild) put(left, h('div.phead', h('h2', t(archived ? 'nav_archived' : 'nav_chats')), h('span.spacer'), iconBtn('message-circle-plus', t('new_chat'), async () => (await import('./contacts.js')).newChatDialog(), { kbd: 'Alt+N' }), iconBtn('panel-left-close', t('close'), () => toggleLeft())), h('div.lfind', find), lbox);
    const { list } = chatsOf(archived, term);
    put(lbox, list.length ? list.map((x) => chatRow(x)) : h('p.muted.small.lnone', t(term ? 'no_results' : 'no_chats')));
  }
  drawLeft();

  // ---- the panels on the right, chosen on the rail (as Elements, Format… in SavDocuments)
  let tab = !mobile() && tabsOf(c).some(([k]) => k === lastTab) ? lastTab : '';
  const ctx = {};
  function drawRail() {
    // the rail as in the other apps (Details, Members, Media, Find, Look): short words; the panel keeps its full title
    put(rail, tabsOf(c).map(([k, ic]) => h('sav-bottom-nav-item', { label: t(k === 'media' ? 'rail_media' : 'tab_' + k), icon: ic, value: k, current: tab === k || null })));
  }
  rail.addEventListener('sav-select', (e) => { e.stopPropagation(); setTab(e.detail.value); });
  function setTab(name, force) {
    tab = tab === name && !force ? '' : name;
    lastTab = tab;
    screen.classList.toggle('has-panel', !!tab);
    drawRail();
    drawPanel();
  }
  ctx.setTab = setTab;
  backCloses(screen, 'has-panel', () => { if (tab) setTab(tab); });
  function drawPanel() {
    if (!tab) return put(panel);
    const body = h('div.pbody');
    put(panel, h('div.phead', mobile() ? iconBtn('arrow-left', t('back'), () => setTab(tab)) : null, h('h2', t('tab_' + tab)), h('span.spacer'), mobile() ? null : iconBtn('x', t('close'), () => setTab(tab))), body);
    put(body, panelBody(c, tab, ctx, drawPanel));
  }
  drawRail();
  drawPanel();
  screen.classList.toggle('has-panel', !!tab);

  const conv = await convView(center, c, { head: who, ctx });

  // ---- the search of the chat (⌘F / Ctrl+F): its panel Search, as the find of an editor; the field already there keeps it
  const findField = () => panel.querySelector('sav-input[type="search"]');
  const findInChat = () => {
    if (tab === 'find' && findField()) { findField().focus(); findField().select?.(); return; }
    setTab('find', true);
    setTimeout(() => findField()?.focus?.(), 80);
  };
  const MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  // before the search of the screen of SavOffice (SavOffice.find, the last listener of the window), which would take the
  // field of the chats on the left; with ⇧ or ⌥, or with a window open, the keys are not these
  const onKey = (e) => {
    if (e.defaultPrevented || e.altKey || e.shiftKey || !(MAC ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey) || e.key.toLowerCase() !== 'f') return;
    if (!screen.isConnected || document.querySelector('sav-dialog[open], sav-drawer[open]')) return;
    // already in it: the browser's own find (and not the search of the screen of SavOffice, which would move to the chats)
    if (tab === 'find' && findField()?.contains(document.activeElement)) { e.stopImmediatePropagation(); return; }
    e.preventDefault();
    findInChat();
  };
  addEventListener('keydown', onKey);

  // ---- the search of actions (⌘J / Ctrl+J): what this chat can do (its panels and its menu), the chats, making a new one
  const findChats = () => { if (!leftOn) toggleLeft(); setTimeout(() => { find.focus(); find.select?.(); }, 30); };
  let told = '';
  const reg = () => {
    if (!screen.isConnected) return;
    // only when something they show has changed: the search of actions, open, would be filled again under the fingers
    const shown = [c.pinned, c.muted, c.archived, c.left, c.rev, !!S.unread.get(c.uid), convName(c)].map(String).join('|');
    if (shown === told) return;
    told = shown;
    const panels = tabsOf(c).map(([k, ic]) => (k === 'find' ? [ic, t('find_chat'), findInChat, 'Mod+F', t('find_chat_t')] : [ic, t(k === 'info' ? 'chat_info' : 'tab_' + k), () => setTab(k, true)]));
    commands([convName(c), [...panels, ctx.attach && !c.left ? ['paperclip', t('attach'), ctx.attach] : null, ctx.write && !c.left ? ['message-square-text', t('write'), ctx.write] : null, ctx.editLast && !c.left ? ['pencil', t('k_edit_last'), ctx.editLast, '↑'] : null, ...chatMenu(c).filter(Array.isArray).map(([ic, label, run]) => [ic, label, run])]],
      [t(archived ? 'nav_archived' : 'nav_chats'), [mobile() ? null : ['search', t('search_ph'), findChats], mobile() ? null : ['panel-left', t('chat_list'), toggleLeft], vaultCommand()]],
      newCommands(), chatCommands());
  };
  reg();
  let raf = 0;
  const onChange = (e) => {
    if (!screen.isConnected) return;
    const d = e.detail;
    if (['convs', 'unread', 'all'].includes(d)) reg();
    if (['msgs', 'convs', 'unread', 'typing', 'contacts', 'prefs', 'all', 'presence'].includes(d)) { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { if (leftOn) drawLeft(); titleCount(); }); }
    if (['convs', 'contacts', 'all'].includes(d) && tab && tab !== 'find') drawPanel();
    if (d === 'msgs' && tab === 'media') drawPanel();
    if (d === 'vault') go(location.hash);
  };
  const onLock = () => go(location.hash);
  addEventListener('ch-change', onChange);
  addEventListener('ch-lock', onLock);
  titleCount();
  return async () => {
    removeEventListener('ch-change', onChange); removeEventListener('ch-lock', onLock); removeEventListener('keydown', onKey);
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

/** What the ones writing are doing, when they all do the same: '' (writing), 'rec', 'vrec', 'pick', 'send…' (sync.js ACTS). */
const sameAct = (c, who) => { const k = actOf(c, who[0]); return who.every((id) => actOf(c, id) === k) ? k : ''; };
/** "is writing…", or what they are all doing: "is recording a voice message…", "is sending photos…"… */
function typingText(c, who, names) {
  const k = who.length ? sameAct(c, who) : '';
  if (!k) return c.type === 'g' ? t('typing_who', { who: names }) : t('typing');
  if (k === 'rec') return c.type === 'g' ? t('rec_who', { who: names }) : t('recording');
  return c.type === 'g' ? names + ' ' + t('act_' + k) : t('act_' + k);
}
/** The icon before the moving dots: what is being done. */
const ACT_ICON = { rec: 'mic', vrec: 'video', pick: 'images', sendimg: 'upload', sendvid: 'upload', sendmedia: 'upload', sendvoice: 'upload', sendvmsg: 'upload', sendaud: 'upload', sendfile: 'upload' };

function chatRow(c) {
  const m = S.last.get(c.uid), n = S.unread.get(c.uid) || 0, who = typers(c);
  const k = c.type === 'd' ? contact(c.peer) : null;
  let line;
  if (who.length && pref('showTyping')) line = h('span.typing', typingText(c, who, nameOf(who[0])));
  // a draft left in a chat that is not the one open: said before the last message, as the mail apps do
  else if (c.draft && c.uid !== current && String(c.draft).trim()) line = h('span.prev', h('b.cdraft', t('draft') + ': '), h('span.ptxt', String(c.draft).replace(/\s+/g, ' ')));
  else if (m) line = h('span.prev', m.me && m.t !== 'sys' && !m.del ? ticks(m, c) : null, c.type === 'g' && m.from && m.t !== 'sys' ? h('b', nameOf(m.from) + ': ') : m.me && c.type === 'g' && m.t !== 'sys' ? h('b', t('you') + ': ') : null, h('span.ptxt', pref('preview') ? [kindIcon(kindOf(m)), preview(m)] : (m.t === 'sys' ? preview(m) : t('msg_hidden'))));
  else line = h('span.prev.muted', c.type === 'g' ? t('group_n', { n: (c.members || []).length }) : fmtId(c.peer));
  const ps = c.type === 'd' ? presenceOf(c.peer) : null;
  const row = h('a.crow', { href: '#/' + (c.archived ? 'archived/' : 'c/') + c.uid, role: 'listitem', class: (c.uid === current ? 'on ' : '') + (n ? 'unread' : ''), 'data-uid': c.uid },
    h('span.cav', avatar(c, 46), ps === 'on' || ps === 'busy' ? h('i.cpres.p-' + ps, { title: t('pres_' + ps), 'aria-label': t('pres_' + ps), role: 'img' }) : null),
    h('div.cmid', h('div.ctop', h('b.cname', convName(c)), k?.level === 3 ? icon('badge-check', { class: 'vok', title: t('level_3') }) : null, c.timer ? icon('timer', { class: 'muted', title: TIMER_LABEL(c.timer) }) : null, h('span.spacer'), m ? h('time', fmtWhen(m.at)) : null),
      h('div.cbot', line, h('span.spacer'), c.muted ? icon('bell-off', { class: 'muted' }) : null, c.pinned ? icon('pin', { class: 'muted' }) : null, n ? h('sav-badge', { variant: c.muted ? 'neutral' : 'primary', pill: true, size: 'sm' }, n > 99 ? '99+' : String(n)) : null)));
  // its right click (a long press on phones) and «For the selection» in the search of actions (⌘J): SavOffice.context, as the
  // rows of the other apps
  row.soMenu = () => rowMenu(c);
  return row;
}
/** The right click on a chat of a list: Open and Open in a new tab first, as on the rows of the other apps, then its menu. */
function rowMenu(c) {
  const to = '#/' + (c.archived ? 'archived/' : 'c/') + c.uid;
  return [['folder-open', t('open'), () => go(to)], APP ? null : ['app-window', t('new_tab'), () => window.open(location.pathname + to, '_blank', 'noopener')], '-', ...chatMenu(c)];
}
/** What can be done with a chat (right click on the list, the menu of the chat). */
export function chatMenu(c) {
  if (c.trashed) return binMenu(c);
  return [
    [c.pinned ? 'pin-off' : 'pin', t(c.pinned ? 'unpin' : 'pin'), () => { c.pinned = !c.pinned; putConv(c); }],
    [c.muted ? 'bell' : 'bell-off', t(c.muted ? 'unmute' : 'mute'), () => { c.muted = !c.muted; putConv(c); tell('unread'); }],
    [c.archived ? 'archive-arrow-up' : 'archive', t(c.archived ? 'unarchive' : 'archive'), () => { c.archived = !c.archived; putConv(c); if (S.open === c.uid) go(c.archived ? '#/archived/' + c.uid : '#/c/' + c.uid); }],
    S.unread.get(c.uid) ? ['check-check', t('mark_read'), () => import('./data.js').then((d) => d.markRead(c))] : null,
    c.rev ? ['file-down', t('export_chat'), () => import('./backup.js').then((b) => b.exportDialog(c))] : null,
    '-',
    ['eraser', t('clear_chat'), () => clearChat(c)],
    ['trash', t('to_trash'), () => trashChat(c), { danger: true }],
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
/** Move to the trash: no question, Undo in the message (a group is left only when it is deleted for good). */
async function trashChat(c) {
  const was = S.open === c.uid;
  await trashConv(c);
  const undo = btn(t('undo'), { size: 'sm', appearance: 'ghost', onclick: () => restoreChat(c, was) });
  toast(t('chat_trashed'), 'neutral', { action: undo });
  if (was) go(c.archived ? '#/archived' : '#/');
}

// ------------------------------------------------------------------ a chat open

/** The messages of a chat and the box to write, in pane; o.head: the bar on top, where the chat says who it is. */
async function convView(pane, c, o = {}) {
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
  const header = o.head || h('div.vhead'), info = () => o.ctx?.setTab?.('info', true);
  const scroller = h('div.vmsgs', { role: 'log', 'aria-live': 'polite' });
  const inner = h('div.vinner');
  scroller.append(inner);
  const banner = h('div.vbanner');
  const composer = h('div.vcomp');
  put(pane, ...(o.head ? [] : [header]), banner, scroller, composer);
  let replyTo = null, editing = null, box;
  put(inner, skeleton('rows', { head: false, n: 6 })); // the messages' shape while they arrive (drawMsgs replaces it)
  try { box = await loadMsgs(c.uid); } catch (e) { put(inner, empty('cloud-off', t('err_server'), '')); fail(e); return () => {}; }
  await sweep(c).catch(() => {});

  // ---------------------------------------------------------------- header
  const drawHead = () => {
    const who = typers(c), k = c.type === 'd' ? contact(c.peer) : null;
    const sub = who.length && pref('showTyping') ? h('small.typing', typingText(c, who, who.map(nameOf).join(', ')))
      : c.type === 'g' ? h('small', c.left ? t('group_left') : (c.members || []).map(nameOf).join(', '))
        : h('small', levelDots(k?.level || 1), ' ', fmtId(c.peer), presenceOf(c.peer) ? [' · ', presDot(c.peer)] : null, c.timer ? [' · ', icon('timer'), ' ', TIMER_LABEL(c.timer)] : null);
    put(header,
      h('button.vwho', { type: 'button', onclick: info, title: t('chat_info') }, avatar(c, 36), h('span.vname', h('b', convName(c)), sub)),
      h('span.spacer'),
      APP && mobile() ? null : iconBtn('paperclip', t('attach'), () => pickFiles()), // on a phone the + beside the box does it
      mobile() ? iconBtn('info', t('chat_info'), info) : null, // on phones the rail is not there
      drop(h('sav-button', { icon: 'ellipsis-vertical', label: t('more'), appearance: 'ghost', variant: 'neutral', square: true, size: 'sm' }), () => [
        // on phones the rail is not there: its panels are here
        ...(mobile() && o.ctx?.setTab ? [...tabsOf(c).filter(([k]) => k !== 'info').map(([k, ic]) => [ic, t('tab_' + k), () => o.ctx.setTab(k, true)]), '-'] : []),
        // its menu, with the keys of the app before deleting (as Keyboard shortcuts in the ⋮ menu of the editors of the suite)
        ...((l) => { const cut = l.lastIndexOf('-'); return [...l.slice(0, cut), document.documentElement.dataset.installed ? null : ['keyboard', t('shortcuts'), () => showShortcuts()], ...l.slice(cut)]; })(chatMenu(c))], { placement: 'bottom-end' }));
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
  // kept at the bottom while it is there: a photo, a video, a card that takes its height after it is drawn (it loads)
  // makes the chat taller, and the last message would go out of sight; the person scrolling up lets it go
  let pinned = true;
  // let go only when the chat moves up (the person scrolling): a message drawn, a photo loaded, the dots of «writing» going
  // change the height under the view, not where it is
  let lastTop = 0;
  scroller.addEventListener('scroll', () => { const top = scroller.scrollTop; if (nearBottom()) pinned = true; else if (top < lastTop - 2) pinned = false; lastTop = top; }, { passive: true });
  // (the view itself too: the keyboard makes it shorter)
  if ('ResizeObserver' in window) { const ro = new ResizeObserver(() => { if (pinned && scroller.isConnected) scroller.scrollTop = scroller.scrollHeight; }); ro.observe(inner); ro.observe(scroller); }
  let firstUnread = Math.max(0, S.unread.get(c.uid) || 0);
  // who is writing: a bubble with three dots moving, at the bottom of the chat (Settings › Privacy › Show who is writing)
  const typeBox = h('div.vtyping', { 'aria-live': 'polite' });
  let typeSig = '';
  const drawTyping = () => {
    const who = pref('showTyping') && !c.left ? typers(c) : [];
    const was = !typeBox.hidden;
    const stick = nearBottom();
    typeBox.hidden = !who.length;
    if (!who.length) { typeBox.replaceChildren(); typeSig = ''; return; }
    const id = who[0], group = c.type === 'g', said = typingText(c, who, who.map(nameOf).join(', '));
    const rec = sameAct(c, who); // something else than writing: its icon before the dots
    // drawn again only when who is writing changes: the bubble pops in once, its dots keep moving
    const sig = [who.join(), rec, said, gen].join('|');
    if (was && sig === typeSig && typeBox.firstChild) return;
    typeSig = sig;
    put(typeBox, h('div.msg.them.first.last.typingb', { title: said },
      group && pref('avatars') ? face(nameOf(id), hue(id), 30, photoOf(id)) : null,
      h('div.bcol', h('div.bub.dots', { role: 'img', 'aria-label': said },
        group && pref('names') ? h('div.bname', { style: `--h:${hue(id)}` }, who.length > 1 ? who.map(nameOf).join(', ') : nameOf(id)) : null,
        h('span.tdots', rec ? icon(ACT_ICON[rec] || 'mic', { class: 'tmic' }) : null, h('i'), h('i'), h('i'))))));
    if (!was && stick) scroller.scrollTop = scroller.scrollHeight;
  };
  /*
   * The messages are drawn again on every change (a receipt, a reaction, a new message), but a bubble whose content did not
   * change is kept as it is (cache: key -> {sig, el}) and only what changed is put in its place: a video or a voice message
   * that is playing goes on, a selected text stays selected, nothing flickers. A message that was not there before comes in
   * with a short animation (not the ones on the first drawing, nor older ones loaded above).
   */
  let gen = 0, cache = new Map(), drawnOnce = false, newestAt = 0, firstUid = '';
  const seen = new Set();
  const msgSig = (m, o) => JSON.stringify([m.text, m.del, m.edited, m.st, stateOf(m, c), m.re, m.delBy, m.editedBy, m.votes, m.poll, m.loc, m.reply?.mid, m.exp, m.missing,
    m.file?.fuid, (m.album || []).map((f) => f.fuid), m.hist?.length, o.first, o.last, m.so ? Object.keys(m.so).length : 0, m.from ? nameOf(m.from) : '', m.k === 'ruleprop' && c.ruleProp?.pid === m.pid ? c.ruleProp.ok : null, gen]);
  /** The children of a box made the same as kids, moving or touching only the nodes that differ. */
  const sync = (parent, kids) => {
    let cur = parent.firstChild;
    for (const k of kids) {
      if (k === cur) { cur = cur.nextSibling; continue; }
      parent.insertBefore(k, cur);
    }
    while (cur) { const n = cur.nextSibling; cur.remove(); cur = n; }
  };
  const drawMsgs = (stick) => {
    const keep = !stick && !nearBottom(), from = scroller.scrollHeight - scroller.scrollTop, top = scroller.scrollTop;
    const list = box.list.filter((m) => !m.exp || m.exp > now());
    // older messages put on top keep the view where it was from the bottom; anything else (a message at the bottom, a change)
    // keeps it where it was from the top, so who reads higher up is not moved
    const older = !!firstUid && list[0]?.uid !== firstUid && list.some((m) => m.uid === firstUid);
    firstUid = list[0]?.uid || '';
    const next = new Map();
    const reuse = (key, sig, make) => { const x = cache.get(key); const el = x && x.sig === sig ? x.el : make(); next.set(key, { sig, el }); return el; };
    const kids = [];
    if (box.more) kids.push(reuse('more', String(gen), () => h('div.vmore', btn(t('older'), { size: 'sm', appearance: 'outline', onclick: async () => { box = await loadMsgs(c.uid, true); drawMsgs(false); } }))));
    if (!list.length) kids.push(reuse('first', String(gen), () => h('div.vfirst', icon('lock-keyhole'), h('p', t('e2e_note')))));
    let day = '', prev = null;
    const unreadAt = firstUnread ? list.length - firstUnread : -1;
    list.forEach((m, i) => {
      const d = new Date(m.at).toDateString();
      if (pref('dateSep') && d !== day) { kids.push(reuse('day:' + d, String(gen), () => h('div.vday', h('span', fmtDay(m.at))))); prev = null; }
      day = d;
      if (i === unreadAt && unreadAt > 0) kids.push(reuse('unread', String(gen), () => h('div.vunread', h('span', t('unread_here')))));
      const nx = list[i + 1];
      const same = (a, b) => a && b && a.t !== 'sys' && b.t !== 'sys' && !!a.me === !!b.me && a.from === b.from && Math.abs(a.at - b.at) < 300000 && new Date(a.at).toDateString() === new Date(b.at).toDateString();
      const o = { first: !same(prev, m), last: !same(m, nx) };
      const was = cache.has('m:' + m.uid);
      const el = reuse('m:' + m.uid, msgSig(m, o), () => bubble(c, m, o));
      // new since the last drawing, and newer than what was there (not an older page loaded above): it comes in
      if (drawnOnce && !was && !seen.has(m.uid) && (m.at || 0) >= newestAt) el.classList.add('fresh');
      seen.add(m.uid);
      kids.push(el);
      prev = m;
    });
    kids.push(typeBox);
    sync(inner, kids);
    cache = next;
    drawnOnce = true;
    newestAt = Math.max(newestAt, ...list.map((m) => m.at || 0));
    drawTyping();
    if (stick || !keep) scroller.scrollTop = scroller.scrollHeight;
    else scroller.scrollTop = older ? scroller.scrollHeight - from : top;
  };
  drawMsgs(true);
  // opened: at the first message not read yet (the line «Unread messages» near the top), or all the way down when every
  // message was read; again a moment later, as long as the person did not move it (photos take their height)
  let placedAt = -1;
  const place = () => {
    if (placedAt >= 0 && Math.abs(scroller.scrollTop - placedAt) > 2) return; // moved by the person meanwhile
    const u = firstUnread ? inner.querySelector('.vunread') : null;
    if (u) scroller.scrollTop += u.getBoundingClientRect().top - scroller.getBoundingClientRect().top - 12;
    else scroller.scrollTop = scroller.scrollHeight;
    pinned = !u || nearBottom();
    placedAt = scroller.scrollTop;
  };
  requestAnimationFrame(place);
  setTimeout(place, 450);
  setTimeout(place, 1200);
  readNow(c).catch(() => {});
  // «Unread messages» goes by itself a few seconds after the chat was seen (fading), not only at the next message
  let unreadT = 0;
  const dropUnread = () => {
    if (!firstUnread || unreadT || document.hidden) return;
    unreadT = setTimeout(() => {
      firstUnread = 0;
      const el = inner.querySelector('.vunread');
      if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) { drawMsgs(); return; }
      el.style.height = el.offsetHeight + 'px';
      requestAnimationFrame(() => { el.classList.add('going'); setTimeout(() => drawMsgs(), 420); });
    }, 5000);
  };
  dropUnread();

  function bubble(c, m, o) {
    if (m.t === 'sys' && m.k === 'ruleprop' && c.ruleProp?.pid === m.pid) return h('div.vsys.vprop', { 'data-mid': m.mid }, proposalBox(c, () => drawMsgs()), h('small.muted', fmtTime(m.at)));
    if (m.t === 'sys') return h('div.vsys', { 'data-mid': m.mid }, h('span', sysText(m), ' · ', fmtTime(m.at)));
    const mine = !!m.me;
    const el = h('div.msg', { class: (mine ? 'me ' : 'them ') + (o.first ? 'first ' : '') + (o.last ? 'last ' : '') + (m.del ? 'del ' : ''), 'data-mid': m.mid });
    // a spoiler of somebody else opened: «Spoiler opened» goes to who sent it (before the spoiler handles the press)
    if (!mine && !m.del) el.addEventListener('click', (e) => { if (e.target.closest?.('.spoiler:not(.shown), .spoilcover')) markSpoiler(c, m).catch(() => {}); }, true);
    const showName = c.type === 'g' && !mine && o.first && pref('names');
    const av = c.type === 'g' && !mine && pref('avatars') ? (o.last ? face(nameOf(m.from), hue(m.from), 30, photoOf(m.from)) : h('span.avsp')) : null;
    const b = h('div.bub');
    if (showName) b.append(h('div.bname', { style: `--h:${hue(m.from)}` }, nameOf(m.from)));
    if (m.del) b.append(h('div.btext.deleted', icon('ban'), ' ', m.delBy && m.delBy !== m.from ? (m.delBy === S.me.id ? t('msg_deleted_by_me') : t('msg_deleted_by', { who: nameOf(m.delBy) })) : t(mine ? 'msg_deleted_me' : 'msg_deleted')));
    else {
      if (m.reply) b.append(h('button.bquote', { type: 'button', onclick: () => jump(m.reply.mid) }, h('b', { style: `--h:${hue(m.reply.from || '')}` }, m.reply.from === S.me.id || m.reply.me ? t('you') : nameOf(m.reply.from)), h('span', ...quoteBits(m.reply))));
      if (m.file) b.append(fileView(m));
      if (m.t === 'poll' && m.poll) b.append(pollView(c, m));
      if (m.t === 'loc' && m.loc) b.append(locView(m));
      if (m.t === 'inv' && m.inv) b.append(inviteView(m));
      if (m.t === 'card' && m.card) b.append(cardView(m));
      if (m.text) {
        const big = pref('bigEmoji') && !m.file && onlyEmoji(m.text);
        b.append(h('div.btext' + (big ? '.bigemoji' : ''), richText(m.text)));
      }
    }
    const meta = h('span.bmeta', m.edited && !m.del ? (m.hist?.length ? h('button.bedited', { type: 'button', title: t('versions'), onclick: (e) => { e.stopPropagation(); versions(m); } }, t('edited')) : h('i', t('edited'))) : null, m.exp ? icon('timer') : null, pref('showTime') ? h('time', { title: new Date(m.at).toLocaleString(getLang() === 'it' ? 'it-IT' : 'en-GB') }, fmtStamp(m.at)) : null, mine && !m.del ? spoilSeen(m, c) : null, mine && !m.del ? tickButton(m, c) : null);
    b.append(meta);
    if (m.st === 'failed') b.append(h('div.bfail', btn(t('send_again'), { size: 'sm', appearance: 'outline', icon: 'refresh-cw', onclick: async () => { m.st = 'sending'; drawMsgs(); await deliver(c, m); } })));
    const re = Object.entries(m.re || {});
    const reBox = re.length ? h('div.breact', Object.entries(re.reduce((a, [id, e]) => { (a[e] = a[e] || []).push(id); return a; }, {})).map(([e, ids]) => h('button.rchip', { type: 'button', class: ids.includes(S.me.id) ? 'on' : '', title: ids.map(nameOf).join(', '), onclick: () => react(c, m, ids.includes(S.me.id) ? '' : e).catch(fail) }, e, ids.length > 1 ? h('small', String(ids.length)) : null))) : null;
    const tools = m.del ? null : h('div.btools', iconBtn('heart-plus', t('react'), (bt) => reactPop(bt.button || bt, c, m), { place: 'top' }), iconBtn('reply', t('reply'), () => startReply(m), { place: 'top' }), iconBtn('ellipsis', t('more'), (bt, e) => { const r = (bt.button || bt).getBoundingClientRect(); menuAt(r.left, r.bottom, msgMenu(c, m)); }, { place: 'top' }));
    // the preview of its first link (links.js): a card of its own under the bubble, while the link is still in the text
    const lpBox = !m.del && m.lp && pref('linkPreview') && cleanPreview(m.lp, m.text) ? previewView(m.lp) : null;
    el.append(...[av, h('div.bcol', ...[b, reBox, lpBox].filter(Boolean)), tools].filter(Boolean)); // (append writes a null as the text "null")
    el.addEventListener('contextmenu', (e) => { if (e.target.closest('a')) return; e.preventDefault(); if (!m.del) ctxAt(e.clientX, e.clientY, msgMenu(c, m)); });
    el.soMenu = () => (m.del ? [] : msgMenu(c, m)); // «For the selection» in the search of actions (⌘J), once clicked
    el.addEventListener('dblclick', (e) => { if (!m.del && !e.target.closest('a,button,img,video,audio')) startReply(m); });
    // a long press on phones: the menu of the message. The shared menu (SavOffice.context) hears the long press by itself and
    // sends it here as a right click; this timer is only for when it is not there
    let press = 0;
    el.addEventListener('touchstart', (e) => { if (sharedLongPress()) return; press = setTimeout(() => { const p = e.touches[0]; if (!m.del) ctxAt(p.clientX, p.clientY, msgMenu(c, m)); }, 520); }, { passive: true });
    for (const ev of ['touchend', 'touchmove', 'touchcancel']) el.addEventListener(ev, () => clearTimeout(press), { passive: true });
    return el;
  }

  function fileView(m) {
    const el = fileViewOf(m);
    if (!m.spoiler || revealed.has(m.mid) || !el || isVidMsg(m.file)) return el;
    // a spoiler: the pictures blurred under a cover; pressed, they show (and stay shown while the page stays)
    const cover = h('button.spoilcover', { type: 'button', 'aria-label': t('spoiler_media_show') }, icon('eye-off'), h('span', t('spoiler_media')), h('small', t('spoiler_tap')));
    const box = h('div.spoilbox.hidden', el, cover);
    cover.addEventListener('click', (e) => { e.stopPropagation(); revealed.add(m.mid); box.classList.remove('hidden'); cover.remove(); });
    return box;
  }
  function fileViewOf(m) {
    const f = m.file;
    const all = filesOf(m);
    if (isVidMsg(f)) return vidMsgView(m, f);
    if (all.length > 1) {
      // an album: up to four tiles (the fourth says how many more), each opening the viewer at its photo
      const shown = all.slice(0, 4), more = all.length - shown.length;
      return h('div.balbum', { class: 'n' + shown.length, role: 'group', 'aria-label': albumText(all) }, shown.map((x, i) => h('button.atile', { type: 'button', title: x.name, 'aria-label': i === 3 && more > 0 ? `${x.name} (+${more})` : x.name, onclick: () => viewer(m, i) },
        x.thumb ? h('img', { src: x.thumb, alt: '', loading: 'lazy' }) : h('span.mnone', icon(isVideo(x) ? 'film' : 'image')),
        isVideo(x) ? icon('play', { class: 'mplay' }) : null,
        i === 3 && more > 0 ? h('span.amore', '+' + more) : null)));
    }
    if (isImage(f)) {
      const img = h('img', { src: f.thumb || '', alt: f.name, loading: 'lazy', style: f.w && f.h ? `aspect-ratio:${f.w}/${f.h}` : null });
      const wrap = h('button.bimg', { type: 'button', title: f.name, onclick: () => viewer(m) }, img);
      if (isFetched(f)) fetchFile(f).then((b) => { img.src = URL.createObjectURL(b); });
      return wrap;
    }
    if (isVoice(f)) return voicePlayer({ dur: f.dur, wave: waveOf(f), load: () => fetchFile(f), onAudio: (a) => watchPlay(a, m) });
    if ((isVideo(f) || isAudio(f))) {
      const holder = h('div.bmedia');
      const show = async () => { const b = await fetchFile(f, (p) => { bar.value = Math.round(p * 100); }); const el = h(isVideo(f) ? 'video' : 'audio', { src: URL.createObjectURL(b), poster: isVideo(f) ? f.thumb || null : null, controls: true, preload: 'metadata', playsinline: true }); watchPlay(el, m); put(holder, el); };
      const bar = h('sav-progress-bar', { value: 0, hidden: true });
      if (isFetched(f)) show(); else put(holder, h('button.bfile', { type: 'button', onclick: async () => { bar.hidden = false; try { await show(); } catch (e) { fail(e); bar.hidden = true; } } }, icon(isVideo(f) ? 'film' : 'audio-lines'), h('span', h('b', f.name), h('small', size(f.size || 0))), icon('play')), bar);
      return holder;
    }
    const bar = h('sav-progress-bar', { value: 0, hidden: true });
    return h('div', h('button.bfile', { type: 'button', title: t('download'), onclick: async () => { bar.hidden = false; try { download(await fetchFile(f, (p) => { bar.value = Math.round(p * 100); }), f.name); } catch (e) { fail(e); } finally { bar.hidden = true; } } }, icon(/pdf$/i.test(f.name) ? 'file-text' : 'file'), h('span', h('b', f.name), h('small', size(f.size || 0))), icon('download')), bar);
  }

  /** Heard or watched (almost) to the end, once: «Listened» / «Watched» goes to who sent it (sync.js markPlayed). */
  function watchPlay(media, m) {
    if (!media || m.me || m.played) return;
    let done = false;
    const go = () => { if (done) return; done = true; media.removeEventListener('timeupdate', chk); markPlayed(c, m).catch(() => {}); };
    const chk = () => { const d = media.duration; if (d && isFinite(d) && d > 0 && media.currentTime / d >= 0.9) go(); };
    media.addEventListener('timeupdate', chk);
    media.addEventListener('ended', go, { once: true });
  }
  /** A video message: a circle with its first frame and its length; pressed, it plays there (with its sound, if it has one). */
  function vidMsgView(m, f) {
    const time = h('span.vmdur', fmtDur(f.dur));
    const box = h('button.bvmsg', { type: 'button', 'aria-label': t('video_msg') + ', ' + fmtDur(f.dur) + (f.mute ? ', ' + t('vmsg_silent') : ''), title: t('video_msg') },
      f.thumb ? h('img', { src: f.thumb, alt: '' }) : h('span.vmnone', icon('video')), h('span.vmicon', icon('play')), time, f.mute ? h('span.vmmute', icon('volume-x')) : null);
    let v = null;
    box.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (!v) {
        box.classList.add('loading');
        try {
          const b = await fetchFile(f);
          v = h('video', { src: URL.createObjectURL(b), playsinline: true, preload: 'auto' });
          watchPlay(v, m);
          v.addEventListener('timeupdate', () => { const d = v.duration && isFinite(v.duration) ? v.duration : f.dur || 1; box.style.setProperty('--p', String(Math.min(1, v.currentTime / d))); time.textContent = fmtDur(Math.max(0, d - v.currentTime)); });
          v.addEventListener('ended', () => { box.classList.remove('playing'); box.style.setProperty('--p', '0'); time.textContent = fmtDur(f.dur); put(box.querySelector('.vmicon'), icon('play')); });
          box.querySelector('img, .vmnone')?.remove();
          box.prepend(v);
        } catch (err) { fail(err); return; } finally { box.classList.remove('loading'); }
      }
      if (v.paused) {
        document.querySelectorAll('.bvmsg video').forEach((x) => { if (x !== v) x.pause(); });
        await v.play().catch(() => {});
        box.classList.add('playing'); put(box.querySelector('.vmicon'), icon('pause'));
      } else { v.pause(); box.classList.remove('playing'); put(box.querySelector('.vmicon'), icon('play')); }
    });
    return box;
  }

  async function viewer(m, start = 0) {
    // the photos and videos of the message (an album: the arrows, ← → and a swipe go from one to the next)
    const list = filesOf(m).filter((x) => isImage(x) || isVideo(x));
    if (!list.length) return null;
    let i = Math.max(0, Math.min(start, list.length - 1)), seq = 0;
    const many = list.length > 1, cur = () => list[i];
    const stage = h('div.vimgbox');
    const count = many ? h('span.vcount', { 'aria-live': 'polite' }) : null;
    const go = (k) => { i = (i + k + list.length) % list.length; show(); };
    const nav = (k, ic, label) => (many ? h('button.vnav', { type: 'button', class: k < 0 ? 'prev' : 'next', 'aria-label': label, title: label, onclick: () => go(k) }, icon(ic)) : null);
    const body = h('div.vwrap', stage, nav(-1, 'chevron-left', t('prev')), nav(1, 'chevron-right', t('next')), count);
    let px = 0, py = 0;
    const others = { label: t('more'), icon: 'ellipsis', run: () => { menuAt(px, py, suiteActions(cur()), { placement: 'top' }); return false; } };
    const d = dialog({ title: cur().name, width: '64rem', cls: 'imgdlg', body, actions: [
      ...(many ? [others] : suiteActions(cur()).map(([ic, l, run]) => ({ label: l, icon: ic, run: async () => { await run(); return false; } }))),
      { label: t('download'), icon: 'download', run: async () => { const f = cur(); download(await fetchFile(f), f.name); return false; } },
      { label: t('close'), primary: true }] });
    d.addEventListener('pointerdown', (e) => { px = e.clientX; py = e.clientY; }, true);
    d.addEventListener('keydown', (e) => { if (!many || e.target.closest?.('video')) return; if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); } else if (e.key === 'ArrowRight') { e.preventDefault(); go(1); } });
    let sx = null;
    stage.addEventListener('touchstart', (e) => { sx = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
    stage.addEventListener('touchend', (e) => { if (sx === null || !many) return; const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1); sx = null; }, { passive: true });
    async function show() {
      const f = cur(), my = ++seq;
      d.setAttribute('label', f.name);
      if (count) count.textContent = `${i + 1} / ${list.length}`;
      const ring = h('sav-progress-ring', { value: 0, class: 'vring' });
      const img = f.thumb ? h('img.vimg', { src: f.thumb, alt: f.name }) : null;
      put(stage, img, ring);
      try {
        const b = await fetchFile(f, (p) => { ring.value = Math.round(p * 100); });
        if (my !== seq) return;
        if (isImage(f)) { if (img) img.src = URL.createObjectURL(b); else put(stage, h('img.vimg', { src: URL.createObjectURL(b), alt: f.name })); }
        else { const vv = h('video.vimg', { src: URL.createObjectURL(b), poster: f.thumb || null, controls: true, autoplay: true, playsinline: true }); if (list.length === 1) watchPlay(vv, m); put(stage, vv); }
      } catch (e) { if (my === seq) fail(e); } finally { ring.remove(); }
      // the next one fetched meanwhile, so going on is quick
      if (many && my === seq) { const nx = list[(i + 1) % list.length]; if (!isFetched(nx) && nx.size < 15e6) fetchFile(nx).catch(() => {}); }
    }
    show();
    return d;
  }

  const jump = (mid) => { const el = inner.querySelector(`[data-mid="${CSS.escape(mid)}"]`); if (el) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1200); } };

  function reactPop(anchor, c, m) {
    const r = anchor.getBoundingClientRect();
    const items = REACTIONS.map(withSkin).map((e) => h('button.remo', { type: 'button', class: m.re?.[S.me.id] === e ? 'on' : '', onclick: () => { pop.remove(); react(c, m, m.re?.[S.me.id] === e ? '' : e).catch(fail); } }, e));
    const more = h('button.remo.remore', { type: 'button', title: t('emoji_more'), 'aria-label': t('emoji_more'), onclick: () => emojiPicker(more, (e) => { pop.remove(); react(c, m, m.re?.[S.me.id] === e ? '' : e).catch(fail); }) }, icon('smile-plus'));
    items.push(more);
    const pop = h('div.rpop', { role: 'menu', style: `left:${Math.max(8, Math.min(innerWidth - 300, r.left - 120))}px;top:${Math.max(8, r.top - 56)}px` }, items);
    document.body.append(pop);
    const closed = window.savBack?.open(() => pop.remove());
    new MutationObserver((_, me) => { if (!pop.isConnected) { me.disconnect(); closed?.(); } }).observe(document.body, { childList: true });
    const off = (e) => { if (!pop.contains(e.target) && !e.target.closest?.('.emopop')) { pop.remove(); removeEventListener('pointerdown', off, true); } };
    setTimeout(() => addEventListener('pointerdown', off, true), 0);
  }

  function msgMenu(c, m) {
    const mine = !!m.me, txt = m.text;
    return [
      { head: h('div.rrow', REACTIONS.map(withSkin).map((e) => h('button.remo', { type: 'button', class: m.re?.[S.me.id] === e ? 'on' : '', onclick: () => { document.querySelectorAll('.ctxm, .so-ctx').forEach((x) => x.hide?.()); react(c, m, m.re?.[S.me.id] === e ? '' : e).catch(fail); } }, e)),
        h('button.remo.remore', { type: 'button', title: t('emoji_more'), 'aria-label': t('emoji_more'), onclick: (ev) => { const b = ev.currentTarget; emojiPicker(b, (e) => react(c, m, m.re?.[S.me.id] === e ? '' : e).catch(fail)); setTimeout(() => document.querySelectorAll('.ctxm, .so-ctx').forEach((x) => x.hide?.()), 0); } }, icon('smile-plus'))) },
      ['reply', t('reply'), () => startReply(m)],
      txt ? ['copy', t('copy'), () => copyText(txt)] : null,
      canEdit(c, m) ? ['pencil', t('edit'), () => startEdit(m)] : null,
      m.hist?.length && !m.del ? ['history', t('versions'), () => versions(m)] : null,
      m.album?.length > 1 ? ['download', t('download_all'), async () => { for (const f of m.album) download(await fetchFile(f), f.name); }] : null,
      m.album?.length > 1 ? ['hard-drive', t('save_drive_all'), async () => { for (const f of m.album) await saveToDrive(f); }] : null,
      m.file && !(m.album?.length > 1) ? ['download', t('download'), async () => download(await fetchFile(m.file), m.file.name)] : null,
      ...(m.file && !(m.album?.length > 1) ? suiteActions(m.file) : []),
      mine && m.t === 'poll' && m.poll && !m.poll.closed && !m.del ? ['lock', t('poll_close'), async () => { if (await confirm(t('poll_close_q'), t('poll_close_t'), t('poll_close'), false)) await closePoll(c, m); }] : null,
      ['info', t('msg_info'), () => msgInfo(c, m)],
      '-',
      ['trash', t('delete_me'), () => deleteMine(c, [m]), { danger: true }],
      !m.me && !m.del && m.t !== 'sys' && m.text && !['poll', 'loc'].includes(m.t) && canModerate(c, 'edit') ? ['pencil', t('mod_edit'), () => modEdit(m)] : null,
      !m.me && !m.del && m.t !== 'sys' && canModerate(c, 'del') ? ['shield-alert', t('mod_del'), async () => { if (await confirm(t('mod_del_q'), t('mod_del_t', { who: nameOf(m.from) }), t('mod_del'))) await moderate(c, m, 'del').catch(fail); }, { danger: true }] : null,
      canDeleteAll(c, m) ? ['trash', t('delete_all'), async () => { if (await confirm(t('delete_all_q'), t('delete_all_t'), t('delete_all'))) await deleteForAll(c, m); }, { danger: true }] : null,
      !m.me && !m.del && m.t !== 'sys' && m.from ? ['flag', t('report_msg'), () => import('./reports.js').then((x) => x.reportChat(c, m)).catch(fail), { danger: true }] : null,
    ];
  }
  async function deleteMine(c, list) {
    if (!(await confirm(t('delete_me_q'), t('delete_me_t'), t('delete_me')))) return;
    await dropMsgs(c.uid, list);
    drawMsgs();
  }
  /** The versions of an edited message, the first one at the top: always visible, to everybody in the chat. */
  /** A moderator changes somebody else's message: in a small window, the old text kept among the versions. */
  async function modEdit(m) {
    const { ask } = await import('./ui.js');
    const v = await ask(t('mod_edit'), t('mod_edit_t', { who: nameOf(m.from) }), m.text);
    if (v === null || v === m.text || !String(v).trim()) return;
    await moderate(c, m, 'edit', String(v).slice(0, 20000)).catch(fail);
  }
  function versions(m) {
    const when = (x) => new Date(x).toLocaleString(getLang() === 'it' ? 'it-IT' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    const all = [...(m.hist || []).map((x, i) => ({ ...x, label: i ? t('version_n', { n: i + 1 }) : t('version_first') })), { text: m.text, at: m.edited || m.at, by: m.editedPrev, label: t('version_now'), now: true }];
    dialog({ title: t('versions'), width: '30rem', body: h('div.vers', h('p.muted.small', t('versions_t')),
      all.map((x) => h('div.ver' + (x.now ? '.now' : ''), h('div.verh', h('b', x.label, x.by ? h('small.muted', ' · ' + t('version_by', { who: nameOf(x.by) })) : null), h('small.muted', when(x.at))), h('div.vert', richText(x.text || ''))))),
    actions: [{ label: t('close'), primary: true }] });
  }
  function msgInfo(c, m) {
    const row = (label, val) => h('div.orow', h('div.orow-t', h('b', label)), h('div.orow-c', val));
    const people = (m.me ? m.to || [] : []).map((id) => row(nameOf(id), h('span.muted', (m.pl?.[id] && playKind(m) && seesRead(c) ? t('st_' + playKind(m)) + ' · ' + new Date(m.pl[id]).toLocaleString(getLang() === 'it' ? 'it-IT' : 'en-GB') : m.rd?.[id] && seesRead(c) ? t('st_read') + ' · ' + new Date(m.rd[id]).toLocaleString(getLang() === 'it' ? 'it-IT' : 'en-GB') : (m.dl?.[id] || m.rd?.[id]) && seesDelivered(c) ? t('st_delivered') + ' · ' + new Date(m.dl[id] || m.rd[id]).toLocaleString(getLang() === 'it' ? 'it-IT' : 'en-GB') : t('st_sent')) + (m.so?.[id] && seesRead(c) ? ' · ' + t('spoiler_opened') + ' ' + new Date(m.so[id]).toLocaleTimeString(getLang() === 'it' ? 'it-IT' : 'en-GB', { hour: '2-digit', minute: '2-digit' }) : ''))));
    dialog({ title: t('msg_info'), width: '28rem', body: h('sav-card.ocard', { appearance: 'outlined' }, h('div.orows',
      row(t(m.me ? 'sent_at' : 'received_at'), new Date(m.me ? m.at : m.rx || m.at).toLocaleString(getLang() === 'it' ? 'it-IT' : 'en-GB')),
      !m.me ? row(t('sent_at'), new Date(m.at).toLocaleString(getLang() === 'it' ? 'it-IT' : 'en-GB')) : null,
      m.edited ? row(t('edited'), new Date(m.edited).toLocaleString(getLang() === 'it' ? 'it-IT' : 'en-GB')) : null,
      m.exp ? row(t('goes_at'), new Date(m.exp).toLocaleString(getLang() === 'it' ? 'it-IT' : 'en-GB')) : null,
      m.album?.length > 1 ? row(t('file'), `${albumText(m.album)} · ${size(m.album.reduce((a, f) => a + (f.size || 0), 0))}`) : m.file ? row(t('file'), `${m.file.name} · ${size(m.file.size || 0)}`) : null,
      people, row(t('encryption'), h('span.muted', t('e2e_short'))), m.me ? h('div.orow', ticksLegend('top')) : null)), actions: [{ label: t('close'), primary: true }] });
  }

  // ---------------------------------------------------------------- writing
  // the box is closed when this account left the group or blocked the person
  const shut = () => !!(c.left || contact(c.peer)?.blocked);
  const hint = () => t(c.left ? 'group_left' : 'write');
  const ta = h('sav-textarea.comp', { rows: 1, resize: 'auto', placeholder: hint(), 'aria-label': t('write'), maxlength: 20000, disabled: shut() ? true : null });
  const replyBar = h('div.vreply', { hidden: true });
  const sendBtn = h('sav-button.sendb', { icon: 'send-horizontal', label: t('send'), variant: 'primary', appearance: 'solid', square: true, disabled: c.left ? true : null });
  // the items of +, in the order chosen in Settings › Chats (PLUS, plusOrder)
  const plusRun = {
    photo: () => pickFiles('image/*,video/*'),
    file: () => pickFiles(),
    drive: async () => { const files = await fromDrive(); if (files?.length) await sendFiles(files); },
    photos: () => fromPhotos(), // photos and videos of SavPhotos, several together (an album)
    suite: () => fromSuite(), // a copy of a file of another app, or a link to take part in it
    voice: canRecord() ? () => { if (!c.left) startRec(); } : null, // a voice message (also the shortcut next to the box, quickRec)
    video: canRecordVideo() ? () => videoMsgDialog() : null, // a video message, from the front camera
    contact: () => { if (!c.left) contactCard(); }, // a contact of SavContacts, as a card
    loc: () => { if (!c.left) locDialog(c); }, // the position of now
    poll: () => { if (!c.left) pollDialog(c); }, // a poll: in groups and between two people
  };
  // the ones hidden in Settings › Chats are left out; with none left, no + (pasting and dropping files still work)
  const plusShown = plusItems().filter((x) => plusRun[x.id] && !x.hidden);
  const attachBtn = plusShown.length ? drop(h('sav-button', { icon: 'plus', label: t('attach'), appearance: 'ghost', variant: 'neutral', square: true }),
    plusShown.map((x) => [x.icon, x.label(), plusRun[x.id]]), { placement: 'top-start' }) : null;
  // a contact of SavContacts sent as a card (cards.js); «Choose in SavDrive»: its .vcf / .savcon files instead
  const contactCard = () => cardDialog('contact', {
    send: async (card) => { await sendMsg(c, { t: 'card', card, text: cardText(card) }); },
    drive: async () => { const files = await window.SavOffice?.pickDrive?.({ multiple: true, ext: ['vcf', 'savcon'], title: t('suite_drive_title', { app: 'SavContacts' }) }); if (files?.length) await sendFiles(files); },
  });
  // ---------------------------------------------------------------- the format of the words
  // words selected in the box: a bar over it (bold, italic, underline, overline, strikethrough, spoiler, code, quote, link),
  // and the same with the keys; pressed again on words already marked, the mark goes
  const field = () => ta.shadowRoot?.querySelector('textarea') || ta.querySelector?.('textarea');
  const mod = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? '⌘' : 'Ctrl+';
  const keyName = (x) => mod + (x.shift ? '⇧' : '') + x.key.toUpperCase();
  function mark(m, e = m) {
    const el = field();
    if (!el || c.left) return;
    const v = String(ta.value || ''), a = el.selectionStart ?? v.length, b = el.selectionEnd ?? v.length, n = m.length, k = e.length;
    let nv, sa, sb;
    if (a >= n && v.slice(a - n, a) === m && v.slice(b, b + k) === e) { nv = v.slice(0, a - n) + v.slice(a, b) + v.slice(b + k); sa = a - n; sb = b - n; } // marked around: unmarked
    else if (b - a >= n + k && v.slice(a, a + n) === m && v.slice(b - k, b) === e) { nv = v.slice(0, a) + v.slice(a + n, b - k) + v.slice(b); sa = a; sb = b - n - k; } // marked inside
    else {
      // the spaces at the edges of the selection stay outside the marks (a mark holds only around words)
      let x = a, y = b;
      while (x < y && /\s/.test(v[x])) x++;
      while (y > x && /\s/.test(v[y - 1])) y--;
      nv = v.slice(0, x) + m + v.slice(x, y) + e + v.slice(y); sa = x + n; sb = y + n;
    }
    ta.value = nv; swap();
    setTimeout(() => { ta.focus(); try { field()?.setSelectionRange(sa, sb); } catch { /* not a text field */ } showBar(); }, 0);
  }
  function quote() {
    const el = field();
    if (!el || c.left) return;
    const v = String(ta.value || ''), a = v.lastIndexOf('\n', (el.selectionStart ?? 0) - 1) + 1;
    let b = v.indexOf('\n', el.selectionEnd ?? v.length); if (b === -1) b = v.length;
    const lines = v.slice(a, b).split('\n'), all = lines.every((l) => /^>\s?/.test(l));
    const out = lines.map((l) => (all ? l.replace(/^>\s?/, '') : '> ' + l)).join('\n');
    ta.value = v.slice(0, a) + out + v.slice(b); swap();
    setTimeout(() => { ta.focus(); try { field()?.setSelectionRange(a, a + out.length); } catch { /* not a text field */ } showBar(); }, 0);
  }
  async function linkWords() {
    const el = field();
    if (!el || c.left) return;
    const v = String(ta.value || ''), a = el.selectionStart ?? v.length, b = el.selectionEnd ?? v.length, words = v.slice(a, b).trim();
    const { ask } = await import('./ui.js');
    const url = await ask(t('fmt_link'), t('fmt_link_url'), /^https?:\/\//.test(words) ? words : 'https://', t('fmt_link_put'));
    if (!url || !/^https?:\/\/\S+$/.test(url.trim())) { setTimeout(() => ta.focus(), 30); return; }
    const put2 = `[${(words || url.trim()).replace(/[\[\]]/g, '')}](${url.trim()})`;
    ta.value = v.slice(0, a) + put2 + v.slice(b); swap();
    setTimeout(() => { ta.focus(); try { field()?.setSelectionRange(a + put2.length, a + put2.length); } catch { /* not a text field */ } }, 30);
  }
  const fmtBtn = (ic, label, keys, run) => { const b = h('button.fmtb', { type: 'button', title: label + (keys ? ` (${keys})` : ''), 'aria-label': label }, icon(ic)); b.addEventListener('pointerdown', (e) => e.preventDefault()); b.addEventListener('click', run); return b; };
  const fmtBar = h('div.fmtbar', { role: 'toolbar', 'aria-label': t('fmt_bar'), hidden: true },
    MARKS.map((x) => fmtBtn(x.icon, t('fmt_' + x.k), keyName(x), () => mark(x.m, x.e))),
    h('span.fmtsep'),
    fmtBtn('text-quote', t('fmt_quote'), mod + '⇧.', quote),
    fmtBtn('link', t('fmt_link'), mod + 'K', linkWords));
  function showBar() {
    const el = field();
    const on = !!el && document.activeElement === ta && el.selectionEnd > el.selectionStart && !c.left;
    if (fmtBar.hidden === !on) return;
    fmtBar.hidden = !on;
  }
  document.addEventListener('selectionchange', () => { if (!fmtBar.isConnected) return; showBar(); });
  // the right click (a long press on phones) on words selected in the box: the same formats, with their keys
  ta.soMenu = () => {
    const el = field();
    if (!el || c.left || !(el.selectionEnd > el.selectionStart)) return null;
    return [{ head: t('fmt_bar') },
      ...MARKS.map((x) => [x.icon, t('fmt_' + x.k), () => mark(x.m, x.e), { kbd: 'Mod+' + (x.shift ? 'Shift+' : '') + x.key.toUpperCase() }]),
      ['text-quote', t('fmt_quote'), quote, { kbd: 'Mod+Shift+.' }], ['link', t('fmt_link'), linkWords, { kbd: 'Mod+K' }]];
  };
  ta.addEventListener('focusout', () => setTimeout(() => { if (!fmtBar.matches(':hover')) fmtBar.hidden = true; }, 120));
  ta.addEventListener('keydown', (e) => {
    if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const m = MARKS.find((x) => x.key.toLowerCase() === k && !!x.shift === e.shiftKey);
    if (m) { e.preventDefault(); e.stopPropagation(); mark(m.m, m.e); return; }
    if (k === 'k' && !e.shiftKey) { e.preventDefault(); e.stopPropagation(); linkWords(); return; }
    if ((k === '.' || k === '>') && e.shiftKey) { e.preventDefault(); e.stopPropagation(); quote(); }
  }, true);
  /** Another app of SavOffice: a copy of a file (SavDrive) or, where the app shares by link, a link to take part for each person. */
  async function fromSuite() {
    if (shut()) return;
    const { suiteDialog } = await import('./suite.js');
    const people = others(c).filter((id) => !contact(id)?.blocked).map((id) => ({ id, label: (nameOf(id) || id) + ' · SavChats' }));
    suiteDialog({ people, sendFiles, send: async ({ app, title, role, urls }) => { await sendMsg(c, { t: 'inv', inv: { app, title, role, n: Object.keys(urls).length }, invUrls: urls, text: '' }); },
      card: (kind, drive) => cardDialog(kind, { drive, send: async (card) => { await sendMsg(c, { t: 'card', card, text: cardText(card) }); } }) });
  }
  /** SavPhotos (the same account, the window «Insert media» of the suite on its tab): what is chosen is sent as from the device. */
  async function fromPhotos() {
    if (shut()) return;
    const { mediaDialog } = await import('../../assets/savoffice/media.js');
    const take = { onFiles: async () => {} };
    const md = mediaDialog({ open: 'photos', multiple: true, image: take, video: take, onAny: async (files) => { sendFiles(files).catch(fail); } });
    const done = activity(c, 'pick'); // «is choosing photos or videos…» while the window is open
    md?.closed?.then(done, done);
  }
  // while nothing is written, Send gives its place to a voice message or a video message (the setting quickRec, where
  // the browser can record); with none, Send always stays
  const quick = pref('quickRec');
  const micBtn = quick === 'voice' && canRecord() ? h('sav-button.sendb.micb', { icon: 'mic', label: t('voice_rec'), title: t('voice_rec'), variant: 'primary', appearance: 'solid', square: true, disabled: c.left ? true : null, onclick: () => startRec() })
    : quick === 'video' && canRecordVideo() ? h('sav-button.sendb.micb', { icon: 'video', label: t('vmsg_rec'), title: t('vmsg_rec'), variant: 'primary', appearance: 'solid', square: true, disabled: c.left ? true : null, onclick: () => { if (!c.left) videoMsgDialog(); } })
    : null;
  // the emojis: a picker that stays open, each one written where the cursor is
  const emoBtn = h('sav-button.emob', { icon: 'smile', label: t('emoji_pick'), title: t('emoji_pick'), appearance: 'ghost', variant: 'neutral', square: true, disabled: c.left ? true : null });
  emoBtn.addEventListener('click', () => emojiPicker(emoBtn, (e) => {
    const el = field(), v = String(ta.value || ''), a = el?.selectionStart ?? v.length, b = el?.selectionEnd ?? v.length;
    ta.value = v.slice(0, a) + e + v.slice(b); swap();
    const at = a + e.length;
    setTimeout(() => { try { field()?.setSelectionRange(at, at); } catch { /* not a text field */ } }, 0);
  }, { stay: true }));
  const vrow = h('div.vrow', attachBtn, emoBtn, ta, sendBtn, micBtn);
  // the preview of the first link written (links.js): made a moment after the typing stops, shown above the box with
  // its × (the link then goes without one); it goes with the message
  const lpBar = h('div.lpbar', { hidden: true });
  let lpUrl = '', lpData = null, lpT = 0;
  const lpGone = new Set();
  const lpDraw = () => { lpBar.hidden = !lpData; put(lpBar, lpData ? previewView(lpData, () => { lpGone.add(lpUrl); lpData = null; lpDraw(); ta.focus(); }) : null); };
  const lpCheck = () => {
    const u = !editing && pref('linkPreview') ? firstLink(ta.value) : '';
    if (!u || lpGone.has(u)) { lpUrl = u; if (lpData) { lpData = null; lpDraw(); } return; }
    if (u === lpUrl) return;
    lpUrl = u; lpData = null; lpDraw();
    makePreview(u).then((p) => { if (lpUrl === u && p) { lpData = p; lpDraw(); } });
  };
  const recRow = h('div.vrow.vrec', { hidden: true, role: 'group', 'aria-label': t('voice_msg') });
  put(composer, replyBar, fmtBar, lpBar, vrow, recRow);
  const swap = () => { if (!micBtn) return; const words = !!String(ta.value || '').trim() || !!editing; sendBtn.hidden = !words; micBtn.hidden = words; };
  swap();
  if (c.draft) { customElements.whenDefined('sav-textarea').then(() => { ta.value = c.draft; swap(); }); }
  const showReply = () => {
    const x = editing || replyTo;
    swap();
    replyBar.hidden = !x;
    if (!x) return;
    put(replyBar, icon(editing ? 'pencil' : 'reply'), h('div.rq', h('b', editing ? t('editing') : x.me ? t('you') : nameOf(x.from)), h('span', editing ? null : kindIcon(kindOf(x)), hideSpoilers(x.text) || labelOf(x))), iconBtn('x', t('cancel'), () => { if (editing) ta.value = ''; replyTo = null; editing = null; showReply(); }));
  };
  const startReply = (m) => { editing = null; replyTo = m; showReply(); ta.focus(); };
  const startEdit = (m) => { replyTo = null; editing = m; ta.value = m.text; showReply(); ta.focus(); };
  const send = async () => {
    const text = String(ta.value || '').replace(/\s+$/, '').replace(/^\n+/, '');
    if (!text.trim() || shut()) return;
    awake();
    typing(c, false);
    if (editing) { const m = editing; editing = null; ta.value = ''; showReply(); if (text !== m.text) await editMsg(c, m, text).catch(fail); drawMsgs(); return; }
    const reply = replyTo ? { mid: replyTo.mid, from: replyTo.me ? S.me.id : replyTo.from, text: (hideSpoilers(replyTo.text) || labelOf(replyTo)).slice(0, 160), k: kindOf(replyTo) || undefined } : null;
    replyTo = null; showReply();
    ta.value = '';
    swap();
    if (c.draft) { c.draft = ''; putConv(c); }
    const lp = lpData && pref('linkPreview') ? cleanPreview(lpData, text) || undefined : undefined;
    lpUrl = ''; lpData = null; lpGone.clear(); lpDraw();
    try { await sendMsg(c, { text, reply, lp }); } catch (e) { fail(e); }
  };
  sendBtn.addEventListener('click', send);
  /** My last message, to edit (↑ in the empty box, or the search of actions): true when it can be. */
  function editLast() {
    const last = [...box.list].reverse().find((m) => m.me && !m.del && m.t !== 'sys');
    if (last && !canEdit(c, last)) { if (last.text) toast(t(c.noEdit ? 'err_ch_edit_off' : 'err_ch_edit_late'), 'neutral'); return false; }
    if (last) startEdit(last);
    return !!last;
  }
  ta.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      // Enter sends (Settings › Chats), or only Ctrl/⌘+Enter; Shift+Enter is always a new line
      if (pref('enter') || e.metaKey || e.ctrlKey) { e.preventDefault(); send(); }
    } else if (e.key === 'ArrowUp' && !ta.value) {
      if (editLast()) e.preventDefault();
    } else if (e.key === 'Escape' && (replyTo || editing)) { e.preventDefault(); e.stopPropagation(); if (editing) ta.value = ''; replyTo = null; editing = null; showReply(); }
  });
  let draftT = 0;
  ta.addEventListener('input', () => {
    swap();
    clearTimeout(lpT); lpT = setTimeout(lpCheck, 700);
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
    if (shut()) return;
    // photos and videos, wherever they come from (the device, SavPhotos, SavDrive, dragged, pasted): a look at them first,
    // in the window «Send photos and videos», where a caption is written and they can be hidden as a spoiler; two or more
    // go in one message (an album)
    const big = S.limits.file || 104857600;
    const media = files.filter((f) => (isImage(f) || isVideo(f)) && f.size <= big);
    if (media.length) {
      albumDialog(media);
      const rest = files.filter((f) => !media.includes(f));
      if (rest.length) await sendEach(rest, false);
      return;
    }
    await sendEach(files, true);
  }
  async function sendEach(files, withCaption) {
    const caption = withCaption ? String(ta.value || '').trim() : '';
    if (caption && files.length === 1) { ta.value = ''; swap(); }
    for (const file of files) {
      const done = activity(c, isImage(file) ? 'sendimg' : isVideo(file) ? 'sendvid' : isAudio(file) ? 'sendaud' : 'sendfile');
      const card = h('div.upl', icon('upload'), h('span', file.name), h('sav-progress-bar', { value: 0 }));
      inner.append(card);
      scroller.scrollTop = scroller.scrollHeight;
      try {
        const f = await upload(file, (p) => { card.querySelector('sav-progress-bar').value = Math.round(p * 100); });
        card.remove();
        await sendMsg(c, { t: 'file', file: f, text: files.length === 1 ? caption : '' });
      } catch (e) { card.remove(); fail(e); } finally { done(); }
    }
  }
  window.__savchatsSend = sendFiles; // a file handed over by another app goes here (app.js)

  // the window of an album: the photos and videos chosen (one can be taken away, others added), a caption, Send
  function albumDialog(first, opt = {}) {
    let items = first.slice();
    const urls = new Map();
    const urlOf = (f) => { if (!urls.has(f)) urls.set(f, URL.createObjectURL(f)); return urls.get(f); };
    const grid = h('div.agrid'), note = h('p.anote');
    const words = String(ta.value || '').trim();
    const cap = h('sav-input', { label: t('caption'), value: words, size: 'sm', maxlength: 2000 });
    const spoil = h('sav-switch.aspoil', { checked: opt.spoiler ? true : null, size: 'sm' }, t('spoiler_switch'));
    spoil.addEventListener('change', () => grid.classList.toggle('spoil', !!spoil.checked));
    let d = null;
    const add = () => {
      const inp = h('input', { type: 'file', multiple: true, accept: 'image/*,video/*', hidden: true });
      inp.addEventListener('change', () => { const more = [...inp.files].filter((f) => (isImage(f) || isVideo(f)) && f.size <= (S.limits.file || 104857600)); inp.remove(); if (more.length) { items = items.concat(more); draw(); } });
      document.body.append(inp);
      inp.click();
    };
    const draw = () => {
      put(grid, items.map((f) => h('div.aitem',
        isVideo(f) ? [h('video', { src: urlOf(f), muted: true, preload: 'metadata', playsinline: true }), icon('play', { class: 'mplay' })] : h('img', { src: urlOf(f), alt: f.name }),
        h('button.arm', { type: 'button', 'aria-label': t('album_remove') + ': ' + f.name, title: t('album_remove'), onclick: () => { items = items.filter((x) => x !== f); if (items.length) draw(); else d?.hide(); } }, icon('x')))),
        h('button.aadd', { type: 'button', onclick: add }, icon('plus'), h('small', t('album_add'))));
      grid.classList.toggle('spoil', !!spoil.checked);
      note.textContent = items.length > ALBUM ? t('album_split', { n: items.length, k: Math.ceil(items.length / ALBUM) }) : t('album_n_sel', { n: items.length });
    };
    draw();
    const done = activity(c, 'pick'); // «is choosing photos or videos…» while the window is open
    d = dialog({ title: t('album_title'), width: '40rem', cls: 'albdlg', body: [grid, note, cap, spoil], onclose: () => { done(); urls.forEach((u) => URL.revokeObjectURL(u)); }, actions: [
      { label: t('cancel') },
      { label: t('send'), icon: 'send-horizontal', primary: true, run: () => {
        if (words) { ta.value = ''; swap(); if (c.draft) { c.draft = ''; putConv(c); } }
        sendAlbum(items.slice(), String(cap.value || '').trim(), !!spoil.checked);
      } }] });
  }
  async function sendAlbum(items, text, spoiler = false) {
    const vids = items.filter(isVideo).length;
    const done = activity(c, !vids ? 'sendimg' : vids === items.length ? 'sendvid' : 'sendmedia');
    try { await sendAlbumParts(items, text, spoiler); } finally { done(); }
  }
  async function sendAlbumParts(items, text, spoiler) {
    for (let k = 0; k < items.length; k += ALBUM) {
      const part = items.slice(k, k + ALBUM);
      const bar = h('sav-progress-bar', { value: 0 }), label = h('span', t('album_up', { i: 1, n: part.length }));
      const card = h('div.upl', icon('images'), label, bar);
      inner.append(card);
      scroller.scrollTop = scroller.scrollHeight;
      try {
        const out = [];
        for (let i = 0; i < part.length; i++) {
          label.textContent = t('album_up', { i: i + 1, n: part.length });
          const f = await upload(part[i], (p) => { bar.value = Math.round(((i + p) / part.length) * 100); });
          f.thumb = await fitThumb(f.thumb, albumBudget(part.length, i)); // the previews travel together, in one message
          out.push(f);
        }
        card.remove();
        if (out.length === 1) await sendMsg(c, { t: 'file', file: out[0], text: k === 0 ? text : '', spoiler });
        else await sendMsg(c, { t: 'file', file: { ...out[0], thumb: undefined }, album: out, text: k === 0 ? text : '', spoiler });
      } catch (e) { card.remove(); fail(e); }
    }
  }

  // ---------------------------------------------------------------- voice messages
  // the microphone pressed: recording (the bars move with the voice, the time runs); the bin throws it away, the square stops
  // it to listen before sending, Send sends it at once. At most 15 minutes: then it stops, to be heard and sent.
  let recording = null, heard = null;
  const recSend = () => h('sav-button.sendb', { icon: 'send-horizontal', label: t('send'), title: t('send'), variant: 'primary', appearance: 'solid', square: true });
  async function startRec() {
    if (recording || shut()) return;
    const time = h('span.rtime', { role: 'timer' }, '0:00'), live = h('div.rlive', { 'aria-hidden': 'true' });
    try {
      recording = await recordVoice((l, s) => {
        time.textContent = fmtDur(s);
        live.append(h('i', { style: `--l:${Math.max(0.08, l).toFixed(2)}` }));
        while (live.childElementCount > 64) live.firstChild.remove();
        typing(c, true, 'rec');
        if (s >= MAX_VOICE) stopRec(false);
      });
    } catch (e) { recording = null; toast(t(e?.name === 'NotAllowedError' || e?.name === 'SecurityError' ? 'mic_denied' : 'mic_none'), 'danger'); return; }
    awake();
    const send = recSend();
    send.addEventListener('click', () => stopRec(true));
    const stop = iconBtn('square', t('voice_stop'), () => stopRec(false));
    put(recRow, iconBtn('trash', t('voice_cancel'), cancelRec), h('div.rbox', h('span.rdot', { 'aria-hidden': 'true' }), h('span.sr', t('voice_recording')), time, live), stop, send);
    vrow.hidden = true; recRow.hidden = false;
    setTimeout(() => (stop.button || stop).focus?.(), 30);
  }
  async function stopRec(now) {
    const r = recording;
    if (!r || r.stopping) return;
    r.stopping = true;
    const v = await r.stop();
    recording = null;
    typing(c, false);
    if (v.dur < 1 || !v.file.size) { closeRec(); toast(t('voice_short')); return; }
    if (now) { closeRec(); await sendVoice(v); return; }
    // heard before sending: the same player of the bubbles, with the bin and Send
    const send = recSend();
    send.addEventListener('click', () => { closeRec(); sendVoice(v); });
    heard = voicePlayer({ dur: v.dur, wave: [...v.wave].map((ch) => parseInt(ch, 16)), load: async () => v.file });
    put(recRow, iconBtn('trash', t('voice_cancel'), closeRec), h('div.rbox.rheard', heard), send);
  }
  function cancelRec() { recording?.cancel(); recording = null; typing(c, false); closeRec(); }
  function closeRec() {
    heard?.stop?.(); heard = null;
    recRow.hidden = true; recRow.replaceChildren(); vrow.hidden = false;
    if (!mobile() && !APP) setTimeout(() => ta.focus(), 30);
  }
  async function sendVoice(v) {
    if (shut()) return;
    const reply = replyTo ? { mid: replyTo.mid, from: replyTo.me ? S.me.id : replyTo.from, text: (hideSpoilers(replyTo.text) || labelOf(replyTo)).slice(0, 160), k: kindOf(replyTo) || undefined } : null;
    replyTo = null; showReply();
    const card = h('div.upl', icon('mic'), h('span', t('voice_msg') + ' · ' + fmtDur(v.dur)), h('sav-progress-bar', { value: 0 }));
    inner.append(card);
    scroller.scrollTop = scroller.scrollHeight;
    const done = activity(c, 'sendvoice');
    try {
      const f = await upload(v.file, (p) => { card.querySelector('sav-progress-bar').value = Math.round(p * 100); });
      Object.assign(f, { voice: 1, dur: v.dur, wave: v.wave });
      card.remove();
      await sendMsg(c, { t: 'file', file: f, reply });
    } catch (e) { card.remove(); fail(e); } finally { done(); }
  }
  // ---------------------------------------------------------------- video messages
  // the front camera in a circle: Record, then Stop (at most a minute: then it stops by itself); it is seen again before
  // Send, or done again. With sound or without: for who does not speak, a video message is what a voice message is to others.
  async function videoMsgDialog() {
    if (shut()) return;
    let cam = null, rec = null, got = null, tick = null, url = '', wantAudio = pref('vmsgAudio') !== false, recAct = null;
    const live = h('video.vmlive', { muted: true, playsinline: true, autoplay: true });
    const ring = h('div.vmring', live);
    const time = h('span.vmtime', { role: 'timer' }, `0:00 / ${fmtDur(MAX_VIDEO_MSG)}`);
    const note = h('small.muted.vmnote');
    const sound = h('sav-switch', { checked: wantAudio ? true : null, size: 'sm' }, t('vmsg_audio'));
    const row = h('div.vmbtns');
    const body = h('div.vmrec', ring, time, sound, note, row);
    const stopCam = () => { cam?.stream.getTracks().forEach((x) => x.stop()); cam = null; };
    const d = dialog({ title: t('vmsg_title'), width: '24rem', cls: 'vmdlg', body, actions: [{ label: t('cancel') }], onclose: () => { clearInterval(tick); rec?.cancel(); stopCam(); if (url) URL.revokeObjectURL(url); recAct?.(); recAct = null; } });
    const start = async () => {
      stopCam();
      note.textContent = '';
      try { cam = await openCamera(wantAudio); }
      catch (e) { note.textContent = t(e?.name === 'NotAllowedError' || e?.name === 'SecurityError' ? 'cam_denied' : 'cam_none'); put(row); return; }
      if (wantAudio && !cam.audio) note.textContent = t('vmsg_noaudio');
      live.srcObject = cam.stream; live.muted = true; live.classList.add('mirror'); live.controls = false;
      await live.play().catch(() => {});
      ring.style.setProperty('--p', '0'); ring.classList.remove('rec');
      time.textContent = `0:00 / ${fmtDur(MAX_VIDEO_MSG)}`;
      sound.disabled = false;
      put(row, btn(t('vmsg_start'), { icon: 'circle', variant: 'danger', appearance: 'solid', onclick: record }));
    };
    const record = () => {
      if (!cam) return;
      rec = recordVideo(cam.stream);
      recAct = activity(c, 'vrec'); // «is recording a video message…»
      sound.disabled = true;
      ring.classList.add('rec');
      tick = setInterval(() => { const s = rec.secs(); time.textContent = `${fmtDur(s)} / ${fmtDur(MAX_VIDEO_MSG)}`; ring.style.setProperty('--p', String(Math.min(1, s / MAX_VIDEO_MSG))); if (s >= MAX_VIDEO_MSG) stop(); }, 200);
      put(row, btn(t('vmsg_stop'), { icon: 'square', variant: 'neutral', appearance: 'solid', onclick: stop }));
    };
    const stop = async () => {
      if (!rec || rec.stopping) return;
      rec.stopping = true;
      clearInterval(tick);
      recAct?.(); recAct = null;
      got = await rec.stop();
      rec = null;
      stopCam();
      ring.classList.remove('rec');
      if (got.dur < 1 || !got.file.size) { toast(t('vmsg_short')); got = null; return start(); }
      // seen again: the recording plays in the circle (press to pause), then Do it again or Send
      url = URL.createObjectURL(got.file);
      live.srcObject = null; live.classList.remove('mirror'); live.src = url; live.muted = !got.audio; live.loop = true;
      live.play().catch(() => {});
      live.onclick = () => (live.paused ? live.play() : live.pause());
      time.textContent = fmtDur(got.dur) + (got.audio ? '' : ' · ' + t('vmsg_silent'));
      put(row,
        btn(t('vmsg_again'), { icon: 'rotate-ccw', appearance: 'outline', variant: 'neutral', onclick: () => { live.pause(); live.removeAttribute('src'); live.onclick = null; URL.revokeObjectURL(url); url = ''; got = null; start(); } }),
        btn(t('send'), { icon: 'send-horizontal', variant: 'primary', appearance: 'solid', onclick: () => { const v = got; got = null; d.hide(); sendVideoMsg(v); } }));
    };
    sound.addEventListener('change', () => { wantAudio = !!sound.checked; setPrefs({ vmsgAudio: wantAudio }); if (!rec) start(); });
    start();
  }
  async function sendVideoMsg(v) {
    if (shut() || !v) return;
    const reply = replyTo ? { mid: replyTo.mid, from: replyTo.me ? S.me.id : replyTo.from, text: (hideSpoilers(replyTo.text) || labelOf(replyTo)).slice(0, 160), k: kindOf(replyTo) || undefined } : null;
    replyTo = null; showReply();
    const card = h('div.upl', icon('video'), h('span', t('video_msg') + ' · ' + fmtDur(v.dur)), h('sav-progress-bar', { value: 0 }));
    inner.append(card);
    scroller.scrollTop = scroller.scrollHeight;
    const done = activity(c, 'sendvmsg');
    try {
      const f = await upload(v.file, (p) => { card.querySelector('sav-progress-bar').value = Math.round(p * 100); });
      Object.assign(f, { vmsg: 1, dur: v.dur, mute: v.audio ? undefined : 1 });
      card.remove();
      await sendMsg(c, { t: 'file', file: f, reply });
    } catch (e) { card.remove(); fail(e); } finally { done(); }
  }
  composer.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !recRow.hidden) { e.preventDefault(); e.stopPropagation(); if (recording) cancelRec(); else closeRec(); } }, true); // before the tooltip of the button in focus takes Escape

  // ---------------------------------------------------------------- following what happens
  const onChange = (e) => {
    if (!pane.isConnected) return;
    const d = e.detail;
    if (d === 'msgs' || d === 'all') { const stick = pinned || nearBottom(); box = S.msgs.get(c.uid) || box; drawMsgs(stick); readNow(c).catch(() => {}); drawHead(); }
    if (d === 'presence') drawHead();
    if (d === 'typing' || d === 'contacts' || d === 'convs') { drawHead(); drawBanner(); drawTyping(); }
    if (d === 'contacts' || d === 'convs') { ta.toggleAttribute('disabled', shut()); ta.placeholder = hint(); }
    if (d === 'prefs' || d === 'contacts' || d === 'all') gen++; // names, ticks, times: every bubble drawn again
    if (d === 'prefs' || d === 'convs' || d === 'contacts') { look(); drawMsgs(); }
  };
  addEventListener('ch-change', onChange);
  const onVis = () => { if (!document.hidden) { readNow(c).catch(() => {}); dropUnread(); } };
  document.addEventListener('visibilitychange', onVis);
  addEventListener('focus', onVis);
  const tick = setInterval(() => { if (box.list.some((m) => m.exp && m.exp < now())) sweep(c).then(() => drawMsgs()).catch(() => {}); }, 15000);
  if (!mobile() && !APP) setTimeout(() => ta.focus(), 60);
  // what the panels of the screen need: the messages loaded, going to one, the viewer of a picture
  if (o.ctx) Object.assign(o.ctx, { attach: () => { if (!c.left) pickFiles(); }, write: () => ta.focus(), editLast, msgs: () => box.list.filter((m) => !m.exp || m.exp > now()), jump, viewer, hasMore: () => !!box.more, more: async () => { if (!box.more) return false; box = await loadMsgs(c.uid, true); drawMsgs(false); return true; } });
  return async () => {
    removeEventListener('ch-change', onChange);
    document.removeEventListener('visibilitychange', onVis);
    removeEventListener('focus', onVis);
    clearInterval(tick);
    clearTimeout(draftT);
    if (recording) { recording.cancel(); recording = null; }
    heard?.stop?.();
    stopVoices();
    typing(c, false);
    if (window.__savchatsSend === sendFiles) window.__savchatsSend = null;
    if (!editing && c.rev && (c.draft || '') !== String(ta.value || '')) { c.draft = String(ta.value || '').slice(0, 4000); putConv(c); }
  };
}

// ------------------------------------------------------------------ the player of voice messages

let playing = null; // the voice message playing now: one at a time
const SPEEDS = [1, 1.5, 2];
const speed = () => { const v = Number(localStorage.getItem('savchats-vspeed')); return SPEEDS.includes(v) ? v : 1; };
const speedText = (v) => v.toLocaleString(getLang() === 'it' ? 'it-IT' : 'en-GB') + '×';
function stopVoices() { playing?.pause(); playing = null; }
addEventListener('ch-lock', stopVoices);

/**
 * A voice message to hear: play/pause, its bars (filled as it plays; a click or the arrows go to a point), the time, the
 * speed (1×, 1.5×, 2×, kept in this browser). load() gives the sound, fetched and opened only at the first play.
 */
function voicePlayer({ dur, wave, load, onAudio }) {
  dur = Number(dur) || 0;
  const bars = (wave?.length ? wave : Array(48).fill(3)).map((v) => h('i', { style: `--v:${Math.max(1, Math.min(15, v))}` }));
  const line = h('div.vwave', { role: 'slider', tabindex: 0, 'aria-label': t('voice_pos'), 'aria-valuemin': 0, 'aria-valuemax': Math.round(dur), 'aria-valuenow': 0, 'aria-valuetext': fmtDur(0) }, bars);
  const time = h('small.vtime', fmtDur(dur));
  const play = h('button.vplay', { type: 'button', 'aria-label': t('voice_play'), title: t('voice_play') }, icon('play'));
  const rate = h('button.vspeed', { type: 'button', title: t('voice_speed'), 'aria-label': t('voice_speed') }, speedText(speed()));
  let audio = null, wait = null;
  const total = () => (audio && Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : dur || 1);
  const paint = () => {
    const at = audio ? audio.currentTime : 0, k = Math.round((at / total()) * bars.length);
    bars.forEach((b, i) => b.classList.toggle('on', i < k));
    time.textContent = fmtDur(audio && (at > 0 || !audio.paused) ? at : dur);
    line.setAttribute('aria-valuenow', String(Math.round(at)));
    line.setAttribute('aria-valuetext', fmtDur(at));
  };
  const shown = (on) => {
    put(play, icon(on ? 'pause' : 'play'));
    play.setAttribute('aria-label', t(on ? 'voice_pause' : 'voice_play')); play.title = t(on ? 'voice_pause' : 'voice_play');
    box.classList.toggle('on', on);
  };
  const ready = () => wait || (wait = (async () => {
    play.classList.add('busy');
    try {
      const b = await load();
      audio = new Audio(URL.createObjectURL(b));
      audio.preload = 'auto';
      audio.playbackRate = speed();
      audio.addEventListener('timeupdate', paint);
      audio.addEventListener('play', () => { if (playing && playing !== audio) playing.pause(); playing = audio; shown(true); });
      audio.addEventListener('pause', () => { if (playing === audio) playing = null; shown(false); });
      onAudio?.(audio); // before its own end: «Listened» is told at the end, then it goes back to the start
      audio.addEventListener('ended', () => { audio.currentTime = 0; shown(false); paint(); });
      return audio;
    } catch (e) { wait = null; throw e; } finally { play.classList.remove('busy'); }
  })());
  const toggle = async () => { try { const a = await ready(); if (a.paused) await a.play(); else a.pause(); } catch (e) { fail(e); } };
  const seek = async (p) => { try { const a = await ready(); a.currentTime = Math.max(0, Math.min(0.999, p)) * total(); paint(); } catch (e) { fail(e); } };
  play.addEventListener('click', toggle);
  line.addEventListener('click', (e) => { const r = line.getBoundingClientRect(); seek((e.clientX - r.left) / r.width); });
  line.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5 }[e.key];
    if (step) { e.preventDefault(); seek(((audio?.currentTime || 0) + step) / total()); }
    else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); seek(e.key === 'Home' ? 0 : 0.999); }
    else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggle(); }
  });
  rate.addEventListener('click', () => {
    const v = SPEEDS[(SPEEDS.indexOf(speed()) + 1) % SPEEDS.length];
    localStorage.setItem('savchats-vspeed', String(v));
    rate.textContent = speedText(v);
    if (audio) audio.playbackRate = v;
  });
  const box = h('div.bvoice', play, h('div.vmid', line, h('div.vfoot', time, rate)));
  box.stop = () => audio?.pause();
  return box;
}

/** Black or white, whichever reads better on a colour. */
export function inkOn(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return '#fff';
  const n = parseInt(m[1], 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.62 ? '#111' : '#fff';
}

// ------------------------------------------------------------------ the info of a chat

/**
 * What a panel of the rail shows for a chat: info (who, notifications, pinned, disappearing messages, block, clear, delete),
 * members (a group), media (the photos and files sent), find (words in the messages loaded), look (colour, background).
 */
function panelBody(c, tab, ctx, redraw) {
  const k = c.type === 'd' ? contact(c.peer) : null;
  const row = (label, help, control) => h('div.orow', h('div.orow-t', h('b', label), help ? h('small', help) : null), h('div.orow-c', control));
  const sw = (key, label, help, after) => { const x = h('sav-switch', { checked: !!c[key] || null, 'aria-label': label }); x.addEventListener('change', () => { c[key] = x.checked; putConv(c); after?.(); }); return row(label, help, x); };
  const sec = (title, ...kids) => h('section.psec', title ? h('h3', title) : null, kids);
  // deleting for everyone and editing, allowed or not in this chat: the same for everybody; anybody in it proposes a change,
  // which holds once everybody has accepted it (the switches show the rules that hold now)
  const rule = (key, label, help) => {
    const x = h('sav-switch', { checked: c[key] ? null : true, disabled: c.left || c.ruleProp ? true : null, 'aria-label': label });
    const on = key === 'rcpt' || key === 'typ'; // these two are «for everybody» when on; the others are «allowed» when on
    x.checked = on ? !!c[key] : !c[key];
    x.addEventListener('change', async () => {
      try { await proposeRules(c, { ...cleanRules(c, c), [key]: on ? !!x.checked : !x.checked }); } catch (e) { if (e.code === 'ch_prop_wait') toast(t('prop_wait', { when: new Date(e.until).toLocaleString(getLang() === 'it' ? 'it-IT' : 'en-GB', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) }), 'neutral'); else fail(e); }
      redraw();
    });
    return row(label, help, x);
  };  if (tab === 'info') {
    return [
      h('div.ihead', avatar(c, 72), h('h2', convName(c)), c.type === 'd' ? [h('div.lvlline', levelDots(k?.level || 1), ' ', h('span.muted', t('level_' + (k?.level || 1))), ' ', levelsHelp()), presenceOf(c.peer) ? h('div.lvlline', presDot(c.peer), ' ', presenceLegend()) : null] : h('span.muted', t('group_n', { n: (c.members || []).length })),
        c.type === 'd' ? h('div.prow.center.wrap', btn(t('contact_open'), { size: 'sm', icon: 'contact', onclick: () => go('#/contacts/' + c.peer) }), btn(t('verify'), { size: 'sm', icon: 'scan-line', onclick: async () => (await import('./contacts.js')).verifyDialog(c.peer) })) : null),
      h('div.ocard.pcard', h('div.orows',
        sw('muted', t('mute'), t('mute_t'), () => tell('unread')),
        sw('pinned', t('pin'), null),
        row(t('timer'), t(c.type === 'g' && !isAdmin(c) ? 'timer_admins' : 'timer_t'), select(null, TIMERS.map((x) => [String(x), TIMER_LABEL(x)]), String(c.timer || 0), async (v) => { await setTimer(c, +v).catch(fail); redraw(); }, { size: 'sm', 'aria-label': t('timer'), disabled: (c.type === 'g' && !isAdmin(c)) || c.left ? true : null })),
        rule('noDel', t('rule_del'), t('rule_del_t')),
        rule('noEdit', t('rule_edit'), t('rule_edit_t')),
        c.type === 'g' ? rule('rcpt', t('rule_rcpt'), t('rule_rcpt_t')) : null,
        c.type === 'g' ? rule('typ', t('rule_typ'), t('rule_typ_t')) : null)),
      // the person in SavContacts: linked (open, unlink) or not (save, link a contact) — contacts.js
      c.type === 'd' && k ? (() => { const box = h('div.ocard.pcard'); import('./contacts.js').then((x) => put(box, h('div.orows', x.contactsRow(k, row)))).catch(() => box.remove()); return box; })() : null,
      c.ruleProp ? proposalBox(c, redraw) : h('p.muted.small.rulenote', t(c.type !== 'g' ? 'rules_change_t' : ruleVote(c).all ? 'rules_change_admins' : 'rules_change_half')),
      h('div.tklline', ticksLegend('left')),
      sec(null, h('div.pacts',
        c.rev ? btn(t('export_chat'), { icon: 'file-down', size: 'sm', appearance: 'outline', variant: 'neutral', onclick: () => import('./backup.js').then((b) => b.exportDialog(c)) }) : null,
        c.type === 'd' && k ? btn(t(k.blocked ? 'unblock' : 'block'), { icon: 'ban', size: 'sm', appearance: 'soft', variant: k.blocked ? 'neutral' : 'danger', onclick: async () => { await putContact({ id: k.id, blocked: !k.blocked }); redraw(); } }) : null,
        c.type === 'd' || others(c).length ? btn(t('report'), { icon: 'flag', size: 'sm', appearance: 'soft', variant: 'danger', onclick: () => import('./reports.js').then((x) => x.reportChat(c)).catch(fail) }) : null,
        c.type === 'g' && !c.left ? btn(t('group_leave'), { icon: 'log-out', size: 'sm', appearance: 'soft', variant: 'danger', onclick: async () => { if (!(await confirm(t('group_leave_q'), t('group_leave_t'), t('group_leave')))) return; await leaveGroup(c); redraw(); } }) : null,
        btn(t('clear_chat'), { icon: 'eraser', size: 'sm', appearance: 'soft', variant: 'danger', onclick: () => clearChat(c) }),
        btn(t('to_trash'), { icon: 'trash', size: 'sm', appearance: 'soft', variant: 'danger', onclick: () => trashChat(c) }))),
    ];
  }
  if (tab === 'members') {
    const me = roleOf(c), lead = RANK[me] >= 2 && !c.left;
    // what this account may do to a member: the owner to everybody; an admin to users and moderators; nothing to oneself
    const acts = (id) => {
      const r = roleOf(c, id);
      if (!lead || id === S.me.id || r === 'owner' || (r === 'admin' && me !== 'owner')) return [];
      const go = (role, perms) => async () => { await setRole(c, id, role, perms).catch(fail); redraw(); };
      return [
        me === 'owner' && r !== 'admin' ? ['shield', t('role_make_admin'), go('admin')] : null,
        me === 'owner' && r === 'admin' ? ['shield-off', t('role_make_user'), go('user')] : null,
        r === 'user' ? ['shield-check', t('role_make_mod'), async () => { const p = await permsDialog(id, { del: true, edit: false }); if (p) await go('mod', p)(); }] : null,
        r === 'mod' ? ['sliders-horizontal', t('role_perms'), async () => { const p = await permsDialog(id, c.mods?.[id]); if (p) await go('mod', p)(); }] : null,
        r === 'mod' ? ['shield-off', t('role_make_user'), go('user')] : null,
        me === 'owner' ? ['crown', t('owner_give'), async () => { if (!(await confirm(t('owner_give_q', { who: nameOf(id) }), t('owner_give_t', { who: nameOf(id) }), t('owner_give'), false))) return; await giveOwner(c, id).catch(fail); redraw(); }] : null,
        '-',
        ['user-minus', t('member_remove'), async () => { if (!(await confirm(t('member_remove_q'), t('member_remove_t', { who: nameOf(id) }), t('member_remove')))) return; c.members = c.members.filter((x) => x !== id); c.admins = (c.admins || []).filter((x) => x !== id); if (c.mods) { c.mods = { ...c.mods }; delete c.mods[id]; } await putConv(c); await sysMsg(c, { k: 'removed', by: S.me.id, who: id }); await sendGroup(c, [id]); redraw(); }, { danger: true }],
      ].filter(Boolean);
    };
    /** The permissions of a moderator: deleting and changing the others' messages. */
    const permsDialog = (id, cur = {}) => new Promise((res) => {
      const del = h('sav-switch', { checked: cur.del ? true : null, 'aria-label': t('perm_del') }), edit = h('sav-switch', { checked: cur.edit ? true : null, 'aria-label': t('perm_edit') });
      const line = (label, help, sw) => h('div.prow2.rulerow', h('div.grow', h('b', label), h('small.muted', help)), sw);
      let out = null;
      dialog({ title: t('role_perms_title', { who: nameOf(id) }), width: '28rem', body: h('div.rulebox', line(t('perm_del'), t('perm_del_t'), del), line(t('perm_edit'), t('perm_edit_t'), edit)),
        actions: [{ label: t('cancel') }, { label: t('done'), primary: true, run: () => { out = { del: !!del.checked, edit: !!edit.checked }; } }], onclose: () => res(out) });
    });
    const order = (id) => -RANK[roleOf(c, id) || 'user'];
    const people = [...(c.members || [])].sort((a, b) => order(a) - order(b) || nameOf(a).localeCompare(nameOf(b))).map((id) => {
      const r = roleOf(c, id), list = acts(id);
      return h('div.mrow', personFace(id, 34), h('div.grow', h('b', nameOf(id)), h('small.muted', fmtId(id), r === 'mod' && c.mods?.[id] ? ' · ' + modPermsText(c.mods[id]) : '')),
        r && r !== 'user' ? h('span.rbadge.r-' + r, t('role_' + r)) : null,
        list.length ? drop(h('sav-button', { icon: 'ellipsis-vertical', label: t('more'), appearance: 'ghost', variant: 'neutral', square: true, size: 'sm' }), list, { placement: 'bottom-end' }) : null);
    });
    return [
      lead ? h('div.pacts', btn(t('member_add'), { size: 'sm', icon: 'user-plus', onclick: async () => {
        const m = await import('./contacts.js');
        const ids = await m.pickContacts(t('member_add'), (c.members || []));
        if (!ids.length) return;
        const room = (S.limits.group || 64) - c.members.length;
        const add = ids.slice(0, room);
        c.members = [...c.members, ...add];
        c.keys = c.keys || {};
        for (const id of add) { const p = contact(id)?.pub; if (p) c.keys[id] = p; }
        await putConv(c);
        for (const id of add) await sysMsg(c, { k: 'added', by: S.me.id, who: id });
        await sendGroup(c);
        redraw();
      } }), btn(t('group_rename'), { size: 'sm', icon: 'pencil', appearance: 'outline', variant: 'neutral', onclick: async () => {
        const { ask } = await import('./ui.js');
        const v = await ask(t('group_rename'), t('group_name'), c.name);
        if (!v || v === c.name) return;
        c.name = v.slice(0, 80); await putConv(c); await sysMsg(c, { k: 'name', by: S.me.id, val: c.name }); await sendGroup(c); redraw();
      } })) : null,
      h('div.prow.mhead', h('small.muted.pnote', t('group_n', { n: (c.members || []).length }), me ? ' · ' + t('role_yours', { role: t('role_' + me) }) : ''), h('span.spacer'), rolesLegend()),
      h('div.mlist', people),
    ];
  }
  if (tab === 'media') {
    const all = (ctx.msgs?.() || []).filter((m) => !m.del).reverse();
    const files = all.filter((m) => m.file);
    const vmsgs = files.filter((m) => isVidMsg(m.file)); // the round video messages: a section of their own
    const pics = files.filter((m) => !vmsgs.includes(m)).flatMap((m) => filesOf(m).map((f, i) => ({ m, f, i }))).filter((x) => isImage(x.f) || isVideo(x.f));
    const voices = files.filter((m) => isVoice(m.file)), rest = files.filter((m) => !pics.some((x) => x.m === m) && !voices.includes(m) && !vmsgs.includes(m));
    // the links written in the messages, the newest first, each once (with the preview the message carries, if any)
    const links = [], seenUrl = new Set();
    for (const m of all) {
      if (!m.text || m.t === 'sys') continue;
      for (const x of m.text.matchAll(URL_RE)) {
        const href = /^www\./i.test(x[0]) ? 'https://' + x[0] : x[0];
        if (seenUrl.has(href)) continue;
        seenUrl.add(href);
        links.push({ m, href, lp: m.lp && cleanPreview(m.lp, m.text) && (m.lp.u === href || m.lp.u === x[0]) ? m.lp : null });
      }
    }
    const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
    const goTo = (m) => { ctx.jump?.(m.mid); if (mobile()) ctx.setTab?.('media'); };
    const more = ctx.hasMore?.() ? btn(t('older'), { size: 'sm', appearance: 'outline', variant: 'neutral', onclick: async () => { if (await ctx.more()) redraw(); } }) : null;
    if (!files.length && !links.length) return [h('div.pempty', empty('images', t('media_none'), t('media_none_t'))), more];
    return [
      pics.length ? sec(t('media_pics'), h('div.mgrid', pics.map(({ m, f, i }) => h('button.mpic', { type: 'button', title: f.name, class: m.spoiler ? 'spoil' : '', onclick: () => ctx.viewer?.(m, i) },
        // a preview (with ▶ on a video); a video sent before previews existed: its icon and its name
        f.thumb ? [h('img', { src: f.thumb, alt: f.name, loading: 'lazy' }), isVideo(f) ? icon('play', { class: 'mplay' }) : null] : h('span.mnone', icon(isVideo(f) ? 'film' : 'image'), h('small', f.name)))))) : null,
      vmsgs.length ? sec(t('media_vmsg'), h('div.mgrid.mround', vmsgs.map((m) => h('button.mpic', { type: 'button', title: (m.me ? t('you') : nameOf(m.from)) + ' · ' + fmtDur(m.file.dur) + ' · ' + fmtDay(m.at), onclick: () => goTo(m) },
        m.file.thumb ? [h('img', { src: m.file.thumb, alt: '', loading: 'lazy' }), icon('play', { class: 'mplay' })] : h('span.mnone', icon('video')), h('small.mdur', fmtDur(m.file.dur)))))) : null,
      voices.length ? sec(t('media_voice'), h('div.mfiles', voices.map((m) => h('button.mfile', { type: 'button', onclick: () => goTo(m) }, icon('mic'),
        h('span.grow', h('b', m.me ? t('you') : nameOf(m.from)), h('small.muted', fmtDur(m.file.dur) + ' · ' + fmtDay(m.at))))))) : null,
      rest.length ? sec(t('media_files'), h('div.mfiles', rest.map((m) => h('button.mfile', { type: 'button', onclick: () => goTo(m) }, icon(isAudio(m.file) ? 'audio-lines' : 'file'),
        h('span.grow', h('b', m.file.name), h('small.muted', size(m.file.size || 0) + ' · ' + fmtDay(m.at))))))) : null,
      links.length ? sec(t('media_links'), h('div.mfiles', links.map(({ m, href, lp }) => h('div.mlink',
        h('a.mfile', { href, target: '_blank', rel: 'noopener noreferrer nofollow', title: href }, lp?.f ? h('img.mfav', { src: lp.f, alt: '' }) : icon('link'),
          h('span.grow', h('b', lp?.t || hostOf(href)), h('small.muted', (lp ? hostOf(href) + ' · ' : href.replace(/^https?:\/\//, '').slice(0, 60) + ' · ') + (m.me ? t('you') : nameOf(m.from)) + ' · ' + fmtDay(m.at)))),
        iconBtn('message-circle', t('media_goto'), () => goTo(m), { place: 'left' }))))) : null,
      more,
    ];
  }
  if (tab === 'find') {
    const q = h('sav-input', { type: 'search', size: 'sm', placeholder: t('find_ph'), clearable: true, autofocus: true, 'aria-label': t('tab_find') }, icon('search', { slot: 'prefix' }));
    const out = h('div.fres');
    const run = () => {
      const w = String(q.value || '').trim().toLowerCase();
      if (!w) return put(out, h('small.muted', t('find_t')));
      const hits = (ctx.msgs?.() || []).filter((m) => !m.del && ((m.text || '').toLowerCase().includes(w) || (m.file?.name || '').toLowerCase().includes(w) || (m.poll?.q || '').toLowerCase().includes(w) || (m.loc?.name || '').toLowerCase().includes(w))).reverse().slice(0, 200);
      if (!hits.length) return put(out, h('small.muted', t('no_results')));
      put(out, h('small.muted', t('find_n', { n: hits.length })), hits.map((m) => {
        const txt = m.text || m.file?.name || m.poll?.q || m.loc?.name || '', i = txt.toLowerCase().indexOf(w), from = Math.max(0, i - 40);
        return h('button.fhit', { type: 'button', onclick: () => { ctx.jump?.(m.mid); if (mobile()) ctx.setTab?.('find'); } }, h('span.fwho', h('b', m.me ? t('you') : nameOf(m.from)), h('small.muted', fmtDay(m.at) + ' · ' + fmtTime(m.at))),
          h('span.ftxt', (from ? '…' : '') + txt.slice(from, i), h('mark', txt.slice(i, i + w.length)), txt.slice(i + w.length, i + w.length + 80)));
      }));
    };
    let tm = 0;
    q.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(run, 150); });
    q.addEventListener('sav-clear', run);
    run();
    if (!mobile()) setTimeout(() => q.focus?.(), 60);
    return [q, h('small.muted.pnote', t('find_loaded')), out];
  }
  // look: the colour of the bubbles and the background of this chat
  const swatch = (val, cur, pick, lbl) => h('button.sw', { type: 'button', class: (val || '') === (cur || '') ? 'on' : '', style: val ? `--c:${val}` : null, title: lbl, 'aria-label': lbl, onclick: () => pick(val) }, val ? null : icon('x'));
  return [
    sec(t('chat_color'), h('div.swatches', COLORS.map((x) => swatch(x, c.color, (v) => { c.color = v; putConv(c); redraw(); }, x || t('as_settings'))))),
    sec(t('chat_wall'), h('div.walls', ['', ...WALLS].map((w) => h('button.wsw', { type: 'button', 'data-wall': w || pref('wall'), class: (c.wall || '') === w ? 'on' : '', title: w ? t('wall_' + w) : t('as_settings'), 'aria-label': w ? t('wall_' + w) : t('as_settings'), onclick: () => { c.wall = w; putConv(c); redraw(); } }, w ? null : h('small', t('as_settings')))))),
    h('small.muted.pnote', t('look_more'), ' ', h('a', { href: '#/settings/messages' }, t('settings'))),
  ];
}
