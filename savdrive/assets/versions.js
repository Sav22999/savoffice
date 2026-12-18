/**
 * The versions of a file in SavDrive: the window shared with SavPhotos (../../assets/savoffice/versions.js), whose
 * versions are looked at with the preview of SavDrive; and the earlier versions of all the files deleted, from Settings.
 */
import { bytes, confirm, dialog, drop, empty, fail, h, icon, iconBtn, put, toast } from './ui.js';
import { getLang, t } from './i18n.js';
import { api, request, thumbUrl, versionUrl } from './store.js';
import { KIT, kindOf } from './preview.js';
import { down } from './down.js';
import { versionsDialog as shared } from '../../assets/savoffice/versions.js';

/** Where the preview of an earlier version comes from: its own address (src), read here when needed. */
const VSOURCE = {
  url: (x) => x.src,
  thumb: (x) => x.small || '',
  text: async (x, big) => {
    const whole = x.size <= (big ? 400000 : 60000);
    const r = await request(x.src, { credentials: 'same-origin', cache: 'no-store', headers: whole ? {} : { Range: `bytes=0-${big ? 199999 : 3999}` } }, { lo: !big });
    if (!r.ok && r.status !== 206) throw new Error('preview');
    return { text: await r.text(), whole };
  },
};

/**
 * The window of the versions of the file x. changed(item, answer): the file got another content (item: a version
 * restored), or the space changed (a version deleted); live: the file is not in the trash.
 */
export function versionsDialog(x, { changed, live = true } = {}) {
  return shared(x, {
    ui: { bytes, confirm, dialog, drop, empty, fail, h, icon, iconBtn, put, toast }, lang: getLang, api, url: versionUrl,
    current: (y, at) => (/^image\//.test(y.mime || '') ? thumbUrl(y.id, at) : ''), kind: kindOf,
    look: (f, bar) => KIT.open({ files: [f], index: 0, source: VSOURCE, info: (ff, pd) => bar(() => pd.hide()) }),
    down: (item) => down(item), changed: (r, restored) => changed?.(restored ? r.item : null, r), live,
  });
}

/** The earlier versions of all the files of the account deleted (the ones kept for ever stay): after asking. */
export async function clearVersions(done) {
  if (!(await confirm(t('ver_clear_q'), t('ver_clear_t'), t('ver_clear')))) return;
  try {
    const r = await api('versions.clear', {});
    toast(t('ver_cleared', { n: r.deleted }), 'success');
    done?.(r);
  } catch (e) { fail(e); }
}
