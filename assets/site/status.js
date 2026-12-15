/*
 * SavOffice — the service status (status.php): one request to /api/status/, again every minute while the page is open.
 * The checks the server cannot do by itself (and the SavOffice button, which it does not check) are opened by the browser.
 * On a phone the apps are folded, open only where something is wrong; "With problems" shows only those.
 */
(() => {
  const box = document.getElementById('status');
  if (!box) return;
  const d = box.dataset, texts = JSON.parse(d.texts || '{}'), btn = document.getElementById('st-refresh');
  const order = ['down', 'degraded', 'up', 'unknown'];
  const worst = (l) => order.find((s) => l.includes(s)) || 'unknown';
  const tell = (s) => { for (const [k, v] of Object.entries(texts)) if (k && s.startsWith(k)) return s.replace(k, v); return s; };
  const checks = [...box.querySelectorAll('.stchk')];
  const cards = [...box.querySelectorAll('.stapp')];

  const set = (li, status, detail, ms) => {
    li.dataset.status = status;
    li.querySelector('.stl').textContent = d[status];
    li.querySelector('.std').textContent = [status === 'up' ? '' : tell(detail || ''), ms ? ms + ' ms' : ''].filter(Boolean).join(' · ');
  };

  // a page opened by the browser: the same site, so it works on www.savoffice.eu, savoffice.eu and locally
  const look = async (li) => {
    const t = performance.now(), c = new AbortController(), timer = setTimeout(() => c.abort(), 10000);
    try {
      const u = new URL(li.dataset.url, location.href);
      const r = await fetch(location.origin + u.pathname, { cache: 'no-store', signal: c.signal });
      set(li, r.ok ? 'up' : 'down', r.ok ? '' : 'HTTP ' + r.status, Math.round(performance.now() - t));
    } catch {
      set(li, 'down', 'Not reachable');
    }
    clearTimeout(timer);
  };

  // wide screens show every app open; phones one row for each app, open only where something is wrong (or asked for)
  const wide = matchMedia('(min-width: 640.01px)'), touched = new Set();
  const fold = () => cards.forEach((c) => {
    if (!touched.has(c)) c.open = wide.matches || c.id === location.hash.slice(1) || ['down', 'degraded'].includes(c.dataset.status);
  });
  cards.forEach((c) => c.querySelector('summary').addEventListener('click', () => touched.add(c)));
  wide.addEventListener('change', fold);
  fold();

  // "All" or "With problems"
  let only = false;
  const none = box.querySelector('.stnone'), badCount = box.querySelector('.stbad');
  const filter = () => {
    let shown = 0;
    for (const c of cards) { c.hidden = only && !['down', 'degraded'].includes(c.dataset.status); if (!c.hidden) shown++; }
    none.hidden = !(only && !shown);
  };
  for (const b of box.querySelectorAll('.stfilter button')) b.addEventListener('click', () => {
    only = b.dataset.f === 'bad';
    for (const o of box.querySelectorAll('.stfilter button')) o.setAttribute('aria-pressed', String(o === b));
    filter();
  });

  const summary = (time) => {
    for (const c of cards) {
      c.dataset.status = worst([...c.querySelectorAll('li')].map((l) => l.dataset.status));
      c.querySelector('summary .stl').textContent = d[c.dataset.status];
    }
    fold();
    // one status for each check, even when it is shown twice (the foundations and its app)
    const all = [...new Map(checks.map((l) => [l.dataset.id, l.dataset.status])).values()], w = worst(all.filter((s) => s !== 'unknown'));
    const bad = all.filter((s) => s === 'down' || s === 'degraded').length;
    const apps = cards.filter((c) => ['down', 'degraded'].includes(c.dataset.status)).length;
    box.querySelector('.stsum').dataset.status = w;
    document.getElementById('st-title').textContent = w === 'unknown' ? d.checking : bad ? d.some.replace('%d', bad) : d.all;
    badCount.textContent = apps;
    badCount.classList.toggle('on', apps > 0);
    if (time) document.getElementById('st-time').textContent = d.at.replace('%s', new Date(time).toLocaleTimeString(document.documentElement.lang, { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    filter();
  };

  const run = async (refresh) => {
    btn.loading = true;
    try {
      const r = await (await fetch(d.api + (refresh ? '?refresh=1' : ''), { cache: 'no-store' })).json();
      const done = new Set();
      for (const p of Object.values(r.projects || {})) for (const s of p.services) {
        // a check can be in two places (the foundations and its app): both get it
        for (const li of checks.filter((l) => l.dataset.id === s.id)) {
          if (s.status === 'unknown' && li.dataset.url) continue; // the browser looks by itself
          set(li, s.status, s.detail, s.ms);
          done.add(li);
        }
      }
      await Promise.all(checks.filter((li) => li.dataset.url && !done.has(li)).map(look));
      summary(r.checkedAt);
    } catch {
      box.querySelector('.stsum').dataset.status = 'down';
      document.getElementById('st-title').textContent = d.fail;
    }
    btn.loading = false;
  };

  btn.addEventListener('click', () => run(true));
  customElements.whenDefined('sav-button').then(() => run());
  setInterval(() => document.hidden || run(), 60000);
})();
