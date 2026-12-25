const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('api', {
  invoke: (ch, arg) => ipcRenderer.invoke('panel:invoke', ch, arg).catch((e) => { throw new Error(e.message.replace(/^Error invoking remote method '[^']*': (Error: )?/, '')); }), // what went wrong, without Electron's own words before it
  onData: (cb) => ipcRenderer.on('panel:data', (_e, topic, payload) => cb(topic, payload)),
  onTab: (cb) => ipcRenderer.on('panel:tab', (_e, tab) => cb(tab))
});
