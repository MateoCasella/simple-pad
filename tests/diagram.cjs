const assert = require('node:assert/strict');

module.exports = async function testDiagramsAndTables({ run, key }) {
  const table = await run(() => {
    // Keep desktop clipboard contents intact while checking both copy paths.
    let clipboardText;
    if (navigator.clipboard) {
      navigator.clipboard.writeText = async text => { clipboardText = text; };
    }
    const exec = document.execCommand.bind(document);
    document.execCommand = (command, ...args) => {
      if (command !== 'copy') return exec(command, ...args);
      clipboardText = document.activeElement.value;
      return true;
    };
    createNewTab();
    insertTableInSheet();
    const editor = getActiveEditor();
    const widget = editor.querySelector('.table-widget');
    const id = widget.dataset.tableId;
    const cells = () => [...widget.querySelectorAll('th, td')];
    const dimensions = () => [widget.querySelectorAll('tbody tr').length, widget.querySelectorAll('th').length];
    const press = (key, modifiers = {}) => document.activeElement.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...modifiers })
    );
    cells().at(-1).focus();
    press('Tab');
    const nextRow = [...dimensions(), document.activeElement.cellIndex];
    press('Tab', { shiftKey: true });
    const previousColumn = document.activeElement.cellIndex;
    for (const direction of ['ArrowUp', 'ArrowLeft']) {
      for (let i = 0; i < 5; i++) press(direction, { altKey: true });
    }
    const minimum = dimensions();
    for (const direction of ['ArrowDown', 'ArrowRight']) press(direction, { altKey: true });
    const added = dimensions();
    cells()[0].textContent = 'Uno';
    cells()[1].textContent = 'Dos';
    cells()[2].textContent = 'Dato';
    copyTableWidget(id);
    const clipboard = new DataTransfer();
    const tsv = clipboardText;
    clipboard.setData('text/plain', tsv);
    editor.focus();
    editor.dispatchEvent(new ClipboardEvent('paste', { clipboardData: clipboard, bubbles: true, cancelable: true }));
    const tables = [...editor.querySelectorAll('.table-widget')];
    const clones = tables.map(n => parseTableState(n));
    const target = cells()[2];
    target.focus();
    getSelection().selectAllChildren(target);
    press('Backspace');
    const deletingCellTextPreservesTable = editor.contains(widget);
    editor.focus();
    const range = document.createRange();
    const copy = tables.find(table => table !== widget);
    range.selectNode(copy);
    getSelection().removeAllRanges();
    getSelection().addRange(range);
    press('Delete');
    return { nextRow, previousColumn, minimum, added, tsv, clonesMatch: clones.length === 2 && JSON.stringify(clones[0]) === JSON.stringify(clones[1]), deletingCellTextPreservesTable, wholeTableRemoved: !editor.contains(copy) && editor.contains(widget) };
  });
  const board = await run(() => {
    createNewTab();
    const realNow = Date.now;
    let tick = realNow();
    try {
      Date.now = () => ++tick;
      insertDiagramInSheet();
    } finally { Date.now = realNow; }
    const w = getActiveEditor().querySelector('.diagram-widget');
    const s = parseDiagramState(w);
    return { shapes: s.shapes.map(sh => sh.type), visibleConnectors: w.querySelectorAll('.diagram-connector-group').length };
  });
  assert.deepEqual(table, {
    nextRow: [3, 3, 0], previousColumn: 2, minimum: [1, 1], added: [2, 2],
    tsv: 'Uno\tDos\nDato\t\n\t', clonesMatch: true, deletingCellTextPreservesTable: true, wholeTableRemoved: true
  }, 'Navegación, portapapeles y edición de una tabla');
  assert.deepEqual(board, { shapes: ['square', 'rect', 'circle'], visibleConnectors: 1 }, 'La conexión debe conservar sus extremos aunque el reloj cambie durante la inserción');

  async function counts() {
    return run(() => {
      const board = getActiveEditor().querySelector('.diagram-widget');
      if (!board) return null;
      const { shapes, connectors } = parseDiagramState(board);
      return [shapes.length, connectors.length];
    });
  }
  const labels = await run(() => {
    const widget = getActiveEditor().querySelector('.diagram-widget');
    const connector = widget.querySelector('.diagram-connector-group');
    connector.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
    const labels = [...document.querySelectorAll('#diagramContextMenuItems button')].map(b => b.textContent.trim());
    closeDiagramContextMenu();
    connector.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    return labels;
  });
  for (const label of ['Copiar', 'Cortar', 'Pegar', 'Eliminar']) assert.ok(labels.some(text => text.includes(label)), label);
  await key('X', ['control']);
  assert.deepEqual(await counts(), [3, 0], 'Cortar solo la conexión');
  await key('V', ['control']);
  assert.deepEqual(await counts(), [3, 1], 'Pegar con los dos extremos originales');
  await key('C', ['control']);
  await key('V', ['control']);
  assert.deepEqual(await counts(), [3, 2], 'Copiar una conexión');
  await key('Delete');
  assert.deepEqual(await counts(), [3, 1]);
  await key('Z', ['control']);
  assert.deepEqual(await counts(), [3, 2]);
  await key('Y', ['control']);
  assert.deepEqual(await counts(), [3, 1]);

  await run(() => {
    const widget = getActiveEditor().querySelector('.diagram-widget');
    addShapeToDiagram(widget.dataset.diagramId, 'text');
    const text = widget.querySelector('.shape-editing .diagram-shape-text');
    text.textContent = 'Primera versión';
    text.dispatchEvent(new InputEvent('input', { bubbles: true }));
    return new Promise(resolve => setTimeout(resolve, 430));
  });
  await run(() => {
    const text = getActiveEditor().querySelector('.shape-editing .diagram-shape-text');
    text.textContent = 'Segunda versión';
    text.dispatchEvent(new InputEvent('input', { bubbles: true }));
  });
  await key('Z', ['control']);
  const shapeText = () => run(() => parseDiagramState(getActiveEditor().querySelector('.diagram-widget')).shapes.at(-1).text);
  assert.equal(await shapeText(), 'Primera versión', 'Deshacer la escritura dentro de una figura');
  await key('Y', ['control']);
  assert.equal(await shapeText(), 'Segunda versión', 'Rehacer la escritura dentro de una figura');
  await run(() => {
    const w = getActiveEditor().querySelector('.diagram-widget');
    enterShapeTextEditing(w.dataset.diagramId, parseDiagramState(w).shapes.at(-1).id);
  });
  await key('F', ['control']);
  assert.equal(await run(() => document.getElementById('findReplaceBar').classList.contains('hidden')), false);
  await key('Escape');

  const size = await run(() => {
    const widget = getActiveEditor().querySelector('.diagram-widget');
    const handle = widget.querySelector('.shape-text .diagram-shape-resize-handle');
    handle.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, buttons: 1, clientX: 200, clientY: 100 }));
    window.dispatchEvent(new MouseEvent('mousemove', { buttons: 1, clientX: 0, clientY: 0 }));
    window.dispatchEvent(new MouseEvent('mouseup', { button: 0 }));
    const shape = parseDiagramState(widget).shapes.at(-1);
    return [shape.w, shape.h];
  });
  assert.deepEqual(size, [28, 22], 'Tamaño mínimo de texto libre');

  await run(() => {
    const widget = getActiveEditor().querySelector('.diagram-widget');
    const square = widget.querySelector('.shape-square');
    square.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }));
    window.dispatchEvent(new MouseEvent('mouseup', { button: 0 }));
  });
  await key('X', ['control']);
  assert.deepEqual(await counts(), [3, 0], 'Cortar una figura retira también sus conexiones');
  await key('V', ['control']);
  assert.deepEqual(await counts(), [4, 0], 'Pegar la figura recupera su contenido sin crear conexiones huérfanas');

  const clone = await run(() => {
    const editor = getActiveEditor();
    const widget = editor.querySelector('.diagram-widget');
    const id = widget.dataset.diagramId;
    copyDiagramWidget(id);
    const transfer = new DataTransfer();
    transfer.setData('text/plain', appState.copiedWidget.plainText);
    editor.focus();
    getSelection().collapse(editor, editor.childNodes.length);
    editor.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: transfer }));
    const widgets = [...editor.querySelectorAll('.diagram-widget')];
    return widgets.map(w => [w.dataset.diagramId, parseDiagramState(w).shapes.map(s => s.id)]);
  });
  assert.equal(clone.length, 2, 'Pegar una pizarra desde la hoja');
  assert.notEqual(clone[0][0], clone[1][0]);
  assert.equal(clone[1][1].length, 4);
  assert.ok(clone[1][1].every(id => !clone[0][1].includes(id)), 'Las figuras clonadas deben ser independientes');
  await run(() => {
    const w = getActiveEditor().querySelector('.diagram-widget');
    w.querySelector('.diagram-canvas').dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
  });
  await key('C', ['control']);
  await key('V', ['control']);
  assert.equal(await run(() => getActiveEditor().querySelectorAll('.diagram-widget').length), 3, 'Copiar y pegar la pizarra con el lienzo seleccionado');

  const placement = await run(() => {
    createNewTab();
    insertDiagramInSheet();
    const board = getActiveEditor().querySelector('.diagram-widget');
    const square = board.querySelector('.shape-square');
    square.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    window.dispatchEvent(new MouseEvent('mouseup'));
    copySelectedInDiagram(board.dataset.diagramId);
    const results = [];
    for (const width of [1000, 390]) {
      board.style.width = width + 'px';
      const canvas = board.querySelector('.diagram-canvas');
      const rect = canvas.getBoundingClientRect();
      const x = width - 230;
      canvas.dispatchEvent(new MouseEvent('contextmenu', {
        bubbles: true, cancelable: true, clientX: rect.left + x, clientY: rect.top + 50
      }));
      const target = appState.diagramContext.canvasX;
      const paste = [...document.querySelectorAll('#diagramContextMenuItems button')].find(b => b.textContent.includes('Pegar'));
      paste.click();
      const copy = parseDiagramState(board).shapes.at(-1);
      results.push({ x: copy.x, target, fits: copy.x + copy.w <= board.querySelector('.diagram-canvas').clientWidth });
    }
    return results;
  });
  assert.ok(placement[0].target > 660, 'El punto de pegado supera el antiguo ancho fijo');
  for (const point of placement) {
    assert.equal(point.x, point.target, 'Pegar en el punto del menú contextual');
    assert.equal(point.fits, true);
  }

  const beforePaste = await run(() => {
    const editor = getActiveEditor();
    const board = editor.querySelector('.diagram-widget');
    const square = board.querySelector('.shape-square');
    square.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    window.dispatchEvent(new MouseEvent('mouseup'));
    copySelectedInDiagram(board.dataset.diagramId);
    insertTableInSheet();
    const table = editor.querySelector('.table-widget');
    table.querySelector('td').textContent = 'última copia';
    table.querySelector('[onmousedown*="copyTableWidget"]').dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    board.querySelector('.diagram-canvas').dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    return parseDiagramState(board).shapes.length;
  });
  await key('V', ['control']);
  const afterPaste = await run(() => {
    const editor = getActiveEditor();
    return [parseDiagramState(editor.querySelector('.diagram-widget')).shapes.length,
      [...editor.querySelectorAll('.table-widget')].map(w => w.querySelector('td').textContent)];
  });
  assert.deepEqual(afterPaste, [beforePaste, ['última copia', 'última copia']], 'Ctrl+V en el lienzo pega la tabla copiada más recientemente');

  const wideBoard = await run(() => {
    createNewTab();
    const editor = getActiveEditor();
    const board = document.createElement('div');
    board.className = 'diagram-widget';
    board.dataset.state = JSON.stringify({
      canvasW: 660,
      canvasH: 300,
      shapes: [{ id: 'sh-far', type: 'rect', x: 900, y: 40, w: 120, h: 60, html: 'Lejos' }],
      connectors: []
    });
    editor.appendChild(board);
    mountDiagramWidget(board);
    handleLiveSheetInput(true);
    const shapeEl = board.querySelector('.diagram-shape');
    shapeEl.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, clientX: 50, clientY: 50 }));
    window.dispatchEvent(new MouseEvent('mouseup', { button: 0 }));
    const resizer = board.querySelector('.diagram-board-resizer-bottom');
    resizer.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }));
    window.dispatchEvent(new MouseEvent('mouseup', { button: 0 }));
    const keptSelection = getDiagramRuntime(board.dataset.diagramId).selectedShapeId === 'sh-far';
    resizeSelectedShapeInDiagram(board.dataset.diagramId, 20);
    const resizedW = parseDiagramState(board).shapes[0].w;
    undoEdit();
    const mountedBoard = getActiveEditor().querySelector('.diagram-widget');
    const undoneW = parseDiagramState(mountedBoard).shapes[0].w;
    mountedBoard.style.width = '390px';
    const farShape = mountedBoard.querySelector('.diagram-shape');
    farShape.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, clientX: 100, clientY: 50 }));
    window.dispatchEvent(new MouseEvent('mousemove', { buttons: 1, clientX: 105, clientY: 50 }));
    window.dispatchEvent(new MouseEvent('mouseup', { button: 0 }));
    const draggedX = parseDiagramState(mountedBoard).shapes[0].x;
    const exportSvgWidth = Number(buildExportNote().querySelector('svg.diagram-export')?.getAttribute('width'));
    return { keptSelection, resizedW, undoneW, draggedX, exportSvgWidth };
  });
  assert.equal(wideBoard.keptSelection, true, 'El resizer inferior no debe deseleccionar la figura');
  assert.equal(wideBoard.resizedW, 140);
  assert.equal(wideBoard.undoneW, 120, 'Cambiar tamaño de figura debe registrarse en el historial');
  assert.ok(wideBoard.draggedX >= 900, 'Mover una figura fuera del ancho visible no debe encerrarla a la izquierda');
  assert.ok(wideBoard.exportSvgWidth >= 1020, 'La exportación HTML debe cubrir figuras más allá de canvasW');

  const splitMarkers = await run(() => {
    createNewTab();
    insertDiagramInSheet();
    const sharedId = getActiveTab().id;
    toggleSplitView(true);
    selectSplitTab(sharedId);
    const leftIds = Array.from(document.getElementById('liveSheetEditor').querySelectorAll('svg marker[id]')).map(m => m.id);
    const rightIds = Array.from(document.getElementById('splitSheetEditor').querySelectorAll('svg marker[id]')).map(m => m.id);
    toggleSplitView(false);
    return { leftIds, rightIds };
  });
  assert.ok(splitMarkers.leftIds.some(id => id.endsWith('-l')));
  assert.ok(splitMarkers.rightIds.some(id => id.endsWith('-s')));
  assert.equal(splitMarkers.leftIds.some(id => splitMarkers.rightIds.includes(id)), false);

  const headerGuard = await run(() => {
    createNewTab();
    insertTableInSheet();
    const tbl = getActiveEditor().querySelector('.table-widget');
    const th = tbl.querySelector('th[contenteditable]');
    th.focus();
    const rowsBefore = tbl.querySelectorAll('tbody tr').length;
    th.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', altKey: true, bubbles: true, cancelable: true }));
    const rowsAfter = tbl.querySelectorAll('tbody tr').length;
    const toast = document.getElementById('notepadToastText').textContent;
    return { rowsBefore, rowsAfter, toast };
  });
  assert.equal(headerGuard.rowsAfter, headerGuard.rowsBefore);
  assert.match(headerGuard.toast, /encabezado|header/i);

  const widgetSecurity = await run(async () => {
    window.__sec_xss = 0;
    createNewTab();
    const ed = getActiveEditor();
    const tbl = document.createElement('div');
    tbl.className = 'table-widget';
    tbl.setAttribute('data-table-id', "tbl-1');window.__sec_xss++;//");
    tbl.dataset.state = JSON.stringify({
      headers: ['<img src="x" onerror="window.__sec_xss++">Col'],
      rows: [['<img src="x" onerror="window.__sec_xss++">Val']]
    });
    const code = document.createElement('div');
    code.className = 'code-widget';
    code.setAttribute('data-code-id', "code-1');window.__sec_xss++;//");
    code.dataset.state = JSON.stringify({ lang: '<img src=x onerror="window.__sec_xss++">', code: 'x = 1' });
    const math = document.createElement('div');
    math.className = 'math-widget';
    math.setAttribute('data-math-id', "math-1');window.__sec_xss++;//");
    math.dataset.state = JSON.stringify({ mode: 'math', expr: 'x^2' });
    const diag = document.createElement('div');
    diag.className = 'diagram-widget';
    diag.setAttribute('data-diagram-id', "diag-1');window.__sec_xss++;//");
    diag.dataset.state = JSON.stringify({
      canvasW: 400, canvasH: 180,
      shapes: [
        { id: 's1', type: 'square', x: 10, y: 10, w: 80, h: 80, html: '<img src="x" onerror="window.__sec_xss++"><b>A</b>' },
        { id: 's2', type: 'circle', x: 150, y: 10, w: 80, h: 80, html: 'B' }
      ],
      connectors: [{ id: "c1');window.__sec_xss++;//", from: 's1', to: 's2', type: 'arrow' }]
    });
    ed.replaceChildren(tbl, code, math, diag);
    mountTableWidget(tbl);
    mountCodeWidget(code);
    mountMathWidget(math);
    mountDiagramWidget(diag);
    formatTablePlainText(parseTableState(tbl));
    formatDiagramPlainText(parseDiagramState(diag));
    getDiagramRuntime(diag.dataset.diagramId).selectedShapeId = 's1';
    copySelectedInDiagram(diag.dataset.diagramId);
    const connGroup = diag.querySelector('.diagram-connector-group');
    connGroup?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    await new Promise(resolve => setTimeout(resolve, 60));
    const safePattern = /^[a-zA-Z0-9_.:-]+$/;
    return {
      xss: window.__sec_xss,
      idsSafe: [tbl.dataset.tableId, code.dataset.codeId, math.dataset.mathId, diag.dataset.diagramId].every(id => safePattern.test(id)),
      hasInlineSvgHandler: Boolean(connGroup?.getAttribute('onmousedown') || connGroup?.getAttribute('oncontextmenu')),
      hasImgInWidgets: Boolean(ed.querySelector('.table-widget img, .diagram-widget img, .code-widget img')),
      codeLangLabel: code.querySelector('.widget-dropdown-btn span')?.textContent || '',
      preservedBoldShape: diag.querySelector('.diagram-shape-text')?.innerHTML.includes('<b>A</b>') || false
    };
  });
  assert.deepEqual(widgetSecurity, {
    xss: 0,
    idsSafe: true,
    hasInlineSvgHandler: false,
    hasImgInWidgets: false,
    codeLangLabel: 'JavaScript',
    preservedBoldShape: true
  }, 'Widgets deben sanitizar IDs, HTML interno y manejadores SVG sin ejecutar XSS');

  // BUG-21, BUG-22, BUG-23, BUG-24, BUG-25: aislamiento split, resizers/scroll, Backspace en edición, delete con connectSourceId y contextmenu
  const diagAlta = await run(() => {
    const getLeftW = () => document.getElementById('liveSheetEditor').querySelector('.diagram-widget');
    const getRightW = () => document.getElementById('splitSheetEditor').querySelector('.diagram-widget');
    createNewTab();
    insertDiagramInSheet();
    const sharedId = getActiveTab().id;
    const diagId = getLeftW().dataset.diagramId;
    toggleSplitView(true);
    selectSplitTab(sharedId);
    selectEditingPane(false);
    setActiveDiagramFocus(diagId, getLeftW());
    const leftFocused = getLeftW().classList.contains('widget-focused');
    const rightFocused = getRightW().classList.contains('widget-focused');
    const leftRt = getDiagramRuntime(diagId, getLeftW());
    leftRt.openDropdown = 'shapes';
    syncMatchingPane();
    const rightDropdownOpen = !getRightW().querySelector('.diagram-shapes-dropdown').classList.contains('hidden');
    leftRt.openDropdown = null;

    // BUG-22: resizers derecho y esquina + scroll wrapper + min-width según canvasW
    const leftCur = getLeftW();
    const hasScrollWrap = Boolean(leftCur.querySelector('.diagram-canvas-scroll'));
    const hasRightResizer = Boolean(leftCur.querySelector('.diagram-board-resizer-right'));
    const hasCornerResizer = Boolean(leftCur.querySelector('.diagram-board-resizer'));
    const canvasMinW = parseInt(leftCur.querySelector('.diagram-canvas').style.minWidth, 10) || 0;

    // BUG-23: Backspace en .diagram-shape-text vacío no elimina la figura
    addShapeToDiagram(diagId, 'text');
    const countWithText = parseDiagramState(getLeftW()).shapes.length;
    const editText = getLeftW().querySelector('.shape-editing .diagram-shape-text');
    editText.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true, cancelable: true }));
    const countAfterBs = parseDiagramState(getLeftW()).shapes.length;

    // BUG-25: clic derecho dentro de forma en edición mantiene edición
    const editingIdBeforeCtx = getDiagramRuntime(diagId, getLeftW()).editingShapeId;
    editText.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
    const editingIdAfterCtx = getDiagramRuntime(diagId, getLeftW()).editingShapeId;

    // BUG-24: eliminar figura origen en modo conexión limpia connectSourceId y selectedConnectorId
    const st = parseDiagramState(getLeftW());
    const shA = st.shapes[0].id;
    const connId = st.connectors[0]?.id || null;
    leftRt.connectMode = true;
    leftRt.connectSourceId = shA;
    leftRt.selectedConnectorId = connId;
    deleteSpecificShapeInDiagram(diagId, shA);
    const clearedSource = leftRt.connectSourceId === null && leftRt.connectMode === false;
    const clearedConn = leftRt.selectedConnectorId === null;

    toggleSplitView(false);
    return {
      isolatedFocus: leftFocused && !rightFocused,
      rightDropdownOpen,
      hasScrollWrap, hasRightResizer, hasCornerResizer,
      canvasMinWOk: canvasMinW >= 660,
      keptShapeOnBs: countAfterBs === countWithText,
      keptEditOnCtx: Boolean(editingIdBeforeCtx) && editingIdAfterCtx === editingIdBeforeCtx,
      clearedSource, clearedConn
    };
  });
  assert.deepEqual(diagAlta, {
    isolatedFocus: true,
    rightDropdownOpen: false,
    hasScrollWrap: true,
    hasRightResizer: true,
    hasCornerResizer: true,
    canvasMinWOk: true,
    keptShapeOnBs: true,
    keptEditOnCtx: true,
    clearedSource: true,
    clearedConn: true
  }, 'Regresiones Severidad Alta en diagram.js');

  // Regresiones Severidad Media (BUG-53 a BUG-59)
  const diagMedia = await run(() => {
    createNewTab();
    insertDiagramInSheet();
    const tabId = getActiveTab().id;
    const diag = getActiveEditor().querySelector('.diagram-widget');
    const diagId = diag.dataset.diagramId;
    const st = parseDiagramState(diag);

    // BUG-53: parallel/bidirectional connectors get distinct perpendicular lanes
    st.connectors = [
      { id: 'c1', from: st.shapes[0].id, to: st.shapes[1].id, type: 'arrow', label: 'A' },
      { id: 'c2', from: st.shapes[1].id, to: st.shapes[0].id, type: 'arrow', label: 'B' }
    ];
    saveDiagramState(diag, st);
    mountDiagramWidget(diag);
    const mids = [...diag.querySelectorAll('svg .diagram-connector-line')].map(el =>
      `${((Number(el.getAttribute('x1')) + Number(el.getAttribute('x2'))) / 2).toFixed(1)},${((Number(el.getAttribute('y1')) + Number(el.getAttribute('y2'))) / 2).toFixed(1)}`
    );
    const bug53Ok = mids.length === 2 && new Set(mids).size === 2;

    // BUG-54 & BUG-56: addShapeToDiagramAt clamps and records snapshot; no snapshot on unmoved click
    const hBeforeAdd = (tabHistory[tabId]?.undo || []).length;
    addShapeToDiagramAt(diagId, 'rect', 99999, 99999);
    const stAdd = parseDiagramState(diag);
    const last = stAdd.shapes[stAdd.shapes.length - 1];
    const canvas = diag.querySelector('.diagram-canvas');
    const boardW = Math.max(stAdd.canvasW, canvas?.clientWidth || 0);
    const boardH = Math.max(stAdd.canvasH, canvas?.clientHeight || 0);
    const hAfterAdd = (tabHistory[tabId]?.undo || []).length;
    const shEl = diag.querySelector('.diagram-shape');
    const hBeforeClick = (tabHistory[tabId]?.undo || []).length;
    shEl.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0, clientX: 10, clientY: 10 }));
    window.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, button: 0, clientX: 10, clientY: 10 }));
    const hAfterClick = (tabHistory[tabId]?.undo || []).length;
    const bug54_56Ok = last.x + last.w <= boardW + 2 && last.y + last.h <= boardH + 2 &&
      hAfterAdd > hBeforeAdd && hAfterClick === hBeforeClick;

    // BUG-55: diagram context menu guards table paste, clamps coords, closes on resize & toolbar contextmenu
    appState.copiedDiagramItem = null;
    appState.copiedWidget = { type: 'table', state: {} };
    canvas.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 4, clientY: 4 }));
    const menu = document.getElementById('diagramContextMenu');
    const pasteBtn = [...menu.querySelectorAll('button')].find(b => /Pegar|Paste/i.test(b.textContent));
    const leftOk = parseFloat(menu.style.left) >= 8 && parseFloat(menu.style.top) >= 8;
    const pasteDisabled = Boolean(pasteBtn && pasteBtn.disabled);
    window.dispatchEvent(new Event('resize'));
    const closedResize = menu.classList.contains('hidden');
    canvas.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 40, clientY: 40 }));
    diag.querySelector('.diagram-toolbar').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 40, clientY: 40 }));
    const closedToolbar = menu.classList.contains('hidden');
    appState.copiedWidget = null;
    const bug55Ok = leftOk && pasteDisabled && closedResize && closedToolbar;

    // BUG-57: UUID IDs, non-mutating pasteCount, missing connector guard
    const uuidRe = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
    const origX = stAdd.shapes[0].x;
    appState.copiedDiagramItem = { type: 'shape', value: structuredClone(stAdd.shapes[0]), diagramId: diagId, pasteCount: 0 };
    pasteInDiagram(diagId);
    pasteInDiagram(diagId);
    const nonMut = appState.copiedDiagramItem.value.x === origX && appState.copiedDiagramItem.pasteCount === 2;
    appState.copiedDiagramItem = { type: 'connector', value: { id: 'x', from: 'nope-1', to: 'nope-2', type: 'arrow' }, diagramId: diagId, pasteCount: 0 };
    const missingRes = pasteInDiagram(diagId);
    const bug57Ok = uuidRe.test(diagId) && nonMut && missingRes === false && !getDiagramRuntime(diagId, diag).connectMode;
    appState.copiedDiagramItem = null;

    // BUG-58: removeEntireDiagram & undoEdit clear activeShapeContext
    appState.activeShapeContext = { diagId, shapeId: stAdd.shapes[0].id };
    removeEntireDiagram(diagId);
    const clrRemove = appState.activeShapeContext === null;
    appState.activeShapeContext = { diagId, shapeId: stAdd.shapes[0].id };
    undoEdit();
    const clrUndo = appState.activeShapeContext === null;
    const bug58Ok = clrRemove && clrUndo;

    // BUG-59: diagram text stays 12px under editor zoom
    const prevZoom = appState.zoomPercent;
    appState.zoomPercent = 180;
    applyVisualPreferences();
    const diagTxt = getActiveEditor().querySelector('.diagram-shape-text');
    const bug59Ok = Boolean(diagTxt) && getComputedStyle(diagTxt).fontSize === '12px';
    appState.zoomPercent = prevZoom;
    applyVisualPreferences();

    return { bug53Ok, bug54_56Ok, bug55Ok, bug57Ok, bug58Ok, bug59Ok };
  });
  assert.deepEqual(diagMedia, {
    bug53Ok: true, bug54_56Ok: true, bug55Ok: true, bug57Ok: true, bug58Ok: true, bug59Ok: true
  }, 'Regresiones Severidad Media en diagram.js');
};
