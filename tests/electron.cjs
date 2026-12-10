const { app, BrowserWindow, session } = require('electron');
const { once } = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const root = process.env.NOTAS_TEST_WORKSPACE;
if (!root) throw new Error('Iniciá las pruebas con npm test.');
app.setPath('userData', path.join(root, 'profile'));
app.disableHardwareAcceleration();
app.on('window-all-closed', () => {});

async function testSuite(name) {
  const ses = session.fromPartition('test-' + name);
  const external = [];
  ses.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (request, next) => {
    external.push(request.url);
    next({ cancel: true });
  });
  const window = new BrowserWindow({
    show: false, width: 1280, height: 820,
    webPreferences: { session: ses, sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false }
  });
  const contents = window.webContents;
  const errors = [];
  contents.on('console-message', (_event, level, message) => {
    if (level >= 3 && /Uncaught|Unhandled/.test(message)) errors.push(message);
  });
  async function run(fn, ...args) {
    const call = '(' + fn.toString() + ')(...' + JSON.stringify(args) + ')';
    const result = await contents.executeJavaScript(
      '(async () => { try { return { value: await (' + call
        + ') }; } catch (e) { return { error: e.stack || String(e) }; } })()', true
    );
    if (result.error) throw new Error(result.error);
    return result.value;
  }
  async function reload() {
    const finished = once(contents, 'did-finish-load');
    contents.reload();
    await finished;
  }
  async function key(keyCode, modifiers = []) {
    contents.focus();
    contents.sendInputEvent({ type: 'keyDown', keyCode, modifiers });
    contents.sendInputEvent({ type: 'keyUp', keyCode, modifiers });
    await run(() => new Promise(resolve => setTimeout(resolve, 20)));
  }
  try {
    await window.loadFile(path.join(__dirname, '..', 'index.html'));
    await require('./' + name + '.cjs')({ run, reload, key, window, external });
    if (errors.length) throw new Error(errors.join('\n'));
  } finally {
    if (!window.isDestroyed()) window.destroy();
  }
}

app.whenReady().then(async () => {
  const suites = ['interface', 'session', 'multiwindow', 'editing', 'diagram', 'search', 'exports', 'json-science',
    'file-status', 'json-explorer', 'json-errors', 'spelling', 'versions'];
  const selected = process.argv.slice(process.argv.indexOf(__filename) + 1).filter(arg => !arg.startsWith('--'));
  if (selected.some(name => !suites.includes(name))) throw new Error('Grupo de pruebas desconocido.');
  let failed = 0;
  for (const name of selected.length ? selected : suites) {
    try {
      await testSuite(name);
      log('OK ' + name);
    } catch (error) {
      failed++;
      log('FALLÓ ' + name + '\n' + (error.stack || error));
    }
  }
  fs.writeFileSync(path.join(root, 'completed'), String(failed));
  app.exit(failed ? 1 : 0);
}).catch(error => { log(error.stack || String(error)); app.exit(1); });

function log(message) {
  fs.appendFileSync(path.join(root, 'results.txt'), message + '\n', 'utf8');
}
