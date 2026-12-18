/*
 * SavOffice for Mac — what the Toolbox and the apps have in common: the words of the menus, the windows of the apps and
 * where their links go (an app of the suite: its own window, or its own app; Google and SavAccount sign-in: here; the
 * rest of the web: the browser), the right-click menu.
 */
const path = require('path');
const { app, BrowserWindow, WebContentsView, Menu, ipcMain, shell, nativeTheme, screen, clipboard } = require('electron');
const { ORIGIN, SLUGS, catalog, slugOf } = require('./store');
const settings = require('./settings');

/** Windows and Linux show the icon of the window (the taskbar, the dock): the one of the app; macOS takes the app's own. */
const iconFor = (slug) => (process.platform === 'darwin' ? undefined
  : path.join(app.isPackaged ? path.join(process.resourcesPath, 'apps') : path.join(__dirname, '..', 'build', 'apps'), `${slug}.png`));
const lang = () => { const l = settings.get('lang'); return l === 'it' || l === 'en' ? l : ((app.getPreferredSystemLanguages?.()[0] || app.getLocale() || '').toLowerCase().startsWith('it') ? 'it' : 'en'); };
const W = {
  it: { settings: 'Impostazioni…', show: 'Mostra SavOffice', apps: 'App', none: 'Nessuna app installata', view: 'Vista', file: 'File', edit: 'Modifica', window: 'Finestra', help: 'Aiuto', guide: 'Guida di {app}',
    site: 'SavOffice sul web', source: 'Codice sorgente', check: 'Controlla aggiornamenti', cut: 'Taglia', copy: 'Copia', paste: 'Incolla', all: 'Seleziona tutto', link: 'Copia link', openLink: 'Apri link nel browser',
    image: 'Copia immagine', about: 'Informazioni su', quit: 'Esci da', hide: 'Nascondi', missing: '{app} non è installata', need_account: 'Accedi a SavOffice per aprire {app}', need_account_t: 'Le app si scaricano e si aprono solo dopo l’accesso: apri SavOffice e accedi.', missing_t: 'Aprila da SavOffice per installarla di nuovo.', open_so: 'Apri SavOffice', ok: 'OK',
    tabs: 'Schede', newTab: 'Nuova scheda', closeTab: 'Chiudi scheda', closeOthers: 'Chiudi le altre schede', moveWindow: 'Sposta la scheda in una nuova finestra', nextTab: 'Scheda successiva', prevTab: 'Scheda precedente',
    pinTab: 'Fissa la scheda', unpinTab: 'Sblocca la scheda', pinned: 'fissata', tabLeft: 'Sposta la scheda a sinistra', tabRight: 'Sposta la scheda a destra' },
  en: { settings: 'Settings…', show: 'Show SavOffice', apps: 'Apps', none: 'No app installed', view: 'View', file: 'File', edit: 'Edit', window: 'Window', help: 'Help', guide: '{app} help',
    site: 'SavOffice on the web', source: 'Source code', check: 'Check for updates', cut: 'Cut', copy: 'Copy', paste: 'Paste', all: 'Select all', link: 'Copy link', openLink: 'Open link in browser',
    image: 'Copy image', about: 'About', quit: 'Quit', hide: 'Hide', missing: '{app} is not installed', need_account: 'Sign in to SavOffice to open {app}', need_account_t: 'The apps are downloaded and opened only after signing in: open SavOffice and sign in.', missing_t: 'Open it from SavOffice to install it again.', open_so: 'Open SavOffice', ok: 'OK',
    tabs: 'Tabs', newTab: 'New tab', closeTab: 'Close tab', closeOthers: 'Close other tabs', moveWindow: 'Move tab to new window', nextTab: 'Next tab', prevTab: 'Previous tab',
    pinTab: 'Pin tab', unpinTab: 'Unpin tab', pinned: 'pinned', tabLeft: 'Move tab left', tabRight: 'Move tab right' },
};
const t = (k, v = {}) => W[lang()][k].replace(/\{(\w+)\}/g, (m, x) => v[x] ?? m);
const nameOf = (slug) => catalog.find((a) => a.slug === slug)?.name || slug;
// the title of a page in a tab or a window of its own app: "Holidays.savdoc – SavDocuments" is "Holidays.savdoc" (the app
// is the window); the start page ("SavDocuments") keeps the name
const shortTitle = (title, slug) => {
  const name = nameOf(slug).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = String(title || '').match(new RegExp(`^(.*\\S)\\s+[–—·|-]\\s+${name}$`));
  return m ? m[1] : title;
};
const isGoogle = (u) => /(^|\.)google\.com$|(^|\.)gstatic\.com$/.test(u.hostname);
// an address of an API of the suite (../savdrive/api/?r=file.get…: a photo, a PDF, a video): a file, not a page of the app
// in its path. Opened from an app, it is shown there (a photo of SavPhotos in a tab of SavPhotos), never sent to SavDrive
const isFile = (u) => u.pathname.includes('/api/');
/** SavAccount: signing in with it goes there and comes back to the app, in the same window */
const isSavAccount = (u) => /(^|\.)savaccount\.eu$/.test(u.hostname);

/**
 * Signing in with SavAccount happens in a window of its own, in a session of its own (persist:signin) where serve.js does
 * not answer: there the pages of savaccount.eu are asked by the browser itself, with the headers it adds (Sec-Fetch-Site,
 * Origin), which SavAccount checks — passed through serve.js they would come from "another site" and SavAccount refuses
 * them ("Not allowed"). When SavAccount sends back to the app (its callback, on the site of the apps), that window closes
 * and the window of the app opens the callback: the session of the suite is born there, with the cookies of the app.
 */
const SIGNIN_PARTITION = 'persist:signin';
function openProvider(url, owner, parent = BrowserWindow.fromWebContents(owner)) {
  const win = new BrowserWindow({
    width: 520, height: 760, minWidth: 380, minHeight: 520, parent: parent || undefined, show: false, autoHideMenuBar: true, title: 'SavAccount',
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#14171c' : '#ffffff',
    webPreferences: { partition: SIGNIN_PARTITION, contextIsolation: true, sandbox: true },
  });
  win.once('ready-to-show', () => win.show());
  // back to the site of the apps: in the window of the app, not here
  const back = (e, to) => {
    let u;
    try { u = new URL(to); } catch { return false; }
    if (u.origin !== ORIGIN) return false;
    e.preventDefault();
    // SavAccount comes back to /api/ for every app: straight to the API of the one named in "state", as the site does
    const app = u.pathname === '/api/' ? (u.searchParams.get('state') || '').split('.')[0] : '';
    if (SLUGS.has(app)) { u.pathname = `/${app}/api/`; to = u.href; }
    if (!owner.isDestroyed()) owner.loadURL(to);
    setTimeout(() => { if (!win.isDestroyed()) win.close(); }, 50);
    return true;
  };
  win.webContents.on('will-redirect', back);
  win.webContents.on('will-navigate', (e, to) => {
    if (back(e, to)) return;
    let u;
    try { u = new URL(to); } catch { e.preventDefault(); return; }
    if (!isSavAccount(u) && !isGoogle(u)) { e.preventDefault(); if (/^https?:/.test(u.protocol)) shell.openExternal(to); }
  });
  win.webContents.setWindowOpenHandler(({ url: to }) => { if (/^https?:/.test(to)) shell.openExternal(to); return { action: 'deny' }; });
  win.loadURL(url);
  return win;
}

/**
 * What the pages of the apps lose on the Mac: the footer of the site at the bottom of every app (footer.credit: Privacy,
 * Terms, SavOffice, the version, the language) and of the forms to fill in (footer.ffoot). The site stays as it is.
 */
const APP_CSS = 'footer.credit, footer.ffoot { display: none !important; }';

/**
 * The windows of the apps. openOther(slug, url): a link to another app of the suite — true when it took care of it
 * (its own window or its own app), false to follow it in the same window.
 *
 * Every page of an app is a "page": { id, win, wc, slug, host, view, title }. How the windows hold them follows the
 * setting tabs (settings.tabsMode()):
 *   off     one window per page, as before: a file opened goes to the window of the app;
 *   custom  (the default) a window ("host") with the tab bar of SavOffice (tabs/, its own webContents, at the top) and
 *           one WebContentsView per page under it; on macOS the bar sits in the title bar, beside the traffic lights.
 *           A tab can be pinned: small (its icon and the start of its title), always on the left before the others, never closed by ⌘W, the ×
 *           or "Close other tabs" (only with its window); the pinned tabs of an app are kept (settings: pinned) and open
 *           again with the first window of that app. Tabs are dragged, or moved with ⌘⌥⇧← / ⌘⌥⇧→ (Ctrl+Shift+PageUp /
 *           PageDown too), only among the tabs of their own group: the pinned ones, or the others;
 *   native  (macOS, when chosen) one window per page, grouped by macOS as tabs (tabbingIdentifier, addTabbedWindow): the
 *           tab bar, "Merge All Windows", "Move Tab to New Window" are the ones of the system.
 * Changing the setting changes the windows opened from then on.
 */
const STRIP = 38; // the height of the tab bar of SavOffice
const MAC = process.platform === 'darwin';
const bg = () => (nativeTheme.shouldUseDarkColors ? '#14171c' : '#ffffff');
const pagePrefs = () => ({ preload: path.join(__dirname, 'app-preload.js'), contextIsolation: true, sandbox: true, spellcheck: true });

function makeWindows({ store, openOther }) {
  const pages = new Map(); // webContents.id → page (a page can move to another app: SavDrive → SavDocuments)
  const hosts = new Map(); // window id → { win, tabs: [page], active: page, slug } (only the windows with the tab bar of SavOffice)
  const events = { closed: () => {}, changed: () => {} };
  let quitting = false;
  app.on('before-quit', () => { quitting = true; });

  // the app a page belongs to, from its address; a file of an API shown in it (isFile) keeps the app it was opened in
  const slugOfPage = (wc) => { try { const u = new URL(wc.getURL()); return isFile(u) ? '' : slugOf(u.pathname); } catch { return ''; } };
  const live = (p) => p && !p.wc.isDestroyed() && !p.win.isDestroyed();
  const allPages = () => [...pages.values()].filter(live);
  const pagesOf = (slug) => allPages().filter((p) => p.slug === slug);
  const windowsOf = (slug) => [...new Set(pagesOf(slug).map((p) => p.win))];
  const windowOf = (wc) => pages.get(wc.id)?.win || BrowserWindow.fromWebContents(wc) || null;
  /** The page shown in a window: the tab in front, or the window's own page. */
  const pageOfWindow = (win) => {
    if (!win || win.isDestroyed()) return null;
    const h = hosts.get(win.id);
    if (h) return h.active;
    return allPages().find((p) => p.win === win && !p.host) || null;
  };

  function boundsFor(slug) {
    const saved = settings.get('windows')[slug];
    const area = screen.getPrimaryDisplay().workAreaSize;
    const b = { width: Math.min(1320, area.width - 80), height: Math.min(880, area.height - 60) };
    if (saved && screen.getDisplayMatching(saved)) return { ...b, ...saved };
    return b;
  }
  /** Where a window was, kept for the app of the page in front. */
  function remember(win) {
    const save = () => {
      if (win.isDestroyed() || win.isMinimized() || win.isFullScreen()) return;
      const slug = pageOfWindow(win)?.slug;
      if (slug) settings.set({ windows: { ...settings.get('windows'), [slug]: win.getBounds() } });
    };
    win.on('resized', save);
    win.on('moved', save);
  }
  function reveal(win) {
    if (!win || win.isDestroyed()) return;
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  }

  /** What every page does, in a window of its own or in a tab. */
  function wire(p) {
    const { wc } = p;
    pages.set(p.id, p);
    wc.on('did-navigate', () => {
      const now = slugOfPage(wc), was = p.slug;
      if (now && now !== was && SLUGS.has(now)) {
        p.slug = now;
        if (!pagesOf(was).length) events.closed(was);
        events.changed();
        if (p.host) draw(p.host);
      }
    });
    // a pinned tab opens again where it was
    wc.on('did-navigate', () => { if (p.pinned) savePins(p.host); });
    wc.on('did-navigate-in-page', (e, url, main) => { if (main && p.pinned) savePins(p.host); });
    wc.on('page-title-updated', (e, title) => {
      p.title = shortTitle(title, p.slug);
      // a window of its own (the tabs of macOS show its title): the short title, not the one of the page
      if (!p.host) { e.preventDefault(); if (!p.win.isDestroyed()) p.win.setTitle(p.title || nameOf(p.slug)); }
      if (p.host && p.host.active === p && !p.win.isDestroyed()) p.win.setTitle(p.title);
      if (p.host) { draw(p.host); if (p.pinned) savePins(p.host); }
    });
    wc.on('did-start-loading', () => { if (p.host) draw(p.host); });
    wc.on('did-stop-loading', () => { if (p.host) draw(p.host); });
    wc.on('before-input-event', (e, input) => { if (p.host) keys(e, input, p.host); });
    guard(wc);
    // more room for the app: no footer of the site (Privacy, Terms, version…) in the apps installed on the computer
    wc.on('dom-ready', () => wc.insertCSS(APP_CSS).catch(() => {}));
    wc.once('destroyed', () => drop(p));
  }
  /** A page is gone (its window closed, its tab closed, or the page itself called window.close()). */
  function drop(p) {
    if (!pages.has(p.id)) return;
    pages.delete(p.id);
    const h = p.host;
    if (h) {
      const i = h.tabs.indexOf(p);
      if (i >= 0) h.tabs.splice(i, 1);
      if (!h.win.isDestroyed()) {
        try { h.win.contentView.removeChildView(p.view); } catch { /* already out */ }
        if (!h.tabs.length) h.win.close();
        else if (h.active === p) activate(h, h.tabs[Math.min(Math.max(i, 0), h.tabs.length - 1)]);
        else draw(h);
      }
    }
    if (!pagesOf(p.slug).length) events.closed(p.slug);
    events.changed();
  }

  /** A window with one page (tabs off, or the tabs of macOS: tabbing groups the windows of the same app). */
  function plainWindow(slug, url, tabbing) {
    const win = new BrowserWindow({
      ...boundsFor(slug), minWidth: 380, minHeight: 480, show: false, title: nameOf(slug), icon: iconFor(slug), autoHideMenuBar: !MAC, backgroundColor: bg(),
      ...(tabbing && MAC ? { tabbingIdentifier: `eu.illerom.savoffice.${slug}` } : {}),
      webPreferences: pagePrefs(),
    });
    const p = { id: win.webContents.id, win, wc: win.webContents, slug, host: null, view: null, title: '', pinned: false };
    wire(p);
    win.once('ready-to-show', () => win.show());
    remember(win);
    win.on('closed', () => drop(p));
    win.loadURL(url);
    events.changed();
    return p;
  }

  /* ------------------------------------------------------------ the tab bar of SavOffice */

  /** A window with the tab bar of SavOffice, still without tabs (addTab). */
  function hostWindow(slug, bounds) {
    const win = new BrowserWindow({
      ...(bounds || boundsFor(slug)), minWidth: 380, minHeight: 480, show: false, title: nameOf(slug), icon: iconFor(slug), autoHideMenuBar: !MAC, backgroundColor: bg(),
      // on macOS the bar is the title bar, beside the traffic lights (as in Safari and Chrome)
      ...(MAC ? { titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 14, y: Math.round((STRIP - 14) / 2) } } : {}),
      webPreferences: { preload: path.join(__dirname, 'tabs-preload.js'), contextIsolation: true, sandbox: true, spellcheck: false },
    });
    const h = { win, tabs: [], active: null, slug };
    hosts.set(win.id, h);
    const strip = win.webContents;
    strip.on('will-navigate', (e) => e.preventDefault());
    strip.on('page-title-updated', (e) => e.preventDefault()); // the title of the window is the one of the tab in front
    strip.setWindowOpenHandler(() => ({ action: 'deny' }));
    strip.on('did-finish-load', () => draw(h));
    strip.on('before-input-event', (e, input) => keys(e, input, h));
    win.once('ready-to-show', () => win.show());
    for (const ev of ['resize', 'maximize', 'unmaximize', 'restore']) win.on(ev, () => layout(h));
    win.on('enter-full-screen', () => { layout(h); draw(h); });
    win.on('leave-full-screen', () => { layout(h); draw(h); });
    win.on('focus', () => { if (live(h.active)) h.active.wc.focus(); });
    // closing the window closes its tabs as the pages allow (a page that asks to stay keeps its tab, as a window would);
    // when quitting, everything goes
    win.on('close', (e) => {
      const open = h.tabs.filter((t) => !t.wc.isDestroyed());
      if (!open.length || quitting) return;
      e.preventDefault();
      for (const t of open) t.wc.close({ waitForBeforeUnload: true });
    });
    win.on('closed', () => {
      hosts.delete(win.id);
      for (const t of [...h.tabs]) { if (!t.wc.isDestroyed()) t.wc.close(); drop(t); }
    });
    remember(win);
    win.loadFile(path.join(__dirname, 'tabs', 'index.html'));
    return h;
  }
  function layout(h) {
    if (h.win.isDestroyed() || !h.active) return;
    const [width, height] = h.win.getContentSize();
    h.active.view.setBounds({ x: 0, y: STRIP, width, height: Math.max(0, height - STRIP) });
  }
  function activate(h, p, focus = true) {
    if (!p || h.win.isDestroyed()) return;
    h.active = p;
    layout(h);
    for (const t of h.tabs) t.view.setVisible(t === p);
    h.win.setTitle(p.title || nameOf(p.slug));
    if (focus && h.win.isFocused() && !p.wc.isDestroyed()) p.wc.focus();
    draw(h);
  }
  /** A new tab: at the end, or with pinned at the end of the pinned ones (title: shown until the page gives its own). */
  function addTab(h, slug, url, { pinned = false, title = '', show = true } = {}) {
    const view = new WebContentsView({ webPreferences: pagePrefs() });
    view.setBackgroundColor(bg());
    const p = { id: view.webContents.id, win: h.win, wc: view.webContents, slug, host: h, view, title, pinned, url };
    h.tabs.splice(pinned ? pinCount(h) : h.tabs.length, 0, p);
    h.win.contentView.addChildView(view);
    view.setVisible(false);
    wire(p);
    view.webContents.loadURL(url);
    if (show || !h.active) activate(h, p); else draw(h);
    events.changed();
    return p;
  }
  /** A tab into another window: a new one, or the one given. */
  function moveTab(p, to) {
    const from = p.host;
    if (!from || (!to && from.tabs.length < 2)) return;
    const i = from.tabs.indexOf(p);
    from.tabs.splice(i, 1);
    try { from.win.contentView.removeChildView(p.view); } catch { /* already out */ }
    if (!to) {
      const b = from.win.getBounds();
      to = hostWindow(p.slug, { x: b.x + 30, y: b.y + 30, width: b.width, height: b.height });
    }
    p.host = to;
    p.win = to.win;
    to.tabs.splice(p.pinned ? pinCount(to) : to.tabs.length, 0, p);
    to.win.contentView.addChildView(p.view);
    activate(to, p);
    if (from.active === p) activate(from, from.tabs[Math.min(i, from.tabs.length - 1)]); else draw(from);
    if (p.pinned) { savePins(from); savePins(to); }
    reveal(to.win);
  }
  const closeTab = (p) => { if (live(p)) p.wc.close({ waitForBeforeUnload: true }); };
  /** Closed by the person (⌘W, the ×, a middle click, the menus): never a pinned tab. */
  const closeByHand = (p) => { if (live(p) && !p.pinned) closeTab(p); };

  /* the pinned tabs: always the first ones of their window */
  const pinCount = (h) => h.tabs.findIndex((x) => !x.pinned) < 0 ? h.tabs.length : h.tabs.findIndex((x) => !x.pinned);
  /** Where a tab may go: the indexes of its own group (the pinned tabs, or the others). */
  const groupOf = (h, p) => (p.pinned ? [0, pinCount(h) - 1] : [pinCount(h), h.tabs.length - 1]);
  /** Puts a tab at an index of the window, kept inside its own group. */
  function place(h, p, to) {
    const [lo, hi] = groupOf(h, p);
    to = Math.max(lo, Math.min(hi, to));
    const i = h.tabs.indexOf(p);
    if (i < 0 || i === to) return false;
    h.tabs.splice(i, 1);
    h.tabs.splice(to, 0, p);
    if (p.pinned) savePins(h);
    draw(h);
    return true;
  }
  /** One place to the left (-1) or to the right (1), inside its group. */
  const shift = (h, p, by) => p && place(h, p, h.tabs.indexOf(p) + by);
  /** Pins or unpins a tab: a pinned tab goes at the end of the pinned ones, an unpinned one right after them. */
  function setPinned(h, p, on) {
    if (!p || p.pinned === on) return;
    h.tabs.splice(h.tabs.indexOf(p), 1);
    p.pinned = on;
    h.tabs.splice(pinCount(h), 0, p);
    savePins(h);
    draw(h);
  }
  /** The pinned tabs of the app of a window, kept for the next time: those of all its windows, in order. */
  function savePins(h) {
    if (!h || h.win.isDestroyed()) return;
    const list = [];
    for (const x of hosts.values()) {
      if (x.slug !== h.slug) continue;
      for (const p of x.tabs) {
        if (!p.pinned || p.wc.isDestroyed()) continue;
        let url = p.wc.getURL();
        try { if (new URL(url).origin !== ORIGIN) url = ''; } catch { url = ''; }
        if (!url) url = p.url || `${ORIGIN}/${p.slug}/`; // still loading: the address it was opened with
        list.push({ url, title: p.title || '' });
      }
    }
    settings.set({ pinned: { ...settings.get('pinned'), [h.slug]: list } });
  }
  /** The pinned tabs kept for an app, to open again (only pages of the suite). */
  const savedPins = (slug) => (settings.get('pinned')?.[slug] || []).filter((x) => {
    try { return x && new URL(x.url).origin === ORIGIN && SLUGS.has(slugOf(new URL(x.url).pathname)); } catch { return false; }
  });
  function step(h, by) {
    if (h.tabs.length < 2) return;
    const i = h.tabs.indexOf(h.active);
    activate(h, h.tabs[(i + by + h.tabs.length) % h.tabs.length]);
  }
  /** The keys of the tabs: Ctrl+Tab and Ctrl+Shift+Tab, Ctrl+PageDown and Ctrl+PageUp; on macOS also ⌘⇧] and ⌘⇧[;
   *  moving the tab in front inside its group (pinned or not): ⌘⌥⇧← / ⌘⌥⇧→ and Ctrl+Shift+PageUp / PageDown. */
  function keys(e, i, h) {
    if (i.type !== 'keyDown') return;
    // moving the tab in front: ⌘⌥⇧← / ⌘⌥⇧→ on macOS (Ctrl+Alt+Shift elsewhere), Ctrl+Shift+PageUp / PageDown everywhere
    let move = 0;
    if ((MAC ? i.meta && !i.control : i.control && !i.meta) && i.alt && i.shift && (i.key === 'ArrowLeft' || i.key === 'ArrowRight')) move = i.key === 'ArrowRight' ? 1 : -1;
    else if (i.control && i.shift && !i.meta && !i.alt && (i.key === 'PageDown' || i.key === 'PageUp')) move = i.key === 'PageDown' ? 1 : -1;
    if (move) { e.preventDefault(); shift(h, h.active, move); return; }
    if (i.alt) return;
    let by = 0;
    if (i.control && !i.meta && i.key === 'Tab') by = i.shift ? -1 : 1;
    else if (i.control && !i.meta && !i.shift && (i.key === 'PageDown' || i.key === 'PageUp')) by = i.key === 'PageDown' ? 1 : -1;
    else if (MAC && i.meta && i.shift && !i.control && (i.code === 'BracketRight' || i.code === 'BracketLeft')) by = i.code === 'BracketRight' ? 1 : -1;
    if (!by) return;
    e.preventDefault();
    step(h, by);
  }
  /** The tab bar draws what it is told: the tabs, the one in front, the words, the style. */
  function draw(h) {
    if (h.win.isDestroyed() || h.win.webContents.isDestroyed()) return;
    if (h.active) h.win.setTitle(h.active.title || nameOf(h.active.slug));
    h.win.webContents.send('tabs-state', {
      tabs: h.tabs.filter(live).map((t) => ({ id: t.id, slug: t.slug, title: t.title || nameOf(t.slug), loading: t.wc.isLoading(), pinned: !!t.pinned, plain: !t.title || t.title === nameOf(t.slug) })),
      active: h.active?.id ?? null,
      mac: MAC, full: h.win.isFullScreen(), style: settings.style(), lang: lang(),
      words: { add: t('newTab'), close: t('closeTab'), tabs: t('tabs'), pinned: t('pinned') },
    });
    syncMenu(h);
  }
  /** The items of the Window and File menus about the tab in front of the window in front: pinned, closable, movable
   *  (a window without the tab bar: ⌘W closes it, the rest is off). */
  function syncMenu(h, win = h?.win) {
    if (!win || win.isDestroyed() || BrowserWindow.getFocusedWindow() !== win) return;
    const menu = Menu.getApplicationMenu(), p = h?.active;
    if (!menu) return;
    const set = (id, enabled, checked) => { const it = menu.getMenuItemById(id); if (it) { it.enabled = enabled; if (checked !== undefined) it.checked = checked; } };
    const [lo, hi] = p ? groupOf(h, p) : [0, -1], i = p ? h.tabs.indexOf(p) : -1;
    set('tab-pin', !!p, !!p?.pinned);
    set('tab-close', !p?.pinned);
    set('tab-left', !!p && i > lo);
    set('tab-right', !!p && i < hi);
  }
  app.on('browser-window-focus', (e, win) => syncMenu(hosts.get(win.id) || null, win));
  const hostOf = (e) => hosts.get(BrowserWindow.fromWebContents(e.sender)?.id);
  const tabOf = (h, id) => h?.tabs.find((x) => x.id === id) || null;
  // a tab pressed in the bar comes forward at once; the page takes the keys when the button is released (tabs-focus),
  // so that the bar keeps the pointer while a tab is dragged
  ipcMain.on('tabs-select', (e, id) => { const h = hostOf(e), p = tabOf(h, id); if (p) activate(h, p, false); });
  ipcMain.on('tabs-focus', (e) => { const h = hostOf(e); if (live(h?.active)) h.active.wc.focus(); });
  ipcMain.on('tabs-close', (e, id) => closeByHand(tabOf(hostOf(e), id)));
  ipcMain.on('tabs-new', (e) => { const h = hostOf(e); if (h) newTab(h.win); });
  ipcMain.on('tabs-move', (e, id, to) => {
    const h = hostOf(e), p = tabOf(h, id);
    if (!p || !Number.isInteger(to)) return;
    if (!place(h, p, to)) draw(h);
  });
  ipcMain.on('tabs-detach', (e, id) => moveTab(tabOf(hostOf(e), id)));
  ipcMain.on('tabs-menu', (e, id) => {
    const h = hostOf(e), p = tabOf(h, id);
    if (!p) return;
    const [lo, hi] = groupOf(h, p), i = h.tabs.indexOf(p);
    const others = h.tabs.filter((x) => x !== p && !x.pinned);
    Menu.buildFromTemplate([
      { label: t('newTab'), click: () => newTab(h.win) },
      { type: 'separator' },
      { label: p.pinned ? t('unpinTab') : t('pinTab'), click: () => setPinned(h, p, !p.pinned) },
      { label: t('tabLeft'), accelerator: MAC ? 'Cmd+Alt+Shift+Left' : 'Ctrl+Shift+PageUp', registerAccelerator: false, enabled: i > lo, click: () => shift(h, p, -1) },
      { label: t('tabRight'), accelerator: MAC ? 'Cmd+Alt+Shift+Right' : 'Ctrl+Shift+PageDown', registerAccelerator: false, enabled: i < hi, click: () => shift(h, p, 1) },
      { label: t('moveWindow'), enabled: h.tabs.length > 1, click: () => moveTab(p) },
      { type: 'separator' },
      { label: t('closeTab'), enabled: !p.pinned, click: () => closeByHand(p) },
      { label: t('closeOthers'), enabled: others.length > 0, click: () => { for (const x of others) closeByHand(x); } },
    ]).popup({ window: h.win });
  });

  /* ------------------------------------------------------------ opening */

  /**
   * Opens a page of an app. Without an address: the window of the app comes forward (or opens). With one: a new page —
   * with tabs on, a new tab in the window of the app it was asked from (from), else in the one in front, else in any.
   * Returns the page.
   */
  function openApp(slug, address, { from } = {}) {
    const url = address || `${ORIGIN}/${slug}/`;
    const mine = windowsOf(slug);
    if (!address && mine.length) {
      const win = mine.find((w) => w.isFocused()) || mine[0];
      reveal(win);
      return pageOfWindow(win);
    }
    const mode = settings.tabsMode();
    if (mode !== 'off' && mine.length) {
      const target = (from && mine.includes(from) && from) || mine.find((w) => w.isFocused()) || mine[0];
      const h = hosts.get(target.id);
      if (h) { const p = addTab(h, slug, url); reveal(h.win); return p; }
      if (mode === 'native' && MAC) {
        const p = plainWindow(slug, url, true);
        target.addTabbedWindow(p.win);
        return p;
      }
    }
    if (mode === 'custom') {
      // the first window of the app: its pinned tabs first, as they were left; the page asked for after them (none
      // asked for, and some pinned: the first pinned tab is in front)
      const h = hostWindow(slug);
      const pins = mine.length ? [] : savedPins(slug);
      for (const x of pins) addTab(h, slug, x.url, { pinned: true, title: typeof x.title === 'string' ? x.title.slice(0, 200) : '', show: false });
      if (address || !pins.length) return addTab(h, slug, url);
      activate(h, h.tabs[0]);
      return h.tabs[0];
    }
    return plainWindow(slug, url, mode === 'native');
  }
  /** A new tab with the start page of the app of a window (File › New tab, ⌘T, the + of the tab bar). */
  function newTab(win) {
    const slug = pageOfWindow(win)?.slug || hosts.get(win?.id)?.slug;
    if (!slug) return null;
    return openApp(slug, `${ORIGIN}/${slug}/`, { from: win });
  }
  // the + of the tab bar of macOS
  app.on('new-window-for-tab', () => newTab(BrowserWindow.getFocusedWindow()));
  /** ⌘W / Ctrl+W: the tab in front, with the tab bar of SavOffice; else the window. */
  function closeCurrent(win) {
    if (!win || win.isDestroyed()) return;
    const h = hosts.get(win.id);
    if (h && h.active) closeByHand(h.active); else win.close();
  }

  /** The items of the menus about the tabs, as the setting is now: the File menu and the Window menu. */
  function fileItems() {
    const mode = settings.tabsMode();
    if (mode === 'off') return [{ role: 'close' }];
    const items = [{ label: t('newTab'), accelerator: 'CmdOrCtrl+T', click: () => newTab(BrowserWindow.getFocusedWindow()) }, { type: 'separator' }];
    if (mode === 'native') items.push({ role: 'close' });
    else items.push({ id: 'tab-close', label: t('closeTab'), accelerator: 'CmdOrCtrl+W', click: () => closeCurrent(BrowserWindow.getFocusedWindow()) });
    return items;
  }
  function windowMenu() {
    // the tabs of macOS add their own items (Show Tab Bar, Merge All Windows…) to the Window menu of the system
    if (settings.tabsMode() !== 'custom') return { label: t('window'), role: 'windowMenu' };
    const focused = () => hosts.get(BrowserWindow.getFocusedWindow()?.id);
    const tabs = [
      { label: t('nextTab'), accelerator: 'Ctrl+Tab', registerAccelerator: false, click: () => { const h = focused(); if (h) step(h, 1); } },
      { label: t('prevTab'), accelerator: 'Ctrl+Shift+Tab', registerAccelerator: false, click: () => { const h = focused(); if (h) step(h, -1); } },
      { type: 'separator' },
      { id: 'tab-pin', label: t('pinTab'), type: 'checkbox', checked: false, click: () => { const h = focused(); if (h?.active) setPinned(h, h.active, !h.active.pinned); else syncMenu(h); } },
      { id: 'tab-left', label: t('tabLeft'), accelerator: MAC ? 'Cmd+Alt+Shift+Left' : 'Ctrl+Shift+PageUp', registerAccelerator: false, click: () => { const h = focused(); if (h) shift(h, h.active, -1); } },
      { id: 'tab-right', label: t('tabRight'), accelerator: MAC ? 'Cmd+Alt+Shift+Right' : 'Ctrl+Shift+PageDown', registerAccelerator: false, click: () => { const h = focused(); if (h) shift(h, h.active, 1); } },
      { label: t('moveWindow'), click: () => { const h = focused(); if (h?.active) moveTab(h.active); } },
    ];
    return MAC
      ? { label: t('window'), role: 'window', submenu: [{ role: 'minimize' }, { role: 'zoom' }, { type: 'separator' }, ...tabs, { type: 'separator' }, { role: 'front' }] }
      : { label: t('window'), submenu: [{ role: 'minimize' }, { type: 'separator' }, ...tabs] };
  }

  /** The pages of an app (or all of them) reload; closing them; the style chosen, at once. */
  const reload = (slug) => { for (const p of slug ? pagesOf(slug) : allPages()) p.wc.reload(); };
  const close = (slug) => { for (const p of pagesOf(slug)) { if (p.host) closeTab(p); else p.win.close(); } };
  function setStyle(style) {
    for (const p of allPages()) p.wc.send('desk-style', style);
    for (const h of hosts.values()) draw(h);
  }

  /** Where the links of a window go. */
  function guard(wc) {
    wc.setWindowOpenHandler(({ url }) => {
      let u;
      try { u = new URL(url); } catch { return { action: 'deny' }; }
      if (url === 'about:blank' || u.protocol === 'blob:') return { action: 'allow' };
      if (u.origin === ORIGIN && SLUGS.has(slugOf(u.pathname))) {
        const to = slugOf(u.pathname), mine = pages.get(wc.id)?.slug || slugOfPage(wc);
        // a file (a photo opened in a new tab): a new tab of the app it was opened from
        if (isFile(u) && SLUGS.has(mine)) openApp(mine, url, { from: windowOf(wc) });
        else if (!openOther(to, url)) openApp(to, url, { from: windowOf(wc) });
        return { action: 'deny' };
      }
      if (isSavAccount(u)) { openProvider(url, wc, windowOf(wc)); return { action: 'deny' }; }
      if (isGoogle(u)) return { action: 'allow', overrideBrowserWindowOptions: { width: 520, height: 720, autoHideMenuBar: true } };
      if (/^https?:|^mailto:/.test(u.protocol)) shell.openExternal(url);
      return { action: 'deny' };
    });
    wc.on('will-navigate', (e, url) => {
      let u;
      try { u = new URL(url); } catch { e.preventDefault(); return; }
      if (u.origin === ORIGIN && SLUGS.has(slugOf(u.pathname))) {
        // another app of the suite (SavDrive opening a document in SavDocuments): installed, in its own window or app;
        // not installed, here, from the network
        const to = slugOf(u.pathname), from = pages.get(wc.id)?.slug;
        if (from && to !== from && !isFile(u) && openOther(to, url)) e.preventDefault();
        return;
      }
      if (isSavAccount(u)) { e.preventDefault(); openProvider(url, wc, windowOf(wc)); return; } // in its own session (openProvider)
      if (isGoogle(u)) return;
      e.preventDefault();
      if (/^https?:|^mailto:/.test(u.protocol)) shell.openExternal(url);
    });
    wc.on('did-create-window', (child) => guard(child.webContents));
    wc.on('context-menu', (e, p) => {
      const items = [];
      if (p.misspelledWord) {
        for (const s of p.dictionarySuggestions.slice(0, 5)) items.push({ label: s, click: () => wc.replaceMisspelling(s) });
        if (items.length) items.push({ type: 'separator' });
      }
      if (p.linkURL && /^https?:/.test(p.linkURL)) items.push({ label: t('openLink'), click: () => shell.openExternal(p.linkURL) }, { label: t('link'), click: () => clipboard.writeText(p.linkURL) }, { type: 'separator' });
      if (p.mediaType === 'image') items.push({ label: t('image'), click: () => wc.copyImageAt(p.x, p.y) }, { type: 'separator' });
      if (p.isEditable) items.push({ role: 'cut', label: t('cut'), enabled: p.editFlags.canCut }, { role: 'copy', label: t('copy'), enabled: p.editFlags.canCopy }, { role: 'paste', label: t('paste'), enabled: p.editFlags.canPaste }, { role: 'selectAll', label: t('all') });
      else if (p.selectionText) items.push({ role: 'copy', label: t('copy') });
      if (!items.length) return;
      Menu.buildFromTemplate(items).popup();
    });
  }

  return { pages, pagesOf, windowsOf, pageOfWindow, openApp, newTab, closeCurrent, reveal, reload, close, setStyle, fileItems, windowMenu, guard, events };
}

/** Permissions the apps may ask for, and the browser they look like (some sites, Google sign-in, refuse "Electron"). */
function prepareSession(session) {
  session.defaultSession.setPermissionRequestHandler((wc, permission, done, details) => {
    // the location only for the pages of SavDiary, which ask for it when the person presses for it
    if (permission === 'geolocation') return done(/^https:\/\/www\.savoffice\.eu\/savdiary\//.test(details?.requestingUrl || wc.getURL()));
    done(['notifications', 'clipboard-read', 'clipboard-sanitized-write', 'fullscreen', 'media', 'fileSystem', 'persistent-storage', 'window-management'].includes(permission));
  });
}

module.exports = { lang, t, nameOf, iconFor, isGoogle, isSavAccount, makeWindows, prepareSession };
