const assert = require('node:assert/strict');

module.exports = async ({run, key, reload}) => {
  await run(() => {
    createNewTab();
    appState.tabs = [getActiveTab()];
    saveTabsToStorage();
    const editor = document.getElementById('liveSheetEditor');
    editor.innerHTML = '<div>primera</div><div>Dos g<b>at</b>os y gatos</div><div>GATOS</div>';
    handleLiveSheetInput();
  });
  await key('F', ['control']);
  assert.equal(await run(() => document.activeElement.id), 'findInput');
  assert.equal(await run(() => {
    findInput.value = 'gatos';
    findInput.dispatchEvent(new Event('input'));
    return findMatchCounter.textContent;
  }), '1/3');
  assert.equal(await run(() => {
    toggleFindOption('case');
    return findMatchCounter.textContent;
  }), '1/2');
  await key('H', ['control']);
  assert.equal(await run(() => !replaceRowContainer.classList.contains('hidden')), true);
  const replaced = await run(() => {
    findNextMatch();
    replaceInput.value = 'perros';
    replaceNextMatch();
    return liveSheetEditor.children[1].innerHTML;
  });
  assert.equal(replaced, 'Dos g<b>at</b>os y perros');
  assert.equal(await run(() => {
    findInput.value = 'perros';
    replaceInput.value = 'perros perros';
    runFindPreview();
    replaceAllMatches();
    return liveSheetEditor.children[1].innerHTML;
  }), 'Dos g<b>at</b>os y perros perros');
  assert.deepEqual(await run(() => {
    findInput.value = 'perros';
    runFindPreview();
    findNextMatch();
    highlightCurrentFindMatch();
    const highlighted = liveSheetEditor.querySelectorAll('.hl-yellow').length;
    highlightCurrentFindMatch();
    const removed = liveSheetEditor.querySelectorAll('.hl-yellow').length;
    findInput.value = 'gatos';
    runFindPreview();
    highlightAllFindMatches();
    const partial = liveSheetEditor.querySelector('b').textContent;
    highlightAllFindMatches();
    return [highlighted, removed, partial, liveSheetEditor.querySelectorAll('.hl-yellow').length];
  }), [1, 0, 'at', 0]);
  assert.equal(await run(() => {
    toggleFindOption('regex');
    findInput.value = '(per)(ros)';
    replaceInput.value = '$2-$1';
    runFindPreview();
    replaceAllMatches();
    return liveSheetEditor.children[1].textContent;
  }), 'Dos gatos y ros-per ros-per');
  assert.equal(await run(() => {
    findInput.value = '[';
    runFindPreview();
    return findMatchCounter.textContent;
  }), 'Err');
  const tabId = await run(() => {
    toggleFindOption('regex');
    toggleFindOption('case');
    const id = getActiveTab().id;
    liveSheetEditor.innerHTML = "<div>uno</div><div>L'art L'art</div><div>L'art</div>";
    handleLiveSheetInput();
    createNewTab();
    return id;
  });
  assert.equal(await run(() => findMatchCounter.textContent), '0/0');
  await key('F', ['control', 'shift']);
  const jump = await run(() => {
    globalSearchInput.value = "L'art";
    globalSearchInput.dispatchEvent(new Event('input'));
    const buttons = document.querySelectorAll('#globalSearchResults button');
    const text = globalSearchStatus.textContent;
    const lines = Array.from(buttons, btn => btn.firstElementChild.textContent);
    buttons[2].click();
    return [text, lines, getActiveTab().id, findMatchCounter.textContent];
  });
  assert.deepEqual(jump, ['3 coincidencias en 1 archivo', ['Lín 2', 'Lín 2', 'Lín 3'], tabId, '3/3']);

  const widgets = await run(() => {
    createNewTab();
    insertTableInSheet();
    const table = liveSheetEditor.querySelector('.table-widget');
    table.querySelector('td').textContent = 'prueba_unica';
    saveTableStateFromDOM(table);
    insertCodeWidgetWithLang('javascript');
    const code = liveSheetEditor.querySelector('.code-widget');
    const input = code.querySelector('textarea');
    input.value = 'const prueba_unica = 1;';
    input.dispatchEvent(new Event('input', {bubbles: true}));
    const board = document.createElement('div');
    board.className = 'diagram-widget';
    board.setAttribute('data-state', JSON.stringify({shapes:[{id:'s-check',type:'rect',x:10,y:10,text:'prueba_unica'}],connectors:[]}));
    liveSheetEditor.append(board);
    mountDiagramWidget(board);
    handleLiveSheetInput();
    toggleFindReplaceBar(true);
    findInput.value = 'prueba_unica';
    replaceInput.value = 'guardado_final';
    runFindPreview();
    const count = findMatchCounter.textContent;
    replaceAllMatches();
    renderActiveSheet();
    const result = [
      count, liveSheetEditor.querySelector('.table-widget td').textContent,
      liveSheetEditor.querySelector('.code-widget textarea').value,
      liveSheetEditor.querySelector('.diagram-shape-text').textContent
    ];
    findInput.value = 'guardado_final';
    runFindPreview();
    highlightAllFindMatches();
    renderActiveSheet();
    const marks = liveSheetEditor.querySelectorAll('.code-highlight-layer .hl-yellow').length;
    highlightAllFindMatches();
    result.push(marks, liveSheetEditor.querySelectorAll('.hl-yellow').length);
    globalSearchInput.value = 'Lenguaje:';
    runGlobalSearch();
    result.push(Array.from(globalSearchResults.querySelectorAll('button')).filter(btn => btn.textContent.includes('Lenguaje:')).length);
    return result;
  });
  assert.deepEqual(widgets, ['1/3', 'guardado_final', 'const guardado_final = 1;', 'guardado_final', 1, 0, 0]);
  const anchors = await run(() => {
    createNewTab();
    liveSheetEditor.innerHTML = '<div><b>Hola</b></div><div><br></div><div>Mundo</div>';
    handleLiveSheetInput();
    toggleFindReplaceBar(true, true);
    toggleFindOption('regex');
    findInput.value = '^';
    replaceInput.value = '>';
    runFindPreview();
    const before = findMatchCounter.textContent;
    replaceAllMatches();
    const lines = Array.from(liveSheetEditor.children, el => el.textContent);
    findInput.value = '(?=undo)';
    replaceInput.value = '-';
    runFindPreview();
    replaceNextMatch();
    toggleFindOption('regex');
    return [before, lines, liveSheetEditor.lastElementChild.textContent, liveSheetEditor.querySelector('b').textContent];
  });
  assert.deepEqual(anchors, ['1/3', ['>Hola', '>', '>Mundo'], '>M-undo', '>Hola']);

  const formula = await run(() => {
    createNewTab();
    const id = getActiveTab().id;
    insertMathWidgetInSheet('valorQA = 3', 'physics');
    const widget = liveSheetEditor.querySelector('.math-widget');
    const source = widget.querySelector('textarea');
    source.value = 'valorQA = 3\notra = valorQA + 1';
    source.dispatchEvent(new Event('input', {bubbles: true}));
    toggleFindReplaceBar(true, true);
    findInput.value = 'valorQA';
    replaceInput.value = 'nuevoQA';
    runFindPreview();
    const matches = findMatchCounter.textContent;
    replaceAllMatches();
    const state = parseMathWidgetState(widget);
    findInput.value = 'nuevoQA';
    runFindPreview();
    highlightAllFindMatches();
    createNewTab();
    switchTab(id);
    return [matches, state.expr, state.mode, liveSheetEditor.querySelector('textarea').value,
      liveSheetEditor.querySelectorAll('.math-search-layer .hl-yellow').length];
  });
  assert.deepEqual(formula, ['1/2', 'nuevoQA = 3\notra = nuevoQA + 1', 'physics', 'nuevoQA = 3\notra = nuevoQA + 1', 2]);
  await reload();
  const restored = await run(() => {
    const widget = liveSheetEditor.querySelector('.math-widget');
    toggleFindReplaceBar(true, false);
    findInput.value = 'nuevoQA';
    runFindPreview();
    highlightAllFindMatches();
    return [widget.querySelector('textarea').value, widget.querySelectorAll('.hl-yellow').length];
  });
  assert.deepEqual(restored, ['nuevoQA = 3\notra = nuevoQA + 1', 0]);
  const translated = await run(() => {
    setLanguage('en');
    toggleFindOption('regex');
    openGlobalSearchModal();
    globalSearchInput.value = 'nuevoQA';
    runGlobalSearch();
    const matched = globalSearchStatus.textContent;
    const rows = Array.from(globalSearchResults.querySelectorAll('button'), row => row.firstElementChild.textContent);
    globalSearchResults.querySelectorAll('button')[1].click();
    const landed = [findMatchCounter.textContent, appState.findUseRegex];
    openGlobalSearchModal();
    globalSearchInput.value = 'no_qa_match_777';
    runGlobalSearch();
    const missing = [globalSearchStatus.textContent, globalSearchResults.textContent];
    closeGlobalSearchModal();
    setLanguage('es');
    return [matched, rows.length, rows.every(label => label.startsWith('Line ')), landed, ...missing];
  });
  assert.deepEqual(translated, ['2 matches in 1 file', 2, true, ['2/2', false], '0 matches in 0 files', 'No matches for “no_qa_match_777”.']);
  const preview = await run(() => {
    const widget = liveSheetEditor.querySelector('.math-widget');
    toggleMathPreviewOnly(widget.dataset.mathId);
    const source = widget.querySelector('.math-source-editor');
    toggleFindReplaceBar(false);
    const closed = getComputedStyle(source).display;
    findInput.value = 'nuevoQA';
    toggleFindReplaceBar(true, false);
    const open = getComputedStyle(source).display;
    toggleFindReplaceBar(false);
    return [closed, open, getComputedStyle(source).display, parseMathWidgetState(widget).previewOnly];
  });
  assert.deepEqual(preview, ['none', 'block', 'none', true]);
  const right = await run(() => {
    const formulaId = getActiveTab().id;
    createNewTab();
    liveSheetEditor.textContent = 'izquierda intacta';
    handleLiveSheetInput();
    toggleSplitView(true);
    selectSplitTab(formulaId);
    splitSheetEditor.focus();
    toggleFindReplaceBar(true, true);
    findInput.value = 'nuevoQA';
    replaceInput.value = 'derechaQA';
    runFindPreview();
    const before = findMatchCounter.textContent;
    replaceAllMatches();
    const widget = splitSheetEditor.querySelector('.math-widget');
    return [before, liveSheetEditor.textContent, parseMathWidgetState(widget).expr, parseMathWidgetState(widget).previewOnly];
  });
  assert.deepEqual(right, ['1/2', 'izquierda intacta', 'derechaQA = 3\notra = derechaQA + 1', true]);
  await key('Escape');
  assert.equal(await run(() => findReplaceBar.classList.contains('hidden')), true);

  const persistentMathHl = await run(() => {
    const splitEd = document.getElementById('splitSheetEditor');
    const widget = splitEd.querySelector('.math-widget');
    const source = widget.querySelector('.math-source-editor');
    toggleFindReplaceBar(true, false);
    findInput.value = 'derechaQA';
    runFindPreview();
    highlightCurrentFindMatch();
    toggleFindReplaceBar(false);
    const visibleWithHighlight = getComputedStyle(source).display;
    toggleFindReplaceBar(true, false);
    findInput.value = 'derechaQA';
    runFindPreview();
    highlightCurrentFindMatch();
    toggleFindReplaceBar(false);
    const hiddenAfterClear = getComputedStyle(source).display;
    toggleSplitView(false);
    return { visibleWithHighlight, hiddenAfterClear };
  });
  assert.deepEqual(persistentMathHl, { visibleWithHighlight: 'block', hiddenAfterClear: 'none' });

  // BUG-28: runGlobalSearch y convertTabHtmlToMarkdown parsean HTML de forma inerte
  const inertRes = await run(() => {
    window.__xss_gs = 0;
    window.__xss_md = 0;
    appState.tabs.push({ id: 'tab-xss-test', title: 'xss.md', html: '<div>aguja <img src=x onerror="window.__xss_gs=1"></div>' });
    globalSearchInput.value = 'aguja';
    runGlobalSearch();
    convertTabHtmlToMarkdown('<div><img src=x onerror="window.__xss_md=1"></div>', null);
    appState.tabs = appState.tabs.filter(t => t.id !== 'tab-xss-test');
    return { gs: window.__xss_gs, md: window.__xss_md };
  });
  assert.deepEqual(inertRes, { gs: 0, md: 0 }, 'BUG-28');

  // BUG-29: regex con backtracking catastrófico responde Err sin bloquear
  const redosRes = await run(() => {
    createNewTab();
    liveSheetEditor.textContent = 'a'.repeat(28) + '!';
    handleLiveSheetInput();
    toggleFindReplaceBar(true, false);
    if (!appState.findUseRegex) toggleFindOption('regex');
    findInput.value = '(a+)+$';
    const t0 = performance.now();
    runFindPreview();
    const elapsed = performance.now() - t0;
    const counter = findMatchCounter.textContent;
    toggleFindOption('regex');
    toggleFindReplaceBar(false);
    return { counter, elapsed };
  });
  assert.equal(redosRes.counter, 'Err', 'BUG-29 counter');
  assert.ok(redosRes.elapsed < 200, `BUG-29 elapsed ${redosRes.elapsed}ms`);

  // Regresiones Severidad Media (BUG-63, BUG-64, BUG-66)
  const mediaSearch = await run(() => {
    // BUG-63: regex .* replace-all yields single X
    createNewTab();
    const ed = getActiveEditor();
    ed.innerHTML = '<div>hola</div>';
    toggleFindReplaceBar(true);
    if (!appState.findUseRegex) toggleFindOption('regex');
    document.getElementById('findInput').value = '.*';
    document.getElementById('replaceInput').value = 'X';
    runFindPreview();
    replaceFindMatches(true);
    const bug63Text = getPlainTextFromEditor().trim();
    if (appState.findUseRegex) toggleFindOption('regex');

    // BUG-64: jumpToGlobalSearchMatch guards deleted tab
    const prevActive = appState.activeTabId;
    jumpToGlobalSearchMatch('nonexistent-tab-xyz', 'foo', 0);
    const bug64Ok = appState.activeTabId === prevActive;

    // BUG-66: replaceFindMatches ignores .tab-mention-chip
    createNewTab();
    const ed2 = getActiveEditor();
    ed2.innerHTML = '<div>hola <span class="tab-mention-chip" contenteditable="false" data-tab-id="t1">@hola</span> hola</div>';
    document.getElementById('findInput').value = 'hola';
    document.getElementById('replaceInput').value = 'chau';
    runFindPreview();
    replaceFindMatches(true);
    const bug66Chip = ed2.querySelector('.tab-mention-chip')?.textContent;
    const bug66Text = ed2.textContent;
    toggleFindReplaceBar(false);
    return { bug63Text, bug64Ok, bug66Chip, bug66Ok: bug66Text.startsWith('chau @hola chau') };
  });
  assert.deepEqual(mediaSearch, { bug63Text: 'X', bug64Ok: true, bug66Chip: '@hola', bug66Ok: true }, 'Regresiones Severidad Media en search');
};
