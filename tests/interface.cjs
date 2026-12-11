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
};
