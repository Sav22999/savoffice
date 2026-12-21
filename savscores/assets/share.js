/**
 * Sharing a score with a link (as the general access of the other apps of SavOffice): only its owner, or anybody with the
 * link (?s=<id>), who can look at it, listen to it, download it and copy it among their own scores, never change it. The
 * link stays the same: turned off and on again, it works again. The Catalogue (catalog.js) is the other way, for everybody.
 */
import { btn, copyText, dialog, errText, fail, h, icon, put, toast } from './ui.js';
import { t } from './i18n.js';
import { api } from './store.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';

/** The link of a score: the copy that a device can share in its own sheet, the address otherwise. */
export async function shareLink(url, title) {
  if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ title, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  copyText(url, t('link_copied'));
}

/** o: {id, title, publish?: () => «Publish to the Catalogue», onChange?(shared)} */
export async function shareDialog(o) {
  const body = h('div.share.scshare', skeleton('panel', { n: 3 }));
  dialog({ title: t('sh_title', { x: o.title || t('untitled') }), width: '34rem', cls: 'sharedlg', body, actions: [{ label: t('done') }] });
  let busy = false;
  const set = async (on) => {
    if (busy) return;
    busy = true;
    try { const d = await api('sc.share', { id: o.id, on }); draw(d); o.onChange?.(d.shared); toast(t(on ? 'sh_on' : 'sh_off'), 'success'); } catch (e) { fail(e); } finally { busy = false; }
  };
  function draw(d) {
    const access = h('sav-radio-group', { value: d.shared ? 'link' : 'private', class: 'access', 'aria-label': t('sh_who') },
      h('sav-radio', { value: 'private' }, h('span.acc', icon('lock'), h('span', h('b', t('sh_private')), h('small', t('sh_private_t'))))),
      h('sav-radio', { value: 'link' }, h('span.acc', icon('globe'), h('span', h('b', t('sh_link')), h('small', t('sh_link_t'))))));
    access.addEventListener('change', () => set(access.value === 'link'));
    put(body,
      d.suspended ? h('sav-alert', { variant: 'danger', open: true }, icon('ban', { slot: 'icon' }), h('b', t('sh_suspended')), d.note ? h('div.small', d.note) : null) : null,
      h('section', h('h3', t('sh_who')), access),
      d.shared ? h('div.linkrow', h('code', d.url), btn(t('copy_link'), { icon: 'link', size: 'sm', appearance: 'outline', onclick: () => shareLink(d.url, o.title) }),
        btn(t('sh_look'), { icon: 'external-link', size: 'sm', appearance: 'ghost', href: d.url, target: '_blank' })) : null,
      h('p.muted.small', t('sh_same')),
      o.publish ? h('p.muted.small', t('sh_catalog'), ' ', h('a', { href: '#', onclick: (e) => { e.preventDefault(); document.querySelectorAll('sav-dialog').forEach((x) => x.hide?.()); o.publish(); } }, t('pub_menu'))) : null);
  }
  try { draw(await api('sc.share', { id: o.id })); } catch (e) { put(body, h('sav-alert', { variant: 'danger', open: true }, errText(e))); }
}
