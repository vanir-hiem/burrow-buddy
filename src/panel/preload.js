const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('api', {
  invoke: (ch, arg) => ipcRenderer.invoke('panel:invoke', ch, arg),
  onData: (cb) => ipcRenderer.on('panel:data', (_e, topic, payload) => cb(topic, payload)),
  onTab: (cb) => ipcRenderer.on('panel:tab', (_e, tab) => cb(tab))
});
