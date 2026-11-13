const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('mikanAPI', {
  onCursor: (cb) => ipcRenderer.on('mikan:cursor', (_e, p) => cb(p)),
  onKey: (cb) => ipcRenderer.on('mikan:key', (_e, p) => cb(p)),
  onWheel: (cb) => ipcRenderer.on('mikan:wheel', (_e, p) => cb(p)),
  onDragMove: (cb) => ipcRenderer.on('mikan:drag-move', (_e, p) => cb(p)),
  onDragEnd: (cb) => ipcRenderer.on('mikan:drag-end', () => cb()),
  onPause: (cb) => ipcRenderer.on('mikan:pause', (_e, p) => cb(p)),
  onSound: (cb) => ipcRenderer.on('mikan:sound', (_e, p) => cb(p)),
  onBreed: (cb) => ipcRenderer.on('mikan:breed', (_e, p) => cb(p)),

  setHit: (rect) => ipcRenderer.send('mikan:hit', rect),
  logState: (name) => ipcRenderer.send('mikan:state', name),
  // Renderer console output never reaches the terminal, so art-layer warnings
  // go through here and are echoed by the main process.
  reportArt: (msg) => ipcRenderer.send('mikan:art', String(msg)),
  saveBreed: (name) => ipcRenderer.send('mikan:breed-changed', name),
  dragStart: (pt) => ipcRenderer.send('mikan:drag-start', pt),
  dragEnd: () => ipcRenderer.send('mikan:drag-end'),
});
