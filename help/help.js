/*
 * SavOffice — the script of the guide (../help.php): the icons of the page for SavComponents (nothing is asked to another
 * site), the search while typing, the stars at the foot of an article, the place of the reader in "On this page", and the
 * Edit link for the administrators. Everything works without it too: the search is a form, the rest is extra.
 */
(() => {
  const it = document.documentElement.lang === 'it';
  const T = (i, e) => (it ? i : e);
  const API = '/help/api/';
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  // the icons of sav-icon, sav-rating, sav-alert…: from the page (the drawings of the apps, help/icons.json)
  const reg = () => {
    const box = document.getElementById('help-icons');
    if (!box || !window.Sav?.registerIcon) return false;
    try { for (const [k, v] of Object.entries(JSON.parse(box.textContent))) window.Sav.registerIcon(k, v); } catch { /* the page still works */ }
    return true;
  };
  if (!reg()) addEventListener('load', reg, { once: true });

  const post = (r, body) => fetch(`${API}?r=${r}`, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    .then((x) => x.json().then((j) => (x.ok ? j : Promise.reject(j))));

  // ---------------------------------------------------------------- the search while typing
  for (const form of document.querySelectorAll('form.hsearch')) {
    const input = form.querySelector('sav-input');
    const live = form.querySelector('.hlive');
    if (!input || !live) continue;
    let timer = 0, asked = 0, sel = -1;
    const close = () => { live.hidden = true; sel = -1; };
    const links = () => [...live.querySelectorAll('a')];
    const mark = (i) => { const l = links(); sel = (i + l.length) % l.length; l.forEach((a, k) => a.setAttribute('aria-selected', String(k === sel))); l[sel]?.scrollIntoView({ block: 'nearest' }); };
    const run = async () => {
      const q = (input.value || '').trim();
      if (q.length < 2) return close();
      const n = ++asked;
      const params = new URLSearchParams({ r: 'search', q, lang: form.dataset.lang || (it ? 'it' : 'en') });
      if (form.dataset.scope) params.set('in', form.dataset.scope);
      let res;
      try { res = await fetch(`${API}?${params}`).then((x) => x.json()); } catch { return; }
      if (n !== asked) return;
      const all = `/help/?${new URLSearchParams({ q, ...(form.dataset.scope ? { in: form.dataset.scope } : {}), ...(new URLSearchParams(location.search).get('lang') ? { lang: form.dataset.lang } : {}) })}`;
      live.innerHTML = res.results?.length
        ? res.results.map((x) => `<a href="${esc(x.url)}"><span class="happ"><img src="${esc(x.icon)}" alt="">${esc(x.appName)} · ${esc(x.category)}</span><b>${esc(x.title)}</b><span class="snip">${x.snippet}</span></a>`).join('')
          + `<a class="hall" href="${esc(all)}">${T('Tutti i risultati', 'All the results')} (${res.total})</a>`
        : `<p class="hnone">${T('Nessun articolo trovato: prova con altre parole.', 'No articles found: try other words.')}</p>`;
      live.hidden = false;
      sel = -1;
    };
    input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(run, 200); });
    input.addEventListener('focus', () => { if (live.innerHTML && (input.value || '').trim().length > 1) live.hidden = false; });
    form.addEventListener('keydown', (e) => {
      if (live.hidden) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); mark(sel + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); mark(sel - 1); }
      else if (e.key === 'Escape') close();
      else if (e.key === 'Enter' && sel >= 0) { e.preventDefault(); links()[sel].click(); }
    });
    document.addEventListener('click', (e) => { if (!form.contains(e.target)) close(); });
    // sav-input sends the form with Enter like a native field; make sure it does
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && sel < 0 && (input.value || '').trim()) { e.preventDefault(); form.requestSubmit ? form.requestSubmit() : form.submit(); } });
  }

  // ---------------------------------------------------------------- the stars
  const rate = document.querySelector('.hrate');
  const art = document.querySelector('article.hbody');
  if (rate && art) {
    const key = `savoffice-help:${art.dataset.app}/${art.dataset.slug}`;
    const stars = rate.querySelector('sav-rating');
    const more = rate.querySelector('.hmore');
    const thanks = rate.querySelector('.hthanks');
    const stat = rate.querySelector('.hstat');
    const show = (votes, avg) => {
      if (!stat || !votes) return;
      stat.hidden = false;
      stat.querySelector('.hn').textContent = votes;
      stat.querySelector('.hn1').hidden = votes !== 1;
      stat.querySelector('.hnn').hidden = votes === 1;
      stat.querySelector('.havg').textContent = Number(avg).toLocaleString(it ? 'it' : 'en', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    };
    const say = (text) => { thanks.querySelector('span').textContent = text; thanks.hidden = false; };
    let mine = 0;
    try { mine = Number(localStorage.getItem(key)) || 0; } catch { /* private mode */ }
    if (mine) { stars.setAttribute('value', String(mine)); say(T(`Hai dato ${mine} su 5. Puoi cambiare il voto quando vuoi.`, `You gave ${mine} out of 5. You can change it at any time.`)); }
    const lang = art.querySelector('.hmd')?.lang || (it ? 'it' : 'en');
    stars.addEventListener('change', async (e) => {
      const v = Number(e.detail?.value ?? stars.value);
      if (!(v >= 1 && v <= 5)) return;
      try {
        const r = await post('rate', { app: art.dataset.app, slug: art.dataset.slug, lang, stars: v });
        mine = v;
        try { localStorage.setItem(key, String(v)); } catch { /* private mode */ }
        show(r.votes, r.avg);
        more.hidden = false;
        say(v >= 4 ? T('Grazie! Se vuoi, dicci cosa ti è piaciuto o cosa manca.', 'Thank you! If you like, tell us what helped or what is missing.') : T('Grazie. Dicci cosa non era chiaro: lo sistemiamo.', 'Thank you. Tell us what was unclear: we will fix it.'));
      } catch (err) {
        say(err?.error === 'rate_limited' ? T('Troppi voti in poco tempo: riprova più tardi.', 'Too many ratings in a short time: try again later.') : T('Il voto non è arrivato: riprova tra poco.', 'The rating did not arrive: try again in a moment.'));
      }
    });
    more.addEventListener('submit', async (e) => {
      e.preventDefault();
      const area = more.querySelector('sav-textarea');
      const comment = (area.value || '').trim();
      if (!comment || !mine) return;
      const b = more.querySelector('sav-button');
      b.setAttribute('loading', '');
      try {
        await post('rate', { app: art.dataset.app, slug: art.dataset.slug, lang, stars: mine, comment });
        more.hidden = true;
        say(T('Grazie, il tuo suggerimento è arrivato agli amministratori.', 'Thank you, your suggestion reached the administrators.'));
      } catch { say(T('Non è arrivato: riprova tra poco.', 'It did not arrive: try again in a moment.')); }
      b.removeAttribute('loading');
    });
    more.querySelector('sav-button')?.addEventListener('click', () => more.requestSubmit ? more.requestSubmit() : more.dispatchEvent(new Event('submit', { cancelable: true })));
  }

  // ---------------------------------------------------------------- where the reader is
  const toc = document.querySelector('.htoc');
  if (toc && 'IntersectionObserver' in window) {
    const map = new Map([...toc.querySelectorAll('a')].map((a) => [decodeURIComponent(a.hash.slice(1)), a]));
    const seen = new Set();
    const io = new IntersectionObserver((entries) => {
      for (const en of entries) en.isIntersecting ? seen.add(en.target.id) : seen.delete(en.target.id);
      const first = [...map.keys()].find((id) => seen.has(id));
      if (first) for (const [id, a] of map) a.classList.toggle('on', id === first);
    }, { rootMargin: '-70px 0px -60% 0px' });
    for (const id of map.keys()) { const el = document.getElementById(id); if (el) io.observe(el); }
  }

  // ---------------------------------------------------------------- sharing an article
  // on a phone the button opens the sharing of the system (the apps the person has); elsewhere a menu: the sharing of
  // the system where the browser has it, Copy the link, Send by email. Nothing goes through another site.
  const share = document.querySelector('.hsharemenu');
  if (share) {
    const { url, title, text } = share.dataset;
    const btn = share.querySelector('.hshare');
    const label = btn.innerHTML;
    const done = (msg) => { btn.innerHTML = label.replace(/(<\/svg>)[\s\S]*$/, `$1${esc(msg)}`); setTimeout(() => { btn.innerHTML = label; }, 2200); };
    const native = () => navigator.share({ title, text, url }).catch(() => {});
    const can = typeof navigator.share === 'function';
    if (can) share.querySelector('sav-menu-item[value="native"]')?.removeAttribute('hidden');
    // a touch screen with the sharing of the system: straight to it, no menu
    btn.addEventListener('click', (e) => { if (can && matchMedia('(pointer: coarse)').matches) { e.preventDefault(); e.stopImmediatePropagation(); native(); } }, true);
    share.addEventListener('sav-select', async (e) => {
      const v = e.detail?.value;
      if (v === 'native') native();
      else if (v === 'copy') {
        let ok = false;
        try { await navigator.clipboard.writeText(url); ok = true; } catch {
          // a browser that refuses the clipboard: the old way, through a field out of sight
          const f = Object.assign(document.createElement('textarea'), { value: url, readOnly: true });
          f.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
          document.body.append(f);
          f.select();
          try { ok = document.execCommand('copy'); } catch { /* below */ }
          f.remove();
        }
        if (ok) done(T('Link copiato', 'Link copied')); else prompt(T('Copia il link:', 'Copy the link:'), url);
      } else if (v === 'mail') location.href = `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent((text ? text + '\n\n' : '') + url)}`;
    });
  }

  // ---------------------------------------------------------------- the administrators: Edit
  const edit = document.querySelector('.hedit');
  if (edit) fetch(`${API}?r=me`, { credentials: 'same-origin' }).then((x) => x.json()).then((me) => { if (me.admin) edit.hidden = false; }).catch(() => {});
})();
