/**
 * A cache of the PDFs in this browser (IndexedDB "savpdfs", store "files"), never shown nor managed by the person: the PDFs
 * live in SavDrive, and the copy here only makes them open at once and without a connection. Each file is kept up to
 * MAX_ONE; all together up to ROOM: the files opened least recently make room. At sign-out every copy is deleted.
 */
export const ROOM = 500;

const DB = 'savpdfs', STORE = 'files';
export const MAX_ONE = 200 * 1024 * 1024;
const MB = 1024 * 1024;

let opening = null;
function db() {
  if (!('indexedDB' in window)) return Promise.reject(Object.assign(new Error('no_idb'), { code: 'no_idb' }));
  return (opening ||= new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { const s = r.result.createObjectStore(STORE, { keyPath: 'key' }); s.createIndex('at', 'at'); };
    r.onsuccess = () => res(r.result);
    r.onerror = () => { opening = null; rej(r.error); };
  }));
}
/** One transaction: fn(store) -> a request (its result is given back) or nothing. */
async function run(mode, fn) {
  const d = await db();
  return new Promise((res, rej) => {
    const tx = d.transaction(STORE, mode), st = tx.objectStore(STORE);
    let out;
    const req = fn(st);
    if (req) req.onsuccess = () => { out = req.result; };
    tx.oncomplete = () => res(out);
    tx.onerror = tx.onabort = () => rej(tx.error || new Error('idb'));
  });
}

/** What is kept, without the files themselves: [{key, name, size, at}] */
export async function keptList() {
  try {
    const all = [];
    await run('readonly', (st) => { const c = st.openCursor(); c.onsuccess = () => { const x = c.result; if (!x) return; const { key, name, size, at } = x.value; all.push({ key, name, size, at }); x.continue(); }; });
    return all;
  } catch { return []; }
}
export const keptSize = async () => (await keptList()).reduce((a, x) => a + (x.size || 0), 0);

/** The file kept for this key ({key, name, size, at, blob}), or null. */
export async function getKept(key) {
  try {
    const x = await run('readonly', (st) => st.get(key));
    if (x) run('readwrite', (st) => st.put({ ...x, at: Date.now() })).catch(() => {}); // opened now: the last to go
    return x || null;
  } catch { return null; }
}
export async function hasKept(keys) {
  const have = new Set((await keptList()).map((x) => x.key));
  return keys.filter((k) => have.has(k));
}

/**
 * Keeps a file on this device. limit: the room for all of them (MB). Gives back false when it is too large to keep (or the
 * browser has no room): the file still opens, it is only not kept.
 */
export async function keep(key, name, blob, limit = 500) {
  const room = Math.max(50, +limit || 500) * MB;
  if (!blob || blob.size > Math.min(MAX_ONE, room)) return false;
  try {
    // the files opened least recently make room
    const list = (await keptList()).filter((x) => x.key !== key).sort((a, b) => a.at - b.at);
    let used = list.reduce((a, x) => a + (x.size || 0), 0);
    while (list.length && used + blob.size > room) { const x = list.shift(); used -= x.size || 0; await forget(x.key); }
    await run('readwrite', (st) => st.put({ key, name, size: blob.size, at: Date.now(), blob }));
    return true;
  } catch { return false; }
}

export const forget = (key) => run('readwrite', (st) => st.delete(key)).catch(() => {});
export const forgetAll = () => run('readwrite', (st) => st.clear()).catch(() => {});
