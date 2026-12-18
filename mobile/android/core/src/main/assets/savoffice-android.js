/*
 * SavOffice for Android — given to every page of https://www.savoffice.eu before its own scripts (SavOfficeActivity,
 * WebViewCompat.addDocumentStartJavaScript). What the WebView lacks, done by the app through window.SavOfficeAndroid:
 *   window.SavOfficeDesktop  read by the SavOffice button (../../../../../assets/savoffice/savoffice.js), as in SavOffice
 *                            for Mac: the grid lists the apps installed on the device and opens each one as its own app;
 *                            "All the apps" lists them all, with Google Play for the missing ones
 *   window.launchQueue       the files opened with the app ("Open with", "Share") reach the page as in an installed web
 *                            app: launchQueue.setConsumer(fn) gets {files: [{getFile}]}, one file at a time
 *   <a download>             a file made by the page (blob: or data:) goes to the app, which asks where to keep it
 *   window.print()           the printing of Android (a printer, or "Save as PDF")
 *   navigator.share()        the share sheet of Android
 */
(() => {
  if (window.top !== window || window.__savofficeAndroid) return;
  const A = window.SavOfficeAndroid;
  if (!A) return;
  window.__savofficeAndroid = true;
  const call = (f, ...a) => { try { return A[f](...a.map((x) => (x == null ? '' : String(x)))); } catch { return null; } };
  const parse = (s, d) => { try { return s ? JSON.parse(s) : d; } catch { return d; } };

  // ---------------------------------------------------------------- the other apps of the suite
  const installed = () => parse(call('installed'), []);
  window.SavOfficeDesktop = Object.freeze({
    platform: 'android',
    get installed() { return installed(); },
    installedNow: installed,
    open: (slug) => Promise.resolve(call('open', slug)),
    toolbox: () => Promise.resolve(call('toolbox')),
    orderChanged: () => Promise.resolve(),
    // the uploads going on in the page ({left, n, sent, size} or null): the screen stays on meanwhile
    uploads: (st) => { call('uploads', st && st.left > 0 ? '1' : ''); },
  });

  // ---------------------------------------------------------------- files opened with the app
  let consumer = null;
  const waiting = [];
  const asParams = (f) => ({
    files: [{
      kind: 'file', name: f.name,
      getFile: () => fetch(f.url, { cache: 'no-store', credentials: 'same-origin' })
        .then((r) => { if (!r.ok) throw new Error('The file could not be read'); return r.blob(); })
        .then((b) => new File([b], f.name, { type: f.type || b.type || '', lastModified: f.mtime || Date.now() })),
    }],
  });
  const take = () => {
    for (const f of parse(call('takeFiles'), [])) {
      const p = asParams(f);
      if (consumer) { try { consumer(p); } catch (e) { console.error(e); } } else waiting.push(p);
    }
  };
  window.__savofficeFiles = take; // called by the app when a file arrives with the page already open
  const queue = Object.freeze({
    setConsumer(fn) {
      if (typeof fn !== 'function') return;
      consumer = fn;
      while (waiting.length) { try { fn(waiting.shift()); } catch (e) { console.error(e); } }
      take();
    },
  });
  Object.defineProperty(window, 'launchQueue', { configurable: true, enumerable: true, get: () => queue });

  // ---------------------------------------------------------------- files made by the page
  const asBase64 = (blob) => new Promise((ok, ko) => {
    const fr = new FileReader();
    fr.onload = () => ok(String(fr.result).split(',')[1] || '');
    fr.onerror = () => ko(fr.error);
    fr.readAsDataURL(blob);
  });
  // read and sent a piece at a time, so a file of several GB never sits whole in the page or in the app (which writes the
  // pieces into a file of its own); 3 MB is a multiple of 3, so the base64 of each piece has no padding in the middle
  const PIECE = 3 * 1048576;
  const send = async (blob, name) => {
    if (call('saveBegin', name || 'file', blob.type || 'application/octet-stream', blob.size) !== 'ok') return; // no room: the app said so
    try {
      for (let at = 0; at < blob.size; at += PIECE) {
        if (call('saveFile', await asBase64(blob.slice(at, at + PIECE))) !== 'ok') return; // dropped by the app (full)
      }
    } catch (e) {
      call('saveCancel');
      throw e;
    }
    call('saveEnd');
  };
  // one file at a time: the pieces of two files must not mix
  let saving = Promise.resolve();
  const save = (blob, name) => {
    const p = saving.then(() => send(blob, name));
    saving = p.catch(() => {});
    return p;
  };
  window.__savofficeSave = save;
  window.__savofficeSavesBig = true; // read by the pages: files of any size can be saved (older apps kept them in memory)
  const nameOf = (a) => a.getAttribute('download') || decodeURIComponent((a.pathname || '').split('/').pop() || '') || 'file';
  /** a link that downloads a file of the page (blob: or data:): kept by the app; true when it took it */
  const grab = (a) => {
    if (!a || !a.hasAttribute || !a.hasAttribute('download')) return false;
    const href = a.href || '';
    if (!/^(blob|data):/i.test(href)) return false;
    fetch(href).then((r) => r.blob()).then((b) => save(b, nameOf(a))).catch((e) => console.error(e));
    return true;
  };
  document.addEventListener('click', (e) => {
    const a = e.target && e.target.closest ? e.target.closest('a[download]') : null;
    if (a && grab(a)) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
  // a.click() on a link that is not in the page (the usual way to download): no click reaches the document
  const click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () { if (grab(this)) return; return click.call(this); };

  // ---------------------------------------------------------------- printing and sharing
  window.print = () => { call('print', document.title || ''); };
  if (!navigator.share) {
    const share = async (d = {}) => {
      const files = Array.isArray(d.files) ? d.files : [];
      if (files.length) { for (const f of files) await save(f, f.name); return; }
      if (call('share', d.title || '', d.text || '', d.url || '') !== 'ok') throw new DOMException('Share failed', 'AbortError');
    };
    Object.defineProperty(navigator, 'share', { configurable: true, value: share });
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: (d = {}) => !!(d.url || d.text || d.title || (d.files && d.files.length)) });
  }
})();
