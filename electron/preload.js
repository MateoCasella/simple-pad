const { contextBridge, ipcRenderer } = require('electron');
const argv = Array.isArray(process.argv) ? process.argv : [];
const versionPrefix = '--simple-pad-version=';
const versionArgument = argv.find(arg => arg.startsWith(versionPrefix));

contextBridge.exposeInMainWorld('simplePadDesktop', {
  isDesktop: true,
  configureSpelling: config => ipcRenderer.send('spelling:configure', config),
  onSpellingAction: callback => { ipcRenderer.on('spelling:action', (_event, action) => callback(action)); },
  version: versionArgument?.slice(versionPrefix.length) || null,
  openFile: () => ipcRenderer.invoke('dialog:openFile'),
  saveFile: (opts) => ipcRenderer.invoke('dialog:saveFile', opts),
  onOpenFile: callback => {
    ipcRenderer.on('file:open', (_event, file) => callback(file));
    ipcRenderer.send('file:openReady');
  },
  minimize: () => ipcRenderer.send('window:minimize'),
  toggleMaximize: () => ipcRenderer.send('window:toggleMaximize'),
  close: () => ipcRenderer.send('window:close'),
  getWindowState: () => ipcRenderer.invoke('window:getState'),
  onWindowStateChange: callback => {
    ipcRenderer.on('window:state', (_event, state) => callback(state));
  },
  initialDarkMode: argv.includes('--simple-pad-dark=1'),
  initialLang: argv.includes('--simple-pad-lang=en') ? 'en' : 'es',
  syncUiPrefs: prefs => ipcRenderer.send('ui:syncPrefs', prefs),
  notifyBootReady: payload => ipcRenderer.send('app:bootReady', payload)
});
