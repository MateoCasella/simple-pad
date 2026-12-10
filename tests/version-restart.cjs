const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { app, BrowserWindow } = require('electron');
const profile = process.env.SIMPLEPAD_VERSION_PROFILE;
const phase = process.env.SIMPLEPAD_VERSION_PHASE;
if (!profile || !['write', 'read'].includes(phase)) throw Error('Run the versions test suite.');
app.setPath('userData', profile);
app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  const win = new BrowserWindow({show:false, webPreferences:{backgroundThrottling:false}});
  win.webContents.session.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*']}, (_, next) => next({cancel:true}));
  try {
    await win.loadFile(path.join(__dirname, '..', 'index.html'));
    if (phase === 'write') {
      await win.webContents.executeJavaScript(`(async () => {
        createNewTab();
        const ed = getActiveEditor();
        ed.textContent = 'Versión antes del cierre';
        ed.dispatchEvent(new Event('input', {bubbles:true}));
        await noteVersions.open(); await noteVersions.save();
        document.getElementById('noteVersionsDialog').close();
        ed.focus(); ed.textContent = 'Edición final antes de cerrar';
        ed.dispatchEvent(new Event('input', {bubbles:true}));
      })()`);
    } else {
      const result = await win.webContents.executeJavaScript(`(async () => {
        const originalId = getActiveTab().id;
        await noteVersions.open();
        const old = (await noteVersions.list(originalId)).find(item => item.reason === 'manual');
        if (!old) throw Error('Falta versión manual después del reinicio del proceso');
        document.getElementById('versionChoices').value = old.id;
        await noteVersions.preview(); noteVersions.restore();
        return [appState.tabs.find(tab => tab.id === originalId).html, getActiveEditor().textContent];
      })()`);
      assert.deepEqual(result, ['Edición final antes de cerrar','Versión antes del cierre']);
    }
    fs.writeFileSync(path.join(profile, phase + '.ok'), 'ok');
    win.close();
  } catch (error) {
    fs.writeFileSync(path.join(profile,'error.txt'),String(error.stack || error));
    console.error(error);
    app.exit(1);
  }
});
