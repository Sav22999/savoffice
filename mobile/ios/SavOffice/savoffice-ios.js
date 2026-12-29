/*
 * SavOffice for iPhone and iPad: given to every page of https://www.savoffice.eu before its own scripts (PageController).
 * The pages already know the apps of the suite for the other systems, so nothing changes in them:
 *   window.SavOfficeDesktop  the SavOffice button lists all the apps and opens each one in its own page; "All the apps" goes
 *                            back to the grid
 *   window.SavOfficeAndroid  only the Vault opened with the face or the finger, in the words of the app for Android, which
 *                            say what happens here too (savdrive/assets/vaultkeys.js)
 *   window.launchQueue       the files opened with the app, as in an installed web app
 *   window.print()           the printing of iOS
 * Downloads (<a download> too), navigator.share and the choice of files are the ones of WKWebView.
 * SUITE and VAULT are written by the app before this script.
 */
(() => {
  if (window.top !== window || location.origin !== 'https://www.savoffice.eu' || window.__savofficeIos) return;
  const H = window.webkit?.messageHandlers?.savoffice;
  if (!H) return;
  const call = (name, args) => H.postMessage({ name, ...args });
  const PIECE = 3 * 1048576;
  const to64 = (b) => { let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); return btoa(s); };
  const from64 = (t) => { const s = atob(t), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; };

  // ---------------------------------------------------------------- the other apps of the suite
  window.SavOfficeDesktop = Object.freeze({
    platform: 'ios',
    get installed() { return [...SUITE]; },
    installedNow: () => [...SUITE],
    open: (slug) => call('open', { slug: String(slug) }),
    toolbox: () => call('home'),
    orderChanged: () => Promise.resolve(),
    // the uploads going on in the page ({left, …} or null): the screen stays on meanwhile
    uploads: (st) => { call('uploads', { on: !!(st && st.left > 0) }); },
  });

  // ---------------------------------------------------------------- the Vault with Face ID or Touch ID
  let vault = VAULT; // {can, id}
  window.__savofficeIos = {
    vault: (v) => { vault = v; },
    files: () => take(),
    // RC4 of the system, for the PDFs with the oldest protections (savpdfs/assets/crypt.js): [[key, bytes], …] → [bytes, …]
    async rc4(list) {
      const out = [];
      for (let i = 0; i < list.length;) {
        const part = [];
        for (let n = 0; i < list.length && (!part.length || n + list[i][1].length < PIECE); i++) { part.push(list[i].map(to64)); n += list[i][1].length; }
        out.push(...(await call('rc4', { list: part })).map(from64));
      }
      return out;
    },
  };
  const answer = (n, p) => p.then((r) => window.__savofficeBio?.(n, r.status, r.data), () => window.__savofficeBio?.(n, 'failed', ''));
  window.SavOfficeAndroid = Object.freeze({
    bioState: (id) => (!vault.can ? '' : id && id === vault.id ? 'on' : 'off'),
    bioKeep: (n, id, secret, title, cancel) => { answer(n, call('vaultKeep', { id, secret, title, cancel })); },
    bioOpen: (n, id, title, cancel) => { answer(n, call('vaultOpen', { id, title, cancel })); },
    bioForget: () => { vault = { ...vault, id: '' }; call('vaultForget'); },
  });
  window.__savofficeSavesBig = true; // files of any size can be saved: the page never keeps them in memory

  // ---------------------------------------------------------------- files opened with the app
  let consumer = null;
  const waiting = [];
  const read = async (f) => {
    const parts = [];
    for (let at = 0; at < f.size; at += PIECE) {
      parts.push(from64(await call('readFile', { id: f.id, at, size: PIECE })));
    }
    return new File(parts, f.name, { type: f.type, lastModified: f.mtime });
  };
  const give = (p) => { try { consumer(p); } catch (e) { console.error(e); } };
  const take = async () => {
    for (const f of await call('takeFiles')) {
      const p = { files: [{ kind: 'file', name: f.name, getFile: () => read(f) }] };
      if (consumer) give(p); else waiting.push(p);
    }
  };
  const queue = Object.freeze({
    setConsumer(fn) {
      if (typeof fn !== 'function') return;
      consumer = fn;
      while (waiting.length) give(waiting.shift());
      take();
    },
  });
  Object.defineProperty(window, 'launchQueue', { configurable: true, enumerable: true, get: () => queue });

  // ---------------------------------------------------------------- the colour of the page, for the clock over it
  const dot = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
  let last = '';
  const colour = () => {
    for (const el of [document.body, document.documentElement]) {
      const c = el && getComputedStyle(el).backgroundColor;
      if (!c) continue;
      dot.clearRect(0, 0, 1, 1);
      dot.fillStyle = c;
      dot.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = dot.getImageData(0, 0, 1, 1).data;
      if (a < 230) continue;
      if (last !== c) { last = c; call('colour', { rgb: [r, g, b] }); }
      return;
    }
  };
  let soon = 0;
  const look = () => { clearTimeout(soon); soon = setTimeout(colour, 300); }; // after a change of colour with a transition
  addEventListener('DOMContentLoaded', () => {
    colour();
    const seen = new MutationObserver(look);
    for (const el of [document.documentElement, document.body]) seen.observe(el, { attributes: true });
  });
  addEventListener('load', look);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', look);

  // ---------------------------------------------------------------- printing, and no invitation to donate
  window.print = () => { call('print', { title: document.title || '' }); };
  // the rules of the App Store about payments outside it: the invitations of assets/savoffice/savoffice.js are not shown
  const style = document.createElement('style');
  style.textContent = '.so-ask, .so-give { display: none !important; }';
  (document.head || document.documentElement).append(style);
})();
