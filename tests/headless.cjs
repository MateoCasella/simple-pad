#!/usr/bin/env node
'use strict';

const { spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const Module = require('node:module');
const os = require('node:os');
const path = require('node:path');
const { setTimeout: wait } = require('node:timers/promises');
const { pathToFileURL } = require('node:url');

const REPO = path.resolve(__dirname, '..');
const INDEX_URL = pathToFileURL(path.join(REPO, 'index.html')).href;
const DEFAULT_SUITES = [
  'interface', 'session', 'editing', 'diagram', 'search', 'exports',
  'json-science', 'file-status', 'json-explorer', 'json-errors', 'spelling', 'versions'
];

// Sentinel thrown when a suite reaches its Electron-only tail.
class SkipElectronTail extends Error {
  constructor(why) { super('SKIP_ELECTRON_TAIL: ' + why); }
}

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'electron') {
    return {
      app: { commandLine: { hasSwitch: () => false } },
      BrowserWindow: class { constructor() { throw new SkipElectronTail('BrowserWindow'); } },
      Menu: { buildFromTemplate() { throw new SkipElectronTail('Menu'); } }
    };
  }
  if (request === 'node:child_process' && parent && parent.filename.includes(path.join(REPO, 'tests'))) {
    const real = origLoad.apply(this, arguments);
    return {
      ...real,
      spawnSync(cmd, args) {
        throw new SkipElectronTail('spawnSync ' + cmd + ' ' + (args || []).join(' '));
      }
    };
  }
  return origLoad.apply(this, arguments);
};

function compareVersionsDesc(a, b) {
  const numA = parseInt((a.match(/(\d+)/) || ['0'])[0], 10);
  const numB = parseInt((b.match(/(\d+)/) || ['0'])[0], 10);
  return numB - numA || b.localeCompare(a);
}

function findInPlaywrightCache(cacheDir) {
  if (!cacheDir || !fs.existsSync(cacheDir)) return null;
  let entries;
  try { entries = fs.readdirSync(cacheDir, { withFileTypes: true }); } catch { return null; }
  const dirs = entries.filter(e => e.isDirectory()).map(e => e.name).sort(compareVersionsDesc);
  const exe = process.platform === 'win32' ? '.exe' : '';
  const groups = [
    { prefix: 'chromium_headless_shell-', bins: [`chrome-headless-shell-linux64/chrome-headless-shell`, `chrome-headless-shell-win64/chrome-headless-shell${exe}`, `chrome-headless-shell-mac-arm64/chrome-headless-shell`, `chrome-headless-shell-mac-x64/chrome-headless-shell`] },
    { prefix: 'chromium-', bins: [`chrome-linux64/chrome`, `chrome-linux/chrome`, `chrome-win64/chrome${exe}`, `chrome-win/chrome${exe}`, `chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`, `chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`] }
  ];
  for (const group of groups) {
    for (const dir of dirs) {
      if (!dir.startsWith(group.prefix)) continue;
      for (const rel of group.bins) {
        const candidate = path.join(cacheDir, dir, rel);
        if (fs.existsSync(candidate)) return candidate;
      }
    }
  }
  return null;
}

function resolveOnPath(cmd) {
  const locator = process.platform === 'win32' ? 'where' : 'which';
  const res = spawnSync(locator, [cmd], { encoding: 'utf8' });
  if (res.status === 0 && res.stdout) {
    const first = res.stdout.split(/\r?\n/).find(Boolean);
    if (first && fs.existsSync(first.trim())) return first.trim();
  }
  return null;
}

function resolveChromeBinary() {
  if (process.env.CHROME_BIN) {
    if (fs.existsSync(process.env.CHROME_BIN)) return process.env.CHROME_BIN;
    throw new Error(`CHROME_BIN apunta a un archivo inexistente: ${process.env.CHROME_BIN}`);
  }
  const caches = [
    '/opt/ms-playwright',
    path.join(os.homedir(), '.cache', 'ms-playwright'),
    process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'ms-playwright') : '',
    path.join(os.homedir(), 'Library', 'Caches', 'ms-playwright')
  ];
  for (const cache of caches) {
    const found = findInPlaywrightCache(cache);
    if (found) return found;
  }
  for (const cmd of ['google-chrome', 'chromium', 'chromium-browser', 'msedge', 'chrome']) {
    const found = resolveOnPath(cmd);
    if (found) return found;
  }
  const standard = [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
  ];
  for (const candidate of standard) {
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error('No se encontró Chromium/Chrome/Edge. Instalalo o definí CHROME_BIN=/ruta/a/chrome.');
}

const KEY_DEFS = {
  Enter: { key: 'Enter', code: 'Enter', vk: 13, text: '\r' },
  Return: { key: 'Enter', code: 'Enter', vk: 13, text: '\r' },
  Tab: { key: 'Tab', code: 'Tab', vk: 9 },
  Backspace: { key: 'Backspace', code: 'Backspace', vk: 8 },
  Delete: { key: 'Delete', code: 'Delete', vk: 46 },
  Escape: { key: 'Escape', code: 'Escape', vk: 27 },
  Space: { key: ' ', code: 'Space', vk: 32, text: ' ' },
  ' ': { key: ' ', code: 'Space', vk: 32, text: ' ' },
  ArrowDown: { key: 'ArrowDown', code: 'ArrowDown', vk: 40 },
  ArrowUp: { key: 'ArrowUp', code: 'ArrowUp', vk: 38 },
  ArrowLeft: { key: 'ArrowLeft', code: 'ArrowLeft', vk: 37 },
  ArrowRight: { key: 'ArrowRight', code: 'ArrowRight', vk: 39 },
  Home: { key: 'Home', code: 'Home', vk: 36 },
  End: { key: 'End', code: 'End', vk: 35 },
  Down: { key: 'ArrowDown', code: 'ArrowDown', vk: 40 },
  Up: { key: 'ArrowUp', code: 'ArrowUp', vk: 38 },
  Left: { key: 'ArrowLeft', code: 'ArrowLeft', vk: 37 },
  Right: { key: 'ArrowRight', code: 'ArrowRight', vk: 39 },
  F1: { key: 'F1', code: 'F1', vk: 112 },
  F2: { key: 'F2', code: 'F2', vk: 113 },
  F4: { key: 'F4', code: 'F4', vk: 115 },
  '=': { key: '=', code: 'Equal', vk: 187, text: '=' },
  '-': { key: '-', code: 'Minus', vk: 189, text: '-' },
  '+': { key: '+', code: 'Equal', vk: 187, text: '+' }
};

function mapKey(keyCode, modifiers = []) {
  let mask = 0;
  for (const m of modifiers) {
    const lm = String(m).toLowerCase();
    if (lm === 'alt') mask |= 1;
    else if (lm === 'control' || lm === 'ctrl') mask |= 2;
    else if (lm === 'meta' || lm === 'command') mask |= 4;
    else if (lm === 'shift') mask |= 8;
  }
  const hasShift = (mask & 8) !== 0;
  const hasCtrlOrAlt = (mask & 3) !== 0;
  if (KEY_DEFS[keyCode]) {
    const d = KEY_DEFS[keyCode];
    return {
      key: d.key,
      code: d.code,
      windowsVirtualKeyCode: d.vk,
      nativeVirtualKeyCode: d.vk,
      modifiers: mask,
      text: !hasCtrlOrAlt ? d.text : undefined
    };
  }
  if (keyCode.length === 1) {
    const isLetter = /^[a-zA-Z]$/.test(keyCode);
    const ch = isLetter ? (hasShift ? keyCode.toUpperCase() : keyCode.toLowerCase()) : keyCode;
    const vk = isLetter ? ch.toUpperCase().charCodeAt(0) : ch.charCodeAt(0);
    return {
      key: ch,
      code: isLetter ? 'Key' + ch.toUpperCase() : (/\d/.test(ch) ? 'Digit' + ch : ''),
      windowsVirtualKeyCode: vk,
      nativeVirtualKeyCode: vk,
      modifiers: mask,
      text: !hasCtrlOrAlt ? ch : undefined
    };
  }
  return { key: keyCode, code: keyCode, modifiers: mask };
}

async function createBrowser(chromeBin) {
  const userDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sp-cdp-'));
  const proc = spawn(chromeBin, [
    '--headless=new',
    '--no-sandbox',
    '--disable-gpu',
    '--disable-dev-shm-usage',
    '--disable-background-networking',
    '--allow-file-access-from-files',
    '--window-size=1280,820',
    '--user-data-dir=' + userDir,
    '--remote-debugging-pipe',
    'about:blank'
  ], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });

  let buf = '';
  let serial = 0;
  const pending = new Map();
  const eventHandlers = new Map();
  proc.stdio[3].on('error', () => {});
  proc.stdio[4].on('data', chunk => {
    buf += chunk.toString('utf8');
    let end;
    while ((end = buf.indexOf('\0')) >= 0) {
      const msg = JSON.parse(buf.slice(0, end));
      buf = buf.slice(end + 1);
      if (msg.id) {
        const cb = pending.get(msg.id);
        if (cb) {
          pending.delete(msg.id);
          if (msg.error) cb.reject(new Error(msg.error.message));
          else cb.resolve(msg.result);
        }
      } else if (msg.method) {
        const key = (msg.sessionId || '') + ':' + msg.method;
        const list = eventHandlers.get(key);
        if (list) for (const fn of [...list]) fn(msg.params);
      }
    }
  });
  function send(method, params = {}, sessionId) {
    const id = ++serial;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      const payload = sessionId ? { id, method, params, sessionId } : { id, method, params };
      proc.stdio[3].write(JSON.stringify(payload) + '\0');
    });
  }
  function onEvent(method, sessionId, handler) {
    const key = (sessionId || '') + ':' + method;
    if (!eventHandlers.has(key)) eventHandlers.set(key, []);
    eventHandlers.get(key).push(handler);
  }
  function onceEvent(method, sessionId) {
    return new Promise(resolve => {
      const key = (sessionId || '') + ':' + method;
      const handler = params => {
        const list = eventHandlers.get(key);
        const idx = list ? list.indexOf(handler) : -1;
        if (idx >= 0) list.splice(idx, 1);
        resolve(params);
      };
      onEvent(method, sessionId, handler);
    });
  }
  return {
    send, onEvent, onceEvent,
    async close() {
      try { proc.kill('SIGKILL'); } catch {}
      await wait(80);
      fs.rmSync(userDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
    }
  };
}

async function runSuite(name, chromeBin) {
  const browser = await createBrowser(chromeBin);
  const ws = fs.mkdtempSync(path.join(os.tmpdir(), 'sp-suite-ws-'));
  process.env.NOTAS_TEST_WORKSPACE = ws;
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
  await browser.send('Page.enable', {}, sessionId);
  await browser.send('Network.enable', {}, sessionId);
  await browser.send('Runtime.enable', {}, sessionId);
  await browser.send('Page.bringToFront', {}, sessionId);
  await browser.send('Emulation.setFocusEmulationEnabled', { enabled: true }, sessionId).catch(() => {});
  await browser.send('Emulation.setDeviceMetricsOverride', {
    width: 1280, height: 820, deviceScaleFactor: 1, mobile: false
  }, sessionId);
  await browser.send('Browser.setPermission', {
    permission: { name: 'clipboard-read-write' }, setting: 'granted'
  }).catch(() => {});

  const external = [];
  const errors = [];
  browser.onEvent('Network.requestWillBeSent', sessionId, params => {
    const url = params?.request?.url || '';
    if (/^https?:\/\//i.test(url)) external.push(url);
  });
  browser.onEvent('Runtime.exceptionThrown', sessionId, params => {
    const detail = params?.exceptionDetails;
    errors.push(detail?.exception?.description || detail?.text || 'Runtime exception');
  });

  const loadDone = browser.onceEvent('Page.loadEventFired', sessionId);
  await browser.send('Page.navigate', { url: INDEX_URL }, sessionId);
  await loadDone;

  async function run(fn, ...args) {
    const call = '(' + fn.toString() + ')(...' + JSON.stringify(args) + ')';
    const res = await browser.send('Runtime.evaluate', {
      expression: '(async () => { try { return { value: await (' + call + ') }; } catch (e) { return { error: e.stack || String(e) }; } })()',
      returnByValue: true,
      awaitPromise: true,
      userGesture: true
    }, sessionId);
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text);
    }
    const payload = res.result.value;
    if (payload && payload.error) throw new Error(payload.error);
    return payload ? payload.value : undefined;
  }

  async function reload() {
    const done = browser.onceEvent('Page.loadEventFired', sessionId);
    await browser.send('Page.reload', {}, sessionId);
    await done;
    await wait(50);
  }

  const MOD_KEY_DEFS = {
    control: { key: 'Control', code: 'ControlLeft', vk: 17, bit: 2 },
    ctrl: { key: 'Control', code: 'ControlLeft', vk: 17, bit: 2 },
    shift: { key: 'Shift', code: 'ShiftLeft', vk: 16, bit: 8 },
    alt: { key: 'Alt', code: 'AltLeft', vk: 18, bit: 1 },
    meta: { key: 'Meta', code: 'MetaLeft', vk: 91, bit: 4 },
    command: { key: 'Meta', code: 'MetaLeft', vk: 91, bit: 4 }
  };

  async function key(keyCode, modifiers = []) {
    const def = mapKey(keyCode, modifiers);
    const activeMods = [];
    let held = 0;
    for (const m of modifiers) {
      const md = MOD_KEY_DEFS[String(m).toLowerCase()];
      if (!md) continue;
      held |= md.bit;
      activeMods.push(md);
      await browser.send('Input.dispatchKeyEvent', {
        type: 'rawKeyDown', key: md.key, code: md.code,
        windowsVirtualKeyCode: md.vk, nativeVirtualKeyCode: md.vk, modifiers: held
      }, sessionId);
    }
    const payload = {
      ...def,
      type: def.text ? 'keyDown' : 'rawKeyDown'
    };
    if (!def.text) delete payload.text;
    await browser.send('Input.dispatchKeyEvent', payload, sessionId);
    await browser.send('Input.dispatchKeyEvent', {
      type: 'keyUp',
      key: def.key,
      code: def.code,
      windowsVirtualKeyCode: def.windowsVirtualKeyCode,
      nativeVirtualKeyCode: def.nativeVirtualKeyCode,
      modifiers: def.modifiers
    }, sessionId);
    for (const md of activeMods.reverse()) {
      held &= ~md.bit;
      await browser.send('Input.dispatchKeyEvent', {
        type: 'keyUp', key: md.key, code: md.code,
        windowsVirtualKeyCode: md.vk, nativeVirtualKeyCode: md.vk, modifiers: held
      }, sessionId);
    }
    await run(() => new Promise(resolve => setTimeout(resolve, 25)));
  }

  const fakeWindow = {
    webContents: {
      isDestroyed: () => false,
      send() {},
      copy: async () => { await key('c', ['control']); },
      paste: async () => { await key('v', ['control']); },
      insertText: async text => { await browser.send('Input.insertText', { text }, sessionId); },
      focus() {},
      async printToPDF(opts = {}) {
        const res = await browser.send('Page.printToPDF', {
          printBackground: Boolean(opts.printBackground)
        }, sessionId);
        return Buffer.from(res.data, 'base64');
      },
      async executeJavaScript(expr) {
        const res = await browser.send('Runtime.evaluate', {
          expression: expr, returnByValue: true, awaitPromise: true, userGesture: true
        }, sessionId);
        return res.result?.value;
      },
      sendInputEvent(ev) {
        if (ev.type === 'keyDown' || ev.type === 'rawKeyDown') {
          const d = mapKey(ev.keyCode, ev.modifiers || []);
          const p = { ...d, type: d.text ? 'keyDown' : 'rawKeyDown' };
          if (!d.text) delete p.text;
          browser.send('Input.dispatchKeyEvent', p, sessionId).catch(() => {});
        } else if (ev.type === 'keyUp') {
          const d = mapKey(ev.keyCode, ev.modifiers || []);
          browser.send('Input.dispatchKeyEvent', {
            type: 'keyUp', key: d.key, code: d.code,
            windowsVirtualKeyCode: d.windowsVirtualKeyCode, modifiers: d.modifiers
          }, sessionId).catch(() => {});
        } else if (ev.type === 'mouseDown' || ev.type === 'mouseUp' || ev.type === 'mouseMove') {
          const btnMap = { left: 'left', right: 'right', middle: 'middle' };
          const typeMap = { mouseDown: 'mousePressed', mouseUp: 'mouseReleased', mouseMove: 'mouseMoved' };
          browser.send('Input.dispatchMouseEvent', {
            type: typeMap[ev.type],
            x: ev.x || 0, y: ev.y || 0,
            button: btnMap[ev.button] || 'left',
            clickCount: ev.clickCount || 1
          }, sessionId).catch(() => {});
        }
      }
    },
    isDestroyed: () => false
  };

  try {
    for (let i = 0; i < 60; i++) {
      const ready = await run(() => document.readyState === 'complete' && typeof appState === 'object' && appState.tabs.length > 0);
      if (ready) break;
      await wait(50);
    }
    const modPath = path.join(REPO, 'tests', name + '.cjs');
    delete require.cache[modPath];
    await require(modPath)({ run, reload, key, window: fakeWindow, external });
    if (errors.length) throw new Error('Excepciones no capturadas:\n' + errors.join('\n'));
    return { name, status: 'PASS' };
  } catch (err) {
    if (err instanceof SkipElectronTail || String(err.message).startsWith('SKIP_ELECTRON_TAIL:')) {
      if (errors.length) {
        return { name, status: 'FAIL', error: 'Excepciones no capturadas:\n' + errors.join('\n') };
      }
      return { name, status: 'PASS (renderer)', detail: err.message.replace('SKIP_ELECTRON_TAIL: ', '') };
    }
    return { name, status: 'FAIL', error: err.stack || String(err) };
  } finally {
    await browser.close();
    fs.rmSync(ws, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
  }
}

async function main() {
  const requested = process.argv.slice(2).filter(arg => arg !== '--');
  if (requested.includes('multiwindow')) {
    console.error('La suite "multiwindow" requiere múltiples ventanas de Electron; ejecutala con: npm test -- multiwindow');
    process.exit(1);
  }
  const unknown = requested.filter(name => !DEFAULT_SUITES.includes(name));
  if (unknown.length) {
    console.error(`Suite(s) desconocida(s): ${unknown.join(', ')}\nDisponibles: ${DEFAULT_SUITES.join(', ')}`);
    process.exit(1);
  }
  const chromeBin = resolveChromeBinary();
  const suites = requested.length ? requested : DEFAULT_SUITES;
  let failed = 0;
  for (const name of suites) {
    const res = await runSuite(name, chromeBin);
    if (res.status.startsWith('PASS')) {
      console.log(`[${res.status}] ${name}${res.detail ? ' — stopped at: ' + res.detail : ''}`);
    } else {
      failed++;
      console.log(`[FAIL] ${name}\n${res.error}\n`);
    }
  }
  process.exitCode = failed ? 1 : 0;
}

main().catch(err => {
  console.error(err.message || err);
  process.exit(1);
});
