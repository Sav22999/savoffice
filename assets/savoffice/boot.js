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
