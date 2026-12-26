const assert = require('node:assert/strict');

module.exports = async function testJsonErrorLocations({run}) {
  const fixtures = [
    ['{"emoji":"😀", "x": 🥑}', '🥑', 1, 20],
    ['{\n  "x": [1,\n  ]\n}', ']', 3, 3],
    ['{"x":2,}', '}', 1, 8],
    ['{\n  "x": 1', '', 2, 9],
    ['{"x" true}', 't', 1, 6],
    ['[true, falsX]', 'X', 1, 12],
    ['{"x":"\\u12Z4"}', 'Z', 1, 11],
    ['[1e+]', ']', 1, 5],
    ['01', '1', 1, 2],
    ['"unfinished', '', 1, 12],
    ['{"x":1}\nfalse', 'f', 2, 1],
    ['\uFEFF[false,]', ']', 1, 8],
    ['\uFEFF\uFEFF[false,]', ']', 1, 8],
    ['', '', 1, 1]
  ];
  for (const lang of ['es', 'en']) {
    const results = await run((lang, fixtures) => {
      applyLanguage(lang);
      createNewTab();
      insertCodeWidgetWithLang('json');
      const widget = getActiveEditor().querySelector('.code-widget');
      const textarea = widget.querySelector('textarea');
      return fixtures.map(([text]) => {
        textarea.value = text;
        textarea.dispatchEvent(new InputEvent('input', {bubbles:true}));
        textarea.setSelectionRange(0, 0);
        widget.querySelector('.json-block-action').click();
        return { text: textarea.value, persisted: parseCodeWidgetState(widget).code,
          selected: textarea.value.slice(textarea.selectionStart, textarea.selectionEnd),
          start: textarea.selectionStart, focused: document.activeElement === textarea,
          message: document.getElementById('notepadToastText').textContent };
      });
    }, lang, fixtures);
    for (const [index, [text, selected, line, column]] of fixtures.entries()) {
      const result = results[index];
      assert.equal(result.text, text);
      assert.equal(result.persisted, text);
      assert.equal(result.selected, selected, JSON.stringify(text));
      assert.equal(result.focused, true);
      if (!selected) assert.equal(result.start, text.length);
      const location = lang === 'en' ? `line ${line}, column ${column}` : `línea ${line}, columna ${column}`;
      assert.ok(result.message.includes(location), result.message + ' | ' + location);
      if (text.endsWith(',}')) assert.match(result.message, lang === 'es' ? /Quitá la coma/ : /trailing comma/);
    }
  }
  const saved = await run(async () => {
    const calls = [];
    window.simplePadDesktop = {isDesktop: true, saveFile: async options => {calls.push(options); return {canceled: true};}};
    const editor = getActiveEditor();
    const input = editor.querySelector('textarea');
    const transfer = new DataTransfer();
    const raw = '{\n "x": [1,]\n}';
    transfer.setData('text/plain', raw);
    input.focus();
    input.select();
    const event = new ClipboardEvent('paste', {bubbles: true, cancelable: true, clipboardData: transfer});
    input.dispatchEvent(event);
    const pasted = [input.value, input.value.slice(input.selectionStart,input.selectionEnd)];
    getActiveTab().filePath = 'Z:\\pruebas\\ejemplo.json';
    const path = getActiveTab().filePath;
    input.setSelectionRange(0,0);
    await quickSaveActiveTab();
    const block = [input.value, input.value.slice(input.selectionStart,input.selectionEnd), getActiveTab().filePath === path];
    createNewTab();
    const sheet = getActiveEditor();
    sheet.innerHTML = '<div>{</div><div>  "😀": <b>tru</b>X</div><div>}</div>';
    handleLiveSheetInput(true);
    const initialHTML = sheet.innerHTML;
    await downloadActiveTab('json');
    const plain = [getSelection().toString(), sheet.innerHTML === initialHTML, document.getElementById('notepadToastText').textContent];
    sheet.innerHTML = '<div>{</div><div><br></div>';
    handleLiveSheetInput(true);
    await downloadActiveTab('json');
    const eof = [getSelection().isCollapsed, sheet.lastElementChild.contains(getSelection().anchorNode), document.getElementById('notepadToastText').textContent];
    return {calls:calls.length, raw, pasted, block, plain, eof};
  });
  assert.equal(saved.calls, 0, 'Ningún guardado inválido puede invocar la escritura de archivos');
  assert.deepEqual(saved.pasted, [saved.raw, ']']);
  assert.deepEqual(saved.block, [saved.raw, ']', true]);
  assert.deepEqual(saved.plain.slice(0,2), ['X', true]);
  assert.match(saved.plain[2], /line 2, column 11/);
  assert.deepEqual(saved.eof.slice(0,2), [true,true]);
  assert.match(saved.eof[2], /line 2, column 1/);
};
