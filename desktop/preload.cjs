/* Solarscribe desktop: hands files opened from the operating system to the page. Nothing else is exposed. */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('solarscribeNative', {
  onOpenLink(callback) {
    ipcRenderer.on('open-link', (_event, hash) => callback(hash));
  },
  onOpenFile(callback) {
    ipcRenderer.on('open-file', (_event, file) => callback(file));
    ipcRenderer.send('renderer-ready');
  },
});
