const assert = require('node:assert/strict');

module.exports = async function testJsonAndScience({ run, reload, key }) {
  // Synthetic log with a string-encoded object, unrelated to any live record.
  const inner = '{"titulo":"Prueba ñ","vacio":" ","lista":[{"n":7}],"activo":false,"ruta":"C:\\\\local","literal":"dijo \\"hola\\""}';
  const source = '{"name":"ejemplo","result":' + JSON.stringify(inner) +
    ',"big":12345678901234567891,"2":"segundo","1":"primero","repetida":1,"repetida":2,"status":"ok"}';

  const pasted = await run(text => {
    createNewTab();
    const editor = getActiveEditor();
    editor.innerHTML='<div><br></div>'; editor.focus();
    getSelection().collapse(editor.firstChild, 0);
    const transfer = new DataTransfer();
    transfer.setData('text/plain', text);
    editor.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: transfer }));
    const widget = editor.querySelector('.code-widget');
    const code = widget.querySelector('textarea').value;
    widget.querySelectorAll('.json-block-action')[1].click();
    const dialog = document.getElementById('jsonReadingDialog');
    return { code, reading: dialog.querySelector('pre').textContent, open: dialog.open, note: getActiveTab().html };
  }, source);
  assert.equal(pasted.open, true);
  assert.match(pasted.code, /^\{\n  "name":/);
  assert.equal(JSON.parse(pasted.code).result, inner);
  assert.deepEqual(JSON.parse(pasted.reading).result, JSON.parse(inner));
  for (const representation of [pasted.code,pasted.reading]) {
    assert.ok(representation.includes('12345678901234567891'));
    assert.equal((representation.match(/"repetida":/g) || []).length, 2);
    assert.ok(representation.indexOf('"2":') < representation.indexOf('"1":'));
  }
  assert.ok(!pasted.note.includes('jsonReadingDialog'));
  const copied = await run(async () => {
    const descriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
    let copiedText;
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
      writeText: async text => { copiedText = text; }
    } });
    try {
      document.querySelector('#jsonReadingDialog [data-copy]').click();
      await Promise.resolve();
      return copiedText;
    } finally {
      if (descriptor) Object.defineProperty(navigator, 'clipboard', descriptor);
      else delete navigator.clipboard;
    }
  });
  assert.equal(copied, pasted.reading);
  await run(()=>document.getElementById('jsonReadingDialog').close());
  await reload();
  assert.equal(await run(()=>getActiveEditor().querySelector('textarea').value), pasted.code);
  const rest = await run(() => {
    const ed = getActiveEditor();
    const ta = ed.querySelector('textarea');
    ta.focus(); ta.select();
    const transfer = new DataTransfer();
    transfer.setData('text/plain','\uFEFF{"a":[],"b":{},"c":[1,2]}');
    const event = new ClipboardEvent('paste', { bubbles:true,cancelable:true,clipboardData:transfer });
    ta.dispatchEvent(event);
    const code = ta.value;
    ta.value='{"incompleto":';ta.dispatchEvent(new Event('input',{bubbles:true}));
    ed.querySelector('.json-block-action').click();
    const invalid=[ta.value,document.getElementById('notepadToastText').textContent];
    const none=expandJsonForReading('{"x":"[incompleto","{\\\"key\\\":1}":"false"}');
    const nested=JSON.stringify({data:JSON.stringify([JSON.stringify({v:0})])});
    return {code, intercepted:event.defaultPrevented, invalid, none:none.count, nested:JSON.parse(expandJsonForReading(nested).text)};
  });
  assert.equal(rest.intercepted,true);
  assert.equal(rest.code, '{\n  "a": [],\n  "b": {},\n  "c": [\n    1,\n    2\n  ]\n}');
  assert.equal(rest.invalid[0],'{"incompleto":');
  assert.match(rest.invalid[1],/JSON inv|Invalid JSON/);
  assert.equal(rest.none,0);
  assert.deepEqual(rest.nested,{data:[{v:0}]});
  const selected=await run(()=>{
    createNewTab();
    const ed=getActiveEditor();
    ed.innerHTML='<div>antes {"a":1} después</div>';ed.focus();
    const node=ed.firstChild.firstChild;
    getSelection().setBaseAndExtent(node,6,node,13);saveCurrentSelection();
    insertCodeWidgetWithLang('json');
    return {code:ed.querySelector('textarea').value, outside:[ed.firstChild.textContent,ed.lastChild.textContent]};
  });
  assert.deepEqual(selected,{code:'{\n  "a": 1\n}',outside:['antes ',' después']});
  const math=await run(()=>{
    createNewTab();const ed=getActiveEditor();ed.focus();insertMathWidgetInSheet('', 'math');
    const ta=ed.querySelector('textarea.math-input-layer');
    ta.value='x^2+1\nx^-2-3\n\\sqrt{\\frac{1}{2}}\n\\frac{\\sqrt[3]{8}}{2}';
    ta.dispatchEvent(new Event('input',{bubbles:true}));
    const preview=ed.querySelector('.math-preview-area');
    return {sup:[...preview.querySelectorAll('sup')].map(x=>x.textContent),
      fractions:preview.querySelectorAll('.math-frac').length, roots:preview.querySelectorAll('.math-sqrt').length,
      raw:preview.textContent.includes('\\sqrt')};
  });
  assert.deepEqual(math,{sup:['2','-2','3'],fractions:2,roots:2,raw:false});
  await key('F',['control']);
  assert.equal(await run(()=>document.activeElement.id),'findInput');

  // Reopen a historical copy of a linked log, then inspect its embedded field.
  const crossFeature = await run(async () => {
    const original = '{"result":"{\\"estado\\":\\"anterior\\"}"}';
    processOpenedFileContent('ejemplo.json', original, 'C:/prueba/ejemplo.json');
    const linked = getActiveTab();
    await noteVersions.open();
    await noteVersions.save();
    const savedVersion = document.getElementById('versionChoices').value;
    const historyDialog = document.getElementById('noteVersionsDialog');
    const closed = new Promise(resolve => historyDialog.addEventListener('close', resolve, {once: true}));
    historyDialog.close();
    await closed;
    const textarea = getActiveEditor().querySelector('.code-widget textarea');
    textarea.value = textarea.value.replace('anterior', 'actual');
    textarea.dispatchEvent(new Event('input', {bubbles:true}));
    await noteVersions.open();
    document.getElementById('versionChoices').value = savedVersion;
    await noteVersions.preview();
    document.getElementById('versionRestore').click();
    const copy = getActiveTab(), editor = getActiveEditor();
    editor.querySelectorAll('.json-block-action')[1].click();
    const dialog = document.getElementById('jsonReadingDialog');
    const query = dialog.querySelector('[data-query]');
    query.value = 'estado';
    query.dispatchEvent(new Event('input', {bubbles:true}));
    const matchedPath = dialog.querySelector('[data-path]').textContent;
    dialog.close();
    return {
      independent: copy.id !== linked.id && !copy.filePath, restored: JSON.parse(JSON.parse(editor.querySelector('textarea').value).result).estado,
      matchedPath, originalStatus: noteFileStatus(linked), stillEdited: linked.html.includes('actual')
    };
  });
  assert.deepEqual(crossFeature, {independent: true, restored: 'anterior', matchedPath: '$.result.estado',
    originalStatus: 'modified', stillEdited: true});

  const scienceBalanced = await run(() => {
    createNewTab();
    const ed = getActiveEditor();
    ed.focus();
    insertMathWidgetInSheet('', 'physics');
    const physToast = document.getElementById('notepadToastText').textContent;
    const widget = ed.querySelector('.math-widget');
    const ta = widget.querySelector('textarea.math-input-layer');
    ta.value = '\\matrix{\\frac{1}{2}, \\vec{x}; 0, 1}\n\\ce{SO4^{2-}}\n\\sum_{a_{1}}^{b_{2}}\nx^{\\frac{1}{2}}';
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    const preview = widget.querySelector('.math-preview-area');
    return {
      physToast,
      hasMatrix: Boolean(preview.querySelector('.math-matrix')),
      matrixHasFrac: Boolean(preview.querySelector('.math-matrix .math-frac')),
      matrixHasVec: Boolean(preview.querySelector('.math-matrix .math-vec')),
      hasRawBraces: /[{}]/.test(preview.textContent),
      supFrac: Boolean(preview.querySelector('sup .math-frac')),
      hasCeChargeSup: [...preview.querySelectorAll('sup')].some(el => el.textContent === '2-')
    };
  });
  assert.match(scienceBalanced.physToast, /física/i);
  assert.equal(scienceBalanced.hasMatrix, true);
  assert.equal(scienceBalanced.matrixHasFrac, true);
  assert.equal(scienceBalanced.matrixHasVec, true);
  assert.equal(scienceBalanced.hasRawBraces, false);
  assert.equal(scienceBalanced.supFrac, true);
  assert.equal(scienceBalanced.hasCeChargeSup, true);
};
