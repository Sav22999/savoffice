/*
 * /recover/ — brings here what this browser kept for the old address of SavOffice (illerom.eu, until December 2026). A window
 * of the old address (illerom.eu/savoffice/recover.html) hands over a copy; only what is not here yet is added, nothing is
 * replaced and nothing is sent to a server.
 */
(() => {
  const OLD = 'https://www.illerom.eu';
  const go = document.getElementById('go'), out = document.getElementById('out'), T = JSON.parse(document.getElementById('texts').textContent);
  const DBS = { savdocuments: 'docs', savbooks: 'docs', savspreadsheets: 'docs', savpresentations: 'decks', 'savoffice-offline': 'kept' };
  const MERGE = ['savschedules-keys']; // lists that may exist at both addresses: joined
  const req = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const say = (text, bad, state = '') => { out.hidden = false; out.dataset.state = state; out.className = 'out' + (bad ? ' bad' : ''); out.textContent = text; };
  const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);

  function putKeys(keys) {
    let n = 0;
    for (const [k, v] of Object.entries(keys || {})) {
      if (typeof v !== 'string' || !/^(?:sav[a-z]+-|sp-|on_lang$)/.test(k)) continue;
      const have = localStorage.getItem(k);
      const work = /-unsaved-|^sp-pending-|-draft-|^savschedules-keys$|^savsplits-as-/.test(k);
      if (have === null) { localStorage.setItem(k, v); if (work) n++; continue; }
      if (MERGE.includes(k)) try { const a = JSON.parse(v), b = JSON.parse(have); if (isObj(a) && isObj(b)) { const more = Object.keys(a).filter((x) => !(x in b)).length; if (more) { localStorage.setItem(k, JSON.stringify({ ...a, ...b })); n++; } } } catch { /* left as it is */ }
    }
    return n;
  }
  async function putDb(d) {
    const main = DBS[d.name];
    if (!main || !Array.isArray(d.stores)) return 0;
    const here = (await indexedDB.databases?.() || []).find((x) => x.name === d.name);
    const r = indexedDB.open(d.name, Math.max(here?.version || 0, d.version));
    r.onupgradeneeded = () => { for (const s of d.stores) if (!r.result.objectStoreNames.contains(s.name)) r.result.createObjectStore(s.name, { ...(s.keyPath ? { keyPath: s.keyPath } : {}), autoIncrement: !!s.autoIncrement }); };
    const db = await new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('blocked')); });
    let n = 0;
    try {
      for (const s of d.stores) {
        if (!s.rows.length || !db.objectStoreNames.contains(s.name)) continue;
        const tx = db.transaction(s.name, 'readwrite'), st = tx.objectStore(s.name);
        const done = new Promise((ok, no) => { tx.oncomplete = ok; tx.onerror = tx.onabort = () => no(tx.error); });
        const have = new Set((await req(st.getAllKeys())).map(String));
        for (const [k, v] of s.rows) {
          if (have.has(String(k)) || String(k).startsWith('guest-')) continue;
          if (st.keyPath) st.put(v); else st.put(v, k);
          if (s.name === main) n++;
        }
        await done;
      }
    } finally { db.close(); }
    return n;
  }

  let win = null, timer = 0, busy = false;
  const stop = () => { clearInterval(timer); go.removeAttribute('disabled'); busy = false; };
  addEventListener('message', async (e) => {
    if (e.origin !== OLD || !win || e.source !== win) return;
    if (e.data?.savoffice === 'ready') { win.postMessage({ savoffice: 'give' }, OLD); return; }
    if (e.data?.savoffice === 'error') { win.close(); stop(); say(T.error + ' (' + e.data.text + ')', true, 'error'); return; }
    if (e.data?.savoffice !== 'data' || busy) return;
    busy = true;
    try {
      let docs = 0;
      for (const d of e.data.dbs || []) docs += await putDb(d);
      const work = putKeys(e.data.keys);
      say(docs || work ? T.done.replace('{d}', docs).replace('{w}', work) : T.none, false, docs || work ? 'done' : 'none');
    } catch (x) { say(T.error + ' (' + (x?.message || x) + ')', true, 'error'); }
    win.close(); stop();
  });
  go.addEventListener('click', () => {
    win = window.open(OLD + '/savoffice/recover.html', 'savoffice-recover', 'popup,width=480,height=360');
    if (!win) { say(T.blocked, true, 'error'); return; }
    go.setAttribute('disabled', ''); say(T.wait); busy = false;
    const t0 = Date.now();
    timer = setInterval(() => { if (busy) return; if (win.closed || Date.now() - t0 > 60000) { stop(); say(T.closed, true, 'error'); } }, 700);
  });
})();
