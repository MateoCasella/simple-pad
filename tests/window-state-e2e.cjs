// Helper spawned by tests/interface.cjs in Electron to verify real multi-session window state persistence.
const { app, screen } = require('electron');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');

const phase = process.env.SIMPLEPAD_WS_PHASE;
const profile = process.env.SIMPLEPAD_WS_PROFILE;
const logFile = process.env.SIMPLEPAD_WS_LOG;

if (!['session1', 'session2', 'session3'].includes(phase) || !profile || !logFile) {
  throw new Error('Missing SIMPLEPAD_WS_PHASE, SIMPLEPAD_WS_PROFILE or SIMPLEPAD_WS_LOG');
}

app.setPath('userData', profile);
app.disableHardwareAcceleration();

async function waitFor(check, label, timeoutMs = 8000) {
  const limit = Date.now() + timeoutMs;
  while (!check()) {
    if (Date.now() >= limit) throw new Error(label);
    await delay(30);
  }
}

function assertCentered(bounds, workArea, label) {
  const leftMargin = bounds.x - workArea.x;
  const rightMargin = (workArea.x + workArea.width) - (bounds.x + bounds.width);
  const topMargin = bounds.y - workArea.y;
  const bottomMargin = (workArea.y + workArea.height) - (bounds.y + bounds.height);
  assert.ok(
    Math.abs(leftMargin - rightMargin) <= 6,
    `${label}: horizontal margins differ (${leftMargin} vs ${rightMargin}) bounds=${JSON.stringify(bounds)} wa=${JSON.stringify(workArea)}`
  );
  assert.ok(
    Math.abs(topMargin - bottomMargin) <= 6,
    `${label}: vertical margins differ (${topMargin} vs ${bottomMargin}) bounds=${JSON.stringify(bounds)} wa=${JSON.stringify(workArea)}`
  );
}

function assertBoundsNear(actual, expected, label, tolerance = 6) {
  for (const key of ['x', 'y', 'width', 'height']) {
    assert.ok(
      Math.abs(actual[key] - expected[key]) <= tolerance,
      `${label}: ${key} mismatch (actual=${actual[key]}, expected=${expected[key]}) actual=${JSON.stringify(actual)} expected=${JSON.stringify(expected)}`
    );
  }
}

async function runPhase(win) {
  const contents = win.webContents;
  const evalPage = (fn, ...args) => contents.executeJavaScript(
    '(' + fn.toString() + ')(...' + JSON.stringify(args) + ')', true
  );
  const expectedFile = path.join(profile, 'expected-custom.json');

  await waitFor(
    () => !win.isDestroyed(),
    'Window destroyed unexpectedly'
  );
  await evalPage(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));

  if (phase === 'session1') {
    assert.equal(win.isMaximized(), false, 'session1 should start restored');
    const wa = screen.getDisplayMatching(win.getBounds()).workArea;
    assertCentered(win.getBounds(), wa, 'session1 initial centered');
    const initialAria = await evalPage(() => document.getElementById('desktopMaximizeBtn')?.getAttribute('aria-label'));
    assert.equal(initialAria, 'Maximize', 'session1 button should initially say Maximize');
    const desktopBoot = await evalPage(async () => {
      const wsState = await window.simplePadDesktop.getWindowState();
      return {
        platform: document.getElementById('appLoadingPlatform')?.textContent,
        bootReady: Boolean(wsState && wsState.bootReady)
      };
    });
    assert.deepEqual(desktopBoot, { platform: 'Desktop', bootReady: true }, 'Desktop splash badge and bootReady IPC');

    await evalPage(() => document.getElementById('desktopMaximizeBtn').click());
    await waitFor(() => win.isMaximized(), 'session1 click did not maximize');
    await evalPage(async () => {
      const end = Date.now() + 3000;
      while (document.getElementById('desktopMaximizeBtn')?.getAttribute('aria-label') !== 'Restore') {
        if (Date.now() >= end) throw new Error('aria-label did not become Restore');
        await new Promise(r => setTimeout(r, 30));
      }
    });

    await evalPage(() => document.getElementById('desktopMaximizeBtn').click());
    await waitFor(() => !win.isMaximized(), 'session1 second click did not restore');
    await delay(150);
    assertCentered(win.getBounds(), wa, 'session1 restored stays centered');

    const customW = Math.min(900, Math.max(760, wa.width - 120));
    const customH = Math.min(600, Math.max(520, wa.height - 100));
    const customX = wa.x + Math.min(48, Math.max(12, Math.round((wa.width - customW) * 0.15)));
    const customY = wa.y + Math.min(44, Math.max(12, Math.round((wa.height - customH) * 0.15)));
    win.setBounds({ x: customX, y: customY, width: customW, height: customH });
    await delay(260);
    const actualCustom = win.getBounds();
    fs.writeFileSync(expectedFile, JSON.stringify(actualCustom), 'utf8');

    const closed = once(win, 'closed');
    win.close();
    await closed;
  } else if (phase === 'session2') {
    const expected = JSON.parse(fs.readFileSync(expectedFile, 'utf8'));
    assert.equal(win.isMaximized(), false, 'session2 should start restored');
    assertBoundsNear(win.getBounds(), expected, 'session2 restored custom bounds');

    await evalPage(() => document.getElementById('desktopMaximizeBtn').click());
    await waitFor(() => win.isMaximized(), 'session2 click did not maximize');
    await delay(120);

    const closed = once(win, 'closed');
    win.close();
    await closed;
  } else if (phase === 'session3') {
    const expected = JSON.parse(fs.readFileSync(expectedFile, 'utf8'));
    assert.equal(win.isMaximized(), true, 'session3 should start maximized');
    await evalPage(async () => {
      const end = Date.now() + 3000;
      while (document.getElementById('desktopMaximizeBtn')?.getAttribute('aria-label') !== 'Restore') {
        if (Date.now() >= end) throw new Error('session3 aria-label did not become Restore');
        await new Promise(r => setTimeout(r, 30));
      }
    });

    await evalPage(() => document.getElementById('desktopMaximizeBtn').click());
    await waitFor(() => !win.isMaximized(), 'session3 click did not restore');
    await delay(180);
    assertBoundsNear(win.getBounds(), expected, 'session3 restored back to custom bounds');

    const closed = once(win, 'closed');
    win.close();
    await closed;
  }
}

app.on('browser-window-created', (_event, win) => {
  win.webContents.once('did-finish-load', () => {
    runPhase(win)
      .then(() => {
        fs.writeFileSync(logFile, 'OK', 'utf8');
        app.exit(0);
      })
      .catch(error => {
        fs.writeFileSync(logFile, error.stack || String(error), 'utf8');
        app.exit(1);
      });
  });
});

require('../electron/main.js');
