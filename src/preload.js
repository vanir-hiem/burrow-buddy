const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('buddy', {
  onMood: (cb) => ipcRenderer.on('buddy:mood', (_e, p) => cb(p)),
  onWear: (cb) => ipcRenderer.on('buddy:wear', (_e, p) => cb(p)),
  onTips: (cb) => ipcRenderer.on('buddy:tips', (_e, p) => cb(p)),
  onDo: (cb) => ipcRenderer.on('buddy:do', (_e, p) => cb(p)),
  onPeek: (cb) => ipcRenderer.on('buddy:peek', (_e, p) => cb(p)),
  ready: () => ipcRenderer.send('buddy:ready'),
  action: (id) => ipcRenderer.send('buddy:action', id),
  ignoreMouse: (v) => ipcRenderer.send('buddy:ignore-mouse', v),
  onUnhot: (cb) => ipcRenderer.on('buddy:unhot', () => cb()),
  onSkin: (cb) => ipcRenderer.on('buddy:skin', (_e, p) => cb(p)),
  onMascot: (cb) => ipcRenderer.on('buddy:mascot', (_e, p) => cb(p)),
  onMascotPlay: (cb) => ipcRenderer.on('buddy:mascot-play', (_e, p) => cb(p)),
  mascotData: (key) => ipcRenderer.invoke('buddy:mascot-data', key),
  onClue: (cb) => ipcRenderer.on('buddy:clue', (_e, p) => cb(p)),
  clueOpen: () => ipcRenderer.invoke('buddy:clue-open'),
  icons: (ids) => ipcRenderer.invoke('buddy:icons', ids),
  drag: (dx, dy) => ipcRenderer.send('buddy:drag', { dx, dy }),
  dragEnd: () => ipcRenderer.send('buddy:drag-end')
});
