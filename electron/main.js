const { app, BrowserWindow, Menu, ipcMain, dialog, screen } = require('electron');
const path = require('path');
const fs = require('fs/promises');
const { configureSpelling, spellingMenuItems } = require('./spelling');
const { createWindowStateManager, MIN_WIDTH, MIN_HEIGHT } = require('./window-state');
const { randomUUID } = require('crypto');

const MAX_NOTE_BYTES = 20 * 1024 * 1024;
const fileWrites = new Map();
let lastDiskSave = 0;

async function readNoteFile(filePath) {
  const fileName = path.basename(filePath);
  try {
    const stat = await fs.stat(filePath);
    if (!stat.isFile()) return { error: 'read', fileName };
    if (stat.size > MAX_NOTE_BYTES) return { error: 'too-large', maxMB: 20, fileName };
    if (stat.size > 0) {
      const sampleSize = Math.min(8192, stat.size);
      const buf = Buffer.alloc(sampleSize);
      const handle = await fs.open(filePath, 'r');
      let bytesRead = 0;
      try {
        const res = await handle.read(buf, 0, sampleSize, 0);
        bytesRead = res.bytesRead;
      } finally {
        await handle.close();
      }
      if (buf.subarray(0, bytesRead).includes(0)) {
        return { error: 'binary', fileName };
      }
    }
    const content = await fs.readFile(filePath, 'utf-8');
    return {
      canceled: false,
      filePath,
      fileName,
      content
    };
  } catch (_) {
    return { error: 'read', fileName };
  }
}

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
let windowState = null;
let rendererBootReady = false;
if (process.platform === 'win32') app.setAppUserModelId('com.simplepad.app');

function getUiPrefsPath() {
  return path.join(app.getPath('userData'), 'ui-prefs.json');
}

function readUiPrefsSync() {
  try {
    const parsed = JSON.parse(fsSync.readFileSync(getUiPrefsPath(), 'utf8'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { darkMode: false, lang: 'es' };
    }
    return {
      darkMode: Boolean(parsed.darkMode),
      lang: parsed.lang === 'en' ? 'en' : 'es'
    };
  } catch {
    return { darkMode: false, lang: 'es' };
  }
}

function writeUiPrefsSync(prefs) {
  const next = {
    darkMode: Boolean(prefs && prefs.darkMode),
    lang: prefs && prefs.lang === 'en' ? 'en' : 'es'
  };
  try {
    const filePath = getUiPrefsPath();
    fsSync.mkdirSync(path.dirname(filePath), { recursive: true });
    fsSync.writeFileSync(filePath, JSON.stringify(next), 'utf8');
  } catch { /* ignore preference write errors */ }
  return next;
}

function createWindow() {
  windowState = createWindowStateManager({
    stateFilePath: path.join(app.getPath('userData'), 'window-state.json'),
    getDisplays: () => screen.getAllDisplays(),
    getPrimaryDisplay: () => screen.getPrimaryDisplay()
  });
  const initial = windowState.getInitialState();
  const uiPrefs = readUiPrefsSync();
  rendererBootReady = false;
  mainWindow = new BrowserWindow({
    x: initial.bounds.x,
    y: initial.bounds.y,
    width: initial.bounds.width,
    height: initial.bounds.height,
    minWidth: MIN_WIDTH,
    minHeight: MIN_HEIGHT,
    title: 'Simple Pad',
    icon: path.join(__dirname, '..', 'assets', 'icon.png'),
    backgroundColor: uiPrefs.darkMode ? '#111114' : '#f4f4f5',
    show: !initial.isMaximized,
    autoHideMenuBar: true,
    frame: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      additionalArguments: [
        '--simple-pad-version=' + require('../package.json').version,
        '--simple-pad-dark=' + (uiPrefs.darkMode ? '1' : '0'),
        '--simple-pad-lang=' + uiPrefs.lang
      ],
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: true
    }
  });
  windowState.manage(mainWindow);

  const notifyWindowState = () => {
    if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.webContents.isDestroyed()) {
      mainWindow.webContents.send('window:state', { isMaximized: mainWindow.isMaximized() });
    }
  };
  mainWindow.on('maximize', notifyWindowState);
  mainWindow.on('unmaximize', notifyWindowState);
  mainWindow.webContents.on('did-finish-load', notifyWindowState);

  mainWindow.on('closed', () => {
    rendererOpenReady = false;
    rendererBootReady = false;
    windowState = null;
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
        {
          label: 'Deshacer / Undo',
          click: () => contents.executeJavaScript(`(() => {
            const ae = document.activeElement;
            const inModal = ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA') && !ae.closest('#liveSheetEditor, #splitSheetEditor');
            if (!inModal && typeof window.undoEdit === 'function') { window.undoEdit(); return true; }
            return false;
          })()`).then(handled => { if (!handled && !contents.isDestroyed()) contents.undo(); }).catch(() => {})
        },
        {
          label: 'Rehacer / Redo',
          click: () => contents.executeJavaScript(`(() => {
            const ae = document.activeElement;
            const inModal = ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA') && !ae.closest('#liveSheetEditor, #splitSheetEditor');
            if (!inModal && typeof window.redoEdit === 'function') { window.redoEdit(); return true; }
            return false;
          })()`).then(handled => { if (!handled && !contents.isDestroyed()) contents.redo(); }).catch(() => {})
        },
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
  if (windowState) windowState.toggleMaximize(mainWindow);
  else if (mainWindow.isMaximized()) mainWindow.unmaximize();
  else mainWindow.maximize();
});

ipcMain.on('ui:syncPrefs', (event, prefs) => {
  if (event.sender !== mainWindow?.webContents) return;
  const next = writeUiPrefsSync(prefs);
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.setBackgroundColor(next.darkMode ? '#111114' : '#f4f4f5');
  }
});

ipcMain.on('app:bootReady', (event, payload) => {
  if (event.sender !== mainWindow?.webContents) return;
  rendererBootReady = true;
  if (payload && typeof payload === 'object') {
    const next = writeUiPrefsSync(payload);
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.setBackgroundColor(next.darkMode ? '#111114' : '#f4f4f5');
    }
  }
});

ipcMain.handle('window:getState', () => ({
  isMaximized: Boolean(mainWindow && !mainWindow.isDestroyed() && mainWindow.isMaximized()),
  bootReady: rendererBootReady
}));

ipcMain.on('window:close', () => {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.close();
});

ipcMain.handle('dialog:openFile', async (event) => {
  const parent = BrowserWindow.fromWebContents(event.sender) || mainWindow;
  const openOpts = {
    title: 'Open file in Simple Pad',
    properties: ['openFile'],
    filters: [
      { name: 'Supported notes (.md, .txt, .html, .json)', extensions: ['md', 'txt', 'html', 'htm', 'json'] },
      { name: 'Markdown (.md)', extensions: ['md'] },
      { name: 'Plain text (.txt)', extensions: ['txt'] },
      { name: 'All files', extensions: ['*'] }
    ]
  };
  const res = (parent && !parent.isDestroyed())
    ? await dialog.showOpenDialog(parent, openOpts)
    : await dialog.showOpenDialog(openOpts);
  if (res.canceled || !res.filePaths || res.filePaths.length === 0) {
    return { canceled: true };
  }
  return readNoteFile(res.filePaths[0]);
});

ipcMain.handle('dialog:saveFile', async (event, { filePath, defaultName, content, ext }) => {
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
    const parent = BrowserWindow.fromWebContents(event.sender) || mainWindow;
    const saveOpts = {
      title: 'Save in Simple Pad',
      defaultPath: defaultName || `note.${extLower}`,
      filters: [filterMap[extLower] || filterMap.md, { name: 'All files', extensions: ['*'] }]
    };
    const res = (parent && !parent.isDestroyed())
      ? await dialog.showSaveDialog(parent, saveOpts)
      : await dialog.showSaveDialog(saveOpts);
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

const fsSync = require('fs');
const SUPPORTED_OPEN_EXTS = new Set(['.md', '.txt', '.html', '.htm', '.json']);
let rendererOpenReady = false;
const pendingOpenFiles = [];

function extractFileArgs(argv, cwd = process.cwd()) {
  const startIdx = 1;
  const appDir = path.resolve(__dirname, '..');
  const results = [];
  for (let i = startIdx; i < (argv || []).length; i++) {
    const raw = argv[i];
    if (!raw || raw.startsWith('-')) continue;
    const resolved = path.resolve(cwd || process.cwd(), raw);
    if (resolved === appDir) continue;
    if (!SUPPORTED_OPEN_EXTS.has(path.extname(resolved).toLowerCase())) continue;
    try {
      if (fsSync.existsSync(resolved) && fsSync.statSync(resolved).isFile()) {
        results.push(resolved);
      }
    } catch (_) {}
  }
  return results;
}

async function flushPendingOpenFiles() {
  if (!rendererOpenReady || !mainWindow || mainWindow.isDestroyed()) return;
  while (pendingOpenFiles.length > 0 && rendererOpenReady && mainWindow && !mainWindow.isDestroyed()) {
    const filePath = pendingOpenFiles.shift();
    const res = await readNoteFile(filePath);
    if (mainWindow && !mainWindow.isDestroyed() && rendererOpenReady) {
      mainWindow.webContents.send('file:open', res);
    }
  }
}

pendingOpenFiles.push(...extractFileArgs(process.argv));

ipcMain.on('file:openReady', event => {
  if (event.sender === mainWindow?.webContents) {
    rendererOpenReady = true;
    flushPendingOpenFiles();
  }
});

// Two independent Electron processes cannot safely share the same notes database.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', (_event, commandLine, workingDirectory) => {
    pendingOpenFiles.push(...extractFileArgs(commandLine, workingDirectory));
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
      flushPendingOpenFiles();
    } else if (app.isReady()) {
      createWindow();
    }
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
  rendererOpenReady = false;
  rendererBootReady = false;
  mainWindow = null;
  if (process.platform !== 'darwin') app.quit();
});
