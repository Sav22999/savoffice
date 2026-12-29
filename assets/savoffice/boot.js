/**
 * SavOffice — the start of every app, looked after (the first script of <app>/index.php, on purpose not deferred: it has to
 * be there before the others ask for their files).
 *
 * An app is some forty modules: when one of them does not arrive (the network for a moment, the server that answers 429 or
 * 503 to too many requests, a new version of the site copied right then) the browser starts none of them, and the page
 * stayed empty for ever. Here it opens again by itself, three times, a little later each time; then it says so, with a
 * button. While a slow network brings the modules, a spinner in the place of an empty page.
 * The service worker does its part first (offline-sw.js: a busy server is asked again, then the kept copy).
 */
(() => {
  const KEY = 'savoffice-boot', WAIT = [1000, 3000, 8000], FRESH = 120000;
  const root = () => document.getElementById('app');
  const empty = () => ![...(root()?.children || [])].some((x) => x.tagName !== 'NOSCRIPT');
  const it = (new URLSearchParams(location.search).get('lang') || navigator.language || '').toLowerCase().startsWith('it');
  let box = null, dead = false, spin = null;

  const tries = () => { try { const x = JSON.parse(sessionStorage.getItem(KEY)); return x && Date.now() - x.t < FRESH ? x.n : 0; } catch { return 0; } };
  const keep = (n) => { try { if (n) sessionStorage.setItem(KEY, JSON.stringify({ n, t: Date.now() })); else sessionStorage.removeItem(KEY); return true; } catch { return false; } };
  const again = () => { keep(0); location.reload(); };

  function cover() {
    if (!box) {
      box = document.createElement('div');
      Object.assign(box.style, { position: 'fixed', inset: '0', zIndex: '2000', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '1rem', padding: '1.5rem', textAlign: 'center',
        font: '16px/1.5 system-ui, sans-serif', color: 'var(--sav-color-text, #222)', background: 'var(--sav-color-bg, #fff)' });
    }
    if (!box.isConnected) document.body?.append(box);
    return box;
  }
  const colour = () => document.querySelector('meta[name="theme-color"]')?.content || '#444';
  function loading() {
    if (dead || !empty() || !document.body) return;
    const s = document.createElement('div');
    s.setAttribute('role', 'progressbar');
    s.setAttribute('aria-label', it ? 'Caricamento' : 'Loading');
    Object.assign(s.style, { width: '34px', height: '34px', boxSizing: 'border-box', borderRadius: '50%', border: '3px solid color-mix(in srgb, currentColor 18%, transparent)', borderTopColor: 'var(--sav-color-primary, ' + colour() + ')' });
    cover().replaceChildren(s);
    spin = s.animate?.({ transform: ['rotate(0)', 'rotate(360deg)'] }, { duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 4000 : 900, iterations: Infinity });
  }
  function sorry() {
    spin?.cancel();
    const off = navigator.onLine === false;
    const h = document.createElement('strong'), p = document.createElement('span'), b = document.createElement('button');
    h.textContent = off ? (it ? 'Non c’è connessione' : 'There is no connection') : (it ? 'La pagina non si è caricata del tutto' : 'The page did not load completely');
    p.textContent = off ? (it ? 'Controlla la rete e riprova.' : 'Check the network and try again.') : (it ? 'Può succedere con una rete lenta o quando il server è molto occupato.' : 'It can happen with a slow network, or when the server is very busy.');
    p.style.maxWidth = '26rem';
    b.type = 'button';
    b.textContent = it ? 'Riprova' : 'Try again';
    Object.assign(b.style, { font: 'inherit', fontWeight: '650', padding: '.65rem 1.5rem', border: '0', borderRadius: '10px', cursor: 'pointer', color: 'var(--sav-color-on-primary, #fff)', background: 'var(--sav-color-primary, ' + colour() + ')' });
    b.addEventListener('click', again);
    cover().replaceChildren(h, p, b);
    box.setAttribute('role', 'alert');
    addEventListener('online', again, { once: true });
  }

  function failed() {
    if (dead) return;
    dead = true;
    const n = tries();
    if (navigator.onLine !== false && n < WAIT.length && keep(n + 1)) { setTimeout(() => location.reload(), WAIT[n]); if (!box) { dead = false; loading(); dead = true; } } else if (document.body) sorry(); else addEventListener('DOMContentLoaded', sorry, { once: true });
  }
  addEventListener('error', (e) => {
    const s = e.target;
    // a script of the site the app cannot do without: its modules (the error is on the first one), the components
    if (s instanceof HTMLScriptElement) { if (s.type === 'module' || /\/sav\/sav\.js/.test(s.src)) failed(); return; }
    // modules of two versions together: one asks another for something it does not have
    if (s === window && /provide an export|binding name/i.test(e.message || '')) failed();
  }, true);

  setTimeout(loading, 2500);
  addEventListener('DOMContentLoaded', () => {
    const r = root();
    if (r) new MutationObserver(() => { if (!dead && box && !empty()) { box.remove(); box = null; } }).observe(r, { childList: true });
  });
  // everything arrived: opened, or still empty after a long while (the first answer of the server never came)
  addEventListener('load', () => {
    setTimeout(() => { if (!dead && !empty()) keep(0); }, 4000);
    setTimeout(() => { if (!dead && empty()) sorry(); }, 20000);
  });
})();

/*
 * Installed on a phone or a tablet, an app of the suite behaves like the apps around it; in a browser and on computers this
 * does nothing. Installed means: the app for iPhone and iPad (mobile/ios), the apps for Android (mobile/android) and an app
 * added to the home screen from the browser.
 *
 *   html[data-installed="ios | android | pwa"]   for the stylesheets of the apps
 *   html[data-keyboard]                          while the keyboard is open: bars at the bottom have nothing to do over it
 *
 * What a page of a browser does and an app does not:
 *   - the words of buttons, menus and titles are not selected by a long press, and it opens no menu of the browser. What
 *     someone may want to copy is marked by its app with data-select; what is written in fields can always be selected;
 *   - the small controls are made for a pointer: here they are as large as a finger needs (sizes of the components);
 *   - the page is not enlarged by two taps or two fingers, and does not bounce as a whole, its bars with it;
 *   - what the pointer of a mouse lights up (:hover) stayed lit after a tap: here it lights up while it is pressed (:active).
 */
(() => {
  const root = document.documentElement, ua = navigator.userAgent || '';
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Mac/.test(navigator.platform || '') && navigator.maxTouchPoints > 1);
  const home = navigator.standalone === true || ['standalone', 'fullscreen', 'minimal-ui'].some((m) => matchMedia(`(display-mode: ${m})`).matches);
  const where = window.__savofficeIos ? 'ios' : /App\/Android|SavOffice\/Android/.test(ua) ? 'android' : home ? 'pwa' : '';
  if (!where || !(ios || /Android/.test(ua)) || root.dataset.installed) return;
  root.dataset.installed = where;

  const FREE = 'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [data-select]';
  const css = new CSSStyleSheet();
  css.replaceSync(`
    html[data-installed] { overscroll-behavior: none; touch-action: pan-x pan-y; -webkit-tap-highlight-color: transparent; -webkit-text-size-adjust: 100%; text-size-adjust: 100%;
      -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; }
    html[data-installed] body { overscroll-behavior-y: none; }
    html[data-installed]:root { --sav-control-sm: 2.25rem; --sav-control-md: 2.75rem; }
    html[data-installed] :is(${FREE}), html[data-installed] [data-select] * { -webkit-touch-callout: default; -webkit-user-select: text; user-select: text; }
    html[data-installed] :is(button, [role="button"]) { -webkit-user-select: none; user-select: none; }
    html[data-installed] :is(dialog, [popover]), html[data-installed] :is(sav-dialog, sav-drawer)::part(panel) { -webkit-user-select: none; user-select: none; } /* a browser lets the words of a dialog be selected */
    html[data-installed] :is(a, img) { -webkit-user-drag: none; }`);
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, css];

  // a long press opens the menu of the project, if it has one there, never the one of the browser
  const free = (e) => !!(e.target.closest?.(FREE) || (e.composedPath?.()[0] !== e.target && e.composedPath()[0]?.closest?.(FREE)));
  addEventListener('contextmenu', (e) => { if (e.isTrusted && !free(e)) e.preventDefault(); }); // not the ones the pages send themselves
  addEventListener('dragstart', (e) => { if (!e.target.closest?.('[draggable="true"]')) e.preventDefault(); });
  addEventListener('touchstart', () => {}, { passive: true }); // without a listener iOS shows no :active
  // two fingers no longer enlarge the page, and iOS then takes them for a tap on what is under one of them: that tap is left out
  let apart = 0, spread = 0;
  addEventListener('touchmove', (e) => {
    if (e.touches.length < 2) return;
    const [a, b] = e.touches, d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    apart ||= d;
    if (Math.abs(d - apart) > 12) spread = Date.now();
  }, { passive: true, capture: true });
  addEventListener('touchstart', (e) => { if (e.touches.length < 3) apart = 0; }, { passive: true, capture: true });
  // the finger that opened a menu by staying still, when it leaves: it must not press the item that came under it
  let held = false;
  addEventListener('touchstart', () => { held = false; }, { passive: true, capture: true });
  addEventListener('sav-show', (e) => { held = e.composedPath()[0]?.localName === 'sav-context-menu'; }, true);
  addEventListener('touchend', () => { if (held && document.querySelector('sav-context-menu[open]')) spread = Date.now() - 250; held = false; }, { passive: true, capture: true });
  addEventListener('click', (e) => { if (e.isTrusted && Date.now() - spread < 500) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);

  // ---------------------------------------------------------------- pressed, not under a pointer
  if (!matchMedia('(any-hover: hover)').matches) {
    // the components (sav.js) keep their styles inside them: changed while they are written
    const write = CSSStyleSheet.prototype.replaceSync;
    CSSStyleSheet.prototype.replaceSync = function (text) { return write.call(this, String(text).replaceAll(':hover', ':active')); };
    const done = new WeakSet();
    const turn = (rules) => {
      for (const r of rules) {
        if (r.selectorText?.includes(':hover')) r.selectorText = r.selectorText.replaceAll(':hover', ':active');
        if (r.cssRules?.length) turn(r.cssRules);
      }
    };
    const sweep = () => {
      for (const s of [...document.styleSheets, ...document.adoptedStyleSheets]) {
        if (done.has(s)) continue;
        try { turn(s.cssRules); done.add(s); } catch { /* of another site, or not here yet: tried again */ }
      }
    };
    let soon = 0;
    const again = () => { soon ||= setTimeout(() => { soon = 0; sweep(); }, 60); };
    addEventListener('DOMContentLoaded', () => { sweep(); new MutationObserver(again).observe(document.head, { childList: true, subtree: true }); });
    addEventListener('load', (e) => { if (e.target === document || e.target.tagName === 'LINK') sweep(); }, true);
  }

  // ---------------------------------------------------------------- the keyboard
  const FIELD = 'textarea, [contenteditable]:not([contenteditable="false"]), input:not([type=checkbox], [type=radio], [type=button], [type=submit], [type=range], [type=file], [type=color])';
  const view = window.visualViewport;
  let tall = 0, wide = 0;
  const look = () => {
    if (!view) return;
    if (innerWidth !== wide) { wide = innerWidth; tall = 0; } // turned
    tall = Math.max(tall, innerHeight, view.height * view.scale);
    let at = document.activeElement;
    while (at?.shadowRoot?.activeElement) at = at.shadowRoot.activeElement;
    root.toggleAttribute('data-keyboard', !!at?.matches?.(FIELD) && tall - view.height * view.scale > 140);
  };
  // where the keyboard makes the page shorter (Android), what is being written stays in sight, not under a bar at the bottom
  let high = innerHeight;
  addEventListener('resize', () => {
    const less = innerHeight < high - 100;
    high = innerHeight;
    let x = less ? document.activeElement : null;
    while (x?.shadowRoot?.activeElement) x = x.shadowRoot.activeElement;
    if (x?.matches('input, textarea')) x.scrollIntoView({ block: 'center' });
  });
  view?.addEventListener('resize', look);
  addEventListener('focusin', () => setTimeout(look, 50)); // not at once: a button that takes the focus must stay where it is until it has been pressed
  addEventListener('focusout', () => setTimeout(look, 50));

  // iOS leaves the page as tall as before and puts the keyboard over it: --so-h is what is left above it, for the pages as tall as
  // the screen, which then stay where they are
  const fit = () => {
    if (!view || !root.hasAttribute('data-keyboard') || innerHeight - view.height * view.scale < 100) return void root.style.removeProperty('--so-h');
    root.style.setProperty('--so-h', Math.round(view.height) + 'px');
    if (root.scrollHeight <= innerHeight + 1) requestAnimationFrame(() => scrollTo(0, 0));
  };
  view?.addEventListener('resize', () => setTimeout(fit, 0));

  // the keyboard opens over a line just tapped in an editor: that line comes above it (the fields: just above)
  const line = () => {
    let x = document.activeElement;
    while (x?.shadowRoot?.activeElement) x = x.shadowRoot.activeElement;
    const s = getSelection();
    if (!x?.isContentEditable || !s.rangeCount || !view) return;
    const r = s.getRangeAt(0), n = r.startContainer, e = n.nodeType === 1 ? n.childNodes[r.startOffset] || n : n.parentElement;
    const b = r.getClientRects()[0] || (e.nodeType === 1 ? e : e.parentElement).getBoundingClientRect(), end = view.offsetTop + view.height;
    for (let p = x; p && p !== root; p = p.parentElement || p.getRootNode().host) {
      if (!/auto|scroll/.test(getComputedStyle(p).overflowY) || p.scrollHeight <= p.clientHeight) continue;
      const low = Math.min(p.getBoundingClientRect().bottom, end) - 24;
      if (b.bottom > low) p.scrollBy(0, b.bottom - low + 40);
      return;
    }
  };
  new MutationObserver(() => { fit(); if (root.hasAttribute('data-keyboard')) setTimeout(line, 80); }).observe(root, { attributes: true, attributeFilter: ['data-keyboard'] });
})();

/*
 * Installed on a phone or a tablet, "back" (the button or the gesture of Android, the swipe from the edge of iOS) closes what
 * is open over the page first: a sheet, a dialog, a menu, the list of a field; one at a time, the one on top first. Then it is
 * the back of the page, as before. In a browser and on computers this does nothing.
 *
 * Both shells only ask the web view for its history, so each open thing has a step of its own there, at the same address:
 *   - it is added when the thing opens, and taken away when it closes in any other way (its button, a choice, a tap outside);
 *   - an app does not see these steps: neither popstate nor hashchange come for them, and its own history.back(), go(),
 *     pushState(), replaceState() and history.length work as if they were not there;
 *   - a dialog that does not close (sav-request-close refused: something not saved) keeps its step;
 *   - a page opened over a step (a menu that leads somewhere) leaves it behind: it is skipped when one comes back to it.
 *
 * The windows, menus and lists of SavComponents need nothing. A panel of an app says it itself:
 *   const closed = window.savBack?.open(() => close());    then closed?.() when it closes in another way
 * close() may return false: the panel stays open.
 */
(() => {
  if (!document.documentElement.dataset.installed || document.currentScript?.dataset.back === 'own' || window.savBack) return;
  const KEY = 'savBack', H = history, P = History.prototype;
  const raw = { go: P.go.bind(H), push: P.pushState.bind(H), put: P.replaceState.bind(H), len: Object.getOwnPropertyDescriptor(P, 'length').get.bind(H) };
  const KINDS = 'sav-dialog, sav-drawer, sav-action-sheet, sav-dropdown, sav-context-menu, sav-popover, sav-command, sav-select, sav-date-picker, sav-time-picker, sav-color-picker';

  const layers = [];   // what is open, the last one on top: { el } or { close }
  const urls = [];     // the address of each step; urls[0] is the page under them
  let pos = 0;         // the step the page is at (0: none)
  let top = 0;         // how many steps there are, counting those one went back from
  let going = null;    // a movement asked here: { p, pass: the app asked it, over: the app went elsewhere meanwhile }
  let changed = null;  // the page under has to take what the app wrote while something was open: { state, url }
  let at = location.href, index = 0;
  let timer = 0, late = 0, moving = false;
  const hushed = new Set();

  const mark = () => { const n = H.state?.[KEY]; return Number.isInteger(n) && n > 0 ? n : 0; };
  const marked = (s, n) => (n ? { ...(s && typeof s === 'object' ? s : {}), [KEY]: n } : s ?? null);
  const unmarked = ({ [KEY]: _, ...rest }) => (Object.keys(rest).length ? rest : null);
  const place = () => window.navigation?.currentEntry?.index ?? -1;
  const here = () => { at = location.href; index = place(); };
  /** The app went to another address in the place of the step it was at (location.replace), not over it. Known only with the
      Navigation API; without it (Safari before 26.2) that page is one step further than it should. */
  const replaced = () => place() >= 0 && place() === index;
  /** A step in the history, not a new address. */
  const travelled = () => place() >= 0 && place() < index;
  /** The hashchange of a movement the app must not know about. */
  const hush = () => { const u = location.href; if (u !== at && u.split('#')[0] === at.split('#')[0]) hushed.add(u); };

  const isOpen = (l) => !l.el || (l.el.isConnected && l.el.hasAttribute('open'));
  const prune = () => { for (let i = layers.length; i--;) if (!isOpen(layers[i])) layers.splice(i, 1); };
  const soon = () => { clearTimeout(timer); timer = setTimeout(settle, 30); }; // a menu that closes while a dialog opens: one step, not two

  function go(n, o) {
    going = { p: pos + n, from: pos, ...o };
    clearTimeout(late);
    late = setTimeout(() => { going = null; pos = mark(); here(); settle(); }, 1000); // there was nowhere to go
    if (!moving) { raw.go(n); return; }
    // Chromium may forget a movement asked while another one is being told
    const g = going;
    setTimeout(() => { if (going === g && location.href === at) raw.go(n); else if (going === g) { going = null; clearTimeout(late); soon(); } });
  }

  /** As many steps as open things. */
  function settle() {
    clearTimeout(timer);
    if (going) return;
    prune();
    const want = layers.length;
    if (pos > want) { go(want - pos); return; }
    if (pos === want) return;
    // the browser jumps over a step added before anyone touched the page: it is added at the first touch
    if (navigator.userActivation?.hasBeenActive === false) return;
    urls[pos] = location.href;
    while (pos < want) { pos++; raw.push(marked(H.state, pos), '', location.href); urls[pos] = location.href; }
    top = pos;
    here();
  }

  function closeTop() {
    const l = layers.at(-1);
    if (!l) return true;
    if (l.close) { if (l.close() === false) return false; const i = layers.indexOf(l); if (i >= 0) layers.splice(i, 1); return true; }
    if (l.el.requestClose) { l.el.requestClose('keyboard'); return !l.el.hasAttribute('open'); }
    if (l.el.hide) l.el.hide(); else l.el.close?.(true);
    return true;
  }

  /** The page is at step p, and the app does not know: what it wrote meanwhile goes here too. */
  function arrive(p) {
    hush();
    pos = p;
    if (changed) { raw.put(marked(changed.state, p), '', changed.url); if (!p) changed = null; }
    urls[p] = location.href;
    here();
  }

  /** Another page of the app. A step left behind when it was left is skipped, but it knows its page better than the entry under it. */
  function another(p) {
    pos = top = p;
    changed = p ? { state: unmarked(H.state), url: location.href } : null;
    urls.length = 0;
    urls[p] = location.href;
    here();
    if (p) go(-p); else soon();
  }

  addEventListener('popstate', (e) => {
    if (!e.isTrusted) return; // sent by an app to itself
    moving = true;
    try { moved(e); } finally { moving = false; }
  }, true);
  function moved(e) {
    const p = mark(), url = location.href;
    if (going && !going.pass && !going.over && urls[going.p] && url !== urls[going.p] && !travelled()) {
      going.over = { url, state: H.state, fresh: !replaced() }; // the app went elsewhere while a step was being taken away
      here();
      return;
    }
    if (going) {
      const g = going;
      if (g.pass || p === g.p || g.over) {
        going = null;
        clearTimeout(late);
        if (g.pass) { another(p); return; }
        e.stopImmediatePropagation();
        if (g.over) { // the page the app shows already, over the one it was opened from or in its place
          hush();
          if (changed && g.over.fresh) raw.put(marked(changed.state, p), '', changed.url);
          raw[g.over.fresh && (changed || !p) ? 'push' : 'put'](g.over.state, '', g.over.url);
          changed = null;
          pos = top = 0;
          urls[0] = location.href;
          here();
        } else arrive(p);
        settle();
        return;
      }
      going = null;
      clearTimeout(late);
    }
    const was = pos;
    if (p < was && url === urls[p]) { // back, from a step of ours
      e.stopImmediatePropagation();
      arrive(p);
      prune();
      if (!layers.length) { go(-p - 1, { pass: true }); return; } // it had just closed: the step asked is the one of the page
      if (closeTop()) soon(); else go(1);
      return;
    }
    // another page. Opened in the place of a step, it takes the place of the page under it
    if (was && !p && replaced()) { changed = { state: H.state, url }; here(); go(-was); return; }
    another(p);
  }
  addEventListener('hashchange', (e) => { if (e.isTrusted && hushed.delete(e.newURL)) e.stopImmediatePropagation(); else { hushed.clear(); soon(); } }, true);

  // ---------------------------------------------------------------- the history as the app knows it
  H.go = (n = 0) => { n = Math.trunc(n) || 0; if (!n) { raw.go(0); return; } if (going) { going.pass = true; raw.go(n); return; } go(n < 0 ? n - pos : n, { pass: true }); };
  H.back = () => H.go(-1);
  H.forward = () => H.go(1);
  H.pushState = (state, title, url) => {
    raw[mark() && !changed ? 'put' : 'push'](state, '', url); // in the place of the step, unless it has something to tell the page under it
    here();
    if (going) { if (!going.pass) going.over = { url: at, state: state ?? null, fresh: true }; return; }
    pos = top = 0;
    changed = null;
    urls[0] = at;
    soon();
  };
  H.replaceState = (state, title, url) => {
    const p = mark();
    raw.put(marked(state, p), '', url);
    if (p) changed = { state: state ?? null, url: location.href };
    if (!going) urls[p] = location.href;
    here();
  };
  Object.defineProperty(H, 'length', { configurable: true, get: () => Math.max(1, raw.len() - top) });

  // ---------------------------------------------------------------- what is open
  // (the sheet a menu or a dialog opens in on a phone is inside it: it is not another one)
  addEventListener('sav-show', (e) => { const el = e.composedPath()[0]; if (el.matches?.(KINDS) && !el.matches('.m-sheet') && !layers.some((l) => l.el === el)) { layers.push({ el }); soon(); } }, true);
  addEventListener('sav-hide', (e) => { if (e.composedPath()[0].matches?.(KINDS)) soon(); }, true);
  addEventListener('click', soon); // what is taken off the page while open says nothing
  addEventListener('touchend', soon, true); // a menu opened by a long press, the first thing one does: the step can be added only now
  window.savBack = {
    open(close) { const l = { close }; layers.push(l); soon(); return () => { const i = layers.indexOf(l); if (i >= 0) { layers.splice(i, 1); soon(); } }; },
    get size() { prune(); return layers.length; },
  };

  another(mark()); // opened again with something open: its steps go away
})();

/*
 * Installed on a phone or a tablet, coming back to a page finds it where it was, as in an app: the position of each page is
 * kept by its address, and used when the page that opens is the one before it.
 */
(() => {
  if (!document.documentElement.dataset.installed) return;
  history.scrollRestoration = 'manual';
  const kept = new Map(), trail = [location.hash];
  const box = () => document.querySelector('.desk') || document.scrollingElement;
  let run = 0;
  addEventListener('hashchange', (e) => {
    const from = new URL(e.oldURL).hash, to = new URL(e.newURL).hash, n = ++run;
    kept.set(from, box().scrollTop);
    if (trail.at(-2) !== to) { trail.push(to); return; }
    trail.pop();
    const y = kept.get(to), t0 = performance.now();
    if (!y) return;
    let held = 0;
    addEventListener('touchstart', () => { run++; }, { once: true, capture: true, passive: true }); // a finger on the page: it goes where the finger says
    const tick = () => { // the page is drawn a little at a time: until it is long enough, and for a moment after
      if (n !== run || performance.now() - t0 > 2500) return;
      const b = box();
      if (b.scrollHeight - b.clientHeight >= y - 1) { if (Math.abs(b.scrollTop - y) > 1) { b.scrollTop = y; held = 0; } else if (++held > 30) return; }
      requestAnimationFrame(tick);
    };
    tick();
  }, true);
})();
