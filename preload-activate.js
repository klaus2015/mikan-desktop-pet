const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('licAPI', {
  activate: (key) => ipcRenderer.invoke('lic:activate', key),
  done: () => ipcRenderer.send('lic:done'),
  quit: () => ipcRenderer.send('lic:quit'),
  buy: () => ipcRenderer.send('lic:buy'),
});
