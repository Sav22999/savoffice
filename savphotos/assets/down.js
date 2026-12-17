/** SavPhotos — the downloads: one panel for the whole app (../../assets/savoffice/downloads.js), for photos, albums (ZIP) and the Vault. */
import { btn, bytes, errText, h, icon, iconBtn } from './ui.js';
import { getLang, t } from './i18n.js';
import { downloads } from '../../assets/savoffice/downloads.js';
import { S } from './store.js';

// as many files at a time as the uploads (Admin › Settings of SavDrive, auth.config)
const panel = downloads({ h, icon, iconBtn, btn, t, bytes, lang: getLang, parallel: () => S.config?.upParallel,
  errText: (e) => (e.code === 'empty' ? t('zip_empty') : e.code === 'too_big' ? t('zip_too_big') : errText(e)) });
/** Items: {name, url | make, size?, zip?, video?} */
export const down = (...items) => panel.add(items.map((x) => ({ ...x, icon: x.zip ? 'file-archive' : x.video ? 'film' : 'image' })));
