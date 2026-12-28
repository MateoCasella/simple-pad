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

  // REQ-10: Lateral line-number gutter and menu toggle are completely removed.
  const noGutterRes = await run(() => {
    const domRemoved =
      document.getElementById('lineNumbersGutter') === null &&
      document.querySelectorAll('.gutter-num-item').length === 0 &&
      document.getElementById('menuCheckLines') === null;
    const globalsRemoved =
      typeof window.toggleLineNumbers === 'undefined' &&
      typeof window.updateLineNumbersGutter === 'undefined' &&
      typeof window.scheduleLineNumbersUpdate === 'undefined' &&
      typeof window.syncGutterScroll === 'undefined' &&
      Object.hasOwn(appState, 'showLineNumbers') === false;

    const prevLang = appState.lang;
    setLanguage('es');
    const menuVerEs = document.getElementById('menuVer').textContent;
    setLanguage('en');
    const menuVerEn = document.getElementById('menuVer').textContent;
    setLanguage(prevLang || 'es');
    const menuClean =
      !menuVerEs.includes('Numeración de líneas') &&
      !menuVerEs.includes('Line numbers') &&
      !menuVerEn.includes('Numeración de líneas') &&
      !menuVerEn.includes('Line numbers');

    const wrapper = document.getElementById('sheetScrollWrapper');
    const mainEl = document.querySelector('main');
    const noOnScrollAttr = wrapper.getAttribute('onscroll') === null;
    const flushLeft = Math.abs(wrapper.getBoundingClientRect().left - mainEl.getBoundingClientRect().left) <= 2;

    const prevSnap = getSessionSnapshot();
    const prevWrap = appState.wordWrap;
    createNewTab();
    const ed = getActiveEditor();
    ed.innerHTML = '<div>Primera línea</div><div>Segunda línea</div>';
    handleLiveSheetInput(true);
    const statusText = document.getElementById('statusCursorPos').textContent;
    undoEdit();
    redoEdit();
    changeZoom(10);
    resetZoom();
    toggleWordWrap();
    toggleWordWrap();
    const legacyLoaded = applySessionSnapshot({ ...prevSnap, showLineNumbers: true });
    renderAll();
    const snapAfterLegacy = getSessionSnapshot();
    appState.wordWrap = prevWrap;
    applyVisualPreferences();

    return {
      domRemoved,
      globalsRemoved,
      menuClean,
      noOnScrollAttr,
      flushLeft,
      hasStatusLineCol: Boolean(statusText && statusText.trim().length > 0),
      legacyLoaded,
      snapshotClean: Object.hasOwn(snapAfterLegacy, 'showLineNumbers') === false &&
        Object.hasOwn(appState, 'showLineNumbers') === false
    };
  });
  assert.deepEqual(noGutterRes, {
    domRemoved: true,
    globalsRemoved: true,
    menuClean: true,
    noOnScrollAttr: true,
    flushLeft: true,
    hasStatusLineCol: true,
    legacyLoaded: true,
    snapshotClean: true
  });

  // REQ-12 + REQ-13: Windows 98 theme is completely removed and menus are unified in Modern style.
  const modernMenusRes = await run(() => {
    const noWin98Link = document.querySelector('link[href*="win98"]') === null;
    const noThemeToggleEls = document.querySelectorAll('.win98-only, .modern-only, #checkStyleModern, #checkStyleWin98').length === 0;
    const themeClassesOk = document.documentElement.classList.contains('theme-modern') &&
      !document.documentElement.classList.contains('theme-win98');
    const globalsClean = typeof window.setUiStyle === 'undefined' && Object.hasOwn(appState, 'uiStyle') === false;

    const prevLang = appState.lang;
    setLanguage('es');
    const fmtEs = document.getElementById('menuFormato').textContent;
    setLanguage('en');
    const fmtEn = document.getElementById('menuFormato').textContent;
    setLanguage(prevLang || 'es');
    const fmtClean =
      !fmtEs.includes('Windows 98') && !fmtEs.includes('Clásico') && !fmtEs.includes('Estilo visual') &&
      !fmtEn.includes('Windows 98') && !fmtEn.includes('Classic') && !fmtEn.includes('Visual style');

    closeAllMenus();
    const archivoTrigger = document.querySelector('button[onclick="toggleMenu(\'menuArchivo\')"]');
    const edicionTrigger = document.querySelector('button[onclick="toggleMenu(\'menuEdicion\')"]');
    toggleMenu('menuArchivo');
    const archivoOpened = archivoTrigger.classList.contains('is-open') &&
      archivoTrigger.getAttribute('aria-expanded') === 'true' &&
      !document.getElementById('menuArchivo').classList.contains('hidden');
    edicionTrigger.dispatchEvent(new MouseEvent('mouseenter', { bubbles: false }));
    const hoverSwitched = edicionTrigger.classList.contains('is-open') &&
      !document.getElementById('menuEdicion').classList.contains('hidden') &&
      document.getElementById('menuArchivo').classList.contains('hidden') &&
      !archivoTrigger.classList.contains('is-open');
    closeAllMenus();
    const closedCleared = !edicionTrigger.classList.contains('is-open') &&
      edicionTrigger.getAttribute('aria-expanded') === 'false';

    const menuIds = ['menuTextFormats', 'menuInsertWidgets', 'tabContextMenu', 'diagramContextMenu', 'browserSpellingMenu'];
    const stylesConsistent = menuIds.every(id => {
      const el = document.getElementById(id);
      if (!el) return false;
      const cs = getComputedStyle(el);
      return cs.fontFamily.toLowerCase().includes('saira') && cs.borderRadius === '4px';
    });

    return { noWin98Link, noThemeToggleEls, themeClassesOk, globalsClean, fmtClean, archivoOpened, hoverSwitched, closedCleared, stylesConsistent };
  });
  assert.deepEqual(modernMenusRes, {
    noWin98Link: true,
    noThemeToggleEls: true,
    themeClassesOk: true,
    globalsClean: true,
    fmtClean: true,
    archivoOpened: true,
    hoverSwitched: true,
    closedCleared: true,
    stylesConsistent: true
  });

  // REQ-11: Loading splash screen works in both Web and Electron with zero pointer blocking.
  const splashRes = await run(async (expectedVersion) => {
    const splash = document.getElementById('appLoadingSplash');
    const bar = document.getElementById('appLoadingBar');
    const status = document.getElementById('appLoadingStatus');
    const platform = document.getElementById('appLoadingPlatform');
    const ver = document.getElementById('appLoadingVersion');
    if (!splash || !bar || !status || !platform || !ver) {
      return { elementsPresent: false };
    }
    const deadline = Date.now() + 1500;
    while (!splash.hidden && Date.now() < deadline) {
      await new Promise(r => setTimeout(r, 25));
    }
    const autoDismissed = splash.hidden === true &&
      splash.dataset.state === 'hidden' &&
      splash.dataset.booted === 'true' &&
      getComputedStyle(splash).display === 'none';
    const pointerNoneInitially = getComputedStyle(splash).pointerEvents === 'none';
    const versionMatches = ver.textContent === 'v' + expectedVersion;

    const prevDark = appState.darkMode;
    const prevLang = appState.lang;
    setLanguage('es');
    appState.darkMode = false;
    applyTheme();
    showLoadingSplash({ progress: 42 });
    const lightVisible = splash.hidden === false &&
      splash.dataset.state === 'loading' &&
      getComputedStyle(splash).pointerEvents === 'none' &&
      getComputedStyle(splash).backgroundColor === 'rgb(244, 244, 245)' &&
      status.textContent.includes('Preparando');

    setLanguage('en');
    appState.darkMode = true;
    applyTheme();
    showLoadingSplash({ progress: 72 });
    const darkEnVisible = splash.hidden === false &&
      splash.dataset.state === 'loading' &&
      getComputedStyle(splash).backgroundColor === 'rgb(17, 17, 20)' &&
      status.textContent.includes('Preparing') &&
      bar.style.width === '72%';

    dismissLoadingSplash({ immediate: true });
    const immediateHidden = splash.hidden === true && splash.dataset.state === 'hidden';
    appState.darkMode = prevDark;
    applyTheme();
    setLanguage(prevLang || 'es');

    return {
      elementsPresent: true,
      autoDismissed,
      pointerNoneInitially,
      versionMatches,
      lightVisible,
      darkEnVisible,
      immediateHidden
    };
  }, version);
  assert.deepEqual(splashRes, {
    elementsPresent: true,
    autoDismissed: true,
    pointerNoneInitially: true,
    versionMatches: true,
    lightVisible: true,
    darkEnVisible: true,
    immediateHidden: true
  });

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

  // 8. Controles de ventana de escritorio (REQ-06 / REQ-07)
  const ctrlState = await run(() => {
    try {
      const btn = document.getElementById('desktopMaximizeBtn');
      const minBtn = document.querySelector('.win-ctrl-min');
      const closeBtn = document.querySelector('.win-ctrl-close');
      setLanguage('es');
      syncDesktopWindowControls(false);
      const esRestored = [btn.title, btn.getAttribute('aria-label'), btn.dataset.maximized, Boolean(btn.querySelector('rect')), Boolean(btn.querySelector('path')), minBtn.title, closeBtn.title];
      syncDesktopWindowControls(true);
      const esMaximized = [btn.title, btn.getAttribute('aria-label'), btn.dataset.maximized, Boolean(btn.querySelector('rect')), Boolean(btn.querySelector('path'))];
      setLanguage('en');
      const enMaximized = [btn.title, btn.getAttribute('aria-label'), btn.dataset.maximized, minBtn.title, closeBtn.title];
      syncDesktopWindowControls(false);
      const enRestored = [btn.title, btn.getAttribute('aria-label'), btn.dataset.maximized];
      return { esRestored, esMaximized, enMaximized, enRestored };
    } finally {
      setLanguage('es');
      syncDesktopWindowControls(false);
    }
  });
  assert.deepEqual(ctrlState, {
    esRestored: ['Maximizar', 'Maximize', 'false', true, false, 'Minimizar', 'Cerrar'],
    esMaximized: ['Restaurar', 'Restore', 'true', true, true],
    enMaximized: ['Restore', 'Restore', 'true', 'Minimize', 'Close'],
    enRestored: ['Maximize', 'Maximize', 'false']
  });

  // UX/UI & Motion — Fase 1: tokens, directional transform-origin, placement & instant close safety
  const fase1Motion = await run(() => {
    const motionLink = Boolean(document.querySelector('link[href="src/styles/motion.css"]'));
    const rootStyle = getComputedStyle(document.documentElement);
    const tokenNames = ['--sp-ease-out', '--sp-ease-in-out', '--sp-spring-snappy', '--sp-dur-micro', '--sp-dur-fast', '--sp-dur-normal', '--sp-dur-panel'];
    const tokensOk = tokenNames.every(name => Boolean(rootStyle.getPropertyValue(name).trim()));

    const archivo = document.getElementById('menuArchivo');
    const textFmt = document.getElementById('menuTextFormats');
    toggleMenu('menuArchivo');
    const leftOrigin = getComputedStyle(archivo).transformOrigin;
    toggleMenu('menuTextFormats');
    const rightOriginX = parseFloat(getComputedStyle(textFmt).transformOrigin.split(' ')[0]);
    closeAllMenus();
    const originsOk = leftOrigin === '0px 0px' && rightOriginX > 100;

    createNewTab();
    const ed = getActiveEditor();
    ed.innerHTML = '<div>/</div>';
    const rTop = document.createRange();
    rTop.setStart(ed.firstElementChild.firstChild, 1);
    rTop.collapse(true);
    renderCommandPalettePopup(rTop);
    const pop = document.getElementById('commandPalettePopup');
    const belowPlacement = pop.dataset.placement;

    const bottom = document.createElement('div');
    bottom.style.cssText = 'position:fixed;bottom:4px;right:4px;width:4px;height:18px;';
    bottom.innerHTML = '<br>';
    ed.appendChild(bottom);
    const rBot = document.createRange();
    rBot.setStart(bottom, 0);
    rBot.collapse(true);
    renderCommandPalettePopup(rBot);
    const abovePlacement = pop.dataset.placement;
    const aboveOrigin = getComputedStyle(pop).transformOrigin;
    closeCommandPalette();
    bottom.remove();

    const aboutDlg = document.getElementById('aboutDialog');
    aboutDlg.showModal();
    aboutDlg.close();
    const aboutClosedSafe = !aboutDlg.open && getComputedStyle(aboutDlg).pointerEvents === 'none';

    openShortcutsGuideModal();
    closeShortcutsGuideModal();
    const shortcutsInstantHide = getComputedStyle(document.getElementById('shortcutsGuideModal')).display === 'none';

    const spellMenuClosedSafe = getComputedStyle(document.getElementById('browserSpellingMenu')).pointerEvents === 'none';
    const menuRadiusOk = getComputedStyle(textFmt).borderRadius === '4px';

    return {
      motionLink,
      tokensOk,
      originsOk,
      placementOk: belowPlacement === 'below' && abovePlacement === 'above' && aboveOrigin.startsWith('0px '),
      aboutClosedSafe,
      shortcutsInstantHide,
      spellMenuClosedSafe,
      menuRadiusOk
    };
  });
  assert.deepEqual(fase1Motion, {
    motionLink: true,
    tokensOk: true,
    originsOk: true,
    placementOk: true,
    aboutClosedSafe: true,
    shortcutsInstantHide: true,
    spellMenuClosedSafe: true,
    menuRadiusOk: true
  }, 'Fase 1 motion tokens, origins, placement and close safety');
  assert.deepEqual(external, [], 'Sin recursos externos tras cargar motion.css');

  // UX/UI & Motion — Fase 2: WAAPI FLIP tabs/lists, Split View swap, scoped theme transition & reduced-motion
  const fase2Motion = await run(() => {
    const prevTabs = appState.tabs;
    const prevActive = appState.activeTabId;
    const prevTrash = appState.trash;
    const prevDict = Array.isArray(appState.personalDictionary) ? [...appState.personalDictionary] : [];
    const prevDark = appState.darkMode;
    const prevSplit = appState.splitView;
    const prevSplitId = appState.splitTabId;
    const spellingDlg = document.getElementById('spellingSettings');
    const searchInput = document.getElementById('globalSearchInput');
    const prevSearchVal = searchInput ? searchInput.value : '';
    const hasScript = Boolean(document.querySelector('script[src="src/js/motion.js"]'));
    const hasApi = Boolean(window.spMotion && typeof window.spMotion.captureTabsSnapshot === 'function');
    if (!hasApi) return { hasScript, hasApi };

    try {
      window.spMotion.setReducedMotionOverride(false);

      // 1. Active tab sliding indicator + synchronous switchTab + tab close FLIP
      appState.tabs = [
        { id: 'fm-1', title: 'uno.md', html: '<div>alpha buscable</div>' },
        { id: 'fm-2', title: 'dos.md', html: '<div>beta</div>' },
        { id: 'fm-3', title: 'tres.md', html: '<div>gamma buscable</div>' }
      ];
      appState.activeTabId = 'fm-1';
      appState.trash = [];
      renderAll();

      const pureTabChildren = document.querySelectorAll('#tabsStrip > div').length === 3;
      const singleActiveBar = document.querySelectorAll('#tabsStrip .sp-tab-active-bar').length === 1;

      switchTab('fm-3');
      const activeSync = appState.activeTabId === 'fm-3';
      const activeBar = document.querySelector('#tabsStrip [data-tab-id="fm-3"] .sp-tab-active-bar');
      const barAnimCount = activeBar ? activeBar.getAnimations().length : 0;

      closeTabById('fm-2');
      const closeSync = appState.tabs.length === 2;
      const shiftedTab = document.querySelector('#tabsStrip [data-tab-id="fm-3"]');
      const shiftedTabAnims = shiftedTab ? shiftedTab.getAnimations().length : 0;

      // 2. Trash list vertical FLIP on delete
      appState.trash = [
        { id: 'tr-1', tabId: 'old-1', title: 'primero.md', html: '<div>1</div>', deletedAt: Date.now() },
        { id: 'tr-2', tabId: 'old-2', title: 'segundo.md', html: '<div>2</div>', deletedAt: Date.now() }
      ];
      openTrashModal();
      deletePermanentlyFromTrash('tr-1');
      const remainingRow = document.querySelector('#trashListContainer tr[data-trash-id="tr-2"]');
      const trashFlipAnims = remainingRow ? remainingRow.getAnimations().length : 0;
      closeTrashModal();

      // 3. Spelling dictionary FLIP on remove
      appState.personalDictionary = ['platense', 'mateo'];
      renderSpellingSettings();
      if (!spellingDlg.open) spellingDlg.showModal();
      renderSpellingSettings();
      const firstDictRemove = document.querySelector('#personalWordList li[data-word="platense"] button');
      if (firstDictRemove) firstDictRemove.click();
      const shiftedWord = document.querySelector('#personalWordList li[data-word="mateo"]');
      const dictFlipAnims = shiftedWord ? shiftedWord.getAnimations().length : 0;
      if (spellingDlg.open) spellingDlg.close();

      // 4. Global search grouped FLIP reveal
      openGlobalSearchModal();
      searchInput.value = 'buscable';
      runGlobalSearch();
      const searchGroups = document.querySelectorAll('#globalSearchResults [data-search-tab-id]');
      const searchGroupsOk = searchGroups.length === 2;
      const searchAnims = Array.from(searchGroups).filter(g => g.getAnimations().length > 0).length;
      closeGlobalSearchModal();

      // 5. Split pane open, swap pulse, and immediate 0ms close
      toggleSplitView(true);
      const splitPane = document.getElementById('splitPaneContainer');
      const splitOpened = splitPane.clientWidth > 0;
      const otherSplitId = appState.tabs.find(t => t.id !== document.getElementById('splitSheetEditor').dataset.tabId)?.id || 'fm-1';
      selectSplitTab(otherSplitId);
      const swapAnims = document.getElementById('splitScrollWrapper').getAnimations().length;
      toggleSplitView(false);
      const splitInstantHide = getComputedStyle(splitPane).display === 'none';

      // 6. Theme toggle transition class vs direct applyTheme() instant splash RGB
      toggleTheme();
      const darkToggledSync = document.documentElement.classList.contains('dark') === !prevDark;
      const themeClassAdded = document.documentElement.classList.contains('sp-theme-transition');
      document.documentElement.classList.remove('sp-theme-transition');
      appState.darkMode = false;
      applyTheme();
      showLoadingSplash({ progress: 50 });
      const directSplashRgbOk = getComputedStyle(document.getElementById('appLoadingSplash')).backgroundColor === 'rgb(244, 244, 245)';
      dismissLoadingSplash({ immediate: true });

      // 7. Reduced motion strictly skips WAAPI animations and theme class
      window.spMotion.setReducedMotionOverride(true);
      switchTab('fm-1');
      const rmBar = document.querySelector('#tabsStrip [data-tab-id="fm-1"] .sp-tab-active-bar');
      const rmBarAnims = rmBar ? rmBar.getAnimations().length : -1;
      toggleTheme();
      const rmThemeClass = document.documentElement.classList.contains('sp-theme-transition');

      return {
        hasScript,
        hasApi,
        pureTabChildren,
        singleActiveBar,
        activeSync,
        barAnimCount,
        closeSync,
        shiftedTabAnimsOk: shiftedTabAnims >= 1,
        trashFlipAnimsOk: trashFlipAnims >= 1,
        dictFlipAnimsOk: dictFlipAnims >= 1,
        searchGroupsOk,
        searchAnimsOk: searchAnims >= 1,
        splitOpened,
        swapAnimsOk: swapAnims >= 1,
        splitInstantHide,
        darkToggledSync,
        themeClassAdded,
        directSplashRgbOk,
        rmBarAnims,
        rmThemeClass
      };
    } finally {
      window.spMotion.setReducedMotionOverride(null);
      document.documentElement.classList.remove('sp-theme-transition');
      if (spellingDlg?.open) spellingDlg.close();
      closeTrashModal();
      closeGlobalSearchModal();
      if (searchInput) searchInput.value = prevSearchVal;
      appState.tabs = prevTabs;
      appState.activeTabId = prevActive;
      appState.trash = prevTrash;
      appState.personalDictionary = prevDict;
      appState.darkMode = prevDark;
      appState.splitView = prevSplit;
      appState.splitTabId = prevSplitId;
      applyTheme();
      renderAll();
      renderSpellingSettings();
      saveTabsToStorage();
    }
  });
  assert.deepEqual(fase2Motion, {
    hasScript: true,
    hasApi: true,
    pureTabChildren: true,
    singleActiveBar: true,
    activeSync: true,
    barAnimCount: 1,
    closeSync: true,
    shiftedTabAnimsOk: true,
    trashFlipAnimsOk: true,
    dictFlipAnimsOk: true,
    searchGroupsOk: true,
    searchAnimsOk: true,
    splitOpened: true,
    swapAnimsOk: true,
    splitInstantHide: true,
    darkToggledSync: true,
    themeClassAdded: true,
    directSplashRgbOk: true,
    rmBarAnims: 0,
    rmThemeClass: false
  }, 'Fase 2 WAAPI FLIP tabs/lists, split pane, theme transition and reduced-motion');
  assert.deepEqual(external, [], 'Sin recursos externos tras cargar motion.js');

  // UX/UI & Motion — Fase 3: in-place copy confirmation, widget reveal, SVG connector draw-in & connectMode pulse
  const fase3Motion = await run(async () => {
    const prevTabs = appState.tabs;
    const prevActive = appState.activeTabId;
    const prevLang = appState.lang;
    const prevZoom = appState.zoomPercent;
    const savedClipboard = navigator.clipboard;
    const aiBtn = document.getElementById('btnCopyForAI');
    const aiOrigHtml = aiBtn ? aiBtn.innerHTML : '';
    const jsonDlg = document.getElementById('jsonReadingDialog');

    const copyBtn = document.createElement('button');
    try {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: async () => {} }
      });
      window.spMotion.setReducedMotionOverride(false);
      setLanguage('es');

      appState.tabs = [{ id: 'f3-1', title: 'fase3.md', html: '<div><br></div>' }];
      appState.activeTabId = 'f3-1';
      renderAll();

      const ed = getActiveEditor();
      const waapiAnims = (el) => el ? el.getAnimations().filter(a => typeof CSSTransition === 'undefined' || !(a instanceof CSSTransition)) : [];
      // 1. One-shot reveal on newly inserted widgets
      insertTableInSheet();
      const tbl = ed.querySelector('.table-widget');
      const tableRevealOk = Boolean(tbl && waapiAnims(tbl).length === 1);

      insertDiagramInSheet();
      const diag = ed.querySelector('.diagram-widget');
      const diagRevealOk = Boolean(diag && waapiAnims(diag).length === 1);

      insertCodeWidgetWithLang('javascript');
      const code = ed.querySelector('.code-widget');
      const codeRevealOk = Boolean(code && waapiAnims(code).length === 1);

      insertMathWidgetInSheet('E = mc^2', 'physics');
      const math = ed.querySelector('.math-widget');
      const mathRevealOk = Boolean(math && waapiAnims(math).length === 1);

      const jsonLine = document.createElement('div');
      jsonLine.innerHTML = '<br>';
      ed.appendChild(jsonLine);
      const jRange = document.createRange();
      jRange.setStart(jsonLine, 0);
      jRange.collapse(true);
      const jsonWidget = placeJsonWidget(ed, jRange, '{"a":"{\\"b\\":1}"}');
      const jsonRevealOk = Boolean(jsonWidget && waapiAnims(jsonWidget).length === 1);

      // Existing widgets must NOT animate on renderAll()
      renderAll();
      const noReloadReveal = ed.querySelectorAll('.table-widget, .diagram-widget, .code-widget, .math-widget').length === 5 &&
        Array.from(ed.querySelectorAll('.table-widget, .diagram-widget, .code-widget, .math-widget'))
          .every(w => waapiAnims(w).length === 0);

      // 2. In-place copy confirmation (WeakMap-backed, no data-orig-html, restores cleanly)
      const tblCopy = ed.querySelector('.btn-copy-table');
      const tblCopyOrig = tblCopy.innerHTML;
      const diagCopy = ed.querySelector('.btn-copy-diagram');
      const codeCopy = ed.querySelector('.code-widget .btn-copy-code');
      const mathCopy = ed.querySelector('.math-widget .btn-copy-math');

      copyTableWidget(ed.querySelector('.table-widget').dataset.tableId, tblCopy);
      copyDiagramWidget(ed.querySelector('.diagram-widget').dataset.diagramId, diagCopy);
      copyCodeWidgetContent(ed.querySelector('.code-widget').dataset.codeId, codeCopy);
      copyMathWidgetContent(ed.querySelector('.math-widget').dataset.mathId, mathCopy);
      await new Promise(r => setTimeout(r, 15));

      const iconCopyOk = [tblCopy, diagCopy, codeCopy, mathCopy].every(b =>
        b && b.classList.contains('sp-copy-flashing') &&
        b.textContent.includes('✓ Copiado') &&
        !('origHtml' in b.dataset)
      );
      // Saved tab.html must stay free of flashing state attributes
      const cleanTabHtml = !ed.querySelector('[data-orig-html]');

      // Copy for AI w-full layout width must remain intact while flashing (offsetWidth ignores scale(0.96) pulse)
      const tokPopover = document.getElementById('tokenCalculatorPopover');
      tokPopover.classList.remove('hidden');
      const aiWidthBefore = aiBtn.offsetWidth;
      copyActiveTabForAI(aiBtn);
      const aiWidthDuring = aiBtn.offsetWidth;
      const aiFlashOk = aiBtn.classList.contains('sp-copy-flashing') &&
        aiBtn.textContent.includes('✓ Copiado') &&
        aiWidthBefore > 200 &&
        Math.abs(aiWidthDuring - aiWidthBefore) <= 2;
      tokPopover.classList.add('hidden');

      // Short timeout restoration test
      copyBtn.innerHTML = '<svg></svg>';
      document.body.appendChild(copyBtn);
      window.spFlashCopied(copyBtn, { duration: 35 });
      const shortStarted = copyBtn.classList.contains('sp-copy-flashing') && copyBtn.textContent.includes('✓ Copiado');
      await new Promise(r => setTimeout(r, 60));
      const shortRestored = !copyBtn.classList.contains('sp-copy-flashing') && copyBtn.innerHTML === '<svg></svg>';
      copyBtn.remove();

      // Language switch resets any active flash cleanly without overwriting translated label
      setLanguage('en');
      const resetOnLang = !aiBtn.classList.contains('sp-copy-flashing') && !tblCopy.classList.contains('sp-copy-flashing');
      window.spFlashCopied(tblCopy, { duration: 1200 });
      const enCopyLabelOk = tblCopy.textContent.includes('✓ Copied');
      window.spMotion.resetCopyFlash(document);

      // JSON Explorer copy buttons flash in-place and reset on reopen/language change
      openJsonExplorer('{"a":"{\\"b\\":1}"}');
      const jValBtn = jsonDlg.querySelector('[data-copy-value]');
      const jPathBtn = jsonDlg.querySelector('[data-copy-path]');
      const jExpBtn = jsonDlg.querySelector('[data-copy]');
      jValBtn.click();
      jPathBtn.click();
      jExpBtn.click();
      await new Promise(r => setTimeout(r, 15));
      const jsonFlashOk = [jValBtn, jPathBtn, jExpBtn].every(b =>
        b.classList.contains('sp-copy-flashing') && b.textContent.includes('✓ Copied')
      );
      openJsonExplorer('{"x":1}');
      const jsonResetOnReopen = !jValBtn.classList.contains('sp-copy-flashing') &&
        jValBtn.textContent === 'Copy value' &&
        jPathBtn.textContent === 'Copy path' &&
        jExpBtn.textContent === 'Copy expanded JSON';
      jsonDlg.close();
      setLanguage('es');

      // 3. Diagram connectMode crosshair, source pulse & SVG connector draw-in (new line only)
      appState.zoomPercent = 150;
      applyVisualPreferences();
      const board = ed.querySelector('.diagram-widget');
      const diagId = board.dataset.diagramId;
      const state0 = parseDiagramState(board);
      const origConnId = state0.connectors[0].id;
      const sh2 = state0.shapes[1].id;
      const sh3 = state0.shapes[2].id;
      startDiagramConnectWithType(diagId, 'arrow');
      const canvasEl = board.querySelector('.diagram-canvas');
      const connectCursorOk = canvasEl.dataset.connectMode === 'true' && getComputedStyle(canvasEl).cursor === 'crosshair';
      const sh2El = board.querySelector(`.diagram-shape[data-shape-id="${sh2}"]`);
      sh2El.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true, cancelable: true }));
      const osReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const expectedPulseAnim = osReducedMotion ? 'none' : 'sp-connect-source-pulse';
      const sourceEl = board.querySelector('.diagram-shape.shape-connect-source');
      const sourcePulseOk = Boolean(sourceEl && getComputedStyle(sourceEl).animationName === expectedPulseAnim);
      const sh3El = board.querySelector(`.diagram-shape[data-shape-id="${sh3}"]`);
      sh3El.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true, cancelable: true }));
      const state1 = parseDiagramState(board);
      const newConn = state1.connectors.find(c => c.id !== origConnId);
      const origLine = board.querySelector(`.diagram-connector-group[data-conn-id="${origConnId}"] line.diagram-connector-line`);
      const newLine = newConn ? board.querySelector(`.diagram-connector-group[data-conn-id="${newConn.id}"] line.diagram-connector-line`) : null;
      const connDrawOk = Boolean(origLine && newLine && origLine.getAnimations().length === 0 && newLine.getAnimations().length === 1);
      const shapeTextEl = board.querySelector('.diagram-shape-text');
      const diagramLocksOk = getComputedStyle(shapeTextEl).fontSize === '12px' &&
        getComputedStyle(board.querySelector('.diagram-canvas')).transform === 'none';

      // 4. Reduced motion skips widget reveal & connector draw-in WAAPI animations
      window.spMotion.setReducedMotionOverride(true);
      insertTableInSheet();
      const rmTables = ed.querySelectorAll('.table-widget');
      const rmTableAnims = rmTables[rmTables.length - 1].getAnimations().length;
      const sh1 = state1.shapes[0].id;
      startDiagramConnectWithType(diagId, 'arrow');
      board.querySelector(`.diagram-shape[data-shape-id="${sh1}"]`).dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true, cancelable: true }));
      board.querySelector(`.diagram-shape[data-shape-id="${sh3}"]`).dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true, cancelable: true }));
      const rmState = parseDiagramState(board);
      const rmConn = rmState.connectors.find(c => c.from === sh1 && c.to === sh3);
      const rmLine = rmConn ? board.querySelector(`.diagram-connector-group[data-conn-id="${rmConn.id}"] line.diagram-connector-line`) : null;
      const rmConnAnims = rmLine ? rmLine.getAnimations().length : -1;

      return {
        tableRevealOk,
        diagRevealOk,
        codeRevealOk,
        mathRevealOk,
        jsonRevealOk,
        noReloadReveal,
        iconCopyOk,
        cleanTabHtml,
        tblCopyOrigChanged: Boolean(tblCopyOrig),
        aiFlashOk,
        shortStarted,
        shortRestored,
        resetOnLang,
        enCopyLabelOk,
        jsonFlashOk,
        jsonResetOnReopen,
        connectCursorOk,
        sourcePulseOk,
        connDrawOk,
        diagramLocksOk,
        rmTableAnims,
        rmConnAnims
      };
    } finally {
      window.spMotion.setReducedMotionOverride(null);
      window.spMotion.resetCopyFlash(document);
      if (aiBtn) aiBtn.innerHTML = aiOrigHtml;
      document.getElementById('tokenCalculatorPopover')?.classList.add('hidden');
      if (jsonDlg?.open) jsonDlg.close();
      copyBtn.remove();
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: savedClipboard });
      appState.tabs = prevTabs;
      appState.activeTabId = prevActive;
      appState.zoomPercent = prevZoom;
      setLanguage(prevLang || 'es');
      applyVisualPreferences();
      renderAll();
      saveTabsToStorage();
    }
  });
  assert.deepEqual(fase3Motion, {
    tableRevealOk: true,
    diagRevealOk: true,
    codeRevealOk: true,
    mathRevealOk: true,
    jsonRevealOk: true,
    noReloadReveal: true,
    iconCopyOk: true,
    cleanTabHtml: true,
    tblCopyOrigChanged: true,
    aiFlashOk: true,
    shortStarted: true,
    shortRestored: true,
    resetOnLang: true,
    enCopyLabelOk: true,
    jsonFlashOk: true,
    jsonResetOnReopen: true,
    connectCursorOk: true,
    sourcePulseOk: true,
    connDrawOk: true,
    diagramLocksOk: true,
    rmTableAnims: 0,
    rmConnAnims: 0
  }, 'Fase 3 in-place copy confirmation, widget reveal, SVG connector draw-in and reduced-motion');
  assert.deepEqual(external, [], 'Sin recursos externos tras Fase 3');

  // UX/UI & Motion — Fase 4: full audit across tokens, BUG-52 locks, tab.html invariance & remaining floating surfaces
  const fase4MotionAudit = await run(() => {
    const prevTabs = appState.tabs;
    const prevActive = appState.activeTabId;
    const prevDark = appState.darkMode;
    const tokPop = document.getElementById('tokenCalculatorPopover');
    const warnEl = document.getElementById('sessionSaveWarning');
    const prevWarnHidden = warnEl ? warnEl.hidden : true;
    try {
      const rootStyle = getComputedStyle(document.documentElement);
      const easeTokens = ['--sp-ease-out', '--sp-ease-in-out', '--sp-spring-snappy'];
      const durTokens = ['--sp-dur-micro', '--sp-dur-fast', '--sp-dur-normal', '--sp-dur-panel', '--sp-dur-exit', '--sp-dur-theme', '--sp-dur-pulse'];
      const allTenTokensDefined = [...easeTokens, ...durTokens].every(name => Boolean(rootStyle.getPropertyValue(name).trim()));
      const osReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const durValuesOk = durTokens.every(name => {
        const ms = parseFloat(rootStyle.getPropertyValue(name));
        return osReduced ? (Number.isFinite(ms) && ms <= 1) : (Number.isFinite(ms) && ms >= 100);
      });

      appState.tabs = [{ id: 'f4-1', title: 'audit.md', html: '<div><br></div>' }];
      appState.activeTabId = 'f4-1';
      renderAll();
      const ed = getActiveEditor();

      // 1. Code highlight font-weight / font-style locks (BUG-52) in light & dark mode
      insertCodeWidgetWithLang('javascript');
      const codeWidget = ed.querySelector('.code-widget');
      const ta = codeWidget.querySelector('textarea.code-input-layer');
      ta.value = 'const x = 1; // nota';
      handleCodeWidgetInput(codeWidget.dataset.codeId, ta);
      const kw = codeWidget.querySelector('.tok-kw');
      const com = codeWidget.querySelector('.tok-com');
      const codeLockLight = Boolean(kw && com && getComputedStyle(kw).fontWeight === '400' && getComputedStyle(com).fontStyle === 'normal');
      appState.darkMode = true;
      applyTheme();
      const codeLockDark = Boolean(kw && com && getComputedStyle(kw).fontWeight === '400' && getComputedStyle(com).fontStyle === 'normal');
      appState.darkMode = prevDark;
      applyTheme();

      // 2. spFlashCopied keeps comparableFileContent(tab.html, 'md') invariant before/during/after flash
      const codeCopyBtn = codeWidget.querySelector('.btn-copy-code');
      const mdBefore = comparableFileContent(getActiveTab().html, 'md');
      window.spFlashCopied(codeCopyBtn, { duration: 1200 });
      const mdDuring = comparableFileContent(ed.innerHTML, 'md');
      window.spMotion.resetCopyFlash(document);
      const mdAfter = comparableFileContent(ed.innerHTML, 'md');
      const tabContentInvariant = mdBefore === mdDuring && mdDuring === mdAfter;

      // 3. .widget-dropdown-menu & .diagram-dropdown-menu origins + Modern 4px radius
      const codeMenu = codeWidget.querySelector('.widget-dropdown-menu');
      codeMenu.classList.remove('hidden');
      const widgetMenuOk = getComputedStyle(codeMenu).transformOrigin === '0px 0px' && getComputedStyle(codeMenu).borderRadius === '4px';
      codeMenu.classList.add('hidden');

      insertDiagramInSheet();
      const diagWidget = ed.querySelector('.diagram-widget');
      const diagMenu = diagWidget.querySelector('.diagram-dropdown-menu');
      diagMenu.classList.remove('hidden');
      const diagMenuOk = getComputedStyle(diagMenu).transformOrigin === '0px 0px' && getComputedStyle(diagMenu).borderRadius === '4px';
      diagMenu.classList.add('hidden');

      // 4. #replaceRowContainer origin & immediate hide
      toggleFindReplaceBar(true, true);
      const repRow = document.getElementById('replaceRowContainer');
      const repOriginX = parseFloat(getComputedStyle(repRow).transformOrigin.split(' ')[0]);
      const repOpenOk = getComputedStyle(repRow).display !== 'none' && repOriginX > 100;
      toggleReplaceSection(false);
      toggleFindReplaceBar(false);
      const repClosedOk = getComputedStyle(repRow).display === 'none';

      // 5. #tokenCalculatorPopover stays horizontally centered (preserves translateX(-50%)) & hides immediately
      toggleTokenCalculator();
      const tokRect = tokPop.getBoundingClientRect();
      const tokCenteredOk = tokRect.width > 0 && Math.abs((tokRect.left + tokRect.right) / 2 - window.innerWidth / 2) <= 2;
      closeTokenCalculator();
      const tokClosedOk = getComputedStyle(tokPop).display === 'none';

      // 6. #scienceAutocompletePopup below/above flip near top & bottom viewport edges
      insertMathWidgetInSheet('', 'math');
      const mathWidget = ed.querySelector('.math-widget');
      const mathTa = mathWidget.querySelector('textarea.math-input-layer');
      mathTa.value = '\\';
      mathTa.setSelectionRange(1, 1);
      const prevMathStyle = mathWidget.style.cssText;
      mathWidget.style.cssText = 'position:fixed;top:60px;left:12px;width:280px;z-index:40;';
      updateScienceAutocomplete(mathWidget.dataset.mathId, mathTa);
      const sciPop = document.getElementById('scienceAutocompletePopup');
      const sciBelowOk = sciPop.dataset.placement === 'below';

      mathWidget.style.cssText = 'position:fixed;bottom:6px;left:12px;width:280px;z-index:40;';
      updateScienceAutocomplete(mathWidget.dataset.mathId, mathTa);
      const sciAboveOk = sciPop.dataset.placement === 'above' &&
        sciPop.getBoundingClientRect().bottom <= mathTa.getBoundingClientRect().top + 1;
      closeScienceAutocomplete();
      mathWidget.style.cssText = prevMathStyle;

      // 7. #sessionSaveWarning immediate hide when [hidden] is set
      warnEl.hidden = false;
      const warnShown = getComputedStyle(warnEl).display !== 'none';
      warnEl.hidden = true;
      const warnInstantHide = getComputedStyle(warnEl).display === 'none';

      return {
        allTenTokensDefined,
        durValuesOk,
        codeLockLight,
        codeLockDark,
        tabContentInvariant,
        widgetMenuOk,
        diagMenuOk,
        repOpenOk,
        repClosedOk,
        tokCenteredOk,
        tokClosedOk,
        sciBelowOk,
        sciAboveOk,
        warnShown,
        warnInstantHide
      };
    } finally {
      window.spMotion.resetCopyFlash(document);
      closeScienceAutocomplete();
      closeTokenCalculator();
      toggleFindReplaceBar(false);
      if (warnEl) warnEl.hidden = prevWarnHidden;
      appState.tabs = prevTabs;
      appState.activeTabId = prevActive;
      appState.darkMode = prevDark;
      applyTheme();
      renderAll();
      saveTabsToStorage();
    }
  });
  assert.deepEqual(fase4MotionAudit, {
    allTenTokensDefined: true,
    durValuesOk: true,
    codeLockLight: true,
    codeLockDark: true,
    tabContentInvariant: true,
    widgetMenuOk: true,
    diagMenuOk: true,
    repOpenOk: true,
    repClosedOk: true,
    tokCenteredOk: true,
    tokClosedOk: true,
    sciBelowOk: true,
    sciAboveOk: true,
    warnShown: true,
    warnInstantHide: true
  }, 'Fase 4 full UX/UI & motion regression audit');
  assert.deepEqual(external, [], 'Sin recursos externos tras auditoría Fase 4');

  if (typeof require === 'function') {
    const fs = require('node:fs');
    const os = require('node:os');
    const path = require('node:path');
    const EventEmitter = require('node:events');
    const ws = require('../electron/window-state.js');

    // Static checks on motion.css and motion.js (avoids SecurityError from sheet.cssRules under file://)
    const motionCss = fs.readFileSync(path.join(__dirname, '..', 'src', 'styles', 'motion.css'), 'utf8');
    const motionJs = fs.readFileSync(path.join(__dirname, '..', 'src', 'js', 'motion.js'), 'utf8');
    const durNames = ['--sp-dur-micro', '--sp-dur-fast', '--sp-dur-normal', '--sp-dur-panel', '--sp-dur-exit', '--sp-dur-theme', '--sp-dur-pulse'];
    const printBlock = (motionCss.match(/@media print\s*\{([\s\S]*?)\n\}/) || [])[1] || '';
    const rmBlock = (motionCss.match(/@media \(prefers-reduced-motion: reduce\)\s*\{([\s\S]*?)\n\}/) || [])[1] || '';
    for (const [label, block] of [['@media print', printBlock], ['@media (prefers-reduced-motion: reduce)', rmBlock]]) {
      for (const tok of durNames) {
        assert.ok(block.includes(`${tok}: 0ms;`), `${label} debe colapsar ${tok} a 0ms`);
      }
      assert.match(block, /\.diagram-shape\.shape-connect-source\s*\{[^}]*animation:\s*none;/, `${label} debe desactivar pulso de conexión`);
    }
    assert.ok(!/^\s*\*[\s,:{]*[^}]*!important/m.test(motionCss), 'motion.css no debe usar reglas universales * con !important (BUG-15)');
    assert.ok(!/https?:\/\//i.test(motionCss), 'motion.css debe ser 100% offline');
    assert.ok(!/https?:\/\//i.test(motionJs), 'motion.js debe ser 100% offline');

    // Centrado inicial exacto en resoluciones comunes (incluyendo DPI 125% / 150%)
    const expectedCenters = [
      { wa: { x: 0, y: 0, width: 1920, height: 1032 }, w: 1240, h: 800, x: 340, y: 116 },
      { wa: { x: 0, y: 0, width: 1536, height: 816 }, w: 1240, h: 734, x: 148, y: 41 },
      { wa: { x: 0, y: 0, width: 1280, height: 672 }, w: 1152, h: 605, x: 64, y: 34 },
      { wa: { x: 0, y: 0, width: 1024, height: 728 }, w: 922, h: 655, x: 51, y: 37 }
    ];
    for (const c of expectedCenters) {
      assert.deepEqual(ws.computeCenteredBounds(c.wa), { x: c.x, y: c.y, width: c.w, height: c.h });
    }

    // Rechaza dimensiones de workArea completa como tamaño restaurado
    assert.equal(ws.isFullWorkAreaSize({ width: 1920, height: 1032 }, { x: 0, y: 0, width: 1920, height: 1032 }), true);
    assert.equal(ws.isFullWorkAreaSize({ width: 1916, height: 1028 }, { x: 0, y: 0, width: 1920, height: 1032 }), true);
    assert.equal(ws.isFullWorkAreaSize({ width: 1240, height: 800 }, { x: 0, y: 0, width: 1920, height: 1032 }), false);

    // Persistencia de bounds personalizados, maximizado y recuperación ante JSON corrupto / monitor desconectado
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'simple-pad-ws-unit-'));
    try {
      const stateFile = path.join(tmpDir, 'window-state.json');
      const primary = { workArea: { x: 0, y: 0, width: 1920, height: 1032 } };
      const secondary = { workArea: { x: 1920, y: 0, width: 1440, height: 860 } };

      // JSON corrupto vuelve a centrado por defecto sin fallar
      fs.writeFileSync(stateFile, '{corrupto', 'utf8');
      const corruptMgr = ws.createWindowStateManager({
        stateFilePath: stateFile,
        getDisplays: () => [primary],
        getPrimaryDisplay: () => primary
      });
      assert.deepEqual(corruptMgr.getInitialState(), {
        bounds: { x: 340, y: 116, width: 1240, height: 800 },
        isMaximized: false,
        hasUserConfiguredBounds: false
      });

      // Re-centra cuando cambia la resolución y no hay bounds personalizados
      const smallPrimary = { workArea: { x: 0, y: 0, width: 1280, height: 672 } };
      ws.writeWindowStateSync(stateFile, {
        bounds: { x: 340, y: 116, width: 1240, height: 800 },
        isMaximized: false,
        hasUserConfiguredBounds: false
      });
      const recentered = ws.createWindowStateManager({
        stateFilePath: stateFile,
        getDisplays: () => [smallPrimary],
        getPrimaryDisplay: () => smallPrimary
      });
      assert.deepEqual(recentered.getInitialState(), {
        bounds: { x: 64, y: 34, width: 1152, height: 605 },
        isMaximized: false,
        hasUserConfiguredBounds: false
      });

      // Monitor secundario desconectado conserva tamaño y centra en el monitor principal
      const disconnected = ws.resolveRestoredBounds(
        { x: 2050, y: 80, width: 960, height: 620 },
        [primary],
        primary
      );
      assert.deepEqual(disconnected, {
        bounds: { x: 480, y: 206, width: 960, height: 620 },
        hasCustomBounds: true
      });

      // Simulación completa de ciclo maximizar / restaurar / resize / close en gestor
      let currentDisplay = primary;
      const mgr = ws.createWindowStateManager({
        stateFilePath: stateFile,
        getDisplays: () => [currentDisplay, secondary],
        getPrimaryDisplay: () => currentDisplay
      });
      class FakeWin extends EventEmitter {
        constructor(b) { super(); this._b = { ...b }; this._max = false; this._min = false; this._fs = false; this._shown = false; }
        isDestroyed() { return false; }
        isMaximized() { return this._max; }
        isMinimized() { return this._min; }
        isFullScreen() { return this._fs; }
        getBounds() { return { ...this._b }; }
        setBounds(next) { this._b = { ...next }; }
        maximize() { this._max = true; this._b = { ...currentDisplay.workArea }; this.emit('maximize'); }
        unmaximize() { this._max = false; this.emit('unmaximize'); }
        show() { this._shown = true; }
      }
      const fake = new FakeWin(mgr.getInitialState().bounds);
      mgr.manage(fake);
      // Un movimiento menor de 1px (redondeo DPI) no marca bounds como configurados por el usuario
      fake.setBounds({ ...fake.getBounds(), x: fake.getBounds().x + 1 });
      fake.emit('close');
      assert.equal(ws.readWindowStateSync(stateFile).hasUserConfiguredBounds, false);

      // Cambio real de tamaño y posición sí se persiste y sobrevive a maximizar/restaurar
      fake.setBounds({ x: 110, y: 70, width: 980, height: 640 });
      mgr.toggleMaximize(fake);
      assert.equal(fake.isMaximized(), true);
      fake.emit('close');
      const savedMax = ws.readWindowStateSync(stateFile);
      assert.equal(savedMax.isMaximized, true);
      assert.equal(savedMax.hasUserConfiguredBounds, true);
      assert.deepEqual(savedMax.bounds, { x: 110, y: 70, width: 980, height: 640 });

      const mgr2 = ws.createWindowStateManager({
        stateFilePath: stateFile,
        getDisplays: () => [primary, secondary],
        getPrimaryDisplay: () => primary
      });
      const fake2 = new FakeWin(mgr2.getInitialState().bounds);
      mgr2.manage(fake2);
      assert.equal(fake2.isMaximized(), true);
      assert.equal(fake2._shown, true);
      mgr2.toggleMaximize(fake2);
      assert.equal(fake2.isMaximized(), false);
      assert.deepEqual(fake2.getBounds(), { x: 110, y: 70, width: 980, height: 640 });
      fake2.emit('closed');
      fake.emit('closed');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }

    if (Boolean(process.versions && process.versions.electron)) {
      const { spawnSync } = require('node:child_process');
      const wsProfile = path.join(process.env.NOTAS_TEST_WORKSPACE, 'window-state-e2e-profile');
      const wsLog = path.join(process.env.NOTAS_TEST_WORKSPACE, 'window-state-e2e-result');
      const e2eScript = path.join(__dirname, 'window-state-e2e.cjs');
      const flags = process.argv.includes('--no-sandbox') ? ['--no-sandbox'] : [];
      for (const phase of ['session1', 'session2', 'session3']) {
        if (fs.existsSync(wsLog)) fs.unlinkSync(wsLog);
        const child = spawnSync(process.execPath, [...flags, e2eScript], {
          windowsHide: true,
          timeout: 60000,
          env: {
            ...process.env,
            SIMPLEPAD_WS_PHASE: phase,
            SIMPLEPAD_WS_PROFILE: wsProfile,
            SIMPLEPAD_WS_LOG: wsLog
          }
        });
        assert.equal(
          child.status,
          0,
          `window-state-e2e ${phase} failed: ` + (fs.existsSync(wsLog) ? fs.readFileSync(wsLog, 'utf8') : String(child.error || child.status))
        );
        assert.equal(fs.readFileSync(wsLog, 'utf8'), 'OK', `window-state-e2e ${phase} did not report OK`);
      }
    }
  }
};
