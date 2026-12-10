// Launched by desktop.cjs with the application's main process and real preload.
const { app } = require('electron');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { setTimeout: delay } = require('node:timers/promises');

const phase = process.env.SIMPLE_PAD_FRAME_PHASE;
if (!['first', 'restart'].includes(phase)) throw new Error('Run node tests/desktop.cjs');

async function waitFor(check, label) {
  const until = Date.now() + 5000;
  while (!check()) {
    if (Date.now() >= until) throw new Error(label);
    await delay(30);
  }
}

async function checkWindow(win) {
  const contents = win.webContents;
  const run = (fn, ...args) => contents.executeJavaScript(
    '(' + fn.toString() + ')(...' + JSON.stringify(args) + ')', true
  );
  function clickAt({ x, y }) {
    contents.focus();
    contents.sendInputEvent({ type: 'mouseDown', x, y, button: 'left', clickCount: 1 });
    contents.sendInputEvent({ type: 'mouseUp', x, y, button: 'left', clickCount: 1 });
  }
  const version = require('../package.json').version;
  assert.deepEqual(await run(() => [window.simplePadDesktop.version, document.getElementById('appVersion').textContent]),
    [version, version], 'Acerca de muestra la versión del paquete instalado');
  async function frame(style) {
    const state = await run(() => {
      const header = document.querySelector('header');
      const nodes = [header.querySelector('[title="Simple Pad"]'), header.querySelector('[data-tab-id]'),
        ...header.querySelectorAll('.win-ctrl-btn')];
      return {
        active: appState.uiStyle, desktop: document.documentElement.classList.contains('is-desktop'),
        display: getComputedStyle(document.getElementById('desktopWindowControls')).display,
        drag: getComputedStyle(header).getPropertyValue('-webkit-app-region'),
        controls: nodes.slice(2).map(el => getComputedStyle(el).getPropertyValue('-webkit-app-region')),
        points: nodes.map(el => {
          const r = el.getBoundingClientRect();
          if (!r.width || !r.height) throw new Error('Invisible control: ' + el.outerHTML.slice(0, 100));
          return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
        })
      };
    });
    assert.deepEqual([state.active, state.desktop, state.display, state.drag], [style, true, 'flex', 'drag']);
    assert.deepEqual(state.controls, Array(3).fill('no-drag'));
    if (process.platform === 'win32') {
      // Ask Windows how it actually routes a click, including hit testing after a style switch.
      const hitTest = require('./window-hit-win.cjs');
      assert.deepEqual(await hitTest(win, state.points), [2, 1, 1, 1, 1],
        'Windows debe permitir arrastrar el título y hacer clic en pestañas y controles');
    }
    return state.points;
  }
  async function switchStyle(style) {
    await run(name => document.querySelector('button[onclick*="setUiStyle(\'' + name + '\')"]').click(), style);
  }

  let points = await frame('modern');
  if (phase === 'first') {
    clickAt(points[3]);
    await waitFor(() => win.isMaximized(), 'El botón Maximizar no maximizó la ventana');
    points = await frame('modern');
    clickAt(points[3]);
    await waitFor(() => !win.isMaximized(), 'El botón Maximizar no restauró la ventana');
    points = await frame('modern');
    clickAt(points[2]);
    await waitFor(() => win.isMinimized(), 'El botón Minimizar no minimizó la ventana');
    win.restore();
    await waitFor(() => !win.isMinimized(), 'No se pudo restaurar la ventana de prueba');
    await switchStyle('win98');
    await frame('win98');
    await switchStyle('modern');
    await frame('modern');
    const loaded = once(contents, 'did-finish-load');
    contents.reload();
    await loaded;
    points = await frame('modern');
  }
  const closed = once(win, 'closed');
  clickAt(points[4]);
  await closed;
  console.log('OK frame ' + phase);
}

app.on('browser-window-created', (_event, win) => {
  win.webContents.once('did-finish-load', () => {
    checkWindow(win).catch(error => { console.error(error); app.exit(1); });
  });
});
require('../electron/main.js');
