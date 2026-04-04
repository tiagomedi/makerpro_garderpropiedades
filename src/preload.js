const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('watermarkAPI', {
  openFileDialog: () => ipcRenderer.invoke('open-file-dialog'),
  processImages: (imagePaths, options) =>
    ipcRenderer.invoke('process-images', { imagePaths, options }),
  revealInFinder: (filePath) => ipcRenderer.invoke('reveal-in-finder', filePath),
  showResultDialog: (payload) => ipcRenderer.invoke('show-result-dialog', payload),
  onProgress: (callback) => {
    ipcRenderer.on('progress-update', (_event, value) => callback(value));
  },
  removeProgressListener: () => {
    ipcRenderer.removeAllListeners('progress-update');
  }
});
