/**
 * .savinv files: one invitation (text, look, settings, moments, things to bring), with its guests when asked. A JSON file
 * ({app, version, event}); opening one makes a new draft. Opened from the home, dropped on it, from the files of the
 * device (installed app) or from SavDrive.
 */
import { confirm, fail, h, toast } from './ui.js';
import { t } from './i18n.js';
import { S, api, keep } from './store.js';
import { go } from './account.js';
import { LOCAL_TZ } from './time.js';

const MAX = 8 * 1024 * 1024;
const download = (blob, name) => { const a = h('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); };
const fileName = (title) => (String(title || 'invitation').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 80) || 'invitation') + '.savinv';

export async function saveSavinv(id, withGuests) {
  try {
    const r = await api('inv.export', undefined, { id, guests: withGuests ? 1 : '' });
    download(new Blob([JSON.stringify({ app: 'SavInvites', version: 1, event: r.event })], { type: 'application/vnd.savinvites.invite+json' }), fileName(r.event.title));
  } catch (e) { fail(e); }
}

export async function openFile(file) {
  try {
    if (!file || file.size > MAX) throw Object.assign(new Error('bad_file'), { code: 'bad_file' });
    let d;
    try { d = JSON.parse(await file.text()); } catch { throw Object.assign(new Error('bad_file'), { code: 'bad_file' }); }
    if (d?.app !== 'SavInvites' || !d.event || typeof d.event !== 'object') throw Object.assign(new Error('bad_file'), { code: 'bad_file' });
    const withGuests = Array.isArray(d.event.guests) && d.event.guests.length ? await confirm(t('open_file'), t('import_guests', { n: d.event.guests.length }), t('import_with'), false) : false;
    const r = await api('inv.import', { event: d.event, withGuests, tz: LOCAL_TZ });
    keep(r.event);
    toast(t('imported'), 'success');
    go('#/e/' + r.event.id);
  } catch (e) { fail(e); }
}

export function openFileDialog() {
  const i = h('input', { type: 'file', accept: '.savinv,application/vnd.savinvites.invite+json,application/json' });
  i.addEventListener('change', () => { if (i.files[0]) openFile(i.files[0]); });
  i.click();
}

/** A file given before the app was ready (the files of the device, SavDrive). */
export function openPending() {
  const f = S.pendingFile;
  S.pendingFile = null;
  if (f) openFile(f);
}
