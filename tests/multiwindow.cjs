const assert = require('node:assert/strict');
const { once } = require('node:events');
const { BrowserWindow } = require('electron');

module.exports = async function testMultipleWindows({ run, window }) {
  const other = new BrowserWindow({
    show: false,
    webPreferences: { session: window.webContents.session, sandbox: true, backgroundThrottling: false }
  });
  const runOther = (fn, ...args) => other.webContents.executeJavaScript(
    '(' + fn.toString() + ')(...' + JSON.stringify(args) + ')', true
  );
  async function edit(text) {
    const editor = document.getElementById('liveSheetEditor');
    editor.focus();
    editor.textContent = text;
    editor.dispatchEvent(new Event('input', { bubbles: true }));
    while (saveStorageTimer !== null) await new Promise(resolve => setTimeout(resolve, 20));
  }
  const stored = () => JSON.parse(localStorage.getItem(STORAGE_KEY));
  try {
    await run(() => saveTabsToStorage());
    await other.loadURL(window.webContents.getURL());
    const [first, second] = await Promise.all([run, runOther].map(exec =>
      exec(() => { createNewTab(); return appState.activeTabId; })
    ));
    // Both renderers have finished checking their writes before reading the shared state.
    await Promise.all([run, runOther].map(exec => exec(() => navigator.locks.request(STORAGE_KEY, () => {}))));
    let saved = await run(stored);
    assert.notEqual(first, second);
    assert.ok(saved.tabs.some(t => t.id === first) && saved.tabs.some(t => t.id === second),
      'Crear notas desde dos ventanas conserva ambas altas');

    await run(edit, 'Versión original compartida');
    const reloaded = once(other.webContents, 'did-finish-load');
    other.reload();
    await reloaded;
    await runOther(id => switchTab(id), first);
    await run(edit, 'Versión de la primera ventana');
    await runOther(edit, 'Versión de la segunda ventana');
    saved = await run(stored);
    for (const text of ['Versión de la primera ventana', 'Versión de la segunda ventana']) {
      assert.ok(saved.tabs.some(t => t.html.includes(text)), 'Se conserva ' + text);
    }
    assert.ok(saved.tabs.some(t => /otra ventana/.test(t.title)), 'La versión recuperada es visible en una pestaña');

    await run(id => closeTabById(id), first);
    await runOther(() => { toggleTheme(); });
    saved = await run(stored);
    assert.ok(saved.trash.some(t => t.tabId === first), 'Un guardado posterior conserva la papelera de la otra ventana');
    assert.ok(saved.tabs.some(t => t.id === second), 'Un cambio de preferencia conserva las demás notas');

    // Importar reemplaza la sesión. Una edición posterior en la ventana antigua
    // conserva las dos versiones sin reabrir las demás notas reemplazadas.
    await runOther(id => switchTab(id), second);
    const importedTabs = saved.tabs.filter(t => t.id === second || t.id === 'tab-2').reverse()
      .map(t => ({ id: t.id, title: t.id + '.txt', html: '<div>Respaldo de ' + t.id + '</div>' }));
    const incoming = {
      tabs: importedTabs, activeTabId: importedTabs[0].id, darkMode: false, zoomPercent: 130,
      trash: [{ id: 'trash-importada', title: 'Papelera importada.txt', html: '<div>Original</div>', deletedAt: Date.now() }]
    };
    await run(async backup => {
      const input = document.getElementById('hiddenFileOpenInput');
      const files = new DataTransfer();
      files.items.add(new File([JSON.stringify(backup)], 'prueba-sesion.json', { type: 'application/json' }));
      input.files = files.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
      for (let attempt = 0; attempt < 100; attempt++) {
        if (JSON.parse(localStorage.getItem(STORAGE_KEY)).trash.some(item => item.id === 'trash-importada')) return;
        await new Promise(resolve => setTimeout(resolve, 10));
      }
      throw Error('La importación del respaldo no terminó');
    }, incoming);
    saved = await run(stored);
    assert.deepEqual(saved.tabs.map(t => t.id), importedTabs.map(t => t.id), 'Se conserva el orden del respaldo');
    assert.equal(saved.activeTabId, incoming.activeTabId);
    assert.equal(saved.zoomPercent, 130);
    assert.deepEqual(saved.trash.map(t => t.id), ['trash-importada']);

    await runOther(edit, 'Cambios posteriores desde la ventana anterior');
    await Promise.all([run, runOther].map(exec => exec(() => navigator.locks.request(STORAGE_KEY, () => {}))));
    saved = await run(stored);
    assert.equal(saved.tabs.length, 3, 'Solo quedan las notas importadas y la copia en conflicto');
    assert.ok(saved.tabs.some(t => t.html.includes('Respaldo de ' + second)));
    assert.ok(saved.tabs.some(t => t.html.includes('Cambios posteriores desde la ventana anterior')));
    assert.deepEqual(saved.trash.map(t => t.id), ['trash-importada']);

    await run(() => {
      toggleSplitView(true);
      selectSplitTab('tab-2');
      const right = document.getElementById('splitSheetEditor');
      right.focus();
      window.caretBeforeMerge = document.createTreeWalker(right, NodeFilter.SHOW_TEXT).nextNode();
      getSelection().collapse(window.caretBeforeMerge, 2);
    });
    await runOther(() => createNewTab());
    assert.ok(await run(() => {
      saveTabsToStorage();
      return document.activeElement.id === 'splitSheetEditor' &&
        getSelection().anchorNode === window.caretBeforeMerge && getSelection().anchorOffset === 2;
    }), 'Un alta en otra ventana conserva el cursor al escribir en la vista dividida');
  } finally {
    other.destroy();
  }
};
