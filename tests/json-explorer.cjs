const assert = require('node:assert/strict');

module.exports = async ({ run, key, reload }) => {
  const inner = '{"items":[{"clave.especial":"\\u00E1","a\\"b[0]":-0}],"8":"ocho","1":"uno"}';
  const source = '{"result":{"descripcionEstado":"Activo","descripcionEstado":"Pendiente"},' +
    '"id":900719925474099312345,"monto":1.2300e+04,"payload":' + JSON.stringify(inner) +
    ',"literal":"[incompleto","__proto__":"texto","":true}';
  await run(data => {
    createNewTab();
    const editor = getActiveEditor();
    editor.replaceChildren(createJsonWidget(data));
    const widget = editor.firstElementChild;
    mountCodeWidget(widget);
    handleLiveSheetInput(true);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true, value: { writeText: async text => { window.lastJsonCopy = text; } }
    });
    widget.querySelector('.json-block-action[onclick*="showInnerJson"]').click();
    window.findJsonField = name => {
      const input = jsonReadingDialog.querySelector('[data-query]');
      input.value = name;
      input.dispatchEvent(new Event('input', {bubbles: true}));
    };
    window.jsonReadout = () => {
      const d = jsonReadingDialog;
      d.querySelector('[data-copy-path]').click();
      const path = window.lastJsonCopy;
      d.querySelector('[data-copy-value]').click();
      return [path, window.lastJsonCopy, d.querySelector('[data-count]').textContent];
    };
  }, source);
  assert.equal(await run(() => jsonReadingDialog.open), true);
  assert.deepEqual(await run(() => {
    findJsonField('DESCRIPCIONESTADO');
    const first = jsonReadout();
    jsonReadingDialog.querySelector('[data-next]').click();
    const second = jsonReadout();
    const numbers = Array.from(jsonReadingDialog.querySelectorAll('.json-node-ordinal'), el => el.textContent);
    return [first, second, numbers];
  }), [
    ['$.result.descripcionEstado','"Activo"','1/2'],
    ['$.result.descripcionEstado','"Pendiente"','2/2'], ['#1','#2']
  ]);
  const details = await run(() => {
    const read = name => { findJsonField(name); return jsonReadout().slice(0, 2); };
    return ['id','monto','clave.especial','a"b[0]','payload','literal','__proto__'].map(read);
  });
  assert.deepEqual(details, [
    ['$.id','900719925474099312345'], ['$.monto','1.2300e+04'],
    ['$.payload.items[0]["clave.especial"]','"\\u00E1"'],
    ['$.payload.items[0]["a\\"b[0]"]','-0'], ['$.payload',JSON.stringify(inner)],
    ['$.literal','"[incompleto"'], ['$.__proto__','"texto"']
  ]);
  assert.deepEqual(await run(() => {
    const d = jsonReadingDialog;
    findJsonField('campo_inexistente');
    const none = [d.querySelector('[data-count]').textContent, d.querySelector('[data-next]').disabled];
    findJsonField('');
    d.querySelector('[data-fold]').click();
    const folded = d.querySelectorAll('[role="treeitem"]').length;
    d.querySelector('[data-expand]').click();
    const key = Array.from(d.querySelectorAll('.json-node-key')).find(el => el.textContent === '""');
    key.click();
    return [none, folded, ...jsonReadout().slice(0, 2)];
  }), [['0/0', true], 1, '$[""]','true']);
  await run(() => {
    jsonReadingDialog.querySelector('[data-fold]').click();
    jsonReadingDialog.querySelector('[role="tree"]').focus();
  });
  await key('Right');
  await key('Down');
  assert.equal(await run(() => jsonReadingDialog.querySelector('[data-path]').textContent), '$.result');
  await key('Left');
  assert.equal(await run(() => jsonReadingDialog.querySelector('[data-path]').textContent), '$');
  const expanded = await run(() => {
    const d = jsonReadingDialog;
    d.querySelector('[data-mode="text"]').click();
    d.querySelector('[data-copy]').click();
    return [d.querySelector('pre').textContent, window.lastJsonCopy, getActiveEditor().querySelector('textarea').value];
  });
  assert.equal(expanded[0], expanded[1]);
  assert.equal(expanded[2], source);
  assert.ok(expanded[0].includes('900719925474099312345') && expanded[0].includes('1.2300e+04'));
  assert.equal(expanded[0].match(/"descripcionEstado"/g).length, 2);
  assert.ok(expanded[0].indexOf('"8":') < expanded[0].indexOf('"1":'));
  await key('F',['control']);
  assert.equal(await run(() => document.activeElement.hasAttribute('data-query')), true);
  await run(() => {
    jsonReadingDialog.close();
    const id = getActiveTab().id;
    createNewTab();
    getActiveEditor().textContent = 'panel izquierdo';
    handleLiveSheetInput(true);
    toggleSplitView(true);
    selectSplitTab(id);
    setLanguage('en');
    const right = document.getElementById('splitSheetEditor');
    right.focus();
    right.querySelector('.json-block-action[onclick*="showInnerJson"]').click();
  });
  assert.deepEqual(await run(() => {
    findJsonField('monto');
    return [jsonReadingDialog.querySelector('h2').textContent, jsonReadingDialog.querySelector('[data-copy-value]').textContent,
      ...jsonReadout().slice(0, 2), liveSheetEditor.textContent, splitSheetEditor.querySelector('textarea').value];
  }), ['Explore JSON','Copy value','$.monto','1.2300e+04','panel izquierdo',source]);
  assert.equal(await run(() => splitSheetEditor.querySelector('[data-json-action="explore"]').textContent), 'Explore JSON');
  assert.deepEqual(await run(async () => {
    const clipboard = navigator.clipboard;
    const saved = clipboard.writeText;
    clipboard.writeText = () => Promise.reject(new Error('clipboard unavailable'));
    try {
      jsonReadingDialog.querySelector('[data-copy-value]').click();
      await new Promise(done => setTimeout(done, 0));
      const field = jsonReadingDialog.querySelector('[data-manual-copy]');
      return [field.hidden, field.value.slice(field.selectionStart, field.selectionEnd)];
    } finally {
      clipboard.writeText = saved;
    }
  }), [false, '1.2300e+04']);

  const bulk = await run(() => {
    jsonReadingDialog.close();
    const source = JSON.stringify(Array.from({length: 4000}, (_, n) => ({id:n, evento:'ficticio'})));
    window.jsonBulkSource = source;
    const right = document.getElementById('splitSheetEditor');
    const textarea = right.querySelector('textarea');
    textarea.value = source;
    textarea.dispatchEvent(new Event('input', {bubbles:true}));
    right.querySelector('.json-block-action[onclick*="showInnerJson"]').click();
    const d = jsonReadingDialog;
    d.querySelector('[data-expand]').click();
    findJsonField('evento');
    d.querySelector('[data-previous]').click();
    return [d.querySelector('[data-count]').textContent, d.querySelector('[data-path]').textContent,
      d.querySelectorAll('[role="treeitem"]').length, d.querySelector('pre').textContent.length];
  });
  assert.deepEqual(bulk.slice(0, 2), ['4000/4000', '$[3999].evento']);
  assert.ok(bulk[2] > 1 && bulk[2] < 100, 'render only the visible tree rows');
  assert.equal(bulk[3], 0, 'defer large expanded text until requested');
  await run(() => {
    jsonReadingDialog.querySelector('[data-mode="text"]').click();
    jsonReadingDialog.querySelector('[data-copy]').click();
    if (JSON.parse(window.lastJsonCopy).length !== 4000) throw new Error('Large expanded JSON incomplete');
    jsonReadingDialog.close();
    toggleSplitView(false);
    setLanguage('es');
  });
  await reload();
  assert.equal(await run(() => getActiveTab().html.includes('json-tree-row')), false);
};
