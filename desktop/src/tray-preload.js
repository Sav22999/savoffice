/* SavOffice — what the panel of the icon in the menu bar or tray (traypanel/) can ask tray.js (window.savtray). */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('savtray', {
  state: () => ipcRenderer.invoke('tray-state'),
  open: (slug) => ipcRenderer.invoke('tray-open', String(slug)),
  /** the window of SavOffice, on a view ('updates', 'settings', …) if given */
  show: (view) => ipcRenderer.invoke('tray-show', view ? String(view) : ''),
  hide: () => ipcRenderer.invoke('tray-hide'),
  quit: () => ipcRenderer.invoke('tray-quit'),
  size: (h) => ipcRenderer.invoke('tray-size', +h || 0),
  /** fn(state) at every change of the uploads or of the apps */
  onState: (fn) => ipcRenderer.on('tray-state', (e, s) => fn(s)),
  /** fn(state) each time the panel is shown */
  onShown: (fn) => ipcRenderer.on('tray-shown', (e, s) => fn(s)),
});
