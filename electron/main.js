const { app, BrowserWindow, Menu, ipcMain, dialog, screen } = require('electron');
const path = require('path');
const fs = require('fs/promises');
const fsSync = require('fs');
const { fileURLToPath } = require('url');
const { configureSpelling, spellingMenuItems } = require('./spelling');
const { createWindowStateManager, MIN_WIDTH, MIN_HEIGHT } = require('./window-state');
const { randomUUID } = require('crypto');

const MAX_NOTE_BYTES = 20 * 1024 * 1024;
const MAX_AUTHORIZED_PATHS = 500;
const APP_INDEX_PATH = path.resolve(__dirname, '..', 'index.html');
const fileWrites = new Map();
let lastDiskSave = 0;
let authorizedCachePath = null;
let authorizedNotePaths = new Set();

function normalizeNoteAuthPath(filePath) {
  if (typeof filePath !== 'string' || !filePath.trim()) return '';
  let resolved = path.resolve(filePath);
  try {
    resolved = fsSync.realpathSync(resolved);
  } catch (_) {}
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

function getAuthorizedFilesStorePath() {
  return path.join(app.getPath('userData'), 'authorized-files.json');
}

function ensureAuthorizedPathsLoaded() {
  const storePath = getAuthorizedFilesStorePath();
  if (authorizedCachePath === storePath) return storePath;
  authorizedCachePath = storePath;
  authorizedNotePaths = new Set();
  try {
    const parsed = JSON.parse(fsSync.readFileSync(storePath, 'utf8'));
    if (Array.isArray(parsed)) {
      for (const entry of parsed.slice(-MAX_AUTHORIZED_PATHS)) {
        if (typeof entry === 'string' && entry.trim()) {
          authorizedNotePaths.add(normalizeNoteAuthPath(entry));
        }
      }
    }
  } catch (_) {}
  return storePath;
}

function authorizeNotePath(filePath) {
  const normalized = normalizeNoteAuthPath(filePath);
  if (!normalized) return;
  const storePath = ensureAuthorizedPathsLoaded();
  authorizedNotePaths.delete(normalized);
  authorizedNotePaths.add(normalized);
  while (authorizedNotePaths.size > MAX_AUTHORIZED_PATHS) {
    authorizedNotePaths.delete(authorizedNotePaths.values().next().value);
  }
  try {
    fsSync.mkdirSync(path.dirname(storePath), { recursive: true });
    fsSync.writeFileSync(storePath, JSON.stringify([...authorizedNotePaths]), 'utf8');
  } catch (_) {}
}

function isAuthorizedNotePath(filePath) {
  if (typeof filePath !== 'string' || !filePath.trim()) return false;
  ensureAuthorizedPathsLoaded();
  return authorizedNotePaths.has(normalizeNoteAuthPath(filePath));
}

function isAllowedAppUrl(targetUrl) {
  if (typeof targetUrl !== 'string' || !targetUrl) return false;
  try {
    const parsed = new URL(targetUrl);
    if (parsed.protocol !== 'file:') return false;
    const resolved = path.resolve(fileURLToPath(parsed));
    if (process.platform === 'win32') return resolved.toLowerCase() === APP_INDEX_PATH.toLowerCase();
    return resolved === APP_INDEX_PATH;
  } catch (_) {
    return false;
  }
}

function isTrustedSender(event) {
  return Boolean(mainWindow && !mainWindow.isDestroyed() && event && event.sender === mainWindow.webContents);
}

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
      sandbox: true,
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

  // Security guards: keep this offline window locked to index.html
  const contents = mainWindow.webContents;
  contents.on('will-navigate', (ev, url) => {
    if (!isAllowedAppUrl(url)) ev.preventDefault();
  });
  contents.on('will-redirect', (ev, url) => {
    if (!isAllowedAppUrl(url)) ev.preventDefault();
  });
  if (typeof contents.setWindowOpenHandler === 'function') {
    contents.setWindowOpenHandler(() => ({ action: 'deny' }));
  }
  if (contents.session) {
    if (typeof contents.session.setPermissionRequestHandler === 'function') {
      contents.session.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
    }
    if (typeof contents.session.setPermissionCheckHandler === 'function') {
      contents.session.setPermissionCheckHandler(() => false);
    }
  }

  // Native right-click context menu on editable text / selections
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

  mainWindow.loadFile(APP_INDEX_PATH);
}

ipcMain.on('spelling:configure', (event, config) => {
  if (isTrustedSender(event)) configureSpelling(event.sender.session, config);
});

ipcMain.on('window:minimize', (event) => {
  if (isTrustedSender(event)) mainWindow.minimize();
});

ipcMain.on('window:toggleMaximize', (event) => {
  if (!isTrustedSender(event)) return;
  if (windowState) windowState.toggleMaximize(mainWindow);
  else if (mainWindow.isMaximized()) mainWindow.unmaximize();
  else mainWindow.maximize();
});

ipcMain.on('ui:syncPrefs', (event, prefs) => {
  if (!isTrustedSender(event)) return;
  const next = writeUiPrefsSync(prefs);
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.setBackgroundColor(next.darkMode ? '#111114' : '#f4f4f5');
  }
});

ipcMain.on('app:bootReady', (event, payload) => {
  if (!isTrustedSender(event)) return;
  rendererBootReady = true;
  if (payload && typeof payload === 'object') {
    const next = writeUiPrefsSync(payload);
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.setBackgroundColor(next.darkMode ? '#111114' : '#f4f4f5');
    }
  }
});

ipcMain.handle('window:getState', (event) => {
  if (!isTrustedSender(event)) return { isMaximized: false, bootReady: false };
  return {
    isMaximized: Boolean(mainWindow && !mainWindow.isDestroyed() && mainWindow.isMaximized()),
    bootReady: rendererBootReady
  };
});

ipcMain.on('window:close', (event) => {
  if (isTrustedSender(event)) mainWindow.close();
});

ipcMain.handle('dialog:openFile', async (event) => {
  if (!isTrustedSender(event)) return { canceled: true };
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
  const chosenPath = res.filePaths[0];
  const fileRes = await readNoteFile(chosenPath);
  if (fileRes && !fileRes.error) authorizeNotePath(chosenPath);
  return fileRes;
});

ipcMain.handle('dialog:saveFile', async (event, rawOpts) => {
  if (!isTrustedSender(event) || !rawOpts || typeof rawOpts !== 'object' || Array.isArray(rawOpts)) {
    return { canceled: true };
  }
  const { filePath, defaultName, content, ext } = rawOpts;
  if (content !== undefined && typeof content !== 'string') {
    return { canceled: true };
  }
  let targetPath = (typeof filePath === 'string' && isAuthorizedNotePath(filePath)) ? filePath : '';
  if (!targetPath) {
    const extLower = (typeof ext === 'string' ? ext : 'md').toLowerCase();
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
      defaultPath: typeof defaultName === 'string' && defaultName ? defaultName : `note.${extLower}`,
      filters: [filterMap[extLower] || filterMap.md, { name: 'All files', extensions: ['*'] }]
    };
    const res = (parent && !parent.isDestroyed())
      ? await dialog.showSaveDialog(parent, saveOpts)
      : await dialog.showSaveDialog(saveOpts);
    if (res.canceled || !res.filePath) {
      return { canceled: true };
    }
    targetPath = res.filePath;
    authorizeNotePath(targetPath);
  }
  const savedAt = await writeNoteFile(targetPath, content || '');
  return {
    canceled: false,
    savedAt,
    filePath: targetPath,
    fileName: path.basename(targetPath)
  };
});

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
    if (res && !res.error) authorizeNotePath(filePath);
    if (mainWindow && !mainWindow.isDestroyed() && rendererOpenReady) {
      mainWindow.webContents.send('file:open', res);
    }
  }
}

pendingOpenFiles.push(...extractFileArgs(process.argv));

ipcMain.on('file:openReady', event => {
  if (isTrustedSender(event)) {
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
