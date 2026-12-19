/** SavMail — the downloads of the attachments: one panel for the whole app (../../assets/savoffice/downloads.js). */
import { btn, errText, h, icon, iconBtn } from './ui.js';
import { getLang, t } from './i18n.js';
import { downloads } from '../../assets/savoffice/downloads.js';

const num = (n) => n.toLocaleString((getLang() === 'it' ? 'it-IT' : 'en-GB'), { maximumFractionDigits: 1 });
const bytes = (n) => (n < 1024 ? n + ' B' : n < 1048576 ? Math.round(n / 1024) + ' KB' : num(n / 1048576) + ' MB');
const panel = downloads({ h, icon, iconBtn, btn, t, bytes, errText, lang: getLang });
/** Items: {name, url, icon} (the size written in a message is of the attachment as it travels: the true one comes with the file) */
export const down = (...items) => panel.add(items);
