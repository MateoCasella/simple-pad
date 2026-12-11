const assert = require('node:assert/strict');

module.exports = async ({ run, key, reload }) => {
  const errors = [];
  async function check(name, test) {
    try { await test(); } catch (error) { errors.push(name + ': ' + error.message); }
  }
  await run(() => {
    createNewTab();
    window.editTestCaret = function (node, offset) {
      getActiveEditor().focus();
      getSelection().setBaseAndExtent(node, offset, node, offset);
      saveCurrentSelection();
    };
    window.editTestCommand = function (html) {
      const editor = getActiveEditor();
      editor.innerHTML = html;
      const node = editor.lastChild.lastChild || editor.lastChild;
      editTestCaret(node, node.length);
      closeCommandPalette();
      evaluateCommandPaletteAtCaret();
      return cmdPaletteState.open ? cmdPaletteState.items[cmdPaletteState.selectedIdx].id : null;
    };
  });
  await check('Comandos exactos', async () => {
    for (const name of ['tabla', 'diagrama', 'js', 'py', 'c', 'sql', 'html', 'json', 'lista', 'numerada', 'grande', 'mediano', 'chico']) {
      assert.equal(await run(name => editTestCommand('/' + name), name), name);
    }
    for (const name of ['hoy', 'hora', 'fecha']) {
      assert.equal(await run(name => editTestCommand('/' + name), name), name);
    }
    await key('Enter');
    assert.match(await run(() => getActiveEditor().textContent), /^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/);
  });
  await check('Activación en texto con formato', async () => {
    for (const input of ['//', 'https://', 'usuario@', '<b>usuario</b>@', '<b>https:</b>/']) {
      assert.equal(await run(html => editTestCommand(html), input), null, input);
    }
    for (const input of ['<b>Texto </b>/py', '<div>Anterior</div><div>/py</div>', 'Anterior<br>/py']) {
      assert.equal(await run(html => editTestCommand(html), input), 'py', input);
    }
  });
  await check('Ejecución de comandos e inserción de referencias', async () => {
    for (const [name, selector] of [
      ['tabla', '.table-widget'], ['diagrama', '.diagram-widget'],
      ['js', '.code-widget'], ['py', '.code-widget'], ['c', '.code-widget'], ['sql', '.code-widget'],
      ['html', '.code-widget'], ['json', '.code-widget'], ['lista', 'ul li'], ['numerada', 'ol li'],
      ['grande', '.txt-grande'], ['mediano', '.txt-mediano'], ['chico', '.txt-chico']
    ]) {
      await run(name => editTestCommand('<div>Texto /' + name + '</div>'), name);
      await key('Enter');
      const result = await run(selector => {
        const block = getActiveEditor().querySelector(selector);
        if (block?.matches('.code-widget')) return parseCodeWidgetState(block).lang;
        return !!block;
      }, selector);
      const language = ({ js: 'javascript', py: 'python', c: 'c', sql: 'sql', html: 'html', json: 'json' })[name];
      assert.equal(result, language || true, '/' + name);
    }
    for (const [name, pattern] of [['hoy', /^\d{2}\/\d{2}\/\d{4}$/], ['hora', /^\d{2}:\d{2}$/]]) {
      await run(name => editTestCommand('/' + name), name);
      await key('Enter');
      assert.match(await run(() => getActiveEditor().textContent), pattern);
    }
    await run(() => {
      const reference = appState.tabs.find(t => t.id !== getActiveTab().id);
      reference.title = 'archivounico.txt';
      editTestCommand('@archivounico.txt');
    });
    await key('Enter');
    assert.equal(await run(() => {
      const chip = getActiveEditor().querySelector('.tab-mention-chip');
      chip?.click();
      return getActiveTab().title;
    }), 'archivounico.txt');
  });
  await check('Formato de la línea y separadores en los comandos', async () => {
    await run(() => editTestCommand('<div>Informe /hoy</div>'));
    await key('Enter');
    assert.match(await run(() => getActiveEditor().textContent), /^Informe \d{2}\/\d{2}\/\d{4}$/);
    await run(() => {
      const ed = getActiveEditor();
      ed.innerHTML = '<ul><li>Primero</li><li>Segundo /negrita</li></ul>';
      const node = ed.querySelector('li:last-child').firstChild;
      editTestCaret(node, node.length);
      evaluateCommandPaletteAtCaret();
    });
    await key('Enter');
    assert.deepEqual(await run(() => Array.from(getActiveEditor().querySelectorAll('li'), li => !!li.querySelector('b,strong'))), [false,true]);
    assert.equal(await run(() => editTestCommand('/today')), 'hoy');
  });
  await check('Corrección de palabras y exclusión de texto técnico', async () => {
    await run(() => {
      createNewTab();
      window.typeWordAndSpace = (value) => {
        const ed = getActiveEditor();
        ed.textContent = value;
        editTestCaret(ed.firstChild, value.length);
        closeCommandPalette(); closeWordAutocomplete();
        document.execCommand('insertText', false, ' ');
        return ed.textContent.trimEnd();
      };
    });
    assert.ok(await run(() => appState.autocorrect));
    for (const value of ['constructor', 'Constructor', 'https://teh.com/codigo', 'demo@codigo.com',
      'mi_codigo', 'obj.codigo', 'config/codigo', 'CODIGO', 'CoDigo', '`codigo`', 'publica', 'const codigo']) {
      assert.equal(await run(value => typeWordAndSpace(value), value), value);
    }
    assert.equal(await run(() => typeWordAndSpace('Tambien')), 'También');
    await key('Z', ['control']);
    assert.equal(await run(() => getActiveEditor().textContent.trimEnd()), 'Tambien');
    assert.equal(await run(() => typeWordAndSpace('teh')), 'the');
    await run(() => setSpellingMode('off'));
    assert.equal(await run(() => typeWordAndSpace('teh')), 'teh');
    await run(() => setSpellingMode('correct'));
  });
  await check('Autocompletado a partir del contenido', async () => {
    await run(() => {
      createNewTab(); insertCodeWidgetWithLang('javascript');
      const ed = getActiveEditor();
      const p = document.createElement('div'); p.textContent = 'Jav'; ed.append(p);
      editTestCaret(p.firstChild, 3); evaluateWordAutocompleteAtCaret();
    });
    assert.equal(await run(() => wordAcState.open), false);
    await run(() => {
      const ed = getActiveEditor(), line = ed.lastChild;
      const word = document.createElement('div'); word.textContent = 'Javier'; ed.insertBefore(word, line);
      editTestCaret(line.firstChild, 3); evaluateWordAutocompleteAtCaret();
    });
    assert.deepEqual(await run(() => wordAcState.items), ['Javier']);
    await key('Tab');
    assert.equal(await run(() => getActiveEditor().lastChild.textContent), 'Javier');
  });
  await check('Resaltado fiel al código', async () => {
    const cases = [
      ['javascript', '___TOK0___ "literal"', '"literal"'], ['javascript', 'const url = "https://sitio";', '"https://sitio"'],
      ['python', 'dato = "#hash"', '"#hash"'], ['c', 'char *url = "https://sitio";', '"https://sitio"'],
      ['sql', "SELECT '--dos'", "'--dos'"], ['html', '<p class="info">texto</p>', '"info"'],
      ['json', '{"codigo":"<script>texto</script>"}', '"<script>texto</script>"']
    ];
    for (const [language, source, literal] of cases) {
      const [rendered, strings, elements] = await run((language, source) => {
        const layer = document.createElement('pre');
        layer.innerHTML = highlightCodeByLanguage(source, language);
        return [layer.textContent.replace(/\n$/, ''), [...layer.querySelectorAll('.tok-str')].map(x => x.textContent), layer.querySelectorAll('script').length];
      }, language, source);
      assert.equal(rendered, source);
      assert.ok(strings.includes(literal), language);
      assert.equal(elements, 0);
    }
  });
  await check('Lista y continuidad del cursor', async () => {
    for (const [name, cls] of [['disc','disc'],['circle','circle'],['square','square'],['dash','dash'],['decimal','decimal'],['lower-alpha','alpha'],['lower-roman','roman']]) {
      assert.equal(await run(name => {
        const editor = getActiveEditor();
        editor.innerHTML = '<div>Elemento</div>';
        editTestCaret(editor.firstChild.firstChild, 3);
        applyListType(name);
        return editor.querySelector('ol,ul')?.className;
      }, name), 'list-' + cls + '-style');
    }
    await run(() => {
      const ed = getActiveEditor();
      ed.innerHTML = '<ul class="list-disc-style"><li>uno</li><li>dos</li></ul>';
      editTestCaret(ed.querySelector('li:last-child').firstChild, 1);
      applyListType('decimal');
      document.execCommand('insertText', false, 'X');
    });
    assert.equal(await run(() => getActiveEditor().querySelector('ol li:last-child').textContent), 'dXos');
  });
  await check('Niveles de listas', async () => {
    await run(() => {
      const ed = getActiveEditor(); ed.innerHTML = '<ol><li>uno</li><li>dos</li></ol>';
      editTestCaret(ed.querySelector('li:last-child').firstChild, 2);
    });
    await key('Tab');
    assert.equal(await run(() => getActiveEditor().querySelector('li ol li')?.textContent), 'dos');
    await key('Tab', ['shift']);
    assert.equal(await run(() => getActiveEditor().querySelectorAll(':scope > ol > li').length), 2);
  });
  await check('Rehacer tras nueva edición', async () => {
    await run(() => {
      createNewTab();
      const ed = getActiveEditor();
      for (const value of ['antes','después']) {
        ed.textContent = value; ed.dispatchEvent(new Event('input', { bubbles: true }));
        scheduleHistorySnapshot(getActiveTab().id, true);
      }
      undoEdit();
      ed.textContent = 'nueva rama'; ed.dispatchEvent(new Event('input', { bubbles: true }));
      redoEdit();
    });
    assert.equal(await run(() => getActiveEditor().textContent), 'nueva rama');
  });
  await check('Atajos e historial dentro del código', async () => {
    await run(() => {
      createNewTab();
      insertCodeWidgetWithLang('javascript');
      const ta = getActiveEditor().querySelector('textarea');
      ta.value = 'const valor = 3;'; ta.dispatchEvent(new Event('input', { bubbles: true }));
      ta.focus();
    });
    await key('F', ['control']);
    assert.equal(await run(() => document.getElementById('findReplaceBar').classList.contains('hidden')), false);
    await key('Escape');
    await run(() => getActiveEditor().querySelector('textarea').focus());
    await key('Z', ['control']);
    assert.equal(await run(() => getActiveEditor().querySelector('textarea')?.value), '');
    await run(() => getActiveEditor().querySelector('textarea').focus());
    await key('Y', ['control']);
    assert.equal(await run(() => getActiveEditor().querySelector('textarea')?.value), 'const valor = 3;');
    await run(() => {
      const widget = getActiveEditor().querySelector('.code-widget');
      widget.querySelector('.widget-dropdown-btn').click();
      [...widget.querySelectorAll('.widget-dropdown-menu button')].find(b => b.textContent.includes('Python')).click();
      getActiveEditor().querySelector('textarea').focus();
    });
    await key('Z', ['control']);
    assert.equal(await run(() => getActiveEditor().querySelector('.code-widget .widget-dropdown-btn span')?.textContent), 'JavaScript');
    await key('Y', ['control']);
    assert.equal(await run(() => getActiveEditor().querySelector('.code-widget .widget-dropdown-btn span')?.textContent), 'Python');
    await reload();
    assert.equal(await run(() => getActiveEditor().querySelector('textarea')?.value), 'const valor = 3;');
  });
  await check('Menciones al renombrar pestaña', async () => {
    const updatedChip = await run(() => {
      createNewTab();
      const target = getActiveTab();
      target.title = 'destino.txt';
      createNewTab();
      const ed = getActiveEditor();
      ed.innerHTML = `<div>Ir a <span class="tab-mention-chip" contenteditable="false" data-target-tab-id="${target.id}" onclick="openMentionedTab('${target.id}')">@destino.txt</span></div>`;
      handleLiveSheetInput(true);
      const sourceTab = getActiveTab();
      appState.renamingTabId = target.id;
      document.getElementById('renameTabInput').value = 'nuevo-destino.md';
      confirmRenameTab();
      appState.renamingTabId = null;
      switchTab(sourceTab.id);
      return getActiveEditor().querySelector('.tab-mention-chip')?.textContent || '';
    });
    assert.equal(updatedChip, '@nuevo-destino.md');
  });
  await check('Borrar math-widget con Backspace y deshacer', async () => {
    await run(() => {
      createNewTab();
      const ed = getActiveEditor();
      ed.focus();
      insertMathWidgetInSheet('x^2', 'math');
      const div = ed.querySelector('.math-widget').nextElementSibling;
      ed.focus();
      getSelection().setBaseAndExtent(div, 0, div, 0);
      saveCurrentSelection();
      scheduleHistorySnapshot(getActiveTab().id, true);
    });
    await key('Backspace');
    assert.equal(await run(() => getActiveEditor().querySelectorAll('.math-widget').length), 0);
    await key('Z', ['control']);
    assert.equal(await run(() => getActiveEditor().querySelectorAll('.math-widget').length), 1);
  });
  await check('Insertar tabla usa caret guardado tras perder foco', async () => {
    const tableOrder = await run(() => {
      createNewTab();
      const ed = getActiveEditor();
      ed.innerHTML = '<div>uno</div><div>dos</div><div>tres</div>';
      ed.focus();
      const t = ed.children[1].firstChild;
      getSelection().setBaseAndExtent(t, 3, t, 3);
      saveCurrentSelection();
      document.body.focus();
      insertTableInSheet();
      return Array.from(ed.children).map(el => el.classList.contains('table-widget') ? 'TABLE' : el.textContent);
    });
    assert.equal(tableOrder.includes('TABLE'), true);
    assert.ok(tableOrder.indexOf('TABLE') > tableOrder.indexOf('uno'));
  });
  await check('Autocompletado Unicode y resguardo multi-nodo', async () => {
    const acResult = await run(() => {
      appState.wordAutocomplete = true;
      createNewTab();
      const ed = getActiveEditor();
      ed.innerHTML = '<div>niño</div><div>niñ</div>';
      ed.focus();
      const t1 = ed.children[1].firstChild;
      getSelection().setBaseAndExtent(t1, 3, t1, 3);
      saveCurrentSelection();
      evaluateWordAutocompleteAtCaret();
      const unicodeOpen = wordAcState.open;
      const unicodeItems = [...wordAcState.items];
      ed.innerHTML = '<div>Javier ierno</div><div><b>Jav</b>ier</div>';
      const ierNode = ed.children[1].lastChild;
      ed.focus();
      getSelection().setBaseAndExtent(ierNode, 3, ierNode, 3);
      saveCurrentSelection();
      evaluateWordAutocompleteAtCaret();
      const splitNodeBlocked = !wordAcState.open;
      closeWordAutocomplete();
      return { unicodeOpen, unicodeItems, splitNodeBlocked };
    });
    assert.equal(acResult.unicodeOpen, true);
    assert.ok(acResult.unicodeItems.includes('niño'));
    assert.equal(acResult.splitNodeBlocked, true);
  });
  await check('Mayúsculas preserva formato HTML y funciona en bloque de código', async () => {
    const caseRes = await run(() => {
      createNewTab();
      const ed = getActiveEditor();
      ed.innerHTML = '<div><b>hola</b> <i>mundo</i></div>';
      ed.focus();
      const bText = ed.querySelector('b').firstChild;
      const iText = ed.querySelector('i').firstChild;
      const r = document.createRange();
      r.setStart(bText, 2);
      r.setEnd(iText, 4);
      const sel = getSelection();
      sel.removeAllRanges();
      sel.addRange(r);
      saveCurrentSelection();
      transformSelectionCase('upper');
      const upperHtml = ed.firstElementChild.innerHTML;
      undoEdit();
      const undoneHtml = ed.firstElementChild.innerHTML;

      createNewTab();
      insertCodeWidgetWithLang('javascript');
      const ed2 = getActiveEditor();
      const ta = ed2.querySelector('.code-widget textarea.code-input-layer');
      ta.value = 'const foo = 1;';
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      ta.focus();
      ta.setSelectionRange(6, 9);
      document.body.focus();
      transformSelectionCase('upper');
      const codeUpper = ed2.querySelector('.code-widget textarea.code-input-layer').value;
      undoEdit();
      const codeUndone = ed2.querySelector('.code-widget textarea.code-input-layer').value;
      return { upperHtml, undoneHtml, codeUpper, codeUndone };
    });
    assert.equal(caseRes.upperHtml, '<b>hoLA</b> <i>MUNDo</i>');
    assert.equal(caseRes.undoneHtml, '<b>hola</b> <i>mundo</i>');
    assert.equal(caseRes.codeUpper, 'const FOO = 1;');
    assert.equal(caseRes.codeUndone, 'const foo = 1;');
  });
  assert.deepEqual(errors, []);
};
