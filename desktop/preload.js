const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('tajwidDesktop', {
  setDark: (dark) => ipcRenderer.send('dark', dark === true),
});
