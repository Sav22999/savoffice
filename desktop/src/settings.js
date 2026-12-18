/*
 * SavOffice for Mac — the settings of the Toolbox, in HOME/settings.json (env.js).
 *   autoUpdate  the closed apps update by themselves; the open ones wait until they are closed
 *   checkHours  how often to look for new versions
 *   separate    every app is an app of its own (Dock, ⌘Tab), made by bundles.js in ~/Applications/SavOffice/
 *   shortcuts   (with separate off, or while developing) an icon that opens the app in a window of SavOffice
 *   lang        'auto' | 'it' | 'en' (the Toolbox; the apps follow the language of the system)
 *   days        the last days (up to 30, YYYY-MM-DD) SavOffice was used: the invitation to support it after 10 of them
 *   giveNext    not before this time (ms) the invitation again (Not now: 4 months; Donate or I already donated: one year)
 *   tray        the icon of SavOffice in the menu bar (macOS) or tray (Windows, Linux): tray.js
 *   trayLook    'color' | 'auto' | 'black' | 'white': that icon in colour, or in one colour (auto: macOS tints it for the
 *               menu bar, Windows and Linux follow the theme of the system)
 *   traySearch, trayApps, trayCloud, trayUploads, trayUpdates  what the panel of that icon shows: the search, the apps,
 *               the space of SavDrive always (off: only when it is almost full), the uploads, the updates ready
 *   trayNoDock  while that icon is there, SavOffice leaves the Dock and ⌘Tab (macOS) or the taskbar (Windows, Linux)
 *   style       'soft' | 'tilt' | 'glass': the style of SavComponents in the Toolbox and in the installed apps (app-preload.js)
 *   tabs        several pages of an app in one window, as tabs (common.js): every file opened goes into a new tab; off,
 *               one window per app
 *   tabsLook    'custom' | 'native' (macOS only): the tab bar of SavOffice (the default) or the tabs of macOS (windows
 *               grouped by the system, as Finder and Safari); Windows and Linux always use the tab bar of SavOffice
 *   tabsLookChosen  tabsLook was chosen in the settings: until then it is 'custom' whatever the file says (SavOffice 1.3.17
 *               wrote 'native', then the default, into every settings file)
 *   windows     where the windows of each app were, to open them there again
 *   pinned      the pinned tabs of each app ({ slug: [{ url, title }] }, common.js), opened again with its first window
 *   account     the name and address of who is signed in (shown also without a connection)
 *   lastVersion the version of SavOffice of the last start: when it changes, the update goes into the history (store.js)
 *   selfPending { version, notes } of the new SavOffice ready to install: its notes go into the history once it is in
 */
const fs = require('fs');
const path = require('path');

const DEFAULTS = { autoUpdate: true, checkHours: 6, shortcuts: true, separate: true, lang: 'auto', style: 'soft', tabs: true, tabsLook: 'custom', tabsLookChosen: false, tray: true, trayLook: 'color', traySearch: true, trayApps: true, trayCloud: false, trayUploads: true, trayUpdates: true, trayNoDock: false, days: [], giveNext: 0, windows: {}, pinned: {}, account: {}, order: [], lastVersion: '', selfPending: {} };
const STYLES = ['soft', 'tilt', 'glass']; // the styles of SavComponents offered (sav-style-*)
const LOOKS = ['color', 'auto', 'black', 'white']; // the icon in the menu bar or tray
const TAB_LOOKS = ['custom', 'native']; // the tabs on macOS
const env = require('./env');
let data = null;
// the Toolbox writes HOME/settings.json; an app reads it (fresh: the Toolbox may change it) and writes only its own window
// and its pinned tabs, in its profile
const file = () => path.join(env.PROFILE, 'settings.json');
const shared = () => { try { return JSON.parse(fs.readFileSync(path.join(env.HOME, 'settings.json'), 'utf8')); } catch { return {}; } };

/** The look of the tabs only counts once it was chosen (tabsLookChosen): else the default. */
const chosen = (d) => { if (!d.tabsLookChosen) d.tabsLook = DEFAULTS.tabsLook; return d; };

function all() {
  if (env.APP) {
    let own = {};
    try { own = JSON.parse(fs.readFileSync(file(), 'utf8')); } catch { /* first time */ }
    return chosen({ ...DEFAULTS, ...shared(), windows: own.windows || {}, pinned: own.pinned || {} });
  }
  if (!data) {
    try { data = chosen({ ...DEFAULTS, ...JSON.parse(fs.readFileSync(file(), 'utf8')) }); } catch { data = { ...DEFAULTS }; }
  }
  return data;
}
const get = (k) => all()[k];
function set(patch) {
  // an app keeps only where its window was and its pinned tabs
  if (env.APP) patch = Object.fromEntries(Object.entries(patch).filter(([k]) => k === 'windows' || k === 'pinned'));
  const d = env.APP ? (({ windows, pinned }) => ({ windows, pinned }))(all()) : all();
  for (const [k, v] of Object.entries(patch)) if (k in DEFAULTS && typeof v === typeof DEFAULTS[k] && (k !== 'style' || STYLES.includes(v)) && (k !== 'trayLook' || LOOKS.includes(v)) && (k !== 'tabsLook' || TAB_LOOKS.includes(v))) d[k] = v;
  if (TAB_LOOKS.includes(patch.tabsLook)) d.tabsLookChosen = true;
  try {
    fs.mkdirSync(path.dirname(file()), { recursive: true });
    fs.writeFileSync(file() + '.tmp', JSON.stringify(d, null, 2));
    fs.renameSync(file() + '.tmp', file());
  } catch { /* the next time */ }
  return d;
}

/** The style of SavComponents chosen (always one of STYLES). */
const style = () => (STYLES.includes(all().style) ? all().style : 'soft');

/** How the windows of the apps hold their pages: 'off' (one window per app), 'custom' (the tab bar of SavOffice), 'native' (the tabs of macOS, when chosen). */
const tabsMode = () => {
  const a = all();
  if (a.tabs === false) return 'off';
  return process.platform === 'darwin' && a.tabsLook === 'native' ? 'native' : 'custom';
};

module.exports = { all, get, set, style, tabsMode, STYLES, LOOKS };
