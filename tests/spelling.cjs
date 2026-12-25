const assert = require('node:assert/strict');
const { spellingMenuItems, configureSpelling } = require('../electron/spelling');

module.exports = async ({ run, reload, key }) => {
  async function waitForHighlights() { await run(() => new Promise(resolve => setTimeout(resolve, 210))); }
  await run(() => {
    createNewTab();
    window.spellTestLine = value => {
      const editor = getActiveEditor();
      editor.replaceChildren(document.createTextNode(value));
      editor.focus();
      getSelection().collapse(editor.firstChild, value.length);
      handleLiveSheetInput();
      return editor;
    };
    window.spellTestType = value => {
      const editor = spellTestLine(value);
      document.execCommand('insertText', false, ' ');
      return editor.textContent.trimEnd();
    };
    document.querySelector('#menuFormato [onclick*="openSpellingSettings"]').click();
  });
  assert.ok(await run(() => document.getElementById('spellingSettings').open));
  await run(() => {
    const mode = document.getElementById('spellingMode');
    mode.value = 'suggest'; mode.dispatchEvent(new Event('change'));
    document.getElementById('spellingClose').click();
  });
  assert.equal(await run(() => spellTestType('tambien')), 'tambien');
  await waitForHighlights();
  assert.deepEqual(await run(() => [...CSS.highlights.get('note-spelling')].map(range => range.toString())), ['tambien']);
  const menuContext = await run(() => {
    const range = [...CSS.highlights.get('note-spelling')][0], rect = range.getBoundingClientRect();
    const clientX = rect.x + rect.width / 2, clientY = rect.y + rect.height / 2;
    const context = spellingContextAt(clientX,clientY);
    getActiveEditor().dispatchEvent(new MouseEvent('contextmenu', {bubbles:true,cancelable:true,clientX,clientY}));
    return [context, document.getElementById('browserSpellingMenu').matches(':popover-open')];
  });
  assert.equal(menuContext[0].suggestion,'también'); assert.equal(menuContext[1],true);
  await run(() => document.querySelector('#browserSpellingMenu button').click());
  assert.equal(await run(() => getActiveEditor().textContent.trimEnd()), 'también');
  await key('Z',['control']);
  assert.equal(await run(() => getActiveEditor().textContent.trimEnd()), 'tambien');
  await run(() => { setSpellingMode('correct'); openSpellingSettings(); document.getElementById('personalWordInput').value = 'Tambien'; document.getElementById('addPersonalWord').click(); document.getElementById('spellingClose').click(); });
  assert.equal(await run(() => spellTestType('Tambien')), 'Tambien');
  assert.equal(await run(() => spellTestType('grasias')), 'gracias');
  for (const sample of ['nombre@grasias.com','https://x/grasias','var grasias','codigo_grasias','Constructor',
    'select codigo','async def funcion','git switch codigo','python -m aplicacion','```sql\nselect codigo','~~~\ntexto grasias','Ejemplo ``codigo grasias']) {
    assert.equal(await run(sample => spellTestType(sample),sample), sample);
  }
  assert.equal(await run(() => spellTestType('select the appropriate codigo')), 'select the appropriate código');
  assert.equal(await run(() => spellTestType('Git permite revisar el codigo')), 'Git permite revisar el código');
  assert.equal(await run(() => spellTestType('Python ejecuta mi aplicacion')), 'Python ejecuta mi aplicación');
  assert.equal(await run(() => spellTestType('```sql\nselect codigo\n```\ngracias por el codigo')), '```sql\nselect codigo\n```\ngracias por el código');
  await run(() => {
    setSpellingMode('suggest');
    const ed = getActiveEditor();
    ed.innerHTML = '<div>````sql</div><div>funcion</div><div>```</div><div>codigo</div><div>````</div>' +
      '<div>async def funcion</div><div>select codigo</div><div>git switch codigo</div><div>python -m aplicacion</div>' +
      '<div>Ejemplo ``funcion codigo`` y grasias</div>';
    handleLiveSheetInput();
  });
  await waitForHighlights();
  assert.deepEqual(await run(() => [...CSS.highlights.get('note-spelling')].map(range => range.toString())), ['grasias']);
  await run(() => { setSpellingMode('suggest'); spellTestLine('Tambien'); });
  await waitForHighlights();
  assert.equal(await run(() => CSS.highlights.get('note-spelling').size), 0);
  await reload();
  assert.deepEqual(await run(() => [appState.spellingMode,appState.personalDictionary]),['suggest',['tambien']]);
  await run(() => {
    applyLanguage('en'); openSpellingSettings();
  });
  assert.equal(await run(() => document.querySelector('#spellingMode option[value="suggest"]').textContent),'Suggest only');
  await run(() => {
    document.querySelector('#personalWordList button').click();
    document.getElementById('spellingClose').click();
    setSpellingMode('off');
  });
  assert.equal(await run(() => appState.personalDictionary.length),0);
  assert.equal(await run(() => CSS.highlights.has('note-spelling')),false);
  const modes = await run(() => {
    const snapshot = getSessionSnapshot();
    delete snapshot.spellingMode;
    delete snapshot.personalDictionary;
    return [true,false].map(autocorrect => {
      applySessionSnapshot({...snapshot, autocorrect});
      return [appState.spellingMode, appState.personalDictionary.length];
    });
  });
  assert.deepEqual(modes,[['correct',0],['off',0]]);

  // #20: Highlight and suggest corrections for ALL-CAPS typos without rewriting acronyms on space.
  await run(() => {
    applyLanguage('es');
    setSpellingMode('suggest');
    const ed = getActiveEditor();
    ed.replaceChildren(document.createTextNode('GRASIAS'));
    ed.focus();
    getSelection().collapse(ed.firstChild, 7);
    handleLiveSheetInput();
  });
  await waitForHighlights();
  const capsRes = await run(() => {
    const hl = [...(CSS.highlights.get('note-spelling') || [])].map(r => r.toString());
    const range = [...(CSS.highlights.get('note-spelling') || [])][0];
    let suggestion = '';
    if (range) {
      const rect = range.getBoundingClientRect();
      suggestion = spellingContextAt(rect.x + rect.width / 2, rect.y + rect.height / 2).suggestion;
    }
    setSpellingMode('correct');
    const ed = getActiveEditor();
    ed.replaceChildren(document.createTextNode('CODIGO'));
    ed.focus();
    getSelection().collapse(ed.firstChild, 6);
    handleLiveSheetInput();
    document.execCommand('insertText', false, ' ');
    const acronymKept = ed.textContent.trimEnd();
    return { hl, suggestion, acronymKept };
  });
  assert.deepEqual(capsRes, { hl: ['GRASIAS'], suggestion: 'GRACIAS', acronymKept: 'CODIGO' });

  // #21: Spellcheck and autocorrect inside table cells and diagram shape text.
  await run(() => {
    setSpellingMode('suggest');
    createNewTab();
    insertTableInSheet();
    const cell = getActiveEditor().querySelector('.table-widget td[contenteditable]');
    cell.textContent = 'grasias';
    cell.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await waitForHighlights();
  const widgetSpell = await run(() => {
    const cellWords = [...(CSS.highlights.get('note-spelling') || [])].map(r => r.toString());
    setSpellingMode('correct');
    const tbl = getActiveEditor().querySelector('.table-widget');
    const cell = tbl.querySelector('td[contenteditable]');
    cell.textContent = 'grasias';
    cell.focus();
    getSelection().collapse(cell.firstChild, 7);
    document.execCommand('insertText', false, ' ');
    const correctedCell = cell.textContent.trimEnd();
    const savedCell = parseTableState(tbl).rows[0][0];

    insertDiagramInSheet();
    const diag = getActiveEditor().querySelector('.diagram-widget');
    const shapeEl = diag.querySelector('.diagram-shape');
    enterShapeTextEditing(diag.getAttribute('data-diagram-id'), shapeEl.getAttribute('data-shape-id'));
    const shapeText = shapeEl.querySelector('.diagram-shape-text');
    shapeText.textContent = 'tambien';
    shapeText.focus();
    getSelection().collapse(shapeText.firstChild, 7);
    document.execCommand('insertText', false, ' ');
    const correctedShape = shapeText.textContent.trimEnd();
    setSpellingMode('off');
    return { cellWords, correctedCell, savedCell: savedCell.replace(/\s+/g, ' ').trim(), correctedShape };
  });
  assert.deepEqual(widgetSpell, {
    cellWords: ['grasias'],
    correctedCell: 'gracias',
    savedCell: 'gracias',
    correctedShape: 'también'
  });

  // REQ-04: Acentos en español, regla -ción, ¿/¡ contextuales, límites de palabra y autocompletado con tildes
  const req04DictAndRules = await run(() => {
    applyLanguage('es');
    setSpellingMode('correct');
    const typePhrase = (text, trail = ' ') => {
      createNewTab();
      const ed = getActiveEditor();
      ed.innerHTML = '<div><br></div>';
      ed.focus();
      getSelection().collapse(ed.firstElementChild, 0);
      document.execCommand('insertText', false, text);
      if (trail) document.execCommand('insertText', false, trail);
      return getPlainTextFromEditor().trimEnd();
    };
    const unblocked = {
      numero: typePhrase('numero'),
      pagina: typePhrase('pagina'),
      paginas: typePhrase('paginas'),
      ultimo: typePhrase('ultimo'),
      modulo: typePhrase('modulo'),
      grafico: typePhrase('grafico'),
      tenia: typePhrase('tenia')
    };
    const ambiguousKept = ['publica', 'publico', 'practica', 'seria', 'valido', 'hacia', 'sabia', 'hablo', 'esta']
      .map(w => [w, typePhrase(w)]);
    const expandedPairs = [
      ['cancion', 'canción'], ['solucion', 'solución'], ['accion', 'acción'],
      ['refactorizacion', 'refactorización'], ['retroalimentacion', 'retroalimentación'],
      ['sesion', 'sesión'], ['arbol', 'árbol'], ['lapiz', 'lápiz'], ['util', 'útil'],
      ['examenes', 'exámenes'], ['imagenes', 'imágenes'], ['telefono', 'teléfono'],
      ['musica', 'música'], ['sabado', 'sábado'], ['miercoles', 'miércoles'],
      ['jamas', 'jamás'], ['quizas', 'quizás'], ['atras', 'atrás'],
      ['aca', 'acá'], ['alla', 'allá'], ['estan', 'están'], ['seran', 'serán'],
      ['tendran', 'tendrán'], ['salio', 'salió'], ['escribio', 'escribió'],
      ['construyo', 'construyó'], ['querria', 'querría'], ['espanol', 'español'],
      ['tamano', 'tamaño'], ['diseno', 'diseño'], ['contrasena', 'contraseña'],
      ['Arbol', 'Árbol'], ['Unico', 'Único'], ['Indice', 'Índice'],
      ['Exito', 'Éxito'], ['Optimo', 'Óptimo'],
      ['suspicion', 'suspicion'], ['coercion', 'coercion'], ['scion', 'scion']
    ].map(([src, exp]) => [src, typePhrase(src), exp]);

    applyLanguage('en');
    const enSkipped = ['numero', 'cancion', 'refactorizacion'].map(w => [w, typePhrase(w)]);
    applyLanguage('es');

    // ¿/¡ contextuales al escribir palabra a palabra
    const typeSeq = (chars) => {
      createNewTab();
      const ed = getActiveEditor();
      ed.innerHTML = '<div><br></div>';
      ed.focus();
      getSelection().collapse(ed.firstElementChild, 0);
      for (const ch of chars) document.execCommand('insertText', false, ch);
      return getPlainTextFromEditor();
    };
    const contextual = {
      comoEstas: typeSeq(['¿', 'como', ' ', 'estas', '?']),
      quePaso: typeSeq(['¿', 'que', ' ', 'paso']),
      porQueSalio: typeSeq(['¿', 'por', ' ', 'que', ' ', 'salio', '?']),
      hastaCuando: typeSeq(['¿', 'hasta', ' ', 'cuando', ' ', 'estara', '?']),
      dondeEsta: typeSeq(['¿', 'donde', ' ', 'esta', ' ', 'el', ' ', 'archivo', '?']),
      exclamativo: typeSeq(['¡', 'que', ' ', 'facil', '!']),
      declarativo: typeSeq(['como', ' ', 'estas', ' ', 'notas', ' '])
    };

    // Límites de puntuación inmediata y exclusiones técnicas
    const punct = {
      comma: typeSeq(['tambien', ',']),
      bang: typeSeq(['facil', '!']),
      paren: typeSeq(['(', 'informacion', ')']),
      guillemet: typeSeq(['«', 'aplicacion', '»']),
      emdash: typeSeq(['—', 'ademas', '—']),
      exclusions: typePhrase('https://x/codigo codigo.js obj.codigo --version -codigo /fisica')
    };

    return { unblocked, ambiguousKept, expandedPairs, enSkipped, contextual, punct };
  });
  assert.deepEqual(req04DictAndRules.unblocked, {
    numero: 'número', pagina: 'página', paginas: 'páginas',
    ultimo: 'último', modulo: 'módulo', grafico: 'gráfico', tenia: 'tenía'
  });
  for (const [orig, got] of req04DictAndRules.ambiguousKept) {
    assert.equal(got, orig, `Palabra ambigua alterada: ${orig} -> ${got}`);
  }
  for (const [orig, got, exp] of req04DictAndRules.expandedPairs) {
    assert.equal(got, exp, `Corrección esperada para ${orig}`);
  }
  for (const [orig, got] of req04DictAndRules.enSkipped) {
    assert.equal(got, orig, `En inglés no debe corregir ${orig}`);
  }
  assert.deepEqual(req04DictAndRules.contextual, {
    comoEstas: '¿cómo estás?',
    quePaso: '¿qué paso',
    porQueSalio: '¿por qué salió?',
    hastaCuando: '¿hasta cuándo estará?',
    dondeEsta: '¿dónde está el archivo?',
    exclamativo: '¡qué fácil!',
    declarativo: 'como estas notas '
  });
  assert.deepEqual(req04DictAndRules.punct, {
    comma: 'también,',
    bang: 'fácil!',
    paren: '(información)',
    guillemet: '«aplicación»',
    emdash: '—además—',
    exclusions: 'https://x/codigo codigo.js obj.codigo --version -codigo /fisica'
  });

  // Undo tras puntuación conserva la coma
  await run(() => {
    createNewTab();
    const ed = getActiveEditor();
    ed.innerHTML = '<div><br></div>';
    ed.focus();
    getSelection().collapse(ed.firstElementChild, 0);
    document.execCommand('insertText', false, 'tambien');
    document.execCommand('insertText', false, ',');
  });
  assert.equal(await run(() => getPlainTextFromEditor()), 'también,');
  await key('Z', ['control']);
  assert.equal(await run(() => getPlainTextFromEditor()), 'tambien,');

  // Solo sugerir: resalta y sugiere ¿como estas? contextualmente
  await run(() => {
    setSpellingMode('suggest');
    createNewTab();
    const ed = getActiveEditor();
    ed.innerHTML = '<div>¿como estas?</div>';
    handleLiveSheetInput(true);
  });
  await waitForHighlights();
  const suggestCtx = await run(() => {
    const ranges = [...(CSS.highlights.get('note-spelling') || [])];
    const words = ranges.map(r => r.toString());
    const suggestions = ranges.map(r => {
      const rect = r.getBoundingClientRect();
      return spellingContextAt(rect.x + rect.width / 2, rect.y + rect.height / 2).suggestion;
    });
    return { words, suggestions };
  });
  assert.deepEqual(suggestCtx, { words: ['como', 'estas'], suggestions: ['cómo', 'estás'] });

  // Límites Enter, Shift+Enter, encabezado .txt-grande + Enter y Tab en celda de tabla
  await run(() => {
    setSpellingMode('correct');
    createNewTab();
    const ed = getActiveEditor();
    ed.innerHTML = '<div><br></div>';
    ed.focus();
    getSelection().collapse(ed.firstElementChild, 0);
    document.execCommand('insertText', false, 'tambien');
    ed.dispatchEvent(new InputEvent('beforeinput', { inputType: 'insertParagraph', bubbles: true, cancelable: true }));
    document.execCommand('insertParagraph');
    document.execCommand('insertText', false, 'despues');
    ed.dispatchEvent(new InputEvent('beforeinput', { inputType: 'insertLineBreak', bubbles: true, cancelable: true }));
    document.execCommand('insertLineBreak');
    document.execCommand('insertText', false, 'ademas');
  });
  assert.equal(await run(() => getPlainTextFromEditor()), 'también\ndespués\nademas');
  await run(() => {
    createNewTab();
    const ed = getActiveEditor();
    ed.innerHTML = '<div class="txt-grande">configuracion</div>';
    ed.focus();
    getSelection().collapse(ed.firstElementChild.firstChild, 13);
  });
  await key('Enter');
  const headingEnter = await run(() => ({
    first: getActiveEditor().children[0]?.textContent,
    secondClass: getActiveEditor().children[1]?.className
  }));
  assert.deepEqual(headingEnter, { first: 'configuración', secondClass: 'txt-mediano' });

  await run(() => {
    createNewTab();
    insertTableInSheet();
    const td = getActiveEditor().querySelector('tbody td[contenteditable]');
    td.innerHTML = 'pagina';
    td.focus();
    getSelection().collapse(td.firstChild, 6);
  });
  await key('Tab');
  const tabCell = await run(() => {
    const tbl = getActiveEditor().querySelector('.table-widget');
    return {
      text: tbl.querySelector('tbody td').textContent.trim(),
      saved: parseTableState(tbl).rows[0][0].trim()
    };
  });
  assert.deepEqual(tabCell, { text: 'página', saved: 'página' });

  // Autocompletado sin tildes encuentra palabras acentuadas y excluye typos conocidos
  const acFold = await run(() => {
    appState.wordAutocomplete = true;
    setSpellingMode('correct');
    createNewTab();
    const ed = getActiveEditor();
    ed.innerHTML = '<div>rápido configuración tambien</div><div>rap</div>';
    ed.focus();
    getSelection().collapse(ed.children[1].firstChild, 3);
    evaluateWordAutocompleteAtCaret();
    const rapItems = [...wordAcState.items];

    ed.children[1].textContent = 'configur';
    getSelection().collapse(ed.children[1].firstChild, 8);
    evaluateWordAutocompleteAtCaret();
    const cfgItems = [...wordAcState.items];

    ed.children[1].textContent = 'tam';
    getSelection().collapse(ed.children[1].firstChild, 3);
    evaluateWordAutocompleteAtCaret();
    const typoItems = [...wordAcState.items];
    closeWordAutocomplete();
    applyLanguage('es');
    setSpellingMode('off');
    return { rapItems, cfgItems, typoItems };
  });
  assert.ok(acFold.rapItems.includes('rápido'));
  assert.ok(acFold.cfgItems.includes('configuración'));
  assert.ok(!acFold.typoItems.includes('tambien'));

  // REQ-05: Ignorar palabras por nota y alternar subrayados globalmente
  await run(() => {
    applyLanguage('es');
    setSpellingUnderlines(true);
    setSpellingMode('suggest');
    createNewTab();
    const ed = getActiveEditor();
    ed.innerHTML = '<div>tambien Tambien TAMBIEN grasias</div>';
    handleLiveSheetInput(true);
  });
  await waitForHighlights();
  const req05Ctx = await run(() => {
    const firstRange = [...(CSS.highlights.get('note-spelling') || [])].find(r => r.toString() === 'tambien');
    if (!firstRange) return { opened: false, labels: [] };
    const rect = firstRange.getBoundingClientRect();
    const cx = rect.x + rect.width / 2, cy = rect.y + rect.height / 2;
    const ctx = spellingContextAt(cx, cy);
    getActiveEditor().dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: cx, clientY: cy }));
    const menu = document.getElementById('browserSpellingMenu');
    const labels = [...menu.querySelectorAll('button')].map(b => b.textContent);
    const ignoreBtn = [...menu.querySelectorAll('button')].find(b => b.textContent === 'Ignorar en esta nota');
    if (ignoreBtn) ignoreBtn.click();
    return { opened: menu.matches(':popover-open') === false && Boolean(ignoreBtn), labels, ctxWord: ctx.word, ignored: [...(getActiveTab().ignoredWords || [])] };
  });
  assert.deepEqual(req05Ctx.labels, ['también', 'Agregar a mi diccionario', 'Ignorar en esta nota']);
  assert.equal(req05Ctx.ctxWord, 'tambien');
  assert.deepEqual(req05Ctx.ignored, ['tambien']);
  await waitForHighlights();
  assert.deepEqual(await run(() => [...(CSS.highlights.get('note-spelling') || [])].map(r => r.toString())), ['grasias']);

  // En modo corregir: 'tambien' ignorado no se reescribe en Nota A, 'grasias' sí
  const tabAId = await run(() => getActiveTab().id);
  const noteAAutocorrect = await run(() => {
    setSpellingMode('correct');
    const ed = getActiveEditor();
    ed.innerHTML = '<div><br></div>';
    ed.focus();
    getSelection().collapse(ed.firstElementChild, 0);
    document.execCommand('insertText', false, 'tambien');
    document.execCommand('insertText', false, ' ');
    document.execCommand('insertText', false, 'grasias');
    document.execCommand('insertText', false, ' ');
    return getPlainTextFromEditor().trimEnd();
  });
  assert.equal(noteAAutocorrect, 'tambien gracias');

  // Aislamiento en vista dividida: Nota A (izquierda, ignora 'tambien') vs Nota B (derecha, no lo ignora)
  await run((aId) => {
    setSpellingMode('suggest');
    const tabA = appState.tabs.find(t => t.id === aId);
    tabA.html = '<div>tambien</div>';
    createNewTab();
    const tabB = getActiveTab();
    tabB.html = '<div>tambien</div>';
    switchTab(aId);
    toggleSplitView(true);
    selectSplitTab(tabB.id);
    renderAll();
  }, tabAId);
  await waitForHighlights();
  const splitHl = await run(() => [...(CSS.highlights.get('note-spelling') || [])].map(r => ({
    text: r.toString(),
    inSplit: document.getElementById('splitSheetEditor').contains(r.startContainer)
  })));
  assert.deepEqual(splitHl, [{ text: 'tambien', inSplit: true }]);

  const splitAutocorrect = await run(() => {
    setSpellingMode('correct');
    const right = document.getElementById('splitSheetEditor');
    selectEditingPane(true);
    right.innerHTML = '<div><br></div>';
    right.focus();
    getSelection().collapse(right.firstElementChild, 0);
    document.execCommand('insertText', false, 'tambien');
    document.execCommand('insertText', false, ' ');
    const txt = getPlainTextFromEditor(right).trimEnd();
    selectEditingPane(false);
    toggleSplitView(false);
    return txt;
  });
  assert.equal(splitAutocorrect, 'también');

  // Papelera y snapshot de sesión preservan ignoredWords; quitar desde ajustes restaura el subrayado
  await run((aId) => {
    switchTab(aId);
    closeTabById(aId);
    restoreTabFromTrash(appState.trash[0].id);
    const snap = getSessionSnapshot();
    applySessionSnapshot(snap);
    setSpellingMode('suggest');
    renderAll();
  }, tabAId);
  assert.deepEqual(await run(() => getActiveTab().ignoredWords), ['tambien']);
  await run(() => {
    openSpellingSettings();
    const btn = document.querySelector('#noteIgnoredWordList button');
    if (btn) btn.click();
    document.getElementById('spellingClose').click();
  });
  assert.equal(await run(() => Object.hasOwn(getActiveTab(), 'ignoredWords')), false);
  await waitForHighlights();
  assert.deepEqual(await run(() => [...(CSS.highlights.get('note-spelling') || [])].map(r => r.toString())), ['tambien']);

  // Alternar subrayados globalmente oculta subrayados pero mantiene autocorrección activa y traduce en inglés
  const globalToggleRes = await run(() => {
    setSpellingMode('correct');
    document.querySelector('#menuFormato [onclick*="toggleSpellingUnderlines"]').click();
    const checkAfterOff = document.getElementById('menuCheckSpellingUnderlines').textContent;
    const editorSpellOff = document.getElementById('liveSheetEditor').spellcheck;
    const hasHighlightOff = CSS.highlights.has('note-spelling');
    const ed = getActiveEditor();
    ed.innerHTML = '<div><br></div>';
    ed.focus();
    getSelection().collapse(ed.firstElementChild, 0);
    document.execCommand('insertText', false, 'tambien');
    document.execCommand('insertText', false, ' ');
    const autocorrectStillWorks = getPlainTextFromEditor().trimEnd();
    const snap = getSessionSnapshot();
    applySessionSnapshot(snap);
    const persistedOff = appState.showSpellingUnderlines;
    applyLanguage('en');
    openSpellingSettings();
    const enMenuLabel = document.querySelector('#menuFormato [onclick*="toggleSpellingUnderlines"] span').textContent;
    const enDialogLabel = document.getElementById('spellingUnderlinesLabel').textContent;
    const enCheckState = document.getElementById('spellingUnderlinesToggle').checked;
    ignoreWordInTab('grasias', getActiveTab());
    renderSpellingSettings();
    const enIgnoredTitle = document.getElementById('noteIgnoredWordsTitle').textContent;
    document.getElementById('spellingClose').click();
    unignoreWordInTab('grasias', getActiveTab());
    setSpellingUnderlines(true);
    applyLanguage('es');
    setSpellingMode('off');
    toggleSplitView(false);
    return { checkAfterOff, editorSpellOff, hasHighlightOff, autocorrectStillWorks, persistedOff, enMenuLabel, enDialogLabel, enCheckState, enIgnoredTitle };
  });
  assert.deepEqual(globalToggleRes, {
    checkAfterOff: '',
    editorSpellOff: false,
    hasHighlightOff: false,
    autocorrectStillWorks: 'también',
    persistedOff: false,
    enMenuLabel: 'Spelling underlines',
    enDialogLabel: 'Show spelling underlines',
    enCheckState: false,
    enIgnoredTitle: 'Ignored in this note'
  });

  // Regresiones Severidad Media (BUG-58 y BUG-69)
  const spellMedia = await run(() => {
    applyLanguage('es');
    setSpellingMode('correct');
    createNewTab();
    const ed = getActiveEditor();
    const runWord = (prefix, word) => {
      ed.innerHTML = '<div><br></div>';
      ed.focus();
      getSelection().collapse(ed.firstElementChild, 0);
      if (prefix) document.execCommand('insertText', false, prefix);
      document.execCommand('insertText', false, word);
      document.execCommand('insertText', false, ' ');
      return getPlainTextFromEditor().trimEnd();
    };
    const bug69Ok = runWord('El ', 'rio') === 'El rio' &&
      runWord('El ', 'ingles') === 'El ingles' &&
      runWord('El ', 'titulo') === 'El titulo' &&
      runWord('¿Te gusta ', 'esta') === '¿Te gusta esta' &&
      runWord('if (condicion) ', 'tambien') === 'if (condicion) tambien' &&
      runWord('usa `x para codigo y ', 'tambien') === 'usa `x para codigo y también';

    // BUG-58: non-editing diagram shape skipped by spelling; syncSpellEditedHostState persists with null activeShapeContext
    createNewTab();
    insertDiagramInSheet();
    const diag = getActiveEditor().querySelector('.diagram-widget');
    const sh = diag.querySelector('.diagram-shape');
    const shId = sh.dataset.shapeId;
    const shText = sh.querySelector('.diagram-shape-text');
    const skippedNonEdit = !isSpellingProseNode(shText.firstChild || shText, getActiveEditor());
    enterShapeTextEditing(diag.dataset.diagramId, shId);
    appState.activeShapeContext = null;
    shText.innerHTML = '<div>gracias</div>';
    syncSpellEditedHostState(shText.firstChild.firstChild);
    const synced = parseDiagramState(diag).shapes.find(s => s.id === shId).html.includes('gracias');
    setSpellingMode('off');
    return { bug69Ok, bug58Ok: skippedNonEdit && synced };
  });
  assert.deepEqual(spellMedia, { bug69Ok: true, bug58Ok: true }, 'Regresiones Severidad Media en spelling');

  // Exercise the callbacks passed into Electron's native context menu.
  const actions = [];
  const sender = {isDestroyed:()=>false,send:(...args)=>actions.push(args)};
  const native = spellingMenuItems(sender,{misspelledWord:'teh',dictionarySuggestions:['the']},{word:'teh',suggestion:'the',language:'en'});
  assert.deepEqual(native.slice(0,3).map(i=>i.label), ['the','Add to my dictionary','Ignore in this note']);
  native[0].click(); native[1].click(); native[2].click();
  assert.deepEqual(actions.map(([,payload])=>[payload.action,payload.word]),[['replace','teh'],['add','teh'],['ignore','teh']]);
  // BUG-78: null guards & native dictionarySuggestions fallback
  assert.deepEqual(spellingMenuItems(null, { misspelledWord: 'x', dictionarySuggestions: ['y'] }, null), []);
  let nativeReplaced = null;
  const fallbackSender = { isDestroyed: () => false, replaceMisspelling: v => { nativeReplaced = v; } };
  const fallbackMenu = spellingMenuItems(fallbackSender, { misspelledWord: 'tset', dictionarySuggestions: ['test'] }, { word: '' });
  assert.equal(fallbackMenu[0].label, 'test');
  fallbackMenu[0].click();
  assert.equal(nativeReplaced, 'test');
  const dictionary = new Set();
  let spellCheckerEnabled = null;
  let langsSet = null;
  const session = {availableSpellCheckerLanguages: ['es','en-US'],
    getSpellCheckerLanguages(){ return ['fr']; },
    setSpellCheckerLanguages(v){ langsSet = v; },
    setSpellCheckerEnabled(val){ spellCheckerEnabled = val; },
    addWordToSpellCheckerDictionary: w => dictionary.add(w),removeWordFromSpellCheckerDictionary: w=>dictionary.delete(w)};
  configureSpelling(session,{language:'es',mode:'suggest',underlines:true,words:['miverdu']});
  assert.ok(dictionary.has('miverdu'));
  assert.equal(spellCheckerEnabled, true);
  // BUG-77: preserve secondary spellchecker languages
  if (process.platform !== 'darwin') assert.ok(Array.isArray(langsSet) && langsSet.includes('fr'));
  configureSpelling(session,{language:'es',mode:'correct',underlines:false,words:['miverdu']});
  assert.equal(spellCheckerEnabled, false);
  configureSpelling(session,{language:'es',mode:'off',words:[]});
  assert.equal(dictionary.size,0);
  // BUG-77: cap MAX_SPELL_WORDS at 1000
  const manyWords = Array.from({ length: 1200 }, (_, i) => 'palabra' + 'abcdefghijklmnopqrstuvwxyz'[i % 26] + 'abcdefghijklmnopqrstuvwxyz'[Math.floor(i / 26) % 26] + 'abcdefghijklmnopqrstuvwxyz'[Math.floor(i / 676) % 26]);
  configureSpelling(session,{language:'es',mode:'suggest',underlines:true,words:manyWords});
  assert.ok(dictionary.size <= 1000);
  configureSpelling(session,{language:'es',mode:'off',words:[]});

  // Use the shipped preload, a real MenuItem, and a separate, empty desktop session.
  const { BrowserWindow, Menu } = require('electron');
  const path = require('node:path');
  const nativeWindow = new BrowserWindow({show:false,webPreferences:{
    contextIsolation:true, sandbox:false, partition:'spelling-bridge-test',
    preload:path.join(__dirname,'..','electron','preload.js')
  }});
  try {
    await nativeWindow.loadFile(path.join(__dirname,'..','index.html'));
    const contents = nativeWindow.webContents;
    const context = await contents.executeJavaScript(`(() => {
      createNewTab(); setSpellingMode('suggest');
      const ed = getActiveEditor(); ed.textContent = 'grasias'; ed.focus();
      const r = document.createRange(); r.selectNodeContents(ed.firstChild);
      const box = r.getBoundingClientRect();
      return spellingContextAt(box.x + box.width/2,box.y + box.height/2);
    })()`);
    assert.equal(context.suggestion,'gracias');
    const template = spellingMenuItems(contents,{misspelledWord:'grasias',dictionarySuggestions:[]},context);
    const item = Menu.buildFromTemplate(template).items.find(i=>i.label==='Agregar a mi diccionario');
    assert.ok(item); item.click();
    for (let attempt=0; attempt<20; attempt++) {
      if (await contents.executeJavaScript("appState.personalDictionary.includes('grasias')")) break;
      await new Promise(resolve=>setTimeout(resolve,20));
    }
    assert.ok(await contents.executeJavaScript("appState.personalDictionary.includes('grasias')"));
  } finally {
    nativeWindow.destroy();
  }
};
