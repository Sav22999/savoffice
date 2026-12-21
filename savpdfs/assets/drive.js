/**
 * The PDFs of SavPdfs live in SavDrive (in its folder "SavPdfs", or where they already were when opened from it): this
 * talks to SavDrive on the same site, with its own cookie, as ../../assets/savoffice/savoffice.js does (auth.me gives the
 * token, every POST carries it). Used by the home to keep the file of SavDrive in step with the list: rename, trash,
 * restore, show it in SavDrive. Nothing here asks anything: when SavDrive cannot be reached, the call fails quietly.
 */
const root = new URL('../../', import.meta.url);
const api = (r) => new URL('savdrive/api/?r=' + r, root).href;
let me = null;

/** The account of SavDrive in this browser, when it can use the drive: {csrf}, or null. */
export const driveMe = (fresh) => ((fresh || !me) ? (me = fetch(api('auth.me'), { credentials: 'same-origin', cache: 'no-store' }).then((r) => r.json()).then((d) => (d.user?.activated ? d : null)).catch(() => null)) : me);

/** A POST to SavDrive (a Blob goes as it is: a piece of an upload). query: more of the address; signal: to stop it. */
export async function drivePost(r, body, { query = '', signal } = {}) {
  const d = await driveMe();
  if (!d) throw Object.assign(new Error('no_drive'), { code: 'no_drive' });
  const raw = body instanceof Blob;
  let res;
  try {
    res = await fetch(api(r) + query, { method: 'POST', credentials: 'same-origin', cache: 'no-store', signal, headers: { 'Content-Type': raw ? 'application/octet-stream' : 'application/json', 'X-CSRF-Token': d.csrf }, body: raw ? body : JSON.stringify(body) });
  } catch (e) {
    if (signal?.aborted) throw Object.assign(new Error('aborted'), { code: 'aborted', silent: true });
    throw Object.assign(new Error('network'), { code: 'network' });
  }
  const x = await res.json().catch(() => ({ ok: false, error: 'server' }));
  if ((!res.ok && x.error !== 'offset') || (x.ok === false && x.error !== 'offset')) throw Object.assign(new Error(x.error || 'server'), { code: x.error || 'server', data: x });
  return x;
}
const post = (r, body) => drivePost(r, body);
/** What SavDrive tells every app (auth.config): how many files an upload sends at the same time (Admin of SavDrive). */
let cfg = null;
export const driveConfig = () => (cfg ||= fetch(api('auth.config'), { credentials: 'same-origin', cache: 'no-store' }).then((r) => r.json()).catch(() => ({})));

/** Renames the file of SavDrive of a PDF: a .savpdf there stays a .savpdf (the name in SavPdfs ends in .pdf). */
export const driveRename = (id, name) => post('node.rename', { id, name: /\.savpdf$/i.test(linkedName(id)) ? name.replace(/\.pdf$/i, '') + '.savpdf' : name });
const linkedName = (id) => { try { return Object.values(JSON.parse(localStorage.getItem('savoffice-drive-links') || '{}') || {}).find((l) => l?.id === id)?.name || ''; } catch { return ''; } };
export const driveTrash = (id) => post('node.trash', { ids: [id] });
export const driveRestore = (id) => post('node.restore', { ids: [id] });

/**
 * The revision of the content of SavDrive the copy of this browser holds (file.get X-SavDrive-Rev, or the answer of a
 * save), by the key of the PDF: a save over the file sends it, and SavDrive refuses it when somebody saved meanwhile.
 */
const REVS = 'savpdfs-revs';
export const revOf = (key) => { try { return (JSON.parse(localStorage.getItem(REVS) || '{}') || {})[key] || ''; } catch { return ''; } };
export function setRev(key, rev) {
  if (!key || !rev) return;
  try { const all = JSON.parse(localStorage.getItem(REVS) || '{}') || {}; all[key] = rev; const ks = Object.keys(all); if (ks.length > 3000) delete all[ks[0]]; localStorage.setItem(REVS, JSON.stringify(all)); } catch { /* private mode */ }
}

/** The file of SavDrive a PDF of this browser is linked to (SavOffice keeps the links: localStorage savoffice-drive-links). */
export function linkedDriveId(key) {
  try { return (JSON.parse(localStorage.getItem('savoffice-drive-links') || '{}') || {})['savpdfs:' + key]?.id || null; } catch { return null; }
}

/** SavDrive opened on the folder that holds the file (in a new tab). */
export async function showInDrive(id) {
  const w = window.open('about:blank', '_blank');
  let to = new URL('savdrive/', root).href;
  try {
    const r = await fetch(api('node.info') + '&id=' + encodeURIComponent(id), { credentials: 'same-origin', cache: 'no-store' }).then((x) => x.json());
    const parent = r.info?.path?.[r.info.path.length - 1]?.id;
    to += parent ? '#/f/' + encodeURIComponent(parent) : '#/';
  } catch { /* SavDrive itself */ }
  if (w) { w.opener = null; w.location.href = to; } else location.href = to;
}
