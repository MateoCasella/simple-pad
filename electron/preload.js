const { contextBridge, ipcRenderer } = require('electron');
const versionPrefix = '--simple-pad-version=';
const versionArgument = process.argv.find(arg => arg.startsWith(versionPrefix));

contextBridge.exposeInMainWorld('simplePadDesktop', {
  isDesktop: true,
  configureSpelling: config => ipcRenderer.send('spelling:configure', config),
  onSpellingAction: callback => { ipcRenderer.on('spelling:action', (_event, action) => callback(action)); },
  version: versionArgument?.slice(versionPrefix.length) || null,
  openFile: () => ipcRenderer.invoke('dialog:openFile'),
  saveFile: (opts) => ipcRenderer.invoke('dialog:saveFile', opts),
  minimize: () => ipcRenderer.send('window:minimize'),
  toggleMaximize: () => ipcRenderer.send('window:toggleMaximize'),
  close: () => ipcRenderer.send('window:close')
});
