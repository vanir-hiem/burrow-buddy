const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('buddy', {
  onMood: (cb) => ipcRenderer.on('buddy:mood', (_e, p) => cb(p)),
  onTips: (cb) => ipcRenderer.on('buddy:tips', (_e, p) => cb(p)),
  onDo: (cb) => ipcRenderer.on('buddy:do', (_e, p) => cb(p)),
  onPeek: (cb) => ipcRenderer.on('buddy:peek', (_e, p) => cb(p)),
  ready: () => ipcRenderer.send('buddy:ready'),
  action: (id) => ipcRenderer.send('buddy:action', id),
  ignoreMouse: (v) => ipcRenderer.send('buddy:ignore-mouse', v),
  onAt: (cb) => ipcRenderer.on('buddy:at', (_e, p) => cb(p)),
  onUnhot: (cb) => ipcRenderer.on('buddy:unhot', () => cb()),
  onSkin: (cb) => ipcRenderer.on('buddy:skin', (_e, p) => cb(p)),
  onMascot: (cb) => ipcRenderer.on('buddy:mascot', (_e, p) => cb(p)),
  onMascotPlay: (cb) => ipcRenderer.on('buddy:mascot-play', (_e, p) => cb(p)),
  mascotData: (key) => ipcRenderer.invoke('buddy:mascot-data', key),
  // 0.13.0 extras: pets, random event visitors, the light beam
  onExtras: (cb) => ipcRenderer.on('buddy:extras', (_e, p) => cb(p)),
  onExtrasDo: (cb) => ipcRenderer.on('buddy:extras-do', (_e, p) => cb(p)),
  onVisitor: (cb) => ipcRenderer.on('buddy:visitor', (_e, p) => cb(p)),
  extraModel: (what) => ipcRenderer.invoke('buddy:extra-model', what),
  onClue: (cb) => ipcRenderer.on('buddy:clue', (_e, p) => cb(p)),
  clueOpen: () => ipcRenderer.invoke('buddy:clue-open'),
  icons: (ids) => ipcRenderer.invoke('buddy:icons', ids),
  grow: (px) => ipcRenderer.invoke('buddy:grow', px),
  drag: (dx, dy) => ipcRenderer.send('buddy:drag', { dx, dy }),
  dragEnd: () => ipcRenderer.send('buddy:drag-end')
});
