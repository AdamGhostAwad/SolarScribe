/* Solarscribe desktop: hands files opened from the operating system to the page. Nothing else is exposed. */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('solarscribeNative', {
  onOpenFile(callback) {
    ipcRenderer.on('open-file', (_event, file) => callback(file));
    ipcRenderer.send('renderer-ready');
  },
});
