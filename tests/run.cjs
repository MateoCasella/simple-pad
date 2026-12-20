const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const workspace = fs.mkdtempSync(path.join(os.tmpdir(), 'notas-test-'));
try {
  const flags = process.argv.slice(2).filter(arg => arg === '--no-sandbox');
  const suites = process.argv.slice(2).filter(arg => arg !== '--no-sandbox');
  const result = spawnSync(require('electron'), [
    ...flags, path.join(__dirname, 'electron.cjs'), ...suites
  ], {
    windowsHide: true,
    stdio: 'inherit',
    env: { ...process.env, NOTAS_TEST_WORKSPACE: workspace },
    timeout: 180000
  });
  const log = path.join(workspace, 'results.txt');
  if (fs.existsSync(log)) process.stdout.write(fs.readFileSync(log, 'utf8'));
  if (process.env.GITHUB_ACTIONS === 'true' && fs.existsSync(log)) {
    const out = fs.readFileSync(log, 'utf8');
    const summary = out.split(/\r?\n/).filter(l => l.startsWith('OK ') || l.startsWith('FALLÓ ')).join(' | ');
    if (summary) console.log('::notice::' + summary);
    const failLines = out.split(/\r?\n/).filter(l => !l.startsWith('OK ') && l.trim());
    for (const line of failLines.slice(0, 12)) {
      console.log('::error::' + line.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A'));
    }
  }
  if (result.error) throw result.error;
  // A crashed or interrupted Electron process must never be reported as a pass.
  process.exitCode = result.status === 0 && fs.existsSync(path.join(workspace, 'completed')) ? 0 : 1;
} finally {
  if (path.dirname(workspace) === path.resolve(os.tmpdir()) && path.basename(workspace).startsWith('notas-test-')) {
    fs.rmSync(workspace, { recursive: true, force: true, maxRetries: 4, retryDelay: 200 });
  }
}
