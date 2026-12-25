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
    applyLanguage('en');
    const control = document.getElementById('tokenCalcProfile');
    control.value = 'anthropic';
    control.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await reload();
  assert.deepEqual(await run(() => [appState.showStatusBar, appState.splitView, appState.splitTabId,
    document.getElementById('splitSheetEditor').textContent, document.getElementById('tokenCalcProfile').value,
    appState.wordAutocomplete, appState.autocorrect, document.documentElement.lang]),
    [false, true, secondId, 'Revisión derecha', 'anthropic', false, false, 'en']);
  assert.deepEqual(await run(() => {
    const ok = applySessionSnapshot({ ...getSessionSnapshot(), uiStyle: 'win98' });
    applyTheme();
    return [ok, document.documentElement.classList.contains('theme-modern'),
      document.documentElement.classList.contains('theme-win98'),
      Object.hasOwn(getSessionSnapshot(), 'uiStyle'),
      Object.hasOwn(appState, 'uiStyle')];
  }), [true, true, false, false, false], 'Snapshots antiguos con uiStyle: win98 siguen cargando en modo Moderno');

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

  // REQ-08 + REQ-09: Apertura/cierre cómodo de pestañas y cero toasts de pestañas
  const toastReset = () => {
    const el = document.getElementById('notepadToast');
    const span = document.getElementById('notepadToastText');
    if (typeof toastTimer !== 'undefined' && toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
    el.classList.add('hidden');
    span.textContent = '';
  };
  const tabsReq = await run(() => {
    const resetToast = () => {
      const el = document.getElementById('notepadToast');
      const span = document.getElementById('notepadToastText');
      if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
      el.classList.add('hidden');
      span.textContent = '';
    };
    const isToastSilent = () => {
      const el = document.getElementById('notepadToast');
      const span = document.getElementById('notepadToastText');
      return el.classList.contains('hidden') && span.textContent === '';
    };
    setLanguage('es');
    appState.trash = [];
    appState.tabs = [
      { id: 't-a', title: 'alpha.txt', html: '<div>Alpha</div>' },
      { id: 't-b', title: 'beta.txt', html: '<div>Beta</div>' },
      { id: 't-c', title: 'gamma.txt', html: '<div>Gamma</div>' }
    ];
    appState.activeTabId = 't-b';
    renderAll();

    // 1. Cero toasts en crear, duplicar, cerrar, reabrir, cerrar derecha y cerrar otras
    resetToast();
    createNewTab({ afterTabId: 't-a' });
    const afterTitle = getActiveTab().title;
    const afterIdx = appState.tabs.findIndex(t => t.id === appState.activeTabId);
    const toastAfterCreate = isToastSilent();
    const dup = duplicateTabById('t-a');
    const dupOk = dup && dup.title === 'alpha (copia).txt' && appState.tabs[1].id === dup.id && isToastSilent();
    closeTabById(dup.id);
    const toastAfterClose = isToastSilent();
    const reopened = reopenLastClosedTab();
    const reopenOk = reopened && reopened.title === 'alpha (copia).txt' && appState.tabs[1].id === reopened.id && isToastSilent();

    // 2. Clic central en pestaña inactiva conserva foco y selección en el editor activo
    switchTab('t-a');
    const ed = getActiveEditor();
    ed.focus();
    const alphaNode = ed.firstChild.firstChild;
    getSelection().setBaseAndExtent(alphaNode, 1, alphaNode, 4);
    const beforeRange = [getSelection().toString(), getSelection().anchorOffset, getSelection().focusOffset];
    const inactiveTabEl = document.querySelector('#tabsStrip [data-tab-id="t-c"]');
    resetToast();
    inactiveTabEl.dispatchEvent(new MouseEvent('auxclick', { button: 1, bubbles: true, cancelable: true }));
    const afterMiddleClick = {
      removed: !appState.tabs.some(t => t.id === 't-c'),
      inTrash: appState.trash[0]?.tabId === 't-c' && appState.trash[0]?.closedIndex === appState.tabs.length,
      keptNode: getSelection().anchorNode === alphaNode,
      keptSel: [getSelection().toString(), getSelection().anchorOffset, getSelection().focusOffset],
      keptFocus: document.activeElement === ed,
      silent: isToastSilent()
    };

    // 3. Cerrar pestaña activa en posición intermedia activa la pestaña siguiente y dblclick en X no renombra
    const activeOrderBefore = appState.tabs.map(t => t.id);
    const middleId = activeOrderBefore[1];
    const expectedNextId = activeOrderBefore[2];
    switchTab(middleId);
    const closeBtn = document.querySelector(`#tabsStrip [data-tab-id="${middleId}"] .tab-close-btn`);
    closeBtn.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }));
    const renameOpenedOnCloseDblClick = Boolean(document.querySelector('.inline-tab-rename-input'));
    resetToast();
    closeBtn.click();
    const nextAfterMiddleClose = getActiveTab().id;
    const silentAfterBtnClose = isToastSilent();

    // 4. Doble clic en espacio vacío de #tabsBarTrack (web vs desktop) y scroll horizontal con rueda
    const track = document.getElementById('tabsBarTrack');
    const countBeforeWebDbl = appState.tabs.length;
    document.documentElement.classList.remove('is-desktop');
    track.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }));
    const countAfterWebDbl = appState.tabs.length;
    document.documentElement.classList.add('is-desktop');
    track.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }));
    const countAfterDesktopDbl = appState.tabs.length;
    document.documentElement.classList.remove('is-desktop');

    const strip = document.getElementById('tabsStrip');
    const savedWidth = strip.style.width;
    strip.style.width = '180px';
    strip.scrollLeft = 0;
    const prevScroll = strip.scrollLeft;
    track.dispatchEvent(new WheelEvent('wheel', { deltaY: 90, bubbles: true, cancelable: true }));
    const scrolledRight = strip.scrollLeft > prevScroll;
    strip.style.width = savedWidth;

    // 5. Menú contextual: disabled states, cerrar a la derecha, cerrar otras e i18n EN
    appState.tabs = [
      { id: 'm-1', title: 'uno.txt', html: '<div>1</div>' },
      { id: 'm-2', title: 'dos.txt', html: '<div>2</div>' },
      { id: 'm-3', title: 'tres.txt', html: '<div>3</div>' }
    ];
    appState.activeTabId = 'm-1';
    appState.trash = [];
    renderAll();
    openTabContextMenu(10, 10, 'm-3');
    const lastTabMenuState = [
      document.getElementById('ctxReopenClosedTabBtn').disabled,
      document.getElementById('ctxCloseOtherTabsBtn').disabled,
      document.getElementById('ctxCloseRightTabsBtn').disabled
    ];
    closeTabContextMenu();

    resetToast();
    openTabContextMenu(10, 10, 'm-1');
    triggerCloseRightFromContextMenu();
    const afterCloseRight = [appState.tabs.map(t => t.id), appState.trash.length, isToastSilent()];

    reopenLastClosedTab();
    reopenLastClosedTab();
    openTabContextMenu(10, 10, 'm-2');
    const midMenuEnabled = [
      document.getElementById('ctxReopenClosedTabBtn').disabled,
      document.getElementById('ctxCloseOtherTabsBtn').disabled,
      document.getElementById('ctxCloseRightTabsBtn').disabled
    ];
    resetToast();
    triggerCloseOthersFromContextMenu();
    const afterCloseOthers = [appState.tabs.map(t => t.id), isToastSilent()];

    setLanguage('en');
    const ctxEn = document.getElementById('tabContextMenu').textContent;
    const menuArchivoEn = document.getElementById('menuArchivo').textContent;
    const shortcutsEn = document.getElementById('shortcutsGuideModal').textContent;
    const newTabBtnTitleEn = document.getElementById('newTabBtn').title;
    setLanguage('es');

    return {
      afterIdx, afterTitle, toastAfterCreate, dupOk, toastAfterClose, reopenOk,
      beforeRange, afterMiddleClick, renameOpenedOnCloseDblClick,
      nextMatchesExpected: nextAfterMiddleClose === expectedNextId,
      silentAfterBtnClose,
      webDblAdded: countAfterWebDbl === countBeforeWebDbl + 1,
      desktopDblBlocked: countAfterDesktopDbl === countAfterWebDbl,
      scrolledRight,
      lastTabMenuState, afterCloseRight, midMenuEnabled, afterCloseOthers,
      enTranslated: ctxEn.includes('New tab to the right') && ctxEn.includes('Duplicate tab') &&
        ctxEn.includes('Reopen closed tab') && ctxEn.includes('Close other tabs') &&
        ctxEn.includes('Close tabs to the right') &&
        menuArchivoEn.includes('Reopen closed tab') &&
        shortcutsEn.includes('Reopen last closed tab') &&
        shortcutsEn.includes('Next / previous tab') &&
        newTabBtnTitleEn.includes('New tab')
    };
  });

  assert.equal(tabsReq.afterIdx, 1);
  assert.match(tabsReq.afterTitle, /^Sin título \d+\.md$/);
  assert.equal(tabsReq.toastAfterCreate, true);
  assert.equal(tabsReq.dupOk, true);
  assert.equal(tabsReq.toastAfterClose, true);
  assert.equal(tabsReq.reopenOk, true);
  assert.deepEqual(tabsReq.afterMiddleClick, {
    removed: true,
    inTrash: true,
    keptNode: true,
    keptSel: tabsReq.beforeRange,
    keptFocus: true,
    silent: true
  });
  assert.equal(tabsReq.renameOpenedOnCloseDblClick, false);
  assert.equal(tabsReq.nextMatchesExpected, true);
  assert.equal(tabsReq.silentAfterBtnClose, true);
  assert.equal(tabsReq.webDblAdded, true);
  assert.equal(tabsReq.desktopDblBlocked, true);
  assert.equal(tabsReq.scrolledRight, true);
  assert.deepEqual(tabsReq.lastTabMenuState, [true, false, true]);
  assert.deepEqual(tabsReq.afterCloseRight, [['m-1'], 2, true]);
  assert.deepEqual(tabsReq.midMenuEnabled, [true, false, false]);
  assert.deepEqual(tabsReq.afterCloseOthers, [['m-2'], true]);
  assert.equal(tabsReq.enTranslated, true);

  // 6. Atajos de teclado universales (Ctrl+T, Ctrl+N, Ctrl+W, Ctrl+F4, Ctrl+Shift+T, Alt+Shift+W, Ctrl+Tab, Ctrl+Shift+Tab, Ctrl+PageDown, Ctrl+PageUp)
  await run(() => {
    appState.trash = [];
    appState.tabs = [
      { id: 'k-1', title: 'k1.txt', html: '<div>K1</div>' },
      { id: 'k-2', title: 'k2.txt', html: '<div>K2</div>' }
    ];
    appState.activeTabId = 'k-1';
    renderAll();
  });
  await run(toastReset);
  await key('T', ['control']);
  assert.equal(await run(() => appState.tabs.length), 3);
  assert.equal(await run(() => document.getElementById('notepadToast').classList.contains('hidden')), true);
  await key('N', ['control']);
  assert.equal(await run(() => appState.tabs.length), 4);
  await key('W', ['control']);
  assert.equal(await run(() => appState.tabs.length), 3);
  await key('T', ['control', 'shift']);
  assert.equal(await run(() => appState.tabs.length), 4);
  await key('F4', ['control']);
  assert.equal(await run(() => appState.tabs.length), 3);
  await key('W', ['alt', 'shift']);
  assert.equal(await run(() => appState.tabs.length), 4);
  await run(() => switchTab('k-1'));
  await key('Tab', ['control']);
  assert.equal(await run(() => getActiveTab().id), 'k-2');
  await key('Tab', ['control', 'shift']);
  assert.equal(await run(() => getActiveTab().id), 'k-1');
  await key('PageDown', ['control']);
  assert.equal(await run(() => getActiveTab().id), 'k-2');
  await key('PageUp', ['control']);
  assert.equal(await run(() => getActiveTab().id), 'k-1');

  // REQ-03: Formato de texto base .md
  const req03 = await run(() => {
    const initialTabsAllMd = INITIAL_TABS.every(t => t.title.endsWith('.md'));
    const initialTrashAllMd = INITIAL_TRASH.every(t => t.title.endsWith('.md'));
    appState.tabs = [{ id: 'only-1', title: 'unica.md', html: '<div>hola</div>' }];
    appState.activeTabId = 'only-1';
    renderAll();
    createNewTab();
    const createdTitle = getActiveTab().title;
    appState.tabs = [{ id: 'last-1', title: 'ultima.md', html: '<div>adios</div>' }];
    appState.activeTabId = 'last-1';
    renderAll();
    closeActiveTab();
    const replacementTitle = getActiveTab().title;
    const recoveredTitle = recoverTrashTab({ id: 'x', html: '<div>a</div>' }).title;

    // Renombrado inline sin extensión: .md conserva .md, sin extensión agrega .md, .txt conserva .txt
    const renameCase = (origTitle, newName) => {
      appState.tabs = [{ id: 'rn-1', title: origTitle, html: '<div>x</div>' }];
      appState.activeTabId = 'rn-1';
      renderAll();
      startInlineTabRename('rn-1');
      const inp = document.querySelector('#tabsStrip [data-tab-id="rn-1"] .inline-tab-rename-input');
      inp.value = newName;
      inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
      return getActiveTab().title;
    };
    const renamedFromMd = renameCase('apunte.md', 'renombrada');
    const renamedFromNoExt = renameCase('sin_ext', 'nueva');
    const renamedFromTxt = renameCase('vieja.txt', 'conservada');

    const diskFormats = [diskFormat('archivo_sin_ext'), diskFormat('nota.txt'), diskFormat('nota.md')];

    const menuButtons = [...document.querySelectorAll('#menuArchivo button')].map(b => b.textContent.trim());
    const mdIdx = menuButtons.findIndex(txt => txt.includes('(.MD)'));
    const txtIdx = menuButtons.findIndex(txt => txt.includes('(.TXT)'));
    const openAccept = document.getElementById('hiddenFileOpenInput').getAttribute('accept');

    setLanguage('es');
    const renamePhEs = document.getElementById('renameTabInput').placeholder;
    setLanguage('en');
    const renamePhEn = document.getElementById('renameTabInput').placeholder;
    const menuArchivoEn = document.getElementById('menuArchivo').textContent;
    const shortcutsEn = document.getElementById('shortcutsGuideModal').textContent;
    setLanguage('es');

    return {
      initialTabsAllMd, initialTrashAllMd, createdTitle, replacementTitle, recoveredTitle,
      renamedFromMd, renamedFromNoExt, renamedFromTxt, diskFormats,
      mdBeforeTxt: mdIdx !== -1 && txtIdx !== -1 && mdIdx < txtIdx,
      openAccept, renamePhEs, renamePhEn,
      enTranslated: menuArchivoEn.includes('Open file (.md, .txt)...') &&
        menuArchivoEn.includes('Recycle Bin (deleted notes)') &&
        shortcutsEn.includes('New tab (.md)') &&
        shortcutsEn.includes('Open local file (.md, .txt, .json)') &&
        shortcutsEn.includes('Save current tab as .MD')
    };
  });
  assert.equal(req03.initialTabsAllMd, true);
  assert.equal(req03.initialTrashAllMd, true);
  assert.match(req03.createdTitle, /^Sin título \d+\.md$/);
  assert.equal(req03.replacementTitle, 'Sin título 1.md');
  assert.equal(req03.recoveredTitle, 'Restaurado.md');
  assert.equal(req03.renamedFromMd, 'renombrada.md');
  assert.equal(req03.renamedFromNoExt, 'nueva.md');
  assert.equal(req03.renamedFromTxt, 'conservada.txt');
  assert.deepEqual(req03.diskFormats, ['md', 'txt', 'md']);
  assert.equal(req03.mdBeforeTxt, true);
  assert.ok(req03.openAccept.startsWith('.md'));
  assert.ok(req03.renamePhEs.includes('.md'));
  assert.ok(req03.renamePhEn.includes('.md'));
  assert.equal(req03.enTranslated, true);

  // Ctrl+S (quickSaveActiveTab) y Alt+S guardan por defecto en .md para notas nuevas de texto plano
  await run(() => {
    window.req03Saves = [];
    window.simplePadDesktop = {
      isDesktop: true,
      async saveFile(req) {
        window.req03Saves.push({ ext: req.ext, defaultName: req.defaultName });
        return { canceled: true };
      }
    };
    appState.tabs = [{ id: 'plain-new', title: 'Sin título 1.md', html: '<div>solo texto plano</div>' }];
    appState.activeTabId = 'plain-new';
    renderAll();
    document.getElementById('liveSheetEditor').focus();
  });
  await key('S', ['control']);
  await key('S', ['alt']);
  const req03Saves = await run(() => {
    const out = window.req03Saves;
    delete window.simplePadDesktop;
    delete window.req03Saves;
    return out;
  });
  assert.deepEqual(req03Saves, [
    { ext: 'md', defaultName: 'Sin título 1.md' },
    { ext: 'md', defaultName: 'Sin título 1.md' }
  ]);

  // BUG-30..34: i18n en splitSheetEditor, historial por pestaña, preferencias remotas + verifySessionWrite, duplicado con IDs únicos y cierre de splitTabId
  const sessionAlta = await run(async () => {
    // BUG-30
    createNewTab();
    const splitEd = document.getElementById('splitSheetEditor');
    const tId = getActiveTab().id;
    toggleSplitView(true);
    selectSplitTab(tId);
    splitEd.innerHTML = '<div>Ver</div><div>Tabla</div><div>Grande</div><div>All</div>';
    handleLiveSheetInput(true);
    applyLanguage('en');
    const enHtml = splitEd.innerHTML;
    applyLanguage('es');
    const esHtml = splitEd.innerHTML;
    const i18nClean = !enHtml.includes('View') && !enHtml.includes('data-i18n-es') && esHtml.includes('All') && !esHtml.includes('Todos');

    // BUG-31
    createNewTab();
    const tempId = getActiveTab().id;
    const otherTab = appState.tabs.find(t => t.id !== tempId);
    const otherBefore = otherTab.html;
    scheduleHistorySnapshot(otherTab.id, true);
    const otherCorrupted = otherTab.html !== otherBefore;
    scheduleHistorySnapshot(tempId, false);
    closeTabById(tempId);
    const historyCleaned = !pendingHistory.has(tempId) && !(tempId in tabHistory);

    // BUG-32
    const base = structuredClone(getSessionSnapshot());
    const local = structuredClone(base);
    const remote = structuredClone(base);
    remote.lang = 'en';
    remote.darkMode = true;
    remote.zoomPercent = 130;
    const rev = sessionRevision = Math.max(Date.now(), sessionRevision + 1);
    commitSessionChanges(base, local, remote, rev);
    const prefsApplied = appState.lang === 'en' && appState.darkMode === true && appState.zoomPercent === 130 &&
      document.documentElement.classList.contains('dark');
    // Restaurar preferencias
    appState.lang = 'es'; appState.darkMode = false; appState.zoomPercent = 100;
    applyLanguage('es'); applyTheme(); applyVisualPreferences();
    // verifySessionWrite no debe pisar edición sin volcar
    const ed = document.getElementById('liveSheetEditor');
    const vBase = structuredClone(getSessionSnapshot());
    const vLocal = structuredClone(vBase);
    ed.innerHTML = '<div>v2_UNFLUSHED</div>';
    const vStored = structuredClone(vBase);
    vStored._writers = { other: Date.now() };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(vStored));
    await verifySessionWrite({ base: vBase, local: vLocal, revision: sessionRevision });
    const keptUnflushed = ed.innerHTML.includes('v2_UNFLUSHED');

    // BUG-33: duplicateTabById regenera IDs de widgets
    ed.innerHTML = '<div class="diagram-widget" contenteditable="false" data-diagram-id="diag-orig" data-state=\'{"canvasW":300,"canvasH":160,"shapes":[],"connectors":[]}\'></div>' +
      '<div class="table-widget" contenteditable="false" data-table-id="tbl-orig" data-state=\'{"headers":["A"],"rows":[["1"]]}\'></div>';
    handleLiveSheetInput(true);
    const origTab = getActiveTab();
    const dupTab = duplicateTabById(origTab.id);
    const uniqueWidgetIds = !dupTab.html.includes('diag-orig') && !dupTab.html.includes('tbl-orig');

    // BUG-34: cerrar splitTabId limpia editingSplitPane, activeDiagramId y splitTabId
    toggleSplitView(true);
    selectSplitTab(dupTab.id);
    appState.activeDiagramId = 'diag-stale';
    appState.activeShapeContext = { diagId: 'diag-stale' };
    closeTabById(dupTab.id);
    const splitCleaned = appState.splitTabId !== dupTab.id && editingSplitPane === false &&
      appState.activeDiagramId === null && appState.activeShapeContext === null;
    toggleSplitView(false);
    return { i18nClean, otherCorrupted, historyCleaned, prefsApplied, keptUnflushed, uniqueWidgetIds, splitCleaned };
  });
  assert.deepEqual(sessionAlta, {
    i18nClean: true,
    otherCorrupted: false,
    historyCleaned: true,
    prefsApplied: true,
    keptUnflushed: true,
    uniqueWidgetIds: true,
    splitCleaned: true
  }, 'Regresiones Severidad Alta en session/i18n/tabs');

  // Regresiones Severidad Media (BUG-68, BUG-70, BUG-71, BUG-72)
  const sessionMedia = await run(() => {
    // BUG-68: i18n attributes & locale decimal separator in formatTrashSize
    applyLanguage('es');
    const esSize = formatTrashSize('x'.repeat(1536));
    applyLanguage('en');
    const enSize = formatTrashSize('x'.repeat(1536));
    const searchPh = document.getElementById('globalSearchInput')?.getAttribute('placeholder') || '';
    applyLanguage('es');
    const bug68Ok = esSize.includes(',') && enSize.includes('.') && !/Buscar en/i.test(searchPh);

    // BUG-70: reject duplicate trash IDs & out-of-range deletedAt; backup corrupt localStorage
    const validBase = structuredClone(getSessionSnapshot());
    const dupTrash = structuredClone(validBase);
    dupTrash.trash = [
      { id: 'tr-1', title: 'a.md', html: '', deletedAt: Date.now() },
      { id: 'tr-1', title: 'b.md', html: '', deletedAt: Date.now() }
    ];
    const badDateTrash = structuredClone(validBase);
    badDateTrash.trash = [{ id: 'tr-2', title: 'c.md', html: '', deletedAt: 9e15 }];
    const prevRaw = localStorage.getItem(STORAGE_KEY);
    localStorage.setItem(STORAGE_KEY, '{corrupt json');
    loadSavedTabs();
    const backup = localStorage.getItem(STORAGE_KEY + '_corrupt_backup');
    const warnShown = !document.getElementById('sessionSaveWarning').classList.contains('hidden');
    document.getElementById('sessionSaveWarning').classList.add('hidden');
    localStorage.removeItem(STORAGE_KEY + '_corrupt_backup');
    if (prevRaw !== null) localStorage.setItem(STORAGE_KEY, prevRaw);
    const bug70Ok = !isValidSessionSnapshot(dupTrash) && !isValidSessionSnapshot(badDateTrash) &&
      backup === '{corrupt json' && warnShown;

    // BUG-71: mergeSessionNotes strips filePath/diskCheckpoint on conflict copy & propagates deletion
    const tab = {
      id: 't-merge-m', title: 'nota.md', html: '<div>base</div>',
      filePath: '/tmp/nota.md', diskCheckpoint: { hash: 'abc', savedAt: 1 },
      ignoredWords: ['foo'], updatedAt: 100
    };
    const l1 = [structuredClone(tab)]; l1[0].html = '<div>local</div>'; delete l1[0].ignoredWords;
    const r1 = [structuredClone(tab)]; r1[0].html = '<div>remote</div>'; r1[0].ignoredWords = ['foo', 'bar'];
    const rec = [];
    const m1 = mergeSessionNotes([structuredClone(tab)], l1, r1, Date.now(), rec);
    const copy = m1.find(t => t.title.includes('(otra ventana)')) || rec.find(t => t.title.includes('(otra ventana)'));
    const l2 = [structuredClone(tab)]; delete l2[0].ignoredWords;
    const m2 = mergeSessionNotes([structuredClone(tab)], l2, [structuredClone(tab)], Date.now(), []);
    const bug71Ok = Boolean(copy) && !copy.filePath && !copy.diskCheckpoint &&
      !('ignoredWords' in m2.find(t => t.id === 't-merge-m'));

    // BUG-72: resolveValidatedTabRename & applyTabRename
    createNewTab();
    const orig = getActiveTab();
    orig.title = 'orig.md'; orig.filePath = '/tmp/orig.md';
    createNewTab();
    const dup = getActiveTab();
    dup.title = 'dup.md';
    switchTab(orig.id);
    const rBad = [resolveValidatedTabRename(orig, '.', orig.title),
      resolveValidatedTabRename(orig, '..', orig.title),
      resolveValidatedTabRename(orig, 'a/b', orig.title),
      resolveValidatedTabRename(orig, 'dup.md', orig.title)];
    const rVer = resolveValidatedTabRename(orig, 'v2.0', orig.title);
    applyTabRename(orig, 'orig2.txt');
    const unlinked = orig.filePath === null;
    orig.title = 'keep.txt'; orig.filePath = '/tmp/keep.txt';
    applyTabRename(orig, 'keep2.txt');
    const kept = orig.filePath === '/tmp/keep.txt';
    const bug72Ok = rBad.every(v => v === null) && rVer === 'v2.0.md' && unlinked && kept;

    return { bug68Ok, bug70Ok, bug71Ok, bug72Ok };
  });
  assert.deepEqual(sessionMedia, { bug68Ok: true, bug70Ok: true, bug71Ok: true, bug72Ok: true }, 'Regresiones Severidad Media en session');
};

