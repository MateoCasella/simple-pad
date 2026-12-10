// Run separately with "node tests/desktop.cjs". Both native processes use an empty temporary profile.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const execFile = require('node:util').promisify(require('node:child_process').execFile);
const { setTimeout: delay } = require('node:timers/promises');

const appRoot = path.join(__dirname, '..');
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'simple-pad-desktop-test-'));
const flags = process.argv.slice(2).filter(flag => flag === '--no-sandbox');
const children = [];

function start() {
  const child = spawn(require('electron'), [
    appRoot, '--user-data-dir=' + profile, ...flags
  ], {
    windowsHide: true,
    stdio: 'ignore',
    env: { ...process.env, APPDATA: profile, LOCALAPPDATA: profile }
  });
  const finished = new Promise((resolve, reject) => {
    child.once('exit', resolve);
    child.once('error', reject);
  });
  children.push({ child, finished });
  return child;
}

async function waitFor(check, message) {
  const limit = Date.now() + 20000;
  while (!check()) {
    if (Date.now() >= limit) throw new Error(message);
    await delay(50);
  }
}

async function test() {
  try {
    const first = start();
    // Chromium creates this database after the editor reads its session.
    const database = path.join(profile, 'Local Storage', 'leveldb', 'CURRENT');
    await waitFor(() => first.exitCode !== null || fs.existsSync(database), 'La primera ventana no inició');
    assert.equal(first.exitCode, null, 'La primera ventana sigue abierta');
    const second = start();
    await waitFor(() => second.exitCode !== null, 'La segunda apertura creó otro proceso de edición');
    assert.equal(second.exitCode, 0);
    assert.equal(first.exitCode, null, 'La segunda apertura conserva el proceso original');
    console.log('OK desktop: una sola instancia por perfil');
    const frameProfile = path.join(profile, 'window-frame');
    for (const phase of ['first', 'restart']) {
      const result = await execFile(require('electron'), [
        path.join(__dirname, 'window-frame.cjs'), '--user-data-dir=' + frameProfile, ...flags
      ], {
        windowsHide: true, timeout: 90000,
        env: { ...process.env, APPDATA: profile, LOCALAPPDATA: profile, SIMPLE_PAD_FRAME_PHASE: phase }
      });
      assert.ok(result.stdout.includes('OK frame ' + phase), 'No terminó la prueba de marco ' + phase);
      process.stdout.write(result.stdout);
    }
  } finally {
    for (const {child, finished} of children) {
      if (process.platform === 'win32' && child.pid && child.exitCode === null) {
        // Let Chromium release its profile databases before removing this test's directory.
        await execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
          '[Diagnostics.Process]::GetProcessById(' + child.pid + ').CloseMainWindow()'
        ], {windowsHide: true, timeout: 5000}).catch(() => {});
        await Promise.race([finished, delay(3000)]);
      }
      if (child.exitCode === null) child.kill();
    }
    await Promise.allSettled(children.map(entry => entry.finished));
    if (path.dirname(profile) === path.resolve(os.tmpdir()) && path.basename(profile).startsWith('simple-pad-desktop-test-')) {
      await fs.promises.rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    }
  }
}

test().catch(error => { console.error(error); process.exitCode = 1; });
