const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { app, BrowserWindow } = require('electron');

module.exports = async function testVersions({ run, reload, window }) {
  await run(() => localStorage.setItem(STORAGE_KEY, JSON.stringify({
    tabs: [{ id: 'legacy-note', title: 'Informe.txt', html: '<b>Primera versión</b>', filePath: 'informe.txt' }],
    activeTabId: 'legacy-note', trash: []
  })));
  await reload();
  await run(() => noteVersions.open());
  assert.equal(await run(() => document.getElementById('versionPreview').textContent), 'Primera versión');
  assert.equal(await run(() => document.getElementById('versionChoices').length), 1);
  await run(() => noteVersions.save());
  const manual = await run(async () => (await noteVersions.list('legacy-note')).find(item => item.reason === 'manual'));
  assert.ok(manual && Number.isFinite(manual.date), 'Una nota existente empieza con una versión fechada');

  await run(() => {
    document.getElementById('noteVersionsDialog').close();
    const editor = getActiveEditor();
    editor.focus();
    editor.textContent = 'Segunda versión';
    editor.dispatchEvent(new Event('input', { bubbles: true }));
    saveTabsToStorage();
    editor.textContent = 'Última edición';
    editor.dispatchEvent(new Event('input', { bubbles: true }));
    saveTabsToStorage();
  });
  assert.equal(await run(async () => (await noteVersions.list('legacy-note')).length), 2,
    'Las ediciones cercanas conservan la manual y agrupan el autoguardado');
  await reload();
  await run(async id => {
    await noteVersions.open();
    document.getElementById('versionChoices').value = id;
    await noteVersions.preview();
    noteVersions.restore();
  }, String(manual.id));
  assert.deepEqual(await run(() => {
    const original = appState.tabs.find(tab => tab.id === 'legacy-note');
    const copy = getActiveTab();
    return [original.html, original.filePath, copy.title, copy.filePath, getActiveEditor().querySelector('b').textContent, copy.id !== original.id];
  }), ['Última edición', 'informe.txt', 'Informe (copia).txt', null, 'Primera versión', true]);

  await run(async () => {
    const tab = getActiveTab();
    tab.html = '<div>&lt;button&gt;Texto literal&lt;/button&gt;</div><div><a href="#ejemplo">Enlace</a></div>';
    saveTabsToStorage();
    await noteVersions.open();
  });
  assert.ok(await run(() => document.getElementById('versionPreview').textContent.includes('<button>Texto literal</button>')));
  assert.equal(await run(() => document.getElementById('versionPreview').childElementCount), 0);
  await run(() => document.getElementById('noteVersionsDialog').close());

  const closure = await run(async () => {
    createNewTab();
    const id = getActiveTab().id;
    const change = text => {
      getActiveEditor().textContent = text;
      getActiveEditor().dispatchEvent(new Event('input', {bubbles:true}));
      saveTabsToStorage();
    };
    change('Antes de cerrar');
    closeTabById(id);
    restoreTabFromTrash(appState.trash[0].id);
    change('Después de reabrir');
    return (await noteVersions.list(id)).map(item => item.reason);
  });
  assert.ok(closure.includes('close'), 'El cierre marca una versión que la siguiente edición no reemplaza');

  const other = new BrowserWindow({ show: false, webPreferences: { session: window.webContents.session, backgroundThrottling: false } });
  try {
    await other.loadURL(window.webContents.getURL());
    await Promise.all([
      run(() => noteVersions.captureManual({id:'dos-ventanas', title:'A', html:'Trabajo A'})),
      other.webContents.executeJavaScript("noteVersions.captureManual({id:'dos-ventanas', title:'B', html:'Trabajo B'})")
    ]);
    assert.deepEqual(await run(async () => (await noteVersions.list('dos-ventanas')).map(v => v.title).sort()), ['A', 'B']);
  } finally { other.destroy(); }

  const exported = await run(async () => {
    processOpenedFileContent('primera.json', JSON.stringify({
      tabs: [{ id:'tab-1', title:'Original.txt', html:'contenido privado anterior' }], trash:[]
    }));
    await noteVersions.captureManual(getActiveTab());
    const editor = getActiveEditor();
    editor.textContent = 'Texto compartido';
    editor.dispatchEvent(new Event('input', {bubbles:true}));
    saveTabsToStorage();
    let blob;
    const create = URL.createObjectURL, click = HTMLAnchorElement.prototype.click;
    URL.createObjectURL = function (value) { blob = value; return create.call(URL, value); };
    HTMLAnchorElement.prototype.click = function () {};
    try { downloadAllTabsBackup(); }
    finally { URL.createObjectURL = create; HTMLAnchorElement.prototype.click = click; }
    return { payload: await blob.text(), localKey: getActiveTab().versionKey };
  });
  assert.ok(exported.payload.includes('Texto compartido'));
  for (const privateValue of ['contenido privado anterior', 'versionKey', exported.localKey]) {
    assert.ok(!exported.payload.includes(privateValue), 'El respaldo portable solo lleva el estado actual');
  }
  const isolation = await run(async oldKey => {
    processOpenedFileContent('otra.json', JSON.stringify({
      tabs: [{ id:'tab-1', versionKey:oldKey, title:'Otra nota.txt', html:'Texto independiente' }], trash:[]
    }));
    const newKey = getActiveTab().versionKey;
    closeTabById('tab-1');
    restoreTabFromTrash(appState.trash[0].id);
    await noteVersions.open();
    return [newKey !== oldKey, getActiveTab().versionKey === newKey, (await noteVersions.list('tab-1')).map(v => v.title),
      document.getElementById('versionPreview').textContent];
  }, exported.localKey);
  assert.deepEqual(isolation, [true, true, ['Otra nota.txt'], 'Texto independiente'],
    'Un respaldo con el mismo ID y una clave antigua empieza su propio historial local');
  await run(() => document.getElementById('noteVersionsDialog').close());

  await run(async () => {
    for (let n = 0; n < noteVersions.limits.perNote + 4; n++) {
      await noteVersions.captureManual({id:'limite', title:'Prueba '+n, html:'Texto '+n});
    }
  });
  const bounded = await run(() => noteVersions.list('limite'));
  assert.equal(bounded.length, 20);
  assert.equal(bounded[0].title, 'Prueba 23');
  assert.equal(bounded.at(-1).title, 'Prueba 4');
  await run(async () => {
    const realNow = Date.now;
    try {
      Date.now = () => realNow() - 31 * 86400000;
      await noteVersions.captureManual({id:'vieja', title:'Expirada', html:'Antigua'});
    } finally { Date.now = realNow; }
  });
  assert.equal((await run(() => noteVersions.list('vieja'))).length, 0, 'Caducidad de 30 días');

  const size = Math.floor(8.1 * 1024 * 1024);
  await run(async size => {
    for (const id of ['grande-A', 'grande-B']) {
      await noteVersions.captureManual({id, title:id, html:'x'.repeat(size)});
    }
  }, size);
  assert.equal((await run(() => noteVersions.list('grande-A'))).length, 0);
  assert.equal((await run(() => noteVersions.list('grande-B'))).length, 1, 'Presupuesto global compartido');
  assert.equal(await run(() => noteVersions.captureManual({
    id: 'grande-B', title: 'Demasiado grande', html: 'y'.repeat(noteVersions.limits.bytes)
  })), null);
  assert.equal((await run(() => noteVersions.list('grande-B')))[0].title, 'grande-B',
    'Una versión que excede el presupuesto no elimina la última recuperable');

  // Regresión Severidad Media (BUG-73): dotfile .gitignore preserva prefijo y ignoredWords
  const bug73 = await run(async () => {
    createNewTab();
    const tab = getActiveTab();
    tab.title = '.gitignore';
    tab.ignoredWords = ['node_modules'];
    getActiveEditor().innerHTML = '<div>node_modules</div>';
    handleLiveSheetInput(true);
    await noteVersions.captureManual(tab);
    const items = await noteVersions.list(tab.id);
    const dotItem = items.find(it => it.title === '.gitignore');
    if (!dotItem) return { ok: false, count: items.length };
    await noteVersions.open();
    document.getElementById('versionChoices').value = String(dotItem.id);
    await noteVersions.preview();
    noteVersions.restore();
    const restored = getActiveTab();
    return {
      ok: restored.title.startsWith('.gitignore (') &&
        Array.isArray(restored.ignoredWords) &&
        restored.ignoredWords.includes('node_modules')
    };
  });
  assert.deepEqual(bug73, { ok: true }, 'BUG-73 dotfile title & ignoredWords');

  const helper = path.join(__dirname, 'version-restart.cjs');
  const profile = fs.mkdtempSync(path.join(process.env.NOTAS_TEST_WORKSPACE, 'historial-reinicio-'));
  for (const phase of ['write', 'read']) {
    const flags = app.commandLine.hasSwitch('no-sandbox') ? ['--no-sandbox'] : [];
    const child = spawnSync(process.execPath, [...flags, helper], {
      env: { ...process.env, SIMPLEPAD_VERSION_PROFILE:profile, SIMPLEPAD_VERSION_PHASE:phase },
      windowsHide: true, encoding: 'utf8', timeout: 30000
    });
    assert.ifError(child.error);
    assert.equal(child.status, 0, child.stderr || 'Falló la prueba de reinicio '+phase);
    assert.ok(fs.existsSync(path.join(profile, phase + '.ok')), 'Terminó el proceso '+phase);
  }
};
