/**
 * Contacts and identity: the SavChats ID of this account (with its QR code and the fingerprint of its key), the contacts
 * (found by ID, by link or by QR code, never by phone number or by an address book sent to the server), their verification,
 * and the windows that start a chat or a group.
 *
 * Levels of a contact (the three dots): 1 known only from a message it sent · 2 added by its ID or its link (the key comes
 * from the server) · 3 verified in person (its QR code scanned, or the fingerprints compared and confirmed): the key is
 * surely the one of that person. A key that changes brings the contact back to 1 and the chat says so.
 *
 * With SavContacts (the same account, ../savcontacts/api/): somebody of the address book invited to SavChats by email (with
 * SavMail or the mail app of the device): the invitation carries only the link with the ID of this account.
 */
import { btn, confirm, dialog, empty, fail, h, icon, iconBtn, put, toast, face, hue, copyText, ask, mobile } from './ui.js';
import { getLang, t } from './i18n.js';
import { S, api, tell } from './store.js';
import { contact, directWith, flush, fmtId, markRead, nameOf, myName, photoOf, pref, putContact, putConv, restoreContact, setPrefs, trashContact } from './data.js';
import { fingerprint, keyHash } from './crypto.js';
import { initRules, newGroup, sayHi, sysMsg } from './sync.js';
import { frame, head, titleCount } from './shell.js';
import { go } from './account.js';
import { isOpen, unlock } from './vault.js';
import { avatar, levelDots, levelsHelp, lockedPane, presDot, presenceLegend } from './chats.js';

const ID_RE = /^[A-HJ-NP-Z2-9]{8}$/;
export const cleanId = (s) => String(s || '').toUpperCase().replace(/[\s-]/g, '').replace(/.*#\/ADD\//, '').slice(0, 8);
/** The link that adds this account (k: the hash of its key, only in the QR code: who scans it verifies it at once). */
export const myLink = (withKey) => new URL(`#/add/${S.me.id}${withKey ? '?k=' + withKey : ''}`, location.href.split('#')[0]).href;

// ------------------------------------------------------------------ QR codes (the libraries of SavAuthenticator)

const script = (src, name) => new Promise((res, rej) => {
  if (window[name]) return res(window[name]);
  const s = document.createElement('script');
  s.src = src; s.onload = () => (window[name] ? res(window[name]) : rej(new Error('qr'))); s.onerror = () => rej(Object.assign(new Error('qr_engine'), { code: 'qr_engine' }));
  document.head.append(s);
});
async function qrSvg(text) {
  const gen = await script('../savauthenticator/vendor/qrcode.js', 'qrcode');
  const q = gen(0, 'M'); q.addData(text); q.make();
  return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
}
/** The camera, until a QR code is read: its text (null: closed). */
function scanQr(title) {
  return new Promise(async (res) => {
    if (!navigator.mediaDevices?.getUserMedia) { toast(t('cam_none'), 'danger'); res(null); return; }
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }); } catch (e) { toast(t(e?.name === 'NotAllowedError' ? 'cam_denied' : 'cam_none'), 'danger'); res(null); return; }
    let det = null, done = false, out = null;
    try { if ('BarcodeDetector' in window && (await window.BarcodeDetector.getSupportedFormats()).includes('qr_code')) det = new window.BarcodeDetector({ formats: ['qr_code'] }); } catch { /* jsQR */ }
    if (!det) await script('../savauthenticator/vendor/jsQR.js', 'jsQR').catch(() => {});
    const video = h('video.qrcam', { autoplay: true, playsinline: true, muted: true });
    video.srcObject = stream;
    const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
    const d = dialog({ title, width: '30rem', body: h('div.qrbox', video, h('div.qrframe'), h('p.muted.small.center', t('scan_hint'))), actions: [{ label: t('cancel') }], onclose: () => { done = true; stream.getTracks().forEach((x) => x.stop()); res(out); } });
    const look = async () => {
      if (done) return;
      if (video.readyState >= 2 && video.videoWidth) {
        c.width = Math.min(800, video.videoWidth); c.height = Math.round(c.width * video.videoHeight / video.videoWidth);
        g.drawImage(video, 0, 0, c.width, c.height);
        try {
          if (det) { const r = await det.detect(c); if (r[0]?.rawValue) out = r[0].rawValue; }
          else if (window.jsQR) { const img = g.getImageData(0, 0, c.width, c.height); const r = window.jsQR(img.data, c.width, c.height); if (r?.data) out = r.data; }
        } catch { /* next frame */ }
        if (out) { d.hide(); return; }
      }
      setTimeout(look, 180);
    };
    look();
  });
}
/** What a QR code of SavChats says: {id, k} (or null). */
export function readLink(text) {
  const s = String(text || '').trim();
  const m = /#\/add\/([A-Za-z0-9]{8})(?:\?k=([\w-]{20,64}))?/.exec(s);
  if (m) return { id: m[1].toUpperCase(), k: m[2] || '' };
  const id = cleanId(s);
  return ID_RE.test(id) ? { id, k: '' } : null;
}

// ------------------------------------------------------------------ this account

export async function myProfile() {
  if (!(await ensureOpen())) return;
  const hash = await keyHash(S.me.pub);
  const qr = h('div.qr', { html: await qrSvg(myLink(hash)) });
  const fp = await fingerprint(S.me.pub);
  const nickIn = nameIn({ label: t('nick'), help: t('nick_t') });
  const shareSw = shareSwitch(nickIn);
  dialog({
    title: t('my_id'), width: '30rem', cls: 'medlg',
    body: h('div.myid', h('p.muted', t('my_id_t')), h('div.meid', h('span', fmtId(S.me.id)), iconBtn('copy', t('copy'), () => copyText(S.me.id))), qr, h('p.muted.small.center', t('qr_t')),
      h('div.prow.center.wrap', btn(t('share_link'), { icon: 'share-2', size: 'sm', onclick: () => share() }), btn(t('invite_contact'), { icon: 'mail', size: 'sm', onclick: () => inviteDialog() }),
        btn(t('inv_title'), { icon: 'link', size: 'sm', onclick: () => import('./invites.js').then((x) => x.invitesDialog()).catch(fail) })),
      h('div.fpbox', h('small', t('fingerprint')), h('code', fp), h('small.muted', t('fingerprint_t'))), h('div.prow2', h('div.grow', h('b', t('share_name')), h('small.muted', t('share_name_t'))), shareSw), nickIn),
    actions: [{ label: t('close'), primary: true }],
  });
}
/** The name of this account in SavChats (empty: the name of the account), and the switch that shares it with the contacts. */
export function nameIn(o = {}) {
  const x = h('sav-input', { value: myName(), placeholder: S.user?.name || '', maxlength: 40, size: 'sm', ...o, disabled: pref('shareName') ? null : true });
  x.addEventListener('change', () => setPrefs({ nick: String(x.value || '').trim().slice(0, 40) }));
  return x;
}
export function shareSwitch(input) {
  const s = h('sav-switch', { checked: pref('shareName') ? true : null, 'aria-label': t('share_name') });
  s.addEventListener('change', () => { setPrefs({ shareName: !!s.checked }); if (input) input.disabled = !s.checked; });
  return s;
}
async function share() {
  const url = myLink(), text = t('invite_text', { id: fmtId(S.me.id), url });
  if (navigator.share) { try { await navigator.share({ title: 'SavChats', text, url }); return; } catch (e) { if (e?.name === 'AbortError') return; } }
  copyText(url, t('link_copied'));
}

/** Somebody of SavContacts invited by email: the link with the ID of this account, nothing else. */
export async function inviteDialog() {
  const q = h('sav-input', { type: 'search', label: t('invite_search'), placeholder: t('invite_ph'), clearable: true, autofocus: true });
  const list = h('div.plist');
  let timer = 0;
  // somebody of SavContacts who already has a SavChats ID (written in the contact): added at once, no invitation
  const add = (id) => btn(t('add_contact_btn'), { size: 'sm', icon: 'user-plus', variant: 'primary', appearance: 'soft', onclick: async () => {
    if (!(await ensureOpen())) return;
    try { const c = await addById(id); toast(t('contact_added', { who: nameOf(c.id) }), 'success'); document.querySelector('sav-dialog.invdlg')?.hide?.(); go('#/c/' + directWith(c.id).uid); } catch (e) { fail(e); }
  } });
  const mail = (to) => {
    const url = myLink(), body = t('invite_text', { id: fmtId(S.me.id), url });
    return [
      btn(t('invite_savmail'), { size: 'sm', icon: 'mail', onclick: () => { copyText(body, t('invite_copied')); window.open('../savmail/#/compose?to=' + encodeURIComponent(to), '_blank', 'noopener'); } }),
      btn(t('invite_device'), { size: 'sm', appearance: 'ghost', icon: 'external-link', href: `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(t('invite_subject'))}&body=${encodeURIComponent(body)}` }),
    ];
  };
  const find = async () => {
    const s = String(q.value || '').trim();
    if (!s) { put(list, h('p.muted.small', t('invite_help'))); return; }
    const r = await fetch('../savcontacts/api/?r=con.search&limit=8&q=' + encodeURIComponent(s), { cache: 'no-store', credentials: 'same-origin' }).then((x) => (x.ok ? x.json() : null)).catch(() => null);
    // with a SavChats ID: added at once (one row); otherwise each email of theirs, to invite them
    const people = (r?.contacts || []).flatMap((c) => (ID_RE.test(c.chats || '') && c.chats !== S.me.id ? [{ name: c.name || fmtId(c.chats), chats: c.chats }]
      : (c.emails || (c.email ? [c.email] : [])).map((e) => ({ name: c.name || c.display || e, email: typeof e === 'string' ? e : e.value || e.email })).filter((x) => x.email)));
    const typed = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s) && !people.some((x) => x.email === s) ? [{ name: s, email: s }] : [];
    const all = [...people, ...typed];
    put(list, all.length ? all.map((p) => h('div.prow2', face(p.name, hue(p.email || p.chats), 34), h('div.grow', h('b', p.name), h('small.muted', p.chats ? (contact(p.chats) ? t('in_chats_already') : 'SavChats · ' + fmtId(p.chats)) : p.email)),
      h('div.prow', p.chats ? (contact(p.chats) ? btn(t('message'), { size: 'sm', icon: 'message-circle', onclick: () => { document.querySelector('sav-dialog.invdlg')?.hide?.(); go('#/c/' + directWith(p.chats).uid); } }) : add(p.chats)) : mail(p.email))))
      : h('p.muted.small', r ? t('invite_none') : t('invite_no_contacts')));
  };
  q.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(find, 250); });
  find();
  dialog({ title: t('invite_contact'), width: '34rem', cls: 'invdlg', body: h('div.stack', h('p.muted', t('invite_t')), q, list), actions: [{ label: t('close') }] });
}

const ensureOpen = async () => isOpen() || (await unlock());

// ------------------------------------------------------------------ adding somebody

/** A SavChats ID looked up and kept as a contact (level 2; 3 when the key matches the QR code). */
export async function addById(id, k = '', o = {}) {
  id = cleanId(id);
  if (!ID_RE.test(id)) throw Object.assign(new Error('ch_bad_id'), { code: 'ch_bad_id' });
  if (id === S.me.id) throw Object.assign(new Error('ch_self'), { code: 'ch_self' });
  const r = await api('ch.lookup', null, { id });
  const pub = r.found[0].pub;
  const old = contact(id);
  const verified = k && (await keyHash(pub)) === k;
  if (k && !verified) throw Object.assign(new Error('ch_key_mismatch'), { code: 'ch_key_mismatch' });
  const changed = old && old.pub && old.pub !== pub;
  // added again while in the trash: it comes back out
  await putContact({ id, pub, level: verified ? 3 : Math.max(old && !changed ? old.level || 1 : 1, 2), was: changed ? old.pub : old?.was || null, alias: o.alias ?? old?.alias ?? '', trashed: 0 });
  await keepChat(id, o.rules);
  return contact(id);
}
/**
 * The chat with somebody just added kept at once, even before a message (with a line that says so), and the same empty
 * chat made on their side by a hi, which carries the name of this account when it is shared.
 */
async function keepChat(id, rules) {
  const c = directWith(id);
  const fresh = !c.rev;
  if (fresh) {
    await sysMsg(c, { k: 'hi', by: S.me.id, who: id });
    await flush(); // kept now: the chat that opens next finds the line, which is not unread for who wrote it
    await markRead(c).catch(() => {});
  } else if (c.trashed) { c.trashed = 0; await putConv(c); }
  await sayHi(id).catch((e) => console.warn('SavChats hi', e));
  // the rules chosen for a new chat (deleting for everyone, editing), told after the hi so the chat is there on their side
  if (fresh && rules && (rules.noDel || rules.noEdit)) await initRules(c, rules).catch((e) => console.warn('SavChats rules', e));
}
/**
 * The rules of a chat being made: deleting messages for everyone and editing them, each allowed or not (both allowed unless
 * turned off). get() gives {noDel, noEdit}.
 */
function rulesBox(group = false) {
  const del = h('sav-switch', { checked: true, 'aria-label': t('rule_del') }), edit = h('sav-switch', { checked: true, 'aria-label': t('rule_edit') });
  // in a group also: receipts and «is writing» for everybody, whatever their own settings
  const rcpt = h('sav-switch', { 'aria-label': t('rule_rcpt') }), typ = h('sav-switch', { 'aria-label': t('rule_typ') });
  const line = (label, help, sw) => h('div.prow2.rulerow', h('div.grow', h('b', label), h('small.muted', help)), sw);
  const el = h('div.rulebox', h('div.rulehd', t('rules_title')), line(t('rule_del'), t('rule_del_t'), del), line(t('rule_edit'), t('rule_edit_t'), edit),
    group ? line(t('rule_rcpt'), t('rule_rcpt_t'), rcpt) : null, group ? line(t('rule_typ'), t('rule_typ_t'), typ) : null);
  return { el, get: () => ({ noDel: !del.checked, noEdit: !edit.checked, rcpt: group && !!rcpt.checked, typ: group && !!typ.checked }) };
}

export function addContactDialog(prefill = '') {
  if (!isOpen()) { unlock().then((ok) => ok && addContactDialog(prefill)); return; }
  const idIn = h('sav-input', { label: t('their_id'), placeholder: 'ABCD 2345', value: prefill, maxlength: 60, autofocus: true, help: t('their_id_t'), class: 'idin' });
  const alias = h('sav-input', { label: t('alias'), maxlength: 60, help: t('alias_t') });
  const rules = rulesBox();
  let res = null;
  const d = dialog({
    title: t('add_contact'), width: '28rem',
    body: h('div.form', idIn, alias, h('div.prow.wrap', btn(t('scan_qr'), { icon: 'scan-line', size: 'sm', onclick: async () => { const txt = await scanQr(t('scan_qr')); const x = readLink(txt); if (!x) { if (txt) toast(t('err_ch_bad_qr'), 'danger'); return; } try { const c = await addById(x.id, x.k, { alias: alias.value, rules: rules.get() }); d.hide(); done(c); } catch (e) { fail(e); } } }),
      btn(t('invite_contact'), { icon: 'mail', size: 'sm', appearance: 'ghost', onclick: () => { d.hide(); inviteDialog(); } })), rules.el),
    actions: [{ label: t('cancel') }, { label: t('add'), primary: true, icon: 'user-plus', run: async () => { const x = readLink(idIn.value); if (!x) throw Object.assign(new Error('ch_bad_id'), { code: 'ch_bad_id' }); res = await addById(x.id, x.k, { alias: String(alias.value || '').trim(), rules: rules.get() }); } }],
    onclose: () => { if (res) done(res); },
  });
  const done = (c) => { toast(t('contact_added', { who: nameOf(c.id) }), 'success'); const conv = directWith(c.id); go('#/c/' + conv.uid); };
}

/** #/add/<ID>?k=…: the link of somebody (or their QR code read by the camera of the device). */
export async function addFromLink(id, k) {
  if (!(await ensureOpen())) { go('#/'); return; }
  // already among the contacts (as from «Write in SavChats» of SavContacts): straight to the chat, nothing added again
  const was = contact(cleanId(id));
  if (was && !was.trashed && !k) { go('#/c/' + directWith(was.id).uid); return; }
  try {
    const c = await addById(id, k);
    toast(t(c.level === 3 ? 'contact_verified' : 'contact_added', { who: nameOf(c.id) }), 'success');
    go('#/c/' + directWith(c.id).uid);
  } catch (e) { fail(e); go('#/contacts'); }
}

// ------------------------------------------------------------------ verifying

export async function verifyDialog(id) {
  const k = contact(id);
  if (!k) return;
  const [theirs, mine] = await Promise.all([fingerprint(k.pub), fingerprint(S.me.pub)]);
  let changed = false;
  const d = dialog({
    title: t('verify_title_c', { who: nameOf(id) }), width: '30rem',
    body: h('div.stack', h('p.muted', t('verify_how')), h('div.fpbox', h('small', t('fp_theirs', { who: nameOf(id) })), h('code', theirs)), h('div.fpbox', h('small', t('fp_mine')), h('code', mine)),
      k.level === 3 ? h('sav-alert', { variant: 'success', appearance: 'soft' }, h('sav-icon', { name: 'badge-check', slot: 'icon' }), t('already_verified')) : null,
      h('div.prow.wrap', btn(t('scan_their_qr'), { icon: 'scan-line', onclick: async () => {
        const x = readLink(await scanQr(t('scan_their_qr')));
        if (!x) return;
        if (x.id !== id) { toast(t('err_ch_other_qr'), 'danger'); return; }
        if (x.k !== (await keyHash(k.pub))) { toast(t('err_ch_key_mismatch'), 'danger'); return; }
        await putContact({ id, level: 3, was: null }); changed = true; d.hide();
      } }), btn(t('show_my_qr'), { icon: 'qr-code', appearance: 'ghost', onclick: () => myProfile() }))),
    actions: [{ label: t('close') }, k.level < 3 ? { label: t('fp_same'), primary: true, icon: 'badge-check', run: async () => { await putContact({ id, level: 3, was: null }); changed = true; } } : null].filter(Boolean),
    onclose: () => { if (changed) toast(t('contact_verified', { who: nameOf(id) }), 'success'); },
  });
}

// ------------------------------------------------------------------ choosing people

/** A list of contacts to tick (except some): the IDs chosen ([] when closed). */
export function pickContacts(title, except = [], o = {}) {
  return new Promise((res) => {
    const picked = new Set();
    const q = h('sav-input', { type: 'search', placeholder: t('search_contacts'), clearable: true, size: 'sm' });
    const list = h('div.plist');
    const all = [...S.contacts.values()].filter((c) => !c.blocked && !c.trashed && !except.includes(c.id) && c.pub).sort((a, b) => nameOf(a.id).localeCompare(nameOf(b.id)));
    const draw = () => {
      const s = String(q.value || '').toLowerCase();
      const shown = all.filter((c) => !s || nameOf(c.id).toLowerCase().includes(s) || c.id.toLowerCase().includes(s.replace(/\s/g, '')));
      put(list, shown.length ? shown.map((c) => { const b = h('sav-checkbox', { checked: picked.has(c.id) || null }, h('span.pname', face(nameOf(c.id), hue(c.id), 28), h('span', h('b', nameOf(c.id)), ' ', h('small.muted', fmtId(c.id))), levelDots(c.level))); b.addEventListener('change', () => { if (b.checked) picked.add(c.id); else picked.delete(c.id); }); return b; })
        : empty('contact', t(all.length ? 'no_results' : 'no_contacts'), all.length ? '' : t('no_contacts_t')));
    };
    q.addEventListener('input', draw);
    draw();
    let ok = false;
    dialog({ title, width: '28rem', body: h('div.stack', o.top || null, q, list), actions: [{ label: t('cancel') }, { label: o.ok || t('done'), primary: true, run: () => { if (o.need && !picked.size) return false; ok = true; return undefined; } }], onclose: () => res(ok ? [...picked] : []) });
  });
}

export async function newChatDialog() {
  if (!(await ensureOpen())) return;
  const list = [...S.contacts.values()].filter((c) => !c.blocked && !c.trashed && c.pub).sort((a, b) => nameOf(a.id).localeCompare(nameOf(b.id)));
  const q = h('sav-input', { type: 'search', placeholder: t('search_contacts'), clearable: true, size: 'sm', autofocus: true });
  const box = h('div.plist');
  let d;
  const draw = () => {
    const s = String(q.value || '').toLowerCase();
    const shown = list.filter((c) => !s || nameOf(c.id).toLowerCase().includes(s) || c.id.toLowerCase().includes(s.replace(/\s/g, '')));
    put(box, shown.length ? shown.map((c) => h('button.prow2', { type: 'button', onclick: () => { d.hide(); go('#/c/' + directWith(c.id).uid); } }, face(nameOf(c.id), hue(c.id), 34), h('div.grow', h('b', nameOf(c.id)), h('small.muted', fmtId(c.id))), levelDots(c.level)))
      : empty('contact', t(list.length ? 'no_results' : 'no_contacts'), list.length ? '' : t('no_contacts_t')));
  };
  q.addEventListener('input', draw);
  draw();
  d = dialog({ title: t('new_chat'), width: '28rem', body: h('div.stack', h('div.prow.wrap', btn(t('add_contact'), { icon: 'user-plus', size: 'sm', onclick: () => { d.hide(); addContactDialog(); } }), btn(t('new_group'), { icon: 'users', size: 'sm', appearance: 'ghost', onclick: () => { d.hide(); newGroupDialog(); } })), q, box), actions: [{ label: t('close') }] });
}

export async function newGroupDialog() {
  if (!(await ensureOpen())) return;
  const name = h('sav-input', { label: t('group_name'), maxlength: 80, autofocus: true });
  const rules = rulesBox(true);
  const ids = await pickContacts(t('new_group'), [], { top: h('div.stack', name, rules.el), ok: t('group_create'), need: true });
  const n = String(name.value || '').trim();
  if (!ids.length) return;
  const c = await newGroup(n || ids.map(nameOf).slice(0, 3).join(', '), ids.slice(0, (S.limits.group || 64) - 1), rules.get());
  go('#/c/' + c.uid);
}

// ------------------------------------------------------------------ the page of the contacts

export async function contactsScreen(root, openId) {
  const { main } = frame(root, 'contacts');
  const draw = () => put(main, listPage());
  draw();
  document.title = t('nav_contacts') + ' – SavChats';
  titleCount();
  // a contact opens in a window over the list, as in SavContacts; closed, the address goes back to the list
  let dlg = null;
  const openOne = async () => {
    const k = openId && isOpen() ? contact(openId) : null;
    if (k?.trashed) { go('#/trash'); return; } // in the trash: restored from there
    if (!k) { dlg?.hide(); return; }
    const body = await contactView(k);
    // closed by the person: back to the list (closed because the page changed: dlg is already null, nothing to do)
    dlg = dialog({ title: nameOf(k.id), width: '36rem', cls: 'kdlg', body, onclose: () => { const was = dlg; dlg = null; if (was && location.hash.startsWith('#/contacts/')) go('#/contacts'); } });
  };
  await openOne();
  const onChange = (e) => { if (!main.isConnected) return; if (['contacts', 'all', 'vault'].includes(e.detail)) { draw(); if (dlg?.isConnected && openId && contact(openId)) contactView(contact(openId)).then((b) => { const old = dlg?.querySelector('.kview'); if (old) old.replaceWith(b); }); } };
  addEventListener('ch-change', onChange);
  addEventListener('ch-search', draw);
  addEventListener('ch-lock', draw);
  return () => { removeEventListener('ch-change', onChange); removeEventListener('ch-search', draw); removeEventListener('ch-lock', draw); if (dlg?.isConnected) { const d = dlg; dlg = null; d.hide(); } };
}

/** The page of the contacts, as the list of SavContacts. */
function listPage() {
  const top = head(t('nav_contacts'),
    btn(t('my_id'), { size: 'sm', icon: 'qr-code', appearance: 'outline', variant: 'neutral', onclick: () => myProfile() }),
    btn(t('add_contact'), { size: 'sm', icon: 'user-plus', appearance: 'outline', variant: 'neutral', onclick: () => addContactDialog() }));
  if (!isOpen()) return [top, lockedPane()];
  const q = (S.homeQ || '').trim().toLowerCase();
  const all = [...S.contacts.values()].filter((c) => !c.trashed).sort((a, b) => nameOf(a.id).localeCompare(nameOf(b.id), getLang()));
  const shown = all.filter((c) => !q || nameOf(c.id).toLowerCase().includes(q) || c.id.toLowerCase().includes(q.replace(/\s/g, '')));
  if (!shown.length) return [top, h('div.hempty', q ? empty('search', t('no_results'), '') : empty('contact', t('no_contacts'), t('no_contacts_t'), h('div.prow.center', btn(t('add_contact'), { icon: 'user-plus', variant: 'primary', appearance: 'solid', onclick: () => addContactDialog() }), btn(t('invite_contact'), { icon: 'mail', appearance: 'outline', variant: 'neutral', onclick: () => inviteDialog() }))))];
  return [top, h('div.clist.hlist', { role: 'list', 'aria-label': t('nav_contacts') }, shown.map((c) => {
    const r = h('a.crow', { href: '#/contacts/' + c.id, role: 'listitem' }, face(nameOf(c.id), hue(c.id), 42, photoOf(c.id)),
      h('div.cmid', h('div.ctop', h('b.cname', nameOf(c.id)), c.level === 3 ? icon('badge-check', { class: 'vok' }) : null, h('span.spacer'), c.blocked ? icon('ban', { class: 'muted', title: t('blocked') }) : null),
        h('div.cbot', h('span.prev', levelDots(c.level), ' ', fmtId(c.id), c.nick && c.alias ? ' · ' + c.nick : ''))));
    r.soMenu = () => contactMenu(c); // its right click (a long press on phones) and «For the selection» of ⌘J (SavOffice.context)
    return r;
  })) ];
}

/** What can be done with a contact of the list, as on the rows of SavContacts. */
function contactMenu(k) {
  const to = '#/contacts/' + k.id;
  return [['folder-open', t('open'), () => go(to)], document.documentElement.dataset.installed ? null : ['app-window', t('new_tab'), () => window.open(location.pathname + to, '_blank', 'noopener')], '-',
    ['message-circle', t('message'), () => go('#/c/' + directWith(k.id).uid)], ['scan-line', t('verify'), () => verifyDialog(k.id)], ['pencil', t('rename'), () => renameContact(k.id)], '-',
    ['ban', t(k.blocked ? 'unblock' : 'block'), () => putContact({ id: k.id, blocked: !k.blocked })],
    ['flag', t('report'), () => import('./reports.js').then((x) => x.reportChat(directWith(k.id))).catch(fail), { danger: true }],
    ['trash', t('to_trash'), () => trashOne(k), { danger: true }]];
}
/** Move to the trash: no question, Undo in the message (everything of the contact stays until it is deleted for good). */
async function trashOne(k) {
  await trashContact(k.id);
  const undo = btn(t('undo'), { size: 'sm', appearance: 'ghost', onclick: () => restoreContact(k.id) });
  toast(t('contact_trashed'), 'neutral', { action: undo });
  if (location.hash.startsWith('#/contacts/')) go('#/contacts');
}

/**
 * The contact kept in SavContacts too (the address book of the same account, ../savcontacts/api/): its name and its SavChats
 * ID, as a link of SavChats among its websites. Only when the person asks: SavContacts is not in the Vault.
 */
const SC = '../savcontacts/api/?r=';
async function inContacts(id) {
  const r = await fetch(SC + 'con.search&need=chats&limit=5&q=' + id, { cache: 'no-store', credentials: 'same-origin' }).then((x) => (x.ok ? x.json() : null)).catch(() => null);
  return r ? (r.contacts || []).find((c) => c.chats === id) || false : null; // null: SavContacts cannot be reached
}
async function toContacts(k) {
  const me = await fetch(SC + 'auth.me', { cache: 'no-store', credentials: 'same-origin' }).then((x) => x.json()).catch(() => null);
  if (!me?.csrf) throw Object.assign(new Error('contacts_off'), { code: 'contacts_off' });
  const res = await fetch(SC + 'con.contact.save', { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': me.csrf },
    body: JSON.stringify({ first: (k.alias || k.nick || 'SavChats ' + fmtId(k.id)).slice(0, 100), urls: [{ label: 'SavChats', value: new URL('../savchats/#/add/' + k.id, location.href.split('#')[0]).href }] }) });
  const j = await res.json().catch(() => null);
  if (!res.ok || !j?.contact?.id) throw Object.assign(new Error('contacts_failed'), { code: 'contacts_failed' });
  return j.contact;
}
/** The contacts of SavContacts that have a SavChats ID: their names and pictures shown in SavChats (S.book, data.js bookOf). */
let bookAt = 0;
export async function loadBook(force = false) {
  if (!force && Date.now() - bookAt < 60000) return;
  bookAt = Date.now();
  if (!pref('useContacts')) { if (S.book?.size) { S.book = new Map(); tell('contacts'); } return; }
  const r = await fetch(SC + 'con.search&need=chats&limit=50&q=', { cache: 'no-store', credentials: 'same-origin' }).then((x) => (x.ok ? x.json() : null)).catch(() => null);
  if (!r) return; // SavContacts not reached (not used, signed out): the names of SavChats
  const next = new Map();
  for (const c of r.contacts || []) if (c.chats && !next.has(c.chats)) next.set(c.chats, { cid: c.id, name: String(c.name || '').slice(0, 80), photo: c.photo || null });
  const was = JSON.stringify([...(S.book || new Map())]), now = JSON.stringify([...next]);
  S.book = next;
  if (was !== now) tell('contacts');
}
/** SavContacts, its security code asked each time (it changes when signing in there again). */
async function scPost(r, body) {
  const me = await fetch(SC + 'auth.me', { cache: 'no-store', credentials: 'same-origin' }).then((x) => x.json()).catch(() => null);
  if (!me?.csrf) throw Object.assign(new Error('contacts_off'), { code: 'contacts_off' });
  const res = await fetch(SC + r, { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': me.csrf }, body: JSON.stringify(body) });
  const j = await res.json().catch(() => null);
  if (!res.ok || !j?.ok) throw Object.assign(new Error(j?.error || 'contacts_failed'), { code: j?.error === 'unauthenticated' ? 'contacts_off' : 'contacts_failed' });
  return j;
}
const chatsUrl = (id) => new URL('../savchats/#/add/' + id, location.href.split('#')[0]).href;
const CHATS_RE = /\/savchats\/#\/add\/[A-HJ-NP-Z2-9]{8}(?![A-Z0-9])/;
/** A contact of SavContacts given this SavChats ID (or none: unlinked), every other field of it kept as it is. */
async function setChatsId(cid, id) {
  const r = await fetch(SC + 'con.contact&id=' + encodeURIComponent(cid), { cache: 'no-store', credentials: 'same-origin' }).then((x) => (x.ok ? x.json() : null)).catch(() => null);
  const c = r?.contact;
  if (!c) throw Object.assign(new Error('contacts_failed'), { code: 'contacts_failed' });
  const { photo: _p, me: _m, extra: _e, created: _c, updated: _u, deleted: _d, ...keep } = c;
  keep.urls = [...(c.urls || []).filter((x) => !CHATS_RE.test(x.value || '')), ...(id ? [{ label: 'SavChats', value: chatsUrl(id) }] : [])];
  return (await scPost('con.contact.save', keep)).contact;
}
/** A contact of SavContacts chosen for somebody of SavChats (the search of SavContacts). */
function pickBook(k) {
  return new Promise((done) => {
    const q = h('sav-input', { type: 'search', size: 'sm', clearable: true, placeholder: t('book_find'), 'aria-label': t('book_find') }, icon('search', { slot: 'prefix' }));
    const list = h('div.suitedocs', { role: 'listbox' });
    let timer = 0, seq = 0, chosen = null;
    const d = dialog({ title: t('book_pick'), width: '30rem', body: h('div.form', h('p.muted', t('book_pick_t', { who: nameOf(k.id) })), q, list), actions: [{ label: t('cancel') }], onclose: () => done(chosen) });
    const load = async () => {
      const mine = ++seq;
      const r = await fetch(SC + 'con.search&limit=50&q=' + encodeURIComponent(String(q.value || '').trim()), { cache: 'no-store', credentials: 'same-origin' }).then((x) => (x.ok ? x.json() : null)).catch(() => null);
      if (mine !== seq) return;
      const cs = (r?.contacts || []).filter((c) => !c.me);
      put(list, cs.length ? cs.map((c) => h('button.suitedoc', { type: 'button', role: 'option', onclick: () => { chosen = c; d.hide(); } },
        face(c.name || '?', null, 30, c.photo), h('span.grow', h('b', c.name || '—'), c.company ? h('small.muted', ' · ' + c.company) : null), c.chats && c.chats !== k.id ? h('small.muted', t('book_other_id')) : null)) : h('p.muted', r ? t('book_none') : t('contacts_off_t')));
    };
    q.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(load, 220); });
    load();
  });
}
/** The row «SavContacts» of somebody: linked (open it, unlink) or not (save as a new contact, link an existing one). */
export function contactsRow(k, row) {
  const box = h('span.prow.wrap', h('span.muted', '…'));
  const busy = async (e, run) => { const b = e.currentTarget; b.loading = true; try { await run(); } catch (er) { fail(er); } finally { b.loading = false; } };
  const show = (c) => {
    if (c === null) return put(box, h('span.muted', t('contacts_off_t')));
    if (c) return put(box, h('span', c.name), btn(t('open_contacts'), { size: 'sm', icon: 'external-link', appearance: 'outline', variant: 'neutral', href: '../savcontacts/#/c/' + c.id, target: '_blank' }),
      btn(t('book_unlink'), { size: 'sm', icon: 'x', appearance: 'ghost', variant: 'neutral', onclick: (e) => busy(e, async () => { await setChatsId(c.id, ''); await loadBook(true); show(false); toast(t('book_unlinked'), 'neutral'); }) }));
    put(box,
      btn(t('save_contacts'), { size: 'sm', icon: 'user-plus', onclick: (e) => busy(e, async () => { show(await toContacts(k)); await loadBook(true); toast(t('saved_contacts'), 'success'); }) }),
      btn(t('book_link'), { size: 'sm', icon: 'link', appearance: 'outline', variant: 'neutral', onclick: (e) => busy(e, async () => {
        const c = await pickBook(k);
        if (!c) return;
        await setChatsId(c.id, k.id);
        await loadBook(true);
        show({ id: c.id, name: c.name });
        toast(t('book_linked', { name: c.name }), 'success');
      }) }));
  };
  inContacts(k.id).then(show);
  return row('SavContacts', t('save_contacts_t'), box);
}

async function contactView(k) {
  const fp = await fingerprint(k.pub);
  const row = (label, help, control) => h('div.orow', h('div.orow-t', h('b', label), help ? h('small', help) : null), h('div.orow-c', control));
  const alias = h('sav-input', { value: k.alias || '', placeholder: k.nick || fmtId(k.id), maxlength: 60, size: 'sm', 'aria-label': t('alias') });
  alias.addEventListener('change', () => putContact({ id: k.id, alias: String(alias.value || '').trim() }));
  return h('div.kview',
    h('div.ihead', face(nameOf(k.id), hue(k.id), 84, photoOf(k.id)), h('h2', nameOf(k.id)), h('div.lvlline', levelDots(k.level), ' ', h('span.muted', t('level_' + k.level)), ' ', levelsHelp()),
      h('div.prow.center.wrap', btn(t('message'), { icon: 'message-circle', variant: 'primary', appearance: 'solid', size: 'sm', onclick: () => go('#/c/' + directWith(k.id).uid) }), btn(t('verify'), { icon: 'scan-line', size: 'sm', onclick: () => verifyDialog(k.id) }))),
    k.was ? h('sav-alert', { variant: 'warning', appearance: 'soft' }, h('sav-icon', { name: 'key-round', slot: 'icon' }), t('key_changed_t', { who: nameOf(k.id) })) : null,
    h('sav-card.ocard', { appearance: 'outlined' }, h('div.orows',
      row(t('their_id'), null, h('div.prow', h('code.idc', fmtId(k.id)), iconBtn('copy', t('copy'), () => copyText(k.id)))),
      row(t('alias'), t('alias_t'), alias),
      row(t('nick_theirs'), t('nick_theirs_t'), k.nick ? h('span', k.nick) : h('span.muted', t('name_not_shared'))),
      presDot(k.id) ? row(t('pres_row'), null, h('span.prow', presDot(k.id), presenceLegend('left'))) : null,
      row(t('fingerprint'), t('fingerprint_c'), h('code.fpc', fp)),
      contactsRow(k, row),
      row(t('added_on'), null, h('span', k.added ? new Date(k.added).toLocaleDateString(getLang() === 'it' ? 'it-IT' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '—')))),
    h('div.isec.idanger',
      btn(t(k.blocked ? 'unblock' : 'block'), { icon: 'ban', appearance: 'soft', variant: k.blocked ? 'neutral' : 'danger', onclick: () => putContact({ id: k.id, blocked: !k.blocked }) }),
      btn(t('report'), { icon: 'flag', appearance: 'soft', variant: 'danger', onclick: () => import('./reports.js').then((x) => x.reportChat(directWith(k.id))).catch(fail) }),
      btn(t('to_trash'), { icon: 'trash', appearance: 'soft', variant: 'danger', onclick: async () => { await trashOne(k); } })));
}

// ------------------------------------------------------------------ an archive nobody can open

/** Every contact, chat and message deleted, and the keys made again: for an archive made with a Vault that is gone. */
export function forgetDialog() {
  return new Promise((res) => {
    let ok = false;
    const pw = S.user.hasPassword ? h('sav-input', { label: t('password'), type: 'password', 'password-toggle': true, autocomplete: 'current-password' }) : null;
    dialog({ title: t('forget'), width: '28rem', body: h('div.form', h('p', t('forget_t')), h('sav-alert', { variant: 'warning', appearance: 'soft' }, t('forget_warn')), pw),
      actions: [{ label: t('cancel') }, { label: t('forget_go'), danger: true, run: async () => { await api('ch.forget', { password: pw?.value || '' }); ok = true; const { loadAll } = await import('./data.js'); const v = await import('./vault.js'); v.lock(); await loadAll(); } }],
      onclose: () => res(ok) });
  });
}

/** A change of the name of a contact from outside (the list): asked in a small window. */
export async function renameContact(id) {
  const v = await ask(t('alias'), t('alias'), contact(id)?.alias || '');
  if (v !== null) putContact({ id, alias: v });
}
export { putConv };
