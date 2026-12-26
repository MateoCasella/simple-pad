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

  // BUG-17, BUG-18, BUG-19: química, recursión profunda, comentarios // en llaves, límites de palabra y !==
  const scienceAlta = await run(() => {
    const h2o = formatMathExpressionHtml('\\ce{H_2O}', 'chemistry');
    const iso = formatMathExpressionHtml('\\ce{^14_6C}', 'chemistry');
    const glucose = formatMathExpressionHtml('\\ce{C_6H_{12}O_6}', 'chemistry');
    const noNest = formatMathExpressionHtml('\\ce{a_{b2}}', 'chemistry');
    let deepOk = true;
    try {
      const deep = '\\frac{1}{'.repeat(200) + 'x' + '}'.repeat(200);
      formatMathExpressionHtml(deep, 'math');
    } catch (_) { deepOk = false; }
    const slashInFrac = formatMathExpressionHtml('\\frac{a}{b // c}', 'math');
    const topCmd = formatMathExpressionHtml('\\top \\total \\integral \\product \\pitchfork', 'math');
    const strictNeq = formatMathExpressionHtml('x !== y', 'math');
    return {
      h2o, iso, glucose,
      nestedSub: /<sub>[^<]*<sub>/i.test(noNest),
      deepOk,
      slashKept: slashInFrac.includes('b // c') && !slashInFrac.includes('italic ml-3'),
      topClean: !topCmd.includes('→p') && !topCmd.includes('→tal') && !topCmd.includes('∫egral') && !topCmd.includes('∏uct') && !topCmd.includes('πtchfork'),
      strictNeqOk: strictNeq.includes('!==') && !strictNeq.includes('≠=')
    };
  });
  assert.ok(scienceAlta.h2o.includes('H<sub>2</sub>O'), scienceAlta.h2o);
  assert.ok(scienceAlta.iso.includes('<sup>14</sup><sub>6</sub>C'), scienceAlta.iso);
  assert.ok(scienceAlta.glucose.includes('C<sub>6</sub>H<sub>12</sub>O<sub>6</sub>'), scienceAlta.glucose);
  assert.equal(scienceAlta.nestedSub, false);
  assert.equal(scienceAlta.deepOk, true);
  assert.equal(scienceAlta.slashKept, true, 'BUG-19 slash in \\frac');
  assert.equal(scienceAlta.topClean, true);
  assert.equal(scienceAlta.strictNeqOk, true);

  // BUG-20: sincronización scrollTop/scrollLeft en code-widget
  const codeScrollSync = await run(() => {
    createNewTab();
    insertCodeWidgetWithLang('javascript');
    const w = getActiveEditor().querySelector('.code-widget');
    const ta = w.querySelector('textarea.code-input-layer');
    const pre = w.querySelector('.code-highlight-layer');
    ta.style.height = '60px';
    ta.style.overflow = 'auto';
    pre.style.height = '60px';
    pre.style.overflow = 'auto';
    ta.style.whiteSpace = 'pre';
    pre.style.whiteSpace = 'pre';
    ta.value = Array.from({ length: 30 }, (_, i) => `const line${i} = "${'x'.repeat(80)}";`).join('\n');
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    ta.scrollTop = 24;
    ta.scrollLeft = 18;
    ta.dispatchEvent(new Event('scroll'));
    return { preTop: pre.scrollTop, preLeft: pre.scrollLeft, taTop: ta.scrollTop, taLeft: ta.scrollLeft };
  });
  assert.equal(codeScrollSync.preTop, codeScrollSync.taTop);
  assert.equal(codeScrollSync.preLeft, codeScrollSync.taLeft);

  // Regresiones Severidad Media (BUG-47 a BUG-52)
  const mediaScience = await run(() => {
    // BUG-47: jsonPasteOnSheet handles Text node target
    createNewTab();
    const ed = getActiveEditor();
    ed.innerHTML = '<div></div>';
    const tn = document.createTextNode('');
    ed.firstElementChild.appendChild(tn);
    const r = document.createRange();
    r.setStart(tn, 0); r.collapse(true);
    getSelection().removeAllRanges(); getSelection().addRange(r);
    let prevented = false;
    jsonPasteOnSheet({
      target: tn,
      clipboardData: { getData: t => t === 'text/plain' ? '{"a":1}' : '' },
      preventDefault: () => { prevented = true; }
    });
    const bug47Ok = prevented && Boolean(ed.querySelector('.code-widget'));

    // BUG-48: acceptScienceAutocomplete refuses invalid command slice
    createNewTab();
    insertMathWidgetInSheet('\\frac{1}{2}', 'math');
    const mw = getActiveEditor().querySelector('.math-widget');
    const mta = mw.querySelector('textarea.math-input-layer');
    mta.value = '\\frac{1}{2}';
    mta.setSelectionRange(9, 9);
    sciAcState.open = true;
    sciAcState.mathId = mw.dataset.mathId;
    sciAcState.textarea = mta;
    sciAcState.startIdx = 5;
    sciAcState.items = [{ cmd: '\\sqrt{x}', desc: 'sqrt' }];
    sciAcState.selectedIdx = 0;
    acceptScienceAutocomplete(0);
    const bug48Ok = mta.value === '\\frac{1}{2}';

    // BUG-49: toggleMathPreviewOnly records undo snapshot
    const beforePreview = parseMathWidgetState(mw).previewOnly;
    toggleMathPreviewOnly(mw.dataset.mathId);
    const afterPreview = parseMathWidgetState(getActiveEditor().querySelector('.math-widget')).previewOnly;
    undoEdit();
    const restoredPreview = parseMathWidgetState(getActiveEditor().querySelector('.math-widget')).previewOnly;
    const bug49Ok = beforePreview !== afterPreview && restoredPreview === beforePreview;

    // BUG-50: language-specific syntax highlighter
    const jsRegex = highlightCodeByLanguage('const r = /a"b/; const x = 1;', 'javascript');
    const jsMember = highlightCodeByLanguage('obj.return + return', 'javascript');
    const htmlApos = highlightCodeByLanguage("<p>Don't stop</p>", 'html');
    const sqlEsc = highlightCodeByLanguage("SELECT 'it''s' FROM t;", 'sql');
    const jsonSingle = highlightCodeByLanguage("{'a': 1}", 'json');
    const bug50Ok = jsRegex.includes('tok-str') &&
      !jsMember.includes('.<span class="tok-kw">return</span>') &&
      jsMember.includes('+ <span class="tok-kw">return</span>') &&
      !htmlApos.includes('tok-str">\' stop') &&
      sqlEsc.includes('<span class="tok-str">\'it\'\'s\'</span>') &&
      !jsonSingle.includes('tok-str">\'a\'');

    // BUG-51: Split View unique math/code dropdown IDs
    createNewTab();
    insertMathWidgetInSheet('x^2', 'math');
    insertCodeWidgetWithLang('javascript');
    handleLiveSheetInput(true);
    const tid = getActiveTab().id;
    toggleSplitView(true);
    selectSplitTab(tid);
    const ids = [...document.querySelectorAll('[id]')].map(el => el.id).filter(id => id.startsWith('codeLangMenu-') || id.startsWith('mathMenu-'));
    const bug51Ok = ids.length >= 2 && new Set(ids).size === ids.length;
    toggleSplitView(false);

    // BUG-52: .tok-kw and .tok-com match textarea glyph metrics
    const kw = document.createElement('span'); kw.className = 'tok-kw';
    const com = document.createElement('span'); com.className = 'tok-com';
    document.body.append(kw, com);
    const bug52Ok = getComputedStyle(kw).fontWeight === '400' && getComputedStyle(com).fontStyle === 'normal';
    kw.remove(); com.remove();

    return { bug47Ok, bug48Ok, bug49Ok, bug50Ok, bug51Ok, bug52Ok };
  });
  assert.deepEqual(mediaScience, {
    bug47Ok: true, bug48Ok: true, bug49Ok: true, bug50Ok: true, bug51Ok: true, bug52Ok: true
  }, 'Regresiones Severidad Media en json-science');

  // Regresión Severidad Baja (BUG-81): múltiples BOM UTF-8 iniciales en módulos JSON
  const bug81 = await run(() => {
    const raw = '\uFEFF\uFEFF{"a":1}';
    const formatted = formatJsonText(raw);
    const fmtOk = formatted === '{\n  "a": 1\n}';

    createNewTab();
    const ed = getActiveEditor();
    ed.innerHTML = '<div><br></div>';
    const r = document.createRange();
    r.setStart(ed.firstElementChild, 0);
    r.collapse(true);
    getSelection().removeAllRanges();
    getSelection().addRange(r);
    let prevented = false;
    const handled = jsonPasteOnSheet({
      target: ed.firstElementChild,
      clipboardData: { getData: t => t === 'text/plain' ? raw : '' },
      preventDefault: () => { prevented = true; }
    });
    const w = ed.querySelector('.code-widget');
    const pasteCode = w ? parseCodeWidgetState(w).code : '';
    const pasteOk = handled === true && prevented && pasteCode === '{\n  "a": 1\n}' && !pasteCode.includes('\uFEFF');

    // Caret offset mapping: index 6 in '\uFEFF\uFEFF{"a":1}' is right after '"a"' (offset 4 in '{"a":1}' -> '{\n  "a"' -> index 7 in formatted)
    const offset = jsonFormattedOffset(raw, formatted, 6);
    const offsetOk = offset === formatted.indexOf('"a"') + 3;

    // Nested double-BOM in explorer indexing
    const indexed = indexJsonDocument('\uFEFF\uFEFF{"inner":"\\uFEFF\\uFEFF[1,2]"}');
    const explorerOk = indexed.root?.children?.length === 1 && indexed.root.children[0].children?.length === 2;

    return { fmtOk, pasteOk, offsetOk, explorerOk };
  });
  assert.deepEqual(bug81, { fmtOk: true, pasteOk: true, offsetOk: true, explorerOk: true }, 'BUG-81 doble BOM UTF-8');
};
