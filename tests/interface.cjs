const assert = require('node:assert/strict');

module.exports = async function testInterface({ run, reload, key, external }) {
  assert.equal(await run(() => document.querySelectorAll('#tabsStrip > div').length > 0), true);
  assert.equal(await run(() => document.getElementById('notepadToast').classList.contains('hidden')), true);
  const about = await run(() => {
    const help = document.querySelector('[onclick*="toggleMenu"][onclick*="menuAyuda"]');
    const dialog = document.getElementById('aboutDialog');
    const seen = [];
    for (const lang of ['es', 'en']) {
      setLanguage(lang);
      help.click();
      const menu = document.getElementById('menuAyuda');
      if (menu.classList.contains('hidden')) throw new Error('El menú Ayuda no se abrió');
      menu.querySelector('button').click();
      seen.push([help.textContent, dialog.open, dialog.querySelector('strong').textContent]);
      const count = appState.tabs.length;
      dialog.querySelector('button').dispatchEvent(new KeyboardEvent('keydown', {key: 'n', altKey: true, bubbles: true}));
      if (appState.tabs.length !== count) throw new Error('El diálogo activó un atajo en la nota de fondo');
      dialog.querySelector('button').click();
    }
    setLanguage('es');
    return seen;
  });
  const { version } = require('../package.json');
  assert.deepEqual(about, [['Ayuda', true, version], ['Help', true, version]]);
  assert.equal(await run(() => getComputedStyle(document.getElementById('desktopWindowControls')).display),
    'none', 'La versión para navegador usa los controles de su propia ventana');
  assert.deepEqual(external, [], 'Abrir el archivo debe funcionar sin solicitar recursos a Internet');
  await key('F1');
  assert.equal(await run(() => getComputedStyle(document.getElementById('shortcutsGuideModal')).display !== 'none'), true);
  await key('Escape');
  assert.equal(await run(() => getComputedStyle(document.getElementById('shortcutsGuideModal')).display), 'none');
  const oldTheme = await run(() => appState.darkMode);
  await key('T', ['alt']);
  await reload();
  assert.equal(await run(() => document.documentElement.classList.contains('dark')), !oldTheme);

  const layout = await run(() => {
    toggleSplitView(true);
    const editors = [document.getElementById('liveSheetEditor'), document.getElementById('splitSheetEditor')];
    const wrappers = editors.map(editor => editor.parentElement);
    for (const editor of editors) {
      editor.focus();
      editor.textContent = 'palabralarga'.repeat(240);
      editor.dispatchEvent(new Event('input', { bubbles: true }));
    }
    const wrapped = wrappers.every(wrapper => wrapper.scrollWidth <= wrapper.clientWidth + 1);
    document.getElementById('statusWrapLabel').click();
    const reachesEnd = wrappers.every(wrapper => {
      wrapper.scrollLeft = wrapper.scrollWidth;
      return getComputedStyle(wrapper).overflowX === 'auto' && wrapper.scrollLeft > 0 &&
        Math.abs(wrapper.scrollLeft + wrapper.clientWidth - wrapper.scrollWidth) <= 1;
    });
    return [wrapped, reachesEnd];
  });
  assert.deepEqual(layout, [true, true], 'Una línea larga debe poder recorrerse hasta el final en ambos paneles');

  const positions = await run(() => {
    const editor = document.getElementById('liveSheetEditor');
    editor.innerHTML = '<div>uno</div><div>dos <b>más</b></div><div><br></div><div>fin</div>';
    editor.focus();
    editor.dispatchEvent(new Event('input', { bubbles: true }));
    return [[editor.children[1].firstChild, 2], [editor.querySelector('b').firstChild, 1],
      [editor.children[2], 0], [editor.children[3].firstChild, 0]].map(([node, offset]) => {
      getSelection().collapse(node, offset);
      updateCursorMetrics();
      return document.getElementById('statusCursorPos').textContent;
    });
  });
  assert.deepEqual(positions, ['Lín 2, Col 3', 'Lín 2, Col 6', 'Lín 3, Col 1', 'Lín 4, Col 1']);

  const reversedSelection = await run(() => {
    const right = document.getElementById('splitSheetEditor');
    right.focus();
    right.innerHTML = '<div>uno</div><div><b>dos</b></div>';
    right.dispatchEvent(new Event('input', { bubbles: true }));
    getSelection().setBaseAndExtent(right.querySelector('b').firstChild, 3, right.firstChild.firstChild, 1);
    updateCursorMetrics();
    const result = [document.getElementById('statusCursorPos').textContent,
      !document.getElementById('statusSelectionCount').classList.contains('hidden')];
    toggleSplitView(false);
    return result;
  });
  assert.deepEqual(reversedSelection, ['Lín 1, Col 2', true], 'La posición sigue el extremo activo en una selección hacia atrás');

  const formats = await run(() => {
    const editor = document.getElementById('liveSheetEditor');
    function selectWord() {
      editor.innerHTML = '<div>Una palabra entera</div>';
      editor.focus();
      const word = editor.firstChild.firstChild;
      getSelection().setBaseAndExtent(word, 4, word, 11);
      saveCurrentSelection();
    }
    const checks = [];
    for (const type of ['bold', 'italic', 'strike', 'highlight']) {
      selectWord();
      const button = [...document.querySelectorAll('button[onmousedown]')].find(el =>
        el.getAttribute('onmousedown').includes("applyDirectFormat('" + type + "')")
      );
      button.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
      const marked = [...editor.querySelectorAll('*')].find(el => el.textContent === 'palabra');
      checks.push(Boolean(marked) && editor.textContent === 'Una palabra entera');
    }
    for (const size of ['grande', 'mediano', 'chico']) {
      selectWord();
      applyDirectSizeFormat(size);
      checks.push(editor.firstElementChild.classList.contains('txt-' + size)
        && editor.textContent === 'Una palabra entera');
    }
    return checks;
  });
  assert.deepEqual(formats, Array(7).fill(true), 'Formato directo sin modificar las palabras');
  // Include the interval in which version 1.2.1 scheduled an external font request.
  await run(() => new Promise(resolve => setTimeout(resolve, 350)));
  assert.deepEqual(external, [], 'La interfaz debe terminar de cargar usando solo recursos locales');

  const inlineAndSplitDropdown = await run(async () => {
    await processOpenedFileContent('enlace.txt', 'Original', 'C:\\QA\\enlace.txt');
    const ed = getActiveEditor();
    ed.textContent = 'Modificado';
    ed.dispatchEvent(new Event('input', { bubbles: true }));
    refreshFileIndicators();
    const tabId = getActiveTab().id;
    startInlineTabRename(tabId);
    const input = document.querySelector(`#tabsStrip [data-tab-id="${tabId}"] .inline-tab-rename-input`);
    const dotKeptDuringEdit = Boolean(document.querySelector(`#tabsStrip [data-tab-id="${tabId}"] .file-change-dot`));
    input.value = 'renombrado';
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    const renamedTitle = appState.tabs.find(t => t.id === tabId).title;
    const dotKeptAfterRename = Boolean(document.querySelector(`#tabsStrip [data-tab-id="${tabId}"] .file-change-dot`));

    createNewTab();
    insertCodeWidgetWithLang('javascript');
    const sharedId = getActiveTab().id;
    toggleSplitView(true);
    selectSplitTab(sharedId);
    const leftMenuCountBefore = document.getElementById('liveSheetEditor').querySelectorAll('.widget-dropdown-menu:not(.hidden)').length;
    const rightBtn = document.getElementById('splitSheetEditor').querySelector('.code-widget .widget-dropdown-btn');
    rightBtn.click();
    const rightMenuOpen = !document.getElementById('splitSheetEditor').querySelector('.code-widget .widget-dropdown-menu').classList.contains('hidden');
    const leftStillClosed = document.getElementById('liveSheetEditor').querySelectorAll('.widget-dropdown-menu:not(.hidden)').length === leftMenuCountBefore;
    const pyOpt = [...document.getElementById('splitSheetEditor').querySelectorAll('.code-widget .widget-dropdown-menu button')].find(b => b.textContent.includes('Python'));
    pyOpt.click();
    const rightLang = parseCodeWidgetState(document.getElementById('splitSheetEditor').querySelector('.code-widget')).lang;
    toggleSplitView(false);
    return { dotKeptDuringEdit, renamedTitle, dotKeptAfterRename, rightMenuOpen, leftStillClosed, rightLang };
  });
  assert.deepEqual(inlineAndSplitDropdown, {
    dotKeptDuringEdit: true, renamedTitle: 'renombrado.txt', dotKeptAfterRename: true,
    rightMenuOpen: true, leftStillClosed: true, rightLang: 'python'
  });

  // #11: Ctrl+U underline works inside splitSheetEditor.
  await run(() => {
    createNewTab();
    const splitEd = document.getElementById('splitSheetEditor');
    toggleSplitView(true);
    splitEd.innerHTML = '<div>subrayar</div>';
    splitEd.focus();
    const txt = splitEd.firstChild.firstChild;
    getSelection().setBaseAndExtent(txt, 0, txt, 8);
  });
  await key('U', ['control']);
  const splitUnderlineOk = await run(() => {
    const hasU = Boolean(document.getElementById('splitSheetEditor').querySelector('u'));
    toggleSplitView(false);
    return hasU;
  });
  assert.equal(splitUnderlineOk, true);

  // #19: Gutter aligns with wrapped/heading lines and expands for >=100 lines.
  const gutterMetrics = await run(() => {
    const prevWrap = appState.wordWrap;
    appState.wordWrap = true;
    appState.showLineNumbers = true;
    applyVisualPreferences();
    createNewTab();
    const ed = getActiveEditor();
    ed.innerHTML = '<div style="width:120px;line-height:24px;">uno dos tres cuatro cinco seis siete ocho nueve diez</div><div>Final</div>';
    ed.style.fontSize = '17px';
    updateLineNumbersGutter();
    const items = [...document.querySelectorAll('#lineNumbersGutter .gutter-num-item')];
    const line1Top = parseFloat(items[0]?.style.top || '0');
    const line2Top = parseFloat(items[1]?.style.top || '0');
    const wrappedGapOk = items.length === 2 && (line2Top - line1Top) > 40;

    ed.innerHTML = Array.from({ length: 105 }, (_, idx) => `<div>L${idx + 1}</div>`).join('');
    updateLineNumbersGutter();
    const width105 = document.getElementById('lineNumbersGutter').getBoundingClientRect().width;
    appState.showLineNumbers = false;
    appState.wordWrap = prevWrap;
    applyVisualPreferences();
    return { wrappedGapOk, width105 };
  });
  assert.equal(gutterMetrics.wrappedGapOk, true);
  assert.ok(gutterMetrics.width105 >= 38, 'Gutter must auto-widen for >=100 lines');

  // #28 & #29: Full English translation across menus, modals, trash headers, split pane, and math widgets.
  const i18nEnRes = await run(() => {
    createNewTab();
    insertMathWidgetInSheet('x^2', 'math');
    const sharedId = getActiveTab().id;
    toggleSplitView(true);
    selectSplitTab(sharedId);
    setLanguage('en');
    const findHlText = document.getElementById('menuFindHighlight').textContent;
    const shortcutsText = document.getElementById('shortcutsGuideModal').textContent;
    const trashHeadText = document.querySelector('#trashModal table thead')?.textContent || '';
    const splitPlaceholder = document.getElementById('splitSheetEditor').getAttribute('data-placeholder');
    const leftMathEn = document.getElementById('liveSheetEditor').querySelector('.math-widget button[onmousedown*="toggleMathPreviewOnly"]')?.textContent.trim();
    const rightMathEn = document.getElementById('splitSheetEditor').querySelector('.math-widget button[onmousedown*="toggleMathPreviewOnly"]')?.textContent.trim();
    setLanguage('es');
    toggleSplitView(false);
    return {
      findHlTranslated: !findHlText.includes('Resaltar palabra') && findHlText.includes('Highlight match'),
      shortcutsTranslated: !shortcutsText.includes('Pestañas y archivos') && shortcutsText.includes('Tabs & files'),
      trashTranslated: trashHeadText.includes('Name') && trashHeadText.includes('Date deleted'),
      splitPlaceholder,
      leftMathEn,
      rightMathEn
    };
  });
  assert.deepEqual(i18nEnRes, {
    findHlTranslated: true,
    shortcutsTranslated: true,
    trashTranslated: true,
    splitPlaceholder: 'Write your notes here...',
    leftMathEn: 'Preview',
    rightMathEn: 'Preview'
  });

  // #26: Alt+= and Alt+- adjust zoomPercent cleanly.
  await run(() => resetZoom());
  const zoomStart = await run(() => appState.zoomPercent);
  await key('=', ['alt']);
  const zoomPlus = await run(() => appState.zoomPercent);
  await key('-', ['alt']);
  const zoomBack = await run(() => appState.zoomPercent);
  assert.deepEqual([zoomStart, zoomPlus, zoomBack], [100, 110, 100]);

  // #27: Alt menu mnemonics match visible labels in both ES and EN without colliding with Alt+O.
  await key('A', ['alt']);
  assert.equal(await run(() => !document.getElementById('menuArchivo').classList.contains('hidden')), true);
  await key('F', ['alt']);
  assert.equal(await run(() => !document.getElementById('menuFormato').classList.contains('hidden')), true);
  await run(() => { closeAllMenus(); setLanguage('en'); });
  assert.equal(await run(() => document.querySelector('button[onclick="toggleMenu(\'menuFormato\')"]').innerHTML), 'Fo<u>r</u>mat');
  await key('R', ['alt']);
  assert.equal(await run(() => !document.getElementById('menuFormato').classList.contains('hidden')), true);
  await key('F', ['alt']);
  assert.equal(await run(() => !document.getElementById('menuArchivo').classList.contains('hidden')), true);
  await run(() => { closeAllMenus(); setLanguage('es'); });

  // REQ-02: Contador preciso de línea, columna y total de líneas
  // 1. Enter una y dos veces tras 'hola'
  await run(() => {
    createNewTab();
    const ed = getActiveEditor();
    ed.focus();
    const d = ed.firstElementChild;
    d.textContent = 'hola';
    getSelection().collapse(d.firstChild, 4);
    handleLiveSheetInput(true);
  });
  await run(() => document.execCommand('insertParagraph'));
  assert.deepEqual(await run(() => {
    updateCursorMetrics();
    return [document.getElementById('statusCursorPos').textContent, document.getElementById('statusWordCharCount').textContent.split(' | ')[0]];
  }), ['Lín 2, Col 1', '2 lín']);
  await run(() => document.execCommand('insertParagraph'));
  assert.deepEqual(await run(() => {
    updateCursorMetrics();
    return [document.getElementById('statusCursorPos').textContent, document.getElementById('statusWordCharCount').textContent.split(' | ')[0]];
  }), ['Lín 3, Col 1', '3 lín']);

  // 2. Shift+Enter (\n\n), <br> inline, <br> suelto y texto multilínea
  const breakCases = await run(() => {
    createNewTab();
    const ed = getActiveEditor();
    const snap = () => {
      updateCursorMetrics();
      return [document.getElementById('statusCursorPos').textContent, document.getElementById('statusWordCharCount').textContent.split(' | ')[0]];
    };
    const out = {};

    ed.innerHTML = '<div>uno\n\n</div>';
    ed.focus();
    getSelection().collapse(ed.firstChild.firstChild, 4);
    out.shiftEnterEnd = snap();

    ed.innerHTML = '<div>uno<br>dos</div>';
    getSelection().collapse(ed.firstChild.childNodes[0], 3);
    const b1 = snap();
    getSelection().collapse(ed.firstChild, 2);
    const b2 = snap();
    getSelection().collapse(ed.firstChild.childNodes[2], 0);
    const b3 = snap();
    getSelection().collapse(ed.firstChild.childNodes[2], 3);
    const b4 = snap();
    out.inlineBr = [b1, b2, b3, b4];

    ed.innerHTML = '<div>uno<br><br></div>';
    getSelection().collapse(ed.firstChild, 2);
    out.doubleTrailingBr = snap();

    ed.innerHTML = 'uno<br>dos';
    getSelection().collapse(ed.childNodes[2], 0);
    out.bareBr = snap();

    ed.innerHTML = '<div>uno\ndos\ntres</div>';
    const tn = ed.firstChild.firstChild;
    out.multilineText = [0, 3, 4, 7, 8, 12].map(off => {
      getSelection().collapse(tn, off);
      return snap();
    });
    return out;
  });
  assert.deepEqual(breakCases.shiftEnterEnd, ['Lín 2, Col 1', '2 lín']);
  assert.deepEqual(breakCases.inlineBr, [
    ['Lín 1, Col 4', '2 lín'],
    ['Lín 2, Col 1', '2 lín'],
    ['Lín 2, Col 1', '2 lín'],
    ['Lín 2, Col 4', '2 lín']
  ]);
  assert.deepEqual(breakCases.doubleTrailingBr, ['Lín 2, Col 1', '2 lín']);
  assert.deepEqual(breakCases.bareBr, ['Lín 2, Col 1', '2 lín']);
  assert.deepEqual(breakCases.multilineText, [
    ['Lín 1, Col 1', '3 lín'],
    ['Lín 1, Col 4', '3 lín'],
    ['Lín 2, Col 1', '3 lín'],
    ['Lín 2, Col 4', '3 lín'],
    ['Lín 3, Col 1', '3 lín'],
    ['Lín 3, Col 5', '3 lín']
  ]);

  // 3. Saltos estructurales entre bloques, listas indentadas y listas anidadas
  const listCases = await run(() => {
    createNewTab();
    const ed = getActiveEditor();
    const snap = () => {
      updateCursorMetrics();
      return [document.getElementById('statusCursorPos').textContent, document.getElementById('statusWordCharCount').textContent.split(' | ')[0]];
    };
    ed.innerHTML = '<div>uno</div>\n<div>dos</div>\n<div>tres</div>';
    const interDiv = [0, 1, 2].map(idx => {
      getSelection().collapse(ed.children[idx].firstChild, 2);
      return snap();
    });
    ed.innerHTML = '<ol>\n  <li>a</li>\n  <li>b</li>\n</ol>';
    const indentedOl = Array.from(ed.querySelectorAll('li')).map(li => {
      getSelection().collapse(li.firstChild, 1);
      return snap();
    });
    ed.innerHTML = '<ul><li>uno<ul><li>sub1</li><li>sub2</li></ul></li><li>dos</li></ul>';
    const nestedUl = Array.from(ed.querySelectorAll('li')).map(li => {
      getSelection().collapse(li.firstChild, 0);
      return snap();
    });
    return { interDiv, indentedOl, nestedUl };
  });
  assert.deepEqual(listCases.interDiv, [
    ['Lín 1, Col 3', '3 lín'],
    ['Lín 2, Col 3', '3 lín'],
    ['Lín 3, Col 3', '3 lín']
  ]);
  assert.deepEqual(listCases.indentedOl, [
    ['Lín 1, Col 2', '2 lín'],
    ['Lín 2, Col 2', '2 lín']
  ]);
  assert.deepEqual(listCases.nestedUl, [
    ['Lín 1, Col 1', '4 lín'],
    ['Lín 2, Col 1', '4 lín'],
    ['Lín 3, Col 1', '4 lín'],
    ['Lín 4, Col 1', '4 lín']
  ]);

  // 4. Espacio de ancho cero (\u200B) y emoji (par sustituto UTF-16)
  const unicodeCases = await run(() => {
    createNewTab();
    const ed = getActiveEditor();
    ed.innerHTML = '<div>\u200Bhola</div>';
    getSelection().collapse(ed.firstChild.firstChild, 5);
    updateCursorMetrics();
    const zws = document.getElementById('statusCursorPos').textContent;
    ed.innerHTML = '<div>a😀b</div>';
    getSelection().collapse(ed.firstChild.firstChild, 3);
    updateCursorMetrics();
    const afterEmoji = document.getElementById('statusCursorPos').textContent;
    getSelection().collapse(ed.firstChild.firstChild, 4);
    updateCursorMetrics();
    const afterB = document.getElementById('statusCursorPos').textContent;
    return { zws, afterEmoji, afterB };
  });
  assert.deepEqual(unicodeCases, { zws: 'Lín 1, Col 5', afterEmoji: 'Lín 1, Col 3', afterB: 'Lín 1, Col 4' });

  // 5. Code widget y Math widget (múltiples líneas, selección hacia atrás y flechas)
  const codeMathCases = await run(() => {
    createNewTab();
    const ed = getActiveEditor();
    ed.innerHTML = '<div>encabezado</div>';
    getSelection().collapse(ed.firstChild.firstChild, 10);
    saveCurrentSelection();
    insertCodeWidgetWithLang('javascript');
    const cTa = ed.querySelector('.code-widget textarea.code-input-layer');
    cTa.value = 'const a = 1;\nconst b = 2;';
    cTa.dispatchEvent(new Event('input', { bubbles: true }));
    cTa.focus();
    cTa.setSelectionRange(25, 25);
    updateCursorMetrics();
    const codeEnd = [document.getElementById('statusCursorPos').textContent, document.getElementById('statusWordCharCount').textContent.split(' | ')[0]];
    cTa.setSelectionRange(13, 18, 'backward');
    updateCursorMetrics();
    const codeBackSel = [document.getElementById('statusCursorPos').textContent, document.getElementById('statusSelectionCount').textContent];

    createNewTab();
    const ed2 = getActiveEditor();
    ed2.innerHTML = '<div>encabezado</div>';
    getSelection().collapse(ed2.firstChild.firstChild, 10);
    saveCurrentSelection();
    insertMathWidgetInSheet('a + b\nc + d', 'math');
    const mTa = ed2.querySelector('.math-widget textarea.math-input-layer');
    mTa.focus();
    mTa.setSelectionRange(9, 9);
    updateCursorMetrics();
    const mathPos = [document.getElementById('statusCursorPos').textContent, document.getElementById('statusWordCharCount').textContent.split(' | ')[0]];
    return { codeEnd, codeBackSel, mathPos };
  });
  assert.deepEqual(codeMathCases.codeEnd, ['Lín 3, Col 13', '4 lín']);
  assert.deepEqual(codeMathCases.codeBackSel, ['Lín 3, Col 1', '(5 seleccionados)']);
  assert.deepEqual(codeMathCases.mathPos, ['Lín 3, Col 4', '4 lín']);

  // 6. Table widget (encabezado, fila, celda multilínea, línea posterior) y Diagram widget
  const tableDiagCases = await run(() => {
    createNewTab();
    const ed = getActiveEditor();
    ed.innerHTML = '<div>arriba</div>';
    getSelection().collapse(ed.firstChild.firstChild, 6);
    saveCurrentSelection();
    insertTableInSheet();
    const tw = ed.querySelector('.table-widget');
    const th = tw.querySelector('thead th[contenteditable]');
    const td = tw.querySelector('tbody tr td[contenteditable]');
    th.textContent = 'Col';
    td.innerHTML = 'uno<div>dos</div>';
    saveTableStateFromDOM(tw);
    const afterTable = tw.nextElementSibling || ed.appendChild(document.createElement('div'));
    if (!afterTable.textContent) afterTable.textContent = 'fin';

    getSelection().collapse(th.firstChild, 2);
    updateCursorMetrics();
    const thPos = [document.getElementById('statusCursorPos').textContent, document.getElementById('statusWordCharCount').textContent.split(' | ')[0]];

    getSelection().collapse(td.querySelector('div').firstChild, 3);
    updateCursorMetrics();
    const tdLine2 = document.getElementById('statusCursorPos').textContent;

    getSelection().collapse(afterTable.firstChild, 0);
    updateCursorMetrics();
    const afterTablePos = document.getElementById('statusCursorPos').textContent;

    createNewTab();
    const ed2 = getActiveEditor();
    ed2.innerHTML = '<div>titulo</div>';
    getSelection().collapse(ed2.firstChild.firstChild, 6);
    saveCurrentSelection();
    insertDiagramInSheet();
    const dw = ed2.querySelector('.diagram-widget');
    const diagId = dw.dataset.diagramId;
    addShapeToDiagram(diagId, 'rect');
    const shapeEl = dw.querySelector('.diagram-shape-text');
    shapeEl.innerHTML = 'caja\ndos';
    const afterDiag = dw.nextElementSibling || ed2.appendChild(document.createElement('div'));
    if (!afterDiag.textContent) afterDiag.textContent = 'pie';
    getSelection().collapse(shapeEl.firstChild, 6);
    updateCursorMetrics();
    const diagLine2 = [document.getElementById('statusCursorPos').textContent, document.getElementById('statusWordCharCount').textContent.split(' | ')[0]];
    getSelection().collapse(afterDiag.firstChild, 0);
    updateCursorMetrics();
    const afterDiagPos = document.getElementById('statusCursorPos').textContent;
    return { thPos, tdLine2, afterTablePos, diagLine2, afterDiagPos };
  });
  assert.deepEqual(tableDiagCases.thPos[0], 'Lín 2, Col 3');
  assert.equal(tableDiagCases.tdLine2, 'Lín 4, Col 4');
  assert.equal(tableDiagCases.afterTablePos, 'Lín ' + (Number(tableDiagCases.thPos[1].split(' ')[0])) + ', Col 1');
  assert.deepEqual(tableDiagCases.diagLine2, ['Lín 3, Col 2', '4 lín']);
  assert.equal(tableDiagCases.afterDiagPos, 'Lín 4, Col 1');

  // 7. Vista dividida, idioma inglés y fallback savedRange con foco en #tokenCalcProfile
  const extraCases = await run(() => {
    try {
      createNewTab();
      const left = getActiveEditor();
      left.innerHTML = '<div>izq1</div><div>izq2</div><div>izq3</div>';
      handleLiveSheetInput(true);
      const rightTabId = (() => {
        createNewTab();
        const ed = getActiveEditor();
        ed.innerHTML = '<div>der1</div>';
        handleLiveSheetInput(true);
        return getActiveTab().id;
      })();
      switchTab(appState.tabs.find(t => t.html.includes('izq1')).id);
      toggleSplitView(true);
      selectSplitTab(rightTabId);
      const right = document.getElementById('splitSheetEditor');
      right.focus();
      getSelection().collapse(right.firstChild.firstChild, 3);
      selectEditingPane(true);
      updateCursorMetrics();
      const rightSnap = [document.getElementById('statusCursorPos').textContent, document.getElementById('statusWordCharCount').textContent.split(' | ')[0]];

      selectEditingPane(false);
      getSelection().collapse(left.children[1].firstChild, 4);
      saveCurrentSelection();
      document.getElementById('tokenCalcProfile').focus();
      updateCursorMetrics();
      const fallbackSnap = document.getElementById('statusCursorPos').textContent;

      setLanguage('en');
      updateCursorMetrics();
      const enSnap = [document.getElementById('statusCursorPos').textContent, document.getElementById('statusWordCharCount').textContent.split(' | ')[0]];
      return { rightSnap, fallbackSnap, enSnap };
    } finally {
      toggleSplitView(false);
      selectEditingPane(false);
      setLanguage('es');
    }
  });
  assert.deepEqual(extraCases, {
    rightSnap: ['Lín 1, Col 4', '1 lín'],
    fallbackSnap: 'Lín 2, Col 5',
    enSnap: ['Ln 2, Col 5', '3 ln']
  });
};
