const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  getAppInfo: () => ipcRenderer.invoke('app:getInfo'),
  pickFiles: () => ipcRenderer.invoke('dialog:pickFiles'),
  pickOutputDir: () => ipcRenderer.invoke('dialog:pickOutputDir'),
  statFile: (filePath) => ipcRenderer.invoke('file:stat', filePath),
  probeFile: (filePath) => ipcRenderer.invoke('file:probe', filePath),
  readPreviewChunk: (filePath) => ipcRenderer.invoke('file:readPreviewChunk', filePath),
  getPathForFile: (file) => webUtils.getPathForFile(file),
  getMediaUrl: (filePath) => `mint-media://local/?path=${encodeURIComponent(filePath)}`,
  convertAudio: (payload) => ipcRenderer.invoke('audio:convert', payload),
  cancelConversion: (taskId) => ipcRenderer.invoke('audio:cancel', taskId),
  onProgress: (callback) => {
    const listener = (_event, data) => callback(data);
    ipcRenderer.on('audio:progress', listener);
    return () => ipcRenderer.removeListener('audio:progress', listener);
  },
  showItemInFolder: (filePath) => ipcRenderer.invoke('shell:showItemInFolder', filePath),
  openPath: (targetPath) => ipcRenderer.invoke('shell:openPath', targetPath),
  getWindowState: () => ipcRenderer.invoke('window:getState'),
  toggleFullscreen: () => ipcRenderer.invoke('window:toggleFullscreen'),
  onWindowState: (callback) => {
    const listener = (_event, state) => callback(state);
    ipcRenderer.on('window:state', listener);
    return () => ipcRenderer.removeListener('window:state', listener);
  },
});
