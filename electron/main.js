const { app, BrowserWindow, Menu, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs/promises');
const { configureSpelling, spellingMenuItems } = require('./spelling');
const { randomUUID } = require('crypto');

const fileWrites = new Map();
let lastDiskSave = 0;

function writeNoteFile(destination, content) {
  const key = path.resolve(destination).toLowerCase();
  const previous = fileWrites.get(key) || Promise.resolve();
  const write = previous.catch(() => {}).then(async () => {
    const target = await fs.realpath(destination).catch(error => {
      if (error.code !== 'ENOENT') throw error;
      return destination;
    });
    const temporary = path.join(path.dirname(target), '.simplepad-' + randomUUID() + '.tmp');
    let mode;
    try {
      const stat = await fs.stat(target);
      mode = stat.mode;
      await fs.access(target, require('fs').constants.W_OK);
    } catch (error) { if (error.code !== 'ENOENT') throw error; }
    const handle = await fs.open(temporary, 'wx', mode);
    try {
      try {
        await handle.writeFile(content, 'utf8');
        await handle.sync();
      } finally { await handle.close(); }
      await fs.rename(temporary, target);
    } finally { await fs.unlink(temporary).catch(() => {}); }
    lastDiskSave = Math.max(Date.now(), lastDiskSave + 1);
    return lastDiskSave;
  });
  fileWrites.set(key, write);
  return write.finally(() => { if (fileWrites.get(key) === write) fileWrites.delete(key); });
}

let mainWindow = null;
if (process.platform === 'win32') app.setAppUserModelId('com.simplepad.app');

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1240,
    height: 800,
    minWidth: 760,
    minHeight: 520,
    title: 'Simple Pad',
    icon: path.join(__dirname, '..', 'assets', 'icon.png'),
    backgroundColor: '#f4f4f5',
    show: true,
    autoHideMenuBar: true,
    frame: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      additionalArguments: ['--simple-pad-version=' + require('../package.json').version],
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: true
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Native right-click context menu on editable text / selections
  const contents = mainWindow.webContents;
  contents.on('context-menu', async (_event, params) => {
    const hasSelection = Boolean(params.selectionText && params.selectionText.trim().length > 0);
    if (!params.isEditable && !hasSelection) return;

    let context = null;
    if (params.isEditable && Number.isFinite(params.x) && Number.isFinite(params.y)) {
      try { context = await contents.executeJavaScript(`window.spellingContextAt?.(${params.x}, ${params.y})`); }
      catch { /* The editor may have navigated or closed while opening the menu. */ }
    }
    if (contents.isDestroyed()) return;
    const template = spellingMenuItems(contents, params, context);

    if (params.isEditable) {
      template.push(
        { role: 'undo', label: 'Deshacer / Undo' },
        { role: 'redo', label: 'Rehacer / Redo' },
        { type: 'separator' },
        { role: 'cut', label: 'Cortar / Cut', enabled: hasSelection },
        { role: 'copy', label: 'Copiar / Copy', enabled: hasSelection },
        { role: 'paste', label: 'Pegar / Paste' },
        { role: 'pasteAndMatchStyle', label: 'Pegar sin formato / Paste plain' },
        { type: 'separator' },
        { role: 'selectAll', label: 'Seleccionar todo / Select all' }
      );
    } else if (hasSelection) {
      template.push(
        { role: 'copy', label: 'Copiar / Copy' },
        { role: 'selectAll', label: 'Seleccionar todo / Select all' }
      );
    }

    if (template.length > 0 && mainWindow && !mainWindow.isDestroyed()) {
      const menu = Menu.buildFromTemplate(template);
      menu.popup({ window: mainWindow });
    }
  });

  mainWindow.loadFile(path.join(__dirname, '..', 'index.html'));
}

ipcMain.on('spelling:configure', (event, config) => {
  if (event.sender === mainWindow?.webContents) configureSpelling(event.sender.session, config);
});

ipcMain.on('window:minimize', () => {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.minimize();
});

ipcMain.on('window:toggleMaximize', () => {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isMaximized()) mainWindow.unmaximize();
  else mainWindow.maximize();
});

ipcMain.on('window:close', () => {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.close();
});

ipcMain.handle('dialog:openFile', async () => {
  const res = await dialog.showOpenDialog({
    title: 'Open file in Simple Pad',
    properties: ['openFile'],
    filters: [
      { name: 'Supported notes (.md, .txt, .html, .json)', extensions: ['md', 'txt', 'html', 'htm', 'json'] },
      { name: 'Markdown (.md)', extensions: ['md'] },
      { name: 'Plain text (.txt)', extensions: ['txt'] },
      { name: 'All files', extensions: ['*'] }
    ]
  });
  if (res.canceled || !res.filePaths || res.filePaths.length === 0) {
    return { canceled: true };
  }
  const filePath = res.filePaths[0];
  const content = await fs.readFile(filePath, 'utf-8');
  return {
    canceled: false,
    filePath,
    fileName: path.basename(filePath),
    content
  };
});

ipcMain.handle('dialog:saveFile', async (_event, { filePath, defaultName, content, ext }) => {
  let targetPath = filePath || '';
  if (!targetPath) {
    const extLower = (ext || 'md').toLowerCase();
    const filterMap = {
      md: { name: 'Formatted Markdown (.md)', extensions: ['md'] },
      txt: { name: 'Plain text (.txt)', extensions: ['txt'] },
      html: { name: 'HTML document (.html, .htm)', extensions: ['html', 'htm'] },
      htm: { name: 'HTML document (.htm, .html)', extensions: ['htm', 'html'] },
      json: { name: 'JSON document (.json)', extensions: ['json'] }
    };
    const res = await dialog.showSaveDialog({
      title: 'Save in Simple Pad',
      defaultPath: defaultName || `note.${extLower}`,
      filters: [filterMap[extLower] || filterMap.md, { name: 'All files', extensions: ['*'] }]
    });
    if (res.canceled || !res.filePath) {
      return { canceled: true };
    }
    targetPath = res.filePath;
  }
  const savedAt = await writeNoteFile(targetPath, content || '');
  return {
    canceled: false,
    savedAt,
    filePath: targetPath,
    fileName: path.basename(targetPath)
  };
});

// Two independent Electron processes cannot safely share the same notes database.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  });
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    createWindow();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });
}

app.on('window-all-closed', () => {
  mainWindow = null;
  if (process.platform !== 'darwin') app.quit();
});
