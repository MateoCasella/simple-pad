const assert = require('node:assert/strict');

module.exports = async function testSession({ run, reload, key }) {
  const initialId = await run(() => {
    const initial = getActiveTab().id;
    insertMathWidgetInSheet('F = ma', 'physics');
    toggleSplitView(true);
    selectSplitTab(initial);
    return initial;
  });
  assert.deepEqual(await run(() => {
    const right = document.getElementById('splitSheetEditor');
    return ['.diagram-shape', 'table td', 'textarea.code-input-layer', 'textarea.math-input-layer']
      .map(selector => !!right.querySelector(selector));
  }), [true, true, true, true], 'Los cuatro tipos de bloque se montan en el panel derecho');
  await run(() => {
    const formula = document.querySelector('#splitSheetEditor textarea.math-input-layer');
    formula.focus();
    formula.value = 'F = m * a';
    formula.dispatchEvent(new Event('input', { bubbles: true }));
  });
  assert.equal(await run(() => document.querySelector('#liveSheetEditor textarea.math-input-layer').value),
    'F = m * a', 'La fórmula se edita sin perder el panel activo');

  const rows = await run(() => {
    const table = document.querySelector('#splitSheetEditor .table-widget');
    const cell = table.querySelector('td');
    cell.focus();
    cell.textContent = 'Celda del panel derecho';
    cell.dispatchEvent(new Event('input', { bubbles: true }));
    return table.querySelectorAll('tbody tr').length;
  });
  await key('Down', ['alt']);
  assert.deepEqual(await run(() => {
    const table = document.querySelector('#liveSheetEditor .table-widget');
    return [table.querySelector('td').textContent, table.querySelectorAll('tbody tr').length];
  }), ['Celda del panel derecho', rows + 1], 'La tabla se edita desde el panel enfocado y se refleja en el otro');

  await run(() => {
    const left = document.getElementById('liveSheetEditor');
    left.focus();
    left.textContent = 'Nota a la izquierda';
    left.dispatchEvent(new Event('input', { bubbles: true }));
  });
  assert.equal(await run(() => document.getElementById('splitSheetEditor').textContent), 'Nota a la izquierda');
  await run(() => {
    const right = document.getElementById('splitSheetEditor');
    right.focus();
    right.append(' y a la derecha');
    right.dispatchEvent(new Event('input', { bubbles: true }));
  });
  assert.equal(await run(() => document.getElementById('liveSheetEditor').textContent), 'Nota a la izquierda y a la derecha');

  const secondId = await run(() => {
    const second = appState.tabs.find(tab => tab.id !== appState.activeTabId);
    selectSplitTab(second.id);
    const right = document.getElementById('splitSheetEditor');
    right.focus();
    right.textContent = 'Revisión derecha';
    right.dispatchEvent(new Event('input', { bubbles: true }));
    return second.id;
  });
  await key('Z', ['control']);
  assert.notEqual(await run(() => document.getElementById('splitSheetEditor').textContent), 'Revisión derecha', 'Ctrl+Z en la derecha');
  assert.equal(await run(() => document.getElementById('liveSheetEditor').textContent), 'Nota a la izquierda y a la derecha');
  await key('Y', ['control']);
  assert.equal(await run(() => document.getElementById('splitSheetEditor').textContent), 'Revisión derecha');

  await run(() => {
    toggleStatusBar();
    toggleWordAutocomplete();
    setSpellingMode('off');
    setUiStyle('win98');
    applyLanguage('en');
    const control = document.getElementById('tokenCalcProfile');
    control.value = 'anthropic';
    control.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await reload();
  assert.deepEqual(await run(() => [appState.showStatusBar, appState.splitView, appState.splitTabId,
    document.getElementById('splitSheetEditor').textContent, document.getElementById('tokenCalcProfile').value,
    appState.wordAutocomplete, appState.autocorrect, appState.uiStyle, document.documentElement.lang]),
    [false, true, secondId, 'Revisión derecha', 'anthropic', false, false, 'win98', 'en']);

  await run((source, target) => {
    switchTab(source);
    const editor = document.getElementById('liveSheetEditor');
    editor.focus();
    const range = document.createRange();
    range.selectNodeContents(editor);
    range.collapse(false);
    const selection = getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    const title = appState.tabs.find(tab => tab.id === target).title;
    insertTabMentionChip(target, title);
    closeTabById(target);
    openTrashModal();
    const row = appState.trash.find(item => item.tabId === target);
    selectTrashItem(row.id);
    restoreSelectedTrashItem();
    switchTab(source);
    document.querySelector('#liveSheetEditor .tab-mention-chip').click();
  }, secondId, initialId);
  assert.equal(await run(() => getActiveTab().id), initialId, 'Las referencias sobreviven a cerrar y restaurar la pestaña');

  await run(() => {
    openTabContextMenu(20, 20, getActiveTab().id);
    triggerRenameFromContextMenu();
  });
  assert.ok(await run(() => document.activeElement.matches('.inline-tab-rename-input')));
  await key('Escape');
  assert.ok(await run(() => !document.querySelector('.inline-tab-rename-input')));
  await run(() => openTrashModal());
  await key('Escape');
  assert.ok(await run(() => document.getElementById('trashModal').classList.contains('hidden')));

  await key('N', ['alt']);
  const newId = await run(() => getActiveTab().id);
  await run(() => {
    openRenameTabModal(getActiveTab().id);
    document.querySelector('.inline-tab-rename-input').value = 'Auditoría.txt';
  });
  await key('Enter');
  await key('W', ['alt']);
  assert.ok(await run(id => appState.trash.some(note => note.tabId === id && note.title === 'Auditoría.txt'), newId));
  await run(() => {
    openTrashModal();
    document.getElementById('trashSearchInput').value = 'Auditoría';
    renderTrashList();
  });
  assert.equal(await run(() => document.querySelectorAll('#trashListContainer [data-trash-id]').length), 1);
  await run(() => {
    selectTrashItem(document.querySelector('#trashListContainer [data-trash-id]').dataset.trashId);
    deleteSelectedTrashItem();
    emptyAllTrash();
  });
  assert.equal(await run(() => appState.trash.length), 0);
  const kept = await run(() => {
    appState.trash = [14, 16].map(days => ({
      id: 'trash-' + days, tabId: 'original-' + days, title: days + '.txt', html: '<div>' + days + '</div>',
      deletedAt: Date.now() - days * 86400000
    }));
    openTrashModal();
    const visible = Array.from(document.querySelectorAll('#trashListContainer [data-trash-id]'), row => row.dataset.trashId);
    restoreAllFromTrash();
    return [visible, appState.tabs.some(tab => tab.id === 'original-14'), appState.trash.length];
  });
  assert.deepEqual(kept, [['trash-14'], true, 0]);

  await run(() => {
    window.sessionTestWrites = [];
    window.simplePadDesktop = {
      isDesktop: true,
      async saveFile(request) {
        window.sessionTestWrites.push(request);
        return { canceled: false, filePath: request.filePath };
      }
    };
    processOpenedFileContent('izquierda.txt', 'Texto izquierdo', 'qa-izquierda.txt');
    const left = getActiveTab().id;
    processOpenedFileContent('derecha.txt', 'Texto derecho', 'qa-derecha.txt');
    const right = getActiveTab().id;
    switchTab(left);
    toggleSplitView(true);
    selectSplitTab(right);
    const editor = document.getElementById('splitSheetEditor');
    editor.focus();
    editor.textContent = 'Cambio desde la derecha';
    editor.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await key('S', ['control']);
  assert.deepEqual(await run(() => sessionTestWrites.map(write => [write.filePath, write.content])),
    [['qa-derecha.txt', 'Cambio desde la derecha']], 'Ctrl+S guarda el archivo enfocado');
  await key('W', ['alt']);
  await run(() => {
    const closed = appState.trash.find(note => note.title === 'derecha.txt');
    restoreTabFromTrash(closed.id);
    document.getElementById('liveSheetEditor').focus();
  });
  await key('S', ['control']);
  assert.equal(await run(() => sessionTestWrites.at(-1).filePath), 'qa-derecha.txt', 'Restaurar conserva el archivo vinculado');
  await run(() => { delete window.simplePadDesktop; delete window.sessionTestWrites; });

  await run(() => {
    window.sessionTestSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function () { throw new DOMException('Cuota de prueba', 'QuotaExceededError'); };
    const editor = document.getElementById('liveSheetEditor');
    editor.focus();
    editor.textContent = 'Contenido recuperable';
    editor.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await run(async () => {
    while (saveStorageTimer !== null) await new Promise(resolve => setTimeout(resolve, 20));
  });
  assert.deepEqual(await run(() => [document.getElementById('sessionSaveWarning').hidden, getActiveTab().html]),
    [false, 'Contenido recuperable']);
  await run(() => {
    Storage.prototype.setItem = window.sessionTestSetItem;
    delete window.sessionTestSetItem;
    saveTabsToStorage();
  });
  assert.ok(await run(() => document.getElementById('sessionSaveWarning').hidden));
  await reload();
  assert.equal(await run(() => document.getElementById('liveSheetEditor').textContent), 'Contenido recuperable');
};

