/**
 * The .savcha files: a chat, or the whole archive (contacts, chats, messages), exported in one file encrypted with a key
 * of the Vault (vault.js sealExport), to keep it apart, in SavDrive or on a disk. Only this account, with the same Vault,
 * opens it again: on any device, also after the chats were cleared or deleted. The files sent in the chats are not inside
 * (only their name, size, preview and key): they open as long as the server still keeps them.
 *
 * The file (application/vnd.savchats.archive+json):
 *   {format: 'savcha', version: 1, app: 'SavChats', exported, scope: 'chat' | 'all', chats, messages, id, data}
 * where data is base64 of nonce (12 bytes) + AES-256-GCM of the gzipped JSON {contacts, convs, msgs: {conv uid: [message]}}.
 * Everything but data says nothing private: how many chats and messages, when, and the SavChats ID of the account.
 *
 * Bringing one back merges it: a contact, a chat or a message already there stays as it is (the messages have the same uid
 * on every device, so nothing is doubled); a chat with the same person or the same group gets the messages of both.
 */
import { S, api, download, tell } from './store.js';
import { contact, convName, directWith, groupOf, loadMsgs, markRead, mergeMsg, putContact, putConv, save, flush, openMsg } from './data.js';
import { b64, unb64, newUid, openExport, sealExport, isOpen, unlock, awake } from './vault.js';
import { V } from '../../savdrive/assets/vaultcore.js';
import { dialog, fail, h, toast } from './ui.js';
import { t } from './i18n.js';
import { saveBlobToDrive } from './files.js';

export const MIME = 'application/vnd.savchats.archive+json';
export const isSavcha = (name) => /\.savcha$/i.test(name || '');

async function gzip(bytes) {
  if (!('CompressionStream' in window)) return { bytes, z: 0 };
  return { bytes: new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()), z: 1 };
}
async function gunzip(bytes) {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}
const clean = (o) => { const x = { ...o }; delete x.rev; delete x.mark; delete x.st; return x; }; // a message's row id goes in allMsgs
const fileName = (s) => (String(s || 'SavChats').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'SavChats');

/** Every message of a chat, page after page, from the archive. */
async function allMsgs(conv, onPage) {
  const out = [];
  let before;
  V.busy++;
  try {
    for (;;) {
      const r = await api('ch.msgs', null, { conv, before, limit: 200 });
      for (const x of r.items) { const m = await openMsg(x); if (m) out.push(m); }
      awake();
      onPage?.(out.length);
      if (!r.more || !r.items.length) break;
      before = Math.min(...r.items.map((x) => x.id));
    }
  } finally { V.busy--; }
  return out.sort((a, b) => (a.at || 0) - (b.at || 0)).map((m) => { const x = clean(m); delete x.conv; delete x.id; return x; });
}

/** A .savcha of one chat (c) or of everything (no c): the Blob and its name. */
export async function makeSavcha(c, onProgress = () => {}) {
  if (!isOpen() && !(await unlock())) throw Object.assign(new Error('vault_locked'), { code: 'vault_locked', silent: true });
  await flush();
  const convs = c ? [c] : [...S.convs.values()].filter((x) => x.rev);
  const msgs = {};
  let n = 0;
  for (const x of convs) { msgs[x.uid] = await allMsgs(x.uid, (k) => onProgress(n + k)); n += msgs[x.uid].length; }
  const people = new Set(convs.flatMap((x) => (x.type === 'd' ? [x.peer] : x.members || [])));
  const contacts = [...S.contacts.values()].filter((k) => !c || people.has(k.id)).map((k) => { const o = clean(k); delete o.uid; return o; });
  const body = { contacts, convs: convs.map((x) => { const o = clean(x); delete o.draft; return o; }), msgs, prefs: c ? undefined : S.prefs };
  const { bytes, z } = await gzip(new TextEncoder().encode(JSON.stringify(body)));
  const data = b64(await sealExport(bytes));
  const file = { format: 'savcha', version: 1, app: 'SavChats', exported: new Date().toISOString(), scope: c ? 'chat' : 'all', chats: convs.length, messages: n, id: S.me.id, z, data };
  const day = new Date().toISOString().slice(0, 10);
  return { blob: new Blob([JSON.stringify(file)], { type: MIME }), name: `${fileName(c ? convName(c) : 'SavChats')} ${day}.savcha` };
}

/** The window that exports: a chat, or all; downloaded or kept in SavDrive. */
export function exportDialog(c) {
  const bar = h('sav-progress-bar', { indeterminate: true, hidden: true });
  const note = h('small.muted', '');
  let made = null;
  const make = async () => {
    if (made) return made;
    bar.hidden = false;
    try { made = await makeSavcha(c, (n) => { note.textContent = t('export_n', { n }); }); } finally { bar.hidden = true; }
    return made;
  };
  dialog({
    title: t(c ? 'export_chat' : 'export_all'), width: '28rem',
    body: h('div.stack', h('p', t(c ? 'export_chat_t' : 'export_all_t', { name: c ? convName(c) : '' })), h('sav-alert', { variant: 'neutral', appearance: 'soft' }, h('sav-icon', { name: 'lock-keyhole', slot: 'icon' }), t('export_how')), bar, note),
    actions: [{ label: t('cancel') },
      { label: t('save_drive'), icon: 'hard-drive', run: async () => { const x = await make(); await saveBlobToDrive(x.blob, x.name); } },
      { label: t('download'), icon: 'download', primary: true, run: async () => { const x = await make(); download(x.blob, x.name); toast(t('exported'), 'success'); } }],
  });
}

/** A .savcha read: {head, body} (thrown: not a .savcha, made by another account or with another Vault). */
export async function readSavcha(file) {
  let head;
  try { head = JSON.parse(await file.text()); } catch { head = null; }
  if (head?.format !== 'savcha' || typeof head.data !== 'string') throw Object.assign(new Error('ch_not_savcha'), { code: 'ch_not_savcha' });
  if (head.version > 1) throw Object.assign(new Error('ch_savcha_new'), { code: 'ch_savcha_new' });
  if (!isOpen() && !(await unlock())) throw Object.assign(new Error('vault_locked'), { code: 'vault_locked', silent: true });
  const plain = await openExport(unb64(head.data));
  if (!plain) throw Object.assign(new Error(head.id && head.id !== S.me.id ? 'ch_savcha_other' : 'ch_savcha_vault'), { code: head.id && head.id !== S.me.id ? 'ch_savcha_other' : 'ch_savcha_vault' });
  const body = JSON.parse(new TextDecoder().decode(head.z ? await gunzip(plain) : plain));
  return { head, body };
}

/** What a .savcha holds brought into the archive (merged). Returns {chats, messages} added. */
export async function bringIn({ body }, onProgress = () => {}) {
  for (const k of body.contacts || []) {
    if (!k?.id || k.id === S.me.id) continue;
    const old = contact(k.id);
    if (!old) putContact({ ...k });
    else if (!old.pub && k.pub) putContact({ id: k.id, pub: k.pub });
  }
  let chats = 0, messages = 0;
  const touched = [];
  for (const x of body.convs || []) {
    let c = S.convs.get(x.uid) || (x.type === 'd' ? [...S.convs.values()].find((y) => y.type === 'd' && y.peer === x.peer) : x.gid ? groupOf(x.gid) : null);
    if (!c) {
      c = x.type === 'd' ? directWith(x.peer) : { ...x, uid: x.uid || newUid(), rev: 0, mark: 0 };
      if (x.type === 'd') Object.assign(c, { ...x, uid: c.uid, rev: 0, mark: 0 });
      putConv(c);
      chats++;
    }
    const have = new Set((await loadMsgs(c.uid).catch(() => ({ list: [] }))).list.map((m) => m.uid));
    for (const m of body.msgs?.[x.uid] || []) {
      if (!m?.uid || have.has(m.uid)) continue;
      save('m', m.uid, () => m, { conv: c.uid, merge: mergeMsg });
      messages++;
      if (messages % 200 === 0) { await flush(); onProgress(messages); awake(); }
    }
    touched.push(c);
  }
  await flush();
  for (const c of touched) { S.msgs.delete(c.uid); await loadMsgs(c.uid).catch(() => {}); await markRead(c).catch(() => {}); }
  tell('all');
  return { chats, messages };
}

/** A .savcha chosen (or given by SavDrive or another app): read, shown, brought in on Yes. */
export async function importDialog(file) {
  if (!file) {
    const inp = h('input', { type: 'file', accept: '.savcha,' + MIME, hidden: true });
    const f = await new Promise((res) => { inp.addEventListener('change', () => res(inp.files[0] || null)); inp.addEventListener('cancel', () => res(null)); document.body.append(inp); inp.click(); });
    inp.remove();
    if (!f) return;
    file = f;
  }
  let x;
  try { x = await readSavcha(file); } catch (e) { fail(e); return; }
  const bar = h('sav-progress-bar', { indeterminate: true, hidden: true });
  dialog({
    title: t('import_title'), width: '28rem',
    body: h('div.stack', h('p', t('import_t', { chats: x.head.chats || 0, messages: x.head.messages || 0, when: new Date(x.head.exported).toLocaleString() })), h('p.muted.small', t('import_merge')), bar),
    actions: [{ label: t('cancel') }, { label: t('import_go'), primary: true, icon: 'archive-arrow-up', run: async () => { bar.hidden = false; try { const r = await bringIn(x); toast(t('imported', { chats: r.chats, messages: r.messages }), 'success'); } finally { bar.hidden = true; } } }],
  });
}
