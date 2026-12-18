/**
 * SavOffice — the downloads, in a panel like the one of the uploads (uppanel.js): SavDrive (files, folders as ZIP, the Vault,
 * the pages of the links), SavPhotos and SavMail. What each one has received, Stop for one or all, Try again, Save again.
 *
 *   const down = downloads({ h, icon, iconBtn, btn, t, bytes, errText, lang });   // the helpers of the app; t: collapse, expand
 *   down.add([{ name, url, size?, icon?, zip?, after? }]);   // read from the server: url is an attachment of this site
 *   down.add([{ name, make: ({ signal, onProgress }) => Blob, size?, icon? }]);   // made here (a file of the Vault decrypted)
 *   downloads({ …, parallel: () => 4 })   // how many files arrive at the same time (1–10), asked again at each start
 *   down.busy()   // something is still going on
 *
 * The files are read by the page (2 at a time, or as many as parallel() says: the number chosen in Admin; the others wait) and then given to the browser to be saved ONE AT A
 * TIME: when the browser, or SavOffice for the computer, asks where to save each file, the next one waits for the answer.
 * Starting them all together was the trouble: the questions came one over the other and only the first file was saved.
 *
 * saveFile(blob, name) is the same queue alone, for what is already here (SavConverter and SavCompresser save many results
 * in a row): it resolves when the file was handed over and the question, if there was one, is closed.
 *
 * Too big for one ZIP (more than 4 GB or 65,000 files: the server says so, &check=1, savdrive/lib/zipstream.php zip_serve):
 * where the browser can write into a folder of the computer (Chrome, Edge, SavOffice for the computer) the person chooses one
 * and the files are written there one by one, inside a folder with the name of the ZIP (&list=1, &file=); tried again, what
 * is already there whole is skipped. Elsewhere it comes as several ZIPs of whole files, «Name (1 of 3).zip»… (&part=).
 *
 * Memory: the big files are written in the private storage of the site while they arrive (OPFS), the others are kept in pieces
 * the browser can put on the disk. What is too big for this browser (phones above all) is handed to the browser as a link,
 * which downloads it on its own: the panel says so. The files stay available for «Save again» until the panel is closed; what comes
 * from the Vault is forgotten as soon as it is saved.
 */
import { duration, eta } from './eta.js';
import { upPanel } from './uppanel.js';

const W = {
  going: ['Downloading {n}…', 'Scaricamento di {n}…'], saving: ['Saving…', 'Salvataggio…'],
  done_1: ['1 downloaded', '1 scaricato'], done: ['{n} downloaded', '{n} scaricati'], none: ['Nothing downloaded', 'Nessun download riuscito'],
  elapsed: ['{t} elapsed', '{t} trascorsi'], left: ['about {t} left', 'circa {t} alla fine'], left_wait: ['working out the time left…', 'calcolo del tempo rimanente…'],
  stop_all: ['Cancel all', 'Annulla tutto'], stop: ['Cancel', 'Annulla'], close: ['Close', 'Chiudi'], again: ['Save again', 'Salva di nuovo'], retry: ['Try again', 'Riprova'],
  choose: ['Choose where to save it', 'Scegli dove salvarlo'], ready: ['Ready: it is saved after the one before it', 'Pronto: si salva dopo quello prima'],
  preparing: ['Preparing the ZIP…', 'Preparazione dello ZIP…'],
  paused: ['The server asks to slow down: it goes on by itself in a moment', 'Il server chiede di rallentare: riprende da solo tra poco'],
  handed: ['The browser downloads it: find it among its downloads', 'Lo scarica il browser: lo trovi tra i suoi download'],
  cancelled: ['Cancelled', 'Annullato'], more: ['and {n} more', 'e altri {n}'],
  big_dir: ['Too big for one ZIP: choose where to save it, as a folder', 'Troppo grande per un solo ZIP: scegli dove salvarlo, come cartella'], pick: ['Choose the folder', 'Scegli la cartella'],
  into: ['{n} of {m} files', '{n} di {m} file'], in_dir: ['Saved as a folder, “{name}”', 'Salvato come cartella, «{name}»'], part: ['{name} ({k} of {n})', '{name} ({k} di {n})'],
  err_dir_some: ['{n} files were not saved: try again (what is there already is skipped)', '{n} file non sono stati salvati: riprova (quelli già salvati vengono saltati)'],
  err_dir_denied: ['The browser did not let it write in that folder', 'Il browser non ha permesso di scrivere in quella cartella'],
  err_rate_limited: ['The server is refusing too many requests: try again later', 'Il server rifiuta troppe richieste: riprova più tardi'],
  err_not_found: ['Not available any more', 'Non è più disponibile'], err_network: ['The connection was interrupted', 'La connessione si è interrotta'], err_space: ['Not enough space in this browser', 'Spazio insufficiente in questo browser'],
};
const MB = 1048576, MAX_ROWS = 300, SHORT = 15000, DIR = 'savoffice-downloads';
const PHONE = /Android|iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const IN_ANDROID = !!window.SavOfficeAndroid; // the Android app: no folders, it asks where to keep each file
const OLD_ANDROID = IN_ANDROID && !window.__savofficeSavesBig; // its versions before the saving in pieces keep the files in memory
/** Whether this browser can write a folder of files into a folder of the computer the person chooses. */
const DIRS = !PHONE && !IN_ANDROID && typeof window.showDirectoryPicker === 'function';
/** A name a folder of the computer takes (Windows refuses <>:"|?* and names ending in a dot or a space). */
const safe = (s) => String(s || '').replace(/[<>:"|?*\\/\x00-\x1f]/g, '_').replace(/[. ]+$/, '').trim() || '_';
/** The most kept by the page without the storage of the site, and from how much the storage is used. */
const KEEP_MAX = OLD_ANDROID ? 40 * MB : PHONE ? 300 * MB : 2000 * MB, DISK_FROM = 64 * MB;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const err = (code) => Object.assign(new Error(code), { code });

// ------------------------------------------------------------------ saving, one at a time

// asks: whether this browser asks where to save each file (null: not known yet). It is seen only with the person on the page; that
// it does not ask is remembered, so the files that arrive while they are elsewhere are saved at once
const NOASK = 'savoffice-saves-alone', kept = (v) => { try { if (v === undefined) return localStorage.getItem(NOASK) === '1'; if (v) localStorage.setItem(NOASK, '1'); else localStorage.removeItem(NOASK); } catch { /* private mode */ } return false; };
let turn = Promise.resolve(), asks = kept() ? false : null, pressed = false, quietUntil = 0;
/** How long the question may take to appear: the first one of the system is slow (more than a second on a Mac). */
const SLOW = 3500, KNOWN = 1200;
const here = () => !document.hidden && document.hasFocus();
/** Until the person is back on the page (its window takes the focus again when the question of the browser is closed). */
const back = () => new Promise((res) => {
  if (here()) return res();
  const look = () => { if (here()) { clearInterval(iv); removeEventListener('focus', look); document.removeEventListener('visibilitychange', look); res(); } };
  const iv = setInterval(look, 1000);
  addEventListener('focus', look);
  document.addEventListener('visibilitychange', look);
});
/** A link pressed, then the wait: the page losing the focus means that the browser is asking where to save the file. */
async function press(href, name, onAsk, least = 0) {
  // it asks (or it may have asked just now): the question of this one must find the person here, not come over another one
  if (asks || (asks === null && pressed)) await back();
  pressed = true;
  const was = here();
  let lost = false, wake = null;
  const blur = () => { lost = true; wake?.(); }, hide = () => { if (document.hidden) blur(); };
  addEventListener('blur', blur);
  document.addEventListener('visibilitychange', hide);
  quietUntil = Date.now() + 4000; // following a link of a download is not leaving the page
  const a = Object.assign(document.createElement('a'), { href, download: name || '' });
  document.body.append(a);
  a.click();
  a.remove();
  const wait = Math.max(least, asks === false ? KNOWN : SLOW);
  await Promise.race([sleep(wait), new Promise((r) => { wake = r; if (lost) r(); })]);
  removeEventListener('blur', blur);
  document.removeEventListener('visibilitychange', hide);
  if (was) { asks = lost; kept(!lost); }
  if (was && lost) { onAsk?.(); await back(); await sleep(400); }
}
const inTurn = (fn) => { const p = turn.then(fn); turn = p.catch(() => {}); return p; };

/** A file of the page given to the browser to be saved, after the ones before it. before(): its turn has come (false: no more). */
export function saveFile(blob, name, { before, onAsk } = {}) {
  return inTurn(async () => {
    if (before?.() === false) return false;
    const url = URL.createObjectURL(blob);
    try { await press(url, name, onAsk); } finally { setTimeout(() => URL.revokeObjectURL(url), 300000); }
    return true;
  });
}
/** A link of the site followed by the browser, after the ones before it (its answer must begin before the next one leaves). */
const saveLink = (url, name, { before, onAsk } = {}) => inTurn(async () => { if (before?.() === false) return false; await press(url, name, onAsk, 4000); return true; });

// ------------------------------------------------------------------ receiving

/** The private storage of the site, when this browser can write files there; what an old page left behind is deleted. */
const disk = (async () => {
  try {
    if (PHONE || !window.FileSystemFileHandle?.prototype?.createWritable) return null;
    const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle(DIR, { create: true });
    for await (const name of dir.keys()) if (!(Date.now() - parseInt(name, 10) < 86400000)) dir.removeEntry(name).catch(() => {});
    return dir;
  } catch { return null; }
})();
const room = async () => { try { const e = await navigator.storage.estimate(); return e.quota - e.usage; } catch { return 0; } };

/** Where the bytes of a file go while they arrive: {add, blob, drop}; null when it is too big for this browser. */
async function store(size) {
  const dir = size >= DISK_FROM ? await disk : null;
  if (dir && await room() > size * 1.05) {
    const name = `${Date.now()}-${Math.random().toString(36).slice(2)}`, f = await dir.getFileHandle(name, { create: true }), w = await f.createWritable();
    return { add: (b) => w.write(b), blob: async () => { await w.close(); return f.getFile(); }, drop: async () => { try { await w.abort(); } catch { /* closed */ } dir.removeEntry(name).catch(() => {}); } };
  }
  if (size > KEEP_MAX) return null;
  let parts = [], some = [], n = 0, all = 0;
  const pack = () => { if (some.length) parts.push(new Blob(some)); some = []; n = 0; };
  return {
    add: (b) => { all += b.length; if (all > KEEP_MAX) throw err('space'); some.push(b); n += b.length; if (n > 16 * MB) pack(); },
    blob: async () => { pack(); return new Blob(parts, { type: 'application/octet-stream' }); }, drop: async () => { parts = some = []; },
  };
}

/**
 * fetch for the downloads: at most 50 new requests a minute for each file that may arrive together (the pace of the uploads),
 * and a 429 of the hosting stops them all for a while, then the request is sent again (onPause: true while it waits).
 */
let atOnce = () => 2, pauseUntil = 0, learned = Infinity;
const starts = [], MINUTE = 60000;
async function paced(url, { signal, headers, onPause, tries = 8 } = {}) {
  for (let n = 1; ; n++) {
    for (;;) {
      signal?.throwIfAborted();
      const now = Date.now(), most = Math.min(learned, 50 * Math.max(2, atOnce()));
      while (starts.length && starts[0] < now - MINUTE) starts.shift();
      const wait = Math.max(pauseUntil - now, starts.length >= most ? starts[starts.length - most] + MINUTE - now : 0);
      if (wait <= 0) break;
      onPause?.(true);
      await sleep(Math.min(wait, 500)); // in short steps: Cancel is heard at once
    }
    onPause?.(false);
    starts.push(Date.now());
    const res = await fetch(url, { credentials: 'same-origin', cache: 'no-store', signal, headers });
    if (res.status !== 429 || n >= tries) return res;
    res.body?.cancel().catch(() => {});
    const ra = parseInt(res.headers.get('Retry-After') || '', 10);
    learned = Math.max(100, Math.min(learned, Math.floor(starts.filter((x) => x > Date.now() - MINUTE).length * 0.8)));
    pauseUntil = Math.max(pauseUntil, Date.now() + (ra > 0 ? ra * 1000 : Math.min(MINUTE, 5000 * 2 ** (n - 1))));
  }
}

/** The error of an answer: its code, or what its number says. */
async function refused(res) {
  let code = '';
  if (/json/.test(res.headers.get('Content-Type') || '')) code = (await res.json().catch(() => null))?.error || '';
  return err(res.status === 429 ? 'rate_limited' : code || (res.status === 404 || res.status === 403 ? 'not_found' : 'server'));
}

/** Reads q.url into a file of the page; null when the browser has to do it (too big). */
async function receive(q, draw) {
  const signal = q.abort.signal, ask = (headers) => paced(q.url, { signal, headers, onPause: (v) => { if (q.paused !== v) { q.paused = v; draw(); } } });
  if (q.size > KEEP_MAX && !(await disk)) return null; // known before asking
  let res;
  try { res = await ask(); } catch (e) { throw signal.aborted ? e : err('network'); }
  q.onStart?.(); // its answer has come (the parts after the first one may start: see tooBig)
  if (!res.ok) throw await refused(res);
  const total = res.headers.get('Content-Encoding') ? 0 : Number(res.headers.get('Content-Length')) || 0;
  if (total) q.size = total;
  q.started = true;
  const box = await store(total || q.size || 0);
  if (!box) { q.ctrl = null; res.body?.cancel().catch(() => {}); return null; }
  q.sent = 0;
  let tries = 0;
  const ranges = total > 0 && /bytes/.test(res.headers.get('Accept-Ranges') || '');
  try {
    for (;;) {
      try {
        const r = res.body.getReader();
        for (;;) {
          const { done, value } = await r.read();
          if (done) break;
          await box.add(value);
          q.sent += value.length;
          draw();
        }
        if (total && q.sent !== total) throw err('network');
        break;
      } catch (e) {
        if (signal.aborted) throw e;
        if (e.code === 'space' || e.name === 'QuotaExceededError') throw err('space');
        // the connection fell: a file goes on from where it was (a ZIP is made while it travels, it cannot)
        for (;;) {
          if (!ranges || q.sent >= total || ++tries > 6) throw err('network');
          await sleep(1000 * tries);
          if (signal.aborted) throw e;
          try { res = await ask({ Range: `bytes=${q.sent}-` }); } catch { continue; }
          if (res.status === 206 && (res.headers.get('Content-Range') || '').startsWith(`bytes ${q.sent}-`) && res.headers.get('Content-Range').endsWith('/' + total)) break;
          throw err('network');
        }
      }
    }
    const blob = await box.blob();
    q.drop = box.drop;
    return blob;
  } catch (e) { await box.drop(); throw e; }
}

// ------------------------------------------------------------------ the panel

export function downloads({ h, icon, iconBtn, btn, t, bytes, errText = null, lang = () => document.documentElement.lang, parallel = null }) {
  if (parallel) atOnce = () => { const n = Math.round(Number(parallel())); return n >= 1 && n <= 10 ? n : 2; };
  const tr = (k, v = {}) => W[k][String(lang() || '').startsWith('it') ? 1 : 0].replace(/\{(\w+)\}/g, (m, x) => v[x] ?? m);
  const panel = upPanel({ h, icon, iconBtn, btn, t }), pace = eta({ windowMs: 60000, minMs: 4000 });
  /** {key, name, url | make, size, sent, state: wait | run | ready | done | error, note, blob, abort} */
  const list = [];
  let n = 0, start = 0, running = 0, hideT = 0;
  const live = (q) => q.state === 'wait' || q.state === 'run' || q.state === 'ready' || q.state === 'pick'; // pick: waits for its folder
  const busy = () => list.some(live);
  const ORDER = { pick: 0, ready: 0, run: 1, wait: 2, error: 3, done: 4 };

  /** Everything the panel knows goes: the files kept for «Save again» too. */
  function clear() { clearTimeout(hideT); for (const q of list) forget(q); list.length = 0; draw(); }
  function forget(q) { q.blob = null; const d = q.drop; q.drop = null; if (d) setTimeout(d, q.saved ? 300000 : 0); } // (the browser may still be copying it)
  const cancel = (q) => { if (!live(q)) return; q.abort.abort(); q.state = 'error'; q.note = tr('cancelled'); forget(q); draw(); };
  const say = (e) => (W['err_' + e?.code] ? tr('err_' + e.code, e) : errText ? errText(e) : tr('err_network'));

  function timing() {
    const all = list.filter((q) => q.state !== 'error'), got = all.reduce((s, q) => s + (q.sent || 0), 0);
    const unknown = all.some((q) => live(q) && !q.size), total = all.reduce((s, q) => s + Math.max(q.size || 0, q.sent || 0), 0);
    pace.add(got);
    const left = unknown ? null : pace.left(total - got);
    return { bar: unknown && all.length > 1 ? { value: all.filter((q) => !live(q)).length, max: all.length } : { value: got, max: total || 1 },
      time: [tr('elapsed', { t: duration((Date.now() - start) / 1000, lang()) }), left != null ? tr('left', { t: duration(left, lang()) }) : unknown || total > got ? tr('left_wait') : ''].filter(Boolean).join(' · ') };
  }
  function rowNote(q) {
    if (q.state === 'done') return q.dir ? tr('in_dir', { name: q.dirName }) : q.handed ? tr('handed') : bytes(q.size || q.sent || 0);
    if (q.state === 'pick') return tr('big_dir');
    if (q.state === 'run' && q.dir && q.count) return tr('into', { n: q.got, m: q.count }) + ' · ' + bytes(q.sent || 0) + ' / ' + bytes(q.size || 0);
    if (q.state === 'error') return q.note;
    if (q.state === 'ready') return q.asking ? tr('choose') : q.turn ? tr('saving') : tr('ready');
    if (q.state === 'run' && q.paused) return tr('paused');
    // the server is listing what goes into the ZIP, or the length is not known: words in the place of a bar that stands still
    if (q.state === 'run' && !q.sent && q.zip) return tr('preparing');
    if (q.state === 'run' && q.sent && !q.size) return bytes(q.sent);
    return null;
  }
  function draw() {
    if (!list.length) { panel.draw(null); start = 0; pace.reset(); return; }
    const left = list.filter(live).length, done = list.filter((q) => q.state === 'done').length;
    const now = left ? timing() : null, all = [...list].sort((a, b) => ORDER[a.state] - ORDER[b.state]);
    panel.draw({
      title: left ? tr('going', { n: left }) : done ? tr(done === 1 ? 'done_1' : 'done', { n: done }) : tr('none'),
      time: now?.time, bar: now?.bar,
      actions: left ? [{ key: 'stop', label: tr('stop_all'), run: () => list.forEach(cancel) }] : [{ key: 'close', icon: 'x', label: tr('close'), run: clear }],
      rows: all.slice(0, MAX_ROWS).map((q) => ({
        key: q.key, name: q.name, state: q.state === 'ready' || q.state === 'pick' ? 'prep' : q.state, sent: q.sent, size: q.size, note: rowNote(q),
        icon: q.state === 'done' ? 'check-circle' : q.state === 'error' ? 'alert-circle' : q.icon || 'download',
        cancel: live(q) && !q.turn ? { label: tr('stop'), run: () => cancel(q) } : null,
        act: q.state === 'pick' ? { label: tr('pick'), run: () => pick(q) } : q.state === 'error' ? { label: tr('retry'), run: () => again(q) } : q.state === 'done' && (q.blob || q.handed) ? { label: tr('again'), run: () => (q.handed ? again(q) : give(q)) } : null,
      })),
      more: all.length > MAX_ROWS ? tr('more', { n: all.length - MAX_ROWS }) : '',
    });
  }
  setInterval(() => { if (list.length) draw(); }, 1000);
  // a reload or a closed tab while files are arriving: the browser asks first
  addEventListener('beforeunload', (e) => { if (busy() && Date.now() > quietUntil) { e.preventDefault(); e.returnValue = ''; } });

  /** q.blob to the browser (or its link, when the browser has to download it), in its turn. */
  async function give(q, link = false) {
    q.state = 'ready';
    q.turn = q.asking = false;
    draw();
    const o = { before: () => { if (q.state !== 'ready') return false; q.turn = true; draw(); }, onAsk: () => { q.asking = true; draw(); } };
    const ok = link ? await saveLink(q.url, q.name, o) : await saveFile(q.blob, q.name, o);
    q.turn = q.asking = false;
    if (!ok) return;
    q.state = 'done';
    q.handed = link;
    q.saved = true;
    if (q.make) forget(q);
    draw();
    q.after?.();
    run();
    over();
  }
  /** All over, quickly and well, with the person still here: the panel goes by itself. */
  function over() {
    if (busy() || list.some((q) => q.state === 'error') || Date.now() - start > SHORT) return;
    clearTimeout(hideT);
    hideT = setTimeout(() => { if (!busy() && document.hasFocus() && !document.querySelector('.upanel:hover, .upanel:focus-within')) clear(); }, 9000);
  }
  function again(q) { forget(q); if (!q.part) q.plan = null; Object.assign(q, { state: 'wait', sent: 0, note: '', handed: false, saved: false, abort: new AbortController() }); clearTimeout(hideT); if (!list.some((x) => x !== q && live(x))) { start = Date.now(); pace.reset(); } draw(); run(); }

  // ---------------------------------------------------------------- too big for one ZIP
  /** What a ZIP of the server will be (&check=1), asked once: {bytes, parts: [{files, bytes, one}]}. */
  const plan = (q) => (q.plan ||= paced(q.url + '&check=1', { signal: q.abort.signal }).then(async (r) => { const d = await r.json().catch(() => null); if (!d?.ok) throw err(d?.error || 'server'); return d; }));
  const big = (d) => Array.isArray(d?.parts) && (d.parts.length > 1 || !!d.parts[0]?.one);
  /** Too big for one ZIP: it waits for a folder of the computer (DIRS), or becomes its parts, in its place in the list. */
  function tooBig(q, d) {
    q.size = d.bytes || q.size;
    if (DIRS) { q.state = 'pick'; draw(); return; }
    const base = q.name.replace(/\.zip$/i, ''), all = d.parts.length;
    // the first part goes alone: a link that counts its downloads counts that one, and the others follow it for free
    let first;
    const started = new Promise((r) => { first = r; });
    const parts = d.parts.map((p, i) => ({ ...(i ? { wait1: started } : { onStart: first }), name: p.one ? p.one.split('/').pop() : tr('part', { name: base, k: i + 1, n: all }) + '.zip', url: q.url + '&part=' + (i + 1),
      size: p.bytes, zip: !p.one, icon: q.icon, part: true, plan: Promise.resolve({ ok: true, bytes: p.bytes, parts: [{ one: null }] }),
      key: 'd' + ++n, sent: 0, state: 'wait', abort: new AbortController() }));
    list.splice(list.indexOf(q), 1, ...parts);
    draw();
  }
  /** The folder of the computer it goes into, chosen by the person (the press of the button is what lets the browser ask). */
  async function pick(q) {
    let dir;
    try { dir = await window.showDirectoryPicker({ id: 'savoffice-downloads', mode: 'readwrite', startIn: 'downloads' }); } catch { return; } // closed: it waits
    if (q.state !== 'pick') return;
    Object.assign(q, { dir, state: 'wait', note: '' });
    draw();
    run();
  }
  /** The files of q, one by one, into a folder with its name inside the folder chosen; a file already there whole is skipped. */
  async function toFolder(q) {
    const signal = q.abort.signal;
    const r = await paced(q.url + '&list=1', { signal });
    if (!r.ok) throw await refused(r);
    const files = (await r.json()).files || [];
    q.dirName = safe(q.name.replace(/\.zip$/i, ''));
    let top;
    try {
      if (await q.dir.requestPermission?.({ mode: 'readwrite' }) === 'denied') throw err('dir_denied');
      top = await q.dir.getDirectoryHandle(q.dirName, { create: true });
    } catch (e) { throw e.code ? e : err('dir_denied'); }
    Object.assign(q, { size: files.reduce((s, f) => s + f.s, 0), sent: 0, count: files.length, got: 0, started: true });
    draw();
    const dirs = new Map([['', Promise.resolve(top)]]);
    const dirOf = (parts) => {
      const key = parts.join('/');
      if (!dirs.has(key)) dirs.set(key, dirOf(parts.slice(0, -1)).then((d) => d.getDirectoryHandle(safe(parts[parts.length - 1]), { create: true })));
      return dirs.get(key);
    };
    const failed = [];
    const save = async (f) => {
      const parts = f.p.split('/'), name = safe(parts.pop()), d = await dirOf(parts);
      try { if ((await (await d.getFileHandle(name)).getFile()).size === f.s) { q.sent += f.s; q.got++; draw(); return; } } catch { /* not there yet */ }
      const fh = await d.getFileHandle(name, { create: true });
      for (let tries = 1; ; tries++) {
        const w = await fh.createWritable();
        let got = 0;
        try {
          const res = await paced(q.url + '&file=' + encodeURIComponent(f.p), { signal });
          if (!res.ok) throw await refused(res);
          const rd = res.body.getReader();
          for (;;) {
            const { done, value } = await rd.read();
            if (done) break;
            await w.write(value);
            got += value.length;
            q.sent += value.length;
            draw();
          }
          await w.close();
          q.got++;
          draw();
          return;
        } catch (e) {
          q.sent -= got;
          await w.abort().catch(() => {});
          if (signal.aborted) throw e;
          if (e.code === 'not_found' || e.code === 'rate_limited' || tries >= 3) { failed.push(f.p); return; }
          await sleep(1500 * tries);
        }
      }
    };
    // the first file alone (a link that counts its downloads counts that one, and the others follow it for free)
    let i = 0;
    if (files.length) await save(files[i++]);
    const worker = async () => { while (i < files.length) { if (signal.aborted) throw err('cancelled'); await save(files[i++]); } };
    await Promise.all(Array.from({ length: Math.max(1, Math.min(atOnce(), files.length)) }, worker));
    if (failed.length) throw Object.assign(err('dir_some'), { n: failed.length });
  }

  async function one(q) {
    try {
      // a folder, an album… made into a ZIP by the server: too big for one, it waits for a folder or becomes its parts
      if (q.zip && q.url && !q.make && !q.dir && big(await plan(q))) { if (q.state === 'run') tooBig(q, await plan(q)); return; }
      if (q.dir) {
        await toFolder(q);
        if (q.state !== 'run') return;
        Object.assign(q, { state: 'done', saved: true, handed: false });
        draw();
        q.after?.();
        over();
        return;
      }
      if (q.wait1) await q.wait1; // the first part has started (or ended)
      const blob = q.make ? await q.make({ signal: q.abort.signal, onProgress: (s) => { q.sent = s; draw(); } }) : await receive(q, draw);
      if (q.state !== 'run') { q.blob = blob; forget(q); return; } // cancelled meanwhile
      if (blob) { q.blob = blob; q.sent = q.size = blob.size; }
      give(q, !blob); // (not awaited: while a question is open the others go on arriving)
    } catch (e) {
      if (q.state !== 'run') return;
      q.state = 'error';
      q.note = q.abort.signal.aborted || e.name === 'AbortError' ? tr('cancelled') : say(e);
      draw();
    } finally { q.onStart?.(); }
  }
  /** More than two together only while what is arriving, or waits to be saved, is not too much for this browser. */
  const fits = () => running < 2 || list.reduce((s, q) => s + (q.state === 'run' || q.state === 'ready' ? q.size || 0 : 0), 0) < KEEP_MAX;
  function run() {
    while (running < atOnce() && fits()) {
      const q = list.find((x) => x.state === 'wait');
      if (!q) return;
      q.state = 'run';
      running++;
      draw();
      one(q).finally(() => { running--; run(); });
    }
  }
  /**
   * How big the ZIPs will be, asked at once (&check=1: the server only adds up what goes into them): the time left is about all
   * the files, those still waiting too. One at a time, those that wait first (who is travelling says it by itself); what cannot
   * become a ZIP (empty, too big) is known before its turn.
   */
  async function weigh(items) {
    for (const q of [...items.filter((x) => x.state === 'wait'), ...items]) {
      if (!q.zip || !q.url || q.size || !live(q)) continue;
      try {
        const d = await plan(q);
        if (!q.size) q.size = d.bytes || 0;
        if (big(d) && q.state === 'wait') tooBig(q, d);
        draw();
      } catch (e) {
        if (e.code && e.code !== 'server' && q.state === 'wait') { q.state = 'error'; q.note = say(e); draw(); }
        q.plan = null; // asked again in its turn
      }
    }
  }
  return {
    busy,
    add(items) {
      clearTimeout(hideT);
      if (!busy()) { clear(); start = Date.now(); pace.reset(); }
      const added = items.map((x) => ({ ...x, key: 'd' + ++n, sent: 0, state: 'wait', abort: new AbortController() }));
      list.push(...added);
      draw();
      run();
      weigh(added);
      requestAnimationFrame(() => panel.raise());
    },
  };
}
