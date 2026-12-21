/**
 * Reporting somebody (DSA art. 16): a chat of two, a group, or some of their messages. Nothing of a chat can be read by
 * the server, so a report carries only what the person chooses to show the administrators: the messages ticked in the
 * window, opened here in this browser and sent as plain text with report.add (api/index.php, the shared moderation of
 * ../../identity/moderation.php), with who wrote them and when, the names of their files and, only if chosen, the small
 * previews of the pictures (never the files themselves, never their keys). The window says so, and shows what will go.
 * A master reads it in SavOffice Admin (../review.php), can block the account in every app and stop it from writing here.
 * A message that came franked (crypto.js frankBody) also carries what proves it: its body, its key and the commitment the
 * server signed when it delivered it (m.fr); the server checks them and the master reads it as verified. The others (sent
 * by an older SavChats, or one's own) go as this browser shows them, marked not verifiable.
 *
 * Blocking without reporting stays in this browser: the contact, sealed in the archive (blocked), the server never knows.
 */
import { reportDialog } from '../../assets/savoffice/report.js';
import { S, api } from './store.js';
import { getLang, t } from './i18n.js';
import { errText, h, put, toast } from './ui.js';
import { contact, filesOf, fmtId, loadMsgs, nameOf, pubOf, putContact } from './data.js';
import { ownerOf } from './sync.js';
import { labelOf, wordsOf } from './files.js';

const SHOWN = 80; // the last messages of the chat that can be ticked

/** The words of a message as the administrators will read them: its text, or what it is (a poll, a position, a file…). */
const words = (m) => {
  const w = wordsOf(m);
  const text = String(m.text || '').trim();
  if (m.t === 'poll' && m.poll) return t('poll') + ': ' + (m.poll.q || '') + '\n' + (m.poll.opts || []).map((o) => '• ' + (o?.text || '')).join('\n');
  return [w, text].filter(Boolean).join('\n') || labelOf(m) || '';
};
const when = (at) => new Date(at || 0).toLocaleString(getLang() === 'it' ? 'it-IT' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/**
 * The Report window for a chat (c), from one of its messages (m) or from the chat. Who is reported: in a chat of two, the
 * other person; in a group, who wrote the message, otherwise the owner of the group.
 */
export async function reportChat(c, m = null) {
  const who = c.type === 'd' ? c.peer : m && !m.me ? m.from : ownerOf(c);
  if (!who || who === S.me.id) { toast(t('report_self'), 'warning'); return; }
  let box = S.msgs.get(c.uid);
  try { box = await loadMsgs(c.uid); } catch { /* offline: the ones in memory */ }
  const all = (box?.list || []).filter((x) => x.t !== 'sys' && !x.del && x.st !== 'failed' && (words(x) || filesOf(x).length));
  const list = all.slice(-SHOWN);
  if (m && !list.includes(m)) list.push(m);
  const ticked = new Set(m ? [m.uid] : []);
  const withPics = h('sav-switch', { size: 'sm' }, t('report_pics'));
  const count = h('p.small.repcount');
  const sum = () => put(count, ticked.size ? t('report_count', { n: ticked.size }) : t('report_none'));
  const rows = list.map((x) => {
    const cb = h('sav-checkbox', { checked: ticked.has(x.uid) || null },
      h('span.reprow', h('span.rephd', h('b', x.me ? t('you') : nameOf(x.from)), ' ', h('small.muted', when(x.at)), ' ',
        x.me ? null : h('small', { class: x.fr ? 'repok' : 'muted', title: t(x.fr ? 'report_ok_t' : 'report_nok_t') }, x.fr ? '✓ ' + t('report_ok') : t('report_nok'))), h('span.reptx', words(x).slice(0, 400)),
        filesOf(x).length ? h('small.muted', filesOf(x).map((f) => f.name || labelOf(x)).join(' · ').slice(0, 200)) : null));
    cb.addEventListener('change', () => { if (cb.checked) ticked.add(x.uid); else ticked.delete(x.uid); sum(); });
    return cb;
  });
  const k = contact(who);
  const block = k?.blocked ? null : h('sav-checkbox', { checked: c.type === 'd' || null }, t('report_block', { who: nameOf(who) }));
  sum();
  const extra = h('div.repbox',
    h('div.repwho', t('report_who'), ' ', h('b', nameOf(who)), ' ', h('small.muted', 'SavChats ' + fmtId(who))),
    list.length ? [h('div.replist', rows), count, withPics] : h('p.small.muted', t('report_nomsgs')),
    block, block ? h('small.muted', t('report_block_t')) : null);
  reportDialog({
    signedIn: true, width: '38rem', what: c.type === 'g' ? c.name || t('group') : nameOf(who),
    intro: t('report_intro'), extra,
    send: async ({ reason, note }) => {
      const pics = !!withPics.checked;
      const picked = list.filter((x) => ticked.has(x.uid));
      const msgs = picked.map((x) => ({
        from: x.me ? S.me.id : x.from, at: x.at, text: words(x).slice(0, 20000), edited: x.edited ? 1 : undefined,
        // what a file is, never its key: the administrators cannot open the file, only see its name (and its small preview)
        files: filesOf(x).map((f) => ({ name: f.name || '', mime: f.mime || f.type || '', size: f.size || 0, thumb: pics && typeof f.thumb === 'string' ? f.thumb : undefined })),
        // what proves it (franking): the body as sent, its key, the commitment signed by the server and when
        fr: x.fr && !x.me ? { body: x.fr.body, fk: x.fr.fk, cm: x.fr.cm, tag: x.fr.tag, ts: x.fr.ts } : undefined,
      }));
      const names = {};
      for (const id of new Set([who, ...picked.map((x) => (x.me ? null : x.from)).filter(Boolean)])) names[id] = nameOf(id);
      try {
        await api('report.add', { kind: c.type === 'g' ? 'group' : 'chat', who, reason, note, msgs, names, group: c.type === 'g' ? c.name || '' : undefined, members: c.type === 'g' ? (c.members || []).length : undefined });
      } catch (e) { throw Object.assign(new Error(errText(e)), { code: e.code, status: e.status }); }
      if (block?.checked) await putContact({ id: who, blocked: true, ...(k ? {} : { pub: pubOf(who, c), level: 1 }) });
    },
  });
}
