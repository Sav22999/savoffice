/*
 * SavOffice — the tab bar of SavOffice (tabs/, common.js): what it is told to draw, and what it asks for.
 *   onState(fn)   fn({ tabs: [{ id, slug, title, loading, pinned }], active, mac, full, style, lang, words }) at every change
 *   select(id), focus() (the page in front takes the keys), close(id), add(), move(id, index) (kept inside the group of
 *   the tab: pinned or not), detach(id), menu(id) (pin, unpin, move left or right are there)
 */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('SavTabs', {
  onState: (fn) => ipcRenderer.on('tabs-state', (e, st) => fn(st)),
  select: (id) => ipcRenderer.send('tabs-select', +id),
  focus: () => ipcRenderer.send('tabs-focus'),
  close: (id) => ipcRenderer.send('tabs-close', +id),
  add: () => ipcRenderer.send('tabs-new'),
  move: (id, index) => ipcRenderer.send('tabs-move', +id, Math.trunc(+index)),
  detach: (id) => ipcRenderer.send('tabs-detach', +id),
  menu: (id) => ipcRenderer.send('tabs-menu', +id),
});
