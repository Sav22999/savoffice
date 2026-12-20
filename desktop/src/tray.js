/*
 * SavOffice for Mac, Windows and Linux — the icon of SavOffice in the menu bar (macOS) or in the tray (Windows, Linux),
 * in the Toolbox only, when the setting "tray" is on.
 *   a click        a small panel under the icon (traypanel/): the installed apps, to open them, with a search, as the grid
 *                  of the SavOffice button in the apps; the uploads going on; Open SavOffice, Quit
 *   right click    the same as a menu (on Linux the only way: most trays there give no click to the app)
 *   uploading      while SavDrive, SavPhotos or SavPdfs upload files (uploads.js), a ring turns over the corner of the icon and its
 *                  tooltip says how far it is and, estimated, how long it still needs; the panel also says for how long it has
 *                  been going
 * The mark in colour, as the rules of the logo want (savoffice.eu/logos/), or in one colour if chosen in the settings
 * (trayLook: automatic, black or white); the ring over it is an exception chosen on purpose. The pictures are drawn by
 * tools/tray.js into tray/. What the panel shows is chosen in the settings too (traySearch, trayApps, trayCloud, …).
 * SavOffice stays in the Dock (macOS) or the taskbar (Windows, Linux) unless "trayNoDock" is on (dock()). On macOS the
 * panel floats over full-screen apps as a panel, without the dock.hide() Electron would otherwise do for visibleOnFullScreen.
 */
const path = require('path');
const { app, BrowserWindow, Menu, Tray, ipcMain, nativeImage, nativeTheme, screen } = require('electron');
const settings = require('./settings');
const uploads = require('./uploads');
const { lang } = require('./common');

const MAC = process.platform === 'darwin';
const DIR = path.join(__dirname, 'tray');
const W = {
  it: { show: 'Apri SavOffice', quit: 'Esci da SavOffice', left: '{app}: ancora {left} file su {n} ({pc}%)', eta: 'ancora circa {t}', none: 'Nessuna app installata' },
  en: { show: 'Open SavOffice', quit: 'Quit SavOffice', left: '{app}: {left} of {n} files left ({pc}%)', eta: 'about {t} left', none: 'No app installed' },
};
const t = (k, v = {}) => W[lang()][k].replace(/\{(\w+)\}/g, (m, x) => v[x] ?? m);

let tray = null, panel = null, deps = null, poll = null, spin = null, step = 0, hiddenAt = 0;
let busy = [], lastKey = '', shown = '';
const pictures = new Map();
const look = () => (settings.LOOKS.includes(settings.get('trayLook')) ? settings.get('trayLook') : 'color');
/** The pictures of the look chosen: '' in colour, 'Black' or 'White'; automatic is the black one tinted by macOS (a template
 * image), or on Windows and Linux the one for the theme of the system (the taskbar on Windows). */
function ink() {
  const l = look();
  if (l === 'color') return '';
  if (l === 'black' || (l === 'auto' && MAC)) return 'Black';
  if (l === 'white') return 'White';
  return (nativeTheme.shouldUseDarkColorsForSystemIntegratedUI ?? nativeTheme.shouldUseDarkColors) ? 'White' : 'Black';
}
/** The picture of the icon: the mark of SavOffice (null), or with the ring of the uploads at step n (0-7). */
function picture(n) {
  const name = (n === null ? 'tray' : `trayBusy`) + (MAC ? 'Mac' : '') + ink() + (n === null ? '' : n);
  const template = MAC && look() === 'auto', key = name + (template ? ':template' : '');
  if (!pictures.has(key)) {
    const img = nativeImage.createFromPath(path.join(DIR, name + '.png'));
    if (template) img.setTemplateImage(true);
    pictures.set(key, img);
  }
  return pictures.get(key);
}
/** What the panel shows, as the settings say. */
const opts = () => ({ search: settings.get('traySearch') !== false, apps: settings.get('trayApps') !== false, cloud: !!settings.get('trayCloud'),
  uploads: settings.get('trayUploads') !== false, updates: settings.get('trayUpdates') !== false });

const pc = (u) => (u.size ? Math.min(99, Math.floor((u.sent / u.size) * 100)) : 0);
const nameOf = (slug) => deps.apps(true).find((a) => a.slug === slug)?.name || slug;
/**
 * A length of time, short and rounded as an estimate should be (as ../../assets/savoffice/eta.js writes it): "45 s",
 * "3 min 20 s", "12 min", "1 h 05 min", "3 days 4 h". about: rounded a little more (a time still to go).
 */
function duration(sec, it, about) {
  let s = Math.max(0, Math.round(sec));
  if (about) s = s < 60 ? Math.max(5, Math.ceil(s / 5) * 5) : s < 600 ? Math.ceil(s / 10) * 10 : Math.ceil(s / 60) * 60;
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60), r = s % 60;
  if (m < 10) return r ? `${m} min ${r} s` : `${m} min`;
  if (m < 60) return `${m} min`;
  const hh = Math.floor(m / 60), mm = String(m % 60).padStart(2, '0');
  if (hh < 48) return `${hh} h ${mm} min`;
  const d = Math.floor(hh / 24);
  return `${d} ${it ? 'giorni' : 'days'} ${hh % 24} h`;
}
const upText = (u) => t('left', { app: nameOf(u.slug), left: u.left, n: u.n, pc: pc(u) })
  + (u.eta != null ? ' · ' + t('eta', { t: duration(Math.max(5, u.eta - (Date.now() - u.at) / 1000), lang() === 'it', true) }) : '');

/** The tallest the panel can be: the screen of the icon, less a margin, and never more than MAX_H. */
const MAX_H = 720, MIN_H = 160;
function maxHeight() {
  const b = tray?.getBounds(), known = b && b.width > 0 && b.height > 0;
  const at = known ? { x: b.x + b.width / 2, y: b.y + b.height / 2 } : screen.getCursorScreenPoint();
  return Math.max(MIN_H, Math.min(MAX_H, screen.getDisplayNearestPoint(at).workArea.height - 24));
}

/** What the panel shows; max: its tallest, so that the grid of the apps scrolls in what is left and the bottom stays in. */
const state = () => ({
  max: maxHeight(),
  lang: lang(),
  apps: deps.apps(),
  uploads: busy.map((u) => ({ ...u, name: nameOf(u.slug), pc: pc(u) })),
  opts: opts(),
  cloud: deps.cloud?.() || null,
  updates: deps.updates?.() || 0,
});

function menu() {
  const apps = deps.apps();
  return Menu.buildFromTemplate([
    { label: t('show'), click: () => deps.show() },
    ...(busy.length ? [{ type: 'separator' }, ...busy.map((u) => ({ label: upText(u), click: () => deps.open(u.slug) }))] : []),
    { type: 'separator' },
    ...(apps.length ? apps.map((a) => ({ label: a.name, click: () => deps.open(a.slug) })) : [{ label: t('none'), enabled: false }]),
    { type: 'separator' },
    { label: t('quit'), click: () => app.quit() },
  ]);
}

/** The uploads again (every 1.5 s): the ring, the tooltip, the menu, the panel. */
function refresh(force) {
  if (!tray) return;
  busy = uploads.active();
  const key = JSON.stringify([busy, lang(), deps.apps().map((a) => a.slug), opts(), look(), ink(), deps.cloud?.(), deps.updates?.()]);
  if (!force && key === lastKey) return;
  const lookChanged = JSON.stringify([look(), ink()]) !== shown; // the colour of the icon chosen again, or the theme changed
  shown = JSON.stringify([look(), ink()]);
  lastKey = key;
  const tip = busy.length ? ['SavOffice', ...busy.map(upText)].join('\n') : 'SavOffice';
  tray.setToolTip(tip);
  // the uploads: the ring turns over the icon while they last
  if (busy.length && !spin) spin = setInterval(() => { step = (step + 1) % 8; tray?.setImage(picture(step)); }, 120);
  if (!busy.length && (spin || lookChanged)) { clearInterval(spin); spin = null; tray.setImage(picture(null)); }
  if (process.platform === 'linux') tray.setContextMenu(menu());
  if (panel && !panel.isDestroyed()) panel.webContents.send('tray-state', state());
}

/** Under the icon (above it with a tray at the bottom of the screen), always inside the screen. */
function place() {
  const b = tray.getBounds(), [w, h] = panel.getSize();
  const known = b.width > 0 && b.height > 0;
  const at = known ? { x: b.x + b.width / 2, y: b.y + b.height / 2 } : screen.getCursorScreenPoint();
  const wa = screen.getDisplayNearestPoint(at).workArea;
  let x = Math.round(at.x - w / 2), y;
  if (at.y < wa.y + wa.height / 2) y = known ? b.y + b.height + 4 : wa.y + 8;
  else y = (known ? b.y : wa.y + wa.height) - h - 8;
  x = Math.max(wa.x + 8, Math.min(x, wa.x + wa.width - w - 8));
  y = Math.max(wa.y + 4, Math.min(y, wa.y + wa.height - h - 4));
  panel.setPosition(x, Math.round(y));
}

function makePanel() {
  panel = new BrowserWindow({
    width: 400, height: 420, show: false, frame: false, resizable: false, movable: false, minimizable: false, maximizable: false,
    fullscreenable: false, skipTaskbar: true, alwaysOnTop: true, title: 'SavOffice',
    ...(MAC ? { type: 'panel', vibrancy: 'popover', visualEffectState: 'active', backgroundColor: '#00000000', roundedCorners: true } : {}),
    webPreferences: { preload: path.join(__dirname, 'tray-preload.js'), contextIsolation: true, sandbox: true },
  });
  // skipTransformProcessType: otherwise Electron hides the Dock icon for visibleOnFullScreen; dock() decides about it
  if (MAC) panel.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
  panel.on('blur', () => { if (!panel.webContents.isDevToolsOpened()) { panel.hide(); hiddenAt = Date.now(); } });
  panel.on('closed', () => { panel = null; });
  panel.webContents.on('will-navigate', (e) => e.preventDefault());
  panel.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  panel.loadFile(path.join(__dirname, 'traypanel', 'index.html'));
}

function toggle() {
  if (panel && panel.isVisible()) { panel.hide(); return; }
  if (Date.now() - hiddenAt < 250) return; // the click on the icon that has just hidden it (it took the focus away)
  if (!panel) makePanel();
  deps.askCloud?.(); // the space of SavDrive again: the panel gets it at the next refresh
  const show = () => { place(); panel.show(); panel.focus(); panel.webContents.send('tray-shown', state()); };
  if (panel.webContents.isLoading()) panel.webContents.once('did-finish-load', show); else show();
}

function create() {
  tray = new Tray(picture(null));
  tray.setToolTip('SavOffice');
  if (process.platform === 'linux') tray.setContextMenu(menu());
  else {
    tray.on('click', toggle);
    tray.on('right-click', () => { panel?.hide(); tray.popUpContextMenu(menu()); });
  }
  lastKey = ''; shown = '';
  refresh(true);
  poll = setInterval(() => refresh(false), 1500);
}
function destroy() {
  clearInterval(poll); clearInterval(spin); poll = spin = null;
  panel?.destroy(); panel = null;
  tray?.destroy(); tray = null;
}

/** SavOffice out of the Dock or the taskbar: only while the icon is there to open it again, and if "trayNoDock" asks so. */
const noDock = () => !!tray && !!settings.get('trayNoDock');
/** macOS: the Dock (and ⌘Tab). Windows and Linux: the button of the window of SavOffice in the taskbar (the apps of
 * their own keep theirs; on Linux it works where the desktop honours it, as X11 does). */
function dock() {
  const hide = noDock();
  if (MAC) {
    if (!app.dock) return;
    if (hide && app.dock.isVisible()) app.dock.hide();
    else if (!hide && !app.dock.isVisible()) app.dock.show().catch(() => {});
    return;
  }
  const win = deps.launcher?.();
  if (win && !win.isDestroyed()) win.setSkipTaskbar(hide);
}

/** The icon there or not, as the setting says (again at every change of the settings). */
function apply() {
  const want = settings.get('tray') !== false;
  if (want && !tray) create();
  else if (!want && tray) destroy();
  else refresh(true);
  dock();
}

/**
 * d: { apps(all?) → [{ slug, name, short }] (the installed ones in their order; all: the catalog), open(slug), show(),
 *      launcher() → the window of SavOffice, if open (Windows, Linux: out of the taskbar with "trayNoDock") }.
 */
function init(d) {
  deps = d;
  ipcMain.handle('tray-state', () => state());
  ipcMain.handle('tray-open', (e, slug) => { panel?.hide(); deps.open(String(slug)); });
  ipcMain.handle('tray-show', (e, v) => { panel?.hide(); deps.show(['all', 'installed', 'updates', 'settings'].includes(v) ? v : undefined); });
  ipcMain.handle('tray-hide', () => { panel?.hide(); hiddenAt = 0; });
  ipcMain.handle('tray-quit', () => app.quit());
  ipcMain.handle('tray-size', (e, h) => {
    if (!panel || panel.isDestroyed()) return;
    const want = Math.max(MIN_H, Math.min(maxHeight(), Math.round(+h || 0)));
    if (panel.getSize()[1] !== want) { panel.setSize(400, want); if (panel.isVisible()) place(); }
  });
  // automatic on Windows and Linux: the white or black icon again when the theme of the system changes
  nativeTheme.on('updated', () => { if (tray && look() === 'auto' && !MAC) refresh(true); });
  apply();
}

module.exports = { init, apply, toggle, noDock, refresh: () => refresh(true), get panel() { return panel; }, get tray() { return tray; } };
