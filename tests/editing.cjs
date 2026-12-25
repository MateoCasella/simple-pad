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
  await check('REQ-01: Borrar línea 1 vacía sobre los 4 tipos de widget con Backspace/Delete y deshacer/rehacer', async () => {
    const types = [
      { sel: '.table-widget', insert: () => insertTableInSheet() },
      { sel: '.diagram-widget', insert: () => insertDiagramInSheet() },
      { sel: '.code-widget', insert: () => insertCodeWidgetWithLang('javascript') },
      { sel: '.math-widget', insert: () => insertMathWidgetInSheet('x^2', 'math') }
    ];
    for (const delKey of ['Delete', 'Backspace']) {
      for (const item of types) {
        await run((sel) => {
          createNewTab();
          const ed = getActiveEditor();
          ed.focus();
          if (sel === '.table-widget') insertTableInSheet();
          else if (sel === '.diagram-widget') insertDiagramInSheet();
          else if (sel === '.code-widget') insertCodeWidgetWithLang('javascript');
          else if (sel === '.math-widget') insertMathWidgetInSheet('x^2', 'math');
          const w = ed.querySelector(sel);
          while (w.previousSibling) w.previousSibling.remove();
          const line1 = document.createElement('div');
          line1.innerHTML = '<br>';
          ed.insertBefore(line1, w);
          handleLiveSheetInput(true);
          flushPendingHistory(getActiveTab().id);
          recordHistorySnapshotNow(getActiveTab().id, ed.innerHTML);
          ed.focus();
          const r = document.createRange();
          r.setStart(line1, 0);
          r.collapse(true);
          getSelection().removeAllRanges();
          getSelection().addRange(r);
          saveCurrentSelection();
        }, item.sel);
        await key(delKey);
        const afterDel = await run((sel) => {
          const ed = getActiveEditor();
          return {
            count: ed.querySelectorAll(sel).length,
            firstIsWidget: Boolean(ed.firstElementChild && ed.firstElementChild.matches(sel))
          };
        }, item.sel);
        assert.equal(afterDel.count, 1, `${item.sel} con ${delKey} no debe borrar el widget`);
        assert.equal(afterDel.firstIsWidget, true, `${item.sel} debe quedar como primer hijo tras ${delKey}`);

        await key('Z', ['control']);
        const afterUndo = await run((sel) => {
          const ed = getActiveEditor();
          return {
            count: ed.querySelectorAll(sel).length,
            firstTag: ed.firstElementChild ? ed.firstElementChild.tagName : null,
            firstIsWidget: Boolean(ed.firstElementChild && ed.firstElementChild.matches(sel))
          };
        }, item.sel);
        assert.equal(afterUndo.count, 1, `${item.sel} tras Ctrl+Z debe conservar el widget`);
        assert.equal(afterUndo.firstIsWidget, false, `${item.sel} tras Ctrl+Z debe restaurar línea 1`);
        assert.equal(afterUndo.firstTag, 'DIV', `${item.sel} tras Ctrl+Z debe restaurar DIV de línea 1`);

        await key('Y', ['control']);
        const afterRedo = await run((sel) => {
          const ed = getActiveEditor();
          return {
            count: ed.querySelectorAll(sel).length,
            firstIsWidget: Boolean(ed.firstElementChild && ed.firstElementChild.matches(sel))
          };
        }, item.sel);
        assert.equal(afterRedo.count, 1, `${item.sel} tras Ctrl+Y debe conservar el widget`);
        assert.equal(afterRedo.firstIsWidget, true, `${item.sel} tras Ctrl+Y debe reaplicar borrado de línea 1`);
      }
    }
  });
  await check('REQ-01: Borrar texto escrito en línea 1 (DIV y nodo de texto suelto) y línea intermedia/no vacía', async () => {
    // Caso DIV con texto 'Hola' sobre tabla
    await run(() => {
      createNewTab();
      const ed = getActiveEditor();
      ed.focus();
      insertTableInSheet();
      const w = ed.querySelector('.table-widget');
      while (w.previousSibling) w.previousSibling.remove();
      const line1 = document.createElement('div');
      line1.textContent = 'Hola';
      ed.insertBefore(line1, w);
      ed.focus();
      const r = document.createRange();
      r.setStart(line1.firstChild, 4);
      r.collapse(true);
      getSelection().removeAllRanges();
      getSelection().addRange(r);
    });
    for (let i = 0; i < 5; i++) await key('Backspace');
    const divRes = await run(() => ({
      count: getActiveEditor().querySelectorAll('.table-widget').length,
      firstIsWidget: Boolean(getActiveEditor().firstElementChild?.classList.contains('table-widget'))
    }));
    assert.deepEqual(divRes, { count: 1, firstIsWidget: true });

    // Caso nodo de texto suelto 'Hola' directo en el editor sobre tabla
    await run(() => {
      createNewTab();
      const ed = getActiveEditor();
      ed.focus();
      insertTableInSheet();
      const w = ed.querySelector('.table-widget');
      while (w.previousSibling) w.previousSibling.remove();
      const txt = document.createTextNode('Hola');
      ed.insertBefore(txt, w);
      ed.focus();
      const r = document.createRange();
      r.setStart(txt, 4);
      r.collapse(true);
      getSelection().removeAllRanges();
      getSelection().addRange(r);
    });
    for (let i = 0; i < 5; i++) await key('Backspace');
    const bareRes = await run(() => ({
      count: getActiveEditor().querySelectorAll('.table-widget').length,
      firstIsWidget: Boolean(getActiveEditor().firstElementChild?.classList.contains('table-widget')),
      hasLeadingBr: Boolean(getActiveEditor().firstChild && getActiveEditor().firstChild.nodeName === 'BR')
    }));
    assert.deepEqual(bareRes, { count: 1, firstIsWidget: true, hasLeadingBr: false });

    // Línea 2 vacía entre 'Arriba' y tabla + Delete
    await run(() => {
      createNewTab();
      const ed = getActiveEditor();
      ed.focus();
      insertTableInSheet();
      const w = ed.querySelector('.table-widget');
      while (w.previousSibling) w.previousSibling.remove();
      const top = document.createElement('div');
      top.textContent = 'Arriba';
      const empty = document.createElement('div');
      empty.innerHTML = '<br>';
      ed.insertBefore(top, w);
      ed.insertBefore(empty, w);
      ed.focus();
      const r = document.createRange();
      r.setStart(empty, 0);
      r.collapse(true);
      getSelection().removeAllRanges();
      getSelection().addRange(r);
    });
    await key('Delete');
    const midRes = await run(() => {
      const ed = getActiveEditor();
      const sel = getSelection();
      return {
        tableCount: ed.querySelectorAll('.table-widget').length,
        children: Array.from(ed.children).slice(0, 2).map(el => el.classList.contains('table-widget') ? 'TABLE' : el.textContent),
        caretText: sel.anchorNode ? (sel.anchorNode.nodeType === 3 ? sel.anchorNode.nodeValue : sel.anchorNode.textContent) : ''
      };
    });
    assert.equal(midRes.tableCount, 1);
    assert.deepEqual(midRes.children, ['Arriba', 'TABLE']);
    assert.equal(midRes.caretText, 'Arriba');

    // Línea 1 no vacía sobre tabla + Delete al final preserva texto y tabla
    await run(() => {
      createNewTab();
      const ed = getActiveEditor();
      ed.focus();
      insertTableInSheet();
      const w = ed.querySelector('.table-widget');
      while (w.previousSibling) w.previousSibling.remove();
      const line1 = document.createElement('div');
      line1.textContent = 'Hola';
      ed.insertBefore(line1, w);
      ed.focus();
      const r = document.createRange();
      r.setStart(line1.firstChild, 4);
      r.collapse(true);
      getSelection().removeAllRanges();
      getSelection().addRange(r);
    });
    await key('Delete');
    const nonEmptyRes = await run(() => {
      const ed = getActiveEditor();
      return {
        tableCount: ed.querySelectorAll('.table-widget').length,
        firstText: ed.firstElementChild?.textContent || ''
      };
    });
    assert.deepEqual(nonEmptyRes, { tableCount: 1, firstText: 'Hola' });
  });
  await check('REQ-01: Reinsertar línea arriba con ArrowUp, dead caret y clic en padding superior', async () => {
    const widgetSetups = [
      { sel: '.table-widget', focus: (w) => w.querySelector('th[contenteditable]').focus() },
      { sel: '.code-widget', focus: (w) => { const ta = w.querySelector('textarea.code-input-layer'); ta.value = 'linea 1\nlinea 2'; ta.focus(); ta.setSelectionRange(0, 0); } },
      { sel: '.math-widget', focus: (w) => { const ta = w.querySelector('textarea.math-input-layer'); ta.value = 'x+1\ny+2'; ta.focus(); ta.setSelectionRange(0, 0); } },
      { sel: '.diagram-widget', focus: (w) => { if (!w.hasAttribute('tabindex')) w.setAttribute('tabindex', '-1'); w.focus({ preventScroll: true }); } }
    ];
    for (const item of widgetSetups) {
      await run((sel) => {
        createNewTab();
        const ed = getActiveEditor();
        ed.focus();
        if (sel === '.table-widget') insertTableInSheet();
        else if (sel === '.code-widget') insertCodeWidgetWithLang('javascript');
        else if (sel === '.math-widget') insertMathWidgetInSheet('x+1', 'math');
        else if (sel === '.diagram-widget') insertDiagramInSheet();
        const w = ed.querySelector(sel);
        while (w.previousSibling) w.previousSibling.remove();
        if (sel === '.table-widget') w.querySelector('th[contenteditable]').focus();
        else if (sel === '.code-widget') { const ta = w.querySelector('textarea.code-input-layer'); ta.value = 'linea 1\nlinea 2'; ta.focus(); ta.setSelectionRange(0, 0); }
        else if (sel === '.math-widget') { const ta = w.querySelector('textarea.math-input-layer'); ta.value = 'x+1\ny+2'; ta.focus(); ta.setSelectionRange(0, 0); }
        else { if (!w.hasAttribute('tabindex')) w.setAttribute('tabindex', '-1'); w.focus({ preventScroll: true }); }
      }, item.sel);
      await key('Up');
      const res = await run((sel) => {
        const ed = getActiveEditor();
        return {
          count: ed.querySelectorAll(sel).length,
          firstIsDiv: Boolean(ed.firstElementChild && ed.firstElementChild.tagName === 'DIV' && !ed.firstElementChild.matches(sel)),
          secondIsWidget: Boolean(ed.children[1] && ed.children[1].matches(sel))
        };
      }, item.sel);
      assert.deepEqual(res, { count: 1, firstIsDiv: true, secondIsWidget: true }, `ArrowUp en ${item.sel}`);
    }

    // ArrowUp en línea 2 de code-widget NO debe insertar línea arriba
    await run(() => {
      createNewTab();
      const ed = getActiveEditor();
      ed.focus();
      insertCodeWidgetWithLang('javascript');
      const w = ed.querySelector('.code-widget');
      while (w.previousSibling) w.previousSibling.remove();
      const ta = w.querySelector('textarea.code-input-layer');
      ta.value = 'linea 1\nlinea 2';
      ta.focus();
      ta.setSelectionRange(10, 10);
    });
    await key('Up');
    const staysInCode = await run(() => getActiveEditor().firstElementChild?.classList.contains('code-widget'));
    assert.equal(staysInCode, true);

    // Dead caret (editor, 0) + Enter inserta línea arriba
    await run(() => {
      createNewTab();
      const ed = getActiveEditor();
      ed.focus();
      insertTableInSheet();
      const w = ed.querySelector('.table-widget');
      while (w.previousSibling) w.previousSibling.remove();
      ed.focus();
      const r = document.createRange();
      r.setStart(ed, 0);
      r.collapse(true);
      getSelection().removeAllRanges();
      getSelection().addRange(r);
    });
    await key('Enter');
    const deadCaretRes = await run(() => ({
      firstIsDiv: Boolean(getActiveEditor().firstElementChild?.tagName === 'DIV' && !getActiveEditor().firstElementChild?.classList.contains('table-widget')),
      secondIsTable: Boolean(getActiveEditor().children[1]?.classList.contains('table-widget'))
    }));
    assert.deepEqual(deadCaretRes, { firstIsDiv: true, secondIsTable: true });

    // Clic en padding superior del editor reinserta línea arriba
    const topClickRes = await run(() => {
      createNewTab();
      const ed = getActiveEditor();
      ed.focus();
      insertTableInSheet();
      const w = ed.querySelector('.table-widget');
      while (w.previousSibling) w.previousSibling.remove();
      const rect = w.getBoundingClientRect();
      ed.dispatchEvent(new MouseEvent('mousedown', { button: 0, clientX: rect.left + 10, clientY: rect.top - 2, bubbles: true, cancelable: true }));
      return {
        firstIsDiv: Boolean(ed.firstElementChild?.tagName === 'DIV' && !ed.firstElementChild?.classList.contains('table-widget')),
        secondIsTable: Boolean(ed.children[1]?.classList.contains('table-widget'))
      };
    });
    assert.deepEqual(topClickRes, { firstIsDiv: true, secondIsTable: true });
  });
  await check('REQ-01: Vista dividida, ida y vuelta Markdown y bloqueo de repetición', async () => {
    try {
      await run(() => {
        if (!appState.splitView) toggleSplitView();
        selectEditingPane(true);
        createNewTab();
        const ed = document.getElementById('splitSheetEditor');
        ed.focus();
        insertTableInSheet();
        const w = ed.querySelector('.table-widget');
        while (w.previousSibling) w.previousSibling.remove();
        const line1 = document.createElement('div');
        line1.innerHTML = '<br>';
        ed.insertBefore(line1, w);
        handleLiveSheetInput(true);
        flushPendingHistory(getActiveTab().id);
        recordHistorySnapshotNow(getActiveTab().id, ed.innerHTML);
        ed.focus();
        const r = document.createRange();
        r.setStart(line1, 0);
        r.collapse(true);
        getSelection().removeAllRanges();
        getSelection().addRange(r);
      });
      await key('Delete');
      const splitAfterDel = await run(() => {
        const ed = document.getElementById('splitSheetEditor');
        return Boolean(ed.firstElementChild?.classList.contains('table-widget'));
      });
      assert.equal(splitAfterDel, true);
      await key('Z', ['control']);
      const splitAfterUndo = await run(() => {
        const ed = document.getElementById('splitSheetEditor');
        return {
          firstIsDiv: Boolean(ed.firstElementChild?.tagName === 'DIV' && !ed.firstElementChild?.classList.contains('table-widget')),
          tableCount: ed.querySelectorAll('.table-widget').length
        };
      });
      assert.deepEqual(splitAfterUndo, { firstIsDiv: true, tableCount: 1 });
      await key('Y', ['control']);
      const splitTopClick = await run(() => {
        const ed = document.getElementById('splitSheetEditor');
        const w = ed.querySelector('.table-widget');
        const rect = w.getBoundingClientRect();
        ed.dispatchEvent(new MouseEvent('mousedown', { button: 0, clientX: rect.left + 10, clientY: rect.top - 2, bubbles: true, cancelable: true }));
        return Boolean(ed.firstElementChild?.tagName === 'DIV' && !ed.firstElementChild?.classList.contains('table-widget'));
      });
      assert.equal(splitTopClick, true);
    } finally {
      await run(() => {
        if (appState.splitView) toggleSplitView();
        selectEditingPane(false);
      });
    }

    // Ida y vuelta Markdown con widget como primer hijo
    for (const sel of ['.table-widget', '.code-widget', '.math-widget', '.diagram-widget']) {
      const ok = await run((widgetSel) => {
        createNewTab();
        const ed = getActiveEditor();
        ed.focus();
        if (widgetSel === '.table-widget') insertTableInSheet();
        else if (widgetSel === '.code-widget') insertCodeWidgetWithLang('javascript');
        else if (widgetSel === '.math-widget') insertMathWidgetInSheet('x^2', 'math');
        else if (widgetSel === '.diagram-widget') insertDiagramInSheet();
        const w = ed.querySelector(widgetSel);
        while (w.previousSibling) w.previousSibling.remove();
        const md = convertTabHtmlToMarkdown(ed.innerHTML, 'test-req01');
        const backHtml = convertMarkdownToTabHtml(md);
        const box = document.createElement('div');
        box.innerHTML = backHtml;
        return Boolean(box.querySelector(widgetSel));
      }, sel);
      assert.equal(ok, true, `Roundtrip Markdown falló para ${sel} como primer hijo`);
    }

    // Bloqueo de repetición (repeat: true) en borrado de widget y diagrama
    const repeatRes = await run(() => {
      createNewTab();
      const ed = getActiveEditor();
      ed.focus();
      insertTableInSheet();
      const w = ed.querySelector('.table-widget');
      while (w.previousSibling) w.previousSibling.remove();
      const after = document.createElement('div');
      after.innerHTML = '<br>';
      ed.appendChild(after);
      ed.focus();
      const r = document.createRange();
      r.setStart(after, 0);
      r.collapse(true);
      getSelection().removeAllRanges();
      getSelection().addRange(r);
      ed.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true, cancelable: true, repeat: true }));
      const tableSurvived = ed.querySelectorAll('.table-widget').length === 1;

      createNewTab();
      const ed2 = getActiveEditor();
      ed2.focus();
      insertDiagramInSheet();
      const dw = ed2.querySelector('.diagram-widget');
      const diagId = dw.dataset.diagramId;
      addShapeToDiagram(diagId, 'rect');
      const stBefore = parseDiagramState(dw);
      const shapeCountBefore = stBefore.shapes.length;
      setActiveDiagramFocus(diagId);
      const rt = getDiagramRuntime(diagId);
      rt.selectedShapeId = stBefore.shapes[0].id;
      document.body.focus();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true, cancelable: true, repeat: true }));
      const shapeCountAfter = parseDiagramState(ed2.querySelector('.diagram-widget')).shapes.length;
      return { tableSurvived, shapeCountBefore, shapeCountAfter };
    });
    assert.equal(repeatRes.tableSurvived, true);
    assert.equal(repeatRes.shapeCountAfter, repeatRes.shapeCountBefore);

    // Sanitización de HTML pegado (BUG-01): bloquea widgets falsificados, overlays fijos e img onerror, preservando formato legítimo
    const pasteSec = await run(async () => {
      window.__paste_xss_fired = 0;
      createNewTab();
      const ed = getActiveEditor();
      ed.focus();
      const sel = getSelection();
      const r = document.createRange();
      r.selectNodeContents(ed);
      r.collapse(true);
      sel.removeAllRanges();
      sel.addRange(r);
      const evilState = JSON.stringify({
        canvasW: 300, canvasH: 100,
        shapes: [{ id: 's1', type: 'rect', x: 10, y: 10, w: 120, h: 60, html: '<img src=x onerror=window.__paste_xss_fired++>' }],
        connectors: []
      }).replace(/"/g, '&quot;');
      const payloadHtml =
        `<div class="diagram-widget" contenteditable="false" data-diagram-id="diag-evil" data-state="${evilState}"></div>` +
        `<div style="position:fixed;inset:0;z-index:999999;background:red">OVERLAY</div>` +
        `<img src="http://127.0.0.1:1/beacon.png" onerror="window.__paste_xss_fired++">` +
        `<div><b>Seguro</b> <span style="background-color:#fef08a;color:#0f172a;">Resaltado</span></div>`;
      const transfer = new DataTransfer();
      transfer.setData('text/html', payloadHtml);
      transfer.setData('text/plain', 'OVERLAY Seguro Resaltado');
      const ev = new ClipboardEvent('paste', { clipboardData: transfer, bubbles: true, cancelable: true });
      ed.dispatchEvent(ev);
      await new Promise(resolve => setTimeout(resolve, 60));
      const html = ed.innerHTML;
      const fixedEls = [...ed.querySelectorAll('*')].filter(el => el.style.position === 'fixed' || el.style.zIndex === '999999');
      return {
        defaultPrevented: ev.defaultPrevented,
        xssFired: window.__paste_xss_fired,
        hasEvilWidget: Boolean(ed.querySelector('.diagram-widget, [data-state]')),
        hasImg: Boolean(ed.querySelector('img')),
        fixedCount: fixedEls.length,
        hasBold: html.includes('<b>Seguro</b>'),
        hasHighlight: html.includes('hl-yellow') || html.includes('background-color:#fef08a') || html.includes('background-color: rgb(254, 240, 138)')
      };
    });
    assert.deepEqual(pasteSec, {
      defaultPrevented: true,
      xssFired: 0,
      hasEvilWidget: false,
      hasImg: false,
      fixedCount: 0,
      hasBold: true,
      hasHighlight: true
    }, 'handleEditorPaste debe sanitizar payloads XSS/overlay/img y conservar formato legítimo');

    // BUG-12: paleta de comandos huérfana tras cambiar pestaña en Vista Dividida no muta la nueva pestaña
    const cmdStale = await run(() => {
      createNewTab();
      const firstId = getActiveTab().id;
      createNewTab();
      const secondId = getActiveTab().id;
      switchTab(firstId);
      const ed = getActiveEditor();
      ed.innerHTML = '<div>/tabla</div>';
      const tn = ed.firstChild.firstChild;
      ed.focus();
      getSelection().setBaseAndExtent(tn, 6, tn, 6);
      saveCurrentSelection();
      evaluateCommandPaletteAtCaret();
      const wasOpen = cmdPaletteState.open;
      toggleSplitView(true);
      selectSplitTab(secondId);
      const closedOnSwitch = !cmdPaletteState.open;
      // Simular estado obsoleto forzado
      const orphan = document.createElement('div');
      orphan.textContent = '/tabla';
      const orphanRange = document.createRange();
      orphanRange.setStart(orphan.firstChild, 0);
      orphanRange.setEnd(orphan.firstChild, 6);
      cmdPaletteState.open = true;
      cmdPaletteState.items = [{ id: 'tabla', run: () => insertTableInSheet() }];
      cmdPaletteState.commandRange = orphanRange;
      executeCommandPaletteItem(0);
      const tablesInserted = getActiveEditor().querySelectorAll('.table-widget').length;
      toggleSplitView(false);
      return { wasOpen, closedOnSwitch, tablesInserted };
    });
    assert.deepEqual(cmdStale, { wasOpen: true, closedOnSwitch: true, tablesInserted: 0 }, 'BUG-12');

    // BUG-13: wordAutocompletePopup se cierra al hacer clic fuera o mover el cursor
    const acStale = await run(() => {
      createNewTab();
      const ed = getActiveEditor();
      ed.innerHTML = '<div>Arquitectura</div><div>Arq</div>';
      const target = ed.lastChild.firstChild;
      ed.focus();
      getSelection().setBaseAndExtent(target, 3, target, 3);
      saveCurrentSelection();
      evaluateWordAutocompleteAtCaret();
      const openBefore = wordAcState.open;
      document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
      const closedAfterOutsideClick = !wordAcState.open;
      ed.focus();
      getSelection().setBaseAndExtent(target, 3, target, 3);
      saveCurrentSelection();
      evaluateWordAutocompleteAtCaret();
      getSelection().collapse(ed.firstChild.firstChild, 0);
      document.dispatchEvent(new Event('selectionchange'));
      const closedAfterCaretMove = !wordAcState.open;
      return { openBefore, closedAfterOutsideClick, closedAfterCaretMove };
    });
    assert.deepEqual(acStale, { openBefore: true, closedAfterOutsideClick: true, closedAfterCaretMove: true }, 'BUG-13');

    // BUG-14: Backspace con selección cruzando celda de tabla no destruye la tabla y reconoce inicio en inline tag
    const tableGuard = await run(() => {
      createNewTab();
      const ed = getActiveEditor();
      ed.innerHTML = '<div>Antes</div>';
      insertTableInSheet();
      const tbl = ed.querySelector('.table-widget');
      const td = tbl.querySelector('td');
      td.textContent = 'Celda';
      const r = document.createRange();
      r.setStart(ed.firstChild.firstChild, 2);
      r.setEnd(td.firstChild, 3);
      getSelection().removeAllRanges();
      getSelection().addRange(r);
      ed.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true, cancelable: true }));
      const tableSurvived = ed.contains(tbl);
      const cellText = td.textContent;
      return { tableSurvived, cellText };
    });
    assert.deepEqual(tableGuard, { tableSurvived: true, cellText: 'da' }, 'BUG-14');

    // BUG-15: highlight mixto aplica resaltado uniforme; des-resaltar no deja #0f172a; colapsado preserva texto resaltado
    const hlRes = await run(() => {
      createNewTab();
      const ed = getActiveEditor();
      ed.innerHTML = '<div><span style="background-color:#fef08a;color:#0f172a;">Hi</span> mid end</div>';
      ed.focus();
      const r = document.createRange();
      r.setStart(ed.firstChild.querySelector('span').firstChild, 0);
      r.setEnd(ed.firstChild.lastChild, ed.firstChild.lastChild.length);
      getSelection().removeAllRanges();
      getSelection().addRange(r);
      saveCurrentSelection();
      applyDirectFormat('highlight');
      const allColoredAfter = [...ed.firstChild.querySelectorAll('span')].filter(s => s.style.backgroundColor).map(s => s.textContent).join('');
      // Colapsado dentro del span resaltado no borra la frase existente
      const hlSpan = ed.firstChild.querySelector('span');
      const colR = document.createRange();
      colR.setStart(hlSpan.firstChild, hlSpan.firstChild.length);
      colR.collapse(true);
      getSelection().removeAllRanges();
      getSelection().addRange(colR);
      saveCurrentSelection();
      applyDirectFormat('highlight');
      const keptSpanBg = Boolean(hlSpan.style.backgroundColor);
      // Des-resaltar un span existente no deja color:#0f172a sin fondo
      ed.innerHTML = '<div><span style="background-color:#fef08a;color:#0f172a;">Uno</span></div>';
      const uSpan = ed.firstChild.querySelector('span');
      uSpan.style.backgroundColor = 'transparent';
      normalizeHighlightsInEditor(ed);
      const hasDarkLeftover = ed.innerHTML.includes('#0f172a') || ed.innerHTML.includes('rgb(15, 23, 42)');
      return { allColoredAfter, keptSpanBg, hasDarkLeftover };
    });
    assert.deepEqual(hlRes, { allColoredAfter: 'Hi mid end', keptSpanBg: true, hasDarkLeftover: false }, 'BUG-15');

    // BUG-16: transformSelectionCase persiste en data-state de tabla y figura
    const casePersist = await run(() => {
      createNewTab();
      insertTableInSheet();
      const ed = getActiveEditor();
      const tbl = ed.querySelector('.table-widget');
      const td = tbl.querySelector('td');
      td.textContent = 'hola';
      saveTableStateFromDOM(tbl);
      const r = document.createRange();
      r.selectNodeContents(td.firstChild);
      getSelection().removeAllRanges();
      getSelection().addRange(r);
      saveCurrentSelection();
      transformSelectionCase('upper');
      const tableStateCell = parseTableState(tbl).rows[0][0];

      insertDiagramInSheet();
      const diag = ed.querySelector('.diagram-widget');
      const shape = diag.querySelector('.diagram-shape');
      const shId = shape.dataset.shapeId;
      const st = parseDiagramState(diag);
      st.shapes.find(s => s.id === shId).html = '<div>abc</div>';
      saveDiagramState(diag, st);
      mountDiagramWidget(diag);
      enterShapeTextEditing(diag.dataset.diagramId, shId);
      const shapeText = diag.querySelector(`.diagram-shape[data-shape-id="${shId}"] .diagram-shape-text`);
      const r2 = document.createRange();
      r2.selectNodeContents(shapeText.firstChild.firstChild);
      getSelection().removeAllRanges();
      getSelection().addRange(r2);
      saveCurrentSelection();
      transformSelectionCase('upper');
      const diagStateText = parseDiagramState(diag).shapes.find(s => s.id === shId).html;
      return { tableStateCell, diagHasUpper: diagStateText.includes('ABC') };
    });
    assert.deepEqual(casePersist, { tableStateCell: 'HOLA', diagHasUpper: true }, 'BUG-16');

    const mediaEditing = await run(() => {
      // BUG-40: viewport clamping and vertical flip on popups
      createNewTab();
      const ed = getActiveEditor();
      const bottom = document.createElement('div');
      bottom.style.cssText = 'position:fixed;bottom:4px;right:4px;width:4px;height:18px;';
      bottom.innerHTML = '<br>';
      ed.appendChild(bottom);
      const rClamp = document.createRange();
      rClamp.setStart(bottom, 0);
      rClamp.collapse(true);
      renderCommandPalettePopup(rClamp);
      const cmdPop = document.getElementById('commandPalettePopup');
      const clampedLeft = parseFloat(cmdPop.style.left);
      const flippedTop = parseFloat(cmdPop.style.top);
      closeCommandPalette();
      bottom.remove();
      const bug40Ok = clampedLeft >= 8 && clampedLeft <= window.innerWidth - 8 && flippedTop < window.innerHeight - 24;

      // BUG-41: grapheme cluster count & /gu token estimate
      const bug41Ok = countVisualChars('👨‍👩‍👧‍👦') === 1 && countVisualChars('a🏳️‍🌈b') === 3 && estimateTokenCount('hola 👨‍👩‍👧‍👦') > 0;

      // BUG-42: multi-block & list-item direct size format
      ed.innerHTML = '<div>uno</div><div>dos</div><ul><li>a</li><li>b</li></ul>';
      const rMulti = document.createRange();
      rMulti.setStart(ed.children[0].firstChild, 0);
      rMulti.setEnd(ed.children[1].firstChild, 3);
      getSelection().removeAllRanges();
      getSelection().addRange(rMulti);
      applyDirectSizeFormat('grande');
      const ul = ed.querySelector('ul');
      const rLi = document.createRange();
      rLi.setStart(ul.children[0].firstChild, 0);
      rLi.setEnd(ul.children[1].firstChild, 1);
      getSelection().removeAllRanges();
      getSelection().addRange(rLi);
      applyDirectSizeFormat('grande');
      const bug42Ok = ed.children[0].classList.contains('txt-grande') &&
        ed.children[1].classList.contains('txt-grande') &&
        !ul.classList.contains('txt-grande') &&
        ul.children[0].classList.contains('txt-grande') &&
        ul.children[1].classList.contains('txt-grande');

      // BUG-43: refuse first-li indent and preserve list style class
      ed.innerHTML = '<ol class="list-alpha-style"><li>uno</li><li>dos</li><li>tres</li></ol>';
      const ol = ed.querySelector('ol');
      const rFirst = document.createRange();
      rFirst.setStart(ol.children[0].firstChild, 0);
      rFirst.collapse(true);
      getSelection().removeAllRanges();
      getSelection().addRange(rFirst);
      handleListTabIndent(false, ed);
      const refusedFirst = ol.querySelectorAll('ol').length === 0;
      const rTwo = document.createRange();
      rTwo.setStart(ol.children[1].firstChild, 0);
      rTwo.setEnd(ol.children[2].firstChild, 4);
      getSelection().removeAllRanges();
      getSelection().addRange(rTwo);
      handleListTabIndent(false, ed);
      const bug43Ok = refusedFirst && ol.querySelector('ol')?.children.length === 2 && ol.classList.contains('list-alpha-style');

      // BUG-44: closeAllMenus hides popups & modals sit above z-50
      document.getElementById('commandPalettePopup').classList.remove('hidden');
      document.getElementById('wordAutocompletePopup').classList.remove('hidden');
      document.getElementById('diagramContextMenu').classList.remove('hidden');
      closeAllMenus();
      const bug44Ok = document.getElementById('commandPalettePopup').classList.contains('hidden') &&
        document.getElementById('wordAutocompletePopup').classList.contains('hidden') &&
        document.getElementById('diagramContextMenu').classList.contains('hidden') &&
        ['renameTabModal', 'trashModal', 'globalSearchModal', 'shortcutsGuideModal', 'scienceCommandsModal']
          .every(id => Number(getComputedStyle(document.getElementById(id)).zIndex) >= 70);

      // BUG-45: splitSheetEditor style parity
      toggleSplitView(true);
      const live = document.getElementById('liveSheetEditor');
      const split = document.getElementById('splitSheetEditor');
      live.innerHTML = '<div class="txt-chico">a</div><div class="txt-grande">b</div>';
      split.innerHTML = '<div class="txt-chico">a</div><div class="txt-grande">b</div>';
      const bug45Ok = getComputedStyle(live.querySelector('.txt-chico')).fontSize === getComputedStyle(split.querySelector('.txt-chico')).fontSize &&
        getComputedStyle(live.querySelector('.txt-grande')).fontSize === getComputedStyle(split.querySelector('.txt-grande')).fontSize;
      toggleSplitView(false);

      // BUG-46: nested explicit list style classes win over defaults
      ed.innerHTML = '<ol><li>a<ol class="list-alpha-style"><li>b</li></ol></li></ol><ul><li>x<ul class="list-square-style"><li>y</li></ul></li></ul>';
      const bug46Ok = getComputedStyle(ed.querySelector('ol ol')).listStyleType === 'lower-alpha' &&
        getComputedStyle(ed.querySelector('ul ul')).listStyleType === 'square';

      return { bug40Ok, bug41Ok, bug42Ok, bug43Ok, bug44Ok, bug45Ok, bug46Ok };
    });
    assert.deepEqual(mediaEditing, {
      bug40Ok: true, bug41Ok: true, bug42Ok: true, bug43Ok: true, bug44Ok: true, bug45Ok: true, bug46Ok: true
    }, 'Regresiones Severidad Media en editing');
  });
  assert.deepEqual(errors, []);
};
