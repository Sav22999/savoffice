/**
 * Invitation links: a link that starts a chat with this account, for a while (1, 7 or 30 days) and for some people (one,
 * ten, or anybody who has it), taken back at any moment. Unlike the link with the ID (#/add/<ID>), it can be given to a
 * group of people or put on a page without handing out the ID for ever: when it ends, it opens nothing.
 *
 *   #/i/<secret>?k=<hash of the key>   the server keeps only the SHA-256 of the secret (ch_invites); who opens the link gets
 *   the SavChats ID and the public key of who made it (ch.invite.use), and this browser checks that key against the hash
 *   the link carries, so not even the server could put another key in its place. Contacts added so are at level 2 (added).
 * The links themselves are kept only here, in the settings of the archive (sealed with the Vault): Copy works on every
 * device of the account, while the server cannot give them back.
 */
import { S, api } from './store.js';
import { getLang, t } from './i18n.js';
import { btn, copyText, dialog, empty, fail, h, iconBtn, put, segmented, toast } from './ui.js';
import { contact, directWith, nameOf, pref, setPrefs } from './data.js';
import { keyHash } from './crypto.js';
import { go } from './account.js';
import { isOpen, unlock } from './vault.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';

const linkOf = (token, k) => new URL(`#/i/${token}?k=${k}`, location.href.split('#')[0]).href;
const when = (iso) => new Date(iso).toLocaleString(getLang() === 'it' ? 'it-IT' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

async function shareLink(url) {
  const text = t('inv_share_text');
  if (navigator.share) { try { await navigator.share({ title: 'SavChats', text, url }); return; } catch (e) { if (e?.name === 'AbortError') return; } }
  copyText(url, t('link_copied'));
}

/** The links of this account: made, copied again, taken back. */
export async function invitesDialog() {
  if (!(isOpen() || (await unlock()))) return;
  const k = await keyHash(S.me.pub);
  const tokens = () => ({ ...(pref('invTok') || {}) });
  const list = h('div.invlist');
  const days = segmented(t('inv_days'), '7', [['1', '=' + t('inv_d1'), t('inv_d1')], ['7', '=' + t('inv_d7'), t('inv_d7')], ['30', '=' + t('inv_d30'), t('inv_d30')]], () => {}, { show: true });
  const uses = segmented(t('inv_uses'), '1', [['1', '=' + t('inv_u1'), t('inv_u1')], ['10', '=' + t('inv_u10'), t('inv_u10')], ['0', '=' + t('inv_u0'), t('inv_u0')]], () => {}, { show: true });
  const made = h('div.invmade');
  const draw = (invites) => {
    // the links the server no longer has are forgotten here too
    const tok = tokens(), ids = new Set(invites.map((x) => String(x.id)));
    if (Object.keys(tok).some((id) => !ids.has(id))) setPrefs({ invTok: Object.fromEntries(Object.entries(tok).filter(([id]) => ids.has(id))) });
    put(list, invites.length ? invites.map((x) => {
      const secret = tok[x.id];
      const state = x.live ? t('inv_until', { d: when(x.expires) }) : new Date(x.expires) <= new Date() ? t('inv_expired') : t('inv_used_up');
      return h('div.prow2.invrow', h('sav-icon', { name: 'link', class: x.live ? '' : 'muted' }),
        h('div.grow', h('b', x.max ? t('inv_uses_n', { n: x.uses, m: x.max }) : t('inv_uses_any', { n: x.uses })), h('small.muted', state)),
        x.live && secret ? iconBtn('copy', t('copy'), () => copyText(linkOf(secret, k), t('link_copied'))) : null,
        x.live && secret ? iconBtn('share-2', t('share_link'), () => shareLink(linkOf(secret, k))) : null,
        iconBtn('trash', t('inv_drop'), async () => { try { draw((await api('ch.invite.drop', { id: x.id })).invites); toast(t('inv_dropped'), 'success'); } catch (e) { fail(e); } }));
    }) : empty('link', t('inv_none'), t('inv_none_t')));
  };
  const create = btn(t('inv_new'), { icon: 'plus', variant: 'primary', onclick: async () => {
    create.loading = true;
    try {
      const r = await api('ch.invite.new', { days: +days.value, uses: +uses.value });
      await setPrefs({ invTok: { ...tokens(), [r.id]: r.token } });
      const url = linkOf(r.token, k);
      put(made, h('sav-alert', { variant: 'success', appearance: 'soft', open: true }, h('sav-icon', { name: 'link', slot: 'icon' }), h('div.stack', h('b', t('inv_made')),
        h('sav-input', { value: url, readonly: true, size: 'sm', 'aria-label': t('inv_link') }),
        h('div.prow.wrap', btn(t('copy'), { size: 'sm', icon: 'copy', onclick: () => copyText(url, t('link_copied')) }), btn(t('share_link'), { size: 'sm', icon: 'share-2', onclick: () => shareLink(url) })))));
      draw(r.invites);
    } catch (e) { fail(e); } finally { create.loading = false; }
  } });
  dialog({ title: t('inv_title'), width: '34rem', cls: 'medlg',
    body: h('div.stack', h('p.muted', t('inv_t')), h('div.prow.wrap.invopts', days, uses), h('div', create), made, h('sav-divider'), h('b', t('inv_yours')), list),
    actions: [{ label: t('close'), primary: true }] });
  put(list, skeleton('rows', { head: false, n: 3 }));
  try { draw((await api('ch.invites')).invites); } catch (e) { put(list, h('p.muted.small', t('err_' + (e.code || 'server')))); }
}

/** #/i/<secret>?k=…: the link of somebody opened here: their key checked against the link, the contact added, the chat open. */
export async function openInvite(token, k) {
  if (!(isOpen() || (await unlock()))) { go('#/'); return; }
  try {
    const r = await api('ch.invite.use', { token });
    if (r.me) { toast(t('inv_yours_open'), 'primary'); go('#/'); return; }
    if (!k || (await keyHash(r.pub)) !== k) throw Object.assign(new Error('ch_invite_key'), { code: 'ch_invite_key' });
    const was = contact(r.id);
    if (was && !was.trashed && was.pub === r.pub) { go('#/c/' + directWith(r.id).uid); return; }
    const { addById } = await import('./contacts.js');
    const c = await addById(r.id);
    if (c.pub !== r.pub) throw Object.assign(new Error('ch_invite_key'), { code: 'ch_invite_key' });
    toast(t('contact_added', { who: nameOf(c.id) }), 'success');
    go('#/c/' + directWith(c.id).uid);
  } catch (e) { fail(e); go('#/'); }
}
